/*
 * lokali-api-adapter.js — TRANSITIONAL. Deprecated on arrival.
 * ---------------------------------------------------------------------------
 * Re-exposes the legacy Xano client surface (`window.LokaliAPI`) on top of the
 * Supabase client (`window.LokaliSupabaseAPI` in lokali-supabase-client.js),
 * so the ~25 live page scripts cut over to Supabase with ZERO edits — including
 * the SRI-pinned lokali-services-final.js / lokali-products-final.js (no
 * re-registration needed).
 *
 * WHY IT EXISTS: the Supabase client is a cleaner redesign (regrouped methods,
 * raw rows, ISO timestamps). The page scripts expect Xano's exact envelopes
 * ({data, error, status}), wrappers ({vendor:{...}}, {items:[...]}), epoch-ms
 * timestamps, and rolled-up leads/analytics feeds. This file is the one place
 * that translation lives.
 *
 * LIFECYCLE: this is scaffolding for the cutover, not an architecture. As page
 * scripts get rewritten to call LokaliSupabaseAPI natively, their needs drop
 * out of this file; when the last one is rewritten, DELETE this file. Do not
 * grow new features here — new code should target LokaliSupabaseAPI directly.
 *
 * ACTIVATION (cutover, reversible):
 *   <script>window.LOKALI_BACKEND = 'supabase';
 *           window.LOKALI_AUTH_SYNC_URL = 'https://lokali-api.vercel.app/api/lokali/auth-sync';</script>
 *   …then load lokali-supabase-client.js + this file AFTER lokali-api-client.js.
 *   Flag off/absent → this file only exposes window.LokaliSupabaseAdapter for
 *   testing and touches nothing.
 *   (The legacy-client rollback path is GONE: Xano was decommissioned
 *   2026-07-24 and verified dark 2026-08-05 — this adapter is the only provider.)
 *
 * FIDELITY SOURCES (2026-07-07 audit): the .xs response shapes in xano/api/**
 * and the per-script field-consumption map — see docs/supabase/CUTOVER.md
 * Phase 4. Where Xano returned a shape, this returns the same shape, down to
 * {items} wrappers and error_code on plan-limit rejections.
 * ---------------------------------------------------------------------------
 */
(function () {
  'use strict';

  // Same public config defaults as lokali-supabase-client.js — needed here only
  // for the keepalive REST writes (trackEvent/trackView must survive an
  // immediate tel:/wa.me navigation, so they bypass supabase-js and hit
  // PostgREST directly with fetch keepalive, like the Xano client did).
  var SUPABASE_URL =
    (typeof window !== 'undefined' && window.LOKALI_SUPABASE_URL) ||
    'https://api.golokali.com';
  var SUPABASE_KEY =
    (typeof window !== 'undefined' && window.LOKALI_SUPABASE_PUBLISHABLE_KEY) ||
    'sb_publishable_--wRW6DD_9ZCBqfb0kJUww_0lzfzs39';

  function SAPI() { return window.LokaliSupabaseAPI; }
  function rawClient() { return window.LokaliSupabaseReady; } // Promise<supabase client>

  // ── envelope + timestamp translation ──────────────────────────────────────
  // Xano envelope: { data, error: string|null, status: number }.
  var LIMIT_TOKEN = 'LOKALI_LIMIT_REACHED';

  function errText(err) {
    if (err == null) return null;
    if (typeof err === 'string') return err;
    return err.message || err.error_description || err.hint || 'Request failed';
  }

  function envelope(res) {
    res = res || {};
    var msg = errText(res.error);
    if (msg && msg.indexOf(LIMIT_TOKEN) >= 0) {
      // Xano's plan-cap rejections carried error_code — services/products-final
      // read res.data.error_code to show the friendly upgrade prompt.
      var human = msg.split(LIMIT_TOKEN + ':').pop().trim() || msg;
      return { data: { error_code: 'LIMIT_REACHED', message: human }, error: human, status: 403 };
    }
    if (msg) return { data: res.data != null ? res.data : null, error: msg, status: res.status || 400 };
    return { data: res.data != null ? res.data : null, error: null, status: 200 };
  }

  function fail(message, status) {
    return { data: null, error: message, status: status || 0 };
  }

  // Supabase (timestamptz) → ISO strings; Xano spoke epoch-milliseconds.
  var TS_KEYS = {
    created_at: 1, updated_at: 1, vendor_reply_at: 1, deactivated_at: 1, published_at: 1,
    current_period_start: 1, current_period_end: 1, canceled_at: 1, ended_at: 1,
    identity_verified_at: 1, spotlight_until: 1, spotlight_expired_at: 1,
    terms_accepted_at: 1, contacted_at: 1, last_contacted_at: 1
  };
  function toMs(v) {
    if (typeof v !== 'string') return v;
    var t = Date.parse(v);
    return isNaN(t) ? v : t;
  }
  function normalizeTs(node) {
    if (node == null || typeof node !== 'object') return node;
    if (Array.isArray(node)) {
      for (var i = 0; i < node.length; i++) normalizeTs(node[i]);
      return node;
    }
    for (var k in node) {
      if (!Object.prototype.hasOwnProperty.call(node, k)) continue;
      if (TS_KEYS[k]) node[k] = toMs(node[k]);
      else if (node[k] && typeof node[k] === 'object') normalizeTs(node[k]);
    }
    return node;
  }

  // Vendor rows: Xano's detail endpoints exposed instagram_handle (derived from
  // instagram_url); make sure both keys exist on every vendor we hand back.
  function vendorAliases(v) {
    if (v && typeof v === 'object') {
      if (v.instagram_handle == null && v.instagram_url != null) v.instagram_handle = v.instagram_url;
    }
    return v;
  }

  // Payment-link clicks are a DISTINCT signal from contact leads: they don't
  // enter the "Leads" KPI or the follow-up inbox — they get their own count.
  // #172: buy_link = a tap on a product's external checkout button (Etsy etc.)
  // — purchase intent, so it rides with the payment clicks, never the inbox.
  // booking_link (2026-09-23) = a tap on a service page's Book now button: same intent.
  // service_link (2026-10-02) = a tap on a service page's Visit website button: same intent.
  // buy_lokali (#205, 2026-10-09) = a tap on Buy on Lokali that reached Stripe Checkout: same intent.
  var PAYMENT_EVENT_TYPES = { venmo: 1, cashapp: 1, paypal: 1, other_pay: 1, zelle: 1, buy_link: 1, booking_link: 1, service_link: 1, buy_lokali: 1 };
  function isPaymentEvent(e) { return !!(e && PAYMENT_EVENT_TYPES[e.event_type]); }

  // ── payment-handle normalization ──────────────────────────────────────────
  // Venmo/Cash App/PayPal.me are stored BARE (no @, $, or URL); the render side
  // builds the canonical link. Strip common prefixes, then whitelist the charset
  // so the constructed href can never carry an injection. Empty/invalid → ''.
  function normalizePayHandle(raw) {
    if (raw == null) return '';
    var s = String(raw).trim();
    if (!s) return '';
    s = s.replace(/^https?:\/\//i, '').replace(/^www\./i, '');
    // Drop a known host prefix if the vendor pasted a full URL.
    s = s.replace(/^venmo\.com\/(u\/)?/i, '')
         .replace(/^account\.venmo\.com\/(u\/)?/i, '')
         .replace(/^cash\.app\//i, '')
         .replace(/^paypal\.me\//i, '');
    s = s.replace(/^[@$]/, '').replace(/\/.*$/, '').trim();      // strip @/$ + any path tail
    if (!/^[A-Za-z0-9._-]{1,30}$/.test(s)) return '';            // charset + length guard
    return s;
  }

  // The generic "other" link is a full URL we can't template, so it must be
  // https:// (kills javascript:/data:/http:) and parse cleanly. Anything else → ''.
  function normalizePayUrl(raw) {
    if (raw == null) return '';
    var s = String(raw).trim();
    if (!s) return '';
    if (!/^https:\/\//i.test(s)) { if (/^[a-z]+:/i.test(s)) return ''; s = 'https://' + s; }
    try {
      var u = new URL(s);
      if (u.protocol !== 'https:') return '';
      return u.href;
    } catch (e) { return ''; }
  }

  // ── auth/session plumbing (Supabase Auth owns identity now) ───────────────
  // Live session check via LokaliAuth (lokali-auth.js) — sync, from the
  // last-known supabase session.
  function liveSession() {
    try { return !!(window.LokaliAuth && window.LokaliAuth.isSignedIn()); } catch (e) { return false; }
  }
  // The signed-in cache lokali-auth/auth-nav maintain in localStorage. It's the
  // SYNCHRONOUS "was signed in" signal — the Xano token used to fill this role;
  // supabase-js boots asynchronously (dynamic import), so page-load guards
  // (requireAuth) that check getToken() at parse time need this. Live-cutover
  // bug 2026-07-07: without it the dashboard bounced signed-in vendors to
  // /login because the auth SDK hadn't booted when the guard ran.
  function acctCache() {
    try { return JSON.parse(localStorage.getItem('LOKALI_ACCT_CACHE') || 'null'); } catch (e) { return null; }
  }
  // Wait (bounded) for the auth controller to finish booting, so authed calls
  // carry the JWT instead of racing it and landing anonymous (the app_user
  // 401s at load). Resolves once the initial session is known — signed-out
  // stays signed-out.
  var _authReadyP = null;
  function waitForAuth() {
    if (_authReadyP) return _authReadyP;
    _authReadyP = new Promise(function (resolve) {
      var tries = 0;
      (function poll() {
        if (window.LokaliAuth && window.LokaliAuth.ready) {
          return window.LokaliAuth.ready.then(resolve, resolve);
        }
        if (++tries > 40) return resolve(); // ~10s cap — fall through anonymous
        setTimeout(poll, 250);
      })();
    });
    return _authReadyP;
  }
  function authTokenP() {
    return waitForAuth().then(function () {
      if (!window.LokaliAuth) return null;
      try { return window.LokaliAuth.token(); } catch (e) { return null; }
    });
  }

  // Lazily self-provision/locate the app_user row and cache its id — needed only
  // by "my own rows" reads (reviews.mine). The old "lazy = auth-sync is long
  // done" assumption was FALSE on /account, whose loadAll calls reviews.mine at
  // page load — for a signed-in-but-unprovisioned user this minted a role
  // ='customer' row and the SET-ONCE rule made it permanent, eating vendor
  // signups (#101). So: wait (bounded) for the acct-cache role that a completed
  // auth-sync writes (lokali-auth.js now syncs on /account too) before self-
  // provisioning. Provisioned users have the cache instantly = zero wait; on
  // timeout we still fall through — since patch_signup_intent_provision.sql
  // the RPC honors the signup intent itself (metadata JWT, or its own intent
  // param for OAuth signups), so the fallback stays correct for every path
  // except an OAuth signup completing in a different tab — auth-sync's own
  // retry covers that one. After a fallback provision we seed the acct cache
  // from the returned row, so a repeat visit never re-pays the wait.
  var _appUserP = null;
  function waitForProvision() {
    return new Promise(function (resolve) {
      var tries = 0;
      (function poll() {
        var c = acctCache();
        if (c && c.role) return resolve();
        if (++tries > 24) return resolve(); // ~6s cap — fall through
        setTimeout(poll, 250);
      })();
    });
  }
  function ensureAppUser() {
    if (_appUserP) return _appUserP;
    _appUserP = waitForAuth().then(waitForProvision).then(function () {
      return SAPI().auth.ensureUser();
    }).then(function (res) {
      if (res && res.error) { _appUserP = null; }
      else if (res && res.data && res.data.role) {
        // Keep the synchronous role signal honest when we were the provisioner
        // (auth-sync failed/late) — exact LOKALI_ACCT_CACHE shape.
        try {
          var cached = acctCache();
          if (!cached || !cached.role) {
            // Merge, don't replace — the cache can already carry extra keys
            // (#79 avatar) even before a role lands.
            var seeded = cached || {};
            seeded.role = res.data.role;
            seeded.first_name = seeded.first_name || res.data.first_name || '';
            seeded.last_name = seeded.last_name || res.data.last_name || '';
            localStorage.setItem('LOKALI_ACCT_CACHE', JSON.stringify(seeded));
          }
        } catch (e) {}
      }
      return SAPI().auth.currentUserId();
    }, function () { _appUserP = null; return null; });
    return _appUserP;
  }

  // ── memoized vendor/me + billing (same burst-collapse the Xano client had) ─
  var _meP = null;
  var _billingP = null;
  function invalidateMe() { _meP = null; }
  function invalidateBilling() { _billingP = null; }

  function vendorMe() {
    if (_meP) return _meP;
    _meP = waitForAuth().then(function () {
      return SAPI().vendors.me();
    }).then(function (res) {
      // get_my_vendor() is `returns vendors` (a composite): when the caller has
      // NO vendor row it returns a ROW OF NULLS, not SQL NULL — PostgREST
      // serializes that as {id:null,...}. So "no vendor" must be detected by a
      // null id, not just a null payload (else a customer / not-yet-provisioned
      // vendor reads back as a blank vendor). Live cutover fix 2026-07-07.
      var row = res && res.data;
      if (!res || res.error || !row || row.id == null) {
        _meP = null;
        return envelope({ data: null, error: (res && res.error) || 'No vendor account for this login' });
      }
      var vendor = vendorAliases(normalizeTs(row));
      // Xano's vendor/me computes profile_views_total live from page_views.
      return allTimeViewCount(vendor.id).then(function (n) {
        vendor.profile_views_total = n;
        return { data: { vendor: vendor }, error: null, status: 200 };
      }, function () {
        vendor.profile_views_total = 0;
        return { data: { vendor: vendor }, error: null, status: 200 };
      });
    });
    _meP.then(function (out) { if (!out || out.error) _meP = null; }, function () { _meP = null; });
    return _meP;
  }

  function myVendorId() {
    return vendorMe().then(function (out) {
      if (out && !out.error && out.data && out.data.vendor) return out.data.vendor.id;
      return null;
    });
  }

  // All-time page-view count. Prefers the my_page_view_count RPC — the
  // page_views owner-read RLS policy clamps raw reads to the plan's history
  // window (60d free / 180d paid), which would silently turn a direct count
  // into "last 60 days" for free vendors. Falls back to the direct count for
  // the gap between this script deploying and the SQL patch being applied.
  function allTimeViewCount(vid) {
    function direct() {
      return SAPI().analytics.pageViewCount(vid).then(function (cRes) {
        return (cRes && typeof cRes.count === 'number') ? cRes.count : 0;
      }, function () { return 0; });
    }
    try {
      return SAPI().analytics.myViewCount().then(function (res) {
        if (res && !res.error && typeof res.data === 'number') return res.data;
        return direct();
      }, direct);
    } catch (e) { return direct(); }
  }

  // Runs fn(vendorId) once the caller's vendor id is known; standard error if not.
  function withVendor(fn) {
    return myVendorId().then(function (vid) {
      if (vid == null) return fail('No vendor account for this login', 0);
      return fn(vid);
    });
  }

  var PREF_DEFAULTS = {
    notify_inquiry: true, notify_announcements: true, notify_promotional: false,
    notify_review: true, show_public_reviews: true
  };
  function prefsShape(row) {
    var out = {};
    for (var k in PREF_DEFAULTS) {
      out[k] = (row && typeof row[k] === 'boolean') ? row[k] : PREF_DEFAULTS[k];
    }
    return out;
  }

  // ── billing composite (Xano vendor/me/billing shape) ──────────────────────
  function freePlanRow() {
    return SAPI().data.plans().then(function (res) {
      var rows = (res && res.data) || [];
      for (var i = 0; i < rows.length; i++) {
        if (String(rows[i].code).toLowerCase() === 'free') return rows[i];
      }
      return null;
    });
  }

  function billingShape(sub, plan, vendor) {
    plan = plan || {};
    var isFree = !sub;
    return {
      plan: plan.code || 'free',
      plan_status: isFree ? 'free' : (sub.status || 'free'),
      plan_interval: isFree ? null : (sub.billing_interval || null),
      current_period_end: isFree ? null : toMs(sub.current_period_end || null),
      cancel_at_period_end: isFree ? false : !!sub.cancel_at_period_end,
      // 'internal' on a paid plan = comped outside Stripe (no card on file yet);
      // Settings uses it to offer checkout instead of the empty Stripe portal.
      billing_provider: isFree ? null : (sub.billing_provider || null),
      comp_kind: isFree ? null : (sub.comp_kind || null), // 'until_billing' | 'forever' | null
      subscription: {
        plan_code: plan.code || 'free',
        plan_name: plan.plan_name || 'Free',
        status: isFree ? 'free' : (sub.status || 'free'),
        max_service_photos: plan.max_service_photos,
        max_product_photos: plan.max_product_photos
      },
      features: {
        max_services: plan.max_services,
        max_products: plan.max_products,
        max_photo_per_listing: plan.max_photo_per_listing,
        // 2026-08-13: was missing — the profile portfolio card gates on this,
        // so every paid vendor with a cold session cache saw the Free-plan
        // locked teaser (found by Francesca on her own Featured account).
        max_vendor_photos: plan.max_vendor_photos,
        ranking_priority: plan.ranking_priority,
        custom_profile_url: !!plan.custom_profile_url,
        business_hours: !!plan.business_hours,
        public_reviews_allowed: !!plan.public_reviews_allowed,
        review_responses_allowed: !!plan.review_responses_allowed,
        spotlight_eligible: !!plan.spotlight_eligible,
        trust_badge: !!plan.trust_badge,
        analytics_enabled: !!plan.analytics_enabled
      },
      promotion: {
        spotlight_active: !!(vendor && vendor.is_spotlight),
        spotlight_expired_at: vendor ? toMs(vendor.spotlight_until || null) : null
      }
    };
  }

  function getMyBilling() {
    if (_billingP) return _billingP;
    _billingP = withVendor(function (vid) {
      return Promise.all([SAPI().billing.status(vid), vendorMe()]).then(function (rs) {
        var subRes = rs[0] || {};
        var meOut = rs[1] || {};
        var vendor = meOut.data && meOut.data.vendor;
        var sub = subRes.data || null;
        var active = sub && (sub.status === 'active' || sub.status === 'trialing' ||
                             sub.status === 'past_due' || sub.status === 'paused');
        // Shared total (Free since 2026-12-19, Pro since 2026-12-20): only asked
        // for when the plan row carries one, so nothing extra is fetched before
        // the database change or on a plan without a shared total (Featured).
        function withListingTotal(shape, planRow) {
          shape.features.max_listings = null;
          if (!planRow || planRow.max_listings == null || !SAPI().data.listingTotal) {
            return Promise.resolve({ data: shape, error: null, status: 200 });
          }
          return SAPI().data.listingTotal(vid).then(function (lt) {
            var d = (lt && lt.data) || {};
            if (d.cap != null) {
              shape.features.max_listings = d.cap;
              shape.features.active_services = d.services || 0;
              shape.features.active_products = d.products || 0;
            }
            return { data: shape, error: null, status: 200 };
          }, function () {
            return { data: shape, error: null, status: 200 };
          });
        }
        if (sub && active && sub.plan) {
          return withListingTotal(billingShape(sub, sub.plan, vendor), sub.plan);
        }
        // No usable subscription → Free (Xano's fallback: always 200, never 404).
        return freePlanRow().then(function (fp) {
          return withListingTotal(billingShape(null, fp, vendor), fp);
        });
      });
    });
    _billingP.then(function (out) { if (!out || out.error) _billingP = null; }, function () { _billingP = null; });
    return _billingP;
  }

  // ── keepalive REST writes (fire-and-forget tracking) ──────────────────────
  function keepaliveInsert(table, row, token) {
    try {
      var headers = {
        'Content-Type': 'application/json',
        apikey: SUPABASE_KEY,
        Authorization: 'Bearer ' + (token || SUPABASE_KEY),
        Prefer: 'return=minimal'
      };
      // Resolves true when PostgREST accepted the row (callers that add optional
      // columns use it to retry bare); never rejects.
      return fetch(SUPABASE_URL + '/rest/v1/' + table, {
        method: 'POST', headers: headers, keepalive: true, body: JSON.stringify(row)
      }).then(function (res) { return !!(res && res.ok); }, function () { return false; });
    } catch (e) { return Promise.resolve(false); }
  }

  // ── #180 phase 2: anonymous visit stream (docs/supabase/patch_visit_events.sql)
  // A second, parallel write beside page_views / lead_events / market_search_log
  // that carries the one thing those cannot: a visit id. It lets the admin
  // insights page see unique visitors, repeat visits, whether a search led to a
  // click, and how often a Market card was shown vs opened.
  // The ids are random strings minted here. No account id, IP or user agent is
  // sent or stored. A browser sending Global Privacy Control or Do Not Track
  // gets NO persistent id: the visitor id then lives in sessionStorage and dies
  // with the tab (persistent:false), so it is never counted as a returning visitor.
  function randId() {
    try {
      if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
      var a = new Uint8Array(16); crypto.getRandomValues(a);
      return Array.prototype.map.call(a, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    } catch (e) { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12) + 'xxxxxx'; }
  }
  function privacySignal() {
    try {
      return navigator.globalPrivacyControl === true || navigator.doNotTrack === '1' || window.doNotTrack === '1';
    } catch (e) { return false; }
  }
  function stored(store, key) {
    try {
      var v = store.getItem(key);
      if (!v || !/^[a-z0-9-]{16,40}$/.test(v)) { v = randId().toLowerCase(); store.setItem(key, v); }
      return v;
    } catch (e) { return null; }
  }
  var _visitMem = null; // storage blocked (private mode): one id per page load
  function visitIds() {
    var visit = stored(window.sessionStorage, 'lok_visit');
    if (!visit) { _visitMem = _visitMem || randId().toLowerCase(); return { visitor: _visitMem, visit: _visitMem, persistent: false }; }
    if (privacySignal()) return { visitor: visit, visit: visit, persistent: false };
    var visitor = stored(window.localStorage, 'lok_visitor');
    return visitor ? { visitor: visitor, visit: visit, persistent: true } : { visitor: visit, visit: visit, persistent: false };
  }
  function visitRef() {
    try {
      if (/[?&]via=/.test(location.search)) return 'share';
      var r = document.referrer; if (!r) return 'direct';
      var u = new URL(r);
      if (u.hostname.replace(/^www\./, '') !== location.hostname.replace(/^www\./, '')) return 'external';
      return /^\/the-market(\/|$)/.test(u.pathname) ? 'market' : 'internal';
    } catch (e) { return 'direct'; }
  }
  // kind: market|search|view|contact. Fire-and-forget, keepalive (a contact click
  // navigates to tel:/wa.me at once). The token rides along only so the server
  // can flag a signed-in vendor/admin as internal; it is not stored.
  var VISIT_URL = 'https://lokali-api.vercel.app/api/lokali/visit';
  function trackVisit(kind, p) {
    try {
      p = p || {};
      var ids = visitIds();
      var body = { p_visitor: ids.visitor, p_visit: ids.visit, p_kind: kind, p_persistent: ids.persistent, p_ref: visitRef() };
      if (p.vendorId != null) body.p_vendors_id = Number(p.vendorId);
      if (p.source) body.p_source = String(p.source);
      if (p.itemId != null) body.p_item_id = Number(p.itemId);
      if (p.term) body.p_term = String(p.term).slice(0, 60);
      if (p.results != null) body.p_results = Number(p.results) || 0;
      if (p.vendorIds) body.p_vendor_ids = p.vendorIds.slice(0, 24).map(Number);
      // SEC-069 (2026-11-17): visits go to the Lokali server, not straight to the
      // database. The server caps by network address (which a script cannot pick),
      // then writes the visit; the database refuses direct calls from browsers.
      var send = function (token) {
        var headers = { 'Content-Type': 'application/json' };
        if (token) headers.Authorization = 'Bearer ' + token;
        fetch(VISIT_URL, {
          method: 'POST', keepalive: true, body: JSON.stringify(body), headers: headers
        }).catch(function () {});
      };
      authTokenP().then(send, function () { send(null); });
    } catch (e) {}
  }

  // ── generic single-row reads the Supabase surface doesn't expose ──────────
  function rawGetById(table, id) {
    return rawClient().then(function (c) {
      return c.from(table).select('*').eq('id', id).maybeSingle();
    }).then(function (res) {
      var out = envelope(res);
      if (!out.error && !out.data) return fail('Not found', 404);
      normalizeTs(out.data);
      return out;
    }, function (e) { return fail(errText(e)); }); // envelope contract: never reject (e.g. supabase-js CDN import failed)
  }

  // Public browse columns = Xano vendors_GET |pick (fuller than the Supabase
  // client's card list — browse renders description bits). SEC-080 (2026-09-24):
  // no contact/payment columns here; cards have had no contact buttons since
  // 2026-08-29, and the bulk list shape was a one-request contact export.
  var VENDOR_LIST_COLS = 'id,business_name,business_tagline,business_description,website_url,' +
    'locations_id,categories_id,subcategories,profile_photo,text_messages,whatsapp_messages,phone_calls,' + // subcategories = #96 card pills/filter
    'profile_focus_x,profile_focus_y,' + // logo focal point (patch_focus_all_photos.sql, F 2026-11-21)
    'slug,created_at,published_at,is_founding_member,is_verified,is_spotlight,is_featured,plan_rank,' + // published_at = first went-live stamp (patch_published_at.sql): Newest sort + New chip
    'owner_name,' + // #162d person-first: 'by {first name}' line on market cards (already in the anon column grant, rls.sql #76)
    'is_active,' + // browse guards v.is_active !== false — unselected it was always undefined (column-granted in patch_vendor_columns.sql)
    'is_nonprofit,' + // #263 Nonprofit badge + Market filter (patch_nonprofit.sql, anon-granted there; admin-set only)
    'away_until'; // away mode chip on Market cards (patch_dashboard_additions.sql 2026-09-17; anon-granted there)

  // ═══════════════════════════════════════════════════════════════════════════
  // The legacy surface
  // ═══════════════════════════════════════════════════════════════════════════

  var auth = {
    login: function () { return Promise.resolve(fail('Password login moved. Use the Lokali login form on /login.', 410)); },
    googleLogin: function () { return Promise.resolve(fail('Google login goes through the /login page now.', 410)); },
    signup: function () { return Promise.resolve(fail('Signup goes through /sign-up now.', 410)); },
    // Xano /me returned the auth user; consumers read both `data.<field>` and
    // `data.user.<field>` — provide both.
    me: function () {
      return waitForAuth().then(function () {
        if (!liveSession()) return fail('Not signed in', 401);
        return SAPI().account.get().then(function (res) {
          var out = envelope(res);
          if (out.error || !out.data) return out.error ? out : fail('Not signed in', 401);
          normalizeTs(out.data);
          var u = out.data;
          var data = {};
          for (var k in u) if (Object.prototype.hasOwnProperty.call(u, k)) data[k] = u[k];
          data.user = u;
          return { data: data, error: null, status: 200 };
        });
      });
    },
    updateProfile: function (payload) {
      return SAPI().account.update(payload || {}).then(function (res) {
        var out = envelope(res);
        if (out.error) return out;
        normalizeTs(out.data);
        return { data: out.data || { ok: true }, error: null, status: 200 };
      });
    },
    logout: function () {
      invalidateMe(); invalidateBilling(); _appUserP = null;
      return Promise.resolve({ data: null, error: null, status: 200 });
    },
    // SYNCHRONOUS signed-in signal. supabase-js boots async (dynamic import),
    // so page-load guards calling this at parse time would see null and bounce
    // signed-in users to /login (live cutover bug). The acct cache = "signed in
    // on this browser" persisted by lokali-auth/auth-nav; real auth still
    // happens on every request via the Supabase JWT. The sentinel VALUES are
    // opaque — consumers only truthy-check them (verified 2026-07-08: no
    // script string-compares 'clerk-session').
    getToken: function () {
      if (liveSession()) return 'sb-session';
      return acctCache() ? 'sb-cached' : null;
    },
    setToken: function () { invalidateMe(); invalidateBilling(); },
    clearToken: function () { invalidateMe(); invalidateBilling(); _appUserP = null; }
  };

  // Shared cover-image data for the browse cards (redesign 2026-08-29) — used
  // by vendors.covers (the grid) and vendors.coverCandidates (the dashboard
  // picker). Resolves every candidate photo per vendor in priority order
  // (gallery -> service MAIN image -> product MAIN image -> extra service
  // photo -> extra product photo) plus the vendors.card_photo_url pin.
  function coverData(idNums) {
    function pushCands(cands, rows, getVid) {
      (rows || []).forEach(function (r) {
        var vid = getVid(r);
        if (vid != null && r.image_url) {
          (cands[vid] = cands[vid] || []).push({ url: r.image_url, fx: r.image_focus_x != null ? r.image_focus_x : null, fy: r.image_focus_y != null ? r.image_focus_y : null });
        }
      });
    }
    return rawClient().then(function (c) {
      return Promise.all([
        c.from('vendor_photos')
          .select('vendors_id,image_url,image_focus_x,image_focus_y,sort_order,id')
          .in('vendors_id', idNums).eq('is_active', true).not('image_url', 'is', null)
          .order('sort_order', { ascending: true, nullsFirst: false }).order('id', { ascending: true }),
        // is_active eq true mirrors the PUBLIC read policy so a signed-in
        // owner's hidden listings can't become their own card's cover.
        c.from('services')
          .select('vendors_id,image_url,image_focus_x,image_focus_y,sort_order,id')
          .in('vendors_id', idNums).eq('is_active', true).not('image_url', 'is', null)
          .order('sort_order', { ascending: true, nullsFirst: false }).order('id', { ascending: true }),
        c.from('products')
          .select('vendors_id,image_url,image_focus_x,image_focus_y,sort_order,id')
          .in('vendors_id', idNums).eq('is_active', true).not('image_url', 'is', null)
          .order('sort_order', { ascending: true, nullsFirst: false }).order('id', { ascending: true }),
        // !inner join = the vendors_id filter runs server-side (a bare embed
        // would fetch every listing photo on the site and filter here).
        c.from('service_photos')
          .select('image_url,sort_order,id,services!inner(vendors_id)')
          .in('services.vendors_id', idNums)
          .eq('is_active', true).not('image_url', 'is', null)
          .order('sort_order', { ascending: true, nullsFirst: false }).order('id', { ascending: true }),
        c.from('product_photos')
          .select('image_url,sort_order,id,products!inner(vendors_id)')
          .in('products.vendors_id', idNums)
          .eq('is_active', true).not('image_url', 'is', null)
          .order('sort_order', { ascending: true, nullsFirst: false }).order('id', { ascending: true }),
        // Pins. Before patch_card_photo.sql is applied this leg errors (column
        // not granted) — supabase-js resolves with {error}, so the batch
        // survives and pins are simply empty.
        c.from('vendors')
          .select('id,card_photo_url')
          .in('id', idNums).not('card_photo_url', 'is', null)
      ]);
    }).then(function (res) {
      var cands = {};
      pushCands(cands, res[0] && res[0].data, function (r) { return r.vendors_id; });
      pushCands(cands, res[1] && res[1].data, function (r) { return r.vendors_id; });
      pushCands(cands, res[2] && res[2].data, function (r) { return r.vendors_id; });
      pushCands(cands, res[3] && res[3].data, function (r) { return r.services && r.services.vendors_id; });
      pushCands(cands, res[4] && res[4].data, function (r) { return r.products && r.products.vendors_id; });
      var pins = {};
      (res[5] && res[5].data || []).forEach(function (r) { if (r.card_photo_url) pins[r.id] = r.card_photo_url; });
      return { cands: cands, pins: pins };
    });
  }

  var vendors = {
    me: vendorMe,
    // Me-cache buster (mirrors plans.invalidateBilling) — the verification
    // return-from-Stripe poll re-reads identity_status via me() and must not
    // be served the session-memoized snapshot.
    invalidateMe: invalidateMe,
    updateMe: function (payload) {
      payload = payload || {};
      // Same key normalization the Xano client did (category_id→categories_id
      // array, tagline/instagram alias keys). The Supabase client's
      // VENDOR_EDITABLE whitelist drops anything non-writable.
      // 2026-10-02: the ARRAY wins when the embed sends one. The profile form
      // sends both (scalar category_id = the picker, categories_id = the saved
      // array with element 0 swapped), and letting the scalar win here
      // collapsed every multi-category vendor (Quori {1,10}, Prairie View
      // {4,8,2,9}) back to one category on each profile save.
      var categoryId = Array.isArray(payload.categories_id) && payload.categories_id.length
        ? payload.categories_id
        : (payload.category_id != null ? payload.category_id : payload.categories_id);
      // A present-but-invalid payment field fails the save with a field-named
      // error (the form renders envelope errors) — never a silent '' write
      // under a success toast. Empty string stays a deliberate clear.
      var payErr = null;
      function checkHandle(raw, label) {
        if (payErr || raw === undefined) return;
        if (String(raw == null ? '' : raw).trim() && !normalizePayHandle(raw)) {
          payErr = label + ' looks invalid: letters, numbers, dots, dashes or underscores only (no spaces, max 30). It was not saved.';
        }
      }
      checkHandle(payload.venmo_username, 'Venmo username');
      checkHandle(payload.cashapp_cashtag, 'Cash App cashtag');
      checkHandle(payload.paypalme_slug, 'PayPal.Me name');
      if (!payErr && payload.other_pay_url !== undefined &&
          String(payload.other_pay_url == null ? '' : payload.other_pay_url).trim() &&
          !normalizePayUrl(payload.other_pay_url)) {
        payErr = 'The payment link must be a valid https:// URL. It was not saved.';
      }
      // 2026-10-02 LinkedIn (public): "in/x", "linkedin.com/in/x" or a full URL
      // all save as https://www.linkedin.com/…; any other host is refused with
      // a field-named error. '' clears (sent as NULL: the shape CHECK rejects
      // an empty string). undefined = key absent (stale cached embed): leave alone.
      var linkedinOut;
      if (!payErr && payload.linkedin_url !== undefined) {
        var liRaw = String(payload.linkedin_url == null ? '' : payload.linkedin_url).trim().replace(/^@+/, '');
        if (!liRaw) linkedinOut = null;
        else {
          if (/^(in|company|school|pub)\//i.test(liRaw)) liRaw = 'https://www.linkedin.com/' + liRaw;
          else if (!/^https?:\/\//i.test(liRaw)) liRaw = 'https://' + liRaw;
          liRaw = liRaw.replace(/^http:\/\//i, 'https://');
          var liOk = false;
          try { var liU = new URL(liRaw); liOk = liU.protocol === 'https:' && /(^|\.)linkedin\.com$/i.test(liU.hostname) && liU.pathname.length > 1; if (liOk) liRaw = liU.href; } catch (e) { liOk = false; }
          if (!liOk || /[\s"'<>`\\]/.test(liRaw) || liRaw.length > 300) payErr = 'The LinkedIn link must be a linkedin.com profile or company page (for example linkedin.com/in/yourname). It was not saved.';
          else linkedinOut = liRaw;
        }
      }
      if (payErr) return Promise.resolve(fail(payErr, 400));
      var fields = {
        linkedin_url: payload.linkedin_url === undefined ? undefined : linkedinOut,
        business_name: payload.business_name != null ? String(payload.business_name) : '',
        business_description: payload.business_description != null ? String(payload.business_description) : '',
        business_tagline: payload.business_tagline != null ? String(payload.business_tagline)
          : (payload.tagline != null ? String(payload.tagline) : ''),
        website_url: payload.website_url != null ? String(payload.website_url) : '',
        locations_id: Array.isArray(payload.locations_id) ? payload.locations_id
          : (payload.locations_id != null ? [payload.locations_id] : []),
        categories_id: Array.isArray(categoryId) ? categoryId : (categoryId != null ? [categoryId] : []),
        // subcategories passthrough REMOVED (96-CLEANUP 2026-07-28): the column
        // is trigger-derived from listings since #96-LISTING and the transient
        // owner UPDATE grant is revoked — a write would now be DENIED anyway.
        profile_photo: payload.profile_photo != null ? String(payload.profile_photo)
          : (payload.profilePhoto != null ? String(payload.profilePhoto) : ''),
        address: payload.address != null ? String(payload.address) : '',
        // #147/SEC-050: the address geo passthrough was REMOVED 2026-08-24 —
        // the six geo columns are written server-side by /address/resolve
        // (service role) and are REVOKED from `authenticated`, so naming any
        // of them here would fail the WHOLE profile PATCH with 42501. Do not
        // re-add them (the SEC-024 rebuild-drift lesson, same shape).
        contact_email: payload.contact_email != null ? String(payload.contact_email) : '',
        phone_number: payload.phone_number != null ? String(payload.phone_number) : '',
        text_messages: !!payload.text_messages,
        whatsapp_messages: !!payload.whatsapp_messages,
        // #76c "Can customers call you?" — missing/undefined means the form
        // didn't render the checkbox (old cached embed): leave the column alone.
        phone_calls: payload.phone_calls === undefined ? undefined : !!payload.phone_calls,
        // #76e Meet the Vendor (all optional; empty string clears)
        owner_name: payload.owner_name != null ? String(payload.owner_name).trim().slice(0, 60) : undefined,
        owner_bio: payload.owner_bio != null ? String(payload.owner_bio).trim().slice(0, 1200) : undefined,
        owner_photo: payload.owner_photo != null ? String(payload.owner_photo) : undefined,
        owner_languages: payload.owner_languages != null ? String(payload.owner_languages).trim().slice(0, 120) : undefined,
        instagram_url: payload.instagram_url != null ? String(payload.instagram_url)
          : (payload.instagram_handle != null ? String(payload.instagram_handle) : ''),
        // P2P payment handles — normalized to bare identifiers (the render side
        // builds venmo.com/u/…, cash.app/$…, paypal.me/… from these). The generic
        // link is validated to https:// only. undefined = key absent from the
        // caller's payload (stale cached embed, same as phone_calls/zelle):
        // leave the column alone — defaulting to '' wiped saved handles.
        venmo_username:  payload.venmo_username  === undefined ? undefined : normalizePayHandle(payload.venmo_username),
        cashapp_cashtag: payload.cashapp_cashtag === undefined ? undefined : normalizePayHandle(payload.cashapp_cashtag),
        paypalme_slug:   payload.paypalme_slug   === undefined ? undefined : normalizePayHandle(payload.paypalme_slug),
        other_pay_url:   payload.other_pay_url   === undefined ? undefined : normalizePayUrl(payload.other_pay_url),
        other_pay_label: payload.other_pay_label === undefined ? undefined : String(payload.other_pay_label == null ? '' : payload.other_pay_label).trim().slice(0, 40),
        // #77 Zelle — email or US phone stored verbatim (whitelisted charset;
        // no link is ever built from it — the listing renders tap-to-copy).
        // undefined = field absent (stale cached embed): leave the column alone.
        zelle_contact: payload.zelle_contact === undefined ? undefined
          : (function (s) { s = String(s || '').trim(); return /^[A-Za-z0-9._@+\-() ]{3,80}$/.test(s) ? s : ''; })(payload.zelle_contact)
      };
      // A generic link cleared in THIS payload clears its label too (no orphan
      // label) — but an absent key must not touch the saved label.
      if (payload.other_pay_url !== undefined && !fields.other_pay_url) fields.other_pay_label = '';
      return withVendor(function (vid) {
        return SAPI().vendors.updateProfile(vid, fields).then(function (res) {
          invalidateMe();
          var out = envelope(res);
          if (!out.error) {
            normalizeTs(out.data);
            // SEC-083: the read-back is the PUBLIC column list, which no longer
            // carries instagram_url (private field). Echo what was just saved so
            // the form's in-memory row stays complete until the next me().
            if (out.data && typeof out.data === 'object' && !('instagram_url' in out.data) && fields.instagram_url !== undefined) {
              out.data.instagram_url = fields.instagram_url;
            }
            vendorAliases(out.data);
          }
          return out;
        });
      });
    },
    getPreferences: function () {
      return withVendor(function (vid) {
        return SAPI().preferences.get(vid).then(function (res) {
          if (res && res.error) return envelope(res);
          return { data: prefsShape(res && res.data), error: null, status: 200 };
        });
      });
    },
    updatePreferences: function (payload) {
      payload = payload || {};
      return withVendor(function (vid) {
        return SAPI().preferences.save(vid, payload).then(function (res) {
          if (res && res.error) return envelope(res);
          // 58k-A3 parity: mirror notify_promotional → Brevo MARKETING_OPTIN via a
          // server route (the browser can't hold the Brevo key). Fire-and-forget so
          // a Brevo hiccup never fails the save; only when the consent flag was set.
          if (Object.prototype.hasOwnProperty.call(payload, 'notify_promotional')) {
            try { SAPI().preferences.syncMarketing(); } catch (e) {}
          }
          return { data: prefsShape(res && res.data), error: null, status: 200 };
        });
      });
    },
    uploadProfilePhoto: function (file) {
      return withVendor(function (vid) {
        return SAPI().storage.uploadImage(vid, 'profile', file).then(function (res) {
          if (res && res.error) return envelope(res);
          var url = res.data.url;
          // Xano's endpoint stored the photo on the vendor row itself — keep that.
          return SAPI().vendors.updateProfile(vid, { profile_photo: url }).then(function (uRes) {
            invalidateMe();
            // A failed row update (RLS, grant, transient) must not report
            // success — the UI would show a photo the vendors row never got.
            if (uRes && uRes.error) return envelope(uRes);
            // No `path` key on purpose: a consumer branch prepends the Xano
            // origin to `path`; url/image_url take priority and are absolute.
            return { data: { profile_photo: url, url: url, image_url: url }, error: null, status: 200 };
          });
        });
      });
    },
    deactivate: function () {
      return SAPI().vendors.deactivate().then(function (res) {
        invalidateMe();
        var out = envelope(res);
        if (!out.error && out.data && out.data.ok === false) return fail(out.data.reason || 'failed', 400);
        return out;
      });
    },
    reactivate: function () {
      return SAPI().vendors.reactivate().then(function (res) {
        invalidateMe();
        var out = envelope(res);
        if (!out.error && out.data && out.data.ok === false) return fail(out.data.reason || 'failed', 400);
        return out;
      });
    },
    list: function (params) {
      var q = params || {};
      return rawClient().then(function (c) {
        var query = c.from('vendors').select(VENDOR_LIST_COLS)
          // #90 publish gate: The Market only lists storefronts that meet the
          // minimum bar (name + category + location + >=1 live listing). The
          // row itself stays publicly readable so /{slug} can render its
          // friendly "not public yet" state — discovery is what's gated.
          .eq('is_publish_ready', true);
        if (q.category_id != null) query = query.contains('categories_id', [Number(q.category_id)]);
        if (q.location_id != null) query = query.contains('locations_id', [Number(q.location_id)]);
        if (q.search_term) {
          // SEC-017: neutralize PostgREST .or() filter metacharacters so a term
          // with , ) ( . * or a backslash can't inject extra filter clauses
          // (read-only against RLS-gated public rows, but keep it clean).
          var term = String(q.search_term).replace(/[\\,.()*%]/g, ' ').trim();
          if (term) {
            query = query.or('business_name.ilike.%' + term + '%,business_description.ilike.%' + term + '%');
          }
        }
        query = query.order('is_founding_member', { ascending: false })
                     .order('business_name', { ascending: true });
        var page = q.page != null ? Math.max(1, Number(q.page)) : 1;
        var per = q.per_page != null ? Math.max(1, Number(q.per_page)) : 20;
        return query.range((page - 1) * per, page * per - 1);
      }).then(function (res) {
        var out = envelope(res);
        if (out.error) return out;
        var rows = out.data || [];
        for (var i = 0; i < rows.length; i++) vendorAliases(rows[i]);
        normalizeTs(rows);
        return { data: { items: rows }, error: null, status: 200 };
      }, function (e) { return fail(errText(e)); }); // envelope contract: never reject
    },
    // Card cover images for the browse grid (the-market redesign, 2026-08-29).
    // Chain per vendor: first gallery photo -> first service MAIN image ->
    // first product MAIN image -> extra service photo -> extra product photo.
    // (services/products.image_url is the listing's main image and carries its
    // own #149 focal point; service_photos/product_photos are only the EXTRA
    // shots — the first ship queried only those and missed every vendor whose
    // photos live on the listing row itself, e.g. Nolasko + Echoed.)
    // All five tables are anon-readable (rls.sql grants + public-read policies
    // gate on parent visibility), so RLS does the filtering — no new SQL.
    // vendors.card_photo_url (patch_card_photo.sql) PINS one of the candidate
    // URLs to the front: a matching candidate wins WITH its own row's focal
    // point (drag-to-reposition stays the source of truth); a pin that matches
    // nothing (photo deleted/deactivated, or the column not yet granted) falls
    // back to the automatic chain untouched.
    // The vendor's LOGO (profile_photo) is deliberately never used here: the
    // card shows it as the small avatar, and the cover's job is their WORK.
    // Returns { data: { covers: { [vendors_id]: {url, fx, fy, list} } } } —
    // url/fx/fy = the picked cover (pin honored); list = the whole candidate
    // Shopper trust signals (2026-09-17): { stats: { [vendorId]: {saves, recs,
    // reply_fast, ships, delivers, pickup, remote} } }. Never rejects and never
    // errors — an absent RPC (pre-SQL tag) or a failed call yields an empty
    // map, so cards simply render without the second pill row.
    trustStats: function (ids) {
      var empty = { data: { stats: {} }, error: null, status: 200 };
      var S = window.LokaliSupabaseAPI;
      if (!Array.isArray(ids) || !ids.length || !S || !S.vendors || typeof S.vendors.trustStats !== 'function') return Promise.resolve(empty);
      var idNums = ids.map(Number).filter(function (n) { return !isNaN(n); });
      return S.vendors.trustStats(idNums).then(function (res) {
        var d = res && res.data, map = {};
        if (!res || res.error || !d || d.ok !== true || !Array.isArray(d.stats)) return empty;
        d.stats.forEach(function (r) { if (r && r.id != null) map[String(r.id)] = r; });
        return { data: { stats: map }, error: null, status: 200 };
      }, function () { return empty; });
    },
    // chain (pick first, deduped by URL, capped) for the Pro/Featured card
    // carousel (F 2026-09-01). Old callers reading only url/fx/fy are
    // untouched.
    covers: function (ids) {
      if (!Array.isArray(ids) || !ids.length) return Promise.resolve({ data: { covers: {} }, error: null, status: 200 });
      var idNums = ids.map(Number).filter(function (n) { return !isNaN(n); });
      return coverData(idNums).then(function (d) {
        var covers = {};
        Object.keys(d.cands).forEach(function (vid) {
          var list = d.cands[vid], pick = null, pin = d.pins[vid];
          if (pin) for (var i = 0; i < list.length; i++) { if (list[i].url === pin) { pick = list[i]; break; } }
          pick = pick || list[0];
          var seen = {}, roll = [pick];
          seen[pick.url] = true;
          for (var j = 0; j < list.length && roll.length < 6; j++) {
            if (!seen[list[j].url]) { seen[list[j].url] = true; roll.push(list[j]); }
          }
          covers[vid] = { url: pick.url, fx: pick.fx, fy: pick.fy, list: roll };
        });
        return { data: { covers: covers }, error: null, status: 200 };
      }, function (e) { return fail(errText(e)); }); // never reject — browse falls back to gradient covers
    },
    // Dashboard picker (profile page): every cover candidate for ONE vendor,
    // in chain order, plus the current pin. { candidates: [{url,fx,fy}], pinned: url|null }.
    coverCandidates: function (vendorId) {
      var id = Number(vendorId);
      if (isNaN(id)) return Promise.resolve(fail('bad vendor id', 400));
      return coverData([id]).then(function (d) {
        return { data: { candidates: d.cands[id] || [], pinned: d.pins[id] || null }, error: null, status: 200 };
      }, function (e) { return fail(errText(e)); });
    },
    getById: function (id) {
      return SAPI().vendors.getById(id).then(function (res) {
        var out = envelope(res);
        if (out.error) return out;
        if (!out.data) return fail('Not found', 404);
        return { data: { vendor: vendorAliases(normalizeTs(out.data)) }, error: null, status: 200 };
      });
    },
    getBySlug: function (slug) {
      return SAPI().vendors.getBySlug(slug).then(function (res) {
        var out = envelope(res);
        if (out.error) return out;
        if (out.data) {
          return { data: { moved: false, vendor: vendorAliases(normalizeTs(out.data)) }, error: null, status: 200 };
        }
        // Xano resolved renamed slugs via the 301 alias table — mirror that.
        // SEC-040 (2026-08-16): was a direct `slug_aliases` read, which needed
        // an anon SELECT grant on the whole table (anyone could `?select=*` it
        // and enumerate every retired slug + vendors_id, including for vendors
        // that RLS hides). Now a security-definer RPC does the keyed lookup and
        // the is_approved+is_active check server-side.
        // ⚠️ It also fixes a latent bug this path always had: the old select
        // asked for `new_slug`, a column that DOES NOT EXIST on slug_aliases
        // (schema.sql:597 — id, created_at, old_slug, vendors_id). It would
        // have thrown PGRST204 on the first real alias row. Nobody noticed
        // because the table has never held one.
        return rawClient().then(function (c) {
          return c.rpc('resolve_slug_alias', { p_old_slug: slug });
        }).then(function (aRes) {
          var alias = aRes && aRes.data;
          if (!alias || alias.vendors_id == null) return fail('Not found', 404);
          return SAPI().vendors.getById(alias.vendors_id).then(function (vRes) {
            var v = vRes && vRes.data;
            if (!v) return fail('Not found', 404);
            return { data: { moved: true, vendor: vendorAliases(normalizeTs(v)) }, error: null, status: 200 };
          });
        }, function (e) { return fail(errText(e)); }); // envelope contract: never reject
      });
    },
    delete: function () {
      return Promise.resolve(fail('Account deletion goes through the account page flow.', 410));
    },
    // Custom profile URL (Pro/Featured) — the settings page always guarded on
    // these existing; the change_vendor_slug RPC finally provides them.
    slugAvailable: function (slug) {
      // Both halves are now security-definer RPCs, for the same reason.
      //
      // #103: the vendors half goes through slug_taken() — a direct read is
      // RLS-limited to approved+active rows, so a slug owned by a hidden
      // (deactivated/unapproved) vendor looked FREE and the rename then failed
      // downstream. The definer RPC sees every row.
      //
      // SEC-040 (2026-08-16): the alias half was still a direct `slug_aliases`
      // read, justified in the old comment by "its policy is public (using
      // (true))" — which was true, and was exactly the finding: that public
      // policy let anyone enumerate every retired slug + vendors_id, including
      // for vendors RLS hides. slug_alias_taken() replaces it. It returns a
      // BOOLEAN and deliberately has NO visibility gate — a uniqueness check
      // must see hidden vendors' aliases or it reports "available" for a slug
      // change_vendor_slug() will refuse (the #103 blind spot again), and a
      // boolean leaks nothing.
      //
      // #132: the alias half must ignore MY OWN retired slugs — change_vendor_slug
      // excludes self on both uniqueness checks (`id <> v_vendor.id`,
      // `vendors_id <> v_vendor.id`), so a slug you used to own is still yours to
      // reclaim, but this check counted your own alias row and reported
      // "unavailable", refusing a rename the RPC would have granted. That
      // exclusion now happens SERVER-SIDE off current_app_user_id(), so the
      // myVendorId() round-trip and its "if the id can't be resolved, count ALL
      // aliases" fallback are both gone — the server always knows who you are.
      return rawClient().then(function (c) {
        return Promise.all([
          c.rpc('slug_taken', { p_slug: slug }),
          c.rpc('slug_alias_taken', { p_slug: slug })
        ]);
      }).then(function (rs) {
        // Neither half may fail silently: a null/false-y result reads as
        // "free", which is the exact false-available this check exists to
        // prevent.
        if (rs[0] && rs[0].error) return fail(errText(rs[0].error));
        if (rs[1] && rs[1].error) return fail(errText(rs[1].error));
        var taken = (rs[0] && rs[0].data === true) || (rs[1] && rs[1].data === true);
        var out = { data: { available: !taken }, error: null, status: 200 };
        out.available = !taken; // some callers read it off the envelope
        return out;
      }, function (e) { return fail(errText(e)); });
    },
    updateSlug: function (slug) {
      return SAPI().vendors.changeSlug(slug).then(function (res) {
        if (res && res.error) return envelope(res);
        var d = (res && res.data) || {};
        if (d.ok === false) return { data: d, error: d.reason || 'slug_change_failed', status: 400 };
        invalidateMe();
        return { data: { slug: d.slug, value: { slug: d.slug }, changed: d.changed }, error: null, status: 200 };
      });
    }
  };

  // Xano quirk, live-verified 2026-07-07: services lists return {items:[...]}
  // but products lists return a BARE array. Mirror each exactly (`wrap`).
  function listShape(rows, wrap) {
    return wrap ? { items: rows } : rows;
  }

  function listMine(kind, includeInactive, wrap) {
    return withVendor(function (vid) {
      return SAPI()[kind].listByVendor(vid).then(function (res) {
        var out = envelope(res);
        if (out.error) return out;
        var rows = out.data || [];
        if (includeInactive !== true) {
          rows = rows.filter(function (r) { return r.is_active === true; });
        }
        normalizeTs(rows);
        return { data: listShape(rows, wrap), error: null, status: 200 };
      });
    });
  }

  function listByVendorPublic(kind, vendorId, wrap, includeInactive) {
    return SAPI()[kind].listByVendor(vendorId).then(function (res) {
      var out = envelope(res);
      if (out.error) return out;
      // Anonymous RLS limits to active rows, but the OWNER's JWT rides every
      // query (owner_all policy returns ALL their rows) — so the owner viewing
      // their own public page must not see deactivated items rendered as live.
      // includeInactive=true = the owner-view opt-in: rows keep is_active so
      // the caller can render inactive items marked, not as public.
      var rows = out.data || [];
      if (includeInactive !== true) {
        rows = rows.filter(function (r) { return r.is_active === true; });
      }
      normalizeTs(rows);
      return { data: listShape(rows, wrap), error: null, status: 200 };
    });
  }

  function photoGroup(kind) {
    var table = kind === 'service' ? 'service_photos' : 'product_photos';
    return {
      list: function (parentId) {
        return SAPI().photos.list(kind, parentId).then(function (res) {
          var out = envelope(res);
          if (!out.error) {
            // Xano's photo list returned only active rows, bare array.
            out.data = (out.data || []).filter(function (p) { return p.is_active !== false; });
            normalizeTs(out.data);
          }
          return out;
        });
      },
      add: function (parentId, imageUrl, sortOrder) {
        return SAPI().photos.add(kind, parentId, imageUrl, sortOrder).then(function (res) {
          var out = envelope(res);
          if (!out.error) normalizeTs(out.data);
          return out;
        });
      },
      update: function (photoId, payload) {
        payload = payload || {};
        var patch = {};
        if (payload.sort_order != null) patch.sort_order = payload.sort_order;
        if (payload.is_active != null) patch.is_active = payload.is_active;
        if (payload.image_url != null) patch.image_url = payload.image_url;
        return rawClient().then(function (c) {
          return c.from(table).update(patch).eq('id', photoId);
        }).then(envelope, function (e) { return fail(errText(e)); });
      },
      remove: function (photoId) {
        return SAPI().photos.remove(kind, photoId).then(envelope);
      }
    };
  }
  var svcPhotos = photoGroup('service');
  var prodPhotos = photoGroup('product');

  function uploadListingImage(kind, file) {
    return withVendor(function (vid) {
      return SAPI().storage.uploadImage(vid, kind, file).then(function (res) {
        if (res && res.error) return envelope(res);
        var url = res.data.url;
        // url/image_url only — never `path` (see uploadProfilePhoto note).
        return { data: { url: url, image_url: url }, error: null, status: 200 };
      });
    });
  }

  var services = {
    getMine: function (includeInactive) { return listMine('services', includeInactive, true); },
    listByVendor: function (vendorId, includeInactive) { return listByVendorPublic('services', vendorId, true, includeInactive); },
    getById: function (id) { return rawGetById('services', id); },
    create: function (payload) {
      return withVendor(function (vid) {
        return SAPI().services.create(vid, payload || {}).then(function (res) {
          var out = envelope(res);
          if (!out.error) normalizeTs(out.data);
          return out;
        });
      });
    },
    update: function (id, payload) {
      return SAPI().services.update(id, payload || {}).then(function (res) {
        var out = envelope(res);
        if (!out.error) normalizeTs(out.data);
        return out;
      });
    },
    delete: function (id) { return SAPI().services.remove(id).then(envelope); },
    listPhotos: svcPhotos.list,
    addPhoto: svcPhotos.add,
    updatePhoto: svcPhotos.update,
    deletePhoto: svcPhotos.remove,
    uploadServiceImage: function (file) { return uploadListingImage('service', file); }
  };

  var products = {
    getMine: function (includeInactive) { return listMine('products', includeInactive, false); },
    listByVendor: function (vendorId, includeInactive) { return listByVendorPublic('products', vendorId, false, includeInactive); },
    getById: function (id) { return rawGetById('products', id); },
    create: function (payload) {
      return withVendor(function (vid) {
        return SAPI().products.create(vid, payload || {}).then(function (res) {
          var out = envelope(res);
          if (!out.error) normalizeTs(out.data);
          return out;
        });
      });
    },
    update: function (id, payload) {
      return SAPI().products.update(id, payload || {}).then(function (res) {
        var out = envelope(res);
        if (!out.error) normalizeTs(out.data);
        return out;
      });
    },
    delete: function (id) { return SAPI().products.remove(id).then(envelope); },
    listPhotos: prodPhotos.list,
    addPhoto: prodPhotos.add,
    updatePhoto: prodPhotos.update,
    deletePhoto: prodPhotos.remove,
    uploadProductImage: function (file) { return uploadListingImage('product', file); }
  };

  var plans = {
    getMyBilling: getMyBilling,
    invalidateBilling: invalidateBilling
  };

  var THIRTY_D = 30 * 24 * 3600 * 1000;
  // Widest tier's analytics window (Featured = 360d, the #73 12-month range).
  // Fetching it for everyone is safe: page_views owner reads are RLS-clamped
  // per plan (60d free / 180d Pro / 360d Featured) — a 180d fetch here starved
  // months 7-12 of the Featured chart.
  var THREE60_D = 360 * 24 * 3600 * 1000;

  var leads = {
    submitInquiry: function (vendorId, payload) {
      payload = payload || {};
      // Honeypot parity: Xano silently accepted-and-dropped bot submissions.
      if (payload.website) return Promise.resolve({ data: { ok: true }, error: null, status: 200 });
      return SAPI().inquiries.submit(vendorId, payload).then(envelope);
    },
    trackEvent: function (vendorId, eventType, source, item) {
      // Fire-and-forget with keepalive, exactly like the Xano client — this
      // write feeds the review gate, and the page often navigates to tel:/wa.me
      // immediately. Signed-in callers carry the Supabase access token so the
      // DB trigger stamps user_id (the gate key); anonymous falls back to the
      // anon insert.
      // #206 (2026-10-09): an optional item {kind:'product'|'service', id} rides
      // along on Buy / Book / Visit-website taps. The server snapshots the item's
      // price into amount_cents (patch_lead_attribution.sql); the browser never
      // sends an amount. Before the patch is applied the two columns do not exist
      // and PostgREST would reject the row, so the insert is retried bare on failure.
      try {
        var row = { vendors_id: vendorId, event_type: eventType, source: source || 'listing' };
        if (item && item.id != null && (item.kind === 'product' || item.kind === 'service')) {
          row.item_kind = item.kind; row.item_id = Number(item.id);
        }
        var send = function (token) {
          keepaliveInsert('lead_events', row, token).then(function (ok) {
            if (ok || row.item_kind == null) return;
            keepaliveInsert('lead_events', { vendors_id: row.vendors_id, event_type: row.event_type, source: row.source }, token);
          });
        };
        // Signed out: fire now (keepalive only protects a request already issued; a
        // tel:/wa.me navigation can unload the page before the token promise settles).
        var signedOut = !!(window.LokaliAuth && typeof window.LokaliAuth.isSignedIn === 'function' && !window.LokaliAuth.isSignedIn());
        (signedOut ? Promise.resolve(null) : authTokenP()).then(send, function () { send(null); });
      } catch (e) {}
      trackVisit('contact', { vendorId: vendorId, source: eventType });
    },
    trackView: function (vendorId, source, itemId) {
      try {
        var row = { vendors_id: vendorId, source: source || 'listing' };
        if (itemId != null) row.item_id = itemId;
        keepaliveInsert('page_views', row, null);
      } catch (e) {}
      trackVisit('view', { vendorId: vendorId, source: source || 'listing', itemId: itemId });
    },
    // #180 phase 2: The Market reports what it listed ('market') and each settled
    // search ('search') so a later storefront view in the same visit can be tied back.
    trackVisit: trackVisit,
    getMine: function () {
      return withVendor(function (vid) {
        return Promise.all([SAPI().leads.inquiries(vid), SAPI().leads.events(vid)]).then(function (rs) {
          var iq = rs[0] || {}, ev = rs[1] || {};
          if (iq.error) return envelope(iq);
          if (ev.error) return envelope(ev);
          var cutoff = Date.now() - THIRTY_D;
          // SEC-064: leads the vendor "deleted" are hidden, not erased (the row is the
          // customer's proof of contact for the review gate). Filtered HERE, in JS, and
          // not in the query: the column only exists once patch_inquiry_hide.sql is
          // applied, and a query naming a missing column would take the whole inbox down.
          var inquiries = normalizeTs(iq.data || []).filter(function (i) { return !i.hidden_by_vendor_at; });
          var events = normalizeTs(ev.data || []).filter(function (e) {
            if (isPaymentEvent(e)) return false; // payment clicks are a separate metric
            return typeof e.created_at === 'number' ? e.created_at >= cutoff : true;
          });
          return { data: { inquiries: inquiries, events_30d: events }, error: null, status: 200 };
        });
      });
    },
    analytics: function () {
      return withVendor(function (vid) {
        var sinceIso = new Date(Date.now() - THREE60_D).toISOString();
        return Promise.all([
          SAPI().analytics.pageViews(vid, sinceIso), // RLS clamps to the plan window
          SAPI().leads.inquiries(vid),
          SAPI().leads.events(vid),
          allTimeViewCount(vid) // all-time (RPC, immune to the window clamp)
        ]).then(function (rs) {
          var pv = rs[0] || {}, iq = rs[1] || {}, ev = rs[2] || {}, viewsTotal = rs[3];
          var firstErr = pv.error || iq.error || ev.error;
          if (firstErr) return envelope({ error: firstErr });
          var now = Date.now();
          var winStart = now - THREE60_D;
          // Same exclusions as the inbox (getMine): hidden rows and spam never count as leads.
          var inquiries = normalizeTs(iq.data || []).filter(function (i) { return !i.hidden_by_vendor_at && i.status !== 'spam'; });
          var allEvents = normalizeTs(ev.data || []);
          // Split payment-link clicks off from contact leads — they're their own metric.
          var payEvents = allEvents.filter(isPaymentEvent);
          var events = allEvents.filter(function (e) { return !isPaymentEvent(e); });
          var views = normalizeTs(pv.data || []);
          // 'unread' = NEEDS A REPLY (status new/null), not is_read: nothing ever
          // wrote is_read, so the old count could never clear and the dashboard
          // tile + sidebar badge + hamburger dot stayed lit forever (F 2026-09-17).
          // Replying, marking replied, or closing on the Leads page clears it.
          var unread = inquiries.filter(function (i) { return !i.status || i.status === 'new'; }).length;
          function inWindow(r) { return typeof r.created_at === 'number' ? r.created_at >= winStart : true; }
          return {
            data: {
              generated_at: now,
              window_start: winStart,
              totals: {
                inquiries: inquiries.length,           // all-time (full table for this vendor)
                contacts: events.length,               // all-time (payment clicks excluded)
                payment_clicks: payEvents.length,      // all-time, separate from contacts
                views: typeof viewsTotal === 'number' ? viewsTotal : views.length,
                unread: unread
              },
              inquiries: inquiries.filter(inWindow).map(function (i) { return { created_at: i.created_at }; }),
              contacts: events.filter(inWindow).map(function (e) { return { created_at: e.created_at, event_type: e.event_type }; }),
              payment_clicks: payEvents.filter(inWindow).map(function (e) { return { created_at: e.created_at, event_type: e.event_type }; }),
              views: views.map(function (v) { return { created_at: v.created_at, source: v.source, item_id: v.item_id }; })
            },
            error: null, status: 200
          };
        });
      });
    },
    markRead: function (inquiryId) {
      return SAPI().leads.setInquiryStatus(inquiryId, { is_read: true }).then(envelope);
    },
    setInquiryStatus: function (inquiryId, status) {
      return SAPI().leads.setInquiryStatus(inquiryId, { status: status }).then(envelope);
    },
    // #194 "Business from Lokali": the vendor's rough figure for a Won lead, in
    // CENTS (null clears it). A value over $1,000,000 or below 0 is refused by the
    // DB check constraint (23514) and surfaces here as an error, on purpose.
    // The Leads page shows this only when the method exists (feature flag).
    setInquiryWorth: function (inquiryId, cents) {
      var v = (cents == null || cents === '') ? null : Math.round(Number(cents));
      if (v != null && !isFinite(v)) return Promise.resolve({ data: null, error: 'invalid', status: 400 });
      return SAPI().leads.setInquiryStatus(inquiryId, { won_value_cents: v }).then(envelope);
    },
    // Delete = owner + status='closed' only (RLS). A silent 0-row delete (e.g. the
    // lead was reopened in another tab) is reported as an error so the row is not
    // dropped from the page while it still exists.
    // SEC-064: "Delete" HIDES the lead (see hideInquiry in the client). It works on
    // both sides of the SQL apply: before patch_inquiry_hide.sql the hide call fails
    // (no such column / no grant) and we fall back to the old hard delete; after it,
    // hide succeeds and the hard delete is revoked server-side anyway. Hidden only
    // counts when the row comes back STAMPED: the guard silently reverts a hide on a
    // lead that is not closed, and that must not drop the card from the page.
    deleteInquiry: function (inquiryId) {
      var S = SAPI().leads;
      var hardDelete = function () {
        return S.deleteInquiry(inquiryId).then(function (res) {
          var out = envelope(res);
          if (!out.error && (!Array.isArray(res && res.data) || res.data.length === 0)) out.error = 'not_deleted';
          return out;
        });
      };
      if (typeof S.hideInquiry !== 'function') return hardDelete();
      return S.hideInquiry(inquiryId).then(function (res) {
        if (res && res.error) return hardDelete();
        var row = Array.isArray(res && res.data) ? res.data[0] : null;
        if (row && row.hidden_by_vendor_at) return envelope(res);
        var out = envelope(res); out.error = 'not_deleted'; return out;
      }, hardDelete);
    },
    setEventStatus: function (eventId, status) {
      return SAPI().leads.setEventStatus(eventId, status).then(envelope);
    }
  };

  var share = {
    create: function (vendorId, channel) {
      return SAPI().shares.create(vendorId, channel).then(function (res) {
        if (res && res.error) return envelope(res);
        var d = (res && res.data) || {};
        if (d.ok === false) return { data: d, error: d.reason || 'share_failed', status: 400 };
        return { data: { share_code: d.share_code, share_url: d.share_url }, error: null, status: 200 };
      });
    },
    resolve: function (code, session) {
      if (!code) return;
      try { SAPI().shares.resolve(code, session).then(function () {}, function () {}); } catch (e) {}
    },
    count: function () {
      return withVendor(function (vid) {
        return SAPI().shares.count(vid).then(function (res) {
          if (res && res.error) return envelope(res);
          var d = (res && res.data) || {};
          if (d.ok === false) return { data: d, error: d.reason || 'share_count_failed', status: 400 };
          return { data: { unique_sharers: d.unique_sharers || 0, landings: d.landings || 0 }, error: null, status: 200 };
        });
      });
    }
  };

  var account = {
    get: function () {
      return waitForAuth().then(function () {
        return SAPI().account.get();
      }).then(function (res) {
        var out = envelope(res);
        if (!out.error) normalizeTs(out.data);
        return out;
      });
    },
    update: function (payload) {
      return SAPI().account.update(payload || {}).then(function (res) {
        var out = envelope(res);
        if (out.error) return out;
        return { data: { ok: true }, error: null, status: 200 };
      });
    },
    // #66 Phase 1 — open a storefront (person-first unlock). Promotes the caller
    // customer->vendor + creates their vendors row server-side. Busts the memoized
    // vendor/billing caches so the (now-vendor) session reads fresh; the caller
    // then hard-navs to /dashboard, which re-boots role from get_my_role(). The
    // jsonb ({ ok, vendors_id, ... } | { ok:false, reason }) rides through as data.
    // ⚠️ Lives HERE in the account group because lokali-account.js calls
    // api().account.openStorefront — it sat unreachable in `auth` from 07-10 to
    // 2026-08-13 (#114): the first real click of the /account card found it.
    openStorefront: function (businessName) {
      return SAPI().account.openStorefront(businessName).then(function (res) {
        var out = envelope(res);
        if (!out.error) { invalidateMe(); invalidateBilling(); }
        return out;
      });
    }
  };

  // Public vendor-card fields (SEC-002 list) for the my-reviews join.
  var VENDOR_CARD_COLS = 'id,business_name,business_tagline,business_description,' +
    'profile_photo,profile_focus_x,profile_focus_y,locations_id,categories_id,slug,is_founding_member,is_verified,is_spotlight,is_featured';

  var reviews = {
    forVendor: function (vendorId) {
      return SAPI().reviews.listByVendor(vendorId).then(function (res) {
        var out = envelope(res);
        if (out.error) return out;
        normalizeTs(out.data || []);
        return { data: { items: out.data || [] }, error: null, status: 200 };
      });
    },
    mine: function () {
      return ensureAppUser().then(function (uid) {
        if (uid == null) return fail('Not signed in', 401);
        return rawClient().then(function (c) {
          return c.from('reviews')
            .select('id,vendors_id,user_id,author_name,rating,is_recommended,is_verified_contact,' +
                    'comment,vendor_reply,vendor_reply_at,services_id,products_id,created_at,' +
                    'vendors(' + VENDOR_CARD_COLS + ')')
            .eq('user_id', uid)
            .order('created_at', { ascending: false });
        }).then(function (res) {
          var out = envelope(res);
          if (out.error) return out;
          var rows = out.data || [];
          for (var i = 0; i < rows.length; i++) {
            rows[i].vendor = rows[i].vendors || null; // Xano's join key was `vendor`
            delete rows[i].vendors;
          }
          normalizeTs(rows);
          return { data: rows, error: null, status: 200 };
        }, function (e) { return fail(errText(e)); }); // envelope contract: never reject
      });
    },
    awaiting: function () {
      return SAPI().reviews.awaiting().then(function (res) {
        var out = envelope(res);
        if (out.error) return out;
        var rows = Array.isArray(out.data) ? out.data : [];
        return { data: { items: rows }, error: null, status: 200 };
      });
    },
    create: function (payload) {
      payload = payload || {};
      return SAPI().reviews.create({
        vendorId: payload.vendors_id != null ? payload.vendors_id : payload.vendorId,
        isRecommended: payload.is_recommended !== false && payload.isRecommended !== false,
        comment: payload.comment || null,
        serviceId: payload.services_id != null ? payload.services_id : null,
        productId: payload.products_id != null ? payload.products_id : null
      }).then(function (res) {
        if (res && res.error) return envelope(res);
        var d = (res && res.data) || {};
        if (d.ok === false) return { data: d, error: d.reason || 'review_failed', status: 400 };
        return { data: d, error: null, status: 200 };
      });
    },
    update: function (reviewId, payload) {
      return SAPI().reviews.updateMine(reviewId, payload || {}).then(function (res) {
        var out = envelope(res);
        if (out.error) return out;
        return { data: { ok: true }, error: null, status: 200 };
      });
    },
    remove: function (reviewId) {
      return SAPI().reviews.removeMine(reviewId).then(envelope);
    },
    report: function (reviewId, reason) {
      // SEC-016: vendors_id + reported_user_id are derived server-side from the
      // review, so we no longer resolve/send the owner's vendor id here.
      return SAPI().reports.review(reviewId, reason).then(function (res) {
        var out = envelope(res);
        if (out.error) return out;
        return { data: { ok: true }, error: null, status: 200 };
      });
    },
    reply: function (reviewId, replyText) {
      return SAPI().reviews.reply(reviewId, replyText).then(function (res) {
        var out = envelope(res);
        if (out.error) return out;
        return { data: { ok: true }, error: null, status: 200 };
      });
    },
    reportVendor: function (vendorId, category, reason) {
      return SAPI().reports.vendor(vendorId, category, reason).then(function (res) {
        var out = envelope(res);
        if (out.error) return out;
        return { data: { ok: true }, error: null, status: 200 };
      });
    }
  };

  var data = {
    categories: function () {
      return SAPI().data.categories().then(function (res) {
        var out = envelope(res);
        if (!out.error) normalizeTs(out.data);
        return out;
      });
    },
    locations: function () {
      return SAPI().data.locations().then(function (res) {
        var out = envelope(res);
        if (!out.error) normalizeTs(out.data);
        return out;
      });
    }
  };

  // ── raw request() shim ─────────────────────────────────────────────────────
  // A few live scripts bypass the grouped API with LokaliAPI.request(base,
  // method, path, ...). Map every known live call; anything unmapped fails
  // LOUDLY so it surfaces during harness testing, not silently in production.
  function requestShim(base, method, path, body) {
    var p = String(path || '').replace(/^\//, '');
    var m = String(method || 'GET').toUpperCase();
    var match;

    if (base === 'favorites') {
      if (m === 'GET') {
        return waitForAuth().then(function () {
          return SAPI().favorites.list();
        }).then(function (res) {
          var out = envelope(res);
          if (out.error) return out;
          var rows = out.data || [];
          for (var i = 0; i < rows.length; i++) {
            rows[i].vendor = vendorAliases(rows[i].vendors || null); // Xano key
            delete rows[i].vendors;
          }
          normalizeTs(rows);
          return { data: rows, error: null, status: 200 };
        });
      }
      if (m === 'POST') return SAPI().favorites.add(body && body.vendors_id).then(envelope);
      if (m === 'DELETE') {
        match = p.match(/^favorites\/(\d+)/);
        return SAPI().favorites.remove(match ? Number(match[1]) : null).then(envelope);
      }
    }

    if (base === 'vendors') {
      match = p.match(/^(?:vendor\/)?id\/(\d+)\/portfolio\/photos\/list$/);
      if (match) {
        return SAPI().photos.list('vendor', Number(match[1])).then(function (res) {
          var out = envelope(res);
          if (!out.error) {
            out.data = (out.data || []).filter(function (r) { return r.is_active !== false; });
            normalizeTs(out.data);
          }
          return out;
        });
      }
      match = p.match(/^vendor\/slug\/(.+)$/);
      if (match) return vendors.getBySlug(decodeURIComponent(match[1]));
      match = p.match(/^vendor\/id\/(\d+)$/);
      if (match) return vendors.getById(Number(match[1]));
      if (p.indexOf('vendors') === 0) {
        var qs = parseQs(p);
        return vendors.list({
          location_id: qs.location_id, category_id: qs.category_id,
          search_term: qs.search_term, page: qs.page, per_page: qs.per_page
        });
      }
    }

    if (base === 'services') {
      match = p.match(/^services\/(\d+)$/);
      if (match && m === 'GET') return services.getById(Number(match[1]));
      if (p.indexOf('services?') === 0 && m === 'GET') {
        return listByVendorPublic('services', parseQs(p).vendor_id, true);
      }
      // Item-page gallery (lokali-vendor-detail.js fetchPhotos). Unmapped since
      // the Supabase cutover — the page's silent single-image fallback hid it
      // until the first real multi-photo product (Paperloom, 2026-09-01).
      match = p.match(/^service\/id\/(\d+)\/photos\/list$/);
      if (match && m === 'GET') {
        return SAPI().photos.list('service', Number(match[1])).then(function (res) {
          var out = envelope(res);
          if (!out.error) {
            out.data = (out.data || []).filter(function (r) { return r.is_active !== false; });
            normalizeTs(out.data);
          }
          return out;
        });
      }
    }
    if (base === 'products') {
      match = p.match(/^products\/(\d+)$/);
      if (match && m === 'GET') return products.getById(Number(match[1]));
      if (p.indexOf('products?') === 0 && m === 'GET') {
        return listByVendorPublic('products', parseQs(p).vendor_id, false);
      }
      // Item-page gallery — same cutover gap as the services mapping above.
      match = p.match(/^product\/id\/(\d+)\/photos\/list$/);
      if (match && m === 'GET') {
        return SAPI().photos.list('product', Number(match[1])).then(function (res) {
          var out = envelope(res);
          if (!out.error) {
            out.data = (out.data || []).filter(function (r) { return r.is_active !== false; });
            normalizeTs(out.data);
          }
          return out;
        });
      }
    }
    if (base === 'reviews' && m === 'GET' && p.indexOf('reviews?') === 0) {
      return reviews.forVendor(parseQs(p).vendors_id);
    }
    if (base === 'auth' && m === 'GET') {
      if (p === 'me') return auth.me();
      if (p === 'account') return account.get();
    }

    try { console.warn('[lokali-adapter] unmapped request():', base, m, path); } catch (e) {}
    return Promise.resolve(fail('Endpoint not available on the Supabase backend: ' + base + ' ' + m + ' ' + p, 0));
  }

  function parseQs(p) {
    var out = {};
    var qi = p.indexOf('?');
    if (qi < 0) return out;
    var pairs = p.slice(qi + 1).split('&');
    for (var i = 0; i < pairs.length; i++) {
      var kv = pairs[i].split('=');
      out[decodeURIComponent(kv[0])] = kv[1] != null ? decodeURIComponent(kv[1]) : '';
    }
    return out;
  }

  // Customer gamification (badges) — thin passthrough to the RPCs in
  // fn_gamification.sql. Status-only; nothing here affects ranking or billing.
  var gamification = {
    recordEngagement: function (vendorId) {
      // Fire-and-forget accrual — never block or break the listing page.
      try { SAPI().gamification.recordEngagement(vendorId).then(function () {}, function () {}); } catch (e) {}
    },
    badges: function () {
      return SAPI().gamification.badges().then(function (res) {
        if (res && res.error) return envelope(res);
        var d = (res && res.data) || {};
        if (d.ok === false) return { data: d, error: d.reason || 'badges_failed', status: 401 };
        return { data: d, error: null, status: 200 };
      });
    },
    reviewBadges: function (vendorId) {
      return SAPI().gamification.reviewBadges(vendorId).then(function (res) {
        if (res && res.error) return envelope(res);
        return { data: (res && res.data) || [], error: null, status: 200 };
      });
    }
  };

  // Marketing tools: the storefront's read of the current CTA/showcase entry.
  // The dashboard page (lokali-marketing.js) talks to LokaliSupabaseAPI
  // directly, availability-admin style — only the public read lives here.
  var marketing = {
    current: function (vendorId, weekOffset) {
      return SAPI().marketing.current(vendorId, weekOffset).then(function (res) {
        if (res && res.error) return envelope(res);
        return { data: (res && res.data) || {}, error: null, status: 200 };
      });
    }
  };

  var adapter = {
    request: requestShim,
    auth: auth,
    vendors: vendors,
    services: services,
    products: products,
    plans: plans,
    leads: leads,
    share: share,
    account: account,
    reviews: reviews,
    gamification: gamification,
    marketing: marketing,
    data: data,
    getToken: auth.getToken,
    setToken: auth.setToken,
    clearToken: auth.clearToken,
    __isSupabaseAdapter: true
  };

  if (typeof window !== 'undefined') {
    // Always exposed for the diff harness / manual testing.
    window.LokaliSupabaseAdapter = adapter;
    // The actual cutover flip — only when the backend flag says so.
    var activate = function () {
      if (window.LOKALI_BACKEND === 'supabase') window.LokaliAPI = adapter;
    };
    activate();
    // Re-assert after DOM ready in case a later-loading script clobbers it.
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', activate);
    }
    // Blind spot 1 (2026-10-10): one 'page' event per PUBLIC page load, so a visit
    // that reads the homepage or Start Here and never opens a storefront is still a
    // visit in the admin's shopper numbers. Same random ids and privacy rules as
    // trackVisit's other kinds; the server only accepts the page CLASS below, never a
    // path. Signed-in areas (dashboard, account, checkout) send nothing. Before
    // patch_blind_spots.sql is applied the server drops the kind silently.
    try {
      var _pp = String(location.pathname || '').replace(/\/+$/, '') || '/';
      if (!/^\/(vendor-dashboard|account|login|sign-up|checkout|paypal-checkout|order-confirmation|rsvp)(\/|$)/.test(_pp)) {
        var _cls = _pp === '/' ? 'home'
          : /^\/the-market(\/|$)/.test(_pp) ? 'market'
          : /^\/about(\/|$)/.test(_pp) ? 'about'
          : /^\/pricing(\/|$)/.test(_pp) ? 'pricing'
          : /^\/start(\/|$)/.test(_pp) ? 'start'
          : /^\/vendor-resources(\/|$)/.test(_pp) ? 'guides'
          : /^\/(features|for-customers|for-vendors|founding-vendors)(\/|$)/.test(_pp) ? 'features'
          : /^\/contact-us(\/|$)/.test(_pp) ? 'contact'
          : /^\/(this-week|this-weekend)(\/|$)/.test(_pp) ? 'week'
          : /^\/(service|product-detail|product|sku)(\/|$)/.test(_pp) ? 'item'
          : /^\/(privacy|terms|search|categories|category|locations|401|404)(\/|$)/.test(_pp) ? 'other'
          : 'storefront';
        var _firePage = function () { try { trackVisit('page', { source: _cls }); } catch (e) {} };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', _firePage); else _firePage();
      }
    } catch (e) {}
  }
})();
