/**
 * smart-enroll/sign-up.js
 * SMART Enroll Speedy Sign up (TCDM-5243, T3): 3 steps on one page, then the application.
 * Spec: wiki/products/smart-enroll/flows/speedy-sign-up.md (D-9).
 * Figma [R1] SMART Enroll jLooCmHwqJcYV5p5d8BHnO: step 1 28400:43229 / 28400:43289 / 28667:87991 (consents 28400:43349),
 * step 2 28416:1664 / 28416:7482, step 3 28416:7678 / 28416:8156 / 28667:88052.
 *
 * Page: src/pages/smart-enroll/sign-up.html (?step=1|2|3, never past the furthest step reached).
 * Data: src/data/smart-enroll-sign-up.json (matches), src/data/sd-virtual-card.json (states, agreements),
 *       src/data/smart-enroll.json (support phone / email for Contact Us).
 * Reuses: OBField (inputs, errors). Terms of Use / Privacy Policy: Review opens a new tab → checkbox,
 *         OBModal (Contact Us dialog, copyButton), shared.js. Bullets = onboarding-substeps.js bullet().
 *
 * State — sessionStorage `se_signup_v1` (JSON), read by the Business Information tab (T4):
 *   {
 *     version: 1,
 *     step: 1 | 2 | 3,            current step
 *     reached: 1 | 2 | 3,         furthest step reached
 *     business: { legalName, legalAddress, country, city, state, zip, email, phone },   Step 1 as typed
 *     consents: { terms: bool, privacy: bool },                                           Step 1 (ticked)
 *     matchId: string | null,     Step 2 pick (id from smart-enroll-sign-up.json)
 *     match: { id, name, legalAddress, city, state, zip, country } | null,
 *     manualReview: bool,         true after "My business is not listed" (D-9)
 *     contact: { firstName, lastName, role, email, phone },                               Step 3
 *     prefill: { legalName, legalAddress, country, city, state, zip, email, phone },      what Business
 *                                 Information shows: the match's name/address over Step 1, Step 1 email/phone
 *     submittedAt: ISO string | null
 *   }
 * window.SmartEnrollSignUp = { STORAGE_KEY, getState() }.
 */
window.SmartEnrollSignUp = (function () {
  "use strict";

  var STORAGE_KEY = "se_signup_v1";
  var DATA = {
    matches: "../../data/smart-enroll-sign-up.json",
    agreements: "../../data/sd-virtual-card.json",
    enroll: "../../data/smart-enroll.json",
  };
  // After Enroll (Sign up) the application opens as Pending Enrollment Data (Andrian 2026-12-01).
  var APPLICATION_URL = "application.html?tab=business-information&status=pending-enrollment-data";

  /* ---------- classes (components skill; SMART System button sizes, DS-001) ---------- */

  var FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  var BTN_PRIMARY_XL =
    "inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-blue-600 px-3.5 py-2.5 text-base font-semibold text-white shadow-xs hover:bg-blue-500 " + FOCUS +
    // Disabled = SMART System Button State=Disabled: blue-600 at 40 % opacity (Figma 28400:43229), not blue-300.
    " disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-blue-600 dark:bg-blue-500 dark:shadow-none dark:hover:bg-blue-400 dark:disabled:hover:bg-blue-500 sm:w-50";
  var BTN_SECONDARY_XL =
    "inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-white px-3.5 py-2.5 text-base font-semibold text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 " + FOCUS +
    " dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/10 dark:hover:bg-white/20 sm:w-50";
  var BTN_SECONDARY_MD =
    "inline-flex shrink-0 cursor-pointer items-center rounded-md bg-white px-2.5 py-1.5 text-sm font-semibold text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 " + FOCUS +
    " dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/10 dark:hover:bg-white/20";
  // Radio Group/Card (Figma 28416:7503): px-6 py-4, rounded-lg, shadow-xs; checked = 2px blue-600 border.
  var RADIO_CARD =
    "relative flex cursor-pointer items-center rounded-lg border border-gray-200 bg-white px-4 py-4 text-gray-900 shadow-xs sm:px-6 hover:bg-gray-50 " +
    "has-checked:border-blue-600 has-checked:ring-1 has-checked:ring-blue-600 has-checked:ring-inset " +
    "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-600 " +
    "dark:border-white/10 dark:bg-white/5 dark:text-white dark:shadow-none dark:hover:bg-white/10 dark:has-checked:border-blue-400 dark:has-checked:ring-blue-400 dark:has-focus-visible:outline-blue-400";

  /* ---------- icons ---------- */

  var ICON = {
    chevronRight: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>',
    chevronLeft: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M11.78 5.22a.75.75 0 0 1 0 1.06L8.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06l-4.25-4.25a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0Z" clip-rule="evenodd" /></svg>',
    chevronDown: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>',
    info: function (cls) {
      return '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" clip-rule="evenodd" /></svg>';
    },
    building: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-blue-600 dark:text-blue-400"><path fill-rule="evenodd" d="M4 16.5v-13h-.25a.75.75 0 0 1 0-1.5h12.5a.75.75 0 0 1 0 1.5H16v13h.25a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1-.75-.75v-2.5a.75.75 0 0 0-.75-.75h-2.5a.75.75 0 0 0-.75.75v2.5a.75.75 0 0 1-.75.75h-3.5a.75.75 0 0 1 0-1.5H4Zm3-11a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5v-1ZM7.5 9a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5h-1ZM11 5.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5v-1Zm.5 3.5a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5h-1Z" clip-rule="evenodd" /></svg>',
    spinner: '<svg class="size-5 animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4Z"></path></svg>',
  };

  // Progress bullets = onboarding-substeps.js bullet() (Figma Progress Indicator/Bullet: check / ringed dot / gray dot).
  var ASSETS = "../../assets/onboarding/";
  var DARK = '<span class="hidden size-5 shrink-0 items-center justify-center dark:flex">';
  var CHECK = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-3 text-white"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg>';
  function bullet(stateName) {
    if (stateName === "done") {
      return '<img src="' + ASSETS + 'substep-complete.svg" alt="" width="20" height="20" class="size-5 shrink-0 dark:hidden">' +
        DARK + '<span class="flex size-4 items-center justify-center rounded-full bg-blue-500">' + CHECK + "</span></span>";
    }
    if (stateName === "current") {
      return '<img src="' + ASSETS + 'substep-current.svg" alt="" width="20" height="20" class="size-5 shrink-0 dark:hidden">' +
        DARK + '<span class="block size-2.5 rounded-full bg-blue-500 ring-4 ring-blue-500/30"></span></span>';
    }
    return '<span class="flex size-5 shrink-0 items-center justify-center"><span class="block size-2.5 rounded-full bg-gray-200 dark:bg-white/10"></span></span>';
  }

  /* ---------- fields (Figma order) ---------- */

  var BUSINESS_FIELDS = [
    { id: "legalName", label: "Business Legal Name", autocomplete: "organization", col: "sm:col-start-1" },
    { id: "legalAddress", label: "Business Legal Address", autocomplete: "street-address", col: "sm:col-span-2" },
    { id: "country", label: "Country", type: "country", col: "sm:col-start-1" },
    { id: "city", label: "City", autocomplete: "address-level2", col: "sm:col-start-1" },
    { id: "state", label: "State / Province", type: "select", options: "states" },
    { id: "zip", label: "Zip / Postal Code", autocomplete: "postal-code", col: "sm:col-start-1" },
    { id: "email", label: "Main Business Email Address", type: "email", autocomplete: "email", placeholder: "yourbusiness@example.com", col: "sm:col-start-1",
      info: "Please ensure this is the email address of the administrator for the business listed above." },
    { id: "phone", label: "Main Business Phone Number", type: "tel", autocomplete: "tel", placeholder: "+1 (000) 000-0000" },
  ];
  // United Kingdom (Andrian 2026-12-01 screenshot): no State / Province, "City / Town", "Postcode", phones +44 0000 000000.
  var UK = "United Kingdom";
  var UK_LABELS = { city: "City / Town", zip: "Postcode" };
  var UK_PHONE = "+44 0000 000000";

  // Canada (Andrian 2026-12-01): same layout as the US, State / Province lists the provinces and territories.
  var CA = "Canada";
  var CA_PROVINCES = ["Alberta", "British Columbia", "Manitoba", "New Brunswick", "Newfoundland and Labrador", "Northwest Territories",
    "Nova Scotia", "Nunavut", "Ontario", "Prince Edward Island", "Quebec", "Saskatchewan", "Yukon"];

  function isUK() {
    return state.business.country === UK;
  }

  // A field as Step 1 / Step 3 show it for the chosen Country (null = not shown).
  function forCountry(f) {
    if (f.id === "state" && f.options && state.business.country === CA) return Object.assign({}, f, { options: "provinces" });
    if (!isUK()) return f;
    if (f.id === "state" && f.options) return null;
    if (UK_LABELS[f.id]) return Object.assign({}, f, { label: UK_LABELS[f.id] });
    if (f.type === "tel") return Object.assign({}, f, { placeholder: UK_PHONE });
    return f;
  }

  var CONTACT_FIELDS = [
    { id: "firstName", label: "First Name", autocomplete: "given-name" },
    { id: "lastName", label: "Last Name", autocomplete: "family-name" },
    { id: "role", label: "What's your role within the business?", autocomplete: "organization-title", col: "sm:col-start-1" },
    // Figma 28416:7678: the email from Step 1, read-only.
    { id: "email", label: "Email Address", type: "email", disabled: true, col: "sm:col-start-1" },
    { id: "phone", label: "Phone Number", type: "tel", autocomplete: "tel", placeholder: "+1 (242) 112-3213" },
  ];

  var state;
  var data = { matches: [], states: [], provinces: [], countries: ["United States"], agreements: [], support: {} };
  var refs = {};

  /* ---------- helpers ---------- */

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function blankState() {
    return {
      version: 1,
      step: 1,
      reached: 1,
      business: { legalName: "", legalAddress: "", country: "United States", city: "", state: "", zip: "", email: "", phone: "" },
      consents: {},
      reviewed: {},
      matchId: null,
      scenario: "many",
      match: null,
      manualReview: false,
      emailFromEnroll: false, // business email came from the Enroll entry: read-only
      newBusiness: false, // "Set Up a New Business" (?new=1): added to the signed-in user's businesses
      businessId: null, // id of that new business (shell.js / se_business_v1)
      number: null, // its demo ID number
      contact: { firstName: "", lastName: "", role: "", email: "", phone: "" },
      prefill: null,
      submittedAt: null,
    };
  }

  function load() {
    var saved = null;
    try {
      saved = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY));
    } catch (e) {
      saved = null;
    }
    var s = blankState();
    if (saved && saved.version === 1) {
      Object.keys(s).forEach(function (k) {
        if (saved[k] === undefined) return;
        s[k] = s[k] && typeof s[k] === "object" && !Array.isArray(s[k]) ? Object.assign(s[k], saved[k] || {}) : saved[k];
      });
    }
    return s;
  }

  function save() {
    state.prefill = computePrefill();
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      /* private mode: keep going in memory */
    }
  }

  function computePrefill() {
    var b = state.business;
    var m = state.match;
    return {
      legalName: m ? m.name : b.legalName,
      legalAddress: m ? m.legalAddress : b.legalAddress,
      country: m ? m.country : b.country,
      city: m ? m.city : b.city,
      state: m ? m.state : b.state,
      zip: m ? m.zip : b.zip,
      email: b.email,
      phone: b.phone,
    };
  }

  /* ---------- markup ---------- */

  // Country: el-select with flags (same pattern as ownership.js; Andrian 2026-11-30 screenshot). Values stay the
  // short names the application prefill uses; labels are the ISO names shown in the list.
  var FLAGS = "../../../assets/icons/consumer-portal/flags/";
  var COUNTRIES = [
    { value: "Canada", label: "Canada", flag: "ca-20.svg" },
    { value: "United Kingdom", label: "United Kingdom of Great Britain and Northern Ireland (the)", flag: "gb-20.svg" },
    { value: "United States", label: "United States of America (the)", flag: "us-20.svg" },
  ];
  // Select chevron = Figma Text Field [New] 30609:43779: Icon20/Solid/Chevron down, 20px, gray-400 (hover gray-500),
  // same as Business Information (Andrian 2026-11-30: "verifică icon selector").
  var SELECT_CHEVRON = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="pointer-events-none col-start-1 row-start-1 size-5 self-center justify-self-end text-gray-400 group-hover/select:text-gray-500 group-disabled/select:text-gray-300 dark:text-gray-500 dark:group-hover/select:text-gray-300 dark:group-disabled/select:text-gray-500"><path fill-rule="evenodd" clip-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" /></svg>';
  var SELECT_TRIGGER =
    "grid h-10 w-full cursor-default grid-cols-1 items-center rounded-md bg-white py-0 pr-3 pl-3 text-left text-base/6 text-gray-900 shadow-xs " +
    "outline-1 -outline-offset-1 outline-gray-300 hover:outline-gray-400 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 " +
    "aria-invalid:outline-red-300 dark:bg-white/5 dark:text-white dark:outline-white/15 dark:hover:outline-white/20 dark:focus-visible:outline-blue-500";
  var SELECT_OPTIONS =
    "max-h-60 w-(--button-width) overflow-auto rounded-md bg-white py-1 divide-y divide-gray-100 dark:divide-white/5 text-base shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(1)] " +
    "transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none " +
    "dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10";
  var SELECT_OPTION =
    "group/option relative block cursor-default py-3 pr-11 pl-4 text-sm/5 font-medium text-gray-900 select-none focus:bg-gray-50 focus:outline-hidden aria-selected:bg-gray-100 dark:text-white dark:focus:bg-white/5 dark:aria-selected:bg-white/10";
  var CHECK = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg>';

  // el-select field (Country with flags, State / Province plain). Empty value = empty trigger (no placeholder).
  function elSelectHtml(id, common, value, list) {
    var options = list.map(function (o) {
      return (
        '<el-option value="' + esc(o.value) + '" class="' + SELECT_OPTION + '">' +
        '<span class="flex min-w-0 items-center gap-2">' +
        (o.flag ? '<span class="relative inline-flex h-5 w-7 shrink-0 overflow-hidden rounded-xs ring-1 ring-black/10 dark:ring-white/10"><img src="' + FLAGS + o.flag + '" alt="" class="size-full object-cover"></span>' : "") +
        '<span class="block truncate font-medium group-aria-selected/option:font-semibold in-[el-selectedcontent]:font-medium!">' + esc(o.label) + "</span></span>" +
        '<span class="absolute inset-y-0 right-0 flex items-center pr-4 text-green-500 group-not-aria-selected/option:hidden in-[el-selectedcontent]:hidden dark:text-green-400">' + CHECK + "</span>" +
        "</el-option>"
      );
    }).join("");
    return (
      '<el-select' + common + (value ? ' value="' + esc(value) + '"' : "") + ' class="block">' +
      '<button type="button" aria-labelledby="' + id + '-label" aria-invalid="false" class="' + SELECT_TRIGGER + '">' +
      '<el-selectedcontent class="col-start-1 row-start-1 flex min-w-0 items-center gap-2 pr-7"></el-selectedcontent>' +
      SELECT_CHEVRON +
      "</button>" +
      '<el-options anchor="bottom start" popover class="' + SELECT_OPTIONS + '">' + options + "</el-options>" +
      "</el-select>"
    );
  }

  // Information circle + tooltip above it, centred (same as the Sign in code tooltip).
  function infoTip(tipId, text) {
    return (
      '<span class="group/info relative inline-flex size-5 items-center justify-center">' +
      '<span tabindex="0" role="button" aria-describedby="' + tipId + '" class="inline-flex cursor-help rounded-full text-gray-400 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:text-white dark:focus-visible:outline-blue-400">' +
      '<span class="sr-only">More information</span>' + ICON.info("size-4.5") + "</span>" +
      '<span id="' + tipId + '" role="tooltip" class="pointer-events-none invisible absolute bottom-full left-1/2 z-30 mb-2 w-max max-w-72 -translate-x-1/2 rounded-lg bg-gray-900 px-3 py-2.5 text-left text-sm/5 font-normal text-gray-100 opacity-0 shadow-lg transition-opacity duration-150 group-hover/info:visible group-hover/info:opacity-100 group-has-focus-visible/info:visible group-has-focus-visible/info:opacity-100 sm:max-w-86 dark:bg-gray-950 dark:ring-1 dark:ring-white/10">' +
      esc(text) + "</span></span>"
    );
  }

  function fieldHtml(prefix, f, value) {
    var F = window.OBField;
    var id = "su-" + prefix + "-" + f.id;
    var control;
    var common = ' id="' + id + '" name="' + f.id + '" data-su-field="' + prefix + "." + f.id + '" aria-invalid="false" aria-describedby="' + id + '-error"';
    if (f.type === "country") {
      control = elSelectHtml(id, common, value || "United States", COUNTRIES);
    } else if (f.type === "select") {
      control = elSelectHtml(id, common, value, (data[f.options] || []).map(function (o) { return { value: o, label: o }; }));
    } else if (f.type === "native-select") {
      var list = data[f.options] || [];
      var empty = !value;
      control =
        '<select' + common + ' data-empty="' + empty + '" class="' + F.INPUT +
        " cursor-pointer appearance-none pr-10 aria-invalid:pr-16 data-[empty=true]:font-normal data-[empty=true]:text-gray-400 dark:data-[empty=true]:text-gray-500 aria-invalid:data-[empty=true]:text-red-300" +
        (f.flag ? " pl-10" : "") + '">' +
        (f.flag ? "" : '<option value="">Select</option>') +
        list.map(function (o) {
          return '<option' + (o === value ? " selected" : "") + ">" + esc(o) + "</option>";
        }).join("") +
        "</select>" +
        (f.flag
          ? '<span aria-hidden="true" class="pointer-events-none absolute top-1/2 left-3 block h-3.75 w-5 -translate-y-1/2 overflow-hidden rounded-xs shadow-xs">' +
            '<img src="' + ASSETS + 'flag-us.svg" alt="" width="20" height="15" class="block size-full"></span>'
          : "") +
        ICON.chevronDown +
        F.errorIcon("right-10!");
    } else {
      control =
        '<input' + common + ' type="' + (f.type || "text") + '"' +
        (f.autocomplete ? ' autocomplete="' + f.autocomplete + '"' : "") +
        (f.type === "tel" ? ' inputmode="tel"' : "") +
        (f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : "") +
        (f.disabled ? " disabled" : "") +
        ' value="' + esc(value) + '" class="' + F.INPUT + '">' +
        F.errorIcon();
    }
    return (
      '<div class="flex min-w-0 flex-col gap-1' + (f.col ? " " + f.col : "") + '">' +
      (f.info
        ? '<div class="flex items-center gap-1.5"><label for="' + id + '" class="' + F.LABEL + '">' + esc(f.label) + "</label>" + infoTip(id + "-tip", f.info) + "</div>"
        : f.type === "country" || f.type === "select"
          ? '<span id="' + id + '-label" class="' + F.LABEL + '">' + esc(f.label) + "</span>"
          : '<label for="' + id + '" class="' + F.LABEL + '">' + esc(f.label) + "</label>") +
      '<div class="relative">' + control + "</div>" +
      '<p id="' + id + '-error" class="hidden ' + F.ERROR_TEXT + '"></p>' +
      "</div>"
    );
  }

  // Figma 28400:43229: title text-4xl/font-extrabold gray-800, subtitle text-lg/font-medium gray-900 (Andrian 2026-11-30).
  function headingHtml(title, subtitle, text) {
    return (
      '<h1 tabindex="-1" data-su-heading class="text-3xl/9 font-extrabold tracking-normal text-gray-800 sm:text-4xl/10 dark:text-white focus:outline-none">' + esc(title) + "</h1>" +
      '<div class="flex flex-col gap-5">' +
      '<div class="flex flex-col gap-2">' +
      (subtitle ? '<h2 class="text-lg/6 font-medium text-gray-900 dark:text-white">' + esc(subtitle) + "</h2>" : "") +
      text +
      "</div>" +
      '<div class="h-px w-full bg-gray-200 dark:bg-white/10"></div>' +
      "</div>"
    );
  }

  function renderStep1() {
    var b = state.business;
    refs.steps[1].innerHTML =
      headingHtml(
        "First things first: Tell us about your business",
        "Business Information",
        '<p class="type-description text-tertiary">We need some information to verify the authenticity of your company before you can start using SMART Hub. The information you provide will be reviewed by our compliance team.</p>'
      ) +
      '<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-x-6">' +
      BUSINESS_FIELDS.map(function (f) {
        if (f.id === "email" && state.emailFromEnroll) f = Object.assign({}, f, { disabled: true });
        // Every field is rendered; applyCountry() hides State and swaps labels / placeholders for the United Kingdom.
        return '<div class="contents" data-su-wrap="' + f.id + '">' + fieldHtml("business", f, b[f.id]) + "</div>";
      }).join("") +
      "</div>" +
      // Consent of Terms (Figma 28400:43326): Review opens the text; the checkbox shows once accepted.
      '<div class="flex w-full flex-col gap-3 pt-8 sm:max-w-161.5">' +
      '<p class="flex items-center gap-1">' + ICON.info("size-4 shrink-0 text-gray-400 dark:text-gray-500") +
      '<span class="type-caption text-tertiary">Must review Terms of Use and Privacy Policy before proceeding to the next step.</span></p>' +
      '<ul data-su-consents role="list" class="flex w-full flex-col divide-y divide-gray-200 overflow-hidden rounded-lg border border-gray-200 dark:divide-white/10 dark:border-white/10"></ul>' +
      "</div>" +
      '<div class="flex flex-col gap-6 border-t border-gray-200 pt-6 sm:flex-row sm:items-center sm:justify-end dark:border-white/10">' +
      '<p class="type-body text-tertiary">Only two more steps to go!</p>' +
      '<button type="submit" data-su-next="1" disabled class="' + BTN_PRIMARY_XL + '">Next Step' + ICON.chevronRight + "</button>" +
      "</div>";

    var list = refs.steps[1].querySelector("[data-su-consents]");
    list.innerHTML = consentsHtml();
    list.addEventListener("click", function (event) {
      // The document opens in a new tab (the link's own target); the row then shows its checkbox.
      var review = event.target.closest("[data-su-review]");
      if (!review) return;
      var id = review.getAttribute("data-su-review");
      state.reviewed = state.reviewed || {};
      if (state.reviewed[id]) return;
      state.reviewed[id] = true;
      save();
      setTimeout(function () {
        list.innerHTML = consentsHtml();
        var box = list.querySelector('[data-su-agree="' + id + '"]');
        if (box) box.focus();
      }, 0);
    });
    list.addEventListener("change", function (event) {
      var box = event.target.closest("[data-su-agree]");
      if (!box) return;
      state.consents = state.consents || {};
      state.consents[box.getAttribute("data-su-agree")] = !!box.checked;
      save();
      updateStep1Next();
    });
    updateStep1Next();
  }

  // Consent of Terms (Figma 28400:43349): Review opens the document in a new tab (Andrian 2026-11-30, same as the
  // Submit step of the application); once reviewed, the row shows its checkbox and ticking it gives consent.
  var TERMS = [
    { id: "terms", name: "Terms of Use", href: "https://smart-enroll.com/terms-of-use/EN" },
    { id: "privacy", name: "Privacy Policy", href: "https://smart-enroll.com/privacy-policy/EN" },
  ];
  var CONSENT_LINK = "rounded text-blue-600 hover:text-blue-700 hover:underline " + FOCUS + " dark:text-blue-400 dark:hover:text-blue-300";

  function consentsHtml() {
    var reviewed = state.reviewed || {};
    var agreed = state.consents || {};
    return TERMS.map(function (t) {
      var open = ' href="' + t.href + '" target="_blank" rel="noopener noreferrer" data-su-review="' + t.id + '"';
      var right = reviewed[t.id] || agreed[t.id]
        ? '<app-checkbox bare data-su-agree="' + t.id + '"' + (agreed[t.id] ? " checked" : "") + ' aria-label="Consent to the ' + t.name + '"></app-checkbox>'
        : "<a" + open + ' class="shrink-0 text-xs leading-4 font-semibold ' + CONSENT_LINK + '">Review<span class="sr-only"> the ' + t.name + " (opens in a new tab)</span></a>";
      return '<li class="flex items-center gap-6 p-3.5">' +
        '<p class="min-w-0 flex-1 text-xs leading-4 font-medium text-gray-700 dark:text-gray-300">I’ve read and consent to the ' +
        "<a" + open + ' class="' + CONSENT_LINK + '">' + t.name + '<span class="sr-only"> (opens in a new tab)</span></a>.</p>' +
        right + "</li>";
    }).join("");
  }

  function consentsDone() {
    var c = state.consents || {};
    return !!(c.terms && c.privacy);
  }

  function updateStep1Next() {
    var btn = refs.steps && refs.steps[1].querySelector('[data-su-next="1"]');
    if (btn) btn.disabled = !consentsDone();
  }

  function matchHtml(m) {
    var address = m.legalAddress + ", " + m.city + " " + m.zip;
    return (
      '<label class="' + RADIO_CARD + '">' +
      '<input type="radio" name="su-match" value="' + esc(m.id) + '"' + (state.matchId === m.id ? " checked" : "") + ' class="sr-only">' +
      '<span class="flex min-w-0 flex-1 flex-col gap-1">' +
      '<span class="type-label-large text-default">' + esc(m.name) + "</span>" +
      '<span class="flex min-w-0 items-start gap-1">' + ICON.building +
      '<span class="min-w-0 flex-1 truncate type-body text-tertiary" title="' + esc(address) + '">' + esc(address) + "</span></span>" +
      "</span></label>"
    );
  }

  function renderStep2() {
    // The name on Step 1 may have changed since the pick: keep the picked record in step with the new list.
    if (state.matchId) pickMatch(state.matchId);
    if (scenario().count === 0) {
      // No record found (Andrian 2026-11-30 screenshot): heading + note only; Next Step goes on to the manual procedure.
      refs.steps[2].innerHTML =
        '<h1 tabindex="-1" data-su-heading class="text-3xl/9 font-extrabold tracking-normal text-gray-800 sm:text-4xl/10 dark:text-white focus:outline-none">Is this your business? If so, click on the link below.</h1>' +
        '<div class="rounded-md bg-blue-50 p-4 dark:bg-blue-400/10">' +
        '<p class="type-body text-blue-700 dark:text-blue-300">We cannot locate your business at this time, please provide further information.</p></div>' +
        footerHtml(2);
      return;
    }
    refs.steps[2].innerHTML =
      headingHtml(
        "Is this your business? If so, click on the link below.",
        "",
        '<p class="type-body-large text-secondary">Here’s what our search found. Don’t worry if we didn’t find your business, you can input the information that we need for our onboarding process.</p>'
      ) +
      '<fieldset class="flex min-w-0 flex-col gap-4" aria-describedby="su-match-error">' +
      '<legend class="sr-only">Business records found</legend>' +
      '<div class="flex gap-3 rounded-md bg-blue-50 p-4 dark:bg-blue-400/10">' + ICON.info("size-5 shrink-0 text-blue-500 dark:text-blue-400") +
      '<p class="type-body text-blue-700 dark:text-blue-300">If the address for your company record is outdated you’ll be able to update it at a later stage.</p></div>' +
      matchesFor(state.business.legalName).map(matchHtml).join("") +
      "</fieldset>" +
      // TODO(confirm): Figma shows no state for Next Step without a pick; the prototype asks for one.
      '<p id="su-match-error" role="alert" class="hidden ' + window.OBField.ERROR_TEXT + '">Select your business, or choose “My business is not listed”</p>' +
      '<div class="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center sm:gap-6">' +
      '<button type="button" data-su-no-match class="' + BTN_SECONDARY_MD + ' self-start">My business is not listed</button>' +
      '<p class="flex items-start gap-2">' + ICON.info("size-5 shrink-0 text-gray-400 dark:text-gray-500") +
      '<span class="type-body text-secondary">Manual procedure may extend processing time</span></p>' +
      "</div>" +
      footerHtml(2);
    updateStep2Next();
  }

  // Step 2 Next Step stays disabled until a record is picked (Andrian 2026-11-30); "No match" has nothing to pick.
  function updateStep2Next() {
    var btn = refs.steps && refs.steps[2].querySelector('[data-su-next="2"]');
    if (btn) btn.disabled = scenario().count > 0 && !state.matchId;
  }

  function renderStep3() {
    var c = state.contact;
    c.email = state.business.email;
    if (!c.phone) c.phone = state.business.phone;
    refs.steps[3].innerHTML =
      headingHtml(
        "Tell us how to contact you",
        "Your Contact Information",
        '<p class="type-description text-tertiary">Let our onboarding team know how to get in touch with you if they have any questions or need additional information.</p>'
      ) +
      '<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-x-6">' +
      CONTACT_FIELDS.map(function (f) { return fieldHtml("contact", forCountry(f), c[f.id]); }).join("") +
      "</div>" +
      footerHtml(3);
  }

  function footerHtml(step) {
    return (
      '<div class="mt-4 flex flex-col-reverse gap-3 border-t border-gray-200 pt-6 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">' +
      '<button type="button" data-su-back="' + step + '" class="' + BTN_SECONDARY_XL + '">' + ICON.chevronLeft + "Back</button>" +
      '<button type="submit" data-su-next="' + step + '" class="' + BTN_PRIMARY_XL + '">Next Step' + ICON.chevronRight + "</button>" +
      "</div>"
    );
  }

  function renderBullets() {
    var step = state.step;
    refs.label.textContent = "Step " + step + " of 3";
    refs.bullets.innerHTML = [1, 2, 3].map(function (i) {
      var s = i < step ? "done" : i === step ? "current" : "next";
      var text = "Step " + i + (s === "done" ? ", completed" : s === "current" ? ", current" : "");
      return '<li class="flex"' + (s === "current" ? ' aria-current="step"' : "") + '><span class="sr-only">' + text + "</span>" + bullet(s) + "</li>";
    }).join("");
  }

  /* ---------- validation ---------- */

  function fieldsOf(step) {
    return Array.prototype.slice.call(refs.steps[step].querySelectorAll("[data-su-field]"));
  }

  function labelOf(field) {
    var l = document.querySelector('label[for="' + field.id + '"]') || document.getElementById(field.id + "-label");
    return l ? l.textContent : "This field";
  }

  function messageFor(field) {
    if (field.disabled || field.closest("[hidden]")) return "";
    var v = String(field.value || "").trim();
    if (!v) return labelOf(field) + " is required";
    // TODO(confirm): Figma has no invalid-email message; wording from the SD virtual card form.
    if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return "Enter a valid email address";
    return "";
  }

  function showError(field, msg) {
    window.OBField.setError(field, !!msg, document.getElementById(field.id + "-error"), msg);
    // el-select: the red outline lives on its trigger button.
    if (field.tagName === "EL-SELECT") field.querySelector("button").setAttribute("aria-invalid", msg ? "true" : "false");
  }

  function validate(step) {
    var first = null;
    fieldsOf(step).forEach(function (field) {
      var msg = messageFor(field);
      showError(field, msg);
      if (msg && !first) first = field;
    });
    if (first) (first.tagName === "EL-SELECT" ? first.querySelector("button") : first).focus();
    return !first;
  }

  /* ---------- navigation ---------- */

  function show(step, opts) {
    opts = opts || {};
    step = Math.max(1, Math.min(step, state.reached));
    state.step = step;
    save();
    if (step === 2) renderStep2();
    // The Search results demo widget belongs to Step 2 only (Andrian 2026-11-30); on phones the page keeps room under it.
    var demo = document.getElementById("su-demo");
    if (demo) demo.hidden = step !== 2;
    var main = document.getElementById("su-main");
    if (main) main.classList.toggle("pb-16", step === 2);
    if (step === 3) renderStep3();
    [1, 2, 3].forEach(function (i) { refs.steps[i].hidden = i !== step; });
    renderBullets();
    var url = new URL(window.location.href);
    url.searchParams.set("step", String(step));
    if (opts.push) window.history.pushState({ step: step }, "", url);
    else window.history.replaceState({ step: step }, "", url);
    if (opts.focus) {
      window.scrollTo(0, 0);
      var h = refs.steps[step].querySelector("[data-su-heading]");
      if (h) h.focus({ preventScroll: true });
    }
  }

  function go(step) {
    state.reached = Math.max(state.reached, step);
    show(step, { push: true, focus: true });
  }

  function next(step) {
    if (step === 1) {
      if (!consentsDone()) return;
      if (validate(1)) go(2);
    } else if (step === 2) {
      if (scenario().count === 0) { noMatch(); return; }
      var picked = refs.steps[2].querySelector('input[name="su-match"]:checked');
      var err = document.getElementById("su-match-error");
      if (!picked) {
        err.classList.remove("hidden");
        var firstRadio = refs.steps[2].querySelector('input[name="su-match"]');
        if (firstRadio) firstRadio.focus();
        return;
      }
      err.classList.add("hidden");
      go(3);
    } else if (step === 3) {
      if (!validate(3)) return;
      submit();
    }
  }

  function submit() {
    var btn = refs.steps[3].querySelector('[data-su-next="3"]');
    var back = refs.steps[3].querySelector('[data-su-back="3"]');
    btn.disabled = true;
    back.disabled = true;
    btn.setAttribute("aria-busy", "true");
    btn.innerHTML = ICON.spinner + "<span>Next Step</span>";
    state.submittedAt = new Date().toISOString();
    // Every signed-up business gets its own id + demo ID number (Set Up a New Business already has them).
    if (!state.businessId) {
      state.businessId = "biz_su_" + Date.now().toString(36);
      state.number = String(100000000 + Math.floor(Math.random() * 900000000));
    }
    save();
    remember();
    // The application opens on the business just signed up.
    try {
      if (state.businessId) window.sessionStorage.setItem("se_business_v1", JSON.stringify(state.businessId));
      else window.sessionStorage.removeItem("se_business_v1");
    } catch (e) { /* storage off */ }
    var delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 900;
    window.setTimeout(function () {
      window.location.href = APPLICATION_URL;
    }, delay);
  }

  // The business is saved on the account email (Andrian 2026-12-01): Sign in with that email lists it again and the
  // application's Business Change menu keeps it after Sign out. localStorage `se_enrolled_v1`
  // { "<email>": [{ id, number, name, status, prefill, createdAt }] } (newest first); sessionStorage `se_account_v1`
  // { email, enrolledOnly } = who is in the application (enrolledOnly: only the saved businesses, no demo ones).
  var ENROLLED_KEY = "se_enrolled_v1";
  var ACCOUNT_KEY = "se_account_v1";

  function readJson(kind, key) {
    try { return JSON.parse(window[kind].getItem(key)); } catch (e) { return null; }
  }

  function writeJson(kind, key, value) {
    try { window[kind].setItem(key, JSON.stringify(value)); } catch (e) { /* storage off: this tab only */ }
  }

  function accountEmail() {
    var acc = readJson("sessionStorage", ACCOUNT_KEY);
    var signin = readJson("sessionStorage", "se_signin_v1");
    // Enroll now: the verified email. Set Up a New Business: the signed-in account.
    if (state.emailFromEnroll && state.business.email) return state.business.email;
    if (state.newBusiness) return (acc && acc.email) || (signin && signin.email) || state.business.email || state.contact.email;
    return state.business.email || state.contact.email;
  }

  function remember() {
    var email = String(accountEmail() || "").trim().toLowerCase();
    if (!email) return;
    var p = state.prefill || {};
    var record = {
      id: state.businessId,
      number: state.number || "",
      name: String(p.legalName || state.business.legalName || "").trim(),
      status: "pending-enrollment-data",
      prefill: state.prefill,
      contact: state.contact, // Applicant Information in the application (Step 3)
      createdAt: state.submittedAt,
    };
    var all = readJson("localStorage", ENROLLED_KEY);
    if (!all || typeof all !== "object" || Array.isArray(all)) all = {};
    var list = Array.isArray(all[email]) ? all[email] : [];
    all[email] = [record].concat(list.filter(function (r) { return r && r.id !== record.id; }));
    writeJson("localStorage", ENROLLED_KEY, all);
    var acc = readJson("sessionStorage", ACCOUNT_KEY);
    var keep = state.newBusiness && acc && acc.email === email;
    writeJson("sessionStorage", ACCOUNT_KEY, { email: email, enrolledOnly: keep ? !!acc.enrolledOnly : !state.newBusiness });
  }

  // Step 2 results follow the Business Legal Name typed on Step 1 (Andrian 2026-11-30): the first record is the name as
  // typed, the others are the usual look-alikes (Co., COMPANY, GROUP, LLC). Addresses stay the demo ones from the JSON.
  var SUFFIX = /[\s,]+(l\.?l\.?c\.?|inc\.?|incorporated|corp\.?|corporation|co\.?|company|ltd\.?|limited|group)$/i;
  var TEMPLATE_BASE = /brightline supply/i;
  function matchesFor(name) {
    var count = scenario().count;
    var typed = String(name || "").trim().replace(/\s+/g, " ");
    if (!typed) return data.matches.slice(0, count);
    var base = typed;
    while (SUFFIX.test(base)) base = base.replace(SUFFIX, "");
    base = base.replace(/[\s,.]+$/, "") || typed;
    return data.matches.map(function (m, i) {
      var upper = m.name === m.name.toUpperCase();
      var name = i === 0 ? typed : m.name.replace(TEMPLATE_BASE, upper ? base.toUpperCase() : base);
      return Object.assign({}, m, { name: name });
    }).slice(0, count);
  }

  // Demo widget (prototype only, bottom-right like Sign in "Demo emails"): how many records the search finds.
  var SCENARIOS = [
    { id: "none", label: "No match", hint: "We cannot locate your business → manual procedure", count: 0 },
    { id: "one", label: "One match", hint: "Only the name as typed", count: 1 },
    { id: "few", label: "A few matches", hint: "3 look-alike records", count: 3 },
    { id: "many", label: "Many matches", hint: "12 look-alike records", count: Infinity },
  ];
  function scenario() {
    return SCENARIOS.filter(function (x) { return x.id === state.scenario; })[0] || SCENARIOS[3];
  }

  function pickMatch(id) {
    var m = matchesFor(state.business.legalName).filter(function (x) { return x.id === id; })[0] || null;
    state.matchId = m ? m.id : null;
    state.match = m ? Object.assign({}, m) : null;
    if (m) state.manualReview = false;
    var err = document.getElementById("su-match-error");
    if (err) err.classList.add("hidden");
    save();
    updateStep2Next();
  }

  function noMatch() {
    state.matchId = null;
    state.match = null;
    state.manualReview = true;
    refs.steps[2].querySelectorAll('input[name="su-match"]').forEach(function (r) { r.checked = false; });
    updateStep2Next();
    var err = document.getElementById("su-match-error");
    if (err) err.classList.add("hidden");
    go(3);
  }

  /* ---------- Contact Us (TODO(confirm): no SMART Enroll Contact Us frame; SMART Hub support from smart-enroll.json) ---------- */

  function openContact() {
    var M = window.OBModal;
    var phone = data.support.phone || "";
    var email = data.support.email || "";
    var link = "type-label text-brand hover:underline";
    function row(label, valueHtml, value) {
      return '<div class="flex flex-col gap-0.5"><dt class="type-body text-tertiary">' + label + "</dt>" +
        '<dd class="flex items-center gap-3.5"><span class="min-w-0 flex-1 truncate">' + valueHtml + "</span>" + M.copyButton(label, value) + "</dd></div>";
    }
    M.open(
      '<div class="flex flex-col items-center gap-6 px-6 pb-6">' +
        '<div class="flex w-full flex-col items-center gap-4">' +
          M.illustration("icon-menu-lined.svg", "bg-blue-50 dark:bg-blue-500/10") +
          '<h2 id="su-contact-title" class="type-title-modal w-full text-center text-default">Contact Us</h2>' +
          '<p class="type-description text-center text-tertiary">Contact a Transcard SMART Specialist to help</p>' +
        "</div>" +
        '<dl class="flex w-full flex-col gap-2">' +
          row("Phone Number", '<a href="tel:' + esc(phone.replace(/[^\d+]/g, "")) + '" class="' + link + '">' + esc(phone) + "</a>", phone) +
          row("Email Address", '<a href="mailto:' + esc(email) + '" class="' + link + '">' + esc(email) + "</a>", email) +
        "</dl>" +
      "</div>",
      "su-contact-title",
      { footer: '<div class="flex flex-col px-6 pb-6"><button type="button" data-ob-modal-close class="' + BTN_PRIMARY_XL.replace(" sm:w-50", "") + '">OK</button></div>' }
    );
  }

  /* ---------- events ---------- */

  function maskPhone(value) {
    var raw = String(value || "").trim();
    var d = raw.replace(/\D/g, "");
    if (isUK()) {
      // +44 0000 000000 (Andrian 2026-12-01). A number typed for the US drops its +1 first.
      if (/^\+1\b|^\+1 \(/.test(raw)) d = d.slice(1);
      else if (d.slice(0, 2) === "44") d = d.slice(2);
      if (d.charAt(0) === "0") d = d.slice(1); // 020 7946 0958 → +44 2079 460958 (no trunk 0 after +44)
      d = d.slice(0, 10);
      if (!d) return "";
      return "+44 " + d.slice(0, 4) + (d.length > 4 ? " " + d.slice(4) : "");
    }
    if (/^\+44/.test(raw)) d = d.slice(2);
    else if (d.charAt(0) === "1") d = d.slice(1);
    d = d.slice(0, 10);
    if (!d) return "";
    var out = "+1 (" + d.slice(0, 3);
    if (d.length > 3) out += ") " + d.slice(3, 6);
    if (d.length > 6) out += "-" + d.slice(6);
    return out;
  }

  function onInput(event) {
    var field = event.target.closest("[data-su-field]");
    if (!field) return;
    var parts = field.getAttribute("data-su-field").split(".");
    // Phone fields format as you type: +1 (512) 555-0182 (same mask as the application; Andrian 2026-11-30).
    if (field.type === "tel") {
      var masked = maskPhone(field.value);
      if (masked !== field.value) field.value = masked;
    }
    state[parts[0]][parts[1]] = field.value;
    if (parts[0] === "business" && parts[1] === "country") applyCountry();
    if (field.tagName === "SELECT") field.setAttribute("data-empty", String(!field.value));
    // Clear the error as soon as the field is fixed (re-checked on Next Step).
    if (field.getAttribute("aria-invalid") === "true" && !messageFor(field)) showError(field, "");
    save();
  }

  // Step 1 follows the Country: the United Kingdom hides State / Province (and forgets it), renames City and Zip and
  // formats the phone as +44 0000 000000; the other countries keep the US layout.
  function applyCountry() {
    var step = refs.steps[1];
    if (!step) return;
    var uk = isUK();
    BUSINESS_FIELDS.forEach(function (f) {
      var wrap = step.querySelector('[data-su-wrap="' + f.id + '"]');
      if (!wrap) return;
      var shown = forCountry(f);
      wrap.hidden = !shown;
      if (!shown) {
        if (state.business[f.id]) state.business[f.id] = "";
        var sel = wrap.querySelector("[data-su-field]");
        if (sel) showError(sel, "");
        return;
      }
      if (f.options && wrap.getAttribute("data-su-options") !== shown.options) {
        // State / Province: the list follows the Country (US states / Canadian provinces); a value not in it is cleared.
        var opts = data[shown.options] || [];
        if (opts.indexOf(state.business[f.id]) === -1) state.business[f.id] = "";
        wrap.innerHTML = fieldHtml("business", shown, state.business[f.id]);
        wrap.setAttribute("data-su-options", shown.options);
        var fresh = wrap.querySelector("el-select[data-su-field]");
        if (fresh && bound) bindSelect(fresh);
      }
      var id = "su-business-" + f.id;
      var label = step.querySelector('label[for="' + id + '"]') || document.getElementById(id + "-label");
      if (label && label.textContent !== shown.label) label.textContent = shown.label;
      var input = document.getElementById(id);
      if (input && f.type === "tel") {
        input.placeholder = shown.placeholder;
        var masked = maskPhone(input.value);
        if (masked !== input.value) { input.value = masked; state.business[f.id] = masked; }
      }
    });
    if (state.contact.phone) state.contact.phone = maskPhone(state.contact.phone);
    save();
  }

  var bound = false; // bind() ran: a State / Province select rebuilt later binds itself

  function bindSelect(sel) {
    var byPointer = false;
    sel.addEventListener("pointerdown", function (e) { byPointer = !!e.target.closest("el-option"); });
    sel.addEventListener("keydown", function () { byPointer = false; });
    sel.addEventListener("change", function () {
      onInput({ target: sel });
      if (byPointer) {
        var btn = sel.querySelector("button");
        setTimeout(function () { btn.blur(); }, 150); // after el-select hands focus back (closing transition)
        byPointer = false;
      }
    });
  }

  function bind() {
    // el-select fires change on itself.
    // A mouse pick leaves no focus ring on the trigger (Andrian 2026-11-30); a keyboard pick keeps focus for Tab.
    refs.form.querySelectorAll("el-select[data-su-field]").forEach(bindSelect);
    bound = true;
    refs.form.addEventListener("input", onInput);
    refs.form.addEventListener("change", function (event) {
      if (event.target.name === "su-match") pickMatch(event.target.value);
      else onInput(event);
    });
    refs.form.addEventListener("submit", function (event) {
      event.preventDefault();
      next(state.step);
    });
    refs.form.addEventListener("click", function (event) {
      var el;
      if ((el = event.target.closest("[data-su-back]"))) {
        show(Number(el.getAttribute("data-su-back")) - 1, { push: true, focus: true });
      } else if (event.target.closest("[data-su-no-match]")) {
        noMatch();
      }
    });
    document.querySelector("[data-su-contact]").addEventListener("click", openContact);
    window.addEventListener("popstate", function () {
      var step = Number(new URLSearchParams(window.location.search).get("step")) || 1;
      show(step, { focus: true });
    });
  }

  /* ---------- Demo widget: search results scenario (prototype only) ---------- */

  var DEMO_ICON = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 shrink-0"><path fill-rule="evenodd" d="M9.965 11.026a5 5 0 1 1 1.06-1.06l2.755 2.754a.75.75 0 1 1-1.06 1.06l-2.755-2.754ZM10.5 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z" clip-rule="evenodd" /></svg>';
  var DEMO_CHEVRON = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 shrink-0 text-gray-400 transition-transform in-aria-expanded:rotate-180 motion-reduce:transition-none dark:text-gray-500"><path fill-rule="evenodd" d="M11.78 9.78a.75.75 0 0 1-1.06 0L8 7.06 5.28 9.78a.75.75 0 0 1-1.06-1.06l3.25-3.25a.75.75 0 0 1 1.06 0l3.25 3.25a.75.75 0 0 1 0 1.06Z" clip-rule="evenodd" /></svg>';
  var DEMO_CHECK = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-blue-600 dark:text-blue-400"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg>';

  function renderDemo() {
    var mount = document.getElementById("su-demo");
    if (!mount) return;
    var current = scenario().id;
    var rows = SCENARIOS.map(function (x) {
      var active = x.id === current;
      return '<button type="button" data-su-scenario="' + x.id + '"' + (active ? ' aria-current="true"' : "") +
        ' class="flex w-full cursor-pointer items-start gap-3 px-4 py-2.5 text-left hover:bg-gray-50 focus:bg-gray-50 focus:outline-hidden aria-current:bg-blue-50 dark:hover:bg-white/5 dark:focus:bg-white/5 dark:aria-current:bg-blue-500/10">' +
        '<span class="flex min-w-0 flex-1 flex-col gap-0.5">' +
        '<span class="truncate text-sm font-medium text-gray-900 dark:text-white">' + esc(x.label) + "</span>" +
        '<span class="type-caption text-tertiary">' + esc(x.hint) + "</span></span>" +
        (active ? DEMO_CHECK : "") + "</button>";
    }).join("");
    mount.innerHTML =
      '<el-dropdown class="block">' +
      '<button type="button" class="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white px-3 py-2 type-label-small text-secondary shadow-lg ring-1 ring-gray-900/10 hover:bg-gray-50 hover:text-gray-900 active:bg-gray-100 ' + FOCUS + ' dark:bg-gray-800 dark:ring-white/10 dark:hover:bg-gray-700 dark:hover:text-white dark:active:bg-gray-600">' +
      DEMO_ICON + "Search results: " + esc(scenario().label) + DEMO_CHEVRON + "</button>" +
      '<el-menu anchor="top end" popover class="w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-lg bg-white shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(2)] transition transition-discrete data-closed:translate-y-1 data-closed:opacity-0 data-enter:duration-150 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10">' +
      '<div class="border-b border-gray-200 px-4 pt-3 pb-2 dark:border-white/10">' +
      '<p class="type-label-small text-default">Search results</p>' +
      '<p class="type-caption text-tertiary">Prototype only. What Step 2 finds for the Business Legal Name.</p></div>' +
      '<div class="py-1">' + rows + "</div>" +
      "</el-menu></el-dropdown>";
  }

  function bindDemo() {
    var mount = document.getElementById("su-demo");
    if (!mount) return;
    mount.addEventListener("click", function (e) {
      var btn = e.target.closest("[data-su-scenario]");
      if (!btn) return;
      var menu = btn.closest("el-menu");
      if (menu && menu.hidePopover) { try { menu.hidePopover(); } catch (err) { /* already closed */ } }
      state.scenario = btn.getAttribute("data-su-scenario");
      save();
      renderStep2();
      renderDemo();
    });
  }

  /* ---------- boot ---------- */

  function init(results) {
    var matches = results[0] || {};
    var vc = results[1] || {};
    var enroll = results[2] || {};
    data.matches = matches.matches || [];
    data.states = vc.states || [];
    data.provinces = CA_PROVINCES;
    data.countries = vc.countries || data.countries;
    data.agreements = vc.agreements || [];
    data.support = enroll.support || {};
    var params = new URLSearchParams(window.location.search);
    // A new sign-up always starts clean (Andrian 2026-11-30): from the Enroll entry (?email=, a new applicant) or
    // from "Set Up a New Business" (?new=1, a signed-in user adding a business). The flags are then dropped from the
    // URL so a reload keeps the answers.
    var emailFromUrl = params.get("email");
    var addBusiness = params.get("new") === "1";
    if (emailFromUrl || addBusiness) {
      state = blankState();
      if (addBusiness) {
        // shell.js adds this business to the user's list and opens it (sessionStorage se_business_v1 on submit).
        state.newBusiness = true;
        state.businessId = "biz_su_" + Date.now().toString(36);
        state.number = String(100000000 + Math.floor(Math.random() * 900000000));
        // The signed-in user's email is the new business's email, read-only like the first sign-up (verifier 2026-12-03).
        var acc = readJson("sessionStorage", ACCOUNT_KEY);
        if (acc && acc.email && !emailFromUrl) { state.business.email = acc.email; state.emailFromEnroll = true; }
      }
      if (emailFromUrl) {
        // The email typed on the Enroll entry (and verified with the code) is the business email, read-only.
        state.business.email = emailFromUrl;
        state.emailFromEnroll = true;
      }
      save();
      params.delete("email");
      params.delete("new");
      var clean = window.location.pathname + (params.toString() ? "?" + params.toString() : "");
      window.history.replaceState(window.history.state, "", clean);
    }
    if (state.matchId && !state.match) pickMatch(state.matchId);

    renderStep1();
    applyCountry();
    renderStep2();
    var fromUrl = Number(new URLSearchParams(window.location.search).get("step"));
    show(fromUrl || state.step || 1);
    bind();
    renderDemo();
    bindDemo();
  }

  function boot() {
    state = load();
    refs.form = document.querySelector("[data-su-form]");
    refs.label = document.querySelector("[data-su-step-label]");
    refs.bullets = document.querySelector("[data-su-bullets]");
    refs.steps = {
      1: document.querySelector('[data-su-step="1"]'),
      2: document.querySelector('[data-su-step="2"]'),
      3: document.querySelector('[data-su-step="3"]'),
    };
    var DS = window.DataSource;
    function get(path) {
      return DS.load(path).catch(function (e) {
        console.error("[SmartEnrollSignUp]", path, e);
        return null;
      });
    }
    Promise.all([get(DATA.matches), get(DATA.agreements), get(DATA.enroll)]).then(init);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  return {
    STORAGE_KEY: STORAGE_KEY,
    getState: function () {
      return state ? JSON.parse(JSON.stringify(state)) : null;
    },
  };
})();
