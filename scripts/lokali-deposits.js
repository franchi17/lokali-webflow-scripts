/*
 * Lokali - "Ask for payment" on the vendor's Leads page (#231 deposits).
 * F 2026-12-04 "Now build the deposits". Drawing + 5-expert review:
 * docs/design/service-payments-2026-12/ in the Lokali repo.
 *
 * Loaded on /vendor-dashboard/leads AFTER the sitewide bundle and BEFORE
 * lokali-leads.js, which calls window.LokaliDeposits.rowBlock(lead) on every
 * Replied / Won row. Everything shown is read with the vendor's own session
 * (database access rules: owner-only, the link secret never readable); every
 * write goes through lokali-api (/deposit/request, /deposit/rule), which checks
 * the rules again in the database.
 *
 * v1 limits (said on screen): only for services Texas does not tax.
 *
 * 2026-12 "Ask for the rest" / "Charge for a service" (F "let's build it"): once
 * patch_service_payments.sql is in, a paid deposit shows what is left with an
 * "Ask for the rest" button, and the Ask for payment panel offers "No deposit?
 * Charge the whole price". The screens live in lokali-service-pay.js, loaded from
 * this file's own folder the first time they are needed. Before the database
 * change is in (no `kind` column), everything here works exactly as before.
 */
(function () {
  'use strict';
  if (window.LokaliDeposits) return;

  var BASE = ((window.LOKALI_BILLING_BASE ? String(window.LOKALI_BILLING_BASE) : 'https://lokali-api.vercel.app/api/lokali')).replace(/\/$/, '');
  var FONT = '"Plus Jakarta Sans",-apple-system,sans-serif';
  var INK = '#1A1829', DUSK = '#4A4761', GRAY = '#6E6A85', VIOLET = '#6002EE', LAV = '#F1ECFE', LINE = '#E4DFF6';

  // Same list as lokali-api lib/deposits.ts DEPOSIT_UNTAXED (the server decides; this only hides choices).
  var UNTAXED = ['acupuncture', 'after-school', 'brow-shaping', 'business-insurance', 'business-plans', 'childcare',
    'commercial-leasing', 'consulting', 'copywriting', 'djs-entertainers', 'education', 'estate-planning', 'esthetics',
    'executive-trainings', 'family-law', 'financial-coaching', 'financial-consulting', 'financial-coordination',
    'financial-planning', 'hair-styling', 'home-baker', 'immigration-law', 'insurance', 'investments', 'kids-art-classes',
    'language-instruction', 'lash-extensions', 'learning-support', 'life-coaching', 'makeup', 'mental-wellness',
    'mobile-beauty', 'mortgage-lending', 'music-lessons', 'nails', 'nervous-system-regulation', 'notary',
    'nutrition-coaching', 'personal-training', 'real-estate-agents', 'real-estate-law', 'reiki-energy', 'spray-tanning',
    'sports-coaching', 'tax-preparation', 'teeth-whitening', 'trademark-business-law', 'travel-planning', 'tutoring'];

  var state = { loaded: false, loading: null, vendorId: null, live: false, rule: null, services: [], byInquiry: {}, kinds: false, all: [], dead: {} };
  var blocks = [];
  var SELF = (document.currentScript && document.currentScript.src) || '';
  var SP_SRC = SELF ? SELF.replace(/lokali-deposits(\.min)?\.js(\?.*)?$/, 'lokali-service-pay.js') : '';
  var spLoading = null;
  // The shared "rest / whole price" screens. Answers the module, or null when it can't be used.
  function servicePay() {
    if (!state.kinds || !SP_SRC || SP_SRC === SELF) return Promise.resolve(null);
    if (!spLoading) spLoading = new Promise(function (ok) {
      if (window.LokaliServicePay) return ok();
      var sc = document.createElement('script'); sc.src = SP_SRC; sc.async = true; sc.onload = ok; sc.onerror = ok; document.head.appendChild(sc);
    }).then(function () {
      var M = window.LokaliServicePay;
      if (!M) { spLoading = null; return null; }
      return M.ready().then(function (on) { return on ? M : null; });
    });
    return spLoading;
  }
  function notExpired(q) { return new Date(q.expires_at).getTime() > Date.now(); }
  function paidRest(depId) { return state.all.filter(function (q) { return q.kind === 'balance' && q.parent_id === depId && q.status === 'paid' && !state.dead[q.id]; })[0] || null; }
  function openRest(depId) { return state.all.filter(function (q) { return q.kind === 'balance' && q.parent_id === depId && q.status === 'open' && notExpired(q); })[0] || null; }
  function reload() { state.loading = null; return load(); }

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function money(c) { var d = (Number(c) || 0) / 100; return '$' + d.toLocaleString('en-US', { minimumFractionDigits: (d % 1) ? 2 : 0, maximumFractionDigits: 2 }); }
  function dollarsToCents(v) { var t = String(v || '').replace(/[$,\s]/g, ''); if (!/^\d+(\.\d{0,2})?$/.test(t)) return NaN; return Math.round(parseFloat(t) * 100); }
  function shortDate(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  function dayText(ymd) { var d = new Date(ymd + 'T12:00:00'); return isNaN(d) ? ymd : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); }
  // SEC-152: the name is typed by the shopper on the public inquiry form and is placed into
  // innerHTML below, so keep only letters, numbers, apostrophes, hyphens and dots (no markup).
  function firstName(n) {
    var f = String(n || '').trim().split(/\s+/)[0] || '';
    if (f === 'Someone' || f.indexOf('@') > -1) return '';
    try { f = f.replace(new RegExp('[^\\p{L}\\p{M}\\p{N}\u2019\'.-]', 'gu'), ''); }
    catch (e) { f = f.replace(/[^A-Za-z0-9\u00C0-\u024F\u2019'.-]/g, ''); }
    return f.slice(0, 40);
  }
  function todayYmd(plus) { var d = new Date(Date.now() + (plus || 0) * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }

  function client() { return window.LokaliSupabase; }
  function token() { var A = window.LokaliAuth; if (!A || typeof A.token !== 'function') return Promise.reject(new Error('no auth')); return Promise.resolve().then(function () { return A.token(); }); }
  function call(method, path, body) {
    return token().then(function (jwt) {
      if (!jwt) throw new Error('Not signed in');
      return fetch(BASE + path, { method: method, headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + jwt }, body: body ? JSON.stringify(body) : undefined });
    }).then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { ok: res.ok, status: res.status, data: d || {} }; }); });
  }

  function injectStyles() {
    if (document.getElementById('lok-dep-css')) return;
    var s = el('style'); s.id = 'lok-dep-css';
    s.textContent =
      '.lok-dep{grid-column:1/-1;margin:0 0 6px 40px;font:500 13px/1.5 ' + FONT + ';color:' + DUSK + ';}' +
      '.lok-dep *{box-sizing:border-box;}' +
      '.lok-dep .dp-open{font:600 13px/1 ' + FONT + ';border-radius:10px;padding:9px 14px;border:1px solid #D9CCF5;background:' + LAV + ';color:' + VIOLET + ';cursor:pointer;}' +
      '.lok-dep .dp-line{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;}' +
      '.lok-dep .dp-chip{display:inline-block;font-weight:700;font-size:12px;padding:4px 10px;border-radius:999px;}' +
      '.lok-dep .dp-chip.paid{background:#E0F5EB;color:#17634A;}' +
      '.lok-dep .dp-chip.sent{background:' + LAV + ';color:' + VIOLET + ';}' +
      '.lok-dep .dp-chip.old{background:#F7F6FC;color:' + GRAY + ';}' +
      '.lok-dep .dp-lnk{font:600 12.5px/1.2 ' + FONT + ';color:' + VIOLET + ';background:none;border:none;padding:4px 2px;cursor:pointer;text-decoration:underline;text-underline-offset:2px;}' +
      '.lok-dep .dp-lnk.big{font-size:13px;min-height:44px;padding:4px 6px;}' +
      '.lok-dep .dp-open.big{min-height:44px;}' +
      '.lok-dep .dp-panel{background:#fff;border:1px solid ' + LINE + ';border-radius:14px;padding:16px;margin:8px 0 4px;max-width:560px;}' +
      '.lok-dep .dp-h{font-size:15px;font-weight:700;color:' + INK + ';margin:0 0 4px;}' +
      '.lok-dep .dp-sub{font-size:13px;color:' + GRAY + ';margin:0 0 12px;}' +
      '.lok-dep label{display:block;font-size:12.5px;font-weight:700;color:' + INK + ';margin:10px 0 4px;}' +
      '.lok-dep input[type=text],.lok-dep input[type=date],.lok-dep input[type=number],.lok-dep select{width:100%;height:42px;border:1px solid ' + LINE + ';border-radius:10px;padding:0 12px;font:400 15px ' + FONT + ';color:' + INK + ';background:#fff;}' +
      '.lok-dep input:focus,.lok-dep select:focus{outline:none;border-color:' + VIOLET + ';box-shadow:0 0 0 3px rgba(96,2,238,.15);}' +
      '.lok-dep .dp-two{display:grid;grid-template-columns:1fr 1fr;gap:10px;}' +
      '.lok-dep .dp-quick{display:flex;gap:6px;margin:6px 0 0;}' +
      '.lok-dep .dp-quick button{font:600 12px/1 ' + FONT + ';padding:7px 10px;border-radius:999px;border:1px solid #D9CCF5;background:#fff;color:' + VIOLET + ';cursor:pointer;}' +
      '.lok-dep .dp-sum{background:#F7F6FC;border-radius:10px;padding:10px 12px;margin:12px 0 0;font-size:13px;color:' + DUSK + ';}' +
      '.lok-dep .dp-sum b{color:' + INK + ';}' +
      '.lok-dep .dp-rule{border:1px solid ' + LINE + ';border-radius:10px;padding:10px 12px;margin:12px 0 0;}' +
      '.lok-dep .dp-rule .opt{display:flex;gap:8px;align-items:flex-start;font-size:13.5px;color:' + INK + ';margin:6px 0;font-weight:500;}' +
      '.lok-dep .dp-rule .opt input{margin-top:3px;accent-color:' + VIOLET + ';}' +
      '.lok-dep .dp-rule .days{width:64px !important;height:34px !important;display:inline-block;margin:0 4px;}' +
      '.lok-dep .dp-acts{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 0;}' +
      '.lok-dep .dp-btn{font:600 14px/1 ' + FONT + ';border-radius:10px;padding:11px 16px;border:1px solid ' + VIOLET + ';background:#fff;color:' + VIOLET + ';cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;}' +
      '.lok-dep .dp-btn.p{background:' + VIOLET + ';color:#fff;}' +
      '.lok-dep .dp-btn[disabled]{opacity:.6;cursor:default;}' +
      '.lok-dep .dp-err{color:#B42318;font-size:13px;margin:10px 0 0;display:none;}' +
      '.lok-dep .dp-fine{font-size:12.5px;color:' + GRAY + ';margin:10px 0 0;}' +
      '.lok-dep .dp-fine a{color:' + VIOLET + ';font-weight:600;}' +
      '.lok-dep .dp-link{display:flex;gap:8px;margin:10px 0 0;}' +
      '.lok-dep .dp-link input{flex:1;font-size:13px !important;}';
    document.head.appendChild(s);
  }

  // ── data ──
  function load() {
    if (state.loading) return state.loading;
    var c = client();
    if (!c || typeof c.rpc !== 'function') return Promise.resolve(false);
    state.loading = c.rpc('current_vendor_id').then(function (r) {
      var vid = r && r.data;
      if (vid == null) return false;
      state.vendorId = vid;
      return Promise.all([
        c.rpc('vendor_checkout_live', { p_vendors_id: vid }).then(function (x) { state.live = x && x.data === true; }, function () {}),
        c.from('vendor_deposit_rules').select('kind, days').eq('vendors_id', vid).maybeSingle().then(function (x) { state.rule = (x && x.data) || null; }, function () {}),
        c.from('services').select('id, service_name, subcategory, price_cents, is_active').eq('vendors_id', vid).order('id').then(function (x) { state.services = (x && x.data) || []; }, function () {}),
        // A "rest" whose order was fully refunded since no longer counts as paid.
        c.rpc('my_orders', { p_limit: 300 }).then(function (x) {
          state.dead = {};
          ((x && Array.isArray(x.data)) ? x.data : []).forEach(function (o) { if (o.payment_requests_id && (o.status === 'refunded' || o.status === 'canceled')) state.dead[o.payment_requests_id] = true; });
        }, function () {}),
        (function () {
          var cols = 'id, inquiries_id, services_id, service_name, covers, holds, service_date, agreed_cents, amount_cents, rule_kind, status, expires_at, sent_email_at, paid_at, created_at';
          function q(sel) { return c.from('payment_requests').select(sel).eq('vendors_id', vid).order('created_at', { ascending: false }).limit(400); }
          return q(cols + ', kind, parent_id').then(function (x) {
            // No kind column = the database change is not in yet: read the old columns, offer nothing new.
            if (x && x.error) { state.kinds = false; return q(cols); }
            state.kinds = true; return x;
          }).then(function (x) {
            state.all = (x && x.data) || [];
            state.byInquiry = {};
            // The row shown on a lead is its newest deposit or whole-price request; a "rest" hangs off its deposit.
            state.all.forEach(function (r) { if (r.kind !== 'balance' && r.inquiries_id && !state.byInquiry[r.inquiries_id]) state.byInquiry[r.inquiries_id] = r; });
          }, function () {});
        })()
      ]).then(function () { state.loaded = true; return true; });
    }, function () { return false; });
    return state.loading;
  }
  function eligible() { return state.services.filter(function (s) { return s.is_active !== false && UNTAXED.indexOf(s.subcategory) > -1; }); }

  // ── one row ──
  function rowBlock(lead) {
    injectStyles();
    var box = el('div', 'lok-dep');
    box._lead = lead;
    blocks.push(box);
    load().then(function (ok) { if (ok) paint(box); });
    return box;
  }

  function paint(box) {
    var l = box._lead, q = state.byInquiry[l.id];
    box.innerHTML = '';
    if (!state.live && !q) return;          // no bank yet: say nothing on every row (Payments page explains)
    var who = firstName(l.name) || 'them';
    var line = el('div', 'dp-line');
    var isFull = !!(q && q.kind === 'full');
    if (isFull && q.status === 'paid') {
      line.appendChild(el('span', 'dp-chip paid', 'Paid ' + money(q.amount_cents)));
      line.appendChild(el('span', null, q.covers));
      var of = el('a', 'dp-lnk', 'See it in Orders'); of.href = '/vendor-dashboard/orders';
      line.appendChild(of);
      box.appendChild(line);
      return;
    }
    if (q && q.status === 'paid') {
      var later = q.agreed_cents - q.amount_cents;
      var done = state.kinds && later > 0 ? paidRest(q.id) : null;
      var waiting = state.kinds && later > 0 && !done ? openRest(q.id) : null;
      var o = el('a', 'dp-lnk', 'See it in Orders'); o.href = '/vendor-dashboard/orders';
      if (done) {
        line.appendChild(el('span', 'dp-chip paid', 'Paid in full ' + money(done.agreed_cents)));
        line.appendChild(el('span', null, 'Deposit ' + money(q.amount_cents) + ' + ' + money(done.amount_cents) + ' · ' + dayText(q.service_date)));
        line.appendChild(o);
      } else if (waiting) {
        line.appendChild(el('span', 'dp-chip paid', 'Deposit paid ' + money(q.amount_cents)));
        line.appendChild(el('span', 'dp-chip sent', 'Link for the rest ' + (waiting.sent_email_at ? 'sent ' + shortDate(waiting.sent_email_at) : 'made ' + shortDate(waiting.created_at))));
        line.appendChild(el('span', null, money(waiting.amount_cents) + ' · waiting for ' + who));
        var rn = el('button', 'dp-lnk big', 'New link'); rn.type = 'button';
        rn.addEventListener('click', function () { openService(box, 'rest', q); });
        var rc = el('button', 'dp-lnk big', 'Cancel link'); rc.type = 'button';
        rc.addEventListener('click', function () { cancelLink(box, waiting, rc); });
        line.appendChild(rn); line.appendChild(rc);
      } else if (state.kinds && later > 0) {
        line.appendChild(el('span', 'dp-chip paid', 'Deposit paid ' + money(q.amount_cents)));
        line.appendChild(el('span', null, 'Left to pay ' + money(later) + ' · ' + dayText(q.service_date)));
        var ask = el('button', 'dp-open big', 'Ask for the rest'); ask.type = 'button';
        ask.addEventListener('click', function () { openService(box, 'rest', q); });
        line.appendChild(ask);
        line.appendChild(o);
      } else {
        line.appendChild(el('span', 'dp-chip paid', 'Deposit paid ' + money(q.amount_cents)));
        line.appendChild(el('span', null, (later > 0 ? money(later) + ' to collect yourself · ' : '') + dayText(q.service_date)));
        line.appendChild(o);
      }
      box.appendChild(line);
      return;
    }
    if (isFull && q.status === 'open' && notExpired(q)) {
      line.appendChild(el('span', 'dp-chip sent', (q.sent_email_at ? 'Payment link sent ' + shortDate(q.sent_email_at) : 'Payment link made ' + shortDate(q.created_at))));
      line.appendChild(el('span', null, money(q.amount_cents) + ' · waiting for ' + who));
      var fn = el('button', 'dp-lnk big', 'New link'); fn.type = 'button';
      fn.addEventListener('click', function () { openService(box, 'charge', null); });
      var fc = el('button', 'dp-lnk big', 'Cancel link'); fc.type = 'button';
      fc.addEventListener('click', function () { cancelLink(box, q, fc); });
      line.appendChild(fn); line.appendChild(fc);
      box.appendChild(line);
      return;
    }
    if (q && q.status === 'open' && !isFull) {
      var expired = new Date(q.expires_at).getTime() < Date.now();
      if (expired) {
        line.appendChild(el('span', 'dp-chip old', 'Link expired'));
        line.appendChild(el('span', null, money(q.amount_cents) + ' deposit, not paid'));
        var again = el('button', 'dp-lnk', 'Send again'); again.type = 'button';
        again.addEventListener('click', function () { openPanel(box, q); });
        line.appendChild(again);
      } else {
        line.appendChild(el('span', 'dp-chip sent', (q.sent_email_at ? 'Payment link sent ' + shortDate(q.sent_email_at) : 'Payment link made ' + shortDate(q.created_at))));
        line.appendChild(el('span', null, money(q.amount_cents) + ' deposit · waiting for ' + who));
        var ch = el('button', 'dp-lnk', 'Change amount'); ch.type = 'button';
        ch.addEventListener('click', function () { openChange(box, q); });
        var nl = el('button', 'dp-lnk', 'New link'); nl.type = 'button';
        nl.addEventListener('click', function () { openPanel(box, q); });
        var cx = el('button', 'dp-lnk', 'Cancel link'); cx.type = 'button';
        cx.addEventListener('click', function () { cancelLink(box, q, cx); });
        line.appendChild(ch); line.appendChild(nl); line.appendChild(cx);
      }
      box.appendChild(line);
      return;
    }
    var b = el('button', 'dp-open', 'Ask for payment'); b.type = 'button';
    b.addEventListener('click', function () { openPanel(box, null); });
    box.appendChild(b);
  }

  // Opens the shared screens (lokali-service-pay.js) inside this lead's row.
  function openService(box, view, dep) {
    var l = box._lead;
    box.innerHTML = '';
    var p = el('div', 'dp-panel'); p.textContent = 'Loading'; box.appendChild(p);
    servicePay().then(function (M) {
      if (!M) { paint(box); return; }
      var back = function () { reload().then(function () { paint(box); }); };
      M.mount(p, { view: view, deposit: dep, lead: { id: l.id, name: l.name, email: l.email }, onClose: back, onPaid: function () { reload(); } });
    });
  }

  function cancelLink(box, q, btn) {
    if (btn.getAttribute('data-arm') !== '1') { btn.setAttribute('data-arm', '1'); btn.textContent = 'Cancel it for good'; setTimeout(function () { btn.removeAttribute('data-arm'); btn.textContent = 'Cancel link'; }, 4000); return; }
    btn.disabled = true; btn.textContent = 'Canceling';
    call('PATCH', '/deposit/request', { id: q.id, action: 'cancel' }).then(function (r) {
      if (r.ok && r.data.request) {
        if (q.kind === 'balance') { q.status = 'canceled'; paint(box); return; }
        delete state.byInquiry[q.inquiries_id]; paint(box); return;
      }
      btn.disabled = false; btn.textContent = 'Cancel link';
      if (r.data.error === 'not_open') { state.loading = null; load().then(function () { paint(box); }); }
    }, function () { btn.disabled = false; btn.textContent = 'Cancel link'; });
  }

  function openChange(box, q) {
    var p = el('div', 'dp-panel');
    p.innerHTML =
      '<div class="dp-h">Change the amount</div><div class="dp-sub">The same link shows the new amount. Tell them it changed.</div>' +
      '<div class="dp-two"><div><label>Agreed price</label><input type="text" inputmode="decimal" class="ag" value="' + (q.agreed_cents / 100) + '"></div>' +
      '<div><label>Deposit</label><input type="text" inputmode="decimal" class="am" value="' + (q.amount_cents / 100) + '"></div></div>' +
      '<div class="dp-err"></div><div class="dp-acts"><button type="button" class="dp-btn p go">Save</button><button type="button" class="dp-btn x">Close</button></div>';
    box.appendChild(p);
    var err = p.querySelector('.dp-err');
    p.querySelector('.x').addEventListener('click', function () { paint(box); });
    p.querySelector('.go').addEventListener('click', function () {
      var ag = dollarsToCents(p.querySelector('.ag').value), am = dollarsToCents(p.querySelector('.am').value);
      if (!(ag >= 50) || !(am >= 50) || am > ag) { err.textContent = 'The deposit must be at least $0.50 and no more than the agreed price.'; err.style.display = 'block'; return; }
      if (q.rule_kind === 'none' && am * 2 > ag) { err.textContent = HALF_MSG + ' Here that is up to ' + money(Math.floor(ag / 2)) + '.'; err.style.display = 'block'; return; }
      var go = this; go.disabled = true; go.textContent = 'Saving';
      call('PATCH', '/deposit/request', { id: q.id, action: 'change', agreed_cents: ag, amount_cents: am }).then(function (r) {
        if (r.ok && r.data.request) { state.byInquiry[q.inquiries_id] = Object.assign({}, q, r.data.request); paint(box); return; }
        go.disabled = false; go.textContent = 'Save'; err.textContent = r.data && r.data.error === 'over_half' ? HALF_MSG : 'That didn’t save. Try again in a minute.'; err.style.display = 'block';
      }, function () { go.disabled = false; go.textContent = 'Save'; err.textContent = 'That didn’t save. Try again in a minute.'; err.style.display = 'block'; });
    });
  }

  // Legal review 12-04: a not-refundable deposit is at most half the agreed price
  // (the database refuses more: reason over_half).
  var HALF_MSG = 'A deposit that is not refundable can be up to half the agreed price.';

  function ruleOpts(rule) {
    var k = rule ? rule.kind : 'full', d = rule && Number(rule.days) > 0 ? Math.round(Number(rule.days)) : 7, nm = 'dp-rk-' + Math.random().toString(36).slice(2);
    function o(v, text) { return '<label class="opt"><input type="radio" name="' + nm + '" value="' + v + '"' + (k === v ? ' checked' : '') + '> <span>' + text + '</span></label>'; }
    var days = '<input type="number" min="1" max="90" class="days" value="' + d + '">';
    return o('full', 'Full refund if they cancel ' + days + ' or more days before') +
      o('half', 'Half back if they cancel that many days before') +
      o('none', 'Not refundable if they cancel');
  }

  function openPanel(box, old) {
    var l = box._lead, who = firstName(l.name) || 'them';
    box.innerHTML = '';
    var p = el('div', 'dp-panel');
    box.appendChild(p);
    if (!state.live) {
      p.innerHTML = '<div class="dp-h">Connect your bank first</div><div class="dp-sub">It takes about 5 minutes, then you can ask ' + who + ' for a deposit by card.</div>' +
        '<div class="dp-acts"><a class="dp-btn p" href="/vendor-dashboard/payments">Open Payments</a><button type="button" class="dp-btn x">Close</button></div>';
      p.querySelector('.x').addEventListener('click', function () { paint(box); });
      return;
    }
    var svcs = eligible();
    if (!svcs.length) {
      p.innerHTML = '<div class="dp-h">Not for these services yet</div><div class="dp-sub">For now, deposits work for services Texas does not tax, like lessons, beauty, coaching, wellness and legal work. We’re checking the others with our accountant and will open them as soon as we can.</div>' +
        '<div class="dp-acts"><button type="button" class="dp-btn x">Close</button></div>';
      p.querySelector('.x').addEventListener('click', function () { paint(box); });
      return;
    }
    var pick = old && old.services_id ? old.services_id : svcs[0].id;
    var first = svcs.filter(function (s) { return s.id === pick; })[0] || svcs[0];
    var opts = svcs.map(function (s) { return '<option value="' + s.id + '"' + (s.id === first.id ? ' selected' : '') + '>' + String(s.service_name || 'Service').replace(/</g, '&lt;') + '</option>'; }).join('');
    var agreed0 = old ? old.agreed_cents / 100 : (first.price_cents ? first.price_cents / 100 : '');
    p.innerHTML =
      '<div class="dp-h">Ask ' + who + ' for a deposit</div>' +
      '<div class="dp-sub">' + (state.kinds ? 'They pay the deposit by card on Lokali. When the job is done you can ask for the rest here too.' : 'They pay by card on Lokali. The rest of the price they pay you directly.') + '</div>' +
      '<label>Service</label><select class="sv">' + opts + '</select>' +
      '<label>What it covers</label><input type="text" class="cv" maxlength="300" placeholder="For example, two-hour lash full set">' +
      '<label>What the deposit holds <span style="font-weight:400;color:' + GRAY + ';">(optional, ' + who + ' sees it)</span></label><input type="text" class="hd" maxlength="140" placeholder="For example, holds your date and buys the materials">' +
      '<label>Date of the job</label><input type="date" class="dt" min="' + todayYmd(0) + '" max="' + todayYmd(730) + '">' +
      '<div class="dp-two"><div><label>Agreed price</label><input type="text" inputmode="decimal" class="ag" placeholder="$"></div>' +
      '<div><label>Deposit now</label><input type="text" inputmode="decimal" class="am" placeholder="$"></div></div>' +
      '<div class="dp-quick"><button type="button" data-f=".3">30%</button><button type="button" data-f=".5">50%</button><button type="button" data-f="1" class="full">Full</button></div>' +
      '<div class="dp-sum"></div>' +
      '<div class="dp-rule"></div>' +
      '<div class="dp-err" role="alert"></div>' +
      '<div class="dp-acts">' + (l.email ? '<button type="button" class="dp-btn p send">Email it to ' + who + '</button>' : '') +
        '<button type="button" class="dp-btn' + (l.email ? '' : ' p') + ' make">' + (l.email ? 'Just make the link' : 'Make the link') + '</button>' +
        '<button type="button" class="dp-btn x">Close</button></div>' +
      '<div class="dp-fine">The link works for 7 days. If you cancel the job, ' + who + ' gets the whole deposit back. Lokali’s usual card fee comes out of the deposit, as on any card sale.</div>';
    var $ = function (s) { return p.querySelector(s); };
    $('.cv').value = old ? old.covers : String(first.service_name || '');
    if (old && old.holds) $('.hd').value = old.holds;
    if (old && old.service_date && old.service_date >= todayYmd(0)) $('.dt').value = old.service_date;
    $('.ag').value = agreed0 === '' ? '' : String(agreed0);
    if (old) $('.am').value = String(old.amount_cents / 100);
    $('.sv').addEventListener('change', function () {
      var s = svcs.filter(function (x) { return String(x.id) === $('.sv').value; })[0];
      if (s) { $('.cv').value = String(s.service_name || ''); if (s.price_cents && !$('.ag').value) $('.ag').value = String(s.price_cents / 100); }
      sum();
    });
    Array.prototype.forEach.call(p.querySelectorAll('.dp-quick button'), function (b) {
      b.addEventListener('click', function () {
        var ag = dollarsToCents($('.ag').value);
        if (!(ag >= 50)) { $('.ag').focus(); return; }
        $('.am').value = String(Math.round(ag * Number(b.getAttribute('data-f'))) / 100);
        sum();
      });
    });
    ['.ag', '.am'].forEach(function (s) { $(s).addEventListener('input', sum); });
    function sum() {
      var ag = dollarsToCents($('.ag').value), am = dollarsToCents($('.am').value), box2 = $('.dp-sum');
      if (!(ag >= 50) || !(am >= 50)) { box2.innerHTML = 'Fill in the agreed price and the deposit.'; return; }
      if (am > ag) { box2.innerHTML = 'The deposit can’t be more than the agreed price.'; return; }
      if (curKind() === 'none' && am * 2 > ag) { box2.innerHTML = HALF_MSG + ' Here that is up to <b>' + money(Math.floor(ag / 2)) + '</b>.'; return; }
      box2.innerHTML = '<b>' + who + ' pays ' + money(am) + ' now</b>' + (ag > am ? (state.kinds ? ', then ' + money(ag - am) + ' later.' : ', then ' + money(ag - am) + ' to you directly.') : ', the whole price.');
    }
    // The cancellation rule: asked here the first time, remembered after (editable on Payments).
    var ruleBox = $('.dp-rule'), editing = !state.rule;
    function curKind() {
      if (!editing) return state.rule ? state.rule.kind : 'full';
      var r = ruleBox.querySelector('input[type=radio]:checked');
      return r ? r.value : 'full';
    }
    function applyCap() {
      $('.dp-quick .full').style.display = curKind() === 'none' ? 'none' : '';
      sum();
    }
    ruleBox.addEventListener('change', applyCap);
    function paintRule() {
      if (!editing && state.rule) {
        ruleBox.innerHTML = '<b style="color:' + INK + ';">If ' + who + ' cancels:</b> ' + ruleText(state.rule) + ' <button type="button" class="dp-lnk">Change</button>';
        ruleBox.querySelector('button').addEventListener('click', function () { editing = true; paintRule(); applyCap(); });
      } else {
        ruleBox.innerHTML = '<b style="color:' + INK + ';">If ' + who + ' cancels, what happens to the deposit?</b>' + ruleOpts(state.rule) +
          '<div style="font-size:12.5px;color:' + GRAY + ';">We remember this for next time. You can change it on Payments.</div>';
      }
    }
    paintRule();
    applyCap();
    function readRule() {
      if (!editing) return state.rule;
      var r = ruleBox.querySelector('input[type=radio]:checked');
      var kind = r ? r.value : 'full', days = Math.round(Number(ruleBox.querySelector('.days').value));
      if (kind !== 'none' && !(days >= 1 && days <= 90)) return null;
      return { kind: kind, days: kind === 'none' ? null : days };
    }
    $('.x').addEventListener('click', function () { paint(box); });
    function submit(sendEmail, btn) {
      var err = $('.dp-err'); err.style.display = 'none';
      var ag = dollarsToCents($('.ag').value), am = dollarsToCents($('.am').value), dt = $('.dt').value, cv = $('.cv').value.trim();
      var bad = cv.length < 3 ? 'Say what the deposit covers.'
        : !/^\d{4}-\d{2}-\d{2}$/.test(dt) || dt < todayYmd(0) ? 'Pick the date of the job.'
        : !(ag >= 50) ? 'Fill in the agreed price.'
        : !(am >= 50) || am > ag ? 'The deposit must be at least $0.50 and no more than the agreed price.' : '';
      var rule = readRule(), hd = $('.hd').value.trim();
      if (!bad && !rule) bad = 'Pick what happens if they cancel (days between 1 and 90).';
      if (!bad && rule.kind === 'none' && am * 2 > ag) bad = HALF_MSG + ' Here that is up to ' + money(Math.floor(ag / 2)) + '.';
      if (!bad && hd && hd.length < 3) bad = 'Write a few words about what the deposit holds, or leave it empty.';
      if (bad) { err.textContent = bad; err.style.display = 'block'; return; }
      var label = btn.textContent; btn.disabled = true; btn.textContent = 'Working';
      var ruleP = editing
        ? call('POST', '/deposit/rule', { vendors_id: state.vendorId, kind: rule.kind, days: rule.days }).then(function (r) { if (!r.ok) throw new Error('rule'); state.rule = r.data.rule; editing = false; })
        : Promise.resolve();
      ruleP.then(function () {
        return call('POST', '/deposit/request', { inquiries_id: l.id, services_id: Number($('.sv').value), covers: cv, holds: hd, service_date: dt, agreed_cents: ag, amount_cents: am, send_email: !!sendEmail });
      }).then(function (r) {
        btn.disabled = false; btn.textContent = label;
        if (!r.ok || !r.data.request) {
          var why = { service_taxed: 'This service type can’t take deposits yet (Texas may tax it). We’re checking with our accountant.',
            checkout_not_available: 'Card payments aren’t ready on your storefront yet. Open Payments to finish.',
            bad_date: 'Pick a date from today on.', bad_amount: 'Check the two amounts.', covers_needed: 'Say what the deposit covers.',
            over_half: HALF_MSG, holds_length: 'Keep “what the deposit holds” between 3 and 140 characters.' }[r.data.error];
          err.textContent = why || 'That didn’t work. Try again in a minute.'; err.style.display = 'block'; return;
        }
        state.byInquiry[l.id] = r.data.request;
        showLink(box, r.data.link, r.data.emailed, l, am);
      }, function () { btn.disabled = false; btn.textContent = label; err.textContent = 'That didn’t work. Try again in a minute.'; err.style.display = 'block'; });
    }
    if (state.kinds) {
      var nd = el('div', 'dp-fine');
      var nb = el('button', 'dp-lnk big', 'No deposit? Charge the whole price'); nb.type = 'button';
      nb.addEventListener('click', function () { openService(box, 'charge', null); });
      nd.appendChild(nb); p.appendChild(nd);
    }
    var sb = $('.send'); if (sb) sb.addEventListener('click', function () { submit(true, sb); });
    var mb = $('.make'); mb.addEventListener('click', function () { submit(false, mb); });
  }

  function ruleText(r) {
    if (!r) return '';
    if (r.kind === 'none') return 'the deposit is not refundable.';
    if (r.kind === 'full') return 'full refund if they cancel ' + Number(r.days) + ' or more days before.';
    return 'half back if they cancel ' + Number(r.days) + ' or more days before.';
  }

  // The link is shown once (Lokali keeps only a scrambled copy), with Copy and Text.
  function showLink(box, link, emailed, l, am) {
    var who = firstName(l.name) || 'them';
    box.innerHTML = '';
    var p = el('div', 'dp-panel');
    var sms = 'Here is the link for the ' + money(am) + ' deposit: ' + link;
    p.innerHTML = '<div class="dp-h">' + (emailed ? 'Sent to ' + who : 'Your payment link is ready') + '</div>' +
      '<div class="dp-sub">' + (emailed ? 'We emailed ' + who + ' the link. You can also text it.' : 'Send it to ' + who + ' by text or message. Copy it now: for safety we only show it once.') + '</div>' +
      '<div class="dp-link"><input type="text" readonly class="ln"><button type="button" class="dp-btn p cp">Copy</button></div>' +
      '<div class="dp-acts">' + (l.phone ? '<a class="dp-btn tx">Text it</a>' : '') + '<button type="button" class="dp-btn x">Done</button></div>';
    box.appendChild(p);
    p.querySelector('.ln').value = link;
    var tx = p.querySelector('.tx'); if (tx) tx.href = 'sms:' + String(l.phone).replace(/[^\d+]/g, '') + '?&body=' + encodeURIComponent(sms);
    var cp = p.querySelector('.cp');
    cp.addEventListener('click', function () {
      var inp = p.querySelector('.ln');
      var done = function () { cp.textContent = 'Copied'; setTimeout(function () { cp.textContent = 'Copy'; }, 2000); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, function () { inp.select(); });
      else { inp.select(); try { document.execCommand('copy'); done(); } catch (e) {} }
    });
    p.querySelector('.x').addEventListener('click', function () { paint(box); });
  }

  window.LokaliDeposits = { rowBlock: rowBlock, load: load, ruleText: ruleText };
})();
