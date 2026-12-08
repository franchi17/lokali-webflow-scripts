/**
 * Lokali — /order-confirmed page (#205 on-site checkout).
 *
 * Stripe sends the shopper back here with ?session_id=cs_... after payment.
 * Self-mounting into <div id="lok-order-confirmed"></div>. Reads
 * GET {BASE}/checkout/summary?session_id= and renders the receipt; while the
 * Connect webhook has not landed yet the order is still "pending", so the page
 * polls a few times before settling on "we are confirming your payment".
 * The redirect itself is never trusted for anything; it only shows what the
 * webhook has recorded.
 */
(function () {
  'use strict';
  var BASE = ((window.LOKALI_BILLING_BASE ? String(window.LOKALI_BILLING_BASE) : 'https://lokali-api.vercel.app/api/lokali')).replace(/\/$/, '');
  var FONT = '"Plus Jakarta Sans",-apple-system,sans-serif';
  // Order help (stage 1): the receipt email links back here with &help=1 so a
  // shopper who paid without an account can still say "Something wrong with this
  // order?". The file loads from the same pinned version as this one.
  var OH_SELF = (document.currentScript && document.currentScript.src) || '';
  var _sid = '', _helpNow = false;
  function orderHelp(o) {
    var host = document.getElementById('oc-help');
    if (!host || !_sid || o.event || o.fulfilment === 'deposit') return;
    var src = OH_SELF ? OH_SELF.replace(/lokali-order-confirmed(\.min)?\.js.*$/, 'lokali-order-help.js') : '';
    if (!src || src === OH_SELF) return;
    function go() {
      var H = window.LokaliOrderHelp; if (!H) return;
      var opts = { sessionId: _sid, openNow: _helpNow };
      H.load(opts).then(function (extras) {
        var x = extras[o.id]; if (!x) return;
        H.decorate(host, { id: o.id, product_name: o.product_name, vendor_name: o.vendor && o.vendor.name, status: o.status, fulfilment: o.fulfilment, paid_at: o.paid_at, total_cents: o.total_cents, refunded_cents: o.refunded_cents || 0 }, x, opts);
      }).catch(function () {});
    }
    if (window.LokaliOrderHelp) { go(); return; }
    var sc = document.createElement('script'); sc.src = src; sc.async = true; sc.onload = go; document.head.appendChild(sc);
  }
  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function money(c) { var d = (Number(c) || 0) / 100; return '$' + d.toLocaleString('en-US', { minimumFractionDigits: (d % 1) ? 2 : 0, maximumFractionDigits: 2 }); }

  function css() {
    if (document.getElementById('lok-oc-css')) return;
    var s = document.createElement('style'); s.id = 'lok-oc-css';
    s.textContent = '#lok-order-confirmed{font-family:' + FONT + ';color:#1A1829;max-width:560px;margin:0 auto;padding:0 16px;}' +
      '#lok-order-confirmed .oc-card{background:#fff;border:1px solid #DEDAEE;border-radius:18px;padding:22px;box-shadow:0 10px 30px rgba(26,24,41,.06);}' +
      '#lok-order-confirmed h1{font-size:24px;font-weight:700;margin:0 0 8px;}#lok-order-confirmed p{font-size:15px;line-height:1.55;color:#4A4761;margin:0 0 10px;}' +
      '#lok-order-confirmed .oc-ok{display:inline-flex;align-items:center;gap:8px;background:#EAFAF2;color:#1D6A45;font-weight:700;font-size:13px;padding:6px 12px;border-radius:999px;margin-bottom:12px;}' +
      '#lok-order-confirmed .oc-row{display:flex;justify-content:space-between;gap:12px;font-size:14px;padding:7px 0;border-bottom:1px solid #EEEDF6;}#lok-order-confirmed .oc-row.t{font-weight:700;border:0;font-size:15px;}' +
      '#lok-order-confirmed .oc-item{display:flex;gap:12px;align-items:center;margin:12px 0;}#lok-order-confirmed .oc-item img{width:64px;height:64px;border-radius:12px;object-fit:cover;}' +
      '#lok-order-confirmed .oc-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border-radius:999px;background:#6002EE;color:#fff;font-weight:700;font-size:14px;text-decoration:none;margin-top:14px;}' +
      '#lok-order-confirmed .oc-btn.ghost{background:#fff;color:#6002EE;border:1px solid #D9CFFB;margin-left:8px;}' +
      '#lok-order-confirmed .oc-spin{width:26px;height:26px;border:3px solid #E5D4FD;border-top-color:#6002EE;border-radius:50%;margin:0 auto 12px;animation:ocspin .8s linear infinite;}@keyframes ocspin{to{transform:rotate(360deg)}}' +
      '#lok-order-confirmed .oc-follow{background:#F6F3FF;border-radius:14px;padding:14px;margin-top:16px;}#lok-order-confirmed .oc-follow b{display:block;font-size:14px;margin-bottom:2px;}' +
      '#lok-order-confirmed .oc-follow span{display:block;font-size:13px;color:#6E6A85;line-height:1.5;}#lok-order-confirmed .oc-follow .oc-btn{margin-top:10px;border:0;font-family:inherit;cursor:pointer;}' +
      '#lok-order-confirmed .oc-follow ul{list-style:none;margin:6px 0 0;padding:0;}#lok-order-confirmed .oc-follow li{font-size:13px;color:#4A4761;padding:3px 0 3px 22px;position:relative;line-height:1.45;}' +
      '#lok-order-confirmed .oc-follow li:before{content:"";position:absolute;left:3px;top:8px;width:9px;height:5px;border-left:2px solid #1D6A45;border-bottom:2px solid #1D6A45;transform:rotate(-45deg);}' +
      '#lok-order-confirmed .oc-follow .oc-done{color:#1D6A45;font-weight:700;font-size:14px;}' +
      // Keep in touch (F 2026-12-07 "yes but make it look better"): two tiles, both empty.
      '#lok-order-confirmed .kt{border:1px solid #E4DCFB;background:linear-gradient(180deg,#FBF9FF 0%,#fff 70%);border-radius:18px;padding:18px;margin-top:18px;}' +
      '#lok-order-confirmed .kt-eye{font-size:11.5px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#6002EE;margin:0 0 4px;}' +
      '#lok-order-confirmed .kt-h{font-size:19px;line-height:1.3;font-weight:800;color:#1A1829;margin:0 0 14px;letter-spacing:-.01em;}' +
      '#lok-order-confirmed .kt-opt{display:flex;align-items:center;gap:12px;width:100%;text-align:left;background:#fff;border:1.5px solid #E4DCFB;border-radius:14px;padding:12px;margin:0 0 10px;cursor:pointer;font-family:inherit;color:inherit;transition:border-color .15s,background .15s,box-shadow .15s;min-height:64px;}' +
      '#lok-order-confirmed .kt-opt:hover{border-color:#B9A3F3;}' +
      '#lok-order-confirmed .kt-opt:focus-visible{outline:3px solid #C9B4FA;outline-offset:2px;}' +
      '#lok-order-confirmed .kt-opt[aria-pressed=true]{border-color:#6002EE;background:#F7F2FF;box-shadow:0 4px 14px rgba(96,2,238,.10);}' +
      '#lok-order-confirmed .kt-av{flex:none;width:44px;height:44px;border-radius:50%;background:#EFE7FF;color:#5B21D6;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:17px;overflow:hidden;}' +
      '#lok-order-confirmed .kt-av img{width:100%;height:100%;object-fit:cover;}' +
      '#lok-order-confirmed .kt-av.ed{background:#E7F0FF;color:#2F5BB7;}' +
      '#lok-order-confirmed .kt-tx{flex:1;min-width:0;}#lok-order-confirmed .kt-tx b{display:block;font-size:15px;font-weight:700;color:#1A1829;line-height:1.3;}' +
      '#lok-order-confirmed .kt-tx span{display:block;font-size:13px;color:#6E6A85;line-height:1.45;margin-top:2px;}' +
      '#lok-order-confirmed .kt-ck{flex:none;width:26px;height:26px;border-radius:50%;border:2px solid #CDBDF6;background:#fff;display:flex;align-items:center;justify-content:center;transition:all .15s;}' +
      '#lok-order-confirmed .kt-ck svg{opacity:0;}#lok-order-confirmed .kt-opt[aria-pressed=true] .kt-ck{background:#6002EE;border-color:#6002EE;}#lok-order-confirmed .kt-opt[aria-pressed=true] .kt-ck svg{opacity:1;}' +
      '#lok-order-confirmed .kt-go{display:flex;width:100%;align-items:center;justify-content:center;min-height:50px;border:0;border-radius:999px;background:#6002EE;color:#fff;font:700 15px ' + FONT + ';cursor:pointer;margin-top:4px;transition:opacity .15s;}' +
      '#lok-order-confirmed .kt-go[disabled]{opacity:.4;cursor:default;}' +
      '#lok-order-confirmed .kt-fine{display:flex;gap:8px;align-items:flex-start;font-size:12.5px;line-height:1.5;color:#6E6A85;margin:12px 0 0;}#lok-order-confirmed .kt-fine svg{flex:none;margin-top:2px;}' +
      '#lok-order-confirmed .kt-alt{display:block;width:100%;background:none;border:0;padding:10px 0 0;font:600 13.5px ' + FONT + ';color:#6002EE;text-decoration:underline;text-underline-offset:3px;cursor:pointer;text-align:center;}' +
      '#lok-order-confirmed .kt-err{font-size:13.5px;color:#B42318;margin:10px 0 0;display:none;}' +
      '#lok-order-confirmed .kt-ok{display:flex;gap:12px;align-items:flex-start;}#lok-order-confirmed .kt-ok i{flex:none;width:40px;height:40px;border-radius:50%;background:#E3F5EA;display:flex;align-items:center;justify-content:center;}' +
      '#lok-order-confirmed .kt-ok b{display:block;font-size:16px;color:#1A1829;margin:0 0 3px;}#lok-order-confirmed .kt-ok span{display:block;font-size:14px;line-height:1.5;color:#4A4761;}' +
      '#lok-order-confirmed small{color:#8E8BA6;font-size:12px;display:block;margin-top:12px;}';
    document.head.appendChild(s);
  }

  // #261 tickets (F 2026-11-23, mockup v3 screen 5): "You're on the list", the
  // name at the door, Add to calendar + Directions, then the same save + follow
  // box, worded for a ticket. Times are the event's own (Central).
  var TZ = 'America/Chicago';
  function tm(d) { return d.toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }).toLowerCase().replace(/[\u202f\u00a0]/g, ' ').replace(':00', ''); }
  function evWhen(s, e) {
    var a = new Date(s); if (isNaN(a)) return '';
    var day = a.toLocaleDateString('en-US', { timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric' });
    if (!e) return day + ' at ' + tm(a);
    var x = tm(a), y = tm(new Date(e));
    return day + ', ' + (x.slice(-2) === y.slice(-2) ? x.slice(0, -3) : x) + ' to ' + y;
  }
  function calUrl(ev, host) {
    function f(d) { return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); }
    var s = new Date(ev.starts_at), e = ev.ends_at ? new Date(ev.ends_at) : new Date(s.getTime() + 3 * 36e5);
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(ev.title) + '&dates=' + f(s) + '/' + f(e) +
      '&location=' + encodeURIComponent(ev.place) + '&details=' + encodeURIComponent('Tickets from ' + host + ' on Lokali. Your name is on the guest list at the door.');
  }
  function renderTicket(mount, o) {
    var ev = o.event, host = (o.vendor && o.vendor.name) || 'the host';
    var vendorHref = o.vendor && o.vendor.slug ? '/' + encodeURIComponent(o.vendor.slug) : '/this-week'; // SEC-146
    var guest = ev.guest_name || o.shopper_first_name || '';
    var first = String(guest).split(' ')[0];
    var follow = (o.vendor && o.vendor.id != null) ? '<div class="oc-follow" id="oc-follow"></div>' : '';
    mount.innerHTML = '<div class="oc-card"><div class="oc-ok">Paid</div><h1>You\'re on the list' + (first ? ', ' + esc(first) : '') + '</h1>' +
      '<p>' + esc(o.quantity) + (o.quantity === 1 ? ' ticket' : ' tickets') + ' · ' + esc(evWhen(ev.starts_at, ev.ends_at)) + ' · ' + esc(ev.place) + '. We emailed everything to ' + esc(o.shopper_email_masked || 'you') + '.</p>' +
      '<div class="oc-item"><div><div style="font-weight:700;">' + esc(ev.title) + '</div><div style="font-size:13px;color:#17634A;font-weight:600;">On the guest list as ' + esc(guest || 'you') + '. Nothing to print.</div></div></div>' +
      '<div class="oc-row t"><span>Total</span><span>' + money(o.total_cents) + '</span></div>' +
      follow +
      '<a class="oc-btn ghost" href="' + esc(calUrl(ev, host)) + '" target="_blank" rel="noopener" style="margin-left:0;">Add to calendar</a>' +
      '<a class="oc-btn ghost" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(ev.place) + '" target="_blank" rel="noopener">Directions</a>' +
      '<a class="oc-btn ghost" href="' + esc(vendorHref) + '">Back to ' + esc(host) + '</a>' +
      '<small>Order ' + esc(o.id) + '. Questions: reply to your ticket email and it reaches ' + esc(host) + ' directly.</small></div>';
    fillFollow(o);
  }

  // #231 a deposit: "You're booked", the date, and what is still paid to the vendor directly.
  function renderDeposit(mount, o) {
    var d = o.deposit, name = o.vendor && o.vendor.name || 'the vendor';
    var vendorHref = o.vendor && o.vendor.slug ? '/' + encodeURIComponent(o.vendor.slug) : '/the-market';
    var day = new Date(d.service_date + 'T12:00:00');
    var dayText = isNaN(day) ? d.service_date : day.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    var follow = (o.vendor && o.vendor.id != null) ? '<div class="oc-follow" id="oc-follow"></div>' : '';
    // 2026-12 the rest of a job ("balance") or a whole service price ("full"): paid, nothing left.
    if (d.kind === 'balance' || d.kind === 'full') {
      var dep = Number(d.deposit_cents) || 0;
      mount.innerHTML = '<div class="oc-card"><div class="oc-ok">' + (d.kind === 'balance' ? 'Paid in full' : 'Paid') + '</div><h1>Thank you' + (o.shopper_first_name ? ', ' + esc(o.shopper_first_name) : '') + '</h1>' +
        '<p><strong>' + esc(name) + '</strong> has your payment for ' + esc(d.covers) + '. A receipt is on its way to ' + esc(o.shopper_email_masked || 'your email') + '.</p>' +
        (d.kind === 'balance' && dep > 0
          ? '<div class="oc-row"><span>Deposit paid earlier</span><span>' + money(dep) + '</span></div>' +
            '<div class="oc-row"><span>Paid today</span><span>' + money(o.total_cents) + '</span></div>' +
            '<div class="oc-row t"><span>Total paid</span><span>' + money(d.agreed_cents) + '</span></div>'
          : '<div class="oc-row t"><span>Paid today</span><span>' + money(o.total_cents) + '</span></div>') +
        follow +
        '<a class="oc-btn ghost" href="' + esc(vendorHref) + '" style="margin-left:0;">Back to ' + esc(name) + '</a>' +
        '<small>Order ' + esc(o.id) + '. Questions: reply to your receipt email and it reaches ' + esc(name) + ' directly.</small></div>';
      fillFollow(o);
      return;
    }
    mount.innerHTML = '<div class="oc-card"><div class="oc-ok">Deposit paid</div><h1>You\'re booked' + (o.shopper_first_name ? ', ' + esc(o.shopper_first_name) : '') + '</h1>' +
      '<p><strong>' + esc(name) + '</strong> has your deposit for ' + esc(d.covers) + ' on ' + esc(dayText) + '. A receipt is on its way to ' + esc(o.shopper_email_masked || 'your email') + '.</p>' +
      '<div class="oc-row"><span>Total agreed</span><span>' + money(d.agreed_cents) + '</span></div>' +
      '<div class="oc-row t"><span>Deposit paid</span><span>' + money(o.total_cents) + '</span></div>' +
      (d.later_cents > 0 ? '<p style="margin-top:10px;">' + money(d.later_cents) + ' is still to pay ' + esc(name) + ' later.</p>' : '') +
      follow +
      '<a class="oc-btn ghost" href="' + esc(vendorHref) + '" style="margin-left:0;">Back to ' + esc(name) + '</a>' +
      '<small>Order ' + esc(o.id) + '. Questions: reply to your receipt email and it reaches ' + esc(name) + ' directly.</small></div>';
    fillFollow(o);
  }

  function render(mount, o) {
    if (o.event && o.event.starts_at) { renderTicket(mount, o); return; }
    if (o.fulfilment === 'deposit' && o.deposit) { renderDeposit(mount, o); return; }
    var vendorHref = o.vendor && o.vendor.slug ? '/' + encodeURIComponent(o.vendor.slug) : '/the-market'; // SEC-146
    var how = o.fulfilment === 'pickup' ? 'will be in touch about when and where to pick it up'
      : o.fulfilment === 'delivery' ? 'will be in touch to arrange local delivery' : 'will ship it to the address you gave';
    // "Ready within N days" when the vendor promised it (F 2026-11-19).
    var rd = Number(o.ready_days), within = rd >= 1 ? 'within ' + rd + ' day' + (rd === 1 ? '' : 's') : '';
    if (within) how = o.fulfilment === 'pickup' ? 'will have it ready for pickup ' + within + ', and will be in touch about when and where'
      : o.fulfilment === 'delivery' ? 'will have it ready ' + within + ', and will be in touch to arrange local delivery'
      : 'will ship it ' + within + ' to the address you gave';
    // Take a payment (in person): paid at the counter, nothing to arrange.
    if (o.fulfilment === 'in_person') how = 'took your payment in person, so there is nothing more to arrange';
    var vname = esc(o.vendor && o.vendor.name || 'this vendor');
    // Selling 2026-12: a paid bag empties the bag kept in this browser.
    if (o.fulfilment !== 'in_person') { try { localStorage.removeItem('lokali_bag_v1'); } catch (e) {} try { window.dispatchEvent(new Event('lokali:bag-changed')); } catch (e) {} } // in person: not this browser's bag
    // Ask for the relationship AFTER the order, never before it (Baymard 2026 #1).
    // The box is filled by fillFollow() once we know whether they are signed in.
    var follow = (o.vendor && o.vendor.id != null) ? '<div class="oc-follow" id="oc-follow"></div>' : '';
    mount.innerHTML = '<div class="oc-card"><div class="oc-ok">Paid</div><h1>Thanks' + (o.shopper_first_name ? ', ' + esc(o.shopper_first_name) : '') + '. Your order is in.</h1>' +
      '<p><strong>' + esc(o.vendor && o.vendor.name || 'The vendor') + '</strong> has your order and ' + how + '. A receipt is on its way to ' + esc(o.shopper_email_masked || 'your email') + '.</p>' +
      itemsHtml(o) +
      '<div class="oc-row"><span>Items</span><span>' + money(o.subtotal_cents) + '</span></div>' +
      (o.discount_cents > 0 ? '<div class="oc-row"><span>' + esc(o.discount_label || 'Discount') + '</span><span>\u2212' + money(o.discount_cents) + '</span></div>' : '') +
      (o.shipping_cents > 0 ? '<div class="oc-row"><span>Shipping</span><span>' + money(o.shipping_cents) + '</span></div>' : '') +
      (o.tax_cents > 0 ? '<div class="oc-row"><span>' + (o.tax_by_lokali ? 'Texas sales tax (collected by Lokali)' : 'Tax') + '</span><span>' + money(o.tax_cents) + '</span></div>' : '') +
      '<div class="oc-row t"><span>Total</span><span>' + money(o.total_cents) + '</span></div>' +
      follow +
      '<div id="oc-help" style="margin-top:16px;"></div>' +
      '<a class="oc-btn ghost" href="' + esc(vendorHref) + '" style="margin-left:0;">Back to ' + esc(o.vendor && o.vendor.name || 'the storefront') + '</a><a class="oc-btn ghost" href="/the-market">Keep browsing</a>' +
      '<small>Order ' + esc(o.id) + '. Questions or a refund: reply to your receipt and it reaches the vendor directly.</small></div>';
    fillFollow(o);
    orderHelp(o);
  }

  // Selling 2026-12: one row per piece for a bag order (with the choices picked), else the single piece.
  function itemsHtml(o) {
    if (o.items && o.items.length) {
      return o.items.map(function (it) {
        var picks = (it.picks || []).map(function (p) { return p && p.label; }).filter(Boolean).join(', ');
        return '<div class="oc-item">' + (it.product_image_url ? '<img src="' + esc(it.product_image_url) + '" alt="">' : '') + '<div><div style="font-weight:700;">' + esc(it.product_name) + '</div>' +
          '<div style="font-size:13px;color:#6E6A85;">' + (picks ? esc(picks) + ' · ' : '') + 'Quantity ' + esc(it.quantity) + ' · ' + money(it.unit_amount_cents) + ' each</div></div></div>';
      }).join('');
    }
    return '<div class="oc-item">' + (o.product_image_url ? '<img src="' + esc(o.product_image_url) + '" alt="">' : '') + '<div><div style="font-weight:700;">' + esc(o.product_name) + '</div><div style="font-size:13px;color:#6E6A85;">Quantity ' + esc(o.quantity) + ' · ' + money(o.unit_amount_cents) + ' each</div></div></div>';
  }

  // One button, two shoppers (F 2026-11-20):
  //   signed in  -> "Follow <vendor>" works right here, one tap; the order is
  //                 already theirs (claim_my_orders covers a sign-in made after
  //                 the Buy tap).
  //   signed out -> "Save my order and follow <vendor>": a short sign-up. The
  //                 order attaches once their email is confirmed and matches the
  //                 one they paid with (claim_my_orders, on /account#orders);
  //                 the follow intent rides in localStorage so it survives the
  //                 confirmation link opening in another tab.
  var ORDER_FOLLOW_KEY = 'lokali_order_follow';
  var KT_BASE = ((window.LOKALI_BILLING_BASE ? String(window.LOKALI_BILLING_BASE) : 'https://lokali-api.vercel.app/api/lokali')).replace(/\/$/, '');
  var CHECK = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 7.4l2.6 2.5L11 4.4" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var LOCK = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><rect x="2.5" y="6" width="9" height="6.5" rx="1.6" fill="none" stroke="#8E8BA6" stroke-width="1.4"/><path d="M4.6 6V4.4a2.4 2.4 0 014.8 0V6" fill="none" stroke="#8E8BA6" stroke-width="1.4"/></svg>';
  var DONE = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 10.4l3.4 3.3L15.2 6.6" fill="none" stroke="#1D6A45" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var MAIL = '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><rect x="3" y="5.5" width="16" height="11" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3.8 6.5l7.2 5.4 7.2-5.4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';

  function avatar(o) {
    var ph = o.vendor && o.vendor.photo ? String(o.vendor.photo) : '';
    if (/^https:\/\//.test(ph)) return '<span class="kt-av"><img src="' + esc(ph) + '" alt=""></span>';
    var ch = String((o.vendor && o.vendor.name) || 'L').trim().charAt(0).toUpperCase() || 'L';
    return '<span class="kt-av">' + esc(ch) + '</span>';
  }
  function tile(id, av, title, sub) {
    return '<button type="button" class="kt-opt" id="' + id + '" aria-pressed="false">' + av +
      '<span class="kt-tx"><b>' + title + '</b><span>' + sub + '</span></span><span class="kt-ck">' + CHECK + '</span></button>';
  }
  function toggle(btn, after) {
    btn.addEventListener('click', function () { btn.setAttribute('aria-pressed', btn.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); after(); });
  }

  function fillFollow(o) {
    var box = document.getElementById('oc-follow');
    if (!box || !o.vendor || o.vendor.id == null) return;
    box.className = 'kt';
    var vid = Number(o.vendor.id), rawName = String(o.vendor.name || 'this shop'), name = esc(rawName);
    var A = window.LokaliAuth;
    var tokenP = (A && typeof A.token === 'function') ? Promise.resolve().then(function () { return A.token(); }).catch(function () { return null; }) : Promise.resolve(null);
    // Signed in, but maybe not the buyer: a vendor can open the pay link on their own
    // phone and hand it over, and that phone is signed in as the VENDOR. The one-tap
    // follow would then follow the vendor's own shop. So the signed-in tile shows only
    // when the account's email matches the order's (compared masked, as the page has
    // it); anyone else gets the email tiles, which always go to the order's address.
    function mask(e) { return String(e || '').toLowerCase().replace(/^(.)(.*)(@.*)$/, function (_m, a, b, c) { return a + new Array(Math.min(b.length, 6) + 1).join('*') + c; }); }
    function sameBuyer() {
      var c = window.LokaliSupabase, want = String(o.shopper_email_masked || '').toLowerCase();
      if (!want || !c || !c.auth || typeof c.auth.getUser !== 'function') return Promise.resolve(false);
      return Promise.resolve(c.auth.getUser()).then(function (r) {
        var em = r && r.data && r.data.user && r.data.user.email;
        return !!em && mask(em) === want;
      }, function () { return false; });
    }
    tokenP.then(function (jwt) {
      if (!jwt) { signedOut(); return; }
      sameBuyer().then(function (yes) { if (yes) signedIn(); else signedOut(); });
    });

    function head() { return '<p class="kt-eye">Stay in touch</p><p class="kt-h">Hear from ' + name + ' again</p>'; }

    // Signed in: they already get The Neighborhood Edit with their account, so one tile.
    function signedIn() {
      var c = window.LokaliSupabase;
      try { if (c && typeof c.rpc === 'function') c.rpc('claim_my_orders').then(function () {}, function () {}); } catch (e) {}
      box.innerHTML = head() +
        tile('kt-f', avatar(o), 'Follow ' + name, 'Where they will be next and what is new. One email a week at most.') +
        '<button type="button" class="kt-go" id="kt-go" disabled>Follow ' + name + '</button>' +
        '<p class="kt-err" id="kt-err" role="alert"></p>' +
        '<a class="kt-alt" href="/account#orders">See my orders</a>';
      var f = document.getElementById('kt-f'), go = document.getElementById('kt-go');
      toggle(f, function () { go.disabled = f.getAttribute('aria-pressed') !== 'true'; });
      go.addEventListener('click', function () {
        go.disabled = true; go.textContent = 'One moment';
        var S = window.LokaliSupabaseAPI && window.LokaliSupabaseAPI.favorites;
        var p = (S && typeof S.add === 'function') ? S.add(vid) : Promise.reject(new Error('no client'));
        Promise.resolve(p).then(function (r) {
          var dup = r && r.error && /duplicate|unique|23505/i.test(String(r.error.message || r.error.code || ''));
          if (r && r.error && !dup) throw new Error('follow failed');
          box.innerHTML = '<div class="kt-ok"><i>' + DONE + '</i><div><b>You are following ' + name + '.</b><span>Their news lands in one email each Thursday, and in your account.</span></div></div>' +
            '<a class="kt-alt" href="/account#orders">See my orders</a>';
        }).catch(function () { window.location.href = '/' + encodeURIComponent(o.vendor.slug || '') + '?follow=1'; });
      });
    }

    // Signed out: two tiles, both empty; uses the email they paid with, no account.
    // Followers stay on Lokali: the shop never sees the address (F 2026-12-07).
    function signedOut() {
      var tk = !!o.event, mail = o.shopper_email_masked ? esc(o.shopper_email_masked) : 'the email you paid with';
      box.innerHTML = head() +
        tile('kt-f', avatar(o), 'Follow ' + name, 'Where they will be next and what is new. One email a week at most.') +
        tile('kt-l', '<span class="kt-av ed">' + MAIL + '</span>', 'Get The Neighborhood Edit', 'Lokali\u2019s letter, once a month: local businesses worth knowing.') +
        '<button type="button" class="kt-go" id="kt-go" disabled>Pick one or both</button>' +
        '<p class="kt-err" id="kt-err" role="alert"></p>' +
        '<p class="kt-fine">' + LOCK + '<span>We use ' + mail + '. No account, no password, and ' + name + ' never sees your email. Stop any time with one tap.</span></p>' +
        '<button type="button" class="kt-alt" id="kt-save">Or save this ' + (tk ? 'ticket' : 'order') + ' in a Lokali account</button>';
      var f = document.getElementById('kt-f'), l = document.getElementById('kt-l'), go = document.getElementById('kt-go'), err = document.getElementById('kt-err');
      function on(b) { return b.getAttribute('aria-pressed') === 'true'; }
      function label() {
        go.disabled = !on(f) && !on(l);
        go.textContent = on(f) && on(l) ? 'Keep me posted' : on(f) ? 'Follow ' + rawName : on(l) ? 'Send me The Neighborhood Edit' : 'Pick one or both';
      }
      toggle(f, label); toggle(l, label);
      go.addEventListener('click', function () {
        var wantF = on(f), wantL = on(l);
        if (!wantF && !wantL) return;
        go.disabled = true; go.textContent = 'One moment'; err.style.display = 'none';
        fetch(KT_BASE + '/checkout/keep-in-touch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ session_id: _sid, follow: wantF, letter: wantL }) })
          .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
          .then(function (x) {
            if (!x.ok || !x.d.ok) throw new Error('no');
            try { if (typeof window.gtag === 'function') window.gtag('event', 'keep_in_touch', { follow: wantF, letter: wantL }); } catch (e) {}
            // Worded to what the server really did (follow: sent | already | waiting | unavailable).
            var t, b, fs = String(x.d.follow || ''), ed = wantL ? ' The Neighborhood Edit comes once a month to ' + mail + '.' : '';
            if (wantF && fs === 'sent') { t = 'Almost there'; b = 'Open the email we just sent to ' + mail + ' and tap Confirm to start following ' + name + '.' + (wantL ? ' The Neighborhood Edit is on its way too.' : ''); }
            else if (wantF && fs === 'already') { t = 'You already follow ' + name; b = 'Their news keeps coming each Thursday.' + ed; }
            else if (wantF && fs === 'waiting') { t = 'Almost there'; b = 'Look for an email from Lokali at ' + mail + ' and tap Confirm to start following ' + name + '.' + ed; }
            else if (wantF) { t = wantL ? 'You are on the list' : 'Following is not open yet'; b = 'You can follow ' + name + ' from their Lokali page once it is live.' + ed; }
            else { t = 'You are on the list'; b = 'The Neighborhood Edit comes once a month to ' + mail + '.'; }
            box.innerHTML = '<div class="kt-ok"><i>' + DONE + '</i><div><b>' + t + '</b><span>' + b + '</span></div></div>';
          })
          .catch(function () { go.disabled = false; label(); err.textContent = 'That did not go through. Try again in a moment.'; err.style.display = 'block'; });
      });
      document.getElementById('kt-save').addEventListener('click', function () {
        try { localStorage.setItem(ORDER_FOLLOW_KEY, JSON.stringify({ vendor_id: vid, name: rawName, at: Date.now() })); } catch (e) {}
        try {
          sessionStorage.setItem('lokali_pending_fav', String(vid));
          sessionStorage.setItem('lokali_signup_intent', 'customer:' + Date.now());
          sessionStorage.setItem('lokali_prompt_source', 'order_confirmed');
        } catch (e) {}
        try { if (typeof window.gtag === 'function') window.gtag('event', 'account_prompt', { source: 'order_confirmed' }); } catch (e) {}
        var L = window.LokaliAuth;
        if (L && typeof L.openSignUp === 'function') L.openSignUp({ intent: 'customer', follow: { name: rawName, first: '' }, source: 'order_confirmed' });
        else window.location.href = '/sign-up';
      });
    }
  }
  function waiting(mount, final) {
    mount.innerHTML = '<div class="oc-card" style="text-align:center;">' + (final ? '' : '<div class="oc-spin"></div>') +
      '<h1 style="font-size:20px;">' + (final ? 'Your payment went through' : 'Confirming your payment') + '</h1>' +
      '<p>' + (final ? 'The order is being recorded. Your receipt will arrive by email within a few minutes; if it does not, write to support@golokali.com with the time of your purchase.' : 'One moment while Stripe confirms it.') + '</p>' +
      '<a class="oc-btn ghost" href="/the-market" style="margin-left:0;">Keep browsing</a></div>';
  }
  // The server never confirmed anything (bad session id, rate limit, outage): say so, never "went through".
  function unsure(mount) {
    mount.innerHTML = '<div class="oc-card" style="text-align:center;"><h1 style="font-size:20px;">We could not confirm your payment yet</h1>' +
      '<p>If your card was charged, your receipt email from Stripe has the details and the vendor has your order. If you are not sure, write to support@golokali.com with the time of your purchase.</p>' +
      '<a class="oc-btn ghost" href="/the-market" style="margin-left:0;">Keep browsing</a></div>';
  }
  function bad(mount) {
    mount.innerHTML = '<div class="oc-card"><h1 style="font-size:20px;">We could not find that order</h1><p>If you just paid, your receipt email has the details. Otherwise head back to the Market.</p><a class="oc-btn" href="/the-market">Go to the Market</a></div>';
  }

  function init() {
    var mount = document.getElementById('lok-order-confirmed');
    // The Webflow page is API-created and empty (no Designer work needed): build
    // the page chrome here. If F later drops a #lok-order-confirmed embed into a
    // designed page, this branch is skipped and only the card renders.
    if (!mount) {
      if (!/^\/order-confirmed(\/|$)/.test(String(window.location.pathname || ''))) return;
      document.title = 'Order confirmed | Lokali';
      document.body.style.cssText += ';margin:0;background:#F2F1F9;font-family:' + FONT + ';';
      var wrap = document.createElement('div');
      wrap.style.cssText = 'min-height:100vh;padding:28px 0 48px;';
      wrap.innerHTML = '<div style="max-width:560px;margin:0 auto 22px;padding:0 16px;"><a href="/" style="font-family:' + FONT + ';font-weight:800;font-size:22px;color:#6002EE;text-decoration:none;letter-spacing:-.01em;">Lokali</a></div>';
      mount = document.createElement('div'); mount.id = 'lok-order-confirmed';
      wrap.appendChild(mount);
      document.body.insertBefore(wrap, document.body.firstChild);
    }
    css();
    var sid = new URLSearchParams(window.location.search).get('session_id') || '';
    if (!/^cs_(test|live)_/.test(sid)) { bad(mount); return; }
    _sid = sid; _helpNow = new URLSearchParams(window.location.search).get('help') === '1';
    try { history.replaceState(null, '', window.location.pathname); } catch (e) {}
    var tries = 0;
    (function poll() {
      if (tries === 0) waiting(mount, false);
      fetch(BASE + '/checkout/summary?session_id=' + encodeURIComponent(sid)).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); })
        .then(function (r) {
          if (r.status === 404) { if (tries < 3) { tries++; setTimeout(poll, 1500); } else bad(mount); return; }
          if (!r.ok) { if (tries < 6) { tries++; setTimeout(poll, 2000); } else unsure(mount); return; }
          var o = r.data;
          if (o.status === 'pending') { if (tries < 10) { tries++; setTimeout(poll, 1500); } else waiting(mount, true); return; }
          if (o.status === 'canceled') { bad(mount); return; }
          render(mount, o);
        }).catch(function () { if (tries < 6) { tries++; setTimeout(poll, 2000); } else unsure(mount); });
    })();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
