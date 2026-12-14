/**
 * Lokali — "Card payments" card (#205 on-site checkout). Lives on /vendor-dashboard/payments (Settings keeps a pointer).
 * 2026-12-05 redesign: status first once on, one open step while setting up, one fees + tax fold.
 *
 * Load with ONE <script defer src> tag on /vendor-dashboard/settings after the
 * sitewide bundle (needs window.LokaliAuth for the token, window.LokaliSupabase
 * for the plan fee read). Self-mounting after the plan card (same anchor rule
 * as the Spotlight card); no-op elsewhere.
 *
 * What the vendor sees:
 *   not connected   fee for THEIR plan + "Set up payouts with Stripe" (Express
 *                   onboarding on Stripe's hosted pages; Lokali never sees bank
 *                   or identity details)
 *   setup pending   "Finish setup" (Stripe still needs something)
 *   ready           the Buy-on-Lokali switch, payouts/tax chips, Stripe
 *                   dashboard link, link to Orders, and (F 2026-11-19) the
 *                   return rule shoppers see before paying (REQUIRED before
 *                   the switch can go on) + "ready within N days" (optional)
 *
 * Fees are shown in dollars on a $100 sale, from the rate the SERVER says this
 * storefront pays right now (status -> fee). A paid plan with no card on file
 * pays the base rate until a card is added (2026-11-19 fee rule).
 *
 * Routes (vendor JWT): POST {BILLING_BASE}/checkout/connect
 *   {action:'status'|'onboard'|'dashboard'|'toggle'|'settings', enabled,
 *    return_policy, pickup_days, ship_days}
 */
(function () {
  'use strict';
  // Selling 2026-12 (F: "card payments should live under Payments in the
  // profile, it's the natural place people expect it"): the card now mounts on
  // /vendor-dashboard/profile right under Payment Links. Settings keeps a small
  // pointer, and an old link to settings#lokali-checkout (Stripe's return trip
  // before the API change, bookmarks) is sent on to the profile.
  // Payments page 2026-12-04 (F: "I want the payments tab and the orders tab
  // to go live"): the card now lives on /vendor-dashboard/payments, beside the
  // Venmo / Cash App / Zelle links (lokali-payments-page.js builds the page and
  // the #lok-pay-cardslot this card fills). Profile and Settings only forward:
  // an old link or Stripe's return trip to profile#lokali-checkout or
  // settings#lokali-checkout lands on Payments; Settings keeps a short pointer.
  var PATH = window.location.pathname;
  var ON_PAYMENTS = /^\/vendor-dashboard\/payments/.test(PATH);
  var ON_PROFILE = /^\/vendor-dashboard\/profile/.test(PATH);
  var ON_SETTINGS = /^\/vendor-dashboard\/settings/.test(PATH);
  var HOME = '/vendor-dashboard/payments';
  if ((ON_PROFILE || ON_SETTINGS) && window.location.hash === '#lokali-checkout') { window.location.replace(HOME + window.location.search); return; }
  if (!ON_PAYMENTS && !ON_SETTINGS) return;

  var BASE = ((window.LOKALI_BILLING_BASE ? String(window.LOKALI_BILLING_BASE) : 'https://lokali-api.vercel.app/api/lokali')).replace(/\/$/, '');
  var URL_CONNECT = BASE + '/checkout/connect';
  var FEES_DEFAULT = { free: 5, pro: 3, featured: 1 };

  function $(id) { return document.getElementById(id); }
  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function token() {
    var A = window.LokaliAuth;
    if (!A || typeof A.token !== 'function') return Promise.reject(new Error('No auth session'));
    return Promise.resolve().then(function () { return A.token(); });
  }
  function post(body) {
    return token().then(function (jwt) {
      if (!jwt) throw new Error('Not signed in');
      return fetch(URL_CONNECT, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + jwt }, body: JSON.stringify(body || {}) });
    }).then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { ok: res.ok, status: res.status, data: d || {} }; }); });
  }

  var CSS =
    '#lokali-checkout{font-family:"Plus Jakarta Sans",system-ui,sans-serif;}' +
    '#lokali-checkout .gp-intro{font-size:14px;line-height:1.55;color:#4A4761;margin:0 0 14px;}' +
    '#lokali-checkout .gp-fee{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px;}' +
    '#lokali-checkout .gp-chip{display:inline-flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;font-size:13px;font-weight:600;background:#F1EDFB;color:#4A4761;border:1px solid #E5D4FD;}' +
    '#lokali-checkout .gp-chip.on{background:#EAFAF2;color:#1D6A45;border-color:#CDEFDC;}#lokali-checkout .gp-chip.warn{background:#FDE6F2;color:#B0006A;border-color:#F6B8D8;}' +
    '#lokali-checkout .gp-chip.you{background:#6002EE;color:#fff;border-color:#6002EE;}' +
    '#lokali-checkout .gp-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border-radius:999px;border:0;background:#6002EE;color:#fff;font-family:inherit;font-size:14px;font-weight:700;cursor:pointer;text-decoration:none;}' +
    '#lokali-checkout .gp-btn.ghost{background:#fff;color:#6002EE;border:1px solid #D9CFFB;}#lokali-checkout .gp-btn[disabled]{opacity:.6;cursor:default;}' +
    '#lokali-checkout .gp-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:12px;}' +
    '#lokali-checkout .gp-switch{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border:1px solid #DEDAEE;border-radius:14px;margin-top:14px;}' +
    '#lokali-checkout .gp-switch strong{font-size:14px;display:block;}#lokali-checkout .gp-switch span{font-size:12px;line-height:1.45;color:#6E6A85;}' +
    '#lokali-checkout .gp-tog{position:relative;width:46px;height:26px;flex:none;border-radius:999px;background:#CFCBE3;border:0;cursor:pointer;transition:background .15s;}' +
    '#lokali-checkout .gp-tog::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;transition:left .15s;box-shadow:0 1px 3px rgba(0,0,0,.2);}' +
    '#lokali-checkout .gp-tog[aria-checked="true"]{background:#6002EE;}#lokali-checkout .gp-tog[aria-checked="true"]::after{left:23px;}' +
    '#lokali-checkout .gp-msg{font-size:13px;line-height:1.45;margin-top:10px;color:#B1006A;display:none;}' +
    '#lokali-checkout .gp-fine{font-size:12px;color:#6E6A85;line-height:1.5;margin-top:12px;}' +
    '#lokali-checkout .gp-fine a,#lokali-checkout .gp-intro a,#lokali-checkout .gp-card a{color:#6002EE;font-weight:600;}' +
    '#lokali-checkout .gp-ex{background:#F7F6FC;border-radius:14px;padding:12px 14px;margin:0 0 14px;}' +
    '#lokali-checkout .gp-ex strong{display:block;font-size:14px;color:#3A3550;margin-bottom:4px;}' +
    '#lokali-checkout .gp-ex div{display:flex;justify-content:space-between;gap:12px;font-size:13px;color:#4A4761;padding:5px 0;border-top:1px solid #E9E6F5;}' +
    '#lokali-checkout .gp-card{background:#FFF7E8;border:1px solid #F6B8D8;border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.5;color:#7A4A00;margin:0 0 14px;}' +
    '#lokali-checkout .gp-set{border:1px solid #DEDAEE;border-radius:14px;padding:14px;margin-top:14px;}' +
    '#lokali-checkout .gp-set label{display:block;font-size:13px;line-height:1.45;font-weight:700;color:#3A3550;margin:0 0 2px;}' +
    '#lokali-checkout .gp-set .gp-help{font-size:12px;color:#6E6A85;margin:0 0 6px;line-height:1.5;}' +
    '#lokali-checkout .gp-set textarea,#lokali-checkout .gp-set input{width:100%;box-sizing:border-box;font-family:inherit;font-size:14px;padding:9px 11px;border:1px solid #DEDAEE;border-radius:10px;color:#1A1829;background:#fff;}' +
    '#lokali-checkout .gp-set textarea{min-height:64px;resize:vertical;}' +
    '#lokali-checkout .gp-days{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px;}' +
    '#lokali-checkout .gp-saved{font-size:13px;line-height:1.45;color:#1D6A45;font-weight:600;margin-left:4px;display:none;}' +
    '#lokali-checkout .gp-terms{display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border:1px solid #DEDAEE;border-radius:14px;margin-top:14px;font-size:13px;line-height:1.5;color:#3A3550;cursor:pointer;}' +
    '#lokali-checkout .gp-terms input{flex:none;width:18px;height:18px;margin:1px 0 0;accent-color:#6002EE;cursor:pointer;}' +
    '#lokali-checkout .gp-terms a{color:#6002EE;font-weight:600;}' +
    '#lokali-checkout .gp-agreed{font-size:12px;line-height:1.45;color:#1D6A45;margin-top:10px;}' +
    // Payments page 2026-12-05 redesign: one card level, rows split by fine lines, violet = done.
    '#lokali-checkout .pp-h2{font-size:20px;line-height:1.25;font-weight:700;color:#1A1829;margin:0 0 6px;}' +
    '#lokali-checkout .pp-h3{font-size:15px;font-weight:700;color:#1A1829;margin:22px 0 2px;}' +
    '#lokali-checkout .pp-p{font-size:14px;line-height:1.55;color:#4A4761;margin:6px 0 0;}#lokali-checkout .pp-p a{color:#6002EE;font-weight:600;}' +
    '#lokali-checkout .pp-sub{font-weight:400;color:#6E6A85;}' +
    '#lokali-checkout .pp-chips{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 4px;}#lokali-checkout .pp-chips span{font-size:13px;font-weight:600;background:#F1EDFB;color:#4B2FB3;padding:5px 11px;border-radius:999px;}' +
    '#lokali-checkout .pp-list{list-style:none;margin:14px 0 0;padding:0;}' +
    '#lokali-checkout .pp-item{display:flex;gap:12px;align-items:flex-start;padding:14px 0;border-top:1px solid #ECE8F8;}#lokali-checkout .pp-item:first-child{border-top:0;}' +
    '#lokali-checkout .pp-num{flex:none;width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;border:1px solid #E4DFF6;color:#6E6A85;background:#fff;}' +
    '#lokali-checkout .pp-item.now .pp-num{background:#6002EE;border-color:#6002EE;color:#fff;}#lokali-checkout .pp-item.done .pp-num{background:#F1EDFB;border-color:#F1EDFB;color:#6002EE;}' +
    '#lokali-checkout .pp-ib{flex:1;min-width:0;}#lokali-checkout .pp-it{font-size:15px;font-weight:700;color:#1A1829;line-height:1.4;padding-top:2px;}' +
    '#lokali-checkout .pp-item.later .pp-it{font-weight:600;color:#8A86A0;}' +
    '#lokali-checkout .pp-item .gp-terms{border:0;padding:4px 0 0;margin-top:8px;}#lokali-checkout .pp-item .gp-set{border:0;padding:0;margin-top:8px;}#lokali-checkout .pp-item .gp-set>label:first-child{display:none;}' +
    '#lokali-checkout .pp-link{background:none;border:0;padding:0 2px;font:inherit;font-size:14px;font-weight:700;color:#6002EE;cursor:pointer;text-decoration:underline;text-underline-offset:2px;min-height:32px;}' +
    '#lokali-checkout .pp-switch,#lokali-checkout .pp-row{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:12px 0;border-top:1px solid #ECE8F8;}' +
    '#lokali-checkout .pp-switch{margin-top:10px;}#lokali-checkout .pp-rows .pp-row:first-child{border-top:0;}' +
    '#lokali-checkout .pp-switch b,#lokali-checkout .pp-row b{display:block;font-size:14px;color:#1A1829;}#lokali-checkout .pp-switch span,#lokali-checkout .pp-row span{display:block;font-size:13px;line-height:1.5;color:#6E6A85;overflow-wrap:anywhere;}' +
    '#lokali-checkout .pp-row.pp-open{display:block;}#lokali-checkout .pp-row .gp-set{border:0;padding:0;margin:0;}' +
    '#lokali-checkout .pp-status{background:#F6F2FF;border-radius:14px;padding:16px;}' +
    '#lokali-checkout .pp-sh{display:flex;align-items:center;gap:10px;font-size:19px;font-weight:700;color:#1A1829;}' +
    '#lokali-checkout .pp-tick{flex:none;width:28px;height:28px;border-radius:50%;background:#6002EE;color:#fff;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:800;}' +
    '#lokali-checkout .pp-note{background:#FDE6F2;color:#7A1550;border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.5;margin:12px 0 0;}#lokali-checkout .pp-note a{color:#6002EE;font-weight:600;}' +
    '#lokali-checkout .pp-fold{margin-top:16px;border-top:1px solid #ECE8F8;padding-top:12px;}' +
    '#lokali-checkout .pp-fold summary{cursor:pointer;font-size:14px;font-weight:700;color:#6002EE;min-height:32px;display:flex;align-items:center;gap:8px;list-style:none;}#lokali-checkout .pp-fold summary::-webkit-details-marker{display:none;}' +
    '#lokali-checkout .pp-fold summary::after{content:"";width:7px;height:7px;border-right:2px solid #6002EE;border-bottom:2px solid #6002EE;transform:rotate(45deg) translateY(-2px);transition:transform .15s;}#lokali-checkout .pp-fold[open] summary::after{transform:rotate(-135deg) translateY(-2px);}' +
    '#lokali-checkout .pp-foldin{padding:4px 0 0;}' +
    '#lokali-checkout .pp-tbl div{display:flex;justify-content:space-between;gap:12px;font-size:13px;color:#4A4761;padding:6px 0;border-top:1px solid #F0EDF8;}#lokali-checkout .pp-tbl div:first-child{border-top:0;}#lokali-checkout .pp-tbl span:last-child{text-align:right;white-space:nowrap;}' +
    '#lokali-checkout .pp-days{margin-top:10px;}#lokali-checkout .pp-days summary{cursor:pointer;font-size:13px;font-weight:600;color:#6002EE;}' +
    '#lokali-checkout .pp-fine{font-size:13px;line-height:1.55;color:#6E6A85;margin:14px 0 0;}#lokali-checkout .pp-fine a{color:#6002EE;font-weight:600;}#lokali-checkout .pp-fine .pp-link{font-size:13px;min-height:0;}' +
    // Round 2 (2026-12-05, visual designer + writer, F "Yes, build it"): violet = tap,
    // green = on (brand guide: green is for done / yes / on only), grey = more info.
    // Three text levels: card title 20/800, row name 15/700, helper 14/400 grey.
    '#lokali-checkout .pp-h2{font-size:20px;font-weight:800;color:#1E1A2E;display:flex;align-items:center;gap:8px;flex-wrap:wrap;}' +
    '#lokali-checkout .pp-opt{font-size:12px;font-weight:700;color:#5B5670;border:1px solid #D3C6F1;border-radius:999px;padding:2px 9px;line-height:1.4;}' +
    '#lokali-checkout .pp-p{color:#5B5670;}#lokali-checkout .pp-h3{font-size:15px;font-weight:800;margin:20px 0 2px;}' +
    '#lokali-checkout .pp-item,#lokali-checkout .pp-switch,#lokali-checkout .pp-row{border-top-color:#ECE6F8;}' +
    '#lokali-checkout .pp-num{border:1.5px solid #D3C6F1;color:#5B5670;}' +
    '#lokali-checkout .pp-switch b,#lokali-checkout .pp-row b{font-size:15px;}#lokali-checkout .pp-switch span,#lokali-checkout .pp-row span{font-size:14px;color:#5B5670;}' +
    '#lokali-checkout .pp-status{background:#E0F5EB;padding:14px 16px;display:flex;gap:12px;align-items:flex-start;}' +
    '#lokali-checkout .pp-status .pp-tick{background:#17634A;width:26px;height:26px;}' +
    '#lokali-checkout .pp-st{font-size:17px;font-weight:800;color:#17634A;margin:0;line-height:1.35;}#lokali-checkout .pp-status .pp-p{color:#1A1829;margin:2px 0 0;}' +
    '#lokali-checkout .pp-btns{margin:12px 0 4px;}' +
    '#lokali-checkout .pp-pill{flex:none;min-height:32px;padding:0 14px;border-radius:999px;border:1px solid #D3C6F1;background:#fff;color:#6002EE;font:700 13px "Plus Jakarta Sans",system-ui,sans-serif;cursor:pointer;}' +
    '#lokali-checkout .pp-pill:hover{background:#F6F2FF;}' +
    '#lokali-checkout .pp-opts{display:grid;gap:8px;margin-top:12px;}' +
    '#lokali-checkout .pp-opt{display:flex;align-items:flex-start;gap:12px;width:100%;text-align:left;padding:12px 14px;border-radius:14px;border:1px solid #D3C6F1;background:#fff;cursor:pointer;font-family:"Plus Jakarta Sans",system-ui,sans-serif;min-height:44px;}' +
    '#lokali-checkout .pp-opt:hover{background:#FBF9FF;}#lokali-checkout .pp-opt.on{border-color:#6002EE;box-shadow:inset 0 0 0 1px #6002EE;background:#F6F2FF;}' +
    '#lokali-checkout .pp-opt:focus-visible{outline:3px solid #C9B6F7;outline-offset:2px;}' +
    '#lokali-checkout .pp-opt i{flex:none;width:18px;height:18px;margin-top:2px;border-radius:50%;border:2px solid #B9AEDD;background:#fff;box-sizing:border-box;}' +
    '#lokali-checkout .pp-opt.on i{border:5px solid #6002EE;}' +
    '#lokali-checkout .pp-opt b{display:block;font-size:15px;font-weight:700;color:#45415A;}#lokali-checkout .pp-opt span span{display:block;font-size:14px;line-height:1.5;color:#5B5670;font-weight:400;}' +
    '#lokali-checkout .pp-fold summary{color:#5B5670;font-weight:600;justify-content:space-between;}' +
    '#lokali-checkout .pp-fold summary::after{border-color:#5B5670;}#lokali-checkout .pp-fold+.pp-fold{margin-top:4px;}' +
    '@media(max-width:480px){#lokali-checkout .pp-btns .gp-btn{flex:1 1 100%;}}' +
    // 2026-12-07 redraw (docs/design/dashboard-rest-2026-12/payments, F yes): no boxes, ink
    // step circles, the open step is the page's one lavender block, one violet button per view,
    // 44px Edit/text buttons, the one shared dashboard switch with the word On/Off beside it.
    // Every rule is scoped to #lokali-checkout, which only exists on the Payments page
    // (Settings only gets the #lokali-pay-moved pointer, untouched here).
    '#lokali-checkout{color:#45415A;}' +
    '#lokali-checkout .pp-h2{font-size:19px;line-height:1.3;font-weight:800;letter-spacing:-.3px;color:#45415A;margin:0 0 8px;gap:6px;}' +
    '#lokali-checkout .pp-opt{font-size:12px;font-weight:700;color:#45415A;background:#F6F4FA;border:0;border-radius:6px;padding:2px 8px;line-height:18px;}' +
    '#lokali-checkout .pp-p{font-size:16px;line-height:1.5;color:#6E6A85;margin:8px 0 0;}' +
    '#lokali-checkout .pp-p a,#lokali-checkout .pp-note a,#lokali-checkout .gp-terms a,#lokali-checkout .pp-fine a{color:#45415A;font-weight:600;text-decoration:underline;text-underline-offset:3px;}' +
    '#lokali-checkout .pp-sub{color:#6E6A85;font-weight:400;font-size:14px;}' +
    '#lokali-checkout .gp-btn{min-height:52px;padding:0 24px;border-radius:12px;font-size:16px;font-weight:700;gap:8px;}' +
    '#lokali-checkout .gp-btn:hover{background:#5200CC;}' +
    '#lokali-checkout .gp-btn.ghost{min-height:48px;padding:0 20px;background:#fff;color:#45415A;border:1px solid #45415A;font-weight:600;}' +
    '#lokali-checkout .gp-btn.ghost:hover{background:#F6F4FA;}' +
    '#lokali-checkout .gp-btn[disabled],#lokali-checkout .gp-btn[disabled]:hover{background:#EDE9F5;color:#6E6A85;border-color:#EDE9F5;opacity:1;}' +
    '#lokali-checkout button:focus-visible,#lokali-checkout a:focus-visible,#lokali-checkout summary:focus-visible{outline:2px solid #6002EE;outline-offset:2px;border-radius:6px;}' +
    '#lokali-checkout .gp-row{gap:12px;margin-top:16px;}' +
    '#lokali-checkout .pp-link{min-height:44px;padding:0 4px;font-size:14px;font-weight:600;color:#45415A;text-underline-offset:3px;}' +
    '#lokali-checkout .pp-list{margin:16px 0 0;}' +
    '#lokali-checkout .pp-item{gap:14px;padding:16px 0;min-height:60px;border-top:1px solid #E7E1F3;align-items:flex-start;}' +
    '#lokali-checkout .pp-item:first-child{border-top:0;}' +
    '#lokali-checkout .pp-item:last-child{border-bottom:1px solid #E7E1F3;}' +
    '#lokali-checkout .pp-num{width:28px;height:28px;border:1.5px solid #45415A;color:#45415A;background:#fff;font-size:14px;font-weight:700;}' +
    '#lokali-checkout .pp-item.now .pp-num{background:#fff;border-color:#45415A;color:#45415A;}' +
    '#lokali-checkout .pp-item.done .pp-num{background:#45415A;border-color:#45415A;color:#fff;}' +
    '#lokali-checkout .pp-item.later .pp-num{border-color:#C9C4D6;color:#8A84A3;}' +
    '#lokali-checkout .pp-it{font-size:16px;font-weight:700;color:#45415A;padding-top:2px;}' +
    '#lokali-checkout .pp-item.later .pp-it{font-weight:600;color:#6E6A85;}' +
    '#lokali-checkout .pp-item.done .pp-it{font-weight:600;display:flex;align-items:center;flex-wrap:wrap;column-gap:6px;}' +
    '#lokali-checkout .pp-item.done .pp-it .pp-sub{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;flex:1 1 140px;min-width:0;}' +
    '#lokali-checkout .pp-item.done .pp-it .pp-link{margin-left:auto;}' +
    '#lokali-checkout .pp-item.now{background:#EEE6FD;border-radius:16px;padding:18px;margin:8px 0 16px;border-top:0;}' +
    '#lokali-checkout .pp-item.now+.pp-item{border-top:0;}' +
    '#lokali-checkout .pp-item.now .pp-p{font-size:14px;color:#5F5B78;margin-top:4px;}' +
    '#lokali-checkout .pp-item.now .gp-set label,#lokali-checkout .pp-item.now .gp-terms{color:#45415A;}' +
    '#lokali-checkout .pp-item.now .gp-help,#lokali-checkout .pp-item.now .gp-terms span{color:#5F5B78;}' +
    '#lokali-checkout .gp-set label{display:block;font-size:14px;font-weight:700;color:#45415A;margin:20px 0 6px;line-height:1.4;}' +
    '#lokali-checkout .gp-set .gp-help{font-size:14px;color:#6E6A85;margin:-2px 0 8px;line-height:1.5;}' +
    '#lokali-checkout .gp-set textarea,#lokali-checkout .gp-set input{font-size:16px;padding:11px 14px;border:1px solid #9478DC;border-radius:12px;color:#45415A;background:#fff;}' +
    '#lokali-checkout .gp-set input{height:48px;}#lokali-checkout .gp-set textarea{min-height:104px;}' +
    '#lokali-checkout .gp-set textarea::placeholder,#lokali-checkout .gp-set input::placeholder{color:#8A84A3;}' +
    '#lokali-checkout .gp-set textarea:focus,#lokali-checkout .gp-set input:focus{outline:none;border-color:#6002EE;box-shadow:0 0 0 1px #6002EE;}' +
    '#lokali-checkout .gp-days{gap:16px;margin-top:4px;}#lokali-checkout .gp-days label{margin-top:12px;}#lokali-checkout .gp-days input{max-width:120px;}' +
    '#lokali-checkout .pp-days{margin-top:12px;}' +
    '#lokali-checkout .pp-days summary{min-height:44px;display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600;color:#45415A;list-style:none;cursor:pointer;}' +
    '#lokali-checkout .pp-days summary::-webkit-details-marker{display:none;}' +
    '#lokali-checkout .pp-days summary::after{content:"";width:7px;height:7px;border-right:2px solid #8A84A3;border-bottom:2px solid #8A84A3;transform:rotate(45deg) translateY(-2px);transition:transform .15s;margin-left:4px;}' +
    '#lokali-checkout .pp-days[open] summary::after{transform:rotate(-135deg) translateY(-2px);}' +
    '#lokali-checkout .gp-saved{font-size:14px;font-weight:600;color:#45415A;margin-left:12px;}#lokali-checkout .gp-saved::before{content:"\\2713\\00a0";}' +
    '#lokali-checkout .gp-msg{font-size:14px;font-weight:600;line-height:1.5;color:#B0006A;margin-top:12px;}' +
    '#lokali-checkout .gp-terms,#lokali-checkout .pp-item .gp-terms{gap:12px;padding:6px 0;margin-top:12px;font-size:14px;color:#5F5B78;border:0;min-height:44px;}' +
    '#lokali-checkout .gp-terms input{width:22px;height:22px;accent-color:#45415A;}' +
    '#lokali-checkout .pp-switch,#lokali-checkout .pp-row{gap:14px;padding:12px 0;min-height:64px;border-top:1px solid #E7E1F3;}' +
    '#lokali-checkout .pp-item .pp-switch{border-top:0;padding-bottom:0;}' +
    '#lokali-checkout .pp-switch b,#lokali-checkout .pp-row b{font-size:16px;font-weight:700;color:#45415A;}' +
    '#lokali-checkout .pp-switch span,#lokali-checkout .pp-row span{font-size:14px;color:#6E6A85;}' +
    '#lokali-checkout .pp-rows{border-bottom:1px solid #E7E1F3;}#lokali-checkout .pp-rows .pp-row:first-child{border-top:1px solid #E7E1F3;}' +
    '#lokali-checkout .pp-row>div{min-width:0;}' +
    '#lokali-checkout .pp-pill{min-height:44px;min-width:64px;padding:0 16px;border-radius:12px;border:1px solid #E7E1F3;background:#fff;color:#45415A;font:600 14px "Plus Jakarta Sans",system-ui,sans-serif;}' +
    '#lokali-checkout .pp-pill:hover{background:#F6F4FA;}' +
    '#lokali-checkout .pp-row .gp-btn.ghost{flex:none;font-size:14px;}' +
    '#lokali-checkout .pp-h3{font-size:19px;font-weight:800;letter-spacing:-.3px;color:#45415A;margin:40px 0 12px;}' +
    // the one shared switch: 52x32 track inside a 44px tap area, word On/Off beside it
    '#lokali-checkout .pp-sw,#lokali-checkout .pp-row .pp-sw,#lokali-checkout .pp-switch .pp-sw{flex:none;display:inline-flex;align-items:center;gap:8px;}' +
    '#lokali-checkout .gp-tog{width:52px;height:44px;border-radius:0;background:transparent;padding:0;}' +
    '#lokali-checkout .gp-tog::before{content:"";position:absolute;left:0;top:6px;width:52px;height:32px;box-sizing:border-box;border-radius:16px;background:#fff;border:1.5px solid #8A84A3;transition:background .15s,border-color .15s;}' +
    '#lokali-checkout .gp-tog::after{top:11px;left:5px;width:22px;height:22px;background:#8A84A3;box-shadow:none;transition:left .15s,width .15s,height .15s,top .15s;}' +
    '#lokali-checkout .gp-tog[aria-checked="true"]{background:transparent;}' +
    '#lokali-checkout .gp-tog[aria-checked="true"]::before{background:#9478DC;border-color:#9478DC;}' +
    '#lokali-checkout .gp-tog[aria-checked="true"]::after{left:23px;top:9px;width:26px;height:26px;background:#fff;box-shadow:0 1px 2px rgba(69,65,90,.25);}' +
    '#lokali-checkout .pp-word,#lokali-checkout .pp-row .pp-word,#lokali-checkout .pp-switch .pp-word{display:inline;font-size:14px;font-weight:600;line-height:1.4;color:#45415A;min-width:24px;}' +
    '#lokali-checkout .gp-tog[aria-checked="true"]+.pp-word::before{content:"On";}#lokali-checkout .gp-tog[aria-checked="false"]+.pp-word::before{content:"Off";}' +
    // status once on: the one lavender block
    '#lokali-checkout .pp-status{background:#EEE6FD;border-radius:16px;padding:20px;gap:16px;align-items:center;}' +
    '#lokali-checkout .pp-status .pp-tick{width:36px;height:36px;background:#fff;color:#45415A;font-size:16px;}' +
    '#lokali-checkout .pp-st{font-size:19px;font-weight:800;color:#45415A;display:flex;align-items:center;gap:8px;}' +
    '#lokali-checkout .pp-st::before{content:"";flex:none;width:8px;height:8px;border-radius:50%;background:#17634A;}' +
    '#lokali-checkout .pp-status .pp-p{font-size:16px;color:#5F5B78;margin:2px 0 0;}' +
    '#lokali-checkout .pp-btns{margin:16px 0 0;}' +
    '#lokali-checkout .pp-note{background:#FDE6F2;color:#B0006A;border-radius:16px;padding:16px 20px;font-size:14px;font-weight:600;margin:16px 0 0;}' +
    // folds
    '#lokali-checkout .pp-fold{margin:0;border-top:0;border-bottom:1px solid #E7E1F3;padding:0;}' +
    '#lokali-checkout .pp-fold summary{min-height:56px;font-size:16px;font-weight:600;color:#45415A;gap:12px;}' +
    '#lokali-checkout .pp-fold summary::after{border-color:#8A84A3;margin-left:auto;flex:none;}' +
    '#lokali-checkout .pp-fold+.pp-fold{margin-top:0;}' +
    '#lokali-checkout .pp-fico{flex:none;color:#6E6A85;display:inline-flex;}' +
    '#lokali-checkout .pp-foldin{padding:0 0 16px;}#lokali-checkout .pp-foldin .pp-p{font-size:14px;margin:12px 0 0;}#lokali-checkout .pp-foldin .pp-p b{color:#45415A;}' +
    '#lokali-checkout .pp-tbl div{min-height:44px;align-items:center;font-size:14px;color:#6E6A85;padding:0;border-top:1px solid #E7E1F3;}#lokali-checkout .pp-tbl div:first-child{border-top:1px solid #E7E1F3;}' +
    '#lokali-checkout .pp-tbl span:last-child{font-weight:700;color:#45415A;}' +
    '#lokali-checkout .gp-intro{font-size:16px;color:#6E6A85;}' +
    '@media(max-width:599px){#lokali-checkout .pp-btns .gp-btn{flex:1 1 100%;}#lokali-checkout .gp-row>.gp-btn:not(.ghost){flex:1 1 100%;}#lokali-checkout .pp-row.pp-stripe .gp-btn{padding:0 14px;}}' +
    '@media(max-width:359px){#lokali-checkout .pp-row.pp-stripe{flex-wrap:wrap;}#lokali-checkout .pp-row.pp-stripe .gp-btn{flex:1 1 100%;}}' +
    '#lokali-checkout .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;}' +
    '#lokali-pay-moved{font-family:"Plus Jakarta Sans",system-ui,sans-serif;display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;}' +
    '#lokali-pay-moved p{margin:0;font-size:14px;line-height:1.5;color:#4A4761;}#lokali-pay-moved a{display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:999px;background:#6002EE;color:#fff;font-weight:700;font-size:14px;text-decoration:none;}' +
    '@media(max-width:480px){#lokali-checkout .gp-days{grid-template-columns:1fr;}#lokali-checkout .gp-row .gp-btn{flex:1 1 100%;}}';

  var state = { plan: 'free', fees: FEES_DEFAULT, st: null, fee: null };

  // The rate this storefront pays today: the server's answer when we have it
  // (it knows about complimentary plans and the card-on-file rule), else the
  // plan table.
  function myRate() {
    if (state.fee && isFinite(Number(state.fee.percent))) return Number(state.fee.percent);
    var f = state.fees, p = state.plan;
    return f[p] != null ? Number(f[p]) : Number(f.free);
  }
  function usd(n) { return '$' + (Math.round(n * 100) / 100).toFixed(2); }
  // WHO COVERS THE FEES (F 2026-12-12 "Yes, rebuild it"; server: checkout/connect
  // fee_payer + lib/fee-payer.ts, database: patch_price_includes_fees.sql). Three
  // settings. The price shoppers see on a listing already includes the fees the
  // customer covers; nothing is added at checkout. The server says whether the
  // database has the choice (fee_payer_ready); without it the row is not drawn.
  var PAYERS = ['vendor', 'shopper_card', 'shopper'];
  function takePayer(d) {
    if (!d) return;
    if (d.fee_payer_ready === true) state.payerReady = true;
    if (PAYERS.indexOf(d.fee_payer) >= 0) state.payer = d.fee_payer;
    if (d.fee_example) state.example = d.fee_example;
  }
  function payerRow() {
    if (!state.payerReady || !state.example) return '';
    var ex = state.example, cents = function (c) { return usd((Number(c) || 0) / 100); };
    var sub = function (k) { var e = ex[k] || {}; return 'Shoppers see ' + cents(e.shown_cents) + '. You keep ' + cents(e.keeps_cents) + '.'; };
    var opt = function (val, title) {
      var on = (state.payer || 'vendor') === val;
      return '<button type="button" class="pp-opt' + (on ? ' on' : '') + '" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-gp="payer-' + val + '"><i aria-hidden="true"></i><span><b>' + title + '</b><span>' + sub(val) + '</span></span></button>';
    };
    return '<div class="pp-row pp-open pp-payer"><div><b>Who covers the fees?</b><span>Example: a listing you price at ' + cents(ex.keep_cents) + '. You keep typing your own prices. Lokali shows shoppers the price with the fees included, so nothing is added at checkout. This is for your product listings; sales you take in person, deposits and tickets are not changed.</span></div>' +
      '<div class="pp-opts" role="radiogroup" aria-label="Who covers the fees?">' + opt('vendor', 'I cover the fees') + opt('shopper_card', 'My customer covers the card fee') + opt('shopper', 'My customer covers all fees') + '</div></div>';
  }
  // Payments page redesign 2026-12-05 (F: "not well designed. Check with the
  // experts" -> 4-expert review, docs/design/payments-page-2026-12/review-1205;
  // F: "Yes, build it"). Status first once card payments are on; while setting
  // up, ONE open step at a time, finished steps shrink to a line. Fees and tax
  // live in ONE fold whose title is the take-home line. One main button per view.
  // Money facts checked 12-05: Lokali hands back the card fee on the tax part
  // (lib/tax.ts cardFeeOnTaxCents), so "about $X of every $100" holds; refunds
  // return Lokali's fee (refund_application_fee); Stripe keeps its card fee;
  // disputes are answered on the vendor's Express page (Stripe covers losses,
  // so Manage disputes is always on there) and we email the vendor.
  function feeFold(st) {
    var f = state.fees, p = state.plan, rate = myRate();
    var stripeFee = 3.20, keep = 100 - rate - stripeFee;
    var tax = st.tax_by_lokali
      ? 'Texas sales tax: Lokali works it out at checkout, collects it from the shopper and sends it to the state. Nothing to set up. You still list these sales on your own sales tax return as marketplace sales.'
      : (st.tax_active ? 'Texas sales tax: Stripe adds the right sales tax at checkout.' : 'Texas sales tax: prices are charged as listed for now. Lokali will collect Texas sales tax at checkout soon; nothing for you to set up.');
    var agreed = '';
    if (st.terms_agreed_at) {
      var d = new Date(st.terms_agreed_at);
      agreed = '<p class="pp-p">You agreed to the card payment terms' + (isNaN(d) ? '' : ' on ' + esc(d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }))) + '. <a href="/terms" target="_blank" rel="noopener">Read them</a></p>';
    }
    // Customer covers fees (2026-12-12): the listing prices already include them.
    var theirs = state.payerReady && (state.payer === 'shopper' || state.payer === 'shopper_card');
    var all = state.payer === 'shopper';
    return '<details class="pp-fold"><summary>' + ICO_WALLET + (theirs ? 'Your listing prices include ' + (all ? 'the fees' : 'the card fee') : 'You keep about ' + usd(keep) + ' of every $100 sale') + '</summary><div class="pp-foldin">' +
      (theirs ? '<p class="pp-p">The price shoppers see on your listings is a little higher than the price you type, so that ' + (all ? 'the two fees below are' : 'Stripe\u2019s card fee below is') + ' covered. Sales you take in person, deposits and tickets are not changed.</p>' : '') +
      '<div class="pp-tbl"><div><span>Lokali (' + fmtPct(rate) + ')</span><span>' + usd(rate) + '</span></div>' +
      '<div><span>Stripe card fee (2.9% + 30 cents)</span><span>' + usd(stripeFee) + '</span></div>' +
      '<div><span>Sales tax</span><span>Added on top, paid by the shopper</span></div></div>' +
      '<p class="pp-p">Fees come out by themselves before the money reaches your bank. There is no bill.</p>' +
      '<p class="pp-p">' + tax + '</p>' +
      '<p class="pp-p"><b>Fees on each plan:</b> ' + ['free', 'pro', 'featured'].map(function (c) { return (c === 'free' ? 'Free' : c === 'pro' ? 'Pro' : 'Featured') + ' ' + fmtPct(f[c]) + (c === p ? ' (yours)' : ''); }).join(' · ') + '</p>' +
      agreed + '</div></details>';
  }
  function cardNote() {
    if (!(state.fee && state.fee.needs_card)) return '';
    return '<div class="pp-note">Your plan\'s ' + fmtPct(state.fee.with_card_percent) + ' rate starts once your card is on file. Until then, Lokali\'s fee is ' + fmtPct(state.fee.percent) + ' per sale. <a href="/vendor-dashboard/settings#settings-current-plan">Add a card under Your plan</a></div>';
  }
  function fmtPct(n) { var v = Number(n); return (isFinite(v) ? (Math.round(v * 100) / 100) : 5) + '%'; }
  function readyWords(st) {
    var a = [];
    if (st.pickup_days != null) a.push('Pickup or delivery in ' + st.pickup_days + ' day' + (Number(st.pickup_days) === 1 ? '' : 's'));
    if (st.ship_days != null) a.push('ships in ' + st.ship_days + ' day' + (Number(st.ship_days) === 1 ? '' : 's'));
    return a.length ? a.join(', ') : 'Not set. Shoppers read “the vendor will be in touch”.';
  }
  function toggleHtml(on) {
    // Redraw 12-07: the word On/Off beside the switch comes from CSS (follows aria-checked).
    return '<span class="pp-sw"><button type="button" class="gp-tog" role="switch" aria-checked="' + (on ? 'true' : 'false') + '" aria-label="Show Add to bag on my products" data-gp="toggle"></button><span class="pp-word" aria-hidden="true"></span></span>';
  }
  var ICO_WALLET = '<span class="pp-fico" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M19 7V5a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V6"/><path d="M16 14h.01"/></svg></span>';
  var ICO_RECEIPT = '<span class="pp-fico" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg></span>';
  function helpLine() {
    return '<details class="pp-fold"><summary>' + ICO_RECEIPT + 'Refunds and disputes</summary><div class="pp-foldin"><p class="pp-p">Refund a sale from your <a href="/vendor-dashboard/orders">Orders</a> page: Lokali\'s fee comes back to you, Stripe keeps its card fee.</p><p class="pp-p">If a shopper disputes a charge with their bank, we email you and you answer it on your <button type="button" class="pp-link" data-gp="dashboard">Stripe page</button>, which also shows your payouts and bank.</p></div></details>';
  }

  function statusView(st) {
    var html = '<div class="pp-status" role="status"><span class="pp-tick" aria-hidden="true">&#10003;</span><div><p class="pp-st">Card payments are on</p>' +
      '<p class="pp-p">' + (st.payouts_enabled ? 'Stripe pays your bank by itself.' : 'Shoppers can pay you now. Stripe is still checking your bank, so payouts start once that’s done (usually a day).') + '</p></div></div>' +
      '<div class="gp-row pp-btns"><button type="button" class="gp-btn" data-gp="take">Take a payment in person</button><a class="gp-btn ghost" href="/vendor-dashboard/orders">Your orders</a></div>';
    html += cardNote();
    html += '<h3 class="pp-h3">Your rules</h3><div class="pp-rows">';
    if (state.edit) {
      html += '<div class="pp-row pp-open">' + settingsBox(st) + '</div>';
    } else {
      html += '<div class="pp-row"><div><b>Returns</b><span>' + esc(st.return_policy) + '</span></div><button type="button" class="pp-pill" data-gp="edit" aria-label="Edit returns">Edit</button></div>' +
        '<div class="pp-row"><div><b>Ready within</b><span>' + esc(readyWords(st)) + '</span></div><button type="button" class="pp-pill" data-gp="edit" aria-label="Edit ready within">Edit</button></div>';
    }
    html += '<div class="pp-row"><div><b>Add to bag on my products</b><span>Priced, in-stock items can be bought online. Others keep Inquire.</span></div>' + toggleHtml(true) + '</div>';
    // F 2026-12-07 yes: "Your Stripe page" row, so the Orders dispute line ("Open Stripe
    // dashboard") points at something real. Same existing data-gp="dashboard" action as the
    // fold's "Stripe page" link (server: createLoginLink); nothing new on the server.
    html += payerRow();
    html += '<div class="pp-row pp-stripe"><div><b>Your Stripe page</b><span>Payouts, your bank and any disputes.</span></div><button type="button" class="gp-btn ghost" data-gp="dashboard">Open Stripe dashboard</button></div></div>';
    html += feeFold(st) + helpLine();
    return html;
  }

  function item(cls, n, title, inner) {
    return '<li class="pp-item ' + cls + '"><span class="pp-num" aria-hidden="true">' + (cls === 'done' ? '&#10003;' : n) + '</span><div class="pp-ib">' +
      '<div class="pp-it">' + (cls === 'done' ? '<span class="sr">Done: </span>' : '') + title + '</div>' + (inner || '') + '</div></li>';
  }
  function setupView(st, bank, rule) {
    var html = '<h2 class="pp-h2">' + (st.connected ? 'Finish setting up card payments' : 'Take cards through Lokali') + ' <span class="pp-opt">Optional</span></h2>';
    if (!st.connected) html += '<p class="pp-p">Shoppers pay by card at your booth, online, or as a deposit. The money goes straight to your bank. Lokali keeps a small fee on card sales only.</p>';
    html += cardNote();
    var i1;
    if (!st.connected) {
      i1 = item('now', 1, 'Connect your bank', '<p class="pp-p">Stripe keeps your bank and ID details. Lokali never sees your full account number.</p><div class="gp-row"><button type="button" class="gp-btn" data-gp="onboard">Connect my bank</button></div>');
    } else if (!st.charges_enabled) {
      i1 = item('now', 1, 'Finish connecting your bank', '<p class="pp-p">Stripe still needs ' + (Number(st.requirements_due) ? Number(st.requirements_due) + ' thing' + (Number(st.requirements_due) === 1 ? '' : 's') : 'a little more') + ' from you. Cards switch on within minutes of finishing.</p>' +
        '<div class="gp-row"><button type="button" class="gp-btn" data-gp="onboard">Finish with Stripe</button><button type="button" class="pp-link" data-gp="status">I finished, check again</button></div>');
    } else {
      i1 = item('done', 1, 'Bank connected' + (st.payouts_enabled ? '' : '<span class="pp-sub"> Stripe is still checking it for payouts, usually a day.</span>'));
    }
    var i2;
    if (!bank) i2 = item('later', 2, 'Your return rule');
    else if (!rule || state.edit) i2 = item('now', 2, 'Your return rule', settingsBox(st));
    else i2 = item('done', 2, 'Return rule: <span class="pp-sub">' + esc(st.return_policy) + '</span> <button type="button" class="pp-link" data-gp="edit">Edit</button>');
    var i3;
    if (!bank || !rule || state.edit) i3 = item('later', 3, 'Turn on card payments');
    else i3 = item('now', 3, 'Turn on card payments', termsBox(st) +
      '<div class="pp-switch"><div><b>Show Add to bag on my products</b><span>You can switch it off any time.</span></div>' + toggleHtml(false) + '</div>');
    html += '<ol class="pp-list">' + i1 + i2 + i3 + '</ol>';
    html += feeFold(st);
    if (st.connected) html += helpLine();
    return html;
  }

  function render() {
    var st = state.st || { connected: false };
    var body = $('lk-gp-body');
    if (!body) return;
    var bank = !!st.connected && !!st.charges_enabled;
    var rule = !!String(st.return_policy || '').trim();
    var on = !!st.checkout_enabled;
    body.innerHTML = (on ? statusView(st) : setupView(st, bank, rule)) + '<div class="gp-msg" id="lk-gp-msg" role="status"></div>';
    try { document.dispatchEvent(new CustomEvent('lok:pay-state', { detail: { on: on } })); } catch (e) {}
    body.querySelectorAll('[data-gp]').forEach(function (b) { b.addEventListener('click', function () { act(b.getAttribute('data-gp'), b); }); });
  }

  // "Take a payment in person" (lokali-take-payment.js, normally on Orders):
  // loaded from this script's own folder the first time it is tapped.
  var SELF_DIR = ((document.currentScript && document.currentScript.src) || '').replace(/[^\/]*$/, '');
  function openTake(btn) {
    if (window.LokaliTake && window.LokaliTake.open) { window.LokaliTake.open(); return; }
    if (!SELF_DIR) { window.location.assign('/vendor-dashboard/orders'); return; }
    busy(btn, true, 'Opening');
    var s = document.createElement('script');
    s.src = SELF_DIR + 'lokali-take-payment.js';
    s.onload = function () { busy(btn, false); if (window.LokaliTake && window.LokaliTake.open) window.LokaliTake.open(); else window.location.assign('/vendor-dashboard/orders'); };
    s.onerror = function () { busy(btn, false); window.location.assign('/vendor-dashboard/orders'); };
    document.head.appendChild(s);
  }

  // What shoppers are told before they pay (F 2026-11-19). The return rule is
  // required before the Buy switch can go on; the two day counts are optional.
  function settingsBox(st) {
    return '<div class="gp-set">' +
      '<label for="lk-gp-policy">Your return rule</label>' +
      '<div class="gp-help">Shoppers see this before they pay. Needed before card payments can go on. Say it your way: "All sales final", "Returns within 7 days, unused".</div>' +
      '<textarea id="lk-gp-policy" maxlength="300" placeholder="All sales final. Damaged in transit? Tell us within 3 days.">' + esc(st.return_policy || '') + '</textarea>' +
      '<details class="pp-days"' + (st.pickup_days != null || st.ship_days != null ? ' open' : '') + '><summary>Ready-within days (optional)</summary><div class="gp-days">' +
        '<div><label for="lk-gp-pickup">Pickup or delivery ready within</label><div class="gp-help">Days. Leave blank and shoppers read "the vendor will be in touch".</div>' +
        '<input id="lk-gp-pickup" type="number" inputmode="numeric" min="1" max="60" step="1" placeholder="2" value="' + (st.pickup_days != null ? esc(st.pickup_days) : '') + '"></div>' +
        '<div><label for="lk-gp-ship">Shipped orders leave within</label><div class="gp-help">Days. Only shown on items you ship.</div>' +
        '<input id="lk-gp-ship" type="number" inputmode="numeric" min="1" max="60" step="1" placeholder="5" value="' + (st.ship_days != null ? esc(st.ship_days) : '') + '"></div>' +
      '</div></details>' +
      '<div class="gp-row"><button type="button" class="gp-btn" data-gp="settings">Save</button>' + (state.edit ? '<button type="button" class="pp-link" data-gp="cancel">Cancel</button>' : '') + '<span class="gp-saved" id="lk-gp-saved">Saved</span></div>' +
      '</div>';
  }

  // Card payment terms (F 2026-11-20): a vendor ticks this once before the Buy
  // switch can go on; the server keeps the dated record (vendor_checkout_consent).
  function termsBox(st) {
    if (st.terms_agreed_at) return '';   // the dated line now sits in the fees fold
    return '<label class="gp-terms" for="lk-gp-terms"><input type="checkbox" id="lk-gp-terms"' + (state.tick ? ' checked' : '') + '>' +
      '<span>I agree to the card payment terms in section 6 of Lokali\'s <a href="/terms" target="_blank" rel="noopener">Terms of Service</a>: I am the seller, payments go to my own Stripe account, and Lokali keeps the fee shown below on each order.</span></label>';
  }

  function say(msg) { var m = $('lk-gp-msg'); if (!m) return; m.textContent = msg || ''; m.style.display = msg ? 'block' : 'none'; }
  function busy(b, on, label) { if (!b) return; if (on) { b.dataset.t = b.textContent; b.disabled = true; b.textContent = label || 'One moment'; } else { b.disabled = false; if (b.dataset.t) b.textContent = b.dataset.t; } }

  var NEED_RULE = 'Add your return rule above and save it first. Shoppers see it before they pay.';
  var NEED_TERMS = 'Tick the box to agree to the card payment terms first.';
  function dayVal(id) { var el = $(id); var v = el ? String(el.value || '').trim() : ''; if (!v) return null; var n = Math.floor(Number(v)); return (isFinite(n) && n >= 1 && n <= 60) ? n : NaN; }
  function act(kind, btn) {
    if (kind === 'edit') { state.edit = true; render(); var pe = $('lk-gp-policy'); if (pe) pe.focus(); return; }
    if (kind === 'cancel') { state.edit = false; say(''); render(); return; }
    if (kind === 'take') { openTake(btn); return; }
    if (kind.indexOf('payer-') === 0) {
      var want = kind.slice(6);
      if (PAYERS.indexOf(want) < 0 || (state.payer || 'vendor') === want) return;
      // This changes the prices shoppers see, right away: ask first.
      var ask = want === 'vendor'
        ? 'Your listings go back to exactly the prices you typed, right away. Go ahead?'
        : 'The price shoppers see on your product listings changes right away, to include ' + (want === 'shopper' ? 'the fees' : 'the card fee') + '. You can switch back any time. Go ahead?';
      if (!window.confirm(ask)) return;
      var was = state.payer || 'vendor';
      state.payer = want; render();
      post({ action: 'fee_payer', payer: want }).then(function (r) {
        if (!r.ok) { state.payer = was; render(); say(r.data.error === 'not_ready' || r.data.error === 'not_open' || r.data.error === 'no_rate' ? 'This choice is not switched on for your storefront yet.' : 'Could not save that. Try again in a moment.'); return; }
        takePayer(r.data); if (r.data.fee) state.fee = r.data.fee; render();
        var n = Number(r.data.listings_changed) || 0, ls = n === 1 ? '1 listing' : n + ' listings';
        say(want === 'vendor' ? 'Saved. ' + (n ? ls + ' back to the price you typed.' : 'The fees come out of each sale again.') : 'Saved. ' + (n ? ls + ' now show' + (n === 1 ? 's' : '') + ' the price with ' + (want === 'shopper' ? 'the fees' : 'the card fee') + ' included.' : 'New listings will show the price with ' + (want === 'shopper' ? 'the fees' : 'the card fee') + ' included.'));
      }).catch(function () { state.payer = was; render(); say('That didn\u2019t go through. Check your connection and try again.'); });
      return;
    }
    if (kind === 'settings') {
      var pol = $('lk-gp-policy') ? String($('lk-gp-policy').value || '').replace(/\s+/g, ' ').trim() : '';
      var pd = dayVal('lk-gp-pickup'), sd = dayVal('lk-gp-ship');
      if (pd !== null && isNaN(pd) || sd !== null && isNaN(sd)) { say('Days must be a whole number from 1 to 60, or blank.'); return; }
      busy(btn, true, 'Saving');
      post({ action: 'settings', return_policy: pol, pickup_days: pd, ship_days: sd }).then(function (r) {
        busy(btn, false);
        if (!r.ok) { say(r.data.error === 'return_policy_required' ? 'Card payments are on, so the return rule cannot be empty. Turn the switch off first if you want to remove it.' : (r.data.error || 'Could not save that.')); return; }
        state.st = Object.assign({}, state.st || {}, r.data.state || {}); say('');
        var wasRule = !!pol;
        var tk = $('lk-gp-terms'); state.tick = !!(tk && tk.checked);
        if (wasRule) state.edit = false;
        render();
        var ok = $('lk-gp-saved'); if (ok) { ok.style.display = 'inline'; setTimeout(function () { ok.style.display = 'none'; }, 2500); }
        if (wasRule) { var sw = document.querySelector('#lokali-checkout .pp-item.now .gp-tog'); if (sw) sw.closest('.pp-item').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      }).catch(function () { busy(btn, false); say('Could not save that.'); });
      return;
    }
    if (kind === 'toggle') {
      var next = btn.getAttribute('aria-checked') !== 'true';
      if (next && !(state.st && String(state.st.return_policy || '').trim())) { say(NEED_RULE); var pf = $('lk-gp-policy'); if (pf) pf.focus(); return; }
      var tb = $('lk-gp-terms');
      var agree = !!(tb && tb.checked);
      if (next && !(state.st && state.st.terms_agreed_at) && !agree) { say(NEED_TERMS); if (tb) tb.focus(); return; }
      btn.setAttribute('aria-checked', next ? 'true' : 'false');
      post({ action: 'toggle', enabled: next, agree_terms: agree }).then(function (r) {
        if (!r.ok) {
          btn.setAttribute('aria-checked', next ? 'false' : 'true');
          var e = r.data.error;
          say(e === 'return_policy_required' ? NEED_RULE : e === 'terms_required' ? NEED_TERMS : (e || 'Could not save that.'));
          return;
        }
        state.st = Object.assign({}, state.st || {}, r.data.state || {}); say('');
        render();
      }).catch(function () { btn.setAttribute('aria-checked', next ? 'false' : 'true'); say('Could not save that.'); });
      return;
    }
    busy(btn, true, kind === 'status' ? 'Checking' : 'Opening Stripe');
    post({ action: kind }).then(function (r) {
      if (!r.ok) { say(r.data.error || 'Stripe did not answer. Try again in a moment.'); busy(btn, false); return; }
      if (r.data.url) { window.location.assign(r.data.url); return; }
      state.st = r.data.state || state.st; if (r.data.fee) state.fee = r.data.fee; takePayer(r.data); render();
    }).catch(function () { say('That didn\u2019t go through. Check your connection and try again. If it keeps happening, sign out and back in.'); busy(btn, false); });
  }

  function loadPlanAndFees() {
    var c = window.LokaliSupabase;
    var feesP = (c && typeof c.from === 'function')
      ? c.from('plan').select('code, checkout_fee_percent').then(function (r) {
          var f = {}; (r && r.data || []).forEach(function (row) { if (row && row.code) f[String(row.code).toLowerCase()] = Number(row.checkout_fee_percent); });
          return (f.free != null && f.pro != null && f.featured != null) ? f : FEES_DEFAULT;
        }).catch(function () { return FEES_DEFAULT; })
      : Promise.resolve(FEES_DEFAULT);
    // past_due / paused count as paid here, matching getMyBilling's own notion of a paid plan.
    var planP = (window.LokaliAPI && window.LokaliAPI.plans && window.LokaliAPI.plans.getMyBilling)
      ? window.LokaliAPI.plans.getMyBilling().then(function (res) { var b = (res && (res.data || res)) || {}; var p = String(b.plan || 'free').toLowerCase(); var s = String(b.plan_status || '').toLowerCase(); return (s === '' || s === 'active' || s === 'trialing' || s === 'past_due' || s === 'paused') ? p : 'free'; }).catch(function () { return 'free'; })
      : Promise.resolve('free');
    return Promise.all([feesP, planP]).then(function (a) { state.fees = a[0]; state.plan = a[1]; });
  }

  function mount(tries) {
    tries = tries || 0;
    if ($('lokali-checkout')) return;
    var planEl = $('settings-current-plan');
    // Profile: right under Payment Links (the profile script builds that box,
    // so wait for it). Settings: a short pointer where the card used to be.
    var anchor = ON_PAYMENTS ? $('lok-pay-cardslot')
      : ($('lokali-spotlight') || $('lok-verify-section') || (planEl && planEl.closest ? planEl.closest('section') : null));
    if (!anchor) { if (tries < 80) setTimeout(function () { mount(tries + 1); }, 250); return; }
    // F 2026-11-23: card payments open storefront by storefront. Ask the server
    // first; a storefront that is not open (open !== true, also any older
    // server or a failed call) sees no card at all.
    if (mount.asked) return; mount.asked = true;
    loadPlanAndFees().then(function () { return post({ action: 'status' }); }).then(function (r) {
      if (!(r && r.ok && r.data && r.data.open === true)) {
        if (ON_PAYMENTS) anchor.innerHTML = '<div class="lok-pp-quiet">Card payments on Lokali are opening storefront by storefront. <a href="/contact-us">Ask us</a>.</div>';
        return;
      }
      if (ON_SETTINGS) { pointer(anchor); return; }
      build(anchor, r);
    }).catch(function () {});
  }

  function pointer(anchor) {
    if ($('lokali-pay-moved')) return;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var sec = document.createElement('section');
    var look = document.querySelector('.section-12');
    sec.className = look ? look.className.replace(/\blok-set-sec\b/, '').trim() : anchor.className;
    sec.id = 'lokali-pay-moved';
    sec.innerHTML = '<p><strong>Card payments moved.</strong> Find them on the Payments page, with your Venmo, Cash App and Zelle links.</p><a href="' + HOME + '">Open Payments</a>';
    anchor.insertAdjacentElement('afterend', sec);
  }

  function build(anchor, first) {
    if ($('lokali-checkout')) return;
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var sec = document.createElement('section');
    sec.id = 'lokali-checkout';
    if (ON_PAYMENTS) {
      sec.className = 'lok-pp-gp';
      sec.innerHTML = '<div id="lk-gp-body"><div class="gp-intro">Checking your setup</div></div>';
      anchor.innerHTML = '';
      anchor.appendChild(sec);
    } else {
    var look = document.querySelector('.section-12');
    sec.className = look ? look.className.replace(/\blok-set-sec\b/, '').trim() : anchor.className;
    sec.innerHTML = '<div class="form-heading-div">' +
      '<svg width="22" height="22" viewBox="0 0 576 512" fill="#6002EE" aria-hidden="true" style="flex:none"><path d="M64 32C28.7 32 0 60.7 0 96v32h576V96c0-35.3-28.7-64-64-64H64zM576 224H0v192c0 35.3 28.7 64 64 64h448c35.3 0 64-28.7 64-64V224zM112 352h64c8.8 0 16 7.2 16 16s-7.2 16-16 16h-64c-8.8 0-16-7.2-16-16s7.2-16 16-16zm112 16c0-8.8 7.2-16 16-16h128c8.8 0 16 7.2 16 16s-7.2 16-16 16H240c-8.8 0-16-7.2-16-16z"/></svg>' +
      '<div class="section-heading">Card payments</div></div>' +
      '<div class="gp-intro">Shoppers fill a bag and pay by card right on your Lokali pages. The money goes to your bank; you hand over, deliver or ship as usual and mark it done on your Orders page.</div>' +
      '<div id="lk-gp-body"><div class="gp-intro">Checking your setup</div></div>';
    anchor.insertAdjacentElement('afterend', sec);
    }
    Promise.resolve(first).then(function (r) {
      state.st = r.ok ? r.data.state : { connected: false };
      state.fee = (r.ok && r.data.fee) || null;
      if (r.ok) takePayer(r.data);
      render(sec);
      if (!r.ok && r.status !== 404) say(r.data.error || '');
    }).catch(function () { state.st = { connected: false }; render(sec); });
    if (window.location.hash === '#lokali-checkout') setTimeout(function () { sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 500);
    // No Refresh button any more (experts 12-05): coming back to the tab after
    // Stripe re-checks quietly while Stripe still owes something.
    if (ON_PAYMENTS) document.addEventListener('visibilitychange', function () {
      var st0 = state.st;
      if (document.visibilityState !== 'visible' || state.edit || !st0 || !st0.connected || (st0.charges_enabled && st0.payouts_enabled)) return;
      post({ action: 'status' }).then(function (r) { if (r && r.ok && r.data && r.data.state) { state.st = r.data.state; if (r.data.fee) state.fee = r.data.fee; takePayer(r.data); render(); } }).catch(function () {});
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { mount(0); });
  else mount(0);
})();
