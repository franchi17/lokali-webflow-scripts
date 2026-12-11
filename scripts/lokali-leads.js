/**
 * Lokali — vendor dashboard "Leads" page (the action page).
 *
 * Load AFTER scripts/lokali-api-client.js (needs window.LokaliAPI.leads + an
 * auth token). Self-mounting into <div id="lok-leads-page"></div> — no-op if absent.
 *
 * Data sources (both existing endpoints, fetched in parallel):
 *   - leads.getMine()   → { inquiries:[full rows], events_30d:[full rows] }  (the list + statuses)
 *   - leads.analytics() → { totals, inquiries[], contacts[], views[] }        (month numbers)
 *
 * 2026-09-17 redesign (F-approved mockup, evidence-based pass):
 *   - the page lets a vendor ACT: each inquiry shows the shopper's email/phone
 *     with Reply (panel: Gmail / Outlook / mail app / copy; "I replied" marks it), Call and Text;
 *   - "Needs a reply" (status new) sits first with how long each person has
 *     waited, then "Everything else" with a Replied / Won / Closed stepper;
 *   - anonymous contact taps are COUNTED in "How people reached you" (30 days),
 *     never listed (a status on a nameless tap means nothing);
 *   - the top strip shows needs-a-reply, leads this month and the vendor's own
 *     reply time (from inquiries.first_reply_at); the month-over-month chip only
 *     appears when either month has 5+ leads, otherwise the since-you-joined total;
 *   - a vendor with no inquiries yet gets the three checkup items that bring a
 *     first lead (window.LokaliCheckup, shared with the dashboard home).
 * Replies stay off-platform (email / phone); Lokali never sees the messages.
 *
 * 2026-10-03 spam (F): a "Spam" tap on a new lead sets status 'spam' (same
 *   status grant as the stepper). Spam leads sit in their own folded group under
 *   Closed with "Not spam" (back to needs-a-reply) and Delete. They are left out
 *   of every count on this page. Server side (patch_inquiry_spam_mark.sql): two
 *   different vendors marking the same address within 30 days blocks the sender
 *   at intake; one vendor alone never blocks anyone.
 *
 * See docs/vendor-leads-analytics-maintainer-guide.md for the full data model.
 */
(function () {
  'use strict';

  var DAY = 24 * 60 * 60 * 1000, DAY30 = 30 * DAY;

  // 2026-12-07 redraw (docs/design/dashboard-rest-2026-12/leads): v6 palette. Ink is
  // #45415A (never near-black), violet only on the ONE main button, lavender for
  // chosen states, rose for "needs you", green only on the "+N vs last month" gain.
  var INK = '#45415A', GRAY = '#6E6A85', LINE = '#E7E1F3', LAV = '#EEE6FD', LAVD = '#9478DC',
      VIOLET = '#6002EE', ROSE = '#B0006A', ROSE_L = '#FDE6F2', ROSE_E = '#F6C9E0',
      GREEN = '#17634A', INLAV = '#5F5B78', RING = '#E3D6FB';
  var FONT = '"Plus Jakarta Sans",-apple-system,sans-serif';

  // Font Awesome Free 6 (CC BY 4.0) solid glyphs for the action buttons.
  var FA = {
    envelope: '<svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M48 64C21.5 64 0 85.5 0 112c0 15.1 7.1 29.3 19.2 38.4L236.8 313.6c11.4 8.5 27 8.5 38.4 0L492.8 150.4c12.1-9.1 19.2-23.3 19.2-38.4 0-26.5-21.5-48-48-48H48zM0 176V384c0 35.3 28.7 64 64 64H448c35.3 0 64-28.7 64-64V176L294.4 339.2c-22.8 17.1-54 17.1-76.8 0L0 176z"/></svg>',
    phone: '<svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M164.9 24.6c-7.7-18.6-28-28.5-47.4-23.2l-88 24C12.1 30.2 0 46 0 64C0 311.4 200.6 512 448 512c18 0 33.8-12.1 38.6-29.5l24-88c5.3-19.4-4.6-39.7-23.2-47.4l-96-40c-16.3-6.8-35.2-2.1-46.3 11.6L304.7 368C234.3 334.7 177.3 277.7 144 207.3L193.3 167c13.7-11.2 18.4-30 11.6-46.3l-40-96z"/></svg>',
    sms: '<svg viewBox="0 0 512 512" fill="currentColor" aria-hidden="true"><path d="M64 0C28.7 0 0 28.7 0 64V352c0 35.3 28.7 64 64 64h96v80c0 6.1 3.4 11.6 8.8 14.3s11.9 2.1 16.8-1.5L309.3 416H448c35.3 0 64-28.7 64-64V64c0-35.3-28.7-64-64-64H64z"/></svg>',
    check: '<svg viewBox="0 0 448 512" fill="currentColor" aria-hidden="true"><path d="M438.6 105.4c12.5 12.5 12.5 32.8 0 45.3l-256 256c-12.5 12.5-32.8 12.5-45.3 0l-128-128c-12.5-12.5-12.5-32.8 0-45.3s32.8-12.5 45.3 0L160 338.7 393.4 105.4c12.5-12.5 32.8-12.5 45.3 0z"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"/><path d="M12 11v5M12 8h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 5l7 8H5z"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 19l-7-8h14z"/></svg>'
  };
  // Stroke icons for the channel row (same drawings as before).
  var CH = {
    inquiry:   { label: 'Messages',      icon: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z', brand: true },
    email:     { label: 'Email taps',     icon: 'M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z|M22 6 12 13 2 6' },
    phone:     { label: 'Phone taps',     icon: 'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z' },
    whatsapp:  { label: 'WhatsApp taps',  icon: 'M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8z' },
    instagram: { label: 'Instagram taps', icon: 'M2 2h20v20H2z|M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z' },
    website:   { label: 'Website taps',   icon: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z|M2 12h20|M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z' },
    cta:       { label: 'Old promo button',   icon: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z' },
    showcase:  { label: 'Showcase link',  icon: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20z|M2 12h20|M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z' }
  };
  var CH_ORDER = ['inquiry', 'email', 'phone', 'whatsapp', 'instagram', 'website', 'cta', 'showcase'];

  var P = '#lok-leads-page ';
  var CSS = [
    '#lok-leads-page{font-family:' + FONT + ';color:' + INK + ';container:lqpage/inline-size;}',
    P + '*{box-sizing:border-box;}',
    P + 'button,' + P + 'input,' + P + 'a{font-family:' + FONT + ';}',
    P + 'button:focus-visible,' + P + 'a:focus-visible{outline:2px solid ' + VIOLET + ';outline-offset:2px;}',
    // privacy line under the numbers
    P + '.lq-info{display:flex;align-items:flex-start;gap:8px;font-size:14px;color:' + GRAY + ';margin:16px 0 0;line-height:1.45;}',
    P + '.lq-info svg{width:16px;height:16px;flex-shrink:0;margin-top:2px;}',
    // number boxes
    P + '.lq-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;align-items:stretch;}',
    P + '.lq-stats.four{grid-template-columns:repeat(4,minmax(0,1fr));}',
    P + '.lq-stat{border:1px solid ' + LINE + ';border-radius:14px;padding:12px 11px 10px;background:#fff;min-width:0;}',
    P + '.lq-stat.hot{border-color:' + ROSE_E + ';}',
    P + '.lq-stat .l{font-size:14px;line-height:1.3;font-weight:600;color:' + GRAY + ';}',
    P + '.lq-stat .v{font-size:30px;font-weight:800;line-height:1.15;margin-top:4px;letter-spacing:-.5px;color:' + INK + ';}',
    P + '.lq-stat .v.w{font-size:16px;line-height:1.3;margin:10px 0 4px;letter-spacing:0;}',
    P + '.lq-stat.hot .v{color:' + ROSE + ';}',
    P + '.lq-stat .v small{font-size:16px;font-weight:600;color:' + GRAY + ';letter-spacing:0;}',
    P + '.lq-stat .s{font-size:12px;color:' + GRAY + ';margin-top:4px;line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}',
    P + '.lq-stat .s b{color:' + GREEN + ';font-weight:700;}',
    P + '.lq-stat .sh{display:none;}',
    // two columns on a laptop: do (left) / what it brought (right)
    P + '.lq-main{container:lqmain/inline-size;min-width:0;}',
    P + '.lq-side{min-width:0;}',
    // section heads
    P + '.lq-sh{display:flex;align-items:center;gap:6px 10px;margin:44px 0 0;padding-bottom:14px;border-bottom:1px solid ' + LINE + ';flex-wrap:wrap;}',
    P + '.lq-sh h3{font-size:19px;font-weight:800;letter-spacing:-.3px;margin:0;color:' + INK + ';line-height:1.3;}',
    P + '.lq-cnt{display:inline-flex;align-items:center;justify-content:center;min-width:24px;height:24px;padding:0 7px;border-radius:12px;font-size:12px;font-weight:700;background:' + LAV + ';color:' + INK + ';}',
    P + '.lq-cnt.rose{background:' + ROSE_L + ';color:' + ROSE + ';}',
    P + '.lq-hint{font-size:14px;line-height:1.45;color:' + GRAY + ';margin-left:auto;}',
    P + '.lq-sh.stack .lq-hint{margin-left:0;flex-basis:100%;}',
    // a lead waiting for a reply
    P + '.lq-lead{display:grid;grid-template-columns:40px minmax(0,1fr);gap:14px;padding:20px 0;border-bottom:1px solid ' + LINE + ';align-items:start;}',
    P + '.lq-av{width:40px;height:40px;border-radius:50%;background:' + LAV + ';color:' + INK + ';font-weight:700;font-size:14px;display:flex;align-items:center;justify-content:center;}',
    P + '.lq-top{display:flex;align-items:flex-start;gap:12px;}',
    P + '.lq-who{flex:1 1 auto;min-width:0;font-size:16px;font-weight:700;color:' + INK + ';line-height:1.4;overflow-wrap:anywhere;}',
    P + '.lq-who span{font-weight:500;color:' + GRAY + ';}',
    P + '.lq-about{font-size:14px;color:' + GRAY + ';margin-top:2px;line-height:1.5;overflow-wrap:anywhere;}',
    P + '.lq-hist{font-size:14px;color:' + INK + ';margin:8px 0 0;line-height:1.5;}',
    P + '.lq-hist b{font-weight:700;}',
    P + '.lq-ans{display:flex;flex-wrap:wrap;gap:6px 24px;margin:12px 0 0;}',
    P + '.lq-an{min-width:0;}',
    P + '.lq-an small{display:block;font-size:14px;line-height:1.4;font-weight:400;color:' + GRAY + ';}',
    P + '.lq-an b{font-size:16px;font-weight:600;color:' + INK + ';overflow-wrap:anywhere;}',
    P + '.lq-msg{font-size:16px;color:' + INK + ';line-height:1.5;margin:12px 0 0;padding:2px 0 2px 14px;border-left:3px solid ' + RING + ';white-space:pre-wrap;overflow-wrap:anywhere;}',
    P + '.lq-wait{flex-shrink:0;font-size:12px;font-weight:700;line-height:1.5;color:' + ROSE + ';background:' + ROSE_L + ';border-radius:6px;padding:2px 8px;white-space:nowrap;margin-top:2px;}',
    P + '.lq-wait.fresh{color:' + GRAY + ';background:none;font-size:14px;font-weight:400;padding:0;}',
    P + '.lq-acts{display:flex;gap:8px 10px;flex-wrap:wrap;align-items:center;margin-top:14px;}',
    P + '.lq-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 16px;border-radius:12px;font:700 14px/1.2 ' + FONT + ';border:1px solid ' + INK + ';background:#fff;color:' + INK + ';cursor:pointer;text-decoration:none;}',
    P + '.lq-btn.p{background:' + VIOLET + ';border-color:' + VIOLET + ';color:#fff;font-size:16px;min-height:48px;padding:0 22px;}',
    P + '.lq-btn.p:hover{background:#5200CC;}',
    P + '.lq-btn svg{width:16px;height:16px;flex-shrink:0;}',
    P + '.lq-btn.p svg{width:14px;height:14px;}',
    P + '.lq-skip{display:flex;gap:14px;flex-basis:100%;}',
    // reply panel (2026-12-11): the mail-app link alone opened nothing for a vendor
    // with no mail app set up, so Reply now offers Gmail / Outlook / the mail app / copy
    P + '.lq-reply{flex-basis:100%;border:1px solid ' + RING + ';border-radius:12px;padding:14px;margin-top:4px;font-family:' + FONT + ';}',
    P + '.lq-reply h4{font:700 14px/1.3 ' + FONT + ';color:' + INK + ';margin:0 0 10px;}',
    P + '.lq-reply .row{display:flex;flex-wrap:wrap;gap:8px;}',
    P + '.lq-reply .addr{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px;background:#F7F6FC;border-radius:10px;padding:0 6px 0 12px;min-height:44px;}',
    P + '.lq-reply .addr span{font:500 14px/1.3 ' + FONT + ';color:' + INK + ';overflow-wrap:anywhere;min-width:0;}',
    P + '.lq-reply .addr button{flex-shrink:0;font:700 14px/1.2 ' + FONT + ';color:' + VIOLET + ';background:none;border:none;cursor:pointer;min-height:44px;padding:0 8px;}',
    P + '.lq-reply .done{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin-top:10px;}',
    P + '.lq-reply .done small{font:400 14px/1.4 ' + FONT + ';color:' + GRAY + ';}',
    P + '.lq-ghost{font:500 14px/1.3 ' + FONT + ';color:' + GRAY + ';cursor:pointer;background:none;border:none;padding:0 4px;min-height:44px;}',
    P + '.lq-ghost:hover{color:' + INK + ';}',
    // everything-else rows
    P + '.lq-row{display:grid;grid-template-columns:40px minmax(0,1fr);column-gap:14px;row-gap:10px;padding:16px 0;border-bottom:1px solid ' + LINE + ';align-items:start;}',
    P + '.lq-row > *{grid-column:2;min-width:0;}',
    P + '.lq-row > .lq-av{grid-column:1;grid-row:1;}',
    P + '.lq-row > .lq-rbody{grid-row:1;}',
    P + '.lq-t1{font-size:16px;font-weight:700;color:' + INK + ';line-height:1.4;overflow-wrap:anywhere;}',
    P + '.lq-t1 span{font-weight:500;color:' + GRAY + ';}',
    P + '.lq-t2{font-size:14px;line-height:1.45;color:' + GRAY + ';margin-top:2px;}',
    P + '.lq-t3{font-size:14px;line-height:1.45;color:' + GRAY + ';margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
    P + '.lq-when{display:none;}',
    P + '.lq-open{display:block;font:700 14px/1.2 ' + FONT + ';color:' + VIOLET + ';background:none;border:none;cursor:pointer;min-height:44px;padding:0;text-align:left;}',
    P + '.lq-detail .lq-msg{margin-top:0;}',
    P + '.lq-detail .lq-about{margin-top:10px;}',
    P + '.lq-detail .lq-reply{margin-top:12px;}',
    P + '.lq-step{display:flex;width:100%;background:#fff;border:1px solid ' + LINE + ';border-radius:12px;padding:2px;gap:2px;}',
    P + '.lq-step button{flex:1 1 0;font:600 14px/1.2 ' + FONT + ';min-height:44px;padding:0 14px;border-radius:10px;color:' + INK + ';cursor:pointer;background:transparent;border:none;}',
    P + '.lq-step button.on{background:' + LAV + ';font-weight:700;box-shadow:inset 0 0 0 1px ' + LAVD + ';}',
    P + '.lq-step.ns{display:block;width:auto;border:0;padding:0;}',
    P + '.lq-step .lq-notspam{flex:none;font:700 14px/1.2 ' + FONT + ';color:' + INK + ';background:#fff;border:1px solid ' + INK + ';border-radius:12px;min-height:44px;padding:0 16px;cursor:pointer;white-space:nowrap;}',
    P + '.lq-del{justify-self:start;font:500 14px/1.2 ' + FONT + ';color:' + GRAY + ';background:none;border:none;min-height:44px;padding:0 4px;cursor:pointer;white-space:nowrap;}',
    P + '.lq-del.arm{color:' + ROSE + ';font-weight:700;}',
    P + '.lq-row.lq-flash{background:' + LAV + ';box-shadow:0 0 0 8px ' + LAV + ';border-radius:12px;transition:background .9s ease,box-shadow .9s ease;}',
    P + '.lq-t2 .lq-said{color:' + INK + ';font-weight:600;}',
    // worth of a Won lead
    P + '.lq-worth{display:flex;align-items:center;gap:8px 12px;flex-wrap:wrap;font:400 14px/1.45 ' + FONT + ';color:' + INK + ';}',
    P + '.lq-worth b{color:' + INK + ';font-weight:800;}',
    P + '.lq-worth .q{flex-basis:100%;font-size:16px;font-weight:600;}',
    P + '.lq-worth .in{display:inline-flex;align-items:center;width:150px;height:48px;border:1px solid ' + LAVD + ';border-radius:12px;background:#fff;padding:0 0 0 14px;}',
    P + '.lq-worth .in span{color:' + GRAY + ';font-size:16px;font-weight:600;}',
    P + '.lq-worth input{width:100%;min-width:0;border:none;outline:none;background:transparent;font:600 16px/1 ' + FONT + ';color:' + INK + ';padding:0 10px 0 6px;height:46px;}',
    P + '.lq-worth .in:focus-within{border-color:' + VIOLET + ';box-shadow:0 0 0 3px ' + RING + ';}',
    P + '.lq-worth .in.bad{border-color:' + ROSE + ';box-shadow:0 0 0 3px ' + ROSE_L + ';}',
    P + '.lq-worth .go{font:700 14px/1.2 ' + FONT + ';color:' + INK + ';background:#fff;border:1px solid ' + INK + ';border-radius:12px;padding:0 16px;min-height:44px;cursor:pointer;}',
    P + '.lq-worth .go:disabled{opacity:.6;cursor:default;}',
    P + '.lq-worth .lnk{font:600 14px/1.2 ' + FONT + ';color:' + INK + ';background:none;border:none;padding:0 4px;min-height:44px;cursor:pointer;}',
    P + '.lq-worth .lnk.soft{color:' + GRAY + ';font-weight:500;}',
    P + '.lq-worth .err{color:' + ROSE + ';font-weight:600;flex-basis:100%;}',
    // ask a happy customer for a review
    P + '.lq-ask{border-top:1px solid ' + LINE + ';padding-top:12px;display:grid;gap:6px;font:400 14px/1.5 ' + FONT + ';color:' + GRAY + ';}',
    P + '.lq-ask b{color:' + INK + ';font-weight:700;font-size:16px;}',
    P + '.lq-ask .acts{display:flex;flex-wrap:wrap;gap:8px 10px;margin-top:6px;}',
    P + '.lq-ask .acts a,' + P + '.lq-ask .acts button{display:inline-flex;align-items:center;justify-content:center;font:700 14px/1.2 ' + FONT + ';border-radius:12px;min-height:44px;padding:0 16px;border:1px solid ' + INK + ';background:#fff;color:' + INK + ';cursor:pointer;text-decoration:none;}',
    P + '.lq-ask .acts .p{background:' + VIOLET + ';border-color:' + VIOLET + ';color:#fff;font-size:16px;min-height:48px;padding:0 22px;}',
    P + '.lq-ask .lnk{font:600 14px/1.2 ' + FONT + ';color:' + INK + ';background:none;border:none;padding:0 4px;min-height:44px;cursor:pointer;margin-left:10px;}',
    P + '.lq-ask.done{border-top:0;padding-top:0;display:block;}',
    // Closed and Spam folds
    P + '.lq-fold{display:flex;align-items:center;gap:6px;min-height:56px;border-bottom:1px solid ' + LINE + ';flex-wrap:wrap;}',
    P + '.lq-fold b{font-size:16px;font-weight:600;color:' + INK + ';}',
    P + '.lq-fold span{font-size:16px;font-weight:500;line-height:1.45;color:' + GRAY + ';}',
    P + '.lq-fold button{margin-left:auto;font:600 14px/1.2 ' + FONT + ';color:' + INK + ';background:none;border:none;min-height:44px;padding:0 4px;cursor:pointer;}',
    P + '.lq-clear{font-size:16px;line-height:1.5;color:' + GRAY + ';padding:16px 0;border-bottom:1px solid ' + LINE + ';}',
    P + '.lq-fold-note{font-size:14px;line-height:1.5;color:' + GRAY + ';padding:12px 0 2px;}',
    // the email-link question (nothing changes until Yes)
    P + '.lq-confirm{display:flex;gap:8px 12px;flex-wrap:wrap;align-items:center;margin:10px 0;padding:14px 16px;border:1px solid ' + LAVD + ';border-radius:14px;font:600 16px/1.4 ' + FONT + ';color:' + INK + ';}',
    P + '.lq-confirm span{flex:1 1 100%;}',
    // what Lokali brought you (the page's one lavender block)
    P + '.lq-won{background:' + LAV + ';border-radius:16px;padding:24px 22px;margin-top:44px;}',
    P + '.lq-won .l{font-size:14px;font-weight:600;color:' + INLAV + ';}',
    P + '.lq-won .v{font-size:34px;font-weight:800;line-height:1.1;letter-spacing:-.8px;color:' + INK + ';margin:6px 0 6px;}',
    P + '.lq-won .s{font-size:14px;line-height:1.5;color:' + INLAV + ';}',
    P + '.lq-won-note{font-size:14px;line-height:1.5;color:' + GRAY + ';margin:12px 0 0;}',
    // how people reached you
    P + '.lq-ch{display:flex;align-items:center;gap:14px;min-height:64px;border-bottom:1px solid ' + LINE + ';}',
    P + '.lq-ch .i{width:40px;height:40px;border-radius:12px;background:' + LAV + ';color:' + INK + ';display:flex;align-items:center;justify-content:center;flex-shrink:0;}',
    P + '.lq-ch .i svg{width:22px;height:22px;stroke-width:1.6;}',
    P + '.lq-ch .k{flex:1 1 auto;font-size:16px;color:' + INK + ';}',
    P + '.lq-ch .n{font-size:19px;font-weight:800;color:' + INK + ';}',
    // no leads yet: the three things that bring the first one
    P + '.lq-empty{background:' + LAV + ';border-radius:16px;padding:24px 22px;margin-top:28px;}',
    P + '.lq-empty .lab{font-size:14px;font-weight:600;color:' + INLAV + ';}',
    P + '.lq-empty h3{font-size:26px;font-weight:800;line-height:1.15;letter-spacing:-.5px;margin:6px 0 14px;color:' + INK + ';max-width:560px;}',
    P + '.lq-empty ol{list-style:none;margin:0 0 18px;padding:0;}',
    P + '.lq-empty li{display:grid;grid-template-columns:26px 1fr;gap:12px;font-size:16px;color:' + INK + ';line-height:1.5;align-items:start;padding:12px 0;border-top:1px solid #DCCFF8;}',
    P + '.lq-empty li.done{color:' + INLAV + ';}',
    P + '.lq-empty li i{width:26px;height:26px;border-radius:50%;border:2px solid ' + INLAV + ';color:' + INLAV + ';font-style:normal;font-weight:700;font-size:12px;display:flex;align-items:center;justify-content:center;}',
    P + '.lq-empty li i.ok{background:' + INK + ';border-color:' + INK + ';color:#fff;}',
    P + '.lq-empty li i.ok svg{width:12px;height:12px;}',
    P + '.lq-empty li b{font-weight:700;}',
    P + '.lq-empty .lq-acts{margin-top:0;}',
    P + '.lq-empty .lq-btn.p{width:100%;}',
    P + '.lq-textbtn{display:inline-flex;align-items:center;min-height:44px;padding:0 4px;font:600 14px/1.2 ' + FONT + ';color:' + INK + ';text-decoration:none;}',
    P + '.lq-ghostcard{border:1px dashed ' + LAVD + ';border-radius:16px;padding:20px;margin-top:16px;}',
    P + '.lq-ghostcard .tag{display:inline-block;font-size:12px;font-weight:700;background:#fff;border:1px solid ' + LINE + ';color:' + INK + ';border-radius:6px;padding:2px 8px;margin-bottom:8px;}',
    P + '.lq-ghostcard .lq-acts{opacity:.55;}',
    P + '.lq-ghostcard .lq-btn.p{background:#fff;color:' + INK + ';border-color:' + INK + ';font-size:14px;min-height:44px;padding:0 16px;}',
    P + '.lq-empty-note{font-size:14px;color:' + GRAY + ';margin:14px 0 0;line-height:1.5;}',
    // loading and could-not-load
    P + '.lq-skel{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;}',
    P + '.lq-skel i{display:block;height:92px;border-radius:14px;background:#F3F0F8;}',
    P + '.lp-load-t{margin-top:24px;font-size:16px;line-height:1.45;font-weight:600;color:' + INK + ';}',
    P + '.lp-err{text-align:center;padding:28px 0;}',
    P + '.lp-err .t{font-size:16px;font-weight:700;color:' + INK + ';line-height:1.45;}',
    P + '.lp-err .s{font-size:14px;color:' + GRAY + ';margin-top:4px;}',
    P + '.lp-err .lq-btn{margin-top:14px;}',
    // the small note after a failed save (one on screen; phone bottom, laptop top)
    '#lq-note{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:max-content;max-width:min(92vw,380px);background:#fff;color:' + INK + ';border-radius:14px;padding:12px 16px;font:500 14px/1.45 ' + FONT + ';box-shadow:0 6px 24px rgba(69,65,90,.18);z-index:9999;}',
    '@media(min-width:992px){#lq-note{bottom:auto;top:24px;}}',
    // tablet and up
    '@media(min-width:600px){',
    P + '.lq-stat{padding:14px 14px 12px;}',
    P + '.lq-skip{flex-basis:auto;margin-left:auto;}',
    P + '.lq-empty .lq-btn.p{width:auto;}',
    '}',
    '@media(min-width:1180px){' + P + '.lq-stat .v.w{font-size:19px;}}',
    '@media(min-width:992px){',
    P + '.lq-empty{padding:32px 36px;}',
    P + '.lq-empty h3{font-size:34px;letter-spacing:-.9px;}',
    '@container lqpage (min-width:860px){',
    P + '.lq-cols{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(300px,1fr);gap:56px;align-items:start;}',
    P + '.lq-won{padding:24px 22px;}',
    '}',
    '}',
    // wide laptop: Replied / Won / Closed sits on the right of the name
    '@media(min-width:1180px){@container lqmain (min-width:520px){',
    P + '.lq-row{grid-template-columns:40px minmax(0,1fr) auto;}',
    P + '.lq-row > *{grid-column:2/-1;}',
    P + '.lq-row > .lq-av{grid-column:1;}',
    P + '.lq-row > .lq-rbody{grid-column:2;}',
    P + '.lq-row > .lq-step{grid-column:3;grid-row:1;width:auto;display:inline-flex;}',
    P + '.lq-row > .lq-step.ns{display:block;}',
    P + '.lq-confirm span{flex:1 1 auto;}',
    '}}',
    // phone
    '@media(max-width:599px){',
    P + '.lq-stats.four{grid-template-columns:1fr 1fr;}',
    P + '.lq-stat .lg{display:none;}',
    P + '.lq-stat .sh{display:inline;}',
    P + '.lq-hint{margin-left:0;flex-basis:100%;}',
    P + '.lq-lead{grid-template-columns:36px minmax(0,1fr);gap:12px;}',
    P + '.lq-lead .lq-av{width:36px;height:36px;font-size:12px;}',
    '}'
  ].join('');

  function injectStyles() {
    if (document.getElementById('lok-leads-styles-v2')) return;
    var s = document.createElement('style'); s.id = 'lok-leads-styles-v2'; s.textContent = CSS;
    document.head.appendChild(s);
  }

  // ── helpers ──
  function ts(v) { if (v == null) return 0; if (typeof v === 'number') return v; var n = Date.parse(v); return isNaN(n) ? 0 : n; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function html(tag, cls, markup) { var e = el(tag, cls); e.innerHTML = markup; return e; }
  function strokeIcon(paths) {
    var p = paths.split('|').map(function (d) { return '<path d="' + d + '"/>'; }).join('');
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function shortDate(t) { return new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); }
  function initials(name) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '?';
    return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  }
  function firstName(name) { var p = String(name || '').trim().split(/\s+/); return p[0] || ''; }
  function looksLikeEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s || '').trim()); }
  function telHref(p) { return 'tel:' + String(p || '').replace(/[^\d+]/g, ''); }
  function smsHref(p) { return 'sms:' + String(p || '').replace(/[^\d+]/g, ''); }
  function countInWindow(rows, fromAgo, toAgo) {
    var now = Date.now();
    return rows.filter(function (r) { var d = now - ts(r.created_at); return d >= fromAgo && d < toAgo; }).length;
  }
  // "Waiting 2 days" for anything a day or older, a fresh relative time under that.
  function waitLabel(t) {
    var d = Date.now() - t;
    if (d < 60 * 60000) return { text: 'Just now', fresh: true };
    if (d < DAY) return { text: Math.round(d / 3600000) + 'h ago', fresh: true };
    var days = Math.floor(d / DAY);
    return { text: plural(days, 'day'), fresh: false };
  }
  function replyTimeLabel(ms) {
    if (ms < 60 * 60000) return 'Under an hour';
    if (ms < 6 * 3600000) return 'A few hours';
    if (ms < DAY) return 'Same day';
    if (ms < 2 * DAY) return 'About a day';
    return 'About ' + plural(Math.round(ms / DAY), 'day');
  }
  // Median first-reply delay over the vendor's last five replied inquiries.
  function replyTime(inquiries) {
    var ds = inquiries
      .filter(function (i) { return i.first_reply_at && ts(i.first_reply_at) > ts(i.created_at); })
      .sort(function (a, b) { return ts(b.first_reply_at) - ts(a.first_reply_at); })
      .slice(0, 5)
      .map(function (i) { return ts(i.first_reply_at) - ts(i.created_at); })
      .sort(function (a, b) { return a - b; });
    if (!ds.length) return null;
    var mid = Math.floor(ds.length / 2);
    var med = ds.length % 2 ? ds[mid] : (ds[mid - 1] + ds[mid]) / 2;
    return { label: replyTimeLabel(med), n: ds.length };
  }

  function ordinal(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function historyLine(l) {
    var n = l.prior.length;
    var parts = l.prior.slice(0, 2).map(function (o) {
      var what = o.context ? escapeHtml(o.context) : 'a general question';
      var when = new Date(o.t).toLocaleDateString(undefined, { month: 'long' });
      var out = o.status === 'won' ? 'won' : o.status === 'closed' ? 'closed' : o.status === 'replied' ? 'replied' : 'new';
      return what + ' in ' + when + ' (' + out + ')';
    });
    return '<b>Back for the ' + ordinal(n + 1) + ' time.</b> ' + parts.join(', ') + (n > 2 ? ', and ' + (n - 2) + ' more' : '') + '.';
  }

  function setStatus(lead, status) {
    var A = window.LokaliAPI && window.LokaliAPI.leads;
    if (!A || typeof A.setInquiryStatus !== 'function') return Promise.resolve({ error: 'unavailable' });
    return A.setInquiryStatus(lead.id, status).then(function (res) { return res || {}; }).catch(function (e) { return { error: e }; });
  }

  // #194: write the rough worth of a Won lead (cents; null clears). Only when the
  // adapter exposes it — shipping the method IS the feature flag.
  function worthEnabled() {
    var A = window.LokaliAPI && window.LokaliAPI.leads;
    return !!(A && typeof A.setInquiryWorth === 'function');
  }
  function setWorth(lead, cents) {
    var A = window.LokaliAPI && window.LokaliAPI.leads;
    if (!A || typeof A.setInquiryWorth !== 'function') return Promise.resolve({ error: 'unavailable' });
    return A.setInquiryWorth(lead.id, cents).then(function (res) { return res || {}; }).catch(function (e) { return { error: e }; });
  }
  function money(cents) {
    var d = Math.round(cents) / 100;
    var whole = Math.abs(d - Math.round(d)) < 0.005;
    return '$' + d.toLocaleString('en-US', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 });
  }
  // "125", "$1,250", "89.50" -> cents; null when blank; NaN when nonsense
  function parseDollars(str) {
    var t = String(str || '').replace(/[$,\s]/g, '');
    if (!t) return null;
    if (!/^\d+(\.\d{0,2})?$/.test(t)) return NaN;
    return Math.round(parseFloat(t) * 100);
  }

  // ── render ──
  // #251: a YYYY-MM-DD answer (a "Date" question) reads as a date.
  function answerText(a) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(a));
    if (!m) return String(a);
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return isNaN(d.getTime()) ? String(a) : d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  }

  function render(mount, leadsData, analytics) {
    var inquiries = ((leadsData && leadsData.inquiries) || []).map(function (i) {
      return {
        id: i.id, t: ts(i.created_at), status: (i.status || 'new'),
        name: i.customer_name || (looksLikeEmail(i.customer_email) ? i.customer_email : '') || 'Someone',
        email: looksLikeEmail(i.customer_email) ? String(i.customer_email).trim() : '',
        phone: String(i.customer_phone || '').trim(),
        message: String(i.message || '').trim(), context: String(i.context || '').trim(),
        source: i.source || 'listing', first_reply_at: i.first_reply_at || null, created_at: i.created_at,
        // #194 Business from Lokali: self-reported worth of a Won lead (cents) + server stamp
        worth: (i.won_value_cents == null ? null : Number(i.won_value_cents)), won_at: i.won_at || null,
        // #206: the shopper's own answer from the follow-up email (hired | not_hired | null)
        shopper: i.shopper_outcome || null,
        // #251: the vendor's own questions with this shopper's answers [{q,a}]
        answers: (Array.isArray(i.answers) ? i.answers : []).filter(function (x) { return x && typeof x.q === 'string' && typeof x.a === 'string' && x.a; }).slice(0, 3)
      };
    });
    var events = (leadsData && leadsData.events_30d) || [];
    var totals = (analytics && analytics.totals) || {};
    var aInq = (analytics && analytics.inquiries) || [];
    var aCon = (analytics && analytics.contacts) || [];

    var thisMonth = countInWindow(aInq, 0, DAY30) + countInWindow(aCon, 0, DAY30);
    var prevMonth = countInWindow(aInq, DAY30, 2 * DAY30) + countInWindow(aCon, DAY30, 2 * DAY30);
    var sinceJoin = (totals.inquiries || 0) + (totals.contacts || 0);
    // Repeat customers (2026-09-17): same email or phone within THIS vendor's
    // inquiries only. No cross-vendor profile is built.
    var byKey = {};
    inquiries.forEach(function (l) {
      var keys = [];
      if (l.email) keys.push('e:' + l.email.toLowerCase());
      if (l.phone) { var d = l.phone.replace(/\D/g, ''); if (d.length >= 7) keys.push('p:' + d.slice(-10)); }
      l._keys = keys;
      keys.forEach(function (k) { (byKey[k] = byKey[k] || []).push(l); });
    });
    inquiries.forEach(function (l) {
      var seen = {}, prior = [];
      l._keys.forEach(function (k) { byKey[k].forEach(function (o) { if (o !== l && o.t < l.t && !seen[o.id]) { seen[o.id] = 1; prior.push(o); } }); });
      prior.sort(function (a, b) { return b.t - a.t; });
      l.prior = prior;
    });
    var repeatN = inquiries.filter(function (l) { return l.prior.length; }).length;
    // Three groups: needs a reply (new, oldest first) / everything else (replied,
    // won) / closed (folded away, F 2026-09-17: 'archive, delete or hide closed').
    // Plus spam (2026-10-03): folded under Closed, out of every count.
    var needs, rest, closed, spam;
    function partition() {
      needs = inquiries.filter(function (l) { return l.status === 'new'; }).sort(function (a, b) { return a.t - b.t; });
      rest = inquiries.filter(function (l) { return l.status !== 'new' && l.status !== 'closed' && l.status !== 'spam'; }).sort(function (a, b) { return b.t - a.t; });
      closed = inquiries.filter(function (l) { return l.status === 'closed'; }).sort(function (a, b) { return b.t - a.t; });
      spam = inquiries.filter(function (l) { return l.status === 'spam'; }).sort(function (a, b) { return b.t - a.t; });
    }
    partition();
    var showClosed = false, showSpam = false;
    var rt = replyTime(inquiries.filter(function (l) { return l.status !== 'spam'; }));

    mount.innerHTML = '';

    // ── number boxes ── (2026-12-07 redraw: white boxes, 30px ink numbers, words
    // instead of zero; phones get short labels so three boxes fit side by side)
    function statLabel(box, long, short) {
      var l = el('div', 'l');
      l.appendChild(el('span', 'lg', long));
      l.appendChild(el('span', 'sh', short || long));
      box.appendChild(l);
    }
    // A count, or words instead of zero ("None yet" / "None" on phones).
    function setV(v, n) {
      v.innerHTML = '';
      if (n) { v.className = 'v'; v.textContent = String(n); return; }
      v.className = 'v w';
      v.appendChild(el('span', 'lg', 'None yet'));
      v.appendChild(el('span', 'sh', 'None'));
    }
    var stats = el('div', 'lq-stats');
    var s1 = el('div', 'lq-stat' + (needs.length ? ' hot' : ''));
    statLabel(s1, 'Needs a reply', 'Waiting');
    var s1v = el('div', 'v'); setV(s1v, needs.length); s1.appendChild(s1v);
    s1.appendChild(el('div', 's', needs.length
      ? 'Oldest has waited ' + plural(Math.max(1, Math.floor((Date.now() - needs[0].t) / DAY)), 'day')
      : (inquiries.length ? 'You’re all caught up' : 'Nothing waiting on you')));
    stats.appendChild(s1);
    var s2 = el('div', 'lq-stat');
    statLabel(s2, 'This month');
    var s2v = el('div', 'v'); setV(s2v, thisMonth); s2.appendChild(s2v);
    var s2s = el('div', 's');
    if (thisMonth >= 5 || prevMonth >= 5) {
      var diff = thisMonth - prevMonth;
      if (diff > 0) { s2s.appendChild(el('b', null, '+' + diff)); s2s.appendChild(document.createTextNode(' vs last month')); }
      else s2s.textContent = (diff === 0 ? 'Same as' : diff + ' vs') + ' last month';
    } else if (!(totals.inquiries || 0) && (totals.contacts || 0)) {
      // F 2026-09-27: '3 since you joined' beside 'Your first lead usually follows...' read as a
      // contradiction. Those 3 were contact taps (call / email / website), not inquiries: say so.
      var ct = totals.contacts || 0;
      s2s.textContent = ct + (ct === 1 ? ' tap to call or email' : ' taps to call or email') + ', no messages yet';
    } else {
      s2s.textContent = sinceJoin + ' since you joined';
    }
    s2.appendChild(s2s);
    stats.appendChild(s2);
    var s3 = el('div', 'lq-stat');
    statLabel(s3, 'Your reply time', 'Reply time');
    if (rt) s3.appendChild(el('div', 'v w', rt.label));
    else { var s3v = el('div', 'v w'); s3v.appendChild(el('span', 'lg', 'No replies yet')); s3v.appendChild(el('span', 'sh', 'None')); s3.appendChild(s3v); }
    s3.appendChild(el('div', 's', rt ? 'Your last ' + (rt.n === 1 ? 'reply' : rt.n + ' replies') : 'Starts with your first reply'));
    stats.appendChild(s3);
    if (inquiries.length >= 10) {
      var s4 = el('div', 'lq-stat');
      statLabel(s4, 'Came back');
      var s4v = el('div', 'v'); s4v.appendChild(document.createTextNode(String(repeatN))); s4v.appendChild(el('small', null, ' of ' + inquiries.length));
      s4.appendChild(s4v);
      s4.appendChild(el('div', 's', 'Messages from someone who had contacted you before'));
      stats.appendChild(s4); stats.classList.add('four');
    }
    mount.appendChild(stats);
    // one-line privacy note under the numbers
    mount.appendChild(html('div', 'lq-info', FA.info + '<span>Replies happen by email or phone, never through Lokali. We never see your messages.</span>'));

    // Two columns on a laptop: the leads (left), what they brought (right).
    // One column on phones and tablets, in the same order.
    var cols = el('div', 'lq-cols');
    var main = el('div', 'lq-main');
    var side = el('div', 'lq-side');
    cols.appendChild(main); cols.appendChild(side);
    mount.appendChild(cols);

    // #194 Business from Lokali, now "What Lokali brought you" (2026-12-07 redraw: out of
    // the number strip into its own block): confirmed sum of what Won leads were worth,
    // and the number of Won leads with no amount yet, kept apart (never blended). Appears
    // once anything was won (also mid-visit, after the first Won tap); self-reported.
    var wonHost = el('div');
    side.appendChild(wonHost);
    function paintWorthStat() {
      wonHost.innerHTML = '';
      if (!worthEnabled()) return;
      var wonLeads = inquiries.filter(function (l) { return l.status === 'won'; });
      if (!wonLeads.length) return;
      var wonSum = 0, unvalued = 0;
      wonLeads.forEach(function (l) { if (l.worth != null) wonSum += l.worth; else unvalued++; });
      var valued = wonLeads.length - unvalued;
      var box = el('div', 'lq-won');
      box.appendChild(el('div', 'l', 'What Lokali brought you'));
      box.appendChild(el('div', 'v', wonSum ? money(wonSum) : wonLeads.length + (wonLeads.length === 1 ? ' win' : ' wins')));
      box.appendChild(el('div', 's', wonSum
        ? 'From ' + valued + ' won ' + (valued === 1 ? 'lead' : 'leads') + ' you put a number on.' + (unvalued ? ' ' + unvalued + ' more ' + (unvalued === 1 ? 'is' : 'are') + ' still without one.' : '')
        : 'Add what each win was worth to see a total'));
      wonHost.appendChild(box);
      wonHost.appendChild(el('p', 'lq-won-note', 'Only the amounts you type count. Lokali never guesses them.'));
    }
    paintWorthStat();

    // ── no inquiries at all: teach what brings one ──
    if (!inquiries.length) {
      var emptyHost = el('div');
      main.appendChild(emptyHost);
      renderEmpty(emptyHost);
    }

    // ── needs a reply ──
    var needsHost = el('div');
    var restHost = el('div');
    var closedHost = el('div');
    var spamHost = el('div');
    main.appendChild(needsHost);
    main.appendChild(restHost);
    main.appendChild(closedHost);
    main.appendChild(spamHost);

    function paintNeeds() {
      needsHost.innerHTML = '';
      if (!inquiries.length) return;
      var sh = el('div', 'lq-sh');
      sh.appendChild(el('h3', null, 'Needs a reply'));
      if (needs.length) sh.appendChild(el('span', 'lq-cnt rose', String(needs.length)));
      if (needs.length) sh.appendChild(el('span', 'lq-hint', 'Tap I replied when you\u2019ve answered'));
      needsHost.appendChild(sh);
      if (!needs.length) { needsHost.appendChild(el('div', 'lq-clear', 'Nothing waiting on you. New leads land here.')); return; }
      // one violet button on the page: Reply on the person who has waited longest
      needs.forEach(function (l, i) { needsHost.appendChild(leadCard(l, i === 0)); });
      s1.className = 'lq-stat hot';
    }
    function paintRest() {
      restHost.innerHTML = '';
      if (!rest.length) return;
      var sh = el('div', 'lq-sh');
      sh.appendChild(el('h3', null, 'Everything else'));
      sh.appendChild(el('span', 'lq-cnt', String(rest.length)));
      sh.appendChild(el('span', 'lq-hint', 'Move a lead along as it plays out'));
      restHost.appendChild(sh);
      var list = el('div', 'lq-list');
      rest.forEach(function (l) { list.appendChild(leadRow(l)); });
      restHost.appendChild(list);
    }
    function paintClosed() {
      closedHost.innerHTML = '';
      if (!closed.length) return;
      var fold = el('div', 'lq-fold');
      fold.appendChild(html('b', null, 'Closed'));
      fold.appendChild(el('span', null, '\u00b7 ' + closed.length + (closed.length === 1 ? ' lead' : ' leads') + ' you finished with'));
      var tg = el('button', null, showClosed ? 'Hide' : 'Show'); tg.type = 'button';
      tg.setAttribute('aria-expanded', showClosed ? 'true' : 'false');
      tg.addEventListener('click', function () { showClosed = !showClosed; paintClosed(); });
      fold.appendChild(tg);
      closedHost.appendChild(fold);
      if (!showClosed) return;
      closedHost.appendChild(el('div', 'lq-fold-note', 'Tap Show message to read one again. Reopen it with the buttons, or delete it for good.'));
      var list = el('div', 'lq-list lq-closed');
      closed.forEach(function (l) { list.appendChild(leadRow(l, 'closed')); });
      closedHost.appendChild(list);
    }
    function paintSpam() {
      spamHost.innerHTML = '';
      if (!spam.length) return;
      var fold = el('div', 'lq-fold spam');
      fold.appendChild(html('b', null, 'Spam'));
      fold.appendChild(el('span', null, '\u00b7 ' + spam.length + (spam.length === 1 ? ' message' : ' messages')));
      var tg = el('button', null, showSpam ? 'Hide' : 'Show'); tg.type = 'button';
      tg.setAttribute('aria-expanded', showSpam ? 'true' : 'false');
      tg.addEventListener('click', function () { showSpam = !showSpam; paintSpam(); });
      fold.appendChild(tg);
      spamHost.appendChild(fold);
      if (!showSpam) return;
      spamHost.appendChild(el('div', 'lq-fold-note', 'You marked these as spam. If another vendor marks the same sender, Lokali blocks them.'));
      var list = el('div', 'lq-list lq-closed');
      spam.forEach(function (l) { list.appendChild(leadRow(l, 'spam')); });
      spamHost.appendChild(list);
    }
    function refreshStats() {
      setV(s1.querySelector('.v'), needs.length);
      s1.querySelector('.s').textContent = needs.length
        ? 'Oldest has waited ' + plural(Math.max(1, Math.floor((Date.now() - needs[0].t) / DAY)), 'day')
        : 'You’re all caught up';
      s1.className = 'lq-stat' + (needs.length ? ' hot' : '');
    }
    // move a lead between the two groups after a status change
    function repaintAll() { partition(); paintNeeds(); paintRest(); paintClosed(); paintSpam(); refreshStats(); paintWorthStat(); }
    // Small bottom note for failed saves (2026-11-22 words pass: never fail silently).
    function leadNote(msg) {
      var n = document.getElementById('lq-note');
      if (!n) { n = document.createElement('div'); n.id = 'lq-note'; n.setAttribute('role', 'status'); document.body.appendChild(n); }
      n.textContent = msg; n.style.display = '';
      clearTimeout(leadNote._t); leadNote._t = setTimeout(function () { n.style.display = 'none'; }, 6000);
    }
    function moveLead(l, status) {
      var prev = l.status; l.status = status;
      if (status === 'won' && l.worth == null) { l._askWorth = true; l._skipWorth = false; }   // #194: ask at the moment of the win
      repaintAll();
      setStatus(l, status).then(function (res) {
        if (res && res.error) { l.status = prev; repaintAll(); leadNote('That didn\u2019t save, so the lead is back where it was. Try again in a minute.'); }
      });
    }
    // Delete = only from the Closed group, two taps (Delete -> Delete for good),
    // and only when the client exposes it (the DELETE policy is SQL-gated).
    function deleteLead(l) {
      var A = window.LokaliAPI && window.LokaliAPI.leads;
      if (!A || typeof A.deleteInquiry !== 'function') return Promise.resolve({ error: 'unavailable' });
      return A.deleteInquiry(l.id).then(function (res) { return res || {}; }).catch(function (e) { return { error: e }; });
    }

    // The reply choices for one lead (Gmail / Outlook / mail app / copy the address;
    // "I replied" only while the lead is still new). Used by the needs-a-reply card
    // and by a finished row that the vendor opens again.
    function replyPanel(l) {
      var subject = 'Re: your ' + (l.context ? 'question about ' + l.context : 'message') + ' on Lokali';
      var bodyTxt = 'Hi ' + (firstName(l.name) || 'there') + ',\n\n';
      var addrEnc = encodeURIComponent(l.email).replace(/%40/g, '@');
      var panel = el('div', 'lq-reply');
      panel.appendChild(el('h4', null, 'Reply to ' + (firstName(l.name) || 'them') + ' with'));
      var row = el('div', 'row');
      [['Gmail', 'https://mail.google.com/mail/?view=cm&fs=1&to=' + addrEnc + '&su=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(bodyTxt), true],
       ['Outlook', 'https://outlook.live.com/mail/0/deeplink/compose?to=' + addrEnc + '&subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(bodyTxt), true],
       ['My mail app', 'mailto:' + addrEnc + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(bodyTxt), false]
      ].forEach(function (o) {
        var b = el('a', 'lq-btn', o[0]); b.href = o[1];
        if (o[2]) { b.target = '_blank'; b.rel = 'noopener'; }
        row.appendChild(b);
      });
      panel.appendChild(row);
      var addr = el('div', 'addr'); addr.appendChild(el('span', null, l.email));
      var cp = el('button', null, 'Copy'); cp.type = 'button'; cp.setAttribute('aria-label', 'Copy the email address');
      cp.addEventListener('click', function () {
        var ok = function () { cp.textContent = 'Copied'; setTimeout(function () { cp.textContent = 'Copy'; }, 2500); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(l.email).then(ok, function () { window.prompt('Copy the email address:', l.email); });
        else window.prompt('Copy the email address:', l.email);
      });
      addr.appendChild(cp); panel.appendChild(addr);
      if (l.status === 'new') {
        var dn = el('div', 'done');
        var ir = html('button', 'lq-btn', FA.check + '<span>I replied</span>'); ir.type = 'button';
        ir.addEventListener('click', function () { l._replyOpen = false; moveLead(l, 'replied'); });
        dn.appendChild(ir); dn.appendChild(el('small', null, 'Tap this once your email is sent.'));
        panel.appendChild(dn);
      }
      return panel;
    }

    function leadCard(l, isFirst) {
      var card = el('div', 'lq-lead');
      card.appendChild(el('div', 'lq-av', initials(l.name)));
      var body = el('div');
      body.style.minWidth = '0';
      var top = el('div', 'lq-top');
      var who = html('div', 'lq-who', escapeHtml(l.name) + (l.context ? ' <span>asked about</span> ' + escapeHtml(l.context) : ' <span>sent a general question</span>'));
      top.appendChild(who);
      // how long they have waited, top right (rose from one day on)
      var w = waitLabel(l.t);
      top.appendChild(el('span', 'lq-wait' + (w.fresh ? ' fresh' : ''), w.text));
      body.appendChild(top);
      var bits = [];
      if (l.email) bits.push(escapeHtml(l.email));
      if (l.phone) bits.push(escapeHtml(l.phone));
      if (!l.email && !l.phone) bits.push('no contact details were left');
      bits.push('via your ' + (l.source === 'service' ? 'service page' : l.source === 'product' ? 'product page' : 'storefront'));
      body.appendChild(html('div', 'lq-about', bits.join(' · ')));
      if (l.prior && l.prior.length) body.appendChild(html('div', 'lq-hist', historyLine(l)));
      // #251: answers to the vendor's own questions, above the message
      if (l.answers && l.answers.length) {
        var ans = el('div', 'lq-ans');
        l.answers.forEach(function (x) {
          var box = el('div', 'lq-an');
          box.appendChild(el('small', '', x.q.replace(/[:?\s]+$/, '')));
          box.appendChild(el('b', '', answerText(x.a)));
          ans.appendChild(box);
        });
        body.appendChild(ans);
      }
      if (l.message) body.appendChild(el('div', 'lq-msg', l.message));
      var acts = el('div', 'lq-acts');
      var primaryDone = false;
      if (l.email) {
        // 2026-12-11 (Seams of Secrets: "I hit reply and nothing happened"): the
        // button used to be a bare mailto: link, which opens nothing on a device
        // with no mail app set up, and it marked the lead replied on the tap. It
        // now opens a panel (Gmail / Outlook / mail app / copy the address) and the
        // lead moves to replied only when the vendor says so.
        var a = html('button', 'lq-btn' + (isFirst ? ' p' : ''), FA.envelope + '<span>Reply by email</span>');
        a.type = 'button'; a.setAttribute('aria-expanded', l._replyOpen ? 'true' : 'false');
        var panel = replyPanel(l); panel.style.display = l._replyOpen ? '' : 'none';
        a.addEventListener('click', function () {
          l._replyOpen = !l._replyOpen;
          panel.style.display = l._replyOpen ? '' : 'none';
          a.setAttribute('aria-expanded', l._replyOpen ? 'true' : 'false');
        });
        acts.appendChild(a); primaryDone = true;
      }
      if (l.phone) {
        var c = html('a', 'lq-btn' + (primaryDone || !isFirst ? '' : ' p'), FA.phone + '<span>Call</span>'); c.href = telHref(l.phone);
        c.addEventListener('click', function () { if (l.status === 'new') moveLead(l, 'replied'); });
        acts.appendChild(c);
        var t = html('a', 'lq-btn', FA.sms + '<span>Text</span>'); t.href = smsHref(l.phone);
        t.addEventListener('click', function () { if (l.status === 'new') moveLead(l, 'replied'); });
        acts.appendChild(t);
      }
      if (!l.email && !l.phone) {
        var m = el('button', 'lq-btn q', 'Mark as replied'); m.type = 'button';
        m.addEventListener('click', function () { moveLead(l, 'replied'); });
        acts.appendChild(m);
      }
      // quiet text buttons: on the button line pushed right (tablet up), own line on phones
      var skip = el('span', 'lq-skip');
      var g = el('button', 'lq-ghost', 'No reply needed'); g.type = 'button';
      g.addEventListener('click', function () { moveLead(l, 'closed'); });
      skip.appendChild(g);
      var sp = el('button', 'lq-ghost', 'Spam'); sp.type = 'button'; sp.setAttribute('aria-label', 'Mark this message as spam');
      sp.addEventListener('click', function () { moveLead(l, 'spam'); });
      skip.appendChild(sp);
      acts.appendChild(skip);
      if (panel) acts.appendChild(panel);
      body.appendChild(acts);
      card.appendChild(body);
      return card;
    }

    // One-page changes 2026-11-23 (team review 'Bring your customers in', F 'Build
    // all four'): under a Won lead, ask that happy customer for a review. The link
    // is the vendor's review link (same as the Marketing page's review QR:
    // ?review=CODE when the vendor has one, else ?src=review-ask). The email opens
    // in the vendor's own mail app, so they can change the words. Once they've
    // asked (email or copy), the box shrinks to one line; remembered per lead in
    // this browser.
    var RV_ASKED = 'lok_rv_asked_v1:';
    var _rvLinkP = null;
    function reviewLink() {
      if (_rvLinkP) return _rvLinkP;
      var A = window.LokaliAPI, RV = window.LokaliSupabaseAPI && window.LokaliSupabaseAPI.reviews;
      _rvLinkP = Promise.all([
        (A && A.vendors && A.vendors.me) ? A.vendors.me().catch(function () { return null; }) : Promise.resolve(null),
        (RV && RV.myLink) ? RV.myLink().catch(function () { return null; }) : Promise.resolve(null)
      ]).then(function (rs) {
        var v = (rs[0] && rs[0].data) || {}; if (v && v.vendor) v = v.vendor;
        var rl = rs[1] && rs[1].data;
        var code = (rl && rl.ok && /^[a-f0-9]{10}$/.test(rl.code || '')) ? rl.code : null;
        if (!v || !v.slug) return null;
        return 'https://www.golokali.com/' + v.slug + (code ? '?review=' + code : '?src=review-ask') + '#reviews';
      }).catch(function () { return null; });
      return _rvLinkP;
    }
    function rvAsked(l) { try { return !!localStorage.getItem(RV_ASKED + l.id); } catch (e) { return false; } }
    function rvMark(l) { try { localStorage.setItem(RV_ASKED + l.id, '1'); } catch (e) {} }
    function askLine(l) {
      var first = String(l.name || '').split(/\s+/)[0];
      if (!first || first === 'Someone' || first.indexOf('@') > -1) first = '';
      var who = first || 'them';
      var box = el('div', 'lq-ask');
      if (rvAsked(l)) {
        box.className = 'lq-ask done';
        box.textContent = 'You asked ' + who + ' for a review. ';
        var again = el('button', 'lnk', 'Ask again'); again.type = 'button';
        again.addEventListener('click', function () { try { localStorage.removeItem(RV_ASKED + l.id); } catch (e) {} repaintAll(); });
        box.appendChild(again);
        return box;
      }
      reviewLink(); // warm it up so the tap is instant
      box.appendChild(html('div', null, '<b>Ask ' + escapeHtml(who) + ' for a review</b>'));
      box.appendChild(el('div', null, l.email
        ? 'A happy customer\u2019s few words help the next neighbor decide. One tap opens an email to ' + who + ' with your review link already in it.'
        : 'A happy customer\u2019s few words help the next neighbor decide. Copy your review link and send it to ' + who + ' by text.'));
      var acts = el('div', 'acts');
      var note = el('div', null, ''); note.style.display = 'none'; note.style.color = ROSE; note.style.fontWeight = '600';
      function fail() { note.textContent = 'We couldn\u2019t get your review link just now. It\u2019s also on your Marketing page.'; note.style.display = ''; }
      if (l.email) {
        // violet only when nobody is waiting for a reply (one main button per screen)
        var em = el('a', needs.length ? '' : 'p', 'Email ' + (first || 'them') + ' the link'); em.href = '#';
        em.addEventListener('click', function (e) {
          e.preventDefault();
          reviewLink().then(function (url) {
            if (!url) return fail();
            var body = 'Hi' + (first ? ' ' + first : '') + ',\n\nThank you again for choosing me. If you have a minute, a few words on my Lokali page would mean a lot and help the next neighbor decide:\n\n' + url + '\n\nThank you!';
            rvMark(l);
            window.location.href = 'mailto:' + encodeURIComponent(l.email).replace(/%40/g, '@') + '?subject=' + encodeURIComponent('A quick favor') + '&body=' + encodeURIComponent(body);
            setTimeout(repaintAll, 600);
          });
        });
        acts.appendChild(em);
      }
      var cp = el('button', (l.email || needs.length) ? '' : 'p', 'Copy link'); cp.type = 'button';
      cp.addEventListener('click', function () {
        reviewLink().then(function (url) {
          if (!url) return fail();
          var done = function () { cp.textContent = 'Copied'; rvMark(l); setTimeout(repaintAll, 1500); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, function () { window.prompt('Copy your review link:', url); rvMark(l); });
          else { window.prompt('Copy your review link:', url); rvMark(l); }
        });
      });
      acts.appendChild(cp);
      box.appendChild(acts);
      box.appendChild(note);
      return box;
    }

    // #194: one question under a Won row. Value known -> "Worth $125 · Edit".
    // Unknown -> the input (skippable for this visit; it comes back next load,
    // by design: an unvalued Won lead is the gap the dashboard tile reports).
    function worthLine(l) {
      var w = el('div', 'lq-worth');
      if (l.worth != null && !l._editWorth) {
        w.appendChild(html('span', null, 'Worth <b>' + money(l.worth) + '</b> to you'));
        var ed = el('button', 'lnk', 'Edit'); ed.type = 'button';
        ed.addEventListener('click', function () { l._editWorth = true; l._askWorth = true; repaintAll(); });
        w.appendChild(ed);
        return w;
      }
      if (l._skipWorth) {
        var add = el('button', 'lnk', 'Add what it was worth'); add.type = 'button';
        add.addEventListener('click', function () { l._skipWorth = false; l._askWorth = true; repaintAll(); });
        w.appendChild(add);
        return w;
      }
      w.appendChild(el('span', 'q', l.worth != null ? 'Update the amount:' : 'Nice one. Roughly what was it worth to you?'));
      var box = el('span', 'in');
      box.appendChild(el('span', null, '$'));
      var inp = document.createElement('input');
      inp.type = 'text'; inp.inputMode = 'decimal'; inp.autocomplete = 'off';
      inp.placeholder = l.worth != null ? String(Math.round(l.worth) / 100) : '0';
      inp.setAttribute('aria-label', 'Amount this lead was worth, in dollars');
      if (l.worth != null) inp.value = String(Math.round(l.worth) / 100);
      box.appendChild(inp);
      w.appendChild(box);
      var go = el('button', 'go', 'Save'); go.type = 'button';
      var skip = el('button', 'lnk soft', l.worth != null ? 'Cancel' : 'Skip for now'); skip.type = 'button';
      var err = el('span', 'err', ''); err.style.display = 'none'; err.setAttribute('role', 'alert');
      function fail(msg) { err.textContent = msg; err.style.display = ''; box.classList.add('bad'); go.disabled = false; go.textContent = 'Save'; }
      function submit() {
        var cents = parseDollars(inp.value);
        if (cents !== cents) return fail('Numbers only, like 125 or 89.50');
        if (cents != null && cents > 100000000) return fail('That is over $1,000,000. Double-check the amount.');
        go.disabled = true; go.textContent = 'Saving';
        setWorth(l, cents).then(function (res) {
          if (res && res.error) return fail('Could not save. Try again.');
          l.worth = cents; l._editWorth = false; l._askWorth = false;
          repaintAll();
        });
      }
      go.addEventListener('click', submit);
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
      skip.addEventListener('click', function () { l._editWorth = false; l._askWorth = false; if (l.worth == null) l._skipWorth = true; repaintAll(); });
      w.appendChild(go); w.appendChild(skip); w.appendChild(err);
      if (l._askWorth) setTimeout(function () { try { inp.focus(); } catch (e) {} }, 0);
      return w;
    }

    function leadRow(l, group) {
      var inClosed = group === 'closed', inSpam = group === 'spam';
      var row = el('div', 'lq-row');
      row.id = 'inq-' + l.id;   // nudge emails deep-link here (#inq-<id>)
      row.appendChild(el('div', 'lq-av', initials(l.name)));
      var body = el('div', 'lq-rbody');
      body.appendChild(html('div', 'lq-t1', escapeHtml(l.name) + (l.context ? ' <span>asked about</span> ' + escapeHtml(l.context) : ' <span>sent a general question</span>')));
      // 2026-12-07 redraw: "Replied · Nov 28" (status, then the day it happened)
      var t2 = [];
      var stWord = l.status === 'spam' ? 'Marked as spam' : l.status.charAt(0).toUpperCase() + l.status.slice(1);
      var stDay = (l.status === 'won' && l.won_at) ? ts(l.won_at) : (l.status === 'replied' && l.first_reply_at) ? ts(l.first_reply_at) : l.t;
      t2.push(stWord + ' \u00b7 ' + shortDate(stDay));
      if (l.prior && l.prior.length) t2.push('Back for the ' + ordinal(l.prior.length + 1) + ' time');
      var t2el = el('div', 'lq-t2', t2.join(' · '));
      // #206: the shopper answered the two-week follow-up. Shown as their words, never auto-moves the lead.
      if (l.shopper === 'hired') t2el.appendChild(html('span', 'lq-said', ' · Shopper confirmed they hired you'));
      else if (l.shopper === 'not_hired') t2el.appendChild(el('span', null, ' · Shopper went another way'));
      body.appendChild(t2el);
      if (l.message && !l._open) body.appendChild(el('div', 'lq-t3', '“' + l.message + '”'));
      // 2026-12-11 (Seams of Secrets: "once it's closed I can't see the message
      // again"): a finished row showed one cut-off line and no contact details.
      // "Show message" opens the whole message, the details and the reply choices.
      if (l.message || l.email || l.phone) {
        var op = el('button', 'lq-open', l._open ? 'Hide message' : 'Show message'); op.type = 'button';
        op.setAttribute('aria-expanded', l._open ? 'true' : 'false');
        op.addEventListener('click', function () { l._open = !l._open; repaintAll(); });
        body.appendChild(op);
      }
      row.appendChild(body);
      row.appendChild(el('div', 'lq-when', shortDate(l.t)));
      var step = el('div', 'lq-step'); step.setAttribute('role', 'radiogroup'); step.setAttribute('aria-label', 'Status');
      if (inSpam) {
        // A spam row has no stepper: the one way out is "Not spam", which puts it
        // back under Needs a reply (status new) and clears the server-side mark.
        var ns = el('button', 'lq-notspam', 'Not spam'); ns.type = 'button';
        ns.addEventListener('click', function () { moveLead(l, 'new'); });
        step.className = 'lq-step ns'; step.removeAttribute('role'); step.appendChild(ns);
      } else ['replied', 'won', 'closed'].forEach(function (s) {
        var b = el('button', s + (l.status === s ? ' on' : ''), s.charAt(0).toUpperCase() + s.slice(1)); b.type = 'button';
        b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', l.status === s ? 'true' : 'false');
        b.addEventListener('click', function () {
          if (l.status === s) return;
          moveLead(l, s);   // repaints every group: Closed <-> Everything else
        });
        step.appendChild(b);
      });
      row.appendChild(step);
      if (l._open) {
        var det = el('div', 'lq-detail');
        if (l.message) det.appendChild(el('div', 'lq-msg', l.message));
        var cb = [];
        if (l.email) cb.push(escapeHtml(l.email));
        if (l.phone) cb.push(escapeHtml(l.phone));
        if (!l.email && !l.phone) cb.push('no contact details were left');
        det.appendChild(html('div', 'lq-about', cb.join(' \u00b7 ')));
        if (l.phone) {
          var da = el('div', 'lq-acts');
          var dc = html('a', 'lq-btn', FA.phone + '<span>Call</span>'); dc.href = telHref(l.phone); da.appendChild(dc);
          var dt = html('a', 'lq-btn', FA.sms + '<span>Text</span>'); dt.href = smsHref(l.phone); da.appendChild(dt);
          det.appendChild(da);
        }
        if (l.email) det.appendChild(replyPanel(l));
        row.appendChild(det);
      }
      if (l.status === 'won' && worthEnabled()) row.appendChild(worthLine(l));
      if (l.status === 'won') row.appendChild(askLine(l)); // one-page changes 2026-11-23
      // #231 deposits: "Ask for payment" / link status, from lokali-deposits.js (loaded before this file).
      if ((l.status === 'replied' || l.status === 'won') && window.LokaliDeposits) row.appendChild(window.LokaliDeposits.rowBlock(l));
      if ((inClosed || inSpam) && window.LokaliAPI && window.LokaliAPI.leads && typeof window.LokaliAPI.leads.deleteInquiry === 'function') {
        var d = el('button', 'lq-del', 'Delete'); d.type = 'button'; d.setAttribute('aria-label', 'Delete this lead for good');
        var armed = false, timer = null;
        d.addEventListener('click', function () {
          if (!armed) { armed = true; d.classList.add('arm'); d.textContent = 'Delete for good'; timer = setTimeout(function () { armed = false; d.classList.remove('arm'); d.textContent = 'Delete'; }, 4000); return; }
          clearTimeout(timer); d.disabled = true; d.textContent = 'Deleting';
          deleteLead(l).then(function (res) {
            if (res && res.error) { d.disabled = false; armed = false; d.classList.remove('arm'); d.textContent = 'Delete'; leadNote('That didn\u2019t delete. Try again in a minute.'); return; }
            inquiries = inquiries.filter(function (x) { return x !== l; });
            repaintAll();
          });
        });
        row.appendChild(d);
      }
      return row;
    }

    paintNeeds();
    paintRest();
    paintClosed();
    paintSpam();

    // ── how people reached you (30 days) ──
    var by = {};
    inquiries.forEach(function (l) { if (l.status !== 'spam' && Date.now() - l.t < DAY30) by.inquiry = (by.inquiry || 0) + 1; });
    events.forEach(function (e) {
      if (Date.now() - ts(e.created_at) >= DAY30) return;
      var ty = e.event_type || 'website';
      if (ty === 'call' || ty === 'sms') ty = 'phone';
      if (!CH[ty]) ty = 'website';
      by[ty] = (by[ty] || 0) + 1;
    });
    var any = CH_ORDER.some(function (k) { return by[k]; });
    if (any) {
      var sh = el('div', 'lq-sh stack');
      sh.appendChild(el('h3', null, 'How people reached you'));
      sh.appendChild(el('span', 'lq-hint', 'Last 30 days. Taps on your contact buttons, no names attached.'));
      side.appendChild(sh);
      var chs = el('div', 'lq-chs');
      CH_ORDER.forEach(function (k) {
        if (!by[k]) return;
        var cfg = CH[k];
        var c = el('div', 'lq-ch');
        c.appendChild(html('div', 'i', strokeIcon(cfg.icon)));
        c.appendChild(el('div', 'k', cfg.label));
        c.appendChild(el('div', 'n', String(by[k])));
        chs.appendChild(c);
      });
      side.appendChild(chs);
    }

    // #206 deep links from the "did this turn into a job?" email (2026-10-09):
    //   /vendor-dashboard/leads?inq=<id>&won=<cents>   mark Won with that rough worth
    //   /vendor-dashboard/leads?inq=<id>&won=ask       mark Won, open the amount box
    //   /vendor-dashboard/leads?inq=<id>&closed=1      it did not work out -> Closed
    //   /vendor-dashboard/leads#inq-<id>               just scroll to it (lead nudges)
    // The query is stripped after one use so a reload never re-applies it; a lead
    // that is already Won is never changed, only shown.
    (function applyDeepLink() {
      var qs, hash = '';
      try { qs = new URLSearchParams(window.location.search); hash = String(window.location.hash || ''); } catch (e) { return; }
      var id = qs.get('inq') || (/^#inq-(\d+)$/.test(hash) ? hash.slice(5) : null);
      if (!id) return;
      var lead = inquiries.filter(function (l) { return String(l.id) === String(id); })[0];
      var won = qs.get('won'), closed = qs.get('closed');
      if (qs.has('inq') || qs.has('won') || qs.has('closed')) {
        try { history.replaceState(null, '', window.location.pathname + '#inq-' + id); } catch (e) {}
      }
      function reveal() {
        var row = document.getElementById('inq-' + id);
        if (!row) return;
        try { row.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { row.scrollIntoView(); }
        row.classList.add('lq-flash');
        setTimeout(function () { row.classList.remove('lq-flash'); }, 2600);
      }
      if (!lead) { reveal(); return; }
      if (lead.status === 'spam') { reveal(); return; }
      // SEC-097 (2026-10-10, F: confirm chip): a link must not change a lead by being opened.
      // The row is revealed with a one-tap chip; the change happens only on the tap.
      function confirmChip(label, onYes) {
        var row = document.getElementById('inq-' + id);
        if (!row) { reveal(); return; }
        var box = el('div', 'lq-confirm');
        box.appendChild(el('span', null, label));
        var yes = el('button', 'lq-btn', 'Yes'); yes.type = 'button';
        var no = el('button', 'lq-ghost', 'Not now'); no.type = 'button';
        yes.addEventListener('click', function () { box.remove(); onYes(); });
        no.addEventListener('click', function () { box.remove(); });
        box.appendChild(yes); box.appendChild(no);
        row.parentNode.insertBefore(box, row.nextSibling);
        reveal();
      }
      if (won != null && lead.status !== 'won') {
        var n = Math.round(Number(won));   // the email link carries CENTS
        var cents = (won !== 'ask' && isFinite(n) && n > 0 && n <= 100000000) ? n : null;
        var who = lead.name || 'this lead';
        confirmChip(cents != null ? 'Mark ' + who + ' as Won for $' + (cents / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }) + '?' : 'Mark ' + who + ' as Won?', function () {
          var prev = lead.status; lead.status = 'won';
          if (cents != null && lead.worth == null) lead.worth = cents; else if (lead.worth == null) lead._askWorth = true;
          repaintAll(); reveal();
          // status first, then the amount: the guard only keeps a value on a row that IS won
          setStatus(lead, 'won').then(function (res) {
            if (res && res.error) { lead.status = prev; lead.worth = (cents != null ? null : lead.worth); repaintAll(); return; }
            if (cents != null) setWorth(lead, cents).then(function (r2) { if (r2 && r2.error) { lead.worth = null; lead._askWorth = true; repaintAll(); } });
          });
        });
        return;
      }
      if (closed === '1' && lead.status !== 'closed' && lead.status !== 'won') {
        confirmChip('Close ' + (lead.name || 'this lead') + '?', function () { moveLead(lead, 'closed'); reveal(); });
        return;
      }
      reveal();
    })();
  }

  // First-storefront empty state: the three checkup items that bring a lead,
  // pre-checked from the vendor's own storefront (window.LokaliCheckup is the
  // shared helper in lokali-dashboard.js; degrades to static copy without it).
  function renderEmpty(host) {
    // 2026-12-07 redraw: the page's one lavender block, then the example lead below it.
    var box = el('div', 'lq-empty');
    box.appendChild(el('div', 'lab', 'Getting started'));
    box.appendChild(el('h3', null, 'Your first lead usually follows three things.'));
    var ol = el('ol'); box.appendChild(ol);
    var btns = el('div', 'lq-acts'); box.appendChild(btns);
    host.appendChild(box);
    var gsh = el('div', 'lq-sh');
    gsh.appendChild(el('h3', null, 'What a lead looks like'));
    host.appendChild(gsh);
    var ghost = el('div', 'lq-ghostcard');
    ghost.appendChild(el('span', 'tag', 'Example')); // quick fixes 2026-11-23
    ghost.appendChild(html('div', 'lq-who', 'A shopper <span>asked about</span> your listing'));
    ghost.appendChild(el('div', 'lq-msg', '“Hi, is this available next week?”'));
    ghost.appendChild(html('div', 'lq-acts', '<span class="lq-btn" aria-hidden="true" style="pointer-events:none">' + FA.envelope + '<span>Reply by email</span></span><span class="lq-btn" aria-hidden="true" style="pointer-events:none">' + FA.phone + '<span>Call</span></span>'));
    host.appendChild(ghost);

    function paint(items) {
      ol.innerHTML = ''; btns.innerHTML = '';
      items.forEach(function (it, idx) {
        var li = el('li', it.done ? 'done' : null);
        li.appendChild(it.done ? html('i', 'ok', FA.check) : el('i', null, String(idx + 1)));
        li.appendChild(html('div', null, '<b>' + escapeHtml(it.title) + '.</b> ' + escapeHtml(it.why)));
        ol.appendChild(li);
      });
      var open = items.filter(function (i) { return !i.done; })[0];
      if (open) { var a = el('a', 'lq-btn p', open.action); a.href = open.href; btns.appendChild(a); }
      var see = el('a', 'lq-textbtn', 'See your storefront checkup \u203a'); see.href = '/vendor-dashboard/analytics'; btns.appendChild(see);
    }
    var fallback = [
      { done: false, title: 'A way to reach you', why: 'A phone number or email so a lead has somewhere to land.', action: 'Add contact', href: '/vendor-dashboard/profile#lok-sec-business' },
      { done: false, title: 'A photo on every listing', why: 'A listing with no photo is the one nobody opens.', action: 'Add photos', href: '/vendor-dashboard/services' },
      { done: false, title: 'A price or "ask for a quote"', why: 'Shoppers skip listings with no price.', action: 'Add prices', href: '/vendor-dashboard/services' }
    ];
    paint(fallback);
    var A = window.LokaliAPI;
    if (typeof window.LokaliCheckup !== 'function' || !A || !A.vendors || !A.services || !A.products) return;
    Promise.all([A.vendors.me(), A.services.getMine(), A.products.getMine()]).then(function (rs) {
      var v = (rs[0] && rs[0].data) || {}; if (v && v.vendor) v = v.vendor;
      var svc = (rs[1] && rs[1].data && (rs[1].data.items || rs[1].data)) || [];
      var prd = (rs[2] && rs[2].data && (rs[2].data.items || rs[2].data)) || [];
      var ck = window.LokaliCheckup(v, svc, prd, [], {}, null);
      var want = ['contact', 'photo', 'price', 'depth'];
      var picked = [];
      want.forEach(function (k) { var it = ck.items.filter(function (i) { return i.key === k; })[0]; if (it && picked.length < 3) picked.push(it); });
      if (picked.length) paint(picked.map(function (i) { return { done: i.done, title: i.title, why: i.why, action: i.action, href: i.href }; }));
    }).catch(function () {});
  }

  // The page could render BLANK on mobile — the same failure class the
  // Analytics page hit 2026-07-13: init ran ONCE at DOMContentLoaded, and if
  // the adapter wasn't installed yet or the Supabase session was still
  // restoring it bailed silently (console.warn + return); a rejected fetch
  // had no .catch either. Reported live by Francesca 2026-08-13 ("sometimes
  // doesn't load on mobile"). Now: spinner immediately, poll until the API +
  // auth token exist (slow phones can take >10s), always paint something,
  // and offer a retry that restarts the whole boot.
  // 2026-12-07 redraw: grey boxes in the number-box shapes + the same words as before.
  function showLoading(mount, text) {
    mount.innerHTML = '';
    var c = el('div', 'lp-load');
    c.setAttribute('role', 'status');
    c.appendChild(html('div', 'lq-skel', '<i></i><i></i><i></i>'));
    c.appendChild(el('div', 'lp-load-t', text));
    mount.appendChild(c);
  }

  function showError(mount, text) {
    mount.innerHTML = '';
    var c = el('div', 'lp-err');
    c.appendChild(el('div', 't', text));
    c.appendChild(el('div', 's', 'Check your signal, then try again.'));
    var b = el('button', 'lq-btn', 'Try again'); b.type = 'button';
    b.addEventListener('click', function () { init(0); });
    c.appendChild(b);
    mount.appendChild(c);
  }

  function apiReady() {
    var A = window.LokaliAPI;
    if (!A || !A.leads || typeof A.leads.getMine !== 'function' || typeof A.leads.analytics !== 'function') return false;
    // Wait for the restored auth token too — calling before the session is
    // back gets an anon 401/empty and stranded the page blank.
    try { return !!(typeof A.getToken === 'function' ? A.getToken() : true); } catch (e) { return true; }
  }

  function load(mount, attempt) {
    Promise.all([window.LokaliAPI.leads.getMine(), window.LokaliAPI.leads.analytics()])
      .then(function (res) {
        var leadsRes = res[0], anRes = res[1];
        if ((!leadsRes || leadsRes.error) && (!anRes || anRes.error)) {
          if (attempt < 1) { setTimeout(function () { load(mount, attempt + 1); }, 2500); return; }
          showError(mount, 'Leads are taking a moment to load.');
          return;
        }
        render(mount, (leadsRes && leadsRes.data) || {}, (anRes && anRes.data) || {});
      })
      .catch(function (err) {
        console.warn('[lokali-leads] load failed', err);
        if (attempt < 1) { setTimeout(function () { load(mount, attempt + 1); }, 2500); return; }
        showError(mount, "We couldn't load your leads.");
      });
  }

  function init(tries) {
    tries = tries || 0;
    var mount = document.getElementById('lok-leads-page');
    if (!mount) return;
    injectStyles();
    // Spinner up FIRST — also covers the ready-API-but-slow-fetch case, so the
    // page never sits on static/blank content while data loads.
    if (tries === 0) showLoading(mount, 'Loading your leads…');
    if (!apiReady()) {
      if (tries < 120) { setTimeout(function () { init(tries + 1); }, 250); return; } // ~30s of patience for slow mobile session restores
      showError(mount, "We couldn't load your leads.");
      return;
    }
    load(mount, 0);
  }

  // test hooks (live pre-ship checks render sample data into the mount)
  try { window.LokaliLeads = { render: render, injectStyles: injectStyles }; } catch (e) {}

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(0); });
  else init(0);
})();
