/**
 * Lokali — public Vendor Listing page hydration + interactivity.
 *
 * Load AFTER scripts/lokali-api-client.js (needs window.LokaliAPI).
 * Drives the page built in Webflow with vl-* classes / ids and data-vl-* hooks.
 *
 * Responsibilities:
 *   1. Tab switching (data-vl-tab -> data-vl-panel) + Save-vendor toggle.
 *   2. Resolve the vendor id from the URL (?id= / ?v= / /vendor(s)/{id} / [data-lokali-vendor-id]).
 *   3. Fetch vendor + services + products (+ categories/locations for labels) from the API.
 *   4. Populate hero, badges, area pills, contact channels, Instagram, avatar, About, card grids.
 *
 * Routing note: legacy — the original API exposed only `vendor/id/{id}`, so
 * this resolves a numeric id (pretty slug URLs are handled by the Cloudflare
 * Worker before this script runs).
 */
(function () {
  'use strict';

  // Icons: Font Awesome Free 6.7.2 (fontawesome.com), CC BY 4.0. Inline SVGs replace the
  // emoji that used to sit here (F rule 2026-09-02: no emoji in UI, Font Awesome only).
  var LK_FA = {
    up: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor" aria-hidden="true" focusable="false" style="width:1em;height:1em;vertical-align:-.125em;flex-shrink:0;"><path d="M313.4 32.9c26 5.2 42.9 30.5 37.7 56.5l-2.3 11.4c-5.3 26.7-15.1 52.1-28.8 75.2l144 0c26.5 0 48 21.5 48 48c0 18.5-10.5 34.6-25.9 42.6C497 275.4 504 288.9 504 304c0 23.4-16.8 42.9-38.9 47.1c4.4 7.3 6.9 15.8 6.9 24.9c0 21.3-13.9 39.4-33.1 45.6c.7 3.3 1.1 6.8 1.1 10.4c0 26.5-21.5 48-48 48l-97.5 0c-19 0-37.5-5.6-53.3-16.1l-38.5-25.7C176 420.4 160 390.4 160 358.3l0-38.3 0-48 0-24.9c0-29.2 13.3-56.7 36-75l7.4-5.9c26.5-21.2 44.6-51 51.2-84.2l2.3-11.4c5.2-26 30.5-42.9 56.5-37.7zM32 192l64 0c17.7 0 32 14.3 32 32l0 224c0 17.7-14.3 32-32 32l-64 0c-17.7 0-32-14.3-32-32L0 224c0-17.7 14.3-32 32-32z"/></svg>',
    down: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor" aria-hidden="true" focusable="false" style="width:1em;height:1em;vertical-align:-.125em;flex-shrink:0;"><path d="M313.4 479.1c26-5.2 42.9-30.5 37.7-56.5l-2.3-11.4c-5.3-26.7-15.1-52.1-28.8-75.2l144 0c26.5 0 48-21.5 48-48c0-18.5-10.5-34.6-25.9-42.6C497 236.6 504 223.1 504 208c0-23.4-16.8-42.9-38.9-47.1c4.4-7.3 6.9-15.8 6.9-24.9c0-21.3-13.9-39.4-33.1-45.6c.7-3.3 1.1-6.8 1.1-10.4c0-26.5-21.5-48-48-48l-97.5 0c-19 0-37.5 5.6-53.3 16.1L202.7 73.8C176 91.6 160 121.6 160 153.7l0 38.3 0 48 0 24.9c0 29.2 13.3 56.7 36 75l7.4 5.9c26.5 21.2 44.6 51 51.2 84.2l2.3 11.4c5.2 26 30.5 42.9 56.5 37.7zM32 384l64 0c17.7 0 32-14.3 32-32l0-224c0-17.7-14.3-32-32-32L32 96C14.3 96 0 110.3 0 128L0 352c0 17.7 14.3 32 32 32z"/></svg>',
    store: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 512" fill="currentColor" aria-hidden="true" focusable="false" style="width:40px;height:40px;vertical-align:-.125em;flex-shrink:0;"><path d="M38.8 5.1C28.4-3.1 13.3-1.2 5.1 9.2S-1.2 34.7 9.2 42.9l592 464c10.4 8.2 25.5 6.3 33.7-4.1s6.3-25.5-4.1-33.7l-86.8-68 0-17.1 0-131.4c-4 1-8 1.8-12.3 2.3c0 0 0 0-.1 0c-5.3 .7-10.7 1.1-16.2 1.1c-12.4 0-24.3-1.9-35.4-5.3l0 100.3L301.2 210.7c7-4.4 13.3-9.7 18.8-15.7c15.9 17.6 39.1 29 65.2 29c26.2 0 49.3-11.4 65.2-29c16 17.6 39.1 29 65.2 29c4.1 0 8.1-.3 12.1-.8c55.5-7.4 81.8-72.5 52.1-119.4L522.3 13.1C517.2 5 508.1 0 498.4 0L141.6 0c-9.7 0-18.8 5-23.9 13.1l-22.7 36L38.8 5.1zm73.4 218.1c4 .5 8.1 .8 12.1 .8c11 0 21.4-2 31-5.6L48.9 134.5c-6.1 40.6 19.5 82.8 63.3 88.7zM160 384l0-133.4c-11.2 3.5-23.2 5.4-35.6 5.4c-5.5 0-11-.4-16.3-1.1l-.1 0c-4.1-.6-8.1-1.3-12-2.3L96 384l0 64c0 35.3 28.7 64 64 64l320 0c12.9 0 24.8-3.8 34.9-10.3L365.5 384 160 384z"/></svg>',
    hourglass: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 512" fill="currentColor" aria-hidden="true" focusable="false" style="width:40px;height:40px;vertical-align:-.125em;flex-shrink:0;color:#B5793B;"><path d="M32 0C14.3 0 0 14.3 0 32S14.3 64 32 64l0 11c0 42.4 16.9 83.1 46.9 113.1L146.7 256 78.9 323.9C48.9 353.9 32 394.6 32 437l0 11c-17.7 0-32 14.3-32 32s14.3 32 32 32l32 0 256 0 32 0c17.7 0 32-14.3 32-32s-14.3-32-32-32l0-11c0-42.4-16.9-83.1-46.9-113.1L237.3 256l67.9-67.9c30-30 46.9-70.7 46.9-113.1l0-11c17.7 0 32-14.3 32-32s-14.3-32-32-32L320 0 64 0 32 0zM96 75l0-11 192 0 0 11c0 19-5.6 37.4-16 53L112 128c-10.3-15.6-16-34-16-53zm16 309c3.5-5.3 7.6-10.3 12.1-14.9L192 301.3l67.9 67.9c4.6 4.6 8.6 9.6 12.1 14.9L112 384z"/></svg>',
    search: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor" aria-hidden="true" focusable="false" style="width:40px;height:40px;vertical-align:-.125em;flex-shrink:0;"><path d="M416 208c0 45.9-14.9 88.3-40 122.7L502.6 457.4c12.5 12.5 12.5 32.8 0 45.3s-32.8 12.5-45.3 0L330.7 376c-34.4 25.2-76.8 40-122.7 40C93.1 416 0 322.9 0 208S93.1 0 208 0S416 93.1 416 208zM208 352a144 144 0 1 0 0-288 144 144 0 1 0 0 288z"/></svg>',
    // 2026-10-02: LinkedIn brand mark (FA "linkedin"), sized like the 13px masked globe/IG icons beside it.
    linkedin: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" fill="currentColor" aria-hidden="true" focusable="false" style="width:13px;height:13px;flex-shrink:0;"><path d="M416 32H31.9C14.3 32 0 46.5 0 64.3v383.4C0 465.5 14.3 480 31.9 480H416c17.6 0 32-14.5 32-32.3V64.3c0-17.8-14.4-32.3-32-32.3zM135.4 416H69V202.2h66.5V416zm-33.2-243c-21.3 0-38.5-17.3-38.5-38.5S80.9 96 102.2 96c21.2 0 38.5 17.3 38.5 38.5 0 21.3-17.2 38.5-38.5 38.5zm282.1 243h-66.4V312c0-24.8-.5-56.7-34.5-56.7-34.6 0-39.9 27-39.9 54.9V416h-66.4V202.2h63.7v29.2h.9c8.9-16.8 30.6-34.5 62.9-34.5 67.2 0 79.7 44.3 79.7 101.9V416z"/></svg>'
  };

  var currentVendorId = null; // set during hydrate(); used to build detail-page links
  // Book now on service cards (F 2026-09-23, The Fairytale Spa): when the storefront
  // has a booking link (#157, Pro/Featured), every service card's pill reads 'Book
  // now' and opens that link in a new tab; the rest of the card still opens the
  // item page. Probed once per storefront; cards built before the answer arrives
  // are relabeled by applyBookNow().
  var _bookUrl = null;
  function probeBookingLink(vid) {
    try {
      var av = window.LokaliSupabaseAPI && window.LokaliSupabaseAPI.availability;
      if (!av || typeof av.bookingLink !== 'function') return;
      av.bookingLink(vid).then(function (res) {
        var raw = res && !res.error ? res.data : null;
        if (!raw) return;
        var u; try { u = new URL(String(raw).trim()); } catch (e) { return; }
        if (u.protocol !== 'https:') return;
        _bookUrl = u.href;
        applyBookNow();
      }).catch(function () {});
    } catch (e) {}
  }
  // 2026-11-12 (The MoCo List): a service with its OWN link sends Book now
  // there (data-own-link on the pill), not to the storefront-wide link.
  function wireBookNow(pill) {
    if (!pill || !_bookUrl || pill.getAttribute('data-book') === '1' || pill.getAttribute('data-no-book') === '1') return;
    pill.setAttribute('data-book', '1');
    pill.textContent = 'Book now';
    pill.setAttribute('role', 'link');
    pill.setAttribute('aria-label', 'Book now (opens in a new tab)');
    pill.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (window.LokaliAPI && window.LokaliAPI.leads && currentVendorId != null) {
        window.LokaliAPI.leads.trackEvent(currentVendorId, 'booking_link', 'listing');
      }
      var own = pill.getAttribute('data-own-link');
      window.open(own || _bookUrl, '_blank', 'noopener');
    });
  }
  function applyBookNow() {
    if (!_bookUrl) return;
    var pills = document.querySelectorAll('a.vl-card[href*="/services/"] .vl-card-cta');
    for (var i = 0; i < pills.length; i++) wireBookNow(pills[i]);
  }
  var currentVendorSlug = null; // set during hydrate(); used to build clean item/about URLs
  var openAboutOnLoad = false; // true when the URL is /{slug}/about — open the About tab once loaded

  // #76 one-page remodel (Airbnb-style single scroll) — DEFAULT ON since
  // v1.4.166 (flipped by Francesca 2026-07-18 after live review). ?onepage=0
  // (or window.LOKALI_VL_ONEPAGE=false) forces the legacy tab layout for
  // debugging/rollback. In this mode the tab handlers below become
  // scroll-to-section, panels all render stacked, and the contact column
  // becomes a sticky card (see onepageLayout()).
  var ONEPAGE = !/[?&]onepage=0/.test(window.location.search) && window.LOKALI_VL_ONEPAGE !== false;

  // Website/Instagram link-row layout now lives in PILL_CSS (.vl-link-chip);
  // the chips flex so a lone survivor (vendor has only one of the two) goes
  // full width instead of sitting in half a grid cell.

  // ---- tiny DOM helpers -------------------------------------------------
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  // Empty value CLEARS the node — keeping the old text left the Webflow
  // template's placeholder copy reading as real data on sparse/failed fields.
  function setText(id, val) { var el = document.getElementById(id); if (el) el.textContent = (val == null) ? '' : String(val); }
  function show(el, on) { if (el) el.style.display = on ? '' : 'none'; }
  function digits(s) { return String(s || '').replace(/[^0-9]/g, ''); }
  // Digits-with-country-code for tel:/sms:/wa.me links. Stored values vary:
  // '+14155550123' (E.164 — the dashboard phone widget's format), bare
  // '4155550123', '14155550123', AND legacy '+4155550123' — the pre-#103
  // widget stored '+' + the raw 10 national digits, so a bare 10-digit result
  // is ALWAYS a NANP number regardless of the '+' (real foreign E.164 never
  // digits-out to exactly 10 here). Heal 10-digit first, THEN trust '+'.
  // SEC-067: the only gate on vendors.contact_email is a client-side regex on
  // the profile form, which a direct PostgREST write skips entirely. Treat the
  // column as untrusted wherever it becomes a URL.
  function looksLikeEmail(s) {
    var v = String(s == null ? '' : s).trim();
    return v.length > 0 && v.length <= 254 && /^[^\s@<>"',;:?&#%]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(v);
  }
  function normPhone(raw) {
    var s = String(raw || '').trim();
    var d = digits(s);
    if (!d) return '';
    if (d.length === 10) return '1' + d;
    if (s.charAt(0) === '+') return d;
    return d;
  }
  function ce(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function initials(name) {
    var p = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!p.length) return '?';
    if (p.length === 1) return p[0].slice(0, 2).toUpperCase();
    return (p[0].charAt(0) + p[1].charAt(0)).toUpperCase();
  }
  // profile_photo: live rows store full URLs; legacy /vault/... paths resolve to no image.
  function photoUrl(p) {
    if (!p || typeof p !== 'string') return '';
    p = p.trim();
    // Block javascript:/data: schemes, protocol-relative //host, and chars that
    // could break out of an attribute/CSS url(). Allow http(s) + relative paths.
    if (!p || /[\s"'<>`\\]/.test(p) || /^(?:javascript|data|vbscript):/i.test(p)) return '';
    if (/^https?:\/\//.test(p)) return p; // full URL (Supabase Storage / Webflow CDN) — the only live shape
    if (p.indexOf('//') === 0) return '';
    // A non-absolute value is a legacy Xano-era /vault path. Xano is retired
    // (XANO-DECOMM 2026-07-24) so it can no longer resolve — return no image
    // rather than a broken-host URL. Live rows store full URLs (handled above).
    return '';
  }
  // CLEAN-P23: card/avatar/tile-size variants through the Storage render
  // endpoint (helper in lokali-supabase-client.js as window.LokaliImg; absent =
  // the full object, as before). Call it BEFORE registering an error handler on
  // the same <img>: a render miss falls back to the stored object silently.
  // Focal point (patch_focus_all_photos.sql, F 2026-11-21): percent pair ->
  // CSS object-position, '' when unset (keep centering). Numbers only, so a
  // stored value can never inject anything into the style.
  function focusPos(x, y) {
    if (x == null || y == null || x === '' || y === '') return '';
    x = Math.max(0, Math.min(100, Math.round(Number(x)))); y = Math.max(0, Math.min(100, Math.round(Number(y))));
    return (isFinite(x) && isFinite(y)) ? x + '% ' + y + '%' : '';
  }
  function imgSet(img, url, w) {
    var I = window.LokaliImg;
    if (I && typeof I.set === 'function') I.set(img, url, w); else img.src = url;
  }

  // ---- category pill styling (mirrors The Market vendor card) -----------
  // bg/text = pill colors; url = the same masked category icon used on the card.
  // Keyed by category id (matches lokali-browse.js CAT_BY_ID).
  var ASSET = 'https://www.golokali.com/_wf/cdn.prod.website-files.com/6989095758ae17edfc424d30/';
  var CAT_BY_ID = {
    1: { bg: '#FFF8E6', text: '#8A5A00', url: ASSET + '6a186b061a80eb9ba75f0d0a_scissors-solid.png' }, // Handmade & Custom
    2: { bg: '#F6EEF5', text: '#7A3B6D', url: ASSET + '6a18f6d4b01673d30ca9bcb8_briefcase.svg' },       // Business
    3: { bg: '#FEF3F2', text: '#C0392B', url: ASSET + '6a18f2524e31974a75003735_hair%20dryer.svg' },    // Beauty
    4: { bg: '#E6F1FB', text: '#1A5C9A', url: ASSET + '6a18f6d4f1bbd4795f5345bc_backpack.svg' },        // Children
    5: { bg: '#F3EBFF', text: '#6002EE', url: ASSET + '6a18f6d414c76bb968f180db_balloon.svg' },         // Events
    6: { bg: '#FFF3EA', text: '#FF6B00', url: ASSET + '6a186b067365d964abee8918_utensils-solid.png' },  // Food
    7: { bg: '#EAFAF2', text: '#1D6A45', url: ASSET + '6a186b06cfcb6c4d6d1e1cf7_heart-regular.png' },    // Wellness
    8: { bg: '#E7F4F2', text: '#1F6E66', url: ASSET + '6a186b06a37dcea6514f15f9_house-regular.png' },    // Home
    9: { bg: '#EEF3F8', text: '#2C5470', url: ASSET + '6a89a66cb52c25150db94d06_user-tie-solid.svg' }, // Professional Services (#152, FA user-tie)
    10: { bg: '#FBEFF3', text: '#8C2F52', url: ASSET + '6abd9355de203b3b78d6083e_shirt-solid.svg' } // Clothing & Accessories (#196, FA shirt)
  };

  // Self-contained masked icon: recolors any silhouette PNG/SVG to `color`.
  function maskIcon(url, color, size) {
    var s = ce('span');
    s.style.display = 'inline-block';
    s.style.flexShrink = '0';
    s.style.width = size + 'px';
    s.style.height = size + 'px';
    s.style.backgroundColor = color;
    var m = 'url("' + url + '") center / contain no-repeat';
    s.style.webkitMask = m;
    s.style.mask = m;
    return s;
  }

  // Injected once: turns #vl-category into a card-style pill, aligns the hero
  // badges with the vendor-card palette on The Market, restyles the
  // website/Instagram links as contact-family chips, and gives #vl-save the
  // market heart language. Appended after the Webflow stylesheet, so these
  // single-class rules win the cascade at equal specificity.
  var PILL_CSS = [
    "#vl-category.vl-cat-pill{display:inline-flex;align-items:center;gap:5px;border-radius:100px;padding:3px 10px;font-size:11px;font-weight:500;line-height:1.2;}",
    // Badges — market-card hues at the pale tint level of the Call/WhatsApp
    // buttons (#F0F4FF / #EDFAF3); both sit together on one row under the name.
    ".vl-badge-row{display:flex;flex-wrap:wrap;gap:6px;margin:2px 0 8px;}",
    ".vl-badge-row .vl-badge{margin:0;}",
    ".vl-badge.vl-badge-founding{background:#FDF6DF;color:#9A6B00;border:.5px solid #EFDFA8;}",
    ".vl-badge.vl-badge-verified{background:#EEF3FF;color:#1730C9;border:.5px solid #C9D6F8;}",
    ".vl-badge.vl-badge-nonprofit{background:#E0F5EB;color:#17634A;border:.5px solid #B9E3CF;display:inline-flex;align-items:center;gap:5px;}", // #263 brand soft green
    ".vl-badge.vl-badge-featured{background:#FAE4FC;color:#D602EE;border:.5px solid rgba(214,2,238,.3);}",
    ".vl-avatar.vl-avatar-initials{display:flex;align-items:center;justify-content:center;}",
    ".vl-avatar-txt{color:#6002EE;font-weight:600;font-size:30px;letter-spacing:.5px;font-family:'Plus Jakarta Sans',sans-serif;line-height:1;}",
    // Contact buttons: subtle lift on hover + visible keyboard focus.
    ".vl-ch{transition:transform .12s,box-shadow .12s;}",
    ".vl-ch:hover{transform:translateY(-1px);box-shadow:0 3px 10px rgba(26,24,41,.08);}",
    ".vl-ch:focus-visible,.vl-meta-link:focus-visible,.vl-save:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}",
    // Website/Instagram: profile links under the vendor's meta (Instagram-bio
    // style — icon + domain/@handle in brand violet), NOT in the contact
    // column, so they clearly read as links rather than outreach buttons.
    ".vl-links-row{display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:12px;}",
    ".vl-meta-link{display:inline-flex;align-items:center;gap:5px;color:#6002EE;font-size:12.5px;font-weight:600;text-decoration:none;min-width:0;}",
    // Optical centering: lowercase-heavy labels (domains, @handles) carry their
    // visual weight below the geometric midline, so a mathematically centered
    // icon reads high — nudge it down half a pixel.
    ".vl-meta-link>span:not(.vl-link-label){transform:translateY(.5px);}",
    ".vl-meta-link:hover .vl-link-label{text-decoration:underline;}",
    ".vl-meta-link .vl-link-label{max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}",
    // Share + Save: one row of half-width buttons under the contact stack —
    // same action family (about the vendor, not contacting them). The share
    // button is injected into #lokali-share-detail by lokali-share.js.
    // Grid (not flex): equal 1fr columns regardless of label widths.
    ".vl-actions-row{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;}",
    ".vl-actions-row #lokali-share-detail{display:flex;min-width:0;}",
    ".vl-actions-row #lokali-share-detail .lk-share{flex:1;justify-content:center;padding:8px 10px;}",
    ".vl-actions-row #vl-save{min-width:0;padding:8px 10px;}",
    // Save button — mirrors the market heart (lokali-favorites.js): white base,
    // outline heart; saved = violet tint + filled #6002EE heart.
    ".vl-save{background-color:#fff;border:.5px solid #EEEDF6;color:#1A1829;font-size:13px;font-weight:600;padding:8px 14px;grid-column-gap:7px;grid-row-gap:7px;transition:background .12s,border-color .12s,transform .12s;}",
    ".vl-save:hover{border-color:#D4AAFD;}",
    ".vl-save svg{width:15px;height:15px;display:block;}",
    ".vl-save .vl-heart{fill:none;stroke:#6B6880;stroke-width:1.8;transition:fill .12s,stroke .12s;}",
    ".vl-save.vl-save-on{background-color:#F3EBFF;border-color:#D4AAFD;color:#6002EE;}",
    ".vl-save.vl-save-on .vl-heart{fill:#6002EE;stroke:#6002EE;}",
    // 2026-10-11 Follow: one line under the Share/Follow row says what following gets you.
    ".vl-follow-hint{margin:8px 0 0;font-size:12.5px;line-height:1.45;color:#6E6A85;}",
    // #245 Follow by email (2026-11-10): signed-out visitors, no account. One quiet line that
    // opens into a field; the server sends a confirm email before anything else is sent.
    // QR-scan nudge (utm_source=qr): someone who just met the maker at a booth.
    ".vl-qr-nudge{display:flex;align-items:center;gap:12px;background:#EEE6FF;border:1px solid #D4BFF9;border-radius:14px;padding:12px 12px 12px 14px;margin:0 0 16px;font-family:'Plus Jakarta Sans',sans-serif;}",
    ".vl-qr-nudge .vl-qr-ic{width:38px;height:38px;border-radius:10px;background:#fff;color:#6002EE;display:flex;align-items:center;justify-content:center;flex:0 0 auto;}",
    ".vl-qr-nudge .vl-qr-ic svg{width:19px;height:19px;}",
    ".vl-qr-nudge p{margin:0;flex:1 1 200px;min-width:0;font-size:14px;line-height:1.45;color:#1A1829;}",
    ".vl-qr-nudge p b{font-weight:700;}",
    ".vl-qr-nudge .vl-qr-go{background:#6002EE;color:#fff;border:none;border-radius:100px;font:700 13.5px/1 'Plus Jakarta Sans',sans-serif;padding:0 16px;min-height:40px;cursor:pointer;white-space:nowrap;}",
    ".vl-qr-nudge .vl-qr-x{width:36px;height:36px;border:none;background:none;color:#4A4761;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;flex:0 0 auto;}",
    ".vl-qr-nudge .vl-qr-x svg{width:14px;height:14px;}",
    "@media (max-width:640px){.vl-qr-nudge{flex-wrap:wrap;}.vl-qr-nudge .vl-qr-go{flex:1 1 100%;order:3;}}",
    // Desktop: the action column must have a DEFINITE width — it was
    // content-sized, which makes the Share/Save row's width:100% circular and
    // the browser then sizes the two buttons by content instead of 50/50.
    "@media (min-width:768px){",
    ".vl-hero-right{width:184px;align-items:stretch;}",
    "}",
    // Mobile: Webflow already stacks the hero; tighten the tall button pile
    // into a 2×2 contact grid, save full width, ≥44px tap targets.
    "@media (max-width:767px){",
    ".vl-channels{display:grid !important;grid-template-columns:1fr 1fr;gap:8px;min-width:0;width:100%;}",
    ".vl-ch,.vl-save,.vl-actions-row .lk-share{min-height:44px;}",
    ".vl-ch,.vl-save,.vl-actions-row .lk-share{font-size:14px;}",
    ".vl-meta-link{font-size:13.5px;min-height:32px;}",
    ".vl-hero-right{width:100%;align-items:stretch;}",
    "}"
  ].join('');
  function injectStyles() {
    if (document.getElementById('vl-pill-styles')) return;
    var s = document.createElement('style'); s.id = 'vl-pill-styles'; s.textContent = PILL_CSS;
    document.head.appendChild(s);
  }

  // ---- hero chrome (badges / link chips / save button markup) ------------
  // The hero is static Webflow DOM, so these swaps run once at init, before
  // any data arrives; initContact() later only sets hrefs / hides the anchors.
  var ICON_CROWN = ASSET + '69f4dbb3533f0ee2046ab0fb_crown-solid.png';      // = market card founding badge
  var ICON_GLOBE = ASSET + '6b04bee2f317626e33df6f98_globe-solid-lavender.svg';   // CLEAN-P30: was a 36 KB PNG
  var ICON_IG    = ASSET + '6b04bee240588f79b3b80ab4_instagram-brands-lavender.svg'; // CLEAN-P30: was a 36 KB PNG
  var HEART_PATH = 'M12 20.5l-1.4-1.27C5.6 14.86 2.5 12.07 2.5 8.6 2.5 6.1 4.5 4.1 7 4.1c1.5 0 2.95.7 3.9 1.81C11.85 4.8 13.3 4.1 14.8 4.1c2.5 0 4.5 2 4.5 4.5 0 3.47-3.1 6.26-8.1 10.63L12 20.5z'; // same heart as the market cards

  function styleHeroChrome() {
    // Founding badge: star SVG → the crown used on the market cards.
    var fb = document.getElementById('vl-badge-founding');
    if (fb) {
      var star = fb.querySelector('svg');
      if (star) fb.replaceChild(maskIcon(ICON_CROWN, '#9A6B00', 12), star);
    }
    // Badges: out of the name row (where >1 badge wraps messily around the
    // name) onto their own single row directly under it.
    var vb = document.getElementById('vl-badge-verified');
    // Badge tidy-up (F 2026-12-04): "Verified" -> "ID checked", so the word
    // "verified" no longer means three different things on one page. The
    // pill's text lives in the Webflow page; swap only its text nodes.
    if (vb) {
      var tw = document.createTreeWalker(vb, NodeFilter.SHOW_TEXT, null), tn, swapped = false;
      while ((tn = tw.nextNode())) {
        if (/Verified/.test(tn.nodeValue)) { tn.nodeValue = tn.nodeValue.replace(/Verified/, 'ID checked'); swapped = true; }
      }
      if (swapped) vb.setAttribute('title', 'The owner\u2019s ID was checked by Lokali.');
    }
    var nameRow = document.querySelector('.vl-name-row');
    if (nameRow && (fb || vb)) {
      var brow = ce('div', 'vl-badge-row');
      if (fb) brow.appendChild(fb);
      if (vb) brow.appendChild(vb);
      nameRow.parentNode.insertBefore(brow, nameRow.nextSibling);
    }
    // Website/Instagram: out of the contact column, into an Instagram-bio
    // style link row at the bottom of the vendor meta. initContact() later
    // fills the labels with the real domain / @handle and hides absentees.
    function makeMetaLink(id, iconUrl, fallbackLabel) {
      var a = document.getElementById(id);
      if (!a) return null;
      a.className = 'vl-meta-link'; // drop the w-node grid classes
      a.innerHTML = '';
      a.appendChild(maskIcon(iconUrl, '#6002EE', 13));
      var lbl = ce('span', 'vl-link-label');
      lbl.textContent = fallbackLabel;
      a.appendChild(lbl);
      return a;
    }
    var webA = makeMetaLink('vl-website', ICON_GLOBE, 'Website');
    var igA = makeMetaLink('vl-ig', ICON_IG, 'Instagram');
    // 2026-10-02 (F punchlist 9): LinkedIn, a PUBLIC link beside the website.
    // No Webflow element exists for it, so build the anchor here (hidden until
    // initContact() has the URL). Icon = Font Awesome linkedin brand, inline SVG
    // (the globe/IG siblings are masked PNG assets; same 13px box, same violet).
    var liA = null;
    if (webA) {
      liA = ce('a', 'vl-meta-link');
      liA.id = 'vl-linkedin';
      liA.innerHTML = LK_FA.linkedin;
      var liLbl = ce('span', 'vl-link-label');
      liLbl.textContent = 'LinkedIn';
      liA.appendChild(liLbl);
      liA.style.display = 'none';
    }
    var meta = document.querySelector('.vl-meta');
    if (meta && (webA || igA)) {
      var lrow = ce('div', 'vl-links-row');
      lrow.id = 'vl-links-row';
      if (webA) lrow.appendChild(webA);
      if (liA) lrow.appendChild(liA);
      if (igA) lrow.appendChild(igA);
      meta.appendChild(lrow);
    }
    // The old 2-cell grid the links lived in is now empty — drop it.
    var oldRow = document.querySelector('.div-block-179');
    if (oldRow && oldRow.parentNode) oldRow.parentNode.removeChild(oldRow);
    // "Part of the Lokali community since …" duplicates the About tab's
    // Member-since row — hide it here to declutter the hero.
    var since = document.getElementById('vl-since');
    if (since && since.closest) {
      var srow = since.closest('.vl-meta-row');
      if (srow) srow.style.display = 'none';
    }
    // Save button: rebuild content as market heart + label. Short "Save"
    // label (same as the market's inline heart) so it fits the shared row.
    var btn = document.getElementById('vl-save');
    if (btn) {
      btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="vl-heart" d="' + HEART_PATH + '"/></svg><span class="vl-save-label">Follow</span>';
      btn.setAttribute('role', 'button');
      btn.setAttribute('aria-pressed', 'false');
      btn.setAttribute('aria-label', 'Follow vendor');
      // Webflow element is a div — needs a tabindex to be reachable at all
      // (Enter/Space handling lives in initSave beside the click wiring).
      if (btn.tagName !== 'BUTTON' && btn.tagName !== 'A') btn.setAttribute('tabindex', '0');
    }
    // Share + Save side by side: wrap the share mount (lokali-share.js fills
    // it) and the save button in one flex row at the foot of the action column.
    var shareAnchor = document.getElementById('lokali-share-detail');
    if (btn && shareAnchor && btn.parentNode) {
      var arow = ce('div', 'vl-actions-row');
      btn.parentNode.insertBefore(arow, btn);
      arow.appendChild(shareAnchor);
      arow.appendChild(btn);
      var fh = ce('p', 'vl-follow-hint'); fh.id = 'vl-follow-hint';
      fh.textContent = 'Hear what is new and where they will be next. One email a week at most.';
      arow.parentNode.insertBefore(fh, arow.nextSibling);
    }
  }

  // Follow hint copy once the owner's first name is known (hydrate) and
  // whenever the follow state flips.
  var _vlOwnerFirst = '';
  var _vlPhoto = ''; // profile photo, kept with a device follow (Following list)
  function vlFollowHint(following) {
    var fh = document.getElementById('vl-follow-hint');
    if (!fh) return;
    var who = _vlOwnerFirst || 'they';
    // Follow first (2026-12-08): without an account nobody gets an email, so
    // never promise one; say where the follow is kept instead.
    if (!vlHasToken()) {
      fh.textContent = following
        ? 'Kept on this device. Make an account to get one email on Thursdays when ' + (_vlOwnerFirst || 'they') + (_vlOwnerFirst ? ' posts.' : ' post.')
        : 'Hear what is new and where ' + who + ' will be next.';
      return;
    }
    fh.textContent = following
      ? 'You’ll hear from ' + (_vlOwnerFirst || 'them') + ' on Thursdays when there is something new.'
      : 'Hear what is new and where ' + who + ' will be next. One email a week at most.';
  }

  // #245 Follow by email was REMOVED 2026-11-11 (F: "confusing; I just want
  // them to use the Follow button"). 0 sign-ups when removed. The server routes
  // (/api/lokali/follow-email, /confirm) and vendor_email_follows stay, unused.

  // QR-scan nudge: a visit that starts from a booth card (utm_source=qr, set by
  // the launch kit and the dashboard QR code) shows one banner asking to follow.
  // Dismissed or followed = remembered per vendor on this device. Never for the
  // storefront's own owner (vendors.me check below) and never once following.
  function vlQrNudge(vid, v) {
    try {
      var qs = window.location.search || '';
      // ?follow=1 = arriving from the order-confirmed page (#205): same banner, different first words.
      var fromOrder = /[?&]follow=1(&|$)/.test(qs);
      var fromQr = /[?&]utm_source=qr(&|$)/.test(qs);
      // Done-check 2026-11-23 (Shopper Growth, F 'Yes, build all'): a link someone
      // shared (?via=) gets the banner too, and o=1 marks a link the owner copied
      // from their dashboard ('Did <first> send you this?').
      var fromOwner = /[?&]o=1(&|$)/.test(qs);
      var fromShare = fromOwner || /[?&]via=[^&]+/.test(qs);
      if (!fromOrder && !fromQr && !fromShare) return;
      var key = 'lokali_qr_nudge_' + vid;
      if (localStorage.getItem(key) === '1') return;
      var saveBtn = document.getElementById('vl-save');
      if (!saveBtn || document.getElementById('vl-qr-nudge')) return;
      var main = document.querySelector('.vl-op-main') || document.querySelector('.vl-hero');
      if (!main) return;
      var show = function () {
        if (/vl-save-on/.test(saveBtn.className) || document.getElementById('vl-qr-nudge')) return;
        var name = (v && v.business_name) || 'this vendor';
        var box = ce('div', 'vl-qr-nudge'); box.id = 'vl-qr-nudge'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Follow this vendor');
        var ic = ce('span', 'vl-qr-ic'); ic.innerHTML = '<svg viewBox=\"0 0 448 512\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"M0 80C0 53.5 21.5 32 48 32h96c26.5 0 48 21.5 48 48v96c0 26.5-21.5 48-48 48H48c-26.5 0-48-21.5-48-48V80zM64 96v64h64V96H64zM0 336c0-26.5 21.5-48 48-48h96c26.5 0 48 21.5 48 48v96c0 26.5-21.5 48-48 48H48c-26.5 0-48-21.5-48-48V336zm64 16v64h64V352H64zM304 32h96c26.5 0 48 21.5 48 48v96c0 26.5-21.5 48-48 48H304c-26.5 0-48-21.5-48-48V80c0-26.5 21.5-48 48-48zm80 64H320v64h64V96zM256 304c0-8.8 7.2-16 16-16h64c8.8 0 16 7.2 16 16s7.2 16 16 16h32c8.8 0 16-7.2 16-16s7.2-16 16-16s16 7.2 16 16v96c0 8.8-7.2 16-16 16H368c-8.8 0-16-7.2-16-16s-7.2-16-16-16s-16 7.2-16 16v64c0 8.8-7.2 16-16 16H272c-8.8 0-16-7.2-16-16V304zM368 480a16 16 0 1 1 0-32 16 16 0 1 1 0 32zm64 0a16 16 0 1 1 0-32 16 16 0 1 1 0 32z\"/></svg>';
        var p = ce('p'); var b = ce('b');
        b.textContent = fromOrder ? 'Thanks for your order. '
          : fromQr ? 'Just met ' + (_vlOwnerFirst || 'them') + '? '
          : (fromOwner && _vlOwnerFirst ? 'Did ' + _vlOwnerFirst + ' send you this? ' : '');
        if (b.textContent) p.appendChild(b);
        p.appendChild(document.createTextNode('Follow ' + name + (fromQr || fromOrder ? ' to hear where they’ll be next.' : ' to hear what’s new.') + ' One email a week.'));
        if (!fromQr && !fromOrder) ic = null; // the QR glyph only makes sense after a scan or an order
        var go = ce('button', 'vl-qr-go'); go.type = 'button'; go.textContent = 'Follow';
        go.addEventListener('click', function () { try { sessionStorage.setItem('lokali_prompt_source', fromOrder ? 'order_confirmed' : fromQr ? 'qr_banner' : fromOwner ? 'owner_link' : 'share_link'); } catch (e) {} saveBtn.click(); });
        var x = ce('button', 'vl-qr-x'); x.type = 'button'; x.setAttribute('aria-label', 'Dismiss');
        x.innerHTML = '<svg viewBox=\"0 0 384 512\" aria-hidden=\"true\"><path fill=\"currentColor\" d=\"M342.6 150.6c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L192 210.7 86.6 105.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L146.7 256 41.4 361.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L192 301.3 297.4 406.6c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L237.3 256 342.6 150.6z\"/></svg>';
        x.addEventListener('click', function () { try { localStorage.setItem(key, '1'); } catch (e) {} box.remove(); });
        if (ic) box.appendChild(ic); box.appendChild(p); box.appendChild(go); box.appendChild(x);
        main.insertBefore(box, main.firstChild);
        var done = function () { if (/vl-save-on/.test(saveBtn.className)) { try { localStorage.setItem(key, '1'); } catch (e) {} box.remove(); } };
        window.addEventListener('lokali:favorites-synced', function () { setTimeout(done, 300); });
        saveBtn.addEventListener('click', function () { setTimeout(done, 1500); });
      };
      // Give refreshSaveState (signed in) a moment so a follower never sees it.
      setTimeout(function () {
        var A = window.LokaliAPI; var c = null;
        try { c = JSON.parse(localStorage.getItem('LOKALI_ACCT_CACHE') || 'null'); } catch (e) {}
        if (c && c.role === 'vendor' && A && A.vendors && A.vendors.me) {
          A.vendors.me().then(function (res) {
            var me = res && !res.error && res.data && (res.data.vendor || res.data);
            if (me && Number(me.id) === Number(vid)) return; // own storefront
            show();
          }, show);
          return;
        }
        show();
      }, vlHasToken() ? 1800 : 400);
    } catch (e) {}
  }

  // Restyle the hero category text as the colored pill from the vendor card.
  function styleCategoryPill(catId) {
    var el = document.getElementById('vl-category');
    var style = (catId != null) ? CAT_BY_ID[catId] : null;
    if (!el || !style) return;
    el.classList.add('vl-cat-pill');
    el.style.background = style.bg;
    el.style.color = style.text;
    var row = el.parentNode; // hide the generic meta-row icon; the pill carries its own
    if (row) { var ic = row.querySelector('svg.vl-ic'); if (ic) ic.style.display = 'none'; }
    el.insertBefore(maskIcon(style.url, style.text, 12), el.firstChild);
  }

  // ---- 1. interactivity -------------------------------------------------
  // In ONEPAGE mode "activating a tab" means scrolling to its stacked section —
  // this keeps the /{slug}/about and #reviews deep links working unchanged.
  function activateTab(name) {
    if (ONEPAGE) { onepageScrollTo(name); return; }
    $all('[data-vl-tab]').forEach(function (t) { t.classList.toggle('vl-stab-active', t.getAttribute('data-vl-tab') === name); });
    // Inactive panels carry a Webflow combo class (inline-div-5/6/7) that sets display:none.
    // Setting display:'' would just revert to that rule, so force the active panel to 'block'.
    $all('[data-vl-panel]').forEach(function (p) {
      p.style.display = (p.getAttribute('data-vl-panel') === name) ? 'block' : 'none';
    });
  }
  // Show/hide a whole tab (+ its panel). Used to hide Services/Products when a vendor has none.
  function setTabVisible(name, vis) {
    if (ONEPAGE) { onepageSectionVisible(name, vis); return; }
    $all('[data-vl-tab="' + name + '"]').forEach(function (t) { show(t, vis); });
    if (!vis) $all('[data-vl-panel="' + name + '"]').forEach(function (p) { show(p, false); });
  }
  // If the active tab got hidden (or none is active), activate the first still-visible tab.
  function ensureActiveTab() {
    if (ONEPAGE) return; // stacked sections — nothing to activate
    var visible = $all('[data-vl-tab]').filter(function (t) { return t.style.display !== 'none'; });
    if (visible.filter(function (t) { return t.classList.contains('vl-stab-active'); })[0]) return;
    if (visible[0]) activateTab(visible[0].getAttribute('data-vl-tab'));
  }
  function initTabs() {
    if (ONEPAGE) return; // nav links are anchors built in onepageLayout()
    $all('[data-vl-tab]').forEach(function (tab) {
      tab.addEventListener('click', function () { activateTab(tab.getAttribute('data-vl-tab')); });
    });
  }

  // ---- #76 one-page layout (Airbnb-style single scroll) ------------------
  // Runs once at init in ONEPAGE mode, before hydrate(): restructures the
  // existing Webflow DOM (no markup changes in Webflow needed) —
  //   • #vl-portfolio moves above the hero and becomes the photo-grid hero
  //     (desktop grid; on mobile it keeps the existing swipe strip + pips)
  //   • the tab row hides; a sticky anchor nav takes its place
  //   • every panel renders stacked inside a section wrapper with a heading
  //   • .vl-hero-right (message/contact/share/save) moves into a sticky card;
  //     payment links mount into the card instead of the About section
  //   • the mailto Email button + Instagram link are dropped (decisions 07-17)
  //   • mobile: the card relocates inline after Services + a fixed bottom bar
  //     ("Send a message" / "Call") proxies the real controls
  // label = nav text; heading (optional) = the in-section h2 when it differs.
  var OP_HEART = '<svg width="18" height="18" viewBox="0 0 24 24" fill="#6002EE" aria-hidden="true" style="vertical-align:-3px;margin-right:8px;"><path d="M12 20.5l-1.4-1.27C5.6 14.86 2.5 12.07 2.5 8.6 2.5 6.1 4.5 4.1 7 4.1c1.5 0 2.95.7 3.9 1.81C11.85 4.8 13.3 4.1 14.8 4.1c2.5 0 4.5 2 4.5 4.5 0 3.47-3.1 6.26-8.1 10.63L12 20.5z"/></svg>';
  var OP_SECTIONS = [
    { name: 'services', label: 'Services' },
    { name: 'products', label: 'Products' },
    { name: 'reviews',  label: 'Reviews', headingHtml: OP_HEART + 'Recommended by neighbors' },
    { name: 'about',    label: 'About the vendor' }
  ];
  var OP_CSS = [
    // stacked panels: beat the Webflow combo classes (inline-div-5/6/7) that
    // display:none the non-default panels; section-level hiding uses the
    // wrapper's inline style, which this rule doesn't touch.
    'html.vl-op .vl-panel{display:block !important;}',
    'html.vl-op .vl-tabs{display:none !important;}',
    'html.vl-op #vl-ig{display:none !important;}',        // vendors funnel via Lokali, not IG
    'html.vl-op #vl-ch-email{display:none !important;}',  // "Send a message" replaces mailto
    // marketing tools: rotating promo CTA (in the contact card) + Showcase of
    // the week (first stacked section). Rendered only when marketing_current()
    // returns entries — the RPC self-hides for non-entitled vendors.
    '.vl-mkt-cta{display:flex;align-items:center;justify-content:center;width:100%;background:#F3EBFF;color:#6002EE;border:1px solid #E4D6FB;border-radius:12px;min-height:46px;padding:12px 16px;margin:0 0 12px;font:600 14.5px/1.3 "Plus Jakarta Sans",sans-serif;text-decoration:none;cursor:pointer;text-align:center;}',
    '.vl-mkt-cta:hover{background:#EBDFFE;}',
    '.vl-mkt-show{background:#fff;border:1px solid #EEEDF6;border-radius:14px;padding:18px;}',
    '.vl-mkt-show-img{width:100%;max-height:340px;object-fit:cover;border-radius:10px;margin:0 0 14px;display:block;}',
    '.vl-mkt-show-t{margin:0 0 6px;font:700 17px/1.3 "Plus Jakarta Sans",sans-serif;color:#1A1829;}',
    '.vl-mkt-show-b{margin:0;font:400 14.5px/1.6 "Plus Jakarta Sans",sans-serif;color:#4A4761;white-space:pre-line;}',
    '.vl-mkt-show-link{display:inline-block;margin-top:12px;background:#6002EE;color:#fff;border-radius:10px;padding:10px 18px;font:600 13.5px/1.2 "Plus Jakarta Sans",sans-serif;text-decoration:none;}',
    // sticky section nav — hidden while the top of the page (hero/header) is
    // in view, fades in once you scroll past it (Airbnb behavior; sentinel
    // observer in onepageLayout toggles .vl-op-nav-on).
    // --vl-op-top = the fixed Webflow header's height (measured at init; the
    // nav/rail/anchors must clear it or they slide underneath — 2026-07-19 fix).
    // #91: floating frosted capsule (was an edge-to-edge white bar with a
    // hairline underline — read as a stray page band; Francesca 2026-07-20).
    '#vl-op-nav{position:sticky;top:calc(var(--vl-op-top,0px) + 10px);z-index:40;display:flex;width:fit-content;max-width:100%;gap:4px;overflow-x:auto;margin-top:6px;padding:6px 8px;background:rgba(255,255,255,.9);-webkit-backdrop-filter:saturate(1.4) blur(10px);backdrop-filter:saturate(1.4) blur(10px);border:1px solid #E9E3F8;border-radius:999px;box-shadow:0 10px 30px rgba(38,10,80,.12);}',
    '#vl-op-nav.vl-op-nav-auto{visibility:hidden;opacity:0;transition:opacity .18s;}',
    '#vl-op-nav.vl-op-nav-auto.vl-op-nav-on{visibility:visible;opacity:1;}',
    '#vl-op-nav a{padding:9px 16px;border-radius:999px;font:600 14px/1.2 "Plus Jakarta Sans",sans-serif;color:#6B6880;text-decoration:none;white-space:nowrap;transition:background .12s,color .12s;}',
    '#vl-op-nav a:hover{background:#F6F2FE;color:#3B3654;}',
    '#vl-op-nav a.vl-op-active{background:#F0E8FF;color:#5F51B8;}',
    // Edge fades tell you the capsule scrolls sideways (classes synced by
    // opNavFadeSync on scroll/resize/link-add).
    '#vl-op-nav.vl-nav-ovf-r{-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 36px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 36px),transparent);}',
    '#vl-op-nav.vl-nav-ovf-l{-webkit-mask-image:linear-gradient(90deg,transparent,#000 36px);mask-image:linear-gradient(90deg,transparent,#000 36px);}',
    '#vl-op-nav.vl-nav-ovf-l.vl-nav-ovf-r{-webkit-mask-image:linear-gradient(90deg,transparent,#000 36px,#000 calc(100% - 36px),transparent);mask-image:linear-gradient(90deg,transparent,#000 36px,#000 calc(100% - 36px),transparent);}',
    // "Get in touch" nav jump exists for mobile only — on desktop the card is
    // always in view in the sticky rail.
    '@media (min-width:768px){#vl-op-nav-contact{display:none;}}',
    // two-column body
    '.vl-op-grid{display:grid;grid-template-columns:minmax(0,1fr) 332px;gap:44px;align-items:start;}',
    '.vl-op-main{min-width:0;}',
    '.vl-op-sec{padding:28px 0;border-bottom:1px solid #EEEDF6;scroll-margin-top:calc(var(--vl-op-top,0px) + 62px);}',
    '.vl-op-sec:last-child{border-bottom:none;}',
    '.vl-op-h{font:700 20px/1.3 "Plus Jakarta Sans",sans-serif;color:#1A1829;margin:0 0 16px;}',
    '.vl-op-count{color:#6B6880;font-weight:600;font-size:14px;margin-left:7px;}',
    // sticky contact card
    '.vl-op-rail{position:sticky;top:calc(var(--vl-op-top,0px) + 12px);min-width:0;}',
    '.vl-op-card{background:#fff;border:.5px solid #EEEDF6;border-radius:18px;box-shadow:0 8px 28px rgba(26,24,41,.07);padding:20px;}',
    '.vl-op-card-lead{font:700 16px/1.3 "Plus Jakarta Sans",sans-serif;color:#1A1829;margin-bottom:12px;}',
    'html.vl-op .vl-op-card .vl-hero-right{width:100% !important;align-items:stretch;display:flex;flex-direction:column;gap:10px;}',
    // #76 design pass 2026-07-20: identity block lives in the left grid column
    // (the contact card fills the old dead space beside it) — neutralize any
    // band styling it carried and hide the hero website row (About covers it).
    'html.vl-op .vl-op-main .vl-hero{margin:0 0 6px;padding:0;background:transparent;border:none;box-shadow:none;width:100%;max-width:none;}',
    'html.vl-op #vl-links-row{display:none !important;}',
    'html.vl-op #vl-tagline{font-size:17px;font-weight:500;color:#6B6880;margin:2px 0 10px;}',
    'html.vl-op .vl-badge-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;}',
    // One size for every chip in the badge row — the Webflow badge (11px/3x9)
    // and the category pill (13px/5x13) visibly mismatched (Francesca 2026-07-20).
    'html.vl-op .vl-badge-row .vl-badge,html.vl-op .vl-cat-pill{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;line-height:1;padding:0 13px;height:29px;box-sizing:border-box;border-radius:999px;margin:0;}',
    'html.vl-op .vl-cat-pill{background:#F3EBFF;color:#5F51B8;}',
    '.vl-op-showall{display:block;width:100%;text-align:center;margin-top:14px;border:0;background:#F3EBFF;color:#6002EE;border-radius:12px;padding:13px 20px;font:700 14.5px "Plus Jakarta Sans",sans-serif;cursor:pointer;transition:background .12s;}',
    '.vl-op-showall:hover{background:#E9DEFF;}',
    // instant channels: primary message button (injected by lokali-inquiry.js)
    // full-width on top, Text/WhatsApp/Call sharing one compact row below.
    'html.vl-op .vl-op-card .vl-channels{display:flex !important;flex-direction:row !important;flex-wrap:wrap;gap:8px;width:100%;min-width:0;}',
    'html.vl-op .vl-op-card .vl-channels #lok-inq-btn{flex:1 1 100%;margin:0 0 2px;}',
    'html.vl-op .vl-op-card .vl-ch{flex:1 1 0;min-width:0;justify-content:center;}',
    'html.vl-op .vl-op-card #vl-op-pay:empty{display:none;}',
    'html.vl-op .vl-op-card #vl-op-pay{border-top:1px solid #EEEDF6;margin-top:12px;padding-top:2px;}',
    // photo-grid hero (desktop only — mobile keeps the swipe strip)
    '@media (min-width:768px){',
    'html.vl-op #vl-portfolio{margin:16px 0 28px;}',
    'html.vl-op #vl-portfolio .vd-gallery{display:grid !important;grid-template-columns:2fr 1fr 1fr;grid-auto-rows:178px;gap:8px;border-radius:18px;overflow:hidden;width:100%;}',
    'html.vl-op #vl-portfolio .vd-frame{width:auto !important;height:100% !important;min-width:0 !important;margin:0 !important;border-radius:0 !important;}',
    'html.vl-op #vl-portfolio .vd-frame img{width:100% !important;height:100% !important;object-fit:cover;display:block;}',
    'html.vl-op #vl-portfolio[data-op-count="5"] .vd-frame:first-child,html.vl-op #vl-portfolio[data-op-count="3"] .vd-frame:first-child{grid-row:1/3;}',
    'html.vl-op #vl-portfolio[data-op-count="3"] .vd-gallery{grid-template-columns:2fr 1fr;}',
    'html.vl-op #vl-portfolio[data-op-count="4"] .vd-gallery{grid-template-columns:1fr 1fr;grid-auto-rows:158px;}',
    'html.vl-op #vl-portfolio[data-op-count="2"] .vd-gallery{grid-template-columns:1fr 1fr;grid-auto-rows:230px;}',
    'html.vl-op #vl-portfolio[data-op-count="1"] .vd-gallery{grid-template-columns:1fr;grid-auto-rows:300px;}',
    // #164: capped mosaic — ANY gallery past 3 photos renders big+2 (first
    // photo spans both rows, next two stacked beside it); the rest hide behind
    // a "Show all N photos" pill. Before this, 6+ photos fell through to the
    // generic 3-column template and rendered EVERY row — a 10-photo vendor got
    // a ~600px photo wall before their own name (Paperloom, 2026-09-01).
    // These rules sit AFTER the data-op-count templates on purpose: equal
    // specificity, so source order lets .vl-port-capped win for counts 4/5.
    'html.vl-op #vl-portfolio.vl-port-capped .vd-gallery{grid-template-columns:2fr 1fr;grid-auto-rows:178px;position:relative;}',
    'html.vl-op #vl-portfolio.vl-port-capped .vd-frame:first-child{grid-row:1/3;}',
    'html.vl-op #vl-portfolio.vl-port-capped .vd-frame:nth-child(n+4){display:none;}',
    // The pill: count + grid glyph beats a bare arrow (users miss arrows and
    // can't tell how much more there is); white capsule so it reads on any
    // photo. Absolutely positioned, so it never becomes a grid track.
    'html.vl-op #vl-portfolio.vl-port-capped .vl-port-more{position:absolute;right:14px;bottom:14px;display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,.95);color:#3B3654;border:1px solid #D9D2F2;border-radius:10px;padding:10px 14px;font:700 13.5px/1 "Plus Jakarta Sans",sans-serif;cursor:pointer;box-shadow:0 4px 14px rgba(26,24,41,.18);transition:background .12s;}',
    'html.vl-op #vl-portfolio.vl-port-capped .vl-port-more:hover{background:#fff;}',
    'html.vl-op #vl-portfolio .vd-pips{display:none !important;}',
    '#vl-op-bar{display:none;}',
    '}',
    // Mobile keeps the full swipe strip + pips, where the pill would scroll
    // away with the photos anyway — desktop-only (the rule above re-shows it).
    '.vl-port-more{display:none;}',
    // ── mockup-fidelity pass (2026-07-19 gap closure) ──────────────────────
    // The Webflow .vl-page container is ~820px; the approved mockup is a
    // 1120px canvas — the single biggest "feels cramped" gap. Widen in
    // one-page mode only (tab mode untouched).
    'html.vl-op .vl-page{max-width:1120px !important;width:100% !important;padding-left:24px;padding-right:24px;box-sizing:border-box;margin-left:auto;margin-right:auto;}',
    // Title block: smaller inline logo, category/areas as icon+text lines
    // (mockup shows plain lines, not pills).
    'html.vl-op .vl-avatar{width:64px !important;height:64px !important;min-width:64px !important;}',
    'html.vl-op .vl-avatar-txt{font-size:22px !important;}',
    'html.vl-op #vl-category.vl-cat-pill{background:transparent !important;border:none !important;padding:0 !important;font-size:inherit;font-weight:inherit;gap:6px;}',
    'html.vl-op .vl-area-pill{background:transparent !important;border:none !important;padding:0 !important;margin:0 !important;font-size:14.5px;font-weight:600;color:#6B6880;}',
    'html.vl-op .vl-area-pill:not(:last-child):after{content:"\\00a0\\00b7\\00a0";color:#B9B6C9;}',
    'html.vl-op #vl-areas{gap:0 !important;display:inline-flex;flex-wrap:wrap;}',
    // Services: full-width horizontal cards (image left), per the mockup.
    'html.vl-op [data-vl-panel="services"] .vl-grid{display:flex !important;flex-direction:column;gap:16px;width:100%;}',
    'html.vl-op [data-vl-panel="services"] .vl-card{display:grid !important;grid-template-columns:190px 1fr;width:100% !important;max-width:none !important;border-radius:16px;overflow:hidden;align-items:stretch;height:188px;}',
    'html.vl-op .vl-card-desc{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-line;}',
    // #78 lead time — a quiet clock line under the description, never louder
    // than the price. Violet-tinted to sit in the palette, no ink.
    '.vl-card-lead{display:inline-flex;align-items:center;gap:6px;margin-top:8px;font-size:12.5px;font-weight:600;line-height:1;color:#5A4A7A;background:#F1ECFC;border-radius:999px;padding:6px 12px;align-self:flex-start;}',
    '.vl-card-pick{position:absolute;top:10px;left:10px;z-index:2;font-family:"Plus Jakarta Sans",sans-serif;font-size:11px;font-weight:700;letter-spacing:.2px;color:#6002EE;background:#F3EBFF;border-radius:999px;padding:5px 10px;box-shadow:0 1px 4px rgba(96,2,238,.12);}',
    '.vl-card-img{position:relative;}',
    // CTA reads as a real pill button (was a 12px 8px-radius tag) — same
    // outline language as the Show-all pill / pay chips; Order gets the soft
    // peach variant. Whole card is the link, so hover lights the button.
    'html.vl-op .vl-card-cta{display:inline-flex;align-items:center;background:#F3EBFF;color:#6002EE;border:none;border-radius:999px;padding:8px 16px;font-size:13px;font-weight:700;line-height:1;transition:background .12s;}',
    'html.vl-op .vl-card:hover .vl-card-cta{background:#E9DCFF;}',
    'html.vl-op .vl-card-cta-orange{background:#FDEEE2;color:#C05621;}',
    'html.vl-op .vl-card:hover .vl-card-cta-orange{background:#FBE2CE;}',
    'html.vl-op .vl-card-foot{display:flex;justify-content:flex-end;align-items:center;gap:10px;}',
    'html.vl-op .vl-card-foot .vl-card-lead{margin:0 auto 0 0;}',
    'html.vl-op .vl-card-body{display:flex;flex-direction:column;}',
    'html.vl-op .vl-card-foot{margin-top:auto;}',
    'html.vl-op [data-vl-panel="products"] .vl-card-img{height:170px !important;}',
    'html.vl-op [data-vl-panel="services"] .vl-card-img{width:100% !important;height:100% !important;min-height:150px;border-radius:0 !important;}',
    'html.vl-op [data-vl-panel="services"] .vl-card-img img{width:100%;height:100%;object-fit:cover;display:block;}',
    // Products too (2026-10-01): without cover the flex-centred 4:3 box clipped a
    // natural-height image to its middle band and the #149 focal point never applied.
    'html.vl-op [data-vl-panel="products"] .vl-card-img img{width:100%;height:100%;object-fit:cover;display:block;}',
    'html.vl-op [data-vl-panel="services"] .vl-card-body{padding:16px 18px;display:flex;flex-direction:column;}',
    // Products: keep vertical cards but let them breathe in a 2-up grid.
    'html.vl-op [data-vl-panel="products"] .vl-grid{display:grid !important;grid-template-columns:1fr 1fr;gap:16px;width:100%;}',
    'html.vl-op [data-vl-panel="products"] .vl-card{width:100% !important;max-width:none !important;}',
    // Highlights (icon rows above Meet the vendor)
    '.vl-op-hl{display:flex;gap:14px;align-items:flex-start;padding:9px 0;font-family:"Plus Jakarta Sans",sans-serif;}',
    '.vl-op-hl-ico{width:38px;height:38px;border-radius:11px;background:#F1EEFB;display:flex;align-items:center;justify-content:center;flex:none;}',
    '.vl-op-hl b{display:block;font-size:15px;color:#1A1829;}',
    '.vl-op-hl span{color:#6B6880;font-size:13.5px;}',
    // Reviews: violet-tinted empty state per the mockup
    'html.vl-op .vl-rev-empty{background:#F1EEFB !important;border:none !important;}',
    // About: the description is typed as real paragraphs in the dashboard
    // textarea — keep the line breaks instead of collapsing to one blob.
    'html.vl-op #vl-about-bio{white-space:pre-line;line-height:1.6;}',
    // "More about" host card + bio grid (renders when Meet-the-Vendor is filled)
    '.vl-meet-grid{display:grid;grid-template-columns:280px minmax(0,1fr);gap:28px;align-items:start;font-family:"Plus Jakarta Sans",sans-serif;margin-bottom:30px;}',
    '.vl-host-card{background:#fff;border:.5px solid #EEEDF6;border-radius:20px;box-shadow:0 10px 30px rgba(26,24,41,.08);padding:26px;text-align:center;}',
    '.vl-host-card .vl-host-nm{font-weight:700;font-size:18px;color:#1A1829;}',
    '.vl-host-card .vl-host-rl{color:#6B6880;font-size:13px;margin-bottom:14px;}',
    '.vl-host-stats{border-top:1px solid #EEEDF6;text-align:left;padding-top:12px;}',
    '.vl-host-st{display:flex;justify-content:space-between;gap:10px;padding:6px 0;font-size:13.5px;color:#6B6880;font-weight:600;}',
    '.vl-host-st b{color:#1A1829;font-weight:700;text-align:right;}',
    '.vl-meet-bio{color:#565170;font-size:15px;line-height:1.6;white-space:pre-line;overflow-wrap:anywhere;}',
    '.vl-meet-txt #vl-about-bio{color:#565170;font-size:15px;}',
    '.vl-meet-h3{font-size:15.5px;font-weight:700;color:#1A1829;margin:18px 0 8px;font-family:"Plus Jakarta Sans",sans-serif;}',
    // "Ways to pay" chips in the card (labeled pills, not bare icon circles)
    '.vl-op-pay-chip{display:inline-flex;align-items:center;gap:8px;border:1px solid #E4DFF6;background:#fff;border-radius:12px;padding:9px 14px;font:600 13.5px "Plus Jakarta Sans",sans-serif;color:#5F51B8;text-decoration:none;cursor:pointer;position:relative;transition:background .12s;}',
    '.vl-op-pay-chip:hover{background:#F3EBFF;}',
    '.vl-op-pay-chip svg{display:block;width:15px;height:15px;}',
    // mobile
    '@media (max-width:767px){',
    // Mobile photo hero: the desktop grid is min-width-768 gated, but the
    // fallback strip rendered Webflow-era thumbnails (letterboxed, off-width).
    // Proper treatment = full-width snap carousel; the strip's pips stay on.
    'html.vl-op #vl-portfolio .vd-gallery{display:flex !important;overflow-x:auto;scroll-snap-type:x mandatory;gap:6px;border-radius:16px;-webkit-overflow-scrolling:touch;scrollbar-width:none;}',
    'html.vl-op #vl-portfolio .vd-gallery::-webkit-scrollbar{display:none;}',
    'html.vl-op #vl-portfolio .vd-frame{flex:0 0 100%;width:100% !important;min-width:0;height:230px !important;scroll-snap-align:start;margin:0 !important;border-radius:0 !important;}',
    'html.vl-op #vl-portfolio .vd-frame img{width:100% !important;height:100% !important;object-fit:cover;display:block;}',
    // Mobile: the hidden sticky nav was reserving a 54px in-flow slot between
    // the photos and the name block — fixed-position it instead (appears on
    // scroll exactly as before, just overlaid with side insets).
    '#vl-op-nav{position:fixed;top:calc(var(--vl-op-top,0px) + 8px);left:12px;right:12px;width:auto;max-width:none;margin:0;display:none;}',
    '#vl-op-nav.vl-op-nav-on{display:flex;}',
    '.vl-op-grid{grid-template-columns:1fr;gap:0;}',
    '.vl-op-rail{position:static;}',
    '.vl-op-card{margin:6px 0 22px;}',
    // Uniform mobile cards: photo band + capped body, identical for services
    // AND products (Francesca 2026-07-20 — no more ragged heights).
    'html.vl-op [data-vl-panel="services"] .vl-card,html.vl-op [data-vl-panel="products"] .vl-card{display:grid;grid-template-columns:1fr;grid-template-rows:180px minmax(0,1fr);height:372px;border-radius:16px;overflow:hidden;}',
    'html.vl-op [data-vl-panel="services"] .vl-card-img,html.vl-op [data-vl-panel="products"] .vl-card-img{height:100% !important;min-height:0 !important;width:100% !important;border-radius:0 !important;}',
    'html.vl-op .vl-card-name{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}',
    // Carousel dots: the strip pips were unstyled (invisible) — visible violet
    // dots under the photos, active one follows the swipe (wireStrip).
    'html.vl-op #vl-portfolio .vd-pips{display:flex;justify-content:center;gap:6px;margin-top:10px;}',
    'html.vl-op #vl-portfolio .vd-pip{width:7px;height:7px;border-radius:50%;background:#DCD5F0;transition:background .15s;}',
    'html.vl-op #vl-portfolio .vd-pip.vd-pip-active{background:#6002EE;}',
    // Meet-the-vendor: Learn more drops under the blurb on phones.
    '.vl-meet-row{flex-wrap:wrap !important;}',
    '.vl-meet-learn{margin-left:0 !important;flex-basis:100%;}',
    'html.vl-op [data-vl-panel="products"] .vl-grid{grid-template-columns:1fr;}',
    // minmax(0,…) is load-bearing: bare 1fr has a min-content floor, so an
    // unbreakable bio URL forces the column past the viewport (Umoh 2026-08-14).
    '.vl-meet-grid{grid-template-columns:minmax(0,1fr);}',
    'html.vl-op body{padding-bottom:76px;}',
    '#vl-op-bar{position:fixed;left:0;right:0;bottom:0;z-index:60;display:flex;gap:10px;background:#fff;border-top:1px solid #EEEDF6;padding:10px 14px calc(10px + env(safe-area-inset-bottom));box-shadow:0 -6px 20px rgba(26,24,41,.08);}',
    '#vl-op-bar button,#vl-op-bar a{font-family:"Plus Jakarta Sans",sans-serif;font-weight:600;font-size:15px;border-radius:10px;min-height:46px;display:flex;align-items:center;justify-content:center;cursor:pointer;text-decoration:none;}',
    '#vl-op-bar .vl-op-bar-msg{flex:1;background:#6002EE;color:#fff;border:0;}',
    '#vl-op-bar .vl-op-bar-call{flex:0 0 108px;background:#fff;color:#1A1829;border:1px solid #EEEDF6;}',
    '}'
  ].join('');


  // ---- storefront redesign (F 2026-09-19; mockup U4EFi1SgjFu5Bt1dCFUXZY) ------
  // Appended AFTER OP_CSS so equal-specificity rules win by source order; the
  // older rules stay above as the record of why each thing exists. What this
  // pass does: the Market's ground + card edges (v1.4.452 language), a solid
  // "On this page" jump-link row that lives in the left column (it used to
  // fade in over the vendor's name), three short product cards per row (two on
  // phones, 16px gutters), one "at a glance" card for every earned signal,
  // an edge-to-edge phone photo with Back / Share / Save on it, and phone
  // sections in the order offer -> person -> contact. Nothing scrolls sideways.
  var OP_EDGE = 'border:1px solid #DEDAEE;box-shadow:0 1px 2px rgba(40,32,90,.08),0 4px 14px rgba(40,32,90,.06);';
  var OP_V2_CSS = [
    // Ground stays Snow #F7F6FC (the Designer's own .vl-bg). The Market's #F2F1F9
    // was tried here 2026-09-19 and F reverted it the same day: the lilac
    // neighbor-referral card (#F6F0FF) got lost on it. Do not re-tint this page.
    'html.vl-op .vl-card{background:#fff;' + OP_EDGE.replace(/;/g, ' !important;') + '}',
    // pale product photos keep an edge against the white card body
    'html.vl-op .vl-card-img::after{content:"";position:absolute;left:0;right:0;bottom:0;height:1px;background:rgba(40,32,90,.10);pointer-events:none;}',
    '.vl-op-card,.vl-host-card,html.vl-op .vl-rev,html.vl-op .vl-mkt-show{' + OP_EDGE + '}',
    '.vl-op-sec{border-bottom-color:#E4E2F0;}',
    // About -> Report link -> neighbor card drew THREE hairlines in 110px (the
    // report row's own, the section's, the neighbor section's). One is enough.
    'html.vl-op .vl-vreport{margin-top:18px;padding-top:0;border-top:0;}',
    'html.vl-op .vl-vreport-link{font-size:12.5px;padding:10px 0;color:#6E6A85;}',
    'html.vl-op .vl-op-sec:has(+ .vl-pair-sec){border-bottom:0;padding-bottom:20px;}',
    'html.vl-op .vl-pair-sec{margin-top:0;border-top-color:#E4E2F0;}',
    // Neighbor card = the same white card as everything else (F 2026-09-19). Its
    // lilac tint #F6F0FF was one shade off the Snow ground, so it washed out,
    // and tinted promo boxes get skipped as ads (NN/g banner blindness). The
    // amber eyebrow + "Paired by Lokali" still say who made the pairing.
    'html.vl-op .vl-pair-card{background:#fff !important;' + OP_EDGE.replace(/;/g, ' !important;') + '}',
    // Desktop: "Report this vendor" sits under the contact card (Airbnb's spot),
    // out of the reading flow; phones keep it at the end of About (placeReport).
    '.vl-op-rail .vl-vreport{margin:12px 0 0 !important;text-align:center;}',
    '.vl-op-rail .vl-vreport-box{text-align:left;max-width:none;}',
    '.vl-trust{background:#fff !important;border-color:#DEDAEE !important;}',
    '@media (prefers-contrast:more){html.vl-op .vl-card,.vl-op-card,.vl-host-card,html.vl-op .vl-rev,#vl-op-nav,#vl-op-sec-highlights{border-color:#837E9B !important;}}',
    // jump links: in-flow, solid, labelled. Every section stays open below it.
    '#vl-op-navbar{position:sticky;top:var(--vl-op-top,0px);z-index:40;background:#F7F6FC;padding:10px 0 8px;margin:12px 0 0;}',
    '#vl-op-navbar::after{content:"";position:absolute;left:0;right:0;top:100%;height:12px;background:linear-gradient(#F7F6FC,rgba(247,246,252,0));pointer-events:none;}',
    '#vl-op-nav{position:static;display:flex;align-items:center;width:fit-content;max-width:100%;gap:2px;overflow:visible;margin:0;padding:5px 8px;background:#fff;-webkit-backdrop-filter:none;backdrop-filter:none;border-radius:999px;-webkit-mask-image:none !important;mask-image:none !important;' + OP_EDGE + '}',
    '#vl-op-nav::before{content:"On this page";font:700 10.5px/1 "Plus Jakarta Sans",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#6E6A85;padding:0 8px 0 8px;white-space:nowrap;}',
    '#vl-op-nav a{overflow:hidden;text-overflow:ellipsis;}',
    '#vl-op-nav a:focus-visible,.vl-op-info:focus-visible,.vl-more:focus-visible,.vl-ph-btn:focus-visible,#vl-op-web a:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
    '#vl-op-nav-contact{display:none !important;}',
    '@media (min-width:768px){#vl-op-nav-meet{display:none !important;}}',
    // at a glance: highlight rows become cells of ONE card that share the row
    '#vl-op-sec-highlights{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:0;background:#fff;border-radius:16px;padding:4px 0;margin:16px 0 0;overflow:hidden;' + OP_EDGE + '}',
    '#vl-op-sec-highlights .vl-op-hl{padding:12px 16px;box-shadow:1px 0 0 #ECE9F5;}',
    '.vl-op-hl-ico{width:40px;height:40px;border-radius:12px;}',
    '.vl-op-hl-ico svg{width:18px;height:18px;display:block;}',
    '.vl-op-hl b{font-size:14px;line-height:1.3;}',
    '.vl-op-hl span{font-size:13px;line-height:1.45;color:#4A4761;}',
    // reviews rule lives behind an info button beside the heading (F 09-19)
    '.vl-op-info{position:relative;display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;margin-left:10px;padding:0;border-radius:50%;border:1.5px solid #6002EE;background:#fff;color:#6002EE;font:700 12.5px/1 "Plus Jakarta Sans",sans-serif;cursor:pointer;vertical-align:3px;}',
    '.vl-op-info::after{content:"";position:absolute;top:-10px;right:-10px;bottom:-10px;left:-10px;}',
    '.vl-op-info[aria-expanded="true"]{background:#6002EE;color:#fff;}',
    '.vl-op-pop{display:none;position:relative;max-width:440px;margin:-4px 0 16px;background:#fff;border:1px solid #CFC3F2;border-radius:12px;padding:12px 14px;box-shadow:0 6px 22px rgba(40,32,90,.14);font:400 13px/1.5 "Plus Jakarta Sans",sans-serif;color:#4A4761;}',
    '.vl-op-pop.open{display:block;}',
    // the Founding pill is its own explainer: a small "i" says it can be opened
    'html.vl-op .vl-badge-row .vl-badge.vl-badge-info{cursor:pointer;position:relative;}',
    'html.vl-op .vl-badge-info::after{content:"";position:absolute;top:-8px;right:0;bottom:-8px;left:0;}',
    'html.vl-op .vl-badge-info:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
    '.vl-badge-i{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;border-radius:50%;border:1.2px solid currentColor;font:700 9.5px/1 "Plus Jakarta Sans",sans-serif;margin-left:1px;opacity:.85;}',
    '#vl-founding-pop{margin:10px 0 2px;border-color:#EFDFA8;}',
    '.vl-op-pop b{display:block;font-weight:700;color:#1A1829;margin-bottom:2px;}',
    // website beside the contact buttons (the Details card is retired)
    '#vl-op-web{border-top:1px solid #EEEDF6;margin-top:14px;padding-top:12px;font-family:"Plus Jakarta Sans",sans-serif;}',
    '.vl-op-web-k{display:block;font-size:14px;font-weight:700;color:#1A1829;margin-bottom:8px;}',
    // same chip as .vl-op-pay-chip so the card reads as one family
    '.vl-op-web-chip{display:inline-flex;align-items:center;gap:8px;max-width:100%;box-sizing:border-box;border:1px solid #E4DFF6;background:#fff;border-radius:12px;padding:9px 14px;font:600 13.5px/1.2 "Plus Jakarta Sans",sans-serif;color:#5F51B8;text-decoration:none;transition:background .12s;}',
    '.vl-op-web-chip:hover{background:#F3EBFF;}',
    '.vl-op-web-l{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
    '.vl-op-web-out{flex:none;display:inline-flex;color:#8E86C9;margin-left:2px;}',
    '.vl-op-web-out svg{width:12px;height:12px;display:block;}',
    '@media (max-width:767px){.vl-op-web-chip{min-height:44px;}}',
    '.vl-more{display:none;}',
    '.vl-ph-ov{display:none;}',
    // Tablets and small laptops (768-1149px). The 332px rail + 44px gap left the
    // left column 281px wide at 768, so three product columns meant 82px cards
    // with clipped names (measured 2026-09-19). A slimmer rail, two columns, no
    // "On this page" label; three columns return once the column can hold them.
    '@media (min-width:768px) and (max-width:1149px){',
    '.vl-op-grid{grid-template-columns:minmax(0,1fr) 300px;gap:28px;}',
    '.vl-op-card{padding:16px;}',
    'html.vl-op .vl-op-card .vl-ch{padding-left:6px !important;padding-right:6px !important;font-size:13px;}',
    '#vl-op-nav::before{display:none !important;}',
    'html.vl-op [data-vl-panel="products"] .vl-grid{grid-template-columns:repeat(2,minmax(0,1fr)) !important;gap:16px;}',
    'html.vl-op [data-vl-panel="services"] .vl-card{grid-template-columns:150px 1fr;}',
    '}',
    // below 900 a two-up card is ~180px: the lead chip and the button no longer
    // share a row, and the whole card is the link anyway (same call as phones)
    '@media (min-width:768px) and (max-width:899px){#vl-op-nav{padding:4px;}#vl-op-nav a{padding:9px 10px;font-size:13px;}}',
    '@media (min-width:768px) and (max-width:899px){html.vl-op [data-vl-panel="products"] .vl-card-cta{display:none;}html.vl-op [data-vl-panel="products"] .vl-card-foot{justify-content:flex-start;}}',
    // ...except "Buy online" (F 2026-10-23, Agash on a phone: with every button
    // hidden the cards gave no sign the products can be bought on their site)
    '@media (max-width:899px){html.vl-op [data-vl-panel="products"] .vl-card-cta.vl-card-cta-buy{display:inline-flex;}}',
    // large phones / small tablets in portrait: a third column instead of 280px cards
    '@media (min-width:560px) and (max-width:767px){html.vl-op [data-vl-panel="services"] .vl-grid,html.vl-op [data-vl-panel="products"] .vl-grid{grid-template-columns:repeat(3,minmax(0,1fr)) !important;}}',
    '@media (min-width:768px){',
    // the strip only exists for phones now; its signals sit in the glance card
    '#vl-trust{display:none;}',
    'html.vl-op [data-vl-panel="products"] .vl-grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;}',
    'html.vl-op [data-vl-panel="products"] .vl-card-desc{display:none;}',
    'html.vl-op [data-vl-panel="products"] .vl-card-top{display:block;}',
    'html.vl-op [data-vl-panel="products"] .vl-card-price{margin-top:3px;text-align:left;}',
    'html.vl-op [data-vl-panel="products"] .vl-card-img{height:auto !important;aspect-ratio:4/3;}',
    'html.vl-op [data-vl-panel="products"] .vl-card-foot{flex-wrap:wrap;margin-top:12px;}',
    '}',
    '@media (max-width:767px){',
    'html.vl-op .vl-bg{padding-left:0 !important;padding-right:0 !important;}',
    'html.vl-op .vl-page{padding-left:16px;padding-right:16px;}',
    // four chips that fit the screen; opNavSync drops the least useful past 4
    '#vl-op-navbar{margin:8px -16px 0;padding:8px 16px 6px;}',
    '#vl-op-nav{position:static;left:auto;right:auto;display:flex;width:100%;box-sizing:border-box;justify-content:space-between;margin:0;padding:4px;}',
    '#vl-op-nav::before{display:none;}',
    '#vl-op-nav a{flex:1 1 auto;min-width:0;text-align:center;padding:10px 6px;font-size:12.5px;}',
    '#vl-op-nav a.vl-nav-drop{display:none !important;}',
    // the one-line strip already names these two; never say a thing twice
    'html.vl-has-trust #vl-op-sec-highlights [data-hl="verified"],html.vl-has-trust #vl-op-sec-highlights [data-hl="reply"]{display:none;}',
    'html.vl-has-trust #vl-op-sec-highlights:not(:has(.vl-op-hl:not([data-hl="verified"]):not([data-hl="reply"]))){display:none;}',
    // identity block: logo beside the name (it sat on a row of its own)
    'html.vl-op .vl-op-main .vl-hero{display:block;}',
    'html.vl-op .vl-op-main .vl-hero .vl-avatar{float:left;width:52px !important;height:52px !important;min-width:52px !important;margin:2px 12px 8px 0;}',
    'html.vl-op .vl-op-main .vl-hero .vl-avatar-txt{font-size:18px !important;}',
    'html.vl-op .vl-op-main .vl-hero .vl-name{font-size:22px;line-height:1.2;}',
    'html.vl-op #vl-tagline{font-size:14.5px;line-height:1.4;margin:2px 0 0;}',
    'html.vl-op .vl-badge-row{clear:both;padding-top:4px;gap:6px;}',
    // the pill's "i" costs ~19px: trim chip padding so two chips still share a row at 375
    'html.vl-op .vl-badge-row .vl-badge,html.vl-op .vl-cat-pill{padding:0 9px;gap:5px;font-size:12px;}',
    '#vl-op-sec-highlights{grid-template-columns:minmax(0,1fr);margin-top:12px;}',
    '#vl-op-sec-highlights .vl-op-hl{box-shadow:0 1px 0 #ECE9F5;}',
    // two short cards per row, services and products alike; the card is the tap target
    'html.vl-op [data-vl-panel="services"] .vl-grid,html.vl-op [data-vl-panel="products"] .vl-grid{display:grid !important;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}',
    'html.vl-op [data-vl-panel="services"] .vl-card,html.vl-op [data-vl-panel="products"] .vl-card{display:flex !important;flex-direction:column;height:auto !important;border-radius:14px;}',
    'html.vl-op [data-vl-panel="services"] .vl-card-img,html.vl-op [data-vl-panel="products"] .vl-card-img{height:auto !important;aspect-ratio:4/3;flex:none;}',
    'html.vl-op [data-vl-panel="services"] .vl-card-body,html.vl-op [data-vl-panel="products"] .vl-card-body{padding:10px 11px 12px !important;}',
    'html.vl-op .vl-card-top{display:block;}',
    'html.vl-op .vl-card-name{font-size:14px;line-height:1.3;}',
    'html.vl-op .vl-card-price{font-size:12.5px;margin-top:3px;text-align:left;}',
    'html.vl-op .vl-card-desc,html.vl-op .vl-card-cta{display:none;}',
    'html.vl-op .vl-card-cta.vl-card-cta-buy{padding:6px 11px;font-size:12px;}',
    'html.vl-op .vl-card-foot{justify-content:flex-start;flex-wrap:wrap;row-gap:6px;margin-top:6px;}',
    'html.vl-op .vl-card-foot .vl-card-lead{background:none;padding:0;border-radius:0;font-size:12px;color:#6E6A85;}',
    // a lone listing takes the row instead of sitting as a half
    'html.vl-op .vl-grid > .vl-card:only-child{grid-column:1/-1;}',
    'html.vl-op .vl-grid > .vl-card:only-child .vl-card-img{aspect-ratio:16/9;}',
    // long text truncates with a visible expander; headings never hide
    '.vl-clamp:not(.vl-clamp-open){display:-webkit-box !important;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden;}',
    '.vl-more{display:inline-block;background:none;border:0;padding:10px 0;min-height:44px;color:#6002EE;font:700 13.5px/1 "Plus Jakarta Sans",sans-serif;cursor:pointer;}',
    // photo hero: edge to edge, controls on the photo, a counter instead of dots
    'html.vl-ph .vl-bg{padding-top:0 !important;}',
    'html.vl-ph #vl-portfolio{position:relative;margin:0 -16px 14px !important;}',
    'html.vl-ph #vl-portfolio .vd-gallery{border-radius:0 !important;gap:0 !important;}',
    'html.vl-ph #vl-portfolio .vd-frame{height:auto !important;aspect-ratio:3/2;}',
    'html.vl-ph #vl-portfolio .vd-pips{display:none !important;}',
    'html.vl-ph .vl-back{display:none !important;}',
    'html.vl-ph .vl-ph-ov{display:block;position:absolute;top:0;right:0;bottom:0;left:0;pointer-events:none;font-family:"Plus Jakarta Sans",sans-serif;}',
    '.vl-ph-l,.vl-ph-r{position:absolute;top:12px;display:flex;gap:8px;pointer-events:auto;}',
    '.vl-ph-l{left:12px;}.vl-ph-r{right:12px;}',
    '.vl-ph-btn{width:44px;height:44px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.95);color:#1A1829;display:flex;align-items:center;justify-content:center;box-shadow:0 1px 3px rgba(40,32,90,.22);cursor:pointer;text-decoration:none;}',
    '.vl-ph-btn svg,.vl-ph-btn img{width:16px;height:16px;display:block;}',
    '.vl-ph-btn .vl-heart{fill:none;stroke:currentColor;stroke-width:2;}',
    '.vl-ph-btn.vl-ph-on{color:#6002EE;}',
    '.vl-ph-btn.vl-ph-on .vl-heart{fill:currentColor;}',
    '.vl-ph-cnt{position:absolute;right:12px;bottom:12px;background:rgba(255,255,255,.95);color:#1A1829;border-radius:999px;padding:6px 10px;font-size:11.5px;font-weight:700;line-height:1;font-variant-numeric:tabular-nums;}',
    '}'
  ].join('');

  function opNavFadeSync(nav) {
    if (!nav) return;
    var max = nav.scrollWidth - nav.clientWidth - 1;
    nav.classList.toggle('vl-nav-ovf-r', nav.scrollLeft < max);
    nav.classList.toggle('vl-nav-ovf-l', nav.scrollLeft > 1);
  }

  function onepageLayout() {
    document.documentElement.classList.add('vl-op');
    if (!document.getElementById('vl-op-styles')) {
      var st = document.createElement('style'); st.id = 'vl-op-styles'; st.textContent = OP_CSS + OP_V2_CSS;
      document.head.appendChild(st);
    }
    var page = document.querySelector('.vl-page');
    var sections = document.querySelector('.vl-sections');
    if (!page || !sections) return;

    // photo hero: portfolio section moves above the title hero (it stays
    // display:none until loadPortfolio() confirms photos — a vendor without
    // photos simply starts at the name, per the free-vendor design).
    var port = document.getElementById('vl-portfolio');
    var hero = document.querySelector('.vl-hero');
    if (port && hero && hero.parentNode) hero.parentNode.insertBefore(port, hero);
    var plabel = port && port.querySelector('.vl-portfolio-label');
    if (plabel) plabel.style.display = 'none';

    // sticky nav + two-column grid
    var nav = ce('div'); nav.id = 'vl-op-nav';
    var grid = ce('div', 'vl-op-grid');
    var main = ce('div', 'vl-op-main');
    var rail = ce('div', 'vl-op-rail');
    // Sentinel right above the nav: while it's on screen (= the page top /
    // main header area is visible) the nav hides; scroll past it → nav shows.
    // Driven by a plain scroll listener — the earlier IntersectionObserver
    // version silently never fired on the live page (2026-07-19 fix).
    var navSentinel = ce('div');
    navSentinel.style.cssText = 'height:1px;margin:0;padding:0;';
    sections.appendChild(navSentinel);
    sections.appendChild(grid);
    grid.appendChild(main); grid.appendChild(rail);

    OP_SECTIONS.forEach(function (s) {
      var panel = $('[data-vl-panel="' + s.name + '"]');
      if (!panel) return;
      var sec = ce('section', 'vl-op-sec');
      sec.id = 'vl-op-sec-' + s.name;
      var h = ce('h2', 'vl-op-h');
      if (s.headingHtml) h.innerHTML = s.headingHtml; // static markup only (OP_HEART)
      else h.textContent = s.label;
      var cnt = document.getElementById('vl-count-' + s.name);
      if (cnt) { // keep the live count element — renderers keep updating it by id
        var cs = ce('span', 'vl-op-count');
        cs.appendChild(cnt);
        h.appendChild(cs);
      }
      sec.appendChild(h);
      sec.appendChild(panel);
      main.appendChild(sec);
      var a = ce('a');
      a.id = 'vl-op-nav-' + s.name;
      a.href = '#vl-op-sec-' + s.name;
      a.textContent = s.label;
      a.addEventListener('click', function (ev) { ev.preventDefault(); onepageScrollTo(s.name); });
      nav.appendChild(a);
    });

    // Mobile nav tail: jump to the inline contact card.
    var gt = ce('a');
    gt.id = 'vl-op-nav-contact';
    gt.href = '#';
    gt.textContent = 'Get in touch';
    gt.addEventListener('click', function (ev) {
      ev.preventDefault();
      var c = document.querySelector('.vl-op-card');
      if (c && c.scrollIntoView) c.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    nav.appendChild(gt);
    nav.addEventListener('scroll', function () { opNavFadeSync(nav); }, { passive: true });
    opNavFadeSync(nav);

    // Redesign 2026-09-19: the jump links sit in the left column right above the
    // first offer section (hero, glance card and the Meet row land above them
    // as they render), in flow and sticky, instead of fading in over the name.
    // The capsule rides inside a full-column sticky bar painted in the page's
    // own Snow ground (no line, no shadow, so it never reads as a band): page
    // text used to show through around the floating capsule as it scrolled
    // under it (F 2026-09-19, screenshot: "Invitations · Labels" behind the links).
    var navBar = ce('div'); navBar.id = 'vl-op-navbar';
    navBar.appendChild(nav);
    main.insertBefore(navBar, main.firstChild);

    // #76 design pass: the identity block (name/logo/badges/tagline) becomes
    // the first item of the left column so the sticky contact card sits beside
    // it — desktop was leaving the hero band's right half empty.
    if (hero) main.insertBefore(hero, main.firstChild);
    // Tagline reads as the name's subtitle, not a stray line between the
    // badges and the category rows (Francesca 2026-07-20).
    var tagEl = document.getElementById('vl-tagline');
    var badgeRow = hero && hero.querySelector('.vl-badge-row');
    if (tagEl && badgeRow && badgeRow.parentNode) badgeRow.parentNode.insertBefore(tagEl, badgeRow);
    // Category joins the badge row as a soft-violet pill — as plain meta text
    // it competed with the location line right under it (Francesca 2026-07-20).
    var catSpan = document.getElementById('vl-category');
    var catRow = catSpan && catSpan.closest ? catSpan.closest('.vl-meta-row') : null;
    if (catRow && badgeRow) { catRow.classList.add('vl-cat-pill'); badgeRow.appendChild(catRow); }

    // sticky contact card = the hero's action column + a heading + a pay slot
    var right = document.querySelector('.vl-hero-right');
    var card = ce('div', 'vl-op-card');
    var lead = ce('div', 'vl-op-card-lead'); lead.textContent = 'Get in touch';
    card.appendChild(lead);
    if (right) card.appendChild(right);
    var pay = ce('div'); pay.id = 'vl-op-pay';
    card.appendChild(pay);
    rail.appendChild(card);

    buildOpBar();
    placeOpCard();
    // The Webflow header is position:fixed — expose its height as a CSS var so
    // the sticky nav/rail/anchor offsets clear it (0 if the header ever changes).
    opSetTop();
    var t = null;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(function () { placeOpCard(); opSetTop(); opNavFadeSync(nav); opNavSync(); }, 150); });
    opNavSync();
    initOpNavScroll(navSentinel, nav);
    watchAvailability(main, nav);
    loadInquiryScript();
  }

  // "Send a message" = lokali-inquiry.js (button + modal → dashboard Leads +
  // vendor email). That script was never added to the Webflow footer, so the
  // one-page layout loads it itself from wherever THIS script was served
  // (jsDelivr @v1.4 in prod) — no manual Webflow paste needed.
  function loadInquiryScript() {
    if (document.getElementById('lok-inq-loader')) return;
    var mine = $all('script').filter(function (s) { return /lokali-vendor-listing\.js/.test(s.src || ''); })[0];
    if (!mine || !mine.src) return;
    var s = document.createElement('script');
    s.id = 'lok-inq-loader';
    s.src = mine.src.replace(/lokali-vendor-listing\.js.*$/, 'lokali-inquiry.js');
    s.defer = true;
    document.body.appendChild(s);
  }

  function onepageScrollTo(name) {
    var sec = document.getElementById('vl-op-sec-' + name);
    if (sec && sec.style.display !== 'none') sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function onepageSectionVisible(name, vis) {
    show(document.getElementById('vl-op-sec-' + name), vis);
    show(document.getElementById('vl-op-nav-' + name), vis);
    opNavSync();
  }

  // Phones get at most FOUR chips so the row never scrolls sideways (F 09-19;
  // Baymard flags sideways-scrolling tabs on phones). Past four, the chips whose
  // section is nearest the top anyway go first: Availability, then Meet.
  function isPhone() { return window.matchMedia('(max-width:767px)').matches; }
  function opNavSync() {
    var nav = document.getElementById('vl-op-nav');
    if (!nav) return;
    var phone = isPhone();
    var about = document.getElementById('vl-op-nav-about');
    if (about) about.textContent = phone ? 'About' : 'About the vendor';
    var as = $all('a', nav);
    as.forEach(function (a) { a.classList.remove('vl-nav-drop'); });
    if (!phone) return;
    var live = as.filter(function (a) { return a.style.display !== 'none' && a.id !== 'vl-op-nav-contact'; });
    ['vl-op-nav-availability', 'vl-op-nav-meet', 'vl-op-nav-showcase'].forEach(function (id) {
      if (live.length <= 4) return;
      var a = document.getElementById(id);
      if (a && live.indexOf(a) !== -1) { a.classList.add('vl-nav-drop'); live.splice(live.indexOf(a), 1); }
    });
  }

  // Phones (redesign 2026-09-19, F: "products first on phones"): the offer
  // comes first, then the person, then the contact card: Services, Products,
  // Meet the vendor, Get in touch. It was hero -> Meet -> card -> products,
  // which put the first product ~2,000px down. Desktop keeps Meet above the
  // jump links and the card in the sticky rail. Real DOM moves (not CSS order)
  // so reading and tab order match what is on screen.
  // The report link is about the vendor, not the About text: on desktop it
  // lives under the contact card in the rail, on phones (where the card sits
  // mid-page) at the end of About. Signed-in visitors only, as before.
  function placeReport() {
    if (!ONEPAGE) return;
    var r = document.querySelector('.vl-vreport');
    if (!r) return;
    var rail = document.querySelector('.vl-op-rail');
    var about = $('[data-vl-panel="about"]') || $('[data-vl-panel="reviews"]');
    // always LAST in the rail: the card may be re-homed there after us
    if (!isPhone() && rail) { if (r.parentNode !== rail || r.nextElementSibling) rail.appendChild(r); }
    else if (about && r.parentNode !== about) about.appendChild(r);
  }

  function placeOpCard() { placeOpCardInner(); placeReport(); } // report goes in AFTER the card is home
  function placeOpCardInner() {
    var card = document.querySelector('.vl-op-card');
    var rail = document.querySelector('.vl-op-rail');
    var main = document.querySelector('.vl-op-main');
    if (!card || !rail || !main) return;
    var meet = document.getElementById('vl-op-sec-meet');
    var nav = document.getElementById('vl-op-nav');
    if (isPhone()) {
      var offer = document.getElementById('vl-op-sec-products') || document.getElementById('vl-op-sec-services');
      if (!offer || offer.parentNode !== main) return;
      var after = offer;
      if (meet && meet.parentNode === main) {
        if (meet.previousElementSibling !== offer) main.insertBefore(meet, offer.nextSibling);
        after = meet;
      }
      if (card.previousElementSibling !== after) main.insertBefore(card, after.nextSibling);
    } else {
      if (card.parentNode !== rail) rail.appendChild(card);
      var navBar = nav && nav.parentNode && nav.parentNode.id === 'vl-op-navbar' ? nav.parentNode : null;
      if (meet && navBar && navBar.parentNode === main && meet.nextElementSibling !== navBar) main.insertBefore(meet, navBar);
    }
  }

  // Fixed bottom bar (mobile): proxies the REAL controls so lead tracking and
  // the inquiry modal behave identically. Call hides when the vendor has no
  // phone (synced from initContact via syncOpBar()).
  function buildOpBar() {
    var bar = ce('div'); bar.id = 'vl-op-bar';
    var msg = ce('button', 'vl-op-bar-msg');
    msg.type = 'button';
    msg.textContent = 'Send a message';
    msg.addEventListener('click', function () {
      var b = document.getElementById('lok-inq-btn');
      if (b) b.click();
    });
    // Real <button> (was an href-less <a>) so it's focusable + keyboard-fires;
    // the bar CSS already styles button and a alike.
    var call = ce('button', 'vl-op-bar-call');
    call.type = 'button';
    call.textContent = 'Call';
    call.addEventListener('click', function (ev) {
      ev.preventDefault();
      var c = document.getElementById('vl-ch-call');
      if (c && c.href) c.click(); // real anchor → tel: nav + lead event
    });
    bar.appendChild(msg); bar.appendChild(call);
    document.body.appendChild(bar);
  }
  function syncOpBar() {
    if (!ONEPAGE) return;
    var c = document.getElementById('vl-ch-call');
    show(document.querySelector('.vl-op-bar-call'), !!(c && c.style.display !== 'none' && c.getAttribute('href')));
    // no inquiry mount (script missing) → no message button either
    var msgBtn = document.querySelector('.vl-op-bar-msg');
    if (msgBtn && !document.getElementById('lok-inq-btn')) {
      // lokali-inquiry.js is injected dynamically and mounts off the
      // vendor-loaded event — a slow connection can beat a one-shot check, so
      // poll (~10s) before deciding the bar's primary CTA has nothing to proxy.
      var tries = 0;
      var iv = setInterval(function () {
        var has = !!document.getElementById('lok-inq-btn');
        if (has || ++tries >= 20) { clearInterval(iv); show(msgBtn, has); }
      }, 500);
    }
  }

  // Nav show/hide + active-link highlight, driven by ONE passive scroll
  // listener (deterministic everywhere — IO delivery proved unreliable live).
  // Reads the nav's own links each pass, so dynamically added sections
  // (Availability) join automatically.
  // The Webflow header flips to position:fixed only after scrolling (scroll
  // interaction), so its height is re-measured on every throttled scroll pass —
  // the sticky nav/rail/anchors read it via the --vl-op-top CSS var.
  function opSetTop() {
    var hdr = document.querySelector('.header-wrapper');
    var fixed = hdr && getComputedStyle(hdr).position === 'fixed';
    var top = fixed ? hdr.offsetHeight : 0;
    // #179: on phones the pinned search row is what sits at the top of the screen.
    var row2 = document.getElementById('lok-row2');
    if (row2 && getComputedStyle(row2).position === 'fixed') top = Math.max(top, Math.round(row2.getBoundingClientRect().bottom));
    document.documentElement.style.setProperty('--vl-op-top', top + 'px');
  }

  function initOpNavScroll(sentinel, nav) {
    var queued = false;
    function update() {
      queued = false;
      opSetTop();
      var navOn = sentinel.getBoundingClientRect().top < 0;
      var wasOn = nav.classList.contains('vl-op-nav-on');
      nav.classList.toggle('vl-op-nav-on', navOn);
      if (navOn && !wasOn) opNavFadeSync(nav); // fades computed 0 while hidden
      var mark = window.innerHeight * 0.35;
      var as = nav.querySelectorAll('a[id^="vl-op-nav-"]');
      var activeId = null;
      for (var i = 0; i < as.length; i++) {
        if (as[i].style.display === 'none') continue;
        var sec = document.getElementById(as[i].id.replace('vl-op-nav-', 'vl-op-sec-'));
        if (!sec || sec.style.display === 'none') continue;
        if (sec.getBoundingClientRect().top <= mark) activeId = as[i].id;
      }
      for (var j = 0; j < as.length; j++) as[j].classList.toggle('vl-op-active', as[j].id === activeId);
    }
    function onScroll() {
      if (queued) return;
      queued = true;
      setTimeout(update, 60);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
  }

  // ---- highlights (icon rows above Meet the vendor / Services) -----------
  // Rows come from real, verifiable flags only. The ★ Featured row from the
  // early mockup is intentionally absent (#86 removed the Featured badge).
  var OP_CHECK_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2E7D5B" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
  var ICON_BOLT = ASSET + '6a1d92f83a64390307583b8e_bolt-solid.png';
  var ICON_BULLHORN = ASSET + '6a1af53c6b8fa6046c223ce9_bullhorn-solid.png'; // = market "New this week" badge
  function opAddHighlight(row) {
    var main = document.querySelector('.vl-op-main');
    if (!main) return;
    var sec = document.getElementById('vl-op-sec-highlights');
    if (!sec) {
      sec = ce('section', 'vl-op-sec');
      sec.id = 'vl-op-sec-highlights';
      var hb = main.querySelector('.vl-hero');
      if (hb) main.insertBefore(sec, hb.nextSibling);
      else main.insertBefore(sec, main.firstChild);
    }
    var had = sec.querySelector('[data-hl="' + row.key + '"]');
    if (had) { // a later, better-worded row for the same fact replaces the copy
      if (row.replace) {
        had.querySelector('b').textContent = row.t; had.querySelector('span').textContent = row.s;
        var hi = had.querySelector('.vl-op-hl-ico'); // one icon family per card: the wording's own glyph comes with it
        if (hi && row.svg) { hi.innerHTML = row.svg; hi.style.color = row.color || ''; hi.style.background = row.bg || ''; } // static markup only
      }
      return;
    }
    var el = ce('div', 'vl-op-hl');
    el.setAttribute('data-hl', row.key);
    var ico = ce('div', 'vl-op-hl-ico');
    if (row.svg) ico.innerHTML = row.svg;            // static markup only
    else if (row.url) ico.appendChild(maskIcon(row.url, row.tint, 18));
    if (row.color) ico.style.color = row.color;
    if (row.bg) ico.style.background = row.bg; // tile tinted to its glyph (amber crown on cream, green on mint)
    var txt = ce('div');
    var b = ce('b'); b.textContent = row.t; txt.appendChild(b);
    var s = ce('span'); s.textContent = row.s; txt.appendChild(s);
    el.appendChild(ico); el.appendChild(txt);
    sec.appendChild(el);
  }
  // One open/close behaviour for every info popover: click or tap (never hover
  // only, which does nothing on touch), outside click and Esc close, focus
  // returns to the trigger.
  function opWirePop(btn, pop) {
    function set(open) { pop.classList.toggle('open', open); btn.setAttribute('aria-expanded', open ? 'true' : 'false'); }
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', pop.id);
    btn.addEventListener('click', function (ev) { ev.stopPropagation(); set(!pop.classList.contains('open')); });
    btn.addEventListener('keydown', function (ev) {
      if (btn.tagName !== 'BUTTON' && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); set(!pop.classList.contains('open')); }
    });
    document.addEventListener('click', function (ev) { if (!pop.contains(ev.target)) set(false); });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && pop.classList.contains('open')) { set(false); btn.focus(); } });
  }

  function mountFoundingInfo(v) {
    var pill = document.getElementById('vl-badge-founding');
    var row = pill && pill.closest ? pill.closest('.vl-badge-row') : null;
    if (!pill || !row || document.getElementById('vl-founding-pop')) return;
    var yr = v.created_at ? new Date(v.created_at).getFullYear() : null;
    var pop = ce('div', 'vl-op-pop'); pop.id = 'vl-founding-pop'; pop.setAttribute('role', 'note');
    var pb = ce('b'); pb.textContent = 'Founding vendor'; pop.appendChild(pb);
    pop.appendChild(document.createTextNode("One of Lokali's 50 founding vendors. Part of the Lokali community" + (yr ? ' since ' + yr : '') + '.'));
    pill.classList.add('vl-badge-info');
    pill.setAttribute('role', 'button'); pill.setAttribute('tabindex', '0');
    pill.setAttribute('aria-label', 'Founding vendor, what this means');
    var i = ce('span', 'vl-badge-i'); i.setAttribute('aria-hidden', 'true'); i.textContent = 'i';
    pill.appendChild(i);
    opWirePop(pill, pop);
    row.parentNode.insertBefore(pop, row.nextSibling);
  }

  // #263 (F 2026-11-24): "Nonprofit" pill beside Founding/Verified, set only by
  // Lokali (admin_set_nonprofit) after F checks the charity letter by hand. It
  // explains itself on tap like the Founding pill, and adds one glance-card row.
  var ICON_HEART = ASSET + '6a186b06cfcb6c4d6d1e1cf7_heart-regular.png';
  function mountNonprofitBadge(v) {
    if (!v || v.is_nonprofit !== true || document.getElementById('vl-badge-nonprofit')) return;
    var row = document.querySelector('.vl-badge-row');
    if (!row) {
      var nameRow = document.querySelector('.vl-name-row');
      if (!nameRow || !nameRow.parentNode) return;
      row = ce('div', 'vl-badge-row');
      nameRow.parentNode.insertBefore(row, nameRow.nextSibling);
    }
    var pill = ce('span', 'vl-badge vl-badge-nonprofit vl-badge-info');
    pill.id = 'vl-badge-nonprofit';
    pill.appendChild(maskIcon(ICON_HEART, '#17634A', 12));
    pill.appendChild(document.createTextNode('Nonprofit'));
    pill.setAttribute('role', 'button'); pill.setAttribute('tabindex', '0');
    pill.setAttribute('aria-label', 'Nonprofit, what this means');
    var i = ce('span', 'vl-badge-i'); i.setAttribute('aria-hidden', 'true'); i.textContent = 'i';
    pill.appendChild(i);
    row.appendChild(pill);
    var pop = ce('div', 'vl-op-pop'); pop.id = 'vl-nonprofit-pop'; pop.setAttribute('role', 'note');
    var pb = ce('b'); pb.textContent = 'Registered charity'; pop.appendChild(pb);
    pop.appendChild(document.createTextNode('A nonprofit. Lokali checked their charity paperwork.'));
    opWirePop(pill, pop);
    row.parentNode.insertBefore(pop, row.nextSibling);
  }

  function renderHighlights(v) {
    mountNonprofitBadge(v);
    if (v.is_nonprofit === true) {
      opAddHighlight({ key: 'nonprofit', url: ICON_HEART, tint: '#17634A', bg: '#E0F5EB', t: 'Registered charity', s: 'Lokali checked their charity paperwork' });
    }
    // F 2026-09-19: "Founding vendor" is said ONCE, by the pill beside the name
    // (it was also a glance-card cell and the first words of the Meet line:
    // three times on one screen). The pill explains itself on tap instead.
    if (v.is_founding_member) mountFoundingInfo(v);
    if (v.is_verified || v.identity_status === 'verified') {
      opAddHighlight({ key: 'verified', svg: OP_CHECK_SVG, t: 'ID checked', s: 'The owner\u2019s ID was checked by Lokali' });
    }
    // "New this week" — same bullhorn + green + 7-day window as The Market's
    // card badge / sidebar toggle (lokali-browse.js NEW_WINDOW_MS).
    var newT = v.created_at ? new Date(v.created_at).getTime() : 0;
    if (newT > 0 && (Date.now() - newT) < 7 * 24 * 60 * 60 * 1000) {
      opAddHighlight({ key: 'new', url: ICON_BULLHORN, tint: '#11744A', bg: '#E4F5EC', t: 'New this week', s: 'Just opened their storefront on The Market' });
    }
    // 'Books online' joins via watchAvailability() when the calendar mounts.
  }

  // ---- availability section adoption -------------------------------------
  // lokali-availability.js self-mounts (only for enabled Pro/Featured vendors)
  // into #lokali-availability or a self-made tab panel. In one-page mode,
  // adopt whatever it rendered into a proper stacked section with a heading +
  // nav link (before Reviews) + a "Books online" highlight row.
  function watchAvailability(main, nav) {
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      var el = document.getElementById('lokali-availability');
      if (el && el.children.length) {
        clearInterval(iv);
        if (document.getElementById('vl-op-sec-availability')) return;
        var sec = ce('section', 'vl-op-sec');
        sec.id = 'vl-op-sec-availability';
        var h = ce('h2', 'vl-op-h');
        h.textContent = 'Availability & hours';
        sec.appendChild(h);
        // adopt the widget (and drop any stray self-made tab panel wrapper)
        var strayPanel = el.closest ? el.closest('[data-vl-panel="availability"]') : null;
        sec.appendChild(el);
        if (strayPanel && strayPanel.parentNode && !strayPanel.children.length) strayPanel.parentNode.removeChild(strayPanel);
        var reviews = document.getElementById('vl-op-sec-reviews');
        if (reviews && reviews.parentNode === main) main.insertBefore(sec, reviews);
        else main.appendChild(sec);
        var a = ce('a');
        a.id = 'vl-op-nav-availability';
        a.href = '#vl-op-sec-availability';
        a.textContent = 'Availability';
        a.addEventListener('click', function (ev) { ev.preventDefault(); sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
        var revLink = document.getElementById('vl-op-nav-reviews');
        if (revLink && revLink.parentNode === nav) nav.insertBefore(a, revLink);
        else nav.appendChild(a);
        opNavFadeSync(nav);
        opNavSync();
        // "Books online" only when the widget actually rendered the booking
        // card (.av-booking = vendor has an external scheduling link). The
        // section also mounts for published HOURS alone, and until 2026-09-01
        // that lit this highlight too — an hours-only vendor (Pancha) was
        // claiming online booking with calendar-era copy for a flow retired
        // by #157.
        if (el.querySelector('.av-booking')) {
          opAddHighlight({ key: 'books', url: ICON_BOLT, tint: '#5F51B8', t: 'Books online', s: 'Book an appointment right from this page' });
        }
      } else if (tries > 40) {
        clearInterval(iv); // ~20s — vendor isn't on the availability feature
      }
    }, 500);
  }

  // ---- #166 neighbor referral card ----------------------------------------
  // One complementary vendor at the bottom of the storefront (after Reviews).
  // Fed by the anon RPC storefront_pairing(): the never-a-competitor gate
  // (active + unflagged + suggested-vendor-public + ZERO tag overlap) runs
  // INSIDE the definer on every call, so an empty payload here simply means
  // "render nothing" and the page ends normally. Owners of the host storefront
  // additionally get an i-icon: popover explaining the tag guarantee + the two
  // message boxes (suggest a pairing / flag as too close, which hides the
  // card instantly). Spec: docs/neighbor-referral-spec.md. Design: mockup
  // Variant A + A2 (F-approved 2026-09-01). All injected copy: PJS, no dark
  // surfaces, vendor-authored text via textContent only.
  // ---- trust strip (F 2026-09-17, shopper mockup C) --------------------------
  // One line under the hero with up to three EARNED segments, each with a plain
  // explanation: "Verified person" (the owner passed Stripe Identity; people,
  // never businesses), "Reviews from real contacts only" (the vendor has at
  // least one public recommendation; the gate itself is fn_reviews.sql) and
  // "Replies within a day" (vendor_trust_stats: >= 5 replies in 90 days with a
  // median under 24h; a flag, never a duration). Nothing earned = no strip.
  // Phones (F: collapsed): the three titles on one line + a "Why trust this?"
  // toggle that opens the explanations. The Verified highlight row below the
  // hero is hidden while the strip shows it, so the fact is not stated twice.
  var TRUST_SVG = {
    id:      '<svg viewBox="0 0 576 512" aria-hidden="true"><path fill="currentColor" d="M0 96l576 0c0-35.3-28.7-64-64-64L64 32C28.7 32 0 60.7 0 96zm0 32L0 416c0 35.3 28.7 64 64 64l448 0c35.3 0 64-28.7 64-64l0-288L0 128zM64 405.3c0-29.5 23.9-53.3 53.3-53.3l117.3 0c29.5 0 53.3 23.9 53.3 53.3c0 5.9-4.8 10.7-10.7 10.7L74.7 416c-5.9 0-10.7-4.8-10.7-10.7zM176 192a64 64 0 1 1 0 128 64 64 0 1 1 0-128zm176 16c0-8.8 7.2-16 16-16l128 0c8.8 0 16 7.2 16 16s-7.2 16-16 16l-128 0c-8.8 0-16-7.2-16-16zm0 64c0-8.8 7.2-16 16-16l128 0c8.8 0 16 7.2 16 16s-7.2 16-16 16l-128 0c-8.8 0-16-7.2-16-16zm0 64c0-8.8 7.2-16 16-16l128 0c8.8 0 16 7.2 16 16s-7.2 16-16 16l-128 0c-8.8 0-16-7.2-16-16z"/></svg>',
    comment: '<svg viewBox="0 0 512 512" aria-hidden="true"><path fill="currentColor" d="M512 240c0 114.9-114.6 208-256 208c-37.1 0-72.3-6.4-104.1-17.9c-11.9 8.7-31.3 20.6-54.3 30.6C73.6 471.1 44.7 480 16 480c-6.5 0-12.3-3.9-14.8-9.9c-2.5-6-1.1-12.8 3.4-17.4c0 0 0 0 0 0s0 0 0 0s0 0 0 0c0 0 0 0 0 0l.3-.3c.3-.3 .7-.7 1.3-1.4c1.1-1.2 2.8-3.1 4.9-5.7c4.1-5 9.6-12.4 15.2-21.6c10-16.6 19.5-38.4 21.4-62.9C17.7 326.8 0 285.1 0 240C0 125.1 114.6 32 256 32s256 93.1 256 208z"/></svg>',
    clock:   '<svg viewBox="0 0 512 512" aria-hidden="true"><path fill="currentColor" d="M256 0a256 256 0 1 1 0 512A256 256 0 1 1 256 0zM232 120V256c0 8 4 15.5 10.7 20l96 64c11 7.4 25.9 4.4 33.3-6.7s4.4-25.9-6.7-33.3L280 243.2V120c0-13.3-10.7-24-24-24s-24 10.7-24 24z"/></svg>'
  };
  function injectTrustStyles() {
    if (document.getElementById('vl-trust-styles')) return;
    var st = ce('style');
    st.id = 'vl-trust-styles';
    st.textContent = [
      '.vl-trust{font-family:"Plus Jakarta Sans",sans-serif;margin:14px 0 4px;padding:14px 16px;background:#F7F6FC;border:1px solid #EEEDF6;border-radius:14px;}',
      '.vl-trust-line{display:none;align-items:center;justify-content:space-between;gap:10px;}',
      '.vl-trust-sum{font-size:13px;font-weight:600;color:#1A1829;line-height:1.4;min-width:0;}',
      '.vl-trust-sum .dot{color:#B9B5CC;margin:0 5px;}',
      '.vl-trust-why{font:600 12.5px/1.2 "Plus Jakarta Sans",sans-serif;color:#6002EE;background:none;border:0;padding:6px 0;cursor:pointer;white-space:nowrap;min-height:44px;}',
      '.vl-trust-cells{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;}',
      '.vl-trust-cell{display:flex;gap:11px;align-items:flex-start;min-width:0;}',
      '.vl-trust-ico{width:36px;height:36px;border-radius:10px;background:#EFE5FD;color:#6002EE;display:inline-flex;align-items:center;justify-content:center;flex:none;}',
      '.vl-trust-ico svg{width:16px;height:16px;}',
      '.vl-trust-t{display:block;font-size:13.5px;font-weight:700;color:#1A1829;line-height:1.3;}',
      '.vl-trust-s{display:block;font-size:12.5px;line-height:1.45;color:#4A4761;margin-top:2px;}',
      '@media (max-width:767px){',
      '.vl-trust{padding:10px 14px;}',
      '.vl-trust-line{display:flex;}',
      '.vl-trust-cells{display:none;grid-template-columns:minmax(0,1fr);gap:12px;padding-top:12px;margin-top:10px;border-top:1px solid #EEEDF6;}',
      '.vl-trust.open .vl-trust-cells{display:grid;}',
      '}'
    ].join('');
    document.head.appendChild(st);
  }
  function loadTrust(vid, v) {
    if (!ONEPAGE || vid == null) return;
    var api = window.LokaliAPI && window.LokaliAPI.vendors;
    if (!api || typeof api.trustStats !== 'function') return; // stale cached adapter: no-op
    api.trustStats([vid]).then(function (res) {
      var map = res && res.data && res.data.stats;
      var t = (map && map[String(vid)]) || null;
      renderTrustStrip(v, t);
    }).catch(function () {});
  }
  function renderTrustStrip(v, t) {
    if (document.getElementById('vl-trust')) return;
    var main = document.querySelector('.vl-op-main');
    var hero = main && main.querySelector('.vl-hero');
    if (!main || !hero) return;
    var segs = [];
    var verified = !!(v && (v.is_verified || v.identity_status === 'verified'));
    var owner = String((v && v.owner_name) || '').trim().split(/\s+/)[0] || '';
    if (verified) segs.push({ k: 'verified', ico: 'id', t: 'Verified person',
      s: (owner || 'The owner') + ' confirmed their identity with a government ID. Lokali verifies people, not businesses.' });
    // "Reviews from real contacts only" left the strip 2026-09-19 (F): it is an
    // info button beside the Reviews heading now (mountReviewsInfo).
    if (t && t.reply_fast === true) segs.push({ k: 'reply', ico: 'clock', t: 'Replies within a day',
      s: 'Median first reply over the last 90 days. Shown once a vendor has answered five inquiries.' });
    if (!segs.length) return;
    injectTrustStyles();
    var sec = ce('div', 'vl-trust'); sec.id = 'vl-trust';
    sec.setAttribute('aria-label', 'Why you can trust this storefront');
    // phone line: titles + Why trust this? toggle
    var line = ce('div', 'vl-trust-line');
    var sum = ce('div', 'vl-trust-sum');
    segs.forEach(function (sg, i) {
      if (i) { var d = ce('span', 'dot'); d.textContent = '·'; sum.appendChild(d); }
      sum.appendChild(document.createTextNode(sg.t));
    });
    var why = ce('button', 'vl-trust-why'); why.type = 'button'; why.textContent = 'Why trust this?';
    why.setAttribute('aria-expanded', 'false'); why.setAttribute('aria-controls', 'vl-trust-cells');
    why.addEventListener('click', function () {
      var open = sec.classList.toggle('open');
      why.setAttribute('aria-expanded', open ? 'true' : 'false');
      why.textContent = open ? 'Hide' : 'Why trust this?';
    });
    line.appendChild(sum); line.appendChild(why); sec.appendChild(line);
    var cells = ce('div', 'vl-trust-cells'); cells.id = 'vl-trust-cells';
    segs.forEach(function (sg) {
      var c = ce('div', 'vl-trust-cell'); c.setAttribute('data-trust', sg.k);
      var ic = ce('span', 'vl-trust-ico'); ic.innerHTML = TRUST_SVG[sg.ico]; // static markup only
      var tx = ce('div');
      var tt = ce('b', 'vl-trust-t'); tt.textContent = sg.t; tx.appendChild(tt);
      var ss = ce('span', 'vl-trust-s'); ss.textContent = sg.s; tx.appendChild(ss);
      c.appendChild(ic); c.appendChild(tx); cells.appendChild(c);
    });
    sec.appendChild(cells);
    main.insertBefore(sec, hero.nextSibling);
    // Desktop shows the same segments as cells of the "at a glance" card (the
    // strip is phone-only in CSS); on phones the strip wins and html.vl-has-trust
    // hides those two cells, so neither size states a fact twice.
    document.documentElement.classList.add('vl-has-trust');
    segs.forEach(function (sg) {
      opAddHighlight({ key: sg.k, svg: TRUST_SVG[sg.ico], color: '#6002EE', bg: '#EFE5FD', t: sg.t, s: sg.s, replace: true });
    });
  }

  var _pairOwnerVid = null;   // set by markPairingOwner() (vendors.me() match)
  var _pairSec = null;        // rendered section, so a late owner mark can mount the i
  var _pairVid = null;

  function injectPairStyles() {
    if (document.getElementById('vl-pair-styles')) return;
    var st = ce('style');
    st.id = 'vl-pair-styles';
    st.textContent = [
      '.vl-pair-sec{font-family:"Plus Jakarta Sans",sans-serif;margin:26px 0 8px;padding:26px 0 6px;border-top:1px solid #EEE9F5;}',
      '.vl-pair-eyebrow{font-size:10.5px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:#9A6B00;}',
      '.vl-pair-h{font-size:17px;font-weight:700;color:#231d3f;margin:6px 0 14px;font-family:inherit;}',
      // Solid soft violet — F retired the violet-to-orange gradient 2026-09-01.
      '.vl-pair-card{display:flex;gap:16px;align-items:center;flex-wrap:wrap;background:#F6F0FF;border:1px solid #E4DAF6;border-radius:14px;padding:18px 20px;}',
      '.vl-pair-ava{width:64px;height:64px;border-radius:50%;object-fit:cover;flex:0 0 auto;border:2.5px solid #fff;box-shadow:0 3px 10px rgba(51,48,74,.14);}',
      '.vl-pair-ava-mark{width:64px;height:64px;border-radius:50%;flex:0 0 auto;display:flex;align-items:center;justify-content:center;background:#F9E7DC;color:#B85C2B;font-weight:700;font-size:22px;border:2.5px solid #fff;box-shadow:0 3px 10px rgba(51,48,74,.14);}',
      '.vl-pair-who{flex:1 1 240px;min-width:0;}',
      '.vl-pair-name{font-weight:700;font-size:15.5px;color:#231d3f;}',
      '.vl-pair-biz{font-weight:600;font-size:13px;color:#6002EE;}',
      '.vl-pair-why{font-size:13px;color:#6C6880;margin-top:5px;line-height:1.5;}',
      '.vl-pair-cta{display:inline-block;background:#FFFDFB;color:#6002EE;border:1.5px solid #6002EE;font-weight:700;font-size:13px;border-radius:100px;padding:10px 20px;text-decoration:none;white-space:nowrap;font-family:inherit;}',
      '.vl-pair-note{font-size:11px;color:#A9A4BC;margin-top:10px;}',
      '.vl-pair-i{display:inline-flex;align-items:center;justify-content:center;width:17px;height:17px;border-radius:50%;border:1.5px solid #A9A4BC;color:#6C6880;font-size:10.5px;font-weight:700;vertical-align:2px;margin-left:7px;cursor:pointer;background:none;padding:0;font-family:inherit;}',
      '.vl-pair-popwrap{position:relative;display:inline-block;}',
      '.vl-pair-pop{position:absolute;left:0;top:26px;z-index:60;width:min(330px,84vw);background:#fff;border:1px solid #EEE9F5;border-radius:12px;box-shadow:0 12px 34px rgba(51,48,74,.16);padding:14px 16px;font-size:12.5px;line-height:1.55;color:#6C6880;font-weight:400;text-transform:none;letter-spacing:0;}',
      '.vl-pair-pop b{color:#231d3f;display:block;margin-bottom:4px;font-size:13px;}',
      '.vl-pair-pop a,.vl-pair-pop button.vl-pair-link{color:#6002EE;font-weight:700;text-decoration:none;background:none;border:none;padding:0;cursor:pointer;font:inherit;font-weight:700;}',
      '.vl-pair-box{margin-top:9px;display:none;}',
      '.vl-pair-box.on{display:block;}',
      '.vl-pair-box textarea{width:100%;box-sizing:border-box;min-height:64px;border:1px solid #E4DAF6;border-radius:8px;padding:8px 10px;font:400 12.5px/1.5 "Plus Jakarta Sans",sans-serif;color:#33304A;resize:vertical;}',
      '.vl-pair-box .vl-pair-send{margin-top:7px;background:#6002EE;color:#fff;border:none;border-radius:100px;font:700 12px/1 "Plus Jakarta Sans",sans-serif;padding:8px 16px;cursor:pointer;}',
      '.vl-pair-flagrow{display:block;margin-top:10px;padding-top:10px;border-top:1px solid #EEE9F5;}'
    ].join('');
    (document.head || document.documentElement).appendChild(st);
  }

  function loadPairing(vid) {
    if (!ONEPAGE || vid == null) return;
    var S = window.LokaliSupabaseAPI;
    if (!S || !S.pairings || !S.pairings.get) return; // stale cached client: no-op
    S.pairings.get(vid).then(function (res) {
      var d = res && res.data;
      if ((res && res.error) || !d || d.ok !== true || !d.slug) return;
      renderPairing(vid, d);
    }).catch(function () {});
  }

  function renderPairing(vid, d) {
    if (document.getElementById('vl-pair-sec')) return;
    var main = document.querySelector('.vl-op-main');
    if (!main) return;
    injectPairStyles();

    var sec = ce('section', 'vl-pair-sec');
    sec.id = 'vl-pair-sec';
    var eb = ce('div', 'vl-pair-eyebrow'); eb.textContent = 'Keep it local';
    sec.appendChild(eb);
    var h = ce('div', 'vl-pair-h vl-pair-popwrap');
    h.appendChild(document.createTextNode('Neighbors work together'));
    sec.appendChild(h);

    var card = ce('div', 'vl-pair-card');
    var avaUrl = String(d.owner_photo || d.profile_photo || '').trim();
    if (avaUrl) {
      var ava = ce('img', 'vl-pair-ava');
      ava.alt = '';
      var avaPos = String(d.owner_photo || '').trim() ? focusPos(d.owner_focus_x, d.owner_focus_y) : focusPos(d.profile_focus_x, d.profile_focus_y);
      if (avaPos) ava.style.objectPosition = avaPos; // focal point (F 2026-11-21)
      imgSet(ava, avaUrl, 240); // CLEAN-P23 — before the error handler below
      ava.addEventListener('error', function () {
        var m = ce('div', 'vl-pair-ava-mark');
        m.textContent = String(d.owner_name || d.business_name || 'L').trim().charAt(0).toUpperCase();
        if (ava.parentNode) ava.parentNode.replaceChild(m, ava);
      });
      card.appendChild(ava);
    } else {
      var mark = ce('div', 'vl-pair-ava-mark');
      mark.textContent = String(d.owner_name || d.business_name || 'L').trim().charAt(0).toUpperCase();
      card.appendChild(mark);
    }
    var who = ce('div', 'vl-pair-who');
    var nm = ce('div', 'vl-pair-name');
    nm.textContent = d.owner_name || d.business_name;
    who.appendChild(nm);
    if (d.owner_name) {
      var biz = ce('div', 'vl-pair-biz');
      biz.textContent = d.business_name || '';
      who.appendChild(biz);
    }
    var why = ce('div', 'vl-pair-why');
    why.textContent = d.why || '';
    who.appendChild(why);
    card.appendChild(who);
    var cta = ce('a', 'vl-pair-cta');
    cta.textContent = 'Visit storefront';
    cta.href = '/' + encodeURIComponent(String(d.slug));
    card.appendChild(cta);
    sec.appendChild(card);

    var note = ce('div', 'vl-pair-note');
    note.textContent = 'Paired by Lokali.';
    sec.appendChild(note);

    main.appendChild(sec);
    _pairSec = sec; _pairVid = vid;
    if (_pairOwnerVid != null && Number(_pairOwnerVid) === Number(vid)) mountPairOwnerUi(vid, sec);
  }

  // Called from the same vendors.me() match that shows the owner bar (#80).
  function markPairingOwner(vid) {
    _pairOwnerVid = vid;
    if (_pairSec && Number(_pairVid) === Number(vid)) mountPairOwnerUi(vid, _pairSec);
  }

  function mountPairOwnerUi(vid, sec) {
    var h = sec.querySelector('.vl-pair-h');
    if (!h || h.querySelector('.vl-pair-i')) return;
    var S = window.LokaliSupabaseAPI;
    if (!S || !S.pairings) return;

    var btn = ce('button', 'vl-pair-i');
    btn.type = 'button';
    btn.textContent = 'i';
    btn.setAttribute('aria-label', 'How pairing works');
    h.appendChild(btn);

    var pop = ce('div', 'vl-pair-pop');
    pop.hidden = true;
    var b = ce('b'); b.textContent = 'How pairing works';
    pop.appendChild(b);
    pop.appendChild(document.createTextNode(
      'Lokali pairs your storefront with one neighbor whose work complements yours. ' +
      'Pairings are matched by tags: a vendor who shares any of your tags can never ' +
      'appear here, so this space is never given to a competitor. Have a neighbor in mind? '));
    var tellLink = ce('button', 'vl-pair-link');
    tellLink.type = 'button';
    tellLink.textContent = 'Tell us.';
    pop.appendChild(tellLink);

    // suggest box (message required: the suggestion IS the message)
    var tellBox = ce('div', 'vl-pair-box');
    var tellTa = document.createElement('textarea');
    tellTa.placeholder = 'Which neighbor would you pair with, and why?';
    tellTa.maxLength = 1000;
    var tellSend = ce('button', 'vl-pair-send');
    tellSend.type = 'button';
    tellSend.textContent = 'Send suggestion';
    tellBox.appendChild(tellTa); tellBox.appendChild(tellSend);
    pop.appendChild(tellBox);
    tellLink.addEventListener('click', function () { tellBox.classList.add('on'); tellTa.focus(); });
    tellSend.addEventListener('click', function () {
      var msg = String(tellTa.value || '').trim();
      if (!msg) { tellTa.focus(); return; }
      tellSend.disabled = true; tellSend.textContent = 'Sending…';
      S.pairings.suggest(vid, msg).then(function (res) {
        var ok = res && res.data && res.data.ok === true;
        tellSend.textContent = ok ? 'Thanks, we got it.' : 'Try again';
        if (!ok) tellSend.disabled = false; else tellTa.value = '';
      }).catch(function () { tellSend.disabled = false; tellSend.textContent = 'Try again'; });
    });

    // flag row (reason REQUIRED — F 2026-09-01: "if you're going to flag it,
    // you better tell us why"; a bare flag would just be a lazy opt-out
    // button, and the reason is exactly what re-pairing needs)
    var flagRow = ce('span', 'vl-pair-flagrow');
    flagRow.appendChild(document.createTextNode('Feels too close to what you offer? '));
    var flagLink = ce('button', 'vl-pair-link');
    flagLink.type = 'button';
    flagLink.textContent = 'Flag this pairing.';
    flagRow.appendChild(flagLink);
    pop.appendChild(flagRow);
    var flagBox = ce('div', 'vl-pair-box');
    var flagTa = document.createElement('textarea');
    flagTa.placeholder = 'What feels too close? We use this to pick a better pairing.';
    flagTa.maxLength = 1000;
    var flagSend = ce('button', 'vl-pair-send');
    flagSend.type = 'button';
    flagSend.textContent = 'Flag pairing';
    flagBox.appendChild(flagTa); flagBox.appendChild(flagSend);
    pop.appendChild(flagBox);
    flagLink.addEventListener('click', function () { flagBox.classList.add('on'); flagTa.focus(); });
    flagSend.addEventListener('click', function () {
      var msg = String(flagTa.value || '').trim();
      if (!msg) { flagTa.focus(); return; }
      flagSend.disabled = true; flagSend.textContent = 'Flagging…';
      S.pairings.flag(vid, msg).then(function (res) {
        var ok = res && res.data && res.data.ok === true;
        if (!ok) { flagSend.disabled = false; flagSend.textContent = 'Try again'; return; }
        // Instant relief: swap the whole section for the confirmation.
        sec.innerHTML = '';
        var done = ce('div', 'vl-pair-note');
        done.style.fontSize = '13px';
        done.textContent = 'Done. The pairing is off your page and we will pick a better one.';
        sec.appendChild(done);
      }).catch(function () { flagSend.disabled = false; flagSend.textContent = 'Try again'; });
    });

    h.appendChild(pop);
    btn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      pop.hidden = !pop.hidden;
    });
    document.addEventListener('click', function (ev) {
      if (!pop.hidden && !pop.contains(ev.target) && ev.target !== btn) pop.hidden = true;
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') pop.hidden = true;
    });
  }

  // ---- marketing tools: rotating promo CTA + Showcase of the week ---------
  // Fed by the anon RPC marketing_current() (server-side weekly rotation,
  // Monday/Central). The RPC returns {} unless the vendor is live AND entitled
  // (cta = Pro+Featured, showcase = Featured), so there is deliberately NO
  // client-side plan check here. Onepage mode only; the vendor manages the
  // queues on /vendor-dashboard/marketing.
  function loadMarketing(vid) {
    if (!ONEPAGE || vid == null) return;
    if (!(window.LokaliAPI && window.LokaliAPI.marketing)) return;
    window.LokaliAPI.marketing.current(vid).then(function (res) {
      var d = (res && res.data) || {};
      if (d.cta && d.cta.title) renderMarketingCta(d.cta);
      // 2026-11-24 (F 'Yes, hide it'): Showcase of the week RETIRED; Events does
      // that job now. renderShowcase stays unused; the data stays in the database.
    }).catch(function () {});
  }

  // Outbound attribution (F 2026-10-06): every link that sends a shopper to
  // the vendor's OWN site (Buy, Visit website, Book now, website chip, promo /
  // Showcase links) carries utm_source=lokali so the vendor sees Lokali as a
  // referrer in their Etsy / Shopify / Squarespace / GA analytics. Social
  // profile hosts are left untouched (no analytics there; a querystring on a
  // profile URL only looks odd). A URL that already carries utm_source is left
  // alone. Returns the href to set; never throws, falls back to the input.
  var UTM_SKIP_HOSTS = ['instagram.com', 'facebook.com', 'linkedin.com', 'tiktok.com', 'x.com', 'twitter.com', 'youtube.com', 'threads.net'];
  function lkOutboundHref(href, campaign) {
    try {
      var u = new URL(String(href));
      if (u.protocol !== 'https:') return href;
      var host = u.hostname.replace(/^www\./, '').toLowerCase();
      for (var i = 0; i < UTM_SKIP_HOSTS.length; i++) {
        var k = UTM_SKIP_HOSTS[i];
        if (host === k || host.slice(-(k.length + 1)) === '.' + k) return href;
      }
      if (u.searchParams.has('utm_source')) return href;
      u.searchParams.set('utm_source', 'lokali');
      u.searchParams.set('utm_medium', 'referral');
      u.searchParams.set('utm_campaign', campaign || 'storefront');
      return u.href;
    } catch (e) { return href; }
  }
  // Belt to the DB's braces (marketing_entries_url_https): never let a
  // non-https value become an href, whatever the row history.
  function mktSafeUrl(u) {
    return (typeof u === 'string' && /^https:\/\//i.test(u)) ? u : null;
  }

  function renderMarketingCta(cta) {
    var card = document.querySelector('.vl-op-card');
    if (!card || document.getElementById('vl-mkt-cta')) return;
    var el;
    cta.url = mktSafeUrl(cta.url);
    if (cta.url) {
      el = ce('a', 'vl-mkt-cta');
      el.href = lkOutboundHref(cta.url, 'promo');
      el.target = '_blank';
      el.rel = 'noopener';
    } else {
      // No link -> the button is a conversation starter: open the inquiry
      // modal (same proxy the mobile op-bar uses).
      el = ce('button', 'vl-mkt-cta');
      el.type = 'button';
      el.addEventListener('click', function () {
        var b = document.getElementById('lok-inq-btn');
        if (b) b.click();
      });
    }
    el.id = 'vl-mkt-cta';
    el.textContent = cta.title;
    trackChannel(el, 'cta');
    var lead = card.querySelector('.vl-op-card-lead');
    if (lead && lead.nextSibling) card.insertBefore(el, lead.nextSibling);
    else card.insertBefore(el, card.firstChild);
  }

  // ── Followers: vendor updates on the storefront (patch_vendor_posts.sql) ─────
  // "Where to find me" (upcoming stops, weekly repeats rolled forward, next 14
  // days) plus the latest non-where update from the last 30 days. Renders
  // NOTHING when the vendor has posted nothing current: no empty card. Saving the
  // vendor is what subscribes a customer to the weekly email, so the card says so
  // and its button drives the existing Save button (no second save path).
  var UPD_LABEL = { 'new': 'New', orders: 'Orders open', soldout: 'Sold out' };
  function updNext(p, now) {
    var t = Date.parse(p.starts_at);
    if (!isFinite(t)) return null;
    if (p.repeats_weekly && t < now) t += Math.ceil((now - t) / 604800000) * 604800000;
    return t;
  }
  function updWhen(p, start) {
    var d = new Date(start);
    var day = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    var tm = function (ms) { return new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(':00', ''); };
    var out = day + ', ' + tm(start);
    var dur = p.ends_at ? Date.parse(p.ends_at) - Date.parse(p.starts_at) : NaN;
    if (isFinite(dur) && dur > 0) out += ' to ' + tm(start + dur);
    return out + (p.repeats_weekly ? ' · every week' : '');
  }
  function injectUpdateStyles() {
    if (document.getElementById('vl-upd-styles')) return;
    var F = '"Plus Jakarta Sans",sans-serif';
    var st = document.createElement('style'); st.id = 'vl-upd-styles';
    st.textContent = [
      '.vl-upd{background:#fff;border:1px solid #DEDAEE;border-radius:16px;padding:18px;font-family:' + F + ';}',
      '.vl-upd-stop{display:flex;gap:12px;align-items:center;padding:10px 0;border-top:1px solid #EEEDF6;}',
      '.vl-upd-stop:first-child{border-top:0;padding-top:0;}',
      '.vl-upd-date{flex:none;width:48px;border-radius:12px;background:#F3EBFF;color:#6002EE;text-align:center;padding:6px 0;line-height:1.1;}',
      '.vl-upd-date b{display:block;font:700 17px/1.1 ' + F + ';}',
      '.vl-upd-date span{font:700 10.5px/1 ' + F + ';letter-spacing:.06em;text-transform:uppercase;}',
      '.vl-upd-place{font:700 14.5px/1.35 ' + F + ';color:#1A1829;}',
      '.vl-upd-sub{font:500 13px/1.45 ' + F + ';color:#6B6880;margin-top:2px;}',
      '.vl-upd-note{background:#E9F5EC;border:1px solid #C6E3CE;border-radius:12px;padding:11px 13px;margin-top:12px;font:500 14px/1.5 ' + F + ';color:#1F5A37;overflow-wrap:anywhere;}',
      '.vl-upd-note.vl-upd-out{background:#F4F3F8;border-color:#DEDAEE;color:#4A4760;}',
      '.vl-upd-note b{display:block;font:700 11px/1.2 ' + F + ';letter-spacing:.06em;text-transform:uppercase;margin-bottom:3px;}',
      '.vl-upd-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:14px;}',
      '.vl-upd-hint{font:500 12.5px/1.45 ' + F + ';color:#6B6880;flex:1 1 200px;}',
      '.vl-upd-save{font:700 13.5px/1 ' + F + ';background:#F3EBFF;color:#6002EE;border:0;border-radius:999px;padding:11px 16px;min-height:44px;cursor:pointer;}',
      '.vl-upd-save:focus-visible{outline:3px solid #C9B3FA;outline-offset:2px;}'
    ].join('\n');
    document.head.appendChild(st);
  }
  function renderUpdates(vendorId, vendorName) {
    var SB = window.LokaliSupabaseAPI;
    if (!SB || !SB.posts || typeof SB.posts.forVendor !== 'function') return; // absent until the client tag
    SB.posts.forVendor(vendorId, 20).then(function (res) {
      var rows = (res && Array.isArray(res.data)) ? res.data : [];
      var main = document.querySelector('.vl-op-main');
      if (!rows.length || !main || document.getElementById('vl-op-sec-updates')) return;
      var now = Date.now();
      var stops = [];
      rows.forEach(function (p) {
        if (p.kind !== 'where') return;
        var n = updNext(p, now - 3 * 3600000);
        if (n != null && n < now + 14 * 86400000 && n >= now - 3 * 3600000) stops.push({ p: p, at: n });
      });
      stops.sort(function (a, b) { return a.at - b.at; });
      stops = stops.slice(0, 4);
      var note = null;
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].kind !== 'where' && (now - Date.parse(rows[i].created_at)) < 30 * 86400000) { note = rows[i]; break; }
      }
      if (!stops.length && !note) return;

      injectUpdateStyles();
      var sec = ce('section', 'vl-op-sec'); sec.id = 'vl-op-sec-updates';
      var h = ce('h2', 'vl-op-h'); h.textContent = stops.length ? 'Where to find ' + (vendorName || 'them') : 'Latest update';
      sec.appendChild(h);
      var card = ce('div', 'vl-upd');
      stops.forEach(function (s) {
        var row = ce('div', 'vl-upd-stop');
        var d = new Date(s.at);
        var date = ce('div', 'vl-upd-date');
        var wk = ce('span'); wk.textContent = d.toLocaleDateString('en-US', { weekday: 'short' });
        var dn = ce('b'); dn.textContent = String(d.getDate());
        date.appendChild(wk); date.appendChild(dn);
        var txt = ce('div');
        var pl = ce('div', 'vl-upd-place'); pl.textContent = s.p.place || '';
        var sub = ce('div', 'vl-upd-sub'); sub.textContent = updWhen(s.p, s.at) + (s.p.body ? ' · ' + s.p.body : '');
        txt.appendChild(pl); txt.appendChild(sub);
        row.appendChild(date); row.appendChild(txt);
        card.appendChild(row);
      });
      if (note) {
        var nb = ce('div', 'vl-upd-note' + (note.kind === 'soldout' ? ' vl-upd-out' : '')); // green reads as 'available', so Sold out stays neutral
        var lab = ce('b'); lab.textContent = UPD_LABEL[note.kind] || 'Update';
        nb.appendChild(lab);
        nb.appendChild(document.createTextNode(note.body || ''));
        card.appendChild(nb);
      }
      var saveBtn = document.getElementById('vl-save');
      if (saveBtn) {
        var foot = ce('div', 'vl-upd-foot');
        var hint = ce('span', 'vl-upd-hint');
        hint.textContent = 'Follow ' + (vendorName || 'this vendor') + ' and their updates arrive in one weekly email. You can turn the email off any time.';
        var sv = ce('button', 'vl-upd-save'); sv.type = 'button'; sv.textContent = 'Follow';
        var sync = function () { sv.style.display = /vl-save-on/.test(saveBtn.className) ? 'none' : ''; };
        sv.addEventListener('click', function () { saveBtn.click(); setTimeout(sync, 1500); });
        window.addEventListener('lokali:favorites-synced', sync);
        sync(); setTimeout(sync, 2500);
        foot.appendChild(hint); foot.appendChild(sv);
        card.appendChild(foot);
      }
      sec.appendChild(card);
      // Lead the column, right below the jump links (same slot logic as the showcase).
      var nav = document.getElementById('vl-op-nav');
      var navBar = nav && nav.parentNode && nav.parentNode.id === 'vl-op-navbar' ? nav.parentNode : null;
      var first = (navBar && navBar.parentNode === main) ? navBar.nextSibling : main.querySelector('.vl-op-sec');
      if (first) main.insertBefore(sec, first); else main.appendChild(sec);
      if (nav && !document.getElementById('vl-op-nav-updates')) {
        var link = ce('a'); link.id = 'vl-op-nav-updates'; link.href = '#vl-op-sec-updates';
        link.textContent = stops.length ? 'Find them' : 'Update';
        link.addEventListener('click', function (ev) { ev.preventDefault(); sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
        nav.insertBefore(link, nav.firstChild);
        opNavFadeSync(nav); opNavSync();
      }
    }).catch(function () {});
  }

  function renderShowcase(s) {
    var main = document.querySelector('.vl-op-main');
    var nav = document.getElementById('vl-op-nav');
    if (!main || document.getElementById('vl-op-sec-showcase')) return;
    var sec = ce('section', 'vl-op-sec');
    sec.id = 'vl-op-sec-showcase';
    var h = ce('h2', 'vl-op-h');
    h.textContent = 'Showcase of the week';
    sec.appendChild(h);
    var wrap = ce('div', 'vl-mkt-show');
    if (s.image_url) {
      var img = ce('img', 'vl-mkt-show-img');
      img.src = s.image_url;
      // #149c: vendor-chosen focal point from marketing_current(); absent =
      // center (older entries, or the SQL not applied — either way safe).
      if (s.image_focus_x != null && s.image_focus_y != null) {
        img.style.objectPosition = s.image_focus_x + '% ' + s.image_focus_y + '%';
      }
      img.alt = ((window.LOKALI_LOADED_VENDOR && window.LOKALI_LOADED_VENDOR.name) || 'Vendor') + ', showcase of the week';
      img.loading = 'lazy';
      wrap.appendChild(img);
    }
    var t = ce('p', 'vl-mkt-show-t');
    t.textContent = s.title;
    wrap.appendChild(t);
    if (s.body) {
      var b = ce('p', 'vl-mkt-show-b');
      b.textContent = s.body;
      wrap.appendChild(b);
    }
    s.url = mktSafeUrl(s.url);
    if (s.url) {
      var a = ce('a', 'vl-mkt-show-link');
      a.href = lkOutboundHref(s.url, 'showcase');
      a.target = '_blank';
      a.rel = 'noopener';
      a.textContent = s.link_label || 'Take a look';
      trackChannel(a, 'showcase');
      wrap.appendChild(a);
    }
    sec.appendChild(wrap);
    // Lead the page: first stacked section, ahead of Services (the requesting
    // vendor's use case — this week's listing should open the storefront).
    // Redesign 2026-09-19: "first" now means first BELOW the jump links; the
    // glance card and the Meet row above them are .vl-op-sec too.
    var navBar = nav && nav.parentNode && nav.parentNode.id === 'vl-op-navbar' ? nav.parentNode : null;
    var first = (navBar && navBar.parentNode === main) ? navBar.nextSibling : main.querySelector('.vl-op-sec');
    if (first) main.insertBefore(sec, first);
    else main.appendChild(sec);
    if (nav) {
      var link = ce('a');
      link.id = 'vl-op-nav-showcase';
      link.href = '#vl-op-sec-showcase';
      link.textContent = 'This week';
      link.addEventListener('click', function (ev) {
        ev.preventDefault();
        sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      nav.insertBefore(link, nav.firstChild);
      opNavFadeSync(nav);
      opNavSync();
    }
  }

  // ---- save / favorites: wire the designed #vl-save button to the Favorites API.
  // Reflects state on the button (class 'vl-save-on' + '.vl-save-label' text).
  // Signed-out: stash the pending vendor + a customer signup intent and open the
  // LokaliAuth sign-up overlay; lokali-favorites.js (listening on 'lokali:authed')
  // completes the save once the account exists — so the keys below are shared.
  function vlSetSaveUI(saved) {
    var btn = document.getElementById('vl-save');
    if (!btn) return;
    btn.classList.toggle('vl-save-on', !!saved);
    btn.setAttribute('aria-pressed', saved ? 'true' : 'false');
    btn.title = saved ? 'Following' : 'Follow vendor';
    btn.setAttribute('aria-label', saved ? 'Following. Tap to unfollow.' : 'Follow vendor');
    vlFollowHint(!!saved);
    var label = btn.querySelector('.vl-save-label');
    if (label) { label.textContent = saved ? 'Following' : 'Follow'; return; }
    // No label span — update the button's own text node, preserving the icon.
    var nodes = btn.childNodes;
    for (var i = nodes.length - 1; i >= 0; i--) {
      if (nodes[i].nodeType === 3 && nodes[i].nodeValue && nodes[i].nodeValue.trim()) {
        nodes[i].nodeValue = saved ? 'Following' : 'Follow vendor';
        return;
      }
    }
  }

  // Numeric vendor id for the Favorites API (never the slug). Prefer the resolved
  // currentVendorId; fall back to the hero data attribute / ?id=.
  function vlSaveVendorId() {
    if (currentVendorId != null && /^[0-9]+$/.test(String(currentVendorId))) return Number(currentVendorId);
    var el = document.querySelector('[data-lokali-vendor-id]');
    var a = el && el.getAttribute('data-lokali-vendor-id');
    if (a && /^[0-9]+$/.test(a.trim())) return Number(a.trim());
    var qp = new URLSearchParams(window.location.search || '').get('id');
    if (qp && /^[0-9]+$/.test(qp.trim())) return Number(qp.trim());
    return null;
  }

  function vlHasToken() { var A = window.LokaliAPI; return !!(A && A.getToken && A.getToken()); }

  function initSave() {
    var btn = document.getElementById('vl-save');
    if (!btn || btn.__lokaliSaveWired) return;
    btn.__lokaliSaveWired = true;
    btn.addEventListener('click', function (ev) {
      ev.preventDefault();
      var API = window.LokaliAPI;
      var vid = vlSaveVendorId();
      if (!API || !vid) return;
      // FOLLOW FIRST (F 2026-12-05): no account = keep the follow on this
      // device at once (lokali-saved.js); it moves into an account later.
      var S = window.LokaliSaved;
      if (!vlHasToken() && S && S.canKeep && S.canKeep()) {
        var h1f = document.querySelector('h1');
        var lv = window.LOKALI_LOADED_VENDOR || {};
        var onNow = S.follow.toggle({ id: vid, name: lv.name || (h1f ? (h1f.textContent || '').replace(/\s+/g, ' ').trim() : ''), slug: currentVendorSlug || '', photo: _vlPhoto || '' });
        vlSetSaveUI(onNow);
        return;
      }
      if (!vlHasToken()) {
        try { sessionStorage.setItem('lokali_pending_fav', String(vid)); } catch (e) {}
        try { sessionStorage.setItem('lokali_signup_intent', 'customer:' + Date.now()); } catch (e) {} // timestamped (#101 — a stale 'customer' stash was silently pre-answering the /sign-up role chooser)
        var src = 'storefront'; try { src = sessionStorage.getItem('lokali_prompt_source') === 'qr_banner' ? 'qr_banner' : 'storefront'; sessionStorage.setItem('lokali_prompt_source', src); } catch (e) {}
        try { if (typeof window.gtag === 'function') window.gtag('event', 'account_prompt', { source: src }); } catch (e) {}
        var h1 = document.querySelector('h1'); var nm = h1 ? (h1.textContent || '').replace(/\s+/g, ' ').trim() : '';
        // 2026-11-10: come back to this storefront after the confirm email / Google, not the homepage.
        if (window.LokaliAuth && typeof window.LokaliAuth.openSignUp === 'function') window.LokaliAuth.openSignUp({ intent: 'customer', follow: { name: nm.length <= 60 ? nm : '', first: _vlOwnerFirst }, source: src, returnTo: String(window.location.pathname || '/') });
        else window.location.href = '/sign-up';
        return;
      }
      var was = btn.classList.contains('vl-save-on');
      var next = !was;
      vlSetSaveUI(next); // optimistic
      var p = next
        ? API.request('favorites', 'POST', '/favorites', { vendors_id: vid }, true)
        : API.request('favorites', 'DELETE', '/favorites/' + encodeURIComponent(vid), null, true);
      p.then(function (res) { if (res && res.error) vlSetSaveUI(was); })
       .catch(function () { vlSetSaveUI(was); });
    });
    // role="button" on a div (styleHeroChrome) — Enter/Space must activate it.
    if (btn.tagName !== 'BUTTON' && btn.tagName !== 'A') {
      btn.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') { ev.preventDefault(); btn.click(); }
      });
    }
    // Reflect the save once the customer finishes a sign-up-to-save flow.
    // With a pending save, lokali-favorites.js owns completion and announces
    // 'lokali:favorites-synced' when its POST settles — refreshing on a fixed
    // timer raced that POST and painted the button back to "Save".
    window.addEventListener('lokali:authed', function () {
      var pending = null;
      try { pending = sessionStorage.getItem('lokali_pending_fav'); } catch (e) {}
      if (!pending) setTimeout(refreshSaveState, 400);
    });
    window.addEventListener('lokali:favorites-synced', function () { refreshSaveState(); });
    window.addEventListener('lokali:device-follows-changed', function () { if (!vlHasToken()) refreshSaveState(); });
  }

  // Follows kept in this browser (no account; lokali-saved.js writes them).
  function vlDeviceFollows(vid) {
    try {
      var l = JSON.parse(localStorage.getItem('lokali_follows_v1') || '[]');
      return Array.isArray(l) && l.some(function (f) { return f && Number(f.id) === Number(vid); });
    } catch (e) { return false; }
  }

  // Initial saved/unsaved state once we know the numeric id + have a token.
  // No token: the device list (Follow first).
  function refreshSaveState() {
    var btn = document.getElementById('vl-save');
    var API = window.LokaliAPI;
    if (!btn) return;
    var vid = vlSaveVendorId();
    if (!vid) return;
    if (!API || !vlHasToken()) { vlSetSaveUI(vlDeviceFollows(vid)); return; }
    API.request('favorites', 'GET', '/favorites', null, true).then(function (res) {
      var rows = (res && res.data) || [];
      var saved = Array.isArray(rows) && rows.some(function (r) { return r && Number(r.vendors_id) === Number(vid); });
      vlSetSaveUI(saved);
    }).catch(function () {});
  }

  // ---- 2. vendor id resolution -----------------------------------------
  // Top-level Webflow paths that are real pages, never vendor slugs. The Worker
  // already serves real pages first; this is a belt-and-suspenders guard so the
  // /vendor template never mistakes its own path (or a sibling page) for a slug.
  var RESERVED_ROOT_SLUGS = [
    'vendor', 'vendors', 'about', 'pricing', 'the-market', 'login', 'sign-up',
    'vendor-dashboard', 'vendor-resources', 'vendor-signup', 'contact-us', 'blog',
    'search', 'product', 'product-detail', 'service', 'services', 'products',
    'locations', 'categories', 'category', 'checkout', 'order-confirmation',
    '401', '404', 'template-pages'
  ];

  function resolveVendorId() {
    if (window.LOKALI_PUBLIC_VENDOR_ID != null && window.LOKALI_PUBLIC_VENDOR_ID !== '') {
      return String(window.LOKALI_PUBLIC_VENDOR_ID);
    }
    var params = new URLSearchParams(window.location.search || '');
    var qp = params.get('id') || params.get('v') || params.get('vendor');
    if (qp) return qp.trim();
    var el = document.querySelector('[data-lokali-vendor-id]');
    if (el && el.getAttribute('data-lokali-vendor-id')) {
      var a = el.getAttribute('data-lokali-vendor-id').trim();
      if (a) return a;
    }
    var m = (window.location.pathname || '').match(/\/vendors?\/([^\/?#]+)/i);
    if (m && m[1]) return decodeURIComponent(m[1]);
    // Root-level clean URL: golokali.com/{slug} (the Cloudflare Worker rewrites
    // the /vendor template onto the clean path). Take the first path segment as
    // the slug, unless it's the template's own path or another reserved word.
    var segs = (window.location.pathname || '').split('/').filter(Boolean);
    if (segs.length === 1) {
      var first = decodeURIComponent(segs[0]).toLowerCase();
      if (RESERVED_ROOT_SLUGS.indexOf(first) === -1) return first;
    }
    // Clean About URL: golokali.com/{slug}/about (Worker serves the /vendor
    // template here too). Resolve the vendor and flag the About tab to open.
    if (segs.length === 2 && decodeURIComponent(segs[1]).toLowerCase() === 'about') {
      var vslug = decodeURIComponent(segs[0]).toLowerCase();
      if (RESERVED_ROOT_SLUGS.indexOf(vslug) === -1) { openAboutOnLoad = true; return vslug; }
    }
    return null;
  }

  // ---- helpers to read varied API field shapes --------------------------
  function unwrap(res) { return (res && res.data != null) ? res.data : res; }
  function asArray(raw) {
    if (Array.isArray(raw)) return raw;
    if (raw && typeof raw === 'object') {
      if (Array.isArray(raw.items)) return raw.items;
      if (Array.isArray(raw.records)) return raw.records;
      if (Array.isArray(raw.data)) return raw.data;
    }
    return [];
  }
  function imgUrl(v) {
    var s = '';
    if (typeof v === 'string') s = v;
    else if (v && typeof v === 'object') s = v.url || v.path || '';
    if (!s || typeof s !== 'string') return '';
    s = s.trim();
    if (!s || /[\s"'<>`\\]/.test(s) || /^(?:javascript|data|vbscript):/i.test(s)) return '';
    return s;
  }

  // ---- price formatting -------------------------------------------------
  function cents(n) {
    var num = Number(n);
    if (!isFinite(num)) return '';
    return '$' + (num % 100 === 0 ? (num / 100).toFixed(0) : (num / 100).toFixed(2));
  }
  function servicePrice(s) {
    var t = (s.price_type || '').toLowerCase();
    if (t === 'quote' || t === 'get_a_quote' || s.is_quote_based) return { text: 'Get a quote', quote: true };
    if (t === 'free') return { text: 'Free', quote: false }; // 2026-10-02 patch_service_free_price.sql
    if (s.price_min_cents != null && s.price_max_cents != null && s.price_min_cents !== s.price_max_cents) {
      return { text: cents(s.price_min_cents) + '–' + cents(s.price_max_cents), quote: false };
    }
    if (s.price_min_cents != null) return { text: 'From ' + cents(s.price_min_cents), quote: false };
    if (s.price_cents != null) return { text: (t === 'from' || t === 'starting' ? 'From ' : '') + cents(s.price_cents), quote: false };
    if (s.price_note) return { text: s.price_note, quote: true };
    return { text: 'Get a quote', quote: true };
  }
  // Dollars: whole amounts as "$1,250", cents kept at two places ("$12.50", never "$12.5").
  function fmtDollars(n) { return '$' + (Number.isInteger(n) ? n.toLocaleString('en-US') : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })); }
  function productPrice(p) {
    if (p.is_quote_based) return { text: 'Get a quote', quote: true };
    if (p.price != null && p.price !== '') {
      var num = Number(p.price);
      return { text: isFinite(num) ? fmtDollars(num) : String(p.price), quote: false };
    }
    if (p.price_note) return { text: p.price_note, quote: true };
    return { text: 'Get a quote', quote: true };
  }

  // ---- card rendering ---------------------------------------------------
  // Clean item URL when we have both the vendor slug and the item slug:
  //   /{vendorSlug}/services/{itemSlug}  ·  /{vendorSlug}/products/{itemSlug}
  // Otherwise fall back to the legacy ?id= detail-page link (still works).
  function itemHref(kind, item) {
    if (currentVendorSlug && item.slug) {
      return '/' + currentVendorSlug + '/' + kind + '/' + encodeURIComponent(item.slug);
    }
    var page = kind === 'services' ? '/service' : '/product-detail';
    return item.id != null
      ? (page + '?id=' + item.id + (currentVendorId != null ? '&vendor=' + currentVendorId : ''))
      : '#';
  }

  var IMG_TINTS = ['#FFF1E6', '#F3EBFF', '#EAFAF2', '#FEF9E6'];
  // #78: free-text lead_time wins; a legacy numeric products.turnaround_days
  // still renders as "N days" so nothing a vendor typed before disappears.
  function leadText(item) {
    if (!item) return '';
    var lt = item.lead_time;
    if (lt != null && String(lt).trim()) return String(lt).trim();
    var td = item.turnaround_days;
    if (td != null && td !== '' && !isNaN(Number(td))) {
      var n = Number(td);
      return n + (n === 1 ? ' day' : ' days');
    }
    return '';
  }

  function cardEl(opts) {
    var a = document.createElement('a');
    a.className = 'vl-card';
    a.href = opts.href || '#';
    var priceClass = 'vl-card-price' + (opts.quote ? ' vl-card-price-quote' : '');
    var ctaClass = 'vl-card-cta' + (opts.orange ? ' vl-card-cta-orange' : '') + (opts.buy ? ' vl-card-cta-buy' : '');
    a.innerHTML = '<div class="vl-card-img" style="background:' + opts.tint + ';"></div>' +
      '<div class="vl-card-body"><div class="vl-card-top">' +
      '<div class="vl-card-name"></div>' +
      '<div class="' + priceClass + '"></div></div>' +
      '<div class="vl-card-desc"></div>' +
      '<div class="vl-card-foot"><span class="' + ctaClass + '">' + (opts.cta || 'Inquire') + '</span></div></div>';
    // SAVE (2026-12-08): kind + id for the bookmark that lokali-saved.js adds.
    if (opts.itemKind && opts.itemId != null) { a.setAttribute('data-item-kind', opts.itemKind); a.setAttribute('data-item-id', String(opts.itemId)); }
    if (opts.ownLink) a.querySelector('.vl-card-cta').setAttribute('data-own-link', opts.ownLink); // set even before the booking probe answers; applyBookNow() reads it later
    if (opts.noBook) a.querySelector('.vl-card-cta').setAttribute('data-no-book', '1'); // #251: applyBookNow() skips it when the booking probe answers late
    if (opts.book) wireBookNow(a.querySelector('.vl-card-cta'));
    // 2026-11-24 (F 'take out vendor's pick from images on the storefronts'): the
    // "★ Vendor's pick" chip on photos is gone. Picked items still sort first.
    // Build the image via properties (never interpolate vendor free-text into an
    // attribute string) so a crafted item title can't break out into stored XSS.
    if (opts.image) {
      var imgEl = document.createElement('img');
      // #94: an unlimited Featured catalog must not fetch every image on load —
      // and display:none never stopped <img> downloads under the old collapse.
      imgEl.loading = 'lazy';
      imgSet(imgEl, opts.image, 640); // CLEAN-P23: card-size variant
      imgEl.alt = opts.name || '';
      // #149: vendor-chosen focal point — which part of the photo survives the
      // object-fit:cover crop. Absent (older rows) = the browser default, center.
      if (opts.focusX != null && opts.focusY != null) {
        imgEl.style.objectPosition = opts.focusX + '% ' + opts.focusY + '%';
      }
      a.querySelector('.vl-card-img').appendChild(imgEl);
    }
    a.querySelector('.vl-card-name').textContent = opts.name || 'Untitled';
    a.querySelector('.vl-card-price').textContent = opts.price || '';
    // Preview: paragraph BREAKS stay (pre-line), blank lines collapse — an
    // empty line inside the 3-line clamp rendered as a lone ellipsis row.
    a.querySelector('.vl-card-desc').textContent = String(opts.desc || '').replace(/\n{2,}/g, '\n');
    // #78: informational only — a heads-up, not a booking constraint.
    if (opts.lead) {
      var leadEl = document.createElement('div');
      leadEl.className = 'vl-card-lead';
      leadEl.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';
      leadEl.appendChild(document.createTextNode(opts.lead));
      var foot = a.querySelector('.vl-card-foot');
      foot.insertBefore(leadEl, foot.firstChild); // same row: chip left, button right
    }
    // GALLERY: artist line + medium/size under the title, and a chip on the image.
    // textContent only — every value here is vendor free text.
    if (opts.artist || opts.artistLine || opts.artMeta) {
      var top = a.querySelector('.vl-card-top');
      var byLine = opts.artistLine || (opts.artist ? 'by ' + opts.artist : '');
      if (byLine) { var by = ce('div', 'vl-gal-by'); by.textContent = byLine; if (opts.artistLine) by.style.color = '#6B6880'; top.parentNode.insertBefore(by, top.nextSibling); }
      if (opts.artMeta) { var mt = ce('div', 'vl-gal-meta'); mt.textContent = opts.artMeta; a.querySelector('.vl-card-body').insertBefore(mt, a.querySelector('.vl-card-desc')); }
    }
    if (opts.galChip) {
      var gc = ce('div', 'vl-card-pick vl-gal-chip' + (opts.sold ? ' vl-gal-chip-sold' : ''));
      gc.textContent = opts.galChip;
      a.querySelector('.vl-card-img').appendChild(gc);
    }
    if (opts.sold) a.className += ' vl-gal-sold';
    return a;
  }

  // ---- one-page: long lists render PROGRESSIVELY behind "Show more" ------
  // #94 rework (Francesca 2026-07-21). Two problems with the old hide-the-tail
  // collapse once Featured's UNLIMITED caps are in play: (1) every card was
  // built (and every image fetched — display:none doesn't stop <img> loads)
  // even while collapsed, so a 300-item catalog paid full page weight on first
  // paint; (2) one click dumped the entire catalog into the DOM. Now only the
  // first OP_LIST_CAP cards are BUILT; "Show all N" appends OP_BATCH more per
  // click ("Show more (K of N)…" until exhausted) — Etsy-like progressive
  // browse in the vendor's own drag-arranged order (sort_order ASC, the same
  // order their dashboard shows). The visible label always carries the true
  // total so a customer can never mistake the fold for the whole catalog.
  // AUTO-EXPAND (decided 2026-07-21): a list only 1-2 items past the cap
  // renders in full — hiding one card behind a button is pure truncation risk
  // for zero scroll saved. No "Show fewer": no marketplace collapses inventory
  // back, and the sticky section nav already jumps past a long section.
  var OP_LIST_CAP = { services: 5, products: 6 }; // above-the-fold slots = the vendor's first 5/6 by drag order
  var OP_EXPAND_SLACK = 2; // ≤ cap+2 → just show everything
  var OP_BATCH = 24;       // per "Show more" click
  function opProgressiveList(grid, list, kind, build) {
    if (!grid || !grid.parentNode) return;
    var old = grid.parentNode.querySelector('.vl-op-showall');
    if (old) old.parentNode.removeChild(old);
    var cap = OP_LIST_CAP[kind] || 6;
    var total = list.length;
    var initial = (!ONEPAGE || total <= cap + OP_EXPAND_SLACK) ? total : cap;
    var rendered = 0;
    function append(n) {
      var end = Math.min(rendered + n, total);
      var frag = document.createDocumentFragment();
      for (; rendered < end; rendered++) frag.appendChild(build(list[rendered], rendered));
      grid.appendChild(frag);
    }
    append(initial);
    if (rendered >= total) return;
    var btn = ce('button', 'vl-op-showall');
    btn.type = 'button';
    btn.textContent = 'Show all ' + total + ' ' + kind;
    btn.addEventListener('click', function () {
      append(OP_BATCH);
      var left = total - rendered;
      if (left <= 0) { if (btn.parentNode) btn.parentNode.removeChild(btn); }
      else btn.textContent = 'Show more · ' + left + ' of ' + total + ' ' + kind + ' left';
    });
    grid.parentNode.insertBefore(btn, grid.nextSibling);
  }

  function renderServices(list, ok) {
    // ok===false means the fetch failed — never hide the tab on a failure, only on a confirmed-empty success.
    if (ok === false) { console.warn('[lokali-vendor-listing] services fetch failed — keeping Services tab'); ensureActiveTab(); return; }
    var grid = document.getElementById('vl-services-grid');
    var empty = document.getElementById('vl-services-empty');
    var countEl = document.getElementById('vl-count-services'); if (countEl) countEl.textContent = String(list.length);
    setTabVisible('services', list.length > 0); // hide the tab entirely when there are no services
    if (!grid) { ensureActiveTab(); return; }
    grid.innerHTML = '';
    if (!list.length) { show(grid, false); show(empty, true); ensureActiveTab(); return; }
    show(grid, true); show(empty, false);
    // FEAT-PICKS: starred items lead — the fold (first 5) becomes the vendor's
    // hand-picked shop window; drag order holds within each group. Done here
    // (stable client-side sort) rather than in the query so a DB without the
    // column degrades to plain drag order instead of a 400 (verified hazard).
    list = list.slice().sort(function (a, b) {
      return (b.is_featured_pick === true ? 1 : 0) - (a.is_featured_pick === true ? 1 : 0);
    });
    // #94: cards are built on demand by opProgressiveList — only the first
    // OP_LIST_CAP exist in the DOM until the customer asks for more.
    opProgressiveList(grid, list, 'services', function (s, i) {
      var p = servicePrice(s);
      return cardEl({
        name: s.service_name || s.name,
        desc: s.service_description || s.description || '',
        price: p.text, quote: p.quote,
        image: imgUrl(s.image_url || s.image),
        focusX: s.image_focus_x, focusY: s.image_focus_y,   // #149
        tint: IMG_TINTS[i % IMG_TINTS.length],
        pick: s.is_featured_pick === true, // FEAT-PICKS
        // 2026-10-02: a service with its own website link reads "Visit website"
        // (same promise-what-the-page-delivers rule as the product "Buy online").
        // #251: cta_mode 'inquire' = the vendor chose "They message me on Lokali"
        // for this service, so its card never becomes a Book now link.
        cta: (_bookUrl && s.cta_mode !== 'inquire') ? 'Book now' : (s.cta_mode !== 'inquire' && /^https:\/\/\S+$/.test(String(s.link_url || '')) ? 'Visit website' : (p.quote ? 'Request quote' : 'Inquire')),
        book: !!_bookUrl && s.cta_mode !== 'inquire',
        noBook: s.cta_mode === 'inquire',
        ownLink: /^https:\/\/\S+$/.test(String(s.link_url || '').trim()) ? String(s.link_url).trim() : '',
        lead: leadText(s),
        href: itemHref('services', s),
        itemKind: 'service', itemId: s.id
      });
    });
    ensureActiveTab();
  }

  // ---- GALLERY storefront (F 2026-11-19; patch_gallery_storefront.sql) -----
  // A Featured storefront with at least one artist renders its products as a
  // collection: an artists row (tap one to see only their pieces), and each
  // card carries the artist, medium and size. Every other storefront never
  // enters this path: _galArtists stays empty and the cards are unchanged.
  var _galArtists = [];      // live artists of this storefront, in the owner's order
  var _galById = {};         // id -> artist
  var _galAll = null;        // the full product list (the filter re-renders from it)
  var _galFilter = null;     // artist id being viewed, or null = everyone
  // GALLERY PAGE SETUP (patch_gallery_page_setup.sql, F 2026-11-21): a listing
  // can sit in several collections. product id -> [collection ids], or null
  // before the patch (then products.artist_id, one each, as before).
  var _galLinksOf = null;
  function galIdsOf(p) {
    var ids = _galLinksOf ? (_galLinksOf[p.id] || []) : (p.artist_id != null ? [p.artist_id] : []);
    return ids.filter(function (id) { return _galById[id]; }).sort(function (a, b) {
      return _galArtists.indexOf(_galById[a]) - _galArtists.indexOf(_galById[b]);
    });
  }
  // COLLECTIONS (F 2026-11-19): the same groups under the storefront's own word.
  // 'collections' (default) keeps the standard product cards and adds a quiet
  // '<Name> collection' line; 'artists' / 'makers' is the gallery presentation.
  var _galLabel = 'collections';
  var GAL_WORDS = {
    collections: { eyebrow: 'Collections', all: 'Show all collections', one: 'item', many: 'items' },
    artists:     { eyebrow: 'The artists', all: 'Show all artists', one: 'piece', many: 'pieces' },
    makers:      { eyebrow: 'The makers', all: 'Show all makers', one: 'piece', many: 'pieces' }
  };
  // The storefront's word for its groups (patch_collections_label.sql). Read with
  // the shared Supabase client directly, so this needs no change to
  // lokali-supabase-client.js. Any failure, or no row = 'collections'.
  function galFetchLabel(vendorId) {
    var ready = window.LokaliSupabaseReady;
    if (!ready || !ready.then) return Promise.resolve('collections');
    return ready.then(function (c) {
      return c.from('vendor_collection_prefs').select('label').eq('vendors_id', vendorId).maybeSingle();
    }).then(function (res) {
      var w = res && !res.error && res.data && res.data.label;
      return (w === 'artists' || w === 'makers') ? w : 'collections';
    }, function () { return 'collections'; });
  }
  function galWords() { return GAL_WORDS[_galLabel] || GAL_WORDS.collections; }
  function galArtMode() { return _galLabel === 'artists' || _galLabel === 'makers'; }
  function galCollectionLine(name) {
    var n = String(name || '').trim();
    return /collection$/i.test(n) ? n : n + ' collection';
  }
  var GAL_FONT = '"Plus Jakarta Sans",sans-serif';
  var GAL_CSS = [
    '.vl-gal-by{font:500 12.5px/1.35 ' + GAL_FONT + ';color:#6002EE;margin-top:2px;}',
    '.vl-gal-meta{font:500 12px/1.35 ' + GAL_FONT + ';color:#6B6880;margin-top:2px;}',
    '.vl-gal-chip{color:#5A4A7A;background:#fff;box-shadow:0 1px 4px rgba(96,2,238,.10);}', // lilac family: no orange beside the violet artist line
    '.vl-gal-chip-sold{color:#4A4761;background:#EEEDF6;}',
    '.vl-gal-sold .vl-card-img img{opacity:.55;}',
    '.vl-gal-sold .vl-card-price{color:#6B6880;font-weight:500;}',
    '.vl-gal-row{display:flex;align-items:flex-start;gap:14px;overflow-x:auto;padding:2px 2px 14px;margin:0 0 6px;scrollbar-width:thin;-webkit-overflow-scrolling:touch;}',
    '.vl-gal-artist{flex:none;display:block;width:92px;background:none;border:0;padding:0;cursor:pointer;text-align:center;font-family:' + GAL_FONT + ';}',
    '.vl-gal-av{width:64px;height:64px;border-radius:50%;margin:0 auto 7px;background:#F3EBFF;color:#6002EE;display:flex;align-items:center;justify-content:center;font:700 18px/1 ' + GAL_FONT + ';overflow:hidden;border:2px solid transparent;transition:border-color .15s;}',
    '.vl-gal-av img{width:100%;height:100%;object-fit:cover;display:block;}',
    '.vl-gal-artist[aria-pressed="true"] .vl-gal-av{border-color:#6002EE;}',
    '.vl-gal-artist:focus-visible .vl-gal-av{outline:2px solid #6002EE;outline-offset:2px;}',
    '.vl-gal-name{font:600 12.5px/1.3 ' + GAL_FONT + ';color:#1A1829;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}',
    '.vl-gal-sub{font:500 11.5px/1.3 ' + GAL_FONT + ';color:#6B6880;margin-top:2px;}',
    '.vl-gal-about{background:#F7F6FC;border:.5px solid #DEDAEE;border-radius:12px;padding:12px 14px;margin:0 0 16px;font:400 13.5px/1.55 ' + GAL_FONT + ';color:#4A4761;}',
    '.vl-gal-about strong{color:#1A1829;font-weight:600;}',
    '.vl-gal-clear{background:none;border:0;padding:0;margin-left:8px;font:600 13px/1 ' + GAL_FONT + ';color:#6002EE;cursor:pointer;text-decoration:underline;}',
    '.vl-gal-eyebrow{font:700 11px/1 ' + GAL_FONT + ';letter-spacing:.8px;text-transform:uppercase;color:#6002EE;margin:0 0 12px;}'
  ].join('');
  function galInitials(name) {
    var parts = String(name || '').trim().split(/\s+/);
    return ((parts[0] || '').charAt(0) + (parts.length > 1 ? parts[parts.length - 1].charAt(0) : '')).toUpperCase();
  }
  function setGalleryArtists(list) {
    // Collections the owner switched off on their Products page stay off here too.
    _galArtists = (list || []).filter(function (a) { return a && a.id != null && String(a.name || '').trim() && a.is_hidden !== true; });
    _galById = {};
    _galArtists.forEach(function (a) { _galById[a.id] = a; });
  }
  function galleryOn() { return _galArtists.length > 0; }
  function renderGalleryRow(grid) {
    if (!document.getElementById('vl-gal-css')) {
      var st = document.createElement('style'); st.id = 'vl-gal-css'; st.textContent = GAL_CSS;
      document.head.appendChild(st);
    }
    var host = grid.parentNode;
    var old = host.querySelector('.vl-gal-wrap');
    if (old) old.parentNode.removeChild(old);
    var wrap = ce('div', 'vl-gal-wrap');
    var eb = ce('div', 'vl-gal-eyebrow'); eb.textContent = galWords().eyebrow;
    wrap.appendChild(eb);
    var row = ce('div', 'vl-gal-row');
    var counts = {};
    (_galAll || []).forEach(function (p) { galIdsOf(p).forEach(function (id) { counts[id] = (counts[id] || 0) + 1; }); });
    _galArtists.forEach(function (a) {
      var b = ce('button', 'vl-gal-artist'); b.type = 'button';
      b.setAttribute('aria-pressed', _galFilter === a.id ? 'true' : 'false');
      var av = ce('div', 'vl-gal-av');
      var photo = imgUrl(a.photo_url);
      if (photo) { var im = document.createElement('img'); im.loading = 'lazy'; imgSet(im, photo, 160); im.alt = ''; if (focusPos(a.photo_focus_x, a.photo_focus_y)) im.style.objectPosition = focusPos(a.photo_focus_x, a.photo_focus_y); av.appendChild(im); }
      else av.textContent = galInitials(a.name);
      var nm = ce('div', 'vl-gal-name'); nm.textContent = a.name;
      var n = counts[a.id] || 0;
      var sub = ce('div', 'vl-gal-sub');
      sub.textContent = (a.origin ? a.origin + ' · ' : '') + n + ' ' + (n === 1 ? galWords().one : galWords().many);
      b.appendChild(av); b.appendChild(nm); b.appendChild(sub);
      b.addEventListener('click', function () {
        _galFilter = (_galFilter === a.id) ? null : a.id;
        renderProducts(_galAll || [], true);
      });
      row.appendChild(b);
    });
    wrap.appendChild(row);
    var cur = _galFilter != null ? _galById[_galFilter] : null;
    if (cur) {
      var about = ce('div', 'vl-gal-about');
      var st2 = document.createElement('strong'); st2.textContent = cur.name;
      about.appendChild(st2);
      if (cur.bio) about.appendChild(document.createTextNode(' · ' + cur.bio));
      var clr = ce('button', 'vl-gal-clear'); clr.type = 'button'; clr.textContent = galWords().all;
      clr.addEventListener('click', function () { _galFilter = null; renderProducts(_galAll || [], true); });
      about.appendChild(clr);
      wrap.appendChild(about);
    }
    host.insertBefore(wrap, grid);
    var sec = document.getElementById('vl-op-sec-products');
    var h = sec && sec.querySelector('.vl-op-h');
    if (galArtMode() && h && h.firstChild && h.firstChild.nodeType === 3) h.firstChild.nodeValue = 'The collection';
  }

  function renderProducts(list, ok) {
    if (ok === false) { console.warn('[lokali-vendor-listing] products fetch failed — keeping Products tab'); ensureActiveTab(); return; } // fetch failed — leave the tab as-is
    var grid = document.getElementById('vl-products-grid');
    var empty = document.getElementById('vl-products-empty');
    var countEl = document.getElementById('vl-count-products'); if (countEl) countEl.textContent = String(list.length);
    setTabVisible('products', list.length > 0); // hide the tab entirely when there are no products
    if (!grid) { ensureActiveTab(); return; }
    grid.innerHTML = '';
    if (!list.length) { show(grid, false); show(empty, true); ensureActiveTab(); return; }
    show(grid, true); show(empty, false);
    // GALLERY: keep the whole list for the artist filter, draw the artists row,
    // then narrow to the artist being viewed (the tab count stays the full total).
    var gal = galleryOn();
    if (gal) {
      _galAll = list;
      if (_galFilter != null && !_galById[_galFilter]) _galFilter = null;
      renderGalleryRow(grid);
      if (_galFilter != null) list = list.filter(function (p) { return galIdsOf(p).indexOf(_galFilter) >= 0; });
    }
    // FEAT-PICKS: picks first (see services note); stable, so drag order holds.
    list = list.slice().sort(function (a, b) {
      return (b.is_featured_pick === true ? 1 : 0) - (a.is_featured_pick === true ? 1 : 0);
    });
    // #94: built on demand — see opProgressiveList.
    opProgressiveList(grid, list, 'products', function (p, i) {
      var pr = productPrice(p);
      var buy = /^https:\/\/\S+$/.test(String(p.buy_url || ''));
      var art = gal ? (_galById[galIdsOf(p)[0]] || null) : null;
      var stock = (p.stock_quantity == null || p.stock_quantity === '') ? null : Number(p.stock_quantity);
      var sold = gal && stock === 0;
      var bits = [];
      if (gal) {
        if (p.medium) bits.push(String(p.medium).trim());
        if (p.dimensions) bits.push(String(p.dimensions).trim());
      }
      if (gal && galArtMode()) {
        return cardEl({
          name: p.product_name || p.name,
          desc: p.product_description || p.description || '',
          price: sold ? 'Found a home' : pr.text, quote: sold ? false : pr.quote,
          image: imgUrl(p.image_url || p.image),
          focusX: p.image_focus_x, focusY: p.image_focus_y,
          tint: IMG_TINTS[(i + 1) % IMG_TINTS.length],
          pick: p.is_featured_pick === true,
          artist: art ? art.name : '',
          artMeta: bits.join(' · '),
          sold: sold,
          galChip: sold ? 'Sold' : (stock === 1 ? 'One of a kind' : ''),
          cta: (buy && !sold) ? 'Buy online' : 'View piece', orange: false, buy: buy && !sold,
          lead: sold ? '' : leadText(p),
          href: itemHref('products', p),
        itemKind: 'product', itemId: p.id
        });
      }
      return cardEl({
        name: p.product_name || p.name,
        desc: p.product_description || p.description || '',
        price: pr.text, quote: pr.quote,
        image: imgUrl(p.image_url || p.image),
        focusX: p.image_focus_x, focusY: p.image_focus_y,   // #149
        tint: IMG_TINTS[(i + 1) % IMG_TINTS.length],
        pick: p.is_featured_pick === true, // FEAT-PICKS
        // #172: a product with an external checkout reads "Buy online" so the
        // card promises what the detail page delivers (the card still opens
        // the detail page; the actual outbound button + click log live there).
        cta: buy ? 'Buy online' : 'Order', orange: true, buy: buy,
        artistLine: art ? galCollectionLine(art.name) : '',   // COLLECTIONS: only when this storefront has groups
        artMeta: bits.join(' · '),
        lead: leadText(p),
        href: itemHref('products', p),
        itemKind: 'product', itemId: p.id
      });
    });
    ensureActiveTab();
  }

  // ---- click-to-enlarge lightbox (#63) ----------------------------------
  // Self-contained (no external lib). Lazily builds a full-screen overlay the
  // first time a photo is clicked. Dismiss on ✕ / Esc / backdrop click; prev/next
  // (arrows + ← → keys) when there's more than one photo. The <img> src is always
  // set via the property from a known photo URL (never innerHTML) — SEC-001 safe.
  var _lbApi = null;
  // #117-MIN: strict video parsing (copied from lokali-vendor-detail.js) —
  // only the reconstructed id is ever embedded, never the stored URL.
  function vlParseVideo(url) {
    var u;
    try { u = new URL(String(url || '').trim()); } catch (e) { return null; }
    if (u.protocol !== 'https:') return null;
    var host = u.hostname.replace(/^www\./, '').toLowerCase();
    var YT = /^[A-Za-z0-9_-]{11}$/;
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      var v = u.searchParams.get('v');
      if (v && YT.test(v)) return { host: 'youtube', id: v };
      var m = u.pathname.match(/^\/(?:embed|shorts|v)\/([A-Za-z0-9_-]{11})/);
      return m ? { host: 'youtube', id: m[1] } : null;
    }
    if (host === 'youtu.be') {
      var m2 = u.pathname.match(/^\/([A-Za-z0-9_-]{11})/);
      return m2 ? { host: 'youtube', id: m2[1] } : null;
    }
    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      var m3 = u.pathname.match(/\/(?:video\/)?(\d{6,12})(?:$|[/?#])/);
      return m3 ? { host: 'vimeo', id: m3[1] } : null;
    }
    return null;
  }
  // Muted looping in-strip tile ("movement", Francesca 2026-08-20) vs. the
  // lightbox slide (sound available, controls on).
  function vlEmbedSrc(v, ambient) {
    if (!v) return null;
    if (v.host === 'youtube') {
      return 'https://www.youtube-nocookie.com/embed/' + v.id + (ambient
        ? '?autoplay=1&mute=1&loop=1&playlist=' + v.id + '&controls=0&playsinline=1&rel=0&modestbranding=1'
        : '?autoplay=1&playsinline=1&rel=0');
    }
    if (v.host === 'vimeo') {
      return 'https://player.vimeo.com/video/' + v.id + (ambient
        ? '?autoplay=1&muted=1&loop=1&controls=0&dnt=1'
        : '?autoplay=1&dnt=1');
    }
    return null;
  }

  var _lbHintSeen = false;   // swipe hint: once per page session, not per open
  function ensureLightbox() {
    if (_lbApi) return _lbApi;
    var FONT = '"Plus Jakarta Sans",system-ui,sans-serif';
    var st = document.createElement('style');
    st.textContent = [
      '.lok-lb{position:fixed;inset:0;z-index:2147483000;display:none;align-items:center;justify-content:center;background:rgba(20,16,40,.9);}',
      '.lok-lb.lok-lb-open{display:flex;}',
      '.lok-lb-img{max-width:92vw;max-height:88vh;border-radius:10px;box-shadow:0 16px 60px rgba(0,0,0,.55);user-select:none;-webkit-user-drag:none;}',
      '.lok-lb-btn{position:absolute;background:rgba(255,255,255,.16);border:none;color:#fff;cursor:pointer;border-radius:50%;width:44px;height:44px;font:400 24px/1 ' + FONT + ';display:flex;align-items:center;justify-content:center;transition:background .15s;}',
      '.lok-lb-btn:hover{background:rgba(255,255,255,.3);}',
      '.lok-lb-close{top:18px;right:18px;}',
      '.lok-lb-prev{left:18px;top:50%;transform:translateY(-50%);}',
      '.lok-lb-next{right:18px;top:50%;transform:translateY(-50%);}',
      '.lok-lb-count{position:absolute;bottom:20px;left:50%;transform:translateX(-50%);color:#fff;font:600 13px/1 ' + FONT + ';background:rgba(255,255,255,.16);border-radius:100px;padding:7px 14px;}',
      // Mobile: a 92vw photo leaves ~15px of margin, so the 44px arrows sat ON
      // the picture — the reason the gallery read as "one photo at a time, open
      // and close each one" (Francesca, 2026-08-19). Give the photo room, drop
      // the arrows to the bottom corners beside the counter, and let SWIPE be
      // the primary gesture (wired below).
      '@media (max-width:767px){',
      '.lok-lb-img{max-width:100vw;max-height:76vh;border-radius:0;}',
      '.lok-lb-prev,.lok-lb-next{top:auto;bottom:14px;transform:none;}',
      '.lok-lb-prev{left:10px;} .lok-lb-next{right:10px;}',
      '.lok-lb-count{bottom:24px;}',
      '.lok-lb-hint{position:absolute;bottom:70px;left:50%;transform:translateX(-50%);color:#fff;opacity:.82;font:600 12px/1 ' + FONT + ';background:rgba(255,255,255,.16);border-radius:100px;padding:6px 12px;pointer-events:none;transition:opacity .4s;}',
      '}',
      '@media (min-width:768px){.lok-lb-hint{display:none;}}'
    ].join('');
    (document.head || document.documentElement).appendChild(st);
    var mkBtn = function (cls, txt, label) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'lok-lb-btn ' + cls;
      b.textContent = txt; b.setAttribute('aria-label', label); return b;
    };
    var ov = document.createElement('div'); ov.className = 'lok-lb'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    var img = document.createElement('img'); img.className = 'lok-lb-img'; img.alt = '';
    var close = mkBtn('lok-lb-close', '✕', 'Close');
    var prev = mkBtn('lok-lb-prev', '‹', 'Previous photo');
    var next = mkBtn('lok-lb-next', '›', 'Next photo');
    var count = document.createElement('div'); count.className = 'lok-lb-count';
    // Shown once per session on touch devices, then faded — a swipe affordance
    // is invisible otherwise, which is exactly how this gallery went unnoticed.
    var hint = document.createElement('div'); hint.className = 'lok-lb-hint';
    hint.textContent = 'Swipe to see more';
    ov.appendChild(img); ov.appendChild(close); ov.appendChild(prev); ov.appendChild(next); ov.appendChild(count); ov.appendChild(hint);
    document.body.appendChild(ov);
    var urls = [], idx = 0, lbLabel = '';
    // #117-MIN: a slide is either a URL string (photo) or {video: parsed}.
    // The iframe is created per-show and REMOVED on navigation/close — an
    // off-screen player must not keep downloading or playing audio.
    var vidFrame = null;
    var dropVideo = function () {
      if (vidFrame) { try { vidFrame.remove(); } catch (e) {} vidFrame = null; }
    };
    var render = function () {
      dropVideo();
      var it = urls[idx];
      var multi = urls.length > 1;
      if (it && typeof it === 'object' && it.video) {
        img.style.display = 'none';
        img.removeAttribute('src');
        vidFrame = document.createElement('iframe');
        vidFrame.className = 'lok-lb-img';
        vidFrame.style.cssText = 'width:min(92vw,860px);height:min(52vw,484px);border:0;background:#000;';
        vidFrame.allow = 'autoplay; fullscreen; picture-in-picture';
        vidFrame.setAttribute('allowfullscreen', '');
        vidFrame.src = vlEmbedSrc(it.video, false);
        vidFrame.title = lbLabel ? lbLabel + ', video' : 'Video';
        ov.insertBefore(vidFrame, close);
      } else {
        img.style.display = '';
        img.src = it || '';
        // #97: alt mirrors the gallery's ("Label — photo N"); count is separate UI.
        img.alt = lbLabel ? (multi ? lbLabel + ', photo ' + (idx + 1) : lbLabel) : '';
      }
      count.textContent = (idx + 1) + ' / ' + urls.length;
      prev.style.display = next.style.display = count.style.display = multi ? '' : 'none';
    };
    var go = function (d) { if (!urls.length) return; idx = (idx + d + urls.length) % urls.length; render(); };
    var closeIt = function () { dropVideo(); ov.classList.remove('lok-lb-open'); img.removeAttribute('src'); document.body.style.overflow = ''; };

    // ---- swipe (the mobile-primary gesture) ---------------------------------
    // Horizontal drag past a threshold changes photo; a mostly-VERTICAL drag is
    // left alone so the browser's own dismiss/scroll gestures still feel normal.
    // Bound on the overlay, not the img, so the whole dark area is swipeable —
    // on a phone the photo does not fill the screen vertically.
    var tX = 0, tY = 0, tActive = false;
    ov.addEventListener('touchstart', function (e) {
      if (urls.length < 2 || !e.touches || e.touches.length !== 1) { tActive = false; return; }
      tActive = true; tX = e.touches[0].clientX; tY = e.touches[0].clientY;
      hideHint();
    }, { passive: true });
    ov.addEventListener('touchend', function (e) {
      if (!tActive) return;
      tActive = false;
      var t = (e.changedTouches && e.changedTouches[0]); if (!t) return;
      var dx = t.clientX - tX, dy = t.clientY - tY;
      if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy)) return;  // not a horizontal swipe
      go(dx < 0 ? 1 : -1);
    }, { passive: true });

    var hintTimer = null;
    function hideHint() {
      hint.style.opacity = '0';
      if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; }
    }
    function showHintOnce() {
      // Multi-photo only, and only where a swipe is possible at all.
      var touch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
      if (!touch || urls.length < 2 || _lbHintSeen) { hint.style.display = 'none'; return; }
      hint.style.display = ''; hint.style.opacity = '.82';
      if (hintTimer) clearTimeout(hintTimer);
      hintTimer = setTimeout(function () { hideHint(); _lbHintSeen = true; }, 2600);
    }
    close.addEventListener('click', closeIt);
    prev.addEventListener('click', function (e) { e.stopPropagation(); go(-1); });
    next.addEventListener('click', function (e) { e.stopPropagation(); go(1); });
    img.addEventListener('click', function (e) { e.stopPropagation(); });
    ov.addEventListener('click', function (e) { if (e.target === ov) closeIt(); });
    document.addEventListener('keydown', function (e) {
      if (!ov.classList.contains('lok-lb-open')) return;
      if (e.key === 'Escape') closeIt();
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
    });
    _lbApi = { open: function (list, start, label) {
      urls = (list || []).filter(Boolean); if (!urls.length) return;
      idx = Math.max(0, Math.min(start || 0, urls.length - 1));
      lbLabel = label || '';
      render(); ov.classList.add('lok-lb-open'); document.body.style.overflow = 'hidden';
      showHintOnce();
    } };
    return _lbApi;
  }
  function openLightbox(urls, start, label) { ensureLightbox().open(urls, start, label); }
  // 2026-10-02 (F punchlist 10): a vendor photo (logo, owner) opens FULL-SIZE in
  // the same lightbox the portfolio uses. `full` is the raw storage URL, never
  // img.src (that is the 240px render-endpoint copy). Keyboard: Enter/Space.
  // A photo that failed (initials fallback hides the img) never opens.
  function makeZoomable(img, full, label) {
    if (!img || !full || img.getAttribute('data-lok-zoom')) return;
    img.setAttribute('data-lok-zoom', '1');
    img.style.cursor = 'zoom-in';
    img.setAttribute('role', 'button');
    img.setAttribute('tabindex', '0');
    img.setAttribute('aria-label', 'Enlarge photo' + (label ? ': ' + label : ''));
    var go = function (e) { if (e) e.preventDefault(); if (img.style.display === 'none' || !img.parentNode) return; openLightbox([full], 0, label || ''); };
    img.addEventListener('click', go);
    img.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') go(e); });
  }

  // ---- portfolio gallery (every plan since 2026-11-24: Free shows 1) --------
  // Ceiling = the TOP tier's entitlement (plan.max_vendor_photos: Free 1 / Pro
  // 5 / Featured 15). The real per-plan cap is enforced at write time by the
  // trigger in fn_limits.sql, so this is only a runaway guard — it must never
  // sit below the top tier or paid vendors silently lose photos they uploaded.
  var PORTFOLIO_MAX = 15;

  // The gallery is a paid feature, and it has to be gated on READ as well as on
  // write: a vendor who downgrades keeps their existing vendor_photos rows, so
  // without this their paid gallery would keep rendering on the free plan.
  // `plan_rank` is the server-synced tier already selected on both public vendor
  // paths (0 free / 1 Pro / 2 Featured) and it counts `trialing`, so founding
  // trials qualify. null/undefined = column absent (older cached payload) =>
  // unknown, so defer rather than hide a legitimate paid gallery.
  function planEligible(v) {
    var rank = v && v.plan_rank;
    if (rank == null) return null;
    return Number(rank) > 0;
  }

  function wireStrip(strip, pips) {
    if (!strip) return;
    var pipEls = pips ? pips.querySelectorAll('.vd-pip') : [];
    strip.addEventListener('scroll', function () {
      if (!pipEls.length) return;
      var idx = Math.round(strip.scrollLeft / strip.offsetWidth);
      for (var i = 0; i < pipEls.length; i++) pipEls[i].classList.toggle('vd-pip-active', i === idx);
    }, { passive: true });
    var down = false, sx = 0, ss = 0;
    strip.addEventListener('mousedown', function (e) { down = true; sx = e.pageX; ss = strip.scrollLeft; strip.__lokDragged = false; });
    strip.addEventListener('mouseleave', function () { down = false; });
    strip.addEventListener('mouseup', function () { down = false; });
    strip.addEventListener('mousemove', function (e) { if (!down) return; e.preventDefault(); if (Math.abs(e.pageX - sx) > 6) strip.__lokDragged = true; strip.scrollLeft = ss - (e.pageX - sx); });
  }

  // Phone photo hero (redesign 2026-09-19): the strip runs edge to edge with
  // Back / Share / Save ON the photo and a "1 / 13" counter instead of 13 dots.
  // The buttons PROXY the real controls (same pattern as the bottom bar) so the
  // favorites call, the share sheet and their tracking are untouched; icons are
  // cloned from those controls so they can never drift. No photos = no hero,
  // and the inline Share / Save in the contact card carry on as before.
  var PH_BACK_SVG = '<svg viewBox="0 0 320 512" aria-hidden="true"><path fill="currentColor" d="M9.4 233.4c-12.5 12.5-12.5 32.8 0 45.3l192 192c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3L77.3 256 246.6 86.600c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0l-192 192z"/></svg>';
  function mountPhoneHero(section, strip, count) {
    if (section.querySelector('.vl-ph-ov')) return;
    document.documentElement.classList.add('vl-ph');
    var ov = ce('div', 'vl-ph-ov');
    var l = ce('div', 'vl-ph-l'), r = ce('div', 'vl-ph-r');
    var back = ce('a', 'vl-ph-btn');
    var realBack = document.querySelector('.vl-back');
    back.href = (realBack && realBack.getAttribute('href')) || '/the-market';
    back.setAttribute('aria-label', 'Back to The Market');
    back.innerHTML = PH_BACK_SVG; // static markup only
    l.appendChild(back);
    function proxy(label, find) {
      var b = ce('button', 'vl-ph-btn'); b.type = 'button'; b.setAttribute('aria-label', label);
      b.addEventListener('click', function (ev) { ev.stopPropagation(); var real = find(); if (real) real.click(); });
      return b;
    }
    function icon(b, real) {
      var ic = real && real.querySelector('svg, img');
      if (ic && !b.firstChild) b.appendChild(ic.cloneNode(true));
    }
    function findShare() { return document.querySelector('.vl-op-card .lk-share, .vl-hero-right .lk-share'); }
    function findSave() { return document.getElementById('vl-save'); }
    var share = proxy('Share', findShare), save = proxy('Follow vendor', findSave);
    r.appendChild(share); r.appendChild(save);
    function syncSave() {
      var real = findSave();
      var on = !!(real && real.classList.contains('vl-save-on'));
      save.classList.toggle('vl-ph-on', on);
      save.setAttribute('aria-pressed', on ? 'true' : 'false');
      save.setAttribute('aria-label', on ? 'Following' : 'Follow vendor');
    }
    // lokali-share.js mounts its button late; a control that never shows up
    // takes its proxy with it rather than leaving a dead circle on the photo.
    var tries = 0;
    var iv = setInterval(function () {
      icon(share, findShare()); icon(save, findSave());
      if ((share.firstChild && save.firstChild) || ++tries >= 20) {
        clearInterval(iv);
        if (!share.firstChild) share.style.display = 'none';
        if (!save.firstChild) save.style.display = 'none';
      }
    }, 500);
    icon(share, findShare()); icon(save, findSave());
    var realSave = findSave();
    if (realSave && window.MutationObserver) new MutationObserver(syncSave).observe(realSave, { attributes: true, attributeFilter: ['class'] });
    syncSave();
    ov.appendChild(l); ov.appendChild(r);
    if (count > 1) {
      var cnt = ce('div', 'vl-ph-cnt'); cnt.setAttribute('aria-hidden', 'true');
      cnt.textContent = '1 / ' + count;
      strip.addEventListener('scroll', function () {
        var w = strip.offsetWidth || 1;
        cnt.textContent = Math.min(count, Math.round(strip.scrollLeft / w) + 1) + ' / ' + count;
      }, { passive: true });
      ov.appendChild(cnt);
    }
    section.appendChild(ov);
  }

  function loadPortfolio(vendorId, vendor) {
    var section = document.getElementById('vl-portfolio');
    if (!section || !vendorId || !window.LokaliAPI) return;
    // Free shows ONE photo (F 2026-11-24). The public read rule already returns
    // only a Free storefront's first photo; the owner reads all their rows, so
    // cap here as well (a downgrade keeps the extra rows, hidden).
    var pfCap = planEligible(vendor) === false ? 1 : PORTFOLIO_MAX;
    window.LokaliAPI.request('vendors', 'GET',
      'vendor/id/' + encodeURIComponent(vendorId) + '/portfolio/photos/list', null, false
    ).then(function (res) {
      var photos = asArray(unwrap(res))
        .filter(function (p) {
          if (!p || p.is_active === false) return false;
          // #117-MIN: a row is renderable with an image OR a parseable video.
          return !!imgUrl(p.image_url || p.image) || !!vlParseVideo(p.video_url);
        })
        .sort(function (a, b) { return (a.sort_order || 0) - (b.sort_order || 0); })
        .slice(0, pfCap);
      if (!photos.length) return; // nothing to show
      var strip = document.getElementById('vl-portfolio-strip');
      var pips = document.getElementById('vl-portfolio-pips');
      if (!strip) return;
      strip.innerHTML = ''; if (pips) pips.innerHTML = '';
      // Lightbox slides: strings for photos, {video:} for videos (see render).
      var urls = photos.map(function (p) {
        var pv = vlParseVideo(p.video_url);
        return (pv && !imgUrl(p.image_url || p.image)) ? { video: pv } : imgUrl(p.image_url || p.image);
      });
      // #97 alt text: vendor_photos has no caption column, so the business name
      // + index is the best truthful alt — better than the empty string that
      // hid a paid feature's photos from search and screen readers.
      var lbl = (vendor && vendor.business_name ? vendor.business_name + ' portfolio' : 'Portfolio');
      var ambientUsed = false;   // ONE muted looping player per strip — motion
                                 // is a spotlight; three flickering tiles are chaos.
      photos.forEach(function (p, i) {
        var f = document.createElement('div');
        f.className = 'vd-frame ' + (i === 0 ? 'vd-frame-main' : 'vd-frame-peek');
        var pv = vlParseVideo(p.video_url);
        if (pv && !imgUrl(p.image_url || p.image)) {
          // #117-MIN video tile. First video = muted looping player (the
          // requested "movement"); later videos = thumbnail + play badge so
          // the strip stays calm and the page stays light.
          f.style.position = 'relative';
          // A clean poster ALWAYS renders first (YouTube thumbnails have
          // predictable URLs; Vimeo gets the brand tile). The player, when it
          // comes, fades in OVER it — so no YouTube chrome is ever the tile.
          if (pv.host === 'youtube') {
            var th = document.createElement('img');
            th.src = 'https://i.ytimg.com/vi/' + pv.id + '/hqdefault.jpg';
            th.alt = '';
            th.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
            f.appendChild(th);
          } else {
            f.style.background = '#2B1A4A';
          }
          if (!ambientUsed) {
            ambientUsed = true;
            // "Remove all the overlay from the thumbnail" (Francesca 2026-08-21).
            // Two tricks, because YouTube's embed cannot be made chromeless by
            // parameters alone (controls=0 hides only the bottom bar; the title
            // overlay and the paused "More videos" tray are contractual):
            //  1. CROP-ZOOM: the iframe is oversized ~42% and centered, so the
            //     top title bar and bottom watermark land OUTSIDE the tile.
            //  2. PLAY-GATED REVEAL: the iframe stays invisible (opacity 0,
            //     UNDER the poster) until YouTube's postMessage API reports
            //     playerState PLAYING — if autoplay is blocked or the video
            //     forbids embedding (music-label uploads often do), customers
            //     see the clean poster, never the tray.
            var fr = document.createElement('iframe');
            fr.style.cssText = 'position:absolute;left:50%;top:50%;width:142%;height:142%;transform:translate(-50%,-50%);border:0;background:transparent;pointer-events:none;opacity:0;transition:opacity .5s;';
            fr.loading = 'lazy';
            fr.allow = 'autoplay';
            fr.tabIndex = -1;
            fr.setAttribute('aria-hidden', 'true');
            // `origin` is REQUIRED for the state stream: with enablejsapi the
            // widget only posts infoDelivery to the origin named in the URL —
            // without it the handshake answers 'alreadyInitialized' and then
            // goes silent (found empirically; the reveal never fired).
            fr.src = vlEmbedSrc(pv, true) + '&enablejsapi=1&origin=' + encodeURIComponent(window.location.origin) + '&widgetid=1';
            if (pv.host === 'youtube') {
              // Handshake: after load, ask the player to stream state events;
              // reveal only on PLAYING (state 1). Messages are filtered by
              // SOURCE WINDOW, not just origin, so another embed cannot spoof.
              window.addEventListener('message', function (ev) {
                if (ev.source !== fr.contentWindow) return;
                var d = ev.data;
                if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { return; } }
                if (d && d.info && d.info.playerState === 1) {
                  fr.style.opacity = '1';
                  var b1 = f.querySelector('[data-vl-badge]');
                  if (b1) b1.style.opacity = '0';
                }
              });
              fr.addEventListener('load', function () {
                try {
                  fr.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'lok-amb', channel: 'widget' }), '*');
                } catch (e) {}
              });
            } else {
              // Vimeo: same play-gated reveal, via Vimeo's player events.
              window.addEventListener('message', function (ev) {
                if (ev.source !== fr.contentWindow) return;
                var d = ev.data;
                if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { return; } }
                if (d && (d.event === 'play' || d.event === 'playing' || d.event === 'timeupdate')) {
                  fr.style.opacity = '1';
                  var b2 = f.querySelector('[data-vl-badge]');
                  if (b2) b2.style.opacity = '0';
                }
              });
              fr.addEventListener('load', function () {
                try {
                  fr.contentWindow.postMessage(JSON.stringify({ method: 'addEventListener', value: 'playing' }), '*');
                  fr.contentWindow.postMessage(JSON.stringify({ method: 'addEventListener', value: 'timeupdate' }), '*');
                } catch (e) {}
              });
            }
            f.appendChild(fr);
          }
          var badge = document.createElement('div');
          badge.textContent = '\u25B6';
          badge.setAttribute('data-vl-badge', '1');
          badge.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:34px;text-shadow:0 2px 10px rgba(0,0,0,.6);pointer-events:none;transition:opacity .5s;';
          f.appendChild(badge);
          f.style.cursor = 'pointer';
          f.setAttribute('role', 'button');
          f.setAttribute('aria-label', 'Play video');
          f.addEventListener('click', function () {
            if (strip.__lokDragged) { strip.__lokDragged = false; return; }
            openLightbox(urls, i, lbl);
          });
          strip.appendChild(f);
          if (pips) { var pip0 = document.createElement('span'); pip0.className = 'vd-pip' + (i === 0 ? ' vd-pip-active' : ''); pips.appendChild(pip0); }
          return;
        }
        var img = document.createElement('img');
        // CLEAN-P23: the tile gets a 960-edge variant; the lightbox (urls above)
        // still opens the full object.
        imgSet(img, imgUrl(p.image_url || p.image), 960);
        // #149b: vendor-chosen focal point (dragged in the portfolio manager);
        // absent = browser default, center. The lightbox shows the full image.
        if (p.image_focus_x != null && p.image_focus_y != null) {
          img.style.objectPosition = p.image_focus_x + '% ' + p.image_focus_y + '%';
        }
        img.alt = photos.length > 1 ? lbl + ' photo ' + (i + 1) : lbl + ' photo';
        img.style.cursor = 'zoom-in';
        // Click to enlarge — but ignore the click that ends a drag-scroll (#63).
        f.addEventListener('click', function () {
          if (strip.__lokDragged) { strip.__lokDragged = false; return; }
          openLightbox(urls, i, lbl);
        });
        f.appendChild(img); strip.appendChild(f);
        if (pips) { var pip = document.createElement('span'); pip.className = 'vd-pip' + (i === 0 ? ' vd-pip-active' : ''); pips.appendChild(pip); }
      });
      if (photos.length < 2 && pips) pips.style.display = 'none';
      wireStrip(strip, pips);
      // ONEPAGE photo-grid hero: the desktop grid template is keyed off how
      // many photos there are (5 = Airbnb big+4, 3 = big+2, etc. — see OP_CSS).
      section.setAttribute('data-op-count', String(photos.length));
      // #164: 4+ photos cap the desktop hero at big+2 with a "Show all N
      // photos" pill (see OP_CSS) — every visible tile still opens the
      // lightbox at itself; the pill opens it at the first HIDDEN photo, so
      // clicking "more" always shows something new. Mobile is untouched
      // (swipe strip + pips already communicate the full count).
      section.classList.remove('vl-port-capped');
      if (ONEPAGE && photos.length > 3) {
        section.classList.add('vl-port-capped');
        var more = document.createElement('button');
        more.type = 'button';
        more.className = 'vl-port-more';
        // Static glyph markup only; the count is a number — nothing
        // vendor-authored goes through innerHTML (SEC-001).
        more.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="display:block;"><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/></svg>';
        more.appendChild(document.createTextNode('Show all ' + photos.length + ' photos'));
        more.addEventListener('click', function (e) {
          e.stopPropagation();
          openLightbox(urls, 3, lbl);
        });
        strip.appendChild(more);
      }
      // 'block', NOT '' — the Webflow element carries a combo class whose
      // stylesheet rule is display:none, so clearing the inline style just
      // fell back to hidden (live photos were loading invisibly, 2026-07-19).
      if (ONEPAGE) mountPhoneHero(section, strip, photos.length);
      section.style.display = 'block';
    });
  }

  // ---- contact channels -------------------------------------------------
  // Log a direct-contact click as a lead event (fire-and-forget; the
  // tel:/sms:/mailto:/wa.me navigation proceeds untouched).
  function trackChannel(el, type) {
    if (!el) return;
    el.addEventListener('click', function () {
      if (window.LokaliAPI && window.LokaliAPI.leads && currentVendorId != null) {
        window.LokaliAPI.leads.trackEvent(currentVendorId, type, 'listing');
      }
      // #110 GA4: mirror of the first-party lead event (channel = email/sms/
      // whatsapp/call/website/instagram). No contact values, ids only.
      try { if (typeof window.gtag === 'function') window.gtag('event', 'lead_click', { channel: type, vendor_id: currentVendorId != null ? String(currentVendorId) : '' }); } catch (e) {}
    });
  }

  function initContact(v) {
    var name = v.business_name || 'this vendor';
    var email = v.contact_email;
    // Country-code-normalized digits — ONE builder for every channel (sms/wa/
    // tel + the op-bar Call proxy, which clicks the real #vl-ch-call anchor).
    var phone = normPhone(v.phone_number);
    var foundCopy = "Hi " + name + ", I found you on Lokali and I'd love to learn more about your services.";

    var emailEl = document.getElementById('vl-ch-email');
    if (emailEl) {
      // SEC-067: contact_email is owner-writable and never format-checked
      // server-side, so an address carrying '?' or '&' would add the vendor's
      // own bcc/body to the SHOPPER's draft. Keep the single literal '@',
      // encode the rest, and hide the pill when it is not an address at all.
      if (looksLikeEmail(email)) {
        emailEl.href = 'mailto:' + encodeURIComponent(String(email).trim()).replace(/%40/g, '@') +
          '?subject=' + encodeURIComponent('I found you on Lokali: inquiry') +
          '&body=' + encodeURIComponent(foundCopy);
      } else { show(emailEl, false); }
    }
    var smsEl = document.getElementById('vl-ch-sms');
    if (smsEl) {
      if (phone && v.text_messages) { smsEl.href = 'sms:+' + phone + '?body=' + encodeURIComponent(foundCopy); }
      else { show(smsEl, false); }
    }
    var waEl = document.getElementById('vl-ch-whatsapp');
    if (waEl) {
      if (phone && v.whatsapp_messages) { waEl.href = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(foundCopy); }
      else { show(waEl, false); }
    }
    var callEl = document.getElementById('vl-ch-call');
    if (callEl) {
      // #76c: phone_calls===false means the vendor unticked "Customers can call
      // me" — missing/null (pre-patch rows) keeps the legacy always-show.
      if (phone && v.phone_calls !== false) { callEl.href = 'tel:+' + phone; }
      else { show(callEl, false); }
    }
    // Label helper for the meta links (set by styleHeroChrome); falls back to
    // the static "Website"/"Instagram" text when there's no span to fill.
    function setLinkLabel(el, text) {
      var lbl = el && el.querySelector && el.querySelector('.vl-link-label');
      if (lbl && text) lbl.textContent = text;
    }
    // Instagram is a PRIVATE field since #76b / 2026-09-27: Lokali collects
    // the handle only to tag the vendor as a collaborator in its own social
    // posts. It is never rendered here, and the href is never populated
    // (before this the hidden link still carried the handle in the DOM).
    var igEl = document.getElementById('vl-ig');
    var handle = '';
    if (igEl) { igEl.removeAttribute('href'); show(igEl, false); }
    var webBtn = document.getElementById('vl-website');
    if (webBtn) {
      if (v.website_url) {
        var wbu = v.website_url;
        webBtn.href = lkOutboundHref(/^https?:\/\//i.test(wbu) ? wbu : 'https://' + wbu, 'storefront');
        webBtn.target = '_blank';
        webBtn.rel = 'noopener';
        // Instagram-bio style: show the bare domain, not a generic "Website".
        var domain = String(wbu).replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/.*$/, '');
        setLinkLabel(webBtn, domain);
      } else { show(webBtn, false); }
    }
    // Neither link → drop the whole row (kills its top margin).
    var linksRow = document.getElementById('vl-links-row');
    if (linksRow && !v.website_url && !handle) show(linksRow, false);
    // 2026-10-02 (F punchlist 9): LinkedIn is read on its own (never 42501s a
    // vendor read if the column grant lags the script) and lights up the hero
    // link + the one-page chip once it arrives. Clicks log as channel 'linkedin'.
    var liEl = document.getElementById('vl-linkedin');
    if (liEl) trackChannel(liEl, 'linkedin');
    (function () {
      var sapi = window.LokaliSupabaseAPI && window.LokaliSupabaseAPI.vendors;
      if (!sapi || typeof sapi.publicLinkedin !== 'function' || v.id == null) return;
      sapi.publicLinkedin(v.id).then(function (res) {
        var url = res && typeof res.data === 'string' ? res.data.trim() : '';
        if (!/^https:\/\/([a-z0-9-]+\.)*linkedin\.com\/\S+$/i.test(url)) return;
        if (liEl) {
          liEl.href = url;
          liEl.target = '_blank';
          liEl.rel = 'noopener';
          liEl.setAttribute('aria-label', 'LinkedIn (opens in a new tab)');
          show(liEl, true);
          if (linksRow) show(linksRow, true);
        }
        mountOpLinkedin(v, url);
      }).catch(function () {});
    })();

    trackChannel(emailEl, 'email');
    trackChannel(smsEl, 'sms');
    trackChannel(waEl, 'whatsapp');
    trackChannel(callEl, 'call');
    trackChannel(igEl, 'instagram');
    trackChannel(webBtn, 'website');
    trackChannel(document.getElementById('vl-about-website'), 'website');
    mountOpWebsite(v);
    syncOpBar(); // ONEPAGE mobile bar mirrors the real Call/message controls
  }

  // ---- hero + about population ------------------------------------------
  // #80 — slim "you're viewing your own storefront" bar at the top of the
  // page, only for the listing's owner. Idempotent; soft violet, PJS.
  // F 2026-09-19: the Details card went (Category + Member since already show
  // higher on the page) and its one unique row, Website, moved into the contact
  // card where it stays in view. Same 'website' lead event as the old link.
  function mountOpWebsite(v) {
    if (!ONEPAGE) return;
    var old = document.getElementById('vl-about-website');
    var oldCard = old && old.closest ? old.closest('.vl-about-card') : null;
    if (oldCard) oldCard.style.display = 'none';
    var card = document.querySelector('.vl-op-card');
    if (!card || !v || !v.website_url || document.getElementById('vl-op-web')) return;
    var u = String(v.website_url).trim();
    var wrap = ce('div'); wrap.id = 'vl-op-web';
    // A chip like "Ways to pay" above it (icon, label, leaves-the-site arrow),
    // not a bordered box holding a raw URL, which read as a text field (F 09-19).
    // Many vendors' "website" IS their Instagram: say so, with the handle.
    var bare = u.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/[\/?#]+$/, '');
    var ig = bare.match(/^instagram\.com\/([A-Za-z0-9._]{1,30})$/i);
    var k = ce('span', 'vl-op-web-k'); k.textContent = ig ? 'Instagram' : 'Website'; wrap.appendChild(k);
    var a = ce('a', 'vl-op-web-chip');
    a.href = lkOutboundHref(/^https?:\/\//i.test(u) ? u : 'https://' + u, 'storefront');
    a.target = '_blank'; a.rel = 'noopener';
    a.appendChild(maskIcon(ig ? ICON_IG : ICON_GLOBE, '#5F51B8', 15));
    var lbl = ce('span', 'vl-op-web-l');
    lbl.textContent = ig ? '@' + ig[1] : bare.replace(/\/.*$/, ''); // a plain site shows its domain, as the hero link always has
    a.appendChild(lbl);
    var out = ce('span', 'vl-op-web-out');
    out.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>'; // static markup only
    a.appendChild(out);
    a.setAttribute('aria-label', (ig ? 'Instagram, @' + ig[1] : 'Website, ' + bare) + ' (opens in a new tab)');
    a.title = bare;
    trackChannel(a, 'website');
    wrap.appendChild(a);
    card.appendChild(wrap);
  }

  // 2026-10-02 (F punchlist 9): the LinkedIn chip in the one-page contact card,
  // the same family as the website chip above it (shares #vl-op-web when the
  // vendor has a website; builds the wrap when they only have LinkedIn).
  function mountOpLinkedin(v, url) {
    var card = document.querySelector('.vl-op-card');
    if (!card || !url || document.getElementById('vl-op-linkedin')) return;
    var wrap = document.getElementById('vl-op-web');
    if (!wrap) {
      wrap = ce('div'); wrap.id = 'vl-op-web';
      var k = ce('span', 'vl-op-web-k'); k.textContent = 'LinkedIn'; wrap.appendChild(k);
      card.appendChild(wrap);
    } else {
      var k2 = wrap.querySelector('.vl-op-web-k');
      if (k2 && k2.textContent === 'Website') k2.textContent = 'Website and LinkedIn';
    }
    var a = ce('a', 'vl-op-web-chip');
    a.id = 'vl-op-linkedin';
    a.href = url;
    a.target = '_blank'; a.rel = 'noopener';
    a.style.marginTop = wrap.querySelector('.vl-op-web-chip') ? '8px' : '';
    var ico = ce('span'); ico.innerHTML = LK_FA.linkedin; ico.style.cssText = 'display:inline-flex;color:#5F51B8;'; ico.firstChild.style.width = '15px'; ico.firstChild.style.height = '15px';
    a.appendChild(ico);
    var lbl = ce('span', 'vl-op-web-l'); lbl.textContent = 'LinkedIn'; a.appendChild(lbl);
    var out = ce('span', 'vl-op-web-out');
    out.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>'; // static markup only
    a.appendChild(out);
    a.setAttribute('aria-label', 'LinkedIn (opens in a new tab)');
    trackChannel(a, 'linkedin');
    wrap.appendChild(a);
  }

  function injectOwnerStorefrontBar() {
    if (document.querySelector('[data-vl-ownerbar]')) return;
    var bar = ce('div');
    bar.setAttribute('data-vl-ownerbar', '');
    bar.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:14px;flex-wrap:wrap;' +
      'background:#F3EEFF;border-bottom:1px solid #E4DCF7;padding:10px 16px;' +
      "font-family:'Plus Jakarta Sans',sans-serif;font-size:14px;color:#3b3654;text-align:center;";
    bar.innerHTML =
      '<span style="display:inline-flex;align-items:center;gap:8px;">' +
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6E3CFF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;"><path d="M3 9l1.5-5h15L21 9"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 11.5V20h14v-8.5"/><path d="M9 20v-5h6v5"/></svg>' +
      'You’re viewing your own storefront. This is what customers see.</span>' +
      '<a href="/vendor-dashboard/dashboard" style="background:#6E3CFF;color:#fff;font-weight:700;' +
      'font-size:13px;padding:7px 16px;border-radius:999px;text-decoration:none;font-family:inherit;' +
      'white-space:nowrap;">Back to my dashboard</a>';
    var page = document.querySelector('.vl-page');
    if (page && page.parentNode) page.parentNode.insertBefore(bar, page);
    else document.body.insertBefore(bar, document.body.firstChild);
  }

  // #90 publish gate — friendly "not public yet" page for direct slug hits on
  // a storefront that hasn't met the minimum bar. Never a 404: the row is
  // readable, only discovery is gated. Visitors get a soft check-back note;
  // the OWNER gets a requirements checklist + a dashboard link.
  // Shared by the not-public and not-found states.
  function injectNpStyles() {
    if (document.getElementById('vl-np-styles')) return;
    var st = ce('style');
    st.id = 'vl-np-styles';
    st.textContent = [
      '.vl-np{font-family:"Plus Jakarta Sans",sans-serif;max-width:560px;margin:64px auto 96px;padding:40px 32px;',
      'background:linear-gradient(180deg,#faf7ff 0%,#fff 70%);border:1px solid #eee9fb;border-radius:20px;',
      'text-align:center;color:#3b3654;}',
      '.vl-np-emoji{line-height:1;margin-bottom:14px;color:#6002EE;}',
      '.vl-np h1{font-size:26px;font-weight:700;color:#231d3f;margin:0 0 10px;font-family:inherit;}',
      '.vl-np p{font-size:16px;line-height:1.6;margin:0 0 20px;}',
      '.vl-np-list{text-align:left;margin:0 auto 22px;max-width:360px;padding:0;list-style:none;}',
      '.vl-np-list li{display:flex;align-items:center;gap:10px;padding:8px 0;font-size:15px;}',
      '.vl-np-dot{width:22px;height:22px;border-radius:50%;flex:0 0 22px;display:flex;align-items:center;',
      'justify-content:center;font-size:13px;font-weight:700;}',
      '.vl-np-done{background:#e9f8ef;color:#1e7e46;}',
      '.vl-np-todo{background:#fdeee2;color:#c05621;}',
      '.vl-np-btn{display:inline-block;background:#6E3CFF;color:#fff;font-weight:700;font-size:15px;',
      'padding:12px 26px;border-radius:999px;text-decoration:none;font-family:inherit;border:none;cursor:pointer;}', // border/cursor: the retry variant is a <button>
      '.vl-np-sub{display:block;margin-top:14px;font-size:14px;}',
      '.vl-np-sub a{color:#6E3CFF;text-decoration:underline;}'
    ].join('');
    document.head.appendChild(st);
  }

  function renderNotPublicState(v) {
    var API = window.LokaliAPI;
    function escapeHtml(s) {
      return String(s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }
    var page = document.querySelector('.vl-page') || document.querySelector('main') || document.body;
    // Hide the Webflow template content so placeholder data never shows.
    for (var i = 0; i < page.children.length; i++) page.children[i].style.display = 'none';
    injectNpStyles();

    var card = ce('div', 'vl-np');
    function frag(html) { var d = ce('div'); d.innerHTML = html; return d; }
    // Visitor variant first — upgraded in place if the viewer owns this storefront.
    card.appendChild(frag(
      '<div class="vl-np-emoji"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#4E9B7A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21v-8"/><path d="M12 13c0-4 2.5-7 7-7 0 4-2.5 7-7 7z"/><path d="M12 11c0-3.2-2-5.5-5.5-5.5 0 3.2 2 5.5 5.5 5.5z"/></svg></div>' +
      '<h1>This storefront isn’t public yet</h1>' +
      '<p>' + (v.business_name ? escapeHtml(v.business_name) : 'This vendor') +
      ' is still setting things up. Check back soon!</p>' +
      '<a class="vl-np-btn" href="/the-market">Browse local vendors</a>'
    ));
    page.appendChild(card);
    document.title = 'Coming soon | Lokali';

    // Owner variant: checklist of what's missing + dashboard link.
    if (API && API.vendors && API.vendors.me) {
      API.vendors.me().then(function (vm) {
        var mine = (vm && vm.data) || null;
        if (mine && mine.vendor) mine = mine.vendor;
        if (!mine || String(mine.id) !== String(v.id)) return;
        var catsOk = !!(v.categories_id && v.categories_id.length);
        var locsOk = !!(v.locations_id && v.locations_id.length);
        function row(ok, label) {
          return '<li><span class="vl-np-dot ' + (ok ? 'vl-np-done">✓' : 'vl-np-todo">•') +
                 '</span>' + label + '</li>';
        }
        // The listings requirement needs real data — a hardcoded false told
        // vendors with live listings to fix the wrong thing. Owner-context
        // lists return all rows, so count only active ones (the publish gate
        // requires >=1 LIVE listing).
        Promise.all([
          API.services.listByVendor(v.id).catch(function () { return { data: [] }; }),
          API.products.listByVendor(v.id).catch(function () { return { data: [] }; })
        ]).then(function (lr) {
          function liveCount(res) {
            return asArray(unwrap(res)).filter(function (x) { return x && x.is_active !== false; }).length;
          }
          var itemsOk = (liveCount(lr[0]) + liveCount(lr[1])) > 0;
          card.innerHTML =
            '<div class="vl-np-emoji">' + LK_FA.store + '</div>' +
            '<h1>Your storefront isn’t live yet</h1>' +
            '<p>Customers can’t find it on The Market until these are done:</p>' +
            '<ul class="vl-np-list">' +
            row(catsOk, 'Pick your category') +
            row(locsOk, 'Set your service area') +
            row(itemsOk, 'Add at least one service or product') +
            // 2026-09-21 gate (patch_publish_gate_profile.sql). Owner read only: the
            // address is private, so these come from vendors.me(), never from `v`.
            row(!!(mine.address && String(mine.address).trim()), 'Add your ZIP code') +
            row(!!(mine.business_description && String(mine.business_description).trim()), 'Write your business description') +
            '</ul>' +
            '<a class="vl-np-btn" href="/vendor-dashboard/dashboard">Finish setting up</a>' +
            '<span class="vl-np-sub">It goes live automatically the moment everything’s in.</span>';
        });
      }).catch(function () {});
    }
  }

  // Unknown slug / vendor fetch dead after retries — the template's demo
  // vendor ("Maria's Sweet Studio") must never render as a real storefront.
  // Transient-failure sibling of renderNotFoundState — same shell, honest copy.
  function renderLoadErrorState() {
    var page = document.querySelector('.vl-page') || document.querySelector('main') || document.body;
    for (var i = 0; i < page.children.length; i++) page.children[i].style.display = 'none';
    injectNpStyles();
    var card = ce('div', 'vl-np');
    card.innerHTML =
      '<div class="vl-np-emoji">' + LK_FA.hourglass + '</div>' +
      '<h1>Having trouble loading this storefront</h1>' +
      '<p>It’s us, not you. Give it another try in a moment.</p>' +
      '<button type="button" class="vl-np-btn" data-vl-retry>Try again</button>';
    card.querySelector('[data-vl-retry]').addEventListener('click', function () { window.location.reload(); });
    page.appendChild(card);
  }

  function renderNotFoundState() {
    var page = document.querySelector('.vl-page') || document.querySelector('main') || document.body;
    for (var i = 0; i < page.children.length; i++) page.children[i].style.display = 'none';
    injectNpStyles();
    var card = ce('div', 'vl-np');
    card.innerHTML =
      '<div class="vl-np-emoji">' + LK_FA.search + '</div>' +
      '<h1>This vendor isn’t available</h1>' +
      '<p>The storefront you’re looking for doesn’t exist, or the link is out of date.</p>' +
      '<a class="vl-np-btn" href="/the-market">Browse local vendors</a>';
    page.appendChild(card);
    document.title = 'Vendor not found | Lokali';
  }

  // Away mode (2026-09-17, patch_dashboard_additions.sql): a dated away line
  // under the tagline. A past date means "not away"; nothing else changes
  // (listings, ranking and the contact buttons stay as they are).
  function awayState(v) {
    if (!v || !v.away_until) return null;
    var d = String(v.away_until).slice(0, 10);
    var t = new Date(); var today = t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2);
    if (d < today) return null;
    var parts = d.split('-'); var when = new Date(+parts[0], +parts[1] - 1, +parts[2]);
    return { until: d, label: when.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), note: String(v.away_note || '').trim(), accepts: v.away_accepts_inquiries !== false };
  }
  function renderAway(v) {
    var a = awayState(v);
    var old = document.getElementById('vl-away'); if (old) old.parentNode.removeChild(old);
    if (!a) return;
    var tagEl = document.getElementById('vl-tagline') || document.getElementById('vl-name');
    if (!tagEl || !tagEl.parentNode) return;
    if (!document.getElementById('vl-away-css')) {
      var st = document.createElement('style'); st.id = 'vl-away-css';
      st.textContent = '#vl-away{display:flex;gap:10px;align-items:flex-start;background:#FFF2DF;border:1px solid #FFDDB0;border-radius:10px;padding:10px 12px;margin:10px 0 6px;font:500 13px/1.5 "Plus Jakarta Sans",system-ui,sans-serif;color:#B8471B;max-width:640px;}' +
        '#vl-away svg{width:14px;height:14px;flex-shrink:0;margin-top:2px;fill:currentColor;}#vl-away b{font-weight:700;}';
      document.head.appendChild(st);
    }
    var esc = function (x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var box = document.createElement('div'); box.id = 'vl-away';
    box.innerHTML = '<svg viewBox="0 0 512 512" aria-hidden="true"><path d="M256 0a256 256 0 1 0 0 512A256 256 0 1 0 256 0zm24 120v128l88 88-34 34-102-102V120h48z"/></svg>' +
      '<div><b>Away until ' + esc(a.label) + '.</b> ' + (a.note ? esc(a.note) : (a.accepts ? 'You can still send a message; replies will come after that.' : 'Messages are paused until then.')) + '</div>';
    tagEl.parentNode.insertBefore(box, tagEl.nextSibling);
  }

  function populateVendor(v, labels) {
    setText('vl-name', v.business_name);
    setText('vl-tagline', v.business_tagline || '');
    var tagEl = document.getElementById('vl-tagline');
    if (tagEl && !(v.business_tagline)) show(tagEl, false);
    try { renderAway(v); } catch (e) {}

    // avatar — show the photo, falling back to initials when there's no image (or it fails to load)
    var av = document.getElementById('vl-avatar');
    // The Webflow build left a literal <imgraw> placeholder element here — browsers
    // don't render it as an image, so swap it for a real <img> before setting src.
    if (av && av.tagName !== 'IMG') {
      var realImg = ce('img', av.className);
      realImg.id = av.id;
      realImg.alt = av.getAttribute('alt') || '';
      av.parentNode.replaceChild(realImg, av);
      av = realImg;
    }
    var circle = av ? av.parentNode : document.querySelector('.vl-avatar');
    var photo = photoUrl(v.profile_photo);
    function showInitials() {
      if (av) av.style.display = 'none';
      if (circle) {
        circle.classList.add('vl-avatar-initials');
        var txt = circle.querySelector('.vl-avatar-txt');
        if (!txt) { txt = ce('span', 'vl-avatar-txt'); circle.appendChild(txt); }
        txt.textContent = initials(v.business_name);
      }
    }
    if (av && photo) {
      av.style.display = '';
      imgSet(av, photo, 240); // CLEAN-P23 — before the error handler
      var lgPos = focusPos(v.profile_focus_x, v.profile_focus_y); // logo focal point (F 2026-11-21)
      if (lgPos) av.style.objectPosition = lgPos;
      av.addEventListener('error', showInitials);
      makeZoomable(av, photo, v.business_name); // 2026-10-02 (F punchlist 10): tap the logo to enlarge
    } else {
      showInitials();
    }

    // badges
    show(document.getElementById('vl-badge-founding'), !!v.is_founding_member);
    // "Verified" = the OWNER completed Stripe Identity (gov ID + selfie) — a
    // Pro/Featured perk. It is NOT a business/licensing check: Stripe Identity
    // verifies individuals only (no standalone KYB API), and /pricing's FAQ says
    // so publicly. Never word this as "business verified" (#144-COPY 2026-08-17).
    // NOT mere address geocoding. address_verified must not trigger this badge.
    show(document.getElementById('vl-badge-verified'), !!(v.is_verified || v.identity_status === 'verified'));
    // #86 (2026-07-18): the ★ Featured badge is REMOVED by decision — it read
    // as "pays more" and clashed with the founding badge. The old #73 injection
    // is gone and any static Webflow element is hidden. Placement ranking
    // (#75 plan_rank) and the server-synced is_featured column are untouched.
    show(document.getElementById('vl-badge-featured'), false);

    // category (first categories_id mapped via labels.categories)
    var catId = (Array.isArray(v.categories_id) && v.categories_id.length) ? v.categories_id[0] : null;
    var catName = '';
    if (catId != null && labels.categories) catName = labels.categories[catId] || '';
    if (catName) { setText('vl-category', catName); setText('vl-about-category', catName); }
    else {
      // No resolvable name (labels fetch failed / no category) — the template's
      // hardcoded category must not read as this vendor's; clear + hide the row.
      setText('vl-category', '');
      setText('vl-about-category', '');
      var catSpan0 = document.getElementById('vl-category');
      var catRow0 = catSpan0 && catSpan0.closest ? catSpan0.closest('.vl-meta-row') : null;
      show(catRow0 || catSpan0, false);
    }
    styleCategoryPill(catId); // colored pill + icon, matching the vendor card

    // area pills (locations_id mapped via labels.locations)
    var areas = document.getElementById('vl-areas');
    if (areas && Array.isArray(v.locations_id) && labels.locations) {
      var names = v.locations_id.map(function (id) { return labels.locations[id]; }).filter(Boolean);
      if (names.length) {
        areas.innerHTML = '';
        names.forEach(function (n) {
          var s = document.createElement('span'); s.className = 'vl-area-pill'; s.textContent = n; areas.appendChild(s);
        });
      }
    }

    // member since
    if (v.created_at) {
      var yr = new Date(v.created_at).getFullYear();
      if (yr) { setText('vl-since', 'Part of the Lokali community since ' + yr); setText('vl-about-since', yr); }
    }

    // about bio + website — empty must CLEAR the template's demo bio
    setText('vl-about-bio', v.business_description || '');
    if (ONEPAGE) setTimeout(function () { opClamp(document.getElementById('vl-about-bio')); }, 0); // after renderMeetVendor re-homes it
    var web = document.getElementById('vl-about-website');
    if (web) {
      if (v.website_url) {
        var u = v.website_url; var href = /^https?:\/\//i.test(u) ? u : 'https://' + u;
        web.href = lkOutboundHref(href, 'storefront'); web.textContent = u.replace(/^https?:\/\//i, '').replace(/\/$/, '');
        web.target = '_blank';
        web.rel = 'noopener';
      } else { web.textContent = '—'; web.removeAttribute('href'); }
    }

    renderPayLinks(v);
    initContact(v);
    if (ONEPAGE) {
      // #76: the About card is about the BUSINESS — say so (the personal side
      // lives in the meet grid when owner info exists).
      var abl = document.querySelector('[data-vl-panel="about"] .vl-about-label');
      if (abl && /^about$/i.test((abl.textContent || '').trim())) abl.textContent = 'About the business';
      renderHighlights(v); renderMeetVendor(v, labels);
    }
    injectVendorReport(v);
    if (v.id != null) {
      var hero = document.querySelector('[data-lokali-vendor-id]');
      if (hero) hero.setAttribute('data-lokali-vendor-id', String(v.id));
    }
  }

  // ---- #76e Meet the Vendor (ONEPAGE only) -------------------------------
  // Renders ONLY when the vendor filled the optional personal fields
  // (owner_name / owner_bio / owner_photo — dashboard "Meet the Vendor" card):
  //   • a compact Airbnb-style host row as the first stacked section
  //     ("Run by {name}" + photo + Learn more → the About section)
  //   • a personal intro block (photo + bio) prepended inside About
  // All text via textContent (owner fields are vendor-typed), photo through
  // photoUrl() (scheme-sanitized).
  function renderMeetVendor(v, labels) {
    var name = (v.owner_name || '').trim();
    var bio = (v.owner_bio || '').trim();
    var langs = (v.owner_languages || '').trim();
    var photo = photoUrl(v.owner_photo);
    if (!name && !bio && !photo && !langs) return;
    if (document.getElementById('vl-op-sec-meet')) return;
    var main = document.querySelector('.vl-op-main');
    if (!main) return;

    // About section heading goes personal once we know who runs the place.
    if (name) {
      var aboutSec = document.getElementById('vl-op-sec-about');
      var aboutH = aboutSec && aboutSec.querySelector('.vl-op-h');
      if (aboutH) aboutH.textContent = 'More about ' + name + ' & the business';
    }

    function initialsEl(size) {
      var el = ce('div');
      el.style.cssText = 'width:' + size + 'px;height:' + size + 'px;border-radius:50%;background:#F3EBFF;color:#6002EE;display:flex;align-items:center;justify-content:center;font:600 ' + Math.round(size / 2.8) + 'px "Plus Jakarta Sans",sans-serif;flex:none;';
      el.textContent = initials(name || v.business_name);
      return el;
    }
    function avatarEl(size) {
      var el;
      if (photo) {
        el = ce('img');
        // #97: a photo of a person — their name is the alt (matches the
        // initials fallback below, which "reads" the same way).
        imgSet(el, photo, 240); el.alt = name || v.business_name || ''; // CLEAN-P23
        el.style.cssText = 'width:' + size + 'px;height:' + size + 'px;border-radius:50%;object-fit:cover;flex:none;box-shadow:0 3px 10px rgba(26,24,41,.12);';
        if (focusPos(v.owner_focus_x, v.owner_focus_y)) el.style.objectPosition = focusPos(v.owner_focus_x, v.owner_focus_y); // owner focal point (F 2026-11-21)
        // 2026-10-01: blocked/failed photo -> initials circle, not alt text in a ring.
        el.addEventListener('error', function () { if (el.parentNode) el.parentNode.replaceChild(initialsEl(size), el); });
        makeZoomable(el, photo, name || v.business_name); // 2026-10-02 (F punchlist 10): tap the owner photo to enlarge
      } else {
        el = initialsEl(size);
      }
      return el;
    }

    // --- host row section (top) ---
    var sec = ce('section', 'vl-op-sec');
    sec.id = 'vl-op-sec-meet';
    var h = ce('h2', 'vl-op-h'); h.textContent = 'Meet the vendor';
    sec.appendChild(h);
    var row = ce('div', 'vl-meet-row');
    row.style.cssText = 'display:flex;align-items:center;gap:16px;font-family:"Plus Jakarta Sans",sans-serif;';
    row.appendChild(avatarEl(64));
    var txt = ce('div');
    var b = ce('div');
    b.style.cssText = 'font-weight:700;font-size:17px;color:#1A1829;';
    b.textContent = name ? 'Run by ' + name : ('Meet ' + (v.business_name || 'the vendor'));
    txt.appendChild(b);
    var subBits = [];
    if (v.created_at) { var yr = new Date(v.created_at).getFullYear(); if (yr) subBits.push('On Lokali since ' + yr); }
    if (langs) subBits.push('Speaks ' + langs);
    if (subBits.length) {
      var sub = ce('div');
      sub.style.cssText = 'color:#6B6880;font-weight:600;font-size:14px;';
      sub.textContent = subBits.join(' · ');
      txt.appendChild(sub);
    }
    row.appendChild(txt);
    var learn = ce('a', 'vl-meet-learn');
    learn.href = '#vl-op-sec-about';
    learn.textContent = 'Learn more →';
    learn.style.cssText = 'margin-left:auto;font-weight:700;font-size:14px;color:#6002EE;text-decoration:none;white-space:nowrap;';
    learn.addEventListener('click', function (ev) { ev.preventDefault(); onepageScrollTo('about'); });
    row.appendChild(learn);
    sec.appendChild(row);
    // Mockup v3 order: identity -> highlights -> Meet the vendor -> Services.
    var hlSec = document.getElementById('vl-op-sec-highlights');
    var heroInMain = main.querySelector('.vl-hero');
    if (hlSec) main.insertBefore(sec, hlSec.nextSibling);
    else if (heroInMain) main.insertBefore(sec, heroInMain.nextSibling);
    else main.insertBefore(sec, main.firstChild);

    // --- host card + bio inside the About section (mockup layout) ---
    var aboutPanel = $('[data-vl-panel="about"]');
    if (aboutPanel && (bio || photo || name)) {
      var block = ce('div', 'vl-meet-grid');
      block.id = 'vl-meet-about';
      var card = ce('div', 'vl-host-card');
      var av = avatarEl(88);
      av.style.margin = '0 auto 10px';
      card.appendChild(av);
      if (name) { var nm = ce('div', 'vl-host-nm'); nm.textContent = name; card.appendChild(nm); }
      var rl = ce('div', 'vl-host-rl');
      rl.textContent = v.business_name ? 'Founder, ' + v.business_name : 'The person behind the business';
      card.appendChild(rl);
      var stats = ce('div', 'vl-host-stats');
      function stat(k, val) {
        if (!val) return;
        var row = ce('div', 'vl-host-st');
        var sk = ce('span'); sk.textContent = k;
        var sv = ce('b'); sv.textContent = val;
        row.appendChild(sk); row.appendChild(sv); stats.appendChild(row);
      }
      stat('On Lokali since', v.created_at ? String(new Date(v.created_at).getFullYear()) : '');
      if (v.is_verified || v.identity_status === 'verified') stat('Identity', 'ID checked');
      // Based in = the vendor's first service area (labels already resolved)
      var basedIn = '';
      if (Array.isArray(v.locations_id) && v.locations_id.length && labels && labels.locations) {
        basedIn = labels.locations[v.locations_id[0]] || '';
      }
      stat('Based in', basedIn);
      stat('Speaks', langs);
      card.appendChild(stats);
      block.appendChild(card);
      var bt = ce('div', 'vl-meet-txt');
      if (bio) {
        var bp = ce('div', 'vl-meet-bio');
        bp.textContent = bio;
        bt.appendChild(bp);
      }
      // The business description moves in under its own heading — it used to
      // float in a separate "About" card to the right, unanchored (#76 pass).
      var bizBio = document.getElementById('vl-about-bio');
      if (bizBio) {
        var bioCard = bizBio.closest ? bizBio.closest('.vl-about-card') : null;
        var bh = ce('h3', 'vl-meet-h3');
        bh.textContent = 'About the business';
        bt.appendChild(bh);
        bt.appendChild(bizBio);
        if (bioCard) bioCard.style.display = 'none';
      }
      block.appendChild(bt);
      aboutPanel.insertBefore(block, aboutPanel.firstChild);
      opClamp(block.querySelector('.vl-meet-bio'));
    }
    // phone-only chip (CSS hides it on desktop, where Meet sits above the links)
    var nav = document.getElementById('vl-op-nav');
    if (nav && !document.getElementById('vl-op-nav-meet')) {
      var ml = ce('a'); ml.id = 'vl-op-nav-meet'; ml.href = '#vl-op-sec-meet';
      ml.textContent = name ? 'Meet ' + name.split(/\s+/)[0] : 'Meet the vendor';
      ml.addEventListener('click', function (ev) { ev.preventDefault(); onepageScrollTo('meet'); });
      var revL = document.getElementById('vl-op-nav-availability') || document.getElementById('vl-op-nav-reviews');
      if (revL && revL.parentNode === nav) nav.insertBefore(ml, revL); else nav.appendChild(ml);
    }
    placeOpCard(); // phones: Meet belongs after the offer sections
    opNavSync();
  }

  // ---- payment links (About tab) ----------------------------------------
  // Vendor-provided P2P handles → on-brand pay buttons in the About tab. Handles
  // are re-sanitized here (defense in depth) and the URL is built from a fixed
  // template — a raw handle never becomes an href. The generic link must be
  // https:// or it's dropped. Clicks log a lead_event (venmo|cashapp|paypal|other_pay).
  function _payHandle(raw) {
    if (raw == null) return '';
    var s = String(raw).trim().replace(/^[@$]/, '');
    return /^[A-Za-z0-9._-]{1,30}$/.test(s) ? s : '';
  }
  function _payHttps(raw) {
    if (!raw) return '';
    try { var u = new URL(String(raw).trim()); return u.protocol === 'https:' ? u.href : ''; }
    catch (e) { return ''; }
  }
  // Brand marks (Font Awesome 7 free, viewBox 640) as inline SVG — fill is
  // currentColor so each icon flips violet->white with its button on hover.
  // 'other' falls back to the FA dollar-sign (a generic pay link has no brand).
  var _PAY_ICONS = {
    venmo:   '<svg viewBox="0 0 640 640" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M530.5 78.8C547.9 107.5 555.8 137 555.8 174.3C555.8 293.3 453.9 447.8 371.1 556.4L182.2 556.4L106.4 104.9L271.8 89.2L311.9 410.5C349.3 349.7 395.5 254.2 395.5 189.1C395.5 153.5 389.4 129.2 379.8 109.2L530.5 78.8z"/></svg>',
    cashapp: '<svg viewBox="0 0 640 640" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M536.3 160.9C526.9 134.4 506 113.5 479.5 103.9C455.4 96 433.2 96 387.9 96L252 96C207.2 96 184.8 96 160.7 103.5C134.2 113.1 113.3 134 103.7 160.5C96 184.8 96 207.2 96 252.2L96 387.8C96 433 96 455.2 103.5 479.3C113.1 505.8 134 526.7 160.5 536.3C184.8 544 207.2 544 252.1 544L387.8 544C432.8 544 455.2 544 479.4 536.3C505.9 526.7 526.8 505.8 536.4 479.3C544.1 455 544.1 432.6 544.1 387.8L544.1 252.3C544.1 207.3 544.1 184.9 536.4 160.8zM419.1 249.4L393.3 270.5C391 272.4 387.8 272 386 269.6C372.8 253.4 352.3 244.2 329.9 244.2C304.9 244.2 289.3 255.1 289.3 270.4C288.9 283.2 301 290 338.4 298.1C385.6 308.1 407.1 327.8 407.1 360.8C407.1 402.2 373.4 432.7 320.7 436.1L315.6 460.6C315.2 462.9 313 464.7 310.5 464.7L269.9 464.7C266.5 464.7 264.1 461.5 264.8 458.3L271.2 431C245.2 423.5 224 409 211.9 391.3C210.4 389 210.8 386 213 384.3L241.2 362.3C243.5 360.4 247 361 248.7 363.4C263.6 384.3 286.7 396.7 314.4 396.7C339.4 396.7 358.2 384.5 358.2 367C358.2 353.6 348.8 347.4 317 340.8C262.8 329.1 241.2 309 241.2 275.9C241.2 237.5 273.4 208.7 322.1 204.9L327.4 179.5C327.8 177.2 330 175.4 332.5 175.4L372.4 175.4C375.6 175.4 378.2 178.4 377.5 181.6L371.3 210C392.2 216.4 409.3 227.9 420 242.2C421.7 244.3 421.3 247.5 419.1 249.2z"/></svg>',
    paypal:  '<svg viewBox="0 0 640 640" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M239.9 359.9C236.4 379.1 222.5 468.6 218.4 493.9C218.1 495.7 217.4 496.4 215.4 496.4L140.8 496.4C133.2 496.4 127.7 489.8 128.7 482.5L187.3 110.6C188.8 101 197.4 93.7 207.3 93.7C359.6 93.7 372.4 90 411.3 105.1C471.4 128.4 476.9 184.6 455.3 245.4C433.8 308 382.8 334.9 315.2 335.7C271.8 336.4 245.7 328.7 239.9 359.9zM485.6 216C483.8 214.7 483.1 214.2 482.6 217.3C480.6 228.7 477.5 239.8 473.8 250.9C433.9 364.7 323.3 354.8 269.3 354.8C263.2 354.8 259.2 358.1 258.4 364.2C235.8 504.6 231.3 533.9 231.3 533.9C230.3 541 234.8 546.8 241.9 546.8L305.4 546.8C314 546.8 321.1 540.5 322.8 531.9C323.5 526.5 321.7 538 337.2 440.6C341.8 418.6 351.5 420.9 366.5 420.9C437.5 420.9 492.9 392.1 509.4 308.6C515.9 273.8 514 237.2 485.6 216z"/></svg>',
    other:   '<svg viewBox="0 0 640 640" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M296 88C296 74.7 306.7 64 320 64C333.3 64 344 74.7 344 88L344 128L400 128C417.7 128 432 142.3 432 160C432 177.7 417.7 192 400 192L285.1 192C260.2 192 240 212.2 240 237.1C240 259.6 256.5 278.6 278.7 281.8L370.3 294.9C424.1 302.6 464 348.6 464 402.9C464 463.2 415.1 512 354.9 512L344 512L344 552C344 565.3 333.3 576 320 576C306.7 576 296 565.3 296 552L296 512L224 512C206.3 512 192 497.7 192 480C192 462.3 206.3 448 224 448L354.9 448C379.8 448 400 427.8 400 402.9C400 380.4 383.5 361.4 361.3 358.2L269.7 345.1C215.9 337.5 176 291.4 176 237.1C176 176.9 224.9 128 285.1 128L296 128L296 88z"/></svg>',
    // Official Zelle logomark (brand SVG supplied by Francesca 2026-07-20),
    // currentColor like the rest so it flips violet->white with its chip.
    zelle:   '<svg viewBox="0 0 59.1 100" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M58.7,83.4c-0.1-0.1-0.1-0.1-0.2-0.2l-0.1-0.1c-2.7-2.8-4.8-6.1-6.4-9.8c-0.2-0.6-0.8-1-1.4-1h-1.3h-5.8H20.6l36.6-46.9c0.2-0.3,0.3-0.6,0.3-1v-9.1c0-0.9-0.7-1.6-1.6-1.6H38.8h-0.7h-2V0.8c0-0.4-0.4-0.8-0.8-0.8H35h-0.3H23.9h-0.4h-0.3c-0.4,0-0.8,0.4-0.8,0.8v13.1h-2.8H19H3.1c-0.9,0-1.6,0.7-1.6,1.6V26c0,0.9,0.7,1.6,1.6,1.6h33.6L0.3,74C0.1,74.3,0,74.7,0,75v9.5c0,0.9,0.7,1.6,1.6,1.6h20.9v13.1c0,0.4,0.4,0.8,0.8,0.8h0.3H24h10.8H35h0.4c0.4,0,0.8-0.4,0.8-0.8V86.1H45h11.3h1.3c0.6,0,1.2-0.4,1.4-1C59.3,84.6,59.1,83.9,58.7,83.4"/></svg>'
  };
  function renderPayLinks(v) {
    var existing = document.getElementById('lok-pay-links');
    if (existing && existing.parentNode) existing.parentNode.removeChild(existing);

    var methods = [];
    var vm = _payHandle(v.venmo_username);
    if (vm) methods.push({ type: 'venmo', label: 'Venmo', href: 'https://venmo.com/u/' + vm, icon: _PAY_ICONS.venmo });
    var ca = _payHandle(v.cashapp_cashtag);
    if (ca) methods.push({ type: 'cashapp', label: 'Cash App', href: 'https://cash.app/$' + ca, icon: _PAY_ICONS.cashapp });
    var pp = _payHandle(v.paypalme_slug);
    if (pp) methods.push({ type: 'paypal', label: 'PayPal', href: 'https://paypal.me/' + pp, icon: _PAY_ICONS.paypal });
    // #77 Zelle — no link scheme exists, so the chip copies the vendor's Zelle
    // email/phone instead of navigating (charset re-checked here, defense in depth).
    var ze = String(v.zelle_contact || '').trim();
    if (!/^[A-Za-z0-9._@+\-() ]{3,80}$/.test(ze)) ze = '';
    if (ze) methods.push({ type: 'zelle', label: 'Zelle', copy: ze, icon: _PAY_ICONS.zelle });
    var other = _payHttps(v.other_pay_url);
    if (other) {
      var lbl = (v.other_pay_label && String(v.other_pay_label).trim())
        || String(other).replace(/^https:\/\//i, '').replace(/^www\./i, '').replace(/\/.*$/, '');
      methods.push({ type: 'other_pay', label: lbl, href: other, icon: _PAY_ICONS.other });
    }
    if (!methods.length) return;

    // ONEPAGE: payment buttons live in the sticky contact card ("readily
    // available to pay", decision 2026-07-17) instead of buried in About.
    if (ONEPAGE) {
      var slot = document.getElementById('vl-op-pay');
      if (slot) {
        var wrapOp = ce('div'); wrapOp.id = 'lok-pay-links';
        wrapOp.style.cssText = 'margin-top:12px;font-family:"Plus Jakarta Sans",sans-serif;';
        buildPayRow(wrapOp, v, methods);
        slot.innerHTML = '';
        slot.appendChild(wrapOp);
        return;
      }
    }

    // Its OWN row directly BELOW the Website detail. NB: .vl-about-website carries
    // class vl-detail-v, so closest('[class*="vl-detail"]') matched the link itself
    // and crammed this into the flex Website row — target .vl-detail-row instead.
    var anchor = document.getElementById('vl-about-website') || document.getElementById('vl-about-bio');
    if (!anchor) return;
    var row = (anchor.closest && anchor.closest('.vl-detail-row')) || anchor.parentNode;
    if (!row || !row.parentNode) return;

    var wrap = ce('div'); wrap.id = 'lok-pay-links';
    wrap.style.cssText = 'margin-top:14px;font-family:"Plus Jakarta Sans",sans-serif;';
    buildPayRow(wrap, v, methods);

    if (row.nextSibling) row.parentNode.insertBefore(wrap, row.nextSibling);
    else row.parentNode.appendChild(wrap);
  }

  // Shared builder for the pay row (label + brand icon buttons + disclaimer);
  // used by both mounts — the About section (tabbed) and the contact card (ONEPAGE).
  function buildPayRow(wrap, v, methods) {
    // ONEPAGE (mockup style): "Ways to pay" label above a row of labeled brand
    // chips. Tab mode keeps the original right-aligned icon circles.
    var line = ce('div');
    line.style.cssText = ONEPAGE
      ? 'display:block;'
      : 'display:flex;justify-content:space-between;align-items:center;gap:12px;';
    var k = ce('span', 'vl-detail-k');
    k.textContent = ONEPAGE ? 'Ways to pay' : ('Pay ' + (v.business_name || 'this vendor'));
    if (ONEPAGE) k.style.cssText = 'display:block;font-family:"Plus Jakarta Sans",sans-serif;font-size:14px;font-weight:700;color:#1A1829;margin-bottom:8px;';

    var btnRow = ce('div');
    btnRow.style.cssText = ONEPAGE
      ? 'display:flex;flex-wrap:wrap;gap:8px;'
      : 'display:flex;flex-wrap:wrap;gap:8px;justify-content:flex-end;';
    methods.forEach(function (m) {
      var a = ce('a');
      if (m.copy) {
        a.href = '#'; // tap-to-copy (Zelle) — no navigation
      } else {
        a.href = m.href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      a.setAttribute('aria-label', 'Pay via ' + m.label);
      a.innerHTML = m.icon; // set BEFORE appending the tooltip (innerHTML replaces children)
      var tip = null;
      if (ONEPAGE) {
        // Mockup style: labeled brand chip (icon + name). No hover tooltip —
        // the name is visible; a tip is created only for tap-to-copy feedback.
        a.className = 'vl-op-pay-chip';
        var lb = ce('span');
        lb.textContent = m.label;
        a.appendChild(lb);
        if (m.copy) {
          tip = ce('span');
          tip.textContent = m.label;
          tip.style.cssText = 'position:absolute;bottom:calc(100% + 8px);left:0;background:#6002EE;color:#fff;font-family:"Plus Jakarta Sans",sans-serif;font-size:11px;font-weight:600;padding:4px 8px;border-radius:6px;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .12s;box-shadow:0 4px 12px rgba(38,10,80,.22);z-index:2;';
          a.appendChild(tip);
        }
      } else {
        a.style.cssText = 'position:relative;display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;flex:0 0 auto;color:#6002EE;background:#fff;border:1px solid #6002EE;border-radius:50%;text-decoration:none;transition:background .12s,color .12s;';
        // Hover tooltip with the app name for the recognizable brands only.
        // The generic "other" link gets NO label — its custom label is long enough
        // to cover the Website line, and the icon alone is the point (a vendor just
        // points customers to their Lokali page for the payment options).
        if (m.type !== 'other_pay') {
          tip = ce('span');
          tip.textContent = m.label;
          // Right-anchored so the rightmost icon's tooltip doesn't overflow the card.
          tip.style.cssText = 'position:absolute;bottom:calc(100% + 8px);right:0;background:#6002EE;color:#fff;font-family:"Plus Jakarta Sans",sans-serif;font-size:11px;font-weight:600;padding:4px 8px;border-radius:6px;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .12s;box-shadow:0 4px 12px rgba(38,10,80,.22);z-index:2;';
          a.appendChild(tip);
        }
        a.addEventListener('mouseenter', function () { a.style.background = '#6002EE'; a.style.color = '#fff'; if (tip) tip.style.opacity = '1'; });
        a.addEventListener('mouseleave', function () { a.style.background = '#fff'; a.style.color = '#6002EE'; if (tip) tip.style.opacity = '0'; });
      }
      if (m.copy) {
        a.addEventListener('click', function (ev) {
          ev.preventDefault();
          var flash = function () {
            if (!tip) return;
            tip.textContent = 'Copied! Pay in your bank app';
            tip.style.opacity = '1';
            setTimeout(function () { if (tip) { tip.textContent = m.label; tip.style.opacity = '0'; } }, 1800);
          };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(m.copy).then(flash, flash);
          else flash();
        });
      }
      trackChannel(a, m.type);
      btnRow.appendChild(a);
    });
    line.appendChild(k);
    line.appendChild(btnRow);
    wrap.appendChild(line);

    var disc = ce('div');
    disc.textContent = "Payments go directly to the vendor. Lokali doesn't process or guarantee them.";
    disc.style.cssText = 'text-align:right;font-size:11px;color:#8E8BA6;line-height:1.4;margin-top:6px;';
    wrap.appendChild(disc);
  }

  // ---- labels (categories + locations) ----------------------------------
  function buildLabelMap(rows, idKeys, nameKeys) {
    var map = {};
    asArray(rows).forEach(function (r) {
      var id = null, nm = null;
      idKeys.forEach(function (k) { if (id == null && r[k] != null) id = r[k]; });
      nameKeys.forEach(function (k) { if (nm == null && r[k]) nm = r[k]; });
      if (id != null && nm) map[id] = nm;
    });
    return map;
  }

  // Retry wrapper for the per-vendor service/product fetches. The first request right
  // after a (back-)navigation can transiently fail; the old code called these once with
  // no retry and no .catch, so any miss left the Webflow template's placeholder cards on
  // screen. This retries resolved-errors AND network rejections a few times with backoff,
  // then resolves to {error} so renderServices/renderProducts fall through cleanly.
  function fetchListWithRetry(fn, attempt) {
    attempt = attempt || 0;
    var MAX = 3;
    function later(next) {
      return new Promise(function (r) { setTimeout(function () { r(fetchListWithRetry(fn, next)); }, 300 * next); });
    }
    return fn().then(function (out) {
      if (out && out.error && attempt < MAX) return later(attempt + 1);
      return out;
    }, function (err) {
      if (attempt < MAX) return later(attempt + 1);
      return { error: err || true };
    });
  }

  // ---- 3/4. fetch + render ---------------------------------------------
  function hydrate() {
    if (!window.LokaliAPI) { console.warn('[lokali-vendor-listing] LokaliAPI not loaded'); return; }
    var id = resolveVendorId();
    if (!id) { console.warn('[lokali-vendor-listing] no vendor id in URL'); return; }
    var API = window.LokaliAPI;

    // Strip the Webflow template's placeholder service/product cards up front, so a slow or
    // failed fetch can never leave dummy data ("Custom birthday cakes", "Brownie gift box",
    // etc.) on screen. renderServices/renderProducts repopulate with real cards or the
    // empty state once the fetch resolves.
    ['vl-services-grid', 'vl-products-grid'].forEach(function (gid) {
      var g = document.getElementById(gid);
      if (g) g.innerHTML = '';
    });

    // Numeric → resolve by id (legacy ?id=). Non-numeric → treat as a slug and
    // resolve via GET vendor/slug/{slug} (falls back to id-lookup if the client
    // build doesn't yet have getBySlug).
    var isNumericId = /^[0-9]+$/.test(String(id));
    // Vendor identity is the critical fetch — retry it (the first request after a
    // navigation can transiently fail). Categories/locations are label data only:
    // wrap them so a reject can never abort the whole Promise.all and strand the hero on its
    // Webflow template placeholder ("Maria's Sweet Studio").
    var vendorFetch = fetchListWithRetry(function () {
      return (!isNumericId && API.vendors.getBySlug) ? API.vendors.getBySlug(id) : API.vendors.getById(id);
    });
    var catsFetch = (API.data.categories ? API.data.categories() : Promise.resolve({ data: [] }))
      .catch(function () { return { data: [] }; });
    var locsFetch = (API.data.locations ? API.data.locations() : Promise.resolve({ data: [] }))
      .catch(function () { return { data: [] }; });

    Promise.all([
      vendorFetch,
      catsFetch,
      locsFetch
    ]).then(function (res) {
      var v = unwrap(res[0]);
      if (v && v.vendor) v = v.vendor; // GET vendor/id/{id} returns { vendor: {...} }
      if (!v || (res[0] && res[0].error)) {
        console.warn('[lokali-vendor-listing] vendor fetch failed', res[0] && res[0].error);
        // A persistent TRANSIENT failure (rate-limit burst, network blip) must
        // not claim the vendor "doesn't exist" — that copy is confidently
        // wrong about a real storefront. Offer a retry instead.
        var errTxt = String((res[0] && res[0].error) || '').toLowerCase();
        if (/rate|429|too many|timeout|network|fetch|load failed/.test(errTxt)) renderLoadErrorState(); // unwrap() hands back the envelope on error, so v is never null here
        else renderNotFoundState(); // never leave the template's demo vendor as the hero
        return;
      }
      // #90 publish gate — storefront exists but hasn't met the minimum bar
      // (category + service area + >=1 live listing). Render the friendly
      // "not public yet" state instead of the template page; the owner gets a
      // finish-setup checklist + dashboard link.
      if (v.is_publish_ready === false) { renderNotPublicState(v); return; }
      var labels = {
        categories: buildLabelMap(unwrap(res[1]), ['id', 'categories_id'], ['name', 'category_name', 'title']),
        locations: buildLabelMap(unwrap(res[2]), ['id', 'locations_id'], ['name', 'location_name', 'title'])
      };
      populateVendor(v, labels);
      // #97: on clean /{slug} URLs the Cloudflare Worker already injected a
      // RICHER server-side title ("{Business} — {Category} in {Place} | Lokali")
      // plus description/canonical/OG/JSON-LD, and that is what crawlers and
      // social cards read. Overwriting it here would throw the category+location
      // keywords away for Googlebot (which renders JS). So only set the title on
      // surfaces the Worker didn't decorate — e.g. the raw /vendor?id= template —
      // identified by Webflow's stock title still being in place.
      if (/^\s*Vendor Listing/i.test(document.title)) {
        document.title = (v.business_name || 'Vendor') + ' | Lokali';
      }

      var vid = v.id != null ? v.id : id;
      currentVendorId = vid;
      try { _vlPhoto = photoUrl(v.profile_photo) || ''; } catch (e) {}
      refreshSaveState(); // light up the #vl-save button if this vendor is already saved
      // Slug for building clean item/about URLs. Prefer the vendor's real slug;
      // fall back to a non-numeric id used as the slug (legacy). Numeric id → no slug.
      currentVendorSlug = v.slug || (/^[0-9]+$/.test(String(id)) ? null : String(id).toLowerCase());
      // /{slug}/about deep-link: open the About tab (it's always visible).
      if (openAboutOnLoad) activateTab('about');
      // Announce the loaded vendor for companion scripts (lokali-inquiry.js
      // mounts the "Send an inquiry" button off this). Window var covers the
      // load-order race; the event covers scripts already listening.
      window.LOKALI_LOADED_VENDOR = { id: vid, name: v.business_name || '', away_until: v.away_until || null, away_note: v.away_note || '', away_accepts_inquiries: v.away_accepts_inquiries !== false };
      try { document.dispatchEvent(new CustomEvent('lokali:vendor-loaded', { detail: window.LOKALI_LOADED_VENDOR })); } catch (e) {}
      // Marketing tools: rotating promo CTA + Showcase of the week (self-hides
      // server-side for non-entitled vendors; fire-and-forget).
      loadMarketing(vid);
      loadPairing(vid); // #166 neighbor referral card (after Reviews; self-hides on empty RPC)
      loadTrust(vid, v); // trust strip under the hero (2026-09-17; self-hides when nothing is earned)
      // Log a listing view, deduped per browser session so one visit = one row
      // (the analytics page needs impressions for the views→contacts→inquiries
      // funnel). Fire-and-forget; never blocks render.
      // A vendor previewing their OWN listing must NOT inflate their view count
      // — the metric should mean "other people looked at you". So for a
      // signed-in visitor we first resolve who they are (vendors.me is memoized,
      // one cheap call) and skip the emit when it's the owner. Anonymous
      // visitors — the common case — emit immediately, unchanged.
      try {
        var vkey = 'lok_viewed_' + vid;
        var canView = vid != null && window.LokaliAPI && window.LokaliAPI.leads &&
            typeof window.LokaliAPI.leads.trackView === 'function' &&
            !sessionStorage.getItem(vkey);
        if (canView) {
          var emitView = function () {
            sessionStorage.setItem(vkey, '1');
            window.LokaliAPI.leads.trackView(vid, 'listing');
          };
          var tok = window.LokaliAPI.getToken && window.LokaliAPI.getToken();
          if (!tok) {
            emitView();
          } else {
            // Signed in: skip only if this is the viewer's own vendor listing.
            window.LokaliAPI.vendors.me().then(function (res) {
              var mineId = res && res.data && res.data.vendor && res.data.vendor.id;
              if (mineId != null && Number(mineId) === Number(vid)) return; // owner preview — don't count
              emitView();
            }, function () { emitView(); }); // not a vendor / lookup failed — count it
          }
        }
      } catch (e) {}
      // Gamification: Neighborhood Explorer accrual — a signed-in view of this
      // listing marks its categories "explored" (record_category_engagement
      // no-ops server-side for anonymous callers and the owner's own listing).
      // Status-only; independent of the view-count emit above.
      try {
        var gkey = 'lok_gami_' + vid;
        if (vid != null && !sessionStorage.getItem(gkey) &&
            window.LokaliAPI.getToken && window.LokaliAPI.getToken() &&
            window.LokaliAPI.gamification && window.LokaliAPI.gamification.recordEngagement) {
          sessionStorage.setItem(gkey, '1');
          window.LokaliAPI.gamification.recordEngagement(vid);
        }
      } catch (e) {}
      // #80 — storefront-mode banner. When a vendor lands on their OWN public
      // listing (View-my-storefront / View-my-listing buttons), the header
      // identity switcher shows "shopping", which read as being lost in the
      // wrong account. Decision 2026-07-19: say it plainly on the page — a
      // slim bar naming this as their storefront + a one-click way back.
      // vendors.me() is memoized (one cheap call); anonymous visitors skip.
      try {
        var tok80 = window.LokaliAPI.getToken && window.LokaliAPI.getToken();
        if (tok80 && window.LokaliAPI.vendors && window.LokaliAPI.vendors.me) {
          window.LokaliAPI.vendors.me().then(function (res80) {
            var mine80 = res80 && res80.data;
            if (mine80 && mine80.vendor) mine80 = mine80.vendor;
            if (!mine80 || mine80.id == null || Number(mine80.id) !== Number(vid)) return;
            injectOwnerStorefrontBar();
            markPairingOwner(vid); // #166: same ownership proof gates the pairing i-icon
          }, function () {});
        }
      } catch (e) {}
      loadPortfolio(vid, v);
      probeBookingLink(vid); // Book now pills on service cards
      fetchListWithRetry(function () { return API.services.listByVendor(vid); })
        .then(function (sres) { renderServices(asArray(unwrap(sres)), !(sres && sres.error)); });
      // GALLERY: only a Featured storefront (plan_rank 2) can have artists, so
      // nobody else pays for the extra read. Any failure (including the table
      // not existing yet) means "no artists" and the page renders as before.
      var galSB = window.LokaliSupabaseAPI;
      // GALLERY PAGE SETUP: read is_hidden and the listing links straight from
      // the shared client; before the patch those reads error and this falls
      // back to the older artists call, exactly as before.
      var galRaw = function () {
        var ready = window.LokaliSupabaseReady;
        if (!ready || !ready.then) return Promise.reject(new Error('no client'));
        return ready.then(function (c) {
          return Promise.all([
            c.from('vendor_artists').select('id,vendors_id,name,origin,bio,photo_url,sort_order,is_hidden')
              .eq('vendors_id', vid).is('deleted_at', null).order('sort_order').order('id').limit(60),
            c.from('product_collections').select('product_id,collection_id').eq('vendors_id', vid).limit(5000)
          ]);
        }).then(function (r) {
          if (!r[0] || r[0].error || !r[1] || r[1].error) throw new Error('pre-patch');
          var m = {};
          (r[1].data || []).forEach(function (l) { (m[l.product_id] = m[l.product_id] || []).push(l.collection_id); });
          _galLinksOf = m;
          return { data: r[0].data || [] };
        });
      };
      var artistsP = (Number(v.plan_rank) === 2 && galSB && galSB.artists)
        ? galRaw().catch(function () { _galLinksOf = null; return galSB.artists.forVendor(vid); }).then(function (ares) {
            var arts = (ares && ares.error) ? [] : asArray(unwrap(ares));
            // The word is only needed when there are groups to show.
            if (!arts.length) return arts;
            return galFetchLabel(vid).then(function (word) { _galLabel = word; return arts; });
          }, function () { return []; })
        : Promise.resolve([]);
      fetchListWithRetry(function () { return API.products.listByVendor(vid); })
        .then(function (pres) {
          return artistsP.then(function (arts) {
            setGalleryArtists(arts);
            renderProducts(asArray(unwrap(pres)), !(pres && pres.error));
          });
        });
      TRUST_FACTS = trustFactsFor(v);
      renderReviews(vid, v.business_name || '');
      renderUpdates(vid, v.business_name || '');
      _vlOwnerFirst = String(v.owner_name || '').trim().split(/\s+/)[0] || '';
      vlFollowHint(/vl-save-on/.test((document.getElementById('vl-save') || {}).className || ''));
      vlQrNudge(vid, v);
    });
  }

  // ---- reviews (public testimonials) ------------------------------------
  // Every public review passed the contact gate at create time, so each one is,
  // by definition, a "verified contact" recommendation. No star averages at
  // launch — a recommend boolean + the testimonial text. Empty state never shows
  // a zero ("Be the first to recommend"). The reviews tab is always shown.
  function injectReviewStyles() {
    if (document.getElementById('vl-rev-styles')) return;
    var s = document.createElement('style'); s.id = 'vl-rev-styles';
    var FONT = '"Plus Jakarta Sans",sans-serif';
    s.textContent = [
      '.vl-rev-summary{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;font:600 15px/1.4 ' + FONT + ';color:#1A1829;margin:0 0 16px;}',
      '.vl-rev-summary strong{color:#6002EE;}',
      '.vl-rev{background:#fff;border:.5px solid #EEEDF6;border-radius:12px;padding:16px 18px;margin-bottom:12px;}',
      '.vl-rev:last-child{margin-bottom:0;}',
      '.vl-rev-head{display:flex;align-items:center;gap:10px;margin-bottom:9px;}',
      '.vl-rev-av{width:38px;height:38px;border-radius:50%;background:#F3EBFF;color:#6002EE;font:600 13px/1 ' + FONT + ';display:flex;align-items:center;justify-content:center;flex-shrink:0;text-transform:uppercase;}',
      '.vl-rev-name{font:600 14px/1.2 ' + FONT + ';color:#1A1829;}',
      '.vl-rev-verified{display:inline-flex;align-items:center;gap:4px;font:600 10.5px/1 ' + FONT + ';color:#2BB673;margin-top:3px;}',
      '.vl-rev-verified.vl-rev-contacted{color:#8E8BA6;font-weight:500;}',
      '.vl-rev-verified.vl-rev-buyer{color:#1F8A55;font-weight:600;}',
      '.vl-rev-report{display:inline-block;margin-top:10px;font:500 11px/1 ' + FONT + ';color:#8E8BA6;background:none;border:none;padding:0;cursor:pointer;text-decoration:underline;}',
      '.vl-rev-report:hover{color:#C0392B;}',
      '.vl-rev-report-box{margin-top:10px;padding:10px 12px;background:#FBF7FF;border:.5px solid #E4DCF7;border-radius:8px;}',
      '.vl-rev-report-box textarea{width:100%;min-height:64px;font:400 12.5px/1.5 ' + FONT + ';color:#1A1829;border:.5px solid #C8C6D8;border-radius:6px;padding:8px;box-sizing:border-box;resize:vertical;background:#fff;}',
      '.vl-rev-report-actions{display:flex;gap:10px;margin-top:8px;align-items:center;}',
      '.vl-rev-report-send{font:600 12px/1 ' + FONT + ';color:#fff;background:#6002EE;border:none;border-radius:100px;padding:8px 16px;cursor:pointer;}',
      '.vl-rev-report-cancel{font:500 12px/1 ' + FONT + ';color:#8E8BA6;background:none;border:none;padding:0;cursor:pointer;}',
      '.vl-rev-report-done{margin-top:10px;font:600 11.5px/1.4 ' + FONT + ';color:#6002EE;}',
      '.vl-rev-reply-btn{display:inline-block;margin-top:10px;margin-right:14px;font:600 11.5px/1 ' + FONT + ';color:#6002EE;background:#F3EBFF;border:none;border-radius:100px;padding:6px 14px;cursor:pointer;}',
      '.vl-rev-reply-btn:hover{background:#E9DCFF;}',
      '.vl-rev-reply-upsell{display:inline-block;margin-top:10px;margin-right:14px;font:600 11.5px/1.3 ' + FONT + ';color:#6002EE;text-decoration:none;}',
      '.vl-rev-reply-upsell:hover{text-decoration:underline;}',
      '.vl-vreport{margin-top:28px;padding-top:14px;border-top:.5px solid #EEEDF6;}',
      '.vl-vreport-link{font:500 11.5px/1 ' + FONT + ';color:#8E8BA6;background:none;border:none;padding:0;cursor:pointer;text-decoration:underline;}',
      '.vl-vreport-link:hover{color:#EE0290;}',
      '.vl-vreport-box{margin-top:10px;padding:12px;background:#FBF7FF;border:.5px solid #E4DCF7;border-radius:10px;max-width:480px;}',
      '.vl-vreport-box select{display:block;width:100%;font:500 12.5px/1.4 ' + FONT + ';color:#1A1829;border:.5px solid #C8C6D8;border-radius:6px;padding:8px;background:#fff;margin-bottom:8px;}',
      '.vl-vreport-area input{display:block;width:100%;font:400 12.5px/1.4 ' + FONT + ';color:#1A1829;border:.5px solid #C8C6D8;border-radius:6px;padding:8px;background:#fff;margin-bottom:8px;box-sizing:border-box;}',
      '.vl-vreport-area textarea{margin-bottom:8px;}',
      '.vl-vreport-box textarea{width:100%;min-height:64px;font:400 12.5px/1.5 ' + FONT + ';color:#1A1829;border:.5px solid #C8C6D8;border-radius:6px;padding:8px;box-sizing:border-box;resize:vertical;background:#fff;}',
      '.vl-vreport-note{font:400 11px/1.5 ' + FONT + ';color:#8E8BA6;margin-top:6px;}',
      '.vl-rev-pill{display:inline-flex;align-items:center;gap:5px;font:600 11px/1 ' + FONT + ';color:#2BB673;background:#E4F7EE;border-radius:100px;padding:4px 10px;margin-bottom:8px;}',
      '.vl-rev-pill.no{color:#C0392B;background:#FDECEC;}',
      // Conduct tags (2026-10-30): what the neighbor says the vendor DID, parsed
      // from the comment's first line (see CONDUCT_TAGS). Shoppers trust conduct
      // over stars, so they sit between the verdict pill and the free text.
      '.vl-rev-tags{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px;}',
      '.vl-rev-tag{display:inline-flex;align-items:center;font:600 11px/1 ' + FONT + ';color:#4B2EA8;background:#F1ECFD;border-radius:100px;padding:5px 10px;}',
      '.vl-rev-say{font:500 12.5px/1.5 ' + FONT + ';color:#4A4761;margin:-8px 0 16px;}',
      '.vl-rev-say strong{color:#1A1829;font-weight:600;}',
      '.vl-rev-body{font:400 13px/1.6 ' + FONT + ';color:#4A4761;}',
      '.vl-rev-reply{margin-top:10px;padding:10px 12px;background:#F7F6FC;border-radius:8px;border-left:2px solid #6002EE;}',
      '.vl-rev-reply-label{font:600 11px/1 ' + FONT + ';color:#6002EE;margin-bottom:4px;}',
      '.vl-rev-reply-body{font:400 12.5px/1.55 ' + FONT + ';color:#4A4761;}',
      '.vl-rev-when{font:500 11px/1 ' + FONT + ';color:#8E8BA6;margin-top:9px;}',
      '.vl-rev-empty{text-align:center;padding:2.5rem 1.5rem;border:.5px dashed #C8C6D8;border-radius:14px;background:#fff;}',
      '.vl-rev-empty-title{font:600 15px/1.3 ' + FONT + ';color:#1A1829;margin-bottom:5px;}',
      '.vl-rev-empty-sub{font:400 13px/1.5 ' + FONT + ';color:#8E8BA6;}',
      '.vl-rev-cta{display:inline-block;margin-top:14px;font:600 13px/1 ' + FONT + ';color:#6002EE;text-decoration:none;}',
      // Review-link invite card + inline composer (review link, 2026-09-19).
      '.vl-inv{background:#F3EBFF;border:1px solid #E4DCF7;border-radius:14px;padding:18px;margin-bottom:16px;font-family:' + FONT + ';}',
      '.vl-inv-title{font:700 16px/1.35 ' + FONT + ';color:#1A1829;margin:0 0 4px;}',
      '.vl-inv-sub{font:500 13.5px/1.5 ' + FONT + ';color:#4A4761;margin:0 0 14px;}',
      '.vl-inv-btn{font:700 14px/1 ' + FONT + ';background:#6002EE;color:#fff;border:0;border-radius:999px;padding:12px 20px;min-height:44px;cursor:pointer;}',
      '.vl-inv-btn[disabled]{opacity:.6;cursor:default;}',
      '.vl-inv-btn:focus-visible,.vl-inv-rec button:focus-visible,.vl-inv-ta:focus-visible{outline:3px solid #C9B3FA;outline-offset:2px;}',
      '.vl-inv-rec{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 10px;}',
      '.vl-inv-rec button{flex:1 1 140px;font:700 13.5px/1 ' + FONT + ';background:#fff;color:#4A4761;border:1px solid #DEDAEE;border-radius:999px;padding:12px 14px;min-height:44px;cursor:pointer;}',
      '.vl-inv-rec button.sel-yes{background:#EAFAF2;border-color:#BFE6D1;color:#1D6A45;}',
      '.vl-inv-rec button.sel-no{background:#FDF1E7;border-color:#F6D9BE;color:#8A4B14;}',
      '.vl-inv-ta{display:block;width:100%;box-sizing:border-box;min-height:96px;font:500 14px/1.5 ' + FONT + ';color:#1A1829;background:#fff;border:1px solid #DEDAEE;border-radius:12px;padding:12px;margin:0 0 10px;resize:vertical;}',
      '.vl-inv-chips{margin:0 0 10px;}',
      '.vl-inv-chips-l{font:600 12px/1.4 ' + FONT + ';color:#4A4761;margin:0 0 6px;}',
      '.vl-inv-chips-r{display:flex;flex-wrap:wrap;gap:6px;}',
      '.vl-inv-chips button{font:600 12.5px/1 ' + FONT + ';background:#fff;color:#4A4761;border:1px solid #DEDAEE;border-radius:999px;padding:9px 12px;min-height:36px;cursor:pointer;}',
      '.vl-inv-chips button[aria-pressed="true"]{background:#F1ECFD;border-color:#C9B3FA;color:#4B2EA8;}',
      '.vl-inv-chips button:focus-visible{outline:3px solid #C9B3FA;outline-offset:2px;}',
      '.vl-inv-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;}',
      '.vl-inv-note{font:500 12.5px/1.4 ' + FONT + ';color:#6B6880;}',
      '.vl-inv-msg{font:600 13px/1.45 ' + FONT + ';color:#B0006A;margin:10px 0 0;}',
      '.vl-inv-done{font:600 14px/1.5 ' + FONT + ';color:#1D6A45;margin:0;}',
      // Easier review steps 2 and 3 (2026-12-20).
      '.vl-inv-form{display:block;margin:0;}',
      '.vl-inv-names{display:grid;grid-template-columns:minmax(0,1fr) 110px;gap:10px;}',
      '.vl-inv-field{display:block;margin:0 0 10px;}',
      '.vl-inv-field span{display:block;font:600 13px/1.4 ' + FONT + ';color:#4A4761;margin:0 0 5px;}',
      '.vl-inv-field input,.vl-inv-code{display:block;width:100%;box-sizing:border-box;min-height:46px;font:500 16px/1.3 ' + FONT + ';color:#1A1829;background:#fff;border:1px solid #DEDAEE;border-radius:12px;padding:10px 12px;}',
      '.vl-inv-field input:focus,.vl-inv-code:focus{outline:3px solid #C9B3FA;outline-offset:1px;border-color:#6002EE;}',
      '.vl-inv-code{font-size:22px;letter-spacing:.3em;text-align:center;margin:0 0 12px;}',
      '.vl-inv-full{display:flex;width:100%;align-items:center;justify-content:center;}',
      '.vl-inv-cap{margin:2px 0 10px;}',
      '.vl-inv-or{display:flex;align-items:center;gap:10px;margin:14px 0;font:600 12px/1 ' + FONT + ';color:#8E8BA6;}',
      '.vl-inv-or::before,.vl-inv-or::after{content:"";flex:1;height:1px;background:#E4DCF7;}',
      '.vl-inv-google{display:flex;width:100%;align-items:center;justify-content:center;gap:10px;min-height:46px;font:700 14px/1 ' + FONT + ';color:#1A1829;background:#fff;border:1px solid #DEDAEE;border-radius:999px;cursor:pointer;}',
      '.vl-inv-google:focus-visible,.vl-inv-link:focus-visible{outline:3px solid #C9B3FA;outline-offset:2px;}',
      '.vl-inv-fine{font:500 12.5px/1.5 ' + FONT + ';color:#6B6880;margin:12px 0 0;}',
      '.vl-inv-fine a{color:#6002EE;font-weight:700;}',
      '.vl-inv-links{display:flex;flex-wrap:wrap;gap:4px 16px;margin-top:6px;}',
      '.vl-inv-link{background:none;border:0;padding:0;min-height:44px;font:700 13.5px/1 ' + FONT + ';color:#6002EE;text-decoration:underline;text-underline-offset:3px;cursor:pointer;}',
      '.vl-inv-link[disabled]{color:#B5B0C8;cursor:default;}',
      // gamification: reviewer badge pills (status-only credibility signal),
      // the permanent gold EARLY REVIEW marker, and the NEW TO LOKALI pill
      // that reframes a sparse review section as an early-days story.
      '.vl-rev-name-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}',
      '.vl-rev-badge{font:700 9.5px/1 ' + FONT + ';padding:2px 8px;border-radius:100px;background:#F3EBFF;color:#45415A;white-space:nowrap;}',
      // Per-badge colors — /vendor-resources/badges-guide is the visual source
      // of truth: Scout green, Regular rose, First Review peach, Explorer violet.
      '.vl-rev-badge.vl-b-green{background:#E7F3EC;color:#3E7C5E;}',
      '.vl-rev-badge.vl-b-rose{background:#FBE9F2;color:#A63D74;}',
      '.vl-rev-badge.vl-b-peach{background:#FFF0E6;color:#B4530A;}',
      '.vl-rev-early{display:inline-flex;align-items:center;gap:4px;font:700 9.5px/1 ' + FONT + ';padding:2px 8px;border-radius:100px;background:#FFF0E6;color:#FF6B00;white-space:nowrap;}',
      '.vl-new-pill{display:inline-block;font:700 9.5px/1 ' + FONT + ';padding:3px 8px;border-radius:100px;background:#F3EBFF;color:#45415A;margin:0;white-space:nowrap;}',
      // Trust line (2026-12-16): tiles / one pill in the empty box, strip above the summary
      '.vl-trust-tiles{display:grid;grid-template-columns:1fr;gap:10px;margin:0 0 20px;text-align:left;}',
      '.vl-trust-tile{background:#fff;border-radius:14px;padding:14px;display:flex;align-items:center;gap:12px;box-shadow:0 6px 18px rgba(96,2,238,.06);}',
      '.vl-trust-tile b{display:block;font:700 14.5px/1.25 ' + FONT + ';color:#1A1829;}',
      '.vl-trust-tile span{display:block;font:400 12.5px/1.35 ' + FONT + ';color:#6E6A85;margin-top:2px;}',
      '.vl-trust-ico{width:38px;height:38px;border-radius:50%;background:#E5D4FD;color:#6002EE;display:inline-flex;align-items:center;justify-content:center;flex:none;}',
      '.vl-trust-ico svg{width:19px;height:19px;display:block;}',
      '.vl-trust-one{display:inline-flex;align-items:center;gap:8px;background:#fff;border-radius:100px;padding:8px 16px 8px 10px;font:600 14px/1 ' + FONT + ';color:#1A1829;margin:0 0 18px;box-shadow:0 6px 18px rgba(96,2,238,.06);white-space:nowrap;max-width:100%;}',
      '.vl-trust-one .vl-trust-ico{width:24px;height:24px;}',
      '.vl-trust-one .vl-trust-ico svg{width:13px;height:13px;}',
      '.vl-trust-rule{height:1px;background:#E5D4FD;margin:0 0 20px;}',
      '.vl-trust-strip{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;font:600 12.5px/1 ' + FONT + ';color:#45415A;margin:0 0 16px;padding:10px 14px;background:#F1EEFB;border-radius:16px;width:fit-content;max-width:100%;box-sizing:border-box;}',
      // Phones: full column width so its right edge meets the review cards (F 2026-12-21).
      '@media (max-width:767px){.vl-trust-strip{width:100%;}}',
      // Hours/booking box last in its section: its typed-in 14px bottom margin made that
      // section gap 58 instead of 44 (measured on Pancha Ventures, 2026-12-21).
      '.vl-op-sec > .lok-av:last-child{margin-bottom:0;}.vl-op-sec > .lok-av:last-child > .av-card:last-child{margin-bottom:0 !important;}',
      '.vl-trust-strip-i{display:inline-flex;align-items:center;gap:6px;white-space:nowrap;}',
      '.vl-trust-strip .vl-trust-ico{width:20px;height:20px;background:#fff;}',
      '.vl-trust-strip .vl-trust-ico svg{width:11px;height:11px;}',
      '@media (min-width:700px){.vl-trust-tiles{grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;margin-bottom:24px;}.vl-trust-tile{flex-direction:column;text-align:center;padding:18px 14px 16px;gap:8px;}.vl-trust-ico{width:44px;height:44px;}}'
    ].join('');
    document.head.appendChild(s);
  }

  function reviewWhen(v) {
    var t = (typeof v === 'number') ? v : Date.parse(v); if (!t || isNaN(t)) return '';
    var M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var d = new Date(t); return M[d.getMonth()] + ' ' + d.getFullYear();
  }

  // review_author_badges rows keyed by review id — filled by renderReviews
  // before the cards render; empty when the RPC is unavailable (stale cache).
  var REV_BADGES = {};

  // Trust line (F 2026-12-16 "A tiles + 2 quiet line", drawing in
  // docs/design/trust-line-2026-12). The facts Lokali can vouch for, shown in
  // the reviews box: as tiles while the storefront has no review (one pill when
  // only "On Lokali since" is true), as a quiet strip above the summary once
  // reviews exist. Only true facts; fixed strings, no vendor text.
  var TRUST_FACTS = null;
  var TRUST_ICO = {
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/></svg>',
    crown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l2-10 5 5 2-7 2 7 5-5 2 10H3z"/><path d="M4 20h16"/></svg>',
    cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>'
  };
  function trustFactsFor(v) {
    var out = [];
    if (!v) return out;
    if (v.is_verified || v.identity_status === 'verified') {
      out.push({ ico: 'shield', t: 'ID checked', s: 'The owner\u2019s ID was checked by Lokali' });
    }
    if (v.is_founding_member) {
      out.push({ ico: 'crown', t: 'Founding vendor', s: 'One of Lokali\u2019s first 50' });
    }
    // created_at arrives as a number (milliseconds) from the storefront RPC and
    // as text elsewhere; Date.parse(number) is NaN, so take numbers as they are.
    var t = (typeof v.created_at === 'number') ? v.created_at : (v.created_at ? Date.parse(v.created_at) : 0);
    if (t && !isNaN(t)) {
      var days = Math.floor((Date.now() - t) / 86400000);
      var months = Math.floor(days / 30);
      var sub = days < 31 ? 'New this month'
        : months < 12 ? (months + (months === 1 ? ' month in' : ' months in'))
        : (Math.floor(months / 12) + (months < 24 ? ' year in' : ' years in'));
      out.push({ ico: 'cal', t: 'On Lokali since ' + reviewWhen(t), s: sub });
    }
    return out;
  }
  function trustIcon(name) {
    var i = ce('span', 'vl-trust-ico'); i.innerHTML = TRUST_ICO[name] || ''; return i;
  }
  // Tiles (2 or 3 facts) or one pill (1 fact) for the empty reviews box.
  function trustTiles(facts) {
    if (!facts || !facts.length) return null;
    if (facts.length === 1) {
      var one = ce('div', 'vl-trust-one');
      one.appendChild(trustIcon(facts[0].ico));
      one.appendChild(document.createTextNode(facts[0].t));
      return one;
    }
    var grid = ce('div', 'vl-trust-tiles');
    facts.forEach(function (f) {
      var tile = ce('div', 'vl-trust-tile');
      tile.appendChild(trustIcon(f.ico));
      var tx = ce('div');
      var b = ce('b'); b.textContent = f.t; tx.appendChild(b);
      var sp = ce('span'); sp.textContent = f.s; tx.appendChild(sp);
      tile.appendChild(tx);
      grid.appendChild(tile);
    });
    return grid;
  }
  // The quiet strip above "N neighbors recommend" once reviews exist.
  function trustStrip(facts) {
    if (!facts || !facts.length) return null;
    var strip = ce('div', 'vl-trust-strip');
    facts.forEach(function (f) {
      var it = ce('span', 'vl-trust-strip-i');
      it.appendChild(trustIcon(f.ico));
      it.appendChild(document.createTextNode(f.t));
      strip.appendChild(it);
    });
    return strip;
  }
  // Font Awesome Free 7.3.1 compass (fontawesome.com/license/free) — matches
  // the Scout badge glyph on /account.
  var EARLY_ICO = '<svg width="9" height="9" viewBox="0 0 640 640" fill="currentColor" aria-hidden="true"><path d="M528 320C528 205.1 434.9 112 320 112C205.1 112 112 205.1 112 320C112 434.9 205.1 528 320 528C434.9 528 528 434.9 528 320zM64 320C64 178.6 178.6 64 320 64C461.4 64 576 178.6 576 320C576 461.4 461.4 576 320 576C178.6 576 64 461.4 64 320zM370.7 389.1L226.4 444.6C207 452.1 187.9 433 195.4 413.6L250.9 269.3C254.2 260.8 260.8 254.2 269.3 250.9L413.6 195.4C433 187.9 452.1 207 444.6 226.4L389.1 370.7C385.8 379.2 379.2 385.8 370.7 389.1zM352 320C352 302.3 337.7 288 320 288C302.3 288 288 302.3 288 320C288 337.7 302.3 352 320 352C337.7 352 352 337.7 352 320z"/></svg>';

  // Shopping bag with a tick: the "Verified buyer" line (2026-12-04; renamed from "Bought through Lokali" by F 2026-12-05).
  var BAG_ICO = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 7h12l-1 13H7L6 7z"/><path d="M9 7a3 3 0 0 1 6 0"/><polyline points="9.5 13.5 11.5 15.5 15 12"/></svg>';

  function reviewCard(r) {
    var card = ce('div', 'vl-rev');
    if (r.id != null) card.setAttribute('data-rev-id', String(r.id));
    var head = ce('div', 'vl-rev-head');
    var av = ce('div', 'vl-rev-av'); av.textContent = initials(r.author_name || 'A neighbor');
    head.appendChild(av);
    var who = ce('div', 'vl-rev-who');
    var nameRow = ce('div', 'vl-rev-name-row');
    var nm = ce('div', 'vl-rev-name'); nm.textContent = r.author_name || 'A neighbor';
    nameRow.appendChild(nm);
    // Reviewer pill (status-only, from review_author_badges). Badge tidy-up
    // (F 2026-12-04 "Yes, as shown", team review docs/design/badges-review-2026-12):
    // ONE pill at most, all in one soft lavender: Scout on its early review,
    // else Neighborhood Regular. First Review and Explorer live on the
    // shopper's own Badges tab; the orange EARLY REVIEW pill is gone (Scout
    // already says it, and orange is not a screen color).
    var gb = (r.id != null && REV_BADGES[r.id]) || { badges: [], early: false };
    var bl = gb.badges || [];
    var tier = (gb.early && bl.indexOf('scout') >= 0) ? 'Neighborhood Scout'
             : (bl.indexOf('regular') >= 0) ? 'Neighborhood Regular' : null;
    if (tier) {
      var tp = ce('div', 'vl-rev-badge'); tp.textContent = tier; nameRow.appendChild(tp);
    }
    who.appendChild(nameRow);
    // ONE "how they know this vendor" line, strongest first (F 2026-12-04):
    // founder (FTC 16 CFR 465 label on F's own reviews) > Verified buyer (was "Bought through Lokali", F 2026-12-05)
    // (paid, unrefunded order: patch_bought_through_lokali.sql) > Messaged
    // through Lokali (inquiry) > Invited by the vendor (review link) > Reached
    // out through Lokali (call/text/email tap). Only "Bought" is green.
    var ver = ce('div', 'vl-rev-verified vl-rev-contacted');
    if (r.is_founder === true) {
      ver.textContent = 'Written by Lokali\u2019s founder';
    } else if (r.is_buyer === true) {
      ver.className = 'vl-rev-verified vl-rev-buyer';
      ver.innerHTML = BAG_ICO;
      ver.appendChild(document.createTextNode(' Verified buyer'));
    } else if (r.is_verified_contact === true) {
      ver.textContent = 'Messaged through Lokali';
    } else if (r.is_invited === true) {
      ver.textContent = 'Invited by the vendor';
    } else {
      ver.textContent = 'Reached out through Lokali';
    }
    who.appendChild(ver);
    head.appendChild(who);
    card.appendChild(head);
    var rec = !!r.is_recommended;
    var pill = ce('div', 'vl-rev-pill' + (rec ? '' : ' no'));
    pill.innerHTML = rec ? LK_FA.up : LK_FA.down;
    pill.appendChild(document.createTextNode(rec ? ' Recommends' : ' Doesn’t recommend'));
    card.appendChild(pill);
    var pc = parseConduct(r.comment);
    if (pc.tags.length) {
      var tags = ce('div', 'vl-rev-tags');
      pc.tags.forEach(function (t) { var s = ce('span', 'vl-rev-tag'); s.textContent = t; tags.appendChild(s); });
      card.appendChild(tags);
    }
    if (pc.text) { var b = ce('div', 'vl-rev-body'); b.textContent = pc.text; card.appendChild(b); }
    if (r.vendor_reply) {
      var rep = ce('div', 'vl-rev-reply');
      var rl = ce('div', 'vl-rev-reply-label'); rl.textContent = 'Response from the owner';
      var rb = ce('div', 'vl-rev-reply-body'); rb.textContent = r.vendor_reply;
      rep.appendChild(rl); rep.appendChild(rb); card.appendChild(rep);
    }
    if (r.created_at) { var w = ce('div', 'vl-rev-when'); w.textContent = reviewWhen(r.created_at); card.appendChild(w); }
    return card;
  }

  // ---- customer → vendor fraud flagging -----------------------------------
  // Quiet "Report this vendor" link at the bottom of the About panel, for
  // signed-in users who are NOT the owner (owners get the review-report flow
  // instead; anonymous visitors have the contact form). Reporting never hides
  // the listing — it queues a vendor_reports row for Lokali moderation.
  var VREPORT_CATEGORIES = [
    ['scam', 'Scam: took money / never showed'],
    ['not_real', 'Not a real business'],
    ['misleading', 'Misleading listing or photos'],
    ['inappropriate', 'Inappropriate content'],
    // #135 (F 2026-08-22): a data-quality signal that rides the report queue —
    // the box asks WHERE the vendor really is and HOW the reporter knows.
    ['wrong_area', 'Not actually in this neighborhood'],
    ['other', 'Something else']
  ];

  function injectVendorReport(v) {
    var API = window.LokaliAPI;
    if (!v || v.id == null || !API || !API.auth || !API.auth.getToken || !API.auth.getToken()) return;
    // reportVendor lives under the `reviews` group in the client (it POSTs to
    // vendor/id/{id}/report). The old `API.vendors.reportVendor` guard was
    // always falsey → this whole "Report this vendor" button never rendered on
    // live (pre-existing bug, surfaced during the 2026-07-07 Supabase audit).
    if (!API.reviews || !API.reviews.reportVendor) return;
    var mount = $('[data-vl-panel="about"]') || $('[data-vl-panel="reviews"]');
    if (!mount || document.querySelector('.vl-vreport')) return; // document-wide: placeReport() may have moved it to the rail
    injectReviewStyles();
    var render = function () {
      if (document.querySelector('.vl-vreport')) return;
      var wrap = ce('div', 'vl-vreport');
      var link = ce('button', 'vl-vreport-link');
      link.type = 'button';
      // Font Awesome Free "flag" (regular), fill flattened to currentColor so
      // it follows the link's gray → hover-red states.
      link.innerHTML = '<svg width="12" height="12" viewBox="0 0 640 640" xmlns="http://www.w3.org/2000/svg" style="vertical-align:-1px;margin-right:5px;" aria-hidden="true"><path fill="currentColor" d="M144 88C144 74.7 133.3 64 120 64C106.7 64 96 74.7 96 88L96 552C96 565.3 106.7 576 120 576C133.3 576 144 565.3 144 552L144 452L224.3 431.9C265.4 421.6 308.9 426.4 346.8 445.3C391 467.4 442.3 470.1 488.5 452.7L523.2 439.7C535.7 435 544 423.1 544 409.7L544 130C544 107 519.8 92 499.2 102.3L489.6 107.1C443.3 130.3 388.8 130.3 342.5 107.1C307.4 89.5 267.1 85.1 229 94.6L144 116L144 88zM144 165.5L240.6 141.3C267.6 134.6 296.1 137.7 321 150.1C375.9 177.5 439.7 179.8 496 156.9L496 398.7L471.6 407.8C437.9 420.4 400.4 418.5 368.2 402.4C320 378.3 264.9 372.3 212.6 385.3L144 402.5L144 165.5z"/></svg>';
      link.appendChild(document.createTextNode('Report this vendor'));
      link.addEventListener('click', function () { openVendorReportBox(wrap, link, v.id); });
      wrap.appendChild(link);
      mount.appendChild(wrap);
      placeReport();
    };
    // Hide from the listing's own vendor (server blocks self-reports anyway).
    if (API.vendors.me) {
      API.vendors.me().then(function (vm) {
        var mine = (vm && vm.data) || null;
        if (mine && mine.vendor) mine = mine.vendor;
        if (mine && String(mine.id) === String(v.id)) return;
        render();
      }).catch(render);
    } else { render(); }
  }

  function openVendorReportBox(wrap, link, vendorId) {
    if (wrap.querySelector('.vl-vreport-box')) return;
    link.style.display = 'none';
    var box = ce('div', 'vl-vreport-box');
    var sel = document.createElement('select');
    VREPORT_CATEGORIES.forEach(function (c) {
      var o = document.createElement('option'); o.value = c[0]; o.textContent = c[1]; sel.appendChild(o);
    });
    var ta = document.createElement('textarea');
    ta.placeholder = 'Tell us what happened. The more detail, the faster we can act.';
    ta.maxLength = 1000;
    // #135 wrong_area details (shown only for that category). Both answers are
    // folded into the reason text so the existing queue/email/DB need no
    // schema change: "Where they really are: … / How I know: … / Notes: …".
    var areaWrap = ce('div', 'vl-vreport-area');
    areaWrap.style.display = 'none';
    var whereIn = document.createElement('input');
    whereIn.type = 'text'; whereIn.maxLength = 200;
    whereIn.placeholder = 'Where are they actually based or serving? (city / area)';
    var howTa = document.createElement('textarea');
    howTa.maxLength = 600;
    howTa.placeholder = 'How do you know? (e.g. their website lists another city, they told you they don’t serve here)';
    areaWrap.appendChild(whereIn); areaWrap.appendChild(howTa);
    function syncArea() {
      var on = sel.value === 'wrong_area';
      areaWrap.style.display = on ? '' : 'none';
      ta.placeholder = on ? 'Anything else? (optional)' : 'Tell us what happened. The more detail, the faster we can act.';
    }
    sel.addEventListener('change', syncArea);
    var actions = ce('div', 'vl-rev-report-actions');
    var send = ce('button', 'vl-rev-report-send'); send.type = 'button'; send.textContent = 'Send report';
    var cancel = ce('button', 'vl-rev-report-cancel'); cancel.type = 'button'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', function () { box.remove(); link.style.display = ''; });
    send.addEventListener('click', function () {
      var reason = String(ta.value || '').trim();
      if (sel.value === 'wrong_area') {
        var wh = String(whereIn.value || '').trim(), hw = String(howTa.value || '').trim();
        if (wh.length < 2) { whereIn.focus(); return; }
        if (hw.length < 5) { howTa.focus(); return; }
        reason = 'Where they really are: ' + wh + '\nHow I know: ' + hw + (reason ? '\nNotes: ' + reason : '');
      } else if (reason.length < 5) { ta.focus(); return; }
      send.disabled = true; send.textContent = 'Sending…';
      window.LokaliAPI.reviews.reportVendor(vendorId, sel.value, reason).then(function (res) {
        if (res && res.error) { send.disabled = false; send.textContent = 'Send report'; return; }
        var done = ce('div', 'vl-rev-report-done');
        done.textContent = 'Thank you. The Lokali team will look into this.';
        box.replaceWith(done);
      }).catch(function () { send.disabled = false; send.textContent = 'Send report'; });
    });
    actions.appendChild(send); actions.appendChild(cancel);
    var note = ce('div', 'vl-vreport-note');
    note.textContent = 'Reports are reviewed by a person, and we may follow up at your account email. The listing stays visible while we check.';
    box.appendChild(sel); box.appendChild(areaWrap); box.appendChild(ta); box.appendChild(actions); box.appendChild(note);
    wrap.appendChild(box);
    syncArea();
    ta.focus();
  }

  // ---- vendor-owner review controls --------------------------------------
  // If the signed-in user OWNS this listing, each review card gets owner-only
  // controls: a "Reply" button → inline box → PATCH vendor/me/reviews/{id}/reply
  // (public "Response from the owner"), shown only while the review has no reply
  // yet; and a quiet "Report" link → POST .../report for fraudulent reviews.
  // Neither ever hides the review — replies are public, reports queue for
  // Lokali moderation. One vendors.me() resolves the owner for both.
  function maybeAddReportButtons(panel, vendorId) {
    var API = window.LokaliAPI;
    if (!API || !API.auth || !API.auth.getToken || !API.auth.getToken()) return;
    if (!API.vendors || !API.vendors.me || !API.reviews || !API.reviews.report) return;
    API.vendors.me().then(function (vm) {
      var v = (vm && vm.data) || null;
      if (v && v.vendor) v = v.vendor; // unwrap if nested
      if (!v || String(v.id) !== String(vendorId)) return; // not the owner
      var canReply = !!API.reviews.reply;
      // Replying is a Pro/Featured perk (F 2026-08-22, patch_review_reply_gate.sql
      // enforces it server-side via trg_reviews_reply_plan). Free owners get a
      // soft /pricing nudge instead of the Reply button; the Report button stays
      // on every plan. If the billing lookup fails we default to SHOWING Reply —
      // the trigger still refuses and openReplyBox() renders the same nudge.
      var planP = (API.plans && API.plans.getMyBilling)
        ? API.plans.getMyBilling().then(function (b) {
            var f = b && b.data && b.data.features;
            return !f || f.review_responses_allowed !== false;
          }).catch(function () { return true; })
        : Promise.resolve(true);
      return planP.then(function (planOk) {
        $all('[data-rev-id]', panel).forEach(function (card) {
          // Reply — only when this review has no owner response yet.
          if (canReply && !card.querySelector('.vl-rev-reply') && !card.querySelector('.vl-rev-reply-btn') && !card.querySelector('.vl-rev-reply-upsell')) {
            if (planOk) {
              var rbtn = ce('button', 'vl-rev-reply-btn');
              rbtn.type = 'button';
              rbtn.textContent = 'Reply';
              rbtn.addEventListener('click', function () { openReplyBox(card, rbtn); });
              card.appendChild(rbtn);
            } else {
              card.appendChild(replyUpsell());
            }
          }
          if (card.querySelector('.vl-rev-report')) return;
          var btn = ce('button', 'vl-rev-report');
          btn.type = 'button';
          btn.textContent = 'Report as fraudulent';
          btn.addEventListener('click', function () { openReportBox(card, btn); });
          card.appendChild(btn);
        });
      });
    }).catch(function () {});
  }

  // The Free-plan nudge shown where the Reply button would be.
  function replyUpsell() {
    var a = document.createElement('a');
    a.className = 'vl-rev-reply-upsell';
    a.href = '/pricing';
    a.textContent = 'Reply to reviews with Pro \u2192';
    return a;
  }

  // Owner-only inline reply composer on a review card. On success it drops the
  // "Response from the owner" block into the card (above the date) and removes
  // the Reply button — mirroring how reviewCard() renders a persisted reply.
  function openReplyBox(card, btn) {
    if (card.querySelector('.vl-rev-reply-box')) return;
    btn.style.display = 'none';
    var box = ce('div', 'vl-rev-report-box'); box.classList.add('vl-rev-reply-box');
    var ta = document.createElement('textarea');
    ta.placeholder = 'Write a public reply. A quick thank-you goes a long way.';
    ta.maxLength = 1000;
    var actions = ce('div', 'vl-rev-report-actions');
    var send = ce('button', 'vl-rev-report-send'); send.type = 'button'; send.textContent = 'Post reply';
    var cancel = ce('button', 'vl-rev-report-cancel'); cancel.type = 'button'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', function () { box.remove(); btn.style.display = ''; });
    send.addEventListener('click', function () {
      var reply = String(ta.value || '').trim();
      if (reply.length < 1) { ta.focus(); return; }
      send.disabled = true; send.textContent = 'Posting…';
      window.LokaliAPI.reviews.reply(card.getAttribute('data-rev-id'), reply).then(function (res) {
        if (res && res.error) {
          // Server-side plan gate (trg_reviews_reply_plan) — swap the composer
          // for the same nudge the Free path renders up front.
          if (/plan_required/.test(String(res.error.message || res.error.details || ''))) {
            box.replaceWith(replyUpsell());
            return;
          }
          send.disabled = false; send.textContent = 'Post reply'; return;
        }
        var rep = ce('div', 'vl-rev-reply');
        var rl = ce('div', 'vl-rev-reply-label'); rl.textContent = 'Response from the owner';
        var rb = ce('div', 'vl-rev-reply-body'); rb.textContent = reply;
        rep.appendChild(rl); rep.appendChild(rb);
        var when = card.querySelector('.vl-rev-when');
        if (when) card.insertBefore(rep, when); else card.appendChild(rep);
        box.remove();
      }).catch(function () { send.disabled = false; send.textContent = 'Post reply'; });
    });
    actions.appendChild(send); actions.appendChild(cancel);
    box.appendChild(ta); box.appendChild(actions);
    card.appendChild(box);
    ta.focus();
  }

  function openReportBox(card, btn) {
    if (card.querySelector('.vl-rev-report-box')) return;
    btn.style.display = 'none';
    var box = ce('div', 'vl-rev-report-box');
    var ta = document.createElement('textarea');
    ta.placeholder = 'Why do you believe this review is fake? (e.g. never a customer, wrong business, spam)';
    ta.maxLength = 1000;
    var actions = ce('div', 'vl-rev-report-actions');
    var send = ce('button', 'vl-rev-report-send'); send.type = 'button'; send.textContent = 'Send report';
    var cancel = ce('button', 'vl-rev-report-cancel'); cancel.type = 'button'; cancel.textContent = 'Cancel';
    cancel.addEventListener('click', function () { box.remove(); btn.style.display = ''; });
    send.addEventListener('click', function () {
      var reason = String(ta.value || '').trim();
      if (reason.length < 5) { ta.focus(); return; }
      send.disabled = true; send.textContent = 'Sending…';
      window.LokaliAPI.reviews.report(card.getAttribute('data-rev-id'), reason).then(function (res) {
        if (res && res.error) { send.disabled = false; send.textContent = 'Send report'; return; }
        var done = ce('div', 'vl-rev-report-done');
        done.textContent = 'Flagged for review. The Lokali team will take a look. The review stays visible while we check.';
        box.replaceWith(done);
      }).catch(function () { send.disabled = false; send.textContent = 'Send report'; });
    });
    actions.appendChild(send); actions.appendChild(cancel);
    box.appendChild(ta); box.appendChild(actions);
    card.appendChild(box);
    ta.focus();
  }

  // "Reviews from real contacts only" as an info button beside the heading
  // (F 2026-09-19). Opens on click/tap, never hover-only (NN/g tooltip
  // guidelines: hover does nothing on touch); inline so it can never clip.
  function mountReviewsInfo(vendorName) {
    if (!ONEPAGE || document.getElementById('vl-rev-info')) return;
    var sec = document.getElementById('vl-op-sec-reviews');
    var h = sec && sec.querySelector('.vl-op-h');
    if (!h) return;
    var btn = ce('button', 'vl-op-info'); btn.id = 'vl-rev-info'; btn.type = 'button';
    btn.textContent = 'i';
    btn.setAttribute('aria-label', 'How recommendations work');
    var pop = ce('div', 'vl-op-pop'); pop.id = 'vl-rev-pop'; pop.setAttribute('role', 'note');
    var pb = ce('b'); pb.textContent = 'Reviews from real contacts only'; pop.appendChild(pb);
    pop.appendChild(document.createTextNode('Only shoppers who contacted ' + (vendorName || 'this vendor') + ' through Lokali can recommend it. No stars, no anonymous ratings.'));
    opWirePop(btn, pop);
    h.appendChild(btn);
    h.parentNode.insertBefore(pop, h.nextSibling);
  }

  // Phones: long text shows ~5 lines + "Read more" (Baymard mobile: truncate a
  // section, never hide it). Class only when rendered on a phone, CSS gated to
  // phones too, so a desktop visitor can never meet clamped text with no button.
  function opClamp(el) {
    if (!ONEPAGE || !el || el.__vlClamp || !isPhone()) return;
    el.__vlClamp = true;
    el.classList.add('vl-clamp');
    (window.requestAnimationFrame || setTimeout)(function () {
      if (el.scrollHeight <= el.clientHeight + 8) { el.classList.remove('vl-clamp'); return; }
      var b = ce('button', 'vl-more'); b.type = 'button'; b.textContent = 'Read more';
      b.addEventListener('click', function () { el.classList.add('vl-clamp-open'); if (b.parentNode) b.parentNode.removeChild(b); });
      el.parentNode.insertBefore(b, el.nextSibling);
    });
  }

  // ── Review link: /{slug}?review=CODE (patch_review_invite.sql) ─────────────
  // A vendor hands this link / QR to customers they met in person. The code is
  // validated SERVER-side against THIS vendor; here it only decides whether to
  // show the invite card. Kept in sessionStorage so it survives the sign-up
  // overlay and a Google sign-in round trip back to this page.
  var INVITE_DONE = false, INVITE_PENDING = false;
  function inviteKey(vendorId) { return 'lokali_review_invite_' + vendorId; }
  function reviewInviteCode(vendorId) {
    if (INVITE_DONE) return null;
    var code = null;
    try {
      var q = new URLSearchParams(window.location.search).get('review');
      if (q && /^[a-f0-9]{10}$/.test(q)) code = q;
    } catch (e) {}
    try {
      if (code) sessionStorage.setItem(inviteKey(vendorId), code);
      else {
        var kept = sessionStorage.getItem(inviteKey(vendorId));
        if (kept && /^[a-f0-9]{10}$/.test(kept)) code = kept;
      }
    } catch (e2) {}
    return code;
  }
  // ---- conduct tags (2026-10-30) --------------------------------------------
  // The voice-of-customer research (docs/marketing/voice-of-customer-reddit-
  // facebook-2026-10.md): what converts a shopper is "showed up on time, no
  // upsell", not a star count. The composer offers these as toggles on a
  // "Would recommend" review and stores them as the comment's FIRST LINE,
  // joined by " · ", with the free text after a blank line. No schema change:
  // a plain reader (emails, admin, the account page) sees a readable line, and
  // parseConduct() lifts it back out wherever we render. Keep this list in sync
  // with lokali-account.js (same encoding, same labels) or old reviews stop
  // parsing as tags.
  var CONDUCT_TAGS = ['Showed up on time', 'Same person every visit', 'No surprise charges', 'Explained the options', 'Easy to reach'];
  var CONDUCT_SEP = ' · ';
  function encodeConduct(tags, text) {
    var t = (text || '').trim();
    if (!tags || !tags.length) return t;
    return tags.join(CONDUCT_SEP) + (t ? '\n\n' + t : '');
  }
  function parseConduct(comment) {
    var c = comment == null ? '' : String(comment);
    var nl = c.indexOf('\n');
    var first = (nl < 0 ? c : c.slice(0, nl)).trim();
    if (!first) return { tags: [], text: c.trim() };
    var parts = first.split(CONDUCT_SEP);
    for (var i = 0; i < parts.length; i++) {
      if (CONDUCT_TAGS.indexOf(parts[i].trim()) < 0) return { tags: [], text: c.trim() };
    }
    return { tags: parts.map(function (p) { return p.trim(); }), text: nl < 0 ? '' : c.slice(nl).trim() };
  }
  // Toggle row for a composer; returns { el, selected() }. Hidden until the
  // reviewer picks "Would recommend": conduct tags describe a job well done.
  function conductChips() {
    var wrap = ce('div', 'vl-inv-chips'); wrap.style.display = 'none';
    var l = ce('p', 'vl-inv-chips-l'); l.textContent = 'What did they do well? Pick any that fit.';
    var r = ce('div', 'vl-inv-chips-r');
    var picked = {};
    CONDUCT_TAGS.forEach(function (tag) {
      var b = ce('button'); b.type = 'button'; b.textContent = tag; b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', function () {
        picked[tag] = !picked[tag];
        b.setAttribute('aria-pressed', picked[tag] ? 'true' : 'false');
      });
      r.appendChild(b);
    });
    wrap.appendChild(l); wrap.appendChild(r);
    return {
      el: wrap,
      show: function (on) { wrap.style.display = on ? '' : 'none'; },
      selected: function () { return CONDUCT_TAGS.filter(function (t) { return picked[t]; }); }
    };
  }
  var INVITE_ERRORS = {
    not_eligible: 'This review link did not work for this storefront. Ask them for a fresh link.',
    already_reviewed: 'You have already reviewed this vendor. You can edit it under Reviews in your account.',
    self_review: 'This is your own storefront, so you cannot review it. Share this link with your customers instead.',
    comment_too_long: 'That review is a little long. Please trim it to 2,000 characters or fewer.',
    unauthorized: 'Your session expired. Please sign in again and repost.'
  };
  // EASIER REVIEW (F 2026-12-20, "Build the easier review"; drawing shown in
  // chat 12-20). The invite card IS the review form: choose, write, then (when
  // signed out) first name + last initial + email, and type the code that
  // arrives by email. No password. Every rule the review link had stays: the
  // server gate (admin_submit_review) still admits only this vendor's code or a
  // real contact, one review per account, the "Invited by the vendor" label.
  // What the person wrote is kept in this browser (3 days) so leaving to read
  // the email, or tapping the email's button instead of typing the code, loses
  // nothing. LokaliAuth.emailCode / googleFor live in lokali-auth.js.
  var DRAFT_MS = 3 * 24 * 60 * 60 * 1000;
  function draftKey(vendorId) { return 'lokali_review_draft_' + vendorId; }
  function readDraft(vendorId) {
    try {
      var d = JSON.parse(localStorage.getItem(draftKey(vendorId)) || 'null');
      if (!d || !d.t || Date.now() - d.t > DRAFT_MS) return null;
      return d;
    } catch (e) { return null; }
  }
  function writeDraft(vendorId, d) { try { d.t = Date.now(); localStorage.setItem(draftKey(vendorId), JSON.stringify(d)); } catch (e) {} }
  function clearDraft(vendorId) { try { localStorage.removeItem(draftKey(vendorId)); } catch (e) {} }
  var GOOGLE_SVG = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true">' +
    '<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>' +
    '<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>' +
    '<path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>' +
    '<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';

  function mountReviewInvite(panel, vendorId, vendorName) {
    var code = reviewInviteCode(vendorId);
    if (!code || !panel || panel.querySelector('.vl-inv')) return;
    // Straight to the Supabase client (as the Marketing page does), not the
    // adapter: the adapter's create() predates inviteCode.
    var SB = window.LokaliSupabaseAPI;
    if (!SB || !SB.reviews || typeof SB.reviews.create !== 'function') return;
    var A = window.LokaliAuth;
    var canCode = !!(A && A.emailCode && typeof A.emailCode.send === 'function');
    var name = vendorName || 'This vendor';
    var shortName = vendorName || 'them';
    var FROM_ORDER = false;
    try { FROM_ORDER = new URLSearchParams(window.location.search).get('from') === 'order'; } catch (eFo) {}
    var back = String(window.location.pathname || '/') + '?review=' + code + (FROM_ORDER ? '&from=order' : '') + '#reviews';

    var card = ce('div', 'vl-inv');
    panel.insertBefore(card, panel.firstChild);
    var draft = readDraft(vendorId) || { rec: null, tags: [], text: '' };
    var email = '', who = { first: '', last: '' };

    function signedIn() { return !!(A && A.isSignedIn && A.isSignedIn()); }
    function head(title, sub) {
      card.innerHTML = '';
      var t = ce('p', 'vl-inv-title'); t.textContent = title; card.appendChild(t);
      if (sub) { var s = ce('p', 'vl-inv-sub'); s.textContent = sub; card.appendChild(s); }
    }
    function msgBox() { var m = ce('p', 'vl-inv-msg'); m.setAttribute('role', 'status'); m.style.display = 'none'; return m; }
    function say(m, t) { m.textContent = t || ''; m.style.display = t ? '' : 'none'; }
    function linkBtn(text, fn) { var b = ce('button', 'vl-inv-link'); b.type = 'button'; b.textContent = text; b.addEventListener('click', fn); return b; }
    function field(label, input) {
      var w = ce('label', 'vl-inv-field'); var l = ce('span'); l.textContent = label;
      w.appendChild(l); w.appendChild(input); return w;
    }

    // ── step 1: the review itself ────────────────────────────────────────────
    function stepReview() {
      head(FROM_ORDER ? 'How was your order from ' + name + '?' : 'How was ' + name + '?',
        FROM_ORDER ? 'It takes about a minute. Your review posts with your first name and last initial.'
                   : name + ' invited you to leave a review. It takes about a minute.');
      var row = ce('div', 'vl-inv-rec');
      var yes = ce('button'); yes.type = 'button'; yes.textContent = 'I’d recommend';
      var no = ce('button'); no.type = 'button'; no.textContent = 'I wouldn’t';
      var chips = conductChips();
      function paint() {
        yes.className = draft.rec === true ? 'sel-yes' : ''; no.className = draft.rec === false ? 'sel-no' : '';
        yes.setAttribute('aria-pressed', draft.rec === true ? 'true' : 'false');
        no.setAttribute('aria-pressed', draft.rec === false ? 'true' : 'false');
        chips.show(draft.rec === true);
      }
      yes.addEventListener('click', function () { draft.rec = true; paint(); writeDraft(vendorId, collect()); });
      no.addEventListener('click', function () { draft.rec = false; paint(); writeDraft(vendorId, collect()); });
      row.appendChild(yes); row.appendChild(no);
      // Put back conduct tags from a kept draft.
      (draft.tags || []).forEach(function (tag) {
        var bs = chips.el.querySelectorAll('button');
        for (var i = 0; i < bs.length; i++) if (bs[i].textContent === tag) bs[i].click();
      });
      chips.el.addEventListener('click', function () { setTimeout(function () { writeDraft(vendorId, collect()); }, 0); });
      // 2000 is the server cap on the whole comment; the tag line takes up to ~110.
      var ta = ce('textarea', 'vl-inv-ta'); ta.id = 'vl-inv-comment'; ta.maxLength = 1880;
      ta.setAttribute('aria-label', 'Your review'); ta.placeholder = 'A few words, if you like';
      ta.value = draft.text || '';
      ta.addEventListener('input', function () { writeDraft(vendorId, collect()); });
      function collect() { return { rec: draft.rec, tags: draft.rec ? chips.selected() : [], text: ta.value }; }
      var foot = ce('div', 'vl-inv-foot');
      var note = ce('span', 'vl-inv-note');
      note.textContent = FROM_ORDER ? 'Use the email you paid with and it shows as "Verified buyer".' : 'Shown as "Invited by the vendor".';
      var go = ce('button', 'vl-inv-btn'); go.type = 'button'; go.id = 'vl-inv-go';
      go.textContent = (signedIn() || !canCode) ? 'Post review' : 'Next';
      var m = msgBox();
      foot.appendChild(note); foot.appendChild(go);
      card.appendChild(row); card.appendChild(chips.el); card.appendChild(ta); card.appendChild(foot); card.appendChild(m);
      paint();
      go.addEventListener('click', function () {
        if (draft.rec == null) { say(m, 'Choose "I’d recommend" or "I wouldn’t" first.'); return; }
        draft = collect(); writeDraft(vendorId, draft);
        if (signedIn()) { post(go, m); return; }
        if (!canCode) { // old login script still cached: the full sign-up, as before
          if (A && typeof A.openSignUp === 'function') A.openSignUp({ intent: 'customer', returnTo: back });
          else window.location.href = '/login';
          return;
        }
        stepWho();
      });
    }

    // ── step 2: who you are ──────────────────────────────────────────────────
    function stepWho() {
      head('Last step: your name', 'Your review shows your first name and last initial.');
      var form = ce('form', 'vl-inv-form'); form.setAttribute('novalidate', '');
      var fn = ce('input'); fn.type = 'text'; fn.id = 'vl-inv-first'; fn.autocomplete = 'given-name'; fn.maxLength = 40; fn.required = true;
      var li = ce('input'); li.type = 'text'; li.id = 'vl-inv-last'; li.autocomplete = 'family-name'; li.maxLength = 1; li.className = 'vl-inv-short';
      var em = ce('input'); em.type = 'email'; em.id = 'vl-inv-email'; em.autocomplete = 'email'; em.inputMode = 'email'; em.required = true;
      em.placeholder = 'you@example.com'; em.value = email;
      fn.value = who.first; li.value = who.last;
      fn.addEventListener('input', function () { who.first = fn.value; });
      li.addEventListener('input', function () { who.last = li.value; });
      em.addEventListener('input', function () { email = em.value.trim(); });
      var names = ce('div', 'vl-inv-names');
      names.appendChild(field('First name', fn)); names.appendChild(field('Last initial', li));
      form.appendChild(names); form.appendChild(field('Email', em));
      var capHolder = ce('div', 'vl-inv-cap'); form.appendChild(capHolder);
      var send = ce('button', 'vl-inv-btn vl-inv-full'); send.type = 'submit'; send.textContent = 'Email me a code'; send._label = send.textContent;
      form.appendChild(send);
      var cap = A.emailCode.captcha(capHolder); cap.gate(send);
      var m = msgBox(); form.appendChild(m);
      var or = ce('div', 'vl-inv-or'); or.textContent = 'or'; form.appendChild(or);
      var g = ce('button', 'vl-inv-google'); g.type = 'button';
      g.innerHTML = GOOGLE_SVG + '<span>Continue with Google</span>';
      g.addEventListener('click', function () { if (typeof A.googleFor === 'function') A.googleFor(back); });
      form.appendChild(g);
      var fine = ce('p', 'vl-inv-fine');
      fine.innerHTML = 'No password. This gives you a free Lokali account, and the Neighborhood Edit, our monthly note (turn it off any time). By continuing you agree to the <a href="/terms" target="_blank" rel="noopener">Terms</a> and <a href="/privacy" target="_blank" rel="noopener">Privacy Policy</a>.';
      form.appendChild(fine);
      form.appendChild(linkBtn('Back to my review', stepReview));
      card.appendChild(form);
      try { fn.focus({ preventScroll: true }); } catch (e) {}
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var first = fn.value.trim(), last = li.value.trim().replace(/[^A-Za-zÀ-ÿ]/g, '').toUpperCase(), mail = em.value.trim();
        if (!first) { say(m, 'Add your first name.'); fn.focus(); return; }
        if (!/^[^\s@<>"',;:]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(mail)) { say(m, 'Add your email, like name@example.com.'); em.focus(); return; }
        say(m, ''); send.disabled = true; send.textContent = 'Sending…';
        A.emailCode.send({ email: mail, firstName: first, lastName: last, captchaToken: cap.token(), returnTo: back }).then(function (r) {
          send.disabled = false; send.textContent = send._label;
          if (!r || !r.ok) { cap.reset(); say(m, (r && r.message) || 'That did not send. Please try again.'); return; }
          email = mail;
          stepCode();
        });
      });
    }

    // ── step 3: the code ─────────────────────────────────────────────────────
    function stepCode() {
      head('Check your email', 'We sent a code to ' + email + '. Type it here. Your review is kept while you look.');
      var form = ce('form', 'vl-inv-form'); form.setAttribute('novalidate', '');
      var c = ce('input'); c.type = 'text'; c.id = 'vl-inv-code'; c.inputMode = 'numeric'; c.autocomplete = 'one-time-code';
      c.maxLength = 10; c.className = 'vl-inv-code'; c.setAttribute('aria-label', 'The code from the email');
      form.appendChild(c);
      var go = ce('button', 'vl-inv-btn vl-inv-full'); go.type = 'submit'; go.textContent = 'Post my review';
      form.appendChild(go);
      var m = msgBox(); form.appendChild(m);
      var tip = ce('p', 'vl-inv-fine');
      tip.textContent = 'Can’t find it? Look in spam or promotions. You can also tap the button in the email: it brings you back here with your review kept.';
      form.appendChild(tip);
      var links = ce('div', 'vl-inv-links');
      var again = linkBtn('Send a new code', function () { stepWho(); });
      again.disabled = true;
      setTimeout(function () { again.disabled = false; }, 60000);
      links.appendChild(again);
      links.appendChild(linkBtn('Use a different email', function () { email = ''; stepWho(); }));
      form.appendChild(links);
      card.appendChild(form);
      try { c.focus({ preventScroll: true }); } catch (e) {}
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = c.value.replace(/\D/g, '');
        if (v.length < 6) { say(m, 'Type the code from the email (6 numbers or more).'); c.focus(); return; }
        say(m, ''); go.disabled = true; go.textContent = 'Checking…';
        A.emailCode.verify({ email: email, code: v }).then(function (r) {
          if (!r || !r.ok) { go.disabled = false; go.textContent = 'Post my review'; say(m, (r && r.message) || 'That code did not work.'); return; }
          go.textContent = 'Posting…';
          whenProvisioned(function () { post(go, m); });
        });
      });
    }

    // The account row is made by the sign-in path (auth-sync) right after the
    // code; posting before it exists answers 'unauthorized'. Wait for it.
    function whenProvisioned(fn) {
      var done = false, t0 = Date.now();
      function go() { if (done) return; done = true; window.removeEventListener('lokali:authed', go); fn(); }
      window.addEventListener('lokali:authed', go);
      (function poll() {
        if (done) return;
        if (A && typeof A.role === 'function' && A.role()) { go(); return; }
        if (Date.now() - t0 > 12000) { go(); return; }
        setTimeout(poll, 300);
      })();
    }

    var retried = false;
    function post(btn, m) {
      btn.disabled = true;
      var body = encodeConduct(draft.rec ? (draft.tags || []) : [], draft.text);
      SB.reviews.create({ vendorId: vendorId, isRecommended: draft.rec !== false, comment: body, inviteCode: code })
        .then(function (res) {
          var d = (res && res.data) || {};
          if ((res && res.error) || d.ok !== true) {
            var why = d.reason || (res && typeof res.error === 'string' ? res.error : '') || '';
            if (why === 'Unauthorized') why = 'unauthorized';
            if (why === 'unauthorized' && !retried) { retried = true; setTimeout(function () { post(btn, m); }, 2500); return; }
            btn.disabled = false; btn.textContent = 'Post my review';
            say(m, INVITE_ERRORS[why] || 'Something went wrong on our end and your review was not saved. Please try again.');
            return;
          }
          finished();
        })
        .catch(function () { btn.disabled = false; btn.textContent = 'Post my review'; say(m, 'Something went wrong on our end and your review was not saved. Please try again.'); });
    }

    function finished() {
      INVITE_DONE = true;
      clearDraft(vendorId);
      try { sessionStorage.removeItem(inviteKey(vendorId)); } catch (e) {}
      card.innerHTML = '';
      var done = ce('p', 'vl-inv-done'); done.textContent = 'Posted. Thank you for helping your neighbors find ' + shortName + '.';
      card.appendChild(done);
      // The happiest moment to ask for a follow (2026-11-23); skipped when they already follow.
      try {
        var sb = document.getElementById('vl-save');
        if (sb && !/vl-save-on/.test(sb.className)) {
          var fb = ce('div', 'vl-qr-nudge'); fb.style.margin = '12px 0 0';
          var fp = ce('p'); fp.textContent = 'Want to hear when ' + shortName + ' has something new? One tap.';
          var fg = ce('button', 'vl-qr-go'); fg.type = 'button'; fg.textContent = 'Follow';
          fg.addEventListener('click', function () {
            try { sessionStorage.setItem('lokali_prompt_source', 'after_review'); } catch (e) {}
            sb.click();
            setTimeout(function () { if (/vl-save-on/.test(sb.className)) fb.remove(); }, 1500);
          });
          fb.appendChild(fp); fb.appendChild(fg); card.appendChild(fb);
        }
      } catch (e) {}
      setTimeout(function () { renderReviews(vendorId, vendorName); }, 1200);
    }

    stepReview();
    // Back from Google or the email's button, now signed in: the kept review is
    // already filled in; only the button's word changes (nothing typed is lost).
    function relabel() {
      if (INVITE_DONE || !signedIn()) return;
      var b = card.querySelector('#vl-inv-go'); if (b && !b.disabled) b.textContent = 'Post review';
    }
    window.addEventListener('lokali:authed', relabel);
    if (A && A.ready && typeof A.ready.then === 'function') A.ready.then(relabel);
    // The link exists to collect a review: bring the form into view and KEEP it
    // there while photos above it finish loading. Safari has no scroll anchoring,
    // so a single smooth scroll landed on the footer once the page grew (F's
    // iPhone test 2026-12-21). Stops the moment the person touches or scrolls.
    keepInView(card);
  }
  function keepInView(el) {
    var stopped = false, EV = ['touchstart', 'wheel', 'keydown', 'mousedown'];
    function stop() { stopped = true; EV.forEach(function (n) { window.removeEventListener(n, stop, true); }); }
    EV.forEach(function (n) { window.addEventListener(n, stop, { capture: true, passive: true }); });
    function align() {
      if (stopped || !el.isConnected) return;
      var top = el.getBoundingClientRect().top + (window.pageYOffset || 0) - (isPhone() ? 96 : 110);
      try { window.scrollTo({ top: Math.max(0, top), behavior: 'instant' }); } catch (e) { window.scrollTo(0, Math.max(0, top)); }
    }
    align();
    [250, 700, 1400, 2500, 4000].forEach(function (ms) { setTimeout(align, ms); });
    window.addEventListener('load', align, { once: true });
    setTimeout(stop, 6000);
  }

  function renderReviews(vendorId, vendorName) {
    var panel = $('[data-vl-panel="reviews"]');
    if (!panel) return;
    injectReviewStyles();
    mountReviewsInfo(vendorName);
    setTabVisible('reviews', true); // always shown — never-zero "be the first" design
    var API = window.LokaliAPI;
    if (!API || !API.reviews || !API.reviews.forVendor) { ensureActiveTab(); return; }
    // Reviewer badges load alongside the reviews (guarded: stale cached
    // adapters lack the group; a failed badge call never blocks the reviews).
    var badgesP = (API.gamification && typeof API.gamification.reviewBadges === 'function')
      ? API.gamification.reviewBadges(vendorId).catch(function () { return { data: [] }; })
      : Promise.resolve({ data: [] });
    Promise.all([API.reviews.forVendor(vendorId), badgesP]).then(function (rs) {
      var res = rs[0];
      REV_BADGES = {};
      ((rs[1] && rs[1].data) || []).forEach(function (row) {
        if (row && row.review_id != null) {
          REV_BADGES[row.review_id] = {
            badges: Array.isArray(row.badges) ? row.badges : [],
            early: row.is_early === true
          };
        }
      });
      var data = res && res.data; var items = (data && (data.items || data)) || [];
      if (!Array.isArray(items)) items = [];
      panel.innerHTML = '';
      var newPill;
      if (items.length) {
        var rec = items.filter(function (r) { return r.is_recommended; }).length;
        var strip = trustStrip(TRUST_FACTS);
        if (strip) panel.appendChild(strip);
        var sum = ce('div', 'vl-rev-summary');
        // Text in its own span so the NEW TO LOKALI pill can wrap flush left
        // under a long storefront name (F's phone check 2026-12-21).
        var sumT = ce('span', 'vl-rev-sum-t');
        var strong = ce('strong'); strong.textContent = String(rec);
        sumT.appendChild(strong);
        sumT.appendChild(document.createTextNode(' ' + (rec === 1 ? 'neighbor recommends ' : 'neighbors recommend ') + (vendorName || 'this vendor')));
        sum.appendChild(sumT);
        if (items.length < 3) {
          // Fewer than 3 reviews = still in Scout territory — say it proudly.
          newPill = ce('span', 'vl-new-pill'); newPill.textContent = 'NEW TO LOKALI';
          sum.appendChild(newPill);
        }
        panel.appendChild(sum);
        // "Neighbors say": conduct tags counted across recommending reviews,
        // most-mentioned first. Only renders when at least one review has tags.
        var tally = {};
        items.forEach(function (r) {
          if (!r.is_recommended) return;
          parseConduct(r.comment).tags.forEach(function (t) { tally[t] = (tally[t] || 0) + 1; });
        });
        var said = CONDUCT_TAGS.filter(function (t) { return tally[t]; })
          .sort(function (a, b) { return tally[b] - tally[a]; });
        if (said.length) {
          var say = ce('div', 'vl-rev-say');
          var sl = ce('strong'); sl.textContent = 'Neighbors say: ';
          say.appendChild(sl);
          say.appendChild(document.createTextNode(said.map(function (t) {
            return t + (tally[t] > 1 ? ' (' + tally[t] + ')' : '');
          }).join(' · ')));
          panel.appendChild(say);
        }
        items.forEach(function (r) { panel.appendChild(reviewCard(r)); });
        $all('.vl-rev-body', panel).forEach(opClamp);
        maybeAddReportButtons(panel, vendorId);
      } else {
        var e = ce('div', 'vl-rev-empty');
        var t = ce('div', 'vl-rev-empty-title'); t.textContent = 'Be the first to recommend ' + (vendorName || 'this vendor');
        var sub = ce('div', 'vl-rev-empty-sub'); sub.textContent = 'Contacted them through Lokali? Share how it went.';
        var cta = ce('a', 'vl-rev-cta'); cta.href = '/account#reviews'; cta.textContent = 'Leave a review →';
        var tiles = trustTiles(TRUST_FACTS);
        var invited = !!reviewInviteCode(vendorId);
        if (tiles) { e.appendChild(tiles); if (TRUST_FACTS.length > 1 && !invited) e.appendChild(ce('div', 'vl-trust-rule')); }
        if (invited) e.style.padding = '1.25rem';
        // Easier review (2026-12-20): an invited visitor gets ONE review box (the
        // invite card above); the general "Leave a review" link is for everyone else.
        if (!invited) { e.appendChild(t); e.appendChild(sub); e.appendChild(cta); }
        if (e.childNodes.length) panel.appendChild(e);
      }
      // #reviews deep-link (the review-notification email points here so the
      // owner lands straight on the Reviews tab where the Reply controls are).
      if ((window.location.hash || '').toLowerCase() === '#reviews') activateTab('reviews');
      else ensureActiveTab();
      mountReviewInvite(panel, vendorId, vendorName);
    }).catch(function () {
      if ((window.location.hash || '').toLowerCase() === '#reviews') activateTab('reviews');
      else ensureActiveTab();
    });
  }

  // #contact deep-link — the /account Saved-row "Contact" button points here.
  // Scroll to the contact-channels block once it exists (initContact fills it
  // after hydrate, so poll briefly rather than racing it).
  function handleContactHash() {
    if ((window.location.hash || '').toLowerCase() !== '#contact') return;
    var tries = 0;
    (function poll() {
      var ch = document.getElementById('lok-inq-btn') || document.getElementById('vl-ch-email');
      var target = ch && (ch.parentNode || ch);
      if (target && target.offsetParent !== null) {
        try { target.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { target.scrollIntoView(); }
        return;
      }
      if (++tries < 40) setTimeout(poll, 250); // ~10s cap
    })();
  }

  function init() { injectStyles(); styleHeroChrome(); if (ONEPAGE) onepageLayout(); initTabs(); initSave(); hydrate(); handleContactHash(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
