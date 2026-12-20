/**
 * lokali-start.js - "Start Here": the new-business checklist at /start (2026-09-20, F).
 *
 * A public, no-account page. v3 (2026-09-20, F): WHERE comes first, one of the nine
 * live Lokali cities (Conroe, Shenandoah and Sugar Land joined 2026-10), which resolves to a county (PLACE below; a city that spans
 * counties asks which one). Then product or service (services are where the
 * licenses and certifications live), then the kind, then how you are set up,
 * build a tailored checklist that mixes the OFFICIAL steps for a small business
 * in that Texas county with the Lokali steps. Only four things vary by place:
 * the county clerk name filing, the food permit office, the SBDC and the markets.
 * All of them live in COUNTY / CITY so the re-check is one block. Progress is kept in this
 * browser only (localStorage, try/catch) so it works signed out and prints clean.
 *
 * EVERY legal fact below was read on the official page named in its `src` on
 * LAST_CHECKED. Before editing a fee, a limit or a rule, re-read that page and
 * move the date. This is general information, never legal advice, and the page
 * says so. Mounts into #lokali-start; does nothing when that element is absent.
 * Copy rules: no emoji, no em dashes, Plus Jakarta Sans set explicitly, no ink
 * surfaces. Vendor CTA = "Open your storefront", the live header's wording (the old
 * "Become a vendor" rule was revoked by F on 2026-09-20).
 */
(function () {
  'use strict';
  var mount = document.getElementById('lokali-start');
  if (!mount || mount.getAttribute('data-ready') === '1') return;
  mount.setAttribute('data-ready', '1');

  var LAST_CHECKED = 'September 20, 2026';
  var KEY = 'lokali_start_v3';
  var FONT = '"Plus Jakarta Sans",sans-serif';
  var FOUNDER_PHOTO = 'https://cdn.jsdelivr.net/gh/franchi17/lokali-webflow-scripts@12e04c64793fa945eeceed77a6aec3429a1c064d/assets/francesca-circle-2026-11.webp'; // F 2026-11-23: her note is true. New photo F 2026-11-26.

  // Every entry was opened and read on LAST_CHECKED. `t` is the link label.
  var SRC = {
    clerk: { t: 'Montgomery County Clerk, Assumed Names', u: 'https://www.mctx.org/index_clerk/public_records/assumed_names_dba/index.php' },
    clerkharris: { t: 'Harris County Clerk, Personal Records (Assumed Names)', u: 'https://www.cclerk.hctx.net/PersonalRecords.aspx' },
    clerkfb: { t: 'Fort Bend County Clerk, DBA/Assumed Name', u: 'https://www.fortbendcountytx.gov/government/departments/county-clerk/dba-assumed-name' },
    clerkwaller: { t: 'Waller County Clerk, Assumed Name', u: 'https://www.co.waller.tx.us/page/CC.AssumedName' },
    sos: { t: 'Texas Secretary of State, Form 205 instructions', u: 'https://www.sos.state.tx.us/corp/instructions/205.shtml' },
    irs: { t: 'IRS, Get an employer identification number', u: 'https://www.irs.gov/businesses/small-businesses-self-employed/get-an-employer-identification-number' },
    tax: { t: 'Texas Comptroller, Sales tax permit', u: 'https://comptroller.texas.gov/taxes/sales/faq/permit.php' },
    taxsvc: { t: 'Texas Comptroller, Taxable services', u: 'https://comptroller.texas.gov/taxes/publications/96-259.php' },
    dshs: { t: 'Texas Department of State Health Services, Cottage food production', u: 'https://www.dshs.texas.gov/retail-food-establishments/texas-cottage-food-production' },
    dshsfood: { t: 'Texas Department of State Health Services, Retail food permits', u: 'https://www.dshs.texas.gov/retail-food-establishments/permitting-information-retail-food-establishments' },
    mcfood: { t: 'Montgomery County Environmental Health, Consumer health and food', u: 'https://www.mctx.org/departments/departments_d_-_f/environmental_health/consumer_health_and_food.php' },
    hcphfood: { t: 'Harris County Public Health, Food Safety Program', u: 'https://publichealth.harriscountytx.gov/Divisions-Offices/Divisions/Environmental-Public-Health/Food-Safety-Program' },
    houfood: { t: 'Houston Health Department, Food permits', u: 'https://www.houstonhealth.org/services/permits/food-permits' },
    fbfood: { t: 'Fort Bend County Environmental Health, Food establishments', u: 'https://www.fortbendcountytx.gov/government/departments/health-and-human-services/environmental-health/food-establishments' },
    fbarea: { t: 'Fort Bend County Environmental Health, Service area', u: 'https://www.fortbendcountytx.gov/government/departments/health-and-human-services/environmental-health/service-area' },
    tdlr: { t: 'Texas Department of Licensing and Regulation, full list of licenses', u: 'https://www.tdlr.texas.gov/licenses.htm' },
    tsbpe: { t: 'Texas State Board of Plumbing Examiners', u: 'https://tsbpe.texas.gov/' },
    ccr: { t: 'Texas Health and Human Services, Become a child care provider', u: 'https://www.hhs.texas.gov/providers/child-care-regulation/become-a-provider' },
    guide: { t: 'Office of the Governor, Texas Business Licenses and Permits Guide (PDF)', u: 'https://gov.texas.gov/uploads/files/business/Texas_Licenses_Permits_Guide.pdf' },
    permits: { t: 'Office of the Governor, Texas Business Permit Office', u: 'https://gov.texas.gov/business/page/business-permits-office' },
    sbalic: { t: 'U.S. Small Business Administration, Apply for licenses and permits', u: 'https://www.sba.gov/business-guide/launch-your-business/apply-licenses-permits' },
    sbabank: { t: 'U.S. Small Business Administration, Open a business bank account', u: 'https://www.sba.gov/business-guide/launch-your-business/open-business-bank-account' },
    // Handmade vs resold products (F 2026-09-20: split them, the rules differ).
    fairs: { t: 'Texas Comptroller, Fairs, festivals, markets and shows', u: 'https://comptroller.texas.gov/taxes/publications/96-211.php' },
    cpc: { t: 'Consumer Product Safety Commission, Children\'s Product Certificate', u: 'https://www.cpsc.gov/Business--Manufacturing/Testing-Certification/Childrens-Product-Certificate' },
    smallbatch: { t: 'Consumer Product Safety Commission, Small batch manufacturers', u: 'https://www.cpsc.gov/FAQ/Small-Batch' },
    fdacos: { t: 'FDA, Small businesses and homemade cosmetics', u: 'https://www.fda.gov/cosmetics/resources-industry-cosmetics/small-businesses-homemade-cosmetics-fact-sheet' },
    ftctex: { t: 'Federal Trade Commission, Clothing and textile labels', u: 'https://www.ftc.gov/business-guidance/resources/threading-your-way-through-labeling-requirements-under-textile-wool-acts' },
    sbains: { t: 'U.S. Small Business Administration, Get business insurance', u: 'https://www.sba.gov/business-guide/launch-your-business/get-business-insurance' }
  };

  // Free help, shown under every checklist. Same rule: opened and read on LAST_CHECKED.
  var HELP = [
    { t: 'SBA: 10 steps to start your business', d: 'The federal government\'s own walk-through, from market research to insurance.', u: 'https://www.sba.gov/business-guide/10-steps-start-your-business' },
    null, // the local SBDC, filled per place by help()
    { t: 'SCORE mentors', d: 'Volunteer mentors who have run businesses themselves. An SBA partner.', u: 'https://www.score.org/find-mentor' },
    { t: 'Texas Small Business Resource Portal', d: 'Five short questions, then a list of state and local resources from the Governor\'s office.', u: 'https://gov.texas.gov/business/page/small-business-portal' }
  ];

  // ---- place (v3). Each county fact was read on its official page on LAST_CHECKED. ----
  // dba = the sentence after "File an Assumed Name Certificate with the ...".
  // food = who permits catering / food service. sbdc = the free advising center.
  var MOBILE = ' Food trucks and other mobile vendors moved to the Texas Department of State Health Services on July 1, 2026.';
  var CITYHALL = ' Inside any other city\'s limits, ask your city hall first, since some cities run their own.';
  var COUNTY = {
    montgomery: {
      t: 'Montgomery County',
      dba: 'Montgomery County Clerk. It costs $22.50 for one owner, plus $0.50 for each extra owner, and you sign it in front of a notary.', dbasrc: ['clerk'],
      food: 'In Montgomery County, food establishments and temporary event booths are permitted by County Environmental Health.' + MOBILE, foodsrc: ['mcfood', 'dshsfood'],
      sbdc: { t: 'Small Business Development Center at The Woodlands', d: 'One-on-one business advising for Montgomery County, run by Sam Houston State University with SBA funding.', u: 'https://www.sbdc.uh.edu/sbdc/Sam_Houston_State_University_SBDC_at_The_Woodlands.asp' }
    },
    harris: {
      t: 'Harris County',
      dba: 'Harris County Clerk. It costs $24 for one owner if your form is already notarized, or $25 plus a $1 witnessing fee if you sign at the clerk\'s office with your ID. Each extra owner adds $0.50. You can file by mail or at any clerk location, and the filing is good for up to ten years.', dbasrc: ['clerkharris'],
      food: 'Harris County Public Health permits food businesses in the unincorporated parts of the county and in 23 cities that have no health department of their own. The City of Houston runs its own, the Houston Health Department. Not sure which you are in? Ask your city hall first.' + MOBILE, foodsrc: ['hcphfood', 'houfood', 'dshsfood'],
      sbdc: { t: 'Houston Center Small Business Development Center', d: 'One-on-one business advising for Central and North Harris County, part of the University of Houston network, with SBA funding.', u: 'https://www.sbdc.uh.edu/sbdc/Houston_Center_SBDC.asp' }
    },
    fortbend: {
      t: 'Fort Bend County',
      dba: 'Fort Bend County Clerk. It costs $14 for one owner if your form is already notarized, plus $0.50 for each extra owner, or $15 plus $1.50 for each extra owner if the clerk notarizes it for you. The filing is good for up to ten years.', dbasrc: ['clerkfb'],
      food: 'Fort Bend County Environmental Health permits food businesses in the unincorporated parts of the county.' + CITYHALL + MOBILE, foodsrc: ['fbfood', 'fbarea', 'dshsfood'],
      sbdc: { t: 'Fort Bend County Small Business Development Center', d: 'One-on-one business advising for Fort Bend County, part of the University of Houston network, with SBA funding.', u: 'https://www.sbdc.uh.edu/sbdc/Fort_Bend_County_SBDC.asp' }
    },
    waller: {
      t: 'Waller County',
      dba: 'Waller County Clerk. It costs $12.50 including one signature, plus $0.50 for each extra signature. Sign it in front of a notary or in front of a clerk at the office, then file in person or by mail.', dbasrc: ['clerkwaller'],
      food: 'Where no city or county office permits food businesses, the Texas Department of State Health Services does. Waller County does not list a food permit of its own, so ask your city hall first, then start with the state.' + MOBILE, foodsrc: ['dshsfood'],
      sbdc: { t: 'Prairie View A&M University Small Business Development Center', d: 'One-on-one business advising for Waller and Grimes counties, part of the University of Houston network, with SBA funding.', u: 'https://www.sbdc.uh.edu/sbdc/Prairie_View_AM_University_SBDC.asp' }
    }
  };
  // counties[0] is the default; more than one shows the county question. Katy has no
  // default (def: false): the city itself sits in three counties.
  var WOODLANDS_MARKETS = 'The Woodlands Farmers Market at Grogan\'s Mill, the Farmer\'s Market on Tamina, Gosling Sunday Market and Rayford Sunday Market';
  var CITY = [
    { k: 'woodlands', t: 'The Woodlands', counties: ['montgomery', 'harris'], markets: WOODLANDS_MARKETS },
    { k: 'woodforest', t: 'Woodforest', counties: ['montgomery'], markets: WOODLANDS_MARKETS },
    { k: 'houston', t: 'Houston', counties: ['harris', 'fortbend', 'montgomery'], markets: 'Urban Harvest Farmers Market, Heights Mercantile Farmers Market and the East End Farmers Market on Navigation' },
    { k: 'spring', t: 'Spring', counties: ['harris', 'montgomery'], markets: 'Old Town Spring Farmers Market, Gosling Sunday Market and Rayford Sunday Market' },
    { k: 'tomball', t: 'Tomball', counties: ['harris', 'montgomery'], markets: 'Tomball Farmers Market, which runs every Saturday' },
    { k: 'katy', t: 'Katy', counties: ['harris', 'fortbend', 'waller'], def: false, markets: 'Old Katy Farmers Market, the Farmers Market on Grand Parkway and the Sunday market at LaCenterra' },
    // 2026-10-16: the three communities opened in October. Shenandoah sits inside The Woodlands' market
    // circuit; Conroe and Sugar Land each have a Saturday market of their own (read on their organizers'
    // pages 2026-10-16: mainstreetmarketctx.com, imperialfarmersmarket.com).
    { k: 'shenandoah', t: 'Shenandoah', counties: ['montgomery'], markets: WOODLANDS_MARKETS },
    { k: 'conroe', t: 'Conroe', counties: ['montgomery'], markets: 'Main Street Market in downtown Conroe, which runs every Saturday, and the Isaac Conroe Farmers Market on first Thursdays' },
    { k: 'sugarland', t: 'Sugar Land', counties: ['fortbend'], markets: 'the Farmers Market at Imperial Park, which runs every Saturday' }
  ];
  function cityOf(k) { for (var i = 0; i < CITY.length; i++) if (CITY[i].k === k) return CITY[i]; return null; }
  function countyChips(c) { return c.counties.map(function (k) { return { k: k, t: COUNTY[k].t }; }); }
  // Houston city limits cross county lines, and so does the Houston Health Department.
  function foodFor(st) {
    var C = COUNTY[st.county];
    if (st.city === 'houston') return { d: 'Inside Houston city limits, food businesses are permitted by the Houston Health Department, which also inspects caterers and temporary event booths. A Houston mailing address outside the city limits falls to your county instead.' + MOBILE, src: ['houfood'].concat(C.foodsrc.filter(function (k) { return k !== 'houfood'; })) };
    if (st.city === 'katy' && st.county !== 'waller') return { d: 'Katy sits in three counties, so the office depends on your address. Inside Katy city limits, start with the City of Katy. Outside them, in ' + C.t + ': ' + C.food, src: C.foodsrc };
    return { d: C.food, src: C.foodsrc };
  }
  // The Houston Center serves Central and North Harris, so west Harris (Katy) gets the finder.
  function sbdcFor(st) {
    if (st.city === 'katy' && st.county === 'harris') return { t: 'Find your Small Business Development Center', d: 'One-on-one business advising with SBA funding. The University of Houston network lists every center around Katy, including Houston, Fort Bend County and Prairie View A&M.', u: 'https://www.sbdc.uh.edu/sbdc/Find_Your_SBDC.asp' };
    return COUNTY[st.county].sbdc;
  }
  // Local pros (F 2026-12-20): Lokali vendors who help new businesses. Every one was a live
  // storefront when added (approved, active, not closed); drop a line if a storefront closes.
  var PROS = [
    { s: 'laso-business-consulting', t: 'Laso Business Consulting', d: 'Business plans with market research and realistic financial projections.' },
    { s: 'narya-law', t: 'Narya Law', d: 'Checks whether your business name is free and registers your trademark.' },
    { s: 'prairie-view-am-extension', t: 'Prairie View A&M Extension', d: 'The free B.I.D. Academy, nine sessions on planning, marketing and bookkeeping.' },
    { s: 'business-logix-llc', t: 'Business Logix', d: 'Operations consulting and training as your team grows.' },
    { s: 'nolasko-insurance-advisors', t: 'Nolasko Insurance Advisors', d: 'Insurance built around your business.' },
    { s: 'sceptyr', t: 'Sceptyr', d: 'Business insurance and risk planning.' },
    { s: 'a7-business-plaza', t: 'A7 Business Plaza', d: 'Office suites, virtual offices and meeting rooms in The Woodlands area.' },
    { s: 'rowdy-digital', t: 'Rowdy Digital', d: 'Squarespace websites and SEO.' },
    { s: 'the-moco-list', t: 'The MoCo List', d: 'Social media and newsletter features to reach Montgomery County locals.' },
    { s: 'the-woodlands-content-studio', t: 'The Woodlands Content Studio', d: 'Podcasts, video and branded content.' }
  ];
  function pros() {
    return '<div class="lkst-card lkst-pros"><div class="lkst-head"><h2>Local pros who help new businesses</h2></div>' +
      '<p class="lkst-hint">You don\u2019t have to figure it all out alone. These Lokali vendors help new businesses get set up and get found.</p>' +
      '<div class="lkst-prosgrid">' + PROS.map(function (p) {
        return '<div class="lkst-help"><a href="/' + p.s + '">' + esc(p.t) + '</a><p>' + esc(p.d) + '</p></div>';
      }).join('') + '</div>' +
      '<p class="lkst-more"><a href="/the-market?category=business">See all Business Services on The Market.</a></p></div>';
  }
  function help(st) { return HELP.map(function (h) { return h || sbdcFor(st); }); }

  var KIND = [
    { k: 'product', t: 'A product' },
    { k: 'service', t: 'A service' },
    { k: 'both', t: 'Both' }
  ];
  var PRODUCT = [
    { k: 'food', t: 'Food I make at home' },
    { k: 'handmade', t: 'Handmade goods I make' },
    { k: 'resale', t: 'Other products I buy and resell' }
  ];
  var SERVICE = [
    { k: 'care', t: 'Beauty, wellness or personal care' },
    { k: 'trade', t: 'Home repair or a skilled trade' },
    { k: 'foodsvc', t: 'Catering or food service' },
    { k: 'kids', t: 'Child care, tutoring or classes' },
    { k: 'pro', t: 'Professional, creative or something else' }
  ];
  var SETUP = [
    { k: 'sole', t: 'Just me, under a business name' },
    { k: 'llc', t: 'An LLC' },
    { k: 'unsure', t: 'Not sure yet' }
  ];

  var NO_GENERAL = ' Texas has no general state business license, so what you need depends on the work you do.';
  var LICENSE = {
    care: { d: 'Most hands-on personal care needs a Texas license before you take a paying client. Barbering and cosmetology (hair, nails, skin, lashes), massage therapy and laser hair removal are all licensed by the Texas Department of Licensing and Regulation. Dietitians and athletic trainers are too.' + NO_GENERAL, src: ['tdlr', 'guide'] },
    trade: { d: 'Electricians and air conditioning contractors are licensed by the Texas Department of Licensing and Regulation, and plumbers by the Texas State Board of Plumbing Examiners. Look your trade up before you take a paying job, and ask your city whether the job itself needs a permit.' + NO_GENERAL, src: ['tdlr', 'tsbpe', 'guide'] },
    kids: { d: 'Caring for children, including in your own home, is regulated by Texas Health and Human Services, which sets out the steps to become a provider. Other teaching and coaching work varies, so look yours up in the state guide.' + NO_GENERAL, src: ['ccr', 'guide'] },
    pro: { d: 'Many professions are licensed by their own state board, for example real estate, accounting and pest control. The state guide lists every license by occupation, and the Texas Business Permit Office will help you work out which ones apply to you.' + NO_GENERAL, src: ['guide', 'permits', 'tdlr'] }
  };

  function steps(st) {
    var out = [];
    var product = st.kind === 'product' || st.kind === 'both';
    var service = st.kind === 'service' || st.kind === 'both';
    var setup = st.setup;
    if (setup === 'llc') {
      out.push({ id: 'llc', t: 'Form your LLC', d: 'File a Certificate of Formation (Form 205) with the Texas Secretary of State. The filing fee is $300, plus 2.7% if you pay by card. An LLC that trades under a different name registers that name with the Secretary of State, not the county.', src: ['sos'] });
    } else {
      out.push({ id: 'dba', t: 'Register your business name', d: 'Doing business under any name other than your own? File an Assumed Name Certificate with the ' + COUNTY[st.county].dba + (setup === 'unsure' ? ' Most people start this way. An LLC costs $300 to form and is worth asking an SBDC advisor about as you grow (see Free help below).' : ''), src: COUNTY[st.county].dbasrc });
    }
    out.push({ id: 'ein', t: 'Get a tax ID number if you need one', d: 'An EIN is free and the IRS issues it online right away. You need one to hire employees or to run a partnership or corporation. As a sole owner it is optional, and it lets you hand clients an EIN instead of your Social Security number. The IRS never charges for it, so skip any site that does.', src: ['irs'] });

    if (service && st.service === 'foodsvc') {
      var F = foodFor(st);
      out.push({ id: 'foodpermit', t: 'Get your food permit before you serve', d: 'Catering and other food service is not covered by the home kitchen rules. ' + F.d, src: F.src });
      out.push({ id: 'handler', t: 'Take a food handler course', d: 'Food safety training is part of every food permit. Ask the office that issues yours whether you also need a Certified Food Manager.', src: ['dshsfood'] });
    } else if (service) {
      var L = LICENSE[st.service];
      out.push({ id: 'lic', t: 'Check the license or certification your work needs', d: L.d, src: L.src });
    }
    if (service) {
      out.push({ id: 'taxsvc', t: 'Check whether your service is taxable', d: 'Texas taxes some services and not others. Taxable ones include landscaping, pest control and janitorial work, repairs to personal property, and security services. If yours is on the list, apply for a sales tax permit from the Texas Comptroller. There is no fee to apply.', src: ['taxsvc', 'tax'] });
    }
    if (product) {
      out.push({ id: 'tax', t: 'Apply for a Texas sales tax permit', d: 'You need one if you sell taxable items in Texas. Apply with the Texas Comptroller. There is no fee to apply.', src: ['tax'] });
    }
    if (product && st.product === 'handmade') {
      out.push({ id: 'madesafe', t: 'Check the rules for what you make', d: 'Most handmade goods need no license, and a few kinds carry federal rules. Anything made mainly for children 12 or younger needs a Children\'s Product Certificate, and very small makers can register with the Consumer Product Safety Commission as a small batch manufacturer, which eases some of the testing. Lotions, balms and other cosmetics need no approval before you sell them, but you are responsible for their safety and the label must show your business name and street address. Clothing and other textiles need a label with the fiber content, the country of origin and who made it.', src: ['cpc', 'smallbatch', 'fdacos', 'ftctex'] });
    }
    if (product && st.product === 'resale') {
      out.push({ id: 'resale', t: 'Buy your inventory tax free', d: 'With a sales tax permit you can buy the items you resell without paying sales tax on them. Give your supplier a completed Texas resale certificate, Form 01-339. You then collect sales tax from your own customers when you sell. The same Comptroller guide covers selling at fairs, markets and shows.', src: ['fairs'] });
    }
    if (product && st.product === 'food') {
      out.push({ id: 'handler', t: 'Take a food handler course', d: 'Anyone who runs a home food business in Texas must complete a basic food safety course for food handlers. A Food Manager Certification counts too.', src: ['dshs'] });
      out.push({ id: 'label', t: 'Label every product', d: 'Each label needs your business name, your address or a state registration number in its place, the product name, allergens, and this statement: "This product was produced in a private residence that is not subject to governmental licensing or inspection." Registering with the state lets you keep your home address off the label.', src: ['dshs'] });
      out.push({ id: 'limits', t: 'Know what the home kitchen rules allow', d: 'You can sell up to $150,000 a year from a home kitchen, at farmers markets, farm stands, retail stores and online. Not allowed: meat, poultry, seafood, ice products, low-acid canned goods, CBD or THC products, and raw milk. Foods that need refrigeration require state registration and the date the food was made.', src: ['dshs'] });
    }
    out.push({ id: 'bank', t: 'Keep business money separate', d: 'Not a legal requirement for a sole owner, and the SBA recommends it for everyone: a business bank account keeps your records clean at tax time. Think about insurance too. General liability is the usual starting point, and some venues and markets ask for proof of it.', src: ['sbabank', 'sbains'] });

    var seen = {};
    out = out.filter(function (s) { if (seen[s.id]) return false; seen[s.id] = 1; return true; });

    out.push({ id: 'lokali', lokali: true, t: 'Create your free Lokali account', d: 'Open your storefront and it is up in about ten minutes: photos, what you offer, how to reach you, and your own QR code and review link, so the first customers you meet can find you again.', cta: { t: 'Open your storefront', u: '/sign-up' } });
    if (product) {
      out.push({ id: 'market', t: 'Find your first market', d: 'Local options include ' + cityOf(st.city).markets + '. Check each market\'s site for how to apply, and ask what permits and insurance they want to see.' });
    }
    out.push({ id: 'ask', lokali: true, t: 'Ask your first customers for a review', d: 'One or two reviews change how a stranger reads your storefront. Your Lokali dashboard has a review link and QR code made for handing to customers you meet in person.' });
    return out;
  }

  // ---- state (this browser only) ----
  var state = { city: null, county: null, kind: null, product: null, service: null, setup: null, done: {} };
  try {
    // v2 had no place question; its answers and ticks carry over and only the city is asked.
    var raw = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem('lokali_start_v2') || 'null');
    if (raw && typeof raw === 'object') {
      var rc = cityOf(raw.city);
      if (rc) { state.city = rc.k; state.county = (rc.counties.indexOf(raw.county) !== -1) ? raw.county : (rc.def === false ? null : rc.counties[0]); }
      state.kind = raw.kind || null; state.product = (raw.product && raw.product !== 'goods') ? raw.product : null; // 'goods' was split 2026-09-20
      state.service = raw.service || null; state.setup = raw.setup || null;
      state.done = (raw.done && typeof raw.done === 'object') ? raw.done : {};
    }
  } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  function isReady() {
    if (!state.city || !state.county || !state.kind || !state.setup) return false;
    if (state.kind !== 'service' && !state.product) return false;
    if (state.kind !== 'product' && !state.service) return false;
    return true;
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[<>&"]/g, function (c) { return { '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]; }); }

  function css() {
    if (document.getElementById('lkst-css')) return;
    var s = document.createElement('style'); s.id = 'lkst-css';
    // v4 (F 2026-11-23 'Start here: yes', site consistency mockup): GREEN does every job
    // here (brand guide family: ground #E0F5EB, words + buttons #17634A), never violet and
    // never mint beside prices. A green top with a 3-step tracker, the first question beside
    // a peek at the checklist, F's own note with her photo, a deep green ending band.
    s.textContent = [
      '.lkst{font-family:' + FONT + ';color:#45415A;background:#fff;padding:0 0 0;}',
      '.lkst *{box-sizing:border-box;font-family:' + FONT + ';}',
      '.lkst-top{background:#E0F5EB;padding:56px 0 40px;}',
      '.lkst-in{max-width:1040px;margin:0 auto;padding:0 24px;}',
      '.lkst-wrap{max-width:1040px;margin:0 auto;padding:36px 24px 56px;display:flex;flex-direction:column;gap:22px;}',
      '.lkst-eyebrow{font-size:12px;font-weight:700;letter-spacing:.2em;text-transform:uppercase;color:#17634A;}',
      '.lkst h1{font-size:46px;line-height:1.08;font-weight:800;letter-spacing:-.03em;color:#45415A;margin:10px 0 14px;max-width:21ch;text-wrap:balance;}',
      '.lkst h1 em{font-style:normal;color:#17634A;}',
      '.lkst-lede{font-size:17px;line-height:1.65;color:#4A4761;margin:0;max-width:64ch;}',
      '.lkst-steps{display:flex;gap:0;margin:28px 0 0;padding:0;list-style:none;max-width:620px;}',
      '.lkst-steps li{flex:1;position:relative;font-size:13.5px;font-weight:700;color:#4A4761;padding-top:40px;}',
      '.lkst-steps li::after{content:"";position:absolute;top:15px;left:32px;right:0;height:2px;background:#BFE3D0;}',
      '.lkst-steps li:last-child::after{display:none;}',
      '.lkst-steps b{position:absolute;top:0;left:0;width:32px;height:32px;border-radius:50%;background:#fff;color:#17634A;box-shadow:inset 0 0 0 2px #BFE3D0;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;}',
      '.lkst-steps li.on b{background:#17634A;color:#fff;box-shadow:none;}',
      '.lkst-steps li.done b{background:#BFE3D0;color:#17634A;box-shadow:none;}',
      '.lkst-topgrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,.95fr);gap:40px;align-items:center;}',
      '.lkst-topgrid h1{font-size:40px;}',
      '.lkst-first{border:0;box-shadow:0 18px 40px -28px rgba(23,99,74,.55);}',
      '.lkst-wrap{max-width:820px;}',
      '.lkst-qs:empty{display:none;}',
      '@media(max-width:860px){.lkst-topgrid{grid-template-columns:minmax(0,1fr);gap:24px;}}',
      '.lkst-two{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:28px;align-items:start;}',
      '.lkst-qs{display:flex;flex-direction:column;gap:18px;min-width:0;}',
      '.lkst-card{background:#fff;border:1.5px solid #CDEBDB;border-radius:20px;padding:22px;}',
      '.lkst-q{font-size:18px;font-weight:800;letter-spacing:-.01em;color:#45415A;margin:0 0 8px;}',
      '.lkst-chips{display:flex;flex-wrap:wrap;gap:8px;}',
      '.lkst-chip{font-size:14px;font-weight:700;min-height:44px;padding:10px 16px;border-radius:999px;border:0;background:#EAF7F0;color:#17634A;cursor:pointer;}',
      '.lkst-chip:hover{background:#DDF1E7;}',
      '.lkst-chip[aria-pressed="true"]{background:#17634A;color:#fff;}',
      '.lkst-chip:focus-visible,.lkst-btn:focus-visible,.lkst-step input:focus-visible,.lkst a:focus-visible{outline:3px solid #8FD0B0;outline-offset:2px;}',
      '.lkst-peek{background:#F4FBF7;border-radius:20px;padding:22px;}',
      '.lkst-peek h3{margin:0 0 10px;font-size:12px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:#17634A;}',
      '.lkst-pk{display:grid;grid-template-columns:20px minmax(0,1fr) auto;gap:10px;align-items:start;padding:11px 0;border-bottom:1px solid #DDEFE5;font-size:14.5px;color:#45415A;}',
      '.lkst-pk:last-child{border-bottom:0;}',
      '.lkst-pk i{width:18px;height:18px;border-radius:5px;border:2px solid #9ACFB4;display:block;margin-top:2px;}',
      '.lkst-pk small{display:block;color:#6E6A85;font-size:12.5px;margin-top:1px;}',
      '.lkst-pk em{font-style:normal;font-size:12px;font-weight:800;color:#17634A;background:#fff;border:1px solid #CFEBDC;border-radius:999px;padding:3px 9px;white-space:nowrap;}',
      '.lkst-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;}',
      '.lkst-head h2{font-size:22px;font-weight:800;letter-spacing:-.01em;margin:0;color:#45415A;}',
      '.lkst-count{font-size:13px;font-weight:700;color:#17634A;background:#E0F5EB;border-radius:999px;padding:5px 12px;font-variant-numeric:tabular-nums;}',
      '.lkst-bar{height:8px;border-radius:999px;background:#DDEFE5;overflow:hidden;margin:12px 0 4px;}',
      '.lkst-bar i{display:block;height:100%;background:#17634A;border-radius:999px;transition:width .25s;}',
      '.lkst-step{display:flex;gap:14px;align-items:flex-start;padding:16px 0;border-top:1px solid #E6F2EC;}',
      '.lkst-step:first-of-type{border-top:0;}',
      '.lkst-step.lk{background:#F4FBF7;border-radius:14px;padding:16px;border-top:0;margin:8px 0;}',
      '.lkst-step input{width:22px;height:22px;margin:2px 0 0;accent-color:#17634A;flex:none;cursor:pointer;}',
      '.lkst-step label{font-size:16px;font-weight:700;line-height:1.35;cursor:pointer;display:block;color:#45415A;}',
      '.lkst-step.done label{color:#6E6A85;text-decoration:line-through;}',
      '.lkst-step p{font-size:14.5px;line-height:1.6;color:#4A4761;margin:6px 0 0;}',
      '.lkst-hint{font-size:14px;line-height:1.55;color:#6E6A85;margin:0 0 14px;}',
      '.lkst-help{padding:14px 0;border-top:1px solid #E6F2EC;}',
      '.lkst-help:first-of-type{border-top:0;}',
      '.lkst-help a{font-size:15.5px;font-weight:700;color:#17634A;text-decoration:none;}',
      '.lkst-help a:hover{text-decoration:underline;}',
      '.lkst-help p{font-size:14.5px;line-height:1.6;color:#4A4761;margin:4px 0 0;}',
      '.lkst-src{display:block;width:fit-content;margin-top:8px;font-size:13px;font-weight:600;color:#17634A;text-decoration:none;}',
      '.lkst-src:hover{text-decoration:underline;}',
      '.lkst-btn{display:inline-block;margin-top:12px;font-size:14px;font-weight:700;min-height:44px;line-height:22px;padding:11px 20px;border-radius:999px;border:0;background:#17634A;color:#fff;text-decoration:none;cursor:pointer;}',
      '.lkst-btn:hover{background:#114F3B;color:#fff;}',
      '.lkst-btn.ghost{background:#fff;color:#17634A;border:1.5px solid #17634A;margin-top:0;}',
      '.lkst-btn.ghost:hover{background:#E0F5EB;}',
      '.lkst-prosgrid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:32px;}',
      '@media(max-width:767px){.lkst-prosgrid{grid-template-columns:minmax(0,1fr);}}',
      '.lkst-prosgrid .lkst-help{border-top:1px solid #E6F2EC;}',
      '.lkst-more{margin:14px 0 0;padding-top:14px;border-top:1px solid #E6F2EC;font-size:14.5px;}',
      '.lkst-more a{font-weight:700;color:#17634A;text-decoration:none;}',
      '.lkst-more a:hover{text-decoration:underline;}',
      '.lkst-fine{font-size:13px;line-height:1.65;color:#6E6A85;margin:0;}',
      '.lkst-fine a{color:#17634A;font-weight:600;text-decoration:none;}',
      '.lkst-note{display:grid;grid-template-columns:96px minmax(0,1fr);gap:22px;align-items:center;border:1.5px solid #CDEBDB;border-radius:22px;padding:24px 28px;background:#fff;}',
      '.lkst-note img{width:96px;height:96px;border-radius:50%;object-fit:cover;box-shadow:0 0 0 4px #E0F5EB;}',
      '.lkst-note p{margin:0;font-size:17px;line-height:1.6;color:#45415A;}',
      '.lkst-note b{display:block;margin-top:8px;font-size:14px;font-weight:700;color:#17634A;}',
      '.lkst-end{background:#17634A;color:#fff;text-align:center;padding:48px 40px;border-radius:26px;max-width:1160px;width:calc(100% - 48px);margin:0 auto 64px;box-sizing:border-box;}', // closing band = rounded card like Pricing (F 2026-11-25 'Yes, as drawn')
      '@media(max-width:767px){.lkst-end{width:calc(100% - 32px);border-radius:20px;padding:36px 20px;margin-bottom:48px;}.lkst-end h2{font-size:30px;}}',
      '.lkst-end h2{margin:0;font-size:38px;line-height:1.12;font-weight:800;letter-spacing:-.025em;color:#fff;text-wrap:balance;}',
      '.lkst-end p{margin:12px auto 22px;font-size:17px;line-height:1.6;color:#E0F5EB;max-width:52ch;}',
      '.lkst-end a{display:inline-block;background:#fff;color:#17634A;font-size:15.5px;font-weight:700;padding:15px 28px;border-radius:999px;text-decoration:none;}',
      '.lkst-end a:hover{background:#E0F5EB;color:#17634A;}',
      '.lkst-end a:focus-visible{outline:3px solid #fff;outline-offset:3px;}',
      '@media(max-width:860px){.lkst-two{grid-template-columns:minmax(0,1fr);}}',
      '@media(max-width:600px){.lkst-top{padding:36px 0 30px;}.lkst-in,.lkst-wrap{padding-left:16px;padding-right:16px;}.lkst h1{font-size:30px;}.lkst-lede{font-size:16px;}.lkst-card,.lkst-peek{padding:18px;}.lkst-steps li{font-size:12px;}.lkst-note{grid-template-columns:64px minmax(0,1fr);gap:16px;padding:20px;}.lkst-note img{width:64px;height:64px;}.lkst-note p{font-size:15.5px;}.lkst-end{padding:44px 20px;}.lkst-end h2{font-size:27px;}}',
      '@media (prefers-reduced-motion:reduce){.lkst-bar i{transition:none;}}',
      '@media print{.lkst-top{background:#fff;padding:0;}.lkst-steps,.lkst-peek,.lkst-note,.lkst-end{display:none !important;}.lkst{background:#fff;padding:0;}.lkst-chips,.lkst-btn,.lkst-noprint{display:none !important;}.lkst-card{border:0;padding:0;}.lkst-step.lk{background:#fff;border:1px solid #DEDAEE;}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  function chips(name, label, list, cur) {
    return '<div class="lkst-chips" role="group" aria-label="' + esc(label) + '">' + list.map(function (o) {
      return '<button type="button" class="lkst-chip" data-g="' + name + '" data-k="' + o.k + '" aria-pressed="' + (cur === o.k ? 'true' : 'false') + '">' + esc(o.t) + '</button>';
    }).join('') + '</div>';
  }

  function render() {
    var ready = isReady();
    var city = cityOf(state.city);
    var placed = !!(state.city && state.county);
    var stage = ready ? 3 : (placed ? 2 : 1);
    var stp = function (n, t) { return '<li class="' + (n === stage ? 'on' : (n < stage ? 'done' : '')) + '"' + (n === stage ? ' aria-current="step"' : '') + '><b>' + n + '</b>' + t + '</li>'; };
    // v4.1 (F 2026-11-23 'each page its own top'): the first question sits IN the green top,
    // beside the headline, so the page opens as a tool. The other questions follow below.
    var html = '<div class="lkst"><div class="lkst-top"><div class="lkst-in lkst-topgrid"><div>' +
      '<h1>Starting a small business' + (city ? ' in ' + esc(city.t) : '') + '? <em>Let’s make the paperwork shorter.</em></h1>' +
      '<p class="lkst-lede">A checklist made for where you are and what you sell: the official steps, what each one costs, and where Lokali fits. It is free, and you do not need an account.</p>' +
      '<ol class="lkst-steps" aria-label="Three steps">' + stp(1, 'Where you are') + stp(2, 'What you sell') + stp(3, 'Your checklist') + '</ol>' +
      '</div>' +
      '<div class="lkst-card lkst-first"><p class="lkst-q">Where are you setting up?</p><p class="lkst-hint">These are the communities Lokali serves today. Pick the one your business will call home.</p>' + chips('city', 'Your city', CITY, state.city) + '</div>' +
      '</div></div><div class="lkst-wrap">' +
      '<div class="lkst-qs"><div class="lkst-qs">';
    if (city && city.counties.length > 1) {
      html += '<div class="lkst-card"><p class="lkst-q">Which county is your address in?</p><p class="lkst-hint">' + (city.def === false ? esc(city.t) + ' sits in three counties, and your county decides where you file your business name.' : 'Most of ' + esc(city.t) + ' is in ' + COUNTY[city.counties[0]].t + ', so we picked it for you. Change it if your address is across the line.') + ' Your county is printed on your property tax bill and your voter registration card.</p>' + chips('county', 'Your county', countyChips(city), state.county) + '</div>';
    }
    if (placed) {
      html += '<div class="lkst-card"><p class="lkst-q">Are you selling a product or a service?</p>' + chips('kind', 'Product or service', KIND, state.kind) + '</div>';
    }
    if (placed && (state.kind === 'product' || state.kind === 'both')) {
      html += '<div class="lkst-card"><p class="lkst-q">What kind of product?</p>' + chips('product', 'Kind of product', PRODUCT, state.product) + '</div>';
    }
    if (placed && (state.kind === 'service' || state.kind === 'both')) {
      html += '<div class="lkst-card"><p class="lkst-q">What kind of service?</p><p class="lkst-hint">Services are where licenses and certifications come in, so this one shapes your list the most.</p>' + chips('service', 'Kind of service', SERVICE, state.service) + '</div>';
    }
    if (placed && state.kind) {
      html += '<div class="lkst-card"><p class="lkst-q">How are you setting up?</p>' + chips('setup', 'Business setup', SETUP, state.setup) + '</div>';
    }

    html += '</div>';
    if (!ready) {
      // A peek at the checklist (every item and cost is a real step in steps() below).
      html += '<aside class="lkst-peek lkst-noprint" aria-label="A peek at your checklist"><h3>A peek at your checklist</h3>' +
        '<div class="lkst-pk"><i></i><span>Register your business name<small>With your county clerk</small></span><em>Fee varies</em></div>' +
        '<div class="lkst-pk"><i></i><span>Get a tax ID if you need one<small>From the IRS</small></span><em>Free</em></div>' +
        '<div class="lkst-pk"><i></i><span>Sales tax permit<small>If you sell taxable items</small></span><em>Free to apply</em></div>' +
        '<div class="lkst-pk"><i></i><span>Open your Lokali storefront<small>So neighbors can find you</small></span><em>Start free</em></div>' +
        '</aside>';
    }
    html += '</div>';
    if (ready) {
      var list = steps(state);
      var n = list.filter(function (s) { return state.done[s.id]; }).length;
      var pct = Math.round(n / list.length * 100);
      html += '<div class="lkst-card" id="lkst-list"><div class="lkst-head"><h2>Your checklist for ' + esc(city.t) + ', ' + COUNTY[state.county].t + '</h2><span class="lkst-count">' + n + ' of ' + list.length + ' done</span></div>' +
        '<div class="lkst-bar" role="img" aria-label="' + n + ' of ' + list.length + ' steps done"><i style="width:' + pct + '%"></i></div>' +
        list.map(function (s) {
          var on = !!state.done[s.id];
          var src = (s.src || []).map(function (k) {
            return '<a class="lkst-src" href="' + SRC[k].u + '" target="_blank" rel="noopener">Official source: ' + esc(SRC[k].t) + '</a>';
          }).join('');
          var cta = s.cta ? '<div class="lkst-noprint"><a class="lkst-btn" href="' + s.cta.u + '">' + esc(s.cta.t) + '</a></div>' : '';
          return '<div class="lkst-step' + (s.lokali ? ' lk' : '') + (on ? ' done' : '') + '">' +
            '<input type="checkbox" id="lkst-c-' + s.id + '" data-step="' + s.id + '"' + (on ? ' checked' : '') + '>' +
            '<div><label for="lkst-c-' + s.id + '">' + esc(s.t) + '</label><p>' + esc(s.d) + '</p>' + src + cta + '</div></div>';
        }).join('') +
        '</div>' +
        '<div class="lkst-noprint"><button type="button" class="lkst-btn ghost" data-act="print">Print this checklist</button></div>' +
        pros() +
        '<div class="lkst-card"><div class="lkst-head"><h2>Free help, from people who do this every day</h2></div>' +
        '<p class="lkst-hint">None of these charge you, and none of them are Lokali.</p>' +
        help(state).map(function (h) {
          return '<div class="lkst-help"><a href="' + h.u + '" target="_blank" rel="noopener">' + esc(h.t) + '</a><p>' + esc(h.d) + '</p></div>';
        }).join('') + '</div>' +
        '';
    }

    if (!ready) html += pros(); // with a checklist it sits right under it (F 2026-12-20)
    html += '<p class="lkst-fine">This is general information, not legal advice. Fees and rules change, so follow the official source on each step. Every fact here was checked against its official page on ' + LAST_CHECKED + '. County and city steps follow the place you picked, and the state and federal steps are the same everywhere in Texas. Your progress is saved in this browser only. Spotted something out of date? <a href="/contact-us">Tell us</a>.</p>' +
      '<div class="lkst-note"><img src="' + FOUNDER_PHOTO + '" alt="Francesca, founder of Lokali" width="96" height="96" loading="lazy"><div><p>\u201cI run a little business on the side too, so I\u2019ve stood in these lines. This is the list I wish someone had handed me, minus the afternoon at the county office.\u201d</p><b>Francesca, founder of Lokali</b></div></div>' +
      '</div>' +
      '<div class="lkst-end lkst-noprint"><h2>Paperwork done? Your neighbors are next.</h2><p>Open a storefront in minutes, so the people nearby can find you.</p><a href="/sign-up">Open my storefront</a></div>' +
      '</div>';
    mount.innerHTML = html;
    // Usage (lokali-guide-usage.js, patch_guide_events.sql): announce a built checklist.
    // The answers come from the closed lists above, never from anything typed. The
    // global covers a returning visitor whose saved answers render before the
    // deferred usage script has attached its listener.
    if (ready) {
      var detail = { kind: state.kind, product: (state.kind !== 'service' && state.product) || '-', service: (state.kind !== 'product' && state.service) || '-', setup: state.setup };
      window.__lokStartReady = detail;
      try { window.dispatchEvent(new CustomEvent('lokali:start-ready', { detail: detail })); } catch (e) {}
    }
  }

  mount.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-g],[data-act]') : null;
    if (!t) return;
    if (t.getAttribute('data-act') === 'print') { window.print(); return; }
    var g = t.getAttribute('data-g'), k = t.getAttribute('data-k');
    var first = !isReady();
    state[g] = k;
    if (g === 'city') { var c = cityOf(k); state.county = (c.def === false) ? null : c.counties[0]; }
    save(); render();
    var again = mount.querySelector('[data-g="' + g + '"][data-k="' + k + '"]');
    if (again) again.focus();
    if (first && isReady()) {
      var list = document.getElementById('lkst-list');
      if (list && list.scrollIntoView) {
        var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        list.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
      }
    }
  });
  mount.addEventListener('change', function (e) {
    var id = e.target && e.target.getAttribute && e.target.getAttribute('data-step');
    if (!id) return;
    if (e.target.checked) state.done[id] = 1; else delete state.done[id];
    save(); render();
    var box = document.getElementById('lkst-c-' + id);
    if (box) box.focus();
  });

  css();
  render();
})();
