/**
 * Lokali — ORDER HELP on the shopper's order (stage 1).
 * F 2026-12-05 "okay approve everything" (mockup https://claude.ai/artifact/Qghm7yVEz2BNceeqUqQZ35);
 * F 2026-12-06 "7 days, as the terms say" for "Ask Lokali for help".
 *
 * Loaded on demand by lokali-account.js (My orders) and lokali-order-confirmed.js
 * (the receipt page, for shoppers who paid without an account). It adds to an
 * order card that already exists:
 *   - the steps (Paid, Getting ready, Shipped / Picked up / Delivered)
 *   - "Track this package" (only when Lokali bought the label, so Lokali knows the link)
 *   - the vendor's return rule, in the vendor's own words, as it was at the sale
 *   - "Something wrong with this order?" -> a short form (5 choices, own words,
 *     one optional photo) that goes to the vendor
 *   - what happened next: sent, answered, sorted, refunded, and after 7 days
 *     with no vendor answer, "Ask Lokali for help"
 *
 * Data: POST {BASE}/order-help (lokali-api): list | send | ask_lokali. The caller is the signed-in
 * shopper (JWT) or, on the receipt page, the order's own Stripe session id.
 * Nothing here moves money and no text promises a refund.
 *
 * window.LokaliOrderHelp = { load(opts) -> Promise<{id: extra}>, decorate(host, order, extra, opts) }
 *   opts = { sessionId?: 'cs_...' }   (omit when signed in)
 *   order = { id, product_name, vendor_name, status, fulfilment, paid_at, total_cents, refunded_cents }
 */
(function () {
  'use strict';
  if (window.LokaliOrderHelp) return;

  var BASE = ((window.LOKALI_BILLING_BASE ? String(window.LOKALI_BILLING_BASE) : 'https://lokali-api.vercel.app/api/lokali')).replace(/\/$/, '');
  var FONT = '"Plus Jakarta Sans",-apple-system,sans-serif';
  var INK = '#1A1829', DUSK = '#4A4761', GRAY = '#6E6A85', VIOLET = '#6002EE', VIOLET_L = '#F3EBFF', VIOLET_B = '#E5D4FD', SNOW = '#F7F6FC', GREEN = '#1D6A45', GREEN_L = '#EAFAF2', PINK = '#B1006A';

  // Lucide icons (lucide.dev, ISC), copied as they ship. Never hand-drawn.
  var ICO = {
    truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
    buoy: '<circle cx="12" cy="12" r="10"/><path d="m4.93 4.93 4.24 4.24"/><path d="m14.83 9.17 4.24-4.24"/><path d="m14.83 14.83 4.24 4.24"/><path d="m9.17 14.83-4.24 4.24"/><circle cx="12" cy="12" r="4"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    camera: '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    done: '<circle cx="12" cy="12" r="10"/><path d="m16 9-5.5 5.5L8 12"/>'
  };
  function ico(name, size) { return '<svg width="' + (size || 18) + '" height="' + (size || 18) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;">' + ICO[name] + '</svg>'; }

  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function day(iso) { var d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  function money(c) { var d = (Number(c) || 0) / 100; return '$' + d.toLocaleString('en-US', { minimumFractionDigits: (d % 1) ? 2 : 0, maximumFractionDigits: 2 }); }
  function httpsUrl(v) { var s = String(v == null ? '' : v).trim(); return /^https:\/\//i.test(s) ? s : ''; }

  function css() {
    if (document.getElementById('lok-oh-css')) return;
    var s = document.createElement('style'); s.id = 'lok-oh-css';
    s.textContent =
      '.oh,.oh-back{font-family:' + FONT + ';color:' + INK + ';}.oh *,.oh-back *{box-sizing:border-box;font-family:inherit;}' +
      '.oh{margin-top:12px;}' +
      '.oh-steps{display:flex;gap:6px;margin:0 0 12px;padding:0;list-style:none;}' +
      '.oh-steps li{flex:1;min-width:0;font-size:12px;font-weight:700;line-height:1.3;color:' + GRAY + ';display:flex;flex-direction:column;gap:5px;}' +
      '.oh-steps li i{display:flex;align-items:center;gap:6px;font-style:normal;}' +
      '.oh-steps li i:after{content:"";flex:1;height:2px;border-radius:2px;background:#DEDAEE;}.oh-steps li:last-child i:after{display:none;}' +
      '.oh-steps b{width:22px;height:22px;border-radius:50%;border:2px solid #DEDAEE;background:#fff;display:flex;align-items:center;justify-content:center;flex:none;color:#fff;}' +
      '.oh-steps li.on{color:' + INK + ';}.oh-steps li.on b{background:' + GREEN + ';border-color:' + GREEN + ';}.oh-steps li.on i:after{background:' + GREEN + ';}' +
      '.oh-steps small{display:block;font-weight:600;color:' + GRAY + ';font-size:12px;}' +
      '.oh-box{background:' + SNOW + ';border-radius:12px;padding:10px 12px;margin:0 0 8px;font-size:14px;line-height:1.5;color:' + DUSK + ';overflow-wrap:anywhere;}' +
      '.oh-box b{display:block;font-size:13px;color:' + INK + ';margin-bottom:1px;}' +
      '.oh-box.v{background:' + VIOLET_L + ';}.oh-box.g{background:' + GREEN_L + ';}' +
      '.oh-pill{display:inline-flex;align-items:center;gap:6px;font-size:12px;font-weight:700;padding:5px 10px;border-radius:999px;margin:0 0 8px;background:' + VIOLET_L + ';color:' + VIOLET + ';}' +
      '.oh-pill.g{background:' + GREEN_L + ';color:' + GREEN + ';}' +
      '.oh-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:46px;padding:0 16px;border-radius:999px;border:1px solid ' + VIOLET + ';background:' + VIOLET + ';color:#fff;font-size:15px;font-weight:700;cursor:pointer;text-decoration:none;margin:0 0 8px;}' +
      '.oh-btn.quiet{background:#fff;color:' + VIOLET + ';border-color:' + VIOLET_B + ';}.oh-btn[disabled]{opacity:.6;cursor:default;}' +
      '.oh-btn:focus-visible,.oh-opt:focus-within,.oh-x:focus-visible,.oh-photo:focus-within{outline:3px solid #C9A9FB;outline-offset:2px;}' +
      '.oh-err{font-size:13px;line-height:1.45;color:' + PINK + ';margin:0 0 8px;}' +
      '.oh-back{position:fixed;inset:0;z-index:2147483000;background:rgba(74,71,97,.45);display:flex;align-items:flex-end;justify-content:center;}' +
      '.oh-sheet{background:#fff;width:100%;max-width:520px;max-height:92vh;overflow:auto;border-radius:20px 20px 0 0;padding:18px 18px 22px;-webkit-overflow-scrolling:touch;}' +
      '@media(min-width:640px){.oh-back{align-items:center;padding:24px;}.oh-sheet{border-radius:20px;}}' +
      '@media(min-width:640px){.oh-row{display:flex;gap:8px;}.oh-row>.oh-btn{flex:1;}}' +
      '.oh-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;margin:0 0 12px;}' +
      '.oh-head h2{font-size:19px;font-weight:700;margin:0;color:' + INK + ';}.oh-head p{font-size:13px;color:' + GRAY + ';margin:2px 0 0;line-height:1.4;}' +
      '.oh-x{width:44px;height:44px;border-radius:50%;border:0;background:' + SNOW + ';color:' + DUSK + ';display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none;}' +
      '.oh-opt{display:flex;align-items:flex-start;gap:10px;min-height:48px;padding:12px;border:1px solid #DEDAEE;border-radius:12px;margin:0 0 8px;font-size:15px;font-weight:600;cursor:pointer;line-height:1.35;}' +
      '.oh-opt input{width:20px;height:20px;margin:0;accent-color:' + VIOLET + ';flex:none;}.oh-opt.on{border-color:' + VIOLET + ';background:#FCFAFF;}' +
      '.oh-opt small{display:block;font-weight:500;font-size:13px;color:' + GRAY + ';margin-top:2px;overflow-wrap:anywhere;}' +
      '.oh-lab{display:block;font-size:14px;font-weight:700;margin:14px 0 6px;color:' + INK + ';}' +
      '.oh-sheet textarea,.oh-sheet select{width:100%;font-size:16px;line-height:1.45;padding:11px 12px;border:1px solid #DEDAEE;border-radius:12px;color:' + INK + ';background:#fff;}' +
      '.oh-sheet textarea{min-height:96px;resize:vertical;}' +
      '.oh-photo{display:flex;align-items:center;gap:10px;min-height:48px;padding:10px 12px;border:1px dashed ' + VIOLET_B + ';border-radius:12px;margin:10px 0 0;font-size:15px;font-weight:700;color:' + VIOLET + ';cursor:pointer;position:relative;}' +
      '.oh-photo small{font-weight:600;color:' + GRAY + ';font-size:13px;margin-left:auto;}.oh-photo input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;}' +
      '.oh-thumb{display:flex;align-items:center;gap:10px;margin:10px 0 0;font-size:14px;color:' + DUSK + ';}.oh-thumb img{width:64px;height:64px;border-radius:12px;object-fit:cover;}' +
      '.oh-thumb button{border:0;background:none;color:' + VIOLET + ';font-weight:700;font-size:14px;min-height:44px;cursor:pointer;padding:0 6px;}' +
      '.oh-fine{font-size:13px;line-height:1.5;color:' + GRAY + ';margin:6px 0 0;}' +
      '.oh-seen{display:block;max-width:160px;border-radius:12px;margin-top:8px;}';
    document.head.appendChild(s);
  }

  // ── server ────────────────────────────────────────────────────────────────
  function jwt() {
    var A = window.LokaliAuth;
    if (!A || typeof A.token !== 'function') return Promise.resolve(null);
    return Promise.resolve().then(function () { return A.token(); }).catch(function () { return null; });
  }
  function call(method, opts, body) {
    var sid = opts && opts.sessionId;
    return (sid ? Promise.resolve(null) : jwt()).then(function (t) {
      if (!sid && !t) throw new Error('not signed in');
      var h = { 'Content-Type': 'application/json' };
      if (t) h.Authorization = 'Bearer ' + t;
      body = body || { action: 'list' };
      if (sid) body.session_id = sid;
      return fetch(BASE + '/order-help', { method: 'POST', headers: h, body: JSON.stringify(body) });
    }).then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { ok: res.ok, status: res.status, data: d || {} }; }); });
  }
  function load(opts) {
    return call('GET', opts).then(function (r) {
      var m = {};
      if (r.ok && Array.isArray(r.data.orders)) r.data.orders.forEach(function (x) { m[x.id] = x; });
      return m;
    }).catch(function () { return {}; });
  }

  // ── what the choices are called ───────────────────────────────────────────
  function reasons(order) {
    var noBox = order.fulfilment === 'pickup' || order.fulfilment === 'in_person';
    return [['damaged', 'It arrived damaged'], ['wrong_item', "It's not what I ordered"], ['not_arrived', noBox ? "I couldn't pick it up" : "It hasn't arrived"], ['return', "I'd like to return it"], ['other', 'Something else']];
  }
  function gotWord(order) { return order.fulfilment === 'shipping' ? 'Shipped' : order.fulfilment === 'delivery' ? 'Delivered' : order.fulfilment === 'in_person' ? 'Handed over' : 'Picked up'; }

  // A phone photo is several MB; shrink it here so it uploads on a weak signal.
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var max = 1600, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
          var cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          URL.revokeObjectURL(url);
          resolve(cv.toDataURL('image/jpeg', 0.82));
        } catch (e) { reject(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('unreadable')); };
      img.src = url;
    });
  }

  // ── the form ──────────────────────────────────────────────────────────────
  function openForm(order, extra, opts, onSent) {
    css();
    var vendor = order.vendor_name || 'the vendor';
    var back = el('div', 'oh-back'), sheet = el('div', 'oh-sheet');
    sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-labelledby', 'oh-title');
    var rule = String(extra.return_rule || '').trim();
    var ruleShort = rule.length > 90 ? rule.slice(0, 88) + '…' : rule;
    var items = Array.isArray(extra.items) ? extra.items : [];
    var html = '<div class="oh-head"><div><h2 id="oh-title">What happened?</h2><p>' + esc(order.product_name || '') + ' · ' + esc(vendor) + '</p></div>' +
      '<button type="button" class="oh-x" aria-label="Close">' + ico('x', 20) + '</button></div>';
    if (items.length > 1) {
      html += '<label class="oh-lab" for="oh-item" style="margin-top:0;">Which item?</label><select id="oh-item"><option value="">The whole order</option>' +
        items.map(function (it) { return '<option value="' + esc(it.id) + '">' + esc(it.name) + '</option>'; }).join('') + '</select><div style="height:12px;"></div>';
    }
    html += '<div role="radiogroup" aria-labelledby="oh-title">' + reasons(order).map(function (r) {
      return '<label class="oh-opt"><input type="radio" name="oh-reason" value="' + r[0] + '"><span>' + esc(r[1]) +
        (r[0] === 'return' && rule ? '<small>Vendor\'s rule: ' + esc(ruleShort) + '</small>' : '') + '</span></label>';
    }).join('') + '</div>' +
      '<div class="oh-box v" id="oh-rulenote" style="display:none;"></div>' +
      '<label class="oh-lab" for="oh-msg">Tell ' + esc(vendor) + ' what happened</label>' +
      '<textarea id="oh-msg" maxlength="1000"></textarea>' +
      '<label class="oh-photo">' + ico('camera', 20) + '<span>Add a photo</span><small>Optional</small><input type="file" accept="image/*" aria-label="Add a photo (optional)"></label>' +
      '<div class="oh-thumb" style="display:none;"><img alt="Your photo"><span>Photo added</span><button type="button">Remove</button></div>' +
      (extra.late ? '<div class="oh-box" style="margin-top:12px;">This order is more than ' + esc(extra.ask_within_days || 14) + ' days old. Your message still goes to ' + esc(vendor) + '. Lokali can only help with problems sent within ' + esc(extra.ask_within_days || 14) + ' days of the order.</div>' : '') +
      '<div style="height:14px;"></div><div class="oh-err" role="alert" style="display:none;"></div>' +
      '<button type="button" class="oh-btn" id="oh-send">Send to ' + esc(vendor) + '</button>' +
      '<p class="oh-fine">' + esc(vendor) + ' and Lokali can see your message and photo. The vendor answers first.' + (extra.late ? '' : ' If they don\'t, Lokali can help.') + '</p>';
    sheet.innerHTML = html;
    back.appendChild(sheet);

    var last = document.activeElement, photo = null;
    function close() { document.removeEventListener('keydown', onKey); back.remove(); document.documentElement.style.overflow = ''; try { if (last && last.focus) last.focus(); } catch (e) {} }
    function onKey(e) {
      if (e.key === 'Escape') { close(); return; }
      if (e.key !== 'Tab') return;
      var f = sheet.querySelectorAll('button,input,select,textarea'); if (!f.length) return;
      var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
    document.addEventListener('keydown', onKey);
    back.addEventListener('mousedown', function (e) { if (e.target === back) close(); });
    sheet.querySelector('.oh-x').addEventListener('click', close);

    var err = sheet.querySelector('.oh-err'), note = sheet.querySelector('#oh-rulenote');
    function fail(t) { err.textContent = t; err.style.display = t ? '' : 'none'; }
    Array.prototype.forEach.call(sheet.querySelectorAll('input[name="oh-reason"]'), function (inp) {
      inp.addEventListener('change', function () {
        Array.prototype.forEach.call(sheet.querySelectorAll('.oh-opt'), function (o) { o.classList.toggle('on', o.contains(inp) && inp.checked); });
        if (inp.value === 'return' && rule) { note.style.display = ''; note.textContent = 'You can still ask. ' + vendor + ' decides.'; }
        else note.style.display = 'none';
        fail('');
      });
    });
    var file = sheet.querySelector('.oh-photo input'), pick = sheet.querySelector('.oh-photo'), thumb = sheet.querySelector('.oh-thumb');
    file.addEventListener('change', function () {
      var f = file.files && file.files[0]; if (!f) return;
      fail('');
      shrink(f).then(function (data) { photo = data; thumb.querySelector('img').src = data; thumb.style.display = ''; pick.style.display = 'none'; },
        function () { photo = null; file.value = ''; fail('We could not read that photo. Try a different one, or send without it.'); });
    });
    thumb.querySelector('button').addEventListener('click', function () { photo = null; file.value = ''; thumb.style.display = 'none'; pick.style.display = ''; });

    var send = sheet.querySelector('#oh-send');
    send.addEventListener('click', function () {
      var picked = sheet.querySelector('input[name="oh-reason"]:checked');
      var msg = sheet.querySelector('#oh-msg').value.trim();
      if (!picked) { fail('Choose what happened.'); return; }
      if (msg.length < 3) { fail('Add a few words so ' + vendor + ' knows what happened.'); sheet.querySelector('#oh-msg').focus(); return; }
      var sel = sheet.querySelector('#oh-item');
      var body = { action: 'send', orders_id: order.id, reason: picked.value, message: msg };
      if (sel && sel.value) body.item_id = Number(sel.value);
      if (photo) body.photo = photo;
      send.disabled = true; send.textContent = 'Sending'; fail('');
      call('POST', opts, body).then(function (r) {
        if (r.ok && r.data.order) { close(); onSent(r.data.order); return; }
        var e = r.data.error;
        send.disabled = false; send.textContent = 'Send to ' + vendor;
        fail(e === 'already_open' ? 'You already sent a problem for this order. Close this box to see it.'
          : e === 'invalid_photo' || e === 'photo_failed' ? 'We could not save that photo. Remove it or try a different one.'
          : e === 'not_available' ? 'This order can no longer take a problem report here. Reply to your receipt email to reach ' + vendor + '.'
          : e === 'rate_limited' ? 'Too many tries. Wait a little and try again.'
          : 'We could not send that. Check your connection and try again.');
      }).catch(function () { send.disabled = false; send.textContent = 'Send to ' + vendor; fail('We could not send that. Check your connection and try again.'); });
    });

    document.body.appendChild(back);
    document.documentElement.style.overflow = 'hidden';
    setTimeout(function () { var f = sheet.querySelector('#oh-item') || sheet.querySelector('input[name="oh-reason"]'); try { if (f) f.focus(); } catch (e) {} }, 30);
  }

  // ── the order card additions ──────────────────────────────────────────────
  function steps(order, extra) {
    if (['paid', 'fulfilled', 'partially_refunded'].indexOf(order.status) < 0) return '';
    if (order.fulfilment === 'event' || order.fulfilment === 'deposit') return '';
    var done = order.status === 'fulfilled' || !!extra.fulfilled_at;
    function li(on, label, when) { return '<li class="' + (on ? 'on' : '') + '"><i><b>' + (on ? ico('check', 13) : '') + '</b></i><span>' + esc(label) + (when ? '<small>' + esc(when) + '</small>' : '') + (on ? '<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);"> done</span>' : '') + '</span></li>'; }
    return '<ol class="oh-steps" aria-label="Where this order stands">' + li(true, 'Paid', day(order.paid_at)) + li(true, 'Getting ready', '') + li(done, gotWord(order), done && extra.fulfilled_at ? day(extra.fulfilled_at) : '') + '</ol>';
  }

  function decorate(host, order, extra, opts) {
    if (!host || !order || !extra) return;
    css();
    opts = opts || {};
    var vendor = order.vendor_name || 'the vendor';
    host.innerHTML = '';
    var w = el('div', 'oh'); host.appendChild(w);
    var h = extra.help, html = steps(order, extra);

    // tracking: only a label Lokali bought has a link Lokali knows
    var track = httpsUrl(extra.tracking_url);
    if (track) html += '<a class="oh-btn" href="' + esc(track) + '" target="_blank" rel="noopener">' + ico('truck') + 'Track this package</a>';
    else if (order.fulfilment === 'shipping' && order.status === 'fulfilled' && !extra.lokali_label) {
      html += '<div class="oh-box"><b>Tracking</b>' + esc(vendor) + ' shipped this themselves. Reply to your receipt email to ask them for the tracking number.</div>';
    }
    if (extra.return_rule && !extra.blocked) html += '<div class="oh-box"><b>This vendor\'s return rule</b>' + esc(extra.return_rule) + '</div>';

    if (h) {
      var sent = '<div class="oh-box"><b>Sent to ' + esc(vendor) + ' on ' + esc(day(h.created_at)) + '</b>' + (h.item_name ? esc(h.item_name) + ': ' : '') + '"' + esc(h.message) + '"' + (h.has_photo ? ' With 1 photo.' : '') + '</div>';
      if (h.status === 'sorted') {
        if (h.sorted_how === 'refund') {
          html += '<span class="oh-pill g">' + ico('done', 14) + (order.status === 'refunded' ? 'Refunded ' : 'Part refunded ') + esc(day(h.sorted_at)) + '</span>' +
            '<div class="oh-box g"><b>' + (order.status === 'refunded' ? 'Your money is on its way back' : esc(money(order.refunded_cents)) + ' is on its way back') + '</b>' +
            (order.status === 'refunded' ? esc(money(order.refunded_cents)) + ' to the card you paid with.' : 'To the card you paid with.') + ' Banks usually show it within 5 to 10 business days.</div>';
        } else {
          html += '<span class="oh-pill g">' + ico('done', 14) + 'Sorted ' + esc(day(h.sorted_at)) + '</span>';
        }
        if (h.sorted_note) html += '<div class="oh-box v"><b>From ' + esc(vendor) + '</b>' + esc(h.sorted_note) + '</div>';
        else if (h.vendor_reply) html += '<div class="oh-box v"><b>From ' + esc(vendor) + '</b>' + esc(h.vendor_reply) + '</div>';
        else if (h.sorted_how !== 'refund') html += '<div class="oh-box">' + esc(vendor) + ' marked this as sorted.</div>';
      } else if (h.lokali_asked_at) {
        html += '<span class="oh-pill">' + ico('buoy', 14) + 'Lokali is helping</span>' + sent +
          '<div class="oh-box v"><b>What happens next</b>We\'ve written to ' + esc(vendor) + ' and to Lokali. Lokali will look at your order and email you.</div>';
      } else if (h.vendor_reply) {
        html += '<span class="oh-pill">' + ico('buoy', 14) + esc(vendor) + ' answered ' + esc(day(h.vendor_replied_at)) + '</span>' + sent +
          '<div class="oh-box v"><b>From ' + esc(vendor) + '</b>' + esc(h.vendor_reply) + '</div>' +
          '<div class="oh-box">To write back, reply to the email ' + esc(vendor) + '\'s answer came in.</div>';
      } else {
        html += '<span class="oh-pill">' + ico('buoy', 14) + 'Problem sent ' + esc(day(h.created_at)) + '</span>' + sent +
          '<div class="oh-box"><b>What happens next</b>We\'ve emailed ' + esc(vendor) + '. Their answer will show here and in your email.</div>';
        if (h.late) html += '<div class="oh-box">This was sent more than ' + esc(extra.ask_within_days || 14) + ' days after the order. Lokali can only help with problems sent within ' + esc(extra.ask_within_days || 14) + ' days.</div>';
        else if (h.can_ask_lokali) html += '<div class="oh-box v"><b>No answer yet</b>' + esc(vendor) + ' has not replied. We can contact them for you.</div><button type="button" class="oh-btn" data-oh="ask">' + ico('buoy') + 'Ask Lokali for help</button><div class="oh-err" role="alert" style="display:none;"></div>';
        else html += '<div class="oh-box"><b>No answer by ' + esc(day(h.ask_lokali_from)) + '?</b>From that day you can ask Lokali for help here.</div>';
      }
    }
    if (extra.can_send) html += '<button type="button" class="oh-btn quiet" data-oh="open">' + ico('buoy') + (h ? 'Something else wrong with this order?' : 'Something wrong with this order?') + '</button>';
    w.innerHTML = html;

    var open = w.querySelector('[data-oh="open"]');
    if (open) open.addEventListener('click', function () { openForm(order, extra, opts, function (fresh) { decorate(host, order, fresh, opts); }); });
    var ask = w.querySelector('[data-oh="ask"]');
    if (ask) ask.addEventListener('click', function () {
      var e = w.querySelector('.oh-err');
      ask.disabled = true; ask.lastChild.textContent = 'Asking';
      call('POST', opts, { action: 'ask_lokali', orders_id: order.id }).then(function (r) {
        if (r.ok && r.data.order) { decorate(host, order, r.data.order, opts); return; }
        ask.disabled = false; ask.lastChild.textContent = 'Ask Lokali for help';
        e.textContent = 'We could not send that. Try again, or write to support@golokali.com.'; e.style.display = '';
      }).catch(function () { ask.disabled = false; ask.lastChild.textContent = 'Ask Lokali for help'; e.textContent = 'We could not send that. Try again, or write to support@golokali.com.'; e.style.display = ''; });
    });
    if (opts.openNow && open && !opts._opened) { opts._opened = true; open.click(); }
  }

  window.LokaliOrderHelp = { load: load, decorate: decorate };
})();
