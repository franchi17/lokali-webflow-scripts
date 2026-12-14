/*
  Lokali — Vendor Profile page logic (/vendor-dashboard/profile)
  Hosted version of the former inline "profile-page-body-embed.html" paste.
  Ships via jsDelivr from lokali-webflow-scripts; load with ONE tag on the
  profile page AFTER the sitewide bundle:
    lokali-api-client.js → lokali-clerk-auth.js → lokali-dashboard.js
  Contains (in order): injected page styles (field colors + service-area toggle pills),
  LokaliPhoneInput, LokaliProfilePage. No markup needed in the page beyond the
  existing form elements/IDs.
*/
(function () {
  function injectStyle(id, css) {
    if (document.getElementById(id)) return;
    var s = document.createElement("style");
    s.id = id;
    s.textContent = css;
    document.head.appendChild(s);
  }
  injectStyle("lokali-profile-field-colors", "  .w-input, .w-select, .lokali-phone-number, #textarea-description {\n    color: #45415A;\n  }\n  .w-input::placeholder, .w-select::placeholder,\n  .lokali-phone-number::placeholder, #textarea-description::placeholder {\n    color: #8A84A3;\n  }");
  // Feedback 2026-08-13 (Francesca, mobile pass): the Designer's .div-block-128
  // is column+center+margin-left:40px, which reads as "the logo is right-aligned"
  // on a phone -> make it a row (logo left, upload button right); the Webflow
  // .grid keeps two ~120px columns at phone widths -> single column; and the
  // page's inherited 26px line-height is too airy on 13-14px description text.
  injectStyle("lokali-profile-mobile-polish",
    "  @media (max-width: 991px) {\n" +
    "    .div-block-128 {\n" +
    "      flex-flow: row !important;\n" +
    "      align-items: center !important;\n" +
    "      justify-content: space-between !important;\n" +
    "      margin-left: 0 !important;\n" +
    "      width: 100%;\n" +
    "      gap: 12px;\n" +
    "    }\n" +
    "    .div-block-128 .image-placeholder { margin: 0 !important; }\n" +
    "  }\n" +
    "  @media (max-width: 767px) {\n" +
    "    /* Webflow's .grid is grid-auto-flow:column — items spawn IMPLICIT side\n" +
    "       columns, so grid-template-columns alone can't collapse it. */\n" +
    "    #wf-form-Business-Profile .w-layout-grid.grid {\n" +
    "      grid-template-columns: 1fr !important;\n" +
    "      grid-auto-flow: row !important;\n" +
    "    }\n" +
    "  }\n" +
    "  .subheader { line-height: 1.5 !important; }\n" +
    "  #wf-form-Business-Profile .input-heading { line-height: 1.5; }\n" +
    "  /* breathing room under the phone input and between the contact checkboxes */\n" +
    "  #wf-form-Business-Profile .lokali-phone { margin-bottom: 12px; }\n" +
    "  #wf-form-Business-Profile .checkbox-form { margin-bottom: 9px; }");
  injectStyle("lokali-locations-ui-style", "  .location-multi {\n    font-family: \"Plus Jakarta Sans\", system-ui, -apple-system, sans-serif;\n    background: #EEE6FD;\n    padding: 12px 14px;\n    border-radius: 8px;\n    box-sizing: border-box;\n  }\n  .location-hint {\n    font-size: 14px;\n    color: #45415A;\n    margin: 0 0 10px;\n    line-height: 1.4;\n  }\n  .location-pills {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 8px;\n  }\n  .location-pill {\n    font-family: inherit;\n    -webkit-appearance: none;\n    appearance: none;\n    display: inline-flex;\n    align-items: center;\n    gap: 7px;\n    background: #fff;\n    color: #45415A;\n    border: 1px solid #E7E1F3;\n    border-radius: 999px;\n    padding: 8px 14px;\n    font-size: 14px;\n    line-height: 1.3;\n    cursor: pointer;\n    user-select: none;\n    transition: background .12s, border-color .12s, color .12s;\n  }\n  .location-pill:hover {\n    border-color: #45415A;\n    color: #45415A;\n  }\n  .location-pill.is-on {\n    background: #9478DC;\n    border-color: #9478DC;\n    color: #fff;\n    font-weight: 600;\n  }\n  .location-pill.is-on:hover {\n    background: #45415A;\n    border-color: #45415A;\n    color: #fff;\n  }\n  .location-pill .lp-g {\n    font-weight: 700;\n    font-size: 14px;\n    line-height: 1;\n  }\n  .location-count {\n    font-size: 12px;line-height:1.45;\n    color: #6E6A85;\n    margin: 10px 0 0;\n  }\n  .category-pills {\n    font-family: \"Plus Jakarta Sans\", system-ui, -apple-system, sans-serif;\n    background: #EEE6FD;\n    padding: 12px 14px;\n    border-radius: 8px;\n    box-sizing: border-box;\n  }\n  .category-hint {\n    font-size: 14px;\n    color: #45415A;\n    margin: 0 0 10px;\n    line-height: 1.4;\n  }\n  .category-pill-row {\n    display: flex;\n    flex-wrap: wrap;\n    gap: 8px;\n  }\n  .category-pill {\n    font-family: inherit;\n    -webkit-appearance: none;\n    appearance: none;\n    display: inline-flex;\n    align-items: center;\n    gap: 8px;\n    background: #fff;\n    color: #45415A;\n    border: 1px solid #E7E1F3;\n    border-radius: 999px;\n    padding: 8px 14px;\n    font-size: 14px;\n    line-height: 1.3;\n    cursor: pointer;\n    user-select: none;\n    transition: background .12s, border-color .12s, color .12s;\n  }\n  .category-pill:hover {\n    border-color: #45415A;\n    color: #45415A;\n  }\n  .category-pill.is-on {\n    background: #9478DC;\n    border-color: #9478DC;\n    color: #fff;\n    font-weight: 600;\n  }\n  .category-pill .cp-ic {\n    width: 16px;\n    height: 16px;\n    flex-shrink: 0;\n    background-color: currentColor;\n    -webkit-mask-position: center;\n    -webkit-mask-repeat: no-repeat;\n    -webkit-mask-size: contain;\n    mask-position: center;\n    mask-repeat: no-repeat;\n    mask-size: contain;\n  }");
})();


var LokaliPhoneInput = (function () {
  'use strict';

  // Countries offered by the dial-code select. `nat` = the national digit
  // counts accepted for that country (an array: Brazilian mobiles are 11
  // digits, its landlines 10). US is first, so it stays the default and
  // nothing changes for the vendors who just type ten digits.
  //
  // WHY THE SELECT EXISTS (2026-08-15): a bare 10-digit national number is
  // ambiguous between the US and Mexico — both are 10 digits — so the old
  // "10 digits => +1" rule silently rewrote Woodlands vendors' Mexican
  // WhatsApp numbers into US numbers, breaking every wa.me/sms:/tel: link
  // built from them. Digits alone cannot resolve it; the vendor has to tell
  // us which country. Hence the select. (Read-side heals in vendor-listing's
  // normPhone / browse's phoneDigits are UNCHANGED — see the #103 canon note
  // in getNumber below.)
  var COUNTRIES = [
    { iso: 'US', name: 'United States', dial: '1',   nat: [10] },
    // 11 = the legacy WhatsApp mobile form '+52 1 NNNNNNNNNN'. WhatsApp
    // dropped the extra 1 in 2019 but plenty of saved contacts still carry it,
    // so accept both rather than pushing those numbers into 'Other'.
    { iso: 'MX', name: 'Mexico',        dial: '52',  nat: [10, 11] },
    { iso: 'CA', name: 'Canada',        dial: '1',   nat: [10] },
    { iso: 'AR', name: 'Argentina',     dial: '54',  nat: [10] },
    { iso: 'BR', name: 'Brazil',        dial: '55',  nat: [10, 11] },
    { iso: 'CL', name: 'Chile',         dial: '56',  nat: [9] },
    { iso: 'CO', name: 'Colombia',      dial: '57',  nat: [10] },
    { iso: 'CR', name: 'Costa Rica',    dial: '506', nat: [8] },
    { iso: 'EC', name: 'Ecuador',       dial: '593', nat: [9] },
    { iso: 'SV', name: 'El Salvador',   dial: '503', nat: [8] },
    { iso: 'GT', name: 'Guatemala',     dial: '502', nat: [8] },
    { iso: 'HN', name: 'Honduras',      dial: '504', nat: [8] },
    { iso: 'NI', name: 'Nicaragua',     dial: '505', nat: [8] },
    { iso: 'PE', name: 'Peru',          dial: '51',  nat: [9] },
    { iso: 'ES', name: 'Spain',         dial: '34',  nat: [9] },
    { iso: 'VE', name: 'Venezuela',     dial: '58',  nat: [10] }
  ];

  // Longest dial code first, so '+502' is never mis-read as '+5'.
  var BY_DIAL_LEN = COUNTRIES.slice().sort(function (a, b) {
    return b.dial.length - a.dial.length;
  });

  function digitsOnly(value) {
    return (value || '').replace(/\D/g, '');
  }

  function byIso(iso) {
    for (var i = 0; i < COUNTRIES.length; i++) {
      if (COUNTRIES[i].iso === iso) return COUNTRIES[i];
    }
    return null;
  }

  function fits(country, nationalLen) {
    for (var i = 0; i < country.nat.length; i++) {
      if (country.nat[i] === nationalLen) return true;
    }
    return false;
  }

  // Split a stored E.164 digit string into { iso, national }. Matching is by
  // dial code AND exact total length, which is what keeps +1 and +52 apart:
  // a US number is 1 + 10 = 11 digits and always starts '1'; a Mexican one is
  // 52 + 10 = 12 and always starts '52'. Returns null when nothing matches —
  // the caller then keeps the number whole rather than losing digits to a
  // guess.
  function splitE164(d) {
    for (var i = 0; i < BY_DIAL_LEN.length; i++) {
      var c = BY_DIAL_LEN[i];
      if (d.indexOf(c.dial) === 0 && fits(c, d.length - c.dial.length)) {
        return { iso: c.iso, national: d.slice(c.dial.length) };
      }
    }
    return null;
  }

  function injectStyle() {
    if (document.getElementById('lokali-phone-input-css')) return;
    var s = document.createElement('style');
    s.id = 'lokali-phone-input-css';
    // Self-contained on purpose: lokali-phone-input.css is delivered by a
    // Webflow page tag, so the widget cannot assume it is present. Both carry
    // identical rules, so load order does not matter.
    s.textContent =
      '.lokali-phone{display:flex;gap:8px;align-items:stretch;width:100%;max-width:100%;box-sizing:border-box;}' +
      '.lokali-phone-country{flex:0 0 auto;width:190px;max-width:48%;padding:8px 28px 8px 10px;' +
        'border:1px solid #ccc;border-radius:4px;background-color:#fff;color:#45415A;' +
        'font-family:"Plus Jakarta Sans",system-ui,-apple-system,sans-serif;font-size:14px;' +
        'box-sizing:border-box;cursor:pointer;-webkit-appearance:none;appearance:none;' +
        'background-image:url("data:image/svg+xml;charset=utf-8,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'12\' height=\'8\' viewBox=\'0 0 12 8\'%3E%3Cpath fill=\'none\' stroke=\'%235A5570\' stroke-width=\'1.6\' stroke-linecap=\'round\' stroke-linejoin=\'round\' d=\'M1 1.5 6 6.5 11 1.5\'/%3E%3C/svg%3E");' +
        'background-repeat:no-repeat;background-position:right 10px center;}' +
      '.lokali-phone-country:focus{outline:none;border-color:#9478DC;box-shadow:0 0 0 3px rgba(96,2,238,.15);}' +
      '.lokali-phone-number{flex:1 1 auto;min-width:0;display:block;width:auto;max-width:100%;' +
        'padding:8px 12px;border:1px solid #ccc;border-radius:4px;' +
        'font-family:"Plus Jakarta Sans",system-ui,-apple-system,sans-serif;font-size:14px;' +
        'box-sizing:border-box;}' +
      '.lokali-phone-number:focus{outline:none;border-color:#9478DC;box-shadow:0 0 0 3px rgba(96,2,238,.15);}' +
      /* iOS zoom floor: inputs stay >=16px below the tablet breakpoint */
      '@media (max-width:991px){.lokali-phone-country,.lokali-phone-number{font-size:16px;}' +
        '.lokali-phone-country{width:156px;}}';
    document.head.appendChild(s);
  }

  function create(containerOrInputId) {
    var el;
    if (typeof containerOrInputId === 'string') {
      el = document.getElementById(containerOrInputId) || document.querySelector('[data-lokali-phone]');
    } else {
      el = containerOrInputId;
    }
    if (!el) return null;

    injectStyle();

    var existingInput = el.tagName === 'INPUT' ? el : el.querySelector('input');
    var parent = existingInput ? existingInput.parentNode : el;
    var placeholder = existingInput ? (existingInput.getAttribute('placeholder') || '') : '';
    var preferredId = (existingInput && existingInput.id) ? existingInput.id : 'input-phone';

    var wrapper = document.createElement('div');
    wrapper.className = 'lokali-phone';

    var select = document.createElement('select');
    select.className = 'lokali-phone-country';
    select.setAttribute('aria-label', 'Country dialling code');
    var i, opt;
    for (i = 0; i < COUNTRIES.length; i++) {
      opt = document.createElement('option');
      opt.value = COUNTRIES[i].iso;
      opt.textContent = COUNTRIES[i].name + ' (+' + COUNTRIES[i].dial + ')';
      select.appendChild(opt);
    }
    // Escape hatch: any country not listed above is still storable — the
    // vendor types the full +number and we keep it verbatim.
    opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'Other (type +code)';
    select.appendChild(opt);

    var input = document.createElement('input');
    input.type = 'tel';
    input.className = 'lokali-phone-number';
    input.id = preferredId;
    input.setAttribute('inputmode', 'tel');
    input.setAttribute('autocomplete', 'tel');
    if (existingInput && existingInput.name) input.name = existingInput.name;

    if (el && el.tagName !== 'INPUT' && el.id) {
      el.removeAttribute('id');
    }

    wrapper.appendChild(select);
    wrapper.appendChild(input);

    if (existingInput && existingInput.parentNode) {
      existingInput.parentNode.replaceChild(wrapper, existingInput);
    } else {
      parent.innerHTML = '';
      parent.appendChild(wrapper);
    }

    function currentCountry() {
      return select.value ? byIso(select.value) : null;
    }

    // The hint has to track the country: '415 555 0123' is actively misleading
    // once the vendor has picked Mexico.
    function syncPlaceholder() {
      var c = currentCountry();
      if (!c) { input.setAttribute('placeholder', '+34 600 000 000'); return; }
      if (c.dial === '1') { input.setAttribute('placeholder', '415 555 0123'); return; }
      var n = c.nat[0], parts = [], k;
      for (k = 0; k < n; k += 3) parts.push(new Array(Math.min(3, n - k) + 1).join('0'));
      input.setAttribute('placeholder', parts.join(' '));
    }
    if (placeholder) input.setAttribute('placeholder', placeholder);
    else syncPlaceholder();
    select.addEventListener('change', function () {
      if (!placeholder) syncPlaceholder();
    });

    function getNumber() {
      var raw = String(input.value || '').trim();
      var d = digitsOnly(raw);
      if (!d) return '';
      // #103 CANON — DO NOT REGRESS: a leading '+' followed by exactly 10
      // digits is a NANP national number, not a country code. The pre-#103
      // widget stored '+' + the raw 10 national digits, and US vendors type
      // '+' out of habit. Heal 10-digit first, THEN trust the '+'.
      if (raw.charAt(0) === '+') {
        return (d.length === 10) ? '+1' + d : '+' + d;
      }
      var c = currentCountry();
      if (!c) return '+' + d;
      // Tolerate the dial code typed into the field without a '+'
      // (e.g. Mexico selected and "525512345678" pasted in).
      if (d.indexOf(c.dial) === 0 && fits(c, d.length - c.dial.length)) return '+' + d;
      return '+' + c.dial + d;
    }

    function setNumber(e164) {
      var d = digitsOnly(e164);
      if (!d) { select.value = 'US'; input.value = ''; if (!placeholder) syncPlaceholder(); return; }
      // Legacy heal (#103 canon): pre-E.164 rows stored '+' + the raw 10
      // national digits, so a bare 10-digit value is ALWAYS NANP.
      if (d.length === 10) {
        select.value = 'US';
        input.value = d;
        if (!placeholder) syncPlaceholder();
        return;
      }
      var parts = splitE164(d);
      if (parts) {
        select.value = parts.iso;
        input.value = parts.national;
      } else {
        // Unknown dial code — show it whole so no digits are lost, and let
        // getNumber() round-trip it verbatim via the '+' branch.
        select.value = '';
        input.value = '+' + d;
      }
      if (!placeholder) syncPlaceholder();
    }

    function isValidNumber() {
      var raw = String(input.value || '').trim();
      var d = digitsOnly(raw);
      if (!d) return true;                                  // empty = optional
      if (raw.charAt(0) === '+') return d.length >= 10 && d.length <= 15;
      var c = currentCountry();
      if (!c) return d.length >= 10 && d.length <= 15;
      // The national number, or the same number with its dial code typed in.
      return fits(c, d.length) ||
             (d.indexOf(c.dial) === 0 && fits(c, d.length - c.dial.length));
    }

    return {
      getNumber: getNumber,
      setNumber: setNumber,
      isValidNumber: isValidNumber,
      input: input,
      select: select
    };
  }

  return { create: create, COUNTRIES: COUNTRIES };
})();

var LokaliProfilePage = (function () {
  'use strict';

  // Debug-gated logger: these traces dump vendor data (name, tagline, photo URL,
  // save payloads). Silent in production; set window.LOKALI_DEBUG = true to enable.
  function _dbg() {
    if (window.LOKALI_DEBUG && window.console && console.log) {
      console.log.apply(console, arguments);
    }
  }

  var SAVE_BTN   = 'profile-save-btn';
  var SAVE_BTN_BOTTOM = 'profile-save-btn-bottom';
  var SUCCESS_ID = 'profile-save-success';
  var ERROR_ID   = 'profile-save-error';

  function _getSuccessEl() {
    return document.getElementById(SUCCESS_ID) || document.querySelector('[data-lokali-profile-success]');
  }
  function _getErrorEl() {
    return document.getElementById(ERROR_ID) || document.querySelector('[data-lokali-profile-error]');
  }

  var _vendor = null;
  var _categories = null;
  var _locations = null;
  var _selectedLocationIds = [];
  var _locationPillsEl = null;
  var _locationCountEl = null;
  var _phone  = null;
  var _uploadedProfilePhotoUrl = null;

  function _getProfilePhotoPreviewEl() {
    var el = document.getElementById('profile-photo-preview') || document.getElementById('vendor-profile-photo-preview') || document.querySelector('[data-lokali-profile-photo-preview]');
    if (!el) return null;
    if (el.tagName === 'IMG') return el;
    return el.querySelector('img') || el;
  }

  function _showToast(type, message) {
    if (typeof document === 'undefined') return;
    var existing = document.getElementById('lokali-profile-toast');
    var el = existing || document.createElement('div');
    if (!existing) {
      el.id = 'lokali-profile-toast';
      el.style.position = 'fixed';
      el.style.top = '24px';
      el.style.left = '50%';
      el.style.transform = 'translateX(-50%)';
      el.style.zIndex = '9999';
      el.style.padding = '12px 20px';
      el.style.borderRadius = '999px';
      el.style.boxShadow = '0 8px 20px rgba(15, 23, 42, 0.2)';
      el.style.fontSize = '14px';
      el.style.fontWeight = '500';
      el.style.color = '#ffffff';
      el.style.display = 'none';
      el.style.maxWidth = '90vw';
      el.style.textAlign = 'center';
      document.body.appendChild(el);
    }
    if (type === 'success') {
      el.style.background = '#17634A';
    } else {
      el.style.background = '#B0006A';
    }
    el.textContent = message || '';
    el.style.display = 'block';
    clearTimeout(el._lokaliTimer);
    el._lokaliTimer = setTimeout(function () {
      el.style.display = 'none';
    }, 5000);
  }

  function _profilePhotoDisplayUrl(url) {
    if (!url || typeof url !== 'string') return url;
    var s = url.trim();
    // Block javascript:/data: schemes, protocol-relative //host, breakout chars.
    if (!s || /[\s"'<>`\\]/.test(s) || /^(?:javascript|data|vbscript):/i.test(s)) return '';
    if (s.indexOf('http://') === 0 || s.indexOf('https://') === 0) return s;
    if (s.indexOf('//') === 0) return '';
    // A leading-slash relative path is a legacy Xano-era /vault upload that can
    // no longer resolve (XANO-DECOMM 2026-07-24) — show no photo rather than a
    // broken-host URL. Live rows store full Supabase/Webflow-CDN URLs (above).
    if (s.indexOf('/') === 0) return '';
    return s;
  }

  function _setProfilePhotoPreviewSrc(src) {
    var el = document.getElementById('profile-photo-preview') || document.getElementById('vendor-profile-photo-preview') || document.querySelector('[data-lokali-profile-photo-preview]');
    if (!el || !src || !String(src).trim()) return;
    src = _profilePhotoDisplayUrl(src);
    var img = el.tagName === 'IMG' ? el : el.querySelector('img');
    if (img) {
      img.src = src;
      img.style.display = '';
      img.removeAttribute('hidden');
    }

    if (!img && el.style) {
      el.style.backgroundImage = 'url(' + encodeURI(src) + ')';
      el.style.backgroundSize = 'cover';
      el.style.backgroundPosition = 'center';
      el.style.minHeight = el.style.minHeight || '120px';
      el.style.display = el.style.display || 'block';
    }
    if (String(src).indexOf('blob:') !== 0 && document.getElementById('lok-logo-row') && typeof _renderLogoRow === 'function') _renderLogoRow();
  }

  function init() {
    _dbg('[ProfilePage] init() called');
    _dbg('[ProfilePage] LokaliAPI available:', !!window.LokaliAPI);
    _dbg('[ProfilePage] LokaliDashboard available:', !!window.LokaliDashboard);
    _dbg('[ProfilePage] Token:', window.LokaliAPI && window.LokaliAPI.getToken ? (window.LokaliAPI.getToken() ? 'present' : 'MISSING') : 'N/A');
    if (!window.LokaliDashboard.requireAuth()) {
      console.warn('[ProfilePage] Auth failed — redirecting to login');
      return;
    }
    window.LokaliDashboard.preventFormSubmit();
    _removeHtml5RequiredFromForm();
    window.LokaliDashboard.disableButton(SAVE_BTN, true);
    _initPhoneField();
    loadData()
      .then(function () {
        _dbg('[ProfilePage] loadData succeeded, _vendor:', JSON.stringify(_vendor).substring(0, 200));
        _dbg('[ProfilePage] business_name:', _vendor && _vendor.business_name);
        _dbg('[ProfilePage] Element #business-name:', document.getElementById('business-name'));
        populateUI();
        _dbg('[ProfilePage] populateUI done, #business-name value:', (document.getElementById('business-name') || {}).value);
        bindEvents();
        try { _injectAddressInfo(); } catch (e0) {}
        try { _fixHintWords(); } catch (e0b) {}
        setTimeout(function () {
          populateUI();
          _dbg('[ProfilePage] 2nd populateUI done, #business-name value:', (document.getElementById('business-name') || {}).value);
          if (typeof window.initLokaliAutocomplete === 'function') window.initLokaliAutocomplete();
        }, 800);
        if (typeof window.initLokaliAutocomplete === 'function') {
          window.initLokaliAutocomplete();
        }
        window.LokaliDashboard.disableButton(SAVE_BTN, false);
      })
      .catch(function (err) {
        console.error('[ProfilePage] init error:', err);
        window.LokaliDashboard.showError(ERROR_ID);
        window.LokaliDashboard.disableButton(SAVE_BTN, false);
      });
  }

  function _removeHtml5RequiredFromForm() {
    var form = document.querySelector('.w-form form') || document.querySelector('form');
    if (!form) return;
    var inputs = form.querySelectorAll('input[required], textarea[required], select[required]');
    for (var i = 0; i < inputs.length; i++) inputs[i].removeAttribute('required');
  }

  function _initPhoneField() {
    if (typeof window.LokaliPhoneInput === 'undefined') {
      console.warn('[ProfilePage] LokaliPhoneInput not available');
      return;
    }
    _phone = window.LokaliPhoneInput.create('input-phone') || window.LokaliPhoneInput.create('phone');
    if (!_phone) {
      console.warn('[ProfilePage] no element found for #input-phone, #phone, or [data-lokali-phone]');
    }
  }

  function loadData() {
    return Promise.all([
      window.LokaliAPI.vendors.me(),
      window.LokaliAPI.data.categories(),
      window.LokaliAPI.data.locations(),
      // The portfolio cap is plan-derived, and the card bakes it into its copy
      // at injection time — so it has to be known before populateUI() runs.
      // getMyBilling is memoized per page load, so this costs nothing.
      (window.LokaliAPI.plans && window.LokaliAPI.plans.getMyBilling)
        ? window.LokaliAPI.plans.getMyBilling()
        : Promise.resolve(null)
    ]).then(function (results) {
      var vendorRes = results[0];
      var categoriesRes = results[1];
      var locationsRes = results[2];
      var billingRes = results[3];

      // Only trust billing when the call actually succeeded, then cache it for
      // the session: on a transient failure we reuse the last-known-good cap so
      // a hiccup can't lock a paying vendor's gallery mid-session. With no good
      // response at all we fall through to locked, which is correct for free
      // vendors and self-heals for paid ones on the next load. (Same reasoning
      // as the services/products PLAN_CACHE_KEY guard.)
      if (billingRes && !billingRes.error && billingRes.data && billingRes.data.features) {
        var pfCap = billingRes.data.features.max_vendor_photos;
        if (typeof pfCap === 'number' && pfCap >= 0) {
          _PF_MAX = pfCap;
          try { sessionStorage.setItem(_PF_CACHE_KEY, String(pfCap)); } catch (e) {}
        }
      }
      if (_PF_MAX == null) {
        var pfCached = null;
        try { pfCached = sessionStorage.getItem(_PF_CACHE_KEY); } catch (e) {}
        _PF_MAX = pfCached != null ? Number(pfCached) : 0;
      }

      if (vendorRes.error) {
        var errMsg = String(vendorRes.error || '');
        var status = vendorRes.status;
        if (status === 401 || /expired|invalid.*token|unauthorized/i.test(errMsg)) {
          if (window.LokaliAPI && window.LokaliAPI.auth && typeof window.LokaliAPI.auth.clearToken === 'function') {
            window.LokaliAPI.auth.clearToken();
          }
          window.location.href = '/login';
          return new Promise(function () {});
        }
        return Promise.reject(new Error(vendorRes.error));
      }

      var raw = vendorRes.data || {};
      if (Array.isArray(raw) && raw.length > 0) _vendor = raw[0];
      else if (raw && raw.vendor && typeof raw.vendor === 'object') _vendor = raw.vendor;
      else _vendor = raw && typeof raw === 'object' ? raw : {};

      if (!categoriesRes.error && categoriesRes.data != null) {
        var raw = categoriesRes.data;
        _categories = Array.isArray(raw) ? raw : (raw.records || raw.items || raw.data || raw.categories || raw.response || []);
      } else {
        _categories = [];
      }

      if (!locationsRes.error && locationsRes.data != null) {
        _locations = _parseLocationsArray(locationsRes.data);
      } else {
        _locations = [];
      }

      _selectedLocationIds = [];
      if (_vendor && _vendor.locations_id != null) {
        var raw = Array.isArray(_vendor.locations_id) ? _vendor.locations_id : [_vendor.locations_id];
        raw.forEach(function (id) {
          var n = parseInt(id, 10);
          if (!isNaN(n)) _selectedLocationIds.push(n);
        });
      }
    });
  }

  function _v(key) {
    if (!_vendor) return '';
    var keys = Array.prototype.slice.call(arguments);
    for (var i = 0; i < keys.length; i++) {
      var v = _vendor[keys[i]];
      if (v != null && v !== '') return v;
    }
    return '';
  }

  function _setTextValueAnyId(ids, value) {
    var str = value != null ? String(value) : '';
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (!el) continue;
      var input = (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') ? el : (el.querySelector && (el.querySelector('input') || el.querySelector('textarea')));
      if (input) {
        input.value = str;
        // Notify native listeners (e.g. Webflow's character counter) that the
        // value changed — programmatic `.value =` doesn't fire input on its own.
        try { input.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
        return;
      }
    }
  }

  function _getValueByAnyId(ids) {
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (!el) continue;
      var input = (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') ? el : (el.querySelector && (el.querySelector('input') || el.querySelector('textarea')));
      if (input && input.value != null) return String(input.value).trim();
    }
    return '';
  }

  // The Webflow form has no native inputs for payment handles, so we build a
  // "Payment Links" card that matches the other form sections (Business
  // Information / About Your Business) and drop it in right below the card that
  // holds the website/Instagram links. Idempotent.
  var _PAY_FIELDS = [
    { id: 'input-venmo',         label: 'Venmo username',      ph: 'For example, your-venmo-name (no @)' },
    { id: 'input-cashapp',       label: 'Cash App $Cashtag',   ph: 'For example, yourcashtag (no $)' },
    { id: 'input-paypal',        label: 'PayPal.Me',           ph: 'For example, yourpaypalname' },
    { id: 'input-zelle',         label: 'Zelle (email or U.S. mobile)', ph: 'For example, you@business.com' },
    { id: 'input-otherpay-url',  label: 'Other payment link',  ph: 'https://…' },
    { id: 'input-otherpay-label', label: 'Label for the link (optional)', ph: 'For example, Buy Me a Coffee' }
  ];
  // Font Awesome "dollar-sign" glyph as inline SVG — FA isn't loaded on the page,
  // and the other card icons are purple PNGs. Fill #6002EE (sampled from the
  // live .heading-icon) so it matches their colour exactly; the .heading-icon
  // class gives it the same size + purple badge as the others.
  var _PAY_ICON = '<svg class="heading-icon purple" width="25" height="25" viewBox="0 0 640 640" fill="#6002EE" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M296 88C296 74.7 306.7 64 320 64C333.3 64 344 74.7 344 88L344 128L400 128C417.7 128 432 142.3 432 160C432 177.7 417.7 192 400 192L285.1 192C260.2 192 240 212.2 240 237.1C240 259.6 256.5 278.6 278.7 281.8L370.3 294.9C424.1 302.6 464 348.6 464 402.9C464 463.2 415.1 512 354.9 512L344 512L344 552C344 565.3 333.3 576 320 576C306.7 576 296 565.3 296 552L296 512L224 512C206.3 512 192 497.7 192 480C192 462.3 206.3 448 224 448L354.9 448C379.8 448 400 427.8 400 402.9C400 380.4 383.5 361.4 361.3 358.2L269.7 345.1C215.9 337.5 176 291.4 176 237.1C176 176.9 224.9 128 285.1 128L296 128L296 88z"/></svg>';
  var _PAY_FIELDS_ON_PROFILE = false; // 2026-12-04: the boxes live on the Payments page now
  function _injectPaymentFields() {
    if (document.getElementById('lok-pay-card')) return; // already injected
    var anchor = document.getElementById('input-instagram') || document.getElementById('website');
    if (!anchor) return;
    var anchorSection = anchor.closest && (anchor.closest('section') || anchor.closest('.section-12'));
    if (!anchorSection || !anchorSection.parentNode) return;

    var section = document.createElement('section');
    section.className = 'section-12';
    section.id = 'lok-pay-card';

    var head = document.createElement('div');
    head.className = 'form-heading-div';
    head.innerHTML = _PAY_ICON + '<div class="section-heading">Payments</div>';
    section.appendChild(head);

    var grid = document.createElement('div');
    grid.className = 'w-layout-grid grid';
    var col = document.createElement('div');
    col.className = 'div-block-47';

    // Payments page 2026-12-04 (F: "I want the payments tab ... to go live"):
    // the Venmo / Cash App / Zelle boxes and card payments moved to
    // /vendor-dashboard/payments (lokali-payments-page.js). This card stays as a
    // signpost (the side column, section chips and checkup still count it), and
    // with no inputs here _getPayload() sends the six payment keys as undefined,
    // so a Profile save can never blank links saved on the Payments page.
    var sub = document.createElement('div');
    sub.className = 'input-heading';
    sub.textContent = 'Your Venmo, Cash App and Zelle links and card payments on Lokali now have their own page.';
    sub.style.fontWeight = '400';
    sub.style.marginBottom = '10px';
    col.appendChild(sub);
    var go = document.createElement('a');
    go.href = '/vendor-dashboard/payments';
    go.textContent = 'Open Payments';
    go.style.cssText = 'display:inline-flex;align-items:center;min-height:44px;padding:0 20px;border-radius:11px;background:#9478DC;color:#fff;font:600 16px "Plus Jakarta Sans",sans-serif;text-decoration:none;align-self:flex-start;';
    col.appendChild(go);

    if (_PAY_FIELDS_ON_PROFILE) _PAY_FIELDS.forEach(function (f) {
      var h = document.createElement('div');
      h.className = 'input-heading';
      h.textContent = f.label;
      var inp = document.createElement('input');
      inp.className = 'input-field w-input';
      inp.setAttribute('maxlength', '256');
      inp.type = 'text';
      inp.id = f.id;
      inp.placeholder = f.ph;
      inp.autocomplete = 'off';
      col.appendChild(h);
      col.appendChild(inp);
    });
    grid.appendChild(col);
    section.appendChild(grid);

    if (anchorSection.nextSibling) anchorSection.parentNode.insertBefore(section, anchorSection.nextSibling);
    else anchorSection.parentNode.appendChild(section);
  }

  // ---- Shared listing-photo picker (F 2026-09-13: "for the market card
  // section, it goes on forever") -------------------------------------------
  // One overlay dialog for both cards. The inline strips stay short; the full
  // set (every service/product/gallery photo, hundreds after a spreadsheet
  // import) lives in here, scrollable, thumbnails lazy-loaded. Single-select
  // (Market card pin) or multi-select with a cap (portfolio). Escape / overlay
  // click cancel; focus returns to the opener.
  var _PP_AUTO = '__lok_auto__';
  function _openPhotoPicker(o) {
    var prev = document.activeElement;
    var overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:9990;background:rgba(69,65,90,.45);display:flex;align-items:center;justify-content:center;padding:20px;';
    overlay.setAttribute('data-lk-ai-skip', '');
    var card = document.createElement('div');
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-labelledby', 'lok-pp-title');
    card.style.cssText = 'background:#fff;border-radius:14px;max-width:820px;width:100%;max-height:88vh;display:flex;flex-direction:column;padding:20px;box-sizing:border-box;font-family:"Plus Jakarta Sans",system-ui,sans-serif;box-shadow:0 12px 40px rgba(51,37,78,.28);';
    var head = document.createElement('div');
    head.style.cssText = 'display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:12px;';
    var ht = document.createElement('div');
    var h = document.createElement('div'); h.id = 'lok-pp-title'; h.style.cssText = 'font-size:19px;font-weight:800;color:#45415A;'; h.textContent = o.title || 'Choose a photo';
    var sub = document.createElement('div'); sub.style.cssText = 'font-size:14px;color:#6E6A85;line-height:1.5;margin-top:3px;'; sub.textContent = o.sub || '';
    ht.appendChild(h); ht.appendChild(sub);
    var count = document.createElement('div'); count.style.cssText = 'font-size:14px;line-height:1.45;font-weight:600;color:#6E6A85;white-space:nowrap;padding-top:3px;';
    head.appendChild(ht); head.appendChild(count);
    var body = document.createElement('div');
    body.style.cssText = 'flex:1 1 auto;min-height:0;overflow:auto;border:1px solid #E7E1F3;border-radius:10px;padding:10px;display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px;align-content:start;';
    var foot = document.createElement('div');
    foot.style.cssText = 'display:flex;gap:10px;justify-content:flex-end;margin-top:14px;';
    var btnBase = 'display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border-radius:10px;font-family:inherit;font-size:14px;font-weight:600;cursor:pointer;';
    var cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = 'Cancel';
    cancel.style.cssText = btnBase + 'border:1px solid #E7E1F3;background:#fff;color:#45415A;';
    var go = document.createElement('button'); go.type = 'button';
    go.style.cssText = btnBase + 'border:1px solid #9478DC;background:#9478DC;color:#fff;'; // v7: no violet button on this page
    foot.appendChild(cancel); foot.appendChild(go);
    card.appendChild(head); card.appendChild(body); card.appendChild(foot); overlay.appendChild(card);
    var picked = []; if (o.selectedUrl) picked.push(o.selectedUrl);
    var max = o.multi ? (o.max > 0 ? o.max : Infinity) : 1;
    // v7 (F 2026-12-07): o.auto = label of a first "Automatic" tile (its value is
    // _PP_AUTO); o.instant = a tap picks and closes, no confirm button.
    if (o.instant) { go.style.display = 'none'; cancel.textContent = 'Close'; count.style.display = 'none'; }
    if (o.auto) {
      var ab = document.createElement('button'); ab.type = 'button'; ab.dataset.url = _PP_AUTO;
      ab.style.cssText = 'position:relative;height:84px;padding:6px;border-radius:10px;overflow:hidden;cursor:pointer;background:#E6EFFB;border:2px solid #E7E1F3;font:700 12px/1.3 "Plus Jakarta Sans",sans-serif;color:#1D4E9E;text-align:center;';
      ab.appendChild(document.createTextNode(o.auto));
      var ack = document.createElement('span');
      ack.style.cssText = 'position:absolute;top:6px;right:6px;width:20px;height:20px;border-radius:50%;background:#9478DC;color:#fff;display:none;align-items:center;justify-content:center;font:700 12px "Plus Jakarta Sans",sans-serif;';
      ack.textContent = '\u2713';
      ab.appendChild(ack);
      ab.addEventListener('click', function () {
        picked = [_PP_AUTO]; paint();
        if (o.instant) { close(); o.onConfirm([_PP_AUTO]); }
      });
      body.appendChild(ab);
    }
    function paint() {
      var n = picked.length;
      count.textContent = o.multi ? (n + ' selected' + (isFinite(max) ? ' of ' + max : '')) : (n ? '1 selected' : 'Pick one');
      go.textContent = typeof o.confirmLabel === 'function' ? o.confirmLabel(n) : (o.confirmLabel || 'Use photo');
      go.disabled = !n; go.style.opacity = n ? '1' : '.55';
      Array.prototype.forEach.call(body.children, function (b) {
        var on = picked.indexOf(b.dataset.url) !== -1;
        b.style.borderColor = on ? '#9478DC' : '#E7E1F3';
        b.style.boxShadow = on ? '0 0 0 3px #EEE6FD' : 'none';
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.lastChild.style.display = on ? 'flex' : 'none';
      });
    }
    (o.cands || []).forEach(function (c) {
      var b = document.createElement('button'); b.type = 'button'; b.dataset.url = c.url;
      b.style.cssText = 'position:relative;height:84px;padding:0;border-radius:10px;overflow:hidden;cursor:pointer;background:#EEE6FD;border:2px solid #E7E1F3;';
      b.setAttribute('aria-label', 'Photo ' + (body.children.length + (o.auto ? 0 : 1)));
      var img = document.createElement('img'); img.src = c.url; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
      if (typeof c.fx === 'number' && typeof c.fy === 'number') img.style.objectPosition = c.fx + '% ' + c.fy + '%';
      img.addEventListener('error', function () { if (b.parentNode) body.removeChild(b); });
      var check = document.createElement('span');
      check.style.cssText = 'position:absolute;top:6px;right:6px;width:20px;height:20px;border-radius:50%;background:#9478DC;color:#fff;display:none;align-items:center;justify-content:center;font:700 12px "Plus Jakarta Sans",sans-serif;';
      check.textContent = '\u2713';
      b.appendChild(img); b.appendChild(check);
      b.addEventListener('click', function () {
        var i = picked.indexOf(c.url);
        if (i !== -1) picked.splice(i, 1);
        else if (o.multi) { if (picked.length >= max) { _showToast('error', 'You can add ' + max + ' more to your cover photos.'); return; } picked.push(c.url); }
        else picked = [c.url];
        paint();
        if (o.instant && !o.multi) { close(); o.onConfirm([c.url]); }
      });
      body.appendChild(b);
    });
    function close() { document.removeEventListener('keydown', onKey); if (overlay.parentNode) overlay.parentNode.removeChild(overlay); try { if (prev && prev.focus) prev.focus(); } catch (e) {} }
    function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); close(); } }
    document.addEventListener('keydown', onKey);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    cancel.addEventListener('click', close);
    go.addEventListener('click', function () { if (!picked.length) return; var out = picked.slice(); close(); o.onConfirm(out); });
    document.body.appendChild(overlay);
    paint();
    setTimeout(function () { try { (body.firstChild || cancel).focus(); } catch (e) {} }, 0);
  }

  // ---- Market card photo picker (card redesign follow-up, 2026-08-29) -----
  // One compact card, zero standing preview: a thumbnail strip of the vendor's
  // EXISTING photos (portfolio + listing images, via the adapter's
  // coverCandidates — the same chain the Market card resolves) plus an
  // "Automatic" tile. Clicking saves instantly (photo model, like uploads),
  // writing vendors.card_photo_url (patch_card_photo.sql). Focal points are
  // NOT edited here — the card reuses the chosen photo's own drag-to-reposition.
  var _CARDPHOTO_ICON = '<svg class="heading-icon purple" width="25" height="25" viewBox="0 0 640 640" fill="#6002EE" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M64 160C64 124.7 92.7 96 128 96L512 96C547.3 96 576 124.7 576 160L576 480C576 515.3 547.3 544 512 544L128 544C92.7 544 64 515.3 64 480L64 160zM128 160L128 352L512 352L512 160L128 160zM128 416L128 480L328 480L328 416L128 416zM392 416L392 480L512 480L512 416L392 416zM224 208A44 44 0 1 1 224 296A44 44 0 1 1 224 208z"/></svg>';
  var _cardPhotoCands = null;   // [{url, fx, fy}] once loaded
  var _cardPhotoSaving = false;
  function _cardPhotoPinned() { return (_vendor && _vendor.card_photo_url) || null; }
  function _injectCardPhotoCard() {
    if (document.getElementById('lok-card-photo')) return;
    if (!_vendor || _vendor.id == null) return;
    var api = window.LokaliAPI && window.LokaliAPI.vendors;
    if (!api || typeof api.coverCandidates !== 'function') return; // stale cached adapter — feature simply absent
    var mk = _mkCard('lok-card-photo', _CARDPHOTO_ICON, 'Your card in The Market',
      'How you show up when neighbors browse. It fills itself in.');
    var strip = document.createElement('div');
    strip.id = 'lok-card-photo-strip';
    strip.setAttribute('data-lk-ai-skip', ''); // a picker: the label lives on the photo's own row
    strip.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;margin-top:4px;';
    mk.col.appendChild(strip);
    var hint = document.createElement('div');
    hint.style.cssText = 'font-size:12px;color:#6E6A85;margin-top:10px;line-height:1.5;';
    hint.textContent = 'The card shows a wide crop of the photo. To change what part shows, or to mark a photo \u201cMade with AI\u201d, do it where you uploaded the photo. The card follows.';
    mk.col.appendChild(hint);
    var pf = document.getElementById('lok-portfolio-card');
    var pay = document.getElementById('lok-pay-card');
    if (pf && pf.parentNode) pf.parentNode.insertBefore(mk.section, pf.nextSibling);
    else if (pay && pay.parentNode) pay.parentNode.insertBefore(mk.section, pay);
    else return;
    api.coverCandidates(_vendor.id).then(function (out) {
      if (!out || out.error || !out.data) { _renderCardPhotoStrip(); return; }
      // Dedupe by URL (a photo can theoretically appear in two legs).
      var seen = {}, list = [];
      (out.data.candidates || []).forEach(function (c) {
        if (c && c.url && !seen[c.url]) { seen[c.url] = true; list.push(c); }
      });
      _cardPhotoCands = list;
      // The pin from the adapter is fresher than the cached _vendor row.
      if (out.data.pinned && _vendor) _vendor.card_photo_url = out.data.pinned;
      _renderCardPhotoStrip();
    }).catch(function () { _renderCardPhotoStrip(); });
  }
  // v7: hoisted out of _renderCardPhotoStrip unchanged, so the "Change" picker
  // on the card row saves through the very same call.
  function _cardPhotoChoose(url) {
    if (_cardPhotoSaving) return;
    _cardPhotoSaving = true;
    var S = window.LokaliSupabaseAPI;
    S.vendors.updateProfile(_vendor.id, { card_photo_url: url }).then(function (res) {
      _cardPhotoSaving = false;
      if (res && res.error) { _showToast('error', 'Could not save your card photo. Please try again.'); return; }
      _vendor.card_photo_url = url;
      _showToast('success', url ? 'Card photo updated.' : 'Card photo set to automatic.');
      _renderCardPhotoStrip();
    }).catch(function () {
      _cardPhotoSaving = false;
      _showToast('error', 'Could not save your card photo. Please try again.');
    });
  }
  function _renderCardPhotoStrip() {
    try { _v7Sync(); } catch (e7) {} // v7: the card preview and the "Card photo" row follow
    var strip = document.getElementById('lok-card-photo-strip');
    if (!strip) return;
    strip.innerHTML = '';
    var cands = _cardPhotoCands || [];
    if (!cands.length) {
      var none = document.createElement('div');
      none.style.cssText = 'font-size:14px;color:#6E6A85;line-height:1.5;';
      none.textContent = 'Add a cover photo, or a photo on a service or product, and you can pick your card photo here.';
      strip.appendChild(none);
      return;
    }
    var pinned = _cardPhotoPinned();
    // A pin whose photo no longer exists behaves as Automatic (same rule the card uses).
    var pinValid = false;
    for (var i = 0; i < cands.length; i++) { if (cands[i].url === pinned) { pinValid = true; break; } }
    function tile(selected) {
      var b = document.createElement('button');
      b.type = 'button';
      b.style.cssText = 'position:relative;width:124px;height:80px;padding:0;border-radius:10px;overflow:hidden;cursor:pointer;background:#F6F4FA;border:2px solid ' + (selected ? '#9478DC' : '#E7E1F3') + ';' + (selected ? 'box-shadow:0 0 0 3px rgba(96,2,238,.15);' : '');
      return b;
    }
    var choose = _cardPhotoChoose;
    // Automatic tile first — the Market-card gradient with a label.
    var auto = tile(!pinValid);
    auto.setAttribute('aria-label', 'Automatic (first cover photo)');
    auto.style.background = 'linear-gradient(135deg,#EEE6FD 0%,#E6EFFB 55%,#E6EFFB 100%)';
    var al = document.createElement('span');
    al.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:600 12px "Plus Jakarta Sans",sans-serif;color:#45415A;';
    al.textContent = 'Automatic';
    auto.appendChild(al);
    auto.addEventListener('click', function () { if (_cardPhotoPinned()) choose(null); });
    strip.appendChild(auto);
    // Inline: the current pick first, then the first few candidates. The rest
    // (hundreds after an import) open in the picker dialog — the card used to
    // list every photo and "went on forever" (F 2026-09-13).
    var CARD_INLINE = 7;
    var shown = [];
    if (pinValid) cands.forEach(function (c) { if (c.url === pinned) shown.push(c); });
    cands.forEach(function (c) { if (shown.length < CARD_INLINE && shown.indexOf(c) === -1) shown.push(c); });
    shown.forEach(function (c) {
      var selected = pinValid && c.url === pinned;
      var b = tile(selected);
      b.setAttribute('aria-label', selected ? 'Current card photo' : 'Use this photo on your card in The Market');
      var img = document.createElement('img');
      img.src = c.url; img.alt = '';
      img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
      if (typeof c.fx === 'number' && typeof c.fy === 'number') img.style.objectPosition = c.fx + '% ' + c.fy + '%';
      img.addEventListener('error', function () { if (b.parentNode) strip.removeChild(b); });
      b.appendChild(img);
      if (selected) {
        var check = document.createElement('span');
        check.style.cssText = 'position:absolute;top:6px;right:6px;width:20px;height:20px;border-radius:50%;background:#9478DC;color:#fff;display:flex;align-items:center;justify-content:center;font:700 12px "Plus Jakarta Sans",sans-serif;';
        check.textContent = '✓';
        b.appendChild(check);
      }
      b.addEventListener('click', function () { if (!selected) choose(c.url); });
      strip.appendChild(b);
    });
    if (cands.length > shown.length) {
      var more = tile(false);
      more.setAttribute('aria-label', 'Show all ' + cands.length + ' photos');
      more.style.background = '#F6F4FA';
      var ml = document.createElement('span');
      ml.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font:600 12px/1.3 "Plus Jakarta Sans",sans-serif;color:#45415A;text-align:center;padding:6px;';
      ml.textContent = 'Show all ' + cands.length + ' photos';
      more.appendChild(ml);
      more.addEventListener('click', function () {
        _openPhotoPicker({
          title: 'Photo on your Market card',
          sub: 'Every one of your cover photos and listing photos. Shoppers see a wide crop of it on your card.',
          cands: cands, multi: false, selectedUrl: pinValid ? pinned : null,
          confirmLabel: 'Use this photo',
          onConfirm: function (urls) { if (urls[0] && urls[0] !== _cardPhotoPinned()) choose(urls[0]); }
        });
      });
      strip.appendChild(more);
    }
  }

  // ---- unsaved-changes guard ----------------------------------------------
  // Portfolio photos and photo uploads persist INSTANTLY, but every text
  // field/checkbox needs the SAVE button — an easy trap (typed a bio, uploaded
  // photos, left the page: photos kept, bio silently lost — hit 2026-07-19).
  // Warn before leaving with unsaved edits.
  var _dirty = false;
  var _populating = false;
  function _bindDirtyGuard() {
    if (window.__lokDirtyGuard) return;
    window.__lokDirtyGuard = true;
    function mark(e) {
      if (_populating) return;
      var t = e.target;
      if (!t || t.type === 'file') return; // file pickers auto-save (photos)
      var tag = t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') _dirty = true;
    }
    document.addEventListener('input', mark, true);
    document.addEventListener('change', mark, true);
    window.addEventListener('beforeunload', function (e) {
      if (!_dirty) return;
      e.preventDefault();
      e.returnValue = ''; // any truthy value triggers the browser's leave prompt
    });
  }

  // ---- #76 Meet the Vendor ("About you") + call checkbox + portfolio -------
  var _uploadedOwnerPhotoUrl = null;
  // FA circle-user, purple, matching the other card icons.
  var _MEET_ICON = '<svg class="heading-icon purple" width="25" height="25" viewBox="0 0 640 640" fill="#6002EE" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M320 64C178.6 64 64 178.6 64 320C64 461.4 178.6 576 320 576C461.4 576 576 461.4 576 320C576 178.6 461.4 64 320 64zM320 128C363.1 128 398 162.9 398 206C398 249.1 363.1 284 320 284C276.9 284 242 249.1 242 206C242 162.9 276.9 128 320 128zM320 512C264.3 512 214.3 488.3 179.3 450.5C190.5 400.6 235.1 364 288 364L352 364C404.9 364 449.5 400.6 460.7 450.5C425.7 488.3 375.7 512 320 512z"/></svg>';
  var _PF_ICON = '<svg class="heading-icon purple" width="25" height="25" viewBox="0 0 640 640" fill="#6002EE" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M96 128C78.3 128 64 142.3 64 160L64 480C64 497.7 78.3 512 96 512L544 512C561.7 512 576 497.7 576 480L576 160C576 142.3 561.7 128 544 128L96 128zM128 192L512 192L512 380L420 288C407.5 275.5 387.2 275.5 374.7 288L272 390.6L233.4 352C220.9 339.5 200.6 339.5 188.1 352L128 412.1L128 192zM208 224A40 40 0 1 1 208 304A40 40 0 1 1 208 224z"/></svg>';

  function _mkCard(id, iconHtml, title, subText) {
    var section = document.createElement('section');
    section.className = 'section-12';
    section.id = id;
    var head = document.createElement('div');
    head.className = 'form-heading-div';
    head.innerHTML = iconHtml + '<div class="section-heading">' + title + '</div>';
    section.appendChild(head);
    var grid = document.createElement('div');
    grid.className = 'w-layout-grid grid';
    var col = document.createElement('div');
    col.className = 'div-block-47';
    if (subText) {
      var sub = document.createElement('div');
      sub.className = 'input-heading';
      sub.textContent = subText;
      sub.style.fontWeight = '400';
      sub.style.opacity = '.7';
      sub.style.marginBottom = '6px';
      sub.style.lineHeight = '1.5';
      col.appendChild(sub);
    }
    grid.appendChild(col);
    section.appendChild(grid);
    return { section: section, col: col };
  }
  function _mkLabeledInput(col, id, label, ph, textarea) {
    var h = document.createElement('div');
    h.className = 'input-heading';
    h.textContent = label;
    var inp = document.createElement(textarea ? 'textarea' : 'input');
    inp.className = textarea ? 'input-field text-area w-input' : 'input-field w-input';
    if (!textarea) { inp.type = 'text'; inp.setAttribute('maxlength', '256'); }
    else { inp.setAttribute('maxlength', '1200'); inp.rows = 4; }
    inp.id = id;
    inp.placeholder = ph;
    inp.autocomplete = 'off';
    col.appendChild(h);
    col.appendChild(inp);
    return inp;
  }

  // On-brand pill button for injected upload actions (the Webflow w-button
  // renders as the default blue box — never use it for injected UI).
  var _BRAND_BTN_CSS = 'display:inline-block;background:#fff;border:1px solid #E7E1F3;color:#45415A;border-radius:10px;padding:10px 16px;font:600 14px "Plus Jakarta Sans",sans-serif;cursor:pointer;text-decoration:none;transition:background .12s,border-color .12s;';
  function _brandBtn(label) {
    var a = document.createElement('a');
    a.href = '#';
    a.textContent = label;
    a.style.cssText = _BRAND_BTN_CSS;
    a.addEventListener('mouseenter', function () { a.style.background = '#EEE6FD'; a.style.borderColor = '#9478DC'; });
    a.addEventListener('mouseleave', function () { a.style.background = '#fff'; a.style.borderColor = '#E7E1F3'; });
    return a;
  }

  // Feedback 2026-08-13 (Francesca): an explicit ✕ so mobile readers can
  // dismiss a popover when done (tap-outside still works too). Standalone so
  // panels whose content gets rebuilt (_polishLogoSection) can re-add it.
  function _popCloseX(pop) {
    var b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', 'Close');
    b.textContent = '✕';
    b.style.cssText = 'position:absolute;top:8px;right:8px;width:22px;height:22px;border:none;background:transparent;color:#6E6A85;font-size:12px;cursor:pointer;padding:0;line-height:1;font-family:inherit;';
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); pop.style.display = 'none'; });
    pop.appendChild(b);
  }

  // Circled glyph ("i" / "?") in brand violet — hover or click opens a small
  // popover. popHtml is STATIC markup only (never user data).
  function _infoPopover(glyph, ariaLabel, popHtml) {
    var wrap = document.createElement('span');
    wrap.className = 'lok-info-wrap';
    wrap.style.cssText = 'position:relative;display:inline-flex;align-items:center;margin-left:8px;vertical-align:middle;';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', ariaLabel);
    btn.style.cssText = 'width:22px;height:22px;border-radius:50%;border:1.5px solid #9478DC;background:#fff;color:#45415A;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;font-family:"Plus Jakarta Sans",sans-serif;font-weight:700;font-size:12px;line-height:1;';
    btn.textContent = glyph;
    var pop = document.createElement('div');
    pop.style.cssText = 'position:absolute;top:calc(100% + 8px);left:50%;transform:translateX(-50%);z-index:60;width:min(250px,calc(100vw - 32px));background:#fff;border:1px solid #E7E1F3;border-radius:12px;box-shadow:0 10px 30px rgba(26,24,41,.15);padding:14px 30px 14px 14px;display:none;font-family:"Plus Jakarta Sans",sans-serif;text-align:left;text-transform:none;';
    pop.innerHTML = popHtml;
    _popCloseX(pop);
    wrap.appendChild(btn);
    wrap.appendChild(pop);
    var over = false;
    function showPop(on) {
      pop.style.display = on ? 'block' : 'none';
      if (!on) return;
      // Clamp inside the viewport — centered under an icon near the right
      // edge, the panel otherwise hangs off-screen on phones. showPop owns
      // positioning: reset to centered, measure, then shift into frame.
      pop.style.left = '50%';
      pop.style.transform = 'translateX(-50%)';
      var r = pop.getBoundingClientRect();
      var pad = 12;
      var shift = 0;
      if (r.right > window.innerWidth - pad) shift = (window.innerWidth - pad) - r.right;
      else if (r.left < pad) shift = pad - r.left;
      if (shift) pop.style.transform = 'translateX(calc(-50% + ' + Math.round(shift) + 'px))';
    }
    wrap.addEventListener('mouseenter', function () { over = true; showPop(true); });
    wrap.addEventListener('mouseleave', function () { over = false; setTimeout(function () { if (!over) showPop(false); }, 150); });
    btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); showPop(pop.style.display === 'none'); });
    document.addEventListener('click', function (e) { if (!wrap.contains(e.target)) showPop(false); });
    return wrap;
  }
  function _photoInfoIcon() {
    return _infoPopover('i', 'Photo guidelines',
      '<div style="font-weight:700;font-size:14px;line-height:1.45;color:#45415A;margin-bottom:6px;">Photo guidelines</div>' +
      '<div style="font-size:12px;color:#6E6A85;line-height:1.6;">JPG, PNG or WEBP &middot; under 5&nbsp;MB<br>Square, at least 500&nbsp;px (1000&times;1000 ideal)<br>Bright and clear, no text overlays</div>' +
      '<a href="/vendor-resources/profile-photo-guide" target="_blank" rel="noopener" style="display:inline-block;margin-top:8px;font-weight:700;font-size:12px;line-height:1.45;color:#45415A;text-decoration:none;">Read the full guide &rarr;</a>');
  }

  // "Public Email" -> "Business Email" + circled-? explaining where messages
  // land (backed by patch_notify_business_email.sql: inquiry/review emails go
  // here when filled, login email otherwise).
  function _polishEmailField() {
    var input = document.getElementById('input-contact-email') || document.getElementById('contact-email') ||
                document.getElementById('contact_email') || document.getElementById('public_email');
    if (!input) return;
    var h = input.previousElementSibling;
    if (h && /public\s*email|business\s*email/i.test(h.textContent || '') && !h.querySelector('.lok-info-wrap')) {
      h.textContent = 'Business Email';
      h.style.display = 'flex';
      h.style.alignItems = 'center';
      h.appendChild(_infoPopover('?', 'About Business Email',
        '<div style="font-weight:700;font-size:14px;line-height:1.45;color:#45415A;margin-bottom:6px;">Business Email</div>' +
        '<div style="font-size:12px;color:#6E6A85;line-height:1.6;">Every message a customer sends from the <b>&ldquo;Send a message&rdquo;</b> button on your page is emailed here (and it’s also saved in your Leads). Leave it empty and messages go to your login email instead.</div>'));
    }
  }

  // Rename the Webflow "Profile photo" section to "Upload your logo" and give
  // it the guidelines info icon (Francesca 2026-07-18: the round image on the
  // public page is the business logo; the personal photo lives in Meet the
  // Vendor below). 2026-07-18 follow-up: the page's big inline guide card
  // (.photo-tip-card) MOVES INTO the popover — same look, no page space; a
  // "Read the full guide" link is appended under it. Click works on mobile.

  // ---- Focal point for the logo and the owner photo (F 2026-11-21) ---------
  // "Center photo" opens the shared LokaliFocusPicker; Save writes the two
  // percent columns straight away (like photo uploads, no SAVE needed).
  // kind: 'logo' -> profile_focus_x/y, 'owner' -> owner_focus_x/y.
  function _focusKeys(kind) { return kind === 'owner' ? ['owner_focus_x', 'owner_focus_y'] : ['profile_focus_x', 'profile_focus_y']; }
  function _focusPreviewEl(kind) { return kind === 'owner' ? document.getElementById('lok-owner-photo-preview') : (document.getElementById('lok-logo-thumb') || _getProfilePhotoPreviewEl()); }
  function _focusUrl(kind) {
    if (kind === 'owner') return _profilePhotoDisplayUrl((_uploadedOwnerPhotoUrl != null ? _uploadedOwnerPhotoUrl : (_vendor && _vendor.owner_photo)) || '');
    return _profilePhotoDisplayUrl(_uploadedProfilePhotoUrl || (_vendor && (_vendor.profile_photo || _vendor.profilePhoto)) || '');
  }
  function _paintFocus(kind) {
    var k = _focusKeys(kind), el = _focusPreviewEl(kind);
    if (!el || el.tagName !== 'IMG') return;
    var x = _vendor ? _vendor[k[0]] : null, y = _vendor ? _vendor[k[1]] : null;
    el.style.objectFit = 'cover';
    el.style.objectPosition = (x != null && y != null) ? (x + '% ' + y + '%') : 'center';
  }
  function _saveFocus(kind, x, y) {
    var S = window.LokaliSupabaseAPI, k = _focusKeys(kind);
    if (!S || !S.vendors || !S.vendors.updateProfile || !_vendor || _vendor.id == null) return Promise.resolve(false);
    var f = {}; f[k[0]] = x; f[k[1]] = y;
    return Promise.resolve(S.vendors.updateProfile(_vendor.id, f)).then(function (res) {
      if (!res || res.error) return false;
      _vendor[k[0]] = x; _vendor[k[1]] = y;
      _paintFocus(kind);
      return true;
    }, function () { return false; });
  }
  // A new photo starts centered again: the old point belonged to the old photo.
  function _resetFocus(kind) {
    var k = _focusKeys(kind);
    if (!_vendor || (_vendor[k[0]] == null && _vendor[k[1]] == null)) { _paintFocus(kind); return; }
    _saveFocus(kind, null, null);
  }
  // F 2026-12-02: the "Center photo" bubble is gone; both pictures now sit in a
  // photo row and you drag inside the picture to center it.
  function _ensureCenterBtn(kind) {
    if (kind === 'owner') _renderOwnerRow(); else _renderLogoRow();
  }

  // ---- Photo rows on the profile page (F 2026-12-02: "make the ai label tick box
  // and remove and replace the same for all images"; drawing
  // docs/design/storefront-photos-2026-12). Same row as the listing forms: the
  // picture on the left, every choice a labeled 44px button, nothing on top of
  // the picture. lokali-ai-info.js fills each [data-lk-ai-row]'s
  // [data-lk-ai-slot] with the "Made with AI" tick box; pickers and crop
  // previews carry [data-lk-ai-skip] and get nothing.
  var _PR_CSS =
    '.lok-pr-head{font-size:12px;line-height:1.45;color:#6E6A85;margin:0 0 10px;white-space:normal}' +
    '.lok-pr-list{display:flex;flex-direction:column;gap:10px;font-family:"Plus Jakarta Sans",system-ui,sans-serif;white-space:normal;margin:8px 0 12px}' +
    '.lok-pr{border:1px solid #E7E1F3;border-radius:14px;padding:10px;display:grid;grid-template-columns:84px minmax(0,1fr);gap:10px;background:#fff;max-width:560px;box-sizing:border-box}' +
    '.lok-pr.lok-pr-mvon{grid-template-columns:84px minmax(0,1fr) 44px}' +
    '.lok-pr-th{width:84px;height:84px;border-radius:10px;overflow:hidden;background:#F6F4FA;position:relative}' +
    '.lok-pr-th.lok-pr-round{border-radius:50%}' +
    '.lok-pr-th img{width:100%;height:100%;object-fit:cover;display:block}' +
    '.lok-pr-th.lok-pr-drag img{touch-action:none;cursor:grab}' +
    '.lok-pr-play{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:22px;text-shadow:0 1px 6px rgba(0,0,0,.5)}' +
    '.lok-pr-top{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;min-height:24px}' +
    '.lok-pr-nm{font-size:14px;font-weight:700;color:#45415A}' +
    '.lok-pr-pill{font-size:12px;font-weight:700;color:#45415A;background:#EEE6FD;border-radius:999px;padding:3px 8px;white-space:nowrap}' +
    '.lok-pr-hint{font-size:12px;line-height:1.4;color:#6E6A85;margin-top:4px}' +
    '.lok-pr-link{border:0;background:none;color:#45415A;font:700 14px/1.2 "Plus Jakarta Sans",system-ui,sans-serif;padding:12px 6px;margin:-12px -6px;cursor:pointer;min-height:44px}' +
    '.lok-pr-link:focus-visible,.lok-pr button:focus-visible{outline:3px solid #9478DC;outline-offset:2px}' +
    '.lok-pr-shape{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;align-items:center}' +
    '.lok-pr-shape span{font-size:12px;color:#6E6A85;margin-right:2px}' +
    '.lok-pr-shape button{min-height:36px;border-radius:999px;border:1px solid #E7E1F3;background:#fff;color:#45415A;font:700 12px "Plus Jakarta Sans",system-ui,sans-serif;padding:0 12px;cursor:pointer}' +
    '.lok-pr-shape button[aria-pressed="true"]{background:#9478DC;border-color:#9478DC;color:#fff}' +
    '.lok-pr-mv{display:flex;flex-direction:column;gap:6px}' +
    '.lok-pr-mv button{width:44px;height:40px;border-radius:10px;border:1px solid #E7E1F3;background:#fff;color:#45415A;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0}' +
    '.lok-pr-mv button:disabled{color:#B9B0D3;cursor:default}' +
    '.lok-pr-bt{grid-column:1/-1;display:flex;gap:8px}' +
    '.lok-pr-bt button{flex:1;height:44px;border-radius:10px;border:1px solid #E7E1F3;background:#EEE6FD;color:#45415A;font:700 14px "Plus Jakarta Sans",system-ui,sans-serif;display:flex;align-items:center;justify-content:center;gap:6px;cursor:pointer;padding:0 8px}' +
    '.lok-pr-bt button.lok-pr-rm{background:#fff;border-color:#E7E1F3;color:#45415A}' +
    '.lok-pr-bt button:disabled{opacity:.6;cursor:progress}' +
    '.lok-pr-bt svg{width:15px;height:15px;flex:none}' +
    '.lok-pr-ai{grid-column:1/-1;border-top:1px solid #E7E1F3}' +
    '.lok-pr-ai:empty{display:none}' +
    '.lok-pr-add{width:100%;max-width:560px;height:56px;border-radius:14px;border:1px solid #E7E1F3;background:#EEE6FD;color:#45415A;font:700 14px "Plus Jakarta Sans",system-ui,sans-serif;display:flex;align-items:center;justify-content:center;gap:8px;cursor:pointer}' +
    '.lok-pr-add b{font-size:22px;font-weight:500;line-height:1}' +
    '.lok-pr-note{max-width:560px;background:#E6EFFB;color:#1D4E9E;border-radius:12px;padding:10px 12px;font-size:12px;line-height:1.45;white-space:normal;box-sizing:border-box}';
  var _PR_ICON = {
    rep: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4v6h6"/><path d="M20 20v-6h-6"/><path d="M20 10A8 8 0 0 0 6 6L4 10"/><path d="M4 14a8 8 0 0 0 14 4l2-4"/></svg>',
    rm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/></svg>',
    up: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>',
    dn: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'
  };
  function _prCss() {
    if (document.getElementById('lok-pr-css')) return;
    var st = document.createElement('style'); st.id = 'lok-pr-css'; st.textContent = _PR_CSS;
    document.head.appendChild(st);
  }
  // A one-off file picker (Replace). Created inside the tap so iPhone opens it.
  function _prPickFile(cb) {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0;';
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0];
      if (inp.parentNode) inp.parentNode.removeChild(inp);
      if (!f) return;
      if (f.type.indexOf('image/') !== 0) { _showToast('error', 'That file is not a photo. Please choose a JPG, PNG, WebP, or HEIC image.'); return; }
      cb(f);
    });
    document.body.appendChild(inp);
    inp.click();
  }
  function _prButton(label, icon, cls, onClick) {
    var b = document.createElement('button');
    b.type = 'button';
    if (cls) b.className = cls;
    b.innerHTML = icon || '';
    b.appendChild(document.createTextNode(label));
    b.addEventListener('click', function (e) { e.preventDefault(); onClick(b); });
    return b;
  }
  function _prAddButton(label, onClick) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'lok-pr-add';
    b.innerHTML = '<b aria-hidden="true">+</b>';
    b.appendChild(document.createTextNode(label));
    b.addEventListener('click', function (e) { e.preventDefault(); onClick(b); });
    return b;
  }
  // o: { url, alt, round, imgId, name, pill, hint, extra (element), buttons
  //      [[label, icon, cls, fn]], ai (bool), move {first, last, up, down},
  //      video (bool) }
  function _prRow(o) {
    var row = document.createElement('div');
    row.className = 'lok-pr' + (o.move ? ' lok-pr-mvon' : '');
    if (o.ai) row.setAttribute('data-lk-ai-row', '');
    var th = document.createElement('div');
    th.className = 'lok-pr-th' + (o.round ? ' lok-pr-round' : '') + (o.drag ? ' lok-pr-drag' : '');
    if (o.url) {
      var im = document.createElement('img');
      im.src = o.url; im.alt = o.alt || '';
      if (o.imgId) im.id = o.imgId;
      if (o.pos) im.style.objectPosition = o.pos;
      th.appendChild(im);
      row._img = im;
    }
    if (o.video) {
      th.style.background = '#E7E1F3';
      var pl = document.createElement('div'); pl.className = 'lok-pr-play'; pl.textContent = '▶';
      th.appendChild(pl);
    }
    row.appendChild(th);
    var mid = document.createElement('div');
    var top = document.createElement('div'); top.className = 'lok-pr-top';
    var nm = document.createElement('span'); nm.className = 'lok-pr-nm'; nm.textContent = o.name || '';
    top.appendChild(nm);
    if (o.pill) { var p = document.createElement('span'); p.className = 'lok-pr-pill'; p.textContent = o.pill; top.appendChild(p); }
    if (o.topLink) top.appendChild(o.topLink);
    mid.appendChild(top);
    if (o.hint) { var h = document.createElement('div'); h.className = 'lok-pr-hint'; h.textContent = o.hint; mid.appendChild(h); }
    if (o.extra) mid.appendChild(o.extra);
    if (o.hint2) { var h2 = document.createElement('div'); h2.className = 'lok-pr-hint'; h2.textContent = o.hint2; mid.appendChild(h2); }
    row.appendChild(mid);
    if (o.move) {
      var mv = document.createElement('div'); mv.className = 'lok-pr-mv';
      var u = document.createElement('button'); u.type = 'button'; u.innerHTML = _PR_ICON.up; u.setAttribute('aria-label', 'Move up'); u.disabled = !!o.move.first;
      var d = document.createElement('button'); d.type = 'button'; d.innerHTML = _PR_ICON.dn; d.setAttribute('aria-label', 'Move down'); d.disabled = !!o.move.last;
      u.addEventListener('click', function (e) { e.preventDefault(); o.move.up(); });
      d.addEventListener('click', function (e) { e.preventDefault(); o.move.down(); });
      mv.appendChild(u); mv.appendChild(d);
      row.appendChild(mv);
    }
    var bt = document.createElement('div'); bt.className = 'lok-pr-bt';
    (o.buttons || []).forEach(function (b) { bt.appendChild(_prButton(b[0], b[1], b[2], b[3])); });
    row.appendChild(bt);
    if (o.ai) { var ai = document.createElement('div'); ai.className = 'lok-pr-ai'; ai.setAttribute('data-lk-ai-slot', ''); row.appendChild(ai); }
    return row;
  }
  // Drag inside the picture to choose its center (replaces the "Center photo"
  // bubble, F 2026-12-02 "looks awful"). Paints live, saves once on release.
  function _prWireFocus(img, get, save) {
    if (!img) return;
    img.title = 'Drag to choose which part of the picture stays in view';
    var dragging = false, moved = false, x = null, y = null;
    function setFrom(e) {
      var r = img.getBoundingClientRect();
      if (!r.width || !r.height) return;
      x = Math.max(0, Math.min(100, Math.round(((e.clientX - r.left) / r.width) * 100)));
      y = Math.max(0, Math.min(100, Math.round(((e.clientY - r.top) / r.height) * 100)));
      moved = true;
      img.style.objectPosition = x + '% ' + y + '%';
    }
    img.addEventListener('pointerdown', function (e) {
      dragging = true; moved = false;
      try { img.setPointerCapture(e.pointerId); } catch (err) {}
      e.preventDefault();
    });
    img.addEventListener('pointermove', function (e) { if (dragging) setFrom(e); });
    img.addEventListener('pointerup', function (e) {
      if (!dragging) return;
      dragging = false;
      if (!moved) { setFrom(e); }
      Promise.resolve(save(x, y)).then(function (ok) {
        if (ok === false) {
          var g = get();
          img.style.objectPosition = (g && g[0] != null && g[1] != null) ? (g[0] + '% ' + g[1] + '%') : 'center';
          _showToast('error', 'Couldn’t save that. Try again.');
        } else {
          _showToast('success', 'Saved. Your storefront uses it right away.');
        }
      });
    });
    img.addEventListener('pointercancel', function () { dragging = false; });
  }
  // Direct table write for the two things the shared helper does not know yet
  // (logo_shape, a portfolio photo's new image). RLS + column grants are the
  // control: own row only, granted columns only.
  function _prUpdate(table, id, fields) {
    var ready = window.LokaliSupabaseReady;
    if (!ready || !ready.then) return Promise.resolve({ error: { message: 'not ready' } });
    return ready.then(function (c) { return c.from(table).update(fields).eq('id', id); })
      .then(function (r) { return r || {}; }, function (e) { return { error: e || { message: 'failed' } }; });
  }

  // ---- Logo: Round or Square (patch_logo_shape.sql). null = guess from the
  // picture: a round logo saved as a square file has flat corners in one color
  // and a circle of something else. Same test as lokali-storefront-look.js.
  var _logoGuess = {};
  function _detectRoundLogo(url, cb) {
    if (!url) return cb(null);
    if (_logoGuess[url]) return cb(_logoGuess[url]);
    var im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = function () {
      var shape = null;
      try {
        var N = 96, cv = document.createElement('canvas'); cv.width = N; cv.height = N;
        var cx = cv.getContext('2d'); cx.drawImage(im, 0, 0, N, N);
        var d = cx.getImageData(0, 0, N, N).data;
        var px = function (x, y) { var i = (Math.round(y) * N + Math.round(x)) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
        var diff = function (a, b) { return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) + Math.abs(a[3] - b[3]); };
        var c0 = px(1, 1);
        // 1) four corners in one flat color; 2) just outside the circle on the
        // diagonals is still that color; 3) a real round edge: on most of 24
        // angles, the band just inside the circle differs from the corners
        // (a word logo on white fails this; checked on 40 live logos 12-02).
        var same = [px(N - 2, 1), px(1, N - 2), px(N - 2, N - 2)].every(function (c) { return diff(c, c0) < 40; });
        var m = (N - 1) / 2, outs = 0, edge = 0, A = 24;
        [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(function (s) {
          if (diff(px(m + s[0] * m * 0.85, m + s[1] * m * 0.85), c0) < 40) outs++;
        });
        for (var a = 0; a < A; a++) {
          var t = a / A * 2 * Math.PI;
          for (var r = 0.82; r <= 0.97; r += 0.03) {
            if (diff(px(m + Math.cos(t) * m * r, m + Math.sin(t) * m * r), c0) >= 60) { edge++; break; }
          }
        }
        var round = same && outs >= 3 && edge >= A * 0.8;
        shape = round ? 'round' : 'square';
      } catch (e) { shape = null; }
      if (shape) _logoGuess[url] = shape;
      cb(shape);
    };
    im.onerror = function () { cb(null); };
    im.src = url;
  }
  function _logoShapeFor(url) {
    var s = _vendor && _vendor.logo_shape;
    if (s === 'round' || s === 'square') return s;
    return _logoGuess[url] || 'square';
  }
  function _renderLogoRow() {
    var input = document.getElementById('vendor-profile-photo-upload');
    var prevBox = document.getElementById('profile-photo-preview');
    if (!input || !prevBox) return;
    _prCss();
    var host = document.getElementById('lok-logo-row');
    if (!host) {
      var block = prevBox.parentNode; // preview + Webflow upload button
      host = document.createElement('div');
      host.id = 'lok-logo-row'; host.className = 'lok-pr-list';
      block.parentNode.insertBefore(host, block);
      block.style.display = 'none';
      block.setAttribute('data-lk-ai-skip', '');
    }
    host.innerHTML = '';
    var url = _focusUrl('logo');
    if (!url) { host.appendChild(_prAddButton('Add your logo', function () { input.click(); })); return; }
    var auto = !(_vendor && (_vendor.logo_shape === 'round' || _vendor.logo_shape === 'square'));
    if (auto && !_logoGuess[url]) _detectRoundLogo(url, function (s) { if (s === 'round') _renderLogoRow(); });
    var shape = _logoShapeFor(url);
    var sh = document.createElement('div'); sh.className = 'lok-pr-shape';
    [['round', 'Round'], ['square', 'Square']].forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = o[1];
      b.setAttribute('aria-pressed', shape === o[0] ? 'true' : 'false');
      b.addEventListener('click', function (e) {
        e.preventDefault();
        if (_vendor && _vendor.logo_shape === o[0]) return;
        var was = _vendor.logo_shape;
        _vendor.logo_shape = o[0]; _renderLogoRow();
        _prUpdate('vendors', _vendor.id, { logo_shape: o[0] }).then(function (r) {
          if (r && r.error) { _vendor.logo_shape = was; _renderLogoRow(); _showToast('error', 'Could not save the logo shape. Please try again.'); return; }
          _showToast('success', 'Saved. Your logo shows as ' + o[1].toLowerCase() + ' everywhere.');
        });
      });
      sh.appendChild(b);
    });
    var k = _focusKeys('logo');
    var row = _prRow({
      url: url, alt: 'Your logo', round: shape === 'round', imgId: 'lok-logo-thumb', drag: true, ai: true,
      pos: (_vendor && _vendor[k[0]] != null && _vendor[k[1]] != null) ? (_vendor[k[0]] + '% ' + _vendor[k[1]] + '%') : 'center',
      name: 'Your logo',
      hint: auto ? 'We guessed ' + (shape === 'round' ? 'Round' : 'Square') + ' from your picture. Tap the other if it looks wrong.' : 'Shown beside your name everywhere.',
      extra: sh,
      hint2: 'Drag the logo to center it.',
      buttons: [
        ['Replace logo', _PR_ICON.rep, '', function () { input.click(); }],
        ['Remove', _PR_ICON.rm, 'lok-pr-rm', function (btn) {
          if (!window.confirm('Remove your logo? Shoppers will see your initials instead until you add a new one.')) return;
          btn.disabled = true;
          window.LokaliSupabaseAPI.vendors.updateProfile(_vendor.id, { profile_photo: '' }).then(function (res) {
            if (res && res.error) { btn.disabled = false; _showToast('error', 'Could not remove your logo. Please try again.'); return; }
            _vendor.profile_photo = ''; if ('profilePhoto' in _vendor) _vendor.profilePhoto = '';
            _uploadedProfilePhotoUrl = null;
            _setPhotoUrlValue('');
            _renderLogoRow();
            _showToast('success', 'Logo removed.');
          });
        }]
      ]
    });
    host.appendChild(row);
    _prWireFocus(row._img, function () { return [_vendor[k[0]], _vendor[k[1]]]; },
      function (x, y) { return _saveFocus('logo', x, y); });
  }

  // ---- Your photo (Meet the Vendor). Saves through the profile save, like the
  // name and story beside it.
  var _ownerPreviewUrl = null; // the picture shown while an upload is running
  function _ownerUrl() {
    if (_ownerPreviewUrl) return _ownerPreviewUrl;
    var u = _uploadedOwnerPhotoUrl != null ? _uploadedOwnerPhotoUrl : (_vendor && _vendor.owner_photo) || '';
    return _profilePhotoDisplayUrl(u || '');
  }
  function _ownerChanged(host) {
    _dirty = true;
    _rfDirtySection = 'Meet the Vendor';
    _refreshSaveBar();
    _editSeq++; _autoField = host; _autoSoon(200);
  }
  function _renderOwnerRow() {
    var host = document.getElementById('lok-owner-row');
    var file = document.getElementById('lok-owner-photo-file');
    if (!host || !file) return;
    _prCss();
    host.innerHTML = '';
    var url = _ownerUrl();
    if (!url) { host.appendChild(_prAddButton('Add your photo', function () { file.click(); })); return; }
    var k = _focusKeys('owner');
    var row = _prRow({
      url: url, alt: 'Your photo', round: true, imgId: 'lok-owner-photo-preview', drag: !_ownerPreviewUrl, ai: !_ownerPreviewUrl,
      pos: (_vendor && _vendor[k[0]] != null && _vendor[k[1]] != null) ? (_vendor[k[0]] + '% ' + _vendor[k[1]] + '%') : 'center',
      name: 'Your photo',
      hint: _ownerPreviewUrl ? 'Uploading…' : 'Drag the picture to center your face.',
      buttons: [
        ['Replace photo', _PR_ICON.rep, '', function () { file.click(); }],
        ['Remove', _PR_ICON.rm, 'lok-pr-rm', function () {
          if (!window.confirm('Remove your photo from "Meet the vendor"?')) return;
          _uploadedOwnerPhotoUrl = '';
          _renderOwnerRow();
          _ownerChanged(host);
        }]
      ]
    });
    host.appendChild(row);
    if (!_ownerPreviewUrl) _prWireFocus(row._img, function () { return [_vendor[k[0]], _vendor[k[1]]]; },
      function (x, y) { return _saveFocus('owner', x, y); });
  }

  function _polishLogoSection() {
    var heads = document.querySelectorAll('.section-heading');
    for (var i = 0; i < heads.length; i++) {
      if (/^\s*Profile photo\s*$/i.test(heads[i].textContent || '')) {
        heads[i].textContent = 'Upload your logo';
        if (heads[i].parentNode && !heads[i].parentNode.querySelector('.lok-info-wrap')) {
          var icon = _photoInfoIcon();
          var sec = heads[i].closest ? heads[i].closest('section') : null;
          var tip = sec && sec.querySelector('.photo-tip-card');
          if (tip) {
            var pop = icon.querySelector('div'); // the popover panel
            pop.innerHTML = ''; // wipes the ✕ too — re-added below
            pop.style.width = 'min(440px, 88vw)';
            // (no manual left/transform anchoring — showPop clamps on open)
            tip.style.margin = '0';
            tip.style.maxWidth = '100%';
            tip.style.border = 'none';
            tip.style.boxShadow = 'none';
            tip.style.padding = '0';
            pop.appendChild(tip);
            var full = document.createElement('a');
            full.href = '/vendor-resources/profile-photo-guide';
            full.target = '_blank';
            full.rel = 'noopener';
            full.textContent = 'Read the full guide →';
            full.style.cssText = 'display:inline-block;margin-top:10px;font-weight:700;font-size:12px;line-height:1.45;color:#45415A;text-decoration:none;font-family:"Plus Jakarta Sans",sans-serif;';
            pop.appendChild(full);
            _popCloseX(pop);
          }
          heads[i].parentNode.appendChild(icon);
        }
        break;
      }
    }
  }

  function _injectAboutYouCard() {
    if (document.getElementById('lok-about-you')) return;
    var anchorSection = document.getElementById('lok-pay-card');
    if (!anchorSection || !anchorSection.parentNode) return;
    var card = _mkCard('lok-about-you', _MEET_ICON, 'Meet the Vendor',
      'Optional, but personal sells: fill this in and your public page shows a "Meet the vendor" section with your photo and story. Leave it empty and the section simply doesn’t appear.');
    // personal photo (separate from the business logo)
    var phHead = document.createElement('div');
    phHead.className = 'input-heading';
    phHead.style.cssText = 'display:flex;align-items:center;';
    phHead.appendChild(document.createTextNode('Your photo'));
    phHead.appendChild(_photoInfoIcon());
    card.col.appendChild(phHead);
    // F 2026-12-02: a photo row (picture, Replace photo, Remove, Made with AI).
    var ph = document.createElement('div');
    ph.id = 'lok-owner-row';
    ph.className = 'lok-pr-list';
    var file = document.createElement('input');
    file.type = 'file'; file.accept = 'image/*'; file.id = 'lok-owner-photo-file';
    file.style.display = 'none';
    card.col.appendChild(ph);
    card.col.appendChild(file);
    _mkLabeledInput(card.col, 'input-owner-name', 'Your first name', 'For example, Francesca');
    _mkLabeledInput(card.col, 'input-owner-bio', 'About you: a short personal intro', 'For example, Hi, I’m Francesca! I started this because…', true);
    _mkLabeledInput(card.col, 'input-owner-languages', 'Languages you speak', 'For example, English, Spanish');
    anchorSection.parentNode.insertBefore(card.section, anchorSection.nextSibling);

    file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      file.value = '';
      if (!f || !_vendor || _vendor.id == null) return;
      if (f.type.indexOf('image/') !== 0) { _showToast('error', 'That file is not a photo. Please choose a JPG, PNG, WebP, or HEIC image.'); return; }
      var S = window.LokaliSupabaseAPI;
      if (!S || !S.storage || !S.storage.uploadImage) return;
      var objectUrl = URL.createObjectURL(f);
      _ownerPreviewUrl = objectUrl; _renderOwnerRow();
      S.storage.uploadImage(_vendor.id, 'owner', f).then(function (res) {
        URL.revokeObjectURL(objectUrl);
        _ownerPreviewUrl = null;
        if (res.error || !res.data || !res.data.url) {
          console.error('[ProfilePage] owner photo upload error:', res.error);
          _renderOwnerRow();
          _showToast('error', (res.error && res.error.message) || 'That photo did not upload. Please try again.');
          return;
        }
        _uploadedOwnerPhotoUrl = res.data.url;
        _resetFocus('owner'); _renderOwnerRow();
        // Unlike the logo/portfolio, the owner photo only reaches the vendor
        // row via save(): flag it dirty (the guard skips file inputs), repaint
        // the save bar (F 2026-08-31: SAVE stayed inert) and let it save itself.
        _ownerChanged(ph);
      }, function () {
        URL.revokeObjectURL(objectUrl);
        _ownerPreviewUrl = null; _renderOwnerRow();
        _showToast('error', 'That photo did not upload. Please try again.');
      });
    });
  }

  // "Can customers call you?" — cloned from the WhatsApp checkbox row so the
  // markup/styling matches the Webflow originals exactly.
  function _injectPhoneCallsCheckbox() {
    if (document.getElementById('checkbox-phone-calls')) return;
    var wa = document.getElementById('checkbox-whatsapp');
    if (!wa) return;
    var row = (wa.closest && (wa.closest('label') || wa.closest('.w-checkbox'))) || wa.parentNode;
    if (!row || !row.parentNode) return;
    var clone = row.cloneNode(true);
    var inp = clone.querySelector('input[type="checkbox"]');
    if (!inp) return;
    inp.id = 'checkbox-phone-calls';
    inp.name = 'checkbox-phone-calls';
    inp.checked = true; // default matches the DB default (existing behavior)
    var vis = clone.querySelector('.w-checkbox-input');
    if (vis) vis.classList.remove('w--redirected-checked');
    // relabel: last text-bearing span/label in the row
    var labels = clone.querySelectorAll('span, .w-form-label');
    var lbl = labels.length ? labels[labels.length - 1] : null;
    if (lbl) lbl.textContent = 'Customers can call me';
    if (clone.tagName === 'LABEL' && clone.htmlFor) clone.htmlFor = 'checkbox-phone-calls';
    row.parentNode.insertBefore(clone, row.nextSibling);
  }

  // #76b (2026-07-17) hid this input because a public Instagram link funnels
  // shoppers OFF Lokali. 2026-09-27 (F): the field is back as a PRIVATE one.
  // The storefront never renders it (lokali-vendor-listing.js); Lokali uses
  // the handle only to tag the vendor as a collaborator in its "New this
  // week" Instagram posts, so the post lands on the vendor's own profile too.
  function _polishInstagramField() {
    var ig = document.getElementById('input-instagram') || document.getElementById('instagram');
    if (!ig) return;
    ig.style.display = '';
    ig.placeholder = '@yourhandle';
    ig.setAttribute('autocomplete', 'off');
    ig.setAttribute('autocapitalize', 'none');
    var h = ig.previousElementSibling;
    if (h && /instagram/i.test(h.textContent || '') && !h.querySelector('.lok-info-wrap')) {
      h.style.display = 'flex';
      h.style.alignItems = 'center';
      h.textContent = 'Instagram handle (private)';
      h.appendChild(_infoPopover('?', 'About your Instagram handle',
        '<div style="font-weight:700;font-size:14px;line-height:1.45;color:#45415A;margin-bottom:6px;">Only Lokali sees this</div>' +
        '<div style="font-size:12px;color:#6E6A85;line-height:1.6;">Your handle is <b>never shown on your storefront</b>. Now and then we share new neighbors together in one Lokali post. Your handle lets us tag you when you are in one.</div>'));
    }
    if (!document.getElementById('lok-ig-hint')) {
      var hint = document.createElement('div');
      hint.id = 'lok-ig-hint';
      hint.style.cssText = 'font-family:"Plus Jakarta Sans",sans-serif;font-size:12px;color:#6E6A85;margin-top:6px;line-height:1.5;';
      hint.textContent = 'Not shown on your storefront. Now and then we share new neighbors together in one Lokali post, and your handle lets us tag you.';
      ig.parentNode.insertBefore(hint, ig.nextSibling);
    }
  }
  // 2026-10-02 (F punchlist 9): a LinkedIn field, PUBLIC, right after the
  // website input (no Webflow edit: the heading + input are cloned from the
  // website pair so they inherit its classes). Gated on the client capability
  // so a stale cached client (no linkedin_url in VENDOR_EDITABLE) never shows
  // a field whose value pick() would silently strip. Idempotent.
  function _injectLinkedinField() {
    if (document.getElementById('lok-linkedin-input')) return;
    if (!(window.LokaliSupabaseAPI && window.LokaliSupabaseAPI.capabilities && window.LokaliSupabaseAPI.capabilities.vendorLinkedin)) return;
    var web = document.getElementById('input-website') || document.getElementById('website') || document.getElementById('website_url');
    if (!web || !web.parentNode) return;
    var head = web.previousElementSibling;
    var headIsLabel = head && /website/i.test(head.textContent || '') && !head.matches('input,textarea,select');
    var hint = document.createElement('div');
    hint.id = 'lok-linkedin-hint';
    hint.style.cssText = 'font-family:"Plus Jakarta Sans",sans-serif;font-size:12px;color:#6E6A85;margin-top:6px;line-height:1.5;';
    hint.textContent = 'Shown on your storefront next to your website. Paste your profile or company page, for example linkedin.com/in/yourname.';
    var input = web.cloneNode(false);
    input.id = 'lok-linkedin-input';
    input.name = 'linkedin_url';
    input.value = '';
    input.placeholder = 'linkedin.com/in/yourname';
    input.setAttribute('autocomplete', 'url');
    input.setAttribute('autocapitalize', 'none');
    input.setAttribute('maxlength', '300');
    input.removeAttribute('data-name');
    input.removeAttribute('required');
    var label = null;
    if (headIsLabel) {
      label = head.cloneNode(true);
      label.removeAttribute('id');
      label.removeAttribute('for');
      var pop = label.querySelector('.lok-info-wrap'); if (pop) pop.parentNode.removeChild(pop);
      label.textContent = 'LinkedIn (optional)';
      label.style.marginTop = '14px';
    }
    // Insert after the website input and whatever hint already follows it.
    var after = web;
    while (after.nextElementSibling && /lok-.*-hint|lok-field-note/.test(after.nextElementSibling.id || after.nextElementSibling.className || '')) after = after.nextElementSibling;
    var ref = after.nextSibling;
    if (label) web.parentNode.insertBefore(label, ref);
    web.parentNode.insertBefore(input, ref);
    web.parentNode.insertBefore(hint, ref);
    if (_vendor && _vendor.linkedin_url) input.value = _vendor.linkedin_url;
  }
  // "@handle", "instagram.com/handle" or a full URL all save as the bare handle.
  function _cleanIgHandle(raw) {
    var v = String(raw == null ? '' : raw).trim();
    if (!v) return '';
    v = v.replace(/^https?:\/\//i, '').replace(/^(www\.)?instagram\.com\//i, '').replace(/^@+/, '');
    v = v.split(/[\/?#\s]/)[0];
    return v.slice(0, 30);
  }

  // ---- #76 page flow: storefront header + sticky jump-nav + reorder --------
  // The profile page had grown into one long mixed list. Reorder the sections
  // to mirror the PUBLIC page top-to-bottom (photos -> logo -> business info ->
  // meet the vendor -> payments), topped with a "Your storefront page" header,
  // a View-my-storefront button, and a sticky jump-nav. Sections are moved
  // whole within their existing container (same form), so nothing re-mounts.
  function _reorderProfileSections() {
    // v7 (F 2026-12-07): the jump-to row is gone. The element is still built (the
    // ordering and the Save-button move below hang off it) but under another id
    // and hidden, so nothing looks for a 'lok-profile-nav' any more; the guard
    // moved to the head, which always exists after the first pass.
    if (document.getElementById('lok-profile-head')) return;
    var nameInput = document.getElementById('input-business-name') || document.getElementById('business-name');
    var biz = nameInput && nameInput.closest ? nameInput.closest('section') : null;
    if (!biz || !biz.parentNode) return;
    var container = biz.parentNode;
    function sectionByHeading(re) {
      var heads = document.querySelectorAll('.section-heading');
      for (var i = 0; i < heads.length; i++) {
        if (re.test(heads[i].textContent || '')) {
          return heads[i].closest ? heads[i].closest('section') : null;
        }
      }
      return null;
    }
    var logo = sectionByHeading(/upload your logo|profile photo/i);
    var aboutBiz = sectionByHeading(/about your business/i);
    var catsLocs = sectionByHeading(/categories\s*&\s*locations/i);
    var portfolio = document.getElementById('lok-portfolio-card');
    var cardPhoto = document.getElementById('lok-card-photo');
    var aboutYou = document.getElementById('lok-about-you');
    var pay = document.getElementById('lok-pay-card');

    var head = document.createElement('div');
    head.id = 'lok-profile-head';
    head.style.cssText = 'font-family:"Plus Jakarta Sans",sans-serif;margin:0 0 4px;';
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:8px;';
    var t = document.createElement('div');
    t.style.cssText = 'font-weight:700;font-size:19px;color:#45415A;';
    t.textContent = 'Your storefront page';
    row.appendChild(t);
    if (_vendor && _vendor.slug) {
      var view = document.createElement('a');
      view.href = '/' + _vendor.slug;
      view.target = '_blank';
      view.rel = 'noopener';
      view.textContent = 'View my storefront →';
      // soft violet, NOT solid brand — the solid one clashed with SAVE (Francesca 2026-07-19)
      view.style.cssText = 'display:inline-block;background:#EEE6FD;color:#45415A;border-radius:10px;padding:10px 16px;font:600 14px "Plus Jakarta Sans",sans-serif;text-decoration:none;transition:background .12s;';
      view.addEventListener('mouseenter', function () { view.style.background = '#EEE6FD'; });
      view.addEventListener('mouseleave', function () { view.style.background = '#EEE6FD'; });
      row.appendChild(view);
    }
    head.appendChild(row);
    var sub = document.createElement('div');
    sub.style.cssText = 'font-size:14px;line-height:1.5;color:#6E6A85;margin-bottom:6px;';
    sub.textContent = 'Everything below builds your public page, in the same order customers see it.';
    head.appendChild(sub);
    // Feedback 2026-08-13: two save models coexist on this page (photos persist
    // instantly, text needs SAVE) and nothing said so — spell it out up front.
    var saveHint = document.createElement('div');
    saveHint.style.cssText = 'font-size:14px;line-height:1.5;color:#6E6A85;margin-bottom:6px;';
    saveHint.textContent = 'Everything here saves as you go. Change something, move on, and a small \u201cSaved\u201d appears beside it.'; // save-and-undo step 2 (F 2026-11-23)
    head.appendChild(saveHint);

    var nav = document.createElement('div');
    nav.id = _V7 ? 'lok-v7-navstub' : 'lok-profile-nav';
    // Feedback 2026-08-13 (Francesca): no white bar — sit on the page's snow
    // background (it still masks content while stuck) and make each stop a
    // quiet neutral pill button that doesn't compete with the cards.
    nav.style.cssText = 'position:sticky;top:0;z-index:40;background:#F6F4FA;display:flex;gap:8px;overflow-x:auto;padding:10px 2px;margin-bottom:8px;font-family:"Plus Jakarta Sans",sans-serif;-webkit-overflow-scrolling:touch;';
    [
      ['lok-portfolio-card', 'Cover photos', portfolio],
      ['lok-card-photo', 'Your card', cardPhoto],
      ['lok-sec-logo', 'Logo', logo],
      ['lok-sec-business', 'Business info', biz],
      ['lok-about-you', 'Meet the vendor', aboutYou],
      ['lok-pay-card', 'Payments', pay]
    ].forEach(function (it) {
      var sec = it[2];
      if (!sec) return;
      if (!sec.id) sec.id = it[0];
      sec.style.scrollMarginTop = '64px';
      var a = document.createElement('a');
      a.href = '#' + sec.id;
      a.textContent = it[1];
      a.style.cssText = 'flex:0 0 auto;padding:8px 14px;font-weight:600;font-size:14px;color:#45415A;text-decoration:none;background:#fff;border:1px solid #E7E1F3;border-radius:999px;white-space:nowrap;transition:border-color .12s,color .12s;';
      a.addEventListener('click', function (e) { e.preventDefault(); sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      a.addEventListener('mouseenter', function () { a.style.color = '#45415A'; a.style.borderColor = '#E7E1F3'; });
      a.addEventListener('mouseleave', function () { a.style.color = '#45415A'; a.style.borderColor = '#E7E1F3'; });
      nav.appendChild(a);
    });

    container.insertBefore(head, biz);
    container.insertBefore(nav, biz);
    var cursor = nav;
    // Mirror the public page: photos -> logo -> the business (info, story,
    // where) -> the person -> payments. About-Your-Business and
    // Categories & Locations ride under the "Business info" nav stop.
    [portfolio, cardPhoto, logo, biz, aboutBiz, catsLocs, aboutYou, pay].forEach(function (sec) {
      if (!sec) return;
      container.insertBefore(sec, cursor.nextSibling);
      cursor = sec;
    });

    // Feedback 2026-08-13 (Francesca): SAVE belongs under the descriptions,
    // right above the first card — not up in the page header where it scrolls
    // away from the fields it saves. Move the existing button (same node, so
    // the id lookup in bindEvents and disable states keep working).
    var topSave = document.getElementById(SAVE_BTN);
    if (topSave) {
      var saveRow = document.createElement('div');
      saveRow.id = 'lok-save-row';
      saveRow.style.cssText = 'display:flex;justify-content:flex-start;margin:2px 0 14px;';
      topSave.style.cursor = 'pointer';
      saveRow.appendChild(topSave);
      container.insertBefore(saveRow, nav.nextSibling);
    }
  }

  // ---- #76d portfolio manager ---------------------------------------------
  // The cap is a plan entitlement: plan.max_vendor_photos, Free 0 / Pro 5 /
  // Featured 15 (enforced by the trigger at fn_limits.sql:159). null = not yet
  // resolved; loadData() fills it from billing.
  var _PF_MAX = null;
  var _PF_CACHE_KEY = 'lok_plan_portfolio_v1';
  // #117-MIN: the SAME strict parser listings use (copied from
  // lokali-vendor-detail.js) — renderers embed only the reconstructed id,
  // never the stored URL.
  function _pfParseVideo(url) {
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
  var _pfPhotos = [];
  // #149b WYSIWYG (Francesca 2026-08-19: the listing forms' preview "makes it
  // clear now" — same treatment here). One shared card-shaped preview under
  // the thumbs shows how the ACTIVE photo crops inside the storefront's
  // portfolio frames; pressing any thumb makes it active; dragging the thumb
  // or the preview moves both, and the row saves once on release.
  var _pfActive = 0;
  // UX refresh 2026-08-29: the big crop preview no longer sits permanently
  // under the thumbs (it doubled the card's height with a copy of the lead
  // photo). It opens when a thumb is pressed and closes from its ✕.
  var _pfPreviewOpen = false;
  function _pfPaintPreview() {
    var im = document.getElementById('lok-pf-cover-preview');
    var lab = document.getElementById('lok-pf-preview-label');
    var ph = _pfPhotos[_pfActive];
    var wrap0 = document.getElementById('lok-pf-preview-wrap');
    // #117-MIN: a VIDEO row has no crop to choose — the embed player is not
    // object-fit-cropped. Hide the preview while a video is the active tile.
    if (ph && ph.video_url && !ph.image_url) { if (wrap0) wrap0.style.display = 'none'; return; }
    if (wrap0) wrap0.style.display = _pfPreviewOpen ? '' : 'none';
    if (!im || !ph) return;
    if (im.src !== ph.image_url) im.src = ph.image_url;
    im.style.objectPosition = (ph.image_focus_x != null && ph.image_focus_y != null)
      ? (ph.image_focus_x + '% ' + ph.image_focus_y + '%') : 'center';
    if (lab) lab.textContent = 'How photo ' + (_pfActive + 1) + ' of ' + _pfPhotos.length +
      ' will appear on your storefront. Drag it to adjust.';
    // the active thumb mirrors the same position
    var thumbs = document.querySelectorAll('img[data-pf-idx]');
    thumbs.forEach(function (t) {
      var idx = parseInt(t.getAttribute('data-pf-idx'), 10);
      var row = _pfPhotos[idx];
      if (row) t.style.objectPosition = (row.image_focus_x != null && row.image_focus_y != null)
        ? (row.image_focus_x + '% ' + row.image_focus_y + '%') : 'center';
      t.style.outline = idx === _pfActive ? '2px solid #9478DC' : 'none';
    });
  }
  function _pfWireDrag(imEl, idx) {
    imEl.setAttribute('data-pf-idx', String(idx));
    imEl.style.touchAction = 'none';
    imEl.style.cursor = 'grab';
    imEl.title = 'Drag to choose which part of the photo stays in view';
    var dragging = false, moved = false;
    function row() { return _pfPhotos[typeof idx === 'number' ? (idx === -1 ? _pfActive : idx) : _pfActive]; }
    function setFrom(e) {
      var r = imEl.getBoundingClientRect();
      var ph = row();
      if (!r.width || !r.height || !ph) return;
      ph.image_focus_x = Math.max(0, Math.min(100, Math.round(((e.clientX - r.left) / r.width) * 100)));
      ph.image_focus_y = Math.max(0, Math.min(100, Math.round(((e.clientY - r.top) / r.height) * 100)));
      moved = true;
      _pfPaintPreview();
    }
    imEl.addEventListener('pointerdown', function (e) {
      if (idx !== -1) _pfActive = idx;   // pressing a thumb selects it
      dragging = true; moved = false;
      try { imEl.setPointerCapture(e.pointerId); } catch (err) {}
      setFrom(e); e.preventDefault();
    });
    imEl.addEventListener('pointermove', function (e) { if (dragging) setFrom(e); });
    function done() {
      if (!dragging) return;
      dragging = false;
      var ph = row();
      if (!moved || !ph) { _pfPaintPreview(); return; }
      window.LokaliSupabaseAPI.photos.setFocus('vendor', ph.id, ph.image_focus_x, ph.image_focus_y).then(function (res2) {
        if (res2 && res2.error) { _showToast('error', 'Couldn\u2019t save the crop. Try again.'); return; }
        _showToast('success', 'Crop saved. Your storefront uses it right away.');
      });
    }
    imEl.addEventListener('pointerup', done);
    imEl.addEventListener('pointercancel', function () { dragging = false; });
  }
  function _injectPortfolioCard() {
    if (document.getElementById('lok-portfolio-card')) return;
    var anchorSection = document.getElementById('lok-about-you') || document.getElementById('lok-pay-card');
    if (!anchorSection || !anchorSection.parentNode) return;

    // Free has no gallery at all, so show a locked upsell rather than an upload
    // UI whose every insert the SQL trigger would reject. Same shape as the
    // services/products gallery lockout.
    if (!(_PF_MAX > 0)) {
      var locked = _mkCard('lok-portfolio-card', _PF_ICON, 'Cover photos',
        'Cover photos, the big photos at the top of your storefront, come with Pro and Featured: 5 on Pro, 15 on Featured. They are the first thing a customer sees.');
      // Icon: Font Awesome Free 6.7.2 lock (CC BY 4.0); was an emoji (F rule 2026-09-02).
      var lockSub = locked.section.querySelector('.input-heading');   // _mkCard returns { section, col }
      if (lockSub) lockSub.insertAdjacentHTML('afterbegin', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 512" fill="currentColor" aria-hidden="true" focusable="false" style="width:1em;height:1em;vertical-align:-.125em;flex-shrink:0;"><path d="M144 144l0 48 160 0 0-48c0-44.2-35.8-80-80-80s-80 35.8-80 80zM80 192l0-48C80 64.5 144.5 0 224 0s144 64.5 144 144l0 48 16 0c35.3 0 64 28.7 64 64l0 192c0 35.3-28.7 64-64 64L64 512c-35.3 0-64-28.7-64-64L0 256c0-35.3 28.7-64 64-64l16 0z"/></svg> ');
      var seePlans = document.createElement('a');
      seePlans.href = '/pricing';
      seePlans.textContent = 'See plans →';
      seePlans.style.cssText = 'display:inline-block;font:600 14px/1 "Plus Jakarta Sans",sans-serif;color:#45415A;text-decoration:none;margin-top:2px;';
      locked.col.appendChild(seePlans);
      anchorSection.parentNode.insertBefore(locked.section, anchorSection.nextSibling);
      return;
    }

    var card = _mkCard('lok-portfolio-card', _PF_ICON, 'Cover photos',
      _PF_MAX === 1
        ? 'One photo for the top of your storefront. Pick your best. Pro shows up to 5 that rotate.'
        : 'Up to ' + _PF_MAX + ' photos and videos. They show big at the top of your storefront. The first one leads.');
    var strip = document.createElement('div');
    strip.id = 'lok-pf-strip';
    strip.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;margin:10px 0;';
    card.col.appendChild(strip);
    var pick = _brandBtn('Add photo');
    pick.id = 'lok-pf-add';
    var file = document.createElement('input');
    file.type = 'file'; file.accept = 'image/*'; file.id = 'lok-pf-file';
    file.style.display = 'none';
    pick.addEventListener('click', function (e) { e.preventDefault(); file.click(); });
    // "line up the add photo and add video" (Francesca 2026-08-21): one flex
    // row, equal halves — the card column stretches lone children full-width,
    // which is why they stacked with a stray indent before.
    var btnRow = document.createElement('div');
    btnRow.style.cssText = 'display:flex;gap:8px;';
    pick.style.flex = '1';
    pick.style.textAlign = 'center';
    btnRow.appendChild(pick);
    card.col.appendChild(btnRow);
    // #117-MIN: video joins the gallery — paste a YouTube/Vimeo link. Renders
    // in the storefront strip as a muted looping tile; a video uses one of the
    // same photo slots, so the cap needs no new machinery.
    var vidBtn = _brandBtn('Add video');
    vidBtn.id = 'lok-pf-addvideo';
    vidBtn.style.flex = '1';
    vidBtn.style.textAlign = 'center';
    var vidRow = document.createElement('div');
    vidRow.id = 'lok-pf-vidrow';
    vidRow.style.cssText = 'display:none;gap:6px;margin-top:8px;white-space:normal;';
    vidRow.innerHTML =
      '<input id="lok-pf-vidurl" type="url" inputmode="url" autocomplete="off" spellcheck="false" ' +
        'placeholder="Paste a YouTube or Vimeo link" ' +
        'aria-label="YouTube or Vimeo link" ' +
        'style="flex:1;min-width:0;height:48px;box-sizing:border-box;font-family:\'Plus Jakarta Sans\',sans-serif;font-size:16px;padding:0 14px;border:1.5px solid #9478DC;border-radius:12px;color:#45415A;background:#fff;">' +
      '<button type="button" id="lok-pf-vidsave" style="font:600 14px/1 \'Plus Jakarta Sans\',sans-serif;min-height:48px;padding:0 18px;border-radius:12px;border:1.5px solid #45415A;background:#fff;color:#45415A;cursor:pointer;">Add</button>';
    vidBtn.addEventListener('click', function (e) {
      e.preventDefault();
      vidRow.style.display = vidRow.style.display === 'none' ? 'flex' : 'none';
      var inp0 = document.getElementById('lok-pf-vidurl');
      if (vidRow.style.display === 'flex' && inp0) inp0.focus();
    });
    btnRow.appendChild(vidBtn);
    // F 2026-09-13: reuse listing photos for the gallery without re-uploading.
    // Opens the shared picker over the vendor's service/product photos (gallery
    // photos and anything already in the gallery excluded); each pick is COPIED
    // into {vendor}/portfolio/ through the normal upload path, so the plan-cap
    // trigger and the re-encode apply and deleting a product later never
    // breaks the gallery.
    var pickBtn = _brandBtn('Pick from listings');
    pickBtn.id = 'lok-pf-pick';
    pickBtn.style.flex = '1';
    pickBtn.style.textAlign = 'center';
    var _pfPicking = false;
    pickBtn.addEventListener('click', function (e) {
      e.preventDefault();
      if (_pfPicking || !_vendor || _vendor.id == null) return;
      var api = window.LokaliAPI && window.LokaliAPI.vendors;
      if (!api || typeof api.coverCandidates !== 'function') { _showToast('error', 'Photo picking is not available right now. Please reload the page.'); return; }
      var room = _PF_MAX - _pfPhotos.length;
      if (room <= 0) { _showToast('error', 'Your cover photos are full: ' + _PF_MAX + (_PF_MAX === 1 ? ' item' : ' items') + ' on your plan.'); return; }
      var have = {};
      _pfPhotos.forEach(function (r) { if (r && r.image_url) have[r.image_url] = true; });
      var loaded = _cardPhotoCands ? Promise.resolve(_cardPhotoCands) : api.coverCandidates(_vendor.id).then(function (out) {
        var seen = {}, list = [];
        ((out && out.data && out.data.candidates) || []).forEach(function (c) { if (c && c.url && !seen[c.url]) { seen[c.url] = true; list.push(c); } });
        _cardPhotoCands = list; return list;
      });
      pickBtn.textContent = 'Loading\u2026';
      loaded.then(function (list) {
        pickBtn.textContent = 'Pick from listings';
        var cands = (list || []).filter(function (c) { return c && c.url && !have[c.url] && c.url.indexOf('/portfolio/') === -1; });
        if (!cands.length) { _showToast('error', 'No listing photos to pick from yet. Add photos to a service or product first.'); return; }
        _openPhotoPicker({
          title: 'Add listing photos to your cover photos',
          sub: 'Tick the photos from your services and products you want at the top of your storefront. Up to ' + room + ' more.',
          cands: cands, multi: true, max: room,
          confirmLabel: function (n) { return n ? 'Add ' + n + ' to cover photos' : 'Add to cover photos'; },
          onConfirm: function (urls) { _pfCopyIntoGallery(urls); }
        });
      }).catch(function () { pickBtn.textContent = 'Pick from listings'; _showToast('error', 'Could not load your photos. Please try again.'); });
    });
    function _pfCopyIntoGallery(urls) {
      var S = window.LokaliSupabaseAPI;
      if (!S || !S.storage || !S.photos) return;
      _pfPicking = true;
      var done = 0, failed = 0, i = 0;
      function step() {
        if (i >= urls.length || _pfPhotos.length + done >= _PF_MAX) { finish(); return; }
        var url = urls[i++];
        pickBtn.textContent = 'Adding ' + (done + failed + 1) + ' of ' + urls.length + '\u2026';
        fetch(url, { mode: 'cors', credentials: 'omit' }).then(function (r) { if (!r.ok) throw new Error('fetch ' + r.status); return r.blob(); }).then(function (blob) {
          var ext = (blob.type || '').split('/')[1] || 'jpg';
          var file = new File([blob], 'listing.' + ext, { type: blob.type || 'image/jpeg' });
          return S.storage.uploadImage(_vendor.id, 'portfolio', file);
        }).then(function (res) {
          if (!res || res.error || !res.data || !res.data.url) throw new Error((res && res.error && res.error.message) || 'upload');
          var nextSort = (_pfPhotos.length ? (Number(_pfPhotos[_pfPhotos.length - 1].sort_order) || _pfPhotos.length) : 0) + done + 1;
          return S.photos.add('vendor', _vendor.id, res.data.url, nextSort);
        }).then(function (addRes) {
          if (addRes && addRes.error) throw new Error(String(addRes.error.message || 'attach'));
          done++; step();
        }).catch(function (err) {
          failed++;
          var m = String(err && err.message || '');
          if (m.indexOf('LOKALI_LIMIT_REACHED') !== -1) { _showToast('error', m.replace(/^.*LOKALI_LIMIT_REACHED:\s*/, '')); finish(); return; }
          step();
        });
      }
      function finish() {
        _pfPicking = false;
        pickBtn.textContent = 'Pick from listings';
        _renderPortfolio();
        if (done && !failed) _showToast('success', done + (done === 1 ? ' photo' : ' photos') + ' added to your cover photos and saved automatically.');
        else if (done) _showToast('error', done + ' added, ' + failed + ' could not be copied. Try those again.');
        else _showToast('error', 'Those photos could not be added. Please try again.');
      }
      step();
    }
    btnRow.appendChild(pickBtn);
    card.col.appendChild(vidRow);
    var vidHint = document.createElement('p');
    vidHint.id = 'lok-pf-vidhint';
    vidHint.style.cssText = 'font:400 12px/1.5 "Plus Jakarta Sans",sans-serif;color:#6E6A85;margin:6px 0 0;white-space:normal;display:none;';
    card.col.appendChild(vidHint);
    function vidSay(msg, bad) {
      vidHint.textContent = msg; vidHint.style.display = msg ? 'block' : 'none';
      vidHint.style.color = bad ? '#B0006A' : '#6E6A85';
    }
    vidRow.addEventListener('click', function (ev) {
      if (!ev.target || ev.target.id !== 'lok-pf-vidsave') return;
      var inp = document.getElementById('lok-pf-vidurl');
      var url = inp ? String(inp.value || '').trim() : '';
      if (!_pfParseVideo(url)) { vidSay('That link doesn\u2019t look like YouTube or Vimeo. Copy the full video address from your browser.', true); return; }
      if (_pfPhotos.length >= _PF_MAX) { vidSay('Your cover photos are full. A video uses one of your ' + _PF_MAX + (_PF_MAX === 1 ? ' spot.' : ' spots.'), true); return; }
      var S = window.LokaliSupabaseAPI;
      if (!S || !S.photos || !S.photos.addVideo || !_vendor) return;
      var nextSort = _pfPhotos.length ? (Number(_pfPhotos[_pfPhotos.length - 1].sort_order) || _pfPhotos.length) + 1 : 1;
      vidSay('Adding\u2026', false);
      S.photos.addVideo('vendor', _vendor.id, url, nextSort).then(function (res) {
        if (res && res.error) { vidSay('Couldn\u2019t add that video. Try again.', true); return; }
        if (inp) inp.value = '';
        vidRow.style.display = 'none';
        vidSay('', false);
        _renderPortfolio();
        _showToast('success', 'Video added. It plays silently at the top of your storefront.');
      });
    });
    card.col.appendChild(file);
    anchorSection.parentNode.insertBefore(card.section, anchorSection.nextSibling);

    file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      file.value = '';
      if (!f || !_vendor || _vendor.id == null) return;
      // SILENT-LOSS FIX (2026-09-01, hit by Paperloom's 15-photo session: 5 of
      // them vanished with no message): every failure path below used to be a
      // bare return or a console.error, and the attach step's result was never
      // checked at all, so a failed upload was indistinguishable from a
      // successful one. Every path now tells the vendor what happened.
      if (f.type.indexOf('image/') !== 0) {
        _showToast('error', 'That file is not a photo. Please choose a JPG, PNG, WebP, or HEIC image.');
        return;
      }
      if (_pfPhotos.length >= _PF_MAX) {
        _showToast('error', 'Your cover photos are full: ' + _PF_MAX + (_PF_MAX === 1 ? ' item' : ' items') + ' on your plan.');
        return;
      }
      var S = window.LokaliSupabaseAPI;
      if (!S || !S.storage || !S.photos) return;
      pick.textContent = 'Uploading…';
      S.storage.uploadImage(_vendor.id, 'portfolio', f).then(function (res) {
        if (res.error || !res.data || !res.data.url) {
          console.error('[ProfilePage] portfolio upload error:', res.error);
          pick.textContent = 'Add photo';
          _showToast('error', (res.error && res.error.message) || 'That photo did not upload. Please try again.');
          return;
        }
        var nextSort = _pfPhotos.length ? (Number(_pfPhotos[_pfPhotos.length - 1].sort_order) || _pfPhotos.length) + 1 : 1;
        S.photos.add('vendor', _vendor.id, res.data.url, nextSort).then(function (addRes) {
          pick.textContent = 'Add photo';
          if (addRes && addRes.error) {
            console.error('[ProfilePage] portfolio attach error:', addRes.error);
            var m = String(addRes.error.message || '');
            _showToast('error', m.indexOf('LOKALI_LIMIT_REACHED') !== -1
              ? m.replace(/^.*LOKALI_LIMIT_REACHED:\s*/, '')
              : 'That photo uploaded but could not be added to your cover photos. Please try again.');
            return;
          }
          _renderPortfolio();
          _showToast('success', 'Cover photo added and saved automatically.');
        });
      });
    });
  }
  function _renderPortfolio() {
    var strip = document.getElementById('lok-pf-strip');
    var S = window.LokaliSupabaseAPI;
    if (!strip || !S || !S.photos || !_vendor || _vendor.id == null) return;
    S.photos.list('vendor', _vendor.id).then(function (res) {
      var rows = (res && res.data) || [];
      _pfPhotos = rows.filter(function (r) { return r && r.is_active !== false; });
      _pfActive = 0;
      strip.innerHTML = '';
      // F 2026-12-02: one row per item, same as the listing forms (picture,
      // Replace photo, Remove, Made with AI). Drag the picture to set the crop.
      _prCss();
      strip.className = 'lok-pr-list';
      strip.style.cssText = 'margin:10px 0;';
      var n = _pfPhotos.length, mv = n >= 3;
      _pfPhotos.forEach(function (p, i) {
        var isVid = !!(p.video_url && !p.image_url);
        var move = mv ? { first: i === 0, last: i === n - 1, up: function () { _pfSwap(i, i - 1); }, down: function () { _pfSwap(i, i + 1); } } : null;
        var lead = null;
        if (i > 0) {
          lead = document.createElement('button');
          lead.type = 'button'; lead.className = 'lok-pr-link'; lead.textContent = 'Make lead';
          lead.addEventListener('click', function (e) { e.preventDefault(); _pfMoveTo(i, 0); });
        }
        if (isVid) {
          var pv = _pfParseVideo(p.video_url);
          strip.appendChild(_prRow({
            url: pv && pv.host === 'youtube' ? 'https://i.ytimg.com/vi/' + pv.id + '/hqdefault.jpg' : null,
            video: true, alt: 'Video ' + (i + 1), move: move,
            name: i === 0 ? 'Lead video' : 'Video ' + (i + 1), pill: i === 0 ? 'Shoppers see this first' : null, topLink: lead,
            hint: 'Plays silently on your storefront.',
            buttons: [['Remove', _PR_ICON.rm, 'lok-pr-rm', function (btn) {
              if (!window.confirm('Remove this video from your storefront?')) return;
              btn.disabled = true;
              window.LokaliSupabaseAPI.photos.remove('vendor', p.id).then(function () { _renderPortfolio(); _showToast('success', 'Video removed.'); });
            }]]
          }));
          return;
        }
        var row = _prRow({
          url: p.image_url, alt: i === 0 ? 'Lead photo' : 'Photo ' + (i + 1), drag: true, ai: true, move: move,
          pos: (p.image_focus_x != null && p.image_focus_y != null) ? (p.image_focus_x + '% ' + p.image_focus_y + '%') : 'center',
          name: i === 0 ? 'Lead photo' : 'Photo ' + (i + 1), pill: i === 0 ? 'Shoppers see this first' : null, topLink: lead,
          hint: 'Drag the picture to choose what shows.',
          buttons: [
            ['Replace photo', _PR_ICON.rep, '', function (btn) {
              _prPickFile(function (f) {
                var S = window.LokaliSupabaseAPI;
                if (!S || !S.storage) return;
                btn.disabled = true; btn.lastChild.textContent = 'Uploading\u2026';
                S.storage.uploadImage(_vendor.id, 'portfolio', f).then(function (res) {
                  if (!res || res.error || !res.data || !res.data.url) throw new Error('upload');
                  return _prUpdate('vendor_photos', p.id, { image_url: res.data.url, image_focus_x: null, image_focus_y: null });
                }).then(function (r) {
                  if (r && r.error) throw new Error('update');
                  _renderPortfolio();
                  _showToast('success', 'Photo replaced and saved automatically.');
                }).catch(function () {
                  _renderPortfolio();
                  _showToast('error', 'That photo did not upload. Please try again.');
                });
              });
            }],
            ['Remove', _PR_ICON.rm, 'lok-pr-rm', function (btn) {
              if (!window.confirm('Remove this photo from your storefront?')) return;
              btn.disabled = true;
              window.LokaliSupabaseAPI.photos.remove('vendor', p.id).then(function () {
                _renderPortfolio();
                _showToast('success', 'Photo removed and saved automatically.');
              });
            }]
          ]
        });
        strip.appendChild(row);
        // #149b: dragging the thumb sets the crop (writes once on release) and
        // opens the big preview below for that photo.
        _pfWireDrag(row._img, i);
      });
      var oldNote = document.getElementById('lok-pf-full');
      if (oldNote) oldNote.remove();
      if (n >= _PF_MAX && n > 0) {
        var note = document.createElement('div');
        note.id = 'lok-pf-full'; note.className = 'lok-pr-note';
        note.textContent = 'All ' + _PF_MAX + (_PF_MAX === 1 ? ' spot is' : ' spots are') + ' in use. Tap \u201cReplace photo\u201d to swap one.' +
          (_PF_MAX === 1 ? ' Need more? Pro has 5.' : (_PF_MAX === 5 ? ' Need more? Featured has 15.' : ''));
        strip.appendChild(note);
      }
      // #149b: the shared WYSIWYG preview (see _pfPaintPreview)
      var oldPrev = document.getElementById('lok-pf-preview-wrap');
      if (oldPrev) oldPrev.remove();
      if (_pfPhotos.length) {
        var pw = document.createElement('div');
        pw.id = 'lok-pf-preview-wrap';
        pw.setAttribute('data-lk-ai-skip', '');
        pw.style.cssText = 'margin-top:14px;white-space:normal;';
        // Refresh: closed until a thumb is pressed (see _pfPreviewOpen).
        var plabRow = document.createElement('div');
        plabRow.style.cssText = 'display:flex;align-items:flex-start;gap:8px;';
        var plab = document.createElement('div');
        plab.id = 'lok-pf-preview-label';
        plab.style.cssText = 'font-size:12px;line-height:1.45;font-weight:600;color:#45415A;margin-bottom:6px;flex:1;';
        var pclose = document.createElement('button');
        pclose.type = 'button';
        pclose.textContent = '✕';
        pclose.title = 'Close the crop preview';
        pclose.style.cssText = 'border:1px solid #E7E1F3;background:#fff;border-radius:6px;font:600 12px/1 "Plus Jakarta Sans",sans-serif;color:#45415A;padding:6px 8px;cursor:pointer;flex-shrink:0;';
        pclose.addEventListener('click', function () { _pfPreviewOpen = false; _pfPaintPreview(); });
        var pframe = document.createElement('div');
        pframe.style.cssText = 'width:300px;max-width:100%;height:180px;border-radius:12px;overflow:hidden;border:1px solid #E7E1F3;background:#F6F4FA;box-shadow:0 2px 8px rgba(26,24,41,.08);';
        var pimg = document.createElement('img');
        pimg.id = 'lok-pf-cover-preview';
        pimg.alt = 'Cover photo crop preview';
        pimg.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
        pframe.appendChild(pimg);
        plabRow.appendChild(plab); plabRow.appendChild(pclose);
        pw.appendChild(plabRow); pw.appendChild(pframe);
        strip.parentNode.insertBefore(pw, strip.nextSibling);
        _pfWireDrag(pimg, -1);            // -1 = "the active photo"
        // Pressing any thumb opens the preview for that photo (the drag wiring
        // already sets _pfActive; this just reveals the frame).
        if (!strip.dataset.lokPreviewOpener) {
          strip.dataset.lokPreviewOpener = '1';
          strip.addEventListener('pointerdown', function (ev) {
            var t = ev.target;
            if (t && t.tagName === 'IMG') { _pfPreviewOpen = true; setTimeout(_pfPaintPreview, 0); }
          });
        }
        _pfPaintPreview();
      }
      if (typeof _refreshNavStates === 'function') _refreshNavStates();
      // A gallery restored collapsed painted its summary before the photos
      // loaded — recompute it now that the count is real.
      var pfSec = document.getElementById('lok-portfolio-card');
      if (pfSec && pfSec._lokRefreshSummary) pfSec._lokRefreshSummary();
      var add = document.getElementById('lok-pf-add');
      if (add) add.style.display = _pfPhotos.length >= _PF_MAX ? 'none' : '';
      var pickB = document.getElementById('lok-pf-pick');
      if (pickB) pickB.style.display = _pfPhotos.length >= _PF_MAX ? 'none' : '';
      var vidB = document.getElementById('lok-pf-addvideo');
      if (vidB) vidB.style.display = _pfPhotos.length >= _PF_MAX ? 'none' : '';
      if (_pfPhotos.length >= _PF_MAX) { var vr = document.getElementById('lok-pf-vidrow'); if (vr) vr.style.display = 'none'; }
      try { _v7CoverRendered(); } catch (e7) {} // v7: the tile grid is drawn from this same list
    });
  }
  // "Make lead": move item i to position `to`, renumbering every row.
  function _pfMoveTo(i, to) {
    if (i === to || i < 0 || i >= _pfPhotos.length) return;
    var order = _pfPhotos.slice();
    var it = order.splice(i, 1)[0];
    order.splice(to, 0, it);
    var S = window.LokaliSupabaseAPI;
    Promise.all(order.map(function (r, k) { return S.photos.setSort('vendor', r.id, k + 1); })).then(_renderPortfolio);
  }
  function _pfSwap(i, j) {
    if (j < 0 || j >= _pfPhotos.length) return;
    var a = _pfPhotos[i], b = _pfPhotos[j];
    var S = window.LokaliSupabaseAPI;
    // Normalize to index-based sort so swaps are always meaningful even when
    // legacy rows share the same sort_order.
    Promise.all([
      S.photos.setSort('vendor', a.id, j + 1),
      S.photos.setSort('vendor', b.id, i + 1)
    ]).then(_renderPortfolio);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // UX REFRESH 2026-08-29 (F-approved mockup, artifact "Profile Page Refresh").
  // The page was ~6.5 screens of scroll; these passes cut it roughly in half
  // WITHOUT removing a single field:
  //   1. Short fields go two-column (Payments, Meet-the-Vendor pairs).
  //   2. The address moves from About-Your-Business into Business Information
  //      (operational data with phone/email, not storytelling).
  //   3. Filled set-once sections COLLAPSE to a one-line summary + Change
  //      (Market card, Logo, Categories & Areas, Payments; Meet-the-Vendor
  //      only once the intro is written). Inputs stay in the DOM hidden, so
  //      _getFormValues/SAVE read them unchanged.
  //   4. A completeness strip up top says what is done and the ONE next thing;
  //      nav pills get ✓ marks and a scrollspy active state.
  //   5. One sticky SAVE bar appears only while something is unsaved,
  //      replacing the two buttons that scrolled away.
  // Section headers keep their existing icons untouched (F 2026-08-29).
  // Everything is idempotent (guards by id) and degrades to the old layout if
  // a target element is missing.
  // ═══════════════════════════════════════════════════════════════════════
  function _rfSectionByHeading(re) {
    var heads = document.querySelectorAll('.section-heading');
    for (var i = 0; i < heads.length; i++) {
      if (re.test(heads[i].textContent || '')) return heads[i].closest ? heads[i].closest('section') : null;
    }
    return null;
  }
  function _rfInjectCss() {
    if (document.getElementById('lok-refresh-css')) return;
    var s = document.createElement('style');
    s.id = 'lok-refresh-css';
    s.textContent = [
      '.lok-2col{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 18px;align-items:start;}',
      '.lok-2col > *{min-width:0;}',
      '.lok-span2{grid-column:1 / -1;}',
      '.lok-sec-summary{flex:1;min-width:0;font:500 14px/1.5 "Plus Jakarta Sans",sans-serif;color:#6E6A85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.lok-chip-done{display:inline-flex;align-items:center;font:700 12px/1.3 "Plus Jakarta Sans",sans-serif;border-radius:100px;padding:2px 8px;background:#C6F2DB;color:#17634A;margin-left:8px;flex-shrink:0;}',
      '.lok-change-btn{font:700 14px/1 "Plus Jakarta Sans",sans-serif;color:#45415A;background:none;border:none;cursor:pointer;padding:12px 8px;min-height:44px;flex-shrink:0;}',
      '.lok-change-btn:hover{color:#45415A;}',
      // Every heading row spans its card — the logo section's head lived in a
      // 288px flex wrapper, so its (i)/Collapse floated mid-card with content
      // flowing beside it (F 2026-08-29; the head is also DOM-promoted to a
      // direct section child in _applyProfileRefresh).
      '.form-heading-div{width:100%;box-sizing:border-box;}',
      // EXPANDED rows float the title too (F 2026-09-01, measured): the
      // Collapse button makes every heading row 44px tall, and Webflow's
      // .section-heading align-self:flex-start pins the title to the row TOP —
      // 9px above the icon/button centerline. The v1.4.345 centering fix was
      // scoped to .lok-collapsed only; center the children in BOTH states.
      // (align-self only — margins/paddings stay, the icons keep their inset.)
      '.form-heading-div > *{align-self:center !important;}',
      '.lok-collapsed .form-heading-div{display:flex;align-items:center;gap:10px;margin-bottom:0;cursor:pointer;}',
      // The heading + icon keep their normal-page margins, which read as a
      // "floating" title once the row is a centered flex line — zero the
      // vertical box so every piece truly centers (F 2026-08-29).
      // align-self too: Webflow's .section-heading carries align-self:flex-start,
      // which silently beat the row's align-items:center — the real cause of
      // the "floating title" (F 2026-08-29; margins alone did not fix it).
      '.lok-collapsed .form-heading-div > *{margin-top:0 !important;margin-bottom:0 !important;padding-top:0 !important;padding-bottom:0 !important;align-self:center !important;}',
      // Heading-icon glyphs draw INSIDE their padding box, and the ORIGINAL
      // design insets them 5px within the 25px chip (F: padding:0 made the
      // glyphs oversized vs the expanded sections). Restore the uniform inset —
      // the only bug was the vertical-only strip that squashed the artwork.
      '.lok-collapsed .form-heading-div > img.heading-icon, .lok-collapsed .form-heading-div > svg{padding:5px !important;box-sizing:border-box !important;width:25px !important;height:25px !important;}',
      '.lok-collapsed .form-heading-div .section-heading{line-height:1.25;}',
      // Collapse/Change/Edit pin to the row\'s RIGHT in both states (F: the
      // expanded card\'s Collapse was hugging the title).
      '.form-heading-div .lok-change-btn{margin-left:auto;}',
      '.lok-collapsed{padding-top:6px;padding-bottom:6px;}',
      // completeness strip
      '#lok-complete-strip{background:#fff;border:1px solid #E7E1F3;border-radius:14px;padding:12px 16px;display:flex;align-items:center;gap:14px;margin:0 0 10px;font-family:"Plus Jakarta Sans",sans-serif;flex-wrap:wrap;}',
      '#lok-complete-ring{width:42px;height:42px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex-shrink:0;}',
      '#lok-complete-ring > div{width:32px;height:32px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;font:700 12px/1 "Plus Jakarta Sans",sans-serif;color:#45415A;}',
      // save bar — sticky inside the form column, so no sidebar math needed
      '#lok-savebar{position:sticky;bottom:10px;z-index:44;background:rgba(255,255,255,.97);border:1px solid #E7E1F3;border-radius:14px;box-shadow:0 6px 24px rgba(26,24,41,.12);padding:10px 16px;display:none;align-items:center;justify-content:space-between;gap:12px;margin-top:14px;font-family:"Plus Jakarta Sans",sans-serif;}',
      '#lok-savebar.on{display:flex;}',
      '#lok-savebar-note{font:600 14px/1.4 "Plus Jakarta Sans",sans-serif;color:#B0006A;min-width:0;}',
      // nav pill states (pills are <a> injected by _reorderProfileSections)
      '#lok-profile-nav a.lok-nav-active{border-color:#9478DC !important;color:#45415A !important;background:#EEE6FD !important;}',
      // Address block rhythm (F 2026-08-29, values MEASURED not eyeballed:
      // the relocated block had 0px between every piece). 4/10/8 on the
      // 4px scale: heading -> explainer 4, explainer -> input 10, input ->
      // required-note 8. Structure-matched (heading + its next sibling) so a
      // Webflow class rename degrades to no-margin, never a broken selector.
      '#lok-addr-block .input-heading{margin:0 0 4px !important;}',
      '#lok-addr-block .input-heading + div{margin:0 0 10px !important;line-height:1.5;}',
      '#lok-addr-block input{margin:0 !important;}',
      '#lok-addr-block .lok-addr-info{margin-top:8px !important;}',
      '@media (max-width: 767px){',
      '  .lok-2col{grid-template-columns:1fr;}',
      '  #lok-savebar{bottom:0;border-radius:14px 14px 0 0;margin-left:-8px;margin-right:-8px;}',
      // Collapsed rows on phones, DETERMINISTIC two lines (F 2026-08-29: the
      // wrap-based layout let the button fall under the checkmark and left the
      // summary hanging at the card edge): the ✓ chip hides (the summary
      // already says the section is filled), so line 1 is always icon + title +
      // button pinned right, and the summary is a spaced, indented second line.
      // Expanded section headers were FLOATING on phones (Webflow's mobile
      // margins inflate the gap) — pin the head 12px above its first field,
      // measured, and keep collapsed heads flush so the summary tucks 2px
      // under the title line instead of drifting.
      // Webflow's phone breakpoint gives the Business Information grid a FIXED
      // 362px column track (Designer artifact) — wider than a phone card's
      // content box, so every field ran off the right edge (F 2026-08-29,
      // measured: track 362px vs 334px box). Force the track fluid.
      '  .w-layout-grid{grid-template-columns:minmax(0,1fr) !important;}',
      '  .w-layout-grid > *{min-width:0;}',
      '  .form-heading-div{margin-bottom:12px !important;}',
      '  .lok-collapsed .form-heading-div{flex-wrap:wrap;margin-bottom:0 !important;row-gap:0 !important;}',
      '  .lok-collapsed .form-heading-div .section-heading{flex:1 1 auto;min-width:0;white-space:normal;}',
      '  .lok-collapsed .lok-chip-done{display:none !important;}',
      '  .lok-collapsed .lok-sec-summary{white-space:normal;flex:1 1 100%;order:9;margin:2px 0 0 35px !important;line-height:1.5;}',
      '  .lok-collapsed{padding-bottom:12px;}',
      '  .lok-collapsed .lok-change-btn{padding:10px 4px;}',
      // Phone number on phones (F 2026-08-29): country selector stacks ABOVE
      // the number input, both full width, 8px apart.
      '  .lokali-phone{flex-direction:column !important;gap:8px !important;align-items:stretch !important;}',
      '  .lokali-phone-country{width:100% !important;max-width:100% !important;}',
      '}'
    ].join('\n');
    document.head.appendChild(s);
  }
  // Pair up label+field nodes into a 2-col grid. ids = field ids in order;
  // each field's label is its previous .input-heading sibling. fullWidthIds
  // span both columns.
  function _rfTwoCol(container, ids, fullWidthIds) {
    if (!container || container.dataset.lok2col) return;
    container.dataset.lok2col = '1';
    var grid = document.createElement('div');
    grid.className = 'lok-2col';
    var moved = false;
    ids.forEach(function (id) {
      var f = document.getElementById(id);
      if (!f || !container.contains(f)) return;
      var label = f.previousElementSibling;
      var cell = document.createElement('div');
      if (fullWidthIds && fullWidthIds.indexOf(id) !== -1) cell.className = 'lok-span2';
      container.insertBefore(grid, f); // keeps the grid at the first field's position (no-op after first)
      if (label && /input-heading/.test(label.className || '')) cell.appendChild(label);
      cell.appendChild(f);
      grid.appendChild(cell);
      moved = true;
    });
    if (!moved && grid.parentNode) grid.parentNode.removeChild(grid);
  }
  // Remembered collapse state (F 2026-08-29: "the system should remember it").
  // Per-vendor, per-section, localStorage; absent key = the section's default.
  function _rfStateKey() { return 'lok_profile_collapse_v1:' + (_vendor && _vendor.id != null ? _vendor.id : '0'); }
  function _rfReadStates() {
    try { return JSON.parse(localStorage.getItem(_rfStateKey())) || {}; } catch (e) { return {}; }
  }
  function _rfWriteState(key, on) {
    try {
      var s = _rfReadStates();
      s[key] = !!on;
      localStorage.setItem(_rfStateKey(), JSON.stringify(s));
    } catch (e) {}
  }
  // Collapse a section card to its heading row + summary + Change. The button
  // TOGGLES (Change ⇄ Collapse, F 2026-08-29): expanding shows the full card,
  // collapsing hides it again and recomputes the summary (summaryFn), so an
  // edit made while open is reflected the moment the card closes.
  // opts: { key: persistence id, initial: boolean } — toggles are remembered.
  function _rfCollapse(section, summaryFn, changeLabel, opts) {
    if (!section || section.dataset.lokCollapsible) return;
    var head = section.querySelector('.form-heading-div');
    if (!head) return;
    section.dataset.lokCollapsible = '1';
    opts = opts || {};
    if (typeof summaryFn === 'string') { var s0 = summaryFn; summaryFn = function () { return s0; }; }
    var sum = document.createElement('span');
    sum.className = 'lok-sec-summary';
    var chip = document.createElement('span');
    chip.className = 'lok-chip-done';
    chip.textContent = '✓';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lok-change-btn';
    head.appendChild(chip);
    head.appendChild(sum);
    head.appendChild(btn);
    var hidden = [];
    function setCollapsed(on) {
      if (on) {
        // Hide everything except the heading — which may be NESTED in a wrapper
        // (the static Webflow sections wrap it), so hide along the ancestor
        // chain: at each level, hide the link's siblings, never the link itself.
        // Recomputed each time — the card's content can change while open.
        hidden = [];
        var chain = [];
        var walk = head;
        while (walk && walk !== section) { chain.push(walk); walk = walk.parentNode; }
        chain.forEach(function (link) {
          var parent = link.parentNode;
          if (!parent) return;
          for (var i = 0; i < parent.children.length; i++) {
            var ch = parent.children[i];
            if (ch === link) continue;
            if (ch.style.display !== 'none') { hidden.push([ch, ch.style.display]); ch.style.display = 'none'; }
          }
        });
        var t = '';
        try { t = summaryFn() || ''; } catch (e) {}
        sum.textContent = t;
      } else {
        hidden.forEach(function (p) { p[0].style.display = p[1]; });
        hidden = [];
      }
      section.dataset.lokCollapsed = on ? '1' : '';
      section.classList.toggle('lok-collapsed', on);
      chip.style.display = on ? '' : 'none';
      sum.style.display = on ? '' : 'none';
      btn.textContent = on ? (changeLabel || 'Change') : 'Collapse';
    }
    btn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var on = !section.dataset.lokCollapsed;
      setCollapsed(on);
      if (opts.key) _rfWriteState(opts.key, on);
    });
    head.addEventListener('click', function () {
      if (!section.dataset.lokCollapsed) return;
      setCollapsed(false);
      if (opts.key) _rfWriteState(opts.key, false);
    });
    section._lokExpand = function () { setCollapsed(false); if (opts.key) _rfWriteState(opts.key, false); };
    section._lokRefreshSummary = function () {
      if (!section.dataset.lokCollapsed) return;
      try { sum.textContent = summaryFn() || ''; } catch (e) {}
    };
    setCollapsed(opts.initial !== false);
  }
  var _rfHashDone = false;
  function _rfExpandAndGo(section) {
    if (!section) return;
    if (section._lokExpand) section._lokExpand();
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function _rfCategoryName() {
    var sel = _getCategorySelect();
    var id = sel && sel.value !== '' ? sel.value : (_vendor && _vendor.categories_id && _vendor.categories_id[0]);
    if (id == null || !_categories) return '';
    for (var i = 0; i < _categories.length; i++) {
      var c = _categories[i];
      if (String(c.id != null ? c.id : c.category_id) === String(id)) return c.name || c.category_name || '';
    }
    return '';
  }
  function _rfPayFilled() {
    var vals = [];
    ['venmo_username', 'cashapp_cashtag', 'paypalme_slug', 'zelle_contact', 'other_pay_url'].forEach(function (k) {
      if (_vendor && _vendor[k]) vals.push(k);
    });
    return vals;
  }
  function _rfEssentials() {
    var v = _vendor || {};
    var locs = (_selectedLocationIds && _selectedLocationIds.length) || (Array.isArray(v.locations_id) && v.locations_id.length);
    return [
      { key: 'name',     done: !!v.business_name,        label: 'business name',      sec: _rfSectionByHeading(/business information/i) },
      { key: 'category', done: !!(v.categories_id && v.categories_id.length) && !!locs, label: 'category and areas', sec: _rfSectionByHeading(/categories\s*&\s*locations/i) },
      { key: 'address',  done: !!v.address,              label: 'ZIP code',           sec: _rfSectionByHeading(/business information/i) },
      { key: 'desc',     done: !!v.business_description, label: 'business description', sec: _rfSectionByHeading(/about your business/i) },
      { key: 'tagline',  done: !!(v.business_tagline || v.tagline), label: 'tagline', sec: _rfSectionByHeading(/about your business/i) },
      { key: 'logo',     done: !!v.profile_photo,        label: 'logo',               sec: _rfSectionByHeading(/upload your logo|profile photo/i) }
    ];
  }
  function _rfInjectCompleteness() {
    var old = document.getElementById('lok-complete-strip');
    if (old) old.remove();
    var head = document.getElementById('lok-profile-head');
    if (!head || !head.parentNode) return;
    var es = _rfEssentials();
    var done = es.filter(function (e) { return e.done; }).length;
    var strip = document.createElement('div');
    strip.id = 'lok-complete-strip';
    var pct = Math.round((done / es.length) * 360);
    var ring = document.createElement('div');
    ring.id = 'lok-complete-ring';
    ring.style.background = 'conic-gradient(#9478DC 0 ' + pct + 'deg, #EEE6FD ' + pct + 'deg 360deg)';
    var inner = document.createElement('div');
    inner.textContent = done + '/' + es.length;
    ring.appendChild(inner);
    strip.appendChild(ring);
    var txt = document.createElement('div');
    txt.style.cssText = 'min-width:0;flex:1;';
    var line1 = document.createElement('div');
    line1.style.cssText = 'font:700 14px/1.4 "Plus Jakarta Sans",sans-serif;color:#45415A;';
    var line2 = document.createElement('div');
    line2.style.cssText = 'font:500 12px/1.5 "Plus Jakarta Sans",sans-serif;color:#6E6A85;';
    var next = null;
    for (var i = 0; i < es.length; i++) { if (!es[i].done) { next = es[i]; break; } }
    if (next) {
      line1.textContent = 'Your storefront basics: ' + done + ' of ' + es.length + ' done.';
      line2.textContent = 'Next: add your ' + next.label + '. ';
      var go = document.createElement('a');
      go.href = '#';
      go.textContent = 'Take me there →';
      go.style.cssText = 'color:#45415A;font-weight:700;text-decoration:none;';
      (function (sec) {
        go.addEventListener('click', function (ev) { ev.preventDefault(); _rfExpandAndGo(sec); });
      })(next.sec);
      line2.appendChild(go);
    } else if (_vendor && !_vendor.owner_bio) {
      line1.textContent = 'Your storefront basics are all set.';
      line2.textContent = 'One idea: a short personal intro. Personal sells. ';
      var go2 = document.createElement('a');
      go2.href = '#';
      go2.textContent = 'Add it →';
      go2.style.cssText = 'color:#45415A;font-weight:700;text-decoration:none;';
      go2.addEventListener('click', function (ev) { ev.preventDefault(); _rfExpandAndGo(document.getElementById('lok-about-you')); });
      line2.appendChild(go2);
    } else {
      line1.textContent = 'Your storefront profile is complete.';
      line2.textContent = 'Everything below is live on your public page.';
    }
    txt.appendChild(line1); txt.appendChild(line2);
    strip.appendChild(txt);
    head.parentNode.insertBefore(strip, head.nextSibling);
  }
  function _refreshNavStates() {
    var nav = document.getElementById('lok-profile-nav');
    if (!nav) return;
    var v = _vendor || {};
    var doneBySec = {
      'lok-portfolio-card': _pfPhotos && _pfPhotos.length > 0,
      'lok-card-photo': !!v.card_photo_url,
      'lok-sec-logo': !!v.profile_photo,
      'lok-sec-business': !!(v.business_name && v.address),
      'lok-about-you': !!v.owner_bio,
      'lok-pay-card': _rfPayFilled().length > 0
    };
    var links = nav.querySelectorAll('a');
    links.forEach(function (a) {
      var id = (a.getAttribute('href') || '').replace('#', '');
      var base = a.textContent.replace(/\s*✓$/, '');
      a.textContent = doneBySec[id] ? base + ' ✓' : base;
    });
  }
  function _rfScrollspy() {
    if (window.__lokScrollspy || !('IntersectionObserver' in window)) return;
    var nav = document.getElementById('lok-profile-nav');
    if (!nav) return;
    window.__lokScrollspy = true;
    var links = nav.querySelectorAll('a');
    var byId = {};
    links.forEach(function (a) { byId[(a.getAttribute('href') || '').replace('#', '')] = a; });
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        links.forEach(function (a) { a.classList.remove('lok-nav-active'); });
        var a = byId[en.target.id];
        if (a) a.classList.add('lok-nav-active');
      });
    }, { rootMargin: '-15% 0px -70% 0px' });
    Object.keys(byId).forEach(function (id) {
      var sec = document.getElementById(id);
      if (sec) obs.observe(sec);
    });
  }
  var _rfDirtySection = '';
  // "✓ All changes saved" appears only AFTER a save this visit (F 2026-08-29:
  // it should confirm an action, not greet you on load).
  var _rfHasSaved = false;
  // Bar ALWAYS visible (F: an appearing-only bar reads as a missing SAVE
  // button): resting = no note + dimmed button (or the saved confirmation
  // after a save); dirty = amber note naming the section + active SAVE.
  function _refreshSaveBar() {
    var bar = document.getElementById('lok-savebar');
    if (!bar) return;
    bar.classList.add('on');
    var note = document.getElementById('lok-savebar-note');
    if (note) {
      note.textContent = _dirty
        ? (_rfDirtySection ? '● Unsaved changes in ' + _rfDirtySection : '● Unsaved changes')
        : (_rfHasSaved ? '✓ All changes saved' : '');
      note.style.color = _dirty ? '#B0006A' : '#17634A';
    }
    var btn = document.getElementById(SAVE_BTN);
    if (btn && !_saving) {
      btn.style.opacity = _dirty ? '' : '0.45';
      btn.style.pointerEvents = _dirty ? '' : 'none';
    }
  }
  function _rfInjectSaveBar() {
    // The old buttons hide on EVERY pass — the bottom clone is injected by
    // bindEvents BETWEEN the two populateUI runs, so the first pass can't see it.
    var oldRow0 = document.getElementById('lok-save-row');
    if (oldRow0) oldRow0.style.display = 'none';
    var bottom0 = document.getElementById(SAVE_BTN_BOTTOM);
    if (bottom0 && bottom0.parentNode) bottom0.parentNode.style.display = 'none';
    // Save-and-undo step 2 (F 2026-11-23 'Yes, start step 2'): Profile saves as
    // you go, so the floating Save bar is gone. The real Save button stays in
    // the DOM (hidden) so save() and its id lookups keep working.
    if (window.__lokAutoSaveWired) return;
    window.__lokAutoSaveWired = true;
    var topBtn0 = document.getElementById(SAVE_BTN);
    if (topBtn0) topBtn0.style.display = 'none';
    document.addEventListener('input', _rfDirtyPing, true);
    document.addEventListener('change', _rfDirtyPing, true);
    document.addEventListener('change', _autoOnChange, true);
    document.addEventListener('focusout', _autoOnLeave, true);
    return;
    // (old bar below, kept for reference; never reached)
    if (document.getElementById('lok-savebar')) return;
    var topBtn = document.getElementById(SAVE_BTN);
    if (!topBtn) return;
    var container = document.getElementById('lok-profile-head') && document.getElementById('lok-profile-head').parentNode;
    if (!container) return;
    var bar = document.createElement('div');
    bar.id = 'lok-savebar';
    var note = document.createElement('span');
    note.id = 'lok-savebar-note';
    note.textContent = '● Unsaved changes';
    bar.appendChild(note);
    // Move the REAL save button in (same node — bindEvents' click handler and
    // _setSaving's id lookups keep working untouched).
    topBtn.style.margin = '0';
    bar.appendChild(topBtn);
    container.appendChild(bar);
    var oldRow = document.getElementById('lok-save-row');
    if (oldRow) oldRow.style.display = 'none';
    var bottom = document.getElementById(SAVE_BTN_BOTTOM);
    if (bottom && bottom.parentNode) bottom.parentNode.style.display = 'none';
    // Mirror the dirty-guard's triggers to update the bar and name the section.
    document.addEventListener('input', _rfDirtyPing, true);
    document.addEventListener('change', _rfDirtyPing, true);
    _refreshSaveBar(); // paint the resting "All changes saved" state right away
  }
  function _rfDirtyPing(e) {
    if (_populating) return;
    var t = e.target;
    if (!t || t.type === 'file') return;
    var tag = t.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') return;
    // Photo-adjacent inputs autosave (video url field) — no bar for those.
    if (t.id === 'lok-pf-vidurl') return;
    var sec = t.closest ? t.closest('section') : null;
    var h = sec && sec.querySelector ? sec.querySelector('.section-heading') : null;
    _rfDirtySection = h ? (h.textContent || '').trim().replace(/\s*✓$/, '') : '';
    _dirty = true; // same semantics as the dirty-guard's mark() — belt and braces
    _autoField = t; _editSeq++;
    setTimeout(_refreshSaveBar, 0);
  }
  // ── Save as you go (save-and-undo step 2, F 2026-11-23) ─────────────────────
  // A field saves when the vendor leaves it (focusout) or, for pickers,
  // checkboxes and selects, when it changes. It reuses save() exactly: the
  // same full payload, the same checks and the same server-side address
  // lookup. Success shows a small 'Saved' under the field instead of a popup;
  // a problem shows under the field in plain words and the page keeps
  // warning before leaving until it saves.
  var _autoField = null, _editSeq = 0, _autoTimer = null, _autoAgain = false;
  function _isTextish(t) {
    if (!t || !t.tagName) return false;
    if (t.tagName === 'TEXTAREA') return true;
    if (t.tagName !== 'INPUT') return false;
    var ty = String(t.type || 'text').toLowerCase();
    return ty !== 'checkbox' && ty !== 'radio' && ty !== 'file';
  }
  function _autoSoon(ms) {
    clearTimeout(_autoTimer);
    _autoTimer = setTimeout(function () {
      if (!_dirty) return;
      // The address box shows Google suggestions; wait while they are open.
      var pac = document.querySelector('.pac-container');
      var addr = _getAddressEl && _getAddressEl();
      if (addr && document.activeElement === addr && pac && pac.offsetParent !== null) return _autoSoon(800);
      if (_saving) { _autoAgain = true; return; }
      save({ auto: true });
    }, ms == null ? 350 : ms);
  }
  // Only the profile form itself: the header search box, the menu and the
  // notification bell never trigger a save.
  function _inProfile(t) {
    var h = document.getElementById('lok-profile-head');
    var c = h && h.parentNode;
    return !!(c && t && c.contains(t));
  }
  function _autoOnChange(e) {
    if (_populating) return;
    var t = e.target;
    if (!_inProfile(t)) return;
    if (!t || t.type === 'file' || t.id === 'lok-pf-vidurl') return;
    if (_isTextish(t)) return; // text fields save when you leave them
    if (t.tagName === 'INPUT' || t.tagName === 'SELECT') _autoSoon(300);
  }
  function _autoOnLeave(e) {
    if (_populating || !_dirty) return;
    var t = e.target;
    if (!_inProfile(t) || !_isTextish(t) || t.id === 'lok-pf-vidurl') return;
    _autoSoon(t === (_getAddressEl && _getAddressEl()) ? 900 : 300);
  }
  function _autoMark(el, ok, text) {
    if (!el || !el.parentNode) return;
    var host = el.closest && (el.closest('.iti') || el.closest('.lokali-phone') || el);
    host = host || el;
    if (!ok) { try { _v7Reveal(el); if (/service area/i.test(text || '') && _v7.folds.cat) _v7.folds.cat.set(true); } catch (e7) {} } // v7: a problem inside a folded row opens the row
    var tick = host.parentNode.querySelector(':scope > .lok-autosave-note');
    if (!tick) {
      tick = document.createElement('div'); tick.className = 'lok-autosave-note';
      host.parentNode.insertBefore(tick, host.nextSibling);
    }
    tick.style.cssText = 'font:600 12px/1.4 "Plus Jakarta Sans",sans-serif;margin:4px 0 2px;' + (ok ? 'color:#17634A;' : 'color:#B0006A;');
    tick.textContent = ok ? '\u2713 Saved' : text;
    clearTimeout(tick._t);
    if (ok) tick._t = setTimeout(function () { if (tick.parentNode) tick.parentNode.removeChild(tick); }, 2600);
  }
  function _rfMoveAddress() {
    var bizSec = _rfSectionByHeading(/business information/i);
    var addrInput = _getAddressEl();
    if (!bizSec || !addrInput || bizSec.dataset.lokAddr) return;
    var aboutSec = addrInput.closest('section');
    if (!aboutSec || aboutSec === bizSec) return; // already there / unknown layout
    // Collect the address block: its heading, the explainer line(s) before the
    // input, the input, and everything after it up to the next input-heading
    // (the "Required: why we ask" note) — moved as one wrapper.
    var col = addrInput.parentNode;
    var nodes = [];
    var start = null;
    var cur = addrInput;
    while (cur && cur.previousElementSibling) {
      var p = cur.previousElementSibling;
      if (/input-heading/.test(p.className || '') && /address/i.test(p.textContent || '')) { start = p; break; }
      if (/input-heading/.test(p.className || '')) break; // some other field's label — stop
      cur = p;
    }
    if (!start) return;
    var n = start;
    while (n) {
      var nx = n.nextElementSibling;
      nodes.push(n);
      if (n === addrInput) {
        // include trailing non-heading notes (required/why-we-ask, error slots)
        while (nx && !/input-heading/.test(nx.className || '') && nx.tagName !== 'SECTION') {
          nodes.push(nx);
          var nx2 = nx.nextElementSibling;
          nx = nx2;
        }
        break;
      }
      n = nx;
    }
    if (!nodes.length) return;
    bizSec.dataset.lokAddr = '1';
    var wrap = document.createElement('div');
    wrap.id = 'lok-addr-block';
    wrap.style.cssText = 'margin-top:12px;min-width:0;';
    nodes.forEach(function (nd) { wrap.appendChild(nd); });
    // AFTER the Webflow grid, never inside it — its cells carry explicit
    // per-node placement, so a foreign child displaces every column.
    var grid = bizSec.querySelector('.w-layout-grid');
    if (grid && grid.parentNode) grid.parentNode.insertBefore(wrap, grid.nextSibling);
    else bizSec.appendChild(wrap);
  }
  function _applyProfileRefresh() {
    try {
      _rfInjectCss();
      // Promote any NESTED heading row to a direct child of its section (the
      // static logo card wraps its head in a 288px flex div, which floated the
      // (i)/Collapse mid-card and let content flow beside it). Direct-child
      // heads also make the collapse chain trivial. Idempotent by nature.
      document.querySelectorAll('section .form-heading-div').forEach(function (h) {
        var sec = h.closest('section');
        if (sec && h.parentNode !== sec) sec.insertBefore(h, sec.firstChild);
      });
      // 2-col passes
      var pay = document.getElementById('lok-pay-card');
      if (pay) {
        _rfTwoCol(pay.querySelector('.div-block-47') || pay, ['input-venmo', 'input-cashapp', 'input-paypal', 'input-zelle', 'input-otherpay-url', 'input-otherpay-label']);
      }
      var about = document.getElementById('lok-about-you');
      if (about) {
        _rfTwoCol(about.querySelector('.div-block-47') || about, ['input-owner-name', 'input-owner-languages', 'input-owner-bio'], ['input-owner-bio']);
      }
      _rfMoveAddress();
      // collapse passes (filled set-once sections only)
      // EVERY card is collapsible (F 2026-08-29) and toggles are REMEMBERED
      // per vendor (localStorage). Absent memory = the default: filled
      // set-once sections start collapsed, working sections start open.
      var v = _vendor || {};
      var states = _rfReadStates();
      function coll(section, key, summaryFn, changeLabel, defaultCollapsed) {
        if (!section) return;
        var initial = (key in states) ? !!states[key] : !!defaultCollapsed;
        _rfCollapse(section, summaryFn, changeLabel, { key: key, initial: initial });
      }
      var logoSec = _rfSectionByHeading(/upload your logo|profile photo/i);
      if (logoSec && !logoSec.id) logoSec.id = 'lok-sec-logo';
      var catSec = _rfSectionByHeading(/categories\s*&\s*locations/i);
      var bizSec = _rfSectionByHeading(/business information/i);
      var aboutBizSec = _rfSectionByHeading(/about your business/i);
      if (aboutBizSec && !aboutBizSec.id) aboutBizSec.id = 'lok-sec-about'; // deep-link target for the Insights checkup
      var locCount = (_selectedLocationIds && _selectedLocationIds.length) || (Array.isArray(v.locations_id) ? v.locations_id.length : 0);
      // v7 (F 2026-12-07): sections no longer fold as a whole; three set-once
      // rows fold instead (_v7Apply), and the basics line is drawn there too.
      if (!_V7) {
      if (_PF_MAX > 0) {
        coll(document.getElementById('lok-portfolio-card'), 'gallery', function () {
          var n = _pfPhotos ? _pfPhotos.length : 0;
          if (_PF_MAX === 1) return n ? 'Your cover photo is set' : 'Add one photo to the top of your public page';
          return n ? n + ' of ' + _PF_MAX + ' items in your public gallery' : 'Add photos and video to the top of your public page';
        }, 'Edit', false);
      } else {
        // Free-plan locked gallery: one line, See plans goes to pricing —
        // never the first thing a Free vendor scrolls into, and not toggleable.
        var pf = document.getElementById('lok-portfolio-card');
        _rfCollapse(pf, 'A Pro & Featured feature: the photo gallery at the top of your page.', 'See plans', { initial: true });
        if (pf) {
          var b = pf.querySelector('.lok-change-btn');
          if (b) { var nb = b.cloneNode(true); b.parentNode.replaceChild(nb, b); nb.addEventListener('click', function () { window.location.href = '/pricing'; }); }
        }
      }
      coll(document.getElementById('lok-card-photo'), 'card_photo',
        'Chosen. Shoppers see it on your card in The Market.', 'Change', !!v.card_photo_url);
      coll(logoSec, 'logo', 'Uploaded. Shown beside your name everywhere.', 'Change', !!v.profile_photo);
      coll(bizSec, 'business', function () {
        var nm = _getValueByAnyId(['input-business-name', 'business-name', 'business_name']) || v.business_name || '';
        var em = _getValueByAnyId(['contact-email', 'input-contact-email']) || v.contact_email || '';
        return nm + (em ? ' · ' + em : '');
      }, 'Edit', false);
      coll(aboutBizSec, 'about_business', function () {
        var tg = _getValueByAnyId(['input-tagline', 'tagline', 'business-tagline', 'business_tagline']) || v.business_tagline || v.tagline || '';
        return tg || 'Your description and tagline';
      }, 'Edit', false);
      coll(catSec, 'categories', function () {
        var n = (_selectedLocationIds && _selectedLocationIds.length) || 0;
        var catName = _rfCategoryName();
        return (catName ? catName + ' · ' : '') + 'Serving ' + n + ' area' + (n === 1 ? '' : 's');
      }, 'Change', !!(v.categories_id && v.categories_id.length && locCount));
      coll(about, 'meet_vendor', function () {
        var nm = document.getElementById('input-owner-name');
        var lg = document.getElementById('input-owner-languages');
        var a = nm && nm.value.trim() ? nm.value.trim() : 'Introduce the person behind the business';
        var b2 = lg && lg.value.trim() ? ' · ' + lg.value.trim() : '';
        return a + b2;
      }, 'Edit', !!v.owner_bio);
      coll(pay, 'payments', function () {
        var names = { venmo_username: 'Venmo', cashapp_cashtag: 'Cash App', paypalme_slug: 'PayPal', zelle_contact: 'Zelle', other_pay_url: 'Link' };
        var labels = _rfPayFilled().map(function (k) { return names[k]; });
        return (labels.length ? labels.join(' · ') + ' linked. ' : '') + 'Now on the Payments page';
      }, 'Open', _rfPayFilled().length > 0);
      _rfInjectCompleteness();
      } // end !_V7
      _refreshNavStates();
      _rfScrollspy();
      _rfInjectSaveBar();
      // Deep links from the Insights "Storefront checkup" (2026-09-16), e.g.
      // /vendor-dashboard/profile#lok-sec-about: the section ids only exist
      // once this layer has run and a collapsed section hides its fields, so
      // the browser's own hash jump lands on nothing. Expand + scroll once.
      if (!_rfHashDone) {
        var hh = (location.hash || '').replace(/^#/, '');
        var ht = hh && /^lok-/.test(hh) ? document.getElementById(hh) : null;
        // #lok-field-<inputId> (Insights "Get featured", 2026-09-27): expand
        // whichever collapsed section holds that input, scroll to it, focus it.
        var fm = hh && hh.match(/^lok-field-(.+)$/);
        var fEl = fm ? document.getElementById(fm[1]) : null;
        if (fEl) {
          _rfHashDone = true;
          setTimeout(function () {
            var sec = fEl.parentNode;
            while (sec && sec !== document.body && !sec._lokExpand) sec = sec.parentNode;
            if (sec && sec._lokExpand) sec._lokExpand();
            fEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            try { fEl.focus({ preventScroll: true }); } catch (e0) { fEl.focus(); }
          }, 60);
        } else if (ht) { _rfHashDone = true; setTimeout(function () { _rfExpandAndGo(ht); }, 60); }
      }
    } catch (e) { console.warn('[ProfilePage] refresh layer skipped:', e); }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // V7 "PROFILE, SHORTER" (F 2026-12-07; drawing + measurements:
  // docs/design/dashboard-rest-2026-12/profile/shorter/index.html).
  // A LATE pass over the page the builders above already made. It moves the
  // existing nodes (never recreates an input, so ids, listeners, autosave and
  // validation are untouched) into five sections:
  //   About your business -> Cover photos -> Your card in The Market ->
  //   How customers reach you -> Meet the vendor
  // and adds the new chrome around them: thin section heads, three folded
  // rows, photo tiles + one sheet, the card preview, the Call/Text/WhatsApp
  // chips and (1200px and up) the side column.
  // What it deliberately does NOT do:
  //   - rename an id, a data key, a session key or a deep-link hash;
  //   - write anything itself: every save goes through the functions above
  //     (save(), _cardPhotoChoose, _pfMoveTo/_pfSwap, the hidden photo rows'
  //     own Replace / Remove buttons and "Made with AI" tick box);
  //   - change the old section headings' text: they stay in the DOM, hidden,
  //     because _rfSectionByHeading finds sections by those words.
  // The old photo rows (#lok-pf-strip) are still rendered, hidden, and are the
  // single source of the Replace / Remove / Made-with-AI behaviour.
  // Idempotent: populateUI() runs twice per load.
  // ═══════════════════════════════════════════════════════════════════════
  var _V7 = true;
  var _v7 = { built: false, folds: {}, pfLoaded: false, pfSig: null, raf: 0, refocus: null, sheetPaint: null, hashDone: false, logoOpen: false };
  var _V7F = '"Plus Jakarta Sans",system-ui,-apple-system,sans-serif';

  function _v7El(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function _v7ById(ids) {
    for (var i = 0; i < ids.length; i++) { var e = document.getElementById(ids[i]); if (e) return e; }
    return null;
  }
  function _v7Css() {
    if (document.getElementById('lok7-css')) return;
    var F = '#wf-form-Business-Profile';
    var s = document.createElement('style');
    s.id = 'lok7-css';
    s.textContent = [
      // ---- page frame
      'html.lok7 .div-block-39 > .div-block-45{display:none !important;}',
      'html.lok7 #lok-help-col,html.lok7 #lok-pay-card,html.lok7 #lok-v7-navstub,html.lok7 #lok-save-row,html.lok7 #lok-pf-strip,html.lok7 #lok-pf-preview-wrap,html.lok7 #lok-card-photo-strip{display:none !important;}',
      'html.lok7 .lok7-gone{display:none !important;}',
      'html.lok7 ' + F + '{font-family:' + _V7F + ';color:#45415A;max-width:640px;margin-bottom:48px;}',
      'html.lok7 ' + F + ' section.section-12{background:transparent !important;border:0 !important;box-shadow:none !important;border-radius:0 !important;padding:0 !important;margin:0 !important;width:auto !important;max-width:none !important;scroll-margin-top:76px;}',
      'html.lok7 ' + F + ' .form-heading-div,html.lok7 ' + F + ' .div-block-52{display:none !important;}',
      'html.lok7 ' + F + ' .w-layout-grid{display:block;}',
      'html.lok7 ' + F + ' .div-block-47,html.lok7 ' + F + ' .div-block-48{display:block !important;width:auto !important;max-width:none !important;margin:0 !important;padding:0 !important;}',
      'html.lok7 #lok-sec-logo[hidden],html.lok7 .lok7-fold-body[hidden],html.lok7 .lok7-can[hidden]{display:none !important;}',
      // ---- top of page
      '#lok-profile-head .lok7-title{font:800 28px/1.2 ' + _V7F + ';color:#45415A;margin:0 0 8px;letter-spacing:-.01em;}',
      '@media (min-width:600px){#lok-profile-head .lok7-title{font-size:32px;}}',
      '#lok-profile-head .lok7-live{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin:0 0 12px;font:600 14px/1.4 ' + _V7F + ';color:#6E6A85;}',
      '#lok-profile-head .lok7-live i{width:8px;height:8px;border-radius:50%;background:#17634A;display:inline-block;}',
      '#lok-profile-head .lok7-live b{color:#17634A;font-weight:600;}',
      '#lok-profile-head .lok7-live a{color:#45415A;font-weight:600;text-decoration:underline;text-underline-offset:3px;display:inline-flex;align-items:center;min-height:44px;}',
      '#lok-profile-head .lok7-saves{font:400 14px/1.45 ' + _V7F + ';color:#6E6A85;margin:0 0 12px;}',
      'html.lok7 #lok-complete-strip{background:none;border:0;border-top:1px solid #E7E1F3;border-bottom:1px solid #E7E1F3;border-radius:0;padding:10px 0;margin:0;display:flex;flex-wrap:nowrap;align-items:center;gap:14px;font-family:' + _V7F + ';}',
      '.lok7-ring{flex:none;width:48px;height:48px;border-radius:50%;display:flex;align-items:center;justify-content:center;}',
      '.lok7-ring > span{width:38px;height:38px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;font:800 12px/1 ' + _V7F + ';color:#45415A;}',
      '.lok7-bt{flex:1;min-width:0;}',
      '.lok7-bt1{font:700 16px/1.3 ' + _V7F + ';color:#45415A;}',
      '.lok7-bt2{font:400 14px/1.4 ' + _V7F + ';color:#6E6A85;}',
      // ---- quiet buttons and links (no violet on this page: everything saves as you go)
      '.lok7-change{flex:none;min-height:44px;min-width:44px;padding:0 8px;border:0;background:none;border-radius:10px;font:600 14px/1 ' + _V7F + ';color:#45415A;cursor:pointer;white-space:nowrap;}',
      '.lok7-change:hover{background:#F6F4FA;}',
      '.lok7-link{border:0;background:none;padding:0 2px;min-height:44px;font:600 14px/1.2 ' + _V7F + ';color:#45415A;text-decoration:underline;text-underline-offset:3px;cursor:pointer;}',
      '.lok7-change:focus-visible,.lok7-link:focus-visible,.lok7-tile:focus-visible,.lok7-chipbtn:focus-visible,.lok7-sh-row:focus-visible,.lok7-sh-x:focus-visible,.lok7-mini:focus-visible,.lok7-frame:focus-visible{outline:3px solid #9478DC;outline-offset:2px;}',
      // ---- sections: thin heads, no boxes
      '.lok7-h{font:800 19px/1.3 ' + _V7F + ';color:#45415A;margin:40px 0 4px;letter-spacing:-.01em;}',
      // ---- 2026-12-07 (F: 'hard to tell what's a section... looks like one big form'): each
      // section is its own white card with a number and, once complete, a Done tag. The number and
      // the tag are drawn by CSS from data-n / data-done on the heading, so the heading's words
      // (which other code reads) stay exactly as they were.
      'html.lok7 ' + F + ' section.section-12.lok7-card{background:#fff !important;border:1px solid #D3C6F1 !important;border-radius:16px !important;padding:16px 16px 18px !important;margin:16px 0 0 !important;}',
      '@media (min-width:600px){html.lok7 ' + F + ' section.section-12.lok7-card{padding:20px 22px 22px !important;}}',
      'html.lok7 .lok7-card > .lok7-h{margin:0 0 4px;display:flex;align-items:center;gap:10px;}',
      'html.lok7 .lok7-card > .lok7-h[data-n]::before{content:attr(data-n);flex:none;width:26px;height:26px;border-radius:50%;background:#EEE6FD;color:#6002EE;font:700 13px/26px ' + _V7F + ';text-align:center;letter-spacing:0;}',
      'html.lok7 .lok7-card > .lok7-h[data-done="1"]::after{content:"Done";margin-left:auto;flex:none;font:600 12.5px/1 ' + _V7F + ';letter-spacing:0;color:#17634A;background:#EAFAF2;border-radius:999px;padding:6px 10px;}',
      'html.lok7 .lok7-card .lok7-fold-ck{width:0;overflow:hidden;}',
      'html.lok7 .lok7-card .lok7-fold-ck + .lok7-fold-txt{margin-left:-12px;}',
      'html.lok7 .lok7-card .lok7-fold{border-bottom:0;margin-bottom:-10px;}',
      'html.lok7 .lok7-card .lok7-fold-body{padding-bottom:14px;}',
      'html.lok7 #lok-complete-strip{margin-bottom:4px;}',
      '.lok7-sub{font:400 14px/1.45 ' + _V7F + ';color:#6E6A85;margin:0 0 4px;}',
      // ---- fields
      'html.lok7 ' + F + ' .input-heading{font:600 14px/1.4 ' + _V7F + ' !important;color:#45415A !important;margin:16px 0 6px !important;opacity:1 !important;text-transform:none !important;letter-spacing:0 !important;}',
      'html.lok7 ' + F + ' .input-heading.lok7-note{font-weight:400 !important;color:#6E6A85 !important;margin:0 0 4px !important;}',
      'html.lok7 ' + F + ' .text-block-22,html.lok7 ' + F + ' .location-hint,html.lok7 ' + F + ' .category-hint{font:400 14px/1.45 ' + _V7F + ' !important;color:#6E6A85 !important;margin:0 0 8px !important;}',
      'html.lok7 ' + F + ' .w-input,html.lok7 ' + F + ' .w-select,html.lok7 ' + F + ' .lokali-phone-number,html.lok7 ' + F + ' .lokali-phone-country,html.lok7 ' + F + ' #textarea-description{font-family:' + _V7F + ' !important;font-size:16px !important;line-height:1.4 !important;color:#45415A !important;background-color:#fff !important;border:1.5px solid #9478DC !important;border-radius:12px !important;box-shadow:none !important;min-height:48px !important;padding:11px 14px !important;margin:0 !important;width:100% !important;max-width:100% !important;box-sizing:border-box !important;}',
      'html.lok7 ' + F + ' input.w-input,html.lok7 ' + F + ' .lokali-phone-number,html.lok7 ' + F + ' .lokali-phone-country{height:48px !important;padding-top:0 !important;padding-bottom:0 !important;}',
      'html.lok7 ' + F + ' .lokali-phone-country{padding-right:30px !important;}',
      'html.lok7 ' + F + ' .w-input:focus,html.lok7 ' + F + ' .w-select:focus,html.lok7 ' + F + ' .lokali-phone-number:focus,html.lok7 ' + F + ' .lokali-phone-country:focus,html.lok7 ' + F + ' #textarea-description:focus{border-color:#45415A !important;outline:3px solid #EEE6FD !important;outline-offset:0 !important;box-shadow:none !important;}',
      'html.lok7 ' + F + ' .w-input::placeholder,html.lok7 ' + F + ' .lokali-phone-number::placeholder,html.lok7 ' + F + ' #textarea-description::placeholder{color:#8A84A3 !important;}',
      'html.lok7 ' + F + ' #input-tagline{height:76px !important;resize:vertical;}',
      '@supports (field-sizing:content){html.lok7 ' + F + ' #input-tagline{height:auto !important;field-sizing:content;}}',
      'html.lok7 ' + F + ' #textarea-description{min-height:120px !important;}',
      'html.lok7 ' + F + ' .lokali-phone{margin-bottom:0 !important;}',
      '@media (min-width:768px){html.lok7 ' + F + ' .lokali-phone-country{width:200px !important;flex:0 0 200px !important;}}',
      'html.lok7 #input-tagline-count-wrap{margin:0 !important;font:400 12px/1.4 ' + _V7F + ' !important;color:#6E6A85 !important;text-align:right !important;white-space:nowrap;}',
      '.lok7-tagrow{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-top:4px;}',
      '.lok7-tagrow::before,.lok7-tagrow::after{display:none !important;}',
      '.lok7-hint{font:400 12px/1.4 ' + _V7F + ';color:#6E6A85;}',
      'html.lok7 ' + F + ' .lok-desc-words{margin:4px 0 0 !important;}',
      'html.lok7 #lok-addr-block{margin-top:0 !important;}',
      'html.lok7 #lok-addr-block .input-heading{margin:16px 0 6px !important;}',
      'html.lok7 #lok-addr-block .text-block-22{display:none !important;}',
      'html.lok7 ' + F + ' .lok-addr-info-btn{min-height:44px;text-decoration:underline;text-underline-offset:3px;}',
      'html.lok7 ' + F + ' a.link{font:600 14px/1.4 ' + _V7F + ' !important;color:#45415A !important;text-decoration:underline !important;text-underline-offset:3px;display:inline-flex;align-items:center;min-height:44px;}',
      // category + area pills: no lavender box behind them, 44px, on = deeper lavender
      'html.lok7 ' + F + ' .category-pills,html.lok7 ' + F + ' .location-multi{background:none !important;padding:0 !important;border-radius:0 !important;}',
      'html.lok7 ' + F + ' .category-pill,html.lok7 ' + F + ' .location-pill{min-height:44px;border:1.5px solid #8A84A3;color:#45415A;font-size:14px;font-weight:600;box-sizing:border-box;}',
      'html.lok7 ' + F + ' .category-pill:hover,html.lok7 ' + F + ' .location-pill:hover{border-color:#45415A;color:#45415A;}',
      'html.lok7 ' + F + ' .category-pill.is-on,html.lok7 ' + F + ' .location-pill.is-on,html.lok7 ' + F + ' .category-pill.is-on:hover,html.lok7 ' + F + ' .location-pill.is-on:hover{background:#9478DC;border-color:#9478DC;color:#fff;}',
      'html.lok7 ' + F + ' .category-pill:focus-visible,html.lok7 ' + F + ' .location-pill:focus-visible{outline:3px solid #9478DC;outline-offset:2px;}',
      'html.lok7 ' + F + ' .location-count{font-size:12px !important;color:#6E6A85 !important;}',
      // ---- folded rows
      '.lok7-fold{border-top:1px solid #E7E1F3;border-bottom:1px solid #E7E1F3;margin-top:20px;}',
      '.lok7-fold-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:12px;min-height:64px;cursor:pointer;}',
      '.lok7-fold-ck{flex:none;width:20px;display:flex;align-items:center;justify-content:center;color:#17634A;font:800 16px/1 ' + _V7F + ';}',
      '.lok7-fold-ck.todo::before{content:"";width:12px;height:12px;border-radius:50%;border:1.5px solid #B9B0D3;box-sizing:border-box;}',
      '.lok7-fold-av{flex:none;width:40px;height:40px;border-radius:50%;background:#EEE6FD;overflow:hidden;display:flex;align-items:center;justify-content:center;font:700 14px/1 ' + _V7F + ';color:#45415A;}',
      '.lok7-fold-av img{width:100%;height:100%;object-fit:cover;display:block;}',
      '.lok7-fold-txt{flex:1;min-width:0;}',
      '.lok7-fold-t{font:700 16px/1.3 ' + _V7F + ';color:#45415A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.lok7-fold-s{font:400 14px/1.4 ' + _V7F + ';color:#6E6A85;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.lok7-fold-body{padding:0 0 20px;}',
      // ---- cover photo tiles
      '.lok7-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:12px 0 8px;}',
      '@media (min-width:600px){.lok7-tiles{grid-template-columns:repeat(5,minmax(0,1fr));}}',
      '.lok7-tile{position:relative;display:block;width:100%;aspect-ratio:4 / 3;border-radius:12px;overflow:hidden;border:0;padding:0;margin:0;background:#EEE6FD;cursor:pointer;font-family:' + _V7F + ';-webkit-appearance:none;appearance:none;}',
      '.lok7-tile img{width:100%;height:100%;object-fit:cover;display:block;outline:none !important;pointer-events:none;}',
      '.lok7-tile.busy img{opacity:.45;}',
      '.lok7-tag{position:absolute;background:#fff;color:#45415A;font:700 12px/1 ' + _V7F + ';border-radius:6px;padding:4px 7px;}',
      '.lok7-tag.first{left:8px;top:8px;}',
      '.lok7-tag.ai{right:8px;bottom:8px;font-weight:600;}',
      '.lok7-tag.wait{left:8px;bottom:8px;font-weight:600;}',
      '.lok7-play{position:absolute;left:50%;top:50%;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;background:#fff;color:#45415A;display:flex;align-items:center;justify-content:center;font-size:12px;line-height:1;padding-left:2px;box-sizing:border-box;}',
      '.lok7-tile.add{background:#fff;border:1.5px dashed #B9B0D3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font:600 14px/1.2 ' + _V7F + ';color:#45415A;}',
      '.lok7-tile.add b{font:400 22px/1 ' + _V7F + ';}',
      '.lok7-tfoot{display:flex;justify-content:space-between;align-items:center;gap:4px 16px;flex-wrap:wrap;font:400 14px/1.4 ' + _V7F + ';color:#6E6A85;}',
      '.lok7-tfoot-l{display:flex;gap:16px;flex-wrap:wrap;}',
      '.lok7-fullnote{font:400 14px/1.45 ' + _V7F + ';color:#6E6A85;margin:0;}',
      // ---- the sheet (bottom sheet on a phone, a 420px window from 768px)
      '.lok7-ov{position:fixed;top:0;right:0;bottom:0;left:0;z-index:9980;background:rgba(69,65,90,.45);display:flex;align-items:flex-end;justify-content:center;}',
      '.lok7-sheet{position:relative;background:#fff;width:100%;max-width:520px;max-height:92vh;overflow:auto;border-radius:22px 22px 0 0;padding:10px 20px 16px;padding-bottom:calc(16px + env(safe-area-inset-bottom,0px));box-sizing:border-box;font-family:' + _V7F + ';color:#45415A;}',
      '.lok7-sheet::before{content:"";display:block;width:40px;height:4px;border-radius:2px;background:#E7E1F3;margin:0 auto 12px;}',
      '@media (min-width:768px){.lok7-ov{align-items:center;padding:20px;}.lok7-sheet{max-width:420px;border-radius:22px;padding:20px;}.lok7-sheet::before{display:none;}}',
      '.lok7-sh-head{display:flex;gap:12px;align-items:center;padding:0 44px 12px 0;}',
      '.lok7-sh-th{flex:none;width:92px;height:69px;border-radius:10px;overflow:hidden;background:#EEE6FD;position:relative;}',
      '.lok7-sh-th img{width:100%;height:100%;object-fit:cover;display:block;outline:none !important;}',
      '.lok7-sh-t{font:700 16px/1.3 ' + _V7F + ';color:#45415A;margin:0;}',
      '.lok7-sh-s{font:400 14px/1.4 ' + _V7F + ';color:#6E6A85;margin:0;}',
      '.lok7-sh-x{position:absolute;top:8px;right:10px;width:44px;height:44px;border:0;background:none;border-radius:50%;color:#45415A;font:400 20px/1 ' + _V7F + ';cursor:pointer;}',
      '@media (min-width:768px){.lok7-sh-x{top:12px;right:12px;}}',
      '.lok7-sh-row{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:52px;padding:6px 0;margin:0;border:0;border-top:1px solid #E7E1F3;border-radius:0;background:none;font:700 16px/1.3 ' + _V7F + ';color:#45415A;text-align:left;cursor:pointer;box-sizing:border-box;-webkit-appearance:none;appearance:none;}',
      '.lok7-sh-row small{display:block;font:400 14px/1.4 ' + _V7F + ';color:#6E6A85;}',
      '.lok7-sh-row .go{flex:none;color:#6E6A85;font-size:16px;}',
      '.lok7-sh-row.rm{color:#B0006A;}',
      'div.lok7-sh-row{cursor:default;}',
      '.lok7-mini{min-height:44px;padding:0 14px;border-radius:22px;border:1.5px solid #8A84A3;background:#fff;font:600 14px/1 ' + _V7F + ';color:#45415A;cursor:pointer;}',
      '.lok7-mini:disabled{border-color:#E7E1F3;color:#B9B0D3;cursor:default;}',
      '.lok7-minis{display:flex;gap:8px;flex:none;}',
      '.lok7-swbox{flex:none;display:flex;align-items:center;gap:8px;font:600 14px/1 ' + _V7F + ';color:#6E6A85;}',
      '.lok7-sw{width:52px;height:32px;border-radius:16px;background:#fff;border:1.5px solid #8A84A3;box-sizing:border-box;position:relative;display:block;}',
      '.lok7-sw::after{content:"";position:absolute;top:3px;left:3px;width:23px;height:23px;border-radius:50%;background:#8A84A3;transition:left .15s;}',
      '[aria-checked="true"] .lok7-sw{background:#9478DC;border-color:#9478DC;}',
      '[aria-checked="true"] .lok7-sw::after{left:23px;background:#fff;}',
      '@media (prefers-reduced-motion:reduce){.lok7-sw::after{transition:none;}}',
      '.lok7-frame{width:100%;aspect-ratio:5 / 3;border-radius:12px;overflow:hidden;background:#EEE6FD;margin:4px 0 10px;}',
      '.lok7-frame img{width:100%;height:100%;object-fit:cover;display:block;outline:none !important;}',
      '.lok7-center p{font:400 14px/1.45 ' + _V7F + ';color:#6E6A85;margin:0 0 12px;}',
      '.lok7-center[hidden],.lok7-sh-rows[hidden]{display:none !important;}',
      // ---- Your card in The Market (sky = what shoppers see)
      '.lok7-cardblk{background:#E6EFFB;border-radius:16px;padding:14px;margin-top:12px;}',
      '.lok7-mc{background:#fff;border-radius:12px;overflow:hidden;font-family:' + _V7F + ';}',
      '.lok7-mc-ph{height:120px;background:linear-gradient(135deg,#CFE0F7,#E6EFFB);position:relative;}',
      '.lok7-mc-ph img{width:100%;height:100%;object-fit:cover;display:block;}',
      '.lok7-mc-logo{position:absolute;left:12px;bottom:-16px;width:36px;height:36px;border-radius:50%;border:2px solid #fff;background:#EEE6FD;overflow:hidden;display:flex;align-items:center;justify-content:center;font:700 12px/1 ' + _V7F + ';color:#45415A;box-sizing:border-box;}',
      '.lok7-mc-logo.sq{border-radius:8px;}',
      '.lok7-mc-logo img{width:100%;height:100%;object-fit:cover;display:block;}',
      '.lok7-mc-tx{padding:24px 12px 12px;}',
      '.lok7-mc-n{font:700 16px/1.3 ' + _V7F + ';color:#45415A;overflow-wrap:anywhere;}',
      '.lok7-mc-t{font:400 14px/1.4 ' + _V7F + ';color:#6E6A85;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}',
      '.lok7-mc-c{font:400 12px/1.4 ' + _V7F + ';color:#6E6A85;margin-top:2px;}',
      '.lok7-rows{margin-top:6px;}',
      '.lok7-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:12px;min-height:56px;}',
      '.lok7-row + .lok7-row{border-top:1px solid #C9D9F5;}',
      '.lok7-row-th{flex:none;width:56px;height:40px;border-radius:8px;overflow:hidden;background:linear-gradient(135deg,#CFE0F7,#fff);display:flex;align-items:center;justify-content:center;font:700 12px/1 ' + _V7F + ';color:#45415A;}',
      '.lok7-row-th.logo{width:40px;border-radius:50%;background:#EEE6FD;}',
      '.lok7-row-th.logo.sq{border-radius:8px;}',
      '.lok7-row-th img{width:100%;height:100%;object-fit:cover;display:block;}',
      '.lok7-row-tx{flex:1;min-width:0;}',
      '.lok7-row-t{font:700 16px/1.3 ' + _V7F + ';color:#45415A;display:flex;align-items:center;gap:8px;flex-wrap:wrap;}',
      '.lok7-row-s{font:400 14px/1.4 ' + _V7F + ';color:#45415A;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.lok7-chip{font:700 12px/1 ' + _V7F + ';color:#1D4E9E;background:#fff;border-radius:6px;padding:4px 7px;}',
      '.lok7-seeright{display:none;font:400 14px/1.45 ' + _V7F + ';color:#6E6A85;margin:10px 0 0;}',
      'html.lok7 #lok-sec-logo{margin-top:8px !important;}',
      '.lok7-logohd{display:flex;align-items:center;font:600 14px/1.4 ' + _V7F + ';color:#45415A;margin:4px 0 0;}',
      // ---- Customers can: three chips
      '.lok7-can{margin-top:12px;}',
      '.lok7-can-l{font:400 14px/1.4 ' + _V7F + ';color:#6E6A85;margin:0 0 8px;}',
      '.lok7-chips{display:flex;gap:8px;flex-wrap:wrap;}',
      '.lok7-chipbtn{min-height:44px;padding:0 16px;border-radius:22px;border:1.5px solid #8A84A3;background:#fff;font:600 14px/1 ' + _V7F + ';color:#45415A;cursor:pointer;-webkit-appearance:none;appearance:none;}',
      '.lok7-chipbtn .ck{display:none;}',
      '.lok7-chipbtn[aria-pressed="true"]{background:#9478DC;border-color:#9478DC;color:#fff;}',
      '.lok7-chipbtn[aria-pressed="true"] .ck{display:inline;}',
      '.lok7-vh{position:absolute !important;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;}',
      // ---- photo rows that stay visible (logo, your photo): quiet buttons, 44px
      'html.lok7 .lok-pr{max-width:none;}',
      'html.lok7 .lok-pr-bt button{background:#fff;border:1.5px solid #8A84A3;color:#45415A;}',
      'html.lok7 .lok-pr-bt button.lok-pr-rm{border-color:#E7E1F3;color:#B0006A;}',
      'html.lok7 .lok-pr-shape button{min-height:44px;padding:0 16px;font-size:14px;border:1.5px solid #8A84A3;}',
      'html.lok7 .lok-pr-shape button[aria-pressed="true"]{border-color:#9478DC;}',
      'html.lok7 .lok-pr-add{max-width:none;background:#fff;border:1.5px dashed #B9B0D3;}',
      // the small "?" / "i" bubbles keep their size but get a 44px tap area
      'html.lok7 .lok-info-wrap > button{position:relative;}',
      'html.lok7 .lok-info-wrap > button::after{content:"";position:absolute;top:-11px;right:-11px;bottom:-11px;left:-11px;}',
      // ---- side column (laptop)
      '#lok7-side{display:none;}',
      '@media (min-width:1200px){',
      '  html.lok7 body .div-block-39{display:grid !important;grid-template-columns:minmax(0,640px) 300px;column-gap:64px;row-gap:0;align-items:start;justify-content:start;max-width:1004px !important;width:100% !important;margin-left:auto !important;margin-right:auto !important;box-sizing:border-box;}',
      '  html.lok7 body .div-block-39 > *{grid-column:1;min-width:0;}',
      '  html.lok7 body .div-block-39 > #lok7-side{grid-column:2;grid-row:1 / span 12;display:flex;flex-direction:column;gap:20px;position:sticky;top:24px;margin-top:132px;max-height:calc(100vh - 48px);overflow:auto;font-family:' + _V7F + ';color:#45415A;}',
      '  html.lok7 #lok-complete-strip{display:none !important;}',
      '  html.lok7 #lok-profile-head .lok7-saves{margin-bottom:0;}',
      '  html.lok7 .lok7-cardblk{background:none;padding:0;border-radius:0;margin-top:4px;}',
      '  html.lok7 .lok7-cardblk > .lok7-mc{display:none;}',
      '  html.lok7 .lok7-rows{margin-top:0;}',
      '  html.lok7 .lok7-row + .lok7-row{border-top-color:#E7E1F3;}',
      '  html.lok7 .lok7-rows{border-bottom:1px solid #E7E1F3;}',
      '  html.lok7 .lok7-row-s{color:#6E6A85;}',
      '  html.lok7 .lok7-chip{background:#E6EFFB;}',
      '  html.lok7 .lok7-seeright{display:block;}',
      '}',
      '.lok7-sb{display:flex;align-items:center;gap:12px;}',
      '.lok7-sb-h{font:700 14px/1.4 ' + _V7F + ';color:#45415A;margin:0 0 4px;}',
      '.lok7-sb-list{list-style:none;margin:0;padding:0;}',
      '.lok7-sb-list li{display:flex;align-items:center;gap:10px;min-height:44px;border-bottom:1px solid #E7E1F3;font:400 14px/1.4 ' + _V7F + ';color:#45415A;}',
      '.lok7-sb-list .m{flex:none;width:16px;display:flex;justify-content:center;color:#17634A;font-weight:800;}',
      '.lok7-sb-list .m.todo::before{content:"";width:12px;height:12px;border-radius:50%;border:1.5px solid #45415A;box-sizing:border-box;}',
      '.lok7-sb-list button{border:0;background:none;padding:0;min-height:44px;font:400 14px/1.4 ' + _V7F + ';color:#45415A;cursor:pointer;text-align:left;}',
      '.lok7-sb-list button u{text-underline-offset:3px;}',
      '.lok7-sideprev{background:#E6EFFB;border-radius:16px;padding:14px;}',
      '.lok7-sideprev-h{font:700 14px/1.4 ' + _V7F + ';color:#1D4E9E;margin:0 0 8px;}',
      '.lok7-sideprev-n{font:400 12px/1.4 ' + _V7F + ';color:#1D4E9E;margin:10px 0 0;}'
    ].join('\n');
    document.head.appendChild(s);
  }

  // ---- top of page: title, Live line, "Everything saves as you go." ----------
  function _v7Head(head) {
    head.innerHTML = '';
    head.style.cssText = 'font-family:' + _V7F + ';margin:0;';
    head.appendChild(_v7El('h1', 'lok7-title', 'Profile'));
    var v = _vendor || {};
    var st = _v7El('p', 'lok7-live');
    // The home page decides "Live" with a server check this page does not run, so
    // say Live only when the row itself says so (published and not paused).
    if (v.is_active === false) st.appendChild(_v7El('span', '', 'Paused'));
    else if (v.published_at) { var dot = _v7El('i'); dot.setAttribute('aria-hidden', 'true'); st.appendChild(dot); st.appendChild(_v7El('b', '', 'Live')); }
    if (v.slug) {
      if (st.firstChild) { var sep = _v7El('span', '', '·'); sep.setAttribute('aria-hidden', 'true'); st.appendChild(sep); }
      var a = _v7El('a', '', 'View my storefront ↗');
      a.href = '/' + v.slug; a.target = '_blank'; a.rel = 'noopener';
      st.appendChild(a);
    }
    if (st.firstChild) head.appendChild(st);
    head.appendChild(_v7El('p', 'lok7-saves', 'Everything saves as you go.'));
  }

  // The new head of a section. The Webflow / _mkCard heading row stays in the
  // DOM (hidden by the CSS above) because sections are found by its words.
  var _V7_SEC_N = { 'About your business': 1, 'Cover photos': 2, 'Your card in The Market': 3, 'How customers reach you': 4, 'Meet the vendor': 5 };
  // Which section cards say Done. Reads the same checks the basics ring uses.
  function _v7SecDone(es) {
    var d = {}; (es || []).forEach(function (e) { d[e.key] = !!e.done; });
    var meet = _v7.folds && _v7.folds.meet && _v7.folds.meet.btn ? !/^Add/.test(_v7.folds.meet.btn.textContent || '') : !!(_vendor && _vendor.owner_bio);
    var state = {
      1: d.name && d.desc && d.tagline && d.category,
      2: !!(_v7.pfLoaded && _pfPhotos && _pfPhotos.length),
      3: d.logo,
      4: d.address,
      5: meet
    };
    var hs = document.querySelectorAll('.lok7-card > .lok7-h[data-n]');
    for (var i = 0; i < hs.length; i++) {
      var on = state[hs[i].getAttribute('data-n')] ? '1' : '0';
      if (hs[i].getAttribute('data-done') !== on) hs[i].setAttribute('data-done', on);
    }
  }
  function _v7SecHead(sec, title, sub) {
    var h = _v7El('h2', 'lok7-h', title);
    var n = _V7_SEC_N[title];
    if (n) h.setAttribute('data-n', String(n));
    if (sec.classList) sec.classList.add('lok7-card');
    sec.insertBefore(h, sec.firstChild);
    if (!sub) return h;
    var p = _v7El('p', 'lok7-sub', sub);
    sec.insertBefore(p, h.nextSibling);
    return p;
  }
  function _v7After(ref, node) { if (ref && ref.parentNode && node) ref.parentNode.insertBefore(node, ref.nextSibling); return node || ref; }
  function _v7IsLabel(n) { return !!(n && /(^|\s)input-heading(\s|$)/.test(n.className || '')); }
  // A field with its label and the small notes that follow it, moved as one.
  function _v7Group(input) {
    if (!input || !input.parentNode) return null;
    var label = input.previousElementSibling;
    if (!_v7IsLabel(label)) label = null;
    var tail = [], n = input.nextElementSibling;
    while (n && /lok-[a-z-]*hint|lok-field-note|lok-autosave-note/.test((n.id || '') + ' ' + (n.className || ''))) { tail.push(n); n = n.nextElementSibling; }
    var wrap = _v7El('div', 'lok7-f');
    input.parentNode.insertBefore(wrap, label || input);
    if (label) wrap.appendChild(label);
    wrap.appendChild(input);
    tail.forEach(function (t) { wrap.appendChild(t); });
    return wrap;
  }
  // Swap the words of a label, keeping anything else inside it (the "?" bubble).
  function _v7Relabel(label, text) {
    if (!label) return;
    for (var i = 0; i < label.childNodes.length; i++) {
      var c = label.childNodes[i];
      if (c.nodeType === 3 && String(c.nodeValue || '').trim()) { c.nodeValue = text; return; }
    }
    if (!label.firstElementChild) label.textContent = text;
  }
  function _v7TopChild(sec, el) {
    var n = el;
    while (n && n.parentNode !== sec) n = n.parentNode;
    return n || null;
  }
  function _v7HideIfEmpty(grid) {
    if (grid && !grid.querySelector('input,textarea,select,button')) grid.classList.add('lok7-gone');
  }

  // ---- a folded row: 64px line with a summary and Change, opens in place ------
  // o: { name (for the button's spoken name), avatar (bool), summary() ->
  //      { title, text, filled, img } }
  function _v7Fold(key, o) {
    var box = _v7El('div', 'lok7-fold'); box.setAttribute('data-fold', key);
    var row = _v7El('div', 'lok7-fold-row');
    var mark = _v7El('span', o.avatar ? 'lok7-fold-av' : 'lok7-fold-ck'); mark.setAttribute('aria-hidden', 'true');
    var txt = _v7El('div', 'lok7-fold-txt');
    var t = _v7El('div', 'lok7-fold-t'), s = _v7El('div', 'lok7-fold-s');
    txt.appendChild(t); txt.appendChild(s);
    var btn = _v7El('button', 'lok7-change'); btn.type = 'button';
    var body = _v7El('div', 'lok7-fold-body'); body.id = 'lok7-fold-' + key; body.hidden = true;
    btn.setAttribute('aria-controls', body.id);
    row.appendChild(mark); row.appendChild(txt); row.appendChild(btn);
    box.appendChild(row); box.appendChild(body);
    var f = {
      el: box, body: body, btn: btn, isOpen: false,
      set: function (on) { f.isOpen = !!on; body.hidden = !on; f.refresh(); },
      refresh: function () {
        var r = {};
        try { r = o.summary() || {}; } catch (e) {}
        t.textContent = r.title || '';
        s.textContent = r.text || '';
        if (o.avatar) {
          var im = mark.querySelector('img');
          if (r.img) {
            if (!im) { mark.textContent = ''; im = document.createElement('img'); im.alt = ''; mark.appendChild(im); }
            if (im.getAttribute('src') !== r.img) im.src = r.img;
            im.style.objectPosition = r.pos || 'center';
          } else { mark.textContent = r.initial || ''; }
        } else {
          mark.className = 'lok7-fold-ck' + (r.filled ? '' : ' todo');
          mark.textContent = r.filled ? '✓' : '';
        }
        var word = f.isOpen ? 'Close' : (r.filled ? 'Change' : 'Add');
        btn.textContent = word;
        btn.setAttribute('aria-expanded', f.isOpen ? 'true' : 'false');
        btn.setAttribute('aria-label', word + ' ' + o.name);
      }
    };
    body._lok7Fold = f;
    btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); f.set(!f.isOpen); });
    row.addEventListener('click', function () { f.set(!f.isOpen); });
    _v7.folds[key] = f;
    return f;
  }
  // Open whatever folded row (or the logo panel) holds this element.
  function _v7Reveal(el) {
    var n = el;
    while (n && n !== document.body) {
      if (n._lok7Fold && !n._lok7Fold.isOpen) n._lok7Fold.set(true);
      if (n.id === 'lok-sec-logo' && n.hidden) _v7LogoPanel(true);
      n = n.parentNode;
    }
  }

  // ---- Customers can: Call / Text / WhatsApp chips over the real checkboxes ----
  var _V7_CHIPS = [['checkbox-phone-calls', 'Call'], ['checkbox-text-messages', 'Text'], ['checkbox-whatsapp', 'WhatsApp']];
  function _v7BuildChips() {
    var wrap = _v7El('div', 'lok7-can'); wrap.id = 'lok7-can';
    var lab = _v7El('div', 'lok7-can-l', 'Customers can'); lab.id = 'lok7-can-l';
    var row = _v7El('div', 'lok7-chips'); row.setAttribute('role', 'group'); row.setAttribute('aria-labelledby', 'lok7-can-l');
    var vh = _v7El('div', 'lok7-vh'); vh.setAttribute('aria-hidden', 'true');
    var any = false;
    _V7_CHIPS.forEach(function (c) {
      var inp = document.getElementById(c[0]);
      if (!inp) return;
      any = true;
      // The real checkbox stays in the form (saving reads it), out of sight and
      // out of the tab order; the chip flips it and fires the same events a tap would.
      var holder = (inp.closest && (inp.closest('label') || inp.closest('.w-checkbox'))) || inp;
      inp.tabIndex = -1;
      vh.appendChild(holder);
      var b = _v7El('button', 'lok7-chipbtn'); b.type = 'button'; b.setAttribute('data-for', c[0]);
      var ck = _v7El('span', 'ck', '✓ '); ck.setAttribute('aria-hidden', 'true');
      b.appendChild(ck); b.appendChild(document.createTextNode(c[1]));
      b.addEventListener('click', function (e) {
        e.preventDefault();
        inp.checked = !inp.checked;
        try {
          inp.dispatchEvent(new Event('input', { bubbles: true }));
          inp.dispatchEvent(new Event('change', { bubbles: true }));
        } catch (err) {}
        _autoField = wrap; // the small "Saved" lands under the chips, not under the hidden box
        _v7SyncChips();
      });
      row.appendChild(b);
    });
    if (!any) return null;
    wrap.appendChild(lab); wrap.appendChild(row); wrap.appendChild(vh);
    return wrap;
  }
  function _v7SyncChips() {
    var wrap = document.getElementById('lok7-can');
    if (!wrap) return;
    wrap.querySelectorAll('.lok7-chipbtn').forEach(function (b) {
      var inp = document.getElementById(b.getAttribute('data-for'));
      b.setAttribute('aria-pressed', inp && inp.checked ? 'true' : 'false');
    });
    // Drawing: the chips appear once there is a phone number to call or text.
    var ph = _phone && _phone.input ? _phone.input : _v7ById(['input-phone', 'phone']);
    wrap.hidden = !(ph && String(ph.value || '').trim());
  }

  // ---- Cover photos: tiles + one sheet ---------------------------------------
  function _v7PlanWord() { return _PF_MAX === 1 ? ' on Free' : (_PF_MAX === 5 ? ' on Pro' : (_PF_MAX === 15 ? ' on Featured' : '')); }
  function _v7HiddenRow(i) {
    var strip = document.getElementById('lok-pf-strip');
    if (!strip) return null;
    var rows = strip.querySelectorAll(':scope > .lok-pr');
    return rows[i] || null;
  }
  function _v7AiBox(i) {
    var row = _v7HiddenRow(i);
    return row ? row.querySelector('.lk-ai-tick input[type="checkbox"]') : null;
  }
  function _v7ThumbUrl(p) {
    if (p.image_url) return p.image_url;
    var pv = _pfParseVideo(p.video_url);
    return pv && pv.host === 'youtube' ? 'https://i.ytimg.com/vi/' + pv.id + '/hqdefault.jpg' : '';
  }
  function _v7BuildCover(sec) {
    var col = sec.querySelector('.div-block-47') || sec;
    var oldSub = col.querySelector(':scope > .input-heading');
    if (!(_PF_MAX > 0)) {
      // A plan with no cover photos: the explanation and "See plans" stay.
      _v7SecHead(sec, 'Cover photos');
      if (oldSub) oldSub.classList.add('lok7-note');
      var sp = col.querySelector('a[href="/pricing"]');
      if (sp) { sp.className = 'lok7-link'; sp.style.cssText = 'display:inline-flex;align-items:center;'; }
      return;
    }
    if (oldSub) oldSub.classList.add('lok7-gone');
    _v7SecHead(sec, 'Cover photos', _PF_MAX === 1
      ? 'The big photo at the top of your storefront. Tap it to center or replace it.'
      : 'The big photos at the top of your storefront. The first one leads. Tap a photo to move, center or replace it.');
    var strip = document.getElementById('lok-pf-strip');
    var add = document.getElementById('lok-pf-add');
    if (add && add.parentNode) add.parentNode.classList.add('lok7-gone'); // the old three-button row
    var wrap = _v7El('div'); wrap.id = 'lok7-cover';
    var tiles = _v7El('div', 'lok7-tiles'); tiles.id = 'lok7-tiles';
    tiles.setAttribute('data-lk-ai-skip', ''); // the label is set in the sheet, not on the tile
    var foot = _v7El('div', 'lok7-tfoot'); foot.id = 'lok7-tfoot';
    var count = _v7El('span'); count.id = 'lok7-count'; count.setAttribute('aria-live', 'polite');
    var links = _v7El('span', 'lok7-tfoot-l'); links.id = 'lok7-tlinks';
    var vid = _v7El('button', 'lok7-link', 'Add a video'); vid.type = 'button';
    vid.addEventListener('click', function (e) { e.preventDefault(); var b = document.getElementById('lok-pf-addvideo'); if (b) b.click(); });
    var pick = _v7El('button', 'lok7-link', 'Pick from my listings'); pick.type = 'button';
    pick.addEventListener('click', function (e) { e.preventDefault(); var b = document.getElementById('lok-pf-pick'); if (b) b.click(); });
    links.appendChild(vid); links.appendChild(pick);
    foot.appendChild(count); foot.appendChild(links);
    var full = _v7El('p', 'lok7-fullnote'); full.id = 'lok7-full'; full.hidden = true;
    wrap.appendChild(tiles); wrap.appendChild(foot); wrap.appendChild(full);
    if (strip && strip.parentNode) strip.parentNode.insertBefore(wrap, strip); else col.appendChild(wrap);
    // "Uploading…", "Adding 2 of 3…" are written on the old (hidden) buttons: show them on the Add tile.
    var mo = new MutationObserver(_v7AddBusy);
    ['lok-pf-add', 'lok-pf-pick'].forEach(function (id) {
      var b = document.getElementById(id);
      if (b) mo.observe(b, { childList: true, characterData: true, subtree: true });
    });
    // The "Made with AI" tick boxes arrive a moment after the rows (lokali-ai-info.js).
    if (strip) {
      new MutationObserver(function () { _v7PaintAi(); if (_v7.sheetPaint) _v7.sheetPaint(); })
        .observe(strip, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-busy'] });
      strip.addEventListener('change', function () { setTimeout(_v7PaintAi, 0); });
    }
  }
  function _v7AddBusy() {
    var a = document.getElementById('lok-pf-add'), p = document.getElementById('lok-pf-pick');
    var t = '';
    if (a && a.textContent && a.textContent !== 'Add photo') t = a.textContent;
    else if (p && p.textContent && p.textContent !== 'Pick from listings') t = p.textContent;
    var tile = document.getElementById('lok7-add');
    if (tile) {
      tile.classList.toggle('busy', !!t);
      var lab = tile.querySelector('span');
      if (lab) lab.textContent = t || 'Add';
    }
  }
  function _v7PaintAi() {
    var tiles = document.querySelectorAll('#lok7-tiles .lok7-tile[data-i]');
    tiles.forEach(function (tile) {
      var i = parseInt(tile.getAttribute('data-i'), 10);
      var box = _v7AiBox(i);
      var tag = tile.querySelector('.lok7-tag.ai');
      var on = !!(box && box.checked);
      if (on && !tag) { tag = _v7El('span', 'lok7-tag ai', 'AI'); tag.setAttribute('aria-hidden', 'true'); tile.appendChild(tag); }
      if (!on && tag) tag.parentNode.removeChild(tag);
      var base = tile.getAttribute('data-label') || '';
      tile.setAttribute('aria-label', base + (on ? ', marked made with AI' : '') + ', tap to change');
    });
  }
  // Called at the end of every _renderPortfolio(): the tiles are drawn from the
  // same list the (hidden) rows were just drawn from, so index i means the same photo.
  function _v7CoverRendered() {
    _v7.pfLoaded = true;
    var tiles = document.getElementById('lok7-tiles');
    if (!tiles) { _v7Sync(); return; }
    tiles.innerHTML = '';
    var n = _pfPhotos.length;
    _pfPhotos.forEach(function (p, i) {
      var isVid = !!(p.video_url && !p.image_url);
      var b = _v7El('button', 'lok7-tile'); b.type = 'button';
      b.setAttribute('data-i', String(i));
      b.setAttribute('data-label', (isVid ? 'Video ' : 'Photo ') + (i + 1) + ' of ' + n + (i === 0 ? ', shown first' : ''));
      b.setAttribute('aria-haspopup', 'dialog');
      var url = _v7ThumbUrl(p);
      if (url) {
        var im = document.createElement('img');
        im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.src = url;
        if (!isVid) {
          im.setAttribute('data-pf-idx', String(i)); // _pfPaintPreview keeps the crop in step while centering
          im.style.objectPosition = (p.image_focus_x != null && p.image_focus_y != null) ? (p.image_focus_x + '% ' + p.image_focus_y + '%') : 'center';
        }
        b.appendChild(im);
      }
      if (i === 0 && n > 1) { var ft = _v7El('span', 'lok7-tag first', 'First'); ft.setAttribute('aria-hidden', 'true'); b.appendChild(ft); }
      if (isVid) { var pl = _v7El('span', 'lok7-play', '▶'); pl.setAttribute('aria-hidden', 'true'); b.appendChild(pl); }
      b.addEventListener('click', function (e) { e.preventDefault(); _v7OpenSheet(i, b); });
      tiles.appendChild(b);
    });
    if (n < _PF_MAX) {
      var add = _v7El('button', 'lok7-tile add'); add.type = 'button'; add.id = 'lok7-add';
      add.setAttribute('aria-label', n ? 'Add a cover photo' : 'Add your first cover photo');
      var plus = _v7El('b', '', '+'); plus.setAttribute('aria-hidden', 'true');
      add.appendChild(plus); add.appendChild(_v7El('span', '', 'Add'));
      add.addEventListener('click', function (e) { e.preventDefault(); var f = document.getElementById('lok-pf-file'); if (f) f.click(); });
      tiles.appendChild(add);
    }
    var count = document.getElementById('lok7-count');
    if (count) count.textContent = n + ' of ' + _PF_MAX + _v7PlanWord();
    var links = document.getElementById('lok7-tlinks');
    if (links) links.style.display = n >= _PF_MAX ? 'none' : '';
    var full = document.getElementById('lok7-full');
    if (full) {
      full.hidden = !(n >= _PF_MAX && n > 0);
      full.textContent = 'All ' + _PF_MAX + (_PF_MAX === 1 ? ' spot is' : ' spots are') + ' in use. Tap a photo to replace it.' +
        (_PF_MAX === 1 ? ' Need more? Pro has 5.' : (_PF_MAX === 5 ? ' Need more? Featured has 15.' : ''));
    }
    _v7PaintAi();
    _v7AddBusy();
    if (_v7.refocus != null) {
      var t = tiles.querySelectorAll('.lok7-tile');
      var el = t[Math.max(0, Math.min(_v7.refocus, t.length - 1))];
      _v7.refocus = null;
      if (el) { try { el.focus({ preventScroll: true }); } catch (e) {} }
    }
    // The automatic card photo follows the first cover photo: when the list really
    // changed, read the candidates again (a read, nothing is written).
    var sig = _pfPhotos.map(function (p) { return p.id + ':' + (p.image_url || p.video_url || ''); }).join('|');
    if (_v7.pfSig !== null && sig !== _v7.pfSig) _v7ReloadCands();
    _v7.pfSig = sig;
    _v7Sync();
  }
  function _v7ReloadCands() {
    var api = window.LokaliAPI && window.LokaliAPI.vendors;
    if (!api || typeof api.coverCandidates !== 'function' || !_vendor || _vendor.id == null) return;
    api.coverCandidates(_vendor.id).then(function (out) {
      if (!out || out.error || !out.data) return;
      var seen = {}, list = [];
      (out.data.candidates || []).forEach(function (c) { if (c && c.url && !seen[c.url]) { seen[c.url] = true; list.push(c); } });
      _cardPhotoCands = list;
      _renderCardPhotoStrip();
    }).catch(function () {});
  }

  // One sheet per photo. Every action is the existing one: reorder calls
  // _pfMoveTo / _pfSwap, centering is _pfWireDrag, and Replace / Remove /
  // Made with AI press the hidden row's own controls.
  function _v7OpenSheet(i, opener) {
    var p = _pfPhotos[i];
    if (!p || document.querySelector('.lok7-ov')) return;
    var n = _pfPhotos.length;
    var isVid = !!(p.video_url && !p.image_url);
    var hrow = _v7HiddenRow(i);
    var repBtn = hrow ? hrow.querySelector('.lok-pr-bt button:not(.lok-pr-rm)') : null;
    var rmBtn = hrow ? hrow.querySelector('.lok-pr-bt button.lok-pr-rm') : null;
    var what = isVid ? 'Video' : 'Photo';
    var ov = _v7El('div', 'lok7-ov'); ov.setAttribute('data-lk-ai-skip', '');
    var sh = _v7El('div', 'lok7-sheet');
    sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-modal', 'true'); sh.setAttribute('aria-labelledby', 'lok7-sh-t');
    var x = _v7El('button', 'lok7-sh-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Close');
    var head = _v7El('div', 'lok7-sh-head');
    var th = _v7El('div', 'lok7-sh-th');
    var turl = _v7ThumbUrl(p);
    if (turl) {
      var tim = document.createElement('img'); tim.alt = ''; tim.src = turl;
      if (!isVid) { tim.setAttribute('data-pf-idx', String(i)); tim.style.objectPosition = (p.image_focus_x != null && p.image_focus_y != null) ? (p.image_focus_x + '% ' + p.image_focus_y + '%') : 'center'; }
      th.appendChild(tim);
    }
    if (isVid) { var pl = _v7El('span', 'lok7-play', '▶'); pl.setAttribute('aria-hidden', 'true'); th.appendChild(pl); }
    var ht = _v7El('div');
    var h = _v7El('h2', 'lok7-sh-t', what + ' ' + (i + 1) + ' of ' + n); h.id = 'lok7-sh-t';
    ht.appendChild(h);
    ht.appendChild(_v7El('p', 'lok7-sh-s', i === 0 ? 'Shoppers see this one first.' : (isVid ? 'Plays silently on your storefront.' : 'Number ' + (i + 1) + ' at the top of your storefront.')));
    head.appendChild(th); head.appendChild(ht);
    var rows = _v7El('div', 'lok7-sh-rows');
    var center = _v7El('div', 'lok7-center'); center.hidden = true;

    function close(restore) {
      document.removeEventListener('keydown', onKey, true);
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      document.body.style.overflow = prevOverflow;
      _v7.sheetPaint = null;
      if (restore !== false) {
        var back = (opener && document.body.contains(opener)) ? opener : document.querySelector('#lok7-tiles .lok7-tile[data-i="' + i + '"]');
        if (back) { try { back.focus({ preventScroll: true }); } catch (e) {} }
      }
    }
    function focusables() {
      var all = sh.querySelectorAll('button, [tabindex="0"]'), out = [];
      for (var k = 0; k < all.length; k++) { if (!all[k].disabled && all[k].offsetParent !== null) out.push(all[k]); }
      return out;
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.key !== 'Tab') return;
      var f = focusables();
      if (!f.length) { e.preventDefault(); return; }
      var first = f[0], last = f[f.length - 1], act = document.activeElement;
      if (!sh.contains(act)) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && act === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && act === last) { e.preventDefault(); first.focus(); }
    }
    function rowBtn(label, small, cls, fn) {
      var b = _v7El('button', 'lok7-sh-row' + (cls ? ' ' + cls : '')); b.type = 'button';
      var l = _v7El('span'); l.appendChild(document.createTextNode(label));
      if (small) l.appendChild(_v7El('small', '', small));
      b.appendChild(l);
      if (cls !== 'rm') { var go = _v7El('span', 'go', '›'); go.setAttribute('aria-hidden', 'true'); b.appendChild(go); }
      b.addEventListener('click', function (e) { e.preventDefault(); fn(b); });
      rows.appendChild(b);
      return b;
    }

    if (i > 0) rowBtn('Make it first', null, '', function () { close(); _v7.refocus = 0; _pfMoveTo(i, 0); });
    if (n > 1) {
      var mvRow = _v7El('div', 'lok7-sh-row');
      mvRow.appendChild(_v7El('span', '', 'Move one place'));
      var minis = _v7El('span', 'lok7-minis');
      var ea = _v7El('button', 'lok7-mini', 'Earlier'); ea.type = 'button'; ea.disabled = i === 0;
      ea.setAttribute('aria-label', 'Move one place earlier');
      ea.addEventListener('click', function (e) { e.preventDefault(); close(); _v7.refocus = i - 1; _pfSwap(i, i - 1); });
      var la = _v7El('button', 'lok7-mini', 'Later'); la.type = 'button'; la.disabled = i === n - 1;
      la.setAttribute('aria-label', 'Move one place later');
      la.addEventListener('click', function (e) { e.preventDefault(); close(); _v7.refocus = i + 1; _pfSwap(i, i + 1); });
      minis.appendChild(ea); minis.appendChild(la); mvRow.appendChild(minis);
      rows.appendChild(mvRow);
    }
    var centerBtn = null;
    if (!isVid) {
      centerBtn = rowBtn('Center the photo', 'Drag to choose what shows', '', function () {
        rows.hidden = true; center.hidden = false;
        try { frame.focus(); } catch (e) {}
      });
      var box = _v7AiBox(i);
      if (box) {
        var sw = _v7El('button', 'lok7-sh-row'); sw.type = 'button'; sw.setAttribute('role', 'switch');
        var sl = _v7El('span'); sl.appendChild(document.createTextNode('Made with AI'));
        sl.appendChild(_v7El('small', '', 'Shoppers see a small "AI info" note on it.'));
        var sb = _v7El('span', 'lok7-swbox'); var sword = _v7El('span'); var strack = _v7El('span', 'lok7-sw'); strack.setAttribute('aria-hidden', 'true');
        sb.appendChild(sword); sb.appendChild(strack);
        sw.appendChild(sl); sw.appendChild(sb);
        var paintSw = function () {
          var b2 = _v7AiBox(i) || box;
          sw.setAttribute('aria-checked', b2.checked ? 'true' : 'false');
          sword.textContent = b2.checked ? 'On' : 'Off';
        };
        sw.addEventListener('click', function (e) {
          e.preventDefault();
          var b2 = _v7AiBox(i) || box;
          var lab = b2.closest ? b2.closest('.lk-ai-tick') : null;
          if (lab && lab.getAttribute('aria-busy') === 'true') return;
          b2.checked = !b2.checked;
          try { b2.dispatchEvent(new Event('change', { bubbles: true })); } catch (err) {}
          paintSw();
        });
        paintSw();
        _v7.sheetPaint = function () { paintSw(); };
        rows.appendChild(sw);
      }
      if (repBtn) rowBtn('Replace photo', null, '', function () {
        var tile = document.querySelector('#lok7-tiles .lok7-tile[data-i="' + i + '"]');
        close(); _v7.refocus = i;
        // The old button marks itself busy once a file is chosen: show that on the tile.
        try {
          new MutationObserver(function () {
            if (repBtn.disabled && tile && !tile.querySelector('.lok7-tag.wait')) {
              tile.classList.add('busy');
              tile.appendChild(_v7El('span', 'lok7-tag wait', 'Uploading…'));
            }
          }).observe(repBtn, { attributes: true, attributeFilter: ['disabled'] });
        } catch (err) {}
        repBtn.click();
      });
    }
    if (rmBtn) rowBtn('Remove', null, 'rm', function () {
      close(); _v7.refocus = Math.max(0, Math.min(i, n - 2));
      rmBtn.click(); // today's own "Remove this photo from your storefront?" question, then the delete
    });

    // "Center the photo": the same drag-to-center the rows had (_pfWireDrag saves on release).
    var frame = _v7El('div', 'lok7-frame');
    if (!isVid) {
      var cim = document.createElement('img'); cim.alt = 'Photo ' + (i + 1) + ', as it shows on your storefront'; cim.src = p.image_url;
      cim.style.objectPosition = (p.image_focus_x != null && p.image_focus_y != null) ? (p.image_focus_x + '% ' + p.image_focus_y + '%') : 'center';
      frame.appendChild(cim);
      _pfWireDrag(cim, i);
      // Keyboard: arrow keys move the center 5 steps at a time; saved with the same call.
      frame.tabIndex = 0;
      frame.setAttribute('role', 'group');
      frame.setAttribute('aria-label', 'Photo crop. Drag, or use the arrow keys, to choose what shows.');
      var kt = null;
      frame.addEventListener('keydown', function (e) {
        var dx = e.key === 'ArrowLeft' ? -5 : (e.key === 'ArrowRight' ? 5 : 0);
        var dy = e.key === 'ArrowUp' ? -5 : (e.key === 'ArrowDown' ? 5 : 0);
        if (!dx && !dy) return;
        e.preventDefault();
        var ph = _pfPhotos[i];
        if (!ph) return;
        ph.image_focus_x = Math.max(0, Math.min(100, (ph.image_focus_x != null ? Number(ph.image_focus_x) : 50) + dx));
        ph.image_focus_y = Math.max(0, Math.min(100, (ph.image_focus_y != null ? Number(ph.image_focus_y) : 50) + dy));
        _pfActive = i;
        _pfPaintPreview();
        clearTimeout(kt);
        kt = setTimeout(function () {
          window.LokaliSupabaseAPI.photos.setFocus('vendor', ph.id, ph.image_focus_x, ph.image_focus_y).then(function (res2) {
            if (res2 && res2.error) { _showToast('error', 'Couldn’t save the crop. Try again.'); return; }
            _showToast('success', 'Crop saved. Your storefront uses it right away.');
          });
        }, 600);
      });
      center.appendChild(frame);
      center.appendChild(_v7El('p', '', 'Drag the photo to choose what shows. It saves when you let go.'));
      var done = _v7El('button', 'lok7-mini', 'Done'); done.type = 'button';
      done.addEventListener('click', function (e) {
        e.preventDefault();
        center.hidden = true; rows.hidden = false;
        if (centerBtn) { try { centerBtn.focus(); } catch (err) {} }
      });
      center.appendChild(done);
    }

    sh.appendChild(x); sh.appendChild(head); sh.appendChild(rows); sh.appendChild(center);
    ov.appendChild(sh);
    x.addEventListener('click', function (e) { e.preventDefault(); close(); });
    ov.addEventListener('click', function (e) { if (e.target === ov) close(); });
    var prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(ov);
    var f0 = rows.querySelector('button:not([disabled])') || x;
    setTimeout(function () { try { f0.focus(); } catch (e) {} }, 0);
  }

  // ---- Your card in The Market ------------------------------------------------
  function _v7CardState() {
    var cands = _cardPhotoCands || [], pinned = _cardPhotoPinned(), pin = null;
    for (var i = 0; i < cands.length; i++) { if (cands[i].url === pinned) { pin = cands[i]; break; } }
    var cur = pin || cands[0] || null;
    var source = '';
    if (!pin && cur) {
      var isCover = false;
      (_pfPhotos || []).forEach(function (r) { if (r && r.image_url === cur.url) isCover = true; });
      source = (isCover || /\/portfolio\//.test(cur.url)) ? 'first cover photo'
        : (/\/services?\//.test(cur.url) ? 'first service photo' : (/\/products?\//.test(cur.url) ? 'first product photo' : 'first listing photo'));
    }
    return { loaded: _cardPhotoCands !== null, cands: cands, pin: pin, cur: cur, source: source };
  }
  function _v7Initials(name) {
    var w = String(name || '').trim().split(/\s+/).filter(Boolean);
    return ((w[0] || '').charAt(0) + (w[1] || '').charAt(0)).toUpperCase();
  }
  function _v7AreaNames() {
    var out = [];
    (_selectedLocationIds || []).forEach(function (id) {
      (_locations || []).forEach(function (loc) {
        var lid = loc.id != null ? loc.id : loc.location_id;
        if (String(lid) === String(id)) { var l = _getLocationLabel(loc); if (l) out.push(l); }
      });
    });
    return out;
  }
  function _v7SetImg(host, url, pos) {
    var im = host.querySelector(':scope > img');
    if (!url) { if (im) host.removeChild(im); return null; }
    if (!im) { im = document.createElement('img'); im.alt = ''; host.insertBefore(im, host.firstChild); }
    if (im.getAttribute('src') !== url) im.src = url;
    im.style.objectPosition = pos || 'center';
    return im;
  }
  function _v7MakeCardPreview() {
    var mc = _v7El('div', 'lok7-mc'); mc.setAttribute('data-lk-ai-skip', '');
    mc.setAttribute('role', 'img');
    var ph = _v7El('div', 'lok7-mc-ph');
    ph.appendChild(_v7El('span', 'lok7-mc-logo'));
    var tx = _v7El('div', 'lok7-mc-tx');
    tx.appendChild(_v7El('div', 'lok7-mc-n')); tx.appendChild(_v7El('div', 'lok7-mc-t')); tx.appendChild(_v7El('div', 'lok7-mc-c'));
    mc.appendChild(ph); mc.appendChild(tx);
    return mc;
  }
  function _v7LogoPanel(open) {
    var sec = document.getElementById('lok-sec-logo');
    if (!sec) return;
    _v7.logoOpen = !!open;
    sec.hidden = !open;
    _v7PaintCard();
  }
  function _v7PickCardPhoto() {
    var st = _v7CardState();
    if (!st.cands.length) { _showToast('error', 'Add a cover photo, or a photo on a service or product, and you can pick your card photo here.'); return; }
    var first = st.cands[0], firstIsCover = false;
    (_pfPhotos || []).forEach(function (r) { if (r && r.image_url === first.url) firstIsCover = true; });
    _openPhotoPicker({
      title: 'Photo on your Market card',
      sub: (firstIsCover ? 'We use your first cover photo.' : 'We use your first listing photo until you add a cover photo.') + ' Pick another if you like. It shows as a wide crop. Your pick saves right away.',
      cands: st.cands, multi: false, instant: true,
      auto: firstIsCover ? 'Automatic (first cover photo)' : 'Automatic',
      selectedUrl: st.pin ? st.pin.url : _PP_AUTO,
      onConfirm: function (urls) {
        var u = urls[0];
        // Same rule as the old strip: nothing is written unless the choice changes.
        if (u === _PP_AUTO) { if (_cardPhotoPinned()) _cardPhotoChoose(null); }
        else if (u && u !== _cardPhotoPinned()) _cardPhotoChoose(u);
      }
    });
  }
  function _v7BuildCard(sec, secLogo) {
    var col = sec.querySelector('.div-block-47') || sec;
    Array.prototype.forEach.call(col.children, function (ch) { ch.classList.add('lok7-gone'); }); // old strip + notes
    _v7SecHead(sec, 'Your card in The Market', 'How you show up when neighbors browse. It fills itself in.');
    var blk = _v7El('div', 'lok7-cardblk'); blk.id = 'lok7-cardblk';
    blk.appendChild(_v7MakeCardPreview());
    var rows = _v7El('div', 'lok7-rows');
    // Card photo
    var r1 = _v7El('div', 'lok7-row'); r1.id = 'lok7-row-photo';
    var th1 = _v7El('span', 'lok7-row-th'); th1.setAttribute('data-lk-ai-skip', '');
    var tx1 = _v7El('div', 'lok7-row-tx');
    var t1 = _v7El('div', 'lok7-row-t'); t1.appendChild(document.createTextNode('Card photo'));
    var chip = _v7El('span', 'lok7-chip', 'Automatic'); chip.hidden = true; t1.appendChild(chip);
    tx1.appendChild(t1); tx1.appendChild(_v7El('div', 'lok7-row-s'));
    var b1 = _v7El('button', 'lok7-change', 'Change'); b1.type = 'button';
    b1.setAttribute('aria-label', 'Change card photo'); b1.setAttribute('aria-haspopup', 'dialog');
    b1.addEventListener('click', function (e) { e.preventDefault(); _v7PickCardPhoto(); });
    r1.appendChild(th1); r1.appendChild(tx1); r1.appendChild(b1);
    var api = window.LokaliAPI && window.LokaliAPI.vendors;
    if (!api || typeof api.coverCandidates !== 'function') r1.classList.add('lok7-gone'); // stale adapter: no picker, as before
    // Logo
    var r2 = _v7El('div', 'lok7-row'); r2.id = 'lok7-row-logo';
    var th2 = _v7El('span', 'lok7-row-th logo'); th2.setAttribute('data-lk-ai-skip', '');
    var tx2 = _v7El('div', 'lok7-row-tx');
    tx2.appendChild(_v7El('div', 'lok7-row-t', 'Logo')); tx2.appendChild(_v7El('div', 'lok7-row-s'));
    var b2 = _v7El('button', 'lok7-change', 'Change'); b2.type = 'button';
    b2.setAttribute('aria-controls', 'lok-sec-logo');
    b2.addEventListener('click', function (e) {
      e.preventDefault();
      var has = !!_focusUrl('logo');
      _v7LogoPanel(!_v7.logoOpen);
      // No logo yet: go straight to choosing the file (the panel shows it afterwards).
      if (!has && _v7.logoOpen) { var up = document.getElementById('vendor-profile-photo-upload'); if (up) up.click(); }
    });
    r2.appendChild(th2); r2.appendChild(tx2); r2.appendChild(b2);
    rows.appendChild(r1); rows.appendChild(r2);
    blk.appendChild(rows);
    if (secLogo) {
      // The whole logo section (upload, Round / Square, center, Made with AI, remove)
      // opens under the Logo row. Same element, same id: #lok-sec-logo still lands here.
      if (!secLogo.id) secLogo.id = 'lok-sec-logo';
      secLogo.hidden = true;
      var lh = _v7El('div', 'lok7-logohd'); lh.appendChild(document.createTextNode('Your logo'));
      var info = secLogo.querySelector('.form-heading-div .lok-info-wrap'); // photo guidelines bubble
      if (info) lh.appendChild(info);
      secLogo.insertBefore(lh, secLogo.firstChild);
      blk.appendChild(secLogo);
    } else { r2.classList.add('lok7-gone'); }
    col.appendChild(blk);
    col.appendChild(_v7El('p', 'lok7-seeright', 'See the card on the right.'));
  }
  // Paints every card preview (the one in the page and the one in the side
  // column) and the two rows, from what is in the form right now.
  function _v7PaintCard() {
    var st = _v7CardState();
    var nameEl = _v7ById(['input-business-name', 'business-name', 'business_name']);
    var tagEl = _v7ById(['input-tagline', 'tagline', 'business-tagline', 'business_tagline']);
    var name = (nameEl && String(nameEl.value || '').trim()) || '';
    var tag = (tagEl && String(tagEl.value || '').trim()) || '';
    var cat = _rfCategoryName(), areas = _v7AreaNames();
    var logo = _focusUrl('logo');
    var shape = logo ? _logoShapeFor(logo) : 'round';
    var k = _focusKeys('logo');
    var lpos = (_vendor && _vendor[k[0]] != null && _vendor[k[1]] != null) ? (_vendor[k[0]] + '% ' + _vendor[k[1]] + '%') : 'center';
    var cpos = st.cur && typeof st.cur.fx === 'number' && typeof st.cur.fy === 'number' ? (st.cur.fx + '% ' + st.cur.fy + '%') : 'center';
    document.querySelectorAll('.lok7-mc').forEach(function (mc) {
      var ph = mc.querySelector('.lok7-mc-ph'), lg = mc.querySelector('.lok7-mc-logo');
      _v7SetImg(ph, st.cur ? st.cur.url : '', cpos); // never the logo: no photo = the plain sky block
      lg.className = 'lok7-mc-logo' + (shape === 'square' ? ' sq' : '');
      if (!_v7SetImg(lg, logo, lpos)) lg.textContent = _v7Initials(name); else { var tn = lg.lastChild; if (tn && tn.nodeType === 3) lg.removeChild(tn); }
      mc.querySelector('.lok7-mc-n').textContent = name || 'Your business name';
      mc.querySelector('.lok7-mc-t').textContent = tag || 'Add a tagline to show here';
      mc.querySelector('.lok7-mc-c').textContent = [cat, areas[0]].filter(Boolean).join(' · ');
      mc.setAttribute('aria-label', 'Your card in The Market: ' + (name || 'no name yet') + (tag ? ', ' + tag : ''));
    });
    var r1 = document.getElementById('lok7-row-photo');
    if (r1) {
      _v7SetImg(r1.querySelector('.lok7-row-th'), st.cur ? st.cur.url : '', cpos);
      r1.querySelector('.lok7-chip').hidden = !!st.pin;
      r1.querySelector('.lok7-row-s').textContent = st.pin ? 'A photo you chose'
        : (st.cur ? 'Your ' + st.source : (st.loaded ? 'Add a cover photo and it shows here' : ''));
      r1.querySelector('.lok7-change').style.visibility = st.cands.length ? '' : 'hidden';
    }
    var r2 = document.getElementById('lok7-row-logo');
    if (r2) {
      var th = r2.querySelector('.lok7-row-th');
      th.className = 'lok7-row-th logo' + (shape === 'square' ? ' sq' : '');
      if (!_v7SetImg(th, logo, lpos)) th.textContent = _v7Initials(name); else { var t2 = th.lastChild; if (t2 && t2.nodeType === 3) th.removeChild(t2); }
      r2.querySelector('.lok7-row-s').textContent = logo ? (shape === 'round' ? 'Round' : 'Square') : 'Not added yet';
      var b = r2.querySelector('.lok7-change');
      var word = _v7.logoOpen ? 'Close' : (logo ? 'Change' : 'Add');
      b.textContent = word;
      b.setAttribute('aria-expanded', _v7.logoOpen ? 'true' : 'false');
      b.setAttribute('aria-label', word + ' logo');
    }
  }

  // ---- the basics line (phone: one row under the title; laptop: side column) ---
  var _V7_BASIC_NAMES = { name: 'Business name', category: 'Category and areas', address: 'ZIP code', desc: 'Description', tagline: 'Tagline', logo: 'Logo', intro: 'Meet the vendor' };
  function _v7GoBasic(key) {
    var el = null;
    if (key === 'name') el = _v7ById(['input-business-name', 'business-name', 'business_name']);
    else if (key === 'address') el = document.getElementById('lok-zip') || _getAddressEl();
    else if (key === 'desc') el = _getDescriptionEl();
    else if (key === 'tagline') el = _v7ById(['input-tagline', 'tagline', 'business-tagline', 'business_tagline']);
    else if (key === 'category') { var f = _v7.folds.cat; if (f) { f.set(true); f.el.scrollIntoView({ behavior: 'smooth', block: 'start' }); try { f.btn.focus({ preventScroll: true }); } catch (e) {} } return; }
    else if (key === 'logo') {
      _v7LogoPanel(true);
      var row = document.getElementById('lok7-row-logo');
      if (row) { row.scrollIntoView({ behavior: 'smooth', block: 'center' }); try { row.querySelector('.lok7-change').focus({ preventScroll: true }); } catch (e2) {} }
      return;
    } else if (key === 'cover') {
      var sec = document.getElementById('lok-portfolio-card');
      if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      var file = document.getElementById('lok-pf-file');
      if (file) file.click(); // inside the tap, so the phone opens its photo picker
      return;
    } else if (key === 'intro') {
      var fm = _v7.folds.meet;
      if (fm) { fm.set(true); fm.el.scrollIntoView({ behavior: 'smooth', block: 'start' }); var bio = document.getElementById('input-owner-bio'); if (bio) { try { bio.focus({ preventScroll: true }); } catch (e3) {} } }
      return;
    }
    if (!el) return;
    _v7Reveal(el);
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    try { el.focus({ preventScroll: true }); } catch (e4) { try { el.focus(); } catch (e5) {} }
  }
  function _v7Basics() {
    var head = document.getElementById('lok-profile-head');
    if (!head || !head.parentNode) return;
    var es = _rfEssentials(); // the six checks as before, plus Meet the vendor below
    es.forEach(function (e) { if (e.key === 'logo' && !e.done && _uploadedProfilePhotoUrl) e.done = true; }); // a logo uploaded this visit counts at once
    // F 2026-12-08 ("A, a 7th basic"): Meet the vendor counts as a basic in this list only
    // (the ring, the count and the side column). Same test as section 5's check in
    // _v7SecDone, so the list and the section number never disagree. _rfEssentials
    // itself stays six: it is the same list the old strip used, and nothing here gates publishing.
    es.push({ key: 'intro', label: 'photo and short hello',
      done: _v7.folds && _v7.folds.meet && _v7.folds.meet.btn ? !/^Add/.test(_v7.folds.meet.btn.textContent || '') : !!(_vendor && _vendor.owner_bio) });
    var done = es.filter(function (e) { return e.done; }).length, total = es.length;
    try { _v7SecDone(es); } catch (eSd) {}
    var next = null;
    for (var i = 0; i < es.length; i++) { if (!es[i].done) { next = es[i]; break; } }
    var l1, l2, act = null, actKey = null;
    if (next) {
      l1 = 'Storefront basics: ' + done + ' of ' + total;
      l2 = 'Next: add your ' + next.label;
      act = 'Add it'; actKey = next.key;
    } else if (_PF_MAX > 0 && _v7.pfLoaded && !_pfPhotos.length) {
      l1 = 'Your basics are all set';
      l2 = 'Next: add a cover photo';
      act = 'Add'; actKey = 'cover';
    } else if (_vendor && !_vendor.owner_bio) {
      l1 = 'Your basics are all set';
      l2 = 'One idea: a short personal intro. Personal sells.';
      act = 'Add it'; actKey = 'intro';
    } else {
      l1 = 'Your basics are all set';
      l2 = 'Everything here is on your storefront.';
    }
    var pct = Math.round((done / total) * 360);
    function ring() {
      var r = _v7El('div', 'lok7-ring'); r.setAttribute('aria-hidden', 'true');
      r.style.background = 'conic-gradient(#45415A 0 ' + pct + 'deg, #EEE6FD ' + pct + 'deg 360deg)';
      r.appendChild(_v7El('span', '', done + '/' + total));
      return r;
    }
    function actBtn() {
      if (!act) return null;
      var b = _v7El('button', 'lok7-change', act + ' ›'); b.type = 'button';
      b.setAttribute('aria-label', l2.replace(/^Next: /, '').replace(/^One idea: a short personal intro.*$/, 'add a short personal intro'));
      b.addEventListener('click', function (e) { e.preventDefault(); _v7GoBasic(actKey); });
      return b;
    }
    var keep = document.activeElement && document.activeElement.closest ? document.activeElement.closest('#lok-complete-strip,#lok7-side') : null;
    var strip = document.getElementById('lok-complete-strip');
    if (!strip) { strip = _v7El('div'); strip.id = 'lok-complete-strip'; head.parentNode.insertBefore(strip, head.nextSibling); }
    var sig = [done, total, l1, l2, actKey, es.map(function (e) { return e.done ? 1 : 0; }).join('')].join('|');
    if (strip.getAttribute('data-sig') === sig) return; // nothing changed: leave focus and the DOM alone
    strip.setAttribute('data-sig', sig);
    strip.innerHTML = '';
    strip.appendChild(ring());
    var bt = _v7El('div', 'lok7-bt'); bt.appendChild(_v7El('div', 'lok7-bt1', l1)); bt.appendChild(_v7El('div', 'lok7-bt2', l2));
    strip.appendChild(bt);
    var ab = actBtn(); if (ab) strip.appendChild(ab);
    var side = document.getElementById('lok7-side-basics');
    if (side) {
      side.innerHTML = '';
      var top = _v7El('div', 'lok7-sb'); top.appendChild(ring());
      var tt = _v7El('div', 'lok7-bt'); tt.appendChild(_v7El('div', 'lok7-bt1', done + ' of ' + total + ' basics'));
      if (act) {
        var nb = _v7El('button', 'lok7-link', l2); nb.type = 'button'; nb.style.cssText = 'font-weight:400;color:#6E6A85;text-align:left;min-height:24px;padding:0;text-decoration:none;';
        nb.addEventListener('click', function (e) { e.preventDefault(); _v7GoBasic(actKey); });
        tt.appendChild(nb);
      } else tt.appendChild(_v7El('div', 'lok7-bt2', l2));
      top.appendChild(tt);
      side.appendChild(top);
      var wrap = _v7El('div');
      wrap.appendChild(_v7El('div', 'lok7-sb-h', 'Storefront basics'));
      var ul = _v7El('ul', 'lok7-sb-list');
      es.forEach(function (e) {
        var li = _v7El('li');
        var m = _v7El('span', 'm' + (e.done ? '' : ' todo'), e.done ? '✓' : ''); m.setAttribute('aria-hidden', 'true');
        li.appendChild(m);
        var nm = _V7_BASIC_NAMES[e.key] || e.label;
        if (e.done) { li.appendChild(_v7El('span', '', nm)); var sr = _v7El('span', 'lok7-vh', ', done'); li.appendChild(sr); }
        else {
          var b = _v7El('button'); b.type = 'button';
          b.appendChild(document.createTextNode(nm + ' · ')); b.appendChild(_v7El('u', '', 'add it'));
          (function (key) { b.addEventListener('click', function (ev) { ev.preventDefault(); _v7GoBasic(key); }); })(e.key);
          li.appendChild(b);
        }
        ul.appendChild(li);
      });
      wrap.appendChild(ul);
      side.appendChild(wrap);
    }
    if (keep) { var again = keep.querySelector('button'); if (again) { try { again.focus({ preventScroll: true }); } catch (e9) {} } }
  }
  function _v7BuildSide(form) {
    var host = form.closest ? form.closest('.div-block-39') : null;
    if (!host || document.getElementById('lok7-side')) return;
    var side = _v7El('aside'); side.id = 'lok7-side'; side.setAttribute('aria-label', 'Storefront basics and your card in The Market');
    var basics = _v7El('div'); basics.id = 'lok7-side-basics'; basics.style.cssText = 'display:flex;flex-direction:column;gap:16px;';
    var prev = _v7El('div', 'lok7-sideprev');
    prev.appendChild(_v7El('div', 'lok7-sideprev-h', 'Your card in The Market'));
    prev.appendChild(_v7MakeCardPreview());
    prev.appendChild(_v7El('p', 'lok7-sideprev-n', 'Updates as you type.'));
    side.appendChild(basics); side.appendChild(prev);
    host.appendChild(side);
  }

  // ---- the one-time restructure ----------------------------------------------
  function _v7Build(form) {
    function step(fn) { try { fn(); } catch (e) { console.warn('[ProfilePage] v7 step skipped:', e); } }
    var head = document.getElementById('lok-profile-head');
    var secAbout = _rfSectionByHeading(/about your business/i);
    var secBiz = _rfSectionByHeading(/business information/i);
    var secCat = _rfSectionByHeading(/categories\s*&\s*locations/i);
    var secLogo = _rfSectionByHeading(/upload your logo|profile photo/i);
    var secCover = document.getElementById('lok-portfolio-card');
    var secCard = document.getElementById('lok-card-photo');
    var secMeet = document.getElementById('lok-about-you');
    if (secAbout && !secAbout.id) secAbout.id = 'lok-sec-about';
    if (secBiz && !secBiz.id) secBiz.id = 'lok-sec-business';
    if (secCat && !secCat.id) secCat.id = 'lok-sec-categories';
    if (secLogo && !secLogo.id) secLogo.id = 'lok-sec-logo';

    step(function () { _v7Head(head); });

    // 1. About your business: name, tagline, description, then Category and areas folded.
    step(function () {
      if (!secAbout) return;
      var at = _v7SecHead(secAbout, 'About your business');
      var nameIn = _v7ById(['input-business-name', 'business-name', 'business_name']);
      var nameG = _v7Group(nameIn);
      if (nameG) { _v7Relabel(nameG.querySelector('.input-heading'), 'Business name'); at = _v7After(at, nameG); }
      var tagIn = _v7ById(['input-tagline', 'tagline', 'business-tagline', 'business_tagline']);
      var tagTop = tagIn ? _v7TopChild(secAbout, tagIn) : null;
      if (tagTop) {
        _v7Relabel(tagTop.querySelector('.input-heading'), 'Tagline');
        var cnt = document.getElementById('input-tagline-count-wrap');
        if (cnt && cnt.parentNode && !cnt.parentNode.querySelector('.lok7-hint')) {
          cnt.parentNode.classList.add('lok7-tagrow');
          cnt.parentNode.insertBefore(_v7El('span', 'lok7-hint', 'One line under your name.'), cnt.parentNode.firstChild);
        }
        at = _v7After(at, tagTop);
      }
      var descEl = _getDescriptionEl();
      var descTop = descEl ? _v7TopChild(secAbout, descEl) : null;
      if (descTop) { _v7Relabel(descTop.querySelector('.input-heading'), 'Description'); at = _v7After(at, descTop); }
      Array.prototype.forEach.call(secAbout.querySelectorAll(':scope > .w-layout-grid'), _v7HideIfEmpty);
      if (secCat) {
        var f = _v7Fold('cat', { name: 'category and areas', summary: function () {
          var cat = _rfCategoryName(), areas = _v7AreaNames();
          var text = (cat || 'No category yet') + ' · ' + (areas.length ? areas.join(', ') : 'no areas yet');
          if (!cat && !areas.length) text = 'Pick your category and the areas you serve';
          return { title: 'Category and areas', text: text, filled: !!cat && areas.length > 0 };
        } });
        f.body.appendChild(secCat);
        _v7After(at, f.el);
      }
    });

    // 2. Cover photos
    step(function () { if (secCover) _v7BuildCover(secCover); });

    // 3. Your card in The Market (card photo + logo)
    step(function () {
      if (!secCard) {
        // No card-photo picker on this adapter: the block still holds the preview and the logo.
        secCard = document.createElement('section');
        secCard.className = 'section-12'; secCard.id = 'lok7-card-sec';
        form.appendChild(secCard);
      }
      _v7BuildCard(secCard, secLogo);
    });

    // 4. How customers reach you: email, phone + chips, address, then Your links folded.
    step(function () {
      if (!secBiz) return;
      var at = _v7SecHead(secBiz, 'How customers reach you', 'Messages come to your email. Your ZIP code is never shown as an address.');
      var body = _v7El('div', 'lok7-body');
      _v7After(at, body);
      var emIn = _v7ById(['input-contact-email', 'contact-email', 'contact_email', 'public_email']);
      var webIn = _v7ById(['input-website', 'website', 'website_url']);
      var liIn = document.getElementById('lok-linkedin-input');
      var igIn = _v7ById(['input-instagram', 'instagram']);
      var emG = _v7Group(emIn);
      if (emG) { _v7Relabel(emG.querySelector('.input-heading'), 'Business email'); body.appendChild(emG); }
      var phWrap = _phone && _phone.input && _phone.input.closest ? _phone.input.closest('.lokali-phone') : null;
      var phBlock = phWrap ? (phWrap.closest('[data-lokali-phone]') || _v7Group(phWrap)) : null;
      if (phBlock) { _v7Relabel(phBlock.querySelector('.input-heading'), 'Phone'); body.appendChild(phBlock); }
      var chips = _v7BuildChips();
      if (chips) {
        body.appendChild(chips);
        if (_phone && _phone.input) _phone.input.addEventListener('input', _v7SyncChips);
      }
      var addr = document.getElementById('lok-addr-block');
      if (addr) { _v7Relabel(addr.querySelector('.input-heading'), 'ZIP code'); body.appendChild(addr); }
      var links = _v7Fold('links', { name: 'your links', summary: function () {
        var have = [], miss = [];
        [[webIn, 'Website'], [liIn, 'LinkedIn'], [igIn, 'Instagram']].forEach(function (x) {
          if (!x[0]) return;
          (String(x[0].value || '').trim() ? have : miss).push(x[1]);
        });
        var text = have.length
          ? have.join(', ') + (miss.length ? ' · ' + miss.join(', ') + ' not added' : '')
          : 'Website, LinkedIn or Instagram: none added yet';
        return { title: 'Your links', text: text, filled: have.length > 0 };
      } });
      [webIn, liIn, igIn].forEach(function (inp) { var g = _v7Group(inp); if (g) links.body.appendChild(g); });
      if (webIn) _v7Relabel(webIn.previousElementSibling, 'Website');
      body.appendChild(links.el);
      Array.prototype.forEach.call(secBiz.querySelectorAll(':scope > .w-layout-grid'), _v7HideIfEmpty);
    });

    // 5. Meet the vendor: one folded row.
    step(function () {
      if (!secMeet) return;
      var at = _v7SecHead(secMeet, 'Meet the vendor');
      var f = _v7Fold('meet', { name: 'meet the vendor', avatar: true, summary: function () {
        var nm = document.getElementById('input-owner-name'), bio = document.getElementById('input-owner-bio'), lg = document.getElementById('input-owner-languages');
        var name = nm ? nm.value.trim() : '', hasBio = !!(bio && bio.value.trim()), langs = lg ? lg.value.trim() : '';
        var url = _ownerUrl();
        var bits = [];
        if (url) bits.push('Photo');
        if (hasBio) bits.push(bits.length ? 'intro' : 'Intro');
        var text = bits.join(', ');
        if (langs) text += (text ? ' · ' : '') + langs;
        var k = _focusKeys('owner');
        return {
          title: name || 'Introduce yourself',
          text: text || 'Optional. A photo and a short hello. Personal sells.',
          filled: !!(name || hasBio || url), img: url, initial: _v7Initials(name),
          pos: (_vendor && _vendor[k[0]] != null && _vendor[k[1]] != null) ? (_vendor[k[0]] + '% ' + _vendor[k[1]] + '%') : 'center'
        };
      } });
      var grid = secMeet.querySelector(':scope > .w-layout-grid');
      if (grid) {
        var note = grid.querySelector('.div-block-47 > .input-heading');
        if (note && !note.nextElementSibling.matches('input,textarea')) note.classList.add('lok7-note');
        f.body.appendChild(grid);
      }
      _v7After(at, f.el);
    });

    // New order in the form.
    step(function () {
      var cursor = document.getElementById('lok-complete-strip') || head;
      [secAbout, secCover, secCard, secBiz, secMeet].forEach(function (sec) {
        if (!sec) return;
        form.insertBefore(sec, cursor.nextSibling);
        cursor = sec;
      });
    });

    step(function () { _v7BuildSide(form); });

    // Keep the preview, the rows and the summaries in step with the form.
    step(function () {
      form.addEventListener('input', _v7Sync, true);
      form.addEventListener('change', _v7Sync, true);
      form.addEventListener('click', function () { setTimeout(_v7Sync, 0); }, true);
      var mo = new MutationObserver(_v7Sync);
      ['lok-logo-row', 'lok-owner-row'].forEach(function (id) {
        var el = document.getElementById(id);
        if (el) mo.observe(el, { childList: true });
      });
    });
  }
  function _v7SyncNow() {
    _v7.raf = 0;
    if (!_v7.built) return;
    try { _v7Basics(); } catch (e) {}
    try { _v7PaintCard(); } catch (e2) {}
    try { Object.keys(_v7.folds).forEach(function (k) { _v7.folds[k].refresh(); }); } catch (e3) {}
    try { _v7Basics(); } catch (e5) {} // again: the Meet the vendor basic reads its fold's button, refreshed just above (no-op when nothing changed)
    try { _v7SyncChips(); } catch (e4) {}
  }
  function _v7Sync() {
    if (!_v7.built || _v7.raf) return;
    _v7.raf = (window.requestAnimationFrame || window.setTimeout)(_v7SyncNow, 16);
  }
  // Deep links from other pages: open the folded row (or the logo panel) the
  // target lives in, so the jump lands on something visible.
  function _v7Hash() {
    if (_v7.hashDone) return;
    _v7.hashDone = true;
    var h = (location.hash || '').replace(/^#/, '');
    if (!h || !/^lok-/.test(h)) return;
    // Payments left this page (its own page in the menu since 2026-12-05).
    if (h === 'lok-pay-card') { window.location.replace('/vendor-dashboard/payments'); return; }
    var fm = h.match(/^lok-field-(.+)$/);
    var el = document.getElementById(fm ? fm[1] : h);
    if (!el) return;
    _v7Reveal(el);
    var go = el;
    if (h === 'lok-sec-logo') { _v7LogoPanel(true); go = document.getElementById('lok7-row-logo') || el; }
    else if (h === 'lok-about-you') { if (_v7.folds.meet) _v7.folds.meet.set(true); }
    else if (h === 'lok-sec-categories') { go = (_v7.folds.cat && _v7.folds.cat.el) || el; }
    else return; // every other target is visible: the older jump (60ms) handles it
    setTimeout(function () { go.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 140);
  }
  function _v7Apply() {
    var head = document.getElementById('lok-profile-head');
    var form = head && head.parentNode;
    if (!form) return; // unknown page layout: leave the page as the builders made it
    _v7Css();
    document.documentElement.classList.add('lok7');
    if (!_v7.built) { _v7Build(form); _v7.built = true; }
    _v7SyncNow();
    _v7Hash();
  }

  function populateUI() {
    if (!_vendor) return;
    // _setTextValueAnyId dispatches input events while populating — don't let
    // those mark the form dirty (the timeout clears after this sync pass).
    _populating = true;
    setTimeout(function () { _populating = false; }, 0);
    _bindDirtyGuard();
    _injectPaymentFields();
    _injectAboutYouCard();
    _injectPortfolioCard();
    _injectCardPhotoCard();
    _injectPhoneCallsCheckbox();
    _polishInstagramField();
    _injectLinkedinField(); // 2026-10-02 (F punchlist 9)
    _polishLogoSection();
    _polishEmailField();
    _reorderProfileSections();
    _setTextValueAnyId(['input-owner-name'], _v('owner_name'));
    _setTextValueAnyId(['input-owner-bio'], _v('owner_bio'));
    _setTextValueAnyId(['input-owner-languages'], _v('owner_languages'));
    _uploadedOwnerPhotoUrl = null;
    _ensureCenterBtn('owner');
    _ensureCenterBtn('logo');
    window.LokaliDashboard.setCheckboxValue('checkbox-phone-calls', _vendor.phone_calls !== false);
    _renderPortfolio();
    _dbg('[LokaliProfile] tagline value from API:', JSON.stringify(_vendor.tagline), '| business_tagline:', JSON.stringify(_vendor.business_tagline));

    _setTextValueAnyId(['input-business-name', 'business-name', 'business_name'], _v('business_name', 'businessName'));
    _setDescriptionValue(_v('business_description', 'businessDescription'));
    _setTextValueAnyId(['input-tagline', 'tagline', 'business-tagline', 'business_tagline'], _v('tagline', 'business_tagline', 'businessTagline'));
    _setTextValueAnyId(['input-instagram', 'instagram', 'instagram-handle', 'instagram_handle', 'instagram_url'], _v('instagram_url', 'instagram_handle', 'instagram'));
    _setTextValueAnyId(['input-website', 'website', 'website_url'], _v('website_url', 'websiteUrl'));
    _setTextValueAnyId(['lok-linkedin-input'], _v('linkedin_url')); // 2026-10-02
    _setTextValueAnyId(['input-venmo'], _v('venmo_username'));
    _setTextValueAnyId(['input-cashapp'], _v('cashapp_cashtag'));
    _setTextValueAnyId(['input-paypal'], _v('paypalme_slug'));
    _setTextValueAnyId(['input-zelle'], _v('zelle_contact'));
    _setTextValueAnyId(['input-otherpay-url'], _v('other_pay_url'));
    _setTextValueAnyId(['input-otherpay-label'], _v('other_pay_label'));
    _setTextValueAnyId(['input-contact-email', 'contact-email', 'contact_email', 'public_email'], _v('contact_email', 'contactEmail'));
    var addressVal = _v('address');
    var addressEl = _getAddressEl();
    if (addressEl && addressEl.value !== undefined) addressEl.value = addressVal;
    try { _zipFromOrig(); } catch (eZ) {}
    _setPhotoUrlValue(_v('profile_photo', 'profilePhoto'));
    var phoneVal = _v('phone_number', 'phoneNumber');
    if (_phone && phoneVal) {
      _phone.setNumber(phoneVal);
    } else {
      _setTextValueAnyId(['input-phone', 'phone'], phoneVal);
    }
    _uploadedProfilePhotoUrl = null;
    if (_vendor.profile_photo || _vendor.profilePhoto) {
      _setProfilePhotoPreviewSrc(_vendor.profile_photo || _vendor.profilePhoto);
    }
    var textMsg = _vendor.text_messages || _vendor.textMessages;
    var whatsapp = _vendor.whatsapp_messages || _vendor.whatsappMessages;
    window.LokaliDashboard.setCheckboxValue('checkbox-text-messages', !!textMsg);
    window.LokaliDashboard.setCheckboxValue('checkbox-whatsapp', !!whatsapp);

    var catRaw = _vendor.categories_id || _vendor.categoriesId || _vendor.category_id;
    var primaryCategory = Array.isArray(catRaw) ? catRaw[0] : catRaw;

    _populateCategoryDropdown();
    _initLocationTokenMultiSelect();

    if (primaryCategory != null) {
      var categorySelect = _getCategorySelect();
      if (categorySelect) categorySelect.value = String(primaryCategory);
    }
    _initCategoryPills();
    _applyProfileRefresh();
    if (_V7) { try { _v7Apply(); } catch (e7) { console.warn('[ProfilePage] v7 layout skipped:', e7); } }
  }

  function _parseLocationsArray(data) {
    if (Array.isArray(data)) return data;
    if (data && typeof data === 'object') {
      if (Array.isArray(data.records)) return data.records;
      if (Array.isArray(data.items)) return data.items;
      if (Array.isArray(data.data)) return data.data;
      if (Array.isArray(data.locations)) return data.locations;
      var keys = Object.keys(data);
      for (var k = 0; k < keys.length; k++) {
        if (Array.isArray(data[keys[k]])) return data[keys[k]];
      }
    }
    return [];
  }

  function _getLocationLabel(loc) {
    if (!loc) return '';
    return loc.name || loc.location_name || loc.title || loc.value || (loc.id != null ? String(loc.id) : (loc.location_id != null ? String(loc.location_id) : ''));
  }

  function _getDescriptionEl() {
    var el = document.getElementById('textarea-description') || document.getElementById('description') || document.getElementById('business-description');
    if (!el) return null;
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') return el;
    return el.querySelector && (el.querySelector('textarea') || el.querySelector('input')) || el;
  }

  function _setDescriptionValue(value) {
    var el = _getDescriptionEl();
    if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')) el.value = value || '';
  }

  function _getPhotoUrlEl() {
    var el = document.getElementById('photo-url') || document.getElementById('input-photo-url');
    if (!el) return null;
    if (el.tagName === 'INPUT') return el;
    return el.querySelector('input');
  }

  function _getAddressEl() {
    var el = document.getElementById('input-address') || document.getElementById('address') || document.getElementById('business-address') || document.querySelector('[data-lokali-address]');
    if (!el) return null;
    if (el.tagName === 'INPUT') return el;
    return el.querySelector && el.querySelector('input') || el;
  }

  function _setPhotoUrlValue(value) {
    var el = _getPhotoUrlEl();
    if (el) el.value = value || '';
  }

  function _getCategorySelect() {
    var el = document.getElementById('select-category') || document.getElementById('category') || document.getElementById('business-category');
    if (el && el.tagName === 'SELECT') return el;
    if (el && el.querySelector) return el.querySelector('select');
    return document.querySelector('select[name="category"]') || document.querySelector('[data-lokali-category] select');
  }

  function _populateCategoryDropdown() {
    var sel = _getCategorySelect();
    if (!sel) return;
    sel.innerHTML = '';
    var placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = 'Select category';
    sel.appendChild(placeholder);
    if (_categories && _categories.length) {
      _categories.forEach(function (cat) {
        var id = cat.id != null ? cat.id : cat.category_id;
        var label = cat.name || cat.category_name || (id != null ? String(id) : '');
        if (id == null) return;
        var opt = document.createElement('option');
        opt.value = String(id);
        opt.textContent = label || ('Category ' + id);
        sel.appendChild(opt);
      });
    }
  }

  // Category icons — same Webflow assets The Market sidebar uses (lokali-browse.js
  // CATEGORY_LIST), keyed by category.slug, so the picker matches the guide the
  // customer-facing filter shows. Rendered as CSS-mask icons following text color.
  var _CAT_ICON_ASSET = 'https://www.golokali.com/_wf/cdn.prod.website-files.com/6989095758ae17edfc424d30/';
  var _CAT_ICON_BY_SLUG = {
    beauty:      _CAT_ICON_ASSET + '6a18f2524e31974a75003735_hair%20dryer.svg',
    business:    _CAT_ICON_ASSET + '6a18f6d4b01673d30ca9bcb8_briefcase.svg',
    children:    _CAT_ICON_ASSET + '6a18f6d4f1bbd4795f5345bc_backpack.svg',
    events:      _CAT_ICON_ASSET + '6a18f6d414c76bb968f180db_balloon.svg',
    food:        _CAT_ICON_ASSET + '6a186b067365d964abee8918_utensils-solid.png',
    handcrafted: _CAT_ICON_ASSET + '6a186b061a80eb9ba75f0d0a_scissors-solid.png',
    home:        _CAT_ICON_ASSET + '6a186b06a37dcea6514f15f9_house-regular.png',
    wellness:    _CAT_ICON_ASSET + '6a186b06cfcb6c4d6d1e1cf7_heart-regular.png',
    professional: _CAT_ICON_ASSET + '6a89a66cb52c25150db94d06_user-tie-solid.svg', // #152 Font Awesome user-tie
    fashion:      _CAT_ICON_ASSET + '6abd9355de203b3b78d6083e_shirt-solid.svg' // #196 Font Awesome shirt
  };
  var _categoryPillRowEl = null;

  // Icon-pill radio UI over the (hidden) native select — the select stays the
  // source of truth, so hydrate (select.value = saved id) and save
  // (_getFormValues reads select.value) need no changes.
  function _initCategoryPills() {
    var sel = _getCategorySelect();
    if (!sel) return;

    if (!_categoryPillRowEl || !document.body.contains(_categoryPillRowEl)) {
      sel.style.display = 'none';

      var wrapper = document.createElement('div');
      wrapper.className = 'category-pills';

      var hint = document.createElement('p');
      hint.className = 'category-hint';
      hint.textContent = 'Pick the category that fits your business best.';

      var row = document.createElement('div');
      row.className = 'category-pill-row';

      wrapper.appendChild(hint);
      wrapper.appendChild(row);
      sel.parentNode.insertBefore(wrapper, sel.nextSibling);
      _categoryPillRowEl = row;
    }

    _renderCategoryPills();
  }

  function _renderCategoryPills() {
    if (!_categoryPillRowEl) return;
    var sel = _getCategorySelect();
    if (!sel) return;

    _categoryPillRowEl.innerHTML = '';

    (_categories || []).forEach(function (cat) {
      var id = cat.id != null ? cat.id : cat.category_id;
      if (id == null) return;
      var label = cat.name || cat.category_name || ('Category ' + id);
      var slug = cat.slug || '';
      var on = String(sel.value) === String(id);

      var pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'category-pill' + (on ? ' is-on' : '');
      pill.setAttribute('aria-pressed', on ? 'true' : 'false');

      var iconUrl = _CAT_ICON_BY_SLUG[slug];
      if (iconUrl) {
        var ic = document.createElement('span');
        ic.className = 'cp-ic';
        ic.style.webkitMaskImage = 'url(' + iconUrl + ')';
        ic.style.maskImage = 'url(' + iconUrl + ')';
        pill.appendChild(ic);
      }

      var text = document.createElement('span');
      text.textContent = label;
      pill.appendChild(text);

      pill.addEventListener('click', function () {
        // Programmatic select.value fires no change event — the guard AND the
        // save bar would miss category picks (same repaint bug as the owner
        // photo: bare _dirty leaves SAVE dimmed + pointer-events:none).
        if (String(sel.value) !== String(id)) { _dirty = true; _editSeq++; _autoField = pill; setTimeout(_refreshSaveBar, 0); _autoSoon(300); }
        sel.value = String(id);
        _renderCategoryPills();
      });
      _categoryPillRowEl.appendChild(pill);
    });
  }

  function _initLocationTokenMultiSelect() {
    var container = document.getElementById('locations-token') || document.getElementById('locations') || document.getElementById('service-areas') || document.querySelector('[data-lokali-locations]');
    if (!container) return;

    container.innerHTML = '';

    var wrapper = document.createElement('div');
    wrapper.className = 'location-multi';

    var hint = document.createElement('p');
    hint.className = 'location-hint';
    hint.textContent = 'Tap every area you serve. Pick as many as you like.';

    var pills = document.createElement('div');
    pills.className = 'location-pills';

    var count = document.createElement('p');
    count.className = 'location-count';

    wrapper.appendChild(hint);
    wrapper.appendChild(pills);
    wrapper.appendChild(count);
    container.appendChild(wrapper);

    _locationPillsEl = pills;
    _locationCountEl = count;

    _renderLocationPills();
  }

  function _isLocationSelected(id) {
    return _selectedLocationIds.some(function (x) { return String(x) === String(id); });
  }

  function _toggleLocation(id) {
    var n = parseInt(id, 10);
    if (isNaN(n)) return;
    if (_isLocationSelected(n)) {
      _selectedLocationIds = _selectedLocationIds.filter(function (x) {
        return String(x) !== String(n);
      });
    } else {
      _selectedLocationIds.push(n);
    }
    // Pills are buttons, so the INPUT/SELECT dirty guards never see this change;
    // without the flag SAVE stays at pointer-events:none (same fix as the
    // category pills, 2026-10-19 bug review H3).
    _dirty = true; _editSeq++; _autoField = null; setTimeout(_refreshSaveBar, 0); _autoSoon(600);
    _renderLocationPills();
  }

  function _renderLocationPills() {
    if (!_locationPillsEl) return;
    _locationPillsEl.innerHTML = '';

    // All active locations as toggle pills. A selected id the active list no
    // longer carries (deactivated community, e.g. Houston paused 2026-07-27)
    // used to render as a cryptic "Location N" pill — Francesca 2026-08-13:
    // hide it instead. The id STAYS in _selectedLocationIds, so saves preserve
    // the pick and the named pill reappears if the community reactivates.
    var entries = [];
    if (_locations && _locations.length) {
      for (var i = 0; i < _locations.length; i++) {
        var loc = _locations[i];
        var id = loc.id != null ? loc.id : loc.location_id;
        if (id == null) continue;
        entries.push({ id: id, label: _getLocationLabel(loc) || ('Location ' + id) });
      }
    }

    entries.forEach(function (entry) {
      var on = _isLocationSelected(entry.id);

      var pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'location-pill' + (on ? ' is-on' : '');
      pill.setAttribute('aria-pressed', on ? 'true' : 'false');

      var glyph = document.createElement('span');
      glyph.className = 'lp-g';
      glyph.textContent = on ? '✓' : '+';

      var label = document.createElement('span');
      label.textContent = entry.label;

      pill.appendChild(glyph);
      pill.appendChild(label);
      pill.addEventListener('click', function () { _toggleLocation(entry.id); });
      _locationPillsEl.appendChild(pill);
    });

    if (_locationCountEl) {
      var total = entries.length;
      var chosen = _selectedLocationIds.length;
      _locationCountEl.textContent = chosen === 0
        ? 'Select at least one area so customers can find you on The Market.'
        : 'Serving ' + chosen + ' of ' + total + (total === 1 ? ' area' : ' areas');
    }
  }

  function _getUploadedPhotoUrlFromResponse(data) {
    if (!data) return null;
    var url = data.url || data.profile_photo || data.path || data.file_url || data.image_url
      || (data.record && (data.record.url || data.record.profile_photo || data.record.path || data.record.file_url || data.record.image_url))
      || (data.data && (data.data.url || data.data.profile_photo || data.data.path || data.data.file_url || data.data.image_url))
      || (data.result && (data.result.url || data.result.profile_photo || data.result.path || data.result.file_url))
      || (data.updated_vendor && (data.updated_vendor.url || data.updated_vendor.profile_photo || data.updated_vendor.path || data.updated_vendor.file_url || data.updated_vendor.image_url))
      || (data.file && (data.file.url || data.file.profile_photo || data.file.path))
      || (data.image && (data.image.url || data.image.profile_photo || data.image.path))
      || null;
    return url || null;
  }

  function bindEvents() {
    var photoInput = _getPhotoUrlEl();
    if (photoInput) {
      photoInput.addEventListener('input', function () {
        var url = photoInput.value.trim();
        if (url) _setProfilePhotoPreviewSrc(url);
      });
    }

    var fileUpload = document.getElementById('vendor-profile-photo-upload');
    if (fileUpload && window.LokaliAPI && window.LokaliAPI.vendors && window.LokaliAPI.vendors.uploadProfilePhoto) {
      fileUpload.addEventListener('change', function () {
        var file = fileUpload.files && fileUpload.files[0];
        if (!file || file.type.indexOf('image/') !== 0) {
          fileUpload.value = '';
          return;
        }
        var previewEl = _getProfilePhotoPreviewEl();
        var objectUrl = URL.createObjectURL(file);
        _setProfilePhotoPreviewSrc(objectUrl);

        window.LokaliAPI.vendors.uploadProfilePhoto(file)
          .then(function (res) {
            if (res.error) {
              console.error('[ProfilePage] photo upload error:', res.error);
              if (objectUrl) URL.revokeObjectURL(objectUrl);
              if (previewEl && _vendor && _vendor.profile_photo) _setProfilePhotoPreviewSrc(_vendor.profile_photo);
              return;
            }
            var url = _getUploadedPhotoUrlFromResponse(res.data);
            if (url) {
              _uploadedProfilePhotoUrl = url;
              _setProfilePhotoPreviewSrc(url);
              _setPhotoUrlValue(url);
              if (objectUrl) URL.revokeObjectURL(objectUrl);
              // Feedback 2026-08-13: uploads persist server-side instantly, but
              // nothing said so — vendors went hunting for a save button.
              _showToast('success', 'Logo uploaded and saved automatically.');
              _resetFocus('logo'); _ensureCenterBtn('logo');
            } else {

              window.LokaliAPI.vendors.me()
                .then(function (vendorRes) {
                  if (!vendorRes.error && vendorRes.data) {
                    var raw = vendorRes.data;
                    if (Array.isArray(raw) && raw.length > 0) _vendor = raw[0];
                    else if (raw && raw.vendor && typeof raw.vendor === 'object') _vendor = raw.vendor;
                    else if (raw && typeof raw === 'object') _vendor = raw;
                    var newUrl = _vendor && (_vendor.profile_photo || _vendor.profilePhoto);
                    if (newUrl) {
                      _uploadedProfilePhotoUrl = newUrl;
                      _setProfilePhotoPreviewSrc(newUrl);
                      _setPhotoUrlValue(newUrl);
                      _showToast('success', 'Logo uploaded and saved automatically.');
                    }
                    if (typeof console !== 'undefined' && console.log) {
                      _dbg('[ProfilePage] After refetch, profile_photo:', newUrl || '(empty)');
                    }
                  }
                })
                .then(function () { if (objectUrl) URL.revokeObjectURL(objectUrl); })
                .catch(function () { if (objectUrl) URL.revokeObjectURL(objectUrl); });
            }
          })
          .catch(function (err) {
            if (objectUrl) URL.revokeObjectURL(objectUrl);
            console.error('[ProfilePage] photo upload failed:', err);
            if (previewEl && _vendor && _vendor.profile_photo) _setProfilePhotoPreviewSrc(_vendor.profile_photo);
          });
        fileUpload.value = '';
      });
    }

    var saveBtn = document.getElementById(SAVE_BTN);
    if (saveBtn) {
      saveBtn.addEventListener('click', save);
      _injectBottomSave(saveBtn);
    }
  }

  // Vendor feedback 2026-08-13: the lone SAVE sits at the top of a long page —
  // after filling the last section you had to scroll all the way back up to
  // find it. Mirror it at the natural end of the form. Anchored AFTER the
  // .w-form wrapper (sections reorder/inject inside the form, so the bar can
  // never end up mid-page).
  function _injectBottomSave(topBtn) {
    if (document.getElementById(SAVE_BTN_BOTTOM)) return;
    var formWrap = topBtn.closest ? topBtn.closest('.div-block-39') : null;
    var anchor = formWrap ? formWrap.querySelector('.w-form') : null;
    if (!anchor || !anchor.parentNode) return;
    var bar = document.createElement('div');
    bar.style.cssText = 'display:flex;justify-content:flex-start;margin:4px 0 28px;';
    var clone = topBtn.cloneNode(true);
    clone.id = SAVE_BTN_BOTTOM;
    clone.style.cursor = 'pointer';
    clone.addEventListener('click', save);
    bar.appendChild(clone);
    anchor.parentNode.insertBefore(bar, anchor.nextSibling);
  }

  function _getFormValues() {
    function bool(id)   { var el = document.getElementById(id); return el ? !!el.checked : false; }

    var phoneNumber = _phone ? _phone.getNumber() : _getValueByAnyId(['input-phone', 'phone']);
    var categorySelect = _getCategorySelect();
    var categoryId = categorySelect && categorySelect.value !== '' ? parseInt(categorySelect.value, 10) : null;
    var locationIds = _selectedLocationIds ? _selectedLocationIds.slice() : [];

    var descEl = _getDescriptionEl();
    var businessDescription = '';
    if (descEl && (descEl.tagName === 'TEXTAREA' || descEl.tagName === 'INPUT') && descEl.value != null) {
      businessDescription = String(descEl.value).trim();
    }

    var photoEl = _getPhotoUrlEl();
    var profilePhoto = _uploadedProfilePhotoUrl || (photoEl ? String(photoEl.value || '').trim() : '') || (_vendor && (_vendor.profile_photo || _vendor.profilePhoto) ? (_vendor.profile_photo || _vendor.profilePhoto) : '');
    if (profilePhoto == null) profilePhoto = '';

    var addressEl = _getAddressEl();
    var addressValue = addressEl && addressEl.value != null ? String(addressEl.value).trim() : '';

    var categoriesId = categoryId !== null
      ? _replaceFirst(_vendor ? _vendor.categories_id : [], categoryId)
      : (_vendor ? _vendor.categories_id : []);

    return {
      business_name:        _getValueByAnyId(['input-business-name', 'business-name', 'business_name']),
      business_description: businessDescription,
      tagline:              _getValueByAnyId(['input-tagline', 'tagline', 'business-tagline', 'business_tagline']),
      instagram_handle:     _cleanIgHandle(_getValueByAnyId(['input-instagram', 'instagram', 'instagram-handle', 'instagram_handle', 'instagram_url'])),
      website_url:          _getValueByAnyId(['input-website', 'website', 'website_url']),
      // 2026-10-02 LinkedIn (public). Only sent when the injected field exists,
      // so a stale cached embed can never null out a saved link.
      linkedin_url:         document.getElementById('lok-linkedin-input') ? _getValueByAnyId(['lok-linkedin-input']) : undefined,
      venmo_username:       document.getElementById('input-venmo') ? _getValueByAnyId(['input-venmo']) : undefined,
      cashapp_cashtag:      document.getElementById('input-cashapp') ? _getValueByAnyId(['input-cashapp']) : undefined,
      paypalme_slug:        document.getElementById('input-paypal') ? _getValueByAnyId(['input-paypal']) : undefined,
      zelle_contact:        document.getElementById('input-zelle') ? _getValueByAnyId(['input-zelle']) : undefined,
      other_pay_url:        document.getElementById('input-otherpay-url') ? _getValueByAnyId(['input-otherpay-url']) : undefined,
      other_pay_label:      document.getElementById('input-otherpay-label') ? _getValueByAnyId(['input-otherpay-label']) : undefined,
      contact_email:        _getValueByAnyId(['input-contact-email', 'contact-email', 'contact_email', 'public_email']),
      phone_number:         phoneNumber,
      address:              addressValue,
      // #147: geo keys are attached in save() after the Places resolution
      profile_photo:        profilePhoto,
      // #76e Meet the Vendor (owner photo: freshly uploaded URL wins, else keep saved)
      owner_name:           _getValueByAnyId(['input-owner-name']),
      owner_bio:            _getValueByAnyId(['input-owner-bio']),
      owner_languages:      _getValueByAnyId(['input-owner-languages']),
      owner_photo:          _uploadedOwnerPhotoUrl != null ? _uploadedOwnerPhotoUrl : (_vendor && _vendor.owner_photo != null ? _vendor.owner_photo : ''),
      text_messages:        bool('checkbox-text-messages'),
      whatsapp_messages:    bool('checkbox-whatsapp'),
      // #76c — only send when the injected checkbox actually exists (a stale
      // cached embed without it must not silently flip the column to false).
      phone_calls:          document.getElementById('checkbox-phone-calls') ? bool('checkbox-phone-calls') : undefined,
      category_id:          categoryId,
      categories_id:        categoriesId,
      locations_id: locationIds || []   // an empty pick is validated, not silently replaced by the old areas
    };
  }

  function _replaceFirst(arr, value) {
    var copy = Array.isArray(arr) ? arr.slice() : [];
    if (copy.length === 0) return [value];
    copy[0] = value;
    return copy;
  }

  function _validate(payload) {
    if (!payload.business_name || !payload.business_name.trim()) return 'Business name is required.';
    if (_vendor && Array.isArray(_vendor.locations_id) && _vendor.locations_id.length && (!payload.locations_id || !payload.locations_id.length)) return 'Keep at least one service area. Without one your storefront drops out of the Market.';
    // #147 (F 2026-08-22): address is required — never public, used to confirm the
    // vendor is in the neighborhood they list under.
    if (!payload.address || !String(payload.address).trim()) return 'Add your ZIP code. Just the 5 numbers: it tells shoppers you\u2019re local, and it\u2019s never shown as an address.';
    if (!/\b\d{5}(-\d{4})?\b/.test(String(payload.address))) return 'Add your 5-digit ZIP code. A street on its own isn\u2019t enough to place you.';
    if (payload.contact_email && payload.contact_email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.contact_email)) return 'Please enter a valid email address.';
    if (_phone) {
      var phoneEl = _phone.input || document.getElementById('input-phone') || document.getElementById('phone');
      if (phoneEl && phoneEl.value.trim() !== '') {
        if (!_phone.isValidNumber()) {
          return 'Please check your phone number. Pick your country from the dropdown, then enter just the local number (e.g. United States → 415 555 0123).';
        }
      }
    }
    return null;
  }

  function _showSuccessPopup() {
    _showToast('success', 'Your profile looks great. Changes saved!');
  }

  function _showErrorPopup(message) {
    _showToast('error', message || 'That didn\u2019t save. Look over your details and try again.');
  }

  function _normalizePayload(payload) {
    payload = payload || {};
    return {
      business_name:        payload.business_name != null ? String(payload.business_name) : '',
      business_description: payload.business_description != null ? String(payload.business_description) : '',
      tagline:              payload.tagline != null ? String(payload.tagline) : '',
      instagram_handle:     payload.instagram_handle != null ? String(payload.instagram_handle) : '',
      website_url:          payload.website_url != null ? String(payload.website_url) : '',
      linkedin_url:         payload.linkedin_url === undefined ? undefined : String(payload.linkedin_url == null ? '' : payload.linkedin_url), // 2026-10-02
      venmo_username:       payload.venmo_username === undefined ? undefined : (payload.venmo_username != null ? String(payload.venmo_username) : ''),
      cashapp_cashtag:      payload.cashapp_cashtag === undefined ? undefined : (payload.cashapp_cashtag != null ? String(payload.cashapp_cashtag) : ''),
      paypalme_slug:        payload.paypalme_slug === undefined ? undefined : (payload.paypalme_slug != null ? String(payload.paypalme_slug) : ''),
      zelle_contact:        payload.zelle_contact === undefined ? undefined : (payload.zelle_contact != null ? String(payload.zelle_contact) : ''),
      other_pay_url:        payload.other_pay_url === undefined ? undefined : (payload.other_pay_url != null ? String(payload.other_pay_url) : ''),
      other_pay_label:      payload.other_pay_label === undefined ? undefined : (payload.other_pay_label != null ? String(payload.other_pay_label) : ''),
      contact_email:        payload.contact_email != null ? String(payload.contact_email) : '',
      phone_number:         payload.phone_number != null ? String(payload.phone_number) : '',
      address:              payload.address != null ? String(payload.address) : '',
      address_place_id:     payload.address_place_id, address_lat: payload.address_lat, address_lng: payload.address_lng,
      address_city:         payload.address_city, address_state: payload.address_state, address_country: payload.address_country,
      profile_photo:        (payload.profile_photo != null ? String(payload.profile_photo) : (payload.profilePhoto != null ? String(payload.profilePhoto) : '')),
      owner_name:           payload.owner_name != null ? String(payload.owner_name) : '',
      owner_bio:            payload.owner_bio != null ? String(payload.owner_bio) : '',
      owner_languages:      payload.owner_languages != null ? String(payload.owner_languages) : '',
      owner_photo:          payload.owner_photo != null ? String(payload.owner_photo) : '',
      text_messages:        !!payload.text_messages,
      whatsapp_messages:    !!payload.whatsapp_messages,
      phone_calls:          payload.phone_calls === undefined ? undefined : !!payload.phone_calls,
      category_id:          payload.category_id != null ? payload.category_id : null,
      categories_id:        payload.categories_id,
      locations_id:         payload.locations_id
    };
  }

  // The save buttons are Webflow DIVs, so element.disabled alone doesn't stop
  // clicks — gate re-entry with a flag and dim both buttons (top + bottom).

  // ── #147 address: required · resolved server-side · US-only ───────────────
  // Francesca 2026-08-22: the address is never public; it exists so Lokali can
  // confirm a vendor is actually in the neighborhood they list under.
  // SEC-050 (2026-08-24): resolution moved SERVER-SIDE — the typed address goes
  // to /api/lokali/address/resolve, which resolves it through Places with a
  // server key and writes the geo columns with the service role; the browser
  // can no longer write a coordinate (columns revoked from `authenticated`).
  // Non-US is refused by the route AND by a DB CHECK; a DB trigger flags
  // anything > 50 miles from every listed area for the admin queue (never a
  // block — see patch_vendor_address_geo.sql / patch_sec050_address_geo_revoke).
  var _addrGeo = null;          // last resolved geo for the address in the field
  var _addrGeoFor = '';         // the address string _addrGeo belongs to
  // F 2026-12-04: the address also pre-fills the plan sign-up billing address (Texas sales tax on plans, API #347).
  var ADDR_WHY = 'Your address is never public. We use it for two things: to confirm you’re in the neighborhood you list under (within about 50 miles of an area you serve), and, if you choose a paid plan, to fill in your billing address so the Texas sales tax on your plan is right. US addresses only.';

  // SEC-050 (2026-08-24): the address is resolved SERVER-SIDE. The browser
  // sends only the typed text to /address/resolve (Supabase JWT); the route
  // resolves it through Places with a server key and writes the geo columns
  // with the service role — the six columns are revoked from `authenticated`,
  // so the coordinates in the DB are Google's answer by construction.
  // Resolves {ok:true, formatted?, address_verified?} or {ok:false, message}.
  // A network/route failure resolves {ok:true} with nothing else — the save
  // proceeds text-only, same graceful path as the old in-browser 8s timeout.
  var _ADDR_API = ((typeof window.LOKALI_BILLING_BASE === 'string' && window.LOKALI_BILLING_BASE)
      ? window.LOKALI_BILLING_BASE
      : 'https://lokali-api.vercel.app/api/lokali').replace(/\/$/, '') + '/address/resolve';

  function _resolveAddress(addr) {
    addr = String(addr || '').trim();
    if (_addrGeo && _addrGeoFor === addr) return Promise.resolve(_addrGeo);
    var A = window.LokaliAuth;
    if (!A || typeof A.token !== 'function') return Promise.resolve({ ok: true });
    var timeout = new Promise(function (res) { setTimeout(function () { res({ ok: true }); }, 10000); });
    var lookup = A.token().then(function (jwt) {
      if (!jwt) return { ok: true };
      return fetch(_ADDR_API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + jwt },
        body: JSON.stringify({ address: addr })
      }).then(function (res) {
        if (!res.ok) return { ok: true };          // route down -> text-only save
        return res.json().then(function (d) {
          if (!d || typeof d.ok !== 'boolean') return { ok: true };
          if (!d.ok) return { ok: false, message: d.message || 'We couldn\u2019t verify that address. Check it and try again.' };
          var out = { ok: true, formatted: d.formatted || null, address_verified: ('address_verified' in d) ? d.address_verified : undefined, geo_written: !!d.geo_written };
          _addrGeo = out; _addrGeoFor = addr;
          return out;
        });
      });
    }).catch(function () { return { ok: true }; });
    return Promise.race([lookup, timeout]);
  }

  // Word list (F 2026-11-23 'fix the rest'): three Webflow boxes still carry an
  // 'eg.' hint the Webflow API can't change. Swap only a hint that still starts
  // with 'eg.', so a later Designer edit always wins.
  function _fixHintWords() {
    var map = { 'website': 'For example, www.yourbusiness.com', 'input-instagram': 'For example, @yourbusiness', 'phone': 'For example, 415 555 0123' };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el && /^\s*eg\./i.test(el.getAttribute('placeholder') || '')) el.setAttribute('placeholder', map[id]);
    });
  }
  function _injectAddressInfo() {
    var input = _getAddressEl();
    if (!input || input.getAttribute('data-lok-addr-info') === '1') return;
    input.setAttribute('data-lok-addr-info', '1');
    input.setAttribute('required', 'required');
    input.setAttribute('aria-required', 'true');
    if (!document.getElementById('lok-addr-info-css')) {
      var st = document.createElement('style'); st.id = 'lok-addr-info-css';
      st.textContent =
        '.lok-addr-info{font-family:"Plus Jakarta Sans",sans-serif;font-size:12px;line-height:1.45;color:#6E6A85;margin:6px 0 0;display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;position:relative;}' +
        '.lok-addr-info-btn{display:inline-flex;align-items:center;gap:5px;background:none;border:none;padding:0;font:inherit;color:#45415A;cursor:pointer;}' +
        '.lok-addr-info-btn svg{flex:none;}' +
        '.lok-addr-pob{flex:1 1 100%;color:#6E6A85;}' +
        '.lok-addr-pop{display:none;position:absolute;left:0;top:calc(100% + 8px);z-index:50;max-width:360px;background:#fff;border:1px solid #E7E1F3;border-radius:12px;box-shadow:0 8px 28px rgba(26,24,41,.12);padding:12px 14px;font-size:12px;line-height:1.5;color:#45415A;}' +
        '.lok-addr-info.open .lok-addr-pop,.lok-addr-info:hover .lok-addr-pop{display:block;}' +
        '.lok-addr-note{font-family:"Plus Jakarta Sans",sans-serif;font-size:12px;color:#B0006A;background:#FDE6F2;border:1px solid #FDE6F2;border-radius:8px;padding:8px 10px;margin-top:8px;display:none;}';
      document.head.appendChild(st);
    }
    var row = document.createElement('div'); row.className = 'lok-addr-info';
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'lok-addr-info-btn';
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/><path d="M12 16v-5M12 8h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
    btn.appendChild(document.createTextNode('Required: why we ask for this'));
    var pop = document.createElement('div'); pop.className = 'lok-addr-pop'; pop.setAttribute('role', 'tooltip');
    pop.innerHTML = '<strong style="color:#45415A;">Your address is never public.</strong> ' + ADDR_WHY.replace('Your address is never public. ', '');
    btn.addEventListener('click', function () {
      var open = !row.classList.contains('open');
      row.classList.toggle('open', open); btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('click', function (e) { if (!row.contains(e.target)) row.classList.remove('open'); });
    row.appendChild(btn); row.appendChild(pop);
    // PO Box (2026-09-28): the Google suggestions list never shows a box, so a
    // vendor typing one sees five wrong street addresses. Nothing here requires
    // picking one — /address/resolve keeps the typed box and geolocates its
    // city/ZIP — but say so, or they assume boxes are refused.
    var pob = document.createElement('span'); pob.className = 'lok-addr-pob';
    pob.textContent = 'Have a PO Box? Type it in full with city, state and ZIP, and ignore the suggestions.';
    row.appendChild(pob);
    var note = document.createElement('div'); note.className = 'lok-addr-note'; note.id = 'lok-addr-note';
    var host = input.parentNode;
    if (host) { host.insertBefore(row, input.nextSibling); host.insertBefore(note, row.nextSibling); }
    input.addEventListener('input', function () { _addrGeo = null; _addrGeoFor = ''; });
    try { _zipUi(); } catch (eZ) {}
  }

  // ── ZIP code instead of a full address (F 2026-12-14 "Yes, build it") ────────
  // A storefront goes public with just a ZIP; the street is optional and asked
  // for again only when the shop turns on shipping labels. The original
  // address input stays in the page (hidden) and stays the one source of
  // truth: the two boxes below write "street, ZIP" or "ZIP" into it, and save()
  // sends it to /address/resolve exactly as before. A ZIP-only address comes
  // back as "The Woodlands, TX 77381, USA" (town, no street).
  function _zipHasStreet(a) {
    var first = String(a || '').split(',')[0].trim();
    if (!first || !/\d/.test(first)) return false;
    if (/^\d{5}(-\d{4})?$/.test(first) || /^[A-Z]{2}\s+\d{5}(-\d{4})?$/i.test(first)) return false;
    return true;
  }
  function _zipSplit(a) {
    a = String(a || '').trim();
    var zips = a.match(/\b\d{5}(?:-\d{4})?\b/g);
    var zip = zips ? zips[zips.length - 1].slice(0, 5) : '';
    var street = _zipHasStreet(a) ? a.split(',')[0].trim() : '';
    // Town: "..., The Woodlands, TX 77381, USA" -> the part before "TX 77381".
    var parts = a.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    if (parts.length && /^(usa|united states)$/i.test(parts[parts.length - 1])) parts.pop();
    var town = '';
    var last = parts[parts.length - 1] || '';
    var m = /^([A-Z]{2})\s+\d{5}/.exec(last);
    if (m && parts.length >= 2) {
      var city = parts[parts.length - 2];
      if (!(street && city === street)) town = city + ', ' + m[1];
    }
    return { zip: zip, street: street, town: town };
  }
  function _zipFromOrig() {
    var orig = _getAddressEl();
    var z = document.getElementById('lok-zip'), st = document.getElementById('lok-street'), tw = document.getElementById('lok-zip-town');
    if (!orig || !z) return;
    var sp = _zipSplit(orig.value);
    z.value = sp.zip; if (st) st.value = sp.street;
    if (tw) { tw.textContent = sp.town; tw.style.display = sp.town ? '' : 'none'; }
  }
  function _zipUi() {
    var orig = _getAddressEl();
    if (!orig || document.getElementById('lok-zip')) return;
    var host = orig.parentNode; if (!host) return;
    orig.style.display = 'none'; orig.removeAttribute('required'); orig.setAttribute('aria-hidden', 'true'); orig.tabIndex = -1;
    var info = host.querySelector('.lok-addr-info'); if (info) info.style.display = 'none';
    var head = null, p = orig.previousElementSibling;
    while (p) { if (/input-heading/.test(p.className || '')) { head = p; break; } p = p.previousElementSibling; }
    if (head) head.textContent = 'ZIP code';
    if (!document.getElementById('lok-zip-css')) {
      var cs = document.createElement('style'); cs.id = 'lok-zip-css';
      cs.textContent =
        '#lok-zip-wrap{font-family:"Plus Jakarta Sans",sans-serif;color:#4A4761;}' +
        '#lok-zip-wrap .lz-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap;}' +
        '#lok-zip-wrap input{font-family:inherit;font-size:16px;color:#45415A;background:#FAF7FF;border:1.5px solid #E4DCF7;border-radius:12px;padding:11px 14px;box-sizing:border-box;margin:0;min-height:44px;}' +
        '#lok-zip{width:120px;letter-spacing:2px;}' +
        '#lok-zip-town{font-size:14px;font-weight:600;color:#17634A;}' +
        '#lok-zip-wrap .lz-help{font-size:13px;line-height:1.5;color:#6E6A85;margin:6px 0 0;}' +
        '#lok-zip-wrap .lz-street{background:#FAF7FF;border:1px solid #E7E1F3;border-radius:14px;padding:14px;margin-top:14px;}' +
        '#lok-zip-wrap .lz-street label{display:block;font-size:14px;font-weight:600;color:#45415A;margin:0 0 4px;}' +
        '#lok-zip-wrap .lz-street label span{font-weight:500;color:#6E6A85;}' +
        '#lok-street{width:100%;max-width:420px;background:#fff !important;margin-top:8px !important;}';
      document.head.appendChild(cs);
    }
    var w = document.createElement('div'); w.id = 'lok-zip-wrap';
    w.innerHTML =
      '<div class="lz-row"><input id="lok-zip" type="text" inputmode="numeric" maxlength="10" autocomplete="postal-code" placeholder="77381" aria-label="ZIP code"><span id="lok-zip-town" style="display:none"></span></div>' +
      '<p class="lz-help">Never shown as an address. It tells shoppers you\u2019re local. Needed to go public.</p>' +
      '<div class="lz-street"><label for="lok-street">Street address <span>\u00b7 optional</span></label>' +
      '<p class="lz-help" style="margin:0;">Only needed if you print shipping labels on Lokali. We\u2019ll ask when you turn them on.</p>' +
      '<input id="lok-street" type="text" maxlength="200" autocomplete="address-line1" placeholder="1234 Main St"></div>';
    host.insertBefore(w, orig.nextSibling);
    var z = w.querySelector('#lok-zip'), st = w.querySelector('#lok-street');
    function compose() {
      var zip = String(z.value || '').trim(), street = String(st.value || '').trim();
      orig.value = street ? (street + (zip ? ', ' + zip : '')) : zip;
      _addrGeo = null; _addrGeoFor = '';
      var tw = document.getElementById('lok-zip-town'); if (tw) tw.style.display = 'none';
    }
    z.addEventListener('input', compose); st.addEventListener('input', compose);
    _zipFromOrig();
  }

  function _showAddressNote(text) {
    var n = document.getElementById('lok-addr-note');
    if (!n) return;
    if (!text) { n.style.display = 'none'; n.textContent = ''; return; }
    n.textContent = text; n.style.display = 'block';
  }

  var _saving = false;
  function _setSaving(on) {
    _saving = on;
    [SAVE_BTN, SAVE_BTN_BOTTOM].forEach(function (id) {
      var b = document.getElementById(id);
      if (!b) return;
      b.style.opacity = on ? '0.6' : '';
      b.style.pointerEvents = on ? 'none' : '';
    });
    window.LokaliDashboard.disableButton(SAVE_BTN, on);
    // Refresh layer: re-dim the button when the form is clean again.
    if (!on && typeof _refreshSaveBar === 'function') _refreshSaveBar();
  }

  function save(opts) {
    // opts.auto = save-as-you-go (step 2): quiet 'Saved' under the field instead
    // of the popup. A click on the (now hidden) Save button passes an event.
    var auto = !!(opts && opts.auto === true);
    var field = auto ? _autoField : null;
    var seq = _editSeq;
    if (_saving) return;
    var successEl = _getSuccessEl();
    var errorEl = _getErrorEl();
    if (successEl) successEl.style.display = 'none';
    if (errorEl) errorEl.style.display = 'none';
    _setSaving(true);
    var payload = _getFormValues();
    var validationError = _validate(payload);
    if (validationError) {
      console.warn('[ProfilePage] Validation failed:', validationError);
      if (auto && field) _autoMark(field, false, 'Not saved yet. ' + validationError);
      else _showErrorPopup(validationError);
      _setSaving(false);
      return;
    }
    // #147/SEC-050: resolve the typed address SERVER-SIDE before anything else
    // is written. The route writes the geo columns itself (service role) and
    // returns the trigger's verdict; the browser never touches a coordinate.
    _resolveAddress(payload.address).then(function (r) {
      if (!r.ok) { if (auto && field) _autoMark(field, false, 'Not saved yet. ' + r.message); else _showErrorPopup(r.message); _setSaving(false); return null; }
      if (r.formatted) {
        var addressEl = _getAddressEl();
        if (addressEl) addressEl.value = r.formatted;
        payload.address = r.formatted;
        try { _zipFromOrig(); } catch (eZ) {}
      }
      var body = _normalizePayload(payload);
      if (typeof console !== 'undefined' && console.log) {
        _dbg('[ProfilePage] Save payload profile_photo:', body.profile_photo ? body.profile_photo.substring(0, 60) + (body.profile_photo.length > 60 ? '...' : '') : '(empty)');
      }
      return window.LokaliAPI.vendors.updateMe(body)
        .then(function (res) {
          if (res.error) {
            console.error('[ProfilePage] save error from API:', res.error);
            if (auto && field) _autoMark(field, false, 'That didn\u2019t save. Try again in a moment.');
            else _showErrorPopup(res.error || 'Failed to save profile. Please try again.');
          } else {
            // updateMe reads back the PUBLIC columns only; keep the keys it lacks
            // (card_photo_url, address, linkedin_url) from the row we already had.
            _vendor = Object.assign({}, _vendor || {}, res.data || {});
            if (_vendor && _vendor.profile_photo) _uploadedProfilePhotoUrl = null;
            if (_editSeq === seq) _dirty = false; // saved — clear the leave-page warning (unless they kept typing)
            _rfHasSaved = true; // unlocks the "All changes saved" confirmation
            if (typeof _refreshSaveBar === 'function') _refreshSaveBar();
            if (auto) { if (field) _autoMark(field, true); } else _showSuccessPopup();
            try { _v7Sync(); } catch (e7) {} // v7: basics line, folded-row summaries
            // Out-of-area? The resolve route already returned the trigger's
            // verdict — no second query needed when the geo was written.
            if (r.geo_written) {
              if (r.address_verified === false) {
                _showAddressNote('Heads-up: this address is more than 50 miles from the areas you listed, so the Lokali team may reach out to confirm. If that’s a mistake, update the address or your areas.');
              } else { _showAddressNote(''); }
            }
          }
        })
        .catch(function (err) {
          console.error('[ProfilePage] save network error:', err);
          if (auto && field) _autoMark(field, false, 'We couldn\u2019t reach Lokali, so this didn\u2019t save. Check your connection.');
          else _showErrorPopup('Network error. Please check your connection and try again.');
        })
        .then(function () {
          _setSaving(false);
          if (_autoAgain) { _autoAgain = false; if (_dirty) _autoSoon(200); }
        });
    });
  }

  return { init: init, loadData: loadData, populateUI: populateUI, bindEvents: bindEvents, save: save };
})();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', function () { LokaliProfilePage.init(); });
} else {
  LokaliProfilePage.init();
}
