/*
 * Lokali - vendor dashboard Payments page (/vendor-dashboard/payments).
 * F 2026-12-04: "I want the payments tab and the orders tab to go live too."
 * Five-expert review: docs/design/payments-page-2026-12/ in the Lokali repo.
 *
 * The Webflow page is an API duplicate of Events/Leads (same dashboard shell),
 * so this script adopts the #lok-leads-page mount, hides the shell's Leads
 * heading + "People who reached out to you" line, and draws (2026-12-05
 * redesign, one column): card payments, deposits (service storefronts only),
 * other ways to get paid (tags + an editor that opens on tap). Was two cards:
 *
 *   1. Card payments on Lokali  -> #lok-pay-cardslot, filled by
 *      lokali-get-paid.js (bank, return rule, switch, fee for THEIR plan,
 *      Texas tax note). That file asks the server whether the storefront is
 *      open and writes a quiet "Ask us" line if not.
 *   2. Paid straight to you     -> Venmo / Cash App / PayPal.Me / Zelle /
 *      other link, with its OWN Save. Writes ONLY these six columns through
 *      LokaliSupabaseAPI.vendors.updateProfile (column-whitelisted, own row by
 *      RLS). The Profile page no longer has these boxes and no longer sends
 *      them on save (lokali-profile-page-embed.js, same release), so neither
 *      page can blank what the other saved.
 *
 * Same validation as LokaliAPI.vendors.updateMe (lokali-api-adapter.js):
 * handles 1-30 of letters/digits/._- (a pasted URL or @/$ is stripped), the
 * other link https only, Zelle 3-80 of [A-Za-z0-9._@+-() ]. An invalid value
 * is refused with a field-named message, never silently saved as blank.
 */
(function () {
  'use strict';
  if (!/^\/vendor-dashboard\/payments(\/|$)/.test(String(window.location.pathname || ''))) return;

  var VIOLET = '#6002EE', INK = '#1A1829', BODY = '#4A4761', MUTED = '#6E6A85', LINE = '#E4DFF6';
  var FIELDS = [
    { key: 'venmo_username',  id: 'lok-pp-venmo',   label: 'Venmo username',               ph: 'For example, your-venmo-name (no @)', kind: 'handle', help: 'Use a Venmo business profile for sales (Venmo\u2019s rule).' },
    { key: 'cashapp_cashtag', id: 'lok-pp-cashapp', label: 'Cash App $Cashtag',            ph: 'For example, yourcashtag (no $)',      kind: 'handle' },
    { key: 'paypalme_slug',   id: 'lok-pp-paypal',  label: 'PayPal.Me',                    ph: 'For example, yourpaypalname',          kind: 'handle' },
    { key: 'zelle_contact',   id: 'lok-pp-zelle',   label: 'Zelle (email or U.S. mobile)', ph: 'For example, you@business.com',        kind: 'zelle' },
    { key: 'other_pay_url',   id: 'lok-pp-other',   label: 'Other payment link',           ph: 'https://\u2026',                            kind: 'url' },
    { key: 'other_pay_label', id: 'lok-pp-olabel',  label: 'Button name (optional)', ph: 'For example, Buy Me a Coffee',       kind: 'label' }
  ];
  var NAMES = { venmo_username: 'Venmo username', cashapp_cashtag: 'Cash App cashtag', paypalme_slug: 'PayPal.Me name', zelle_contact: 'Zelle email or phone', other_pay_url: 'Payment link' };

  function $(id) { return document.getElementById(id); }
  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  function normHandle(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return '';
    s = s.replace(/^https?:\/\//i, '').replace(/^www\./i, '')
      .replace(/^venmo\.com\/(u\/)?/i, '').replace(/^account\.venmo\.com\/(u\/)?/i, '')
      .replace(/^cash\.app\//i, '').replace(/^paypal\.me\//i, '');
    s = s.replace(/^[@$]/, '').replace(/\/.*$/, '').trim();
    return /^[A-Za-z0-9._-]{1,30}$/.test(s) ? s : null;
  }
  function normUrl(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return '';
    if (!/^https:\/\//i.test(s)) { if (/^[a-z]+:/i.test(s)) return null; s = 'https://' + s; }
    try { var u = new URL(s); return u.protocol === 'https:' ? u.href : null; } catch (e) { return null; }
  }
  function normZelle(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return '';
    return /^[A-Za-z0-9._@+\-() ]{3,80}$/.test(s) ? s : null;
  }

  // 2026-12-05 redesign (4-expert review, F "Yes, build it"): one column, one
  // card level, pill buttons, violet/lavender for done, nothing open by default.
  var CSS =
    '#lok-payments-page{font-family:"Plus Jakarta Sans",system-ui,sans-serif;color:' + BODY + ';max-width:720px;}' +
    '#lok-payments-page *{box-sizing:border-box;}' +
    '.lok-pp-h1{font-size:30px;line-height:1.15;font-weight:700;color:' + INK + ';margin:0 0 6px;letter-spacing:-.01em;}' +
    '.lok-pp-sub{font-size:15px;line-height:1.55;color:' + MUTED + ';margin:0 0 22px;max-width:62ch;}' +
    '.lok-pp-grid{display:flex;flex-direction:column;gap:16px;}' +
    '.lok-pp-card{background:#fff;border:1px solid ' + LINE + ';border-radius:16px;padding:22px;}' +
    '.lok-pp-title{font-size:17px;font-weight:700;color:' + INK + ';margin:0 0 4px;}' +
    '.lok-pp-text{font-size:14px;line-height:1.55;color:' + BODY + ';margin:0 0 8px;}' +
    '.lok-pp-text a{color:' + VIOLET + ';font-weight:600;}' +
    '.lok-pp-quiet{font-size:14px;line-height:1.55;color:' + BODY + ';background:#F7F6FC;border-radius:12px;padding:12px 14px;}' +
    '.lok-pp-quiet a{color:' + VIOLET + ';font-weight:600;}' +
    '.lok-pp-chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 4px;}' +
    '.lok-pp-chips span{font-size:13px;font-weight:600;background:#F1EDFB;color:#4B2FB3;padding:6px 12px;border-radius:999px;overflow-wrap:anywhere;}' +
    '.lok-pp-fields{display:grid;grid-template-columns:1fr;gap:12px;margin:14px 0 0;}' +
    '.lok-pp-fields label{display:block;font-size:13px;font-weight:600;color:' + INK + ';margin:0 0 5px;}' +
    '.lok-pp-fields small{display:block;font-size:12px;font-weight:400;color:' + MUTED + ';margin:-2px 0 5px;}' +
    '.lok-pp-fields input{width:100%;height:44px;border:1px solid ' + LINE + ';border-radius:10px;padding:0 12px;font:400 16px "Plus Jakarta Sans",system-ui,sans-serif;color:' + INK + ';background:#fff;}' +
    '.lok-pp-fields input:focus{outline:none;border-color:' + VIOLET + ';box-shadow:0 0 0 3px rgba(96,2,238,.15);}' +
    '.lok-pp-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:14px 0 0;}' +
    '.lok-pp-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 20px;border-radius:999px;border:1px solid ' + VIOLET + ';background:' + VIOLET + ';color:#fff;font:700 14px "Plus Jakarta Sans",system-ui,sans-serif;cursor:pointer;}' +
    '.lok-pp-btn.ghost{background:#fff;color:' + VIOLET + ';border-color:#D9CFFB;}' +
    '.lok-pp-btn[disabled]{opacity:.6;cursor:default;}' +
    '.lok-pp-link{background:none;border:0;padding:0 2px;font:700 14px "Plus Jakarta Sans",system-ui,sans-serif;color:' + VIOLET + ';cursor:pointer;text-decoration:underline;text-underline-offset:2px;min-height:32px;}' +
    '.lok-pp-line{display:flex;justify-content:space-between;align-items:center;gap:14px;padding:10px 0 0;}' +
    '.lok-pp-line b{display:block;font-size:14px;color:' + INK + ';}.lok-pp-line span{display:block;font-size:13px;line-height:1.5;color:' + MUTED + ';}' +
    '.lok-pp-ok{font-size:14px;font-weight:600;color:#1D6A45;display:none;}' +
    '.lok-pp-err{font-size:14px;line-height:1.5;color:#B42318;display:none;margin:10px 0 0;}' +
    '.lok-pp-fine{font-size:13px;line-height:1.5;color:' + MUTED + ';margin:12px 0 0;}' +
    '.lok-pp-gp{margin:0;}' +
    // Round 2 (2026-12-05, visual designer + writer, F "Yes, build it"): two equal ways
    // to get paid with "or" between them before cards are on; three text levels;
    // lavender only on things you tap; saved apps as white rows; guide link.
    '.lok-pp-sub{margin:0 0 6px;color:#4A4761;}' +
    '.lok-pp-guide{display:inline-block;font-size:14px;font-weight:600;color:' + VIOLET + ';text-decoration:none;margin:0 0 18px;}.lok-pp-guide:hover{text-decoration:underline;}' +
    '.lok-pp-grid{gap:0;}.lok-pp-grid>.lok-pp-card{margin:0 0 24px;}' +
    '.lok-pp-card{padding:20px;}.lok-pp-title{font-size:20px;font-weight:800;color:#1E1A2E;}' +
    '.lok-pp-text{color:#5B5670;}' +
    '.lok-pp-or{display:flex;align-items:center;gap:10px;color:#8A86A0;font-size:13px;font-weight:600;margin:-10px 0 14px;}.lok-pp-or:before,.lok-pp-or:after{content:"";flex:1;height:1px;background:#D3C6F1;}' +
    '.lok-pp-chips{display:block;margin:10px 0 0;}' +
    '.lok-pp-chips div{display:flex;justify-content:space-between;align-items:center;gap:12px;border:1px solid #D3C6F1;border-radius:12px;padding:12px 14px;margin:0 0 8px;font-size:14px;color:#5B5670;}' +
    '.lok-pp-chips b{font-size:15px;color:' + INK + ';flex:none;}.lok-pp-chips span{overflow-wrap:anywhere;text-align:right;min-width:0;background:none;padding:0;border-radius:0;font-size:14px;font-weight:400;color:#5B5670;}' +
    '#lok-payments-page [hidden]{display:none !important;}' +
    '.lok-pp-btn.ghost{border-color:#9478DC;}' +
    '.lok-pp-line b{font-size:15px;}.lok-pp-line span{font-size:14px;color:#5B5670;}' +
    '.lok-pp-pill{flex:none;min-height:32px;padding:0 14px;border-radius:999px;border:1px solid #D3C6F1;background:#fff;color:' + VIOLET + ';font:700 13px "Plus Jakarta Sans",system-ui,sans-serif;cursor:pointer;}.lok-pp-pill:hover{background:#F6F2FF;}' +
    '.lok-pp-own-links{display:flex;flex-wrap:wrap;gap:8px 20px;margin:10px 0 0;}.lok-pp-own-links a{display:inline-flex;align-items:center;min-height:32px;}' +
    '.lok-pp-foot{text-align:center;font-size:14px;color:#5B5670;margin:4px 0 0;}.lok-pp-foot a{color:' + VIOLET + ';font-weight:600;text-decoration:none;}' +
    '@media(max-width:480px){#lok-pp-open-row .lok-pp-btn{flex:1 1 100%;}}' +
    // 2026-12-07 redraw (docs/design/dashboard-rest-2026-12/payments, F yes): no boxed cards,
    // sections on the white page split by space and fine lines; 32/800 title; one violet
    // button per view; Edit/Set it 44px; saved apps as rows; Etsy links as rows. From 1180px
    // two columns (card payments left; your own apps, deposits, Etsy right) with "or" in the
    // 56px gap. Look only: every id, save, check and server call is unchanged.
    '#lok-payments-page{color:#45415A;max-width:680px;}' +
    '#lok-payments-page .lok-pp-h1{font-size:28px;font-weight:800;letter-spacing:-1px;color:#45415A;margin:0;line-height:1.15;}' +
    '#lok-payments-page .lok-pp-sub{font-size:16px;line-height:1.5;color:#6E6A85;margin:10px 0 0;max-width:640px;}' +
    '#lok-payments-page .lok-pp-guide{display:inline-flex;align-items:center;min-height:44px;margin:6px 0 0;font-size:14px;font-weight:600;color:#45415A;text-decoration:underline;text-underline-offset:3px;}' +
    '#lok-payments-page a:focus-visible,#lok-payments-page button:focus-visible{outline:2px solid #6002EE;outline-offset:2px;border-radius:6px;}' +
    '#lok-payments-page .lok-pp-grid{display:block;margin-top:28px;}' +
    '#lok-payments-page .lok-pp-grid>.lok-pp-card{background:none;border:0;border-radius:0;padding:0;margin:0 0 40px;box-shadow:none;}' +
    '#lok-payments-page .lok-pp-title{font-size:19px;line-height:1.3;font-weight:800;letter-spacing:-.3px;color:#45415A;margin:0 0 8px;}' +
    '#lok-payments-page .lok-pp-text{font-size:16px;line-height:1.5;color:#6E6A85;margin:0 0 8px;}' +
    '#lok-payments-page .lok-pp-text b{color:#45415A !important;}' +
    '#lok-payments-page .lok-pp-text a,#lok-payments-page .lok-pp-quiet a,#lok-payments-page .lok-pp-foot a{color:#45415A;font-weight:600;text-decoration:underline;text-underline-offset:3px;}' +
    '#lok-payments-page .lok-pp-quiet{background:none;padding:0;border-radius:0;font-size:16px;color:#6E6A85;}' +
    '#lok-payments-page .lok-pp-loading{display:flex;align-items:center;gap:10px;background:#EEE6FD;border-radius:16px;padding:16px 20px;color:#5F5B78;}' +
    '#lok-payments-page .lok-pp-loading::before{content:"";flex:none;width:16px;height:16px;border-radius:50%;border:2px solid #9478DC;border-right-color:transparent;animation:lokpps 1s linear infinite;}' +
    '@keyframes lokpps{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){#lok-payments-page .lok-pp-loading::before{animation:none;}}' +
    '#lok-payments-page .lok-pp-or{display:flex;align-items:center;gap:14px;margin:-8px 0 32px;font-size:14px;font-weight:600;color:#6E6A85;}' +
    '#lok-payments-page .lok-pp-or:before,#lok-payments-page .lok-pp-or:after{background:#E7E1F3;}' +
    '#lok-payments-page .lok-pp-btn{min-height:52px;padding:0 24px;border-radius:12px;font-size:16px;font-weight:700;}' +
    '#lok-payments-page .lok-pp-btn:hover{background:#5200CC;}' +
    '#lok-payments-page .lok-pp-btn.ghost{min-height:48px;padding:0 20px;background:#fff;color:#45415A;border:1px solid #45415A;font-weight:600;}' +
    '#lok-payments-page .lok-pp-btn.ghost:hover{background:#F6F4FA;}' +
    '#lok-payments-page .lok-pp-btn[disabled],#lok-payments-page .lok-pp-btn[disabled]:hover{background:#EDE9F5;color:#6E6A85;border-color:#EDE9F5;opacity:1;}' +
    '#lok-payments-page .lok-pp-link{min-height:44px;padding:0 4px;font-size:14px;font-weight:600;color:#45415A;text-underline-offset:3px;}' +
    '#lok-payments-page .lok-pp-row{gap:12px;margin:16px 0 0;}' +
    '#lok-payments-page .lok-pp-chips{margin:12px 0 0;border-top:1px solid #E7E1F3;}' +
    '#lok-payments-page .lok-pp-chips div{border:0;border-bottom:1px solid #E7E1F3;border-radius:0;padding:0;margin:0;min-height:48px;font-size:16px;}' +
    '#lok-payments-page .lok-pp-chips b{font-size:16px;font-weight:700;color:#45415A;}#lok-payments-page .lok-pp-chips span{font-size:16px;color:#6E6A85;}' +
    '#lok-payments-page .lok-pp-fields{gap:0;margin:8px 0 0;}' +
    '#lok-payments-page .lok-pp-fields label{font-size:14px;font-weight:700;color:#45415A;margin:20px 0 6px;}' +
    '#lok-payments-page .lok-pp-fields small{font-size:14px;color:#6E6A85;margin:-2px 0 8px;}' +
    '#lok-payments-page .lok-pp-fields input{height:48px;border:1px solid #9478DC;border-radius:12px;padding:0 14px;color:#45415A;}' +
    '#lok-payments-page .lok-pp-fields input::placeholder{color:#8A84A3;}' +
    '#lok-payments-page .lok-pp-fields input:focus{border-color:#6002EE;box-shadow:0 0 0 1px #6002EE;}' +
    '#lok-payments-page .lok-pp-err{font-size:14px;font-weight:600;color:#B0006A;margin:12px 0 0;}' +
    '#lok-payments-page .lok-pp-ok{font-size:14px;font-weight:600;color:#45415A;}#lok-payments-page .lok-pp-ok::before{content:"\\2713\\00a0";}' +
    '#lok-payments-page .lok-pp-fine{font-size:14px;line-height:1.5;color:#6E6A85;margin:16px 0 0;}' +
    '#lok-payments-page .lok-pp-line{gap:14px;padding:12px 0;min-height:64px;border-bottom:1px solid #E7E1F3;}' +
    '#lok-payments-page .lok-pp-line b{font-size:16px;font-weight:700;color:#45415A;}#lok-payments-page .lok-pp-line span{font-size:14px;color:#6E6A85;}' +
    '#lok-payments-page .lok-pp-line>div{min-width:0;}' +
    '#lok-payments-page .lok-pp-pill{min-height:44px;min-width:64px;padding:0 16px;border-radius:12px;border:1px solid #E7E1F3;background:#fff;color:#45415A;font:600 14px "Plus Jakarta Sans",system-ui,sans-serif;}' +
    '#lok-payments-page .lok-pp-pill:hover{background:#F6F4FA;}' +
    '#lok-payments-page #lok-pp-rule input[type=radio]{width:22px;height:22px;accent-color:#45415A !important;}' +
    '#lok-payments-page #lok-pp-rule label{min-height:44px;align-items:center !important;gap:12px !important;font-size:16px !important;color:#45415A !important;margin:0 !important;padding:4px 0;}' +
    '#lok-payments-page #lok-pp-rd{width:64px !important;height:44px !important;border:1px solid #9478DC !important;border-radius:12px !important;font-size:16px !important;color:#45415A;text-align:center;}' +
    '#lok-payments-page .lok-pp-own-links{display:block;margin:12px 0 0;border-top:1px solid #E7E1F3;}' +
    '#lok-payments-page .lok-pp-own-links a{display:flex;justify-content:space-between;align-items:center;min-height:52px;border-bottom:1px solid #E7E1F3;font-size:16px;font-weight:600;color:#45415A;text-decoration:none;}' +
    '#lok-payments-page .lok-pp-own-links a::after{content:"";width:7px;height:7px;border-right:2px solid #8A84A3;border-bottom:2px solid #8A84A3;transform:rotate(-45deg);margin-right:6px;}' +
    '#lok-payments-page .lok-pp-own-links a:hover{color:#6002EE;}' +
    '#lok-payments-page .lok-pp-foot{text-align:left;font-size:14px;color:#6E6A85;margin:0;}' +
    '@media(min-width:600px){#lok-payments-page .lok-pp-h1{font-size:32px;letter-spacing:-.9px;}}' +
    '@media(min-width:992px){#lok-payments-page{max-width:760px;}}' +
    '@media(min-width:1180px){#lok-payments-page{max-width:1120px;}' +
      '#lok-payments-page .lok-pp-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);grid-template-rows:auto auto auto auto 1fr;column-gap:56px;position:relative;}' +
      '#lok-payments-page .lok-pp-grid>*{grid-column:2;}' +
      '#lok-payments-page .lok-pp-grid>section[aria-label="Card payments on Lokali"]{grid-column:1;grid-row:1/-1;}' +
      '#lok-payments-page .lok-pp-grid>.lok-pp-or{grid-column:1;grid-row:1/-1;justify-self:end;align-self:stretch;width:56px;margin:0 -56px 40px 0;display:block;position:relative;}' +
      '#lok-payments-page .lok-pp-grid>.lok-pp-or[hidden]{display:none !important;}' +
      '#lok-payments-page .lok-pp-grid>.lok-pp-or:after{content:none;}' +
      '#lok-payments-page .lok-pp-grid>.lok-pp-or:before{content:"";position:absolute;left:27px;top:0;bottom:0;width:1px;height:auto;background:#E7E1F3;}' +
      '#lok-payments-page .lok-pp-or span{position:absolute;left:50%;top:40px;transform:translate#lok-payments-page(-50%);background:#fff;padding:4px 6px;}' +
      '#lok-payments-page .lok-pp-foot{margin-top:0;}}';

  function cardsHtml() {
    var fields = FIELDS.map(function (f) {
      return '<div' + (f.kind === 'label' ? ' id="lok-pp-olabel-wrap"' : '') + '><label for="' + f.id + '">' + esc(f.label) + '</label>' + (f.help ? '<small>' + esc(f.help) + '</small>' : '') +
        '<input id="' + f.id + '" type="text" maxlength="' + (f.kind === 'label' ? 40 : 256) + '" autocomplete="off" placeholder="' + esc(f.ph) + '"></div>';
    }).join('');
    return '' +
      '<h1 class="lok-pp-h1">Payments</h1>' +
      '<p class="lok-pp-sub">Two ways to get paid. Use one, both, or neither. Shoppers can always send you a message.</p>' +
      '<a class="lok-pp-guide" id="lok-pp-guide" href="' + GUIDE + '" hidden>Not sure which to use? Read Getting paid on Lokali\u00a0\u2192</a>' +
      '<div class="lok-pp-grid" id="lok-pp-grid">' +
        '<section class="lok-pp-card" aria-label="Card payments on Lokali">' +
          '<div id="lok-pay-cardslot"><div class="lok-pp-quiet lok-pp-loading">Checking your setup</div></div>' +
        '</section>' +
        '<div class="lok-pp-or" id="lok-pp-or" aria-hidden="true" hidden><span>or</span></div>' +
        '<section class="lok-pp-card" id="lok-pp-dep" aria-labelledby="lok-pp-dep-t" hidden>' +
          '<h2 class="lok-pp-title" id="lok-pp-dep-t">Deposits for bookings</h2>' +
          '<p class="lok-pp-text">Agreed a price? Press <b style="color:' + INK + '">Ask for payment</b> on their lead in <a href="/vendor-dashboard/leads">Leads</a> to take a deposit by card. Works for lessons, beauty, coaching, wellness and legal work.</p>' +
          '<div id="lok-pp-rule"></div>' +
        '</section>' +
        '<section class="lok-pp-card" id="lok-pp-direct" aria-labelledby="lok-pp-direct-t">' +
          '<h2 class="lok-pp-title" id="lok-pp-direct-t">Use your own Venmo, Cash App, Zelle or PayPal</h2>' +
          '<p class="lok-pp-text" id="lok-pp-direct-sub">Add your name and shoppers see a Pay button on your storefront. No Lokali fee.</p>' +
          '<div class="lok-pp-chips" id="lok-pp-chips"></div>' +
          '<div class="lok-pp-row" id="lok-pp-open-row"><button type="button" class="lok-pp-btn ghost" id="lok-pp-open">+ Add a payment link</button></div>' +
          '<div id="lok-pp-editor" hidden>' +
            '<div class="lok-pp-fields">' + fields + '</div>' +
            '<div class="lok-pp-err" id="lok-pp-err" role="alert"></div>' +
            '<div class="lok-pp-row"><button type="button" class="lok-pp-btn" id="lok-pp-save">Save links</button><button type="button" class="lok-pp-link" id="lok-pp-cancel">Cancel</button><span class="lok-pp-ok" id="lok-pp-ok" role="status">Saved</span></div>' +
            '<p class="lok-pp-fine">Type just your username and we build the link. These sales happen outside Lokali: they don’t show on your Orders page, any sales tax on them is yours to handle, and you lower your stock yourself (the Sold 1 button on Products). Zelle and Cash App payments have no buyer protection.</p>' +
          '</div>' +
        '</section>' +
        // F 2026-12-06 ("perfect"): the Buy link on a product and the Website link on a
        // service already send shoppers to the vendor's own shop; this card says so.
        '<section class="lok-pp-card" id="lok-pp-own" aria-labelledby="lok-pp-own-t">' +
          '<h2 class="lok-pp-title" id="lok-pp-own-t">Already sell on Etsy, Shopify or your own website?</h2>' +
          '<p class="lok-pp-text">Keep it. Open any product or service here and paste the link to that same item on your shop. Shoppers find you on Lokali, tap the button, and pay on your site like always. No Lokali fee.</p>' +
          '<p class="lok-pp-text lok-pp-own-links"><a href="/vendor-dashboard/products">Add links to my products</a><a href="/vendor-dashboard/services">Add links to my services</a></p>' +
        '</section>' +
      '</div>' +
      '<p class="lok-pp-foot" id="lok-pp-foot" hidden>Questions? <a href="' + GUIDE + '">Read Getting paid on Lokali</a></p>';
  }

  // Saved links as small tags; the six boxes open only on Add / Edit.
  var saved = {};
  function paintChips() {
    var host = $('lok-pp-chips'), btn = $('lok-pp-open'), sub = $('lok-pp-direct-sub');
    if (!host) return;
    var tags = [];
    if (saved.venmo_username) tags.push(['Venmo', saved.venmo_username]);
    if (saved.cashapp_cashtag) tags.push(['Cash App', '$' + saved.cashapp_cashtag]);
    if (saved.paypalme_slug) tags.push(['PayPal', saved.paypalme_slug]);
    if (saved.zelle_contact) tags.push(['Zelle', saved.zelle_contact]);
    if (saved.other_pay_url) tags.push([saved.other_pay_label || 'Other link', String(saved.other_pay_url).replace(/^https?:\/\//, '')]);
    host.innerHTML = tags.map(function (t) { return '<div><b>' + esc(t[0]) + '</b><span>' + esc(t[1]) + '</span></div>'; }).join('');
    var tt = $('lok-pp-direct-t'); if (tt) tt.textContent = tags.length ? 'Your own payment apps' : 'Use your own Venmo, Cash App, Zelle or PayPal';
    host.style.display = tags.length ? '' : 'none';
    if (btn) btn.textContent = tags.length ? 'Edit payment links' : '+ Add a payment link';
    if (sub) sub.textContent = tags.length ? 'Shown as Pay buttons on your storefront. No Lokali fee.' : 'Add your name and shoppers see a Pay button on your storefront. No Lokali fee.';
  }
  function labelVis() {
    var w = $('lok-pp-olabel-wrap'), u = $('lok-pp-other');
    if (w) w.style.display = (u && String(u.value || '').trim()) ? '' : 'none';
  }
  function openEditor(on) {
    var ed = $('lok-pp-editor'), row = $('lok-pp-open-row');
    if (!ed) return;
    ed.hidden = !on; if (row) row.style.display = on ? 'none' : '';
    if (on) { fill(saved); labelVis(); var first = $(FIELDS[0].id); if (first) first.focus(); }
    else { dirty = false; showErr(''); }
  }

  // #231 the deposit cancellation rule (asked first inside Ask for payment, changed here).
  var BASE = ((window.LOKALI_BILLING_BASE ? String(window.LOKALI_BILLING_BASE) : 'https://lokali-api.vercel.app/api/lokali')).replace(/\/$/, '');
  function ruleWords(r) {
    if (!r) return 'Not set yet. You\u2019ll pick it the first time you ask for a deposit, or here.';
    if (r.kind === 'none') return 'Not refundable if the customer cancels.';
    if (r.kind === 'full') return 'Full refund if they cancel ' + Number(r.days) + ' or more days before.';
    return 'Half back if they cancel ' + Number(r.days) + ' or more days before.';
  }
  function paintRule(host, vid, rule, editing) {
    if (!editing) {
      host.innerHTML = '<div class="lok-pp-line"><div><b>Cancellation rule</b><span>' + esc(ruleWords(rule)) + '</span></div><button type="button" class="lok-pp-pill" id="lok-pp-redit">' + (rule ? 'Edit' : 'Set it') + '</button></div>' +
        '<span class="lok-pp-ok" id="lok-pp-rok" role="status">Saved</span>';
      $('lok-pp-redit').addEventListener('click', function () { paintRule(host, vid, rule, true); });
      return;
    }
    var k = rule ? rule.kind : 'full', d = rule && Number(rule.days) > 0 ? Math.round(Number(rule.days)) : 7;
    function opt(v, t) { return '<label style="display:flex;gap:8px;align-items:flex-start;font-size:14px;color:' + INK + ';margin:6px 0;"><input type="radio" name="lok-pp-rk" value="' + v + '"' + (k === v ? ' checked' : '') + ' style="margin-top:3px;accent-color:' + VIOLET + ';"> <span>' + t + '</span></label>'; }
    var days = '<input type="number" id="lok-pp-rd" min="1" max="90" value="' + d + '" style="width:64px;height:34px;border:1px solid ' + LINE + ';border-radius:8px;padding:0 8px;margin:0 4px;font:400 14px \'Plus Jakarta Sans\',sans-serif;">';
    host.innerHTML = '<div style="margin:6px 0 0;">' + opt('full', 'Full refund if they cancel ' + days + ' or more days before') + opt('half', 'Half back if they cancel that many days before') + opt('none', 'Not refundable if they cancel') + '</div>' +
      '<p class="lok-pp-fine">If you cancel the job, the customer always gets the whole deposit back. A change applies to new payment links; links already sent keep the rule they showed.</p>' +
      '<div class="lok-pp-err" id="lok-pp-rerr" role="alert"></div>' +
      '<div class="lok-pp-row"><button type="button" class="lok-pp-btn" id="lok-pp-rsave">Save rule</button><button type="button" class="lok-pp-link" id="lok-pp-rcancel">Cancel</button></div>';
    $('lok-pp-rcancel').addEventListener('click', function () { paintRule(host, vid, rule, false); });
    var btn = $('lok-pp-rsave');
    btn.addEventListener('click', function () {
      var r = host.querySelector('input[name=lok-pp-rk]:checked'), kind = r ? r.value : 'full', days = Math.round(Number($('lok-pp-rd').value));
      var err = $('lok-pp-rerr'); err.style.display = 'none';
      if (kind !== 'none' && !(days >= 1 && days <= 90)) { err.textContent = 'Pick a number of days between 1 and 90.'; err.style.display = 'block'; return; }
      var A = window.LokaliAuth; if (!A || typeof A.token !== 'function') { err.textContent = 'Sign in again, then save.'; err.style.display = 'block'; return; }
      btn.disabled = true; btn.textContent = 'Saving';
      Promise.resolve().then(function () { return A.token(); }).then(function (jwt) {
        return fetch(BASE + '/deposit/rule', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + jwt }, body: JSON.stringify({ vendors_id: vid, kind: kind, days: kind === 'none' ? null : days }) });
      }).then(function (res) { return res.json().catch(function () { return {}; }).then(function (dd) { return { ok: res.ok, d: dd }; }); }).then(function (x) {
        btn.disabled = false; btn.textContent = 'Save rule';
        if (!x.ok || !x.d.rule) { err.textContent = 'That didn\u2019t save. Try again in a moment.'; err.style.display = 'block'; return; }
        paintRule(host, vid, x.d.rule, false);
        var ok = $('lok-pp-rok'); if (ok) { ok.style.display = 'inline'; setTimeout(function () { ok.style.display = 'none'; }, 2500); }
      }, function () { btn.disabled = false; btn.textContent = 'Save rule'; err.textContent = 'That didn\u2019t save. Try again in a moment.'; err.style.display = 'block'; });
    });
  }
  function loadRule() {
    var host = $('lok-pp-rule'), c = window.LokaliSupabase, tries = 0;
    if (!host) return;
    (function go() {
      c = window.LokaliSupabase;
      if (!c || typeof c.rpc !== 'function') { if (tries++ < 60) setTimeout(go, 250); return; }
      c.rpc('current_vendor_id').then(function (r) {
        var vid = r && r.data; if (vid == null) return;
        // Deposits are for services: the card shows only to a storefront with an
        // active service, or one that already set a rule (experts 12-05).
        var svcP = c.from('services').select('id').eq('vendors_id', vid).eq('is_active', true).limit(1)
          .then(function (y) { return !!(y && !y.error && y.data && y.data.length); }, function () { return false; });
        var ruleP = c.from('vendor_deposit_rules').select('kind, days').eq('vendors_id', vid).maybeSingle();
        Promise.all([svcP, ruleP]).then(function (a) {
          var x = a[1];
          if (x && x.error) return;   // before the database part exists: say nothing
          var rule = (x && x.data) || null;
          if (!a[0] && !rule) return;
          var sec = $('lok-pp-dep'); if (sec) sec.hidden = false;
          paintRule(host, vid, rule, false);
        }, function () {});
      }, function () {});
    })();
  }

  var vendorId = null, dirty = false;

  function fill(v) {
    FIELDS.forEach(function (f) { var el = $(f.id); if (el) el.value = v && v[f.key] != null ? String(v[f.key]) : ''; });
  }
  function showErr(msg) { var e = $('lok-pp-err'); if (!e) return; e.textContent = msg || ''; e.style.display = msg ? 'block' : 'none'; }

  function collect() {
    var out = {}, bad = null;
    FIELDS.forEach(function (f) {
      if (bad) return;
      var raw = ($(f.id) || {}).value;
      var v;
      if (f.kind === 'handle') v = normHandle(raw);
      else if (f.kind === 'url') v = normUrl(raw);
      else if (f.kind === 'zelle') v = normZelle(raw);
      else v = String(raw == null ? '' : raw).trim().slice(0, 40);
      if (v === null) { bad = f; return; }
      out[f.key] = v;
    });
    if (bad) {
      var why = bad.kind === 'url' ? ' must be a web address starting with https://.'
        : bad.kind === 'zelle' ? ' should be the email or U.S. mobile number you use with Zelle.'
        : ' looks off: letters, numbers, dots, dashes or underscores only, no spaces, up to 30.';
      return { error: NAMES[bad.key] + why + ' Nothing was saved.', field: bad.id };
    }
    if (!out.other_pay_url) out.other_pay_label = '';
    return { fields: out };
  }

  function save(btn) {
    showErr('');
    var c = collect();
    if (c.error) { showErr(c.error); var fe = $(c.field); if (fe) fe.focus(); return; }
    var SB = window.LokaliSupabaseAPI;
    if (!vendorId || !SB || !SB.vendors || !SB.vendors.updateProfile) { showErr('We couldn\u2019t reach Lokali, so nothing changed. Try again in a moment.'); return; }
    btn.disabled = true; btn.textContent = 'Saving';
    SB.vendors.updateProfile(vendorId, c.fields).then(function (res) {
      btn.disabled = false; btn.textContent = 'Save links';
      if (!res || res.error) { showErr('That didn\u2019t save. Try again in a moment.'); return; }
      saved = Object.assign({}, c.fields, (res && res.data) || {});
      fill(saved);
      dirty = false;
      paintChips();
      openEditor(false);
      try { if (window.LokaliAPI && window.LokaliAPI.vendors && window.LokaliAPI.vendors.invalidateMe) window.LokaliAPI.vendors.invalidateMe(); } catch (e) {}
      var ob = $('lok-pp-open'); if (ob) { var t0 = ob.textContent; ob.textContent = 'Saved \u2713'; setTimeout(function () { ob.textContent = t0; }, 2000); }
    }, function () { btn.disabled = false; btn.textContent = 'Save links'; showErr('That didn\u2019t save. Try again in a moment.'); });
  }

  // Round 2: before card payments are on, the two ways to get paid sit together
  // with "or" between them (deposits, which need cards, move below). Once cards
  // are on: card box, deposits, your own apps. lokali-get-paid.js says which.
  var GUIDE = '/vendor-resources/getting-paid';
  function order(on) {
    var g = $('lok-pp-grid'), or = $('lok-pp-or'), dir = $('lok-pp-direct'), dep = $('lok-pp-dep');
    if (!g || !or || !dir || !dep) return;
    or.hidden = !!on;
    if (on) { g.appendChild(dep); g.appendChild(dir); }
    else { g.appendChild(or); g.appendChild(dir); g.appendChild(dep); }
    var own = $('lok-pp-own'); if (own) g.appendChild(own);   // always last
  }
  // The guide link shows only once the guide page is really there (no dead link).
  function showGuide() {
    try {
      fetch(GUIDE, { method: 'HEAD', credentials: 'omit' }).then(function (r) {
        if (!r || !r.ok) return;
        var a = $('lok-pp-guide'), f = $('lok-pp-foot');
        if (a) a.hidden = false; if (f) f.hidden = false;
      }, function () {});
    } catch (e) {}
  }

  function hideShell(mount) {
    try {
      document.title = 'Payments | Lokali';
      var hs = document.querySelectorAll('h1, h2, .heading, .page-heading');
      for (var i = 0; i < hs.length; i++) { if (/^\s*(Leads|Events|Payments)\s*$/.test(hs[i].textContent || '') && !mount.contains(hs[i])) { hs[i].style.display = 'none'; break; } }
      var subs = document.querySelectorAll('.subheader, p, .paragraph, .subheading, .page-subheading');
      for (var j = 0; j < subs.length; j++) { var t = subs[j].textContent || ''; if (/reached out|leads?|inquir|message/i.test(t) && t.length < 180 && !mount.contains(subs[j]) && !(subs[j].closest && subs[j].closest('nav, aside, .sidebar, .dashboard-sidebar'))) { subs[j].style.display = 'none'; break; } }
    } catch (e) {}
  }

  function init() {
    var mount = $('lok-payments-page') || $('lok-leads-page');
    if (!mount) return;
    mount.id = 'lok-payments-page';
    hideShell(mount);
    if (!$('lok-pp-css')) { var st = document.createElement('style'); st.id = 'lok-pp-css'; st.textContent = CSS; document.head.appendChild(st); }
    mount.innerHTML = cardsHtml();
    try { document.documentElement.classList.add('lok-dash-main-ready'); } catch (e) {}
    FIELDS.forEach(function (f) { var el = $(f.id); if (el) el.addEventListener('input', function () { dirty = true; }); });
    var btn = $('lok-pp-save'); if (btn) btn.addEventListener('click', function () { save(btn); });
    var ob = $('lok-pp-open'); if (ob) ob.addEventListener('click', function () { openEditor(true); });
    var cb = $('lok-pp-cancel'); if (cb) cb.addEventListener('click', function () { openEditor(false); });
    var ou = $('lok-pp-other'); if (ou) ou.addEventListener('input', labelVis);
    document.addEventListener('lok:pay-state', function (e) { order(!!(e && e.detail && e.detail.on)); });
    paintChips();
    loadRule();
    showGuide();
    window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
    var tries = 0;
    (function load() {
      var A = window.LokaliAPI;
      if (!A || !A.vendors || !A.vendors.me) { if (tries++ < 60) setTimeout(load, 200); return; }
      A.vendors.me().then(function (res) {
        var v = res && (res.data || res);
        if (!v || v.id == null) return;
        vendorId = v.id;
        FIELDS.forEach(function (f) { saved[f.key] = v[f.key] != null ? String(v[f.key]) : ''; });
        if (!dirty) fill(saved);
        paintChips();
      }).catch(function () {});
    })();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
