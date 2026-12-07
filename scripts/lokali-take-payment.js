/*
 * Lokali - "Take a payment" (in person), vendor dashboard.
 * F 2026-12-04 "I like it"; name from the product designer ("this won't just be
 * for booths"). Drawing: https://claude.ai/artifact/DuDYPzejh74Hv2TrJFUqTC
 *
 * v1: listed pieces and typed amounts, at a market booth or any in-person
 * hand-over. The vendor taps what is being bought, says where they are (the zip
 * sets the Texas sales tax), and shows a code; the customer scans it and pays
 * on their OWN phone (Apple Pay, Google Pay or card on Stripe's page), so the
 * customer's email reaches Lokali: receipt, "Bought through Lokali" review and
 * the review email follow. Services and "deposit paid, the rest" come next.
 *
 * Exposes window.LokaliTake = { open(), button(label) }. lokali-orders.js puts
 * the button at the top of the Orders page when this script is on the page.
 * Loads lokali-qr-kit.js from the same folder the first time a code is shown.
 * Every write goes through lokali-api /checkout/take (rules checked again in SQL).
 *
 * Two mirrored copies (repo rule, byte-identical):
 *   scripts/lokali-take-payment.js
 *   lokali-webflow-scripts/scripts/lokali-take-payment.js
 */
(function () {
  'use strict';
  if (window.LokaliTake) return;

  var BASE = ((window.LOKALI_BILLING_BASE ? String(window.LOKALI_BILLING_BASE) : 'https://lokali-api.vercel.app/api/lokali')).replace(/\/$/, '');
  var FONT = '"Plus Jakarta Sans",-apple-system,sans-serif';
  // 2026-12-07 palette (dashboard redraw): ink #45415A, lavender #EEE6FD (blocks and photo
  // placeholders only), #9478DC input/option edges, #F6F4FA quiet fills, green only for Paid.
  var INK = '#45415A', DUSK = '#5F5B78', GRAY = '#6E6A85', VIOLET = '#6002EE', LAV = '#EEE6FD', LAV2 = '#9478DC', LINE = '#E7E1F3',
      SOFT = '#F6F4FA', GREEN = '#17634A', GREEN_L = '#E0F5EB', RED = '#B0006A';
  var SELF = (document.currentScript && document.currentScript.src) || '';
  var KIT = SELF ? SELF.replace(/lokali-take-payment(\.min)?\.js(\?.*)?$/, 'lokali-qr-kit.js') : '';
  // 2026-12 "A service" tab: the shared screens in lokali-service-pay.js (same folder), loaded
  // the first time Take a payment opens. Answers the module, or null (database change not in yet).
  var SP_SRC = SELF ? SELF.replace(/lokali-take-payment(\.min)?\.js(\?.*)?$/, 'lokali-service-pay.js') : '';
  var spLoading = null;
  function servicePay() {
    if (!SP_SRC || SP_SRC === SELF) return Promise.resolve(null);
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
  var PLACE_KEY = 'lokTakePlace';

  var st = { vid: null, live: false, products: [], cart: {}, typed: [], place: null, order: null, poll: null, q: '' };
  var root = null;

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function money(c) { var d = (Number(c) || 0) / 100; return '$' + d.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function toCents(v) { var t = String(v || '').replace(/[$,\s]/g, ''); if (!/^\d+(\.\d{0,2})?$/.test(t)) return NaN; return Math.round(parseFloat(t) * 100); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function client() { return window.LokaliSupabase; }
  function token() { var A = window.LokaliAuth; if (!A || typeof A.token !== 'function') return Promise.reject(new Error('no auth')); return Promise.resolve().then(function () { return A.token(); }); }
  function call(method, path, body) {
    return token().then(function (jwt) {
      if (!jwt) throw new Error('Not signed in');
      return fetch(BASE + path, { method: method, headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + jwt }, body: body ? JSON.stringify(body) : undefined });
    }).then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { ok: res.ok, status: res.status, data: d || {} }; }); });
  }
  function readPlace() { try { var p = JSON.parse(localStorage.getItem(PLACE_KEY) || 'null'); return p && p.day === today() && /^\d{5}$/.test(p.zip) ? p : null; } catch (e) { return null; } }
  function savePlace(p) { st.place = p; try { localStorage.setItem(PLACE_KEY, JSON.stringify({ day: today(), zip: p.zip, label: p.label })); } catch (e) {} }

  function css() {
    if (document.getElementById('lok-take-css')) return;
    var s = el('style'); s.id = 'lok-take-css';
    s.textContent =
      // 2026-12-07 redraw (docs/design/dashboard-rest-2026-12/take-a-payment): only the bottom
      // button is violet; tabs, place chip, picked tiles, count and minus are ink or quiet gray;
      // text 16 with 14 labels; lines instead of dashed/gray boxes. Same z-index, same flow.
      '.lkt{position:fixed;inset:0;z-index:2147483000;background:#fff;color:' + INK + ';font:500 16px/1.5 ' + FONT + ';overflow-y:auto;-webkit-overflow-scrolling:touch;}' +
      '.lkt *{box-sizing:border-box;font-family:' + FONT + ';}' +
      '.lkt .w{max-width:560px;margin:0 auto;padding:16px 20px 140px;}' +
      '.lkt .top{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px;margin:0 0 16px;}' +
      '.lkt h2{font-size:28px;line-height:1.15;font-weight:800;letter-spacing:-.9px;margin:0;color:' + INK + ';}' +
      '.lkt .x{flex:none;min-width:44px;min-height:44px;border:1px solid ' + LINE + ';background:#fff;color:' + INK + ';border-radius:12px;font:600 14px ' + FONT + ';cursor:pointer;padding:0 14px;}' +
      '.lkt .x:hover{background:' + SOFT + ';}' +
      '.lkt button:focus-visible,.lkt a:focus-visible{outline:2px solid ' + VIOLET + ';outline-offset:2px;}' +
      '.lkt .tabs{display:flex;gap:4px;background:' + SOFT + ';border-radius:12px;padding:4px;margin:0 0 16px;max-width:420px;}' +
      '.lkt .tabs button{flex:1;min-height:44px;border:0;border-radius:9px;background:transparent;color:' + GRAY + ';font:600 14px ' + FONT + ';cursor:pointer;}' +
      '.lkt .tabs button.on{background:#fff;color:' + INK + ';font-weight:700;box-shadow:0 1px 3px rgba(69,65,90,.12);cursor:default;}' +
      '.lkt .where{display:flex;align-items:center;gap:8px;margin:0 0 4px;min-width:0;}' +
      '.lkt .chip{display:inline-flex;align-items:center;gap:8px;min-width:0;max-width:100%;background:' + SOFT + ';color:' + INK + ';font:600 14px ' + FONT + ';padding:0 14px;border-radius:12px;border:0;cursor:pointer;min-height:44px;}' +
      '.lkt .chip span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;}' +
      '.lkt .chip svg{flex:none;}' +
      '.lkt .chg{flex:none;min-height:44px;min-width:44px;padding:0 10px;border:0;background:none;color:' + INK + ';font:600 14px ' + FONT + ';text-decoration:underline;text-underline-offset:3px;cursor:pointer;}' +
      '.lkt .sub{font-size:14px;color:' + GRAY + ';margin:4px 0 12px;}' +
      '.lkt input[type=text],.lkt input[type=search],.lkt input[inputmode]{width:100%;height:48px;border:1px solid ' + LAV2 + ';border-radius:12px;padding:0 14px;font:400 16px ' + FONT + ';color:' + INK + ';background:#fff;}' +
      '.lkt input::placeholder{color:#8A84A3;}' +
      '.lkt input:focus{outline:none;border-color:' + VIOLET + ';box-shadow:0 0 0 1px ' + VIOLET + ';}' +
      '.lkt label{display:block;font-size:14px;font-weight:700;color:' + INK + ';margin:20px 0 6px;}' +
      '.lkt .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:12px 0;}' +
      '.lkt .tile{position:relative;text-align:left;border:1px solid ' + LINE + ';border-radius:14px;padding:8px;background:#fff;cursor:pointer;font:600 14px/1.3 ' + FONT + ';color:' + INK + ';min-height:44px;}' +
      '.lkt .tile.on{border:2px solid ' + INK + ';padding:7px;background:#fff;}' +
      '.lkt .tile .ph{display:block;width:100%;aspect-ratio:4/3;border-radius:10px;background:' + LAV + ' center/cover no-repeat;margin:0 0 8px;}' +
      '.lkt .tile .pr{display:block;color:' + GRAY + ';font-weight:500;margin-top:2px;}' +
      '.lkt .tile .n{position:absolute;top:8px;right:8px;min-width:28px;height:28px;border-radius:14px;background:' + INK + ';color:#fff;display:grid;place-items:center;font-size:14px;font-weight:800;padding:0 8px;}' +
      '.lkt .tile.on .n{top:7px;right:7px;}' +
      '.lkt .tile .minus{position:absolute;top:4px;left:4px;width:44px;height:44px;border-radius:22px;border:0;background:#fff;color:' + INK + ';font:700 20px/1 ' + FONT + ';box-shadow:0 1px 3px rgba(69,65,90,.2);cursor:pointer;}' +
      '.lkt .typed{border-top:1px solid ' + LINE + ';padding:20px 0 0;margin:20px 0 12px;}' +
      '.lkt .typed>b{display:block;font-size:16px;font-weight:700;color:' + INK + ';}' +
      '.lkt .two{display:grid;grid-template-columns:120px minmax(0,1fr);gap:8px;}' +
      '.lkt .tl{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:2px 0;border-bottom:1px solid ' + LINE + ';font-size:16px;}' +
      '.lkt .tl button{border:0;background:none;color:' + INK + ';font:600 14px ' + FONT + ';text-decoration:underline;text-underline-offset:3px;cursor:pointer;min-height:44px;padding:0 8px;}' +
      '.lkt .bar{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid ' + LINE + ';padding:14px 20px calc(22px + env(safe-area-inset-bottom,0px));}' +
      '.lkt .bar .in{max-width:560px;margin:0 auto;display:flex;align-items:center;gap:12px;}' +
      '.lkt .bar .sum{flex:1;min-width:0;font-size:14px;color:' + GRAY + ';line-height:1.4;}' +
      '.lkt .bar .sum b{display:block;font-size:19px;font-weight:800;color:' + INK + ';}' +
      '.lkt .bar .sumw{flex:1;min-width:0;}.lkt .bar .err{margin:2px 0 0;min-height:0;}.lkt .bar .err:empty{display:none;}' +
      '.lkt .btn{display:inline-flex;align-items:center;justify-content:center;min-height:52px;border:0;border-radius:12px;background:' + VIOLET + ';color:#fff;font:700 16px ' + FONT + ';padding:0 24px;cursor:pointer;}' +
      '.lkt .btn:hover{background:#5200CC;}' +
      '.lkt .btn.alt{min-height:48px;background:#fff;color:' + INK + ';border:1px solid ' + INK + ';font-weight:600;padding:0 20px;}' +
      '.lkt .btn.alt:hover{background:' + SOFT + ';}' +
      '.lkt .btn[disabled],.lkt .btn[disabled]:hover{background:#EDE9F5;color:' + GRAY + ';border-color:#EDE9F5;opacity:1;cursor:default;}' +
      '.lkt .err{color:' + RED + ';font-size:14px;font-weight:600;margin:8px 0 0;min-height:1em;}' +
      '.lkt .qr{width:min(78vw,280px);margin:8px auto;background:#fff;border:1px solid ' + LINE + ';border-radius:14px;padding:10px;}' +
      '.lkt .qr svg{display:block;width:100%;height:auto;}' +
      '.lkt .big{font-size:34px;font-weight:800;letter-spacing:-.9px;text-align:center;margin:14px 0 0;color:' + INK + ';}' +
      '.lkt .c{text-align:center;}' +
      '.lkt .rows{margin:12px 0;font-size:16px;border-top:1px solid ' + LINE + ';}' +
      '.lkt .rows div{display:flex;justify-content:space-between;align-items:center;gap:8px;min-height:48px;border-bottom:1px solid ' + LINE + ';}' +
      '.lkt .rows div span:last-child{font-weight:700;white-space:nowrap;}' +
      '.lkt .wait{display:flex;align-items:center;justify-content:center;gap:8px;color:' + INK + ';font-weight:600;margin:14px 0 4px;}' +
      '.lkt .dot{width:10px;height:10px;border-radius:50%;background:' + INK + ';animation:lktp 1.6s infinite ease-in-out;}' +
      '@keyframes lktp{0%,100%{opacity:.25}50%{opacity:1}}' +
      '@media (prefers-reduced-motion:reduce){.lkt .dot{animation:none}}' +
      '.lkt .ok{width:84px;height:84px;border-radius:50%;background:' + GREEN_L + ';color:' + GREEN + ';display:grid;place-items:center;margin:36px auto 12px;}' +
      '.lkt .pill{display:inline-block;max-width:100%;white-space:normal;text-align:center;line-height:1.4;background:' + GREEN_L + ';color:' + GREEN + ';font-weight:700;font-size:14px;padding:6px 12px;border-radius:12px;}' +
      '.lkt .acts{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin:14px 0 0;}' +
      '.lkt .w>.acts:last-child .btn{flex:1 1 100%;}' +
      '.lkt .link{border:0;background:none;color:' + INK + ';font:600 14px ' + FONT + ';text-decoration:underline;text-underline-offset:3px;cursor:pointer;min-height:44px;padding:0 8px;}' +
      '.lkt .note{background:' + LAV + ';border-radius:16px;padding:20px;font-size:16px;color:' + DUSK + ';}' +
      '.lkt .sheet{background:#fff;border:1px solid ' + LINE + ';border-radius:16px;padding:16px;margin:10px 0;}' +
      '.lkt .sheet>b{display:block;font-size:16px;font-weight:700;color:' + INK + ';}' +
      '.lkt .sheet label{margin-top:12px;}' +
      '.lkt .sheet>.btn.alt{border:0;background:none;text-decoration:underline;text-underline-offset:3px;min-height:44px;padding:0 10px;font-size:14px;}' +
      '.lkt .opts{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0;}' +
      '.lkt .opts button{min-height:44px;border:1px solid ' + LAV2 + ';background:#fff;color:' + INK + ';border-radius:12px;padding:0 14px;font:600 14px ' + FONT + ';cursor:pointer;}' +
      '.lkt .opts button.on{border-color:' + INK + ';background:' + INK + ';color:#fff;}' +
      '@media (min-width:600px){.lkt h2{font-size:32px;}.lkt .w>.acts:last-child .btn{flex:0 1 auto;}}' +
      '@media (max-width:599px){.lkt .top h2.place{font-size:24px;}}' +
      '@media (min-width:992px){.lkt .w{padding-top:40px;}.lkt .w.pick{max-width:760px;}.lkt .w.pick~.bar .in{max-width:760px;}.lkt .w.pick .grid{grid-template-columns:repeat(3,minmax(0,1fr));}' +
        '.lkt .qr{width:340px;}.lkt .typed .two{grid-template-columns:140px minmax(0,1fr) auto;align-items:start;}}' +
      '.lkt-open{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:52px;border:0;border-radius:12px;background:' + VIOLET + ';color:#fff;font:700 16px ' + FONT + ';padding:0 24px;cursor:pointer;margin:0 0 14px;}' +
      '.lkt-open:hover{background:#5200CC;}.lkt-open:focus-visible{outline:2px solid ' + VIOLET + ';outline-offset:2px;}' +
      // Quiet version for Orders (drawing: one violet per screen): button(label, {quiet:true}).
      '.lkt-open.quiet{min-height:48px;background:#fff;color:' + INK + ';border:1px solid ' + INK + ';font-weight:600;padding:0 20px;}' +
      '.lkt-open.quiet:hover{background:' + SOFT + ';}';
    document.head.appendChild(s);
  }

  // ── data ──
  function load() {
    var c = client();
    if (!c || typeof c.rpc !== 'function') return Promise.reject(new Error('no client'));
    return c.rpc('current_vendor_id').then(function (r) {
      st.vid = r && r.data; if (!st.vid) throw new Error('no vendor');
      return Promise.all([
        c.rpc('vendor_checkout_live', { p_vendors_id: st.vid }).then(function (x) { st.live = !!(x && x.data === true); }),
        c.from('products').select('id, product_name, price, image_url, choices, stock_quantity, is_quote_based')
          .eq('vendors_id', st.vid).eq('is_active', true).order('product_name').limit(500)
          .then(function (x) { st.products = ((x && x.data) || []).filter(function (p) { return !p.is_quote_based && Number(p.price) > 0; }); }),
        c.from('vendors').select('address').eq('id', st.vid).maybeSingle().then(function (x) {
          var m = String((x && x.data && x.data.address) || '').match(/\b(\d{5})(?:-\d{4})?\b(?!.*\b\d{5}\b)/); st.homeZip = m ? m[1] : '';
        }, function () {})
      ]);
    });
  }

  // ── screens ──
  function frame(title, back) {
    if (spView) { try { spView.close(); } catch (e) {} spView = null; }   // stop a service pay code that was watching
    root.innerHTML = '';
    var w = el('div', 'w'), top = el('div', 'top');
    top.appendChild(el('h2', null, title));
    var x = el('button', 'x', back ? 'Back' : 'Close'); x.type = 'button';
    x.addEventListener('click', back || close); top.appendChild(x);
    w.appendChild(top); root.appendChild(w); return w;
  }

  function screenLoading(text) { var w = frame('Take a payment'); var p = el('div', 'wait'); p.appendChild(el('span', 'dot')); p.appendChild(el('span', null, text)); w.appendChild(p); }

  function screenNotLive() {
    var w = frame('Take a payment');
    var n = el('div', 'note');
    n.innerHTML = '<b style="color:' + INK + ';">Connect your bank first.</b><br>Customers pay you through Stripe, the card company Lokali uses. It takes about 10 minutes and asks for an ID.';
    w.appendChild(n);
    var a = el('a', 'btn', 'Set up card payments'); a.href = '/vendor-dashboard/payments'; a.style.cssText = 'display:inline-flex;align-items:center;text-decoration:none;margin-top:14px;';
    w.appendChild(a);
  }

  function screenPlace(next) {
    var w = frame('Where are you selling today?', st.place ? function () { next(); } : null);
    var ph2 = w.querySelector('h2'); if (ph2) ph2.className = 'place';
    w.appendChild(el('p', 'sub', 'The sales tax depends on where the customer gets the item. Pick it once; Lokali remembers it for today.'));
    var l1 = el('label', null, 'Place (for your records)'); w.appendChild(l1);
    var name = el('input'); name.type = 'text'; name.maxLength = 120; name.placeholder = 'e.g. Saturday market at Market Street'; name.id = 'lkt-place-name';
    name.value = (st.place && st.place.label) || ''; w.appendChild(name);
    var l2 = el('label', null, 'Zip code where you are'); w.appendChild(l2);
    var zip = el('input'); zip.setAttribute('inputmode', 'numeric'); zip.maxLength = 5; zip.placeholder = '77380'; zip.id = 'lkt-place-zip';
    zip.value = (st.place && st.place.zip) || ''; w.appendChild(zip);
    if (st.homeZip && !(st.place && st.place.zip)) {
      var home = el('button', 'link', 'I\u2019m at my own shop (' + st.homeZip + ')'); home.type = 'button'; home.style.paddingLeft = '0';
      home.addEventListener('click', function () { zip.value = st.homeZip; if (!name.value) name.value = 'My shop'; });
      w.appendChild(home);
    }
    var err = el('div', 'err'); w.appendChild(err);
    var go = el('button', 'btn', 'Use this place'); go.type = 'button'; go.style.marginTop = '14px';
    go.addEventListener('click', function () {
      var z = String(zip.value || '').trim();
      if (!/^\d{5}$/.test(z)) { err.textContent = 'Enter the 5-digit zip code of where you are.'; zip.focus(); return; }
      var p3 = Number(z.slice(0, 3));
      if (!((p3 >= 750 && p3 <= 799) || p3 === 733 || p3 === 885)) { err.textContent = 'That zip is not in Texas. Lokali can only take payments in Texas for now.'; zip.focus(); return; }
      savePlace({ zip: z, label: String(name.value || '').trim().slice(0, 120) });
      next();
    });
    w.appendChild(go);
  }

  function cartLines() {
    var out = [];
    Object.keys(st.cart).forEach(function (k) {
      var it = st.cart[k]; if (it.quantity > 0) out.push(it);
    });
    return out;
  }
  function subtotal() {
    var s = 0;
    cartLines().forEach(function (it) { s += it.unit * it.quantity; });
    st.typed.forEach(function (t) { s += t.cents; });
    return s;
  }
  function pieces() { var n = st.typed.length; cartLines().forEach(function (it) { n += it.quantity; }); return n; }

  function unitFor(p, picks) {
    var u = Math.round(Number(p.price) * 100);
    ((p.choices && p.choices.groups) || []).forEach(function (g) {
      var o = (g.options || []).filter(function (o) { return String(o.label).toLowerCase() === String(picks[g.name] || '').toLowerCase(); })[0];
      if (o) u += Number(o.add_cents) || 0;
    });
    return u;
  }
  function addPiece(p, picks) {
    var key = p.id + '|' + JSON.stringify(picks || {});
    var it = st.cart[key] || (st.cart[key] = { products_id: p.id, name: p.product_name, picks: picks || {}, unit: unitFor(p, picks || {}), quantity: 0 });
    if (pieces() >= 20) return;
    it.quantity += 1;
  }
  function countFor(p) { var n = 0; cartLines().forEach(function (it) { if (it.products_id === p.id) n += it.quantity; }); return n; }
  function removeOne(p) {
    var keys = Object.keys(st.cart).filter(function (k) { return st.cart[k].products_id === p.id && st.cart[k].quantity > 0; });
    if (keys.length) { var it = st.cart[keys[keys.length - 1]]; it.quantity -= 1; if (!it.quantity) delete st.cart[keys[keys.length - 1]]; }
  }

  // "Things I sell" | "A service". Drawn only once the service screens can be used.
  function tabs(w, on) {
    var t = el('div', 'tabs'); t.setAttribute('role', 'tablist'); t.style.display = 'none';
    [['sell', 'Things I sell', screenPick], ['service', 'A service', screenService]].forEach(function (d) {
      var b = el('button', d[0] === on ? 'on' : null, d[1]); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', d[0] === on ? 'true' : 'false');
      if (d[0] !== on) b.addEventListener('click', d[2]);
      t.appendChild(b);
    });
    w.appendChild(t);
    servicePay().then(function (M) { if (M) { t.style.display = 'flex'; var c = w.querySelector('.soon'); if (c) c.textContent = 'For things you sell. For a lesson, a session or a job, use the “A service” tab at the top.'; } });
    return t;
  }

  var spView = null;
  function screenService() {
    var w = frame('Take a payment');
    tabs(w, 'service');
    var host = el('div'); host.style.marginTop = '4px'; w.appendChild(host);
    servicePay().then(function (M) {
      if (!root || !host.isConnected) return;
      if (!M) { screenPick(); return; }
      if (spView) { try { spView.close(); } catch (e) {} }
      M.ready(true).then(function () { if (host.isConnected) spView = M.mount(host, { view: 'home', onClose: screenService }); });
    });
  }

  function screenPick() {
    var w = frame('Take a payment');
    tabs(w, 'sell');
    w.className += ' pick';
    // Place line (redraw 12-07): "{place} · {zip}" or "Selling in {zip}" on one line, cut with
    // "…"; "Change" is its own 44px text button. Both open the same place screen as before.
    var whereRow = el('div', 'where');
    var where = el('button', 'chip'); where.type = 'button';
    where.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
    where.appendChild(el('span', null, (st.place.label ? st.place.label + ' \u00b7 ' : 'Selling in ') + st.place.zip));
    where.setAttribute('aria-label', (st.place.label ? st.place.label + ', ' : 'Selling in ') + st.place.zip + '. Change the place');
    where.addEventListener('click', function () { screenPlace(screenPick); });
    var chg = el('button', 'chg', 'Change'); chg.type = 'button';
    chg.addEventListener('click', function () { screenPlace(screenPick); });
    whereRow.appendChild(where); whereRow.appendChild(chg);
    w.appendChild(whereRow);

    var grid = el('div', 'grid');
    if (st.products.length > 6) {
      var sl = el('label', null, 'Find an item'); sl.setAttribute('for', 'lkt-q'); w.appendChild(sl);
      var q = el('input'); q.type = 'search'; q.id = 'lkt-q'; q.placeholder = 'Search your ' + st.products.length + ' items'; q.value = st.q;
      q.addEventListener('input', function () { st.q = q.value; drawTiles(); });
      w.appendChild(q);
    }
    w.appendChild(grid);
    var chooser = el('div'); w.appendChild(chooser);

    function drawTiles() {
      grid.innerHTML = '';
      var term = String(st.q || '').trim().toLowerCase();
      var list = st.products.filter(function (p) { return !term || String(p.product_name || '').toLowerCase().indexOf(term) > -1; });
      list.slice(0, 60).forEach(function (p) {
        var n = countFor(p);
        var t = el('button', 'tile' + (n ? ' on' : '')); t.type = 'button';
        var ph = el('span', 'ph'); if (p.image_url) ph.style.backgroundImage = 'url("' + String(p.image_url).replace(/["\\]/g, '') + '")'; t.appendChild(ph);
        t.appendChild(el('span', null, p.product_name || 'Item'));
        t.appendChild(el('span', 'pr', money(Math.round(Number(p.price) * 100)) + (p.choices && p.choices.groups && p.choices.groups.length ? ' and up' : '')));
        if (n) t.appendChild(el('span', 'n', String(n)));
        t.addEventListener('click', function () {
          if (p.choices && p.choices.groups && p.choices.groups.length) { openChooser(p); return; }
          addPiece(p, {}); drawTiles(); drawBar();
        });
        if (n) {
          var m = el('button', 'minus', '\u2212'); m.type = 'button'; m.setAttribute('aria-label', 'Remove one ' + (p.product_name || 'item'));
          m.addEventListener('click', function (e) { e.stopPropagation(); removeOne(p); drawTiles(); drawBar(); });
          t.appendChild(m);
        }
        grid.appendChild(t);
      });
      if (!list.length) grid.appendChild(el('p', 'sub', st.products.length ? 'No item matches that search.' : 'You have no priced items yet. Type an amount below.'));
    }

    // How many are left for these picks: the size-by-color grid square when the
    // first choice keeps one ("by", patch_choice_grid.sql), else that option's count.
    // null = not counted.
    function sameL(a, b) { return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase(); }
    function leftFor(p, picks, g0label) {
      var gs = (p.choices && p.choices.groups) || [], g0 = gs[0], g1 = gs[1];
      if (!g0) return null;
      var lab = g0label != null ? g0label : picks[g0.name];
      var o0 = (g0.options || []).filter(function (o) { return sameL(o.label, lab); })[0];
      if (!o0) return null;
      if (o0.by && typeof o0.by === 'object' && g1) {
        if (!picks[g1.name]) return typeof o0.stock === 'number' ? o0.stock : null;
        var k = Object.keys(o0.by).filter(function (x) { return sameL(x, picks[g1.name]); })[0];
        return k === undefined ? 0 : (Number(o0.by[k]) || 0);
      }
      return typeof o0.stock === 'number' ? o0.stock : null;
    }
    function inCart(p, picks) {
      var n = 0;
      cartLines().forEach(function (it) {
        if (it.products_id !== p.id) return;
        var same = true; Object.keys(picks).forEach(function (g) { if (!sameL(it.picks[g], picks[g])) same = false; });
        if (same) n += it.quantity;
      });
      return n;
    }

    function openChooser(p) {
      chooser.innerHTML = '';
      var box = el('div', 'sheet'); var picks = {};
      var gs = p.choices.groups || [];
      box.appendChild(el('b', null, p.product_name));
      var rows = [];
      function paintOpts() {
        gs.forEach(function (g, gi) {
          Array.prototype.forEach.call(rows[gi].children, function (b) {
            var lab = b.getAttribute('data-o');
            var trial = Object.assign({}, picks); trial[g.name] = lab;
            var n = gi === 0 ? leftFor(p, {}, lab) : (picks[gs[0].name] ? leftFor(p, trial) : null);
            var out = n !== null && n !== undefined && n - inCart(p, gi === 0 ? (function () { var q = {}; q[g.name] = lab; return q; })() : trial) < 1;
            b.disabled = out;
            b.className = picks[g.name] === lab ? 'on' : '';
            b.style.opacity = out ? '.45' : '';
            b.setAttribute('aria-label', lab + (out ? ', none left' : ''));
          });
        });
      }
      gs.forEach(function (g, gi) {
        box.appendChild(el('label', null, g.name));
        var row = el('div', 'opts'); rows.push(row);
        (g.options || []).forEach(function (o) {
          var b = el('button', null, o.label + (o.add_cents ? ' (+' + money(o.add_cents) + ')' : '')); b.type = 'button';
          b.setAttribute('data-o', o.label);
          b.addEventListener('click', function () {
            picks[g.name] = o.label; err.textContent = '';
            // a new size can make the picked color run out: let the vendor pick again
            if (gi === 0 && gs[1] && picks[gs[1].name]) {
              var n = leftFor(p, picks);
              if (n !== null && n - inCart(p, picks) < 1) delete picks[gs[1].name];
            }
            paintOpts();
          });
          row.appendChild(b);
        });
        box.appendChild(row);
      });
      var err = el('div', 'err'); box.appendChild(err);
      paintOpts();
      var add = el('button', 'btn', 'Add'); add.type = 'button';
      add.addEventListener('click', function () {
        var miss = gs.filter(function (g) { return !picks[g.name]; })[0];
        if (miss) { err.textContent = 'Pick a ' + String(miss.name).toLowerCase() + '.'; return; }
        var n = leftFor(p, picks);
        if (n !== null && n - inCart(p, picks) < 1) {
          err.textContent = 'None left in ' + gs.map(function (g) { return picks[g.name]; }).join(', ') + '.'; return;
        }
        addPiece(p, picks); chooser.innerHTML = ''; drawTiles(); drawBar();
      });
      var cancel = el('button', 'btn alt', 'Cancel'); cancel.type = 'button'; cancel.style.marginLeft = '8px';
      cancel.addEventListener('click', function () { chooser.innerHTML = ''; });
      box.appendChild(add); box.appendChild(cancel);
      chooser.appendChild(box);
      box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }

    // typed amounts
    var ty = el('div', 'typed');
    ty.appendChild(el('b', null, 'An item that isn\u2019t listed? Type an amount'));
    ty.appendChild(el('p', 'sub soon', 'For things you sell. Payments for services are coming soon.'));
    var list = el('div'); ty.appendChild(list);
    var two = el('div', 'two');
    var amt = el('input'); amt.setAttribute('inputmode', 'decimal'); amt.placeholder = '$0.00'; amt.id = 'lkt-amt'; amt.setAttribute('aria-label', 'Amount');
    var what = el('input'); what.type = 'text'; what.maxLength = 80; what.placeholder = 'What the item is'; what.id = 'lkt-what'; what.setAttribute('aria-label', 'What the item is');
    two.appendChild(amt); two.appendChild(what); ty.appendChild(two);
    var terr = el('div', 'err'); ty.appendChild(terr);
    var addT = el('button', 'btn alt', 'Add amount'); addT.type = 'button'; addT.style.marginTop = '8px';
    addT.addEventListener('click', function () {
      var c = toCents(amt.value), label = String(what.value || '').replace(/\s+/g, ' ').trim();
      if (!(c >= 50)) { terr.textContent = 'Enter an amount of at least $0.50.'; amt.focus(); return; }
      if (c > 99999999) { terr.textContent = 'Amounts over $999,999.99 can\u2019t be taken by card.'; return; }
      if (label.length < 2) { terr.textContent = 'Say what the item is, so the customer\u2019s receipt makes sense.'; what.focus(); return; }
      if (st.typed.length >= 5) { terr.textContent = 'Up to 5 typed amounts per sale.'; return; }
      st.typed.push({ label: label, cents: c }); amt.value = ''; what.value = ''; terr.textContent = '';
      drawTyped(); drawBar();
    });
    ty.appendChild(addT);
    w.appendChild(ty);
    function drawTyped() {
      list.innerHTML = '';
      st.typed.forEach(function (t, i) {
        var r = el('div', 'tl'); r.appendChild(el('span', null, t.label + ' \u00b7 ' + money(t.cents)));
        var x = el('button', null, 'Remove'); x.type = 'button';
        x.addEventListener('click', function () { st.typed.splice(i, 1); drawTyped(); drawBar(); });
        r.appendChild(x); list.appendChild(r);
      });
    }

    var err = el('div', 'err'); err.id = 'lkt-err';   // shown under the bar's total (redraw 12-07)
    var bar = el('div', 'bar'), inn = el('div', 'in'), sum = el('div', 'sum'), go = el('button', 'btn', 'Show pay code');
    go.type = 'button'; var sumw = el('div', 'sumw'); sumw.appendChild(sum); sumw.appendChild(err); inn.appendChild(sumw); inn.appendChild(go); bar.appendChild(inn); root.appendChild(bar);
    function drawBar() {
      var n = pieces();
      sum.innerHTML = '';
      sum.appendChild(el('b', null, money(subtotal())));
      sum.appendChild(el('span', null, n ? n + (n === 1 ? ' item' : ' items') + ', tax added next' : 'Tap what is being bought'));
      go.disabled = !n;
    }
    go.addEventListener('click', function () { createPayment(go, err); });
    drawTiles(); drawTyped(); drawBar();
  }

  var REASONS = {
    out_of_stock: 'One of these is out of stock. Update the stock on the listing, or type the amount instead.',
    choice_needed: 'One item needs a choice picked (size or color).',
    tax_kind_needed: 'One food item still needs its "Is this food or drink?" answer on the listing, so the tax is right.',
    typed_on_food: 'On a food storefront, add the item as a listing first so the tax is right.',
    checkout_not_available: 'Card payments are switched off for this storefront. Turn them on from the Payments page.',
    tax_unavailable: 'The sales tax service did not answer. Try again in a moment.',
    checkout_unavailable: 'Stripe did not answer. Try again in a moment.',
    bad_zip: 'Check the zip code of where you are.',
    not_texas: 'That zip is not in Texas. Lokali can only take payments in Texas for now.',
    order_canceled: 'That code was closed. Make a new one.',
    prices_changed: 'A price just changed. Try again.'
  };

  function createPayment(btn, err) {
    btn.disabled = true; btn.textContent = 'Making the code\u2026'; err.textContent = '';
    var items = cartLines().map(function (it) { return { products_id: it.products_id, quantity: it.quantity, picks: it.picks }; });
    Promise.all([
      call('POST', '/checkout/take', { vendors_id: st.vid, items: items, custom: st.typed, place_zip: st.place.zip, place_label: st.place.label }),
      loadKit()
    ]).then(function (res) {
      var r = res[0];
      if (!r.ok) { err.textContent = REASONS[r.data.error] || 'Could not make the code. Try again.'; btn.disabled = false; btn.textContent = 'Show pay code'; return; }
      st.order = r.data; screenCode();
    }).catch(function () { err.textContent = 'Could not reach Lokali. Check your signal and try again.'; btn.disabled = false; btn.textContent = 'Show pay code'; });
  }

  function loadKit() {
    if (window.LokaliQR || !KIT) return Promise.resolve();
    return new Promise(function (ok) { var s = document.createElement('script'); s.src = KIT; s.async = true; s.onload = ok; s.onerror = ok; document.head.appendChild(s); });
  }

  function screenCode() {
    var o = st.order;
    var w = frame('Scan to pay', function () { cancelOrder(function () { screenPick(); }); });
    var box = el('div', 'qr');
    if (window.LokaliQR && typeof window.LokaliQR.toSvg === 'function') box.innerHTML = window.LokaliQR.toSvg(o.url, { px: 600, logo: false });
    else box.appendChild(el('p', 'sub', 'The code could not load. Use "Send a link instead".'));
    w.appendChild(box);
    w.appendChild(el('div', 'big', money(o.total_cents)));
    var rows = el('div', 'rows');
    rows.innerHTML = '<div><span>Items</span><span>' + money(o.subtotal_cents) + '</span></div>' +
      (o.tax_cents > 0 ? '<div><span>Texas sales tax, collected by Lokali</span><span>' + money(o.tax_cents) + '</span></div>' : '');
    w.appendChild(rows);
    var wait = el('div', 'wait'); wait.appendChild(el('span', 'dot')); wait.appendChild(el('span', null, 'Waiting for the customer to pay')); w.appendChild(wait);
    w.appendChild(el('p', 'sub c', 'The customer scans this with their phone camera and pays with Apple Pay, Google Pay or a card.'));

    var acts = el('div', 'acts');
    var send = el('button', 'link', 'Send a link instead'); send.type = 'button';
    var over = el('button', 'link', 'Start over'); over.type = 'button';
    acts.appendChild(send); acts.appendChild(over); w.appendChild(acts);
    var cerr = el('div', 'err c'); cerr.id = 'lkt-cerr'; w.appendChild(cerr);
    var sendBox = el('div'); w.appendChild(sendBox);
    send.addEventListener('click', function () {
      sendBox.innerHTML = '';
      var s = el('div', 'sheet');
      s.appendChild(el('p', 'sub', 'No signal for scanning, or they would rather get it by text or email? Send them this link. It works for 30 minutes.'));
      var inp = el('input'); inp.type = 'text'; inp.readOnly = true; inp.value = o.url; inp.setAttribute('aria-label', 'Pay link'); s.appendChild(inp);
      var row = el('div', 'acts'); row.style.justifyContent = 'flex-start';
      var copy = el('button', 'btn alt', 'Copy link'); copy.type = 'button';
      copy.addEventListener('click', function () { try { navigator.clipboard.writeText(o.url).then(function () { copy.textContent = 'Copied'; }, function () { inp.select(); }); } catch (e) { inp.select(); } });
      row.appendChild(copy);
      if (navigator.share) {
        var sh = el('button', 'btn alt', 'Text or email it'); sh.type = 'button';
        sh.addEventListener('click', function () { navigator.share({ title: 'Pay for your purchase', text: 'Here is the link to pay ' + money(o.total_cents) + ':', url: o.url }).catch(function () {}); });
        row.appendChild(sh);
      }
      s.appendChild(row); sendBox.appendChild(s);
    });
    over.addEventListener('click', function () { cancelOrder(function () { screenPick(); }); });
    startPoll();
  }

  function stopPoll() { if (st.poll) { clearTimeout(st.poll); st.poll = null; } }
  function startPoll() {
    stopPoll();
    var o = st.order, started = Date.now();
    (function tick() {
      st.poll = setTimeout(function () {
        if (!st.order || st.order !== o) return;
        call('GET', '/checkout/take?orders_id=' + encodeURIComponent(o.orders_id)).then(function (r) {
          if (st.order !== o) return;
          var s = r.ok && r.data.status;
          if (s === 'paid' || s === 'fulfilled' || s === 'partially_refunded') { stopPoll(); screenPaid(); return; }
          if (s === 'canceled' || Date.now() - started > 31 * 60 * 1000) { stopPoll(); screenExpired(); return; }
          tick();
        }).catch(function () { tick(); });
      }, 2500);
    })();
  }

  // The code is only dropped once Lokali confirms it is closed, so a customer can
  // never pay an old code while a new one is showing (second-opinion review 12-04).
  function cancelOrder(then) {
    var o = st.order; stopPoll();
    if (!o) { then(); return; }
    call('PATCH', '/checkout/take', { orders_id: o.orders_id, action: 'cancel' }).then(function (r) {
      if (r.ok) { st.order = null; then(); return; }
      if (r.data.error === 'not_pending') { screenPaid(r.data.status === 'canceled' ? 'gone' : null); return; }
      if (r.data.error === 'could_not_close') { screenPaid('maybe'); return; }
      cancelFailed();
    }).catch(cancelFailed);
  }
  function cancelFailed() {
    startPoll();
    var e = document.getElementById('lkt-cerr');
    if (e) e.textContent = 'Could not close this code. Check your signal and try again. Until then the customer can still pay it.';
  }

  function screenExpired() {
    st.order = null;
    var w = frame('Take a payment');
    w.appendChild(el('div', 'note', 'That code was not paid in time, so it was closed. Nothing was charged.'));
    var b = el('button', 'btn', 'Make a new code'); b.type = 'button'; b.style.marginTop = '14px';
    b.addEventListener('click', screenPick); w.appendChild(b);
  }

  function screenPaid(state) {
    var maybe = state === 'maybe';
    var o = st.order; st.order = null; stopPoll();
    if (state === 'gone') { screenExpired(); return; }
    var w = frame('Take a payment');
    var ok = el('div', 'ok');
    if (maybe) ok.style.cssText = 'background:' + SOFT + ';color:' + INK + ';';
    ok.innerHTML = maybe ? '<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>' : '<svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    w.appendChild(ok);
    w.appendChild(el('div', 'big', maybe ? 'Checking payment' : 'Paid \u00b7 ' + money(o && o.total_cents)));
    w.appendChild(el('p', 'sub c', maybe ? 'The customer may have just paid. Check your Orders page in a minute before taking another payment for the same items.' : 'Hand over the items. The order is marked done for you.'));
    var pill = el('div', 'c'); pill.appendChild(el('span', 'pill', 'They\u2019ll get a receipt and, in a few days, a review invite'));
    if (!maybe) w.appendChild(pill);
    var next = el('button', 'btn', 'Next sale'); next.type = 'button';
    var done = el('button', 'btn alt', 'Close'); done.type = 'button';
    var acts = el('div', 'acts'); acts.appendChild(next); acts.appendChild(done); w.appendChild(acts);
    next.addEventListener('click', function () { st.cart = {}; st.typed = []; screenPick(); });
    done.addEventListener('click', close);
    st.cart = {}; st.typed = [];
    if (o && !maybe) call('POST', '/checkout/fulfil', { orders_id: o.orders_id }).catch(function () {});
  }

  // ── open / close ──
  function open() {
    css();
    if (!root) { root = el('div', 'lkt'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Take a payment'); }
    document.body.appendChild(root);
    document.documentElement.style.overflow = 'hidden';
    screenLoading('Loading your items');
    load().then(function () {
      if (!st.live) { screenNotLive(); return; }
      st.place = readPlace();
      if (st.place) screenPick(); else screenPlace(screenPick);
    }).catch(function () {
      var w = frame('Take a payment'); w.appendChild(el('div', 'note', 'We could not load your storefront. Check your signal and try again.'));
    });
  }
  function close() {
    if (st.order) { cancelOrder(function () { finish(); }); return; }
    finish();
  }
  // Leaving the page while a code shows: warn, since the code stays payable for 30 minutes.
  window.addEventListener('beforeunload', function (e) { if (st.order) { e.preventDefault(); e.returnValue = ''; } });
  function finish() {
    stopPoll(); st.cart = {}; st.typed = []; st.q = '';
    if (root && root.parentNode) root.parentNode.removeChild(root);
    document.documentElement.style.overflow = '';
    try { if (window.LokaliOrders && typeof window.LokaliOrders.reload === 'function') window.LokaliOrders.reload(); } catch (e) {}
  }
  // opts.quiet (redraw 12-07): the outline version for Orders, so that page keeps one violet.
  function button(label, opts) {
    css();
    var b = el('button', 'lkt-open' + (opts && opts.quiet ? ' quiet' : ''), label || 'Take a payment'); b.type = 'button';
    b.addEventListener('click', open);
    return b;
  }

  window.LokaliTake = { open: open, button: button };
})();
