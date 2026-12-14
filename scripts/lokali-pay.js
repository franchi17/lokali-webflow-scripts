/*
 * Lokali - the shopper's deposit page, golokali.com/pay?t=... (#231 deposits).
 * F 2026-12-04 "Now build the deposits". Expert review: docs/design/service-payments-2026-12/.
 *
 * Reads the request with the link's token (lokali-api /deposit/view: no email,
 * no ids), shows her own request quoted, what the deposit covers and its date,
 * the agreed price, the deposit, what is paid to the vendor later, and the
 * cancellation rule as a DATE. She ticks "I agree" and Pay opens Stripe
 * (/deposit/session), where the vendor is paid directly. Lokali's fee is never
 * shown to the shopper. Mounts in #lok-pay, or at the top of <main>/<body>.
 *
 * 2026-12 "Ask for the rest" / "Charge for a service": the same page also shows
 * the rest of a job (kind "balance": total, deposit already paid, pay now) and a
 * whole service price (kind "full"). Those two have no cancellation rule and no
 * tick box. A request with no kind is a deposit, as before.
 */
(function () {
  'use strict';
  if (!/^\/pay\/?$/.test(String(window.location.pathname || ''))) return;

  var BASE = ((window.LOKALI_BILLING_BASE ? String(window.LOKALI_BILLING_BASE) : 'https://lokali-api.vercel.app/api/lokali')).replace(/\/$/, '');
  var FONT = '"Plus Jakarta Sans",-apple-system,sans-serif';
  var INK = '#1A1829', DUSK = '#4A4761', GRAY = '#6E6A85', VIOLET = '#6002EE', LAV = '#F3EBFF', LINE = '#E4DFF6';

  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function money(c) { var d = (Number(c) || 0) / 100; return '$' + d.toLocaleString('en-US', { minimumFractionDigits: (d % 1) ? 2 : 0, maximumFractionDigits: 2 }); }

  var CSS =
    '#lok-pay{font-family:' + FONT + ';color:' + DUSK + ';max-width:560px;margin:40px auto 64px;padding:0 18px;}' +
    '#lok-pay *{box-sizing:border-box;}' +
    '#lok-pay .pp-card{background:#fff;border:1px solid ' + LINE + ';border-radius:20px;padding:26px 24px;box-shadow:0 2px 10px rgba(26,24,41,.05);}' +
    '#lok-pay .pp-eyebrow{font-size:13px;font-weight:600;color:' + VIOLET + ';margin:0 0 6px;}' +
    '#lok-pay h1{font-size:26px;line-height:1.2;font-weight:800;color:' + INK + ';margin:0 0 14px;letter-spacing:-.01em;}' +
    '#lok-pay .pp-quote{border-left:3px solid #D9CCF5;padding:4px 0 4px 12px;margin:0 0 16px;font-size:14px;line-height:1.55;color:' + DUSK + ';font-style:italic;}' +
    '#lok-pay .pp-what{font-size:16px;line-height:1.5;color:' + INK + ';margin:0 0 4px;font-weight:700;}' +
    '#lok-pay .pp-when{font-size:14px;color:' + GRAY + ';margin:0 0 16px;}' +
    '#lok-pay table{width:100%;border-collapse:collapse;font-size:15px;background:' + LAV + ';border-radius:14px;}' +
    '#lok-pay td{padding:9px 16px;color:' + INK + ';}#lok-pay td+td{text-align:right;}' +
    '#lok-pay tr.tot td{font-weight:800;font-size:17px;border-top:1px solid #E2D6FB;}' +
    '#lok-pay .pp-later{font-size:13.5px;color:' + DUSK + ';margin:10px 0 0;}' +
    '#lok-pay .pp-rule{margin:18px 0 0;padding:14px 16px;border:1px solid ' + LINE + ';border-radius:14px;font-size:14px;line-height:1.55;color:' + INK + ';}' +
    '#lok-pay .pp-agree{display:flex;gap:10px;align-items:flex-start;margin:16px 0 0;font-size:14px;line-height:1.5;color:' + INK + ';cursor:pointer;}' +
    '#lok-pay .pp-agree input{width:18px;height:18px;margin-top:2px;accent-color:' + VIOLET + ';flex:none;}' +
    '#lok-pay .pp-pay{width:100%;min-height:52px;margin:18px 0 0;border:none;border-radius:14px;background:' + VIOLET + ';color:#fff;font:700 16px ' + FONT + ';cursor:pointer;}' +
    '#lok-pay .pp-pay[disabled]{opacity:.55;cursor:default;}' +
    '#lok-pay .pp-err{color:#B42318;font-size:14px;margin:10px 0 0;display:none;}' +
    '#lok-pay .pp-fine{font-size:13px;line-height:1.55;color:' + GRAY + ';margin:16px 0 0;}' +
    '#lok-pay .pp-fine a{color:' + VIOLET + ';font-weight:600;}' +
    '#lok-pay .pp-chip{display:inline-block;background:#E0F5EB;color:#17634A;font-weight:700;font-size:13px;padding:5px 12px;border-radius:999px;margin:0 0 12px;}';

  function mount() {
    var m = document.getElementById('lok-pay');
    if (m) return m;
    m = document.createElement('div'); m.id = 'lok-pay';
    var host = document.querySelector('main') || document.body;
    host.insertBefore(m, host.firstChild);
    return m;
  }

  function simple(m, title, text, link) {
    m.innerHTML = '<div class="pp-card"><h1>' + esc(title) + '</h1><p style="font-size:15px;line-height:1.6;margin:0;">' + text + '</p>' +
      (link ? '<p class="pp-fine"><a href="' + esc(link.href) + '">' + esc(link.label) + '</a></p>' : '') + '</div>';
  }

  function render(m, v, token) {
    var name = v.vendor_name || 'the vendor';
    // SEC-162 (e): the storefront link only ever points at Lokali's own site.
    var vu = String(v.vendor_url || '');
    var vuOk = /^\/[^\/\\]/.test(vu) || /^https:\/\/(www\.)?golokali\.com(\/|$)/i.test(vu);
    var back = vuOk ? { href: vu, label: name + ' on Lokali' } : null;
    // SEC-162 (e): once the link is paid, canceled or expired, this tab forgets its key.
    if (v.state === 'paid' || v.state === 'canceled' || v.state === 'expired') {
      try { sessionStorage.removeItem('LOKALI_PAY_T'); } catch (eK) {}
    }
    var kind = v.kind === 'balance' || v.kind === 'full' ? v.kind : 'deposit';
    try { document.title = (kind === 'deposit' ? 'Pay your deposit' : 'Pay ' + name) + ' | Lokali'; } catch (e) {}
    if (v.state === 'paid' && kind !== 'deposit') {
      m.innerHTML = '<div class="pp-card"><span class="pp-chip">' + (kind === 'balance' ? 'Paid in full' : 'Paid') + '</span><h1>Thank you. ' + esc(name) + ' has your payment</h1>' +
        '<p class="pp-what">' + esc(v.covers) + '</p>' +
        (kind === 'balance' && v.service_date_text ? '<p class="pp-when">' + esc(v.service_date_text) + '</p>' : '') +
        '<p class="pp-fine">Your receipt is in your email. ' + (back ? '<a href="' + esc(back.href) + '">' + esc(back.label) + '</a>' : '') + '</p></div>';
      return;
    }
    if (v.state === 'paid') {
      m.innerHTML = '<div class="pp-card"><span class="pp-chip">Deposit paid</span><h1>You’re booked with ' + esc(name) + '</h1>' +
        '<p class="pp-what">' + esc(v.covers) + '</p>' + (v.holds ? '<p class="pp-when">' + esc(v.holds.charAt(0).toUpperCase() + v.holds.slice(1)) + '</p>' : '') + '<p class="pp-when">' + esc(v.service_date_text) + '</p>' +
        (v.later_cents > 0 ? '<p class="pp-later">' + money(v.later_cents) + ' is still to pay ' + esc(name) + ' later.</p>' : '') +
        '<p class="pp-fine">Your receipt is in your email. ' + (back ? '<a href="' + esc(back.href) + '">' + esc(back.label) + '</a>' : '') + '</p></div>';
      return;
    }
    if (v.state === 'canceled') return simple(m, 'This payment link was canceled', esc(name) + ' canceled this link, so there is nothing to pay. Reply to their email or message if you have questions.', back);
    if (v.state === 'replaced') return simple(m, 'There’s a newer link', esc(name) + ' sent you a newer payment link. Use the one in their latest email or message.', back);
    if (v.state === 'expired') return simple(m, 'This link has expired', 'Payment links work for 7 days. Ask ' + esc(name) + ' to send you a new one.', back);
    if (v.state !== 'open') return simple(m, 'Card payments are paused', esc(name) + ' can’t take card payments on Lokali right now. Ask them how they’d like to be paid.', back);

    var first = v.shopper_first ? esc(v.shopper_first) + ', your' : 'Your';
    if (kind !== 'deposit') {
      var dep = Number(v.deposit_cents) || 0;
      m.innerHTML =
        '<div class="pp-card">' +
          '<p class="pp-eyebrow">A payment for ' + esc(name) + '</p>' +
          '<h1>' + first + (kind === 'balance' ? ' last payment' : ' payment') + '</h1>' +
          '<p class="pp-what">' + esc(v.covers) + '</p>' +
          (kind === 'balance' && v.service_date_text ? '<p class="pp-when">' + esc(v.service_date_text) + '</p>' : '') +
          (kind === 'balance'
            ? '<table><tr><td>Total price</td><td>' + money(v.agreed_cents) + '</td></tr>' +
              '<tr><td>Deposit you paid</td><td>' + money(dep) + '</td></tr>' +
              '<tr class="tot"><td>To pay now</td><td>' + money(v.amount_cents) + '</td></tr></table>'
            : '<table><tr class="tot"><td style="border-top:0;">To pay now</td><td style="border-top:0;">' + money(v.amount_cents) + '</td></tr></table>') +
          '<p class="pp-later">No sales tax is added to this service.</p>' +
          '<button type="button" class="pp-pay" id="pp-pay">Pay ' + money(v.amount_cents) + '</button>' +
          '<div class="pp-err" id="pp-err" role="alert"></div>' +
          '<p class="pp-fine">Card payment secured by Stripe. Your payment goes straight to ' + esc(name) + '. If anything goes wrong, Lokali helps: <a href="mailto:support@golokali.com">support@golokali.com</a>. Not expecting this, or the amount looks wrong? Don’t pay, and ask ' + esc(name) + '.</p>' +
        '</div>';
      wire(m, v, token, null, 'Pay ' + money(v.amount_cents));
      return;
    }
    m.innerHTML =
      '<div class="pp-card">' +
        '<p class="pp-eyebrow">A deposit for ' + esc(name) + '</p>' +
        '<h1>' + first + ' deposit</h1>' +
        (v.request_message ? '<div class="pp-quote">“' + esc(v.request_message) + '”</div>' : '') +
        '<p class="pp-what">' + esc(v.covers) + '</p>' + (v.holds ? '<p class="pp-when">' + esc(v.holds.charAt(0).toUpperCase() + v.holds.slice(1)) + '</p>' : '') + '<p class="pp-when">' + esc(v.service_date_text) + '</p>' +
        '<table><tr><td>Total agreed with ' + esc(name) + '</td><td>' + money(v.agreed_cents) + '</td></tr>' +
          '<tr class="tot"><td>Deposit today</td><td>' + money(v.amount_cents) + '</td></tr></table>' +
        (v.later_cents > 0 ? '<p class="pp-later">Later: ' + money(v.later_cents) + ' to pay ' + esc(name) + ' for the rest. This page takes only the deposit.</p>' : '') +
        '<div class="pp-rule">' + esc(v.rule_text) + '</div>' +
        '<label class="pp-agree"><input type="checkbox" id="pp-ok"><span>I agree to this cancellation rule.</span></label>' +
        '<button type="button" class="pp-pay" id="pp-pay" disabled>Pay ' + money(v.amount_cents) + ' deposit</button>' +
        '<div class="pp-err" id="pp-err" role="alert"></div>' +
        '<p class="pp-fine">Card payment secured by Stripe. Your deposit goes straight to ' + esc(name) + '. If anything goes wrong, Lokali helps: <a href="mailto:support@golokali.com">support@golokali.com</a>. Not expecting this? Don’t pay.</p>' +
      '</div>';
    wire(m, v, token, document.getElementById('pp-ok'), 'Pay ' + money(v.amount_cents) + ' deposit');
  }

  // The Pay button. `ok` is the "I agree" tick box (deposits only).
  function wire(m, v, token, ok, label) {
    var pay = document.getElementById('pp-pay'), err = document.getElementById('pp-err');
    if (ok) ok.addEventListener('change', function () { pay.disabled = !ok.checked; });
    pay.addEventListener('click', function () {
      if (ok && !ok.checked) return;
      pay.disabled = true; pay.textContent = 'Opening secure payment';
      err.style.display = 'none';
      fetch(BASE + '/deposit/session', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ok ? { t: token, agree: true } : { t: token }) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d || {} }; }); })
        .then(function (r) {
          if (r.ok && r.d.url) { window.location.href = r.d.url; return; }
          if (r.d.error === 'not_open' || r.d.error === 'expired') { load(m, token); return; }
          pay.disabled = false; pay.textContent = label;
          err.textContent = 'We couldn’t open the payment page. Try again in a minute.'; err.style.display = 'block';
        }, function () {
          pay.disabled = false; pay.textContent = label;
          err.textContent = 'We couldn’t reach Lokali. Check your connection and try again.'; err.style.display = 'block';
        });
    });
  }

  function load(m, token) {
    m.innerHTML = '<div class="pp-card"><p style="margin:0;color:' + GRAY + ';">Loading your payment</p></div>';
    // SEC-157: the link key goes in the request body, never in an address (addresses are logged).
    fetch(BASE + '/deposit/view', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ t: token }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d || {} }; }); })
      .then(function (r) {
        if (!r.ok) return simple(m, 'We can’t find this payment link', 'Check that you opened the whole link from the email or message. If it still doesn’t work, ask the vendor to send a new one.');
        render(m, r.d, token);
      }, function () { simple(m, 'We couldn’t reach Lokali', 'Check your connection and reload this page.'); });
  }

  function init() {
    if (!document.getElementById('lok-pay-css')) { var s = document.createElement('style'); s.id = 'lok-pay-css'; s.textContent = CSS; document.head.appendChild(s); }
    var m = mount();
    try { document.title = 'Pay | Lokali'; } catch (e) {}
    // SEC-157: the page's head code moves the link key out of the address bar into this tab's
    // session storage (LOKALI_PAY_T) before Google Analytics records the address. Read the
    // address first (head code missing or storage blocked), then the stash, and clean the
    // address here too so the key is not left in the bar or in the browser history.
    var token = '';
    try { token = new URLSearchParams(window.location.search).get('t') || ''; } catch (e) {}
    var OK = /^[A-Za-z0-9_-]{32}$/;
    if (OK.test(token)) {
      try { sessionStorage.setItem('LOKALI_PAY_T', token); } catch (e1) {}
      try { if (window.history && history.replaceState) history.replaceState(null, '', window.location.pathname); } catch (e2) {}
    } else {
      try { token = sessionStorage.getItem('LOKALI_PAY_T') || ''; } catch (e3) { token = ''; }
    }
    if (!/^[A-Za-z0-9_-]{32}$/.test(token)) return simple(m, 'We can’t find this payment link', 'Check that you opened the whole link from the email or message.');
    load(m, token);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
