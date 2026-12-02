/**
 * Lokali — Homepage "Meet your neighbors" strip, v4 face cards (2026-12).
 *
 * Injects a section right after the hero (above lokali-home.js's "Shop by
 * category") with up to 4 live publish-ready vendors. v4 (F 2026-12-02): the
 * card leads with the OWNER'S FACE in a large circle on a soft lavender band
 * (v3's work photo on top read as a twin of the category cards right below),
 * then first name, business name, a "what they do" line (F 2026-12-02,
 * option B: the vendor's first service = lowest-sort_order subcategory, else
 * the category name), the storefront's tagline (desktop only), a
 * Founding vendor pill and "Visit storefront". FACES ONLY (F 2026-12-02):
 * a storefront without owner_photo is not shown in this strip (it still shows
 * everywhere else). Founding vendors sort first; within the week the set is a
 * deterministic shuffle seeded by the Monday-of-week date in America/Chicago
 * (no server state).
 *
 * Data = one direct anon read through window.LokaliSupabaseReady (the
 * spotlight-home pattern) carrying the Meet-the-Vendor owner fields
 * (owner_name/owner_photo — NOT in the adapter's VENDOR_LIST_COLS, which is
 * why this does not go through vendors.list). RLS gates the rows;
 * is_publish_ready is filtered server-side. Failure or empty = NOTHING
 * injected, homepage unchanged.
 *
 * A vendor with a face photo but no owner_name renders business-led (business
 * name in the headline slot). A face that fails to load falls back to an
 * initials circle. Vendor-authored text lands via textContent only.
 *
 * Deploy: Webflow REGISTERED script `lokalineighbors` (page-level on Home) —
 * a version bump is a re-register with the new @1.4.N URL + SRI hash, NOT a
 * freeform-tag sweep (the Data API 406s script tags in Home's freeform code).
 * Keep this file byte-identical in scripts/ and lokali-webflow-scripts/scripts/.
 */
(function () {
  'use strict';

  var STYLE_ID = 'lok-nb-style';
  var MAX_CARDS = 4;

  // Storefronts never shown in the strip (F 2026-08-31: Pancha Ventures is the
  // founding-counter anchor/test fixture, not a discovery surface; Rowdy Digital
  // held back for now so longer-live vendors keep the 4 slots — remove when F
  // says so). Overridable per-page via window.LOKALI_NEIGHBORS_EXCLUDE = ['slug', ...].
  var EXCLUDE_SLUGS = (Array.isArray(window.LOKALI_NEIGHBORS_EXCLUDE) && window.LOKALI_NEIGHBORS_EXCLUDE.length)
    ? window.LOKALI_NEIGHBORS_EXCLUDE.map(String)
    : ['pancha-ventures', 'rowdy-digital',
       // F 2026-12-02 ("hold out all seven"): owner photos that are not a clear
       // single face in the circle (hands only, groups, far-away figures). Take
       // a slug out again once that vendor has a headshot.
       'seams-of-secrets', 'embrace-change-art-reiki-creative-wellness', 'a7-business-plaza',
       'ttr-crossfit', 'baby-pima-usa', 'stacy-sepulvado', 'dulce-vida-event-company',
       // F 2026-12-02: keep Umoh (Echoed) off the homepage until F says otherwise.
       'echoed-reflections-videography'];

  function focusPos(x, y) { // focal point (patch_focus_all_photos.sql, F 2026-11-21); '' = keep centering
    if (x == null || y == null || x === '' || y === '') return '';
    x = Math.max(0, Math.min(100, Math.round(Number(x)))); y = Math.max(0, Math.min(100, Math.round(Number(y))));
    return (isFinite(x) && isFinite(y)) ? x + '% ' + y + '%' : '';
  }
  function injectStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var css =
      '.lok-nb{font-family:"Plus Jakarta Sans",sans-serif;background:#fff;padding:84px 0;}' +
      '.lok-nb-inner{max-width:1240px;margin:0 auto;padding:0 40px;}' +
      '.lok-nb-head{display:flex;align-items:flex-end;justify-content:space-between;gap:24px;margin-bottom:30px;flex-wrap:wrap;}' +
      '.lok-nb-title{font-size:38px;font-weight:800;letter-spacing:-.025em;line-height:1.1;color:#1A1829;margin:0;}' +
      '.lok-nb-sub{font-size:16px;color:#4A4761;margin:10px 0 0;}' +
      '.lok-nb-all{font-size:15px;font-weight:700;color:#6002EE;text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:1.5px;white-space:nowrap;}' +
      '.lok-nb-all:hover{color:#4B02BB;}' +
      '.lok-nb-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:22px;align-items:stretch;}' +
      // Market card edges (v1.4.452): 1px #DEDAEE + the contact shadow.
      '.lok-nb-card{display:flex;flex-direction:column;min-width:0;background:#fff;border:1px solid #DEDAEE;border-radius:18px;' +
        'box-shadow:0 1px 2px rgba(40,32,90,.08),0 4px 14px rgba(40,32,90,.06);overflow:hidden;text-decoration:none;' +
        'transition:transform .2s ease,box-shadow .2s ease;}' +
      '.lok-nb-card:hover{transform:translateY(-2px);box-shadow:0 2px 4px rgba(40,32,90,.08),0 12px 28px rgba(96,2,238,.12);}' +
      // v4: lavender band + the face circle overlapping it (no work photo).
      '.lok-nb-band{height:76px;background:#F3EBFF;flex-shrink:0;}' +
      '.lok-nb-body{padding:0 16px 16px;display:flex;flex-direction:column;align-items:center;text-align:center;flex:1;}' +
      '.lok-nb-face,.lok-nb-initials{width:132px;height:132px;border-radius:50%;flex-shrink:0;margin-top:-58px;box-sizing:border-box;' +
        'border:4px solid #fff;box-shadow:0 2px 8px rgba(40,32,90,.14);}' +
      '.lok-nb-face{object-fit:cover;background:#F3EBFF;display:block;}' +
      '.lok-nb-initials{display:flex;align-items:center;justify-content:center;font-size:40px;font-weight:700;color:#6002EE;background:#E9E0FB;}' +
      '.lok-nb-who{margin-top:12px;min-width:0;max-width:100%;overflow-wrap:anywhere;}' +
      '.lok-nb-name{font-size:18px;font-weight:800;letter-spacing:-.015em;line-height:1.15;color:#1A1829;}' +
      '.lok-nb-biz{margin-top:3px;font-size:13px;font-weight:600;color:#4A4761;line-height:1.3;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;}' +
      '.lok-nb-does{margin-top:6px;font-size:13px;font-weight:700;line-height:1.35;color:#4B02BB;}' +
      '.lok-nb-tag{margin:10px 0 0;font-size:14px;line-height:1.5;color:#4A4761;overflow:hidden;display:-webkit-box;' +
        '-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere;word-break:break-word;}' +
      '.lok-nb-foot{display:flex;align-items:center;justify-content:center;gap:10px 14px;margin-top:auto;padding-top:14px;flex-wrap:wrap;}' +
      '.lok-nb-founding{display:inline-flex;align-items:center;gap:5px;font-size:10px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;' +
        'color:#4B02BB;background:#F3EBFF;border:1px solid #D9C8FB;border-radius:999px;padding:4px 9px;}' +
      '.lok-nb-cta{display:inline-flex;align-items:center;min-height:28px;font-size:14px;font-weight:700;color:#6002EE;text-decoration:underline;text-underline-offset:3px;text-decoration-thickness:1.5px;}' +
      '@media(max-width:1149px){.lok-nb-grid{gap:16px;}.lok-nb-name{font-size:16.5px;}}' +
      '@media(max-width:991px){.lok-nb{padding:48px 0;}.lok-nb-inner{padding:0 24px;}.lok-nb-grid{grid-template-columns:repeat(2,minmax(0,1fr));}.lok-nb-title{font-size:30px;}}' +
      '@media(max-width:767px){.lok-nb-inner{padding:0 16px;}.lok-nb-grid{gap:12px;}.lok-nb-card{border-radius:16px;}.lok-nb-band{height:62px;}' +
        '.lok-nb-body{padding:0 10px 12px;}.lok-nb-who{margin-top:10px;}.lok-nb-face,.lok-nb-initials{width:112px;height:112px;margin-top:-48px;font-size:34px;}' +
        '.lok-nb-name{font-size:16px;}.lok-nb-biz{font-size:12px;}.lok-nb-does{font-size:12.5px;}.lok-nb-tag{display:none;}' + // the tagline would clip at this width
        '.lok-nb-foot{padding-top:8px;gap:4px 8px;}.lok-nb-founding{font-size:9px;padding:3px 7px;}.lok-nb-cta{font-size:13px;}' +
        '.lok-nb-long{display:none;}}' + // "Founding" + "Visit" so the foot stays one row on phones
      '@media(prefers-reduced-motion:reduce){.lok-nb-card{transition:none;}}';
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = css;
    document.head.appendChild(s);
  }

  // ---- weekly deterministic rotation --------------------------------------
  function weekKey() {
    var parts, y, m, d;
    try {
      parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date()).split('-');
      y = +parts[0]; m = +parts[1]; d = +parts[2];
    } catch (e) {
      var n = new Date(); y = n.getFullYear(); m = n.getMonth() + 1; d = n.getDate();
    }
    var dt = new Date(Date.UTC(y, m - 1, d));
    var dow = dt.getUTCDay();
    dt.setUTCDate(dt.getUTCDate() - ((dow + 6) % 7));
    return dt.toISOString().slice(0, 10);
  }

  function hashStr(s) {
    var h = 1779033703;
    for (var i = 0; i < s.length; i++) {
      h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return h >>> 0;
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 1831565813) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function weeklyPick(vendors) {
    var rnd = mulberry32(hashStr(weekKey()));
    var arr = vendors.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    arr = arr.slice(0, MAX_CARDS);
    // Founding vendors lead (stable within the shuffled order).
    var f = [], rest = [];
    for (var k = 0; k < arr.length; k++) (arr[k].is_founding_member === true ? f : rest).push(arr[k]);
    return f.concat(rest);
  }

  // ---- rendering ----------------------------------------------------------
  function initials(name) {
    var p = String(name || '').trim().split(/\s+/);
    var a = (p[0] || '')[0] || '';
    var b = (p.length > 1 ? p[p.length - 1] : '')[0] || '';
    return (a + b).toUpperCase() || 'L';
  }

  // First name only (F 2026-12-02). Two owners keep both first names:
  // "Dana Tagliabue & Oscar Munoz" -> "Dana & Oscar", "Carola & Robert" stays.
  function firstNames(name) {
    return String(name || '').split(/\s*(?:&|\band\b)\s*/i).map(function (part) {
      var w = part.trim().split(/\s+/)[0] || '';
      return w ? w.charAt(0).toUpperCase() + w.slice(1) : '';
    }).filter(Boolean).join(' & ');
  }

  function vendorHref(v) {
    var slug = String(v.slug || '').trim();
    return slug ? ('/' + encodeURIComponent(slug)) : ('/vendor?id=' + encodeURIComponent(v.id));
  }

  // CLEAN-P23: sized variants through the Storage render endpoint (helper in
  // lokali-supabase-client.js as window.LokaliImg; absent = the full object).
  function imgSet(img, url, w) {
    var I = window.LokaliImg;
    if (I && typeof I.set === 'function') I.set(img, url, w); else img.src = url;
  }

  var CROWN_SVG = '<svg width="11" height="11" viewBox="0 0 24 24" fill="#6002EE" aria-hidden="true"><path d="M2 8l5 4 5-8 5 8 5-4-2 12H4L2 8z"/></svg>';

  function card(v, does) {
    var a = document.createElement('a');
    a.className = 'lok-nb-card';
    a.href = vendorHref(v);

    // Person-first when owner_name exists; business-led fallback otherwise.
    var ownerName = firstNames(v.owner_name);
    var headline = ownerName || String(v.business_name || 'Local business');
    var faceUrl = String(v.owner_photo || '').trim(); // faces only: the caller filters on it
    var facePos = focusPos(v.owner_focus_x, v.owner_focus_y);

    var band = document.createElement('div');
    band.className = 'lok-nb-band';
    a.appendChild(band);

    var body = document.createElement('div');
    body.className = 'lok-nb-body';

    var ini = document.createElement('div');
    ini.className = 'lok-nb-initials';
    ini.textContent = initials(headline);
    if (faceUrl) {
      var img = document.createElement('img');
      img.className = 'lok-nb-face';
      imgSet(img, faceUrl, 320);
      if (facePos) img.style.objectPosition = facePos;
      img.alt = headline + (ownerName && v.business_name && v.business_name !== ownerName ? ' of ' + v.business_name : '');
      img.loading = 'lazy';
      // A blocked/failed photo (corporate web filters refuse api.golokali.com
      // while Webflow's CDN loads fine) falls back to the initials circle.
      img.addEventListener('error', function () { if (img.parentNode) img.parentNode.replaceChild(ini, img); });
      body.appendChild(img);
    } else {
      body.appendChild(ini);
    }
    var names = document.createElement('div');
    names.className = 'lok-nb-who';
    var name = document.createElement('div');
    name.className = 'lok-nb-name';
    name.textContent = headline;
    names.appendChild(name);
    if (ownerName && v.business_name && v.business_name !== ownerName) {
      var biz = document.createElement('div');
      biz.className = 'lok-nb-biz';
      biz.textContent = v.business_name;
      names.appendChild(biz);
    }
    if (does) {
      var doesEl = document.createElement('div');
      doesEl.className = 'lok-nb-does';
      doesEl.textContent = does;
      names.appendChild(doesEl);
    }
    body.appendChild(names);

    // The storefront's own tagline (F 2026-10-14: tagline, not the bio). URLs
    // stripped (an unbroken link token overflows sideways), capped at a word
    // boundary; the 3-line CSS clamp is the visual guard.
    var tag = String(v.business_tagline || '').replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' ').trim();
    if (tag.length > 120) {
      tag = tag.slice(0, 120);
      var sp = tag.lastIndexOf(' ');
      if (sp > 70) tag = tag.slice(0, sp);
      tag += '…';
    }
    if (tag) {
      var tagEl = document.createElement('p');
      tagEl.className = 'lok-nb-tag';
      tagEl.textContent = tag;
      body.appendChild(tagEl);
    }

    var foot = document.createElement('div');
    foot.className = 'lok-nb-foot';
    if (v.is_founding_member === true) {
      var fnd = document.createElement('span');
      fnd.className = 'lok-nb-founding';
      fnd.innerHTML = CROWN_SVG; // static SVG only — vendor text never lands here
      fnd.appendChild(document.createTextNode('Founding'));
      var fv2 = document.createElement('span');
      fv2.className = 'lok-nb-long';
      fv2.textContent = '\u00a0vendor';
      fnd.appendChild(fv2);
      foot.appendChild(fnd);
    }
    var cta = document.createElement('span');
    cta.className = 'lok-nb-cta';
    cta.textContent = 'Visit';
    var cta2 = document.createElement('span');
    cta2.className = 'lok-nb-long';
    cta2.textContent = '\u00a0storefront';
    cta.appendChild(cta2);
    foot.appendChild(cta);
    body.appendChild(foot);

    a.appendChild(body);
    return a;
  }

  function buildSection(picks, does) {
    var sec = document.createElement('section');
    sec.className = 'lok-nb';
    sec.id = 'lok-neighbors';

    var inner = document.createElement('div');
    inner.className = 'lok-nb-inner';

    var head = document.createElement('div');
    head.className = 'lok-nb-head';
    var hwrap = document.createElement('div');
    var h = document.createElement('h2');
    h.className = 'lok-nb-title';
    h.textContent = 'Meet your neighbors';
    var sub = document.createElement('p');
    sub.className = 'lok-nb-sub';
    // F 2026-11-22 homepage words v2 (the attorney/plumber/woodworker trio, used once on the page)
    sub.textContent = 'The attorney, the plumber, the woodworker down the road. New faces every week.';
    hwrap.appendChild(h); hwrap.appendChild(sub);
    var all = document.createElement('a');
    all.className = 'lok-nb-all';
    all.href = '/the-market';
    all.textContent = 'See everyone in the Market';
    head.appendChild(hwrap); head.appendChild(all);
    inner.appendChild(head);

    var grid = document.createElement('div');
    grid.className = 'lok-nb-grid';
    for (var i = 0; i < picks.length; i++) grid.appendChild(card(picks[i], does && does[String(picks[i].id)]));
    inner.appendChild(grid);

    sec.appendChild(inner);
    return sec;
  }

  function insertSection(sec) {
    // 2026-10 homepage: right after the hero, so "Shop by category"
    // (lokali-home.js, inserted before .wi-section) always follows it.
    var hero = document.querySelector('section.hero');
    if (hero && hero.parentNode) { hero.parentNode.insertBefore(sec, hero.nextSibling); return true; }
    var anchor = document.querySelector('.wi-section') || document.querySelector('.section-3');
    if (!anchor || !anchor.parentNode) return false;
    anchor.parentNode.insertBefore(sec, anchor);
    return true;
  }

  // Hand-set "what they do" words (F 2026-12-02, "use these"), keyed by slug,
  // for storefronts whose first subcategory reads oddly. These win over the
  // taxonomy and do NOT follow later changes to the storefront: edit here.
  var DOES_WORDS = {
    'paperloom': 'Party d\u00e9cor & paper goods',
    'cherry-dot-store': 'Custom apparel & gifts',
    'altar-aqua-studio': 'Original art',
    'enchanted-creations-forever-gifts': 'Kids\u2019 party setups & gifts',
    'mias-table': 'Southern comfort food',
    'moco-soda-co': 'Mobile soda bar',
    'the-og-pour-mobile-bar': 'Mobile bartending',
    'the-woodlands-content-studio': 'Podcast & video studio',
    'yeehatx': 'Custom hat bar',
    'laso-business-consulting': 'Business consulting',
    'sceptyr': 'Wealth planning',
    'grounding-fitness': 'Personal training & massage',
    'aniko-lifestyle-wellness': 'Wellness education'
  };

  // "What they do" per picked vendor: { vendorId: label }. Two small anon
  // reads (subcategory + category, both public taxonomy). Any failure = {} and
  // the cards render without the line; this never blocks the strip.
  function arr(x) { return Array.isArray(x) ? x : []; }
  function loadDoes(c, picks) {
    var slugs = [], catIds = [];
    picks.forEach(function (v) {
      arr(v.subcategories).forEach(function (s) { s = String(s || ''); if (s && slugs.indexOf(s) === -1) slugs.push(s); });
      arr(v.categories_id).forEach(function (id) { if (id != null && catIds.indexOf(id) === -1) catIds.push(id); });
    });
    function safe(q) { return Promise.resolve(q).then(function (r) { return (r && !r.error && Array.isArray(r.data)) ? r.data : []; }, function () { return []; }); }
    var subsP = slugs.length
      ? safe(c.from('subcategory').select('category_id,slug,label,sort_order').eq('is_active', true).in('slug', slugs))
      : Promise.resolve([]);
    var catsP = catIds.length
      ? safe(c.from('category').select('id,category_name').in('id', catIds))
      : Promise.resolve([]);
    return Promise.all([subsP, catsP]).then(function (res) {
      var out = {};
      picks.forEach(function (v) {
        var mine = arr(v.subcategories).map(String), cats = arr(v.categories_id).map(String), best = null;
        res[0].forEach(function (r) {
          if (!r || !r.label || mine.indexOf(String(r.slug)) === -1) return;
          var inCat = cats.indexOf(String(r.category_id)) !== -1 ? 0 : 1; // same slug can exist under two categories
          var so = Number(r.sort_order); if (!isFinite(so)) so = 9999;
          if (!best || inCat < best.inCat || (inCat === best.inCat && so < best.so)) best = { inCat: inCat, so: so, label: String(r.label) };
        });
        var label = best ? best.label : '';
        var own = DOES_WORDS[String(v.slug || '')];
        if (own) label = own;
        if (!label && cats.length) {
          res[1].forEach(function (r) { if (!label && r && String(r.id) === cats[0]) label = String(r.category_name || ''); });
        }
        label = label.replace(/\s+/g, ' ').trim();
        if (label) out[String(v.id)] = label;
      });
      return out;
    }).catch(function () {
      var out = {}; // taxonomy unreachable: the hand-set words still show
      picks.forEach(function (v) { var w = DOES_WORDS[String(v.slug || '')]; if (w) out[String(v.id)] = w; });
      return out;
    });
  }

  // ---- boot ---------------------------------------------------------------
  function start() {
    if (!document.querySelector('.wi-section') && !document.querySelector('.section-3')) return; // homepage only
    if (!window.LokaliSupabaseReady || !window.LokaliSupabaseReady.then) return;
    var client;
    window.LokaliSupabaseReady.then(function (c) {
      client = c;
      return c.from('vendors')
        .select('id,slug,business_name,business_tagline,owner_name,owner_photo,' +
                'is_founding_member,is_active,owner_focus_x,owner_focus_y,categories_id,subcategories')
        .eq('is_publish_ready', true)
        .limit(100);
    }).then(function (res) {
      if (!res || res.error || !Array.isArray(res.data)) return;
      var vendors = res.data.filter(function (v) {
        return v && v.is_active !== false &&
          String(v.owner_photo || '').trim() !== '' && // faces only (F 2026-12-02)
          EXCLUDE_SLUGS.indexOf(String(v.slug || '')) === -1;
      });
      if (!vendors.length) return; // empty = homepage unchanged
      var picked = weeklyPick(vendors);
      return loadDoes(client, picked).then(function (does) {
        injectStyle();
        insertSection(buildSection(picked, does));
      });
    }).catch(function (e) {
      try { console.warn('[lokali-neighbors] skipped:', e && e.message); } catch (x) {}
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
