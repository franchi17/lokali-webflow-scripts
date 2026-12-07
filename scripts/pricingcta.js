/*
  Lokali — Pricing plan CTA routing.
  Wires every pricing-card button (`[data-plan]`) on the /pricing page so clicking it
  sends the visitor to the signup at /sign-up. The chosen plan (and billing
  interval for paid tiers) is carried along as query params.

  Billing: signed-in VENDORS clicking a paid plan go straight to Stripe Checkout via
  lokali-billing.js (window.LokaliBilling, loaded site-wide); a signed-in vendor
  clicking Free goes to their dashboard. Everyone else lands on /sign-up with
  ?plan / &interval carried along so post-signup upgrade prompting stays possible.
  The auth/role check happens at CLICK time (LokaliAuth loads async, site-wide).

  Replaces the old Webflow-hosted pricingcta-0.0.1.js, which pointed at the legacy
  /vendor-signup page. Reads the Annual/Monthly state from #billing-toggle[data-period]
  (set by billingtoggle.js) the same way the original did.

  Load on the /pricing page (Footer custom code) via jsDelivr. Self-contained, no deps.
*/
(function () {
  'use strict';

  var SIGNUP_PATH = '/sign-up';

  function currentInterval() {
    var toggle = document.getElementById('billing-toggle');
    return (toggle && toggle.getAttribute('data-period') === 'annual') ? 'year' : 'month';
  }

  // Vendor feedback 2026-08-13: "Claim a founding spot →" is an anchor to
  // #plans, which sits back up near the top of the page — the instant jump
  // read as "it scrolled me to the top and nothing happened" and got filed
  // as a bug. Scroll smoothly instead, land clear of the fixed header, and
  // for the founders CTA say what to do next and pulse the two plans that
  // carry a founding spot.
  function initAnchorFeedback() {
    var reduceMotion = false;
    try { reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

    function showFoundingNote(plansSec) {
      var note = document.getElementById('lok-founding-note');
      if (!note) {
        note = document.createElement('div');
        note.id = 'lok-founding-note';
        note.style.cssText = 'margin:0 18px 18px;background:#F3EBFF;border:1px solid #D4AAFD;color:#3C1D66;' +
          'border-radius:12px;padding:12px 18px;font:600 15px/1.5 "Plus Jakarta Sans",sans-serif;text-align:center;' +
          'opacity:0;transition:opacity .35s;';
        note.textContent = 'You’re claiming a founding spot. Pick Pro or Featured below to lock in today’s rate for as long as you stay. Nothing is charged until billing starts.';
        plansSec.insertBefore(note, plansSec.firstChild);
      }
      requestAnimationFrame(function () { note.style.opacity = '1'; });
      if (reduceMotion) return;
      ['pro', 'featured'].forEach(function (plan) {
        var btn = document.querySelector('[data-plan="' + plan + '"]');
        var card = btn && btn.closest ? btn.closest('.pricing-card') : null;
        if (!card) return;
        card.style.transition = 'box-shadow .4s';
        card.style.boxShadow = '0 0 0 3px #B98CFF, 0 12px 30px rgba(96,2,238,.18)';
        setTimeout(function () { card.style.boxShadow = ''; }, 2600);
      });
    }

    document.querySelectorAll('a[href="#plans"]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var plans = document.getElementById('plans');
        if (!plans) return; // no target — keep default anchor behavior
        // Block the default hash-jump AND the delegated handlers that fight
        // over this click (observed live 2026-08-13: the un-prevented click
        // either teleports with no cue or, mid-race, doesn't move at all).
        e.preventDefault();
        e.stopPropagation();
        // Insert the note BEFORE measuring — it grows the section, and the
        // scroll target should land the visitor right on the explainer.
        if (/founding/i.test(a.textContent || '')) showFoundingNote(plans);
        // Land clear of the header (lokali-sticky-nav pins it fixed on scroll,
        // ~106px on desktop — measure, don't guess) plus a little breathing room.
        var header = document.querySelector('.header-wrapper.w-nav');
        var headerOffset = (header ? header.offsetHeight : 0) + 14;
        var targetY = Math.max(0, plans.getBoundingClientRect().top + window.pageYOffset - headerOffset);
        if (reduceMotion) window.scrollTo(0, targetY);
        else window.scrollTo({ top: targetY, behavior: 'smooth' });
      });
    });
  }

  // #263 (F 2026-11-24 "Yes, Pro free and Featured half price"): a box under the
  // plans for registered charities. Prices are applied by hand after F checks the
  // charity letter, so the button opens an email, not checkout.
  // 2026-12-07 (F "the cards look strange since they don't match width", "the green
  // is odd", "2 cards on top of each other that are the same color"; expert panel,
  // drawing docs/design/pricing-boxes-2026-12): everything under the plans shares
  // the plan cards' 1160px width; the compare row becomes a plain white strip right
  // under the plans; the card-fee box (Webflow embed #card-payments, blue) and this
  // nonprofit box (white, page blue, no green) sit side by side, stacked on phones.
  var NP_MAIL = 'mailto:hello@golokali.com?subject=' + encodeURIComponent('Nonprofit pricing') +
    '&body=' + encodeURIComponent('Hi Lokali,\n\nWe are a registered charity and would like nonprofit pricing.\n\nOrganization name:\nOur Lokali storefront (if we have one):\n\nI have attached our charity letter (the IRS 501(c)(3) letter).\n\nThank you!');
  var BOX_CSS =
    // compare row: white strip, words left, outlined button right
    '.compare-sec{padding:0!important;}' +
    '.compare-sec .compare-head{display:grid!important;grid-template-columns:minmax(0,1fr) auto;column-gap:24px;align-items:center;' +
      'box-sizing:border-box;width:calc(100% - 20px);max-width:1160px;margin:0 auto;background:#fff!important;border:1px solid #D9E3F5;border-radius:16px;padding:18px 24px!important;}' +
    '.compare-sec .compare-head .c-h2{grid-column:1;grid-row:1;font-size:20px!important;line-height:1.3;margin:0 0 2px!important;}' +
    '.compare-sec .lk-cmp-ctl>p{grid-column:1;grid-row:2;margin:0!important;font-size:15px!important;}' +
    '.compare-sec .lk-cmp-ctl>a{grid-column:2;grid-row:1/span 2;box-sizing:border-box;min-height:44px;justify-content:center;background:#fff!important;color:#1D4E9E!important;' +
      'border:1.5px solid #1D4E9E;padding:10px 20px!important;}' +
    '.compare-sec .lk-cmp-ctl>a:hover{background:#E6EFFB!important;}' +
    '.compare-sec .ctable-wrap{box-sizing:border-box;width:calc(100% - 20px);}' +
    // the pair of boxes
    '#lok-price-extras{box-sizing:border-box;width:calc(100% - 20px);max-width:1160px;margin:24px auto 28px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px;align-items:stretch;}' +
    '#lok-price-extras .lkpc{width:auto;max-width:none;margin:0;}' +
    '#lok-price-extras .lkpc-band{height:100%;padding:28px 30px;}' +
    '#lok-price-extras .lkpc-pill{display:none;}' +
    '#lok-price-extras .lkpc h2{font-size:23px;margin:0 0 10px;}' +
    '#lok-price-extras .lkpc p{font-size:15.5px;max-width:none;}' +
    '#lok-price-extras .lkpc-nums{max-width:none;gap:10px;}' +
    '#lok-nonprofit-band{box-sizing:border-box;background:#fff;border:1px solid #D9E3F5;border-radius:20px;padding:28px 30px;font-family:"Plus Jakarta Sans",sans-serif;color:#45415A;}' +
    '#lok-nonprofit-band *{box-sizing:border-box;font-family:"Plus Jakarta Sans",sans-serif;}' +
    '.lok-np-top{display:flex;gap:12px;align-items:center;margin:0 0 10px;}' +
    '.lok-np-ic{flex:none;width:40px;height:40px;border-radius:12px;background:#E6EFFB;display:inline-flex;align-items:center;justify-content:center;}' +
    '#lok-np-h{margin:0;font-size:23px;line-height:1.2;font-weight:800;letter-spacing:-.02em;color:#1A1829;}' +
    '.lok-np-p{margin:0 0 14px;font-size:15.5px;line-height:1.6;color:#45415A;}' +
    '.lok-np-prices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:0 0 18px;}' +
    '.lok-np-price{border:1px solid #D9E3F5;border-radius:14px;padding:12px 14px;font-size:14px;color:#4A4761;}' +
    '.lok-np-price s{font-size:13px;opacity:.7;}.lok-np-price b{font-size:22px;font-weight:800;color:#1D4E9E;}' +
    '#lok-np-apply{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:10px 20px;border:1.5px solid #1D4E9E;border-radius:999px;' +
      'background:#fff;color:#1D4E9E;text-decoration:none;font-size:15px;font-weight:700;}' +
    '#lok-np-apply:hover{background:#E6EFFB;}' +
    '#lok-np-apply:focus-visible,.compare-sec .lk-cmp-ctl>a:focus-visible{outline:2px solid #1D4E9E;outline-offset:2px;}' +
    '@media (max-width:991px){#lok-price-extras{grid-template-columns:1fr;gap:16px;}}' +
    '@media (max-width:767px){' +
      '.compare-sec .compare-head{grid-template-columns:1fr;padding:20px 18px!important;}' +
      '.compare-sec .lk-cmp-ctl>p{margin:0 0 14px!important;}' +
      '.compare-sec .lk-cmp-ctl>a{grid-column:1;grid-row:3;width:100%;}' +
      '#lok-price-extras{margin-top:16px;}' +
      '#lok-price-extras .lkpc-band,#lok-nonprofit-band{padding:22px 18px;}' +
      '#lok-np-h,#lok-price-extras .lkpc h2{font-size:21px;}' +
      '#lok-np-apply{width:100%;}' +
    '}';
  function planBlock() {
    // The page has one .pricing-tier-wrapper per plan card: the smallest block
    // that holds ALL of them (never between two cards).
    var tiers = document.querySelectorAll('.pricing-tier-wrapper');
    if (!tiers.length) return null;
    var tier = tiers[0];
    while (tier && tier.parentNode) {
      var all = true;
      for (var k = 0; k < tiers.length; k++) if (!tier.contains(tiers[k])) { all = false; break; }
      if (all) break;
      tier = tier.parentNode;
    }
    return (!tier || !tier.parentNode || tier === document.body) ? null : tier;
  }
  function mountNonprofitBand() {
    if (document.getElementById('lok-nonprofit-band')) return;
    var plans = planBlock();
    if (!plans) return;
    if (!document.getElementById('lok-price-boxes-css')) {
      var st = document.createElement('style');
      st.id = 'lok-price-boxes-css';
      st.textContent = BOX_CSS;
      document.head.appendChild(st);
    }
    var band = document.createElement('section');
    band.id = 'lok-nonprofit-band';
    band.setAttribute('aria-labelledby', 'lok-np-h');
    band.innerHTML = // static markup only, no vendor data
      '<div class="lok-np-top"><span class="lok-np-ic" aria-hidden="true">' +
        '<svg viewBox="0 0 512 512" width="18" height="18"><path fill="#1D4E9E" d="M47.6 300.4L228.3 469.1c7.5 7 17.4 10.9 27.7 10.9s20.2-3.9 27.7-10.9L464.4 300.4c30.4-28.3 47.6-68 47.6-109.5v-5.8c0-69.9-50.5-129.5-119.4-141C347 36.5 300.6 51.4 268 84L256 96 244 84c-32.6-32.6-79-47.5-124.6-39.9C50.5 55.6 0 115.2 0 185.1v5.8c0 41.5 17.2 81.2 47.6 109.5z"/></svg>' +
      '</span><h3 id="lok-np-h">Running a nonprofit?</h3></div>' +
      '<p class="lok-np-p">Registered charities get Pro for free, and Featured at half price. Send us your charity letter and we’ll set it up.</p>' +
      '<div class="lok-np-prices">' +
        '<div class="lok-np-price">Pro<br><s>$20</s> <b>Free</b></div>' +
        '<div class="lok-np-price">Featured<br><s>$50</s> <b>$25</b>/mo</div>' +
      '</div>' +
      '<a id="lok-np-apply" href="' + NP_MAIL + '">Apply as a nonprofit</a>';
    var compare = document.getElementById('compare');
    var cards = document.getElementById('card-payments');
    if (compare && compare.parentNode && cards) {
      // compare strip stays right under the plans; the two boxes go after it, side by side
      var pair = document.createElement('div');
      pair.id = 'lok-price-extras';
      compare.parentNode.insertBefore(pair, compare.nextSibling);
      pair.appendChild(cards);
      pair.appendChild(band);
    } else {
      // page changed shape: keep the box under the plans at the plan width
      band.style.cssText = 'width:calc(100% - 20px);max-width:1160px;margin:28px auto 8px;';
      plans.parentNode.insertBefore(band, plans.nextSibling);
    }
    var a = document.getElementById('lok-np-apply');
    if (a) a.addEventListener('click', function () {
      try { if (typeof window.gtag === 'function') window.gtag('event', 'nonprofit_apply_click', { source: 'pricing' }); } catch (e) {}
    });
  }

  function init() {
    initAnchorFeedback();
    mountNonprofitBand();
    document.querySelectorAll('[data-plan]').forEach(function (btn) {
      btn.style.cursor = 'pointer';
      btn.addEventListener('click', function () {
        var plan = btn.getAttribute('data-plan');
        var interval = btn.getAttribute('data-interval') || currentInterval();

        var A = window.LokaliAuth;
        var signedIn = !!(A && typeof A.isSignedIn === 'function' && A.isSignedIn());
        var role = (signedIn && typeof A.role === 'function') ? A.role() : null;
        if (role === 'vendor') {
          if (plan === 'free') { window.location.href = '/vendor-dashboard/dashboard'; return; }
          if (window.LokaliBilling && typeof window.LokaliBilling.checkout === 'function') {
            // #110 GA4: funnel event — fires only when checkout actually starts.
            try { if (typeof window.gtag === 'function') window.gtag('event', 'begin_checkout', { plan: plan, interval: interval, source: 'pricing' }); } catch (e) {}
            btn.style.opacity = '0.6';
            btn.style.pointerEvents = 'none';
            window.LokaliBilling.checkout(plan, interval).catch(function (err) {
              btn.style.opacity = '';
              btn.style.pointerEvents = '';
              console.error('[pricingcta] checkout failed', err);
              // Server-sent messages (e.g. the pre-launch "you won't be charged
              // yet" notice) are user-facing; only network/5xx get the generic.
              var msg = err && err.message && !/^Request failed/.test(err.message)
                ? err.message
                : 'The payment page didn\u2019t open, and nothing was charged. Please try again in a minute.';
              alert(msg);
            });
            return;
          }
        }

        // Anonymous visitor chose a paid plan: stash it so lokali-billing.js can
        // resume this exact checkout right after their account is created
        // (30-min shelf life), and mark the signup as vendor-intent.
        if (plan !== 'free') {
          try {
            sessionStorage.setItem('lokali_pending_plan',
              JSON.stringify({ plan: plan, interval: interval, ts: Date.now() }));
            sessionStorage.setItem('lokali_signup_intent', 'vendor:' + Date.now()); // timestamped (#101 — intent expires)
          } catch (e) {}
        }

        var url = SIGNUP_PATH + '?plan=' + encodeURIComponent(plan);
        if (plan !== 'free') url += '&interval=' + interval;
        window.location.href = url;
      });
    });
  }

  if (document.readyState !== 'loading') {
    init();
  } else {
    document.addEventListener('DOMContentLoaded', init);
  }
})();
