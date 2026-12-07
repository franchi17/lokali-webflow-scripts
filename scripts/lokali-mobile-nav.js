/*
  Lokali — Mobile nav fix.
  The Webflow header's native hamburger toggle is broken: the nav menu was wrapped in a
  custom `.show-in-tablet` div (not a direct child of the navbar) so Webflow's built-in
  open/close no longer fires, and the built-in `.w-nav-menu` still holds stale Localfinder
  template links (Home / Professionals / Blog / Home-V1…). This script ignores that broken
  menu, builds a clean mobile panel that mirrors the real Lokali nav, and wires the existing
  hamburger button to open/close it.

  Load SITEWIDE (Project Settings → Custom Code → Footer, or a sitewide <script> tag) so it
  runs on every public page. Self-contained: injects its own CSS, no dependencies.

  To change the menu, edit LINKS below.
*/
(function () {
  'use strict';

  // #166: set inside build() (needs setOpen + the drawer's search input);
  // called by the header magnifier in its <=1149px icon mode.
  var openMenuToSearch = null;

  // #179 (F 2026-09-18): phones get a TWO-ROW header on shopper pages. Row 1 =
  // logo + account (scrolls away); row 2 = burger + a full-width search pill
  // that pins to the top once row 1 is gone. Pages where a shopper search is
  // noise keep the single row: the vendor dashboard, auth and checkout.
  var ROW2_SKIP = /^\/(vendor-dashboard|login|sign-up|checkout|paypal-checkout|order-confirmation|401)(\/|$)/;
  var ON_MARKET = /^\/the-market\/?$/.test(location.pathname);
  var SEARCH_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4.2-4.2"/></svg>';
  // On The Market the field filters the grid live (lokali-browse.js listens for
  // data-lk-market-search); anywhere else it lands on the Market with ?q=.
  function wireSearchForm(form, inp) {
    if (ON_MARKET) inp.setAttribute('data-lk-market-search', '1');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (ON_MARKET) { try { inp.blur(); } catch (e2) {} return; }
      var q = (inp.value || '').trim();
      window.location.href = '/the-market' + (q ? '?q=' + encodeURIComponent(q) : '');
    });
  }

  var LINKS = [
    { label: 'The Market',      href: '/the-market' },
    // #185: where saved vendors will be this week (weekend_feed). Sits with
    // the Market because it is the other shopper destination.
    { label: 'This week',       href: '/this-week' },
    // 2026-10-14 header redesign (F approved the mockup): About = link + tap-to-expand
    // (Our story, How Lokali works: F "put For customers under About"); everything
    // vendor-facing is one "For vendors" group (Features / Pricing anchors / Resources
    // retired). Mirrors the desktop menus in lokali-resources-nav.js; keep them in step.
    { label: 'About', href: '/about', children: [
      { label: 'Our story',        href: '/about' },
      { label: 'How Lokali works', href: '/for-customers' }
    ] },
    { label: 'For vendors', children: [
      { label: 'What you get',     href: '/for-vendors' },
      { label: 'Pricing',          href: '/pricing' },
      { label: 'Founding vendors', href: '/founding-vendors' },
      // 2026-09-20 (F: "shrink it to two"): the guides moved to one landing page,
      // /vendor-resources. Keep this list identical to lokali-resources-nav.js.
      { label: 'Starting a business? Start here', href: '/start' },
      { label: 'Guides for vendors', href: '/vendor-resources' }
    ] },
    { label: 'Contact us',      href: '/contact-us' },
    // 2026-11-15 (F: shoppers kept asking how to sign up): 'Sign up' for everyone. The label
    // no longer matches auth-nav's seller wording, so no seller answer is stashed and /sign-up
    // shows the shop-or-sell chooser. Seller pages keep their own 'Open your storefront' CTAs.
    { label: 'Sign up', href: '/sign-up', cta: true },
    { label: 'Login',           href: '/login' } // under the pill, as a quiet text link (auth-nav hides it once signed in)
  ];

  function injectCss() {
    if (document.getElementById('lok-mnav-css')) return;
    var s = document.createElement('style');
    s.id = 'lok-mnav-css';
    s.textContent = [
      '#lok-mnav-panel{position:fixed;left:0;right:0;z-index:9998;display:none;flex-direction:column;',
      'background:var(--snow,#F7F6FC);box-shadow:0 16px 30px rgba(15,23,42,.14);',
      'padding:8px 20px 20px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;',
      'border-top:1px solid rgba(15,23,42,.06);box-sizing:border-box;',
      'max-height:calc(100vh - var(--lok-h,96px));overflow-y:auto;-webkit-overflow-scrolling:touch;}',
      '#lok-mnav-backdrop{position:fixed;inset:0;z-index:9997;display:none;background:rgba(15,23,42,.35);}',
      'html.lok-mnav-open #lok-mnav-panel{display:flex;}',
      'html.lok-mnav-open #lok-mnav-backdrop{display:block;}',
      'html.lok-mnav-open{overflow:hidden;}',
      // Search row: quick market search from any page. 16px input (iOS zoom
      // floor), explicit font per the Plus Jakarta Sans rule (inputs don't
      // inherit fonts), violet accents per the palette.
      '#lok-mnav-search{display:flex;gap:8px;margin:12px 0 6px;}',
      '#lok-mnav-search input{flex:1 1 auto;min-width:0;box-sizing:border-box;height:44px;padding:0 14px;',
      'font-family:"Plus Jakarta Sans",system-ui,sans-serif;font-size:16px;color:#343A40;background:#fff;',
      'border:1.5px solid #CFC6F2;border-radius:100px;-webkit-appearance:none;appearance:none;}',
      '#lok-mnav-search input::placeholder{color:#6E6A85;}',
      '#lok-mnav-search input:focus{outline:none;border-color:var(--lokali-primary,#6002ee);}',
      '#lok-mnav-search button{flex:0 0 44px;height:44px;display:flex;align-items:center;justify-content:center;',
      'background:#F3EBFF;color:var(--lokali-primary,#6002ee);border:none;border-radius:50%;cursor:pointer;}',
      '#lok-mnav-panel a{display:block;width:100%;box-sizing:border-box;padding:15px 6px;font-size:17px;',
      'font-weight:600;line-height:1.2;color:#1A1829;text-decoration:none;',
      'border-bottom:1px solid rgba(15,23,42,.06);}',
      '#lok-mnav-panel a.lok-cta{margin-top:14px;text-align:center;background:var(--lokali-primary,#6002ee);',
      'color:#fff;border-radius:999px;border-bottom:0;font-weight:700;padding:14px 6px;}',
      // Login sits under the pill as a quiet centred text link (the redesign's phone drawer).
      '#lok-mnav-panel a.lok-cta + a{border-bottom:0;text-align:center;font-size:15px;font-weight:600;color:#4A4761;padding:12px 6px 4px;}',
      // Resources accordion: header row matches the other links; caret flips; sub-links
      // reveal indented with a smooth max-height transition.
      '#lok-mnav-panel .lok-mnav-acc{display:flex;align-items:center;justify-content:space-between;width:100%;',
      'box-sizing:border-box;padding:15px 6px;font-family:inherit;font-size:17px;font-weight:600;line-height:1.2;',
      'color:#1A1829;background:none;border:none;border-bottom:1px solid rgba(15,23,42,.06);',
      'cursor:pointer;text-align:left;}',
      '#lok-mnav-panel .lok-mnav-car{width:9px;height:9px;border-right:2px solid currentColor;',
      'border-bottom:2px solid currentColor;transform:rotate(45deg);transition:transform .2s;flex-shrink:0;margin-right:4px;}',
      '#lok-mnav-panel .lok-mnav-grp.open .lok-mnav-car{transform:rotate(-135deg);}',
      // Group-header caret (Resources) hugs the button's right edge while the
      // 44px accbtn carets (Features/Pricing) are flex-centered ~22px from the
      // edge - align all three to the same x-center (13.5px measured live:
      // all three at the same pixel).
      '#lok-mnav-panel .lok-mnav-acc .lok-mnav-car{margin-right:13.5px;}',
      // Link + caret header row (Pricing): the label navigates, the caret expands.
      '#lok-mnav-panel .lok-mnav-row{display:flex;align-items:stretch;border-bottom:1px solid rgba(15,23,42,.06);}',
      '#lok-mnav-panel .lok-mnav-row a{flex:1 1 auto;border-bottom:0;}',
      '#lok-mnav-panel .lok-mnav-accbtn{background:none;border:none;cursor:pointer;color:#6E6A85;',
      'display:flex;align-items:center;justify-content:center;min-width:44px;padding:0 6px;}',
      '#lok-mnav-panel .lok-mnav-sub{max-height:0;overflow:hidden;transition:max-height .25s ease;}',
      '#lok-mnav-panel .lok-mnav-grp.open .lok-mnav-sub{max-height:520px;}',
      '#lok-mnav-panel .lok-mnav-sub a{padding-left:20px;font-size:15px;font-weight:500;color:#4A4761;}',
      // Hamburger -> X morph while the menu is open (two-bar hamburger; bars ~15px apart).
      // The original bars are driven by Webflow IX2 (Web Animations API) which overrides
      // even inline !important, so we hide them and render our own morphing icon instead.
      '.hamburger-menu-wrapper .hamburger-menu-bar{display:none!important;}',
      // Only force the hamburger visible at the breakpoint where Webflow shows it (<=991px).
      // Without the media-query scope this !important rule overrode Webflow's desktop
      // display:none and the burger leaked onto desktop beside the full nav.
      '@media screen and (max-width:991px){.hamburger-menu-wrapper{display:flex!important;align-items:center;justify-content:center;}}',
      // Tablet/mobile: the header row's middle nav links are display:none (.hidden-on-tablet)
      // and nothing grows into that space, so Login + burger sat beside the logo instead of
      // at the right edge — auto left margin pushes the whole right-side group flush right.
      '@media screen and (max-width:991px){.header-right-side{margin-left:auto;}}',
      // F 2026-12-06 'thin the public menu to match': same lines as the dashboard phone menu
      // (lokali-dashboard-mobile-nav.js #lok-ham): 22px wide, 2px thick, #45415A.
      '.lok-burger{position:relative;width:22px;height:14px;flex:0 0 auto;}',
      '.lok-burger span{position:absolute;left:0;right:0;height:2px;border-radius:20px;',
      'background:#45415A;transition:transform .25s ease,top .25s ease;}',
      '.lok-burger span:first-child{top:2px;}',
      '.lok-burger span:last-child{top:10px;}',
      'html.lok-mnav-open .lok-burger span:first-child{top:6px;transform:rotate(45deg);}',
      'html.lok-mnav-open .lok-burger span:last-child{top:6px;transform:rotate(-45deg);}',
      '@media (prefers-reduced-motion:reduce){.lok-burger span{transition:none;}}',
      // #98 F5 — 992–1149px (iPad landscape / small laptop): the desktop nav's middle grid
      // track is too narrow and the links render UNDER the Login button (measured 15px overlap
      // at 1024). Rather than fight the grid, run the burger nav through that range too.
      // Lives HERE (not in injectPolishCss) on purpose: injectCss only runs once the burger is
      // found and wired, so the desktop nav can never be hidden without a working burger.
      // The signed-in account chip is safe: auth-nav inserts it beside the Login button inside
      // .header-right-side, which stays visible (verified live at 1024 — Login remains shown).
      // #179 two-row phone header. Everything is scoped to html.lok-row2 (set only
      // once row 2 exists), so a page without it keeps the one-row header intact.
      '#lok-row2{display:none;}',
      // Site footer on phones (whole-site test 2026-09-19). Links were 22-24px tall; WCAG
      // 2.2 asks for 24 and thumbs want more, so nav links get a 36px row and the legal row
      // 32px (F accepted a slightly longer footer). The legal row did not wrap, which pushed
      // /login and /sign-up 46px sideways at 320px.
      '@media screen and (max-width:767px){',
      '.lok-ft-nav a{display:flex!important;align-items:center;min-height:36px;}',
      '.lok-ft-legal{flex-wrap:wrap!important;row-gap:0;min-width:0!important;}', // it carried min-width:350px, wider than a 320px phone
      '.lok-ft-legallink{display:inline-flex!important;align-items:center;min-height:32px;}',
      '}',
      '@media screen and (max-width:767px){',
      'html.lok-row2 .header-wrapper{padding-top:10px!important;padding-bottom:2px!important;}',
      'html.lok-row2 .header-wrapper .hamburger-menu-wrapper{display:none!important;}',
      'html.lok-row2 #lok-hdr-search,html.lok-row2 #lok-mnav-search{display:none!important;}',
      'html.lok-row2 #lok-row2{display:flex;align-items:center;gap:12px;position:relative;box-sizing:border-box;',
      'padding:4px 32px 10px;background:var(--snow,#F7F6FC);border-bottom:1px solid #E4E2F0;',
      'font-family:"Plus Jakarta Sans",system-ui,sans-serif;}',
      // Pinned: equal 10px above and below the pill (F), soft shadow, safe-area aware.
      'html.lok-row2 #lok-row2.lok-row2-fixed{position:fixed;top:0;left:0;right:0;z-index:140;',
      'padding-top:calc(10px + env(safe-area-inset-top,0px));box-shadow:0 6px 18px rgba(40,32,90,.08);}',
      'html.lok-row2.lok-mnav-open #lok-row2{z-index:9999;}',
      'html.lok-row2{scroll-padding-top:76px;}',
      '#lok-row2-burger{flex:0 0 44px;width:44px;height:44px;margin-left:-7px;display:flex;align-items:center;',
      'justify-content:center;background:none;border:none;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent;}',
      '#lok-row2-burger:focus-visible,#lok-row2-form input:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
      '#lok-row2-form{flex:1 1 auto;min-width:0;display:flex;align-items:center;height:46px;box-sizing:border-box;',
      'background:#fff;border:1.5px solid #CFC6F2;border-radius:100px;padding:0 5px 0 18px;margin:0;}',
      '#lok-row2-form:focus-within{border-color:#6002EE;}',
      '#lok-row2-form input{flex:1 1 auto;min-width:0;height:100%;border:none;outline:none;background:transparent;',
      'padding:0;margin:0;font-family:"Plus Jakarta Sans",system-ui,sans-serif;font-size:16px;color:#343A40;',
      '-webkit-appearance:none;appearance:none;}',
      '#lok-row2-form input::placeholder{color:#6E6A85;}',
      '#lok-row2-form input::-webkit-search-cancel-button{-webkit-appearance:none;}',
      '#lok-row2-form button{flex:0 0 36px;width:36px;height:36px;border-radius:50%;border:none;padding:0;',
      'display:flex;align-items:center;justify-content:center;background:#F3EBFF;color:var(--lokali-primary,#6002ee);cursor:pointer;}',
      // Signed-out row 1 keeps the vendor CTA on phones (F: keep "Become a vendor").
      // auth-nav inserts .lok-acct when signed in, which hides it again.
      '}',
      '#lok-row1-cta{display:none;}',
      '@media screen and (min-width:360px) and (max-width:767px){',
      'html.lok-row2 #lok-row1-cta{display:inline-flex;align-items:center;min-height:36px;box-sizing:border-box;',
      'padding:0 12px;margin-right:6px;border:0;border-radius:100px;color:#fff;background:#6002EE;',
      'font-family:"Plus Jakarta Sans",system-ui,sans-serif;font-size:12px;font-weight:700;line-height:1;text-decoration:none;white-space:nowrap;flex:0 0 auto;}',
      // Signed-out fit (measured live at 375: the 84px Login button pushed the row
      // 15px past the container and the CTA squeezed the logo). Login becomes a
      // compact text link with a 44px tap height; NO display rule here, auth-nav
      // hides it inline once signed in. The logo never shrinks.
      'html.lok-row2 .header-right-side a.button-6{padding:0 2px 0 8px!important;height:44px;box-sizing:border-box;line-height:42px;font-size:14px;flex:0 0 auto;}',
      // Webflow gives the logo LINK a fixed 170px box with the image at 70% of it;
      // pin the box to the 106px the logo already renders at on phones so the
      // spare 64px goes to the right-hand group instead of empty space.
      'html.lok-row2 .header-logo-link{flex:0 0 106px;width:106px!important;max-width:none;}',
      'html.lok-row2 .header-logo-link .header-logo{width:106px;max-width:100%!important;}',
      'html.lok-row2 .header-right-side:has(.lok-acct) #lok-row1-cta{display:none;}',
      '}',
      '@media screen and (min-width:992px) and (max-width:1149px){',
      '.header-bottom-wrapper{display:none!important;}',
      // The link bar is hidden across this whole range, so the hamburger must be forced
      // visible across the whole range too (Webflow hides it from 992px up). 2026-10-19:
      // these two rules had slipped into the 992-1039 block below, leaving 1040-1149px
      // with no menu control at all (bug review H2).
      '.hamburger-menu-wrapper{display:flex!important;align-items:center;justify-content:center;min-width:44px;min-height:44px;}',
      '.header-right-side{margin-left:auto;}',
      '}',
      // 2026-10-14: the storefront pill stays in this range from 1040px (measured: a signed-in
      // shopper's bell + chip + pill + burger overflow a 992px bar by ~10px; the pill is in
      // the drawer and the footer anyway).
      '@media screen and (min-width:992px) and (max-width:1039px){',
      '.header-btn-hidden-on-tablet{display:none!important;}',
      '}'
    ].join('');
    document.head.appendChild(s);
  }

  // #98 mobile/tablet polish (2026-07-21) — fixes from the site-wide responsive audit.
  // Lives here because this script already loads on every public page and injects CSS.
  function injectPolishCss() {
    if (document.getElementById('lok-98-css')) return;
    var s = document.createElement('style');
    s.id = 'lok-98-css';
    s.textContent = [
      // #98 optional-polish (2026-07-24): the touch-ergonomics rules below (F1 input floor,
      // F2 hamburger, F3 tap-target growth, F4 footer links) run to 1149px — matching the
      // range where the burger nav already takes over (see F5). iPad landscape (1024) is a
      // touch device that was keeping desktop-size targets AND still zooms on sub-16px inputs
      // in Safari, the exact device the audit flagged. 44px targets + 16px fields don't harm a
      // small-laptop window at this width; the WIDTH-SPECIFIC layout fixes (F6/F7) stay tighter.
      '@media screen and (max-width:1149px){',
      // F1 — iOS Safari zooms the whole page when a focused field is under 16px and never
      // zooms back; floor every field at 16px on touch widths (the site's fields are 12–15px).
      'input:not([type=checkbox]):not([type=radio]):not([type=hidden]),select,textarea{font-size:16px!important;}',
      // F2 — the hamburger's tap area was just its 30x18 icon; grow the hit area, not the icon.
      '.hamburger-menu-wrapper{min-width:44px;min-height:44px;}',
      // F3 — sub-40px tap targets on the conversion actions (Market cards + vendor page).
      // 2026-08-29 card redesign: the contact buttons left the card (storefront owns
      // direct contact now); the card's one link CTA gets the 44px floor instead.
      // The whole card is also clickable, so this only protects the precise tap.
      '.vcard .vcard-visit{min-height:44px;display:inline-flex;align-items:center;}',
      // :not(.lk-fav-inline) — the favorites script also has an inline "Save" PILL variant
      // (auto width/height + text label); forcing that to 40x40 would clip the label.
      '.lk-fav:not(.lk-fav-inline){width:40px!important;height:40px!important;}',
      '.vl-rev-cta{padding:12px 0!important;font-size:14px!important;}',
      '.vl-op-pay-chip{min-height:44px;box-sizing:border-box;padding:10px 16px!important;}',
      '.vl-meet-learn{padding:8px 0;}',
      '.vl-detail-link{padding:6px 0;display:inline-block;}',
      'select.select-field-3,.mobile-sort-select select,#location-select{min-height:44px;}',
      '#browse-mobile-filter-btn{min-height:44px;box-sizing:border-box;}',
      // F4 — footer links were 14px-tall targets, ~20 of them stacked; pad them out.
      // Retune ROUND 2, 2026-08-14 (Francesca: still too spaced after the 07-31
      // pass): round 1 shrank the link padding but missed the REAL culprit — the
      // Webflow-side 11px row-gap on .lok-ft-list itself. Override it here too.
      // Now: 5px pads + 3px gap = ~27px row pitch (was ~39px), headings 6px.
      '.lok-ft-link{display:inline-block;padding:5px 0;}',
      '.lok-ft-contactlink{display:inline-block;padding:4px 0;}',
      '.lok-ft-li{line-height:1;}',
      '.lok-ft-list{row-gap:3px;}',
      '.lok-ft-h{margin-bottom:6px;}',
      '}',
      // Header decompression ≤640 (Francesca 2026-07-31: logo more to the left,
      // nav bar squished): the header container ships margin-left/right 40px on
      // top of the wrapper’s 20px padding = 60px inset. Trim to 12px on phones.
      '@media screen and (max-width:640px){',
      '.header-wrapper .container-default{margin-left:12px!important;margin-right:12px!important;}',
      // #127 (Francesca 2026-08-14): unify phone side insets. Body ran 20px, the
      // footer STACKED to 50px (lok-ft-inner 20 padding + 20 margin + .footer 10).
      // ROUND 2 same day: 16px read too thin — matched to the HEADER instead, whose
      // content sits at 32px (wrapper's 20px padding + the container's 12px margin
      // from 07-31). Everything now lines up on one 32px gutter.
      '.inner-container{padding-left:32px!important;padding-right:32px!important;}',
      // Webflow nests .inner-container (e.g. ._520px > ._700px---tablet): pad
      // only the outermost or the insets stack (16+16=32 — caught live 08-14).
      '.inner-container .inner-container{padding-left:0!important;padding-right:0!important;}',
      '.lok-ft-inner{padding-left:32px!important;padding-right:32px!important;margin-left:0!important;margin-right:0!important;}',
      '.footer{padding-left:0!important;padding-right:0!important;}',
      '}',
      // F6 — /about: the hero background video rendered 5px wider than the page (width 380
      // at -2px left on a 375 viewport) and caused real horizontal scroll. Kept at ≤991 (a
      // small-width layout fix, NOT touch ergonomics) so extending the block above to 1149
      // can't touch the hero video at iPad-landscape widths.
      '@media screen and (max-width:991px){',
      '.div-block-5{overflow-x:clip;}',
      '.div-block-5 .w-background-video{width:100%!important;margin-left:0!important;left:0!important;}',
      '}',
      // F7 — The Market: search + neighborhood select share one row at phone width and the
      // search truncates its own placeholder; stack them full-width instead.
      '@media screen and (max-width:479px){',
      '.search-bar{flex-wrap:wrap;gap:10px;}',
      '.search-bar .form-block-7{flex:1 1 100%;margin-bottom:0;}',
      '.search-bar #location-select{width:100%;}',
      '}',
      // #105(b) — the footer's recast "Resources" group label (see fixFooterResources).
      // Styled as a quiet sub-heading over the guide links, matching the footer's
      // muted label tone; explicit font per the Plus Jakarta Sans rule.
      '.lok-ft-grouplabel{display:inline-block;font-family:"Plus Jakarta Sans",sans-serif;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#8E8BA6;cursor:default;padding:10px 0 2px;}',
      // Desktop ≥1150px — align the header content edges (logo left; Login + storefront right)
      // with the footer's fixed 64px side margins (Francesca 2026-07-21: header buttons looked
      // indented vs the footer on wide screens — the header container capped at 1268px centered
      // while the footer runs full-width). 20px outer header padding + 44px here = 64px, exactly
      // the footer's content edge; verified pixel-equal live (both edges 64 / vw-64).
      '@media screen and (min-width:1150px){',
      '.header-wrapper .container-default{max-width:none;margin-left:44px;margin-right:44px;padding-left:0;padding-right:0;}',
      '}'
    ].join('');
    document.head.appendChild(s);
  }

  // #98 — The Market's search box is a Webflow code component rendered in shadow DOM, so the
  // 16px floor above can't reach its input; patch each island's shadow root directly. Islands
  // hydrate late, so init() retries this a couple of times.
  function patchCodeIslands() {
    var islands = document.querySelectorAll('code-island');
    if (!islands.length) return;
    islands.forEach(function (ci) {
      var root = ci.shadowRoot;
      if (!root) return;
      // Style + placeholder are guarded SEPARATELY: the island's <input> can hydrate after
      // the style lands, and the retries must still be able to apply the placeholder patch.
      if (!root.getElementById('lok-98-island-css')) {
        var st = document.createElement('style');
        st.id = 'lok-98-island-css';
        st.textContent = '@media screen and (max-width:991px){input{font-size:16px!important;}}';
        root.appendChild(st);
      }
      // The full placeholder ("Search for a product or service…" since v1.4.378;
      // previously "Search vendors, categories, services…") truncates at phone width
      // even full-width; swap in the need-first short form there, matching the header
      // field's copy. Guarded so only the search island is touched. 480 matches the
      // F7 stack breakpoint above.
      var inp = root.querySelector('input');
      if (inp && !inp.dataset.lokPhWired && /^Search (vendors,|for a product)/.test(inp.placeholder || '')) {
        inp.dataset.lokPhWired = '1';
        var fullPh = inp.placeholder;
        var applyPh = function () {
          var short = window.innerWidth < 480;
          var want = short ? 'What do you need?' : fullPh;
          if (inp.placeholder !== want) inp.placeholder = want;
        };
        applyPh();
        // Live-responsive (was load-time only): rotate/resize restores the
        // right copy in BOTH directions instead of freezing the first pick.
        window.addEventListener('resize', applyPh);
      }
    });
  }

  function build(nav, btn) {
    if (document.getElementById('lok-mnav-panel')) return;

    // Our own hamburger/X icon (Webflow's IX2-managed bars are hidden via CSS).
    if (!btn.querySelector('.lok-burger')) {
      var icon = document.createElement('div');
      icon.className = 'lok-burger';
      icon.appendChild(document.createElement('span'));
      icon.appendChild(document.createElement('span'));
      btn.appendChild(icon);
    }

    var panel = document.createElement('nav');
    panel.id = 'lok-mnav-panel';
    panel.setAttribute('aria-label', 'Mobile navigation');

    // Search bar — submits to The Market, where lokali-browse.js's deep-link
    // handler consumes ?q= into the search box and filters the first paint.
    // Plain navigation (no in-place wiring) so it works identically from every
    // public page, including /the-market itself.
    var sform = document.createElement('form');
    sform.id = 'lok-mnav-search';
    sform.setAttribute('role', 'search');
    var sinp = document.createElement('input');
    sinp.type = 'search';
    sinp.name = 'q';
    sinp.placeholder = 'What do you need?'; // same wording as the header pill (F 2026-09-02)
    sinp.setAttribute('aria-label', 'Search the market');
    sinp.autocomplete = 'off';
    var sbtn = document.createElement('button');
    sbtn.type = 'submit';
    sbtn.setAttribute('aria-label', 'Search');
    sbtn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4.2-4.2"/></svg>';
    sform.appendChild(sinp);
    sform.appendChild(sbtn);
    sform.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = (sinp.value || '').trim();
      window.location.href = '/the-market' + (q ? '?q=' + encodeURIComponent(q) : '');
    });
    panel.appendChild(sform);

    LINKS.forEach(function (l) {
      if (l.children) {
        // Accordion group: a tappable header + collapsible sub-links. Two header
        // shapes: no href (Resources) = the whole row is the toggle button;
        // href (Pricing) = the label stays a normal link and only a separate
        // 44px caret button toggles, so the two taps never fight.
        var grp = document.createElement('div');
        grp.className = 'lok-mnav-grp';
        var sub = document.createElement('div');
        sub.className = 'lok-mnav-sub';
        l.children.forEach(function (c) {
          var sa = document.createElement('a');
          sa.href = c.href;
          sa.textContent = c.label;
          sub.appendChild(sa);
        });
        var hdr;
        function toggleSub(e) {
          e.preventDefault();
          var open = grp.classList.toggle('open');
          hdr.setAttribute('aria-expanded', open ? 'true' : 'false');
        }
        if (l.href) {
          var row = document.createElement('div');
          row.className = 'lok-mnav-row';
          var la = document.createElement('a');
          la.href = l.href;
          la.textContent = l.label;
          hdr = document.createElement('button');
          hdr.type = 'button';
          hdr.className = 'lok-mnav-accbtn';
          hdr.setAttribute('aria-expanded', 'false');
          hdr.setAttribute('aria-label', l.label + ' sections');
          hdr.innerHTML = '<i class="lok-mnav-car" aria-hidden="true"></i>';
          hdr.addEventListener('click', toggleSub);
          row.appendChild(la);
          row.appendChild(hdr);
          grp.appendChild(row);
        } else {
          hdr = document.createElement('button');
          hdr.type = 'button';
          hdr.className = 'lok-mnav-acc';
          hdr.setAttribute('aria-expanded', 'false');
          hdr.innerHTML = l.label + '<i class="lok-mnav-car" aria-hidden="true"></i>';
          hdr.addEventListener('click', toggleSub);
          grp.appendChild(hdr);
        }
        grp.appendChild(sub);
        panel.appendChild(grp);
        return;
      }
      var a = document.createElement('a');
      a.href = l.href;
      a.textContent = l.label;
      if (l.cta) a.className = 'lok-cta';
      panel.appendChild(a);
    });

    var backdrop = document.createElement('div');
    backdrop.id = 'lok-mnav-backdrop';

    var row2 = buildRow2(nav, function () { toggle(); });

    document.body.appendChild(backdrop);
    document.body.appendChild(panel);

    function position() {
      var anchor = (row2 && getComputedStyle(row2).display !== 'none') ? row2 : nav;
      var bottom = Math.round(anchor.getBoundingClientRect().bottom);
      if (bottom < 0) bottom = 0;
      document.documentElement.style.setProperty('--lok-h', bottom + 'px');
      panel.style.top = bottom + 'px';
    }

    function setOpen(open) {
      if (open) position();
      document.documentElement.classList.toggle('lok-mnav-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      var bb2 = document.getElementById('lok-row2-burger');
      if (bb2) bb2.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.classList.toggle('w--open', open);
      // Focus follows the panel: first link on open, back to the button on close
      // (Escape/backdrop included) — else keyboard focus stays behind the backdrop.
      if (open) {
        // Skip the search row: focusing its input would pop the keyboard on
        // every open, and focusing its button reads as a random highlight.
        var first = panel.querySelector('a,button:not(#lok-mnav-search button)');
        if (first) first.focus();
      } else if (panel.contains(document.activeElement)) {
        var back = btn.offsetParent ? btn : (document.getElementById('lok-row2-burger') || btn); // phones hide the header burger
        back.focus();
      }
    }

    // #166 header magnifier -> open the drawer straight into its search field.
    // Keyboard pop is INTENTIONAL here (the user tapped "search", they want to
    // type), unlike the plain burger open above, which deliberately skips it.
    openMenuToSearch = function () {
      setOpen(true);
      try { sinp.focus(); } catch (e) {}
    };

    function isHamburgerVisible() {
      if (getComputedStyle(btn).display !== 'none') return true;
      return !!(row2 && getComputedStyle(row2).display !== 'none');
    }

    function toggle() {
      setOpen(!document.documentElement.classList.contains('lok-mnav-open'));
    }

    // Capture phase + stopPropagation so we run before (and instead of) Webflow's dead handler.
    btn.addEventListener('click', function (e) {
      if (!isHamburgerVisible()) return; // desktop: let the normal nav be
      e.preventDefault();
      e.stopPropagation();
      toggle();
    }, true);
    // The button is a div — it never synthesizes click from Enter/Space, and
    // Webflow's own keydown drives its broken native menu. In the 992–1149px
    // range this panel is the ONLY nav, so it must be keyboard-openable.
    if (!btn.getAttribute('role')) btn.setAttribute('role', 'button');
    if (!btn.hasAttribute('tabindex')) btn.setAttribute('tabindex', '0');
    btn.addEventListener('keydown', function (e) {
      if (!isHamburgerVisible()) return;
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
      e.preventDefault(); // Space must not scroll the page
      e.stopPropagation();
      toggle();
    }, true);

    panel.addEventListener('click', function (e) {
      var a = e.target.closest('a');
      if (!a) return;
      setOpen(false);
      // Same-page #hash links (the Pricing section anchors): the drawer's
      // scroll lock (html overflow:hidden) can swallow the browser's own
      // fragment jump, so redo it once the lock is released.
      var href = a.getAttribute('href') || '';
      var hi = href.indexOf('#');
      if (hi > -1 && href.slice(0, hi).replace(/\/$/, '') === location.pathname.replace(/\/$/, '')) {
        var t = document.getElementById(href.slice(hi + 1));
        if (t) setTimeout(function () { t.scrollIntoView(); }, 50);
      }
    });
    backdrop.addEventListener('click', function () { setOpen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
    window.addEventListener('resize', function () {
      if (!isHamburgerVisible()) setOpen(false);
      else if (document.documentElement.classList.contains('lok-mnav-open')) position();
    });
  }

  // #105(b): the footer "For Vendors" column ships a dead `<a href="#">Resources</a>`
  // directly above the five guide links — unwired in Webflow (the header's
  // Resources dropdown is a separate, working control). A link that goes nowhere
  // reads as broken, so recast it as a non-interactive group label introducing
  // the guides. Scoped to .lok-ft + exact text match so no other anchor —
  // e.g. the homepage waitlist trigger, also href="#" by design — can be hit.
  // Fixed here (site-wide @v1.4 script) rather than in Webflow so the change
  // ships without a site publish.
  function fixFooterResources() {
    document.querySelectorAll('.lok-ft a.lok-ft-link[href="#"]').forEach(function (a) {
      if ((a.textContent || '').trim().toLowerCase() !== 'resources') return;
      var s = document.createElement('span');
      s.className = 'lok-ft-grouplabel';
      s.textContent = (a.textContent || '').trim();
      a.parentNode.replaceChild(s, a);
    });
    // Badges & Referrals guide (2026-07-31): the footer's Resources list is
    // native Webflow markup that predates the page — inject the sixth link
    // after Availability Guide, cloned from its row so the styling can never
    // drift. Script-side for the same reason as the label recast above: ships
    // without a site publish.
    var avail = document.querySelector('.lok-ft a[href*="availability-guide"]');
    if (avail && !document.querySelector('.lok-ft a[href*="badges-guide"]')) {
      var li = avail.closest('li') || avail.parentElement;
      var clone = li.cloneNode(true);
      var link = clone.querySelector('a') || clone;
      link.setAttribute('href', '/vendor-resources/badges-guide');
      link.textContent = 'Badges & Referrals';
      li.parentNode.insertBefore(clone, li.nextSibling);
    }
    // #185: /this-week (was /this-weekend until 2026-09-21) had no link anywhere. Same clone-the-row approach,
    // placed right after The Market in the footer's first column.
    var market = document.querySelector('.lok-ft a.lok-ft-link[href="/the-market"]');
    if (market && !document.querySelector('.lok-ft a[href="/this-week"]')) {
      var mli = market.closest('li') || market;
      var mclone = mli.cloneNode(true);
      var mlink = mclone.matches && mclone.matches('a') ? mclone : mclone.querySelector('a');
      if (mlink) {
        mlink.setAttribute('href', '/this-week');
        mlink.removeAttribute('aria-current');
        mlink.classList.remove('w--current');
        mlink.textContent = 'This week';
        mli.parentNode.insertBefore(mclone, mli.nextSibling);
      }
    }
  }

  // #166 header search (Francesca 2026-09-01). The evidence (NN/g search
  // visibility, Baymard commerce benchmarks): a VISIBLE field beats a hidden
  // icon, top-right is where people expect it, and searchers are the highest-
  // intent visitors. Desktop >=1150px: compact input left of Login, GETs
  // /the-market?q= (lokali-browse's deep-link handler consumes it into the
  // page search). <=1149px the burger nav owns the header, so the field
  // collapses to a 44px magnifier that opens the drawer with its search field
  // focused (one tap instead of burger-then-field). Skipped on /the-market:
  // the page's own search box is already on screen and two boxes would fight.
  function buildRow2(nav, onBurger) {
    if (ROW2_SKIP.test(location.pathname)) return null;
    var host = nav.classList.contains('header-wrapper') ? nav : (document.querySelector('.header-wrapper') || nav);
    if (!host.parentNode) return null;
    var row = document.createElement('div');
    row.id = 'lok-row2';
    var bb = document.createElement('button');
    bb.type = 'button';
    bb.id = 'lok-row2-burger';
    bb.setAttribute('aria-label', 'Menu');
    bb.setAttribute('aria-expanded', 'false');
    bb.innerHTML = '<span class="lok-burger" aria-hidden="true"><span></span><span></span></span>';
    bb.addEventListener('click', function (e) {
      e.preventDefault();
      onBurger();
      bb.setAttribute('aria-expanded', document.documentElement.classList.contains('lok-mnav-open') ? 'true' : 'false');
    });
    var form = document.createElement('form');
    form.id = 'lok-row2-form';
    form.setAttribute('role', 'search');
    var inp = document.createElement('input');
    inp.type = 'search';
    inp.name = 'q';
    inp.placeholder = 'What do you need?';
    inp.setAttribute('aria-label', 'Search the market');
    inp.setAttribute('enterkeyhint', 'search');
    inp.autocomplete = 'off';
    var sb = document.createElement('button');
    sb.type = 'submit';
    sb.setAttribute('aria-label', 'Search');
    sb.innerHTML = SEARCH_SVG;
    form.appendChild(inp);
    form.appendChild(sb);
    wireSearchForm(form, inp);
    row.appendChild(bb);
    row.appendChild(form);
    host.parentNode.insertBefore(row, host.nextSibling);

    // Placeholder keeps the page from jumping while row 2 is pinned (same
    // fixed + placeholder pattern as lokali-sticky-nav.js; position:sticky
    // breaks under ancestor overflow rules).
    var ph = document.createElement('div');
    ph.id = 'lok-row2-ph';
    ph.style.display = 'none';
    row.parentNode.insertBefore(ph, row.nextSibling);
    var PHONE = window.matchMedia('(max-width: 767px)');
    var pinned = false;
    function onScroll() {
      var want = PHONE.matches && host.getBoundingClientRect().bottom <= 0;
      if (want === pinned) return;
      pinned = want;
      if (want) { ph.style.height = row.offsetHeight + 'px'; ph.style.display = 'block'; }
      else ph.style.display = 'none';
      row.classList.toggle('lok-row2-fixed', want);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);

    // Signed-out vendor CTA for row 1 (hidden by CSS once auth-nav adds the account chip).
    var right = document.querySelector('.header-right-side');
    if (right && !document.getElementById('lok-row1-cta')) {
      var cta = document.createElement('a');
      cta.id = 'lok-row1-cta';
      cta.href = '/sign-up';
      cta.textContent = 'Sign up'; // 2026-11-15: same wording as the phone menu + desktop header
      right.insertBefore(cta, right.firstChild);
    }
    document.documentElement.classList.add('lok-row2');
    onScroll();
    return row;
  }

  // Icon-only mode with a fly-out input, scoped to a media query + form selector.
  function squeeze(media, sel) {
    return [
      media,
      sel + '{margin-right:6px;}',
      sel + ' input{display:none;}',
      sel + ' button{position:static;transform:none;width:44px;height:44px;}',
      sel + '.lok-hs-open input{display:block;position:absolute;right:0;top:50%;',
      'transform:translateY(-50%);width:260px;background:#fff;border-color:var(--lokali-primary,#6002ee);',
      'z-index:9;box-shadow:0 6px 18px rgba(20,10,60,.12);}',
      sel + '.lok-hs-open button{position:absolute;right:5px;top:50%;transform:translateY(-50%);',
      'width:34px;height:34px;z-index:10;}',
      '}'
    ].join('');
  }

  // Width breakpoints cannot know how wide the right side is (signed in vs out,
  // name length), so measure: if the inline field would sit within 20px of the
  // last nav link, fall back to the magnifier. Measured with the class OFF so
  // the answer never depends on the current mode (no flip-flopping).
  // Desktop nav fit (whole-site test 2026-09-19/20). Signed OUT at 1150-1290px the centred
  // links ran under the logo on the left AND into the magnifier on the right (-45px at 1150,
  // clean only from 1300). Two CSS tiers fix the known case (see HDR_FIT_CSS); this measures
  // for the cases a width cannot know, e.g. a signed-in shopper, whose right side carries the
  // bell + account chip + "Open your storefront" at once: tier 2 at any width, and if the
  // links STILL collide the header CTA yields (it also lives in the footer and on Home).
  // Measured with the classes OFF first, so the answer never depends on the current mode.
  function hdrT2(pre) { // pre = '' inside a width query, 'html.lok-nav-t2 ' when measured
    return pre + '.header-wrapper .header-nav-list-item{padding-right:8px!important}' +
      pre + '.header-wrapper .header-nav-link,' + pre + '.header-wrapper .lok-res-trig{font-size:14.5px!important}' +
      pre + '.header-right-side .button-6{padding-left:10px!important;padding-right:10px!important}' +
      pre + '.header-right-side .btn-secondary{margin-left:6px!important;padding-left:10px!important;padding-right:10px!important;font-size:14.5px!important}';
  }
  var HDR_FIT_CSS = [
    // 2026-10-14: the unconditional 1150-1379 tier is gone (the redesigned bar has four
    // links at 15px, measured to fit at 1150 signed out); the measured tiers below cover
    // the signed-in right side.
    '@media screen and (min-width:1150px){',
    hdrT2('html.lok-nav-t2 '),
    'html.lok-nav-t3 .header-right-side .btn-secondary{display:none!important}',
    '}'
  ].join('');
  function navCollides() {
    var links = document.querySelectorAll('.header-wrapper .header-nav-link, .header-wrapper .lok-res-trig');
    var L = Infinity, R = 0;
    for (var i = 0; i < links.length; i++) {
      var r = links[i].getBoundingClientRect();
      if (!r.width) continue;
      if (r.left < L) L = r.left;
      if (r.right > R) R = r.right;
    }
    if (!R) return false; // burger range: the desktop links are not rendered
    var logo = document.querySelector('.header-wrapper .header-logo-link');
    var right = document.querySelector('.header-wrapper .header-right-side');
    if (logo && L - logo.getBoundingClientRect().right < 8) return true;
    return !!(right && right.getBoundingClientRect().left - R < 12);
  }
  // classList.remove() rewrites the attribute (and queues a mutation record) even when the
  // class is absent; only touch it when there is something to remove.
  function dropClass(el, c) { if (el.classList.contains(c)) el.classList.remove(c); }
  function fitHeaderNav() {
    var de = document.documentElement;
    dropClass(de, 'lok-nav-t2'); dropClass(de, 'lok-nav-t3');
    if (window.innerWidth < 1150 || !navCollides()) return;
    de.classList.add('lok-nav-t2');
    if (navCollides()) de.classList.add('lok-nav-t3');
  }

  function fitHeaderSearch(form) {
    var open = form.classList.contains('lok-hs-open');
    if (open && document.activeElement && form.contains(document.activeElement)) return;
    form.classList.remove('lok-hs-tight');
    var tight = false;
    var inp = form.querySelector('input');
    if (inp && getComputedStyle(inp).display !== 'none') {
      var links = document.querySelectorAll('.header-wrapper .header-nav-link, .header-wrapper .lok-res-trig');
      var edge = 0;
      for (var i = 0; i < links.length; i++) {
        var r = links[i].getBoundingClientRect();
        if (r.width && r.right > edge && !form.contains(links[i])) edge = r.right;
      }
      tight = edge > 0 && form.getBoundingClientRect().left - edge < 20;
    }
    form.classList.toggle('lok-hs-tight', tight);
    if (ON_MARKET) document.documentElement.classList.toggle('lok-mkt-hs', !tight);
  }

  function buildHeaderSearch() {
    if (document.getElementById('lok-hdr-search')) return;
    var right = document.querySelector('.header-right-side');
    if (!right) return;
    if (!document.getElementById('lok-hdr-search-css')) {
      var st = document.createElement('style');
      st.id = 'lok-hdr-search-css';
      st.textContent = [
        HDR_FIT_CSS,
        '#lok-hdr-search{display:flex;align-items:center;position:relative;margin-right:14px;}',
        // Phones under 375px on the pages WITHOUT row 2 (login, sign-up, checkout): logo +
        // magnifier + Login + burger ran 46px past the screen (measured 2026-09-19).
        // Search matters least on an auth page, so it is the one that yields.
        // (measured: still 6px over at 360, fine from 375, hence 374; a container-padding
        // rule was tried and made it WORSE, the burger's margin is the 2px that remained)
        '@media (max-width:374px){html:not(.lok-row2) #lok-hdr-search{display:none !important;}html:not(.lok-row2) .header-wrapper .hamburger-menu-wrapper{margin-left:6px !important;}}',
        // 16px font (iOS zoom floor) + explicit Plus Jakarta Sans (inputs never inherit it).
        // Resting width = placeholder + padding: "What do you need?" measures 146px
        // at 500/16px PJS (Safari, 2026-09-02) and the old 180px box left 126px of
        // text room, so it clipped to "What do you nee". 206px leaves 6px slack.
        // 2026-10-14 header redesign (F: 'make the search bar the same as how we have it on
        // mobile'): the phone row-2 pill at desktop size. 262px rests, 300px on focus.
        '#lok-hdr-search input{box-sizing:border-box;width:262px;height:44px;padding:0 48px 0 16px;',
        'font-family:"Plus Jakarta Sans",system-ui,sans-serif;font-size:16px;color:#1A1829;',
        'background:#fff;border:1.5px solid #CFC6F2;border-radius:100px;',
        '-webkit-appearance:none;appearance:none;transition:width .18s ease,border-color .18s ease,background .18s ease;}',
        '#lok-hdr-search input::placeholder{color:#6E6A85;}',
        '#lok-hdr-search input:focus{outline:none;width:300px;border-color:var(--lokali-primary,#6002ee);',
        // The grow can brush the last nav link near 1440px - lift it so the
        // overlap reads as a deliberate overlay, same treatment as the fly-out.
        'background:#fff;position:relative;z-index:5;box-shadow:0 0 0 3px rgba(96,2,238,.14);}',
        '#lok-hdr-search button{position:absolute;right:5px;top:50%;transform:translateY(-50%);',
        'width:34px;height:34px;display:flex;align-items:center;justify-content:center;',
        'background:#F3EBFF;border:none;border-radius:50%;color:var(--lokali-primary,#6002ee);cursor:pointer;}',
        '#lok-hdr-search button:hover{background:#E9DDFC;}',
        // 1150-1379px: the middle nav links leave no room for an inline field
        // (measured overlap with "Contact us" at 1280; the inline threshold moved
        // 1350 -> 1380 on 2026-09-02 to pay for the 26px wider resting field) -
        // magnifier only, and a click flies the input out OVER the links
        // (absolute, right-anchored).
        '@media screen and (max-width:1379px){#lok-hdr-search.lok-hs-market{display:none!important;}}',
        // Same squeeze at ANY desktop width once fitHeaderSearch() measures a
        // collision (2026-09-18: signed in, the bell + account chip + "Open your
        // storefront" make the right side ~250px wider than the signed-out header
        // the 1380 line was tuned on, and the field sat on top of "Contact us").
        squeeze('@media screen and (min-width:1150px){', '#lok-hdr-search.lok-hs-tight'),
        '#lok-hdr-search.lok-hs-market.lok-hs-tight{display:none!important;}',
        // Burger range (matches F5 above): icon only, 44px target; the drawer field takes over.
        // 992-1149 (burger range, no desktop links): the field stays, a little narrower.
        '@media screen and (min-width:992px) and (max-width:1149px){#lok-hdr-search input{width:214px;}#lok-hdr-search input:focus{width:260px;}}',
        '@media screen and (max-width:991px){',
        '#lok-hdr-search{margin-right:0;}',
        '#lok-hdr-search input{display:none;}',
        '#lok-hdr-search button{position:static;transform:none;width:44px;height:44px;}',
        '}'
      ].join('');
      document.head.appendChild(st);
    }
    var form = document.createElement('form');
    form.id = 'lok-hdr-search';
    form.setAttribute('role', 'search');
    var inp = document.createElement('input');
    inp.type = 'search';
    inp.name = 'q';
    inp.placeholder = 'What do you need?'; // need-first (F: people search products/services, not vendors); 146px wide, fits the 206px box
    inp.setAttribute('aria-label', 'Search the market');
    inp.autocomplete = 'off';
    var sb = document.createElement('button');
    sb.type = 'submit';
    sb.setAttribute('aria-label', 'Search');
    sb.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4.2-4.2"/></svg>';
    form.appendChild(inp);
    form.appendChild(sb);
    // #179: on The Market only the inline (>=1380px) field shows - it replaces the
    // hero box and filters live; below that the hero box (or phone row 2) serves.
    if (ON_MARKET) {
      inp.setAttribute('data-lk-market-search', '1');
      form.classList.add('lok-hs-market');
      document.documentElement.classList.add('lok-mkt-hs');
    }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (ON_MARKET && getComputedStyle(inp).display !== 'none') { try { inp.blur(); } catch (e3) {} return; }
      // Icon mode (input hidden): the tap means "let me search", not "submit
      // an empty query". Burger widths hand off to the drawer's focused field;
      // the 1150-1379 squeeze expands the fly-out input in place instead.
      if (getComputedStyle(inp).display === 'none') {
        var burger = document.querySelector('.hamburger-menu-wrapper');
        if (burger && getComputedStyle(burger).display !== 'none') {
          if (openMenuToSearch) openMenuToSearch();
        } else {
          form.classList.add('lok-hs-open');
          setTimeout(function () { try { inp.focus(); } catch (e2) {} }, 0);
        }
        return;
      }
      var q = (inp.value || '').trim();
      window.location.href = '/the-market' + (q ? '?q=' + encodeURIComponent(q) : '');
    });
    // Fly-out closes like any transient control: outside click or Escape.
    // (The opening click is inside the form, so the doc listener ignores it.)
    document.addEventListener('click', function (ev) {
      if (form.classList.contains('lok-hs-open') && !form.contains(ev.target)) form.classList.remove('lok-hs-open');
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') form.classList.remove('lok-hs-open');
    });
    right.insertBefore(form, right.firstChild);

    var raf = 0;
    function refit() {
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        // Order matters (measured live at 1440 signed out, 2026-09-20): with the nav check
        // first, the INLINE search field caused the collision and the nav text shrank to make
        // room for it. The field should yield first (magnifier), full-size links stay; the nav
        // tiers only step in if the header still collides after that.
        var de = document.documentElement;
        dropClass(de, 'lok-nav-t2'); dropClass(de, 'lok-nav-t3');
        fitHeaderSearch(form);
        fitHeaderNav();
      });
    }
    // 2026-10-19 (bug review H1): refit() itself writes html[class] (the nav tiers and the
    // Market search class), and the class observer below used to call refit() on every
    // such write, so the page spun ~4 mutation records per frame forever. Ignore any class
    // change whose only difference is one of the classes this script writes.
    var OWN_CLASSES = { 'lok-nav-t2': 1, 'lok-nav-t3': 1, 'lok-mkt-hs': 1 };
    function foreignClassKey(str) {
      return String(str || '').split(/\s+/).filter(function (c) { return c && !OWN_CLASSES[c]; }).sort().join(' ');
    }
    function onHtmlClass(recs) {
      var now = foreignClassKey(document.documentElement.className);
      for (var i = 0; i < recs.length; i++) {
        if (foreignClassKey(recs[i].oldValue) !== now) { refit(); return; }
      }
    }
    refit();
    window.addEventListener('resize', refit);
    window.addEventListener('load', refit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit);
    // 2026-10-14: Webflow's webfont loader swaps Plus Jakarta Sans in AFTER fonts.ready
    // (html gets wf-active later), which widened the links and left the field on top of
    // them until the next resize. Re-fit on that class flip and on a few timers.
    if (window.MutationObserver) new MutationObserver(onHtmlClass).observe(document.documentElement, { attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    [300, 900, 2200].forEach(function (ms) { setTimeout(refit, ms); });
    // auth-nav swaps Login for the bell + account chip after the session resolves.
    if (window.MutationObserver) {
      new MutationObserver(refit).observe(right, { childList: true, subtree: true, characterData: true });
    }
  }

  function init() {
    injectPolishCss();
    fixFooterResources();
    patchCodeIslands();
    var nav = document.querySelector('.w-nav') || document.querySelector('.header-wrapper');
    if (!nav) return;
    var btn = nav.querySelector('.w-nav-button') || nav.querySelector('.hamburger-menu-wrapper');
    if (!btn) return;
    injectCss();
    build(nav, btn);
    buildHeaderSearch();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  // Re-run once after Webflow finishes wiring, in case the header renders late.
  setTimeout(init, 1000);
  // Code islands (The Market search) hydrate later than DOMContentLoaded — retry the shadow patch.
  setTimeout(patchCodeIslands, 2000);
  setTimeout(patchCodeIslands, 5000);
})();

/* ── Home-screen app: show the newest Lokali (F 2026-11-15) ─────────────────────────
   Opened from the iPhone/Android home-screen icon (standalone, no browser bar), the
   phone FREEZES the page when you leave and thaws the same page when you come back,
   with no reload button. So a release could take days to reach someone who uses the
   icon. Only in that standalone mode:
     - back after 15+ minutes away -> reload, unless the person typed on this page
       (an unsaved message or editor) -> then the update bar instead;
     - back sooner -> ask the server once whether a newer version of THIS page is
       out (Webflow's "Last Published" stamp, or a different scripts pin); if so,
       show a violet "Lokali has an update · Refresh" bar. Never reloads on its own.
   Browsers (Safari/Chrome tabs) are untouched. Nothing is cached anywhere: the
   service worker stays pass-through. */
(function () {
  'use strict';
  if (window.__lokAppFresh) return;
  window.__lokAppFresh = true;

  function standalone() {
    try {
      if (window.navigator.standalone === true) return true;
      return !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    } catch (e) { return false; }
  }
  if (!standalone()) return;
  // Payment hand-offs: never reload or interrupt these.
  if (/^\/(checkout|paypal-checkout|order-confirmation)(\/|$)/.test(location.pathname)) return;

  var AWAY_RELOAD_MS = 15 * 60 * 1000; // away this long -> fresh page
  var MIN_AWAY_CHECK_MS = 60 * 1000;   // shorter trips away don't trigger a check
  var CHECK_GAP_MS = 2 * 60 * 1000;    // at most one server check per 2 minutes
  var hiddenAt = 0, lastCheck = 0, typed = false, barShown = false;

  // "Typed on this page" = a real keystroke/choice in a field since the page loaded.
  // Fields the page fills in by itself don't count (those events aren't trusted).
  function markTyped(e) {
    if (!e || e.isTrusted === false) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) typed = true;
  }
  document.addEventListener('input', markTyped, true);
  document.addEventListener('change', markTyped, true);

  // Webflow writes "<!-- Last Published: ... -->" at the top of every page it publishes.
  function stampOfDoc(doc) {
    var n = doc && doc.childNodes ? doc.childNodes : [];
    for (var i = 0; i < n.length; i++) {
      if (n[i].nodeType === 8 && /Last Published/i.test(n[i].nodeValue || '')) return String(n[i].nodeValue).trim();
    }
    var root = doc && doc.documentElement;
    var m = root && root.firstChild;
    for (; m; m = m.nextSibling) if (m.nodeType === 8 && /Last Published/i.test(m.nodeValue || '')) return String(m.nodeValue).trim();
    return '';
  }
  function stampOfHtml(html) {
    var m = /<!--\s*(Last Published:[^>]*?)\s*-->/i.exec(html || '');
    return m ? m[1].trim() : '';
  }
  function pinsOf(text) {
    var re = /lokali-webflow-scripts@(\d+\.\d+\.\d+)\//g, m, out = {};
    while ((m = re.exec(text || ''))) out[m[1]] = 1;
    return Object.keys(out).sort().join(',');
  }
  function pinsOfDoc() {
    var s = document.querySelectorAll('script[src]'), src = '';
    for (var i = 0; i < s.length; i++) src += ' ' + s[i].getAttribute('src');
    return pinsOf(src);
  }
  var myStamp = stampOfDoc(document);
  var myPins = pinsOfDoc();

  function showBar() {
    if (barShown || document.getElementById('lok-app-update')) return;
    barShown = true;
    if (!document.getElementById('lok-app-update-css')) {
      var st = document.createElement('style');
      st.id = 'lok-app-update-css';
      st.textContent =
        '#lok-app-update{position:fixed;left:0;right:0;top:0;z-index:2147483000;display:flex;align-items:center;gap:10px;' +
        'padding:calc(10px + env(safe-area-inset-top,0px)) max(14px,env(safe-area-inset-right,0px)) 10px max(14px,env(safe-area-inset-left,0px));' +
        'background:#6002EE;color:#fff;font:600 14px/1.3 "Plus Jakarta Sans",system-ui,sans-serif;box-shadow:0 6px 18px rgba(30,10,80,.18);}' +
        '#lok-app-update .t{flex:1;min-width:0;}' +
        '#lok-app-update button{font:700 13px/1 "Plus Jakarta Sans",system-ui,sans-serif;border:0;cursor:pointer;border-radius:999px;}' +
        '#lok-app-update .go{background:#fff;color:#6002EE;padding:9px 14px;}' +
        '#lok-app-update .x{background:transparent;color:#fff;font-size:20px;padding:4px 6px;line-height:1;}' +
        '#lok-app-update button:focus-visible{outline:2px solid #FF8D00;outline-offset:2px;}';
      document.head.appendChild(st);
    }
    var bar = document.createElement('div');
    bar.id = 'lok-app-update';
    bar.setAttribute('role', 'status');
    var t = document.createElement('span'); t.className = 't'; t.textContent = 'Lokali has an update';
    var go = document.createElement('button'); go.type = 'button'; go.className = 'go'; go.textContent = 'Refresh';
    var x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.setAttribute('aria-label', 'Not now'); x.textContent = '×';
    go.addEventListener('click', function () { location.reload(); });
    x.addEventListener('click', function () { if (bar.parentNode) bar.parentNode.removeChild(bar); });
    bar.appendChild(t); bar.appendChild(go); bar.appendChild(x);
    document.body.appendChild(bar);
  }

  function checkForUpdate() {
    var now = Date.now();
    if (barShown || now - lastCheck < CHECK_GAP_MS || !window.fetch) return;
    lastCheck = now;
    fetch(location.href, { cache: 'no-store', credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (html) {
        if (!html) return;
        var stamp = stampOfHtml(html), pins = pinsOf(html);
        var newer = (myStamp && stamp && stamp !== myStamp) || (myPins && pins && pins !== myPins);
        if (newer) showBar();
      })
      .catch(function () {});
  }

  function onBack() {
    if (!hiddenAt) return;
    var away = Date.now() - hiddenAt;
    hiddenAt = 0;
    if (away >= AWAY_RELOAD_MS) {
      if (!typed) { location.reload(); return; }
      lastCheck = 0; // typed: never reload on them, but do look for an update now
      checkForUpdate();
      return;
    }
    if (away >= MIN_AWAY_CHECK_MS) checkForUpdate();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') hiddenAt = Date.now();
    else onBack();
  });
  window.addEventListener('pagehide', function () { if (!hiddenAt) hiddenAt = Date.now(); });
  window.addEventListener('pageshow', function (e) { if (e && e.persisted) onBack(); });
})();
