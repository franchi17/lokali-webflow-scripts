/*
 * lokali-supabase-client.js
 * ---------------------------------------------------------------------------
 * The browser's connection to Supabase — the replacement for the Xano base
 * URLs in lokali-api-client.js. Built for the Xano -> Supabase migration;
 * updated for the Clerk -> Supabase Auth migration (Phase D).
 *
 * WHAT IT DOES
 *   1. Creates a Supabase client using the project URL + PUBLISHABLE key. Both
 *      are safe in the browser — they're public by design; the Row-Level
 *      Security policies (rls.sql) are what actually protect the data.
 *   2. supabase-js OWNS auth sessions now (Supabase Auth — sign-in happens in
 *      lokali-auth.js). Sessions persist in localStorage, tokens auto-refresh,
 *      and OAuth / email-confirmation / recovery codes in the URL are picked up
 *      automatically (PKCE flow). RLS identity is `auth.uid()` (the
 *      auth.users uuid), matched against `app_user.auth_user_id`. Logged-out
 *      visitors are anonymous (fine for the public read paths).
 *
 * USAGE: `await window.LokaliSupabaseReady;` then use
 *   `window.LokaliSupabase.from('vendors').select(...)` etc.
 * ---------------------------------------------------------------------------
 */
(function () {
  'use strict';

  // Public config. Safe to ship in client code (protected by RLS). Overridable
  // via window vars if we ever point at a different project.
  var SUPABASE_URL =
    (typeof window !== 'undefined' && window.LOKALI_SUPABASE_URL) ||
    'https://api.golokali.com';
  var SUPABASE_PUBLISHABLE_KEY =
    (typeof window !== 'undefined' && window.LOKALI_SUPABASE_PUBLISHABLE_KEY) ||
    'sb_publishable_--wRW6DD_9ZCBqfb0kJUww_0lzfzs39';

  // CLEAN-P23 (2026-09-16): card-size image variants. Every card, strip and
  // avatar used to download the FULL stored object (1600-edge gallery photos,
  // up to 5.5 MB for pre-P9 uploads) for a 100-400 px render. Supabase Storage
  // image transformations are enabled on the project, so those surfaces now ask
  // for a long-edge-capped variant instead:
  //   /storage/v1/object/public/<path>
  //     -> /storage/v1/render/image/public/<path>?width=W&height=W&resize=contain&quality=70
  // resize=contain with BOTH sides = a W x W bounding box, aspect kept (width
  // alone keeps the original height and crops — verified 2026-09-16). The full
  // object stays the source for the lightbox, the item-page hero and every
  // Worker-emitted og:image. set() falls back to the stored object when the
  // render misses (400 for a deleted/renamed object) and stops the consumer's
  // own error handler from firing for that miss, so the initials/remove
  // fallbacks only run when the ORIGINAL fails too. GIF/SVG (the upload
  // pipeline's NO_RECODE kinds) and non-vendor-media URLs pass through
  // untouched. Billing: transformations are metered per origin image per month
  // (Pro plan: an included allowance, then per 1,000) — a few dollars at
  // today's ~400 objects.
  window.LokaliImg = (function () {
    var RE = /^(https?:\/\/[^/?#]+)\/storage\/v1\/object\/public\/(vendor-media\/[^?#]+)/;
    function thumb(url, w) {
      url = String(url || '');
      var m = RE.exec(url);
      if (!m || /\.(gif|svg)$/i.test(m[2])) return url;
      w = Math.max(64, Math.min(1600, Math.round(Number(w) || 640)));
      return m[1] + '/storage/v1/render/image/public/' + m[2] +
        '?width=' + w + '&height=' + w + '&resize=contain&quality=70';
    }
    // Call BEFORE the consumer registers its own error listener: listeners run
    // in registration order, and this one must be first to swallow the miss.
    function set(img, url, w) {
      var t = thumb(url, w);
      if (t !== url) {
        img.addEventListener('error', function onErr(e) {
          if (img.getAttribute('src') !== t) return;
          img.removeEventListener('error', onErr);
          e.stopImmediatePropagation();
          img.src = url;
        });
      }
      img.src = t;
    }
    return { thumb: thumb, set: set };
  })();

  // Load supabase-js (ESM) from jsDelivr — the same CDN the rest of the Lokali
  // scripts already ship from — and build the singleton client.
  window.LokaliSupabaseReady = import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/+esm')
    .then(function (mod) {
      var createClient = mod.createClient;
      var client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth: {
          // supabase-js owns sessions (Supabase Auth): persist across loads,
          // refresh tokens automatically, and detect the auth code that email
          // confirmations / OAuth / password-recovery links put in the URL.
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
          flowType: 'pkce'
        }
      });
      window.LokaliSupabase = client;
      // CLEAN-C9 — debug-only: this fired on every pageview for every visitor.
      // The failure path below still logs unconditionally (errors are worth seeing).
      if (window.LOKALI_DEBUG) { try { console.log('[lokali-supabase] client ready'); } catch (e) {} }
      return client;
    })
    .catch(function (err) {
      try { console.error('[lokali-supabase] failed to init', err); } catch (e) {}
      throw err;
    });

  // Current Supabase access token, or null when logged out / not yet booted.
  // Resolved fresh per request so a user who logs in mid-session is picked up.
  function sessionAccessToken() {
    try {
      return window.LokaliSupabaseReady.then(function (c) {
        return c.auth.getSession().then(function (r) {
          var s = r && r.data && r.data.session;
          return (s && s.access_token) || null;
        });
      }).catch(function () { return null; });
    } catch (e) {
      return Promise.resolve(null);
    }
  }

  // -------------------------------------------------------------------------
  // Read API — the Supabase equivalents of the LokaliAPI read methods the
  // public listing uses. Note how thin these are compared to the Xano
  // endpoints: the "only approved + active" gating now lives in the RLS
  // policies (rls.sql), so the queries don't repeat it. Every method resolves
  // to { data, error } (supabase-js's shape). Wiring the UI onto these comes
  // next; for now they're independently testable.
  // -------------------------------------------------------------------------
  function withClient(run) {
    return window.LokaliSupabaseReady.then(function (c) { return run(c); })
      // Contract: every method RESOLVES { data, error } — the page scripts were
      // written against the Xano client, which never rejected. A failed ESM
      // import of supabase-js (flaky network, CDN hiccup, blocker) must surface
      // as an error envelope, not strand every caller on an unhandled rejection.
      .catch(function (err) {
        return { data: null, error: { message: (err && err.message) || 'Supabase client failed to load' } };
      });
  }

  // Base URL of the Vercel API. A couple of writes go through a route instead
  // of straight to Supabase — the inquiry + review submits, which must fire a
  // Brevo email server-side. Derived from LOKALI_AUTH_SYNC_URL (canonical),
  // overridable directly (CLEAN-C23: the legacy LOKALI_CLERK_SYNC_URL branch
  // was removed 2026-09-16).
  function vercelApiBase() {
    if (typeof window === 'undefined') return '';
    if (window.LOKALI_VERCEL_API_BASE) return String(window.LOKALI_VERCEL_API_BASE).replace(/\/$/, '');
    if (window.LOKALI_AUTH_SYNC_URL) return String(window.LOKALI_AUTH_SYNC_URL).replace(/\/(auth-sync|clerk-sync)\/?$/, '');
    return '';
  }
  // POST JSON to a Vercel route; resolves to { data, error } like supabase-js.
  function postRoute(path, payload, withAuth) {
    var url = vercelApiBase() + path;
    var authP = withAuth ? sessionAccessToken() : Promise.resolve(null);
    return authP.then(function (token) {
      var headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = 'Bearer ' + token;
      return fetch(url, { method: 'POST', headers: headers, body: JSON.stringify(payload || {}) })
        .then(function (res) {
          return res.json().catch(function () { return null; }).then(function (data) {
            if (!res.ok) return { data: data, error: (data && data.error) || ('HTTP ' + res.status) };
            return { data: data, error: null };
          });
        });
    }).catch(function (err) { return { data: null, error: (err && err.message) || 'network_error' }; });
  }

  // Cached app_user.id of the signed-in caller, filled by auth.ensureUser().
  // Needed only by methods that must filter to "my own rows" where RLS returns
  // a superset — e.g. reviews.mine(), because approved reviews are publicly
  // readable so a bare select would also return everyone else's.
  var appUserId = null;

  // Keep an object to only the listed keys — so a stray/protected field in the
  // caller's payload can't reach the DB (a non-granted column would otherwise
  // make Postgres reject the whole write). The column grants in rls.sql are the
  // real guard; this just gives a clean client-side surface.
  function pick(obj, keys) {
    var out = {};
    obj = obj || {};
    for (var i = 0; i < keys.length; i++) {
      if (Object.prototype.hasOwnProperty.call(obj, keys[i]) && obj[keys[i]] !== undefined) {
        out[keys[i]] = obj[keys[i]];
      }
    }
    return out;
  }

  // Owner-editable column sets — mirror the `grant update (...)` lists in rls.sql
  // (vendors, reviews) and the sane presentation fields for services/products.
  var VENDOR_EDITABLE = [
    'business_name', 'business_description', 'business_tagline', 'website_url',
    'instagram_url', 'locations_id', 'categories_id', 'profile_photo', // subcategories REMOVED (96-CLEANUP): trigger-derived from listings; owner grant revoked
    'owner_name', 'owner_bio', 'owner_photo', 'owner_languages', // #76e Meet the Vendor
    'text_messages', 'whatsapp_messages', 'phone_calls', // phone_calls = #76c call preference
    'phone_number', 'phone_visible',
    'contact_email', 'address',
    'linkedin_url', // 2026-10-02: PUBLIC LinkedIn profile/company URL (patch_linkedin_url.sql; shape-checked, linkedin.com only)
    'card_photo_url', // market-card cover pin (patch_card_photo.sql) — picker on the profile page
    'profile_focus_x', 'profile_focus_y', 'owner_focus_x', 'owner_focus_y', // focal points (patch_focus_all_photos.sql, F 2026-11-21)
    // #147/SEC-050: the six address geo columns were REMOVED 2026-08-24 —
    // written server-side by /address/resolve (service role) and REVOKED from
    // `authenticated`; a straggler key here would fail the whole PATCH (42501).
    // P2P payment handles (stored bare; URL built at render time).
    'venmo_username', 'cashapp_cashtag', 'paypalme_slug',
    'other_pay_url', 'other_pay_label', 'zelle_contact',
    'away_until', 'away_note', 'away_accepts_inquiries' // away mode (patch_dashboard_additions.sql 2026-09-17); the Away card on Availability
    // NB: 'slug' is intentionally NOT here — it changes only via vendors.changeSlug
    // (the validated/rate-limited path) or the auto-slug trigger.
  ];
  var SERVICE_EDITABLE = [
    'service_name', 'service_description', 'duration_minutes', 'is_active',
    'remote', 'sort_order', 'price_type', 'price_cents', 'price_min_cents',
    'price_max_cents', 'price_note', 'image_url', 'video_url', 'slug',
    'link_url',    // 2026-10-02: per-service website link (https only; shape-checked by patch_service_link.sql)
    'subcategory', // #96-LISTING: one optional taxonomy slug per listing
    'lead_time',   // #78: free-text per-item lead time (display only)
    'is_featured_pick', // FEAT-PICKS: Featured-plan shop window (cap+plan gate = DB trigger)
    'image_focus_x', 'image_focus_y', // #149: main-image focal point (0-100 %, null = center)
    // #251 (patch_inquiry_questions.sql): how shoppers reach you. The editor only
    // sends these once it has seen the form function answer (a key the table does
    // not have yet would fail the whole save).
    'inquiry_questions', 'inquiry_hint', 'inquiry_phone', 'cta_mode'
  ];
  var PRODUCT_EDITABLE = [
    'product_name', 'product_description', 'price', 'stock_quantity', 'image_url',
    'keep_price',  // what the vendor typed while customers cover fees; price is then the raised price (patch_price_includes_fees.sql). Sent only by the listing form when that setting is on
    'video_url', 'is_custom', 'turnaround_days', 'is_quote_based', 'is_active',
    'shipping_offered', 'pickup_only', 'delivery_offered', 'sort_order', 'slug',
    'buy_url',     // #172: external checkout link (https only; shape-checked by patch_product_buy_link.sql)
    'subcategory', // #96-LISTING
    'lead_time',   // #78: free-text per-item lead time (supersedes turnaround_days for display)
    'is_featured_pick', // FEAT-PICKS: Featured-plan shop window (cap+plan gate = DB trigger)
    'image_focus_x', 'image_focus_y', // #149: main-image focal point (0-100 %, null = center)
    'shipping_cents', // #205 flat shipping price for Lokali checkout (patch_onsite_checkout.sql, applied 2026-11-19)
    'artist_id', 'medium', 'dimensions', // GALLERY (patch_gallery_storefront.sql): artwork details; artist must be the storefront's own (DB trigger)
    'choices', // Selling 2026-12: shopper choices + stock per color (shape-checked by patch_selling_2026_12.sql)
    'tax_kind' // Food tax 2026-12-04: goods | food | food_taxed (patch_product_tax_kind.sql; picks the Texas tax code at checkout)
  ];
  // Author may edit only these (vendor_reply is stamped by the guard trigger).
  var REVIEW_EDITABLE = ['comment', 'is_recommended', 'rating'];
  var PREF_EDITABLE = [
    'notify_inquiry', 'notify_announcements', 'notify_promotional',
    'notify_review', 'show_public_reviews'
  ];
  // Marketing queue fields the owner may edit (mirror patch_marketing.sql's
  // column-scoped update grant; updated_at is stamped by the guard trigger).
  var MARKETING_EDITABLE = [
    'title', 'body', 'url', 'image_url', 'link_label', 'is_active', 'is_pinned', 'sort_order',
    'image_focus_x', 'image_focus_y' // #149c: showcase photo focal point
  ];
  // Customer account fields the person may edit (mirror rls.sql app_user grant).
  var APP_USER_EDITABLE = [
    'first_name', 'last_name', 'phone_number', 'preferred_language', 'region',
    'notif_letter', 'notif_vendor_replies', 'notif_review_reminders',
    'notif_circle', // #170 The Lokali Circle (vendor-only email) opt-out
    'notif_saved_updates', // Followers: weekly email about vendors you saved (patch_vendor_posts.sql)
    'avatar' // #76 customer-dashboard preset avatar id
  ];
  // The public vendor surface — exactly the column grant in
  // patch_vendor_columns.sql (Xano's public |pick). select('*') on vendors
  // FAILS for browser roles by design; the owner's full row comes from the
  // get_my_vendor() RPC (security definer), never a table select.
  // SEC-083 (2026-09-28): instagram_url is NOT selected here any more. Since
  // v1.4.513 the profile form promises the handle is private (collab tagging
  // only), so it left the browser grant (patch_sec083_revoke_instagram.sql).
  // Owners still get it from get_my_vendor(); the storefront never rendered it.
  var VENDOR_PUBLIC_COLS =
    'id,business_name,business_description,business_tagline,' +
    'website_url,locations_id,categories_id,subcategories,profile_photo,' + // subcategories = #96

    'owner_name,owner_bio,owner_photo,owner_languages,' +
    'profile_focus_x,profile_focus_y,owner_focus_x,owner_focus_y,' + // focal points (patch_focus_all_photos.sql 2026-11-21)
    'text_messages,whatsapp_messages,phone_calls,phone_visible,' +
    'created_at,is_active,slug,is_founding_member,' +
    'is_spotlight,spotlight_until,is_verified,is_featured,plan_rank,' +
    'is_nonprofit,' +      // #263 Nonprofit badge (patch_nonprofit.sql, anon-granted; admin-set only)
    'is_publish_ready,' +  // #90 publish gate — listing page renders a "not public yet" state on false
    'away_until,away_note,away_accepts_inquiries'; // away mode (patch_dashboard_additions.sql 2026-09-17): storefront banner + inquiry form note
  // SEC-080 (2026-09-24): contact + payment fields are NOT table columns for
  // browser roles any more (one anon select used to return every vendor's
  // email/phone). They come from vendor_public_contact(id), one vendor per call,
  // throttled per IP server-side (owner/admin never throttled), and are merged
  // onto the row so every consumer sees the same shape as before. Over the
  // limit (or RPC missing/failing) the keys are simply absent = no contact shown.
  var VENDOR_CONTACT_KEYS = ['contact_email', 'phone_number', 'venmo_username', 'cashapp_cashtag',
    'paypalme_slug', 'zelle_contact', 'other_pay_url', 'other_pay_label'];
  function withVendorContact(c, res) {
    if (!res || res.error || !res.data || res.data.id == null) return res;
    return c.rpc('vendor_public_contact', { p_vendors_id: res.data.id }).then(function (r) {
      var d = r && !r.error && r.data;
      if (d && typeof d === 'object' && !d.limited) {
        VENDOR_CONTACT_KEYS.forEach(function (k) { if (k in d) res.data[k] = d[k]; });
      }
      return res;
    }, function () { return res; });
  }
  // Photo-gallery kind -> its table + parent-id column.
  var PHOTO_TABLES = {
    service: { table: 'service_photos', parent: 'services_id' },
    product: { table: 'product_photos', parent: 'products_id' },
    vendor:  { table: 'vendor_photos',  parent: 'vendors_id' }
  };
  var MEDIA_BUCKET = 'vendor-media';

  // --- Upload downscale + re-encode (CLEAN-P9) -------------------------------
  // Vendors upload straight off a phone. Before this existed the raw File went
  // to Storage untouched, and a real vendor landed a 2000x2000 / 2.88 MB PNG
  // profile photo that renders at ~150 px — ~99% waste, on every view of that
  // storefront. Downscale to the largest size the UI can actually use and
  // re-encode to WebP in the browser, so the fix applies to every caller
  // (profile, owner, portfolio, showcase, service, product) at once.
  //
  // Deliberately silent: the callers only console.error the envelope, so this
  // must succeed by doing nothing visible. Anything it can't handle falls
  // through and uploads the original rather than failing the vendor's upload.
  var MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // refuse before attempting a decode
  var MAX_STORED_BYTES = 5 * 1024 * 1024;  // refuse to store more than this
  // Long-edge cap by kind. Avatars render small; gallery shots open in the
  // #63 lightbox, so they keep more detail.
  var EDGE_CAP = { profile: 800, owner: 800, artist: 800, showcase: 1200 };
  var EDGE_CAP_DEFAULT = 1600;
  var WEBP_QUALITY = 0.82;
  // CLEAN-P19: Safari (macOS and every iOS browser) has never encoded WebP —
  // toBlob('image/webp') silently hands back a PNG, and a downscaled PHOTO as
  // PNG is routinely 1.5–2.5 MB (Quori & Lace, 2026-08-25: three of them on
  // live listing pages). When WebP doesn't come back, re-encode as JPEG, which
  // every browser writes — unless the image actually uses transparency
  // (logos), which JPEG would flatten to black; those stay PNG.
  var JPEG_QUALITY = 0.85;
  // Never rasterise these: an animated GIF would be flattened to one frame and
  // SVG is vector (canvas would freeze it at one size).
  var NO_RECODE = /^image\/(gif|svg\+xml)$/i;

  function _extOf(file) {
    var name = (file && file.name) || 'image';
    return (name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  }

  function _decodeImage(file) {
    // createImageBitmap applies EXIF orientation with imageOrientation:'from-image'
    // — phone photos are routinely stored rotated, and without this a portrait
    // shot would be re-encoded sideways. Older browsers ignore the options bag
    // (or reject), so fall back to <img>, which orients by default.
    if (window.createImageBitmap) {
      try {
        return window.createImageBitmap(file, { imageOrientation: 'from-image' })
          .catch(function () { return window.createImageBitmap(file); });
      } catch (e) { /* no options-arg support — use the <img> path */ }
    }
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('decode failed')); };
      img.src = url;
    });
  }

  // Promise wrapper over toBlob. Resolves null when the browser can't encode.
  function _encode(canvas, type, quality) {
    return new Promise(function (resolve) {
      try { canvas.toBlob(function (b) { resolve(b || null); }, type, quality); }
      catch (e) { resolve(null); }
    });
  }

  // Does any pixel carry real transparency? Samples ~40k pixels row-by-row so
  // a 1600-edge canvas never allocates its full 10 MB pixel buffer. A read
  // failure (tainted canvas) counts as "has alpha": the safe answer keeps PNG.
  function _hasAlpha(canvas) {
    try {
      var ctx = canvas.getContext('2d');
      var w = canvas.width, h = canvas.height;
      var step = Math.max(1, Math.floor(Math.sqrt((w * h) / 40000)));
      for (var y = 0; y < h; y += step) {
        var row = ctx.getImageData(0, y, w, 1).data;
        for (var i = 3; i < row.length; i += 4 * step) {
          if (row[i] < 250) return true;
        }
      }
      return false;
    } catch (e) { return true; }
  }

  // Resolves { blob, ext, type } — always. Never rejects.
  function _prepareImage(file, kind) {
    var asIs = { blob: file, ext: _extOf(file), type: (file && file.type) || 'application/octet-stream' };
    var type = (file && file.type) || '';
    if (!file || !/^image\//i.test(type) || NO_RECODE.test(type)) return Promise.resolve(asIs);
    var canvas = document.createElement('canvas');
    if (!canvas.toBlob) return Promise.resolve(asIs); // ancient browser: ship as-is
    var cap = EDGE_CAP[kind] || EDGE_CAP_DEFAULT;
    return _decodeImage(file).then(function (src) {
      var w = src.width, h = src.height;
      if (!w || !h) return asIs;
      var scale = Math.min(1, cap / Math.max(w, h)); // never upscale
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      canvas.getContext('2d').drawImage(src, 0, 0, canvas.width, canvas.height);
      if (src.close) src.close(); // release the ImageBitmap
      return _encode(canvas, 'image/webp', WEBP_QUALITY).then(function (blob) {
        // toBlob silently falls back to PNG where WebP isn't supported, so
        // trust the blob's own type rather than what we asked for.
        if (blob && blob.type === 'image/webp') return blob;
        // CLEAN-P19: no WebP encoder here (Safari). Try JPEG and keep whichever
        // is smaller — but never JPEG an image that relies on transparency.
        if (_hasAlpha(canvas)) return blob;
        return _encode(canvas, 'image/jpeg', JPEG_QUALITY).then(function (jpg) {
          return (jpg && (!blob || jpg.size < blob.size)) ? jpg : blob;
        });
      }).then(function (blob) {
        // Keep the original when the encode failed or genuinely didn't help —
        // an already-lean JPEG/WebP can beat a fresh encode at these settings.
        if (!blob || blob.size >= file.size) return asIs;
        var t = blob.type || 'image/webp';
        var e = t === 'image/webp' ? 'webp' : (t === 'image/jpeg' ? 'jpg' : 'png');
        return { blob: blob, ext: e, type: t };
      });
    }).catch(function () {
      // HEIC and other formats this browser can't decode: upload untouched.
      return asIs;
    });
  }

  // ---- #215 storefront switching: helpers -----------------------------------
  // After a switch the browser is a DIFFERENT login, so per-login caches must not
  // carry over (a plan cap or the first-run wizard of the other storefront).
  var SWITCH_KEY = 'LOKALI_SWITCHED';
  var SWITCH_SESSION_KEYS = ['lok_plan_services_v1', 'lok_plan_products_v1', 'lok_plan_portfolio_v1', 'lokali_sf_wizard', 'lokali_sf_wizard_seen'];
  // Retire the session we just left (its refresh token would otherwise sit
  // unused on the server forever). Direct /logout with the OLD access token, so
  // the client's freshly saved session is untouched. Best-effort.
  function retireSession(token) {
    if (!token) return;
    try {
      fetch(SUPABASE_URL + '/auth/v1/logout?scope=local', {
        method: 'POST', keepalive: true,
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: 'Bearer ' + token }
      }).catch(function () {});
    } catch (e) {}
  }
  // The menus paint from LOKALI_ACCT_CACHE before any network call; keep the
  // linked list there (names + ids only) so "Switch to" shows every storefront
  // on the first frame of the next page.
  function cacheLinked(list) {
    try {
      var c = JSON.parse(localStorage.getItem('LOKALI_ACCT_CACHE') || 'null');
      if (!c) return;
      c.linked = (list || []).map(function (x) {
        return { vendors_id: x.vendors_id, business_name: x.business_name, slug: x.slug, profile_photo: x.profile_photo || '', current: x.current === true };
      });
      // The current storefront's logo, so the menus can show it even before a fetch.
      for (var i = 0; i < c.linked.length; i++) if (c.linked[i].current && c.linked[i].profile_photo) c.store_photo = c.linked[i].profile_photo;
      localStorage.setItem('LOKALI_ACCT_CACHE', JSON.stringify(c));
    } catch (e) {}
  }
  // #253 "Shop as yourself": the caller's side of a personal-login link, kept in
  // LOKALI_ACCT_CACHE.plink (names + ids + masked address only) so the menus can
  // paint the shopping/storefront switch row on the first frame of the next page.
  // null = not linked.
  function cachePersonal(d) {
    try {
      var c = JSON.parse(localStorage.getItem('LOKALI_ACCT_CACHE') || 'null');
      if (!c) return;
      if (d && d.linked === true) {
        c.plink = { side: d.side === 'personal' ? 'personal' : 'business', business_name: d.business_name || '',
          personal_first_name: d.personal_first_name || '', personal_email_masked: d.personal_email_masked || '',
          vendors_id: d.vendors_id || null, slug: d.slug || '', profile_photo: d.profile_photo || '' };
      } else {
        c.plink = null;
      }
      localStorage.setItem('LOKALI_ACCT_CACHE', JSON.stringify(c));
    } catch (e) {}
  }
  // After a personal-login switch: same person, the OTHER login. Going to the
  // personal side drops everything storefront-shaped from the cache (role becomes
  // customer); going back restores the vendor role + storefront name.
  function afterPersonalSwitch(d) {
    try { SWITCH_SESSION_KEYS.forEach(function (k) { sessionStorage.removeItem(k); }); } catch (e) {}
    try {
      localStorage.removeItem('lok_import_store_v1');
      var c = JSON.parse(localStorage.getItem('LOKALI_ACCT_CACHE') || 'null') || {};
      var pl = c.plink || {};
      var toPersonal = d.direction === 'to_personal';
      var next = { role: toPersonal ? 'customer' : 'vendor', first_name: c.first_name || '', last_name: c.last_name || '',
        business_name: toPersonal ? '' : (d.business_name || pl.business_name || ''),
        store_photo: toPersonal ? '' : (pl.profile_photo || '') };
      next.plink = { side: toPersonal ? 'personal' : 'business', business_name: d.business_name || pl.business_name || '',
        personal_first_name: pl.personal_first_name || '', personal_email_masked: pl.personal_email_masked || '',
        vendors_id: d.vendors_id || pl.vendors_id || null, slug: d.slug || pl.slug || '', profile_photo: pl.profile_photo || '' };
      localStorage.setItem('LOKALI_ACCT_CACHE', JSON.stringify(next));
      localStorage.setItem(SWITCH_KEY, JSON.stringify({ name: toPersonal ? (pl.personal_first_name || 'Shopping') : (d.business_name || ''), at: Date.now() }));
    } catch (e) {}
  }
  function afterSwitch(d) {
    try { SWITCH_SESSION_KEYS.forEach(function (k) { sessionStorage.removeItem(k); }); } catch (e) {}
    try {
      localStorage.removeItem('lok_import_store_v1');   // the other shop's Etsy/Shopify address
      var c = JSON.parse(localStorage.getItem('LOKALI_ACCT_CACHE') || 'null') || {};
      // Same person, other storefront: keep the role (the header keeps painting
      // signed-in and lokali-auth skips a re-sync), swap the storefront name, flip
      // which linked row is current, drop what belonged to the other login (avatar).
      var photo = '';
      var linked = Array.isArray(c.linked) ? c.linked.map(function (x) {
        var cur = Number(x.vendors_id) === Number(d.vendors_id);
        if (cur) photo = x.profile_photo || '';
        return { vendors_id: x.vendors_id, business_name: x.business_name, slug: x.slug, profile_photo: x.profile_photo || '', current: cur };
      }) : null;
      var next = { role: 'vendor', first_name: c.first_name || '', last_name: c.last_name || '', business_name: d.business_name || '', store_photo: photo };
      if (linked) next.linked = linked;
      localStorage.setItem('LOKALI_ACCT_CACHE', JSON.stringify(next));
      // Tells the user's OTHER open tabs (the storage event never fires in this one).
      localStorage.setItem(SWITCH_KEY, JSON.stringify({ name: d.business_name || '', at: Date.now() }));
    } catch (e) {}
  }
  // Another tab switched storefront: this tab now runs as the other login, but its
  // page still shows (and its forms still target) the storefront it loaded with.
  // On dashboard and account pages, cover the page until it is reloaded, so a save
  // can never land on the wrong storefront. Elsewhere nothing is storefront-bound.
  window.addEventListener('storage', function (e) {
    if (e.key !== SWITCH_KEY || !e.newValue) return;
    var path = window.location.pathname || '';
    if (!/^\/(vendor-dashboard|account)(\/|$)/.test(path)) return;
    if (document.getElementById('lok-switched-cover')) return;
    var name = '';
    try { name = (JSON.parse(e.newValue) || {}).name || ''; } catch (err) {}
    var cover = document.createElement('div');
    cover.id = 'lok-switched-cover';
    cover.setAttribute('role', 'alertdialog');
    cover.setAttribute('aria-modal', 'true');
    cover.style.cssText = "position:fixed;inset:0;z-index:2147483000;background:rgba(243,241,250,.94);display:flex;align-items:center;justify-content:center;padding:16px;font-family:'Plus Jakarta Sans',-apple-system,sans-serif;";
    var card = document.createElement('div');
    card.style.cssText = 'background:#fff;border:1px solid #E5DDF7;border-radius:16px;box-shadow:0 12px 32px rgba(38,10,80,.12);padding:24px;max-width:380px;width:100%;text-align:center;';
    var h = document.createElement('p');
    h.style.cssText = 'margin:0 0 6px;font-size:17px;font-weight:700;color:#231D3F;';
    h.textContent = name ? ('You switched to ' + name) : 'You switched storefronts';
    var t = document.createElement('p');
    t.style.cssText = 'margin:0 0 18px;font-size:14px;line-height:1.5;color:#5E5873;';
    t.textContent = 'That happened in another tab. Reload this page to keep working.';
    var b = document.createElement('button');
    b.type = 'button';
    b.style.cssText = "font-family:inherit;font-size:14px;font-weight:700;color:#fff;background:#6002EE;border:0;border-radius:10px;padding:11px 22px;cursor:pointer;";
    b.textContent = 'Reload';
    b.addEventListener('click', function () { window.location.reload(); });
    card.appendChild(h); card.appendChild(t); card.appendChild(b); cover.appendChild(card);
    (document.body || document.documentElement).appendChild(cover);
    try { b.focus(); } catch (err) {}
  });

  window.LokaliSupabaseAPI = {
    vendors: {
      // Shopper trust signals (2026-09-17): per-vendor AGGREGATES for the
      // Market cards, the storefront trust strip and Neighbors' picks. Anon
      // definer RPC (patch_vendor_trust_stats.sql): saves floored under 3,
      // approved recommendations, replies-within-a-day flag, fulfilment
      // roll-up of ACTIVE listings. Public vendors only, 60 ids per call.
      trustStats: function (ids) {
        return withClient(function (c) {
          return c.rpc('vendor_trust_stats', { p_vendor_ids: ids });
        });
      },
      // RLS returns the row only if it's approved + active (or owned).
      getBySlug: function (slug) {
        return withClient(function (c) {
          return c.from('vendors').select(VENDOR_PUBLIC_COLS).eq('slug', slug).maybeSingle()
            .then(function (res) { return withVendorContact(c, res); });
        });
      },
      getById: function (id) {
        return withClient(function (c) {
          return c.from('vendors').select(VENDOR_PUBLIC_COLS).eq('id', id).maybeSingle()
            .then(function (res) { return withVendorContact(c, res); });
        });
      },
      // 2026-10-02: the vendor's public LinkedIn URL, read on its OWN so the
      // storefront never 42501s on every vendor read if this script goes live
      // before patch_linkedin_url.sql grants the column (the SEC-083 ordering
      // lesson, inverted). Resolves { data: url|null } and NEVER rejects.
      publicLinkedin: function (id) {
        return withClient(function (c) {
          return c.from('vendors').select('linkedin_url').eq('id', id).maybeSingle()
            .then(function (res) { return { data: res && !res.error && res.data ? (res.data.linkedin_url || null) : null }; })
            .catch(function () { return { data: null }; });
        }).catch(function () { return { data: null }; });
      },
      // Browse / "the market" page. Optional filters by category, location, and
      // a name search. RLS still limits to approved+active, so the list is
      // always safe. Founding members surface first, then alphabetical.
      list: function (opts) {
        opts = opts || {};
        return withClient(function (c) {
          var q = c.from('vendors').select(
            'id,business_name,business_tagline,slug,profile_photo,' +
            'locations_id,categories_id,is_verified,is_featured,is_founding_member,plan_rank'
          ).eq('is_publish_ready', true);  // #90 publish gate (see adapter list())
          if (opts.categoryId != null) q = q.contains('categories_id', [opts.categoryId]);
          if (opts.locationId != null) q = q.contains('locations_id', [opts.locationId]);
          if (opts.search) q = q.ilike('business_name', '%' + opts.search + '%');
          return q
            .order('is_founding_member', { ascending: false })
            .order('business_name', { ascending: true });
        });
      },
      // (getFullListing removed 2026-09-21, CLEAN-C33: no caller. Storefronts are
      // rendered by the Worker + lokali-vendor-listing.js through the adapter.)
      // The caller's OWN vendor row (the dashboard's starting point). Uses the
      // get_my_vendor() RPC because a bare select would also return every public
      // listing; the RPC filters to current_app_user_id(). Returns { data, error }
      // where data is the vendor row, or null if this user has no vendor yet.
      // The dashboard should cache data.id and pass it to the owner methods below.
      me: function () {
        return withClient(function (c) { return c.rpc('get_my_vendor'); });
      },
      // Owner edits their own listing. Only the column-granted presentation
      // fields are sent (rls.sql column grants + the vendors_owner_update policy
      // enforce this server-side too). is_approved / stripe_* / identity_* are
      // never writable here — those move through Edge Functions.
      updateProfile: function (vendorId, fields) {
        return withClient(function (c) {
          // Read-back is the public column list (a bare .select() would expand
          // to * and trip the column-scoped grant). Full-row needs → vendors.me().
          return c.from('vendors').update(pick(fields, VENDOR_EDITABLE))
            .eq('id', vendorId).select(VENDOR_PUBLIC_COLS).maybeSingle()
            .then(function (res) { return withVendorContact(c, res); }); // SEC-080: owner = never throttled
        });
      },
      // Change the custom profile URL (Pro/Featured). Server validates format,
      // reserved words, uniqueness, a 30-day limit, and writes a 301 alias.
      // Returns { data: { ok, changed, slug } | { ok:false, reason }, error }.
      changeSlug: function (slug) {
        return withClient(function (c) {
          return c.rpc('change_vendor_slug', { p_slug: slug });
        });
      },
      // #147 admin: vendors whose address resolved OUTSIDE every area they list
      // (> 50 mi). is_admin()-gated server-side; { data: { ok, flags:[…] } }.
      adminAddressFlags: function () {
        return withClient(function (c) { return c.rpc('admin_address_flags'); });
      },
      // #147b admin: accept THIS address (sticks until the address changes).
      adminAcceptAddress: function (vendorId) {
        return withClient(function (c) { return c.rpc('admin_accept_address', { p_vendors_id: vendorId }); });
      },
      // #201 admin: inquiry_blocklist review (patch_inquiry_sender_cap.sql).
      // is_admin()-gated server-side; { data: { ok, blocks:[…] } }.
      adminInquiryBlocks: function () {
        return withClient(function (c) { return c.rpc('admin_inquiry_blocks'); });
      },
      // "Keep blocked": stamps reviewed_at so the strip stops counting it.
      adminInquiryBlockReview: function (email) {
        return withClient(function (c) { return c.rpc('admin_inquiry_block_review', { p_email: email }); });
      },
      // #195 admin: gathering RSVPs for one event (patch_event_rsvps.sql). is_admin()-gated.
      adminEventRsvps: function (eventKey) {
        return withClient(function (c) { return c.rpc('admin_event_rsvps', { p_event: eventKey }); });
      },
      // "Not spam": drops the block and restores the auto-marked rows to new.
      adminInquiryUnblock: function (email) {
        return withClient(function (c) { return c.rpc('admin_inquiry_unblock', { p_email: email }); });
      },
      // Hide / restore the caller's own listing (is_active isn't column-granted;
      // set_vendor_active is the only path). Returns { data: { ok, is_active } }.
      deactivate: function () {
        return withClient(function (c) { return c.rpc('set_vendor_active', { p_active: false }); });
      },
      reactivate: function () {
        return withClient(function (c) { return c.rpc('set_vendor_active', { p_active: true }); });
      }
    },
    // #71 availability -> #157 booking link + hours (2026-08-27; the native
    // calendar/slot methods were removed 2026-09-02). Reads are anon RPCs that
    // return DERIVED values only. The one public write is the waitlist route
    // (service role). Owner actions (offer) are authenticated RPCs gated by
    // owns_vendor().
    availability: {
      // Public weekly hours for the storefront "Hours" block (Pro/Featured perk).
      // Returns [] for a free/off-plan vendor. Derived read — never a raw count.
      hoursPublic: function (vendorId) {
        return withClient(function (c) {
          return c.rpc('availability_hours_public', { p_vendors_id: vendorId });
        });
      },
      // "Accepting new clients" flag (anon boolean RPC). Defensive: until
      // patch_accepting_new_clients.sql is applied the RPC doesn't exist —
      // callers must treat an error as "accepting" (true).
      accepting: function (vendorId) {
        return withClient(function (c) {
          return c.rpc('availability_accepting', { p_vendors_id: vendorId });
        });
      },
      // Vendor's external scheduling link (Calendly/Acuity/etc.) for the
      // storefront "Book an appointment" button. Anon text RPC; null when the
      // vendor set none or the Pro/Featured plan lapsed (server-side gate).
      // Defensive: until patch_booking_link.sql is applied the RPC doesn't
      // exist — callers must treat an error as "no link".
      bookingLink: function (vendorId) {
        return withClient(function (c) {
          return c.rpc('availability_booking_link', { p_vendors_id: vendorId });
        });
      },
      // Public waitlist join -> /availability/waitlist. date null = the general
      // new-client queue (#121), the only layer still reachable from the UI.
      joinWaitlist: function (payload) {
        payload = payload || {};
        return postRoute('/availability/waitlist', {
          vendorId: payload.vendorId,
          date: payload.date,
          email: payload.email,
          name: payload.name || null,
          qty: payload.qty != null ? payload.qty : null,
          slotTime: payload.slotTime || null,
          website: payload.website || null
        }, false);
      },

      // ---- OWNER methods (vendor dashboard /vendor-dashboard/availability). ----
      // All RLS-scoped to owns_vendor(); config writes additionally require the
      // Pro/Featured plan gate server-side. Raw counts are owner-visible here.
      hasPlan: function (vendorId) {
        return withClient(function (c) {
          return c.rpc('has_availability_plan', { p_vendors_id: vendorId });
        });
      },
      // Waitlist is FEATURED-only. anon-callable: the storefront decides whether
      // a sold-out date shows the join form or a plain sold-out message.
      waitlistOpen: function (vendorId) {
        return withClient(function (c) {
          return c.rpc('has_waitlist_plan', { p_vendors_id: vendorId });
        });
      },
      getConfig: function (vendorId) {
        return withClient(function (c) {
          return c.from('availability_config').select('*').eq('vendors_id', vendorId).maybeSingle();
        });
      },
      saveConfig: function (vendorId, fields) {
        var row = Object.assign({ vendors_id: vendorId }, fields || {});
        return withClient(function (c) {
          return c.from('availability_config').upsert(row, { onConflict: 'vendors_id' });
        });
      },
      // Weekly HOURS schedule (open-to-close windows), the storefront "Hours"
      // card. weekday: 0=Sun … 6=Sat.
      listHours: function (vendorId) {
        return withClient(function (c) {
          return c.from('availability_hours').select('*')
            .eq('vendors_id', vendorId).order('weekday').order('open_time');
        });
      },
      addHours: function (vendorId, weekday, open, close) {
        return withClient(function (c) {
          return c.from('availability_hours').insert({
            vendors_id: vendorId, weekday: weekday,
            open_time: open, close_time: close
          });
        });
      },
      removeHours: function (hoursId) {
        return withClient(function (c) {
          return c.from('availability_hours').delete().eq('id', hoursId);
        });
      },
      // Waitlist queue + offer-a-freed-spot.
      listWaitlist: function (vendorId) {
        return withClient(function (c) {
          return c.from('availability_waitlist').select('*')
            .eq('vendors_id', vendorId).in('status', ['waiting', 'offered'])
            .order('the_date').order('created_at');
        });
      },
      offerSpot: function (waitlistId, hours) {
        return withClient(function (c) {
          return c.rpc('offer_waitlist_spot', { p_waitlist_id: waitlistId, p_hours: hours || 6 });
        });
      },
      // Vendor housekeeping on their own queue (owner RLS; delete/update are
      // already granted). Remove = "dealt with", drops the row entirely (the
      // person can rejoin later). Withdraw = cancel a sent offer: back to
      // 'waiting' with the expiry cleared, so the row regains "Offer spot".
      removeWaitlist: function (waitlistId) {
        return withClient(function (c) {
          return c.from('availability_waitlist').delete().eq('id', waitlistId);
        });
      },
      withdrawOffer: function (waitlistId) {
        return withClient(function (c) {
          return c.from('availability_waitlist')
            .update({ status: 'waiting', offer_expires_at: null })
            .eq('id', waitlistId).eq('status', 'offered');
        });
      },
      // Customer-facing "a spot is yours" email, fired best-effort by the
      // dashboard right after a successful offer. Goes through the Vercel route
      // (Brevo needs the server key + the offer RPC never returns the customer
      // email); the route re-verifies the vendor session + row ownership.
      notifyOffered: function (waitlistId) {
        return postRoute('/availability/notify', { kind: 'offer', waitlistId: waitlistId }, true);
      }
    },
    // ---- Gallery storefront: artists (patch_gallery_storefront.sql, 2026-11-19) --
    // RLS does the gating: anyone reads a live storefront's artists, only the
    // owner writes, and the DB guard keeps it to the Featured plan. Removal is a
    // soft delete. Before the patch is applied every call here errors, and the
    // callers treat an error as "no artists" (the storefront stays standard).
    artists: {
      forVendor: function (vendorId) {
        return withClient(function (c) {
          return c.from('vendor_artists')
            .select('id,vendors_id,name,origin,bio,photo_url,photo_focus_x,photo_focus_y,sort_order')
            .eq('vendors_id', vendorId).is('deleted_at', null)
            .order('sort_order').order('id').limit(60);
        });
      },
      create: function (vendorId, f) {
        f = f || {};
        return withClient(function (c) {
          return c.from('vendor_artists').insert({
            vendors_id: vendorId, name: String(f.name || '').trim(),
            origin: f.origin || null, bio: f.bio || null, photo_url: f.photo_url || null,
            sort_order: Number(f.sort_order) || 0
          }).select('id,vendors_id,name,origin,bio,photo_url,photo_focus_x,photo_focus_y,sort_order').single();
        });
      },
      update: function (artistId, f) {
        f = f || {};
        var row = {};
        ['name', 'origin', 'bio', 'photo_url', 'photo_focus_x', 'photo_focus_y', 'sort_order'].forEach(function (k) {
          if (Object.prototype.hasOwnProperty.call(f, k)) row[k] = f[k];
        });
        return withClient(function (c) {
          return c.from('vendor_artists').update(row).eq('id', artistId)
            .select('id,vendors_id,name,origin,bio,photo_url,photo_focus_x,photo_focus_y,sort_order').single();
        });
      },
      remove: function (artistId) {
        return withClient(function (c) {
          return c.from('vendor_artists').update({ deleted_at: new Date().toISOString() }).eq('id', artistId);
        });
      }
    },
    // ---- Followers: vendor updates (patch_vendor_posts.sql, 2026-09-20) --------
    // RLS does the gating: anyone reads a live vendor's posts, only the owner
    // writes. kind is fixed at insert; removal is a soft delete (deleted_at).
    posts: {
      forVendor: function (vendorId, limit) {
        return withClient(function (c) {
          return c.from('vendor_posts')
            .select('id,created_at,vendors_id,kind,body,place,place_name,starts_at,ends_at,repeats_weekly')
            .eq('vendors_id', vendorId).is('deleted_at', null)
            .order('created_at', { ascending: false }).limit(limit || 12);
        });
      },
      create: function (vendorId, f) {
        f = f || {};
        return withClient(function (c) {
          return c.from('vendor_posts').insert({
            vendors_id: vendorId, kind: f.kind, body: f.body || '',
            place: f.place || null, place_name: f.place_name || null, starts_at: f.starts_at || null, ends_at: f.ends_at || null,
            repeats_weekly: f.repeats_weekly === true
          }).select('id,created_at,vendors_id,kind,body,place,place_name,starts_at,ends_at,repeats_weekly').single();
        });
      },
      remove: function (postId) {
        return withClient(function (c) {
          return c.from('vendor_posts').update({ deleted_at: new Date().toISOString() }).eq('id', postId);
        });
      },
      // Owner only: { ok, followers, new_7d, emailable }. A count, never who.
      followerStats: function () {
        return withClient(function (c) { return c.rpc('my_follower_stats'); });
      },
      // Public: upcoming "where" posts with vendor card fields, repeats rolled forward.
      weekendFeed: function (days) {
        return withClient(function (c) { return c.rpc('weekend_feed', { p_days: days || 9 }); });
      }
    },
    reviews: {
      // Public, approved reviews for a vendor (RLS enforces is_approved AND the
      // vendor's show_public_reviews preference — patch_reviews_privacy.sql).
      // Explicit column list = exactly the anon column grant (mirrors Xano's
      // public |pick); a select('*') would fail under the column-scoped grants.
      listByVendor: function (vendorId) {
        // NOTE: is_early (gamification) is deliberately NOT selected here —
        // it rides in via the review_author_badges RPC instead, so this
        // core read keeps working even before/without the gamification SQL.
        // is_buyer + is_founder (patch_bought_through_lokali.sql, 2026-12-04):
        // if that SQL is not applied yet the read fails on the unknown column,
        // so it falls back to the older column list instead of showing no reviews.
        var BASE = 'id,author_name,is_recommended,is_verified_contact,is_invited,comment,vendor_reply,vendor_reply_at,services_id,products_id,created_at';
        function read(cols) {
          return withClient(function (c) {
            return c.from('reviews').select(cols)
              .eq('vendors_id', vendorId)
              .order('created_at', { ascending: false });
          });
        }
        return read(BASE + ',is_buyer,is_founder').then(function (res) {
          if (res && res.error) return read(BASE);
          return res;
        });
      },
      // Post a review — goes through the /review route (verifies the Supabase JWT, runs the
      // contact gate via admin_submit_review, emails the vendor). Returns
      // { data: { ok, id, verified, flagged, ... } | { ok:false, reason }, error }.
      create: function (payload) {
        payload = payload || {};
        return postRoute('/review', {
          vendorId: payload.vendorId,
          isRecommended: payload.isRecommended !== false,
          comment: payload.comment || null,
          serviceId: payload.serviceId != null ? payload.serviceId : null,
          productId: payload.productId != null ? payload.productId : null,
          // Review link (patch_review_invite.sql): the vendor's own code admits a
          // customer with no on-platform contact; validated server-side.
          inviteCode: payload.inviteCode || null
        }, true);
      },
      // The signed-in vendor's own review link code (minted lazily, stable).
      // { data: { ok, code, vendors_id, invited_reviews } | { ok:false, reason } }.
      myLink: function () {
        return withClient(function (c) { return c.rpc('my_review_link'); });
      },
      // SEC-074 (patch_review_link_rotate.sql): replace the code, so a link or QR
      // that got into the wrong hands stops admitting reviews. Owner-only and
      // session-derived server-side; takes no argument on purpose.
      // { data: { ok, code, vendors_id } | { ok:false, reason } }.
      rotateLink: function () {
        return withClient(function (c) { return c.rpc('rotate_review_link'); });
      },
      // Vendor replies to an approved review on their OWN listing. RLS
      // (reviews_vendor_reply / owns_vendor) permits it; the guard_review_update
      // trigger blocks the vendor from touching the customer's words and stamps
      // vendor_reply_at server-side — so we send only the reply text.
      // No read-back .select(): callers only check .error, and a * read-back
      // would trip the column-scoped grants (patch_reviews_privacy.sql).
      reply: function (reviewId, text) {
        return withClient(function (c) {
          return c.from('reviews').update({ vendor_reply: text })
            .eq('id', reviewId);
        });
      },
      // The signed-in customer's own reviews. Needs the cached app_user id
      // because approved reviews are publicly readable (RLS returns a superset).
      mine: function () {
        if (appUserId == null) {
          return Promise.resolve({ data: null, error: { message: 'call auth.ensureUser() first' } });
        }
        return withClient(function (c) {
          // Explicit columns = the authenticated column grant (adds user_id,
          // rating over the public list; never the flag columns).
          return c.from('reviews')
            .select('id,vendors_id,user_id,author_name,rating,is_recommended,is_verified_contact,is_invited,comment,vendor_reply,vendor_reply_at,services_id,products_id,created_at')
            .eq('user_id', appUserId)
            .order('created_at', { ascending: false });
        });
      },
      // Author edits/removes their own review (RLS reviews_author_update/delete).
      // No read-back .select() — see reply() note.
      updateMine: function (reviewId, fields) {
        return withClient(function (c) {
          return c.from('reviews').update(pick(fields, REVIEW_EDITABLE))
            .eq('id', reviewId);
        });
      },
      removeMine: function (reviewId) {
        return withClient(function (c) { return c.from('reviews').delete().eq('id', reviewId); });
      },
      // Vendors the signed-in customer is eligible to review now (mirrors the gate).
      awaiting: function () {
        return withClient(function (c) { return c.rpc('reviews_awaiting'); });
      }
    },
    // --- Authenticated (signed-in) surface --------------------------------
    auth: {
      // Call once right after login: self-provisions the app_user row so
      // RLS can match this user. Returns { data: <app_user row>, error }.
      // #101: passes the sessionStorage signup intent as a fallback role hint —
      // OAuth signups have no user_metadata.intended_role in the JWT, so
      // without this a Google vendor signup that reached ensure_app_user first
      // would be minted 'customer' permanently (role is SET-ONCE). The RPC
      // clamps it (vendor/customer only) and metadata still wins when present.
      ensureUser: function (profile) {
        profile = profile || {};
        var intent = null;
        try {
          // 'role:timestamp' since #101 (bare legacy value also accepted);
          // freshness is lokali-auth.js's concern — here any stash is a hint.
          var v = (sessionStorage.getItem('lokali_signup_intent') || '').trim().toLowerCase().split(':')[0];
          if (v === 'vendor' || v === 'customer') intent = v;
        } catch (e) {}
        return withClient(function (c) {
          return c.rpc('ensure_app_user', {
            p_email: profile.email || null,
            p_first_name: profile.firstName || null,
            p_last_name: profile.lastName || null,
            p_intended_role: intent
          }).then(function (res) {
            if (res && res.data && res.data.id != null) appUserId = res.data.id;
            return res;
          });
        });
      },
      // The cached app_user.id (null until ensureUser resolves). Handy for UIs
      // that need to know "who am I" without another round-trip.
      currentUserId: function () { return appUserId; }
    },
    favorites: {
      // The customer's saved vendors (RLS returns only their own rows).
      list: function () {
        return withClient(function (c) {
          // id included: the account page reads the favorite row id; the embed
          // carries the public vendor-card fields (locations/categories for the
          // city/category chips).
          return c.from('favorites').select(
            'id, vendors_id, vendors(id,business_name,slug,business_tagline,profile_photo,is_verified,locations_id,categories_id)'
          );
        });
      },
      // user_id is stamped by the set_owner_user_id() trigger — never sent here.
      add: function (vendorId) {
        return withClient(function (c) {
          return c.from('favorites').insert({ vendors_id: vendorId });
        });
      },
      remove: function (vendorId) {
        return withClient(function (c) {
          return c.from('favorites').delete().eq('vendors_id', vendorId);
        });
      }
    },
    // services / products: listByVendor is dual-purpose — for the PUBLIC it
    // returns only active rows (public_read policy); for the OWNER it returns
    // ALL their rows incl. inactive (owner_all policy). create/update/remove are
    // owner-only (owns_vendor). NOTE: plan-limit enforcement (max services per
    // plan) is NOT here — it lands as a Tier-3 trigger/Edge Function in Phase 3,
    // exactly as rls.sql says. These are the raw data ops the limit gate wraps.
    services: {
      listByVendor: function (vendorId) {
        return withClient(function (c) {
          return c.from('services').select('*')
            .eq('vendors_id', vendorId)
            // FEAT-PICKS: picks-first ordering is applied CLIENT-SIDE in
            // lokali-vendor-listing.js, NOT here — ordering by a column the DB
            // doesn't have yet 400s the WHOLE query (verified live), so a
            // query-side order would hard-couple this script's ship to the SQL
            // patch and break every listing if they ever drift.
            .order('sort_order', { ascending: true })
            .order('id', { ascending: true });
        });
      },
      create: function (vendorId, fields) {
        var row = pick(fields, SERVICE_EDITABLE);
        row.vendors_id = vendorId;
        return withClient(function (c) {
          return c.from('services').insert(row).select().maybeSingle();
        });
      },
      update: function (id, fields) {
        return withClient(function (c) {
          return c.from('services').update(pick(fields, SERVICE_EDITABLE))
            .eq('id', id).select().maybeSingle();
        });
      },
      setActive: function (id, active) {
        return withClient(function (c) {
          return c.from('services').update({ is_active: active }).eq('id', id);
        });
      },
      remove: function (id) {
        return withClient(function (c) { return c.from('services').delete().eq('id', id); });
      }
    },
    products: {
      listByVendor: function (vendorId) {
        return withClient(function (c) {
          return c.from('products').select('*')
            .eq('vendors_id', vendorId)
            // FEAT-PICKS: picks-first is client-side (see services note above).
            .order('sort_order', { ascending: true })
            .order('id', { ascending: true });
        });
      },
      create: function (vendorId, fields) {
        var row = pick(fields, PRODUCT_EDITABLE);
        row.vendors_id = vendorId;
        return withClient(function (c) {
          return c.from('products').insert(row).select().maybeSingle();
        });
      },
      update: function (id, fields) {
        return withClient(function (c) {
          return c.from('products').update(pick(fields, PRODUCT_EDITABLE))
            .eq('id', id).select().maybeSingle();
        });
      },
      setActive: function (id, active) {
        return withClient(function (c) {
          return c.from('products').update({ is_active: active }).eq('id', id);
        });
      },
      remove: function (id) {
        return withClient(function (c) { return c.from('products').delete().eq('id', id); });
      }
    },
    // Public write paths — the listing's fire-and-forget tracking + the
    // inquiry form. RLS lets anon INSERT these (and ONLY insert): the vendor
    // reads their own leads/analytics, the public never can.
    inquiries: {
      // Goes through the /inquiry route (not a direct insert) so the server can
      // email the vendor. Returns { data: { ok }, error }.
      submit: function (vendorId, payload) {
        payload = payload || {};
        return postRoute('/inquiry', {
          vendorId: vendorId,
          name: payload.name || null,
          email: payload.email || null,
          phone: payload.phone || null,
          message: payload.message || null,
          context: payload.context || null,
          source: payload.source || 'listing',
          // #251: sent from a service page. The route checks both against
          // service_inquiry_form(), never trusting the browser's copy.
          serviceId: payload.serviceId != null ? payload.serviceId : null,
          answers: Array.isArray(payload.answers) ? payload.answers : null
        }, false);
      },
      // #251: the Inquire form for one service: { vendors_id, phone, hint,
      // cta_mode, questions } or null. Anon RPC; questions come back for
      // Pro / Featured only (server-side). Until patch_inquiry_questions.sql is
      // applied the RPC does not exist: callers treat an error as "no form".
      form: function (serviceId) {
        return withClient(function (c) {
          return c.rpc('service_inquiry_form', { p_service_id: serviceId });
        });
      }
    },
    // (tracking.recordView / recordLeadEvent removed 2026-09-21, CLEAN-C33: they were a
    // second, uncalled write path into page_views / lead_events. The live one is
    // keepaliveInsert in lokali-api-adapter.js.)
    // --- Vendor dashboard: own settings, leads, analytics, moderation --------
    // All owner-scoped: RLS (owns_vendor) returns/permits only the caller's rows.
    preferences: {
      get: function (vendorId) {
        return withClient(function (c) {
          return c.from('vendor_preferences').select('*')
            .eq('vendors_id', vendorId).maybeSingle();
        });
      },
      // vendor_preferences has no unique(vendors_id), so upsert = update-or-insert
      // in two steps (a single row per vendor is the invariant the app keeps).
      // The settings page saves PER TOGGLE, so two first-ever saves can race the
      // no-row select — the insert catches the duplicate-key error (23505, once
      // unique(vendors_id) exists in SQL) and retries as an update.
      save: function (vendorId, fields) {
        var allowed = pick(fields, PREF_EDITABLE);
        return withClient(function (c) {
          return c.from('vendor_preferences').select('id')
            .eq('vendors_id', vendorId).maybeSingle()
            .then(function (res) {
              if (res.error) return res;
              if (res.data && res.data.id != null) {
                return c.from('vendor_preferences').update(allowed)
                  .eq('id', res.data.id).select().maybeSingle();
              }
              var row = pick(fields, PREF_EDITABLE); // fresh copy: `allowed` stays column-granted-only for the update paths
              row.vendors_id = vendorId;
              return c.from('vendor_preferences').insert(row).select().maybeSingle()
                .then(function (ins) {
                  if (ins && ins.error && String(ins.error.code) === '23505') {
                    return c.from('vendor_preferences').update(allowed)
                      .eq('vendors_id', vendorId).select().maybeSingle();
                  }
                  return ins;
                });
            });
        });
      },
      // 58k-A3 marketing-consent mirror. The browser can't hold the Brevo key, so
      // after a prefs save that touched notify_promotional the adapter pings this
      // Vercel route, which reads the SAVED flag and syncs the vendor's Brevo
      // MARKETING_OPTIN attribute. Best-effort; never blocks the save.
      syncMarketing: function () {
        return postRoute('/preferences/marketing-sync', {}, true);
      }
    },
    // --- Marketing tools (/vendor-dashboard/marketing) -----------------------
    // Rotating storefront entries, kind 'cta' | 'showcase'. Writes are
    // owner-RLS'd; the tier gate (cta = Pro+Featured, showcase = Featured) and
    // the 20/10 queue caps live in a DB trigger (LOKALI_LIMIT_REACHED errors).
    // The PUBLIC read is ONLY the definer RPC marketing_current() — it
    // self-hides for non-entitled/unpublished vendors, so the storefront needs
    // no client-side plan check and the queue itself never leaks.
    marketing: {
      hasPlan: function (vendorId) {
        return withClient(function (c) {
          return c.rpc('has_marketing_plan', { p_vendors_id: vendorId });
        });
      },
      hasPremium: function (vendorId) {
        return withClient(function (c) {
          return c.rpc('has_marketing_premium', { p_vendors_id: vendorId });
        });
      },
      // #163 vendor QR scan stats. Owner-gated definer RPC; the tier split is
      // INSIDE it (Featured = full stats, Pro = {allowed:false, total} teaser).
      qrStats: function (vendorId) {
        return withClient(function (c) {
          return c.rpc('vendor_qr_stats', { p_vendors_id: vendorId });
        });
      },
      // "Bring your neighbors" placement links (patch_placement_links.sql):
      // three STABLE vendor-origin ?via= links (Etsy About / packaging / email
      // signature) + per-placement landings. Owner-gated; tier split inside
      // (Featured = numbers, Pro = links only + has_landings).
      // Demand signals (patch_dashboard_additions.sql 2026-09-17). logSearch is the
      // ANONYMOUS write from The Market (term + filters + matched vendor ids, no
      // person); searchSignals is the owner read behind Analytics' 'What people
      // searched for' (five-search floor applied server-side).
      logSearch: function (term, categoryId, locationId, results, vendorIds) {
        return withClient(function (c) {
          return c.rpc('log_market_search', {
            p_term: String(term || ''),
            p_category_id: categoryId == null ? null : Number(categoryId),
            p_location_id: locationId == null ? null : Number(locationId),
            p_results: Number(results) || 0,
            p_vendor_ids: (vendorIds || []).slice(0, 50).map(Number)
          });
        });
      },
      searchSignals: function (days) {
        return withClient(function (c) { return c.rpc('my_search_signals', { p_days: Number(days) || 30 }); });
      },
      placementLinks: function (vendorId) {
        return withClient(function (c) {
          return c.rpc('placement_share_links', { p_vendors_id: vendorId });
        });
      },
      list: function (vendorId) {
        return withClient(function (c) {
          return c.from('marketing_entries').select('*')
            .eq('vendors_id', vendorId)
            .order('kind').order('sort_order').order('id');
        });
      },
      add: function (row) {
        var clean = pick(row, MARKETING_EDITABLE);
        clean.vendors_id = row && row.vendors_id;
        clean.kind = row && row.kind;
        return withClient(function (c) {
          return c.from('marketing_entries').insert(clean).select().maybeSingle();
        });
      },
      update: function (id, patch) {
        return withClient(function (c) {
          return c.from('marketing_entries')
            .update(pick(patch, MARKETING_EDITABLE))
            .eq('id', id).select().maybeSingle();
        });
      },
      remove: function (id) {
        return withClient(function (c) {
          return c.from('marketing_entries').delete().eq('id', id);
        });
      },
      // "Pin one" mode: clear the (vendor, kind) pin, then set one — or none
      // (idOrNull = null returns the kind to weekly rotation). Two steps
      // because the partial unique index (one pin per vendor+kind) would
      // reject set-before-clear.
      setPin: function (vendorId, kind, idOrNull) {
        return withClient(function (c) {
          return c.from('marketing_entries').update({ is_pinned: false })
            .eq('vendors_id', vendorId).eq('kind', kind).eq('is_pinned', true)
            .then(function (res) {
              if ((res && res.error) || idOrNull == null) return res;
              return c.from('marketing_entries').update({ is_pinned: true })
                .eq('id', idOrNull);
            });
        });
      },
      // --- Spotlight ad creative (phase 2, patch_spotlight_creative.sql) ----
      // Own homepage bookings (booked/active) + own creatives; joined by the
      // caller. Both reads are owner-RLS'd; writes are definer-RPC-only.
      myCreatives: function (vendorId) {
        return withClient(function (c) {
          return Promise.all([
            c.from('spotlight_bookings').select('*')
              .eq('vendors_id', vendorId).eq('tier', 'homepage')
              .in('status', ['booked', 'active'])
              .order('starts_at'),
            c.from('spotlight_creatives').select('*').eq('vendors_id', vendorId)
          ]).then(function (rs) {
            var err = (rs[0] && rs[0].error) || (rs[1] && rs[1].error);
            if (err) return { data: null, error: err };
            return { data: { bookings: rs[0].data || [], creatives: rs[1].data || [] }, error: null };
          });
        });
      },
      // Upsert; server resets status to 'pending' on every edit.
      attachCreative: function (bookingId, imageUrl, headline) {
        return withClient(function (c) {
          return c.rpc('marketing_attach_spotlight_creative', {
            p_booking_id: bookingId,
            p_image_url: imageUrl,
            p_headline: headline || null
          });
        });
      },
      // Admin console (is_admin()-gated inside the RPCs).
      adminCreatives: function () {
        return withClient(function (c) { return c.rpc('admin_spotlight_creatives'); });
      },
      adminReview: function (creativeId, status, note) {
        return withClient(function (c) {
          return c.rpc('admin_review_spotlight_creative', {
            p_id: creativeId, p_status: status, p_note: note || null
          });
        });
      },
      // Public current-entry read (anon-callable). weekOffset 0 = this week,
      // 1 = next week; the dashboard preview calls the SAME selection the
      // storefront serves, so preview and reality cannot drift.
      current: function (vendorId, weekOffset) {
        return withClient(function (c) {
          return c.rpc('marketing_current', {
            p_vendors_id: vendorId,
            p_week_offset: weekOffset || 0
          });
        });
      }
    },
    leads: {
      // Inquiry inbox (contact-form submissions) for the vendor's own listing.
      inquiries: function (vendorId) {
        return withClient(function (c) {
          return c.from('inquiries').select('*')
            .eq('vendors_id', vendorId).order('created_at', { ascending: false });
        });
      },
      // won_value_cents (#194, patch_won_value.sql 2026-09-27): what a Won lead was
      // worth, in CENTS. The grant is column-scoped to exactly these three; won_at
      // is trigger-owned and the guard ignores a value on a lead that is not won.
      setInquiryStatus: function (inquiryId, patch) {
        return withClient(function (c) {
          return c.from('inquiries')
            .update(pick(patch, ['status', 'is_read', 'won_value_cents'])).eq('id', inquiryId);
        });
      },
      // Delete a lead the vendor has finished with. RLS (patch_inquiry_delete.sql,
      // applied 2026-09-17, D-grid 7/7) admits ONLY the owner and ONLY status='closed';
      // anything else deletes 0 rows. The Leads page shows its Delete button only
      // when this method exists, so shipping this method IS the feature flag.
      deleteInquiry: function (inquiryId) {
        return withClient(function (c) {
          return c.from('inquiries').delete().eq('id', inquiryId).select('id');
        });
      },
      // SEC-064 (patch_inquiry_hide.sql): what the vendor's "Delete" really does once
      // that patch is applied. The row is HIDDEN from their inbox, not erased, because
      // the message is also the customer's proof of contact for the review gate: a hard
      // delete let a vendor remove an unhappy customer's right to review. The server
      // guard stamps its own time (this value is only a "set it" signal), admits only
      // the owner and only a closed lead, and never lets it be un-hidden. Reads back
      // the stamp so a guard-reverted no-op is visible to the caller.
      hideInquiry: function (inquiryId) {
        return withClient(function (c) {
          return c.from('inquiries').update({ hidden_by_vendor_at: new Date().toISOString() })
            .eq('id', inquiryId).select('id,hidden_by_vendor_at');
        });
      },
      // Contact-click events (call/text/whatsapp/email/ig/website) for the vendor.
      events: function (vendorId) {
        return withClient(function (c) {
          return c.from('lead_events').select('*')
            .eq('vendors_id', vendorId).order('created_at', { ascending: false });
        });
      },
      setEventStatus: function (eventId, status) {
        return withClient(function (c) {
          return c.from('lead_events').update({ status: status }).eq('id', eventId);
        });
      }
    },
    analytics: {
      // Raw impressions for the vendor (optionally since an ISO timestamp).
      pageViews: function (vendorId, sinceIso) {
        return withClient(function (c) {
          var q = c.from('page_views').select('*').eq('vendors_id', vendorId);
          if (sinceIso) q = q.gte('created_at', sinceIso);
          return q.order('created_at', { ascending: false });
        });
      },
      // Fast count-only query (head request) for KPI tiles. NOTE: RLS clamps
      // owner reads of page_views to the plan's history window (60d free /
      // 180d paid), so this counts within that window — use myViewCount() for
      // a true all-time total.
      pageViewCount: function (vendorId, sinceIso) {
        return withClient(function (c) {
          var q = c.from('page_views').select('id', { count: 'exact', head: true })
            .eq('vendors_id', vendorId);
          if (sinceIso) q = q.gte('created_at', sinceIso);
          return q;
        });
      },
      // All-time views count via security-definer RPC — immune to the
      // plan-window clamp on raw page_views reads (count only, own vendor only).
      myViewCount: function () {
        return withClient(function (c) { return c.rpc('my_page_view_count'); });
      }
    },
    // Vendor asks a past contact for a review (review-gate seed rows).
    reviewRequests: {
      list: function (vendorId) {
        return withClient(function (c) {
          return c.from('review_requests').select('*')
            .eq('vendors_id', vendorId).order('created_at', { ascending: false });
        });
      },
      create: function (vendorId, userId) {
        return withClient(function (c) {
          return c.from('review_requests').insert({ vendors_id: vendorId, user_id: userId });
        });
      }
    },
    // Moderation reports. Both directions go through the /report routes (verify
    // the Supabase JWT, resolve the reporter, enforce self-report/owner + dedup
    // guards, insert via the service role, then fire the "FRAUD REPORT" team
    // alert + reporter autoresponder). This REPLACED a direct table insert that
    // wrote a SILENT row — no email fired, no guards ran — after the Xano→
    // Supabase cutover dropped the old endpoints (restored for 55f-1). The
    // queue stays admin-read only (RLS); the reporter gets back only { ok, id }.
    reports: {
      vendor: function (vendorId, category, reason) {
        return postRoute('/report/vendor', {
          vendorId: vendorId,
          category: category || null,
          reason: reason || null
        }, true);
      },
      // reviewId + reason only; the route derives vendors_id + reported_user_id
      // from the flagged review server-side (SEC-016) and enforces owner-only.
      review: function (reviewId, reason) {
        return postRoute('/report/review', {
          reviewId: reviewId,
          reason: reason || null
        }, true);
      },
      // #131 — admin resolves a report (upheld|dismissed). is_admin()-gated
      // server-side; non-admins get { ok:false, reason:'not_admin' }.
      //
      // ⚠️ MERGED INTO THIS BLOCK, not declared as a second `reports:` key. The
      // first ship of #131 added a NEW `reports: { adminResolve }` object lower
      // in this file — and in an object literal the LAST duplicate key wins, so
      // it silently REPLACED this block and storefront report-filing broke with
      // "SAPI(...).reports.vendor is not a function". Caught by the live
      // end-to-end test on 2026-08-16. One object per key, ever.
      adminResolve: function (kind, id, status) {
        return withClient(function (c) {
          return c.rpc('admin_resolve_report', { p_kind: kind, p_id: id, p_status: status });
        });
      }
    },
    // --- Image storage (Supabase Storage) --------------------------------
    // Replaces the Xano image vault. Objects live at {vendorId}/{kind}/{file};
    // the storage policies only let the owning vendor write under their own
    // {vendorId}/ prefix (bucket is public-read). uploadImage returns the public
    // URL to store in image_url / profile_photo / a *_photos row.
    storage: {
      // kind: 'service' | 'product' | 'vendor' | 'profile' | 'owner'
      //     | 'portfolio' | 'showcase'  (the kind picks the long-edge cap)
      // The file is downscaled + re-encoded to WebP before upload (CLEAN-P9);
      // see _prepareImage. Falls back to the original file whenever that isn't
      // possible, so an odd format can never block a vendor's upload.
      uploadImage: function (vendorId, kind, file) {
        return withClient(function (c) {
          if (file && file.size > MAX_UPLOAD_BYTES) {
            return { data: null, error: { message: 'That image is too large to upload (max 25 MB). Please pick a smaller file.' } };
          }
          return _prepareImage(file, kind).then(function (out) {
            if (out.blob && out.blob.size > MAX_STORED_BYTES) {
              return { data: null, error: { message: 'That image is still too large after processing (max 5 MB). Please pick a smaller file.' } };
            }
            var rand = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
            var path = vendorId + '/' + (kind || 'misc') + '/' + rand + '.' + out.ext;
            return c.storage.from(MEDIA_BUCKET)
              // CLEAN-P12: the filename is random and an object is never
              // overwritten, so these are immutable — cache them for a year
              // instead of re-validating hourly.
              .upload(path, out.blob, { cacheControl: '31536000', upsert: false, contentType: out.type })
              .then(function (res) {
                if (res.error) return { data: null, error: res.error };
                var pub = c.storage.from(MEDIA_BUCKET).getPublicUrl(path);
                return { data: { path: path, url: pub.data.publicUrl }, error: null };
              });
          });
        });
      },
      // Remove one or more objects by their storage path(s).
      remove: function (paths) {
        return withClient(function (c) {
          return c.storage.from(MEDIA_BUCKET).remove([].concat(paths));
        });
      }
    },
    // --- #173c link-fetch (Vercel /link-fetch, vendor-only) --------------------
    // The server only FETCHES a public URL for the signed-in vendor; the browser
    // then uploads the bytes through storage.uploadImage as the user, so RLS +
    // the photo-cap trigger + the re-encode all apply. Used by the spreadsheet
    // import (photos from an Etsy/Shopify export) and the product form's
    // "Fill from link". etsy.com PAGES are refused server-side for preview().
    media: {
      // Resolves to { data: File, error } — a File so it can go straight into
      // uploadImage (which reads size/type like a picked file).
      fetchImage: function (url) {
        var api = vercelApiBase();
        if (!api) return Promise.resolve({ data: null, error: 'api_base_missing' });
        return sessionAccessToken().then(function (token) {
          if (!token) return { data: null, error: 'not_signed_in' };
          return fetch(api + '/link-fetch', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token },
            body: JSON.stringify({ kind: 'image', url: String(url || '') })
          }).then(function (res) {
            if (!res.ok) {
              return res.json().catch(function () { return null; }).then(function (j) {
                return { data: null, error: (j && j.error) || ('HTTP ' + res.status) };
              });
            }
            var type = (res.headers.get('content-type') || 'image/jpeg').split(';')[0].trim();
            return res.blob().then(function (blob) {
              var ext = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : type === 'image/gif' ? 'gif' : type === 'image/avif' ? 'avif' : 'jpg';
              var file;
              try { file = new File([blob], 'import.' + ext, { type: type }); } catch (e) { file = blob; }
              return { data: file, error: null };
            });
          });
        }).catch(function (err) { return { data: null, error: (err && err.message) || 'network_error' }; });
      },
      // { title, description, price, image, host } from the page's OG / JSON-LD.
      preview: function (url) {
        return postRoute('/link-fetch', { kind: 'meta', url: String(url || '') }, true);
      }
    },
    // --- #166 Neighbor referral card (fn_pairings.sql) -----------------------
    // Every gate lives inside the definer RPCs: get() is the ONLY public read
    // (active + unflagged + suggested-vendor-public + zero tag overlap, checked
    // on every call), flag/suggest are owner-gated, admin* are is_admin-gated.
    pairings: {
      get: function (vendorId) {
        return withClient(function (c) {
          return c.rpc('storefront_pairing', { p_vendors_id: vendorId });
        });
      },
      flag: function (vendorId, message) {
        return withClient(function (c) {
          return c.rpc('flag_pairing', { p_vendors_id: vendorId, p_message: message });
        });
      },
      suggest: function (vendorId, message) {
        return withClient(function (c) {
          return c.rpc('suggest_pairing', { p_vendors_id: vendorId, p_message: message });
        });
      },
      adminFeedback: function () {
        return withClient(function (c) {
          return c.rpc('admin_pairing_feedback');
        });
      },
      adminResolve: function (id) {
        return withClient(function (c) {
          return c.rpc('admin_resolve_pairing_feedback', { p_id: id });
        });
      }
    },

    // --- Photo-gallery rows (service_photos / product_photos / vendor_photos) ---
    // After uploadImage returns a URL, attach it as a gallery row here. RLS
    // (owner_all) limits writes to the caller's own listings.
    photos: {
      list: function (kind, parentId) {
        var m = PHOTO_TABLES[kind];
        return withClient(function (c) {
          return c.from(m.table).select('*')
            .eq(m.parent, parentId)
            .order('sort_order', { ascending: true })
            .order('id', { ascending: true });
        });
      },
      // #117-MIN: a portfolio VIDEO row (video_url only, no image). The DB CHECK
      // pins the host allowlist; callers should pre-validate for a friendly
      // message, but the constraint is the control.
      addVideo: function (kind, parentId, videoUrl, sortOrder) {
        var m = PHOTO_TABLES[kind];
        var row = { video_url: videoUrl, is_active: true };
        row[m.parent] = parentId;
        if (sortOrder != null) row.sort_order = sortOrder;
        return withClient(function (c) {
          return c.from(m.table).insert(row).select().maybeSingle();
        });
      },
      add: function (kind, parentId, imageUrl, sortOrder) {
        var m = PHOTO_TABLES[kind];
        var row = { image_url: imageUrl, is_active: true };
        row[m.parent] = parentId;
        if (sortOrder != null) row.sort_order = sortOrder;
        return withClient(function (c) {
          return c.from(m.table).insert(row).select().maybeSingle();
        });
      },
      remove: function (kind, photoId) {
        var m = PHOTO_TABLES[kind];
        return withClient(function (c) { return c.from(m.table).delete().eq('id', photoId); });
      },
      // #149b: focal point on a gallery/portfolio photo — which part of the
      // image survives the object-fit:cover crop on public frames. x/y are
      // 0-100 percentages; null/null clears back to centered. Columns come
      // from patch_portfolio_focus.sql (vendor) / patch_image_focus.sql-style
      // patches per table; RLS owner_all scopes the write to own rows.
      setFocus: function (kind, photoId, x, y) {
        var m = PHOTO_TABLES[kind];
        return withClient(function (c) {
          return c.from(m.table).update({ image_focus_x: x, image_focus_y: y }).eq('id', photoId);
        });
      },
      // #76d portfolio manager reorder — RLS owner_all limits to own rows.
      setSort: function (kind, photoId, sortOrder) {
        var m = PHOTO_TABLES[kind];
        return withClient(function (c) {
          return c.from(m.table).update({ sort_order: sortOrder }).eq('id', photoId);
        });
      }
    },
    // Vendor's current billing status — newest subscription + its plan (RLS
    // owner_read limits to the caller's own vendor).
    billing: {
      status: function (vendorId) {
        return withClient(function (c) {
          return c.from('vendor_subscriptions')
            .select('*, plan(*)')
            .eq('vendors_id', vendorId)
            .order('created_at', { ascending: false })
            .limit(1).maybeSingle();
        });
      }
    },
    // The signed-in customer's own account profile (RLS returns only their row).
    account: {
      get: function () {
        return withClient(function (c) { return c.from('app_user').select('*').maybeSingle(); });
      },
      update: function (fields) {
        return withClient(function (c) {
          // No explicit filter needed for safety — RLS app_user_self_update limits
          // the write to the caller's own row; .not id-null is just a required
          // PostgREST predicate.
          return c.from('app_user').update(pick(fields, APP_USER_EDITABLE))
            .not('id', 'is', null).select().maybeSingle();
        });
      },
      // #54 — newsletter subscription mirror. Same shape as vendors.syncMarketing:
      // the browser can't hold the Brevo key, so after a save that touched
      // notif_letter the caller pings this Vercel route, which re-reads the SAVED
      // flag server-side and adds/removes the person from the Neighborhood Edit
      // Brevo list. Best-effort — never blocks or fails the save.
      syncNewsletter: function () {
        return postRoute('/preferences/newsletter-sync', {}, true);
      },
      // #170 — The Lokali Circle mirror: same contract as syncNewsletter, its
      // own flag (notif_circle), its own Brevo list. The route re-reads the
      // saved flag AND checks the person owns an active storefront.
      syncCircle: function () {
        return postRoute('/preferences/circle-sync', {}, true);
      },
      // #66 Phase 1 — the person-first unlock. Goes through the /open-storefront
      // route (not a direct RPC) so the server can fire the Brevo vendor-list add
      // + welcome email after admin_open_storefront creates the vendors row + free
      // subscription and promotes role customer->vendor. Returns { data: { ok,
      // vendors_id, role, is_new_vendor } | { ok:false, reason }, error }.
      openStorefront: function (businessName) {
        return postRoute('/open-storefront', { businessName: businessName || null }, true);
      }
    },
    // Public founding-programme status for a community ("X spots left" banner).
    founding: {
      status: function (locationId) {
        return withClient(function (c) { return c.rpc('founding_status', { p_location_id: locationId }); });
      }
    },
    // Word-of-mouth ?via= tracking — native RPCs (no route; no external calls).
    // create/count need a signed-in user; resolve works for anon + authed.
    shares: {
      create: function (vendorId, channel) {
        return withClient(function (c) {
          return c.rpc('create_share', { p_vendors_id: vendorId, p_channel: channel || null });
        });
      },
      resolve: function (code, landedSession) {
        return withClient(function (c) {
          return c.rpc('resolve_share', { p_code: code, p_landed_session: landedSession || null });
        });
      },
      count: function (vendorId) {
        return withClient(function (c) {
          return c.rpc('share_count', { p_vendors_id: vendorId != null ? vendorId : null });
        });
      }
    },
    // Customer gamification (badges) — fn_gamification.sql. All status-only.
    gamification: {
      // Explorer accrual: signed-in listing view. Fire-and-forget on the
      // vendor page; anonymous / owner-preview calls are server-side no-ops.
      recordEngagement: function (vendorId) {
        return withClient(function (c) {
          return c.rpc('record_category_engagement', { p_vendors_id: vendorId });
        });
      },
      // One call: the signed-in customer's full badge state (explorer,
      // review milestones, scout rows, connector landings).
      badges: function () {
        return withClient(function (c) { return c.rpc('get_customer_badges'); });
      },
      // Public: per-review author badge slugs for a vendor's review cards.
      reviewBadges: function (vendorId) {
        return withClient(function (c) {
          return c.rpc('review_author_badges', { p_vendors_id: vendorId });
        });
      }
    },
    // Vendor gamification (milestones + referrals) — patch_vendor_gamification.sql.
    // Milestones are PRIVATE (owner-read RLS); referrals go through definer RPCs.
    vendorGamification: {
      milestones: function () {
        return withClient(function (c) {
          return c.from('vendor_milestones').select('milestone,reached_at,dismissed_at');
        });
      },
      dismissMilestone: function (milestone) {
        return withClient(function (c) {
          return c.rpc('dismiss_milestone', { p_milestone: milestone });
        });
      },
      // Mints the vendor's ref code on first call; returns url + list + earned.
      referralData: function () {
        return withClient(function (c) { return c.rpc('my_referral_data'); });
      },
      // Post-signup attribution claim — every guard is server-side, so a stale
      // or bogus stashed code resolves { attributed:false } instead of erroring.
      claimReferral: function (code) {
        return withClient(function (c) {
          return c.rpc('claim_referral', { p_code: code });
        });
      }
    },
    // (forms.contact / waitlist / interest removed 2026-09-21, CLEAN-C33: lokali-contact.js,
    // lokali-waitlist.js and lokali-email-capture.js POST to the Vercel routes themselves.)
    // #96-LISTING — capability flags for skew detection: the pinned form
    // scripts flip instantly on re-registration, but THIS file rides the
    // 7-day @v1.4 browser cache. A form must only mount its Specialty
    // selector when the LOADED client actually whitelists the column —
    // otherwise pick() would strip it and the save would silently drop the
    // vendor's choice under a success toast.
    capabilities: { productTaxKind: true, productChoices: true, onsiteCheckout: true, galleryStorefront: true, listingSubcategory: true, itemLeadTime: true, productBuyLink: true, linkFetch: true, serviceLink: true, servicePriceFree: true, vendorLinkedin: true }, // serviceLink / servicePriceFree / vendorLinkedin = punchlist 2026-10-02 (link_url + price_type 'free' + linkedin_url) // itemLeadTime = #78 (lead_time in both EDITABLE lists); productBuyLink = #172 (buy_url in PRODUCT_EDITABLE)
    // #96-SUGGEST — admin surface (is_admin()-gated server-side; non-admins
    // get { ok:false } — safe to call from any session).
    // #137 — the notification feed behind the header bell. All three RPCs are
    // security-definer and scoped to the caller server-side, so a signed-out
    // call just returns { ok:false, reason:'not_signed_in' } rather than
    // leaking anything. There is deliberately NO insert wrapper: notifications
    // are produced by database triggers only, never by the browser.
    notifications: {
      mine: function (limit) {
        return withClient(function (c) {
          return c.rpc('my_notifications', { p_limit: limit || 15 });
        });
      },
      markRead: function (ids) {
        return withClient(function (c) {
          return c.rpc('mark_notifications_read', { p_ids: (ids && ids.length) ? ids : null });
        });
      },
      // Deletes the caller's own rows. Passing no ids clears the ones already
      // READ — never the unread ones, so a mis-click cannot wipe a lead the
      // person has not seen yet.
      dismiss: function (ids) {
        return withClient(function (c) {
          return c.rpc('dismiss_notifications', { p_ids: (ids && ids.length) ? ids : null });
        });
      }
    },
    // #215 — one person, several storefronts. Each storefront keeps its own login
    // (plan, billing, emails all stay per storefront); the admin LINKS those logins
    // (patch_storefront_switcher.sql) and the menus offer the others here.
    storefronts: {
      // The caller's linked storefronts, own one first with current:true. [] for
      // every login nobody linked, so the menus render nothing extra.
      linked: function () {
        return withClient(function (c) { return c.rpc('my_linked_storefronts'); })
          .then(function (r) {
            var list = Array.isArray(r && r.data) ? r.data : [];
            if (!(r && r.error)) cacheLinked(list);
            return { data: list, error: (r && r.error) || null };
          });
      },
      // #215b: unread notification counts per linked storefront, as a map
      // { vendors_id: count } (the caller's own included). {} for an unlinked
      // login, and {} quietly if patch_storefront_unread.sql is not applied yet,
      // so the pink dots simply stay off.
      unread: function () {
        return withClient(function (c) { return c.rpc('my_linked_unread'); }).then(function (r) {
          var m = {};
          if (r && !r.error && Array.isArray(r.data)) r.data.forEach(function (x) { if (x && x.vendors_id) m[x.vendors_id] = Number(x.unread) || 0; });
          return { data: m, error: null };
        });
      },
      // "Link your storefronts": email the other storefront's login a confirm link.
      requestLink: function (email) {
        return postRoute('/storefront-link/request', { email: String(email || '').trim() }, true);
      },
      // The confirm page: look at a request (who is asking, am I the right login)...
      viewLink: function (token) {
        return postRoute('/storefront-link/confirm', { token: String(token || '') }, true);
      },
      // ...then accept (links the two logins) or decline (kills the token).
      answerLink: function (token, accept) {
        return postRoute('/storefront-link/confirm', { token: String(token || ''), accept: accept === true }, true);
      },
      // #217 "Add another business": a NEW storefront on its own login, whose address
      // (Settings suggests a "+" version of this login's email) gets one email; tapping
      // it creates the storefront linked to this one. No second inbox needed.
      requestAdd: function (businessName, email) {
        return postRoute('/storefront-add/request', { business_name: String(businessName || '').trim(), email: String(email || '').trim() }, true);
      },
      // That email lands on Settings as ?link=<token> (the #215 param); a token the
      // link flow answers no_request to is looked up here.
      viewAdd: function (token) {
        return postRoute('/storefront-add/confirm', { token: String(token || '') }, true);
      },
      // Create it. Resolves data.storefronts (the group, refreshed in the cache) + vendors_id.
      createAdd: function (token) {
        return postRoute('/storefront-add/confirm', { token: String(token || ''), create: true }, true).then(function (r) {
          var d = r && r.data;
          if (r && !r.error && d && d.ok === true && Array.isArray(d.storefronts)) cacheLinked(d.storefronts);
          return r;
        });
      },
      // Disconnect one storefront from my group (mine included). Resolves the
      // remaining list in data.storefronts.
      unlink: function (vendorsId) {
        return withClient(function (c) { return c.rpc('unlink_storefront', { p_vendor: Number(vendorsId) }); })
          .then(function (r) {
            var d = r && r.data;
            if (d && d.ok === true) cacheLinked(Array.isArray(d.storefronts) ? d.storefronts : []);
            return r;
          });
      },
      // Swap THIS browser to the login that owns vendorsId. The route re-checks the
      // link server-side and mints a one-time token (never emailed, same mechanism
      // as admin Sign-in-as); verifyOtp spends it and saves the new session; the old
      // session is then retired. Resolves { data: {business_name, slug, ...}, error }.
      // The caller navigates afterwards; every page boots fresh as the new login.
      switchTo: function (vendorsId) {
        var oldToken = null;
        return sessionAccessToken().then(function (t) {
          oldToken = t;
          if (!t) return { data: null, error: 'not_signed_in' };
          return postRoute('/switch-storefront', { vendors_id: Number(vendorsId) }, true);
        }).then(function (r) {
          if (r.error) return r;
          var d = r.data || {};
          if (!d.token_hash) return { data: null, error: 'switch_failed' };
          return withClient(function (c) {
            return c.auth.verifyOtp({ token_hash: d.token_hash, type: 'magiclink' }).then(function (v) {
              if (v && v.error) return { data: null, error: 'verify_failed' };
              retireSession(oldToken);
              appUserId = null;
              afterSwitch(d);
              return { data: { vendors_id: d.vendors_id, slug: d.slug, business_name: d.business_name }, error: null };
            });
          });
        });
      }
    },
    // #253 "Shop as yourself" (patch_personal_login.sql): a storefront owner links
    // ONE personal (shopping) login on their personal email. Every call resolves
    // { data, error }. The routes re-check everything server-side.
    personalLink: {
      // My side: { linked:false, pending:{email_masked, expires_at}|null } or
      // { linked:true, side:'business'|'personal', business_name, personal_first_name,
      //   personal_email_masked, vendors_id, slug, profile_photo }. Refreshes the cache.
      mine: function () {
        return withClient(function (c) { return c.rpc('my_personal_link'); }).then(function (r) {
          var d = (r && r.data) || null;
          if (r && !r.error && d) cachePersonal(d);
          return { data: d || { linked: false }, error: (r && r.error) || null };
        });
      },
      // Business login: email a confirm link to my personal address.
      request: function (email) {
        return postRoute('/personal-link/request', { email: String(email || '').trim() }, true);
      },
      // The emailed link (/account?plink=<token>): look first, then answer.
      view: function (token) {
        return postRoute('/personal-link/confirm', { token: String(token || '') }, true);
      },
      answer: function (token, accept) {
        return postRoute('/personal-link/confirm', { token: String(token || ''), accept: accept === true }, true);
      },
      disconnect: function () {
        return postRoute('/personal-link/disconnect', {}, true).then(function (r) {
          if (r && !r.error) cachePersonal({ linked: false });
          return r;
        });
      },
      // Swap THIS browser to the other side of my personal link (same one-time
      // sign-in mechanism as storefronts.switchTo). Resolves { data: { direction,
      // landing, business_name }, error }; the caller navigates to data.landing.
      switchTo: function () {
        var oldToken = null;
        return sessionAccessToken().then(function (t) {
          oldToken = t;
          if (!t) return { data: null, error: 'not_signed_in' };
          return postRoute('/personal-link/switch', {}, true);
        }).then(function (r) {
          if (r.error) return r;
          var d = r.data || {};
          if (!d.token_hash) return { data: null, error: 'switch_failed' };
          return withClient(function (c) {
            return c.auth.verifyOtp({ token_hash: d.token_hash, type: 'magiclink' }).then(function (v) {
              if (v && v.error) return { data: null, error: 'verify_failed' };
              retireSession(oldToken);
              appUserId = null;
              afterPersonalSwitch(d);
              var landing = d.landing === '/account' ? '/account' : '/vendor-dashboard/dashboard';
              return { data: { direction: d.direction, landing: landing, business_name: d.business_name || '' }, error: null };
            });
          });
        });
      }
    },
    admin: {
      overview: function () {
        return withClient(function (c) { return c.rpc('admin_overview'); });
      },
      // Printed-QR scan stats (sql/patch_qr_scans.sql). Its OWN RPC, not more
      // keys on admin_overview — redefining that function is how the exit-
      // survey section went blank in production (2026-08-16). is_admin()-gated
      // server-side; non-admins get { ok:false, reason:'not_admin' }.
      qrScans: function () {
        return withClient(function (c) { return c.rpc('admin_qr_scans'); });
      },
      // #156 — "How people found us" acquisition stats. Its OWN RPC, same
      // reasoning as qrScans (admin_overview stays untouched, 2026-08-16
      // incident). is_admin()-gated server-side.
      signupSources: function () {
        return withClient(function (c) { return c.rpc('admin_signup_sources'); });
      },
      // Marketplace insights page (docs/supabase/patch_admin_insights.sql). Its
      // OWN RPC again; read-only, is_admin()-gated server-side. days = 7..180.
      insights: function (days) {
        return withClient(function (c) { return c.rpc('admin_insights', { p_days: days || 30 }); });
      },
      // #180 phase 2 (patch_visit_events.sql): visitors, repeat visits, search to
      // click, shown vs opened. Separate RPC; the page works without it.
      visitInsights: function (days) {
        return withClient(function (c) { return c.rpc('admin_visit_insights', { p_days: days || 30 }); });
      },
      // Marketing tab on Founder HQ (docs/supabase/patch_admin_marketing.sql,
      // F 2026-11-08). Its OWN RPC; read-only, is_admin()-gated server-side.
      marketing: function (days) {
        return withClient(function (c) { return c.rpc('admin_marketing', { p_days: days || 30 }); });
      },
      // Brevo list sizes + last campaigns for the same tab; the key stays on the
      // server (/admin/marketing-email verifies is_admin). Aggregates only.
      marketingEmail: function () {
        return postRoute('/admin/marketing-email', {}, true);
      },
      // Instagram insights (#242, patch_ig_insights.sql, 2026-11-09): what the daily
      // cron/ig-insights pull wrote. Its OWN RPC; is_admin()-gated server-side; the
      // page works without it (the card says the numbers are not installed yet).
      igInsights: function (days) {
        return withClient(function (c) { return c.rpc('admin_ig_insights', { p_days: days || 90 }); });
      },
      // blind spot 3 (2026-10-10): what comes back after an outbound tap (patch_blind_spots.sql)
      closedLoop: function (days) {
        return withClient(function (c) { return c.rpc('admin_closed_loop', { p_days: days || 30 }); });
      },
      // Guide usage (patch_guide_events.sql): /start, the guides, the Resources menu,
      // the dashboard Help row. Separate RPC; the page works without it.
      guideInsights: function (days) {
        return withClient(function (c) { return c.rpc('admin_guide_insights', { p_days: days || 30 }); });
      },
      // #181 admin home: owner email per vendor for the "Email owner" action
      // (patch_admin_vendor_contacts.sql). Optional: without it the button is hidden.
      vendorContacts: function () {
        return withClient(function (c) { return c.rpc('admin_vendor_contacts'); });
      },
      // #168 — admin invites a vendor: account created for them + storefront
      // basics pre-filled; Supabase emails the invite. Admin-checked server-side.
      inviteVendor: function (payload) {
        return postRoute('/admin/invite-vendor', payload || {}, true);
      },
      // #171 — admin mints a one-time sign-in link for an existing VENDOR account
      // (build their storefront without holding their password). The route
      // refuses admins, shoppers and unknown emails; the link is returned, never
      // emailed. Open it in a PRIVATE window — same browser = replaces your session.
      signInAs: function (payload) {
        return postRoute('/admin/sign-in-as', payload || {}, true);
      },
      // #215 — link / unlink the logins of one person's storefronts (is_admin()-gated
      // RPCs; an admin account can never be linked). Each resolves { data: {ok,
      // storefronts:[...]} | {ok:false, reason}, error }.
      linkStorefronts: function (vendorA, vendorB) {
        return withClient(function (c) { return c.rpc('admin_link_storefronts', { p_vendor_a: Number(vendorA), p_vendor_b: Number(vendorB) }); });
      },
      unlinkStorefront: function (vendorsId) {
        return withClient(function (c) { return c.rpc('admin_unlink_storefront', { p_vendor: Number(vendorsId) }); });
      },
      storefrontLinks: function (vendorsId) {
        return withClient(function (c) { return c.rpc('admin_storefront_links', { p_vendor: Number(vendorsId) }); });
      },
      storefrontGroups: function () {
        return withClient(function (c) { return c.rpc('admin_storefront_groups'); });
      },
      // #208 — prospect follow-ups (docs/supabase/patch_prospects.sql). The
      // list/save/status/markSent RPCs are is_admin()-gated server-side; the
      // three routes (draft / card / send) verify is_admin on app_user and hold
      // the Anthropic + Brevo keys. Every call resolves to { data, error }.
      prospects: function () {
        return withClient(function (c) { return c.rpc('admin_prospects_list'); });
      },
      prospectSave: function (p) {
        return withClient(function (c) { return c.rpc('admin_prospect_save', { p: p || {} }); });
      },
      prospectStatus: function (id, status) {
        return withClient(function (c) { return c.rpc('admin_prospect_status', { p_id: id, p_status: status }); });
      },
      // F knows they signed up (no email on the row to match): stop the sequence and link the storefront.
      prospectSignedUp: function (id, vendorId) {
        return withClient(function (c) { return c.rpc('admin_prospect_mark_signed_up', { p_id: id, p_vendor_id: vendorId || null }); });
      },
      // F sent it herself (Instagram DM / text): stamp touch 1 or 2 without an email.
      prospectMarkSent: function (id, touch, subject, body) {
        return withClient(function (c) { return c.rpc('admin_prospect_mark_sent', { p_id: id, p_touch: touch, p_subject: subject || null, p_body: body || null }); });
      },
      prospectDelete: function (id) {
        return withClient(function (c) { return c.rpc('admin_prospect_delete', { p_id: id }); });
      },
      // Claude writes the two notes in F's voice and stores them on the row.
      prospectDraft: function (id) {
        return postRoute('/admin/prospect-draft', { prospect_id: id }, true);
      },
      // Business-card photo (base64, downscaled by the panel) -> contact fields.
      prospectCard: function (base64, mediaType) {
        return postRoute('/admin/prospect-card', { image: base64, media_type: mediaType }, true);
      },
      // Sends the approved text as a plain email from francesca@ and stamps the touch.
      prospectSend: function (id, touch, subject, body) {
        return postRoute('/admin/prospect-send', { prospect_id: id, touch: touch, subject: subject, body: body }, true);
      }
    },
    // #96-SUGGEST — subcategory taxonomy + the vendor suggestion pipeline.
    // Taxonomy lives in the `subcategory` table now (approvals go live with no
    // script ship); the picker/browse constants are the FALLBACK. The admin
    // RPCs are is_admin()-gated server-side — safe to call from any session,
    // non-admins just get { ok:false, reason:'not_admin' }.
    subcategories: {
      list: function () {
        return withClient(function (c) {
          // #151: keywords = curated search synonyms (patch_subcategory_keywords.sql).
          return c.from('subcategory').select('category_id,slug,label,sort_order,keywords')
            .eq('is_active', true)
            .order('category_id', { ascending: true })
            .order('sort_order', { ascending: true })
            .order('id', { ascending: true });
        });
      },
      // #96-AUTOAPPLY: listing = optional { services_id } or { products_id } —
      // the originating listing; approval then auto-tags it. Params are only
      // sent when provided, so calls still work against the older 2-arg RPC.
      suggest: function (categoryId, label, listing) {
        return withClient(function (c) {
          var params = { p_category_id: categoryId, p_label: label };
          if (listing && listing.services_id != null) params.p_services_id = listing.services_id;
          if (listing && listing.products_id != null) params.p_products_id = listing.products_id;
          return c.rpc('submit_subcategory_suggestion', params);
        });
      },
      // #136: link a suggestion typed while CREATING a listing to the listing
      // that now exists. During creation there is no id yet, so `suggest` above
      // stores both ids NULL — and approval then tags nothing, which is how
      // Nolasko's approved specialty never reached their profile. Called right
      // after a successful create, naming the label just submitted. Idempotent
      // and label-scoped: unknown label returns ok:true, attached:false.
      attachSuggestion: function (label, listing) {
        return withClient(function (c) {
          var params = { p_label: label };
          if (listing && listing.services_id != null) params.p_services_id = listing.services_id;
          if (listing && listing.products_id != null) params.p_products_id = listing.products_id;
          return c.rpc('attach_subcategory_suggestion', params);
        });
      },
      mySuggestions: function () {
        return withClient(function (c) {
          return c.from('subcategory_suggestions')
            .select('id,category_id,suggested_label,status,final_label,created_at,reviewed_at')
            .order('created_at', { ascending: false });
        });
      },
      adminList: function () {
        return withClient(function (c) { return c.rpc('list_subcategory_suggestions'); });
      },
      adminReview: function (id, approve, finalLabel) {
        return withClient(function (c) {
          return c.rpc('review_subcategory_suggestion', {
            p_id: id, p_approve: !!approve, p_final_label: finalLabel || null
          });
        });
      }
    },
    data: {
      // Free plan shared total (patch_free_listing_total.sql, 2026-12-19): the
      // number of listings, products and services together, this vendor may have
      // live, or null when no shared total applies (paid plan, or a vendor from
      // before the change who keeps 3 + 3). Also the live counts of each kind.
      // Any error (including the database change not being in yet) = null, so
      // the pages fall back to the per-kind counters; the database is the guard.
      listingTotal: function (vendorId) {
        return withClient(function (c) {
          return c.rpc('vendor_listing_total_cap', { p_vendors_id: vendorId }).then(function (r) {
            var cap = (r && !r.error && r.data != null) ? Number(r.data) : null;
            if (cap == null || !isFinite(cap)) return { data: { cap: null, services: 0, products: 0 }, error: null };
            return Promise.all([
              c.from('services').select('id', { count: 'exact', head: true }).eq('vendors_id', vendorId).eq('is_active', true),
              c.from('products').select('id', { count: 'exact', head: true }).eq('vendors_id', vendorId).eq('is_active', true)
            ]).then(function (rs) {
              if ((rs[0] && rs[0].error) || (rs[1] && rs[1].error)) return { data: { cap: null, services: 0, products: 0 }, error: null };
              return { data: { cap: cap, services: rs[0].count || 0, products: rs[1].count || 0 }, error: null };
            });
          });
        }).then(function (out) { return out; }, function () {
          return { data: { cap: null, services: 0, products: 0 }, error: null };
        });
      },
      // Active subscription plans (pricing page). RLS plan_public_read gates it.
      plans: function () {
        return withClient(function (c) {
          return c.from('plan').select('*').eq('is_active', true).order('sort_order');
        });
      },
      categories: function () {
        return withClient(function (c) {
          return c.from('category').select('*').eq('is_active', true).order('category_name');
        });
      },
      locations: function () {
        return withClient(function (c) {
          return c.from('locations').select('*').eq('is_active', true).order('location_name');
        });
      },
      // #96 service-aware browse: the names of every ACTIVE listing (services
      // + products) in one paginated query pair. The Market folds them into its search
      // haystack and renders them as "offerings" chips on the vendor cards.
      // Anon RLS (services/products public_read) already scopes rows to active
      // listings of active+approved vendors — only names + owner ids ride the
      // wire. Resolves { data: [{ vendors_id, name, kind }], error } with rows
      // in per-vendor sort_order, services before products (the same order the
      // listing page presents them).
      listingIndex: function () {
        // Paginated with .range(): PostgREST silently LIMITs any response to
        // its max-rows (1000 by default) with no error, which would quietly
        // drop the newest vendors from search once active listings pass 1000
        // rows (#96 review finding). The order is a total one (id is unique),
        // so pages can't skip or duplicate rows. On a mid-pagination error the
        // rows collected so far ride back beside the error — partial coverage
        // beats none.
        var PAGE = 1000;
        function fetchAll(c, table, cols) {
          var acc = [];
          function step(from) {
            return c.from(table).select(cols).eq('is_active', true)
              .order('vendors_id', { ascending: true }).order('sort_order', { ascending: true }).order('id', { ascending: true })
              .range(from, from + PAGE - 1)
              .then(function (res) {
                if (res && res.error) return { data: acc, error: res.error };
                var rows = (res && res.data) || [];
                acc = acc.concat(rows);
                if (rows.length < PAGE) return { data: acc, error: null };
                return step(from + PAGE);
              });
          }
          return step(0);
        }
        return withClient(function (c) {
          return Promise.all([
            fetchAll(c, 'services', 'vendors_id,service_name'),
            fetchAll(c, 'products', 'vendors_id,product_name')
          ]).then(function (rs) {
            var svc = rs[0] || {}, prod = rs[1] || {};
            // Partial success still helps (chips/search for the kind that
            // loaded); only a double failure surfaces as an error.
            if (svc.error && prod.error) return { data: null, error: svc.error };
            var items = [];
            (svc.data || []).forEach(function (r) {
              if (r && r.vendors_id != null && r.service_name) items.push({ vendors_id: r.vendors_id, name: r.service_name, kind: 'service' });
            });
            (prod.data || []).forEach(function (r) {
              if (r && r.vendors_id != null && r.product_name) items.push({ vendors_id: r.vendors_id, name: r.product_name, kind: 'product' });
            });
            return { data: items, error: null };
          });
        });
      }
    }
  };
})();

// ============================================================================
// LokaliFocusPicker (F 2026-11-21, "Focal point: all of them"): one shared
// "tap where the photo should center" window for every vendor photo that the
// site crops (logo, owner photo, extra listing photos, Collections photos).
// The value is a percent pair; renderers map it 1:1 to CSS object-position.
//   LokaliFocusPicker.open({ url, x, y, shapes: ['circle','card','square'],
//                            title, onSave: function (x, y) -> Promise<bool> })
//   LokaliFocusPicker.pos(x, y) -> 'X% Y%' or '' when unset
// The URL is set via the img property (never markup). Nothing is written
// until Save; Reset clears back to centered (null, null).
// ============================================================================
(function () {
  'use strict';
  if (window.LokaliFocusPicker) return;
  var FONT = "'Plus Jakarta Sans',-apple-system,system-ui,sans-serif";
  function clamp(n) { n = Math.round(Number(n)); return isFinite(n) ? Math.max(0, Math.min(100, n)) : 50; }
  function pos(x, y) {
    return (x == null || y == null || x === '' || y === '') ? '' : (clamp(x) + '% ' + clamp(y) + '%');
  }
  function apply(img, x, y) { if (img) img.style.objectPosition = pos(x, y) || 'center'; }

  function open(o) {
    o = o || {};
    if (!o.url) return;
    var x = o.x == null ? null : clamp(o.x), y = o.y == null ? null : clamp(o.y);
    var prevFocus = document.activeElement;
    var shapes = (o.shapes && o.shapes.length) ? o.shapes : ['card'];

    var ov = document.createElement('div');
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
    ov.setAttribute('aria-label', o.title || 'Choose the center of this photo');
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(40,30,80,.45);display:flex;align-items:center;justify-content:center;padding:16px;font-family:' + FONT + ';';
    var box = document.createElement('div');
    box.style.cssText = 'background:#fff;border-radius:18px;max-width:560px;width:100%;max-height:92vh;overflow:auto;padding:22px 22px 18px;box-shadow:0 18px 50px rgba(60,40,140,.25);color:#2A2740;';
    ov.appendChild(box);

    var h = document.createElement('div');
    h.style.cssText = 'font-size:18px;font-weight:700;margin-bottom:4px;';
    h.textContent = o.title || 'Choose the center of this photo';
    var sub = document.createElement('div');
    sub.style.cssText = 'font-size:13.5px;color:#6B6880;line-height:1.5;margin-bottom:14px;';
    sub.textContent = 'Tap the part of the photo that should always stay in view, like a face. The small previews show how it will look.';
    box.appendChild(h); box.appendChild(sub);

    var row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:18px;flex-wrap:wrap;align-items:flex-start;';
    box.appendChild(row);

    // the whole photo, uncropped, with a dot on the chosen point
    var stage = document.createElement('div');
    stage.style.cssText = 'position:relative;flex:1 1 240px;min-width:200px;border-radius:12px;overflow:hidden;background:#F5F3FC;cursor:crosshair;touch-action:none;line-height:0;';
    var full = document.createElement('img');
    full.alt = ''; full.draggable = false;
    full.style.cssText = 'width:100%;height:auto;max-height:52vh;object-fit:contain;display:block;user-select:none;-webkit-user-drag:none;';
    full.src = o.url;
    var dot = document.createElement('div');
    dot.style.cssText = 'position:absolute;width:26px;height:26px;margin:-13px 0 0 -13px;border-radius:50%;border:3px solid #fff;background:rgba(96,2,238,.85);box-shadow:0 1px 6px rgba(40,20,100,.45);pointer-events:none;';
    stage.appendChild(full); stage.appendChild(dot);
    row.appendChild(stage);

    var side = document.createElement('div');
    side.style.cssText = 'display:flex;flex-direction:column;gap:12px;flex:0 0 auto;';
    row.appendChild(side);
    var previews = [];
    var LABEL = { circle: 'Round photo', card: 'Card', square: 'Square tile' };
    shapes.forEach(function (sh) {
      var w = document.createElement('div');
      var f = document.createElement('div');
      var d = sh === 'circle' ? 'width:84px;height:84px;border-radius:50%;'
            : sh === 'square' ? 'width:96px;height:96px;border-radius:12px;'
            : 'width:150px;height:100px;border-radius:12px;';
      f.style.cssText = d + 'overflow:hidden;border:1px solid #E7E3F5;background:#F5F3FC;';
      var im = document.createElement('img');
      im.alt = ''; im.src = o.url;
      im.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
      f.appendChild(im);
      var l = document.createElement('div');
      l.style.cssText = 'font-size:12px;color:#6B6880;margin-top:5px;';
      l.textContent = LABEL[sh] || '';
      w.appendChild(f); w.appendChild(l);
      side.appendChild(w);
      previews.push(im);
    });

    function paint() {
      var px = x == null ? 50 : x, py = y == null ? 50 : y;
      // the dot sits on the drawn image, which object-fit:contain may letterbox
      var r = stage.getBoundingClientRect(), nw = full.naturalWidth, nh = full.naturalHeight;
      var dw = r.width, dh = r.height, ox = 0, oy = 0;
      if (nw && nh && r.width && r.height) {
        var s = Math.min(r.width / nw, r.height / nh);
        dw = nw * s; dh = nh * s; ox = (r.width - dw) / 2; oy = (r.height - dh) / 2;
      }
      dot.style.left = (ox + dw * px / 100) + 'px';
      dot.style.top = (oy + dh * py / 100) + 'px';
      previews.forEach(function (im) { apply(im, x, y); });
    }
    function setFrom(e) {
      var r = stage.getBoundingClientRect(), nw = full.naturalWidth, nh = full.naturalHeight;
      var dw = r.width, dh = r.height, ox = 0, oy = 0;
      if (nw && nh) { var s = Math.min(r.width / nw, r.height / nh); dw = nw * s; dh = nh * s; ox = (r.width - dw) / 2; oy = (r.height - dh) / 2; }
      if (!dw || !dh) return;
      x = clamp(((e.clientX - r.left - ox) / dw) * 100);
      y = clamp(((e.clientY - r.top - oy) / dh) * 100);
      paint();
    }
    var dragging = false;
    stage.addEventListener('pointerdown', function (e) { dragging = true; try { stage.setPointerCapture(e.pointerId); } catch (err) {} setFrom(e); e.preventDefault(); });
    stage.addEventListener('pointermove', function (e) { if (dragging) setFrom(e); });
    stage.addEventListener('pointerup', function () { dragging = false; });
    stage.addEventListener('pointercancel', function () { dragging = false; });
    full.addEventListener('load', paint);

    var msg = document.createElement('div');
    msg.setAttribute('role', 'status');
    msg.style.cssText = 'font-size:13px;color:#B42318;min-height:18px;margin-top:10px;';
    box.appendChild(msg);

    var bar = document.createElement('div');
    bar.style.cssText = 'display:flex;gap:10px;justify-content:flex-end;align-items:center;flex-wrap:wrap;margin-top:6px;';
    function btn(t, primary) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = t;
      b.style.cssText = 'font-family:' + FONT + ';font-size:14px;font-weight:600;border-radius:10px;padding:10px 18px;cursor:pointer;min-height:44px;' +
        (primary ? 'background:#6002EE;color:#fff;border:0;' : 'background:#fff;color:#4A1FB0;border:1px solid #DCD3FA;');
      return b;
    }
    var reset = btn('Center it', false);
    reset.style.marginRight = 'auto';
    var cancel = btn('Cancel', false);
    var save = btn('Save', true);
    bar.appendChild(reset); bar.appendChild(cancel); bar.appendChild(save);
    box.appendChild(bar);

    function close() {
      document.removeEventListener('keydown', onKey);
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      try { if (prevFocus && prevFocus.focus) prevFocus.focus(); } catch (e) {}
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    reset.addEventListener('click', function () { x = null; y = null; paint(); });
    cancel.addEventListener('click', close);
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    save.addEventListener('click', function () {
      save.disabled = true; save.textContent = 'Saving…'; msg.textContent = '';
      Promise.resolve(o.onSave ? o.onSave(x, y) : true).then(function (ok) {
        if (ok === false) throw new Error('save failed');
        close();
      }).catch(function () {
        save.disabled = false; save.textContent = 'Save';
        msg.textContent = 'That did not save. Check your connection and try again.';
      });
    });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(ov);
    paint();
    setTimeout(function () { try { save.focus(); } catch (e) {} }, 0);
  }

  // A small "Center photo" button for editors to place beside a photo.
  function button(label) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = label || 'Center photo';
    b.style.cssText = 'font-family:' + FONT + ';font-size:12.5px;font-weight:600;color:#4A1FB0;background:#F3EEFF;border:1px solid #E2D8FD;border-radius:999px;padding:6px 12px;cursor:pointer;min-height:32px;';
    return b;
  }

  window.LokaliFocusPicker = { open: open, pos: pos, apply: apply, button: button };
})();
