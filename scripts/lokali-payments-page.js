/*
 * Lokali - vendor dashboard Payments page (/vendor-dashboard/payments).
 * F 2026-12-04: "I want the payments tab and the orders tab to go live too."
 * Five-expert review: docs/design/payments-page-2026-12/ in the Lokali repo.
 *
 * The Webflow page is an API duplicate of Events/Leads (same dashboard shell),
 * so this script adopts the #lok-leads-page mount, hides the shell's Leads
 * heading + "People who reached out to you" line, and draws two cards:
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
    { key: 'venmo_username',  id: 'lok-pp-venmo',   label: 'Venmo username',               ph: 'For example, your-venmo-name (no @)', kind: 'handle' },
    { key: 'cashapp_cashtag', id: 'lok-pp-cashapp', label: 'Cash App $Cashtag',            ph: 'For example, yourcashtag (no $)',      kind: 'handle' },
    { key: 'paypalme_slug',   id: 'lok-pp-paypal',  label: 'PayPal.Me',                    ph: 'For example, yourpaypalname',          kind: 'handle' },
    { key: 'zelle_contact',   id: 'lok-pp-zelle',   label: 'Zelle (email or U.S. mobile)', ph: 'For example, you@business.com',        kind: 'zelle' },
    { key: 'other_pay_url',   id: 'lok-pp-other',   label: 'Other payment link',           ph: 'https://\u2026',                            kind: 'url' },
    { key: 'other_pay_label', id: 'lok-pp-olabel',  label: 'Label for that link (optional)', ph: 'For example, Buy Me a Coffee',       kind: 'label' }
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

  var CSS =
    '#lok-payments-page{font-family:"Plus Jakarta Sans",system-ui,sans-serif;color:' + BODY + ';max-width:1160px;}' +
    '#lok-payments-page *{box-sizing:border-box;}' +
    '.lok-pp-h1{font-size:28px;line-height:1.2;font-weight:700;color:' + INK + ';margin:0 0 6px;letter-spacing:-.01em;}' +
    '.lok-pp-sub{font-size:15px;line-height:1.55;color:' + MUTED + ';margin:0 0 22px;max-width:62ch;}' +
    '.lok-pp-grid{display:grid;grid-template-columns:1fr;gap:18px;align-items:start;}' +
    '@media (min-width:1100px){.lok-pp-grid{grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);}}' +
    '.lok-pp-card{background:#fff;border:1px solid ' + LINE + ';border-radius:16px;padding:22px 22px 20px;}' +
    '.lok-pp-card.lok-pp-lead{border:2px solid ' + VIOLET + ';}' +
    '.lok-pp-chip{display:inline-block;background:#F3F0FF;color:#4B2FB3;font-size:12px;font-weight:600;padding:4px 10px;border-radius:999px;margin:0 0 10px;}' +
    '.lok-pp-title{font-size:19px;font-weight:700;color:' + INK + ';margin:0 0 6px;}' +
    '.lok-pp-text{font-size:14px;line-height:1.6;color:' + BODY + ';margin:0 0 10px;}' +
    '.lok-pp-ticks{list-style:none;padding:0;margin:4px 0 16px;}' +
    '.lok-pp-ticks li{position:relative;padding-left:24px;font-size:14px;line-height:1.55;color:' + INK + ';margin:0 0 6px;}' +
    '.lok-pp-ticks li:before{content:"\\2713";position:absolute;left:0;top:0;color:' + VIOLET + ';font-weight:700;}' +
    '.lok-pp-quiet{font-size:14px;line-height:1.55;color:' + BODY + ';background:#F7F6FC;border-radius:12px;padding:12px 14px;}' +
    '.lok-pp-quiet a{color:' + VIOLET + ';font-weight:600;}' +
    '.lok-pp-fields{display:grid;grid-template-columns:1fr;gap:12px;margin:14px 0 0;}' +
    '.lok-pp-fields label{display:block;font-size:13px;font-weight:600;color:' + INK + ';margin:0 0 5px;}' +
    '.lok-pp-fields input{width:100%;height:44px;border:1px solid ' + LINE + ';border-radius:10px;padding:0 12px;font:400 15px "Plus Jakarta Sans",system-ui,sans-serif;color:' + INK + ';background:#fff;}' +
    '.lok-pp-fields input:focus{outline:none;border-color:' + VIOLET + ';box-shadow:0 0 0 3px rgba(96,2,238,.15);}' +
    '.lok-pp-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:16px 0 0;}' +
    '.lok-pp-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 22px;border-radius:11px;border:1px solid ' + VIOLET + ';background:' + VIOLET + ';color:#fff;font:600 15px "Plus Jakarta Sans",system-ui,sans-serif;cursor:pointer;}' +
    '.lok-pp-btn[disabled]{opacity:.6;cursor:default;}' +
    '.lok-pp-ok{font-size:14px;font-weight:600;color:#1D6A45;display:none;}' +
    '.lok-pp-err{font-size:14px;line-height:1.5;color:#B42318;display:none;margin:10px 0 0;}' +
    '.lok-pp-fine{font-size:13px;line-height:1.5;color:' + MUTED + ';margin:12px 0 0;}' +
    '.lok-pp-gp{margin:0;}';

  function cardsHtml() {
    var fields = FIELDS.map(function (f) {
      return '<div><label for="' + f.id + '">' + esc(f.label) + '</label><input id="' + f.id + '" type="text" maxlength="' + (f.kind === 'label' ? 40 : 256) + '" autocomplete="off" placeholder="' + esc(f.ph) + '"></div>';
    }).join('');
    return '' +
      '<h1 class="lok-pp-h1">Payments</h1>' +
      '<p class="lok-pp-sub">Two ways shoppers can pay you. You can offer both.</p>' +
      '<div class="lok-pp-grid">' +
        '<section class="lok-pp-card lok-pp-lead" aria-labelledby="lok-pp-card-t">' +
          '<span class="lok-pp-chip">Tax handled</span>' +
          '<h2 class="lok-pp-title" id="lok-pp-card-t">Card payments on Lokali</h2>' +
          '<p class="lok-pp-text">Shoppers fill a bag and pay by card right on your Lokali pages. The money goes to your bank. For services, ask for a deposit from a lead (below).</p>' +
          '<ul class="lok-pp-ticks">' +
            '<li>Lokali adds the Texas sales tax at checkout and sends it to the state</li>' +
            '<li>Shoppers get a receipt and can see their order in their account</li>' +
            '<li>Every sale lands on your <a href="/vendor-dashboard/orders" style="color:' + VIOLET + ';font-weight:600;">Orders</a> page</li>' +
            '<li>Your stock goes down by itself when something sells</li>' +
          '</ul>' +
          '<div id="lok-pay-cardslot"><div class="lok-pp-quiet">Checking your setup</div></div>' +
        '</section>' +
        '<section class="lok-pp-card" aria-labelledby="lok-pp-direct-t">' +
          '<h2 class="lok-pp-title" id="lok-pp-direct-t">Paid straight to you</h2>' +
          '<p class="lok-pp-text">Shoppers pay you directly through Venmo, Cash App, Zelle or PayPal. No Lokali fee.</p>' +
          '<p class="lok-pp-text">These sales happen outside Lokali, so they won\u2019t show on your Orders page. Any sales tax on them is yours to handle, and you update your stock yourself (the Sold 1 button on Products).</p>' +
          '<div class="lok-pp-fields">' + fields + '</div>' +
          '<div class="lok-pp-err" id="lok-pp-err" role="alert"></div>' +
          '<div class="lok-pp-row"><button type="button" class="lok-pp-btn" id="lok-pp-save">Save links</button><span class="lok-pp-ok" id="lok-pp-ok" role="status">Saved</span></div>' +
          '<p class="lok-pp-fine">Enter just your username and we build the link. These buttons show on your storefront for shoppers.</p>' +
        '</section>' +
        '<section class="lok-pp-card" aria-labelledby="lok-pp-dep-t">' +
          '<h2 class="lok-pp-title" id="lok-pp-dep-t">Deposits for services</h2>' +
          '<p class="lok-pp-text">Agreed a price with someone on your Leads page? Press Ask for payment on their lead and Lokali sends them a link to pay a deposit by card. The rest they pay you directly.</p>' +
          '<p class="lok-pp-text">For now this works for services Texas does not tax, like lessons, beauty, coaching, wellness and legal work.</p>' +
          '<div id="lok-pp-rule"><div class="lok-pp-quiet">Checking your cancellation rule</div></div>' +
        '</section>' +
      '</div>';
  }

  // #231 the deposit cancellation rule (asked first inside Ask for payment, changed here).
  var BASE = ((window.LOKALI_BILLING_BASE ? String(window.LOKALI_BILLING_BASE) : 'https://lokali-api.vercel.app/api/lokali')).replace(/\/$/, '');
  function ruleWords(r) {
    if (!r) return 'Not set yet. You\u2019ll pick it the first time you ask for a deposit, or here.';
    if (r.kind === 'none') return 'Not refundable if the customer cancels.';
    if (r.kind === 'full') return 'Full refund if they cancel ' + r.days + ' or more days before.';
    return 'Half back if they cancel ' + r.days + ' or more days before.';
  }
  function paintRule(host, vid, rule) {
    var k = rule ? rule.kind : 'full', d = rule && rule.days ? rule.days : 7;
    function opt(v, t) { return '<label style="display:flex;gap:8px;align-items:flex-start;font-size:14px;color:' + INK + ';margin:6px 0;"><input type="radio" name="lok-pp-rk" value="' + v + '"' + (k === v ? ' checked' : '') + ' style="margin-top:3px;accent-color:' + VIOLET + ';"> <span>' + t + '</span></label>'; }
    var days = '<input type="number" id="lok-pp-rd" min="1" max="90" value="' + d + '" style="width:64px;height:34px;border:1px solid ' + LINE + ';border-radius:8px;padding:0 8px;margin:0 4px;font:400 14px \'Plus Jakarta Sans\',sans-serif;">';
    host.innerHTML = '<div class="lok-pp-quiet"><b style="color:' + INK + ';">Your rule now:</b> ' + esc(ruleWords(rule)) + '</div>' +
      '<div style="margin:12px 0 0;">' + opt('full', 'Full refund if they cancel ' + days + ' or more days before') + opt('half', 'Half back if they cancel that many days before') + opt('none', 'Not refundable if they cancel') + '</div>' +
      '<p class="lok-pp-fine">If you cancel the job, the customer always gets the whole deposit back. A change applies to new payment links; links already sent keep the rule they showed.</p>' +
      '<div class="lok-pp-err" id="lok-pp-rerr" role="alert"></div>' +
      '<div class="lok-pp-row"><button type="button" class="lok-pp-btn" id="lok-pp-rsave">Save rule</button><span class="lok-pp-ok" id="lok-pp-rok" role="status">Saved</span></div>';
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
        paintRule(host, vid, x.d.rule);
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
        var vid = r && r.data; if (vid == null) { host.innerHTML = ''; return; }
        c.from('vendor_deposit_rules').select('kind, days').eq('vendors_id', vid).maybeSingle().then(function (x) {
          if (x && x.error) { host.innerHTML = ''; return; }   // before the database part exists: say nothing
          paintRule(host, vid, (x && x.data) || null);
        }, function () { host.innerHTML = ''; });
      }, function () { host.innerHTML = ''; });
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
      fill(Object.assign({}, c.fields, (res && res.data) || {}));
      dirty = false;
      try { if (window.LokaliAPI && window.LokaliAPI.vendors && window.LokaliAPI.vendors.invalidateMe) window.LokaliAPI.vendors.invalidateMe(); } catch (e) {}
      var ok = $('lok-pp-ok'); if (ok) { ok.style.display = 'inline'; setTimeout(function () { ok.style.display = 'none'; }, 2500); }
    }, function () { btn.disabled = false; btn.textContent = 'Save links'; showErr('That didn\u2019t save. Try again in a moment.'); });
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
    loadRule();
    window.addEventListener('beforeunload', function (e) { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
    var tries = 0;
    (function load() {
      var A = window.LokaliAPI;
      if (!A || !A.vendors || !A.vendors.me) { if (tries++ < 60) setTimeout(load, 200); return; }
      A.vendors.me().then(function (res) {
        var v = res && (res.data || res);
        if (!v || v.id == null) return;
        vendorId = v.id;
        if (!dirty) fill(v);
      }).catch(function () {});
    })();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
