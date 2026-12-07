/*
  Lokali Dashboard — Mobile top bar + slide-in menu (SITE-WIDE, v7 — jsDelivr).

  Converted from the old inline footer embed (dashboard-mobile-nav.html) into a
  hosted script so it can be loaded via a one-line <script src> tag and updated
  without re-pasting into Webflow's character-limited Footer Code box.

  ROOT CAUSE this version fixes: Webflow's mobile CSS makes the WRAPPER
  (.div-block-27) the off-canvas drawer (position:fixed; transform:translateX(-100%)),
  while the sidebar (.section-11) inside it is itself position:fixed. Toggling
  .section-11 (earlier versions) never worked because its parent stayed off-screen.
  Fix: force .section-11 to be a normal in-flow child filling the wrapper, make the
  wrapper the explicit drawer, and slide the WRAPPER.

  On <992px: fixed header bar (56px) blended into the page background with a
  hamburger on the RIGHT, content padded down, drawer slides in from the left with a
  dark overlay (bar + menu on the LEFT since 2026-12-06); the sidebar becomes a flex column so the account chip + its
  Settings/expansion menu pin to the BOTTOM of the drawer. On desktop all inline
  styles are stripped so the normal layout returns. Gives up after ~6s on pages
  without .section-11 (e.g. The Market).

  PLACEMENT: Site Settings → Custom Code → Footer Code, as a single tag:
    <script defer src="https://cdn.jsdelivr.net/gh/franchi17/lokali-webflow-scripts@v1.4/scripts/lokali-dashboard-mobile-nav.js"></script>
  Self-contained: injects its own CSS, no dependencies.
*/
(function () {
  'use strict';

  var BAR = 56, tries = 0, sidebar, panel, content, ov, btnEl, barEl, isOpen = false;
  var mq = window.matchMedia('(max-width: 991px)');

  function injectCss() {
    if (document.getElementById('lok-dash-mnav-css')) return;
    var s = document.createElement('style');
    s.id = 'lok-dash-mnav-css';
    s.textContent = [
      '@media (max-width:991px){#lok-topbar{display:flex !important;}}',
      '@media (min-width:992px){#lok-topbar,#lok-overlay{display:none !important;}}',
      // Bar blends into the page background (set from body bg in JS) so it reads
      // as natural top padding, not a floating white slab. Hamburger on the RIGHT.
      // F 2026-12-06 'A' + movement 1 + medium lines: the menu sits on the LEFT as two
      // quiet dark lines (no violet box), storefront logo + page name beside it, and a
      // hairline under the bar. Violet stays for the one main button on each page.
      '#lok-topbar{position:fixed;top:0;left:0;width:100%;height:56px;z-index:2500;',
      'display:none;align-items:center;justify-content:flex-start;gap:6px;padding:0 8px;',
      'box-sizing:border-box;background:#EFE9FC;border-bottom:1px solid #ECE6F5;',
      'font-family:"Plus Jakarta Sans",-apple-system,sans-serif;}',
      '#lok-topbar .lok-tb-logo{width:28px;height:28px;border-radius:50%;flex:0 0 auto;overflow:hidden;',
      'background:#F3EBFF;color:#45415A;font-size:11px;font-weight:800;display:flex;align-items:center;justify-content:center;text-transform:uppercase;}',
      '#lok-topbar .lok-tb-logo img{width:100%;height:100%;object-fit:cover;display:block;}',
      // lokali-notifications.js inserts its bell BEFORE #lok-ham (it was written for the
      // right-hand button); order + auto margin keep the bell on the RIGHT of the bar.
      '#lok-topbar > #lok-ham{order:0;}#lok-topbar > .lok-tb-logo{order:1;}#lok-topbar > .lok-tb-name{order:2;}',
      '#lok-topbar > [data-lok-notif]{order:3;margin-left:auto;}',
      '#lok-topbar .lok-tb-name{font-size:15px;font-weight:700;color:#45415A;margin-left:4px;',
      'min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
      // Mobile only: sidebar becomes a flex column filling the drawer so the account
      // chip + its Settings/expansion menu pin to the BOTTOM instead of stacking
      // right under the last nav row (Availability).
      '@media (max-width:991px){.section-11 .div-block-29{margin-top:auto !important;}}',
      // Francesca 2026-07-31: the bottom account/Settings area was easy to miss in
      // the drawer — separate it with a hairline + give the chip a violet-tinted
      // button treatment so it reads as a control, not footer residue.
      '@media (max-width:991px){',
      '.section-11 .div-block-29{border-top:1px solid #EEEDF6 !important;padding-top:12px !important;}',
      '.section-11 .div-block-29 .lok-acct-chip{background:#F3EBFF !important;border-radius:12px !important;}',
      '}',
      // 44px = mobile tap-target floor (#98); the icon stays 22px.
      // Two 2px lines that turn into an X (same movement as the public header's
      // .lok-burger), with a soft lavender circle behind the X while the menu is open.
      '#lok-ham{position:relative;width:44px;height:44px;flex:0 0 auto;border:none;border-radius:50%;padding:0;',
      'background:transparent;cursor:pointer;display:flex;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent;}',
      '#lok-ham::before{content:"";position:absolute;inset:0;border-radius:50%;background:#F3EBFF;',
      'transform:scale(0);opacity:0;transition:transform .3s ease,opacity .3s ease;}',
      '#lok-ham[aria-expanded="true"]::before{transform:scale(1);opacity:1;}',
      '#lok-ham:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
      '#lok-ham .lok-ln{position:relative;width:22px;height:14px;}',
      '#lok-ham .lok-ln i{position:absolute;left:0;right:0;height:2px;border-radius:20px;background:#45415A;',
      'transition:top .3s cubic-bezier(.4,0,.2,1),transform .3s cubic-bezier(.4,0,.2,1);}',
      '#lok-ham .lok-ln i:first-child{top:2px;}',
      '#lok-ham .lok-ln i:last-child{top:10px;}',
      '#lok-ham[aria-expanded="true"] .lok-ln i{top:6px;}',
      '#lok-ham[aria-expanded="true"] .lok-ln i:first-child{transform:rotate(45deg);}',
      '#lok-ham[aria-expanded="true"] .lok-ln i:last-child{transform:rotate(-45deg);}',
      '@media (prefers-reduced-motion:reduce){#lok-ham::before,#lok-ham .lok-ln i{transition:none;}}',
      // The unread-leads count (lokali-sidebar-account.js) was placed for the old 44px
      // box's corner; with bare lines it floated far off. Sit it just above the lines' top-right so it never covers them.
      '#lok-topbar #lok-ham .lok-ham-n{top:-6px;right:-8px;}',
      '#lok-overlay{position:fixed;inset:0;background:rgba(0,0,0,.4);',
      'z-index:1500;opacity:0;transition:opacity .3s ease;display:none;}',
      '#lok-overlay.lok-show{display:block;opacity:1;}'
    ].join('');
    document.head.appendChild(s);
  }

  // ── Mobile page-layout fixes (2026-07-12 audit) ───────────────────────────
  // Injected ONLY once the .section-11 sidebar is found, so these generic
  // Webflow auto-classes can't leak onto public pages that might reuse them.
  //
  // Audit findings at 375px (measured on the published pages):
  //  - dashboard/profile/settings: .div-block-39 is a flex child sized by its
  //    content (width:auto, flex-basis auto) inside .div-block-38 — its
  //    min-content forced it to 392–397px, dragging every card past the right
  //    edge (left gutter fine, right edge clipped). Fix: stack the wrapper and
  //    hard-cap 39 at 100%.
  //  - dashboard: the 3 KPI stat cards (.div-block-41 > .div-block-42) are
  //    flex-nowrap → squeezed/clipped. Let them wrap; ~140px basis gives 2-up
  //    where it fits and stacks otherwise.
  //  - services/products: .main-content-area has margin-left:8px but NO right
  //    gutter — "Add product"/filter bar sat flush against the right edge.
  //    Replace with symmetric 16px padding.
  //  - belt & braces: media + form controls never exceed their column.
  function injectPageFixCss() {
    if (document.getElementById('lok-dash-pagefix-css')) return;
    var s = document.createElement('style');
    s.id = 'lok-dash-pagefix-css';
    s.textContent = [
      '@media (max-width:991px){',
      // Body is white behind the snow content on these pages — that's the
      // "white band around the hamburger". Paint it snow so the top bar and
      // any gap above the content blend into one surface.
      'body{background-color:#EFE9FC !important;}',
      // Clear the fixed 56px top bar. findContent()\'s inline padding misses on
      // some pages (and .div-block-38\'s block display lets the heading margin
      // collapse up under the bar) — this CSS covers every page\'s outermost
      // content wrapper; the inline style, when set, targets the same element
      // so the two never stack.
      'body > .div-block-38,body > .div-block-39,body > .main-content-area{padding-top:56px !important;}',
      '.div-block-38{display:block !important;}',
      '.div-block-39{width:100% !important;max-width:100% !important;min-width:0 !important;box-sizing:border-box !important;',
      // One gutter everywhere: Webflow gives this wrapper 10px sides while
      // services/products get 16px — unify at 16px.
      'padding-left:16px !important;padding-right:16px !important;}',
      // KPI stat cards: stack full-width (2-up left one card orphaned wide).
      '.div-block-41{flex-wrap:wrap !important;}',
      '.div-block-42{flex:1 1 100% !important;min-width:0 !important;}',
      '.div-block-49{flex-wrap:wrap !important;}',
      // Share-your-listing row: URL + copy/share buttons overflowed to ~616px.
      '.div-block-43{flex-wrap:wrap !important;row-gap:8px;}',
      '.div-block-43 *{min-width:0;}',
      '.text-block-96{overflow-wrap:anywhere;}',
      // Share Profile button: arrow sat flush against the rounded edge.
      '.link-block-9{padding:12px 18px !important;gap:10px !important;justify-content:center !important;}',
      // Quick Actions: 2x2 grid reads cramped on a phone — stack.
      '.div-block-169{grid-template-columns:1fr !important;}',
      // Services/products filter bar: the sort select "floated above" the
      // pills because Webflow's .w-form default margin-bottom:15px lifts it
      // off the row's center line. Zero the margins and give the sort its
      // own full-width row under the pills.
      '.filter-bar .form-block-2{margin:0 !important;flex:1 1 100% !important;}',
      '.filter-bar{row-gap:10px !important;}',
      // #104(c) 2026-07-24: the services-list card description (.service-description,
      // from the SRI-pinned lokali-services-final.js) is white-space:nowrap + ellipsis,
      // so on a phone only ~40 chars of a multi-line blurb show (verified live: a 279-char
      // description rendered 1 line / scrollWidth 1742 in a 225px column). Clamp to 2 lines
      // so more of the blurb reads on mobile. Overriding here (floating @v1.4) avoids
      // re-registering the pinned script. Verified live: 1 line (h26) -> 2 lines (h52), no overflow.
      '.service-description{white-space:normal !important;display:-webkit-box !important;',
      '-webkit-line-clamp:2 !important;-webkit-box-orient:vertical !important;overflow:hidden !important;text-overflow:ellipsis;}',
      // Profile page photo section: guide card + upload column sat side by
      // side, scrunching the guide into a 2-word-per-line strip. Stack with
      // the photo + Upload button FIRST, guide full-width below.
      '.div-block-127{flex-direction:column-reverse !important;gap:16px !important;}',
      '.div-block-127 > *{width:100% !important;min-width:0 !important;box-sizing:border-box !important;}',
      '.main-content-area{margin-left:0 !important;margin-right:0 !important;',
      'padding-left:16px !important;padding-right:16px !important;box-sizing:border-box !important;width:100% !important;}',
      // Services/products add-edit form: the JS-injected photo gallery + showcase
      // video blocks (lokali-*-final.js, SRI-pinned so not editable on the fly)
      // can be forced wide by their grid cell, and .form-view{overflow:hidden}
      // then CLIPS the video hint mid-sentence. Cap the injected hosts against
      // the viewport (their left offset is card 16px + grid margin 20px ≈ 37px,
      // so 100vw - 64px keeps them inside the card) and let the hint wrap.
      '#lok-product-gallery,#lok-product-video,#lok-service-gallery,#lok-service-video{',
      'max-width:calc(100vw - 64px) !important;min-width:0 !important;box-sizing:border-box !important;}',
      '#lok-product-video-hint,#lok-service-video-hint{white-space:normal !important;overflow-wrap:anywhere;}',
      // #98 pass 2 (2026-07-21): the SERVICES add/edit form grid carries a FIXED 682px
      // desktop track (grid-template-columns:682px) that Webflow never overrides at
      // smaller breakpoints — every field wrapper inherited 682px and the right half of
      // each input/textarea clipped under .form-view{overflow:hidden}. Products is fine
      // (its .product-form-grid is already 1fr); only ._2-columns is broken. Collapse the
      // track and stretch the items. (#services-dashboard is the content container id on
      // BOTH services + products pages — template id reuse — which is harmless here.)
      // margin:0 — the grid carries a 20px desktop margin-left; combined with width:100%
      // it shifted the whole column 20px right and the card clipped the overhang ("everything
      // smooshed to the right / cut off", Francesca 2026-07-21). Symmetric 20px PADDING
      // replaces it: same inset as desktop (card 858 vs grid 818 there), fields land at
      // 301px — identical to the products form.
      '#services-dashboard ._2-columns{grid-template-columns:minmax(0,1fr) !important;width:100% !important;box-sizing:border-box !important;',
      'margin-left:0 !important;margin-right:0 !important;padding-left:20px !important;padding-right:20px !important;}',
      // The whole services/products content container carries white-space:nowrap (Webflow
      // style on .container-11/#services-dashboard) — every long hint line inherits it and
      // gets CUT at phone width (the Specialty "Pick the one that fits…" line, the
      // "New specialties are reviewed first…" line, etc.). Desktop is wide enough to hide
      // it; reset at mobile so text wraps like text.
      '#services-dashboard{white-space:normal !important;}',
      // Specialty + lead-time pills are <button>s built with inline styles in the
      // SRI-pinned *-final.js (no text-align set), so they inherit the button default
      // of center — visibly off once a long label wraps at phone width. Patched from
      // here rather than re-registering the pinned scripts; the inline cssText sets no
      // text-align, so a plain external rule wins without !important.
      '#services-dashboard [data-subcat-slug],#services-dashboard [data-lead-presets] button{text-align:left;}',
      '#services-dashboard ._2-columns > *{width:auto !important;min-width:0 !important;max-width:100% !important;justify-self:stretch !important;}',
      '.div-block-39 img,.div-block-39 svg,.main-content-area img,.main-content-area svg{max-width:100%;}',
      '.div-block-39 input,.div-block-39 textarea,.div-block-39 select,',
      '.main-content-area input,.main-content-area textarea,.main-content-area select{max-width:100%;}',
      // #104 (a) Spotlight calendar month arrows. lokali-billing.js builds the ‹ / › as
      // real <button>s but at a fixed 30x30 — under the 44px touch floor, and they are the
      // ONLY month navigation on a PAID feature's booking calendar, so a missed tap costs
      // a booking. min-* (not width/height) so it beats the 30px the pinned script sets
      // without !important, and the row keeps its own alignment.
      '.lk-cal-nav{min-width:44px !important;min-height:44px !important;}',
      // #104 (b) The email "Change" link renders 26px tall. It is Webflow markup with no
      // class of ours, but this whole sheet is gated on the dashboard sidebar existing, so
      // the bare class can't leak to public pages. inline-block is required for the
      // vertical padding to actually grow the hit area on an inline <a>.
      '.link-block-6{display:inline-block !important;padding-top:9px !important;padding-bottom:9px !important;}',
      // #142 2026-08-16: the list header row (.div-block-68, "Your services" +
      // Add button) carries a fixed 385px width — wider than the 343px content
      // box at 375px, so the Add Service button ran 16px past the viewport
      // and clipped. Collapse to the parent box; wrap if ever too tight.
      '.div-block-68{width:100% !important;max-width:100% !important;min-width:0 !important;box-sizing:border-box !important;flex-wrap:wrap;row-gap:8px;}',
      '.div-block-68 > *{min-width:0;}',
      '}',
      // #140 2026-08-16 (caught live on a vendor onboarding call): at DESKTOP
      // widths the service/product form card (.form-view, max-width:860px,
      // overflow:hidden) clipped fields on its right edge — grid content
      // widened past the card and the overflow bisected inputs/pills. The
      // static markup never reproduces it (script-injected widgets + live
      // state are involved), so this pins every track-growth mechanism:
      // minmax(0,*) hard-floors the known form grids, min-width:0 kills the
      // auto-minimum on every grid child (the same guard the ≤991 block above
      // already applies), and form controls can never exceed their cell.
      // Inert when layout is sane — tracks compute identically.
      '@media (min-width:992px){',
      '.form-view ._2-columns,.form-view ._2-c-1-r-grid,.form-view .starting-at,.form-view .product-form-grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr) !important;}',
      '.form-view ._3-c-1-r-grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,1fr) !important;}',
      '.form-view .w-layout-grid > *{min-width:0;max-width:100%;}',
      '.form-view input,.form-view textarea,.form-view select,.form-view img{max-width:100%;box-sizing:border-box;}',
      '}',
      // #142: the form action row (Save/Cancel/Delete) rendered in the
      // template's legacy font — force the site font at every width. The Save
      // button itself is painted by the *-final scripts (FA icon + caps).
      '.div-block-97 .icon-button,.div-block-97 .text-block-53{font-family:"Plus Jakarta Sans",system-ui,sans-serif;}'
    ].join('');
    document.head.appendChild(s);
  }

  // #104 (d) "Add Service" / "Add product" are plain <div>s in the Webflow markup — the
  // pinned *-final.js only ever getElementById's them and binds click. A div has no
  // implicit role, is not in the tab order, and does not fire click on Enter/Space, so
  // the primary create action on both pages is unreachable by keyboard (and unnamed to a
  // screen reader). Give them real button semantics from here rather than re-registering
  // the SRI-pinned scripts or editing Webflow markup. Idempotent — safe to re-run.
  function upgradeDivButtons() {
    ['services-add-btn', 'products-add-btn'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el || el.tagName === 'BUTTON' || el.getAttribute('data-lok-a11y')) return;
      el.setAttribute('data-lok-a11y', '1');
      el.setAttribute('role', 'button');
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
      el.addEventListener('keydown', function (e) {
        // Space must be preventDefault()ed or it scrolls the page instead of activating.
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();
          el.click();
        }
      });
    });
  }

  // Fill the drawer as a flex column so the account chip (.div-block-29, which
  // gets margin-top:auto in the mobile CSS above) sinks to the bottom.
  // padding-bottom keeps the account chip / Settings menu clear of iOS
  // Safari's bottom URL bar and the home indicator.
  var SB = { 'position':'static','transform':'none','width':'100%','height':'100%','min-height':'100%','top':'auto','left':'auto','display':'flex','flex-direction':'column','padding-bottom':'24px' };
  var DRAWER = {
    'position':'fixed','top':BAR+'px','left':'0','width':'260px','max-width':'85vw',
    'height':'calc(100% - '+BAR+'px)','z-index':'2000','overflow-y':'auto','background':'#fff',
    'box-sizing':'border-box','transition':'transform .3s ease',
    'padding-bottom':'env(safe-area-inset-bottom, 0px)'
  };

  // ── Card edges (2026-12-05, F chose "Recommended" on the Card Edges Options
  // mockup after a visual-design + accessibility review) ─────────────────────
  // Problem: white cards on a near-white page (#F7F6FC, 1.07:1 against white)
  // with ~ten different pale edge colours (1.16–1.37:1) — hard to tell where a
  // card or section starts. Typing boxes / outline buttons sat at ~1.3:1, under
  // WCAG 1.4.11's 3:1 for interactive edges.
  // Fix, ONE place for every dashboard page (gated on the sidebar like the page
  // fixes above, so public pages are untouched):
  //   page        #EFE9FC  (1.18:1)       — the Webflow wrappers use var(--snow)
  //   card edge   #D3C6F1  (~1.6:1) + soft violet shadow (never grey)
  //   inputs / outline buttons / switches  #9478DC (~3.5:1)
  // The cards live in ~20 scripts with ten edge colours, so rather than edit
  // each, white boxes with a pale hairline are found by their COMPUTED style and
  // tagged; new UI rendered later is picked up by a debounced observer.
  var PAGE = '#EFE9FC', EDGE = '#D3C6F1', FIELD = '#9478DC';
  var SHADOW = '0 1px 2px rgba(96,2,238,.05),0 6px 18px rgba(96,2,238,.07)';
  function injectEdgesCss() {
    if (document.getElementById('lok-edges-css')) return;
    var s = document.createElement('style');
    s.id = 'lok-edges-css';
    s.textContent = [
      'body,.div-block-38,.div-block-39,.main-content-area{background-color:' + PAGE + ' !important;}',
      '.lok-edge{border-color:' + EDGE + ' !important;}',
      '.lok-edge.lok-edge-top{box-shadow:' + SHADOW + ' !important;}',
      '.lok-edge-field{border-color:' + FIELD + ' !important;}',
      '.lok-edge-field:focus{border-color:#6002EE !important;outline:none !important;box-shadow:0 0 0 3px rgba(96,2,238,.18) !important;}'
    ].join('');
    document.head.appendChild(s);
  }
  function rgb(c) { var m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(c || ''); return m ? [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]] : null; }
  function lum(a) { return a.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (t, v, i) { return t + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
  // A "pale hairline": visible but faint (contrast vs white 1.05–2.0), not a
  // coloured accent (low saturation spread) — keeps violet/green/red callout
  // borders and the selected-state #6002EE borders exactly as they are.
  function paleEdge(cs) {
    var w = parseFloat(cs.borderTopWidth) || 0;
    if (w <= 0 || w > 2 || cs.borderTopStyle !== 'solid') return false;
    if (cs.borderLeftStyle !== 'solid' || (parseFloat(cs.borderLeftWidth) || 0) <= 0) return false;
    var c = rgb(cs.borderTopColor); if (!c || c[3] < 0.5) return false;
    var cr = 1.05 / (lum(c.slice(0, 3)) + 0.05);
    if (cr < 1.05 || cr > 2) return false;
    return (Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2])) <= 48;
  }
  function whiteBg(cs) { var b = rgb(cs.backgroundColor); return b && b[3] > 0.9 && b[0] > 250 && b[1] > 250 && b[2] > 250; }
  var seen = typeof WeakSet === 'function' ? new WeakSet() : null;
  function markEdges() {
    var root = content || document.body;
    var els = root.querySelectorAll('div,section,article,aside,details,form,li,a,button,input,textarea,select,label,fieldset');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (seen && seen.has(el)) continue;
      if (sidebar && sidebar.contains(el)) continue;
      if (el.closest('#lok-topbar,#lok-overlay,.w-nav,header,nav')) continue;
      var cs = getComputedStyle(el);
      if (cs.display === 'none') continue; // not rendered yet — look again later
      if (seen) seen.add(el);
      var tag = el.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        var t = (el.type || '').toLowerCase();
        if (t === 'checkbox' || t === 'radio' || t === 'hidden' || t === 'range' || t === 'file' || t === 'submit' || t === 'button') continue;
        if (paleEdge(cs)) el.classList.add('lok-edge-field');
        continue;
      }
      var r = el.getBoundingClientRect();
      // Inside a closed panel: no size yet. Forget it so it's judged once shown.
      if (!r.width && !r.height) { if (seen) seen.delete(el); continue; }
      if (!paleEdge(cs)) continue;
      var bg = rgb(cs.backgroundColor), clear = !bg || bg[3] < 0.1;
      // Outline buttons and switches: something you tap, white or see-through,
      // with a pale ring → the clear field edge.
      if (tag === 'BUTTON' || el.getAttribute('role') === 'button' || el.getAttribute('role') === 'switch' ||
          (tag === 'A' && r.height <= 56)) {
        if (whiteBg(cs) || clear) el.classList.add('lok-edge-field');
        continue;
      }
      // Cards: white boxes of card size with rounded corners.
      if (!whiteBg(cs) || r.width < 140 || r.height < 44 || (parseFloat(cs.borderTopLeftRadius) || 0) < 6) continue;
      el.classList.add('lok-edge');
      // Shadow only on the outermost card — nested boxes keep just the edge.
      var up = el.parentElement, nested = false;
      while (up && up !== root) { if (up.classList && up.classList.contains('lok-edge')) { nested = true; break; } up = up.parentElement; }
      if (!nested) el.classList.add('lok-edge-top');
    }
  }
  var edgeTimer = null;
  function edgesSoon() { if (edgeTimer) return; edgeTimer = setTimeout(function () { edgeTimer = null; try { markEdges(); } catch (e) {} }, 120); }
  function startEdges() {
    injectEdgesCss();
    edgesSoon();
    if (window.MutationObserver) {
      new MutationObserver(edgesSoon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'open'] });
    }
  }

  function pageBgColor() {
    var bg = getComputedStyle(document.body).backgroundColor;
    if (!bg || bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)') bg = getComputedStyle(document.documentElement).backgroundColor;
    if (!bg || bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)') bg = PAGE;
    return bg;
  }
  function findContent() {
    var kids = document.body.children;
    for (var i = 0; i < kids.length; i++) {
      var e = kids[i], c = (e.className || '').toString();
      if (c.indexOf('block-27') === -1 && e.id !== 'lok-topbar' && e.id !== 'lok-overlay'
          && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 300) return e;
    }
    return null;
  }
  function drawerBase() {
    Object.keys(SB).forEach(function (k) { sidebar.style.setProperty(k, SB[k], 'important'); });
    Object.keys(DRAWER).forEach(function (k) { panel.style.setProperty(k, DRAWER[k], 'important'); });
    // iOS Safari: plain 100% ignores the collapsing bottom URL bar, which then
    // covers the drawer's bottom rows (Settings was unreachable). 100dvh tracks
    // the real visible viewport; browsers without dvh ignore this line and keep
    // the calc(100% - BAR) already applied above.
    panel.style.setProperty('height', 'calc(100dvh - ' + BAR + 'px)', 'important');
  }
  // Guarded on the breakpoint (#67 round 4): these fire from sidebar-link
  // clicks too, and unguarded they stamped the drawer transform onto the
  // wrapper on DESKTOP — a transformed ancestor un-pins the position:fixed
  // rail (containing-block change), floating it mid-page.
  function setOpen()  {
    if (!mq.matches) return;
    panel.style.setProperty('transform','translateX(0)','important');
    isOpen = true;
    if (ov) ov.classList.add('lok-show');
    if (btnEl) btnEl.setAttribute('aria-expanded', 'true');
    // a11y: land keyboard/SR users in the menu, not behind the overlay.
    var first = panel.querySelector('a');
    if (first) { try { first.focus(); } catch (e) {} }
  }
  function setClosed(){
    var wasOpen = isOpen;
    if (btnEl) btnEl.setAttribute('aria-expanded', 'false');
    if (!mq.matches) { isOpen = false; if (ov) ov.classList.remove('lok-show'); return; }
    panel.style.setProperty('transform','translateX(-100%)','important');
    isOpen = false;
    if (ov) ov.classList.remove('lok-show');
    // Return focus to the toggle only on a real open→close (not the init call).
    if (wasOpen && btnEl && panel.contains(document.activeElement)) { try { btnEl.focus(); } catch (e) {} }
  }
  function enterMobile() {
    if (content) content.style.setProperty('padding-top', BAR + 'px', 'important');
    // Re-read the bar bg on each entry — a value captured at desktop init
    // froze white over the #F7F6FC mobile body after a resize/rotation.
    if (barEl) barEl.style.background = pageBgColor();
    drawerBase();
    if (!isOpen) setClosed();
  }
  function exitMobile() {
    if (content) content.style.removeProperty('padding-top');
    Object.keys(SB).forEach(function (k) { sidebar.style.removeProperty(k); });
    Object.keys(DRAWER).forEach(function (k) { panel.style.removeProperty(k); });
    panel.style.removeProperty('transform');
    isOpen = false; if (ov) ov.classList.remove('lok-show');
  }
  function applyMode() { if (mq.matches) enterMobile(); else exitMobile(); }

  // Top bar identity: copy the sidebar chip's avatar (logo image or initials) and the
  // current page's sidebar link text. The chip fills in after its own data load, so
  // watch it; hide the logo circle until there is something in it.
  function pageName() {
    var cur = sidebar.querySelector('a.w--current');
    var t = cur ? (cur.textContent || '').replace(/\s+/g, ' ').trim() : '';
    if (t && t.length <= 24) return t;
    var h = document.querySelector('main h1, .main-content-area h1, h1');
    t = h ? (h.textContent || '').replace(/\s+/g, ' ').trim() : '';
    return t.length <= 24 ? t : '';
  }
  function fillBarId(logo, name) {
    function sync() {
      name.textContent = pageName();
      var av = sidebar.querySelector('.lok-acct-av');
      // The Webflow chip ships placeholder initials ('YB' = Your business) until
      // lokali-sidebar-account.js paints the real storefront and raises lok-dash-ready.
      if (!av || !document.documentElement.classList.contains('lok-dash-ready')) { logo.style.display = 'none'; return; }
      var img = av.querySelector('img'), txt = (av.textContent || '').trim();
      if (img && img.getAttribute('src')) {
        var cur = logo.querySelector('img');
        if (!cur || cur.getAttribute('src') !== img.getAttribute('src')) {
          logo.textContent = '';
          var i = document.createElement('img'); i.alt = ''; i.src = img.getAttribute('src'); logo.appendChild(i);
        }
      } else if (txt && logo.textContent !== txt) { logo.textContent = txt; }
      logo.style.display = (img || (txt && txt !== 'YB')) ? '' : 'none';
    }
    sync();
    if (window.MutationObserver) {
      var t = null;
      new MutationObserver(function () { if (t) return; t = setTimeout(function () { t = null; sync(); }, 150); })
        .observe(sidebar, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['src', 'class'] });
      new MutationObserver(function () { sync(); })
        .observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    }
  }

  function init() {
    injectCss();
    sidebar = document.querySelector('.section-11');
    if (!sidebar) { if (tries++ < 20) setTimeout(init, 300); return; }
    injectPageFixCss(); // dashboard pages only — gated on the sidebar existing
    startEdges();      // same gate — see 'Card edges' above
    // Same gate. Retried because the pinned *-final.js re-render the list view (and can
    // replace the container) after their own data load, which drops the listeners.
    upgradeDivButtons();
    setTimeout(upgradeDivButtons, 1200);
    setTimeout(upgradeDivButtons, 3000);
    panel = sidebar.parentElement;
    if (document.getElementById('lok-topbar')) return;
    content = findContent();

    var bar = document.createElement('div'); bar.id = 'lok-topbar'; barEl = bar;
    // Match the bar to the page background so it disappears into the page
    // instead of reading as a white slab (re-read in enterMobile on breakpoint
    // changes).
    bar.style.background = pageBgColor();
    var btn = document.createElement('button'); btn.id = 'lok-ham'; btn.setAttribute('aria-label', 'Menu');
    btn.setAttribute('aria-expanded', 'false');
    if (!panel.id) panel.id = 'lok-drawer';
    btn.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'navigation');
    panel.setAttribute('aria-label', 'Dashboard menu');
    btnEl = btn;
    btn.innerHTML = '<span class="lok-ln" aria-hidden="true"><i></i><i></i></span>';
    bar.appendChild(btn);
    // Storefront logo (mirrors the sidebar account chip's avatar) + the current page's name.
    var logo = document.createElement('span'); logo.className = 'lok-tb-logo'; logo.setAttribute('aria-hidden', 'true');
    var name = document.createElement('span'); name.className = 'lok-tb-name';
    bar.appendChild(logo); bar.appendChild(name);
    document.body.appendChild(bar);
    fillBarId(logo, name);

    ov = document.createElement('div'); ov.id = 'lok-overlay'; ov.setAttribute('aria-hidden', 'true'); document.body.appendChild(ov);

    btn.addEventListener('click', function () { isOpen ? setClosed() : setOpen(); });
    ov.addEventListener('click', setClosed);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setClosed(); });
    sidebar.addEventListener('click', function (e) { if (e.target.closest('a')) setClosed(); });

    if (mq.addEventListener) mq.addEventListener('change', applyMode); else mq.addListener(applyMode);
    applyMode();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
