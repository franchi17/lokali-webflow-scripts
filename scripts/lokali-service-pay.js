/*
 * Lokali - "Ask for the rest" and "Charge for a service" (F 2026-12-05 "let's build it",
 * "go with your picks"). Mockup: Ask for the rest (Take a payment thread).
 *
 * One small shared screen set, used in two places:
 *   - the Leads page (lokali-deposits.js): "Ask for the rest" on a lead whose deposit
 *     is paid, and "No deposit? Charge the whole price" in the Ask for payment panel;
 *   - Take a payment (lokali-take-payment.js): the "A service" tab.
 * Both load this file from their own folder the first time it is needed, so it rides
 * the same release as they do.
 *
 * What it does: the vendor checks the amount and what it is for, then shows a pay code
 * (QR) or emails / copies the link. The shopper pays on golokali.com/pay with their own
 * phone. This screen watches the request and says Paid when the money is in.
 *
 * Every write goes through lokali-api /deposit/request (kind "balance" | "full"), which
 * checks the vendor, the storefront and the tax rule again; reads use the vendor's own
 * session (owner-only rows, the link secret is never readable). Same limit as deposits:
 * only services Texas does not tax, so no sales tax is added.
 * Needs patch_service_payments.sql; before that is in, ready() answers false and the
 * callers show nothing new.
 */
(function () {
  'use strict';
  if (window.LokaliServicePay) return;

  var BASE = ((window.LOKALI_BILLING_BASE ? String(window.LOKALI_BILLING_BASE) : 'https://lokali-api.vercel.app/api/lokali')).replace(/\/$/, '');
  var FONT = '"Plus Jakarta Sans",-apple-system,sans-serif';
  var INK = '#1A1829', DUSK = '#4A4761', GRAY = '#6E6A85', VIOLET = '#6002EE', LAV = '#F3EBFF', LINE = '#E4DFF6', GREEN = '#17634A', GREEN_L = '#E0F5EB', RED = '#B42318';
  var SELF = (document.currentScript && document.currentScript.src) || '';
  var KIT = SELF ? SELF.replace(/lokali-service-pay(\.min)?\.js(\?.*)?$/, 'lokali-qr-kit.js') : '';

  // Same list as lokali-api lib/deposits.ts DEPOSIT_UNTAXED (the server decides; this only hides choices).
  var UNTAXED = ['acupuncture', 'after-school', 'brow-shaping', 'business-insurance', 'business-plans', 'childcare',
    'commercial-leasing', 'consulting', 'copywriting', 'djs-entertainers', 'education', 'estate-planning', 'esthetics',
    'executive-trainings', 'family-law', 'financial-coaching', 'financial-consulting', 'financial-coordination',
    'financial-planning', 'hair-styling', 'home-baker', 'immigration-law', 'insurance', 'investments', 'kids-art-classes',
    'language-instruction', 'lash-extensions', 'learning-support', 'life-coaching', 'makeup', 'mental-wellness',
    'mobile-beauty', 'mortgage-lending', 'music-lessons', 'nails', 'nervous-system-regulation', 'notary',
    'nutrition-coaching', 'personal-training', 'real-estate-agents', 'real-estate-law', 'reiki-energy', 'spray-tanning',
    'sports-coaching', 'tax-preparation', 'teeth-whitening', 'trademark-business-law', 'travel-planning', 'tutoring'];

  var COLS = 'id, inquiries_id, services_id, service_name, covers, service_date, agreed_cents, amount_cents, shopper_name, status, expires_at, sent_email_at, paid_at, created_at';
  var st = { loading: null, vid: null, live: false, kinds: false, services: [], requests: [], dead: {} };

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function money(c) { var d = (Number(c) || 0) / 100; return '$' + d.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function toCents(v) { var t = String(v || '').replace(/[$,\s]/g, ''); if (!/^\d+(\.\d{0,2})?$/.test(t)) return NaN; return Math.round(parseFloat(t) * 100); }
  function dayText(ymd) { var d = new Date(ymd + 'T12:00:00'); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); }
  // A name typed by a shopper on the public form: letters, numbers, apostrophes, hyphens, dots only (SEC-152).
  function firstName(n) {
    var f = String(n || '').trim().split(/\s+/)[0] || '';
    if (f === 'Someone' || f.indexOf('@') > -1) return '';
    try { f = f.replace(new RegExp('[^\\p{L}\\p{M}\\p{N}\u2019\'.-]', 'gu'), ''); }
    catch (e) { f = f.replace(/[^A-Za-z0-9\u00C0-\u024F\u2019'.-]/g, ''); }
    return f.slice(0, 40);
  }
  function client() { return window.LokaliSupabase; }
  function token() { var A = window.LokaliAuth; if (!A || typeof A.token !== 'function') return Promise.reject(new Error('no auth')); return Promise.resolve().then(function () { return A.token(); }); }
  function call(method, path, body) {
    return token().then(function (jwt) {
      if (!jwt) throw new Error('Not signed in');
      return fetch(BASE + path, { method: method, headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + jwt }, body: body ? JSON.stringify(body) : undefined });
    }).then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { ok: res.ok, status: res.status, data: d || {} }; }); });
  }

  function css() {
    if (document.getElementById('lok-sp-css')) return;
    var s = el('style'); s.id = 'lok-sp-css';
    s.textContent =
      '.lsp{font:500 15px/1.5 ' + FONT + ';color:' + DUSK + ';text-align:left;}' +
      '.lsp *{box-sizing:border-box;font-family:' + FONT + ';}' +
      '.lsp h3{font-size:18px;line-height:1.25;font-weight:800;color:' + INK + ';margin:0 0 4px;}' +
      '.lsp .sub{font-size:13.5px;color:' + GRAY + ';margin:0 0 12px;}' +
      '.lsp .sec{font-size:13px;font-weight:700;color:' + INK + ';margin:18px 0 8px;}' +
      '.lsp label{display:block;font-size:13px;font-weight:700;color:' + INK + ';margin:12px 0 6px;}' +
      '.lsp input[type=text],.lsp select{width:100%;height:48px;border:1px solid ' + LINE + ';border-radius:12px;padding:0 14px;font:500 16px ' + FONT + ';color:' + INK + ';background:#fff;}' +
      '.lsp input.amt{font-size:22px;font-weight:800;height:56px;}' +
      '.lsp input:focus,.lsp select:focus{outline:none;border-color:' + VIOLET + ';box-shadow:0 0 0 3px rgba(96,2,238,.15);}' +
      '.lsp .tbl{background:' + LAV + ';border-radius:14px;padding:6px 14px;margin:0 0 4px;}' +
      '.lsp .tbl div{display:flex;justify-content:space-between;gap:12px;padding:7px 0;font-size:14.5px;color:' + INK + ';}' +
      '.lsp .tbl div.t{font-weight:800;border-top:1px solid #E2D6FB;}' +
      '.lsp .note{font-size:13px;color:' + GRAY + ';margin:10px 0 0;}' +
      '.lsp .warn{font-size:13px;color:' + INK + ';background:' + LAV + ';border-radius:10px;padding:9px 12px;margin:10px 0 0;display:none;}' +
      '.lsp .err{color:' + RED + ';font-size:13.5px;margin:10px 0 0;min-height:1px;}' +
      '.lsp .acts{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 0;}' +
      '.lsp .btn{min-height:48px;border-radius:12px;padding:0 18px;border:1px solid ' + VIOLET + ';background:' + VIOLET + ';color:#fff;font:700 15px ' + FONT + ';cursor:pointer;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;}' +
      '.lsp .btn.alt{background:#fff;color:' + VIOLET + ';}' +
      '.lsp .btn[disabled]{opacity:.6;cursor:default;}' +
      '.lsp .lnk{min-height:44px;background:none;border:0;color:' + VIOLET + ';font:700 14px ' + FONT + ';cursor:pointer;text-decoration:underline;text-underline-offset:2px;padding:0 4px;}' +
      '.lsp .row{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:60px;text-align:left;background:#fff;border:1px solid ' + LINE + ';border-radius:14px;padding:10px 14px;margin:0 0 8px;cursor:pointer;}' +
      '.lsp .row b{display:block;color:' + INK + ';font-size:15px;}' +
      '.lsp .row span{font-size:13px;color:' + GRAY + ';}' +
      '.lsp .row .a{font-weight:800;color:' + VIOLET + ';font-size:16px;white-space:nowrap;}' +
      '.lsp .qr{max-width:300px;margin:6px auto 8px;}' +
      '.lsp .qr svg{width:100%;height:auto;display:block;}' +
      '.lsp .big{font-size:30px;font-weight:800;color:' + INK + ';text-align:center;margin:4px 0;}' +
      '.lsp .c{text-align:center;}' +
      '.lsp .wait{display:flex;align-items:center;justify-content:center;gap:8px;font-size:14px;color:' + DUSK + ';margin:10px 0;}' +
      '.lsp .dot{width:10px;height:10px;border-radius:50%;background:' + VIOLET + ';animation:lspP 1.2s ease-in-out infinite;}' +
      '@keyframes lspP{0%,100%{opacity:.3}50%{opacity:1}}' +
      '@media (prefers-reduced-motion:reduce){.lsp .dot{animation:none}}' +
      '.lsp .ok{width:72px;height:72px;border-radius:50%;background:' + GREEN_L + ';color:' + GREEN + ';display:flex;align-items:center;justify-content:center;margin:8px auto 10px;}' +
      '.lsp .two{display:flex;gap:8px;}.lsp .two input{flex:1;min-width:0;}';
    document.head.appendChild(s);
  }

  // ── data ──
  function load(force) {
    if (force) st.loading = null;
    if (st.loading) return st.loading;
    var c = client();
    if (!c || typeof c.rpc !== 'function') return Promise.resolve(false);
    st.loading = c.rpc('current_vendor_id').then(function (r) {
      var vid = r && r.data;
      if (vid == null) return false;
      st.vid = vid;
      return Promise.all([
        c.rpc('vendor_checkout_live', { p_vendors_id: vid }).then(function (x) { st.live = x && x.data === true; }, function () {}),
        c.from('services').select('id, service_name, subcategory, price_cents, is_active').eq('vendors_id', vid).order('id').then(function (x) { st.services = (x && x.data) || []; }, function () {}),
        c.from('payment_requests').select(COLS + ', kind, parent_id').eq('vendors_id', vid).order('created_at', { ascending: false }).limit(400).then(function (x) {
          // No kind column = the database change is not in yet: nothing new is offered.
          if (x && x.error) { st.kinds = false; st.requests = []; return; }
          st.kinds = true; st.requests = (x && x.data) || [];
        }, function () { st.kinds = false; }),
        // Requests whose order was fully refunded or canceled since: "paid" no longer counts for them.
        c.rpc('my_orders', { p_limit: 300 }).then(function (x) {
          st.dead = {};
          ((x && Array.isArray(x.data)) ? x.data : []).forEach(function (o) { if (o.payment_requests_id && (o.status === 'refunded' || o.status === 'canceled')) st.dead[o.payment_requests_id] = true; });
        }, function () {})
      ]).then(function () { return st.kinds; });
    }, function () { return false; });
    return st.loading;
  }
  function eligible() { return st.services.filter(function (s) { return s.is_active !== false && UNTAXED.indexOf(s.subcategory) > -1; }); }
  function paidRestFor(depId) { return st.requests.filter(function (q) { return q.kind === 'balance' && q.parent_id === depId && q.status === 'paid' && !st.dead[q.id]; })[0] || null; }
  function openRestFor(depId) { return st.requests.filter(function (q) { return q.kind === 'balance' && q.parent_id === depId && q.status === 'open' && new Date(q.expires_at).getTime() > Date.now(); })[0] || null; }
  // Paid deposits that still have something left to pay (newest first).
  function leftToPay() {
    return st.requests.filter(function (q) {
      // Recent or coming jobs only: older ones were settled before this existed, or another way.
      var d = new Date(q.service_date + 'T12:00:00').getTime();
      return q.kind === 'deposit' && q.status === 'paid' && !st.dead[q.id] && q.agreed_cents > q.amount_cents && !paidRestFor(q.id) && !(d < Date.now() - 60 * 864e5);
    });
  }

  function loadKit() {
    if (window.LokaliQR || !KIT) return Promise.resolve();
    return new Promise(function (ok) { var s = document.createElement('script'); s.src = KIT; s.async = true; s.onload = ok; s.onerror = ok; document.head.appendChild(s); });
  }

  var WHY = {
    service_taxed: 'This kind of service can’t be paid through Lokali yet (Texas may tax it). We’re checking with our accountant.',
    checkout_not_available: 'Card payments aren’t ready on your storefront. Open Payments to finish.',
    deposit_not_paid: 'The deposit for this job isn’t paid any more (it may have been refunded), so there is nothing to finish.',
    already_paid: 'The rest of this job is already paid.',
    bad_amount: 'Enter an amount between $0.50 and $50,000.',
    covers_needed: 'Say what the payment is for (at least 3 letters).',
    service_not_yours: 'Pick one of your services.',
    service_needed: 'Pick one of your services.'
  };

  /**
   * Draws into `host`. opts:
   *   view   'home' (Left to pay list + Charge for a service) | 'rest' | 'charge'
   *   deposit  the paid deposit request (view 'rest')
   *   lead     { id, name, email } when started from a lead (optional)
   *   onClose  called by Close / Done
   *   onPaid   called once when a payment lands (so the caller can refresh)
   */
  function mount(host, opts) {
    css();
    opts = opts || {};
    var box = el('div', 'lsp'); host.innerHTML = ''; host.appendChild(box);
    var poll = null, gone = false;
    function stop() { if (poll) { clearTimeout(poll); poll = null; } }
    function close() { gone = true; stop(); if (opts.onClose) opts.onClose(); }
    function clear() { stop(); box.innerHTML = ''; }

    function home() {
      clear();
      var left = leftToPay();
      box.appendChild(el('div', 'sec', 'Left to pay'));
      if (!left.length) box.appendChild(el('p', 'sub', 'When a customer has paid a deposit, what’s left shows here for 60 days after the job date.'));
      left.forEach(function (q) {
        var r = el('button', 'row'); r.type = 'button';
        var a = el('div'); a.appendChild(el('b', null, q.shopper_name || 'Your customer')); a.appendChild(el('span', null, q.covers + ' · ' + dayText(q.service_date)));
        r.appendChild(a); r.appendChild(el('div', 'a', money(q.agreed_cents - q.amount_cents)));
        r.addEventListener('click', function () { rest(q, home); });
        box.appendChild(r);
      });
      box.appendChild(el('div', 'sec', 'No deposit?'));
      var b = el('button', 'btn', 'Charge for a service'); b.type = 'button';
      b.addEventListener('click', function () { charge(home); });
      box.appendChild(b);
      box.appendChild(el('p', 'note', 'Pick the service, type the price, show the pay code. For a haircut, a lesson, a session: paid when it’s done.'));
    }

    function rest(dep, back) {
      clear();
      var who = firstName(dep.shopper_name) || (opts.lead && firstName(opts.lead.name)) || 'your customer';
      var left = dep.agreed_cents - dep.amount_cents;
      var dflt = ('Rest of payment: ' + dep.covers).slice(0, 300);
      box.appendChild(el('h3', null, 'Ask for the rest'));
      box.appendChild(el('p', 'sub', dep.covers + ' · ' + dayText(dep.service_date)));
      var t = el('div', 'tbl');
      t.innerHTML = '<div><span>Price you agreed</span><span>' + money(dep.agreed_cents) + '</span></div><div><span>Deposit paid</span><span>' + money(dep.amount_cents) + '</span></div><div class="t"><span>Left to pay</span><span>' + money(left) + '</span></div>';
      box.appendChild(t);
      var la = el('label', null, 'Amount'); la.setAttribute('for', 'lsp-amt'); box.appendChild(la);
      var amt = el('input', 'amt'); amt.type = 'text'; amt.id = 'lsp-amt'; amt.setAttribute('inputmode', 'decimal'); amt.value = (left / 100).toFixed(2); box.appendChild(amt);
      var lc = el('label', null, 'What it’s for'); lc.setAttribute('for', 'lsp-cv'); box.appendChild(lc);
      var cv = el('input'); cv.type = 'text'; cv.id = 'lsp-cv'; cv.maxLength = 300; cv.value = dflt; box.appendChild(cv);
      var warn = el('div', 'warn'); box.appendChild(warn);
      box.appendChild(el('p', 'note', 'No sales tax is added: Texas doesn’t tax this service. Lokali’s usual fee and the card fee come out, as on any card sale.'));
      var err = el('div', 'err'); err.setAttribute('role', 'alert'); box.appendChild(err);
      function check() {
        var c = toCents(amt.value);
        if (c > left) { warn.style.display = 'block'; warn.textContent = 'That is ' + money(c - left) + ' more than what was left. Say what the extra is for, so ' + who + ' knows before paying.'; }
        else if (c >= 50 && c < left) { warn.style.display = 'block'; warn.textContent = 'That is ' + money(left - c) + ' less than what was left. After this is paid, the job shows as paid in full.'; }
        else warn.style.display = 'none';
      }
      amt.addEventListener('input', check);
      var acts = el('div', 'acts');
      var show = el('button', 'btn', 'Show pay code'); show.type = 'button';
      acts.appendChild(show);
      var hasEmail = !!(opts.lead && opts.lead.email);
      var mail = null;
      if (hasEmail) { mail = el('button', 'btn alt', 'Email ' + who + ' the link'); mail.type = 'button'; acts.appendChild(mail); }
      var x = el('button', 'btn alt', back ? 'Back' : 'Close'); x.type = 'button'; x.addEventListener('click', back || close); acts.appendChild(x);
      box.appendChild(acts);
      box.appendChild(el('p', 'note', 'Is ' + who + ' with you? Show the pay code. If not, send the link. It works for 7 days.'));
      function go(sendEmail, btn) {
        err.textContent = '';
        var c = toCents(amt.value), text = cv.value.replace(/\s+/g, ' ').trim();
        if (!(c >= 50)) { err.textContent = 'Enter an amount of at least $0.50.'; amt.focus(); return; }
        if (text.length < 3) { err.textContent = WHY.covers_needed; cv.focus(); return; }
        if (c > left && text === dflt) { err.textContent = 'Add a few words about what the extra ' + money(c - left) + ' is for.'; cv.focus(); return; }
        var label = btn.textContent; btn.disabled = true; btn.textContent = 'Working';
        call('POST', '/deposit/request', { kind: 'balance', parent_id: dep.id, amount_cents: c, covers: text, send_email: !!sendEmail }).then(function (r) {
          btn.disabled = false; btn.textContent = label;
          if (!r.ok || !r.data.request) { err.textContent = WHY[r.data.error] || 'That didn’t work. Try again in a minute.'; return; }
          st.requests.unshift(r.data.request);
          code(r.data.request, r.data.link, r.data.emailed, who, back);
        }, function () { btn.disabled = false; btn.textContent = label; err.textContent = 'Could not reach Lokali. Check your signal and try again.'; });
      }
      show.addEventListener('click', function () { go(false, show); });
      if (mail) mail.addEventListener('click', function () { go(true, mail); });
    }

    function charge(back) {
      clear();
      var lead = opts.lead || null, who = (lead && firstName(lead.name)) || 'your customer';
      box.appendChild(el('h3', null, lead ? 'Charge ' + who + ' the whole price' : 'Charge for a service'));
      box.appendChild(el('p', 'sub', 'No deposit, no cancellation rule. They pay the whole price by card, now or from a link.'));
      var svcs = eligible();
      if (!st.live) {
        box.appendChild(el('p', 'note', 'Connect your bank first. It takes about 10 minutes.'));
        var a0 = el('div', 'acts'); var p0 = el('a', 'btn', 'Open Payments'); p0.href = '/vendor-dashboard/payments'; a0.appendChild(p0);
        var x0 = el('button', 'btn alt', back ? 'Back' : 'Close'); x0.type = 'button'; x0.addEventListener('click', back || close); a0.appendChild(x0); box.appendChild(a0);
        return;
      }
      if (!svcs.length) {
        box.appendChild(el('p', 'note', 'For now this works for services Texas does not tax, like lessons, beauty, coaching, wellness and legal work. We’re checking the others with our accountant and will open them as soon as we can.'));
        var a1 = el('div', 'acts'); var x1 = el('button', 'btn alt', back ? 'Back' : 'Close'); x1.type = 'button'; x1.addEventListener('click', back || close); a1.appendChild(x1); box.appendChild(a1);
        return;
      }
      var ls = el('label', null, 'Service'); ls.setAttribute('for', 'lsp-sv'); box.appendChild(ls);
      var sv = el('select'); sv.id = 'lsp-sv';
      svcs.forEach(function (s) { var o = el('option', null, s.service_name || 'Service'); o.value = String(s.id); sv.appendChild(o); });
      box.appendChild(sv);
      var la = el('label', null, 'Price'); la.setAttribute('for', 'lsp-amt'); box.appendChild(la);
      var amt = el('input', 'amt'); amt.type = 'text'; amt.id = 'lsp-amt'; amt.setAttribute('inputmode', 'decimal'); amt.placeholder = '$0.00'; box.appendChild(amt);
      var lc = el('label', null, 'What it’s for'); lc.setAttribute('for', 'lsp-cv'); box.appendChild(lc);
      var cv = el('input'); cv.type = 'text'; cv.id = 'lsp-cv'; cv.maxLength = 300; box.appendChild(cv);
      var touched = false; cv.addEventListener('input', function () { touched = true; });
      function fill() {
        var s = svcs.filter(function (x) { return String(x.id) === sv.value; })[0];
        if (!s) return;
        if (!touched) cv.value = String(s.service_name || '');
        if (!amt.value && s.price_cents) amt.value = (s.price_cents / 100).toFixed(2);
      }
      sv.addEventListener('change', function () { amt.value = ''; fill(); }); fill();
      box.appendChild(el('p', 'note', 'No sales tax is added: Texas doesn’t tax this service. Lokali’s usual fee and the card fee come out, as on any card sale.'));
      var err = el('div', 'err'); err.setAttribute('role', 'alert'); box.appendChild(err);
      var acts = el('div', 'acts');
      var show = el('button', 'btn', 'Show pay code'); show.type = 'button'; acts.appendChild(show);
      var mail = null;
      if (lead && lead.email) { mail = el('button', 'btn alt', 'Email ' + who + ' the link'); mail.type = 'button'; acts.appendChild(mail); }
      var x = el('button', 'btn alt', back ? 'Back' : 'Close'); x.type = 'button'; x.addEventListener('click', back || close); acts.appendChild(x);
      box.appendChild(acts);
      function go(sendEmail, btn) {
        err.textContent = '';
        var c = toCents(amt.value), text = cv.value.replace(/\s+/g, ' ').trim();
        if (!(c >= 50)) { err.textContent = 'Enter a price of at least $0.50.'; amt.focus(); return; }
        if (text.length < 3) { err.textContent = WHY.covers_needed; cv.focus(); return; }
        var body = { kind: 'full', services_id: Number(sv.value), amount_cents: c, covers: text, send_email: !!sendEmail };
        if (lead && lead.id) body.inquiries_id = lead.id; else body.vendors_id = st.vid;
        var label = btn.textContent; btn.disabled = true; btn.textContent = 'Working';
        call('POST', '/deposit/request', body).then(function (r) {
          btn.disabled = false; btn.textContent = label;
          if (!r.ok || !r.data.request) { err.textContent = WHY[r.data.error] || 'That didn’t work. Try again in a minute.'; return; }
          st.requests.unshift(r.data.request);
          code(r.data.request, r.data.link, r.data.emailed, who, back);
        }, function () { btn.disabled = false; btn.textContent = label; err.textContent = 'Could not reach Lokali. Check your signal and try again.'; });
      }
      show.addEventListener('click', function () { go(false, show); });
      if (mail) mail.addEventListener('click', function () { go(true, mail); });
    }

    // The pay code. The link is shown here once (Lokali keeps only a scrambled copy).
    function code(req, link, emailed, who, back) {
      clear();
      box.appendChild(el('h3', null, emailed ? 'Sent to ' + who : 'Scan to pay'));
      var q = el('div', 'qr'); box.appendChild(q);
      loadKit().then(function () {
        if (gone) return;
        if (window.LokaliQR && typeof window.LokaliQR.toSvg === 'function') q.innerHTML = window.LokaliQR.toSvg(link, { px: 600, logo: false });
        else q.appendChild(el('p', 'sub c', 'The code could not load. Copy the link below instead.'));
      });
      box.appendChild(el('div', 'big', money(req.amount_cents)));
      box.appendChild(el('p', 'sub c', req.covers));
      var wait = el('div', 'wait'); wait.appendChild(el('span', 'dot')); wait.appendChild(el('span', null, 'Waiting for ' + who + ' to pay')); box.appendChild(wait);
      box.appendChild(el('p', 'sub c', (emailed ? 'We emailed the link too. ' : '') + 'They scan this with their phone camera and pay with Apple Pay, Google Pay or a card.'));
      var two = el('div', 'two');
      var inp = el('input'); inp.type = 'text'; inp.readOnly = true; inp.value = link; inp.setAttribute('aria-label', 'Pay link'); two.appendChild(inp);
      var copy = el('button', 'btn alt', 'Copy'); copy.type = 'button';
      copy.addEventListener('click', function () {
        var done = function () { copy.textContent = 'Copied'; setTimeout(function () { copy.textContent = 'Copy'; }, 2000); };
        try { navigator.clipboard.writeText(link).then(done, function () { inp.select(); }); } catch (e) { inp.select(); }
      });
      two.appendChild(copy); box.appendChild(two);
      box.appendChild(el('p', 'note', 'Copy the link now if you want to text it: for safety we only show it once. It works for 7 days.'));
      var acts = el('div', 'acts');
      if (navigator.share) {
        var sh = el('button', 'btn alt', 'Text or email it'); sh.type = 'button';
        sh.addEventListener('click', function () { navigator.share({ title: 'Pay ' + money(req.amount_cents), text: 'Here is the link to pay ' + money(req.amount_cents) + ':', url: link }).catch(function () {}); });
        acts.appendChild(sh);
      }
      var done = el('button', 'btn alt', 'Done'); done.type = 'button'; done.addEventListener('click', back || close); acts.appendChild(done);
      var cx = el('button', 'lnk', 'Cancel this link'); cx.type = 'button';
      cx.addEventListener('click', function () {
        if (cx.getAttribute('data-arm') !== '1') { cx.setAttribute('data-arm', '1'); cx.textContent = 'Cancel it for good'; setTimeout(function () { cx.removeAttribute('data-arm'); cx.textContent = 'Cancel this link'; }, 4000); return; }
        cx.disabled = true; cx.textContent = 'Canceling';
        call('PATCH', '/deposit/request', { id: req.id, action: 'cancel' }).then(function (r) {
          if (r.ok) { req.status = 'canceled'; (back || close)(); return; }
          cx.disabled = false; cx.textContent = 'Cancel this link';
        }, function () { cx.disabled = false; cx.textContent = 'Cancel this link'; });
      });
      acts.appendChild(cx);
      box.appendChild(acts);
      // Watch the request with the vendor's own session until it is paid (up to 30 minutes on this screen).
      var t0 = Date.now();
      (function tick() {
        poll = setTimeout(function () {
          if (gone || Date.now() - t0 > 30 * 60 * 1000) return;
          var c = client();
          if (!c) return tick();
          c.from('payment_requests').select('id, status, paid_at').eq('id', req.id).maybeSingle().then(function (x) {
            var s = x && x.data && x.data.status;
            if (s === 'paid') { req.status = 'paid'; req.paid_at = x.data.paid_at; paid(req, who, back); return; }
            if (s === 'canceled' || s === 'replaced') { (back || close)(); return; }
            tick();
          }, function () { tick(); });
        }, 4000);
      })();
    }

    function paid(req, who, back) {
      clear();
      var ok = el('div', 'ok');
      ok.innerHTML = '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
      box.appendChild(ok);
      box.appendChild(el('div', 'big', 'Paid · ' + money(req.amount_cents)));
      box.appendChild(el('p', 'sub c', req.kind === 'balance' ? 'This job is now paid in full. It’s in your Orders.' : 'It’s in your Orders.'));
      box.appendChild(el('p', 'sub c', who.charAt(0).toUpperCase() + who.slice(1) + ' gets a receipt by email. Mark the job finished in Orders and Lokali asks for a review.'));
      var acts = el('div', 'acts'); acts.style.justifyContent = 'center';
      var d = el('button', 'btn', 'Done'); d.type = 'button'; d.addEventListener('click', back || close); acts.appendChild(d); box.appendChild(acts);
      try { if (opts.onPaid) opts.onPaid(req); } catch (e) {}
    }

    if (opts.view === 'rest' && opts.deposit) rest(opts.deposit, null);
    else if (opts.view === 'charge') charge(null);
    else home();
    return { close: function () { gone = true; stop(); } };
  }

  window.LokaliServicePay = {
    // true once the database change is in and the storefront's data is loaded
    ready: function (force) { return load(force); },
    mount: mount,
    leftToPay: leftToPay,
    paidRestFor: paidRestFor,
    openRestFor: openRestFor,
    requests: function () { return st.requests; },
    live: function () { return st.live; }
  };
})();
