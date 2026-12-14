/**
 * Lokali — vendor dashboard "Orders" page (#205 on-site checkout).
 *
 * Load AFTER the sitewide bundle (needs window.LokaliSupabase + window.LokaliAuth).
 * Self-mounting into <div id="lok-orders-page"></div>; no-op if absent.
 *
 * Data: my_orders() (RPC, owner-scoped, pending rows never listed; events folded in).
 * Actions (vendor JWT, Vercel):
 *   POST {BASE}/checkout/fulfil  { orders_id, note }                           -> shopper emailed
 *   POST {BASE}/checkout/refund  { orders_id, amount_cents?, reason, restock } -> Stripe refund on
 *                                                                               the vendor's account
 *   POST {BASE}/order-help/vendor { action: list | reply | sorted }           -> order help (stage 1):
 *                                                                               "Needs your help"
 * Groups: "Waiting on you" (paid, newest first) then "Done" (fulfilled), with
 * refunded / disputed / canceled folded under "Everything else". Money state
 * only ever changes through the Connect webhook or the two routes above.
 */
(function () {
  'use strict';

  var BASE = ((window.LOKALI_BILLING_BASE ? String(window.LOKALI_BILLING_BASE) : 'https://lokali-api.vercel.app/api/lokali')).replace(/\/$/, '');
  // 2026-12 redraw (v6 look): ink #45415A, lines #E7E1F3, lavender #EEE6FD, rose for attention, green only for paid/Done.
  var INK = '#45415A', DUSK = '#6E6A85', GRAY = '#6E6A85', VIOLET = '#6002EE', VIOLET_L = '#EEE6FD', VIOLET_B = '#E7E1F3',
      GREEN = '#17634A', GREEN_L = '#E0F5EB', PINK = '#B0006A', PINK_L = '#FDE6F2',
      SNOW = '#F6F4FA', LINE = '#E7E1F3', FIELD = '#9478DC', ROSE_LINE = '#F6C9E0';
  var FONT = '"Plus Jakarta Sans",-apple-system,sans-serif';

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  // SEC-146 (2026-11-25): only plain https links (label + tracking come from Shippo via the server).
  function httpsUrl(v) { var s = String(v == null ? '' : v).trim(); return /^https:\/\//i.test(s) ? s : ''; }
  function money(c) { var d = (Number(c) || 0) / 100; return '$' + d.toLocaleString('en-US', { minimumFractionDigits: (d % 1) ? 2 : 0, maximumFractionDigits: 2 }); }
  function when(iso) { if (!iso) return ''; var d = new Date(iso); if (isNaN(d)) return ''; return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + ', ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }); }
  function ago(iso) { var ms = Date.now() - new Date(iso).getTime(); var h = Math.floor(ms / 36e5); if (h < 1) return 'just now'; if (h < 24) return h + 'h ago'; var d = Math.floor(h / 24); return d + (d === 1 ? ' day ago' : ' days ago'); }

  function token() { var A = window.LokaliAuth; if (!A || typeof A.token !== 'function') return Promise.reject(new Error('no auth')); return Promise.resolve().then(function () { return A.token(); }); }
  function post(path, body) {
    return token().then(function (jwt) {
      if (!jwt) throw new Error('Not signed in');
      return fetch(BASE + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + jwt }, body: JSON.stringify(body || {}) });
    }).then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { ok: res.ok, status: res.status, data: d || {} }; }); });
  }

  function injectStyles() {
    if ($('lok-orders-css')) return;
    var s = el('style'); s.id = 'lok-orders-css';
    s.textContent =
      '#lok-orders-page{font-family:' + FONT + ';color:' + INK + ';font-size:16px;line-height:1.5;}' +
      '#lok-orders-page *{box-sizing:border-box;}' +
      '#lok-orders-page button,#lok-orders-page input,#lok-orders-page textarea{font-family:' + FONT + ';}' +
      '#lok-orders-page :focus-visible{outline:2px solid ' + VIOLET + ';outline-offset:2px;}' +
      '.op-load{padding:40px 0;text-align:center;color:' + GRAY + ';font-size:14px;}' +
      '.op-spin{width:28px;height:28px;border:3px solid ' + VIOLET_L + ';border-top-color:' + INK + ';border-radius:50%;margin:0 auto 12px;animation:opspin .8s linear infinite;}@keyframes opspin{to{transform:rotate(360deg)}}' +
      // header row: Take a payment, quiet on Orders (the one violet button belongs to the open order)
      '.op-headrow{display:flex;justify-content:flex-end;margin:20px 0 0;}' +
      '#lok-orders-page .lkt-open{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;margin:0;padding:0 20px;border-radius:12px;border:1px solid ' + INK + ';background:#fff;color:' + INK + ';font:600 16px ' + FONT + ';box-shadow:none;}' +
      '@media(max-width:599px){.op-headrow{display:block;}#lok-orders-page .lkt-open{width:100%;}}' +
      '.op-strip{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:28px 0 0;}' +
      '@media(min-width:600px){.op-strip{grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;}}' +
      '.op-tile{background:#fff;border:1px solid ' + LINE + ';border-radius:14px;padding:14px 14px 12px;display:flex;flex-direction:column;gap:2px;}' +
      '.op-tile b{display:block;font-size:30px;font-weight:800;line-height:1.15;letter-spacing:-.5px;}.op-tile b.none{font-size:19px;line-height:1.3;padding:6px 0 5px;letter-spacing:0;}' +
      '.op-tile span{font-size:14px;line-height:1.45;font-weight:600;color:' + GRAY + ';}' +
      '@media(max-width:599px){.op-tile b.none{font-size:16px;}}' +
      // list + open order side by side only from 1280 wide
      '.op-split{margin-top:36px;}' +
      '.op-listcol{max-width:760px;}' +
      '@media(min-width:1280px){.op-split.two{display:grid;grid-template-columns:minmax(0,1fr) 400px;gap:48px;align-items:start;}.op-split.two .op-listcol{max-width:none;}' +
        '.op-panel{position:sticky;top:24px;max-height:calc(100vh - 48px);overflow-y:auto;border-left:1px solid ' + LINE + ';padding:0 4px 24px 40px;min-height:400px;}}' +
      '@media(min-width:1440px){.op-split.two{grid-template-columns:minmax(0,1fr) 452px;}}' +
      '.op-pickhint{font-size:14px;color:' + GRAY + ';text-align:center;padding-top:120px;}' +
      '.op-h{font-size:19px;font-weight:800;line-height:1.3;letter-spacing:-.3px;margin:40px 0 12px;display:flex;align-items:baseline;gap:8px;}' +
      '.op-split .op-listcol>.op-h:first-child,.op-att+.op-h{margin-top:28px;}.op-split .op-listcol>.op-h:first-child{margin-top:0;}' +
      '.op-h small{font-weight:600;color:' + GRAY + ';font-size:14px;letter-spacing:0;}' +
      '.op-list{border-top:1px solid ' + LINE + ';}' +
      '.op-emptyline{font-size:14px;line-height:1.45;color:' + GRAY + ';padding:4px 0 8px;}' +
      // order rows
      '.op-row{display:flex;align-items:center;gap:14px;min-height:72px;padding:12px 0;border-bottom:1px solid ' + LINE + ';text-decoration:none;color:' + INK + ';cursor:pointer;}' +
      '.op-row:hover .op-rname{text-decoration:underline;text-underline-offset:3px;}' +
      '.op-row[aria-current="true"]{background:' + SNOW + ';border-radius:12px;margin:0 -12px;padding-left:12px;padding-right:12px;border-bottom-color:transparent;}' +
      '.op-thumb{width:48px;height:48px;border-radius:12px;flex:none;background:#EDE9F5;object-fit:cover;display:flex;align-items:center;justify-content:center;color:' + INK + ';}.op-thumb.tile{background:' + VIOLET_L + ';}' +
      '.op-rmain{flex:1;min-width:0;}' +
      '.op-rname{display:block;font-weight:600;font-size:16px;line-height:1.35;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}.op-rname span{color:' + GRAY + ';}' +
      '.op-rsub{display:block;font-size:14px;color:' + GRAY + ';line-height:1.45;overflow-wrap:anywhere;}' +
      '.op-ramt{text-align:right;flex:none;white-space:nowrap;min-width:72px;font-weight:700;font-size:16px;}.op-ramt small{display:block;font-size:12px;font-weight:600;color:' + GRAY + ';}' +
      '.op-chev{color:#8A84A3;flex:none;display:flex;}' +
      '.op-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;}' +
      // Needs your help: one rose block at the top
      '.op-att{background:' + PINK_L + ';border-radius:16px;padding:20px 20px 12px;}' +
      '.op-att-lab{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:700;color:' + PINK + ';margin:0 0 12px;}' +
      '.op-att .op-row{background:#fff;border-radius:12px;padding:8px 12px;margin:0 0 8px;border:0;min-height:60px;}' +
      '.op-att .op-row[aria-current="true"]{box-shadow:0 0 0 2px ' + PINK + ';margin:0 0 8px;}' +
      // status tags: small, normal case
      '.op-pill{display:inline-flex;align-items:center;gap:4px;font-size:12px;font-weight:700;line-height:18px;padding:2px 8px;border-radius:6px;background:' + SNOW + ';color:' + INK + ';white-space:nowrap;}' +
      '.op-pill.fulfilled{background:' + GREEN_L + ';color:' + GREEN + ';}' +
      '.op-pill.due.late,.op-pill.disputed{background:' + PINK_L + ';color:' + PINK + ';}' +
      // the open order (detail)
      '.op-card{padding:0;margin:0;}' +
      '.op-back{display:inline-flex;align-items:center;gap:6px;min-height:44px;margin:0 0 12px -6px;padding:0 6px;border:0;background:none;font-size:14px;font-weight:600;color:' + INK + ';cursor:pointer;}' +
      '.op-top{display:flex;gap:16px;align-items:flex-start;}' +
      '.op-card .op-img{display:none;}' +
      '.op-main{flex:1;min-width:0;display:flex;flex-direction:column;}' +
      '.op-name{font-size:19px;font-weight:800;line-height:1.3;letter-spacing:-.3px;}' +
      '.op-sub{order:-1;font-size:14px;line-height:1.45;color:' + GRAY + ';margin:0 0 2px;}.op-sub b{font-weight:400;}' +
      '.op-amt{font-size:24px;font-weight:800;white-space:nowrap;text-align:right;letter-spacing:-.5px;line-height:1.2;}.op-amt div{letter-spacing:0;}' +
      '@media(min-width:600px){.op-amt{font-size:30px;}}' +
      '.op-lbl{font-size:14px;font-weight:700;color:' + INK + ';margin:0 0 6px;}' +
      '.op-who{font-size:16px;color:' + GRAY + ';margin-top:28px;line-height:1.5;overflow-wrap:anywhere;}.op-who b{color:' + INK + ';font-weight:700;}.op-who a{color:' + INK + ';font-weight:600;text-decoration:underline;text-underline-offset:3px;}' +
      '.op-note{font-size:14px;line-height:1.5;padding:12px 0;margin-top:0;border-bottom:1px solid ' + LINE + ';color:' + GRAY + ';overflow-wrap:anywhere;}.op-note b{color:' + INK + ';}' +
      '.op-who+.op-note,.op-help+.op-note,.op-top+.op-note{margin-top:20px;border-top:1px solid ' + LINE + ';}' +
      '.op-note+div[style*="border-top"]{margin-top:0!important;border-top:0!important;}' +
      '.op-acts{display:flex;flex-wrap:wrap;gap:12px;margin-top:20px;align-items:center;}' +
      '.op-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 20px;border-radius:12px;border:1px solid ' + INK + ';background:#fff;color:' + INK + ';font-family:inherit;font-size:16px;font-weight:600;cursor:pointer;text-decoration:none;white-space:nowrap;}' +
      '.op-btn.primary{min-height:52px;padding:0 24px;background:' + VIOLET + ';color:#fff;border-color:' + VIOLET + ';font-weight:700;}.op-btn.primary:hover{background:#5200CC;}' +
      '.op-btn.danger{color:' + PINK + ';border-color:' + PINK + ';}' +
      '.op-btn[disabled]{background:#EDE9F5;color:' + GRAY + ';border-color:#EDE9F5;cursor:default;}' +
      '@media(max-width:599px){.op-card .op-acts .op-btn{width:100%;}}' +
      // while a note or refund form is open, the order's own buttons step aside (one violet at a time)
      '.op-card:has(> [id^="op-form-"] > .op-form) > .op-acts,.op-card:has(> [id^="op-form-"] > .op-form) .op-help > .op-acts{display:none;}' +
      '.op-help:has(> [data-help="form"][data-kind]) > .op-acts{display:none;}' +
      '.op-form{margin-top:20px;}' +
      '.op-form label{display:block;font-size:14px;line-height:1.45;font-weight:700;color:' + INK + ';margin:20px 0 6px;}.op-form label:first-child{margin-top:0;}' +
      '.op-form input,.op-form textarea{width:100%;min-height:48px;font-family:inherit;font-size:16px;line-height:24px;padding:11px 14px;border:1px solid ' + FIELD + ';border-radius:12px;color:' + INK + ';background:#fff;}' +
      '.op-form input::placeholder,.op-form textarea::placeholder{color:#8A84A3;}' +
      '.op-form input:focus,.op-form textarea:focus{outline:none;border:2px solid ' + VIOLET + ';padding:10px 13px;}' +
      '.op-form textarea{min-height:104px;resize:vertical;}' +
      '.op-form .op-check{display:flex;align-items:flex-start;gap:12px;font-size:16px;font-weight:400;line-height:1.45;margin:16px 0 0;min-height:44px;cursor:pointer;}' +
      '.op-form .op-check input{width:22px!important;height:22px;min-height:0;flex:none;margin:1px 0 0;accent-color:' + INK + ';}' +
      '.op-err{font-size:14px;line-height:1.45;font-weight:600;color:' + PINK + ';margin-top:10px;}.op-err:empty{display:none;}' +
      '.op-fold{display:inline-flex;align-items:center;min-height:44px;font-family:inherit;background:none;border:0;color:' + INK + ';font-weight:600;font-size:14px;cursor:pointer;padding:0 4px;margin-left:-4px;text-decoration:underline;text-underline-offset:3px;}' +
      '.op-hist{font-size:12px;color:' + GRAY + ';margin-top:20px;line-height:1.5;}' +
      '.op-hist:empty{display:none;}' +
      // Needs your help inside the open order
      '.op-help{margin-top:24px;padding:20px;border-radius:16px;background:' + PINK_L + ';font-size:16px;line-height:1.5;color:' + INK + ';overflow-wrap:anywhere;}' +
      '.op-help.done{background:#fff;border:1px solid ' + LINE + ';color:' + GRAY + ';font-size:14px;}.op-help b{color:' + INK + ';}' +
      '.op-help-pill{display:inline-flex;align-items:center;gap:8px;font-size:14px;font-weight:700;padding:0;border-radius:0;background:none;color:' + PINK + ';margin:0 0 8px;}' +
      '.op-help.done .op-help-pill{font-size:12px;padding:2px 8px;border-radius:6px;background:' + SNOW + ';color:' + INK + ';}' +
      '.op-help q{display:block;quotes:none;margin:10px 0 0;padding-left:14px;border-left:3px solid ' + ROSE_LINE + ';color:' + INK + ';}.op-help q:before{content:"\\201C";}.op-help q:after{content:"\\201D";}' +
      '.op-help-photo{display:inline-block;margin-top:12px;}.op-help-photo img{display:block;width:88px;height:88px;object-fit:cover;border-radius:12px;}' +
      '.op-help .op-acts .op-btn:not(.primary){background:#fff;}.op-help .op-btn svg{margin-right:0;}' +
      '.op-help .op-acts [data-help="sorted"]{border:0;background:none!important;min-height:44px;padding:0 4px;font-size:14px;text-decoration:underline;text-underline-offset:3px;}' +
      '.op-help .op-form textarea{background:#fff;}.op-help .op-form{background:transparent!important;}' +
      '.op-help-rule{font-size:14px;color:' + GRAY + ';margin-top:12px;}' +
      '@media(max-width:599px){.op-help .op-acts .op-btn:not([data-help="sorted"]){width:100%;}}' +
      // empty state: kind, three steps, one button
      '.op-empty{max-width:720px;padding:8px 0 0;margin-top:28px;}' +
      '.op-empty .op-ill{width:64px;height:64px;border-radius:18px;background:' + VIOLET_L + ';display:flex;align-items:center;justify-content:center;color:' + INK + ';margin-bottom:16px;}' +
      '.op-empty h3{margin:0 0 8px;font-size:19px;font-weight:800;letter-spacing:-.3px;}.op-empty p{margin:0;font-size:16px;color:' + GRAY + ';line-height:1.55;}' +
      '.op-empty ol{margin:16px 0 20px;padding:0;list-style:none;counter-reset:ops;border-top:1px solid ' + LINE + ';font-size:16px;color:' + INK + ';}' +
      '.op-empty ol li{counter-increment:ops;display:flex;gap:12px;align-items:center;min-height:52px;padding:8px 0;border-bottom:1px solid ' + LINE + ';}' +
      '.op-empty ol li:before{content:counter(ops);width:28px;height:28px;border-radius:50%;border:1.5px solid ' + INK + ';display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:700;flex:none;}' +
      '.op-empty ol a{color:' + INK + '!important;font-weight:700;text-decoration:underline;text-underline-offset:3px;}' +
      '@media(max-width:599px){.op-empty .op-btn{width:100%;}}';
    document.head.appendChild(s);
  }

  function showLoading(mount, text) { mount.innerHTML = ''; var c = el('div', 'op-load'); c.appendChild(el('div', 'op-spin')); c.appendChild(el('div', null, text)); mount.appendChild(c); }
  function showError(mount, text) { mount.innerHTML = ''; var c = el('div', 'op-load', text); var b = el('button', 'op-btn', 'Try again'); b.style.marginTop = '12px'; b.addEventListener('click', function () { load(mount, 0); }); c.appendChild(document.createElement('br')); c.appendChild(b); mount.appendChild(c); }

  // "+16175553082" / "6175553082" -> "(617) 555-3082"; anything else is shown as typed.
  function phoneText(p) {
    var d = String(p || '').replace(/\D/g, '');
    if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
    return d.length === 10 ? '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6) : String(p || '');
  }
  function fulfilLabel(o) { return o.fulfilment === 'in_person' ? 'In person' : o.fulfilment === 'deposit' ? (o.deposit && o.deposit.kind === 'balance' ? 'Rest of payment' : o.deposit && o.deposit.kind === 'full' ? 'Service' : 'Deposit') : o.fulfilment === 'event' ? 'Tickets' : o.fulfilment === 'pickup' ? 'Pickup' : o.fulfilment === 'delivery' ? 'Local delivery' : 'Shipping'; }
  function statusLabel(o) {
    return { paid: 'Paid, waiting on you', fulfilled: 'Done', refunded: 'Refunded', partially_refunded: 'Partly refunded', disputed: 'Disputed', canceled: 'Canceled' }[o.status] || esc(String(o.status || ''));
  }
  // "You promised: by Dec 5" on a paid order, from the vendor's own "ready
  // within N days" (Payments page). Uses today's setting.
  var _promise = { pickup: null, ship: null };
  function duePill(o) {
    if (o.fulfilment === 'event' || o.fulfilment === 'deposit' || o.fulfilment === 'in_person' || (o.status !== 'paid' && o.status !== 'partially_refunded')) return '';
    var n = Number(o.fulfilment === 'shipping' ? _promise.ship : _promise.pickup);
    var start = new Date(o.paid_at || o.created_at);
    if (!(n >= 1) || isNaN(start)) return '';
    var due = new Date(start.getTime() + n * 864e5);
    var late = Date.now() > due.getTime() + 864e5;
    return '<span class="op-pill due' + (late ? ' late' : '') + '">You promised: by ' + due.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) + '</span>';
  }
  function loadPromise(c, orders) {
    try {
      var id = orders && orders[0] && orders[0].vendors_id;
      if (id == null) return Promise.resolve();
      return c.from('vendors').select('checkout_pickup_days, checkout_ship_days').eq('id', id).maybeSingle().then(function (q) {
        if (q && !q.error && q.data) _promise = { pickup: q.data.checkout_pickup_days, ship: q.data.checkout_ship_days };
      }).catch(function () {});
    } catch (e) { return Promise.resolve(); }
  }
  function addr(a) { if (!a) return ''; return [a.name, a.line1, a.line2, [a.city, a.state].filter(Boolean).join(', '), a.postal_code].filter(function (p) { return p && String(p).trim(); }).map(esc).join('<br>'); }

  // Selling 2026-12: a bag order lists every piece with the choices to pack.
  function packList(o) {
    if (!o.items || !o.items.length) return '';
    return '<div class="op-note"><b>To pack (' + esc(o.item_count || o.items.length) + ' piece' + (Number(o.item_count) === 1 ? '' : 's') + ', one package):</b><br>' +
      o.items.map(function (it) {
        var picks = (it.picks || []).map(function (p) { return p && p.label; }).filter(Boolean).join(', ');
        return esc(it.product_name) + (picks ? ' (' + esc(picks) + ')' : '') + ' x ' + esc(it.quantity);
      }).join('<br>') + '</div>';
  }
  // Discount codes and sales: what the vendor gave on this order (already taken off the total).
  function discountLine(o) {
    if (!(Number(o.discount_cents) > 0)) return '';
    return '<div class="op-note"><b>' + esc(o.discount_label || 'Discount') + '</b> · ' + money(o.discount_cents) + ' off, already taken off the total</div>';
  }
  function loadItems(c, rows) {
    var ids = rows.filter(function (o) { return o.item_count; }).map(function (o) { return o.id; });
    if (!ids.length || typeof c.from !== 'function') return Promise.resolve();
    return c.from('order_items').select('id, orders_id, product_name, picks, quantity, line_cents').in('orders_id', ids).order('id').then(function (r) {
      var m = {};
      ((r && !r.error && r.data) || []).forEach(function (it) { (m[it.orders_id] = m[it.orders_id] || []).push(it); });
      rows.forEach(function (o) { if (m[o.id]) o.items = m[o.id]; });
    }).catch(function () {});
  }

  // "Bought through Lokali" reviews (F 2026-12-04): the one review request the
  // shopper gets (lokali-api review-nudges, a few days after pickup, delivery or
  // shipping; a week after payment if never marked done). Said plainly so the
  // vendor knows it is coming and why it matters.
  function reviewLine(o) {
    if (o.fulfilment === 'event' || ['paid', 'fulfilled', 'partially_refunded'].indexOf(o.status) < 0) return '';
    if (helpOpen(o)) return ''; // one thing at a time: the shopper's problem comes first
    var first = String(o.shopper_name || '').trim().split(/\s+/)[0] || 'the shopper';
    return '<div class="op-note">Lokali will ask ' + esc(first) + ' for a review a few days after they have their order. Reviews from orders show <b>Verified buyer</b> on your storefront.</div>';
  }

  // ── Order help (stage 1): "Needs your help" ────────────────────────────────
  // The shopper's own words first, then one main button. A refund uses the
  // refund box vendors already have. "Needs your help", never "complaint".
  // Icons: Lucide (life-buoy, reply, circle-check), copied as they ship.
  var HI_BUOY = '<circle cx="12" cy="12" r="10"/><path d="m4.93 4.93 4.24 4.24"/><path d="m14.83 9.17 4.24-4.24"/><path d="m14.83 14.83 4.24 4.24"/><path d="m9.17 14.83-4.24 4.24"/><circle cx="12" cy="12" r="4"/>';
  var HI_REPLY = '<path d="M20 18v-2a4 4 0 0 0-4-4H4"/><path d="m9 17-5-5 5-5"/>';
  var HI_DONE = '<circle cx="12" cy="12" r="10"/><path d="m16 9-5.5 5.5L8 12"/>';
  function hIco(d, n) { return '<svg width="' + (n || 16) + '" height="' + (n || 16) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;">' + d + '</svg>'; }
  function hDay(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  function helpOpen(o) { return !!(o && o.help && o.help.status === 'open'); }
  function helpBlock(o) {
    var h = o.help; if (!h) return '';
    var first = String(o.shopper_name || '').trim().split(/\s+/)[0] || 'the shopper';
    var photo = httpsUrl(h.photo_url);
    if (h.status !== 'open') {
      var how = h.sorted_how === 'refund' ? 'You refunded ' + money(o.refunded_cents) + ' on ' + hDay(h.sorted_at) + '.' : 'You marked it sorted on ' + hDay(h.sorted_at) + '.';
      return '<div class="op-help done"><span class="op-help-pill">' + hIco(HI_DONE, 14) + (h.sorted_how === 'refund' ? 'Refunded ' : 'Sorted ') + esc(hDay(h.sorted_at)) + '</span><br>' +
        '<b>What happened</b><br>' + esc(first) + ' wrote on ' + esc(hDay(h.created_at)) + ': ' + esc(h.reason_label) + '. ' + esc(how) +
        (h.sorted_note || h.vendor_reply ? '<br>Your note: ' + esc(h.sorted_note || h.vendor_reply) : '') +
        '<div class="op-help-rule">' + esc(first) + ' sees this on their order.</div></div>';
    }
    return '<div class="op-help"><span class="op-help-pill">' + hIco(HI_BUOY, 14) + (h.lokali_asked_at ? 'Lokali has been asked to help' : 'Needs your help') + '</span><br>' +
      '<b>' + esc(h.reason_label) + '</b>' + (h.item_name ? ' · ' + esc(h.item_name) : '') + ' · sent ' + esc(hDay(h.created_at)) +
      '<q>' + esc(h.message) + '</q>' +
      (photo ? '<a class="op-help-photo" href="' + esc(photo) + '" target="_blank" rel="noopener" aria-label="Open the photo ' + esc(first) + ' sent"><img src="' + esc(photo) + '" alt="Photo from ' + esc(first) + '"></a>' : '') +
      (h.vendor_reply ? '<div style="margin-top:8px;"><b>You answered ' + esc(hDay(h.vendor_replied_at)) + '</b><br>' + esc(h.vendor_reply) + '</div>' : '') +
      (h.lokali_asked_at ? '<div style="margin-top:8px;">' + esc(first) + ' had no answer and asked Lokali for help on ' + esc(hDay(h.lokali_asked_at)) + '. Answer, refund or mark it sorted here.</div>' : '') +
      '<div class="op-acts">' +
        '<button type="button" class="op-btn primary" data-help="reply">' + hIco(HI_REPLY) + 'Reply to ' + esc(first) + '</button>' +
        '<button type="button" class="op-btn" data-help="refund">Refund ' + esc(first) + '</button>' +
        '<button type="button" class="op-btn" data-help="sorted">Mark as sorted</button>' +
      '</div><div data-help="form"></div>' +
      (h.return_rule ? '<div class="op-help-rule">Your return rule: ' + esc(h.return_rule) + '</div>' : '') + '</div>';
  }
  function bindHelp(o, c, refundable) {
    var h = o.help, box = c.querySelector('.op-help');
    if (!h || !box || h.status !== 'open') return;
    var first = String(o.shopper_name || '').trim().split(/\s+/)[0] || 'the shopper';
    var host = box.querySelector('[data-help="form"]');
    function note(kind) {
      if (host.getAttribute('data-kind') === kind) { host.innerHTML = ''; host.removeAttribute('data-kind'); return; }
      host.setAttribute('data-kind', kind);
      var reply = kind === 'reply';
      host.innerHTML = '<div class="op-form" style="background:#fff;"><label for="op-hn-' + o.id + '">' + (reply ? 'Your answer to ' + esc(first) : 'Note for ' + esc(first) + ' (optional): how you fixed it') + '</label>' +
        '<textarea id="op-hn-' + o.id + '" maxlength="1000" placeholder="' + (reply ? 'So sorry about that. Here is what I can do' : 'A new one ships Monday') + '"></textarea>' +
        '<div class="op-acts"><button type="button" class="op-btn primary" data-go>' + (reply ? 'Send to ' + esc(first) : 'Mark as sorted') + '</button><button type="button" class="op-btn" data-x>Cancel</button></div>' +
        '<div class="op-err" role="alert"></div><div class="op-hist">' + esc(first) + ' sees this on their order and gets it by email.</div></div>';
      var ta = host.querySelector('textarea'), go = host.querySelector('[data-go]'), err = host.querySelector('.op-err');
      host.querySelector('[data-x]').addEventListener('click', function () { host.innerHTML = ''; host.removeAttribute('data-kind'); });
      try { ta.focus(); } catch (e) {}
      go.addEventListener('click', function () {
        var text = ta.value.trim();
        if (reply && text.length < 2) { err.textContent = 'Write your answer first.'; return; }
        var label = go.textContent; go.disabled = true; go.textContent = 'Sending';
        post('/order-help/vendor', { action: kind, id: h.id, note: text }).then(function (r) {
          if (r.ok && r.data.request) { o.help = r.data.request; render($('lok-orders-page'), _orders); return; }
          go.disabled = false; go.textContent = label;
          err.textContent = r.data.error === 'already_sorted' ? 'This one is already sorted. Reload the page.' : 'Could not save. Try again.';
        }).catch(function () { go.disabled = false; go.textContent = label; err.textContent = 'Could not save. Try again.'; });
      });
    }
    box.querySelector('[data-help="reply"]').addEventListener('click', function () { note('reply'); });
    box.querySelector('[data-help="sorted"]').addEventListener('click', function () { note('sorted'); });
    var rf = box.querySelector('[data-help="refund"]');
    if (!(refundable > 0) || ['paid', 'fulfilled', 'partially_refunded'].indexOf(o.status) < 0) { rf.style.display = 'none'; return; }
    rf.addEventListener('click', function () {
      host.innerHTML = ''; host.removeAttribute('data-kind');
      var fh = c.querySelector('#op-form-' + o.id); if (fh) fh.innerHTML = '';
      openRefund(o, c, refundable);
      // the problem was about one piece of a bag order: start from that piece's price
      var it = h.order_items_id && (o.items || []).filter(function (x) { return x.id === h.order_items_id; })[0];
      var amt = c.querySelector('#op-ra-' + o.id);
      if (it && amt && Number(it.line_cents) > 0 && Number(it.line_cents) < refundable) amt.value = (Number(it.line_cents) / 100).toFixed(2);
      if (amt && amt.scrollIntoView) { try { amt.scrollIntoView({ block: 'center' }); amt.focus(); } catch (e) {} }
    });
  }

  function card(o) {
    var c = el('div', 'op-card'); c.id = 'op-' + o.id;
    var refunded = o.refunded_cents > 0 ? '<div style="color:' + GRAY + ';font-weight:600;font-size:12px;line-height:1.45;">' + money(o.refunded_cents) + ' refunded</div>' : '';
    var contact = [];
    if (o.shopper_email) contact.push('<a href="mailto:' + esc(o.shopper_email) + '?subject=' + encodeURIComponent('Your Lokali order ' + o.id + ': ' + o.product_name) + '">' + esc(o.shopper_email) + '</a>');
    if (o.shopper_phone) contact.push('<a href="tel:' + esc(o.shopper_phone) + '">' + esc(phoneText(o.shopper_phone)) + '</a>');
    c.innerHTML =
      '<div class="op-top">' +
        (o.product_image_url ? '<img class="op-img" src="' + esc(o.product_image_url) + '" alt="">' : '<div class="op-img"></div>') +
        '<div class="op-main"><div class="op-name">' + esc(o.product_name) + (o.quantity > 1 ? ' <span style="color:' + GRAY + ';font-weight:600;">x ' + Number(o.quantity) + '</span>' : '') + '</div>' +
        '<div class="op-sub"><b>' + fulfilLabel(o) + '</b> · ' + when(o.paid_at || o.created_at) + (o.status === 'paid' ? ' · ' + ago(o.paid_at || o.created_at) : '') + '</div>' +
        '<div class="op-tags"><span class="op-pill ' + esc(o.status) + '">' + statusLabel(o) + '</span>' + duePill(o) + '</div></div>' +
        '<div class="op-amt">' + money(o.total_cents) + refunded + '</div>' +
      '</div>' +
      helpBlock(o) + // 2026-12: the shopper's problem comes first, above their details
      '<div class="op-who"><div class="op-lbl">Shopper</div><b>' + esc(o.shopper_name || 'Shopper') + '</b>' + (o.fulfilment === 'event' && o.guest_name ? ' · on the guest list as ' + esc(o.guest_name) : '') + (contact.length ? ' · ' + contact.join(' · ') : '') +
        (o.fulfilment === 'shipping' && o.shipping_address ? '<br>' + addr(o.shipping_address) : '') + '</div>' +
      packList(o) +
      discountLine(o) +
      depositBlock(o) +
      labelBlock(o) +
      (o.shopper_note ? '<div class="op-note">Their note: ' + esc(o.shopper_note) + '</div>' : '') +
      (o.vendor_note ? '<div class="op-note">Your note: ' + esc(o.vendor_note) + '</div>' : '') +
      reviewLine(o) +
      (o.status === 'disputed' ? '<div class="op-note" style="background:' + PINK_L + ';color:' + PINK + ';border:0;border-radius:14px;padding:14px 16px;margin-top:20px;">The shopper\'s bank opened a dispute. Answer it with your evidence in your Stripe dashboard (Payments, Open Stripe dashboard). The amount is held until it is decided.</div>' : '') +
      '<div class="op-acts" id="op-acts-' + o.id + '"></div><div id="op-form-' + o.id + '"></div>' +
      '<div class="op-hist">' + (o.events || []).map(function (e) { return esc(String(e.kind || '').replace('_', ' ')) + ' ' + when(e.at); }).join(' · ') + '</div>';
    var retry = c.querySelector('#op-lretry-' + o.id);
    if (retry) retry.addEventListener('click', function () {
      retry.disabled = true; retry.textContent = 'Trying';
      post('/shipping/labels', { action: 'retry', orders_id: o.id }).then(function (r) {
        if (r.ok && r.data.label) { o.label = r.data.label; replaceCard(o.id, o); return; }
        retry.disabled = false; retry.textContent = 'Try again';
      }).catch(function () { retry.disabled = false; retry.textContent = 'Try again'; });
    });
    var acts = c.querySelector('#op-acts-' + o.id);
    var refundable = (o.total_cents || 0) - (o.refunded_cents || 0);
    bindHelp(o, c, refundable);
    if (o.fulfilment === 'event' && ['paid', 'fulfilled', 'partially_refunded'].indexOf(o.status) >= 0) {
      // #261 tickets have nothing to hand over: the door list is on the Events page.
      var g = el('a', 'op-btn primary', 'Open the guest list'); g.href = '/vendor-dashboard/events';
      acts.appendChild(g);
    } else if (o.status === 'paid' || o.status === 'partially_refunded') {
      // 2026-12: with an open "Needs your help", Reply is the one violet button; Mark ... steps back to quiet.
      var f = el('button', helpOpen(o) ? 'op-btn' : 'op-btn primary', o.fulfilment === 'deposit' ? 'Mark finished' : o.fulfilment === 'in_person' ? 'Mark handed over' : o.fulfilment === 'shipping' ? 'Mark shipped' : o.fulfilment === 'delivery' ? 'Mark delivered' : 'Mark picked up');
      f.addEventListener('click', function () { openFulfil(o, c); });
      acts.appendChild(f);
    }
    // with an open "Needs your help" the refund button lives in that card ("Refund Maya")
    if (!helpOpen(o) && refundable > 0 && ['paid', 'fulfilled', 'partially_refunded'].indexOf(o.status) >= 0) {
      var r = el('button', 'op-btn danger', 'Refund');
      r.addEventListener('click', function () { openRefund(o, c, refundable); });
      acts.appendChild(r);
    }
    return c;
  }

  // #231 deposits: what was agreed, what the vendor collects directly, the date.
  function depositBlock(o) {
    var r = o.deposit;
    if (o.fulfilment !== 'deposit' || !r) return '';
    var later = (Number(r.agreed_cents) || 0) - (Number(r.amount_cents) || 0);
    var d = r.service_date ? new Date(r.service_date + 'T12:00:00') : null;
    var boxCss = 'margin:20px 0 0;padding:14px 16px;border-radius:14px;border:1px solid #E7E1F3;background:#fff;color:#45415A;font-size:14px;line-height:1.5;';
    var when = d && !isNaN(d) ? ' · ' + d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : '';
    // 2026-12 the rest of a job: agreed_cents is the whole total, amount_cents what was paid now.
    if (r.kind === 'balance') return '<div style="' + boxCss + '"><b>' + esc(r.covers || '') + '</b>' + when +
      '<br>Deposit ' + money(later) + ' + this payment ' + money(r.amount_cents) + ' · <b>Paid in full ' + money(r.agreed_cents) + '</b></div>';
    if (r.kind === 'full') return '<div style="' + boxCss + '"><b>' + esc(r.covers || '') + '</b><br>Whole price, paid in full</div>';
    if (later > 0 && r.rest) return '<div style="' + boxCss + '"><b>' + esc(r.covers || '') + '</b>' + when +
      '<br>Agreed price ' + money(r.agreed_cents) + ' · <b>the rest (' + money(r.rest.amount_cents) + ') is paid too</b></div>';
    if (later > 0 && r.kinds) return '<div style="' + boxCss + '"><b>' + esc(r.covers || '') + '</b>' + when +
      '<br>Agreed price ' + money(r.agreed_cents) + ' · <b>' + money(later) + ' left to pay</b> · <a href="/vendor-dashboard/leads" style="color:#45415A;font-weight:700;text-decoration:underline;text-underline-offset:3px;">Ask for the rest in Leads</a></div>';
    return '<div style="' + boxCss + '">' +
      '<b>' + esc(r.covers || '') + '</b>' + (d && !isNaN(d) ? ' · ' + d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : '') +
      '<br>Agreed price ' + money(r.agreed_cents) + (later > 0 ? ' · <b>' + money(later) + ' to collect yourself</b>' : ' · paid in full') + '</div>';
  }

  // #262 live shipping: the label Lokali bought for this order (Print label +
  // tracking), "being made" right after payment, or "Try again" after a failure.
  function labelBlock(o) {
    var l = o.label;
    if (!l || o.fulfilment !== 'shipping') return '';
    var box = 'margin:20px 0 0;padding:14px 0;border-top:1px solid #E7E1F3;border-bottom:1px solid #E7E1F3;font-size:14px;line-height:1.5;color:#45415A;';
    var labelUrl = httpsUrl(l.label_url), trackUrl = httpsUrl(l.tracking_url);
    if (l.status === 'bought' && labelUrl) {
      return '<div style="' + box + '"><b>Shipping label paid</b>' + (l.service ? ' · ' + esc(l.service) : '') +
        (l.tracking_number ? '<br>Tracking: ' + (trackUrl ? '<a href="' + esc(trackUrl) + '" target="_blank" rel="noopener" style="color:' + INK + ';font-weight:600;">' + esc(l.tracking_number) + '</a>' : esc(l.tracking_number)) : '') +
        '<div style="margin-top:12px;"><a class="op-btn" href="' + esc(labelUrl) + '" target="_blank" rel="noopener">Print label</a></div></div>';
    }
    if (l.status === 'failed') return '<div style="' + box + 'background:' + PINK_L + ';color:' + PINK + ';border:0;border-radius:14px;padding:14px 16px;">The shipping label could not be made yet. Lokali has been told. <div style="margin-top:12px;"><button type="button" class="op-btn" id="op-lretry-' + o.id + '">Try again</button></div></div>';
    if (l.status === 'void_requested' || l.status === 'voided') return '<div style="' + box + '">The unused label was canceled and its postage refunded.</div>';
    if (o.status === 'paid') return '<div style="' + box + '">Your shipping label is being made. It arrives by email in a minute or two.</div>';
    return '';
  }

  function openFulfil(o, c) {
    var host = c.querySelector('#op-form-' + o.id); if (!host) return;
    if (host.firstChild) { host.innerHTML = ''; return; }
    host.innerHTML = '<div class="op-form"><label for="op-fn-' + o.id + '">Note for the shopper (optional)</label>' +
      '<textarea id="op-fn-' + o.id + '" maxlength="500" placeholder="' + (o.fulfilment === 'deposit' ? 'A thank-you note (we also ask them for a review)' : o.fulfilment === 'shipping' ? 'Tracking number or carrier' : o.fulfilment === 'delivery' ? 'When it will arrive' : 'When and where to pick up') + '"></textarea>' +
      '<div class="op-acts"><button type="button" class="op-btn primary" id="op-fgo-' + o.id + '">Confirm and email them</button><button type="button" class="op-btn" id="op-fx-' + o.id + '">Cancel</button></div><div class="op-err" id="op-ferr-' + o.id + '"></div></div>';
    host.querySelector('#op-fx-' + o.id).addEventListener('click', function () { host.innerHTML = ''; });
    var go = host.querySelector('#op-fgo-' + o.id);
    go.addEventListener('click', function () {
      go.disabled = true; go.textContent = 'Saving';
      post('/checkout/fulfil', { orders_id: o.id, note: host.querySelector('#op-fn-' + o.id).value }).then(function (r) {
        if (!r.ok) { host.querySelector('#op-ferr-' + o.id).textContent = r.data.error === 'not_fulfillable' ? (r.data.status === 'partially_refunded' ? 'This order was partly refunded, so it can\u2019t be marked done.' : r.data.status === 'refunded' ? 'This order was refunded, so it can\u2019t be marked done.' : 'This order can\u2019t be marked done any more.') : 'Could not save. Try again.'; go.disabled = false; go.textContent = 'Confirm and email them'; return; }
        replaceCard(o.id, r.data.order);
      }).catch(function () { host.querySelector('#op-ferr-' + o.id).textContent = 'Could not save. Try again.'; go.disabled = false; go.textContent = 'Confirm and email them'; });
    });
  }

  function openRefund(o, c, refundable) {
    var host = c.querySelector('#op-form-' + o.id); if (!host) return;
    if (host.firstChild) { host.innerHTML = ''; return; }
    host.innerHTML = '<div class="op-form"><label for="op-ra-' + o.id + '">Amount to refund (up to ' + money(refundable) + ')</label>' +
      '<input id="op-ra-' + o.id + '" type="number" inputmode="decimal" min="0.01" max="' + (refundable / 100).toFixed(2) + '" step="0.01" value="' + (refundable / 100).toFixed(2) + '">' +
      '<label for="op-rr-' + o.id + '">Reason (the shopper sees it)</label><input id="op-rr-' + o.id + '" maxlength="200" placeholder="Out of stock, damaged, changed their mind">' +
      '<label class="op-check"><input type="checkbox" id="op-rs-' + o.id + '" checked style="width:auto;"> Put the item back in stock on a full refund</label>' +
      '<div class="op-acts"><button type="button" class="op-btn danger" id="op-rgo-' + o.id + '">Refund now</button><button type="button" class="op-btn" id="op-rx-' + o.id + '">Cancel</button></div>' +
      '<div class="op-err" id="op-rerr-' + o.id + '"></div>' +
      '<div class="op-hist">Comes out of your Stripe balance. Lokali\'s fee is returned to you; Stripe keeps its card fee. The shopper sees it in 5 to 10 business days.</div></div>';
    host.querySelector('#op-rx-' + o.id).addEventListener('click', function () { host.innerHTML = ''; });
    var go = host.querySelector('#op-rgo-' + o.id);
    go.addEventListener('click', function () {
      var cents = Math.round(parseFloat(host.querySelector('#op-ra-' + o.id).value || '0') * 100);
      if (!(cents > 0)) { host.querySelector('#op-rerr-' + o.id).textContent = 'Enter an amount.'; return; }
      if (cents > refundable) cents = refundable;
      if (!window.confirm('Refund ' + money(cents) + ' to ' + (o.shopper_name || 'the shopper') + '? This cannot be undone.')) return;
      go.disabled = true; go.textContent = 'Refunding';
      post('/checkout/refund', { orders_id: o.id, amount_cents: cents, reason: host.querySelector('#op-rr-' + o.id).value, restock: host.querySelector('#op-rs-' + o.id).checked }).then(function (r) {
        if (!r.ok) { host.querySelector('#op-rerr-' + o.id).textContent = r.data.detail || 'Stripe refused the refund. Check your Stripe balance and try again.'; go.disabled = false; go.textContent = 'Refund now'; return; }
        if (helpOpen(o)) { load($('lok-orders-page'), 0); return; } // the refund also answered the shopper's problem
        if (r.data.order) replaceCard(o.id, r.data.order); else load($('lok-orders-page'), 0);
      }).catch(function () { host.querySelector('#op-rerr-' + o.id).textContent = 'Could not reach Stripe. Try again.'; go.disabled = false; go.textContent = 'Refund now'; });
    });
  }

  var _orders = [];
  function replaceCard(id, fresh) {
    if (!fresh) { load($('lok-orders-page'), 0); return; }
    for (var i = 0; i < _orders.length; i++) if (_orders[i].id === id) { fresh.events = fresh.events || _orders[i].events; fresh.label = fresh.label || _orders[i].label; fresh.help = fresh.help || _orders[i].help; fresh.items = fresh.items || _orders[i].items; fresh.deposit = fresh.deposit || _orders[i].deposit; _orders[i] = fresh; }
    render($('lok-orders-page'), _orders);
  }

  // ── 2026-12 redraw: a calm list; opening one order shows everything ─────────
  // From 1280px wide the list and the open order sit side by side (the help order
  // opens by itself, else the first waiting one). Below that, an order opens on its
  // own screen with "‹ Orders" and #order-<id> in the address, so the phone's back
  // gesture returns to the list. Display only: every action lives in card(o) as before.
  var _sel = null, _open = null, _active = {}, _listY = 0, _mq = null, _pushed = false;
  function wide() { try { return window.matchMedia('(min-width: 1280px)').matches; } catch (e) { return false; } }
  function byId(id) { for (var i = 0; i < _orders.length; i++) if (String(_orders[i].id) === String(id)) return _orders[i]; return null; }
  function hashId() { var m = /^#order-(\d+)$/.exec(String(window.location.hash || '')); return m ? m[1] : null; }
  function shortName(n) { var p = String(n || '').trim().split(/\s+/).filter(Boolean); if (!p.length) return 'Shopper'; return p[0] + (p.length > 1 ? ' ' + p[p.length - 1].charAt(0).toUpperCase() + '.' : ''); }
  var I_TICKET = '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/>';
  var I_CHEV = '<path d="m9 18 6-6-6-6"/>', I_BACK = '<path d="m15 18-6-6 6-6"/>', I_BAG = '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>';
  function row(o, inHelp) {
    var a = el('a', 'op-row'); a.href = '#order-' + o.id; a.setAttribute('data-oid', o.id);
    var thumb = o.product_image_url ? '<img class="op-thumb" src="' + esc(o.product_image_url) + '" alt="">'
      : (o.fulfilment === 'event' ? '<span class="op-thumb tile">' + hIco(I_TICKET, 20) + '</span>' : '<span class="op-thumb"></span>');
    var h = o.help, line;
    if (inHelp && h) line = esc(shortName(o.shopper_name)) + ' · ' + esc(h.reason_label || '') + ' · sent ' + esc(hDay(h.created_at));
    else line = esc(shortName(o.shopper_name)) + ' · ' + fulfilLabel(o) + ' · ' + when(o.paid_at || o.created_at) + (o.status === 'paid' ? ' · ' + ago(o.paid_at || o.created_at) : '');
    a.innerHTML = thumb +
      '<span class="op-rmain"><span class="op-rname">' + esc(o.product_name) + (o.quantity > 1 ? ' <span>x ' + Number(o.quantity) + '</span>' : '') + '</span>' +
        '<span class="op-rsub">' + line + '</span>' +
        (inHelp ? '' : '<span class="op-tags"><span class="op-pill ' + esc(o.status) + '">' + statusLabel(o) + '</span>' + duePill(o) + '</span>') +
      '</span>' +
      (inHelp ? '<span class="op-chev">' + hIco(I_CHEV, 18) + '</span>'
        : '<span class="op-ramt">' + money(o.total_cents) + (o.refunded_cents > 0 ? '<small>' + money(o.refunded_cents) + ' refunded</small>' : '') + '</span>');
    if (String(_sel) === String(o.id) && wide()) a.setAttribute('aria-current', 'true');
    a.addEventListener('click', function (ev) { ev.preventDefault(); openOrder(o.id); });
    return a;
  }
  function openOrder(id) {
    var mount = $('lok-orders-page'); if (!mount) return;
    if (wide()) { _sel = id; render(mount, _orders); return; }
    _listY = window.pageYOffset || 0;
    _open = id;
    try { if (hashId() !== String(id)) { history.pushState({ lokOrder: id }, '', '#order-' + id); _pushed = true; } } catch (e) {}
    render(mount, _orders);
    try { var top = mount.getBoundingClientRect().top + (window.pageYOffset || 0) - 80; if ((window.pageYOffset || 0) > top) window.scrollTo(0, Math.max(0, top)); } catch (e) {}
  }
  function closeOrder() {
    if (hashId() && _pushed) { _pushed = false; try { history.back(); return; } catch (e) {} }
    // opened from a link straight to #order-<id>: drop the hash without leaving the page
    try { if (hashId()) history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) {}
    _open = null; render($('lok-orders-page'), _orders);
    try { window.scrollTo(0, _listY); } catch (e) {}
  }
  function onPop() {
    var mount = $('lok-orders-page'); if (!mount || !_orders.length) return;
    var id = hashId();
    if (id && byId(id)) { if (wide()) _sel = id; else _open = id; render(mount, _orders); return; }
    _pushed = false;
    if (_open != null) { _open = null; render(mount, _orders); try { window.scrollTo(0, _listY); } catch (e) {} }
  }

  function render(mount, orders) {
    _orders = orders;
    mount.innerHTML = '';
    if (!_mq) {
      try {
        _mq = window.matchMedia('(min-width: 1280px)');
        var onMq = function () { var m = $('lok-orders-page'); if (!m || !_orders.length) return; if (wide() && _open != null) { _sel = _open; _open = null; } render(m, _orders); };
        if (_mq.addEventListener) _mq.addEventListener('change', onMq); else if (_mq.addListener) _mq.addListener(onMq);
        window.addEventListener('popstate', onPop);
      } catch (e) {}
      var hid = hashId(); if (hid) { if (wide()) _sel = hid; else _open = hid; }
    }
    // Below 1280: one order on its own screen.
    if (_open != null && !wide()) {
      var oo = byId(_open);
      if (oo) {
        var back = el('button', 'op-back'); back.type = 'button'; back.innerHTML = hIco(I_BACK, 18) + 'Orders';
        back.addEventListener('click', closeOrder);
        mount.appendChild(back); mount.appendChild(card(oo));
        return;
      }
      _open = null;
    }
    // Take a payment (in person): only when lokali-take-payment.js is on the page. Quiet here (the violet one is on Payments).
    if (window.LokaliTake && typeof window.LokaliTake.button === 'function') {
      var hr = el('div', 'op-headrow'); hr.appendChild(window.LokaliTake.button('Take a payment', { quiet: true })); mount.appendChild(hr);
      // ?take=1 (the pink button on the dashboard home, the menu row, a home-screen shortcut;
      // F 2026-12-10 "no digging to take a payment"): open the payment screen at once, once per
      // page load, and drop the marker from the address so a refresh shows plain Orders.
      if (!window.__lokTakeOpened && /[?&]take=1(&|$)/.test(window.location.search || '')) {
        window.__lokTakeOpened = true;
        try { history.replaceState(null, '', window.location.pathname + window.location.hash); } catch (e) {}
        setTimeout(function () { try { window.LokaliTake.open(); } catch (e) {} }, 60);
      }
    }
    if (!orders.length) {
      var e = el('div', 'op-empty');
      e.innerHTML = '<div class="op-ill">' + hIco(I_BAG, 28) + '</div><h3>No orders yet</h3><p>Once shoppers can pay by card on your product pages, every paid order lands here with the shopper\'s details and a button to mark it done.</p>' +
        '<ol><li><span>Open <a href="/vendor-dashboard/payments" style="color:' + VIOLET + ';font-weight:600;">Payments</a> and connect your bank with Stripe.</span></li>' +
        '<li>Give your products a price and, if you ship, a shipping price.</li><li>Turn on Show Add to bag on my products.</li></ol>' +
        '<a class="op-btn primary" href="/vendor-dashboard/payments">Set up card payments</a>';
      mount.appendChild(e); return;
    }
    var now = new Date(), mk = now.getFullYear() + '-' + (now.getMonth() + 1);
    // #261 paid tickets are their own group: nothing to hand over, so never "waiting on you".
    var tickets = orders.filter(function (o) { return o.fulfilment === 'event' && ['paid', 'fulfilled', 'partially_refunded'].indexOf(o.status) >= 0; });
    // Order help: an order with an open "Needs your help" is waiting on the vendor again, first in the list.
    var paid = orders.filter(function (o) { return o.fulfilment !== 'event' && (o.status === 'paid' || o.status === 'partially_refunded' || (helpOpen(o) && o.status === 'fulfilled')); });
    paid.sort(function (a, b) { return (helpOpen(b) ? 1 : 0) - (helpOpen(a) ? 1 : 0); });
    var done = orders.filter(function (o) { return o.fulfilment !== 'event' && o.status === 'fulfilled' && !helpOpen(o); });
    var rest = orders.filter(function (o) { return paid.indexOf(o) < 0 && done.indexOf(o) < 0 && tickets.indexOf(o) < 0; });
    var month = orders.filter(function (o) { var d = new Date(o.paid_at || o.created_at); return (d.getFullYear() + '-' + (d.getMonth() + 1)) === mk && ['paid', 'fulfilled', 'partially_refunded'].indexOf(o.status) >= 0; });
    var net = month.reduce(function (s, o) { return s + (o.total_cents - o.refunded_cents); }, 0);
    var fees = month.reduce(function (s, o) { return s + (o.platform_fee_cents || 0); }, 0);
    var strip = el('div', 'op-strip');
    // words instead of zeros (display only; the sums above are unchanged)
    strip.innerHTML = tile(paid.length, 'waiting on you', 'None') + tile(month.length, 'orders this month', 'None yet') + tile(net ? money(net) : 0, 'sales this month', 'None yet') + tile(fees ? money(fees) : 0, 'Lokali fees this month', 'None yet');
    mount.appendChild(strip);
    var helpRows = paid.filter(helpOpen), waiting = paid.filter(function (o) { return !helpOpen(o); });

    // Which order is open on a wide screen: keep the chosen one; once it is handled
    // (it left Needs your help / Waiting on you), open the next one.
    var nowActive = {}; paid.forEach(function (o) { nowActive[o.id] = true; });
    if (wide()) {
      var cur = _sel != null ? byId(_sel) : null;
      if (!cur || (_active[cur.id] && !nowActive[cur.id])) { var nx = helpRows[0] || waiting[0] || null; _sel = nx ? nx.id : null; }
    }
    _active = nowActive;

    var split = el('div', 'op-split' + (wide() ? ' two' : '')), col = el('div', 'op-listcol');
    split.appendChild(col); mount.appendChild(split);
    if (helpRows.length) {
      var att = el('div', 'op-att');
      var asked = helpRows.every(function (o) { return o.help && o.help.lokali_asked_at; });
      att.innerHTML = '<div class="op-att-lab">' + hIco(HI_BUOY, 16) + (asked ? 'Lokali has been asked to help' : 'Needs your help') + '</div>';
      helpRows.forEach(function (o) { att.appendChild(row(o, true)); });
      col.appendChild(att);
    }
    section(col, 'Waiting on you', waiting, 'Nothing waiting on you.');
    if (tickets.length) section(col, 'Tickets', tickets.slice(0, 30), '');
    section(col, 'Done', done.slice(0, 20), 'Nothing fulfilled yet.');
    if (rest.length) {
      var h = el('div', 'op-h'); h.innerHTML = 'Everything else <small>' + rest.length + '</small>'; col.appendChild(h);
      var fold = el('button', 'op-fold', 'Show refunded, disputed and canceled'); fold.type = 'button'; var box = el('div', 'op-list'); box.style.display = 'none';
      var selInRest = false;
      rest.forEach(function (o) { box.appendChild(row(o)); if (wide() && String(_sel) === String(o.id)) selInRest = true; });
      fold.setAttribute('aria-expanded', 'false');
      fold.addEventListener('click', function () { var on = box.style.display === 'none'; box.style.display = on ? '' : 'none'; fold.textContent = on ? 'Hide' : 'Show refunded, disputed and canceled'; fold.setAttribute('aria-expanded', on ? 'true' : 'false'); });
      if (selInRest) { box.style.display = ''; fold.textContent = 'Hide'; fold.setAttribute('aria-expanded', 'true'); }
      col.appendChild(fold); col.appendChild(box);
    }
    if (wide()) {
      var panel = el('div', 'op-panel'), so = _sel != null ? byId(_sel) : null;
      if (so) panel.appendChild(card(so)); else panel.appendChild(el('div', 'op-pickhint', 'Pick an order to see it here.'));
      split.appendChild(panel);
    }
    function tile(v, l, none) { return v ? '<div class="op-tile"><b>' + esc(v) + '</b><span>' + l + '</span></div>' : '<div class="op-tile"><b class="none">' + none + '</b><span>' + l + '</span></div>'; }
  }
  function section(mount, title, rows, emptyText) {
    var h = el('div', 'op-h'); h.innerHTML = esc(title) + ' <small>' + rows.length + '</small>'; mount.appendChild(h);
    if (!rows.length) { mount.appendChild(el('div', 'op-emptyline', emptyText)); return; }
    var list = el('div', 'op-list');
    rows.forEach(function (o) { list.appendChild(row(o)); });
    mount.appendChild(list);
  }

  function load(mount, attempt) {
    attempt = attempt || 0;
    if (attempt === 0) showLoading(mount, 'Loading your orders');
    var c = window.LokaliSupabase;
    if (!c || typeof c.rpc !== 'function') { if (attempt < 120) { setTimeout(function () { load(mount, attempt + 1); }, 250); return; } showError(mount, "We couldn't load your orders."); return; }
    c.rpc('my_orders', { p_limit: 300 }).then(function (r) {
      if (r.error) { if (attempt < 8 && /JWT|401|403/i.test(String(r.error.message || ''))) { setTimeout(function () { load(mount, attempt + 1); }, 500); return; } showError(mount, "We couldn't load your orders."); return; }
      var rows = Array.isArray(r.data) ? r.data : [];
      // #231 a deposit page the shopper opened but never paid leaves a canceled order: not a sale, hide it.
      rows = rows.filter(function (o) { return !(o.fulfilment === 'deposit' && o.status === 'canceled' && !o.paid_at); });
      var depIds = rows.filter(function (o) { return o.payment_requests_id; }).map(function (o) { return o.payment_requests_id; });
      var depP = depIds.length
        ? c.from('payment_requests').select('id, covers, service_date, agreed_cents, amount_cents, kind, parent_id').in('id', depIds).then(function (dr) {
            // No kind column yet (database change not in): read the old columns, everything is a deposit.
            if (dr && dr.error) return c.from('payment_requests').select('id, covers, service_date, agreed_cents, amount_cents').in('id', depIds);
            ((dr && dr.data) || []).forEach(function (x) { x.kinds = true; });
            return dr;
          }).then(function (dr) {
            var m = {}; ((dr && dr.data) || []).forEach(function (x) { m[x.id] = x; });
            // A paid "rest" points at its deposit: note it there, so the deposit order stops saying "left to pay".
            rows.forEach(function (o) {
              var x = o.payment_requests_id && m[o.payment_requests_id];
              if (x && x.kind === 'balance' && x.parent_id && m[x.parent_id] && ['paid', 'fulfilled'].indexOf(o.status) >= 0) m[x.parent_id].rest = x;
            });
            rows.forEach(function (o) { if (o.payment_requests_id && m[o.payment_requests_id]) o.deposit = m[o.payment_requests_id]; });
          }, function () {})
        : Promise.resolve();
      // #262 labels live in a server-only table: ask lokali-api, attach by order.
      var labelsP = rows.some(function (o) { return o.fulfilment === 'shipping'; })
        ? post('/shipping/labels', { action: 'list' }).then(function (lr) { var m = {}; ((lr.ok && lr.data.labels) || []).forEach(function (l) { m[l.orders_id] = l; }); rows.forEach(function (o) { if (m[o.id]) o.label = m[o.id]; }); }).catch(function () {})
        : Promise.resolve();
      // Order help lives in a server-only table too: newest problem per order.
      var helpP = post('/order-help/vendor', { action: 'list' }).then(function (hr) {
        var m = {}; ((hr.ok && hr.data.requests) || []).forEach(function (q) { if (!m[q.orders_id]) m[q.orders_id] = q; });
        rows.forEach(function (o) { if (m[o.id]) o.help = m[o.id]; });
      }).catch(function () {});
      Promise.all([loadPromise(c, rows), labelsP, loadItems(c, rows), depP, helpP]).then(function () { render(mount, rows); });
    }).catch(function () { showError(mount, "We couldn't load your orders."); });
  }

  // The Webflow page is a duplicate of Leads (same dashboard shell), so the mount
  // may still carry the Leads id and heading; on the orders path we adopt both.
  function init() {
    var onOrders = /^\/vendor-dashboard\/orders(\/|$)/.test(String(window.location.pathname || ''));
    var mount = $('lok-orders-page') || (onOrders ? $('lok-leads-page') : null);
    if (!mount) return;
    if (mount.id !== 'lok-orders-page') mount.id = 'lok-orders-page';
    if (onOrders) {
      try {
        document.title = 'Orders | Lokali';
        var hs = document.querySelectorAll('h1, h2, .heading, .page-heading');
        for (var i = 0; i < hs.length; i++) { if (/^\s*Leads\s*$/.test(hs[i].textContent || '')) { hs[i].textContent = 'Orders'; break; } }
        var subs = document.querySelectorAll('.subheader, p, .paragraph, .subheading, .page-subheading');
        for (var j = 0; j < subs.length; j++) { if (/reached out|leads?|inquir/i.test(subs[j].textContent || '') && (subs[j].textContent || '').length < 180 && subs[j].closest && !subs[j].closest('#lok-orders-page') && !subs[j].closest('nav, aside, .sidebar, .dashboard-sidebar')) { subs[j].textContent = 'Sales paid by card on Lokali. Mark each one done once it is picked up, delivered or shipped.'; break; } }
      } catch (e) {}
    }
    injectStyles(); load(mount, 0);
  }
  try { window.LokaliOrders = { render: render, injectStyles: injectStyles, reload: function () { var m = $('lok-orders-page'); if (m) load(m, 0); } }; } catch (e) {}
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
