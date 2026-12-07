/**
 * Lokali — vendor dashboard "Events" page (#261, F 2026-11-23, mockup
 * docs/design/event-tickets-2026-11/mockup-v3.html screens 1, 2 and 8).
 *
 * Load AFTER the sitewide bundle (window.LokaliSupabase, LokaliAuth, LokaliAPI,
 * LokaliSupabaseAPI). Self-mounting into <div id="lok-events-page"></div>;
 * no-op if absent.
 *
 *   List      upcoming + past events: date tile, countdown, fullness bar, views
 *             (event_view_counts, patch_event_views.sql), Share / Guest list /
 *             Edit / Run it again; side column with a month calendar and
 *             "What neighbors see" (2026-11-25 redesign)
 *   Form      one column: name, photo, date, start + end, price, tickets
 *             available, where (from the profile), refund rule (3 choices);
 *             "More options": about, lineup (link someone on Lokali or type a
 *             name), waitlist switch, most tickets one person can buy
 *   Share     right after saving: the event's link, a QR code, an Instagram
 *             Story card (1080 x 1920 PNG)
 *   Door      vendor_event_guests: find a name, Mark here (with Undo), print or
 *             download, Cancel event and refund everyone
 *
 * Writes go straight to vendor_events / vendor_event_lineup under the owner's
 * database rules (patch_event_tickets.sql). Money moves only through the
 * server: checkout/event-cancel (refunds) and checkout/event-waitlist (notify
 * after adding tickets).
 */
(function () {
  'use strict';
  var ROOT_ID = 'lok-events-page';
  var BASE = ((window.LOKALI_BILLING_BASE ? String(window.LOKALI_BILLING_BASE) : 'https://lokali-api.vercel.app/api/lokali')).replace(/\/$/, '');
  var TZ = 'America/Chicago';
  var SELF_SRC = (document.currentScript && document.currentScript.src) || '';

  function $(sel, r) { return (r || document).querySelector(sel); }
  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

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
        dd.style.cssText = 'position:absolute;z-index:100000;background:#fff;border:1px solid #E7E1F3;border-radius:12px;overflow:hidden;font-family:"Plus Jakarta Sans",sans-serif;display:none;box-shadow:0 8px 24px rgba(69,65,90,.10);';
        document.body.appendChild(dd);
      }
      dd.innerHTML = ''; items = [];
      (list || []).slice(0, 5).forEach(function (sug) {
        var pr = sug.placePrediction; if (!pr) return;
        var main = pr.mainText ? pr.mainText.text : (pr.text ? pr.text.text : '');
        var sec = pr.secondaryText ? pr.secondaryText.text : '';
        var row = document.createElement('div'); row.setAttribute('role', 'option');
        row.style.cssText = 'padding:10px 14px;min-height:44px;cursor:pointer;border-top:1px solid #E7E1F3;font-size:14px;line-height:1.4;color:#45415A;';
        row.innerHTML = '<b style="font-weight:700;">' + esc(main) + '</b>' + (sec ? '<br><span style="font-size:12px;color:#6E6A85;">' + esc(sec.replace(/, USA$/, '')) + '</span>' : '');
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
  function money(c) { var d = (Number(c) || 0) / 100; return '$' + d.toLocaleString('en-US', { minimumFractionDigits: (d % 1) ? 2 : 0, maximumFractionDigits: 2 }); }
  function tm(d) { return d.toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).toLowerCase().replace(/[  ]/g, ' ').replace(':00', ''); }
  function when(s, e) {
    var a = new Date(s); if (isNaN(a)) return '';
    var day = a.toLocaleDateString('en-US', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric' });
    if (!e) return day + ' · ' + tm(a);
    var x = tm(a), y = tm(new Date(e));
    return day + ' · ' + (x.slice(-2) === y.slice(-2) ? x.slice(0, -3) : x) + ' to ' + y;
  }

  // Central-time wall clock <-> UTC ISO (the inputs are local to the event).
  function tzOffsetMin(utcMs) {
    var p = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(utcMs));
    var g = {}; p.forEach(function (x) { g[x.type] = x.value; });
    var asUtc = Date.UTC(+g.year, +g.month - 1, +g.day, +g.hour % 24, +g.minute);
    return (asUtc - utcMs) / 60000;
  }
  function toIso(dateStr, timeStr) {
    var d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr || ''), t = /^(\d{2}):(\d{2})$/.exec(timeStr || '');
    if (!d || !t) return null;
    var guess = Date.UTC(+d[1], +d[2] - 1, +d[3], +t[1], +t[2]);
    var off = tzOffsetMin(guess);
    var ms = guess - off * 60000;
    var off2 = tzOffsetMin(ms);           // second pass handles the DST edge
    if (off2 !== off) ms = guess - off2 * 60000;
    return new Date(ms).toISOString();
  }
  function fromIso(iso) {
    if (!iso) return { date: '', time: '' };
    var p = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(iso));
    var g = {}; p.forEach(function (x) { g[x.type] = x.value; });
    return { date: g.year + '-' + g.month + '-' + g.day, time: (('0' + (+g.hour % 24)).slice(-2)) + ':' + g.minute };
  }

  function client() {
    if (window.LokaliSupabase && typeof window.LokaliSupabase.from === 'function') return Promise.resolve(window.LokaliSupabase);
    return Promise.resolve(window.LokaliSupabaseReady).then(function () { return window.LokaliSupabase; });
  }
  function jwt() {
    var A = window.LokaliAuth;
    if (!A || typeof A.token !== 'function') return Promise.reject(new Error('no auth'));
    return Promise.resolve().then(function () { return A.token(); });
  }
  function post(path, body) {
    return jwt().then(function (t) {
      if (!t) throw new Error('Not signed in');
      return fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + t }, body: JSON.stringify(body || {}) });
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (d) { return { ok: res.ok, status: res.status, data: d || {} }; });
    }, function () { return { ok: false, status: 0, data: { error: 'network' } }; });
  }

  function styles() {
    if (document.getElementById('lkea-css')) return;
    var s = document.createElement('style'); s.id = 'lkea-css';
    // Redraw 2026-12-07 (v6 design, drawing docs/design/dashboard-rest-2026-12/events):
    // rows with thin lines instead of boxed cards, ink #45415A, violet only for the one
    // main button, lavender #EEE6FD for the next event's date tile, 44px taps, type 32/19/16/14/12.
    s.textContent = [
      '#' + ROOT_ID + ',#' + ROOT_ID + ' *,.lkea-ovl,.lkea-ovl *,.lkea-toast,.lkea-toast *{box-sizing:border-box;font-family:"Plus Jakarta Sans",-apple-system,sans-serif;}',
      '#' + ROOT_ID + '{container:lkea/inline-size;color:#45415A;font-size:16px;line-height:1.5;}',
      '#' + ROOT_ID + ' p{margin:0;}',
      '#' + ROOT_ID + ' button:focus-visible,#' + ROOT_ID + ' a:focus-visible,#' + ROOT_ID + ' summary:focus-visible,.lkea-ovl button:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
      '.lkea-top{display:flex;justify-content:space-between;align-items:flex-end;gap:16px 24px;flex-wrap:wrap;margin:0 0 28px;}',
      '.lkea-top > div{flex:1 1 320px;}',
      '.lkea-h1{font-size:32px;line-height:1.08;font-weight:800;letter-spacing:-.9px;color:#45415A;margin:0;}',
      '@container lkea (max-width:599px){.lkea-h1{font-size:28px;letter-spacing:-1px;}}',
      '.lkea-intro{font-size:16px;color:#6E6A85;margin:10px 0 0 !important;line-height:1.5;max-width:640px !important;}',
      '.lkea-h2{margin:44px 0 12px;font-size:19px;line-height:1.3;font-weight:800;letter-spacing:-.3px;color:#45415A;}',
      // a form / share / door screen: one column, no box around it
      '.lkea-card{background:none;border:0;border-radius:0;padding:0;margin:0;}',
      '.lkea-form{max-width:640px;}',
      '.lkea-soft{background:#FDE6F2;border-radius:16px;padding:20px 22px;margin:28px 0 0;max-width:640px;color:#45415A;}',
      '.lkea-soft .lkea-t{color:#B0006A;font-size:14px;}',
      '.lkea-t{font-size:16px;font-weight:700;color:#45415A;margin:0 0 2px;}',
      '.lkea-m{font-size:14px;color:#6E6A85;margin:0;line-height:1.5;}',
      '.lkea-acts{display:flex;gap:8px 10px;flex-wrap:wrap;align-items:center;margin-top:14px;}',
      '.lkea-btn{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:12px;border:0;background:#6002EE;color:#fff;font-weight:700;font-size:16px;cursor:pointer;text-decoration:none;white-space:nowrap;}',
      '.lkea-btn:hover{background:#5200CC;}',
      '.lkea-btn[disabled]{opacity:.6;cursor:default;}',
      '.lkea-btn2{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;border-radius:12px;border:1px solid #45415A;background:#fff;color:#45415A;font-weight:700;font-size:14px;cursor:pointer;text-decoration:none;white-space:nowrap;}',
      '.lkea-btn2[disabled]{opacity:.6;cursor:default;}',
      '.lkea-link{display:inline-flex;align-items:center;min-height:44px;border:0;background:none;color:#45415A;font-weight:600;font-size:14px;cursor:pointer;padding:0 4px;text-decoration:none;}',
      '.lkea-link.rose{color:#B0006A;}',
      '.lkea-back{margin:-10px 0 6px -4px;}',
      '.lkea-danger{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:12px;border:0;background:#B0006A;color:#fff;font-weight:700;font-size:16px;cursor:pointer;}',
      '.lkea-lbl{display:block;font-size:14px;font-weight:600;color:#45415A;margin:20px 0 6px;}',
      '.lkea-lbl .soft{font-weight:500;color:#6E6A85;}',
      '.lkea-in{display:block;width:100%;min-height:48px;border:1px solid #9478DC;border-radius:12px;padding:0 14px;font-size:16px;color:#45415A;background:#fff;text-overflow:ellipsis;}.lkea-in:focus{outline:none;border-color:#6002EE;box-shadow:0 0 0 3px #E3D6FB;}',
      '.lkea-in.lkea-bad{border-color:#B0006A;box-shadow:0 0 0 3px #FDE6F2;}',
      'textarea.lkea-in{min-height:104px;padding:12px 14px;line-height:1.5;}',
      '.lkea-g3,.lkea-g2{display:grid;gap:0 12px;grid-template-columns:1fr 1fr;}',
      '.lkea-g3 > :first-child{grid-column:1 / -1;}',
      '@container lkea (min-width:600px){.lkea-g3{grid-template-columns:1.4fr 1fr 1fr;}.lkea-g3 > :first-child{grid-column:auto;}}',
      '.lkea-chips{display:flex;gap:8px;flex-wrap:wrap;}',
      '.lkea-chip{min-height:44px;padding:0 16px;border-radius:12px;border:1px solid #E7E1F3;background:#fff;color:#45415A;font-size:14px;font-weight:600;cursor:pointer;}',
      '.lkea-chip.on{background:#EEE6FD;border-color:#9478DC;color:#45415A;font-weight:700;}',
      '.lkea-photo{display:flex;align-items:center;gap:14px;}',
      '.lkea-photo img{width:72px;height:72px;border-radius:12px;object-fit:cover;background:#EEE6FD;}',
      '.lkea-note16{font-size:16px;color:#45415A;margin:0;}',
      '.lkea-banner{background:#EEE6FD;border-radius:16px;padding:16px 20px;font-size:16px;color:#45415A;margin:20px 0 0 !important;}',
      // folds (More options, Past and canceled): a 56px row with lines, chevron turns when open
      '.lkea-more{border-top:1px solid #E7E1F3;border-bottom:1px solid #E7E1F3;margin-top:28px;}',
      '.lkea-more summary{list-style:none;cursor:pointer;color:#45415A;font-weight:700;font-size:16px;min-height:56px;display:flex;align-items:center;justify-content:space-between;gap:12px;}',
      '.lkea-more summary::-webkit-details-marker{display:none;}',
      '.lkea-more summary .soft{font-weight:500;color:#6E6A85;}',
      '.lkea-more summary .lkea-chev{flex:none;width:24px;height:24px;display:flex;align-items:center;justify-content:center;color:#6E6A85;transition:transform .2s;}',
      '.lkea-more[open] summary .lkea-chev{transform:rotate(180deg);}',
      '.lkea-more .lkea-sh{font-size:14px;font-weight:600;color:#45415A;}',
      '.lkea-more .lkea-sh::before{content:"Show";}.lkea-more[open] .lkea-sh::before{content:"Hide";}',
      '.lkea-more > :last-child{margin-bottom:16px;}',
      '.lkea-more .lkea-list .lkea-ev:last-child{border-bottom:0;}',
      '.lkea-lu{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 6px;}',
      '.lkea-lu [data-n]{flex:1 1 100%;}',
      '.lkea-lu [data-r]{flex:1 1 140px;}',
      '.lkea-sw{display:flex;align-items:center;gap:12px;font-size:16px;font-weight:400;color:#45415A;margin:12px 0 0;min-height:44px;cursor:pointer;}',
      '.lkea-sw input{width:22px;height:22px;margin:0;accent-color:#45415A;}',
      '.lkea-err{font-size:14px;font-weight:600;color:#B0006A;margin:10px 0 0 !important;}',
      '.lkea-ok{font-size:14px;color:#45415A;font-weight:600;margin:10px 0 0;}',
      '.lkea-ok::before{content:"\\2713";color:#17634A;font-weight:800;margin-right:6px;}',
      // the door list
      '.lkea-row{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:60px;border-bottom:1px solid #E7E1F3;font-size:16px;color:#45415A;}',
      '.lkea-rows{border-top:1px solid #E7E1F3;margin-top:12px;}',
      '.lkea-here{min-height:44px;padding:0 16px;border-radius:12px;border:1px solid #45415A;background:#fff;color:#45415A;font-weight:700;font-size:14px;cursor:pointer;white-space:nowrap;}',
      '.lkea-here.on{background:#EEE6FD;border-color:#EEE6FD;color:#45415A;}',
      '.lkea-herect{font-size:19px;font-weight:800;color:#45415A;white-space:nowrap;}',
      '.lkea-toast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);background:#fff;color:#45415A;border:0;border-radius:14px;padding:12px 16px;font-size:14px;line-height:1.35;display:flex;gap:12px;align-items:center;z-index:99999;box-shadow:0 6px 24px rgba(69,65,90,.18);max-width:calc(100vw - 32px);}',
      '.lkea-toast button{border:0;background:none;color:#45415A;font-weight:700;cursor:pointer;font-size:14px;min-height:44px;padding:0 4px;margin:-12px 0;}',
      '.lkea-share{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:20px;max-width:520px;}',
      '.lkea-share img{width:100%;border-radius:14px;border:1px solid #E7E1F3;background:#fff;display:block;}',
      '.lkea-cap{font-size:14px;color:#6E6A85;text-align:center;margin-top:6px !important;}',
      '.lkea-pick{border:1px solid #E7E1F3;border-radius:12px;margin:4px 0 8px;background:#fff;}',
      '.lkea-pick button{display:block;width:100%;min-height:44px;text-align:left;border:0;background:none;padding:10px 12px;font-size:14px;color:#45415A;cursor:pointer;}',
      '.lkea-pick button:hover{background:#EEE6FD;}',
      // list: rows, date tile, bar, add tile, side column (calendar, What neighbors see)
      '.lkea-cols{display:block;}',
      '.lkea-side{display:flex;flex-direction:column;gap:16px;margin-top:44px;}',
      '@container lkea (min-width:900px){#' + ROOT_ID + '.lkea-lv .lkea-cols{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(300px,1fr);gap:56px;align-items:start;}#' + ROOT_ID + '.lkea-lv .lkea-side{margin-top:0;position:sticky;top:24px;}}',
      '.lkea-list{border-top:1px solid #E7E1F3;}',
      '.lkea-ev{display:flex;gap:16px;align-items:flex-start;padding:20px 0;border-bottom:1px solid #E7E1F3;scroll-margin:90px;transition:background .3s;}',
      '.lkea-ev.lkea-flash{background:#EEE6FD;}',
      '.lkea-evb{flex:1;min-width:0;}',
      '.lkea-evb .lkea-m{margin-top:2px;}',
      '.lkea-cd{color:#45415A;font-weight:700;}',
      '.lkea-dt{flex:none;width:64px;border:1px solid #E7E1F3;border-radius:14px;background:#fff;color:#45415A;text-align:center;padding:6px 0 8px;display:flex;flex-direction:column;line-height:1.15;}',
      '.lkea-dt-m,.lkea-dt-w{font-size:12px;font-weight:600;color:#6E6A85;}',
      '.lkea-dt-d{font-size:30px;font-weight:800;letter-spacing:-.5px;line-height:1.1;}',
      '.lkea-dt.next{background:#EEE6FD;border-color:#EEE6FD;}.lkea-dt.next .lkea-dt-m,.lkea-dt.next .lkea-dt-w{color:#5F5B78;}',
      '.lkea-past .lkea-dt-d{color:#6E6A85;}',
      '.lkea-bar{height:6px;border-radius:3px;background:#EEE6FD;margin:10px 0 6px;overflow:hidden;max-width:320px;}',
      '.lkea-bar i{display:block;height:100%;background:#9478DC;border-radius:3px;transition:width .4s;}',
      '.lkea-sold{color:#45415A !important;}',
      '.lkea-addtile{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;width:100%;min-height:72px;border:1.5px dashed #9478DC;border-radius:16px;background:#fff;color:#45415A;padding:16px;cursor:pointer;margin:16px 0 0;font-size:16px;font-weight:700;text-align:center;}',
      '.lkea-addtile span{font-size:14px;font-weight:500;color:#6E6A85;line-height:1.45;}',
      'button.lkea-addtile:hover{background:#FAF8FE;}',
      '.lkea-addtile.first{padding:28px 20px;gap:8px;cursor:default;margin-top:0;}',
      '.lkea-addtile.first b{font-size:19px;font-weight:800;}',
      '.lkea-addtile.first .lkea-btn{margin-top:8px;}',
      '.lkea-sc{background:none;border:0;padding:0;}',
      '.lkea-st{font-size:19px;font-weight:800;color:#45415A;margin:0 0 12px;letter-spacing:-.3px;}',
      '.lkea-how{list-style:none;margin:0;padding:0;border-top:1px solid #E7E1F3;counter-reset:lkh;}',
      '.lkea-how li{display:flex;gap:12px;padding:14px 0;border-bottom:1px solid #E7E1F3;font-size:16px;line-height:1.5;color:#45415A;counter-increment:lkh;}',
      '.lkea-how li::before{content:counter(lkh);width:26px;height:26px;border-radius:50%;background:#EEE6FD;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:center;flex:none;}',
      '.lkea-cal{background:#fff;border:1px solid #E7E1F3;border-radius:16px;padding:16px;}',
      '.lkea-cal-h{display:flex;justify-content:space-between;align-items:center;margin:0;font-size:16px;font-weight:700;color:#45415A;}',
      '.lkea-cal-h button{width:44px;height:44px;border-radius:12px;border:1px solid #E7E1F3;background:#fff;color:#45415A;font-size:20px;cursor:pointer;line-height:1;}',
      '.lkea-cal-h button[disabled]{opacity:.35;cursor:default;}',
      '.lkea-cal-g{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:0;text-align:center;font-size:14px;color:#45415A;margin-top:8px;}',
      '.lkea-cal-g>*{height:44px;display:flex;align-items:center;justify-content:center;padding:0;border:0;background:none;font-size:14px;color:#45415A;}',
      '.lkea-cal-g i{width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-style:normal;}',
      '.lkea-cal-w{font-weight:600;color:#6E6A85;font-size:12px;}',
      '.lkea-cal-t i{box-shadow:inset 0 0 0 1.5px #45415A;font-weight:700;}',
      '.lkea-cal-e{cursor:pointer;min-width:44px;}',
      '.lkea-cal-e i{background:#EEE6FD;font-weight:800;}',
      '.lkea-cal .lkea-m{margin-top:8px;}',
      // sky blue = what shoppers see (preview only, never on anything the vendor taps)
      '.lkea-sky{background:#E6EFFB;border-radius:16px;padding:20px;color:#1D4E9E;}',
      '.lkea-sky .lkea-st{color:#1D4E9E;font-size:14px;font-weight:600;letter-spacing:0;margin:0;}',
      '.lkea-skycard{background:#fff;border-radius:12px;padding:12px;display:flex;gap:12px;align-items:flex-start;margin-top:10px;}',
      '.lkea-skycard .lkea-dt{background:#E6EFFB;border:0;width:56px;}',
      '.lkea-skycard .lkea-dt *{color:#1D4E9E;}.lkea-skycard .lkea-dt-d{font-size:24px;}',
      '.lkea-skybtn{display:inline-block;margin-top:8px;background:#1D4E9E;color:#fff;border-radius:999px;padding:6px 14px;font-size:12px;font-weight:700;}',
      '.lkea-sky .lkea-link{color:#1D4E9E;padding:0;}',
      '.lkea-nv{max-width:720px;}',
      // window (cancel / remove): centred on a laptop, rises from the bottom on a phone
      '.lkea-ovl{position:fixed;inset:0;z-index:100000;background:rgba(69,65,90,.28);display:flex;align-items:center;justify-content:center;padding:20px;}',
      '.lkea-dlg{width:480px;max-width:100%;background:#fff;border-radius:20px;box-shadow:0 16px 48px rgba(69,65,90,.25);padding:28px;color:#45415A;}',
      '.lkea-dlg h3{margin:0;font-size:19px;line-height:1.3;font-weight:800;color:#45415A;}',
      '.lkea-dlg p{margin:10px 0 0;font-size:16px;line-height:1.5;}',
      '.lkea-dlg .lkea-acts{margin-top:22px;justify-content:flex-end;}',
      '.lkea-dlg .lkea-btn2{min-height:48px;}',
      '@media (max-width:599px){.lkea-ovl{align-items:flex-end;padding:0;}.lkea-dlg{width:100%;border-radius:22px 22px 0 0;padding:24px 20px 32px;}.lkea-dlg .lkea-acts{flex-direction:column;align-items:stretch;}.lkea-dlg .lkea-acts > *{width:100%;}}',
      '@media(min-width:1200px){',
      '  #' + ROOT_ID + '.lkea-nv{max-width:720px !important;margin-left:0;margin-right:auto;}',
      '}',
      '@container lkea (max-width:599px){.lkea-ev{gap:12px;}.lkea-dt{width:56px;}.lkea-dt-d{font-size:26px;}.lkea-full{width:100%;}.lkea-acts .lkea-btn.lkea-full{width:100%;}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  var V = null;          // the signed-in storefront
  var root = null;

  function vendorLive() { return !!(V && V.checkout_enabled && V.stripe_charges_enabled && V.stripe_account_id); }
  function eventLink(ev) { return 'https://www.golokali.com/' + (V && V.slug ? V.slug : '') + '#event-' + ev.id; }

  // ── list ─────────────────────────────────────────────────────────────────────
  // 2026-11-25 redesign (F: "needs more? a calendar? super wide"; five-expert
  // review docs/design/events-page-2026-11/): each card gets a tear-off date
  // tile, "In 3 days", a fullness bar and "12 people looked"; Share is the main
  // button; "Run it again" copies an event. On a laptop the list sits beside a
  // side column: a small month calendar, "What neighbors see" (sky blue = the
  // shopper's view) and the card-payments note. On a phone the side column
  // drops below the list.
  var VIEWS = null;      // { "<events_id>": { views, link, opened } } for this storefront

  function ymd(d) {
    var p = new Intl.DateTimeFormat('en-US', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
    var g = {}; p.forEach(function (x) { g[x.type] = x.value; });
    return g.year + '-' + g.month + '-' + g.day;
  }
  function dayDiff(a, b) { return Math.round((Date.parse(a + 'T12:00:00Z') - Date.parse(b + 'T12:00:00Z')) / 864e5); }
  function countdown(ev) {
    var now = Date.now(), st = new Date(ev.starts_at).getTime(), en = ev.ends_at ? new Date(ev.ends_at).getTime() : st + 2 * 36e5;
    if (st <= now && now < en) return 'Happening now';
    var n = dayDiff(ymd(new Date(st)), ymd(new Date(now)));
    if (n <= 0) return 'Today';
    if (n === 1) return 'Tomorrow';
    if (n < 14) return 'In ' + n + ' days';
    return 'In ' + Math.round(n / 7) + ' weeks';
  }
  function timeRange(ev) {
    var a = new Date(ev.starts_at); if (isNaN(a)) return '';
    if (!ev.ends_at) return tm(a);
    var x = tm(a), y = tm(new Date(ev.ends_at));
    return (x.slice(-2) === y.slice(-2) ? x.slice(0, -3) : x) + ' to ' + y;
  }
  function priceWord(ev) { return ev.price_cents === 0 ? 'Free' : money(ev.price_cents); }
  function dateTile(ev, next) {
    var d = new Date(ev.starts_at);
    return '<div class="lkea-dt' + (next ? ' next' : '') + '" aria-hidden="true"><span class="lkea-dt-m">' + esc(d.toLocaleDateString('en-US', { timeZone: TZ, month: 'short' })) + '</span>' +
      '<span class="lkea-dt-d">' + esc(d.toLocaleDateString('en-US', { timeZone: TZ, day: 'numeric' })) + '</span>' +
      '<span class="lkea-dt-w">' + esc(d.toLocaleDateString('en-US', { timeZone: TZ, weekday: 'short' })) + '</span></div>';
  }

  function showList(flash) {
    root.innerHTML = ''; root.className = 'lkea-lv';
    var top = document.createElement('div'); top.className = 'lkea-top';
    top.innerHTML = '<div><h1 class="lkea-h1">Events</h1><p class="lkea-intro">For things you host: your own class, workshop, show or market, with a guest list or tickets. Going to a market someone else runs? Tell your followers instead, under Followers, Where I\'ll be.</p></div>' +
      '<button type="button" class="lkea-btn2" data-add>Add an event</button>';
    root.appendChild(top);
    top.querySelector('[data-add]').addEventListener('click', function () { showForm(null); });
    // F 2026-12-07 ('same with events'): while the dashed Add tile sits right under the
    // heading (0 to 2 upcoming events) it is the one Add; the top button stays for 3+.
    // Hidden while loading so it doesn't flash; a failed load shows it again.
    var topAdd = top.querySelector('[data-add]'); topAdd.style.visibility = 'hidden';
    if (flash) { var f = document.createElement('p'); f.className = 'lkea-ok'; f.setAttribute('role', 'status'); f.style.margin = '-12px 0 16px'; f.textContent = flash; root.appendChild(f); }
    var cols = document.createElement('div'); cols.className = 'lkea-cols';
    var main = document.createElement('div'); main.className = 'lkea-main';
    var side = document.createElement('div'); side.className = 'lkea-side';
    cols.appendChild(main); cols.appendChild(side); root.appendChild(cols);
    var box = document.createElement('div'); box.innerHTML = '<p class="lkea-m">Loading your events</p>';
    main.appendChild(box);
    client().then(function (c) {
      return Promise.all([
        c.from('vendor_events').select('*').eq('vendors_id', V.id).is('deleted_at', null).order('starts_at', { ascending: true }),
        c.rpc('event_view_counts', { p_vendors_id: V.id }).then(function (r) { return (r && !r.error && r.data) ? r.data : {}; }, function () { return {}; })
      ]);
    }).then(function (out) {
      var r = out[0]; VIEWS = out[1] || {};
      var rows = (r && !r.error && r.data) ? r.data : [];
      box.innerHTML = '';
      var now = Date.now();
      var up = rows.filter(function (x) { return new Date(x.ends_at || x.starts_at).getTime() + 3 * 36e5 > now && !x.canceled_at; });
      var past = rows.filter(function (x) { return up.indexOf(x) < 0; });
      topAdd.style.visibility = ''; topAdd.style.display = up.length <= 2 ? 'none' : '';
      if (up.length) {
        var list = document.createElement('div'); list.className = 'lkea-list';
        // the soonest event gets the lavender date tile and the one violet Share button
        up.forEach(function (ev, i) { list.appendChild(eventCard(ev, false, i === 0)); });
        box.appendChild(list);
      }
      var add;
      if (up.length) {
        add = document.createElement('button'); add.type = 'button'; add.className = 'lkea-addtile';
        add.innerHTML = '<b>+ Add another event</b>';
        add.addEventListener('click', function () { showForm(null); });
      } else {
        // No events yet: the dashed tile holds the screen's one violet button.
        add = document.createElement('div'); add.className = 'lkea-addtile first';
        add.innerHTML = '<b>Your first event</b><span>A class, a workshop, an opening night. Free, or with tickets.</span>' +
          '<button type="button" class="lkea-btn">+ Add your first event</button>';
        $('button', add).addEventListener('click', function () { showForm(null); });
      }
      box.appendChild(add);
      if (!up.length) {
        var how = document.createElement('div');
        how.innerHTML = '<h2 class="lkea-h2">How it works</h2><ol class="lkea-how">' +
          '<li><span><b>Add your event.</b> Name, date, free or with tickets.</span></li>' +
          '<li><span><b>Share it.</b> You get a link, a QR code and an Instagram Story picture.</span></li>' +
          '<li><span><b>Welcome your guests.</b> Their names are on your guest list at the door.</span></li></ol>';
        box.appendChild(how);
      }
      if (past.length) {
        var d = document.createElement('details'); d.className = 'lkea-more'; d.style.marginTop = '16px';
        d.innerHTML = '<summary><span>Past and canceled <span class="soft">\u00b7 ' + past.length + '</span></span><span class="lkea-sh" aria-hidden="true"></span></summary>';
        var pl = document.createElement('div'); pl.className = 'lkea-list';
        past.reverse().forEach(function (ev) { pl.appendChild(eventCard(ev, true)); });
        d.appendChild(pl);
        box.appendChild(d);
      }
      drawSide(side, up);
    }).catch(function () { topAdd.style.visibility = ''; topAdd.style.display = ''; box.innerHTML = '<p class="lkea-err">We could not load your events. Try again in a moment.</p>'; drawSide(side, []); });
  }

  function drawSide(side, up) {
    side.innerHTML = '';
    // Redraw 2026-12-07: "How it works" sits under the first-event tile (main column).
    if (up.length) side.appendChild(miniCalendar(up));
    var next = up[0];
    var sky = document.createElement('div'); sky.className = 'lkea-sky';
    var free = next ? next.price_cents === 0 : true;
    var btnWord = !next ? 'Get tickets' : !free && !vendorLive() ? 'Ticket sales open soon' : free ? 'Reserve my spot' : 'Get tickets';
    sky.innerHTML = '<p class="lkea-st">What neighbors see' + (next ? '' : ' <span style="font-weight:500;">(an example)</span>') + '</p>' +
      '<div class="lkea-skycard">' + (next ? dateTile(next) : '<div class="lkea-dt" aria-hidden="true"><span class="lkea-dt-m">Dec</span><span class="lkea-dt-d">12</span><span class="lkea-dt-w">Sat</span></div>') +
      '<div style="min-width:0;"><p class="lkea-t" style="font-size:14px;">' + esc(next ? next.title : 'Holiday card workshop') + '</p>' +
      '<p class="lkea-m">' + esc(next ? timeRange(next) + ' · ' + priceWord(next) : '2 to 4 pm · $25') + '</p>' +
      '<span class="lkea-skybtn">' + esc(btnWord) + '</span></div></div>' +
      '<p class="lkea-m" style="color:#1D4E9E;margin-top:10px;">It shows on your storefront, and on the This week page once that opens.</p>' +
      (V && V.slug ? '<a class="lkea-link" href="/' + esc(V.slug) + (next ? '#event-' + esc(next.id) : '') + '" target="_blank" rel="noopener">See it on your storefront \u203a</a>' : '');
    side.appendChild(sky);
    if (!vendorLive()) {
      var n = document.createElement('div'); n.className = 'lkea-sc';
      n.innerHTML = '<p class="lkea-st" style="margin-top:12px;">Paid tickets</p><p class="lkea-note16">Free events work right away. For paid tickets, turn on card payments first. It takes about 10 minutes.</p>' +
        '<div class="lkea-acts"><a class="lkea-btn2" href="/vendor-dashboard/settings#lokali-checkout">Turn on card payments</a></div>';
      side.appendChild(n);
    }
  }

  function miniCalendar(up) {
    var byDay = {};
    up.forEach(function (ev) { var k = ymd(new Date(ev.starts_at)); (byDay[k] = byDay[k] || []).push(ev); });
    var today = ymd(new Date());
    var y = +today.slice(0, 4), m = +today.slice(5, 7) - 1;
    var minY = y, minM = m;
    var wrap = document.createElement('div'); wrap.className = 'lkea-cal';
    function draw() {
      var label = new Date(Date.UTC(y, m, 15)).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' });
      var startDow = new Date(Date.UTC(y, m, 1)).getUTCDay();
      var days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      var atMin = (y === minY && m === minM);
      var html = '<div class="lkea-cal-h"><button type="button" data-p aria-label="Previous month"' + (atMin ? ' disabled' : '') + '>&#8249;</button><b>' + esc(label) + '</b><button type="button" data-n aria-label="Next month">&#8250;</button></div><div class="lkea-cal-g">';
      ['S', 'M', 'T', 'W', 'T', 'F', 'S'].forEach(function (w) { html += '<span class="lkea-cal-w">' + w + '</span>'; });
      for (var i = 0; i < startDow; i++) html += '<span></span>';
      for (var dd = 1; dd <= days; dd++) {
        var k = y + '-' + ('0' + (m + 1)).slice(-2) + '-' + ('0' + dd).slice(-2);
        var evs = byDay[k];
        if (evs) html += '<button type="button" class="lkea-cal-e" data-k="' + k + '" title="' + esc(evs.map(function (e) { return e.title; }).join(', ')) + '" aria-label="' + dd + ': ' + esc(evs.map(function (e) { return e.title; }).join(', ')) + '"><i>' + dd + '</i></button>';
        else html += '<span' + (k === today ? ' class="lkea-cal-t" aria-label="Today"' : '') + '><i>' + dd + '</i></span>';
      }
      html += '</div>';
      var inMonth = up.filter(function (e) { return ymd(new Date(e.starts_at)).slice(0, 7) === k.slice(0, 7); }).length;
      html += '<p class="lkea-m">' + (inMonth ? (inMonth === 1 ? '1 event' : inMonth + ' events') + ' this month' : 'Nothing this month. Your next one is ' + esc(new Date(up[0].starts_at).toLocaleDateString('en-US', { timeZone: TZ, month: 'long', day: 'numeric' })) + '.') + '</p>';
      wrap.innerHTML = html;
      var p = wrap.querySelector('[data-p]'), n = wrap.querySelector('[data-n]');
      if (p && !atMin) p.addEventListener('click', function () { m--; if (m < 0) { m = 11; y--; } draw(); });
      n.addEventListener('click', function () { m++; if (m > 11) { m = 0; y++; } draw(); });
      wrap.querySelectorAll('[data-k]').forEach(function (b) {
        b.addEventListener('click', function () {
          var ev = byDay[b.getAttribute('data-k')][0], el = document.getElementById('lkea-ev-' + ev.id);
          if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('lkea-flash'); setTimeout(function () { el.classList.remove('lkea-flash'); }, 1600); }
        });
      });
    }
    draw();
    return wrap;
  }

  function eventCard(ev, past, next) {
    var c = document.createElement('div'); c.className = 'lkea-ev' + (past ? ' lkea-past' : ''); c.id = 'lkea-ev-' + ev.id;
    var unit = ev.price_cents === 0 ? 'spots' : 'tickets';
    var v = VIEWS && VIEWS[String(ev.id)] ? Number(VIEWS[String(ev.id)].views) || 0 : 0;
    c.innerHTML = dateTile(ev, next) +
      '<div class="lkea-evb"><p class="lkea-t">' + esc(ev.title) + (ev.canceled_at ? ' <span class="lkea-m" style="display:inline;">· canceled</span>' : '') + '</p>' +
      '<p class="lkea-m">' + (past ? '' : '<b class="lkea-cd">' + esc(countdown(ev)) + '</b> · ') + esc(timeRange(ev)) + ' · ' + esc(priceWord(ev)) + ' · ' + esc([ev.place_name, ev.place].filter(Boolean).join(', ')) + '</p>' +
      (past ? '' : '<div class="lkea-bar" aria-hidden="true"><i data-fill style="width:0%"></i></div>') +
      '<p class="lkea-m lkea-sold" data-sold style="margin-top:' + (past ? '4' : '0') + 'px;">' + esc(ev.capacity) + ' ' + unit + '</p>' +
      '<div class="lkea-acts">' + (past ? '' : '<button type="button" class="' + (next ? 'lkea-btn' : 'lkea-btn2') + '" data-s>Share with your customers</button>') +
      '<button type="button" class="lkea-btn2" data-g>Guest list</button>' +
      (past ? '' : '<button type="button" class="lkea-link" data-e>Edit</button>') +
      '<button type="button" class="lkea-link" data-a>Run it again</button></div></div>';
    c.querySelector('[data-g]').addEventListener('click', function () { showGuests(ev); });
    c.querySelector('[data-a]').addEventListener('click', function () { showForm(ev, true); });
    if (!past) {
      c.querySelector('[data-e]').addEventListener('click', function () { showForm(ev); });
      c.querySelector('[data-s]').addEventListener('click', function () { showShare(ev, false); });
    }
    client().then(function (cl) { return cl.rpc('event_tickets_taken', { p_events_id: ev.id }); }).then(function (r) {
      if (r && !r.error && typeof r.data === 'number') {
        var taken = r.data, line = taken + ' of ' + ev.capacity + ' ' + unit + ' taken';
        if (v > 0) line = (v === 1 ? '1 person looked' : v + ' people looked') + ' · ' + (taken === 1 ? '1 coming' : taken + ' coming') + ' · ' + (Math.max(0, ev.capacity - taken)) + ' ' + unit + ' left';
        $('[data-sold]', c).textContent = line;
        var fill = $('[data-fill]', c); if (fill) fill.style.width = Math.max(taken ? 4 : 0, Math.min(100, Math.round(taken * 100 / Math.max(1, ev.capacity)))) + '%';
      }
    }).catch(function () {});
    return c;
  }

  // ── add / edit ───────────────────────────────────────────────────────────────
  function showForm(ev, again) {
    var isNew = !ev || !!again;
    var srcId = again && ev ? ev.id : null;
    if (again && ev) ev = { title: ev.title, description: ev.description, photo_url: ev.photo_url, starts_at: ev.starts_at, ends_at: ev.ends_at, place: ev.place, place_name: ev.place_name || null, price_cents: ev.price_cents, capacity: ev.capacity, max_per_buyer: ev.max_per_buyer, guest_refund: ev.guest_refund, waitlist_enabled: ev.waitlist_enabled, event_kind: ev.event_kind || null };
    ev = ev || { title: '', description: '', photo_url: '', starts_at: null, ends_at: null, place: V.address || V.business_name || '', place_name: '', price_cents: null, capacity: null, max_per_buyer: 10, guest_refund: '2d', waitlist_enabled: true };
    var s = fromIso(ev.starts_at), e = fromIso(ev.ends_at);
    root.innerHTML = ''; root.className = 'lkea-nv';
    var back = document.createElement('button'); back.type = 'button'; back.className = 'lkea-link lkea-back'; back.textContent = '\u2039 Back to events';
    back.addEventListener('click', function () { showList(); });
    root.appendChild(back);
    var f = document.createElement('div'); f.className = 'lkea-card lkea-form';
    f.innerHTML = '<h1 class="lkea-h1">' + (again ? 'Run it again' : isNew ? 'Add an event' : 'Edit event') + '</h1>' +
      '<label class="lkea-lbl" for="lkea-title">Event name</label><input class="lkea-in" id="lkea-title" maxlength="120" placeholder="Opening night: new work">' +
      '<span class="lkea-lbl">Photo</span><div class="lkea-photo"><img data-ph alt="" style="' + (ev.photo_url ? '' : 'display:none;') + '"><label class="lkea-btn2" style="cursor:pointer;">' + (ev.photo_url ? 'Change photo' : 'Add a photo') + '<input type="file" accept="image/*" data-file style="display:none;"></label></div>' +
      '<div class="lkea-g3"><div><label class="lkea-lbl" for="lkea-date">Date</label><input class="lkea-in" id="lkea-date" type="date"></div>' +
      '<div><label class="lkea-lbl" for="lkea-start">Starts</label><input class="lkea-in" id="lkea-start" type="time" step="900"></div>' +
      '<div><label class="lkea-lbl" for="lkea-end">Ends <span class="soft">(optional)</span></label><input class="lkea-in" id="lkea-end" type="time" step="900"></div></div>' +
      '<span class="lkea-lbl">Tickets</span><div class="lkea-chips" data-kind><button type="button" class="lkea-chip" data-v="paid">Paid</button><button type="button" class="lkea-chip" data-v="free">Free</button></div>' +
      // price and tickets available side by side (Free: the price goes, "Spots available" stays)
      '<div class="lkea-g2"><div data-paidprice><label class="lkea-lbl" for="lkea-price">Ticket price, in dollars</label><input class="lkea-in" id="lkea-price" type="number" inputmode="decimal" min="1" step="0.01" placeholder="25"></div>' +
        '<div><label class="lkea-lbl" for="lkea-cap" data-caplbl>Tickets available</label><input class="lkea-in" id="lkea-cap" type="number" inputmode="numeric" min="1" max="2000" step="1" placeholder="40"></div></div>' +
      '<div data-paidonly>' +
        '<span class="lkea-lbl" id="lkea-ek-lbl">What kind of event is this?</span><div class="lkea-chips" data-ek role="group" aria-labelledby="lkea-ek-lbl">' +
          '<button type="button" class="lkea-chip" data-v="class">A class or workshop</button><button type="button" class="lkea-chip" data-v="show">A show, party or night out</button>' +
          '<button type="button" class="lkea-chip" data-v="market">A market or fair</button><button type="button" class="lkea-chip" data-v="charity">A fundraiser for a registered charity</button></div>' +
        '<p class="lkea-m" style="margin-top:6px;">Sales tax on tickets depends on the kind of event, so we ask once.</p></div>' +
      '<p class="lkea-m" data-freenote style="display:none;margin-top:6px;">No card, no Lokali fee. Guests reserve with their name and email, confirm by email, and land on the same guest list.</p>' +
      '<label class="lkea-lbl" for="lkea-place">Where is it?</label><input class="lkea-in" id="lkea-place" maxlength="120" placeholder="Start typing a place or an address">' +
      '<label class="lkea-lbl" for="lkea-pname">Name of the place <span class="soft">(optional)</span></label><input class="lkea-in" id="lkea-pname" maxlength="80" placeholder="Fills in when you pick from the list. You can also type it.">' +
      '<span class="lkea-lbl">If you cancel the event</span><p class="lkea-note16" data-cancelnote>Everyone gets a full refund, with one button.</p>' +
      '<div data-paidonly2><span class="lkea-lbl">If a guest can\'t come</span><div class="lkea-chips" data-refund>' +
        '<button type="button" class="lkea-chip" data-v="none">No refunds</button><button type="button" class="lkea-chip" data-v="2d">Up to 2 days before</button><button type="button" class="lkea-chip" data-v="7d">Up to 7 days before</button></div></div>' +
      '<details class="lkea-more"' + (isNew ? '' : ' open') + '><summary><span>More options <span class="soft">\u00b7 about, lineup, waitlist</span></span>' +
        '<span class="lkea-chev" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></span></summary>' +
        '<label class="lkea-lbl" for="lkea-desc">About this event <span class="soft">(optional)</span></label><textarea class="lkea-in" id="lkea-desc" maxlength="1000" placeholder="What guests can expect"></textarea>' +
        '<span class="lkea-lbl">Lineup <span class="soft">(optional)</span></span><div data-lineup></div>' +
        '<button type="button" class="lkea-link" data-addp>Add a person</button>' +
        '<p class="lkea-m">Pick someone on Lokali to link their page, or type any name.</p>' +
        '<label class="lkea-sw"><input type="checkbox" data-wait> Start a waitlist if it sells out</label>' +
        '<label class="lkea-lbl" for="lkea-max">Most tickets one person can buy</label><input class="lkea-in" id="lkea-max" type="number" min="1" max="20" step="1">' +
      '</details>' +
      '<div class="lkea-acts" style="margin-top:24px;"><button type="button" class="lkea-btn lkea-full" data-save>' + (isNew ? 'Save and share' : 'Save changes') + '</button></div><div data-msg role="alert"></div>' +
      (isNew ? '' : '<div class="lkea-acts" style="border-top:1px solid #E7E1F3;margin-top:24px;padding-top:8px;"><button type="button" class="lkea-link rose" data-remove>Remove this event</button></div>');
    root.appendChild(f);

    $('#lkea-title', f).value = ev.title || '';
    $('#lkea-desc', f).value = ev.description || '';
    $('#lkea-date', f).value = again ? '' : s.date; $('#lkea-start', f).value = s.time; $('#lkea-end', f).value = e.time;
    if (again) {
      var hint = document.createElement('p'); hint.className = 'lkea-banner';
      hint.textContent = 'Everything is copied from last time. Pick the new date, check the rest, and save.';
      $('.lkea-h1', f).insertAdjacentElement('afterend', hint);
      setTimeout(function () { try { $('#lkea-date', f).focus(); } catch (x) {} }, 50);
    }
    $('#lkea-price', f).value = ev.price_cents ? (ev.price_cents / 100) : '';
    $('#lkea-cap', f).value = ev.capacity || '';
    $('#lkea-place', f).value = ev.place || '';
    $('#lkea-pname', f).value = ev.place_name || '';
    lokPlaceSearch($('#lkea-place', f), $('#lkea-pname', f));
    $('#lkea-max', f).value = ev.max_per_buyer || 10;
    $('[data-wait]', f).checked = ev.waitlist_enabled !== false;
    var refund = ev.guest_refund || '2d';
    function drawRefund() { f.querySelectorAll('[data-refund] .lkea-chip').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v') === refund); }); }
    f.querySelectorAll('[data-refund] .lkea-chip').forEach(function (b) { b.addEventListener('click', function () { refund = b.getAttribute('data-v'); drawRefund(); }); });
    drawRefund();
    // Event kind (paid events only): decides later whether Texas sales tax applies to the tickets (patch_event_kind.sql).
    var evKind = ev.event_kind || null;
    function drawEk() { f.querySelectorAll('[data-ek] .lkea-chip').forEach(function (b) { var on = b.getAttribute('data-v') === evKind; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); }
    f.querySelectorAll('[data-ek] .lkea-chip').forEach(function (b) { b.addEventListener('click', function () { evKind = b.getAttribute('data-v'); drawEk(); }); });
    drawEk();
    // #261 free events: Paid / Free. An event with tickets or spots taken can't switch (the database refuses too).
    var kind = ((!isNew || again) && ev.price_cents === 0) ? 'free' : 'paid';
    function drawKind() {
      f.querySelectorAll('[data-kind] .lkea-chip').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-v') === kind); });
      $('[data-paidonly]', f).style.display = kind === 'free' ? 'none' : '';
      $('[data-paidprice]', f).style.display = kind === 'free' ? 'none' : '';
      $('[data-paidonly2]', f).style.display = kind === 'free' ? 'none' : '';
      $('[data-freenote]', f).style.display = kind === 'free' ? '' : 'none';
      $('[data-caplbl]', f).textContent = kind === 'free' ? 'Spots available' : 'Tickets available';
      $('[data-cancelnote]', f).textContent = kind === 'free' ? 'Everyone with a spot gets an email, with one button.' : 'Everyone gets a full refund, with one button.';
    }
    f.querySelectorAll('[data-kind] .lkea-chip').forEach(function (b) { b.addEventListener('click', function () { kind = b.getAttribute('data-v'); drawKind(); }); });
    drawKind();

    var photo = ev.photo_url || '';
    var ph = $('[data-ph]', f);
    if (photo) ph.src = photo;
    $('[data-file]', f).addEventListener('change', function (evt) {
      var file = evt.target.files && evt.target.files[0];
      if (!file) return;
      var msg = $('[data-msg]', f); msg.innerHTML = '<p class="lkea-m">Uploading your photo</p>';
      var S = window.LokaliSupabaseAPI && window.LokaliSupabaseAPI.storage;
      if (!S) { msg.innerHTML = '<p class="lkea-err">Photo upload isn\'t ready yet. Reload the page and try again.</p>'; return; }
      S.uploadImage(V.id, 'showcase', file).then(function (r) {
        if (r && r.data && r.data.url) { photo = r.data.url; ph.src = photo; ph.style.display = ''; msg.innerHTML = ''; }
        else msg.innerHTML = '<p class="lkea-err">' + esc((r && r.error && r.error.message) || 'The photo did not upload. Try another one?') + '</p>';
      });
    });

    // lineup rows
    var lineup = [], removedIds = [];
    var luBox = $('[data-lineup]', f);
    function drawLineup() {
      luBox.innerHTML = '';
      lineup.forEach(function (p, i) {
        var row = document.createElement('div');
        row.innerHTML = '<div class="lkea-lu"><input class="lkea-in" placeholder="Name" aria-label="Name" maxlength="80" data-n><input class="lkea-in" placeholder="What they do" aria-label="What they do" maxlength="80" data-r><input class="lkea-in" placeholder="7 pm" aria-label="Time" maxlength="40" data-t style="flex:0 0 88px;"><button type="button" class="lkea-link" data-x aria-label="Remove">Remove</button></div>' +
          '<div class="lkea-m" data-linked style="margin:-2px 0 8px;"></div><div class="lkea-pick" data-pick style="display:none;"></div>';
        var n = $('[data-n]', row), r = $('[data-r]', row), t = $('[data-t]', row), linked = $('[data-linked]', row), pick = $('[data-pick]', row);
        n.value = p.name || ''; r.value = p.role || ''; t.value = p.time_label || '';
        function drawLinked() { linked.innerHTML = p.linked_vendors_id ? 'Linked to their Lokali page · <button type="button" class="lkea-link" data-unlink>Unlink</button>' : ''; var u = $('[data-unlink]', linked); if (u) u.addEventListener('click', function () { p.linked_vendors_id = null; drawLinked(); }); }
        drawLinked();
        var timer = null;
        n.addEventListener('input', function () {
          p.name = n.value;
          clearTimeout(timer);
          var q = n.value.trim();
          if (q.length < 3) { pick.style.display = 'none'; return; }
          timer = setTimeout(function () {
            client().then(function (c) {
              return c.from('vendors').select('id,business_name,slug').eq('is_active', true).eq('is_approved', true).ilike('business_name', '%' + q.replace(/[%_,()]/g, ' ') + '%').limit(5);
            }).then(function (res) {
              var hits = (res && res.data) ? res.data.filter(function (x) { return x.id !== V.id; }) : [];
              if (!hits.length) { pick.style.display = 'none'; return; }
              pick.innerHTML = hits.map(function (x) { return '<button type="button" data-id="' + esc(x.id) + '">Link ' + esc(x.business_name) + ' on Lokali</button>'; }).join('');
              pick.style.display = '';
              pick.querySelectorAll('button').forEach(function (b, k) {
                b.addEventListener('click', function () { p.linked_vendors_id = hits[k].id; if (!p.name) { p.name = hits[k].business_name; n.value = p.name; } pick.style.display = 'none'; drawLinked(); });
              });
            }).catch(function () {});
          }, 300);
        });
        r.addEventListener('input', function () { p.role = r.value; });
        t.addEventListener('input', function () { p.time_label = t.value; });
        $('[data-x]', row).addEventListener('click', function () { if (p.id) removedIds.push(p.id); lineup.splice(i, 1); drawLineup(); });
        luBox.appendChild(row);
      });
    }
    $('[data-addp]', f).addEventListener('click', function () { if (lineup.length < 20) { lineup.push({ name: '', role: '', time_label: '', linked_vendors_id: null }); drawLineup(); } });
    if (!isNew || srcId) {
      client().then(function (c) { return c.from('vendor_event_lineup').select('*').eq('events_id', srcId || ev.id).order('sort_order'); })
        .then(function (r) {
          lineup = (r && r.data) ? r.data : [];
          if (srcId) lineup = lineup.map(function (p) { return { name: p.name, role: p.role, time_label: p.time_label, linked_vendors_id: p.linked_vendors_id }; });
          drawLineup();
        }).catch(function () {});
    }

    var rm = $('[data-remove]', f);
    if (rm) rm.addEventListener('click', function () {
      client().then(function (c) { return c.rpc('event_tickets_taken', { p_events_id: ev.id }); }).then(function (r) {
        var taken = (r && typeof r.data === 'number') ? r.data : 0;
        if (taken > 0) {
          $('[data-msg]', f).innerHTML = '<div class="lkea-soft" style="margin-top:16px;"><p class="lkea-note16">' + taken + ' tickets are already sold. To call it off, open the Guest list and use "Cancel event and refund everyone".</p>' +
            '<div class="lkea-acts"><button type="button" class="lkea-btn2" data-openg>Open the guest list</button></div></div>';
          var og = $('[data-openg]', f); if (og) og.addEventListener('click', function () { showGuests(ev); });
          return null;
        }
        return confirmBox('Remove "' + ev.title + '"?', 'It comes off your page and the This week page.', 'Remove', 'Keep it').then(function (yes) {
        if (!yes) return null;
        return client().then(function (c) { return c.from('vendor_events').update({ deleted_at: new Date().toISOString() }).eq('id', ev.id); }).then(function (u) {
          if (u && u.error) throw u.error;
          showList('Event removed.');
        });
        });
      }).catch(function () { $('[data-msg]', f).innerHTML = '<p class="lkea-err">That did not work. Try again in a moment.</p>'; });
    });

    $('[data-save]', f).addEventListener('click', function () {
      var msg = $('[data-msg]', f); msg.innerHTML = '';
      var title = $('#lkea-title', f).value.replace(/\s+/g, ' ').trim();
      var starts = toIso($('#lkea-date', f).value, $('#lkea-start', f).value);
      var endT = $('#lkea-end', f).value;
      var ends = endT ? toIso($('#lkea-date', f).value, endT) : null;
      if (starts && ends && new Date(ends) <= new Date(starts)) ends = new Date(new Date(ends).getTime() + 864e5).toISOString(); // ends after midnight
      var price = kind === 'free' ? 0 : Math.round(parseFloat($('#lkea-price', f).value) * 100);
      var cap = parseInt($('#lkea-cap', f).value, 10);
      var place = $('#lkea-place', f).value.replace(/\s+/g, ' ').trim();
      var placeName = $('#lkea-pname', f).value.replace(/\s+/g, ' ').trim().slice(0, 80) || null;
      var max = Math.max(1, Math.min(20, parseInt($('#lkea-max', f).value, 10) || 10));
      var problem = !title ? 'Add the event name.' : !starts ? 'Add the date and start time.' : (isNew && new Date(starts) < new Date()) ? 'That start time has already passed.'
        : (kind === 'paid' && !(price >= 100)) ? 'Add a ticket price of at least $1, or choose Free.' : price > 100000 ? 'Ticket price can be up to $1,000.' : (kind === 'paid' && !evKind) ? 'Choose what kind of event this is.'
        : !(cap >= 1 && cap <= 2000) ? 'Add how many tickets are available (1 to 2,000).' : !place ? 'Add where it is.' : '';
      f.querySelectorAll('.lkea-bad').forEach(function (x) { x.classList.remove('lkea-bad'); x.removeAttribute('aria-invalid'); });
      if (problem) {
        msg.innerHTML = '<p class="lkea-err">' + esc(problem) + '</p>';
        // the field at fault gets the rose edge and the page scrolls to it
        var badId = { 'Add the event name.': 'lkea-title', 'Add the date and start time.': 'lkea-date', 'That start time has already passed.': 'lkea-date',
          'Add a ticket price of at least $1, or choose Free.': 'lkea-price', 'Ticket price can be up to $1,000.': 'lkea-price',
          'Add how many tickets are available (1 to 2,000).': 'lkea-cap', 'Add where it is.': 'lkea-place' }[problem];
        var bad = badId && document.getElementById(badId);
        if (bad) { bad.classList.add('lkea-bad'); bad.setAttribute('aria-invalid', 'true'); try { bad.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (x) {} }
        return;
      }
      var row = { title: title, description: $('#lkea-desc', f).value.trim() || null, photo_url: photo || null, starts_at: starts, ends_at: ends,
        place: place, place_name: placeName, price_cents: price, capacity: cap, max_per_buyer: max, guest_refund: refund, waitlist_enabled: !!$('[data-wait]', f).checked,
        event_kind: kind === 'paid' ? evKind : null };
      var btn = $('[data-save]', f); btn.disabled = true; btn.textContent = 'Saving';
      var oldCap = ev.capacity || 0;
      client().then(function (c) {
        var q = isNew ? c.from('vendor_events').insert(Object.assign({ vendors_id: V.id }, row)).select('*').single()
                      : c.from('vendor_events').update(row).eq('id', ev.id).select('*').single();
        return q.then(function (r) {
          if (r.error) throw r.error;
          var saved = r.data;
          // lineup: remove, then insert / update in order
          var ops = removedIds.map(function (id) { return c.from('vendor_event_lineup').delete().eq('id', id); });
          lineup.filter(function (p) { return (p.name || '').trim(); }).forEach(function (p, i) {
            var lr = { sort_order: i, name: p.name.trim().slice(0, 80), role: (p.role || '').trim() || null, time_label: (p.time_label || '').trim() || null, linked_vendors_id: p.linked_vendors_id || null };
            ops.push(p.id ? c.from('vendor_event_lineup').update(lr).eq('id', p.id) : c.from('vendor_event_lineup').insert(Object.assign({ events_id: saved.id }, lr)));
          });
          return Promise.all(ops).then(function () { return saved; });
        });
      }).then(function (saved) {
        if (!isNew && saved.capacity > oldCap) post('/checkout/event-waitlist', { action: 'notify', events_id: saved.id }).catch(function () {});
        if (isNew) showShare(saved, true); else showList('Saved.');
      }).catch(function (err) {
        btn.disabled = false; btn.textContent = isNew ? 'Save and share' : 'Save changes';
        var m = String((err && err.message) || '');
        msg.innerHTML = '<p class="lkea-err">' + (/switch between free and paid/.test(m) ? 'People already have tickets or spots, so this event can\'t switch between free and paid.'
          : /already taken/.test(m) ? esc(m.replace(/^.*vendor_event: /, '').replace(/^(\d+)/, '$1') + '. Tickets available can\'t go below that.')
          : /daily limit/.test(m) ? 'That\'s 10 new events today. Add more tomorrow.'
          : 'That did not save. Check the details and try again.') + '</p>';
      });
    });
  }

  // ── share (right after saving, or from the list) ─────────────────────────────
  function loadQr() {
    if (window.LokaliQR) return Promise.resolve(window.LokaliQR);
    return new Promise(function (resolve) {
      var src = SELF_SRC ? SELF_SRC.replace(/lokali-events-admin(\.min)?\.js.*$/, 'lokali-qr-kit.js') : '';
      if (!src) { resolve(null); return; }
      var sc = document.createElement('script'); sc.src = src; sc.async = true;
      sc.onload = function () { resolve(window.LokaliQR || null); };
      sc.onerror = function () { resolve(null); };
      document.head.appendChild(sc);
    });
  }

  function storyCard(ev, qrDataUrl) {
    return new Promise(function (resolve) {
      var W = 1080, H = 1920;
      var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      var x = cv.getContext('2d');
      x.fillStyle = '#F3EBFF'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#E5D4FD'; x.beginPath(); x.arc(W, 0, 520, 0, Math.PI * 2); x.fill();
      function wrap(text, size, weight, color, y, maxLines) {
        x.font = weight + ' ' + size + 'px "Plus Jakarta Sans", sans-serif'; x.fillStyle = color;
        var words = String(text).split(/\s+/), line = '', lines = [];
        words.forEach(function (w) { var t = line ? line + ' ' + w : w; if (x.measureText(t).width > W - 160 && line) { lines.push(line); line = w; } else line = t; });
        if (line) lines.push(line);
        lines.slice(0, maxLines).forEach(function (l, i) { x.fillText(l, 80, y + i * size * 1.2); });
        return y + Math.min(lines.length, maxLines) * size * 1.2;
      }
      var y = 260;
      y = wrap((V.business_name || '').toUpperCase(), 40, '700', '#6002EE', y, 2) + 40;
      y = wrap(ev.title, 96, '700', '#45415A', y, 4) + 40;
      y = wrap(when(ev.starts_at, ev.ends_at), 46, '500', '#45415A', y, 2) + 10;
      y = wrap(ev.place, 46, '500', '#45415A', y, 2) + 60;
      wrap(ev.price_cents === 0 ? 'Free · Reserve on Lokali' : 'Tickets ' + money(ev.price_cents) + ' on Lokali', 52, '700', '#6002EE', y, 1);
      function finish() { resolve(cv.toDataURL('image/png')); }
      if (!qrDataUrl) { finish(); return; }
      var img = new Image();
      img.onload = function () { x.fillStyle = '#fff'; x.fillRect(300, 1300, 480, 480); x.drawImage(img, 320, 1320, 440, 440); finish(); };
      img.onerror = finish;
      img.src = qrDataUrl;
    });
  }

  function download(dataUrl, name) {
    var a = document.createElement('a'); a.href = dataUrl; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }

  function showShare(ev, fresh) {
    root.innerHTML = ''; root.className = 'lkea-nv';
    var back = document.createElement('button'); back.type = 'button'; back.className = 'lkea-link lkea-back'; back.textContent = '\u2039 Back to events';
    back.addEventListener('click', function () { showList(); });
    root.appendChild(back);
    var link = eventLink(ev);
    var c = document.createElement('div'); c.className = 'lkea-card';
    c.innerHTML = '<h1 class="lkea-h1">' + (fresh ? 'Your event is up' : 'Share your event') + '</h1>' +
      '<p class="lkea-intro">Most guests come from your own people. Send them here.</p>' +
      '<div style="display:flex;gap:8px;align-items:center;margin-top:24px;max-width:640px;"><input class="lkea-in" readonly value="' + esc(link) + '" data-link aria-label="Your event\u2019s web address" style="font-size:14px;flex:1;"><button type="button" class="lkea-btn2" data-copy>Copy</button></div>' +
      '<div class="lkea-share"><div><img data-story alt="Story card preview" style="aspect-ratio:9/16;object-fit:cover;"><p class="lkea-cap">Instagram Story</p></div><div><img data-qr alt="QR code for your event" style="aspect-ratio:1/1;"><p class="lkea-cap">QR code</p></div></div>' +
      '<div class="lkea-acts"><button type="button" class="lkea-btn lkea-full" data-dl-story disabled>Save the Story card</button><button type="button" class="lkea-btn2 lkea-full" data-dl-qr disabled>Save the QR code</button></div>';
    root.appendChild(c);
    if (fresh && !vendorLive() && ev.price_cents !== 0) {
      var n = document.createElement('div'); n.className = 'lkea-soft';
      n.innerHTML = '<p class="lkea-t">One more step: turn on card payments</p><p class="lkea-m" style="color:#45415A;">Your event shows now with "Ticket sales open soon". The Get tickets button appears once card payments are on.</p><div class="lkea-acts"><a class="lkea-btn2" href="/vendor-dashboard/settings#lokali-checkout">Turn on card payments</a></div>';
      root.appendChild(n);
    }
    $('[data-copy]', c).addEventListener('click', function () {
      var b = this;
      (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(function () { b.textContent = 'Copied'; }, function () { $('[data-link]', c).select(); });
    });
    loadQr().then(function (Q) {
      var qr = null;
      try { qr = Q ? Q.toPngDataUrl(link, 880) : null; } catch (e) { qr = null; }
      return Promise.resolve(qr);
    }).then(function (qr) {
      if (qr) { $('[data-qr]', c).src = qr; var bq = $('[data-dl-qr]', c); bq.disabled = false; bq.addEventListener('click', function () { download(qr, 'event-qr.png'); }); }
      else $('[data-qr]', c).style.display = 'none';
      return (document.fonts && document.fonts.load ? document.fonts.load('700 40px "Plus Jakarta Sans"').catch(function () {}) : Promise.resolve()).then(function () { return storyCard(ev, qr); });
    }).then(function (png) {
      $('[data-story]', c).src = png;
      var bs = $('[data-dl-story]', c); bs.disabled = false;
      bs.addEventListener('click', function () { download(png, 'event-story.png'); });
    });
  }

  // ── the door list ────────────────────────────────────────────────────────────
  function showGuests(ev) {
    root.innerHTML = ''; root.className = 'lkea-nv';
    var back = document.createElement('button'); back.type = 'button'; back.className = 'lkea-link lkea-back'; back.textContent = '\u2039 Back to events';
    back.addEventListener('click', function () { showList(); });
    root.appendChild(back);
    var c = document.createElement('div'); c.className = 'lkea-card';
    c.innerHTML = '<p class="lkea-m">Loading the guest list</p>';
    root.appendChild(c);
    client().then(function (cl) { return cl.rpc('vendor_event_guests', { p_events_id: ev.id }); }).then(function (r) {
      var d = r && r.data;
      if (!d || !d.ok) { c.innerHTML = '<p class="lkea-err">We could not load this guest list.</p>'; return; }
      drawGuests(c, d);
    }).catch(function () { c.innerHTML = '<p class="lkea-err">We could not load this guest list.</p>'; });
  }

  function lastFirst(n) {
    var p = String(n || '').trim().split(/\s+/);
    return p.length > 1 ? p[p.length - 1] + ', ' + p.slice(0, -1).join(' ') : (p[0] || 'Guest');
  }

  function drawGuests(c, d) {
    var ev = d.event;
    var guests = (d.guests || []).slice().sort(function (a, b) { return lastFirst(a.guest_name).localeCompare(lastFirst(b.guest_name)); });
    var live = guests.filter(function (g) { return g.status !== 'refunded' && g.status !== 'pending'; });
    var isFree = Number(ev.price_cents) === 0;   // #261 free events: spots, no money line
    function hereCount() { return live.reduce(function (n, g) { return n + (g.checked_in_at ? Number(g.quantity) || 0 : 0); }, 0); }
    var fee = Number(d.fee_cents) || 0, sales = Number(d.sales_cents) || 0;
    c.innerHTML = '<div class="lkea-top" style="margin:0;align-items:flex-start;"><div><h1 class="lkea-h1">Guest list</h1>' +
      '<p class="lkea-intro">' + esc(ev.title) + ' · ' + esc(when(ev.starts_at, ev.ends_at)) + '</p></div><span class="lkea-herect" data-here aria-live="polite"></span></div>' +
      '<p class="lkea-m" style="margin-top:10px;">' + (isFree ? esc(d.tickets_taken) + ' of ' + esc(ev.capacity) + ' spots taken · free event' : esc(d.tickets_taken) + ' of ' + esc(ev.capacity) + ' tickets taken · ' + money(sales) + ' in ticket sales · Lokali\'s fee ' + money(fee) + ' · Stripe takes its card fee separately') +
        (Number(d.waiting) ? ' · ' + esc(d.waiting) + ' waiting for tickets' : '') + '</p>' +
      (ev.canceled_at ? '<p class="lkea-banner" style="margin-top:14px !important;">This event is canceled. ' + (isFree ? 'Everyone with a spot was told.' : 'Everyone was refunded in full.') + '</p>' : '') +
      '<div class="lkea-acts"><button type="button" class="lkea-btn2" data-print>Print or download the list</button></div>' +
      '<input class="lkea-in" type="search" placeholder="Find a name" aria-label="Find a name" data-find style="margin-top:16px;">' +
      '<div data-rows class="lkea-rows"></div>' +
      (ev.canceled_at ? '' : '<p style="text-align:center;margin:20px 0 0;"><button type="button" class="lkea-link rose" data-cancel>Plans changed? Cancel event and ' + (isFree ? 'tell everyone' : 'refund everyone') + '</button></p>') +
      '<div data-msg></div>';
    var rowsBox = $('[data-rows]', c), hereEl = $('[data-here]', c);
    function drawHere() { hereEl.textContent = hereCount() + ' here'; hereEl.setAttribute('title', hereCount() + ' of ' + d.tickets_taken + ' here'); }
    function drawRows() {
      var q = ($('[data-find]', c).value || '').trim().toLowerCase();
      rowsBox.innerHTML = '';
      var shown = guests.filter(function (g) { return !q || String(g.guest_name || '').toLowerCase().indexOf(q) >= 0 || String(g.shopper_email || '').toLowerCase().indexOf(q) >= 0; });
      if (!shown.length) { rowsBox.innerHTML = '<p class="lkea-m" style="padding:16px 0;border-bottom:1px solid #E7E1F3;">' + (guests.length ? 'No one by that name.' : 'No tickets sold yet.') + '</p>'; return; }
      shown.forEach(function (g) {
        var row = document.createElement('div'); row.className = 'lkea-row';
        if (g.status === 'refunded' || g.status === 'pending') {
          row.innerHTML = '<span style="color:#6E6A85;">' + esc(lastFirst(g.guest_name)) + ' · ' + esc(g.quantity) + ' · ' + (g.status === 'pending' ? 'waiting to confirm' : 'refunded') + '</span>';
        } else {
          row.innerHTML = '<span>' + esc(lastFirst(g.guest_name)) + ' <span style="color:#6E6A85;">· ' + esc(g.quantity) + '</span></span>' +
            '<button type="button" class="lkea-here' + (g.checked_in_at ? ' on' : '') + '" aria-pressed="' + (g.checked_in_at ? 'true' : 'false') + '">' + (g.checked_in_at ? 'Here \u2713' : 'Mark here') + '</button>';
          $('button', row).addEventListener('click', function () { setHere(g, !g.checked_in_at); });
        }
        rowsBox.appendChild(row);
      });
    }
    function setHere(g, here) {
      var before = g.checked_in_at;
      g.checked_in_at = here ? new Date().toISOString() : null;
      drawRows(); drawHere();
      client().then(function (cl) {
        return g.kind === 'spot' ? cl.rpc('vendor_event_spot_checkin', { p_reservations_id: g.reservations_id, p_here: here })
                                 : cl.rpc('vendor_event_checkin', { p_orders_id: g.orders_id, p_here: here });
      }).then(function (r) {
        if (!r || r.error || !r.data || !r.data.ok) throw new Error('checkin');
        if (here) toast(g.guest_name + ' marked here', function () { setHere(g, false); });
      }).catch(function () { g.checked_in_at = before; drawRows(); drawHere(); toast('That did not save. Check your signal and tap again.'); });
    }
    $('[data-find]', c).addEventListener('input', drawRows);
    $('[data-print]', c).addEventListener('click', function () { printList(ev, live); });
    var cx = $('[data-cancel]', c);
    if (cx) cx.addEventListener('click', function () {
      var n = live.length;
      confirmBox('Cancel "' + ev.title + '"?', (isFree ? (n ? 'Everyone with a spot gets an email. ' : '') : '') + (!isFree && n ? (Number(d.tickets_taken) === 1 ? 'The 1 ticket sold gets' : 'All ' + d.tickets_taken + ' tickets sold get') + ' a full refund, and ' + (n === 1 ? 'the guest gets' : 'each of the ' + n + ' guests gets') + ' an email. ' : '') + 'The event comes off your page. This can\'t be undone.',
        isFree ? 'Cancel and tell everyone' : 'Cancel and refund everyone', 'Keep the event').then(function (yes) {
      if (!yes) return;
      cx.disabled = true; cx.textContent = 'Canceling and refunding';
      post('/checkout/event-cancel', { events_id: ev.id }).then(function (r) {
        if (r.ok) { showList('Event canceled. ' + (isFree ? (r.data.spots_told === 1 ? '1 guest told.' : (r.data.spots_told || 0) + ' guests told.') : (r.data.refunded === 1 ? '1 refund sent.' : (r.data.refunded || 0) + ' refunds sent.'))); return; }
        cx.disabled = false; cx.textContent = 'Plans changed? Cancel event and ' + (isFree ? 'tell everyone' : 'refund everyone');
        var failed = (r.data && r.data.failed) || [];
        $('[data-msg]', c).innerHTML = '<p class="lkea-err">' + (failed.length ? (failed.length === 1 ? '1 refund did' : failed.length + ' refunds did') + ' not go through yet. Tap Cancel again to retry just those.' : 'That did not work. Try again in a moment.') + '</p>';
      });
      });
    });
    drawRows(); drawHere();
  }

  function printList(ev, guests) {
    var rows = guests.map(function (g) { return '<tr><td style="padding:8px 0;border-bottom:1px solid #E7E1F3;width:28px;">&#9744;</td><td style="padding:8px 0;border-bottom:1px solid #E7E1F3;">' + esc(lastFirst(g.guest_name)) + '</td><td style="padding:8px 0;border-bottom:1px solid #E7E1F3;text-align:right;">' + esc(g.quantity) + '</td></tr>'; }).join('');
    var html = '<!doctype html><html><head><meta charset="utf-8"><title>Guest list</title><link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;700&display=swap" rel="stylesheet"></head>' +
      '<body style="font-family:\'Plus Jakarta Sans\',sans-serif;color:#45415A;padding:24px;"><h1 style="font-size:22px;margin:0;">' + esc(ev.title) + '</h1><p style="color:#45415A;margin:4px 0 16px;">' + esc(when(ev.starts_at, ev.ends_at)) + ' · ' + esc(ev.place) + '</p>' +
      '<table style="width:100%;border-collapse:collapse;font-size:15px;"><tr><th></th><th style="text-align:left;">Name</th><th style="text-align:right;">Tickets</th></tr>' + rows + '</table></body></html>';
    var w = window.open('', '_blank');
    if (w) { w.document.write(html); w.document.close(); setTimeout(function () { try { w.print(); } catch (e) {} }, 600); }
    // SEC-147: a guest-typed cell that starts like a formula (= + - @, tab, CR) gets a leading
    // apostrophe, so Excel / Sheets show it as text instead of running it.
    var cell = function (v) { var t = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return '"' + t.replace(/"/g, '""') + '"'; };
    var csv = 'Name,Tickets,Email\n' + guests.map(function (g) { return [lastFirst(g.guest_name), g.quantity, g.shopper_email || ''].map(cell).join(','); }).join('\n');
    download('data:text/csv;charset=utf-8,' + encodeURIComponent(csv), 'guest-list.csv');
  }

  // Redraw 2026-12-07: a proper window for the can't-undo steps (Cancel and refund
  // everyone, Remove this event) instead of the browser's plain box. Same words.
  // Resolves true only on the rose button; Escape, the quiet button or a tap
  // outside resolve false. Focus starts on the safe button.
  function confirmBox(title, body, yesText, noText) {
    return new Promise(function (resolve) {
      var prev = document.activeElement;
      var o = document.createElement('div'); o.className = 'lkea-ovl';
      o.innerHTML = '<div class="lkea-dlg" role="alertdialog" aria-modal="true" aria-labelledby="lkea-dlg-h" aria-describedby="lkea-dlg-p">' +
        '<h3 id="lkea-dlg-h">' + esc(title) + '</h3><p id="lkea-dlg-p">' + esc(body) + '</p>' +
        '<div class="lkea-acts"><button type="button" class="lkea-btn2" data-no>' + esc(noText) + '</button>' +
        '<button type="button" class="lkea-danger" data-yes>' + esc(yesText) + '</button></div></div>';
      function done(v) {
        document.removeEventListener('keydown', onKey, true);
        o.remove();
        try { if (prev && prev.focus) prev.focus(); } catch (x) {}
        resolve(v);
      }
      function onKey(e) {
        if (e.key === 'Escape') { e.preventDefault(); done(false); return; }
        if (e.key === 'Tab') { // keep focus inside the window
          var b = o.querySelectorAll('button'), first = b[0], last = b[b.length - 1];
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }
      o.addEventListener('click', function (e) { if (e.target === o) done(false); });
      $('[data-no]', o).addEventListener('click', function () { done(false); });
      $('[data-yes]', o).addEventListener('click', function () { done(true); });
      document.addEventListener('keydown', onKey, true);
      document.body.appendChild(o);
      $('[data-no]', o).focus();
    });
  }

  var toastT = null;
  function toast(text, undo) {
    var old = document.querySelector('.lkea-toast'); if (old) old.remove();
    var t = document.createElement('div'); t.className = 'lkea-toast';
    t.innerHTML = '<span>' + esc(text) + '</span>' + (undo ? '<button type="button">Undo</button>' : '');
    document.body.appendChild(t);
    if (undo) $('button', t).addEventListener('click', function () { t.remove(); undo(); });
    clearTimeout(toastT); toastT = setTimeout(function () { t.remove(); }, 5000);
  }

  // ── start ────────────────────────────────────────────────────────────────────
  function start() {
    root = document.getElementById(ROOT_ID);
    if (!root) return;
    styles();
    root.innerHTML = '<p class="lkea-m">Loading</p>';
    var API = window.LokaliAPI && window.LokaliAPI.vendors;
    if (!API || typeof API.me !== 'function') { setTimeout(start, 300); return; }
    API.me().then(function (out) {
      V = out && out.data && out.data.vendor;
      if (!V || V.id == null) { root.innerHTML = '<p class="lkea-err">Sign in with your storefront account to add events.</p>'; return; }
      showList();
    }, function () { root.innerHTML = '<p class="lkea-err">We could not load your storefront. Reload the page.</p>'; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.LokaliEventsAdmin = { toIso: toIso, fromIso: fromIso };
})();
