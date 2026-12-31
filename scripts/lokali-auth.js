/*
 * lokali-auth.js — Supabase Auth controller (successor to lokali-clerk-auth.js)
 * ---------------------------------------------------------------------------
 * Owns everything auth on golokali.com now that supabase-js owns sessions
 * (Clerk decommissioned — see docs/supabase/AUTH-MIGRATION.md, Phase D):
 *
 *   1. Renders the sign-in / sign-up / password-reset / account UI into the
 *      same mount elements the old Clerk widgets used (#clerk-sign-in,
 *      #clerk-sign-up on /login and /sign-up) — own-branded forms, no vendor
 *      widget. Also provides overlay modals for inline sign-up-to-save flows.
 *   2. Keeps the sign-up ROLE GATE (customer vs vendor chooser) — role is
 *      set-once server-side, stashed via sessionStorage `lokali_signup_intent`.
 *   3. Syncs to the backend after sign-in: POSTs the Supabase access token to
 *      the auth-sync route, which provisions app_user and returns {ok, role}.
 *      The role lands in localStorage LOKALI_ACCT_CACHE — the synchronous
 *      signed-in/role signal that lokali-auth-nav.js and the page guards read.
 *   4. Routes after auth (vendor → dashboard, customer → home from auth pages)
 *      behind the redirect circuit breaker (max 4 redirects / 30s / tab).
 *   5. Exposes window.LokaliAuth — the FROZEN contract every other script
 *      builds against — plus a window.LokaliClerk compat alias
 *      ({signOut, onXano401}) so not-yet-swept callers keep working.
 *
 * Load AFTER lokali-supabase-client.js (which creates window.LokaliSupabaseReady).
 * Emits window CustomEvent 'lokali:authed' {detail:{role}} after a confirmed
 * signed-in state with a known role (favorites/share/vendor-listing listen).
 *
 * Optional globals (set in the Webflow head before this script):
 *   LOKALI_AUTH_SYNC_URL           — auth-sync route (canonical)
 *   LOKALI_TURNSTILE_SITE_KEY      — enables Cloudflare Turnstile on the forms
 *   LOKALI_CUSTOMER_AFTER_SIGN_IN_PATH, LOKALI_AUTH_PATH_PREFIXES
 * ---------------------------------------------------------------------------
 */
(function () {
  'use strict';

  // ──────────────────────────────────────────────────────────────────────────
  // CONFIG
  // ──────────────────────────────────────────────────────────────────────────
  function syncUrl() {
    if (window.LOKALI_AUTH_SYNC_URL) return String(window.LOKALI_AUTH_SYNC_URL);
    // CLEAN-C23 (2026-09-16): the legacy LOKALI_CLERK_SYNC_URL branch is gone —
    // no live page has set it since the Clerk decommission (2026-07-11).
    return 'https://lokali-api.vercel.app/api/lokali/auth-sync';
  }
  var AFTER_SIGN_IN_PATH = '/vendor-dashboard/dashboard';
  // Customers are NOT pushed into the vendor dashboard. From a dedicated auth
  // page they go home; inline sign-ups (overlay on a browse/detail page) stay
  // put and the 'lokali:authed' event lets the pending action finish.
  var CUSTOMER_AFTER_SIGN_IN_PATH = window.LOKALI_CUSTOMER_AFTER_SIGN_IN_PATH || '/';
  // The dedicated Lokali admin account lands on its console after sign-in (F
  // 2026-09-19). Same single-email gate as ADMIN_ONLY_EMAIL in lokali-account.js;
  // routing only, every admin RPC is is_admin()-gated server-side.
  var ADMIN_AFTER_SIGN_IN_PATH = '/account';
  var ADMIN_ONLY_EMAIL = 'francesca@golokali.com';
  function isAdminAccount() {
    return String((_user && _user.email) || '').trim().toLowerCase() === ADMIN_ONLY_EMAIL;
  }
  var SIGN_IN_PATH = '/login';
  var SIGN_UP_PATH = '/sign-up';
  // Stashed by CTA flows before reaching /sign-up (or by the role gate itself):
  // 'customer' | 'vendor'. Read once by the first auth-sync, then cleared.
  var SIGNUP_INTENT_KEY = 'lokali_signup_intent';
  var CACHE_KEY = 'LOKALI_ACCT_CACHE';
  var TURNSTILE_KEY = window.LOKALI_TURNSTILE_SITE_KEY || null;

  var _syncing = false;
  var _lastSyncNew = false; // #156: last successful auth-sync created the account

  // Two cooldown windows (ported from the Clerk controller):
  //  - SUCCESS cooldown (long): once provisioned, don't resync on every nav.
  //  - ATTEMPT cooldown (short): after ANY attempt (success OR fail), don't
  //    fire another /auth-sync for a few seconds — a failed attempt must not
  //    be instantly retried by the next page load.
  var SYNC_COOLDOWN_KEY = 'lokali_auth_sync_cooldown';   // success timestamp
  var SYNC_ATTEMPT_KEY  = 'lokali_auth_sync_attempt';    // last attempt timestamp
  var SYNC_COOLDOWN_MS = 5 * 60 * 1000; // 5 min success window
  var SYNC_ATTEMPT_MS  = 8000;          // 8s minimum gap between attempts

  function inSyncCooldown() {
    try {
      var t = parseInt(sessionStorage.getItem(SYNC_COOLDOWN_KEY) || '0', 10);
      return t && (Date.now() - t) < SYNC_COOLDOWN_MS;
    } catch (e) { return false; }
  }
  function inAttemptCooldown() {
    try {
      var t = parseInt(sessionStorage.getItem(SYNC_ATTEMPT_KEY) || '0', 10);
      return t && (Date.now() - t) < SYNC_ATTEMPT_MS;
    } catch (e) { return false; }
  }
  function markAttempt() {
    try { sessionStorage.setItem(SYNC_ATTEMPT_KEY, String(Date.now())); } catch (e) {}
  }
  function markSynced() {
    try {
      sessionStorage.setItem(SYNC_COOLDOWN_KEY, String(Date.now()));
      sessionStorage.setItem(SYNC_ATTEMPT_KEY, String(Date.now()));
    } catch (e) {}
  }
  function clearSyncCooldown() {
    try {
      sessionStorage.removeItem(SYNC_COOLDOWN_KEY);
      sessionStorage.removeItem(SYNC_ATTEMPT_KEY);
    } catch (e) {}
  }

  // #101/#102 — the intent EXPIRES (~15 min). It used to live for the whole
  // tab session, and a stale stash silently pre-answered the /sign-up role
  // chooser: e.g. an abandoned save-to-favorite overlay stashed 'customer',
  // and someone later signing up to SELL never saw the chooser — their
  // storefront signup was minted as a shopper (hit for real, diag 2026-07-22).
  // Format 'role:timestamp'; a bare legacy value (old cached scripts) is
  // accepted as-is until the 7-day @v1.4 caches converge.
  var SIGNUP_INTENT_TTL_MS = 15 * 60 * 1000;
  function getSignupIntent() {
    try {
      var raw = (sessionStorage.getItem(SIGNUP_INTENT_KEY) || '').trim().toLowerCase();
      var parts = raw.split(':');
      var v = parts[0];
      if (v !== 'customer' && v !== 'vendor') return '';
      var ts = parseInt(parts[1], 10);
      if (ts && (Date.now() - ts) > SIGNUP_INTENT_TTL_MS) {
        clearSignupIntent();
        return '';
      }
      return v;
    } catch (e) { return ''; }
  }
  function setSignupIntent(role) {
    try { sessionStorage.setItem(SIGNUP_INTENT_KEY, role + ':' + Date.now()); } catch (e) {}
  }
  function clearSignupIntent() {
    try { sessionStorage.removeItem(SIGNUP_INTENT_KEY); } catch (e) {}
  }

  // ── #156 acquisition attribution stashes ──────────────────────────────────
  // lokali_first_touch is written (write-once) by lokali-auth-nav.js on the
  // visitor's first pageview; lokali_heard_about holds the post-signup
  // interstitial answer until the first successful auth-sync delivers it.
  // Server side is set-once + sanitized, so resending either is harmless.
  function readFirstTouch() {
    try {
      var o = JSON.parse(localStorage.getItem('lokali_first_touch') || 'null');
      if (!o || !o.exp || o.exp < Date.now()) return null;
      return { v: o.v, ts: o.ts, landing: o.landing, referrer: o.referrer, params: o.params };
    } catch (e) { return null; }
  }
  function readHeardStash() {
    try {
      var o = JSON.parse(localStorage.getItem('lokali_heard_about') || 'null');
      if (!o || !o.choice || (o.exp && o.exp < Date.now())) return null;
      return o;
    } catch (e) { return null; }
  }
  function writeHeardStash(choice, detail) {
    try {
      localStorage.setItem('lokali_heard_about', JSON.stringify({
        v: 1, choice: choice, detail: detail || '', ts: Date.now(),
        exp: Date.now() + 90 * 24 * 60 * 60 * 1000
      }));
      localStorage.setItem('lokali_heard_done', '1');
    } catch (e) {}
  }
  function clearHeardStash() {
    try { localStorage.removeItem('lokali_heard_about'); } catch (e) {}
  }
  function heardAlreadyHandled() {
    try {
      return localStorage.getItem('lokali_heard_done') === '1' || !!readHeardStash();
    } catch (e) { return true; }
  }
  function markHeardDone() {
    try { localStorage.setItem('lokali_heard_done', '1'); } catch (e) {}
  }

  // ── acct cache (the synchronous signed-in/role signal) ────────────────────
  // Core shape: { role, first_name, last_name } — lokali-auth-nav.js paints the
  // header menu from it and lokali-dashboard.js's requireAuth reads it at
  // parse time (supabase-js boots async). Writers MERGE — other scripts stash
  // extra keys here (avatar #79, business_name) that must survive a rewrite.
  function cachedRole() {
    try {
      var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      return (c && c.role) || '';
    } catch (e) { return ''; }
  }
  function writeAcctCache(role) {
    try {
      var meta = (_user && _user.user_metadata) || {};
      var c = null;
      try { c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (e2) {}
      if (!c || typeof c !== 'object') c = {};
      // Google identities carry given_name/family_name/full_name, not
      // first_name — fall through so OAuth users get a header chip name.
      var full = String(meta.full_name || meta.name || '');
      c.role = role || null;
      c.first_name = meta.first_name || meta.given_name || full.split(' ')[0] || c.first_name || '';
      c.last_name = meta.last_name || meta.family_name || full.split(' ').slice(1).join(' ') || c.last_name || '';
      localStorage.setItem(CACHE_KEY, JSON.stringify(c));
    } catch (e) {}
  }
  function clearAcctCache() {
    try { localStorage.removeItem(CACHE_KEY); } catch (e) {}
  }

  // Circuit breaker: never issue more than a few auth redirects per tab per
  // half-minute. A guard regression once bounced /login ↔ /vendor-dashboard
  // ~7×/sec and hard-crashed the tab; with this, any future bug degrades to
  // "stops redirecting" instead of a dead tab.
  var REDIRECT_LOG_KEY = 'lokali_auth_redirects';
  function redirectBudgetOk() {
    try {
      var now = Date.now();
      var log = JSON.parse(sessionStorage.getItem(REDIRECT_LOG_KEY) || '[]')
        .filter(function (t) { return now - t < 30000; });
      if (log.length >= 4) {
        console.warn('[Lokali] auth redirect suppressed (loop breaker)');
        return false;
      }
      log.push(now);
      sessionStorage.setItem(REDIRECT_LOG_KEY, JSON.stringify(log));
      return true;
    } catch (e) { return true; }
  }

  // ── page detection (identical to the Clerk controller) ────────────────────
  function authPathPrefixes() {
    var o = window.LOKALI_AUTH_PATH_PREFIXES || window.LOKALI_CLERK_AUTH_PATH_PREFIXES;
    if (o && o.length) return o;
    return ['/sign-up', '/signup', '/login', '/sign-in', '/register'];
  }
  function isAuthPage() {
    var path = (window.location.pathname || '/').toLowerCase();
    var list = authPathPrefixes();
    for (var i = 0; i < list.length; i++) {
      var p = String(list[i]).toLowerCase();
      if (!p) continue;
      if (p[0] !== '/') p = '/' + p;
      if (path === p || path.indexOf(p + '/') === 0 || path.indexOf(p + '?') === 0) return true;
    }
    return false;
  }
  function isDashboardPath() {
    return (window.location.pathname || '/').indexOf('/vendor-dashboard') === 0;
  }
  function isHomePath() {
    var path = window.location.pathname || '/';
    return path === '/' || path === '';
  }
  function isAccountPath() {
    // Exact-prefix on purpose: a bare indexOf('/account') would also match
    // Worker vendor-slug pages like /accounting-plus.
    var path = window.location.pathname || '/';
    return path === '/account' || path.indexOf('/account/') === 0;
  }
  function isSignUpPage() {
    var path = (window.location.pathname || '/').toLowerCase();
    return path.indexOf('/sign-up') === 0 || path.indexOf('/signup') === 0 || path.indexOf('/register') === 0;
  }

  // ──────────────────────────────────────────────────────────────────────────
  // SESSION STATE (supabase-js owns sessions; we track the last-known values
  // so user()/isSignedIn() can stay synchronous)
  // ──────────────────────────────────────────────────────────────────────────
  var _client = null;       // supabase client (once booted)
  var _session = null;      // last-known session
  var _user = null;         // last-known user
  var _recoveryMode = false; // PASSWORD_RECOVERY in progress — never route away
  var _inviteMode = false;   // #168 admin-invited vendor choosing their first password
  var _confirming = false;   // email-confirm / OAuth code exchange in progress — show a loading card, never a blank page

  function setSession(session) {
    _session = session || null;
    _user = (session && session.user) || null;
    if (_session) _confirming = false; // signed in — drop the loading state
  }

  var _readyResolve;
  var readyP = new Promise(function (res) { _readyResolve = res; });

  // lokali-supabase-client.js may load after us — poll for its ready promise.
  function waitForSupabase() {
    return new Promise(function (resolve) {
      var tries = 0;
      (function poll() {
        if (window.LokaliSupabaseReady) return resolve(window.LokaliSupabaseReady);
        if (++tries > 60) return resolve(null); // ~15s cap
        setTimeout(poll, 250);
      })();
    });
  }

  function getAccessToken() {
    return readyP.then(function () {
      if (!_client) return null;
      return _client.auth.getSession().then(function (r) {
        var s = r && r.data && r.data.session;
        setSession(s);
        return (s && s.access_token) || null;
      }).catch(function () { return null; });
    });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // SYNC TO BACKEND (auth-sync: provisions app_user, returns {ok, role})
  // ──────────────────────────────────────────────────────────────────────────
  function syncUser() {
    if (_syncing) return Promise.resolve(null);
    var provisioned = cachedRole();
    // Already provisioned + a successful sync happened recently → skip.
    if (provisioned && inSyncCooldown()) return Promise.resolve(provisioned);
    // Throttle attempts regardless — a failing route must not be hammered by
    // every page load. Returns whatever we have; callers must NOT redirect on null.
    if (inAttemptCooldown()) return Promise.resolve(provisioned || null);
    _syncing = true;
    markAttempt();

    var intent = getSignupIntent();
    return getAccessToken().then(function (token) {
      if (!token) return null;
      // #156: attribution rides the sync body. first_touch is idempotent
      // (server set-once); the heard stash is cleared once a sync succeeds.
      var body = {};
      if (intent) body.intended_role = intent;
      var ft = readFirstTouch();
      if (ft) body.first_touch = ft;
      var heard = readHeardStash();
      if (heard) {
        body.heard_about = heard.choice;
        if (heard.detail) body.heard_about_detail = heard.detail;
      }
      return fetch(syncUrl(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token
        },
        body: JSON.stringify(body)
      }).then(function (res) {
        // Surface non-2xx in the console — a 403/5xx here used to fail with
        // no trace at all (#101), which made provisioning bugs undebuggable.
        if (!res.ok) console.warn('[Lokali] auth-sync HTTP ' + res.status);
        return res.json();
      });
    }).then(function (data) {
      _syncing = false;
      if (data && data.ok === true) {
        markSynced();
        clearSignupIntent();
        clearHeardStash();                               // #156 delivered
        _lastSyncNew = data.is_new_signup === true;      // #156 interstitial gate
        if (_lastSyncNew) ssDel(DASH_RETURN_KEY);        // brand-new account: start at the dashboard home
        writeAcctCache(data.role || null);
        _syncRetryArmed = false; // #101 — a later failure gets its own retry
        return data.role || null;
      }
      return null;
    }).catch(function (err) {
      _syncing = false;
      console.error('[Lokali] auth sync failed:', err);
      return null;
    });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // ROLE + ROUTING
  // ──────────────────────────────────────────────────────────────────────────
  // Resolve the signed-in user's role. Cache first (a just-completed sync wrote
  // the server-returned role there); else the get_my_role() RPC (DB truth).
  // Resolves NULL for a signed-in-but-unprovisioned user — callers must never
  // route into guarded pages on null (routing there is what crash-looped).
  function fetchRole() {
    var r = cachedRole();
    if (r) return Promise.resolve(r);
    return readyP.then(function () {
      if (!_client || !_session) return null;
      return _client.rpc('get_my_role').then(function (res) {
        var role = res && res.data;
        if (typeof role === 'string' && role) {
          writeAcctCache(role);
          return role;
        }
        return null;
      }).catch(function () { return null; });
    });
  }

  // #156 — "How did you hear about us?" (shared by the check-email state and
  // the post-signup interstitial). One optional select + Skip; choosing
  // "Other" reveals a short text input. onDone(choice, detail) fires for BOTH
  // answer and skip (choice = '' on skip); the caller decides what to persist.
  var HEARD_OPTIONS = [
    ['friend_word_of_mouth', 'A friend or word of mouth'],
    ['google_search',        'Google search'],
    ['facebook_group',       'A Facebook group'],
    ['nextdoor',             'Nextdoor'],
    ['instagram',            'Instagram'],
    ['qr_flyer',             'A QR code or flyer'],
    ['local_event',          'A local event or market'],
    ['another_vendor',       'Another Lokali vendor'],
    ['other',                'Other']
  ];
  function heardAboutBlock(onDone) {
    var wrap = el('div', 'lok-heard');
    wrap.appendChild(el('h4', null, 'How did you hear about Lokali?'));
    wrap.appendChild(el('p', 'lok-heard-sub', 'Totally optional, but it helps us reach more neighbors like you.'));
    var sel = document.createElement('select');
    var ph = document.createElement('option');
    ph.value = ''; ph.textContent = 'Select one…';
    sel.appendChild(ph);
    HEARD_OPTIONS.forEach(function (o) {
      var op = document.createElement('option');
      op.value = o[0]; op.textContent = o[1];
      sel.appendChild(op);
    });
    wrap.appendChild(sel);
    var detailWrap = el('div', 'lok-heard-detail');
    var detail = document.createElement('input');
    detail.type = 'text'; detail.maxLength = 200;
    detail.placeholder = 'Tell us more (optional)';
    detailWrap.appendChild(detail);
    wrap.appendChild(detailWrap);
    sel.addEventListener('change', function () {
      detailWrap.className = 'lok-heard-detail' + (sel.value === 'other' ? ' show' : '');
    });
    var actions = el('div', 'lok-heard-actions');
    var done = primaryBtn('Done');
    done.type = 'button';
    var skip = document.createElement('button');
    skip.type = 'button'; skip.className = 'lok-heard-skip'; skip.textContent = 'Skip';
    actions.appendChild(done); actions.appendChild(skip);
    wrap.appendChild(actions);
    var fired = false;
    function finish(choice) {
      if (fired) return; fired = true;
      var thanks = el('p', 'lok-heard-thanks', choice ? 'Thanks, good to know!' : 'No problem!');
      wrap.innerHTML = '';
      wrap.appendChild(thanks);
      try { onDone(choice, choice === 'other' ? (detail.value || '').trim() : ''); } catch (e) {}
    }
    done.addEventListener('click', function () { finish(sel.value || ''); });
    skip.addEventListener('click', function () { finish(''); });
    return wrap;
  }

  // #156 — OAuth / auto-confirm interstitial: shown ONCE, only right after a
  // sync that CREATED the account, as an overlay before routing. It must never
  // block routing — skip and every error path fall straight through to next().
  function maybeShowHeardInterstitial(next) {
    try {
      if (!_lastSyncNew || heardAlreadyHandled()) { next(); return; }
      _lastSyncNew = false;
      injectStyles();
      var overlay = el('div', 'lok-auth-overlay');
      var modal = el('div', 'lok-auth-modal');
      var card = el('div', 'lok-auth-card');
      card.appendChild(el('h2', null, 'Welcome to Lokali!'));
      card.appendChild(heardAboutBlock(function (choice, detail) {
        if (choice) {
          writeHeardStash(choice, detail);
          // Direct one-shot send (bypasses the sync cooldown): provisioning is
          // idempotent + set-once server-side, so a double call is harmless.
          getAccessToken().then(function (token) {
            if (!token) return null;
            var body = { heard_about: choice };
            if (detail) body.heard_about_detail = detail;
            var ft = readFirstTouch();
            if (ft) body.first_touch = ft;
            return fetch(syncUrl(), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
              body: JSON.stringify(body)
            });
          }).then(function (res) {
            if (res && res.ok) clearHeardStash(); // delivered; else next sync retries
          }).catch(function () {});
        } else {
          markHeardDone();
        }
        setTimeout(function () {
          if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
          next();
        }, choice ? 700 : 0);
      }));
      modal.appendChild(card);
      overlay.appendChild(modal);
      document.body.appendChild(overlay);
    } catch (e) {
      try { next(); } catch (e2) {}
    }
  }

  // Route after a confirmed auth. Vendors go to the dashboard; customers are
  // never forced there. Emits 'lokali:authed' with the role so page scripts
  // (favorites, share, reviews) can react to inline sign-up-to-save.
  // A null role (signed in, provisioning incomplete) routes NOWHERE.
  // #156: a brand-new account first gets the one-question interstitial.
  function routeAfterAuth() {
    maybeShowHeardInterstitial(routeAfterAuthCore);
  }
  function routeAfterAuthCore() {
    if (consumeLinkReturn()) return; // back from 'Connect Google': return to the panel, not the dashboard
    fetchRole().then(function (role) {
      if (!role) return; // unprovisioned — never push into guarded pages
      if (_recoveryMode) return; // setting a new password — stay on the form
      writeAcctCache(role);
      try {
        window.dispatchEvent(new CustomEvent('lokali:authed', { detail: { role: role } }));
      } catch (e) {}
      if (isAdminAccount()) {
        // F 2026-09-19: the admin account's home is its console on /account,
        // not the public homepage. Same surfaces a vendor is routed from.
        if ((isAuthPage() || isHomePath()) && redirectBudgetOk()) window.location.href = ADMIN_AFTER_SIGN_IN_PATH;
      } else if (role === 'vendor') {
        if (isAuthPage() && takeStorefrontLinkReturn()) { ssDel(DASH_RETURN_KEY); return; } // #215: back to the confirm card
        if (isAuthPage() && takeDashReturn()) return; // back to the page the email button asked for
        if ((isAuthPage() || isHomePath()) && redirectBudgetOk()) window.location.href = AFTER_SIGN_IN_PATH;
      } else {
        // customer: only redirect away from a dedicated auth page; otherwise stay.
        // A page that opened the overlay with returnTo gets the shopper back first.
        if (isAuthPage() && takeAuthReturn()) return;
        if (isAuthPage() && redirectBudgetOk()) window.location.href = CUSTOMER_AFTER_SIGN_IN_PATH;
      }
    });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // AUTH-STATE HANDLING
  // ──────────────────────────────────────────────────────────────────────────
  function handleAuthState() {
    if (!_session) {
      // A stale acct cache got past the dashboard's own guard: the page is about
      // to bounce to /login on its first refused request, so remember it here.
      rememberDashPage();
      // Signed out: a stale acct cache would keep painting the account menu
      // and let the dashboard guards wave through an anonymous visitor.
      try {
        if (window.LokaliAPI && typeof window.LokaliAPI.clearToken === 'function') {
          window.LokaliAPI.clearToken();
        }
      } catch (e) {}
      clearSyncCooldown();
      clearAcctCache();
      return;
    }

    // "Already provisioned" signal = the cached role the auth-sync wrote.
    var existing = cachedRole() || null;

    // Trigger a sync when NOT provisioned yet, on the pages where it matters
    // (auth page = just signed in/up; dashboard = needs identity; home =
    // common OAuth-return landing; /account = its own data loads self-provision
    // via ensure_app_user, and role is SET-ONCE, so auth-sync must get there
    // first — #101), OR whenever a sign-up intent is pending — that fires on
    // browse/detail pages where the pending save must complete.
    if (!existing && (isAuthPage() || isDashboardPath() || isHomePath() || isAccountPath() || getSignupIntent())) {
      syncUser().then(function (role) {
        if (role) routeAfterAuth();
        else scheduleSyncRetry(); // #101 — silent provisioning failure ≠ dead end
      });
    } else if (existing && isAuthPage()) {
      routeAfterAuth();
    }
  }

  // ──────────────────────────────────────────────────────────────────────────
  // STYLES (Plus Jakarta Sans everywhere; violet/orange brand, light surfaces)
  // ──────────────────────────────────────────────────────────────────────────
  function injectStyles() {
    if (document.getElementById('lok-auth-css')) return;
    var s = document.createElement('style');
    s.id = 'lok-auth-css';
    s.textContent = [
      // mount layout (same rule the Clerk controller injected)
      '#clerk-sign-in, #clerk-sign-up { display:flex; flex-direction:column; align-items:center; justify-content:center; width:100%; padding:2rem 1rem; box-sizing:border-box; }',
      '#clerk-sign-in > *, #clerk-sign-up > * { max-width:100%; }',
      // card + form
      ".lok-auth{font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,sans-serif;width:100%;max-width:440px;margin:0 auto;box-sizing:border-box;}",
      // Page mounts sit inside a Webflow wrapper whose descendant rule forces
      // max-width:100% on .lok-auth — win with id specificity + !important so the
      // form stays a centered card, not full-bleed. (Overlay .lok-auth unaffected.)
      '#clerk-sign-in .lok-auth,#clerk-sign-up .lok-auth{max-width:440px !important;margin-left:auto !important;margin-right:auto !important;}',
      '.lok-auth *,.lok-auth *:before,.lok-auth *:after{box-sizing:border-box;font-family:inherit;}',
      '.lok-auth-card{background:#fff;border:1px solid #ECE8F8;border-radius:16px;padding:32px 28px;box-shadow:0 10px 30px rgba(35,29,63,.08);}',
      '.lok-auth h2{margin:0 0 6px;font-size:22px;font-weight:700;color:#231D3F;text-align:center;line-height:1.3;}',
      '.lok-auth .lok-auth-sub{margin:0 0 22px;font-size:14px;color:#6B6580;text-align:center;line-height:1.5;}',
      '.lok-auth label{display:block;font-size:13px;font-weight:600;color:#231D3F;margin:0 0 6px;}',
      '.lok-auth .lok-auth-field{margin-bottom:14px;}',
      '.lok-auth input[type=email],.lok-auth input[type=password],.lok-auth input[type=text]{' +
        'display:block;width:100%;min-height:46px;padding:11px 14px;font-size:15px;color:#231D3F;' +
        'background:#FDFCFF;border:1.5px solid #ECE8F8;border-radius:12px;outline:none;' +
        'transition:border-color .15s,box-shadow .15s;-webkit-appearance:none;appearance:none;}',
      '.lok-auth input:focus{border-color:#6002EE;box-shadow:0 0 0 3px rgba(96,2,238,.12);}',
      '.lok-auth input::placeholder{color:#A7A1BC;}',
      '.lok-auth-row{display:flex;gap:10px;}',
      '.lok-auth-row .lok-auth-field{flex:1;min-width:0;}',
      '.lok-auth-btn{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;min-height:46px;' +
        'padding:11px 16px;font-size:15px;font-weight:700;border-radius:12px;cursor:pointer;' +
        'transition:background .15s,border-color .15s,transform .1s;border:1.5px solid transparent;}',
      '.lok-auth-btn:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
      '.lok-auth-btn[disabled]{opacity:.6;cursor:default;}',
      '.lok-auth-btn-primary{background:#6002EE;color:#fff;border-color:#6002EE;}',
      '.lok-auth-btn-primary:hover:not([disabled]){background:#4E02C2;border-color:#4E02C2;}',
      // robot-check wait state (2026-11-24): soft lavender until Turnstile hands over a token
      '.lok-auth-btn-primary.lok-auth-btn-wait{background:#F3EBFF;color:#6002EE;border-color:#E3D5FB;opacity:1;cursor:default;}',
      '.lok-auth-btn-google{background:#fff;color:#231D3F;border-color:#ECE8F8;font-weight:600;}',
      '.lok-auth-btn-google:hover:not([disabled]){border-color:#D4AAFD;background:#F9F5FF;}',
      '.lok-auth-btn-google svg{width:18px;height:18px;flex-shrink:0;}',
      '.lok-auth-divider{display:flex;align-items:center;gap:12px;margin:18px 0;color:#A7A1BC;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.05em;}',
      '.lok-auth-divider:before,.lok-auth-divider:after{content:"";flex:1;height:1px;background:#ECE8F8;}',
      '.lok-auth-error{display:none;margin:0 0 14px;padding:10px 14px;font-size:13px;line-height:1.45;color:#B3261E;background:#FDF0EF;border:1px solid #F6D5D2;border-radius:10px;}',
      '.lok-auth-error.show{display:block;}',
      '.lok-auth-info{display:none;margin:0 0 14px;padding:10px 14px;font-size:13px;line-height:1.45;color:#3D2E7C;background:#F5F0FF;border:1px solid #E3D5FB;border-radius:10px;}',
      '.lok-auth-info.show{display:block;}',
      '.lok-auth-links{margin-top:16px;font-size:13px;color:#6B6580;text-align:center;line-height:1.7;}',
      '.lok-auth a.lok-auth-link{color:#6002EE;font-weight:600;text-decoration:none;cursor:pointer;}',
      '.lok-auth a.lok-auth-link:hover{text-decoration:underline;}',
      '.lok-auth-hint{margin:-8px 0 14px;font-size:12px;color:#A7A1BC;line-height:1.5;}',
      '.lok-auth-turnstile{margin:0 0 14px;display:flex;justify-content:center;}',
      // spinner
      '.lok-auth-spin{display:inline-block;width:16px;height:16px;border:2px solid rgba(255,255,255,.4);border-top-color:#fff;border-radius:50%;animation:lokAuthSpin .7s linear infinite;vertical-align:-3px;}',
      // large spinner for the "Signing you in…" loading card (on a light surface)
      '.lok-auth-spin-lg{width:26px;height:26px;border-width:3px;border-color:rgba(96,2,238,.22);border-top-color:#6002EE;vertical-align:0;}',
      // password show/hide toggle
      '.lok-auth-inwrap{position:relative;}',
      '.lok-auth-inwrap input{padding-right:46px;}',
      '.lok-auth-reveal{position:absolute;top:0;right:0;height:100%;width:44px;border:none;background:transparent;cursor:pointer;color:#8A82A6;display:flex;align-items:center;justify-content:center;padding:0;min-height:0;}',
      '.lok-auth-reveal:hover{color:#6002EE;}',
      '.lok-auth-reveal svg{width:20px;height:20px;}',
      '@keyframes lokAuthSpin{to{transform:rotate(360deg);}}',
      // success / check-email state
      '.lok-auth-check{text-align:center;padding:8px 0;}',
      '.lok-auth-check .lok-auth-check-icon{width:56px;height:56px;margin:0 auto 16px;border-radius:50%;background:#F5F0FF;display:flex;align-items:center;justify-content:center;}',
      '.lok-auth-check .lok-auth-check-icon svg{width:26px;height:26px;}',
      // role gate (ported from the Clerk controller — same look)
      '.lok-role-gate{max-width:420px;margin:0 auto;padding:8px 0;font-family:inherit;}',
      '.lok-role-gate h3{margin:0 0 6px;font-size:22px;color:#231D3F;text-align:center;}',
      '.lok-role-gate p{margin:0 0 18px;font-size:14px;color:#6B6580;text-align:center;}',
      '.lok-role-gate .lok-role-cards{display:flex;flex-direction:column;gap:12px;}',
      '.lok-role-card{display:block;width:100%;text-align:left;background:#fff;' +
        'border:1.5px solid #ECE8F8;border-radius:14px;padding:16px 18px;cursor:pointer;' +
        'font-family:inherit;transition:border-color .15s,background .15s,transform .15s;}',
      '.lok-role-card:hover{border-color:#D4AAFD;background:#F9F5FF;transform:translateY(-1px);}',
      '.lok-role-card:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
      '.lok-role-card .lok-role-title{display:block;font-size:16px;font-weight:700;color:#231D3F;margin-bottom:3px;}',
      '.lok-role-icon{width:18px;height:18px;margin-right:9px;vertical-align:-2px;display:inline-block;}',
      '.lok-role-card .lok-role-desc{display:block;font-size:13px;color:#6B6580;line-height:1.45;}',
      '.lok-role-gate .lok-role-login{margin-top:16px;font-size:13px;text-align:center;color:#6B6580;}',
      '.lok-role-gate .lok-role-login a{color:#6002EE;font-weight:600;text-decoration:none;}',
      '.lok-role-note{max-width:420px;margin:0 auto 10px;font-size:13px;color:#6B6580;text-align:center;}',
      '.lok-role-note a{color:#6002EE;font-weight:600;text-decoration:none;cursor:pointer;}',
      // overlay modal
      '.lok-auth-overlay{position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;' +
        'padding:20px;background:rgba(35,29,63,.55);backdrop-filter:blur(2px);' +
        "font-family:'Plus Jakarta Sans',-apple-system,BlinkMacSystemFont,sans-serif;}",
      '.lok-auth-overlay .lok-auth-modal{position:relative;width:100%;max-width:420px;max-height:calc(100vh - 40px);' +
        'overflow-y:auto;background:#fff;border-radius:18px;padding:34px 28px 28px;box-shadow:0 24px 64px rgba(35,29,63,.25);}',
      '.lok-auth-overlay .lok-auth-close{position:absolute;top:12px;right:12px;width:36px;height:36px;min-height:36px;' +
        'display:flex;align-items:center;justify-content:center;background:#F7F5FC;border:none;border-radius:50%;' +
        'color:#6B6580;font-size:16px;line-height:1;cursor:pointer;transition:background .15s,color .15s;}',
      '.lok-auth-overlay .lok-auth-close:hover{background:#EFEAFB;color:#231D3F;}',
      '.lok-auth-overlay .lok-auth-close:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
      '.lok-auth-overlay .lok-auth{max-width:100%;}',
      '.lok-auth-overlay .lok-auth-card{border:none;box-shadow:none;padding:0;}',
      // #156 "How did you hear about us?" block (check-email state + interstitial)
      '.lok-heard{margin-top:20px;padding-top:18px;border-top:1px solid #ECE8F8;text-align:left;}',
      '.lok-heard h4{margin:0 0 4px;font-size:15px;font-weight:700;color:#231D3F;text-align:center;}',
      '.lok-heard .lok-heard-sub{margin:0 0 14px;font-size:12.5px;color:#6B6580;line-height:1.5;text-align:center;}',
      '.lok-heard select{display:block;width:100%;min-height:46px;padding:11px 40px 11px 14px;font-size:15px;color:#231D3F;' +
        'font-family:inherit;background:#FDFCFF;border:1.5px solid #ECE8F8;border-radius:12px;outline:none;cursor:pointer;' +
        '-webkit-appearance:none;appearance:none;' +
        'background-image:url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2712%27 height=%278%27%3E%3Cpath d=%27M1 1l5 5 5-5%27 stroke=%27%236B6580%27 stroke-width=%272%27 fill=%27none%27 stroke-linecap=%27round%27/%3E%3C/svg%3E");' +
        'background-repeat:no-repeat;background-position:right 16px center;transition:border-color .15s,box-shadow .15s;}',
      '.lok-heard select:focus{border-color:#6002EE;box-shadow:0 0 0 3px rgba(96,2,238,.12);}',
      '.lok-heard .lok-heard-detail{margin-top:10px;display:none;}',
      '.lok-heard .lok-heard-detail.show{display:block;}',
      '.lok-heard .lok-heard-actions{display:flex;align-items:center;gap:14px;margin-top:14px;}',
      '.lok-heard .lok-heard-actions .lok-auth-btn{flex:1;}',
      '.lok-heard .lok-heard-skip{background:none;border:none;padding:8px 10px;font-family:inherit;font-size:13px;font-weight:600;color:#6B6580;cursor:pointer;}',
      '.lok-heard .lok-heard-skip:hover{color:#6002EE;text-decoration:underline;}',
      '.lok-heard .lok-heard-thanks{margin:0;padding:10px 0 2px;font-size:14px;font-weight:600;color:#3D2E7C;text-align:center;}',
      // account panel section split
      '.lok-auth-section{padding:18px 0;border-top:1px solid #ECE8F8;}',
      '.lok-auth-section:first-of-type{border-top:none;padding-top:0;}',
      '.lok-auth-section h4{margin:0 0 4px;font-size:15px;font-weight:700;color:#231D3F;}',
      '.lok-auth-section .lok-auth-section-sub{margin:0 0 14px;font-size:12.5px;color:#6B6580;line-height:1.5;}',
      // sign-in methods (password / Google) rows
      '.lok-auth-method{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:12px 14px;margin:0 0 8px;border:1px solid #ECE8F8;border-radius:12px;background:#F9F8FD;}',
      '.lok-auth-method-txt{flex:1 1 180px;min-width:0;}',
      '.lok-auth-method-txt b{display:block;font-size:14px;font-weight:700;color:#231D3F;}',
      '.lok-auth-method-txt span{display:block;font-size:12.5px;color:#6B6580;line-height:1.45;overflow-wrap:anywhere;}',
      '.lok-auth-method-on{color:#1B7A4B !important;font-weight:700;}',
      '.lok-auth-method-btn{flex:0 0 auto;min-height:44px;padding:0 16px;border:1px solid #D4BFF9;border-radius:10px;background:#fff;font-family:inherit;font-size:13.5px;font-weight:700;color:#6002EE;cursor:pointer;}',
      '.lok-auth-method-btn:hover:not([disabled]){background:#F3EBFF;}',
      '.lok-auth-method-btn[disabled]{opacity:.6;cursor:default;}',
      '.lok-auth-method-btn.warn{border-color:#EBC4C1;color:#B3261E;}',
      '.lok-auth-method-btn.warn:hover:not([disabled]){background:#FDF3F2;}',
      '@media (max-width:479px){.lok-auth-card{padding:26px 18px;}.lok-auth-row{flex-direction:column;gap:0;}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  // ──────────────────────────────────────────────────────────────────────────
  // DOM helpers
  // ──────────────────────────────────────────────────────────────────────────
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  var EYE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z"/><circle cx="12" cy="12" r="3"/></svg>';
  var EYE_OFF_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>';
  function inputField(labelText, type, autocomplete, placeholder) {
    var wrap = el('div', 'lok-auth-field');
    var id = 'lok-in-' + Math.random().toString(36).slice(2, 8);
    var lb = el('label', null, labelText);
    lb.setAttribute('for', id);
    var input = document.createElement('input');
    input.type = type;
    input.id = id;
    if (autocomplete) input.setAttribute('autocomplete', autocomplete);
    if (placeholder) input.placeholder = placeholder;
    wrap.appendChild(lb);
    if (type === 'password') {
      // Wrap so a show/hide eye toggle can sit inside the field.
      var iw = el('div', 'lok-auth-inwrap');
      iw.appendChild(input);
      var tog = document.createElement('button');
      tog.type = 'button';
      tog.className = 'lok-auth-reveal';
      tog.setAttribute('aria-label', 'Show password');
      tog.innerHTML = EYE_SVG;
      tog.addEventListener('click', function () {
        var show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        tog.innerHTML = show ? EYE_OFF_SVG : EYE_SVG;
        tog.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
        input.focus();
      });
      iw.appendChild(tog);
      wrap.appendChild(iw);
    } else {
      wrap.appendChild(input);
    }
    return { wrap: wrap, input: input };
  }
  function primaryBtn(label) {
    var b = el('button', 'lok-auth-btn lok-auth-btn-primary');
    b.type = 'submit';
    b.textContent = label;
    b._label = label;
    return b;
  }
  function setBusy(btn, busy) {
    if (busy) {
      btn.disabled = true;
      btn.innerHTML = '<span class="lok-auth-spin"></span>';
    } else {
      btn.disabled = false;
      btn.textContent = btn._label;
    }
  }
  function errorBox() {
    var b = el('div', 'lok-auth-error');
    b.setAttribute('role', 'alert'); // showMsg is visual-only otherwise — announce to AT
    return b;
  }
  function infoBox() {
    var b = el('div', 'lok-auth-info');
    b.setAttribute('aria-live', 'polite');
    return b;
  }
  function showMsg(box, msg) {
    box.textContent = '';
    if (typeof msg === 'string') box.textContent = msg;
    else if (msg) box.appendChild(msg);
    box.classList.add('show');
  }
  function hideMsg(box) { box.classList.remove('show'); box.textContent = ''; }
  function linkBtn(text) {
    var a = el('a', 'lok-auth-link', text);
    a.setAttribute('role', 'button');
    a.setAttribute('tabindex', '0');
    // href-less anchors never click on Enter, and role=button demands Space too.
    a.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        a.click();
      }
    });
    return a;
  }
  function googleIconSVG() {
    var d = document.createElement('div');
    d.innerHTML =
      '<svg viewBox="0 0 48 48" aria-hidden="true">' +
      '<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>' +
      '<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>' +
      '<path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>' +
      '<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
    return d.firstChild;
  }
  function googleBtn(label) {
    var b = el('button', 'lok-auth-btn lok-auth-btn-google');
    b.type = 'button';
    b.appendChild(googleIconSVG());
    b.appendChild(document.createTextNode(label));
    return b;
  }
  function divider() { return el('div', 'lok-auth-divider', 'or'); }

  // Friendly error copy for supabase-js auth errors.
  function friendlyAuthError(err) {
    var msg = (err && (err.message || err.error_description)) || 'Something went wrong. Please try again.';
    var low = msg.toLowerCase();
    if (low.indexOf('invalid login credentials') >= 0) return 'That email and password don’t match. Please try again. Just signed up? Open the confirmation email we sent you first, then log in.';
    if (low.indexOf('user already registered') >= 0) return 'An account with this email already exists. Try logging in instead.';
    if (low.indexOf('password should') >= 0 || low.indexOf('password must') >= 0) {
      return 'Password needs at least 8 characters, with an uppercase letter, a lowercase letter, a number, and a symbol.';
    }
    if (low.indexOf('rate limit') >= 0 || low.indexOf('too many') >= 0) return 'Too many attempts. Please wait a minute and try again.';
    if (low.indexOf('captcha') >= 0) return 'Please complete the verification challenge and try again.';
    return msg;
  }
  function isUnconfirmedError(err) {
    var msg = ((err && err.message) || '').toLowerCase();
    return msg.indexOf('email not confirmed') >= 0 || msg.indexOf('not confirmed') >= 0;
  }

  // ── Turnstile (dormant until LOKALI_TURNSTILE_SITE_KEY is set — Phase E) ──
  var _turnstileLoading = null;
  function loadTurnstile() {
    if (window.turnstile) return Promise.resolve();
    if (_turnstileLoading) return _turnstileLoading;
    _turnstileLoading = new Promise(function (resolve) {
      var sc = document.createElement('script');
      sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      sc.async = true;
      sc.onload = function () { resolve(); };
      sc.onerror = function () { resolve(); }; // fail open — Supabase enforces server-side
      document.head.appendChild(sc);
    });
    return _turnstileLoading;
  }
  // Attach a Turnstile widget into `form` (before the submit button). Returns
  // { token(), reset() } — token() is null when the widget is disabled/unsolved.
  // Tokens are SINGLE-USE: a failed submit consumes one server-side, so every
  // submit error path must reset() or the retry re-sends the spent token.
  function attachTurnstile(container) {
    if (!TURNSTILE_KEY) return { token: function () { return null; }, reset: function () {}, gate: function () {} };
    var holder = el('div', 'lok-auth-turnstile');
    container.appendChild(holder);
    var tok = null;
    var wid = null;
    // 2026-11-24: buttons wait for the robot check. Before this, "Log in" looked
    // ready while Turnstile was still verifying, and an early click came back
    // "Please complete the verification challenge" (seen live 11-22). `released`
    // = the widget could not run at all (script blocked, render threw, widget
    // error): stop gating so the click reaches Supabase and shows the friendly
    // error, instead of a button stuck on "checking" forever.
    // v1.4.687: when Cloudflare asks for a tick (interactive challenge) the button
    // says so instead of "checking"; and a wait that stalls for 20 s frees the
    // button (the click then shows the friendly "complete the verification" error)
    // so a visitor is never left on a button that does nothing and says nothing.
    var gated = [];
    var released = false;   // widget cannot run at all: stop gating for good
    var stalled = false;    // this wait ran past 20 s: free the button until the next reset
    var needTick = false;   // Cloudflare is showing the "Verify you are human" box
    var stallTimer = null;
    var WAIT_LABEL = 'One moment, checking\u2026';
    var TICK_LABEL = 'Tick the box above first';
    function armStall() {
      clearTimeout(stallTimer);
      stalled = false;
      stallTimer = setTimeout(function () { if (!tok) { stalled = true; paint(); } }, 20000);
    }
    function paint() {
      gated.forEach(function (b) {
        if (b.querySelector('.lok-auth-spin')) return; // mid-submit: setBusy owns it
        if (!tok && !released && (!stalled || needTick)) { // a tick request keeps its own label
          b.disabled = true;
          b.classList.add('lok-auth-btn-wait');
          b.textContent = needTick ? TICK_LABEL : WAIT_LABEL;
        } else if (b.classList.contains('lok-auth-btn-wait')) {
          b.disabled = false;
          b.classList.remove('lok-auth-btn-wait');
          b.textContent = b._label;
        }
      });
    }
    function release() { released = true; paint(); }
    var giveUp = setTimeout(function () { if (wid == null) release(); }, 10000);
    loadTurnstile().then(function () {
      if (!window.turnstile) { release(); return; }
      try {
        wid = window.turnstile.render(holder, {
          sitekey: TURNSTILE_KEY,
          theme: 'light', // default 'auto' rendered an ink-dark widget on the light card for dark-mode visitors
          callback: function (t) { tok = t; needTick = false; clearTimeout(stallTimer); paint(); },
          'expired-callback': function () { tok = null; armStall(); paint(); },
          'timeout-callback': function () { tok = null; armStall(); paint(); },
          'before-interactive-callback': function () { needTick = true; paint(); },
          'after-interactive-callback': function () { needTick = false; paint(); },
          'error-callback': function () { tok = null; release(); }
        });
        clearTimeout(giveUp);
      } catch (e) { release(); }
    });
    return {
      token: function () { return tok; },
      reset: function () {
        tok = null;
        try { if (wid != null && window.turnstile) window.turnstile.reset(wid); } catch (e) {}
        armStall();
        paint();
      },
      gate: function (btn) { if (btn) { if (!gated.length) armStall(); gated.push(btn); paint(); } }
    };
  }

  // ──────────────────────────────────────────────────────────────────────────
  // FORMS
  // ──────────────────────────────────────────────────────────────────────────
  function signInWithGoogle(errBox) {
    // Signup intent (if any) survives in sessionStorage across the OAuth
    // round-trip (same tab), so the role gate is still honored on return.
    readyP.then(function () {
      if (!_client) return;
      _client.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin + SIGN_IN_PATH,
          // #81: always show Google's account chooser — without this a re-login
          // silently reuses the last Google account, stranding multi-account users.
          queryParams: { prompt: 'select_account' }
        }
      }).then(function (res) {
        if (res && res.error && errBox) showMsg(errBox, friendlyAuthError(res.error));
      });
    });
  }

  // Sign-in form. opts: { overlay, root } — root is the container to re-render
  // into when swapping to reset/sign-up views.
  function renderSignIn(root, opts) {
    opts = opts || {};
    root.innerHTML = '';
    var box = el('div', 'lok-auth');
    var card = el('div', 'lok-auth-card');
    card.appendChild(el('h2', null, 'Welcome back'));
    card.appendChild(el('p', 'lok-auth-sub', 'Log in to your Lokali account'));

    var err = errorBox();
    var info = infoBox();
    card.appendChild(err);
    card.appendChild(info);

    var g = googleBtn('Continue with Google');
    g.addEventListener('click', function () { signInWithGoogle(err); });
    card.appendChild(g);
    card.appendChild(divider());

    var form = document.createElement('form');
    form.setAttribute('novalidate', '');
    var email = inputField('Email', 'email', 'email', 'you@example.com');
    var pass = inputField('Password', 'password', 'current-password', '');
    form.appendChild(email.wrap);
    form.appendChild(pass.wrap);

    var captcha = attachTurnstile(form);
    var submit = primaryBtn('Log in');
    form.appendChild(submit);
    captcha.gate(submit);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      hideMsg(err); hideMsg(info);
      var em = (email.input.value || '').trim();
      var pw = pass.input.value || '';
      if (!em || !pw) { showMsg(err, 'Please enter your email and password.'); return; }
      setBusy(submit, true);
      readyP.then(function () {
        if (!_client) throw new Error('Auth is still loading. Please try again.');
        var creds = { email: em, password: pw };
        var ct = captcha.token();
        if (ct) creds.options = { captchaToken: ct };
        return _client.auth.signInWithPassword(creds);
      }).then(function (res) {
        setBusy(submit, false);
        if (res && res.error) {
          captcha.reset();
          if (isUnconfirmedError(res.error)) {
            var frag = document.createDocumentFragment();
            frag.appendChild(document.createTextNode('Please confirm your email first. Check your inbox. '));
            var resend = linkBtn('Resend confirmation');
            resend.addEventListener('click', function () {
              // /resend is captcha-gated like every auth endpoint — reuse the
              // login form's widget (the reset above minted a fresh token).
              var ro = { type: 'signup', email: em };
              var rct = captcha.token();
              if (rct) ro.options = { captchaToken: rct };
              _client.auth.resend(ro).then(function (r) {
                captcha.reset(); // single-use — a retry needs a fresh token
                if (r && r.error) showMsg(err, friendlyAuthError(r.error));
                else { hideMsg(err); showMsg(info, 'Confirmation email sent to ' + em + '. Check your inbox.'); }
              });
            });
            frag.appendChild(resend);
            showMsg(err, frag);
          } else {
            showMsg(err, friendlyAuthError(res.error));
          }
          return;
        }
        setSession(res && res.data && res.data.session);
        // onAuthStateChange also fires, but its dedupe may see the same user id
        // (e.g. re-login in the same tab) — drive the post-auth flow directly.
        if (opts.onAuthed) opts.onAuthed();
        else { syncUser().then(function () { routeAfterAuth(); }); }
      }).catch(function (ex) {
        setBusy(submit, false);
        captcha.reset();
        showMsg(err, friendlyAuthError(ex));
      });
    });

    card.appendChild(form);

    var links = el('div', 'lok-auth-links');
    var forgot = linkBtn('Forgot password?');
    forgot.addEventListener('click', function () { renderResetRequest(root, opts); });
    links.appendChild(forgot);
    links.appendChild(document.createElement('br'));
    links.appendChild(document.createTextNode('Don’t have an account? '));
    var su = linkBtn('Sign up');
    su.addEventListener('click', function () {
      if (opts.overlay) renderSignUpFlow(root, opts);
      else window.location.href = SIGN_UP_PATH;
    });
    links.appendChild(su);
    card.appendChild(links);

    box.appendChild(card);
    root.appendChild(box);
    return box;
  }

  // "Forgot password?" → email → reset link.
  function renderResetRequest(root, opts) {
    opts = opts || {};
    root.innerHTML = '';
    var box = el('div', 'lok-auth');
    var card = el('div', 'lok-auth-card');
    card.appendChild(el('h2', null, 'Reset your password'));
    card.appendChild(el('p', 'lok-auth-sub', 'Enter your email and we’ll send you a link to set a new password.'));
    var err = errorBox(); var info = infoBox();
    card.appendChild(err); card.appendChild(info);

    var form = document.createElement('form');
    form.setAttribute('novalidate', '');
    var email = inputField('Email', 'email', 'email', 'you@example.com');
    form.appendChild(email.wrap);
    var captcha = attachTurnstile(form);
    var submit = primaryBtn('Send reset link');
    form.appendChild(submit);
    captcha.gate(submit);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      hideMsg(err); hideMsg(info);
      var em = (email.input.value || '').trim();
      if (!em) { showMsg(err, 'Please enter your email.'); return; }
      setBusy(submit, true);
      readyP.then(function () {
        if (!_client) throw new Error('Auth is still loading. Please try again.');
        var o = { redirectTo: window.location.origin + SIGN_IN_PATH };
        var ct = captcha.token();
        if (ct) o.captchaToken = ct;
        return _client.auth.resetPasswordForEmail(em, o);
      }).then(function (res) {
        setBusy(submit, false);
        if (res && res.error) { captcha.reset(); showMsg(err, friendlyAuthError(res.error)); return; }
        captcha.reset(); // single-use token: a second click must not resend the spent one
        showMsg(info, 'Check your email. If an account exists for ' + em + ', a reset link is on its way.');
      }).catch(function (ex) { setBusy(submit, false); captcha.reset(); showMsg(err, friendlyAuthError(ex)); });
    });
    card.appendChild(form);

    var links = el('div', 'lok-auth-links');
    var back = linkBtn('← Back to log in');
    back.addEventListener('click', function () { renderSignIn(root, opts); });
    links.appendChild(back);
    card.appendChild(links);

    box.appendChild(card);
    root.appendChild(box);
  }

  // Rendered when the user returns from the reset email (PASSWORD_RECOVERY).
  function renderRecovery(root) {
    root.innerHTML = '';
    var box = el('div', 'lok-auth');
    var card = el('div', 'lok-auth-card');
    card.appendChild(el('h2', null, _inviteMode ? 'Welcome to Lokali! Choose a password' : 'Set a new password'));
    card.appendChild(el('p', 'lok-auth-sub', _inviteMode
      ? 'Francesca started your storefront for you. Pick a password and you\u2019ll land right in it.'
      : 'Choose a new password for your Lokali account.'));
    var err = errorBox(); var info = infoBox();
    card.appendChild(err); card.appendChild(info);

    var form = document.createElement('form');
    form.setAttribute('novalidate', '');
    var pw = inputField('New password', 'password', 'new-password', '');
    form.appendChild(pw.wrap);
    form.appendChild(el('div', 'lok-auth-hint', 'At least 8 characters, with an uppercase letter, a lowercase letter, a number, and a symbol.'));
    var submit = primaryBtn('Save new password');
    form.appendChild(submit);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      hideMsg(err); hideMsg(info);
      var val = pw.input.value || '';
      if (!val) { showMsg(err, 'Please enter a new password.'); return; }
      setBusy(submit, true);
      readyP.then(function () {
        if (!_client) throw new Error('Auth is still loading. Please try again.');
        return _client.auth.updateUser({ password: val });
      }).then(function (res) {
        setBusy(submit, false);
        if (res && res.error) { showMsg(err, friendlyAuthError(res.error)); return; }
        _recoveryMode = false;
        showMsg(info, 'Password updated! Taking you back in…');
        setTimeout(function () { syncUser().then(function () { routeAfterAuth(); }); }, 900);
      }).catch(function (ex) { setBusy(submit, false); showMsg(err, friendlyAuthError(ex)); });
    });
    card.appendChild(form);
    box.appendChild(card);
    root.appendChild(box);
  }

  // "Check your email" state after a successful sign-up.
  function renderCheckEmail(root, emailAddr) {
    root.innerHTML = '';
    var box = el('div', 'lok-auth');
    var card = el('div', 'lok-auth-card');
    var chk = el('div', 'lok-auth-check');
    var icon = el('div', 'lok-auth-check-icon');
    icon.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="#6002EE" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>';
    chk.appendChild(icon);
    chk.appendChild(el('h2', null, 'Check your email'));
    var sub = el('p', 'lok-auth-sub');
    sub.appendChild(document.createTextNode('We sent a confirmation link to '));
    var strong = document.createElement('strong');
    strong.textContent = emailAddr;
    sub.appendChild(strong);
    sub.appendChild(document.createTextNode('. Click it to activate your account, then log in.'));
    chk.appendChild(sub);
    var info = infoBox(); var err = errorBox();
    chk.appendChild(info); chk.appendChild(err);
    // /resend is captcha-gated and the signup form's token was consumed by
    // signUp — attach a fresh widget so the resend link can pass one.
    var captcha = attachTurnstile(chk);
    var links = el('div', 'lok-auth-links');
    links.appendChild(document.createTextNode('Didn’t get it? '));
    var resend = linkBtn('Resend email');
    resend.addEventListener('click', function () {
      hideMsg(info); hideMsg(err);
      readyP.then(function () {
        if (!_client) return;
        var o = { type: 'signup', email: emailAddr, options: { emailRedirectTo: window.location.origin + SIGN_IN_PATH } };
        var ct = captcha.token();
        if (ct) o.options.captchaToken = ct;
        _client.auth.resend(o).then(function (r) {
          captcha.reset(); // single-use — a retry needs a fresh token
          if (r && r.error) showMsg(err, friendlyAuthError(r.error));
          else showMsg(info, 'Confirmation email re-sent. Give it a minute (and check spam).');
        });
      });
    });
    links.appendChild(resend);
    chk.appendChild(links);
    // #156: ask "how did you hear about us?" while they wait for the email.
    // The account already exists (signUp succeeded) but there's no session yet,
    // so the answer is stashed and rides the FIRST successful auth-sync after
    // they confirm and log in (syncUser body). One-shot: skip also marks done.
    if (!heardAlreadyHandled()) {
      chk.appendChild(heardAboutBlock(function (choice, detail) {
        if (choice) writeHeardStash(choice, detail);
        else markHeardDone();
      }));
    }
    card.appendChild(chk);
    box.appendChild(card);
    root.appendChild(box);
  }

  // ── Sign-up role gate (ported 1:1 from the Clerk controller) ──────────────
  // Role is SET-ONCE at provisioning, and auth-sync can only stamp the right
  // one if a signup intent is stashed. The CTA flows stash it ("Become a
  // Vendor" → vendor, sign-up-to-save → customer), but anyone reaching
  // /sign-up cold — typed URL, or the "Sign up" link on /login — has NO intent
  // and would get the server default silently. So with no intent we ask first,
  // stash the answer, then show the form.
  function renderRoleChooser(root, opts) {
    var wrap = el('div', 'lok-role-gate');
    var h = el('h3', null, 'How will you use Lokali?');
    var sub = el('p', null, 'Just your starting point. Every account can shop, and you can open a storefront anytime.');
    var cards = el('div', 'lok-role-cards');

    // Font Awesome 6 solid icons, inlined as SVG (no FA dependency on the
    // page): bag-shopping for the customer card, shop for the vendor card.
    function faIcon(viewBox, pathD, color) {
      var NS = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', viewBox);
      svg.setAttribute('class', 'lok-role-icon');
      svg.setAttribute('aria-hidden', 'true');
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', pathD);
      p.setAttribute('fill', color);
      svg.appendChild(p);
      return svg;
    }
    var FA_BAG = 'M160 112c0-35.3 28.7-64 64-64s64 28.7 64 64l0 48-128 0 0-48zm-48 48l-64 0c-26.5 0-48 21.5-48 48L0 464c0 26.5 21.5 48 48 48l352 0c26.5 0 48-21.5 48-48l0-256c0-26.5-21.5-48-48-48l-64 0 0-48C336 50.1 285.9 0 224 0S112 50.1 112 112l0 48zm24 48a24 24 0 1 1 0 48 24 24 0 1 1 0-48zm152 24a24 24 0 1 1 48 0 24 24 0 1 1 -48 0z';
    var FA_SHOP = 'M36.8 192l566.3 0c20.3 0 36.8-16.5 36.8-36.8c0-7.3-2.2-14.4-6.2-20.4L558.2 21.4C549.3 8 534.4 0 518.3 0L121.7 0c-16 0-31 8-39.9 21.4L6.2 134.7c-4 6.1-6.2 13.2-6.2 20.4C0 175.5 16.5 192 36.8 192zM64 224l0 160 0 80c0 26.5 21.5 48 48 48l224 0c26.5 0 48-21.5 48-48l0-80 0-160-64 0 0 160-192 0 0-160-64 0zm448 0l0 256c0 17.7 14.3 32 32 32s32-14.3 32-32l0-256-64 0z';

    function card(icon, title, desc, role) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'lok-role-card';
      var t = el('span', 'lok-role-title');
      t.appendChild(icon);
      t.appendChild(document.createTextNode(title));
      var d = el('span', 'lok-role-desc', desc);
      b.appendChild(t);
      b.appendChild(d);
      b.addEventListener('click', function () {
        setSignupIntent(role);
        renderSignUpFlow(root, opts);
      });
      return b;
    }

    cards.appendChild(card(faIcon('0 0 448 512', FA_BAG, '#FF8D00'), "I'm here to shop", 'Discover local makers, follow your favorites, and message the businesses near you.', 'customer'));
    cards.appendChild(card(faIcon('0 0 640 512', FA_SHOP, '#6002EE'), "I want to sell", 'Open a storefront to list your business and get found by locals. Free to start, and you can still shop, too.', 'vendor'));

    var login = el('div', 'lok-role-login');
    login.appendChild(document.createTextNode('Already have an account? '));
    var loginA = document.createElement('a');
    loginA.href = SIGN_IN_PATH;
    loginA.textContent = 'Log in';
    if (opts && opts.overlay) {
      loginA.addEventListener('click', function (e) {
        e.preventDefault();
        renderSignIn(root, opts);
      });
    }
    login.appendChild(loginA);

    wrap.appendChild(h);
    wrap.appendChild(sub);
    wrap.appendChild(cards);
    wrap.appendChild(login);

    root.innerHTML = '';
    var box = el('div', 'lok-auth');
    var cardEl = el('div', 'lok-auth-card');
    cardEl.appendChild(wrap);
    box.appendChild(cardEl);
    root.appendChild(box);
  }

  // Sign-up form (shown only once an intent exists).
  function renderSignUpForm(root, opts) {
    opts = opts || {};
    var intent = getSignupIntent();
    // Re-stamp the stash so its TTL can't lapse mid-form — the answer shown in
    // the note above the form must be the one the submit sends (#101 edge).
    if (intent) setSignupIntent(intent);
    root.innerHTML = '';
    var box = el('div', 'lok-auth');
    var card = el('div', 'lok-auth-card');

    // Person-first "starting point" note (#66): every account can shop; the
    // vendor answer just fast-tracks storefront setup. "Change" re-opens the
    // chooser before the account is minted.
    var note = el('div', 'lok-role-note');
    note.appendChild(document.createTextNode(
      intent === 'vendor' ? 'Setting up your storefront. ' : 'Signing up to shop. '));
    var change = linkBtn('Change');
    change.addEventListener('click', function () {
      clearSignupIntent();
      renderRoleChooser(root, opts);
    });
    note.appendChild(change);
    card.appendChild(note);

    // Follow context (lokali-favorites.js / vendor-listing / heart-nav): the
    // shopper tapped Follow on a vendor, so say what following gets them.
    var fc = (intent !== 'vendor' && _followCtx) ? _followCtx : null;
    card.appendChild(el('h2', null, fc && fc.name ? 'Follow ' + fc.name : (fc ? 'Follow the makers you like' : 'Create your account')));
    card.appendChild(el('p', 'lok-auth-sub', intent === 'vendor'
      ? 'Get your business in front of nearby customers.'
      : (fc && fc.name
          ? 'Create an account and we\u2019ll email you once a week when ' + (fc.first ? fc.first + ' posts' : 'they post') + ' where they\u2019ll be, what\u2019s new, or a sale. Unsubscribe anytime.'
          : (fc ? 'Create an account to follow vendors and get their market dates each week.'
                : 'Follow local vendors and hear what they are up to each week. The Neighborhood Edit, our monthly note about new neighbors, comes with your account. Both can be turned off any time.'))));

    var err = errorBox(); var info = infoBox();
    card.appendChild(err); card.appendChild(info);

    var g = googleBtn('Continue with Google');
    g.addEventListener('click', function () { signInWithGoogle(err); });
    card.appendChild(g);
    card.appendChild(divider());

    var form = document.createElement('form');
    form.setAttribute('novalidate', '');
    var row = el('div', 'lok-auth-row');
    var first = inputField('First name', 'text', 'given-name', '');
    var last = inputField('Last name', 'text', 'family-name', '');
    row.appendChild(first.wrap);
    row.appendChild(last.wrap);
    form.appendChild(row);
    var email = inputField('Email', 'email', 'email', 'you@example.com');
    var pass = inputField('Password', 'password', 'new-password', '');
    form.appendChild(email.wrap);
    form.appendChild(pass.wrap);
    form.appendChild(el('div', 'lok-auth-hint', 'At least 8 characters, with an uppercase letter, a lowercase letter, a number, and a symbol.'));

    var captcha = attachTurnstile(form);
    var submit = primaryBtn(fc && fc.name ? 'Create account and follow' : 'Create account');
    form.appendChild(submit);
    captcha.gate(submit);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      hideMsg(err); hideMsg(info);
      var em = (email.input.value || '').trim();
      var pw = pass.input.value || '';
      if (!em || !pw) { showMsg(err, 'Please fill in your email and a password.'); return; }
      setBusy(submit, true);
      readyP.then(function () {
        if (!_client) throw new Error('Auth is still loading. Please try again.');
        var o = {
          data: {
            first_name: (first.input.value || '').trim(),
            last_name: (last.input.value || '').trim(),
            // render-time intent: always matches the on-screen note, even if
            // the sessionStorage stash expired while the form sat open.
            intended_role: intent || 'customer'
          },
          emailRedirectTo: window.location.origin + SIGN_IN_PATH
        };
        // #156: first-touch rides user_metadata so ensure_app_user can store it
        // even when this browser's auth-sync never fires (server sanitizes).
        var _ft = readFirstTouch();
        if (_ft) o.data.signup_source = _ft;
        var ct = captcha.token();
        if (ct) o.captchaToken = ct;
        return _client.auth.signUp({ email: em, password: pw, options: o });
      }).then(function (res) {
        setBusy(submit, false);
        if (res && res.error) { captcha.reset(); showMsg(err, friendlyAuthError(res.error)); return; }
        // #110 GA4: account created (covers both confirm-pending and auto-confirm).
        // Google-OAuth signups navigate away pre-event — not captured here.
        try {
          if (typeof window.gtag === 'function') {
            var _gaIntent = ''; try { _gaIntent = String(sessionStorage.getItem('lokali_signup_intent') || '').split(':')[0]; } catch (e2) {}
            var _gaSrc = _promptSource; try { _gaSrc = _gaSrc || sessionStorage.getItem('lokali_prompt_source') || ''; } catch (e4) {}
            window.gtag('event', 'sign_up', { method: 'email', intent: _gaIntent || 'unknown', source: _gaSrc || 'page' });
          }
        } catch (e3) {}
        var d = (res && res.data) || {};
        if (d.session) {
          // Auto-confirm path (confirmations off) — proceed like a sign-in.
          setSession(d.session);
          if (opts.onAuthed) opts.onAuthed();
          else { syncUser().then(function () { routeAfterAuth(); }); }
          return;
        }
        // Confirm-email path (production): show the friendly waiting state.
        // The intent stays stashed; the post-confirmation login syncs it.
        renderCheckEmail(root, em);
      }).catch(function (ex) {
        setBusy(submit, false);
        captcha.reset();
        showMsg(err, friendlyAuthError(ex));
      });
    });
    card.appendChild(form);

    var links = el('div', 'lok-auth-links');
    links.appendChild(document.createTextNode('Already have an account? '));
    var si = linkBtn('Log in');
    si.addEventListener('click', function () {
      if (opts.overlay) renderSignIn(root, opts);
      else window.location.href = SIGN_IN_PATH;
    });
    links.appendChild(si);
    card.appendChild(links);

    box.appendChild(card);
    root.appendChild(box);
  }

  // Role gate first when no intent is stashed; else the form.
  function renderSignUpFlow(root, opts) {
    if (!getSignupIntent()) renderRoleChooser(root, opts);
    else renderSignUpForm(root, opts);
  }

  // ── Sign-in methods (F 2026-09-20: "some people may want to decouple google or
  // couple it later") ──────────────────────────────────────────────────────────
  // Password and Google are two ways into ONE account. This section shows which
  // are on and lets the person add or remove one:
  //   - Google-only account  -> "Set a password" (updateUser({password}) is the
  //     documented way to add email + password to an OAuth account)
  //   - password account     -> "Connect Google" (linkIdentity; needs MANUAL
  //     LINKING switched on in Supabase Auth, otherwise it answers with an error
  //     and we say so)
  //   - "Disconnect Google"  -> ONLY when Supabase reports two or more linked
  //     identities, which is its own rule for unlinkIdentity. That is the lock-out
  //     guard: the last way in can never be removed from here.
  // The Google round trip leaves the page. LINK_RETURN remembers where it started
  // so routeAfterAuthCore() can bring the person back to this panel with a result.
  var LINK_RETURN_KEY = 'LOKALI_LINK_RETURN';
  var LINK_NOTE_KEY = 'LOKALI_LINK_NOTE';
  var METHODS_HASH = '#sign-in-methods';
  // Captured at parse time: supabase-js may tidy the URL before we look.
  var _bootAuthError = (function () {
    try {
      var m = /[?&#]error_description=([^&#]*)/.exec(window.location.search + window.location.hash);
      return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
    } catch (e) { return ''; }
  })();
  function ssGet(k) { try { return window.sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { window.sessionStorage.setItem(k, v); } catch (e) {} }
  function ssDel(k) { try { window.sessionStorage.removeItem(k); } catch (e) {} }
  function friendlyLinkError(err) {
    var msg = String((err && (err.message || err.error_description)) || err || '');
    var low = msg.toLowerCase();
    if (low.indexOf('manual linking') >= 0) return 'Connecting Google is not switched on yet. Please contact us and we will help.';
    if (low.indexOf('already') >= 0 && (low.indexOf('linked') >= 0 || low.indexOf('exists') >= 0)) {
      return 'That Google account already belongs to another Lokali account. Sign in with it to use that account, or pick a different Google account.';
    }
    if (low.indexOf('single') >= 0 || low.indexOf('at least') >= 0) return 'Google is the only way into this account right now, so it cannot be disconnected.';
    return friendlyAuthError(typeof err === 'string' ? { message: err } : err);
  }
  // 2026-11-10 RETURN AFTER SIGN-UP (reviews campaign): a shopper who opens a
  // vendor's review link signed out creates an account in the overlay. In
  // production that means a confirm email, and the confirm link opens /login,
  // usually in a NEW tab, so sessionStorage (and the review link) was gone and
  // the customer branch below sent them to the homepage. Google sign-in landed
  // on /login the same way. The page that opens the overlay may now pass
  // opts.returnTo (a same-origin path); it is kept in localStorage for a day and
  // honoured ONCE, for a customer landing on an auth page. Vendor and admin
  // routing are untouched.
  var AUTH_RETURN_KEY = 'lokali_auth_return';
  var AUTH_RETURN_RE = /^\/(?!\/)[A-Za-z0-9\-_\/.]*(\?[A-Za-z0-9\-_=&%.]*)?(#[A-Za-z0-9\-_]*)?$/;
  function setAuthReturn(path) {
    try {
      path = String(path || '');
      if (!AUTH_RETURN_RE.test(path) || path.length > 300) return;
      window.localStorage.setItem(AUTH_RETURN_KEY, JSON.stringify({ path: path, t: Date.now() }));
    } catch (e) {}
  }
  function clearAuthReturn() { try { window.localStorage.removeItem(AUTH_RETURN_KEY); } catch (e) {} }
  function takeAuthReturn() {
    var st = null;
    try { st = JSON.parse(window.localStorage.getItem(AUTH_RETURN_KEY) || 'null'); } catch (e) {}
    clearAuthReturn();
    if (!st || !st.path || !st.t || (Date.now() - st.t) > 24 * 60 * 60 * 1000) return false;
    if (!AUTH_RETURN_RE.test(st.path)) return false;
    if (!redirectBudgetOk()) return false;
    window.location.href = st.path;
    return true;
  }
  // 2026-12-31 RETURN TO THE DASHBOARD PAGE THAT WAS ASKED FOR (experience test
  // 12-24, F 'Yes, fix it'): an email button to Orders, Profile, Marketing...
  // opened signed out bounced to /login and then always to the dashboard home.
  // The page is remembered for this tab only, half an hour, used ONCE, for a
  // vendor only. Path + a plain #section; the query string is never kept (it can
  // carry a token). Must run at parse time: lokali-dashboard.js bounces to
  // /login right after this file loads, before the auth client has booted.
  var DASH_RETURN_KEY = 'lokali_dash_return';
  var DASH_RETURN_RE = /^\/vendor-dashboard\/[a-z0-9\-]{1,40}(#[A-Za-z0-9\-_]{1,80})?$/;
  var _signingOut = false;
  var _dashReturning = false; // log-in can route twice; the second pass must not override the first
  function rememberDashPage() {
    if (_signingOut || !isDashboardPath() || /not found/i.test(document.title || '')) return;
    var path = window.location.pathname.replace(/\/+$/, '');
    var hash = window.location.hash || '';
    if (!DASH_RETURN_RE.test(path + hash)) hash = '';
    if (!DASH_RETURN_RE.test(path)) return;
    ssSet(DASH_RETURN_KEY, JSON.stringify({ path: path + hash, t: Date.now() }));
  }
  function takeDashReturn() {
    if (_dashReturning) return true;
    var raw = ssGet(DASH_RETURN_KEY); if (!raw) return false;
    ssDel(DASH_RETURN_KEY);
    var st = null; try { st = JSON.parse(raw); } catch (e) {}
    if (!st || !st.path || !st.t || (Date.now() - st.t) > 30 * 60 * 1000) return false;
    if (!DASH_RETURN_RE.test(st.path)) return false;
    if (!redirectBudgetOk()) return false;
    _dashReturning = true;
    window.location.href = st.path;
    return true;
  }
  if (!cachedRole()) rememberDashPage();
  // #215: a "link your storefronts" email opened signed-out had its token stashed
  // by lokali-dashboard.js. After sign-in, land on Settings, which reads the
  // stash and shows the confirm card. Half an hour, this tab only.
  function takeStorefrontLinkReturn() {
    var raw = ssGet('LOKALI_SF_LINK'); if (!raw) return false;
    var st = null; try { st = JSON.parse(raw); } catch (e) {}
    if (!st || !st.token || !st.t || (Date.now() - st.t) > 30 * 60 * 1000) { ssDel('LOKALI_SF_LINK'); return false; }
    if (!redirectBudgetOk()) return false;
    window.location.href = '/vendor-dashboard/settings#lok-sf';
    return true;
  }
  function consumeLinkReturn() {
    var raw = ssGet(LINK_RETURN_KEY);
    if (!raw) return false;
    ssDel(LINK_RETURN_KEY);
    var st = null; try { st = JSON.parse(raw); } catch (e) {}
    if (!st || !st.path || !st.t || (Date.now() - st.t) > 10 * 60 * 1000) return false;
    if (!/^\/[A-Za-z0-9\-_\/]*$/.test(st.path)) return false; // same-origin path only
    ssSet(LINK_NOTE_KEY, JSON.stringify(_bootAuthError
      ? { ok: false, msg: friendlyLinkError(_bootAuthError) }
      : { ok: true, msg: 'Google is connected. You can sign in with either one now.' }));
    var here = String(window.location.pathname || '').replace(/\/+$/, '') || '/';
    if (here === st.path) { maybeOpenMethodsPanel(true); return true; }
    window.location.replace(st.path + METHODS_HASH);
    return true;
  }
  function takeLinkNote() {
    var raw = ssGet(LINK_NOTE_KEY); if (!raw) return null;
    ssDel(LINK_NOTE_KEY);
    try { return JSON.parse(raw); } catch (e) { return null; }
  }
  // Opens the panel when a page is loaded with #sign-in-methods (the return leg
  // above, or a plain link from Settings). Waits briefly for the session.
  function maybeOpenMethodsPanel(force) {
    if (!force && window.location.hash !== METHODS_HASH) return;
    var tries = 0;
    (function go() {
      if (_session && window.LokaliAuth && window.LokaliAuth.openAccountPanel) {
        try { if (window.location.hash === METHODS_HASH) window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) {}
        window.LokaliAuth.openAccountPanel();
      } else if (tries++ < 40) setTimeout(go, 250);
    })();
  }

  function renderSignInMethods(card, onState) {
    var sec = el('div', 'lok-auth-section');
    sec.appendChild(el('h4', null, 'How you sign in'));
    sec.appendChild(el('p', 'lok-auth-section-sub', 'Use a password, Google, or both. One account either way, and you always keep at least one.'));
    var err = errorBox(); var info = infoBox();
    sec.appendChild(err); sec.appendChild(info);
    var list = el('div');
    list.appendChild(el('div', 'lok-auth-hint', 'Checking how you sign in\u2026'));
    sec.appendChild(list);
    card.appendChild(sec);
    var note = takeLinkNote();
    if (note && note.msg) showMsg(note.ok ? info : err, note.msg);

    function row(title, status, on) {
      var r = el('div', 'lok-auth-method');
      var t = el('div', 'lok-auth-method-txt');
      t.appendChild(el('b', null, title));
      t.appendChild(el('span', on ? 'lok-auth-method-on' : null, status));
      r.appendChild(t);
      return { row: r, txt: t };
    }
    function draw(ids) {
      list.innerHTML = '';
      var google = null, emailId = null;
      for (var i = 0; i < ids.length; i++) {
        if (ids[i].provider === 'google' && !google) google = ids[i];
        if (ids[i].provider === 'email' && !emailId) emailId = ids[i];
      }
      var meta = (_user && _user.user_metadata) || {};
      var hasPw = !!emailId || meta.has_password === true;
      if (typeof onState === 'function') onState({ hasPassword: hasPw, google: !!google });

      var pwRow = row('Email and password', hasPw ? 'On' : 'Not set up. Add a password below to sign in without Google.', hasPw);
      list.appendChild(pwRow.row);

      var gEmail = google && google.identity_data && google.identity_data.email;
      var gRow = row('Google', google ? ('Connected' + (gEmail ? ' as ' + gEmail : '')) : 'Not connected', !!google);
      if (!google) {
        var connect = el('button', 'lok-auth-method-btn', 'Connect Google'); connect.type = 'button';
        connect.addEventListener('click', function () {
          hideMsg(err); hideMsg(info);
          connect.disabled = true;
          var back = String(window.location.pathname || '/').replace(/\/+$/, '') || '/';
          ssSet(LINK_RETURN_KEY, JSON.stringify({ path: back, t: Date.now() }));
          readyP.then(function () {
            if (!_client || typeof _client.auth.linkIdentity !== 'function') throw new Error('Auth is still loading. Please try again.');
            return _client.auth.linkIdentity({
              provider: 'google',
              options: { redirectTo: window.location.origin + SIGN_IN_PATH, queryParams: { prompt: 'select_account' } }
            });
          }).then(function (res) {
            if (res && res.error) { ssDel(LINK_RETURN_KEY); connect.disabled = false; showMsg(err, friendlyLinkError(res.error)); }
            // success = the browser is already leaving for Google
          }).catch(function (ex) { ssDel(LINK_RETURN_KEY); connect.disabled = false; showMsg(err, friendlyLinkError(ex)); });
        });
        gRow.row.appendChild(connect);
      } else if (ids.length >= 2) {
        var off = el('button', 'lok-auth-method-btn warn', 'Disconnect'); off.type = 'button';
        var armed = false;
        off.addEventListener('click', function () {
          hideMsg(err); hideMsg(info);
          if (!armed) { armed = true; off.textContent = 'Yes, disconnect Google'; return; }
          off.disabled = true;
          readyP.then(function () { return _client.auth.unlinkIdentity(google); }).then(function (res) {
            if (res && res.error) { off.disabled = false; armed = false; off.textContent = 'Disconnect'; showMsg(err, friendlyLinkError(res.error)); return; }
            showMsg(info, 'Google is disconnected. From now on, sign in with your email and password.');
            load();
          }).catch(function (ex) { off.disabled = false; armed = false; off.textContent = 'Disconnect'; showMsg(err, friendlyLinkError(ex)); });
        });
        gRow.row.appendChild(off);
      } else {
        gRow.txt.appendChild(el('span', null, hasPw
          ? 'Google cannot be disconnected from this account from here. Contact us and we will sort it out.'
          : 'To disconnect Google later, set a password first. You always need one way in.'));
      }
      list.appendChild(gRow.row);
    }
    function load() {
      readyP.then(function () {
        if (!_client || typeof _client.auth.getUserIdentities !== 'function') throw new Error('unavailable');
        return _client.auth.getUserIdentities();
      }).then(function (res) {
        if (res && res.error) throw res.error;
        draw((res && res.data && res.data.identities) || []);
      }).catch(function () {
        // Fall back to the identities on the session user rather than an empty panel.
        draw((_user && _user.identities) || []);
      });
    }
    load();
    return { reload: load };
  }

  // ── Account panel: sign-in methods + change email + change password ───────
  function renderAccountPanel(root) {
    root.innerHTML = '';
    var box = el('div', 'lok-auth');
    var card = el('div', 'lok-auth-card');
    card.appendChild(el('h2', null, 'Sign-in & security'));
    card.appendChild(el('p', 'lok-auth-sub', 'Manage how you sign in to Lokali.'));

    var _pwState = { hasPassword: true };
    var _pwPaint = null;
    var methods = renderSignInMethods(card, function (st) { _pwState = st; if (_pwPaint) _pwPaint(); });

    // — Change email —
    var secE = el('div', 'lok-auth-section');
    secE.appendChild(el('h4', null, 'Change email'));
    secE.appendChild(el('p', 'lok-auth-section-sub',
      'For security, we’ll send confirmation links to BOTH your current and new address. Click both to finish the change.'));
    var errE = errorBox(); var infoE = infoBox();
    secE.appendChild(errE); secE.appendChild(infoE);
    var formE = document.createElement('form');
    formE.setAttribute('novalidate', '');
    var newEmail = inputField('New email', 'email', 'email', (_user && _user.email) || 'you@example.com');
    formE.appendChild(newEmail.wrap);
    var subE = primaryBtn('Update email');
    formE.appendChild(subE);
    formE.addEventListener('submit', function (e) {
      e.preventDefault();
      hideMsg(errE); hideMsg(infoE);
      var em = (newEmail.input.value || '').trim();
      if (!em) { showMsg(errE, 'Please enter your new email.'); return; }
      setBusy(subE, true);
      readyP.then(function () {
        if (!_client) throw new Error('Auth is still loading. Please try again.');
        return _client.auth.updateUser({ email: em });
      }).then(function (res) {
        setBusy(subE, false);
        if (res && res.error) { showMsg(errE, friendlyAuthError(res.error)); return; }
        showMsg(infoE, 'Confirmation links sent to both inboxes. Click both to complete the change.');
      }).catch(function (ex) { setBusy(subE, false); showMsg(errE, friendlyAuthError(ex)); });
    });
    secE.appendChild(formE);
    card.appendChild(secE);

    // — Change password —
    var secP = el('div', 'lok-auth-section');
    var pwTitle = el('h4', null, 'Change password');
    secP.appendChild(pwTitle);
    var pwSub = el('p', 'lok-auth-section-sub',
      'If it’s been a while since you signed in, we may ask you to log in again first.');
    secP.appendChild(pwSub);
    var errP = errorBox(); var infoP = infoBox();
    secP.appendChild(errP); secP.appendChild(infoP);
    var formP = document.createElement('form');
    formP.setAttribute('novalidate', '');
    var newPass = inputField('New password', 'password', 'new-password', '');
    formP.appendChild(newPass.wrap);
    formP.appendChild(el('div', 'lok-auth-hint', 'At least 8 characters, with an uppercase letter, a lowercase letter, a number, and a symbol.'));
    var subP = primaryBtn('Update password');
    formP.appendChild(subP);
    // A Google-only account has no password to "change": say "Set a password".
    _pwPaint = function () {
      var has = _pwState.hasPassword;
      pwTitle.textContent = has ? 'Change password' : 'Set a password';
      pwSub.textContent = has
        ? 'If it’s been a while since you signed in, we may ask you to log in again first.'
        : 'Add a password so you can sign in with your email as well as Google. Google keeps working.';
      subP._label = has ? 'Update password' : 'Set password'; // setBusy() restores from _label
      if (!subP.disabled) subP.textContent = subP._label;
    };
    _pwPaint();
    formP.addEventListener('submit', function (e) {
      e.preventDefault();
      hideMsg(errP); hideMsg(infoP);
      var pw = newPass.input.value || '';
      if (!pw) { showMsg(errP, 'Please enter a new password.'); return; }
      setBusy(subP, true);
      readyP.then(function () {
        if (!_client) throw new Error('Auth is still loading. Please try again.');
        // has_password is only a wording hint for this panel (Supabase does not
        // say whether a Google-created account has a password); never trusted
        // for access decisions.
        return _client.auth.updateUser({ password: pw, data: { has_password: true } });
      }).then(function (res) {
        setBusy(subP, false);
        if (res && res.error) { showMsg(errP, friendlyAuthError(res.error)); return; }
        newPass.input.value = '';
        var wasSet = !_pwState.hasPassword;
        if (res && res.data && res.data.user) _user = res.data.user;
        showMsg(infoP, wasSet ? 'Password set. You can now sign in with your email and this password.' : 'Password updated.');
        _pwPaint();
        if (methods && methods.reload) methods.reload();
      }).catch(function (ex) { setBusy(subP, false); showMsg(errP, friendlyAuthError(ex)); });
    });
    secP.appendChild(formP);
    card.appendChild(secP);

    box.appendChild(card);
    root.appendChild(box);
  }

  // ──────────────────────────────────────────────────────────────────────────
  // OVERLAY MODAL (openSignUp / openSignIn / openAccountPanel host)
  // ──────────────────────────────────────────────────────────────────────────
  var _overlay = null;
  // 2026-10-11 follow context: openSignUp({follow:{name,first}|{generic:true}, source})
  // names the vendor the shopper just tapped Follow on, so the form says what
  // the account is for. Cleared when the overlay closes.
  var _followCtx = null;
  var _promptSource = '';
  var _overlayPrevFocus = null; // element to hand focus back to on close
  function closeOverlay() {
    _followCtx = null;
    if (_overlay && _overlay.parentNode) _overlay.parentNode.removeChild(_overlay);
    _overlay = null;
    document.removeEventListener('keydown', overlayKeydown, true);
    if (_overlayPrevFocus && typeof _overlayPrevFocus.focus === 'function') {
      try { _overlayPrevFocus.focus(); } catch (e) {}
    }
    _overlayPrevFocus = null;
  }
  function overlayKeydown(e) {
    if (e.key === 'Escape') { e.stopPropagation(); closeOverlay(); return; }
    // aria-modal promises focus can't leave the dialog — wrap Tab inside it.
    if (e.key === 'Tab' && _overlay) {
      var list = _overlay.querySelectorAll('a[href],button:not([disabled]),input,[tabindex="0"]');
      var items = [];
      for (var i = 0; i < list.length; i++) {
        if (list[i].offsetParent !== null) items.push(list[i]);
      }
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      var active = document.activeElement;
      if (e.shiftKey) {
        if (active === first || !_overlay.contains(active)) { e.preventDefault(); last.focus(); }
      } else if (active === last || !_overlay.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    }
  }
  function openOverlay(build) {
    injectStyles();
    closeOverlay();
    _overlayPrevFocus = document.activeElement || null;
    var ov = el('div', 'lok-auth-overlay');
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    var modal = el('div', 'lok-auth-modal');
    var close = el('button', 'lok-auth-close', '✕');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.addEventListener('click', closeOverlay);
    modal.appendChild(close);
    var body = el('div');
    modal.appendChild(body);
    ov.appendChild(modal);
    ov.addEventListener('mousedown', function (e) {
      if (e.target === ov) closeOverlay();
    });
    document.addEventListener('keydown', overlayKeydown, true);
    document.body.appendChild(ov);
    _overlay = ov;
    build(body);
    var firstInput = modal.querySelector('input,button.lok-role-card');
    if (firstInput) { try { firstInput.focus(); } catch (e) {} }
  }

  // Post-auth handler for overlay flows: close the modal, sync+route (the
  // 'lokali:authed' event lets the pending page action — save/share — finish).
  function overlayAuthed() {
    clearAuthReturn(); // finished on the page that asked: nothing to return to
    closeOverlay();
    syncUser().then(function () { routeAfterAuth(); });
  }

  // ──────────────────────────────────────────────────────────────────────────
  // PAGE MOUNTS (same element ids the Clerk widgets mounted into)
  // ──────────────────────────────────────────────────────────────────────────
  function mountAuthUI() {
    // Recovery owns the mount: verifyOtp on a recovery link creates a SESSION
    // before the new password is set, so the `_session` branch below would
    // overwrite the set-password form with the "Signing you in…" card (#150
    // regression test, 2026-08-21 — the form flashed and the user was signed
    // in without ever entering a password). showRecoveryUI/renderRecovery
    // paint this mount themselves; leave it alone until the form clears
    // _recoveryMode and routes away.
    if (_recoveryMode) return;
    var signInEl = document.getElementById('clerk-sign-in');
    var signUpEl = document.getElementById('clerk-sign-up');
    var userBtnEl = document.getElementById('clerk-user-button');
    if (!signInEl && !signUpEl && !userBtnEl) return;
    injectStyles();

    if (_session) {
      // Signed in on an auth page: sync + routing take over. Show a brief loading
      // card (not a blank page) while we redirect to the dashboard. (The old Clerk
      // user button is gone — the header account menu is the signed-in UI now.)
      var routeMount = signInEl || signUpEl;
      if (routeMount) { routeMount.style.display = ''; renderConfirming(routeMount); }
      if (signInEl && signInEl !== routeMount) signInEl.style.display = 'none';
      if (signUpEl && signUpEl !== routeMount) signUpEl.style.display = 'none';
      if (userBtnEl) userBtnEl.style.display = 'none';
      return;
    }

    // Code exchange in progress — keep the "Signing you in…" card, don't flash
    // the sign-in form underneath it.
    if (_confirming) return;

    if (userBtnEl) userBtnEl.style.display = 'none';
    if (signInEl) {
      signInEl.style.display = '';
      if (signInEl.getAttribute('data-lok-mounted') !== '1') {
        signInEl.setAttribute('data-lok-mounted', '1');
        // /login?reset=1 reuses the login mount for the reset-request form
        // (design decision 6 — no new Webflow page needed).
        if (/[?&]reset=1\b/.test(window.location.search)) renderResetRequest(signInEl, {});
        else renderSignIn(signInEl, {});
      }
    }
    if (signUpEl) {
      signUpEl.style.display = '';
      if (signUpEl.getAttribute('data-lok-mounted') !== '1') {
        signUpEl.setAttribute('data-lok-mounted', '1');
        renderSignUpFlow(signUpEl, {});
      }
    }
  }

  function showRecoveryUI() {
    var signInEl = document.getElementById('clerk-sign-in');
    injectStyles();
    if (signInEl) {
      signInEl.style.display = '';
      signInEl.setAttribute('data-lok-mounted', '1');
      renderRecovery(signInEl);
    } else {
      openOverlay(function (body) { renderRecovery(body); });
    }
  }

  // Loading + failure cards for the email-confirm / OAuth code-exchange landing,
  // so a confirmation link never shows a blank page while the code is exchanged.
  function confirmMount() { return document.getElementById('clerk-sign-in') || document.getElementById('clerk-sign-up'); }
  function renderConfirming(root) {
    root.innerHTML = '';
    var box = el('div', 'lok-auth'), card = el('div', 'lok-auth-card'), chk = el('div', 'lok-auth-check');
    var icon = el('div', 'lok-auth-check-icon');
    icon.innerHTML = '<span class="lok-auth-spin lok-auth-spin-lg"></span>';
    chk.appendChild(icon);
    chk.appendChild(el('h2', null, 'Signing you in…'));
    chk.appendChild(el('p', 'lok-auth-sub', 'Just a moment…'));
    card.appendChild(chk); box.appendChild(card); root.appendChild(box);
  }
  function renderConfirmError(root) {
    root.innerHTML = '';
    var box = el('div', 'lok-auth'), card = el('div', 'lok-auth-card'), chk = el('div', 'lok-auth-check');
    var icon = el('div', 'lok-auth-check-icon');
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#6002EE" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="13"/><line x1="12" y1="16.5" x2="12" y2="16.5"/></svg>';
    chk.appendChild(icon);
    chk.appendChild(el('h2', null, 'This link couldn’t be confirmed'));
    // token_hash links work in ANY browser (see the verifyOtp boot comment) —
    // expiry/reuse is the real failure, so the copy leads with that.
    chk.appendChild(el('p', 'lok-auth-sub', 'This link may have expired. Try logging in, or request a fresh link.'));
    var btn = primaryBtn('Go to log in'); btn.type = 'button';
    btn.addEventListener('click', function () { window.location.href = SIGN_IN_PATH; });
    card.appendChild(chk); card.appendChild(btn); box.appendChild(card); root.appendChild(box);
  }
  function showConfirmingUI() { var m = confirmMount(); if (!m) return; injectStyles(); m.style.display = ''; m.setAttribute('data-lok-mounted', '1'); renderConfirming(m); }
  function showConfirmError() { var m = confirmMount(); if (m) renderConfirmError(m); }

  // #101 — provisioning resilience. syncUser() resolves null on every failure
  // (cold start, 403/5xx, dropped response), and before this the auth pages
  // just sat on "Signing you in…" forever with no retry and no error surface.
  // One automatic retry after a beat; if that also fails, swap the spinner for
  // an actionable card. On non-auth pages (/account, home) the retry still
  // runs quietly — routing/UX there is handled by the page itself.
  var _syncRetryArmed = false;
  function scheduleSyncRetry() {
    if (!_session || _recoveryMode) return;
    if (_syncRetryArmed) { showSyncStuck(); return; }
    _syncRetryArmed = true;
    setTimeout(function () {
      if (!_session || cachedRole()) return; // a parallel sync already landed
      if (_syncing) { _syncRetryArmed = false; scheduleSyncRetry(); return; } // real attempt in flight — don't fail over under it
      clearSyncCooldown();
      syncUser().then(function (role) {
        if (role) routeAfterAuth();
        else showSyncStuck();
      });
    }, 2600);
  }
  function showSyncStuck() {
    if (!isAuthPage()) return; // only ever replace our own auth-page card
    var m = confirmMount();
    if (!m) return;
    injectStyles();
    m.style.display = '';
    m.setAttribute('data-lok-mounted', '1');
    m.innerHTML = '';
    var box = el('div', 'lok-auth'), card = el('div', 'lok-auth-card'), chk = el('div', 'lok-auth-check');
    var icon = el('div', 'lok-auth-check-icon');
    icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#6002EE" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="13"/><line x1="12" y1="16.5" x2="12" y2="16.5"/></svg>';
    chk.appendChild(icon);
    chk.appendChild(el('h2', null, 'Almost there'));
    chk.appendChild(el('p', 'lok-auth-sub', 'You’re signed in, but we couldn’t finish setting up your account. Give it another try. It usually works right away.'));
    var btn = primaryBtn('Try again'); btn.type = 'button';
    btn.addEventListener('click', function () {
      setBusy(btn, true);
      clearSyncCooldown();
      syncUser().then(function (role) {
        setBusy(btn, false);
        if (role) routeAfterAuth();
      });
    });
    card.appendChild(chk); card.appendChild(btn); box.appendChild(card); m.appendChild(box);
  }

  // ──────────────────────────────────────────────────────────────────────────
  // PUBLIC API — FROZEN CONTRACT (Phase D2 sweeps build against this)
  // ──────────────────────────────────────────────────────────────────────────
  var XANO401_RECYCLE_KEY = 'lokali_xano401_recycle';

  function doSignOut() {
    _signingOut = true; // on purpose: the next log-in starts at the dashboard home
    ssDel(DASH_RETURN_KEY);
    try { sessionStorage.removeItem(XANO401_RECYCLE_KEY); } catch (e) {}
    clearSyncCooldown();
    clearSignupIntent();
    clearAcctCache();
    try {
      if (window.LokaliAPI && typeof window.LokaliAPI.clearToken === 'function') {
        window.LokaliAPI.clearToken();
      }
    } catch (e) {}
    function go() { window.location.href = SIGN_IN_PATH; }
    return readyP.then(function () {
      if (!_client) { go(); return; }
      return _client.auth.signOut().then(go, go);
    });
  }

  window.LokaliAuth = {
    /** Resolves once the supabase client booted and the initial session is known. */
    ready: readyP,
    /** Current Supabase access token (JWT), or null when signed out. */
    token: function () { return getAccessToken(); },
    /** Last-known supabase user object (sync), or null. */
    user: function () { return _user; },
    /** Sync signed-in check from the last-known session. */
    isSignedIn: function () { return !!_session; },
    /** Sync role from LOKALI_ACCT_CACHE; null when unknown/unprovisioned. */
    role: function () { return cachedRole() || null; },
    /** Role: cache → get_my_role() RPC (writes cache). Null when unknown. */
    fetchRole: fetchRole,
    /** Supabase signOut + clear caches + redirect to /login. */
    signOut: doSignOut,
    /** Overlay sign-up (opts.intent: 'customer'|'vendor' pre-stashes the role). */
    openSignUp: function (opts) {
      opts = opts || {};
      if (opts.intent === 'customer' || opts.intent === 'vendor') setSignupIntent(opts.intent);
      if (opts.returnTo) setAuthReturn(opts.returnTo); else clearAuthReturn();
      _promptSource = opts.source || '';
      openOverlay(function (body) {
        // Set INSIDE the build callback: openOverlay() runs closeOverlay() first,
        // which clears the context (v1.4.551 set it before the call and every
        // overlay opened with the generic headline).
        _followCtx = opts.follow || null;
        renderSignUpFlow(body, { overlay: true, onAuthed: overlayAuthed });
      });
    },
    /** Overlay sign-in. */
    openSignIn: function (opts) {
      opts = opts || {};
      // Signed out on /account (an order or follow email): Google comes back
      // through /login, so keep the page and its section for the shopper.
      var back = opts.returnTo || (isAccountPath() ? '/account' + (window.location.hash || '') : '');
      if (back) setAuthReturn(back); else clearAuthReturn();
      openOverlay(function (body) {
        renderSignIn(body, { overlay: true, onAuthed: overlayAuthed });
      });
    },
    /** Overlay with change-email + change-password forms (replaces Clerk.openUserProfile). */
    openAccountPanel: function () {
      openOverlay(function (body) { renderAccountPanel(body); });
    },
    /**
     * EASIER REVIEW (F 2026-12-20, "Build the easier review"): sign in with a
     * code emailed to the person, no password. Used by the storefront review
     * card (lokali-vendor-listing.js). Additive only: nothing above changes.
     * A brand-new email becomes a customer account (first name + last name
     * from the form, stamped on the auth user's metadata, which auth-sync reads).
     * The code arrives in the Supabase "Magic link" email (existing account) or
     * "Confirm signup" email (new account): both templates carry {{ .Token }}
     * (docs/supabase/email-template-paste/, slots 2 and 4).
     */
    emailCode: {
      /** Robot check into `container`. Returns { token(), reset(), gate(btn) }. */
      captcha: function (container) { injectStyles(); return attachTurnstile(container); },
      /** o: { email, firstName, lastName, captchaToken, returnTo }. Resolves { ok, message }. */
      send: function (o) {
        o = o || {};
        setSignupIntent('customer');           // so the page provisions the account after the code
        if (o.returnTo) setAuthReturn(o.returnTo); // the email's link lands on /login, then back here
        // This flow asks nothing more of a new reviewer; the landing page
        // (?review=) already records where they came from (first_touch).
        markHeardDone();
        return readyP.then(function () {
          if (!_client) return { ok: false, message: 'Something went wrong on our end. Please try again.' };
          var opts = {
            shouldCreateUser: true,
            data: { first_name: String(o.firstName || '').trim(), last_name: String(o.lastName || '').trim(), intended_role: 'customer' }
          };
          if (o.captchaToken) opts.captchaToken = o.captchaToken;
          return _client.auth.signInWithOtp({ email: String(o.email || '').trim(), options: opts }).then(function (res) {
            if (res && res.error) return { ok: false, message: friendlyAuthError(res.error) };
            return { ok: true };
          });
        }).catch(function (e) { return { ok: false, message: friendlyAuthError(e) }; });
      },
      /** o: { email, code }. Resolves { ok, message }. On ok the session is set and
       *  the usual sign-in path (auth-sync, then 'lokali:authed') runs on its own. */
      verify: function (o) {
        o = o || {};
        var code = String(o.code || '').replace(/\D/g, '');
        return readyP.then(function () {
          if (!_client) return { ok: false, message: 'Something went wrong on our end. Please try again.' };
          return _client.auth.verifyOtp({ email: String(o.email || '').trim(), token: code, type: 'email' }).then(function (res) {
            if (res && res.error) {
              var low = String(res.error.message || '').toLowerCase();
              if (low.indexOf('expired') >= 0 || low.indexOf('invalid') >= 0) return { ok: false, message: 'That code did not work. Check the newest email from Lokali, or send a new code.' };
              return { ok: false, message: friendlyAuthError(res.error) };
            }
            return { ok: true };
          });
        }).catch(function (e) { return { ok: false, message: friendlyAuthError(e) }; });
      }
    },
    /** Google sign-in that comes back to `returnTo` (same-origin path) as a customer. */
    googleFor: function (returnTo) {
      setSignupIntent('customer');
      if (returnTo) setAuthReturn(returnTo);
      signInWithGoogle(null);
    }
  };

  // ── Compat alias — dashboard-embed.js (and not-yet-swept scripts) call this.
  window.LokaliClerk = {
    signOut: function () { return window.LokaliAuth.signOut(); },
    /**
     * Called by dashboard scripts on a 401. If a Supabase session exists, try
     * ONE resync + reload (fixes a stale/unprovisioned state). If that already
     * ran this session, return false so the caller sends the user to login.
     */
    onXano401: function () {
      if (!_session || !_user) return false;
      try {
        if (sessionStorage.getItem(XANO401_RECYCLE_KEY) === '1') {
          sessionStorage.removeItem(XANO401_RECYCLE_KEY);
          return false;
        }
        sessionStorage.setItem(XANO401_RECYCLE_KEY, '1');
      } catch (e) {
        return false;
      }
      // Force a fresh sync attempt (skip the success cooldown so a genuinely
      // broken state gets one real retry).
      clearSyncCooldown();
      syncUser().then(function (role) {
        if (role) {
          window.location.reload();
        } else {
          try { sessionStorage.removeItem(XANO401_RECYCLE_KEY); } catch (e2) {}
          try {
            if (window.LokaliAPI && typeof window.LokaliAPI.clearToken === 'function') {
              window.LokaliAPI.clearToken();
            }
          } catch (e3) {}
          window.location.href = SIGN_IN_PATH;
        }
      });
      return true;
    }
  };

  // ──────────────────────────────────────────────────────────────────────────
  // BOOT
  // ──────────────────────────────────────────────────────────────────────────
  // Email-confirm / OAuth landings carry an auth code in the URL. Show a loading
  // card IMMEDIATELY (before the client even boots) so the page is never blank
  // while the code is exchanged — and if nothing signs us in within ~12s (link
  // opened in a different browser than sign-up so the PKCE verifier is missing,
  // or it expired), show a clear, actionable error instead of a stuck spinner.
  // SEC-046: the OTP link carries a LIVE single-use token in the query string,
  // and /login runs GA4 — whose automatic page_view sends page_location, i.e.
  // the token, to Analytics. Webflow injects the GA4 snippet ABOVE everything
  // of ours and this file is a FOOTER script, so it can never strip the URL in
  // time by itself. A synchronous snippet in the SITE HEAD (above the async
  // GA4 library, which reads document.location only when it finally executes)
  // moves the token into window.__LOKALI_AUTH_OTP and cleans the URL first.
  // Everything below therefore reads the STASH, falling back to the URL so the
  // flow still works if that snippet is ever missing.
  function otpFromUrlOrStash() {
    var st = window.__LOKALI_AUTH_OTP;
    if (st && st.token_hash) return { token_hash: st.token_hash, type: st.type || null };
    var q = new URLSearchParams(window.location.search);
    var th = q.get('token_hash');
    return th ? { token_hash: th, type: q.get('type') } : null;
  }

  (function primeConfirming() {
    var hasCode = !!otpFromUrlOrStash() ||
      /[?&#](code|token_hash|type)=/.test(window.location.search + window.location.hash);
    if (!hasCode || !isAuthPage()) return;
    _confirming = true;
    function go() { showConfirmingUI(); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
    else go();
    setTimeout(function () {
      if (_confirming && !_session && !_recoveryMode) { _confirming = false; showConfirmError(); }
    }, 12000);
  })();

  // NOTE: waitForSupabase() resolves *with* window.LokaliSupabaseReady (a
  // promise), and Promise resolution adopts thenables — so `c` here is already
  // the resolved client (or null on timeout), NOT a promise. Do not .then it.
  waitForSupabase().then(function (c) {
    if (!c) {
      console.error('[Lokali] supabase client never loaded — auth disabled on this page');
      _readyResolve();
      return;
    }
    _client = c;
    return c.auth.getSession().then(function (r) {
        setSession(r && r.data && r.data.session);
        _readyResolve();

        // CROSS-DEVICE email confirmation / recovery: a `token_hash` link works in
        // ANY browser (unlike the PKCE `?code=` flow, which needs the verifier from
        // the sign-up browser). supabase-js auto-handles `?code=` but NOT
        // `token_hash` — verify it explicitly here. The Supabase email templates
        // point confirmation links at `/login?token_hash=…&type=email`.
        var _thSeen = false;
        // #150 (2026-08-22, F's re-test): a RECOVERY link must be honoured even
        // when this browser already holds a session — previously the whole
        // block was skipped on `_session`, so a signed-in user clicking "reset
        // password" was routed straight to the dashboard with the token unspent
        // and no chance to choose a new password. Detect recovery FIRST and flip
        // _recoveryMode before anything (initialKick / routeAfterAuth) can route.
        var _otp0 = otpFromUrlOrStash();
        // #168: an admin INVITE link is the same shape as recovery (verifyOtp mints a
        // session before any password exists) — treat it identically, different copy.
        var _isRecoveryLink = !!(_otp0 && _otp0.token_hash && /recovery|invite/i.test(_otp0.type || ''));
        if (_isRecoveryLink) { _recoveryMode = true; _inviteMode = /invite/i.test(_otp0.type || ''); }
        if (!_session || _isRecoveryLink) {
          var _otp = _otp0;
          var _th = _otp && _otp.token_hash;
          var _ty = _otp && _otp.type;
          _thSeen = !!_th;
          if (_th && _ty) {
            var _isRecovery = /recovery|invite/i.test(_ty);
            if (_isRecovery) _recoveryMode = true;
            // Clean up-front: drop the stash and (belt and braces) the URL before
            // verifyOtp is even called, so a failed verify cannot leave an
            // unspent token sitting in history — the SEC-046 failure case.
            try { delete window.__LOKALI_AUTH_OTP; } catch (e0) { window.__LOKALI_AUTH_OTP = null; }
            try {
              if (/[?&]token_hash=/.test(window.location.search)) {
                history.replaceState(null, '', window.location.pathname);
              }
            } catch (e1) {}
            var _verify = function (t) { return c.auth.verifyOtp({ token_hash: _th, type: t }); };
            _verify(_ty).then(function (res) {
              // Signup confirm tokens are minted as 'email' in some Supabase configs
              // and 'signup' in others — if the URL type fails, try the other common
              // confirm type before giving up (recovery is unambiguous, so skip there).
              if (res && res.error && !_isRecovery && _ty !== 'signup') return _verify('signup');
              return res;
            }).then(function (res) {
              // Normally a no-op now (cleaned before verify, above); kept for the
              // ?code= PKCE path, which lands here with its own query string.
              try { history.replaceState(null, '', window.location.pathname); } catch (e) {}
              if (res && res.error) { _confirming = false; _recoveryMode = false; showConfirmError(); return; }
              // success: setSession (via onAuthStateChange SIGNED_IN) clears _confirming
              // and routing takes over; for recovery we show the set-password form.
              if (_isRecovery) showRecoveryUI();
            }).catch(function () { _confirming = false; _recoveryMode = false; showConfirmError(); });
          }
        }

        // A stored session can be STALE — the account was deleted, or the token
        // revoked. supabase-js keeps serving it from localStorage until an API
        // call 401s, but on /login nothing makes such a call, so the form stays
        // hidden ("signed in") forever and the user is stranded. Validate the
        // session against the server once on boot; if it's dead, sign out so the
        // login form appears. (Skips the recovery flow, which owns its own UI.)
        if (_session && !_recoveryMode) {
          c.auth.getUser().then(function (ures) {
            var uerr = ures && ures.error;
            // Only a definitive auth rejection (401/403) proves the session is
            // dead. Ignore transient/network errors so a blip never logs a valid
            // user out.
            if (uerr && (uerr.status === 401 || uerr.status === 403)) {
              c.auth.signOut().catch(function () {});
              setSession(null);
              _confirming = false;
              // #101 — a sync-failure card may already have claimed the mount
              // (data-lok-mounted='1'); clear it so the login form can render
              // instead of stranding the user on a dead "Try again".
              try {
                var deadMount = confirmMount();
                if (deadMount) deadMount.removeAttribute('data-lok-mounted');
              } catch (e2) {}
              try { mountAuthUI(); } catch (e) {}
            }
          }).catch(function () {});
        }

        // If the URL carries an auth code (email confirm / OAuth return /
        // recovery link, PKCE flow), hold routing briefly so a trailing
        // PASSWORD_RECOVERY event can flip _recoveryMode before we redirect.
        // `_th` covers the stashed case, where the URL is already clean.
        var urlHasCode = !!_thSeen ||
          /[?&#](code|token_hash|type)=/.test(window.location.search + window.location.hash);
        var lastUserId = _user ? _user.id : null;

        function initialKick() {
          handleAuthState();
          mountAuthUI();
          maybeOpenMethodsPanel(false);
        }
        if (urlHasCode) setTimeout(initialKick, 800);
        else initialKick();

        // Auth-state watcher. supabase-js fires this on many internal changes
        // (token refresh, tab focus) — only act when the user id actually
        // flips, mirroring the Clerk-listener dedupe (event storms once caused
        // an infinite sync loop).
        c.auth.onAuthStateChange(function (event, session) {
          if (event === 'PASSWORD_RECOVERY') {
            _recoveryMode = true;
            setSession(session);
            showRecoveryUI();
            return;
          }
          var nowId = (session && session.user && session.user.id) || null;
          var changed = nowId !== lastUserId;
          lastUserId = nowId;
          setSession(session);
          if (changed) {
            if (urlHasCode && event === 'SIGNED_IN') {
              // Give PASSWORD_RECOVERY (which follows SIGNED_IN on recovery
              // links) a beat to arrive before routing away from the form.
              setTimeout(function () {
                if (!_recoveryMode) { handleAuthState(); mountAuthUI(); }
              }, 800);
            } else {
              handleAuthState();
              mountAuthUI();
            }
          }
        });
      });
  }).catch(function (err) {
    console.error('[Lokali] auth boot failed:', err);
    _readyResolve();
  });

  // Mounts may not exist yet if we ran before DOM ready.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      readyP.then(function () { mountAuthUI(); });
    });
  }
})();
