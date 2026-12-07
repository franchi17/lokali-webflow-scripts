/**
 * Lokali — vendor dashboard "Analytics" page (the insight page).
 *
 * Load AFTER scripts/lokali-api-client.js. Self-mounts into
 * <div id="lok-analytics-section"></div> — no-op if absent.
 *
 * Fetches (parallel): leads.analytics() (views/leads rows + totals),
 * services.getMine() + products.getMine() (to name top items), vendors.me()
 * (plan, for the tier-aware upsell), then best-effort: reviews.forVendor()
 * (the same count the dashboard home uses), marketing.qrStats() (printed-code
 * scans, existing owner RPC), share.count(). Everything is bucketed client-side.
 *
 * 2026-12-07 redraw (docs/design/dashboard-rest-2026-12/analytics/v2/): title +
 * range buttons, one lavender hero sentence, four number boxes (Views, Got in
 * touch, Taps to pay or book, Reviews), month-by-month / week-by-week ROWS
 * instead of column charts, What they looked at, What to do next (max 2 rows,
 * row 1 = the home's weekly pick, read from the same browser keys), the
 * storefront checkup, What people searched for and the plan nudge.
 *
 * NOT built here because they need a database change (see the release notes):
 * counting VISITS from the visit log with the owner's own visits left out,
 * "from about N people", "Last visit", "Where they found you", printed-code
 * scans per range, and 90 days on the Free plan (the page_views owner read is
 * clamped by RLS to 60 days on Free, so 90 days stays a Pro/Featured range).
 * Until then the headline unit stays today's: page opens (page_views), the
 * owner's own opens included, and the page says so.
 *
 * Ranges: 30 days for everyone; 90 days and 6 months on Pro + Featured; 12
 * months on Featured. The lock mirrors real server enforcement (RLS clamps
 * page_views reads to the plan window — free 60d / Pro 180d / Featured 360d),
 * so unlocking a button client-side would just show short numbers.
 *
 * See docs/vendor-leads-analytics-maintainer-guide.md for the data model.
 */
(function () {
  'use strict';

  var DAY = 24 * 60 * 60 * 1000, DAY30 = 30 * DAY;
  var INK = '#45415A', SOFT = '#6E6A85', LINE = '#E7E1F3', LAV = '#EEE6FD', INLAV = '#5F5B78',
      EDGE = '#9478DC', TRACK = '#F3EEFC', VIOLET = '#6002EE', ROSE = '#FDE6F2', ROSE_D = '#B0006A',
      GRAYBG = '#F6F4FA', CHEV_C = '#8A84A3';
  var R = '#lok-analytics-section ';
  var FONT = '"Plus Jakarta Sans",-apple-system,BlinkMacSystemFont,sans-serif';

  var CSS = [
    '#lok-analytics-section{font-family:' + FONT + ';color:' + INK + ';font-size:16px;line-height:1.5;}',
    R + '*{box-sizing:border-box;}',
    R + 'button{font-family:' + FONT + ';}',
    R + 'a{color:' + INK + ';}',
    R + 'a:focus-visible,' + R + 'button:focus-visible{outline:2px solid ' + EDGE + ';outline-offset:2px;border-radius:6px;}',
    // title row
    R + '.an-top{display:flex;flex-direction:column;}',
    R + '.an-h1{margin:0;font-size:28px;line-height:1.08;font-weight:800;letter-spacing:-1px;color:' + INK + ';}',
    R + '.an-sub{margin:8px 0 0;font-size:14px;color:' + SOFT + ';}',
    R + '.an-range{display:flex;flex-wrap:wrap;background:' + GRAYBG + ';border-radius:12px;padding:4px;gap:2px;margin-top:20px;}',
    R + '.an-range button{flex:1 1 0;min-height:44px;border:0;background:none;border-radius:9px;font-size:14px;font-weight:600;color:' + SOFT + ';padding:0 4px;display:flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;cursor:pointer;}',
    R + '.an-range button.on{background:#fff;color:' + INK + ';font-weight:700;box-shadow:0 1px 3px rgba(69,65,90,.12);}',
    R + '.an-range button svg{width:12px;height:12px;flex:none;}',
    R + '.an-range .sh{display:none;}',
    '@media(max-width:359px){' + R + '.an-range .lg{display:none;}' + R + '.an-range .sh{display:inline;}' + R + '.an-range button svg{width:10px;height:10px;}}',
    R + '.an-locknote{margin-top:10px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;border:1px solid ' + LINE + ';border-radius:12px;padding:12px 14px;font-size:14px;line-height:1.45;}',
    R + '.an-locknote a{font-weight:700;white-space:nowrap;min-height:44px;display:inline-flex;align-items:center;}',
    // hero (the one lavender block)
    R + '.an-hero{margin-top:24px;background:' + LAV + ';border-radius:16px;padding:24px 22px;}',
    R + '.an-lab{margin:0;font-size:14px;font-weight:600;color:' + INLAV + ';}',
    R + '.an-big{margin:8px 0 0;font-size:26px;line-height:1.15;font-weight:800;letter-spacing:-.6px;color:' + INK + ';max-width:860px;text-wrap:balance;}',
    R + '.an-hsub{margin:12px 0 0;font-size:16px;color:' + INLAV + ';}',
    R + '.an-go{margin-top:20px;width:100%;min-height:52px;border:0;border-radius:12px;background:' + VIOLET + ';color:#fff;font-size:16px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;padding:0 28px;}',
    R + 'a.an-go{color:#fff;}',
    R + '.an-rosedot{display:inline-block;width:8px;height:8px;border-radius:50%;background:' + ROSE_D + ';margin-right:6px;vertical-align:1px;}',
    R + '.an-own{margin:14px 0 0;font-size:14px;color:' + SOFT + ';display:flex;gap:8px;align-items:flex-start;}',
    R + '.an-own svg{flex:none;margin-top:3px;width:16px;height:16px;}',
    // number boxes
    R + '.an-stats{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:20px;}',
    R + '.an-stat{position:relative;border:1px solid ' + LINE + ';border-radius:14px;padding:14px 14px 12px;display:flex;flex-direction:column;gap:2px;text-decoration:none;color:' + INK + ';background:#fff;min-height:96px;min-width:0;}',
    R + '.an-stat .sl{font-size:14px;color:' + SOFT + ';font-weight:600;padding-right:18px;}',
    R + '.an-stat b{font-size:30px;font-weight:800;line-height:1.15;letter-spacing:-.5px;}',
    R + '.an-stat b.none{font-size:19px;line-height:1.3;padding:6px 0 5px;letter-spacing:0;}',
    R + '.an-stat .ss{font-size:12px;color:' + SOFT + ';line-height:1.4;overflow-wrap:anywhere;}',
    R + '.an-stat .chev{position:absolute;top:14px;right:12px;color:' + CHEV_C + ';width:16px;height:16px;}',
    R + '.an-shares{margin:14px 0 0;font-size:14px;color:' + SOFT + ';}',
    // columns: one column on phones (order below), two on laptops
    R + '.an-cols{display:flex;flex-direction:column;}',
    R + '.an-colL,' + R + '.an-colR{display:contents;}',
    R + '.an-o-next{order:1;}' + R + '.an-o-time{order:2;}' + R + '.an-o-look{order:3;}' + R + '.an-o-ck{order:4;}' + R + '.an-o-dm{order:5;}',
    R + '.an-h2{margin:40px 0 12px;font-size:19px;line-height:1.3;font-weight:800;letter-spacing:-.3px;color:' + INK + ';}',
    R + '.an-cap{font-size:14px;color:' + SOFT + ';margin:-6px 0 14px;}',
    R + '.an-list{border-top:1px solid ' + LINE + ';}',
    R + '.an-row{display:flex;justify-content:space-between;align-items:center;gap:14px;min-height:52px;border-bottom:1px solid ' + LINE + ';font-size:16px;padding:8px 0;text-decoration:none;color:' + INK + ';}',
    R + '.an-rank .nm{flex:0 0 46%;min-width:0;overflow-wrap:anywhere;}',
    R + '.an-rank .tr{flex:1;height:8px;border-radius:4px;background:' + TRACK + ';overflow:hidden;}',
    R + '.an-rank .tr i{display:block;height:100%;background:' + EDGE + ';border-radius:4px;}',
    R + '.an-rank .n{flex:0 0 76px;text-align:right;font-size:14px;font-weight:700;white-space:nowrap;}',
    R + '.an-note{font-size:14px;color:' + SOFT + ';margin:12px 0 0;}',
    R + '.an-site{margin:14px 0 0;font-size:16px;}',
    R + '.an-empty{font-size:14px;color:' + SOFT + ';padding:14px 0;border-bottom:1px solid ' + LINE + ';}',
    // what to do next
    R + '.an-act{min-height:68px;width:100%;background:none;border:0;border-bottom:1px solid ' + LINE + ';text-align:left;cursor:pointer;font-size:16px;}',
    R + '.an-ico{width:40px;height:40px;border-radius:12px;background:' + LAV + ';display:flex;align-items:center;justify-content:center;flex:none;color:' + INK + ';}',
    R + '.an-ico svg{width:20px;height:20px;}',
    R + '.an-act .t{flex:1;min-width:0;}',
    R + '.an-act .t small{display:block;font-size:12px;font-weight:600;color:' + SOFT + ';}',
    R + '.an-act .t b{display:block;font-weight:600;}',
    R + '.an-act .t span{display:block;font-size:14px;color:' + SOFT + ';line-height:1.4;}',
    R + '.an-act .chev{color:' + CHEV_C + ';flex:none;width:16px;height:16px;}',
    R + '.an-ghost .an-row{color:' + SOFT + ';}',
    R + '.an-ghost .an-ico{background:' + GRAYBG + ';}',
    R + '.an-ghost .an-act{cursor:default;}',
    // plan nudge (quiet)
    R + '.an-up{margin-top:48px;border-top:1px solid ' + LINE + ';padding-top:24px;display:flex;gap:16px;align-items:center;flex-wrap:wrap;}',
    R + '.an-up-txt{flex:1 1 260px;}',
    R + '.an-up-t{font-size:16px;font-weight:700;}',
    R + '.an-up-s{font-size:14px;color:' + SOFT + ';margin-top:2px;}',
    R + '.an-up-btn{min-height:48px;border:1.5px solid ' + INK + ';border-radius:12px;background:#fff;color:' + INK + ';font-size:16px;font-weight:700;padding:0 22px;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;width:100%;}',
    // Storefront checkup (2026-09-16; restyled 2026-12-07, no violet inside).
    // Endowed progress meter, goal-gradient count, Hick's law (3 open by default).
    R + '.an-ck{margin:0;}',
    R + '.an-ck-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin:40px 0 0;}',
    R + '.an-ck-head .an-h2{margin:0;}',
    R + '.an-ck-sub{font-size:14px;line-height:1.45;color:' + SOFT + ';margin:6px 0 12px;}',
    R + '.an-ck-pill{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;border:1px solid ' + LINE + ';border-radius:100px;padding:3px 10px;white-space:nowrap;color:' + INK + ';margin-top:2px;}',
    R + '.an-ck-pill svg{width:12px;height:12px;color:' + EDGE + ';}',
    R + '.an-ck-meter{height:8px;background:' + TRACK + ';border-radius:4px;overflow:hidden;margin:4px 0 6px;}',
    R + '.an-ck-meter>div{height:100%;background:' + EDGE + ';border-radius:4px;}',
    R + '.an-ck-list{list-style:none;margin:0;padding:0;}',
    R + '.an-ck-row{display:flex;gap:12px;align-items:flex-start;padding:14px 0;border-bottom:1px solid ' + LINE + ';}',
    R + '.an-ck-ico{width:20px;height:20px;margin-top:2px;flex:none;color:#B9AEDB;}',
    R + '.an-ck-ico svg{width:20px;height:20px;display:block;}',
    R + '.an-ck-row.done .an-ck-ico{color:' + EDGE + ';}',
    R + '.an-ck-body{flex:1;min-width:0;}',
    R + '.an-ck-t{font-size:16px;line-height:1.45;font-weight:600;color:' + INK + ';}',
    R + '.an-ck-row.done .an-ck-t{font-weight:500;}',
    R + '.an-ck-w{font-size:14px;color:' + SOFT + ';margin-top:1px;line-height:1.45;}',
    R + '.an-ck-acts{display:flex;gap:4px;flex-wrap:wrap;align-items:center;margin-top:6px;}',
    R + '.an-ck-fix{display:inline-flex;align-items:center;min-height:44px;font-size:14px;font-weight:700;color:' + INK + ';text-decoration:underline;text-underline-offset:2px;padding-right:12px;}',
    R + '.an-ck-skip{font-size:14px;font-weight:500;color:' + SOFT + ';background:none;border:none;padding:0 8px;min-height:44px;cursor:pointer;}',
    R + '.an-ck-skip:hover{color:' + INK + ';}',
    R + '.an-ck-row > .an-ck-skip{margin-left:auto;}',
    R + '.an-ck-more{width:100%;font-size:14px;font-weight:600;color:' + INK + ';background:none;border:none;border-bottom:1px solid ' + LINE + ';padding:0;cursor:pointer;display:flex;align-items:center;gap:8px;min-height:48px;text-align:left;}',
    R + '.an-ck-more svg{width:12px;height:12px;transition:transform .12s;}',
    R + '.an-ck-more[aria-expanded="false"] svg{transform:rotate(-90deg);}',
    R + '.an-ck-plan{font-size:12px;line-height:1.45;color:' + SOFT + ';margin-top:12px;}',
    // Lokali on Instagram box (2026-09-27)
    R + '.an-ck-feat{margin-top:20px;border:1px solid ' + LINE + ';border-radius:14px;padding:16px 18px 4px;}',
    R + '.an-ck-feat-t{font-size:16px;font-weight:700;color:' + INK + ';}',
    R + '.an-ck-feat-w{font-size:14px;color:' + SOFT + ';line-height:1.5;margin:4px 0 4px;}',
    R + '.an-ck-feat .an-ck-row:last-child{border-bottom:0;}',
    '@media(prefers-reduced-motion:reduce){' + R + '.an-ck-more svg{transition:none;}}',
    // loading card — same spinner language as the auth "Signing you in…" card
    R + '.an-load{text-align:center;padding:36px 20px;}',
    R + '.an-spin{display:inline-block;width:28px;height:28px;border:3px solid #E3D6FB;border-top-color:' + EDGE + ';border-radius:50%;animation:lokAnSpin .7s linear infinite;}',
    R + '.an-load-t{margin-top:12px;font-size:14px;line-height:1.45;font-weight:500;color:' + SOFT + ';}',
    R + '.an-retry{display:inline-flex;align-items:center;justify-content:center;margin:14px auto 0;font-size:16px;font-weight:700;color:' + INK + ';background:#fff;border:1.5px solid ' + INK + ';border-radius:12px;min-height:48px;padding:0 22px;cursor:pointer;}',
    '@keyframes lokAnSpin{to{transform:rotate(360deg);}}',
    '@media(prefers-reduced-motion:reduce){' + R + '.an-spin{animation-duration:2s;}}',
    // tablet
    '@media(min-width:600px){' + R + '.an-range{max-width:440px;}' + R + '.an-hero{padding:32px 36px;}' + R + '.an-big{font-size:28px;}' + R + '.an-stats{grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;}' + R + '.an-up-btn{width:auto;}' + R + '.an-go{width:auto;}}',
    // laptop
    '@media(min-width:992px){' +
      R + '.an-top{flex-direction:row;justify-content:space-between;align-items:flex-end;gap:24px;flex-wrap:wrap;}' +
      R + '.an-h1{font-size:32px;letter-spacing:-.9px;}' +
      R + '.an-range{margin-top:0;max-width:none;flex:0 1 auto;}' +
      R + '.an-range button{padding:0 14px;gap:6px;}' +
      R + '.an-locknote{max-width:520px;margin-left:auto;}' +
      R + '.an-hero{margin-top:28px;padding:36px 44px;}' +
      R + '.an-big{font-size:34px;letter-spacing:-.9px;}' +
      R + '.an-stats{gap:16px;margin-top:24px;}' +
      R + '.an-stat{padding:18px 20px 16px;}' +
      R + '.an-cols{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:56px;align-items:start;}' +
      R + '.an-colL,' + R + '.an-colR{display:block;min-width:0;}' +
    '}'
  ].join('');

  function injectStyles() {
    if (document.getElementById('lok-an-styles')) return;
    var s = document.createElement('style'); s.id = 'lok-an-styles'; s.textContent = CSS;
    document.head.appendChild(s);
  }

  function ts(v) { if (v == null) return 0; if (typeof v === 'number') return v; var n = Date.parse(v); return isNaN(n) ? 0 : n; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function inWin(rows, from, to) { var now = Date.now(); return rows.filter(function (r) { var d = now - ts(r.created_at); return d >= from && d < to; }).length; }
  function rowsIn(rows, from, to) { var now = Date.now(); return (rows || []).filter(function (r) { var d = now - ts(r.created_at); return d >= from && d < to; }); }
  function nameOf(item) { return item && (item.name || item.title || item.service_name || item.product_name || ('#' + item.id)); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }

  var SVG_CHEV = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
  // Font Awesome Free 6.7.2 lock (CC BY 4.0)
  var SVG_LOCK = '<svg viewBox="0 0 448 512" fill="currentColor" aria-hidden="true" focusable="false"><path d="M144 144l0 48 160 0 0-48c0-44.2-35.8-80-80-80s-80 35.8-80 80zM80 192l0-48C80 64.5 144.5 0 224 0s144 64.5 144 144l0 48 16 0c35.3 0 64 28.7 64 64l0 192c0 35.3-28.7 64-64 64L64 512c-35.3 0-64-28.7-64-64L0 256c0-35.3 28.7-64 64-64l16 0z"/></svg>';
  var SVG_INFO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';
  var ICO = {
    star: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>',
    horn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4h3l6 4V6L7 10H4z"/><path d="M16.5 9a4 4 0 0 1 0 6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
    qr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>'
  };

  // tally views by item_id for a given source inside [0, days) ago, map ids → names, top N
  function topItems(views, source, items, n, days) {
    var byId = {};
    // Counts inside the chosen range (was a fixed 30 days until the 2026-12-07 redraw).
    var now = Date.now(), span = (days || 30) * DAY;
    views.forEach(function (v) { if (v.source === source && v.item_id != null && now - ts(v.created_at) < span) byId[v.item_id] = (byId[v.item_id] || 0) + 1; });
    var nameById = {};
    (items || []).forEach(function (it) { if (it && it.id != null) nameById[it.id] = nameOf(it); });
    return Object.keys(byId)
      .filter(function (id) { return nameById[id] != null; }) // quick fixes 2026-11-23: a deleted item is left off, never '#722'
      .map(function (id) { return { name: nameById[id], count: byId[id] }; })
      .sort(function (a, b) { return b.count - a.count; })
      .slice(0, n);
  }

  // One row-and-track style for the whole page (no column charts, 2026-12-07).
  function rankRows(list, rows, unitOne, unitMany) {
    var max = Math.max.apply(null, rows.map(function (r) { return r.count; }).concat([1]));
    rows.forEach(function (r) {
      var row = el('div', 'an-row an-rank');
      row.appendChild(el('span', 'nm', r.name));
      var tr = el('span', 'tr'); tr.setAttribute('aria-hidden', 'true');
      var fill = el('i'); fill.style.width = (r.count ? Math.max(4, Math.round(r.count / max * 100)) : 0) + '%';
      tr.appendChild(fill); row.appendChild(tr);
      row.appendChild(el('span', 'n', plural(r.count, unitOne, unitMany)));
      list.appendChild(row);
    });
  }

  // Ranges. The lock mirrors real server enforcement (RLS clamps page_views
  // owner reads to the plan window — free 60d / Pro 180d / Featured 360d).
  var RANGES = [
    { days: 30,  label: '30 days',   short: '30 days', title: 'Last 30 days' },
    { days: 90,  label: '90 days',   short: '90 days', title: 'Last 90 days' },
    { days: 180, label: '6 months',  short: '6 mo',    title: 'Last 6 months' },
    { days: 360, label: '12 months', short: '1 year',  title: 'Last 12 months' }
  ];

  // Plan truth comes from the BILLING endpoint — the vendor row carries no
  // plan field (same trap lokali-sidebar-account.js documents), so the old
  // vendor-only check was ALWAYS false and the upsell never hid.
  function isTopTier(vendor, billing) {
    var p = String(
      (billing && (billing.plan || billing.plan_code)) ||
      (vendor && (vendor.plan || vendor.tier || vendor.plan_name || vendor.subscription_tier || vendor.plan_tier)) || ''
    ).toLowerCase();
    return p.indexOf('featured') >= 0 || p.indexOf('spotlight') >= 0;
  }

  // Storefront checkup: the pure builder lives in lokali-dashboard.js
  function demandCard(mount, vendor, services, products) {
    var escapeHtml = function (x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var S = window.LokaliSupabaseAPI;
    if (!S || !S.marketing || typeof S.marketing.searchSignals !== 'function') return;
    var host = el('div'); mount.appendChild(host);
    S.marketing.searchSignals(30).then(function (r) {
      var d = r && !r.error ? r.data : null;
      if (!d || d.ok !== true) { host.parentNode && host.parentNode.removeChild(host); return; }
      var found = d.found || [], missed = d.missed || [];
      if (!found.length && !missed.length) { host.parentNode && host.parentNode.removeChild(host); return; }
      if (!document.getElementById('an-dm-css')) {
        var st = document.createElement('style'); st.id = 'an-dm-css';
        // 2026-12-07 redraw: a plain section (no box), term rows 44 tall, rose for missed.
        st.textContent = '.an-dm{font-family:"Plus Jakarta Sans",-apple-system,sans-serif;color:#45415A;}' +
          '.an-dm h3{margin:40px 0 12px;font-size:19px;line-height:1.3;font-weight:800;letter-spacing:-.3px;color:#45415A;}.an-dm .s{font-size:14px;line-height:1.45;color:#6E6A85;margin:-6px 0 14px;}' +
          '.an-dm h4{font-size:14px;line-height:1.45;font-weight:700;margin:16px 0 4px;color:#45415A;}' +
          '.an-dm .bar{display:flex;align-items:center;gap:12px;min-height:44px;border-bottom:1px solid #E7E1F3;font-size:16px;color:#45415A;}' +
          '.an-dm .bar .w{flex:0 0 40%;min-width:0;overflow-wrap:anywhere;}' +
          '.an-dm .bar i{flex:1;display:block;height:8px;border-radius:4px;background:#F3EEFC;position:relative;overflow:hidden;}' +
          '.an-dm .bar i::after{content:"";position:absolute;left:0;top:0;bottom:0;border-radius:4px;background:#9478DC;width:var(--w);}' +
          '.an-dm .bar.miss i{background:#FDF1F7;}.an-dm .bar.miss i::after{background:#B0006A;}' +
          '.an-dm .bar .n{width:28px;text-align:right;font-weight:700;font-size:14px;}' +
          '.an-dm .tip{margin-top:14px;border:1px solid #F6C9E0;border-radius:12px;padding:14px 16px;font-size:14px;line-height:1.5;color:#45415A;}' +
          '.an-dm .tip a{display:inline-flex;align-items:center;min-height:44px;font-weight:700;color:#45415A;text-decoration:underline;text-underline-offset:2px;}' +
          '.an-dm .tip a:focus-visible{outline:2px solid #9478DC;outline-offset:2px;border-radius:6px;}' +
          '.an-dm .foot{font-size:12px;color:#6E6A85;margin-top:12px;line-height:1.5;}';
        document.head.appendChild(st);
      }
      function bars(list, cls) {
        var max = Math.max.apply(null, list.map(function (x) { return +x.n || 0; }).concat([1]));
        return list.map(function (x) {
          var w = Math.max(6, Math.round((+x.n || 0) / max * 100));
          return '<div class="bar' + cls + '"><span class="w">' + escapeHtml(String(x.term)) + '</span><i aria-hidden="true" style="--w:' + w + '%"></i><span class="n">' + (+x.n || 0) + '</span></div>';
        }).join('');
      }
      var c = el('div', 'an-dm');
      var html = '<h3>What people searched for</h3><div class="s">Last ' + (d.days || 30) + ' days, in your category and area. Counts only, never who searched.</div>';
      if (found.length) html += '<h4>Searches that found you</h4>' + bars(found, '');
      if (missed.length) html += '<h4>Searches near you that found nobody</h4>' + bars(missed, ' miss');
      if (missed.length) {
        var top = missed[0];
        var hasSvc = (services || []).length > 0, hasPrd = (products || []).length > 0;
        var addHref = hasPrd && !hasSvc ? '/vendor-dashboard/products' : '/vendor-dashboard/services';
        html += '<div class="tip"><b>' + (+top.n) + ' ' + ((+top.n) === 1 ? 'person' : 'people') + ' looked for \u201c' + escapeHtml(String(top.term)) + '\u201d and left empty-handed.</b> If you do it, a listing named that way, with the matching specialty tag, would show up for every one of those searches.' +
          '<br><a href="' + addHref + '">Add a listing →</a></div>';
      }
      html += '<div class="foot">A term only appears once it has been searched five or more times, so no single search can be traced to a person.</div>';
      c.innerHTML = html;
      host.appendChild(c);
    }).catch(function () { if (host.parentNode) host.parentNode.removeChild(host); });
  }

  // (window.LokaliCheckup, sitewide plain tag, loads before this deferred
  // script) so the dashboard home and this page read ONE copy. A missing
  // global (old cached bundle) just hides the card.
  function buildCheckup(v, services, products, photos, cfg, billing) {
    if (typeof window.LokaliCheckup !== 'function') return { items: [], open: [], done: [], total: 0, paidPlan: false, vendor: v };
    var ck = window.LokaliCheckup(v, services, products, photos, cfg, billing) || {};
    ck.vendor = v; // featuredNote() reads owner_photo + instagram_url off the raw row
    return ck;
  }

  var CK_ICON_OPEN = '<svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M464 256A208 208 0 1 0 48 256a208 208 0 1 0 416 0zM0 256a256 256 0 1 1 512 0A256 256 0 1 1 0 256z"/></svg>';
  var CK_ICON_DONE = '<svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512zM369 209L241 337c-9.4 9.4-24.6 9.4-33.9 0l-64-64c-9.4-9.4-9.4-24.6 0-33.9s24.6-9.4 33.9 0l47 47L335 175c9.4-9.4 24.6-9.4 33.9 0s9.4 24.6 0 33.9z"/></svg>';
  var CK_ICON_CHEV = '<svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M233.4 406.6c12.5 12.5 32.8 12.5 45.3 0l192-192c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L256 338.7 86.6 169.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l192 192z"/></svg>';
  var CK_SHOW = 3; // Hick's law: three open items by default, the rest behind one toggle

  // 'Not for me' (F 2026-10-24): optional items (booking link, pay handles, Buy
  // link, gallery) can be skipped; a skipped row sits in the done list with an
  // Undo. window.LokaliCheckupSkip (lokali-dashboard.js) keeps the list per
  // vendor in this browser; _ckRefresh (set in render) repaints the card.
  var _ckRefresh = null;
  function ckSkipLink(item, on) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'an-ck-skip';
    b.textContent = on ? 'Not for me' : 'Undo';
    b.setAttribute('aria-label', (on ? 'Not for me: ' : 'Undo skip: ') + item.title);
    b.addEventListener('click', function () {
      var S = window.LokaliCheckupSkip, v = _ckRefresh && _ckRefresh.vendor;
      if (S && S.set && v) S.set(v.id, item.key, on);
      if (typeof _ckRefresh === 'function') _ckRefresh();
    });
    return b;
  }
  function ckRow(item) {
    var li = el('li', 'an-ck-row' + (item.done ? ' done' : ''));
    var ico = el('span', 'an-ck-ico'); ico.innerHTML = item.done ? CK_ICON_DONE : CK_ICON_OPEN;
    li.appendChild(ico);
    var body = el('div', 'an-ck-body');
    body.appendChild(el('div', 'an-ck-t', item.title));
    if (!item.done) body.appendChild(el('div', 'an-ck-w', item.why));
    li.appendChild(body);
    if (!item.done) {
      // 2026-12-07 redraw: the action sits under the words, not in a side column.
      var acts = el('div', 'an-ck-acts');
      // Descriptive label (WCAG 2.4.4): the link says what happens, not "Fix".
      var a = el('a', 'an-ck-fix', item.action + ' →'); a.href = item.href;
      a.setAttribute('aria-label', item.action + ': ' + item.title);
      acts.appendChild(a);
      if (item.optional) acts.appendChild(ckSkipLink(item, true));
      body.appendChild(acts);
    } else if (item.skipped) {
      li.appendChild(ckSkipLink(item, false));
    }
    return li;
  }

  function ckToggle(label, list, startOpen) {
    var btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'an-ck-more';
    btn.innerHTML = CK_ICON_CHEV + '<span></span>';
    var lbl = btn.querySelector('span');
    function paint(open) {
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      list.hidden = !open;
      lbl.textContent = (open ? 'Hide ' : 'Show ') + label;
    }
    paint(!!startOpen);
    btn.addEventListener('click', function () { paint(list.hidden); });
    return btn;
  }

  function checkupCard(ck) {
    var card = el('div', 'an-ck');
    card.setAttribute('role', 'region'); card.setAttribute('aria-label', 'Storefront checkup');
    var head = el('div', 'an-ck-head');
    head.appendChild(el('h2', 'an-h2', 'Storefront checkup'));
    var pill = el('span', 'an-ck-pill' + (ck.open.length ? '' : ' ok'));
    if (ck.open.length) pill.textContent = ck.open.length + ' to do';
    else pill.innerHTML = CK_ICON_DONE + ' All ' + ck.total + ' in place';
    head.appendChild(pill);
    card.appendChild(head);
    card.appendChild(el('div', 'an-ck-sub', ck.open.length
      ? 'Things shoppers look for that your page doesn’t have yet.'
      : 'Your storefront has everything shoppers look for. The next lift is more photos and a fresh listing now and then.'));

    // Endowed progress: the meter starts with the credit already earned.
    var meter = el('div', 'an-ck-meter' + (ck.open.length ? '' : ' ok'));
    meter.setAttribute('role', 'img');
    meter.setAttribute('aria-label', ck.done.length + ' of ' + ck.total + ' in place');
    var fill = el('div'); fill.style.width = Math.round(ck.done.length / Math.max(1, ck.total) * 100) + '%';
    meter.appendChild(fill); card.appendChild(meter);

    if (ck.open.length) {
      var first = ck.open.slice(0, CK_SHOW), rest = ck.open.slice(CK_SHOW);
      var ul = el('ul', 'an-ck-list');
      first.forEach(function (i) { ul.appendChild(ckRow(i)); });
      card.appendChild(ul);
      if (rest.length) {
        var more = el('ul', 'an-ck-list');
        rest.forEach(function (i) { more.appendChild(ckRow(i)); });
        card.appendChild(ckToggle(rest.length + ' more to do', more, false));
        card.appendChild(more);
      }
    }
    if (ck.done.length) {
      var dl = el('ul', 'an-ck-list');
      ck.done.forEach(function (i) { dl.appendChild(ckRow(i)); });
      card.appendChild(ckToggle(ck.open.length ? ck.done.length + ' already in place' : 'the ' + ck.total + ' checks', dl, false));
      card.appendChild(dl);
    }
    card.appendChild(featuredNote(ck.vendor));
    if (!ck.paidPlan) {
      card.appendChild(el('div', 'an-ck-plan', 'Cover photo, booking link and Verified checks appear once those features are on your plan.'));
    }
    return card;
  }

  // "Get featured" (F 2026-09-27): Lokali posts the week's new storefronts on
  // Instagram every Tuesday. Two vendor-side things make that post land: a
  // photo of the owner (faces get far more engagement than logos) and a
  // private Instagram handle (so the vendor can be tagged as a collaborator
  // and the post appears on their own profile). Existence checks only.
  function featuredNote(v) {
    v = v || {};
    var hasFace = !!(v.owner_photo && String(v.owner_photo).trim());
    var hasIg = !!((v.instagram_url || v.instagram_handle || v.instagram || '') && String(v.instagram_url || v.instagram_handle || v.instagram).trim());
    var box = el('div', 'an-ck-feat');
    box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Lokali on Instagram');
    box.appendChild(el('div', 'an-ck-feat-t', 'Lokali on Instagram'));
    box.appendChild(el('div', 'an-ck-feat-w', (hasFace && hasIg)
      ? 'Now and then we share new neighbors together in one post. You\u2019re set: we can show your face and tag you.'
      : 'Now and then we share new neighbors together in one post. A photo of you and your Instagram handle let us tag you:'));
    var ul = el('ul', 'an-ck-list');
    ul.appendChild(ckRow({ done: hasFace, title: 'A photo of you', why: 'Posts with a face get far more attention than a logo, and shoppers trust a person.', action: 'Add your photo', href: '/vendor-dashboard/profile#lok-about-you' }));
    ul.appendChild(ckRow({ done: hasIg, title: 'Your Instagram handle', why: 'Private, never shown on your storefront. It lets us tag you when you are in a post.', action: 'Add your handle', href: '/vendor-dashboard/profile#lok-field-input-instagram' }));
    box.appendChild(ul);
    return box;
  }

  // ── 2026-12-07 redraw: the page ──────────────────────────────────────────
  // Payment taps vs Got in touch. F 12-07: a service page's "Visit website" tap
  // (service_link) counts under Got in touch on THIS page. The adapter still
  // files it with payment clicks (the Leads page and home are unchanged); it is
  // moved here, display only.
  var PAY_LABELS = { venmo: 'Venmo', cashapp: 'Cash App', paypal: 'PayPal', zelle: 'Zelle', other_pay: 'Other link', buy_link: 'Buy link', booking_link: 'Book now', buy_lokali: 'Buy on Lokali' }; // buy_link = #172 product checkout button; booking_link = service-page Book now (2026-09-23)
  var PAY_ORDER = ['booking_link', 'buy_lokali', 'buy_link', 'venmo', 'cashapp', 'paypal', 'zelle', 'other_pay'];
  var TOUCH_LABELS = { message: 'Message', sms: 'Text', call: 'Call', whatsapp: 'WhatsApp', email: 'Email', website: 'Website', service_link: 'Website', linkedin: 'LinkedIn', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', add_to_bag: 'Added to bag' };
  var TOUCH_ORDER = ['sms', 'call', 'website', 'message', 'whatsapp', 'email', 'linkedin', 'instagram', 'facebook', 'tiktok', 'add_to_bag', 'other'];

  // Read-only view of the home page's "This week, one thing" pick (same browser
  // keys as lokali-dashboard-page.js weekState). Never writes: if the owner has
  // not opened the home page this week there is simply no row 1.
  var WK_SKIP = 'lok_week_skip_v1:', WK_DONE = 'lok_week_done_v1:', WK_ASK = 'lok_week_ask_v1:', WK_PICK = 'lok_week_pick_v1:';
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function isoWeekKey(d) {
    var t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    var day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
    var y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return t.getUTCFullYear() + '-' + Math.ceil(((t - y0) / DAY + 1) / 7);
  }
  var WEEK_PICKS = {
    post: { ico: 'horn', t: 'Tell your followers what’s happening this week', w: 'Where you’ll be, what’s new, or when you have openings.', href: '/vendor-dashboard/followers#post' },
    share: { ico: 'link', t: 'Share your page with one customer', w: 'People who already know your work are the best ones to pass it to a neighbor.', href: '/vendor-dashboard' },
    listing: { ico: 'plus', t: 'Add something new', w: 'A new service or product gives neighbors a reason to look again.', href: '/vendor-dashboard/services' },
    review: { ico: 'star', t: 'Ask one happy customer for a review', w: 'A kind word from a real customer helps a neighbor decide to reach out.', href: '/vendor-resources/review-link-guide' }
  };
  function weekPick(v) {
    if (!v || v.id == null) return null;
    var sfx = v.id + ':' + isoWeekKey(new Date());
    if (lsGet(WK_SKIP + sfx) === '1') return null;
    var key = lsGet(WK_PICK + sfx), p = WEEK_PICKS[key];
    if (!p) return null;
    var done = (key === 'share' && lsGet(WK_DONE + sfx) === '1') || (key === 'review' && lsGet(WK_ASK + sfx) === '1');
    return { key: key, ico: p.ico, t: p.t, w: done ? 'Done for this week. Nice work.' : p.w, href: p.href };
  }

  function storefrontUrl(v) { return v && v.slug ? 'https://golokali.com/' + v.slug : (v && v.id != null ? 'https://golokali.com/vendor?id=' + v.id : 'https://golokali.com'); }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (res, rej) {
      try {
        var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;'; document.body.appendChild(ta); ta.select();
        var ok = document.execCommand('copy'); document.body.removeChild(ta); ok ? res() : rej();
      } catch (e) { rej(e); }
    });
  }
  function copyButton(cls, label, vendor) {
    var b = el('button', cls, label); b.type = 'button';
    b.addEventListener('click', function () {
      copyText(storefrontUrl(vendor)).then(function () {
        var t = b.querySelector('b') || b; var old = t.textContent; t.textContent = 'Link copied';
        setTimeout(function () { t.textContent = old; }, 2200);
      }, function () {});
    });
    return b;
  }

  function stat(label, value, detail, href) {
    var c = el(href ? 'a' : 'div', 'an-stat');
    if (href) { c.href = href; c.insertAdjacentHTML('beforeend', SVG_CHEV); }
    c.appendChild(el('span', 'sl', label));
    var b = el('b', value == null ? 'none' : null, value == null ? 'None yet' : String(value));
    c.appendChild(b);
    if (detail) c.appendChild(el('span', 'ss', detail));
    if (href) c.setAttribute('aria-label', label + ': ' + (value == null ? 'none yet' : value) + '. ' + (detail || '') + ' Open Leads.');
    return c;
  }

  function actRow(o) {
    var r = o.copy ? el('button', 'an-row an-act') : el('a', 'an-row an-act');
    if (o.copy) { r.type = 'button'; } else { r.href = o.href; }
    var ic = el('span', 'an-ico'); ic.innerHTML = ICO[o.ico] || ''; r.appendChild(ic);
    var t = el('span', 't');
    if (o.small) t.appendChild(el('small', null, o.small));
    t.appendChild(el('b', null, o.t));
    if (o.w) t.appendChild(el('span', null, o.w));
    r.appendChild(t);
    r.insertAdjacentHTML('beforeend', SVG_CHEV);
    if (o.copy) r.addEventListener('click', function () {
      copyText(storefrontUrl(o.vendor)).then(function () {
        var b = t.querySelector('b'); var old = b.textContent; b.textContent = 'Link copied. Paste it in a text or email.';
        setTimeout(function () { b.textContent = old; }, 2600);
      }, function () {});
    });
    return r;
  }

  function hideShellHeading(mount) {
    // The Webflow page carries its own "Analytics" heading; the redraw draws its own
    // title row with the range buttons, so the shell's copy is hidden (same pattern
    // as lokali-payments-page.js hideShell). Only an exact "Analytics" heading.
    try {
      var hs = document.querySelectorAll('h1, h2, .heading, .page-heading');
      for (var i = 0; i < hs.length; i++) {
        if (/^\s*Analytics\s*$/.test(hs[i].textContent || '') && !mount.contains(hs[i]) && !(hs[i].closest && hs[i].closest('nav, aside, #sidebar-wrapper'))) { hs[i].style.display = 'none'; break; }
      }
      // The shell's old line under that heading (the redraw has its own).
      var ps = document.querySelectorAll('p, div');
      for (var j = 0; j < ps.length; j++) {
        if (!ps[j].children.length && /^\s*How many people opened your storefront/.test(ps[j].textContent || '') && !mount.contains(ps[j])) { ps[j].style.display = 'none'; break; }
      }
    } catch (e) {}
  }

  function render(mount, data, services, products, vendor, billing, photos, cfg, extra) {
    extra = extra || {};
    var views = (data && data.views) || [];
    var inq = (data && data.inquiries) || [];
    var con = (data && data.contacts) || [];
    var payAll = (data && data.payment_clicks) || [];
    // service_link moves to Got in touch here (F 12-07); see TOUCH_LABELS.
    var pay = payAll.filter(function (e) { return String(e.event_type) !== 'service_link'; });
    var touchTaps = con.concat(payAll.filter(function (e) { return String(e.event_type) === 'service_link'; }));
    var nReviews = typeof extra.reviews === 'number' ? extra.reviews : null;
    var qr = extra.qr; // vendor_qr_stats: Featured {allowed,total,d30}, others {allowed:false,has_scans}
    var scannedEver = qr && qr.ok !== false ? (qr.allowed ? (+qr.total || 0) > 0 : !!qr.has_scans) : null;

    var paidHist = !!(billing && billing.features && billing.features.analytics_enabled);
    var top = isTopTier(vendor, billing);
    var maxDays = top ? 360 : (paidHist ? 180 : 30);
    var histDays = top ? 360 : (paidHist ? 180 : 60); // rows the server lets us read (RLS)
    var days = maxDays >= 90 ? 90 : 30; // every plan that can opens on 90 days

    mount.innerHTML = '';
    hideShellHeading(mount);

    var notPublic = vendor && vendor.is_publish_ready === false;
    var liveSince = vendor ? ts(vendor.published_at || vendor.created_at) : 0;
    var liveDays = liveSince ? Math.max(1, Math.floor((Date.now() - liveSince) / DAY) + 1) : null;
    var everViews = views.length;

    // Title row
    var topRow = el('div', 'an-top');
    var tl = el('div');
    tl.appendChild(el('h1', 'an-h1', 'Analytics'));
    tl.appendChild(el('p', 'an-sub', 'Who found your storefront, and what they did.'));
    topRow.appendChild(tl);
    var range = el('div', 'an-range'); range.setAttribute('role', 'group'); range.setAttribute('aria-label', 'Time range');
    if (!notPublic) topRow.appendChild(range);
    mount.appendChild(topRow);
    var lockSlot = el('div'); mount.appendChild(lockSlot);

    var heroSlot = el('div'); mount.appendChild(heroSlot);
    var statsSlot = el('div'); mount.appendChild(statsSlot);

    var cols = el('div', 'an-cols');
    var colL = el('div', 'an-colL'), colR = el('div', 'an-colR');
    cols.appendChild(colL); cols.appendChild(colR);
    var nextSlot = el('div', 'an-o-next'), timeSlot = el('div', 'an-o-time'), lookSlot = el('div', 'an-o-look');
    var ckSlot = el('div', 'an-o-ck'), dmSlot = el('div', 'an-o-dm');
    colL.appendChild(timeSlot); colL.appendChild(lookSlot);
    colR.appendChild(nextSlot); colR.appendChild(ckSlot); colR.appendChild(dmSlot);
    mount.appendChild(cols);

    // ---- dynamic part: everything that follows the range ----
    function paint(d) {
      heroSlot.innerHTML = ''; statsSlot.innerHTML = ''; nextSlot.innerHTML = ''; timeSlot.innerHTML = ''; lookSlot.innerHTML = '';
      var span = d * DAY;
      var rangeTitle = (RANGES.filter(function (r) { return r.days === d; })[0] || RANGES[0]).title;
      var vN = inWin(views, 0, span);
      var touchRows = rowsIn(inq, 0, span).map(function () { return { event_type: 'message' }; }).concat(rowsIn(touchTaps, 0, span));
      var gN = touchRows.length;
      var payRows = rowsIn(pay, 0, span), pN = payRows.length;
      var small = vN < 50;

      // ---- hero ----
      var hero = el('div', 'an-hero');
      if (notPublic) {
        var lab0 = el('p', 'an-lab'); lab0.innerHTML = '<span class="an-rosedot" aria-hidden="true"></span>Not public yet'; hero.appendChild(lab0);
        hero.appendChild(el('p', 'an-big', 'Your storefront isn’t public yet, so nobody can visit.'));
        hero.appendChild(el('p', 'an-hsub', 'Finish the few things the checkup below lists and it goes live on The Market. Your address stays private.'));
        var fin = el('a', 'an-go', 'Finish your storefront'); fin.href = '/vendor-dashboard/profile#lok-sec-business';
        hero.appendChild(fin);
        heroSlot.appendChild(hero);
        return;
      }
      if (vN === 0) {
        var isNew = everViews === 0 && liveDays != null && liveDays < 14;
        hero.appendChild(el('p', 'an-lab', isNew ? 'Live for ' + plural(liveDays, 'day', 'days') : rangeTitle));
        hero.appendChild(el('p', 'an-big', isNew ? 'Your storefront is live. Nobody has visited yet, and that is normal this early.' : 'Nobody visited in the ' + rangeTitle.toLowerCase() + '.'));
        hero.appendChild(el('p', 'an-hsub', isNew ? 'Most first visits come from people you already know. Send your link to one customer today.' : 'Most visits start with a link you send. Send it to one customer today.'));
        hero.appendChild(copyButton('an-go', 'Copy your link', vendor));
        heroSlot.appendChild(hero);
        if (isNew) {
          nextSlot.appendChild(el('h2', 'an-h2', 'What shows up here after your first visits'));
          var gl = el('div', 'an-list an-ghost');
          [['eye', 'Who looked', 'How many times people opened your storefront'],
           ['link', 'What they looked at', 'Which services and products they opened'],
           ['star', 'What they did', 'Called, wrote, booked or bought']].forEach(function (g) {
            var r = el('div', 'an-row an-act');
            var ic = el('span', 'an-ico'); ic.innerHTML = ICO[g[0]]; r.appendChild(ic);
            var t = el('span', 't'); t.appendChild(el('b', null, g[1])); t.appendChild(el('span', null, g[2])); r.appendChild(t);
            gl.appendChild(r);
          });
          nextSlot.appendChild(gl);
        }
        return;
      }
      hero.appendChild(el('p', 'an-lab', rangeTitle));
      var s1 = 'Your storefront was opened ' + (vN === 1 ? 'once' : vN + ' times') + '.';
      var s2 = '';
      if (gN && pN) s2 = ' There ' + (gN === 1 ? 'was 1 tap' : 'were ' + gN + ' taps') + ' to reach you and ' + plural(pN, 'tap', 'taps') + ' to pay or book.';
      else if (gN) s2 = ' People reached out ' + (gN === 1 ? 'once' : gN + ' times') + '.';
      else if (pN) s2 = ' There ' + (pN === 1 ? 'was 1 tap' : 'were ' + pN + ' taps') + ' to pay or book.';
      hero.appendChild(el('p', 'an-big', s1 + s2));
      // A comparison only when both periods have 50+ and the server lets us read the
      // period before; always a count, never a percent.
      if (2 * d <= histDays) {
        var prevN = inWin(views, span, 2 * span);
        if (vN >= 50 && prevN >= 50 && prevN !== vN) {
          var diff = vN - prevN, prevName = d === 30 ? 'the 30 days before' : d === 90 ? 'the 90 days before' : 'the 6 months before';
          hero.appendChild(el('p', 'an-hsub', 'That is ' + Math.abs(diff) + (diff > 0 ? ' more' : ' fewer') + ' views than ' + prevName + '.'));
        }
      }
      heroSlot.appendChild(hero);
      // Honest unit until the visit log is readable by owners (see header note).
      var own = el('p', 'an-own'); own.innerHTML = SVG_INFO;
      own.appendChild(el('span', null, 'Views count every time one of your pages was opened, including when you open it yourself.'));
      heroSlot.appendChild(own);

      // ---- number boxes ----
      var stats = el('div', 'an-stats');
      stats.appendChild(stat('Views', vN, 'times your pages were opened'));
      var tc = {};
      touchRows.forEach(function (e) { var k = TOUCH_LABELS[String(e.event_type)] ? String(e.event_type) : 'other'; if (k === 'service_link') k = 'website'; tc[k] = (tc[k] || 0) + 1; });
      var tBits = [];
      TOUCH_ORDER.forEach(function (k) { if (tc[k]) tBits.push((k === 'other' ? 'Other' : TOUCH_LABELS[k]) + ' ' + tc[k]); });
      var gDetail = gN ? tBits.join(' · ') : 'That’s normal early on: most first messages come after a few weeks of sharing your page.';
      // Under 50 views plain counts only; at 50+ the rate shows in words (quick fixes 2026-11-23).
      if (gN && !small) gDetail += '. About ' + Math.max(1, Math.round(Math.min(100, gN / vN * 100))) + ' in every 100 views';
      stats.appendChild(stat('Got in touch', gN || null, gDetail, '/vendor-dashboard/leads'));
      var pc = {};
      payRows.forEach(function (e) { var k = PAY_LABELS[String(e.event_type)] ? String(e.event_type) : 'other_pay'; pc[k] = (pc[k] || 0) + 1; });
      var pBits = [];
      PAY_ORDER.forEach(function (k) { if (pc[k]) pBits.push(PAY_LABELS[k] + ' ' + pc[k]); });
      stats.appendChild(stat('Taps to pay or book', pN || null, pN ? pBits.join(' · ') : 'Taps to pay you, buy from your store or book'));
      var rDetail = nReviews == null ? 'Your review count could not load right now'
        : nReviews === 0 ? 'Your first goal is 5. One happy customer is enough to start'
        : nReviews < 5 ? (5 - nReviews) + ' more to reach 5' : 'You reached your first goal of 5';
      stats.appendChild(stat('Reviews', nReviews ? nReviews : null, rDetail));
      if (nReviews == null) stats.lastChild.querySelector('b').textContent = '–';
      statsSlot.appendChild(stats);
      if (extra.shares && (extra.shares.n > 0 || extra.shares.m > 0)) {
        var sn = extra.shares.n, sm = extra.shares.m;
        statsSlot.appendChild(el('p', 'an-shares', 'Shared by neighbors: ' + plural(sn, 'neighbor', 'neighbors') + ' shared your page' + (sm > 0 ? ', and ' + plural(sm, 'visit', 'visits') + ' came from their shares.' : '.')));
      }

      // ---- what to do next (max 2 rows) ----
      var rows = [];
      var wp = weekPick(vendor);
      if (wp) rows.push({ ico: wp.ico, small: 'This week’s one thing, same as your home page', t: wp.t, w: wp.w, href: wp.href });
      var pickKey = wp && wp.key;
      var monthsWord = d === 30 ? 'these 30 days' : d === 90 ? 'these 3 months' : d === 180 ? 'these 6 months' : 'this year';
      if (gN >= 1 && nReviews != null && nReviews < 5 && pickKey !== 'review') {
        rows.push({ ico: 'star', t: 'Ask one of them for a review', w: 'People reached out ' + (gN === 1 ? 'once' : gN + ' times') + ' in ' + monthsWord + ' and you have ' + (nReviews === 0 ? 'no reviews yet' : plural(nReviews, 'review', 'reviews')) + '. When a job goes well, send your review link the same day.', href: '/vendor-resources/review-link-guide' });
      } else if (vN < 5 && pickKey !== 'share') {
        rows.push({ ico: 'link', t: 'Send your link to one customer today', w: 'Most visits start with a link you send. Tap to copy it, then paste it in a text.', copy: true, vendor: vendor });
      } else if (scannedEver === false) {
        rows.push({ ico: 'qr', t: 'Put your code where customers pay', w: 'Nobody has scanned your printed code yet. A card by the register turns people you meet into visits.', href: '/vendor-dashboard/marketing' });
      }
      if (rows.length) {
        nextSlot.appendChild(el('h2', 'an-h2', 'What to do next'));
        var nl = el('div', 'an-list');
        rows.slice(0, 2).forEach(function (o) { nl.appendChild(actRow(o)); });
        nextSlot.appendChild(nl);
      }

      // ---- month by month / week by week (rows, no column charts) ----
      var buckets = [], heading, caption;
      if (d === 30 && !small) {
        heading = 'Week by week'; caption = 'Views in each of the last four weeks.';
        ['This week', 'Last week', '2 weeks ago', '3 weeks ago'].forEach(function (lab, i) {
          buckets.push({ name: lab, count: inWin(views, i * 7 * DAY, (i + 1) * 7 * DAY) });
        });
      } else {
        heading = 'Month by month';
        var nBlocks = d === 30 ? 2 : Math.round(d / 30);
        caption = d === 30 ? 'Views in the last 30 days and the 30 days before.' : 'Views in each 30 days of this range.';
        for (var i = 0; i < nBlocks; i++) {
          var lab = i === 0 ? 'Last 30 days' : i === 1 ? 'The 30 days before' : (d === 90 ? 'Before that' : i + ' to ' + (i + 1) + ' months ago');
          buckets.push({ name: lab, count: inWin(views, i * DAY30, (i + 1) * DAY30) });
        }
      }
      timeSlot.appendChild(el('h2', 'an-h2', heading));
      timeSlot.appendChild(el('p', 'an-cap', caption));
      var tlist = el('div', 'an-list');
      rankRows(tlist, buckets, 'view', 'views');
      timeSlot.appendChild(tlist);
      if (small) timeSlot.appendChild(el('p', 'an-note', d === 30 ? 'Small numbers jump around from month to month.' : 'Small numbers jump around from month to month. The whole ' + (d === 90 ? '3 months' : d === 180 ? '6 months' : '12 months') + ' tells you more than any one month.'));
      // Site-wide pattern (90 days, page_views: Fri 494, Sun 439, Mon 225; DATA-NOTES 2026-12-07).
      timeSlot.appendChild(el('p', 'an-site', 'Across Lokali, Friday and Sunday get the most visits. Post on Thursday so it is fresh.'));

      // ---- what they looked at ----
      var topSvc = topItems(views, 'service', services, 5, d);
      var topProd = topItems(views, 'product', products, 5, d);
      lookSlot.appendChild(el('h2', 'an-h2', 'What they looked at'));
      if (!topSvc.length && !topProd.length) {
        lookSlot.appendChild(el('p', 'an-cap', 'No views of your services or products yet. They’ll appear here as people open your pages.'));
      } else {
        if (topSvc.length || !(products || []).length) {
          lookSlot.appendChild(el('p', 'an-cap', topSvc.length ? 'Your services, by page views in this range. One visit can open several.' : 'No views of your services yet in this range.'));
          var sl = el('div', 'an-list'); rankRows(sl, topSvc, 'view', 'views'); lookSlot.appendChild(sl);
        }
        if ((products || []).length) { // no products on the storefront: the list is left off
          var pcap = el('p', 'an-cap', topProd.length ? 'Your products, by page views in this range.' : 'No views of your products yet in this range.');
          pcap.style.marginTop = '20px'; lookSlot.appendChild(pcap);
          var pl = el('div', 'an-list'); rankRows(pl, topProd, 'view', 'views'); lookSlot.appendChild(pl);
        }
      }
    }

    // ---- range buttons ----
    var buttons = [];
    RANGES.forEach(function (r) {
      var locked = r.days > maxDays;
      // The 12-month range is Featured-only; 90d/6mo are Pro+Featured (server window).
      var msg = r.days > 180
        ? 'See a whole year of visits on the Featured plan.'
        : '90-day and 6-month view history is included with the Pro and Featured plans.';
      var b = el('button');
      b.type = 'button';
      b.innerHTML = '<span class="lg"></span><span class="sh"></span>';
      b.querySelector('.lg').textContent = r.label; b.querySelector('.sh').textContent = r.short;
      if (locked) { b.insertAdjacentHTML('beforeend', SVG_LOCK); b.setAttribute('aria-label', r.label + ', not on your plan'); }
      b.setAttribute('aria-pressed', r.days === days ? 'true' : 'false');
      if (r.days === days) b.className = 'on';
      b.addEventListener('click', function () {
        if (locked) {
          // Tapping a locked range never changes the numbers; the note stays until another range is tapped.
          lockSlot.innerHTML = '';
          var n = el('div', 'an-locknote'); n.setAttribute('role', 'status');
          n.appendChild(el('span', null, msg));
          var a = el('a', null, 'Upgrade'); a.href = '/pricing'; n.appendChild(a);
          lockSlot.appendChild(n);
          return;
        }
        lockSlot.innerHTML = '';
        buttons.forEach(function (x) { x.className = ''; x.setAttribute('aria-pressed', 'false'); });
        b.className = 'on'; b.setAttribute('aria-pressed', 'true');
        paint(r.days);
      });
      buttons.push(b); range.appendChild(b);
    });

    paint(days);

    // ---- storefront checkup (kept; does not follow the range) ----
    var ck = buildCheckup(vendor, services, products, photos, cfg, billing);
    if (ck.total) {
      var ckCard = checkupCard(ck);
      ckSlot.appendChild(ckCard);
      _ckRefresh = function () {
        var ck2 = buildCheckup(vendor, services, products, photos, cfg, billing);
        var fresh = checkupCard(ck2);
        ckCard.parentNode.replaceChild(fresh, ckCard);
        ckCard = fresh;
      };
      _ckRefresh.vendor = vendor;
    }

    // Demand signals (2026-09-17): searches that found this vendor and searches
    // nearby that found nobody, from my_search_signals() (five-search floor is
    // server-side). Renders only once the RPC exists and has something to say.
    if (!notPublic) { try { demandCard(dmSlot, vendor, services, products); } catch (e) {} }

    // tier-aware upsell — hidden once the vendor is on the top tier (#67:
    // tier-agnostic label; a vendor could pick Pro or Featured on /pricing).
    // Free vendors hear about depth (cover photos, photos per listing,
    // bookings, Verified); Pro vendors hear about Featured.
    if (!top) {
      var up = el('div', 'an-up');
      var ut = el('div', 'an-up-txt');
      if (paidHist) {
        ut.appendChild(el('div', 'an-up-t', 'Get seen by more local customers'));
        // No badge claim: the customer-facing ★ Featured badge was removed by
        // decision (#86, 2026-07-18).
        ut.appendChild(el('div', 'an-up-s', 'Featured vendors rank at the top of their category, show more photos, and get everything Lokali offers.'));
      } else {
        ut.appendChild(el('div', 'an-up-t', 'Show customers more of your work'));
        ut.appendChild(el('div', 'an-up-s', 'Pro gives you 5 cover photos across the top of your storefront, 5 photos per listing, bookings straight from your page, and the Verified badge.'));
      }
      up.appendChild(ut);
      var btn = el('a', 'an-up-btn', paidHist ? 'Upgrade' : 'See what Pro includes'); btn.href = '/pricing';
      up.appendChild(btn);
      mount.appendChild(up);
    }
  }

  function unwrap(res) { return res && !res.error ? (res.data != null ? res.data : res) : null; }
  function asArray(x) { if (Array.isArray(x)) return x; if (x && Array.isArray(x.items)) return x.items; return []; }

  // The page rendered BLANK on mobile (2026-07-13): init ran at DOMContentLoaded,
  // and any of (a) LokaliAPI/adapter not installed yet, (b) the Supabase session
  // still restoring on a slow connection, or (c) a rejected fetch, ended with
  // nothing on screen — the old code either bailed silently or let Promise.all
  // reject with no .catch. Now: poll until the API + auth token exist, always
  // paint SOMETHING, and offer a retry on failure.
  function showLoading(mount, text) {
    mount.innerHTML = '';
    var c = el('div', 'an-load');
    c.appendChild(el('div', 'an-spin'));
    c.appendChild(el('div', 'an-load-t', text));
    mount.appendChild(c);
  }

  function showMsg(mount, text, withRetry) {
    mount.innerHTML = '';
    var c = el('div', 'an-load');
    c.appendChild(el('div', 'an-load-t', text));
    if (withRetry) {
      var b = document.createElement('button');
      b.textContent = 'Try again';
      b.type = 'button'; b.className = 'an-go'; // the one button on this screen
      b.style.width = 'auto';
      // Restart the FULL boot — the old handler called load() directly, which
      // threw (and blanked the page) when the retry was needed because the
      // API/adapter never arrived in the first place.
      b.addEventListener('click', function () { init(0); });
      c.appendChild(b);
    }
    mount.appendChild(c);
  }

  function apiReady() {
    var A = window.LokaliAPI;
    if (!A || !A.leads || typeof A.leads.analytics !== 'function') return false;
    // Wait for the restored auth token too — calling before the session is
    // back gets an anon 401/empty and used to strand the page blank.
    try { return !!(typeof A.getToken === 'function' ? A.getToken() : true); } catch (e) { return true; }
  }

  function load(mount, attempt) {
    var API = window.LokaliAPI;
    var calls = [
      API.leads.analytics(),
      API.services && API.services.getMine ? API.services.getMine() : Promise.resolve(null),
      API.products && API.products.getMine ? API.products.getMine() : Promise.resolve(null),
      API.vendors && API.vendors.me ? API.vendors.me() : Promise.resolve(null),
      // Billing = plan truth (vendor row has no plan field); best-effort.
      API.plans && API.plans.getMyBilling ? API.plans.getMyBilling().catch(function () { return null; }) : Promise.resolve(null)
    ];
    Promise.all(calls).then(function (r) {
      var data = unwrap(r[0]);
      if (!data) {
        if (attempt < 1) { setTimeout(function () { load(mount, attempt + 1); }, 2500); return; }
        showMsg(mount, 'Analytics are taking a moment to load.', true);
        return;
      }
      var vendor = unwrap(r[3]);
      // vendors.me() answers { vendor: row } (adapter vendorMe), not the row.
      // v1.4.421 read the wrapper: every vendor-side check saw undefined and
      // the extras below had no id, so a complete storefront showed "9 to do"
      // (F, 2026-09-16). Unwrap once here; the raw row is what buildCheckup
      // and isTopTier expect.
      if (vendor && vendor.vendor && typeof vendor.vendor === 'object') vendor = vendor.vendor;
      // Checkup extras (portfolio photos + availability config): best-effort,
      // both owner-scoped reads on the Supabase client; a miss just hides
      // the gallery/booking rows rather than blocking the page.
      var S = window.LokaliSupabaseAPI, vid = vendor && vendor.id;
      var extras = (S && vid != null)
        ? Promise.all([
            S.photos && S.photos.list ? S.photos.list('vendor', vid).catch(function () { return null; }) : null,
            S.availability && S.availability.getConfig ? S.availability.getConfig(vid).catch(function () { return null; }) : null,
            // 2026-12-07 redraw, all existing owner reads, best-effort (a miss hides that bit only):
            // the Reviews box (same reviews.forVendor read the dashboard home uses),
            API.reviews && API.reviews.forVendor ? API.reviews.forVendor(vid).catch(function () { return null; }) : null,
            // the printed-code tip (vendor_qr_stats: Featured gets numbers, others has_scans),
            S.marketing && S.marketing.qrStats ? S.marketing.qrStats(vid).catch(function () { return null; }) : null,
            // and the shares line (was the Shares box; unique customer sharers + landings).
            API.share && API.share.count ? API.share.count().catch(function () { return null; }) : null
          ])
        : Promise.resolve([null, null, null, null, null]);
      return extras.then(function (x) {
        var rv = unwrap(x[2]), revItems = rv && Array.isArray(rv.items) ? rv.items : (Array.isArray(rv) ? rv : null);
        var qr = x[3] && !x[3].error ? x[3].data : null;
        var sh = unwrap(x[4]);
        var extra = {
          reviews: revItems ? revItems.length : null,
          qr: qr,
          shares: sh ? { n: Number(sh.unique_sharers) || 0, m: Number(sh.landings) || 0 } : null
        };
        render(mount, data, asArray(unwrap(r[1])), asArray(unwrap(r[2])), vendor, unwrap(r[4]), asArray(unwrap(x[0])), unwrap(x[1]), extra);
      });
    }).catch(function (err) {
      console.warn('[lokali-analytics] load failed', err);
      if (attempt < 1) { setTimeout(function () { load(mount, attempt + 1); }, 2500); return; }
      showMsg(mount, "We couldn't load your analytics.", true);
    });
  }

  function init(tries) {
    tries = tries || 0;
    var mount = document.getElementById('lok-analytics-section');
    if (!mount) return;
    injectStyles();
    // Spinner up FIRST — also covers the ready-API-but-slow-fetch case, so the
    // page never sits on static/blank content while data loads (Francesca
    // 2026-08-13: mobile "doesn't load" reports).
    if (tries === 0) showLoading(mount, 'Loading your analytics…');
    if (!apiReady()) {
      if (tries < 120) { setTimeout(function () { init(tries + 1); }, 250); return; } // ~30s of patience for slow mobile session restores
      showMsg(mount, "We couldn't load your analytics.", true);
      return;
    }
    load(mount, 0);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(0); });
  else init(0);
})();
