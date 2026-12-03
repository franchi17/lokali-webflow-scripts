/*
  Lokali — Auth-aware header nav (anti-flash), role-aware avatar menu.

  Signed out: the native Webflow "Login" link is left untouched.
  Signed in:  the "Login" link is replaced with an avatar + name that opens a
  dropdown menu. Items depend on role (one identity, both capabilities):
    - vendor   → My Dashboard, My Account, Sign out
    - customer → My Account, Sign out
  On the mobile panel (#lok-mnav-panel) the same items render as a stacked list.

  Role/name come from window.LokaliAuth (Supabase). A retired pre-cutover mode
  read GET {AUTH_BASE}/account with the localStorage['LOKALI_AUTH_TOKEN'] token;
  that backend is gone (XANO-DECOMM 2026-07-24). The last result is cached in
  localStorage['LOKALI_ACCT_CACHE'] so the menu paints instantly on the next
  page, before the network call returns.

  ANTI-FLASH: load in the <head> (Scripts API "header"). For users we already
  know are signed in, it synchronously hides the static "Login" link until the
  avatar replaces it, so "Login" never flashes. A failsafe timeout always
  reveals everything so a swap that never happens can't leave a link hidden.

  Self-contained, idempotent. Pairs with lokali-mobile-nav.js.
*/
(function () {
  'use strict';

  // Vendor referral landing (?ref= — patch_vendor_gamification.sql): stash the
  // code for 30 days; the referred vendor's first dashboard load claims it
  // server-side (claim_referral RPC validates everything — self-referral,
  // one-referrer-max, 30-day window — so this is just a dumb hand-off).
  // Header script = every page, so the link can point anywhere (/pricing).
  try {
    var _refCode = new URLSearchParams(window.location.search).get('ref');
    if (_refCode && /^[a-z0-9-]{4,32}$/i.test(_refCode)) {
      localStorage.setItem('lokali_vendor_ref', JSON.stringify({
        code: _refCode, exp: Date.now() + 30 * 24 * 60 * 60 * 1000
      }));
    }
  } catch (e) {}

  // First-touch acquisition capture (#156): on a visitor's FIRST-ever pageview,
  // stash where they came from; signup later attaches it (lokali-auth.js) and
  // the server sanitizes it again (sanitize_signup_source). WRITE-ONCE — a
  // later visit never overwrites the original touch. Head script = runs before
  // any URL cleanup, so referrer + params are still intact.
  // ⚠️ SEC-046: NEVER store the raw query string — allowlisted params only, so
  // token_hash/code can never land in storage.
  try {
    var _ftRaw = localStorage.getItem('lokali_first_touch');
    var _ftOld = _ftRaw ? JSON.parse(_ftRaw) : null;
    if (!_ftOld || !_ftOld.exp || _ftOld.exp < Date.now()) {
      var _ftQ = new URLSearchParams(window.location.search);
      var _ftParams = {};
      ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
       'ref', 'via', 'gclid'].forEach(function (k) {
        var v = (_ftQ.get(k) || '').trim().slice(0, 100);
        if (v) _ftParams[k] = v;
      });
      var _ft = {
        v: 1, ts: Date.now(), exp: Date.now() + 90 * 24 * 60 * 60 * 1000,
        landing: (window.location.pathname || '/').slice(0, 200),
        referrer: (document.referrer || '').slice(0, 300)
      };
      if (Object.keys(_ftParams).length) _ft.params = _ftParams;
      localStorage.setItem('lokali_first_touch', JSON.stringify(_ft));
    }
  } catch (e) {}

  // Vendor signup intent (#57 QA find): since the role default flipped to
  // CUSTOMER (2026-07-01), any signup missing a stashed intent mints a
  // customer — but only pricing CTAs were stashing 'vendor'. Delegate here
  // (header script = every page): a click on ANY control whose text reads
  // like a vendor signup stashes the intent the auth sync reads. Non-link
  // controls (e.g. the homepage "Join as a Vendor" div) also get routed.
  document.addEventListener('click', function (e) {
    var el = (e.composedPath && e.composedPath()[0]) || e.target;
    if (!el || el.nodeType !== 1 || !el.closest) return;
    var hit = null, node = el;
    for (var i = 0; node && node !== document.body && i < 6; i++, node = node.parentElement) {
      var t = (node.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (t.length < 40 && (/^open (a|your|my) storefront$/.test(t) || t === 'sell on lokali' || t === 'become a vendor' || t === 'sign up to be a vendor' || t === 'join as a vendor' || t.indexOf('list your business') === 0)) { hit = node; break; }
    }
    if (!hit) return;
    // Timestamped since #101: lokali-auth.js treats an intent older than ~15
    // min as expired, so a stale stash can't silently pre-answer the /sign-up
    // role chooser later in the session.
    try { sessionStorage.setItem('lokali_signup_intent', 'vendor:' + Date.now()); } catch (err) {}
    // #66: a signed-in person already HAS an account — "Become a Vendor" must not
    // send them to /sign-up, which bounces an authenticated user to the homepage
    // (dead end). Route them to the account hub's "Open your storefront" card
    // instead. (Vendors already have this CTA hidden; a customer opens a
    // storefront and is promoted server-side.)
    if (token()) {
      e.preventDefault();
      var c = getCache();
      // Admin can't open a storefront (#103b) — never route it to the (absent)
      // storefront card; send it to its account home. Vendors -> dashboard;
      // customers -> the account hub's "Open your storefront" card.
      if (c && c.is_admin) window.location.href = ACCOUNT_URL;
      else window.location.href = (c && c.role === 'vendor') ? DASH_URL : (ACCOUNT_URL + '#storefront');
      return;
    }
    // Signed OUT: real links (header "Become a Vendor" -> /sign-up) proceed
    // normally with the intent stashed; non-link controls get routed manually.
    var a = hit.closest('a[href]');
    var href = a ? (a.getAttribute('href') || '') : '';
    if (!a || href === '#' || href === '') {
      e.preventDefault();
      window.location.href = '/sign-up';
    }
  }, true);

  var TOKEN_KEY = 'LOKALI_AUTH_TOKEN';
  var CACHE_KEY = 'LOKALI_ACCT_CACHE';
  var DASH_URL    = '/vendor-dashboard/dashboard';
  var ACCOUNT_URL = '/account';
  var LOGIN_URL   = '/login';
  var SCOPES   = '.header-wrapper, #lok-mnav-panel';
  var HIDE_CSS = '.header-wrapper a[href$="/login"], #lok-mnav-panel a[href$="/login"]';

  // Supabase-backend mode (live since the 2026-07-07 cutover): supabase-js
  // owns the session. "Signed in" at parse time = the acct cache that
  // lokali-auth.js writes after each auth-sync (same instant-paint behavior
  // the legacy token gave us; the cache was already the paint source).
  var SUPA_MODE = (typeof window !== 'undefined' && window.LOKALI_BACKEND === 'supabase');

  function token() {
    if (SUPA_MODE) return getCache() ? 'supabase' : null;
    try { var t = localStorage.getItem(TOKEN_KEY); return (t && t.length > 20) ? t : null; }
    catch (e) { return null; }
  }
  function getCache() { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (e) { return null; } }
  // Merge-write: /account rides extra keys on this cache (#79 avatar) — this
  // writer owns only role/first_name/last_name/business_name, so a replace
  // would wipe the rest.
  function setCache(o) {
    try {
      var ex = getCache() || {};
      for (var k in o) { if (Object.prototype.hasOwnProperty.call(o, k)) ex[k] = o[k]; }
      localStorage.setItem(CACHE_KEY, JSON.stringify(ex));
    } catch (e) {}
  }
  function clearAll() { try { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(CACHE_KEY); } catch (e) {} }

  if (!token()) {
    // Signed out at parse time: leave the native "Login" link alone, but build the
    // signed-in header after an in-page (overlay) sign-in, as heart-nav already does.
    window.addEventListener('lokali:authed', function () { if (token()) boot(); });
    return;
  }
  boot();
  function boot() {
  if (window.__lokAuthNavBooted) return;
  window.__lokAuthNavBooted = true;

  var acct = getCache();   // {role, first_name, last_name} or null
  var revealed = false;

  // ── anti-flash hide rule ───────────────────────────────────────────────
  var hideStyle = null;
  function injectHide() {
    if (hideStyle) return;
    var el = document.createElement('style');
    el.id = 'lok-auth-hide';
    el.textContent = HIDE_CSS + '{visibility:hidden!important;}';
    (document.head || document.documentElement).appendChild(el);
    hideStyle = el;
  }
  function removeHide() {
    if (hideStyle && hideStyle.parentNode) hideStyle.parentNode.removeChild(hideStyle);
    hideStyle = null;
  }

  function injectCSS() {
    if (document.getElementById('lok-acct-styles')) return;
    var s = document.createElement('style');
    s.id = 'lok-acct-styles';
    s.textContent = [
      ".lok-acct{position:relative;display:inline-flex;align-items:center;font-family:'Plus Jakarta Sans',-apple-system,sans-serif;}",
      ".lok-acct-trigger{display:inline-flex;align-items:center;gap:8px;cursor:pointer;background:none;border:none;padding:4px 8px 4px 4px;border-radius:100px;font-family:inherit;transition:background .12s;}",
      ".lok-acct-trigger:hover{background:rgba(96,2,238,.06);}",
      ".lok-acct-av{width:30px;height:30px;border-radius:50%;background:#F0E6FF;color:#6002EE;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;flex-shrink:0;text-transform:uppercase;}",
      ".lok-acct-name{font-size:13px;font-weight:500;color:#1A1829;white-space:nowrap;}",
      ".lok-acct-caret{width:14px;height:14px;flex-shrink:0;color:#8E8BA6;transition:transform .15s;}",
      ".lok-acct.open .lok-acct-caret{transform:rotate(180deg);}",
      // ≤640px (Francesca 2026-07-31: header squished on phones): avatar-only —
      // the name is the space hog; the caret stays as the tap affordance, and a
      // soft violet ring makes the circle read as a control, not decoration.
      "@media (max-width:640px){",
      ".lok-acct-name{display:none;}",
      ".lok-acct-trigger{gap:4px;padding:3px 5px 3px 3px;}",
      ".lok-acct-av{box-shadow:0 0 0 1.5px #E5D4FD;}",
      "}",
      ".lok-acct-menu{position:absolute;top:calc(100% + 8px);right:0;min-width:190px;background:#fff;border:.5px solid #EEEDF6;border-radius:12px;box-shadow:0 12px 32px rgba(26,24,41,.14);padding:6px;display:none;z-index:1000;}",
      ".lok-acct.open .lok-acct-menu{display:block;}",
      ".lok-acct-menu a,.lok-acct-menu button{display:block;width:100%;text-align:left;padding:9px 12px;border-radius:8px;font-family:inherit;font-size:13px;font-weight:500;color:#1A1829;background:none;border:none;cursor:pointer;text-decoration:none;box-sizing:border-box;}",
      ".lok-acct-menu a:hover,.lok-acct-menu button:hover{background:#F7F6FC;color:#6002EE;}",
      ".lok-acct-sep{height:.5px;background:#EEEDF6;margin:6px 4px;}",
      ".lok-acct-menu .lok-acct-signout{color:#8E8BA6;}",
      // #66 Phase 2 — identity switcher rows.
      ".lok-acct-menu{min-width:210px;}",
      ".lok-acct-cap{font-size:10px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:#B3B1C6;padding:6px 12px 3px;}",
      ".lok-acct-menu a.lok-idsw{display:flex;align-items:center;gap:10px;padding:8px 10px;}",
      ".lok-acct-menu a.lok-idsw:hover{background:#F7F6FC;}",
      ".lok-idsw-ic{width:30px;height:30px;border-radius:8px;background:#F0E6FF;color:#6002EE;display:flex;align-items:center;justify-content:center;flex-shrink:0;}",
      ".lok-idsw-ic svg{width:16px;height:16px;}",
      ".lok-idsw-txt{display:flex;flex-direction:column;min-width:0;line-height:1.25;}",
      ".lok-idsw-name{font-size:13px;font-weight:600;color:#1A1829;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:150px;}",
      ".lok-idsw-sub{font-size:11px;font-weight:500;color:#8E8BA6;}",
      ".lok-idsw.is-current .lok-idsw-ic{background:#6002EE;color:#fff;}",
      // Both switcher names stay ink in every state (the current row is signalled
      // by the icon tile + the green dot, not by recolouring the name) — so the
      // shopping name always matches the storefront name above it.
      // Shopping row = orange cart on a soft-orange tile (shopper colour code),
      // held the SAME in the current state (no violet/solid takeover).
      ".lok-idsw--shop .lok-idsw-ic{background:#FFF2DF;color:#FF8D00;}",
      ".lok-idsw--shop.is-current .lok-idsw-ic{background:#FFF2DF;color:#FF8D00;}",
      ".lok-idsw-dot{margin-left:auto;width:7px;height:7px;border-radius:50%;background:#2BB673;flex-shrink:0;}",
      // #215 linked storefronts: same row, a button instead of a link.
      ".lok-acct-menu button.lok-idsw{display:flex;align-items:center;gap:10px;padding:8px 10px;width:100%;text-align:left;background:none;border:none;cursor:pointer;font-family:inherit;}",
      ".lok-acct-menu button.lok-idsw[disabled]{opacity:.6;cursor:default;}",
      // #215b: storefront logos in the switcher + the brand-pink "unread" dot
      // (#EE0290, the site's hot pink, F 2026-10-12 'brighter'; 4.2:1 on white) on a business's logo and by the name.
      ".lok-idsw-ic{position:relative;}",
      ".lok-idsw-ic.has-logo{background:#fff;box-shadow:inset 0 0 0 1px #EEEDF6;}",
      ".lok-idsw-ic.has-logo img{width:100%;height:100%;object-fit:cover;border-radius:8px;display:block;}",
      ".lok-idsw.is-current .lok-idsw-ic.has-logo{background:#fff;box-shadow:0 0 0 2px #6002EE;}",
      ".lok-idsw-pdot{position:absolute;top:-3px;right:-3px;width:10px;height:10px;border-radius:50%;background:#EE0290;box-shadow:0 0 0 2px #fff;}",
      ".lok-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;}",
      ".lok-acct-trigger{position:relative;}",
      ".lok-acct-pdot{width:8px;height:8px;border-radius:50%;background:#EE0290;flex-shrink:0;box-shadow:0 0 0 2px #fff;}",
      "@media (max-width:640px){.lok-acct-pdot{position:absolute;top:1px;left:25px;}}",
      // #98 house rule: ≥44px tap targets on mobile — chip trigger + menu rows.
      "@media (max-width:991px){.lok-acct-trigger{min-height:44px;}.lok-acct-menu a,.lok-acct-menu button{min-height:44px;display:flex;align-items:center;}}"
      // (No #lok-mnav-panel switcher rules: the menu is header-chip only now —
      // render() skips the hamburger panel, which just gets its Login hidden.)
    ].join('');
    (document.head || document.documentElement).appendChild(s);
  }

  // ── helpers ────────────────────────────────────────────────────────────
  function pathOf(href) {
    try { return new URL(href, window.location.origin).pathname.replace(/\/+$/, ''); }
    catch (e) { return (href || '').replace(/[?#].*$/, '').replace(/\/+$/, ''); }
  }
  function isLoginLink(a) {
    if (pathOf(a.getAttribute('href') || '') === LOGIN_URL) return true;
    var txt = (a.textContent || '').trim().toLowerCase();
    return txt === 'login' || txt === 'log in' || txt === 'sign in';
  }
  function initialsOf(a) {
    var f = (a && a.first_name || '').trim(), l = (a && a.last_name || '').trim();
    var s = ((f[0] || '') + (l[0] || '')).trim();
    return s || (f[0] || '');
  }
  function caretSVG() {
    return '<svg class="lok-acct-caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // #66 Phase 2 — identity-switcher icons (storefront vs. person).
  var IC_STORE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v10a1 1 0 001 1h14a1 1 0 001-1V9"/><path d="M3 9a2.5 2.5 0 005 0 2.5 2.5 0 005 0 2.5 2.5 0 005 0 2.5 2.5 0 003 0"/><path d="M9 20v-6h6v6"/></svg>';
  // Shopping = outline cart-shopping (regular style, matching the outline
  // storefront glyph above). Coloured orange via .lok-idsw--shop — orange =
  // shopper, purple = storefront. (Font Awesome isn't loaded site-wide, so we
  // inline an equivalent stroke cart rather than an <i class="fa-...">.)
  var IC_SHOP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>';

  // #215b: a storefront's logo in place of the generic glyph (http(s) URLs only;
  // the Supabase render endpoint serves a small copy when lokali-supabase-client
  // has loaded), and the pink unread dot on it.
  function logoUrl(u) {
    u = typeof u === 'string' ? u.trim() : '';
    if (!/^https?:\/\//i.test(u) || /[\s"'<>`\\]/.test(u)) return '';
    try { if (window.LokaliImg && window.LokaliImg.thumb) return window.LokaliImg.thumb(u, 96); } catch (e) {}
    return u;
  }
  function storeIc(photo, unread) {
    var u = logoUrl(photo);
    var dot = unread > 0 ? '<span class="lok-idsw-pdot" aria-hidden="true"></span>' : '';
    return { cls: u ? ' has-logo' : '', html: (u ? '<img src="' + esc(u) + '" alt="" loading="lazy">' : IC_STORE) + dot };
  }
  function unreadText(n) { return n > 0 ? '<span class="lok-sr">, ' + n + (n === 1 ? ' new notification' : ' new notifications') + '</span>' : ''; }

  function idRow(href, icon, name, sub, current, shop, icCls, unread) {
    return '<a href="' + href + '" role="menuitem" class="lok-idsw' + (shop ? ' lok-idsw--shop' : '') + (current ? ' is-current' : '') + '">' +
      '<span class="lok-idsw-ic' + (icCls || '') + '">' + icon + '</span>' +
      '<span class="lok-idsw-txt"><span class="lok-idsw-name">' + esc(name) + '</span>' +
      '<span class="lok-idsw-sub">' + esc(sub) + '</span>' + unreadText(unread || 0) + '</span>' +
      (current ? '<span class="lok-idsw-dot" title="You’re here"></span>' : '') +
    '</a>';
  }

  function menuItemsHTML(a) {
    var role = a && a.role;
    var html = '';
    // #66 Phase 2 — a person who owns a storefront gets an identity switcher, not
    // two look-alike links: their Storefront (the business) ↔ their Shopping space
    // (saves/reviews/account). One login, one session — pure navigation. People
    // without a storefront just see "My Account" (nothing to switch between).
    if (role === 'vendor') {
      var path = (window.location.pathname || '').replace(/\/+$/, '');
      var inStore = path.indexOf('/vendor-dashboard') === 0;
      var store = (a && a.business_name || '').trim() || 'My storefront';
      var person = (a && a.first_name || '').trim();
      html += '<div class="lok-acct-cap">Switch to</div>';
      // #215: the person's OTHER storefronts (linked logins) follow their current
      // one. One click swaps the session; no password, no sign-out. Painted from
      // the acct cache so the list is there on the first frame; refreshLinked()
      // keeps it (and the unread counts) current.
      var linked = (a && a.linked) || [], un = (a && a.linked_unread) || {}, cur = null;
      for (var ci = 0; ci < linked.length; ci++) if (linked[ci] && linked[ci].current) cur = linked[ci];
      var curUnread = cur ? (Number(un[cur.vendors_id]) || 0) : 0;
      var sic = storeIc((a && a.store_photo) || (cur && cur.profile_photo) || '', curUnread);
      html += idRow(DASH_URL, sic.html, store, 'Storefront', inStore, false, sic.cls, curUnread);
      for (var li = 0; li < linked.length; li++) {
        var L = linked[li];
        if (!L || L.current || !L.vendors_id) continue;
        var n = Number(un[L.vendors_id]) || 0, lic = storeIc(L.profile_photo, n);
        html += '<button type="button" role="menuitem" class="lok-idsw" data-lok-switch="' + Number(L.vendors_id) + '">' +
          '<span class="lok-idsw-ic' + lic.cls + '">' + lic.html + '</span>' +
          '<span class="lok-idsw-txt"><span class="lok-idsw-name">' + esc(L.business_name || 'Storefront') + '</span>' +
          '<span class="lok-idsw-sub">Storefront</span>' + unreadText(n) + '</span></button>';
      }
      // #253: with a linked PERSONAL login, the shopping row switches into it (its own
      // email, its own saves and reviews) instead of the shopping side of this login.
      var pl = a && a.plink;
      if (pl && pl.side === 'business') {
        html += '<button type="button" role="menuitem" class="lok-idsw lok-idsw--shop" data-lok-pswitch="1">' +
          '<span class="lok-idsw-ic">' + IC_SHOP + '</span>' +
          '<span class="lok-idsw-txt"><span class="lok-idsw-name">' + esc(pl.personal_first_name || person || 'Shopping') + '</span>' +
          '<span class="lok-idsw-sub">Shopping, personal login</span></span></button>';
      }
      // F 2026-12-03: no automatic shopping side for a storefront login. Without a
      // linked personal login there is no Shopping row at all.
    } else if (a && a.plink && a.plink.side === 'personal') {
      // #253: the personal (shopping) login of a storefront owner: same switcher, other way round.
      var pp = a.plink, me = (a.first_name || '').trim();
      html += '<div class="lok-acct-cap">Switch to</div>';
      var pic = storeIc(pp.profile_photo || '', 0);
      html += '<button type="button" role="menuitem" class="lok-idsw" data-lok-pswitch="1">' +
        '<span class="lok-idsw-ic' + pic.cls + '">' + pic.html + '</span>' +
        '<span class="lok-idsw-txt"><span class="lok-idsw-name">' + esc(pp.business_name || 'My storefront') + '</span>' +
        '<span class="lok-idsw-sub">Storefront</span></span></button>';
      html += idRow(ACCOUNT_URL, IC_SHOP, me || 'Shopping', 'Shopping, personal login', true, true);
    } else {
      html += '<a href="' + ACCOUNT_URL + '" role="menuitem">My Account</a>';
    }
    html += '<div class="lok-acct-sep"></div>';
    html += '<button type="button" class="lok-acct-signout" role="menuitem">Sign out</button>';
    return html;
  }

  // Hide the header "Become a Vendor" CTA once we know the user is already a
  // vendor (it's redundant for them). Customers still see it. Scoped to the
  // header + mobile nav only — footer "For Vendors" links are left alone.
  // Hide the "Open your storefront" / "Become a vendor" CTAs for accounts that
  // shouldn't act on them: existing vendors (already have one) and the admin
  // account (#103b — admin_open_storefront refuses it, so the button was a
  // dead end).
  function hideBecomeVendorForVendor() {
    if (!acct || (acct.role !== 'vendor' && !acct.is_admin)) return;
    var scopes = document.querySelectorAll(SCOPES);
    for (var s = 0; s < scopes.length; s++) {
      var links = scopes[s].querySelectorAll('a');
      for (var i = 0; i < links.length; i++) {
        var a = links[i];
        var href = pathOf(a.getAttribute('href') || '');
        var txt = (a.textContent || '').trim().toLowerCase();
        if (href === '/sign-up' || txt === 'become a vendor' || /^open (a|your|my) storefront$/.test(txt)) {
          a.style.setProperty('display', 'none', 'important');
          a.setAttribute('data-lok-bv-hidden', '1');
        }
      }
    }
  }

  // 2026-11-19 (F, after the Shop as yourself test): a signed-in SHOPPER still saw the
  // header "Sign up" button, and /sign-up bounces an authenticated user to the homepage
  // (dead end, #66). Shoppers have a dashboard (/account: Home, Following, Reviews,
  // Badges, Settings), so for them the same button read "My dashboard" and went there.
  // 2026-11-20 (F): "My dashboard" next to the name menu's "My Account" was confusing
  // (two buttons, same place). Now a signed-in shopper sees NO button, same as vendors
  // and the admin; the name menu's "My Account" is the one way in. Seller-page CTAs
  // that read "Open your storefront" are untouched; only the plain "Sign up" button hides.
  function relabelSignupForShopper() {
    if (!acct || acct.role === 'vendor' || acct.is_admin) return;
    var scopes = document.querySelectorAll(SCOPES);
    for (var s = 0; s < scopes.length; s++) {
      var links = scopes[s].querySelectorAll('a');
      for (var i = 0; i < links.length; i++) {
        var a = links[i];
        if (a.getAttribute('data-lok-dash') === '1') continue;
        var href = pathOf(a.getAttribute('href') || '');
        var txt = (a.textContent || '').trim().toLowerCase();
        if (href === '/sign-up' && (txt === 'sign up' || txt === 'become a vendor')) {
          a.style.setProperty('display', 'none', 'important');
          a.setAttribute('data-lok-dash', '1');
        }
      }
    }
  }

  function buildAcctEl() {
    var wrap = document.createElement('div');
    wrap.className = 'lok-acct';
    wrap.setAttribute('data-lok-acct', '1');
    wrap.innerHTML =
      '<button type="button" class="lok-acct-trigger" aria-haspopup="true" aria-expanded="false">' +
        '<span class="lok-acct-av"></span><span class="lok-acct-name"></span>' + caretSVG() +
      '</button>' +
      '<div class="lok-acct-menu" role="menu"></div>';
    var trigger = wrap.querySelector('.lok-acct-trigger');
    trigger.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var open = wrap.classList.toggle('open');
      trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    wrap.addEventListener('click', function (e) {
      var so = e.target.closest && e.target.closest('.lok-acct-signout');
      if (so) { e.preventDefault(); signOut(); return; }
      var sw = e.target.closest && e.target.closest('[data-lok-switch]');
      if (sw) { e.preventDefault(); e.stopPropagation(); switchStorefront(sw); return; }
      var ps = e.target.closest && e.target.closest('[data-lok-pswitch]');
      if (ps) { e.preventDefault(); e.stopPropagation(); switchPersonal(ps); }
    });
    return wrap;
  }

  // #79: paint the chosen preset avatar (picked in the account hub; id rides
  // the acct cache, art map published by lokali-account.js as
  // window.LOKALI_AVATAR_PRESETS). Falls back to initials when unset/unknown;
  // one late retry covers account.js parsing after this script's first render.
  function paintAvatar(av, a) {
    var map = window.LOKALI_AVATAR_PRESETS;
    var p = a && a.avatar && map && map[a.avatar];
    if (!p) {
      av.textContent = initialsOf(a);
      av.style.background = '';
      if (a && a.avatar && !map && !av.__lokAvRetry) {
        av.__lokAvRetry = true;
        setTimeout(function () { paintAvatar(av, a); }, 800);
      }
      return;
    }
    av.textContent = '';
    av.style.background = p.bg;
    var ic = document.createElement('span');
    ic.style.cssText = 'display:inline-block;width:16px;height:16px;background:' + p.tint + ';' +
      '-webkit-mask:url("' + p.url + '") center / contain no-repeat;mask:url("' + p.url + '") center / contain no-repeat;';
    av.appendChild(ic);
  }

  function fillAcctEl(wrap, a) {
    var av = wrap.querySelector('.lok-acct-av');
    var nm = wrap.querySelector('.lok-acct-name');
    var menu = wrap.querySelector('.lok-acct-menu');
    if (av) paintAvatar(av, a);
    if (nm) {
      var first = (a && a.first_name || '').trim();
      nm.textContent = first;
      nm.style.display = first ? '' : 'none';
    }
    if (menu) menu.innerHTML = menuItemsHTML(a);
    // #215b: pink dot by the name when ANOTHER linked storefront has unread
    // notifications (this storefront's own are already on the bell).
    var trig = wrap.querySelector('.lok-acct-trigger');
    if (trig) {
      var others = 0, L2 = (a && a.linked) || [], un2 = (a && a.linked_unread) || {};
      for (var oi = 0; oi < L2.length; oi++) if (L2[oi] && !L2[oi].current) others += Number(un2[L2[oi].vendors_id]) || 0;
      var pd = trig.querySelector('.lok-acct-pdot');
      if (others > 0 && !pd) {
        pd = document.createElement('span'); pd.className = 'lok-acct-pdot'; pd.setAttribute('aria-hidden', 'true');
        if (nm && nm.parentNode === trig) trig.insertBefore(pd, nm.nextSibling); else trig.appendChild(pd);
      } else if (others <= 0 && pd) pd.parentNode.removeChild(pd);
      trig.setAttribute('aria-label', 'Account menu' + (others > 0 ? ', new notifications in another storefront' : ''));
    }
  }

  // #215: swap this browser to a linked storefront's login, then land on its
  // dashboard (or reload the same dashboard page when already inside one).
  function switchStorefront(btn) {
    var id = Number(btn.getAttribute('data-lok-switch'));
    var API = window.LokaliSupabaseAPI, SF = API && API.storefronts;
    var sub = btn.querySelector('.lok-idsw-sub');
    if (!SF || !SF.switchTo || !id) { if (sub) sub.textContent = 'Not available right now'; return; }
    btn.disabled = true; if (sub) sub.textContent = 'Switching\u2026';
    SF.switchTo(id).then(function (res) {
      if (res && res.error) { btn.disabled = false; if (sub) sub.textContent = 'Could not switch. Try again.'; return; }
      var path = (window.location.pathname || '').replace(/\/+$/, '');
      window.location.href = path.indexOf('/vendor-dashboard') === 0 ? path : DASH_URL;
    }).catch(function () { btn.disabled = false; if (sub) sub.textContent = 'Could not switch. Try again.'; });
  }
  // #253: hop between a storefront login and its linked personal (shopping) login.
  // The route re-checks the link; the browser lands on /account (personal side) or
  // the dashboard (storefront side) as the other login.
  function switchPersonal(btn) {
    var PL = window.LokaliSupabaseAPI && window.LokaliSupabaseAPI.personalLink;
    var sub = btn.querySelector('.lok-idsw-sub');
    if (!PL || !PL.switchTo) { if (sub) sub.textContent = 'Not available right now'; return; }
    btn.disabled = true; if (sub) sub.textContent = 'Switching\u2026';
    PL.switchTo().then(function (res) {
      if (res && res.error) { btn.disabled = false; if (sub) sub.textContent = 'Could not switch. Try again.'; return; }
      window.location.href = res.data.landing;
    }).catch(function () { btn.disabled = false; if (sub) sub.textContent = 'Could not switch. Try again.'; });
  }
  // Keep acct.plink current (a link or disconnect made elsewhere). Storefront
  // logins check every page, like refreshLinked; shopper logins once per tab
  // session (most are never linked; the confirm flow updates the cache itself).
  function refreshPersonal(tries) {
    if (!acct || !acct.role) return;
    var PL = window.LokaliSupabaseAPI && window.LokaliSupabaseAPI.personalLink;
    if (!PL || !PL.mine) { if ((tries || 0) < 40) setTimeout(function () { refreshPersonal((tries || 0) + 1); }, 250); return; }
    if (acct.role !== 'vendor' && !acct.plink) {
      try { if (sessionStorage.getItem('lok_plink_checked')) return; sessionStorage.setItem('lok_plink_checked', '1'); } catch (e) {}
    }
    PL.mine().then(function (res) {
      if (!res || res.error || !res.data) return;
      var d = res.data;
      var next = d.linked === true ? { side: d.side, business_name: d.business_name || '', personal_first_name: d.personal_first_name || '',
        personal_email_masked: d.personal_email_masked || '', vendors_id: d.vendors_id || null, slug: d.slug || '', profile_photo: d.profile_photo || '' } : null;
      if (JSON.stringify(next) === JSON.stringify(acct.plink || null)) return;
      acct.plink = next; setCache({ plink: next }); refreshExisting();
    }).catch(function () {});
  }
  // Keep the linked list fresh (a link or disconnect made on another device).
  // The RPC returns [] for everyone not linked, so this costs one small call.
  function refreshLinked(tries) {
    if (!acct || acct.role !== 'vendor') return;
    var API = window.LokaliSupabaseAPI, SF = API && API.storefronts;
    if (!SF || !SF.linked) { if ((tries || 0) < 40) setTimeout(function () { refreshLinked((tries || 0) + 1); }, 250); return; }
    SF.linked().then(function (res) {
      if (res.error) return;
      var list = (res.data || []).map(function (x) { return { vendors_id: x.vendors_id, business_name: x.business_name, slug: x.slug, profile_photo: x.profile_photo || '', current: x.current === true }; });
      var before = JSON.stringify([acct.linked || [], acct.linked_unread || {}]);
      acct.linked = list;
      for (var i = 0; i < list.length; i++) if (list[i].current && list[i].profile_photo) acct.store_photo = list[i].profile_photo;
      var done = function (m) {
        acct.linked_unread = m || {}; setCache(acct);
        if (JSON.stringify([acct.linked, acct.linked_unread]) !== before) refreshExisting();
      };
      if (list.length > 1 && SF.unread) SF.unread().then(function (r) { done(r && r.data); }).catch(function () { done({}); });
      else done({});
    }).catch(function () {});
  }

  function signOut() {
    clearAll();
    function go() { window.location.href = LOGIN_URL; }
    try {
      if (window.LokaliAuth && typeof window.LokaliAuth.signOut === 'function') {
        window.LokaliAuth.signOut().then(go).catch(go);
        return;
      }
    } catch (e) {}
    go();
  }

  // Replace the "Login" link inside each scope with the account menu (once),
  // or refresh the existing menu's contents. Idempotent.
  // Insert the account menu once per scope (where a Login link exists). Must NOT
  // mutate when the menu already exists, or the MutationObserver that calls this
  // would re-fire on its own writes and loop. Refilling is done by refreshExisting().
  function render() {
    var scopes = document.querySelectorAll(SCOPES);
    for (var s = 0; s < scopes.length; s++) {
      var scope = scopes[s];
      if (scope.querySelector('.lok-acct[data-lok-acct="1"]')) continue; // already inserted
      var links = scope.querySelectorAll('a'), login = null;
      for (var i = 0; i < links.length; i++) { if (isLoginLink(links[i])) { login = links[i]; break; } }
      if (!login) continue;
      login.style.display = 'none';
      login.setAttribute('data-lok-auth-hidden', '1');
      // The hamburger panel only loses its Login link — no switcher there.
      // The header chip (always visible, mobile included) already carries the
      // identity switcher; duplicating it in the panel showed it twice
      // (Francesca, 2026-07-13).
      if (scope.id === 'lok-mnav-panel') continue;
      var el = buildAcctEl();
      fillAcctEl(el, acct); // el is detached here → no observer churn
      login.parentNode.insertBefore(el, login);
    }
    hideBecomeVendorForVendor();
    relabelSignupForShopper();
  }

  // Refill already-inserted menus with the current acct (initials/name/items).
  function refreshExisting() {
    var els = document.querySelectorAll('.lok-acct[data-lok-acct="1"]');
    for (var i = 0; i < els.length; i++) fillAcctEl(els[i], acct);
  }

  // close the dropdown on outside click / Escape
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('.lok-acct')) return;
    var opens = document.querySelectorAll('.lok-acct.open');
    for (var i = 0; i < opens.length; i++) opens[i].classList.remove('open');
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var opens = document.querySelectorAll('.lok-acct.open');
    for (var i = 0; i < opens.length; i++) opens[i].classList.remove('open');
  });

  function fetchAccount() {
    var t = token();
    if (!t) return Promise.resolve(null);
    if (SUPA_MODE) {
      // Refresh role/name from LokaliAuth once it boots (role comes from the
      // acct cache → get_my_role() RPC via lokali-auth.js). If auth is up with
      // NO session the cache is stale (signed out in another tab) — clear it
      // and reset once.
      return new Promise(function (resolve) {
        var tries = 0;
        (function poll() {
          var A = window.LokaliAuth;
          if (A) {
            A.ready.then(function () {
              if (A.isSignedIn()) {
                try { sessionStorage.removeItem('LOKALI_NAV_RESET'); } catch (e) {}
                var u = A.user() || {};
                var meta = u.user_metadata || {};
                var cached = getCache() || {};
                A.fetchRole().then(function (role) {
                  // Mutate the cached object (not a fresh one) so keys this
                  // writer doesn't own (#79 avatar) survive into acct/setCache.
                  cached.role = role || cached.role || null;
                  // Google identities carry given_name/family_name/full_name,
                  // not first_name — same fallback as the auth-sync route.
                  cached.first_name = meta.first_name || meta.given_name || (meta.full_name || meta.name || '').split(' ')[0] || cached.first_name || '';
                  cached.last_name = meta.last_name || meta.family_name || cached.last_name || '';
                  cached.business_name = cached.business_name || '';  // #66 P2 switcher label
                  resolve(cached);
                });
                return;
              }
              clearAll();
              try {
                if (!sessionStorage.getItem('LOKALI_NAV_RESET')) {
                  sessionStorage.setItem('LOKALI_NAV_RESET', '1');
                  window.location.reload();
                }
              } catch (e) {}
              resolve(null);
            });
            return;
          }
          if (++tries > 40) return resolve(getCache()); // LokaliAuth never booted — keep the cached paint
          setTimeout(poll, 250);
        })();
      });
    }
    // Non-Supabase mode with a legacy token: the Xano /account lookup is gone
    // (XANO-DECOMM 2026-07-24) — treat the stale token as signed-out.
    return Promise.resolve(null);
  }

  // ── boot ────────────────────────────────────────────────────────────────
  injectHide();
  injectCSS();

  var mo = null;
  if (window.MutationObserver) {
    mo = new MutationObserver(function () { render(); });
    mo.observe(document.documentElement, { childList: true, subtree: true });
  }
  function ready() { render(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
  else ready();

  // #66 Phase 2 — the switcher labels the storefront row with the business name.
  // The acct cache doesn't carry it (role/name only), so a vendor with no cached
  // business_name gets it once via vendors.me(), then it's cached for instant
  // paint next time. Best-effort; the row falls back to "My storefront" meanwhile.
  function ensureStoreName() {
    // #215b: the logo rides along (store_photo; '' = checked, none), fetched once.
    if (!acct || acct.role !== 'vendor' || ((acct.business_name || '').trim() && typeof acct.store_photo === 'string')) return;
    var A = window.LokaliAPI;
    if (!A || !A.vendors || !A.vendors.me) return;
    A.vendors.me().then(function (res) {
      var v = res && !res.error && res.data && (res.data.vendor || res.data);
      if (!v) return;
      var bn = v.business_name || v.name;
      if (bn) acct.business_name = String(bn);
      acct.store_photo = logoUrl(v.profile_photo) ? String(v.profile_photo).trim() : '';
      setCache(acct); refreshExisting();
    }).catch(function () {});
  }

  // Refresh role/name from the server and re-render (updates cache for next load).
  fetchAccount().then(function (a) {
    if (a && (a.role || a.first_name)) {
      if (acct && acct.plink !== undefined && a.plink === undefined) a.plink = acct.plink; // #253: keep until refreshPersonal answers
      acct = a; setCache(a); render(); refreshExisting(); hideBecomeVendorForVendor(); relabelSignupForShopper();
    }
    ensureStoreName();
    refreshLinked(0);
    refreshPersonal(0);
  });

  // Failsafe: stop observing, final pass, reveal anything still hidden.
  setTimeout(function () {
    if (mo) mo.disconnect();
    render();
    removeHide();
    revealed = true;
  }, 4000);
  }
})();
