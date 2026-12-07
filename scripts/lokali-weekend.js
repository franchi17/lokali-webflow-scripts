/**
 * lokali-weekend.js - the public "This week" page at /this-week (renamed from
 * "This weekend" / /this-weekend 2026-09-21, F: a week includes the weekend; the
 * file name and the weekend_feed() RPC keep their old names)
 * (release 3 of "build it all", 2026-09-20).
 *
 * Built entirely from vendors' own "Where I'll be" posts (weekend_feed() in
 * patch_vendor_posts.sql: public, repeats rolled forward, publish-ready vendors
 * only). Groups the next 9 days by day, then by place, and lists who will be
 * there. Gives shoppers a weekly reason to come back and gives Lokali one link to
 * share every Thursday. Mount: <div id="lokali-weekend"></div> (its inner markup
 * is the no-script fallback; this script replaces it).
 * No emoji, no em dashes, Plus Jakarta Sans set explicitly, no ink surfaces.
 * Every vendor-written string is escaped.
 */
(function () {
  'use strict';
  if (window.__lokWeekendBooted) return;
  window.__lokWeekendBooted = true;
  var F = '"Plus Jakarta Sans",sans-serif';

  function esc(s) { return String(s == null ? '' : s).replace(/[<>&"]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]; }); }
  function initials(n) { return String(n || 'V').split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0); }).join('').toUpperCase(); }
  function tm(d) { return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(':00', ''); }

  // v2 (F 2026-11-24 'this week is great', site consistency mockup): a white calendar page.
  // A seven-day strip (today + 6) where days with posts get a violet dot per place, then one
  // simple list: day and time, a small photo, the vendor and the place, a link to the storefront.
  // When nobody has posted, the strip still shows with a calm line instead of one empty box.
  function css() {
    if (document.getElementById('lkw-css')) return;
    var s = document.createElement('style'); s.id = 'lkw-css';
    s.textContent = [
      '.lkw{font-family:' + F + ';color:#45415A;background:#fff;padding:48px 0 72px;}',
      '.lkw *{box-sizing:border-box;font-family:' + F + ';}',
      '.lkw-wrap{max-width:960px;margin:0 auto;padding:0 24px;}',
      '.lkw-eyebrow{font-size:12px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#6002EE;}',
      '.lkw h1{font-size:42px;line-height:1.06;font-weight:800;letter-spacing:-.035em;margin:8px 0 10px;color:#45415A;text-wrap:balance;}',
      '.lkw h1 em{font-style:normal;color:#6002EE;}',
      '.lkw-lede{font-size:17px;line-height:1.6;color:#4A4761;margin:0 0 24px;max-width:60ch;}',
      '.lkw-strip{display:grid;grid-template-columns:repeat(var(--lkw-n,7),minmax(0,1fr));gap:8px;margin:0 0 28px;}',
      '.lkw-d{border:1.5px solid #E6DFF5;border-radius:16px;padding:12px 6px;text-align:center;min-height:96px;text-decoration:none;color:#45415A;display:block;}',
      'a.lkw-d:hover{border-color:#6002EE;}',
      '.lkw-d small{display:block;font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#6E6A85;}',
      '.lkw-d b{display:block;font-size:26px;font-weight:800;line-height:1.2;margin-top:4px;}',
      '.lkw-d em{display:block;font-style:normal;font-size:11px;color:#6E6A85;margin-top:2px;}',
      '.lkw-d i{display:inline-block;width:8px;height:8px;border-radius:50%;background:#6002EE;margin:6px 2px 0;}',
      '.lkw-d.on{border-color:#6002EE;background:#F6F2FF;}',
      '.lkw-d.today small{color:#6002EE;}',
      '.lkw-day{font-size:12px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#6002EE;margin:26px 0 0;padding-bottom:8px;border-bottom:1px solid #EEE8F8;scroll-margin-top:110px;}',
      '.lkw-row{display:grid;grid-template-columns:120px 56px minmax(0,1fr) auto;gap:16px;align-items:center;padding:14px 0;border-bottom:1px solid #EEE8F8;text-decoration:none;color:#45415A;}',
      '.lkw-when{font-size:13px;color:#6E6A85;line-height:1.35;}.lkw-when b{display:block;color:#45415A;font-size:14.5px;}',
      '.lkw-av{text-decoration:none;width:56px;height:56px;border-radius:12px;background:#F3EBFF;color:#6002EE;font-size:14px;font-weight:800;display:flex;align-items:center;justify-content:center;overflow:hidden;}',
      '.lkw-av img{width:100%;height:100%;object-fit:cover;display:block;}',
      '.lkw-vn{display:block;font-size:16px;font-weight:800;line-height:1.3;color:#45415A;text-decoration:none;}',
      '.lkw-vs{display:block;font-size:13.5px;color:#6E6A85;line-height:1.4;overflow-wrap:anywhere;}',
      '.lkw-go{font-size:13.5px;font-weight:700;color:#6002EE;text-decoration:underline;text-underline-offset:3px;white-space:nowrap;}',
      'a.lkw-vn:hover{color:#6002EE;}',
      '.lkw a:focus-visible,.lkw-d:focus-visible{outline:3px solid #C9B3FA;outline-offset:2px;border-radius:12px;}',
      '.lkw-empty{background:#FAF8FE;border-radius:18px;padding:22px 24px;}',
      '.lkw-empty h2{font-size:18px;font-weight:800;margin:0 0 6px;}',
      '.lkw-empty p{font-size:15px;line-height:1.6;color:#4A4761;margin:0 0 14px;}',
      '.lkw-btn{display:inline-block;font-size:14.5px;font-weight:700;min-height:44px;line-height:22px;padding:11px 22px;border-radius:999px;background:#6002EE;color:#fff;text-decoration:none;margin:0 6px 6px 0;}',
      '.lkw-btn.ghost{background:#fff;color:#6002EE;box-shadow:inset 0 0 0 1.5px #6002EE;}',
      '.lkw-ev{display:grid;grid-template-columns:200px minmax(0,1fr);background:#fff;border:1.5px solid #D9CCFF;border-radius:18px;overflow:hidden;margin:14px 0;}',
      '.lkw-ev-ph{background:#F3EBFF;min-height:200px;display:block;}.lkw-ev-ph img{width:100%;height:100%;object-fit:contain;display:block;}',
      '.lkw-ev-b{padding:18px 22px;min-width:0;}',
      '.lkw-chips{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px;}',
      '.lkw-chip{font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;background:#EDE6FF;color:#4B1FA8;}.lkw-chip.ok{background:#E3F4EC;color:#0F5E46;}',
      '.lkw-ev-t{display:block;font-size:22px;line-height:1.25;font-weight:800;letter-spacing:-.01em;color:#2B2540;text-decoration:none;}a.lkw-ev-t:hover{color:#6002EE;}',
      '.lkw-host{font-size:14px;color:#5A5470;margin:4px 0 12px;}.lkw-host a{color:#6002EE;font-weight:700;text-decoration:none;}',
      '.lkw-li{font-size:14.5px;line-height:1.55;color:#2B2540;margin:2px 0;overflow-wrap:anywhere;padding-left:66px;text-indent:-66px;}.lkw-li b{font-weight:700;}',
      '.lkw-li .lkw-k{display:inline-block;min-width:66px;text-indent:0;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#6E6A85;}',
      '.lkw-map{color:#6002EE;font-weight:700;text-decoration:underline;text-underline-offset:3px;white-space:nowrap;}',
      '.lkw-act{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin-top:14px;}.lkw-act .lkw-btn{margin:0;}',
      '.lkw-act small{font-size:13px;color:#6E6A85;}',
      '.lkw-ps{display:block;font-size:13.5px;color:#45415A;line-height:1.4;overflow-wrap:anywhere;}.lkw-ps b{font-weight:700;}',
      '.lkw-later{margin:56px 0 0;}',
      '.lkw-later h2{font-size:26px;line-height:1.2;font-weight:800;letter-spacing:-.02em;color:#45415A;margin:0 0 6px;}',
      '.lkw-later > p{font-size:15px;line-height:1.6;color:#6E6A85;margin:0 0 20px;}',
      '.lkw-lr{display:grid;grid-template-columns:64px minmax(0,1fr) auto;gap:18px;align-items:start;padding:20px 0;border-top:1px solid #EEE8F8;}',
      '.lkw-lr > .lkw-lgo{align-self:start;margin-top:28px;}.lkw-lr:not(:has(.lkw-chips)) > .lkw-lgo{margin-top:2px;}',
      '.lkw-lr:last-child{border-bottom:1px solid #EEE8F8;}',
      '.lkw-lr.ph{grid-template-columns:64px 128px minmax(0,1fr) auto;}',
      '.lkw-lph{display:flex;align-items:flex-start;width:128px;}.lkw-lph img{display:block;width:auto;height:auto;max-width:128px;max-height:128px;border-radius:14px;}',
      '.lkw-cal{width:64px;border:1.5px solid #E6DFF5;border-radius:14px;padding:8px 0;text-align:center;line-height:1.1;}',
      '.lkw-cal small{display:block;font-size:10.5px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#6002EE;}',
      '.lkw-cal b{display:block;font-size:22px;font-weight:800;color:#45415A;margin:2px 0;}',
      '.lkw-cal em{display:block;font-style:normal;font-size:10.5px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#6E6A85;}',
      '.lkw-lt{display:block;font-size:17px;line-height:1.3;font-weight:800;color:#2B2540;text-decoration:none;margin:0 0 4px;}a.lkw-lt:hover{color:#6002EE;}',
      '.lkw-lm{display:block;font-size:14px;line-height:1.55;color:#5A5470;overflow-wrap:anywhere;}.lkw-lm b{font-weight:700;color:#45415A;}',
      '.lkw-lr .lkw-chips{margin:0 0 6px;}',
      '.lkw-lgo{display:inline-flex;align-items:center;justify-self:start;min-height:44px;padding:0 18px;border-radius:999px;box-shadow:inset 0 0 0 1.5px #6002EE;font-size:14px;font-weight:700;color:#6002EE;text-decoration:none;white-space:nowrap;}a.lkw-lgo:hover{background:#F6F2FF;}',
      '.lkw-hl{color:#6002EE;font-weight:700;text-decoration:none;}a.lkw-hl:hover{text-decoration:underline;}',
      '.lkw-lm + .lkw-lm{margin-top:3px;}',
      '.lkw-quiet{font-size:15px;line-height:1.6;color:#6E6A85;background:#FAF8FE;border-radius:14px;padding:16px 18px;margin:0;}',
      '.lkw-fine{font-size:13px;line-height:1.6;color:#6E6A85;margin:26px 0 0;}',
      '.lkw-fine a{color:#6002EE;font-weight:600;text-decoration:none;}',
      '@media(max-width:700px){.lkw{padding:34px 0 56px;}.lkw-wrap{padding:0 16px;}.lkw h1{font-size:30px;}.lkw-lede{font-size:16px;}',
      '.lkw-strip{gap:4px;grid-template-columns:repeat(var(--lkw-n,7),minmax(40px,1fr));overflow-x:auto;}.lkw-d{border-radius:12px;padding:8px 2px;min-height:76px;}.lkw-d small{font-size:9.5px;letter-spacing:.08em;}.lkw-d b{font-size:19px;}.lkw-d em{display:none;}.lkw-d i{width:6px;height:6px;margin:4px 1px 0;}',
      '.lkw-ev{grid-template-columns:1fr;}.lkw-ev-ph{min-height:0;aspect-ratio:16/9;}.lkw-ev-b{padding:16px;}.lkw-ev-t{font-size:20px;}',
      '.lkw-later{margin-top:44px;}.lkw-later h2{font-size:22px;}.lkw-lr{grid-template-columns:56px minmax(0,1fr);gap:6px 14px;align-items:start;padding:16px 0;}.lkw-cal{width:56px;}.lkw-lr > .lkw-lgo{grid-column:2;margin-top:6px;}.lkw-lr.ph{grid-template-columns:56px minmax(0,1fr);}.lkw-lr.ph .lkw-cal{grid-row:span 3;}.lkw-lr.ph > *:not(.lkw-cal){grid-column:2;}.lkw-lph{width:auto;height:auto;margin-bottom:8px;}.lkw-lph img{max-width:150px;max-height:112px;border-radius:12px;}',
      '.lkw-row{grid-template-columns:48px minmax(0,1fr);gap:4px 12px;}.lkw-row{align-items:start;}.lkw-row .lkw-av{grid-row:span 2;width:48px;height:48px;}.lkw-row .lkw-when{display:none;}.lkw-pt{display:block !important;}.lkw-go{grid-column:2;justify-self:start;margin-top:4px;}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function dayKey(d) { return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); }

  function strip(byDay) {
    var t = new Date(); t.setHours(0, 0, 0, 0);
    var out = '';
    var days = 7; // the rest of the month is in Coming up below (F 2026-12-06)
    for (var i = 0; i < days; i++) {
      var d = new Date(t.getTime()); d.setDate(t.getDate() + i);
      var k = dayKey(d), day = byDay[k], n = day ? day.places.length : 0;
      var dots = ''; for (var j = 0; j < Math.min(n, 3); j++) dots += '<i></i>';
      var label = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }) + (n ? ', ' + n + (n === 1 ? ' place' : ' places') : ', nothing posted yet');
      var inner = '<small>' + (i === 0 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' })) + '</small><b>' + d.getDate() + '</b>' + dots;
      out += n ? '<a class="lkw-d on' + (i === 0 ? ' today' : '') + '" href="#lkw-' + k + '" aria-label="' + esc(label) + '">' + inner + '</a>'
               : '<div class="lkw-d' + (i === 0 ? ' today' : '') + '" aria-label="' + esc(label) + '">' + inner + '</div>';
    }
    return '<div class="lkw-strip" role="list" style="--lkw-n:' + days + '" aria-label="The next ' + days + ' days">' + out + '</div>';
  }

  function shell(inner, byDay) {
    return '<div class="lkw"><div class="lkw-wrap">' +
      '<h1>Where to find your neighbors <em>this week.</em></h1>' +
      '<p class="lkw-lede">Markets, pop-ups and pickups near you, posted by the vendors themselves.</p>' +
      strip(byDay || {}) + inner +
      '<p class="lkw-fine">Plans change, so check the vendor\'s page before you head out.<br>Sell locally? <a href="/sign-up">Open your storefront</a> and your plans show up here.</p>' +
      '</div></div>';
  }


  function mapUrl(name, place) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([name, place].filter(Boolean).join(', ')); }
  function placeLine(name, place) {
    return (name ? '<b>' + esc(name) + '</b>' + (place ? ' · ' : '') : '') + esc(place || '') +
      (place ? ' · <a class="lkw-map" href="' + esc(mapUrl(name, place)) + '" target="_blank" rel="noopener" aria-label="Open ' + esc(name || place) + ' in Maps">Map</a>' : '');
  }
  function money(c) { return '$' + (c % 100 ? (c / 100).toFixed(2) : String(c / 100)); }

  // A hosted event (F 2026-12-06): the event's own name leads, with its photo, the
  // price, how many spots are left, the place name + address + a Map link, and a
  // button that opens the event on the host's storefront, where the guest reserves.
  function eventCard(e, day, time) {
    var v = e.vendor || {}, ev = e.event;
    var href = '/' + encodeURIComponent(v.slug || '') + '#event-' + encodeURIComponent(ev.id);
    var photo = ev.photo_url || v.card_photo_url || v.profile_photo || '';
    var free = ev.is_free === true || ev.price_cents === 0;
    var left = typeof ev.tickets_left === 'number' ? ev.tickets_left : null;
    var full = left === 0, open = ev.sales_open !== false;
    var chips = '<span class="lkw-chip">' + (free ? 'Free' : esc(money(ev.price_cents)) + ' a ticket') + '</span>' +
      (left == null ? '' : full ? '<span class="lkw-chip">Full</span>'
        : '<span class="lkw-chip ok">' + left + (left === 1 ? (free ? ' spot' : ' ticket') : (free ? ' spots' : ' tickets')) + ' left</span>');
    var btn = !open ? '<a class="lkw-btn ghost" href="' + href + '">See the event</a>'
      : full ? '<a class="lkw-btn ghost" href="' + href + '">' + (ev.waitlist_enabled ? 'Join the waitlist' : 'See the event') + '</a>'
      : '<a class="lkw-btn" href="' + href + '">' + (free ? 'Reserve a spot' : 'Get tickets') + '</a>';
    var hint = !open || full ? '' : free ? '<small>Holds your place. No payment.</small>' : '<small>Pay securely on Lokali.</small>';
    return '<article class="lkw-ev">' +
      '<a class="lkw-ev-ph" href="' + href + '" tabindex="-1" aria-hidden="true">' + (/^https:\/\//.test(photo) ? '<img src="' + esc(photo) + '" alt="" loading="lazy">' : '') + '</a>' +
      '<div class="lkw-ev-b"><div class="lkw-chips">' + chips + '</div>' +
      '<a class="lkw-ev-t" href="' + href + '">' + esc(ev.title || 'An event') + '</a>' +
      '<p class="lkw-host">Hosted by <a href="/' + encodeURIComponent(v.slug || '') + '">' + esc(v.business_name || 'a local vendor') + '</a></p>' +
      '<p class="lkw-li"><span class="lkw-k">When</span>' + esc(day.d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })) + ' · ' + esc(time) + '</p>' +
      '<p class="lkw-li"><span class="lkw-k">Where</span>' + placeLine(e.place_name, e.place) + '</p>' +
      '<div class="lkw-act">' + btn + hint + '</div></div></article>';
  }

  // A "Where I'll be" post: who will be there, the place name + address + Map, their note.
  function postRow(e, day, pl, time) {
    var v = e.vendor || {};
    var photo = v.profile_photo || v.card_photo_url || '';
    var av = /^https:\/\//.test(photo) ? '<img src="' + esc(photo) + '" alt="" loading="lazy">' : esc(initials(v.business_name));
    var href = '/' + encodeURIComponent(v.slug || '');
    return '<div class="lkw-row">' +
      '<span class="lkw-when"><b>' + esc(day.d.toLocaleDateString('en-US', { weekday: 'short' })) + '</b>' + esc(time) + '</span>' +
      '<a class="lkw-av" href="' + href + '" tabindex="-1" aria-hidden="true">' + av + '</a>' +
      '<span style="min-width:0"><a class="lkw-vn" href="' + href + '">' + esc(v.business_name || 'A local vendor') + '</a>' +
      '<span class="lkw-pt lkw-vs" style="display:none">' + esc(day.d.toLocaleDateString('en-US', { weekday: 'short' })) + ' · ' + esc(time) + '</span>' +
      '<span class="lkw-ps">' + placeLine(e.place_name, e.place || pl.place) + '</span>' +
      (e.note ? '<span class="lkw-vs">' + esc(e.note) + '</span>' : '') + '</span>' +
      '<a class="lkw-go" href="' + href + '">See storefront</a></div>';
  }

  // Group a list of feed rows by day, then by place (shared place = shared time label).
  function byDays(list) {
    var days = [], byDay = {};
    list.forEach(function (e) {
      var d = new Date(e.starts_at);
      var key = dayKey(d);
      if (!byDay[key]) { byDay[key] = { d: d, key: key, places: [], byPlace: {} }; days.push(byDay[key]); }
      var day = byDay[key];
      var pk = String(e.place || '').trim().toLowerCase();
      if (!day.byPlace[pk]) { day.byPlace[pk] = { place: e.place, starts: d, ends: e.ends_at ? new Date(e.ends_at) : null, rows: [] }; day.places.push(day.byPlace[pk]); }
      var pl = day.byPlace[pk];
      if (d < pl.starts) pl.starts = d;
      if (e.ends_at && (!pl.ends || new Date(e.ends_at) > pl.ends)) pl.ends = new Date(e.ends_at);
      pl.rows.push(e);
    });
    return { days: days, byDay: byDay };
  }
  function span(e) { return tm(new Date(e.starts_at)) + (e.ends_at ? ' to ' + tm(new Date(e.ends_at)) : ''); }

  // Coming up (F 2026-12-06 "sometimes a week is not enough notice"): one calm row per
  // plan after the first 7 days: a small date tile, the event name (or the vendor), the
  // place name + address + Map, and one link.
  function laterRow(e) {
    var v = e.vendor || {}, ev = e.event, d = new Date(e.starts_at);
    var cal = '<span class="lkw-cal" aria-hidden="true"><small>' + esc(d.toLocaleDateString('en-US', { weekday: 'short' })) + '</small><b>' + d.getDate() + '</b><em>' + esc(d.toLocaleDateString('en-US', { month: 'short' })) + '</em></span>';
    var when = span(e);
    var store = '/' + encodeURIComponent(v.slug || '');
    if (ev) {
      var href = store + '#event-' + encodeURIComponent(ev.id);
      var free = ev.is_free === true || ev.price_cents === 0;
      var left = typeof ev.tickets_left === 'number' ? ev.tickets_left : null;
      var full = left === 0, open = ev.sales_open !== false;
      var go = !open ? 'See the event' : full ? (ev.waitlist_enabled ? 'Join the waitlist' : 'See the event') : (free ? 'Reserve a spot' : 'Get tickets');
      // F 2026-12-06: the event's own photo shows in Coming up too.
      var ph = /^https:\/\//.test(ev.photo_url || '') ? '<a class="lkw-lph" href="' + href + '" tabindex="-1" aria-hidden="true"><img src="' + esc(ev.photo_url) + '" alt="" loading="lazy"></a>' : '';
      return '<div class="lkw-lr' + (ph ? ' ph' : '') + '">' + cal + ph + '<span style="min-width:0">' +
        '<span class="lkw-chips"><span class="lkw-chip">' + (free ? 'Free' : esc(money(ev.price_cents)) + ' a ticket') + '</span>' + (full ? '<span class="lkw-chip">Full</span>' : '') + '</span>' +
        '<a class="lkw-lt" href="' + href + '">' + esc(ev.title || 'An event') + '</a>' +
        '<span class="lkw-lm">' + esc(when) + ' · Hosted by <a class="lkw-hl" href="' + store + '">' + esc(v.business_name || 'a local vendor') + '</a></span>' +
        '<span class="lkw-lm">' + placeLine(e.place_name, e.place) + '</span></span>' +
        '<a class="lkw-lgo" href="' + href + '">' + go + '</a></div>';
    }
    return '<div class="lkw-lr">' + cal + '<span style="min-width:0">' +
      '<a class="lkw-lt" href="' + store + '">' + esc(v.business_name || 'A local vendor') + '</a>' +
      '<span class="lkw-lm">' + esc(when) + '</span>' +
      '<span class="lkw-lm">' + placeLine(e.place_name, e.place) + '</span>' +
      (e.note ? '<span class="lkw-lm">' + esc(e.note) + '</span>' : '') + '</span>' +
      '<a class="lkw-lgo" href="' + store + '">See storefront</a></div>';
  }

  function render(mount, feed) {
    if (!feed.length) {
      mount.innerHTML = shell('<div class="lkw-empty"><h2>Nothing posted yet</h2>' +
        '<p>Vendors post here as their plans firm up. Meanwhile, meet everyone on The Market.</p>' +
        '<a class="lkw-btn" href="/the-market">Browse The Market</a><a class="lkw-btn ghost" href="/sign-up">Open your storefront</a></div>', {});
      return;
    }
    var t0 = new Date(); t0.setHours(0, 0, 0, 0);
    var cut = new Date(t0.getTime()); cut.setDate(t0.getDate() + 7);
    var week = feed.filter(function (e) { return new Date(e.starts_at) < cut; });
    var later = feed.filter(function (e) { return new Date(e.starts_at) >= cut; });
    var g = byDays(week);
    var html = g.days.length ? g.days.map(function (day) {
      return '<h2 class="lkw-day" id="lkw-' + day.key + '">' + esc(day.d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })) + '</h2>' +
        day.places.map(function (pl) {
          var time = tm(pl.starts) + (pl.ends ? ' to ' + tm(pl.ends) : '');
          return pl.rows.map(function (e) { return e.event ? eventCard(e, day, span(e)) : postRow(e, day, pl, time); }).join('');
        }).join('');
    }).join('') : '<p class="lkw-quiet">Nothing posted for this week yet. Here is what is coming up next.</p>';
    if (later.length) {
      html += '<section class="lkw-later" aria-labelledby="lkw-later-h"><h2 id="lkw-later-h">Coming up</h2>' +
        '<p>Save the date for the next few weeks.</p>' +
        '<div>' + later.map(laterRow).join('') + '</div></section>';
    }
    mount.innerHTML = shell(html, g.byDay);
  }

  function boot() {
    var mount = document.getElementById('lokali-weekend');
    var SB = window.LokaliSupabaseAPI;
    if (!mount || !SB || !SB.posts || !SB.posts.weekendFeed) return;
    css();
    SB.posts.weekendFeed(30).then(function (res) {
      var feed = (res && Array.isArray(res.data)) ? res.data.filter(function (e) { return e && e.vendor && e.vendor.slug && e.starts_at; }) : [];
      render(mount, feed);
    }).catch(function () { render(mount, []); });
  }
  var tries = 0;
  function start() {
    if (!window.LokaliSupabaseReady) { if (++tries < 200) setTimeout(start, 150); return; }
    window.LokaliSupabaseReady.then(function () {
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
    });
  }
  start();
})();
