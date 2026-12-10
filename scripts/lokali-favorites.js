/**
 * lokali-favorites.js — customer "follow vendor" front-end (favorites API).
 *
 * 2026-10-11: shopper-facing wording is Follow / Following everywhere (F:
 * "consistency is key"). The rows are still `favorites`; a follow IS a save.
 *
 * Two surfaces, both driven by this one script:
 *   1. Browse cards (/the-market): a heart overlay on every `.vcard[data-vendor-id]`
 *      rendered by lokali-browse.js.
 *   2. Vendor detail page: a heart attached to an element you place with
 *      id="lokali-fav-detail" (vendor id resolved from the ?id= URL param, the
 *      element's data-vendor-id, or window.LOKALI_VENDOR_ID).
 *
 * (A third surface — a standalone saved page rendering into #lokali-saved-grid
 * — was removed in #103/v1.4.228: that mount exists on no published page, and
 * /account owns the Saved pane via lokali-account.js.)
 *
 * Auth: uses the session token via window.LokaliAPI.
 * FOLLOW FIRST (F 2026-12-05, built 2026-12-08): without an account a heart tap
 * follows at once, kept in this browser by lokali-saved.js (window.LokaliSaved,
 * localStorage 'lokali_follows_v1'); that script also moves the list into the
 * account later. Only when the browser cannot keep anything (private browsing)
 * or lokali-saved.js is not there does a tap still start "sign up to follow":
 * it stashes the pending vendor, stamps a customer signup intent, and opens the
 * LokaliAuth sign-up overlay; lokali-auth.js emits `lokali:authed`, which we
 * catch to finish the save.
 *
 * Depends on: the API client (window.LokaliAPI, with the 'favorites' base)
 * and lokali-auth.js (signup intent + the 'lokali:authed' event).
 */
(function () {
  'use strict';

  var PENDING_FAV_KEY = 'lokali_pending_fav';     // vendor id to save after sign-up
  var SIGNUP_INTENT_KEY = 'lokali_signup_intent'; // read by lokali-auth.js
  var BROWSE_GRID_ID = 'browse-vendor-grid';
  var DETAIL_ANCHOR_ID = 'lokali-fav-detail';

  var DEVICE_FOLLOWS_KEY = 'lokali_follows_v1';  // written by lokali-saved.js (Follow first)
  var _savedSet = null;   // Set of vendor ids the user has saved (null = not loaded)
  var _loadingSaved = null; // in-flight promise so we load the set once

  // ── helpers ────────────────────────────────────────────────
  function api() { return window.LokaliAPI; }
  function hasToken() { var a = api(); return !!(a && a.getToken && a.getToken()); }

  function setPendingFav(id) { try { sessionStorage.setItem(PENDING_FAV_KEY, String(id)); } catch (e) {} }
  function getPendingFav() { try { return sessionStorage.getItem(PENDING_FAV_KEY); } catch (e) { return null; } }
  function clearPendingFav() { try { sessionStorage.removeItem(PENDING_FAV_KEY); } catch (e) {} }
  function stampCustomerIntent() { try { sessionStorage.setItem(SIGNUP_INTENT_KEY, 'customer:' + Date.now()); } catch (e) {} } // timestamped (#101 — intent expires)

  function injectCSS() {
    if (document.getElementById('lokali-favorites-styles')) return;
    var s = document.createElement('style');
    s.id = 'lokali-favorites-styles';
    s.textContent = [
      ".lk-fav{position:absolute;top:10px;right:10px;width:30px;height:30px;border-radius:100px;border:.5px solid #EEEDF6;background:rgba(255,255,255,.92);backdrop-filter:blur(2px);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;z-index:3;transition:transform .12s, background .12s, border-color .12s;}",
      ".lk-fav:hover{transform:scale(1.08);border-color:#D4AAFD;}",
      ".lk-fav svg{width:16px;height:16px;display:block;}",
      ".lk-fav .lk-heart-fill{fill:none;stroke:#6B6880;stroke-width:1.8;transition:fill .12s, stroke .12s;}",
      ".lk-fav.is-saved .lk-heart-fill{fill:#6002EE;stroke:#6002EE;}",
      ".lk-fav.is-busy{opacity:.55;pointer-events:none;}",
      // inline (detail) variant sits in normal flow rather than overlaid
      ".lk-fav.lk-fav-inline{position:static;top:auto;right:auto;width:auto;height:auto;border-radius:8px;padding:8px 14px;gap:7px;font:600 13px/1 'Plus Jakarta Sans',sans-serif;color:#1A1829;}",
      ".lk-fav.lk-fav-inline.is-saved{background:#F3EBFF;border-color:#D4AAFD;color:#6002EE;}"
    ].join('');
    document.head.appendChild(s);
  }

  function heartSVG() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="lk-heart-fill" d="M12 20.5l-1.4-1.27C5.6 14.86 2.5 12.07 2.5 8.6 2.5 6.1 4.5 4.1 7 4.1c1.5 0 2.95.7 3.9 1.81C11.85 4.8 13.3 4.1 14.8 4.1c2.5 0 4.5 2 4.5 4.5 0 3.47-3.1 6.26-8.1 10.63L12 20.5z"/></svg>';
  }

  // Follows kept in this browser (no account). Read straight from storage so
  // the hearts paint right even before lokali-saved.js has loaded.
  function deviceSet() {
    var set = new Set();
    try {
      var l = JSON.parse(localStorage.getItem(DEVICE_FOLLOWS_KEY) || '[]');
      if (Array.isArray(l)) l.forEach(function (f) { if (f && f.id != null) set.add(Number(f.id)); });
    } catch (e) {}
    return set;
  }
  function deviceReady() { var S = window.LokaliSaved; return !!(S && S.canKeep && S.canKeep()); }

  // ── saved-set loading ──────────────────────────────────────
  function loadSavedSet() {
    if (_savedSet) return Promise.resolve(_savedSet);
    if (_loadingSaved) return _loadingSaved;
    if (!hasToken()) { _savedSet = deviceSet(); return Promise.resolve(_savedSet); }
    _loadingSaved = api().request('favorites', 'GET', '/favorites', null, true)
      .then(function (res) {
        var set = new Set();
        var rows = (res && res.data) || [];
        if (Array.isArray(rows)) {
          rows.forEach(function (r) { if (r && r.vendors_id != null) set.add(Number(r.vendors_id)); });
        }
        _savedSet = set;
        _loadingSaved = null;
        return set;
      })
      .catch(function () { _savedSet = new Set(); _loadingSaved = null; return _savedSet; });
    return _loadingSaved;
  }

  // ── toggle (save / unsave) ─────────────────────────────────
  function persistToggle(vendorId, makeSaved) {
    if (makeSaved) {
      return api().request('favorites', 'POST', '/favorites', { vendors_id: vendorId }, true);
    }
    return api().request('favorites', 'DELETE', '/favorites/' + encodeURIComponent(vendorId), null, true);
  }

  function applyState(btn, saved) {
    if (!btn) return;
    btn.classList.toggle('is-saved', !!saved);
    btn.setAttribute('aria-pressed', saved ? 'true' : 'false');
    btn.setAttribute('aria-label', saved ? 'Unfollow vendor' : 'Follow vendor');
    btn.title = saved ? 'Following' : 'Follow vendor';
    var lb = btn.querySelector('.lk-fav-label');
    if (lb) lb.textContent = saved ? 'Following' : 'Follow';
  }

  function syncAllHeartsFor(vendorId, saved) {
    var sel = '.lk-fav[data-vendor-id="' + vendorId + '"]';
    var nodes = document.querySelectorAll(sel);
    for (var i = 0; i < nodes.length; i++) applyState(nodes[i], saved);
  }

  function doToggle(vendorId, btn) {
    var id = Number(vendorId);
    var currentlySaved = _savedSet ? _savedSet.has(id) : btn.classList.contains('is-saved');
    var next = !currentlySaved;
    // #110 GA4: save intent (fired optimistically; unsaves not tracked).
    try { if (next && typeof window.gtag === 'function') window.gtag('event', 'save_vendor', { vendor_id: String(id), kept_on: 'account', signed_in: true }); } catch (e) {}
    // optimistic
    if (_savedSet) { if (next) _savedSet.add(id); else _savedSet.delete(id); }
    syncAllHeartsFor(id, next);
    btn.classList.add('is-busy');
    persistToggle(id, next).then(function (res) {
      btn.classList.remove('is-busy');
      if (next && !(res && res.error)) followToast(vendorNameFor(btn));
      if (res && res.error) {
        // revert on failure
        if (_savedSet) { if (next) _savedSet.delete(id); else _savedSet.add(id); }
        syncAllHeartsFor(id, currentlySaved);
      }
    }).catch(function () {
      btn.classList.remove('is-busy');
      if (_savedSet) { if (next) _savedSet.delete(id); else _savedSet.add(id); }
      syncAllHeartsFor(id, currentlySaved);
    });
  }

  // ── #102: a VENDOR's first shopping-side action gets an explicit heads-up ──
  // (Francesca 2026-07-22: never open the customer side silently — "tell them
  // hey, we're switching you to customer"). One-time per browser; customers
  // and already-acknowledged vendors never see it. Same pattern lives in
  // lokali-inquiry.js for the contact modal.
  var SHOP_NOTICE_KEY = 'lokali_shop_side_ok';
  function vendorNeedsShopNotice() {
    try {
      if (localStorage.getItem(SHOP_NOTICE_KEY) === '1') return false;
      var c = JSON.parse(localStorage.getItem('LOKALI_ACCT_CACHE') || 'null');
      return !!(c && c.role === 'vendor');
    } catch (e) { return false; }
  }
  function showShopNotice(onContinue) {
    var old = document.getElementById('lok-shop-notice');
    if (old) old.remove();
    var ov = document.createElement('div');
    ov.id = 'lok-shop-notice';
    ov.style.cssText = 'position:fixed;inset:0;z-index:99998;display:flex;align-items:center;justify-content:center;' +
      "padding:20px;background:rgba(35,29,63,.55);font-family:'Plus Jakarta Sans',-apple-system,sans-serif;";
    ov.innerHTML =
      '<div role="dialog" aria-modal="true" style="background:#fff;border-radius:16px;max-width:400px;width:100%;padding:26px 24px;box-shadow:0 20px 60px rgba(35,29,63,.25);">' +
        '<h3 style="margin:0 0 8px;font-size:18px;font-weight:700;color:#231D3F;font-family:inherit;">Switching you to your shopping space</h3>' +
        '<p style="margin:0 0 18px;font-size:13.5px;line-height:1.55;color:#4A4761;">You’re signed in as a vendor. Following and contacting other vendors happens on your customer side. Your storefront isn’t touched. We won’t ask again.</p>' +
        '<div style="display:flex;gap:8px;justify-content:flex-end;">' +
          '<button data-sn-cancel style="font-family:inherit;font-size:13px;font-weight:600;color:#4A4761;background:#fff;border:.5px solid #C8C6D8;border-radius:9px;padding:9px 16px;cursor:pointer;">Not now</button>' +
          '<button data-sn-go style="font-family:inherit;font-size:13px;font-weight:600;color:#fff;background:#6002EE;border:none;border-radius:9px;padding:9px 16px;cursor:pointer;">Continue</button>' +
        '</div>' +
      '</div>';
    // Dialog basics: Escape dismisses, and focus returns to the opener.
    var prevFocus = document.activeElement;
    function dismiss() {
      document.removeEventListener('keydown', snEsc, true);
      ov.remove();
      if (prevFocus && prevFocus.focus) { try { prevFocus.focus(); } catch (e) {} }
    }
    ov.addEventListener('click', function (e) { if (e.target === ov) dismiss(); });
    // Escape at DOCUMENT level: a click on non-focusable card text can drop
    // focus to <body> (Safari), where an overlay-scoped listener never hears
    // the key. Removed again in dismiss().
    function snEsc(e) { if (e.key === 'Escape') dismiss(); }
    document.addEventListener('keydown', snEsc, true);
    ov.querySelector('[data-sn-cancel]').addEventListener('click', dismiss);
    ov.querySelector('[data-sn-go]').addEventListener('click', function () {
      try { localStorage.setItem(SHOP_NOTICE_KEY, '1'); } catch (e) {}
      dismiss();
      onContinue();
    });
    document.body.appendChild(ov);
    try { ov.querySelector('[data-sn-go]').focus(); } catch (e) {}
  }

  function onHeartClick(vendorId, btn, ev) {
    if (ev) { ev.preventDefault(); ev.stopPropagation(); }
    if (hasToken()) {
      // #102 — only an ADD (first shopping action) warrants the notice; an
      // un-save means they've been here before.
      var saving = !(_savedSet ? _savedSet.has(Number(vendorId)) : btn.classList.contains('is-saved'));
      if (saving && vendorNeedsShopNotice()) {
        showShopNotice(function () { doToggle(vendorId, btn); });
        return;
      }
      doToggle(vendorId, btn);
      return;
    }
    // Not signed in → Follow first: keep it on this device right away.
    if (deviceReady()) {
      var card = btn && btn.closest && btn.closest('.vcard');
      var img = card ? card.querySelector('img') : null;
      var on = window.LokaliSaved.follow.toggle({
        id: Number(vendorId), name: vendorNameFor(btn), slug: slugFor(btn),
        photo: img ? (img.currentSrc || img.src) : ((window.LOKALI_LOADED_VENDOR && window.LOKALI_LOADED_VENDOR.photo) || '')
      });
      _savedSet = deviceSet();
      syncAllHeartsFor(Number(vendorId), on);
      return;
    }
    // The browser cannot keep a list (private browsing) → create an account to follow.
    setPendingFav(vendorId);
    stampCustomerIntent();
    openAuthModal(vendorNameFor(btn));
  }

  // Vendor name for the overlay headline ("Follow Baxter Blue Woodworks"):
  // the market card's name link, or the page h1 on a storefront.
  function vendorNameFor(btn) {
    try {
      var card = btn && btn.closest && btn.closest('.vcard');
      var n = card ? card.querySelector('.vcard-name') : document.querySelector('h1');
      var t = n ? (n.textContent || '').replace(/\s+/g, ' ').trim() : '';
      return t && t.length <= 60 ? t : '';
    } catch (e) { return ''; }
  }

  // Storefront address for the Following list: the card's link, or this page.
  function slugFor(btn) {
    try {
      var card = btn && btn.closest && btn.closest('.vcard');
      var a = card ? card.querySelector('a[href]') : null;
      var path = a ? new URL(a.href, location.href).pathname : location.pathname;
      var seg = path.split('/').filter(Boolean);
      return seg.length === 1 && /^[a-z0-9-]+$/i.test(seg[0]) ? seg[0] : '';
    } catch (e) { return ''; }
  }

  function openAuthModal(name) {
    var source = document.getElementById(BROWSE_GRID_ID) ? 'market_card' : 'storefront';
    try { if (typeof window.gtag === 'function') window.gtag('event', 'account_prompt', { source: source }); } catch (e) {}
    try { sessionStorage.setItem('lokali_prompt_source', source); } catch (e) {}
    if (window.LokaliAuth && typeof window.LokaliAuth.openSignUp === 'function') {
      window.LokaliAuth.openSignUp({ intent: 'customer', follow: { name: name || '', first: '' }, source: source });
    } else if (window.LokaliAuth && typeof window.LokaliAuth.openSignIn === 'function') {
      window.LokaliAuth.openSignIn();
    } else {
      // LokaliAuth not ready / not present on this page → fall back to the sign-up page.
      window.location.href = '/sign-up';
    }
  }

  function repaintAll() {
    var nodes = document.querySelectorAll('.lk-fav[data-vendor-id]');
    for (var i = 0; i < nodes.length; i++) applyState(nodes[i], _savedSet ? _savedSet.has(Number(nodes[i].getAttribute('data-vendor-id'))) : false);
  }

  // ── heart element factory ──────────────────────────────────
  function makeHeart(vendorId, inline) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lk-fav' + (inline ? ' lk-fav-inline' : '');
    btn.setAttribute('data-vendor-id', String(vendorId));
    btn.innerHTML = heartSVG() + (inline ? '<span class="lk-fav-label">Follow</span>' : '');
    applyState(btn, _savedSet ? _savedSet.has(Number(vendorId)) : false);
    btn.addEventListener('click', function (ev) { onHeartClick(vendorId, btn, ev); });
    return btn;
  }

  // ── surface 1: browse cards ────────────────────────────────
  function decorateCard(card) {
    if (!card || card.querySelector('.lk-fav')) return;
    var vid = card.getAttribute('data-vendor-id');
    if (!vid) return;
    card.appendChild(makeHeart(vid, false));
  }

  function decorateBrowse() {
    var grid = document.getElementById(BROWSE_GRID_ID);
    if (!grid) return;
    var scan = function () {
      var cards = grid.querySelectorAll('.vcard[data-vendor-id]');
      for (var i = 0; i < cards.length; i++) decorateCard(cards[i]);
    };
    // Cards render asynchronously (and re-render on filter) → observe the grid.
    loadSavedSet().then(scan);
    var mo = new MutationObserver(function () { scan(); });
    mo.observe(grid, { childList: true, subtree: false });
  }

  // ── surface 2: vendor detail ───────────────────────────────
  function resolveDetailVendorId(anchor) {
    if (anchor && anchor.getAttribute('data-vendor-id')) return anchor.getAttribute('data-vendor-id');
    if (typeof window.LOKALI_VENDOR_ID !== 'undefined' && window.LOKALI_VENDOR_ID) return window.LOKALI_VENDOR_ID;
    try {
      var p = new URLSearchParams(window.location.search).get('id');
      if (p) return p;
    } catch (e) {}
    return null;
  }

  function decorateDetail() {
    // If the listing has its own designed save button (#vl-save, wired by
    // lokali-vendor-listing.js to the same Favorites API), don't inject a
    // duplicate heart here.
    if (document.getElementById('vl-save')) return;
    var anchor = document.getElementById(DETAIL_ANCHOR_ID);
    if (!anchor) return;
    var vid = resolveDetailVendorId(anchor);
    if (!vid) return;
    loadSavedSet().then(function () {
      if (anchor.querySelector('.lk-fav')) return;
      var inline = anchor.getAttribute('data-fav-style') !== 'icon';
      anchor.appendChild(makeHeart(vid, inline));
    });
  }

  // ── sign-up-to-save completion ─────────────────────────────
  // lokali-vendor-listing.js waits on this signal before re-reading #vl-save
  // state (a fixed post-authed timer raced the POST below).
  function announceSynced() {
    try { window.dispatchEvent(new CustomEvent('lokali:favorites-synced')); } catch (e) {}
  }

  // ── gamification: seeded-start welcome moment ──────────────
  // The save that just completed was the one that prompted sign-up, and the
  // favorites trigger (fn_gamification.sql) has already seeded the
  // Neighborhood Explorer meter at 1/8 — say so. Fires only on this
  // signup-driven path, only when exactly one category is explored (so the
  // named category is unambiguous), and never blocks the save flow.
  function welcomeExplorerToast() {
    try {
      var A = api();
      if (!A || !A.gamification || typeof A.gamification.badges !== 'function') return;
      A.gamification.badges().then(function (res) {
        var d = res && res.data;
        var cats = (d && d.explorer && d.explorer.categories) || [];
        var done = cats.filter(function (c) { return c && c.explored; });
        if (done.length !== 1 || cats.length < 2) return;
        var market = (d && d.region) || 'your neighborhood';
        var el = document.createElement('div');
        el.setAttribute('style',
          'position:fixed;left:50%;bottom:24px;transform:translateX(-50%) translateY(8px);z-index:9999;' +
          'background:#fff;border:.5px solid #E5D4FD;border-radius:12px;padding:12px 18px;' +
          'box-shadow:0 8px 28px rgba(26,24,41,.14);font:500 13px/1.5 "Plus Jakarta Sans",-apple-system,sans-serif;' +
          'color:#1A1829;max-width:min(92vw,420px);opacity:0;transition:all .25s ease;');
        el.textContent = 'You’ve discovered ' + done[0].name + '. ' +
          (cats.length - 1) + ' more corners of ' + market + ' to explore.';
        document.body.appendChild(el);
        requestAnimationFrame(function () { el.style.opacity = '1'; el.style.transform = 'translateX(-50%)'; });
        setTimeout(function () {
          el.style.opacity = '0';
          setTimeout(function () { try { el.remove(); } catch (e) {} }, 300);
        }, 6000);
      }, function () {});
    } catch (e) {}
  }
  // Small confirmation after a follow (the heart alone said nothing about the
  // weekly email). Same bottom-toast shape as welcomeExplorerToast.
  function followToast(name) {
    try {
      var el = document.createElement('div');
      el.setAttribute('role', 'status');
      el.setAttribute('style',
        'position:fixed;left:50%;bottom:24px;transform:translateX(-50%) translateY(8px);z-index:9999;' +
        'background:#fff;border:.5px solid #E5D4FD;border-radius:12px;padding:12px 18px;' +
        'box-shadow:0 8px 28px rgba(26,24,41,.14);font:500 13px/1.5 "Plus Jakarta Sans",-apple-system,sans-serif;' +
        'color:#1A1829;max-width:min(92vw,420px);opacity:0;transition:all .25s ease;');
      el.textContent = 'Following ' + (name || 'this vendor') + '. Their news lands in your Thursday email.';
      document.body.appendChild(el);
      requestAnimationFrame(function () { el.style.opacity = '1'; el.style.transform = 'translateX(-50%)'; });
      setTimeout(function () { el.style.opacity = '0'; setTimeout(function () { try { el.remove(); } catch (e) {} }, 300); }, 4000);
    } catch (e) {}
  }

  function completePendingSave() {
    var pending = getPendingFav();
    if (!pending || !hasToken()) return;
    // Reload the saved set fresh (the new account has none yet), then save.
    // The pending key is cleared only once the POST settles: vendor-listing's
    // 'lokali:authed' listener reads it to suppress its refreshSaveState timer,
    // and clearing up-front let that timer flash the button back to "Save"
    // mid-POST.
    _savedSet = null;
    loadSavedSet().then(function () {
      persistToggle(Number(pending), true).then(function (res) {
        clearPendingFav();
        // The adapter resolves failures as { error } — only paint saved state
        // on a real success, otherwise the heart lies about a failed POST.
        if (!(res && res.error)) {
          if (_savedSet) _savedSet.add(Number(pending));
          syncAllHeartsFor(Number(pending), true);
          welcomeExplorerToast(); // seeded start — the meter just opened at 1/8
        }
        announceSynced();
      }).catch(function () { clearPendingFav(); announceSynced(); });
    });
  }

  // ── init ───────────────────────────────────────────────────
  function init() {
    injectCSS();
    // React to the auth event emitted by lokali-auth.js after a sync.
    window.addEventListener('lokali:authed', function () { completePendingSave(); });
    // Follow first: the Following list (lokali-saved.js) can unfollow, and a
    // device list moved into the account changes what is followed.
    window.addEventListener('lokali:device-follows-changed', function () {
      if (hasToken()) return;
      _savedSet = deviceSet(); repaintAll();
    });
    window.addEventListener('lokali:favorites-synced', function () {
      if (!hasToken() || getPendingFav()) return; // completePendingSave paints its own
      _savedSet = null; loadSavedSet().then(repaintAll);
    });
    decorateBrowse();
    decorateDetail();
  }

  // Wait for the API client (load order isn't guaranteed across page custom code
  // + injected scripts). Give up after ~10s rather than hang.
  function whenReady(cb) {
    var tries = 0;
    (function poll() {
      if (window.LokaliAPI) { cb(); return; }
      if (tries++ > 100) return;
      setTimeout(poll, 100);
    })();
  }

  function start() { whenReady(init); }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

  // Small public surface for debugging / manual triggers.
  window.LokaliFavorites = {
    reload: function () { _savedSet = null; return loadSavedSet(); },
    isSaved: function (id) { return _savedSet ? _savedSet.has(Number(id)) : false; }
  };
})();
