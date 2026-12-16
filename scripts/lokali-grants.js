/*
 * lokali-grants.js — "Grants you can apply for" card on the vendor dashboard
 * home (/vendor-dashboard/dashboard). #256, F 2026-11-19.
 *
 * WHAT IT IS (F: "for now we just list the grants and people decide to apply
 * as needed"): one plain list, the same for every plan. Name, who can apply,
 * amount, deadline, what it costs to apply, Apply (opens the funder's own page
 * in a new tab). No matching, no questions, no reminders. Soonest deadline first, at most
 * five (grants_open() limit, F 2026-12-01: fee grants included); the first three show,
 * "Show all N" opens the rest.
 *
 * DATA: grants_open() (patch_grants_list.sql) — signed-in only, returns live
 * grants whose deadline is today or later, so closed grants drop off on their
 * own. The list itself is maintained by the monthly refresh, never from here.
 * Apply taps call log_grant_tap(id), fire-and-forget: one row per grant per
 * storefront per day, with the plan at tap time. That count decides whether a
 * paid version is ever built.
 *
 * FEES (F 2026-12-01: "I don't mind paying as long as it's not cost
 * prohibitve"): a grant may charge up to $25 to apply (fee_cents, capped in
 * the table by patch_grants_fee.sql) and every row says so: "Free to apply" or
 * "$15 to apply". Until 2026-12-01 the card promised free-only, which three of
 * the first five grants were not. 2026-12-03 (F "Bring back my Option B"): this
 * replaces v1.4.712's peach "Fee to apply" chip. A read without fee_cents falls
 * back to no_fee: "Fee to apply" / "Free to apply" in the same plain line, and
 * with neither key there is no fee line at all rather than a guess.
 *
 * "I APPLIED" + "NEW" (F 2026-12-16: "once they applied, it should collapse to
 * save space", "I would want it so that i could see if new ones have popped
 * up"): each grant has an "I applied" button. A tap takes the grant off the
 * list (the next one moves up) and leaves one closed line at the bottom,
 * "You applied for N", which opens to "Put it back". Stored per storefront by
 * set_grant_applied(); read with grants_for_me() (patch_grants_applied.sql),
 * which is grants_open() minus the caller's applied grants plus that short
 * list. No x: "I applied" is a fact about the vendor, an x would also mean
 * "not interested". "New" is per device (localStorage lokGrantsSeen): a grant
 * this device has not shown in the open list before, never on a first visit.
 * Without grants_for_me() the card is the plain list from grants_open().
 *
 * PLACEMENT: appended at the END of the home column (after the quick actions
 * and the standing cards), because F found the home page busy (2026-09-20);
 * it never pushes the status, tiles or next step down. Self-hides when the
 * list is empty or the call fails.
 *
 * Mount: none needed. Script tag (integrity-pinned, footer) on the dashboard
 * page only (site-move/snapshot/origin-pages/vendor-dashboard/dashboard). Waits for window.LokaliSupabaseReady, so its
 * position relative to the sitewide bundle does not matter. Idempotent.
 *
 * Two mirrored copies (repo rule — edit BOTH, byte-identical):
 *   scripts/lokali-grants.js
 *   lokali-webflow-scripts/scripts/lokali-grants.js
 */
(function () {
  'use strict';

  if (window.__lokGrants) return;
  window.__lokGrants = true;

  var SHOW_FIRST = 3;
  var SOON_DAYS = 14;
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  var CSS =
    '#lok-grants{background:#fff;border:.5px solid #EEEDF6;border-radius:12px;padding:18px;margin-top:16px;min-width:0;box-sizing:border-box;' +
      'font-family:"Plus Jakarta Sans",-apple-system,sans-serif;color:#1A1829;}' +
    '#lok-grants *{box-sizing:border-box;font-family:inherit;}' +
    '#lok-grants{padding:0;}#lok-grants.open{padding:0 0 18px;}#lok-grants #lok-grants-body{padding:0 18px;}#lok-grants #lok-grants-body[hidden]{display:none;}#lok-grants #lok-grants-body .lg-t{display:none;}' +
    '#lok-grants .lg-line{display:flex;justify-content:space-between;align-items:center;gap:12px;width:100%;background:none;border:0;padding:14px 18px;cursor:pointer;font-size:14.5px;color:#1A1829;text-align:left;}' +
    '#lok-grants .lg-line b{font-weight:700;}' +
    '#lok-grants .lg-see{color:#6002EE;font-weight:700;white-space:nowrap;}' +
    '#lok-grants .lg-line:focus-visible{outline:3px solid #6002EE;outline-offset:-3px;border-radius:12px;}' +
    '#lok-grants .lg-hd{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:12px;}' +
    '#lok-grants .lg-t{font-size:17px;font-weight:800;letter-spacing:-.2px;line-height:1.3;margin:0;}' +
    '#lok-grants .lg-s{font-size:13.5px;color:#4A4761;margin:2px 0 0;line-height:1.45;}' +
    '#lok-grants .lg-upd{font-size:11.5px;font-weight:700;color:#17784A;background:#E7F6EE;border-radius:20px;padding:3px 10px;white-space:nowrap;}' +
    '#lok-grants .lg-list{display:flex;flex-direction:column;gap:8px;margin:0;padding:0;list-style:none;}' +
    '#lok-grants .lg-row{border:1px solid #EEEDF6;border-radius:12px;padding:12px 14px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 14px;align-items:center;}' +
    '#lok-grants .lg-row[hidden]{display:none!important;}' +
    '#lok-grants .lg-name{font-size:15px;font-weight:700;line-height:1.3;margin:0;}' +
    '#lok-grants .lg-who{font-size:13px;color:#4A4761;line-height:1.45;margin:2px 0 0;}' +
    '#lok-grants .lg-side{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end;}' +
    '#lok-grants .lg-amt{font-size:16px;font-weight:800;color:#6002EE;white-space:nowrap;font-variant-numeric:tabular-nums;}' +
    '#lok-grants .lg-due{font-size:11.5px;font-weight:700;border-radius:20px;padding:3px 9px;white-space:nowrap;background:#F1ECFE;color:#6002EE;}' + // quick fixes 2026-11-23: one lavender chip for every grant, no peach 'soon' state
    '#lok-grants .lg-fee{font-size:12.5px;font-weight:700;color:#4A4761;line-height:1.45;margin:4px 0 0;}' +
    '#lok-grants .lg-go{display:inline-block;font-size:13px;font-weight:700;color:#6002EE;background:#fff;border:1px solid #6002EE;border-radius:10px;padding:6px 12px;text-decoration:none;white-space:nowrap;}' +
    '#lok-grants .lg-go:hover{background:#F0E6FF;}' +
    '#lok-grants .lg-go:focus-visible,#lok-grants .lg-more:focus-visible{outline:3px solid #6002EE;outline-offset:2px;}' +
    '#lok-grants .lg-more{margin-top:10px;font-size:13.5px;font-weight:700;color:#6002EE;background:none;border:0;padding:4px 0;cursor:pointer;}' +
    '#lok-grants .lg-note{margin:10px 0 0;font-size:12px;color:#6E6A85;line-height:1.45;}' +
    '#lok-grants .lg-new{display:inline-block;font-size:11px;font-weight:700;color:#17784A;background:#E7F6EE;border-radius:20px;padding:2px 8px;margin-left:4px;vertical-align:middle;white-space:nowrap;}' +
    '#lok-grants .lg-act{display:flex;gap:8px;width:0;min-width:100%;margin-left:-8px;justify-content:flex-end;}' +
    '#lok-grants .lg-did{font-size:13px;font-weight:700;color:#4A4761;background:#fff;border:1px solid #D9D6E8;border-radius:10px;padding:6px 12px;cursor:pointer;white-space:nowrap;}' +
    '#lok-grants .lg-did:hover{background:#F7F6FB;}' +
    '#lok-grants .lg-none{font-size:13.5px;color:#4A4761;line-height:1.45;margin:0;}' +
    '#lok-grants .lg-ap{margin-top:12px;border-top:1px solid #EEEDF6;padding-top:6px;}' +
    '#lok-grants .lg-ap-line{display:flex;justify-content:space-between;align-items:center;gap:12px;width:100%;background:none;border:0;padding:6px 0;cursor:pointer;font-size:13.5px;font-weight:700;color:#4A4761;text-align:left;}' +
    '#lok-grants .lg-tick{color:#17784A;}' +
    '#lok-grants .lg-ap-see,#lok-grants .lg-back{color:#6002EE;font-weight:700;white-space:nowrap;}' +
    '#lok-grants .lg-ap-list{list-style:none;margin:4px 0 0;padding:0;display:flex;flex-direction:column;gap:6px;}' +
    '#lok-grants .lg-ap-list[hidden]{display:none;}' +
    '#lok-grants .lg-ap-list li{display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:13.5px;color:#1A1829;}' +
    '#lok-grants .lg-ap-amt{color:#4A4761;font-weight:700;margin-left:4px;}' +
    '#lok-grants .lg-back{background:none;border:0;padding:4px 0;cursor:pointer;font-size:13px;}' +
    '#lok-grants .lg-did:focus-visible,#lok-grants .lg-ap-line:focus-visible,#lok-grants .lg-back:focus-visible{outline:3px solid #6002EE;outline-offset:2px;border-radius:8px;}' +
    '#lok-grants .lg-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;margin:0;}' +
    '#lok-grants[hidden]{display:none;}' +
    '@media (max-width:560px){#lok-grants .lg-row{grid-template-columns:minmax(0,1fr);}#lok-grants .lg-side,#lok-grants .lg-act{justify-content:flex-start;}}';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function safeUrl(u) { return /^https:\/\/[^\s<>"']+$/.test(String(u || '')) ? String(u) : ''; }
  function parseDay(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
  function todayLocal() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function daysLeft(iso) { var d = parseDay(iso); return d ? Math.round((d - todayLocal()) / 86400000) : null; }
  function shortDate(iso) { var d = parseDay(iso); return d ? MONTHS[d.getMonth()] + ' ' + d.getDate() : ''; }

  function dueChip(g) {
    // Quick fixes 2026-11-23 (team review, F 'Yes, all eight'): always the date,
    // never a countdown ('Closes today' / 'Closes tomorrow' read as pressure).
    var text;
    if (g.closes_label) text = g.closes_label;
    else if (!parseDay(g.closes_on)) text = 'Open all year';
    else text = 'Open until ' + shortDate(g.closes_on);
    return '<span class="lg-due">' + esc(text) + '</span>';
  }

  // What it costs to apply. Plain text under the "who" line, not a second chip
  // (one lavender chip per grant, 2026-11-23) and not a fourth item beside the
  // amount, which squeezed the text column on the half-width dashboard card.
  // No value from the server = say nothing.
  function feeText(g) {
    var c = Number(g.fee_cents);
    if (g.fee_cents == null || isNaN(c) || c < 0) {
      if (g.no_fee === true) return 'Free to apply';
      if (g.no_fee === false) return 'Fee to apply';
      return '';
    }
    if (c === 0) return 'Free to apply';
    return '$' + (c % 100 === 0 ? String(c / 100) : (c / 100).toFixed(2)) + ' to apply';
  }

  // ── "I applied" + "New" (F 2026-12-16) ─────────────────────────────────
  // S.open / S.applied come from grants_for_me() (patch_grants_applied.sql).
  // If that function is not there, the card falls back to grants_open() and
  // shows the plain list without the "I applied" button (canMark false).
  var S = { open: [], applied: [], canMark: false, moreOpen: false, apOpen: false, busy: false, said: '' };
  var SEEN_KEY = 'lokGrantsSeen';
  var seen0 = null; // ids this device had seen when the page loaded; null = first visit

  function readSeen() {
    try {
      var a = JSON.parse(window.localStorage.getItem(SEEN_KEY));
      return Array.isArray(a) ? a.map(Number) : null;
    } catch (e) { return null; }
  }
  function markSeen() {
    try {
      var all = (readSeen() || []).concat(S.open.concat(S.applied).map(function (g) { return Number(g.id); }));
      var uniq = all.filter(function (v, i) { return v && all.indexOf(v) === i; }).slice(-200);
      window.localStorage.setItem(SEEN_KEY, JSON.stringify(uniq));
    } catch (e) { /* private window: nothing is ever "new", the list still works */ }
  }
  // New = this device has opened the list before and this grant was not in it.
  function isNew(g) { return !!seen0 && seen0.indexOf(Number(g.id)) === -1; }
  function newCount() { return S.open.filter(isNew).length; }
  function plural(n) { return n + (n === 1 ? ' grant' : ' grants'); }

  function lineHtml(open) {
    var k = open ? 0 : newCount();
    var txt = S.open.length
      ? '<b>' + plural(S.open.length) + '</b> you can apply for'
      : '<b>You applied for ' + plural(S.applied.length) + '</b>';
    return '<span>' + txt + (k ? ' <span class="lg-new">' + k + ' new</span>' : '') + '</span>' +
      '<span class="lg-see">' + (open ? 'Hide the list' : 'See the list ›') + '</span>';
  }

  function bodyHtml() {
    var newest = S.open.reduce(function (a, g) { return String(g.verified_on || '') > a ? String(g.verified_on) : a; }, '');
    var rows = S.open.map(function (g, i) {
      var url = safeUrl(g.url);
      return '<li class="lg-row"' + (i >= SHOW_FIRST && !S.moreOpen ? ' hidden' : '') + '>' +
        '<div><p class="lg-name">' + esc(g.name) + (isNew(g) ? ' <span class="lg-new">New</span>' : '') + '</p><p class="lg-who">' + esc(g.who) + '</p>' +
          (feeText(g) ? '<p class="lg-fee">' + esc(feeText(g)) + '</p>' : '') + '</div>' +
        '<div class="lg-side"><span class="lg-amt">' + esc(g.amount) + '</span>' + dueChip(g) +
          '<span class="lg-act"><a class="lg-go" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer" data-grant="' + esc(g.id) + '"' +
          ' aria-label="Apply for the ' + esc(g.name) + (feeText(g) ? ', ' + esc(feeText(g).toLowerCase()) : '') + ' (opens the grant\'s website in a new tab)">Apply</a>' +
          (S.canMark ? '<button type="button" class="lg-did" data-applied="' + esc(g.id) + '"' +
            ' aria-label="I applied for the ' + esc(g.name) + '. Takes it off this list.">I applied</button>' : '') + '</span></div>' +
      '</li>';
    }).join('');
    var ap = '';
    if (S.applied.length) {
      ap = '<div class="lg-ap"><button type="button" class="lg-ap-line" aria-expanded="' + S.apOpen + '" aria-controls="lok-grants-ap">' +
          '<span><span class="lg-tick" aria-hidden="true">✓</span> You applied for ' + S.applied.length + '</span>' +
          '<span class="lg-ap-see">' + (S.apOpen ? 'Hide' : 'Show ›') + '</span></button>' +
        '<ul class="lg-ap-list" id="lok-grants-ap"' + (S.apOpen ? '' : ' hidden') + '>' +
        S.applied.map(function (g) {
          return '<li><span class="lg-ap-name">' + esc(g.name) + (g.amount ? ' <span class="lg-ap-amt">' + esc(g.amount) + '</span>' : '') + '</span>' +
            '<button type="button" class="lg-back" data-back="' + esc(g.id) + '" aria-label="Put the ' + esc(g.name) + ' back on the list">Put it back</button></li>';
        }).join('') + '</ul></div>';
    }
    return '<div class="lg-hd"><div><h2 class="lg-t" id="lok-grants-t">Grants you can apply for</h2>' +
        '<p class="lg-s">Money for small businesses that you don\'t pay back.</p></div>' +
        (newest ? '<span class="lg-upd">Updated ' + esc(shortDate(newest)) + '</span>' : '') + '</div>' +
      (S.open.length ? '<ul class="lg-list">' + rows + '</ul>'
        : '<p class="lg-none">Nothing else to apply for right now. New grants show up here when we find them.</p>') +
      (S.open.length > SHOW_FIRST ? '<button type="button" class="lg-more" aria-expanded="' + S.moreOpen + '">' +
        (S.moreOpen ? 'Show fewer' : 'Show all ' + S.open.length + ' grants') + '</button>' : '') +
      '<p class="lg-note">We check every grant on its own website each month. Some charge a small fee to apply; it\'s shown on each one, and we don\'t list any above $25. Lokali isn\'t part of these programs.</p>' +
      ap;
  }

  function paint(focusSel) {
    var card = document.getElementById('lok-grants');
    if (!card) return;
    if (!S.open.length && !S.applied.length) { card.hidden = true; return; }
    card.hidden = false;
    var ln = card.querySelector('.lg-line'), bodyEl = card.querySelector('#lok-grants-body');
    var open = ln.getAttribute('aria-expanded') === 'true';
    ln.innerHTML = lineHtml(open);
    bodyEl.innerHTML = bodyHtml();
    var sr = card.querySelector('.lg-sr');
    if (sr && sr.textContent !== S.said) sr.textContent = S.said;
    if (open) markSeen();
    if (focusSel) { var f = card.querySelector(focusSel); if (f) { try { f.focus(); } catch (e) {} } }
  }

  function setData(d) {
    S.open = (d.open || []).filter(function (g) { return g && safeUrl(g.url); });
    S.applied = (d.applied || []).filter(function (g) { return g && g.id; });
    S.canMark = !!d.canMark;
  }

  function mark(id, on) {
    if (S.busy || !S.canMark || !window.LokaliSupabase) return;
    S.busy = true;
    var from = on ? S.open : S.applied, hit = null;
    for (var i = 0; i < from.length; i++) if (Number(from[i].id) === id) { hit = from.splice(i, 1)[0]; break; }
    if (hit && on) S.applied.push(hit);
    if (hit && on) S.apOpen = false;
    S.said = hit ? (on ? hit.name + ' moved to grants you applied for.' : hit.name + ' is back on the list.') : '';
    paint(S.applied.length ? '.lg-ap-line' : '.lg-line');
    function after() {
      load(function (d) {
        S.busy = false;
        if (!d) return;
        setData(d);
        // the repaint replaces the buttons: keep the keyboard where it was
        var card = document.getElementById('lok-grants'), el = document.activeElement;
        var mine = !el || el === document.body || (card && card.contains(el));
        paint(mine ? (S.applied.length ? '.lg-ap-line' : '.lg-line') : null);
      });
    }
    try {
      window.LokaliSupabase.rpc('set_grant_applied', { p_grant_id: id, p_applied: on }).then(after, after);
    } catch (err) { after(); }
  }

  function render() {
    if ((!S.open.length && !S.applied.length) || document.getElementById('lok-grants')) return;
    var anchor = document.querySelector('.div-block-168') || document.getElementById('lok-cols');
    if (!anchor || !anchor.parentNode) return;

    if (!document.getElementById('lok-grants-css')) {
      var st = document.createElement('style'); st.id = 'lok-grants-css'; st.textContent = CSS;
      document.head.appendChild(st);
    }

    seen0 = readSeen();
    if (!seen0) markSeen(); // first visit on this device: nothing is "new" yet

    var card = document.createElement('section');
    card.id = 'lok-grants';
    card.setAttribute('aria-labelledby', 'lok-grants-t');
    // One-page changes 2026-11-23 (team review, F 'Build all four'): the card starts
    // as one line, '5 grants you can apply for · See the list'; the list opens in
    // place. It used to take about two phone screens above 'What happened'.
    card.innerHTML = '<button type="button" class="lg-line" aria-expanded="false" aria-controls="lok-grants-body"></button>' +
      '<div id="lok-grants-body" hidden></div><p class="lg-sr" role="status" aria-live="polite"></p>';
    anchor.parentNode.appendChild(card);
    paint();

    var ln = card.querySelector('.lg-line'), bodyEl = card.querySelector('#lok-grants-body');
    ln.addEventListener('click', function () {
      var open = ln.getAttribute('aria-expanded') === 'true';
      bodyEl.hidden = open;
      ln.setAttribute('aria-expanded', String(!open));
      card.classList.toggle('open', !open);
      ln.innerHTML = lineHtml(!open);
      if (!open) markSeen();
    });

    card.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target : null;
      if (!t) return;
      var a = t.closest('a[data-grant]');
      if (a) {
        var id = Number(a.getAttribute('data-grant'));
        if (!id || !window.LokaliSupabase) return;
        try { window.LokaliSupabase.rpc('log_grant_tap', { p_grant_id: id }).then(null, function () {}); } catch (err) { /* never block the link */ }
        return;
      }
      var did = t.closest('button[data-applied]');
      if (did) return mark(Number(did.getAttribute('data-applied')), true);
      var back = t.closest('button[data-back]');
      if (back) return mark(Number(back.getAttribute('data-back')), false);
      if (t.closest('.lg-more')) { S.moreOpen = !S.moreOpen; S.said = ''; return paint('.lg-more'); }
      if (t.closest('.lg-ap-line')) { S.apOpen = !S.apOpen; S.said = ''; return paint('.lg-ap-line'); }
    });
  }

  function whenAnchor(cb) {
    var tries = 0;
    (function poll() {
      if (document.querySelector('.div-block-168') || document.getElementById('lok-cols')) return cb();
      if (++tries < 40) setTimeout(poll, 250);
    })();
  }

  // cb({open, applied, canMark}) or cb(null) when nothing could be read.
  function load(cb) {
    var sb = window.LokaliSupabase;
    function legacy() {
      sb.rpc('grants_open').then(function (res) {
        cb(res && !res.error && Array.isArray(res.data) ? { open: res.data, applied: [], canMark: false } : null);
      }, function () { cb(null); });
    }
    sb.rpc('grants_for_me').then(function (res) {
      var d = res && !res.error ? res.data : null;
      if (d && Array.isArray(d.open)) return cb({ open: d.open, applied: Array.isArray(d.applied) ? d.applied : [], canMark: d.can_mark === true });
      legacy();
    }, legacy);
  }

  function boot() {
    if (!window.LokaliSupabase) return;
    load(function (d) {
      if (!d) return; // hide on failure
      setData(d);
      if (!S.open.length && !S.applied.length) return;
      whenAnchor(render);
    });
  }

  // Order-proof start: this file is a registered page script, so it may run
  // before OR after the sitewide bundle that creates LokaliSupabaseReady.
  // Wait for it (up to ~15s), then for the DOM, then boot once.
  var waited = 0;
  (function start() {
    if (window.LokaliSupabaseReady && typeof window.LokaliSupabaseReady.then === 'function') {
      window.LokaliSupabaseReady.then(function () {
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
        else boot();
      }, function () { /* client failed to start: no card */ });
      return;
    }
    if (++waited < 150) setTimeout(start, 100);
  })();
})();
