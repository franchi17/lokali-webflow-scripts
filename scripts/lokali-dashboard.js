
(function () {
  'use strict';

  // Dashboard content must clear the fixed 200px sidebar (.section-11) on
  // desktop. Content wrappers differ per page (div-block-38/39, container-11)
  // and some center in the full width, sliding under the rail at ~1248px and
  // narrower. Reserving the rail's width as body padding-left offsets all
  // in-flow content uniformly; the fixed sidebar ignores body padding and
  // stays pinned at left:0. Scoped to >=992px (tablet/mobile collapse the nav).
  (function injectLayoutFix() {
    // Dashboard pages only — never pad the body on public pages (no sidebar).
    if (String(location.pathname || '').indexOf('/vendor-dashboard') === -1) return;
    if (document.getElementById('lok-dashboard-layout-fix')) return;
    if (/^\/vendor-dashboard\/(profile|settings|availability)\/?$/.test(String(location.pathname || ''))) {
      document.documentElement.classList.add('lok-dash-form');
    }
    var s = document.createElement('style');
    s.id = 'lok-dashboard-layout-fix';
    s.textContent = '@media (min-width:992px){body{padding-left:200px;}}' +
      // #49 — services/products cards render from a template with a -10px
      // inline margin, so adjacent cards read as one slab. Real separation:
      // gap + border + soft shadow (brand-light surfaces per the no-ink rule).
      '.service-card[data-service-id],.product-card[data-product-id]{' +
        'margin-bottom:16px !important;border:1px solid #ECE8F8 !important;' +
        'border-radius:14px;background:#fff;box-shadow:0 1px 5px rgba(35,29,63,.07);}' +
      // #50 — Edit/Delete were hover-revealed; always show them on desktop
      // (mobile has no hover, so reveal everywhere). Beats any IX inline style.
      '.service-card [data-action],.product-card [data-action],' +
      '.service-card .icon-btn-edit,.product-card .icon-btn-edit,' +
      '.service-card .icon-btn--delete,.product-card .icon-btn--delete{' +
        'opacity:1 !important;visibility:visible !important;}' +
      // Sidebar nav-label fix: the Leads + Availability links use
      // <div class="text-block-17"> (no font-size of its own), while the other
      // nav items use <strong class="dashboard-menu"> (16px). On services/products
      // pages an ancestor font-size (24px) cascades into the unstyled label and
      // blows it up. Pin it to match .dashboard-menu so it can't inherit the leak.
      '.dashboard-btn .text-block-17{font-size:16px !important;font-weight:500;line-height:26px;}' +
      // Wide screens (F 2026-11-24, mockup https://claude.ai/artifact/M5yXt8DZ1SHKSvRbjgQJB3):
      // the content column was pinned left at 900px, leaving a third of a
      // laptop screen empty. One shared width on every dashboard page:
      // up to 1160px of content, centered beside the menu. Wrappers differ per
      // page (div-block-39 on most, .main-content-area on Services/Products)
      // and some pages cap their own block (Marketing 860, Followers 760,
      // Events 720), so those caps lift here too. Long text stays readable
      // (max ~75 characters a line). Phones and tablets are untouched.
      '@media (min-width:1200px){' +
        '.div-block-39{max-width:1240px !important;width:100% !important;margin-left:auto !important;margin-right:auto !important;box-sizing:border-box;}' +
        '.main-content-area{max-width:1240px;width:100%;margin-left:auto !important;margin-right:auto !important;box-sizing:border-box;}' +
        '#lok-marketing-page,#lok-followers-page,#lok-events-page{max-width:none !important;}' +
        '#lok-marketing-page p,#lok-followers-page p,#lok-events-page p,#lok-week p{max-width:75ch;}' +
        // Home: "What happened" becomes a white side column with a violet edge (F 2026-12-06: the blue blended into the lavender page), quick actions one row.
        '#lok-cols{grid-template-columns:minmax(0,1fr) 360px !important;}' +
        '#lok-feed-card{background:#fff;border:1.5px solid #6002EE;}' +
        '.div-block-169{grid-template-columns:repeat(4,minmax(0,1fr)) !important;}' +
        // Analytics: the number boxes share the row evenly, however many there are.
        '.an-grid{grid-template-columns:none !important;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);}' +
        // Services/Products: four cards across, plus an "Add another" tile.
        '.lok-grid{grid-template-columns:repeat(4,minmax(0,1fr)) !important;}' +
        '.lok-add-tile{display:flex !important;}' +
        // F 2026-12-07: with 1 to 7 listings the dashed tile is on screen, so it is the one Add (top button hides).
        // More listings push the tile far down, and phones never show it: the top button stays there.
        'body.lok-tile-adds #services-add-btn,body.lok-tile-adds #products-add-btn{display:none !important;}' +
        // Expert review fixes (2026-11-24):
        // a scrollbar on long pages shifted the centered content ~7px between pages; reserve its space everywhere.
        'html{scrollbar-gutter:stable;}' +
        // Events: an empty title block kept a 20px gap, so its title sat lower than every other page's.
        '.div-block-45:has(+ #lok-events-page){margin-bottom:0 !important;}' +
        // long single lines stay at reading width (Followers intro, Analytics summary band)
        '.subheader{max-width:80ch;}' +
        '.an-insight{padding-right:max(16px,calc(100% - 80ch)) !important;}' +
        // Marketing: the two code cards share the row evenly, each code centered in its card
        '.mkt-mini-row{display:grid !important;grid-template-columns:repeat(2,minmax(0,1fr)) !important;gap:16px;}' +
        '.mkt-mini-bd{display:flex !important;flex-direction:column;align-items:center;text-align:center;}' +
        // Home: the side column shows the latest five, so it ends near the left column ("All leads" has the rest)
        '#lok-feed-card .lok-feed li:nth-child(n+6){display:none;}' +
        // Form pages (F 2026-11-24, experts option A, centered): Settings and Availability keep a
        // narrow centered column (~760px of content) so boxes are not 1,300px wide. Profile also
        // starts here and switches to the helper-column layout once that column is built.
        'html.lok-dash-form .div-block-39{max-width:840px !important;}' +
        // Profile helper column (F 2026-11-24 'Yes, build it', mockup ProfileHelper): one form
        // column plus a 320px column that stays in view: progress, section links, Market card preview.
        'html.lok-dash-profile .div-block-39{display:grid !important;grid-template-columns:minmax(0,1fr) 320px;column-gap:28px;row-gap:0;align-items:start;}' +
        'html.lok-dash-profile .div-block-39>*{grid-column:1;min-width:0;}' +
        'html.lok-dash-profile .div-block-39>#lok-help-col{grid-column:2;grid-row:1 / span 6;position:sticky;top:24px;display:flex;}' +
        'html.lok-dash-profile #lok-profile-nav,html.lok-dash-profile #lok-complete-strip{display:none !important;}' +
        // Add / edit listing form (mockup ListingHelper): its own "What shoppers see" preview moves
        // into a side column that stays in view while the vendor fills in the steps.
        '[id$="-form-view"].lok-org{display:grid !important;grid-template-columns:minmax(0,1fr) 320px;column-gap:28px;align-items:start;max-width:none !important;width:100% !important;overflow:visible !important;box-sizing:border-box;}' +
        // two listing-page wrappers clip/scroll (and never actually scroll); they stopped the preview staying in view
        '.container-11:has([id$="-form-view"].lok-org),.main-content-area:has([id$="-form-view"].lok-org){overflow:visible !important;}' +
        '[id$="-form-view"].lok-org>*{grid-column:1;min-width:0;}' +
        '[id$="-form-view"].lok-org>#lok-lc-preview{grid-column:2;grid-row:1 / span 6;position:sticky;top:24px;grid-template-columns:1fr !important;margin-top:0 !important;background:#E6EFFB !important;border-radius:16px;padding:16px !important;box-sizing:border-box;}' +
        // Expert review fixes (F 2026-11-24 'fix them together with the older ones'):
        // Save bar lines up with the form cards (they sit 20px in from the column edge).
        '[id$="-form-view"].lok-org>.lok-form-bar{padding-left:20px !important;padding-right:20px !important;box-sizing:border-box;}' +
        // Profile: the grey line under the title repeated the one under 'Your storefront page'.
        'html.lok-dash-profile .div-block-45 .subheader{display:none !important;}' +
        // Availability: its cards sat 22px right of the page title; closed days lacked the Copy link,
        // so their time boxes sat 44px right of the open days'.
        '.div-block-39:has(> #lok-away-card)>*{margin-left:0 !important;margin-right:0 !important;}' +
        '.ava-hday:not(:has(.ava-copylink)) .ava-hadd{margin-right:44px;}' +
      '}' +
      '#lok-help-col{display:none;flex-direction:column;gap:14px;font-family:"Plus Jakarta Sans",-apple-system,sans-serif;color:#1A1829;}' +
      '#lok-help-col .hc-card{background:#fff;border:1px solid #E7E1F3;border-radius:16px;padding:18px;display:flex;flex-direction:column;gap:12px;}' +
      '#lok-help-col .hc-top{display:flex;justify-content:space-between;align-items:baseline;gap:8px;font-size:15px;font-weight:700;}' +
      '#lok-help-col .hc-count{font-size:13px;line-height:1.45;color:#6002EE;}#lok-help-col .hc-count.ok{color:#17634A;}' +
      '#lok-help-col .hc-bar{height:6px;border-radius:999px;background:#EEE4FD;overflow:hidden;}#lok-help-col .hc-bar i{display:block;height:100%;background:#6002EE;border-radius:999px;}#lok-help-col .hc-bar.ok i{background:#17634A;}' +
      '#lok-help-col .hc-links{display:flex;flex-direction:column;}' +
      '#lok-help-col .hc-links a{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;font-size:14px;color:#1A1829;text-decoration:none;min-height:36px;box-sizing:border-box;}' +
      '#lok-help-col .hc-links a:hover{background:#F7F6FC;}#lok-help-col .hc-links a.on{background:#F3EBFF;color:#6002EE;font-weight:600;}' +
      '#lok-help-col .hc-links .ck{color:#17634A;font-weight:700;}#lok-help-col .hc-links .todo{width:10px;height:10px;border-radius:50%;border:2px solid #CBB8F5;}' +
      // Blue = what shoppers see or do (F 2026-11-24 'sooo much purple', brand guide's soft second colour: sky).
      '#lok-help-col .hc-prev{background:#E6EFFB;border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:10px;}' +
      '#lok-help-col .hc-lbl{font-size:11px;line-height:1.45;font-weight:700;letter-spacing:.5px;color:#1D4E9E;}' +
      '#lok-help-col .hc-mc{background:#fff;border:1px solid #C9D9F5;border-radius:12px;overflow:hidden;}' +
      '#lok-help-col .hc-img{height:130px;background:linear-gradient(135deg,#D9C7F5,#FDE6F2) center/cover no-repeat;}' +
      '#lok-help-col .hc-txt{padding:12px 14px;display:flex;flex-direction:column;gap:3px;}' +
      '#lok-help-col .hc-name{font-size:15px;font-weight:700;}#lok-help-col .hc-tag{font-size:13px;line-height:1.45;color:#4A4761;}#lok-help-col .hc-cat{font-size:12px;line-height:1.45;color:#6E6A85;}' +
      '#lok-help-col .hc-note{margin:0;font-size:12px;line-height:1.45;color:#1D4E9E;}' +
      '#lok-help-col .hc-view{display:block;text-align:center;padding:10px;border-radius:10px;border:1.5px solid #1D4E9E;background:#fff;color:#1D4E9E;font-size:14px;font-weight:600;text-decoration:none;}' +
      // Profile: more room to write the About text (vendor care: a box should look like a paragraph).
      '@media (min-width:768px){#textarea-description{min-height:200px !important;}}' +
      '.lok-desc-words{font-size:12px;line-height:1.45;color:#6E6A85;text-align:right;margin:6px 0 0;font-family:"Plus Jakarta Sans",-apple-system,sans-serif;}' +
      '.lok-desc-words.ok{color:#17634A;}' +
      // Listing preview: sky blue like every 'what shoppers see' box; no 'Live' label on a blank, unsaved listing.
      '#lok-lc-preview .lok-gc-cover.ph{background:linear-gradient(135deg,#CFE0F7,#E6EFFB) !important;}' +
      '#lok-lc-preview .lok-gc-corner{display:none !important;}' +
      // Marketing: the solid violet bars become soft lavender with violet words (less purple, F).
      '.mkt-band.store,.mkt-mini.store .mkt-mini-hd{background:#F3EBFF !important;color:#6002EE !important;}' +
      '.mkt-band.store svg,.mkt-mini.store .mkt-mini-hd svg{color:#6002EE !important;fill:currentColor;}' +
      // Products with no products yet: 'Add your first product' comes before the Gallery look panel.
      '#products-list-view:not(:has(.product-card[data-product-id]))>#lok-gallery-page{order:9;}' +
      // Settings: the Gallery look is chosen in one place, Products; Settings keeps a one-line pointer.
      '#lok-look-card{display:none !important;}' +
      '.lok-look-pointer{margin:4px 0 0;font-size:13px;color:#4A4761;font-family:"Plus Jakarta Sans",-apple-system,sans-serif;}' +
      '#lok-help-col .hc-todo{display:flex;flex-direction:column;gap:6px;}' +
      '#lok-help-col .hc-open{font-size:13px;color:#6002EE;text-decoration:none;padding:6px 10px;border-radius:8px;background:#F7F6FC;}' +
      '#lok-help-col .hc-open:hover{background:#F3EBFF;}' +
      '#lok-help-col .hc-done{margin:0;font-size:13px;color:#17634A;}' +
      // Fit a normal laptop screen: the column stays in view, so it must not be taller than the window.
      '#lok-help-col{max-height:calc(100vh - 48px);}' +
      '#lok-help-col .hc-card{padding:14px 16px;gap:8px;}#lok-help-col .hc-links a{min-height:30px;padding:5px 10px;font-size:13.5px;}' +
      '#lok-help-col .hc-prev{padding:12px 14px;gap:8px;}#lok-help-col .hc-img{height:96px;}#lok-help-col .hc-txt{padding:10px 12px;}' +
      // Save on the listing form in normal letters like every other button (experts).
      '[id$="-save-btn"] span{text-transform:none !important;}' +
      '#lok-help-col .hc-sec{margin-top:4px;color:#6E6A85;}' +
      // margin-bottom matches the cards' 16px so the bottoms line up
      '.lok-add-tile{display:none;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:200px;margin-bottom:16px;' +
        'border:2px dashed #E5D4FD;border-radius:14px;background:#fff;color:#6002EE;cursor:pointer;' +
        'font-family:"Plus Jakarta Sans",-apple-system,sans-serif;padding:16px;text-align:center;}' +
      // The grid stretches any non-card child across the row (order 99); the tile is one card wide, right after the cards.
      '.lok-grid > .lok-add-tile{grid-column:auto !important;order:1 !important;}' +
      '.lok-add-tile:hover{background:#F3EBFF;}' +
      '.lok-add-tile .p{font-size:32px;font-weight:300;line-height:1;}' +
      '.lok-add-tile .t{font-size:15px;font-weight:700;}';
    (document.head || document.documentElement).appendChild(s);
  })();

  // Profile: a word counter under "About your business". 40 words is the line Vendor Success
  // coaches toward for a complete storefront. Plain count, no nagging: "23 of 40 words", then
  // just "62 words" in green once there. Delegated, so it survives the profile form re-drawing.
  (function aboutWordCounter() {
    if (!/^\/vendor-dashboard\/profile\/?$/.test(String(location.pathname || ''))) return;
    function words(t) { var m = String(t || '').trim().match(/\S+/g); return m ? m.length : 0; }
    function paint(ta) {
      if (!ta || !ta.parentNode) return;
      var el = ta.parentNode.querySelector(':scope > .lok-desc-words');
      if (!el) {
        el = document.createElement('p');
        el.className = 'lok-desc-words';
        el.setAttribute('aria-live', 'polite');
        ta.insertAdjacentElement('afterend', el);
      }
      var n = words(ta.value);
      el.textContent = n >= 40 ? n + ' words' : n + ' of 40 words';
      el.classList.toggle('ok', n >= 40);
    }
    document.addEventListener('input', function (e) {
      if (e.target && e.target.id === 'textarea-description') paint(e.target);
    }, true);
    var tries = 0, t = setInterval(function () {
      var ta = document.getElementById('textarea-description');
      if (ta && ta.value) { paint(ta); clearInterval(t); }
      else if (++tries > 40) { if (ta) paint(ta); clearInterval(t); }
    }, 250);
  })();

  // Profile helper column (F 2026-11-24, mockups ProfileHelper; expert fixes the same evening).
  // Built from what the profile page already shows plus the SAME storefront checkup Analytics
  // uses (window.LokaliCheckup), so the two pages never disagree ("6 of 6" used to say done
  // with one listing and a two-line About). No new data, nothing saved. Shown at 1200px and up
  // by the CSS above; below that the page is exactly as before (chips and ring stay).
  (function profileHelperColumn() {
    if (!/^\/vendor-dashboard\/profile\/?$/.test(String(location.pathname || ''))) return;
    var col = null, links = [], raf = 0, ck = null;
    var NAMES = { 'lok-portfolio-card': 'Cover photos', 'lok-card-photo': 'Your card in The Market', 'lok-sec-logo': 'Logo',
      'lok-sec-business': 'Business info', 'lok-sec-about': 'About your business', 'lok-sec-categories': 'Categories and areas',
      'lok-about-you': 'Meet the vendor', 'lok-pay-card': 'Payments' };
    function txt(el) { return el ? String(el.textContent || '').trim() : ''; }
    function words(t) { var m = String(t || '').trim().match(/\S+/g); return m ? m.length : 0; }
    function cardImg() {
      var imgs = document.querySelectorAll('#lok-card-photo img');
      for (var i = 0; i < imgs.length; i++) { if (imgs[i].currentSrc || imgs[i].src) return imgs[i].currentSrc || imgs[i].src; }
      return '';
    }
    function catSection() {
      var s = document.querySelectorAll('.lok-sec-summary');
      for (var i = 0; i < s.length; i++) { if (/Serving/.test(txt(s[i]))) return s[i].closest('section'); }
      return null;
    }
    function category() {
      var sec = catSection(), sum = sec && sec.querySelector('.lok-sec-summary');
      return sum ? txt(sum).split(' · ')[0] : '';
    }
    // Every profile section, in page order (the chip row only knew six of the eight).
    function sections() {
      var cs = catSection();
      if (cs && !cs.id) cs.id = 'lok-sec-categories';
      var chips = {};
      document.querySelectorAll('#lok-profile-nav a').forEach(function (a) {
        chips[(a.getAttribute('href') || '').replace(/^#/, '')] = /✓/.test(txt(a));
      });
      var out = [];
      document.querySelectorAll('section.section-12[id]').forEach(function (s) {
        if (!NAMES[s.id]) return;
        var done = chips[s.id];
        if (s.id === 'lok-sec-about') done = words((document.getElementById('textarea-description') || {}).value) >= 40;
        if (s.id === 'lok-sec-categories') done = !!category();
        out.push({ id: s.id, name: NAMES[s.id], done: !!done, el: s });
      });
      return out;
    }
    function unwrap(r) { return r && typeof r === 'object' && 'data' in r ? r.data : r; }
    function asArray(x) { return Array.isArray(x) ? x : (x && Array.isArray(x.items) ? x.items : (x && Array.isArray(x.data) ? x.data : [])); }
    // Same reads and the same builder as the Analytics checkup (lokali-insights.js load()).
    function loadCheckup() {
      var API = window.LokaliAPI, S = window.LokaliSupabaseAPI;
      if (!API || typeof window.LokaliCheckup !== 'function' || !API.vendors || !API.vendors.me) return;
      Promise.all([
        API.services && API.services.getMine ? API.services.getMine() : null,
        API.products && API.products.getMine ? API.products.getMine() : null,
        API.vendors.me(),
        API.plans && API.plans.getMyBilling ? API.plans.getMyBilling().catch(function () { return null; }) : null
      ]).then(function (r) {
        var v = unwrap(r[2]); if (v && v.vendor && typeof v.vendor === 'object') v = v.vendor;
        if (!v || v.id == null) return;
        return Promise.all([
          S && S.photos && S.photos.list ? S.photos.list('vendor', v.id).catch(function () { return null; }) : null,
          S && S.availability && S.availability.getConfig ? S.availability.getConfig(v.id).catch(function () { return null; }) : null
        ]).then(function (x) {
          ck = window.LokaliCheckup(v, asArray(unwrap(r[0])), asArray(unwrap(r[1])), asArray(unwrap(x[0])), unwrap(x[1]), unwrap(r[3])) || null;
          later();
        });
      }).catch(function () {});
    }
    function render() {
      raf = 0;
      if (!col) return;
      var cnt = col.querySelector('.hc-count'), bar = col.querySelector('.hc-bar'), todo = col.querySelector('.hc-todo');
      var total = ck && ck.items ? ck.items.length : 0;
      var open = ck && ck.items ? ck.items.filter(function (i) { return !i.done; }) : [];
      var done = total - open.length, ok = total && !open.length;
      cnt.textContent = total ? done + ' of ' + total : '';
      cnt.classList.toggle('ok', !!ok); bar.classList.toggle('ok', !!ok);
      bar.firstChild.style.width = total ? Math.round(100 * done / total) + '%' : '0%';
      todo.innerHTML = '';
      if (total) {
        if (!open.length) {
          var p = document.createElement('p'); p.className = 'hc-done';
          p.textContent = 'Everything shoppers look for is in place.';
          todo.appendChild(p);
        }
        open.slice(0, 3).forEach(function (it) {
          var a = document.createElement('a');
          a.className = 'hc-open'; a.href = it.href || '#';
          a.textContent = it.title || '';
          todo.appendChild(a);
        });
      }
      var box = col.querySelector('.hc-links');
      box.innerHTML = '';
      links = [];
      sections().forEach(function (s) {
        var a = document.createElement('a');
        a.href = '#' + s.id;
        var label = document.createElement('span'); label.textContent = s.name;
        var mark = document.createElement('span'); mark.className = s.done ? 'ck' : 'todo';
        if (s.done) { mark.textContent = '✓'; mark.setAttribute('aria-label', 'done'); }
        a.appendChild(label); a.appendChild(mark);
        a.addEventListener('click', function (e) {
          e.preventDefault();
          var chip = document.querySelector('#lok-profile-nav a[href="#' + s.id + '"]');
          if (chip) chip.click(); else s.el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        a._sec = s.el;
        box.appendChild(a); links.push(a);
      });
      var img = cardImg();
      col.querySelector('.hc-img').style.backgroundImage = img ? 'url("' + img.replace(/"/g, '%22') + '")' : '';
      var name = document.getElementById('business-name'), tag = document.getElementById('input-tagline');
      col.querySelector('.hc-name').textContent = (name && name.value) || 'Your business name';
      col.querySelector('.hc-tag').textContent = (tag && tag.value) || 'Your tagline';
      col.querySelector('.hc-cat').textContent = category();
      spy();
    }
    function later() { if (!raf) raf = requestAnimationFrame(render); }
    // "You are here": the last section whose top has passed the upper third of the screen;
    // at the very bottom, the last section that is on screen; before any, the first one.
    function spy() {
      if (!links.length) return;
      var line = window.innerHeight * 0.33, on = 0;
      var atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      for (var i = 0; i < links.length; i++) {
        var top = links[i]._sec.getBoundingClientRect().top;
        if (top < line || (atEnd && top < window.innerHeight - 80)) on = i;
      }
      for (var j = 0; j < links.length; j++) links[j].classList.toggle('on', j === on);
    }
    function build() {
      var host = document.querySelector('.div-block-39');
      if (!host || !document.getElementById('lok-profile-nav') || !document.querySelector('section.section-12[id]')) return false;
      if (document.getElementById('lok-help-col')) return true;
      var view = null, as = document.querySelectorAll('a');
      for (var i = 0; i < as.length; i++) { if (/View my storefront/.test(as[i].textContent)) { view = as[i].href; break; } }
      col = document.createElement('aside');
      col.id = 'lok-help-col';
      col.setAttribute('aria-label', 'Your storefront page');
      col.innerHTML =
        '<div class="hc-card"><div class="hc-top"><span>Storefront checkup</span><span class="hc-count"></span></div>' +
        '<div class="hc-bar"><i></i></div><div class="hc-todo"></div>' +
        '<span class="hc-lbl hc-sec">ON THIS PAGE</span><nav class="hc-links" aria-label="Profile sections"></nav></div>' +
        '<div class="hc-prev"><span class="hc-lbl">WHAT SHOPPERS SEE IN THE MARKET</span>' +
        '<div class="hc-mc"><div class="hc-img" role="img" aria-label="Your card photo"></div><div class="hc-txt"><span class="hc-name"></span><span class="hc-tag"></span><span class="hc-cat"></span></div></div>' +
        '<p class="hc-note">Changes as you type.</p>' +
        (view ? '<a class="hc-view" target="_blank" rel="noopener"></a>' : '') + '</div>';
      if (view) { var v = col.querySelector('.hc-view'); v.href = view; v.textContent = 'View my storefront'; }
      host.appendChild(col);
      document.documentElement.classList.remove('lok-dash-form');
      document.documentElement.classList.add('lok-dash-profile');
      render();
      loadCheckup();
      document.addEventListener('input', function (e) {
        var id = e.target && e.target.id;
        if (id === 'business-name' || id === 'input-tagline' || id === 'textarea-description') later();
      }, true);
      // Saves happen as you go; refresh the checkup a moment after a change settles.
      var reload = 0;
      document.addEventListener('change', function () { clearTimeout(reload); reload = setTimeout(loadCheckup, 2500); }, true);
      var mo = new MutationObserver(later);
      ['lok-complete-strip', 'lok-profile-nav', 'lok-card-photo'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) mo.observe(el, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['src'] });
      });
      window.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; spy(); }); }, { passive: true });
      return true;
    }
    if (build()) return;
    var tries = 0, t = setInterval(function () { if (build() || ++tries > 60) clearInterval(t); }, 250);
  })();

  // Settings: the Classic / Gallery chooser now lives only on Products (experts 2026-11-24: it was
  // offered in three places). Where the Settings card would be, one plain line points there.
  (function settingsLookPointer() {
    if (!/^\/vendor-dashboard\/settings\/?$/.test(String(location.pathname || ''))) return;
    return; // retired 2026-11-25: no look to choose; the Settings card stays hidden by CSS
    var tries = 0, t = setInterval(function () {
      var card = document.getElementById('lok-look-card');
      if (card && !document.querySelector('.lok-look-pointer')) {
        var p = document.createElement('p');
        p.className = 'lok-look-pointer';
        p.appendChild(document.createTextNode('How your storefront looks (Classic or Gallery) is chosen on your '));
        var a = document.createElement('a');
        a.href = '/vendor-dashboard/products#gallery'; a.textContent = 'Products page';
        a.style.cssText = 'color:#6002EE;font-weight:600;';
        p.appendChild(a); p.appendChild(document.createTextNode('.'));
        card.insertAdjacentElement('afterend', p);
      }
      if (card || ++tries > 40) clearInterval(t);
    }, 250);
  })();

  // "Add another" tile at the end of the Services / Products card grid. Shown
  // only on wide screens (CSS above); it just clicks the page's own Add button.
  // Kept last in the grid whenever the cards re-draw or are dragged.
  (function addAnotherTile() {
    var path = String(location.pathname || '');
    var kind = path.indexOf('/vendor-dashboard/services') !== -1 ? 'service'
      : path.indexOf('/vendor-dashboard/products') !== -1 ? 'product' : '';
    if (!kind) return;
    var stackId = kind + 's-stack', btnId = kind + 's-add-btn', cardSel = '.' + kind + '-card[data-' + kind + '-id]'; // real cards only, never the hidden template
    // The page's own button says "Add Service" / "Add product"; one wording everywhere: "Add a service".
    function fixButtonWords() {
      var b = document.getElementById(btnId);
      if (!b) return;
      var w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT), n;
      while ((n = w.nextNode())) {
        if (/^\s*Add (service|product)\s*$/i.test(n.nodeValue)) n.nodeValue = 'Add a ' + kind;
      }
    }
    function sync(stack) {
      var tile = stack.querySelector(':scope > .lok-add-tile');
      var count = stack.querySelectorAll(cardSel).length;
      document.body.classList.toggle('lok-tile-adds', count >= 1 && count <= 7);
      if (!count) { if (tile) tile.remove(); return; }
      if (!tile) {
        tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'lok-add-tile';
        tile.innerHTML = '<span class="p" aria-hidden="true">+</span><span class="t"></span>';
        tile.addEventListener('click', function () {
          var b = document.getElementById(btnId);
          if (b) b.click();
        });
      }
      // Three listings is the floor we coach toward (Vendor Success), so say it plainly until then.
      var words = count === 1 ? 'Add your 2nd ' + kind : count === 2 ? 'Add your 3rd ' + kind : 'Add another ' + kind;
      var t = tile.querySelector('.t');
      if (t.textContent !== words) t.textContent = words;
      if (stack.lastElementChild !== tile) stack.appendChild(tile);
    }
    function start() {
      var stack = document.getElementById(stackId);
      if (!stack) return false;
      fixButtonWords();
      sync(stack);
      new MutationObserver(function () { sync(stack); }).observe(stack, { childList: true });
      return true;
    }
    if (start()) return;
    var tries = 0, t = setInterval(function () { if (start() || ++tries > 40) clearInterval(t); }, 250);
  })();

  // Role guard: the vendor dashboard is vendors-only. A signed-in CUSTOMER who
  // lands here (typed URL, stale link) is sent to their own hub at /account.
  // Uses the cached role for an instant bounce, then confirms against the server.
  // No token → left to requireAuth()/page scripts, which send to /login.
  (function roleGuard() {
    if (String(location.pathname || '').indexOf('/vendor-dashboard') === -1) return;
    var TOKEN_KEY = 'LOKALI_AUTH_TOKEN', CACHE_KEY = 'LOKALI_ACCT_CACHE';

    if (window.LOKALI_BACKEND === 'supabase') {
      // No legacy token exists — instant bounce off the cached role (written by
      // lokali-auth.js on sync), then confirm via LokaliAuth (cache →
      // get_my_role() RPC, DB truth).
      try {
        var sc = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
        if (sc && sc.role && sc.role !== 'vendor') { window.location.replace('/account'); return; }
      } catch (e) {}
      var tries = 0;
      (function poll() {
        var A = window.LokaliAuth;
        if (A) {
          A.ready.then(function () {
            var role = A.role();
            if (role) {
              if (role !== 'vendor') window.location.replace('/account');
              return;
            }
            A.fetchRole().then(function (r) {
              if (r && r !== 'vendor') window.location.replace('/account');
            });
          });
          return;
        }
        if (++tries <= 40) setTimeout(poll, 250);
      })();
      return;
    }

    var t;
    try { t = localStorage.getItem(TOKEN_KEY); } catch (e) { t = null; }
    if (!t || t.length < 20) return; // no token → not our job (requireAuth → /login)
    try {
      var c = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (c && c.role && c.role !== 'vendor') { window.location.replace('/account'); return; }
    } catch (e) {}
    // The Xano /account role lookup is gone (XANO-DECOMM 2026-07-24). The cache
    // check above still handles the legacy-token case; Supabase-era role
    // routing lives in lokali-auth.js / the auth-nav cache, not here.
  })();


  // ─── Storefront checkup (moved here from lokali-insights.js 2026-09-17) ──
  // Shared by the dashboard home ('Your next step') and Insights ('Storefront
  // checkup'). This file is a plain sitewide tag that loads before every page
  // script, so both readers can rely on window.LokaliCheckup.
  // Field-based, not traffic-based: every check asks whether something a
  // shopper looks for EXISTS on the storefront, never how good it is or how it
  // compares to other vendors (with ~20 storefronts and a handful of views a
  // week a category benchmark would be noise; revisit once there are a few
  // hundred views a week). Pure: takes the rows the page already loads plus
  // two best-effort reads (portfolio photos, availability config) and returns
  // plain items; the plan-gated checks (gallery, booking link, Verified) are
  // simply absent for Free vendors — the upsell card below already does that
  // pitch. Exposed as window.LokaliCheckup for the node test.
  var CK_PROFILE = '/vendor-dashboard/profile';
  // 'Not for me' (F 2026-10-24, after the home told her to add a booking link she
  // does not use): the four items that depend on how a vendor runs the business
  // (booking link, pay handles, Buy link, gallery) can be skipped. A skip counts
  // as done with a 'Skipped:' title and is reversible from the Insights checkup.
  // Remembered per vendor in this browser only (no column for it yet).
  var CK_SKIP_KEY = 'lok_checkup_skip_v1:';
  function ckSkips(vendorId) {
    try { var a = JSON.parse(localStorage.getItem(CK_SKIP_KEY + vendorId) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function ckSetSkip(vendorId, key, on) {
    var a = ckSkips(vendorId).filter(function (k) { return k !== key; });
    if (on) a.push(key);
    try { localStorage.setItem(CK_SKIP_KEY + vendorId, JSON.stringify(a)); } catch (e) {}
    return a;
  }
  try { window.LokaliCheckupSkip = { list: ckSkips, set: ckSetSkip }; } catch (e) {}
  function buildCheckup(v, services, products, photos, cfg, billing) {
    v = v || {}; services = services || []; products = products || []; photos = photos || []; cfg = cfg || {};
    var skips = ckSkips(v.id);
    var f = (billing && billing.features) || {};
    var svc = services.filter(function (s) { return s.is_active !== false; });
    var prd = products.filter(function (p) { return p.is_active !== false; });
    var listings = svc.length + prd.length;
    var svcNoPrice = svc.filter(function (s) { return !s.price_type; }).length;
    var prdNoPrice = prd.filter(function (p) { return (p.price == null || p.price === '') && !p.is_quote_based; }).length;
    var noPrice = svcNoPrice + prdNoPrice;
    var svcNoPhoto = svc.filter(function (s) { return !s.image_url; }).length;
    var prdNoPhoto = prd.filter(function (p) { return !p.image_url; }).length;
    var noPhoto = svcNoPhoto + prdNoPhoto;
    var desc = String(v.business_description || '').trim();
    var paidWays = !!(v.venmo_username || v.cashapp_cashtag || v.paypalme_slug || v.zelle_contact || v.other_pay_url);
    var gallery = photos.filter(function (p) { return p && p.is_active !== false && (p.image_url || p.video_url); }).length;
    // Free gets 1 portfolio photo since 2026-11-24, so photos no longer mean "paid".
    var paidPlan = !!f.availability_enabled || !!f.analytics_enabled || !!f.trust_badge;
    var SVC = '/vendor-dashboard/services', PRD = '/vendor-dashboard/products';
    function n(c, w) { return c + ' ' + w + (c === 1 ? '' : 's'); }
    var items = [];
    // add(key, done, openTitle, doneTitle, why, action, href, show, skippedTitle)
    // skippedTitle marks an OPTIONAL item: it carries a 'Not for me' link and,
    // once skipped, sits in the done list under that title.
    function add(key, done, openTitle, doneTitle, why, action, href, show, skippedTitle) {
      if (show === false) return;
      var skipped = !!skippedTitle && !done && skips.indexOf(key) >= 0;
      items.push({ key: key, done: !!done || skipped, skipped: skipped, optional: !!skippedTitle,
        title: skipped ? skippedTitle : (done ? doneTitle : openTitle), why: why, action: action, href: href });
    }
    // 2026-10-02: the address FIRST while it is blank. It is part of the
    // publish gate (patch_publish_gate_profile.sql) so nothing else on this
    // list matters until it is in; the few admin-exempted storefronts get the
    // same row with the blocking claim dropped. Never shown to customers.
    var hasAddr = !!(v.address && String(v.address).trim());
    add('address', hasAddr,
      'Add your business address (never shown to customers)', 'Business address on file',
      (v.publish_gate_exempt === true
        ? 'Private. We use it only to confirm you are in the neighborhood you list under. A home address is fine.'
        : 'Your storefront stays off The Market until this is in. Private: we use it only to confirm you are in the neighborhood you list under. A home address is fine.'),
      'Add address', CK_PROFILE + '#lok-sec-business');
    add('price', noPrice === 0,
      'Add a price to ' + (noPrice === listings ? 'your ' : '') + n(noPrice, 'listing'), 'Every listing shows a price',
      'Shoppers skip listings with no price. "Starting at" or "Ask for a quote" both count.',
      'Add prices', svcNoPrice ? SVC : PRD, listings > 0);
    add('photo', noPhoto === 0,
      'Add a photo to ' + (noPhoto === listings ? 'your ' : '') + n(noPhoto, 'listing'), 'Every listing has a photo',
      'A listing with no photo is the one nobody opens.',
      'Add photos', svcNoPhoto ? SVC : PRD, listings > 0);
    add('cover', !!v.card_photo_url,
      'Choose the photo for your card in The Market', 'Card photo chosen',
      'Your card is the first thing shoppers see in the Market. Right now we pick a photo for you.',
      'Choose a photo', CK_PROFILE + '#lok-card-photo');
    // Done-check 2026-11-23 (Vendor Success): a storefront counts as complete at 3
    // listings everywhere else, so the checklist asks for the third one too.
    add('depth', listings >= 3,
      listings === 0 ? 'Add your first service or product' : listings === 1 ? 'Add a second service or product' : 'Add a third service or product', 'Three or more listings',
      'One listing reads as a side project. Three give neighbors something to look through.',
      'Add a listing', SVC);
    add('desc', desc.length >= 80,
      desc ? 'Say more in your description' : 'Write a description', 'Description written',
      (desc ? 'Yours is one line. ' : '') + 'A couple of sentences on what you make and who it is for. Google reads this too.',
      desc ? 'Write more' : 'Write it', CK_PROFILE + '#lok-sec-about');
    add('tagline', !!(v.business_tagline || v.tagline),
      'Add a tagline', 'Tagline set',
      'One line under your name on your card and in search results.',
      'Add a tagline', CK_PROFILE + '#lok-sec-about');
    add('intro', !!v.owner_bio,
      'Introduce yourself', 'Personal intro added',
      'Personal sells. Shoppers on Lokali pick people, not logos.',
      'Write an intro', CK_PROFILE + '#lok-about-you');
    add('contact', !!(v.contact_email || v.phone_number),
      'Add a way to reach you', 'Shoppers can reach you',
      'A phone number or email so a lead has somewhere to land.',
      'Add contact', CK_PROFILE + '#lok-sec-business');
    // 2026-10-09 (F): a bridge comp, a paid plan on us until billing starts
    // (comp_kind 'until_billing'), is asked for a card early so billing day
    // changes nothing for them. 'forever' and untagged comps are NEVER asked:
    // same gate as the Settings row in lokali-billing.js. Once a card is on
    // file the row is Stripe-billed and the item simply goes away.
    var bPlan = String((billing && billing.plan) || '').toLowerCase();
    var bridgeComp = (bPlan === 'pro' || bPlan === 'featured') &&
      !!billing && billing.billing_provider === 'internal' && billing.comp_kind === 'until_billing';
    var bLabel = bPlan === 'featured' ? 'Featured' : 'Pro';
    add('card', false,
      'Keep ' + bLabel + ' when billing starts', bLabel + ' plan secured',
      'Your ' + bLabel + ' plan is on us until billing starts. Add a card now and nothing changes that day. Nothing is charged before then, and you can switch to the plan with no monthly fee at any time.',
      'Add a card', '/vendor-dashboard/settings', bridgeComp);
    add('pay', paidWays,
      'Add a way to get paid', 'Ways to get paid listed',
      'Venmo, Cash App, PayPal or Zelle. Taps on these show up as Payment taps above.',
      'Add payment', CK_PROFILE + '#lok-pay-card', true, 'Skipped: ways to get paid');
    add('buy', prd.some(function (p) { return !!p.buy_url; }),
      'Link your online store', 'Online store linked',
      'If you sell on Etsy, Shopify or your own site, a Buy button turns a view into a sale.',
      'Add a Buy link', PRD, prd.length > 0, 'Skipped: online store link');
    add('gallery', gallery > 0,
      'Add a cover photo to your storefront', 'Storefront has a cover photo',
      'The big photo at the top of your storefront. It is the first thing a visitor sees.',
      'Add a cover photo', CK_PROFILE + '#lok-portfolio-card', (Number(f.max_vendor_photos) || 0) > 0, 'Skipped: cover photos');
    add('booking', !!cfg.booking_url,
      'Add your booking link', 'Booking link added',
      'Calendly, Acuity, Square or any scheduling page. Puts a Book button on your storefront.',
      'Add booking link', '/vendor-dashboard/availability', paidPlan && svc.length > 0, 'Skipped: booking link');
    add('verified', v.identity_status === 'verified',
      'Get Verified', 'Verified',
      'A quick ID check. The Verified badge tells a stranger you are a real person.',
      'Get Verified', '/vendor-dashboard/settings', !!f.trust_badge);
    var open = items.filter(function (i) { return !i.done; });
    var done = items.filter(function (i) { return i.done; });
    return { items: items, open: open, done: done, total: items.length, paidPlan: paidPlan };
  }
  try { window.LokaliCheckup = buildCheckup; } catch (e) {}


  // ─── Listings pages UI (2026-09-17, F-approved v2 mockup) ─────────────────
  // Shared by lokali-services-final.js and lokali-products-final.js (both
  // registered page scripts; this plain sitewide tag loads first). The Webflow
  // row template stays the data carrier: each cloned row is rebuilt here as a
  // storefront-shaped PHOTO CARD, the three filter buttons become one
  // segmented control with counts, Featured picks lead the grid via CSS
  // order (DOM order, and so drag-to-reorder + sort_order, are untouched), the
  // empty state shows the three steps to a live listing, and the form gets a
  // live "what shoppers see" preview plus sticky header and save bar.
  // Everything is idempotent and degrades to the old row when a hook is missing.
  var LUI_FONT = '"Plus Jakarta Sans",-apple-system,sans-serif';
  var LUI_CSS = [
    // grid
    '.lok-grid{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px;align-items:stretch;}',
    // Everything in the stack that is not a card spans the row: the empty states, the hidden
    // template wrapper (hidden outright; the scripts clone its inner node, which still works)
    // and Webflow's footer row (count + upgrade link) which goes last.
    '.lok-grid>:not(.lok-gc):not(.lok-gsec):not(.lok-gspot){grid-column:1/-1;order:99;}',
    '.lok-grid>.lok-gsec{grid-column:1/-1;}',
    '.lok-grid>#service-card-template,.lok-grid>#product-card-template{display:none!important;}',
    '.lok-gsec{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:6px 0 -4px;font-family:' + LUI_FONT + ';}',
    '.lok-gsec h3{font-size:12px;line-height:1.45;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#6E6A85;margin:0;}',
    '.lok-gsec span{font-size:12px;line-height:1.45;color:#6E6A85;}',
    '.lok-gsec.lead{order:-3;}.lok-gsec.rest{order:-1;}',
    '.lok-gspot{order:-2;border:1.5px dashed #E5D4FD;border-radius:14px;min-height:180px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:20px;font-family:' + LUI_FONT + ';}',
    '.lok-gspot b{font-size:13px;line-height:1.45;font-weight:700;color:#6002EE;}',
    '.lok-gspot span{font-size:12px;color:#6E6A85;max-width:22ch;margin-top:4px;line-height:1.5;}',
    // card
    '.lok-gc{display:flex!important;flex-direction:column;align-items:stretch!important;background:#fff;border:.5px solid #EEEDF6;border-radius:14px;overflow:hidden;margin:0!important;padding:0!important;position:relative;transform:none!important;box-shadow:none!important;min-width:0;cursor:pointer;font-family:' + LUI_FONT + ';}',
    '.lok-gc:hover{transform:none!important;border-color:#C8C6D8;box-shadow:0 4px 18px rgba(96,2,238,.08)!important;}',
    '.lok-gc.is-pick{order:-2;}',
    '.lok-gc.is-off .lok-gc-cover,.lok-gc.is-off .lok-gc-body{opacity:.62;}',
    '.lok-gc .card-divider,.lok-gc .service-category,.lok-gc .product-category,.lok-gc .service-description,.lok-gc .product-description,.lok-gc .product-stock,.lok-gc .product-price-note,.lok-gc .remote-badge,.lok-gc .shipping-badge,.lok-gc [data-field="product-delivery-badge"],.lok-gc .status-pill{display:none!important;}',
    '.lok-gc-cover{position:relative;aspect-ratio:3/2;background:#EEEDF6 center/cover no-repeat;}',
    '.lok-gc-cover.ph{background:linear-gradient(135deg,#F3EBFF,#FDE6F2);display:flex;align-items:center;justify-content:center;color:#6E6A85;}',
    '.lok-gc-cover.ph svg{width:26px;height:26px;}',
    '.lok-gc-corner{position:absolute;top:8px;left:8px;display:flex;gap:6px;}',
    '.lok-gc-cr{position:absolute;top:8px;right:8px;}',
    '.lok-gc-chip{display:inline-flex;align-items:center;gap:5px;font-size:11px;font-weight:700;border-radius:100px;padding:3px 9px;line-height:1.4;white-space:nowrap;background:rgba(255,255,255,.92);}',
    '.lok-gc-chip.on{color:#1D6A45;}.lok-gc-chip.off{color:#6E6A85;}.lok-gc-chip.pick{color:#6002EE;}',
    // Plan-capped listing (services.deactivated_by_limit): the server parked it, the vendor did not.
    // Orange chip + dashed card so it reads as "waiting for the next plan", not as switched off (F 2026-11-09).
    '.lok-gc-chip.lim{color:#B0006A;background:#FDE6F2;}',
    '.lok-gc.is-lim{border:1.5px dashed #E5D4FD;}.lok-gc.is-lim .lok-gc-cover.ph{background:#F7F4FD;}',
    '.lok-gc-chip svg{width:11px;height:11px;}',
    '.lok-gc .drag-handle{opacity:1!important;visibility:visible!important;width:30px;height:30px;border-radius:8px;background:rgba(255,255,255,.92);display:flex;align-items:center;justify-content:center;color:#6E6A85;cursor:grab;margin:0;}',
    '.lok-gc .drag-handle svg{width:12px;height:12px;}',
    '.lok-gc-body{padding:12px 12px 10px;display:flex;flex-direction:column;gap:6px;flex:1;min-width:0;}',
    '.lok-gc .service-info,.lok-gc .product-info{display:block;min-width:0;}',
    '.lok-gc .service-name,.lok-gc .product-name{font-size:14px;font-weight:700;color:#1A1829;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;white-space:normal;}',
    '.lok-gc-line{display:flex;align-items:center;justify-content:space-between;gap:8px;}',
    '.lok-gc-top{align-items:flex-start;}',
    '.lok-gc-top .lok-gc-stat{flex-shrink:0;padding-top:1px;}',
    '.lok-gc .service-price,.lok-gc .product-price,.lok-gc .product-price-row{font-size:13px;font-weight:500;font-variant-numeric:tabular-nums;white-space:nowrap;color:#4A4761;margin:0;display:block;line-height:1.4;text-align:left;min-width:0;width:auto;justify-self:start;}', // text-align/min-width: the pages' legacy row-layout <style> gives .service-price a 64px right-aligned box, which left the number floating in the card (F 2026-09-23)
    '.lok-gc .lok-gc-noprice{color:#6E6A85!important;font-weight:500!important;}',
    '.lok-gc-stat{font-size:11.5px;line-height:1.45;color:#6E6A85;white-space:nowrap;}',
    '.lok-gc-stat b{color:#1A1829;font-weight:700;}',
    '.lok-gc-meta{display:flex;gap:6px;flex-wrap:wrap;}',
    '.lok-tagc{display:inline-flex;align-items:center;font-size:11px;font-weight:600;border-radius:100px;padding:2px 8px;background:#EEEDF6;color:#4A4761;white-space:nowrap;line-height:1.5;}',
    '.lok-tagc.spec{background:#F3EBFF;color:#6002EE;}.lok-tagc.warn{background:#FDE6F2;color:#B0006A;}.lok-tagc.way{background:#E7EEFF;color:#2643B0;}',
    '.lok-gc .card-actions{opacity:1!important;visibility:visible!important;display:flex;gap:6px;margin-top:auto;padding-top:8px;border-top:.5px solid #EEEDF6;position:static;}',
    '.lok-gc .card-actions .icon-btn{height:32px;min-width:32px;padding:0 10px;border-radius:8px;border:.5px solid #EEEDF6;background:#F7F6FC;color:#4A4761;display:inline-flex;align-items:center;justify-content:center;gap:6px;font:600 12px/1 ' + LUI_FONT + ';cursor:pointer;opacity:1!important;visibility:visible!important;}',
    '.lok-gc .card-actions [data-action="edit"]{order:0;color:#6002EE;border-color:#E5D4FD;background:#fff;}',
    '.lok-gc .card-actions [data-action="feature"]{order:1;}',
    '.lok-gc .card-actions [data-action="delete"]{order:2;margin-left:auto;padding:0;width:32px;}',
    '.lok-gc .card-actions .icon-btn svg{width:12px;height:12px;flex-shrink:0;}',
    '.lok-gc-bl{white-space:nowrap;}',
    // toolbar
    '.lok-seg{display:inline-flex;align-items:center;background:#fff;border:1px solid #EEEDF6;border-radius:10px;padding:3px;gap:2px;font-family:' + LUI_FONT + ';}',
    '.lok-seg>[id^="filter-pill"]{margin:0!important;padding:0!important;background:none!important;border:none!important;height:auto!important;width:auto!important;min-width:0!important;box-shadow:none!important;display:block;}',
    '.lok-seg .lok-seg-b{font:600 12.5px/1.2 ' + LUI_FONT + '!important;color:#4A4761!important;border-radius:8px!important;padding:0 12px!important;height:32px!important;display:inline-flex!important;align-items:center;gap:6px;background:transparent!important;cursor:pointer;margin:0!important;border:none!important;letter-spacing:0!important;text-transform:none!important;}',
    '.lok-seg>.lok-seg-on .lok-seg-b,.lok-seg>.lok-seg-on.lok-seg-b{background:#6002EE!important;color:#fff!important;}',
    '.lok-seg-n{font-size:11px;font-weight:700;background:rgba(26,24,41,.08);border-radius:100px;padding:1px 6px;min-width:18px;text-align:center;line-height:1.4;}',
    '.lok-seg-on .lok-seg-n{background:rgba(255,255,255,.22);}',
    '.filter-bar select,.filter-bar .select-field{font:600 12.5px/1.2 ' + LUI_FONT + '!important;border-radius:10px!important;height:38px!important;padding:0 30px 0 12px!important;background-color:#fff!important;border:1px solid #EEEDF6!important;color:#1A1829!important;appearance:none;-webkit-appearance:none;background-image:url("data:image/svg+xml;utf8,<svg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 512 512%27><path fill=%27%234A4761%27 d=%27M233.4 406.6c12.5 12.5 32.8 12.5 45.3 0l192-192c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L256 338.7 86.6 169.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l192 192z%27/></svg>")!important;background-repeat:no-repeat!important;background-position:right 10px center!important;background-size:11px!important;margin:0!important;}',
    '.lok-order-hint{font-size:12px;line-height:1.45;color:#6E6A85;font-family:' + LUI_FONT + ';}',
    // header
    '.lok-hdl{display:flex;flex-direction:column;gap:2px;}',
    '.lok-hdl .text-block-33{font-size:22px!important;font-weight:700!important;color:#1A1829!important;letter-spacing:-.01em;line-height:1.2!important;margin:0!important;font-family:' + LUI_FONT + '!important;}',
    '.lok-hdl-count{font-size:12.5px;color:#6E6A85;font-weight:500;font-family:' + LUI_FONT + ';margin:0;line-height:1.5;}',
    '#services-add-btn,#products-add-btn{background:#6002EE!important;border-color:#6002EE!important;color:#fff!important;border-radius:9px!important;font-family:' + LUI_FONT + '!important;font-weight:700!important;}',
    '#services-add-btn *,#products-add-btn *{color:#fff!important;}',
    // empty state
    '.lok-empty{display:grid;grid-template-columns:1.1fr 1fr;gap:20px;align-items:center;background:#fff;border:.5px dashed #E5D4FD;border-radius:14px;padding:22px;text-align:left;font-family:' + LUI_FONT + ';}',
    '.lok-empty h3{font-size:16px;font-weight:700;margin:0 0 8px;color:#1A1829;}',
    '.lok-steps{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:8px;}',
    '.lok-steps li{display:grid;grid-template-columns:24px 1fr;gap:10px;align-items:start;font-size:12.5px;color:#4A4761;line-height:1.5;}',
    '.lok-steps li i{width:24px;height:24px;border-radius:50%;background:#F3EBFF;color:#6002EE;font-style:normal;font-weight:700;font-size:11px;display:flex;align-items:center;justify-content:center;}',
    '.lok-steps li b{color:#1A1829;}',
    '.lok-btns{display:flex;gap:8px;flex-wrap:wrap;}',
    '.lok-empty-help{display:inline-block;margin-top:12px;font-size:13px;font-weight:600;color:#6002EE;text-decoration:none;}.lok-empty-help:hover{text-decoration:underline;}',
    '.lok-btn{display:inline-flex;align-items:center;gap:8px;min-height:38px;padding:8px 14px;border-radius:9px;font:700 13px/1.2 ' + LUI_FONT + ';border:1px solid #E5D4FD;background:#fff;color:#6002EE;cursor:pointer;}',
    '.lok-btn.primary{background:#6002EE;color:#fff;border-color:#6002EE;}',
    '.lok-btn:focus-visible,.lok-gc .icon-btn:focus-visible,.lok-seg>[id^="filter-pill"]:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
    '.lok-ghosts{display:grid;grid-template-columns:1fr 1fr;gap:10px;}',
    '.lok-ghosts .lok-gc{opacity:.75;cursor:default;}',
    '.lok-ghosts .lok-gc-line span{font-size:13px!important;font-weight:500!important;color:#4A4761!important;line-height:1.4!important;}',
    '.lok-ghosts .service-name{font-size:14px!important;line-height:1.4!important;}',
    // form
    // No white bands: the header row stays in flow (F, 2026-09-17) and the sticky save bar
    // inherits the form card's own background instead of painting white over it.
    '[id$="-form-view"] .form-header{position:static;background:transparent;}',
    '.lok-form-bar{position:sticky;bottom:0;z-index:6;background:inherit;border-top:.5px solid #EEEDF6;padding:10px 0!important;display:flex!important;align-items:center;gap:10px;flex-wrap:wrap;}',
    // Save-and-undo step 4 (F 2026-11-23): Save listing on top, Cancel + Delete side by
    // side below, so the pinned bar is two short rows instead of three on a phone.
    '.lok-form-bar{flex-direction:row!important;flex-wrap:wrap!important;}.lok-form-bar > .icon-button{width:auto!important;margin:0!important;min-width:0;justify-content:center;}',
    '.lok-form-bar > .save-btn{flex:1 1 100%!important;}.lok-form-bar > .form-action{flex:1 1 0!important;}',
    '.lok-form-msg{font-size:12.5px;line-height:1.45;color:#6E6A85;margin-right:auto;font-family:' + LUI_FONT + ';display:none;}',
    '.lok-form-bar.dirty .lok-form-msg{display:block;}',
    '#lok-lc-preview{background:#F7F6FC;border:.5px solid #EEEDF6;border-radius:12px;padding:12px 14px;margin:12px 20px 18px;font-size:14px;line-height:1.5;display:grid;grid-template-columns:220px 1fr;gap:16px;align-items:center;font-family:' + LUI_FONT + ';}',
    '#lok-lc-preview .lab{grid-column:1/-1;font-size:11px;line-height:1.45;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#6E6A85;}',
    '#lok-lc-preview .lok-gc{cursor:default;}',
    '#lok-lc-preview .service-name{font-size:14px!important;font-weight:700!important;color:#1A1829!important;line-height:1.3!important;}',
    '#lok-lc-preview .lok-pv-price{font-size:13px!important;font-weight:500!important;color:#4A4761!important;line-height:1.4!important;}',
    '#lok-lc-preview ul{list-style:none;margin:0;padding:0;font-size:12px;color:#4A4761;}',
    '#lok-lc-preview li{display:flex;gap:8px;align-items:center;padding:3px 0;line-height:1.5;}',
    '#lok-lc-preview li svg{width:13px;height:13px;flex-shrink:0;}',
    '#lok-lc-preview li.ok svg{color:#1D6A45;}#lok-lc-preview li.todo svg{color:#6E6A85;}',
    // Products PAGE (list, pills, empty state). Was orange as the product cue (F 2026-09-17);
    // VIOLET since 2026-11-24 (F 'Yes, make it violet'): the brand guide keeps orange to the
    // logo and business cards only. These rules stay so Webflow's own orange classes on this
    // page (orange-button, pills) are overridden. body.lok-pg-product is set from the pathname.
    'body.lok-pg-product #products-add-btn{background:#6002EE!important;border-color:#6002EE!important;}',
    'body.lok-pg-product .lok-seg>.lok-seg-on .lok-seg-b,body.lok-pg-product .lok-seg>.lok-seg-on.lok-seg-b{background:#6002EE!important;color:#fff!important;}',
    'body.lok-pg-product .lok-seg>.lok-seg-on .lok-seg-b>*,body.lok-pg-product .lok-seg>.lok-seg-on.lok-seg-b>*{color:#fff!important;background:rgba(255,255,255,.22)!important;}',
    'body.lok-pg-product .lok-empty{border-color:#E5D4FD;}',
    'body.lok-pg-product .lok-steps li i{background:#F3EBFF;color:#6002EE;}',
    'body.lok-pg-product .lok-btn{border-color:#E5D4FD;color:#6002EE;}',
    'body.lok-pg-product .lok-btn.primary{background:#6002EE;color:#fff;border-color:#6002EE;}',
    'body.lok-pg-product .lok-btn:focus-visible,body.lok-pg-product .lok-gc .icon-btn:focus-visible,body.lok-pg-product .lok-seg>[id^="filter-pill"]:focus-visible{outline-color:#6002EE;}',
    'body.lok-pg-product .lok-gspot{border-color:#E5D4FD;}body.lok-pg-product .lok-gspot b{color:#6002EE;}',
    'body.lok-pg-product .lok-gc-cover.ph{background:linear-gradient(135deg,#F3EBFF,#E5D4FD);}',
    'body.lok-pg-product .lok-tagc.spec{background:#F3EBFF;color:#6002EE;}',
    'body.lok-pg-product .lok-gc-chip.pick{color:#6002EE;}',
    'body.lok-pg-product .lok-gc .card-actions [data-action="edit"]{color:#6002EE;border-color:#E5D4FD;}',
    'body.lok-pg-product #lok-import-btn:hover{border-color:#6002EE;color:#6002EE;background:#FAF7FF;}',
    'body.lok-pg-product #lok-import-btn:focus-visible{outline-color:#6002EE;}',
    'body.lok-pg-product #lok-import-help{color:#6002EE;}',
    '@media(max-width:991px){.lok-grid{grid-template-columns:repeat(2,minmax(0,1fr));}.lok-gc .card-actions .icon-btn{height:44px;min-width:44px;}.lok-gc .drag-handle{width:44px;height:44px;}}',
    '@media(max-width:560px){.lok-grid{grid-template-columns:1fr;}.lok-empty,.lok-ghosts,#lok-lc-preview{grid-template-columns:1fr;}}'
  ].join('');
  var LUI_ICO = {
    photo: '<svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M0 96C0 60.7 28.7 32 64 32H448c35.3 0 64 28.7 64 64V416c0 35.3-28.7 64-64 64H64c-35.3 0-64-28.7-64-64V96zM323.8 202.5c-4.5-6.6-11.9-10.5-19.8-10.5s-15.4 3.9-19.8 10.5l-87 127.6L170.7 297c-4.6-5.7-11.5-9-18.7-9s-14.2 3.3-18.7 9l-64 80c-5.8 7.2-6.9 17.1-2.9 25.4s12.4 13.6 21.6 13.6h96 32H424c8.9 0 17.1-4.9 21.2-12.8s3.6-17.4-1.4-24.7l-120-176zM112 192a48 48 0 1 0 0-96 48 48 0 1 0 0 96z"/></svg>',
    star: '<svg viewBox="0 0 576 512" fill="currentColor" aria-hidden="true"><path d="M316.9 18C311.6 7 300.4 0 288.1 0s-23.4 7-28.8 18L195 150.3 51.4 171.5c-12 1.8-22 10.2-25.7 21.7s-.7 24.2 7.9 32.7L137.8 329 113.2 474.7c-2 12 3 24.2 12.9 31.3s23 8 33.8 2.3l128.3-68.5 128.3 68.5c10.8 5.7 23.9 4.9 33.8-2.3s14.9-19.3 12.9-31.3L438.5 329 542.7 225.9c8.6-8.5 11.7-21.2 7.9-32.7s-13.7-19.9-25.7-21.7L381.2 150.3 316.9 18z"/></svg>',
    ok: '<svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512zM369 209L241 337c-9.4 9.4-24.6 9.4-33.9 0l-64-64c-9.4-9.4-9.4-24.6 0-33.9s24.6-9.4 33.9 0l47 47L335 175c9.4-9.4 24.6-9.4 33.9 0s9.4 24.6 0 33.9z"/></svg>',
    todo: '<svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M464 256A208 208 0 1 0 48 256a208 208 0 1 0 416 0zM0 256a256 256 0 1 1 512 0A256 256 0 1 1 0 256z"/></svg>',
    lock: '<svg viewBox="0 0 448 512" fill="currentColor" aria-hidden="true"><path d="M144 144v48H304V144c0-44.2-35.8-80-80-80s-80 35.8-80 80zM80 192V144C80 64.5 144.5 0 224 0s144 64.5 144 144v48h16c35.3 0 64 28.7 64 64V448c0 35.3-28.7 64-64 64H64c-35.3 0-64-28.7-64-64V256c0-35.3 28.7-64 64-64H80z"/></svg>'
  };
  function luiEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function luiThumb(url, w) {
    if (!url) return '';
    try {
      var L = window.LokaliImg;
      if (typeof L === 'function') return L(url, w) || url;
      if (L && typeof L.thumb === 'function') return L.thumb(url, w) || url;
    } catch (e) {}
    return url;
  }
  function luiEl(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function luiChip(text, cls) { var s = luiEl('span', 'lok-tagc' + (cls ? ' ' + cls : '')); s.textContent = text; return s; }
  // pos (2026-10-09, #149 follow-up): the listing's focal point as 'X% Y%'. The dashboard
  // cards + the 'What shoppers see' preview paint the cover as a CSS background, so
  // without this they always showed the CENTRED crop while the storefront honoured
  // the drag (F: 'why is the image not changing to the new positioning?').
  function luiCoverBg(el, url, pos) {
    el.className = 'lok-gc-cover' + (url ? '' : ' ph');
    el.style.backgroundPosition = pos || 'center';
    var keep = el.querySelectorAll('.lok-gc-corner,.lok-gc-cr');
    el.innerHTML = url ? '' : LUI_ICO.photo;
    for (var i = 0; i < keep.length; i++) el.appendChild(keep[i]);
    el.style.backgroundImage = url ? 'url("' + luiThumb(url, 640).replace(/"/g, '%22') + '")' : '';
  }

  // page cue: /vendor-dashboard/products paints the list UI orange (see LUI_CSS)
  if (document.body && /^\/vendor-dashboard\/products(\/|$)/.test(String(window.location.pathname || ''))) document.body.classList.add('lok-pg-product');
  window.LokaliListingUI = {
    css: function () {
      if (/^\/vendor-dashboard\/products(\/|$)/.test(String(window.location.pathname || ''))) document.body.classList.add('lok-pg-product');
      if (document.getElementById('lok-lui-css')) return;
      var st = document.createElement('style'); st.id = 'lok-lui-css'; st.textContent = LUI_CSS;
      document.head.appendChild(st);
    },
    // Rebuild one cloned Webflow row as a photo card. o: { kind, imgUrl,
    // hasPrice, spec, lead, ways:[], live, pick, editLabel }
    card: function (card, o) {
      if (!card) return;
      o = o || {};
      this.css();
      card.classList.add('lok-gc');
      card.classList.toggle('is-pick', !!o.pick);
      card.classList.toggle('is-off', !o.live);
      card.classList.toggle('is-lim', !o.live && !!o.byLimit);
      var cover = card.querySelector('.lok-gc-cover');
      if (!cover) {
        cover = luiEl('div', 'lok-gc-cover');
        cover.appendChild(luiEl('div', 'lok-gc-corner'));
        cover.appendChild(luiEl('div', 'lok-gc-cr'));
        card.insertBefore(cover, card.firstChild);
      }
      luiCoverBg(cover, o.imgUrl || '', o.focus || '');
      var corner = cover.querySelector('.lok-gc-corner');
      corner.innerHTML = (o.pick ? '<span class="lok-gc-chip pick">' + LUI_ICO.star + 'Pick</span>' : '') +
        '<span class="lok-gc-chip ' + (o.live ? 'on">Live' : (o.byLimit ? 'lim">' + LUI_ICO.lock + 'Unlocks with Pro' : 'off">Hidden')) + '</span>';
      var handle = card.querySelector('.drag-handle');
      var cr = cover.querySelector('.lok-gc-cr');
      if (handle && handle.parentNode !== cr) { handle.setAttribute('title', 'Drag to reorder'); cr.appendChild(handle); }
      var body = card.querySelector('.lok-gc-body');
      if (!body) {
        body = luiEl('div', 'lok-gc-body');
        card.appendChild(body);
        // Row 1: name (left) + views (upper right). Row 2: price, lighter than the name (F, 2026-09-17).
        var top = luiEl('div', 'lok-gc-line lok-gc-top');
        var info = card.querySelector('.service-info, .product-info');
        if (info) top.appendChild(info);
        top.appendChild(luiEl('span', 'lok-gc-stat'));
        body.appendChild(top);
        var line = luiEl('div', 'lok-gc-line lok-gc-priceline');
        var price = card.querySelector('.product-price-row') || card.querySelector('.service-price, .product-price');
        if (price) line.appendChild(price);
        body.appendChild(line);
        body.appendChild(luiEl('div', 'lok-gc-meta'));
        var acts = card.querySelector('.card-actions');
        if (acts) body.appendChild(acts);
      }
      var meta = body.querySelector('.lok-gc-meta');
      meta.innerHTML = '';
      if (o.spec) meta.appendChild(luiChip(o.spec, 'spec'));
      if (!o.imgUrl) meta.appendChild(luiChip('No photo yet', 'warn'));
      if (!o.hasPrice) meta.appendChild(luiChip('No price yet', 'warn'));
      if (o.lead) meta.appendChild(luiChip(o.lead));
      (o.ways || []).forEach(function (w) { if (w) meta.appendChild(luiChip(w, 'way')); });
      var priceEl = card.querySelector('.service-price, .product-price');
      if (priceEl) {
        if (!o.hasPrice) { priceEl.textContent = 'Add a price'; priceEl.classList.add('lok-gc-noprice'); }
        else priceEl.classList.remove('lok-gc-noprice');
      }
      var stat = body.querySelector('.lok-gc-stat');
      if (stat) stat.textContent = o.live ? '' : 'Not on your storefront';
      var edit = card.querySelector('[data-action="edit"]');
      if (edit) {
        var lbl = edit.querySelector('.lok-gc-bl');
        if (!lbl) { lbl = luiEl('span', 'lok-gc-bl'); edit.appendChild(lbl); }
        lbl.textContent = (!o.imgUrl || !o.hasPrice) ? 'Finish this' : 'Edit';
      }
      var del = card.querySelector('[data-action="delete"]');
      if (del) { del.setAttribute('title', o.live ? 'Hide from your storefront' : 'Remove'); del.setAttribute('aria-label', o.live ? 'Hide from your storefront' : 'Remove'); }
    },
    // After the whole list renders. picks = number of pick cards, cap = plan cap,
    // featured = plan can pick. Section headers + empty spots ride CSS order.
    afterRender: function (stack, o) {
      if (!stack) return;
      o = o || {};
      this.css();
      stack.classList.add('lok-grid');
      var olds = stack.querySelectorAll('.lok-gsec,.lok-gspot');
      for (var i = 0; i < olds.length; i++) olds[i].parentNode.removeChild(olds[i]);
      var picks = o.picks || 0, cap = o.cap || 0;
      if (picks > 0 && o.customOrder) {
        var lead = luiEl('div', 'lok-gsec lead', '<h3>Leading your storefront</h3><span>Featured picks show first. Up to ' + cap + '.</span>');
        var rest = luiEl('div', 'lok-gsec rest', '<h3>Everything else</h3><span>In your order. Drag a card to move it.</span>');
        stack.appendChild(lead); stack.appendChild(rest);
        if (o.featured && cap > picks) {
          var left = cap - picks;
          var spot = luiEl('div', 'lok-gspot', '<b>' + left + (left === 1 ? ' more spot' : ' more spots') + '</b><span>Star any listing below and it leads your storefront.</span>');
          stack.appendChild(spot);
        }
      }
    },
    // Fill "N views" on each card from the analytics rows this vendor can read.
    paintStats: function (stack, rows, source) {
      if (!stack) return;
      var now = Date.now(), DAY = 86400000, byItem = {};
      (rows || []).forEach(function (r) {
        if (!r || r.source !== source || r.item_id == null) return;
        var t = typeof r.created_at === 'number' ? r.created_at : Date.parse(r.created_at || '');
        if (!t || now - t > 30 * DAY) return;
        byItem[String(r.item_id)] = (byItem[String(r.item_id)] || 0) + 1;
      });
      var attr = source === 'product' ? 'data-product-id' : 'data-service-id';
      var cards = stack.querySelectorAll('.lok-gc[' + attr + ']');
      for (var i = 0; i < cards.length; i++) {
        var c = cards[i], stat = c.querySelector('.lok-gc-stat');
        if (!stat || c.classList.contains('is-off')) continue;
        var n = byItem[String(c.getAttribute(attr))] || 0;
        stat.innerHTML = '<b>' + n + '</b> ' + (n === 1 ? 'view' : 'views') + ' \u00b7 30 days'; // quick fixes 2026-11-23: say the time span, same count as Analytics
        stat.setAttribute('title', 'Last 30 days');
      }
    },
    // The three Webflow filter buttons become one segmented control.
    segmented: function (pills, counts) {
      this.css();
      var all = pills.all, live = pills.live, hidden = pills.hidden;
      if (!all || !live || !hidden) return;
      var seg = document.getElementById('lok-seg');
      if (!seg) {
        seg = luiEl('div', 'lok-seg'); seg.id = 'lok-seg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Show');
        all.parentNode.insertBefore(seg, all);
        seg.appendChild(all); seg.appendChild(live); seg.appendChild(hidden);
      }
      var c = counts || {};
      // Services wraps each pill's label in an inner div; Products' pill IS the
      // label element. Paint whichever is the visual button and mark it, so a
      // re-render never paints into the count span it created last time.
      function paint(pill, label, n) {
        var inner = pill.querySelector('.lok-seg-b');
        if (!inner) {
          var kids = pill.children, i;
          for (i = 0; i < kids.length; i++) { if (!kids[i].classList.contains('lok-seg-n')) { inner = kids[i]; break; } }
          inner = inner || pill;
          inner.classList.add('lok-seg-b');
        }
        inner.innerHTML = luiEsc(label) + (n != null ? '<span class="lok-seg-n">' + n + '</span>' : '');
        pill.setAttribute('role', 'button'); pill.setAttribute('tabindex', '0');
      }
      paint(all, 'All', c.all); paint(live, 'Live', c.live); paint(hidden, c.hiddenLabel || 'Hidden', c.hidden);
    },
    // Count line moves under the page title; hint text shortened.
    // The count element itself stays where Webflow put it (the page scripts'
    // reorderFooterAfterStack() moves ITS ancestor after the grid on every
    // render; moving the node into the header dragged the header along,
    // caught live 2026-09-17). We mirror its text under the title instead.
    header: function (titleEl, countEl, hintEl) {
      this.css();
      if (titleEl && !titleEl.closest('.lok-hdl')) {
        var box = luiEl('div', 'lok-hdl');
        titleEl.parentNode.insertBefore(box, titleEl);
        box.appendChild(titleEl);
        box.appendChild(luiEl('div', 'lok-hdl-count'));
      }
      var mirror = titleEl && titleEl.parentNode && titleEl.parentNode.querySelector('.lok-hdl-count');
      if (mirror && countEl) { mirror.textContent = countEl.textContent || ''; countEl.style.display = 'none'; }
      if (hintEl) hintEl.classList.add('lok-order-hint');
    },
    // host: the Webflow empty-state block. o: { kind, onAdd, onImport }
    emptyState: function (host, o) {
      if (!host) return;
      o = o || {};
      this.css();
      if (host.getAttribute('data-lok-lui') === '1') return;
      host.setAttribute('data-lok-lui', '1');
      var isP = o.kind === 'product', noun = isP ? 'product' : 'service';
      host.innerHTML =
        '<div class="lok-empty"><div>' +
          '<h3>Add your first ' + noun + '</h3>' +
          '<ul class="lok-steps">' +
            '<li><i>1</i><span><b>One photo.</b> Phone photos are fine. Natural light, plain background.</span></li>' +
            '<li><i>2</i><span><b>A name and a price.</b> "Ask for a quote" counts as a price.</span></li>' +
            '<li><i>3</i><span><b>Save it,</b> and neighbors see it as soon as your storefront is live. Everything else can come later.</span></li>' +
          '</ul>' +
          '<div class="lok-btns"><button type="button" class="lok-btn primary" data-lui-add>Add a ' + noun + '</button>' +
          (isP && o.onImport ? '<button type="button" class="lok-btn" data-lui-import>Import from a spreadsheet, Etsy or Shopify</button>' : '') + '</div>' +
          // 2026-12-07: the page header hides its Add / Import / "How importing works"
          // while the list is empty (one set of buttons, in this card); the page
          // script shows the import pair only on the Featured plan.
          (isP && o.onImport ? '<a class="lok-empty-help" data-lui-import-help href="/vendor-resources/import-guide" target="_blank" rel="noopener">How importing works</a>' : '') +
        '</div><div class="lok-ghosts">' +
          '<div class="lok-gc"><div class="lok-gc-cover" style="background-image:linear-gradient(135deg,#CFE0F7,#E6EFFB)"><div class="lok-gc-corner"><span class="lok-gc-chip" style="background:#F1ECFE;color:#6002EE">Example</span></div></div><div class="lok-gc-body"><div class="service-name">Your first ' + noun + '</div><div class="lok-gc-line"><span style="font-weight:700">' + (isP ? '$24' : 'from $60') + '</span></div><div class="lok-gc-meta"><span class="lok-tagc way">' + (isP ? 'Pickup' : 'About a week') + '</span></div></div></div>' +
          '<div class="lok-gc"><div class="lok-gc-cover ph">' + LUI_ICO.photo + '</div><div class="lok-gc-body"><div class="service-name" style="color:#6E6A85">The next one</div><div class="lok-gc-line"><span class="lok-gc-noprice">Price</span></div></div></div>' +
        '</div></div>';
      host.style.background = 'transparent'; host.style.border = 'none'; host.style.padding = '0';
      var a = host.querySelector('[data-lui-add]'); if (a && o.onAdd) a.addEventListener('click', o.onAdd);
      var im = host.querySelector('[data-lui-import]'); if (im && o.onImport) im.addEventListener('click', o.onImport);
    },
    // Form: sticky save bar with a dirty message; returns nothing.
    formBar: function (formView, saveBtn) {
      if (!formView || !saveBtn || !saveBtn.parentElement) return;
      this.css();
      var bar = saveBtn.parentElement;
      if (bar.classList.contains('lok-form-bar')) return;
      bar.classList.add('lok-form-bar');
      var msg = luiEl('span', 'lok-form-msg'); msg.textContent = 'Changes are not saved yet.';
      bar.insertBefore(msg, bar.firstChild);
      formView.addEventListener('input', function () { bar.classList.add('dirty'); });
      formView.addEventListener('change', function () { bar.classList.add('dirty'); });
      saveBtn.addEventListener('click', function () { bar.classList.remove('dirty'); });
    },
    // Form: "What shoppers see" card above the fields. Returns { update(state) }.
    // state: { name, price, hasPrice, spec, lead, imgUrl, ways:[], live }
    preview: function (formView, header) {
      if (!formView) return { update: function () {}, reset: function () {} };
      this.css();
      var box = document.getElementById('lok-lc-preview');
      if (!box) {
        box = luiEl('div');
        box.id = 'lok-lc-preview';
        box.innerHTML = '<div class="lab">What shoppers see</div>' +
          '<div class="lok-gc"><div class="lok-gc-cover ph"><div class="lok-gc-corner"><span class="lok-gc-chip on">Live</span></div>' + LUI_ICO.photo + '</div>' +
          '<div class="lok-gc-body"><div class="service-name"></div><div class="lok-gc-line"><span class="lok-pv-price"></span></div><div class="lok-gc-meta"></div></div></div>' +
          '<ul></ul>';
        if (header && header.parentNode === formView) formView.insertBefore(box, header.nextSibling);
        else formView.insertBefore(box, formView.firstChild);
      }
      var cover = box.querySelector('.lok-gc-cover'), n = box.querySelector('.service-name'), p = box.querySelector('.lok-pv-price'), meta = box.querySelector('.lok-gc-meta'), ul = box.querySelector('ul'), chip = box.querySelector('.lok-gc-chip');
      return {
        update: function (s) {
          s = s || {};
          n.textContent = s.name || 'Untitled listing';
          p.textContent = s.hasPrice ? (s.price || '') : 'Add a price';
          p.style.color = s.hasPrice ? '' : '#6E6A85';
          chip.className = 'lok-gc-chip ' + (s.live === false ? 'off' : 'on'); chip.textContent = s.live === false ? 'Hidden' : 'Live';
          luiCoverBg(cover, s.imgUrl || '', s.focus || '');
          meta.innerHTML = '';
          if (s.spec) meta.appendChild(luiChip(s.spec, 'spec'));
          if (s.lead) meta.appendChild(luiChip(s.lead));
          (s.ways || []).forEach(function (w) { if (w) meta.appendChild(luiChip(w, 'way')); });
          var items = [[!!s.imgUrl, 'Photo'], [!!s.hasPrice, 'Price'], [!!s.spec, 'Specialty tag, so it shows in filters']];
          ul.innerHTML = items.map(function (it) { return '<li class="' + (it[0] ? 'ok' : 'todo') + '">' + (it[0] ? LUI_ICO.ok : LUI_ICO.todo) + luiEsc(it[1]) + '</li>'; }).join('');
        }
      };
    }
  };

  // ─── Listing FORM organisation (2026-09-17, F-approved form mockup v4) ────
  // The Webflow form is one grid of blocks. organize() moves those blocks
  // (and the pieces the page scripts inject: gallery, video, buy link,
  // specialty, lead time, delivery row) into numbered section cards in the
  // order shoppers read: 1 Photos, 2 Name and price, 3 Details (folded on a
  // new listing), 4 How they get it, then Live. Nodes are MOVED, never
  // rebuilt, so every id, listener and validator in the page scripts keeps
  // working. Price type becomes a segmented control that drives the hidden
  // <select>; the Live / Remote / Pickup / Delivery / Ships checkboxes are
  // styled as switches (still the native inputs). Idempotent per form view.
  var LUI_FORM_CSS = [
    '[id$="-form-view"].lok-org{background:#F1EDFB!important;border-color:#E5D4FD!important;}',
    '[id$="-form-view"].lok-org .w-layout-grid.lok-org-grid{display:none!important;}',
    // Side inset (F 2026-09-17 'a little padding on the sides of the forms from the border'):
    // the hidden Webflow grid carried margin 0 1.25rem; the section stack replaced it flush
    // against the .form-view border. Same 1.25rem as the form header above it; 12px on phones.
    '.lok-fwrap{display:flex;flex-direction:column;gap:14px;margin:0 1.25rem 6px;font-family:' + LUI_FONT + ';white-space:normal;}',
    '.lok-fs{background:#fff;border:1px solid #E4E0F2;border-radius:14px;padding:16px 18px 18px;box-shadow:0 2px 10px rgba(96,2,238,.05);}',
    '.lok-fs.need{border-color:#E5D4FD;}',
    '.lok-fs.is-collapsed{background:#FCFBFF;}',
    '.lok-fs-h{display:flex;align-items:center;justify-content:space-between;gap:10px;}',
    '.lok-fs-h h3{font-size:16px;font-weight:700;margin:0;display:flex;align-items:center;gap:10px;letter-spacing:-.01em;color:#1A1829;line-height:1.3;font-family:' + LUI_FONT + ';}',
    '.lok-fs-num{width:24px;height:24px;border-radius:50%;background:#6002EE;color:#fff;font-style:normal;font-weight:700;font-size:12px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;}',
        '.lok-fs.is-done .lok-fs-num{background:#EAFAF2;color:#1D6A45;}',
    '.lok-fs-num svg{width:12px;height:12px;fill:currentColor;display:block;}',
    '.lok-fs-pill{font-size:10.5px;font-weight:700;border-radius:100px;padding:2px 8px;text-transform:uppercase;letter-spacing:.06em;line-height:1.5;}',
    '.lok-fs-pill.need{color:#1D6A45;background:#EAFAF2;}',
    '.lok-fs-pill.opt{color:#4A4761;background:#EEEDF6;}',
    '.lok-fs-cnt{font-size:11.5px;line-height:1.45;font-weight:600;color:#6E6A85;white-space:nowrap;}',
    '.lok-fs-chg{font:600 12px/1.5 ' + LUI_FONT + ';color:#6002EE;background:none;border:none;padding:6px 0 6px 10px;cursor:pointer;white-space:nowrap;}',
    '.lok-fs-sum{display:none;font-size:13px;color:#4A4761;margin:6px 0 0 34px;line-height:1.5;}',
    '.lok-fs.is-collapsed .lok-fs-body{display:none;}',
    '.lok-fs.is-collapsed .lok-fs-sum{display:block;}',
    '.lok-fs.is-collapsed .lok-fs-cnt{display:none;}',
    '.lok-fs-body{margin-top:4px;}',
    '.lok-fs-body>*{margin-left:0!important;margin-right:0!important;}',
    // fold (Details on a new listing)
    '.lok-fs.details.is-folded>.lok-fs-h,.lok-fs.details.is-folded>.lok-fs-body{display:none;}',
    '.lok-fs-fold{display:none;width:100%;align-items:center;justify-content:space-between;gap:10px;background:#F3EBFF;border:1px dashed #CBB8F5;border-radius:14px;padding:14px 18px;font:700 14px/1.4 ' + LUI_FONT + ';color:#6002EE;cursor:pointer;text-align:left;}',
    '.lok-fs-fold small{font-weight:500;color:#6E6A85;font-size:12px;line-height:1.45;margin-left:8px;}',
    '.lok-fs-fold svg{width:12px;height:12px;flex-shrink:0;}',
    '.lok-fs.details.is-folded{background:transparent;border:none;box-shadow:none;padding:0;}',
    '.lok-fs.details.is-folded>.lok-fs-fold{display:flex;}',
    // Products form: was orange (F 2026-09-17), VIOLET since 2026-11-24 (brand guide: orange =
    // logo and business cards only). Violet fill #6002EE, lavender tint #F3EBFF;
    // #FAF7FF / #E5D4FD / #ECE8F8 are the card tint, borders and hairlines.
    // Needed (green) and done (green) stay semantic. Page-script inline styles need !important.
    // Webflow gives the product Save button its own orange class (.save-btn.orange).
    '#products-save-btn.orange{background:#6002EE!important;border-color:#6002EE!important;color:#fff!important;}',
    '[id$="-form-view"].lok-org.lok-org-product{background:#FAF7FF!important;border-color:#E5D4FD!important;}',
    '.lok-org-product .lok-fs{border-color:#ECE8F8;box-shadow:0 2px 10px rgba(96,2,238,.06);}',
    '.lok-org-product .lok-fs.need{border-color:#E5D4FD;}',
    '.lok-org-product .lok-fs.is-collapsed{background:#FBFAFE;}',
    '.lok-org-product .lok-fs:not(.is-done) .lok-fs-num{background:#6002EE;color:#fff;}',
    '.lok-org-product .lok-fs-chg{color:#6002EE;}',
    '.lok-org-product .lok-fs-fold{background:#F3EBFF;border-color:#E5D4FD;color:#6002EE;}',
    '.lok-org-product .lok-pseg{border-color:#ECE8F8;}',
    '.lok-org-product .lok-pseg button.on{background:#6002EE;color:#fff;}',
    '.lok-org-product .lok-pseg button:focus-visible{outline-color:#6002EE;}',
    '.lok-org-product .lok-sw-row{border-color:#ECE8F8;}',
    '.lok-org-product .lok-sw-row input[type="checkbox"]:checked{background:#6002EE;}',
    '.lok-org-product .lok-sw-row input[type="checkbox"]:focus-visible{box-shadow:0 0 0 2px #fff,0 0 0 4px #6002EE;}',
    '.lok-org-product [id$="-gallery-body"] [data-photo-idx="0"]{outline-color:#6002EE;}',
    '.lok-org-product .lok-form-bar{border-top-color:#ECE8F8;}',
    '.lok-org-product #lok-gallery-add{border-color:#6002EE!important;color:#6002EE!important;}',
    '.lok-org-product .lokali-product-upload__trigger{border-color:#6002EE!important;color:#6002EE!important;}',
    '.lok-org-product #lok-product-subcat{background:#F3EBFF!important;}',
    '.lok-org-product #lok-product-subcat select,.lok-org-product #lok-product-subcat input{border-color:#E5D4FD!important;}',
    '.lok-org-product #lok-product-subcat [data-subcat-suggest-btn]{background:#6002EE!important;border-color:#6002EE!important;}',
    '.lok-org-product #lok-product-subcat div[style*="border-top"]{border-top-color:#E5D4FD!important;}',
    '.lok-org-product #lok-product-subcat span[style*="#6002EE"]{color:#6002EE!important;}',
    '.lok-org-product #lok-product-buy-fill{border-color:#E5D4FD!important;color:#6002EE!important;}',
    '.lok-org-product #lok-lc-preview .lok-tagc.spec{background:#F3EBFF;color:#6002EE;}',
    '.lok-org-product #lok-lc-preview .lok-gc-cover.ph{background:linear-gradient(135deg,#F3EBFF,#E5D4FD);}',
    // segmented price control
    '.lok-pseg{display:inline-flex;flex-wrap:wrap;background:#fff;border:1px solid #EEEDF6;border-radius:10px;padding:3px;gap:2px;margin:4px 0 10px;}',
    '.lok-pseg button{font:600 12.5px/1.2 ' + LUI_FONT + ';color:#4A4761;background:transparent;border:none;border-radius:8px;padding:0 12px;height:32px;cursor:pointer;white-space:nowrap;}',
    '.lok-pseg button.on{background:#6002EE;color:#fff;}',
    '.lok-pseg button:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
    // switches: the native checkbox drawn as a toggle, label as a row
    '.lok-sw-row{display:flex!important;flex-direction:row-reverse;align-items:center;justify-content:space-between;gap:10px;border:1px solid #EEEDF6;border-radius:10px;padding:10px 12px!important;margin:0!important;background:#fff;font:600 13px/1.4 ' + LUI_FONT + ';color:#1A1829;cursor:pointer;}',
    '.lok-sw-row input[type="checkbox"]{appearance:none;-webkit-appearance:none;width:36px;height:20px;border-radius:100px;background:#D9D5EA;position:relative;margin:0!important;flex-shrink:0;cursor:pointer;border:none;outline:none;transition:background .15s;}',
    '.lok-sw-row input[type="checkbox"]::after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.18);transition:left .15s;}',
    '.lok-sw-row input[type="checkbox"]:checked{background:#6002EE;}',
    '.lok-sw-row input[type="checkbox"]:checked::after{left:18px;}',
    '.lok-sw-row input[type="checkbox"]:focus-visible{box-shadow:0 0 0 2px #fff,0 0 0 4px #6002EE;}',
    '.lok-sw-row .w-form-label,.lok-sw-row span{margin:0!important;font:inherit!important;color:inherit!important;}',
    '.lok-sw-row .w-checkbox-input--inputType-custom{display:none!important;}',
    '.lok-sw-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:8px;}',
    '.lok-sw-grid>*{grid-area:auto!important;grid-column:auto!important;grid-row:auto!important;align-self:auto!important;justify-self:stretch!important;margin:0!important;}',
    '.lok-pseg-lbl{font-size:14px;font-weight:600;color:#1A1829;margin:0 0 6px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;}',
    '.lok-sw-live{display:flex;align-items:center;justify-content:space-between;gap:12px;}',
    '.lok-sw-live-t{font:700 15px/1.3 ' + LUI_FONT + ';color:#1A1829;}',
    '.lok-sw-live-s{font:500 12px/1.5 ' + LUI_FONT + ';color:#6E6A85;margin-top:2px;}',
    '.lok-sw-live .lok-sw-row{border:none;padding:0!important;}',
    '.lok-sw-live .lok-sw-row .w-form-label,.lok-sw-live .lok-sw-row span{display:none!important;}',
    // cover tile: visible focal-point handle + label on the first gallery photo
    '[id$="-gallery-body"] [data-photo-idx="0"]{outline:2px solid #6002EE;outline-offset:2px;}',
    '[id$="-gallery-body"] img[data-photo-idx="0"]{cursor:move;}',
    '.lok-cov-tag{position:absolute;left:0;right:0;bottom:0;background:rgba(26,24,41,.6);color:#fff;font:700 9.5px/1.4 ' + LUI_FONT + ';text-align:center;padding:3px 0;letter-spacing:.04em;text-transform:uppercase;pointer-events:none;}',
    '.lok-cov-x{position:absolute;top:50%;left:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border:2px solid #fff;border-radius:50%;box-shadow:0 0 0 1px rgba(0,0,0,.35);pointer-events:none;}',
    '.lok-cov-x::before,.lok-cov-x::after{content:"";position:absolute;background:#fff;left:50%;top:50%;}',
    '.lok-cov-x::before{width:2px;height:6px;margin:-3px 0 0 -1px;}',
    '.lok-cov-x::after{width:6px;height:2px;margin:-1px 0 0 -3px;}',
    // form bar messages
    '.lok-form-msg-base{font:500 12.5px/1.5 ' + LUI_FONT + ';color:#6E6A85;margin-right:auto;}',
    '.lok-form-bar.dirty .lok-form-msg-base{display:none;}',
    '@media(max-width:600px){.lok-sw-grid{grid-template-columns:1fr;}.lok-fs{padding:14px 14px 16px;}.lok-fwrap{margin:0 12px 6px;}}'
  ].join('');

  window.LokaliListingUI.organize = function (fv, cfg) {
    if (!fv) return { update: function () {}, reset: function () {} };
    if (fv.__lokOrg) return fv.__lokOrg;
    this.css();
    if (!document.getElementById('lok-lui-form-css')) {
      var st = document.createElement('style'); st.id = 'lok-lui-form-css'; st.textContent = LUI_FORM_CSS;
      document.head.appendChild(st);
    }
    cfg = cfg || {}; var ids = cfg.ids || {}, hosts = cfg.hosts || {};
    var isP = cfg.kind === 'product';
    var form = fv.querySelector('form'); var grid = form && form.querySelector('.w-layout-grid');
    if (!form || !grid) return { update: function () {}, reset: function () {} };
    var byId = function (id) { return id ? document.getElementById(id) : null; };
    var blockOf = function (id) { var e = byId(id); if (!e) return null; var n = e; while (n && n.parentElement !== grid) n = n.parentElement; return n; };
    var blocks = Array.prototype.slice.call(grid.children);
    var used = [];
    var take = function (node) { if (node && used.indexOf(node) < 0) { used.push(node); return node; } return null; };

    var wrap = luiEl('div', 'lok-fwrap');
    var api = {};
    function section(key, opts) {
      var s = luiEl('div', 'lok-fs ' + key + (opts.need ? ' need' : ''));
      var h = luiEl('div', 'lok-fs-h');
      var h3 = luiEl('h3');
      if (opts.num) h3.appendChild(luiEl('span', 'lok-fs-num' + (opts.need ? '' : ' opt'), String(opts.num)));
      h3.appendChild(document.createTextNode(opts.title));
      if (opts.need) h3.appendChild(luiEl('span', 'lok-fs-pill need', 'needed'));
      else if (opts.optional) h3.appendChild(luiEl('span', 'lok-fs-pill opt', 'optional'));
      h.appendChild(h3);
      var right = luiEl('div', '', '');
      right.style.cssText = 'display:flex;align-items:center;gap:6px;';
      var cnt = luiEl('span', 'lok-fs-cnt'); right.appendChild(cnt);
      var chg = document.createElement('button'); chg.type = 'button'; chg.className = 'lok-fs-chg'; chg.textContent = 'Change'; chg.style.display = 'none';
      chg.addEventListener('click', function () { s.classList.remove('is-collapsed'); chg.style.display = 'none'; });
      right.appendChild(chg);
      h.appendChild(right);
      s.appendChild(h);
      var sum = luiEl('div', 'lok-fs-sum'); s.appendChild(sum);
      var body = luiEl('div', 'lok-fs-body'); s.appendChild(body);
      if (opts.fold) {
        var fold = document.createElement('button'); fold.type = 'button'; fold.className = 'lok-fs-fold';
        fold.innerHTML = '<span>' + luiEsc(opts.fold) + '<small>' + luiEsc(opts.foldSub || '') + '</small></span><svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M233.4 406.6c12.5 12.5 32.8 12.5 45.3 0l192-192c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L256 338.7 86.6 169.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l192 192z"/></svg>';
        fold.addEventListener('click', function () { s.classList.remove('is-folded'); });
        s.insertBefore(fold, s.firstChild);
      }
      wrap.appendChild(s);
      return { el: s, body: body, cnt: cnt, sum: sum, chg: chg, num: opts.num, collapse: function (on) { s.classList.toggle('is-collapsed', !!on); chg.style.display = on ? '' : 'none'; } };
    }

    // 1 Photos
    var S1 = section('photos', { num: 1, title: 'Photos', need: true });
    var b = take(blockOf(ids.img)); if (b) S1.body.appendChild(b);
    var gal = take(byId(hosts.gallery)); if (gal) S1.body.appendChild(gal);
    // 2 Name and price
    var S2 = section('core', { num: 2, title: 'Name and price', need: true });
    b = take(blockOf(ids.name)); if (b) S2.body.appendChild(b);
    b = take(blockOf(ids.priceType || ids.price)); if (b) S2.body.appendChild(b);
    // 3 Details — always an open numbered card. It used to fold into a one-line
    // "Add details" strip on a new service, which read as a footnote between
    // cards 2 and 4 and got missed (F 2026-09-26, building Engaged Minds).
    // products: the description is required on save, so it is marked needed there.
    var S3 = isP
      ? section('details', { num: 3, title: 'Details', need: true })
      : section('details', { num: 3, title: 'Details', optional: true });
    b = take(blockOf(ids.desc)); if (b) S3.body.appendChild(b);
    var vid = take(byId(hosts.video)); if (vid) S3.body.appendChild(vid);
    var buy = take(byId(hosts.buy)); if (buy) S3.body.appendChild(buy);
    b = take(blockOf(ids.stock)); if (b) S3.body.appendChild(b);
    b = take(blockOf(ids.turnaround)); if (b) S3.body.appendChild(b);
    // 4 How they get it
    var S4 = section('get', { num: 4, title: 'How they get it', optional: true });
    var swGrid = luiEl('div', 'lok-sw-grid'); S4.body.appendChild(swGrid);
    var swIds = isP ? [ids.pickup, ids.delivery, ids.ship] : [ids.remote];
    var swLabels = isP ? ['Pickup', 'Delivery', 'Ships'] : ['Available remotely'];
    swIds.forEach(function (id, i) {
      var inp = byId(id); if (!inp) return;
      var row = inp.closest('label') || inp.parentElement;
      var blk = take(blockOf(id));
      row.classList.add('lok-sw-row');
      var lbl = row.querySelector('.w-form-label, span'); if (lbl) lbl.textContent = swLabels[i];
      swGrid.appendChild(row);
      if (blk && blk !== row && !blk.querySelector('input,select,textarea')) blk.style.display = 'none';
    });
    if (!swGrid.children.length) S4.el.style.display = 'none';
    // 5 How shoppers reach you (#251, services only for now). The page script
    // owns the whole body (#lok-service-reach) and reports through three
    // attributes on it: data-on (the section exists server-side), data-sum (the
    // one-line summary) and data-set (the vendor has chosen something). Sits
    // after How they get it (F 2026-11-13). No host = no section, so an older
    // page script, or products, are untouched.
    var S6 = null, reachEl = hosts.reach ? byId(hosts.reach) : null;
    if (reachEl) {
      S6 = section('reach', { num: 5, title: 'How shoppers reach you', optional: true });
      used.push(reachEl); S6.body.appendChild(reachEl);
      S6.el.style.display = 'none';
    }
    // Live
    var S5 = section('live', { title: '' });
    S5.el.querySelector('.lok-fs-h').style.display = 'none';
    var live = byId(ids.active);
    if (live) {
      var lrow = live.closest('label') || live.parentElement;
      take(blockOf(ids.active));
      lrow.classList.add('lok-sw-row');
      var lw = luiEl('div', 'lok-sw-live');
      lw.appendChild(luiEl('div', '', '<div class="lok-sw-live-t">Live on your storefront</div><div class="lok-sw-live-s">Turn off to hide it without deleting.</div>'));
      lw.appendChild(lrow);
      S5.body.appendChild(lw);
    }
    // headings + leftovers: anything still in the grid with no field is a Webflow section title
    blocks.forEach(function (blk) {
      if (used.indexOf(blk) >= 0 || blk.parentElement !== grid) return;
      if (!blk.querySelector('input,select,textarea')) blk.style.display = 'none';
      else S3.body.appendChild(blk); // unknown field block: keep it reachable inside Details
    });
    grid.classList.add('lok-org-grid');
    grid.insertAdjacentElement('afterend', wrap);
    fv.classList.add('lok-org'); if (isP) fv.classList.add('lok-org-product');

    // Price type → segmented control (services: <select>; products: the quote checkbox)
    var seg = null;
    if (ids.priceType && byId(ids.priceType)) {
      var sel = byId(ids.priceType);
      seg = luiEl('div', 'lok-pseg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Price type');
      Array.prototype.forEach.call(sel.options, function (o) {
        var bt = document.createElement('button'); bt.type = 'button'; bt.textContent = String(o.textContent || '').trim().replace(/^Quote.*$/i, 'Ask for a quote'); bt.setAttribute('data-v', o.value);
        bt.addEventListener('click', function () { sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); sel.dispatchEvent(new Event('input', { bubbles: true })); paintSeg(); });
        seg.appendChild(bt);
      });
      sel.insertAdjacentElement('afterend', seg); sel.style.display = 'none';
      var paintSeg = function () { Array.prototype.forEach.call(seg.children, function (bt) { bt.classList.toggle('on', bt.getAttribute('data-v') === sel.value); }); };
      sel.addEventListener('change', paintSeg); paintSeg(); api._paintSeg = paintSeg;
    } else if (ids.quote && byId(ids.quote)) {
      var q = byId(ids.quote), qrow = q.closest('label') || q.parentElement;
      seg = luiEl('div', 'lok-pseg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Price type');
      [['Set a price', false], ['Ask for a quote', true]].forEach(function (p) {
        var bt = document.createElement('button'); bt.type = 'button'; bt.textContent = p[0];
        bt.addEventListener('click', function () { q.checked = p[1]; q.dispatchEvent(new Event('change', { bubbles: true })); paintQ(); });
        seg.appendChild(bt);
      });
      // the price block already moved into section 2, so find it from the input upward
      var pIn = byId(ids.price), priceBlk = (pIn && pIn.closest('.lok-fs-body > *')) || qrow.parentElement;
      var segLbl = luiEl('div', 'lok-pseg-lbl', 'Price type');
      priceBlk.insertBefore(seg, priceBlk.firstChild); priceBlk.insertBefore(segLbl, seg); qrow.style.display = 'none';
      var paintQ = function () { seg.children[0].classList.toggle('on', !q.checked); seg.children[1].classList.toggle('on', !!q.checked); };
      q.addEventListener('change', paintQ); paintQ(); api._paintSeg = paintQ;
    }

    // cover tile decoration (first gallery photo): crosshair + label
    function paintCover() {
      var body = byId((hosts.gallery || '') + '-body'); if (!body) return;
      var first = body.querySelector('img[data-photo-idx="0"]'); var tile = first && first.parentElement;
      // photo rows (2026-12-02): the row already says "Cover" in words; nothing goes ON the picture
      if (tile && tile.classList.contains('lok-pr-th')) tile = null;
      body.querySelectorAll('.lok-cov-tag,.lok-cov-x').forEach(function (n) { if (!tile || n.parentElement !== tile) n.parentElement.removeChild(n); });
      if (!tile) return;
      if (getComputedStyle(tile).position === 'static') tile.style.position = 'relative';
      if (!tile.querySelector('.lok-cov-x')) tile.appendChild(luiEl('span', 'lok-cov-x'));
      if (!tile.querySelector('.lok-cov-tag')) tile.appendChild(luiEl('span', 'lok-cov-tag', 'Cover'));
    }

    // hosts the page scripts create lazily (video, buy link) appear after
    // organize() ran: pull them into Details whenever we repaint
    function settle() {
      [hosts.video, hosts.buy].forEach(function (id) {
        var h = id && byId(id); if (!h || h.parentElement === S3.body) return;
        if (reachEl && reachEl.contains(h)) return; // #251: the reach section holds the Website link field
        used.push(h); S3.body.appendChild(h);
      });
    }
    // a filled section shows a green checkmark instead of its number (F 2026-09-17)
    var LUI_CHECK = '<svg viewBox="0 0 448 512" aria-hidden="true"><path d="M438.6 105.4c12.5 12.5 12.5 32.8 0 45.3l-256 256c-12.5 12.5-32.8 12.5-45.3 0l-128-128c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0L160 338.7 393.4 105.4c12.5-12.5 32.8-12.5 45.3 0z"/></svg>';
    function markDone(S, on) {
      on = !!on; if (S.el.classList.contains('is-done') === on && S._painted) return;
      S._painted = true; S.el.classList.toggle('is-done', on);
      var n = S.el.querySelector('.lok-fs-num'); if (!n) return;
      if (on) { n.innerHTML = LUI_CHECK; n.setAttribute('aria-label', 'Done'); }
      else { n.textContent = String(S.num || ''); n.removeAttribute('aria-label'); }
    }
    api.reset = function (editing) {
      settle();
      var bar = fv.querySelector('.lok-form-bar');
      if (bar) {
        var base = bar.querySelector('.lok-form-msg-base');
        if (!base) { base = luiEl('span', 'lok-form-msg-base'); bar.insertBefore(base, bar.firstChild); }
        base.textContent = editing ? '' : (isP ? 'A photo, a name, a price and a description make it live.' : 'A photo, a name and a price make it live.');
        bar.classList.remove('dirty');
      }
      S1.collapse(false); S2.collapse(false);
      if (S6) S6.collapse(true); // #251: one quiet line until the vendor taps Change
      api._editing = !!editing;
      if (api._paintSeg) api._paintSeg();
      paintCover();
    };
    // s: { photos, photoCap, imgUrl, name, price, hasPrice, spec }
    api.update = function (s) {
      s = s || {}; settle();
      var photosOk = !!s.imgUrl, coreOk = !!(s.name && s.hasPrice);
      markDone(S1, photosOk); markDone(S2, coreOk);
      // Details counts as filled once the description has text; How they get it once any switch is on
      var dEl = byId(ids.desc); markDone(S3, !!(dEl && String(dEl.value || '').trim()));
      markDone(S4, swIds.some(function (id) { var i = byId(id); return !!(i && i.checked); }));
      S1.cnt.textContent = s.photoCap ? (s.photos || 0) + ' of ' + s.photoCap : ((s.photos || 0) + (s.photos === 1 ? ' photo' : ' photos'));
      S1.sum.textContent = (s.photos || 0) + (s.photoCap ? ' of ' + s.photoCap : '') + ' · the first one is your cover';
      S2.sum.textContent = (s.name || 'Untitled') + (s.hasPrice ? ' · ' + s.price : '');
      if (S6) {
        // write only on change: this runs from a MutationObserver on the form
        var show6 = reachEl.getAttribute('data-on') === '1' ? '' : 'none', sum6 = reachEl.getAttribute('data-sum') || '';
        if (S6.el.style.display !== show6) S6.el.style.display = show6;
        if (S6.sum.textContent !== sum6) S6.sum.textContent = sum6;
        markDone(S6, reachEl.getAttribute('data-set') === '1');
      }
      if (api._editing && !api._resetDone) {
        // first paint after opening an existing listing: finished sections fold to a line
        api._resetDone = true;
        if (photosOk) S1.collapse(true);
        if (coreOk) S2.collapse(true);
      }
      paintCover();
    };
    var _reset = api.reset;
    api.reset = function (editing) { api._resetDone = false; _reset(editing); };
    fv.__lokOrg = api;
    return api;
  };

  window.LokaliDashboard = {

    requireAuth: function () {
      var token = window.LokaliAPI && window.LokaliAPI.getToken
        ? window.LokaliAPI.getToken()
        : null;
      if (!token) {
        window.location.href = '/login';
        return false;
      }
      return true;
    },

    getVendor: function () {
      if (!window.LokaliAPI || !window.LokaliAPI.vendors || !window.LokaliAPI.vendors.me) {
        return Promise.reject(new Error('LokaliAPI.vendors.me is not available'));
      }
      return window.LokaliAPI.vendors.me();
    },

    getBilling: function () {
      if (!window.LokaliAPI || !window.LokaliAPI.plans || !window.LokaliAPI.plans.getMyBilling) {
        return Promise.reject(new Error('LokaliAPI.plans.getMyBilling is not available'));
      }
      return window.LokaliAPI.plans.getMyBilling();
    },

    showSuccess: function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.style.display = 'block';
      setTimeout(function () { el.style.display = 'none'; }, 3000);
    },

    showError: function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.style.display = 'block';
    },

    hideMessage: function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.style.display = 'none';
    },

    disableButton: function (id, state) {
      var btn = document.getElementById(id);
      if (!btn) return;
      btn.disabled = !!state;
    },

    setTextValue: function (id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value || '';
    },

    setCheckboxValue: function (id, value) {
      var el = document.getElementById(id);
      if (el) el.checked = !!value;
    },

    setSelectValue: function (id, value) {
      var el = document.getElementById(id);
      if (el && value != null) el.value = String(value);
    },

    setImageSrc: function (id, src) {
      var el = document.getElementById(id);
      if (el && src) el.src = src;
    },

    preventFormSubmit: function (selector) {
      var sel = selector || '.w-form form';
      var nodes = document.querySelectorAll(sel);
      nodes.forEach(function (node) {
        var targets = node.tagName === 'FORM' ? [node] : node.querySelectorAll('form');
        Array.prototype.forEach.call(targets, function (form) {
          form.addEventListener('submit', function (e) {
            e.preventDefault();
          });
        });
      });
    },

    showLoading: function (id) {
      var el = document.getElementById(id);
      if (el) el.style.display = 'block';
    },

    hideLoading: function (id) {
      var el = document.getElementById(id);
      if (el) el.style.display = 'none';
    },

    renderList: function (containerId, items, renderFn) {
      var container = document.getElementById(containerId);
      if (!container) return;
      container.innerHTML = (items && items.length)
        ? items.map(renderFn).join('')
        : '';
    },

    /**
     * Fetches the current user's preferred name (name → first_name → fallback)
     * and sets the text content of every element matching `selector`.
     * selector defaults to '[data-lokali-greeting-name]'.
     * Returns a Promise.
     */
    populateGreetingName: function (selector) {
      var sel = selector || '[data-lokali-greeting-name]';
      var tok = window.LokaliAPI && window.LokaliAPI.getToken && window.LokaliAPI.getToken();
      if (!tok) return Promise.resolve();
      return window.LokaliAPI.auth.me().then(function (res) {
        if (res.error || !res.data) return;
        var user = res.data.user || res.data;
        var name = user.name || user.preferred_name || user.first_name || '';
        if (!name) return;
        var els = document.querySelectorAll(sel);
        Array.prototype.forEach.call(els, function (el) {
          el.textContent = name;
        });
      }).catch(function () {});
    },

    /**
     * Picks a time-aware greeting and fills every [data-lokali-greeting] element
     * with the full string, e.g. "Good morning, Jane!".
     * Falls back gracefully if the user has no saved name.
     * Returns a Promise.
     */
    populateGreeting: function (selector) {
      var sel = selector || '[data-lokali-greeting]';

      var hour = new Date().getHours();
      var pools =
        hour <  12 ? ['Good morning',   'Morning'                      ] :
        hour <  17 ? ['Good afternoon', 'Welcome back',  'Hey there'   ] :
                     ['Good evening',   'Welcome back',  'Hey there'   ];
      var prefix = pools[Math.floor(Math.random() * pools.length)];

      var tok = window.LokaliAPI && window.LokaliAPI.getToken && window.LokaliAPI.getToken();
      if (!tok) {
        var els0 = document.querySelectorAll(sel);
        Array.prototype.forEach.call(els0, function (el) { el.textContent = prefix + '!'; });
        return Promise.resolve();
      }

      return window.LokaliAPI.auth.me().then(function (res) {
        var name = '';
        if (!res.error && res.data) {
          var user = res.data.user || res.data;
          name = user.name || user.preferred_name || user.first_name || '';
        }
        var text = name ? prefix + ', ' + name + '!' : prefix + '!';
        var els = document.querySelectorAll(sel);
        Array.prototype.forEach.call(els, function (el) {
          el.textContent = text;
        });
      }).catch(function () {});
    }

  };

  (function () {
    function isLoggedIn() {
      return window.LokaliAPI && window.LokaliAPI.getToken && window.LokaliAPI.getToken();
    }
    var path = window.location.pathname;
    var dashboardPrefix = '/vendor-dashboard';
    if (!isLoggedIn() && path.indexOf(dashboardPrefix) === 0) {
      // #215: a "link your storefronts" email opened while signed out. Keep its
      // token for this tab only, so lokali-auth.js can bring the person back to
      // Settings after they sign in (the token never goes back into a URL).
      try {
        var lt = new URLSearchParams(window.location.search).get('link');
        if (lt && /^[A-Za-z0-9_-]{20,128}$/.test(lt)) sessionStorage.setItem('LOKALI_SF_LINK', JSON.stringify({ token: lt, t: Date.now() }));
      } catch (e) {}
      window.location.href = '/login';
    }
  })();

})();

// The legacy initVendorDashboardSidebar drawer (keyed off #hamburger-btn /
// #sidebar-close-btn) was deleted 2026-07-22: those ids exist on no published
// page, and the live mobile drawer is lokali-dashboard-mobile-nav.js \u2014 keeping
// both risked two drawer systems binding the same sidebar if Webflow ever
// reintroduced the ids.

// Wire the static "View My Listing" sidebar link to the vendor's public page.
// The Webflow template ships it with a dead href (/dashboard//view-listing → 404);
// repoint it to golokali.com/{slug} (clean URL via the Cloudflare Worker), falling
// back to /vendor?id={id} until the vendor has saved a slug. Runs on every dashboard
// page since the sidebar (and this script) is sitewide on /vendor-dashboard.
(function wireViewListingLink() {
  'use strict';

  var ORIGIN = 'https://www.golokali.com';

  function findLink() {
    var byHref = document.querySelector('a[href*="view-listing"]');
    if (byHref) return byHref;
    var links = document.querySelectorAll('a');
    for (var i = 0; i < links.length; i++) {
      if (/^\s*view\s*my\s*listing\s*$/i.test(links[i].textContent || '')) return links[i];
    }
    return null;
  }

  function publicListingUrl(v) {
    return v && v.slug ? (ORIGIN + '/' + v.slug) : (ORIGIN + '/vendor?id=' + (v && v.id));
  }

  var attempts = 0;

  function retry() {
    // The template href is a dead 404 until this rewrite lands, so don't give
    // up on one failed fetch (usually a transient rate limit).
    if (attempts < 3) setTimeout(run, 3000 * attempts);
  }

  function run() {
    var link = findLink();
    if (!link) return;
    if (!(window.LokaliAPI && window.LokaliAPI.vendors && window.LokaliAPI.vendors.me)) {
      setTimeout(run, 300);
      return;
    }
    attempts++;
    window.LokaliAPI.vendors.me().then(function (res) {
      if (!res || res.error || !res.data) return retry();
      var v = res.data.vendor || res.data;
      if (!v || (!v.slug && v.id == null)) return retry();
      link.setAttribute('href', publicListingUrl(v));
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener');
    }).catch(retry);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();

// Wire the sidebar "Logout" button site-wide on the dashboard. The Webflow
// template ships #button-logout with a dead href (/dashboard/logout → 404), and
// the real click handler is inline ONLY on the dashboard home page — so on every
// OTHER dashboard page (settings/profile/services/products/analytics/leads) the
// button fell through to that 404. This script loads on all /vendor-dashboard
// pages, so bind here: prefer LokaliAuth.signOut() (full sign-out; LokaliClerk is
// its compat alias), with a token-clear + /login fallback if the auth controller
// isn't present. Idempotent (dataset flag);
// on the home page the inline handler also runs — benign, its sync redirect wins.
(function wireLogoutButton() {
  'use strict';

  function doSignOut(e) {
    if (e) e.preventDefault();
    if (window.LokaliAuth && typeof window.LokaliAuth.signOut === 'function') {
      window.LokaliAuth.signOut();
      return;
    }
    if (window.LokaliClerk && typeof window.LokaliClerk.signOut === 'function') {
      window.LokaliClerk.signOut();
      return;
    }
    try {
      if (window.LokaliAPI && window.LokaliAPI.clearToken) window.LokaliAPI.clearToken();
    } catch (err) {}
    window.location.href = '/login';
  }

  function run() {
    var btn = document.getElementById('button-logout');
    if (!btn || btn.dataset.lokaliLogoutBound) return;
    btn.dataset.lokaliLogoutBound = '1';
    btn.addEventListener('click', doSignOut);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();


// ── LokaliUndo: one "Removed. Undo" message for every dashboard page ──────────
// Save-and-undo plan step 1 (F 2026-11-23 'Yes, start step 1'). A remove happens
// on screen at once; the real change (onCommit) runs after 8 seconds unless the
// vendor taps Undo (onUndo). Only one message at a time: a new one commits the
// one before. Leaving the page commits whatever is waiting (best effort; if the
// browser drops it, the item simply stays, which is the safe way round).
(function () {
  'use strict';
  if (window.LokaliUndo) return;
  var cur = null, timer = null, bar = null;
  function css() {
    if (document.getElementById('lok-undo-css')) return;
    var s = document.createElement('style'); s.id = 'lok-undo-css';
    s.textContent =
      '#lok-undo{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147483000;' +
      'display:flex;align-items:center;gap:16px;width:max-content;max-width:calc(100vw - 32px);box-sizing:border-box;background:#6002EE;color:#fff;' +
      'border-radius:14px;padding:12px 14px 12px 18px;box-shadow:0 10px 30px rgba(42,37,64,.22);font:500 14.5px/1.4 "Plus Jakarta Sans",-apple-system,sans-serif;}' +
      '#lok-undo[hidden]{display:none;}' +
      '#lok-undo span{min-width:0;}' +
      '#lok-undo button{flex:none;font:700 14.5px/1 "Plus Jakarta Sans",-apple-system,sans-serif;color:#fff;background:rgba(255,255,255,.16);border:0;border-radius:10px;padding:10px 14px;min-height:40px;cursor:pointer;text-decoration:underline;text-underline-offset:2px;}' +
      '#lok-undo button:focus-visible{outline:3px solid #E2D6FD;outline-offset:2px;}';
    (document.head || document.documentElement).appendChild(s);
  }
  function ensureBar() {
    if (bar && document.body.contains(bar)) return bar;
    css();
    bar = document.createElement('div'); bar.id = 'lok-undo'; bar.hidden = true;
    bar.setAttribute('role', 'status'); bar.setAttribute('aria-live', 'polite');
    bar.innerHTML = '<span></span><button type="button">Undo</button>';
    bar.querySelector('button').addEventListener('click', function () { undo(); });
    document.body.appendChild(bar);
    return bar;
  }
  function hide() { if (bar) bar.hidden = true; }
  function commit() {
    var c = cur; cur = null; clearTimeout(timer); hide();
    if (c && typeof c.onCommit === 'function') { try { c.onCommit(); } catch (e) {} }
  }
  function undo() {
    var c = cur; cur = null; clearTimeout(timer); hide();
    if (c && typeof c.onUndo === 'function') { try { c.onUndo(); } catch (e) {} }
  }
  function show(o) {
    if (cur) commit();
    cur = o || {};
    var b = ensureBar();
    b.querySelector('span').textContent = cur.text || 'Removed.';
    // Never cover a Save bar or Post button pinned to the bottom of the screen.
    var lift = 0;
    try {
      document.querySelectorAll('.lok-form-bar,#lok-savebar,.lkf-foot').forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.height && r.bottom > window.innerHeight - 140 && r.top < window.innerHeight) lift = Math.max(lift, window.innerHeight - r.top);
      });
    } catch (e) {}
    b.style.bottom = lift ? 'calc(' + Math.round(lift + 12) + 'px + env(safe-area-inset-bottom,0px))' : '';
    b.hidden = false;
    timer = setTimeout(commit, cur.ms || 8000);
  }
  window.addEventListener('pagehide', function () { if (cur) commit(); });
  window.LokaliUndo = { show: show, commitNow: commit };
})();

// GALLERY LOOK NOTICE (F 2026-11-21; patch_gallery_page_setup.sql). Owners
// rarely open Settings: they live on Profile and on Products / Services. So a
// Featured storefront still on the Classic look gets one short notice on
// Profile and Services pointing at the Gallery panel on Products. Gone for
// good once they tap either button or close it (this browser), and never shown
// once they are on Gallery. Before the patch the look read errors: no notice.
(function () {
  'use strict';
  var path = String(window.location.pathname || '');
  // Done-check 2026-11-23 (UX): Profile only. Services dropped; the Gallery is
  // already on Products and in Settings, four places was too many.
  if (!/^\/vendor-dashboard\/profile\/?$/.test(path)) return;
  var KEY = 'lok_gallery_notice_off';
  function off() { try { return !!window.localStorage.getItem(KEY); } catch (e) { return false; } }
  function setOff() { try { window.localStorage.setItem(KEY, '1'); } catch (e) {} }
  if (off()) return;
  var F = "'Plus Jakarta Sans',system-ui,sans-serif";
  var tries = 0;

  function anchor() {
    if (/profile/.test(path)) return document.querySelector('.div-block-45');
    var add = document.getElementById('services-add-btn');
    return add ? add.parentNode : null;
  }

  function show(v) {
    var a = anchor();
    if (!a || !a.parentNode || document.getElementById('lok-gallery-notice')) return;
    var box = document.createElement('div');
    box.id = 'lok-gallery-notice';
    box.setAttribute('role', 'note');
    box.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin:12px 0 18px;padding:12px 14px;border:1px solid #E9DDFF;border-radius:14px;background:linear-gradient(90deg,#F3EBFF,#FBF8FF);font-family:' + F + ';box-sizing:border-box;width:100%;';
    // A tiny picture of the Gallery look (cover band + wall of work), the same drawing as
    // the Gallery choice on the Products page. It was a plain violet square (F 2026-11-24: "fix that blue square").
    var thumb = document.createElement('div');
    thumb.setAttribute('aria-hidden', 'true');
    thumb.style.cssText = 'flex:none;width:56px;height:42px;border-radius:8px;background:#fff;border:1px solid #E5D4FD;padding:4px;box-sizing:border-box;display:grid;grid-template-columns:repeat(4,1fr);grid-template-rows:10px 1fr 1fr;gap:2px;';
    var band = document.createElement('span');
    band.style.cssText = 'grid-column:1/-1;border-radius:2px;background:linear-gradient(90deg,#8D5CF0,#6002EE);';
    thumb.appendChild(band);
    for (var ti = 0; ti < 8; ti++) {
      var cell = document.createElement('span');
      cell.style.cssText = 'border-radius:2px;background:' + (ti % 3 === 1 ? '#D9C7F5' : '#EEE4FD') + ';';
      thumb.appendChild(cell);
    }
    var txt = document.createElement('div');
    txt.style.cssText = 'flex:1;min-width:190px;font-size:13.5px;line-height:1.45;color:#4A4761;';
    var b = document.createElement('b');
    b.style.cssText = 'display:block;font-size:14.5px;color:#1A1829;';
    b.textContent = 'Your plan includes the Gallery look';
    txt.appendChild(b);
    txt.appendChild(document.createTextNode('A cover photo and a wall of your work. See your own page that way first, then choose.'));
    var go = document.createElement('a');
    go.href = '/vendor-dashboard/products#gallery';
    go.textContent = 'Set it up';
    go.style.cssText = 'flex:none;font-size:13.5px;font-weight:600;line-height:1.2;padding:10px 16px;border-radius:999px;background:#6002EE;color:#fff;text-decoration:none;';
    go.addEventListener('click', setOff);
    var pv = null;
    if (v.slug) {
      pv = document.createElement('a');
      pv.href = '/' + encodeURIComponent(v.slug) + '?look=portfolio';
      pv.target = '_blank'; pv.rel = 'noopener';
      pv.textContent = 'Preview my page';
      pv.style.cssText = 'flex:none;font-size:13.5px;font-weight:600;line-height:1.2;padding:9px 15px;border-radius:999px;border:1.5px solid #6002EE;background:#fff;color:#6002EE;text-decoration:none;';
    }
    var x = document.createElement('button');
    x.type = 'button'; x.setAttribute('aria-label', 'Close this notice'); x.textContent = '×';
    x.style.cssText = 'flex:none;background:none;border:0;font-size:20px;line-height:1;color:#6B6880;cursor:pointer;padding:4px 6px;font-family:' + F + ';';
    x.addEventListener('click', function () { setOff(); box.parentNode && box.parentNode.removeChild(box); });
    box.appendChild(thumb); box.appendChild(txt); box.appendChild(go); if (pv) box.appendChild(pv); box.appendChild(x);
    a.parentNode.insertBefore(box, a.nextSibling);
  }

  function run() {
    var api = window.LokaliAPI;
    if (!(api && api.vendors && api.vendors.me) || !window.LokaliSupabaseReady) {
      if (++tries < 40) setTimeout(run, 300);
      return;
    }
    api.vendors.me().then(function (res) {
      var v = res && !res.error && res.data ? (res.data.vendor || res.data) : null;
      if (!v || v.id == null) return null;
      return Promise.resolve(window.LokaliSupabaseReady).then(function (c) {
        return c.from('vendors').select('id,slug,plan_rank,storefront_look').eq('id', v.id).maybeSingle();
      });
    }).then(function (r) {
      var d = r && !r.error ? r.data : null;
      // Retired 2026-11-25: every storefront uses the one look, nothing to choose.
      if (false && d) show(d);
    }).catch(function () {});
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
