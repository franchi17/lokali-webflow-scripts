/*
  Lokali — Settings page wiring.
  Hosted version of the former inline settings-page-embed.html paste; load with ONE <script defer src> tag on the Settings page after the sitewide bundle.
  Requires (already site-wide): the API client (lokali-api-adapter.js), lokali-auth.js, lokali-dashboard.js.
  Optional: lokali-billing.js (for the Stripe portal/upgrade buttons via data-lokali-portal / data-lokali-checkout).

  ELEMENT IDs THIS SCRIPT LOOKS FOR (add in Webflow; anything missing is skipped safely):
    Inputs   : #settings-first-name (or existing #First-Name-Input), #settings-last-name (or #Last-Name-Input)
    Display  : #settings-email, #settings-account-type, #settings-current-plan
    Buttons  : #settings-save-btn, #settings-view-plans,
               #settings-change-email + #settings-change-password (both open the LokaliAuth
               account panel — email + password are managed there),
               #settings-deactivate, #settings-reactivate, #settings-delete
    Toggles  : #toggle-visibility-public  (on = listing live, off = deactivated)
               #toggle-visibility-reviews (PRO/FEATURED) — show public reviews
               #toggle-notify-inquiry, #toggle-notify-announcements,
               #toggle-notify-promotional (PRO/FEATURED), #toggle-notify-review (PRO/FEATURED)
  Set window.LOKALI_PRICING_URL to override the "View Plans" destination (default /pricing).
*/
(function () {
  'use strict';

  // Quick fixes 2026-11-23 (team review, F 'Yes, all eight'): the Webflow switch
  // embeds on this page carry their own orange (#FF8C35); Availability's switches
  // are violet. One rule makes them match the brand guide's one violet.
  // Redraw 2026-12-07 (dashboard-rest-2026-12/settings, F 12-07 'Yes, use lavender'): ONE
  // switch shared with Availability: 52x32; off = white track, 1.5px #8A84A3 edge and knob;
  // on = #9478DC lavender track, white knob. Violet stays for the one main button. The
  // checkbox stays the real control (visually hidden, not display:none) so it can take
  // keyboard focus and show a focus ring. Same style id as before (idempotent).
  (function () {
    if (document.getElementById('lok-settings-switch-violet')) return;
    var st = document.createElement('style'); st.id = 'lok-settings-switch-violet';
    st.textContent =
      '.lk-toggle{position:relative;display:inline-flex !important;align-items:center;min-height:44px;cursor:pointer;}' +
      '.lk-toggle input{display:block !important;position:absolute !important;opacity:0 !important;width:1px !important;height:1px !important;margin:0 !important;pointer-events:none;}' +
      '.lk-toggle .lk-toggle-track{box-sizing:border-box !important;width:52px !important;height:32px !important;border-radius:16px !important;background:#fff !important;border:1.5px solid #8A84A3 !important;position:relative;transition:background .15s,border-color .15s;}' +
      '.lk-toggle .lk-toggle-thumb{width:22px !important;height:22px !important;top:3.5px !important;left:3.5px !important;background:#8A84A3 !important;box-shadow:none !important;transition:transform .15s,background .15s;}' +
      '.lk-toggle input:checked + .lk-toggle-track{background:#9478DC !important;border-color:#9478DC !important;}' +
      '.lk-toggle input:checked + .lk-toggle-track .lk-toggle-thumb{background:#fff !important;transform:translateX(20px) !important;}' +
      '.lk-toggle input:focus-visible + .lk-toggle-track{outline:2px solid #6002EE;outline-offset:3px;}' +
      '.lk-toggle input:disabled + .lk-toggle-track{cursor:not-allowed;}' +
      '@media (prefers-reduced-motion:reduce){.lk-toggle .lk-toggle-track,.lk-toggle .lk-toggle-thumb{transition:none;}}';
    (document.head || document.documentElement).appendChild(st);
  })();

  var PRO_PLANS = ['pro', 'featured'];
  // Toggles that are a paid-plan perk (disabled + dimmed on Free).
  var PRO_ONLY_TOGGLES = ['toggle-visibility-reviews', 'toggle-notify-promotional', 'toggle-notify-review'];

  var _user = null;
  var _vendor = null;
  var _plan = 'free';
  var _planEnds = ''; // set when a portal cancel is pending (41g) — "ends <date>"
  var _customUrlAllowed = null; // plan.custom_profile_url when billing exposes it; else inferred from plan code
  var _prefs = null;            // vendor preferences (notifications + review visibility)

  function $(id) { return document.getElementById(id); }
  function firstEl(ids) { for (var i = 0; i < ids.length; i++) { var e = $(ids[i]); if (e) return e; } return null; }
  function inputOf(el) {
    if (!el) return null;
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return el;
    return el.querySelector ? el.querySelector('input,textarea') : null;
  }
  function setText(el, v) { if (el) el.textContent = (v == null ? '' : String(v)); }
  // Escape untrusted strings before interpolating into innerHTML.
  function escapeHtml(v) {
    return String(v == null ? '' : v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toast(type, msg) {
    // Redraw 2026-12-07: one calm white message (was green / blue / red pills). Phones:
    // at the bottom, 16px above the safe area, so it never covers the page title.
    // Laptops: top centre of the white sheet. Tick circle lavender; a problem gets rose.
    var el = $('lokali-settings-toast');
    if (!el) {
      if (!$('lok-set-toast-css')) {
        var tcss = document.createElement('style'); tcss.id = 'lok-set-toast-css';
        tcss.textContent =
          '#lokali-settings-toast{position:fixed;left:16px;right:16px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:9999;max-width:420px;margin:0 auto;box-sizing:border-box;' +
            "display:none;align-items:center;gap:12px;padding:12px 16px;background:#fff;color:#45415A;border-radius:14px;box-shadow:0 6px 24px rgba(69,65,90,.18);font-family:'Plus Jakarta Sans',sans-serif;font-size:14px;line-height:1.35;font-weight:500;text-align:left;}" +
          '#lokali-settings-toast.on{display:flex;}' +
          '#lokali-settings-toast .lok-t-ic{flex:none;width:28px;height:28px;border-radius:50%;background:#EEE6FD;color:#45415A;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;}' +
          '#lokali-settings-toast.bad .lok-t-ic{background:#FDE6F2;color:#B0006A;}' +
          '@media (min-width:992px){#lokali-settings-toast{top:24px;bottom:auto;left:236px;right:0;}}';
        document.head.appendChild(tcss);
      }
      el = document.createElement('div');
      el.id = 'lokali-settings-toast';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.className = (type === 'success' || type === 'info') ? '' : 'bad';
    el.innerHTML = '';
    var ic = document.createElement('span'); ic.className = 'lok-t-ic'; ic.setAttribute('aria-hidden', 'true');
    ic.textContent = type === 'success' ? '✓' : (type === 'info' ? 'i' : '!');
    var tx = document.createElement('span'); tx.textContent = msg || '';
    el.appendChild(ic); el.appendChild(tx);
    el.classList.add('on');
    el.style.display = '';
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.style.display = 'none'; }, 5000);
  }

  function isPro() { return PRO_PLANS.indexOf((_plan || 'free').toLowerCase()) !== -1; }

  function init() {
    if (window.LokaliDashboard && window.LokaliDashboard.requireAuth && !window.LokaliDashboard.requireAuth()) return;
    if (window.LokaliDashboard && window.LokaliDashboard.preventFormSubmit) window.LokaliDashboard.preventFormSubmit();
    // Dashboard load cover (2026-12-03): the site head code holds the Settings body back
    // (the published page says plan 'Free' for everyone) until the real page is drawn.
    function mainReady() { try { document.documentElement.classList.add('lok-dash-main-ready'); } catch (e) {} }
    load().then(populate).then(bind).then(regroup).then(mainReady, function (err) { mainReady(); throw err; }).catch(function (err) {
      console.error('[Settings] init error:', err);
    });
  }

  function load() {
    var calls = [window.LokaliAPI.auth.me()];
    if (window.LokaliAPI.plans && window.LokaliAPI.plans.getMyBilling) calls.push(window.LokaliAPI.plans.getMyBilling());
    else calls.push(Promise.resolve(null));
    if (window.LokaliAPI.vendors && window.LokaliAPI.vendors.getPreferences) calls.push(window.LokaliAPI.vendors.getPreferences());
    else calls.push(Promise.resolve(null));
    // auth/me does not carry the vendor record; fetch vendor/me so the listing
    // visibility toggle (and any vendor-derived field) reflects real state.
    if (window.LokaliAPI.vendors && window.LokaliAPI.vendors.me) calls.push(window.LokaliAPI.vendors.me());
    else calls.push(Promise.resolve(null));
    return Promise.all(calls).then(function (res) {
      var me = res[0];
      if (me && me.error) {
        if (me.status === 401) { if (window.LokaliAPI.clearToken) window.LokaliAPI.clearToken(); window.location.href = '/login'; return new Promise(function () {}); }
        throw new Error(me.error);
      }
      var d = (me && me.data) || {};
      _user = d.user || d;
      _vendor = d.vendor || (d.user ? null : d.vendor) || null;
      var vendorRes = res[3];
      if (vendorRes && !vendorRes.error && vendorRes.data) {
        _vendor = vendorRes.data.vendor || vendorRes.data;
      }
      var billing = res[1];
      if (billing && !billing.error && billing.data) {
        var b = billing.data;
        _plan = (b.plan_code || b.plan || (b.plan && b.plan.code) || (b.subscription && b.subscription.plan_code) || 'free');
        if (b.plan && b.plan.code) _plan = b.plan.code;
        var feat = b.features || b.plan || {};
        if (typeof feat.custom_profile_url === 'boolean') _customUrlAllowed = feat.custom_profile_url;
        // 41g — pending cancellation: plan runs until period end, then stops.
        _planEnds = '';
        if (b.cancel_at_period_end === true && b.current_period_end) {
          var endsTs = b.current_period_end;
          if (endsTs < 1e12) endsTs = endsTs * 1000; // tolerate unix seconds
          try {
            _planEnds = new Date(endsTs).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
          } catch (e) { _planEnds = ''; }
        }
      }
      var prefsRes = res[2];
      if (prefsRes && !prefsRes.error && prefsRes.data) _prefs = prefsRes.data;
    });
  }

  function populate() {
    var fn = inputOf(firstEl(['settings-first-name', 'First-Name-Input']));
    var ln = inputOf(firstEl(['settings-last-name', 'Last-Name-Input']));
    if (fn) fn.value = (_user && _user.first_name) || '';
    if (ln) ln.value = (_user && _user.last_name) || '';

    setText($('settings-email'), (_user && _user.email) || '');
    setText($('settings-account-type'), _titlecase((_user && _user.role) || 'vendor'));
    // #230 (found 2026-10-29): this used to write the ROW's textContent, which
    // threw away the native "View Plans" link (#settings-view-plans) on every
    // load, so Settings never showed a way to change plan. Write the text
    // child only; the row keeps its link (and lokali-billing.js's additions).
    var planRow = $('settings-current-plan');
    setText((planRow && planRow.querySelector('.settings-lokali-text')) || planRow,
      _titlecase(_plan || 'free') + (_planEnds ? ' · ends ' + _planEnds : ''));

    // Listing visibility = vendor.is_active
    var vis = $('toggle-visibility-public');
    if (vis && _vendor) {
      var visInput = vis.tagName === 'INPUT' ? vis : inputOf(vis);
      if (visInput) visInput.checked = !!_vendor.is_active;
    }

    // Notification / review preferences (persisted via vendor/me/preferences)
    if (_prefs) {
      var prefMap = {
        'toggle-notify-inquiry'      : 'notify_inquiry',
        'toggle-notify-announcements': 'notify_announcements',
        'toggle-notify-promotional'  : 'notify_promotional',
        'toggle-notify-review'       : 'notify_review',
        'toggle-visibility-reviews'  : 'show_public_reviews'
      };
      Object.keys(prefMap).forEach(function (id) {
        var t = $(id); if (!t) return;
        var input = t.tagName === 'INPUT' ? t : inputOf(t);
        if (input) input.checked = !!_prefs[prefMap[id]];
      });
    }

    mountSlugEditor();
    mountNewsletterToggle(); // #54 — person-level newsletter opt-out
    mountCircleToggle();     // #170 — The Lokali Circle (vendor-only email) opt-out

    // Gate paid-only toggles on Free plans
    if (!isPro()) {
      PRO_ONLY_TOGGLES.forEach(function (id) {
        var t = $(id); if (!t) return;
        var input = t.tagName === 'INPUT' ? t : inputOf(t);
        if (input) { input.disabled = true; input.checked = false; }
        var label = (input && input.closest) ? input.closest('label') : t;
        // Redraw 2026-12-07: a locked switch is drawn OFF at full strength (no fading);
        // the 'Pro & Featured' tag carries the meaning.
        if (label && label.style) { label.style.pointerEvents = 'none'; label.style.cursor = 'not-allowed'; }
        if (input) input.setAttribute('aria-disabled', 'true');
        // pointer-events:none suppresses a title tooltip — the unlock hint has
        // to be visible text (linked to /pricing).
        var row = t.closest ? t.closest('.div-block-160') : null;
        var head = row ? row.querySelector('.notifications-header') : null;
        if (head && !head.querySelector('.lok-pro-pill')) {
          var pill = document.createElement('a');
          pill.className = 'lok-pro-pill';
          pill.href = (typeof window.LOKALI_PRICING_URL === 'string' && window.LOKALI_PRICING_URL) || '/pricing';
          pill.textContent = 'Pro & Featured';
          pill.style.cssText = 'display:inline-flex;align-items:center;height:24px;margin-left:8px;padding:0 10px;border-radius:12px;background:#EEE6FD;color:#5F5B78;' +
            "font-family:'Plus Jakarta Sans',sans-serif;font-size:12px;font-weight:700;text-decoration:none;vertical-align:middle;white-space:nowrap;";
          head.appendChild(pill);
        }
      });
    }
  }

  function _titlecase(s) { s = String(s || ''); return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  // ---------------------------------------------------------------------------
  // Custom profile URL (Pro & Featured). Self-mounting — no Webflow edits.
  // Mounts after the plan display (or wherever #lok-slug-section is placed).
  // ---------------------------------------------------------------------------
  function slugAllowed() {
    if (_customUrlAllowed != null) return _customUrlAllowed;
    return isPro();
  }

  function mountSlugEditor() {
    if (!window.LokaliAPI.vendors || !window.LokaliAPI.vendors.updateSlug) return;
    var host = $('lok-slug-section');
    if (!host) {
      var anchor = $('settings-current-plan');
      var card = anchor ? (anchor.closest('section, .settings-card, [class*="card"]') || anchor.parentElement) : null;
      if (!card) return;
      host = document.createElement('div');
      host.id = 'lok-slug-section';
      host.style.cssText = 'margin-top:16px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;';
      card.appendChild(host);
    }

    var currentSlug = (_vendor && _vendor.slug) || '';
    // Redraw 2026-12-07: sentence-case label, 'golokali.com/' inside one 48px box with a
    // #9478DC edge, Save address quiet until a new free address is typed (then the page's
    // one violet button). Free: a lined row with a lock tile and a 'Pro & Featured' tag
    // (a /pricing link, which lokali-billing.js opens as the plan window).
    if (!$('lok-slug-css')) {
      var scss = document.createElement('style'); scss.id = 'lok-slug-css';
      scss.textContent =
        '#lok-slug-section{margin-top:24px !important;color:#45415A;}' +
        '#lok-slug-section .lok-slug-lb{display:block;font-size:14px;font-weight:600;color:#45415A;margin:0 0 6px;}' +
        '#lok-slug-section .lok-slug-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;}' +
        '#lok-slug-section .lok-slug-box{flex:1 1 240px;display:flex;align-items:stretch;height:48px;border:1px solid #9478DC;border-radius:12px;background:#fff;overflow:hidden;box-sizing:border-box;}' +
        '#lok-slug-section .lok-slug-box:focus-within{box-shadow:0 0 0 3px #E3D6FB;}' +
        '#lok-slug-section .lok-slug-box.bad{border-color:#B0006A;}' +
        '#lok-slug-section .lok-slug-pre{display:flex;align-items:center;padding:0 2px 0 14px;font-size:16px;color:#6E6A85;white-space:nowrap;}' +
        '#lok-slug-section #lok-slug-input{flex:1;min-width:0;height:100%;border:0 !important;outline:0;padding:0 14px 0 0;font-size:16px !important;color:#45415A;background:transparent;font-family:inherit;min-height:0 !important;}' +
        '#lok-slug-section #lok-slug-save{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 22px;border-radius:12px;border:1px solid #CFC8DF;background:#fff;color:#6E6A85;font-size:16px;font-weight:600;font-family:inherit;cursor:pointer;white-space:nowrap;}' +
        '#lok-slug-section #lok-slug-save.go{background:#6002EE;border-color:#6002EE;color:#fff;font-weight:700;}' +
        '#lok-slug-section #lok-slug-save:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}' +
        '#lok-slug-section #lok-slug-status{font-size:14px;font-weight:600;margin-top:8px;color:#6E6A85;}' +
        '#lok-slug-section #lok-slug-status:empty{display:none;}' +
        '#lok-slug-section .lok-slug-hint{font-size:12px;line-height:1.45;color:#6E6A85;margin-top:6px;}' +
        '#lok-slug-section .lok-slug-lock{display:flex;align-items:center;gap:16px;min-height:72px;padding:12px 0;border-top:1px solid #E7E1F3;border-bottom:1px solid #E7E1F3;}' +
        '#lok-slug-section .lok-slug-ico{flex:none;width:40px;height:40px;border-radius:12px;background:#EEE6FD;color:#45415A;display:flex;align-items:center;justify-content:center;}' +
        '#lok-slug-section .lok-slug-lock b{display:block;font-size:16px;font-weight:600;line-height:1.35;}' +
        '#lok-slug-section .lok-slug-lock span.t{display:block;font-size:14px;line-height:1.45;color:#6E6A85;margin-top:2px;}' +
        '#lok-slug-section .lok-slug-chip{flex:none;margin-left:auto;display:inline-flex;align-items:center;height:24px;padding:0 10px;border-radius:12px;background:#EEE6FD;color:#5F5B78;font-size:12px;font-weight:700;text-decoration:none;white-space:nowrap;}';
      document.head.appendChild(scss);
    }

    if (!slugAllowed()) {
      host.innerHTML =
        '<div class="lok-slug-lock"><span class="lok-slug-ico" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg></span>' +
        '<div style="flex:1;min-width:0;"><b>Your own web address</b><span class="t">Claim your own link, like golokali.com/' + escapeHtml(currentSlug || 'your-name') + ', with Pro &amp; Featured.</span></div>' +
        '<a class="lok-slug-chip" href="' + escapeHtml((typeof window.LOKALI_PRICING_URL === 'string' && window.LOKALI_PRICING_URL) || '/pricing') + '">Pro &amp; Featured</a></div>';
      return;
    }

    host.innerHTML =
      '<label class="lok-slug-lb" for="lok-slug-input">Your own web address</label>' +
      '<div class="lok-slug-row"><div class="lok-slug-box"><span class="lok-slug-pre" aria-hidden="true">golokali.com/</span>' +
      '<input id="lok-slug-input" type="text" value="' + escapeHtml(currentSlug) + '" maxlength="30" autocomplete="off" spellcheck="false" aria-describedby="lok-slug-status">' +
      '</div><button type="button" id="lok-slug-save">Save address</button></div>' +
      '<div id="lok-slug-status" aria-live="polite"></div>' +
      '<div class="lok-slug-hint">Lowercase letters, numbers, hyphens. One change every 30 days; your old link keeps working.</div>';

    var input = $('lok-slug-input');
    var saveBtn = $('lok-slug-save');
    var status = $('lok-slug-status');
    var checkTimer = null;

    // #132 (same defect as #129, different surface): change_vendor_slug answers
    // in CODES and this page toasted them verbatim — a vendor hitting the
    // 30-day limit read "rate_limited". Every refusal the RPC can return gets a
    // sentence; anything unmapped falls through to the our-fault line, never the
    // raw code. Note "your old link keeps working" in the hint above is now
    // true — the Worker 301s retired slugs as of 2026-08-16 (#130).
    var SLUG_OUR_FAULT = 'Something went wrong on our end. Your web address wasn’t changed. Please try again.';
    var SLUG_ERRORS = {
      rate_limited:  'You can change your web address once every 30 days. You changed it recently, so try again later.',
      slug_taken:    'That web address is taken. Try another.',
      slug_reserved: 'That web address is reserved by Lokali. Try another.',
      invalid_slug:  'Use 3 to 30 characters: lowercase letters, numbers and hyphens only.',
      plan_required: 'Your own web address is a Pro and Featured feature. Upgrade to claim yours.',
      not_found:     'We couldn’t find your storefront. Try reloading the page.',
      unauthorized:  'You were signed out to keep your account safe. Sign in again, then save once more.'
    };
    function slugErrorMessage(code) { return SLUG_ERRORS[code] || SLUG_OUR_FAULT; }

    function setStatus(msg, color) { if (status) { status.textContent = msg || ''; status.style.color = color || '#6E6A85'; } }
    // Look only: the box edge turns rose on a problem; Save turns violet when a new,
    // free address is typed. What Save does is unchanged.
    var box = input.parentNode;
    function look(state) {
      if (box && box.classList) box.classList.toggle('bad', state === 'bad');
      if (saveBtn && saveBtn.classList) saveBtn.classList.toggle('go', state === 'go');
    }

    input.addEventListener('input', function () {
      var v = input.value.trim().toLowerCase();
      input.value = v;
      clearTimeout(checkTimer);
      look('');
      if (!v || v === currentSlug) { setStatus(''); return; }
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v) || v.length < 3) {
        setStatus('Use 3 to 30 characters: lowercase letters, numbers and single hyphens.', '#B0006A');
        look('bad');
        return;
      }
      setStatus('Checking availability…');
      checkTimer = setTimeout(function () {
        window.LokaliAPI.vendors.slugAvailable(v).then(function (r) {
          if (input.value.trim() !== v) return; // stale
          // A failed check resolves an { error } envelope with no `available`
          // key — don't report that as "taken".
          if (!r || r.error) { setStatus('Couldn’t check availability. Try again.'); return; }
          if (r.available) { setStatus('✓ golokali.com/' + v + ' is available', '#45415A'); look('go'); }
          else { setStatus('That web address is taken. Try another.', '#B0006A'); look('bad'); }
        });
      }, 450);
    });

    saveBtn.addEventListener('click', function () {
      var v = input.value.trim().toLowerCase();
      if (!v || v === currentSlug) return;
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving…';
      window.LokaliAPI.vendors.updateSlug(v).then(function (res) {
        if (res.error) {
          var msg = slugErrorMessage(res.error);
          setStatus(msg, '#B0006A');
          look('bad');
          toast('error', msg);
        } else {
          currentSlug = (res.data && (res.data.slug || (res.data.value && res.data.value.slug))) || v;
          if (_vendor) _vendor.slug = currentSlug;
          setStatus('✓ Your profile now lives at golokali.com/' + currentSlug, '#45415A');
          look('');
          toast('success', 'Web address saved.');
        }
      }).catch(function () {
        toast('error', 'We couldn\u2019t reach Lokali, so nothing changed. Check your connection and try again.');
      }).then(function () {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save address';
      });
    });
  }

  // Persist a single preference toggle (notifications / review visibility).
  // ── #54 "The Neighborhood Edit" newsletter toggle ──────────────────────────
  // Injected rather than authored in Webflow because the sibling notification
  // toggles are HtmlEmbed elements wrapping a raw <input type="checkbox">, and
  // Webflow's element builder refuses a standalone checkbox ("Checkbox Field can
  // only be placed in a Form"). We clone the existing row markup exactly
  // (.div-block-160 + .notifications-header + .settings-lokali-text + the
  // .lk-toggle embed) so it is visually indistinguishable; the .lk-toggle CSS is
  // already on the page from the sibling embeds, so no styles are duplicated.
  //
  // PERSON-LEVEL, not storefront-level: this writes app_user.notif_letter — the
  // same flag the customer /account page toggles — NOT vendor_preferences. A
  // newsletter goes to a person's inbox, every vendor owns an app_user row, and
  // the #66 account model is person-first. (vendor_preferences.notify_promotional
  // is a different thing: storefront marketing consent, default OFF, Pro-gated.)
  // Consequence worth knowing: a vendor who also shops sees one shared setting
  // here and on /account, which is correct — one person, one newsletter.
  function mountNewsletterToggle() {
    if ($('toggle-notify-letter')) return;                 // idempotent
    var anchor = $('toggle-notify-announcements');
    if (!anchor) return;                                   // markup changed — skip silently
    var row = anchor.closest ? anchor.closest('.div-block-160') : null;
    if (!row || !row.parentNode) return;

    var newRow = document.createElement('div');
    newRow.className = row.className || 'div-block-160';
    var label = document.createElement('div');
    var h = document.createElement('div');
    h.className = 'notifications-header';
    h.textContent = 'The Neighborhood Edit';
    var p = document.createElement('div');
    p.className = 'settings-lokali-text';
    p.textContent = 'Our bi-monthly newsletter: vendor spotlights and what’s new on Lokali. Rare by design.';
    label.appendChild(h); label.appendChild(p);

    var embed = document.createElement('div');
    embed.id = 'toggle-notify-letter';
    embed.className = anchor.className || 'w-embed';
    // Static markup only (no interpolation) — matches the sibling embeds.
    embed.innerHTML =
      '<label class="lk-toggle">' +
        '<input type="checkbox" />' +
        '<span class="lk-toggle-track"><span class="lk-toggle-thumb"></span></span>' +
      '</label>';

    newRow.appendChild(label);
    newRow.appendChild(embed);
    row.parentNode.insertBefore(newRow, row.nextSibling);

    var input = inputOf(embed);
    if (!input) return;
    // The header div isn't associated with the checkbox — name it directly.
    input.setAttribute('aria-label', 'The Neighborhood Edit newsletter');
    // Default ON: treat null/undefined as subscribed, same reading as
    // lokali-account.js and the admin_newsletter_recipients() `is not false`.
    input.checked = !(_user && _user.notif_letter === false);
    input.addEventListener('change', function () { saveLetter(input.checked, input); });
  }

  function saveLetter(value, inputEl) {
    if (!(window.LokaliAPI.account && window.LokaliAPI.account.update)) return;
    window.LokaliAPI.account.update({ notif_letter: !!value }).then(function (res) {
      if (res && res.error) {
        toast('error', 'Could not save preference.');
        if (inputEl) inputEl.checked = !value; // revert
        return;
      }
      if (_user) _user.notif_letter = !!value;
      // Mirror to the Brevo list (best-effort; the save already succeeded).
      try {
        var sa = window.LokaliSupabaseAPI && window.LokaliSupabaseAPI.account; // mirror lives on the client, not the adapter
        if (sa && sa.syncNewsletter) sa.syncNewsletter();
      } catch (e) {}
      flashSaved(inputEl);
    }).catch(function () {
      toast('error', 'We couldn\u2019t reach Lokali, so nothing changed. Check your connection and try again.');
      if (inputEl) inputEl.checked = !value;
    });
  }

  // ── #170 "The Lokali Circle" — the vendor-only monthly email ───────────────
  // Same injection technique and the same person-level flag pattern as the
  // Neighborhood Edit toggle above, on its own column (app_user.notif_circle)
  // so opting out of one never opts you out of the other. Sits directly under
  // the Neighborhood Edit row; if that row failed to mount, anchors on the
  // announcements row instead so the Circle toggle still appears.
  function mountCircleToggle() {
    if ($('toggle-notify-circle')) return;                 // idempotent
    var anchor = $('toggle-notify-letter') || $('toggle-notify-announcements');
    if (!anchor) return;                                   // markup changed — skip silently
    var row = anchor.closest ? anchor.closest('.div-block-160') : null;
    if (!row || !row.parentNode) return;

    var newRow = document.createElement('div');
    newRow.className = row.className || 'div-block-160';
    var label = document.createElement('div');
    var h = document.createElement('div');
    h.className = 'notifications-header';
    h.textContent = 'The Lokali Circle';
    var p = document.createElement('div');
    p.className = 'settings-lokali-text';
    p.textContent = 'A monthly note for vendors: storefront tips, what is new in your dashboard, and the occasional question from Francesca.';
    label.appendChild(h); label.appendChild(p);

    var embed = document.createElement('div');
    embed.id = 'toggle-notify-circle';
    embed.className = anchor.className || 'w-embed';
    embed.innerHTML =
      '<label class="lk-toggle">' +
        '<input type="checkbox" />' +
        '<span class="lk-toggle-track"><span class="lk-toggle-thumb"></span></span>' +
      '</label>';

    newRow.appendChild(label);
    newRow.appendChild(embed);
    row.parentNode.insertBefore(newRow, row.nextSibling);

    var input = inputOf(embed);
    if (!input) return;
    input.setAttribute('aria-label', 'The Lokali Circle vendor email');
    // Default ON: null/undefined = subscribed, same as admin_circle_recipients().
    input.checked = !(_user && _user.notif_circle === false);
    input.addEventListener('change', function () { saveCircle(input.checked, input); });
  }

  function saveCircle(value, inputEl) {
    if (!(window.LokaliAPI.account && window.LokaliAPI.account.update)) return;
    window.LokaliAPI.account.update({ notif_circle: !!value }).then(function (res) {
      if (res && res.error) {
        toast('error', 'Could not save preference.');
        if (inputEl) inputEl.checked = !value; // revert
        return;
      }
      if (_user) _user.notif_circle = !!value;
      try {
        var sc = window.LokaliSupabaseAPI && window.LokaliSupabaseAPI.account;
        if (sc && sc.syncCircle) sc.syncCircle();
      } catch (e) {}
      flashSaved(inputEl);
    }).catch(function () {
      toast('error', 'We couldn\u2019t reach Lokali, so nothing changed. Check your connection and try again.');
      if (inputEl) inputEl.checked = !value;
    });
  }

  function savePref(key, value, inputEl) {
    if (!window.LokaliAPI.vendors || !window.LokaliAPI.vendors.updatePreferences) return;
    var payload = {};
    payload[key] = !!value;
    window.LokaliAPI.vendors.updatePreferences(payload).then(function (res) {
      if (res.error) {
        toast('error', 'Could not save preference.');
        if (inputEl) inputEl.checked = !value; // revert
      } else {
        _prefs = (res.data && res.data.value) || res.data || _prefs;
        flashSaved(inputEl);
      }
    }).catch(function () {
      toast('error', 'We couldn\u2019t reach Lokali, so nothing changed. Check your connection and try again.');
      if (inputEl) inputEl.checked = !value;
    });
  }

  function bind() {
    var saveBtn = $('settings-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', function (e) { e.preventDefault(); saveProfile(); });

    // #230: the plan link opens the in-app plan picker when lokali-billing.js
    // has one (it intercepts /pricing clicks on dashboard pages in the capture
    // phase, so this handler never runs then); otherwise the pricing page.
    var viewPlans = $('settings-view-plans');
    if (viewPlans) {
      if (viewPlans.getAttribute('href') === '#' || !viewPlans.getAttribute('href')) viewPlans.setAttribute('href', '/pricing');
      viewPlans.addEventListener('click', function (e) {
        e.preventDefault();
        if (window.LokaliUpgrade && typeof window.LokaliUpgrade.open === 'function') { window.LokaliUpgrade.open({ source: 'settings' }); return; }
        window.location.href = (typeof window.LOKALI_PRICING_URL === 'string' && window.LOKALI_PRICING_URL) || '/pricing';
      });
    }

    // Email + password are both auth-managed (Supabase owns identity). Both the
    // "Change" email link and the "Update" password link open the LokaliAuth
    // account panel, where email and password changes are handled. No separate
    // app-side email/password is stored to write.
    var openAuthAccount = function (e) {
      if (e) e.preventDefault();
      if (window.LokaliAuth && typeof window.LokaliAuth.openAccountPanel === 'function') {
        window.LokaliAuth.openAccountPanel();
      } else {
        toast('info', 'Opening your account… one moment.');
        setTimeout(function () {
          if (window.LokaliAuth && typeof window.LokaliAuth.openAccountPanel === 'function') window.LokaliAuth.openAccountPanel();
          else toast('error', 'Account manager unavailable. Please refresh and try again.');
        }, 800);
      }
    };
    var pwBtn = $('settings-change-password');
    if (pwBtn) pwBtn.addEventListener('click', openAuthAccount);
    var emailBtn = $('settings-change-email');
    if (emailBtn) emailBtn.addEventListener('click', openAuthAccount);

    // Listing visibility toggle → reactivate (on) / deactivate (off)
    var vis = $('toggle-visibility-public');
    var visInput = vis ? (vis.tagName === 'INPUT' ? vis : inputOf(vis)) : null;
    if (visInput) visInput.addEventListener('change', function () { setListingVisible(visInput.checked, visInput); });

    var deact = $('settings-deactivate');
    if (deact) deact.addEventListener('click', function (e) {
      e.preventDefault();
      // Save-and-undo step 1 (F 2026-11-23): hiding happens at once with an Undo
      // message instead of a browser pop-up. Without the helper, the old ask.
      if (!window.LokaliUndo && !confirm('Hide your storefront for now? Neighbors won’t find it until you turn it back on. Everything you’ve added stays put.')) return;
      setListingVisible(false, visInput);
    });

    var react = $('settings-reactivate');
    if (react) react.addEventListener('click', function (e) { e.preventDefault(); setListingVisible(true, visInput); });

    // Real account deletion — the same 58a chain the /account page uses
    // (Vercel /account/delete: Stripe cancel → backend purge → auth-user
    // delete → sign-out). Replaces the old native confirm() pair + a
    // vendors.deleteMe call that never existed on any backend, which made
    // this button silently no-op behind a fake "request received" toast.
    var del = $('settings-delete');
    if (del) {
      var delCard = document.createElement('div');
      delCard.id = 'settings-delete-confirm';
      // Redraw 2026-12-07: the delete steps open in place in a white box with a soft rose
      // edge; words, order and checks unchanged.
      delCard.style.cssText = 'display:none;width:100%;box-sizing:border-box;margin-top:12px;padding:18px;' +
        "border:1px solid #F2B8D6;border-radius:14px;background:#fff;color:#45415A;font-family:'Plus Jakarta Sans',sans-serif;";
      var delHelp = document.createElement('div');
      delHelp.style.cssText = 'font-size:14px;line-height:1.5;color:#45415A;margin-bottom:10px;';
      delHelp.appendChild(document.createTextNode('Type '));
      var bTag = document.createElement('b'); bTag.textContent = 'DELETE';
      delHelp.appendChild(bTag);
      delHelp.appendChild(document.createTextNode(' to confirm. Your sign-in, listing and all account data are permanently removed.'));
      // 58k-D3 — founders only: deleting permanently forfeits the founding spot
      // (increment-only counter; a forfeited slot never reopens or comes back).
      if (_vendor && _vendor.is_founding_member) {
        var foundWarn = document.createElement('div');
        foundWarn.style.cssText = 'margin:0 0 14px;padding:14px 16px;border-radius:12px;' +
          "background:#FDE6F2;color:#B0006A;font-size:14px;line-height:1.5;font-weight:700;font-family:'Plus Jakarta Sans',sans-serif;";
        foundWarn.textContent = 'Heads up: you’re a founding vendor. Deleting permanently retires your founding spot and today’s rate, which you keep for as long as you stay. It can’t be undone or reclaimed.';
        delCard.appendChild(foundWarn);
      }
      // #100 exit survey — vendor list (this page is vendor-only). One optional,
      // fully skippable question before the point of no return; slugs must match
      // patch_exit_survey.sql (unknowns coerce to 'other'). Same UI as the
      // /account (customer) delete confirm in lokali-account.js.
      var EXIT_REASONS = [
        ['not_enough_customers',   'Not enough customers or leads'],
        ['too_expensive',          'Too expensive'],
        ['closing_business',       'Closing or pausing my business'],
        ['not_right_fit',          'Not the right fit for my business'],
        ['too_hard_to_use',        'Too hard to use'],
        ['found_another_platform', 'Found another platform'],
        ['other',                  'Something else']
      ];
      var exitReason = '';
      var surveyWrap = document.createElement('div');
      surveyWrap.style.cssText = 'margin-bottom:14px;padding-bottom:14px;border-bottom:1px solid #E7E1F3;';
      var sTitle = document.createElement('div');
      sTitle.style.cssText = 'font-size:16px;line-height:1.45;font-weight:700;color:#45415A;margin-bottom:10px;';
      sTitle.textContent = 'Before you go: why are you leaving? (optional)';
      surveyWrap.appendChild(sTitle);
      var pillRow = document.createElement('div');
      pillRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;';
      var exitComment = document.createElement('textarea');
      exitComment.rows = 2;
      exitComment.placeholder = 'Anything we could have done better? (optional)';
      exitComment.style.cssText = 'width:100%;max-width:100%;box-sizing:border-box;display:none;' +
        'margin-bottom:2px;padding:12px 14px;border:1px solid #9478DC;border-radius:12px;font:inherit;font-size:16px;color:#45415A;resize:vertical;';
      var pillOff = 'font-family:inherit;font-size:14px;font-weight:600;line-height:1.3;text-align:left;min-height:44px;padding:0 14px;' +
        'border-radius:22px;cursor:pointer;background:#fff;border:1px solid #E7E1F3;color:#45415A;';
      var pillOn = 'font-family:inherit;font-size:14px;font-weight:700;line-height:1.3;text-align:left;min-height:44px;padding:0 14px;' +
        'border-radius:22px;cursor:pointer;background:#F6F4FA;border:1px solid #45415A;color:#45415A;';
      EXIT_REASONS.forEach(function (r) {
        var b = document.createElement('button');
        b.type = 'button'; b.textContent = r[1]; b.style.cssText = pillOff;
        b.setAttribute('aria-pressed', 'false');
        b.addEventListener('click', function () {
          var already = exitReason === r[0];
          exitReason = already ? '' : r[0];
          Array.prototype.forEach.call(pillRow.children, function (c) { c.style.cssText = pillOff; c.setAttribute('aria-pressed', 'false'); });
          if (!already) { b.style.cssText = pillOn; b.setAttribute('aria-pressed', 'true'); }
          exitComment.style.display = exitReason ? 'block' : 'none';
        });
        pillRow.appendChild(b);
      });
      surveyWrap.appendChild(pillRow); surveyWrap.appendChild(exitComment);

      var delIn = document.createElement('input');
      delIn.type = 'text'; delIn.placeholder = 'Type DELETE';
      delIn.style.cssText = 'width:200px;max-width:100%;box-sizing:border-box;height:48px;margin:0 8px 8px 0;padding:0 14px;border:1px solid #9478DC;border-radius:12px;font:inherit;font-size:16px;color:#45415A;vertical-align:middle;';
      var delGo = document.createElement('button');
      delGo.type = 'button'; delGo.textContent = 'Permanently delete';
      delGo.style.cssText = 'min-height:48px;padding:0 22px;border:0;border-radius:12px;background:#B0006A;color:#fff;font:inherit;font-size:16px;font-weight:700;cursor:pointer;margin:0 8px 8px 0;vertical-align:middle;';
      var delNo = document.createElement('button');
      delNo.type = 'button'; delNo.textContent = 'Cancel';
      delNo.style.cssText = 'min-height:48px;padding:0 16px;border:1px solid #45415A;border-radius:12px;background:#fff;color:#45415A;font:inherit;font-size:16px;font-weight:600;cursor:pointer;margin:0 0 8px;vertical-align:middle;';
      delCard.appendChild(surveyWrap); delCard.appendChild(delHelp); delCard.appendChild(delIn); delCard.appendChild(delGo); delCard.appendChild(delNo);
      // Drop the card BELOW the whole [description | button] flex row (as a sibling
      // of that row) so it spans full width, instead of being trapped in the
      // button's narrow right column. Fall back to the old spot if the row is flat.
      var delRow = del.parentNode;
      if (delRow && delRow.parentNode) delRow.parentNode.insertBefore(delCard, delRow.nextSibling);
      else if (del.parentNode) del.parentNode.insertBefore(delCard, del.nextSibling);

      del.addEventListener('click', function (e) {
        e.preventDefault();
        delCard.style.display = delCard.style.display === 'none' ? 'block' : 'none';
        if (delCard.style.display === 'block') delIn.focus();
      });
      delNo.addEventListener('click', function () { delCard.style.display = 'none'; delIn.value = ''; });
      delGo.addEventListener('click', function () {
        if (delIn.value.trim() !== 'DELETE') { toast('error', 'Type DELETE to confirm'); delIn.focus(); return; }
        var auth = window.LokaliAuth;
        if (!auth || typeof auth.token !== 'function' || !auth.isSignedIn()) {
          toast('error', 'Please reload and sign in again'); return;
        }
        delGo.disabled = true; delGo.textContent = 'Deleting…';
        var base = (window.LOKALI_BILLING_BASE || 'https://lokali-api.vercel.app/api/lokali').replace(/\/$/, '');
        auth.token().then(function (jwt) {
          if (!jwt) throw new Error('not_signed_in');
          return fetch(base + '/account/delete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + jwt },
            body: JSON.stringify({
              confirm: 'DELETE',
              // #100 — omitted when skipped; the route ignores a missing reason.
              reason: exitReason || undefined,
              comment: exitReason ? (exitComment.value || '').trim().slice(0, 1000) : undefined
            })
          });
        }).then(function (res) {
          if (!res.ok) return res.json().catch(function () { return {}; }).then(function (b) { throw new Error(b && b.error ? b.error : 'delete_failed'); });
          try { if (window.LokaliAPI.clearToken) window.LokaliAPI.clearToken(); } catch (e2) {}
          var bye = function () { window.location.href = '/'; };
          try { auth.signOut().then(bye, bye); } catch (e3) { bye(); }
        }).catch(function (err) {
          delGo.disabled = false; delGo.textContent = 'Permanently delete';
          toast('error', (err && err.message) === 'billing_cleanup_failed'
            ? "We couldn't close your subscription. Try again in a minute or contact us."
            : "Couldn't delete your account. Please try again or contact us.");
        });
      });
    }

    // Preference toggles → persisted via vendor/me/preferences
    var prefMap = {
      'toggle-notify-inquiry'      : 'notify_inquiry',
      'toggle-notify-announcements': 'notify_announcements',
      'toggle-notify-promotional'  : 'notify_promotional',
      'toggle-notify-review'       : 'notify_review',
      'toggle-visibility-reviews'  : 'show_public_reviews'
    };
    Object.keys(prefMap).forEach(function (id) {
      var t = $(id); if (!t) return;
      var input = t.tagName === 'INPUT' ? t : inputOf(t);
      if (!input) return;
      input.addEventListener('change', function () {
        savePref(prefMap[id], input.checked, input);
      });
    });
  }

  // ---------------------------------------------------------------------------
  // 2026-09-20 (F approved all five suggestions, settings analysis; mockup
  // docs/mockups/vendor-settings-menu-2026-09-20.html) — PAGE REGROUP.
  //   You · Your storefront · Emails · Plan and billing · Close your account
  // Every native node is MOVED or relabelled, never rebuilt, so each id the rest
  // of this file, lokali-billing.js (.div-block-158.stripe a) and the page's
  // Get Verified embed (#settings-current-plan) bind to keeps working. If any
  // anchor is missing the page is left exactly as authored in Webflow.
  // One save model: switches save at once and say "Saved" beside themselves;
  // the two name fields get a bar that appears only when they changed (the
  // Profile page's pattern). The header Save button, which only ever saved the
  // name, is hidden.
  // ---------------------------------------------------------------------------
  var FONT = "'Plus Jakarta Sans',sans-serif";
  // Redraw 2026-12-07 (docs/design/dashboard-rest-2026-12/settings, built from the approved
  // home v6): one quiet page of rows with thin lines, no boxed cards, no capitals, sizes
  // 32/19/16/14/12, ink #45415A, violet #6002EE only for the screen's one main button,
  // lavender #9478DC switches, rose #B0006A on #FDE6F2 for attention. Look only: every id,
  // save path and confirmation is unchanged. Webflow's own blocks are restyled under
  // body.lok-set-page (set by regroup()).
  var INK = '#45415A', SOFT = '#6E6A85', LINE = '#E7E1F3';
  var PG = 'body.lok-set-page ';
  var RG_CSS =
    // Page title and the line under it
    PG + '.div-block-45{margin-bottom:0 !important;}' +
    PG + '.div-block-45 .heading-20{font-family:' + FONT + ';font-size:28px;line-height:1.1;font-weight:800;letter-spacing:-.9px;color:' + INK + ';align-self:flex-start;}' +
    PG + '.div-block-45 .subheader{font-family:' + FONT + ';font-size:16px;line-height:1.5;color:' + SOFT + ';margin-top:8px;max-width:620px;}' +
    '@media (min-width:992px){' + PG + '.div-block-45 .heading-20{font-size:32px;}}' +
    // Section list: a sliding row of buttons; on a wide laptop a sticky list on the left
    '.lok-set-grid{margin-top:20px;font-family:' + FONT + ';}' +
    '.lok-set-jump{display:flex;gap:8px;overflow-x:auto;margin:0 0 4px;padding:0 0 4px;-webkit-overflow-scrolling:touch;scrollbar-width:none;}' +
    '.lok-set-jump::-webkit-scrollbar{display:none;}' +
    // The button row scrolls sideways inside the page; without this its full width
    // pushed the whole page wider than a phone.
    '@media (max-width:1179px){.lok-set-jump{contain:inline-size;}}' +
    'html ' + PG + '.div-block-39{min-width:0;}' +
    '.lok-set-jump a{flex:0 0 auto;display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border:1px solid ' + LINE + ';border-radius:22px;background:#fff;' +
      'font-family:' + FONT + ';font-size:14px;font-weight:600;color:' + INK + ';text-decoration:none;}' +
    '.lok-set-jump a.on{border-color:' + INK + ';}' +
    '.lok-set-jump a:hover{background:#F6F4FA;}' +
    '.lok-set-jump a:focus-visible,.lok-set-grid a:focus-visible,.lok-set-grid button:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}' +
    '@media (min-width:1180px){' +
      'html ' + PG + '.div-block-39{max-width:1060px !important;}' +
      '.lok-set-grid{display:grid;grid-template-columns:200px minmax(0,720px);column-gap:64px;margin-top:8px;align-items:start;}' +
      '.lok-set-jump{flex-direction:column;gap:2px;overflow:visible;position:sticky;top:24px;align-self:start;margin:32px 0 0;padding:0;}' +
      '.lok-set-jump a{border:0;border-radius:10px;padding:0 12px;background:none;}' +
      '.lok-set-jump a.on{background:#F6F4FA;font-weight:700;}' +
    '}' +
    '@media (min-width:992px) and (max-width:1179px){.lok-set-grid>.w-form{max-width:720px;}}' +
    // Sections: no cards, just a head and rows
    '.lok-set-grid .w-form form>section,.lok-set-grid #lok-verify-section,.lok-set-grid #lokali-pay-moved{background:transparent !important;box-shadow:none !important;border:0 !important;border-radius:0 !important;padding:0 !important;margin:0 !important;}' +
    '.lok-set-sec{scroll-margin-top:84px;color:' + INK + ';font-family:' + FONT + ';}' +
    '.lok-set-sec .form-heading-div{margin:44px 0 4px !important;gap:0 !important;}' +
    '.lok-set-grid .w-form form>section.lok-set-sec:first-child .form-heading-div{margin-top:28px !important;}' +
    '.lok-set-sec .form-heading-div .heading-icon,.lok-set-sec .form-heading-div img,.lok-set-sec .form-heading-div svg{display:none !important;}' +
    '.lok-set-sec .section-heading{font-family:' + FONT + ' !important;font-size:19px !important;line-height:1.3;font-weight:800 !important;letter-spacing:-.3px;color:' + INK + ' !important;}' +
    '.lok-set-sub{font-family:' + FONT + ';font-size:14px;line-height:1.5;color:' + SOFT + ';margin:0 0 12px;}' +
    '.lok-set-grp{font-family:' + FONT + ';font-size:14px;line-height:1.45;font-weight:700;color:' + SOFT + ';margin:24px 0 0;padding:0 0 8px;border-bottom:1px solid ' + LINE + ';}' +
    '.lok-set-sec .settings-lokali-text,.lok-set-sec .settings-lokali-text a{color:' + SOFT + ' !important;font-size:14px;line-height:1.45;margin-right:0;}' +
    // You: names, then Email / How you sign in as lined rows
    '.lok-set-sec .div-block-154{display:grid;grid-template-columns:1fr;gap:16px;margin-top:16px;}' +
    '@media (min-width:600px){.lok-set-sec .div-block-154{grid-template-columns:1fr 1fr;}}' +
    '.lok-set-sec .settings-header{font-family:' + FONT + ';font-size:14px !important;line-height:1.4;font-weight:600;color:' + INK + ' !important;margin:0 0 6px;}' +
    '.lok-set-sec input.input,.lok-set-sec input[type="text"]:not(#lok-slug-input),.lok-set-sec input[type="email"],.lok-sf input{box-sizing:border-box;height:48px;min-height:48px !important;padding:0 14px !important;border:1px solid #9478DC !important;border-radius:12px !important;' +
      'background:#fff;font-family:' + FONT + ';font-size:16px !important;color:' + INK + ' !important;outline:none;box-shadow:none;}' +
    '.lok-set-sec input.input:focus,.lok-set-sec input[type="text"]:focus,.lok-set-sec input[type="email"]:focus,.lok-sf input:focus{box-shadow:0 0 0 3px #E3D6FB !important;border-color:#9478DC !important;}' +
    '.lok-set-sec .div-block-156,.lok-set-sec .div-block-157{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:16px;align-items:center;min-height:72px;box-sizing:border-box;padding:12px 0;margin:0 !important;border-bottom:1px solid ' + LINE + ';}' +
    '.lok-set-sec .div-block-156{margin-top:20px !important;border-top:1px solid ' + LINE + ';}' +
    '.lok-set-sec .div-block-156>.settings-header,.lok-set-sec .div-block-157>.settings-header{grid-column:1;font-size:16px !important;margin:0;line-height:1.35;}' +
    '.lok-set-sec .div-block-155{display:contents;}' +
    '.lok-set-sec .div-block-155>.settings-lokali-text{grid-column:1;margin-top:2px;overflow-wrap:anywhere;}' +
    '.lok-set-sec .div-block-155>a{grid-column:2;grid-row:1 / span 2;}' +
    // Text links (Change email, Manage sign-in): 44px tall, ink, underlined
    '.lok-set-sec .link-block-6{display:inline-flex;align-items:center;min-height:44px;padding:0 2px !important;margin:0 !important;text-decoration:none;}' +
    '.lok-set-sec .div-block-155 .text-link{font-family:' + FONT + ';font-size:14px;font-weight:600;color:' + INK + ' !important;text-decoration:underline;text-underline-offset:3px;text-decoration-color:#C9C2DA;}' +
    // Rows with a switch
    '.lok-set-sec .div-block-160,.lok-set-sec .div-block-162,.lok-set-sec .div-block-163{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:52px;box-sizing:border-box;padding:12px 0;margin:0 !important;border-bottom:1px solid ' + LINE + ';}' +
    '.lok-set-sec .div-block-160>div:first-child,.lok-set-sec .div-block-162>div:first-child,.lok-set-sec .div-block-163>div:first-child{flex:1 1 auto;min-width:0;}' +
    '.lok-set-sec .notifications-header,.lok-set-sec .visibility-header{font-family:' + FONT + ';font-size:16px;line-height:1.35;font-weight:600;color:' + INK + ';white-space:normal;margin:0;}' +
    '.lok-set-sec .div-block-160 .settings-lokali-text,.lok-set-sec .div-block-162 .settings-lokali-text{margin-top:2px;}' +
    '.lok-set-sec .div-block-161,.lok-set-sec .div-block-164{display:flex;align-items:center;flex-wrap:wrap;gap:4px 0;}' +
    '.lok-set-sec .plan-badge{display:inline-flex;align-items:center;height:24px;padding:0 10px;margin-left:8px;border:0;border-radius:12px;background:#EEE6FD;color:#5F5B78;text-transform:none;}' +
    '.lok-set-sec .plan-badge .text-block-93{font-family:' + FONT + ';font-size:12px;font-weight:700;color:#5F5B78;text-transform:none;letter-spacing:0;}' +
    '.lok-set-sec .lok-set-pauserow{margin-top:20px !important;border-top:1px solid ' + LINE + ';}' +
    '.lok-set-sec .lk-toggle{opacity:1 !important;}' +
    '.lok-set-tog{display:flex !important;align-items:center;justify-content:flex-end;gap:8px;flex:0 0 auto;margin:0 !important;padding:0 !important;}' +
    // .w-embed carries clearfix ::before/::after; as flex items they put a gap to the
    // RIGHT of the switch, so a tapped switch sat 8px left of its neighbours.
    '.lok-set-tog::before,.lok-set-tog::after{display:none !important;content:none !important;}' +
    '.lok-set-tog label.lk-toggle{margin:0 !important;flex:0 0 auto;}' +
    '.lok-set-saved{font-family:' + FONT + ';font-size:12px;line-height:1.45;font-weight:700;color:' + SOFT + ';opacity:0;transition:opacity .2s;min-width:40px;text-align:right;margin-right:4px;}' +
    '.lok-set-saved.on{opacity:1;}' +
    // Rows that go somewhere (Not taking new clients, Away): whole row taps, arrow on the right
    '.lok-set-link{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:72px;box-sizing:border-box;padding:12px 0;margin:0;border-bottom:1px solid ' + LINE + ';' +
      'background:none;text-decoration:none;font-family:' + FONT + ';color:' + INK + ';}' +
    '.lok-set-sub+.lok-set-link{border-top:1px solid ' + LINE + ';}' +
    '.lok-set-link>div{flex:1 1 auto;min-width:0;}' +
    '.lok-set-link b{display:block;font-size:16px;line-height:1.35;font-weight:600;color:' + INK + ';}' +
    '.lok-set-link span{display:block;font-size:14px;line-height:1.45;color:' + SOFT + ';margin-top:2px;}' +
    '.lok-set-link i{display:inline-flex;align-items:center;gap:12px;font-style:normal;font-size:14px;font-weight:400;color:' + SOFT + ';flex:0 0 auto;}' +
    '.lok-set-link i::after{content:"›";font-size:20px;line-height:1;color:#8A84A3;}' +
    '.lok-set-link:hover b{text-decoration:underline;text-underline-offset:3px;text-decoration-color:#C9C2DA;}' +
    '@media (max-width:599px){.lok-set-link i{font-size:0;gap:0;}.lok-set-link i::after{font-size:20px;}}' +
    // Plan and billing: the plan row (filled by lokali-billing.js) and the card row
    '.lok-set-sec .div-block-159{margin:0 !important;padding:12px 0;border-top:1px solid ' + LINE + ';border-bottom:1px solid ' + LINE + ';}' +
    '.lok-set-sec .div-block-159>.settings-header{position:absolute !important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;}' +
    '.lok-set-sec #settings-current-plan{display:grid !important;grid-template-columns:minmax(0,1fr) auto;column-gap:16px;row-gap:2px;align-items:center;padding:0 !important;background:transparent !important;border-radius:0;}' +
    '.lok-set-sec #settings-current-plan>.settings-lokali-text{grid-column:1;font-size:16px !important;font-weight:600;color:' + INK + ' !important;line-height:1.35;}' +
    '.lok-set-sec #settings-current-plan>.lok-set-plannote{grid-column:1;font-family:' + FONT + ';font-size:14px;line-height:1.45;color:' + SOFT + ';margin:0;}' +
    '.lok-set-sec #settings-current-plan>.lok-set-planacts,.lok-set-sec #settings-current-plan>a{grid-column:2;grid-row:1 / span 2;margin:0;}' +
    PG + '#settings-current-plan .lok-set-planacts{gap:12px;flex-wrap:wrap;justify-content:flex-end;}' +
    PG + '#settings-current-plan .lok-set-planacts a.link-block-6,' + PG + '#settings-current-plan>a.link-block-6{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px !important;border:1px solid ' + INK + ';border-radius:12px;background:#fff !important;text-decoration:none;}' +
    PG + '#settings-current-plan .lok-set-planacts a.link-block-6 .text-link,' + PG + '#settings-current-plan>a.link-block-6 .text-link{color:' + INK + ' !important;font-size:16px;font-weight:600;}' +
    PG + '#settings-current-plan .lok-set-plandown{display:inline-flex;align-items:center;min-height:44px;font-family:' + FONT + ';font-size:14px;font-weight:600;color:' + INK + ';text-decoration-color:#C9C2DA;text-underline-offset:3px;}' +
    // Free: the plan row is the page's one lavender block, Upgrade its one violet button
    '.lok-set-free .div-block-159{border:0 !important;padding:0 !important;}' +
    PG + '.lok-set-free #settings-current-plan{display:block !important;background:#EEE6FD !important;border-radius:16px !important;padding:24px 22px !important;}' +
    '.lok-set-free #settings-current-plan>.settings-lokali-text{font-size:14px !important;font-weight:600;color:#5F5B78 !important;}' +
    '.lok-set-free #settings-current-plan>.lok-set-plannote{font-size:19px;line-height:1.3;font-weight:800;color:' + INK + ';margin:6px 0 0;}' +
    '.lok-set-free #settings-current-plan>.lok-set-planacts{display:flex;justify-content:flex-start;margin-top:16px;}' +
    PG + '.lok-set-free #settings-current-plan .lok-set-planacts a.link-block-6,' + PG + '.lok-set-free #settings-current-plan>a.link-block-6{min-height:48px;padding:0 22px !important;border-color:#6002EE;background:#6002EE !important;}' +
    PG + '.lok-set-free #settings-current-plan .lok-set-planacts a.link-block-6 .text-link,' + PG + '.lok-set-free #settings-current-plan>a.link-block-6 .text-link{color:#fff !important;font-weight:700;}' +
    '.lok-set-billrow{display:grid;grid-template-columns:minmax(0,1fr);padding:12px 0;min-height:72px;box-sizing:border-box;border-bottom:1px solid ' + LINE + ';}' +
    '.lok-set-billrow>.settings-header{font-size:16px !important;line-height:1.35;margin:0 0 2px;}' +
    '.lok-set-sec .div-block-158.stripe{background:transparent !important;padding:0 !important;margin:0 !important;border-radius:0 !important;display:flex;align-items:center;justify-content:space-between;gap:8px 16px;flex-wrap:wrap;}' +
    '.lok-set-sec .div-block-158.stripe .lok-set-billnote{flex:1 1 240px;min-width:0;}' +
    '.lok-set-sec .div-block-158.stripe a{display:inline-flex;align-items:center;min-height:44px;padding:0 2px !important;border:0;background:none !important;text-decoration:none;flex:0 0 auto;}' +
    '.lok-set-sec .div-block-158.stripe a img{display:none;}' +
    '.lok-set-sec .div-block-158.stripe a .text-link{font-family:' + FONT + ';font-size:14px;font-weight:600;color:' + INK + ' !important;margin:0;text-decoration:underline;text-underline-offset:3px;text-decoration-color:#C9C2DA;}' +
    // 'Card payments moved' (drawn by lokali-get-paid.js) sits here as one more row
    '.lok-set-grid #lokali-pay-moved{display:flex !important;align-items:center;justify-content:space-between;gap:16px;min-height:72px;padding:12px 0 !important;border-bottom:1px solid ' + LINE + ' !important;font-family:' + FONT + ';}' +
    '.lok-set-grid #lokali-pay-moved p{margin:0;font-size:14px;line-height:1.45;color:' + SOFT + ';}' +
    '.lok-set-grid #lokali-pay-moved p strong{display:block;font-size:16px;font-weight:600;color:' + INK + ';margin-bottom:2px;}' +
    '.lok-set-grid #lokali-pay-moved a{display:inline-flex;align-items:center;gap:12px;min-height:44px;font-size:14px;font-weight:400;color:' + SOFT + ' !important;text-decoration:none;white-space:nowrap;background:none !important;border:0 !important;padding:0 !important;}' +
    '.lok-set-grid #lokali-pay-moved a::after{content:"›";font-size:20px;line-height:1;color:#8A84A3;}' +
    // Buttons: quiet outline by default, one violet main button, text buttons, rose for remove
    '.lok-set-btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;border-radius:12px;border:1px solid ' + INK + ';background:#fff;' +
      'font-family:' + FONT + ';font-size:16px;font-weight:600;color:' + INK + ';cursor:pointer;flex:0 0 auto;white-space:nowrap;text-decoration:none;}' +
    '.lok-set-btn:hover{background:#F6F4FA;}' +
    '.lok-set-btn.pri{min-height:48px;padding:0 22px;background:#6002EE;border-color:#6002EE;color:#fff;font-weight:700;}.lok-set-btn.pri:hover{background:#5200CC;}' +
    '.lok-set-btn.quiet{border-color:transparent;background:none;padding:0 2px;font-size:14px;text-decoration:underline;text-underline-offset:3px;text-decoration-color:#C9C2DA;}' +
    '.lok-set-btn.quiet:hover{background:none;text-decoration-color:' + INK + ';}' +
    // #215 Your storefronts (link / switch / disconnect)
    '.lok-set-btn.danger{min-height:44px;padding:0 22px;background:#B0006A;border-color:#B0006A;color:#fff;font-weight:700;}.lok-set-btn.danger:hover{background:#94005A;}' +
    '.lok-set-btn[disabled]{opacity:.55;cursor:default;}' +
    '.lok-sf{font-family:' + FONT + ';margin:0;scroll-margin-top:84px;color:' + INK + ';}' +
    '.lok-sf-head{font-size:16px;line-height:1.4;font-weight:700;color:' + INK + ';margin:28px 0 2px;}' +
    '.lok-set-other .lok-set-sub + .lok-sf .lok-sf-head{margin-top:8px;}' +
    '.lok-sf-sub{font-size:14px;line-height:1.5;color:' + SOFT + ';margin:0 0 12px;}' +
    '.lok-sf-list{display:flex;flex-direction:column;gap:0;margin:0;border-top:1px solid ' + LINE + ';}' +
    '.lok-sf-list:empty{display:none;}' +
    '.lok-sf-row{display:flex;align-items:center;flex-wrap:wrap;gap:8px 16px;min-height:72px;box-sizing:border-box;padding:12px 0;border:0;border-bottom:1px solid ' + LINE + ';border-radius:0;background:transparent;}' +
    '.lok-sf-row.is-current{background:transparent;}' +
    '.lok-sf-av{position:relative;width:40px;height:40px;border-radius:12px;background:#EEE6FD;color:' + INK + ';font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;flex:0 0 auto;text-transform:uppercase;}' +
    '#lok-pl .lok-sf-av{border-radius:50%;}' +
    '.lok-sf-av img{width:100%;height:100%;object-fit:cover;display:block;border-radius:inherit;box-shadow:inset 0 0 0 1px ' + LINE + ';}' +
    '.lok-sf-pdot{position:absolute;top:-3px;right:-3px;width:10px;height:10px;border-radius:50%;background:#B0006A;box-shadow:0 0 0 2px #fff;}' +
    '.lok-sf-txt{flex:1 1 160px;min-width:0;}' +
    '.lok-sf-txt b{display:block;font-size:16px;line-height:1.35;font-weight:600;color:' + INK + ';white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
    '.lok-sf-txt span{display:block;font-size:14px;line-height:1.45;color:' + SOFT + ';margin-top:2px;}' +
    '.lok-sf-txt span.on{color:' + SOFT + ';font-weight:500;}' +
    '.lok-sf-txt span.new{color:#B0006A;font-weight:700;}' +
    '.lok-sf-acts{display:flex;align-items:center;gap:8px 12px;flex:0 0 auto;flex-wrap:wrap;justify-content:flex-end;margin-left:auto;}' +
    '.lok-sf-row>.lok-sf-acts:not(.lok-sf-confirm) .lok-set-btn.quiet{order:-1;}' +
    '.lok-sf-confirm{flex:1 1 100%;justify-content:flex-start;padding-left:56px;}' +
    '.lok-sf-form{display:flex;gap:10px;flex-wrap:wrap;align-items:stretch;}' +
    '.lok-sf-form input{flex:1 1 240px;min-width:0;}' +
    '.lok-sf-msg{font-size:14px;line-height:1.5;margin:10px 0 0;color:' + SOFT + ';}' +
    '.lok-sf-msg.err{color:#B0006A;font-weight:600;}.lok-sf-msg.ok{color:' + INK + ';font-weight:600;}' +
    '.lok-sf-ask{border:1px solid ' + LINE + ';background:#fff;border-radius:14px;padding:18px;margin:0 0 14px;}' +
    '.lok-sf-ask b{display:block;font-size:16px;line-height:1.4;font-weight:700;color:' + INK + ';margin:0 0 4px;}' +
    '.lok-sf-ask p{font-size:14px;line-height:1.5;color:' + INK + ';margin:0 0 12px;}' +
    '.lok-sf-ask .lok-sf-acts{justify-content:flex-start;margin-left:0;}' +
    // #217 Add another business / Link your storefronts panels
    '.lok-sf-btns{display:flex;align-items:center;gap:8px 16px;flex-wrap:wrap;margin-top:16px;}' +
    '.lok-sf-panel{border:1px solid ' + LINE + ';background:#fff;border-radius:14px;padding:18px;margin:12px 0 0;}' +
    '.lok-sf-panel>b{display:block;font-size:16px;font-weight:700;color:' + INK + ';margin:0 0 12px;}' +
    '.lok-sf-field{display:block;margin:0 0 14px;}' +
    '.lok-sf-field>span{display:block;font-size:14px;line-height:1.4;font-weight:600;color:' + INK + ';margin:0 0 6px;}' +
    '.lok-sf-field input{display:block;width:100%;}' +
    '.lok-sf-hint{font-size:14px;line-height:1.5;color:' + SOFT + ';margin:6px 0 12px;overflow-wrap:anywhere;}' +
    '.lok-sf-field .lok-sf-hint{margin-bottom:0;font-size:12px;}' +
    '.lok-sf-panel .lok-sf-acts{justify-content:flex-start;margin-left:0;}' +
    '@media (max-width:560px){.lok-sf-acts{flex-basis:100%;justify-content:flex-start;padding-left:56px;}.lok-sf-ask .lok-sf-acts,.lok-sf-panel .lok-sf-acts{padding-left:0;}.lok-sf-confirm{padding-left:56px;}}' +
    // Close your account
    '.lok-set-break{display:flex;align-items:center;justify-content:space-between;gap:12px 16px;flex-wrap:wrap;min-height:72px;box-sizing:border-box;padding:12px 0;margin:0;border-top:1px solid ' + LINE + ';border-bottom:1px solid ' + LINE + ';}' +
    '.lok-set-break>div{flex:1 1 240px;min-width:0;}' +
    '.lok-set-break b{display:block;font-family:' + FONT + ';font-size:16px;line-height:1.35;font-weight:600;color:' + INK + ';}' +
    '.lok-set-break span{display:block;font-family:' + FONT + ';font-size:14px;line-height:1.45;color:' + SOFT + ';margin-top:2px;}' +
    '.lok-set-break.off{background:#FDE6F2;border:0;border-radius:16px;padding:20px;margin:0 0 4px;}' +
    '.lok-set-break.off b{font-size:14px;font-weight:700;color:#B0006A;}' +
    '.lok-set-break.off span{font-size:16px;color:' + INK + ';}' +
    '.lok-set-sec .div-block-165{display:flex !important;flex-flow:row wrap !important;align-items:center;justify-content:space-between;gap:8px 16px;min-height:72px;box-sizing:border-box;padding:12px 0;margin:0 !important;border-bottom:1px solid ' + LINE + ';}' +
    '.lok-set-sec .div-block-167{flex:1 1 240px;min-width:0;margin:0;}' +
    '.lok-set-sec .danger-heading{font-family:' + FONT + ';font-size:16px;line-height:1.35;font-weight:600;color:' + INK + ';}' +
    '.lok-set-sec .div-block-167 .settings-lokali-text{margin-top:2px;}' +
    '.lok-set-sec .link-block-7{display:inline-flex;align-items:center;min-height:44px;text-decoration:none;}' +
    '.lok-set-sec #settings-delete .text-block-94{border:0 !important;padding:0 2px !important;max-width:none;background:none !important;font-family:' + FONT + ';font-size:14px;font-weight:600;color:#B0006A !important;' +
      'text-decoration:underline;text-underline-offset:3px;text-decoration-color:#F2B8D6;}' +
    '#lok-set-namebar{display:none;position:sticky;bottom:12px;z-index:50;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:16px;padding:10px 12px 10px 16px;' +
      'background:#fff;border:1px solid ' + LINE + ';border-radius:14px;box-shadow:0 6px 24px rgba(69,65,90,.18);font-family:' + FONT + ';font-size:14px;font-weight:600;color:' + INK + ';}' +
    '#lok-set-namebar.on{display:flex;}' +
    '#lok-set-namebar>span:last-child{display:flex;gap:8px;}' +
    // This phone (ships with the Lokali Pay icon work; see LOK_SET_THIS_PHONE)
    '.lok-set-phone fieldset{border:0;margin:0;padding:0;min-width:0;}' +
    '.lok-set-phone legend{font-family:' + FONT + ';font-size:16px;font-weight:700;color:' + INK + ';padding:0;margin:0 0 6px;}' +
    '.lok-set-rad{display:flex;align-items:center;gap:12px;min-height:52px;border-bottom:1px solid ' + LINE + ';font-family:' + FONT + ';font-size:16px;font-weight:500;color:' + INK + ';cursor:pointer;margin:0;}' +
    '.lok-set-rad:first-of-type{border-top:1px solid ' + LINE + ';}' +
    '.lok-set-rad input{width:22px;height:22px;margin:0;accent-color:' + INK + ';flex:none;}' +
    '.lok-set-rad input:focus-visible{outline:2px solid #6002EE;outline-offset:2px;}' +
    '.lok-set-phone .lok-set-phmsg{font-family:' + FONT + ';font-size:14px;color:' + INK + ';margin:8px 0 0;}' +
    '.lok-set-phone .lok-set-phmsg:empty{display:none;}' +
    '.lok-set-pinkrow{display:flex;align-items:center;gap:16px;width:100%;min-height:72px;margin-top:16px;padding:12px 0;border:0;border-top:1px solid ' + LINE + ';border-bottom:1px solid ' + LINE + ';background:none;text-align:left;cursor:pointer;font-family:' + FONT + ';}' +
    '.lok-set-pinkl{flex:none;width:40px;height:40px;border-radius:10px;background:#fff;border:1px solid ' + LINE + ';color:#EE0290;font-weight:800;font-size:22px;display:flex;align-items:center;justify-content:center;}' +
    '.lok-set-pinkrow b{flex:1;font-size:16px;font-weight:600;color:' + INK + ';}' +
    '.lok-set-pinkrow::after{content:"›";font-size:20px;color:#8A84A3;transition:transform .15s;}' +
    '.lok-set-pinkrow[aria-expanded="true"]::after{transform:rotate(90deg);}' +
    '.lok-set-phone .lok-set-pinkbox p{font-family:' + FONT + ';font-size:16px;line-height:1.5;color:' + INK + ';margin:12px 0;}' +
    '@media (prefers-reduced-motion:reduce){.lok-set-saved,.lok-set-pinkrow::after{transition:none;}}';

  function sectionOf(id) { var e = $(id); return e && e.closest ? e.closest('section') : null; }
  function toggleInput(id) { var t = $(id); return t ? (t.tagName === 'INPUT' ? t : inputOf(t)) : null; }
  function mk(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function setHeading(sec, text) {
    var h = sec.querySelector('.section-heading');
    if (h && !h.children.length) h.textContent = text;
  }
  // Retitle a switch row. Only text nodes change; the plan badge and the
  // Pro pill that sit beside some headers are left alone.
  function retitle(toggleId, title, desc) {
    var t = $(toggleId); if (!t || !t.parentNode) return;
    var row = t.parentNode;
    var h = row.querySelector('.notifications-header, .visibility-header');
    if (h && title) {
      var done = false;
      for (var i = 0; i < h.childNodes.length; i++) {
        if (h.childNodes[i].nodeType === 3 && h.childNodes[i].nodeValue.trim()) { h.childNodes[i].nodeValue = title; done = true; break; }
      }
      if (!done) h.insertBefore(document.createTextNode(title), h.firstChild);
    }
    var d = row.querySelector('.settings-lokali-text');
    if (d && desc != null) d.textContent = desc;
    var input = toggleInput(toggleId);
    if (input && title) { input.setAttribute('role', 'switch'); input.setAttribute('aria-label', title); }
  }

  // Every switch host gets the same layout (and its hidden 'Saved' chip) up front,
  // so the switches share one right edge whether or not they have been tapped.
  function savedChip(inputEl) {
    if (!inputEl || !inputEl.closest) return null;
    var lab = inputEl.closest('label'); if (!lab || !lab.parentNode) return null;
    var host = lab.parentNode;
    var chip = host.querySelector('.lok-set-saved');
    if (!chip) {
      chip = mk('span', 'lok-set-saved', 'Saved');
      chip.setAttribute('aria-live', 'polite');
      host.classList.add('lok-set-tog');
      host.insertBefore(chip, lab);
    }
    return chip;
  }
  // "Saved", right beside the switch that was tapped.
  function flashSaved(inputEl) {
    var chip = savedChip(inputEl); if (!chip) return;
    chip.classList.add('on');
    clearTimeout(chip._t);
    chip._t = setTimeout(function () { chip.classList.remove('on'); }, 1800);
  }

  // Name fields: the bar shows only while they differ from the saved name.
  function nameInputs() {
    return [inputOf(firstEl(['settings-first-name', 'First-Name-Input'])), inputOf(firstEl(['settings-last-name', 'Last-Name-Input']))];
  }
  function syncNameBar() {
    var bar = $('lok-set-namebar'); if (!bar) return;
    var n = nameInputs();
    var dirty = (n[0] && String(n[0].value || '').trim() !== String((_user && _user.first_name) || '')) ||
                (n[1] && String(n[1].value || '').trim() !== String((_user && _user.last_name) || ''));
    bar.classList.toggle('on', !!dirty);
  }

  // "Need a break?" row state follows the storefront switch.
  function syncBreakRow() {
    var btn = $('lok-set-hide'); if (!btn) return;
    var live = !(_vendor && _vendor.is_active === false);
    btn.textContent = live ? 'Hide my storefront' : 'Show my storefront again';
    btn.classList.toggle('pri', !live);
    var row = btn.parentNode; if (row && row.classList) row.classList.toggle('off', !live);
    var t = $('lok-set-break-title'), d = $('lok-set-break-desc');
    if (t) t.textContent = live ? 'Need a break?' : 'Your storefront is hidden';
    if (d) d.textContent = live
      ? 'Hide your storefront and keep everything: your listings, your reviews and your founding spot.'
      : 'Shoppers cannot find you right now. Everything is kept, and one tap brings it back.';
  }

  // One switch that pauses every OPTIONAL email. Customer messages are never
  // part of it. A convenience over the switches above, not a new stored flag:
  // it remembers which ones it turned off (this browser only) and turns those
  // back on. Switches a plan has locked are skipped.
  var PAUSE_KEY = 'LOKALI_EMAIL_PAUSE';
  var PAUSE_PREFS = { 'toggle-notify-review': 'notify_review', 'toggle-notify-announcements': 'notify_announcements', 'toggle-notify-promotional': 'notify_promotional' };
  var PAUSE_PERSON = ['toggle-notify-circle', 'toggle-notify-letter'];
  function readPause() { try { var v = JSON.parse(localStorage.getItem(PAUSE_KEY) || 'null'); return v && v.length ? v : null; } catch (e) { return null; } }
  function writePause(v) { try { if (v) localStorage.setItem(PAUSE_KEY, JSON.stringify(v)); else localStorage.removeItem(PAUSE_KEY); } catch (e) {} }
  function setPaused(on, pauseInput) {
    var snap = on ? [] : (readPause() || []);
    var prefPayload = {}, prefInputs = [];
    Object.keys(PAUSE_PREFS).forEach(function (id) {
      var inp = toggleInput(id); if (!inp || inp.disabled) return;
      if (on ? inp.checked : (snap.indexOf(id) >= 0 && !inp.checked)) {
        if (on) snap.push(id);
        inp.checked = !on; prefPayload[PAUSE_PREFS[id]] = !on; prefInputs.push(inp);
      }
    });
    var person = [];
    PAUSE_PERSON.forEach(function (id) {
      var inp = toggleInput(id); if (!inp || inp.disabled) return;
      if (on ? inp.checked : (snap.indexOf(id) >= 0 && !inp.checked)) { if (on) snap.push(id); person.push(inp); }
    });
    if (on && !snap.length) {
      if (pauseInput) pauseInput.checked = false;
      toast('info', 'Your optional emails are already off.');
      return;
    }
    writePause(on ? snap : null);
    // The three storefront preferences go in ONE write (the row may not exist
    // yet, and parallel first inserts would race); the two person-level
    // newsletters reuse their own handlers, which also mirror to Brevo.
    if (prefInputs.length && window.LokaliAPI.vendors && window.LokaliAPI.vendors.updatePreferences) {
      window.LokaliAPI.vendors.updatePreferences(prefPayload).then(function (res) {
        if (res && res.error) throw new Error('save');
        _prefs = (res.data && res.data.value) || res.data || _prefs;
        prefInputs.forEach(flashSaved);
      }).catch(function () {
        prefInputs.forEach(function (inp) { inp.checked = on; });
        writePause(null);
        if (pauseInput) pauseInput.checked = !on;
        toast('error', 'Could not save your email choices. Please try again.');
      });
    }
    person.forEach(function (inp, i) {
      setTimeout(function () {
        inp.checked = !on; inp._lokBulk = true;
        inp.dispatchEvent(new Event('change', { bubbles: true }));
        inp._lokBulk = false;
      }, 300 * i);
    });
    flashSaved(pauseInput);
  }
  function mountPauseRow(section) {
    if ($('toggle-pause-optional')) return;
    var anchor = $('toggle-notify-announcements');
    var ref = anchor && anchor.closest ? anchor.closest('.div-block-160') : null;
    if (!ref) return;
    var row = mk('div', (ref.className || 'div-block-160') + ' lok-set-pauserow');
    var txt = mk('div');
    txt.appendChild(mk('div', 'notifications-header', 'Pause every optional email'));
    txt.appendChild(mk('div', 'settings-lokali-text', 'Customer messages still reach you.'));
    var embed = mk('div', anchor.className || 'w-embed');
    embed.id = 'toggle-pause-optional';
    // Static markup only (no interpolation), same as the sibling embeds.
    embed.innerHTML = '<label class="lk-toggle"><input type="checkbox" /><span class="lk-toggle-track"><span class="lk-toggle-thumb"></span></span></label>';
    row.appendChild(txt); row.appendChild(embed);
    section.appendChild(row);
    var input = inputOf(embed); if (!input) return;
    input.setAttribute('role', 'switch');
    input.setAttribute('aria-label', 'Pause every optional email');
    var all = Object.keys(PAUSE_PREFS).concat(PAUSE_PERSON);
    function anyOn() { return all.some(function (id) { var i = toggleInput(id); return i && !i.disabled && i.checked; }); }
    if (readPause() && !anyOn()) input.checked = true; else writePause(null);
    input.addEventListener('change', function () { setPaused(input.checked, input); });
    // Turning any one back on by hand ends the pause.
    all.forEach(function (id) {
      var i = toggleInput(id); if (!i) return;
      i.addEventListener('change', function () { if (!i._lokBulk && i.checked && input.checked) { input.checked = false; writePause(null); } });
    });
  }

  // #215 Your storefronts: one person, several businesses. Each storefront keeps
  // its own login; linking them puts a "Switch to" list in the menus so nobody
  // signs out and back in. Linking = type the other storefront's login email,
  // that inbox gets a confirm link, confirming while signed in there links the
  // two. Any member can disconnect any storefront in the group. The confirm
  // link lands on this page as ?link=<token>.
  // #217 Add another business: a NEW storefront without a second inbox (its login
  // is a "+" version of this one's email); its emailed link uses the same param.
  // #253 Shop as yourself (F 2026-11-15: "I don't want to use my work email when
  // contacting a vendor as myself"). The owner links ONE personal (shopping) login on
  // their personal email. Type the address -> that inbox gets a confirm link (it
  // creates the login if there is none yet) -> the menus' "{First} · shopping" row
  // then switches into that login with one tap. Either side can disconnect; the
  // business email is told both times. Patch: docs/supabase/patch_personal_login.sql.
  // Deep link from the "a personal login was linked" email: #lok-pl.
  function mountPersonalCard(sYou) {
    var A = window.LokaliSupabaseAPI, PL = A && A.personalLink;
    if (!sYou || !PL || !PL.mine || $('lok-pl')) return;
    var card = mk('div', 'lok-sf'); card.id = 'lok-pl';
    card.appendChild(mk('div', 'lok-sf-head', 'Shopping as yourself'));
    var sub = mk('p', 'lok-sf-sub'); card.appendChild(sub);
    var body = mk('div'); card.appendChild(body);
    var msg = mk('p', 'lok-sf-msg'); msg.hidden = true; card.appendChild(msg);
    var sf = $('lok-sf');
    if (sf && sf.parentNode === sYou) sYou.insertBefore(card, sf.nextSibling); else sYou.appendChild(card);
    var state = null, formOpen = false, confirmOff = false;
    var ERR = {
      email_invalid: 'That email does not look right.',
      same_login: 'That is the email this storefront signs in with. Enter your personal email.',
      already_linked: 'A personal login is already linked. Disconnect it first to link a different one.',
      not_a_vendor: 'Only a storefront login can link a personal login.',
      admin_account: 'This account cannot link a personal login.',
      too_many: 'You have a few links waiting already. Open one of those emails, or try again in an hour.',
      email_failed: 'The email could not be sent. Nothing was linked. Try again in a minute.',
      rpc_unavailable: 'This is not switched on yet. Try again later.',
      not_enabled: 'This is not switched on yet. Try again later.'
    };
    function say(kind, text) { msg.hidden = !text; msg.textContent = text || ''; msg.className = 'lok-sf-msg' + (kind ? ' ' + kind : ''); }
    function first() { return String((_user && _user.first_name) || '').trim(); }
    function when(iso) {
      try { return new Date(iso).toLocaleString(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; }
    }
    function form() {
      var f = document.createElement('form'); f.className = 'lok-sf-panel'; f.setAttribute('novalidate', '');
      var lab = mk('label', 'lok-sf-field'); lab.appendChild(mk('span', '', 'Your personal email'));
      var em = document.createElement('input'); em.type = 'email'; em.maxLength = 254; em.autocomplete = 'off'; em.placeholder = 'you@gmail.com';
      lab.appendChild(em); f.appendChild(lab);
      var acts = mk('div', 'lok-sf-acts');
      var go = mk('button', 'lok-set-btn', 'Send the link'); go.type = 'submit'; acts.appendChild(go); // redraw 12-07: quiet (the form is always open)
      if (state && state.pending) {
        var cancel = mk('button', 'lok-set-btn quiet', 'Cancel'); cancel.type = 'button';
        cancel.addEventListener('click', function () { formOpen = false; say('', ''); render(); });
        acts.appendChild(cancel);
      }
      f.appendChild(acts);
      f.appendChild(mk('p', 'lok-sf-msg', 'Use an email that doesn’t have a Lokali login yet. The link sets one up.'));
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = String(em.value || '').trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { say('err', ERR.email_invalid); em.focus(); return; }
        go.disabled = true; go.textContent = 'Sending…'; say('', '');
        PL.request(v).then(function (r) {
          go.disabled = false; go.textContent = 'Send the link';
          if (r && r.error) { say('err', ERR[r.error] || 'Something went wrong. Nothing was linked. Try again.'); return; }
          formOpen = false;
          say('ok', 'Sent. Open the email at ' + v + ' on this device and tap the button. If it doesn’t arrive in a few minutes, check spam. No email comes if that address already has a Lokali login: write to hello@golokali.com and we’ll link it for you.');
          load();
        }).catch(function () { go.disabled = false; go.textContent = 'Send the link'; say('err', 'Something went wrong. Try again.'); });
      });
      setTimeout(function () { try { em.focus(); } catch (e) {} }, 0);
      return f;
    }
    function render() {
      body.innerHTML = '';
      var d = state || { linked: false };
      if (d.linked && d.side === 'business') {
        sub.textContent = 'Messages to vendors, reviews, saves and follows go out from your personal login, not this business’s email.';
        var row = mk('div', 'lok-sf-row');
        var nm = String(d.personal_first_name || first() || '').trim();
        row.appendChild(mk('div', 'lok-sf-av', (nm.charAt(0) || '•')));
        var txt = mk('div', 'lok-sf-txt');
        txt.appendChild(mk('b', '', (nm ? nm + ' · ' : '') + 'shopping'));
        txt.appendChild(mk('span', 'on', (d.personal_email_masked || 'Personal login') + ' · linked'));
        row.appendChild(txt);
        var acts = mk('div', 'lok-sf-acts');
        if (!confirmOff) {
          var sw = mk('button', 'lok-set-btn', 'Switch to shopping'); sw.type = 'button';
          sw.addEventListener('click', function () {
            sw.disabled = true; sw.textContent = 'Switching…';
            PL.switchTo().then(function (r) {
              if (r && r.error) { sw.disabled = false; sw.textContent = 'Switch to shopping'; say('err', 'Could not switch. Try again.'); return; }
              window.location.href = r.data.landing;
            }).catch(function () { sw.disabled = false; sw.textContent = 'Switch to shopping'; });
          });
          var dc = mk('button', 'lok-set-btn quiet', 'Disconnect'); dc.type = 'button';
          dc.addEventListener('click', function () { confirmOff = true; say('', ''); render(); });
          acts.appendChild(dc); acts.appendChild(sw);
        }
        row.appendChild(acts);
        body.appendChild(row);
        if (confirmOff) {
          var ask = mk('div', 'lok-sf-ask');
          ask.appendChild(mk('b', '', 'Disconnect your personal login?'));
          ask.appendChild(mk('p', '', 'Neither login will be able to switch into the other. Both keep working on their own, and your saves and reviews stay where they are.'));
          var aa = mk('div', 'lok-sf-acts');
          var yes = mk('button', 'lok-set-btn danger', 'Yes, disconnect'); yes.type = 'button';
          var no = mk('button', 'lok-set-btn quiet', 'Keep it'); no.type = 'button';
          yes.addEventListener('click', function () {
            yes.disabled = true; yes.textContent = 'Disconnecting…';
            PL.disconnect().then(function (r) {
              confirmOff = false;
              if (r && r.error) { say('err', 'Could not disconnect. Try again.'); render(); return; }
              say('ok', 'Disconnected. We sent a note to this storefront’s email.');
              load();
            }).catch(function () { confirmOff = false; say('err', 'Could not disconnect. Try again.'); render(); });
          });
          no.addEventListener('click', function () { confirmOff = false; render(); });
          aa.appendChild(yes); aa.appendChild(no); ask.appendChild(aa);
          body.appendChild(ask);
          setTimeout(function () { try { no.focus(); } catch (e) {} }, 0);
        }
        return;
      }
      sub.textContent = 'Keep your own shopping, messages to vendors and reviews on your personal email, apart from this business. No password needed to switch.';
      if (d.pending && !formOpen) {
        var p = mk('div', 'lok-sf-ask');
        p.appendChild(mk('b', '', 'Check your personal inbox'));
        p.appendChild(mk('p', '', 'We sent a link to ' + (d.pending.email_masked || 'your personal email') + '. Open it on this device and tap the button.' +
          (d.pending.expires_at ? ' It works until ' + when(d.pending.expires_at) + '.' : '')));
        var pa = mk('div', 'lok-sf-acts');
        var again = mk('button', 'lok-set-btn quiet', 'Use a different email'); again.type = 'button';
        again.addEventListener('click', function () { formOpen = true; say('', ''); render(); });
        pa.appendChild(again); p.appendChild(pa);
        body.appendChild(p);
        return;
      }
      body.appendChild(form());
    }
    function load() {
      PL.mine().then(function (r) {
        if (r && r.error) { card.hidden = true; return; } // patch not applied yet: show nothing
        card.hidden = false;
        state = r.data || { linked: false };
        render();
        if ((location.hash || '') === '#lok-pl') { try { card.scrollIntoView({ block: 'start' }); } catch (e) {} }
      }).catch(function () { card.hidden = true; });
    }
    card.hidden = true;
    load();
  }

  function mountStorefrontsCard(sYou) {
    var A = window.LokaliSupabaseAPI, SF = A && A.storefronts;
    if (!sYou || !SF || !SF.linked || $('lok-sf')) return;
    var card = mk('div', 'lok-sf'); card.id = 'lok-sf';
    card.appendChild(mk('div', 'lok-sf-head', 'Another business you run'));
    var sub = mk('p', 'lok-sf-sub'); card.appendChild(sub);
    var ask = mk('div', 'lok-sf-ask'); ask.hidden = true; card.appendChild(ask);
    var list = mk('div', 'lok-sf-list'); card.appendChild(list);
    var formWrap = mk('div'); card.appendChild(formWrap);
    var msg = mk('p', 'lok-sf-msg'); msg.hidden = true; card.appendChild(msg);
    sYou.appendChild(card);
    var mine = (_vendor && (_vendor.business_name || _vendor.name)) || 'this storefront';
    var linked = [], unread = {};
    // #217: which panel is open ('' | 'add' | 'link'), and what was typed in the add
    // panel (render() rebuilds the card, so the draft lives here, not in the inputs).
    var open = '', draft = { name: '', email: '', edited: false };
    var ownEmail = String((_user && _user.email) || '').trim().toLowerCase();
    // info@x.com + "Alma y Letra" -> info+almayletra@x.com: a "+" version of this
    // login's own address, so the new storefront's emails land in the same inbox.
    // An existing tag is replaced (signed in as info+alma@ -> info+newname@).
    function suggestEmail(name) {
      var m = /^([^@\s]+)@([^@\s]+)$/.exec(ownEmail); if (!m) return '';
      var tag = String(name || '').toLowerCase();
      try { tag = tag.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) {}
      tag = tag.replace(/[^a-z0-9]+/g, '').slice(0, 20);
      return tag ? m[1].split('+')[0] + '+' + tag + '@' + m[2] : '';
    }

    function say(kind, text) { msg.hidden = !text; msg.textContent = text || ''; msg.className = 'lok-sf-msg' + (kind ? ' ' + kind : ''); }
    function initials(n) { var p = String(n || '').trim().split(/\s+/).filter(Boolean); return ((p[0] || '')[0] || '') + ((p[1] || '')[0] || ''); }
    function avatar(sf) {
      var av = mk('div', 'lok-sf-av', sf.profile_photo ? '' : initials(sf.business_name));
      if (sf.profile_photo) { var img = document.createElement('img'); img.alt = ''; if (window.LokaliImg) window.LokaliImg.set(img, sf.profile_photo, 120); else img.src = sf.profile_photo; av.appendChild(img); }
      if ((Number(unread[sf.vendors_id]) || 0) > 0) { var d = mk('span', 'lok-sf-pdot'); d.setAttribute('aria-hidden', 'true'); av.appendChild(d); }
      return av;
    }
    var REQ_ERR = {
      email_invalid: 'That email does not look right.',
      no_account: 'No Lokali login uses that email. Check the address your other storefront signs in with.',
      no_vendor: 'That login has no storefront yet. Open one there first, then link it.',
      not_a_vendor: 'Open a storefront on this account first.',
      admin_account: 'That account cannot be linked.',
      same_login: 'That is the email you are signed in with here. Enter the email of your other storefront.',
      already_linked: 'Those two are already linked.',
      already_sent: 'We sent that email a moment ago. Check the inbox (and spam) before sending another.',
      too_many: 'You have a few requests waiting already. Confirm one of those first, or try again in an hour.',
      email_failed: 'The email could not be sent. Nothing was linked. Try again in a minute.',
      rpc_unavailable: 'Linking is not switched on yet. Try again later.'
    };
    var UNLINK_ERR = { not_linked: 'That storefront is not linked to this one.', no_vendor: 'That storefront no longer exists.' };
    var ADD_ERR = {
      name_required: 'Enter the business name.',
      email_invalid: 'That email does not look right.',
      email_taken: 'That email already has a Lokali login. Use a different one, or connect that storefront with the Connect button.',
      email_not_yours: 'Use a version of your own email with a + in it, like you+shop@yourdomain.com. A business with its own separate inbox signs up on its own, then joins with the Connect button.', // SEC-105
      same_name: 'One of your storefronts already has that name.',
      group_full: 'One group can hold 10 storefronts. Disconnect one first.',
      already_sent: 'We sent that email a moment ago. Check the inbox (and spam) before sending another.',
      too_many: 'You have a few of these waiting already. Finish one of those first, or try again in an hour.',
      not_a_vendor: 'Open a storefront on this account first.',
      admin_account: 'The admin account cannot add storefronts.',
      email_failed: 'The email could not be sent. Nothing was created. Try again in a minute.',
      rpc_unavailable: 'Adding a business is not switched on yet. Try again later.',
      not_enabled: 'Adding a business is not switched on yet. Try again later.'
    };

    function render() {
      list.innerHTML = ''; formWrap.innerHTML = '';
      var others = linked.filter(function (x) { return !x.current; });
      if (!linked.length) {
        sub.textContent = 'It gets its own plan and settings. No second email needed.';
      } else {
        sub.textContent = 'Each keeps its own plan and settings. Disconnect any of them whenever you like.';
        linked.forEach(function (sf) {
          var row = mk('div', 'lok-sf-row' + (sf.current ? ' is-current' : ''));
          row.appendChild(avatar(sf));
          var txt = mk('div', 'lok-sf-txt');
          txt.appendChild(mk('b', '', sf.business_name || 'Storefront'));
          var nNew = Number(unread[sf.vendors_id]) || 0;
          if (nNew > 0 && !sf.current) txt.appendChild(mk('span', 'new', nNew + (nNew === 1 ? ' new notification' : ' new notifications')));
          else txt.appendChild(mk('span', sf.current ? 'on' : '', sf.current ? 'You are here' : (sf.is_active ? 'Live on Lokali' : 'Hidden from Lokali')));
          row.appendChild(txt);
          var acts = mk('div', 'lok-sf-acts');
          if (!sf.current) {
            var sw = mk('button', 'lok-set-btn', 'Switch to'); sw.type = 'button';
            sw.addEventListener('click', function () { switchTo(sf, sw); });
            acts.appendChild(sw);
          }
          var dc = mk('button', 'lok-set-btn quiet', 'Disconnect'); dc.type = 'button';
          dc.setAttribute('aria-label', 'Disconnect ' + (sf.business_name || 'this storefront'));
          dc.addEventListener('click', function () { confirmDisconnect(sf, row); });
          acts.appendChild(dc);
          row.appendChild(acts);
          list.appendChild(row);
        });
      }
      // Two ways in, each opening its own panel: Add another business (#217, a new
      // storefront on a "+" version of this login's email) and Link your
      // storefronts (#215, one that already has its own login).
      var btns = mk('div', 'lok-sf-btns');
      var addBtn = mk('button', 'lok-set-btn', 'Add another business'); addBtn.type = 'button'; // redraw 12-07: quiet outline; Send the email is the violet one
      var linkBtn = mk('button', 'lok-set-btn quiet', linked.length ? 'Connect another one' : 'Connect one that has its own login'); linkBtn.type = 'button';
      addBtn.setAttribute('aria-expanded', open === 'add' ? 'true' : 'false');
      linkBtn.setAttribute('aria-expanded', open === 'link' ? 'true' : 'false');
      btns.appendChild(addBtn); btns.appendChild(linkBtn); formWrap.appendChild(btns);
      addBtn.addEventListener('click', function () { open = open === 'add' ? '' : 'add'; say('', ''); render(); focusPanel(); });
      linkBtn.addEventListener('click', function () { open = open === 'link' ? '' : 'link'; say('', ''); render(); focusPanel(); });
      if (open === 'add') formWrap.appendChild(addPanel());
      if (open === 'link') formWrap.appendChild(linkPanel());
    }

    function focusPanel() { var f = formWrap.querySelector('.lok-sf-panel input'); if (f) try { f.focus(); } catch (e) {} }
    function closePanel() { open = ''; draft = { name: '', email: '', edited: false }; render(); }

    // #217 Add another business: name + the address its emails go to. One email goes
    // to that address; tapping it creates the storefront, linked to this one.
    function addPanel() {
      var p = document.createElement('form'); p.className = 'lok-sf-panel'; p.setAttribute('novalidate', '');
      p.appendChild(mk('b', '', 'Add another business'));
      var f1 = mk('label', 'lok-sf-field'); f1.appendChild(mk('span', '', 'Business name'));
      var nm = document.createElement('input'); nm.type = 'text'; nm.maxLength = 120; nm.autocomplete = 'off'; nm.value = draft.name;
      f1.appendChild(nm); p.appendChild(f1);
      var f2 = mk('label', 'lok-sf-field'); f2.appendChild(mk('span', '', 'Emails for this storefront go to'));
      var em = document.createElement('input'); em.type = 'email'; em.maxLength = 254; em.autocomplete = 'off'; em.value = draft.email;
      var ph = suggestEmail('yourbusiness'); em.placeholder = ph || 'Email for this storefront';
      f2.appendChild(em);
      var hint = mk('p', 'lok-sf-hint'); f2.appendChild(hint); p.appendChild(f2);
      function paintHint() {
        hint.textContent = (draft.email && draft.email === suggestEmail(draft.name))
          ? 'A version of your own email, so its new leads and reviews land in the inbox you already use (' + ownEmail + '). Change it if you prefer another address.'
          : 'New leads and reviews for this storefront go to this address.';
      }
      nm.addEventListener('input', function () {
        draft.name = nm.value;
        if (!draft.edited) { draft.email = suggestEmail(nm.value); em.value = draft.email; }
        paintHint();
      });
      em.addEventListener('input', function () {
        draft.email = em.value.trim().toLowerCase();
        draft.edited = draft.email !== '' && draft.email !== suggestEmail(draft.name);
        paintHint();
      });
      paintHint();
      p.appendChild(mk('p', 'lok-sf-hint', 'We send one email to that address. Tap the button in it and the storefront is created and linked to ' + mine + '.'));
      var acts = mk('div', 'lok-sf-acts');
      var go = mk('button', 'lok-set-btn pri', 'Send the email'); go.type = 'submit';
      var cancel = mk('button', 'lok-set-btn quiet', 'Cancel'); cancel.type = 'button';
      acts.appendChild(go); acts.appendChild(cancel); p.appendChild(acts);
      cancel.addEventListener('click', function () { say('', ''); closePanel(); });
      p.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = nm.value.trim(), email = em.value.trim().toLowerCase();
        if (!name) { say('err', ADD_ERR.name_required); nm.focus(); return; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say('err', ADD_ERR.email_invalid); em.focus(); return; }
        if (email === ownEmail) { say('err', 'That is the email you sign in with here. Use a different one (the suggested one works).'); em.focus(); return; }
        go.disabled = true; cancel.disabled = true; go.textContent = 'Sending…'; say('', '');
        SF.requestAdd(name, email).then(function (res) {
          go.disabled = false; cancel.disabled = false; go.textContent = 'Send the email';
          if (res.error) { say('err', ADD_ERR[res.error] || 'Something went wrong. Nothing was created.'); return; }
          var d = res.data || {}, to = d.email || email;
          closePanel();
          say('ok', 'Check your inbox. We sent a link to ' + to + '. Tap Create my storefront in that email to finish; it is good for 48 hours.' +
            (to.indexOf('+') > 0 ? ' Nothing there after a few minutes? Some email providers do not accept an address with a +. Add the business again with a different email.' : ''));
        }).catch(function () { go.disabled = false; cancel.disabled = false; go.textContent = 'Send the email'; say('err', 'Network error. Nothing was created.'); });
      });
      return p;
    }

    // #215 Link your storefronts: one that already has its own login.
    function linkPanel() {
      var p = mk('div', 'lok-sf-panel');
      p.appendChild(mk('b', '', 'Link a storefront that has its own login'));
      p.appendChild(mk('p', 'lok-sf-hint', 'Type the email that storefront signs in with. We email it a confirm link; confirming there links the two.'));
      var form = document.createElement('form'); form.className = 'lok-sf-form'; form.setAttribute('novalidate', '');
      var inp = document.createElement('input'); inp.type = 'email'; inp.autocomplete = 'off'; inp.maxLength = 254;
      inp.placeholder = 'Login email of your other storefront';
      inp.setAttribute('aria-label', 'Login email of your other storefront');
      var go = mk('button', 'lok-set-btn', 'Send the link'); go.type = 'submit';
      form.appendChild(inp); form.appendChild(go); p.appendChild(form);
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var email = inp.value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say('err', REQ_ERR.email_invalid); inp.focus(); return; }
        go.disabled = true; var was = go.textContent; go.textContent = 'Sending…'; say('', '');
        SF.requestLink(email).then(function (res) {
          go.disabled = false; go.textContent = was;
          if (res.error) { say('err', REQ_ERR[res.error] || 'Something went wrong. Nothing was linked.'); return; }
          var d = res.data || {};
          closePanel();
          say('ok', 'We emailed ' + email + '. Open that email while signed in to ' + (d.to_business || 'the other storefront') + ' and tap Confirm the link. It is good for 48 hours.');
        }).catch(function () { go.disabled = false; go.textContent = was; say('err', 'Network error. Nothing was linked.'); });
      });
      return p;
    }

    function confirmDisconnect(sf, row) {
      if (row.querySelector('.lok-sf-confirm')) return;
      var acts = row.querySelector('.lok-sf-acts'); acts.style.display = 'none';
      var box = mk('div', 'lok-sf-acts lok-sf-confirm');
      var q = mk('span', '', sf.current ? 'Disconnect ' + mine + ' from the others?' : 'Disconnect ' + (sf.business_name || 'this storefront') + '?');
      q.style.cssText = 'font-size:14px;font-weight:600;color:#45415A;align-self:center;';
      var yes = mk('button', 'lok-set-btn danger', 'Disconnect'); yes.type = 'button';
      var no = mk('button', 'lok-set-btn quiet', 'Keep'); no.type = 'button';
      box.appendChild(q); box.appendChild(yes); box.appendChild(no); row.appendChild(box);
      no.addEventListener('click', function () { row.removeChild(box); acts.style.display = ''; });
      yes.addEventListener('click', function () {
        yes.disabled = true; yes.textContent = 'Disconnecting…';
        SF.unlink(sf.vendors_id).then(function (res) {
          var d = res && res.data;
          if (res.error || !d || d.ok !== true) { yes.disabled = false; yes.textContent = 'Disconnect'; say('err', UNLINK_ERR[d && d.reason] || 'Could not disconnect. Try again.'); return; }
          linked = Array.isArray(d.storefronts) ? d.storefronts : [];
          if (linked.length === 1) linked = [];   // a group of one is no group
          render();
          say('ok', (sf.business_name || 'That storefront') + ' is disconnected. You can link it again any time.');
        }).catch(function () { yes.disabled = false; yes.textContent = 'Disconnect'; say('err', 'Network error. Nothing changed.'); });
      });
      try { yes.focus(); } catch (e) {}
    }

    function switchTo(sf, btn, label) {
      var was = label || 'Switch to';
      btn.disabled = true; btn.textContent = 'Switching…'; say('', '');
      SF.switchTo(sf.vendors_id).then(function (res) {
        if (res.error) { btn.disabled = false; btn.textContent = was; say('err', 'Could not switch right now. Try again.'); return; }
        window.location.href = '/vendor-dashboard/dashboard';
      }).catch(function () { btn.disabled = false; btn.textContent = was; say('err', 'Network error. You are still signed in here.'); });
    }

    // #217: an "Add another business" email lands on this page with the same ?link=
    // param as #215 (a token the link flow does not know comes here). Tapping that
    // email was the yes, so the storefront is created straight away.
    function addProblem(reason, d) {
      ask.innerHTML = '';
      var biz = d.business_name || 'This storefront';
      if (reason === 'wrong_account') {
        ask.appendChild(mk('b', '', 'Sign in to ' + (d.from_business || 'your storefront') + ' to finish'));
        ask.appendChild(mk('p', '', biz + ' is being added to ' + (d.from_business || 'another storefront') + ', so only that storefront’s login' +
          (d.from_email_masked ? ' (' + d.from_email_masked + ')' : '') + ', or one linked with it, can finish. Sign out, sign in there, then open the email link again.'));
        var a0 = mk('div', 'lok-sf-acts'); var so = mk('button', 'lok-set-btn', 'Sign out'); so.type = 'button';
        so.addEventListener('click', function () { if (window.LokaliAuth && window.LokaliAuth.signOut) window.LokaliAuth.signOut().then(function () { window.location.href = '/login'; }); else window.location.href = '/login'; });
        a0.appendChild(so); ask.appendChild(a0);
        return;
      }
      var WHY = {
        used: [biz + ' is already created', 'It is in your Switch to list. Nothing else to do.'],
        expired: ['This link has expired', 'Nothing was created. Add the business again from Other accounts to get a new link.'],
        email_taken: ['That email is already in use', (d.email || 'That address') + ' became a Lokali login after this link was sent, so nothing was created. Add the business again with a different email.'],
        group_full: ['Too many linked storefronts', 'One group can hold 10 storefronts. Disconnect one, then add the business again.'],
        no_request: ['This link cannot be used', 'This link is not valid. Add the business again, or ask for a new link from the other storefront’s Settings.']
      };
      var w = WHY[reason] || ['Could not create the storefront', 'Nothing was created. Open the email link again in a minute.'];
      ask.appendChild(mk('b', '', w[0])); ask.appendChild(mk('p', '', w[1]));
    }
    function handleAdd(token) {
      ask.innerHTML = ''; ask.appendChild(mk('b', '', 'Checking the link…'));
      SF.viewAdd(token).then(function (res) {
        var d = res.data || {};
        if (res.error) { addProblem(res.error, d); return; }
        ask.innerHTML = '';
        ask.appendChild(mk('b', '', 'Creating ' + (d.business_name || 'your storefront') + '…'));
        ask.appendChild(mk('p', '', 'This takes a few seconds.'));
        return SF.createAdd(token).then(function (r2) {
          var d2 = r2.data || {};
          if (r2.error || d2.ok !== true) { addProblem(r2.error || 'create_failed', d2); return; }
          if (Array.isArray(d2.storefronts)) { linked = d2.storefronts; render(); }
          var name = d2.business_name || d.business_name || 'Your new storefront';
          ask.innerHTML = '';
          ask.appendChild(mk('b', '', name + ' is ready'));
          ask.appendChild(mk('p', '', 'It is linked to ' + mine + ' and stays hidden from shoppers until you finish its profile and add a first listing. New leads and reviews for it go to ' + (d2.email || d.email || 'its email') + '.'));
          var a1 = mk('div', 'lok-sf-acts');
          var label = 'Switch to ' + name + ' and set it up';
          var sw = mk('button', 'lok-set-btn pri', label); sw.type = 'button';
          sw.addEventListener('click', function () { switchTo({ vendors_id: d2.vendors_id }, sw, label); });
          a1.appendChild(sw); ask.appendChild(a1);
          // Re-read after the create committed, so the list loaded at mount (which may
          // land later on a slow connection) can never put the old one back.
          SF.linked().then(function (r3) { if (!r3.error && (r3.data || []).length) { linked = r3.data; render(); } }).catch(function () {});
        });
      }).catch(function () { ask.innerHTML = ''; ask.appendChild(mk('b', '', 'Could not check the link')); ask.appendChild(mk('p', '', 'Nothing was created. Try opening the email link again.')); });
    }

    // An incoming confirm link (?link=<token>). Shown above the list; the token
    // leaves the URL at once so a reload or a shared screenshot cannot replay it.
    function handleIncoming() {
      var token = '';
      try { token = new URLSearchParams(window.location.search).get('link') || ''; } catch (e) {}
      // Signed out when the email was opened: lokali-dashboard.js stashed the token
      // and lokali-auth.js brought us here after sign-in.
      if (!token) { try { var st = JSON.parse(sessionStorage.getItem('LOKALI_SF_LINK') || 'null'); if (st && st.token && (Date.now() - (st.t || 0)) < 30 * 60 * 1000) token = st.token; } catch (e) {} }
      try { sessionStorage.removeItem('LOKALI_SF_LINK'); } catch (e) {}
      if (!token || !SF.viewLink) return;
      try { history.replaceState(null, '', window.location.pathname + '#lok-sf'); } catch (e) {}
      ask.hidden = false; ask.innerHTML = '';
      ask.appendChild(mk('b', '', 'Checking the link…'));
      SF.viewLink(token).then(function (res) {
        ask.innerHTML = '';
        try { ask.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
        var d = res.data || {};
        if (res.error === 'no_request' && SF.viewAdd) { handleAdd(token); return; } // #217
        if (res.error === 'wrong_account') {
          ask.appendChild(mk('b', '', 'Sign in to ' + (d.to_business || 'the other storefront') + ' to confirm'));
          var p1 = mk('p', '', 'This request links ' + (d.from_business || 'a storefront') + ' with ' + (d.to_business || 'another storefront') + ', and only that storefront’s login can confirm it' + (d.to_email_masked ? ' (' + d.to_email_masked + ')' : '') + '. Sign out, sign in there, then open the email link again.');
          ask.appendChild(p1);
          var acts0 = mk('div', 'lok-sf-acts'); var so = mk('button', 'lok-set-btn', 'Sign out'); so.type = 'button';
          so.addEventListener('click', function () { if (window.LokaliAuth && window.LokaliAuth.signOut) window.LokaliAuth.signOut().then(function () { window.location.href = '/login'; }); else window.location.href = '/login'; });
          acts0.appendChild(so); ask.appendChild(acts0);
          return;
        }
        if (res.error) {
          var WHY = { no_request: 'This link is not valid. Ask for a new one from the other storefront’s Settings.', used: 'This link was already used. If the storefronts are linked, they are listed below.', expired: 'This link has expired. Ask for a new one from the other storefront’s Settings.', declined: 'This request was declined. Ask for a new one if you changed your mind.' };
          ask.appendChild(mk('b', '', 'This link cannot be used'));
          ask.appendChild(mk('p', '', WHY[res.error] || 'Something went wrong. Ask for a new link from the other storefront’s Settings.'));
          return;
        }
        ask.appendChild(mk('b', '', 'Link ' + (d.from_business || 'that storefront') + ' with ' + (d.to_business || mine) + '?'));
        // SEC-103 (2026-10-14): name the LOGIN behind the request and say plainly what linking grants.
        ask.appendChild(mk('p', '', 'Someone signed in to ' + (d.from_business || 'that storefront') + (d.from_email_masked ? ' (login ' + d.from_email_masked + ')' : '') + ' asked to link it with this one.'));
        var warn = mk('p', '', 'Linking gives full access. Anyone who can sign in to ' + (d.from_business || 'that storefront') + ' will be able to open and change this storefront without your password: its leads and customer messages, listings, settings and billing. The same goes the other way.');
        warn.style.cssText = 'background:#FDE6F2;border-radius:12px;padding:14px 16px;color:#45415A;'; // redraw 12-07: rose, words unchanged
        ask.appendChild(warn);
        ask.appendChild(mk('p', '', 'Only confirm if you run both storefronts yourself and you recognize that login. Lokali staff will never ask you to link your storefront.'));
        var acts = mk('div', 'lok-sf-acts');
        var yes = mk('button', 'lok-set-btn pri', 'Link storefronts'); yes.type = 'button';
        var no = mk('button', 'lok-set-btn quiet', 'Not now'); no.type = 'button';
        acts.appendChild(yes); acts.appendChild(no); ask.appendChild(acts);
        yes.addEventListener('click', function () {
          yes.disabled = true; no.disabled = true; yes.textContent = 'Linking…';
          SF.answerLink(token, true).then(function (r2) {
            var d2 = r2.data || {};
            if (r2.error || d2.ok !== true) { yes.disabled = false; no.disabled = false; yes.textContent = 'Link storefronts'; say('err', 'Could not link right now. Try the email link again in a minute.'); return; }
            linked = Array.isArray(d2.storefronts) ? d2.storefronts : [];
            ask.hidden = true; render();
            say('ok', 'Linked. ' + (d.from_business || 'The other storefront') + ' is now in your Switch to list.');
            try { SF.linked(); } catch (e) {}
          }).catch(function () { yes.disabled = false; no.disabled = false; yes.textContent = 'Link storefronts'; say('err', 'Network error. Nothing changed.'); });
        });
        no.addEventListener('click', function () {
          no.disabled = true; yes.disabled = true;
          SF.answerLink(token, false).then(function () { ask.hidden = true; say('', 'Not linked. The email link is now void; ask for a new one if you change your mind.'); })
            .catch(function () { ask.hidden = true; });
        });
      }).catch(function () { ask.innerHTML = ''; ask.appendChild(mk('b', '', 'Could not check the link')); ask.appendChild(mk('p', '', 'Try opening the email link again.')); });
    }

    render();
    SF.linked().then(function (res) {
      if (res.error) return;
      linked = res.data || []; render();
      if (linked.length > 1 && SF.unread) SF.unread().then(function (r) { unread = (r && r.data) || {}; render(); }).catch(function () {});
    });
    handleIncoming();
  }

  // Section list: the row of buttons (phone) or the side list (laptop) marks the
  // section in view. Reading the page only; nothing saved.
  function mountJumpSpy(jump, secs) {
    var links = Array.prototype.slice.call(jump.querySelectorAll('a'));
    function mark(id) {
      links.forEach(function (a) {
        var on = a.getAttribute('href') === '#' + id;
        a.classList.toggle('on', on);
        if (on) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    }
    links.forEach(function (a) { a.addEventListener('click', function () { mark(a.getAttribute('href').slice(1)); }); });
    if (secs[0]) mark(secs[0].id);
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      var best = null;
      entries.forEach(function (e) { if (e.isIntersecting && (!best || e.boundingClientRect.top < best.boundingClientRect.top)) best = e; });
      if (best && best.target.id) mark(best.target.id);
    }, { rootMargin: '-15% 0px -70% 0px' });
    secs.forEach(function (s) { if (s) io.observe(s); });
  }

  // ---- This phone (drawing 8: what the Lokali icon on the home screen opens) ----
  // OFF until the Lokali Pay icon work ships (branch take-home-card). The choice
  // below is only read by code that is NOT live yet: the head snippet that sends
  // the installed icon to Take a payment (docs/webflow/site-head-icon-opens-orders.html),
  // Take a payment opening itself on ?take=1, and the pink icon's ?payicon=1 setup
  // page. Turn this on in the same release as those. The section only shows inside
  // the installed app, and only once the dashboard has marked this phone as able to
  // take card payments (lok_icon_orders), so nobody sees a choice that does nothing.
  var LOK_SET_THIS_PHONE = false;
  var ICON_ORDERS_KEY = 'lok_icon_orders', ICON_CHOICE_KEY = 'lok_icon_choice';
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function isInstalledApp() {
    try { return window.navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches); } catch (e) { return false; }
  }
  function thisPhoneShown() {
    if (!LOK_SET_THIS_PHONE) return false;
    var f = lsGet(ICON_ORDERS_KEY);
    return isInstalledApp() && (f === '1' || f === 'dash');
  }
  function buildThisPhone(cls) {
    var sec = mk('section', cls + ' lok-set-phone');
    sec.innerHTML = '<div class="form-heading-div"><div class="section-heading"></div></div>';
    sec.appendChild(mk('div', 'lok-set-sub', 'Choose what the Lokali icon on this phone opens.'));
    var fs = mk('fieldset');
    fs.appendChild(mk('legend', '', 'This Lokali icon opens'));
    var choice = lsGet(ICON_CHOICE_KEY) === 'dash' ? 'dash' : 'take';
    var msg = mk('div', 'lok-set-phmsg'); msg.setAttribute('role', 'status'); msg.setAttribute('aria-live', 'polite');
    [['take', 'Take a payment'], ['dash', 'My dashboard']].forEach(function (o) {
      var lb = mk('label', 'lok-set-rad');
      var r = mk('input'); r.type = 'radio'; r.name = 'lok-icon-opens'; r.value = o[0]; r.checked = choice === o[0];
      lb.appendChild(r); lb.appendChild(mk('span', '', o[1]));
      r.addEventListener('change', function () {
        if (!r.checked) return;
        // Same two keys the branch's dashboard writes (writeIconFlag): this browser only.
        lsSet(ICON_CHOICE_KEY, o[0]);
        lsSet(ICON_ORDERS_KEY, o[0] === 'dash' ? 'dash' : '1');
        msg.textContent = 'Saved. Next time you tap this icon it opens ' + (o[0] === 'dash' ? 'your dashboard.' : 'Take a payment.');
      });
      fs.appendChild(lb);
    });
    fs.appendChild(msg);
    sec.appendChild(fs);
    var ua = navigator.userAgent || '';
    if (/iPhone|iPad|iPod/.test(ua)) {
      var btn = mk('button', 'lok-set-pinkrow'); btn.type = 'button'; btn.setAttribute('aria-expanded', 'false');
      btn.appendChild(mk('span', 'lok-set-pinkl', 'L')); btn.lastChild.setAttribute('aria-hidden', 'true');
      btn.appendChild(mk('b', '', 'Want two icons? Add a pink Lokali Pay icon'));
      var box = mk('div', 'lok-set-pinkbox'); box.hidden = true; box.id = 'lok-set-pinkbox';
      btn.setAttribute('aria-controls', box.id);
      box.appendChild(mk('p', '', 'Each icon remembers its own choice. Copy this link, open it in Safari, and follow the steps there. You’ll log in once in the new icon.'));
      var copy = mk('button', 'lok-set-btn', 'Copy link'); copy.type = 'button';
      box.appendChild(copy);
      btn.addEventListener('click', function () {
        var open = box.hidden; box.hidden = !open; btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      copy.addEventListener('click', function () {
        var link = location.origin + '/vendor-dashboard/dashboard?payicon=1';
        var done = function () { toast('success', 'Link copied. Open it in Safari.'); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, function () { window.prompt('Copy this link:', link); });
        else window.prompt('Copy this link:', link);
      });
      sec.appendChild(btn); sec.appendChild(box);
    } else if (/Android/.test(ua)) {
      sec.appendChild(mk('div', 'lok-set-sub', 'Tip: press and hold the Lokali icon to open either one.'));
    }
    return sec;
  }

  function regroup() {
    if ($('lok-set-css')) return;
    var sYou = sectionOf('settings-email'), sPlan = sectionOf('settings-current-plan'),
        sMail = sectionOf('toggle-notify-inquiry'), sStore = sectionOf('toggle-visibility-public'),
        sClose = sectionOf('settings-delete');
    if (!sYou || !sPlan || !sMail || !sStore || !sClose || !sYou.parentNode) return;
    var st = mk('style'); st.id = 'lok-set-css'; st.textContent = RG_CSS; document.head.appendChild(st);
    document.body.classList.add('lok-set-page');
    var form = sYou.parentNode;

    // Order. The Get Verified card is injected by the page embed right after the
    // plan section (it may land before or after this runs), so it follows it.
    form.insertBefore(sStore, sYou.nextSibling);
    form.insertBefore(sMail, sStore.nextSibling);
    form.insertBefore(sPlan, sMail.nextSibling);
    var verify = $('lok-verify-section');
    if (verify) form.insertBefore(verify, sPlan.nextSibling);
    // lokali-billing.js mounts the Spotlight card; keep it with the plan whichever
    // script ran first.
    var spot = $('lokali-spotlight');
    if (spot) form.insertBefore(spot, (verify || sPlan).nextSibling);
    // Other accounts (F 2026-12-04): the switch-to tools (#215/#217 another business,
    // #253 shopping as yourself) left the You section so 'storefront' means only
    // this business. Placed before Close; Verify and Spotlight stay with the plan.
    var sOther = mk('section', sYou.className.replace(/\blok-set-sec\b/, '').trim() + ' lok-set-other');
    // Same icon shape as the native headings (img.heading-icon.purple = the lavender tile).
    var swapIcon = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#6002EE" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3l4 4-4 4"/><path d="M3 7h18"/><path d="M7 21l-4-4 4-4"/><path d="M21 17H3"/></svg>');
    sOther.innerHTML = '<div class="form-heading-div"><img src="' + swapIcon + '" alt="" class="heading-icon purple"><div class="section-heading"></div></div>';
    form.insertBefore(sOther, sClose);
    sOther.appendChild(mk('div', 'lok-set-sub', 'Each one shows up in your menu, so you can switch without signing out.'));
    mountStorefrontsCard(sOther); // #215
    mountPersonalCard(sOther); // #253
    var hasOther = !!($('lok-sf') || $('lok-pl'));
    if (!hasOther) sOther.parentNode.removeChild(sOther);
    // This phone (drawing 8). Waits for the Lokali Pay icon work: see LOK_SET_THIS_PHONE.
    var sPhone = thisPhoneShown() ? buildThisPhone(sYou.className.replace(/\blok-set-sec\b/, '').trim()) : null;
    if (sPhone) form.insertBefore(sPhone, hasOther ? sOther : sClose);
    var secs = [[sYou, 'set-you', 'You'], [sStore, 'set-storefront', 'Your storefront'], [sMail, 'set-emails', 'Emails'],
                [sPlan, 'set-plan', 'Plan and billing']];
    if (sPhone) secs.push([sPhone, 'set-phone', 'This phone']);
    if (hasOther) secs.push([sOther, 'set-other', 'Other accounts']);
    secs.push([sClose, 'set-close', 'Close your account']);
    var jump = mk('nav', 'lok-set-jump'); jump.setAttribute('aria-label', 'Settings sections');
    secs.forEach(function (x) {
      if (!x[0].id) x[0].id = x[1];
      x[0].classList.add('lok-set-sec');
      setHeading(x[0], x[2]);
      var a = mk('a', '', x[2] === 'Close your account' ? 'Close account' : x[2]); a.href = '#' + x[0].id;
      jump.appendChild(a);
    });
    var formWrap = form.parentNode;
    if (formWrap && formWrap.parentNode) {
      // The list and the form share one grid: a row of buttons on a phone, a sticky
      // list on the left of a wide laptop.
      var grid = mk('div', 'lok-set-grid');
      formWrap.parentNode.insertBefore(grid, formWrap);
      grid.appendChild(jump); grid.appendChild(formWrap);
      mountJumpSpy(jump, secs.map(function (x) { return x[0]; }));
    }

    // Header: the Save button only ever saved the name; the name bar replaces it.
    var saveBtn = $('settings-save-btn'); if (saveBtn) saveBtn.style.display = 'none';
    var sub = document.querySelector('.div-block-45 .subheader');
    if (sub) sub.textContent = 'Your sign-in, your storefront, the emails we send, your plan and other accounts.';

    // You
    var acctType = $('settings-account-type'); if (acctType && acctType.parentNode) acctType.parentNode.style.display = 'none';
    var ce = document.querySelector('#settings-change-email .text-link'); if (ce) ce.textContent = 'Change email';
    var cp = $('settings-change-password');
    if (cp) {
      // F 2026-09-20: this row is where a vendor adds or removes a way in (set a
      // password on a Google account, connect or disconnect Google), not only
      // where they change a password. The panel itself lives in lokali-auth.js.
      var cpt = cp.querySelector('.text-link'); if (cpt) cpt.textContent = 'Manage sign-in';
      var pwd = cp.parentNode ? cp.parentNode.querySelector('.settings-lokali-text') : null;
      if (pwd) pwd.textContent = 'Password, Google, or both. Add or remove a way to sign in.';
      var pwBlock = cp.closest ? cp.closest('.div-block-157') : null;
      var pwHead = pwBlock ? pwBlock.querySelector('.settings-header') : null;
      // Sibling labels (FIRST NAME, EMAIL) are TYPED in capitals in Webflow, not CSS-uppercased.
      if (pwHead && !pwHead.children.length) pwHead.textContent = 'How you sign in';
    }
    // The redraw has no capitals: the labels typed in capitals in Webflow read as sentences.
    var CAPS = { 'FIRST NAME': 'First name', 'LAST NAME': 'Last name', 'EMAIL': 'Email', 'CURRENT PLAN': 'Current plan', 'BILLING': 'Card and invoices' };
    Array.prototype.forEach.call(form.querySelectorAll('.settings-header'), function (h) {
      if (h.children.length) return;
      var raw = String(h.textContent || '').replace(/\u00a0/g, ' ').trim(); // Webflow types some with no-break spaces
      if (CAPS[raw]) h.textContent = CAPS[raw];
    });
    var bar = mk('div'); bar.id = 'lok-set-namebar';
    bar.appendChild(mk('span', '', 'You changed your name'));
    var acts = mk('span');
    var discard = mk('button', 'lok-set-btn quiet', 'Discard'); discard.type = 'button';
    var save = mk('button', 'lok-set-btn pri', 'Save'); save.type = 'button';
    acts.appendChild(discard); acts.appendChild(save); bar.appendChild(acts);
    form.appendChild(bar);
    nameInputs().forEach(function (inp) { if (inp) inp.addEventListener('input', syncNameBar); });
    save.addEventListener('click', function () { saveProfile(); });
    // Save-and-undo step 3 (F 2026-11-23 'Yes, start step 3'): the name saves when
    // you leave the box; the 'You changed your name · Save' bar no longer shows.
    bar.style.setProperty('display', 'none', 'important');
    nameInputs().forEach(function (inp) {
      if (!inp) return;
      inp.addEventListener('change', function () {
        var n = nameInputs();
        var changed = (n[0] && String(n[0].value || '').trim() !== String((_user && _user.first_name) || '')) ||
                      (n[1] && String(n[1].value || '').trim() !== String((_user && _user.last_name) || ''));
        if (!changed) return;
        _nameAutoEl = inp;
        saveProfile();
      });
    });
    discard.addEventListener('click', function () {
      var n = nameInputs();
      if (n[0]) n[0].value = (_user && _user.first_name) || '';
      if (n[1]) n[1].value = (_user && _user.last_name) || '';
      syncNameBar();
    });

    // Your storefront: the three ways to step back, lightest first. The first
    // two live on Availability and are linked, not moved.
    var firstRow = $('toggle-visibility-public'); firstRow = firstRow ? firstRow.parentNode : null;
    if (firstRow && firstRow.parentNode === sStore) {
      sStore.insertBefore(mk('div', 'lok-set-sub', 'Need a break? From lightest to heaviest. Nothing is ever deleted.'), firstRow);
      [['Not taking new clients', 'You stay listed and shoppers see you are full.'],
       ['Away', 'Shows the day you are back, then turns itself off.']].forEach(function (l) {
        var a = mk('a', 'lok-set-link'); a.href = '/vendor-dashboard/availability';
        var d = mk('div'); d.appendChild(mk('b', '', l[0])); d.appendChild(mk('span', '', l[1]));
        a.appendChild(d); a.appendChild(mk('i', '', 'On Availability'));
        sStore.insertBefore(a, firstRow);
      });
    }
    retitle('toggle-visibility-public', 'Show my storefront on Lokali', 'Off hides you from The Market and search, and your link shows a not available message.');
    // F 2026-12-04: reviews always show (the switch is gone; nobody had it off, checked
    // live: 0 of 2 vendor_preferences rows). The column and its save path stay.
    var revRow = $('toggle-visibility-reviews'); revRow = revRow ? revRow.parentNode : null;
    if (revRow) revRow.style.setProperty('display', 'none', 'important');
    // F 2026-12-04: the web address is about you, so it lives under You.
    var slug = $('lok-slug-section'); if (slug) sYou.appendChild(slug);
    // The Classic/Gallery look card is gone (F 2026-12-04): every storefront shows the
    // gallery layout since 2026-11-25 (lokali-storefront-look.js).

    // Emails: by who they are from, one pause switch at the end.
    retitle('toggle-notify-inquiry', 'A customer sends you a message', 'Includes the reminder when a message is still waiting for a reply.');
    retitle('toggle-notify-review', 'Someone leaves a review', null);
    retitle('toggle-notify-announcements', 'Product news and tips', null);
    retitle('toggle-notify-promotional', 'Offers and spotlight openings', null);
    ['toggle-notify-circle', 'toggle-notify-letter'].forEach(function (id) {
      var i = toggleInput(id); if (i) i.setAttribute('role', 'switch');
    });
    function rowOf(id) { var t = $(id); return t && t.parentNode && t.parentNode.parentNode === sMail ? t.parentNode : null; }
    function put(node) { if (node) sMail.appendChild(node); }
    put(mk('div', 'lok-set-grp', 'About your business'));
    put(rowOf('toggle-notify-inquiry')); put(rowOf('toggle-notify-review'));
    put(mk('div', 'lok-set-grp', 'From Lokali'));
    put(rowOf('toggle-notify-announcements')); put(rowOf('toggle-notify-circle'));
    put(rowOf('toggle-notify-letter')); put(rowOf('toggle-notify-promotional'));
    mountPauseRow(sMail);
    Array.prototype.forEach.call(document.querySelectorAll('.lok-set-sec label.lk-toggle input'), savedChip);

    // On Free, populate() adds a 'Pro & Featured' pill that links to pricing; the
    // native 'Pro & Featured only' badge beside it said the same thing twice.
    Array.prototype.forEach.call(document.querySelectorAll('.lok-pro-pill'), function (pill) {
      var r = pill.closest ? pill.closest('.div-block-160, .div-block-163') : null;
      var badge = r ? r.querySelector('.plan-badge') : null;
      if (badge) badge.style.display = 'none';
    });

    // Plan and billing
    // #230: 'Change plan' (lokali-billing.js refines it to 'Upgrade' on Free and
    // adds the plan sentence + a Downgrade to Free link once billing is known).
    var vp = document.querySelector('#settings-view-plans .text-link'); if (vp) vp.textContent = 'Change plan';
    // Free: the plan row is the page's one lavender block with the violet Upgrade (look only).
    sPlan.classList.toggle('lok-set-free', !isPro());
    var stripeLink = document.querySelector('.div-block-158.stripe a');
    // lokali-billing.js turns this row into "Set up billing" for a comped vendor
    // (data-lokali-setup-plan); leave its wording alone when it has.
    if (stripeLink && !stripeLink.hasAttribute('data-lokali-setup-plan')) {
      var sl = stripeLink.querySelector('.text-link') || stripeLink;
      sl.textContent = 'Manage card and invoices';
      if (!stripeLink.parentNode.querySelector('.lok-set-billnote')) {
        stripeLink.parentNode.insertBefore(mk('div', 'settings-lokali-text lok-set-billnote', 'Your card, invoices and receipts open in Stripe, our payment partner, on a secure page.'), stripeLink);
      }
    }
    var billBox = document.querySelector('.div-block-158.stripe');
    var billRow = billBox && billBox.parentNode !== sPlan ? billBox.parentNode : null;
    if (billRow && billRow.classList) billRow.classList.add('lok-set-billrow');

    // Close your account: the gentle option first, and a true delete sentence
    // (the route deletes at once; nobody at Lokali reviews it).
    var del = $('settings-delete');
    var delRow = del ? del.parentNode : null;
    if (delRow && delRow.parentNode === sClose) {
      var br = mk('div', 'lok-set-break');
      var bt = mk('div');
      var t1 = mk('b'); t1.id = 'lok-set-break-title';
      var t2 = mk('span'); t2.id = 'lok-set-break-desc';
      bt.appendChild(t1); bt.appendChild(t2);
      var hide = mk('button', 'lok-set-btn'); hide.type = 'button'; hide.id = 'lok-set-hide';
      br.appendChild(bt); br.appendChild(hide);
      sClose.insertBefore(br, delRow);
      hide.addEventListener('click', function () {
        var live = !(_vendor && _vendor.is_active === false);
        setListingVisible(!live, toggleInput('toggle-visibility-public'));
      });
      syncBreakRow();
      var dd = delRow.querySelector('.settings-lokali-text');
      if (dd) dd.textContent = 'Removes your storefront, your listings and your sign-in right away, and cancels any subscription. This cannot be undone.';
    }
  }

  var _nameAutoEl = null;
  function nameNote(inp, ok, text) {
    if (!inp || !inp.parentNode) return;
    var n = inp.parentNode.querySelector(':scope > .lok-autosave-note');
    if (!n) { n = mk('div', 'lok-autosave-note'); inp.parentNode.insertBefore(n, inp.nextSibling); }
    n.style.cssText = 'font:600 12px/1.4 ' + FONT + ';margin:4px 0 2px;color:' + (ok ? '#17634A' : '#B0006A') + ';';
    n.textContent = ok ? '\u2713 Saved' : text;
    clearTimeout(n._t);
    if (ok) n._t = setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 2600);
  }
  function saveProfile() {
    var autoEl = _nameAutoEl; _nameAutoEl = null;
    var fn = inputOf(firstEl(['settings-first-name', 'First-Name-Input']));
    var ln = inputOf(firstEl(['settings-last-name', 'Last-Name-Input']));
    // A missing or blank input stays out of the payload — sending '' would
    // wipe the stored name on every save.
    var payload = {};
    var fnVal = fn ? String(fn.value || '').trim() : '';
    var lnVal = ln ? String(ln.value || '').trim() : '';
    if (fnVal) payload.first_name = fnVal;
    if (lnVal) payload.last_name = lnVal;
    // A blanked field keeps its saved value — SAY so instead of silently
    // no-oping (both blank) or claiming a clean save (one blank).
    var kept = (fn && !fnVal) || (ln && !lnVal);
    if (!fnVal && !lnVal) {
      toast('error', 'Name fields can’t be blank, so your saved name was kept.');
      if (fn && _user.first_name) fn.value = _user.first_name;
      if (ln && _user.last_name) ln.value = _user.last_name;
      return;
    }
    var btn = $('settings-save-btn');
    if (btn) btn.setAttribute('disabled', 'disabled');
    window.LokaliAPI.auth.updateProfile(payload).then(function (res) {
      if (res.error) { toast('error', res.error || 'Could not save. Please try again.'); return; }
      var u = (res.data && res.data.value) || res.data || {};
      if (u.first_name != null) _user.first_name = u.first_name;
      if (u.last_name != null) _user.last_name = u.last_name;
      if (kept) {
        if (fn && !fnVal && _user.first_name) fn.value = _user.first_name;
        if (ln && !lnVal && _user.last_name) ln.value = _user.last_name;
      }
      if (autoEl && !kept) nameNote(autoEl, true);
      else toast('success', kept ? 'Saved. Blank fields kept their previous value.' : 'Name saved.');
      syncNameBar();
    }).catch(function () {
      toast('error', 'We couldn\u2019t reach Lokali, so nothing changed. Check your connection and try again.');
    }).then(function () { if (btn) btn.removeAttribute('disabled'); });
  }

  function setListingVisible(visible, visInput) {
    var fn = visible ? window.LokaliAPI.vendors.reactivate : window.LokaliAPI.vendors.deactivate;
    if (!fn) { toast('error', 'That button isn\u2019t working right now. Refresh the page and try again.'); return; }
    fn().then(function (res) {
      if (res.error) {
        toast('error', res.error || 'Could not update visibility.');
        if (visInput) visInput.checked = !visible; // revert
        return;
      }
      if (_vendor) _vendor.is_active = visible;
      if (visInput) visInput.checked = visible;
      flashSaved(visInput);
      syncBreakRow();
      if (!visible && window.LokaliUndo) {
        window.LokaliUndo.show({ text: 'Storefront hidden. Nothing was deleted.', onUndo: function () { setListingVisible(true, visInput); } });
      } else {
        toast('success', visible ? 'Your storefront is live.' : 'Your storefront is hidden. Nothing was deleted.');
      }
    }).catch(function () {
      toast('error', 'We couldn\u2019t reach Lokali, so nothing changed. Check your connection and try again.');
      if (visInput) visInput.checked = !visible;
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
