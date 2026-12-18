/**
 * sd-uk-vcard.js
 * Virtual Card of the SMART Disburse UK flow (?flow=uk, TCDM-5306): the US Virtual Card pages with the
 * Canada layout of the Account Information step (Figma "⌛️ SD Versioning", page "V2.0 - Canada (VC)"
 * 16003:15092; Jira screenshots 1 and 2) and UK data. Outside the UK flow window.SDUkVCard is null, so the
 * US pages that load this file are unchanged.
 *
 *   SDUkVCard.load()                  src/data/sd-uk-virtual-card.json
 *   SDUkVCard.isBusiness(vc, state)   the payee type: what the form saved, else the context
 *                                     (sd-onboarding-context.js; demo switch `?payee=business|individual`)
 *   SDUkVCard.threeDS(state)          3DS required? `?3ds=0|1`, else the context (default required)
 *   SDUkVCard.sections(t, business, noIntro)  the Account Information groups for virtual-card.js
 *                                     (noIntro: 3DS not required, no contact info box):
 *                                     Individual = Personal Information / Residential Address / Contact Information,
 *                                     Business = Business Information / Primary Business Address / Contact Information
 *   SDUkVCard.sectionHead(id, title)  group heading with the divider under it
 *   SDUkVCard.contactInfo(t)          blue info box with the "Why is this needed?" link ([data-ukvc-why])
 *   SDUkVCard.openSecurity(t)         "Your security matters" dialog (OBModal; phone < 768: bottom sheet)
 *   SDUkVCard.howOptions(t)           options for OBVirtualCardHow.open: the US sample card in £ (no debit, no logo),
 *                                     Terms & Conditions = the Virtual Card terms
 *   SDUkVCard.mountDemo(formEl, state)  "Account Information scenario" widget (Enroll pattern: pill bottom-right +
 *                                     panel; Payee, 3DS); takeDraft() gives back what was typed before the switch
 *   SDUkVCard.phone(v)                "7912345656" → "+44 7912 345656" (summary, receipt)
 *   SDUkVCard.summaryGroups(t, vc, business, country)  summary groups (Figma 16574:30143): title + Edit, rows
 *   SDUkVCard.mountConsents(listEl, t, agreements, { stateKey, onChange })  two <app-checkbox> consents
 *                                     (product owner's terms) whose links open the documents
 */
window.SDUkVCard = (function () {
  'use strict';

  if (!window.OBFlow || !window.OBFlow.isUK || !window.OBFlow.isUK()) return null;

  // Receive Payment scenario "VC only" (paywall.js, Andrian 2026-12-16): no bank method, so no "I'd rather send it directly to my
  // bank account" link (Figma "🇬🇧 UK Virtual Card"). Static CSS, so it is gone from the first paint.
  if (window.SDOnboardingContext && window.SDOnboardingContext.getState().ukPayMethods === 'vc-only') {
    var noBank = document.createElement('style');
    noBank.textContent = '[data-vc-bank]{display:none}';
    document.head.appendChild(noBank);
  }

  var DATA_PATH = '../../data/sd-uk-virtual-card.json';
  var ASSETS = '../../assets/onboarding/';

  function esc(v) { return window.OBModal.escapeHtml(v); }

  function load() {
    return window.OBModal.loadJson(DATA_PATH, ['sections', 'placeholders', 'contactInfo', 'security', 'terms', 'consents']);
  }

  function isBusiness(vc, state) {
    // `?payee=` first: in a fresh session the page builds before bootstrap() has saved it in the context.
    var param = new URLSearchParams(window.location.search).get('payee');
    if (param === 'business' || param === 'individual') return param === 'business';
    if (vc && vc.payeeType) return vc.payeeType === 'business';
    var ctx = (state && state.payableContext) || {};
    return ctx.payeeType === 'business';
  }

  /** 3DS required (default): `?3ds=0` on this page, else what the context saved (sd-onboarding-context.js). */
  function threeDS(state) {
    var tds = new URLSearchParams(window.location.search).get('3ds');
    if (tds === '0' || tds === '1') return tds === '1';
    var ctx = (state && state.payableContext) || {};
    return ctx.threeDS !== false;
  }

  function sections(t, business, noIntro) {
    var p = t.placeholders;
    var s = t.sections;
    var first = business
      ? { id: 'business', title: s.business, fields: [
        { id: 'businessName', label: 'Legal Business Name', allowed: true, autocomplete: 'organization' },
        { id: 'incorporated', label: 'Date of Incorporation', placeholder: p.date, mask: 'dateUK', inputmode: 'numeric', autocomplete: 'off' },
        { id: 'crn', label: 'Company Registration Number (CRN)', requiredLabel: 'Company Registration Number', placeholder: p.crn, mask: 'crn', autocomplete: 'off' }
      ] }
      : { id: 'personal', title: s.personal, fields: [
        { id: 'firstName', label: 'Legal First Name', allowed: true, autocomplete: 'given-name' },
        { id: 'lastName', label: 'Legal Last Name', allowed: true, autocomplete: 'family-name' },
        { id: 'dob', label: 'Date of Birth', placeholder: p.date, mask: 'dobUK', inputmode: 'numeric', autocomplete: 'bday' },
        { id: 'nin', label: 'National Insurance Number (NIN)', requiredLabel: 'National Insurance Number', placeholder: p.nin, mask: 'nin', autocomplete: 'off' }
      ] };
    return [
      first,
      { id: 'address', title: business ? s.businessAddress : s.residential, fields: [
        { id: 'address1', label: 'Address Line 1', allowed: true, autocomplete: 'address-line1' },
        { id: 'address2', label: 'Address Line 2', optional: true, allowed: true, autocomplete: 'address-line2' },
        { id: 'city', label: 'City/Town', allowed: true, autocomplete: 'address-level2' },
        { id: 'postcode', label: 'Postcode', placeholder: p.postcode, mask: 'postcode', autocomplete: 'postal-code' },
        // Locked: one country only, always United Kingdom (Andrian 2026-12-10).
        { id: 'country', label: 'Country', type: 'select', options: 'ukCountries', flag: 'flag-gb.svg', locked: true }
      ] },
      { id: 'contact', title: s.contact, intro: !noIntro, fields: [
        { id: 'phone', label: 'Phone Number', placeholder: p.phone, mask: 'phoneUKLocal', inputmode: 'tel', prefix: 'UK', prefixFlag: 'flag-gb.svg', autocomplete: 'tel-national' },
        { id: 'email', label: 'Email', placeholder: p.email, type: 'email', autocomplete: 'email' }
      ] }
    ];
  }

  /** Canada layout: the group title, then a divider (Figma "Personal Information" card header). */
  function sectionHead(id, title) {
    return '<h2 id="vc-section-' + id + '-title" class="border-b border-gray-200 pb-4 text-sm leading-5 font-semibold text-gray-900 dark:border-white/10 dark:text-white">' + esc(title) + '</h2>';
  }

  /** Blue info box (the bank notice style, OBBank.notice) with the link to the security dialog. */
  function contactInfo(t) {
    return '<div role="note" class="flex w-full items-start gap-3 rounded-md bg-blue-50 p-4 dark:bg-blue-500/10">' +
      '<img src="' + ASSETS + 'icon-info-circle-blue.svg" alt="" width="20" height="20" class="size-5 shrink-0">' +
      '<div class="flex min-w-0 flex-1 flex-col items-start gap-2 text-sm leading-5">' +
        '<p class="text-blue-800 dark:text-blue-300">' + esc(t.contactInfo.text) + '</p>' +
        '<button type="button" data-ukvc-why class="cursor-pointer rounded font-semibold text-blue-700 underline hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-300 dark:hover:text-blue-200 dark:focus-visible:outline-blue-400">' + esc(t.contactInfo.link) + '</button>' +
      '</div>' +
    '</div>';
  }

  /** "Your security matters" (Jira screenshot 2): shield, title, two paragraphs, NOTE box, OK. */
  function openSecurity(t) {
    var M = window.OBModal;
    var s = t.security;
    var backdrop = M.open(
      '<div class="flex flex-col gap-6 px-6 pb-6">' +
        '<div class="flex w-full flex-col items-center gap-4">' +
          M.illustration('icon-shield-check-blue.svg', 'bg-blue-50 dark:bg-blue-500/10') +
          '<h2 id="ukvc-security-title" class="text-center text-lg leading-6 font-semibold text-gray-900 dark:text-white">' + esc(s.title) + '</h2>' +
        '</div>' +
        '<div class="flex flex-col gap-3 text-sm leading-5 text-gray-700 dark:text-gray-300">' +
          s.body.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') +
        '</div>' +
        '<div class="flex flex-col gap-1 rounded-md bg-gray-100 p-4 text-sm leading-5 text-gray-700 dark:bg-white/5 dark:text-gray-300">' +
          '<p class="text-xs leading-4 font-semibold text-gray-900 dark:text-white">' + esc(s.noteLabel) + '</p>' +
          '<p>' + esc(s.note) + '</p>' +
        '</div>' +
      '</div>',
      'ukvc-security-title',
      { footer: '<div class="flex flex-col px-6 pb-6"><button type="button" data-ob-modal-close class="' + M.PRIMARY_BUTTON + '">OK</button></div>' }
    );
    // Phone (< 768, SD max-md): a bottom sheet (ticket), full width, square bottom corners; tablet and desktop centred.
    var frame = backdrop && backdrop.querySelector('[data-ob-modal-frame]');
    var panel = backdrop && backdrop.querySelector('[data-ob-modal-dialog]');
    if (frame) frame.classList.add('max-md:items-end', 'max-md:px-0', 'max-md:pb-0');
    if (panel) panel.classList.add('max-md:max-w-none', 'max-md:rounded-b-none');
    return backdrop;
  }

  function howOptions(t) {
    return { generic: true, wallet: false, terms: t.terms };
  }

  /** National digits: "+44 7912 345656" / "7912345656" → "7912345656". */
  function national(v) {
    var s = String(v || '').trim();
    if (/^\+44/.test(s)) s = s.slice(3);
    return s.replace(/\D/g, '');
  }

  function phone(v) {
    var d = national(v);
    if (!d) return '';
    return '+44 ' + (d.length > 4 ? d.slice(0, 4) + ' ' + d.slice(4) : d);
  }

  // ---- Summary (virtual-card-summary.html, Figma 16574:30143) -----------------

  function summaryRow(label, lines) {
    return '<div class="flex flex-col">' +
      '<p class="text-xs leading-4 text-gray-500 dark:text-gray-400">' + esc(label) + '</p>' +
      lines.filter(Boolean).map(function (l) { return '<p class="text-base leading-6 break-words text-gray-900 dark:text-white"><span data-ob-skeleton>' + esc(l) + '</span></p>'; }).join('') +
    '</div>';
  }

  /** Titled group: title + Edit (back to that group of the form), divider, rows. */
  function summaryGroup(section, title, rows) {
    return '<section aria-labelledby="ukvcs-' + section + '-title" class="flex flex-col gap-4 rounded-lg bg-gray-50 p-4 dark:bg-white/5">' +
      '<div class="flex items-center justify-between gap-4 border-b border-gray-200 pb-4 dark:border-white/10">' +
        '<h2 id="ukvcs-' + section + '-title" class="text-sm leading-5 font-semibold text-gray-900 dark:text-white">' + esc(title) + '</h2>' +
        '<a href="instant-virtual-card.html#' + section + '" aria-label="Edit ' + esc(title) + '" class="shrink-0 rounded text-sm leading-5 font-medium text-[#2563eb] dark:text-blue-400 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">Edit</a>' +
      '</div>' +
      '<div class="flex flex-col gap-4">' + rows + '</div>' +
    '</section>';
  }

  /**
   * The summary groups. Individual: Personal Information (names, DOB, NIN in full) / Residential Address /
   * Contact Information; Business: Business Information / Primary Business Address / Contact Information.
   */
  /** "31/01/1990" / "31 - 01 - 1990" → "31-01-1990" (Figma summary: DD-MM-YYYY). */
  function dashDate(v) {
    var m = String(v || '').match(/^\s*(\d{1,2})\D+(\d{1,2})\D+(\d{4})\s*$/);
    return m ? m[1] + '-' + m[2] + '-' + m[3] : v;
  }

  function summaryGroups(t, vc, business, country) {
    var s = t.sections;
    // One line each, empty Address Line 2 skipped (Anna review, Andrian 2026-12-16, Figma 5.5).
    var address = summaryRow('Billing Address', [vc.address1, vc.address2, vc.city, vc.postcode, country]);
    var contact = summaryRow('Phone Number', [phone(vc.phone)]) + summaryRow('Email', [vc.email]);
    var first = business
      ? summaryGroup('business', s.business,
        summaryRow('Legal Business Name', [vc.businessName]) +
        summaryRow('Date of Incorporation', [dashDate(vc.incorporated)]) +
        summaryRow('Company Registration Number (CRN)', [vc.crn]))
      : summaryGroup('personal', s.personal,
        summaryRow('Legal First Name', [vc.firstName]) +
        summaryRow('Legal Last Name', [vc.lastName]) +
        summaryRow('Date of Birth', [dashDate(vc.dob)]) +
        summaryRow('National Insurance Number (NIN)', [vc.nin]));
    return first +
      summaryGroup('address', business ? s.businessAddress : s.residential, address) +
      summaryGroup('contact', s.contact, contact);
  }

  /** A document (terms, privacy) in a dialog: title, scrolling text, OK. */
  function openDoc(doc) {
    var M = window.OBModal;
    return M.open(
      '<div class="flex min-h-0 flex-col gap-4 px-6 pb-2">' +
        '<h2 id="ukvc-doc-title" class="text-lg leading-6 font-semibold text-gray-900 dark:text-white">' + esc(doc.title || doc.name) + '</h2>' +
        '<div tabindex="0" aria-label="' + esc(doc.title || doc.name) + '" class="flex max-h-[50vh] flex-col gap-4 overflow-y-auto rounded border border-gray-200 bg-gray-50 p-4 text-sm leading-5 text-gray-700 [scrollbar-width:thin] focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-white/10 dark:bg-white/5 dark:text-gray-300 dark:focus-visible:outline-blue-400">' +
          M.agreementHtml(doc.body) +
        '</div>' +
      '</div>',
      'ukvc-doc-title',
      { footer: '<div class="flex flex-col px-6 pt-4 pb-6"><button type="button" data-ob-modal-close class="' + M.PRIMARY_BUTTON + '">OK</button></div>' }
    );
  }

  var LINK = 'cursor-pointer rounded text-blue-600 dark:text-blue-400 hover:underline focus-visible:outline-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400';

  /**
   * The two consent checkboxes from the product owner's terms (<app-checkbox>, box on the left) in place of the
   * Review list: "{vc-terms}" / "{terms}" / "{privacy}" in the texts become links that open the document
   * without ticking. Kept in the session under opts.stateKey; opts.onChange(allChecked).
   */
  function mountConsents(listEl, t, agreements, opts) {
    var docs = { 'vc-terms': t.terms };
    (agreements || []).forEach(function (a) { docs[a.id] = a; });
    var state = window.SDOnboardingContext ? window.SDOnboardingContext.getState() : {};
    var checked = Object.assign({}, state[opts.stateKey] || {});

    // Andrian's reference (2026-12-10): plain lines, the standard checkbox on the left (14/20), no box or dividers.
    listEl.className = 'flex w-full flex-col gap-3';
    listEl.innerHTML = t.consents.map(function (c) {
      var html = esc(c.text).replace(/\{([\w-]+)\}/g, function (m, id) {
        var d = docs[id];
        // linkName: only "Terms & Conditions" is the link in "…agree to Virtual Card Terms & Conditions." (Anna review 2026-12-16).
        return d ? '<button type="button" data-ukvc-doc="' + id + '" class="' + LINK + '">' + esc(d.linkName || d.name) + '</button>' : m;
      });
      return '<li>' +
        '<app-checkbox class="w-full" input-id="ukvc-consent-' + c.id + '" data-ukvc-consent="' + c.id + '"' + (checked[c.id] ? ' checked' : '') + '>' + html + '</app-checkbox>' +
      '</li>';
    }).join('');

    function all() {
      return t.consents.every(function (c) { return checked[c.id]; });
    }
    listEl.addEventListener('click', function (event) {
      var link = event.target.closest('[data-ukvc-doc]');
      if (!link) return;
      event.preventDefault();
      openDoc(docs[link.getAttribute('data-ukvc-doc')]);
    });
    listEl.addEventListener('change', function (event) {
      var input = event.target.closest('[data-ukvc-consent]');
      if (!input) return;
      checked[input.getAttribute('data-ukvc-consent')] = input.checked;
      var patch = {};
      patch[opts.stateKey] = Object.assign({}, checked);
      if (window.SDOnboardingContext) window.SDOnboardingContext.saveState(patch);
      opts.onChange(all());
    });
    opts.onChange(all());
  }

  // ---- Demo scenario widget (instant-virtual-card.html, UK only; shared markup in sd-uk-scenario.js) ----

  var DRAFT_KEY = 'sd-uk-vc-draft';

  /**
   * "Account Information scenario" (sd-uk-scenario.js): Payee (Individual | Business) and 3DS (Required | Not
   * required). A pick keeps what was typed (sessionStorage draft, put back by takeDraft()), saves the scenario in the
   * context and reloads with `?payee=` / `?3ds=`.
   */
  function mountDemo(formEl, state) {
    var business = isBusiness(null, state);
    var tds = threeDS(state);
    window.SDUkScenario.mount({
      id: 'vc',
      title: 'Account Information scenario',
      label: (business ? 'Business' : 'Individual') + ' · ' + (tds ? '3DS' : 'No 3DS'),
      sections: [
        { name: 'payee', title: 'Payee', options: [['individual', 'Individual'], ['business', 'Business']], value: business ? 'business' : 'individual' },
        { name: '3ds', title: '3DS', options: [['1', 'Required'], ['0', 'Not required']], value: tds ? '1' : '0' }
      ],
      onChange: function (v) {
        var draft = {};
        formEl.querySelectorAll('[data-vc-field]').forEach(function (input) {
          var id = input.getAttribute('data-vc-field');
          if (id !== 'country' && input.value) draft[id] = input.value;
        });
        sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
        var ctx = window.SDOnboardingContext;
        if (ctx) {
          var pc = Object.assign({}, ctx.getState().payableContext || {}, { payeeType: v.payee, threeDS: v['3ds'] === '1' });
          ctx.saveState({ payableContext: pc });
        }
        var url = new URL(window.location.href);
        url.searchParams.set('payee', v.payee);
        url.searchParams.set('3ds', v['3ds']);
        url.hash = '';
        window.location.replace(url.toString());
      }
    });
  }

  /** What was typed before a scenario switch (once), or null. */
  function takeDraft() {
    var raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    sessionStorage.removeItem(DRAFT_KEY);
    try { return JSON.parse(raw); } catch (error) { return null; }
  }

  return {
    load: load,
    isBusiness: isBusiness,
    threeDS: threeDS,
    sections: sections,
    sectionHead: sectionHead,
    contactInfo: contactInfo,
    openSecurity: openSecurity,
    howOptions: howOptions,
    national: national,
    phone: phone,
    summaryGroups: summaryGroups,
    mountConsents: mountConsents,
    mountDemo: mountDemo,
    takeDraft: takeDraft
  };
})();
