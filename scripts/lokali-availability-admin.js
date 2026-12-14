/**
 * Lokali, vendor dashboard "Availability" page (#71, link redesign
 * 2026-08-27, cleanup 2026-09-02), OWNER side.
 *
 * Load on /vendor-dashboard/availability AFTER scripts/lokali-supabase-client.js.
 * Self-mounting into <div id="lok-availability-page"></div>; no-op if absent.
 *
 * Surfaces (top to bottom):
 *   1. New clients: "accepting new clients" toggle + the general (date-less)
 *      new-client queue (#121). Off = storefront shows a books-full note.
 *   2. Booking link: the vendor's external scheduling link (Calendly/Acuity/
 *      Square etc.; https-only, DB-enforced by patch_booking_link.sql). Renders
 *      the storefront "Book an appointment" button.
 *   3. Hours: one weekly open-to-close schedule (split days = two windows). Shown
 *      on the storefront as "Hours". Saved to availability_hours.
 *
 * The NATIVE booking calendar (requests inbox, days off, capacity settings,
 * slot generation, sold-out-date waitlist) was retired 2026-08-27 after the
 * usage check showed zero real usage; its renderers were removed from this
 * file on 2026-09-02 (#157 CLEAN sweep). Do not re-wire it.
 *
 * Plan gate: has_availability_plan(vendorId) is checked up front; free vendors
 * get the upsell card (server enforces regardless; this is just honest UI).
 */
(function () {
  'use strict';

  if (!window.LokaliSupabaseReady || !window.LokaliSupabaseAPI) return;
  var API = window.LokaliSupabaseAPI.availability;
  var VENDORS = window.LokaliSupabaseAPI.vendors;
  if (!API || !VENDORS) return;

  var FONT = "'Plus Jakarta Sans', sans-serif";
  var BRAND = '#6002ee';
  var WDAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];   // schema weekday: 0=Sun … 6=Sat
  var DAYNAMES = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

  function esc(s) { return String(s == null ? '' : s).replace(/[<>&"]/g, function (c) {
    return ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c];
  }); }
  function initials(name) {
    var p = String(name || '?').trim().split(/\s+/);
    return ((p[0] || '?')[0] + (p[1] ? p[1][0] : '')).toUpperCase();
  }
  function toMin(t) { var p = String(t == null ? '0:0' : t).split(':'); return (+p[0]) * 60 + (+p[1]); }
  function fmt12(min) {
    min = ((min % 1440) + 1440) % 1440;
    var h = Math.floor(min / 60), m = min % 60, ap = h < 12 ? 'AM' : 'PM', h12 = h % 12 || 12;
    return h12 + ':' + (m < 10 ? '0' + m : m) + ' ' + ap;
  }

  // Redraw 2026-12-07 (v6 design, drawing docs/design/dashboard-rest-2026-12/availability):
  // no tinted panel with boxes inside; sections sit on the white page with thin lines,
  // 44px taps, 52x32 switches with an On/Off word, Plus Jakarta Sans everywhere.
  var MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  function todayIso() { var t = new Date(); return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2); }
  // "2026-12-28" -> "Dec 28" (one date format everywhere: "Back Dec 28").
  function fmtBack(iso) { var p = String(iso || '').slice(0, 10).split('-'); return p.length === 3 ? MONTHS[(+p[1] || 1) - 1] + ' ' + (+p[2]) : String(iso || ''); }
  // A switch: the real checkbox (role=switch) over a 52x32 track, the On/Off word beside it,
  // the whole 44px-tall label is the tap area. The word follows :checked with no script.
  function switchHtml(inputAttrs) {
    return '<label class="ava-sw"><input type="checkbox" role="switch" ' + inputAttrs + ' /><span class="ava-track"></span><span class="ava-swword" aria-hidden="true"></span></label>';
  }
  // Ink words with a small green tick (green stays for Live and paid; the words are not green).
  function okHtml(text) { return '<span class="ava-tk" aria-hidden="true">✓</span>' + esc(String(text).replace(/^✓\s*/, '')); }

  function injectStyles() {
    if (document.getElementById('lok-ava-styles')) return;
    var F = FONT;
    var css =
      '.lok-ava,.lok-ava *,#lok-away-card,#lok-away-card *{font-family:' + F + ';box-sizing:border-box;}' +
      '.lok-ava{container:lokava/inline-size;color:#45415A;font-size:16px;line-height:1.5;background:none;padding:0;border-radius:0;}' +
      // The Webflow page head (title + line under it), restyled only on this page.
      '.lok-ava-head .heading-20{font-family:' + F + ' !important;font-size:32px !important;line-height:1.08 !important;font-weight:800 !important;letter-spacing:-.9px;color:#45415A !important;margin:0 !important;}' +
      '.lok-ava-head .subheader{font-family:' + F + ' !important;font-size:16px !important;line-height:1.5 !important;font-weight:400 !important;color:#6E6A85 !important;margin-top:10px !important;max-width:640px;}' +
      '@media (max-width:599px){.lok-ava-head .heading-20{font-size:28px !important;letter-spacing:-1px;}}' +
      // Room for two columns on a laptop (the shared form-page cap is 840px).
      '@media (min-width:1200px){html .div-block-39:has(> #lok-availability-page){max-width:1240px !important;}}' +
      '#lok-availability-page .ava-hadd{margin-right:0 !important;}' +
      '.lok-ava button,.lok-ava a,.lok-ava input,.lok-ava textarea{font-family:' + F + ';}' +
      '.lok-ava button:focus-visible,.lok-ava a:focus-visible,.ava-sw input:focus-visible + .ava-track{outline:2px solid #6002EE;outline-offset:2px;}' +
      // status line: what shoppers see right now (reads saved data only)
      '.lok-ava .ava-status{margin:12px 0 0;font-size:14px;line-height:1.5;color:#6E6A85;display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center;}' +
      '.lok-ava .ava-status:empty{display:none;}' +
      '.lok-ava .ava-status .si{display:inline-flex;align-items:center;gap:8px;}' +
      '.lok-ava .ava-status .dot{width:8px;height:8px;border-radius:50%;background:#17634A;flex:none;}' +
      '.lok-ava .ava-status .live{color:#17634A;font-weight:700;}' +
      '@container lokava (max-width:599px){.lok-ava .ava-status{flex-direction:column;align-items:flex-start;gap:4px;}.lok-ava .ava-status .sep{display:none;}}' +
      // section heads, ledes, lines
      '.ava-h{margin:44px 0 12px;font-family:' + F + ';font-size:19px;line-height:1.3;font-weight:800;letter-spacing:-.3px;color:#45415A;display:flex;align-items:center;flex-wrap:wrap;gap:10px;}' +
      '.ava-head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px 12px;margin:44px 0 12px;}' +
      '.ava-head .ava-h{margin:0;}' +
      '.ava-r{font-size:14px;line-height:1.5;color:#6E6A85;}' +
      '.ava-lede{margin:-4px 0 14px;font-size:14px;line-height:1.5;color:#6E6A85;}' +
      '.ava-sec{border-top:1px solid #E7E1F3;}' +
      '.ava-tag{display:inline-block;border-radius:6px;padding:2px 8px;font-size:12px;font-weight:700;line-height:1.5;letter-spacing:0;background:#EEE6FD;color:#45415A;white-space:nowrap;}' +
      '.ava-tag.rose,.aw-chip{background:#FDE6F2;color:#B0006A;}' +
      '.ava-tk{color:#17634A;font-weight:800;margin-right:4px;}' +
      '.ava-ok{font-size:14px;line-height:1.5;font-weight:600;color:#45415A;}' +
      '.ava-bad{font-size:14px;line-height:1.5;font-weight:600;color:#B0006A;}' +
      // switch rows + the 52x32 switch
      '.ava-swrow{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:64px;padding:10px 0;border-bottom:1px solid #E7E1F3;}' +
      '.ava-t{flex:1;min-width:0;}' +
      '.ava-tt{display:flex;align-items:center;font-size:16px;line-height:1.4;font-weight:700;color:#45415A;}' +
      '.ava-ts{display:block;font-size:14px;line-height:1.5;color:#6E6A85;margin-top:2px;}' +
      '.ava-msg{display:block;font-size:14px;line-height:1.5;font-weight:600;color:#45415A;margin-top:4px;}' +
      '.ava-msg:empty{display:none;}' +
      'label.ava-sw{position:relative;display:inline-flex;align-items:center;gap:10px;min-height:44px;margin:0;cursor:pointer;flex:none;font:700 14px/1 ' + F + ';color:#45415A;}' +
      '.ava-sw input{position:absolute;right:0;top:50%;width:52px;height:32px;margin:-16px 0 0;opacity:0;cursor:pointer;z-index:1;}' +
      '.ava-sw .ava-track{position:relative;display:block;width:52px;height:32px;border-radius:16px;background:#fff;box-shadow:inset 0 0 0 1.5px #8A84A3;flex:none;transition:background .18s;}' +
      '.ava-sw .ava-track::after{content:"";position:absolute;top:2px;left:2px;width:28px;height:28px;border-radius:50%;background:#8A84A3;transition:left .18s;}' +
      '.ava-sw input:checked + .ava-track{background:#9478DC;box-shadow:none;}' +
      '.ava-sw input:checked + .ava-track::after{left:22px;background:#fff;box-shadow:0 1px 3px rgba(69,65,90,.25);}' +
      '.ava-sw .ava-swword{order:-1;}.ava-sw .ava-swword::before{content:"Off";}.ava-sw input:checked ~ .ava-swword::before{content:"On";}' +
      // buttons
      '.ava-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 22px;border-radius:12px;border:0;background:#6002EE;color:#fff;font:700 16px/1.2 ' + F + ';text-decoration:none;white-space:nowrap;cursor:pointer;}' +
      '.ava-btn:hover{background:#5200CC;}' +
      '.ava-btn[disabled]{opacity:.55;cursor:default;}' +
      '.ava-btn2{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;border-radius:12px;border:1px solid #45415A;background:#fff;color:#45415A;font:700 14px/1.2 ' + F + ';white-space:nowrap;cursor:pointer;}' +
      '.ava-btn2[disabled]{opacity:.55;cursor:default;}' +
      '.ava-tbtn{display:inline-flex;align-items:center;min-height:44px;padding:0 6px;border:0;background:none;color:#45415A;font:600 14px/1.2 ' + F + ';white-space:nowrap;cursor:pointer;text-decoration:none;}' +
      '.ava-tbtn.soft{color:#6E6A85;font-weight:500;}' +
      // layout: phone = one column, switches first (this is also the HTML order);
      // wide sheet = Hours left, the switches and the link right (grid areas).
      '.lok-ava .ava-grid{display:block;}' +
      '@container lokava (min-width:900px){' +
        '.lok-ava .ava-grid{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(300px,1fr);column-gap:56px;align-items:start;' +
          'grid-template-areas:"hours nc" "hours away" "hours link";grid-template-rows:auto auto 1fr;}' +
        '.lok-ava .ava-grid.full{grid-template-areas:"nc away" "hours link";grid-template-rows:auto 1fr;}' +
        '.lok-ava .ava-newclients{grid-area:nc;}.lok-ava .ava-grid > .ava-awayslot{grid-area:away;}.lok-ava .ava-booking{grid-area:link;}.lok-ava .ava-hours{grid-area:hours;}' +
        '.lok-ava .ava-grid:not(.full) .ava-awayslot .ava-h,.lok-ava .ava-booking > .ava-h{margin-top:36px;}' +
      '}' +
      // "?" explainer: a 22px ring in a 44px button, popover with a 44px close
      // The popover opens under the whole switch row (left edge), so it never covers the switch.
      '.lok-ava .ava-info-wrap{position:static;display:inline-flex;align-items:center;}' +
      '.lok-ava .ava-acceptrow{position:relative;}' +
      '.lok-ava .ava-info-btn{width:44px;height:44px;margin:-10px -6px -10px 2px;border:0;background:none;padding:0;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;}' +
      '.lok-ava .ava-info-btn span{width:22px;height:22px;border-radius:50%;border:1.5px solid #45415A;color:#45415A;font:800 12px/1 ' + F + ';display:flex;align-items:center;justify-content:center;}' +
      '.lok-ava .ava-info-pop{position:absolute;top:calc(100% + 4px);left:0;transform:none !important;z-index:60;width:min(380px,calc(100vw - 32px));background:#fff;border:1px solid #E7E1F3;border-radius:14px;box-shadow:0 10px 30px rgba(69,65,90,.16);padding:18px 18px 16px;display:none;text-align:left;font-weight:400;}' +
      '.lok-ava .ava-ip-h{display:block;margin:0 36px 8px 0;font-size:16px;line-height:1.4;font-weight:700;color:#45415A;}' +
      '.lok-ava .ava-ip-p{display:block;margin:0 0 8px;font-size:14px;font-weight:400;line-height:1.5;color:#45415A;}' +
      '.lok-ava .ava-ip-p:last-child{margin-bottom:0;}' +
      '.lok-ava .ava-info-x{position:absolute;top:6px;right:6px;width:44px;height:44px;border:none;background:transparent;color:#6E6A85;font-size:16px;cursor:pointer;padding:0;line-height:1;}' +
      // waiting list
      '.lok-ava .ava-wlh{margin:20px 0 6px;font-size:16px;line-height:1.4;font-weight:700;color:#45415A;}' +
      '.lok-ava .ava-wlh span{font-weight:500;font-size:14px;color:#6E6A85;}' +
      '.lok-ava .ava-list{border-top:1px solid #E7E1F3;}' +
      '.lok-ava .ava-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;min-height:68px;padding:10px 0;border-bottom:1px solid #E7E1F3;}' +
      '.lok-ava .ava-n{width:16px;font-size:14px;font-weight:700;color:#6E6A85;}' +
      '.lok-ava .ava-avatar{width:40px;height:40px;border-radius:50%;background:#EEE6FD;display:flex;align-items:center;justify-content:center;color:#45415A;font-weight:700;font-size:14px;flex-shrink:0;}' +
      '.lok-ava .ava-who{flex:1 1 160px;min-width:0;}' +
      '.lok-ava .ava-who b{display:block;font-size:16px;line-height:1.4;font-weight:600;color:#45415A;}' +
      '.lok-ava .ava-who b span{font-size:14px;font-weight:500;color:#6E6A85;}' +
      '.lok-ava .ava-who > span{display:block;font-size:14px;line-height:1.4;color:#6E6A85;overflow:hidden;text-overflow:ellipsis;}' +
      '.lok-ava .ava-cell{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;}' +
      '.lok-ava .ava-empty{margin:12px 0 0;padding:0 0 16px;font-size:16px;line-height:1.5;color:#6E6A85;border-bottom:1px solid #E7E1F3;}' +
      // booking link
      '.lok-ava .ava-booking-url{display:block;width:100%;min-height:48px;border:1px solid #9478DC;border-radius:12px;padding:0 14px;font-size:16px;color:#45415A;background:#fff;}' +
      '.lok-ava .ava-booking-url:focus,.lok-ava input[type=time]:focus,#lok-away-card input:focus,#lok-away-card textarea:focus{outline:none;border-color:#6002EE;box-shadow:0 0 0 3px #E3D6FB;}' +
      '.lok-ava .ava-booking-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:4px;min-height:44px;}' +
      '.lok-ava .ava-booking-msg{margin:0;font-size:14px;line-height:1.5;font-weight:600;color:#45415A;}' +
      // hours
      '.lok-ava .ava-hday{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 12px;align-items:center;padding:12px 0;border-bottom:1px solid #E7E1F3;min-height:68px;}' +
      '.lok-ava .ava-hlabel{grid-column:1 / -1;font-size:16px;line-height:1.4;font-weight:700;color:#45415A;}' +
      '.lok-ava .ava-hwins{display:flex;flex-wrap:wrap;gap:8px;min-width:0;}' +
      '.lok-ava .ava-hctl{display:flex;gap:4px;justify-self:end;}' +
      '.lok-ava .ava-hextra{grid-column:1 / -1;}' +
      '@container lokava (min-width:600px){.lok-ava .ava-hday{grid-template-columns:120px minmax(0,1fr) auto;}.lok-ava .ava-hlabel{grid-column:auto;}}' +
      '.lok-ava .ava-hwin{display:inline-flex;align-items:center;height:44px;padding:0 0 0 14px;border:1px solid #E7E1F3;border-radius:12px;background:#fff;}' +
      '.lok-ava .ava-htime{font-size:14px;line-height:1.2;font-weight:600;color:#45415A;white-space:nowrap;}' +
      '.lok-ava .ava-hwin button{width:44px;height:44px;margin:-1px -1px -1px 0;border:0;background:none;color:#6E6A85;font-size:14px;cursor:pointer;padding:0;}' +
      '.lok-ava .ava-closed{display:flex;align-items:center;min-height:44px;font-size:14px;color:#6E6A85;}' +
      '.lok-ava .ava-hadd{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:4px;}' +
      '.lok-ava .ava-hadd input[type=time]{width:140px;min-height:48px;border:1px solid #9478DC;border-radius:12px;padding:0 12px;font-size:16px;color:#45415A;background:#fff;}' +
      '.lok-ava .ava-hadd .ava-to{font-size:14px;color:#6E6A85;}' +
      '.lok-ava .ava-hadd .ava-help{font-size:14px;color:#6E6A85;}' +
      '.lok-ava .ava-herr{font-size:14px;font-weight:600;color:#B0006A;flex-basis:100%;}' +
      '.lok-ava .ava-copy{margin-top:4px;border:1px solid #9478DC;border-radius:14px;padding:14px 16px;}' +
      '.lok-ava .ava-copyto{display:block;font-size:14px;line-height:1.5;color:#45415A;}' +
      '.lok-ava .ava-copydays{display:flex;flex-wrap:wrap;gap:0 16px;margin-top:6px;}' +
      '.lok-ava .ava-copy label{display:inline-flex;align-items:center;gap:10px;min-height:44px;margin:0;font-size:14px;font-weight:600;color:#45415A;cursor:pointer;}' +
      '.lok-ava .ava-copy input[type=checkbox]{accent-color:#45415A;width:22px;height:22px;margin:0;cursor:pointer;}' +
      '.lok-ava .ava-copyacts{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;margin-top:6px;}' +
      // Free plan: one lavender block with the one violet button; Away beside it
      '.lok-ava .ava-upsell{margin-top:28px;}' +
      '.lok-ava .ava-lock{background:#EEE6FD;border-radius:16px;padding:24px 22px;}' +
      '.lok-ava .ava-lock .ava-lockl{margin:0;font-size:14px;font-weight:600;color:#5F5B78;}' +
      '.lok-ava .ava-lock .ava-lockt{margin:8px 0 0;font-size:26px;line-height:1.15;font-weight:800;letter-spacing:-.6px;color:#45415A;}' +
      '.lok-ava .ava-lock .ava-lockp{margin:10px 0 0;font-size:16px;line-height:1.5;color:#45415A;max-width:560px;}' +
      '.lok-ava .ava-lock .ava-btn{margin-top:16px;width:100%;}' +
      '.lok-ava .ava-upsell .ava-awayslot .ava-h{margin-top:28px;}' +
      '@container lokava (min-width:600px){.lok-ava .ava-lock{padding:32px 36px;}.lok-ava .ava-lock .ava-btn{width:auto;}.lok-ava .ava-lock .ava-lockt{font-size:34px;letter-spacing:-.9px;}}' +
      '@container lokava (min-width:900px){.lok-ava .ava-upsell{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(300px,1fr);column-gap:56px;align-items:start;}.lok-ava .ava-upsell .ava-awayslot .ava-h{margin-top:12px;}}';
    var s = document.createElement('style');
    s.id = 'lok-ava-styles';
    s.textContent = css;
    document.head.appendChild(s);
  }

  // ==========================================================================
  function Page(mount, vendor) {
    this.mount = mount;
    this.vendorId = vendor.id;
    this.vendor = vendor;       // shared with the Away card (status line reads away_until)
    this.cfg = null;            // availability_config row (or defaults)
    this.hours = [];            // availability_hours rows (weekly schedule)
    this.waitlist = [];         // general new-client queue rows (#121)
    this.shell();
    this.loadAll();
  }

  Page.prototype.shell = function () {
    // No internal header — the Webflow page heading ("Availability" + subtitle)
    // is the single source of truth.
    this.mount.className = 'lok-ava';
    // Link redesign 2026-08-27: the native calendar is retired (usage check:
    // zero real usage), so the page is three cards:
    //   .ava-newclients = accepting toggle + general new-client queue (#121;
    //                     stays at the TOP per F 2026-08-22)
    //   .ava-booking    = external scheduling link (Calendly/Acuity/etc.)
    //   .ava-hours      = weekly hours (the storefront Hours card)
    // Redraw 2026-12-07: a status line on top, then one grid. HTML order is the
    // phone order (New clients, Away, Booking link, Hours); on a wide sheet grid
    // areas put Hours on the left. The Away card (built by awayCard() for every
    // plan, outside this mount) is moved into its slot so it sits in the grid.
    this.mount.innerHTML =
      '<p class="ava-status" aria-live="polite"></p>' +
      '<div class="ava-grid">' +
        '<section class="ava-newclients"></section>' +
        '<div class="ava-awayslot"></div>' +
        '<section class="ava-booking"></section>' +
        '<section class="ava-hours"></section>' +
      '</div>';
    this.$status = this.mount.querySelector('.ava-status');
    this.$grid = this.mount.querySelector('.ava-grid');
    this.$booking = this.mount.querySelector('.ava-booking');
    this.$hours = this.mount.querySelector('.ava-hours');
    this.$newclients = this.mount.querySelector('.ava-newclients');
    moveAwayCard(this.mount.querySelector('.ava-awayslot'));

    // Offer-spot delegation, bound ONCE on the mount. It used to be re-bound
    // inside the (since retired) sold-out waitlist renderer on every render,
    // and since only innerHTML was replaced the listeners stacked up, so one
    // "Offer spot" click fired the RPC once per render since page load.
    var self = this;
    this.mount.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-offer]');
      if (btn) { self.offerSpot(Number(btn.getAttribute('data-offer'))); return; }
      // Remove / Withdraw links, two-tap: the first tap arms the link
      // ("Sure? Tap again"), the second executes. Delegated once here, so
      // re-renders never stack listeners (the offerSpot lesson above).
      var act = e.target.closest('[data-wremove], [data-wwithdraw]');
      if (!act) return;
      if (act.getAttribute('data-armed') !== '1') {
        act.setAttribute('data-armed', '1');
        act.textContent = act.hasAttribute('data-wremove') ? 'Yes, remove' : 'Yes, withdraw';
        act.style.color = '#B0006A';
        return;
      }
      act.textContent = 'Saving…';
      var isRemove = act.hasAttribute('data-wremove');
      var id = Number(act.getAttribute(isRemove ? 'data-wremove' : 'data-wwithdraw'));
      (isRemove ? API.removeWaitlist(id) : API.withdrawOffer(id)).then(function (r) {
        if (r && r.error) {
          act.textContent = 'That didn\u2019t save. Try again in a minute.';
          console.warn('[availability] waitlist action failed', r.error);
          return;
        }
        self.refreshQueue();
      });
    });
    // The Away card saves on its own; keep the status line in step.
    this.mount.addEventListener('lok-away-change', function () { self.renderStatus(); });
  };

  // One line on top saying what shoppers see right now. Reads saved data only.
  Page.prototype.renderStatus = function () {
    if (!this.$status) return;
    var c = this.cfg || {}, v = this.vendor || {}, parts = [];
    var until = v.away_until ? String(v.away_until).slice(0, 10) : '';
    if (until && until >= todayIso()) parts.push('<span class="ava-tag rose">Back ' + esc(fmtBack(until)) + '</span>');
    var accepting = c.accepting_new_clients !== false;
    if (accepting) parts.push('<span class="dot" aria-hidden="true"></span><span class="live">Taking new clients</span>');
    else {
      var n = (this.waitlist || []).filter(function (w) { return !w.the_date; }).length;
      parts.push('Books full' + (n ? ', ' + n + ' waiting' : ''));
    }
    if ((this.hours || []).length) parts.push('Hours on your storefront');
    // Off hides the storefront booking button, so only say "on" when it shows.
    if (accepting && c.booking_url) parts.push('Booking button on');
    this.$status.innerHTML = parts.map(function (x) { return '<span class="si">' + x + '</span>'; })
      .join('<span class="sep" aria-hidden="true">\u00b7</span>');
  };

  // Re-read the queue and re-render the cards that show it.
  Page.prototype.refreshQueue = function () {
    var self = this;
    return API.listWaitlist(this.vendorId).then(function (r) {
      self.waitlist = (r && r.data) || [];
      self.renderNewClients();
    });
  };

  Page.prototype.loadAll = function () {
    var self = this;
    Promise.all([
      API.getConfig(this.vendorId),
      API.listHours(this.vendorId),
      API.listWaitlist(this.vendorId),         // general new-client queue rows
      API.waitlistOpen(this.vendorId)          // waitlist = Featured-only perk
    ]).then(function (r) {
      // No config row yet = a vendor who has never saved anything here. The
      // upsert in saveConfig creates it; the DB defaults fill the rest.
      self.cfg = (r[0] && r[0].data) || { vendors_id: self.vendorId, _absent: true };
      self.hours = (r[1] && r[1].data) || [];
      self.waitlist = (r[2] && r[2].data) || [];
      self.waitlistPlan = (r[3] && r[3].data) === true;
      self.renderAll();
    });
  };

  Page.prototype.renderAll = function () {
    this.renderNewClients();   // #121: accepting toggle + general queue, on top
    this.renderBooking();      // external scheduling link (2026-08-27)
    this.renderHours();
    this.renderStatus();
  };

  // ---- Booking link (link redesign 2026-08-27) --------------------------------
  // The vendor's external scheduling link (Calendly/Acuity/Square etc.), shown
  // on the storefront as the "Book an appointment" button. https-only — the DB
  // CHECK enforces it (patch_booking_link.sql); this mirrors it as honest UI.
  // Saved via the same availability_config upsert as everything else, so RLS's
  // owns_vendor + Pro/Featured plan gate applies server-side.
  var KNOWN_SCHEDULERS = [
    ['calendly.com', 'Calendly'], ['acuityscheduling.com', 'Acuity Scheduling'],
    ['squarespacescheduling.com', 'Acuity Scheduling'], ['square.site', 'Square Appointments'],
    ['squareup.com', 'Square Appointments'], ['setmore.com', 'Setmore'], ['booksy.com', 'Booksy']
  ];
  function schedulerFor(url) {
    try {
      var h = new URL(url).hostname.replace(/^www\./i, '').toLowerCase();
      for (var i = 0; i < KNOWN_SCHEDULERS.length; i++) {
        var d = KNOWN_SCHEDULERS[i][0];
        if (h === d || h.slice(-(d.length + 1)) === '.' + d) return KNOWN_SCHEDULERS[i][1];
      }
    } catch (e) {}
    return null;
  }
  Page.prototype.renderBooking = function () {
    var self = this;
    var cur = (this.cfg && this.cfg.booking_url) || '';
    this.$booking.innerHTML =
        '<h2 class="ava-h">Booking link</h2>' +
        '<p class="ava-lede">Paste your scheduling link and customers book straight from your storefront with a &#8220;Book an appointment&#8221; button. Works with Calendly, Acuity, Square Appointments and similar: any secure (https) link.</p>' +
        '<input type="url" class="ava-booking-url" maxlength="300" aria-label="Your scheduling link" placeholder="https://calendly.com/your-business" value="' + esc(cur) + '">' +
        '<button type="button" class="ava-btn ava-booking-save" style="display:none">Save</button>' + // save-and-undo step 3: saves when you leave the box
        '<div class="ava-booking-foot">' +
          '<p class="ava-booking-msg" aria-live="polite"></p>' +
          (cur ? '<button type="button" class="ava-tbtn soft ava-booking-clear">Remove</button>' : '') +
        '</div>';

    var input = this.$booking.querySelector('.ava-booking-url');
    var msg = this.$booking.querySelector('.ava-booking-msg');
    function hint() {
      var v = (input.value || '').trim();
      if (!v) { msg.textContent = ''; return; }
      if (!/^https:\/\/.+/i.test(v)) {
        msg.style.color = '#B0006A';
        msg.textContent = 'The link must start with https://. Copy it from your scheduler’s share button.';
        return;
      }
      var who = schedulerFor(v);
      msg.style.color = '#45415A';
      msg.innerHTML = okHtml(who ? who + ' link recognized.' : 'Link looks good.');
    }
    input.addEventListener('input', hint);
    hint();

    function save(value) {
      msg.style.color = '#6E6A85'; msg.textContent = 'Saving…';
      API.saveConfig(self.vendorId, {
        booking_url: value,
        updated_at: new Date().toISOString()
      }).then(function (r) {
        if (r && r.error) {
          msg.style.color = '#B0006A';
          msg.textContent = 'Couldn’t save. Use a full https:// link.';
          console.warn('[availability] booking_url save failed', r.error);
        } else {
          self.cfg.booking_url = value;
          self.renderBooking();
          var m2 = self.$booking.querySelector('.ava-booking-msg');
          m2.style.color = '#45415A';
          m2.innerHTML = okHtml(value ? 'Saved. The button is live on your storefront.' : 'Removed. The button is off your storefront.');
          self.renderStatus();
        }
      });
    }
    this.$booking.querySelector('.ava-booking-save').addEventListener('click', function () {
      var v = (input.value || '').trim();
      if (!v) { save(null); return; }
      if (!/^https:\/\/.+\..+/i.test(v)) {
        msg.style.color = '#B0006A';
        msg.textContent = 'That doesn’t look like a link. It must start with https://';
        input.focus();
        return;
      }
      save(v);
    });
    // Save-and-undo step 3 (F 2026-11-23): the link saves when you leave the box
    // (or press Enter); clearing it removes the button, with Undo.
    input.addEventListener('change', function () {
      var v = (input.value || '').trim();
      if (v === String(cur || '')) return;
      if (!v) { removeWithUndo(); return; }
      self.$booking.querySelector('.ava-booking-save').click();
    });
    function removeWithUndo() {
      var was = cur;
      save(null);
      if (was && window.LokaliUndo) window.LokaliUndo.show({ text: 'Booking button removed', onUndo: function () { save(was); } });
    }
    var clear = this.$booking.querySelector('.ava-booking-clear');
    if (clear) clear.addEventListener('click', function () { input.value = ''; removeWithUndo(); });
  };

  // ---- Weekly hours (the storefront Hours card) --------------------------------
  Page.prototype.renderHours = function () {
    var self = this;
    var byDay = {};
    this.hours.forEach(function (h) { (byDay[h.weekday] = byDay[h.weekday] || []).push(h); });

    var rows = [1, 2, 3, 4, 5, 6, 0].map(function (wd) {   // display Mon..Sun
      var wins = (byDay[wd] || []).slice().sort(function (a, b) { return toMin(a.open_time) - toMin(b.open_time); });
      var chips = wins.map(function (w) {
        var openM = toMin(w.open_time), closeM = toMin(w.close_time);
        return '<span class="ava-hwin" data-h="' + w.id + '">' +
            '<span class="ava-htime">' + fmt12(openM) + ' – ' + fmt12(closeM) + '</span>' +
            '<button type="button" data-delh="' + w.id + '" aria-label="Remove ' + WDAYS[wd] + ' ' + fmt12(openM) + ' to ' + fmt12(closeM) + '">&#10005;</button></span>';
      }).join('');
      // #93: a day with hours gets "Copy" (Calendly-style): pick target days,
      // Apply REPLACES those days' hours with this day's windows.
      var copyLink = wins.length
        ? '<button type="button" class="ava-tbtn ava-copylink" data-copyh="' + wd + '" aria-label="Copy ' + DAYNAMES[wd] + '’s hours to other days">Copy</button>'
        : '';
      var copyPanel = '';
      if (self._copyFrom === wd && wins.length) {
        copyPanel =
          '<div class="ava-hextra ava-copy">' +
            '<span class="ava-copyto">Copy ' + DAYNAMES[wd] + '’s hours to (this replaces those days’ existing hours):</span>' +
            '<div class="ava-copydays">' +
            [1, 2, 3, 4, 5, 6, 0].filter(function (d) { return d !== wd; }).map(function (d) {
              return '<label><input type="checkbox" class="ava-copyday" value="' + d + '" />' + WDAYS[d] + '</label>';
            }).join('') + '</div>' +
            '<div class="ava-copyacts"><button type="button" class="ava-btn2" data-copyapply="' + wd + '">Apply</button>' +
            '<button type="button" class="ava-tbtn soft" data-copycancel="1">Cancel</button></div>' +
          '</div>';
      }
      // Redraw 2026-12-07: the two time boxes show only after "+ Add" (they used to
      // sit on every day). Same inputs, same auto-save once both are picked.
      var addBoxes = self._addOpen === wd
        ? '<div class="ava-hextra"><span class="ava-hadd">' +
            '<input type="time" class="ava-hopen" data-wd="' + wd + '" step="300" aria-label="' + DAYNAMES[wd] + ' start time" />' +
            '<span class="ava-to">to</span>' +
            '<input type="time" class="ava-hclose" data-wd="' + wd + '" step="300" aria-label="' + DAYNAMES[wd] + ' end time" />' +
            '<button class="ava-btn2" data-addh="' + wd + '" style="display:none">Add</button>' + // step 3: adds itself once both times are picked
            '<span class="ava-help">Saves when both are picked</span></span></div>'
        : '';
      return '<div class="ava-hday">' +
          '<span class="ava-hlabel">' + DAYNAMES[wd] + '</span>' +
          '<div class="ava-hwins">' + (chips || '<span class="ava-closed">Closed</span>') + '</div>' +
          '<span class="ava-hctl"><button type="button" class="ava-tbtn" data-addopen="' + wd + '" aria-expanded="' + (self._addOpen === wd ? 'true' : 'false') + '">+ Add</button>' + copyLink + '</span>' +
          addBoxes + copyPanel +
        '</div>';
    }).join('');

    var intro = 'Shown on your storefront. Pick a start and an end time and it saves by itself. A lunch break is just two windows.';
    this.$hours.innerHTML =
        '<div class="ava-head"><h2 class="ava-h">Hours</h2><span class="ava-r">Repeats every week</span></div>' +
        '<p class="ava-lede">' + intro + '</p>' +
        '<div class="ava-sec">' + rows + '</div>';
    this.renderStatus();

    if (this._hoursWired) return;
    this._hoursWired = true;
    // Save-and-undo step 3 (F 2026-11-23): once a day has a start and an end
    // time, the window adds itself (same path as the old Add button).
    this.$hours.addEventListener('change', function (e) {
      var t = e.target;
      if (!t || !t.classList || !(t.classList.contains('ava-hopen') || t.classList.contains('ava-hclose'))) return;
      var wd = t.getAttribute('data-wd');
      var o = self.$hours.querySelector('.ava-hopen[data-wd="' + wd + '"]'), c = self.$hours.querySelector('.ava-hclose[data-wd="' + wd + '"]');
      if (!o || !c || !o.value || !c.value) return;
      var b = self.$hours.querySelector('button[data-addh="' + wd + '"]');
      if (toMin(c.value) <= toMin(o.value)) {
        c.style.borderColor = '#B0006A';
        var hx = b && b.parentNode && b.parentNode.querySelector('.ava-herr');
        if (b && !hx) { b.insertAdjacentHTML('afterend', '<span class="ava-herr"></span>'); hx = b.nextElementSibling; }
        if (hx) hx.textContent = 'The end time needs to be after the start.';
        return;
      }
      if (b) b.click();
    });
    this.$hours.addEventListener('click', function (e) {
      // "+ Add" opens (or closes) that day's two time boxes
      var ao = e.target.closest('button[data-addopen]');
      if (ao) {
        var awd = Number(ao.getAttribute('data-addopen'));
        self._addOpen = self._addOpen === awd ? null : awd;
        self._copyFrom = null;
        self.renderHours();
        var first = self.$hours.querySelector('.ava-hopen[data-wd="' + awd + '"]');
        if (first) first.focus();
        return;
      }
      // remove a window
      var del = e.target.closest('[data-delh]');
      if (del) {
        var did = Number(del.getAttribute('data-delh'));
        var gone = self.hours.filter(function (h) { return h.id === did; })[0];
        API.removeHours(did).then(function (r) {
          if (r && r.error) return;
          self.hours = self.hours.filter(function (h) { return h.id !== did; });
          self.renderHours();
          // Save-and-undo (F 2026-11-23): Undo puts the same window back.
          if (gone && window.LokaliUndo) window.LokaliUndo.show({ text: 'Hours removed', onUndo: function () {
            API.addHours(self.vendorId, gone.weekday, gone.open_time, gone.close_time).then(function () { self.reloadHours(); });
          } });
        });
        return;
      }
      // #93: copy-hours flow: open the panel, cancel it, or apply the copy.
      var cp = e.target.closest('[data-copyh]');
      if (cp) { self._copyFrom = Number(cp.getAttribute('data-copyh')); self._addOpen = null; self.renderHours(); return; }
      var cpc = e.target.closest('[data-copycancel]');
      if (cpc) { self._copyFrom = null; self.renderHours(); return; }
      var cpa = e.target.closest('button[data-copyapply]');
      if (cpa) {
        var src = Number(cpa.getAttribute('data-copyapply'));
        var targets = Array.prototype.slice.call(self.$hours.querySelectorAll('.ava-copyday:checked'))
          .map(function (c) { return Number(c.value); });
        if (!targets.length) { self._copyFrom = null; self.renderHours(); return; }
        var srcWins = self.hours.filter(function (h) { return h.weekday === src; });
        cpa.textContent = '…'; cpa.disabled = true;
        Promise.all(targets.map(function (twd) {
          // Replace semantics: clear the target day, then re-create the source
          // windows there.
          var dels = self.hours.filter(function (h) { return h.weekday === twd; })
            .map(function (h) { return API.removeHours(h.id); });
          return Promise.all(dels).then(function () {
            return Promise.all(srcWins.map(function (w) {
              return API.addHours(self.vendorId, twd, w.open_time, w.close_time);
            }));
          });
        })).then(function () {
          self._copyFrom = null;
          self.reloadHours();
        }).catch(function (err) {
          // Re-read from the server either way — it is the source of truth.
          console.warn('[lokali-availability] copy hours failed', err);
          self._copyFrom = null;
          self.reloadHours();
        });
        return;
      }
      // add a window
      var add = e.target.closest('button[data-addh]');
      if (add) {
        var wd = Number(add.getAttribute('data-addh'));
        var openEl = self.$hours.querySelector('.ava-hopen[data-wd="' + wd + '"]');
        var closeEl = self.$hours.querySelector('.ava-hclose[data-wd="' + wd + '"]');
        var open = openEl && openEl.value, close = closeEl && closeEl.value;
        if (!open || !close) { (openEl || closeEl).focus(); return; }
        if (toMin(close) <= toMin(open)) { closeEl.style.borderColor = '#B0006A'; closeEl.focus(); return; }
        add.textContent = '…'; add.disabled = true;
        API.addHours(self.vendorId, wd, open, close).then(function (r) {
          if (r && r.error) { add.textContent = 'Add'; add.disabled = false; var hx = add.parentNode && add.parentNode.querySelector('.ava-herr'); if (!hx) { add.insertAdjacentHTML('afterend', '<span class="ava-herr"></span>'); hx = add.nextElementSibling; } hx.textContent = 'That didn\u2019t save. Try again in a minute.'; return; }
          self._addOpen = null;   // the boxes close once the window is saved
          self.reloadHours();
        });
      }
    });
  };

  Page.prototype.reloadHours = function () {
    var self = this;
    return API.listHours(this.vendorId).then(function (rr) {
      self.hours = (rr && rr.data) || [];
      self.renderHours();
    });
  };

  // #121: the vendor-level NEW-CLIENT queue and the switch that opens it, on one
  // card. Renders for EVERY plan: the toggle is not a Featured perk (any vendor
  // can say "not taking new clients"; only the customer-side JOIN is gated), and
  // it must stay reachable when the queue is empty, which is exactly when a
  // vendor reaches for it.
  Page.prototype.renderNewClients = function () {
    var self = this, c = this.cfg || {};
    var accepting = c.accepting_new_clients !== false;
    var general = (this.waitlist || []).filter(function (w) { return !w.the_date; });

    var html =
      '<div class="ava-head"><h2 class="ava-h">New clients</h2>' +
        (general.length ? '<span class="ava-r">' + general.length + ' waiting to be taken on</span>' : '') +
      '</div>' +
      // divs/spans only in this block — an injected <p> would be auto-closed by
      // the parser around the popover's inner blocks and mangle the tree.
      '<div class="ava-sec"><div class="ava-swrow ava-acceptrow">' +
        '<div class="ava-t"><div class="ava-tt">Accepting new clients' +
          '<span class="ava-info-wrap"><button type="button" class="ava-info-btn" aria-label="What does this do?"><span aria-hidden="true">?</span></button>' +
            '<span class="ava-info-pop">' +
              '<button type="button" class="ava-info-x" aria-label="Close">✕</button>' +
              '<span class="ava-ip-h">Accepting new clients</span>' +
              '<span class="ava-ip-p"><b>On</b>: customers book you normally from your storefront.</span>' +
              (self.waitlistPlan ? '<span class="ava-ip-p"><b>Off</b>: your page says your books are full. Instead of the booking button, new customers join the waiting list on this card, and when you have room you tap <b>Offer spot</b> to invite one. Your hours stay visible either way.<' : '<span class="ava-ip-p"><b>Off</b>: your page says your books are full and hides the booking button. A waiting list for new customers comes with the Featured plan. Your hours stay visible either way.<') + '/span>' +
            '</span></span></div>' +
          '<span class="ava-ts">' + (self.waitlistPlan ? 'Off: new clients see a books-full note and can join the waiting list below.' : 'Off: new clients see a books-full note.') + '</span>' +
          '<span class="ava-msg ava-accepting-msg" aria-live="polite"></span></div>' +
        switchHtml('class="ava-accepting" aria-label="Accepting new clients"' + (accepting ? ' checked' : '')) +
      '</div></div>';

    if (general.length) {
      html += '<div class="ava-wlh">Waiting to be taken on <span>· no date in mind</span></div>' +
        '<div class="ava-list">' + waitlistRows(general) + '</div>';
    } else if (!accepting) {
      html += '<p class="ava-empty">Nobody in the queue yet. While this is off, new customers can add themselves here from your storefront.</p>';
    }
    this.$newclients.innerHTML = html;
    // Books full: New clients + queue sit over Hours on the left (wide sheets).
    if (this.$grid) this.$grid.classList.toggle('full', !accepting);
    this.renderStatus();

    // Info popover: click "?" to open, ✕ / outside click to close; clamped
    // inside the viewport on phones.
    var infoWrap = this.$newclients.querySelector('.ava-info-wrap');
    if (infoWrap) {
      var infoBtn = infoWrap.querySelector('.ava-info-btn');
      var infoPop = infoWrap.querySelector('.ava-info-pop');
      var showPop = function (on) {
        infoPop.style.display = on ? 'block' : 'none';
        if (!on) return;
        infoPop.style.transform = 'translateX(-50%)';
        var r = infoPop.getBoundingClientRect(), pad = 12, shift = 0;
        if (r.right > window.innerWidth - pad) shift = (window.innerWidth - pad) - r.right;
        else if (r.left < pad) shift = pad - r.left;
        if (shift) infoPop.style.transform = 'translateX(calc(-50% + ' + Math.round(shift) + 'px))';
      };
      infoBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); showPop(infoPop.style.display !== 'block'); });
      infoWrap.querySelector('.ava-info-x').addEventListener('click', function (e) { e.stopPropagation(); showPop(false); });
      self._infoWrap = infoWrap; self._showPop = showPop;
      if (!self._docClickBound) { // one document listener for the page, not one per render
        self._docClickBound = true;
        document.addEventListener('click', function (e) { if (self._infoWrap && !self._infoWrap.contains(e.target) && self._showPop) self._showPop(false); });
      }
    }

    // Instant-save on flip, separate from the main Settings Save so a missing DB
    // column (patch not applied yet) can never break the other settings.
    var acceptCb = this.$newclients.querySelector('.ava-accepting');
    var acceptMsg = this.$newclients.querySelector('.ava-accepting-msg');
    if (acceptCb) {
      acceptCb.addEventListener('change', function () {
        var next = acceptCb.checked;
        acceptMsg.textContent = 'Saving…';
        API.saveConfig(self.vendorId, {
          accepting_new_clients: next,
          updated_at: new Date().toISOString()
        }).then(function (r) {
          if (r && r.error) {
            acceptCb.checked = !next;
            acceptMsg.textContent = 'That didn\u2019t save. Try again in a minute.';
            console.warn('[availability] accepting_new_clients save failed (SQL patch applied?)', r.error);
          } else {
            self.cfg.accepting_new_clients = next;
            acceptMsg.textContent = next ? 'On' : 'Off';
            self.renderNewClients();          // reflect the empty-queue hint
          }
          setTimeout(function () {
            var m = self.$newclients.querySelector('.ava-accepting-msg');
            if (m) m.textContent = '';
          }, 2500);
        });
      });
    }
  };

  // Queue rows for the New clients card (Remove / Withdraw / Offer spot).
  function waitlistRows(list) {
    var out = '', firstOffer = true;
    list.forEach(function (w, idx) {
      // Every row gets "Remove" (= dealt with outside Lokali; drops the row —
      // they can rejoin later). An offered row also gets "Withdraw": the offer
      // email can't be unsent, but the row returns to waiting and the sent
      // expiry no longer applies. Both are two-tap (first tap arms a confirm).
      var links =
        (w.status === 'offered'
          ? '<button type="button" class="ava-tbtn soft" data-wwithdraw="' + w.id + '">Withdraw</button>'
          : '') +
        '<button type="button" class="ava-tbtn soft" data-wremove="' + w.id + '">Remove</button>';
      // One violet button per screen: the first Offer spot; the rest are quiet.
      var offerCls = firstOffer ? 'ava-btn' : 'ava-btn2';
      if (w.status !== 'offered') firstOffer = false;
      var right = (w.status === 'offered'
        ? '<span class="ava-tag">Offer sent</span>'
        : '<button type="button" class="' + offerCls + '" data-offer="' + w.id + '">Offer spot</button>') + links;
      out += '<div class="ava-row">' +
        '<span class="ava-n">' + (idx + 1) + '</span>' +
        '<div class="ava-avatar" aria-hidden="true">' + esc(initials(w.customer_name || w.customer_email)) + '</div>' +
        '<div class="ava-who"><b>' +
          esc(w.customer_name || w.customer_email) +
          (w.requested_qty ? ' <span>· wants ' + Number(w.requested_qty) + '</span>' : '') + '</b>' +
          '<span>' + esc(w.customer_email || '') + '</span></div>' +
        '<div class="ava-cell" data-wrow="' + w.id + '">' + right + '</div></div>';
    });
    return out;
  }

  // Offer flow (delegated from the mount in shell()).
  Page.prototype.offerSpot = function (id) {
    var self = this;
    var cellEl = this.mount.querySelector('[data-wrow="' + id + '"]');
    if (!cellEl) return;
    cellEl.innerHTML = '<span class="ava-r">Working…</span>';
    API.offerSpot(id, 6).then(function (r) {
      var res = (r && r.data) || {};
      cellEl.innerHTML = res.ok
        ? '<span class="ava-tag">Offer sent · 6h to claim</span>'
        : '<span class="ava-tag rose">Couldn’t offer</span>';
      // Email the waitlisted customer the spot's theirs (best-effort).
      if (res.ok && API.notifyOffered) {
        try { API.notifyOffered(id); } catch (e) {}
      }
      // Re-render shortly so the offered row gains its Withdraw/Remove links
      // (the pause lets the vendor read the "6h to claim" note first).
      if (res.ok) setTimeout(function () { self.refreshQueue(); }, 1800);
    });
  };

  // ---- upsell (free plan) ------------------------------------------------------
  function renderUpsell(mount) {
    mount.className = 'lok-ava';
    // Redraw 2026-12-07: one lavender block (the page's one) with the one violet
    // button; Away (every plan) beside it on a wide sheet, under it on a phone.
    mount.innerHTML =
      '<div class="ava-upsell">' +
        '<section class="ava-lock">' +
          '<p class="ava-lockl">Pro and Featured plans</p>' +
          '<p class="ava-lockt">Booking and hours</p>' +
          '<p class="ava-lockp">Show your weekly hours on your storefront and let customers book you directly through your Calendly, Acuity or Square scheduling link.</p>' +
          '<a class="ava-btn" href="/pricing">Upgrade to unlock</a>' +
        '</section>' +
        '<div class="ava-awayslot"></div>' +
      '</div>';
    moveAwayCard(mount.querySelector('.ava-awayslot'));
  }

  // The Away card is built outside the mount (it is not plan-gated); once the
  // page layout exists it moves into its slot so it sits in the same grid.
  function moveAwayCard(slot) {
    var card = document.getElementById('lok-away-card');
    if (slot && card && card.parentNode !== slot) slot.appendChild(card);
  }

  // The page title and the line under it are Webflow's (.div-block-45); give them
  // the v6 sizes and today's words (the old line spoke of the retired calendar).
  function styleHead(mount) {
    var blk = mount.parentNode && mount.parentNode.querySelector('.div-block-45');
    if (!blk) return;
    blk.classList.add('lok-ava-head');
    var sub = blk.querySelector('.subheader');
    if (sub) sub.textContent = 'Your hours, your booking link, and whether you’re taking anyone new.';
  }

  // ---- boot --------------------------------------------------------------------
  // ---- Away mode (2026-09-17, F 'build all') -----------------------------------
  // For EVERY vendor (the rest of this page is plan-gated): a dated away line
  // for the storefront and the Market card, an optional note, and whether the
  // inquiry form stays open. Saved on vendors (updateProfile); a past date is
  // "not away", so nothing has to be switched off. Hidden until the SQL patch
  // has added the columns (get_my_vendor returns the whole row, so their
  // presence on the vendor object is the gate).
  function awayCard(mount, vendor) {
    if (!vendor || vendor.away_accepts_inquiries === undefined) return;
    var S = window.LokaliSupabaseAPI;
    if (!S || !S.vendors || typeof S.vendors.updateProfile !== 'function') return;
    if (document.getElementById('lok-away-card')) return;
    if (!document.getElementById('lok-away-css')) {
      var st = document.createElement('style'); st.id = 'lok-away-css';
      // Redraw 2026-12-07: a section on the white page (heading, switch row with
      // lines), not a boxed card. Switch + heading styles come from injectStyles.
      st.textContent = '#lok-away-card{font-family:"Plus Jakarta Sans",-apple-system,sans-serif;color:#45415A;background:none;border:0;padding:0;margin:0;}' +
        '#lok-away-card .aw-body{display:none;}#lok-away-card.on .aw-body{display:block;}' +
        '#lok-away-card label.aw-l{display:block;font-size:14px;line-height:1.45;font-weight:600;color:#45415A;margin:20px 0 6px;}' +
        '#lok-away-card label.aw-l span{font-weight:500;color:#6E6A85;}' +
        '#lok-away-card input[type=date],#lok-away-card textarea{display:block;width:100%;box-sizing:border-box;font:inherit;font-size:16px;color:#45415A;background:#fff;border:1px solid #9478DC;border-radius:12px;}' +
        '#lok-away-card input[type=date]{min-height:48px;padding:0 14px;}' +
        '#lok-away-card textarea{min-height:104px;padding:12px 14px;line-height:1.5;resize:vertical;}' +
        '#lok-away-card .aw-inqrow{margin-top:8px;border-top:1px solid #E7E1F3;}' +
        '#lok-away-card .aw-acts{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px;}' +
        '#lok-away-card .aw-msg{font-size:14px;line-height:1.5;font-weight:600;color:#45415A;}' +
        '#lok-away-card .aw-msg.soft{font-weight:500;color:#6E6A85;}#lok-away-card .aw-msg.bad{color:#B0006A;}' +
        '#lok-away-card .aw-chip{display:inline-block;font-size:12px;font-weight:700;line-height:1.5;border-radius:6px;padding:2px 8px;letter-spacing:0;}';
      document.head.appendChild(st);
    }
    var today = todayIso();
    var until = vendor.away_until ? String(vendor.away_until).slice(0, 10) : '';
    var active = !!until && until >= today;
    var card = document.createElement('section'); card.id = 'lok-away-card'; if (active) card.className = 'on';
    card.innerHTML =
      '<h2 class="ava-h aw-h">Away' + (active ? '<span class="aw-chip">Back ' + esc(fmtBack(until)) + '</span>' : '') + '</h2>' +
      '<div class="ava-sec"><div class="ava-swrow"><div class="ava-t"><div class="ava-tt">I’m away</div>' +
        '<span class="ava-ts">Tell shoppers you’re not taking orders right now. Your storefront stays up, nothing else changes, and it ends by itself on the date.</span></div>' +
        switchHtml('class="aw-sw" id="lok-away-on"' + (active ? ' checked' : '') + ' aria-label="I’m away"') + '</div></div>' +
      '<div class="aw-body">' +
        '<label class="aw-l" for="lok-away-until">Back on</label><input type="date" id="lok-away-until" min="' + today + '" value="' + (active ? until : '') + '">' +
        '<label class="aw-l" for="lok-away-note">Note shoppers see <span>(optional)</span></label><textarea id="lok-away-note" maxlength="240" placeholder="Taking a short break. Orders placed now will be answered when I’m back.">' + String(vendor.away_note || '').replace(/[<>&]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]; }) + '</textarea>' +
        '<div class="ava-swrow aw-inqrow"><div class="ava-t"><div class="ava-tt">Keep taking messages while away</div><span class="ava-ts">On: the form works and shows your note. Off: the form says "back on" and nothing is sent.</span></div>' +
        switchHtml('class="aw-sw" id="lok-away-inq"' + (vendor.away_accepts_inquiries !== false ? ' checked' : '') + ' aria-label="Keep taking messages while away"') + '</div>' +
        '<div class="aw-acts"><button type="button" class="aw-save" id="lok-away-save" style="display:none">Save</button><span class="aw-msg" id="lok-away-msg" aria-live="polite"></span></div>' + // step 3: saves by itself
      '</div>';
    mount.parentNode.insertBefore(card, mount);
    var on = card.querySelector('#lok-away-on'), msg = card.querySelector('#lok-away-msg');
    // Confirmations: ink words + a small green tick; problems rose; hints soft.
    function say(t) {
      t = String(t || '');
      var ok = /^\u2713/.test(t), bad = /^(Pick the day you\u2019re back\.|That date is in the past\.|That didn\u2019t save)/.test(t);
      msg.className = 'aw-msg' + (bad ? ' bad' : (ok || !t ? '' : ' soft'));
      if (ok) msg.innerHTML = okHtml(t); else msg.textContent = t;
    }
    on.addEventListener('change', function () {
      card.classList.toggle('on', on.checked);
      if (!on.checked && active) save({ away_until: null, away_note: null, away_accepts_inquiries: true }, 'Away is off.');
      if (on.checked && !card.querySelector('#lok-away-until').value) say('Pick the day you\u2019re back and it saves by itself.');
    });
    // Save-and-undo step 3 (F 2026-11-23): the date, the note and the messages
    // switch save by themselves once Away is on and a date is picked.
    function autoAway() {
      if (!on.checked) return;
      if (!card.querySelector('#lok-away-until').value) { say('Pick the day you\u2019re back and it saves by itself.'); return; }
      card.querySelector('#lok-away-save').click();
    }
    card.querySelector('#lok-away-until').addEventListener('change', autoAway);
    card.querySelector('#lok-away-note').addEventListener('change', autoAway);
    card.querySelector('#lok-away-inq').addEventListener('change', autoAway);
    card.querySelector('#lok-away-save').addEventListener('click', function () {
      var d = card.querySelector('#lok-away-until').value;
      if (!d) { say('Pick the day you\u2019re back.'); return; }
      if (d < today) { say('That date is in the past.'); return; }
      save({ away_until: d, away_note: card.querySelector('#lok-away-note').value.trim() || null, away_accepts_inquiries: card.querySelector('#lok-away-inq').checked }, '\u2713 Saved. Shoppers now see "Away until" on your storefront.');
    });
    function save(fields, okText) {
      say('Saving\u2026');
      S.vendors.updateProfile(vendor.id, fields).then(function (r) {
        if (r && r.error) { say('That didn\u2019t save. Try again in a minute.'); console.warn('[availability] away save failed', r.error); return; }
        vendor.away_until = fields.away_until; vendor.away_note = fields.away_note; vendor.away_accepts_inquiries = fields.away_accepts_inquiries;
        active = !!fields.away_until;
        var chip = card.querySelector('.aw-chip'); if (chip) chip.parentNode.removeChild(chip);
        if (active) card.querySelector('.aw-h').insertAdjacentHTML('beforeend', '<span class="aw-chip">Back ' + esc(fmtBack(fields.away_until)) + '</span>');
        // tell the page (status line) that Away changed
        try { card.dispatchEvent(new CustomEvent('lok-away-change', { bubbles: true })); } catch (e) {}
        say(okText);
        setTimeout(function () { say(''); }, 4000);
      });
    }
  }

  function boot() {
    var mount = document.getElementById('lok-availability-page');
    if (!mount) return;
    injectStyles();
    styleHead(mount);
    VENDORS.me().then(function (r) {
      var vendor = r && r.data;
      if (!vendor || !vendor.id) return;                 // not a vendor / not signed in
      try { awayCard(mount, vendor); } catch (e) { console.warn('[availability] away card', e); }
      API.hasPlan(vendor.id).then(function (pr) {
        if (pr && pr.data === true) new Page(mount, vendor);
        else renderUpsell(mount);
      });
    });
  }

  window.LokaliSupabaseReady.then(function () {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else { boot(); }
  });
})();
