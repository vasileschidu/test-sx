/**
 * virtual-card.js
 * Instant Virtual Card · Account Information (Figma "4.1. Virtual Card",
 * node 19484:94823).
 *
 *   - Renders the three field groups (personal, address, contact) with the
 *     design-system text field (onboarding-field.js), prefilled from the
 *     payee record or from what was entered before.
 *   - Masks: date of birth "MM - DD - YYYY", SSN "AAA - GG - SSSS",
 *     phone "+1 (555) 000-0000", 5-digit ZIP.
 *   - Next validates everything ("… is required", allowed characters, formats);
 *     after that, fields re-check as they change. Valid → virtual-card-summary.html.
 *   - "How This Works" opens the sample Virtual Card dialog (onboarding-vc-how.js).
 *
 * The Bank Account flow's "Review Account Information" (Figma node
 * 19555:47201) is the same form with other groups: <form data-vc-variant="bank">
 * (address + date of birth + SSN, then contact), saved as bankAccountInfo and
 * followed by bank-summary.html. "Send me a Check" (node 20322:74110) is the
 * card form as is (data-vc-variant="check"), saved as checkRequest and
 * followed by check-summary.html. The debit card flow's account information
 * (data-vc-variant="debit") uses the bank grouping, saved as debitAccountInfo.
 * Lists, messages and agreement text: src/data/sd-virtual-card.json.
 *
 * UK flow (?flow=uk, Figma "FPS - Billing Details" 17977:18342 / 18411, errors
 * 17977:18480 / 18549): the US bank form (two cards, same fields, styles and
 * prefill) with UK fields: Address Line 1 / 2, City/Town, Postcode, Country
 * (United Kingdom), Date of Birth DD - MM - YYYY, National Insurance Number;
 * Phone Number (UK) and Email. No State, ZIP or SSN.
 *
 * UK Virtual Card (TCDM-5306, data-vc-variant="card"): the Canada layout from
 * sd-uk-vcard.js: titled groups (Individual: Personal Information, Residential
 * Address, Contact Information; Business: Business Information, Primary Business
 * Address, Contact Information), the contact info box with "Why is this needed?",
 * "How you can use your Virtual Card"; saved as virtualCard with payeeType.
 */
(function () {
  'use strict';

  var DATA_PATH = '../../data/sd-virtual-card.json';
  var ASSETS = '../../assets/onboarding/';

  var SECTIONS = [
    { id: 'personal', fields: [
      { id: 'firstName', label: 'First Name', placeholder: 'First Name', allowed: true, autocomplete: 'given-name' },
      { id: 'lastName', label: 'Last Name', placeholder: 'Last Name', allowed: true, autocomplete: 'family-name' },
      { id: 'dob', label: 'Date of Birth', placeholder: 'MM - DD - YYYY', mask: 'dob', inputmode: 'numeric', autocomplete: 'bday' },
      { id: 'ssn', label: 'SSN (Social Security Number)', placeholder: 'AAA - GG - SSSS', mask: 'ssn', inputmode: 'numeric', autocomplete: 'off' }
    ] },
    { id: 'address', fields: [
      { id: 'address1', label: 'Address Line 1', placeholder: 'Address Line 1', allowed: true, autocomplete: 'address-line1' },
      { id: 'address2', label: 'Address Line 2', optional: true, allowed: true, autocomplete: 'address-line2' },
      { id: 'city', label: 'City', placeholder: 'City', allowed: true, autocomplete: 'address-level2' },
      { id: 'state', label: 'State', type: 'select', options: 'states', placeholder: 'State' },
      { id: 'zip', label: 'ZIP Code', placeholder: 'ZIP Code', mask: 'zip', inputmode: 'numeric', autocomplete: 'postal-code' },
      { id: 'country', label: 'Country', type: 'select', options: 'countries', flag: true }
    ] },
    { id: 'contact', fields: [
      { id: 'phone', label: 'Phone Number', placeholder: '+1 (555) 000-0000', mask: 'phone', inputmode: 'tel', prefix: 'US', autocomplete: 'tel' },
      { id: 'email', label: 'Email', placeholder: 'sample@mail.com', type: 'email', autocomplete: 'email' }
    ] }
  ];

  var UK = !!(window.OBFlow && window.OBFlow.isUK && window.OBFlow.isUK());
  var UK_DATA_PATH = '../../data/sd-uk-bank.json';

  /** UK billing details; placeholders and country from sd-uk-bank.json "accountInfo". */
  function ukSections(t) {
    return [
      { id: 'address', fields: [
        { id: 'address1', label: 'Address Line 1', placeholder: 'Address Line 1', allowed: true, autocomplete: 'address-line1' },
        { id: 'address2', label: 'Address Line 2', optional: true, allowed: true, autocomplete: 'address-line2' },
        { id: 'city', label: 'City/Town', requiredLabel: 'City', placeholder: 'City/Town', allowed: true, autocomplete: 'address-level2' },
        { id: 'postcode', label: 'Postcode', placeholder: 'Postcode', mask: 'postcode', autocomplete: 'postal-code' },
        { id: 'country', label: 'Country', type: 'select', options: 'ukCountries', flag: 'flag-gb.svg', locked: true }, // locked: one country only (Andrian 2026-12-10)
        { id: 'dob', label: 'Date of Birth', placeholder: t.dobPlaceholder, mask: 'dobUK', inputmode: 'numeric', autocomplete: 'bday' },
        { id: 'nin', label: 'National Insurance Number (NIN)', requiredLabel: 'National Insurance Number', placeholder: t.ninPlaceholder, mask: 'nin', autocomplete: 'off' }
      ] },
      { id: 'contact', fields: [
        { id: 'phone', label: 'Phone Number', placeholder: t.phonePlaceholder, mask: 'phoneUK', inputmode: 'tel', prefix: 'UK', prefixFlag: 'flag-gb.svg', autocomplete: 'tel' },
        { id: 'email', label: 'Email', placeholder: t.emailPlaceholder, type: 'email', autocomplete: 'email' }
      ] }
    ];
  }

  // The bank form reuses the same fields, grouped differently.
  function pick(ids) {
    var byId = {};
    SECTIONS.forEach(function (s) { s.fields.forEach(function (f) { byId[f.id] = f; }); });
    return ids.map(function (id) { return byId[id]; });
  }

  var VARIANTS = {
    card: { sections: SECTIONS, stateKey: 'virtualCard', method: 'instant-virtual-card', next: 'virtual-card-summary.html' },
    bank: {
      sections: [
        { id: 'address', fields: pick(['address1', 'address2', 'city', 'state', 'zip', 'country', 'dob', 'ssn']) },
        { id: 'contact', fields: pick(['phone', 'email']) }
      ],
      stateKey: 'bankAccountInfo', method: 'bank-account', next: 'bank-summary.html'
    },
    check: { sections: SECTIONS, stateKey: 'checkRequest', method: 'check', next: 'check-summary.html' },
    debit: {
      sections: [
        { id: 'address', fields: pick(['address1', 'address2', 'city', 'state', 'zip', 'country', 'dob', 'ssn']) },
        { id: 'contact', fields: pick(['phone', 'email']) }
      ],
      stateKey: 'debitAccountInfo', method: 'debit-card', next: 'debit-summary.html'
    }
  };

  function getState() {
    return window.SDOnboardingContext ? window.SDOnboardingContext.getState() : {};
  }
  function saveState(patch) {
    if (window.SDOnboardingContext) window.SDOnboardingContext.saveState(patch);
  }
  function esc(v) { return window.OBModal.escapeHtml(v); }

  // ---- Masks ---------------------------------------------------------------

  function digits(v) { return String(v || '').replace(/\D/g, ''); }

  var MASKS = {
    dob: function (v) {
      var d = digits(v).slice(0, 8);
      return [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join(' - ');
    },
    ssn: function (v) {
      var d = digits(v).slice(0, 9);
      return [d.slice(0, 3), d.slice(3, 5), d.slice(5, 9)].filter(Boolean).join(' - ');
    },
    zip: function (v) { return digits(v).slice(0, 5); },
    // UK
    dobUK: function (v) {
      var d = digits(v).slice(0, 8);
      return [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join(' - ');
    },
    nin: function (v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 9); },
    postcode: function (v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/^ +/, '').replace(/ {2,}/g, ' ').slice(0, 8); },
    // UK Virtual Card: incorporation date as the date of birth; CRN "AA000000"; phone "0000 000000" after the flag.
    dateUK: function (v) {
      var d = digits(v).slice(0, 8);
      return [d.slice(0, 2), d.slice(2, 4), d.slice(4, 8)].filter(Boolean).join(' - ');
    },
    crn: function (v) { return String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); },
    phoneUKLocal: function (v) {
      var d = window.SDUkVCard ? window.SDUkVCard.national(v).slice(0, 10) : digits(v).slice(0, 10);
      return d.length > 4 ? d.slice(0, 4) + ' ' + d.slice(4) : d;
    },
    // +44 7912 345656, like the US +1 (512) 555-0182: the +44 prefix stays, a leading 0 is dropped.
    phoneUK: function (v) {
      var s = String(v || '');
      var d = /^\s*\+44/.test(s) ? digits(s.replace(/^\s*\+44/, '')) : digits(s);
      if (d.length > 10 && d.indexOf('44') === 0) d = d.slice(2);
      if (d[0] === '0') d = d.slice(1);
      d = d.slice(0, 10);
      if (!d) return '';
      return '+44 ' + d.slice(0, 4) + (d.length > 4 ? ' ' + d.slice(4) : '');
    },
    phone: function (v) {
      var d = digits(v);
      if (d.length === 11 && d[0] === '1') d = d.slice(1);
      d = d.slice(0, 10);
      if (!d) return '';
      // ")" only once the area code is complete and more digits follow, so
      // Backspace never gets stuck on it.
      var out = '+1 (' + d.slice(0, 3);
      if (d.length > 3) out += ') ' + d.slice(3, 6);
      if (d.length > 6) out += '-' + d.slice(6);
      return out;
    }
  };

  // ---- Validation ----------------------------------------------------------

  /** UK date of birth DD-MM-YYYY, NIN, postcode, +44 phone; messages punctuated as in US. */
  function validateUK(field, v) {
    if (field.mask === 'dobUK') {
      var p = digits(v);
      if (p.length !== 8) return 'Enter your date of birth as DD-MM-YYYY.';
      var d = Number(p.slice(0, 2)), m = Number(p.slice(2, 4)), y = Number(p.slice(4));
      var date = new Date(y, m - 1, d);
      if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d || y < 1900) return 'Enter a valid date of birth.';
      if (new Date(y + 18, m - 1, d) > new Date()) return 'You must be at least 18 years old.';
    }
    if (field.mask === 'nin' && !/^[A-Z]{2}\d{6}[A-D]$/.test(v)) return 'Enter a valid National Insurance Number.';
    if (field.mask === 'postcode' && !/^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/.test(v)) return 'Enter a valid postcode.';
    if (field.mask === 'phoneUK' && digits(v).length !== 12) return 'Enter a 10-digit phone number.';
    if (field.mask === 'dateUK') {
      var q = digits(v);
      if (q.length !== 8) return 'Enter the date of incorporation as DD-MM-YYYY.';
      var qd = Number(q.slice(0, 2)), qm = Number(q.slice(2, 4)), qy = Number(q.slice(4));
      var inc = new Date(qy, qm - 1, qd);
      if (inc.getFullYear() !== qy || inc.getMonth() !== qm - 1 || inc.getDate() !== qd || qy < 1800) return 'Enter a valid date of incorporation.';
      if (inc > new Date()) return 'The date of incorporation can’t be in the future.';
    }
    // CRN and phone messages as in SX UK (sx-region.js / sx-uk-business.js).
    if (field.mask === 'crn' && !/^[A-Z0-9]{2}\d{6}$/.test(v)) return 'Enter the 8-character Company Registration Number.';
    if (field.mask === 'phoneUKLocal') {
      if (digits(v)[0] === '0') return 'Phone number can’t start with 0.';
      if (digits(v).length !== 10) return 'Enter a 10-digit phone number.';
    }
    if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Enter a valid email address.';
    return '';
  }

  function validate(field, value, data) {
    var v = String(value || '').trim();
    if (!v) return field.optional ? '' : (field.requiredLabel || field.label) + ' is required' + (UK ? '.' : ''); // UK: every message ends with "." (Anna review 2026-12-16)
    if (UK) {
      if (field.allowed && !new RegExp(data.allowedPattern).test(v)) return data.allowedMessage;
      return validateUK(field, v);
    }
    if (field.allowed && !new RegExp(data.allowedPattern).test(v)) return data.allowedMessage;
    if (field.mask === 'dob') {
      var p = digits(v);
      if (p.length !== 8) return 'Enter your date of birth as MM - DD - YYYY';
      var m = Number(p.slice(0, 2)), d = Number(p.slice(2, 4)), y = Number(p.slice(4));
      var date = new Date(y, m - 1, d);
      if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d || y < 1900) return 'Enter a valid date of birth';
      var adult = new Date(y + 18, m - 1, d);
      if (adult > new Date()) return 'You must be at least 18 years old';
    }
    if (field.mask === 'ssn' && digits(v).length !== 9) return 'Enter all 9 digits of your SSN';
    if (field.mask === 'zip' && digits(v).length !== 5) return 'Enter a 5-digit ZIP Code';
    if (field.mask === 'phone' && digits(v).length !== 11) return 'Enter a 10-digit phone number';
    if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Enter a valid email address';
    return '';
  }

  // ---- Markup --------------------------------------------------------------

  function flagMarkup(file) {
    return '<span aria-hidden="true" class="pointer-events-none absolute top-1/2 left-3 block h-[15px] w-5 -translate-y-1/2 overflow-hidden rounded-[1.5px] drop-shadow-[0px_1px_1.5px_rgba(0,0,0,0.1)]">' +
      '<img src="' + ASSETS + (typeof file === 'string' ? file : 'flag-us.svg') + '" alt="" width="20" height="15" class="block size-full">' +
      '<span class="absolute inset-0 bg-gradient-to-b from-white/70 to-black/30 mix-blend-overlay"></span>' +
    '</span>';
  }

  function fieldMarkup(field, data) {
    var F = window.OBField;
    var id = 'vc-' + field.id;
    var label = '<div class="flex items-start gap-1">' +
      '<label for="' + id + '" class="' + F.LABEL + '">' + esc(field.label) + '</label>' +
      (field.optional ? '<span class="flex-1 text-right text-sm leading-5 font-medium text-gray-400 dark:text-gray-500">Optional</span>' : '') +
    '</div>';
    var describedBy = ' aria-describedby="' + id + '-error"';
    var control;

    if (field.type === 'select') {
      var list = data[field.options] || [];
      var opts = (field.placeholder ? '<option value="">' + esc(field.placeholder) + '</option>' : '') +
        list.map(function (o) { return '<option>' + esc(o) + '</option>'; }).join('');
      control = '<select id="' + id + '" name="' + field.id + '" data-vc-field="' + field.id + '" data-ob-skeleton' + describedBy + ' aria-invalid="false"' + (field.locked ? ' disabled' : '') + ' ' +
          'class="' + F.INPUT + ' cursor-pointer appearance-none pr-10 aria-invalid:pr-16 data-[empty=true]:font-normal data-[empty=true]:text-gray-400 dark:data-[empty=true]:text-gray-500 aria-invalid:data-[empty=true]:text-red-300' + (field.flag ? ' pl-10' : '') + (field.locked ? ' truncate' : '') /* long UK name: ends in "…" when it doesn't fit (Andrian 2026-12-10) */ + '">' + opts + '</select>' +
        (field.flag ? flagMarkup(field.flag) : '') +
        (field.locked ? '' : '<img src="' + ASSETS + 'icon-chevron-down-select.svg" alt="" width="20" height="20" class="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2">') +
        F.errorIcon('right-10!');
    } else {
      control = (field.prefix
          ? '<span aria-hidden="true" class="pointer-events-none absolute top-1/2 left-3 flex -translate-y-1/2 items-center gap-1 text-base leading-6 text-gray-500 dark:text-gray-400">' +
              (field.prefixFlag // UK: flag instead of the "UK" text (Andrian 2026-12-10); US keeps "US"
                // Locked +44 (Anna review, Andrian 2026-12-16): flag at 50 %, chevron gray-300, no box; the number stays editable.
                ? '<span class="relative block h-[15px] w-5 overflow-hidden rounded-[1.5px] opacity-50 drop-shadow-[0px_1px_1.5px_rgba(0,0,0,0.1)]"><img src="' + ASSETS + field.prefixFlag + '" alt="" width="20" height="15" class="block size-full"><span class="absolute inset-0 bg-gradient-to-b from-white/70 to-black/30 mix-blend-overlay"></span></span>' +
                  '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 text-gray-300 dark:text-gray-600"><path fill-rule="evenodd" clip-rule="evenodd" d="M5.29288 7.29289C5.68341 6.90237 6.31657 6.90237 6.7071 7.29289L9.99998 10.5858L13.2929 7.29289C13.6834 6.90237 14.3166 6.90237 14.7071 7.29289C15.0976 7.68342 15.0976 8.31658 14.7071 8.70711L10.7071 12.7071C10.3166 13.0976 9.6834 13.0976 9.29288 12.7071L5.29288 8.70711C4.90236 8.31658 4.90236 7.68342 5.29288 7.29289Z"/></svg></span>'
                : esc(field.prefix) + '<img src="' + ASSETS + 'icon-chevron-down-addon.svg" alt="" width="20" height="20" class="size-5"></span>')
          : '') +
        '<input id="' + id + '" name="' + field.id + '" data-vc-field="' + field.id + '" data-ob-skeleton type="' + (field.type === 'email' ? 'email' : 'text') + '"' +
          (field.inputmode ? ' inputmode="' + field.inputmode + '"' : '') +
          ' autocomplete="' + (field.autocomplete || 'off') + '"' +
          (field.placeholder ? ' placeholder="' + esc(field.placeholder) + '"' : '') +
          describedBy + ' aria-invalid="false" class="' + F.INPUT + (field.prefix ? ' pl-[76px]' : '') + '">' +
        F.errorIcon();
    }

    return '<div class="flex w-full flex-col gap-1">' + label +
      '<div class="relative">' + control + '</div>' +
      '<p id="' + id + '-error" data-vc-error="' + field.id + '" class="hidden ' + F.ERROR_TEXT + '"></p>' +
    '</div>';
  }

  // ---- Page ----------------------------------------------------------------

  function init(data) {
    var F = window.OBField;
    var form = document.getElementById('vc-form');
    var variant = VARIANTS[form.getAttribute('data-vc-variant')] || VARIANTS.card;
    var ukInfo = UK && variant === VARIANTS.bank ? data.ukBank && data.ukBank.accountInfo : null;
    // UK Virtual Card: the Canada layout (sd-uk-vcard.js), Individual or Business by the payee type.
    var ukCard = UK && variant === VARIANTS.card && data.ukVCard && window.SDUkVCard ? data.ukVCard : null;
    var ukBusiness = false;
    if (ukCard) {
      ukInfo = data.ukBank && data.ukBank.accountInfo;
      ukBusiness = window.SDUkVCard.isBusiness(null, getState());
      // 3DS not required (`?3ds=0`): Contact Information without the info box.
      variant = Object.assign({}, variant, { sections: window.SDUkVCard.sections(ukCard, ukBusiness, !window.SDUkVCard.threeDS(getState())) });
      data = Object.assign({}, data, { ukCountries: [ukInfo.country] });
      var howBtn = form.querySelector('[data-vc-how]');
      if (howBtn) howBtn.textContent = ukCard.howLink;
      window.SDUkVCard.mountDemo(form, getState());
    } else if (ukInfo) {
      variant = Object.assign({}, variant, { sections: ukSections(ukInfo) });
      data = Object.assign({}, data, { ukCountries: [ukInfo.country] });
      var debit = form.querySelector('a[href="debit-card-details.html"]');
      if (debit) debit.hidden = true;
    }
    var sectionsEl = document.querySelector('[data-vc-sections]');
    sectionsEl.innerHTML = ukCard ? variant.sections.map(function (section) {
      // UK Virtual Card: the US group with the Canada title + divider (title 16 from the top, Figma 16574:29343), and the contact info box.
      return '<fieldset id="vc-section-' + section.id + '" aria-labelledby="vc-section-' + section.id + '-title" class="flex w-full scroll-mt-6 flex-col gap-4 rounded-lg border border-gray-300 dark:border-white/10 px-4 pt-4 pb-4">' +
        window.SDUkVCard.sectionHead(section.id, section.title) +
        (section.intro ? window.SDUkVCard.contactInfo(ukCard) : '') +
        section.fields.map(function (f) { return fieldMarkup(f, data); }).join('') +
      '</fieldset>';
    }).join('') : variant.sections.map(function (section) {
      return '<fieldset id="vc-section-' + section.id + '" class="flex w-full scroll-mt-6 flex-col gap-4 rounded-lg border border-gray-300 dark:border-white/10 px-4 pt-6 pb-4">' +
        section.fields.map(function (f) { return fieldMarkup(f, data); }).join('') +
      '</fieldset>';
    }).join('');

    var all = [];
    variant.sections.forEach(function (s) { s.fields.forEach(function (f) { all.push(f); }); });
    var el = {};
    all.forEach(function (f) { el[f.id] = sectionsEl.querySelector('[data-vc-field="' + f.id + '"]'); });
    var submitted = false;

    // An unchosen dropdown shows its placeholder in placeholder colours.
    function markEmpty() {
      all.forEach(function (f) {
        if (f.type === 'select') el[f.id].setAttribute('data-empty', el[f.id].value ? 'false' : 'true');
      });
    }
    markEmpty();

    function check(field) {
      var message = validate(field, el[field.id].value, data);
      F.setError(el[field.id], !!message, sectionsEl.querySelector('[data-vc-error="' + field.id + '"]'), message);
      return !message;
    }

    all.forEach(function (field) {
      var input = el[field.id];
      var evt = input.tagName === 'SELECT' ? 'change' : 'input';
      input.addEventListener(evt, function () {
        if (field.mask && MASKS[field.mask]) input.value = MASKS[field.mask](input.value);
        markEmpty();
        if (submitted) check(field);
      });
    });

    // Prefill: what was entered before, else the payee record.
    function prefill(state) {
      // The bank form starts from what the card form had, and vice versa.
      var saved = state[variant.stateKey] || state.virtualCard || state.checkRequest || state.bankAccountInfo || state.debitAccountInfo || {};
      var ctx = state.payableContext || {};
      var info = ctx.accountInformation || {};
      var contact = ctx.contact || {};
      var business = ctx.business || {};
      var values = ukCard ? {
        // UK Virtual Card: names from the payee (Individual) or the business name (Business); dates, NIN and CRN empty.
        firstName: saved.firstName || info.firstName || contact.firstName,
        lastName: saved.lastName || info.lastName || contact.lastName,
        dob: saved.dob, nin: saved.nin,
        businessName: saved.businessName || business.name,
        incorporated: saved.incorporated, crn: saved.crn,
        address1: saved.address1 || info.addressLine1,
        address2: saved.address2 != null ? saved.address2 : info.addressLine2,
        city: saved.city || info.city,
        postcode: saved.postcode || info.zipCode,
        country: ukInfo.country, // locked: always the UK, whatever was saved
        phone: saved.phone || info.phoneNumber || contact.phone,
        email: saved.email || info.email || contact.email
      } : ukInfo ? {
        // Prefilled like the US form, with the UK fields.
        dob: saved.dob, nin: saved.nin,
        address1: saved.address1 || info.addressLine1,
        address2: saved.address2 != null ? saved.address2 : info.addressLine2,
        city: saved.city || info.city,
        postcode: saved.postcode || info.zipCode,
        country: ukInfo.country, // locked: always United Kingdom, even if a US session saved another country
        phone: saved.phone || info.phoneNumber || contact.phone,
        email: saved.email || info.email || contact.email
      } : {
        firstName: saved.firstName || info.firstName || contact.firstName,
        lastName: saved.lastName || info.lastName || contact.lastName,
        dob: saved.dob, ssn: saved.ssn,
        address1: saved.address1 || info.addressLine1,
        address2: saved.address2 != null ? saved.address2 : info.addressLine2,
        city: saved.city || info.city,
        state: saved.state || data.stateCodes[info.state] || info.state,
        zip: saved.zip || info.zipCode,
        country: saved.country || 'United States',
        phone: saved.phone || info.phoneNumber || contact.phone,
        email: saved.email || info.email || contact.email
      };
      // UK demo scenario switch: what was typed before it wins where the field is still there.
      var draft = ukCard ? window.SDUkVCard.takeDraft() : null;
      if (draft) Object.keys(draft).forEach(function (id) { if (id in values) values[id] = draft[id]; });
      all.forEach(function (f) {
        var v = values[f.id];
        if (v == null || v === '') return;
        el[f.id].value = f.mask && MASKS[f.mask] ? MASKS[f.mask](v) : v;
      });
      markEmpty();
      var amountEl = document.querySelector('[data-vc-amount]');
      if (amountEl && ctx.amountFormatted) amountEl.textContent = ctx.amountFormatted;
      // Coming back from the summary's Edit link: jump to that group.
      var target = document.getElementById('vc-section-' + window.location.hash.slice(1));
      if (target) {
        target.scrollIntoView({ block: 'start' });
        var first = target.querySelector('[data-vc-field]');
        if (first) first.focus({ preventScroll: true });
      }
    }
    var ctx = window.SDOnboardingContext;
    Promise.resolve(ctx && ctx.bootstrap ? ctx.bootstrap() : getState()).then(function (state) { prefill(state || getState()); });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      submitted = true;
      var firstBad = null;
      all.forEach(function (f) { if (!check(f) && !firstBad) firstBad = el[f.id]; });
      if (firstBad) {
        firstBad.focus();
        return;
      }
      var values = {};
      all.forEach(function (f) { values[f.id] = el[f.id].value.trim(); });
      if (ukCard) values.payeeType = ukBusiness ? 'business' : 'individual';
      var patch = { paymentMethod: variant.method };
      patch[variant.stateKey] = values;
      saveState(patch);
      window.OBGo(variant.next);
    });

    var how = document.querySelector('[data-vc-how]');
    if (how) how.addEventListener('click', function () {
      if (ukCard) window.OBVirtualCardHow.open(data, window.SDUkVCard.howOptions(ukCard));
      else window.OBVirtualCardHow.open(data);
    });
    var why = ukCard && sectionsEl.querySelector('[data-ukvc-why]');
    if (why) why.addEventListener('click', function () { window.SDUkVCard.openSecurity(ukCard); });

    var bank = document.querySelector('[data-vc-bank]');
    if (bank) bank.addEventListener('click', function () {
      saveState({ paymentMethod: 'bank-account' });
      window.OBGo('bank-details.html');
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    // The form is built from data: the page skeleton waits for it.
    var ready = UK
      ? Promise.all([
        window.OBModal.loadJson(DATA_PATH, ['allowedPattern', 'allowedMessage', 'states', 'countries', 'agreements']),
        window.OBModal.loadJson(UK_DATA_PATH, ['accountInfo']),
        // the card form has no data-vc-variant (VARIANTS.card is the default)
        window.SDUkVCard && !document.querySelector('#vc-form[data-vc-variant]') ? window.SDUkVCard.load() : null
      ]).then(function (all) {
        var data = all[0];
        if (data && all[1]) data.ukBank = all[1];
        if (data && all[2]) data.ukVCard = all[2];
        if (data) init(data);
        else document.querySelector('[data-vc-sections]').textContent = 'The form is unavailable right now. Please try again later.';
      })
      : window.OBModal.loadJson(DATA_PATH, ['allowedPattern', 'allowedMessage', 'states', 'countries', 'agreements']).then(function (data) {
        if (data) init(data);
        else document.querySelector('[data-vc-sections]').textContent = 'The form is unavailable right now. Please try again later.';
      });
    if (window.OnboardingTransitions && window.OnboardingTransitions.waitFor) window.OnboardingTransitions.waitFor(ready);
  });
})();
