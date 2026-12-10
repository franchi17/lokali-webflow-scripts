/**
 * lokali-saved.js — "Follow first" + "Save items" for shoppers (2026-12-08).
 *
 * F approved both: Follow first on 2026-12-05 (mockup artifact 61hPEHwwTWp1bDqD8R29cX),
 * item Save with a BOOKMARK on 2026-12-08 (heart = follow a storefront, bookmark =
 * save an item; words "Save / Saved", never "Favorite").
 *
 * Loaded by lokali-heart-nav.js (sibling file, same pinned version) on every
 * public page. What it does:
 *
 *   1. Device lists. Without an account, a follow and a saved item are kept in
 *      this browser (localStorage):
 *        lokali_follows_v1  [{id, name, slug, photo, at}]
 *        lokali_saved_v1    [{kind:'product'|'service', id, name, img, price, vendor, vid, href, at}]
 *      Private browsing (no storage) = the old behaviour: Follow opens sign-up.
 *   2. The header bookmark (#lok-saved-nav) with a count, shown once something
 *      is saved. It opens the Saved list. The signed-out header heart
 *      (lokali-heart-nav.js) opens the Following list from here.
 *   3. Bookmarks on item cards (any a[data-item-kind][data-item-id], tagged by
 *      lokali-vendor-listing.js and lokali-storefront-look.js) and a "Save"
 *      button on item pages ('lokali:item-loaded' from lokali-vendor-detail.js).
 *   4. Signed in: saved items live in the saved_items table
 *      (docs/supabase/patch_saved_items.sql; RLS = the shopper's own rows),
 *      follows stay in favorites (lokali-favorites.js owns those hearts).
 *   5. Moving the device lists into an account. After a sign-up that started
 *      from one of our "Create account and keep these" buttons, the lists move
 *      straight in. Any other sign-in ASKS first ("Add these to your account?").
 *      Either way the browser's lists are emptied afterwards (shared computers).
 *
 * Events: listens 'lokali:authed'; emits 'lokali:device-follows-changed'
 * {detail:{id,on}}, 'lokali:saved-changed', and 'lokali:favorites-synced'
 * after a move (lokali-favorites.js / lokali-vendor-listing.js repaint on it).
 */
(function () {
  'use strict';
  if (window.LokaliSaved) return;

  var FOLLOW_KEY = 'lokali_follows_v1';
  var SAVED_KEY = 'lokali_saved_v1';
  var KEEP_FLAG = 'lokali_keep_device_lists';   // sessionStorage: sign-up started from our "keep these" buttons
  var NOTE2_KEY = 'lokali_follow_note_seen';    // localStorage: the one-time "You're following 2 vendors" note
  var MAX_ITEMS = 200, MAX_FOLLOWS = 200;
  var FONT = "'Plus Jakarta Sans',-apple-system,'Segoe UI',sans-serif";
  var BM = 'M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z';
  var HEART = 'M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5';
  var XP = 'M18 6 6 18M6 6l12 12';

  // ── small helpers ──────────────────────────────────────────────────────
  function storageOk() {
    try { localStorage.setItem('__lk_t', '1'); localStorage.removeItem('__lk_t'); return true; } catch (e) { return false; }
  }
  function readList(k) { try { var v = JSON.parse(localStorage.getItem(k) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function writeList(k, v) { try { if (v.length) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch (e) {} }
  function emit(name, detail) { try { window.dispatchEvent(new CustomEvent(name, { detail: detail || {} })); } catch (e) {} }
  function ga(name, params) { try { if (typeof window.gtag === 'function') window.gtag('event', name, params || {}); } catch (e) {} }
  function acct() { try { return JSON.parse(localStorage.getItem('LOKALI_ACCT_CACHE') || 'null'); } catch (e) { return null; } }
  function hasSession() {
    try {
      for (var k = 0; k < localStorage.length; k++) if (/^sb-.+-auth-token$/.test(localStorage.key(k) || '')) return true;
    } catch (e) {}
    return false;
  }
  function signedIn() { return !!acct() && hasSession(); }
  function sb() { return Promise.resolve(window.LokaliSupabaseReady || window.LokaliSupabase || null); }
  function ce(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function icon(d, size, filled) {
    return '<svg viewBox="0 0 24 24" width="' + size + '" height="' + size + '" aria-hidden="true" focusable="false" fill="' + (filled ? 'currentColor' : 'none') +
      '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';
  }
  function safeImg(u) {
    u = String(u || '').trim();
    return /^https:\/\/[^\s"'<>`\\]+$/.test(u) ? u : '';
  }
  function safeHref(u) {
    u = String(u || '').trim();
    return /^\/[^\s"'<>`\\]*$/.test(u) && u.indexOf('//') !== 0 ? u : '';
  }
  function clip(s, n) { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
  function deviceWord() {
    if (window.matchMedia('(max-width:767px)').matches) return 'this phone';
    if (window.matchMedia('(pointer:coarse)').matches) return 'this device';
    return 'this computer';
  }
  function fmtDollars(n) { return '$' + (Number.isInteger(n) ? n.toLocaleString('en-US') : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })); }
  function cents(n) { var x = Number(n); return isFinite(x) ? fmtDollars(x / 100) : ''; }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  // ── device follows ─────────────────────────────────────────────────────
  var follow = {
    list: function () { return readList(FOLLOW_KEY); },
    has: function (id) { id = Number(id); return readList(FOLLOW_KEY).some(function (f) { return Number(f.id) === id; }); },
    // v: {id, name, slug, photo}. Returns the new state (true = following).
    set: function (v, on, opts) {
      opts = opts || {};
      var id = Number(v && v.id); if (!id) return false;
      var l = readList(FOLLOW_KEY).filter(function (f) { return Number(f.id) !== id; });
      if (on) {
        l.unshift({ id: id, name: clip(v.name, 80), slug: /^[a-z0-9-]+$/i.test(v.slug || '') ? v.slug : '', photo: safeImg(v.photo), at: Date.now() });
        l = l.slice(0, MAX_FOLLOWS);
      }
      writeList(FOLLOW_KEY, l);
      emit('lokali:device-follows-changed', { id: id, on: !!on });
      if (on) { ga('save_vendor', { vendor_id: String(id), kept_on: 'device', signed_in: signedIn() }); if (!opts.quiet) followNote(v.name, l.length); }
      return !!on;
    },
    toggle: function (v) { return follow.set(v, !follow.has(v && v.id)); }
  };

  // ── saved items (device or account) ────────────────────────────────────
  // Account rows are cached as 'product:12' keys. _acct = null (not loaded),
  // false (table missing / not reachable: fall back to the device list), or a
  // Set of keys.
  var _acct = null, _acctLoading = null;
  function key(kind, id) { return (kind === 'service' ? 'service' : 'product') + ':' + Number(id); }
  function accountMode() { return signedIn() && _acct !== false; }
  function deviceItems() { return readList(SAVED_KEY); }
  function tableMissing(err) {
    var c = String((err && (err.code || err.message)) || '');
    return /42P01|PGRST20[0-9]|relation .* does not exist|Could not find the table|schema cache/i.test(c);
  }
  function loadAccount(force) {
    if (!signedIn()) return Promise.resolve(null);
    if (_acct && !force) return Promise.resolve(_acct);
    if (_acct === false) return Promise.resolve(null);
    if (_acctLoading) return _acctLoading;
    _acctLoading = sb().then(function (c) {
      if (!c) { _acct = false; return null; }
      return c.from('saved_items').select('products_id, services_id').then(function (r) {
        _acctLoading = null;
        if (r.error) { _acct = tableMissing(r.error) ? false : (_acct || new Set()); return _acct || null; }
        var s = new Set();
        (r.data || []).forEach(function (row) {
          if (row.products_id != null) s.add(key('product', row.products_id));
          if (row.services_id != null) s.add(key('service', row.services_id));
        });
        _acct = s; emit('lokali:saved-changed'); return s;
      });
    }).catch(function () { _acctLoading = null; _acct = false; return null; });
    return _acctLoading;
  }
  var items = {
    has: function (kind, id) {
      if (accountMode()) return !!(_acct && _acct.has(key(kind, id)));
      var k = key(kind, id);
      return deviceItems().some(function (i) { return key(i.kind, i.id) === k; });
    },
    count: function () {
      if (accountMode()) return _acct ? _acct.size : 0;
      return deviceItems().length;
    },
    // snap: {kind, id, name, img, price, vendor, vid, href}. Resolves the new state.
    set: function (snap, on) {
      var k = key(snap.kind, snap.id);
      if (on) ga('save_item', { item_kind: snap.kind, item_id: String(snap.id), kept_on: accountMode() ? 'account' : 'device', signed_in: signedIn() });
      if (accountMode()) {
        if (_acct) { if (on) _acct.add(k); else _acct.delete(k); }
        emit('lokali:saved-changed');
        return sb().then(function (c) {
          var col = snap.kind === 'service' ? 'services_id' : 'products_id';
          var row = {}; row[col] = Number(snap.id);
          var q = on ? c.from('saved_items').insert(row) : c.from('saved_items').delete().eq(col, Number(snap.id));
          return q.then(function (r) {
            if (r.error && !(on && r.error.code === '23505')) {
              if (tableMissing(r.error)) { _acct = false; return items.set(snap, on); } // patch not applied yet: keep it on the device
              if (_acct) { if (on) _acct.delete(k); else _acct.add(k); }
              emit('lokali:saved-changed');
              toast('That did not save. Try again in a moment.');
              return !on;
            }
            return on;
          });
        });
      }
      var l = deviceItems().filter(function (i) { return key(i.kind, i.id) !== k; });
      if (on) {
        l.unshift({
          kind: snap.kind === 'service' ? 'service' : 'product', id: Number(snap.id),
          name: clip(snap.name, 90), img: safeImg(snap.img), price: clip(snap.price, 30),
          vendor: clip(snap.vendor, 60), vid: Number(snap.vid) || null, href: safeHref(snap.href), at: Date.now()
        });
        l = l.slice(0, MAX_ITEMS);
      }
      writeList(SAVED_KEY, l);
      emit('lokali:saved-changed');
      return Promise.resolve(on);
    },
    toggle: function (snap) { return items.set(snap, !items.has(snap.kind, snap.id)); }
  };

  // Account list with details, for the Saved panel.
  function accountRows() {
    return sb().then(function (c) {
      return c.from('saved_items').select(
        'id, created_at, products_id, services_id,' +
        ' products(id,product_name,price,is_quote_based,price_note,image_url,slug,vendors(id,business_name,slug)),' +
        ' services(id,service_name,price_type,price_cents,price_min_cents,price_note,image_url,slug,vendors(id,business_name,slug))'
      ).order('created_at', { ascending: false }).then(function (r) {
        if (r.error) throw r.error;
        return (r.data || []).map(function (row) {
          var isS = row.services_id != null, it = isS ? row.services : row.products, v = it && it.vendors;
          var kind = isS ? 'service' : 'product', id = isS ? row.services_id : row.products_id;
          if (!it) return { kind: kind, id: id, gone: true, name: 'No longer on Lokali' };
          var price = '';
          if (isS) {
            var t = String(it.price_type || '').toLowerCase();
            price = t === 'quote' ? 'Get a quote' : t === 'free' ? 'Free' : it.price_min_cents != null ? 'From ' + cents(it.price_min_cents) : it.price_cents != null ? cents(it.price_cents) : (it.price_note || '');
          } else if (it.is_quote_based) price = 'Get a quote';
          else if (it.price != null && it.price !== '' && isFinite(Number(it.price))) price = fmtDollars(Number(it.price));
          else price = it.price_note || '';
          var href = (v && v.slug && it.slug) ? '/' + encodeURIComponent(v.slug) + '/' + (isS ? 'services' : 'products') + '/' + encodeURIComponent(it.slug)
            : (isS ? '/service' : '/product-detail') + '?id=' + encodeURIComponent(id) + (v && v.id != null ? '&vendor=' + encodeURIComponent(v.id) : '');
          return { kind: kind, id: id, name: (isS ? it.service_name : it.product_name) || 'Untitled', img: safeImg(it.image_url), price: price, vendor: (v && v.business_name) || '', href: href };
        });
      });
    });
  }

  // ── styles ─────────────────────────────────────────────────────────────
  function injectCSS() {
    if (document.getElementById('lok-saved-css')) return;
    var s = document.createElement('style');
    s.id = 'lok-saved-css';
    s.textContent = [
      // header bookmark (matches #lok-heart-nav: 44px circle, dusk at rest)
      '#lok-saved-nav{position:relative;display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;flex:0 0 auto;border:none;background:none;padding:0;margin:0 2px;border-radius:50%;color:#4A4761;cursor:pointer;font-family:' + FONT + ';}',
      '#lok-saved-nav:hover,#lok-saved-nav[aria-expanded="true"]{background:rgba(96,2,238,.07);color:#6002EE;}',
      '#lok-saved-nav:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
      '#lok-saved-nav svg{display:block;}',
      '#lok-saved-nav .lks-n{position:absolute;top:5px;right:3px;min-width:17px;height:17px;padding:0 4px;border-radius:99px;background:#6002EE;color:#fff;font:700 10.5px/17px ' + FONT + ';text-align:center;box-shadow:0 0 0 2px #fff;}',
      '@media (max-width:767px){#lok-saved-nav{width:36px;height:36px;margin:0;}#lok-saved-nav .lks-n{top:1px;right:-2px;}}',
      // card bookmark (same chip as the market heart .lk-fav)
      '.lks-im-host{position:relative;}',
      '.lks-mark{position:absolute;top:10px;right:10px;width:34px;height:34px;border-radius:100px;border:.5px solid #EEEDF6;background:rgba(255,255,255,.94);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;z-index:3;color:#6B6880;transition:transform .12s,border-color .12s,color .12s;}',
      '.lks-mark::after{content:"";position:absolute;inset:-5px;}',
      '.lks-mark:hover{transform:scale(1.08);border-color:#D4AAFD;color:#6002EE;}',
      '.lks-mark:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
      '.lks-mark.is-on{color:#6002EE;border-color:#D4AAFD;background:#fff;}',
      '.lks-mark svg{display:block;}',
      // item page Save button (quiet second choice under the main button)
      '.lks-pagebtn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:48px;margin:10px 0 0;border-radius:999px;border:1px solid #DEDAEE;background:#fff;color:#1A1829;font:700 15px/1 ' + FONT + ';cursor:pointer;transition:background .12s,border-color .12s,color .12s;}',
      '.lks-pagebtn:hover{border-color:#D4AAFD;}',
      '.lks-pagebtn:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
      '.lks-pagebtn.is-on{background:#F3EBFF;border-color:#D4AAFD;color:#6002EE;}',
      '.lks-pagebtn svg{display:block;flex:none;}',
      // panel
      '#lok-saved-panel{box-sizing:border-box;position:fixed;z-index:99990;font-family:' + FONT + ';color:#1A1829;background:#fff;border:1px solid #DEDAEE;border-radius:18px;box-shadow:0 18px 40px -18px rgba(96,2,238,.45),0 4px 14px rgba(26,24,41,.08);width:380px;max-width:calc(100vw - 24px);max-height:min(74vh,640px);display:flex;flex-direction:column;overflow:hidden;}',
      '#lok-saved-panel *{box-sizing:border-box;font-family:inherit;}',
      '#lok-saved-scrim{position:fixed;inset:0;z-index:99989;background:transparent;}',
      '.lks-hd{display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:16px 14px 10px 18px;border-bottom:1px solid #EEEDF6;}',
      '.lks-hd b{display:block;font-size:17px;font-weight:800;line-height:1.3;}',
      '.lks-hd small{display:block;font-size:13px;color:#5F5B78;margin-top:1px;}',
      '.lks-close{width:40px;height:40px;flex:none;border-radius:50%;border:none;background:#F3EBFF;color:#6002EE;display:grid;place-items:center;cursor:pointer;}',
      '.lks-close:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
      '.lks-body{overflow-y:auto;padding:4px 14px 14px 18px;-webkit-overflow-scrolling:touch;}',
      '.lks-row{display:flex;align-items:center;gap:12px;min-height:68px;padding:8px 0;border-top:1px solid #EEEDF6;}',
      '.lks-row:first-child{border-top:0;}',
      '.lks-row a{display:flex;align-items:center;gap:12px;flex:1;min-width:0;color:inherit;text-decoration:none;}',
      '.lks-row a:hover .lks-nm{color:#6002EE;}',
      '.lks-ph{width:52px;height:52px;flex:none;border-radius:12px;background:#F3EBFF;color:#6002EE;display:grid;place-items:center;overflow:hidden;font-weight:800;font-size:18px;}',
      '.lks-ph img{width:100%;height:100%;object-fit:cover;display:block;}',
      '.lks-ph.round{border-radius:50%;width:44px;height:44px;font-size:16px;}',
      '.lks-tx{min-width:0;flex:1;}',
      '.lks-nm{display:block;font-weight:700;font-size:15px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.lks-sub{display:block;font-size:13px;color:#5F5B78;line-height:1.35;margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      '.lks-row.gone .lks-nm{color:#5F5B78;font-weight:600;}',
      '.lks-un{width:44px;height:44px;flex:none;border-radius:50%;border:none;background:none;color:#6002EE;display:grid;place-items:center;cursor:pointer;}',
      '.lks-un:hover{background:#F3EBFF;}',
      '.lks-un:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
      '.lks-empty{padding:18px 0 6px;font-size:14.5px;color:#4A4761;line-height:1.5;}',
      '.lks-box{margin-top:12px;background:#F3EBFF;border-radius:14px;padding:14px;font-size:14px;line-height:1.5;color:#2E2A45;}',
      '.lks-box b{display:block;font-size:15px;color:#1A1829;margin-bottom:2px;}',
      '.lks-form{display:flex;gap:8px;margin-top:10px;}',
      '.lks-form input{flex:1;min-width:0;min-height:46px;border:1px solid #D4AAFD;border-radius:12px;padding:0 12px;font-size:16px;color:#1A1829;background:#fff;}',
      '.lks-form input:focus{outline:2px solid #6002EE;outline-offset:1px;border-color:#6002EE;}',
      '.lks-btn{min-height:46px;border:none;border-radius:999px;background:#6002EE;color:#fff;font-weight:700;font-size:15px;padding:0 18px;cursor:pointer;white-space:nowrap;}',
      '.lks-btn:hover{background:#4F00C7;}',
      '.lks-btn:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
      '.lks-btn.full{display:flex;width:100%;align-items:center;justify-content:center;margin-top:10px;}',
      '.lks-btn.two{background:#fff;color:#6002EE;border:1px solid #6002EE;}',
      '.lks-btn.two:hover{background:#F3EBFF;}',
      '.lks-link{display:flex;align-items:center;justify-content:center;min-height:44px;margin-top:2px;border:none;background:none;color:#6002EE;font-weight:700;font-size:14px;text-decoration:underline;text-underline-offset:3px;cursor:pointer;width:100%;}',
      '.lks-err{display:none;color:#B0006A;font-size:13px;margin-top:6px;}',
      '.lks-note{font-size:12.5px;color:#5F5B78;margin-top:10px;line-height:1.5;}',
      // phones: a bottom sheet
      '@media (max-width:767px){#lok-saved-panel{left:0 !important;right:0 !important;top:auto !important;bottom:0;width:100%;max-width:none;max-height:86vh;border-radius:20px 20px 0 0;border-bottom:0;}#lok-saved-scrim{background:rgba(35,29,63,.35);}}',
      // toasts / notes (bottom centre, the same shape lokali-favorites.js uses)
      '.lks-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%) translateY(8px);z-index:99995;background:#fff;border:1px solid #D4AAFD;border-radius:14px;padding:12px 16px;box-shadow:0 14px 30px -18px rgba(96,2,238,.6),0 4px 14px rgba(26,24,41,.08);font:500 14px/1.45 ' + FONT + ';color:#1A1829;box-sizing:border-box;width:max-content;max-width:min(calc(100vw - 24px),440px);opacity:0;transition:opacity .25s ease,transform .25s ease;}',
      '.lks-toast.in{opacity:1;transform:translateX(-50%);}',
      '@media (max-width:767px){.lks-toast{left:12px;right:12px;width:auto;max-width:none;transform:translateY(8px);bottom:16px;}.lks-toast.in{transform:none;}}',
      '.lks-toast b{display:block;font-size:15px;}',
      '.lks-toast .lks-tl{background:none;border:none;padding:0;margin:0;color:#6002EE;font:700 14px/1.45 ' + FONT + ';text-decoration:underline;text-underline-offset:3px;cursor:pointer;}',
      '.lks-toast.note{background:#F3EBFF;padding-right:52px;}',
      '.lks-toast .lks-tx2{position:absolute;top:6px;right:6px;width:40px;height:40px;border:none;background:none;color:#6002EE;border-radius:50%;display:grid;place-items:center;cursor:pointer;}',
      '.lks-toast.ok{border-color:#BFE8D2;background:#EAFAF2;color:#14523A;}',
      '.lks-toast.ok b{color:#1D6A45;}',
      // the "add these to your account?" question
      '#lok-saved-ask{position:fixed;inset:0;z-index:99996;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(35,29,63,.45);font-family:' + FONT + ';}',
      '#lok-saved-ask .lks-dlg{background:#fff;border-radius:18px;max-width:420px;width:100%;padding:24px 22px;box-shadow:0 20px 60px rgba(35,29,63,.25);}',
      '#lok-saved-ask h3{margin:0 0 8px;font:800 19px/1.3 ' + FONT + ';color:#1A1829;}',
      '#lok-saved-ask p{margin:0 0 10px;font-size:14.5px;line-height:1.55;color:#4A4761;}',
      '#lok-saved-ask .lks-acts{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:16px;}'
    ].join('');
    document.head.appendChild(s);
  }

  // ── toasts ─────────────────────────────────────────────────────────────
  var _toast = null;
  function toast(text, opts) {
    opts = opts || {};
    try {
      if (_toast) { _toast.remove(); _toast = null; }
      var el = ce('div', 'lks-toast' + (opts.cls ? ' ' + opts.cls : ''));
      el.setAttribute('role', 'status');
      if (opts.title) el.appendChild(ce('b', null, opts.title));
      el.appendChild(document.createTextNode(text));
      if (opts.action) {
        if (text) el.appendChild(document.createTextNode(' '));
        var a = ce('button', 'lks-tl', opts.action.label); a.type = 'button';
        a.addEventListener('click', function () { close(); opts.action.run(); });
        el.appendChild(a);
      }
      if (opts.closable) {
        var x = ce('button', 'lks-tx2'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.innerHTML = icon(XP, 18);
        x.addEventListener('click', close); el.appendChild(x);
      }
      document.body.appendChild(el); _toast = el;
      requestAnimationFrame(function () { el.classList.add('in'); });
      var t = setTimeout(close, opts.ms || 4500);
      function close() { clearTimeout(t); el.classList.remove('in'); setTimeout(function () { try { el.remove(); } catch (e) {} if (_toast === el) _toast = null; }, 260); }
      return el;
    } catch (e) { return null; }
  }

  // After a follow without an account (mockup screens 1 and 3): a short note
  // every time; one time only, after the second, the "keep these" offer.
  function followNote(name, n) {
    var seen = false; try { seen = localStorage.getItem(NOTE2_KEY) === '1'; } catch (e) {}
    if (n >= 2 && !seen) {
      try { localStorage.setItem(NOTE2_KEY, '1'); } catch (e) {}
      toast('They are kept on ' + deviceWord() + ' for now. Make an account to keep them and get one email on Thursdays when they post.', {
        cls: 'note', title: 'You’re following ' + plural(n, 'vendor', 'vendors'), closable: true, ms: 15000,
        action: { label: 'Create account and keep these', run: function () { startSignUp('follow_note'); } }
      });
      return;
    }
    toast('Kept on ' + deviceWord() + '. Find the vendors you follow under the heart at the top.', { title: 'Following ' + (clip(name, 50) || 'this vendor') });
  }

  // ── sign-up / log-in from our buttons ──────────────────────────────────
  function startSignUp(source, email) {
    try { sessionStorage.setItem(KEEP_FLAG, '1'); } catch (e) {}
    try { sessionStorage.setItem('lokali_signup_intent', 'customer:' + Date.now()); sessionStorage.setItem('lokali_prompt_source', source); } catch (e) {}
    ga('account_prompt', { source: source });
    closePanel();
    var A = window.LokaliAuth;
    if (A && typeof A.openSignUp === 'function') {
      A.openSignUp({ intent: 'customer', follow: /^follow/.test(source) ? { generic: true } : null, source: source, returnTo: String(window.location.pathname || '/') });
      if (email) prefillEmail(email);
    } else window.location.href = '/sign-up';
  }
  function startLogIn() {
    closePanel();
    var A = window.LokaliAuth;
    if (A && typeof A.openSignIn === 'function') A.openSignIn({ returnTo: String(window.location.pathname || '/') });
    else window.location.href = '/login';
  }
  // The sign-up overlay is drawn by lokali-auth.js; put the typed address in
  // its email field (the first one that appears) so nobody types it twice.
  function prefillEmail(email) {
    var tries = 0;
    (function look() {
      var f = document.querySelector('.lok-auth-field input[type="email"]');
      if (f) {
        try {
          var set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
          set.call(f, email); f.dispatchEvent(new Event('input', { bubbles: true })); f.dispatchEvent(new Event('change', { bubbles: true }));
        } catch (e) { f.value = email; }
        return;
      }
      if (++tries < 30) setTimeout(look, 100);
    })();
  }

  // ── the panel (Saved / Following) ──────────────────────────────────────
  var _panel = null, _scrim = null, _opener = null, _mode = null;
  function closePanel() {
    if (!_panel) return;
    _panel.remove(); if (_scrim) _scrim.remove(); _panel = _scrim = null;
    setTimeout(paintNav, 0);
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', place);
    if (_opener) { _opener.setAttribute('aria-expanded', 'false'); try { _opener.focus(); } catch (e) {} }
    _opener = null; _mode = null;
  }
  function onKey(e) { if (e.key === 'Escape') closePanel(); }
  function place() {
    if (!_panel || !_opener) return;
    if (window.matchMedia('(max-width:767px)').matches) return; // CSS bottom sheet
    var r = _opener.getBoundingClientRect();
    _panel.style.top = Math.round(r.bottom + 8) + 'px';
    _panel.style.right = Math.max(12, Math.round(window.innerWidth - r.right - 4)) + 'px';
    _panel.style.left = 'auto';
  }
  function openPanel(mode, opener) {
    if (_panel && _mode === mode) { closePanel(); return; }
    closePanel();
    injectCSS();
    _mode = mode; _opener = opener || null;
    _scrim = ce('div'); _scrim.id = 'lok-saved-scrim';
    _scrim.addEventListener('click', closePanel);
    _panel = ce('div'); _panel.id = 'lok-saved-panel';
    _panel.setAttribute('role', 'dialog'); _panel.setAttribute('aria-modal', 'false');
    _panel.setAttribute('aria-label', mode === 'following' ? 'Vendors you follow' : 'Saved items');
    document.body.appendChild(_scrim); document.body.appendChild(_panel);
    if (_opener) _opener.setAttribute('aria-expanded', 'true');
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', place);
    place();
    drawPanel();
    var x = _panel.querySelector('.lks-close'); if (x) try { x.focus(); } catch (e) {}
  }
  function header(title, sub) {
    var hd = ce('div', 'lks-hd'), tx = ce('div');
    tx.appendChild(ce('b', null, title)); if (sub) tx.appendChild(ce('small', null, sub));
    var x = ce('button', 'lks-close'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.innerHTML = icon(XP, 18);
    x.addEventListener('click', closePanel);
    hd.appendChild(tx); hd.appendChild(x); return hd;
  }
  function photoTile(src, fallbackText, round) {
    var ph = ce('span', 'lks-ph' + (round ? ' round' : ''));
    var u = safeImg(src);
    if (u) { var im = ce('img'); im.alt = ''; im.loading = 'lazy'; im.src = u; im.addEventListener('error', function () { im.remove(); ph.textContent = (fallbackText || '?').charAt(0).toUpperCase(); }); ph.appendChild(im); }
    else ph.textContent = (fallbackText || '?').charAt(0).toUpperCase();
    return ph;
  }
  function drawPanel() {
    if (!_panel) return;
    var keepTop = _panel.querySelector('.lks-body'); var st = keepTop ? keepTop.scrollTop : 0;
    _panel.innerHTML = '';
    if (_mode === 'following') drawFollowing(); else drawSaved();
    var b = _panel.querySelector('.lks-body'); if (b) b.scrollTop = st;
  }

  function drawFollowing() {
    var list = follow.list();
    _panel.appendChild(header('Following', list.length ? plural(list.length, 'vendor', 'vendors') + ', kept on ' + deviceWord() : 'Kept on ' + deviceWord()));
    var body = ce('div', 'lks-body'); _panel.appendChild(body);
    if (!list.length) body.appendChild(ce('p', 'lks-empty', 'Tap Follow on any vendor to keep them here.'));
    list.forEach(function (f) {
      var row = ce('div', 'lks-row'), a = ce('a');
      a.href = f.slug ? '/' + encodeURIComponent(f.slug) : '/vendor?id=' + encodeURIComponent(f.id);
      a.appendChild(photoTile(f.photo, f.name, true));
      var tx = ce('span', 'lks-tx'); tx.appendChild(ce('span', 'lks-nm', f.name || 'A Lokali vendor')); a.appendChild(tx);
      var un = ce('button', 'lks-un'); un.type = 'button'; un.innerHTML = icon(HEART, 20, true);
      un.setAttribute('aria-label', 'Unfollow ' + (f.name || 'this vendor'));
      un.addEventListener('click', function () {
        follow.set(f, false); drawPanel();
        toast('', { title: 'Unfollowed ' + clip(f.name, 40), action: { label: 'Undo', run: function () { follow.set(f, true, { quiet: true }); drawPanel(); } } });
      });
      row.appendChild(a); row.appendChild(un); body.appendChild(row);
    });
    var box = ce('div', 'lks-box');
    box.appendChild(ce('b', null, 'Keep these and get the Thursday email'));
    box.appendChild(document.createTextNode('This list is kept in this browser, on ' + deviceWord() + ', for now. It can disappear if you clear your browser. With an account it is there on any phone or computer you log in on, and you get one email on Thursdays when a vendor you follow posts.'));
    var go = ce('button', 'lks-btn full', 'Create account and keep these'); go.type = 'button';
    go.addEventListener('click', function () { startSignUp('follow_list'); });
    box.appendChild(go);
    var li = ce('button', 'lks-link', 'Already have an account? Log in'); li.type = 'button';
    li.addEventListener('click', startLogIn);
    box.appendChild(li);
    body.appendChild(box);
  }

  function itemRow(it, body) {
    var row = ce('div', 'lks-row' + (it.gone ? ' gone' : ''));
    var a = ce(it.gone ? 'span' : 'a');
    if (!it.gone) a.href = safeHref(it.href) || '#';
    a.style.display = 'flex'; a.style.alignItems = 'center'; a.style.gap = '12px'; a.style.flex = '1'; a.style.minWidth = '0';
    a.appendChild(photoTile(it.img, it.name, false));
    var tx = ce('span', 'lks-tx'); tx.appendChild(ce('span', 'lks-nm', it.name || 'Untitled'));
    var sub = it.gone ? 'It was removed or paused by the vendor.' : [it.vendor, it.price].filter(Boolean).join(' · ');
    if (sub) tx.appendChild(ce('span', 'lks-sub', sub));
    a.appendChild(tx);
    var un = ce('button', 'lks-un'); un.type = 'button'; un.innerHTML = icon(BM, 20, true);
    un.setAttribute('aria-label', 'Remove ' + (it.name || 'this item') + ' from Saved');
    un.addEventListener('click', function () {
      items.set(it, false).then(function () {
        drawPanel();
        if (!it.gone) toast('', { title: 'Removed from Saved', action: { label: 'Undo', run: function () { items.set(it, true).then(drawPanel); } } });
      });
    });
    row.appendChild(a); row.appendChild(un); body.appendChild(row);
  }

  function drawSaved() {
    var onAcct = accountMode();
    var n = items.count();
    _panel.appendChild(header('Saved', n ? plural(n, 'item', 'items') + (onAcct ? ', kept on your account' : ', kept on ' + deviceWord()) : ''));
    var body = ce('div', 'lks-body'); _panel.appendChild(body);
    var empty = function () { body.appendChild(ce('p', 'lks-empty', 'Tap the bookmark on any item to keep it here.')); };
    if (onAcct) {
      var wait = ce('p', 'lks-empty', 'Loading your saved items…'); body.appendChild(wait);
      accountRows().then(function (rows) {
        if (!_panel || _mode !== 'saved') return;
        wait.remove();
        if (!rows.length) empty();
        rows.forEach(function (it) { itemRow(it, body); });
        body.appendChild(ce('p', 'lks-note', 'Prices and stock can change. Saving an item does not follow the vendor and sends no email.'));
      }).catch(function () { wait.textContent = 'Your saved items did not load. Try again in a moment.'; });
      return;
    }
    var list = deviceItems();
    if (!list.length) empty();
    list.forEach(function (it) { itemRow(it, body); });
    if (signedIn()) return; // signed in but the account table is not reachable: no account offer
    // For people without an account only (F 2026-12-08).
    var box = ce('div', 'lks-box');
    box.appendChild(ce('b', null, 'Keep these on every device?'));
    box.appendChild(document.createTextNode('Right now they’re only on ' + deviceWord() + '.'));
    var form = ce('form', 'lks-form'); form.setAttribute('novalidate', '');
    var inp = ce('input'); inp.type = 'email'; inp.name = 'lks-email'; inp.autocomplete = 'email'; inp.placeholder = 'Your email';
    inp.setAttribute('aria-label', 'Your email');
    var go = ce('button', 'lks-btn', 'Keep them'); go.type = 'submit';
    form.appendChild(inp); form.appendChild(go);
    var err = ce('div', 'lks-err', 'Add your email, like name@example.com.');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = String(inp.value || '').trim();
      if (!/^[^\s@<>"',;:]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(v)) { err.style.display = 'block'; inp.focus(); return; }
      startSignUp('saved_list', v);
    });
    box.appendChild(form); box.appendChild(err);
    box.appendChild(ce('p', 'lks-note', 'Next you pick a password (or use Google) to make your free account. Your saved items move into it.'));
    var li = ce('button', 'lks-link', 'Already have an account? Log in'); li.type = 'button';
    li.addEventListener('click', startLogIn);
    box.appendChild(li);
    body.appendChild(box);
  }

  // ── header bookmark ────────────────────────────────────────────────────
  function paintNav() {
    var n = items.count();
    var btn = document.getElementById('lok-saved-nav');
    // Shown once something is saved (the phone header row is tight); stays
    // while its own list is open so emptying the list does not pull it away.
    if (!n) { if (btn) { btn.style.display = (_panel && _mode === 'saved') ? '' : 'none'; var b0 = btn.querySelector('.lks-n'); if (b0) b0.textContent = '0'; } return; }
    if (!btn) btn = mountNav();
    if (!btn) return;
    btn.style.display = '';
    var badge = btn.querySelector('.lks-n'); badge.textContent = n > 99 ? '99+' : String(n);
    btn.setAttribute('aria-label', 'Saved items, ' + n);
  }
  function mountNav() {
    if (/^\/vendor-dashboard|^\/admin/.test(location.pathname)) return null;
    var right = document.querySelector('.header-right-side');
    if (!right) return null;
    var btn = ce('button'); btn.id = 'lok-saved-nav'; btn.type = 'button';
    btn.setAttribute('aria-haspopup', 'dialog'); btn.setAttribute('aria-expanded', 'false');
    btn.title = 'Saved';
    btn.innerHTML = icon(BM, 20) + '<span class="lks-n" aria-hidden="true"></span>';
    btn.addEventListener('click', function (e) { e.preventDefault(); openPanel('saved', btn); });
    var heart = document.getElementById('lok-heart-nav');
    if (heart && heart.parentNode === right) right.insertBefore(btn, heart.nextSibling);
    else {
      var anchor = right.querySelector('.lok-acct') || right.querySelector('.hamburger-menu-wrapper, .w-nav-button');
      if (anchor && anchor.parentNode === right) right.insertBefore(btn, anchor); else right.appendChild(btn);
    }
    return btn;
  }

  // ── bookmarks on item cards ────────────────────────────────────────────
  function pageVendor() {
    var v = window.LOKALI_LOADED_VENDOR || {};
    var h1 = document.querySelector('h1');
    return { id: v.id != null ? Number(v.id) : null, name: v.name || (h1 ? clip(h1.textContent, 60) : '') };
  }
  function cardSnap(card) {
    var kind = card.getAttribute('data-item-kind') === 'service' ? 'service' : 'product';
    var nm = card.querySelector('h3, .vl-card-name');
    var im = card.querySelector('img');
    var pe = card.querySelector('.lkp-pr, .vl-card-price'), price = '';
    if (pe) { var c = pe.cloneNode(true); var s = c.querySelector('s'); if (s) s.remove(); price = c.textContent; }
    var u = null; try { u = new URL(card.href, location.href); } catch (e) {}
    var pv = pageVendor();
    return {
      kind: kind, id: Number(card.getAttribute('data-item-id')),
      name: nm ? nm.textContent : '', img: im ? (im.currentSrc || im.src) : '', price: price,
      vendor: pv.name, vid: pv.id, href: u && u.origin === location.origin ? u.pathname + u.search : ''
    };
  }
  function paintMark(btn, on, name) {
    btn.classList.toggle('is-on', !!on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? 'Saved. Tap to remove ' + (name || 'this item') + ' from Saved' : 'Save ' + (name || 'this item'));
    btn.title = on ? 'Saved' : 'Save';
    btn.innerHTML = icon(BM, 17, on);
  }
  function decorateCard(card) {
    if (card.__lksDone) return;
    var id = Number(card.getAttribute('data-item-id')); if (!id) return;
    var host = card.querySelector('.lkp-im, .vl-card-img'); if (!host) return;
    card.__lksDone = true;
    host.classList.add('lks-im-host');
    var kind = card.getAttribute('data-item-kind') === 'service' ? 'service' : 'product';
    var btn = ce('button', 'lks-mark'); btn.type = 'button';
    btn.setAttribute('data-lks-kind', kind); btn.setAttribute('data-lks-id', String(id));
    var name = (card.querySelector('h3, .vl-card-name') || {}).textContent || '';
    paintMark(btn, items.has(kind, id), name);
    btn.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      var snap = cardSnap(card);
      itemTap(snap, btn);
    });
    host.appendChild(btn);
  }
  function itemTap(snap, btn) {
    if (!signedIn() && !storageOk()) { // private browsing: the account is the only place to keep it
      startSignUp('item_save'); return;
    }
    var was = items.has(snap.kind, snap.id);
    items.set(snap, !was).then(function (on) {
      repaintMarks();
      if (on) toast(accountMode() ? 'It is in your list under the bookmark at the top.' : 'Kept on ' + deviceWord() + ', under the bookmark at the top.', {
        title: 'Saved', action: { label: 'See your list', run: function () { var b = document.getElementById('lok-saved-nav'); openPanel('saved', b); } }
      });
    });
  }
  function repaintMarks() {
    var marks = document.querySelectorAll('.lks-mark');
    for (var i = 0; i < marks.length; i++) {
      var m = marks[i], card = m.closest('[data-item-id]');
      paintMark(m, items.has(m.getAttribute('data-lks-kind'), m.getAttribute('data-lks-id')), card ? ((card.querySelector('h3, .vl-card-name') || {}).textContent || '') : '');
    }
    var pb = document.getElementById('lks-pagebtn'), it = window.LOKALI_LOADED_ITEM;
    if (pb && it) paintPageBtn(pb, items.has(it.kind, it.id));
    paintNav();
  }
  var _scanQ = false;
  function scanCards() {
    if (_scanQ) return; _scanQ = true;
    (window.requestAnimationFrame || setTimeout)(function () {
      _scanQ = false;
      var cards = document.querySelectorAll('a[data-item-kind][data-item-id]');
      for (var i = 0; i < cards.length; i++) decorateCard(cards[i]);
    });
  }

  // ── Save button on item pages ──────────────────────────────────────────
  function paintPageBtn(b, on) {
    b.classList.toggle('is-on', !!on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.innerHTML = icon(BM, 18, on) + '<span>' + (on ? 'Saved' : 'Save') + '</span>';
  }
  function mountPageBtn(it) {
    if (!it || !it.id || document.getElementById('lks-pagebtn')) return;
    var b = ce('button', 'lks-pagebtn'); b.id = 'lks-pagebtn'; b.type = 'button';
    paintPageBtn(b, items.has(it.kind, it.id));
    b.addEventListener('click', function () {
      itemTap({ kind: it.kind, id: it.id, name: it.name, img: it.image, price: it.price, vendor: it.vendor, vid: it.vendorId, href: it.href }, b);
    });
    // Under the main button(s) in the contact box: Buy / Inquire stay the one
    // main choice, Save is the quiet second (mockup screen 6).
    var box = document.querySelector('.vd2-box');
    var note = document.getElementById('vd2-note');
    var cta = box && box.querySelector('.vd-cta');
    if (cta && cta.parentNode === box) box.insertBefore(b, cta.nextSibling);
    else if (note && note.parentNode) note.parentNode.insertBefore(b, note);
    else if (box) box.appendChild(b);
    else { var pr = document.getElementById('vd-price'); if (pr && pr.parentNode) pr.parentNode.insertBefore(b, pr.nextSibling); else return; }
  }

  // ── moving the device lists into an account ────────────────────────────
  var _merging = false;
  function maybeMerge() {
    if (_merging || !signedIn()) return;
    var f = follow.list(), it = deviceItems();
    if (!f.length && !it.length) return;
    _merging = true;
    var keep = false; try { keep = sessionStorage.getItem(KEEP_FLAG) === '1'; } catch (e) {}
    if (keep) { doMerge(f, it, true); return; }
    askMerge(f, it);
  }
  function listWords(nf, ni) {
    var bits = [];
    if (nf) bits.push(plural(nf, 'vendor you follow', 'vendors you follow'));
    if (ni) bits.push(plural(ni, 'saved item', 'saved items'));
    return bits.join(' and ');
  }
  function askMerge(f, it) {
    injectCSS();
    var ov = ce('div'); ov.id = 'lok-saved-ask';
    var d = ce('div', 'lks-dlg'); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'lks-ask-h');
    var h = ce('h3', null, 'Add these to your account?'); h.id = 'lks-ask-h';
    d.appendChild(h);
    d.appendChild(ce('p', null, 'Before you logged in, this browser kept ' + listWords(f.length, it.length) + '.'));
    d.appendChild(ce('p', null, 'Either way, the list is then cleared from this browser, so the next person on this device does not see it.'));
    var acts = ce('div', 'lks-acts');
    var no = ce('button', 'lks-btn two', 'Not now'); no.type = 'button';
    var yes = ce('button', 'lks-btn', 'Add them'); yes.type = 'button';
    acts.appendChild(no); acts.appendChild(yes); d.appendChild(acts); ov.appendChild(d);
    function done() { document.removeEventListener('keydown', esc, true); ov.remove(); }
    function esc(e) { if (e.key === 'Escape') { done(); _merging = false; } } // Escape = decide later (nothing cleared)
    document.addEventListener('keydown', esc, true);
    no.addEventListener('click', function () {
      done(); writeList(FOLLOW_KEY, []); writeList(SAVED_KEY, []); _merging = false;
      ga('device_list_moved', { choice: 'not_now', follows: f.length, items: it.length });
      emit('lokali:device-follows-changed', {}); emit('lokali:saved-changed');
    });
    yes.addEventListener('click', function () { done(); doMerge(f, it, false); });
    document.body.appendChild(ov);
    try { yes.focus(); } catch (e) {}
  }
  function doMerge(f, it, fromSignUp) {
    try { sessionStorage.removeItem(KEEP_FLAG); } catch (e) {}
    sb().then(function (c) {
      if (!c) throw new Error('no client');
      var okF = 0, okI = 0, leftF = [], leftI = [];
      var jobs = [];
      f.forEach(function (v) {
        jobs.push(c.from('favorites').insert({ vendors_id: Number(v.id) }).then(function (r) {
          if (!r.error || r.error.code === '23505') okF++; else leftF.push(v);
        }, function () { leftF.push(v); }));
      });
      it.forEach(function (x) {
        var row = {}; row[x.kind === 'service' ? 'services_id' : 'products_id'] = Number(x.id);
        jobs.push(c.from('saved_items').insert(row).then(function (r) {
          if (!r.error || r.error.code === '23505') okI++; else leftI.push(x);
        }, function () { leftI.push(x); }));
      });
      return Promise.all(jobs).then(function () {
        // Keep on the device only what did not make it (e.g. the saved-items
        // table not there yet): nothing a shopper kept is ever silently lost.
        writeList(FOLLOW_KEY, leftF); writeList(SAVED_KEY, leftI);
        ga('device_list_moved', { choice: fromSignUp ? 'signup' : 'add', follows: okF, items: okI });
        _acct = null;
        return loadAccount(true).then(function () {
          try { sessionStorage.removeItem('lokali_pending_fav'); } catch (e) {}
          emit('lokali:favorites-synced'); emit('lokali:saved-changed'); emit('lokali:device-follows-changed', {});
          if (okF || okI) toast('The ' + listWords(okF, okI) + (okF + okI === 1 ? ' is' : ' are') + ' on your account now.' + (okF ? ' You’ll get one email on Thursdays when a vendor you follow posts. You can turn it off in Settings.' : ''), { cls: 'ok', title: 'All set', ms: 8000 });
          _merging = false;
        });
      });
    }).catch(function () { _merging = false; });
  }

  // ── init ───────────────────────────────────────────────────────────────
  function init() {
    injectCSS();
    window.addEventListener('lokali:saved-changed', repaintMarks);
    window.addEventListener('storage', function (e) { if (e.key === SAVED_KEY || e.key === FOLLOW_KEY) { repaintMarks(); if (_panel) drawPanel(); } });
    window.addEventListener('lokali:authed', function () { _acct = null; loadAccount(true).then(function () { repaintMarks(); maybeMerge(); }); });
    document.addEventListener('lokali:item-loaded', function (e) { mountPageBtn(e.detail); });
    if (window.LOKALI_LOADED_ITEM) mountPageBtn(window.LOKALI_LOADED_ITEM);
    scanCards();
    try { new MutationObserver(scanCards).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    paintNav();
    var n = 0, iv = setInterval(function () { paintNav(); if (document.getElementById('lok-saved-nav') || ++n > 20) clearInterval(iv); }, 300);
    loadAccount().then(function () { repaintMarks(); maybeMerge(); });
  }

  window.LokaliSaved = {
    canKeep: storageOk,
    signedIn: signedIn,
    follow: follow,
    items: items,
    openPanel: openPanel,
    closePanel: closePanel,
    startSignUp: startSignUp
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
