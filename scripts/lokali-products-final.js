

const LokaliProductsPage = (() => {

  // Delete is destructive — surface a danger color on hover (resting state stays
  // neutral grey so it doesn't shout). currentColor drives the trash SVG stroke.
  (function injectDeleteIconStyle() {
    if (document.getElementById('lok-icon-btn-delete-style')) return;
    var s = document.createElement('style');
    s.id = 'lok-icon-btn-delete-style';
    s.textContent = '.icon-btn--delete:hover{color:#B0006A;background:#FDE6F2;border-color:#FDE6F2;}' +
      // Duplicate (2026-09-17): same look as Edit. Violet since 2026-11-24 (was the products orange).
      // Webflow's .icon-btn is a fixed 32px square; the two text buttons need their own width.
      '.lok-gc .card-actions .icon-btn[data-action="edit"],.lok-gc .card-actions .icon-btn[data-action="duplicate"]{width:auto!important;}' +
      '.lok-gc .card-actions .icon-btn[data-action="duplicate"]{order:0;display:inline-flex;align-items:center;gap:5px;color:#45415A;border-color:#E7E1F3;background:#fff;font-weight:600;}';
    (document.head || document.documentElement).appendChild(s);
  })();

  // #98 tap targets for injected controls on mobile: the gallery corner buttons
  // are 22px inline-styled and the featured-pick star inherits the 25px
  // icon-btn circle. 34px is the geometric max for three controls on an 84px
  // tile; the star gets the full 44. !important beats the inline styles.
  (function injectTapTargetStyle() {
    if (document.getElementById('lok-products-tap-style')) return;
    var s = document.createElement('style');
    s.id = 'lok-products-tap-style';
    s.textContent =
      '@media (max-width:991px){' +
      '#lok-product-gallery button[data-photo-id],#lok-product-gallery button[data-move-id],' +
      '#lok-product-gallery button[data-pending-remove],#lok-product-gallery button[data-pending-move],#lok-product-gallery button[data-center-photo]' +
      '{width:34px!important;height:34px!important;font-size:18px!important;}' +
      '.lok-pick-star{min-width:44px!important;min-height:44px!important;}' +
      '}';
    (document.head || document.documentElement).appendChild(s);
  })();

  // #62 field-alignment + #61 required markers. Product name/description wrappers
  // carry a stray margin:0 20px (inset ~20px from the section headers and other
  // fields); two fields carry a stray margin-right:20px (ragged right edge). Zero
  // them so every row shares one left/right edge. Scoped to the form view.
  // `.lok-req` styles the required "*".
  (function injectFormPolishStyle() {
    if (document.getElementById('lok-products-form-polish-style')) return;
    var p = document.createElement('style');
    p.id = 'lok-products-form-polish-style';
    p.textContent =
      '#products-form-view .div-block-84,' +
      '#products-form-view .div-block-85{margin-left:0!important;margin-right:0!important;}' +
      '#products-form-view .div-block-121,' +
      '#products-form-view .div-block-123{margin-right:0!important;}' +
      // Checkbox boxes carried a leftover Webflow float-era margin (`-20px` on
      // Quote-based/Shipping/Pickup/Custom, `0` on Active) that left them
      // misaligned against the field column once the wrappers became flex.
      // Normalize: box sits at the wrapper's flex start (aligned with the inputs
      // above) with an 8px gap to its label.
      '#products-form-view .w-checkbox{padding-left:0!important;gap:0!important;align-items:center;}' +
      '#products-form-view .w-checkbox-input{margin:0 8px 0 0!important;}' +
      '#products-form-view .form-text-header .lok-req{color:#B0006A;font-weight:700;}' +
      // Description box was cramped (~2 visible lines for a 5000-char field) —
      // give it real room and let vendors drag it taller (Francesca 2026-07-20).
      '#products-form-view #product-description{min-height:180px!important;resize:vertical;}';
    (document.head || document.documentElement).appendChild(p);
  })();

  // v6 look (dashboard redraw, 2026-12-07). Pure restyle of the shared listing
  // UI (lokali-dashboard.js LUI_CSS / LUI_FORM_CSS) for the Products page only:
  // every rule is scoped to body.lok-pg-product / #products-* so Services is
  // untouched. Palette: ink #45415A, soft #6E6A85, lines #E7E1F3, on-state
  // #9478DC, violet #6002EE only for the one main button, rose #B0006A,
  // green #17634A for Live, sky #E6EFFB/#1D4E9E for shopper previews.
  (function injectV6Style() {
    if (document.getElementById('lok-products-v6-css')) return;
    var F = '"Plus Jakarta Sans",system-ui,sans-serif';
    var L = '#products-list-view ';
    var FV = '#products-form-view ';
    var s = document.createElement('style');
    s.id = 'lok-products-v6-css';
    s.textContent = [
      // ---------- list: head ----------
      L + '.lok-hdl .text-block-33,' + L + '.text-block-33{font:800 32px/1.15 ' + F + '!important;letter-spacing:-.9px!important;color:#45415A!important;}',
      L + '.lok-hdl-count{display:inline-flex;align-items:center;gap:8px;font:500 14px/1.5 ' + F + '!important;color:#6E6A85!important;margin-top:4px;}',
      L + '.lok-hdl-count::before{content:"";width:8px;height:8px;border-radius:50%;background:#17634A;flex-shrink:0;}',
      'body.lok-pg-product #products-add-btn{min-height:48px!important;border-radius:12px!important;font:700 16px/1.2 ' + F + '!important;padding:0 20px!important;}',
      'body.lok-pg-product #products-add-btn *{font-size:16px!important;}',
      'body.lok-pg-product #products-add-btn{display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:8px!important;}',
      // views line sits after the tags (drawing order: name, price, tags, views, stock, buttons)
      L + '.lok-gc-top{display:contents!important;}',
      L + '.lok-gc-body .product-info{flex:0 0 auto!important;}',
      L + '.lok-gc-body>.lok-gc-priceline,' + L + '.lok-gc-body>.lok-gc-meta{order:1;}',
      L + '.lok-gc-body .lok-gc-stat{order:2;}',
      L + '.lok-gc-body>[data-field="lok-stock-tap"]{order:3;}',
      L + '.lok-gc-body>.card-actions{order:4;}',
      L + '.lok-gsec.lead{order:-6!important;}' + L + '.lok-gc.is-pick{order:-5!important;}' + L + '.lok-gspot{order:-4!important;}',
      L + '.lok-order-hint,#products-order-hint{font:500 14px/1.5 ' + F + '!important;color:#6E6A85!important;}',
      // segmented control
      L + '.lok-seg{background:#F6F4FA!important;border:0!important;border-radius:12px!important;padding:4px!important;gap:4px!important;}',
      L + '.lok-seg .lok-seg-b{height:40px!important;min-height:40px!important;padding:0 16px!important;border-radius:9px!important;font:500 14px/1.2 ' + F + '!important;color:#45415A!important;}',
      'body.lok-pg-product ' + L + '.lok-seg>.lok-seg-on .lok-seg-b,body.lok-pg-product ' + L + '.lok-seg>.lok-seg-on.lok-seg-b{background:#fff!important;color:#45415A!important;font-weight:700!important;box-shadow:0 1px 3px rgba(69,65,90,.14)!important;}',
      L + '.lok-seg-n{font-size:12px!important;font-weight:500!important;background:none!important;color:#6E6A85!important;padding:0!important;min-width:0!important;}',
      'body.lok-pg-product ' + L + '.lok-seg>.lok-seg-on .lok-seg-b>*,body.lok-pg-product ' + L + '.lok-seg>.lok-seg-on.lok-seg-b>*{background:none!important;color:#6E6A85!important;}',
      L + '.filter-bar select,' + L + '.filter-bar .select-field{height:48px!important;border:1px solid #9478DC!important;border-radius:12px!important;font:500 16px/1.2 ' + F + '!important;color:#45415A!important;padding:0 40px 0 14px!important;}',
      // ---------- list: sections ----------
      L + '.lok-grid{grid-template-columns:repeat(auto-fill,minmax(220px,1fr))!important;gap:16px!important;}',
      // 2026-12-07 (F: 'the add card is longer than the rest'): same fix as Services. Cards lose the
      // extra 16px underneath (the grid gap already spaces them), no Webflow hover box around the
      // grid, and the old hidden count line takes no row space.
      L + '.lok-grid > .product-card[data-product-id]{margin-bottom:0 !important;}',
      '#products-stack,#products-stack:hover{border:0 !important;border-radius:0 !important;}',
      L + '.lok-grid > .div-block-79{grid-column:1 / -1;margin:0 !important;}',
      L + '.lok-grid > .lok-add-tile{margin-bottom:0 !important;}',
      L + '.lok-gsec{flex-direction:column!important;align-items:flex-start!important;gap:4px!important;margin:16px 0 0!important;}',
      L + '.lok-gsec h3{font:800 19px/1.3 ' + F + '!important;text-transform:none!important;letter-spacing:0!important;color:#45415A!important;}',
      L + '.lok-gsec span{font:500 14px/1.5 ' + F + '!important;color:#6E6A85!important;}',
      L + '.lok-gspot{border:1.5px dashed #E7E1F3!important;min-height:280px;}',
      L + '.lok-gspot b{font:600 16px/1.4 ' + F + '!important;color:#6E6A85!important;}',
      L + '.lok-gspot span{font-size:14px!important;}',
      L + '.lok-add-tile{border:1.5px dashed #CFC4E6!important;border-radius:14px!important;min-height:280px!important;background:#fff!important;color:#45415A!important;font-family:' + F + '!important;}',
      L + '.lok-add-tile:hover{background:#FBFAFE!important;}',
      L + '.lok-add-tile .t{font-size:16px!important;font-weight:700!important;color:#45415A!important;}',
      L + '.lok-add-tile .p{color:#9478DC!important;}',
      // ---------- list: cards ----------
      L + '.lok-gc{border:1px solid #E7E1F3!important;border-radius:14px!important;}',
      L + '.lok-gc:hover{border-color:#CFC4E6!important;box-shadow:0 4px 18px rgba(69,65,90,.08)!important;}',
      L + '.lok-gc-cover{aspect-ratio:4/3!important;}',
      L + '.lok-gc-chip{font:600 12px/1.4 ' + F + '!important;background:#fff!important;color:#45415A!important;padding:4px 10px!important;}',
      L + '.lok-gc-chip.on::before{content:"";width:7px;height:7px;border-radius:50%;background:#17634A;}',
      L + '.lok-gc-chip.off{color:#6E6A85!important;}',
      L + '.lok-gc-chip.lim{color:#B0006A!important;background:#FDE6F2!important;}',
      L + '.lok-gc-chip.pick svg{fill:#45415A;}',
      L + '.lok-gc .drag-handle{width:44px!important;height:44px!important;border-radius:10px!important;background:#fff!important;color:#45415A!important;}',
      L + '.lok-gc .drag-handle svg{width:16px!important;height:16px!important;}',
      L + '.lok-gc-body{padding:12px 14px 6px!important;gap:6px!important;}',
      L + '.lok-gc .product-name{font:700 16px/1.3 ' + F + '!important;color:#45415A!important;}',
      L + '.lok-gc .product-price,' + L + '.lok-gc .product-price-row{font:500 14px/1.4 ' + F + '!important;color:#6E6A85!important;}',
      L + '.lok-gc-top{flex-direction:column!important;align-items:flex-start!important;gap:4px!important;}',
      L + '.lok-gc-stat{font:500 12px/1.45 ' + F + '!important;color:#6E6A85!important;order:9;}',
      L + '.lok-gc-stat b{font-weight:500!important;color:#6E6A85!important;}',
      L + '.lok-tagc,' + L + '.lok-tagc.spec,' + L + '.lok-tagc.way{font:600 12px/1.5 ' + F + '!important;background:#fff!important;border:1px solid #E7E1F3!important;color:#6E6A85!important;padding:2px 9px!important;}',
      L + '.lok-tagc.warn{background:#FDE6F2!important;color:#B0006A!important;border-color:#FDE6F2!important;}',
      L + '[data-field="lok-stock-tap"]{margin-top:2px!important;}',
      L + '.lok-gc .card-actions{border-top:1px solid #E7E1F3!important;padding-top:4px!important;gap:2px!important;margin-left:-6px;margin-right:-6px;align-items:center;}',
      L + '.lok-gc .card-actions .icon-btn{height:44px!important;min-width:44px!important;width:auto!important;padding:0 8px!important;border:0!important;background:transparent!important;color:#45415A!important;font:600 14px/1 ' + F + '!important;border-radius:10px!important;}',
      L + '.lok-gc .card-actions .icon-btn:hover{background:#F6F4FA!important;}',
      L + '.lok-gc .card-actions .icon-btn svg{width:16px!important;height:16px!important;}',
      L + '.lok-gc .card-actions [data-action="edit"]{order:0!important;}',
      L + '.lok-gc .card-actions [data-action="edit"] svg{display:none!important;}',
      L + '.lok-gc .card-actions [data-action="duplicate"]{order:1!important;}',
      L + '.lok-gc .card-actions [data-action="duplicate"] span{display:none!important;}',
      L + '.lok-gc .card-actions [data-action="feature"]{order:2!important;}',
      L + '.lok-gc .card-actions [data-action="delete"]{order:3!important;margin-left:auto!important;}',
      L + '.lok-gc .card-actions [data-action="delete"]:hover{color:#B0006A!important;background:#FDE6F2!important;}',
      L + '.lok-pick-star[aria-pressed="true"] svg{fill:#45415A!important;stroke:#45415A!important;}',
      L + '.lok-gc .icon-btn:focus-visible,' + L + '.lok-pm-btn:focus-visible,' + L + '[data-field="lok-stock-tap"] button:focus-visible{outline:2px solid #9478DC!important;outline-offset:2px;}',
      L + '.lok-pm-btn{display:none;}',
      L + '#products-active-count,' + L + '#products-active-count *,' + L + '#products-upgrade-link,' + L + '#products-upgrade-link *{color:#6E6A85!important;}',
      '#lok-pm-sheet button:focus-visible{outline:2px solid #9478DC;outline-offset:2px;}',
      '@media (max-width:600px){.lok-dlg-ov{align-items:flex-end!important;padding:0!important;}.lok-dlg{border-radius:22px 22px 0 0!important;max-width:none!important;max-height:92vh!important;}}',
      // empty state
      L + '.lok-empty{border:1px solid #E7E1F3!important;border-radius:16px!important;}',
      L + '.lok-empty h3{font:800 19px/1.3 ' + F + '!important;color:#45415A!important;}',
      L + '.lok-steps li{font-size:16px!important;color:#45415A!important;}',
      L + '.lok-steps li b{color:#45415A!important;}',
      'body.lok-pg-product ' + L + '.lok-steps li i{background:#fff!important;border:1.5px solid #45415A;color:#45415A!important;width:28px!important;height:28px!important;font-size:14px!important;}',
      L + '.lok-steps li{grid-template-columns:28px 1fr!important;}',
      'body.lok-pg-product ' + L + '.lok-btn{min-height:48px!important;border-radius:12px!important;font:600 16px/1.2 ' + F + '!important;border:1px solid #45415A!important;color:#45415A!important;background:#fff!important;}',
      'body.lok-pg-product ' + L + '.lok-btn.primary{background:#6002EE!important;border-color:#6002EE!important;color:#fff!important;font-weight:700!important;}',
      L + '.lok-empty-help{font:600 14px/1.5 ' + F + '!important;color:#45415A!important;text-decoration:underline!important;text-decoration-color:#C9C2DA!important;text-underline-offset:3px;}',
      // ---------- list: phone rows ----------
      '@media (max-width:600px){' +
        L + '.text-block-33{font-size:28px!important;}' +
        L + '.lok-grid{grid-template-columns:1fr!important;gap:0!important;}' +
        L + '.lok-gc{flex-direction:row!important;align-items:flex-start!important;gap:12px;border:0!important;border-bottom:1px solid #E7E1F3!important;border-radius:0!important;padding:12px 0!important;overflow:visible!important;}' +
        L + '.lok-gc:hover{box-shadow:none!important;}' +
        L + '.lok-gc-cover{flex:0 0 64px;width:64px;height:64px;aspect-ratio:auto!important;border-radius:12px;overflow:hidden;}' +
        L + '.lok-gc-corner,' + L + '.lok-gc-cr{display:none!important;}' +
        L + '.lok-gc-body{padding:0!important;display:grid!important;grid-template-columns:minmax(0,1fr) 44px;column-gap:8px;row-gap:2px;align-items:center;}' +
        L + '.lok-gc-body>*,' + L + '.lok-gc-body .product-info{grid-column:1;}' +
        L + '.lok-gc-body .product-info{order:-1!important;grid-row:auto!important;grid-column:1!important;}' +
        L + '.lok-gc-stat,' + L + '.lok-gc-meta,' + L + '.lok-gc .card-actions{display:none!important;}' +
        L + '.lok-pm-btn{display:inline-flex;grid-column:2;grid-row:1/span 2;align-items:center;justify-content:center;width:44px;height:44px;border:0;border-radius:12px;background:transparent;color:#45415A;cursor:pointer;padding:0;}' +
        L + '.lok-gc.is-off .lok-gc-priceline::after{content:"Hidden";font:600 12px/1.5 ' + F + ';color:#6E6A85;border:1px solid #E7E1F3;border-radius:100px;padding:0 8px;}' +
        L + '[data-field="lok-stock-tap"]{grid-column:1/-1!important;gap:4px!important;}' +
        L + '.lok-st-row{flex-wrap:nowrap!important;}' +
        L + '.lok-st-n{width:auto!important;flex:1 1 auto;}' +
        L + '.lok-st-row button{flex:0 0 auto!important;min-height:44px!important;border-radius:22px!important;}' +
        L + '[data-field="lok-stock-tap"]:not(:has(.lok-st-row ~ .lok-st-row)) .lok-st-made{display:none!important;}' +
        L + '.lok-empty{grid-template-columns:1fr!important;padding:18px!important;}' +
        L + '.lok-ghosts{display:none!important;}' +
        L + '.lok-gspot{min-height:0!important;padding:14px!important;margin:8px 0!important;}' +
        L + '.lok-gc-body>.lok-pm-btn{order:0;}' +
      '}',
      // ---------- form ----------
      '[id="products-form-view"].lok-org.lok-org-product,#products-form-view{background:#fff!important;border-color:#E7E1F3!important;}',
      FV + '.lok-fwrap{gap:0!important;}',
      FV + '.lok-fs{background:#fff!important;border:0!important;border-top:1px solid #E7E1F3!important;border-radius:0!important;box-shadow:none!important;padding:24px 0!important;}',
      FV + '.lok-fs.is-collapsed{background:#fff!important;}',
      FV + '.lok-fs-h h3{font:800 19px/1.3 ' + F + '!important;color:#45415A!important;letter-spacing:0!important;}',
      FV + '.lok-fs-num,' + FV + '.lok-fs:not(.is-done) .lok-fs-num{width:28px!important;height:28px!important;background:#fff!important;border:1.5px solid #45415A;color:#45415A!important;font-size:14px!important;box-sizing:border-box;}',
      FV + '.lok-fs.is-done .lok-fs-num{background:#17634A!important;border-color:#17634A;color:#fff!important;}',
      FV + '.lok-fs-pill,' + FV + '.lok-fs-pill.need,' + FV + '.lok-fs-pill.opt{text-transform:none!important;letter-spacing:0!important;font:600 12px/1.5 ' + F + '!important;color:#6E6A85!important;background:none!important;padding:0!important;}',
      FV + '.lok-fs-cnt{font:500 12px/1.5 ' + F + '!important;color:#6E6A85!important;}',
      FV + '.lok-fs-chg{font:600 14px/1.5 ' + F + '!important;color:#45415A!important;text-decoration:underline;text-decoration-color:#C9C2DA;text-underline-offset:3px;min-height:44px;}',
      FV + '.lok-fs-sum{font:500 14px/1.5 ' + F + '!important;color:#6E6A85!important;margin-left:38px!important;}',
      FV + '.lok-fs-fold{background:#fff!important;border:1px solid #E7E1F3!important;color:#45415A!important;font:700 16px/1.4 ' + F + '!important;min-height:56px;border-radius:14px!important;}',
      FV + '.lok-fs-fold small{font-size:14px!important;}',
      FV + '.form-text-header,' + FV + '.lok-pseg-lbl{font:600 14px/1.4 ' + F + '!important;color:#45415A!important;text-transform:none!important;letter-spacing:0!important;}',
      FV + 'input:not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="hidden"]):not([type="range"]),' + FV + 'select,' + FV + 'textarea{min-height:48px!important;border:1px solid #9478DC!important;border-radius:12px!important;font:500 16px/1.4 ' + F + '!important;color:#45415A!important;background-color:#fff!important;box-shadow:none!important;}',
      FV + 'input:not([type="checkbox"]):not([type="radio"]):focus-visible,' + FV + 'select:focus-visible,' + FV + 'textarea:focus-visible{outline:2px solid #9478DC!important;outline-offset:2px;}',
      FV + 'input[readonly]{background-color:#F6F4FA!important;border-color:#E7E1F3!important;}',
      FV + '.lok-pseg{background:#F6F4FA!important;border:0!important;border-radius:12px!important;padding:4px!important;gap:4px!important;}',
      FV + '.lok-pseg button{height:44px!important;padding:0 16px!important;font:500 14px/1.2 ' + F + '!important;color:#45415A!important;border-radius:9px!important;}',
      FV + '.lok-pseg button.on{background:#fff!important;color:#45415A!important;font-weight:700!important;box-shadow:0 1px 3px rgba(69,65,90,.14);}',
      FV + '.lok-pseg button:focus-visible{outline:2px solid #9478DC!important;}',
      // switches: 52x32, On/Off word beside
      FV + '.lok-sw-grid{grid-template-columns:1fr!important;gap:0!important;}',
      FV + '.lok-sw-row{flex-direction:row!important;border:0!important;border-bottom:1px solid #E7E1F3!important;border-radius:0!important;min-height:64px;padding:0!important;font:600 16px/1.4 ' + F + '!important;color:#45415A!important;gap:12px!important;}',
      FV + '.lok-sw-row>*:not(input){order:0;flex:1 1 auto;}',
      FV + '.lok-sw-row::after{content:"Off";order:1;font:600 14px/1 ' + F + ';color:#45415A;}',
      FV + '.lok-sw-row:has(input:checked)::after{content:"On";}',
      FV + '.lok-sw-row input[type="checkbox"]{order:2;width:52px!important;height:32px!important;background:#fff!important;border:1.5px solid #8A84A3!important;box-sizing:border-box!important;}',
      FV + '.lok-sw-row input[type="checkbox"]::after{top:3.5px!important;left:4px!important;width:22px!important;height:22px!important;background:#8A84A3!important;box-shadow:none!important;}',
      FV + '.lok-sw-row input[type="checkbox"]:checked{background:#9478DC!important;border-color:#9478DC!important;}',
      FV + '.lok-sw-row input[type="checkbox"]:checked::after{left:23px!important;background:#fff!important;}',
      FV + '.lok-sw-row input[type="checkbox"]:focus-visible{box-shadow:0 0 0 2px #fff,0 0 0 4px #9478DC!important;}',
      FV + '.lok-sw-live .lok-sw-row{border-bottom:0!important;min-height:44px;flex:0 0 auto;}',
      FV + '.lok-sw-live .lok-sw-row>*:not(input){flex:0 0 auto;}',
      FV + '.lok-sw-live-t{font:700 16px/1.3 ' + F + '!important;color:#45415A!important;}',
      FV + '.lok-sw-live-s{font:500 14px/1.5 ' + F + '!important;}',
      // save bar
      FV + '.lok-form-bar{background:#fff!important;border-top:1px solid #E7E1F3!important;padding:12px 0!important;}',
      FV + '.lok-form-msg{font:600 14px/1.45 ' + F + '!important;}',
      FV + '.lok-form-bar.dirty .lok-form-msg{color:#B0006A!important;}',
      FV + '.lok-form-msg-base{font-size:14px!important;}',
      '#products-save-btn{background:#6002EE!important;border-color:#6002EE!important;color:#fff!important;min-height:48px!important;border-radius:12px!important;font-weight:700!important;}',
      '#products-cancel-btn{background:#fff!important;border:0!important;color:#45415A!important;min-height:44px!important;text-decoration:underline;text-decoration-color:#C9C2DA;text-underline-offset:3px;}',
      '#products-cancel-btn *{color:#45415A!important;}',
      '#products-delete-btn{background:#fff!important;border:0!important;color:#B0006A!important;min-height:44px!important;}',
      '#products-delete-btn *{color:#B0006A!important;}',
      // what shoppers see
      '#products-form-view #lok-lc-preview{background:#E6EFFB!important;border:0!important;border-radius:16px!important;}',
      '#products-form-view #lok-lc-preview .lab{font:700 14px/1.4 ' + F + '!important;text-transform:none!important;letter-spacing:0!important;color:#1D4E9E!important;}',
      '#products-form-view #lok-lc-preview ul{font-size:14px!important;color:#45415A!important;}',
      '#products-form-view #lok-lc-preview li.ok svg{color:#17634A!important;}',
      '#products-form-view #lok-lc-preview .lok-gc{border:1px solid #E7E1F3!important;}',
      '#products-form-view #lok-lc-preview .lok-tagc{font:600 12px/1.5 ' + F + '!important;background:#fff!important;border:1px solid #E7E1F3!important;color:#6E6A85!important;}',
      '#products-form-view #lok-lc-preview .service-name{font-size:16px!important;color:#45415A!important;}',
      '#products-form-view #lok-lc-preview .lok-pv-price{font-size:14px!important;color:#6E6A85!important;}',
      '#products-form-view .lok-cov-tag{background:rgba(69,65,90,.72)!important;font:600 12px/1.4 ' + F + '!important;text-transform:none!important;letter-spacing:0!important;}',
      '#products-form-view .form-header .text-block-33,#products-form-title{font:800 32px/1.15 ' + F + '!important;letter-spacing:-.9px!important;color:#45415A!important;}',
      '@media (max-width:600px){#products-form-title{font-size:28px!important;}}'
    ].join('');
    (document.head || document.documentElement).appendChild(s);
  })();

  // Fulfilment options (Francesca 2026-09-01): the Webflow form ships a
  // "Pickup only" checkbox, but the flag was never exclusive (Shipping could
  // be checked alongside it), so the label now says what the flag does:
  // "Pickup available". "Delivery available" (products.delivery_offered) has
  // no Webflow element — clone the pickup row so it inherits the exact form
  // styling; the clone resolves as resolveCheckboxInput('product-delivery').
  (function ensureDeliveryRow() {
    var pickupNode = document.getElementById('product-pickup-only');
    if (!pickupNode) return;
    var pickupInput = (pickupNode.tagName === 'INPUT' && pickupNode.type === 'checkbox')
      ? pickupNode
      : (pickupNode.querySelector ? pickupNode.querySelector('input[type="checkbox"]') : null);
    if (!pickupInput) return;
    var row = pickupInput.closest('.w-checkbox') || pickupInput.parentElement;
    if (!row) return;
    var lbl = row.querySelector('.w-form-label');
    if (lbl && /pickup\s+only/i.test(lbl.textContent)) lbl.textContent = 'Pickup available';
    if (document.getElementById('product-delivery')) return;
    var clone = row.cloneNode(true);
    if (clone.id) clone.removeAttribute('id');
    clone.querySelectorAll('[id]').forEach(function (n) { n.removeAttribute('id'); });
    var ci = clone.querySelector('input[type="checkbox"]');
    if (!ci) return;
    ci.id = 'product-delivery';
    ci.name = 'product-delivery';
    ci.setAttribute('data-name', 'product-delivery');
    ci.checked = false;
    var cl = clone.querySelector('.w-form-label');
    if (cl) { cl.textContent = 'Delivery available'; if (cl.getAttribute('for')) cl.setAttribute('for', 'product-delivery'); }
    // If the box uses Webflow's "custom" checkbox style, keep the painted box
    // in sync — a cloned node never got webflow.js's listeners. (Default-style
    // boxes have no div.w-checkbox-input, so this is a no-op there.)
    var painted = clone.querySelector('div.w-checkbox-input');
    if (painted) {
      painted.classList.remove('w--redirected-checked');
      ci.addEventListener('change', function () {
        painted.classList.toggle('w--redirected-checked', ci.checked);
      });
    }
    row.insertAdjacentElement('afterend', clone);
  })();

  // #205 on-site checkout: a flat shipping price next to the "Ships" box. Only
  // meaningful when the vendor takes payment on Lokali; the public page offers
  // shipping at checkout only when BOTH shipping_offered and a price are set.
  // Dollars in the box, cents in the column (products.shipping_cents).
  // Selling 2026-12 (F: release): the shipping price box and the Choices section
  // are for storefronts that take card payments on Lokali (server: CHECKOUT_OPEN_TO;
  // checkout/connect status says open). Everyone else's listing form is unchanged.
  // Both are built hidden and only shown, read and saved once this says yes.
  var _cardsOk = false, _cardsP = null, _cardsShow = null;
  function cardsOpen() {
    if (_cardsOk) return Promise.resolve(true);
    if (_cardsP) return _cardsP;
    var base = ((window.LOKALI_BILLING_BASE ? String(window.LOKALI_BILLING_BASE) : 'https://lokali-api.vercel.app/api/lokali')).replace(/\/$/, '');
    var tp = (window.LokaliAuth && typeof window.LokaliAuth.token === 'function') ? Promise.resolve().then(function () { return window.LokaliAuth.token(); }).catch(function () { return null; }) : Promise.resolve(null);
    _cardsP = tp.then(function (jwt) {
      if (!jwt) { _cardsP = null; return false; }
      return fetch(base + '/checkout/connect', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwt }, body: JSON.stringify({ action: 'status' }) })
        .then(function (r) { return r.json().catch(function () { return {}; }); })
        .then(function (d) {
          _cardsOk = !!(d && d.open === true);
          if (_cardsOk) { try { if (_cardsShow) _cardsShow(); } catch (e) {} try { if (choicesHost()) paintChoices(); } catch (e) {} try { document.querySelectorAll('[data-field="lok-stock-tap"]').forEach(function (b) { if (b._lokRepaint) b._lokRepaint(); }); } catch (e) {} }
          return _cardsOk;
        });
    }).catch(function () { _cardsP = null; return false; });
    return _cardsP;
  }

  (function ensureShippingPriceRow() {
    if (!window.LokaliSupabaseAPI?.capabilities?.onsiteCheckout) return;
    var node = document.getElementById('product-shipping');
    if (!node) return;
    var input = (node.tagName === 'INPUT' && node.type === 'checkbox') ? node : (node.querySelector ? node.querySelector('input[type="checkbox"]') : null);
    if (!input || document.getElementById('lok-product-ship-price')) return;
    var row = input.closest('.w-checkbox') || input.parentElement;
    if (!row) return;
    var host = document.createElement('div');
    host.id = 'lok-product-ship-row';
    host.style.cssText = 'display:none;margin:4px 0 10px 26px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;';
    host.innerHTML =
      '<label for="lok-product-ship-price" style="display:block;font-size:12px;line-height:1.45;font-weight:600;color:#45415A;margin-bottom:4px;">Flat shipping price for Lokali checkout</label>' +
      '<div style="display:flex;align-items:center;gap:8px;"><span style="color:#6E6A85;font-size:14px;">$</span>' +
      '<input id="lok-product-ship-price" type="number" inputmode="decimal" min="0" max="500" step="0.01" placeholder="0.00" style="width:120px;box-sizing:border-box;padding:9px 11px;border:1px solid #E7E1F3;border-radius:10px;font-size:14px;font-family:inherit;color:#45415A;background:#fff;" /></div>' +
      '<div style="font-size:12px;color:#6E6A85;margin-top:5px;line-height:1.5;">Charged once per order when a shopper picks shipping at checkout. Leave blank and shipping stays an Inquire conversation.</div>';
    row.insertAdjacentElement('afterend', host);
    var sync = function () { host.style.display = (input.checked && _cardsOk) ? '' : 'none'; };
    input.addEventListener('change', sync);
    _cardsShow = sync;
    sync();
    cardsOpen();
  })();
  const shipPriceInput = () => document.getElementById('lok-product-ship-price');
  const readShipCents = () => {
    const inp = shipPriceInput(); if (!inp || !_cardsOk) return undefined;
    const v = String(inp.value || '').trim(); if (v === '') return null;
    const n = Math.round(parseFloat(v) * 100); return (isFinite(n) && n >= 0 && n <= 50000) ? n : undefined;
  };
  const setShipCents = (c) => { const inp = shipPriceInput(); if (!inp) return; inp.value = (c == null) ? '' : (c / 100).toFixed(2); const sh = document.getElementById('product-shipping'); const ev = sh && (sh.tagName === 'INPUT' ? sh : sh.querySelector && sh.querySelector('input[type="checkbox"]')); if (ev) ev.dispatchEvent(new Event('change')); };

  // #262 live shipping prices (F 2026-11-23). A storefront Lokali has opened for
  // it (server: SHIPPING_OPEN_TO) sees a "Shipping prices" panel under "Ships":
  // the packed box, its weight, an optional packing fee, insure, and once per
  // storefront the corrections tick. Saved through lokali-api (the table is
  // server-only), with its own Save button so the listing form's save is untouched.
  // New listings: save the listing first. Not open = nothing renders.
  var LS_BASE = ((window.LOKALI_BILLING_BASE ? String(window.LOKALI_BILLING_BASE) : 'https://lokali-api.vercel.app/api/lokali')).replace(/\/$/, '');
  function lsCall(body) {
    var tp = (window.LokaliAuth && typeof window.LokaliAuth.token === 'function') ? Promise.resolve().then(function () { return window.LokaliAuth.token(); }).catch(function () { return null; }) : Promise.resolve(null);
    return tp.then(function (jwt) {
      if (!jwt) return { error: 'signed_out' };
      return fetch(LS_BASE + '/shipping/settings', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwt }, body: JSON.stringify(body) })
        .then(function (r) { return r.json().catch(function () { return {}; }); });
    }).catch(function () { return { error: 'network' }; });
  }
  function lsEsc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  // Saves the ship-from street through the same server lookup the profile uses
  // (it writes the formatted address + town). {ok} or {ok:false, message}.
  function lsSaveStreet(text) {
    var tp = (window.LokaliAuth && typeof window.LokaliAuth.token === 'function') ? Promise.resolve().then(function () { return window.LokaliAuth.token(); }).catch(function () { return null; }) : Promise.resolve(null);
    return tp.then(function (jwt) {
      if (!jwt) return { ok: false, message: 'Sign in again, then save.' };
      return fetch(LS_BASE + '/address/resolve', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwt }, body: JSON.stringify({ address: text }) })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok) return { ok: false, message: 'That address did not save. Try again in a minute.' };
          if (d && d.ok === false) return { ok: false, message: d.message || 'We could not find that address. Check it and try again.' };
          return { ok: true };
        }); });
    }).catch(function () { return { ok: false, message: 'That address did not save. Try again in a minute.' }; });
  }
  function lsMoney(c) { var d = (c || 0) / 100; return '$' + d.toFixed(d % 1 ? 2 : 0); }
  var _lsFor = null;
  function mountLiveShip(productId) {
    _lsFor = productId;
    var old = document.getElementById('lok-live-ship'); if (old) old.remove();
    var node = document.getElementById('product-shipping'); if (!node) return;
    var cb = (node.tagName === 'INPUT' && node.type === 'checkbox') ? node : (node.querySelector ? node.querySelector('input[type="checkbox"]') : null);
    if (!cb) return;
    var anchorEl = document.getElementById('lok-product-ship-row') || cb.closest('.w-checkbox') || cb.parentElement;
    if (!anchorEl) return;
    if (!productId) return; // a new listing has no id yet; the panel appears after the first save
    lsCall({ action: 'get', products_id: productId }).then(function (st) {
      if (_lsFor !== productId || !st || !st.open) return;
      var set = st.settings || null, presets = st.presets || {}, sf = st.ship_from || null;
      var wrap = document.createElement('div'); wrap.id = 'lok-live-ship';
      wrap.style.cssText = 'margin:6px 0 14px 0;padding:4px 0 4px 18px;border:0;border-left:2px solid #E7E1F3;border-radius:0;background:#fff;font-family:"Plus Jakarta Sans",system-ui,sans-serif;color:#45415A;max-width:460px;';
      var chip = function (k, label, sub) { var on = (set ? set.box_preset : '') === k; return '<label class="lsk" style="display:flex;justify-content:space-between;align-items:center;gap:10px;border:' + (on ? '1.5px solid #45415A;background:#F6F4FA' : '1px solid #E7E1F3;background:#fff') + ';border-radius:10px;padding:9px 11px;margin:0 0 6px;cursor:pointer;font-size:14px;"><span>' + label + (sub ? '<br><span style="font-size:12px;line-height:1.45;color:#6E6A85;">' + sub + '</span>' : '') + '</span><input type="radio" name="lok-ls-box" value="' + k + '"' + (on ? ' checked' : '') + ' style="accent-color:#45415A;"></label>'; };
      var inp = function (id, val, w, ph) { return '<input id="' + id + '" type="number" inputmode="decimal" min="0" step="0.1" value="' + (val == null ? '' : val) + '" placeholder="' + (ph || '') + '" style="width:' + w + 'px;box-sizing:border-box;padding:8px 10px;border:1px solid #E7E1F3;border-radius:10px;font-size:14px;font-family:inherit;color:#45415A;background:#fff;">'; };
      var lab = function (t) { return '<div style="font-size:12px;line-height:1.45;font-weight:600;color:#45415A;margin:12px 0 6px;">' + t + '</div>'; };
      var custom = set && set.box_preset === 'custom';
      wrap.innerHTML =
        '<div style="font-size:16px;font-weight:700;color:#45415A;">Shipping prices</div>' +
        '<div style="font-size:12px;color:#6E6A85;margin-top:2px;line-height:1.5;">Buyers type their zip code and see real post office and UPS prices. Lokali buys the label and emails it to you, already paid.</div>' +
        lab('Packed box (measure it packed)') +
        Object.keys(presets).map(function (k) { var b = presets[k]; return chip(lsEsc(k), lsEsc(b.label), Number(b.l) + ' x ' + Number(b.w) + ' x ' + Number(b.h) + ' in'); }).join('') +
        chip('custom', 'My own size', '') +
        '<div id="lok-ls-custom" style="display:' + (custom ? 'flex' : 'none') + ';gap:6px;align-items:center;font-size:14px;line-height:1.45;color:#6E6A85;margin-bottom:6px;">' +
          inp('lok-ls-l', custom ? set.length_in : '', 70, 'L') + 'x' + inp('lok-ls-w', custom ? set.width_in : '', 70, 'W') + 'x' + inp('lok-ls-h', custom ? set.height_in : '', 70, 'H') + 'in</div>' +
        '<div style="display:flex;gap:16px;flex-wrap:wrap;">' +
          '<div>' + lab('Weight packed (pounds)') + inp('lok-ls-lb', set ? Math.round(set.weight_oz / 16 * 10) / 10 : '', 110, '9') + '</div>' +
          '<div>' + lab('Packing fee (optional, $)') + inp('lok-ls-fee', set ? (set.packing_fee_cents / 100) : '', 110, '0') + '</div>' +
        '</div>' +
        lab('A phone the carrier can call') +
        '<input id="lok-ls-phone" type="tel" inputmode="tel" autocomplete="tel" value="' + (st.phone ? lsEsc('(' + String(st.phone).slice(0, 3) + ') ' + String(st.phone).slice(3, 6) + '-' + String(st.phone).slice(6)) : '') + '" placeholder="(281) 555-0100" style="width:200px;box-sizing:border-box;padding:8px 10px;border:1px solid #E7E1F3;border-radius:10px;font-size:14px;font-family:inherit;color:#45415A;background:#fff;">' +
        '<div style="font-size:12px;line-height:1.45;color:#6E6A85;margin-top:4px;">The post office prints it on every label. Shoppers never see it.</div>' +
        // ZIP-only storefronts (F 2026-12-14): the label needs a street to ship
        // from. Asked here once, saved to the profile through /address/resolve.
        (sf && !sf.ready
          ? lab('Where do your packages ship from?') +
            '<input id="lok-ls-street" type="text" autocomplete="' + (sf.zip ? 'address-line1' : 'street-address') + '" maxlength="200" placeholder="' + (sf.zip ? '1234 Main St' : '1234 Main St, Spring, TX 77373') + '" style="width:100%;max-width:340px;box-sizing:border-box;padding:8px 10px;border:1px solid #E7E1F3;border-radius:10px;font-size:14px;font-family:inherit;color:#45415A;background:#fff;">' +
            '<div style="font-size:12px;line-height:1.45;color:#6E6A85;margin-top:4px;">' + (sf.zip ? 'Street only. ' + (sf.city ? lsEsc(sf.city) + ', ' + lsEsc(sf.state || '') + ' ' : '') + lsEsc(sf.zip) + ' comes from your profile. ' : 'Street, city and ZIP. ') + 'It goes on every label as the return address. Shoppers never see it on your page.</div>'
          : '') +
        '<label style="display:flex;gap:8px;align-items:center;font-size:14px;margin-top:12px;cursor:pointer;"><input id="lok-ls-ins" type="checkbox"' + ((set ? set.insure : st.insure_default) ? ' checked' : '') + ' style="accent-color:#45415A;"> Insure it for its price</label>' +
        (st.agreed_at ? '' : '<label style="display:flex;gap:8px;align-items:flex-start;font-size:14px;margin-top:12px;line-height:1.5;cursor:pointer;background:#F6F4FA;border-radius:10px;padding:10px;"><input id="lok-ls-agree" type="checkbox" style="accent-color:#45415A;margin-top:3px;"> <span>I agree: if the carrier measures a bigger box or a heavier weight than I set here, the extra they charge comes out of my sales.</span></label>') +
        '<div style="display:flex;gap:10px;align-items:center;margin-top:12px;flex-wrap:wrap;"><button type="button" id="lok-ls-save" style="font-family:inherit;font-size:14px;font-weight:600;border:1px solid #45415A;background:#fff;color:#45415A;border-radius:12px;min-height:44px;padding:0 18px;cursor:pointer;">Save shipping</button>' +
          (set ? '<button type="button" id="lok-ls-off" style="font-family:inherit;font-size:14px;border:0;background:none;color:#6E6A85;cursor:pointer;">Stop live prices</button>' : '') +
          '<span id="lok-ls-msg" style="font-size:12px;line-height:1.45;color:#6E6A85;"></span></div>' +
        '<div id="lok-ls-ex" style="margin-top:10px;background:#E6EFFB;color:#1D4E9E;border-radius:10px;padding:10px;font-size:12px;line-height:1.5;display:' + ((st.examples || []).length ? '' : 'none') + ';">' +
          (st.examples || []).map(function (e) { return 'A buyer in ' + lsEsc(e.city) + ' would pay about <b>' + lsMoney(Number(e.cents)) + '</b>.'; }).join(' ') + '</div>';
      anchorEl.insertAdjacentElement('afterend', wrap);
      var sync = function () { wrap.style.display = cb.checked ? '' : 'none'; };
      cb.addEventListener('change', sync); sync();
      wrap.querySelectorAll('input[name="lok-ls-box"]').forEach(function (r) {
        r.addEventListener('change', function () {
          wrap.querySelectorAll('.lsk').forEach(function (l) { var on = l.querySelector('input').checked; l.style.border = on ? '1.5px solid #45415A' : '1px solid #E7E1F3'; l.style.background = on ? '#F6F4FA' : '#fff'; });
          wrap.querySelector('#lok-ls-custom').style.display = wrap.querySelector('input[name="lok-ls-box"]:checked').value === 'custom' ? 'flex' : 'none';
        });
      });
      var msg = wrap.querySelector('#lok-ls-msg');
      var save = wrap.querySelector('#lok-ls-save');
      save.addEventListener('click', function () {
        var box = wrap.querySelector('input[name="lok-ls-box"]:checked');
        var ag = wrap.querySelector('#lok-ls-agree');
        if (!box) { msg.style.color = '#B0006A'; msg.textContent = 'Pick a box size.'; return; }
        if (ag && !ag.checked) { msg.style.color = '#B0006A'; msg.textContent = 'Tick the box above to agree first.'; return; }
        var v = function (id) { var e = wrap.querySelector('#' + id); return e ? e.value : ''; };
        var stIn = wrap.querySelector('#lok-ls-street');
        var stVal = stIn ? String(stIn.value || '').trim() : '';
        if (stIn && !/\d/.test(stVal)) { msg.style.color = '#B0006A'; msg.textContent = 'Add the street your packages ship from, with its number.'; return; }
        save.disabled = true; msg.style.color = '#6E6A85'; msg.textContent = 'Saving and checking prices...';
        (stIn ? lsSaveStreet(sf && sf.zip ? stVal + ', ' + sf.zip : stVal) : Promise.resolve({ ok: true })).then(function (a) {
        if (!a.ok) { save.disabled = false; msg.style.color = '#B0006A'; msg.textContent = a.message; return; }
        return lsCall({ action: 'save', products_id: productId, box_preset: box.value, length_in: v('lok-ls-l'), width_in: v('lok-ls-w'), height_in: v('lok-ls-h'),
                 weight_lb: v('lok-ls-lb'), packing_fee: v('lok-ls-fee'), phone: v('lok-ls-phone'), insure: wrap.querySelector('#lok-ls-ins').checked, agree: ag ? ag.checked : undefined })
          .then(function (r) {
            save.disabled = false;
            if (!r || r.error) {
              msg.style.color = '#B0006A';
              msg.textContent = r && r.error === 'phone_required' ? 'Add a phone the carrier can call.' : r && r.error === 'address_required' ? 'Add the street your packages ship from.' : r && r.error === 'bad_phone' ? 'Type a 10-digit phone number.' : r && r.error === 'bad_weight' ? 'Type the packed weight in pounds.' : r && r.error === 'bad_size' ? 'Type all three box sizes in inches.' : r && r.error === 'bad_fee' ? 'The packing fee should be a dollar amount.' : 'That did not save. Try again.';
              return;
            }
            mountLiveShip(productId);
          });
        });
      });
      var off = wrap.querySelector('#lok-ls-off');
      if (off) off.addEventListener('click', function () {
        off.disabled = true;
        lsCall({ action: 'remove', products_id: productId }).then(function () { mountLiveShip(productId); });
      });
    });
  }


  let products     = [];
  let editingId    = null;
  let imageRemoved = false;
  let dragSrc      = null;
  let _maxProducts = null;
  // Free plan shared total (2026-12-19): listings allowed in total, products and
  // services together; null = no shared total (paid plan or a vendor from before
  // the change). _otherLive = the other kind's live count at page load.
  let _maxListings = null;
  let _otherLive = 0;
  const sharedUsed = () => products.filter(x => isProductActive(x)).length + _otherLive;
  const sharedFull = () => _maxListings != null && sharedUsed() >= _maxListings;
  const SHARED_FULL_TEXT = () =>
    `Your plan has room for ${_maxListings} listings in total, products and services together. Hide one or upgrade to add more.`;
  let _maxProductPhotos = null;   // gallery cap (Free=1, Pro=3, Featured=5 — #82)
  let _isProPlan = false;
  let _hasGallery = false;  // cap > 1: the gallery is the photo widget (2026-09-22; was Pro-only)
  let _isFeaturedPlan = false;   // FEAT-PICKS: the star toggle is a Featured-plan perk         // gallery is a Pro/Featured perk
  let _imagePreviewObjectUrl = null;

  let filterStatus   = 'all';
  let saveInProgress = false;
  var loadFailed     = false;   // init load failed — error card is up, not the empty state

  const STACK_CARD_SEL = '.product-card[data-product-id]:not(#product-card-template)';

  const clearStackDataCards = (stack) => {
    if (!stack) return;
    [...stack.querySelectorAll('[data-product-id]:not(#product-card-template)')].forEach((node) => node.remove());
  };

  const resolveSelectElement = (id) => {
    const n = document.getElementById(id);
    if (!n) return null;
    if (n.tagName === 'SELECT') return n;
    return n.querySelector ? n.querySelector('select') : null;
  };

  const resolveFileInput = (id) => {
    const n = document.getElementById(id);
    if (!n) return null;
    if (n.tagName === 'INPUT' && n.type === 'file') return n;
    return n.querySelector ? n.querySelector('input[type="file"]') : null;
  };

  const resolveFieldInput = (id) => {
    const n = document.getElementById(id);
    if (!n) return null;
    if (n.tagName === 'TEXTAREA') return n;
    if (n.tagName === 'INPUT') {
      const t = (n.type || '').toLowerCase();
      if (t === 'checkbox' || t === 'radio' || t === 'file' || t === 'hidden') return null;
      return n;
    }
    if (!n.querySelector) return null;
    const ta = n.querySelector('textarea');
    if (ta) return ta;
    const num = n.querySelector('input[type="number"]');
    if (num) return num;
    const txt = n.querySelector('input[type="text"]');
    if (txt) return txt;
    const inp = n.querySelector('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"])');
    return inp || null;
  };

  const resolveCheckboxInput = (id) => {
    const n = document.getElementById(id);
    if (!n) return null;
    if (n.tagName === 'INPUT' && n.type === 'checkbox') return n;
    return n.querySelector ? n.querySelector('input[type="checkbox"]') : null;
  };

  const numericKeyedObjectToArray = (obj) => {
    if (obj == null || typeof obj !== 'object' || Array.isArray(obj)) return null;
    const keys = Object.keys(obj);
    if (!keys.length) return null;
    if (!keys.every((k) => /^\d+$/.test(k))) return null;
    return keys
      .sort((a, b) => Number(a) - Number(b))
      .map((k) => obj[k])
      .filter((v) => v != null && typeof v === 'object');
  };

  const normalizeProductList = (raw) => {
    if (raw == null) return [];
    if (Array.isArray(raw)) return raw;
    if (Array.isArray(raw.items)) return raw.items;
    if (Array.isArray(raw.records)) return raw.records;
    if (Array.isArray(raw.data)) return raw.data;
    if (Array.isArray(raw.result)) return raw.result;
    if (Array.isArray(raw.results)) return raw.results;
    if (Array.isArray(raw.products)) return raw.products;
    if (Array.isArray(raw.payload)) return raw.payload;
    if (Array.isArray(raw.output)) return raw.output;
    if (Array.isArray(raw.list)) return raw.list;
    if (typeof raw === 'object' && raw) {
      const inner = raw.data;
      if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
        if (Array.isArray(inner.items)) return inner.items;
        if (Array.isArray(inner.products)) return inner.products;
        if (Array.isArray(inner.records)) return inner.records;
        if (Array.isArray(inner.data)) return inner.data;
        const innerNum = numericKeyedObjectToArray(inner);
        if (innerNum && innerNum.length) return innerNum;
      }
      const asNum = numericKeyedObjectToArray(raw);
      if (asNum && asNum.length) return asNum;
    }
    return [];
  };

  const isProductActive = (p) => {
    if (p == null) return true;
    if (p.is_active === false || p.is_active === 0) return false;
    return true;
  };

  const applyThumbPreview = (thumb, url) => {
    if (!thumb || !url) return;
    if (String(thumb.tagName).toUpperCase() === 'IMG') {
      thumb.src = url;
    } else {
      thumb.style.backgroundImage = 'url(' + JSON.stringify(String(url)) + ')';
      thumb.style.backgroundSize = 'cover';
      thumb.style.backgroundPosition = 'center';
    }
    thumb.style.display = 'block';
    _mainImageUrl = url;
    // Free plan: the card preview lives under the locked-gallery note and must
    // follow a newly picked file immediately (the lock branch does not
    // re-render). In add mode the preview may not exist yet — the vendor picks
    // the image AFTER the lock note rendered with no URL — so create it then.
    const pv = document.getElementById('lok-product-cover-preview');
    if (pv) { pv.src = url; }
    else if (!_hasGallery) {
      const gbody = document.getElementById('lok-product-gallery-body');
      if (gbody) { _coverViews = []; renderCoverPreview(gbody, url, true); }
    }
    initFocusDrag(thumb);   // #149: idempotent — wires once
    applyFocusPreview();
  };

  // #149: focal point of the MAIN image (percentages, null = centered).
  // The vendor drags the 100px preview to say which part of the photo must
  // stay in view; renderers turn it into `object-position: X% Y%` on every
  // cropped surface. Saved as image_focus_x/y — ⚠️ the columns come from
  // patch_image_focus.sql, and every save names them, so the SQL must be live
  // before this file's pin moves (#101 ship order).
  let _imgFocus = null;
  let _mainImageUrl = null;   // #149: current main-image URL, for the card preview
  let _skipLegacySeed = false; // set while a delete re-renders the gallery
  const lcFocusPos = (r) => (r && r.image_focus_x != null && r.image_focus_y != null) ? (r.image_focus_x + '% ' + r.image_focus_y + '%') : '';
  const applyFocusPreview = () => {
    paintCoverViews();               // gallery thumb + card preview stay in sync
    // 2026-10-09: the 'What shoppers see' card paints its cover as a background; move it too.
    const pv = document.querySelector('#lok-lc-preview .lok-gc-cover');
    if (pv) pv.style.backgroundPosition = _imgFocus ? (_imgFocus.x + '% ' + _imgFocus.y + '%') : 'center';
    const thumb = el.imgThumb();
    if (!thumb) return;
    const pos = _imgFocus ? (_imgFocus.x + '% ' + _imgFocus.y + '%') : 'center';
    if (String(thumb.tagName).toUpperCase() === 'IMG') thumb.style.objectPosition = pos;
    else thumb.style.backgroundPosition = pos;
    const hint = document.getElementById('lok-product-focus-hint');
    if (hint) hint.style.display = (thumb.style.display !== 'none') ? 'block' : 'none';
  };
  const initFocusDrag = (thumb) => {
    if (!thumb || thumb.dataset.lokFocusWired) return;
    thumb.dataset.lokFocusWired = '1';
    thumb.style.touchAction = 'none';   // phones: drag must not scroll the page
    thumb.style.cursor = 'grab';
    if (!document.getElementById('lok-product-focus-hint')) {
      const hint = document.createElement('div');
      hint.id = 'lok-product-focus-hint';
      // white-space:normal — .container-11 sets nowrap page-wide (see gallery hosts)
      hint.style.cssText = 'font-size:12px;color:#6E6A85;margin-top:6px;line-height:1.5;white-space:normal;max-width:220px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;';
      hint.textContent = 'Drag the photo to choose which part stays in view on your cards.';
      (thumb.closest('div') || thumb).insertAdjacentElement('afterend', hint);
    }
    let dragging = false;
    const setFromEvent = (e) => {
      const r = thumb.getBoundingClientRect();
      if (!r.width || !r.height) return;
      _imgFocus = {
        x: Math.max(0, Math.min(100, Math.round(((e.clientX - r.left) / r.width) * 100))),
        y: Math.max(0, Math.min(100, Math.round(((e.clientY - r.top) / r.height) * 100)))
      };
      applyFocusPreview();
    };
    thumb.addEventListener('pointerdown', (e) => {
      if (thumb.style.display === 'none') return;
      dragging = true;
      try { thumb.setPointerCapture(e.pointerId); } catch (err) {}
      setFromEvent(e);
      e.preventDefault();
    });
    thumb.addEventListener('pointermove', (e) => { if (dragging) setFromEvent(e); });
    thumb.addEventListener('pointerup',   () => { dragging = false; });
    thumb.addEventListener('pointercancel', () => { dragging = false; });
  };

  // #149 cover-thumb drag (Pro/Featured path). persistNow=true on the SAVED
  // gallery (edit mode: write immediately on release, like the cover autosave,
  // so a vendor who drags and walks away still gets the fix); false on the
  // PENDING gallery (no row yet — Save carries _imgFocus in its payload).
  // Every element currently displaying the cover crop (the gallery thumb and
  // the WYSIWYG card preview). A drag on any of them repaints all of them.
  // Rebuilt on every gallery render — the old nodes are gone with innerHTML.
  let _coverViews = [];
  const paintCoverViews = () => {
    const pos = _imgFocus ? (_imgFocus.x + '% ' + _imgFocus.y + '%') : 'center';
    _coverViews.forEach((el2) => { el2.style.objectPosition = pos; });
  };
  const wireCoverFocusDrag = (imEl, persistNow) => {
    if (!imEl || imEl.dataset.lokFocusWired) return;
    imEl.dataset.lokFocusWired = '1';
    _coverViews.push(imEl);
    imEl.style.touchAction = 'none';
    imEl.style.cursor = 'grab';
    imEl.title = 'Drag to choose which part of the photo stays in view';
    if (_imgFocus) imEl.style.objectPosition = _imgFocus.x + '% ' + _imgFocus.y + '%';
    let dragging = false;
    const setFrom = (e) => {
      const r = imEl.getBoundingClientRect();
      if (!r.width || !r.height) return;
      _imgFocus = {
        x: Math.max(0, Math.min(100, Math.round(((e.clientX - r.left) / r.width) * 100))),
        y: Math.max(0, Math.min(100, Math.round(((e.clientY - r.top) / r.height) * 100)))
      };
      applyFocusPreview();             // one painter: thumb, hint, and all cover views
    };
    imEl.addEventListener('pointerdown', (e) => {
      dragging = true;
      try { imEl.setPointerCapture(e.pointerId); } catch (err) {}
      setFrom(e); e.preventDefault();
    });
    imEl.addEventListener('pointermove', (e) => { if (dragging) setFrom(e); });
    const done = async () => {
      if (!dragging) return;
      dragging = false;
      if (!persistNow || !editingId || !_imgFocus) return;
      // One write per drag, on release — the cover-autosave shape: full
      // payload minus the fields only an explicit Save may commit.
      const row = products.find(x => x.id === editingId);
      const payload = buildPayload(row ? row.image_url : null);
      if (validate(payload)) return;   // silent: focus is cosmetic, never nag here
      delete payload.subcategory;
      delete payload.lead_time;
      try { await window.LokaliAPI.products.update(editingId, payload); } catch (e) {}
    };
    imEl.addEventListener('pointerup', done);
    imEl.addEventListener('pointercancel', () => { dragging = false; });
  };

  // #149 WYSIWYG: "it is not intuitive that we can drag... we also have no
  // idea on how it will be seen" (Francesca, live feedback 2026-08-19). A
  // card-shaped frame under the gallery shows EXACTLY what the crop keeps —
  // same aspect as the storefront card imgs (~230x150) — and is itself the
  // drag surface, so the affordance is stated in words AND demonstrated.
  const renderCoverPreview = (body, coverUrl, persistNow) => {
    if (!coverUrl) return;
    const wrap = document.createElement('div');
    wrap.style.cssText = 'margin-top:14px;white-space:normal;';
    wrap.setAttribute('data-lk-ai-skip', '');
    const lab = document.createElement('div');
    lab.style.cssText = 'font-size:12px;line-height:1.45;font-weight:600;color:#45415A;margin-bottom:6px;';
    lab.textContent = 'How your cover photo will appear on your card. Drag it to adjust';
    const frame = document.createElement('div');
    frame.style.cssText = 'width:230px;max-width:100%;height:150px;border-radius:12px;overflow:hidden;border:1px solid #E7E1F3;background:#F7F6FC;box-shadow:0 2px 8px rgba(26,24,41,.08);';
    const im = document.createElement('img');
    im.id = 'lok-product-cover-preview';
    im.src = coverUrl; im.alt = 'Card crop preview';
    im.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
    frame.appendChild(im);
    wrap.appendChild(lab); wrap.appendChild(frame);
    body.appendChild(wrap);
    wireCoverFocusDrag(im, persistNow);
  };

  const clearThumbPreview = (thumb) => {
    if (!thumb) return;
    if (String(thumb.tagName).toUpperCase() === 'IMG') {
      thumb.removeAttribute('src');
    } else {
      thumb.style.backgroundImage = '';
      thumb.style.backgroundSize = '';
      thumb.style.backgroundPosition = '';
    }
    thumb.style.display = 'none';
  };

  const el = {
    listView:       () => document.getElementById('products-list-view'),
    stack:          () => document.getElementById('products-stack'),
    cardTemplate:   () => {
      const node = document.getElementById('product-card-template');
      if (!node) return null;
      if (node.classList.contains('product-card')) return node;
      const inner = node.querySelector('.product-card') || node.querySelector('[data-field]')?.closest('.product-card');
      return inner || node;
    },
    emptyState:         () => document.getElementById('products-empty-state'),
    emptyStateFiltered: () => document.getElementById('products-empty-filtered'),
    activeCount:    () => document.getElementById('products-active-count'),
    upgradeLink:    () => document.getElementById('products-upgrade-link'),
    addBtn:         () => document.getElementById('products-add-btn'),

    pillAll:        () => document.getElementById('filter-pill-all'),
    pillActive:     () => document.getElementById('filter-pill-active'),
    pillInactive:   () => document.getElementById('filter-pill-inactive'),
    catFilter:      () => resolveSelectElement('filter-category'),
    sortSelect:     () => resolveSelectElement('products-sort'),

    formView:       () => document.getElementById('products-form-view'),
    formTitle:      () => document.getElementById('products-form-title'),
    formError:      () => document.getElementById('products-form-error'),
    backBtn:        () => document.getElementById('products-back-btn'),
    saveBtn:        () => document.getElementById('products-save-btn'),
    cancelBtn:      () => document.getElementById('products-cancel-btn'),
    deleteBtn:      () => document.getElementById('products-delete-btn'),

    fieldName:        () => resolveFieldInput('product-name'),
    fieldDescription: () => resolveFieldInput('product-description'),
    fieldCategory:    () => resolveSelectElement('product-category'),
    fieldPrice:       () => resolveFieldInput('product-price'),
    fieldPriceNote:   () => resolveFieldInput('product-price-note'),
    fieldQuoteBased:  () => resolveCheckboxInput('product-quote-based'),
    fieldStock:       () => resolveFieldInput('product-stock'),
    fieldTurnaround:  () => resolveFieldInput('product-turnaround'),
    fieldCustom:      () => resolveCheckboxInput('product-custom'),
    fieldShipping:    () => resolveCheckboxInput('product-shipping'),
    fieldPickupOnly:  () => resolveCheckboxInput('product-pickup-only'),
    fieldDelivery:    () => resolveCheckboxInput('product-delivery'), // injected by ensureDeliveryRow
    fieldIsActive:    () => resolveCheckboxInput('product-is-active'),

    wrapPrice:      () => document.getElementById('price-wrap-product-fixed'),

    imgInput:       () => resolveFileInput('product-img-input'),
    // The styled square on this page is the "thumbnail preview" element (a leftover copy
    // from the services form); #product-img-thumb is an unsized wrapper, so painting it
    // shows nothing. Prefer the element that actually has dimensions.
    imgThumb:       () => document.querySelector('#products-form-view .thumbnail-preview')
                       || document.getElementById('product-img-thumb'),
    imgPlaceholder: () => document.getElementById('product-img-placeholder'),
    imgRemoveBtn:   () => document.getElementById('product-img-remove'),
  };

  // products.price is DOLLARS. The column is numeric and every public surface
  // (storefront cards, the item page, the Worker's crawler HTML, the #173
  // importer, Fill from link) prints the raw value as dollars. This dashboard
  // was the only place that treated it as cents (x100 on save, /100 on
  // display): every imported price showed as $0, the form refused to save the
  // draft, and a retyped $29.97 would have gone to the storefront as $2997.
  // Fixed 2026-09-13: dollars end to end, no conversion anywhere.
  const formatPrice = (p) => {
    if (p.is_quote_based) return 'Quote';
    const n = p.price != null ? Number(p.price) : null;
    if (n == null || isNaN(n)) return '';
    return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  };

  const getCategoryName = (_categoryId) => '';

  const applyFormErrorTypography = (node) => {
    if (!node) return;
    node.style.setProperty('font-family', '"Plus Jakarta Sans", "Plus Jakarta Sans Variable", system-ui, sans-serif', 'important');
    node.style.setProperty('font-size', '14px', 'important');
    node.style.setProperty('line-height', '1.45', 'important');
    node.style.setProperty('font-weight', '500', 'important');
    node.style.setProperty('color', '#B0006A', 'important');
    node.style.setProperty('letter-spacing', 'normal', 'important');
    node.style.setProperty('text-transform', 'none', 'important');
    node.style.marginLeft = '1.25rem';
    node.style.marginRight = '1.25rem';
  };

  const showError = (msg) => {
    const e = el.formError();
    if (!e) return;
    applyFormErrorTypography(e);
    e.textContent = msg;
    e.style.display = 'block';
    // Zoom Drain, 2026-11-06: on a phone the vendor tapped Save, validation
    // failed, and the one-line message sat off-screen — he left believing the
    // listing had saved. Make it a box, announce it, and bring it into view.
    e.setAttribute('role', 'alert');
    e.style.padding = '10px 14px';
    e.style.borderRadius = '10px';
    e.style.background = '#FDE6F2';
    e.style.border = '1px solid #F5B8C4';
    e.style.color = '#B0006A';
    e.style.fontWeight = '600';
    try { e.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (_) { e.scrollIntoView(); }
  };

  const clearError = () => {
    const e = el.formError();
    if (!e) return;
    e.textContent = '';
    e.style.display = 'none';
  };

  // Form <-> column, both in dollars (see formatPrice). Typed input is rounded
  // to the cent; the field shows whole dollars without a trailing ".00".
  const priceFromInput = (val) => {
    const n = parseFloat(String(val ?? '').replace(/[$,\s]/g, ''));
    if (isNaN(n) || n < 0) return 0;
    return Math.round(n * 100) / 100;
  };
  const priceToInput = (price) => {
    if (price == null || price === '') return '';
    const n = Number(price);
    if (isNaN(n)) return '';
    return Number.isInteger(n) ? String(n) : n.toFixed(2);
  };

  const updatePriceVisibility = () => {
    const quote = el.fieldQuoteBased()?.checked;
    const wrap = el.wrapPrice();
    if (!wrap) return;
    if (quote) wrap.style.display = 'none';
    else wrap.style.removeProperty('display');
    paintFeeHint();
  };

  // WHO COVERS THE FEES (F 2026-12-12 "Yes, rebuild it"; Payments page choice,
  // server lib/fee-payer.ts, database patch_price_includes_fees.sql). When a
  // storefront has its customers cover the card fee or every fee, the vendor
  // still types the price they want to keep. The price shoppers see is that
  // amount raised to include the fees; it is SAVED as the listing's price, with
  // what was typed in keep_price. Nothing is added at checkout.
  // The sum is the same one as lokali_price_with_fees() in the database: whole
  // cents, each fee rounded the way it is charged.
  //   card fee    round(2.9% of P) + 30c      (both customer settings)
  //   Lokali fee  round(plan % of P)          ('shopper' only)
  let _feeMode = { payer: 'vendor', pct: null };
  let _feeSkip = false;   // the listing in the form follows Shopify: its price is left alone
  const feeOn = () => !_feeSkip && (_feeMode.payer === 'shopper_card' || (_feeMode.payer === 'shopper' && _feeMode.pct != null));
  const feeBp = () => (_feeMode.payer === 'shopper' ? Math.round(Number(_feeMode.pct) * 100) : 0);
  const feeRound = (n, d) => Math.floor((2 * n + d) / (2 * d));
  const feeKept = (p, bp) => p - feeRound(p * 29, 1000) - 30 - feeRound(p * bp, 10000);
  const priceWithFeesCents = (keepCents, bp) => {
    if (!(keepCents > 0)) return keepCents;
    let p = Math.max(keepCents, Math.floor((keepCents + 30) / (1 - 0.029 - bp / 10000)) - 2);
    while (feeKept(p, bp) < keepCents) p++;
    return p;
  };
  // dollars typed -> dollars shoppers see
  const shownFromTyped = (typed) => (feeOn() && typed > 0 ? priceWithFeesCents(Math.round(typed * 100), feeBp()) / 100 : typed);
  function paintFeeHint() {
    const input = el.fieldPrice && el.fieldPrice();
    let hint = document.getElementById('lok-fee-hint');
    const typed = input ? priceFromInput(input.value) : 0;
    if (!input || !feeOn() || el.fieldQuoteBased()?.checked) { if (hint) hint.style.display = 'none'; return; }
    if (!hint) {
      hint = document.createElement('div');
      hint.id = 'lok-fee-hint';
      hint.setAttribute('aria-live', 'polite');
      hint.style.cssText = 'font-family:"Plus Jakarta Sans",system-ui,sans-serif;font-size:13px;line-height:1.5;color:#45415A;background:#F6F2FF;border-radius:10px;padding:8px 12px;margin-top:6px;';
      input.insertAdjacentElement('afterend', hint);
      input.addEventListener('input', paintFeeHint);
    }
    hint.style.display = '';
    const what = _feeMode.payer === 'shopper' ? 'the fees' : 'the card fee';
    hint.textContent = typed > 0
      ? 'Shoppers see $' + shownFromTyped(typed).toFixed(2) + '. That includes ' + what + ', so you keep $' + typed.toFixed(2) + '.'
      : 'Type the price you want to keep. Shoppers see it with ' + what + ' included.';
  }
  (function loadFeeMode() {
    const base = ((window.LOKALI_BILLING_BASE ? String(window.LOKALI_BILLING_BASE) : 'https://lokali-api.vercel.app/api/lokali')).replace(/\/$/, '');
    const tp = (window.LokaliAuth && typeof window.LokaliAuth.token === 'function') ? Promise.resolve().then(() => window.LokaliAuth.token()).catch(() => null) : Promise.resolve(null);
    tp.then((jwt) => {
      if (!jwt) return null;
      return fetch(base + '/checkout/connect', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwt }, body: JSON.stringify({ action: 'status' }) })
        .then((r) => (r.ok ? r.json() : null));
    }).then((d) => {
      if (!d || d.fee_payer_ready !== true) return;
      if (d.fee_payer !== 'shopper_card' && d.fee_payer !== 'shopper') return;
      const pct = d.fee && d.fee.percent != null ? Number(d.fee.percent) : null;
      _feeMode = { payer: d.fee_payer, pct: isFinite(pct) ? pct : null };
      // a listing already open in the form was filled before the answer came: show what was typed
      try {
        const input = el.fieldPrice && el.fieldPrice();
        if (input && _feeFormKeep != null && feeOn()) input.value = priceToInput(_feeFormKeep);
        paintFeeHint(); if (typeof lcRefreshPreview === 'function') lcRefreshPreview();
      } catch (_) {}
    }).catch(() => {});
  })();
  let _feeFormKeep = null;   // keep_price of the listing in the form, if it has one
  // SEC-166 (a), 2026-12-14 (F: "Hide it"): what the vendor typed no longer sits on
  // the public products row (products.keep_price is always blank now; the database
  // moves anything written there into product_keep_prices, which only the
  // storefront's owner can read; patch_product_keep_private.sql). Read the owner's
  // kept amounts and put them back on each listing so the form shows what was typed.
  // If the table is not there yet, or the read fails, the listings keep whatever
  // their own row said (the old place), exactly as before.
  const attachKeepPrices = async (list) => {
    try {
      const c = window.LokaliSupabase;
      if (!c || typeof c.from !== 'function' || !Array.isArray(list) || !list.length) return;
      const ids = list.map((p) => p && p.id).filter((id) => Number.isFinite(Number(id)));
      if (!ids.length) return;
      const { data, error } = await c.from('product_keep_prices').select('products_id,keep_price').in('products_id', ids);
      if (error || !Array.isArray(data)) return;
      const kept = new Map(data.map((r) => [Number(r.products_id), r.keep_price]));
      list.forEach((p) => { if (p && p.keep_price == null && kept.has(Number(p.id))) p.keep_price = kept.get(Number(p.id)); });
    } catch (_) { /* keep the rows as they came */ }
  };

  const applyPillStyle = (pill, selected) => {
    if (!pill) return;
    // Segmented control (LokaliListingUI): classes only, no inline colors.
    pill.classList.toggle('filter-pill-selected', !!selected);
    pill.classList.toggle('lok-seg-on', !!selected);
  };

  const setStatusFilter = (val) => {
    filterStatus = val;
    const pills = [el.pillAll(), el.pillActive(), el.pillInactive()];
    pills.forEach(p => applyPillStyle(p, false));
    const targets = { all: el.pillAll(), active: el.pillActive(), inactive: el.pillInactive() };
    applyPillStyle(targets[val], true);
    applyFiltersAndSort();
  };

  const normalizeSortValue = (raw) => {
    if (!raw) return 'custom';
    const v = String(raw).trim().toLowerCase().replace(/[\s_-]+/g, '_');
    if (v === 'custom' || v === 'custom_order') return 'custom';
    if (v === 'newest' || v === 'newest_first') return 'newest';
    if (v === 'alpha' || v === 'a_to_z' || v === 'alphabetical') return 'alpha';
    if (v === 'price_asc' || v === 'price_low_to_high') return 'price_asc';
    if (v === 'price_desc' || v === 'price_high_to_low') return 'price_desc';
    return raw;
  };

  const applyFiltersAndSort = () => {
    const sortVal = normalizeSortValue(el.sortSelect()?.value);
    let visible = [...document.querySelectorAll(`#products-stack ${STACK_CARD_SEL}`)];

    visible.forEach(card => {
      const isActive = card.dataset.active === 'true';
      let show = true;
      if (filterStatus === 'active'   && !isActive) show = false;
      if (filterStatus === 'inactive' && isActive)  show = false;
      card.classList.toggle('product-card--hidden', !show);
    });

    const stack = el.stack();
    if (stack) {
      const all = [...stack.querySelectorAll(STACK_CARD_SEL)];
      if (sortVal === 'custom') {
        // #94: a view sort physically reorders the DOM — returning to Custom
        // must restore the curated sort_order arrangement, or the next drag
        // would persist the view order as the public order.
        var pos = {};
        products.forEach(function (p, i) { pos[String(p.id)] = i; });
        all.sort(function (a, b) {
          var pa = pos[a.dataset.productId], pb = pos[b.dataset.productId];
          return (pa == null ? 9999 : pa) - (pb == null ? 9999 : pb);
        });
      } else {
        all.sort((a, b) => {
          if (sortVal === 'newest')     return parseInt(b.dataset.created) - parseInt(a.dataset.created);
          if (sortVal === 'alpha') {
            const nameA = (a.querySelector('[data-field="product-name"]') || a.querySelector('.product-name'))?.textContent || '';
            const nameB = (b.querySelector('[data-field="product-name"]') || b.querySelector('.product-name'))?.textContent || '';
            return nameA.localeCompare(nameB) || 0;
          }
          if (sortVal === 'price_asc')  return parseFloat(a.dataset.price) - parseFloat(b.dataset.price);
          if (sortVal === 'price_desc') return parseFloat(b.dataset.price) - parseFloat(a.dataset.price);
          return 0;
        });
      }
      all.forEach(c => stack.appendChild(c));
    }

    updateEmptyState();
    fixLastCard();
  };

  const setListEmpty = (empty) => {
    if (!document.getElementById('lok-list-empty-css')) {
      const st = document.createElement('style'); st.id = 'lok-list-empty-css';
      st.textContent = 'body.lok-list-empty #products-add-btn,body.lok-list-empty #lok-import-btn,body.lok-list-empty #lok-import-help{display:none!important;}';
      document.head.appendChild(st);
    }
    document.body.classList.toggle('lok-list-empty', !!empty);
    // The card's import pair only works where the header import exists (Featured).
    const box = el.emptyState();
    if (box) box.querySelectorAll('[data-lui-import],[data-lui-import-help]').forEach((n) => { n.style.display = _isFeaturedPlan ? '' : 'none'; });
  };

  const updateEmptyState = () => {
    if (loadFailed) return; // load-error card is up — don't paint the empty state over it
    const stack = el.stack();
    const emptyNew = el.emptyState();
    if (emptyNew && window.LokaliListingUI) window.LokaliListingUI.emptyState(emptyNew, { kind: 'product', onAdd: () => el.addBtn()?.click(), onImport: () => document.getElementById('lok-import-btn')?.click() });
    const emptyFiltered = el.emptyStateFiltered();
    if (!stack) return;

    const visibleCount = stack.querySelectorAll(`${STACK_CARD_SEL}:not(.product-card--hidden)`).length;
    const noProductsEver = products.length === 0;
    // 2026-12-07 (F: 'Yes, build both'): while there is nothing on the page, the
    // header's Add / Import / "How importing works" buttons hide and the
    // empty card is the one place to start; they come back with the first product.
    setListEmpty(noProductsEver);

    if (visibleCount > 0) {
      if (emptyNew) emptyNew.style.display = 'none';
      if (emptyFiltered) emptyFiltered.style.display = 'none';
      return;
    }

    if (emptyFiltered) {
      if (noProductsEver) {
        if (emptyNew) emptyNew.style.display = 'block';
        emptyFiltered.style.display = 'none';
      } else {
        if (emptyNew) emptyNew.style.display = 'none';
        emptyFiltered.style.display = 'block';
      }
    } else if (emptyNew) {

      emptyNew.style.display = 'block';
    }
  };

  const fixLastCard = () => {
    const stack = el.stack();
    if (!stack) return;
    const all     = stack.querySelectorAll(STACK_CARD_SEL);
    const visible = stack.querySelectorAll(`${STACK_CARD_SEL}:not(.product-card--hidden)`);
    all.forEach(c => c.style.marginBottom = '-10px');
    if (visible.length) visible[visible.length - 1].style.marginBottom = '0';
  };

  const sortKeyPrice = (p) => {
    if (p.is_quote_based) return 0;
    return p.price != null ? Number(p.price) : 0;
  };

  const renderList = () => {
    const stack    = el.stack();
    const template = el.cardTemplate();
    if (!stack || !template) return;

    clearStackDataCards(stack);

    const activeCount = products.filter(p => isProductActive(p)).length;
    const totalCount  = products.length;

    const countEl = el.activeCount();
    if (countEl) {
      if (_maxListings != null) {
        const left = Math.max(0, _maxListings - sharedUsed());
        countEl.textContent =
          `${sharedUsed()} of ${_maxListings} listings live, products and services together · ${left} left`;
      } else if (_maxProducts != null && _maxProducts >= 100000) {
        // Pro/Featured store an "unlimited" cap as a large sentinel (e.g. 99999999).
        // Don't render the raw number — show that the plan is uncapped.
        countEl.textContent =
          `${activeCount} live on your storefront · unlimited on your plan`;
      } else if (_maxProducts != null) {
        const remaining = Math.max(0, _maxProducts - totalCount);
        countEl.textContent =
          `${totalCount} of ${_maxProducts} products · ${remaining} slot${remaining === 1 ? '' : 's'} left`;
      } else {
        countEl.textContent =
          `${activeCount} of ${totalCount} live on your storefront`;
      }
    }

    const upgradeEl = el.upgradeLink();
    if (upgradeEl && _maxProducts != null) {
      upgradeEl.style.display = (totalCount >= _maxProducts || sharedFull()) ? 'flex' : 'none';
    }
    if (upgradeEl) upgradeEl.href = '/pricing';

    const catTool = el.catFilter();
    if (catTool) {
      catTool.style.display = 'none';
      catTool.setAttribute('aria-hidden', 'true');
    }

    // #94 — surface the reorder → public-page link (see services-final.js twin).
    let orderHint = document.getElementById('products-order-hint');
    if (totalCount > 1) {
      if (!orderHint && stack.parentNode) {
        orderHint = document.createElement('div');
        orderHint.id = 'products-order-hint';
        orderHint.style.cssText =
          'font-family:"Plus Jakarta Sans",sans-serif;font-size:14px;line-height:1.45;color:#6E6A85;' +
          'margin:2px 0 10px;line-height:1.5;';
        orderHint.textContent =
          'New products start at the top. Drag a card to move it.';
        stack.parentNode.insertBefore(orderHint, stack);
      }
      if (orderHint) orderHint.style.display = '';
    } else if (orderHint) {
      orderHint.style.display = 'none';
    }

    products.forEach((product, index) => {
      const card = template.cloneNode(true);
      card.removeAttribute('id');
      card.classList.add('product-card');
      card.style.removeProperty('display');
      card.style.marginBottom = '-10px';
      card.setAttribute('data-product-id', product.id);
      card.setAttribute('data-active',     isProductActive(product) ? 'true' : 'false');
      card.setAttribute('data-category',   getCategoryName(product.category_id));
      card.setAttribute('data-price',      String(sortKeyPrice(product)));
      // 'Newest' sorts by real creation time — a render index inverted it
      // under #94's new-items-on-top order.
      var createdTs = typeof product.created_at === 'number'
        ? product.created_at
        : (Date.parse(product.created_at || '') || 0);
      card.setAttribute('data-created',    createdTs);
      card.setAttribute('draggable',       'true');

      const find = (field, ...fallbackClasses) => {
        let node = card.querySelector(`[data-field="${field}"]`);
        if (node) return node;
        for (const cls of fallbackClasses) {
          node = card.querySelector(`.${cls}`);
          if (node) return node;
        }
        return null;
      };

      const set = (field, val, ...fallbackClasses) => {
        const node = find(field, ...fallbackClasses);
        if (node) node.textContent = val || '';
      };

      set('product-name',        product.product_name || product.name || '',              'product-name');
      set('product-category',    getCategoryName(product.category_id), 'product-category');
      set('product-description', product.product_description || product.description || '', 'product-description');
      set('product-price',       formatPrice(product),              'product-price');
      set('product-price-note',  product.price_note || '',          'product-price-note');

      const stock = product.stock_quantity;
      set('product-stock', stock != null ? String(stock) : '\u2014', 'product-stock');
      mountStockTap(card, product); // Selling 2026-12: Sold 1 / Made 1 more

      const pill = find('product-status', 'status-pill', 'product-status');
      if (pill) {
        pill.textContent = isProductActive(product) ? 'Active' : 'Inactive';
        pill.classList.toggle('pill-active',   isProductActive(product));
        pill.classList.toggle('pill-inactive', !isProductActive(product));
      }

      const shipBadge = find('product-shipping', 'shipping-badge', 'product-shipping');
      if (shipBadge) shipBadge.style.display = product.shipping_offered ? 'inline-flex' : 'none';

      // Delivery badge (F 2026-09-01): the Webflow card template ships only a
      // shipping badge — clone it per-card so "Delivery" reads at a glance too.
      // Guarded by data-field so reconciled/reused card DOM never doubles it.
      if (shipBadge && !card.querySelector('[data-field="product-delivery-badge"]')) {
        const dB = shipBadge.cloneNode(true);
        dB.setAttribute('data-field', 'product-delivery-badge');
        dB.removeAttribute('id');
        (dB.querySelector('div,span') || dB).textContent = 'Delivery';
        shipBadge.insertAdjacentElement('afterend', dB);
      }
      const delBadge = card.querySelector('[data-field="product-delivery-badge"]');
      if (delBadge) delBadge.style.display = product.delivery_offered ? 'inline-flex' : 'none';

      // FEAT-PICKS — the star: a Featured-plan vendor hand-picks up to 6
      // products to LEAD the public page (picks sort before the drag order, so
      // they fill the above-the-fold slots). Non-Featured vendors see the star
      // dimmed — it is the perk's sales surface, not dead UI. The DB trigger is
      // the real gate (plan + cap); this UI just mirrors it politely.
      (function () {
        const actions = card.querySelector('.card-actions');
        if (!actions) return;
        const item = product;
        const starBtn = document.createElement('button');
        starBtn.type = 'button';
        starBtn.className = 'icon-btn lok-pick-star';
        starBtn.setAttribute('data-action', 'feature');
        const paint = (on) => {
          starBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="' +
            (on ? '#45415A' : 'none') + '" stroke="' + (on ? '#45415A' : 'currentColor') +
            '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
          starBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
          starBtn.setAttribute('aria-label', on ? 'Un-feature this product' : 'Feature this product');
          starBtn.title = _isFeaturedPlan
            ? (on ? 'Featured pick: shows first on your public page. Click to un-feature.'
                  : 'Feature this product. Up to 6 lead your public page.')
            : 'Featured picks are a Featured-plan perk. Upgrade to hand-pick what leads your page.';
        };
        paint(item.is_featured_pick === true);
        if (!_isFeaturedPlan && item.is_featured_pick !== true) {
          starBtn.style.opacity = '0.35';
        }
        starBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          if (!_isFeaturedPlan && item.is_featured_pick !== true) {
            alert('Featured picks are a Featured-plan perk. Upgrade to hand-pick what leads your public page.');
            return;
          }
          const next = item.is_featured_pick !== true;
          starBtn.disabled = true;
          const res = await window.LokaliAPI.products.update(item.id, { is_featured_pick: next });
          starBtn.disabled = false;
          if (res && res.error) {
            alert(String(res.error).replace(/^LOKALI_LIMIT_REACHED:\s*/, ''));
            return;
          }
          item.is_featured_pick = next;
          paint(next);
          // Grandfathered un-star on a non-Featured plan: re-dim immediately
          // (re-starring is gated), don't wait for the next full render.
          starBtn.style.opacity = (!_isFeaturedPlan && !next) ? '0.35' : '';
        });
        actions.insertBefore(starBtn, actions.firstChild);
      })();

      const editBtn = card.querySelector('[data-action="edit"]') || card.querySelector('.icon-btn-edit');
      if (editBtn) editBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        openForm(product.id);
      });
      // Duplicate (2026-09-17, F): opens the Add form prefilled from this product.
      // Photos and the buy link are NOT copied and Live starts off, so nothing
      // half-made goes public. Saving creates a new row through the normal path.
      if (editBtn && !card.querySelector('[data-action="duplicate"]')) {
        const dupBtn = document.createElement('button');
        dupBtn.type = 'button';
        dupBtn.className = 'icon-btn';
        dupBtn.setAttribute('data-action', 'duplicate');
        dupBtn.title = 'Duplicate this product';
        dupBtn.setAttribute('aria-label', 'Duplicate this product');
        dupBtn.innerHTML = '<svg viewBox="0 0 512 512" width="13" height="13" fill="currentColor" aria-hidden="true" style="flex-shrink:0"><path d="M288 448H64V224h64V160H64c-35.3 0-64 28.7-64 64V448c0 35.3 28.7 64 64 64H288c35.3 0 64-28.7 64-64V416H288v32zm-64-96H448c35.3 0 64-28.7 64-64V64c0-35.3-28.7-64-64-64H224c-35.3 0-64 28.7-64 64V288c0 35.3 28.7 64 64 64z"/></svg><span>Copy</span>';
        dupBtn.addEventListener('click', (e) => { e.stopPropagation(); duplicateFrom(product); });
        editBtn.insertAdjacentElement('afterend', dupBtn);
      }

      const deleteBtn = card.querySelector('[data-action="delete"]') || card.querySelector('.icon-btn--delete');
      if (deleteBtn) deleteBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleDeactivate(product.id);
      });

      card.addEventListener('click', () => openForm(product.id));

      card.querySelector('.drag-handle')?.addEventListener('click', (e) => {
        e.stopPropagation();
      });

      card.addEventListener('dragstart', onDragStart);
      card.addEventListener('dragend',   onDragEnd);
      card.addEventListener('dragover',  onDragOver);
      card.addEventListener('drop',      onDrop);

      if (window.LokaliListingUI) window.LokaliListingUI.card(card, {
        kind: 'product', imgUrl: product.image_url || '', focus: lcFocusPos(product), hasPrice: !!formatPrice(product),
        spec: lcSpecLabel(product.subcategory), lead: product.lead_time || '',
        ways: [product.shipping_offered ? 'Ships' : '', product.delivery_offered ? 'Delivery' : '', product.pickup_only ? 'Pickup' : '', product.buy_url ? 'Buy link' : ''],
        live: isProductActive(product), pick: product.is_featured_pick === true
      });
      v6CardExtras(card); // v6 look: stock buttons under the text + phone "more" menu
      stack.appendChild(card);
    });
    if (window.LokaliListingUI) {
      const LUI = window.LokaliListingUI;
      const liveN = products.filter(isProductActive).length;
      LUI.afterRender(stack, { picks: products.filter((x) => x.is_featured_pick === true).length, cap: 6, featured: _isFeaturedPlan, customOrder: (el.sortSelect()?.value || 'custom') === 'custom' });
      LUI.segmented({ all: el.pillAll(), live: el.pillActive(), hidden: el.pillInactive() }, { all: products.length, live: liveN, hidden: products.length - liveN });
      LUI.header(document.querySelector('#products-list-view .text-block-33'), el.activeCount(), document.getElementById('products-order-hint'));
      lcPaintViews();
    }

    reorderFooterAfterStack(stack);

    applyFiltersAndSort();
  };

  const reorderFooterAfterStack = (stack) => {
    const parent = stack.parentElement;
    if (!parent) return;

    const findSibling = (node) => {
      if (!node) return null;
      let el = node;
      while (el.parentElement && el.parentElement !== parent) el = el.parentElement;
      return (el.parentElement === parent && el !== stack) ? el : null;
    };

    const seen = new Set();
    const footerSiblings = [];
    [el.activeCount(), el.upgradeLink()].forEach(node => {
      const sib = findSibling(node);
      if (sib && !seen.has(sib)) { seen.add(sib); footerSiblings.push(sib); }
    });

    let anchor = stack;
    footerSiblings.forEach(sib => {
      anchor.after(sib);
      anchor = sib;
    });
  };

  const reconcileListDom = () => {
    if (loadFailed) return; // error card is up — renderList would swap it for the empty state
    const stack = el.stack();
    const template = el.cardTemplate();
    if (!stack || !template) return;
    if (products.length === 0) {
      renderList();
      return;
    }
    if (stack.querySelectorAll(STACK_CARD_SEL).length > 0) return;
    renderList();
  };

  const showListView = () => {
    if (editingId == null) draftClear();   // leaving ADD mode: Cancel, Back, or after a successful Save
    el.listView()?.style && (el.listView().style.display = 'block');
    // 'important' because the wide-screen side-preview layout in lokali-dashboard.js sets
    // display:grid !important on the opened form, which beat a plain inline 'none': on
    // screens 1200px and wider the form stayed open under the list after Save, Cancel and Back
    // (F 2026-12-08).
    el.formView()?.style && el.formView().style.setProperty('display', 'none', 'important');
    editingId = null;
    clearError();
  };

  // The Webflow "icon button" base class is a 25x25 circle (card edit/trash icons); when the
  // form action buttons inherit it, the label clips. Un-squash only when that size is detected,
  // so proper Designer styling (if added later) wins.
  const fixFormActionButtons = () => {
    [el.saveBtn(), el.cancelBtn(), el.deleteBtn()].forEach((b) => {
      if (!b) return;
      b.style.setProperty('font-size', '16px', 'important'); // v6 look: 16px buttons (was 12px)
      b.querySelectorAll('div,span').forEach((t) => t.style.setProperty('font-size', '16px', 'important'));
      const w = parseFloat(getComputedStyle(b).width);
      if (!w || w > 60) return;
      b.style.setProperty('width', 'auto', 'important');
      b.style.setProperty('height', 'auto', 'important');
      b.style.setProperty('padding', '10px 20px', 'important');
      b.style.setProperty('gap', '8px', 'important');
      b.style.setProperty('display', b.style.display === 'none' ? 'none' : 'inline-flex', 'important');
      b.style.setProperty('align-items', 'center', 'important');
      b.style.setProperty('justify-content', 'center', 'important');
      b.style.setProperty('border-radius', '12px', 'important');
      b.style.setProperty('white-space', 'nowrap', 'important');
    });
  };

  // The product form grid carries manual cell placements copied from the services form,
  // which scatter/overlap the product fields (e.g. the Active checkbox over FULFILLMENT).
  // Flow it as a column instead so the (sensible) element order governs layout.
  const fixFormGridFlow = () => {
    const grid = document.querySelector('#products-form-view .w-layout-grid.product-form-grid')
              || document.querySelector('#products-form-view .w-layout-grid');
    if (!grid || grid.dataset.lokFlow) return;
    grid.dataset.lokFlow = '1';
    grid.style.setProperty('display', 'flex', 'important');
    grid.style.setProperty('flex-direction', 'column', 'important');
    grid.style.setProperty('align-items', 'stretch', 'important');
    grid.style.setProperty('gap', '18px', 'important');
  };

  // Line the self-mounted gallery up with the field column above it.
  const alignGalleryHost = () => {
    const host = document.getElementById('lok-product-gallery');
    const ref = el.fieldName();
    if (!host || !ref) return;
    const dx = ref.getBoundingClientRect().left - host.getBoundingClientRect().left;
    if (dx > 0 && dx < 300) {
      host.style.paddingLeft = dx + 'px';
      host.style.paddingRight = dx + 'px';
    }
  };

  const applyPhotoUI = () => {
    // Pro/Featured: the gallery is the only photo widget and its first photo is the
    // cover, so hide the standalone "Product image" field to avoid two competing
    // photo areas. Free keeps it (the gallery is locked for them).
    if (!_hasGallery) return;
    const anchor = el.imgThumb() || el.imgPlaceholder() || el.imgInput();
    if (!anchor) return;
    let section = anchor;
    while (section && !/product image/i.test(section.textContent || '')) section = section.parentElement;
    if (section) section.style.display = 'none';
  };

  // ── Listings UI (2026-09-17): photo cards, segmented filter, preview ──────
  // Rendering lives in window.LokaliListingUI (lokali-dashboard.js); these
  // readers hand it this page's state.
  let _lcPreview = null, _lcPreviewWired = false, _lcViews = null, _lcViewsP = null;
  let _lcOrg = null;
  const lcPhotoCap = () => { const m = /(\d+) of (\d+) photos/.exec(document.getElementById('lok-product-gallery')?.textContent || ''); return m ? parseInt(m[2], 10) : 0; };
  const lcSpecLabel = (slug) => {
    if (!slug) return '';
    const hit = (_subcatList || []).find((r) => r.slug === slug);
    return hit ? hit.label : String(slug).replace(/[-_]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  };
  const lcCoverUrl = () => {
    const g = document.querySelector('#lok-product-gallery-body img[data-photo-idx="0"], #lok-product-gallery-body img[data-pending-idx="0"]');   // pending = a NEW listing's staged photos (Art Balloon 12-02: showed '0 of 2' + 'Photo needed')
    if (g && g.getAttribute('src')) return g.getAttribute('src');
    const t = el.imgThumb();
    if (t && t.style.display !== 'none') {
      if (String(t.tagName).toUpperCase() === 'IMG' && t.getAttribute('src')) return t.getAttribute('src');
      const m = /url\("?([^")]+)"?\)/.exec(t.style.backgroundImage || '');
      if (m) return m[1];
    }
    return '';
  };
  const lcPreviewPrice = () => {
    if (el.fieldQuoteBased()?.checked) return 'Quote';
    const n = shownFromTyped(priceFromInput(el.fieldPrice()?.value));
    return n > 0 ? formatPrice({ price: n }) : '';
  };
  const lcWays = () => [el.fieldShipping()?.checked ? 'Ships' : '', el.fieldDelivery()?.checked ? 'Delivery' : '', el.fieldPickupOnly()?.checked ? 'Pickup' : '', readBuyUrl() ? 'Buy link' : ''];
  const lcRefreshPreview = () => {
    if (!_lcPreview) return;
    const price = lcPreviewPrice();
    const imgUrl0 = lcCoverUrl();
    if (_lcOrg && _lcOrg.update) _lcOrg.update({ photos: (_galleryPhotos && _galleryPhotos.length) || (editingId == null && _pendingGalleryPhotos.length) || (imgUrl0 ? 1 : 0), photoCap: lcPhotoCap(), imgUrl: imgUrl0, name: el.fieldName()?.value, price, hasPrice: !!price, spec: lcSpecLabel(_selectedSubcat) });
    _lcPreview.update({ name: el.fieldName()?.value, price, hasPrice: !!price, spec: lcSpecLabel(_selectedSubcat), lead: _leadTime || '', imgUrl: lcCoverUrl(), focus: _imgFocus ? (_imgFocus.x + '% ' + _imgFocus.y + '%') : '', ways: lcWays(), live: el.fieldIsActive() ? !!el.fieldIsActive().checked : true });
  };
  const lcMountPreview = () => {
    const LUI = window.LokaliListingUI; if (!LUI) return;
    const fv = el.formView(); if (!fv) return;
    _lcPreview = LUI.preview(fv, fv.querySelector('.form-header'));
    LUI.formBar(fv, el.saveBtn());
    if (!_lcPreviewWired) {
      _lcPreviewWired = true;
      fv.addEventListener('input', lcRefreshPreview);
      fv.addEventListener('change', lcRefreshPreview);
      fv.addEventListener('click', () => setTimeout(lcRefreshPreview, 60));
      if (window.MutationObserver) {
        let tick = null;
        new MutationObserver((ms) => {
          const pv = document.getElementById('lok-lc-preview');
          if (!ms.some((m) => !(pv && pv.contains(m.target)))) return;   // ignore our own preview repaint
          clearTimeout(tick); tick = setTimeout(lcRefreshPreview, 80);
        }).observe(fv, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'style'] });
      }
    }
    if (!_lcOrg) _lcOrg = LUI.organize(fv, { kind: 'product', ids: { img: 'product-img-input', name: 'product-name', desc: 'product-description', price: 'product-price', quote: 'product-quote-based', active: 'product-is-active', ship: 'product-shipping', pickup: 'product-pickup-only', delivery: 'product-delivery', stock: 'product-stock', turnaround: 'product-turnaround' }, hosts: { gallery: 'lok-product-gallery', video: 'lok-product-video', buy: 'lok-product-buy' } });
    if (_lcOrg && _lcOrg.reset) _lcOrg.reset(!!editingId);
    setTimeout(lcRefreshPreview, 0);
    setTimeout(lcRefreshPreview, 500);
  };
  const lcPaintViews = () => {
    const paint = () => window.LokaliListingUI && window.LokaliListingUI.paintStats(el.stack(), _lcViews || [], 'product');
    if (_lcViews) { paint(); return; }
    if (!_lcViewsP) {
      const A = window.LokaliAPI;
      _lcViewsP = (A && A.leads && A.leads.analytics ? A.leads.analytics() : Promise.resolve(null))
        .then((r) => { const d = r && !r.error ? (r.data != null ? r.data : r) : null; _lcViews = (d && d.views) || []; })
        .catch(() => { _lcViews = []; });
    }
    _lcViewsP.then(paint);
  };

  const showFormView = () => {
    el.listView()?.style && (el.listView().style.display = 'none');
    el.formView()?.style && el.formView().style.setProperty('display', 'block'); // also drops the 'important' set by showListView
    fixFormGridFlow();
    fixFormActionButtons();
    applyPhotoUI();
    alignGalleryHost();
    ensureSubcatUI();      // #96-LISTING
    renderSubcatPills();
    ensureLeadTimeUI();    // #78
    ensureGalleryFieldsUI(); // GALLERY: artwork details (Featured storefronts with artists)
    syncGalleryFields();
    syncLeadInput(_legacyTurnaroundDays);
    renderLeadPresets();
    lcMountPreview();
    choicesHost();                 // Selling 2026-12
    paintChoices();
  };

  const openForm = (productId = null) => {
    editingId    = productId;
    imageRemoved = false;
    clearError();
    mountLiveShip(productId); // #262
    loadChoicePhotos(productId); // Selling 2026-12: photo per color

    const isEditing = !!productId;
    const titleEl   = el.formTitle();
    const deleteBtn = el.deleteBtn();

    if (titleEl)   titleEl.textContent    = isEditing ? 'Edit product' : 'Add a product';
    if (deleteBtn) deleteBtn.style.display = isEditing ? 'flex' : 'none';

    if (isEditing) {
      const product = products.find(p => p.id === productId);
      if (!product) return;
      populateForm(product);
    } else {
      if (sharedFull()) {
        alert(SHARED_FULL_TEXT());
        return;
      }
      if (_maxProducts != null && products.length >= _maxProducts) {
        alert(`You've reached your ${_maxProducts}-product limit on your current plan. Upgrade to add more.`);
        return;
      }
      resetForm();
    }

    showFormView();
  };

  // Duplicate (2026-09-17): the Add form, prefilled from an existing product.
  const duplicateFrom = (product) => {
    if (sharedFull()) {
      alert(SHARED_FULL_TEXT());
      return;
    }
    if (_maxProducts != null && products.length >= _maxProducts) {
      alert(`You've reached your ${_maxProducts}-product limit on your current plan. Upgrade to add more.`);
      return;
    }
    openForm(null);
    if (editingId !== null) return;
    const copy = Object.assign({}, product, {
      id: null,
      product_name: String(product.product_name || '').trim() + ' (copy)',
      image_url: null, image_focus_x: null, image_focus_y: null,
      buy_url: null,
      is_active: false,
      is_featured_pick: false
    });
    populateForm(copy);
    if (typeof lcRefreshPreview === 'function') { try { lcRefreshPreview(); } catch (e) {} }
    const nameEl = el.fieldName();
    if (nameEl) { try { nameEl.focus(); nameEl.select(); } catch (e) {} }
  };

  const populateForm = (product) => {
    _selectedSubcat = product.subcategory || null; // #96-LISTING (pills re-render in showFormView)
    _subcatDefaulted = false;
    _leadTime = product.lead_time || null;         // #78 (input + chips re-render in showFormView)
    _galArtistId = product.artist_id != null ? product.artist_id : null; // GALLERY
    _galSel = (_galLinks[product.id] || []).slice(); // GALLERY PAGE SETUP
    _galMedium = product.medium || null;
    _galDimensions = product.dimensions || null;
    _legacyTurnaroundDays = product.turnaround_days != null ? product.turnaround_days : null;
    _choices = product.choices && Array.isArray(product.choices.groups) ? JSON.parse(JSON.stringify(product.choices)) : null; // Selling 2026-12
    _taxKind = ['goods', 'food', 'food_taxed'].indexOf(product.tax_kind) >= 0 ? product.tax_kind : null; paintTaxKind(); // FOOD TAX
    if (el.fieldName())        el.fieldName().value        = product.product_name || '';
    if (el.fieldDescription()) el.fieldDescription().value = product.product_description || '';
    if (el.fieldCategory())    el.fieldCategory().value    = product.category_id || '';
    if (el.fieldQuoteBased())  el.fieldQuoteBased().checked = !!product.is_quote_based;
    if (el.fieldStock())       el.fieldStock().value       = product.stock_quantity != null ? String(product.stock_quantity) : '';
    if (el.fieldTurnaround())  el.fieldTurnaround().value  = product.turnaround_days != null ? String(product.turnaround_days) : '';
    if (el.fieldCustom())      el.fieldCustom().checked    = !!product.is_custom;
    if (el.fieldShipping())    el.fieldShipping().checked  = !!product.shipping_offered;
    applyFoodShipRule(); // no shipping for food: runs after the saved tick is put back
    if (el.fieldPickupOnly())  el.fieldPickupOnly().checked = !!product.pickup_only;
    if (el.fieldDelivery())    el.fieldDelivery().checked  = !!product.delivery_offered;
    if (el.fieldIsActive())    el.fieldIsActive().checked  = product.is_active !== false;

    // WHO COVERS THE FEES: the box holds what the vendor typed (keep_price), not the raised price.
    _feeSkip = product.shopify_sync != null;
    _feeFormKeep = product.keep_price != null ? Number(product.keep_price) : null;
    if (el.fieldPrice()) el.fieldPrice().value = priceToInput(feeOn() && _feeFormKeep != null ? _feeFormKeep : product.price);
    if (el.fieldPriceNote()) el.fieldPriceNote().value = product.price_note || '';

    updatePriceVisibility();
    resetImagePreview();
    if (product.image_url) {
      const thumb = el.imgThumb();
      const ph    = el.imgPlaceholder();
      const rem   = el.imgRemoveBtn();
      applyThumbPreview(thumb, product.image_url);
      if (ph)  ph.style.display = 'none';
      if (rem) rem.style.display = 'block';
      // #149: AFTER applyThumbPreview — it repaints the position from _imgFocus.
      _imgFocus = (product.image_focus_x != null && product.image_focus_y != null)
        ? { x: product.image_focus_x, y: product.image_focus_y } : null;
      applyFocusPreview();
    }
    renderGallery(product.id);
    setVideoUrl(product.video_url);
    setBuyUrl(product.buy_url);   // #172
    setShipCents(product.shipping_cents); // #205
  };

  // products has no price_note column (services does), so the template's note
  // input can never persist: keep it out of sight rather than drop typed text.
  const hidePriceNote = () => { const pn = el.fieldPriceNote(); if (!pn) return; pn.style.display = 'none'; const lb = pn.previousElementSibling; if (lb && lb.tagName === 'LABEL') lb.style.display = 'none'; };
  const resetForm = () => {
    _feeSkip = false; _feeFormKeep = null;
    hidePriceNote();
    [
      el.fieldName(), el.fieldDescription(), el.fieldPrice(), el.fieldPriceNote(),
      el.fieldStock(), el.fieldTurnaround()
    ].forEach(f => { if (f) f.value = ''; });

    if (el.fieldQuoteBased())  el.fieldQuoteBased().checked  = false;
    if (el.fieldCustom())      el.fieldCustom().checked    = false;
    if (el.fieldShipping())    el.fieldShipping().checked  = false;
    if (el.fieldPickupOnly())  el.fieldPickupOnly().checked = false;
    if (el.fieldDelivery())    el.fieldDelivery().checked  = false;
    if (el.fieldIsActive())    el.fieldIsActive().checked   = true;
    if (el.fieldCategory())    el.fieldCategory().value    = '';
    _selectedSubcat = defaultSubcatForNew(); // #96-LISTING: a new product starts on the vendor's usual tag
    _subcatDefaulted = !!_selectedSubcat;
    _leadTime = null;       // #78
    _galArtistId = null; _galMedium = null; _galDimensions = null; _galSel = []; syncGalleryFields(); // GALLERY
    _choices = null; _choicePhotos = []; paintChoices(); // Selling 2026-12
    _taxKind = null; paintTaxKind(); // FOOD TAX
    _legacyTurnaroundDays = null;
    syncLeadInput(null);

    updatePriceVisibility();
    resetImagePreview();
    // Stale-cover bug (2026-09-01, hit by Paperloom product 93): _galleryPhotos
    // held the LAST-EDITED product's attached photos, and handleSave prefers
    // _galleryPhotos[0] as the cover — so a new product created after viewing
    // another inherited its cover photo.
    _galleryPhotos = [];
    _pendingGalleryPhotos = [];
    _pendingSubcatLabels = [];
    renderGallery(null);
    setVideoUrl('');
    setBuyUrl('');   // #172
    setShipCents(null); // #205
  };

  const revokeImagePreviewUrl = () => {
    if (_imagePreviewObjectUrl) {
      try { URL.revokeObjectURL(_imagePreviewObjectUrl); } catch (e) {}
      _imagePreviewObjectUrl = null;
    }
  };

  const resetImagePreview = () => {
    revokeImagePreviewUrl();
    _imgFocus = null;             // #149: no image, no focal point
    _mainImageUrl = null;
    applyFocusPreview();
    const input = el.imgInput();
    const thumb = el.imgThumb();
    const ph    = el.imgPlaceholder();
    const rem   = el.imgRemoveBtn();
    if (input) input.value = '';
    clearThumbPreview(thumb);
    if (ph)    ph.style.display  = 'flex';
    if (rem)   rem.style.display = 'none';
    imageRemoved = false;
  };

  // ---------------------------------------------------------------------------
  // Optional showcase video (YouTube / Vimeo). Self-mounting input — no Webflow
  // edits. Mirrors the server-side validation; the public detail page re-parses
  // the id + allowlists the host before building the embed.
  // ---------------------------------------------------------------------------
  const VIDEO_URL_RE = /^https?:\/\/(www\.|m\.)?(youtube\.com\/(watch\?v=|embed\/|shorts\/|v\/)[\w-]{11}|youtu\.be\/[\w-]{11}|youtube-nocookie\.com\/embed\/[\w-]{11}|vimeo\.com\/\d{6,12}|player\.vimeo\.com\/video\/\d{6,12})/i;
  const isValidVideoUrl = (u) => VIDEO_URL_RE.test(String(u || '').trim());
  const VIDEO_HINT = 'Plays right on your listing. Works with YouTube (youtube.com / youtu.be) and Vimeo. Leave blank for none.';

  const markVideoValidity = () => {
    const inp = document.getElementById('lok-product-video-input');
    const hint = document.getElementById('lok-product-video-hint');
    if (!inp) return;
    const v = inp.value.trim();
    const bad = v && !isValidVideoUrl(v);
    inp.style.borderColor = bad ? '#B0006A' : '#E7E1F3';
    if (hint) { hint.style.color = bad ? '#B0006A' : '#6E6A85'; hint.textContent = bad ? 'Enter a valid YouTube or Vimeo link (or leave blank).' : VIDEO_HINT; }
  };

  const videoHost = () => {
    let host = document.getElementById('lok-product-video');
    if (host) return host;
    // Mount right after the photo gallery (both edit + create call renderGallery
    // first, so the gallery host exists); fall back to the image section.
    const anchorEl = document.getElementById('lok-product-gallery') || el.imgPlaceholder() || el.imgThumb() || el.imgInput();
    if (!anchorEl) return null;
    host = document.createElement('div');
    host.id = 'lok-product-video';
    host.style.cssText = 'margin-top:16px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;white-space:normal;';
    host.innerHTML =
      '<div style="font-size:14px;line-height:1.45;font-weight:600;letter-spacing:.02em;color:#45415A;margin-bottom:8px;">Showcase video <span style="font-weight:500;text-transform:none;color:#6E6A85;">· optional</span></div>' +
      '<input id="lok-product-video-input" type="url" inputmode="url" autocomplete="off" spellcheck="false" placeholder="Paste a YouTube or Vimeo link" style="width:100%;box-sizing:border-box;padding:11px 13px;border:1px solid #E7E1F3;border-radius:10px;font-size:14px;font-family:inherit;color:#45415A;background:#fff;" />' +
      '<div id="lok-product-video-hint" style="font-size:12px;color:#6E6A85;margin-top:6px;line-height:1.5;">' + VIDEO_HINT + '</div>';
    const parent = anchorEl.parentElement || document.body;
    if (anchorEl.nextSibling) parent.insertBefore(host, anchorEl.nextSibling);
    else parent.appendChild(host);
    const inp = host.querySelector('#lok-product-video-input');
    if (inp) inp.addEventListener('input', markVideoValidity);
    return host;
  };
  const videoInput = () => { videoHost(); return document.getElementById('lok-product-video-input'); };
  const readVideoUrl = () => (videoInput()?.value || '').trim();
  const setVideoUrl = (v) => { const inp = videoInput(); if (inp) inp.value = v || ''; markVideoValidity(); };

  // ---------------------------------------------------------------------------
  // #172: optional "Buy link" — an external checkout for this product (Etsy,
  // Shopify, the vendor's own site). Self-mounting, right under the showcase
  // video. Mirrors patch_product_buy_link.sql's shape check (https only, no
  // whitespace/quotes, <= 500 chars); the public detail page re-validates and
  // renders a "Buy on Etsy" / "Buy online" button next to Inquire.
  // Gated on the client capability so a stale cached client (no buy_url in
  // PRODUCT_EDITABLE) never shows a field whose value would silently drop.
  // ---------------------------------------------------------------------------
  const BUY_URL_RE = /^https:\/\/[^\s"'<>`\\]+$/;
  const BUY_MAXLEN = 500;
  const isValidBuyUrl = (u) => { const s = String(u || '').trim(); return BUY_URL_RE.test(s) && s.length <= BUY_MAXLEN; };
  const BUY_HINT = 'Sell this on Etsy, Shopify or your own site? Paste the listing link and shoppers get a "Buy online" button. Leave blank to keep Inquire only.';
  let _buyUiMounted = false;

  const markBuyValidity = () => {
    const inp = document.getElementById('lok-product-buy-input');
    const hint = document.getElementById('lok-product-buy-hint');
    if (!inp) return;
    const v = inp.value.trim();
    const bad = v && !isValidBuyUrl(v);
    inp.style.borderColor = bad ? '#B0006A' : '#E7E1F3';
    if (hint) { hint.style.color = bad ? '#B0006A' : '#6E6A85'; hint.textContent = bad ? 'Enter a full https:// link with no spaces (or leave blank).' : BUY_HINT; }
    const fill = document.getElementById('lok-product-buy-fill');
    if (fill) fill.style.display = fillEligible(v) ? 'inline-flex' : 'none';   // #173c
  };

  const buyHost = () => {
    let host = document.getElementById('lok-product-buy');
    if (host) return host;
    if (!window.LokaliSupabaseAPI?.capabilities?.productBuyLink) return null;
    const anchorEl = videoHost();
    if (!anchorEl) return null;
    host = document.createElement('div');
    host.id = 'lok-product-buy';
    host.style.cssText = 'margin-top:16px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;white-space:normal;';
    host.innerHTML =
      '<div style="font-size:14px;line-height:1.45;font-weight:600;letter-spacing:.02em;color:#45415A;margin-bottom:8px;">Buy link <span style="font-weight:500;text-transform:none;color:#6E6A85;">· optional</span></div>' +
      '<div style="display:flex;gap:8px;align-items:stretch;">' +
        '<input id="lok-product-buy-input" type="url" inputmode="url" autocomplete="off" spellcheck="false" maxlength="' + BUY_MAXLEN + '" placeholder="https://www.etsy.com/listing/..." style="flex:1 1 auto;min-width:0;box-sizing:border-box;padding:11px 13px;border:1px solid #E7E1F3;border-radius:10px;font-size:14px;font-family:inherit;color:#45415A;background:#fff;" />' +
        '<button type="button" id="lok-product-buy-fill" style="display:none;flex:0 0 auto;padding:0 16px;min-height:48px;border:1px solid #45415A;background:#fff;color:#45415A;border-radius:12px;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer;white-space:nowrap;">Fill from link</button>' +
      '</div>' +
      '<div id="lok-product-buy-hint" style="font-size:12px;color:#6E6A85;margin-top:6px;line-height:1.5;">' + BUY_HINT + '</div>';
    anchorEl.insertAdjacentElement('afterend', host);
    const inp = host.querySelector('#lok-product-buy-input');
    if (inp) inp.addEventListener('input', markBuyValidity);
    const fill = host.querySelector('#lok-product-buy-fill');
    if (fill) fill.addEventListener('click', fillFromBuyLink);
    _buyUiMounted = true;
    return host;
  };

  // ---------------------------------------------------------------------------
  // Selling 2026-12: CHOICES shoppers pick before paying (color, pendant style),
  // with stock per color and a photo per color. Saved in products.choices
  // (patch_selling_2026_12.sql shape check: up to 2 choices x 12 options; stock
  // only on the first; add_cents 0..100000; photo https). When the first choice
  // carries counts, the database adds them up into the piece's stock.
  // Self-mounting right under the Stock field; only sent on save once mounted.
  // ---------------------------------------------------------------------------
  let _choices = null;            // { groups: [{ name, options: [{ label, add_cents, stock, image }] }] } | null
  let _choicesUiMounted = false;
  let _choicePhotos = [];         // this listing's photo urls, for "this color's photo"
  const CH_PRESETS = ['Color', 'Size', 'Pendant style', 'Clasp', 'Length'];
  const chEsc = (v) => String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // ---------------------------------------------------------------------------
  // FOOD TAX (F 2026-12-04 'Yes, fix food tax', patch_product_tax_kind.sql).
  // "Is this food or drink?" above Choices, on storefronts that take card
  // payments. Lokali collects Texas sales tax at checkout and food to take home
  // is not taxed there, so the answer picks the tax code (lib/tax.ts). Left
  // unanswered = taxed like any other piece, except on Food storefronts, whose
  // card checkout waits for the answer.
  // ---------------------------------------------------------------------------
  let _taxKind = null;            // 'goods' | 'food' | 'food_taxed' | null (unanswered)
  const TK_OPTS = [
    ['goods', 'No', ''],
    ['food', 'Yes, food or drink to take home', 'Baked goods, snacks, groceries, coffee beans. No sales tax in Texas.'],
    ['food_taxed', 'Yes, but candy, soft drinks, or food sold hot or ready to eat', 'Texas sales tax applies.']
  ];
  // NO SHIPPING FOR FOOD (F 2027-01-01). Texas lets home food makers sell online only
  // when they hand the food over in person (cottage food law), so a listing answered
  // "food or drink" cannot be shipped: the Ships box is cleared and locked, with one
  // line saying why. Pickup and delivery stay. The server refuses it too (lib/shipping.ts).
  const isFoodKind = () => _taxKind === 'food' || _taxKind === 'food_taxed';
  // Option A (F 2027-01-01): on a Food storefront a listing cannot ship until the
  // question is answered. Only where the question is on the form (card storefronts).
  let _foodShop = false;
  const foodAnswerNeeded = () => _foodShop && !_taxKind && !!document.getElementById('lok-product-taxkind');
  const noShipNow = () => isFoodKind() || foodAnswerNeeded();
  const applyFoodShipRule = () => {
    const box = el.fieldShipping();
    if (!box) return;
    const row = box.closest('.w-checkbox') || box.parentElement;
    let note = document.getElementById('lok-food-noship');
    if (noShipNow()) {
      if (box.checked) { box.checked = false; box.dispatchEvent(new Event('change', { bubbles: true })); }
      box.disabled = true;
      if (row) row.style.opacity = '.55';
      if (!note && row) {
        note = document.createElement('div');
        note.id = 'lok-food-noship';
        note.style.cssText = 'margin:4px 0 8px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;font-size:12px;line-height:1.5;color:#6E6A85;white-space:normal;';
        row.insertAdjacentElement('afterend', note);
      }
      if (note) note.textContent = isFoodKind()
        ? 'Food and drink can\u2019t be shipped through Lokali. Texas asks home food makers to hand food over in person, so offer pickup or delivery.'
        : 'Answer \u201cIs this food or drink?\u201d below to offer shipping. Food and drink can\u2019t be shipped through Lokali.';
    } else {
      box.disabled = false;
      if (row) row.style.opacity = '';
      if (note) note.remove();
    }
  };
  const mountTaxKind = (beforeEl) => {
    if (document.getElementById('lok-product-taxkind')) return;
    if (!window.LokaliSupabaseAPI?.capabilities?.productTaxKind || !beforeEl) return;
    const host = document.createElement('div');
    host.id = 'lok-product-taxkind';
    host.style.cssText = 'margin-top:14px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;white-space:normal;color:#45415A;';
    beforeEl.insertAdjacentElement('beforebegin', host);
    paintTaxKind();
  };
  const paintTaxKind = () => {
    const host = document.getElementById('lok-product-taxkind');
    if (!host) return;
    let h = '<div style="font-size:14px;line-height:1.45;font-weight:600;letter-spacing:.02em;color:#45415A;margin-bottom:4px;">Is this food or drink?</div>' +
      '<div style="font-size:12px;color:#6E6A85;line-height:1.5;margin-bottom:8px;">Lokali adds Texas sales tax when a shopper pays by card. Food to take home has none, so tell us which this is.</div>' +
      '<div role="radiogroup" aria-label="Is this food or drink?" style="display:flex;flex-direction:column;gap:6px;">';
    TK_OPTS.forEach(([v, label, hint]) => {
      const on = _taxKind === v;
      h += '<label style="display:flex;gap:10px;align-items:flex-start;min-height:44px;box-sizing:border-box;padding:10px 12px;border-radius:12px;cursor:pointer;border:1px solid ' + (on ? '#45415A' : '#E7E1F3') + ';background:' + (on ? '#F6F4FA' : '#fff') + ';">' +
        '<input type="radio" name="lok-taxkind" value="' + v + '"' + (on ? ' checked' : '') + ' style="margin:3px 0 0;accent-color:#45415A;flex:none;">' +
        '<span style="font-size:14px;line-height:1.45;">' + chEsc(label) + (hint ? '<span style="display:block;font-size:12px;color:#6E6A85;">' + chEsc(hint) + '</span>' : '') + '</span></label>';
    });
    h += '</div>';
    host.innerHTML = h;
    host.querySelectorAll('input[name="lok-taxkind"]').forEach((r) => r.addEventListener('change', () => { if (r.checked) { _taxKind = r.value; paintTaxKind(); } }));
    applyFoodShipRule();
  };

  const choicesHost = () => {
    let host = document.getElementById('lok-product-choices');
    if (host) return host;
    if (!window.LokaliSupabaseAPI?.capabilities?.productChoices) return null;
    // Choice grid 2026-12 (F "Build the grid"): Choices and their counts are for EVERY
    // storefront now, not only those taking cards. Shoppers see the choices on the
    // product page once checkout is on; until then they keep the vendor's count.
    if (!_cardsOk) cardsOpen();
    const stockEl = el.fieldStock();
    const anchorEl = stockEl ? (stockEl.closest('.form-field, .field-group, .w-form-group, div') || stockEl) : null;
    if (!anchorEl) return null;
    host = document.createElement('div');
    host.id = 'lok-product-choices';
    host.style.cssText = 'margin-top:14px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;white-space:normal;color:#45415A;';
    anchorEl.insertAdjacentElement('afterend', host);
    _choicesUiMounted = true;
    if (_cardsOk) mountTaxKind(host); // FOOD TAX: the question sits just above Choices (card storefronts only)
    paintChoices();
    return host;
  };

  // SIZE-BY-COLOR GRID (patch_choice_grid.sql): with two choices, each first-choice
  // option keeps a count per second-choice option in "by" ({"White": 4}). The
  // database adds them up into the option and the piece. Empty square = none.
  const chHasBy = (o) => !!(o && o.by && typeof o.by === 'object' && Object.keys(o.by).length);
  const chGridOn = () => !!(_choices && _choices.groups.length === 2 && _choices.groups[0].options.some(chHasBy));
  const chBySum = (o) => Object.keys(o.by || {}).reduce((t, k) => t + (Number(o.by[k]) || 0), 0);
  const chSame = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  // One choice left (the second was removed): keep each option's total as its count.
  const chNormalize = () => {
    if (!_choices || _choices.groups.length === 2) return;
    _choices.groups.forEach((g, gi) => g.options.forEach((o) => {
      if (o.by) { if (gi === 0 && chHasBy(o)) o.stock = chBySum(o); delete o.by; }
    }));
  };
  const chStockTracked = () => chGridOn() || !!(_choices && _choices.groups[0] && _choices.groups[0].options.some((o) => o.stock != null && o.stock !== ''));

  const paintChoices = () => {
    const host = document.getElementById('lok-product-choices');
    if (!host) return;
    chNormalize();
    if (_cardsOk && !document.getElementById('lok-product-taxkind')) mountTaxKind(host);
    const g = (_choices && _choices.groups) || [];
    const inp = 'box-sizing:border-box;padding:10px 12px;border:1px solid #E7E1F3;border-radius:10px;font-size:14px;font-family:inherit;color:#45415A;background:#fff;min-height:44px;';
    const pill = 'min-height:44px;padding:0 14px;border-radius:12px;border:1px solid #45415A;background:#fff;color:#45415A;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer;';
    let h = '<div style="font-size:14px;line-height:1.45;font-weight:600;letter-spacing:.02em;color:#45415A;margin-bottom:4px;">Choices <span style="font-weight:500;text-transform:none;color:#6E6A85;">· optional</span></div>' +
      '<div style="font-size:12px;color:#6E6A85;line-height:1.5;margin-bottom:8px;">Does a shopper pick something before paying, like a color or a pendant style? Add it here. Put how many you have next to each color and Lokali counts them down as they sell.</div>' +
      (_cardsOk ? '' : '<div style="font-size:12px;color:#45415A;background:#F6F4FA;border-radius:10px;padding:8px 10px;line-height:1.5;margin-bottom:8px;">Shoppers see these choices on your product page once you take card payments on Lokali. Until then they keep your count.</div>');
    if (!g.length) {
      h += '<div style="display:flex;flex-wrap:wrap;gap:8px;">' + CH_PRESETS.slice(0, 3).map((n) => '<button type="button" data-ch-start="' + chEsc(n) + '" style="' + pill + '">+ ' + chEsc(n) + '</button>').join('') +
        '<button type="button" data-ch-start="" style="' + pill + '">+ Something else</button></div>';
      host.innerHTML = h; wireChoices(); return;
    }
    g.forEach((grp, gi) => {
      h += '<div style="background:#F6F4FA;border-radius:14px;padding:12px;margin:8px 0;">' +
        '<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;"><input data-ch-gname="' + gi + '" maxlength="30" value="' + chEsc(grp.name) + '" placeholder="' + (gi ? 'Clasp' : 'Color') + '" aria-label="What the shopper picks" style="' + inp + 'flex:1;font-weight:600;">' +
        '<button type="button" data-ch-delg="' + gi + '" style="background:none;border:0;color:#6E6A85;font-family:inherit;font-size:14px;text-decoration:underline;cursor:pointer;">Remove</button></div>';
      grp.options.forEach((o, oi) => {
        h += '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0;">' +
          '<input data-ch-lab="' + gi + '.' + oi + '" maxlength="40" value="' + chEsc(o.label) + '" placeholder="' + (gi ? 'Gold' : 'Pink') + '" aria-label="Option name" style="' + inp + 'flex:1 1 120px;min-width:0;">' +
          '<label style="display:flex;align-items:center;gap:4px;font-size:12px;color:#6E6A85;">+$<input data-ch-add="' + gi + '.' + oi + '" inputmode="decimal" value="' + (o.add_cents ? (o.add_cents / 100).toFixed(2).replace(/\.00$/, '') : '') + '" placeholder="0" aria-label="Extra price" style="' + inp + 'width:64px;"></label>' +
          (gi === 0 && g.length < 2 ? '<label style="display:flex;align-items:center;gap:4px;font-size:12px;color:#6E6A85;">How many<input data-ch-stock="' + oi + '" inputmode="numeric" value="' + (o.stock != null ? o.stock : '') + '" placeholder="-" aria-label="How many you have" style="' + inp + 'width:60px;"></label>' : '') +
          '<button type="button" data-ch-delo="' + gi + '.' + oi + '" aria-label="Remove this option" style="background:#fff;border:1px solid #E7E1F3;border-radius:999px;width:36px;height:36px;color:#6E6A85;cursor:pointer;">&times;</button></div>';
        if (gi === 0 && _choicePhotos.length) {
          h += '<div style="display:flex;gap:6px;align-items:center;margin:0 0 6px;flex-wrap:wrap;"><span style="font-size:12px;color:#6E6A85;">Its photo:</span>' +
            _choicePhotos.map((u) => '<button type="button" data-ch-img="' + oi + '" data-url="' + chEsc(u) + '" aria-label="Use this photo" style="padding:0;border:2px solid ' + (o.image === u ? '#45415A' : 'transparent') + ';border-radius:10px;background:none;cursor:pointer;"><img src="' + chEsc(u) + '" alt="" style="width:36px;height:36px;object-fit:cover;border-radius:8px;display:block;"></button>').join('') + '</div>';
        }
      });
      if (grp.options.length < 12) h += '<button type="button" data-ch-addo="' + gi + '" style="' + pill + 'margin-top:4px;">+ Add ' + (gi ? 'an option' : 'a ' + chEsc((grp.name || 'color').toLowerCase())) + '</button>';
      h += '</div>';
    });
    if (g.length < 2) h += '<button type="button" data-ch-start="" data-ch-second="1" style="' + pill + '">+ A second choice (like color or clasp)</button>';
    if (g.length === 2) h += '<div id="lok-ch-grid"></div>';
    if (chStockTracked()) h += '<div style="font-size:12px;color:#45415A;margin-top:8px;">Your stock is the colors added up. It goes down by itself when someone buys, and you can tap Sold 1 on the list when you sell in person.</div>';
    host.innerHTML = h;
    paintGrid();
    wireChoices();
    const st = el.fieldStock();
    if (st) { st.readOnly = chStockTracked(); st.style.background = chStockTracked() ? '#F6F4FA' : ''; if (chStockTracked()) st.value = String(chStockSum()); }
  };

  const paintGrid = () => {
    const box = document.getElementById('lok-ch-grid');
    if (!box || !_choices || _choices.groups.length !== 2) return;
    const [g0, g1] = _choices.groups;
    const rows = g0.options.map((o, oi) => ({ o, oi })).filter((r) => String(r.o.label || '').trim());
    const cols = g1.options.map((o, ci) => ({ o, ci })).filter((c) => String(c.o.label || '').trim());
    const head = 'font-size:12px;font-weight:700;color:#6E6A85;padding:2px 4px;';
    const cell = 'box-sizing:border-box;width:100%;min-width:48px;min-height:44px;padding:8px 4px;text-align:center;border:1px solid #E7E1F3;border-radius:10px;font-size:16px;font-weight:700;font-family:inherit;color:#45415A;background:#fff;font-variant-numeric:tabular-nums;';
    let h = '<div style="background:#F6F4FA;border-radius:14px;padding:12px;margin:8px 0;">' +
      '<div style="font-size:14px;font-weight:700;color:#45415A;margin-bottom:2px;">How many of each? <span style="font-weight:500;color:#6E6A85;">· optional</span></div>' +
      '<div style="font-size:12px;color:#6E6A85;line-height:1.5;margin-bottom:8px;">Type how many you have of every ' + chEsc((g0.name || 'size').toLowerCase()) + ' and ' + chEsc((g1.name || 'color').toLowerCase()) + '. Leave all of it empty if you don\'t keep count. Once you fill in one square, empty squares count as none left.</div>';
    if (!rows.length || !cols.length) {
      h += '<div style="font-size:12px;color:#6E6A85;">Name the options above first.</div></div>';
      box.innerHTML = h; return;
    }
    h += '<div style="overflow-x:auto;"><table style="border-collapse:separate;border-spacing:4px;width:100%;"><thead><tr><th></th>' +
      cols.map((c) => '<th scope="col" style="' + head + 'text-align:center;">' + chEsc(c.o.label) + '</th>').join('') + '</tr></thead><tbody>' +
      rows.map((r) => '<tr><th scope="row" style="' + head + 'text-align:left;white-space:nowrap;">' + chEsc(r.o.label) + '</th>' +
        cols.map((c) => {
          const k = Object.keys(r.o.by || {}).find((x) => chSame(x, c.o.label));
          const v = k !== undefined ? r.o.by[k] : '';
          const zero = chGridOn() && (v === '' || Number(v) === 0);
          return '<td><input data-ch-cell="' + r.oi + '.' + c.ci + '" inputmode="numeric" value="' + (v === '' ? '' : chEsc(v)) + '" placeholder="' + (chGridOn() ? '0' : '-') + '" aria-label="How many ' + chEsc(r.o.label) + ', ' + chEsc(c.o.label) + '" style="' + cell + (zero ? 'background:#F6F4FA;color:#6E6A85;' : '') + '"></td>';
        }).join('') + '</tr>').join('') +
      '</tbody></table></div>';
    h += '<div id="lok-ch-grid-total" style="font-size:12px;color:#45415A;margin-top:6px;"></div>';
    h += '</div>';
    box.innerHTML = h;
    const total = () => {
      const t = document.getElementById('lok-ch-grid-total');
      if (t) t.innerHTML = chGridOn() ? 'Total: <b>' + chStockSum() + '</b>. Each square goes down by itself when someone buys that one.' : '';
      box.querySelectorAll('[data-ch-cell]').forEach((x) => { const z = chGridOn() && (x.value === '' || Number(x.value) === 0); x.style.background = z ? '#F6F4FA' : '#fff'; x.style.color = z ? '#6E6A85' : '#45415A'; x.placeholder = chGridOn() ? '0' : '-'; });
    };
    total();
    box.querySelectorAll('[data-ch-cell]').forEach((i) => i.addEventListener('input', () => {
      const [oi, ci] = i.getAttribute('data-ch-cell').split('.').map(Number);
      const o = _choices.groups[0].options[oi], col = _choices.groups[1].options[ci];
      const v = String(i.value).replace(/\D/g, '');
      if (i.value !== v) i.value = v;
      o.by = o.by || {};
      Object.keys(o.by).forEach((k) => { if (chSame(k, col.label)) delete o.by[k]; });
      if (v !== '') o.by[String(col.label).trim()] = Math.min(9999, parseInt(v, 10));
      if (!Object.keys(o.by).length) delete o.by;
      const st = el.fieldStock();
      if (st) { st.readOnly = chStockTracked(); st.style.background = chStockTracked() ? '#F6F4FA' : ''; if (chStockTracked()) st.value = String(chStockSum()); }
      total();
    }));
    // the total updates in place (no repaint, so typing and Tab keep their place)
  };

  const chStockSum = () => (_choices?.groups[0]?.options || []).reduce((s, o) => s + (chGridOn() ? chBySum(o) : (Number(o.stock) || 0)), 0);
  const chAt = (path) => { const [a, b] = String(path).split('.').map(Number); return _choices.groups[a].options[b]; };

  const wireChoices = () => {
    const host = document.getElementById('lok-product-choices');
    if (!host) return;
    const q = (s) => host.querySelectorAll(s);
    q('[data-ch-start]').forEach((b) => b.addEventListener('click', () => {
      _choices = _choices || { groups: [] };
      const name = b.getAttribute('data-ch-start') || '';
      _choices.groups.push({ name: name || (b.hasAttribute('data-ch-second') ? 'Clasp' : ''), options: [{ label: '', add_cents: 0 }, { label: '', add_cents: 0 }] });
      paintChoices();
      const f = host.querySelector('[data-ch-lab="' + (_choices.groups.length - 1) + '.0"]'); if (f) f.focus();
    }));
    q('[data-ch-gname]').forEach((i) => i.addEventListener('input', () => { _choices.groups[Number(i.getAttribute('data-ch-gname'))].name = i.value; }));
    q('[data-ch-lab]').forEach((i) => i.addEventListener('input', () => {
      const path = i.getAttribute('data-ch-lab'), o = chAt(path), was = o.label;
      o.label = i.value;
      if (path.split('.')[0] === '1' && _choices.groups.length === 2) {   // keep the grid's squares on the renamed color
        _choices.groups[0].options.forEach((r) => {
          if (!r.by) return;
          const k = Object.keys(r.by).find((x) => chSame(x, was));
          if (k === undefined) return;
          const n = r.by[k]; delete r.by[k];
          if (String(i.value).trim()) r.by[String(i.value).trim()] = n;
          if (!Object.keys(r.by).length) delete r.by;
        });
      }
      if (_choices.groups.length === 2) paintGrid();
    }));
    q('[data-ch-add]').forEach((i) => i.addEventListener('input', () => {
      const v = parseFloat(String(i.value).replace(/[^0-9.]/g, ''));
      chAt(i.getAttribute('data-ch-add')).add_cents = isNaN(v) ? 0 : Math.round(v * 100);
    }));
    q('[data-ch-stock]').forEach((i) => i.addEventListener('input', () => {
      const o = _choices.groups[0].options[Number(i.getAttribute('data-ch-stock'))];
      const v = String(i.value).replace(/\D/g, '');
      o.stock = v === '' ? null : Math.min(99999, parseInt(v, 10));
      const st = el.fieldStock();
      if (st) { st.readOnly = chStockTracked(); st.style.background = chStockTracked() ? '#F6F4FA' : ''; if (chStockTracked()) st.value = String(chStockSum()); }
    }));
    q('[data-ch-img]').forEach((b) => b.addEventListener('click', () => {
      const o = _choices.groups[0].options[Number(b.getAttribute('data-ch-img'))];
      const u = b.getAttribute('data-url');
      o.image = o.image === u ? null : u;
      paintChoices();
    }));
    q('[data-ch-addo]').forEach((b) => b.addEventListener('click', () => {
      const gi = Number(b.getAttribute('data-ch-addo'));
      _choices.groups[gi].options.push({ label: '', add_cents: 0 });
      paintChoices();
      const f = host.querySelector('[data-ch-lab="' + gi + '.' + (_choices.groups[gi].options.length - 1) + '"]'); if (f) f.focus();
    }));
    q('[data-ch-delo]').forEach((b) => b.addEventListener('click', () => {
      const [gi, oi] = b.getAttribute('data-ch-delo').split('.').map(Number);
      if (gi === 1) {
        const gone = _choices.groups[1].options[oi].label;
        _choices.groups[0].options.forEach((r) => { if (!r.by) return; Object.keys(r.by).forEach((k) => { if (chSame(k, gone)) delete r.by[k]; }); if (!Object.keys(r.by).length) delete r.by; });
      }
      _choices.groups[gi].options.splice(oi, 1);
      if (!_choices.groups[gi].options.length) _choices.groups.splice(gi, 1);
      if (!_choices.groups.length) _choices = null;
      paintChoices();
    }));
    q('[data-ch-delg]').forEach((b) => b.addEventListener('click', () => {
      const dg = Number(b.getAttribute('data-ch-delg'));
      if (dg === 0) _choices.groups[0].options.forEach((o) => { delete o.by; });
      _choices.groups.splice(dg, 1);
      if (!_choices.groups.length) _choices = null;
      paintChoices();
    }));
  };

  // What is saved: empty rows dropped, names trimmed. null = no choices.
  const cleanChoices = () => {
    if (!_choices) return null;
    chNormalize();
    const grid = chGridOn();
    const subs = _choices.groups.length === 2 ? _choices.groups[1].options.map((o) => String(o.label || '').trim().slice(0, 40)).filter(Boolean) : [];
    const groups = _choices.groups.map((g, gi) => ({
      name: String(g.name || '').trim().slice(0, 30),
      options: g.options.filter((o) => String(o.label || '').trim()).map((o) => {
        const out = { label: String(o.label).trim().slice(0, 40), add_cents: Math.max(0, Math.min(100000, Math.round(Number(o.add_cents) || 0))) };
        if (gi === 0 && grid) {
          // every row of the grid is saved; a square left empty = none left
          out.by = {};
          subs.forEach((lab) => {
            const k = Object.keys(o.by || {}).find((x) => chSame(x, lab));
            if (k !== undefined) out.by[lab] = Math.max(0, Math.min(9999, parseInt(o.by[k], 10) || 0));
          });
        } else if (gi === 0 && o.stock != null && o.stock !== '') out.stock = Math.max(0, Math.min(99999, parseInt(o.stock, 10) || 0));
        if (gi === 0 && o.image && /^https:\/\//.test(o.image)) out.image = o.image;
        return out;
      }),
    })).filter((g) => g.options.length);
    return groups.length ? { groups } : null;
  };

  const validateChoices = () => {
    if (!_choicesUiMounted || !_choices) return null;
    for (const g of _choices.groups) {
      const filled = g.options.filter((o) => String(o.label || '').trim());
      if (filled.length && !String(g.name || '').trim()) return 'Give each choice a name, like Color.';
      const seen = {};
      for (const o of filled) {
        const k = String(o.label).trim().toLowerCase();
        if (seen[k]) return 'Two options are both called "' + String(o.label).trim() + '". Give each a different name.';
        seen[k] = 1;
      }
    }
    const c = cleanChoices();
    if (c && c.groups.length === 2 && c.groups[0].name.toLowerCase() === c.groups[1].name.toLowerCase()) return 'The two choices need different names.';
    return null;
  };

  const loadChoicePhotos = (productId) => {
    _choicePhotos = [];
    const c = window.LokaliSupabase;
    if (!productId || !c || typeof c.from !== 'function') { paintChoices(); return; }
    c.from('product_photos').select('image_url').eq('products_id', productId).eq('is_active', true).order('sort_order', { ascending: true }).limit(15)
      .then((r) => { _choicePhotos = ((r && !r.error && r.data) || []).map((x) => x.image_url).filter((u) => /^https:\/\//.test(u || '')); paintChoices(); })
      .catch(() => paintChoices());
  };

  // ---------------------------------------------------------------------------
  // Selling 2026-12: SOLD 1 IN PERSON / MADE 1 MORE on each card of the list.
  // One tap = one call to vendor_adjust_stock with its own id, so a tap that is
  // retried (bad signal at a market) counts once. Taps made offline wait in this
  // phone (localStorage) and are sent when the signal comes back; the number on
  // the card changes at once either way.
  // ---------------------------------------------------------------------------
  const STOCK_Q = 'lokali_stock_queue_v1';
  const uuid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16));
  const stockQueue = () => { try { return JSON.parse(localStorage.getItem(STOCK_Q) || '[]'); } catch (e) { return []; } };
  const stockQueueSet = (q) => { try { localStorage.setItem(STOCK_Q, JSON.stringify(q.slice(-200))); } catch (e) {} };
  let _stockFlushing = false;
  const flushStock = async () => {
    if (_stockFlushing) return;
    const c = window.LokaliSupabase;
    if (!c || typeof c.rpc !== 'function') return;
    _stockFlushing = true;
    try {
      let q = stockQueue();
      while (q.length) {
        const t = q[0];
        let r;
        try {
          r = t.sub
            ? await c.rpc('vendor_adjust_pair_stock', { p_products_id: t.products_id, p_label: t.label, p_sublabel: t.sub, p_delta: t.delta, p_client_id: t.id, p_reason: t.reason })
            : await c.rpc('vendor_adjust_stock', { p_products_id: t.products_id, p_label: t.label || null, p_delta: t.delta, p_client_id: t.id, p_reason: t.reason });
        }
        catch (e) { break; }                      // offline: keep it for later
        if (r && r.error && /fetch|network|Failed/i.test(String(r.error.message || ''))) break;
        q = stockQueue().filter((x) => x.id !== t.id);
        stockQueueSet(q);
        const d = r && !r.error && r.data;
        const p = products.find((x) => x.id === t.products_id);
        if (d && d.ok && p) { p.stock_quantity = d.stock; p.choices = d.choices; }
      }
    } finally { _stockFlushing = false; }
    paintStockBadges();
  };
  window.addEventListener('online', flushStock);

  const pendingFor = (pid, label, sub) => stockQueue().filter((t) => t.products_id === pid && (label == null || String(t.label || '') === String(label))
    && (sub == null || chSame(t.sub, sub))).reduce((s, t) => s + t.delta, 0);

  const tapStock = (product, label, delta, sub) => {
    const q = stockQueue();
    q.push({ id: uuid(), products_id: product.id, label: label || null, sub: sub || null, delta, reason: delta < 0 ? 'in_person' : 'made_more', at: Date.now() });
    stockQueueSet(q);
    paintStockBadges();
    flushStock();
  };

  const stockLine = (p) => {
    const g0 = p.choices && p.choices.groups && p.choices.groups[0];
    const tracked = g0 && g0.options.some((o) => typeof o.stock === 'number');
    if (tracked) {
      const g1 = p.choices.groups[1];
      return g0.options.filter((o) => typeof o.stock === 'number').map((o) => {
        const n = Math.max(0, o.stock + pendingFor(p.id, o.label));
        if (!(g1 && o.by && typeof o.by === 'object')) return { label: o.label, n };
        // size-by-color grid: the row opens the colors so the vendor taps the right square
        const sub = (g1.options || []).map((c) => {
          const k = Object.keys(o.by).find((x) => chSame(x, c.label));
          return { label: c.label, n: Math.max(0, (k !== undefined ? Number(o.by[k]) || 0 : 0) + pendingFor(p.id, o.label, c.label)) };
        });
        return { label: o.label, n, sub, subName: g1.name };
      });
    }
    if (p.stock_quantity == null) return null;
    return [{ label: null, n: Math.max(0, p.stock_quantity + pendingFor(p.id, null)) }];
  };

  // v6 look (2026-12-07). Layout only: (1) the Sold 1 / Made 1 more box moves
  // inside the card text, just above the action row; (2) phones get a "More"
  // button that opens a bottom sheet. Every sheet item just clicks the card's
  // existing button, so no new behaviour is added. Sold 1 stays one tap.
  const v6CardExtras = (card) => {
    const body = card.querySelector('.lok-gc-body');
    if (!body) return;
    const box = card.querySelector('[data-field="lok-stock-tap"]');
    const actions = body.querySelector('.card-actions');
    if (box && box.parentNode !== body) {
      if (actions) body.insertBefore(box, actions); else body.appendChild(box);
    }
    if (body.querySelector('.lok-pm-btn')) return;
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'lok-pm-btn';
    more.setAttribute('aria-label', 'More for this product');
    more.setAttribute('aria-haspopup', 'dialog');
    more.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>';
    ['mousedown', 'pointerdown', 'dragstart'].forEach((ev) => more.addEventListener(ev, (e) => e.stopPropagation()));
    more.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); v6OpenCardMenu(card, more); });
    body.appendChild(more);
  };

  const v6OpenCardMenu = (card, opener) => {
    document.getElementById('lok-pm-sheet')?.remove();
    const name = (card.querySelector('.product-name')?.textContent || 'This product').trim();
    const pick = (sel) => card.querySelector(sel);
    const items = [];
    const edit = pick('.card-actions [data-action="edit"]');
    if (edit) items.push(['Edit', edit]);
    const made = card.querySelectorAll('.lok-st-row').length === 1 ? pick('[data-field="lok-stock-tap"] .lok-st-made') : null;
    if (made) items.push(['Made 1 more', made]);
    const dup = pick('.card-actions [data-action="duplicate"]');
    if (dup) items.push(['Copy into a new product', dup]);
    const star = pick('.card-actions [data-action="feature"]');
    if (star) items.push([star.getAttribute('aria-pressed') === 'true' ? 'Stop leading my storefront' : 'Lead my storefront (star)', star]);
    const del = pick('.card-actions [data-action="delete"]');
    if (del) items.push(['Hide or delete', del]);
    const F = '"Plus Jakarta Sans",system-ui,sans-serif';
    const wrap = document.createElement('div');
    wrap.id = 'lok-pm-sheet';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:10050;background:rgba(69,65,90,.35);display:flex;align-items:flex-end;justify-content:center;font-family:' + F + ';';
    const sheet = document.createElement('div');
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', name);
    sheet.style.cssText = 'background:#fff;width:100%;max-width:480px;border-radius:22px 22px 0 0;padding:10px 20px calc(16px + env(safe-area-inset-bottom));box-sizing:border-box;';
    sheet.innerHTML = '<div style="width:40px;height:4px;border-radius:4px;background:#E7E1F3;margin:0 auto 12px;"></div>' +
      '<div style="font-size:19px;font-weight:800;color:#45415A;margin:0 0 6px;line-height:1.3;">' + chEsc(name) + '</div>';
    const close = () => { wrap.remove(); try { opener.focus(); } catch (_) {} };
    items.forEach(([label, target]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = 'display:block;width:100%;min-height:52px;text-align:left;background:none;border:0;border-top:1px solid #E7E1F3;font:600 16px/1.3 ' + F + ';color:' + (target === del ? '#B0006A' : '#45415A') + ';cursor:pointer;padding:0 4px;';
      if (target.disabled) { b.disabled = true; b.style.opacity = '.45'; }
      b.addEventListener('click', () => { close(); target.click(); });
      sheet.appendChild(b);
    });
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = 'Close';
    cancel.style.cssText = 'display:block;width:100%;min-height:48px;margin-top:8px;border:1px solid #45415A;border-radius:12px;background:#fff;font:600 16px/1 ' + F + ';color:#45415A;cursor:pointer;';
    cancel.addEventListener('click', close);
    sheet.appendChild(cancel);
    wrap.appendChild(sheet);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    document.body.appendChild(wrap);
    sheet.querySelector('button')?.focus();
  };

  const mountStockTap = (card, product) => {
    let box = card.querySelector('[data-field="lok-stock-tap"]');
    if (!box) {
      box = document.createElement('div');
      box.setAttribute('data-field', 'lok-stock-tap');
      box.style.cssText = 'font-family:"Plus Jakarta Sans",system-ui,sans-serif;margin-top:10px;display:flex;flex-direction:column;gap:6px;';
      const actions = card.querySelector('.card-actions');
      if (actions && actions.parentNode) actions.parentNode.insertBefore(box, actions); else card.appendChild(box);
      ['click', 'mousedown', 'dragstart', 'pointerdown'].forEach((ev) => box.addEventListener(ev, (e) => e.stopPropagation()));
    }
    box.setAttribute('data-pid', String(product.id));
    box._lokRepaint = () => paintStockBox(box, product);
    paintStockBox(box, product);
  };

  const paintStockBox = (box, p) => {
    const rows = stockLine(p); // every storefront (Choice grid 2026-12; was card-payment storefronts only)
    if (!rows) { box.innerHTML = ''; box.style.display = 'none'; return; }
    box.style.display = 'flex';
    // v6 look (2026-12-07): quiet 44px buttons with an ink edge; violet is kept for the page's one main button.
    const btn = 'min-height:44px;padding:0 14px;border-radius:12px;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer;';
    const waiting = stockQueue().some((t) => t.products_id === p.id);
    box.innerHTML = rows.map((r, i) =>
      '<div class="lok-st-row" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
        '<span class="lok-st-n" style="font-size:12px;color:' + (r.n < 1 ? '#B0006A;font-weight:700' : '#6E6A85') + ';width:100%;">' + (r.n < 1 && !r.label ? 'Sold out' : '<b style="font-weight:600;">' + r.n + '</b> ' + (r.label ? chEsc(r.label) : 'in stock')) + '</span>' +
        '<button type="button" class="lok-st-sold" data-st="-1" data-i="' + i + '"' + (r.n < 1 ? ' disabled' : '') + ' style="' + btn + 'flex:1 1 0;border:1px solid #45415A;background:#fff;color:#45415A;' + (r.n < 1 ? 'opacity:.45;cursor:default;' : '') + '">Sold 1</button>' +
        '<button type="button" class="lok-st-made" data-st="1" data-i="' + i + '" style="' + btn + 'flex:1 1 0;border:1px solid #45415A;background:#fff;color:#45415A;">Made 1 more</button>' +
      '</div>' +
      (r.sub && box._open && box._open.i === i
        ? '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px 0 4px;">' +
            '<span style="font-size:14px;color:#6E6A85;width:100%;">' + (box._open.d < 0 ? 'Sold which ' : 'Made which ') + chEsc(String(r.subName || 'one').toLowerCase()) + '?</span>' +
            r.sub.map((c, ci) => {
              const off = box._open.d < 0 && c.n < 1;
              return '<button type="button" data-sq="' + ci + '"' + (off ? ' disabled' : '') + ' style="' + btn + 'border:1px solid #E7E1F3;background:#fff;color:#45415A;' + (off ? 'opacity:.45;cursor:default;' : '') + '">' + chEsc(c.label) + ' · ' + c.n + '</button>';
            }).join('') +
            '<button type="button" data-sq-x="1" style="' + btn + 'border:0;background:none;color:#6E6A85;text-decoration:underline;">Cancel</button>' +
          '</div>'
        : '')).join('') +
      (waiting ? '<div style="font-size:12px;color:#6E6A85;">Saved on this phone. It updates your page when the signal is back.</div>' : '');
    box.querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const i = Number(b.getAttribute('data-i')), r = rows[i], d = Number(b.getAttribute('data-st'));
      if (r.sub) { box._open = (box._open && box._open.i === i && box._open.d === d) ? null : { i, d }; paintStockBox(box, p); return; }
      tapStock(p, r.label, d);
    }));
    box.querySelectorAll('[data-sq]').forEach((b) => b.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      const o = box._open; if (!o) return;
      const r = rows[o.i], c = r.sub[Number(b.getAttribute('data-sq'))];
      box._open = null;
      tapStock(p, r.label, o.d, c.label);
    }));
    box.querySelectorAll('[data-sq-x]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); box._open = null; paintStockBox(box, p); }));
  };

  const paintStockBadges = () => {
    document.querySelectorAll('[data-field="lok-stock-tap"]').forEach((box) => {
      const p = products.find((x) => String(x.id) === box.getAttribute('data-pid'));
      if (p) paintStockBox(box, p);
    });
  };

  // #173c "Fill from link": read the store page's preview tags (OG / JSON-LD
  // Product) through the link-fetch route and fill whatever is still EMPTY —
  // name, description, price — plus the cover photo via the normal upload
  // path. Never overwrites what the vendor typed. Not offered for etsy.com
  // (Etsy forbids reading its pages; the route refuses too). Featured-plan
  // perk for now (featured-first rollout) — one flag to widen.
  const isEtsyHost = (u) => { try { return /(^|\.)etsy\.com$/i.test(new URL(u).hostname); } catch (e) { return false; } };
  const fillEligible = (u) => !!(window.LokaliSupabaseAPI?.capabilities?.linkFetch && _isFeaturedPlan && isValidBuyUrl(u) && !isEtsyHost(u));
  const fillFromBuyLink = async () => {
    const url = readBuyUrl();
    const btn = document.getElementById('lok-product-buy-fill');
    const hint = document.getElementById('lok-product-buy-hint');
    if (!fillEligible(url) || !btn) return;
    const SAPI = window.LokaliSupabaseAPI;
    btn.disabled = true; btn.textContent = 'Reading the page…';
    const say = (t, bad) => { if (hint) { hint.textContent = t; hint.style.color = bad ? '#B0006A' : '#17634A'; } };
    try {
      const res = await SAPI.media.preview(url);
      const d = res && res.data;
      if (!res || res.error || !d) { say('Could not read that page. Fill in the details yourself.', true); return; }
      let filled = [];
      const nameEl = el.fieldName();
      if (nameEl && !nameEl.value.trim() && d.title) { nameEl.value = d.title; filled.push('name'); }
      const descEl = el.fieldDescription();
      if (descEl && !descEl.value.trim() && d.description) { descEl.value = d.description; filled.push('description'); }
      const priceEl = el.fieldPrice();
      if (priceEl && d.price != null && !String(priceEl.value || '').trim()) {
        priceEl.value = String(d.price);
        const q = el.fieldQuoteBased();
        if (q && q.checked) { q.checked = false; q.dispatchEvent(new Event('change', { bubbles: true })); }
        filled.push('price');
      }
      if (d.image) {
        const cap = _maxProductPhotos || 1;
        const room = editingId ? true : (_pendingGalleryPhotos.length < cap);
        if (room) {
          btn.textContent = 'Copying the photo…';
          const f = await SAPI.media.fetchImage(d.image);
          if (f && !f.error && f.data) {
            const up = await window.LokaliAPI.products.uploadProductImage(f.data);
            const purl = up && !up.error && up.data ? (up.data.url || up.data.image_url) : null;
            if (purl) {
              if (editingId) {
                const r2 = await window.LokaliAPI.products.addPhoto(editingId, purl, _galleryPhotos.length);
                if (!r2 || !r2.error) { filled.push('photo'); await renderGallery(editingId); await syncCoverFromGallery(); }
              } else {
                _pendingGalleryPhotos.push({ url: purl }); filled.push('photo'); renderGallery(null); draftSaveSoon();
              }
            }
          }
        }
      }
      say(filled.length ? 'Filled in: ' + filled.join(', ') + '. Check the wording, then save.' : 'Nothing new to fill in from that page.', !filled.length);
    } catch (e) {
      say('Could not read that page. Fill in the details yourself.', true);
    } finally {
      btn.disabled = false; btn.textContent = 'Fill from link';
    }
  };
  const buyInput = () => { buyHost(); return document.getElementById('lok-product-buy-input'); };
  const readBuyUrl = () => (buyInput()?.value || '').trim();
  const setBuyUrl = (v) => { const inp = buyInput(); if (inp) inp.value = v || ''; markBuyValidity(); };

  // ---------------------------------------------------------------------------
  // Per-product photo gallery (Pro & Featured). Self-mounting — no Webflow edits.
  // Photos attach to a saved product id, so the gallery only enables in edit mode.
  // ---------------------------------------------------------------------------
  let _galleryBusy = false;

  const photoUrl = (u) => {
    if (!u) return '';
    const s = String(u).trim();
    // This value is interpolated into innerHTML below — block javascript:/data:
    // schemes, protocol-relative //host, and chars that break out of the src="".
    if (!s || /[\s"'<>`\\]/.test(s) || /^(?:javascript|data|vbscript):/i.test(s)) return '';
    if (s.indexOf('http://') === 0 || s.indexOf('https://') === 0) return s;
    if (s.indexOf('//') === 0) return '';
    // A leading-slash relative path is a legacy Xano-era upload that can no
    // longer resolve (XANO-DECOMM 2026-07-24) — show nothing rather than a
    // broken-host URL. Live rows store full Supabase/CDN URLs (handled above).
    if (s.indexOf('/') === 0) return '';
    return s;
  };

  const galleryHost = () => {
    let host = document.getElementById('lok-product-gallery');
    if (host) return host;
    const anchorEl = el.imgPlaceholder() || el.imgThumb() || el.imgInput();
    if (!anchorEl) return null;
    // Mount the gallery right after the "Product image" section so Photos lead the
    // form. That section sits ABOVE the form grid, so the host never becomes a grid
    // item (which would break field placement). Fall back to after the grid.
    let wrap = anchorEl;
    while (wrap && !/product image/i.test(wrap.textContent || '')) wrap = wrap.parentElement;
    if (!wrap) wrap = anchorEl.closest('.w-layout-grid') || anchorEl.closest('[class*="grid"]') ||
      anchorEl.closest('.w-form, .form-field, [class*="image"], [class*="upload"]') || anchorEl.parentElement;
    host = document.createElement('div');
    // white-space:normal is load-bearing: the dashboard container
    // (.container-11) sets white-space:nowrap page-wide. Native Webflow
    // blocks carry their own styles, but injected divs INHERIT it — the
    // free-plan gallery hint rendered as one long unwrapped line and
    // .form-view's overflow:hidden clipped it mid-sentence (vendor
    // onboarding, 2026-08-18). Same guard on the video host above.
    host.id = 'lok-product-gallery';
    host.style.cssText = 'margin-top:16px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;white-space:normal;';
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = 'image/*';
    fileInput.id = 'lok-product-gallery-input';
    fileInput.style.display = 'none';
    fileInput.addEventListener('change', onGalleryFile);
    host.appendChild(fileInput);
    const body = document.createElement('div');
    body.id = 'lok-product-gallery-body';
    host.appendChild(body);
    if (wrap && wrap.parentElement) wrap.parentElement.insertBefore(host, wrap.nextSibling);
    else (anchorEl.parentElement || document.body).appendChild(host);
    return host;
  };

  const galleryInput = () => document.getElementById('lok-product-gallery-input');

  let _galleryPhotos = [];
  // Add-mode staging: photos uploaded to storage but not yet attached (a brand-new
  // product has no id until it's saved). On Save the product is created, then each
  // of these is attached to its id — so vendors add photos while creating an item
  // exactly like when editing, with no "save first, then reopen" step.
  let _pendingGalleryPhotos = [];
  // #136: labels suggested while CREATING this product. There is no product id
  // yet at suggest time, so the suggestion row is stored with none — and
  // approval then has nothing to tag. Held here until the save gives us an id.
  let _pendingSubcatLabels = [];

  const _pendingPhotoDel = new Set(); // photos waiting out their 8-second Undo (save-and-undo step 1)
  const renderGallery = async (productId) => {
    const host = galleryHost();
    if (!host) return;
    const body = document.getElementById('lok-product-gallery-body');
    if (!body) return;

    // the organised form already titles this section; the inline heading is for the un-organised layout
    const title = (window.LokaliListingUI && window.LokaliListingUI.organize ? '' : '<div style="font-size:14px;line-height:1.45;font-weight:600;letter-spacing:.02em;color:#45415A;margin-bottom:8px;">Photos</div>') +
      '<a href="/vendor-resources/product-photo-guide" target="_blank" rel="noopener" ' +
      'style="display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;color:#45415A;text-decoration:none;margin:-2px 0 12px;">' +
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" style="flex-shrink:0;"><circle cx="12" cy="12" r="9" stroke="#45415A" stroke-width="2"/><path d="M12 11v5M12 8h.01" stroke="#45415A" stroke-width="2" stroke-linecap="round"/></svg>' +
      'Photo size &amp; tips guide</a>';

    // Locked: plan allows a single photo per listing (no plan does since 2026-09-20)
    if (!_hasGallery) {
      body.innerHTML = title +
        '<div style="color:#45415A;font-size:14px;line-height:1.5;">' +
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" fill="currentColor" aria-hidden="true" focusable="false" style="width:1em;height:1em;vertical-align:-.125em;flex-shrink:0;"><path d="M144 144l0 48 160 0 0-48c0-44.2-35.8-80-80-80s-80 35.8-80 80zM80 192l0-48C80 64.5 144.5 0 224 0s144 64.5 144 144l0 48 16 0c35.3 0 64 28.7 64 64l0 192c0 35.3-28.7 64-64 64L64 512c-35.3 0-64-28.7-64-64L0 256c0-35.3 28.7-64 64-64l16 0z"/></svg> Add <strong>more photos</strong> with Pro &amp; Featured: 5 photos per' +
        ' listing on Pro, 10 on Featured, so customers see more before they buy.</div>';
      // #149: Free vendors still have a card crop to control (their standalone
      // image). Same WYSIWYG preview; drag persists on release in edit mode.
      _coverViews = [];
      renderCoverPreview(body, _mainImageUrl, true);
      return;
    }
    // New product (no id yet): stage photos in the browser — they attach to the
    // product on Save, so vendors add photos while creating, not after.
    if (productId == null) {
      renderPendingGallery(body, title);
      return;
    }

    body.innerHTML = title + '<div style="font-size:14px;line-height:1.45;color:#6E6A85;">Loading photos…</div>';
    const res = await window.LokaliAPI.products.listPhotos(productId);
    if (res.error) {
      body.innerHTML = title + '<div style="font-size:14px;line-height:1.45;color:#B0006A;">Couldn’t load your photos. Refresh to try again.</div>';
      return;
    }
    const raw = res.data;
    _galleryPhotos = (Array.isArray(raw) ? raw : (raw?.items || raw?.records || raw?.data || []))
      .filter(p => p && p.is_active !== false && !_pendingPhotoDel.has(String(p.id)))
      .sort((a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999));
    // Legacy cover (2026-09-22): a listing made while its plan allowed ONE photo has
    // its photo as the standalone image_url and no gallery row. Register that photo
    // as gallery photo 1 before anything else happens, so a newly added photo sits
    // BESIDE it instead of replacing it (syncCoverFromGallery makes photo 1 the cover).
    if (editingId !== productId) return; // a slower response for another item must not land here
    if (!_galleryPhotos.length && !_skipLegacySeed) {
      const legacy = _mainImageUrl || (products.find(x => x.id === productId) || {}).image_url || null;
      if (legacy && /^https:\/\//.test(legacy)) {
        const seeded = await window.LokaliAPI.products.addPhoto(productId, legacy, 0);
        if (seeded && !seeded.error && seeded.data) _galleryPhotos = [Object.assign({ image_url: legacy, sort_order: 0 }, seeded.data)];
      }
    }

    const cap = _maxProductPhotos || 1;
    const count = _galleryPhotos.length;
    const items = _galleryPhotos.map((p, i) => ({ url: photoUrl(p.image_url), key: String(p.id), i }));
    const list = renderPhotoRows(body, title, items, cap, {
      pending: false,
      onAdd: () => { const gi = galleryInput(); if (gi) gi.click(); },
      onRemove: (i) => { const p = _galleryPhotos[i]; if (p) deleteGalleryPhoto(p.id); },
      onMove: (i, dir) => { const p = _galleryPhotos[i]; if (p) moveGalleryPhoto(p.id, dir); },
      onMakeCover: (i) => { const p = _galleryPhotos[i]; if (p) moveGalleryPhotoTo(p.id, 0); },
      onReplace: (i, btn) => pickPhotoFile(async (file) => {
        const p = _galleryPhotos[i];
        if (!p || _galleryBusy) return;
        _galleryBusy = true;
        if (btn) { btn.textContent = 'Uploading…'; btn.disabled = true; }
        try {
          const up = await window.LokaliAPI.products.uploadProductImage(file);
          if (up.error) throw new Error(up.error);
          const url = up.data?.url || up.data?.image_url || null;
          if (!url) throw new Error('Upload returned no URL');
          const res = await window.LokaliAPI.products.updatePhoto(p.id, { image_url: url });
          if (res && res.error) throw new Error(res.error);
        } catch (e) {
          alert('That photo didn’t upload. Try a smaller JPG or PNG, or try again in a minute.');
        } finally {
          _galleryBusy = false;
          await renderGallery(editingId);
          if (i === 0) await syncCoverFromGallery();
        }
      })
    });
    // Set image src via property (never interpolate the uploaded URL into an
    // attribute string) so a crafted image_url can't inject markup.
    // #149: the cover thumb is the focal-point drag surface (writes the LISTING's
    // image_focus, the value the public cards read).
    _coverViews = [];
    wireCoverFocusDrag(body.querySelector('img[data-photo-idx="0"]'), true);
    renderCoverPreview(body, _galleryPhotos.length ? photoUrl(_galleryPhotos[0].image_url) : null, true);
    // F 2026-11-21 ("Focal point: all of them"): photos 2+ get a "Center photo"
    // button in their row (was a corner button on the picture). Saves straight
    // away through the photo row's own columns.
    body.querySelectorAll('img[data-photo-idx]').forEach((im) => {
      const i = parseInt(im.getAttribute('data-photo-idx'), 10);
      const gp = _galleryPhotos[i];
      if (!gp || i === 0 || gp.id == null) return;
      const posOf = (r) => (r.image_focus_x != null && r.image_focus_y != null) ? (r.image_focus_x + '% ' + r.image_focus_y + '%') : 'center';
      im.style.objectPosition = posOf(gp);
      const FP = window.LokaliFocusPicker;
      const slot = list && list.querySelector('[data-pr-center="' + i + '"]');
      if (!FP || !slot) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'lok-pr-link';
      b.textContent = 'Center photo';
      b.setAttribute('aria-label', 'Center photo ' + (i + 1));
      b.setAttribute('data-center-photo', String(gp.id));
      b.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        FP.open({
          url: photoUrl(gp.image_url), x: gp.image_focus_x, y: gp.image_focus_y,
          shapes: ['card', 'square'], title: 'Center photo ' + (i + 1),
          onSave: async (x, y) => {
            const S = window.LokaliSupabaseAPI;
            if (!S || !S.photos || !S.photos.setFocus) return false;
            const r = await S.photos.setFocus('product', gp.id, x, y);
            if (r && r.error) return false;
            gp.image_focus_x = x; gp.image_focus_y = y;
            im.style.objectPosition = posOf(gp);
            return true;
          }
        });
      });
      slot.appendChild(b);
    });
  };

  // ---- Photo rows (F 2026-12-02 "I like A"; drawing docs/design/photo-strip-2026-12) ----
  // One row per photo: the picture on the left, every choice a labeled button,
  // nothing on top of the picture (the AI info switch used to cover the remove
  // button). lokali-ai-info.js fills each row's [data-lk-ai-slot] with a
  // "Made with AI" tick box. "N of M photos" stays in the first line: the form
  // header's counter reads it (lcPhotoCap).
  const PR_CSS =
    '.lok-pr-head{font-size:14px;line-height:1.45;color:#6E6A85;margin:0 0 10px;white-space:normal}' +
    '.lok-pr-list{display:flex;flex-direction:column;gap:0;border-top:1px solid #E7E1F3;max-width:560px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;white-space:normal}' +
    '.lok-pr{border:0;border-bottom:1px solid #E7E1F3;border-radius:0;padding:12px 0;display:grid;grid-template-columns:84px minmax(0,1fr);gap:10px;background:#fff;max-width:560px}' +
    '.lok-pr.lok-pr-mvon{grid-template-columns:84px minmax(0,1fr) 44px}' +
    '.lok-pr-th{width:84px;height:84px;border-radius:10px;overflow:hidden;background:#F7F6FC}' +
    '.lok-pr-th img{width:100%;height:100%;object-fit:cover;display:block}' +
    '.lok-pr-top{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;min-height:24px}' +
    '.lok-pr-nm{font-size:16px;font-weight:700;color:#45415A}' +
    '.lok-pr-pill{font-size:12px;font-weight:700;color:#6E6A85;background:#fff;border:1px solid #E7E1F3;border-radius:999px;padding:2px 8px;white-space:nowrap}' +
    '.lok-pr-hint{font-size:12px;line-height:1.4;color:#6E6A85;margin-top:4px}' +
    '.lok-pr-link{border:0;background:none;color:#45415A;text-decoration:underline;text-decoration-color:#C9C2DA;text-underline-offset:3px;font:600 14px/1.2 "Plus Jakarta Sans",system-ui,sans-serif;padding:12px 6px;margin:-12px -6px;cursor:pointer;min-height:44px}' +
    '.lok-pr-link:focus-visible,.lok-pr button:focus-visible{outline:2px solid #9478DC;outline-offset:2px}' +
    '.lok-pr-mv{display:flex;flex-direction:column;gap:6px}' +
    '.lok-pr-mv button{width:44px;height:44px;border-radius:10px;border:1px solid #E7E1F3;background:#fff;color:#45415A;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}' +
    '.lok-pr-mv button:disabled{color:#CFC9DC;cursor:default}' +
    '.lok-pr-bt{grid-column:1/-1;display:flex;gap:8px}' +
    '.lok-pr-bt button{flex:1;height:44px;border-radius:12px;border:1px solid #45415A;background:#fff;color:#45415A;font:600 14px "Plus Jakarta Sans",system-ui,sans-serif;display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;padding:0 8px}' +
    '.lok-pr-bt button.lok-pr-rm{background:#fff;border-color:#E7E1F3;color:#B0006A}' +
    '.lok-pr-bt button:disabled{opacity:.6;cursor:progress}' +
    '.lok-pr-bt svg{width:15px;height:15px;flex:none}' +
    '.lok-pr-ai{grid-column:1/-1;border-top:1px solid #E7E1F3}' +
    '.lok-pr-ai:empty{display:none}' +
    '.lok-pr-add{width:100%;max-width:560px;height:56px;margin-top:12px;border-radius:14px;border:1.5px dashed #CFC4E6;background:#fff;color:#45415A;font:700 16px "Plus Jakarta Sans",system-ui,sans-serif;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer}' +
    '.lok-pr-add b{font-size:22px;font-weight:500;line-height:1}' +
    '.lok-pr-more{font-size:12px;color:#6E6A85;text-align:center;max-width:560px}' +
    '.lok-pr-note{margin-top:10px;max-width:560px;background:#E6EFFB;color:#1D4E9E;border-radius:12px;padding:10px 12px;font-size:12px;line-height:1.45;white-space:normal}';
  const PR_ICON = {
    rep: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4v6h6"/><path d="M20 20v-6h-6"/><path d="M20 10A8 8 0 0 0 6 6L4 10"/><path d="M4 14a8 8 0 0 0 14 4l2-4"/></svg>',
    rm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/></svg>',
    up: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>',
    dn: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'
  };
  const prPlanName = () => (_isFeaturedPlan ? 'Featured' : (_isProPlan ? 'Pro' : 'Free'));
  // A one-off file picker (Replace photo). Created inside the tap so iOS opens it.
  const pickPhotoFile = (cb) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;';
    inp.addEventListener('change', () => {
      const f = inp.files && inp.files[0];
      inp.remove();
      if (f && f.type.indexOf('image/') === 0) cb(f);
    });
    document.body.appendChild(inp);
    inp.click();
  };
  const renderPhotoRows = (body, title, items, cap, h) => {
    if (!document.getElementById('lok-pr-css')) {
      const st = document.createElement('style'); st.id = 'lok-pr-css'; st.textContent = PR_CSS;
      document.head.appendChild(st);
    }
    const count = items.length;
    const idxAttr = h.pending ? 'data-pending-idx' : 'data-photo-idx';
    const mv = count >= 3;
    let html = title +
      '<div class="lok-pr-head">' + count + ' of ' + cap + ' photos · the first photo is your cover, the one shoppers see first.</div>' +
      '<div class="lok-pr-list">';
    items.forEach((it, i) => {
      html += '<div class="lok-pr' + (mv ? ' lok-pr-mvon' : '') + '" data-lk-ai-row>' +
        '<div class="lok-pr-th"><img ' + idxAttr + '="' + i + '" alt="' + (i === 0 ? 'Cover photo' : 'Photo ' + (i + 1)) + '"></div>' +
        '<div>' +
          (i === 0
            ? '<div class="lok-pr-top"><span class="lok-pr-nm">Cover</span><span class="lok-pr-pill">Shoppers see this first</span></div>' +
              '<div class="lok-pr-hint">Drag the picture to choose what shows on your card.</div>'
            : '<div class="lok-pr-top"><span class="lok-pr-nm">Photo ' + (i + 1) + '</span>' +
              '<button type="button" class="lok-pr-link" data-pr-cover="' + i + '">Make cover</button></div>' +
              '<div data-pr-center="' + i + '"></div>') +
        '</div>' +
        (mv ? '<div class="lok-pr-mv">' +
          '<button type="button" data-pr-move="' + i + '" data-dir="-1" aria-label="Move photo ' + (i + 1) + ' up"' + (i === 0 ? ' disabled' : '') + '>' + PR_ICON.up + '</button>' +
          '<button type="button" data-pr-move="' + i + '" data-dir="1" aria-label="Move photo ' + (i + 1) + ' down"' + (i === count - 1 ? ' disabled' : '') + '>' + PR_ICON.dn + '</button>' +
          '</div>' : '') +
        '<div class="lok-pr-bt">' +
          '<button type="button" data-pr-rep="' + i + '">' + PR_ICON.rep + 'Replace photo</button>' +
          '<button type="button" class="lok-pr-rm" data-pr-rm="' + i + '">' + PR_ICON.rm + 'Remove</button>' +
        '</div>' +
        '<div class="lok-pr-ai" data-lk-ai-slot></div>' +
      '</div>';
    });
    if (count < cap) {
      html += '<button type="button" id="lok-gallery-add" class="lok-pr-add"><b aria-hidden="true">+</b>Add photo</button>';
      if (count > 0) {
        const left = cap - count;
        html += '<div class="lok-pr-more">' + left + ' more photo' + (left === 1 ? '' : 's') + ' fit on ' + prPlanName() + '.</div>';
      }
    }
    html += '</div>';
    if (count >= cap && count > 0) {
      const up = _isFeaturedPlan ? '' : (_isProPlan ? ' Need more? Featured has 10.' : ' Need more? Pro has 5.');
      html += '<div class="lok-pr-note">' + (cap === 1 ? 'Your photo is in use.' : 'All ' + cap + ' photos are in use.') +
        ' Tap “Replace photo” to swap one.' + up + '</div>';
    }
    if (h.pending) {
      html += '<div class="lok-pr-hint" style="margin-top:10px;max-width:560px;">' +
        (count ? 'These photos are added to your product when you hit Save.' : 'Add up to ' + cap + ' photos. They’re saved with your product.') + '</div>';
    }
    body.innerHTML = html;
    body.querySelectorAll('img[' + idxAttr + ']').forEach((im) => {
      const it = items[parseInt(im.getAttribute(idxAttr), 10)];
      if (it && it.url) im.src = it.url;
    });
    const addBtn = document.getElementById('lok-gallery-add');
    if (addBtn) addBtn.addEventListener('click', () => h.onAdd());
    body.querySelectorAll('[data-pr-rm]').forEach((b) => b.addEventListener('click', () => h.onRemove(parseInt(b.getAttribute('data-pr-rm'), 10))));
    body.querySelectorAll('[data-pr-rep]').forEach((b) => b.addEventListener('click', () => h.onReplace(parseInt(b.getAttribute('data-pr-rep'), 10), b)));
    body.querySelectorAll('[data-pr-cover]').forEach((b) => b.addEventListener('click', () => h.onMakeCover(parseInt(b.getAttribute('data-pr-cover'), 10))));
    body.querySelectorAll('[data-pr-move]').forEach((b) => b.addEventListener('click', () => {
      if (b.disabled) return;
      h.onMove(parseInt(b.getAttribute('data-pr-move'), 10), parseInt(b.getAttribute('data-dir'), 10));
    }));
    return body.querySelector('.lok-pr-list');
  };

  // Add-mode gallery: renders the staged (not-yet-attached) photos. Add uploads to
  // storage and pushes here; remove/reorder/replace are local array ops; the first
  // photo is the cover. All of these attach to the product on Save (see handleSave).
  const renderPendingGallery = (body, title) => {
    const cap = _maxProductPhotos || 1;
    const items = _pendingGalleryPhotos.map((p, i) => ({ url: photoUrl(p.url), i }));
    const reorder = (i, j) => {
      if (j < 0 || j >= _pendingGalleryPhotos.length || i === j) return;
      const [m] = _pendingGalleryPhotos.splice(i, 1);
      _pendingGalleryPhotos.splice(j, 0, m);
      renderGallery(null);
      draftSaveSoon();
    };
    renderPhotoRows(body, title, items, cap, {
      pending: true,
      onAdd: () => { const gi = galleryInput(); if (gi) gi.click(); },
      onRemove: (i) => { _pendingGalleryPhotos.splice(i, 1); renderGallery(null); draftSaveSoon(); },
      onMove: (i, dir) => reorder(i, i + dir),
      onMakeCover: (i) => reorder(i, 0),
      onReplace: (i, btn) => pickPhotoFile(async (file) => {
        if (_galleryBusy || !_pendingGalleryPhotos[i]) return;
        _galleryBusy = true;
        if (btn) { btn.textContent = 'Uploading…'; btn.disabled = true; }
        try {
          const up = await window.LokaliAPI.products.uploadProductImage(file);
          if (up.error) throw new Error(up.error);
          const url = up.data?.url || up.data?.image_url || null;
          if (!url) throw new Error('Upload returned no URL');
          _pendingGalleryPhotos[i] = { url };
        } catch (e) {
          alert('That photo didn’t upload. Try a smaller JPG or PNG, or try again in a minute.');
        } finally {
          _galleryBusy = false;
          renderGallery(null);
          draftSaveNow();
        }
      })
    });
    _coverViews = [];
    wireCoverFocusDrag(body.querySelector('img[data-pending-idx="0"]'), false);
    renderCoverPreview(body, _pendingGalleryPhotos.length ? photoUrl(_pendingGalleryPhotos[0].url) : null, false);
  };

  // "Make cover": move a photo straight to the front (one write per changed row).
  const moveGalleryPhotoTo = async (photoId, to) => {
    if (_galleryBusy || !editingId) return;
    const i = _galleryPhotos.findIndex((p) => String(p.id) === String(photoId));
    if (i < 0 || to < 0 || to >= _galleryPhotos.length || i === to) return;
    _galleryBusy = true;
    const reordered = [..._galleryPhotos];
    const [moved] = reordered.splice(i, 1);
    reordered.splice(to, 0, moved);
    try {
      const updates = reordered
        .map((p, idx) => ({ p, idx }))
        .filter(({ p, idx }) => p.sort_order !== idx)
        .map(({ p, idx }) => window.LokaliAPI.products.updatePhoto(p.id, { sort_order: idx }));
      const results = await Promise.all(updates);
      const failed = results.find((r) => r && r.error);
      if (failed) alert('Could not change the cover: ' + failed.error);
    } catch (e) {
      alert('Could not change the cover. Please try again.');
    } finally {
      _galleryBusy = false;
      await renderGallery(editingId);
      await syncCoverFromGallery();
    }
  };

  const moveGalleryPhoto = async (photoId, dir) => {
    if (_galleryBusy || !editingId) return;
    const i = _galleryPhotos.findIndex((p) => String(p.id) === String(photoId));
    const j = i + dir;
    if (i < 0 || j < 0 || j >= _galleryPhotos.length) return;
    _galleryBusy = true;
    const reordered = [..._galleryPhotos];
    const [moved] = reordered.splice(i, 1);
    reordered.splice(j, 0, moved);
    try {
      const updates = reordered
        .map((p, idx) => ({ p, idx }))
        .filter(({ p, idx }) => p.sort_order !== idx)
        .map(({ p, idx }) => window.LokaliAPI.products.updatePhoto(p.id, { sort_order: idx }));
      const results = await Promise.all(updates);
      const failed = results.find((r) => r && r.error);
      if (failed) alert('Could not reorder photos: ' + failed.error);
    } catch (e) {
      alert('Could not reorder photos. Please try again.');
    } finally {
      _galleryBusy = false;
      await renderGallery(editingId);
      await syncCoverFromGallery();
    }
  };

  const onGalleryFile = async () => {
    const gi = galleryInput();
    const file = gi?.files?.[0];
    if (!file || _galleryBusy) { if (gi) gi.value = ''; return; }
    if (file.type.indexOf('image/') !== 0) { if (gi) gi.value = ''; return; }

    // Add mode (no product id yet): upload to storage and stage locally — the
    // photo attaches to the product on Save. No addPhoto call (nothing to attach to).
    if (!editingId) {
      const cap = _maxProductPhotos || 1;
      if (_pendingGalleryPhotos.length >= cap) { if (gi) gi.value = ''; return; }
      _galleryBusy = true;
      const addBtn0 = document.getElementById('lok-gallery-add');
      if (addBtn0) { addBtn0.textContent = '…'; addBtn0.style.pointerEvents = 'none'; }
      try {
        const up = await window.LokaliAPI.products.uploadProductImage(file);
        if (up.error) throw new Error(up.error);
        const pp = up.data?.path || up.data?.image_path || null;
        const purl = up.data?.url || up.data?.image_url || null;
        if (!purl) throw new Error('Upload returned no URL');
        _pendingGalleryPhotos.push({ url: purl });
      } catch (e) {
        alert('Photo upload failed. Please try again.');
      } finally {
        _galleryBusy = false;
        if (gi) gi.value = '';
        renderGallery(null);
        draftSaveNow();   // the photo is uploaded: keep it even if the tab dies now
      }
      return;
    }

    _galleryBusy = true;
    const addBtn = document.getElementById('lok-gallery-add');
    if (addBtn) { addBtn.textContent = '…'; addBtn.style.pointerEvents = 'none'; }
    try {
      const up = await window.LokaliAPI.products.uploadProductImage(file);
      if (up.error) throw new Error(up.error);
      const p = up.data?.path || up.data?.image_path || null;
      const url = up.data?.url || up.data?.image_url || null;
      if (!url) throw new Error('Upload returned no URL');
      const sort = _galleryPhotos.length;
      const res = await window.LokaliAPI.products.addPhoto(editingId, url, sort);
      if (res.error) {
        if (res.data?.error_code === 'PRODUCT_PHOTO_LIMIT_REACHED' || /PHOTO_LIMIT/i.test(String(res.error))) {
          alert('You’ve reached the photo limit for this product on your current plan.');
        } else {
          console.warn('[photo] add failed', res.error); alert('That photo didn\u2019t upload. Try a smaller JPG or PNG, or try again in a minute.');
        }
      }
    } catch (e) {
      alert('Photo upload failed. Please try again.');
    } finally {
      _galleryBusy = false;
      if (gi) gi.value = '';
      await renderGallery(editingId);
      await syncCoverFromGallery();
    }
  };

  // Save-and-undo step 1 (F 2026-11-23): no browser pop-up. The photo leaves the
  // strip at once and a 'Photo removed. Undo' message shows for 8 seconds; the
  // real delete runs only after that. Without the shared helper, the old ask.
  const deleteGalleryPhoto = async (photoId) => {
    if (!photoId || _galleryBusy) return;
    if (window.LokaliUndo && editingId != null) {
      const listingId = editingId, pid = String(photoId);
      _pendingPhotoDel.add(pid);
      _skipLegacySeed = true;
      try { await renderGallery(listingId); } finally { _skipLegacySeed = false; }
      window.LokaliUndo.show({
        text: 'Photo removed',
        onUndo: async () => { _pendingPhotoDel.delete(pid); if (editingId === listingId) await renderGallery(listingId); },
        onCommit: async () => {
          try {
            const res = await window.LokaliAPI.products.deletePhoto(photoId);
            if (res && res.error) alert('Could not remove photo: ' + res.error);
          } catch (e) { alert('Could not remove photo. Please try again.'); }
          _pendingPhotoDel.delete(pid);
          if (editingId === listingId) {
            _skipLegacySeed = true; _mainImageUrl = null;
            try { await renderGallery(listingId); } finally { _skipLegacySeed = false; }
            await syncCoverFromGallery();
          }
        }
      });
      return;
    }
    if (!confirm('Remove this photo from this listing?')) return;
    _galleryBusy = true;
    try {
      const res = await window.LokaliAPI.products.deletePhoto(photoId);
      if (res.error) alert('Could not remove photo: ' + res.error);
    } catch (e) {
      alert('Could not remove photo. Please try again.');
    } finally {
      _galleryBusy = false;
      // Removing the LAST photo must not re-seed it from the old cover.
      _skipLegacySeed = true; _mainImageUrl = null;
      try { await renderGallery(editingId); } finally { _skipLegacySeed = false; }
      await syncCoverFromGallery();
    }
  };

  // After a user gallery action, the first photo becomes the cover. Persist it
  // immediately so the card/listing thumbnail updates without waiting for Save,
  // reusing the SAME full payload Save sends (the legacy API's PATCH required all fields,
  // and this matches existing save behavior — no field is dropped). Only runs
  // after add/delete/reorder, never on initial open, so a legacy cover is safe.
  const syncCoverFromGallery = async () => {
    if (!_hasGallery || !editingId) return;
    const prod = products.find(p => p.id === editingId);
    const desired = _galleryPhotos.length ? _galleryPhotos[0].image_url : null;
    if (prod && prod.image_url === desired) return;
    // #149: a DIFFERENT photo is becoming the cover — the old focal point was
    // chosen for the old photo, so reset to centered. buildPayload() below
    // reads _imgFocus, so the null rides the same autosave write.
    _imgFocus = null;
    const payload = buildPayload(desired);
    // Same checks as the Save button: a form Save would block (cleared price
    // with quote unchecked) must not be committed live by a photo action. The
    // photo change stays local; the explicit Save persists it once fixed.
    var invalid = validate(payload);
    if (invalid) { showError(invalid); return; }
    // #96-LISTING: the cover autosave must never commit a Specialty the vendor
    // is still deciding on (or revert one from a stale local row) — only the
    // explicit Save persists the tag.
    delete payload.subcategory;
    delete payload.lead_time;   // #78: same reason — only explicit Save persists it
    delete payload.artist_id; delete payload.medium; delete payload.dimensions; // GALLERY: same
    const res = await window.LokaliAPI.products.update(editingId, payload);
    if (res && !res.error && prod) prod.image_url = desired;
  };

  const buildPayload = (imageUrl) => {
    const isQuote = el.fieldQuoteBased()?.checked;

    const payload = {
      product_name:        el.fieldName()?.value.trim(),
      product_description: el.fieldDescription()?.value.trim() || null,
      category_id:         parseInt(el.fieldCategory()?.value) || null,
      price:               isQuote ? null : shownFromTyped(priceFromInput(el.fieldPrice()?.value)),
      stock_quantity:      (() => {
        const v = el.fieldStock()?.value;
        if (v === '' || v == null) return null;
        const n = parseInt(v, 10);
        return isNaN(n) ? null : n;
      })(),
      image_url:           imageUrl,
      image_focus_x:       _imgFocus ? _imgFocus.x : null,   // #149
      image_focus_y:       _imgFocus ? _imgFocus.y : null,
      is_custom:           el.fieldCustom()?.checked || false,
      turnaround_days:     (() => {
        const v = el.fieldTurnaround()?.value;
        if (v === '' || v == null) return null;
        const n = parseInt(v, 10);
        return isNaN(n) ? null : n;
      })(),
      is_quote_based:      isQuote,
      is_active:           el.fieldIsActive()?.checked !== false,
      shipping_offered:    (!noShipNow() && el.fieldShipping()?.checked) || false, // no shipping for food
      pickup_only:         el.fieldPickupOnly()?.checked || false,
      delivery_offered:    el.fieldDelivery()?.checked || false,
    };

    // Showcase video: '' clears it, a valid URL sets it. Omit an invalid-but-nonempty
    // value so background autosaves don't fail — the explicit Save blocks it via validate().
    const vurl = readVideoUrl();
    if (vurl === '' || isValidVideoUrl(vurl)) payload.video_url = vurl;
    // #172 Buy link: same shape — '' clears (sent as NULL: the SQL shape check
    // rejects an empty string), a valid https link sets it, an invalid one is
    // omitted so background autosaves never fail; explicit Save blocks it.
    // #205 shipping price: '' clears (null), a valid amount sets it, an invalid
    // one is omitted (same autosave-safe shape as the Buy link).
    // FOOD TAX: sent only once the question is on the page (card storefronts),
    // so a form that never showed it cannot wipe an earlier answer.
    if (document.getElementById('lok-product-taxkind')) payload.tax_kind = _taxKind;
    if (shipPriceInput()) {
      const sc = readShipCents();
      if (sc !== undefined) payload.shipping_cents = sc;
    }
    if (_buyUiMounted) {
      const burl = readBuyUrl();
      if (burl === '') payload.buy_url = null;
      else if (isValidBuyUrl(burl)) payload.buy_url = burl;
    }

    // #96-LISTING — only when the selector actually mounted; otherwise the key
    // is omitted and the saved value is left alone.
    if (_subcatUiMounted) payload.subcategory = _selectedSubcat;
    // #78: only send the key once the box is really on the page, so a form that
    // never mounted it can't null out a saved lead time.
    if (_leadUiMounted) payload.lead_time = _leadTime;
    // GALLERY: only sent when the fields are on screen, so every other storefront's
    // save never names these columns (they may not exist before the patch).
    // GALLERY PAGE SETUP: with the 2026-11-21 patch the database keeps artist_id
    // (the main collection) in step with product_collections, so it is not sent.
    if (_galFieldsMounted) { if (!_galV2) payload.artist_id = _galArtistId; payload.medium = _galMedium; payload.dimensions = _galDimensions; }
    // Selling 2026-12: choices only once the editor is on screen (same rule as above).
    if (_choicesUiMounted) payload.choices = cleanChoices();

    // WHO COVERS THE FEES: what was typed rides along as keep_price (payload.price is
    // already the raised price). Off, or a Shopify-synced listing: the field is not sent.
    if (feeOn()) payload.keep_price = isQuote ? null : (priceFromInput(el.fieldPrice()?.value) || null);
    return payload;
  };

  const validate = (payload) => {
    if (!payload.product_name)  return 'Please enter a product name.';
    if (!payload.product_description) return 'Please enter a product description.';
    if (!payload.is_quote_based) {
      const p = payload.price;
      if (p == null || p <= 0) return 'Please enter a valid price, or check "Price on request".';
    }
    if (readVideoUrl() && !isValidVideoUrl(readVideoUrl()))
      return 'Your video link must be a YouTube or Vimeo URL (or leave it blank).';
    if (readBuyUrl() && !isValidBuyUrl(readBuyUrl()))
      return 'Your buy link must be a full https:// address with no spaces (or leave it blank).';
    const chErr = validateChoices(); // Selling 2026-12
    if (chErr) return chErr;
    return null;
  };

  // #142: deterministic save-button content — Font Awesome Free floppy-disk
  // (CC BY 4.0) inline SVG + Plus Jakarta Sans ALL-CAPS label. Painted at
  // init AND from handleSave's finally: the "Saving…" swap wipes the button's
  // children, so the old static <img> icon never survived the first save.
  const SAVE_ICON_SVG =
    '<svg viewBox="0 0 448 512" aria-hidden="true" style="width:15px;height:15px;fill:currentColor;display:block;flex:0 0 auto;">' +
    '<path d="M64 32C28.7 32 0 60.7 0 96V416c0 35.3 28.7 64 64 64H384c35.3 0 64-28.7 64-64V173.3c0-17-6.7-33.3-18.7-45.3L352 50.7C340 38.7 323.7 32 306.7 32H64zm0 96c0-17.7 14.3-32 32-32H288c17.7 0 32 14.3 32 32v64c0 17.7-14.3 32-32 32H96c-17.7 0-32-14.3-32-32V128zM224 288a64 64 0 1 1 0 128 64 64 0 1 1 0-128z"/></svg>';
  const paintSaveBtn = (btn) => {
    if (!btn) return;
    btn.innerHTML = SAVE_ICON_SVG + '<span>Save listing</span>'; // save-and-undo step 4: one clear 'Save listing'
    btn.style.fontFamily = "'Plus Jakarta Sans',system-ui,sans-serif";
    btn.style.display = 'flex';
    btn.style.alignItems = 'center';
    btn.style.gap = '8px';
  };

  const handleSave = async () => {
    if (saveInProgress) return;
    saveInProgress = true;
    clearError();

    const saveBtn = el.saveBtn();
    if (saveBtn) {
      const cs = window.getComputedStyle(saveBtn);
      saveBtn.style.fontSize = cs.fontSize;
      saveBtn.style.fontWeight = cs.fontWeight;
      saveBtn.style.fontFamily = cs.fontFamily;
      saveBtn.style.lineHeight = cs.lineHeight;
      saveBtn.style.letterSpacing = cs.letterSpacing;
      saveBtn.setAttribute('aria-busy', 'true');
      saveBtn.textContent = 'Saving\u2026';
      saveBtn.style.pointerEvents = 'none';
      saveBtn.style.cursor = 'wait';
      saveBtn.style.backgroundColor = '#D4BFF9';
    }

    try {
      let imageUrl;

      // Validate the typed fields FIRST: a failed save must not upload a photo
      // (Zoom Drain 2026-11-06 left two orphaned storage objects this way).
      // validate() never reads image_url, so a null cover is fine here.
      const preError = validate(buildPayload(null));
      if (preError) {
        showError(preError);
        return;
      }

      const imgFile = el.imgInput()?.files?.[0];

      if (imgFile) {
        // Products upload through the PRODUCT uploader — the services one filed
        // the file under the {vendorId}/service/ storage path.
        const uploadRes = await window.LokaliAPI.products.uploadProductImage(imgFile);
        if (uploadRes.error) { console.warn('[photo] upload failed', uploadRes.error); throw new Error('That photo didn\u2019t upload. Try a smaller JPG or PNG, or try again in a minute.'); }
        // Supabase storage returns a full public URL; the old Xano path-concat
        // fallback is gone (XANO-DECOMM 2026-07-24).
        imageUrl = uploadRes.data?.url || uploadRes.data?.image_url || null;
      } else if (imageRemoved) {
        imageUrl = null;
      } else if (editingId) {
        const existing = products.find(p => p.id === editingId);
        imageUrl = existing?.image_url ?? null;
      } else {
        imageUrl = null;
      }

      // Unified photos (Pro/Featured): the gallery is the cover source — the first
      // photo becomes the card/listing thumbnail. The standalone image field is hidden.
      // Edit mode reads the attached gallery; add mode reads ONLY the staged photos
      // (gated on editingId since 2026-09-01 — the attached list belongs to the
      // last-edited product and must never become a NEW product's cover).
      if (_hasGallery) {
        if (editingId && Array.isArray(_galleryPhotos) && _galleryPhotos.length) {
          imageUrl = _galleryPhotos[0].image_url || imageUrl;
        } else if (!editingId && _pendingGalleryPhotos.length) {
          imageUrl = _pendingGalleryPhotos[0].url || imageUrl;
        }
      }

      const payload = buildPayload(imageUrl);
      const validationError = validate(payload);
      if (validationError) {
        showError(validationError);
        return;
      }

      let result;
      if (editingId) {
        // Edits deliberately OMIT sort_order — the saved slot is preserved.
        result = await window.LokaliAPI.products.update(editingId, payload);
      } else {
        // #94 — the "buried new product" fix. buildPayload never set sort_order,
        // and products.sort_order had no DB default, so every new product was
        // NULL → sorted DEAD LAST on the public page (order is sort_order ASC
        // NULLs LAST) — structurally invisible behind the "Show all" fold.
        // Policy (Francesca 2026-07-21): new items go to the TOP, min-1, same
        // as services. Negative values are expected; drag re-normalizes.
        payload.sort_order = topProductSortOrder();
        result = await window.LokaliAPI.products.create(payload);
      }

      if (result.error) {
        if (result.data?.error_code === 'PRODUCT_LIMIT_REACHED') {
          throw new Error('You\'ve reached your product limit. Upgrade your plan to add more.');
        }
        throw new Error(result.error);
      }

      // Add-mode staging: the product now exists, so everything we staged while
      // it had no id gets attached to it here.
      const newId = editingId ? null
        : (result.data?.id ?? result.data?.product?.id
           ?? (Array.isArray(result.data?.records) ? result.data.records[0]?.id : null) ?? null);

      // Photos. First staged photo is already the cover (set above).
      // Every plan attaches its staged photos (the DB cap trigger is the limit).
      // Was gated on _isProPlan from the Free = 1 photo era: after the 2026-09-20
      // cap change (Free 2 / Pro 5 / Featured 10) a Free vendor could stage a
      // second photo, see '2 of 2', and lose it on Save (F, 2026-09-22).
      if (newId != null && _pendingGalleryPhotos.length) {
        for (let i = 0; i < _pendingGalleryPhotos.length; i++) {
          try { await window.LokaliAPI.products.addPhoto(newId, _pendingGalleryPhotos[i].url, i); } catch (e) {}
        }
      }
      _pendingGalleryPhotos = [];

      // #136: link any specialty suggested during creation to the product that
      // now exists, so approval tags it like any other. Without this the
      // suggestion keeps both listing ids NULL forever and an approved
      // specialty never reaches the profile — indistinguishable, from the
      // vendor's side, from being ignored (Nolasko, 2026-08-16).
      // Best-effort and swallowed: the save already succeeded, and the #137
      // bell tells them what to do if the tag does not land.
      if (newId != null && _pendingSubcatLabels.length) {
        // ⚠️ Deliberately does NOT require a bumped lokali-supabase-client.js.
        // That file's shipped pin is held back (its newer build also carries an
        // unshipped uploadImage rewrite), so this prefers the wrapper when it
        // exists and otherwise calls the RPC on the raw client — which
        // window.LokaliSupabase has exposed since well before the current pin.
        const sapi = window.LokaliSupabaseAPI;
        for (const lbl of _pendingSubcatLabels) {
          try {
            if (sapi?.subcategories?.attachSuggestion) {
              await sapi.subcategories.attachSuggestion(lbl, { products_id: newId });
            } else if (window.LokaliSupabase) {
              await window.LokaliSupabase.rpc('attach_subcategory_suggestion',
                { p_label: lbl, p_products_id: newId });
            }
          } catch (e) {}
        }
      }
      _pendingSubcatLabels = [];

      // GALLERY PAGE SETUP: which collections this listing sits in.
      const galPid = editingId != null ? editingId : newId;
      if (_galV2 && _galFieldsMounted && galPid != null) {
        const okLinks = await galSaveLinks(galPid, _galSel);
        if (!okLinks) _galNotice = 'Your listing saved, but its collections did not. Open it and try again.';
      }

      await loadData();
      showListView();

    } catch (err) {
      showError(err.message || 'That didn\u2019t save. Give it another try in a moment.');
    } finally {
      saveInProgress = false;
      if (saveBtn) {
        saveBtn.removeAttribute('aria-busy');
        saveBtn.style.fontSize = '';
        saveBtn.style.fontWeight = '';
        saveBtn.style.fontFamily = '';
        saveBtn.style.lineHeight = '';
        saveBtn.style.letterSpacing = '';
        saveBtn.style.pointerEvents = '';
        saveBtn.style.cursor = '';
        saveBtn.style.backgroundColor = '';
        paintSaveBtn(saveBtn); // restore icon + SAVE label (see #142 above)
      }
    }
  };

  // Trash: the old confirm promised a reversible deactivation but ran a real
  // DELETE (adapter -> supabase .delete(), no trigger intercepts). Honest
  // two-path dialog instead — primary = Deactivate (reversible, the same
  // is_active path as the form checkbox), secondary = permanent delete with
  // explicit can't-be-undone copy. Injected modal: role=dialog + aria-modal,
  // focus moved in on open / restored on close, Escape closes.
  function openTrashDialog(itemName) {
    return new Promise(function (resolve) {
      var prev = document.activeElement;
      var overlay = document.createElement('div');
      overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:9990;background:rgba(69,65,90,.35);display:flex;align-items:center;justify-content:center;padding:20px;'; overlay.classList.add('lok-dlg-ov');
      var card = document.createElement('div');
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-modal', 'true');
      card.setAttribute('aria-labelledby', 'lok-trash-title');
      card.classList.add('lok-dlg'); card.style.cssText = 'background:#fff;border-radius:20px;max-width:440px;width:100%;padding:22px 20px;box-sizing:border-box;font-family:"Plus Jakarta Sans",system-ui,sans-serif;box-shadow:0 12px 40px rgba(69,65,90,.22);';
      var btnBase = 'display:flex;align-items:center;justify-content:center;width:100%;min-height:44px;border-radius:10px;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer;';
      card.innerHTML =
        '<div id="lok-trash-title" style="font-size:16px;font-weight:700;color:#45415A;margin-bottom:6px;"></div>' +
        '<p style="font-size:14px;color:#6E6A85;line-height:1.5;margin:0 0 16px;">Hiding takes it off your public page. It moves to your Hidden list and you can bring it back anytime.</p>' +
        '<button type="button" data-trash-deactivate style="' + btnBase + 'border:1px solid #6002EE;background:#6002EE;color:#fff;margin-bottom:10px;">Hide it (keep it for later)</button>' +
        '<button type="button" data-trash-delete style="' + btnBase + 'border:1px solid #FDE6F2;background:#fff;color:#B0006A;margin-bottom:10px;">' + (window.LokaliUndo ? 'Delete it (you can undo for a few seconds)' : 'Delete permanently (can’t be undone)') + '</button>' +
        '<button type="button" data-trash-cancel style="' + btnBase + 'border:1px solid #E7E1F3;background:#fff;color:#6E6A85;">Cancel</button>';
      overlay.appendChild(card);
      // The name goes in as text, never markup.
      card.querySelector('#lok-trash-title').textContent = 'Remove “' + itemName + '”?';
      function close(choice) {
        document.removeEventListener('keydown', onKey, true);
        overlay.remove();
        if (prev && prev.focus) { try { prev.focus(); } catch (e) {} }
        resolve(choice);
      }
      function onKey(ev) {
        if (ev.key === 'Escape') { ev.preventDefault(); close(null); }
      }
      document.addEventListener('keydown', onKey, true);
      overlay.addEventListener('click', function (ev) { if (ev.target === overlay) close(null); });
      card.querySelector('[data-trash-deactivate]').addEventListener('click', function () { close('deactivate'); });
      card.querySelector('[data-trash-delete]').addEventListener('click', function () { close('delete'); });
      card.querySelector('[data-trash-cancel]').addEventListener('click', function () { close(null); });
      document.body.appendChild(overlay);
      card.querySelector('[data-trash-deactivate]').focus();
    });
  }

  const handleDeactivate = async (productId) => {
    const product = products.find(p => p.id === productId);
    const choice  = await openTrashDialog((product && product.product_name) || 'this product');
    if (!choice) return;

    // Save-and-undo step 4 (F 2026-11-23 'Yes, start step 4'): hiding happens at
    // once with Undo (shows it again); deleting takes it off the list at once and
    // only really deletes after the 8-second Undo runs out.
    if (window.LokaliUndo) {
      const item = products.find(x => x.id === productId);
      const label = (item && item.product_name) ? '\u201c' + item.product_name + '\u201d' : 'Your product';
      try {
        if (choice === 'delete') {
          const idx = products.indexOf(item);
          products = products.filter(x => x.id !== productId);
          renderList(); showListView();
          window.LokaliUndo.show({
            text: label + ' deleted',
            onUndo: () => { if (item) { products.splice(Math.max(0, idx), 0, item); renderList(); } },
            onCommit: async () => {
              try {
                const r = await window.LokaliAPI.products.delete(productId);
                if (r && r.error) showError('That didn\u2019t delete. Try again in a minute.');
              } catch (e) { showError('That didn\u2019t delete. Try again in a minute.'); }
              try { await loadData(); } catch (e) {}
            }
          });
          return;
        }
        const r = await window.LokaliAPI.products.update(productId, { is_active: false });
        if (r.error) throw new Error(r.error);
        await loadData();
        showListView();
        window.LokaliUndo.show({
          text: label + ' hidden. It\u2019s in your Hidden list.',
          onUndo: async () => {
            const r2 = await window.LokaliAPI.products.update(productId, { is_active: true });
            if (r2 && r2.error) showError('That didn\u2019t show it again. Try from your Hidden list.');
            try { await loadData(); } catch (e) {}
          }
        });
      } catch (err) {
        showError(err.message || 'Could not update product. Please try again.');
      }
      return;
    }

    try {
      const result = choice === 'delete'
        ? await window.LokaliAPI.products.delete(productId)
        : await window.LokaliAPI.products.update(productId, { is_active: false });
      if (result.error) throw new Error(result.error);
      await loadData();
      showListView();
    } catch (err) {
      showError(err.message || 'Could not update product. Please try again.');
    }
  };

  const onDragStart = (e) => {
    const sortVal = el.sortSelect()?.value;
    if (sortVal && sortVal !== 'custom') {
      e.preventDefault();
      return;
    }
    dragSrc = e.currentTarget;
    setTimeout(() => dragSrc?.classList.add('product-card--dragging'), 0);
    e.dataTransfer.effectAllowed = 'move';
  };

  const onDragEnd = () => {
    el.stack()?.querySelectorAll(STACK_CARD_SEL).forEach(c => {
      c.classList.remove('product-card--dragging', 'product-card--drag-over');
    });
    fixLastCard();
    persistSortOrder();
  };

  const onDragOver = (e) => {
    e.preventDefault();
    const target = e.currentTarget;
    if (!target || target === dragSrc) return;

    el.stack()?.querySelectorAll(STACK_CARD_SEL).forEach(c =>
      c.classList.remove('product-card--drag-over')
    );
    target.classList.add('product-card--drag-over');

    const rect = target.getBoundingClientRect();
    const mid  = rect.top + rect.height / 2;
    el.stack()?.insertBefore(dragSrc, e.clientY < mid ? target : target.nextSibling);
  };

  const onDrop = (e) => e.preventDefault();

  // #94 — new products enter at min-1 (TOP of the vendor's arrangement); see
  // the create branch above for the full why. Mirrors services' helper.
  const topProductSortOrder = () => {
    let min = 1;
    for (const p of products) {
      const n = Number(p.sort_order);
      if (!isNaN(n) && n < min) min = n;
    }
    return min - 1;
  };

  const persistSortOrder = async () => {
    // #94 guard: only the Custom view may write sort_order — a view-sorted
    // DOM arrangement must never overwrite the curated public order.
    var sortSel = el.sortSelect();
    if (normalizeSortValue(sortSel && sortSel.value) !== 'custom') return;
    const cards = el.stack()?.querySelectorAll(STACK_CARD_SEL);
    if (!cards || !cards.length) return;

    const updates = [...cards]
      .map((card, index) => ({
        id:         parseInt(card.dataset.productId),
        sort_order: index,
      }))
      .filter(o => !isNaN(o.id));

    // Sync the in-memory rows immediately — topProductSortOrder and the Custom
    // view read products[].sort_order, so a stale value misplaces later items.
    // A failed persist reloads server truth below.
    updates.forEach(function (o) {
      for (var k = 0; k < products.length; k++) {
        if (String(products[k].id) === String(o.id)) { products[k].sort_order = o.sort_order; break; }
      }
    });
    products.sort(function (a, b) {
      return (a.sort_order != null ? a.sort_order : 9999) - (b.sort_order != null ? b.sort_order : 9999);
    });

    try {
      var results = await Promise.all(
        updates.map(o =>
          window.LokaliAPI.products.update(o.id, { sort_order: o.sort_order })
        )
      );
      // The adapter resolves { error } envelopes instead of throwing — a
      // silently-failed persist would revert the public order on next load.
      for (var i = 0; i < results.length; i++) {
        if (results[i] && results[i].error) throw new Error(String(results[i].error));
      }
    } catch (err) {
      console.error('[ProductsPage] Reorder error:', err);
      alert('Couldn’t save your new order. Please try again.');
      try { await loadData(); } catch (e) {}
    }
  };

  // ---------------------------------------------------------------------------
  // #173: IMPORT FROM A SPREADSHEET (Etsy "Currently for sale listings" export,
  // a Shopify products export, or any CSV with title/description/price/quantity
  // columns). Featured-plan perk (featured-first rollout; Featured is also the
  // uncapped plan, so the plan-cap question never arises). Everything runs in
  // the browser: the file never leaves the page. Selected rows become DRAFT
  // products (is_active=false) through the normal create path, so the vendor
  // finishes photos, Specialty, pickup/delivery and the Buy link on each, then
  // switches it on. No SQL, no server route, no Etsy API: this is the vendor's
  // own export of their own content. Photos are NOT imported (Etsy CDN links
  // rot and are not ours to fetch); the dialog says so.
  // ---------------------------------------------------------------------------
  const CSV_MAX_BYTES = 8 * 1024 * 1024;
  const CSV_MAX_ROWS = 500;
  const CSV_TITLE_MAX = 140;   // Etsy's own title limit

  // RFC 4180: quoted fields, doubled quotes, embedded newlines, CRLF, BOM.
  function parseCsv(text) {
    const rows = []; let row = []; let field = ''; let inQ = false;
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (inQ) {
        if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false; }
        else field += c;
      } else if (c === '"') { inQ = true; }
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(field); field = ''; rows.push(row); row = [];
      } else { field += c; }
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter(r => r.some(v => String(v).trim() !== ''));
  }

  const csvColumns = (headers) => {
    const norm = headers.map(h => String(h || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
    const find = (...names) => { for (const n of names) { const i = norm.indexOf(n); if (i >= 0) return i; } return -1; };
    return {
      title: find('title', 'name', 'product_name', 'product', 'item', 'item_name'),
      desc:  find('description', 'product_description', 'body_html', 'body', 'details'),
      price: find('price', 'variant_price', 'unit_price', 'amount'),
      qty:   find('quantity', 'stock_quantity', 'stock', 'qty', 'inventory', 'variant_inventory_qty'),
      handle: find('handle', 'url_handle', 'slug'),                  // Shopify: the product URL path
      images: norm.map((h, i) => (/^(image_?\d*|image_src|images?|photo_?\d*|image_url)$/.test(h) ? i : -1)).filter(i => i >= 0),
      // Which export is this? Drives the buy-link recipe + the store prompt.
      platform: norm.indexOf('handle') >= 0 ? 'shopify' : (norm.indexOf('image1') >= 0 && norm.indexOf('currency_code') >= 0) ? 'etsy' : 'generic',
    };
  };

  // #173b: buy links straight from the export. Shopify rows carry the product
  // handle → exact URL once the vendor gives the store address. Etsy's export
  // has NO listing URL, so the link opens the vendor's own shop SEARCHED for the
  // exact title (lands on the listing in practice; the vendor can swap in the
  // exact link later). Both inputs are sanitized to a strict charset before
  // they touch a URL, and the result is re-checked against the same https-only
  // shape the Buy link field enforces.
  const IMPORT_STORE_KEY = 'lok_import_store_v1';
  const cleanEtsyShop = (v) => String(v || '').trim().replace(/^https?:\/\/(www\.)?etsy\.com\/shop\//i, '').replace(/[/?#].*$/, '').replace(/[^A-Za-z0-9]/g, '').slice(0, 40);
  const cleanShopifyDomain = (v) => String(v || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, '').replace(/[^a-z0-9.-]/g, '').slice(0, 120);
  const importBuyUrl = (platform, store, it) => {
    let u = '';
    if (platform === 'etsy' && store) u = 'https://www.etsy.com/shop/' + store + '/search?search_query=' + encodeURIComponent(it.title);
    else if (platform === 'shopify' && store && it.handle) u = 'https://' + store + '/products/' + encodeURIComponent(it.handle);
    return isValidBuyUrl(u) ? u : '';
  };
  const readImportStore = (platform) => { try { return (JSON.parse(localStorage.getItem(IMPORT_STORE_KEY) || '{}') || {})[platform] || ''; } catch (e) { return ''; } };
  const saveImportStore = (platform, v) => { try { const o = JSON.parse(localStorage.getItem(IMPORT_STORE_KEY) || '{}') || {}; o[platform] = v; localStorage.setItem(IMPORT_STORE_KEY, JSON.stringify(o)); } catch (e) {} };

  // Shopify exports HTML descriptions; Etsy exports plain text. Flatten either.
  const csvPlainText = (v) => {
    let t = String(v == null ? '' : v);
    if (/<[a-z][\s\S]*>/i.test(t)) {
      t = t.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h[1-6])>/gi, '\n').replace(/<[^>]+>/g, '');
      const ta = document.createElement('textarea'); ta.innerHTML = t; t = ta.value;
    }
    return t.replace(/\r\n?/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  };
  const csvPrice = (v) => {
    const n = Number(String(v == null ? '' : v).replace(/[^0-9.\-]/g, ''));
    return (isFinite(n) && n > 0) ? Math.round(n * 100) / 100 : null;
  };
  const csvQty = (v) => {
    const n = parseInt(String(v == null ? '' : v).replace(/[^0-9\-]/g, ''), 10);
    return isNaN(n) ? null : Math.max(0, n);
  };
  const csvTitleKey = (t) => String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();

  // Rows → import candidates. Continuation rows (Shopify variants/images carry
  // a blank title) are skipped; duplicates of an existing product, or of an
  // earlier row, are flagged and unticked by default.
  const csvToItems = (rows) => {
    if (!rows.length) return { error: 'That file looks empty.' };
    const cols = csvColumns(rows[0]);
    if (cols.title < 0) return { error: 'We couldn\u2019t find your product names in that file. Make sure one column is headed Title or Name (Etsy files already are), then upload it again.' };
    const seen = new Set(products.map(p => csvTitleKey(p.product_name)));
    const items = [];
    for (let r = 1; r < rows.length && items.length < CSV_MAX_ROWS; r++) {
      const row = rows[r];
      const title = String(row[cols.title] || '').replace(/\s+/g, ' ').trim().slice(0, CSV_TITLE_MAX);
      if (!title) continue;
      const key = csvTitleKey(title);
      const dup = seen.has(key);
      seen.add(key);
      const images = cols.images.map(ci => String(row[ci] || '').trim()).filter(u => /^https:\/\/\S+$/.test(u));
      items.push({
        title,
        desc:  cols.desc  >= 0 ? csvPlainText(row[cols.desc]) : '',
        price: cols.price >= 0 ? csvPrice(row[cols.price]) : null,
        qty:   cols.qty   >= 0 ? csvQty(row[cols.qty]) : null,
        handle: cols.handle >= 0 ? String(row[cols.handle] || '').trim().replace(/[^A-Za-z0-9._-]/g, '').slice(0, 200) : '',
        images,      // display-only thumbnails now; the #173c photo-copy route consumes these later
        dup,
        checked: !dup,
      });
    }
    if (!items.length) return { error: 'No rows with a title were found in that file.' };
    return { items, truncated: rows.length - 1 > CSV_MAX_ROWS, platform: cols.platform };
  };

  function openImportDialog(items, fileName, truncated, platform) {
    return new Promise(function (resolve) {
      var prev = document.activeElement;
      var overlay = document.createElement('div');
      overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:9990;background:rgba(69,65,90,.35);display:flex;align-items:center;justify-content:center;padding:20px;'; overlay.classList.add('lok-dlg-ov');
      var card = document.createElement('div');
      card.setAttribute('role', 'dialog');
      card.setAttribute('aria-modal', 'true');
      card.setAttribute('aria-labelledby', 'lok-import-title');
      card.classList.add('lok-dlg'); card.style.cssText = 'background:#fff;border-radius:20px;max-width:760px;width:100%;max-height:88vh;display:flex;flex-direction:column;padding:22px 20px;box-sizing:border-box;font-family:"Plus Jakarta Sans",system-ui,sans-serif;box-shadow:0 12px 40px rgba(69,65,90,.22);';
      var btnBase = 'display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border-radius:10px;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer;';
      var newCount = items.filter(function (it) { return !it.dup; }).length;
      var dupCount = items.length - newCount;
      card.innerHTML =
        '<div id="lok-import-title" style="font-size:19px;font-weight:800;color:#45415A;margin-bottom:4px;">Import products from a spreadsheet</div>' +
        '<p data-import-sub style="font-size:14px;color:#6E6A85;line-height:1.5;margin:0 0 12px;"></p>' +
        '<p style="font-size:14px;line-height:1.45;color:#6E6A85;margin:-6px 0 12px;"><a href="/vendor-resources/import-guide" target="_blank" rel="noopener" style="color:#45415A;font-weight:600;text-decoration:none;">How importing works</a> (opens the guide in a new tab)</p>' +
        (platform === 'etsy' || platform === 'shopify'
          ? '<div style="margin:0 0 12px;">' +
              '<label for="lok-import-store" style="display:block;font-size:12px;line-height:1.45;font-weight:600;color:#45415A;margin-bottom:5px;">' +
                (platform === 'etsy' ? 'Your Etsy shop name <span style="font-weight:500;color:#6E6A85;">(the part after etsy.com/shop/) · adds a "Buy on Etsy" link to every item</span>'
                                     : 'Your store address <span style="font-weight:500;color:#6E6A85;">(for example, mystore.com) · adds the exact product link to every item</span>') +
              '</label>' +
              '<input id="lok-import-store" type="text" autocomplete="off" spellcheck="false" placeholder="' + (platform === 'etsy' ? 'MyShopName' : 'mystore.com') + '" style="width:100%;max-width:360px;box-sizing:border-box;padding:9px 12px;border:1px solid #E7E1F3;border-radius:10px;font-size:14px;font-family:inherit;color:#45415A;background:#fff;" />' +
            '</div>'
          : '') +
        '<div style="display:flex;gap:14px;align-items:center;font-size:14px;line-height:1.45;color:#6E6A85;margin-bottom:8px;">' +
          '<button type="button" data-import-all style="background:none;border:0;padding:0;color:#45415A;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer;">Select all new</button>' +
          '<button type="button" data-import-none style="background:none;border:0;padding:0;color:#45415A;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer;">Select none</button>' +
          '<span data-import-count style="margin-left:auto;"></span></div>' +
        '<div style="flex:1 1 auto;min-height:0;overflow:auto;border:1px solid #E7E1F3;border-radius:10px;">' +
          '<table style="width:100%;border-collapse:collapse;font-size:14px;color:#45415A;">' +
            '<thead><tr style="position:sticky;top:0;background:#F7F6FC;">' +
              '<th style="width:36px;padding:9px 10px;"></th>' +
              '<th style="width:44px;padding:9px 6px;"></th>' +
              '<th style="text-align:left;padding:9px 10px;font-weight:600;color:#45415A;">Title</th>' +
              '<th style="text-align:right;padding:9px 10px;font-weight:600;color:#45415A;white-space:nowrap;">Price</th>' +
              '<th style="text-align:right;padding:9px 10px;font-weight:600;color:#45415A;white-space:nowrap;">Qty</th>' +
              '<th style="text-align:left;padding:9px 10px;font-weight:600;color:#45415A;">Status</th>' +
            '</tr></thead><tbody data-import-rows></tbody></table></div>' +
        '<p style="font-size:12px;color:#6E6A85;line-height:1.5;margin:12px 0 0;">Imported items go <strong>live on your storefront</strong> as soon as their photos are copied in (up to your plan\u2019s limit per item), marked as shipping. Open any item later to add a Specialty, pickup or delivery, or a friendlier title.</p>' +
        '<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:14px;">' +
          '<button type="button" data-import-cancel style="' + btnBase + 'border:1px solid #E7E1F3;background:#fff;color:#6E6A85;">Cancel</button>' +
          '<button type="button" data-import-go style="' + btnBase + 'border:1px solid #6002EE;background:#6002EE;color:#fff;"></button>' +
        '</div>';
      overlay.appendChild(card);
      // Vendor-supplied strings go in as TEXT, never markup.
      card.querySelector('[data-import-sub]').textContent =
        fileName + ' · ' + items.length + ' item' + (items.length === 1 ? '' : 's') +
        (dupCount ? ' · ' + dupCount + ' already listed (unticked)' : '') +
        (truncated ? ' · only the first ' + CSV_MAX_ROWS + ' rows are shown' : '');
      var tbody = card.querySelector('[data-import-rows]');
      items.forEach(function (it, i) {
        var tr = document.createElement('tr');
        tr.style.cssText = 'border-top:1px solid #E7E1F3;' + (it.dup ? 'color:#6E6A85;' : '');
        var tdC = document.createElement('td'); tdC.style.cssText = 'padding:8px 10px;text-align:center;';
        var cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = it.checked; cb.setAttribute('aria-label', 'Import ' + it.title);
        cb.addEventListener('change', function () { it.checked = cb.checked; updateCount(); });
        tdC.appendChild(cb);
        // Thumbnail = the export's first photo, DISPLAYED only (an <img> may show a
        // cross-site image; nothing is fetched or stored). src set as a property.
        var tdI = document.createElement('td'); tdI.style.cssText = 'padding:6px 6px;';
        if (it.images && it.images[0]) {
          var im = document.createElement('img');
          im.src = it.images[0]; im.alt = ''; im.loading = 'lazy'; im.referrerPolicy = 'no-referrer';
          im.style.cssText = 'width:36px;height:36px;object-fit:cover;border-radius:7px;background:#F6F4FA;display:block;';
          im.addEventListener('error', function () { im.style.visibility = 'hidden'; });
          tdI.appendChild(im);
        }
        var tdT = document.createElement('td'); tdT.style.cssText = 'padding:8px 10px;max-width:380px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;'; tdT.textContent = it.title; tdT.title = it.title;
        var tdP = document.createElement('td'); tdP.style.cssText = 'padding:8px 10px;text-align:right;white-space:nowrap;'; tdP.textContent = it.price == null ? 'Quote' : '$' + it.price;
        var tdQ = document.createElement('td'); tdQ.style.cssText = 'padding:8px 10px;text-align:right;'; tdQ.textContent = it.qty == null ? '' : String(it.qty);
        var tdS = document.createElement('td'); tdS.style.cssText = 'padding:8px 10px;white-space:nowrap;font-size:12px;';
        var chip = document.createElement('span');
        chip.style.cssText = it.dup
          ? 'display:inline-block;padding:2px 9px;border-radius:999px;background:#fff;border:1px solid #E7E1F3;color:#6E6A85;font-weight:600;'
          : 'display:inline-block;padding:2px 9px;border-radius:999px;background:#fff;border:1px solid #E7E1F3;color:#6E6A85;font-weight:600;'; // v6: plain tags for both
        chip.textContent = it.dup ? 'Already listed' : 'New';
        tdS.appendChild(chip);
        var linkChip = document.createElement('span');
        linkChip.setAttribute('data-import-linkchip', '1');
        linkChip.style.cssText = 'display:none;margin-left:6px;padding:2px 9px;border-radius:999px;background:#fff;border:1px solid #E7E1F3;color:#6E6A85;font-weight:600;';
        linkChip.textContent = 'Buy link';
        tdS.appendChild(linkChip);
        tr.appendChild(tdC); tr.appendChild(tdI); tr.appendChild(tdT); tr.appendChild(tdP); tr.appendChild(tdQ); tr.appendChild(tdS);
        tbody.appendChild(tr);
      });
      var goBtn = card.querySelector('[data-import-go]');
      var storeInp = card.querySelector('#lok-import-store');
      function storeValue() {
        if (!storeInp) return '';
        return platform === 'etsy' ? cleanEtsyShop(storeInp.value) : cleanShopifyDomain(storeInp.value);
      }
      function refreshLinks() {
        var store = storeValue();
        tbody.querySelectorAll('[data-import-linkchip]').forEach(function (c, i) {
          c.style.display = importBuyUrl(platform, store, items[i]) ? 'inline-block' : 'none';
        });
      }
      if (storeInp) { storeInp.value = readImportStore(platform); storeInp.addEventListener('input', refreshLinks); }
      function selected() { return items.filter(function (it) { return it.checked; }); }
      function updateCount() {
        var n = selected().length;
        card.querySelector('[data-import-count]').textContent = n + ' selected';
        goBtn.textContent = n ? 'Import ' + n + ' product' + (n === 1 ? '' : 's') : 'Nothing selected';
        goBtn.disabled = !n; goBtn.style.opacity = n ? '1' : '.55';
      }
      updateCount();
      refreshLinks();
      function close(choice) {
        document.removeEventListener('keydown', onKey, true);
        overlay.remove();
        if (prev && prev.focus) { try { prev.focus(); } catch (e) {} }
        resolve(choice);
      }
      function onKey(ev) { if (ev.key === 'Escape' && !goBtn.dataset.busy) { ev.preventDefault(); close(null); } }
      document.addEventListener('keydown', onKey, true);
      overlay.addEventListener('click', function (ev) { if (ev.target === overlay && !goBtn.dataset.busy) close(null); });
      card.querySelector('[data-import-all]').addEventListener('click', function () {
        items.forEach(function (it) { it.checked = !it.dup; });
        tbody.querySelectorAll('input[type="checkbox"]').forEach(function (c, i) { c.checked = items[i].checked; });
        updateCount();
      });
      card.querySelector('[data-import-none]').addEventListener('click', function () {
        items.forEach(function (it) { it.checked = false; });
        tbody.querySelectorAll('input[type="checkbox"]').forEach(function (c) { c.checked = false; });
        updateCount();
      });
      card.querySelector('[data-import-cancel]').addEventListener('click', function () { if (!goBtn.dataset.busy) close(null); });
      goBtn.addEventListener('click', function () {
        var list = selected(); if (!list.length) return;
        // The dialog stays up as the progress surface; close() is called by the runner.
        goBtn.dataset.busy = '1'; goBtn.disabled = true; goBtn.style.opacity = '.7';
        card.querySelector('[data-import-cancel]').disabled = true;
        var store = storeValue(); if (storeInp) saveImportStore(platform, store);
        resolve({ items: list, store: store, progress: function (done, total, note) { goBtn.textContent = 'Importing ' + (done + 1) + ' of ' + total + (note ? ' · ' + note : '') + '…'; }, close: function () { close(null); } });
      });
      document.body.appendChild(overlay);
      goBtn.focus();
    });
  }

  // #173c: copy the export's photos into the new draft. The server only fetches
  // the bytes (link-fetch route); the upload + product_photos rows happen HERE
  // as the signed-in vendor, exactly like a picked file — so the plan photo cap
  // trigger and the re-encode apply. Best-effort: a failed photo never fails
  // the import. Returns how many landed.
  const importPhotosFor = async (newId, images, cap, note) => {
    const SAPI = window.LokaliSupabaseAPI;
    if (newId == null || !images || !images.length || !SAPI || !SAPI.media || !(SAPI.capabilities && SAPI.capabilities.linkFetch)) return 0;
    const urls = [];
    const wanted = images.slice(0, Math.max(1, cap));
    for (let k = 0; k < wanted.length; k++) {
      note('photo ' + (k + 1) + ' of ' + wanted.length);
      try {
        const f = await SAPI.media.fetchImage(wanted[k]);
        if (!f || f.error || !f.data) continue;
        const up = await window.LokaliAPI.products.uploadProductImage(f.data);
        if (!up || up.error) continue;
        const url = (up.data && (up.data.url || up.data.image_url)) || null;
        if (url) urls.push(url);
      } catch (e) {}
    }
    for (let k = 0; k < urls.length; k++) {
      try { await window.LokaliAPI.products.addPhoto(newId, urls[k], k); } catch (e) {}
    }
    if (urls.length) { try { await window.LokaliAPI.products.update(newId, { image_url: urls[0] }); } catch (e) {} }
    return urls.length;
  };

  const runImport = async (list, progress, platform, store) => {
    // Preserve the sheet's order and put the batch on TOP (same policy as a
    // single new product): first row gets the smallest sort_order.
    const start = topProductSortOrder() - (list.length - 1);
    let done = 0, failed = null, photos = 0, live = 0;
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      progress(i, list.length);
      const payload = {
        product_name: it.title,
        product_description: it.desc || '',
        price: it.price != null ? shownFromTyped(it.price) : it.price,   // dollars, the column's unit (see formatPrice); raised when customers cover fees
        ...(feeOn() && it.price > 0 ? { keep_price: it.price } : {}),
        is_quote_based: it.price == null,
        stock_quantity: it.qty,
        is_active: false,           // created off, switched on below once its photos are in (F 2026-09-13:
                                    // imports go live automatically; the two-step keeps a photo-less item
                                    // out of the storefront and the Worker's ~4h HTML cache)
        shipping_offered: true,     // a shop export ships by definition; pickup/delivery stay unset
        pickup_only: false,
        delivery_offered: false,
        is_custom: false,
        sort_order: start + i,
      };
      const burl = importBuyUrl(platform, store, it);   // #173b: link from the export, or nothing
      if (burl) payload.buy_url = burl;
      let res;
      try { res = await window.LokaliAPI.products.create(payload); } catch (e) { res = { error: String(e && e.message || e) }; }
      if (!res || res.error) { failed = String((res && res.error) || 'Unknown error').replace(/^LOKALI_LIMIT_REACHED:\s*/, ''); break; }
      done++;
      const newId = res.data && (res.data.id != null ? res.data.id : (res.data.product && res.data.product.id));
      photos += await importPhotosFor(newId, it.images, _maxProductPhotos || 1, function (n) { progress(i, list.length, n); });
      // Go live. A refused activation (plan-cap guard, network) leaves the item
      // in the Inactive list rather than failing the whole import.
      try {
        // products.update, the same path the form + quick toggle use. (The adapter has
        // no products.setActive: that call threw, was swallowed here, and every
        // import since v1.4.413 stayed Inactive. Found 2026-09-21, Mia's Table.)
        const act = await window.LokaliAPI.products.update(newId, { is_active: true });
        if (act && !act.error) live++;
      } catch (e) {}
    }
    return { done, failed, photos, live };
  };

  const showImportSummary = (text, tone) => {
    var host = el.listView() || document.body;
    var old = document.getElementById('lok-import-summary'); if (old) old.remove();
    var box = document.createElement('div');
    box.id = 'lok-import-summary';
    box.setAttribute('role', 'status');
    box.style.cssText = 'margin:0 0 14px;padding:12px 14px;border-radius:10px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;font-size:14px;line-height:1.5;' +
      (tone === 'error' ? 'background:#FDE6F2;color:#B0006A;border:1px solid #FDE6F2;' : 'background:#fff;color:#17634A;border:1px solid #E7E1F3;');
    box.textContent = text;
    host.insertBefore(box, host.firstChild);
    setTimeout(function () { if (box.parentNode) box.remove(); }, 15000);
  };

  const openImportPicker = () => {
    var input = document.createElement('input');
    input.type = 'file'; input.accept = '.csv,text/csv,text/plain'; input.style.display = 'none';
    input.addEventListener('change', async function () {
      var file = input.files && input.files[0]; input.remove();
      if (!file) return;
      if (file.size > CSV_MAX_BYTES) { showImportSummary('That file is over 8 MB. Export just your current listings and try again.', 'error'); return; }
      var text;
      try { text = await file.text(); } catch (e) { showImportSummary('Could not read that file.', 'error'); return; }
      var parsed = csvToItems(parseCsv(text));
      if (parsed.error) { showImportSummary(parsed.error, 'error'); return; }
      var choice = await openImportDialog(parsed.items, file.name, parsed.truncated, parsed.platform);
      if (!choice) return;
      var out = await runImport(choice.items, choice.progress, parsed.platform, choice.store);
      choice.close();
      await loadData();
      var pill = (out.live ? el.pillActive() : el.pillInactive()); if (pill && out.done) { try { pill.click(); } catch (e) {} }
      var notLive = out.done - (out.live || 0);
      if (out.failed) { console.warn('[import] stopped', out.failed); showImportSummary('We added ' + out.done + ' of your ' + choice.items.length + ' products before we hit a bump. Those ' + out.done + ' are in your list. Try the rest again in a minute.', 'error'); }
      else showImportSummary('Imported ' + out.done + ' product' + (out.done === 1 ? '' : 's') + (out.photos ? ' and ' + out.photos + ' photo' + (out.photos === 1 ? '' : 's') : '') + (choice.store ? ', with buy links' : '') + '. ' + (out.live ? (out.live === out.done ? 'All are live on your storefront now' : out.live + ' are live on your storefront') : 'They are in your Inactive list') + (notLive && out.live ? '; ' + notLive + ' stayed in your Inactive list' : '') + '. Open any item to add a Specialty, pickup or delivery, or a friendlier title.', 'ok');
    });
    document.body.appendChild(input);
    input.click();
  };

  // Secondary button beside "Add product" — Featured plan only, self-removes
  // otherwise. Deliberately NOT a clone of the orange button (F 2026-09-12:
  // "I don't want two buttons of the same color", and the clone overflowed its
  // 140px min-width and got flung to the far edge by the header's
  // space-between). A quiet white button with a hairline border, violet on
  // hover, inserted BEFORE Add product with margin-left:auto so the pair sits
  // together on the right and the title keeps the left. Short label on phones.
  const ensureImportButton = () => {
    var existing = document.getElementById('lok-import-btn');
    if (!_isFeaturedPlan) { if (existing) existing.remove(); return; }
    if (existing) return;
    var add = el.addBtn(); if (!add || !add.parentNode) return;
    if (!document.getElementById('lok-import-css')) {
      var css = document.createElement('style');
      css.id = 'lok-import-css';
      css.textContent =
        // v6 look (2026-12-07): quiet 44px button with an ink edge; the help is a plain text link.
        '#lok-import-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;margin-left:auto;margin-right:12px;padding:0 16px;min-height:44px;box-sizing:border-box;border:1px solid #45415A;border-radius:12px;background:#fff;color:#45415A;font-family:"Plus Jakarta Sans",system-ui,sans-serif;font-size:16px;font-weight:600;line-height:1;cursor:pointer;white-space:nowrap;transition:background .15s;}' +
        '#lok-import-btn:hover{background:#F6F4FA;}' +
        '#lok-import-btn:focus-visible{outline:2px solid #9478DC;outline-offset:2px;}' +
        '#lok-import-btn svg{width:16px;height:16px;flex:0 0 auto;}' +
        '#lok-import-btn .lok-import-short{display:none;}' +
        '#lok-import-help{margin-left:auto;margin-right:14px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;font-size:14px;line-height:1.45;font-weight:600;color:#45415A;text-decoration:underline;text-decoration-color:#C9C2DA;text-underline-offset:3px;white-space:nowrap;display:inline-flex;align-items:center;min-height:44px;}' +
        '#lok-import-help:hover{text-decoration-color:#45415A;}' +
        'body.lok-pg-product #lok-import-help{color:#45415A!important;}' +
        '#lok-import-help + #lok-import-btn{margin-left:0;}' +
        // Phone: Add a product full width first, then Import + the help link on one row.
        '@media (max-width:640px){:has(> #lok-import-btn){flex-wrap:wrap!important;gap:8px 12px!important;}' +
        ':has(> #lok-import-btn) > :not(#lok-import-btn):not(#lok-import-help):not(#products-add-btn){order:-2;flex:1 1 100%;}' +
        ':has(> #lok-import-btn) > #products-add-btn{order:-1;flex:1 1 100%!important;width:100%!important;margin:0!important;}' +
        '#lok-import-btn{order:0;flex:1 1 0;margin:0;padding:0 12px;}#lok-import-help{order:1;flex:1 1 0;margin:0;justify-content:center;}' +
        '#lok-import-btn .lok-import-full{display:none;}#lok-import-btn .lok-import-short{display:inline;}}';
      document.head.appendChild(css);
    }
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'lok-import-btn';
    btn.setAttribute('title', 'Bring in listings from an Etsy or Shopify export (CSV). Guide: /vendor-resources/import-guide');
    // Font Awesome Free 6 "file-import" (CC BY 4.0), currentColor.
    btn.innerHTML =
      '<svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M128 64c0-35.3 28.7-64 64-64H352V128c0 17.7 14.3 32 32 32H512V448c0 35.3-28.7 64-64 64H192c-35.3 0-64-28.7-64-64V336H302.1l-39 39c-9.4 9.4-9.4 24.6 0 33.9s24.6 9.4 33.9 0l80-80c9.4-9.4 9.4-24.6 0-33.9l-80-80c-9.4-9.4-24.6-9.4-33.9 0s-9.4 24.6 0 33.9l39 39H128V64zm0 224v48H24c-13.3 0-24-10.7-24-24s10.7-24 24-24H128zM512 128H384V0L512 128z"/></svg>' +
      '<span class="lok-import-full">Import from a spreadsheet</span><span class="lok-import-short">Import</span>';
    btn.addEventListener('click', function (ev) { ev.preventDefault(); openImportPicker(); });
    // "How it works" sits before the button and takes the margin-left:auto slot,
    // so the trio (help · Import · Add product) hugs the right edge together.
    var help = document.createElement('a');
    help.id = 'lok-import-help';
    help.href = '/vendor-resources/import-guide';
    help.target = '_blank'; help.rel = 'noopener';
    help.textContent = 'How importing works';
    add.insertAdjacentElement('beforebegin', help);
    help.insertAdjacentElement('afterend', btn);
  };

  const loadData = async () => {
    // Both calls can transiently fail (429 / cold start). If the
    // BILLING call loses that race, plan detection falls back to "free" and the
    // photo gallery wrongly locks for Pro/Featured vendors — so retry a few
    // times on a transient error before giving up. (vendors.me + billing are
    // memoized in the client, so retries don't re-hit the successful ones.)
    const isTransient = (r) =>
      r && r.error && /rate|429|whoa|requests per|timeout|network|cold/i.test(String(r.error));
    let productsRes, billingRes;
    for (let attempt = 0; ; attempt++) {
      [productsRes, billingRes] = await Promise.all([
        window.LokaliAPI.products.getMine(true),
        window.LokaliAPI.plans.getMyBilling(),
      ]);
      if (attempt >= 3 || !(isTransient(productsRes) || isTransient(billingRes))) break;
      await new Promise((r) => setTimeout(r, 1800 * (attempt + 1)));
    }

    if (productsRes.error) throw new Error(productsRes.error);

    products = normalizeProductList(productsRes.data);
    await attachKeepPrices(products);
    loadFailed = false;
    var loadErrBox = document.getElementById('products-load-error');
    if (loadErrBox) loadErrBox.remove();

    // Only trust the billing response when the call actually succeeded. On a
    // transient 429/cold-start the call errors, and we must NOT
    // downgrade a paid vendor to "free" (that wrongly locks the photo gallery
    // mid-session). Cache the last-known-good plan and fall back to it instead.
    const PLAN_CACHE_KEY = 'lok_plan_products_v1';
    const billing = (billingRes && !billingRes.error) ? billingRes.data : null;

    if (billing) {
      _maxProducts = billing?.features?.max_products
                  ?? billing?.subscription?.max_products
                  ?? null;
      _maxListings = billing?.features?.max_listings ?? null;
      _otherLive = Number(billing?.features?.active_services) || 0;
      const planCode = String(
        billing?.plan_code
        ?? billing?.plan?.code
        ?? billing?.subscription?.plan_code
        ?? billing?.plan
        ?? 'free'
      ).toLowerCase();
      _isProPlan = planCode === 'pro' || planCode === 'featured';
      _isFeaturedPlan = planCode === 'featured'; // FEAT-PICKS
      _maxProductPhotos = billing?.features?.max_product_photos
                       ?? billing?.subscription?.max_product_photos
                       ?? (_isFeaturedPlan ? 10 : _isProPlan ? 5 : 2);
      _hasGallery = (_maxProductPhotos || 0) > 1;
      try {
        sessionStorage.setItem(PLAN_CACHE_KEY, JSON.stringify({ pro: _isProPlan, feat: _isFeaturedPlan, maxPhotos: _maxProductPhotos, maxItems: _maxProducts }));
      } catch (e) {}
    } else {
      // Billing call failed — reuse this session's last-known-good plan so a
      // hiccup doesn't lock a paid vendor's gallery. Only default to free/locked
      // if we've never seen a successful billing response this session.
      let cached = null;
      try { cached = JSON.parse(sessionStorage.getItem(PLAN_CACHE_KEY) || 'null'); } catch (e) {}
      _isProPlan = cached ? !!cached.pro : false;
      _isFeaturedPlan = cached ? !!cached.feat : false; // FEAT-PICKS
      _maxProductPhotos = cached ? (cached.maxPhotos ?? (_isFeaturedPlan ? 10 : _isProPlan ? 5 : 2)) : 2;
      _hasGallery = (_maxProductPhotos || 0) > 1;
      _maxProducts = cached ? (cached.maxItems ?? null) : null;
    }

    products.sort((a, b) => {
      const aOrder = a.sort_order ?? 9999;
      const bOrder = b.sort_order ?? 9999;
      if (aOrder !== bOrder) return aOrder - bOrder;
      return new Date(a.created_at) - new Date(b.created_at);
    });

    renderList();
    ensureImportButton(); // #173 — plan known by now
    loadGalleryArtists();  // GALLERY — plan known by now
    requestAnimationFrame(reconcileListDom);
  };

  // A failed load must not masquerade as the "Add your first product" empty
  // state (it reads as data loss). Explicit error card + retry instead.
  const renderLoadError = () => {
    document.body.classList.remove('lok-list-empty');
    const stack = el.stack();
    const emptyNew = el.emptyState();
    const emptyFiltered = el.emptyStateFiltered();
    if (emptyNew) emptyNew.style.display = 'none';
    if (emptyFiltered) emptyFiltered.style.display = 'none';
    if (!stack) return;
    clearStackDataCards(stack);
    var box = document.getElementById('products-load-error');
    if (!box) {
      box = document.createElement('div');
      box.id = 'products-load-error';
      box.style.cssText = 'font-family:"Plus Jakarta Sans",system-ui,sans-serif;background:#fff;border:1px solid #E7E1F3;border-radius:12px;padding:24px 20px;margin:8px 0;text-align:center;';
      stack.appendChild(box);
    }
    box.innerHTML =
      '<div style="font-size:19px;font-weight:800;color:#45415A;margin-bottom:6px;">Couldn’t load your products</div>' +
      '<div style="font-size:16px;line-height:1.5;color:#6E6A85;margin-bottom:16px;">Check your connection and try again.</div>' +
      '<button type="button" data-load-retry style="font-family:inherit;font-size:16px;font-weight:600;min-height:44px;padding:10px 24px;border-radius:12px;border:1px solid #45415A;background:#fff;color:#45415A;cursor:pointer;">Try again</button>';
    var btn = box.querySelector('[data-load-retry]');
    btn.addEventListener('click', function () {
      btn.disabled = true;
      btn.textContent = 'Loading…';
      loadData().catch(function (e) {
        console.error('[ProductsPage] retry error:', e);
        btn.disabled = false;
        btn.textContent = 'Try again';
      });
    });
  };

  // #61 required-field markers. Product name AND description are both required by
  // the schema (validate() enforces both). Mark the static Webflow labels.
  const markRequiredFields = () => {
    ['product-name', 'product-description'].forEach((id) => {
      const inp = document.getElementById(id);
      const label = inp && inp.previousElementSibling;
      if (!label || !label.classList || !label.classList.contains('form-text-header')) return;
      if (label.querySelector('.lok-req')) return;
      const star = document.createElement('span');
      star.className = 'lok-req';
      star.setAttribute('aria-hidden', 'true');
      star.textContent = ' *';
      label.appendChild(star);
    });
  };

  const bindEvents = () => {

    markRequiredFields();
    el.addBtn()?.addEventListener('click', () => openForm(null));

    el.pillAll()?.addEventListener('click',      () => setStatusFilter('all'));
    el.pillActive()?.addEventListener('click',   () => setStatusFilter('active'));
    el.pillInactive()?.addEventListener('click', () => setStatusFilter('inactive'));
    const sortEl = el.sortSelect();
    if (sortEl) {
      sortEl.addEventListener('change', applyFiltersAndSort);
      sortEl.addEventListener('input', applyFiltersAndSort);
    }
    const sortWrapper = document.getElementById('products-sort');
    if (sortWrapper && sortWrapper !== sortEl) {
      sortWrapper.addEventListener('change', applyFiltersAndSort);
      sortWrapper.addEventListener('input', applyFiltersAndSort);
      const observer = new MutationObserver(() => applyFiltersAndSort());
      const innerSelect = sortWrapper.querySelector('select');
      if (innerSelect) observer.observe(innerSelect, { attributes: true, attributeFilter: ['value'] });
    }

    setStatusFilter('all');

    el.backBtn()?.addEventListener('click',   showListView);
    el.cancelBtn()?.addEventListener('click', showListView);
    el.saveBtn()?.addEventListener('click',   handleSave);
    // Photos staged on a NEW item live only in memory until Save succeeds;
    // showListView() empties the list, so a non-empty list means the add form
    // is open with unsaved photos. Warn before a reload or navigation drops
    // them (Zoom Drain 2026-11-06: two photos uploaded, page reloaded, gone).
    window.addEventListener('beforeunload', (ev) => {
      if (editingId || !_pendingGalleryPhotos.length) return;
      ev.preventDefault();
      ev.returnValue = '';
    });
    draftBind();   // keep an unsaved new listing through a reload (2026-12-02)
    paintSaveBtn(el.saveBtn()); // #142 FA icon + ALL-CAPS label from first paint
    el.deleteBtn()?.addEventListener('click', () => handleDeactivate(editingId));

    el.fieldQuoteBased()?.addEventListener('change', updatePriceVisibility);

    el.imgInput()?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      revokeImagePreviewUrl();
      _imagePreviewObjectUrl = URL.createObjectURL(file);
      const thumb = el.imgThumb();
      const ph    = el.imgPlaceholder();
      const rem   = el.imgRemoveBtn();
      _imgFocus = null;           // #149: a new photo starts centered
      applyThumbPreview(thumb, _imagePreviewObjectUrl);
      if (ph)    ph.style.display  = 'none';
      if (rem)   rem.style.display = 'block';
      imageRemoved = false;
    });

    el.imgRemoveBtn()?.addEventListener('click', () => {
      resetImagePreview();
      imageRemoved = true;
    });

    if (window.LokaliDashboard && typeof window.LokaliDashboard.preventFormSubmit === 'function') {
      window.LokaliDashboard.preventFormSubmit('#products-form');
    }
  };

  // ── #78: per-product LEAD TIME (free-text, display only) ──────────────────
  // "How long until this is ready?" — informational copy on the public listing
  // card + item page. SUPERSEDES the legacy numeric turnaround_days for
  // display: if the Webflow form still carries the old "Turnaround (days)"
  // number input, its wrapper is hidden here so vendors aren't asked the same
  // question twice — the stored value is left untouched (the public page falls
  // back to it when lead_time is empty), and any existing number seeds this
  // field's placeholder so the vendor can see what it used to say.
  let _leadUiMounted = false;
  let _leadTime = null;
  let _legacyTurnaroundDays = null;  // old numeric value, shown as a placeholder hint only
  const LEAD_PRESETS = ['Same day', '1–2 days', '3–5 days', 'About a week', '2–3 weeks'];
  const LEAD_MAXLEN = 60; // mirrors products_lead_time_shape in patch_lead_time.sql

  const hideLegacyTurnaroundField = () => {
    const t = el.fieldTurnaround();
    if (!t) return;
    // Hide the labelled cell, not just the input, so no orphan label remains.
    const cell = t.closest('.w-node, .form-field, .field-wrap, div') || t;
    if (cell && cell !== document.body) cell.style.display = 'none';
  };

  const ensureLeadTimeUI = () => {
    if (_leadUiMounted) return;
    // Same trap as the Specialty box: a stale cached client without lead_time
    // in PRODUCT_EDITABLE would strip the field in pick() and silently drop
    // the vendor's text under a success toast. No capability flag -> no box
    // (and the legacy Turnaround input stays visible as the fallback editor).
    if (!window.LokaliSupabaseAPI?.capabilities?.itemLeadTime) return;
    const anchor = el.fieldDescription();
    const host = anchor ? anchor.parentElement : null;
    if (!host) return;
    hideLegacyTurnaroundField();
    const wrap = document.createElement('div');
    wrap.id = 'lok-product-leadtime';
    wrap.style.cssText = "margin:14px 0 0;width:100%;box-sizing:border-box;font-family:'Plus Jakarta Sans',system-ui,sans-serif;";
    wrap.innerHTML =
      '<div style="font-size:14px;line-height:1.45;font-weight:600;color:#45415A;margin-bottom:2px;">Lead time <span style="font-weight:400;color:#6E6A85;">(optional)</span></div>' +
      '<p style="font-size:12px;line-height:1.45;color:#6E6A85;margin:0 0 8px;">How long until this is ready for the customer? Shown on your listing so people know what to expect.</p>' +
      '<div data-lead-presets style="display:flex;flex-wrap:wrap;gap:7px;margin-bottom:9px;"></div>' +
      '<input data-lead-input class="w-input" maxlength="' + LEAD_MAXLEN + '" placeholder="For example, ready in about 2 weeks" style="width:100%;box-sizing:border-box;font-family:inherit;">' +
      '<p style="font-size:12px;color:#6E6A85;margin:8px 0 0;line-height:1.45;">Tap a suggestion or write your own. This is a heads-up for customers. It doesn’t block anyone from ordering.</p>';
    host.appendChild(wrap);
    const inp = wrap.querySelector('[data-lead-input]');
    inp.addEventListener('input', () => {
      _leadTime = inp.value.trim() || null;
      renderLeadPresets();
    });
    _leadUiMounted = true;
    renderLeadPresets();
  };

  const renderLeadPresets = () => {
    const row = document.querySelector('#lok-product-leadtime [data-lead-presets]');
    if (!row) return;
    row.innerHTML = '';
    LEAD_PRESETS.forEach(label => {
      const on = _leadTime === label;
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.style.cssText = 'font-family:inherit;font-size:14px;padding:7px 13px;border-radius:999px;cursor:pointer;line-height:1.3;transition:all .12s;' +
        (on ? 'background:#F1F0F5;border:1px solid #45415A;color:#45415A;font-weight:600;'
            : 'background:#fff;border:1px solid #E7E1F3;color:#6E6A85;');
      b.addEventListener('click', () => {
        _leadTime = on ? null : label;
        syncLeadInput();
        renderLeadPresets();
      });
      row.appendChild(b);
    });
  };

  const syncLeadInput = (legacyDays) => {
    const inp = document.querySelector('#lok-product-leadtime [data-lead-input]');
    if (!inp) return;
    inp.value = _leadTime || '';
    // Surface an old numeric turnaround as a hint so the vendor can see (and
    // re-type in their own words) what the listing is currently showing.
    inp.placeholder = (!_leadTime && legacyDays != null && legacyDays !== '')
      ? 'Currently showing: ' + legacyDays + ' days'
      : 'For example, ready in about 2 weeks';
  };

  // ── COLLECTIONS (F 2026-11-19; patch_gallery_storefront.sql + patch_collections_label.sql)
  // A Featured storefront can group its listings into COLLECTIONS and choose
  // what to call them: "Collections" (default), "Artists" or "Makers". With
  // Artists / Makers the public page uses the gallery presentation and each
  // listing also takes a medium and a size. Nothing here appears unless ALL of
  // these hold: the loaded client knows the feature, the plan is Featured, and
  // the table answers (an error = we stay silent).
  let _galAvailable = false;      // table reachable + Featured
  let _galVendorId = null;
  let _galArtists = [];
  let _galLabel = 'collections';  // 'collections' | 'artists' | 'makers'
  let _galPanelOpen = false;      // folded to one line until the vendor opens it
  let _galFieldsMounted = false;
  let _galArtistId = null, _galMedium = null, _galDimensions = null;
  const GAL_FONT = "'Plus Jakarta Sans',system-ui,sans-serif";
  const galSAPI = () => window.LokaliSupabaseAPI;
  const GAL_WORDS = {
    collections: { title: 'Collections', one: 'collection', none: 'No collection', add: 'Add collection', name: 'Collection name', bio: 'About this collection (optional)', count1: 'item', countN: 'items',
      helpEmpty: 'Group your listings, such as Holiday or Baby gifts. Shoppers tap one to see just those items.',
      help: 'Your storefront shows these above your listings. Open any listing to choose its collection.' },
    artists: { title: 'Artists', one: 'artist', none: 'No artist', add: 'Add artist', name: 'Artist name', bio: 'A few lines about the artist (optional)', count1: 'piece', countN: 'pieces',
      helpEmpty: 'Add your first artist and your storefront becomes a gallery: an artists row, and each piece shows who made it.',
      help: 'Your storefront shows these artists above your collection. Open any listing to choose its artist, medium and size.' },
    makers: { title: 'Makers', one: 'maker', none: 'No maker', add: 'Add maker', name: 'Maker name', bio: 'A few lines about the maker (optional)', count1: 'piece', countN: 'pieces',
      helpEmpty: 'Add your first maker and your storefront shows a makers row, and each piece shows who made it.',
      help: 'Your storefront shows these makers above your collection. Open any listing to choose its maker, medium and size.' }
  };
  const galW = () => GAL_WORDS[_galLabel] || GAL_WORDS.collections;
  // The word lives in vendor_collection_prefs (patch_collections_label.sql); read
  // and written with the shared Supabase client directly, so this needs no change
  // to lokali-supabase-client.js. RLS: only the owner can write their own row.
  const galLabelGet = async (vendorId) => {
    try {
      const c = await window.LokaliSupabaseReady;
      const res = await c.from('vendor_collection_prefs').select('label').eq('vendors_id', vendorId).maybeSingle();
      const w = res && !res.error && res.data && res.data.label;
      return (w === 'artists' || w === 'makers') ? w : 'collections';
    } catch (e) { return 'collections'; }
  };
  const galLabelSet = async (vendorId, label) => {
    try {
      const c = await window.LokaliSupabaseReady;
      // Update first, insert only when there is no row yet. NOT an upsert: an
      // upsert also "updates" vendors_id, and the column grant covers label only.
      const up = await c.from('vendor_collection_prefs').update({ label }).eq('vendors_id', vendorId).select('vendors_id');
      if (up && up.error) return false;
      if (up && Array.isArray(up.data) && up.data.length) return true;
      const ins = await c.from('vendor_collection_prefs').insert({ vendors_id: vendorId, label }).select('vendors_id');
      return !!(ins && !ins.error);
    } catch (e) { return false; }
  };
  const galArtMode = () => _galLabel === 'artists' || _galLabel === 'makers';

  const loadGalleryArtists = async () => {
    const S = galSAPI();
    // Collections are the Featured perk; there is no look switch any more (F 2026-11-25).
    if (!_isFeaturedPlan || !S?.capabilities?.galleryStorefront || !S.artists) return;
    try {
      if (_galVendorId == null) {
        const me = await S.vendors.me();
        _galVendorId = me?.data?.id ?? me?.id ?? null;
      }
      if (_galVendorId == null) return;
      // GALLERY PAGE SETUP: the new panel when the 2026-11-21 patch is in;
      // otherwise the older Collections box below, exactly as before.
      if (await galLoadV2(_galVendorId)) {
        _galV2 = true; _galAvailable = true;
        renderGalleryPanel(); syncGalleryFields();
        return;
      }
      const res = await S.artists.forVendor(_galVendorId);
      if (!res || res.error) { _galAvailable = false; return; }
      _galArtists = Array.isArray(res.data) ? res.data : [];
      _galLabel = await galLabelGet(_galVendorId);
      _galAvailable = true;
      renderArtistsPanel();
      syncGalleryFields();
    } catch (e) { _galAvailable = false; }
  };

  const galBtnCss = 'font-family:inherit;font-size:16px;font-weight:600;padding:0 16px;min-height:44px;border-radius:12px;cursor:pointer;line-height:1.2;';

  const renderArtistsPanel = () => {
    if (!_galAvailable) return;
    const add = el.addBtn(); if (!add || !add.parentNode || !add.parentNode.parentNode) return;
    const W = galW();
    let panel = document.getElementById('lok-gallery-artists');
    if (!panel) {
      panel = document.createElement('details');
      panel.id = 'lok-gallery-artists';
      panel.style.cssText = 'margin:14px 0 18px;width:100%;box-sizing:border-box;background:#fff;border:1px solid #E7E1F3;border-radius:14px;padding:12px 18px;font-family:' + GAL_FONT + ';';
      panel.addEventListener('toggle', () => { _galPanelOpen = panel.open; });
      add.parentNode.parentNode.insertBefore(panel, add.parentNode.nextSibling);
    }
    panel.innerHTML = '';
    const sum = document.createElement('summary');
    sum.style.cssText = 'cursor:pointer;font-size:14px;font-weight:700;color:#45415A;list-style-position:inside;';
    sum.textContent = W.title + ' (' + _galArtists.length + ')';
    const hint = document.createElement('span');
    hint.style.cssText = 'font-weight:500;font-size:12px;line-height:1.45;color:#6E6A85;margin-left:8px;';
    hint.textContent = 'A Featured perk: group your listings';
    sum.appendChild(hint);
    panel.appendChild(sum);
    const help = document.createElement('p');
    help.style.cssText = 'font-size:14px;color:#6E6A85;margin:10px 0 12px;line-height:1.5;';
    help.textContent = _galArtists.length ? W.help : W.helpEmpty;
    panel.appendChild(help);

    // What the storefront calls its groups.
    const pick = document.createElement('div');
    pick.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 12px;';
    const pl = document.createElement('span'); pl.style.cssText = 'font-size:14px;line-height:1.45;font-weight:600;color:#45415A;margin-right:2px;';
    pl.textContent = 'What do you call these?';
    pick.appendChild(pl);
    const pickMsg = document.createElement('span'); pickMsg.style.cssText = 'font-size:12px;line-height:1.45;color:#B42318;';
    // Two words on offer (F 2026-11-19: Makers was one choice too many). A stored
    // 'makers' still renders everywhere; it just is not offered.
    ['collections', 'artists'].forEach((key) => {
      const on = _galLabel === key;
      const b = document.createElement('button'); b.type = 'button';
      b.textContent = GAL_WORDS[key].title;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.style.cssText = 'font-family:inherit;font-size:14px;padding:6px 13px;border-radius:999px;cursor:pointer;line-height:1.3;' +
        (on ? 'background:#fff;border:1.5px solid #45415A;color:#45415A;font-weight:600;' : 'background:#fff;border:1px solid #E7E1F3;color:#6E6A85;');
      b.addEventListener('click', async () => {
        if (on) return;
        const prev = _galLabel;
        _galLabel = key; _galPanelOpen = true;
        galRerender(); syncGalleryFields();
        const ok = await galLabelSet(_galVendorId, key);
        if (!ok) {
          _galLabel = prev; galRerender(); syncGalleryFields();
          const m = document.querySelector('#lok-gallery-artists [data-gal-pickmsg]');
          if (m) m.textContent = 'That did not save. Please try again.';
        }
      });
      pick.appendChild(b);
    });
    pickMsg.setAttribute('data-gal-pickmsg', '1');
    pick.appendChild(pickMsg);
    panel.appendChild(pick);

    _galArtists.forEach((a) => {
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;align-items:center;gap:12px;padding:9px 0;border-top:1px solid #F1F0F5;';
      const av = document.createElement('div');
      av.style.cssText = 'flex:none;width:40px;height:40px;border-radius:50%;background:#F6F4FA;color:#45415A;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;overflow:hidden;';
      if (a.photo_url && /^https:\/\//.test(a.photo_url)) {
        const im = document.createElement('img'); im.src = a.photo_url; im.alt = '';
        im.style.cssText = 'width:100%;height:100%;object-fit:cover;'; av.appendChild(im);
        if (a.photo_focus_x != null && a.photo_focus_y != null) im.style.objectPosition = a.photo_focus_x + '% ' + a.photo_focus_y + '%';
      } else av.textContent = String(a.name || '?').trim().charAt(0).toUpperCase();
      // F 2026-11-21: "Center photo" for a Collections/artist photo (round on the storefront)
      let ctr = null;
      if (a.photo_url && /^https:\/\//.test(a.photo_url) && window.LokaliFocusPicker) {
        ctr = document.createElement('button'); ctr.type = 'button'; ctr.textContent = 'Center photo';
        ctr.style.cssText = galBtnCss + 'background:#F3EEFF;border:1px solid #E2D8FD;color:#4A1FB0;padding:7px 12px;';
        ctr.addEventListener('click', () => {
          window.LokaliFocusPicker.open({
            url: a.photo_url, x: a.photo_focus_x, y: a.photo_focus_y, shapes: ['circle'],
            title: 'Center the photo for ' + a.name,
            onSave: async (x, y) => {
              const r = await galSAPI().artists.update(a.id, { photo_focus_x: x, photo_focus_y: y });
              if (r && r.error) return false;
              a.photo_focus_x = x; a.photo_focus_y = y;
              const im2 = av.querySelector('img'); if (im2) im2.style.objectPosition = (x != null && y != null) ? x + '% ' + y + '%' : 'center';
              return true;
            }
          });
        });
      }
      const txt = document.createElement('div'); txt.style.cssText = 'flex:1;min-width:0;';
      const nm = document.createElement('div'); nm.style.cssText = 'font-size:14px;font-weight:600;color:#45415A;'; nm.textContent = a.name;
      const sub = document.createElement('div'); sub.style.cssText = 'font-size:12px;line-height:1.45;color:#6E6A85;';
      const n = products.filter((p) => p.artist_id === a.id).length;
      sub.textContent = (a.origin ? a.origin + ' · ' : '') + n + ' ' + (n === 1 ? W.count1 : W.countN);
      txt.appendChild(nm); txt.appendChild(sub);
      const rm = document.createElement('button'); rm.type = 'button'; rm.textContent = 'Remove';
      rm.style.cssText = galBtnCss + 'background:#fff;border:1px solid #E7E1F3;color:#45415A;padding:7px 12px;';
      rm.addEventListener('click', async () => {
        const q = galArtMode()
          ? 'Remove ' + a.name + '? Their pieces stay listed, without a name beside them.'
          : 'Remove the ' + (/collection$/i.test(String(a.name).trim()) ? a.name : a.name + ' collection') + '? Its items stay listed, just not grouped.';
        // Save-and-undo step 1 (F 2026-11-23): the row leaves at once with an 8-second
        // Undo; the real remove runs after that. Without the helper, the old ask.
        if (window.LokaliUndo) {
          const idx = _galArtists.indexOf(a);
          _galArtists = _galArtists.filter((x) => x.id !== a.id);
          _galPanelOpen = true; renderArtistsPanel();
          window.LokaliUndo.show({
            text: (galArtMode() ? a.name : (/collection$/i.test(String(a.name).trim()) ? a.name : a.name + ' collection')) + ' removed',
            onUndo: () => { _galArtists.splice(Math.max(0, idx), 0, a); _galPanelOpen = true; renderArtistsPanel(); },
            onCommit: async () => {
              const r2 = await galSAPI().artists.remove(a.id);
              if (r2 && r2.error) {
                _galArtists.splice(Math.max(0, idx), 0, a); _galPanelOpen = true; renderArtistsPanel();
                window.alert('That did not save. Please try again.'); return;
              }
              products.forEach((p) => { if (p.artist_id === a.id) p.artist_id = null; });
              syncGalleryFields();
            }
          });
          return;
        }
        if (!window.confirm(q)) return;
        rm.disabled = true;
        const r = await galSAPI().artists.remove(a.id);
        if (r && r.error) { rm.disabled = false; window.alert('That did not save. Please try again.'); return; }
        _galArtists = _galArtists.filter((x) => x.id !== a.id);
        products.forEach((p) => { if (p.artist_id === a.id) p.artist_id = null; });
        _galPanelOpen = true;
        galRerender(); syncGalleryFields();
      });
      row.appendChild(av); row.appendChild(txt); if (ctr) row.appendChild(ctr); row.appendChild(rm);
      panel.appendChild(row);
    });

    panel.appendChild(galBuildAddForm());
    panel.open = _galPanelOpen;
  };

  // ── GALLERY PAGE SETUP (F 2026-11-21; patch_gallery_page_setup.sql) ──────────
  // Mockups: docs/mockups/gallery-portfolio/gallery-page-setup.html.
  // One panel at the top of Products for Featured storefronts, "Your Gallery
  // page", with two tabs:
  //   Look        Classic or Gallery. Saved through set_storefront_look(), which
  //               checks ownership and the Featured plan in the database.
  //   Collections what shoppers narrow the Gallery page by (own collections or
  //               Lokali's kinds), the word, the order, show or hide each one,
  //               and which listings sit in each. A listing can sit in several
  //               (product_collections).
  // Needs the patch: if any of its reads errors, _galV2 stays false and the
  // older Collections box renders exactly as before.
  let _galV2 = false;
  let _galLook = 'classic';
  let _galBrowseBy = 'collections';
  let _galSlug = '';
  let _galLinks = {};       // product id -> [collection ids]
  let _galTab = 'look';
  let _galPicking = null;   // collection id whose listing picker is open
  let _galSel = [];         // collection ids chosen in the open product form
  let _galNotice = '';

  const galRerender = () => { if (_galV2) renderGalleryPanel(); else renderArtistsPanel(); };

  const galLoadV2 = async (vid) => {
    try {
      const c = await window.LokaliSupabaseReady;
      if (!c || !c.from) return false;
      const r = await Promise.all([
        c.from('vendor_artists').select('id,vendors_id,name,origin,bio,photo_url,sort_order,is_hidden')
          .eq('vendors_id', vid).is('deleted_at', null).order('sort_order').order('id').limit(60),
        c.from('vendor_collection_prefs').select('label,browse_by').eq('vendors_id', vid).maybeSingle(),
        c.from('vendors').select('slug,storefront_look').eq('id', vid).maybeSingle(),
        c.from('product_collections').select('product_id,collection_id').eq('vendors_id', vid).limit(5000)
      ]);
      if (r.some((x) => !x || x.error)) return false;
      _galArtists = r[0].data || [];
      const w = r[1].data && r[1].data.label;
      _galLabel = (w === 'artists' || w === 'makers') ? w : 'collections';
      _galBrowseBy = r[1].data && r[1].data.browse_by === 'kinds' ? 'kinds' : 'collections';
      _galSlug = (r[2].data && r[2].data.slug) || '';
      _galLook = r[2].data && r[2].data.storefront_look === 'gallery' ? 'gallery' : 'classic';
      _galLinks = {};
      (r[3].data || []).forEach((l) => { (_galLinks[l.product_id] = _galLinks[l.product_id] || []).push(l.collection_id); });
      return true;
    } catch (e) { return false; }
  };

  // Update first, insert only when there is no row yet (column grants, see galLabelSet).
  const galPrefsSet = async (fields) => {
    try {
      const c = await window.LokaliSupabaseReady;
      const up = await c.from('vendor_collection_prefs').update(fields).eq('vendors_id', _galVendorId).select('vendors_id');
      if (up && up.error) return false;
      if (up && Array.isArray(up.data) && up.data.length) return true;
      const ins = await c.from('vendor_collection_prefs').insert(Object.assign({ vendors_id: _galVendorId }, fields)).select('vendors_id');
      return !!(ins && !ins.error);
    } catch (e) { return false; }
  };

  const galLinkAdd = async (pid, cid) => {
    const c = await window.LokaliSupabaseReady;
    const r = await c.from('product_collections').insert({ product_id: pid, collection_id: cid, vendors_id: _galVendorId });
    if (r && r.error && !/duplicate|23505/i.test(String(r.error.message || r.error.code || ''))) throw new Error(r.error.message || 'link');
    const cur = _galLinks[pid] = _galLinks[pid] || [];
    if (cur.indexOf(cid) < 0) cur.push(cid);
  };
  const galLinkDel = async (pid, cid) => {
    const c = await window.LokaliSupabaseReady;
    const r = await c.from('product_collections').delete().eq('product_id', pid).eq('collection_id', cid);
    if (r && r.error) throw new Error(r.error.message || 'unlink');
    _galLinks[pid] = (_galLinks[pid] || []).filter((x) => x !== cid);
  };
  // Make a listing's collections exactly `wanted`. False if any step failed.
  const galSaveLinks = async (pid, wanted) => {
    const cur = (_galLinks[pid] || []).slice();
    let ok = true;
    for (const cid of wanted) { if (cur.indexOf(cid) < 0) { try { await galLinkAdd(pid, cid); } catch (e) { ok = false; } } }
    for (const cid of cur) { if (wanted.indexOf(cid) < 0) { try { await galLinkDel(pid, cid); } catch (e) { ok = false; } } }
    return ok;
  };
  const galCount = (cid) => products.filter((p) => (_galLinks[p.id] || []).indexOf(cid) >= 0).length;

  // The buttons shoppers will see above the Gallery page, same rules as
  // lokali-storefront-look.js: hidden collections and empty ones are left out;
  // kinds with only one listing are left out.
  const galShopperChips = () => {
    const live = products.filter((p) => p.is_active !== false);
    const art = galArtMode();
    const out = [{ t: art ? 'All ' + galW().title.toLowerCase() : 'All', n: live.length, on: true }];
    const useKinds = _galBrowseBy === 'kinds' || !_galArtists.some((a) => !a.is_hidden && galCount(a.id) > 0);
    if (!useKinds) {
      _galArtists.forEach((a) => {
        if (a.is_hidden) return;
        const n = live.filter((p) => (_galLinks[p.id] || []).indexOf(a.id) >= 0).length;
        if (n) out.push({ t: a.name, n });
      });
    } else {
      const counts = {};
      live.forEach((p) => { if (p.subcategory) counts[p.subcategory] = (counts[p.subcategory] || 0) + 1; });
      Object.keys(counts).filter((k) => counts[k] >= 2).sort((a, b) => counts[b] - counts[a]).forEach((k) => {
        const hit = (_subcatList || []).find((r) => r.slug === k);
        out.push({ t: hit ? hit.label : k.replace(/-/g, ' ').replace(/^./, (ch) => ch.toUpperCase()), n: counts[k] });
      });
    }
    return { chips: out, kinds: useKinds };
  };

  // v6 look (2026-12-07): white panel with thin lines, ink text, 44px targets,
  // 52x32 switches with the word On/Off, sky "what shoppers see" box, no
  // FEATURED chip (the page already says it). Same selectors as before.
  const GP_CSS = [
    '#lok-gallery-page{margin:8px 0 20px;width:100%;box-sizing:border-box;background:#fff;border:0;border-top:1px solid #E7E1F3;border-bottom:1px solid #E7E1F3;border-radius:0;overflow:hidden;font-family:' + GAL_FONT + ';color:#45415A;}',
    '#lok-gallery-page *{box-sizing:border-box;font-family:inherit;}',
    '.lokgp-h{display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid #E7E1F3;flex-wrap:wrap;}',
    '.lokgp-ic{width:40px;height:40px;border-radius:12px;background:#EEE6FD;color:#45415A;display:flex;align-items:center;justify-content:center;flex:none;}',
    '.lokgp-h h3{font-size:19px;font-weight:800;margin:0;color:#45415A;line-height:1.3;}',
    '.lokgp-h p{font-size:14px;line-height:1.45;color:#6E6A85;margin:2px 0 0;}',
    '.lokgp-sp{flex:1;}',
    '.lokgp-tog{display:flex;align-items:center;gap:12px;min-height:44px;margin:0;padding:0;border:0;background:none;color:inherit;text-align:left;cursor:pointer;flex:0 1 auto;min-width:0;}',
    '.lokgp-chev{width:44px;height:44px;flex:none;display:flex;align-items:center;justify-content:center;margin:0;padding:0;border:1px solid #E7E1F3;border-radius:12px;background:#fff;color:#45415A;cursor:pointer;}',
    '.lokgp-chev svg{transition:transform .15s;}.lokgp-chev[aria-expanded="true"] svg{transform:rotate(180deg);}',
    '.lokgp-tog:focus-visible,.lokgp-chev:focus-visible{outline:2px solid #9478DC;outline-offset:2px;}',
    '.lokgp-b[hidden]{display:none!important;}',
    '@media (prefers-reduced-motion:reduce){.lokgp-chev svg{transition:none;}}',
    '.lokgp-feat{display:none!important;}',
    '.lokgp-tabs{display:flex;gap:4px;padding:6px 0 0;border-bottom:1px solid #E7E1F3;}',
    '.lokgp-tabs button{border:0;background:none;font-size:14px;font-weight:600;color:#6E6A85;padding:0 12px;min-height:44px;border-bottom:2.5px solid transparent;cursor:pointer;}',
    '.lokgp-tabs button[aria-selected="true"]{color:#45415A;border-color:#9478DC;}',
    '.lokgp-b{padding:16px 0 18px;}',
    '.lokgp-opts{display:grid;grid-template-columns:repeat(2,minmax(0,260px));gap:12px;}',
    '.lokgp-opt{position:relative;text-align:left;border:1px solid #E7E1F3;border-radius:14px;padding:10px;background:#fff;cursor:pointer;}',
    '.lokgp-opt[aria-pressed="true"]{border:1.5px solid #45415A;}',
    '.lokgp-opt b{display:block;font-size:16px;margin:8px 0 2px;color:#45415A;}',
    '.lokgp-opt span{display:block;font-size:14px;color:#6E6A85;line-height:1.4;}',
    '.lokgp-now{display:inline-block!important;font-size:12px!important;font-weight:700;color:#17634A!important;background:#fff;border:1px solid #E7E1F3;padding:2px 8px;border-radius:999px;margin-top:6px;}',
    '.lokgp-th{height:84px;border-radius:9px;background:#F6F4FA;padding:6px;display:flex;flex-direction:column;gap:4px;overflow:hidden;}',
    '.lokgp-th i{display:block;border-radius:4px;}',
    '.lokgp-cl .a{height:18px;background:linear-gradient(90deg,#D9CCF7,#EEE6FF);}',
    '.lokgp-cl .r{flex:1;display:flex;gap:4px;}.lokgp-cl .s{width:34%;background:#fff;}.lokgp-cl .m{flex:1;display:grid;grid-template-columns:1fr 1fr;gap:3px;}.lokgp-cl .m i{background:#fff;}',
    '.lokgp-gl .a{height:32px;background:linear-gradient(160deg,#B8A2EC,#9478DC);}',
    '.lokgp-gl .g{flex:1;display:grid;grid-template-columns:repeat(4,1fr);gap:3px;}.lokgp-gl .g i{background:#CDBEF2;}.lokgp-gl .g i:nth-child(2n){background:#E3D8FA;}',
    '.lokgp-acts{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:14px;}',
    '.lokgp-btn{font-size:16px;font-weight:600;line-height:1.2;padding:0 16px;min-height:44px;border-radius:12px;border:1px solid #45415A;background:#fff;color:#45415A;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;}',
    '.lokgp-btn.q{background:#fff;color:#45415A;}',
    '.lokgp-btn:focus-visible,.lokgp-mini:focus-visible,.lokgp-link:focus-visible,.lokgp-sw:focus-visible,.lokgp-pill:focus-visible{outline:2px solid #9478DC;outline-offset:2px;}',
    '.lokgp-btn[disabled]{opacity:.5;cursor:default;}',
    '.lokgp-note{font-size:14px;color:#6E6A85;line-height:1.5;margin:10px 0 0;}',
    '.lokgp-err{font-size:14px;line-height:1.45;color:#B0006A;background:#FDE6F2;border-radius:10px;padding:8px 12px;margin:10px 0 0;}',
    '.lokgp-lbl{font-size:14px;line-height:1.45;font-weight:600;color:#45415A;margin:0 0 8px;}',
    '.lokgp-two{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr);gap:24px;align-items:start;}',
    '.lokgp-radio{display:flex;gap:12px;align-items:flex-start;width:100%;text-align:left;border:0;border-bottom:1px solid #E7E1F3;border-radius:0;padding:14px 0;margin:0;min-height:56px;background:#fff;cursor:pointer;}',
    '.lokgp-radio[aria-pressed="true"]{background:#fff;}',
    '.lokgp-dot{flex:none;width:22px;height:22px;border-radius:50%;border:1.5px solid #8A84A3;margin-top:0;}',
    '.lokgp-radio[aria-pressed="true"] .lokgp-dot{border-color:#45415A;background:radial-gradient(#45415A 40%,#fff 46%);}',
    '.lokgp-radio b{display:block;font-size:16px;color:#45415A;}.lokgp-radio span{font-size:14px;color:#6E6A85;line-height:1.4;}',
    '.lokgp-pills{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px;}',
    '.lokgp-pill{font-size:14px;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid #E7E1F3;background:#fff;color:#45415A;cursor:pointer;}',
    '.lokgp-pill[aria-pressed="true"]{border:1.5px solid #45415A;font-weight:600;}',
    '.lokgp-list{border:0;border-top:1px solid #E7E1F3;border-radius:0;background:#fff;overflow:hidden;}',
    '.lokgp-row{display:flex;align-items:center;gap:10px;padding:12px 0;min-height:72px;border-top:1px solid #E7E1F3;}',
    '.lokgp-row:first-child{border-top:0;}',
    '.lokgp-av{flex:none;width:48px;height:48px;border-radius:12px;background:#EEE6FD;color:#45415A;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:14px;overflow:hidden;}',
    '.lokgp-av img{width:100%;height:100%;object-fit:cover;}',
    '.lokgp-nm{flex:1;min-width:0;}.lokgp-nm b{display:block;font-size:16px;font-weight:700;color:#45415A;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}.lokgp-nm span{font-size:12px;line-height:1.45;color:#6E6A85;}',
    '.lokgp-row.off .lokgp-nm,.lokgp-row.off .lokgp-av{opacity:.5;}',
    '.lokgp-mini{width:44px;height:44px;border-radius:12px;border:1px solid #E7E1F3;background:#fff;color:#45415A;cursor:pointer;font-size:16px;line-height:1;flex:none;}',
    '.lokgp-mini[disabled]{opacity:.35;cursor:default;}',
    '.lokgp-link{font-size:14px;font-weight:600;color:#45415A;background:none;border:0;padding:0 8px;min-height:44px;cursor:pointer;flex:none;}',
    '.lokgp-sw{position:relative;width:52px;height:32px;border-radius:999px;border:1.5px solid #9478DC;background:#9478DC;cursor:pointer;flex:none;margin-left:34px;}',
    '.lokgp-sw:after{content:"";position:absolute;top:3.5px;right:4px;width:22px;height:22px;border-radius:50%;background:#fff;transition:right .15s;}',
    '.lokgp-sw:before{content:"On";position:absolute;right:calc(100% + 8px);top:50%;transform:translateY(-50%);font-size:14px;font-weight:600;color:#45415A;}',
    '.lokgp-sw[aria-checked="false"]{background:#fff;border-color:#8A84A3;}.lokgp-sw[aria-checked="false"]:after{right:23px;background:#8A84A3;}.lokgp-sw[aria-checked="false"]:before{content:"Off";}',
    '.lokgp-pick{padding:14px;margin:0 0 12px;border:0;border-radius:14px;background:#F6F4FA;}',
    '.lokgp-pick label{display:flex;align-items:center;gap:10px;font-size:16px;min-height:44px;padding:0;cursor:pointer;color:#45415A;}',
    '.lokgp-pick input{width:20px;height:20px;accent-color:#45415A;flex:none;}',
    '.lokgp-add{border-top:1px solid #E7E1F3;background:#fff;padding:0;}',
    '.lokgp-add summary{cursor:pointer;color:#45415A;font-size:16px;font-weight:700;min-height:56px;display:flex;align-items:center;}',
    '.lokgp-prev{border:0;border-radius:16px;background:#E6EFFB;overflow:hidden;max-width:320px;}',
    '.lokgp-prev .t{font-size:14px;font-weight:700;color:#1D4E9E;padding:14px 14px 0;border-bottom:0;background:none;}',
    '.lokgp-prev .c{display:flex;flex-wrap:wrap;gap:8px;padding:12px 14px;}',
    '.lokgp-prev .c span{font-size:14px;font-weight:500;border:1px solid #fff;background:#fff;border-radius:999px;padding:6px 12px;color:#45415A;}',
    '.lokgp-prev .c span.on{border:1.5px solid #45415A;background:#fff;color:#45415A;font-weight:700;}',
    '.lokgp-prev .c small{font-weight:500;color:#6E6A85;margin-left:3px;}',
    '.lokgp-prev p{font-size:12px;color:#1D4E9E;margin:0;padding:0 14px 14px;line-height:1.45;}',
    '.lokgp-prev .c + p{padding-top:0;}',
    '.lokgp-prev a,.lokgp-prev button{color:#1D4E9E!important;}',
    '.lokgp-radio,.lokgp-opt{white-space:normal;}',
    '@media (max-width:767px){.lokgp-opts,.lokgp-two{grid-template-columns:minmax(0,1fr);}.lokgp-h{padding:12px 0;}.lokgp-b{padding:14px 0;}.lokgp-prev{max-width:none;}' +
      '.lokgp-row{flex-wrap:wrap;row-gap:6px;}.lokgp-nm{flex:1 1 calc(100% - 170px);}.lokgp-row .lokgp-sw{order:1;}.lokgp-row .lokgp-mini,.lokgp-row .lokgp-link{order:2;}.lokgp-row .lokgp-mini:first-of-type{margin-left:0;}}'
  ].join('');

  const gpEl = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const gpThumb = (kind) => {
    const t = gpEl('div', 'lokgp-th ' + (kind === 'gallery' ? 'lokgp-gl' : 'lokgp-cl'));
    if (kind === 'gallery') {
      t.appendChild(gpEl('i', 'a'));
      const g = gpEl('i', 'g'); for (let i = 0; i < 8; i++) g.appendChild(gpEl('i')); t.appendChild(g);
    } else {
      t.appendChild(gpEl('i', 'a'));
      const r = gpEl('i', 'r'); r.appendChild(gpEl('i', 's'));
      const m = gpEl('i', 'm'); for (let i = 0; i < 4; i++) m.appendChild(gpEl('i')); r.appendChild(m); t.appendChild(r);
    }
    return t;
  };
  const gpStoreUrl = (look) => _galSlug ? '/' + encodeURIComponent(_galSlug) + '?look=' + (look === 'gallery' ? 'portfolio' : 'classic') : '';

  let _gpPendingLook = null;  // the look card the owner tapped, before saving
  let _gpOpen = false;        // F 2026-12-08: the collections box stays folded to its title line until tapped
  const renderGalleryPanel = () => {
    if (!_galV2) return;
    const old = document.getElementById('lok-gallery-artists'); if (old) old.remove();
    const add = el.addBtn(); if (!add || !add.parentNode || !add.parentNode.parentNode) return;
    if (!document.getElementById('lok-gp-css')) {
      const st = document.createElement('style'); st.id = 'lok-gp-css'; st.textContent = GP_CSS; document.head.appendChild(st);
    }
    let panel = document.getElementById('lok-gallery-page');
    if (!panel) {
      panel = document.createElement('section'); panel.id = 'lok-gallery-page';
      panel.setAttribute('aria-label', 'Your collections');
      add.parentNode.parentNode.insertBefore(panel, add.parentNode.nextSibling);
      // Arriving from the Profile / Services notice ("Set it up").
      if (location.hash === '#gallery') {
        setTimeout(() => { try { panel.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }, 60);
      }
    }
    panel.innerHTML = '';
    const W = galW();
    const shown = _galArtists.filter((a) => !a.is_hidden).length;

    // header
    const h = gpEl('div', 'lokgp-h');
    const ic = gpEl('div', 'lokgp-ic');
    ic.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>';
    const ht = gpEl('div');
    ht.appendChild(gpEl('h3', null, 'Your ' + W.title.toLowerCase()));
    // F 2026-12-06: one line, no repeats. Empty: what a collection is. Otherwise: the count.
    ht.appendChild(gpEl('p', null, _galArtists.length ? shown + ' of ' + _galArtists.length + ' on show' : W.helpEmpty));
    // Folded by default (F 2026-12-08 'yes fold your collections box'): the title line is the
    // switch. Arriving from "Set it up" (#gallery) or with a message to show opens it.
    if (_galNotice || (location.hash === '#gallery' && !panel.dataset.hashOpened)) { _gpOpen = true; panel.dataset.hashOpened = '1'; }
    const tog = gpEl('button', 'lokgp-tog'); tog.type = 'button';
    tog.setAttribute('aria-expanded', _gpOpen ? 'true' : 'false');
    tog.setAttribute('aria-controls', 'lok-gp-body');
    tog.appendChild(ic); tog.appendChild(ht);
    const chev = gpEl('button', 'lokgp-chev'); chev.type = 'button';
    chev.setAttribute('aria-expanded', _gpOpen ? 'true' : 'false');
    chev.setAttribute('aria-controls', 'lok-gp-body');
    chev.setAttribute('aria-label', (_gpOpen ? 'Hide' : 'Show') + ' your ' + W.title.toLowerCase());
    // Lucide chevron-down
    chev.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    const flip = () => { _gpOpen = !_gpOpen; renderGalleryPanel(); const c = document.querySelector('#lok-gallery-page .lokgp-chev'); if (c) c.focus(); };
    tog.addEventListener('click', flip); chev.addEventListener('click', flip);
    h.appendChild(tog); h.appendChild(gpEl('span', 'lokgp-sp'));
    if (_isFeaturedPlan) h.appendChild(gpEl('span', 'lokgp-feat', 'FEATURED'));
    if (_galSlug) {
      const open = gpEl('a', 'lokgp-btn q', 'Open my storefront');
      open.href = '/' + encodeURIComponent(_galSlug); open.target = '_blank'; open.rel = 'noopener';
      h.appendChild(open);
    }
    h.appendChild(chev);
    if (!_gpOpen) h.style.borderBottom = '0';
    panel.appendChild(h);
    if (_galNotice) { const n = gpEl('p', 'lokgp-err', _galNotice); n.style.margin = '10px 18px 0'; panel.appendChild(n); _galNotice = ''; }

    // Only collections now: every storefront uses the one look (F 2026-11-25).
    const body = gpEl('div', 'lokgp-b'); body.id = 'lok-gp-body';
    if (!_gpOpen) body.hidden = true;
    panel.appendChild(body);
    gpColsTab(body, W);
  };

  const gpLookTab = (body) => {
    const pick = _gpPendingLook || _galLook;
    const opts = gpEl('div', 'lokgp-opts');
    [['classic', 'Classic', 'Your details on the left, listings beside them.'],
     ['gallery', 'Gallery', 'A big cover photo and a wall of your work, with search and filters.']].forEach(([k, name, desc]) => {
      const b = gpEl('button', 'lokgp-opt'); b.type = 'button';
      b.setAttribute('aria-pressed', pick === k ? 'true' : 'false');
      b.appendChild(gpThumb(k)); b.appendChild(gpEl('b', null, name)); b.appendChild(gpEl('span', null, desc));
      if (_galLook === k) b.appendChild(gpEl('span', 'lokgp-now', 'Showing now'));
      b.addEventListener('click', () => { _gpPendingLook = k === _galLook ? null : k; renderGalleryPanel(); });
      opts.appendChild(b);
    });
    body.appendChild(opts);
    const acts = gpEl('div', 'lokgp-acts');
    // Nothing picked yet: offer a look at the OTHER layout on their own page.
    const pvLook = _gpPendingLook || (_galLook === 'gallery' ? 'classic' : 'gallery');
    if (_galSlug) {
      const pv = gpEl('a', 'lokgp-btn q', 'Preview ' + (pvLook === 'gallery' ? 'Gallery' : 'Classic') + ' on my storefront');
      pv.href = gpStoreUrl(pvLook); pv.target = '_blank'; pv.rel = 'noopener';
      acts.appendChild(pv);
    }
    const use = gpEl('button', 'lokgp-btn', 'Use ' + (pick === 'gallery' ? 'Gallery' : 'Classic')); use.type = 'button';
    if (!_gpPendingLook) use.style.display = 'none';
    const err = gpEl('p', 'lokgp-err'); err.style.display = 'none';
    use.addEventListener('click', async () => {
      if (!_gpPendingLook) return;
      use.disabled = true; use.textContent = 'Saving…';
      try {
        const c = await window.LokaliSupabaseReady;
        const r = await c.rpc('set_storefront_look', { p_vendors_id: _galVendorId, p_look: _gpPendingLook });
        if (r && r.error) throw new Error(r.error.message || 'save');
        _galLook = _gpPendingLook; _gpPendingLook = null;
        renderGalleryPanel();
      } catch (e) {
        const m = String((e && e.message) || '');
        err.textContent = /LOKALI_LIMIT_REACHED:/.test(m) ? m.split('LOKALI_LIMIT_REACHED:')[1].trim() : 'That did not save. Please try again.';
        err.style.display = '';
        use.disabled = false; use.textContent = 'Use ' + (pick === 'gallery' ? 'Gallery' : 'Classic');
      }
    });
    acts.appendChild(use);
    acts.appendChild(gpEl('span', 'lokgp-note', 'Your listings, prices and reviews stay the same in both. Switch back any time.'));
    body.appendChild(acts);
    body.appendChild(err);
    body.appendChild(gpEl('p', 'lokgp-note', _isProPlan
      ? 'The big cover photo uses the first of your cover photos on the Profile page. Drag your best one to the front there.'
      : 'The cover uses the one cover photo on your Profile page. No photo yet? Your name sits on a soft lavender band.'));
  };

  const gpColsTab = (body, W) => {
    const two = gpEl('div', 'lokgp-two');
    const left = gpEl('div'); const right = gpEl('div');
    two.appendChild(left); two.appendChild(right); body.appendChild(two);
    const err = gpEl('p', 'lokgp-err'); err.style.display = 'none';
    const fail = (m) => { err.textContent = m || 'That did not save. Please try again.'; err.style.display = ''; };

    // F 2026-12-06: the "narrow by" cards became one link under the preview, and the
    // Collections / Artists word switch is gone (a storefront's saved word is kept).
    // the list
    const list = gpEl('div', 'lokgp-list');
    const move = async (i, d) => {
      const j = i + d; if (j < 0 || j >= _galArtists.length) return;
      const arr = _galArtists.slice(); const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      _galArtists = arr; renderGalleryPanel();
      try {
        const c = await window.LokaliSupabaseReady;
        for (let k = 0; k < arr.length; k++) {
          if (arr[k].sort_order === k) continue;
          const r = await c.from('vendor_artists').update({ sort_order: k }).eq('id', arr[k].id);
          if (r && r.error) throw new Error('order');
          arr[k].sort_order = k;
        }
      } catch (e) { _galNotice = 'The new order did not save. Please try again.'; renderGalleryPanel(); }
    };
    _galArtists.forEach((a, i) => {
      const row = gpEl('div', 'lokgp-row' + (a.is_hidden ? ' off' : ''));
      const av = gpEl('div', 'lokgp-av');
      if (a.photo_url && /^https:\/\//.test(a.photo_url)) { const im = document.createElement('img'); im.src = a.photo_url; im.alt = ''; av.appendChild(im); }
      else av.textContent = String(a.name || '?').trim().charAt(0).toUpperCase();
      const nm = gpEl('div', 'lokgp-nm'); nm.appendChild(gpEl('b', null, a.name));
      const n = galCount(a.id);
      nm.appendChild(gpEl('span', null, n + ' ' + (n === 1 ? W.count1 : W.countN) + (a.is_hidden ? ' · hidden' : '')));
      const up = gpEl('button', 'lokgp-mini', '↑'); up.type = 'button'; up.setAttribute('aria-label', 'Move ' + a.name + ' up'); up.disabled = i === 0;
      const dn = gpEl('button', 'lokgp-mini', '↓'); dn.type = 'button'; dn.setAttribute('aria-label', 'Move ' + a.name + ' down'); dn.disabled = i === _galArtists.length - 1;
      up.addEventListener('click', () => move(i, -1)); dn.addEventListener('click', () => move(i, 1));
      const items = gpEl('button', 'lokgp-link', _galPicking === a.id ? 'Done' : 'Pick listings'); items.type = 'button';
      items.addEventListener('click', () => { _galPicking = _galPicking === a.id ? null : a.id; renderGalleryPanel(); });
      const sw = gpEl('button', 'lokgp-sw'); sw.type = 'button'; sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-checked', a.is_hidden ? 'false' : 'true'); sw.setAttribute('aria-label', 'Show ' + a.name + ' to shoppers');
      sw.addEventListener('click', async () => {
        const next = !a.is_hidden; a.is_hidden = next; renderGalleryPanel();
        try {
          const c = await window.LokaliSupabaseReady;
          const r = await c.from('vendor_artists').update({ is_hidden: next }).eq('id', a.id);
          if (r && r.error) throw new Error('hide');
        } catch (e) { a.is_hidden = !next; _galNotice = 'That did not save. Please try again.'; renderGalleryPanel(); }
      });
      const rm = gpEl('button', 'lokgp-link', 'Remove'); rm.type = 'button'; rm.style.color = '#6E6A85';
      rm.addEventListener('click', async () => {
        const q = galArtMode()
          ? 'Remove ' + a.name + '? Their pieces stay listed, without a name beside them.'
          : 'Remove the ' + (/collection$/i.test(String(a.name).trim()) ? a.name : a.name + ' collection') + '? Its listings stay on your storefront, just not grouped.';
        // Done-check 2026-11-23 (UX): the new Gallery panel gets the same 8-second
        // Undo as the older panel instead of a browser pop-up.
        if (window.LokaliUndo) {
          const idx = _galArtists.indexOf(a);
          const links = JSON.parse(JSON.stringify(_galLinks));
          _galArtists = _galArtists.filter((x) => x.id !== a.id);
          Object.keys(_galLinks).forEach((pid) => { _galLinks[pid] = _galLinks[pid].filter((x) => x !== a.id); });
          if (_galPicking === a.id) _galPicking = null;
          renderGalleryPanel();
          window.LokaliUndo.show({
            text: (galArtMode() ? a.name : (/collection$/i.test(String(a.name).trim()) ? a.name : a.name + ' collection')) + ' removed',
            onUndo: () => { _galArtists.splice(Math.max(0, idx), 0, a); _galLinks = links; renderGalleryPanel(); },
            onCommit: async () => {
              const r2 = await galSAPI().artists.remove(a.id);
              if (r2 && r2.error) {
                _galArtists.splice(Math.max(0, idx), 0, a); _galLinks = links;
                _galNotice = 'That did not save. Please try again.'; renderGalleryPanel(); return;
              }
              syncGalleryFields();
            }
          });
          return;
        }
        if (!window.confirm(q)) return;
        const r = await galSAPI().artists.remove(a.id);
        if (r && r.error) { _galNotice = 'That did not save. Please try again.'; renderGalleryPanel(); return; }
        _galArtists = _galArtists.filter((x) => x.id !== a.id);
        Object.keys(_galLinks).forEach((pid) => { _galLinks[pid] = _galLinks[pid].filter((x) => x !== a.id); });
        if (_galPicking === a.id) _galPicking = null;
        renderGalleryPanel(); syncGalleryFields();
      });
      row.appendChild(av); row.appendChild(nm); row.appendChild(up); row.appendChild(dn); row.appendChild(items); row.appendChild(sw); row.appendChild(rm);
      list.appendChild(row);
      if (_galPicking === a.id) {
        const pk = gpEl('div', 'lokgp-pick');
        if (!products.length) pk.appendChild(gpEl('p', 'lokgp-note', 'Add a listing first, then come back to put it here.'));
        products.forEach((p) => {
          const lab = document.createElement('label');
          const cb = document.createElement('input'); cb.type = 'checkbox';
          cb.checked = (_galLinks[p.id] || []).indexOf(a.id) >= 0;
          cb.addEventListener('change', async () => {
            cb.disabled = true;
            try { if (cb.checked) await galLinkAdd(p.id, a.id); else await galLinkDel(p.id, a.id); }
            catch (e) {
              cb.checked = !cb.checked;
              const m = String((e && e.message) || '');
              fail(/LOKALI_LIMIT_REACHED:/.test(m) ? m.split('LOKALI_LIMIT_REACHED:')[1].trim() : null);
            }
            cb.disabled = false;
            const sub = row.querySelector('.lokgp-nm span');
            const nn = galCount(a.id);
            if (sub) sub.textContent = nn + ' ' + (nn === 1 ? W.count1 : W.countN) + (a.is_hidden ? ' · hidden' : '');
            gpDrawPreview(right, W);
          });
          lab.appendChild(cb); lab.appendChild(document.createTextNode(p.product_name || 'Untitled listing'));
          pk.appendChild(lab);
        });
        list.appendChild(pk);
      }
    });
    if (_galArtists.length) {
      const addWrap = document.createElement('details'); addWrap.className = 'lokgp-add';
      addWrap.appendChild(gpEl('summary', null, '+ ' + W.add));
      addWrap.appendChild(galBuildAddForm({ save: true }));
      list.appendChild(addWrap);
    } else {
      // No collections yet: the form is the whole job, so no "+ Add" heading above it.
      const f = galBuildAddForm({ save: true });
      f.style.borderTop = '0'; f.style.margin = '0'; f.style.padding = '14px';
      list.appendChild(f);
    }
    left.appendChild(list);
    const unsorted = products.filter((p) => !(_galLinks[p.id] || []).length).length;
    if (_galArtists.length && unsorted) {
      left.appendChild(gpEl('p', 'lokgp-note', unsorted + (unsorted === 1 ? ' listing isn\'t' : ' listings aren\'t') + ' in ' + (galArtMode() ? 'an ' : 'a ') + W.one + ' yet. Shoppers still see ' + (unsorted === 1 ? 'it' : 'them') + ' under All.'));
    }
    left.appendChild(err);
    gpDrawPreview(right, W);
  };

  const gpDrawPreview = (host, W) => {
    host.innerHTML = '';
    const box = gpEl('div', 'lokgp-prev');
    box.appendChild(gpEl('div', 't', 'What shoppers see above your listings'));
    const { chips, kinds } = galShopperChips();
    // Same as the storefront: names only, no counts (F 2026-12-06).
    if (chips.length >= 3) {
      const c = gpEl('div', 'c');
      chips.forEach((x) => { c.appendChild(gpEl('span', x.on ? 'on' : null, x.t)); });
      box.appendChild(c);
    }
    const wl = W.title.toLowerCase();
    const withListings = _galArtists.filter((a) => !a.is_hidden && galCount(a.id) > 0).length;
    let why = '';
    if (_galBrowseBy === 'kinds') why = chips.length >= 3 ? 'Shoppers see your listings grouped by kind.' : 'Once two kinds have two listings each, they show here.';
    else if (chips.length < 3) why = 'Add two ' + wl + ' with listings and they show here.';
    else if (kinds) why = (_galArtists.length ? 'Until two ' + wl + ' have listings' : 'Until you add two ' + wl) + ', shoppers see your listings grouped by kind.';
    if (why) box.appendChild(gpEl('p', null, why));
    // The old "narrow by" choice, now one quiet link.
    const swap = (_galBrowseBy === 'kinds') ? ['collections', 'Use my ' + wl + ' instead']
      : (withListings >= 2 ? ['kinds', 'Group by kind instead'] : null);
    if (swap) {
      const l = gpEl('button', 'lokgp-link', swap[1]); l.type = 'button';
      l.style.cssText = 'margin:0 12px 12px;padding:0;font-size:12px;';
      l.addEventListener('click', async () => {
        const prev = _galBrowseBy; _galBrowseBy = swap[0]; renderGalleryPanel();
        if (!(await galPrefsSet({ browse_by: swap[0] }))) { _galBrowseBy = prev; _galNotice = 'That did not save. Please try again.'; renderGalleryPanel(); }
      });
      box.appendChild(l);
    }
    host.appendChild(box);
  };

  // The add-a-collection form, shared by the older box and the Gallery panel.
  const galBuildAddForm = (opts) => {
    const W = galW();
    const btnWord = opts && opts.save ? 'Save ' + W.one : W.add;
    const form = document.createElement('div');
    form.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;padding-top:12px;margin-top:4px;border-top:1px solid #F1F0F5;';
    const mk = (ph, max) => { const i = document.createElement('input'); i.className = 'w-input'; i.placeholder = ph; i.maxLength = max; i.style.cssText = 'width:100%;box-sizing:border-box;font-family:inherit;margin:0;min-height:48px;border:1px solid #9478DC;border-radius:12px;font-size:16px;color:#45415A;'; return i; };
    const fName = mk(W.name, 80);
    const fOrigin = mk('Where they are from (optional)', 60);
    const fBio = document.createElement('textarea'); fBio.className = 'w-input'; fBio.placeholder = W.bio; fBio.maxLength = 600; fBio.rows = 2;
    fBio.style.cssText = 'width:100%;box-sizing:border-box;font-family:inherit;margin:0;grid-column:1/-1;min-height:96px;border:1px solid #9478DC;border-radius:12px;font-size:16px;color:#45415A;';
    // Photo picker in the dashboard's own style: the browser's file button is
    // hidden and a quiet button stands in for it, with the chosen file's name beside it.
    const photoWrap = document.createElement('div');
    photoWrap.style.cssText = 'grid-column:1/-1;display:flex;flex-wrap:wrap;align-items:center;gap:10px;';
    const fPhoto = document.createElement('input'); fPhoto.type = 'file'; fPhoto.accept = 'image/*';
    fPhoto.id = 'lok-collection-photo';
    fPhoto.style.cssText = 'position:absolute;width:1px;height:1px;opacity:0;overflow:hidden;clip:rect(0 0 0 0);';
    const photoBtn = document.createElement('label'); photoBtn.htmlFor = 'lok-collection-photo';
    photoBtn.style.cssText = 'display:inline-flex;align-items:center;gap:8px;padding:0 14px;min-height:44px;border:1.5px dashed #CFC4E6;border-radius:12px;background:#fff;color:#45415A;font-size:14px;font-weight:600;line-height:1.2;cursor:pointer;';
    photoBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/></svg>';
    const photoBtnTxt = document.createElement('span'); photoBtnTxt.textContent = galArtMode() ? 'Add a photo (optional)' : 'Add a cover photo (optional)';
    photoBtn.appendChild(photoBtnTxt);
    const photoName = document.createElement('span'); photoName.style.cssText = 'font-size:12px;line-height:1.45;color:#6E6A85;';
    photoName.textContent = '';
    fPhoto.addEventListener('change', () => {
      const f = fPhoto.files && fPhoto.files[0];
      photoName.textContent = f ? f.name : '';
      photoBtnTxt.textContent = f ? 'Change photo' : (galArtMode() ? 'Add a photo (optional)' : 'Add a cover photo (optional)');
    });
    fPhoto.addEventListener('focus', () => { photoBtn.style.outline = '2px solid #9478DC'; photoBtn.style.outlineOffset = '2px'; });
    fPhoto.addEventListener('blur', () => { photoBtn.style.outline = ''; });
    photoWrap.appendChild(fPhoto); photoWrap.appendChild(photoBtn); photoWrap.appendChild(photoName);
    const msg = document.createElement('div'); msg.style.cssText = 'grid-column:1/-1;font-size:14px;color:#B42318;min-height:1em;';
    const addB = document.createElement('button'); addB.type = 'button'; addB.textContent = btnWord;
    addB.style.cssText = galBtnCss + 'background:#fff;border:1px solid #45415A;color:#45415A;justify-self:start;'; // v6: quiet, the page's violet button is Add a product
    addB.addEventListener('click', async () => {
      const name = fName.value.trim();
      msg.textContent = '';
      if (!name) { msg.textContent = 'Enter a name first.'; fName.focus(); return; }
      addB.disabled = true; addB.textContent = 'Saving…';
      try {
        let photo = null;
        const file = fPhoto.files && fPhoto.files[0];
        if (file) {
          const up = await galSAPI().storage.uploadImage(_galVendorId, 'artist', file);
          photo = up?.url || up?.data?.url || null;
          if (!photo) throw new Error('photo');
        }
        const r = await galSAPI().artists.create(_galVendorId, {
          name, origin: (galArtMode() && fOrigin.value.trim()) || null, bio: fBio.value.trim() || null,
          photo_url: photo, sort_order: _galArtists.length
        });
        if (!r || r.error || !r.data) throw new Error((r && r.error && r.error.message) || 'save');
        _galArtists.push(r.data);
        _galPanelOpen = true;
        galRerender(); syncGalleryFields();
      } catch (e) {
        const m = String((e && e.message) || '');
        msg.textContent = /LOKALI_LIMIT_REACHED:/.test(m) ? m.split('LOKALI_LIMIT_REACHED:')[1].trim()
          : (m === 'photo' ? 'The photo did not upload. Try a smaller image, or add it without one.' : 'That did not save. Please try again.');
        addB.disabled = false; addB.textContent = btnWord;
      }
    });
    if (!galArtMode()) fName.style.gridColumn = '1/-1'; // alone on its row: as wide as the description under it
    form.appendChild(fName);
    if (galArtMode()) form.appendChild(fOrigin);
    form.appendChild(fBio); form.appendChild(photoWrap); form.appendChild(msg); form.appendChild(addB);
    return form;
  };

  const ensureGalleryFieldsUI = () => {
    if (_galFieldsMounted || !_galAvailable || !_galArtists.length) return;
    const anchor = el.fieldDescription();
    const host = anchor ? anchor.parentElement : null;
    if (!host) return;
    const wrap = document.createElement('div');
    wrap.id = 'lok-artwork-details';
    wrap.style.cssText = 'margin:14px 0 16px;width:100%;box-sizing:border-box;font-family:' + GAL_FONT + ';';
    wrap.innerHTML =
      '<div style="font-size:14px;line-height:1.45;font-weight:600;color:#45415A;margin-bottom:2px;"><span data-gal-title></span> <span style="font-weight:400;color:#6E6A85;">(optional)</span></div>' +
      '<p data-gal-sub style="font-size:12px;line-height:1.45;color:#6E6A85;margin:0 0 8px;"></p>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;">' +
      '<select data-gal-artist class="w-select" style="width:100%;box-sizing:border-box;font-family:inherit;margin:0;background-color:#fff;color:#45415A;border:1px solid #E7E1F3;border-radius:8px;min-height:42px;padding:8px 12px;"></select>' +
      '<input data-gal-medium class="w-input" maxlength="80" placeholder="Medium, for example oil on canvas" style="width:100%;box-sizing:border-box;font-family:inherit;margin:0;">' +
      '<input data-gal-dims class="w-input" maxlength="60" placeholder="Size, for example 24 x 36 in" style="width:100%;box-sizing:border-box;font-family:inherit;margin:0;">' +
      '</div>' +
      '<div data-gal-multi style="display:none;flex-wrap:wrap;gap:8px;margin-top:2px;"></div>' +
      '<p data-gal-hint style="font-size:12px;color:#6E6A85;margin:8px 0 0;line-height:1.45;">For a one-of-a-kind piece set the stock to 1. When it sells, set it to 0 and the page shows it as Sold.</p>';
    host.appendChild(wrap);
    wrap.querySelector('[data-gal-artist]').addEventListener('change', (e) => {
      const v = e.target.value; _galArtistId = v === '' ? null : Number(v);
    });
    wrap.querySelector('[data-gal-medium]').addEventListener('input', (e) => { _galMedium = e.target.value.trim() || null; });
    wrap.querySelector('[data-gal-dims]').addEventListener('input', (e) => { _galDimensions = e.target.value.trim() || null; });
    _galFieldsMounted = true;
  };

  const syncGalleryFields = () => {
    const wrap = document.getElementById('lok-artwork-details');
    if (!wrap) return;
    const W = galW(), art = galArtMode();
    wrap.style.display = _galArtists.length ? '' : 'none';
    wrap.querySelector('[data-gal-title]').textContent = art ? 'Artwork details' : 'Collection';
    wrap.querySelector('[data-gal-sub]').textContent = art
      ? 'Shown on your storefront under the title of the piece.'
      : 'Which collection this listing belongs to on your storefront.';
    const sel = wrap.querySelector('[data-gal-artist]');
    sel.innerHTML = '';
    const none = document.createElement('option'); none.value = ''; none.textContent = W.none;
    sel.appendChild(none);
    _galArtists.forEach((a) => {
      const o = document.createElement('option'); o.value = String(a.id); o.textContent = a.name;
      sel.appendChild(o);
    });
    if (_galArtistId != null && !_galArtists.some((a) => a.id === _galArtistId)) _galArtistId = null;
    sel.value = _galArtistId == null ? '' : String(_galArtistId);
    // GALLERY PAGE SETUP: a listing can sit in several collections (F 2026-11-21).
    const multi = wrap.querySelector('[data-gal-multi]');
    sel.style.display = _galV2 ? 'none' : '';
    multi.style.display = _galV2 ? 'flex' : 'none';
    if (_galV2) {
      wrap.querySelector('[data-gal-title]').textContent = art ? 'Artist and artwork details' : 'Collections';
      wrap.querySelector('[data-gal-sub]').textContent = art
        ? 'Tap who made it (more than one is fine), then add the medium and size.'
        : 'Tap every collection this listing belongs to. Tap again to take it out.';
      _galSel = _galSel.filter((id) => _galArtists.some((a) => a.id === id));
      multi.innerHTML = '';
      _galArtists.forEach((a) => {
        const on = _galSel.indexOf(a.id) >= 0;
        const b = document.createElement('button'); b.type = 'button';
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.textContent = (on ? '\u2713 ' : '') + a.name;
        b.style.cssText = 'font-family:inherit;font-size:14px;padding:7px 13px;border-radius:999px;cursor:pointer;line-height:1.3;' +
          (on ? 'background:#fff;border:1.5px solid #45415A;color:#45415A;font-weight:600;' : 'background:#fff;border:1px solid #E7E1F3;color:#6E6A85;');
        b.addEventListener('click', () => {
          const i = _galSel.indexOf(a.id);
          if (i >= 0) _galSel.splice(i, 1); else _galSel.push(a.id);
          syncGalleryFields();
        });
        multi.appendChild(b);
      });
    }
    const med = wrap.querySelector('[data-gal-medium]'), dim = wrap.querySelector('[data-gal-dims]');
    med.value = _galMedium || ''; dim.value = _galDimensions || '';
    med.style.display = art ? '' : 'none';
    dim.style.display = art ? '' : 'none';
    wrap.querySelector('[data-gal-hint]').style.display = art ? '' : 'none';
  };

  // ── #96-LISTING: per-product specialty (one optional subcategory slug) ─────
  // Taxonomy comes from the live `subcategory` table (an approved suggestion
  // appears on next page load, no script change); the selector only mounts
  // when the taxonomy AND the vendor's category are known — otherwise the
  // form behaves exactly as before and buildPayload omits the key entirely,
  // leaving the column untouched. vendors.subcategories is trigger-derived
  // from these tags server-side; The Market reads it unchanged.
  let _subcatList = null;        // [{slug,label}] for the vendor's category
  let _subcatCategoryId = null;
  let _selectedSubcat = null;    // slug | null ("None")
  let _subcatUiMounted = false;
  let _subcatPendingSuggs = [];
  let _subcatVendorTags = [];    // vendors.subcategories (trigger-derived from this vendor's listings)
  let _subcatDefaulted = false;  // true while a NEW listing sits on the auto-picked tag
  const SUBCAT_LABEL_RE = /^[A-Za-z0-9&'’\-+/() ]+$/;

  // The tag most of this vendor's listings already carry (ties → first seen),
  // else the storefront's first tag. Only a slug the current list knows is
  // used, so the dropdown never opens on a value the vendor can't see.
  const defaultSubcatForNew = () => {
    const counts = {}; const order = [];
    (Array.isArray(products) ? products : []).forEach(x => {
      const sl = x && typeof x.subcategory === 'string' ? x.subcategory : '';
      if (!sl) return;
      if (!counts[sl]) { counts[sl] = 0; order.push(sl); }
      counts[sl] += 1;
    });
    let best = null;
    order.forEach(sl => { if (best == null || counts[sl] > counts[best]) best = sl; });
    if (!best && _subcatVendorTags.length) best = _subcatVendorTags[0];
    if (!best) return null;
    if (_subcatList && !_subcatList.some(s => s.slug === best)) return null;
    return best;
  };

  const loadSubcatTaxonomy = async () => {
    try {
      const sapi = window.LokaliSupabaseAPI;
      // capabilities.listingSubcategory: only mount when the LOADED client
      // whitelists products.subcategory — a stale cached client (7-day @v1.4
      // window) would strip the field in pick() and silently drop the
      // vendor's choice under a success toast. No flag -> no selector.
      if (!sapi?.capabilities?.listingSubcategory) return;
      if (!sapi?.subcategories?.list || !window.LokaliAPI?.vendors?.me) return;
      const [meRes, taxRes, suggRes] = await Promise.all([
        window.LokaliAPI.vendors.me().catch(() => null),
        sapi.subcategories.list().catch(() => null),
        sapi.subcategories.mySuggestions ? sapi.subcategories.mySuggestions().catch(() => null) : Promise.resolve(null),
      ]);
      const vendor = meRes?.data?.vendor || meRes?.data;
      const catRaw = vendor?.categories_id;
      _foodShop = (Array.isArray(catRaw) ? catRaw : [catRaw]).some((c) => String(c) === '6'); applyFoodShipRule(); // Food storefront: shipping waits for the food answer
      _subcatCategoryId = Array.isArray(catRaw) ? Number(catRaw[0]) : (catRaw != null ? Number(catRaw) : null);
      _subcatVendorTags = Array.isArray(vendor?.subcategories) ? vendor.subcategories.filter(x => typeof x === 'string' && x) : [];
      if (taxRes && !taxRes.error && Array.isArray(taxRes.data) && _subcatCategoryId != null) {
        _subcatList = taxRes.data
          .filter(r => r && Number(r.category_id) === _subcatCategoryId && r.slug && r.label)
          .map(r => ({ slug: r.slug, label: r.label }));
      }
      if (suggRes && !suggRes.error && Array.isArray(suggRes.data)) {
        // Pending chips + a green "approved ✓" for anything approved in the
        // last 7 days — the vendor's answer without leaving the form.
        const RECENT = Date.now() - 7 * 24 * 60 * 60 * 1000;
        _subcatPendingSuggs = suggRes.data.filter(r =>
          r && Number(r.category_id) === _subcatCategoryId &&
          (r.status === 'pending' ||
           (r.status === 'approved' && r.reviewed_at && Date.parse(r.reviewed_at) > RECENT)));
      }
      ensureSubcatUI();
      renderSubcatPills();
    } catch (e) {}
  };

  const ensureSubcatUI = () => {
    if (_subcatUiMounted || !_subcatList || !_subcatList.length) return;
    const anchor = el.fieldDescription();
    const host = anchor ? anchor.parentElement : null;
    if (!host) return;
    const wrap = document.createElement('div');
    wrap.id = 'lok-product-subcat';
    // Mounted INSIDE the description field's wrapper cell (below the textarea),
    // NOT as a sibling: the form is a Webflow grid (`_2-columns`) with
    // explicitly placed w-node cells — a new direct grid child gets
    // auto-placed into a leftover cell (it rendered top-right, clipped, on
    // first ship). Inside the cell = normal flow in SERVICE DETAILS.
    wrap.style.cssText = "margin:14px 0 0;width:100%;box-sizing:border-box;background:#F6F4FA;border-radius:8px;padding:12px 14px;font-family:'Plus Jakarta Sans',system-ui,sans-serif;";
    wrap.innerHTML =
      '<div style="font-size:14px;line-height:1.45;font-weight:600;color:#33254E;margin-bottom:2px;">What kind of product is this?</div>' +
      '<p style="font-size:12px;line-height:1.45;color:#6E6A85;margin:0 0 10px;">Shoppers use this to narrow The Market. Pick the closest match, or leave it on None.</p>' +
      '<select data-subcat-select aria-label="What kind of product is this?" style="display:block;width:100%;max-width:420px;font-family:inherit;font-size:16px;padding:9px 12px;min-height:48px;border:1px solid #9478DC;border-radius:12px;background:#fff;color:#45415A;cursor:pointer;box-sizing:border-box;"></select>' +
      '<p data-subcat-note style="display:none;font-size:12px;color:#6B6787;margin:8px 0 0;line-height:1.45;"></p>' +
      // The suggest box is folded behind one link: most vendors only ever pick
      // from the list, and the open input + button read like a required field.
      '<button type="button" data-subcat-fold style="display:inline-block;margin-top:10px;padding:0;border:0;background:none;font-family:inherit;font-size:12px;font-weight:600;color:#45415A;cursor:pointer;text-decoration:underline;">None of these fit? Suggest a new one</button>' +
      '<div data-subcat-suggest-wrap style="display:none;border-top:1px dashed #DCD2F2;margin-top:12px;padding-top:10px;">' +
        '<div style="display:flex;gap:6px;">' +
          '<input data-subcat-suggest maxlength="40" placeholder="For example, power washing" style="flex:1;min-width:0;font-family:inherit;font-size:16px;padding:8px 12px;border:1px solid #C9BDE8;border-radius:8px;background:#fff;color:#45415A;">' +
          '<button type="button" data-subcat-suggest-btn style="font-family:inherit;font-size:14px;font-weight:600;min-height:44px;padding:0 16px;border-radius:12px;border:1px solid #45415A;background:#fff;color:#45415A;cursor:pointer;">Suggest</button>' +
        '</div>' +
        '<p style="font-size:12px;color:#6E6A85;margin:8px 0 0;line-height:1.45;">We review new ones first so the filters stay tidy. Once approved, yours shows up here for everyone.</p>' +
        '<p data-subcat-hint style="font-size:12px;color:#6B6787;margin:8px 0 0;line-height:1.45;"></p>' +
        '<div data-subcat-pending style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;"></div>' +
      '</div>';
    host.appendChild(wrap);
    const sel = wrap.querySelector('[data-subcat-select]');
    sel.addEventListener('change', () => { _selectedSubcat = sel.value || null; _subcatDefaulted = false; renderSubcatNote(); });
    wrap.querySelector('[data-subcat-fold]').addEventListener('click', () => {
      openSubcatFold();
      try { wrap.querySelector('[data-subcat-suggest]').focus(); } catch (e) {}
    });
    wrap.querySelector('[data-subcat-suggest-btn]').addEventListener('click', submitSubcatSuggestion);
    const inp = wrap.querySelector('[data-subcat-suggest]');
    inp.addEventListener('input', subcatTypeahead);
    inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); submitSubcatSuggestion(); } });
    _subcatUiMounted = true;
  };

  // Fills the Specialty <select> (was a pill radiogroup until v1.4.297 —
  // long categories overflowed the form; a dropdown stays compact). Options
  // are alphabetical; the function keeps its old name so every call site
  // (typeahead, exists-branch, showFormView) works unchanged.
  const renderSubcatPills = () => {
    const sel = document.querySelector('#lok-product-subcat [data-subcat-select]');
    if (!sel || !_subcatList) return;
    sel.innerHTML = '';
    const mk = (label, slug) => {
      const o = document.createElement('option');
      o.value = slug == null ? '' : slug;
      o.textContent = label;
      sel.appendChild(o);
    };
    mk('None', null);
    // A saved tag missing from the category's current list still renders —
    // visible + deselectable, never a silently-invisible current value.
    if (_selectedSubcat && !_subcatList.some(s => s.slug === _selectedSubcat)) mk(_selectedSubcat, _selectedSubcat);
    _subcatList.slice().sort((a, b) => a.label.localeCompare(b.label)).forEach(s => mk(s.label, s.slug));
    sel.value = _selectedSubcat == null ? '' : _selectedSubcat;
    renderSubcatNote();
    renderSubcatPending();
  };

  const openSubcatFold = () => {
    const w = document.querySelector('#lok-product-subcat [data-subcat-suggest-wrap]');
    const b = document.querySelector('#lok-product-subcat [data-subcat-fold]');
    if (w) w.style.display = 'block';
    if (b) b.style.display = 'none';
  };

  const renderSubcatNote = () => {
    const note = document.querySelector('#lok-product-subcat [data-subcat-note]');
    if (!note) return;
    const show = _subcatDefaulted && !!_selectedSubcat;
    note.textContent = show ? 'Set to match your other products. Change it if this one is different.' : '';
    note.style.display = show ? 'block' : 'none';
  };

  const renderSubcatPending = () => {
    const box = document.querySelector('#lok-product-subcat [data-subcat-pending]');
    if (!box) return;
    box.innerHTML = '';
    if (_subcatPendingSuggs.length) openSubcatFold(); // a vendor with a suggestion in flight sees its status
    _subcatPendingSuggs.forEach(p => {
      const chip = document.createElement('span');
      const approved = p.status === 'approved';
      chip.textContent = approved
        ? ((p.final_label || p.suggested_label) + ' · approved ✓')
        : (p.suggested_label + ' · under review');
      chip.style.cssText = approved
        ? 'font-size:12px;padding:4px 12px;border-radius:999px;background:#EDFAF3;color:#1A6640;border:1px solid #A8DFC4;'
        : 'font-size:12px;padding:4px 12px;border-radius:999px;background:#FBF3D9;color:#8A6A00;border:1px solid #E8D48A;';
      box.appendChild(chip);
    });
  };

  const setSubcatHint = (text, tone) => {
    const hint = document.querySelector('#lok-product-subcat [data-subcat-hint]');
    if (!hint) return;
    hint.textContent = text || '';
    hint.style.color = tone === 'error' ? '#B3400F' : (tone === 'ok' ? '#1A6640' : '#6B6787');
  };

  const subcatTypeahead = () => {
    const inp = document.querySelector('#lok-product-subcat [data-subcat-suggest]');
    const hint = document.querySelector('#lok-product-subcat [data-subcat-hint]');
    if (!inp || !hint || !_subcatList) return;
    const q = String(inp.value || '').trim().toLowerCase();
    hint.innerHTML = '';
    if (q.length < 2) return;
    const match = _subcatList.find(s => s.label.toLowerCase().includes(q));
    if (!match) return;
    hint.appendChild(document.createTextNode('Did you mean '));
    const link = document.createElement('span');
    link.textContent = match.label;
    link.style.cssText = 'color:#45415A;font-weight:600;cursor:pointer;text-decoration:underline;';
    link.addEventListener('click', () => {
      if (_subcatList.some(s => s.slug === match.slug)) {
        _selectedSubcat = match.slug;
        _subcatDefaulted = false;
        renderSubcatPills();
        inp.value = '';
        setSubcatHint('Selected. It saves with this product.', 'ok');
      }
    });
    hint.appendChild(link);
    hint.appendChild(document.createTextNode('? Tap it to select.'));
    hint.style.color = '#6B6787';
  };

  const submitSubcatSuggestion = async () => {
    const inp = document.querySelector('#lok-product-subcat [data-subcat-suggest]');
    if (!inp) return;
    const label = String(inp.value || '').replace(/\s+/g, ' ').trim();
    if (_subcatCategoryId == null) { setSubcatHint('Pick your business category on the profile page first.', 'error'); return; }
    if (label.length < 3 || label.length > 40 || !SUBCAT_LABEL_RE.test(label) || !/[A-Za-z0-9]/.test(label)) {
      setSubcatHint('3–40 characters: letters, numbers and simple punctuation.', 'error');
      return;
    }
    const sapi = window.LokaliSupabaseAPI;
    if (!sapi?.subcategories?.suggest) return;
    setSubcatHint('Sending…');
    try {
      // Attach the listing being edited (if any) — approval then auto-tags it.
      const out = await sapi.subcategories.suggest(_subcatCategoryId, label,
        editingId ? { products_id: editingId } : null);
      const d = out?.data;
      if (!d || out.error) { setSubcatHint('Hit a snag. Try again in a moment.', 'error'); return; }
      if (d.ok) {
        _subcatPendingSuggs.unshift({ category_id: _subcatCategoryId, suggested_label: label, status: 'pending' });
        renderSubcatPending();
        inp.value = '';
        // #136: no product id exists yet in add mode, so remember the label and
        // link it once the save produces one.
        if (!editingId) _pendingSubcatLabels.push(label);
        setSubcatHint(editingId
          ? 'Thanks! Once approved, this product gets the tag automatically.'
          : 'Thanks! Save this product and it gets the tag automatically once approved.', 'ok');
      } else if (d.reason === 'exists' && d.slug) {
        // Select the returned slug directly — even if this page's taxonomy is
        // stale, the unknown-slug pill renders it (never "reload" advice that
        // would destroy an unsaved draft).
        _selectedSubcat = d.slug;
        _subcatDefaulted = false;
        renderSubcatPills();
        inp.value = '';
        setSubcatHint('That one already exists, so we selected it for you.', 'ok');
      } else if (d.reason === 'already_suggested') setSubcatHint('You already suggested this one. It’s under review.', 'error');
      else if (d.reason === 'pending_limit') setSubcatHint('You have 3 suggestions under review. Hang tight!', 'error');
      else if (d.reason === 'invalid_label') setSubcatHint('3–40 characters: letters, numbers and simple punctuation.', 'error');
      else setSubcatHint('Couldn’t submit that. Try different wording.', 'error');
    } catch (e) { setSubcatHint('Hit a snag. Try again in a moment.', 'error'); }
  };

  // ---------------------------------------------------------------------------
  // Keep a half-finished NEW listing through a page reload (Art Balloon,
  // 2026-11-29, iPhone Chrome: opening the photo picker reloaded the tab; two
  // uploaded photos and everything typed were gone, twice). iOS never fires
  // `beforeunload`, so the Zoom Drain warning (2026-11-06) can't help there.
  // We keep the typed fields, the picked tag/lead time and the URLs of photos
  // ALREADY uploaded in localStorage, keyed by storefront id (a linked second
  // storefront never gets the other's draft), and offer them back on the next
  // visit. Add mode only; edit mode saves to the server already. Cleared on
  // a successful Save, on Cancel/Back and on "Start over".
  // ---------------------------------------------------------------------------
  const DRAFT_TTL_MS = 7 * 24 * 3600 * 1000;
  let _draftVid = null;
  let _draftTimer = null;
  let _draftHold = false;      // true while we fill the form from a draft
  const draftKey = () => (_draftVid != null ? 'lok_listing_draft_v1:' + 'product' + ':' + _draftVid : null);
  const draftFormOpenForAdd = () => {
    const fv = el.formView();
    return !!fv && getComputedStyle(fv).display !== 'none' && editingId == null;
  };
  const draftFields = () => {
    const fv = el.formView();
    if (!fv) return [];
    return Array.from(fv.querySelectorAll('input, textarea, select')).filter((f) => {
      const t = (f.type || '').toLowerCase();
      if (t === 'file' || t === 'hidden' || t === 'button' || t === 'submit' || t === 'password') return false;
      return !!(f.id || f.name);
    });
  };
  const draftSaveNow = () => {
    clearTimeout(_draftTimer); _draftTimer = null;
    const key = draftKey();
    if (!key || _draftHold || !draftFormOpenForAdd()) return;
    const fields = {};
    draftFields().forEach((f) => {
      const k = f.id ? '#' + f.id : 'n:' + f.name + (f.type === 'radio' ? ':' + f.value : '');
      fields[k] = (f.type === 'checkbox' || f.type === 'radio') ? !!f.checked : f.value;
    });
    const photos = _pendingGalleryPhotos.map((p) => ({ url: p.url })).filter((p) => p.url);
    const name = (el.fieldName()?.value || '').trim();
    const desc = (el.fieldDescription()?.value || '').trim();
    try {
      if (!name && !desc && !photos.length) { localStorage.removeItem(key); return; }
      localStorage.setItem(key, JSON.stringify({
        at: Date.now(), fields, photos,
        subcat: _selectedSubcat || null, lead: _leadTime || null,
      }));
    } catch (e) {}
  };
  const draftSaveSoon = () => {
    if (_draftHold || !draftFormOpenForAdd()) return;
    clearTimeout(_draftTimer);
    _draftTimer = setTimeout(draftSaveNow, 300);
  };
  const draftClear = () => {
    clearTimeout(_draftTimer); _draftTimer = null;
    const key = draftKey();
    try { if (key) localStorage.removeItem(key); } catch (e) {}
    document.getElementById('lok-draft-note')?.remove();
  };
  const draftRead = () => {
    const key = draftKey();
    if (!key) return null;
    try {
      const d = JSON.parse(localStorage.getItem(key) || 'null');
      if (!d || typeof d !== 'object' || !d.at || Date.now() - d.at > DRAFT_TTL_MS) {
        localStorage.removeItem(key); return null;
      }
      return d;
    } catch (e) { return null; }
  };
  const draftNote = () => {
    document.getElementById('lok-draft-note')?.remove();
    const fv = el.formView();
    if (!fv) return;
    const box = document.createElement('div');
    box.id = 'lok-draft-note';
    box.setAttribute('role', 'status');
    box.style.cssText = 'font-family:"Plus Jakarta Sans",system-ui,sans-serif;display:block;box-sizing:border-box;width:100%;max-width:100%;flex:0 0 100%;background:#F6F4FA;border:1px solid #D4BFF9;border-radius:12px;padding:12px 14px;margin:10px 0 14px;font-size:14px;line-height:1.45;color:#2E2A47;';
    const msg = document.createElement('div');
    msg.textContent = 'We kept the ' + 'item' + ' you were adding, photos included. Pick up where you left off.';
    msg.style.cssText = 'white-space:normal;overflow-wrap:anywhere;margin-bottom:8px;';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'Start over';
    btn.style.cssText = 'font:inherit;font-weight:600;color:#6002ee;background:#fff;border:1px solid #D4BFF9;border-radius:10px;padding:6px 12px;cursor:pointer;';
    btn.addEventListener('click', () => { draftClear(); resetForm(); });
    box.appendChild(msg); box.appendChild(btn);
    // Right under the form title ("Add a service"), so it is the first thing read.
    const title = el.formTitle();
    if (title && title.parentNode && fv.contains(title)) title.parentNode.insertBefore(box, title.nextSibling);
    else fv.insertBefore(box, fv.firstChild);
  };
  const draftRestore = async () => {
    try {
      const me = await window.LokaliAPI?.vendors?.me?.();
      _draftVid = me?.data?.vendor?.id ?? null;
    } catch (e) { _draftVid = null; }
    if (_draftVid == null) return;
    const d = draftRead();
    if (!d) return;
    const fv = el.formView();
    if (fv && getComputedStyle(fv).display !== 'none') return;   // a form is already open
    openForm(null);                                   // alerts + returns at the plan limit
    if (!draftFormOpenForAdd()) return;
    _draftHold = true;
    try {
      draftFields().forEach((f) => {
        const k = f.id ? '#' + f.id : 'n:' + f.name + (f.type === 'radio' ? ':' + f.value : '');
        if (!(k in (d.fields || {}))) return;
        const v = d.fields[k];
        if (f.type === 'checkbox' || f.type === 'radio') f.checked = !!v;
        else f.value = v == null ? '' : String(v);
        f.dispatchEvent(new Event('input', { bubbles: true }));
        f.dispatchEvent(new Event('change', { bubbles: true }));
      });
      if (d.subcat) { _selectedSubcat = d.subcat; _subcatDefaulted = false; }
      if (d.lead) _leadTime = d.lead;
      try { renderSubcatPills(); } catch (e) {}
      try { syncLeadInput(null); } catch (e) {}
      const cap = (_maxProductPhotos || 1);
      const photos = (Array.isArray(d.photos) ? d.photos : [])
        .filter((p) => p && typeof p.url === 'string' && /^https:\/\//.test(p.url)
          && p.url.indexOf('/vendor-media/' + _draftVid + '/') !== -1)
        .slice(0, cap);
      _pendingGalleryPhotos = photos.map((p) => ({ url: p.url }));
      renderGallery(null);
    } finally {
      _draftHold = false;
    }
    draftNote();
  };
  const draftBind = () => {
    const fv = el.formView();
    if (fv) ['input', 'change', 'click'].forEach((t) => fv.addEventListener(t, draftSaveSoon, true));
    // A phone can drop the tab while the photo picker is up: write at once.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') draftSaveNow(); });
    window.addEventListener('pagehide', draftSaveNow);
  };

  const init = async () => {
    try {
      if (!window.LokaliDashboard || typeof window.LokaliDashboard.requireAuth !== 'function') {
        return;
      }
      if (!window.LokaliDashboard.requireAuth()) {
        return;
      }

      if (typeof window !== 'undefined' && window.__lokaliProductsFinalInitDone) {
        return;
      }
      if (typeof window !== 'undefined') window.__lokaliProductsFinalInitDone = true;
      bindEvents();
      loadSubcatTaxonomy(); // #96-LISTING — fire-and-forget; selector mounts when it lands
      await loadData();
      await draftRestore();   // offer back a new listing lost to a reload
    } catch (err) {
      console.error('[ProductsPage] init error:', err);
      products = [];
      _maxProducts = null;
      loadFailed = true;
      try {
        renderLoadError();
      } catch (_e) {}
    }
  };

  return { init, reconcileListDom };

})();

(function startLokaliProductsPage() {
  function go() {
    if (!window.LokaliAPI || !window.LokaliDashboard) {
      return false;
    }
    if (typeof window !== 'undefined' && window.__lokaliProductsPageBootstrapDone) {
      return true;
    }
    if (typeof window !== 'undefined') window.__lokaliProductsPageBootstrapDone = true;

    LokaliProductsPage.init();
    window.addEventListener('load', function onProdsLoad() {
      window.removeEventListener('load', onProdsLoad);
      if (typeof LokaliProductsPage.reconcileListDom === 'function') {
        LokaliProductsPage.reconcileListDom();
      }
    });
    return true;
  }

  function failMissingDeps() {
    console.error(
      '[ProductsPage] Missing LokaliAPI or LokaliDashboard. In Webflow: load lokali-api-client.js and lokali-dashboard.js first ' +
        '(Project Settings \u2192 Custom Code \u2192 Footer, or Before </body>), then this script after them \u2014 not in Head before <body>.'
    );
  }

  function kick() {
    if (go()) return;

    var attempts = 0;
    var maxAttempts = 120;
    var id = setInterval(function () {
      attempts++;
      if (go()) {
        clearInterval(id);
      } else if (attempts >= maxAttempts) {
        clearInterval(id);
        failMissingDeps();
      }
    }, 100);

    window.addEventListener('load', function onWinLoad() {
      window.removeEventListener('load', onWinLoad);
      if (go()) clearInterval(id);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', kick);
  } else {
    kick();
  }
})();
