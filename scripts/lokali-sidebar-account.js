/**
 * Lokali — vendor dashboard sidebar account chip.
 *
 * The chip STRUCTURE is built natively in the Webflow "Vendor Dashboard Sidebar"
 * component (editable in the Designer). This script:
 *   - fills the avatar / business name / plan (plan comes from the BILLING
 *     endpoint — the vendor row itself carries no plan field)
 *   - toggles the expand/collapse menu, and forces it to open UPWARD (the chip
 *     sits at the bottom of the viewport; the native menu opened downward and
 *     rendered entirely below the fold — bug #36)
 *   - relabels the menu's "Upgrade" row "Change plan" for top-tier vendors
 *     (#230: it used to be hidden, leaving Featured with no way to a lower plan)
 *   - adds a visible Upgrade pill above the chip for Free and Pro vendors
 *     (#230, F 2026-10-29: "I don't want them to have to dig to upgrade")
 *   - regroups the main nav (Dashboard / YOUR STOREFRONT / GROW), badges unread
 *     leads, marks the storefront row as external, locks (not hides) Marketing
 *     on Free — F 2026-09-17, mockup tab F
 *   - appends a "My Customer Account" row -> /account (bug #37: there was no
 *     way back from the vendor dashboard to the customer side)
 *   - retries once if the first fetch fails (transient rate limit)
 *
 * Native element hooks (classes, set in Webflow):
 *   .lok-acct (wrapper, gets .open) · .lok-acct-chip (click target)
 *   .lok-acct-av · .lok-acct-name · .lok-acct-plan · .lok-acct-upgrade
 *
 * Load site-wide (footer), after lokali-api-client.js. See the maintainer guide.
 */
(function () {
  'use strict';

  // #36 + polish: open the menu ABOVE the chip, and lay the native
  // .dashboard-btn rows out horizontally (icon beside label, not stacked).
  // #67 — one type ramp for EVERY row. Natively the menu mixes two row kinds:
  // .dashboard-btn (Settings/Logout, bold <strong> labels) and .lok-acct-row
  // (Upgrade/Help + our injected rows, plain anchors, no padding) — which is
  // exactly the font-size/weight inconsistency Francesca flagged. Both kinds
  // now share the same font, size, weight, color, padding, radius and hover.
  var MENU_CSS =
    '.lok-acct .lok-acct-menu{top:auto !important;bottom:calc(100% + 6px) !important;' +
      'background:#fff;border:1px solid #ECECF4;border-radius:12px;' +
      'box-shadow:0 12px 32px rgba(38,10,80,0.12);padding:6px;left:0;right:0;min-width:0;width:auto;}' +
    '.lok-acct .lok-acct-menu .dashboard-btn,' +
    '.lok-acct .lok-acct-menu .lok-acct-row{' +
      'display:flex;flex-direction:row;align-items:center;gap:8px;padding:9px 10px;' +
      "font-family:'Plus Jakarta Sans',sans-serif;font-size:13px;font-weight:600;" +
      'color:#44445A;line-height:1.2;text-decoration:none;border-radius:8px;' +
      'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:background .12s ease,color .12s ease;}' +
    // Neutralize the native bold <strong> so Settings/Logout match the rest.
    '.lok-acct .lok-acct-menu .dashboard-btn strong.dashboard-menu{' +
      "font-family:'Plus Jakarta Sans',sans-serif;font-size:13px;font-weight:600;}" +
    '.lok-acct .lok-acct-menu .dashboard-btn:hover,' +
    '.lok-acct .lok-acct-menu .lok-acct-row:hover{background:#F3EBFF;color:#6002EE;}' +
    '.lok-acct .lok-acct-menu .dashboard-btn .icon-div{width:24px;height:24px;flex:0 0 auto;display:flex;align-items:center;justify-content:center;}' +
    '.lok-acct .lok-acct-menu .dashboard-btn .icon-div img{width:16px;height:16px;}' +
    // #51 — icon-bearing rows line up like the Settings row: icon box + label.
    '.lok-acct .lok-acct-menu .lok-acct-row .lok-row-ic{width:24px;height:24px;flex:0 0 auto;display:flex;align-items:center;justify-content:center;}' +
    '.lok-acct .lok-acct-menu .lok-acct-row .lok-row-ic svg{width:16px;height:16px;display:block;}' +
    // #67 — quiet divider before Logout.
    '.lok-acct .lok-acct-menu #button-logout{border-top:1px solid #EFEFF5;margin-top:6px;padding-top:10px;border-radius:0 0 8px 8px;}' +
    // #67 — chip layout: caret right-aligned and vertically centered against
    // the whole chip (it used to hug the name/plan column — "mis-placed").
    '.lok-acct .lok-acct-chip{display:flex;align-items:center;gap:10px;cursor:pointer;}' +
    '.lok-acct .lok-acct-chip .lok-acct-meta{flex:1 1 auto;min-width:0;}' +
    '.lok-acct .lok-acct-chip .lok-acct-name{font-family:\'Plus Jakarta Sans\',sans-serif;font-size:13.5px;font-weight:700;color:#2E2E3F;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}' +
    '.lok-acct .lok-acct-chip .lok-acct-plan{font-family:\'Plus Jakarta Sans\',sans-serif;font-size:12px;line-height:1.45;font-weight:500;color:#6E6A85;}' + // 2026-09-21: was 11.5px #8A8AA0 = 3.37:1
    '.lok-acct .lok-acct-caret{margin-left:auto;flex:0 0 auto;width:26px;height:26px;display:flex;align-items:center;justify-content:center;border-radius:8px;color:#6B6B80;transition:transform .18s ease,background .12s ease,color .12s ease;}' +
    '.lok-acct .lok-acct-caret svg{width:14px;height:14px;display:block;}' +
    '.lok-acct .lok-acct-chip:hover .lok-acct-caret{background:#F3EBFF;color:#6002EE;}' +
    // #67 round 2 (Francesca 2026-07-09) — page-layout fixes, safe here because
    // this CSS is only injected on pages that have the sidebar chip:
    // (1) The sidebar's in-flow wrapper (.div-block-27, 186px) still occupied
    //     layout width even though the actual sidebar (.section-11) is
    //     position:fixed AND the v1.4.21 fix already offsets the body by
    //     230px — a doubled offset that left ~186px of dead space and made
    //     the left rail read "way too wide". Collapse the wrapper; the fixed
    //     sidebar child is unaffected by its parent's width.
    '.div-block-27{width:0 !important;min-width:0 !important;flex:0 0 0 !important;}' +
    // (2) The KPI-card row sat at the exact pixel the page heading ends —
    //     give the "Good to see you" header breathing room.
    '.div-block-41{margin-top:20px !important;}' +
    // #67 round 5 — (3) unify the content offset. lokali-dashboard.js pads the
    // body 200px (stale: the rail was once 200 wide; it's 230 now), so on
    // every page except dashboard-home (whose page embed pads 230) content
    // started 30px UNDER the rail with ~10px visible gap. One value, all pages.
    '@media (min-width:992px){body{padding-left:230px !important;}}' +
    // (4) current-page nav row: Webflow stamps w--current but styles nothing —
    // give it the solid pressed state so vendors can see where they are.
    '.section-11 .dashboard-btn.w--current{background:#F3EBFF;border-radius:8px;}' +
    '.section-11 .dashboard-btn.w--current,.section-11 .dashboard-btn.w--current strong.dashboard-menu{color:#6002EE;}' +
    // Slimmer main-nav rows (container = .div-block-28, NOT the account dropdown).
    // Each row was 52px — a 40px icon box (holding a 20px icon) plus 6px top/bottom
    // padding — so the hover + pressed pills read as chunky blocks. Trim the
    // padding and the oversized icon box → ~36px pills, plus a 5px gap between rows
    // so adjacent hover/pressed pills have clear breathing room (Francesca).
    '.div-block-28 .dashboard-btn{padding-top:4px;padding-bottom:4px;margin-bottom:5px;}' +
    '.div-block-28 .dashboard-btn .icon-div{height:28px;}';

  // #67 — a real chevron instead of the native "⌄" text glyph (which sat on
  // the text baseline and read as floating/misaligned).
  var CARET_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>';

  // #51 — 16px stroke icons (currentColor, so they inherit each row's text
  // color) for the rows that shipped without one; sized to match Settings.
  var ROW_ICONS = {
    upgrade: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2.9 6.26L21 9.27l-4.5 4.38L17.8 20 12 16.77 6.2 20l1.3-6.35L3 9.27l6.1-1.01z"/></svg>',
    help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 015.8 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    // #66 — shopping side of the identity switcher: outline cart-shopping,
    // stroke to match the other menu-row icons (no special colour here — see the
    // menu CSS; the row icon inherits the row's neutral/hover colour like the rest).
    shopping: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>'
  };

  function addRowIcon(row, key) {
    if (!row || row.querySelector('.lok-row-ic')) return;
    var ic = document.createElement('span');
    ic.className = 'lok-row-ic';
    ic.innerHTML = ROW_ICONS[key] || '';
    row.insertBefore(ic, row.firstChild);
  }

  // #67(a) — the native row says "Upgrade to Featured", but a vendor could go
  // to Pro OR Featured, so don't hard-code the tier. Swaps only the label
  // text node, preserving the injected icon span.
  function setRowLabel(row, label) {
    if (!row) return;
    for (var i = 0; i < row.childNodes.length; i++) {
      var n = row.childNodes[i];
      if (n.nodeType === 3 && n.nodeValue && n.nodeValue.trim()) { n.nodeValue = label; return; }
    }
  }

  // Find the Help/contact row by destination (native markup has no hook class).
  function decorateMenuRows(wrap) {
    var menu = wrap.querySelector('.lok-acct-menu');
    if (!menu) return;
    setRowLabel(menu.querySelector('.lok-acct-upgrade'), 'Upgrade'); // #67(a)
    addRowIcon(menu.querySelector('.lok-acct-upgrade'), 'upgrade');
    addRowIcon(menu.querySelector('[data-lok-customer-row]'), 'shopping');
    Array.prototype.slice.call(menu.querySelectorAll('a.lok-acct-row')).forEach(function (a) {
      var href = (a.getAttribute('href') || '').toLowerCase();
      if (href.indexOf('contact') >= 0) addRowIcon(a, 'help');
    });
  }

  function injectCss() {
    if (document.getElementById('lok-acct-css')) return;
    var st = document.createElement('style');
    st.id = 'lok-acct-css';
    st.textContent = MENU_CSS;
    document.head.appendChild(st);
  }

  // Plan label from the flat billing payload (vendor/me/billing). The vendor
  // row is only consulted for the founding fallback when billing is missing.
  function planLabel(billing, v) {
    var p = String((billing && (billing.plan || billing.plan_code)) || '').toLowerCase();
    if (p.indexOf('featured') >= 0) return { label: 'Featured', top: true };
    if (p.indexOf('pro') >= 0) return { label: 'Pro plan', top: false };
    if (v && v.is_founding_member) return { label: 'Founding vendor', top: false };
    return { label: 'Free plan', top: false };
  }
  function photoUrl(v) {
    var s = v && (v.profile_photo || v.photo || v.logo);
    if (!s || typeof s !== 'string') return '';
    s = s.trim();
    if (/[\s"'<>`\\]/.test(s) || /^(?:javascript|data|vbscript):/i.test(s)) return '';
    // Full URL (Supabase Storage / Webflow CDN) only — a leading-slash relative
    // path is a legacy Xano-era /vault upload that can no longer resolve
    // (XANO-DECOMM 2026-07-24), so the chip keeps its initials avatar.
    return /^https?:\/\//i.test(s) ? s : '';
  }
  function initials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(function (p) { return /^[a-z0-9]/i.test(p); });
    if (!parts.length) return '?';
    return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
  }
  function setText(elm, t) { if (elm) elm.textContent = t; }

  // Dashboard load cover (2026-12-03): the site head code adds html.lok-dash-wait
  // on /vendor-dashboard pages, which hides the old static menu, the 'Your business
  // \u00b7 Free plan' chip and the page body until this class lands (4s self-release
  // lives in the head code). Raised once the real name and plan are painted.
  function dashReady() {
    try { document.documentElement.classList.add('lok-dash-ready'); } catch (e) {}
  }

  function hydrate(wrap, data, billing) {
    try { hydrateInner(wrap, data, billing); } finally { dashReady(); }
  }
  function hydrateInner(wrap, data, billing) {
    var v = (data && data.vendor) ? data.vendor : (data || {});
    var name = (v.business_name || v.name) || 'Your business';
    var plan = planLabel(billing, v);
    var photo = photoUrl(v);

    if (v.business_name) cacheStoreName(v.business_name); // #66 P2 → header switcher
    if (data) cacheStorePhoto(photo); // #215b → header switcher logo (never overwrite the cache with '' after a failed load)
    var hadDot = !!wrap.querySelector('.lok-acct-name .lok-chip-pdot');
    setText(wrap.querySelector('.lok-acct-name'), name);
    if (hadDot && wrap.__lokChipDot) wrap.__lokChipDot(1); // setText wiped it
    setText(wrap.querySelector('.lok-acct-plan'), plan.label);

    var av = wrap.querySelector('.lok-acct-av');
    if (av) {
      av.textContent = initials(name);
      if (photo) {
        var img = document.createElement('img');
        img.alt = '';
        img.style.cssText = 'width:100%;height:100%;border-radius:inherit;object-fit:cover;display:block;';
        img.onload = function () { av.textContent = ''; av.appendChild(img); };
        img.onerror = function () { /* keep initials */ };
        img.src = photo;
      }
    }

    // #230: top-tier vendors keep the row, as "Change plan" (down to Pro or
    // Free lives in the same picker); everyone else sees "Upgrade".
    var up = wrap.querySelector('.lok-acct-upgrade');
    if (up) { up.style.display = ''; setRowLabel(up, plan.top ? 'Change plan' : 'Upgrade'); }
    renderUpgradePill(wrap, billing ? plan : null);

    // Marketing tab is paid-only (Francesca 2026-08-17: "Free don't get it").
    // The sidebar rows are static Webflow markup on every dashboard page, so
    // the hide lives here, next to the plan facts. Hide ONLY on a positively
    // known free plan — when billing is missing (transient fetch failure) the
    // tab stays, per the services-final doctrine of never downgrading a paid
    // vendor mid-session; a Free vendor who clicks through just meets the
    // upsell card. Defensive: no-op until the Designer adds the
    // /vendor-dashboard/marketing row.
    // F 2026-09-17 (menu regroup): the row is no longer HIDDEN on Free — a
    // hidden tab cannot sell itself. It stays visible with a 'Featured' lock
    // pill (Featured-first rollout) and still links to the Marketing page,
    // whose upsell card is the honest landing for a Free vendor.
    document.querySelectorAll('.section-11 a[href*="/vendor-dashboard/marketing"]').forEach(function (a) {
      var row = a.closest('.dashboard-btn') || a;
      row.style.display = '';
      var pill = row.querySelector('.lok-nav-lock');
      // F 2026-09-20: Free vendors now get real tools on this page (storefront
      // QR + review link), so a 'Featured' lock on the row is no longer true.
      // The pill is never added; a stale one is cleared.
      if (pill) pill.parentNode.removeChild(pill);
    });
  }

  // The person-shopping label for the switch row: "Francesca — shopping" when we
  // know the first name (from the acct cache), else a plain "Switch to shopping".
  function readCache() {
    try { return JSON.parse(localStorage.getItem('LOKALI_ACCT_CACHE') || 'null'); } catch (e) { return null; }
  }
  function personShoppingLabel() {
    var c = readCache();
    var f = (c && c.first_name || '').trim();
    return f ? (f + ' · shopping') : 'Switch to shopping';
  }
  // Persist the storefront (business) name into the acct cache so the HEADER
  // identity switcher (lokali-auth-nav.js) can label the storefront row without
  // its own fetch. #66 Phase 2.
  function cacheStoreName(name) {
    if (!name) return;
    try {
      var c = readCache() || {};
      if (c.business_name !== name) { c.business_name = name; localStorage.setItem('LOKALI_ACCT_CACHE', JSON.stringify(c)); }
    } catch (e) {}
  }

  // #215b: the storefront logo for the header switcher's current row ('' = none).
  function cacheStorePhoto(u) {
    try {
      var c = readCache() || {};
      if (c.store_photo !== (u || '')) { c.store_photo = u || ''; localStorage.setItem('LOKALI_ACCT_CACHE', JSON.stringify(c)); }
    } catch (e) {}
  }

  // #37 / #66 Phase 2 — the route to the person's SHOPPING space. Was framed as
  // "My Customer Account"; now it's the person side of the identity switcher.
  // Reuses the .lok-acct-row style the native Upgrade/Help rows carry.
  // #215: the person's OTHER storefronts, above the shopping row. One tap swaps
  // the session to that storefront's login and reloads this same page as it.
  // Painted from the acct cache first (instant), then refreshed from the RPC.
  var SW_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.5-5h15L21 9"/><path d="M4 9v10a1 1 0 001 1h14a1 1 0 001-1V9"/><path d="M3 9a2.5 2.5 0 005 0 2.5 2.5 0 005 0 2.5 2.5 0 005 0 2.5 2.5 0 003 0"/></svg>';
  function addSwitchRows(wrap) {
    var menu = wrap.querySelector('.lok-acct-menu');
    if (!menu) return;
    if (!document.getElementById('lok-sw-css')) {
      var st = document.createElement('style'); st.id = 'lok-sw-css';
      st.textContent = '.lok-acct .lok-acct-menu .lok-sw-cap{font-family:\'Plus Jakarta Sans\',sans-serif;font-size:10px;font-weight:700;letter-spacing:.6px;text-transform:uppercase;color:#6E6A85;padding:8px 10px 2px;}' +
        '.lok-acct .lok-acct-menu button.lok-acct-row{all:unset;box-sizing:border-box;width:100%;cursor:pointer;display:flex;flex-direction:row;align-items:center;gap:8px;padding:9px 10px;font-family:\'Plus Jakarta Sans\',sans-serif;font-size:13px;font-weight:600;color:#44445A;line-height:1.2;border-radius:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
        '.lok-acct .lok-acct-menu button.lok-acct-row:hover{background:#F3EBFF;color:#6002EE;}' +
        '.lok-acct .lok-acct-menu button.lok-acct-row[disabled]{opacity:.6;cursor:default;}' +
        '.lok-acct .lok-acct-menu button.lok-acct-row .lok-sw-name{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;}' +
        // #215b: storefront logo in the row + the hot-pink unread dot (#EE0290, F 2026-10-12 'brighter').
        '.lok-acct .lok-acct-menu .lok-sw-logo{position:relative;width:24px;height:24px;flex:0 0 auto;border-radius:6px;background:#F0E6FF;color:#6002EE;display:flex;align-items:center;justify-content:center;font-size:10px;font-weight:700;text-transform:uppercase;}' +
        '.lok-acct .lok-acct-menu .lok-sw-logo img{width:100%;height:100%;object-fit:cover;border-radius:6px;display:block;box-shadow:inset 0 0 0 1px #EEEDF6;}' +
        '.lok-sw-pdot{position:absolute;top:-3px;right:-3px;width:9px;height:9px;border-radius:50%;background:#EE0290;box-shadow:0 0 0 2px #fff;}' +
        '.lok-acct .lok-acct-name .lok-chip-pdot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#EE0290;margin-left:6px;vertical-align:middle;box-shadow:0 0 0 2px #fff;}' +
        '.lok-sw-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;}';
      document.head.appendChild(st);
    }
    function paint(list, unread) {
      unread = unread || {};
      Array.prototype.slice.call(menu.querySelectorAll('[data-lok-sw]')).forEach(function (n) { n.parentNode.removeChild(n); });
      var others = (list || []).filter(function (x) { return x && !x.current && x.vendors_id; });
      chipDot(others.reduce(function (t, x) { return t + (Number(unread[x.vendors_id]) || 0); }, 0));
      if (!others.length) return;
      var ref = menu.querySelector('[data-lok-customer-row]');
      var cap = document.createElement('div'); cap.className = 'lok-sw-cap'; cap.setAttribute('data-lok-sw', '1'); cap.textContent = 'Switch to';
      var nodes = [cap];
      others.forEach(function (x) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'lok-acct-row'; b.setAttribute('data-lok-sw', '1');
        b.setAttribute('aria-label', 'Switch to ' + (x.business_name || 'storefront'));
        var n = Number(unread[x.vendors_id]) || 0;
        var ic = document.createElement('span'); ic.className = 'lok-sw-logo';
        var u = photoUrl(x);
        if (u) {
          var img = document.createElement('img'); img.alt = ''; img.loading = 'lazy';
          if (window.LokaliImg && window.LokaliImg.set) window.LokaliImg.set(img, u, 96); else img.src = u;
          img.onerror = function () { ic.textContent = initials(x.business_name); };
          ic.appendChild(img);
        } else ic.textContent = initials(x.business_name);
        if (n > 0) { var dot = document.createElement('span'); dot.className = 'lok-sw-pdot'; dot.setAttribute('aria-hidden', 'true'); ic.appendChild(dot); }
        var nm = document.createElement('span'); nm.className = 'lok-sw-name'; nm.textContent = x.business_name || 'Storefront';
        b.appendChild(ic); b.appendChild(nm);
        if (n > 0) { var sr = document.createElement('span'); sr.className = 'lok-sw-sr'; sr.textContent = ', ' + n + (n === 1 ? ' new notification' : ' new notifications'); b.appendChild(sr); }
        b.addEventListener('click', function (e) {
          e.preventDefault(); e.stopPropagation();
          var SF = window.LokaliSupabaseAPI && window.LokaliSupabaseAPI.storefronts;
          if (!SF || !SF.switchTo) { nm.textContent = 'Switching isn\u2019t working right now. Refresh the page and try again.'; return; }
          b.disabled = true; nm.textContent = 'Switching to ' + (x.business_name || 'storefront') + '…';
          SF.switchTo(x.vendors_id).then(function (res) {
            if (res && res.error) { b.disabled = false; nm.textContent = 'Switching isn\u2019t working right now. Refresh the page and try again.'; return; }
            window.location.href = (window.location.pathname || '/vendor-dashboard/dashboard');
          }).catch(function () { b.disabled = false; nm.textContent = 'Switching isn\u2019t working right now. Refresh the page and try again.'; });
        });
        nodes.push(b);
      });
      nodes.forEach(function (n) { if (ref) menu.insertBefore(n, ref); else menu.appendChild(n); });
    }
    // Pink dot by the business name on the chip: another linked storefront has
    // unread notifications (this one's own are on the bell).
    function chipDot(total) {
      var name = wrap.querySelector('.lok-acct-name');
      if (!name) return;
      var d = name.querySelector('.lok-chip-pdot');
      if (total > 0 && !d) { d = document.createElement('span'); d.className = 'lok-chip-pdot'; d.title = 'New notifications in another storefront'; d.setAttribute('role', 'img'); d.setAttribute('aria-label', 'New notifications in another storefront'); name.appendChild(d); }
      else if (total <= 0 && d) d.parentNode.removeChild(d);
    }
    wrap.__lokChipDot = chipDot;
    var c = readCache();
    paint(c && Array.isArray(c.linked) ? c.linked : [], c && c.linked_unread);
    (function fetchLinked(tries) {
      var SF = window.LokaliSupabaseAPI && window.LokaliSupabaseAPI.storefronts;
      if (!SF || !SF.linked) { if (tries < 40) setTimeout(function () { fetchLinked(tries + 1); }, 250); return; }
      SF.linked().then(function (res) {
        if (res.error) return;
        var list = res.data || [];
        paint(list, (readCache() || {}).linked_unread);
        if (list.length > 1 && SF.unread) SF.unread().then(function (r) {
          var m = (r && r.data) || {};
          try { var cc = readCache(); if (cc) { cc.linked_unread = m; localStorage.setItem('LOKALI_ACCT_CACHE', JSON.stringify(cc)); } } catch (e) {}
          paint(list, m);
        }).catch(function () {});
      }).catch(function () {});
    })(0);
  }

  function addCustomerAccountRow(wrap) {
    var menu = wrap.querySelector('.lok-acct-menu');
    if (!menu || menu.querySelector('[data-lok-customer-row]')) return;
    var ref = menu.querySelector('.lok-acct-row:not(.lok-acct-upgrade)') || menu.querySelector('.lok-acct-row');
    var a = document.createElement('a');
    a.className = 'lok-acct-row';
    a.setAttribute('data-lok-customer-row', '1');
    a.href = '/account';
    a.textContent = personShoppingLabel();
    if (ref && ref.nextSibling) ref.parentNode.insertBefore(a, ref.nextSibling);
    else if (ref) ref.parentNode.appendChild(a);
    else menu.appendChild(a);
    // #253: with a linked personal (shopping) login, this row switches into that
    // login instead of opening the shopping side of the storefront login. The
    // cache answers instantly; mine() keeps it current.
    function linked() { var c = readCache(); return !!(c && c.plink && c.plink.side === 'business'); }
    // F 2026-12-03: a storefront does NOT get a shopping side by default. The row
    // shows only once the owner has linked a personal (shopping) login in Settings.
    // It stays in the DOM (hidden) because addSwitchRows() anchors on it.
    function paintRow() {
      var on = linked();
      a.style.display = on ? '' : 'none';
      a.title = on ? 'Switch to your personal login' : '';
    }
    a.addEventListener('click', function (e) {
      if (!linked()) return;
      var PL = window.LokaliSupabaseAPI && window.LokaliSupabaseAPI.personalLink;
      if (!PL || !PL.switchTo) return; // falls back to the plain /account link
      e.preventDefault(); e.stopPropagation();
      if (a.getAttribute('aria-disabled') === 'true') return;
      a.setAttribute('aria-disabled', 'true'); a.textContent = 'Switching to shopping\u2026';
      PL.switchTo().then(function (res) {
        if (res && res.error) { a.removeAttribute('aria-disabled'); a.textContent = 'Switching isn\u2019t working right now. Refresh the page and try again.'; return; }
        window.location.href = res.data.landing;
      }).catch(function () { a.removeAttribute('aria-disabled'); a.textContent = personShoppingLabel(); });
    });
    paintRow();
    (function fetchPersonal(tries) {
      var PL = window.LokaliSupabaseAPI && window.LokaliSupabaseAPI.personalLink;
      if (!PL || !PL.mine) { if (tries < 40) setTimeout(function () { fetchPersonal(tries + 1); }, 250); return; }
      PL.mine().then(paintRow).catch(function () {});
    })(0);
  }

  // 2026-09-20 (F: "shouldn't the manage sign in live on the settings tab?"): the
  // chip's 'Manage sign-in' row (#30) is gone. It opened the same LokaliAuth account
  // panel as 'Change email' / 'Change password' under Settings > You, and Settings is
  // now one tap away in the main list, so the chip holds only plan and identity rows.

  // #67 round 4 — the mobile-nav footer embed's setClosed() fires on ANY
  // sidebar-link click WITHOUT checking the breakpoint, leaving an inline
  // 'transform: translateX(-100%) !important' on the sidebar wrapper
  // (.div-block-27) on DESKTOP. A transformed ancestor becomes the containing
  // block for position:fixed children, so the rail un-pins from the viewport
  // and floats mid-page (pre-existing bug; the round-2 width collapse turned
  // its former subtle 44px nudge into a full overlap). Strip the transform on
  // desktop — and keep stripping, since the embed re-adds it on every click.
  // (Inline !important can't be beaten from a stylesheet, hence JS.)
  function killStrayDrawerTransform() {
    var w = document.querySelector('.div-block-27');
    if (!w || w.__lokTransformGuard) return;
    w.__lokTransformGuard = true;
    var mqDesk = window.matchMedia('(min-width: 992px)');
    function strip() {
      if (mqDesk.matches && w.style.transform) w.style.removeProperty('transform');
    }
    strip();
    new MutationObserver(strip).observe(w, { attributes: true, attributeFilter: ['style'] });
    if (mqDesk.addEventListener) mqDesk.addEventListener('change', strip);
    else if (mqDesk.addListener) mqDesk.addListener(strip);
  }

  // #230 — a visible Upgrade pill in the sidebar's account area, above the chip,
  // on every dashboard page (desktop rail and the phone drawer slide the same
  // DOM). Shown only once billing is positively known and the plan is not the
  // top one: Free sees "Upgrade", Pro "Upgrade to Featured". The href is the
  // pricing page, which lokali-billing.js turns into the in-app plan picker.
  var PILL_CSS =
    '.lok-acct-upbtn{display:none;align-items:center;justify-content:center;gap:8px;min-height:40px;margin:0 0 10px;padding:0 14px;border-radius:10px;' +
      'background:#6002EE;color:#fff;font-family:\'Plus Jakarta Sans\',sans-serif;font-size:13.5px;font-weight:700;text-decoration:none;line-height:1.2;transition:background .12s ease;}' +
    '.lok-acct-upbtn.is-on{display:flex;}' +
    '.lok-acct-upbtn:hover{background:#4D02BE;color:#fff;}' +
    '.lok-acct-upbtn svg{width:15px;height:15px;flex:0 0 auto;}';
  function renderUpgradePill(wrap, plan) {
    var host = wrap.parentNode;
    if (!host) return;
    var pill = host.querySelector('.lok-acct-upbtn');
    if (!pill) {
      if (!document.getElementById('lok-acct-pill-css')) {
        var st = document.createElement('style'); st.id = 'lok-acct-pill-css'; st.textContent = PILL_CSS;
        document.head.appendChild(st);
      }
      pill = document.createElement('a');
      pill.className = 'lok-acct-upbtn';
      pill.href = '/pricing';
      pill.innerHTML = '<span class="lok-row-ic">' + ROW_ICONS.upgrade + '</span><span class="lok-acct-upbtn-l"></span>';
      host.insertBefore(pill, wrap);
    }
    var on = !!(plan && !plan.top);
    pill.classList.toggle('is-on', on);
    if (on) pill.querySelector('.lok-acct-upbtn-l').textContent = plan.label === 'Pro plan' ? 'Upgrade to Featured' : 'Upgrade';
  }

  function bindToggle(wrap) {
    var chip = wrap.querySelector('.lok-acct-chip');
    var menu = wrap.querySelector('.lok-acct-menu');
    var caret = wrap.querySelector('.lok-acct-caret');
    if (!chip || !menu || chip.getAttribute('data-lok-bound')) return;
    chip.setAttribute('data-lok-bound', '1');
    if (caret) caret.innerHTML = CARET_SVG; // #67(b) — replace the "⌄" glyph
    var open = false;
    function set(o) { open = o; menu.style.display = o ? 'block' : 'none'; if (caret) caret.style.transform = o ? 'rotate(180deg)' : ''; }
    set(false); // start closed regardless of the Designer default
    chip.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); set(!open); });
    document.addEventListener('click', function (e) { if (!wrap.contains(e.target)) set(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
  }

  function whenApi(cb, tries) {
    tries = tries || 0;
    if (window.LokaliAPI && window.LokaliAPI.vendors) return cb();
    if (tries > 40) return;
    setTimeout(function () { whenApi(cb, tries + 1); }, 250);
  }

  function fetchAndHydrate(wrap, attempt) {
    var billingP = (window.LokaliAPI.plans && window.LokaliAPI.plans.getMyBilling)
      ? window.LokaliAPI.plans.getMyBilling().catch(function () { return null; })
      : Promise.resolve(null);
    Promise.all([window.LokaliAPI.vendors.me(), billingP]).then(function (rs) {
      var meRes = rs[0];
      var billing = rs[1] && !rs[1].error ? (rs[1].data || rs[1]) : null;
      if ((!meRes || meRes.error || !meRes.data) && attempt < 1) {
        // Likely the free-tier rate limit — one quiet retry after a beat.
        setTimeout(function () { fetchAndHydrate(wrap, attempt + 1); }, 3000);
        return;
      }
      hydrate(wrap, (meRes && !meRes.error && meRes.data) ? meRes.data : null, billing);
    }).catch(function () {
      if (attempt < 1) setTimeout(function () { fetchAndHydrate(wrap, attempt + 1); }, 3000);
    });
  }

  // #76: person-first naming — the sidebar's native "My Listing" item reads
  // "My Storefront" (Francesca 2026-07-19). Static Webflow markup on every
  // dashboard page, so the rename lives here (this script loads on them all).
  // F 2026-09-17 (menu regroup): 'View storefront' — the row leaves the
  // dashboard (lokali-dashboard.js rewrites it to the live /{slug} URL and
  // opens a new tab), so the label says so and carries an external mark.
  function renameMyListing() {
    var items = document.querySelectorAll('strong.dashboard-menu');
    for (var i = 0; i < items.length; i++) {
      var t = (items[i].textContent || '').trim();
      if (t === 'My Listing' || t === 'My Storefront') items[i].textContent = 'View storefront';
    }
  }

  // F 2026-09-17 (MENU REGROUP, mockup tab F): the flat nine-item list becomes
  //   Dashboard
  //   YOUR STOREFRONT  Profile · Services · Products · Availability · View storefront ↗
  //   GROW             Leads (unread badge) · Analytics · Marketing (Featured pill on Free)
  // Supersedes the 2026-08-29 "sink read-only rows to the bottom" rule: that was
  // a code distinction (read-only vs edit), not a vendor one — Leads is the
  // reason most vendors open the dashboard. Rows are MOVED, never rebuilt, so
  // Webflow's w--current highlight and every href keep working; the mobile
  // drawer slides this same DOM, so one regroup covers both surfaces.
  // Matched by href where stable and by label where the href is runtime-
  // rewritten (the storefront link becomes the live /{slug} URL). Idempotent.
  var NAV_CSS =
    '.lok-nav-grp{font-family:\'Plus Jakarta Sans\',sans-serif;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#6E6A85;padding:14px 8px 5px;line-height:1;}' +
    // Rows span the sidebar (Webflow lays them out shrink-to-fit, which put the
    // badge right after the word and squeezed the Marketing row); one type ramp
    // for every row — the Availability/Leads rows carry a plain .text-block-17
    // instead of strong.dashboard-menu and rendered a size larger.
    '.div-block-28{align-items:stretch!important;}' +
    // 2026-09-20: with Settings, Help and Contact in the list it is ~650px tall;
    // on a 768px-high laptop the account chip fell below the fixed sidebar's
    // edge, out of reach. The LIST scrolls, the chip stays pinned. Desktop only:
    // the phone drawer already scrolls as a whole (lokali-dashboard-mobile-nav.js).
    '@media (min-width:992px){.section-11 .div-block-28{flex:1 1 auto;min-height:0;overflow-y:auto;scrollbar-width:thin;}' +
      '.section-11 .div-block-29{flex:0 0 auto;}}' +
    // Short laptop screens: tighten the rhythm so the whole list fits without a
    // scrollbar (which would steal width and clip 'View storefront').
    '@media (min-width:992px) and (max-height:820px){.div-block-28 .dashboard-btn{margin-bottom:2px !important;}.lok-nav-grp{padding-top:8px;}}' +
    '.div-block-28 .dashboard-btn{position:relative;width:100%;box-sizing:border-box;display:flex;align-items:center;}' +
    '.div-block-28 .dashboard-btn .text-block-17{flex:1 1 auto;min-width:0;font-family:\'Plus Jakarta Sans\',sans-serif;font-size:16px;font-weight:500;color:#1A1829;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}' +
    '.div-block-28 .dashboard-btn strong.dashboard-menu{font-size:16px;font-weight:500;}' +
    '.section-11 .dashboard-btn.w--current .text-block-17{color:#6002EE;}' +
    '.lok-nav-badge{margin-left:auto;min-width:20px;height:20px;padding:0 6px;border-radius:100px;background:#6002EE;color:#fff;' +
      'font-family:\'Plus Jakarta Sans\',sans-serif;font-size:11.5px;font-weight:700;line-height:20px;text-align:center;flex:0 0 auto;}' +
    '.lok-nav-lock{margin-left:auto;display:inline-flex;align-items:center;gap:3px;font-family:\'Plus Jakarta Sans\',sans-serif;font-size:10px;font-weight:700;' +
      'color:#6E6A85;background:#EEEDF6;border-radius:100px;padding:2px 6px;flex:0 0 auto;line-height:1.4;}' +
    '.div-block-28 .dashboard-btn strong.dashboard-menu{margin-right:6px;}' +
    '.div-block-28 .dashboard-btn .icon-div{flex:0 0 auto;}' +
    '.div-block-28 .dashboard-btn .text-block-17 strong{display:block;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}' +
    '.lok-nav-ext{display:inline-block;width:11px;height:11px;margin-left:6px;vertical-align:-1px;color:#6E6A85;}' +
    '.lok-nav-ext svg{width:11px;height:11px;fill:currentColor;display:block;}' +
    '.lok-nav-ext.lok-nav-ext-l{display:flex;align-items:center;justify-content:center;width:20px;height:20px;margin:0;color:#45415A;}' +
    '.lok-nav-ext.lok-nav-ext-l svg{width:20px;height:20px;fill:none;stroke:currentColor;display:block;}' +
    // Mobile: the hamburger (built by lokali-dashboard-mobile-nav.js) gets a dot
    // while Leads has unread — the drawer is closed, so the badge alone is unseen.
    // The bubble carries the NUMBER (F 2026-09-17: a bare dot said nothing about what
    // it was or how to clear it) and the hamburger's aria-label / title explain it.
    '#lok-ham{position:relative;}' +
    '#lok-ham .lok-ham-n{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;padding:0 5px;border-radius:100px;background:#EE0290;color:#fff;' +
      'font-family:\'Plus Jakarta Sans\',sans-serif;font-size:11px;font-weight:700;line-height:18px;text-align:center;border:2px solid #F7F6FC;box-sizing:content-box;pointer-events:none;}' +
    // ── 2026-12-07 dashboard home redesign, "option B" frame (F: "violet icons
    // and then keep b as is"). Squarespace-style: the menu and the page edge sit
    // on one quiet tint (#F6F4FA, no border line); the page itself is a white
    // sheet with round corners; the chosen tab is a white pill with a faint
    // shadow, ink words and a VIOLET icon (the only violet in the menu, so the
    // page keeps its one violet button). Words go ink #45415A (no near-black),
    // group labels lose the shouting capitals, rows grow to 44px taps, the
    // Leads count turns lavender, the Upgrade pill goes lavender too.
    // `html` prefixes win over the older rule (4) above and over
    // lokali-dashboard-mobile-nav.js's page colour (which is !important).
    'html .lok-nav-grp{text-transform:none;letter-spacing:0;font-weight:600;font-size:12px;color:#6E6A85;padding:16px 12px 4px;}' +
    'html .div-block-28 .dashboard-btn .text-block-17,html .div-block-28 .dashboard-btn strong.dashboard-menu{color:#45415A;}' +
    'html .div-block-28 .dashboard-btn{min-height:44px;margin-bottom:2px;border-radius:10px;}' +
    // F 2026-12-07 'View storefront gets cut off': the icon box was 40px wide for a 20px
    // icon. 28px box + 10px gap and 15px words (the v6 menu size) fit every row.
    'html .div-block-28 .dashboard-btn .icon-div{width:28px;min-width:28px;margin-right:10px;display:flex;align-items:center;justify-content:center;}' +
    'html .div-block-28 .dashboard-btn .text-block-17,html .div-block-28 .dashboard-btn strong.dashboard-menu{font-size:15px;}' +
    'html .div-block-28 .dashboard-btn svg.dashboard-icon{stroke:#45415A;}' +
    'html .div-block-28 .dashboard-btn svg.dashboard-icon path[fill]{fill:#45415A;}' +
    'html .section-11 .dashboard-btn.w--current{background:#EEE6FD;border-radius:10px;}' +
    'html .section-11 .dashboard-btn.w--current .text-block-17,html .section-11 .dashboard-btn.w--current strong.dashboard-menu{color:#45415A;font-weight:700;}' +
    'html .section-11 .dashboard-btn.w--current svg.dashboard-icon{stroke:#6002EE;}' +
    'html .section-11 .dashboard-btn.w--current svg.dashboard-icon path[fill]{fill:#6002EE;}' +
    // Webflow's own menu icons are <img> files (dark): tint the chosen one violet.
    'html .section-11 .dashboard-btn.w--current .icon-div img{filter:brightness(0) saturate(100%) invert(12%) sepia(98%) saturate(6276%) hue-rotate(268deg) brightness(91%) contrast(122%);}' +
    'html .lok-nav-badge{background:#EEE6FD;color:#45415A;}' +
    'html .lok-acct-upbtn{background:#EEE6FD;color:#45415A;}html .lok-acct-upbtn:hover{background:#E3D6FB;color:#45415A;}' +
    '@media (min-width:992px){' +
      'html body,html body .div-block-38,html body .div-block-39,html body .main-content-area{background-color:transparent !important;}' +
      'html{background:#F6F4FA !important;}' +
      // Services/Products and other pages wrap their content in Webflow containers painted
      // var(--snow): clear them so the white sheet shows through (checked on Services 12-07).
      'html body #sidebar-wrapper~div .w-container,html body #sidebar-wrapper~div .w-layout-blockcontainer,html body #sidebar-wrapper~.w-container,html body #sidebar-wrapper~.w-layout-blockcontainer,html body #sidebar-wrapper~section[class^="section"],html body #sidebar-wrapper~div section[class^="section"]{background-color:transparent !important;}' +
      'html .section-11{background:#F6F4FA !important;border-right:0 !important;box-shadow:none !important;}' +
      'html .section-11 .dashboard-btn.w--current{background:#fff;box-shadow:0 1px 3px rgba(69,65,90,.12);}' +
      // Mouse on a laptop: 40px rows keep the whole list on screen without a scrollbar.
      'html .div-block-28 .dashboard-btn{min-height:40px;}' +
      // The white sheet: fixed behind the content, inset 12px from the edges.
      'html body::before{content:"";position:fixed;top:12px;right:12px;bottom:12px;left:230px;background:#fff;border-radius:20px;' +
        'box-shadow:0 1px 2px rgba(69,65,90,.06);z-index:-1;pointer-events:none;}' +
    '}' +
    // Take a payment row (F 2026-12-10, road note 3, pick B): laptop = first row under Selling,
    // bold with the pink card icon; phone menu = the very first thing, a big pink button
    // (order:-1 in the flex column, white words and icon). Only drawn when cards are on.
    'html .section-11 .lok-take-row strong.dashboard-menu{font-weight:800;}' +
    'html .section-11 .lok-take-row .icon-div svg{stroke:#EE0290;}' + // pink card icon on a laptop (the row rule below paints it white on phones)
    '@media (max-width:991px){' +
      'html .section-11 .div-block-28{display:flex;flex-direction:column;}' + // so order:-1 below holds even if Webflow's rule is not flex
      'html .section-11 .div-block-28 .lok-take-row{order:-1;background:#EE0290;border-radius:14px;margin:0 0 12px;min-height:52px;}' +
      'html .section-11 .div-block-28 .lok-take-row:hover,html .section-11 .div-block-28 .lok-take-row.w--current{background:#D4007F;}' +
      'html .section-11 .lok-take-row strong.dashboard-menu{color:#fff;}' +
      'html .section-11 .lok-take-row .icon-div svg{stroke:#fff;}' +
    '}';
  // Font Awesome Free 6 solid 'arrow-up-right-from-square' (CC BY 4.0).
  var EXT_ICON_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>';
  var EXT_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" aria-hidden="true"><path d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32h82.7L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3V192c0 17.7 14.3 32 32 32s32-14.3 32-32V32c0-17.7-14.3-32-32-32H320zM80 32C35.8 32 0 67.8 0 112V432c0 44.2 35.8 80 80 80H400c44.2 0 80-35.8 80-80V320c0-17.7-14.3-32-32-32s-32 14.3-32 32V432c0 8.8-7.2 16-16 16H80c-8.8 0-16-7.2-16-16V112c0-8.8 7.2-16 16-16H192c17.7 0 32-14.3 32-32s-14.3-32-32-32H80z"/></svg>';

  function navRows() {
    var dash = document.querySelector('a[href="/vendor-dashboard/dashboard"]');
    if (!dash || !dash.parentNode) return null;
    var parent = dash.parentNode;
    var out = { parent: parent, dashboard: dash };
    out.take = parent.querySelector('.lok-take-row') || null; // added by takeRow() below, kept in its place on re-runs
    var anchors = parent.querySelectorAll('a');
    for (var i = 0; i < anchors.length; i++) {
      var a = anchors[i];
      if (a.parentNode !== parent || a === dash) continue;
      var t = (a.textContent || '').trim();
      var href = a.getAttribute('href') || '';
      if (href.indexOf('/vendor-dashboard/profile') === 0) out.profile = a;
      else if (href.indexOf('/vendor-dashboard/services') === 0) out.services = a;
      else if (href.indexOf('/vendor-dashboard/products') === 0) out.products = a;
      else if (href.indexOf('/vendor-dashboard/availability') === 0) out.availability = a;
      else if (href.indexOf('/vendor-dashboard/marketing') === 0) out.marketing = a;
      else if (href.indexOf('/vendor-dashboard/followers') === 0) out.followers = a;
      else if (href.indexOf('/vendor-dashboard/events') === 0) out.events = a;
      else if (href.indexOf('/vendor-dashboard/orders') === 0) out.orders = a;
      else if (href.indexOf('/vendor-dashboard/payments') === 0) out.payments = a;
      else if (href.indexOf('/vendor-dashboard/sales') === 0) out.sales = a;
      else if (href.indexOf('/vendor-dashboard/settings') === 0) out.settings = a;
      else if (a.getAttribute('data-lok-contact')) out.contact = a;
      else if (href.indexOf('/vendor-dashboard/analytics') === 0 || t === 'Analytics') out.analytics = a;
      else if (href.indexOf('/vendor-dashboard/leads') === 0 || t === 'Leads') out.leads = a;
      else if (href.indexOf('view-listing') >= 0 || /^(View storefront|My Storefront|My Listing)$/.test(t)) out.storefront = a;
    }
    // Followers (2026-09-20): the row does not exist in the Webflow menu, and this
    // script could only reorder rows that do. Build it once, in the menu's own
    // markup (dashboard-btn > icon-div + text-block-17 > strong.dashboard-menu), so
    // every existing rule styles it. Icon = the Save heart: saving IS following.
    if (!out.followers && out.leads) {
      var f = document.createElement('a');
      f.href = '/vendor-dashboard/followers';
      f.className = 'dashboard-btn w-inline-block';
      var on = /^\/vendor-dashboard\/followers(\/|$)/.test(String(window.location.pathname || ''));
      if (on) { f.className += ' w--current'; f.setAttribute('aria-current', 'page'); }
      f.innerHTML = '<div class="icon-div"><svg class="dashboard-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" style="width:18px;height:18px;display:block;">' +
        '<path fill="' + (on ? '#6002EE' : '#1A1829') + '" d="M12 20.5l-1.4-1.27C5.6 14.86 2.5 12.07 2.5 8.6 2.5 6.1 4.5 4.1 7 4.1c1.5 0 2.95.7 3.9 1.81C11.85 4.8 13.3 4.1 14.8 4.1c2.5 0 4.5 2 4.5 4.5 0 3.47-3.1 6.26-8.1 10.63L12 20.5z"/></svg></div>' +
        '<div class="text-block-17"><strong class="dashboard-menu">Followers</strong></div>';
      parent.insertBefore(f, out.leads.nextSibling);
      out.followers = f;
    }
    // Events (#261, 2026-11-23): built like Followers, but only once the
    // /vendor-dashboard/events page is live: the site footer sets
    // window.LOKALI_EVENTS_MENU = true at release, so the row can never point
    // at a page that does not exist yet. Icon: a plain calendar.
    if (!out.events && out.products && window.LOKALI_EVENTS_MENU === true) {
      var ev = document.createElement('a');
      ev.href = '/vendor-dashboard/events';
      ev.className = 'dashboard-btn w-inline-block';
      var evOn = /^\/vendor-dashboard\/events(\/|$)/.test(String(window.location.pathname || ''));
      if (evOn) { ev.className += ' w--current'; ev.setAttribute('aria-current', 'page'); }
      ev.innerHTML = '<div class="icon-div"><svg class="dashboard-icon" viewBox="0 0 24 24" fill="none" stroke="' + (evOn ? '#6002EE' : '#1A1829') + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="width:18px;height:18px;display:block;">' +
        '<rect x="3" y="5" width="18" height="16" rx="2"/><line x1="16" y1="3" x2="16" y2="7"/><line x1="8" y1="3" x2="8" y2="7"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>' +
        '<div class="text-block-17"><strong class="dashboard-menu">Events</strong></div>';
      parent.insertBefore(ev, out.products.nextSibling);
      out.events = ev;
    }
    // Orders + Payments (F 2026-12-04: "I want the payments tab and the orders
    // tab to go live too", the day card payments opened to every storefront).
    // Built like Events, and only once the site footer sets
    // window.LOKALI_PAYMENTS_MENU = true (the release that publishes the
    // Payments page), so a row never points at a page that does not exist.
    function row(href, text, svgInner) {
      var a = document.createElement('a');
      a.href = href;
      a.className = 'dashboard-btn w-inline-block';
      var isOn = new RegExp('^' + href.replace(/\//g, '\\/') + '(\\/|$)').test(String(window.location.pathname || ''));
      if (isOn) { a.className += ' w--current'; a.setAttribute('aria-current', 'page'); }
      a.innerHTML = '<div class="icon-div"><svg class="dashboard-icon" viewBox="0 0 24 24" fill="none" stroke="' + (isOn ? '#6002EE' : '#1A1829') + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="width:18px;height:18px;display:block;">' +
        svgInner + '</svg></div><div class="text-block-17"><strong class="dashboard-menu">' + text + '</strong></div>';
      parent.appendChild(a);
      return a;
    }
    if (window.LOKALI_PAYMENTS_MENU === true) {
      // Icons: a shopping bag (orders) and a card (payments), plain strokes like Events.
      if (!out.orders) out.orders = row('/vendor-dashboard/orders', 'Orders', '<path d="M6 7h12l-1 13H7L6 7z"/><path d="M9 7a3 3 0 016 0"/>');
      if (!out.payments) out.payments = row('/vendor-dashboard/payments', 'Payments', '<rect x="2.5" y="5" width="19" height="14" rx="2"/><line x1="2.5" y1="10" x2="21.5" y2="10"/><line x1="6" y1="15" x2="10" y2="15"/>');
      // Sales and codes (discount codes + storefront sales). Icon: Lucide 'tag'. Off until
      // the page exists: window.LOKALI_SALES_MENU === true (set with the release).
      if (window.LOKALI_SALES_MENU === true && !out.sales) out.sales = row('/vendor-dashboard/sales', 'Sales and codes', '<path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5"/>');
    }
    // Help and guides (2026-09-20): one row that opens the guides landing page in
    // a NEW tab, so a vendor mid-edit never loses unsaved work. Same build-it-here
    // approach as Followers. Icon: Font Awesome Free 6 'graduation-cap' (CC BY 4.0),
    // the same glyph lokali-browse.js uses.
    if (!out.help && out.dashboard) {
      var existingHelp = parent.querySelector('a[data-lok-help]');
      if (existingHelp) out.help = existingHelp;
      else {
        var h = document.createElement('a');
        h.href = '/vendor-resources';
        h.target = '_blank';
        h.rel = 'noopener';
        h.className = 'dashboard-btn w-inline-block';
        h.setAttribute('data-lok-help', '1');
        h.innerHTML = '<div class="icon-div"><svg class="dashboard-icon" viewBox="0 0 640 512" aria-hidden="true" focusable="false" style="width:18px;height:18px;display:block;">' +
          '<path fill="#1A1829" d="M320 32c-8.1 0-16.1 1.4-23.7 4.1L15.8 137.4C6.3 140.9 0 149.9 0 160s6.3 19.1 15.8 22.6l57.9 20.9C57.3 229.3 48 259.8 48 291.9v28.1c0 28.4-10.8 57.7-22.3 80.8c-6.5 13-13.9 25.8-22.5 37.6C0 442.7-.9 448.3 .9 453.4s6 8.9 11.2 10.2l64 16c4.2 1.1 8.7 .3 12.4-2s6.3-6.1 7.1-10.4c8.6-42.8 4.3-81.2-2.1-108.7C90.3 344.3 86 329.8 80 316.5V291.9c0-30.2 10.2-58.7 27.9-81.5c12.9-15.5 29.6-28 49.2-35.7l157-61.7c8.2-3.2 17.5 .8 20.7 9s-.8 17.5-9 20.7l-157 61.7c-12.4 4.9-23.3 12.4-32.2 21.6l159.6 57.6c7.6 2.7 15.6 4.1 23.7 4.1s16.1-1.4 23.7-4.1L624.2 182.6c9.5-3.4 15.8-12.5 15.8-22.6s-6.3-19.1-15.8-22.6L343.7 36.1C336.1 33.4 328.1 32 320 32zM128 408c0 35.3 86 72 192 72s192-36.7 192-72L496.7 262.6 354.5 314c-11.1 4-22.8 6-34.5 6s-23.5-2-34.5-6L143.3 262.6 128 408z"/></svg></div>' +
          '<div class="text-block-17"><strong class="dashboard-menu">Help and guides</strong></div>';
        parent.appendChild(h);
        out.help = h;
      }
    }
    // Settings (F 2026-09-20, settings analysis): the row lived ONLY inside the
    // account chip at the sidebar foot (phone = menu, then your name, then
    // Settings), while seven scripts and emails send vendors to it. The NATIVE
    // row is moved into the main list, never rebuilt, so Webflow's w--current
    // and its icon come along; groupMenuItems() places it.
    if (!out.settings) {
      var chipSettings = document.querySelector('.lok-acct:not([data-lok-acct]) .lok-acct-menu a[href^="/vendor-dashboard/settings"]');
      if (chipSettings) out.settings = chipSettings;
    }
    // Contact us: leaves the chip with Settings and joins the Help group, so the
    // chip holds only plan and identity rows. Built here like Followers; the
    // chip's own 'Help & contact' row is hidden once this one exists.
    if (!out.contact && out.dashboard) {
      var c = document.createElement('a');
      c.href = '/contact-us';
      c.className = 'dashboard-btn w-inline-block';
      c.setAttribute('data-lok-contact', '1');
      c.innerHTML = '<div class="icon-div"><svg class="dashboard-icon" viewBox="0 0 24 24" fill="none" stroke="#1A1829" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="width:18px;height:18px;display:block;">' +
        '<path d="M4 4h16a2 2 0 012 2v12a2 2 0 01-2 2H4a2 2 0 01-2-2V6a2 2 0 012-2z"/><polyline points="22 6 12 13 2 6"/></svg></div>' +
        '<div class="text-block-17"><strong class="dashboard-menu">Contact us</strong></div>';
      parent.appendChild(c);
      out.contact = c;
    }
    return out;
  }

  // Take a payment with no digging (F 2026-12-10, road note 3, her pick B): for storefronts with
  // card payments on, a Take a payment row opens the payment screen directly (Orders page with
  // ?take=1). Cards on = vendor_checkout_live(p_vendors_id), the same question the payment screen
  // asks; cached 5 minutes per storefront in sessionStorage, shared with lokali-dashboard-page.js.
  function takeRow(r) {
    if (!r || !r.orders || r.take || document.querySelector('.lok-take-row')) return;
    function cardsOn(vid) {
      var key = 'lok_take_live_' + vid;
      try {
        var hit = JSON.parse(window.sessionStorage.getItem(key) || 'null');
        if (hit && hit.t > Date.now() - 300000) return Promise.resolve(!!hit.on);
      } catch (e) {}
      var c = window.LokaliSupabase;
      if (!c || typeof c.rpc !== 'function') return Promise.resolve(false);
      return c.rpc('vendor_checkout_live', { p_vendors_id: vid }).then(function (x) {
        var on = !!(x && x.data === true);
        try { window.sessionStorage.setItem(key, JSON.stringify({ on: on, t: Date.now() })); } catch (e) {}
        return on;
      }, function () { return false; });
    }
    whenApi(function () {
      window.LokaliAPI.vendors.me().then(function (res) {
        var d = res && !res.error ? res.data : null;
        var v = d && d.vendor ? d.vendor : d;
        var vid = v && v.id;
        if (!vid) return;
        cardsOn(vid).then(function (on) {
          if (!on || !r.orders.parentNode || document.querySelector('.lok-take-row')) return;
          var a = document.createElement('a');
          a.href = '/vendor-dashboard/orders?take=1&src=menu';
          a.className = 'dashboard-btn w-inline-block lok-take-row';
          a.innerHTML = '<div class="icon-div"><svg class="dashboard-icon" viewBox="0 0 24 24" fill="none" stroke="#EE0290" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M3 10.5h18M7 15h4"/></svg></div>' +
            '<div class="text-block-17"><strong class="dashboard-menu">Take a payment</strong></div>';
          r.orders.parentNode.insertBefore(a, r.orders);
          r.take = a;
        });
      }).catch(function () {});
    });
  }

  function groupMenuItems() {
    var r = navRows();
    if (!r) return;
    if (!document.getElementById('lok-nav-css')) {
      var st = document.createElement('style'); st.id = 'lok-nav-css'; st.textContent = NAV_CSS;
      document.head.appendChild(st);
    }
    var parent = r.parent;
    function label(key, text) {
      var el = parent.querySelector('.lok-nav-grp[data-grp="' + key + '"]');
      if (!el) {
        el = document.createElement('div'); el.className = 'lok-nav-grp'; el.setAttribute('data-grp', key);
        el.textContent = text;
      }
      parent.appendChild(el);
    }
    function move(a) { if (a) parent.appendChild(a); }
    // Order is the append order; every node is moved, never cloned.
    move(r.dashboard);
    label('store', 'Your storefront');
    move(r.profile); move(r.services); move(r.products); move(r.events); move(r.availability); move(r.storefront);
    if (r.orders || r.payments) { label('sell', 'Selling'); move(r.take); move(r.orders); move(r.payments); move(r.sales); }
    takeRow(r);
    label('grow', 'Grow');
    move(r.leads); move(r.followers); move(r.analytics); move(r.marketing);
    if (r.settings) { label('account', 'Your account'); move(r.settings); }
    if (r.help || r.contact) { label('help', 'Help'); move(r.help); move(r.contact); } // last, under its own label so it does not read as a Grow tool
    if (r.contact) {
      var chipHelp = document.querySelectorAll('.lok-acct:not([data-lok-acct]) .lok-acct-menu a.lok-acct-row[href*="contact"]');
      for (var ch = 0; ch < chipHelp.length; ch++) chipHelp[ch].style.display = 'none';
    }
    // External mark on the storefront row (its href is rewritten to the live
    // storefront by lokali-dashboard.js, which also sets target=_blank).
    if (r.storefront && !r.storefront.querySelector('.lok-nav-ext')) {
      // F 2026-12-07 'we have 2 icons. Just move the one on the right to the left to replace the
      // one currently there': the opens-in-a-new-tab arrow IS the row's icon now (same 20px
      // outline family as the other rows); the old badge icon hides. No mark after the words.
      var icoBox = r.storefront.querySelector('.icon-div');
      var lbl = r.storefront.querySelector('strong.dashboard-menu') || r.storefront.querySelector('.text-block-17');
      if (icoBox) {
        var old = icoBox.querySelectorAll('img,svg');
        for (var oi = 0; oi < old.length; oi++) old[oi].style.display = 'none';
        var extL = document.createElement('span'); extL.className = 'lok-nav-ext lok-nav-ext-l'; extL.innerHTML = EXT_ICON_SVG;
        icoBox.appendChild(extL);
      } else if (lbl) {
        var ext = document.createElement('span'); ext.className = 'lok-nav-ext'; ext.innerHTML = EXT_SVG;
        lbl.appendChild(ext);
      }
      r.storefront.setAttribute('rel', 'noopener');
    }
  }

  // Unread-leads badge on the Leads row (+ a dot on the mobile hamburger).
  // Same figure the dashboard home's Leads tile shows (leads.analytics totals.unread).
  function setUnreadBadge(n) {
    var r = navRows(); if (!r || !r.leads) return;
    var b = r.leads.querySelector('.lok-nav-badge');
    if (n > 0) {
      if (!b) { b = document.createElement('span'); b.className = 'lok-nav-badge'; r.leads.appendChild(b); }
      b.textContent = n > 99 ? '99+' : String(n);
      b.setAttribute('aria-label', n + (n === 1 ? ' lead needs' : ' leads need') + ' a reply');
      b.setAttribute('title', 'Needs a reply');
    } else if (b) b.parentNode.removeChild(b);
    var tries = 0;
    (function mark() {
      var ham = document.getElementById('lok-ham');
      if (!ham) { if (tries++ < 20) setTimeout(mark, 500); return; }
      var bub = ham.querySelector('.lok-ham-n');
      if (n > 0) {
        if (!bub) { bub = document.createElement('span'); bub.className = 'lok-ham-n'; bub.setAttribute('aria-hidden', 'true'); ham.appendChild(bub); }
        bub.textContent = n > 99 ? '99+' : String(n);
        ham.setAttribute('aria-label', 'Menu, ' + n + (n === 1 ? ' lead needs' : ' leads need') + ' a reply');
        ham.setAttribute('title', n + (n === 1 ? ' lead needs' : ' leads need') + ' a reply. Reply or close it on Leads to clear this.');
      } else {
        if (bub) bub.parentNode.removeChild(bub);
        ham.setAttribute('aria-label', 'Menu'); ham.removeAttribute('title');
      }
    })();
  }
  function fetchUnread() {
    var A = window.LokaliAPI;
    if (!A || !A.leads || !A.leads.analytics) return;
    try {
      A.leads.analytics().then(function (res) {
        var d = res && !res.error ? (res.data != null ? res.data : res) : null;
        var n = d && d.totals ? Number(d.totals.unread) || 0 : 0;
        setUnreadBadge(n);
      }).catch(function () {});
    } catch (e) {}
  }

  function init() {
    renameMyListing(); // runs page-wide even when the chip below is absent
    groupMenuItems();
    whenApi(fetchUnread);
    // Target ONLY the native dashboard-sidebar chip. The header account menu
    // (lokali-auth-nav.js) reuses the same .lok-acct/.lok-acct-name classes but
    // marks its wrapper with data-lok-acct="1" — exclude it, or this would
    // overwrite the header name with the vendor business_name ("Your business").
    var wrap = document.querySelector('.lok-acct:not([data-lok-acct])');
    if (!wrap) { dashReady(); return; } // native chip not on this page
    injectCss();
    killStrayDrawerTransform(); // #67 round 4
    bindToggle(wrap);
    addCustomerAccountRow(wrap);
    addSwitchRows(wrap); // #215
    decorateMenuRows(wrap); // #51
    whenApi(function () { fetchAndHydrate(wrap, 0); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
