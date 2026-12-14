/**
 * Lokali — vendor dashboard "Sales and codes" page (discount codes + storefront sales).
 *
 * Load AFTER the sitewide bundle (needs window.LokaliSupabase). Self-mounting
 * into <div id="lok-sales-page"></div>; on /vendor-dashboard/sales it adopts a
 * duplicated Leads/Orders shell the way lokali-orders.js does. No-op elsewhere.
 *
 * Data (docs/supabase/patch_discounts.sql, all owner-scoped by current_vendor_id()):
 *   vendor_discounts_list()            -> { today, checkout_live, rows[] with uses / sold / given }
 *   vendor_discount_save(p jsonb)      -> { ok, id } | { ok:false, reason }
 *   vendor_discount_set_on(p_id, p_on) -> { ok } | { ok:false, reason }
 * A code is typed in the shopper's bag (lokali-bag.js); a sale lowers listed
 * prices for up to 30 days. The discount is the vendor's; Lokali's fee and the
 * sales tax are worked out on the lower price (admin_create_bag_order_discounted).
 *
 * Icons: Lucide (tag, percent, printer, pencil, plus), inline.
 */
(function () {
  'use strict';

  var SELF_SRC = (function () { try { return (document.currentScript && document.currentScript.src) || ''; } catch (e) { return ''; } })();

  var INK = '#1A1829', DUSK = '#4A4761', GRAY = '#6E6A85', VIOLET = '#6002EE', VIOLET_L = '#F3EBFF', VIOLET_B = '#E5D4FD',
      GREEN = '#1D6A45', GREEN_L = '#EAFAF2', PINK = '#B1006A', SNOW = '#F7F6FC', LINE = '#DEDAEE';
  var FONT = '"Plus Jakarta Sans",-apple-system,sans-serif';
  var IC = {
    tag: '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/>',
    percent: '<line x1="19" x2="5" y1="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
    printer: '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>',
    pencil: '<path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"/><path d="m15 5 4 4"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    back: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>' // Lucide arrow-left
  };
  function icon(n, px) { return '<svg viewBox="0 0 24 24" width="' + (px || 16) + '" height="' + (px || 16) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="flex:none;">' + IC[n] + '</svg>'; }

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function money(c) { return '$' + ((Number(c) || 0) / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function shortMoney(c) { var n = Number(c) || 0; return n % 100 ? money(n) : '$' + (n / 100); }
  // 'YYYY-MM-DD' -> "Dec 31" (noon, so the day never slips with the time zone).
  function day(iso, withWeekday) {
    if (!iso) return ''; var d = new Date(String(iso).slice(0, 10) + 'T12:00:00'); if (isNaN(d)) return '';
    return d.toLocaleDateString('en-US', withWeekday ? { weekday: 'short', month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric' });
  }
  function addDays(iso, n) { var d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function cleanCode(v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20); }

  var S = { today: '', live: false, rows: [], products: null, form: null, vendor: null };

  function injectStyles() {
    if ($('lok-sales-css')) return;
    var s = el('style'); s.id = 'lok-sales-css';
    // 2026-12 redraw (v6 look): UI colours live in U_*; the printed card (drawCard) keeps the old ones.
    var U_INK = '#45415A', U_SOFT = '#6E6A85', U_LINE = '#E7E1F3', U_LAV = '#EEE6FD', U_MENU = '#F6F4FA',
        U_FIELD = '#9478DC', U_ROSE = '#B0006A', U_ROSE_L = '#FDE6F2';
    s.textContent =
      '#lok-sales-page{font-family:' + FONT + ';color:' + U_INK + ';max-width:820px;font-size:16px;line-height:1.5;}' +
      '#lok-sales-page *{box-sizing:border-box;}' +
      '#lok-sales-page button,#lok-sales-page input{font-family:' + FONT + ';}' +
      '#lok-sales-page :focus-visible{outline:2px solid ' + VIOLET + ';outline-offset:2px;}' +
      '.sp-load{padding:40px 0;text-align:center;color:' + U_SOFT + ';font-size:14px;}' +
      '.sp-spin{width:28px;height:28px;border:3px solid ' + U_LAV + ';border-top-color:' + U_INK + ';border-radius:50%;margin:0 auto 12px;animation:spspin .8s linear infinite;}@keyframes spspin{to{transform:rotate(360deg)}}' +
      '.sp-head{display:flex;flex-direction:column;gap:12px;margin:20px 0 28px;}' +
      '.sp-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 20px;border-radius:12px;border:1px solid ' + U_INK + ';background:#fff;color:' + U_INK + ';font-family:inherit;font-size:16px;font-weight:600;cursor:pointer;text-decoration:none;white-space:nowrap;}' +
      '.sp-btn.primary{min-height:52px;padding:0 24px;background:' + VIOLET + ';color:#fff;border-color:' + VIOLET + ';font-weight:700;}.sp-btn.primary:hover{background:#5200CC;}' +
      '.sp-btn.small{min-height:44px;padding:0 16px;font-size:14px;}.sp-btn[disabled]{background:#EDE9F5;color:' + U_SOFT + ';border-color:#EDE9F5;cursor:default;}' +
      // while a form or the printed card is open, the top buttons go quiet (one violet button per screen)
      '#lok-sales-page:has(.sp-form) .sp-head .sp-btn.primary,#lok-sales-page:has(.sp-print img) .sp-head .sp-btn.primary{background:#fff;color:' + U_INK + ';border-color:' + U_INK + ';min-height:48px;font-weight:600;}' +
      '.sp-tbtn{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 4px;margin-left:-4px;border:0;background:none;font-family:inherit;font-size:14px;font-weight:600;color:' + U_INK + ';text-decoration:underline;text-underline-offset:3px;cursor:pointer;}' +
      '.sp-tbtn[disabled]{color:' + U_SOFT + ';cursor:default;}' +
      '.sp-note{display:flex;gap:12px;align-items:flex-start;background:' + U_ROSE_L + ';border-radius:16px;padding:18px 20px;font-size:14px;line-height:1.55;color:' + U_ROSE + ';margin:20px 0 0;}.sp-note a{color:' + U_ROSE + ';font-weight:700;text-decoration:underline;text-underline-offset:3px;}' +
      '.sp-list{border-top:1px solid ' + U_LINE + ';}' +
      '.sp-card{display:grid;grid-template-columns:40px minmax(0,1fr) auto;column-gap:14px;align-items:start;padding:16px 0;border-bottom:1px solid ' + U_LINE + ';min-height:72px;}' +
      '.sp-top{display:contents;}' +
      '.sp-badge{width:40px;height:40px;border-radius:12px;background:' + U_LAV + ';color:' + U_INK + ';display:flex;align-items:center;justify-content:center;flex:none;}' +
      '.sp-card.off .sp-badge{background:' + U_MENU + ';color:' + U_SOFT + ';}.sp-card.ended .sp-badge{opacity:.6;}' +
      '.sp-main{min-width:0;}' +
      '.sp-name{font-size:16px;font-weight:700;letter-spacing:.02em;overflow-wrap:anywhere;display:flex;align-items:center;flex-wrap:wrap;gap:8px;}.sp-card.ended .sp-name{font-weight:600;}' +
      '.sp-what{font-size:14px;line-height:1.5;color:' + U_SOFT + ';margin-top:2px;}' +
      '.sp-stats{font-size:14px;line-height:1.5;color:' + U_INK + ';margin-top:4px;}.sp-stats b{font-weight:700;}.sp-stats.none{color:' + U_SOFT + ';}' +
      '.sp-pill{display:inline-flex;align-items:center;font-size:12px;font-weight:700;line-height:18px;padding:2px 8px;border-radius:6px;background:' + U_MENU + ';color:' + U_INK + ';white-space:nowrap;letter-spacing:0;}' +
      '.sp-swwrap{display:inline-flex;align-items:center;gap:8px;min-height:44px;margin-top:-6px;font-size:14px;font-weight:600;color:' + U_INK + ';cursor:pointer;}.sp-swwrap span{min-width:24px;}' +
      '.sp-sw{position:relative;width:52px;height:32px;border-radius:16px;border:0;background:#fff;box-shadow:inset 0 0 0 1.5px #8A84A3;cursor:pointer;flex:none;padding:0;transition:background .15s;}' +
      '.sp-sw:after{content:"";position:absolute;top:5px;left:5px;width:22px;height:22px;border-radius:50%;background:#8A84A3;transition:left .15s;}' +
      '.sp-sw[aria-checked="true"]{background:' + U_FIELD + ';box-shadow:none;}.sp-sw[aria-checked="true"]:after{top:3px;left:23px;width:26px;height:26px;background:#fff;}.sp-sw[disabled]{opacity:.5;cursor:default;}' +
      '.sp-acts{display:flex;flex-wrap:wrap;column-gap:20px;row-gap:0;margin-top:4px;}' +
      '.sp-card>.sp-acts,.sp-card>.sp-err,.sp-card>.sp-print{grid-column:2/4;}' +
      '.sp-err{font-size:14px;line-height:1.45;font-weight:600;color:' + U_ROSE + ';margin-top:6px;}' +
      '.sp-form{max-width:560px;padding:4px 0 0;margin:0 0 36px;}' +
      '.sp-form h3{margin:0;font-size:19px;font-weight:800;letter-spacing:-.3px;color:' + U_INK + ';}.sp-form .sp-sub{font-size:14px;color:' + U_SOFT + ';margin:2px 0 0;}' +
      '.sp-form label,.sp-form .sp-lab{display:block;font-size:14px;line-height:1.45;font-weight:700;color:' + U_INK + ';margin:20px 0 6px;}' +
      '.sp-form label small,.sp-form .sp-lab small{font-weight:500;color:' + U_SOFT + ';font-size:14px;margin-left:4px;}' +
      '.sp-form input[type=text],.sp-form input[type=number],.sp-form input[type=date]{width:100%;min-height:48px;font-family:inherit;font-size:16px;padding:11px 14px;border:1px solid ' + U_FIELD + ';border-radius:12px;color:' + U_INK + ';background:#fff;}' +
      '.sp-form input::placeholder{color:#8A84A3;}' +
      '.sp-form input:focus{outline:none;border:2px solid ' + VIOLET + ';padding:10px 13px;}' +
      '.sp-form .sp-amt.pre input:focus{padding-left:27px;}.sp-form .sp-amt.post input:focus{padding-right:33px;}' +
      '.sp-code{text-transform:uppercase;letter-spacing:.02em;font-weight:700;font-size:19px!important;}' +
      '.sp-seg{display:flex;gap:4px;background:' + U_MENU + ';border-radius:12px;padding:4px;}.sp-seg button{flex:1;min-height:44px;border-radius:9px;border:0;background:transparent;font-family:inherit;font-size:14px;font-weight:600;color:' + U_SOFT + ';cursor:pointer;}' +
      '.sp-seg button[aria-pressed="true"]{background:#fff;color:' + U_INK + ';font-weight:700;box-shadow:0 1px 3px rgba(69,65,90,.12);}' +
      '.sp-amt{position:relative;}.sp-amt span{position:absolute;top:50%;transform:translateY(-50%);font-size:16px;font-weight:600;color:' + U_SOFT + ';pointer-events:none;}' +
      '.sp-amt.pre span{left:14px;}.sp-amt.pre input{padding-left:28px;}.sp-amt.post span{right:14px;}.sp-amt.post input{padding-right:34px;}' +
      '.sp-two{display:grid;grid-template-columns:1fr 1fr;gap:12px;}' +
      '.sp-pick{max-height:312px;overflow:auto;border-top:1px solid ' + U_LINE + ';margin-top:8px;}' +
      '.sp-pick label{display:flex;align-items:center;gap:12px;min-height:52px;margin:0;padding:4px 0;font-weight:500;font-size:16px;border-bottom:1px solid ' + U_LINE + ';cursor:pointer;}' +
      '.sp-pick input{width:22px;height:22px;accent-color:' + U_INK + ';flex:none;}.sp-pick em{font-style:normal;color:' + U_SOFT + ';font-size:14px;margin-left:auto;white-space:nowrap;}' +
      '.sp-prev{font-size:16px;line-height:1.5;margin-top:6px;}.sp-prev s{color:' + U_SOFT + ';margin-left:8px;}.sp-prev b{color:' + U_INK + ';font-weight:700;}' +
      '.sp-hint{font-size:14px;line-height:1.5;color:' + U_SOFT + ';margin-top:10px;}' +
      '.sp-empty{max-width:720px;padding:28px 0 0;}.sp-empty .sp-ill{width:64px;height:64px;border-radius:18px;background:' + U_LAV + ';color:' + U_INK + ';display:flex;align-items:center;justify-content:center;margin:0 0 16px;}' +
      '.sp-empty h3{margin:0 0 8px;font-size:19px;font-weight:800;letter-spacing:-.3px;}.sp-empty p{margin:0 0 8px;font-size:16px;color:' + U_SOFT + ';line-height:1.55;}.sp-empty p b{color:' + U_INK + ';}' +
      '.sp-empty .sp-head{margin:20px 0 0;}' +
      '.sp-print{margin-top:12px;}.sp-print img{display:block;width:100%;max-width:300px;border-radius:8px;border:1px solid ' + U_LINE + ';}.sp-print .sp-acts{column-gap:12px;row-gap:12px;margin-top:18px;}' +
      '#sp-print-sheet{display:none;}' +
      '@media print{@page{size:4in 6in;margin:0;}body.sp-printing>*:not(#sp-print-sheet){display:none!important;}body.sp-printing #sp-print-sheet{display:block!important;}body.sp-printing #sp-print-sheet img{width:100%;height:auto;display:block;}}' +
      '.sp-how{display:flex;gap:10px;font-size:14px;line-height:1.55;color:' + U_SOFT + ';margin:28px 0 0;}.sp-how svg{margin-top:3px;}' +
      '@media(max-width:599px){.sp-head .sp-btn{width:100%;}.sp-two{grid-template-columns:1fr;}.sp-form .sp-acts .sp-btn{width:100%;}.sp-form .sp-acts{row-gap:12px;}}' +
      // live 2026-12-05 parts (form-only view, two-choice first screen), in the v6 look
      '.sp-link{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 4px;border:0;background:none;color:' + U_INK + ';font-family:inherit;font-size:14px;font-weight:600;cursor:pointer;text-decoration:underline;text-underline-offset:3px;}' +
      '.sp-back{margin:20px 0 12px -4px;text-decoration:none;}' +
      '.sp-choices{display:grid;grid-template-columns:1fr;border-top:1px solid ' + U_LINE + ';margin-top:28px;max-width:720px;}' +
      '.sp-choice{padding:20px 0;border-bottom:1px solid ' + U_LINE + ';}.sp-choice h3{margin:12px 0 4px;font-size:19px;font-weight:800;letter-spacing:-.3px;}.sp-choice p{margin:0 0 16px;font-size:16px;line-height:1.55;color:' + U_SOFT + ';}' +
      '.sp-amt,.sp-form input[type=date]{max-width:240px;}' +
      '.sp-note.sp-how{background:none;border-radius:0;padding:0;color:' + U_SOFT + ';margin:28px 0 0;}' +
      '@media(min-width:768px){.sp-choices{grid-template-columns:1fr 1fr;column-gap:40px;}}' +
      '@media(max-width:599px){.sp-choice .sp-btn{width:100%;}.sp-form .sp-acts{flex-direction:column;align-items:stretch;}.sp-form .sp-acts .sp-link{justify-content:center;}.sp-amt,.sp-form input[type=date]{max-width:none;}}' +
      // laptop/tablet: main button last (on the right), as on Orders
      '@media(min-width:600px){.sp-head{flex-direction:row;justify-content:flex-end;flex-wrap:wrap;}.sp-head .sp-btn.primary{order:2;}.sp-empty .sp-head{justify-content:flex-start;}.sp-empty .sp-head .sp-btn.primary{order:0;}}';
    document.head.appendChild(s);
  }

  // "10% off, through Dec 31" / "$5 off orders of $25 or more" / "20% off 6 products, Dec 5 to Dec 13"
  function whatText(r) {
    var off = r.percent_off ? r.percent_off + '% off' : shortMoney(r.amount_off_cents) + ' off';
    if (r.kind === 'sale') {
      var n = (r.product_ids || []).length;
      return off + (n ? ' ' + n + (n === 1 ? ' product' : ' products') : ' everything') + ', ' + day(r.starts_on) + ' to ' + day(r.ends_on);
    }
    return off + (r.min_subtotal_cents ? ' orders of ' + shortMoney(r.min_subtotal_cents) + ' or more' : '') + (r.ends_on ? ', through ' + day(r.ends_on) : '');
  }
  function stateText(r) { return r.state === 'on' ? 'On' : r.state === 'soon' ? 'Starts ' + day(r.starts_on) : r.state === 'ended' ? 'Ended ' + day(r.ends_on) : 'Turned off'; }

  var REASON = {
    no_storefront: 'Finish setting up your storefront first.',
    bad_input: 'Something in the form could not be read. Check each box.',
    bad_amount: 'Type how much it takes off: 1 to 90 percent, or $1 to $500.',
    bad_min: 'The smallest order must be at least $1.',
    min_under_amount: 'The smallest order must be more than the dollars off.',
    bad_dates: 'The last day is before the first day.',
    ends_in_past: 'The last day has already passed. Pick a later one.',
    bad_code: 'A code is 3 to 20 letters and numbers, with no spaces.',
    code_taken: 'You already have a code with that name. Pick another, or edit that one.',
    bad_name: 'Give the sale a short name, like Holiday sale.',
    sale_needs_end: 'A sale needs a last day.',
    sale_too_long: 'A sale can run for 30 days at most.',
    not_your_products: 'One of those products is no longer on your storefront. Pick again.',
    sale_overlap: 'Another sale of yours is on during those days. Turn it off or change the days.',
    too_many: 'You have 60 codes and sales, which is the most we keep. Reuse an old one by editing it.',
    not_found: 'That one is gone. Reload the page.'
  };
  function reasonText(r) { return REASON[r] || 'Could not save. Try again.'; }

  function rpc(name, args) {
    var c = window.LokaliSupabase;
    return c.rpc(name, args || {}).then(function (r) { if (r.error) throw r.error; return r.data || {}; });
  }

  function showLoading(mount) { mount.innerHTML = ''; var c = el('div', 'sp-load'); c.appendChild(el('div', 'sp-spin')); c.appendChild(el('div', null, 'Loading your sales and codes')); mount.appendChild(c); }
  function showError(mount, text) {
    mount.innerHTML = ''; var c = el('div', 'sp-load', text); c.appendChild(document.createElement('br'));
    var b = el('button', 'sp-btn small', 'Try again'); b.type = 'button'; b.style.marginTop = '12px'; b.addEventListener('click', function () { load(mount, 0); }); c.appendChild(b); mount.appendChild(c);
  }

  function card(r) {
    var c = el('div', 'sp-card' + (r.state === 'on' || r.state === 'soon' ? '' : ' off') + (r.state === 'ended' ? ' ended' : ''));
    // sold_cents is what shoppers paid for the pieces AFTER the discount.
    var nUses = Number(r.uses) || 0;
    var used = nUses ? '<b>' + nUses + (nUses === 1 ? ' order' : ' orders') + '</b> · <b>' + money(r.sold_cents) + '</b> in sales after the discount · you gave ' + money(r.given_cents) + ' off'
      : (r.state === 'ended' ? 'Was not used' : 'Not used yet');
    c.innerHTML =
      '<div class="sp-top">' +
        '<div class="sp-badge">' + icon(r.kind === 'sale' ? 'percent' : 'tag', 20) + '</div>' +
        '<div class="sp-main"><div class="sp-name">' + esc(r.kind === 'sale' ? r.name : r.code) + (r.state === 'soon' || r.state === 'ended' ? '<span class="sp-pill ' + esc(r.state) + '">' + esc(stateText(r)) + '</span>' : '') + '</div>' +
          '<div class="sp-what">' + esc(whatText(r)) + '</div><div class="sp-stats' + (r.uses ? '' : ' none') + '">' + used + '</div></div>' +
        (r.state === 'ended' ? '' : '<label class="sp-swwrap"><button type="button" class="sp-sw" role="switch" aria-checked="' + (r.is_on ? 'true' : 'false') + '" aria-label="' + esc((r.kind === 'sale' ? r.name : r.code) + (r.is_on ? ', on' : ', off')) + '"></button><span>' + (r.is_on ? (S.live ? 'On' : 'Ready') : 'Off') + '</span></label>') +
      '</div><div class="sp-acts"></div><div class="sp-err" hidden></div>';
    var err = c.querySelector('.sp-err'), sw = c.querySelector('.sp-sw'), acts = c.querySelector('.sp-acts');
    if (sw) sw.addEventListener('click', function () {
      sw.disabled = true; err.hidden = true;
      rpc('vendor_discount_set_on', { p_id: r.id, p_on: !r.is_on }).then(function (d) {
        if (!d.ok) { sw.disabled = false; err.textContent = reasonText(d.reason); err.hidden = false; return; }
        load($('lok-sales-page'), 0, true);
      }).catch(function () { sw.disabled = false; err.textContent = 'Could not save. Try again.'; err.hidden = false; });
    });
    if (r.kind === 'code' && r.state === 'on') {
      var p = el('button', 'sp-tbtn'); p.type = 'button'; p.innerHTML = icon('printer') + 'Print a card';
      p.addEventListener('click', function () { openCard(r, c, p); });
      acts.appendChild(p);
    }
    var e = el('button', 'sp-tbtn'); e.type = 'button'; e.innerHTML = icon('pencil') + (r.state === 'ended' ? 'Run it again' : 'Edit');
    e.addEventListener('click', function () { openForm(r.kind, r); });
    acts.appendChild(e);
    return c;
  }

  // ---- The printed card: shop name, what the code takes off, the code, and a QR
  // that opens the storefront with the code already added (lokali-heart-nav.js
  // keeps ?code= for the bag). 4 x 6 inches at 300 dots per inch. The QR drawing
  // comes from lokali-qr-kit.js, a sibling of this file (same pinned version).
  function loadQr() {
    if (window.LokaliQR) return Promise.resolve(window.LokaliQR);
    return new Promise(function (res, rej) {
      var src = SELF_SRC ? SELF_SRC.replace(/lokali-sales(\.min)?\.js.*$/, 'lokali-qr-kit.js') : '';
      if (!src || src === SELF_SRC) { rej(new Error('no qr')); return; }
      var sc = document.createElement('script'); sc.src = src; sc.async = true;
      sc.onload = function () { if (window.LokaliQR) res(window.LokaliQR); else rej(new Error('no qr')); };
      sc.onerror = function () { rej(new Error('no qr')); };
      document.head.appendChild(sc);
    });
  }
  function loadVendor() {
    if (S.vendor) return Promise.resolve(S.vendor);
    var c = window.LokaliSupabase;
    return rpc('current_vendor_id').then(function (vid) {
      if (vid == null || typeof vid === 'object') throw new Error('no vendor');
      return c.from('vendors').select('id, slug, business_name').eq('id', vid).maybeSingle();
    }).then(function (q) { if (!q || q.error || !q.data || !q.data.slug) throw new Error('no vendor'); S.vendor = q.data; return q.data; });
  }
  function cardUrl(v, r) { return 'https://www.golokali.com/' + v.slug + '?code=' + encodeURIComponent(r.code) + '&utm_source=qr&utm_medium=print&utm_campaign=code&lkv=' + v.id; }
  function offLine(r) { return (r.percent_off ? r.percent_off + '% off' : shortMoney(r.amount_off_cents) + ' off') + (r.min_subtotal_cents ? ' orders of ' + shortMoney(r.min_subtotal_cents) + ' or more' : ' your order'); }
  function drawCard(v, r, QR) {
    var W = 1200, H = 1800, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var x = cv.getContext('2d');
    function font(wt, px) { x.font = wt + ' ' + px + 'px "Plus Jakarta Sans", Arial, sans-serif'; }
    // Centered text that wraps and shrinks to fit; returns the y under the last line.
    function text(str, y, wt, px, color, maxW, maxLines) {
      x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'top';
      var lines;
      for (;;) {
        font(wt, px); lines = ['']; var words = String(str).split(/\s+/);
        for (var i = 0; i < words.length; i++) { var t = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + words[i] : words[i]; if (x.measureText(t).width <= maxW || !lines[lines.length - 1]) lines[lines.length - 1] = t; else lines.push(words[i]); }
        var wide = lines.some(function (l) { return x.measureText(l).width > maxW; });
        if ((lines.length <= maxLines && !wide) || px <= 28) break; px -= 4;
      }
      for (var k = 0; k < lines.length; k++) x.fillText(lines[k], W / 2, y + k * px * 1.2);
      return y + lines.length * px * 1.2;
    }
    function rr(px, py, w, h, r0) { x.beginPath(); x.moveTo(px + r0, py); x.arcTo(px + w, py, px + w, py + h, r0); x.arcTo(px + w, py + h, px, py + h, r0); x.arcTo(px, py + h, px, py, r0); x.arcTo(px, py, px + w, py, r0); x.closePath(); }
    x.fillStyle = '#FFFFFF'; x.fillRect(0, 0, W, H);
    x.fillStyle = VIOLET_L; rr(60, 60, W - 120, H - 120, 56); x.fill();
    var y = text(v.business_name || '', 150, 700, 64, INK, W - 280, 2);
    y = text(offLine(r), y + 50, 800, 104, VIOLET, W - 280, 2);
    font(800, 96); var cw = Math.min(W - 280, Math.max(420, x.measureText(r.code).width + 140));
    x.fillStyle = '#FFFFFF'; rr((W - cw) / 2, y + 50, cw, 170, 36); x.fill();
    x.setLineDash([18, 14]); x.lineWidth = 5; x.strokeStyle = VIOLET; rr((W - cw) / 2, y + 50, cw, 170, 36); x.stroke(); x.setLineDash([]);
    text(r.code, y + 50 + 38, 800, 96, INK, cw - 60, 1);
    y += 50 + 170;
    var q = 600, qy = Math.max(y + 60, H - 60 - 70 - 230 - q);
    x.fillStyle = '#FFFFFF'; rr((W - q - 60) / 2, qy - 30, q + 60, q + 60, 40); x.fill();
    return new Promise(function (res, rej) {
      var img = new Image();
      img.onload = function () {
        x.imageSmoothingEnabled = false; x.drawImage(img, (W - q) / 2, qy, q, q);
        var ty = text('Scan to shop on Lokali. Your code is added for you.', qy + q + 60, 600, 42, DUSK, W - 300, 2);
        if (r.ends_on) text('Good through ' + day(r.ends_on) + '.', ty + 8, 500, 34, GRAY, W - 300, 1);
        res(cv.toDataURL('image/png'));
      };
      img.onerror = function () { rej(new Error('qr')); };
      img.src = QR.toPngDataUrl(cardUrl(v, r), 1024);
    });
  }
  function openCard(r, cardEl, btn) {
    var old = cardEl.querySelector('.sp-print'); if (old) { old.parentNode.removeChild(old); return; }
    var box = el('div', 'sp-print'); box.innerHTML = '<div class="sp-hint">Making your card</div>'; cardEl.appendChild(box);
    btn.disabled = true;
    var fonts = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('800 96px "Plus Jakarta Sans"'), document.fonts.load('600 42px "Plus Jakarta Sans"')]).catch(function () {}) : Promise.resolve();
    Promise.all([loadVendor(), loadQr(), fonts]).then(function (a) { return drawCard(a[0], r, a[1]); }).then(function (url) {
      btn.disabled = false;
      box.innerHTML = '<img alt="Card for the code ' + esc(r.code) + ' with a QR to scan" src="' + url + '">' +
        '<div class="sp-acts"><button type="button" class="sp-btn primary small" data-a="print">' + icon('printer') + 'Print</button>' +
        '<a class="sp-btn small" download="lokali-code-' + esc(r.code.toLowerCase()) + '.png" href="' + url + '">Save the picture</a></div>' +
        '<div class="sp-hint">It prints as a 4 by 6 inch card. A shopper who scans it lands on your storefront with ' + esc(r.code) + ' already in their bag.</div>';
      box.querySelector('[data-a="print"]').addEventListener('click', function () {
        var holder = $('sp-print-sheet') || el('div'); holder.id = 'sp-print-sheet'; holder.innerHTML = '<img alt="" src="' + url + '">';
        document.body.appendChild(holder); document.body.classList.add('sp-printing');
        var done = function () { document.body.classList.remove('sp-printing'); window.removeEventListener('afterprint', done); };
        window.addEventListener('afterprint', done);
        setTimeout(function () { try { window.print(); } catch (e) { done(); } }, 50);
      });
    }).catch(function () { btn.disabled = false; box.innerHTML = '<div class="sp-err">The card could not be made. Reload the page and try again.</div>'; });
  }

  // One thing at a time (Product designer review 2026-12-05, Krug): a form open =
  // only the form, with a way back; nothing made yet = two explained choices, each
  // with its own button; otherwise the two buttons above the list.
  function render(mount) {
    mount.innerHTML = '';
    if (S.form) {
      var back = el('button', 'sp-link sp-back'); back.type = 'button'; back.innerHTML = icon('back') + 'Back to sales and codes';
      back.addEventListener('click', function () { S.form = null; render(mount); });
      mount.appendChild(back);
      var fh = el('div'); fh.id = 'sp-form-host'; mount.appendChild(fh);
      drawForm();
      try { window.scrollTo({ top: Math.max(0, mount.getBoundingClientRect().top + window.pageYOffset - 90), behavior: 'auto' }); } catch (e0) {}
      return;
    }
    if (!S.live) {
      var n = el('div', 'sp-note');
      n.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="flex:none;margin-top:1px;"><circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg><span>Codes and sales work once shoppers can pay by card on your storefront. You can set them up now and they start working the day card payments are on. <a href="/vendor-dashboard/payments">Set up card payments</a></span>';
      mount.appendChild(n);
    }
    if (!S.rows.length) {
      var two = el('div', 'sp-choices');
      two.innerHTML =
        '<div class="sp-choice"><div class="sp-badge">' + icon('tag', 20) + '</div><h3>A code for your cards and flyers</h3>' +
          '<p>A word you print, like MARKET10. The shopper types it in their bag, and you see how many orders it brought in.</p>' +
          '<button type="button" class="sp-btn primary" data-k="code">' + icon('plus') + 'Make a code</button></div>' +
        '<div class="sp-choice"><div class="sp-badge">' + icon('percent', 20) + '</div><h3>A sale on your storefront</h3>' +
          '<p>Lower prices for a few days. Shoppers see your usual price crossed out beside the sale price.</p>' +
          '<button type="button" class="sp-btn" data-k="sale">' + icon('percent') + 'Start a sale</button></div>';
      two.querySelector('[data-k="code"]').addEventListener('click', function () { openForm('code'); });
      two.querySelector('[data-k="sale"]').addEventListener('click', function () { openForm('sale'); });
      mount.appendChild(two);
    } else {
      var head = el('div', 'sp-head');
      var b1 = el('button', 'sp-btn primary'); b1.type = 'button'; b1.innerHTML = icon('plus') + 'Make a code'; b1.addEventListener('click', function () { openForm('code'); });
      var b2 = el('button', 'sp-btn'); b2.type = 'button'; b2.innerHTML = icon('percent') + 'Start a sale'; b2.addEventListener('click', function () { openForm('sale'); });
      head.appendChild(b1); head.appendChild(b2); mount.appendChild(head);
      var list = el('div', 'sp-list');
      S.rows.forEach(function (r) { list.appendChild(card(r)); });
      mount.appendChild(list);
    }
    var how = el('div', 'sp-note sp-how');
    how.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="flex:none;"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg><span>You give the discount. Lokali\'s fee and Texas sales tax are worked out on the lower price. Codes work in the shopper\'s bag, not in Take a payment, where you type the amount yourself.</span>';
    mount.appendChild(how);
  }

  function openForm(kind, row) {
    var copyOfEnded = row && row.state === 'ended';
    S.form = {
      kind: kind, id: row ? row.id : null,
      code: row ? row.code || '' : '', name: row ? row.name || '' : '',
      mode: row && row.amount_off_cents ? 'amount' : 'percent',
      percent: row && row.percent_off ? String(row.percent_off) : '', amount: row && row.amount_off_cents ? (row.amount_off_cents / 100).toFixed(2) : '',
      min: row && row.min_subtotal_cents ? (row.min_subtotal_cents / 100).toFixed(2) : '',
      starts: row && !copyOfEnded ? row.starts_on || S.today : S.today,
      ends: row && !copyOfEnded ? row.ends_on || '' : (kind === 'sale' ? addDays(S.today, 7) : ''),
      all: !(row && row.product_ids && row.product_ids.length), picked: {}, err: ''
    };
    ((row && row.product_ids) || []).forEach(function (id) { S.form.picked[id] = true; });
    render($('lok-sales-page'));
    if (kind === 'sale' && !S.products) loadProducts();
  }

  function loadProducts() {
    var c = window.LokaliSupabase;
    rpc('current_vendor_id').then(function (vid) {
      if (vid == null || typeof vid === 'object') throw new Error('no vendor');
      return c.from('products').select('id, product_name, price, is_quote_based').eq('vendors_id', vid).order('product_name');
    }).then(function (q) {
      S.products = ((q && !q.error && q.data) || []).filter(function (p) { return !p.is_quote_based && Number(p.price) > 0; });
      if (S.form && S.form.kind === 'sale') drawForm();
    }).catch(function () { S.products = []; if (S.form && S.form.kind === 'sale') drawForm(); });
  }

  // Reads the inputs back into S.form (called before every redraw and on save).
  function readForm(host) {
    var f = S.form; if (!f || !host) return;
    function v(sel) { var i = host.querySelector(sel); return i ? i.value : null; }
    var x;
    if ((x = v('#sp-f-code')) != null) f.code = cleanCode(x);
    if ((x = v('#sp-f-name')) != null) f.name = x;
    if ((x = v('#sp-f-off')) != null) { if (f.mode === 'amount') f.amount = x; else f.percent = x; }
    if ((x = v('#sp-f-min')) != null) f.min = x;
    if ((x = v('#sp-f-start')) != null) f.starts = x;
    if ((x = v('#sp-f-end')) != null) f.ends = x;
    var boxes = host.querySelectorAll('.sp-pick input');
    if (boxes.length) { f.picked = {}; for (var i = 0; i < boxes.length; i++) if (boxes[i].checked) f.picked[boxes[i].value] = true; }
  }

  function previewHtml(f) {
    var pct = parseInt(f.percent, 10);
    if (!(pct >= 1 && pct <= 90) || !S.products || !S.products.length) return '';
    var list = f.all ? S.products : S.products.filter(function (p) { return f.picked[p.id]; });
    if (!list.length) return '';
    var p = list[0], full = Math.round(Number(p.price) * 100), cut = Math.round(full * pct / 100);
    if (full - cut < 50) return '';
    return '<div class="sp-lab">What shoppers will see</div><div class="sp-prev">' + esc(p.product_name) + ': <b>' + money(full - cut) + '</b><s>' + money(full) + '</s></div>';
  }

  function drawForm() {
    var host = $('sp-form-host'), f = S.form; if (!host) return;
    if (!f) { host.innerHTML = ''; return; }
    var isSale = f.kind === 'sale', h = '';
    h += '<div class="sp-form"><h3>' + (f.id ? (isSale ? 'Edit this sale' : 'Edit this code') : (isSale ? 'Start a sale' : 'Make a code')) + '</h3>' +
      '<div class="sp-sub">' + (isSale ? 'Lower prices for a few days' : 'Shoppers type it in their bag') + '</div>';
    if (!isSale) {
      h += '<label for="sp-f-code">The code <small>(3 to 20 letters and numbers)</small></label><input id="sp-f-code" class="sp-code" type="text" maxlength="20" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="MARKET10" value="' + esc(f.code) + '">';
      h += '<div class="sp-lab">What it takes off</div><div class="sp-seg"><button type="button" data-mode="percent" aria-pressed="' + (f.mode === 'percent') + '">Percent off</button><button type="button" data-mode="amount" aria-pressed="' + (f.mode === 'amount') + '">Dollars off</button></div>';
      h += f.mode === 'amount'
        ? '<div class="sp-amt pre" style="margin-top:8px;"><span>$</span><input id="sp-f-off" type="number" inputmode="decimal" min="1" max="500" step="0.01" placeholder="5.00" aria-label="Dollars off" value="' + esc(f.amount) + '"></div>'
        : '<div class="sp-amt post" style="margin-top:8px;"><input id="sp-f-off" type="number" inputmode="numeric" min="1" max="90" step="1" placeholder="10" aria-label="Percent off" value="' + esc(f.percent) + '"><span>%</span></div>';
      h += '<label for="sp-f-min">Smallest order it works on <small>(optional)</small></label><div class="sp-amt pre"><span>$</span><input id="sp-f-min" type="number" inputmode="decimal" min="1" step="0.01" placeholder="25.00" value="' + esc(f.min) + '"></div>';
      h += '<label for="sp-f-end">Last day <small>(optional)</small></label><input id="sp-f-end" type="date" min="' + esc(S.today) + '" value="' + esc(f.ends) + '">';
    } else {
      h += '<label for="sp-f-name">Name of the sale <small>(shoppers see it)</small></label><input id="sp-f-name" type="text" maxlength="60" placeholder="Holiday sale" value="' + esc(f.name) + '">';
      h += '<div class="sp-lab">What is on sale</div><div class="sp-seg"><button type="button" data-all="1" aria-pressed="' + (f.all === true) + '">Everything</button><button type="button" data-all="0" aria-pressed="' + (f.all === false) + '">Products I pick</button></div>';
      if (!f.all) {
        if (!S.products) h += '<div class="sp-hint">Loading your products</div>';
        else if (!S.products.length) h += '<div class="sp-hint">You have no products with a price yet. Add a price on your Products page first.</div>';
        else h += '<div class="sp-pick">' + S.products.map(function (p) { return '<label><input type="checkbox" value="' + esc(p.id) + '"' + (f.picked[p.id] ? ' checked' : '') + '>' + esc(p.product_name) + '<em>' + money(Math.round(Number(p.price) * 100)) + '</em></label>'; }).join('') + '</div>';
      }
      h += '<label for="sp-f-off">How much off <small>(percent)</small></label><div class="sp-amt post"><input id="sp-f-off" type="number" inputmode="numeric" min="1" max="90" step="1" placeholder="20" value="' + esc(f.percent) + '"><span>%</span></div>';
      h += '<div class="sp-two"><div><label for="sp-f-start">First day</label><input id="sp-f-start" type="date" min="' + esc(S.today) + '" value="' + esc(f.starts) + '"></div>' +
        '<div><label for="sp-f-end">Last day <small>(30 days at most)</small></label><input id="sp-f-end" type="date" min="' + esc(S.today) + '" max="' + esc(addDays(f.starts || S.today, 30)) + '" value="' + esc(f.ends) + '"></div></div>';
      h += '<div id="sp-f-prev">' + previewHtml(f) + '</div>';
    }
    h += '<div class="sp-err" id="sp-f-err"' + (f.err ? '' : ' hidden') + ' role="alert">' + esc(f.err) + '</div>';
    h += '<div class="sp-acts" style="margin-top:16px;"><button type="button" class="sp-btn primary" id="sp-f-go">' + (isSale ? (f.id ? 'Save sale' : 'Start sale') : 'Save code') + '</button><button type="button" class="sp-link" id="sp-f-x">Cancel</button></div>';
    h += '<div class="sp-hint">' + (isSale ? 'The crossed-out price is always your product\'s own price. You can turn the sale off at any time.' : 'You can turn it off at any time.') + '</div></div>';
    host.innerHTML = h;

    var seg = host.querySelectorAll('.sp-seg button');
    for (var i = 0; i < seg.length; i++) seg[i].addEventListener('click', function () {
      readForm(host);
      if (this.hasAttribute('data-mode')) f.mode = this.getAttribute('data-mode');
      else f.all = this.getAttribute('data-all') === '1';
      f.err = ''; drawForm();
    });
    var code = host.querySelector('#sp-f-code');
    if (code) code.addEventListener('input', function () { var c = cleanCode(code.value); if (c !== code.value) code.value = c; });
    function rePreview() { readForm(host); var p = host.querySelector('#sp-f-prev'); if (p) p.innerHTML = previewHtml(f); }
    if (isSale) {
      var off = host.querySelector('#sp-f-off'); if (off) off.addEventListener('input', rePreview);
      var pick = host.querySelector('.sp-pick'); if (pick) pick.addEventListener('change', rePreview);
      var st = host.querySelector('#sp-f-start'), en = host.querySelector('#sp-f-end');
      if (st && en) st.addEventListener('change', function () { en.max = addDays(st.value || S.today, 30); en.min = st.value || S.today; });
    }
    host.querySelector('#sp-f-x').addEventListener('click', function () { S.form = null; render($('lok-sales-page')); });
    var go = host.querySelector('#sp-f-go');
    go.addEventListener('click', function () {
      readForm(host);
      var p = { kind: f.kind };
      if (f.id) p.id = f.id;
      function fail(t) { f.err = t; var e = host.querySelector('#sp-f-err'); e.textContent = t; e.hidden = false; }
      if (isSale || f.mode === 'percent') {
        var pct = Number(f.percent);
        if (!(pct >= 1 && pct <= 90) || pct !== Math.floor(pct)) return fail('Type a whole number from 1 to 90 for the percent off.');
        p.percent_off = pct;
      } else {
        var amt = Math.round(parseFloat(f.amount || '0') * 100);
        if (!(amt >= 100 && amt <= 50000)) return fail('Type the dollars off, from $1 to $500.');
        p.amount_off_cents = amt;
      }
      if (!isSale) {
        if (!/^[A-Z0-9]{3,20}$/.test(f.code)) return fail(REASON.bad_code);
        p.code = f.code;
        if (String(f.min).trim() !== '') {
          var min = Math.round(parseFloat(f.min) * 100);
          if (!(min >= 100)) return fail(REASON.bad_min);
          p.min_subtotal_cents = min;
        }
        if (f.ends) p.ends_on = f.ends;
        if (f.id && f.starts && (!f.ends || f.starts <= f.ends)) p.starts_on = f.starts; // an edited code keeps the day it started
      } else {
        if (String(f.name).trim().length < 2) return fail(REASON.bad_name);
        if (!f.starts || !f.ends) return fail('Pick the first day and the last day.');
        p.name = String(f.name).trim(); p.starts_on = f.starts; p.ends_on = f.ends;
        if (!f.all) {
          var ids = Object.keys(f.picked).map(Number);
          if (!ids.length) return fail('Tick at least one product, or choose Everything.');
          p.product_ids = ids;
        }
      }
      var label = go.textContent; go.disabled = true; go.textContent = 'Saving';
      rpc('vendor_discount_save', { p: p }).then(function (d) {
        if (!d.ok) { go.disabled = false; go.textContent = label; return fail(reasonText(d.reason)); }
        S.form = null; load($('lok-sales-page'), 0, true);
      }).catch(function () { go.disabled = false; go.textContent = label; fail('Could not save. Try again.'); });
    });
  }

  function load(mount, attempt, quiet) {
    attempt = attempt || 0;
    if (attempt === 0 && !quiet) showLoading(mount);
    var c = window.LokaliSupabase;
    if (!c || typeof c.rpc !== 'function') { if (attempt < 120) { setTimeout(function () { load(mount, attempt + 1, quiet); }, 250); return; } showError(mount, "We couldn't load your sales and codes."); return; }
    c.rpc('vendor_discounts_list').then(function (r) {
      if (r.error) {
        if (attempt < 8 && /JWT|401|403/i.test(String(r.error.message || ''))) { setTimeout(function () { load(mount, attempt + 1, quiet); }, 500); return; }
        showError(mount, "We couldn't load your sales and codes."); return;
      }
      var d = r.data || {};
      S.today = d.today || new Date().toISOString().slice(0, 10); S.live = d.checkout_live === true; S.rows = Array.isArray(d.rows) ? d.rows : [];
      render(mount);
    }).catch(function () { showError(mount, "We couldn't load your sales and codes."); });
  }

  // The Webflow page is a duplicate of the Orders/Leads dashboard shell, so the
  // mount may still carry that id and heading; on the sales path we adopt both.
  function init() {
    var onSales = /^\/vendor-dashboard\/sales(\/|$)/.test(String(window.location.pathname || ''));
    var mount = $('lok-sales-page') || (onSales ? ($('lok-orders-page') || $('lok-leads-page')) : null);
    if (!mount) return;
    if (mount.id !== 'lok-sales-page') mount.id = 'lok-sales-page';
    if (onSales) {
      try {
        document.title = 'Sales and codes | Lokali';
        var hs = document.querySelectorAll('h1, h2, .heading, .page-heading');
        for (var i = 0; i < hs.length; i++) { if (/^\s*(Leads|Orders)\s*$/.test(hs[i].textContent || '')) { hs[i].textContent = 'Sales and codes'; break; } }
        var subs = document.querySelectorAll('.subheader, p, .paragraph, .subheading, .page-subheading');
        for (var j = 0; j < subs.length; j++) {
          var t = subs[j].textContent || '';
          if (/reached out|leads?|inquir|paid by card/i.test(t) && t.length < 180 && subs[j].closest && !subs[j].closest('#lok-sales-page') && !subs[j].closest('nav, aside, .sidebar, .dashboard-sidebar')) { subs[j].textContent = 'Codes for your cards and flyers, and sales on your storefront.'; break; }
        }
      } catch (e) {}
    }
    injectStyles(); load(mount, 0);
  }
  try { window.LokaliSales = { reload: function () { var m = $('lok-sales-page'); if (m) load(m, 0); } }; } catch (e) {}
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
