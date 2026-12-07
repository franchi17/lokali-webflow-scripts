/*
  Lokali — Vendor Dashboard page logic (/vendor-dashboard/dashboard)
  Hosted version of the former inline "dashboard-page-custom-code.html" block.
  Ships via jsDelivr from lokali-webflow-scripts (commit → tag → bump pin → purge),
  loaded with a single <script defer> tag on the dashboard page AFTER the
  sitewide bundle: lokali-api-client.js → lokali-clerk-auth.js → lokali-dashboard.js

  Replaces the TWO previous inline <script> blocks on the page (the
  listing-strength block and the LokaliDashboardPage block). The HTML Embed
  markup (data-listing-strength, element IDs) stays in the page — only the JS
  moved here.

  2026-09-17 DASHBOARD HOME REDESIGN (F-approved mockup, evidence-based UX):
   - Header: rotating greeting (time-of-day aware, first name when Meet the
     Vendor is filled, never the same line twice in a row) + Live/Not-public
     chip + plan chip + storefront URL, with 'Copy link' and 'View storefront'
     as the two header actions.
   - Four 7-day tiles (views w/ 14-day sparkline, leads w/ unread, payment taps,
     shares) each with a 'vs. week before' delta — lifetime totals moved off.
   - 'Your next step' (the shared window.LokaliCheckup, top item large + two
     runners-up) REPLACES the Listing-strength points card. Points retired:
     they never mapped to an outcome and the card went static at 100%.
   - 'What happened' feed: last 8 human events (inquiry, contact tap, payment
     tap, review) + the month's busiest day. Views themselves stay out.
   - Quick actions re-cut by frequency: Add a service / Add a product /
     Reply to leads / Share & QR kit. The Webflow share card is hidden; its two
     buttons stay in the DOM and drive the header 'Copy link'.
   - Milestones, referrals, home-screen card, celebration moments and the
     first-run wizard are unchanged, mounted after the quick actions.
   All script-side: the Webflow elements are mount points only.

  Fixes baked in:
   - services.getMine() returns {items:[...]}, products returns a bare array → coerce both (toArr).
   - vendors.me() returns {data:{vendor:{...}}} → unwrap once (no double-nesting).
   - Real vendor fields: business_description (bio), categories_id[], profile_photo.
   - Stat/heading text written with textContent (elements are H2/DIV, not inputs).
   - Top "Listing Strength" stat card mirrors the listing-strength card score.
   - Share / preview links use clean root URL golokali.com/{slug} (Cloudflare Worker
     routing); vendors without a slug yet fall back to /vendor?id={id}.
   - Share card buttons wired: #share-copy-link + #share-profile-btn.
   - Quick-action Link Blocks: #qa-services/#qa-products/#qa-settings (static hrefs
     in Webflow), #qa-preview href set here; services/products sub-lines show counts.
*/
(function () {

  function toArr(d) {
    if (Array.isArray(d)) return d;
    if (d && Array.isArray(d.items)) return d.items;
    if (d && Array.isArray(d.data)) return d.data;
    return [];
  }
  function setId(id, val) { var e = document.getElementById(id); if (e) e.textContent = val; }
  function setSel(sel, val) { var e = document.querySelector(sel); if (e) e.textContent = val; }

  var ORIGIN = 'https://www.golokali.com';
  // Clean root URL when the vendor has a slug (golokali.com/dreams-inc);
  // fall back to the legacy ?id= link only until their first profile save.
  function publicListingUrl(v) {
    return v.slug ? (ORIGIN + '/' + v.slug) : (ORIGIN + '/vendor?id=' + v.id);
  }

  // ── Clipboard ──────────────────────────────────────────────────────────────
  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }
  // Briefly swap a label element's text to "Copied" then restore it.
  function flashCopied(labelEl) {
    if (!labelEl) return;
    if (labelEl.__restoreTimer) { clearTimeout(labelEl.__restoreTimer); }
    else { labelEl.__original = labelEl.textContent; }
    labelEl.textContent = 'Copied';
    labelEl.__restoreTimer = setTimeout(function () {
      labelEl.textContent = labelEl.__original;
      labelEl.__restoreTimer = null;
    }, 2000);
  }

  // ── Share card buttons ─────────────────────────────────────────────────────
  // The vendor's own Share & Grow link is routed through the Shares API so it
  // carries an opaque ?via= token — that makes landings via the vendor's shared
  // link trackable (Share & Grow "reach"). The token is stamped origin="vendor"
  // server-side (the vendor owns this listing), so it is excluded from the
  // public "shared by N neighbors" count. We mint once per browser session
  // (cached) and upgrade the buttons' URL in place, so a click always reads the
  // best URL available synchronously (no lost user-gesture for clipboard/share)
  // and falls back to the plain public URL if the Shares API is unavailable.
  // Done-check 2026-11-23: o=1 tells the storefront this link came from the owner,
  // so a customer who opens it sees 'Did <first> send you this? Follow ...'.
  function ownerTag(url) {
    url = String(url || '');
    if (/[?&]o=1(&|$|#)/.test(url)) return url;
    var h = url.indexOf('#'), hash = h >= 0 ? url.slice(h) : '';
    if (h >= 0) url = url.slice(0, h);
    return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'o=1' + hash;
  }
  function tokenizeShareUrl(v, ref) {
    if (!v || v.id == null) return;
    if (!(window.LokaliAPI && window.LokaliAPI.share && window.LokaliAPI.share.create)) return;
    var key = 'lokali_vshare_' + v.id;
    try {
      var cached = sessionStorage.getItem(key);
      if (cached) { ref.url = ownerTag(cached); return; }
    } catch (e) {}
    window.LokaliAPI.share.create(v.id, 'copy_link').then(function (res) {
      var url = res && res.data && res.data.share_url;
      if (!url) return;
      ref.url = ownerTag(url);
      try { sessionStorage.setItem(key, url); } catch (e) {}
    }).catch(function () {});
  }

  var SHARE_REF = null; // the weekly card's 'Copy a message' reads the same (tokenized) URL
  function wireShareButtons(v) {
    var ref = { url: ownerTag(publicListingUrl(v)) };
    SHARE_REF = ref;
    tokenizeShareUrl(v, ref);

    var copyBtn = document.getElementById('share-copy-link');
    if (copyBtn && !copyBtn.__wired) {
      copyBtn.__wired = true;
      copyBtn.addEventListener('click', function (e) {
        e.preventDefault();
        copyToClipboard(ref.url).then(function (ok) {
          if (ok) flashCopied(copyBtn.querySelector('.text-block-97') || copyBtn);
        });
      });
    }

    var shareBtn = document.getElementById('share-profile-btn');
    if (shareBtn && !shareBtn.__wired) {
      shareBtn.__wired = true;
      shareBtn.addEventListener('click', function (e) {
        e.preventDefault();
        var data = { title: (v.business_name || 'My Lokali profile'), url: ref.url };
        if (navigator.share) { navigator.share(data).catch(function () {}); return; }
        // Desktop: no native share sheet → copy + show feedback so it doesn't feel dead.
        copyToClipboard(ref.url).then(function (ok) {
          if (ok) flashCopied(shareBtn.querySelector('.share') || shareBtn);
        });
      });
    }
  }

  // ── Quick-action cards ─────────────────────────────────────────────────────
  function setCardSub(cardId, text) {
    var card = document.getElementById(cardId);
    if (!card) return;
    var sub = card.querySelector('.text-block-100');
    if (sub) sub.textContent = text;
  }
  function wireQuickActions(v, services, products) {
    // The four cards are real Webflow Link Blocks now:
    //   #qa-services  → /vendor-dashboard/services   (static href in Webflow)
    //   #qa-products  → /vendor-dashboard/products    (static href in Webflow)
    //   #qa-settings  → /vendor-dashboard/settings    (static href in Webflow)
    //   #qa-preview   → public listing, set here because the URL needs the vendor id.
    var sCount = services.filter(function (s) { return !!s.is_active; }).length;
    var pCount = products.filter(function (p) { return !!p.is_active; }).length;
    setCardSub('qa-services', sCount + (sCount === 1 ? ' active service' : ' active services'));
    setCardSub('qa-products', pCount + (pCount === 1 ? ' active product' : ' active products'));

    var preview = document.getElementById('qa-preview');
    if (preview) {
      preview.setAttribute('href', publicListingUrl(v));
      preview.setAttribute('target', '_blank');
      preview.setAttribute('rel', 'noopener');
    }
  }


  // #90 publish gate — persistent "not public yet" banner INTEGRATED into the
  // Listing Strength card (decision: one place tied to the real gate, not a
  // second nag). Shows only while the storefront misses the minimum bar
  // (category + service area + >=1 live listing, and since 2026-09-21 a business
  // address + description, patch_publish_gate_profile.sql); disappears on its own once
  // everything's in. While not ready, the card ignores a saved dismiss.
  function renderGateBanner(root, gateReady, bits) {
    if (!root) return;
    var el = root.querySelector('[data-ls-gate]');
    // 2026-09-21: the address and description are part of the gate again, so a
    // blocked vendor is told about them here (the #147c lesson: never let a
    // storefront sit invisible without saying why). The soft note survives for
    // the few storefronts the admin exempted, which can be LIVE with no address.
    var soft = gateReady && bits.address === false;
    if (gateReady && !soft) { if (el) el.parentNode.removeChild(el); return; }
    // 2026-10-02: every missing item is a LINK to the exact place it gets
    // fixed (F: vendors did not know to go back to the profile for the
    // address). Section anchors are the ones the profile embed expands on
    // load (#lok-sec-business, #lok-sec-about); listings go to /services.
    var PROF = '/vendor-dashboard/profile';
    var A_STYLE = 'color:#6002EE;text-decoration:underline;font-weight:600;';
    function esc(s) {
      return String(s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }
    function link(text, href) { return '<a href="' + esc(href) + '" style="' + A_STYLE + '">' + esc(text) + '</a>'; }
    var missing = [];
    if (!bits.name) missing.push(link('name your storefront', PROF + '#lok-sec-business')); // #101 — signup-path vendors start nameless
    if (!bits.cats) missing.push(link('pick your category', PROF + '#lok-sec-business'));
    if (!bits.locs) missing.push(link('set your service area', PROF + '#lok-sec-business'));
    if (!bits.listing) missing.push(link('add a service or product', '/vendor-dashboard/services'));
    if (bits.address === false) missing.push(link('add your business address', PROF + '#lok-sec-business') + ' (never shown to customers)');
    if (bits.desc === false) missing.push(link('write your business description', PROF + '#lok-sec-about'));
    var msg = soft
      ? 'Your storefront is live. One thing left: add your business address on your ' + link('profile', PROF + '#lok-sec-business') + '. It is never shown to customers; it lets us confirm you are local.'
      : 'Your storefront isn’t public yet. Customers can’t find it on The Market until you ' +
        (missing.length ? missing.join(' · ') : 'finish setup') + '.';
    if (!el) {
      el = document.createElement('div');
      el.setAttribute('data-ls-gate', '');
      // Icon: Font Awesome Free 6.7.2 traffic-light (CC BY 4.0); was an emoji (F rule 2026-09-02).
      el.innerHTML = '<span style="display:inline-flex;line-height:1.4;padding-top:2px;"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 512" fill="currentColor" aria-hidden="true" focusable="false" style="width:16px;height:16px;vertical-align:-.125em;flex-shrink:0;"><path d="M64 0C28.7 0 0 28.7 0 64L0 352c0 88.4 71.6 160 160 160s160-71.6 160-160l0-288c0-35.3-28.7-64-64-64L64 0zm96 416a48 48 0 1 1 0-96 48 48 0 1 1 0 96zm48-176a48 48 0 1 1 -96 0 48 48 0 1 1 96 0zm-48-80a48 48 0 1 1 0-96 48 48 0 1 1 0 96z"/></svg></span><span data-ls-gate-msg></span>';
      root.insertBefore(el, root.firstChild);
    }
    el.style.cssText = 'display:flex;align-items:flex-start;gap:10px;border-radius:12px;padding:12px 14px;margin:0 0 14px;' +
      "font-family:'Plus Jakarta Sans',sans-serif;font-size:14px;line-height:1.5;" +
      (soft ? 'background:#F4F1FC;border:1px solid #DDD5F5;color:#4A3C7A;'
            : 'background:#F1ECFE;border:1px solid #E2D6FD;color:#3B2A6B;');
    var m = el.querySelector('[data-ls-gate-msg]');
    if (m) m.innerHTML = msg; // every dynamic piece above went through esc()
    // The gate outranks a saved dismiss — a hidden card can't warn anyone.
    root.style.display = '';
  }

  // ── Home layout helpers (2026-09-17 redesign) ───────────────────────────
  var HOME_CSS = [
    '#lok-hd{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;flex-wrap:wrap;margin:6px 0 18px;font-family:"Plus Jakarta Sans",-apple-system,sans-serif;}',
    '#lok-hd .lok-hd-sub{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:12.5px;color:#4A4761;line-height:1.5;}',
    '#lok-hd .lok-hd-url{font-weight:600;color:#1A1829;}',
    '.lok-chip{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:700;border-radius:100px;padding:3px 10px;line-height:1.5;white-space:nowrap;}',
    '.lok-chip.live{background:#EAFAF2;color:#1D6A45;}',
    '.lok-chip.live i{width:7px;height:7px;border-radius:50%;background:#1D6A45;display:inline-block;}',
    '.lok-chip.off{background:#F1ECFE;color:#5B21D6;}',
    '.lok-chip.paused{background:#EEEDF6;color:#4A4761;}',
    // F 2026-12-06 (menu button review): plan chip was hot pink, off-palette; now lavender.
    '.lok-chip.plan{background:#F3EBFF;color:#4B2BA8;}',
    '.lok-chip.plan.free{background:#EEEDF6;color:#4A4761;}',
    '#lok-hd .lok-btns{display:flex;gap:8px;flex-wrap:wrap;}',
    '.lok-btn{display:inline-flex;align-items:center;gap:8px;min-height:38px;padding:8px 14px;border-radius:9px;font-size:13px;font-weight:700;text-decoration:none;border:1px solid #E5D4FD;background:#fff;color:#6002EE;font-family:inherit;cursor:pointer;line-height:1.2;}',
    '.lok-btn:hover{background:#F3EBFF;}',
    '.lok-btn.primary{background:#6002EE;color:#fff;border-color:#6002EE;}',
    '.lok-btn.primary:hover{opacity:.92;background:#6002EE;}',
    '.lok-btn svg{width:14px;height:14px;flex-shrink:0;}',
    '.lok-btn:focus-visible,.quick-actions-card:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
    '.lok-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:0 0 16px;font-family:"Plus Jakarta Sans",-apple-system,sans-serif;}',
    '.lok-kpi{background:#fff;border:.5px solid #EEEDF6;border-radius:12px;padding:14px 16px;display:flex;flex-direction:column;gap:6px;min-width:0;}',
    '.lok-klabel{font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:#6E6A85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.5;}',
    '.lok-krow{display:flex;align-items:flex-end;justify-content:space-between;gap:8px;}',
    '.lok-kvalue{font-size:28px;font-weight:700;line-height:1;font-variant-numeric:tabular-nums;color:#1A1829;margin:0;}',
    '.lok-spark{width:84px;height:28px;flex-shrink:0;}',
    '.lok-delta{display:inline-flex;align-items:center;gap:4px;font-size:11px;font-weight:600;border-radius:100px;padding:2px 8px;width:fit-content;line-height:1.5;}',
    '.lok-delta.up{color:#1D6A45;background:#EAFAF2;}',
    '.lok-delta.down{color:#5F5B73;background:#F1F0F5;}',
    '.lok-delta.flat{color:#6E6A85;background:#EEEDF6;}',
    '.lok-delta.new{color:#6002EE;background:#F3EBFF;}',
    '.lok-kdetail{font-size:12px;color:#6E6A85;line-height:1.5;}',
    '#lok-cols{display:grid;grid-template-columns:1.1fr .9fr;gap:12px;margin:0 0 16px;align-items:start;}',
    '.lok-card{background:#fff;border:.5px solid #EEEDF6;border-radius:12px;padding:16px 18px;min-width:0;font-family:"Plus Jakarta Sans",-apple-system,sans-serif;}',
    '.lok-card.accent{border-color:#E5D4FD;}',
    '.lok-ct{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;}',
    '.lok-ct h3{font-size:13.5px;font-weight:700;margin:0;color:#1A1829;line-height:1.4;}',
    '.lok-ct a{font-size:12px;line-height:1.45;font-weight:600;text-decoration:none;color:#6002EE;}',
    '.lok-pill{font-size:11px;font-weight:700;border-radius:100px;padding:3px 10px;background:#F3EBFF;color:#6002EE;white-space:nowrap;line-height:1.5;}',
    '.lok-pill.ok{background:#EAFAF2;color:#1D6A45;}',
    '.lok-next{display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:start;padding:12px;border-radius:10px;background:#F3EBFF;}',
    '.lok-next .n{width:28px;height:28px;border-radius:50%;background:#6002EE;color:#fff;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;}',
    '.lok-next .t{font-size:14px;font-weight:700;margin:0;color:#1A1829;line-height:1.4;}',
    '.lok-next .w{font-size:12.5px;color:#4A4761;margin:2px 0 8px;max-width:52ch;line-height:1.5;}',
    '.lok-next .lok-btn{min-height:34px;padding:6px 12px;font-size:12.5px;}',
    '.lok-meter{height:5px;background:#EEEDF6;border-radius:100px;overflow:hidden;margin:12px 0 6px;}',
    '.lok-meter>div{height:100%;background:#6002EE;border-radius:100px;}',
    '.lok-meter.ok>div{background:#1D6A45;}',
    '.lok-mline{display:flex;justify-content:space-between;gap:10px;font-size:12px;color:#6E6A85;line-height:1.5;}',
    '.lok-mline a{text-decoration:none;font-weight:600;color:#6002EE;white-space:nowrap;}',
    '.lok-also{list-style:none;margin:10px 0 0;padding:0;font-size:12.5px;color:#4A4761;}',
    '.lok-also li{display:flex;align-items:center;gap:8px;padding:6px 0;border-top:.5px solid #EEEDF6;line-height:1.5;}',
    '.lok-also li svg{width:14px;height:14px;color:#6E6A85;flex-shrink:0;}',
    '.lok-also li a{margin-left:auto;text-decoration:none;font-weight:600;font-size:12px;white-space:nowrap;color:#6002EE;min-height:32px;display:inline-flex;align-items:center;}',
    '.lok-ns-done{font-size:12.5px;color:#4A4761;line-height:1.55;}',
    '.lok-card.accent{position:relative;}',
    '.lok-ns-x{position:absolute;top:8px;right:8px;width:32px;height:32px;border:none;background:none;color:#6E6A85;font-size:15px;line-height:1;cursor:pointer;font-family:inherit;border-radius:8px;}',
    '.lok-ns-x:hover{background:#F3EBFF;color:#6002EE;}',
    '.lok-ns-x~.lok-ns-done{padding-right:28px;}',
    '.lok-ns-skip{display:inline-flex;align-items:center;min-height:34px;margin-left:12px;font-size:12px;font-weight:600;color:#6E6A85;text-decoration:underline;text-underline-offset:2px;}',
    '.lok-also li .lok-ns-skip{margin-left:auto;min-height:32px;}.lok-also li .lok-ns-skip+a{margin-left:12px;}',
    '.lok-feed{list-style:none;margin:0;padding:0;}',
    '.lok-feed li{display:grid;grid-template-columns:26px 1fr auto;gap:10px;align-items:start;padding:9px 0;border-bottom:.5px solid #EEEDF6;font-size:12.5px;line-height:1.5;}',
    '.lok-feed li:last-child{border-bottom:none;}',
    '.lok-feed li:first-child{padding-top:0;}',
    '.lok-fi{width:26px;height:26px;border-radius:8px;display:flex;align-items:center;justify-content:center;flex-shrink:0;}',
    '.lok-fi svg{width:13px;height:13px;}',
    '.lok-fi.lead{background:#F3EBFF;color:#6002EE;}',
    '.lok-fi.view{background:#EEEDF6;color:#4A4761;}',
    '.lok-fi.pay{background:#FDE6F2;color:#B0006A;}',
    '.lok-fi.review{background:#EAFAF2;color:#1D6A45;}',
    '.lok-ft{margin:0;color:#1A1829;}',
    '.lok-ft b{font-weight:700;}',
    '.lok-ft .m{color:#6E6A85;}',
    '.lok-fw{font-size:11px;line-height:1.45;color:#6E6A85;white-space:nowrap;font-variant-numeric:tabular-nums;padding-top:2px;}',
    '.lok-feed-empty{font-size:12.5px;color:#4A4761;background:#F7F6FC;border-radius:10px;padding:12px 14px;line-height:1.55;}',
    '#lokali-share-teaser{margin-top:12px;}',
    // Webflow's .quick-actions-card is a 2-col grid with a 45px .large-icon carrying a 20px
    // left margin; our icon tile had neither, so it sat on the card edge (F, phone screenshot
    // 2026-09-17). Flex row with real padding at every width.
    '.quick-actions-card{display:flex!important;align-items:center;gap:12px;padding:12px 14px!important;min-height:60px;grid-template-columns:none!important;}',
    '.lok-qa-ic{width:34px;height:34px;border-radius:10px;background:#F3EBFF;color:#6002EE;display:flex;align-items:center;justify-content:center;flex-shrink:0;margin:0;}',
    '.lok-qa-ic svg{width:15px;height:15px;}',
    '.quick-actions-card .div-block-171{min-width:0;}',
    // Quiet week (F 2026-10-24, quiet-state mockup): when nothing moved, the
    // tile row becomes one line with three small figures. Tiles come back by
    // themselves once any counter clears the floor (see renderTiles).
    '.lok-kpis.quiet{display:block;}',
    '.lok-quiet{display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:#fff;border:.5px solid #EEEDF6;border-radius:12px;padding:14px 16px;font-family:"Plus Jakarta Sans",-apple-system,sans-serif;}',
    '.lok-quiet .lok-qt{flex:1 1 260px;min-width:0;}',
    '.lok-quiet .lok-qt b{display:block;font-size:14px;font-weight:700;color:#1A1829;line-height:1.4;}',
    '.lok-quiet .lok-qt span{font-size:12.5px;color:#6E6A85;line-height:1.5;}',
    '.lok-quiet .lok-qm{display:flex;gap:16px;font-size:12px;color:#4A4761;font-variant-numeric:tabular-nums;line-height:1.4;}',
    '.lok-quiet .lok-qm b{display:block;font-size:16px;font-weight:700;color:#1A1829;line-height:1.2;}',
    '.lok-next.calm{background:#F7F6FC;}',
    '.lok-next.calm .n{background:#6002EE;}',
    '.lok-gam-fold{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 16px;}',
    '.lok-gam-fold .lok-gam-title{font-size:14px;}',
    '.lok-gam-fold .lok-gam-sub{margin:0;flex:1 1 200px;min-width:0;}',
    '.lok-gam-fold button{font-family:inherit;font-size:12px;font-weight:600;color:#6002EE;background:none;border:none;padding:0;cursor:pointer;min-height:32px;margin-left:auto;white-space:nowrap;}',
    '.lok-gam-fold .lok-gam-list{display:none;flex-basis:100%;margin-top:4px;}',
    '.lok-gam-fold.open .lok-gam-list{display:block;}',
    '.lok-kpis.five{grid-template-columns:repeat(5,minmax(0,1fr));}',
    '@media(max-width:1100px){.lok-kpis.five{grid-template-columns:1fr 1fr 1fr;}}',
    '@media(max-width:900px){.lok-kpis,.lok-kpis.five{grid-template-columns:1fr 1fr;}#lok-cols{grid-template-columns:1fr;}' +
      '}',
    '#lok-cols>.lok-kpis.quiet{grid-column:1/-1;margin:0;}',
    '.lok-kpis.quiet.lok-inline{margin:16px 0;}#lok-feed-card.lok-inline{margin:0 0 16px;}',
    '@media(max-width:480px){.lok-kpis,.lok-kpis.five{grid-template-columns:1fr 1fr;gap:8px;}.lok-kpi{padding:10px 12px;}.lok-kvalue{font-size:22px;}.lok-kpis .lok-spark{display:none;}.lok-btn{min-height:44px;}.lok-also li a{min-height:44px;}}',
    // This week, one thing (F 2026-11-22, UX review finding 1).
    '#lok-week{margin:0 0 12px;}#lok-week .lok-next{background:#F3EBFF;}#lok-week .lok-next.done .n{background:#17634A;}#lok-week .lok-week-tip{font-style:italic;color:#45415A;}'
  ].join('');
  function injectHomeStyles() {
    if (document.getElementById('lok-home-css')) return;
    var st = document.createElement('style'); st.id = 'lok-home-css'; st.textContent = HOME_CSS;
    document.head.appendChild(st);
  }
  function esc(str) { return String(str == null ? '' : str).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function tsOf(v) { if (v == null) return 0; if (typeof v === 'number') return v; var n = Number(v); if (!isNaN(n) && String(v).trim() !== '') return n; n = Date.parse(v); return isNaN(n) ? 0 : n; }
  var DAY = 86400000;
  function countIn(rows, from, to) { var now = Date.now(); return (rows || []).filter(function (r) { var d = now - tsOf(r.created_at); return d >= from && d < to; }).length; }

  // Font Awesome Free 6.7.2 (CC BY 4.0) inline paths. F rule: icons, never emoji.
  var ICO = {
    circle: '<svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M464 256A208 208 0 1 0 48 256a208 208 0 1 0 416 0zM0 256a256 256 0 1 1 512 0A256 256 0 1 1 0 256z"/></svg>',
    copy: '<svg viewBox="0 0 448 512" fill="currentColor" aria-hidden="true"><path d="M384 336H192c-8.8 0-16-7.2-16-16V64c0-8.8 7.2-16 16-16h140.1l52 52V320c0 8.8-7.2 16-16 16zM192 384h192c35.3 0 64-28.7 64-64V100.1c0-12.7-5.1-24.9-14.1-33.9L400.1 34.1c-9-9-21.2-14.1-33.9-14.1H192c-35.3 0-64 28.7-64 64V320c0 35.3 28.7 64 64 64zM64 128c-35.3 0-64 28.7-64 64V448c0 35.3 28.7 64 64 64H256c35.3 0 64-28.7 64-64V416H272v32c0 8.8-7.2 16-16 16H64c-8.8 0-16-7.2-16-16V192c0-8.8 7.2-16 16-16H96V128H64z"/></svg>',
    ext: '<svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M320 0c-17.7 0-32 14.3-32 32s14.3 32 32 32h82.7L201.4 265.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L448 109.3V192c0 17.7 14.3 32 32 32s32-14.3 32-32V32c0-17.7-14.3-32-32-32H320zM80 32C35.8 32 0 67.8 0 112V432c0 44.2 35.8 80 80 80H400c44.2 0 80-35.8 80-80V320c0-17.7-14.3-32-32-32s-32 14.3-32 32V432c0 8.8-7.2 16-16 16H80c-8.8 0-16-7.2-16-16V112c0-8.8 7.2-16 16-16H192c17.7 0 32-14.3 32-32s-14.3-32-32-32H80z"/></svg>',
    plus: '<svg viewBox="0 0 448 512" fill="currentColor" aria-hidden="true"><path d="M256 80c0-17.7-14.3-32-32-32s-32 14.3-32 32V224H48c-17.7 0-32 14.3-32 32s14.3 32 32 32H192V432c0 17.7 14.3 32 32 32s32-14.3 32-32V288H400c17.7 0 32-14.3 32-32s-14.3-32-32-32H256V80z"/></svg>',
    mail: '<svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M64 112c-8.8 0-16 7.2-16 16v22.1L220.5 291.7c20.7 17 50.4 17 71.1 0L464 150.1V128c0-8.8-7.2-16-16-16H64zM48 212.2V384c0 8.8 7.2 16 16 16H448c8.8 0 16-7.2 16-16V212.2L322 328.8c-38.4 31.5-93.7 31.5-132 0L48 212.2zM0 128C0 92.7 28.7 64 64 64H448c35.3 0 64 28.7 64 64V384c0 35.3-28.7 64-64 64H64c-35.3 0-64-28.7-64-64V128z"/></svg>',
    qr: '<svg viewBox="0 0 448 512" fill="currentColor" aria-hidden="true"><path d="M0 80C0 53.5 21.5 32 48 32h96c26.5 0 48 21.5 48 48v96c0 26.5-21.5 48-48 48H48c-26.5 0-48-21.5-48-48V80zM64 96v64h64V96H64zM0 336c0-26.5 21.5-48 48-48h96c26.5 0 48 21.5 48 48v96c0 26.5-21.5 48-48 48H48c-26.5 0-48-21.5-48-48V336zm64 16v64h64V352H64zM304 32h96c26.5 0 48 21.5 48 48v96c0 26.5-21.5 48-48 48H304c-26.5 0-48-21.5-48-48V80c0-26.5 21.5-48 48-48zm80 64H320v64h64V96zM256 304c0-8.8 7.2-16 16-16h64c8.8 0 16 7.2 16 16s7.2 16 16 16h32c8.8 0 16-7.2 16-16s7.2-16 16-16s16 7.2 16 16v96c0 8.8-7.2 16-16 16H368c-8.8 0-16-7.2-16-16s-7.2-16-16-16s-16 7.2-16 16v64c0 8.8-7.2 16-16 16H272c-8.8 0-16-7.2-16-16V304zM368 480a16 16 0 1 1 0-32 16 16 0 1 1 0 32zm64 0a16 16 0 1 1 0-32 16 16 0 1 1 0 32z"/></svg>',
    pay: '<svg viewBox="0 0 576 512" fill="currentColor" aria-hidden="true"><path d="M64 32C28.7 32 0 60.7 0 96v32H576V96c0-35.3-28.7-64-64-64H64zM576 224H0V416c0 35.3 28.7 64 64 64H512c35.3 0 64-28.7 64-64V224zM112 352h64c8.8 0 16 7.2 16 16s-7.2 16-16 16H112c-8.8 0-16-7.2-16-16s7.2-16 16-16zm112 16c0-8.8 7.2-16 16-16H368c8.8 0 16 7.2 16 16s-7.2 16-16 16H240c-8.8 0-16-7.2-16-16z"/></svg>',
    eye: '<svg viewBox="0 0 576 512" fill="currentColor" aria-hidden="true"><path d="M288 32c-80.8 0-145.5 36.8-192.6 80.6C48.6 156 17.3 208 2.5 243.7c-3.3 7.9-3.3 16.7 0 24.6C17.3 304 48.6 356 95.4 399.4C142.5 443.2 207.2 480 288 480s145.5-36.8 192.6-80.6c46.8-43.5 78.1-95.4 93-131.1c3.3-7.9 3.3-16.7 0-24.6c-14.9-35.7-46.2-87.7-93-131.1C433.5 68.8 368.8 32 288 32zM144 256a144 144 0 1 1 288 0 144 144 0 1 1 -288 0zm144-64c0 35.3-28.7 64-64 64c-7.1 0-13.9-1.2-20.3-3.3c-5.5-1.8-11.9 1.6-11.7 7.4c.3 6.9 1.3 13.8 3.2 20.7c13.7 51.2 66.4 81.6 117.6 67.9s81.6-66.4 67.9-117.6c-11.1-41.5-47.8-69.4-88.6-71.1c-5.8-.2-9.2 6.1-7.4 11.7c2.1 6.4 3.3 13.2 3.3 20.3z"/></svg>',
    star: '<svg viewBox="0 0 576 512" fill="currentColor" aria-hidden="true"><path d="M316.9 18C311.6 7 300.4 0 288.1 0s-23.4 7-28.8 18L195 150.3 51.4 171.5c-12 1.8-22 10.2-25.7 21.7s-.7 24.2 7.9 32.7L137.8 329 113.2 474.7c-2 12 3 24.2 12.9 31.3s23 8 33.8 2.3l128.3-68.5 128.3 68.5c10.8 5.7 23.9 4.9 33.8-2.3s14.9-19.3 12.9-31.3L438.5 329 542.7 225.9c8.6-8.5 11.7-21.2 7.9-32.7s-13.7-19.9-25.7-21.7L381.2 150.3 316.9 18z"/></svg>',
    // Lucide 'megaphone' stroke, the same glyph the sidebar's Marketing row uses.
    horn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>',
    phone: '<svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M164.9 24.6c-7.7-18.6-28-28.5-47.4-23.2l-88 24C12.1 30.2 0 46 0 64C0 311.4 200.6 512 448 512c18 0 33.8-12.1 38.6-29.5l24-88c5.3-19.4-4.6-39.7-23.2-47.4l-96-40c-16.3-6.8-35.2-2.1-46.3 11.6L304.7 368C234.3 334.7 177.3 277.7 144 207.3L193.3 167c13.7-11.2 18.4-30 11.6-46.3l-40-96z"/></svg>'
  };

  // ── Greeting: rotates every load, time-of-day aware, never repeats the
  // previous line (F 2026-09-17: "like Claude does it"). Greets the PERSON
  // when Meet the Vendor has a first name, else the business.
  var GREETINGS = ['Welcome back', 'Good to see you', 'Nice to have you back', 'Hello again', 'Back at it', 'Ready when you are', 'Let’s see what’s new', 'Glad you’re here', 'Hi there', 'Look who’s back',
    'Good to have you here', 'There you are', 'Welcome in', 'Hey', 'Happy to see you', 'Right on time', 'Let’s get to it', 'Welcome home', 'Good things ahead', 'Off we go'];
  var GREET_KEY = 'lokali_greet_last';
  function pickGreeting() {
    var h = new Date().getHours();
    var tod = h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    var pool = GREETINGS.concat([tod, tod, tod]); // time-of-day line wins about a quarter of loads
    var last = ''; try { last = localStorage.getItem(GREET_KEY) || ''; } catch (e) {}
    var pick = pool[Math.floor(Math.random() * pool.length)];
    for (var i = 0; i < 6 && pick === last; i++) pick = pool[Math.floor(Math.random() * pool.length)];
    try { localStorage.setItem(GREET_KEY, pick); } catch (e) {}
    return pick;
  }
  function renderGreeting(v) {
    var h1 = document.querySelector('.heading-17');
    if (h1) h1.textContent = pickGreeting() + ', ';
    var first = String(v.owner_name || '').trim().split(/\s+/)[0];
    setId('vendor-name', first || v.business_name || 'friend');
  }

  // ── Header: status chips + the two actions ──────────────────────────────
  function renderHeader(v, billing, gateReady) {
    var greet = document.querySelector('.div-block-40');
    if (!greet || !greet.parentNode) return;
    var sub = document.querySelector('.text-block-95'); if (sub) sub.style.display = 'none';
    var hd = document.getElementById('lok-hd');
    if (!hd) { hd = el('div'); hd.id = 'lok-hd'; greet.parentNode.insertBefore(hd, greet.nextSibling); }
    var url = v.slug ? ('golokali.com/' + v.slug) : ('golokali.com/vendor?id=' + v.id);
    var status = v.is_active === false
      ? '<span class="lok-chip paused">Paused</span>'
      : (gateReady ? '<span class="lok-chip live"><i></i>Live</span>' : '<span class="lok-chip off">Getting ready</span>');
    var planName = (billing && billing.subscription && billing.subscription.plan_name) || 'Free';
    var isFree = !billing || !billing.plan || billing.plan === 'free';
    var plan = '<span class="lok-chip plan' + (isFree ? ' free' : '') + '">' + esc(isFree ? 'Free plan' : planName) + '</span>';
    hd.innerHTML =
      '<div class="lok-hd-sub">' + status + plan + '<span class="lok-hd-url">' + esc(url) + '</span></div>' +
      '<div class="lok-btns">' +
        // Done-check 2026-11-23 (F 'Yes, build all'): no Copy link until the storefront is
        // live; the link would open a 'not public yet' page.
        (gateReady || v.is_active === false ? '<button type="button" class="lok-btn" data-hd-copy>' + ICO.copy + '<span>Copy link</span></button>' : '') +
        '<a class="lok-btn" href="' + esc(publicListingUrl(v)) + '" target="_blank" rel="noopener">View storefront' + ICO.ext + '</a>' +
      '</div>';
    var copy = hd.querySelector('[data-hd-copy]');
    if (copy) copy.addEventListener('click', function () {
      // The hidden Webflow 'Copy link' anchor carries the tokenized ?via= URL
      // (wireShareButtons), so clicking it keeps share attribution intact.
      var hidden = document.getElementById('share-copy-link');
      if (hidden && hidden.__wired) hidden.click();
      else copyToClipboard(ownerTag('https://www.' + url));
      flashCopied(copy.querySelector('span'));
    });
  }

  // ── Tiles: last 7 days with a comparison; views carry a 14-day sparkline ──
  function sparkline(views) {
    var now = Date.now(), buckets = [], i, max = 0;
    for (i = 0; i < 14; i++) buckets.push(0);
    (views || []).forEach(function (r) {
      var d = Math.floor((now - tsOf(r.created_at)) / DAY);
      if (d >= 0 && d < 14) buckets[13 - d]++;
    });
    buckets.forEach(function (n) { if (n > max) max = n; });
    var W = 84, H = 28, step = W / 13, pts = buckets.map(function (n, k) {
      var y = max ? (H - 3) - (n / max) * (H - 6) : H - 3;
      return (k * step).toFixed(1) + ',' + y.toFixed(1);
    });
    var prev = pts.slice(0, 8).join(' '), cur = pts.slice(7).join(' '), last = pts[13].split(',');
    return '<svg class="lok-spark" viewBox="0 0 84 28" role="img" aria-label="Views over the last 14 days">' +
      '<polyline fill="none" stroke="#E5D4FD" stroke-width="2" points="' + prev + '"/>' +
      '<polyline fill="none" stroke="#6002EE" stroke-width="2" stroke-linecap="round" points="' + cur + '"/>' +
      '<circle cx="' + last[0] + '" cy="' + last[1] + '" r="2.5" fill="#6002EE"/></svg>';
  }
  function deltaChip(cur, prev) {
    if (cur === prev) return '<span class="lok-delta flat">' + (cur === 0 ? 'none yet' : 'same as week before') + '</span>';
    if (cur > prev) return '<span class="lok-delta up">↑ ' + (cur - prev) + ' vs. week before</span>';
    return '<span class="lok-delta down">↓ ' + (prev - cur) + ' vs. week before</span>';
  }
  function tile(label, valueId, value, extra, chip, detail) {
    return '<div class="lok-kpi"><div class="lok-klabel">' + label + '</div>' +
      '<div class="lok-krow"><h2 class="lok-kvalue"' + (valueId ? ' id="' + valueId + '"' : '') + '>' + value + '</h2>' + (extra || '') + '</div>' +
      chip + '<div class="lok-kdetail">' + detail + '</div></div>';
  }
  // #194 Business from Lokali: what the vendor said their Won leads were worth
  // (inquiries.won_value_cents, from leads.getMine). Confirmed sum and the count
  // still without an amount are shown apart, never blended. Self-reported.
  function moneyOf(cents) {
    var d = Math.round(cents) / 100, whole = Math.abs(d - Math.round(d)) < 0.005;
    return '$' + d.toLocaleString('en-US', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
  }
  function wonTile(rows) {
    var won = (rows || []).filter(function (i) { return i.status === 'won'; });
    if (!won.length) return '';
    var sum = 0, unvalued = 0;
    won.forEach(function (i) { if (i.won_value_cents != null) sum += Number(i.won_value_cents); else unvalued++; });
    var valued = won.length - unvalued;
    var chip = sum
      ? '<span class="lok-delta up">' + valued + (valued === 1 ? ' win' : ' wins') + ' with an amount</span>'
      : '<span class="lok-delta new">' + won.length + (won.length === 1 ? ' win' : ' wins') + ', no amounts yet</span>';
    var detail = unvalued
      ? '<a href="/vendor-dashboard/leads" style="color:#6002EE;font-weight:600;text-decoration:none">' + unvalued + ' won ' + (unvalued === 1 ? 'lead' : 'leads') + ' still ' + (unvalued === 1 ? 'needs' : 'need') + ' an amount →</a>'
      : 'What you told us your wins were worth';
    return tile('Business from Lokali · all time', null, sum ? moneyOf(sum) : String(won.length), '', chip, detail);
  }
  function renderTiles(leadsData, shares, wonRows, gateReady) {
    var box = document.querySelector('.div-block-41');
    if (!box) return;
    // Done-check 2026-11-23: a storefront that is not public yet sees no numbers and
    // no 'quiet week' share prompt; the Go live card is the only thing to do.
    if (gateReady === false) { box.style.display = 'none'; return false; }
    box.style.display = '';
    var L = leadsData || {};
    var views = L.views || [], inq = L.inquiries || [], con = L.contacts || [], pay = L.payment_clicks || [];
    var W7 = 7 * DAY;
    var v7 = countIn(views, 0, W7), vPrev = countIn(views, W7, 2 * W7);
    var l7 = countIn(inq, 0, W7) + countIn(con, 0, W7), lPrev = countIn(inq, W7, 2 * W7) + countIn(con, W7, 2 * W7);
    var p7 = countIn(pay, 0, W7), pPrev = countIn(pay, W7, 2 * W7);
    var unread = (L.totals && L.totals.unread) || 0;
    var sh = (shares && typeof shares === 'object' && shares.ok !== false) ? shares : null; // adapter share.count() strips `ok`
    var landings = sh ? (Number(sh.landings) || 0) : 0, sharers = sh ? (Number(sh.unique_sharers) || 0) : 0;
    var extra = wonTile(wonRows);
    // Quiet floor (F 2026-10-24): no reach-out, payment tap, share landing, won
    // lead or unread lead in the window, and under QUIET_VIEWS views. Four of
    // 33 live vendors cleared it on 10-24; the rest saw four zeros and flat chips.
    var quiet = !extra && !unread && l7 === 0 && p7 === 0 && landings === 0 && v7 < QUIET_VIEWS;
    if (quiet) {
      box.className = 'lok-kpis quiet';
      var opened = v7 === 0 ? 'Sharing your link is the quickest way to bring neighbors by.'
        : v7 === 1 ? 'Your storefront was opened once this week. Nobody has reached out yet.'
        : 'Your storefront was opened ' + v7 + ' times this week. Nobody has reached out yet.';
      // The three figures keep the tile ids so the skeleton loader clears on them.
      box.innerHTML = '<div class="lok-quiet"><div class="lok-qt"><b>A quiet week. ' + opened + '</b>' +
        '<span>The full numbers come back here once there is more to show. Until then, the step below is what moves them.</span></div>' +
        '<div class="lok-qm"><div><b id="stat-profile-views">' + v7 + '</b>' + (v7 === 1 ? 'view' : 'views') + '</div>' +
        '<div><b id="stat-profile-complete">0</b>reached out</div><div><b id="stat-active-products">0</b>shares</div></div>' +
        sparkline(views) + '</div>';
      return true;
    }
    box.className = 'lok-kpis' + (extra ? ' five' : '');
    box.innerHTML = extra +
      tile('Views · last 7 days', 'stat-profile-views', v7, sparkline(views), deltaChip(v7, vPrev), 'Storefront and listing opens') +
      tile('Leads · last 7 days', 'stat-profile-complete', l7, '',
        unread ? '<span class="lok-delta new">' + unread + ' unread</span>' : deltaChip(l7, lPrev), 'Messages and taps to call or email') +
      tile('Payment taps · last 7 days', 'stat-active-products', p7, '', deltaChip(p7, pPrev), 'Venmo, Cash App, PayPal, Buy') +
      // 2026-11-24 (experts): '0' beside '1 neighbor shared it' read as a contradiction. The number is
      // OPENS from shared links; the chip says who shared. Name both plainly.
      tile('Opens from shared links', null, landings, '',
        '<span class="lok-delta ' + (sharers ? 'up' : 'flat') + '">' + (sharers ? 'Shared by ' + sharers + (sharers === 1 ? ' neighbor' : ' neighbors') : 'not shared yet') + '</span>',
        'People who opened a link someone shared');
    return false;
  }
  var QUIET_VIEWS = 10;

  // ── Your next step: the shared checkup, top item large ──────────────────
  // Inquiries still marked new with no first reply, oldest first (from leads.getMine).
  function waitingLeads(d) {
    var rows = (d && d.inquiries) || [];
    return rows.filter(function (i) { return !(i.status) || i.status === 'new'; })
      .filter(function (i) { return !i.first_reply_at; })
      .map(function (i) { return { id: i.id, name: i.customer_name || i.customer_email || 'A shopper', email: i.customer_email || '', context: i.context || '', t: tsOf(i.created_at) }; })  // created_at is already ms (adapter normalizeTs); Date.parse(number) is NaN
      .sort(function (a, b) { return a.t - b.t; });
  }
  function waitingLabel(t) {
    var d = Date.now() - (t || Date.now());
    if (d < 3600000) return 'Just now';
    if (d < 86400000) return Math.round(d / 3600000) + 'h ago';
    var days = Math.floor(d / 86400000); return 'Waiting ' + days + (days === 1 ? ' day' : ' days');
  }
  var NS_HIDE_KEY = 'lok_next_hide_v1:';
  function nsHidden(vendorId) { try { return localStorage.getItem(NS_HIDE_KEY + vendorId) === '1'; } catch (e) { return false; } }
  function nextStepCard(v, hasListing, ck, waiting) {
    var root = document.querySelector('[data-listing-strength]');
    if (!root) return null;
    root.className = 'lok-card accent';
    root.style.cssText = '';
    var open = ck.open || [], done = ck.done || [], total = ck.total || 0;
    waiting = waiting || [];
    var gl = goLiveCard(root, v, hasListing, waiting);
    if (gl != null) return gl;
    var html = '<div class="lok-ct"><h3>Your next step</h3>' +
      (waiting.length ? '<span class="lok-pill" style="background:#FDE7F3;color:#B1006A">' + waiting.length + ' waiting' + (open.length ? ' · ' + open.length + ' to do' : '') + '</span>'
        : (open.length ? '<span class="lok-pill">' + open.length + ' to do</span>' : '<span class="lok-pill ok">All in place</span>')) + '</div>';
    if (waiting.length) {
      // A lead waiting on the vendor outranks every checkup item: it is the only
      // one with a person on the other end (2026-09-17).
      var w = waiting[0];
      var first = String(w.name).trim().split(/\s+/)[0] || 'there';
      // SEC-067/SEC-063: the shopper's email is never format-validated at
      // intake, so it can carry mailto syntax ('?bcc=', '&body=') that would
      // rewrite the VENDOR's draft. Encode all but the one literal '@', the way
      // lokali-leads.js:436 already does, and fall back to the Leads page when
      // the value is not shaped like an address.
      var okEmail = w.email && String(w.email).length <= 254 &&
        /^[^\s@<>"',;:?&#%]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(String(w.email).trim());
      var mailto = okEmail ? 'mailto:' + encodeURIComponent(String(w.email).trim()).replace(/%40/g, '@') + '?subject=' + encodeURIComponent('Re: your ' + (w.context ? 'question about ' + w.context : 'inquiry') + ' on Lokali') + '&body=' + encodeURIComponent('Hi ' + first + ',\n\n') : '/vendor-dashboard/leads';
      html += '<div class="lok-next"><div class="n" style="background:#FDE7F3;color:#B1006A">!</div><div>' +
        '<p class="t">Reply to ' + esc(w.name) + '</p><p class="w">' + (w.context ? esc(w.name) + ' asked about ' + esc(w.context) + '. ' : '') + esc(waitingLabel(w.t)) + '. A reply today keeps the lead warm.</p>' +
        '<a class="lok-btn" href="' + esc(mailto) + '">Reply by email →</a> <a class="lok-btn" style="background:#fff;color:#6002EE;border:1px solid #E5D4FD" href="/vendor-dashboard/leads">Open Leads →</a></div></div>';
    } else if (open.length) {
      var f = open[0];
      html += '<div class="lok-next"><div class="n">1</div><div>' +
        '<p class="t">' + esc(f.title) + '</p><p class="w">' + esc(f.why) + '</p>' +
        '<a class="lok-btn" href="' + esc(f.href) + '">' + esc(f.action) + ' →</a>' +
        (f.optional ? '<a href="#" class="lok-ns-skip" data-ck-skip="' + esc(f.key) + '">Not for me</a>' : '') + '</div></div>';
    } else {
      // All in place (F 2026-10-24: "there should be an x to hide that piece"): the card
      // can be hidden; it comes back by itself the moment something is open again or a
      // lead is waiting, since the flag only applies to this complete state.
      var hasAddr = !!(v.address && String(v.address).trim());
      // F 2026-11-22 (UX review finding 1): a live, complete storefront gets the
      // weekly 'This week, one thing' card above the numbers instead of this one.
      if (v.is_publish_ready === true) { root.style.display = 'none'; return true; }
      if (total && hasAddr && nsHidden(v.id)) { root.style.display = 'none'; return (v.is_publish_ready != null) ? !!v.is_publish_ready : true; }
      html += '<button type="button" class="lok-ns-x" data-ns-hide aria-label="Hide this card">✕</button>' +
        '<div class="lok-ns-done">Your storefront has everything shoppers look for. Fresh photos and a new listing now and then keep it that way.</div>';
    }
    if (total) {
      html += '<div class="lok-meter' + (open.length ? '' : ' ok') + '" role="img" aria-label="' + done.length + ' of ' + total + ' in place"><div style="width:' + Math.round(done.length / total * 100) + '%"></div></div>' +
        '<div class="lok-mline"><span>' + done.length + ' of ' + total + ' things shoppers look for are in place</span><a href="/vendor-dashboard/analytics">Full checkup →</a></div>';
    }
    if (open.length > 1) {
      html += '<ul class="lok-also">' + open.slice(1, 3).map(function (it) {
        return '<li>' + ICO.circle + '<span>' + esc(it.title) + '</span>' +
          (it.optional ? '<a href="#" class="lok-ns-skip" data-ck-skip="' + esc(it.key) + '">Not for me</a>' : '') +
          '<a href="' + esc(it.href) + '">' + esc(it.action) + ' →</a></li>';
      }).join('') + '</ul>';
    }
    root.style.display = '';
    root.innerHTML = html;
    var hx = root.querySelector('[data-ns-hide]');
    if (hx) hx.addEventListener('click', function () {
      try { localStorage.setItem(NS_HIDE_KEY + v.id, '1'); } catch (e) {}
      root.style.display = 'none';
    });
    // 'Not for me' (F 2026-10-24): skip an optional item, then repaint this card
    // from a fresh checkup (render() hands us the refresh).
    Array.prototype.slice.call(root.querySelectorAll('[data-ck-skip]')).forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var S = window.LokaliCheckupSkip;
        if (S && S.set) S.set(v.id, a.getAttribute('data-ck-skip'), true);
        if (typeof _nextRefresh === 'function') _nextRefresh();
      });
    });
    // #90 publish gate: the 'not public yet' / soft address note rides on top.
    var gCats = !!(v.categories_id && v.categories_id.length);
    var gLocs = !!(v.locations_id && v.locations_id.length);
    var gAddr = !!(v.address && String(v.address).trim());
    var gDesc = !!(v.business_description && String(v.business_description).trim());
    var gateReady = (v.is_publish_ready != null) ? !!v.is_publish_ready
                    : (!!v.business_name && gCats && gLocs && !!hasListing && gAddr && gDesc);
    renderGateBanner(root, gateReady, { name: !!v.business_name, cats: gCats, locs: gLocs, listing: !!hasListing, address: gAddr, desc: gDesc });
    return gateReady;
  }

  // ── Go live in 3 steps (done-check, F 2026-11-23 'Yes, build all') ──────
  // A storefront the gate still holds back sees ONLY what stands between it and
  // the Market, as three steps with one button for the next one (UX + Vendor
  // Success: the old note was six links in one sentence above a checklist step
  // the vendor often could not do yet). Same gate bits as renderGateBanner.
  // Returns null when this card does not apply (live, a lead waiting, or every
  // step already done while the gate is still closed: the old note covers that).
  var GL_CSS = [
    '.lok-gl h3{margin:0;font-size:18px;font-weight:800;color:#1A1829;}',
    '.lok-gl .lok-gl-sub{margin:4px 0 12px;font-size:13.5px;color:#4A4761;line-height:1.5;}',
    '.lok-gl-meter{height:6px;background:#E2D6FD;border-radius:99px;overflow:hidden;margin:0 0 14px;}',
    '.lok-gl-meter i{display:block;height:100%;background:#6002EE;border-radius:99px;}',
    '.lok-gl ol{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:12px;}',
    '.lok-gl li{display:grid;grid-template-columns:28px minmax(0,1fr);gap:10px;align-items:start;}',
    '.lok-gl .d{width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;background:#fff;color:#6002EE;border:1.5px solid #E2D6FD;box-sizing:border-box;}',
    '.lok-gl li.ok .d{background:#6002EE;color:#fff;border-color:#6002EE;}',
    '.lok-gl li b{display:block;font-size:14.5px;color:#1A1829;line-height:1.35;}',
    '.lok-gl li.ok b{color:#6E6987;text-decoration:line-through;font-weight:600;}',
    '.lok-gl li small{display:block;font-size:12.5px;color:#6E6987;line-height:1.45;margin-top:2px;}',
    '.lok-gl .lok-btn{display:flex;justify-content:center;width:100%;box-sizing:border-box;min-height:44px;font-size:14px;}'
  ].join('');
  function goLiveCard(root, v, hasListing, waiting) {
    if ((waiting || []).length) return null;
    var gCats = !!(v.categories_id && v.categories_id.length);
    var gLocs = !!(v.locations_id && v.locations_id.length);
    var gAddr = !!(v.address && String(v.address).trim());
    var gDesc = !!(v.business_description && String(v.business_description).trim());
    var ready = (v.is_publish_ready != null) ? !!v.is_publish_ready
                : (!!v.business_name && gCats && gLocs && !!hasListing && gAddr && gDesc);
    if (ready) return null;
    var PROF = '/vendor-dashboard/profile';
    var need1 = [];
    if (!v.business_name) need1.push('your business name');
    if (!gCats) need1.push('your category');
    if (!gLocs) need1.push('where you work');
    var steps = [
      { ok: !need1.length, t: 'Tell us about your business',
        s: need1.length ? 'Still needed: ' + need1.join(', ') : 'Name, category and where you work',
        href: PROF + '#lok-sec-business', act: 'Finish your business details' },
      { ok: !!hasListing, t: 'Add your first service or product',
        s: 'A photo, a name and a price is enough', href: '/vendor-dashboard/services', act: 'Add your first listing' },
      { ok: gDesc && gAddr, t: 'Write a few lines about you',
        s: (!gDesc ? 'Plus your business address, which customers never see' : 'Last thing: your business address. Customers never see it.'),
        href: PROF + (gDesc ? '#lok-sec-business' : '#lok-sec-about'), act: gDesc ? 'Add your business address' : 'Write about your business' }
    ];
    var doneN = steps.filter(function (x) { return x.ok; }).length;
    if (doneN === steps.length) return null;
    var next = steps.filter(function (x) { return !x.ok; })[0];
    if (!document.getElementById('lok-gl-css')) {
      var st = document.createElement('style'); st.id = 'lok-gl-css'; st.textContent = GL_CSS; document.head.appendChild(st);
    }
    root.className = 'lok-card accent lok-gl';
    root.style.cssText = '';
    root.style.display = '';
    root.innerHTML = '<h3>Go live in 3 steps</h3>' +
      '<p class="lok-gl-sub">Neighbors can find you on the Market once these are done.</p>' +
      '<div class="lok-gl-meter" role="img" aria-label="' + doneN + ' of 3 done"><i style="width:' + Math.max(6, Math.round(doneN / 3 * 100)) + '%"></i></div>' +
      '<ol>' + steps.map(function (x, i) {
        return '<li class="' + (x.ok ? 'ok' : '') + '"><span class="d" aria-hidden="true">' + (x.ok ? '\u2713' : (i + 1)) + '</span>' +
          '<div><b>' + esc(x.t) + (x.ok ? '<span class="lok-sr" style="position:absolute;left:-9999px"> (done)</span>' : '') + '</b><small>' + esc(x.s) + '</small></div></li>';
      }).join('') + '</ol>' +
      '<a class="lok-btn primary" href="' + esc(next.href) + '">' + esc(next.act) + ' \u2192</a>';
    return false;
  }

  // ── What happened: the last 8 human events + the month's busiest day ────
  var CONTACT_VERB = { call: 'tapped Call', sms: 'tapped Text', whatsapp: 'tapped WhatsApp', email: 'tapped Email', instagram: 'opened your Instagram', website: 'opened your website', linkedin: 'opened your LinkedIn' };
  var PAY_VERB = { venmo: 'tapped your Venmo', cashapp: 'tapped your Cash App', paypal: 'tapped your PayPal', zelle: 'copied your Zelle', buy_link: 'clicked Buy on a product', buy_lokali: 'started a Lokali checkout', booking_link: 'clicked Book now on a service', service_link: 'clicked Visit website on a service', other_pay: 'tapped your pay link' };
  var DOW = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var DOW3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function whenLabel(t) {
    var now = Date.now(), d = now - t;
    if (d < 60000) return 'just now';
    if (d < 3600000) return Math.floor(d / 60000) + 'm ago';
    if (d < DAY) return Math.floor(d / 3600000) + 'h ago';
    var a = new Date(now), b = new Date(t);
    var days = Math.round((Date.UTC(a.getFullYear(), a.getMonth(), a.getDate()) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / DAY);
    if (days <= 1) return 'Yesterday';
    if (days < 7) return DOW3[b.getDay()];
    return MON3[b.getMonth()] + ' ' + b.getDate();
  }
  function buildFeed(leadsData, reviews) {
    var L = leadsData || {}, items = [];
    (L.inquiries || []).forEach(function (r) { var t = tsOf(r.created_at); if (t) items.push({ t: t, kind: 'lead', ico: ICO.mail, html: '<b>New lead:</b> someone sent you a message' }); });
    (L.contacts || []).forEach(function (r) { var t = tsOf(r.created_at); if (t) items.push({ t: t, kind: 'lead', ico: ICO.phone, html: '<b>Someone ' + esc(CONTACT_VERB[r.event_type] || 'reached out') + '</b>' }); });
    (L.payment_clicks || []).forEach(function (r) { var t = tsOf(r.created_at); if (t) items.push({ t: t, kind: 'pay', ico: ICO.pay, html: '<b>Someone ' + esc(PAY_VERB[r.event_type] || 'tapped a pay link') + '</b>' }); });
    (reviews || []).forEach(function (r) {
      var t = tsOf(r.created_at); if (!t) return;
      var who = r.author_name ? esc(String(r.author_name).split(' ')[0]) : 'A customer';
      var rating = Number(r.rating);
      items.push({ t: t, kind: 'review', ico: ICO.star, html: '<b>' + who + ' left a review</b>' + (rating > 0 ? ' <span class="m">· ' + rating + (rating === 1 ? ' star' : ' stars') + '</span>' : '') });
    });
    // Busiest day of the last 30 days (needs at least 3 views to be a story).
    var byDay = {}, best = null, now = Date.now();
    (L.views || []).forEach(function (r) {
      var t = tsOf(r.created_at); if (!t || now - t > 30 * DAY) return;
      var d = new Date(t), k = d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
      byDay[k] = byDay[k] || { n: 0, t: new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12).getTime() };
      byDay[k].n++;
      if (!best || byDay[k].n > best.n) best = byDay[k];
    });
    if (best && best.n >= 3) items.push({ t: best.t, kind: 'view', ico: ICO.eye, html: '<b>Busiest day this month</b> <span class="m">· ' + best.n + ' views on ' + DOW[new Date(best.t).getDay()] + '</span>' });
    items.sort(function (a, b) { return b.t - a.t; });
    return items.slice(0, 8);
  }
  // Empty feed on a live storefront (F 2026-10-24): one thing the vendor can do
  // this week instead of a sentence about what will appear. Posting reaches the
  // people who already saved the storefront; sharing the link reaches the rest.
  function oneThingCard() {
    return '<div class="lok-ct"><h3>This week, one thing</h3><a href="/vendor-dashboard/followers">Followers →</a></div>' +
      '<div class="lok-next calm"><div class="n">' + ICO.horn + '</div><div>' +
        '<p class="t">Tell your followers where you will be</p>' +
        '<p class="w">A post shows on your storefront at once and goes out in the weekly email to everyone who saved you. It takes about thirty seconds.</p>' +
        '<a class="lok-btn" href="/vendor-dashboard/followers#post">Post an update →</a></div></div>' +
      '<ul class="lok-also"><li>' + ICO.circle + '<span>Send your link to three past customers</span><a href="#" data-quiet-copy>Copy link →</a></li></ul>';
  }
  // ── This week, one thing (F 2026-11-22, UX review finding 1; Fogg: a small
  // reason, a tiny action, the right moment, then celebrate). One action per
  // calendar week. Team review the same day (Clo, Vendor Success, Shopper Growth,
  // Head of Marketing; F 'No dates, build it'):
  //  - the week's task is picked on the first view of the week and REMEMBERED, so
  //    doing it shows 'Done' instead of swapping in a new chore;
  //  - any of the four done in the last 7 days shows 'Done' naming what they did;
  //  - fewer than 5 reviews: the review ask every other week; fewer than 3
  //    followers: sharing comes first on the other weeks;
  //  - 'Not this week' hides it and the feed shows its plain line, not the older
  //    October 'one thing' card. No dates in the words, ever.
  var WK_SKIP = 'lok_week_skip_v1:', WK_DONE = 'lok_week_done_v1:', WK_ASK = 'lok_week_ask_v1:', WK_PICK = 'lok_week_pick_v1:';
  var WEEK_STATE = null; // 'shown' | 'skipped' | null (renderFeed reads it)
  function isoWeek(d) {
    var t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    var day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
    var y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return { key: t.getUTCFullYear() + '-' + Math.ceil(((t - y0) / DAY + 1) / 7), n: Math.ceil(((t - y0) / DAY + 1) / 7) };
  }
  function newest(rows) { return Math.max.apply(null, [0].concat((rows || []).map(function (r) { return tsOf(r && r.created_at) || 0; }))); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, val) { try { localStorage.setItem(k, val); } catch (e) {} }
  var WEEK_MSG = 'Hi! I’m on Lokali now, where neighbors find local businesses. If you liked working with me, tap Follow on my page so you hear when I have something new: ';
  // 2026-12 redesign: the week's pick is computed here so the new home's lavender
  // card and the old card read the same remembered task (same storage keys).
  function weekState(v, services, products, x) {
    var wk = isoWeek(new Date()), sfx = v.id + ':' + wk.key;
    if (lsGet(WK_SKIP + sfx) === '1') return { skipped: true, sfx: sfx };
    var now = Date.now(), WEEK = 7 * DAY;
    var listings = [].concat(services || [], products || []).filter(function (l) { return l && l.is_active !== false; });
    var lastListing = newest(listings), lastPost = newest(x.posts), lastReview = newest(x.reviews);
    var nReviews = (x.reviews || []).length;
    var followers = x.followers && x.followers.ok && typeof x.followers.followers === 'number' ? x.followers.followers : null;
    var asked = lsGet(WK_ASK + sfx) === '1';
    var all = {
      post: { key: 'post', ok: true, done: lastPost > now - WEEK, ico: ICO.horn,
        t: 'Tell your followers what’s happening this week',
        w: 'Where you’ll be, what’s new, or when you have openings. It shows on your storefront and goes out in the weekly email to everyone who follows you.',
        a: 'Write a post', href: '/vendor-dashboard/followers#post', mins: 'About 2 minutes', did: 'You wrote a post' },
      share: { key: 'share', ok: true, done: lsGet(WK_DONE + sfx) === '1', ico: ICO.copy,
        t: 'Share your page with one customer',
        w: 'People who already know your work are the best ones to pass it to a neighbor.',
        a: 'Copy a message with your link', copy: true, mins: 'About 1 minute', did: 'You shared your page' },
      listing: { key: 'listing', ok: listings.length < 3 || lastListing < now - 30 * DAY, done: lastListing > now - WEEK, ico: ICO.plus,
        t: 'Add something new',
        w: 'A new service or product gives neighbors a reason to look again.',
        a: 'Add a listing', href: '/vendor-dashboard/services', mins: 'About 5 minutes', did: 'You added a listing' },
      review: { key: 'review', ok: nReviews < 5 || lastReview < now - 60 * DAY, done: asked || lastReview > now - WEEK, ico: ICO.star,
        t: 'Ask one happy customer for a review',
        w: 'A kind word from a real customer helps a neighbor decide to reach out. Ask someone you just helped. It’s the easiest yes.',
        tip: 'Try: “Thank you! If you have a minute, a short review on my Lokali page helps the next neighbor find me.”',
        a: 'See how to ask', href: '/vendor-resources/review-link-guide', ask: true, mins: 'About 2 minutes',
        did: asked ? 'You asked for a review' : 'A new review came in' }
    };
    // The week's pick, remembered so the card never trades a finished task for a new one.
    var pick = all[lsGet(WK_PICK + sfx)] || null;
    if (!pick) {
      var others = ['post', 'share', 'listing'].map(function (k) { return all[k]; }).filter(function (it) { return it.ok; });
      if (nReviews >= 5 && all.review.ok) others.push(all.review);
      if (all.review.ok && nReviews < 5 && wk.n % 2 === 0) pick = all.review;
      else if (followers !== null && followers < 3) pick = all.share;
      else pick = others[Math.floor(wk.n / 2) % others.length] || all.review;
      lsSet(WK_PICK + sfx, pick.key);
    }
    // Anything from the list done in the last 7 days counts: say what they did.
    var doneIt = pick.done ? pick : ['post', 'share', 'listing', 'review'].map(function (k) { return all[k]; }).filter(function (it) { return it.done; })[0];
    return { skipped: false, sfx: sfx, pick: pick, doneIt: doneIt };
  }
  function weekCard(v, services, products, x) {
    var old = document.getElementById('lok-week'); if (old && old.parentNode) old.parentNode.removeChild(old);
    // renderTiles() renames the Webflow .div-block-41 to .lok-kpis, so look for both.
    var box = document.querySelector('.lok-kpis') || document.querySelector('.div-block-41');
    if (!v || !box || !box.parentNode) return;
    var ws = weekState(v, services, products, x);
    if (ws.skipped) { WEEK_STATE = 'skipped'; return; }
    var sfx = ws.sfx, pick = ws.pick, doneIt = ws.doneIt;
    var card = el('div', 'lok-card'); card.id = 'lok-week';
    var html = '<div class="lok-ct"><h3>This week, one thing</h3>' + (doneIt ? '' : '<span class="lok-pill">' + esc(pick.mins) + '</span>') + '</div>';
    if (doneIt) {
      html += '<div class="lok-next done"><div class="n">✓</div><div><p class="t">Done for this week. Nice work, neighbor.</p>' +
        '<p class="w">' + esc(doneIt.did) + '. That’s the whole list. Next week’s one thing shows up here on Monday.</p></div></div>';
    } else {
      html += '<div class="lok-next"><div class="n">' + pick.ico + '</div><div>' +
        '<p class="t">' + esc(pick.t) + '</p><p class="w">' + esc(pick.w) + '</p>' +
        (pick.tip ? '<p class="w lok-week-tip">' + esc(pick.tip) + '</p>' : '') +
        // quick fixes 2026-11-23: the week's action is the page's one filled button
        (pick.copy ? '<a class="lok-btn primary" href="#" data-week-copy>' + esc(pick.a) + ' →</a>'
                   : '<a class="lok-btn primary" href="' + esc(pick.href) + '"' + (pick.ask ? ' data-week-ask' : '') + '>' + esc(pick.a) + ' →</a>') +
        '<a href="#" class="lok-ns-skip" data-week-skip>Not this week</a></div></div>';
    }
    card.innerHTML = html;
    box.parentNode.insertBefore(card, box);
    WEEK_STATE = 'shown';
    var sk = card.querySelector('[data-week-skip]');
    if (sk) sk.addEventListener('click', function (e) {
      e.preventDefault();
      lsSet(WK_SKIP + sfx, '1'); WEEK_STATE = 'skipped';
      if (card.parentNode) card.parentNode.removeChild(card);
    });
    var ak = card.querySelector('[data-week-ask]');
    if (ak) ak.addEventListener('click', function () { lsSet(WK_ASK + sfx, '1'); }); // follows the link as normal
    var cp = card.querySelector('[data-week-copy]');
    if (cp) cp.addEventListener('click', function (e) {
      e.preventDefault();
      // Same tokenized ?via= URL as the header's Copy link, so landings still count.
      var url = (SHARE_REF && SHARE_REF.url) || publicListingUrl(v);
      copyToClipboard(WEEK_MSG + url).then(function (ok) { if (ok) flashCopied(cp); });
      lsSet(WK_DONE + sfx, '1');
    });
  }
  function renderFeed(leadsData, reviews, gateReady, paidPlan, quiet) {
    var strength = document.querySelector('[data-listing-strength]');
    var host = strength && strength.parentNode; // Webflow's .div-block-182 embed wrapper
    if (!host || !host.parentNode) return;
    var cols = document.getElementById('lok-cols');
    if (!cols) {
      cols = el('div'); cols.id = 'lok-cols';
      host.parentNode.insertBefore(cols, host);
      cols.appendChild(host);
      host.style.margin = '0';
    }
    // Quiet week placement (mockup, F 2026-10-24). Desktop: the one-line row spans
    // the grid above the two cards. Phone: the row and the 'one thing' card go
    // right after the next-step card, INSIDE the embed wrapper, because that
    // wrapper (host) also carries the quick actions and the milestone cards, so
    // the grid's first cell is next step + quick actions + milestones as one block.
    var qrow = document.querySelector('.lok-kpis.quiet');
    var mqPhone = window.matchMedia ? window.matchMedia('(max-width:900px)') : null;
    function placeQuiet() {
      var fc = document.getElementById('lok-feed-card');
      if (!quiet || !qrow || !fc) return;
      if (mqPhone && mqPhone.matches) {
        strength.parentNode.insertBefore(qrow, strength.nextSibling);
        strength.parentNode.insertBefore(fc, qrow.nextSibling);
        qrow.classList.add('lok-inline'); fc.classList.add('lok-inline');
      } else {
        if (qrow.parentNode !== cols) cols.insertBefore(qrow, cols.firstChild);
        if (fc.parentNode !== cols) cols.appendChild(fc);
        qrow.classList.remove('lok-inline'); fc.classList.remove('lok-inline');
      }
    }
    // One-page changes 2026-11-23 (team review, F 'Build all four'): on phones the
    // grid is one column, so 'What happened' sat under next step, quick actions and
    // the grants. It now goes right above that block (under the weekly card and the
    // numbers); desktop keeps the two columns. The quiet week keeps its own placement.
    function placeFeedPhone() {
      var fc = document.getElementById('lok-feed-card');
      if (quiet || !fc) return;
      if (mqPhone && mqPhone.matches) {
        if (fc.nextSibling !== cols) cols.parentNode.insertBefore(fc, cols);
        fc.classList.add('lok-inline');
      } else if (fc.parentNode !== cols) {
        cols.appendChild(fc); fc.classList.remove('lok-inline');
      }
    }
    if (!quiet && mqPhone && !mqPhone.__lokFeed) {
      mqPhone.__lokFeed = true;
      if (mqPhone.addEventListener) mqPhone.addEventListener('change', placeFeedPhone);
      else if (mqPhone.addListener) mqPhone.addListener(placeFeedPhone);
    }
    if (quiet && mqPhone && !mqPhone.__lokQuiet) {
      mqPhone.__lokQuiet = true;
      if (mqPhone.addEventListener) mqPhone.addEventListener('change', placeQuiet);
      else if (mqPhone.addListener) mqPhone.addListener(placeQuiet);
    }
    var card = document.getElementById('lok-feed-card');
    if (!card) { card = el('div', 'lok-card'); card.id = 'lok-feed-card'; cols.appendChild(card); }
    var items = buildFeed(leadsData, reviews);
    var html = '<div class="lok-ct"><h3>What happened</h3><a href="/vendor-dashboard/leads">All leads →</a></div>';
    if (items.length) {
      html += '<ul class="lok-feed">' + items.map(function (it) {
        return '<li><span class="lok-fi ' + it.kind + '">' + it.ico + '</span><p class="lok-ft">' + it.html + '</p><span class="lok-fw">' + whenLabel(it.t) + '</span></li>';
      }).join('') + '</ul>';
    } else if (gateReady) {
      html = (document.getElementById('lok-week') || WEEK_STATE === 'skipped')
        ? '<div class="lok-ct"><h3>What happened</h3><a href="/vendor-dashboard/leads">All leads \u2192</a></div><div class="lok-feed-empty">Views, messages, taps and reviews show up here as they happen.</div>'
        : oneThingCard();
    } else {
      // Done-check 2026-11-23: nothing can have happened before the storefront is
      // public, so the empty card stays out of the way of the Go live steps.
      card.style.display = 'none';
      return;
    }
    card.style.display = '';
    card.innerHTML = html;
    placeQuiet();
    placeFeedPhone();
    var qc = card.querySelector('[data-quiet-copy]');
    if (qc) qc.addEventListener('click', function (e) {
      e.preventDefault();
      // Same path as the header's Copy link: the hidden Webflow #share-copy-link
      // carries the tokenized ?via= share URL, so attribution survives.
      var hidden = document.getElementById('share-copy-link');
      if (hidden) hidden.click();
      flashCopied(qc);
    });
    // The Free-tier share teaser (lokali-share.js) used to sit in the share
    // card; keep its mount alive under the feed so the nudge still renders.
    // lokali-share.js gates it with isPaidTier(vendor row), and the vendor row
    // carries no plan field, so PAID vendors saw 'Upgrade to Pro' too (latent
    // since the card existed; F's Featured account, 2026-09-17). Plan truth is
    // billing: on a paid plan the mount is removed, so nothing can render into it.
    var teaser = document.getElementById('lokali-share-teaser');
    if (teaser) {
      if (paidPlan) teaser.parentNode.removeChild(teaser);
      else card.appendChild(teaser);
    }
  }

  // ── Quick actions: re-cut by how often a vendor actually does them ───────
  function qaCard(id, href, ico, label, sub) {
    var a = document.getElementById(id); if (!a) return;
    a.setAttribute('href', href); a.removeAttribute('target'); a.removeAttribute('rel');
    var img = a.querySelector('img'); if (img) img.style.display = 'none';
    if (!a.querySelector('.lok-qa-ic')) a.insertBefore(el('span', 'lok-qa-ic', ico), a.firstChild);
    var l = a.querySelector('.text-block-99'); if (l) l.textContent = label;
    var s2 = a.querySelector('.text-block-100'); if (s2) s2.textContent = sub;
  }
  function renderQuickActions(services, products, leadsData) {
    var sCount = services.filter(function (s) { return !!s.is_active; }).length;
    var pCount = products.filter(function (p) { return !!p.is_active; }).length;
    var unread = (leadsData && leadsData.totals && leadsData.totals.unread) || 0;
    qaCard('qa-services', '/vendor-dashboard/services', ICO.plus, 'Add a service', sCount + (sCount === 1 ? ' active service' : ' active services'));
    qaCard('qa-products', '/vendor-dashboard/products', ICO.plus, 'Add a product', pCount + (pCount === 1 ? ' active product' : ' active products'));
    // Slot three (F 2026-10-24): 'Reply to leads' only while a lead is unread (the
    // sidebar badge and the Leads tile already carry the count); otherwise the
    // slot is the one weekly action that reaches people, a post to followers.
    if (unread) qaCard('qa-settings', '/vendor-dashboard/leads', ICO.mail, 'Reply to leads', unread + ' unread');
    else qaCard('qa-settings', '/vendor-dashboard/followers#post', ICO.horn, 'Post an update', 'Reaches people who saved you');
    qaCard('qa-preview', '/vendor-dashboard/marketing', ICO.qr, 'Marketing', 'Link, caption, printable code');
    var share = document.querySelector('.div-block-43'); if (share) share.style.display = 'none';
  }
  // Where the standing cards (milestones, referrals, home-screen) mount now:
  // after the quick actions, so the first screen holds status / tiles /
  // next step / feed. Celebration moments still ride above the two columns.
  function homeBottomAnchor() {
    return document.querySelector('.div-block-168') || document.getElementById('lok-cols') || document.querySelector('[data-listing-strength]');
  }
  function homeTopAnchor() {
    return document.getElementById('lok-cols') || document.querySelector('[data-listing-strength]');
  }

  // ── Vendor gamification: milestones + referrals ────────────────────────────
  // Data: LokaliSupabaseAPI.vendorGamification (patch_vendor_gamification.sql).
  // Best-effort everywhere: if the RPCs/table aren't live yet (SQL-before-tag
  // window) or the client is an older cached copy, the dashboard renders
  // exactly as before — these cards simply don't mount.
  var GAM_CSS = [
    '.lok-gam-card{font-family:"Plus Jakarta Sans",-apple-system,sans-serif;background:#fff;border:.5px solid #EEEDF6;border-radius:12px;padding:1.5rem;margin:0 0 16px;color:#1A1829;}',
    '.lok-gam-eyebrow{font-size:11px;line-height:1.45;font-weight:700;color:#6002EE;text-transform:uppercase;letter-spacing:.08em;margin-bottom:4px;}',
    '.lok-gam-title{font-size:17px;font-weight:700;letter-spacing:-.2px;}',
    '.lok-gam-sub{font-size:13px;color:#4A4761;margin-top:4px;line-height:1.5;}',
    '.lok-gam-list{margin-top:1.25rem;padding-top:.25rem;border-top:.5px solid #EEEDF6;}',
    '.lok-gam-row{display:flex;align-items:center;gap:12px;padding:11px 0;border-bottom:.5px solid #EEEDF6;}',
    '.lok-gam-row:last-child{border-bottom:none;padding-bottom:2px;}',
    '.lok-gam-check{width:22px;height:22px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;}',
    '.lok-gam-check.done{background:#F3EBFF;color:#6002EE;}',
    '.lok-gam-check.todo{border:1.5px dashed #C8C6D8;}',
    // line-height 1.5 throughout — these inherit the page's 26px line-height,
    // which reads far too airy on 11.5-13px text (Francesca 2026-08-13).
    '.lok-gam-name{font-size:13px;font-weight:500;line-height:1.5;}',
    '.lok-gam-row.upcoming .lok-gam-name{color:#6E6A85;font-weight:400;}',
    '.lok-gam-detail{font-size:12px;color:#6E6A85;margin-top:1px;line-height:1.5;}',
    '.lok-gam-date{font-size:12px;color:#6E6A85;flex-shrink:0;text-align:right;min-width:52px;line-height:1.5;}',
    '.lok-gam-pill{font-size:10.5px;font-weight:700;border-radius:100px;padding:2px 8px;flex-shrink:0;white-space:nowrap;}',
    '.lok-gam-pill.green{background:#EAFAF2;color:#1D6A45;}',
    '.lok-gam-pill.grey{background:#EEEDF6;color:#6E6A85;}',
    '.lok-gam-moment{font-family:"Plus Jakarta Sans",-apple-system,sans-serif;background:linear-gradient(135deg,#F3EBFF 0%,#fff 65%);border:.5px solid #E5D4FD;border-radius:12px;padding:1.5rem;margin:0 0 16px;display:flex;gap:14px;align-items:flex-start;color:#1A1829;}',
    '.lok-gam-moment-ico{width:44px;height:44px;border-radius:50%;flex-shrink:0;background:#6002EE;color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(96,2,238,.25);}',
    '.lok-gam-moment-title{font-size:16px;font-weight:700;}',
    '.lok-gam-moment-sub{font-size:13px;color:#4A4761;margin-top:4px;line-height:1.5;}',
    '.lok-gam-actions{display:flex;gap:8px;margin-top:12px;}',
    '.lok-gam-btn{font-family:inherit;font-size:12.5px;font-weight:600;color:#fff;background:#6002EE;border:none;border-radius:8px;padding:8px 16px;cursor:pointer;text-decoration:none;display:inline-block;}',
    '.lok-gam-btn:hover{opacity:.9;}',
    '.lok-gam-ghost{font-family:inherit;font-size:12.5px;font-weight:500;color:#6E6A85;background:none;border:none;padding:8px 10px;cursor:pointer;}',
    '.lok-gam-ghost:hover{color:#4A4761;}',
    // Share-your-profile card polish (Francesca 2026-08-13): the Webflow
    // "Copy link" pill carried a stray 20px left margin (misaligned with the
    // Share Profile button below it), and the Share button was oversized —
    // 12px+5px double padding stacking to a 60px-tall button with 14px text
    // next to the pill's 12px. Align edges, one text size, slimmer button.
    '#share-copy-link{margin-left:0 !important;font-size:13px;line-height:1.5;}',
    '#share-copy-link .text-block-97{font-size:13px;line-height:1.5;}',
    '#share-profile-btn{padding:9px 16px !important;align-items:center;}',
    '#share-profile-btn .share{font-size:13px;line-height:1.5;padding:5px 0 5px 4px;}'
  ].join('');

  var GAM_CHECK = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

  // Fixed set of five (handoff §4 — names verbatim). `moment` = celebration
  // card copy; the first-inquiry strings are the handoff's exact copy block.
  var GAM_MILESTONES = [
    { key: 'first_save', name: 'First follower', locked: 'Unlocks when a shopper follows you',
      done: 'A shopper followed your storefront',
      moment: { title: 'You have your first follower', sub: 'Your first follower is in! They will hear about your posts in the weekly email. Followers often turn into leads.', cta: null } },
    { key: 'first_inquiry', name: 'First lead', locked: 'Unlocks when a customer reaches out',
      done: 'A customer reached out about your services',
      moment: { title: 'Someone just found you', sub: 'Your first lead is in! A reply within a day makes a great first impression.', cta: { label: 'View lead', href: '/vendor-dashboard/leads' } } },
    { key: 'first_100_views', name: 'First 100 views', locked: 'Unlocks when your listing reaches 100 views',
      done: 'Your listing reached 100 views',
      moment: { title: '100 views and counting', sub: 'Your listing just passed 100 views. Shoppers are finding you.', cta: null } },
    { key: 'first_review', name: 'First review', locked: 'Unlocks when a customer reviews you',
      done: 'A customer reviewed your business',
      moment: { title: 'Your first review is in', sub: 'A customer took the time to write about your business. That’s the kind of proof no ad can buy.', cta: null } },
    { key: 'first_share', name: 'First customer share', locked: 'Unlocks when someone shares your listing',
      done: 'A customer shared your listing',
      moment: { title: 'Someone passed your name along', sub: 'A customer liked your storefront enough to share it. Word of mouth is officially working.', cta: null } }
  ];

  function gamStyles() {
    if (document.getElementById('lok-gam-styles')) return;
    var s = document.createElement('style'); s.id = 'lok-gam-styles'; s.textContent = GAM_CSS;
    document.head.appendChild(s);
  }
  function gamDate(iso) {
    var t = Date.parse(iso);
    if (isNaN(t)) return '';
    return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
  function gamEsc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  // Claim a stashed ?ref= code (lokali-auth-nav.js wrote it on the landing
  // page). All validation is server-side; the stash is cleared only once the
  // RPC actually answers, so a pre-SQL 404 retries on a later visit.
  function gamClaimReferral(SB) {
    var raw = null;
    try { raw = localStorage.getItem('lokali_vendor_ref'); } catch (e) {}
    if (!raw) return Promise.resolve();
    var stash = null;
    try { stash = JSON.parse(raw); } catch (e) {}
    if (!stash || !stash.code || (stash.exp && stash.exp < Date.now())) {
      try { localStorage.removeItem('lokali_vendor_ref'); } catch (e) {}
      return Promise.resolve();
    }
    return SB.vendorGamification.claimReferral(stash.code).then(function (res) {
      if (res && !res.error) {
        try { localStorage.removeItem('lokali_vendor_ref'); } catch (e) {}
      }
    }).catch(function () {});
  }

  function gamCelebration(earned) {
    // Newest undismissed milestone reached within 7 days — one card max.
    var DAY7 = 7 * 24 * 60 * 60 * 1000;
    var pick = null;
    earned.forEach(function (m) {
      if (m.dismissed_at) return;
      var t = Date.parse(m.reached_at);
      if (isNaN(t) || (Date.now() - t) > DAY7) return;
      if (!pick || t > Date.parse(pick.reached_at)) pick = m;
    });
    if (!pick) return null;
    var meta = null;
    GAM_MILESTONES.forEach(function (d) { if (d.key === pick.milestone) meta = d; });
    if (!meta) return null;

    var card = document.createElement('div');
    card.className = 'lok-gam-moment';
    card.innerHTML =
      '<div class="lok-gam-moment-ico"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg></div>' +
      '<div><div class="lok-gam-moment-title">' + gamEsc(meta.moment.title) + '</div>' +
      '<div class="lok-gam-moment-sub">' + gamEsc(meta.moment.sub) + '</div>' +
      '<div class="lok-gam-actions">' +
        (meta.moment.cta ? '<a class="lok-gam-btn" href="' + meta.moment.cta.href + '">' + gamEsc(meta.moment.cta.label) + '</a>' : '') +
        '<button type="button" class="lok-gam-ghost" data-gam-dismiss>Not now</button>' +
      '</div></div>';
    card.querySelector('[data-gam-dismiss]').addEventListener('click', function () {
      if (card.parentNode) card.parentNode.removeChild(card);
      var SB = window.LokaliSupabaseAPI;
      if (SB && SB.vendorGamification) SB.vendorGamification.dismissMilestone(pick.milestone);
    });
    return card;
  }

  // All five reached (F 2026-11-21: "Can I get rid of the milestones section
  // especially since it's all filled out"): the complete card carries an x, the
  // same control as the all-in-place 'Your next step' card. Hidden per
  // storefront in the browser; nothing new can land on a finished list, so it
  // stays hidden. Below five the card always shows.
  var GAM_HIDE_KEY = 'lok_gam_hide_v1:';
  function gamHidden(vendorId) { try { return localStorage.getItem(GAM_HIDE_KEY + vendorId) === '1'; } catch (e) { return false; } }

  function gamMilestonesCard(rows, vendorId) {
    var byKey = {};
    (rows || []).forEach(function (m) { byKey[m.milestone] = m; });
    var earnedCount = 0;
    GAM_MILESTONES.forEach(function (d) { if (byKey[d.key]) earnedCount++; });

    var COUNT_WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five'];
    var sub = earnedCount === 5
      ? 'Five for five: every early milestone, reached. These are yours to see.'
      : earnedCount === 0
        ? 'Every business starts at zero. These unlock as customers find you. Only you can see them.'
        : COUNT_WORDS[earnedCount] + ' down. These are yours to see, a record of your business taking root on Lokali.';

    var complete = earnedCount === GAM_MILESTONES.length;
    if (complete && vendorId != null && gamHidden(vendorId)) return null;

    // Nothing reached yet (F 2026-10-24): one line, the next milestone named, the
    // five rows behind a tap. The full card returns with the first milestone.
    var folded = earnedCount === 0;
    var card = document.createElement('div');
    card.className = 'lok-gam-card' + (folded ? ' lok-gam-fold' : '');
    var html = folded
      ? '<div class="lok-gam-title">Milestones</div>' +
        '<div class="lok-gam-sub">0 of 5 reached. ' + GAM_MILESTONES[0].name + ' is the next one.</div>' +
        '<button type="button" data-gam-fold aria-expanded="false">See all five</button>'
      : (complete && vendorId != null ? '<button type="button" class="lok-ns-x" data-gam-hide aria-label="Hide Milestones">✕</button>' : '') +
        '<div class="lok-gam-eyebrow">Your journey</div>' +
        '<div class="lok-gam-title">Milestones</div>' +
        '<div class="lok-gam-sub">' + sub + '</div>';
    html += '<div class="lok-gam-list">';
    GAM_MILESTONES.forEach(function (d) {
      var m = byKey[d.key];
      html +=
        '<div class="lok-gam-row' + (m ? '' : ' upcoming') + '">' +
          '<div class="lok-gam-check ' + (m ? 'done' : 'todo') + '">' + (m ? GAM_CHECK : '') + '</div>' +
          '<div style="flex:1;min-width:0;"><div class="lok-gam-name">' + d.name + '</div>' +
          '<div class="lok-gam-detail">' + (m ? d.done : d.locked) + '</div></div>' +
          '<div class="lok-gam-date">' + (m ? gamDate(m.reached_at) : '') + '</div>' +
        '</div>';
    });
    html += '</div>';
    card.innerHTML = html;
    var hide = card.querySelector('[data-gam-hide]');
    if (hide) {
      card.style.position = 'relative';
      hide.addEventListener('click', function () {
        try { localStorage.setItem(GAM_HIDE_KEY + vendorId, '1'); } catch (e) {}
        if (card.parentNode) card.parentNode.removeChild(card);
      });
    }
    var fold = card.querySelector('[data-gam-fold]');
    if (fold) fold.addEventListener('click', function () {
      var open = card.classList.toggle('open');
      fold.setAttribute('aria-expanded', open ? 'true' : 'false');
      fold.textContent = open ? 'Hide' : 'See all five';
    });
    return card;
  }

  // The home's 'Bring your neighbors' referral card left on 2026-10-24 (F): the
  // Marketing page carries the same card, and no referral was ever claimed from
  // here. Claiming a stashed ?ref= code still happens below.
  function renderGamification(vendorId) {
    var SB = window.LokaliSupabaseAPI;
    if (!SB || !SB.vendorGamification) return;
    var anchor = homeBottomAnchor(), top = homeTopAnchor();
    if (!anchor || !anchor.parentNode) return;
    if (document.querySelector('[data-gam-mounted]')) return;

    gamClaimReferral(SB).then(function () {
      return SB.vendorGamification.milestones();
    }).then(function (msRes) {
      gamStyles();
      var wrap = document.createElement('div');
      wrap.setAttribute('data-gam-mounted', '');

      var rows = (msRes && !msRes.error && msRes.data) || null;
      if (rows) {
        var moment = gamCelebration(rows);
        // Celebration rides ABOVE the listing-strength card; the milestones
        // card mounts right after the quick actions.
        if (moment && top && top.parentNode) top.parentNode.insertBefore(moment, top);
        var msCard = gamMilestonesCard(rows, vendorId);
        if (msCard) wrap.appendChild(msCard);
      }
      if (wrap.children.length) {
        anchor.parentNode.insertBefore(wrap, anchor.nextSibling);
      }
    }).catch(function () {});
  }

  // ── Add Lokali to your home screen (F 2026-09-13: "people keep asking if I
  // have an app"). The site is installable (manifest + pass-through service
  // worker served by the Cloudflare Worker, head tags in Site Settings); this
  // card tells phone users how to install it. Mounts on the dashboard home
  // only, right after the listing-strength card, and only when:
  //   - the device has a coarse pointer (a phone or tablet, not a laptop);
  //   - the page is NOT already running from the home screen;
  //   - the vendor has not dismissed it in the last 30 days.
  // iOS: step copy (Share, then Add to Home Screen; Safari and Chrome 16.4+).
  // Android/Chrome: the card waits for the browser's beforeinstallprompt and
  // renders a one-tap "Add to home screen" button; browsers that never fire
  // it (Firefox, Samsung Internet) get no card rather than a guess.
  var A2HS_KEY = 'lokali_a2hs_dismissed';
  var A2HS_SNOOZE_MS = 30 * 24 * 60 * 60 * 1000;
  var a2hsPrompt = null;
  var a2hsMounted = false;
  // ── Take payments in one tap (F 2026-12-06 'Build the take payments home screen card';
  // drawing: docs/design/take-payment-home-screen-2026-12/dashboard-phone-calm.png).
  // A storefront with card payments ON gets this card at the TOP of the home page in
  // place of the plain home-screen card: the icon it adds opens the Take a payment
  // screen directly (F 2026-12-06 'Make it to take a payment screen direct'). Same gates as the plain card (phone, not already inside the
  // app, not closed in the last 30 days), with its own close key so a vendor who closed
  // the plain card still sees this once.
  // How the icon opens Take a payment: whenever this page runs FROM the home-screen icon, it
  // asks vendor_checkout_live and sets localStorage lok_icon_orders = '1' (cards on) or
  // removes it (cards off). A few lines in the site HEAD code send an icon launch of
  // '/' (start_url /?src=homescreen) to /vendor-dashboard/orders?take=1 when that flag is set
  // AND a login is stored. Shoppers never get the flag, so their icon opens the homepage.
  // iPhone: the icon keeps its own storage, so the flag is set the first time the vendor
  // logs in from the icon (step 4 of the card). Android shares storage: set on install.
  // Two icons (F 2026-12-06 'Build it now', after the pink-L drawing): inside the icon the
  // vendor picks what THIS icon opens (lok_icon_choice = 'take' | 'dash'); the flag the head
  // code reads becomes '1' (Take a payment) or 'dash' (My dashboard). iPhone icons keep their
  // own storage, so each icon keeps its own choice. A second, pink "Lokali Pay" icon comes from
  // the Safari card's pink switch (or ?payicon=1): it swaps the apple-touch-icon to the pink L
  // (the logo's last L, #EE0290), names it Lokali Pay, drops the manifest link so the iPhone
  // keeps this page's address as the icon's start (?icon=pay), and the head code then stores
  // 'take' for that icon on its first launch. Android allows one icon: its press-and-hold menu
  // (manifest shortcuts, served by the Worker) offers Take a payment and the dashboard.
  var TAKE_KEY = 'lokali_a2hs_take_dismissed';
  var ICON_ORDERS_KEY = 'lok_icon_orders';
  var ICON_CHOICE_KEY = 'lok_icon_choice';
  var PAY_ICON_URL = (function () {
    var file = 'lokali-pay-icon-180.png';
    try {
      var s = document.currentScript && document.currentScript.src;
      if (s && /\/scripts\/lokali-dashboard-page(\.min)?\.js/.test(s)) return s.replace(/\/scripts\/lokali-dashboard-page.*$/, '/assets/' + file);
    } catch (e) {}
    return 'https://cdn.jsdelivr.net/gh/franchi17/lokali-webflow-scripts@main/assets/' + file;
  })();
  var a2hsV = null, a2hsLive = null, a2hsChecking = false, iconOrdersDone = false;
  var wantPayIcon = false;
  try { wantPayIcon = new URLSearchParams(window.location.search).get('payicon') === '1'; } catch (e) {}
  function iconChoice() {
    try { var c = localStorage.getItem(ICON_CHOICE_KEY); return (c === 'dash' || c === 'take') ? c : ''; } catch (e) { return ''; }
  }
  function writeIconFlag(live) {
    try {
      if (!live) localStorage.removeItem(ICON_ORDERS_KEY);
      else localStorage.setItem(ICON_ORDERS_KEY, iconChoice() === 'dash' ? 'dash' : '1');
    } catch (e) {}
  }
  function checkoutLive(v) {
    var c = window.LokaliSupabase;
    if (!v || v.id == null || !c || typeof c.rpc !== 'function') return Promise.resolve(false);
    return Promise.resolve(c.rpc('vendor_checkout_live', { p_vendors_id: v.id }))
      .then(function (r) { return !!(r && !r.error && r.data === true); })
      .catch(function () { return false; });
  }
  function rememberIconOrders() {
    if (iconOrdersDone || !a2hsV) return;
    iconOrdersDone = true;
    checkoutLive(a2hsV).then(function (live) {
      a2hsLive = live;
      writeIconFlag(live);
      if (live) renderIconChoice();
    });
  }

  // Inside the icon only, card payments on: "This Lokali icon opens: Take a payment / My dashboard".
  function renderIconChoice() {
    var top = homeTopAnchor();
    if (!top || !top.parentNode || document.querySelector('[data-icon-choice]')) return;
    takeStyles();
    var ua = navigator.userAgent || '';
    var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var cur = iconChoice() === 'dash' ? 'dash' : 'take';
    var opt = function (val, label) {
      return '<label class="lok-ths-opt"><input type="radio" name="lok-icon-opens" value="' + val + '"' + (cur === val ? ' checked' : '') + '><span>' + label + '</span></label>';
    };
    var more = isIOS
      ? '<button type="button" class="lok-ths-more" data-ic-more aria-expanded="false" aria-controls="lok-ic-pay">Want two icons? Add a pink Lokali Pay icon</button>' +
        '<div id="lok-ic-pay" data-ic-pay hidden><p class="lok-ths-sub" style="margin-top:8px;">Each icon remembers its own choice. Copy this link, open it in <b>Safari</b>, and follow the steps there. You\'ll log in once in the new icon.</p>' +
        '<button type="button" class="lok-ths-btn" data-ic-copy>Copy link</button></div>'
      : '<p class="lok-ths-sub" style="margin-top:10px;">Tip: press and hold the Lokali icon to open either one.</p>';
    var card = document.createElement('div');
    card.className = 'lok-ths';
    card.setAttribute('data-icon-choice', '');
    card.innerHTML =
      '<fieldset class="lok-ths-set"><legend class="lok-ths-title">This Lokali icon opens</legend>' +
        '<div class="lok-ths-opts">' + opt('take', 'Take a payment') + opt('dash', 'My dashboard') + '</div></fieldset>' +
      '<p class="lok-ths-saved" data-ic-saved aria-live="polite"></p>' + more;
    var saved = card.querySelector('[data-ic-saved]');
    Array.prototype.forEach.call(card.querySelectorAll('input[name="lok-icon-opens"]'), function (r) {
      r.addEventListener('change', function () {
        if (!r.checked) return;
        try { localStorage.setItem(ICON_CHOICE_KEY, r.value); } catch (e) {}
        writeIconFlag(true);
        saved.textContent = 'Saved. Next time you tap this icon it opens ' + (r.value === 'dash' ? 'your dashboard.' : 'Take a payment.');
      });
    });
    var mb = card.querySelector('[data-ic-more]');
    if (mb) mb.addEventListener('click', function () {
      var box = card.querySelector('[data-ic-pay]');
      box.hidden = !box.hidden;
      mb.setAttribute('aria-expanded', box.hidden ? 'false' : 'true');
    });
    var cp = card.querySelector('[data-ic-copy]');
    if (cp) cp.addEventListener('click', function () {
      var link = window.location.origin + '/vendor-dashboard/dashboard?payicon=1';
      var done = function () { cp.textContent = 'Link copied'; };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, function () { window.prompt('Copy this link:', link); });
        else window.prompt('Copy this link:', link);
      } catch (e) { window.prompt('Copy this link:', link); }
    });
    top.parentNode.insertBefore(card, top);
  }

  // Safari only: turn the icon this page would add into the pink "Lokali Pay" one.
  function usePayIcon() {
    try {
      var links = document.querySelectorAll('link[rel="apple-touch-icon"],link[rel="apple-touch-icon-precomposed"]');
      if (!links.length) { var l = document.createElement('link'); l.rel = 'apple-touch-icon'; document.head.appendChild(l); links = [l]; }
      Array.prototype.forEach.call(links, function (l) { l.href = PAY_ICON_URL; l.setAttribute('sizes', '180x180'); });
      var m = document.querySelector('meta[name="apple-mobile-web-app-title"]');
      if (!m) { m = document.createElement('meta'); m.name = 'apple-mobile-web-app-title'; document.head.appendChild(m); }
      m.content = 'Lokali Pay';
      // Without the manifest, the iPhone takes the name, picture and start address from this page.
      Array.prototype.forEach.call(document.querySelectorAll('link[rel="manifest"]'), function (x) { x.parentNode.removeChild(x); });
      if (window.history && history.replaceState) history.replaceState(null, '', window.location.pathname + '?icon=pay');
    } catch (e) {}
  }
  try {
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      a2hsPrompt = e;
      renderHomeScreenCard();
    });
    window.addEventListener('appinstalled', function () {
      var c = document.querySelector('[data-a2hs]');
      if (c && c.parentNode) c.parentNode.removeChild(c);
      try { localStorage.setItem(A2HS_KEY, String(Date.now())); } catch (err) {}
      try { localStorage.setItem(TAKE_KEY, String(Date.now())); } catch (err) {}
      // Android: the installed app shares this browser's storage, so the very first
      // launch from the icon can already open Orders (see rememberIconOrders).
      if (a2hsLive === true) writeIconFlag(true);
    });
  } catch (err) {}

  function a2hsStandalone() {
    try {
      if (window.navigator.standalone === true) return true;
      return !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    } catch (e) { return false; }
  }
  function a2hsSnoozed() {
    try {
      var t = parseInt(localStorage.getItem(A2HS_KEY) || '0', 10);
      return t && (Date.now() - t) < A2HS_SNOOZE_MS;
    } catch (e) { return false; }
  }
  function a2hsDismiss() {
    try { localStorage.setItem(A2HS_KEY, String(Date.now())); } catch (e) {}
    var c = document.querySelector('[data-a2hs]');
    if (c && c.parentNode) c.parentNode.removeChild(c);
  }
  // Font Awesome Free 6.7.2 (CC BY 4.0) inline SVGs, F rule: no emoji in UI.
  var A2HS_ICO_PHONE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 384 512" fill="currentColor" aria-hidden="true" focusable="false" style="width:20px;height:20px;"><path d="M16 64C16 28.7 44.7 0 80 0L304 0c35.3 0 64 28.7 64 64l0 384c0 35.3-28.7 64-64 64L80 512c-35.3 0-64-28.7-64-64L16 64zM224 448a32 32 0 1 0 -64 0 32 32 0 1 0 64 0zM304 64L80 64l0 320 224 0 0-320z"/></svg>';
  var A2HS_ICO_SHARE = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" fill="currentColor" aria-hidden="true" focusable="false" style="width:13px;height:13px;vertical-align:-2px;margin:0 2px;"><path d="M246.6 9.4c-12.5-12.5-32.8-12.5-45.3 0l-128 128c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0L192 109.3 192 320c0 17.7 14.3 32 32 32s32-14.3 32-32l0-210.7 73.4 73.4c12.5 12.5 32.8 12.5 45.3 0s12.5-32.8 0-45.3l-128-128zM64 352c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 64c0 53 43 96 96 96l256 0c53 0 96-43 96-96l0-64c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 64c0 17.7-14.3 32-32 32L96 448c-17.7 0-32-14.3-32-32l0-64z"/></svg>';

  function takeSnoozed() {
    try {
      var t = parseInt(localStorage.getItem(TAKE_KEY) || '0', 10);
      return t && (Date.now() - t) < A2HS_SNOOZE_MS;
    } catch (e) { return false; }
  }
  function takeDismiss() {
    try { localStorage.setItem(TAKE_KEY, String(Date.now())); } catch (e) {}
    var c = document.querySelector('[data-a2hs-take]');
    if (c && c.parentNode) c.parentNode.removeChild(c);
  }
  function takeStyles() {
    if (document.getElementById('lok-ths-css')) return;
    var st = document.createElement('style');
    st.id = 'lok-ths-css';
    st.textContent = [
      '.lok-ths{position:relative;font-family:"Plus Jakarta Sans",-apple-system,sans-serif;background:#fff;border:1px solid #E7E1F3;border-radius:16px;padding:16px;margin:0 0 16px;color:#1A1829;line-height:1.5;}',
      '.lok-ths *{box-sizing:border-box;font-family:inherit;}',
      '.lok-ths-row{display:flex;gap:12px;align-items:flex-start;}',
      '.lok-ths-ico{width:40px;height:40px;border-radius:12px;background:#F7F5FB;display:flex;align-items:center;justify-content:center;flex:none;}',
      '.lok-ths-ico span{width:18px;height:28px;border:2.5px solid #6E6A85;border-radius:5px;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;color:#45415A;line-height:1;}',
      '.lok-ths-main{min-width:0;padding-right:28px;}',
      '.lok-ths-title{font-size:16px;font-weight:700;margin:0 0 4px;}',
      '.lok-ths-new{display:inline-block;background:#E0F5EB;color:#17634A;font-size:11px;font-weight:700;border-radius:999px;padding:2px 9px;margin-left:6px;vertical-align:2px;}',
      '.lok-ths-sub{font-size:13.5px;color:#4A4761;margin:0;}',
      '.lok-ths-sub b,.lok-ths-steps b{font-weight:700;color:#1A1829;}',
      '.lok-ths-show{margin-top:12px;min-height:44px;background:#fff;color:#45415A;border:1.5px solid #D9CCF5;border-radius:999px;padding:0 18px;font-size:14px;font-weight:700;cursor:pointer;}',
      '.lok-ths-show:focus-visible,.lok-ths-btn:focus-visible,.lok-ths-x:focus-visible,.lok-ths-link:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}',
      '.lok-ths-x{position:absolute;top:6px;right:6px;width:44px;height:44px;border:none;background:none;color:#6E6A85;font-size:16px;line-height:1;cursor:pointer;}',
      '.lok-ths-lead{font-size:13.5px;font-weight:600;color:#2E2A3D;margin:14px 0 2px;}',
      '.lok-ths-steps{list-style:none;margin:0;padding:0;}',
      '.lok-ths-steps li{display:flex;gap:9px;font-size:13.5px;line-height:1.45;margin:8px 0 0;color:#4A4761;}',
      '.lok-ths-steps li > span{flex:none;width:21px;height:21px;border-radius:50%;background:#F3EBFF;color:#45415A;font-size:11.5px;font-weight:700;display:flex;align-items:center;justify-content:center;}',
      '.lok-ths-btn{margin-top:12px;min-height:44px;background:#6002EE;color:#fff;border:none;border-radius:999px;padding:0 20px;font-size:14px;font-weight:700;cursor:pointer;}',
      '.lok-ths-link{display:inline-block;margin-top:12px;color:#45415A;font-size:13.5px;font-weight:700;text-decoration:underline;text-underline-offset:3px;}',
      '.lok-ths-ico-pay{background:#EE0290;}',
      '.lok-ths-ico-pay span{border:none;width:auto;height:auto;color:#fff;font-size:22px;}',
      '.lok-ths-pink{margin-top:14px;padding-top:12px;border-top:1px solid #F0EAFA;}',
      '.lok-ths-more{margin-top:6px;min-height:44px;background:none;border:none;padding:0;color:#45415A;font-size:13.5px;font-weight:700;text-decoration:underline;text-underline-offset:3px;cursor:pointer;text-align:left;}',
      '.lok-ths-more:focus-visible,.lok-ths-opt input:focus-visible + span{outline:2px solid #6002EE;outline-offset:2px;}',
      '.lok-ths-set{border:none;margin:0;padding:0;min-width:0;}',
      '.lok-ths-set legend{padding:0;margin:0 0 10px;}',
      '.lok-ths-opts{display:flex;gap:8px;flex-wrap:wrap;}',
      '.lok-ths-opt{position:relative;flex:1 1 140px;cursor:pointer;}',
      '.lok-ths-opt input{position:absolute;opacity:0;width:1px;height:1px;}',
      '.lok-ths-opt span{display:flex;align-items:center;justify-content:center;min-height:44px;border:1.5px solid #E2D8F7;border-radius:12px;padding:0 12px;font-size:14px;font-weight:600;color:#45415A;background:#fff;}',
      '.lok-ths-opt input:checked + span{border-color:#6002EE;background:#F7F2FF;color:#1A1829;font-weight:700;}',
      '.lok-ths-saved{font-size:13px;color:#17634A;font-weight:600;margin:8px 0 0;min-height:0;}',
      '.lok-ths-saved:empty{display:none;}'
    ].join('');
    document.head.appendChild(st);
  }
  function renderTakeCard(isIOS, ua) {
    var top = homeTopAnchor();
    if (!top || !top.parentNode || (takeSnoozed() && !(isIOS && wantPayIcon))) return;
    takeStyles();
    a2hsMounted = true;
    var chrome = /CriOS/.test(ua || '');
    var how;
    if (isIOS) {
      how = '<p class="lok-ths-lead">On this iPhone, in ' + (chrome ? 'Chrome' : 'Safari') + ':</p><ol class="lok-ths-steps">' +
        (chrome
          ? '<li><span>1</span><div>Tap <b>Share</b> ' + A2HS_ICO_SHARE + ' in the address bar.</div></li>'
          : '<li><span>1</span><div>Tap <b>•••</b> next to the address, then <b>Share</b>. (Older iPhones: tap Share ' + A2HS_ICO_SHARE + ' at the bottom.)</div></li>') +
        '<li><span>2</span><div>Tap <b>Add to Home Screen</b>. Don\'t see it? Scroll down the list.</div></li>' +
        '<li><span>3</span><div data-ths-step3>Keep <b>Open as Web App</b> on, then tap <b>Add</b>.</div></li>' +
        '<li><span>4</span><div><b>Open the new icon now and log in.</b> Do this at home, not at the market. The icon keeps its own login.</div></li>' +
        '</ol>' +
        '<div class="lok-ths-pink" data-ths-pinkbox><p class="lok-ths-sub">Want one icon for payments and one for your dashboard?</p>' +
        '<button type="button" class="lok-ths-more" data-ths-pink>Make this one a pink Lokali Pay icon</button></div>';
    } else {
      how = '<p class="lok-ths-lead">On this phone:</p><ol class="lok-ths-steps">' +
        '<li><span>1</span><div>Tap <b>Add to home screen</b> below, then <b>Install</b> (not "Create shortcut").</div></li>' +
        '<li><span>2</span><div>Tap the new Lokali icon. It opens Take a payment, ready for your next sale.</div></li>' +
        '</ol><button type="button" class="lok-ths-btn" data-a2hs-install>Add to home screen</button>';
    }
    how += '<div><a class="lok-ths-link" href="/vendor-resources/getting-paid#take">See the full guide &rarr;</a></div>';

    var card = document.createElement('div');
    card.className = 'lok-ths';
    card.setAttribute('data-a2hs', '');
    card.setAttribute('data-a2hs-take', '');
    card.innerHTML =
      '<button type="button" class="lok-ths-x" data-ths-close aria-label="Close">✕</button>' +
      '<div class="lok-ths-row"><div class="lok-ths-ico" aria-hidden="true"><span>L</span></div>' +
        '<div class="lok-ths-main">' +
          '<p class="lok-ths-title">Take payments in one tap<span class="lok-ths-new" data-ths-new>New</span></p>' +
          '<p class="lok-ths-sub">Add Lokali to your home screen. One tap opens <b>Take a payment</b>, ready for your next sale. No app store needed.</p>' +
          '<button type="button" class="lok-ths-show" data-ths-show aria-expanded="false" aria-controls="lok-ths-how">Show me how</button>' +
        '</div></div>' +
      '<div id="lok-ths-how" data-ths-how hidden>' + how + '</div>';
    card.querySelector('[data-ths-close]').addEventListener('click', takeDismiss);
    card.querySelector('[data-ths-show]').addEventListener('click', function () {
      var b = this, h = card.querySelector('[data-ths-how]'), n = card.querySelector('[data-ths-new]');
      h.hidden = false; b.setAttribute('aria-expanded', 'true'); b.style.display = 'none';
      if (n) n.style.display = 'none';
    });
    var pinkOn = function () {
      usePayIcon();
      var ico = card.querySelector('.lok-ths-ico');
      if (ico) ico.className = 'lok-ths-ico lok-ths-ico-pay';
      var s3 = card.querySelector('[data-ths-step3]');
      if (s3) s3.innerHTML = 'Name it <b>Lokali Pay</b>, keep <b>Open as Web App</b> on, then tap <b>Add</b>.';
      var pb = card.querySelector('[data-ths-pinkbox]');
      if (pb) pb.innerHTML = '<p class="lok-ths-sub"><b>Pink Lokali Pay icon ready.</b> Follow the steps above. It opens Take a payment. You can set your other Lokali icon to open your dashboard.</p>';
    };
    var pinkBtn = card.querySelector('[data-ths-pink]');
    if (pinkBtn) pinkBtn.addEventListener('click', pinkOn);
    if (isIOS && wantPayIcon) {
      var sb = card.querySelector('[data-ths-show]');
      if (sb) sb.click();
      pinkOn();
    }
    var install = card.querySelector('[data-a2hs-install]');
    if (install) install.addEventListener('click', function () {
      if (!a2hsPrompt) return;
      var p = a2hsPrompt; a2hsPrompt = null;
      try {
        p.prompt();
        if (p.userChoice) p.userChoice.then(function (r) {
          if (r && r.outcome === 'accepted') {
            writeIconFlag(true);
            takeDismiss();
          } else install.style.display = 'none'; // the prompt can only be shown once
        }).catch(function () {});
      } catch (e) { install.style.display = 'none'; }
    });
    top.parentNode.insertBefore(card, top);
  }

  function renderHomeScreenCard(v) {
    if (v) a2hsV = v;
    if (!a2hsV) return; // the Android listener can fire before the page has its storefront
    if (a2hsStandalone()) { rememberIconOrders(); return; }
    if (a2hsMounted) return;
    var anchor = homeBottomAnchor();
    if (!anchor || !anchor.parentNode) return;
    var coarse = false;
    try { coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (e) {}
    if (!coarse) return;
    var ua = navigator.userAgent || '';
    var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (!isIOS && !a2hsPrompt) return; // Android: wait for beforeinstallprompt (re-called from the listener)
    if (a2hsLive === null) {
      if (a2hsChecking) return;
      a2hsChecking = true;
      checkoutLive(a2hsV).then(function (live) { a2hsLive = live; a2hsChecking = false; renderHomeScreenCard(); });
      return;
    }
    if (a2hsLive) { renderTakeCard(isIOS, ua); return; }
    if (a2hsSnoozed()) return;

    gamStyles();
    a2hsMounted = true;
    var card = document.createElement('div');
    card.className = 'lok-gam-moment';
    card.setAttribute('data-a2hs', '');
    card.style.position = 'relative';
    var body;
    if (isIOS) {
      body = '<div class="lok-gam-sub" style="margin-top:8px;">Tap the Share button ' + A2HS_ICO_SHARE +
        ' at the bottom of the screen, then choose <strong style="font-weight:700;color:#1A1829;">Add to Home Screen</strong>.</div>';
    } else {
      body = '<div class="lok-gam-actions" style="flex-wrap:wrap;"><button type="button" class="lok-gam-btn" data-a2hs-install style="white-space:nowrap;">Add to home screen</button>' +
        '<button type="button" class="lok-gam-ghost" data-a2hs-later style="white-space:nowrap;">Not now</button></div>';
    }
    card.innerHTML =
      '<button type="button" data-a2hs-close aria-label="Dismiss" style="position:absolute;top:10px;right:10px;width:32px;height:32px;border:none;background:none;color:#6E6A85;font-size:18px;line-height:1;cursor:pointer;font-family:inherit;">✕</button>' +
      '<div class="lok-gam-moment-ico">' + A2HS_ICO_PHONE + '</div>' +
      '<div style="min-width:0;padding-right:28px;">' +
        '<div class="lok-gam-moment-title">Add Lokali to your home screen</div>' +
        '<div class="lok-gam-moment-sub">Open your dashboard in one tap, full screen, no browser bar. Same account, nothing to download.</div>' +
        body +
      '</div>';
    card.querySelector('[data-a2hs-close]').addEventListener('click', a2hsDismiss);
    var later = card.querySelector('[data-a2hs-later]');
    if (later) later.addEventListener('click', a2hsDismiss);
    var install = card.querySelector('[data-a2hs-install]');
    if (install) install.addEventListener('click', function () {
      if (!a2hsPrompt) return a2hsDismiss();
      var p = a2hsPrompt; a2hsPrompt = null;
      try {
        p.prompt();
        if (p.userChoice) p.userChoice.then(function (r) {
          if (r && r.outcome === 'accepted') a2hsDismiss();
          else install.style.display = 'none'; // the prompt can only be shown once
        }).catch(function () {});
      } catch (e) { a2hsDismiss(); }
    });
    anchor.parentNode.insertBefore(card, anchor.nextSibling);
  }

  var _nextRefresh = null; // set by render(): repaints 'Your next step' after a 'Not for me'
  // Dashboard load cover (2026-12-03): on the home page the site head code also adds
  // html.lok-dash-wait-main, which keeps the old placeholders ('Good to see you, friend',
  // 'Name of Company', 0%) out of sight until the real page is drawn. This lifts it.
  function mainReady() {
    try { document.documentElement.classList.add('lok-dash-main-ready'); } catch (e) {}
  }
  function render(v, services, products, leadsData, x) {
    try { renderInner(v, services, products, leadsData, x); } finally { mainReady(); }
  }
  function renderInner(v, services, products, leadsData, x) {
    x = x || {};
    var hasListing = services.length > 0 || products.length > 0;
    injectHomeStyles();
    renderGreeting(v);

    // Preview + share links (the share card is hidden; the header 'Copy link' clicks through).
    var previewBtn = document.getElementById('btn-preview-listing');
    if (previewBtn) previewBtn.href = v.slug ? ('/' + v.slug) : ('/vendor?id=' + v.id);
    wireShareButtons(v);

    var ck = (typeof window.LokaliCheckup === 'function')
      ? window.LokaliCheckup(v, services, products, x.photos, x.cfg, x.billing)
      : { items: [], open: [], done: [], total: 0, paidPlan: false };
    _nextRefresh = function () {
      var ck2 = (typeof window.LokaliCheckup === 'function')
        ? window.LokaliCheckup(v, services, products, x.photos, x.cfg, x.billing) : ck;
      nextStepCard(v, hasListing, ck2, x.waiting);
    };
    var gateReady = nextStepCard(v, hasListing, ck, x.waiting);
    if (gateReady == null) gateReady = !!v.is_publish_ready;
    renderHeader(v, x.billing, gateReady);
    var quiet = renderTiles(leadsData, x.shares, x.wonRows, gateReady); // true on a quiet week (F 2026-10-24)
    if (gateReady && v.is_publish_ready === true && !(x.waiting || []).length && !(ck.open || []).length) weekCard(v, services, products, x);
    renderFeed(leadsData, x.reviews, gateReady, !!(x.billing && x.billing.plan && x.billing.plan !== 'free'), quiet);
    renderQuickActions(services, products, leadsData);

    // Milestones + referral cards + home-screen card (best-effort; mount after the quick actions now)
    renderGamification(v && v.id);
    renderHomeScreenCard(v);

    // 2026-12 redesign: the new home goes on top; if anything in it fails, the
    // old home (still drawn underneath) shows instead of a blank page.
    try { renderNewHome(v, services, products, leadsData, x, ck, gateReady); }
    catch (e) {
      try { document.documentElement.classList.remove('lok-home2'); var n2 = document.getElementById('lok-home2'); if (n2) n2.parentNode.removeChild(n2); } catch (e2) {}
    }
  }

  // ══ NEW DASHBOARD HOME (2026-12 redesign, F 2026-12-06 'Yes, build it') ══════
  // Drawing: docs/design/dashboard-home-inspo-2026-12/v6.html (LOKALI repo),
  // https://claude.ai/artifact/W5HtZ6DaMrsAw7gKqrfXiW. Two rounds of five-expert
  // review. The old home still renders underneath (its ids feed the skeleton,
  // the share token and the wizard); html.lok-home2 hides it and #lok-home2 is
  // what the vendor sees. Data is the same data the old home loads; nothing new
  // is written to the database.
  //  - Greeting: the approved list (greetings-draft.md), moments > season > day > time.
  //  - One lavender card, the week's one thing. Order: a lead waiting > the task
  //    from Tuesday's email (weekly_nudge_N in the last 7 days) > the checkup's top
  //    item > the remembered weekly pick. Violet appears on its button only.
  //  - This week: Views / Messages / Reviews, words instead of zeros.
  //  - What happened (rows) + Quick actions (rows) + grants line.
  //  - Not live: the three Go-live steps in a rose card, nothing else.
  var H2_ARCH = '<svg viewBox="0 0 1598 768" fill="none" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false">' +
    '<path d="M-103.5 800V672A609.5 609.5 0 0 1 1115.5 672V800" stroke="#6002EE" stroke-width="117"/>' +
    '<path d="M160 800V651A347 347 0 0 1 854 651V800" stroke="#D602EE" stroke-width="120"/>' +
    '<path d="M1239.5 800V623A310.5 310.5 0 0 1 1860.5 623V800" stroke="#EE0290" stroke-width="83"/>' +
    '<path d="M1407.5 800V671A165 165 0 0 1 1737.5 671V800" stroke="#EE6002" stroke-width="92"/></svg>';
  var H2_CSS = [
    'html.lok-home2 .div-block-40,html.lok-home2 #lok-hd,html.lok-home2 .div-block-41,html.lok-home2 .lok-kpis,html.lok-home2 #lok-cols,html.lok-home2 #lok-week,html.lok-home2 .div-block-43,html.lok-home2 [data-dash-hide-v2]{display:none!important}',
    '#lok-home2{font-family:"Plus Jakarta Sans",-apple-system,sans-serif;color:#45415A;font-size:16px;line-height:1.5;max-width:1200px;margin:0 0 40px;-webkit-font-smoothing:antialiased}',
    '#lok-home2 *{box-sizing:border-box;min-width:0}',
    '#lok-home2 a{color:#45415A}#lok-home2 a:hover{color:#6002EE}',
    '#lok-home2 :focus-visible{outline:2px solid #6002EE;outline-offset:2px;border-radius:6px}',
    '#lok-home2 h1.h2g{margin:0;font-size:28px;line-height:1.1;font-weight:800;letter-spacing:-.8px;color:#45415A;text-wrap:balance}',
    '#lok-home2 .h2st{margin:10px 0 0;font-size:14px;color:#6E6A85;display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
    '#lok-home2 .h2st a{display:inline-flex;align-items:center;min-height:44px;margin:-12px 0;font-weight:600;text-decoration:none}',
    '#lok-home2 .h2dot{width:8px;height:8px;border-radius:50%;background:#17634A}',
    '#lok-home2 .h2live{color:#17634A;font-weight:600}',
    '#lok-home2 .h2hero{position:relative;margin-top:28px;background:#EEE6FD;border-radius:16px;padding:26px 22px 0;overflow:hidden;display:flex;flex-wrap:wrap;align-items:flex-end}',
    '#lok-home2 .h2hero .tx{flex:1 1 100%}',
    '#lok-home2 .h2lab{margin:0;font-size:14px;font-weight:600;color:#5F5B78}',
    '#lok-home2 .h2big{margin:8px 0 0;font-size:26px;line-height:1.15;font-weight:800;letter-spacing:-.6px;color:#45415A;text-wrap:balance;outline:none}',
    '#lok-home2 .h2why{margin:8px 0 0;font-size:16px;color:#45415A;max-width:52ch}',
    '#lok-home2 .h2acts{display:flex;flex-direction:column;margin-top:20px}',
    '#lok-home2 .h2go{display:flex;align-items:center;justify-content:center;width:100%;min-height:52px;padding:0 28px;border:0;border-radius:12px;background:#6002EE;color:#fff!important;font:700 16px/1.2 "Plus Jakarta Sans",sans-serif;text-decoration:none;cursor:pointer}',
    '#lok-home2 .h2go:hover{background:#5200CC}',
    '#lok-home2 .h2skip{display:flex;align-items:center;justify-content:center;min-height:44px;font:400 14px "Plus Jakarta Sans",sans-serif;color:#5F5B78;background:none;border:0;cursor:pointer;text-decoration:none}',
    '#lok-home2 .h2art{flex:1 1 100%;width:80%;margin:24px -22px 0 auto;line-height:0}',
    '#lok-home2 .h2art svg{display:block;width:100%;height:auto;overflow:visible}',
    '#lok-home2 h2.h2h{margin:44px 0 12px;font-size:19px;font-weight:800;letter-spacing:-.3px;color:#45415A;line-height:1.3}',
    '#lok-home2 .h2head{display:flex;justify-content:space-between;align-items:center;margin:44px 0 12px}#lok-home2 .h2head h2.h2h{margin:0}',
    '#lok-home2 .h2head a{font-size:14px;font-weight:600;min-height:44px;margin:-12px 0;display:flex;align-items:center;text-decoration:none}',
    '#lok-home2 .h2stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(0,1fr));grid-auto-flow:column;gap:10px}',
    '#lok-home2 .h2stat{border:1px solid #E7E1F3;border-radius:14px;padding:14px 14px 12px;display:flex;flex-direction:column;gap:2px;text-decoration:none;background:#fff}',
    '#lok-home2 a.h2stat:hover{border-color:#D9CCF5}',
    '#lok-home2 .h2stat .l{font-size:14px;font-weight:600;color:#6E6A85}',
    '#lok-home2 .h2stat b{font-size:30px;font-weight:800;line-height:1.15;letter-spacing:-.5px;color:#45415A;font-variant-numeric:tabular-nums}',
    '#lok-home2 .h2stat b.w{font-size:19px;line-height:1.3;padding:6px 0 5px;letter-spacing:0;white-space:nowrap}',
    '#lok-home2 .h2stat .s{font-size:12px;color:#6E6A85}',
    '#lok-home2 .h2list{border-top:1px solid #E7E1F3}',
    '#lok-home2 .h2row{display:flex;justify-content:space-between;align-items:center;gap:14px;min-height:52px;padding:8px 0;border-bottom:1px solid #E7E1F3;font-size:16px;text-decoration:none;color:#45415A}',
    '#lok-home2 .h2row b{font-weight:600}#lok-home2 .h2row .m{color:#6E6A85}',
    '#lok-home2 .h2when{font-size:14px;color:#6E6A85;white-space:nowrap}',
    '#lok-home2 .h2empty{margin:0;padding:14px 0;border-bottom:1px solid #E7E1F3;font-size:16px;color:#6E6A85}',
    '#lok-home2 .h2act{min-height:64px}#lok-home2 .h2act .t{flex:1}#lok-home2 .h2act .t b{display:block;font-weight:600}#lok-home2 .h2act .t span{display:block;font-size:14px;color:#6E6A85}',
    '#lok-home2 .h2ico{width:40px;height:40px;border-radius:12px;background:#EEE6FD;display:flex;align-items:center;justify-content:center;flex:none;color:#45415A}',
    '#lok-home2 .h2ico svg{width:18px;height:18px}',
    '#lok-home2 .h2chev{color:#8A84A3}',
    '#lok-home2 .h2new{background:#FDE6F2;color:#B0006A;border-radius:6px;padding:2px 8px;font-size:12px;font-weight:700}',
    '#lok-home2 .h2side>*{margin-top:28px}',
    // The page-wide card-edge helper (mobile-nav.js) tags white boxes with a violet
    // edge + shadow; the new home uses thin grey-lavender lines and no shadows.
    '#lok-home2 .lok-edge{border-color:#E7E1F3 !important;box-shadow:none !important}',
    // Phones and tablets: the new home sits on a plain white page with a white
    // top bar (v6). Other pages keep the lavender page until the shared colour pass.
    '@media(max-width:991px){html.lok-home2 body,html.lok-home2 .div-block-38,html.lok-home2 .div-block-39{background-color:#fff !important}html.lok-home2 #lok-topbar{background:rgba(255,255,255,.94) !important;border-bottom-color:#E7E1F3 !important}}',
    // One violet per page: the grants line's 'See the list' goes ink.
    '#lok-home2 #lok-grants .lg-see{color:#45415A !important;font-weight:600}',
    '#lok-home2 .h2side #lok-grants{box-shadow:none !important;border:0;border-top:1px solid #E7E1F3;border-bottom:1px solid #E7E1F3;border-radius:0;margin-top:28px;background:#fff}',
    '#lok-home2 .h2side #lok-grants .lg-line{padding:14px 0;font-size:16px;color:#45415A;min-height:52px}#lok-home2 .h2side #lok-grants #lok-grants-body{padding:0}',
    '#lok-home2 .h2more{margin-top:32px;display:grid;gap:16px}',
    '#lok-home2 .h2not{margin-top:28px;background:#FDE6F2;border-radius:16px;padding:24px 22px 12px}',
    '#lok-home2 .h2not .h2lab{color:#B0006A;font-weight:700}',
    '#lok-home2 .h2step{display:flex;align-items:center;gap:12px;min-height:56px;padding:8px 0;border-top:1px solid #F6C9E0;font-size:16px;font-weight:600;text-decoration:none;color:#45415A}',
    '#lok-home2 .h2step small{display:block;font-size:14px;font-weight:400;color:#5F5B78}',
    '#lok-home2 .h2circ{width:22px;height:22px;border-radius:50%;border:2px solid #B0006A;flex:none}',
    '#lok-home2 .h2circ.ok{background:#B0006A;border:0;color:#fff;font-size:13px;display:flex;align-items:center;justify-content:center}',
    '#lok-home2 .h2step.ok{font-weight:500}',
    '#lok-h2toast{position:fixed;top:72px;left:50%;transform:translateX(-50%);z-index:9999;width:min(360px,calc(100% - 32px));background:#fff;border-radius:14px;box-shadow:0 6px 24px rgba(69,65,90,.18);padding:12px 16px;display:flex;gap:12px;align-items:center;font:400 14px/1.45 "Plus Jakarta Sans",sans-serif;color:#45415A}',
    '#lok-h2toast:empty{display:none}#lok-h2toast .ok{width:28px;height:28px;border-radius:50%;background:#EEE6FD;color:#45415A;display:flex;align-items:center;justify-content:center;font-weight:800;flex:none}',
    '.lok-h2sr{position:absolute!important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
    '@media(min-width:600px){#lok-home2 .h2hero{padding:26px 22px 26px;padding-right:calc(38% + 16px);min-height:250px}#lok-home2 .h2art{position:absolute;right:0;bottom:0;width:38%;margin:0}}',
    '@media(min-width:992px){#lok-home2 h1.h2g{font-size:32px;letter-spacing:-.9px}#lok-home2 .h2hero{padding:40px 44px;padding-right:calc(38% + 16px)}#lok-home2 .h2big{font-size:28px}' +
      '#lok-home2 .h2acts{flex-direction:row;align-items:center;gap:16px;margin-top:26px}#lok-home2 .h2go{width:auto}#lok-home2 .h2skip{padding:0 8px}' +
      '#lok-home2 .h2cols{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:56px}#lok-home2 .h2side>h2.h2h:first-child{margin-top:44px}}',
    '@media(min-width:1180px){#lok-home2 .h2hero{padding-right:430px;min-height:300px}#lok-home2 .h2big{font-size:34px;letter-spacing:-.9px}#lok-home2 .h2art{width:400px}}',
    // F 2026-12-07 'text at the top or the bottom?': top. Eyes land top-left first, the
    // box no longer looks half-loaded, and the arches keep rising from the bottom edge.
    '@media(min-width:600px){#lok-home2 .h2hero{align-items:flex-start;align-content:flex-start}}@media(min-width:1180px){#lok-home2 .h2hero{min-height:260px}}',
    '@media(max-width:599px){#lok-home2 .h2url{display:none}#lok-home2 .h2stat{padding:12px 11px 10px}#lok-home2 .h2stat b.w{font-size:16px}}',
    '@media(min-width:992px) and (max-width:1179px){#lok-home2 .h2stat b.w{font-size:16px}}'
  ].join('');

  // Greetings (greetings-draft.md, APPROVED F 2026-12-06). {n} = first name.
  // Lines marked once-a-week ride a 7-day key. Market lines are left out until the
  // dashboard knows the vendor lists a market (F: services never go to markets).
  var H2G_LAST = 'lok_h2g_last', H2G_WEEK = 'lok_h2g_once:', H2G_SEEN = 'lok_h2g_seen';
  function h2Greeting(v, leadsData) {
    var d = new Date(), h = d.getHours(), m = d.getMonth(), dow = d.getDay(), mins = h * 60 + d.getMinutes();
    var n = String(v.owner_name || '').trim().split(/\s+/)[0] || String(v.business_name || '').trim() || 'neighbor';
    var created = tsOf(v.created_at), now = Date.now();
    var lastSeen = Number(lsGet(H2G_SEEN + ':' + v.id) || 0);
    lsSet(H2G_SEEN + ':' + v.id, String(now));
    var L = leadsData || {};
    var wrote = (L.inquiries || []).some(function (r) { return now - tsOf(r.created_at) < 2 * DAY; });
    var moments = [];
    if (created && now - created < 7 * DAY) moments = ['Welcome to Lokali, {n}.', 'Glad you’re here, {n}.'];
    else if (created) {
      var c = new Date(created);
      if (c.getMonth() === m && c.getDate() === d.getDate() && d.getFullYear() > c.getFullYear()) moments = ['One year with us, {n}.', 'Happy Lokali birthday, {n}.'];
    }
    if (!moments.length && wrote) moments = ['A neighbor wrote, {n}.', 'Someone said hi, {n}.'];
    if (!moments.length && lastSeen && now - lastSeen > 14 * DAY) moments = ['Pull up a chair, {n}.', 'Good to see you, {n}.'];
    var season = [];
    if (m >= 5 && m <= 7) season = ['Peak Texas summer, {n}.', '!Stay cool, {n}. Truly.'];
    else if (m === 9 || m === 10) season = ['Cool front yet, {n}?'];
    else if (m === 11) season = ['Holiday season, {n}. Pace yourself.'];
    else if (m === 0) season = ['New year, your pace, {n}.'];
    if (m === 2) season = season.concat(['Marathon month, {n}. No running required.']);
    if (m === 2 || m === 3) season = season.concat(['Pine pollen season, {n}.']);
    var day = [];
    if (dow === 1) day = ['Clean slate, {n}.', 'Ease in, {n}. New week.'];
    else if (dow === 5) day = ['Made it to Friday, {n}.'].concat(m >= 7 && m <= 10 ? ['Friday night lights, {n}?'] : []);
    else if (dow === 6) day = ['Saturday shift or day off, {n}?', 'Busy Saturday or slow one, {n}?'];
    else if (dow === 0) day = ['Slow Sunday, {n}.', 'Sunday reset, {n}?'];
    var tod;
    if (h < 7 && h >= 4) tod = ['Up with the bakers, {n}?', 'Quiet hour, {n}. Nice.', '!Early bird, {n}.', 'Beat the sun, {n}.'];
    else if (h < 11) tod = ['Coffee or tea first, {n}?', 'Open for business, {n}?', 'Fresh start, {n}.', 'Morning, {n}. Your page is here.'];
    else if (h < 14) tod = ['Lunch-break check-in, {n}?', 'Halfway through, {n}.', 'Quick peek, {n}?'];
    else if (h < 18) tod = ['Second wind, {n}?', 'Afternoon stretch, {n}.'].concat(lastSeen && new Date(lastSeen).toDateString() === d.toDateString() ? ['Hi again, {n}.'] : []);
    else if (h < 22) tod = ['Kitchen-table office, {n}?', 'Porch-light hours, {n}.', 'Feet up soon, {n}.'];
    else tod = ['Night owl shift, {n}?', '!Still at it, {n}? Respect.'].concat(mins >= 23 * 60 + 30 || h < 4 ? ['Midnight to-do list, {n}?'] : []);
    var last = lsGet(H2G_LAST) || '';
    function usable(line) {
      if (line === last) return false;
      if (line.charAt(0) === '!') { var t = Number(lsGet(H2G_WEEK + line) || 0); if (now - t < 7 * DAY) return false; }
      return true;
    }
    // Priority: a real moment always wins; otherwise season, day and time share the
    // pool (season and day lines get a little extra weight so they are seen).
    var pool = moments.filter(usable);
    if (!pool.length) pool = season.concat(season, day, day, tod).filter(usable);
    if (!pool.length) pool = tod.filter(function (l) { return l !== last && l.charAt(0) !== '!'; });
    if (!pool.length) pool = ['Good to see you, {n}.'];
    var pick = pool[Math.floor(Math.random() * pool.length)];
    lsSet(H2G_LAST, pick);
    if (pick.charAt(0) === '!') { lsSet(H2G_WEEK + pick, String(now)); pick = pick.slice(1); }
    return pick.replace('{n}', n);
  }

  // The nine Tuesday-email tasks (my-clerk-app/lib/weekly-nudge.ts WEEK_COPY). The page
  // can copy, so the two link weeks say 'Copy your link' where the email says 'Get'.
  var H2_WEEKS = {
    1: { t: 'Send your storefront to one customer you already know.', a: 'Copy your link', share: 'link' },
    2: { t: 'Add one photo you took this week.', a: 'Add a photo', href: '/vendor-dashboard/profile' },
    3: { t: 'Ask one happy customer for a review.', a: 'Get your review link', href: '/vendor-dashboard/marketing' },
    4: { t: 'Add one more product or service.', a: 'Add a listing', href: '/vendor-dashboard/services' },
    5: { t: 'Put your QR code where people pay you.', a: 'Get your codes', href: '/vendor-dashboard/marketing' },
    6: { t: 'Add one sentence about why you started.', a: 'Edit your intro', href: '/vendor-dashboard/profile#lok-about-you' },
    7: { t: 'Post one short update.', a: 'Post an update', href: '/vendor-dashboard/followers#post' },
    8: { t: 'Put your Lokali link in your bio or signature.', a: 'Copy your link', share: 'bare' },
    9: { t: 'Nine small things. What would make Lokali worth it for you?', a: 'Tell us', href: 'mailto:hello@golokali.com?subject=' + encodeURIComponent('What would make Lokali worth it') }
  };
  function h2EmailWeek() {
    var S = window.LokaliSupabaseAPI;
    if (!(S && S.notifications && S.notifications.mine)) return Promise.resolve(null);
    return Promise.resolve(S.notifications.mine(30)).then(function (r) {
      var rows = (r && !r.error && (r.data && (r.data.items || r.data.notifications || r.data))) || [];
      if (!Array.isArray(rows)) rows = [];
      var best = null;
      rows.forEach(function (n) {
        var k = String(n && n.kind || ''), w = /^weekly_nudge_(\d)$/.exec(k);
        if (!w) return;
        var t = tsOf(n.created_at);
        if (!t || Date.now() - t > 7 * DAY) return;
        if (!best || t > best.t) best = { n: Number(w[1]), t: t };
      });
      return best;
    }).catch(function () { return null; });
  }

  function h2Toast(title, sub) {
    var t = document.getElementById('lok-h2toast');
    if (!t) { t = document.createElement('div'); t.id = 'lok-h2toast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); }
    t.innerHTML = '<span class="ok" aria-hidden="true">✓</span><span><b>' + esc(title) + '</b>' + (sub ? '<br><span style="color:#6E6A85">' + esc(sub) + '</span>' : '') + '</span>';
    clearTimeout(t.__h); t.__h = setTimeout(function () { t.innerHTML = ''; }, 3400);
  }
  function h2Laptop() { try { return window.matchMedia('(min-width:992px)').matches; } catch (e) { return false; } }

  // The share: phones open the phone's own share menu with a ready message; laptops
  // (usually no share menu) copy it. Either way the same tokenized ?via= link as the
  // old Copy link, so landings still count.
  function h2Share(v, kind, done) {
    var url = (SHARE_REF && SHARE_REF.url) || ownerTag(publicListingUrl(v));
    var text = kind === 'bare' ? url : (WEEK_MSG + url);
    if (!h2Laptop() && navigator.share) {
      navigator.share(kind === 'bare' ? { url: url } : { text: WEEK_MSG, url: url })
        .then(function () { h2Toast('Shared. Nice.', 'That’s this week’s small thing done.'); done(); })
        .catch(function () {});
      return;
    }
    copyToClipboard(text).then(function (ok) {
      if (ok) { h2Toast('Link copied.', 'Paste it in a text or an email.'); done(); }
      else h2Toast('Couldn’t copy.', url);
    });
  }

  function h2Hero(v, services, products, x, ck, emailWeek) {
    var waiting = x.waiting || [];
    var wk = isoWeek(new Date()), sfx = v.id + ':' + wk.key;
    var lab = 'This week’s small thing · 2 minutes', big = '', why = '', btn = null, skip = true, doneMsg = null;
    if (waiting.length) {
      var w = waiting[0], first = String(w.name).trim().split(/\s+/)[0] || 'there';
      var okEmail = w.email && String(w.email).length <= 254 && /^[^\s@<>"',;:?&#%]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(String(w.email).trim());
      var mailto = okEmail ? 'mailto:' + encodeURIComponent(String(w.email).trim()).replace(/%40/g, '@') + '?subject=' + encodeURIComponent('Re: your ' + (w.context ? 'question about ' + w.context : 'inquiry') + ' on Lokali') + '&body=' + encodeURIComponent('Hi ' + first + ',\n\n') : '/vendor-dashboard/leads';
      lab = 'Someone is waiting · ' + waitingLabel(w.t).toLowerCase();
      big = 'Reply to ' + w.name + '.';
      why = (w.context ? w.name + ' asked about ' + w.context + '. ' : '') + 'A reply today keeps it warm.';
      btn = { a: 'Reply by email', href: mailto };
      skip = false;
    } else if (emailWeek && H2_WEEKS[emailWeek.n]) {
      var E = H2_WEEKS[emailWeek.n], ek = 'lok_h2_wkdone:' + v.id + ':' + emailWeek.n;
      if (emailWeek.n === 9) lab = 'The last one';
      if (lsGet(WK_SKIP + sfx) === '1') { lab = 'Skipped'; big = 'No problem. See you Tuesday.'; }
      else if (lsGet(ek) === '1') { lab = 'Done for this week'; big = emailWeek.n === 9 ? 'Thank you. We read every one.' : 'Nice. See you Tuesday.'; }
      else { big = E.t; btn = { a: E.a, href: E.href, share: E.share, doneKey: ek }; skip = emailWeek.n !== 9; }
    } else if ((ck.open || []).length) {
      var f = ck.open[0];
      lab = 'Your next step';
      big = f.title + (/[.?!]$/.test(f.title) ? '' : '.');
      why = f.why || '';
      btn = { a: f.action, href: f.href };
      skip = false;
    } else {
      var ws = weekState(v, services, products, x);
      if (ws.skipped) { lab = 'Skipped'; big = 'No problem. See you Tuesday.'; }
      else if (ws.doneIt) { lab = 'Done for this week'; big = 'Nice. ' + ws.doneIt.did + '. See you next week.'; }
      else {
        var p = ws.pick;
        big = p.t + (/[.?!]$/.test(p.t) ? '' : '.');
        btn = { a: p.copy ? 'Copy your link' : p.a, href: p.href, share: p.copy ? 'link' : null, ask: !!p.ask, doneKey: p.copy ? (WK_DONE + sfx) : null };
      }
    }
    var sec = el('section', 'h2hero');
    sec.innerHTML = '<div class="tx"><p class="h2lab">' + esc(lab) + '</p><p class="h2big" tabindex="-1">' + esc(big) + '</p>' +
      (why ? '<p class="h2why">' + esc(why) + '</p>' : '') +
      (btn ? '<div class="h2acts">' +
        (btn.share ? '<button type="button" class="h2go" data-h2go>' + esc(btn.a) + '</button>'
                   : '<a class="h2go" data-h2go href="' + esc(btn.href) + '">' + esc(btn.a) + '</a>') +
        (skip ? '<button type="button" class="h2skip" data-h2skip>Not this week</button>' : '') + '</div>' : '') +
      '</div><div class="h2art">' + H2_ARCH + '</div>';
    function finish(labText, bigText) {
      sec.querySelector('.h2lab').textContent = labText;
      var b = sec.querySelector('.h2big'); b.textContent = bigText;
      var acts = sec.querySelector('.h2acts'); if (acts) acts.parentNode.removeChild(acts);
      var y = sec.querySelector('.h2why'); if (y) y.parentNode.removeChild(y);
      b.focus();
    }
    var go = sec.querySelector('[data-h2go]');
    if (go && btn) go.addEventListener('click', function (e) {
      if (btn.ask) lsSet(WK_ASK + sfx, '1');
      if (btn.share) {
        e.preventDefault();
        h2Share(v, btn.share, function () {
          if (btn.doneKey) lsSet(btn.doneKey, '1');
          finish('Done for this week', 'Nice. See you Tuesday.');
        });
      } else if (btn.doneKey) lsSet(btn.doneKey, '1');
    });
    var sk = sec.querySelector('[data-h2skip]');
    if (sk) sk.addEventListener('click', function () {
      lsSet(WK_SKIP + sfx, '1');
      finish('Skipped', 'No problem. See you Tuesday.');
    });
    return sec;
  }

  function h2NotLive(v, hasListing) {
    var gCats = !!(v.categories_id && v.categories_id.length), gLocs = !!(v.locations_id && v.locations_id.length);
    var gAddr = !!(v.address && String(v.address).trim()), gDesc = !!(v.business_description && String(v.business_description).trim());
    var need1 = [];
    if (!v.business_name) need1.push('your business name');
    if (!gCats) need1.push('your category');
    if (!gLocs) need1.push('where you work');
    var PROF = '/vendor-dashboard/profile';
    var steps = [
      { ok: !need1.length, t: 'Tell us about your business', s: need1.length ? 'Still needed: ' + need1.join(', ') : 'Name, category and where you work', href: PROF + '#lok-sec-business' },
      { ok: !!hasListing, t: 'Add your first service or product', s: 'A photo, a name and a price is enough', href: '/vendor-dashboard/services' },
      { ok: gDesc && gAddr, t: gDesc ? 'Add your business address' : 'Write a few lines about you', s: gDesc ? 'Customers never see it.' : 'Plus your business address, which customers never see', href: PROF + (gDesc ? '#lok-sec-business' : '#lok-sec-about') }
    ];
    var left = steps.filter(function (s) { return !s.ok; }).length;
    var sec = el('section', 'h2not');
    sec.innerHTML = '<p class="h2lab">Not live yet</p>' +
      '<p class="h2big">' + (left ? (left === 1 ? 'One step' : (left === 2 ? 'Two steps' : 'Three steps')) + ' and neighbors can find you.' : 'Almost there. We’re checking your storefront.') + '</p>' +
      '<p class="h2why" style="margin:6px 0 12px">Shoppers can’t see your storefront until ' + (left ? 'these are done.' : 'it’s approved.') + '</p>' +
      steps.map(function (s) {
        return s.ok
          ? '<div class="h2step ok"><span class="h2circ ok" aria-hidden="true">✓</span><span>' + esc(s.t) + '<span class="lok-h2sr"> (done)</span></span></div>'
          : '<a class="h2step" href="' + esc(s.href) + '"><span class="h2circ" aria-hidden="true"></span><span style="flex:1">' + esc(s.t) + '<span class="lok-h2sr"> (to do)</span><small>' + esc(s.s) + '</small></span><span aria-hidden="true" style="color:#B0006A">›</span></a>';
      }).join('');
    return sec;
  }

  function h2Stats(v, leadsData, x) {
    var L = leadsData || {}, W7 = 7 * DAY;
    var views = countIn(L.views, 0, W7);
    var msgs = countIn(L.inquiries, 0, W7) + countIn(L.contacts, 0, W7);
    var unread = (L.totals && L.totals.unread) || 0;
    var nRev = (x.reviews || []).length;
    function box(label, val, sub, href) {
      var inner = '<span class="l">' + label + '</span>' + val + '<span class="s">' + sub + '</span>';
      return href ? '<a class="h2stat" href="' + href + '">' + inner + '</a>' : '<div class="h2stat">' + inner + '</div>';
    }
    var won = (x.wonRows || []).filter(function (i) { return i.status === 'won' && i.won_value_cents != null; });
    var wonSum = won.reduce(function (a, i) { return a + Number(i.won_value_cents || 0); }, 0);
    var html = box('Views', views ? '<b>' + views + '</b>' : '<b class="w">None yet</b>', views ? 'this week' : 'Share your link', views ? '/vendor-dashboard/analytics' : null) +
      box('Messages', msgs ? '<b>' + msgs + '</b>' : '<b class="w">None yet</b>', unread ? unread + ' unread ›' : (msgs ? 'this week' : 'Shows up here'), (msgs || unread) ? '/vendor-dashboard/leads' : null) +
      box('Reviews', nRev ? '<b>' + nRev + '</b>' : '<b class="w">Ask now</b>', nRev ? 'Ask for another ›' : 'Your review link ›', '/vendor-dashboard/marketing') +
      (wonSum ? box('From Lokali', '<b>' + moneyOf(wonSum) + '</b>', 'what you told us', '/vendor-dashboard/leads') : '');
    var d = el('div', 'h2stats'); d.innerHTML = html;
    return d;
  }

  function h2Feed(leadsData, reviews) {
    var items = buildFeed(leadsData, reviews).slice(0, 5);
    var wrap = el('div');
    wrap.innerHTML = '<div class="h2head"><h2 class="h2h">What happened</h2><a href="/vendor-dashboard/leads">See all ›</a></div>' +
      '<div class="h2list">' + (items.length ? items.map(function (it) {
        return '<div class="h2row"><span>' + it.html.replace(/<\/?b>/g, '') + '</span><span class="h2when">' + whenLabel(it.t) + '</span></div>';
      }).join('') : '<p class="h2empty">Nothing yet. Views, messages and reviews show up here as they happen.</p>') + '</div>';
    return wrap;
  }

  var H2_ICO = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
    horn: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10v4h3l6 4V6L7 10H4z"/><path d="M16.5 9a4 4 0 0 1 0 6"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></svg>',
    qr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2z"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18h3"/></svg>'
  };
  function h2Row(href, ico, title, sub, extra, attr) {
    return '<a class="h2row h2act" href="' + esc(href) + '"' + (attr || '') + '><span class="h2ico">' + ico + '</span><span class="t"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></span>' + (extra || '') + '<span class="h2chev" aria-hidden="true">›</span></a>';
  }
  function h2Actions(services, products, leadsData) {
    var sN = services.filter(function (s) { return !!s.is_active; }).length;
    var pN = products.filter(function (p) { return !!p.is_active; }).length;
    var unread = (leadsData && leadsData.totals && leadsData.totals.unread) || 0;
    var prod = pN > sN;
    var n = prod ? pN : sN;
    var wrap = el('div', 'h2side');
    wrap.innerHTML = '<h2 class="h2h">Quick actions</h2><div class="h2list" data-h2acts>' +
      h2Row(prod ? '/vendor-dashboard/products' : '/vendor-dashboard/services', H2_ICO.plus, prod ? 'Add a product' : 'Add a service', n ? n + ' on your storefront' : 'Your first one takes a minute') +
      (unread ? h2Row('/vendor-dashboard/leads', H2_ICO.mail, 'Reply to messages', unread + ' waiting for you')
              : h2Row('/vendor-dashboard/followers#post', H2_ICO.horn, 'Post an update', 'Your followers see it')) +
      h2Row('/vendor-dashboard/marketing', H2_ICO.qr, 'Marketing', 'Your link, a caption, a printable code') +
      '</div>';
    return wrap;
  }
  // 'Lokali on your phone' (take-home-card, F 2026-12-07 'Wait for redesign'): only
  // for storefronts that take cards, only on phones and tablets. The row opens the
  // existing 'Take payments in one tap' card (moved below, collapsed) instead of it
  // sitting on top of the page.
  function h2PhoneRow(v) {
    var coarse = false;
    try { coarse = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); } catch (e) {}
    if (!coarse || a2hsStandalone()) return;
    checkoutLive(v).then(function (live) {
      if (!live) return;
      var list = document.querySelector('#lok-home2 [data-h2acts]');
      if (!list || list.querySelector('[data-h2phone]')) return;
      list.insertAdjacentHTML('beforeend', h2Row('/vendor-resources/getting-paid#take', H2_ICO.phone, 'Lokali on your phone', 'Open Take a payment from your home screen', '<span class="h2new">New</span>', ' data-h2phone'));
      var row = list.querySelector('[data-h2phone]');
      row.addEventListener('click', function (e) {
        var card = document.querySelector('[data-a2hs-take]');
        if (!card) return; // no card on this phone: the guide link opens instead
        e.preventDefault();
        card.removeAttribute('data-h2-tuck');
        card.style.display = '';
        var show = card.querySelector('[data-ths-show]'); if (show && show.style.display !== 'none') show.click();
        card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  // Pieces other code mounts (milestones, celebration, home-screen cards, grants,
  // the Free share teaser) are moved into the new page so nothing is lost.
  function h2Adopt(home) {
    var more = home.querySelector('.h2more'), side = home.querySelector('.h2side');
    var moved = false;
    var cel = document.querySelector('.lok-gam-celebrate,[data-gam-moment]');
    ['[data-gam-mounted]', '[data-a2hs]'].forEach(function (sel) {
      Array.prototype.forEach.call(document.querySelectorAll(sel), function (n) {
        if (!home.contains(n)) { more.appendChild(n); moved = true; }
        if (n.hasAttribute('data-a2hs-take') && !n.__h2) { n.__h2 = true; n.setAttribute('data-h2-tuck', ''); n.style.display = 'none'; }
      });
    });
    if (cel && !home.contains(cel)) more.insertBefore(cel, more.firstChild);
    var g = document.getElementById('lok-grants');
    if (g && !side.contains(g)) side.appendChild(g);
    var teaser = document.getElementById('lokali-share-teaser');
    if (teaser && !home.contains(teaser)) more.appendChild(teaser);
    return moved;
  }

  function renderNewHome(v, services, products, leadsData, x, ck, gateReady) {
    if (!document.getElementById('lok-h2-css')) {
      var st = document.createElement('style'); st.id = 'lok-h2-css'; st.textContent = H2_CSS; document.head.appendChild(st);
    }
    var greet = document.querySelector('.div-block-40');
    var old = document.getElementById('lok-home2');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    if (!greet || !greet.parentNode) return false; // page markup changed: keep the old home
    var hasListing = services.length > 0 || products.length > 0;
    var home = el('div'); home.id = 'lok-home2';
    var url = v.slug ? ('golokali.com/' + v.slug) : ('golokali.com/vendor?id=' + v.id);
    var status = v.is_active === false ? '<span>Paused</span>'
      : (gateReady ? '<span class="h2dot" aria-hidden="true"></span><span class="h2live">Live</span>' : '<span>Getting ready</span>');
    home.innerHTML = '<h1 class="h2g">' + esc(h2Greeting(v, leadsData)) + '</h1>' +
      '<p class="h2st">' + status + '<span class="h2url" aria-hidden="true">·</span><span class="h2url">' + esc(url) + '</span><span aria-hidden="true">·</span>' +
      '<a href="' + esc(publicListingUrl(v)) + '" target="_blank" rel="noopener">View storefront ↗</a></p>' +
      '<div data-h2top></div><div class="h2cols"><div data-h2main></div></div><div class="h2more"></div>';
    greet.parentNode.insertBefore(home, greet);
    document.documentElement.classList.add('lok-home2');
    var top = home.querySelector('[data-h2top]'), main = home.querySelector('[data-h2main]'), cols = home.querySelector('.h2cols');
    var live = !!gateReady || v.is_active === false;
    if (!live) {
      top.appendChild(h2NotLive(v, hasListing));
      cols.style.display = 'none';
    } else {
      var hero = h2Hero(v, services, products, x, ck, null);
      top.appendChild(hero);
      // Tuesday's email decides the card when one went out in the last 7 days.
      if (!(x.waiting || []).length) h2EmailWeek().then(function (wk) {
        if (!wk || !document.body.contains(hero)) return;
        top.replaceChild(h2Hero(v, services, products, x, ck, wk), hero);
      });
      var h = el('h2', 'h2h'); h.textContent = 'This week'; main.appendChild(h);
      main.appendChild(h2Stats(v, leadsData, x));
      main.appendChild(h2Feed(leadsData, x.reviews));
      cols.appendChild(h2Actions(services, products, leadsData));
      h2PhoneRow(v);
    }
    // Late mounts (milestones and grants load on their own): adopt them for a few seconds.
    var tries = 0;
    (function adopt() { h2Adopt(home); if (++tries < 12) setTimeout(adopt, 500); })();
    return true;
  }

  // ── #90 first-run setup wizard ─────────────────────────────────────────────
  // Fires ONCE, right after admin_open_storefront lands the vendor here
  // (lokali-account.js sets the sessionStorage flag before navigating). Never
  // re-appears on later logins — the persistent nudge is the Listing-Strength
  // gate banner, not this modal. Steps: category → service area → first
  // listing CTA. Every step is skippable (with the won't-go-live warning
  // shown at the step), and the whole wizard closes on ✕.
  var WZ_FLAG = 'lokali_sf_wizard';
  var WZ_SEEN = 'lokali_sf_wizard_seen'; // #101 — once per browsing session for the nameless auto-run

  function maybeRunWizard(v) {
    var flagged = false, seen = false;
    try {
      flagged = sessionStorage.getItem(WZ_FLAG) === '1';
      seen = sessionStorage.getItem(WZ_SEEN) === '1';
    } catch (e) {}
    if (!v) return;
    if (v.is_publish_ready === true) return; // already live somehow — nothing to set up
    // #101 — a vendor-intent SIGNUP lands here directly (no /account card, so
    // no flag) with a nameless storefront; that state can only mean first
    // arrival, so onboard them too (the wizard leads with the name step).
    // Session-gated so ✕ isn't re-nagged on every dashboard nav — the
    // persistent nudge stays the Listing-Strength gate banner.
    if (!flagged && (v.business_name || seen)) return;
    // Don't burn the one-shot flags if the wizard's deps aren't up yet
    // (runSetupWizard bails silently on them) — consume them only once we
    // know the wizard will actually run.
    var SB = window.LokaliSupabaseAPI;
    if (!window.LokaliAPI || !SB || !SB.vendors || !SB.vendors.updateProfile) return;
    try {
      if (flagged) sessionStorage.removeItem(WZ_FLAG);
      sessionStorage.setItem(WZ_SEEN, '1');
    } catch (e) {}
    runSetupWizard(v);
  }

  function runSetupWizard(v) {
    var A = window.LokaliAPI;
    var SB = window.LokaliSupabaseAPI; // partial updates (updateMe would blank unset fields)
    if (!A || !SB || !SB.vendors || !SB.vendors.updateProfile) return;

    var wrap = document.createElement('div');
    wrap.setAttribute('data-sf-wizard', '');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:99990;display:flex;align-items:center;' +
      'justify-content:center;background:rgba(35,29,63,.45);padding:20px;';
    var card = document.createElement('div');
    card.style.cssText = "font-family:'Plus Jakarta Sans',sans-serif;background:#fff;max-width:480px;" +
      'width:100%;border-radius:20px;padding:28px 26px 24px;position:relative;color:#3b3654;' +
      'box-shadow:0 18px 60px rgba(35,29,63,.25);max-height:86vh;overflow:auto;';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'lok-wz-title');
    wrap.appendChild(card);

    var steps = [];
    var stepIdx = 0;
    var opener = document.activeElement; // restore focus here on close

    function esc(s) {
      return String(s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }
    // Escape closes; Tab is contained within the dialog (aria-modal promise).
    function onWzKeydown(e) {
      if (e.key === 'Escape') { close(); return; }
      if (e.key !== 'Tab') return;
      var f = card.querySelectorAll('button, a[href], input');
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
    function close() {
      document.removeEventListener('keydown', onWzKeydown);
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      try { if (opener && opener.focus) opener.focus(); } catch (e) {}
    }
    function next() { stepIdx++; if (stepIdx >= steps.length) close(); else steps[stepIdx](); }

    function shell(title, sub, bodyHtml, opts) {
      opts = opts || {};
      card.innerHTML =
        '<button data-wz-x aria-label="Close" style="position:absolute;top:14px;right:14px;background:none;' +
          'border:none;cursor:pointer;font-size:18px;color:#6E6A85;line-height:1;">✕</button>' +
        '<div style="font-size:12px;line-height:1.45;font-weight:700;letter-spacing:.06em;color:#6002EE;margin-bottom:6px;">' +
          'Step ' + (stepIdx + 1) + ' of ' + steps.length + '</div>' +
        '<h3 id="lok-wz-title" style="font-size:21px;font-weight:700;color:#231d3f;margin:0 0 6px;font-family:inherit;">' + title + '</h3>' +
        '<p style="font-size:14px;line-height:1.55;margin:0 0 16px;">' + sub + '</p>' +
        '<div data-wz-body>' + bodyHtml + '</div>' +
        '<div data-wz-err aria-live="polite" style="display:none;color:#C05621;font-size:13px;line-height:1.45;margin-top:10px;"></div>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;margin-top:18px;gap:12px;">' +
          '<div style="font-size:12.5px;line-height:1.45;color:#6E6A85;max-width:55%;">' +
            'You can skip, but your storefront <strong style="color:#3B2A6B;">won’t go live</strong> until this is set.</div>' +
          '<div style="display:flex;align-items:center;gap:14px;white-space:nowrap;">' +
            '<button type="button" data-wz-skip style="background:none;border:none;padding:0;cursor:pointer;' +
              'font-family:inherit;font-size:14px;color:#6E6A85;text-decoration:underline;">Skip for now</button>' +
            (opts.noContinue ? '' :
              '<button data-wz-next style="background:#6002EE;color:#fff;border:none;cursor:pointer;font-family:inherit;' +
              'font-weight:700;font-size:14px;padding:10px 22px;border-radius:999px;">' + (opts.nextLabel || 'Continue') + '</button>') +
          '</div>' +
        '</div>';
      card.querySelector('[data-wz-x]').addEventListener('click', close);
      card.querySelector('[data-wz-skip]').addEventListener('click', next);
      // Focus follows each swapped-in step (the innerHTML reset drops it to body).
      var fc = card.querySelector('[data-wz-body] input') || card.querySelector('[data-wz-body] a[href]') ||
               card.querySelector('[data-wz-next]') || card.querySelector('[data-wz-skip]');
      setTimeout(function () { try { fc.focus(); } catch (e) {} }, 0);
      return card.querySelector('[data-wz-body]');
    }
    function showErr(msg) {
      var e = card.querySelector('[data-wz-err]');
      if (e) { e.textContent = msg; e.style.display = ''; }
    }
    function pillList(body, items, idKey, nameKey, multi) {
      var sel = {};
      var box = document.createElement('div');
      box.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;';
      items.forEach(function (it) {
        var id = it[idKey], name = it[nameKey] || ('#' + id);
        var b = document.createElement('button');
        b.type = 'button';
        b.textContent = name;
        b.setAttribute('aria-pressed', 'false'); // selected state isn't color-only
        b.style.cssText = 'font-family:inherit;font-size:14px;padding:8px 16px;border-radius:999px;cursor:pointer;' +
          'border:1.5px solid #E4DCF7;background:#FAF7FF;color:#3b3654;';
        b.addEventListener('click', function () {
          if (!multi) { sel = {}; box.querySelectorAll('button').forEach(function (o) {
            o.style.background = '#FAF7FF'; o.style.borderColor = '#E4DCF7'; o.style.color = '#3b3654';
            o.setAttribute('aria-pressed', 'false'); }); }
          var on = !sel[id];
          sel[id] = on;
          if (!on) delete sel[id];
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
          b.style.background = on ? '#6002EE' : '#FAF7FF';
          b.style.borderColor = on ? '#6002EE' : '#E4DCF7';
          b.style.color = on ? '#fff' : '#3b3654';
        });
        box.appendChild(b);
      });
      body.appendChild(box);
      return function () { return Object.keys(sel).map(Number); };
    }
    // Lookup failed/empty: the step body used to clear to a blank box (or hang
    // on "Loading…" with a dead Continue). Inline message + retry; the footer
    // Skip stays live, so the step is never a dead end.
    function stepLoadFail(body, what, retryFn) {
      body.innerHTML = '';
      var m = document.createElement('div');
      m.style.cssText = 'font-size:14px;line-height:1.5;color:#3B2A6B;background:#F1ECFE;' +
        'border:1px solid #E2D6FD;border-radius:12px;padding:12px 14px;';
      m.textContent = 'Couldn’t load ' + what + '. Try again, or use Skip for now and set this later on your profile page.';
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Try again';
      b.style.cssText = 'font-family:inherit;font-weight:700;font-size:14px;color:#fff;background:#6002EE;' +
        'border:none;border-radius:999px;padding:10px 20px;cursor:pointer;margin-top:10px;';
      b.addEventListener('click', retryFn);
      body.appendChild(m);
      body.appendChild(b);
    }

    // Step: business name (#101) — only for storefronts created straight from
    // a vendor-intent signup: the /account upgrade card collects the name
    // before the dashboard is ever reached, but the signup path lands here
    // nameless, and nothing else on the dashboard can set it.
    if (!v.business_name) steps.push(function () {
      var body = shell("What's your business called?",
        'This is the name customers see on The Market.',
        '<input data-wz-name type="text" maxlength="120" placeholder="For example, Hazel &amp; Fern Handmade" ' +
          'style="font-family:inherit;font-size:15px;color:#3b3654;background:#FAF7FF;border:1.5px solid #E4DCF7;' +
          'border-radius:12px;padding:11px 14px;width:100%;box-sizing:border-box;">');
      var input = body.querySelector('[data-wz-name]');
      setTimeout(function () { try { input.focus(); } catch (e) {} }, 60);
      card.querySelector('[data-wz-next]').addEventListener('click', function () {
        var name = (input.value || '').trim();
        if (!name) { showErr('Enter a name (or use Skip for now).'); return; }
        SB.vendors.updateProfile(v.id, { business_name: name }).then(function (res) {
          if (res && res.error) { showErr('That didn\u2019t save. Try again in a minute.'); return; }
          v.business_name = name;
          setId('vendor-name', name); // heading was 'Vendor' until now
          next();
        });
      });
    });

    // Step: category (single pick — more can be added on the profile page later)
    if (!(v.categories_id && v.categories_id.length)) steps.push(function () {
      var body = shell('What do you do?', 'Pick the category that fits your business best.', '<div data-wz-load>Loading categories…</div>');
      var getSel = null;
      // Bound before the fetch so Continue always answers, even mid-load.
      card.querySelector('[data-wz-next]').addEventListener('click', function () {
        var ids = getSel ? getSel() : [];
        if (!ids.length) { showErr('Pick a category (or use Skip for now).'); return; }
        SB.vendors.updateProfile(v.id, { categories_id: ids }).then(function (res) {
          if (res && res.error) { showErr('That didn\u2019t save. Try again in a minute.'); return; }
          next();
        });
      });
      function loadCats() {
        body.innerHTML = '<div>Loading categories…</div>';
        (A.data && A.data.categories ? A.data.categories() : Promise.resolve({ data: [] })).then(function (r) {
          var items = (r && !r.error && r.data) || [];
          if (items.items) items = items.items;
          if (!items.length) { stepLoadFail(body, 'categories', loadCats); return; }
          body.innerHTML = '';
          getSel = pillList(body, items, 'id', 'category_name', false);
        }, function () { stepLoadFail(body, 'categories', loadCats); });
      }
      loadCats();
    });

    // Step: service area (multi pick — a vendor can serve several communities)
    if (!(v.locations_id && v.locations_id.length)) steps.push(function () {
      var body = shell('Where do you serve?', 'Pick every area you serve. Neighbors there will find you.', '<div>Loading areas…</div>');
      var getSel = null;
      // Bound before the fetch so Continue always answers, even mid-load.
      card.querySelector('[data-wz-next]').addEventListener('click', function () {
        var ids = getSel ? getSel() : [];
        if (!ids.length) { showErr('Pick at least one area (or use Skip for now).'); return; }
        SB.vendors.updateProfile(v.id, { locations_id: ids }).then(function (res) {
          if (res && res.error) { showErr('That didn\u2019t save. Try again in a minute.'); return; }
          next();
        });
      });
      function loadAreas() {
        body.innerHTML = '<div>Loading areas…</div>';
        (A.data && A.data.locations ? A.data.locations() : Promise.resolve({ data: [] })).then(function (r) {
          var items = (r && !r.error && r.data) || [];
          if (items.items) items = items.items;
          if (!items.length) { stepLoadFail(body, 'areas', loadAreas); return; }
          body.innerHTML = '';
          getSel = pillList(body, items, 'id', 'location_name', true);
        }, function () { stepLoadFail(body, 'areas', loadAreas); });
      }
      loadAreas();
    });

    // Step: business address (2026-10-02, F: "make people add their address
    // when they first get to their dashboard"). The publish gate has needed it
    // since 2026-09-21 (patch_publish_gate_profile.sql), but the wizard sent
    // vendors straight to listings and nobody went back to the profile for
    // it. Same server-side resolve as the profile embed (SEC-050): the route
    // writes the formatted text + geo itself with the service role; the
    // owner-grant write below is the text-only fallback when the route is
    // down or unreachable, so a geocoder outage never blocks the vendor.
    if (!(v.address && String(v.address).trim())) steps.push(function () {
      var body = shell('Where is your business based?',
        'Never shown to customers. We use it to confirm you’re in the neighborhood you list under. A home address is fine.',
        '<input data-wz-addr type="text" maxlength="300" autocomplete="street-address" ' +
          'placeholder="Street, city and ZIP" aria-label="Business address" ' +
          'style="font-family:inherit;font-size:15px;color:#3b3654;background:#FAF7FF;border:1.5px solid #E4DCF7;' +
          'border-radius:12px;padding:11px 14px;width:100%;box-sizing:border-box;">',
        { nextLabel: 'Save and continue' });
      var input = body.querySelector('[data-wz-addr]');
      var btn = card.querySelector('[data-wz-next]');
      setTimeout(function () { try { input.focus(); } catch (e) {} }, 60);
      var ADDR_API = ((typeof window.LOKALI_BILLING_BASE === 'string' && window.LOKALI_BILLING_BASE)
          ? window.LOKALI_BILLING_BASE
          : 'https://lokali-api.vercel.app/api/lokali').replace(/\/$/, '') + '/address/resolve';
      // Mirrors _resolveAddress in lokali-profile-page-embed.js: {ok:true,
      // formatted?} on success, {ok:false, message} on a refused address
      // (non-US, bare PO Box, not found), and a plain {ok:true} on any
      // route/network failure so the save proceeds text-only.
      function resolveAddr(addr) {
        var AU = window.LokaliAuth;
        if (!AU || typeof AU.token !== 'function' || typeof fetch !== 'function') return Promise.resolve({ ok: true });
        var timeout = new Promise(function (res) { setTimeout(function () { res({ ok: true }); }, 10000); });
        var lookup = AU.token().then(function (jwt) {
          if (!jwt) return { ok: true };
          return fetch(ADDR_API, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwt },
            body: JSON.stringify({ address: addr })
          }).then(function (res) {
            if (!res.ok) return { ok: true };
            return res.json().then(function (d) {
              if (!d || typeof d.ok !== 'boolean') return { ok: true };
              if (!d.ok) return { ok: false, message: d.message || 'We couldn’t verify that address. Check it and try again, or use Skip for now.' };
              return { ok: true, formatted: d.formatted || null };
            });
          });
        }).catch(function () { return { ok: true }; });
        return Promise.race([lookup, timeout]);
      }
      function busy(on) {
        btn.disabled = !!on;
        btn.style.opacity = on ? '.6' : '';
        btn.textContent = on ? 'Saving…' : 'Save and continue';
      }
      btn.addEventListener('click', function () {
        var addr = (input.value || '').trim();
        if (!addr) { showErr('Enter your address (or use Skip for now).'); return; }
        if (btn.disabled) return;
        busy(true);
        resolveAddr(addr).then(function (r) {
          if (!r.ok) { busy(false); showErr(r.message); return; }
          var finalAddr = r.formatted || addr;
          // The gate only needs non-blank text; write it through the owner
          // grant so a down route still leaves the address on file.
          return SB.vendors.updateProfile(v.id, { address: finalAddr }).then(function (res) {
            if (res && res.error) { busy(false); showErr('That didn\u2019t save. Try again in a minute.'); return; }
            v.address = finalAddr;
            next();
          });
        }).catch(function () { busy(false); showErr('That didn\u2019t save. Try again in a minute.'); });
      });
    });

    // Step: first listing — out-and-back CTA into the real add-service/product
    // forms (decision: reuse them rather than duplicate a mini-form here).
    steps.push(function () {
      // Name what is still missing for the gate, each as a deep link, so the
      // last step never leaves a vendor guessing where the profile fields are.
      var needAddr = !(v.address && String(v.address).trim());
      var needDesc = !(v.business_description && String(v.business_description).trim());
      var left = [];
      if (needAddr) left.push('your address');
      if (needDesc) left.push('a description');
      var profHref = '/vendor-dashboard/profile#' + (needAddr ? 'lok-sec-business' : 'lok-sec-about');
      var profLink = '<a href="' + profHref + '" style="color:#6002EE;text-decoration:underline;font-weight:600;">profile</a>';
      shell('Add your first service or product',
        'This is what customers can actually book or buy. Your storefront goes live once a listing is up' +
          (left.length ? ' and your ' + profLink + ' has ' + left.join(' and ') : '') + '.',
        '<div style="display:flex;gap:10px;flex-wrap:wrap;">' +
          '<a href="/vendor-dashboard/services" style="flex:1;min-width:150px;text-align:center;background:#6002EE;color:#fff;' +
            'font-weight:700;font-size:14px;padding:12px 18px;border-radius:12px;text-decoration:none;font-family:inherit;">Add a service</a>' +
          '<a href="/vendor-dashboard/products" style="flex:1;min-width:150px;text-align:center;background:#F1ECFE;color:#3B2A6B;' +
            'border:1.5px solid #E2D6FD;font-weight:700;font-size:14px;padding:12px 18px;border-radius:12px;text-decoration:none;font-family:inherit;">Add a product</a>' +
        '</div>', { noContinue: true });
    });

    if (!steps.length) return;
    document.body.appendChild(wrap);
    document.addEventListener('keydown', onWzKeydown);
    steps[0]();
  }

  // Load-failure card: after the retry budget is spent the page used to sit on
  // the static Webflow placeholders with no hint anything failed. Inline card
  // with a Retry button, mounted above the listing-strength card.
  function showLoadError() {
    mainReady(); // never leave the page blank behind the load cover
    var box = document.querySelector('[data-dash-load-err]');
    if (!box) {
      box = document.createElement('div');
      box.setAttribute('data-dash-load-err', '');
      box.setAttribute('role', 'alert');
      box.style.cssText = "font-family:'Plus Jakarta Sans',sans-serif;display:flex;align-items:center;" +
        'flex-wrap:wrap;gap:12px;background:#F1ECFE;border:1px solid #E2D6FD;border-radius:12px;' +
        'padding:14px 16px;margin:0 0 16px;font-size:14px;line-height:1.5;color:#3B2A6B;';
      box.innerHTML = '<span style="flex:1;min-width:200px;">We couldn’t load your dashboard. ' +
        'Check your connection and try again.</span>' +
        '<button type="button" data-dash-load-retry style="font-family:inherit;font-weight:700;font-size:14px;' +
        'color:#fff;background:#6002EE;border:none;border-radius:999px;padding:10px 22px;cursor:pointer;min-height:44px;">Try again</button>';
      var anchor = document.querySelector('[data-listing-strength]');
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(box, anchor);
      else document.body.insertBefore(box, document.body.firstChild);
      box.querySelector('[data-dash-load-retry]').addEventListener('click', function () {
        box.style.display = 'none';
        _initRetries = 0;
        init();
      });
    }
    box.style.display = 'flex';
  }
  function hideLoadError() {
    var box = document.querySelector('[data-dash-load-err]');
    if (box) box.style.display = 'none';
  }

  function init() {
    if (!window.LokaliDashboard || !window.LokaliDashboard.requireAuth()) return;


    if (!(window.LokaliAPI && window.LokaliAPI.vendors)) { setTimeout(init, 300); return; }

    Promise.all([
      window.LokaliAPI.vendors.me(),
      window.LokaliAPI.services.getMine(false),
      window.LokaliAPI.products.getMine(false),
      // Leads for the "Leads this month" stat card — same endpoint the
      // analytics page uses, so the two numbers always agree. Best-effort.
      (window.LokaliAPI.leads && window.LokaliAPI.leads.analytics)
        ? window.LokaliAPI.leads.analytics().catch(function () { return null; })
        : Promise.resolve(null)
    ]).then(function (r) {
      var vendorRes = r[0];
      if (vendorRes.error || !vendorRes.data) {
        // Only a genuine auth failure goes to /login. Transient errors (rate
        // limits, cold starts, network blips) retry instead
        // — bouncing a signed-in vendor to /login on a 429 looked like a
        // forced logout.
        if (vendorRes.status === 401 || vendorRes.status === 403) {
          window.location.href = '/login';
          return;
        }
        if (_initRetries < 2) {
          _initRetries++;
          setTimeout(init, 4000 * _initRetries);
          return;
        }
        showLoadError(); // retry budget spent — never fail silent
        return;
      }
      hideLoadError();
      var v = vendorRes.data.vendor || vendorRes.data;
      var leadsRes = r[3];
      var leadsData = leadsRes && !leadsRes.error ? (leadsRes.data != null ? leadsRes.data : leadsRes) : null;
      var services = toArr(r[1].data), products = toArr(r[2].data);
      // Home extras, every one best-effort: plan (chip + checkup gating),
      // portfolio photos + booking config (checkup), share count (tile),
      // public reviews (feed). A miss degrades that one element, never the page.
      var A = window.LokaliAPI, S = window.LokaliSupabaseAPI;
      function soft(p) { return (p && p.then ? p : Promise.resolve(null)).catch(function () { return null; }); }
      function data(res) { return res && !res.error ? (res.data != null ? res.data : res) : null; }
      return Promise.all([
        soft(A.plans && A.plans.getMyBilling ? A.plans.getMyBilling() : null),
        soft(S && S.photos && S.photos.list ? S.photos.list('vendor', v.id) : null),
        soft(S && S.availability && S.availability.getConfig ? S.availability.getConfig(v.id) : null),
        soft(A.share && A.share.count ? A.share.count(v.id) : null),
        soft(A.reviews && A.reviews.forVendor ? A.reviews.forVendor(v.id) : null),
        // Waiting inquiries for 'Your next step' (2026-09-17): a person beats a checkup item.
        soft(A.leads && A.leads.getMine ? A.leads.getMine() : null),
        // This week, one thing (F 2026-11-22): the latest posts tell whether one went out this week.
        soft(S && S.posts && S.posts.forVendor ? S.posts.forVendor(v.id, 3) : null),
        // Follower count (a number, never who) so small storefronts get 'share' first.
        soft(S && S.posts && S.posts.followerStats ? S.posts.followerStats() : null)
      ]).then(function (x) {
        render(v, services, products, leadsData, {
          billing: data(x[0]),
          photos: toArr(data(x[1])),
          cfg: data(x[2]),
          shares: data(x[3]),
          reviews: toArr(data(x[4])),
          waiting: waitingLeads(data(x[5])),
          wonRows: ((data(x[5]) || {}).inquiries) || [],   // #194: full rows carry won_value_cents
          posts: toArr(data(x[6])),
          followers: data(x[7])
        });
        maybeRunWizard(v); // #90 first-run setup wizard (one-shot, flag-gated)
      });
    }).catch(function () {
      // Hard rejection (thrown error anywhere in the chain) — same budget + card.
      if (_initRetries < 2) {
        _initRetries++;
        setTimeout(init, 4000 * _initRetries);
        return;
      }
      showLoadError();
    });
  }

  var _initRetries = 0;
  try { window.LokaliHome = { buildFeed: buildFeed, sparkline: sparkline, deltaChip: deltaChip, whenLabel: whenLabel, pickGreeting: pickGreeting }; } catch (e) {}

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
