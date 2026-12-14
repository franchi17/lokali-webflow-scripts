/**
 * lokali-followers.js - the vendor's Followers page, /vendor-dashboard/followers
 * (Followers release, 2026-09-20; F chose option A: Save IS follow).
 *
 * Free on every plan. Mount: <div id="lok-followers-page"></div>.
 *   1. Follower COUNT (total, new this week, how many get the weekly email). Never
 *      who: a vendor cannot see or export customer emails (F, privacy + consent).
 *   2. "Tell your followers": a 30-second post. Four kinds, matching what vendors
 *      already announce on social: Where I'll be / New item / Orders open / Sold
 *      out. A post shows on the storefront at once, feeds the public weekend page,
 *      and goes out in ONE weekly email (Thursdays) to people who saved the vendor.
 *   3. Your recent posts, with Remove (soft delete).
 * UX rules applied: one primary action per screen, smart defaults (next Saturday,
 * 9 to 1, "every week" one tap), plain words, 44px targets, visible focus, errors
 * that say what to do. No emoji, no em dashes, Plus Jakarta Sans set explicitly.
 * Data: window.LokaliSupabaseAPI.posts (patch_vendor_posts.sql; RLS gates writes).
 */
(function () {
  'use strict';
  if (window.__lokFollowersBooted) return;
  window.__lokFollowersBooted = true;

  var F = "'Plus Jakarta Sans',sans-serif";
  var KINDS = [
    { k: 'where', t: "Where I'll be", ph: 'Anything to add? (optional)  e.g. Bringing the fall flavors' },
    { k: 'new', t: 'New item', ph: 'What is new?  e.g. Fall spiced honey is back' },
    { k: 'orders', t: 'Orders open', ph: 'What can people order, and by when?' },
    { k: 'soldout', t: 'Sold out', ph: 'What sold out, and when is it back?' }
  ];
  var KIND_T = { where: "Where I'll be", 'new': 'New item', orders: 'Orders open', soldout: 'Sold out' };

  function esc(s) { return String(s == null ? '' : s).replace(/[<>&"]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]; }); }

  // Place search (F 2026-12-06 "pull the name of the location from the address ... the same
  // autocomplete we use for a vendor's address"). Google Places, same site key
  // (window.LOKALI_GMAPS_KEY). Typing in the address box lists places AND addresses near The
  // Woodlands; picking a business fills the place name too, picking a street address fills only
  // the address. No key, no Google, or an error: the boxes stay plain text boxes.
  function lokPlaceSearch(addrInput, nameInput) {
    var KEY = (typeof window.LOKALI_GMAPS_KEY === 'string') ? window.LOKALI_GMAPS_KEY.trim() : '';
    if (!addrInput || addrInput.__lokPS) return;
    addrInput.__lokPS = true;
    addrInput.setAttribute('autocomplete', 'off');
    var dd = null, items = [], active = -1, timer = null, token = null, dead = false;
    var BIAS = { center: { lat: 30.1658, lng: -95.4613 }, radius: 40000 };
    function ready() { return window.google && google.maps && google.maps.places && google.maps.places.AutocompleteSuggestion; }
    function load(cb) {
      if (ready()) return cb();
      if (!KEY) return;
      if (!document.querySelector('script[src*="maps.googleapis.com/maps/api/js"]')) {
        var sc = document.createElement('script');
        sc.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(KEY) + '&libraries=places&loading=async';
        sc.async = true; document.head.appendChild(sc);
      }
      var n = 0; (function wait() { if (ready()) return cb(); if (++n < 60) setTimeout(wait, 200); })();
    }
    function hide() { if (dd) dd.style.display = 'none'; active = -1; }
    function place() {
      var r = addrInput.getBoundingClientRect();
      dd.style.left = (r.left + window.scrollX) + 'px'; dd.style.top = (r.bottom + window.scrollY + 6) + 'px'; dd.style.width = r.width + 'px';
    }
    function setActive(i) { items.forEach(function (it, j) { it.row.style.background = j === i ? '#EEE6FD' : '#fff'; it.row.setAttribute('aria-selected', j === i ? 'true' : 'false'); }); active = i; }
    function pick(it) {
      hide();
      var pr = it.s.placePrediction; token = null;
      var p = pr.toPlace();
      p.fetchFields({ fields: ['displayName', 'formattedAddress', 'types'] }).then(function () {
        var addr = String(p.formattedAddress || '').replace(/, USA$/, '');
        var types = p.types || [];
        var isAddr = types.some(function (t) { return /^(street_address|premise|subpremise|route|postal_code|locality|geocode)$/.test(t); });
        addrInput.value = addr.slice(0, 120);
        addrInput.dispatchEvent(new Event('input', { bubbles: true }));
        if (nameInput && !isAddr && p.displayName) {
          nameInput.value = (String(p.displayName).split(',')[0].trim() || String(p.displayName)).slice(0, 80);
          nameInput.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }).catch(function () {
        addrInput.value = String(pr.text && pr.text.text || addrInput.value).slice(0, 120);
        addrInput.dispatchEvent(new Event('input', { bubbles: true }));
      });
    }
    function render(list) {
      if (!dd) {
        dd = document.createElement('div'); dd.setAttribute('role', 'listbox');
        dd.style.cssText = 'position:absolute;z-index:100000;background:#fff;border:1px solid #9478DC;border-radius:12px;overflow:hidden;font-family:"Plus Jakarta Sans",sans-serif;display:none;box-shadow:0 8px 24px rgba(69,65,90,.12);';
        document.body.appendChild(dd);
      }
      dd.innerHTML = ''; items = [];
      (list || []).slice(0, 5).forEach(function (sug) {
        var pr = sug.placePrediction; if (!pr) return;
        var main = pr.mainText ? pr.mainText.text : (pr.text ? pr.text.text : '');
        var sec = pr.secondaryText ? pr.secondaryText.text : '';
        var row = document.createElement('div'); row.setAttribute('role', 'option');
        row.style.cssText = 'min-height:52px;padding:8px 14px;cursor:pointer;border-top:1px solid #E7E1F3;font-size:16px;line-height:1.4;color:#45415A;';
        row.innerHTML = '<span style="font-weight:400;">' + esc(main) + '</span>' + (sec ? '<br><span style="font-size:14px;color:#6E6A85;">' + esc(sec.replace(/, USA$/, '')) + '</span>' : '');
        var it = { row: row, s: sug };
        row.addEventListener('mousedown', function (e) { e.preventDefault(); pick(it); });
        row.addEventListener('mouseenter', function () { setActive(items.indexOf(it)); });
        dd.appendChild(row); items.push(it);
      });
      if (!items.length) return hide();
      items[0].row.style.borderTop = '0';
      var by = document.createElement('div'); by.style.cssText = 'padding:6px 14px;border-top:1px solid #E7E1F3;font-size:12px;color:#6E6A85;text-align:right;'; by.textContent = 'Powered by Google'; dd.appendChild(by);
      place(); dd.style.display = 'block';
    }
    addrInput.addEventListener('input', function (e) {
      if (dead || !e.isTrusted) return;
      var q = addrInput.value.trim();
      if (timer) clearTimeout(timer);
      if (q.length < 3) return hide();
      timer = setTimeout(function () {
        load(function () {
          var P = google.maps.places;
          if (!token) token = new P.AutocompleteSessionToken();
          P.AutocompleteSuggestion.fetchAutocompleteSuggestions({ input: q, sessionToken: token, includedRegionCodes: ['us'], locationBias: BIAS })
            .then(function (res) { if (addrInput.value.trim() === q) render(res && res.suggestions); })
            .catch(function (err) { hide(); if (/denied|not enabled|not authorized|permission|forbidden|api key/i.test(String(err && err.message || err))) dead = true; });
        });
      }, 250);
    });
    addrInput.addEventListener('keydown', function (e) {
      if (!dd || dd.style.display === 'none' || !items.length) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive((active + 1) % items.length); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((active - 1 + items.length) % items.length); }
      else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(items[active]); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hide(); }
    });
    addrInput.addEventListener('blur', function () { setTimeout(hide, 150); });
    window.addEventListener('scroll', function () { if (dd && dd.style.display === 'block') place(); }, true);
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function nextSaturday() {
    var d = new Date(); var add = (6 - d.getDay() + 7) % 7; if (add === 0) add = 7;
    d.setDate(d.getDate() + add);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function localIso(date, time) { var d = new Date(date + 'T' + time + ':00'); return isNaN(d.getTime()) ? null : d.toISOString(); }
  function whenText(p) {
    if (!p.starts_at) return '';
    var s = new Date(p.starts_at);
    var out = s.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) + ', ' +
      s.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(':00', '');
    if (p.ends_at) out += ' to ' + new Date(p.ends_at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(':00', '');
    return out + (p.repeats_weekly ? ', every week' : '');
  }

  // 2026-12-07 redraw (docs/design/dashboard-rest-2026-12/followers): v6 look. No stack of
  // bordered cards; white number boxes with ink numbers; violet only on the one main
  // button (Copy a message while under 10 followers, otherwise Post); chosen kind lavender.
  function css() {
    if (document.getElementById('lkf-css')) return;
    var s = document.createElement('style'); s.id = 'lkf-css';
    var R = '#lok-followers-page ';
    s.textContent = [
      '#lok-followers-page{font-family:' + F + ';color:#45415A;container:lkfpage/inline-size;}',
      R + '*{box-sizing:border-box;font-family:' + F + ';}',
      // number boxes
      R + '.lkf-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;align-items:stretch;}',
      R + '.lkf-stat{background:#fff;border:1px solid #E7E1F3;border-radius:14px;padding:12px 11px 10px;min-width:0;}',
      R + '.lkf-stat .l{font-size:14px;line-height:1.3;font-weight:600;color:#6E6A85;}',
      R + '.lkf-stat b{display:block;font-size:30px;font-weight:800;line-height:1.15;letter-spacing:-.5px;color:#45415A;margin-top:4px;font-variant-numeric:tabular-nums;}',
      R + '.lkf-stat b.w{font-size:16px;line-height:1.3;margin:10px 0 4px;letter-spacing:0;}',
      R + '.lkf-stat .s{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:12px;line-height:1.4;color:#6E6A85;margin-top:4px;}',
      R + '.lkf-stat .sh{display:none;}',
      R + '.lkf-sales{margin:12px 0 0;font-size:14px;line-height:1.5;color:#45415A;}',
      R + '.lkf-sales b{font-weight:700;}',
      // layout: one column; two on a laptop (do left, done right)
      R + '.lkf-cols{display:block;}',
      R + '.lkf-main,' + R + '.lkf-side{min-width:0;}',
      // section heads
      R + '.lkf-h2{font-size:19px;font-weight:800;letter-spacing:-.3px;line-height:1.3;margin:44px 0 0;color:#45415A;}',
      R + '.lkf-sub{font-size:14px;line-height:1.5;color:#6E6A85;margin:6px 0 14px;}',
      R + '.lkf-h2.ruled{padding-bottom:14px;border-bottom:1px solid #E7E1F3;}',
      // get more followers (under 10): the page's one lavender block
      R + '.lkf-grow{background:#EEE6FD;border-radius:16px;padding:24px 22px;margin-top:28px;}',
      R + '.lkf-grow .lab{font-size:14px;font-weight:600;color:#5F5B78;margin:0;}',
      R + '.lkf-grow .big{font-size:26px;font-weight:800;line-height:1.15;letter-spacing:-.5px;color:#45415A;margin:6px 0 10px;max-width:560px;}',
      R + '.lkf-grow .txt{font-size:16px;line-height:1.5;color:#45415A;margin:0;}',
      R + '.lkf-grow .lkf-acts{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin:16px 0 0;}',
      R + '.lkf-grow .lkf-btn{width:100%;}',
      R + '.lkf-grow .lkf-fine{font-size:12px;line-height:1.45;color:#5F5B78;margin:12px 0 0;}',
      R + '.lkf-text{display:inline-flex;align-items:center;min-height:44px;padding:0 4px;font-size:14px;font-weight:600;color:#45415A;text-decoration:none;background:none;border:0;cursor:pointer;}',
      // get more followers (10+): two quiet rows
      R + '.lkf-qa{display:flex;align-items:center;gap:14px;width:100%;min-height:64px;padding:10px 0;border:0;border-bottom:1px solid #E7E1F3;background:none;text-align:left;text-decoration:none;color:#45415A;cursor:pointer;}',
      R + '.lkf-qa .ic{width:40px;height:40px;border-radius:12px;background:#EEE6FD;display:flex;align-items:center;justify-content:center;flex-shrink:0;}',
      R + '.lkf-qa .ic svg{width:22px;height:22px;}',
      R + '.lkf-qa .tx{flex:1 1 auto;min-width:0;}',
      R + '.lkf-qa .t{display:block;font-size:16px;font-weight:600;}',
      R + '.lkf-qa .d{display:block;font-size:14px;color:#6E6A85;margin-top:2px;}',
      R + '.lkf-qa .ar{font-size:19px;color:#6E6A85;}',
      // kind choices
      R + '.lkf-chips{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 4px;}',
      R + '.lkf-chip{font-size:14px;font-weight:600;min-height:44px;padding:0 16px;border-radius:12px;border:1px solid #E7E1F3;background:#fff;color:#45415A;cursor:pointer;}',
      R + '.lkf-chip[aria-pressed="true"]{background:#EEE6FD;border-color:#9478DC;font-weight:700;}',
      R + '.lkf-note{font-size:14px;line-height:1.5;color:#6E6A85;margin:14px 0 0;}',
      // fields
      R + '.lkf-row{display:flex;gap:10px;flex-wrap:wrap;margin:0;}',
      R + '.lkf-f{flex:1 1 140px;display:flex;flex-direction:column;min-width:0;}',
      R + '.lkf-f.wide{flex:1 1 100%;}',
      R + '.lkf-f label{font-size:14px;line-height:1.45;font-weight:600;color:#45415A;margin:20px 0 6px;}',
      R + '.lkf-f label .opt,' + R + '#lkf-count{font-weight:500;color:#6E6A85;}',
      R + '.lkf-in{width:100%;height:48px;font-size:16px;font-weight:400;color:#45415A;background:#fff;border:1px solid #9478DC;border-radius:12px;padding:0 14px;margin:0;}',
      R + 'textarea.lkf-in{height:auto;min-height:104px;resize:vertical;line-height:1.5;padding:12px 14px;}',
      R + '.lkf-in::placeholder{color:#8A84A3;}',
      R + '.lkf-in:focus{outline:none;border-color:#6002EE;box-shadow:0 0 0 3px #E3D6FB;}',
      R + '.lkf-in.bad{border-color:#B0006A;box-shadow:0 0 0 3px #FDE6F2;}',
      R + '.lkf-check{display:flex;align-items:center;gap:12px;min-height:44px;font-size:16px;font-weight:400;color:#45415A;cursor:pointer;margin:12px 0 0;}',
      R + '.lkf-check input{width:22px;height:22px;margin:0;accent-color:#6002EE;flex-shrink:0;}',
      R + '.lkf-foot{display:flex;flex-direction:column;align-items:stretch;gap:12px;margin-top:16px;}',
      R + '.lkf-hint{font-size:14px;line-height:1.5;color:#6E6A85;}',
      R + '.lkf-btn{font-size:16px;font-weight:700;min-height:48px;padding:0 22px;border-radius:12px;border:0;background:#6002EE;color:#fff;cursor:pointer;}',
      R + '.lkf-btn:hover{background:#5200CC;}',
      R + '.lkf-btn[disabled]{opacity:.6;cursor:default;}',
      R + '.lkf-quiet{font-size:14px;font-weight:700;min-height:44px;padding:0 16px;border-radius:12px;border:1px solid #45415A;background:#fff;color:#45415A;cursor:pointer;}',
      R + '.lkf-link{font-size:14px;font-weight:500;color:#6E6A85;background:none;border:0;min-height:44px;padding:0 4px;margin:-12px -4px 0 0;cursor:pointer;justify-self:end;}',
      R + '.lkf-link:hover{color:#45415A;}',
      R + '.lkf-in:focus-visible,' + R + '.lkf-chip:focus-visible,' + R + '.lkf-btn:focus-visible,' + R + '.lkf-quiet:focus-visible,' + R + '.lkf-link:focus-visible,' + R + '.lkf-text:focus-visible,' + R + '.lkf-qa:focus-visible,' + R + '.lkf-check input:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
      R + '.lkf-msg{font-size:14px;line-height:1.45;font-weight:600;color:#B0006A;margin:10px 0 0;}',
      R + '.lkf-msg:focus{outline:none;}',
      // recent posts
      R + '.lkf-post{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:16px;align-items:start;padding:14px 0;border-bottom:1px solid #E7E1F3;}',
      R + '.lkf-pill{display:inline-block;font-size:12px;font-weight:700;line-height:1.5;color:#45415A;background:#EEE6FD;border-radius:6px;padding:2px 8px;}',
      R + '.lkf-post-t{font-size:16px;font-weight:600;line-height:1.45;margin:6px 0 0;overflow-wrap:anywhere;}',
      R + '.lkf-post-s{font-size:14px;line-height:1.45;color:#6E6A85;margin:2px 0 0;overflow-wrap:anywhere;}',
      R + '.lkf-empty{font-size:16px;line-height:1.5;color:#6E6A85;margin:0;padding:16px 0;border-bottom:1px solid #E7E1F3;}',
      R + '.lkf-err{text-align:center;padding:28px 0;}',
      R + '.lkf-err .t{font-size:16px;font-weight:700;margin:0;}',
      R + '.lkf-err .s{font-size:14px;color:#6E6A85;margin:4px 0 14px;}',
      // toast (one on screen; phone bottom, laptop top)
      '.lkf-toast{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);display:none;align-items:center;gap:12px;width:max-content;max-width:min(92vw,380px);background:#fff;color:#45415A;font:600 14px/1.4 ' + F + ';border-radius:14px;padding:12px 16px;box-shadow:0 6px 24px rgba(69,65,90,.18);z-index:9999;}',
      '.lkf-toast .tk{width:28px;height:28px;border-radius:50%;background:#E0F5EB;color:#17634A;display:flex;align-items:center;justify-content:center;flex-shrink:0;}',
      '.lkf-toast .tk svg{width:14px;height:14px;}',
      // copy window when the phone blocks copying (opens from the bottom on phones)
      '.lkf-win-bg{position:fixed;inset:0;background:rgba(69,65,90,.28);z-index:10000;display:flex;align-items:flex-end;justify-content:center;font-family:' + F + ';}',
      '.lkf-win{background:#fff;color:#45415A;width:100%;border-radius:22px 22px 0 0;padding:24px 20px calc(24px + env(safe-area-inset-bottom,0px));}',
      '.lkf-win h3{font-size:19px;font-weight:800;margin:0 0 12px;}',
      '.lkf-win textarea{width:100%;min-height:120px;font:400 16px/1.5 ' + F + ';color:#45415A;border:1px solid #9478DC;border-radius:12px;padding:12px 14px;resize:none;box-sizing:border-box;}',
      '.lkf-win p{font-size:14px;color:#6E6A85;margin:10px 0 14px;}',
      '.lkf-win button{font:700 14px ' + F + ';min-height:44px;padding:0 16px;border-radius:12px;border:1px solid #45415A;background:#fff;color:#45415A;cursor:pointer;}',
      '@media(min-width:600px){',
      R + '.lkf-stat{padding:14px 14px 12px;}',
      R + '.lkf-grow .lkf-btn{width:auto;}',
      R + '.lkf-foot{flex-direction:row;align-items:center;gap:20px;}',
      R + '.lkf-hint{flex:1 1 auto;}',
      '.lkf-win-bg{align-items:center;}',
      '.lkf-win{width:480px;border-radius:20px;padding:28px;}',
      '}',
      '@media(min-width:1180px){' + R + '.lkf-stat b.w{font-size:19px;}}',
      '@media(min-width:992px){',
      '.lkf-toast{bottom:auto;top:24px;}',
      R + '.lkf-grow{padding:32px 36px;}',
      R + '.lkf-grow .big{font-size:34px;letter-spacing:-.9px;}',
      R + '.lkf-row.when .lkf-f{flex:1 1 0;}',
      R + '.lkf-row.when .lkf-f:first-child{flex-grow:1.4;}',
      '@container lkfpage (min-width:860px){',
      R + '.lkf-cols{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(280px,1fr);gap:56px;align-items:start;}',
      R + '.lkf-cols > div > :first-child{margin-top:28px;}',
      '}',
      '}',
      '@media(max-width:599px){',
      R + '.lkf-stat .lg{display:none;}',
      R + '.lkf-stat .sh{display:inline;}',
      R + '.lkf-row.when .lkf-f:first-child{flex-basis:100%;}',
      '}'
    ].join('\n');
    document.head.appendChild(s);
  }

  var SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#45415A" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  var ICON_COPY = SVG + '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 01-1-1V4a1 1 0 011-1h10a1 1 0 011 1v1"/></svg>';
  var ICON_QR = SVG + '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/></svg>';
  var TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';

  // One toast on screen (2026-12-07 redraw): white, a small green tick, the newest replaces the last.
  var toastT;
  function toast(m) {
    var t = document.querySelector('.lkf-toast');
    if (!t) { t = document.createElement('div'); t.className = 'lkf-toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.innerHTML = '<span class="tk">' + TICK + '</span><span></span>';
    t.lastChild.textContent = m; t.style.display = 'flex';
    clearTimeout(toastT); toastT = setTimeout(function () { t.style.display = 'none'; }, 3600);
  }
  function hideToast() { var t = document.querySelector('.lkf-toast'); if (t) t.style.display = 'none'; clearTimeout(toastT); }
  // When the phone blocks copying: a small window with the text selected (was the browser's prompt box).
  function copyWindow(label, text) {
    var bg = document.createElement('div'); bg.className = 'lkf-win-bg';
    bg.innerHTML = '<div class="lkf-win" role="dialog" aria-modal="true" aria-label="' + esc(label) + '"><h3></h3><textarea readonly></textarea><p>The text is already selected. Press and hold to copy.</p><button type="button">Done</button></div>';
    bg.querySelector('h3').textContent = label;
    var ta = bg.querySelector('textarea'); ta.value = text;
    function close() { bg.remove(); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    bg.querySelector('button').addEventListener('click', close);
    bg.addEventListener('click', function (e) { if (e.target === bg) close(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(bg);
    try { ta.focus(); ta.select(); } catch (e) {}
  }

  function Page(mount, vendor, SB) {
    this.mount = mount; this.vendor = vendor; this.SB = SB;
    this.kind = 'where'; this.stats = null; this.posts = []; this.err = '';
    // Under 10 followers the post form starts folded to its four choices; a
    // choice (or arriving with #post, as the dashboard's 'Write a post' links do) opens it.
    this.open = /(^|#)post\b/.test(String(location.hash || ''));
    this.draft = { place_name: '', place: '', date: nextSaturday(), from: '09:00', to: '13:00', weekly: false, body: '' };
    var self = this;
    mount.addEventListener('click', function (e) { self.onClick(e); });
    mount.addEventListener('input', function (e) { self.onInput(e); });
    mount.addEventListener('change', function (e) { self.onInput(e); });
    this.load();
  }
  Page.prototype.load = function () {
    var self = this;
    Promise.all([this.SB.posts.followerStats(), this.SB.posts.forVendor(this.vendor.id, 12)]).then(function (rs) {
      var st = rs[0] && rs[0].data; self.stats = (st && st.ok) ? st : null;
      self.posts = (rs[1] && Array.isArray(rs[1].data)) ? rs[1].data : [];
      self.render();
      self.loadExtras();
    }).catch(function (e) {
      console.warn('[followers] load failed', e);
      self.mount.innerHTML = '<div class="lkf-err"><p class="t">We couldn\u2019t load your followers just now.</p><p class="s">Your posts are safe. Try again in a moment.</p><button type="button" class="lkf-quiet" data-act="reload">Try again</button></div>';
    });
  };
  // F 2026-12-07 (road note 7): two more COUNTS from the server, never who. People who
  // follow by email without an account (the account count leaves them out) and new
  // followers who came from a sale this week (the receipt's "Follow" tick box).
  // Best-effort: the page already drew without them.
  Page.prototype.loadExtras = function () {
    var self = this, A = window.LokaliAuth;
    // The same storefront the account counts came from (a vendor can have two).
    var vid = this.stats && this.stats.vendors_id != null ? this.stats.vendors_id : (this.vendor && this.vendor.id);
    if (!A || typeof A.token !== 'function' || vid == null) return;
    var base = ((window.LOKALI_BILLING_BASE ? String(window.LOKALI_BILLING_BASE) : 'https://lokali-api.vercel.app/api/lokali')).replace(/\/$/, '');
    Promise.resolve().then(function () { return A.token(); }).then(function (jwt) {
      if (!jwt) return null;
      return fetch(base + '/followers/extras?vendors_id=' + encodeURIComponent(vid), { headers: { 'Authorization': 'Bearer ' + jwt } })
        .then(function (r) { return r.ok ? r.json() : null; });
    }).then(function (x) {
      if (!x || typeof x.email_followers !== 'number') return;
      self.extras = { email: x.email_followers, emailNew: Number(x.email_new_7d) || 0, sales: Number(x.from_sales_7d) || 0 };
      self.render();
    }, function () {});
  };
  Page.prototype.onInput = function (e) {
    var k = e.target && e.target.getAttribute && e.target.getAttribute('data-d');
    if (!k) return;
    this.draft[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    var c = document.getElementById('lkf-count');
    if (k === 'body' && c) c.textContent = '\u00b7 ' + (this.draft.body || '').length + ' of 280';
  };
  Page.prototype.onClick = function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-kind],[data-act]') : null;
    if (!t) return;
    var self = this;
    if (t.hasAttribute('data-kind')) {
      this.kind = t.getAttribute('data-kind'); this.err = ''; this.open = true; this.render();
      var again = this.mount.querySelector('[data-kind="' + this.kind + '"]'); if (again) again.focus();
      return;
    }
    var act = t.getAttribute('data-act');
    if (act === 'grow-copy') {
      var url = 'https://www.golokali.com/' + (this.vendor.slug || '') + '?o=1'; // o=1: the storefront greets them with a Follow banner (done-check 2026-11-23)
      var msg = 'Hi! I\u2019m on Lokali now, where neighbors find local businesses. If you liked working with me, tap Follow on my page so you hear when I have something new: ' + url;
      var lab = t.querySelector('.lkf-gl') || t;
      var ok = function () { lab.textContent = 'Copied. Paste it in a text or email'; setTimeout(function () { lab.textContent = 'Copy a message with your link'; }, 3000); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(msg).then(ok, function () { copyWindow('Copy this message:', msg); });
      else copyWindow('Copy this message:', msg);
      return;
    }
    if (act === 'reload') { this.load(); return; }
    if (act === 'post') this.post(t);
    else if (act === 'remove') {
      var id = Number(t.getAttribute('data-id'));
      // Save-and-undo step 1 (F 2026-11-23): the post leaves the list at once with
      // an 8-second Undo; it comes off the storefront when that runs out.
      if (window.LokaliUndo) {
        var idx = -1, gone = null;
        self.posts.forEach(function (p, i) { if (p.id === id) { idx = i; gone = p; } });
        if (!gone) return;
        self.posts = self.posts.filter(function (p) { return p.id !== id; });
        self.render();
        hideToast();   // one message on screen: "Post removed · Undo" replaces "Posted"
        window.LokaliUndo.show({
          text: 'Post removed',
          onUndo: function () { self.posts.splice(Math.max(0, idx), 0, gone); self.render(); },
          onCommit: function () {
            self.SB.posts.remove(id).then(function (res) {
              if (res && res.error) { self.posts.splice(Math.max(0, idx), 0, gone); self.render(); toast('Could not remove that post. Please try again.'); }
              else toast('Removed from your storefront');
            });
          }
        });
        return;
      }
      t.disabled = true;
      this.SB.posts.remove(id).then(function (res) {
        if (res && res.error) { t.disabled = false; toast('Could not remove that post. Please try again.'); return; }
        self.posts = self.posts.filter(function (p) { return p.id !== id; });
        self.render(); toast('Removed from your storefront');
      });
    }
  };
  Page.prototype.post = function (btn) {
    var d = this.draft, self = this, f = { kind: this.kind, body: (d.body || '').trim() };
    if (this.kind === 'where') {
      if (!(d.place || '').trim()) return this.fail('Add where it is, so neighbors can find it on a map.', 'place');
      f.place = d.place.trim();
      f.place_name = (d.place_name || '').replace(/\s+/g, ' ').trim().slice(0, 80) || null;
      f.starts_at = localIso(d.date, d.from);
      f.ends_at = d.to ? localIso(d.date, d.to) : null;
      if (!f.starts_at) return this.fail('Pick a date and a start time.', d.date ? 'from' : 'date');
      if (f.ends_at && Date.parse(f.ends_at) <= Date.parse(f.starts_at)) return this.fail('The end time needs to be after the start time.', 'to');
      if (!d.weekly && Date.parse(f.starts_at) < Date.now() - 3600000) return this.fail('That date has passed. Pick an upcoming one.', 'date');
      f.repeats_weekly = d.weekly === true;
    } else if (!f.body) {
      return this.fail('Write a line for your followers first.', 'body');
    }
    if (f.body.length > 280) return this.fail('Keep it to 280 characters or fewer.', 'body');
    btn.disabled = true;
    this.SB.posts.create(this.vendor.id, f).then(function (res) {
      btn.disabled = false;
      if (res && res.error) {
        var m = String((res.error && res.error.message) || res.error || '');
        return self.fail(/daily limit/i.test(m) ? 'You have reached 10 posts today. Try again tomorrow.' : 'Something went wrong on our end and your post was not saved. Please try again.');
      }
      if (res && res.data) self.posts.unshift(res.data);
      self.draft.body = ''; self.draft.place = ''; self.draft.place_name = ''; self.err = ''; self.errField = '';
      self.render(); toast('Posted. It is on your storefront now.');
    });
  };
  Page.prototype.fail = function (m, field) { this.err = m; this.errField = field || ''; this.render(); var e = document.getElementById('lkf-err'); if (e && e.focus) e.focus(); };

  Page.prototype.render = function () {
    var d = this.draft, k = this.kind, st = this.stats;
    var kd = KINDS.filter(function (x) { return x.k === k; })[0];
    var ex = this.extras || { email: 0, emailNew: 0, sales: 0 };
    // SEC-162 (e): server counts become plain numbers before they are printed.
    var n = (Number(st ? st.followers : 0) || 0) + (Number(ex.email) || 0);
    var nNew = (Number(st ? st.new_7d : 0) || 0) + (Number(ex.emailNew) || 0);
    var nMail = (Number(st ? st.emailable : 0) || 0) + (Number(ex.email) || 0);
    // Account followers who switched the Thursday email off (email-only followers always get it).
    var off = st ? Math.max(0, (Number(st.followers) || 0) - (Number(st.emailable) || 0)) : 0;
    var errField = this.err ? (this.errField || '') : '';
    function bad(f) { return errField === f ? ' bad' : ''; }
    // 2026-12-07 redraw: words instead of zero, short labels on phones.
    function stat(long, short, v, sub) {
      return '<div class="lkf-stat"><div class="l"><span class="lg">' + long + '</span><span class="sh">' + short + '</span></div>' +
        (v ? '<b>' + v + '</b>' : '<b class="w"><span class="lg">None yet</span><span class="sh">None</span></b>') +
        '<div class="s">' + sub + '</div></div>';
    }
    // The page title + sub-line are Webflow's own (Heading 20 + .subheader), like
    // every other dashboard page, so this starts at the numbers.
    var html = '<div class="lkf-stats">' +
        stat('Followers', 'Followers', n, 'in total') +
        stat('New this week', 'New', nNew, 'since Monday') +
        stat('Hear from you', 'Thursday email', nMail, 'on Thursday' + (off ? ' · ' + off + ' turned emails off' : '')) +
      '</div>' +
      (Number(ex.sales) > 0 ? '<p class="lkf-sales"><b>' + Number(ex.sales) + '</b> new ' + (ex.sales === 1 ? 'follower' : 'followers') + ' from your sales this week. They followed you right after buying.</p>' : '');
    // Left column = do (grow block under 10 followers, then the form); right = done.
    html += '<div class="lkf-cols"><div class="lkf-main">';
    // One-page changes 2026-11-23 (team review 'Bring your customers in'): until
    // 10 followers, a block on how to get them sits above the post form.
    var folded = n < 10 && !this.open && !this.err;
    if (n < 10) html += '<div class="lkf-grow"><p class="lab">Get more followers</p>' +
      '<p class="big">The people who already buy from you are the easiest followers to get.</p>' +
      '<p class="txt">Send them your page, or put your QR code at the counter. Every Thursday, your followers get one email with your posts and anything new you add.</p>' +
      '<div class="lkf-acts"><button type="button" class="' + (folded ? 'lkf-btn' : 'lkf-quiet') + '" data-act="grow-copy"><span class="lkf-gl">Copy a message with your link</span></button>' +
      '<a class="lkf-text" href="/vendor-dashboard/marketing">Your QR codes ›</a></div>' +
      '<p class="lkf-fine">This steps aside once you have 10 followers.</p></div>';
    html += '<h2 class="lkf-h2">Tell your followers</h2><p class="lkf-sub">' + (folded ? 'Pick what it is about and the form opens. It takes about thirty seconds.' : 'Pick what it is about. It takes about thirty seconds.') + '</p>' +
      '<div class="lkf-chips" role="group" aria-label="Kind of update">' + KINDS.map(function (x) {
        return '<button type="button" class="lkf-chip" data-kind="' + x.k + '" aria-pressed="' + (!folded && x.k === k ? 'true' : 'false') + '">' + esc(x.t) + '</button>';
      }).join('') + '</div>';
    if (!folded) {
    if (k === 'where') {
      html += '<p class="lkf-note">For markets and pop-ups you are going to, including ones another vendor on Lokali hosts. Hosting your own, with a guest list or tickets? That is an Event.</p>' +
        '<div class="lkf-row"><div class="lkf-f wide"><label for="lkf-place">Where is it?</label><input class="lkf-in' + bad('place') + '" id="lkf-place" data-d="place" maxlength="120" placeholder="Start typing a place or an address" value="' + esc(d.place) + '"></div></div>' +
        '<div class="lkf-row"><div class="lkf-f wide"><label for="lkf-pname">Name of the place <span class="opt">(optional)</span></label><input class="lkf-in" id="lkf-pname" data-d="place_name" maxlength="80" placeholder="Fills in when you pick from the list. You can also type it." value="' + esc(d.place_name) + '"></div></div>' +
        '<div class="lkf-row when">' +
          '<div class="lkf-f"><label for="lkf-date">Date</label><input class="lkf-in' + bad('date') + '" type="date" id="lkf-date" data-d="date" value="' + esc(d.date) + '"></div>' +
          '<div class="lkf-f"><label for="lkf-from">From</label><input class="lkf-in' + bad('from') + '" type="time" id="lkf-from" data-d="from" value="' + esc(d.from) + '"></div>' +
          '<div class="lkf-f"><label for="lkf-to">To</label><input class="lkf-in' + bad('to') + '" type="time" id="lkf-to" data-d="to" value="' + esc(d.to) + '"></div>' +
        '</div>' +
        '<label class="lkf-check"><input type="checkbox" id="lkf-weekly" data-d="weekly"' + (d.weekly ? ' checked' : '') + '>I am there every week at this time</label>';
    }
    html += '<div class="lkf-row"><div class="lkf-f wide"><label for="lkf-body">' + (k === 'where' ? 'Note' : 'Your update') + ' <span id="lkf-count">· ' + (d.body || '').length + ' of 280</span></label>' +
      '<textarea class="lkf-in' + bad('body') + '" id="lkf-body" data-d="body" maxlength="280" placeholder="' + esc(kd.ph) + '">' + esc(d.body) + '</textarea></div></div>' +
      (this.err ? '<p class="lkf-msg" id="lkf-err" role="alert" tabindex="-1">' + esc(this.err) + '</p>' : '') +
      '<div class="lkf-foot"><span class="lkf-hint">Shows on your storefront now. Included in Thursday\'s weekly email to your followers.</span>' +
      '<button type="button" class="lkf-btn" data-act="post">Post</button></div>';
    }
    html += '</div><div class="lkf-side">';

    html += '<h2 class="lkf-h2 ruled">Your recent posts</h2>';
    if (!this.posts.length) html += '<p class="lkf-empty">Nothing posted yet. A good first one: where you will be this week.</p>';
    else html += this.posts.map(function (p) {
      var title = p.kind === 'where' ? ([p.place_name, p.place].filter(Boolean).join(' · ')) : (p.body || '');
      var sub = p.kind === 'where' ? [whenText(p), p.body || ''].filter(Boolean).join(' · ') : '';
      return '<div class="lkf-post"><div style="min-width:0"><span class="lkf-pill">' + esc(KIND_T[p.kind] || 'Update') + '</span>' +
        '<p class="lkf-post-t">' + esc(title) + '</p>' + (sub ? '<p class="lkf-post-s">' + esc(sub) + '</p>' : '') + '</div>' +
        '<button type="button" class="lkf-link" data-act="remove" data-id="' + p.id + '" aria-label="Remove this post">Remove</button></div>';
    }).join('');
    // 10+ followers: the grow tips stay as two quiet rows instead of disappearing.
    if (n >= 10) html += '<h2 class="lkf-h2 ruled">Get more followers</h2>' +
      '<button type="button" class="lkf-qa" data-act="grow-copy"><span class="ic">' + ICON_COPY + '</span><span class="tx"><span class="t lkf-gl">Copy a message with your link</span><span class="d">For customers you already know</span></span><span class="ar" aria-hidden="true">›</span></button>' +
      '<a class="lkf-qa" href="/vendor-dashboard/marketing"><span class="ic">' + ICON_QR + '</span><span class="tx"><span class="t">Your QR codes</span><span class="d">For the counter and your market table</span></span><span class="ar" aria-hidden="true">›</span></a>';
    html += '</div></div>';
    this.mount.innerHTML = html;
    lokPlaceSearch(document.getElementById('lkf-place'), document.getElementById('lkf-pname'));
  };

  function boot() {
    var mount = document.getElementById('lok-followers-page');
    var SB = window.LokaliSupabaseAPI;
    if (!mount || !SB || !SB.vendors || !SB.posts) return;
    css();
    SB.vendors.me().then(function (r) {
      var vendor = r && r.data;
      if (!vendor || !vendor.id) return; // not a vendor / signed out: lokali-dashboard.js owns the redirect
      new Page(mount, vendor, SB);
    });
  }
  var tries = 0;
  function start() {
    // The page embed can run before the footer's client tag: wait for it, up to ~30s.
    if (!window.LokaliSupabaseReady) { if (++tries < 200) setTimeout(start, 150); return; }
    window.LokaliSupabaseReady.then(function () {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
    });
  }
  start();
})();
