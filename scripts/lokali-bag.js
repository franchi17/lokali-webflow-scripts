/**
 * Lokali — the bag (selling 2026-12). One storefront per bag, paid in one go.
 *
 * Loaded by lokali-vendor-detail.js (item pages) and lokali-heart-nav.js (every
 * page, once the bag has pieces in it); same pinned version, sibling file. Exposes
 * window.LokaliBag = { add(entry), open(), count() }.
 *
 * The bag lives in this browser only (localStorage 'lokali_bag_v1'). Nothing in
 * it is a price the server trusts: the drawer asks checkout/bag/quote for the
 * real lines, shipping, Texas sales tax and total, and Pay posts the pieces to
 * checkout/bag/session, which works everything out again and returns Stripe's
 * pay page. The order-confirmed page empties the bag once the order is paid.
 *
 * Look: Plus Jakarta Sans, violet + lavender, white surfaces, no black, no
 * dashed lines, soft blue focus glow (brand guide 2026-11-22).
 */
(function () {
  'use strict';
  if (window.LokaliBag) return;

  var KEY = 'lokali_bag_v1';
  var BASE = ((window.LOKALI_BILLING_BASE ? String(window.LOKALI_BILLING_BASE) : 'https://lokali-api.vercel.app/api/lokali')).replace(/\/$/, '');
  var V = '#6002EE', LAV = '#F3EBFF', INK = '#1A1829', GRAY = '#6E6A85', LINE = '#DEDAEE', ERR = '#B1006A';

  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function money(c) { var d = (Number(c) || 0) / 100; return '$' + d.toLocaleString('en-US', { minimumFractionDigits: (d % 1) ? 2 : 0, maximumFractionDigits: 2 }); }
  function load() {
    try { var b = JSON.parse(localStorage.getItem(KEY) || 'null'); if (b && Array.isArray(b.items)) return b; } catch (e) {}
    return { vendors_id: null, vendor_name: '', vendor_slug: '', items: [] };
  }
  function save(b) { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch (e) {} paintFab(); }
  // DISCOUNT CODES (2026-12): one code per shop, remembered on this device. A shop's printed
  // QR opens its storefront with ?code=MARKET10, which lands here before anything is in the bag.
  var CODE_KEY = 'lokali_bag_codes_v1';
  function cleanCode(v) { return String(v == null ? '' : v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20); }
  function codes() { try { var c = JSON.parse(localStorage.getItem(CODE_KEY) || 'null'); if (c && typeof c === 'object') return c; } catch (e) {} return {}; }
  function shopKey(b) { return b && b.vendor_slug ? String(b.vendor_slug).toLowerCase() : (b && b.vendors_id != null ? 'id:' + b.vendors_id : ''); }
  function codeFor(b) { var k = shopKey(b); return k ? cleanCode(codes()[k]) : ''; }
  function setCode(key, code) {
    if (!key) return;
    var c = codes(); if (code) c[key] = cleanCode(code); else delete c[key];
    try { localStorage.setItem(CODE_KEY, JSON.stringify(c)); } catch (e) {}
  }
  (function codeFromLink() {
    try {
      var m = /[?&]code=([^&#]+)/i.exec(window.location.search || ''); if (!m) return;
      var code = cleanCode(decodeURIComponent(m[1]));
      var slug = (window.location.pathname || '').split('/').filter(Boolean)[0] || '';
      if (code.length >= 3 && /^[a-z0-9-]+$/i.test(slug)) setCode(slug.toLowerCase(), code);
    } catch (e) {}
  })();
  function onDate(iso) { var d = new Date(String(iso) + 'T12:00:00'); return isNaN(d) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); }
  // Plain text (it goes through textContent or esc() where it is shown).
  function codeErrText(e) {
    e = e || {};
    var c = cleanCode(e.code);
    if (e.reason === 'code_ended') return c + ' ended' + (e.ended_on ? ' on ' + onDate(e.ended_on) : '') + '.';
    if (e.reason === 'code_wait') return 'Too many codes were tried from this connection. Try ' + c + ' again in an hour.';
    if (e.reason === 'code_min') return 'Add ' + money(e.need_cents) + ' more to use ' + c + '.';
    return "That code isn't one of this shop's. Check the spelling.";
  }

  function pieces(b) { return b.items.reduce(function (s, i) { return s + (Number(i.quantity) || 0); }, 0); }
  function lineKey(pid, picks) {
    var k = Object.keys(picks || {}).sort().map(function (g) { return g.toLowerCase() + '=' + String(picks[g]).toLowerCase(); }).join('|');
    return pid + '#' + k;
  }

  // ---------- styles ----------
  function css() {
    if (document.getElementById('lk-bag-css')) return;
    var st = document.createElement('style'); st.id = 'lk-bag-css';
    st.textContent =
      '#lk-bag-fab,#lk-bag,#lk-bag *{font-family:"Plus Jakarta Sans",system-ui,-apple-system,sans-serif;box-sizing:border-box;}' +
      '#lk-bag-fab{position:fixed;right:16px;bottom:calc(24px + env(safe-area-inset-bottom));z-index:62;display:none;align-items:center;gap:8px;min-height:48px;padding:0 18px;border:0;border-radius:999px;background:' + V + ';color:#fff;font-size:15px;font-weight:700;box-shadow:0 10px 30px rgba(96,2,238,.28);cursor:pointer;}' +
      '#lk-bag-fab b{background:#fff;color:' + V + ';border-radius:999px;min-width:24px;height:24px;display:inline-flex;align-items:center;justify-content:center;font-size:13px;padding:0 6px;}' +
      'body.lk-has-bar #lk-bag-fab{bottom:calc(84px + env(safe-area-inset-bottom));}' +
      // The back-to-top arrow (z 150) sat on the Pay button (experience test 2026-12-05).
      'html.lk-bag-open #lok-totop{display:none!important;}' +
      '#lk-bag-scrim{position:fixed;inset:0;background:rgba(74,71,97,.35);z-index:70;display:none;}' +
      '#lk-bag{position:fixed;top:0;right:0;bottom:0;width:min(440px,100vw);background:#fff;z-index:71;display:none;flex-direction:column;color:' + INK + ';box-shadow:-12px 0 40px rgba(26,24,41,.12);}' +
      '@media (max-width:640px){#lk-bag{top:auto;left:0;width:100vw;max-height:92vh;border-radius:22px 22px 0 0;}}' +
      '#lk-bag .lb-top{display:flex;align-items:center;justify-content:space-between;padding:18px 20px 10px;border-bottom:1px solid #EEEDF6;}' +
      '#lk-bag h2{font-size:18px;font-weight:700;margin:0;line-height:1.3;}#lk-bag .lb-sub{font-size:13px;color:' + GRAY + ';margin-top:2px;}' +
      '#lk-bag .lb-close{background:' + LAV + ';border:0;border-radius:999px;width:40px;height:40px;font-size:20px;color:' + V + ';cursor:pointer;}' +
      '#lk-bag .lb-body{overflow:auto;padding:8px 20px 16px;flex:1;}' +
      '#lk-bag .lb-line{display:flex;gap:12px;padding:12px 0;border-bottom:1px solid #EEEDF6;}' +
      '#lk-bag .lb-line img,#lk-bag .lb-line .lb-ph{width:64px;height:64px;border-radius:14px;object-fit:cover;background:' + LAV + ';flex:0 0 auto;}' +
      '#lk-bag .lb-name{font-weight:700;font-size:15px;line-height:1.3;}#lk-bag .lb-picks{font-size:13px;color:' + GRAY + ';margin-top:2px;}' +
      '#lk-bag .lb-qty{display:flex;align-items:center;gap:6px;margin-top:8px;}' +
      '#lk-bag .lb-qty button{width:36px;height:36px;border-radius:999px;border:1px solid ' + LINE + ';background:#fff;color:' + V + ';font-size:18px;font-weight:700;cursor:pointer;}' +
      '#lk-bag .lb-qty span{min-width:22px;text-align:center;font-weight:700;}#lk-bag .lb-qty .lb-rm{width:auto;height:auto;margin-left:8px;background:none;border:0;font-weight:500;color:' + GRAY + ';font-size:13px;text-decoration:underline;cursor:pointer;}' +
      '#lk-bag .lb-price{margin-left:auto;font-weight:700;font-size:15px;white-space:nowrap;}' +
      '#lk-bag .lb-h3{font-size:14px;font-weight:700;margin:18px 0 6px;}' +
      '#lk-bag .lb-way{display:flex;align-items:center;gap:10px;padding:11px 12px;border:1px solid ' + LINE + ';border-radius:14px;margin:6px 0;cursor:pointer;min-height:48px;font-size:15px;}' +
      '#lk-bag .lb-way.on{border-color:' + V + ';background:' + LAV + ';}#lk-bag .lb-way input{accent-color:' + V + ';margin:0;}#lk-bag .lb-way small{margin-left:auto;color:' + GRAY + ';font-size:13px;}' +
      '#lk-bag .lb-zip{display:flex;gap:8px;margin:8px 0 4px;}#lk-bag .lb-zip input{font-size:16px;padding:10px 12px;border:1px solid ' + LINE + ';border-radius:12px;width:130px;min-height:46px;color:' + INK + ';}' +
      '#lk-bag .lb-zip button{font-size:14px;font-weight:700;border:1px solid ' + V + ';color:' + V + ';background:#fff;border-radius:12px;min-height:46px;padding:0 14px;cursor:pointer;}' +
      '#lk-bag input:focus,#lk-bag button:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(80,150,255,.35);}' +
      '#lk-bag .lb-note{font-size:13px;color:' + GRAY + ';line-height:1.5;margin-top:6px;}' +
      '#lk-bag .lb-sum{background:' + LAV + ';border-radius:16px;padding:12px 16px;margin-top:18px;font-size:15px;}' +
      '#lk-bag .lb-sum div{display:flex;justify-content:space-between;padding:4px 0;}#lk-bag .lb-sum .lb-tot{font-weight:700;font-size:17px;border-top:1px solid ' + LINE + ';margin-top:6px;padding-top:8px;}' +
      '#lk-bag .lb-foot{padding:12px 20px calc(16px + env(safe-area-inset-bottom));border-top:1px solid #EEEDF6;}' +
      '#lk-bag .lb-pay{display:block;width:100%;min-height:52px;border:0;border-radius:999px;background:' + V + ';color:#fff;font-size:16px;font-weight:700;cursor:pointer;}#lk-bag .lb-pay[disabled]{opacity:.55;cursor:default;}' +
      '#lk-bag .lb-err{color:' + ERR + ';font-size:14px;margin:8px 0 0;display:none;line-height:1.4;}' +
      '#lk-bag .lb-swap{background:' + LAV + ';border-radius:14px;padding:12px 14px;margin:12px 0;font-size:14px;line-height:1.5;}' +
      '#lk-bag .lb-swap button{margin:8px 8px 0 0;min-height:40px;padding:0 14px;border-radius:999px;border:1px solid ' + V + ';background:#fff;color:' + V + ';font-weight:700;cursor:pointer;}#lk-bag .lb-swap button.lb-yes{background:' + V + ';color:#fff;}' +
      '#lk-bag .lb-code{display:flex;gap:8px;margin:8px 0 4px;}#lk-bag .lb-code input{flex:1;min-width:0;font-size:16px;padding:10px 12px;border:1px solid ' + LINE + ';border-radius:12px;min-height:46px;color:' + INK + ';text-transform:uppercase;}' +
      '#lk-bag .lb-code button{font-size:14px;font-weight:700;border:1px solid ' + V + ';color:' + V + ';background:#fff;border-radius:12px;min-height:46px;padding:0 16px;cursor:pointer;}' +
      '#lk-bag .lb-coded{display:flex;align-items:center;gap:8px;border:1px solid ' + V + ';background:' + LAV + ';border-radius:14px;padding:2px 12px;min-height:48px;font-size:15px;margin:6px 0;}' +
      '#lk-bag .lb-coded svg{flex:0 0 auto;}#lk-bag .lb-coded button{margin-left:auto;background:none;border:0;color:' + GRAY + ';font-size:13px;text-decoration:underline;cursor:pointer;min-height:44px;padding:0 4px;}' +
      '#lk-bag .lb-codeerr{color:' + ERR + ';font-size:14px;line-height:1.4;margin:4px 0 0;}' +
      '#lk-bag .lb-was{display:block;font-weight:500;font-size:13px;color:' + GRAY + ';text-decoration:line-through;text-align:right;}' +
      '#lk-bag .lb-less{color:' + V + ';font-weight:700;}' +
      '#lk-bag .lb-empty{padding:40px 0;text-align:center;color:' + GRAY + ';font-size:15px;}';
    document.head.appendChild(st);
  }

  // ---------- floating bag button ----------
  var fab = null;
  function paintFab() {
    css();
    if (!fab) {
      fab = document.createElement('button'); fab.type = 'button'; fab.id = 'lk-bag-fab';
      fab.setAttribute('aria-label', 'Open your bag');
      fab.addEventListener('click', open);
      document.body.appendChild(fab);
    }
    if (document.getElementById('vd2-bar')) document.body.classList.add('lk-has-bar');
    var n = pieces(load());
    fab.innerHTML = 'Your bag <b>' + n + '</b>';
    fab.style.display = n > 0 && !(drawer && drawer.style.display === 'flex') ? 'inline-flex' : 'none';
  }

  // ---------- drawer ----------
  var drawer = null, scrim = null;
  var state = { way: '', zip: '', service: '', quote: null, busy: false, swap: null };

  function open() {
    css();
    if (!drawer) {
      scrim = document.createElement('div'); scrim.id = 'lk-bag-scrim'; scrim.addEventListener('click', close);
      drawer = document.createElement('div'); drawer.id = 'lk-bag';
      drawer.setAttribute('role', 'dialog'); drawer.setAttribute('aria-modal', 'true'); drawer.setAttribute('aria-label', 'Your bag');
      document.body.appendChild(scrim); document.body.appendChild(drawer);
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drawer.style.display === 'flex') close(); });
    }
    scrim.style.display = 'block'; drawer.style.display = 'flex';
    document.documentElement.classList.add('lk-bag-open');
    paintFab();
    refresh();
  }
  function close() { if (drawer) { drawer.style.display = 'none'; scrim.style.display = 'none'; } document.documentElement.classList.remove('lk-bag-open'); paintFab(); }

  function itemsPayload(b) {
    return b.items.map(function (i) { return { products_id: i.products_id, quantity: i.quantity, picks: i.picks || {} }; });
  }

  function post(path, body) {
    var headers = { 'Content-Type': 'application/json' };
    var tokenP = (window.LokaliAuth && typeof window.LokaliAuth.token === 'function')
      ? Promise.resolve().then(function () { return window.LokaliAuth.token(); }).catch(function () { return null; }) : Promise.resolve(null);
    return tokenP.then(function (jwt) {
      if (jwt && path.indexOf('/session') > 0) headers.Authorization = 'Bearer ' + jwt;
      return fetch(BASE + path, { method: 'POST', headers: headers, body: JSON.stringify(body) });
    }).then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { ok: res.ok, data: d || {} }; }); });
  }

  function nameOf(b, pid) { for (var i = 0; i < b.items.length; i++) if (b.items[i].products_id === pid) return b.items[i].name; return 'One piece'; }

  function errText(d, b) {
    var code = d.error || '';
    var who = d.products_id ? nameOf(b, d.products_id) : 'One piece';
    if (code === 'tax_kind_needed') return who + ' cannot be paid by card yet: the shop still has to finish setting it up. Use Inquire on the piece, or remove it to keep going.';
    if (code === 'out_of_stock') return (d.group ? who + ' in ' + d.group : who) + ': only ' + (d.available || 0) + ' left. Lower the number to keep going.';
    if (code === 'choice_needed') return who + ' needs a choice (' + (d.group || 'an option') + '). Remove it and add it again from its page.';
    if (code === 'product_not_available' || code === 'not_priced') return who + ' is no longer for sale. Remove it to keep going.';
    if (code === 'one_shop_per_bag') return 'A bag holds pieces from one shop. Remove the others to keep going.';
    if (code === 'fulfilment_not_offered') return 'Not every piece can be had that way. Pick another way, or remove the piece that cannot.';
    if (code === 'bad_zip') return 'Type the 5-digit zip code it goes to.';
    if (code === 'ship_choice_gone') return 'That shipping price just changed. Tap See prices again.';
    if (code === 'code_not_applied') return codeErrText(d.code_error) + ' Take the code off or fix it, then tap Pay again.';
    if (code === 'prices_changed') return 'A price just changed. Check the bag and tap Pay again.';
    if (code === 'rate_limited') return 'Too many tries from this connection. Wait a minute and try again.';
    if (code === 'checkout_not_available') return 'This shop is not taking card payments right now. Use Inquire on the piece instead.';
    if (code === 'quote_unavailable') return 'Shipping prices are not answering right now. Try again in a moment, or pick pickup.';
    return 'Something did not work. Try again in a moment, or use Inquire on the piece.';
  }

  function refresh() {
    var b = load();
    if (!b.items.length) { state.quote = null; paint(); return; }
    var body = { items: itemsPayload(b) };
    var code = codeFor(b); if (code) body.code = code;
    if (state.way) body.fulfilment = state.way;
    if (state.way && state.way !== 'pickup' && state.zip) { body.zip = state.zip; if (state.way === 'shipping' && state.service) body.ship_service = state.service; }
    state.busy = true; paint();
    post('/checkout/bag/quote', body).then(function (r) {
      state.busy = false;
      if (!r.ok) { state.quote = { error: r.data }; paint(); return; }
      var q = r.data;
      state.quote = q;
      var ways = q.ways || {};
      var avail = ['pickup', 'delivery', 'shipping'].filter(function (k) { return ways[k]; });
      if (!state.way || avail.indexOf(state.way) < 0) {
        state.way = avail[0] || '';
        if (state.way) { refresh(); return; }
      }
      if (q.ship_service) state.service = q.ship_service;
      paint();
    }).catch(function () { state.busy = false; state.quote = { error: {} }; paint(); });
  }

  function paint() {
    if (!drawer) return;
    var b = load(), q = state.quote || {};
    var h = '<div class="lb-top"><div><h2>Your bag</h2>' + (b.vendor_name ? '<div class="lb-sub">from ' + esc(b.vendor_name) + '</div>' : '') + '</div>' +
      '<button type="button" class="lb-close" aria-label="Close the bag">&times;</button></div><div class="lb-body">';
    if (state.swap) {
      h += '<div class="lb-swap">Your bag has pieces from <b>' + esc(b.vendor_name) + '</b>. A bag holds one shop, so the vendor can pack it all together.' +
        '<br><button type="button" class="lb-yes" data-swap="new">Start a new bag</button><button type="button" data-swap="keep">Keep my bag</button></div>';
    }
    if (!b.items.length) {
      h += '<div class="lb-empty">Your bag is empty.</div></div>';
      drawer.innerHTML = h; wire(); return;
    }
    var lines = (q.lines || []);
    b.items.forEach(function (it, idx) {
      var ql = lines[idx];
      var picks = it.picks_text || Object.keys(it.picks || {}).map(function (g) { return it.picks[g]; }).join(', ');
      h += '<div class="lb-line">' + (it.image ? '<img src="' + esc(it.image) + '" alt="">' : '<div class="lb-ph"></div>') +
        '<div style="flex:1;min-width:0;"><div class="lb-name">' + esc(it.name) + '</div>' + (picks ? '<div class="lb-picks">' + esc(picks) + '</div>' : '') +
        '<div class="lb-qty"><button type="button" data-q="-1" data-i="' + idx + '" aria-label="One fewer">&minus;</button><span>' + it.quantity + '</span>' +
        '<button type="button" data-q="1" data-i="' + idx + '" aria-label="One more">+</button><button type="button" class="lb-rm" data-rm="' + idx + '">Remove</button></div></div>' +
        '<div class="lb-price">' + (function () {
          var full = ql ? ql.line_cents : it.unit_cents * it.quantity;
          var off = (q.line_sale_cents && q.line_sale_cents[idx]) || 0;
          return off > 0 ? money(full - off) + '<span class="lb-was">' + money(full) + '</span>' : money(full);
        })() + '</div></div>';
    });
    var ways = q.ways || {};
    var opts = [];
    if (ways.pickup) opts.push({ k: 'pickup', t: 'Pickup', s: 'free' });
    if (ways.delivery) opts.push({ k: 'delivery', t: 'Local delivery', s: 'free' });
    if (ways.shipping) opts.push({ k: 'shipping', t: 'Ship it to me', s: ways.live_shipping ? 'price by zip code' : (q.flat_shipping_cents != null ? money(q.flat_shipping_cents) + ', one package' : '') });
    if (opts.length) {
      h += '<div class="lb-h3">How you get it</div>';
      opts.forEach(function (o) {
        h += '<label class="lb-way' + (state.way === o.k ? ' on' : '') + '"><input type="radio" name="lk-way" value="' + o.k + '"' + (state.way === o.k ? ' checked' : '') + '> ' + o.t + '<small>' + esc(o.s) + '</small></label>';
      });
      var pd = q.pickup_days, sd = q.ship_days;
      // Texas taxes a delivered bag at the shopper's address (Rule 3.334(k)(5)),
      // so local delivery asks for the zip too when Lokali collects the tax.
      if (state.way === 'delivery' && q.tax_by_lokali) {
        h += '<div class="lb-zip"><input id="lk-zip" inputmode="numeric" maxlength="5" autocomplete="postal-code" placeholder="Zip code" value="' + esc(state.zip) + '" aria-label="Zip code it is delivered to"><button type="button" id="lk-zipgo">Use this zip</button></div>';
      }
      if (state.way === 'pickup' || state.way === 'delivery') {
        h += '<div class="lb-note">' + (pd ? 'Ready within ' + pd + ' day' + (pd === 1 ? '' : 's') + '. ' : '') + esc(b.vendor_name || 'The vendor') + ' will be in touch to arrange it' + (q.area ? ' (' + esc(q.area) + ')' : '') + '.</div>';
      }
      if (state.way === 'shipping') {
        var needZip = ways.live_shipping || q.tax_by_lokali;
        if (needZip) {
          h += '<div class="lb-zip"><input id="lk-zip" inputmode="numeric" maxlength="5" autocomplete="postal-code" placeholder="Zip code" value="' + esc(state.zip) + '" aria-label="Zip code it ships to"><button type="button" id="lk-zipgo">' + (ways.live_shipping ? 'See prices' : 'Use this zip') + '</button></div>';
        }
        if (q.ship_choices && q.ship_choices.length) {
          q.ship_choices.forEach(function (c) {
            var on = c.service === state.service;
            h += '<label class="lb-way' + (on ? ' on' : '') + '"><input type="radio" name="lk-rate" value="' + esc(c.service) + '"' + (on ? ' checked' : '') + '> ' + esc(c.name) +
              '<small>' + (c.days_text ? esc(c.days_text) + ', ' : '') + money(c.cents) + '</small></label>';
          });
        }
        h += '<div class="lb-note">Everything ships together in one package' + (sd ? ', within ' + sd + ' day' + (sd === 1 ? '' : 's') : '') + '. You type the full address on the payment page.</div>';
      }
    }
    // codes_on: the discount part of the database answered. Without it the box stays hidden.
    if (q.subtotal_cents != null && q.codes_on === true) {
      h += '<div class="lb-h3">Have a code?</div>';
      if (q.code) {
        h += '<div class="lb-coded"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="' + V + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>' +
          '<span><b>' + esc(q.code.code) + '</b> &middot; ' + (q.code.percent_off ? Number(q.code.percent_off) + '% off' : money(q.code.amount_off_cents) + ' off') + ' added</span>' +
          '<button type="button" id="lk-code-rm">Remove</button></div>';
      } else {
        h += '<div class="lb-code"><input id="lk-code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" placeholder="Type it here" value="' + esc(codeFor(b)) + '" aria-label="Discount code"><button type="button" id="lk-code-go">Use code</button></div>';
        if (q.code_error) h += '<div class="lb-codeerr" role="alert">' + esc(codeErrText(q.code_error)) + '</div>';
      }
    }
    if (q.return_policy) h += '<div class="lb-note"><b style="color:' + INK + ';">Returns:</b> ' + esc(q.return_policy) + '</div>';
    if (q.subtotal_cents != null) {
      h += '<div class="lb-sum"><div><span>Pieces (' + (q.pieces || pieces(b)) + ')</span><span>' + money(q.subtotal_cents) + '</span></div>';
      if (q.sale && q.sale.cents) h += '<div><span>' + esc(q.sale.name) + ', ' + Number(q.sale.percent_off) + '% off</span><span class="lb-less">&minus;' + money(q.sale.cents) + '</span></div>';
      if (q.code && q.code.cents) h += '<div><span>Code ' + esc(q.code.code) + '</span><span class="lb-less">&minus;' + money(q.code.cents) + '</span></div>';
      if (q.shipping_cents) h += '<div><span>Shipping</span><span>' + money(q.shipping_cents) + '</span></div>';
      if (q.tax_by_lokali) {
        h += '<div><span>Texas sales tax</span><span>' + (q.tax_cents != null && !q.needs_zip ? money(q.tax_cents) : 'with your zip') + '</span></div>';
      }
      h += '<div class="lb-tot"><span>Total</span><span>' + (q.total_cents != null && !q.needs_zip ? money(q.total_cents) : money(q.subtotal_cents - (q.discount_cents || 0)) + ' +') + '</span></div></div>';
      if (q.tax_by_lokali) h += '<div class="lb-note">Lokali collects and pays the Texas sales tax for the shop.</div>';
    }
    h += '<div class="lb-err" id="lk-err"></div></div>';
    var ready = !state.busy && q.total_cents != null && !q.needs_zip && !q.error && (state.way !== 'shipping' || !ways.live_shipping || !!state.service);
    h += '<div class="lb-foot"><button type="button" class="lb-pay" id="lk-pay"' + (ready ? '' : ' disabled') + '>' +
      (state.busy ? 'Working it out...' : (ready ? 'Pay ' + money(q.total_cents) : (state.way === 'shipping' || state.way === 'delivery' && q.needs_zip ? 'Add your zip code to pay' : 'Pay'))) + '</button>' +
      '<div class="lb-note" style="text-align:center;">Secure card payment by Stripe. Lokali never sees your card.</div></div>';
    drawer.innerHTML = h;
    wire();
    if (q.error) showErr(errText(q.error, b));
  }

  function showErr(t) { var e = drawer && drawer.querySelector('#lk-err'); if (e) { e.textContent = t; e.style.display = 'block'; } }

  function wire() {
    drawer.querySelector('.lb-close').addEventListener('click', close);
    drawer.querySelectorAll('[data-swap]').forEach(function (bt) {
      bt.addEventListener('click', function () {
        var s = state.swap; state.swap = null;
        if (bt.getAttribute('data-swap') === 'new' && s) {
          save({ vendors_id: s.vendors_id, vendor_name: s.vendor_name || '', vendor_slug: s.vendor_slug || '', items: [] });
          state.way = ''; state.zip = ''; state.service = '';
          addNow(s);
        } else refresh();
      });
    });
    drawer.querySelectorAll('[data-q]').forEach(function (bt) {
      bt.addEventListener('click', function () {
        var b = load(), i = Number(bt.getAttribute('data-i')), it = b.items[i]; if (!it) return;
        it.quantity = Math.max(1, Math.min(20, it.quantity + Number(bt.getAttribute('data-q'))));
        if (pieces(b) > 20) { it.quantity -= 1; showErr('A bag holds up to 20 pieces.'); return; }
        save(b); refresh();
      });
    });
    drawer.querySelectorAll('[data-rm]').forEach(function (bt) {
      bt.addEventListener('click', function () { var b = load(); b.items.splice(Number(bt.getAttribute('data-rm')), 1); if (!b.items.length) { b.vendors_id = null; b.vendor_name = ''; b.vendor_slug = ''; } save(b); refresh(); });
    });
    drawer.querySelectorAll('input[name="lk-way"]').forEach(function (r) { r.addEventListener('change', function () { state.way = r.value; state.service = ''; refresh(); }); });
    drawer.querySelectorAll('input[name="lk-rate"]').forEach(function (r) { r.addEventListener('change', function () { state.service = r.value; refresh(); }); });
    var zi = drawer.querySelector('#lk-zip'), zg = drawer.querySelector('#lk-zipgo');
    function useZip() {
      var z = (zi.value || '').replace(/\D/g, '').slice(0, 5);
      if (z.length !== 5) { showErr('Type the 5-digit zip code.'); return; }
      state.zip = z; state.service = ''; refresh();
    }
    if (zg) zg.addEventListener('click', useZip);
    if (zi) zi.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); useZip(); } });
    var ci = drawer.querySelector('#lk-code'), cg = drawer.querySelector('#lk-code-go'), cr = drawer.querySelector('#lk-code-rm');
    function useCode() {
      var c = cleanCode(ci.value);
      if (c.length < 3) { setCode(shopKey(load()), ''); showErr('Type the code as it is printed.'); return; }
      setCode(shopKey(load()), c); refresh();
    }
    if (cg) cg.addEventListener('click', useCode);
    if (ci) ci.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); useCode(); } });
    if (cr) cr.addEventListener('click', function () { setCode(shopKey(load()), ''); refresh(); });
    var pay = drawer.querySelector('#lk-pay');
    if (pay) pay.addEventListener('click', payNow);
  }

  function payNow() {
    var b = load(); if (!b.items.length || state.busy) return;
    var pay = drawer.querySelector('#lk-pay');
    pay.disabled = true; pay.textContent = 'One moment';
    var body = { items: itemsPayload(b), fulfilment: state.way, return_url: window.location.href };
    if (state.way && state.way !== 'pickup' && state.zip) body.ship_zip = state.zip;
    if (state.way === 'shipping' && state.service) body.ship_service = state.service;
    // Only a code the bag is showing as added goes to the payment page.
    if (state.quote && state.quote.code && state.quote.code.code) body.code = state.quote.code.code;
    post('/checkout/bag/session', body).then(function (r) {
      if (r.ok && r.data.url) {
        if (window.LokaliAPI && window.LokaliAPI.leads && b.vendors_id != null) {
          try { window.LokaliAPI.leads.trackEvent(b.vendors_id, 'buy_lokali', 'product', { kind: 'bag', pieces: pieces(b) }); } catch (e) {}
        }
        window.location.assign(r.data.url); return;
      }
      showErr(errText(r.data, b));
      if (r.data.error === 'prices_changed' || r.data.error === 'ship_choice_gone' || r.data.error === 'code_not_applied') refresh();
      else { pay.disabled = false; pay.textContent = 'Pay'; }
    }).catch(function () { showErr(errText({}, b)); pay.disabled = false; pay.textContent = 'Pay'; });
  }

  // ---------- adding ----------
  function addNow(e) {
    var b = load();
    // An empty bag belongs to no shop: the first piece decides (2026-12-08: an emptied bag kept the last shop's name).
    if (!b.items.length || !b.vendors_id) { b.vendors_id = e.vendors_id; b.vendor_name = e.vendor_name || ''; b.vendor_slug = e.vendor_slug || ''; }
    var k = lineKey(e.products_id, e.picks);
    var found = null;
    b.items.forEach(function (i) { if (lineKey(i.products_id, i.picks) === k) found = i; });
    var q = Math.max(1, Math.min(20, Number(e.quantity) || 1));
    if (pieces(b) + q > 20) q = Math.max(0, 20 - pieces(b));
    if (q < 1) { open(); showErr('A bag holds up to 20 pieces.'); return; }
    if (found) found.quantity = Math.min(20, found.quantity + q);
    else b.items.push({ products_id: e.products_id, name: e.name || 'Item', image: e.image || '', unit_cents: e.unit_cents || 0, picks: e.picks || {}, picks_text: e.picks_text || '', quantity: q });
    save(b);
    open();
  }

  function add(e) {
    if (!e || !e.products_id) return;
    var b = load();
    if (b.items.length && b.vendors_id && e.vendors_id && String(b.vendors_id) !== String(e.vendors_id)) {
      state.swap = e; open(); return;
    }
    addNow(e);
  }

  window.LokaliBag = { add: add, open: open, count: function () { return pieces(load()); }, repaint: paintFab };
  // The receipt page empties the bag after a payment: redraw the bubble when it says so.
  window.addEventListener('lokali:bag-changed', paintFab);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', paintFab); else paintFab();
})();
