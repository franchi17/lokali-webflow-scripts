/*
 * lokali-jan-billing-words.js — the January 1, 2027 billing wording switch.
 *
 * F 2026-12-20: from Jan 1, 2027 (America/Chicago) new Pro and Featured
 * storefronts get 3 months free, then are charged automatically; founding
 * storefronts that joined before keep their current setup. The pages still
 * carry the pre-billing words ("pilot phase", "nothing until billing starts",
 * "a month's notice"). This script swaps each old sentence for the approved
 * new one, but only from midnight Jan 1 Chicago (06:00 UTC). Before that it
 * does nothing except wait (a page left open over midnight switches too).
 *
 * Preview before the date: add ?lkjan=1 to the address (or set
 * localStorage 'lk-jan-words' = '1'). Only changes what that browser shows.
 *
 * BRIDGE ONLY: the January tidy-up release writes the new words into the page
 * files, drops the FAQ JSON-LD old answer, and removes this script from the
 * loader. Matching is on whole text nodes (whitespace collapsed, curly
 * apostrophes treated as straight), so an old sentence that has already been
 * edited simply no longer matches and is left alone.
 */
(function () {
  'use strict';
  if (window.__lkJanWords) return;
  window.__lkJanWords = true;

  var SWITCH_AT = Date.UTC(2027, 0, 1, 6, 0, 0); // 2027-01-01 00:00 America/Chicago

  function forced() {
    try { if (/[?&]lkjan=1\b/.test(window.location.search)) return true; } catch (e) {}
    try { return window.localStorage.getItem('lk-jan-words') === '1'; } catch (e) { return false; }
  }

  var PRICES = { pro: { month: '$20/mo', year: '$192/yr' }, featured: { month: '$50/mo', year: '$480/yr' } };
  var START_FREE = 'Start free. Paid plans come with 3 months free, and we’ll email you a week before your first charge.';

  // old sentence (normalised) -> new sentence. Keys must be the WHOLE text node.
  var WORDS = {
    // /pricing banner above the plans
    "Lokali is in its pilot phase. Nobody pays for a plan yet. Billing starts only once enough neighbors are shopping here to make it worth it for you, and you'll hear from us a month before.":
      'Billing starts January 1 for new Pro and Featured storefronts. Every new paid plan starts with 3 months free, and we’ll email you a week before your first charge.',
    // /pricing FAQ "When does billing start?"
    "Not yet. Billing starts once your area has enough shoppers to make Pro or Featured worth paying for. Pro and Featured ask for a card up front so nothing interrupts your storefront later, but nothing is charged until then: you'll get a month's notice before any charge, you can cancel any time, founding vendors keep today's rate for as long as they stay, and the Free plan is free either way.":
      'For storefronts that upgrade on or after January 1, your first 3 months are free. Your card is charged when they end, and we’ll email you a week before. Founding vendors who joined before January 1 keep their current setup, and we’ll give them a month’s notice before any charge.',
    // /pricing founding strip
    "Pro or Featured at today's rate for as long as you stay, a founding badge, hands-on onboarding.":
      'Founding spots: 3 months free, then today’s rate for as long as you stay.',
    // /pricing founding-claim note (pricingcta.js)
    "You're claiming a founding spot. Pick Pro or Featured below to lock in today's rate for as long as you stay. Nothing is charged until billing starts.":
      'You’re claiming a founding spot. Pick Pro or Featured below: 3 months free, then today’s rate for as long as you stay.',
    // Home (lokali-home.js)
    "Start free. Nobody is billed until there are enough shoppers, and you'll get a month's notice first.": START_FREE,
    // /for-vendors (lokali-for-vendors.js + page)
    "Nobody is billed until there are enough shoppers, and you'll get a month's notice first.": START_FREE,
    "No contracts, cancel anytime. Nobody is billed until there are enough shoppers to make it worth it.":
      'No contracts, cancel anytime. Paid plans come with 3 months free, and we’ll email you a week before your first charge.',
    // /founding-vendors (page + lokali-founding-page.js)
    "The first 50 vendors to go live pay nothing until billing starts, keep today's rate for as long as they stay, get a founding badge on their storefront, and first access to everything we build next. One group of 50, across every Lokali community.":
      'The first 50 vendors to go live get their first 3 months free, keep today’s rate for as long as they stay, get a founding badge on their storefront, and first access to everything we build next. One group of 50, across every Lokali community.',
    "Pro or Featured, nothing until billing starts, today's rate for as long as you stay, and a founding badge. One group of fifty, across every Lokali community.":
      'Pro or Featured, 3 months free, then today’s rate for as long as you stay, and a founding badge. One group of fifty, across every Lokali community.',
    'Until billing starts': 'For your first 3 months',
    'Nothing until billing starts': '3 months free',
    "Pro or Featured, your choice, at $0 until billing starts. A card goes on file so nothing interrupts your storefront later, you get a month's notice before the first charge, and you can cancel any time.":
      'Pro or Featured, your choice. Your first 3 months are free, then today’s rate for as long as you stay. We’ll email you a week before your first charge, and you can cancel anytime before then.',
    'Create your account and pick Pro or Featured. Nothing is charged until billing starts, and you can switch plans later.':
      'Create your account and pick Pro or Featured. Your first 3 months are free, and you can switch plans later.',
    // /about founding paragraph
    "Complete your vendor profile to claim a founding spot. Founders lock in the Founding Vendor badge and today's pricing for as long as they stay subscribed, and nothing is charged until billing starts, a lasting thank-you for helping build your local market from day one.":
      'Complete your vendor profile to claim a founding spot. Founders lock in the Founding Vendor badge and today’s pricing for as long as they stay subscribed, with their first 3 months free.',
    // dashboard upgrade window footer (lokali-billing.js; text before the Compare link)
    'Nothing is charged before January 1, 2027. Cancel anytime.': 'Your first 3 months are free. Cancel anytime before then.'
  };

  function norm(s) {
    return String(s || '').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
  }

  function swapNode(tn) {
    var raw = tn.nodeValue;
    if (!raw || raw.length < 20 || raw.length > 600) return;
    var key = norm(raw);
    if (!Object.prototype.hasOwnProperty.call(WORDS, key)) return;
    var lead = (raw.match(/^\s*/) || [''])[0];
    var trail = (raw.match(/\s*$/) || [''])[0];
    tn.nodeValue = lead + WORDS[key] + trail;
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { swapNode(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    var tag = root.nodeName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') return;
    var it = document.createTreeWalker(root, 4, null);
    var n;
    while ((n = it.nextNode())) {
      var p = n.parentNode && n.parentNode.nodeName;
      if (p === 'SCRIPT' || p === 'STYLE' || p === 'NOSCRIPT') continue;
      swapNode(n);
    }
  }

  // /pricing: the note under each paid button follows the Monthly / Annual switch.
  function annualOn() {
    // The page's own switch (billingtoggle) records its state as
    // data-period="monthly" | "annual" on #billing-toggle.
    var t = document.getElementById('billing-toggle');
    return !!t && String(t.getAttribute('data-period') || '').toLowerCase() === 'annual';
  }
  function setPlanNotes() {
    var notes = document.querySelectorAll('.lok-billing-note');
    if (!notes.length) return;
    var iv = annualOn() ? 'year' : 'month';
    for (var i = 0; i < notes.length; i++) {
      var prev = notes[i].previousElementSibling;
      var id = (prev && prev.id) || '';
      var plan = /featured/i.test(id) ? 'featured' : /pro/i.test(id) ? 'pro' : null;
      if (!plan) continue;
      var text = '3 months free, then ' + PRICES[plan][iv] + '. Cancel anytime before then and you won’t be charged.';
      if (notes[i].textContent !== text) notes[i].textContent = text;
    }
  }

  var running = false;
  function run() {
    if (running) return;
    running = true;
    walk(document.body);
    setPlanNotes();
    var toggle = document.getElementById('billing-toggle');
    if (toggle) {
      toggle.addEventListener('click', function () {
        setTimeout(setPlanNotes, 0);
        setTimeout(setPlanNotes, 120);
      });
    }
    if (window.MutationObserver) {
      new MutationObserver(function (muts) {
        var notes = false;
        for (var i = 0; i < muts.length; i++) {
          var m = muts[i];
          if (m.type === 'characterData') { swapNode(m.target); continue; }
          if (m.type === 'attributes') {
            if (m.target.id === 'billing-toggle') notes = true;
            continue;
          }
          for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
        }
        if (notes) setPlanNotes();
      }).observe(document.body, {
        childList: true, subtree: true, characterData: true,
        attributes: true, attributeFilter: ['data-period']
      });
    }
  }

  function start() {
    var wait = SWITCH_AT - Date.now();
    if (wait <= 0 || forced()) { run(); return; }
    if (wait < 0x7fffffff) setTimeout(run, wait + 1000);
  }

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
})();
