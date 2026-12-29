/**
 * smart-enroll/ownership.js
 * SMART Enroll — Ownership tab (TCDM-5245, T5). Fills the `ownership` slot of the T1 shell via
 * SmartEnroll.registerTab. Spec: wiki/products/smart-enroll/flows/ownership.md (D-5, D-6).
 * Figma [R1] SMART Enroll jLooCmHwqJcYV5p5d8BHnO, section 29777:35602: initial 29761:29724,
 * Individual < 20% 30219:50256, Additional Details Individual 30219:54511 / Legal Entity 30219:68324,
 * errors 30198:47456, total 100% 30219:75173, remove confirm 30219:79063.
 *
 * Beneficial Ownership (breakdown to 100%, the new design everywhere — D-5):
 *   - "+ Add Owner" opens an "Owner N" form: Entity Type (Individual / Legal Entity), names,
 *     "Is the ownership share equal or higher than 20%?" (No / Yes), Ownership Share or Voting Rights.
 *   - Additional Details only for 20%+ (answer Yes, or no answer yet and a share of 20 or more) (D-6).
 *   - Save collapses the owner to "Name · N% ownership"; the chevron re-opens it ("Save changes",
 *     disabled until something changed); Remove → OBModal confirm. One form open at a time.
 *   - Total breakdown counts saved owners; a share that would take it over 100 shows the error as
 *     the user types and blocks Save. "+ Add Owner" hides at 100%.
 * Legal Entity: Organization Document (T1 File Upload, one file, required).
 * Progress (T1 API): required = 2 + owners (+1 while a new owner is open), filled = saved owners
 * + total exactly 100 + document → tab ✓ only at 100% with everything saved.
 * Read-only statuses: every owner is shown open with its values, no actions (the shell disables the fieldset).
 * Values live in sessionStorage SmartEnroll.storageKey('ownership') = { owners: [...], doc: [...] }.
 *
 * Needs: shell.js (SmartEnroll), onboarding-field.js (OBField), onboarding-modal.js (OBModal),
 * file-upload.js (FileUpload), @tailwindplus/elements (el-select).
 * TODO(confirm): total > 100 error text; DOB / email / phone format messages; country + state lists.
 */
(function () {
  "use strict";

  var SE = window.SmartEnroll;
  if (!SE) return;

  var TAB = "ownership";

  var MSG = {
    select: "Please select an option.",
    share: "Ownership Share or Voting Rights is required.",
    shareYes: "Enter an ownership share of 20% or more.",
    shareNo: "Enter an ownership share below 20%",
    over: "The total ownership can't exceed 100%.", // TODO(confirm): not drawn in Figma.
    date: "Enter a valid date.", // TODO(confirm)
    email: "Enter a valid email address.", // TODO(confirm)
    phone: "Enter a valid phone number.", // TODO(confirm)
  };

  var COUNTRIES = [
    { value: "US", label: "United States of America (the)", flag: "us-20.svg" },
    { value: "CA", label: "Canada", flag: "ca-20.svg" },
    { value: "MX", label: "Mexico", flag: "mx-20.svg" },
    { value: "GB", label: "United Kingdom of Great Britain and Northern Ireland (the)", flag: "gb-20.svg" },
    { value: "ES", label: "Spain", flag: "es-20.svg" },
  ];
  // Nationality and ID Issuing Country list every country (Andrian 2026-12-01): ISO 3166 names from flag-icons
  // (country.json), alphabetical; flags = flag-icons CSS (fi fi-xx, loaded by application.html like the Hub pages), the
  // five countries above keep their own flag files.
  var ALL_COUNTRIES = [["AF","Afghanistan"],["AX","Aland Islands"],["AL","Albania"],["DZ","Algeria"],["AS","American Samoa"],["AD","Andorra"],["AO","Angola"],["AI","Anguilla"],["AQ","Antarctica"],["AG","Antigua and Barbuda"],["AR","Argentina"],["AM","Armenia"],["AW","Aruba"],["AU","Australia"],["AT","Austria"],["AZ","Azerbaijan"],["BS","Bahamas"],["BH","Bahrain"],["BD","Bangladesh"],["BB","Barbados"],["BY","Belarus"],["BE","Belgium"],["BZ","Belize"],["BJ","Benin"],["BM","Bermuda"],["BT","Bhutan"],["BO","Bolivia"],["BQ","Bonaire, Sint Eustatius and Saba"],["BA","Bosnia and Herzegovina"],["BW","Botswana"],["BV","Bouvet Island"],["BR","Brazil"],["IO","British Indian Ocean Territory"],["BN","Brunei Darussalam"],["BG","Bulgaria"],["BF","Burkina Faso"],["BI","Burundi"],["CV","Cabo Verde"],["KH","Cambodia"],["CM","Cameroon"],["CA","Canada"],["KY","Cayman Islands"],["CF","Central African Republic"],["TD","Chad"],["CL","Chile"],["CN","China"],["CX","Christmas Island"],["CC","Cocos (Keeling) Islands"],["CO","Colombia"],["KM","Comoros"],["CK","Cook Islands"],["CR","Costa Rica"],["HR","Croatia"],["CU","Cuba"],["CW","Curaçao"],["CY","Cyprus"],["CZ","Czech Republic"],["CI","Côte d'Ivoire"],["CD","Democratic Republic of the Congo"],["DK","Denmark"],["DJ","Djibouti"],["DM","Dominica"],["DO","Dominican Republic"],["EC","Ecuador"],["EG","Egypt"],["SV","El Salvador"],["GQ","Equatorial Guinea"],["ER","Eritrea"],["EE","Estonia"],["SZ","Eswatini"],["ET","Ethiopia"],["FK","Falkland Islands"],["FO","Faroe Islands"],["FM","Federated States of Micronesia"],["FJ","Fiji"],["FI","Finland"],["FR","France"],["GF","French Guiana"],["PF","French Polynesia"],["TF","French Southern Territories"],["GA","Gabon"],["GM","Gambia"],["GE","Georgia"],["DE","Germany"],["GH","Ghana"],["GI","Gibraltar"],["GR","Greece"],["GL","Greenland"],["GD","Grenada"],["GP","Guadeloupe"],["GU","Guam"],["GT","Guatemala"],["GG","Guernsey"],["GN","Guinea"],["GW","Guinea-Bissau"],["GY","Guyana"],["HT","Haiti"],["HM","Heard Island and McDonald Islands"],["VA","Holy See"],["HN","Honduras"],["HK","Hong Kong"],["HU","Hungary"],["IS","Iceland"],["IN","India"],["ID","Indonesia"],["IR","Iran"],["IQ","Iraq"],["IE","Ireland"],["IM","Isle of Man"],["IL","Israel"],["IT","Italy"],["JM","Jamaica"],["JP","Japan"],["JE","Jersey"],["JO","Jordan"],["KZ","Kazakhstan"],["KE","Kenya"],["KI","Kiribati"],["KW","Kuwait"],["KG","Kyrgyzstan"],["LA","Laos"],["LV","Latvia"],["LB","Lebanon"],["LS","Lesotho"],["LR","Liberia"],["LY","Libya"],["LI","Liechtenstein"],["LT","Lithuania"],["LU","Luxembourg"],["MO","Macau"],["MG","Madagascar"],["MW","Malawi"],["MY","Malaysia"],["MV","Maldives"],["ML","Mali"],["MT","Malta"],["MH","Marshall Islands"],["MQ","Martinique"],["MR","Mauritania"],["MU","Mauritius"],["YT","Mayotte"],["MX","Mexico"],["MD","Moldova"],["MC","Monaco"],["MN","Mongolia"],["ME","Montenegro"],["MS","Montserrat"],["MA","Morocco"],["MZ","Mozambique"],["MM","Myanmar"],["NA","Namibia"],["NR","Nauru"],["NP","Nepal"],["NL","Netherlands"],["NC","New Caledonia"],["NZ","New Zealand"],["NI","Nicaragua"],["NE","Niger"],["NG","Nigeria"],["NU","Niue"],["NF","Norfolk Island"],["KP","North Korea"],["MK","North Macedonia"],["MP","Northern Mariana Islands"],["NO","Norway"],["OM","Oman"],["PK","Pakistan"],["PW","Palau"],["PA","Panama"],["PG","Papua New Guinea"],["PY","Paraguay"],["PE","Peru"],["PH","Philippines"],["PN","Pitcairn"],["PL","Poland"],["PT","Portugal"],["PR","Puerto Rico"],["QA","Qatar"],["CG","Republic of the Congo"],["RO","Romania"],["RU","Russia"],["RW","Rwanda"],["RE","Réunion"],["BL","Saint Barthélemy"],["SH","Saint Helena, Ascension and Tristan da Cunha"],["KN","Saint Kitts and Nevis"],["LC","Saint Lucia"],["MF","Saint Martin"],["PM","Saint Pierre and Miquelon"],["VC","Saint Vincent and the Grenadines"],["WS","Samoa"],["SM","San Marino"],["ST","Sao Tome and Principe"],["SA","Saudi Arabia"],["SN","Senegal"],["RS","Serbia"],["SC","Seychelles"],["SL","Sierra Leone"],["SG","Singapore"],["SX","Sint Maarten"],["SK","Slovakia"],["SI","Slovenia"],["SB","Solomon Islands"],["SO","Somalia"],["ZA","South Africa"],["GS","South Georgia and the South Sandwich Islands"],["KR","South Korea"],["SS","South Sudan"],["ES","Spain"],["LK","Sri Lanka"],["PS","State of Palestine"],["SD","Sudan"],["SR","Suriname"],["SJ","Svalbard and Jan Mayen"],["SE","Sweden"],["CH","Switzerland"],["SY","Syria"],["TW","Taiwan"],["TJ","Tajikistan"],["TZ","Tanzania"],["TH","Thailand"],["TL","Timor-Leste"],["TG","Togo"],["TK","Tokelau"],["TO","Tonga"],["TT","Trinidad and Tobago"],["TN","Tunisia"],["TM","Turkmenistan"],["TC","Turks and Caicos Islands"],["TV","Tuvalu"],["TR","Türkiye"],["UG","Uganda"],["UA","Ukraine"],["AE","United Arab Emirates"],["GB","United Kingdom of Great Britain and Northern Ireland (the)"],["UM","United States Minor Outlying Islands"],["US","United States of America (the)"],["UY","Uruguay"],["UZ","Uzbekistan"],["VU","Vanuatu"],["VE","Venezuela"],["VN","Vietnam"],["VG","Virgin Islands (British)"],["VI","Virgin Islands (U.S.)"],["WF","Wallis and Futuna"],["EH","Western Sahara"],["YE","Yemen"],["ZM","Zambia"],["ZW","Zimbabwe"]].map(function (c) {
    var own = COUNTRIES.filter(function (k) { return k.value === c[0]; })[0];
    return own || { value: c[0], label: c[1], fi: c[0].toLowerCase() };
  });
  // One Nationality list for SMART Enroll (Andrian 2026-12-04): Submit Step 3 "Provide additional details" uses it too.
  // code(v) maps a saved value (code, label, or an older free-text demonym such as "American") to a country code, "" if unknown.
  var DEMONYMS = { american: "US", canadian: "CA", mexican: "MX", british: "GB", english: "GB", spanish: "ES" };
  window.SmartEnrollNationality = {
    countries: ALL_COUNTRIES,
    flag: function (c) { return c.flag ? window.SEFlag(c.flag) : window.SEFlag.fi(c.fi); },
    code: function (v) {
      var t = String(v || "").trim().toLowerCase();
      if (!t) return "";
      var hit = ALL_COUNTRIES.filter(function (c) { return c.value.toLowerCase() === t || c.label.toLowerCase() === t; })[0];
      return hit ? hit.value : DEMONYMS[t] || "";
    },
    // ID type list for an address Country (code): UK / Canada have no SSN (ID_TYPES below). Submit "Provide additional
    // details" (submission.js, Figma 29991:56044) uses the same list and labels.
    idTypes: function (country) { return country === "GB" || country === "CA" ? ID_TYPES_UK : ID_TYPES; },
    idTypeLabel: function (v) { var hit = ID_TYPES.filter(function (t) { return t.value === v; })[0]; return hit ? hit.label : ""; },
  };
  // Address Country = the countries the address rules know, same list and order as Sign up / Business Information
  // (Andrian 2026-12-01 screenshot): Canada, United Kingdom, United States. Nationality / ID country keep COUNTRIES.
  var ADDRESS_COUNTRIES = [COUNTRIES[1], COUNTRIES[3], COUNTRIES[0]];
  var STATES = [
    ["AL", "Alabama"], ["AK", "Alaska"], ["AZ", "Arizona"], ["AR", "Arkansas"], ["CA", "California"], ["CO", "Colorado"],
    ["CT", "Connecticut"], ["DE", "Delaware"], ["DC", "District of Columbia"], ["FL", "Florida"], ["GA", "Georgia"],
    ["HI", "Hawaii"], ["ID", "Idaho"], ["IL", "Illinois"], ["IN", "Indiana"], ["IA", "Iowa"], ["KS", "Kansas"],
    ["KY", "Kentucky"], ["LA", "Louisiana"], ["ME", "Maine"], ["MD", "Maryland"], ["MA", "Massachusetts"],
    ["MI", "Michigan"], ["MN", "Minnesota"], ["MS", "Mississippi"], ["MO", "Missouri"], ["MT", "Montana"],
    ["NE", "Nebraska"], ["NV", "Nevada"], ["NH", "New Hampshire"], ["NJ", "New Jersey"], ["NM", "New Mexico"],
    ["NY", "New York"], ["NC", "North Carolina"], ["ND", "North Dakota"], ["OH", "Ohio"], ["OK", "Oklahoma"],
    ["OR", "Oregon"], ["PA", "Pennsylvania"], ["RI", "Rhode Island"], ["SC", "South Carolina"], ["SD", "South Dakota"],
    ["TN", "Tennessee"], ["TX", "Texas"], ["UT", "Utah"], ["VT", "Vermont"], ["VA", "Virginia"], ["WA", "Washington"],
    ["WV", "West Virginia"], ["WI", "Wisconsin"], ["WY", "Wyoming"],
  ].map(function (s) { return { value: s[0], label: s[1] }; });
  // Address follows the Country (Andrian 2026-12-01, same rules as Sign up / Business Information): United Kingdom =
  // no State / Province, "City / Town", "Postcode", phones +44 0000 000000; Canada = provinces and territories.
  var PROVINCES = [
    ["AB", "Alberta"], ["BC", "British Columbia"], ["MB", "Manitoba"], ["NB", "New Brunswick"], ["NL", "Newfoundland and Labrador"],
    ["NT", "Northwest Territories"], ["NS", "Nova Scotia"], ["NU", "Nunavut"], ["ON", "Ontario"], ["PE", "Prince Edward Island"],
    ["QC", "Quebec"], ["SK", "Saskatchewan"], ["YT", "Yukon"],
  ].map(function (s) { return { value: s[0], label: s[1] }; });
  var GEO_LABELS = { city: ["City", "City / Town"], zip: ["Zip / Postal Code", "Postcode"] };
  var PHONE_PH = { US: "+1 (000) 000-0000", GB: "+44 0000 000000" };

  var ID_TYPES = [
    { value: "passport", label: "Passport" },
    { value: "drivers-license", label: "Driver's License" },
    { value: "ssn", label: "SSN" },
    { value: "other", label: "Other government issued ID" },
  ];

  // United Kingdom and Canada: no SSN (Andrian 2026-12-01 screenshots).
  var ID_TYPES_UK = ID_TYPES.filter(function (t) { return t.value !== "ssn"; });

  // PDF too (Andrian 2026-12-01: a scanned ID / company document is usually a PDF). Figma label said PNG, JPG, GIF.
  var UPLOAD = { accept: ".png,.jpg,.jpeg,.gif,.pdf", acceptLabel: "PNG, JPG, GIF, PDF up to 10MB", maxSizeMb: 10 };

  /* Additional Details (Figma 30219:54511 Individual, 30219:68324 Legal Entity). Two columns from md;
     `pair` = two half-width fields on one row. */
  var DETAILS = {
    individual: {
      left: [
        { key: "dob", label: "Date of Birth", kind: "date", placeholder: "MM-DD-YYYY", icon: "calendar" },
        { key: "country", label: "Country", kind: "select", options: ADDRESS_COUNTRIES, initial: "US" },
        { key: "address1", label: "Address Line 1", autocomplete: "address-line1" },
        { key: "address2", label: "Address Line 2", optional: true, autocomplete: "address-line2" },
        { key: "city", label: "City", autocomplete: "address-level2" },
        { pair: [
          { key: "state", label: "State / Province", kind: "select", options: STATES },
          { key: "zip", label: "Zip / Postal Code", autocomplete: "postal-code" },
        ] },
      ],
      right: [
        { key: "phone", label: "Phone Number", kind: "phone", placeholder: "+1 (000) 000-0000", icon: "phone" },
        { key: "email", label: "Email", kind: "email", placeholder: "example@gmail.com", icon: "envelope" },
        { key: "nationality", label: "Nationality", kind: "select", options: ALL_COUNTRIES, initial: "US" },
        { key: "idType", label: "ID", kind: "select", options: ID_TYPES, placeholder: "Select ID type" },
        { key: "idNumber", label: "ID Number", placeholder: "Enter ID number" },
        { key: "idCountry", label: "ID Issuing Country", kind: "select", options: ALL_COUNTRIES, placeholder: "Select country" },
      ],
    },
    legal: {
      left: [
        // Country first (Andrian 2026-12-01), as in the Individual form: the address fields below follow it.
        { key: "country", label: "Country", kind: "select", options: ADDRESS_COUNTRIES, initial: "US" },
        { key: "address", label: "Address", autocomplete: "street-address" },
        { pair: [
          { key: "zip", label: "ZIP / Postal Code", autocomplete: "postal-code" },
          { key: "city", label: "City", autocomplete: "address-level2" },
        ] },
        { pair: [
          { key: "building", label: "Building", optional: true },
          { key: "apt", label: "Apt.", optional: true },
        ] },
        { key: "state", label: "State / Province", kind: "select", options: STATES },
      ],
      right: [
        { key: "bizPhone", label: "Business Contact Number", kind: "phone", placeholder: "+1 (000) 000-0000", icon: "phone" },
        { key: "bizEmail", label: "Business Email", kind: "email", optional: true, placeholder: "example@gmail.com", icon: "envelope" },
        { key: "incCountry", label: "Country of Incorporation", kind: "select", options: ALL_COUNTRIES, initial: "US" },
      ],
    },
  };

  /* ---------- classes (components skill / shell.js; SMART System button sizes) ---------- */

  var FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  var CARD = "rounded-lg bg-gray-50 p-4 sm:p-5 dark:bg-white/5";
  var DIVIDER = "border-t border-gray-200 dark:border-white/10";
  var LABEL = "type-label text-secondary";
  var OPTIONAL = '<span class="shrink-0 type-label text-gray-400 dark:text-gray-500">Optional</span>';
  // Add Owner pill (Figma SE Add Owner 4929:491770): white pill, gray-200 border, user-add icon in a 2px gray-300 ring,
  // blue label; hover = ring blue-400. SE draws no focus: shared focus-visible outline (a11y). Logged DS-060.
  var ADD_OWNER = "group/add inline-flex cursor-pointer items-center gap-2 rounded-full border border-gray-200 bg-white py-1 pr-4 pl-1 type-button text-blue-600 transition-colors hover:text-blue-700 active:bg-gray-50 " + FOCUS +
    " dark:border-white/10 dark:bg-white/5 dark:text-blue-400 dark:hover:text-blue-300 dark:active:bg-white/10";
  var ADD_OWNER_ICON = "inline-flex size-8 shrink-0 items-center justify-center rounded-full text-gray-400 ring-2 ring-gray-300 transition-colors group-hover/add:ring-blue-400 dark:text-gray-500 dark:ring-white/15 dark:group-hover/add:ring-blue-400/60";
  var ADD_OWNER_LINK = window.SEButton("link", "md", "-ml-2.5 whitespace-nowrap"); // Link Primary md (same as Connectors "Invite someone to help")
  // Buttons = SMART System library via SEButton (buttons.js, DS-087).
  // Link Secondary sm (Remove) — text button, hover tint like the shell's footer nav.
  var BTN_REMOVE = window.SEButton("linkSecondary", "sm", "shrink-0");
  // Button/Gray sm icon-only 28px (expand / collapse), 18px icon.
  var BTN_TOGGLE = window.SEButton("gray", "sm", "group/tg shrink-0 active:bg-gray-300 dark:active:bg-white/25", true);
  // Primary md (Save / Save changes) and a Link Secondary md Cancel of the same height.
  var BTN_PRIMARY = window.SEButton("primary", "md");
  var BTN_CANCEL = window.SEButton("linkSecondary", "md", "active:bg-gray-200 dark:active:bg-white/15");
  // Dialog buttons (shell.js remove add-on confirm).
  var BTN_SECONDARY_XL = window.SEButton("secondary", "xl", "w-full");
  var BTN_DANGER_XL = window.SEButton("danger", "xl", "w-full");
  var BADGE = "inline-flex shrink-0 items-center rounded-full border border-gray-200 bg-gray-100 px-2 py-0.5 text-xs/4 font-medium text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300";
  // Radio (sx-onboarding-acp.js) + hover and error.
  var RADIO = "relative size-4 shrink-0 cursor-pointer appearance-none rounded-full border border-gray-300 bg-white before:absolute before:inset-1 before:rounded-full before:bg-white not-checked:before:hidden " +
    "not-checked:hover:border-gray-400 group-hover/radio:not-checked:border-gray-400 checked:border-blue-600 checked:bg-blue-600 checked:hover:bg-blue-500 group-hover/radio:checked:bg-blue-500 group-hover/radio:checked:border-blue-500 aria-invalid:border-red-300 aria-invalid:not-checked:hover:border-red-400 " + FOCUS +
    " disabled:cursor-not-allowed disabled:border-gray-300 disabled:bg-gray-100 disabled:before:bg-gray-400 " +
    "dark:border-white/10 dark:bg-white/5 dark:not-checked:hover:border-white/20 dark:group-hover/radio:not-checked:border-white/20 dark:checked:border-blue-500 dark:checked:bg-blue-500 dark:group-hover/radio:checked:border-blue-400 dark:group-hover/radio:checked:bg-blue-400 dark:aria-invalid:border-red-400/50 " +
    "dark:disabled:border-white/10 dark:disabled:bg-white/10 dark:disabled:before:bg-white/30";
  // Select trigger: skill snippet at the OBField height (h-10, text-base), every state (card-manager-linked-add.js).
  var SELECT_TRIGGER =
    "group/select grid h-10 w-full cursor-default grid-cols-1 items-center rounded-md bg-white py-0 pr-3 pl-3 text-left text-base/6 font-medium text-gray-900 shadow-xs " +
    "outline-1 -outline-offset-1 outline-gray-300 hover:outline-gray-400 " +
    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 " +
    "aria-expanded:outline-2 aria-expanded:-outline-offset-2 aria-expanded:outline-blue-600 " +
    "aria-invalid:outline-red-300 aria-invalid:hover:outline-red-400 aria-invalid:focus-visible:outline-red-600 aria-invalid:aria-expanded:outline-red-600 " +
    "disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 disabled:outline-gray-200 " +
    "dark:bg-white/5 dark:text-white dark:outline-white/10 dark:hover:outline-white/20 " +
    "dark:focus-visible:outline-blue-500 dark:aria-expanded:outline-blue-500 " +
    "dark:aria-invalid:outline-red-400/50 dark:aria-invalid:focus-visible:outline-red-500 dark:aria-invalid:aria-expanded:outline-red-500 " +
    "dark:disabled:bg-white/10 dark:disabled:text-gray-400 dark:disabled:outline-white/5";
  var SELECT_OPTIONS =
    "max-h-60 w-(--button-width) overflow-auto rounded-md bg-white py-1 divide-y divide-gray-100 dark:divide-white/5 text-base shadow-lg outline-1 outline-black/5 " +
    "[--anchor-gap:--spacing(1)] transition transition-discrete data-closed:opacity-0 " +
    "data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in " +
    "motion-reduce:transition-none sm:text-sm dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10";
  var SELECT_OPTION =
    "group/option relative block cursor-default py-3 pr-11 pl-4 text-sm/5 font-medium text-gray-900 select-none focus:bg-gray-50 focus:outline-hidden aria-selected:bg-gray-100 dark:text-white dark:focus:bg-white/5 dark:aria-selected:bg-white/10";

  /* ---------- icons (Heroicons v2 mini unless noted) ---------- */

  var ICON = {
    plus: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" /></svg>',
    chevron: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 transition-transform duration-200 group-aria-expanded/tg:rotate-180 motion-reduce:transition-none"><path fill-rule="evenodd" clip-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" /></svg>',
    selector: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="col-start-1 row-start-1 size-5 self-center justify-self-end text-gray-400 group-hover/select:text-gray-500 dark:text-gray-500 dark:group-hover/select:text-gray-300"><path fill-rule="evenodd" clip-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" /></svg>',
    check: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg>',
    checkCircle: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-emerald-500 dark:text-emerald-400"><path fill-rule="evenodd" clip-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" /></svg>',
    alertCircle: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-red-500 dark:text-red-400"><path fill-rule="evenodd" clip-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0v-4.5A.75.75 0 0 1 10 5Zm0 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" /></svg>',
    // Heroicons v2 outline user-plus (Figma empty state, dashed circle).
    userPlus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" class="size-5"><path stroke-linecap="round" stroke-linejoin="round" d="M18 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 1 1-6.75 0 3.375 3.375 0 0 1 6.75 0ZM3 19.235v-.11a6.375 6.375 0 0 1 12.75 0v.109A12.318 12.318 0 0 1 9.374 21c-2.331 0-4.512-.645-6.374-1.766Z" /></svg>',
    // Figma "percent" leading icon (drawn: two dots and a slash).
    percent: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true" class="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-gray-400 dark:text-gray-500"><path d="M15 5 5 15" /><circle cx="6.5" cy="6.5" r="1.75" /><circle cx="13.5" cy="13.5" r="1.75" /></svg>',
    warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" class="size-6 text-red-600 dark:text-red-400"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" /></svg>',
  };
  // Trailing field icons (decorative; hidden while the field shows its error icon). Paths are the Figma R1
  // "Icon20/Solid" assets (Additional Details 30219:68324 / 30219:54511: heroicons v1 solid 20), not heroicons v2 mini.
  var FIELD_ICON = {
    calendar: '<path fill-rule="evenodd" clip-rule="evenodd" d="M6 2a1 1 0 0 0-1 1v1H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-1V3a1 1 0 1 0-2 0v1H7V3a1 1 0 0 0-1-1Zm0 5a1 1 0 0 0 0 2h8a1 1 0 1 0 0-2H6Z" />',
    phone: '<path d="M2 3a1 1 0 0 1 1-1h2.153a1 1 0 0 1 .986.836l.74 4.435a1 1 0 0 1-.54 1.06l-1.548.773a11.04 11.04 0 0 0 6.105 6.105l.774-1.548a1 1 0 0 1 1.059-.54l4.435.74a1 1 0 0 1 .836.986V17a1 1 0 0 1-1 1h-2C7.82 18 2 12.18 2 5V3Z" />',
    envelope: '<path d="M2.003 5.884 10 9.882l7.997-3.998A2 2 0 0 0 16 4H4a2 2 0 0 0-1.997 1.884Z" /><path d="m18 8.118-8 4-8-4V14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8.118Z" />',
  };

  /* ---------- state ---------- */

  var state = {
    owners: [], // saved: { id, type, firstName, lastName, legalName, answer, share, details: {}, govId: [] }
    doc: [], // Organization Document (file meta)
    openId: null, // owner being edited (saved id or the draft id)
    draft: null, // a new, not yet saved owner
    edit: null, // unsaved changes to a saved owner: { id, v, initial } (kept across tab switch / reload)
    tried: {}, // form id → Save was pressed (show every error)
    touched: {}, // field id → blurred once
  };
  var view = { root: null, readOnly: false, uploads: [], loaded: false };

  /* ---------- helpers ---------- */

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function uid() {
    return "o" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  /** "12.5" → 1250 (hundredths); null when empty or not a number. */
  function cents(value) {
    var s = String(value == null ? "" : value).trim();
    if (!s || !/^\d*\.?\d*$/.test(s) || s === ".") return null;
    return Math.round(parseFloat(s) * 100);
  }

  function pct(c) {
    return String(Math.round(c) / 100).replace(/\.0+$/, "");
  }

  function load() {
    demoFromUrl(); // ?own= (demo scenario): written over this tab's storage once per page load, before it is read
    var raw = null;
    try { raw = JSON.parse(window.sessionStorage.getItem(SE.storageKey(TAB))); } catch (e) { raw = null; }
    state.owners = raw && Array.isArray(raw.owners) ? raw.owners : [];
    state.doc = raw && Array.isArray(raw.doc) ? raw.doc : [];
    // A new owner being typed survives a tab switch / reload (Andrian 2026-12-01: data lost after going to Business
    // Information and back). It stays a draft (not counted as saved) until Save.
    state.draft = raw && raw.draft && typeof raw.draft === "object" ? raw.draft : null;
    // Same for unsaved changes to a saved owner (Andrian 2026-12-02).
    state.edit = raw && raw.edit && raw.edit.v && state.owners.some(function (o) { return o.id === raw.edit.id; }) ? raw.edit : null;
    state.openId = state.draft && raw.openId === state.draft.id ? state.draft.id : state.edit && raw.openId === state.edit.id ? state.edit.id : null;
    view.loaded = true;
    if (demo.errors) demoFlag();
  }

  function persist() {
    try {
      window.sessionStorage.setItem(SE.storageKey(TAB), JSON.stringify({ owners: state.owners, doc: state.doc, draft: state.draft, edit: state.edit, openId: keptOpen() }));
    } catch (e) { /* private mode: keep in memory */ }
  }

  function keptOpen() {
    if (state.draft && state.openId === state.draft.id) return state.openId;
    if (state.edit && state.openId === state.edit.id) return state.openId;
    return null;
  }

  /** Values to show in a saved owner's open form: its unsaved changes, if any. */
  function editFor(id) {
    if (!state.edit || state.edit.id !== id) return null;
    var v = JSON.parse(JSON.stringify(state.edit.v));
    v.id = id;
    return v;
  }

  function ownerById(id) {
    if (state.draft && state.draft.id === id) return state.draft;
    return state.owners.filter(function (o) { return o.id === id; })[0] || null;
  }

  function isDraft(id) {
    return !!(state.draft && state.draft.id === id);
  }

  function savedTotal(exceptId) {
    return state.owners.reduce(function (sum, o) { return o.id === exceptId ? sum : sum + (cents(o.share) || 0); }, 0);
  }

  function displayName(o) {
    return o.type === "legal" ? o.legalName : [o.firstName, o.lastName].filter(Boolean).join(" ");
  }

  function ownerNumber(o) {
    var i = state.owners.indexOf(o);
    return (i === -1 ? state.owners.length : i) + 1;
  }

  /** Additional Details apply for 20%+: answer Yes, or no answer yet and a share of 20 or more. */
  function needsDetails(answer, shareCents) {
    return answer === "yes" || (!answer && shareCents != null && shareCents >= 2000);
  }

  function fieldsOf(type) {
    var d = DETAILS[type === "legal" ? "legal" : "individual"];
    var out = [];
    d.left.concat(d.right).forEach(function (f) { if (f.pair) out.push(f.pair[0], f.pair[1]); else out.push(f); });
    return out;
  }

  function fid(ownerId, key) {
    return "se-own-" + ownerId + "-" + key;
  }

  /* ---------- progress (T1 API) ---------- */

  function progress() {
    var total = savedTotal();
    var required = 2 + state.owners.length + (state.draft ? 1 : 0);
    var filled = state.owners.length + (total === 10000 ? 1 : 0) + (state.doc.length ? 1 : 0);
    SE.setProgress(TAB, { required: required, filled: filled });
  }

  /* ---------- markup: fields ---------- */

  function labelRow(id, label, optional, tag) {
    var el = tag === "span" ? '<span id="' + id + '-label" class="' + LABEL + '">' : '<label for="' + id + '" class="' + LABEL + '">';
    return '<div class="flex items-center justify-between gap-2">' + el + esc(label) + (tag === "span" ? "</span>" : "</label>") + (optional ? OPTIONAL : "") + "</div>";
  }

  function errorLine(id, extra) {
    return '<p id="' + id + '-error" class="hidden ' + (extra ? extra + " " : "") + window.OBField.ERROR_TEXT + '"></p>';
  }

  function textField(ownerId, f, value, scope) {
    var F = window.OBField;
    var id = fid(ownerId, (scope ? scope + "-" : "") + f.key);
    var type = f.kind === "email" ? "email" : f.kind === "phone" ? "tel" : "text";
    var inputmode = f.kind === "phone" || f.kind === "date" ? ' inputmode="numeric"' : f.kind === "share" ? ' inputmode="decimal"' : "";
    var trailing = f.kind === "date"
      // Date of Birth: the calendar icon opens the date picker (smart-enroll/date-picker.js; Andrian 2026-12-01).
      ? '<button type="button" data-own-cal aria-label="Open calendar" aria-controls="' + id + '" class="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 dark:focus-visible:outline-blue-400">' +
        '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5">' + FIELD_ICON.calendar + "</svg></button>"
      : f.icon
      ? '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-gray-400 peer-aria-invalid:hidden dark:text-gray-500">' + FIELD_ICON[f.icon] + "</svg>"
      : "";
    return (
      '<div data-own-field="' + f.key + '" class="flex min-w-0 flex-col gap-1">' +
      labelRow(id, f.label, f.optional) +
      '<div class="relative">' +
      (f.kind === "share" ? ICON.percent : "") +
      '<input id="' + id + '" data-f="' + f.key + '" type="' + type + '"' + inputmode +
      ' autocomplete="' + (f.autocomplete || "off") + '"' +
      (f.placeholder ? ' placeholder="' + esc(f.placeholder) + '"' : "") +
      (f.maxlength ? ' maxlength="' + f.maxlength + '"' : "") +
      ' value="' + esc(value) + '" aria-invalid="false" aria-describedby="' + id + '-error"' +
      ' class="peer ' + F.INPUT + (f.kind === "share" ? " pl-10" : "") + (f.icon ? " pr-10" : "") + (f.kind === "date" ? " aria-invalid:pr-16" : "") + '">' +
      // Date: the calendar stays on an error, the (!) sits left of it.
      trailing + F.errorIcon(f.kind === "date" ? "right-10!" : "") +
      "</div>" + errorLine(id) + "</div>"
    );
  }

  function fiFlag(code) {
    return window.SEFlag.fi(code);
  }

  function flag(file) {
    return window.SEFlag(file);
  }

  function selectField(ownerId, f, value, scope) {
    var id = fid(ownerId, (scope ? scope + "-" : "") + f.key);
    var options = f.options.map(function (o) {
      return (
        '<el-option value="' + esc(o.value) + '" class="' + SELECT_OPTION + '">' +
        '<span class="flex min-w-0 items-center gap-2">' + (o.flag ? flag(o.flag) : o.fi ? fiFlag(o.fi) : "") + // min-w-0: long names truncate (UK)
        '<span class="block truncate font-medium group-aria-selected/option:font-semibold in-[el-selectedcontent]:font-medium">' + esc(o.label) + "</span></span>" +
        '<span class="absolute inset-y-0 right-0 flex items-center pr-4 text-green-500 group-not-aria-selected/option:hidden in-[el-selectedcontent]:hidden dark:text-green-400">' + ICON.check + "</span>" +
        "</el-option>"
      );
    }).join("");
    var placeholder = '<span class="truncate font-normal text-gray-400 dark:text-gray-500">' + (f.placeholder ? esc(f.placeholder) : "&nbsp;") + "</span>";
    return (
      '<div data-own-field="' + f.key + '" class="flex min-w-0 flex-col gap-1">' +
      labelRow(id, f.label, f.optional, "span") +
      '<el-select id="' + id + '" data-f="' + f.key + '" name="' + id + '"' + (value ? ' value="' + esc(value) + '"' : "") + ' class="block">' +
      '<button type="button" aria-labelledby="' + id + '-label" aria-describedby="' + id + '-error" aria-invalid="false" class="' + SELECT_TRIGGER + '">' +
      '<el-selectedcontent class="col-start-1 row-start-1 flex min-w-0 items-center gap-2 pr-6">' + placeholder + "</el-selectedcontent>" +
      ICON.selector + "</button>" +
      '<el-options anchor="bottom start" popover class="' + SELECT_OPTIONS + '">' + options + "</el-options>" +
      "</el-select>" + errorLine(id) + "</div>"
    );
  }

  function field(ownerId, f, values, scope) {
    var v = values[f.key];
    if (!v && f.initial) v = f.initial;
    return f.kind === "select" ? selectField(ownerId, f, v, scope) : textField(ownerId, f, v, scope);
  }

  function column(ownerId, list, values, scope) {
    return '<div class="flex min-w-0 flex-col gap-4">' + list.map(function (f) {
      return f.pair
        ? '<div class="grid grid-cols-2 gap-4">' + field(ownerId, f.pair[0], values, scope) + field(ownerId, f.pair[1], values, scope) + "</div>"
        : field(ownerId, f, values, scope);
    }).join("") + "</div>";
  }

  function radioGroup(ownerId, key, legend, options, value) {
    var id = fid(ownerId, key);
    return (
      '<fieldset data-own-field="' + key + '" aria-describedby="' + id + '-error">' +
      '<legend class="' + LABEL + '">' + esc(legend) + "</legend>" +
      '<div class="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">' +
      options.map(function (o) {
        return '<label class="group/radio inline-flex cursor-pointer items-center gap-2 type-body text-secondary hover:text-default has-disabled:cursor-not-allowed has-disabled:hover:text-secondary">' +
          '<input type="radio" name="' + id + '" value="' + o.value + '" data-f="' + key + '"' + (value === o.value ? " checked" : "") + ' aria-invalid="false" class="' + RADIO + '">' +
          "<span>" + esc(o.label) + "</span></label>";
      }).join("") +
      "</div>" + errorLine(id, "mt-2") + "</fieldset>"
    );
  }

  // The whole attach row is the File Upload component (attach mode: icon + title + description + zone, then the Done
  // row on the full width), like Business Information's DBA statement (Andrian 2026-12-01).
  var UPLOAD_ROWS = {};
  function uploadRow(id, title, text) {
    UPLOAD_ROWS[id] = { title: title, text: text };
    return '<div data-own-upload="' + id + '" class="w-full"></div>';
  }

  /** SE error frames (5413:371099, 5406:343819): the upload description turns red with the dropzone. */
  function flagUploadDesc(slotId, on) {
    var d = view.root && view.root.querySelector('[data-own-upload-desc="' + slotId + '"]');
    if (!d) return;
    d.classList.toggle("text-tertiary", !on);
    d.classList.toggle("text-red-600", on);
    d.classList.toggle("dark:text-red-400", on);
  }

  /** Organization Document is required (progress counts it); shown after Next Step / Submit. */
  function applyDocError() {
    if (!view.root || view.readOnly) return;
    var on = !!state.docTried && !state.doc.length;
    var up = view.docUpload;
    if (up) up.setError(on ? "Organization Document is required." : null);
    flagUploadDesc("se-own-orgdoc", on);
  }

  /* ---------- markup: owner card ---------- */

  function headerHtml(o, open) {
    var saved = !isDraft(o.id);
    var name = saved ? displayName(o) : "Owner " + ownerNumber(o);
    var panelId = "se-own-" + o.id + "-panel";
    return (
      '<div class="flex items-center gap-3">' +
      '<div class="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">' +
      '<h3 id="se-own-' + o.id + '-title" class="min-w-0 truncate type-title-card text-default" title="' + esc(name) + '">' + esc(name) + "</h3>" +
      (saved ? '<span class="' + BADGE + '">' + esc(pct(cents(o.share) || 0)) + "% ownership</span>" : "") +
      "</div>" +
      (saved && !view.readOnly ? '<button type="button" data-own-remove="' + o.id + '" class="' + BTN_REMOVE + '">Remove<span class="sr-only"> ' + esc(name) + "</span></button>" : "") +
      // Read-only (Andrian 2026-12-08): owners start collapsed with the same toggle, as an <a role="button"> — the shell's
      // read-only <fieldset disabled> would disable a <button> (same approach as Connectors' Invite link). Space: onKeydown.
      (view.readOnly
        ? '<a href="#" role="button" data-own-toggle="' + o.id + '" aria-expanded="' + open + '"' + (open ? ' aria-controls="' + panelId + '"' : "") + ' data-tooltip="' + (open ? "Collapse" : "Expand") + '" class="' + BTN_TOGGLE + '">'
        : '<button type="button" data-own-toggle="' + o.id + '" aria-expanded="' + open + '"' + (open ? ' aria-controls="' + panelId + '"' : "") + ' data-tooltip="' + (open ? "Collapse" : "Expand") + '" class="' + BTN_TOGGLE + '">') +
      '<span class="sr-only">' + (open ? "Collapse " : "Expand ") + esc(name) + "</span>" + ICON.chevron.replace("size-5", "size-4.5") + (view.readOnly ? "</a>" : "</button>") +
      "</div>"
    );
  }

  function formHtml(o) {
    var id = o.id;
    var d = o.details || {};
    var shareC = cents(o.share);
    var details = needsDetails(o.answer, shareC);
    var type = o.type === "legal" ? "legal" : "individual";
    var saved = !isDraft(id);
    var detailsHtml = function (t) {
      var spec = DETAILS[t];
      return (
        '<div data-own-details="' + t + '"' + (details && type === t ? "" : " hidden") + ' class="flex flex-col gap-6">' +
        '<div class="flex flex-col gap-6">' +
        '<div class="flex flex-col gap-1 pt-2"><h4 class="type-label-large text-default">Additional Details</h4>' +
        '<p class="type-description text-tertiary">This will be used to contact you and notify of onboarding progress, approval or request for additional requirements, if necessary.</p></div>' +
        '<div class="' + DIVIDER + '"></div>' +
        '<div class="grid gap-4 md:grid-cols-2 md:gap-x-16">' + column(id, spec.left, d, t) + column(id, spec.right, d, t) + "</div>" +
        "</div>" +
        (t === "individual"
          ? '<div class="' + DIVIDER + '"></div>' + uploadRow(fid(id, "govId"), "Attach the Government Issued Identification", "Legible and not expired, one of: Passport, Drive License, ID card")
          : "") +
        "</div>"
      );
    };
    return (
      '<form id="se-own-' + id + '-panel" data-own-form="' + id + '" novalidate autocomplete="off" aria-labelledby="se-own-' + id + '-title" class="mt-5 flex flex-col gap-6 border-t border-gray-200 pt-6 dark:border-white/10">' +
      '<div class="flex flex-col gap-4">' +
      radioGroup(id, "type", "Entity Type", [{ value: "individual", label: "Individual" }, { value: "legal", label: "Legal Entity" }], type) +
      '<div data-own-names="individual"' + (type === "individual" ? "" : " hidden") + ' class="grid gap-4 md:grid-cols-2 md:gap-x-16">' +
      textField(id, { key: "firstName", label: "First Name", autocomplete: "off" }, o.firstName) +
      textField(id, { key: "lastName", label: "Last Name", autocomplete: "off" }, o.lastName) +
      "</div>" +
      '<div data-own-names="legal"' + (type === "legal" ? "" : " hidden") + ">" +
      textField(id, { key: "legalName", label: "Business Legal Name", autocomplete: "off" }, o.legalName) +
      "</div></div>" +
      '<div class="' + DIVIDER + '"></div>' +
      '<div class="flex flex-col gap-4">' +
      radioGroup(id, "answer", "Is the ownership share equal or higher than 20%?", [{ value: "no", label: "No" }, { value: "yes", label: "Yes" }], o.answer) +
      '<div class="md:w-1/2 md:pr-8">' +
      textField(id, { key: "share", kind: "share", label: "Ownership Share or Voting Rights", placeholder: "0.00", maxlength: 6 }, o.share) +
      "</div></div>" +
      detailsHtml("individual") + detailsHtml("legal") +
      (view.readOnly ? "" :
        '<div class="flex items-center gap-2">' +
        '<button type="submit" data-own-save class="' + BTN_PRIMARY + '"' + (saved ? " disabled" : "") + ">" + (saved ? "Save Changes" : "Save") + "</button>" +
        '<button type="button" data-own-cancel="' + id + '" class="' + BTN_CANCEL + '">Cancel</button></div>') +
      "</form>"
    );
  }

  function ownerHtml(o) {
    var open = state.openId === o.id;
    return (
      '<li data-own-card="' + o.id + '" class="' + CARD + '">' +
      headerHtml(o, open) + (open ? formHtml((!view.readOnly && editFor(o.id)) || o) : "") +
      "</li>"
    );
  }

  function totalHtml() {
    var total = savedTotal();
    var done = total === 10000;
    var flagged = !done && (state.owners.length > 0 || Object.keys(state.tried).length > 0);
    return (
      '<span class="type-body-large text-tertiary">Total breakdown</span>' +
      // Figma R1 2. Ownership: label 16 gap → number (semibold; red-500 when off) 4px → "/ 100%" (gray-700) 8px → 20px icon.
      '<span class="inline-flex items-center gap-2">' +
      '<span class="inline-flex items-baseline gap-1 type-body-large text-secondary"><span class="font-semibold ' + (flagged ? "text-red-500 dark:text-red-400" : "text-gray-900 dark:text-white") + '">' + pct(total) + "</span><span>/ 100%</span></span>" +
      (done ? ICON.checkCircle + '<span class="sr-only">(complete)</span>' : flagged ? ICON.alertCircle + '<span class="sr-only">(must be exactly 100%)</span>' : "") +
      "</span>"
    );
  }

  function emptyHtml() {
    return (
      // Figma R1 Add Owner row: 1px gray-200 dash 8/8 r8; the 48px circle 1px gray-300 dash 4/4 (SVG outlines).
      '<div class="relative flex items-center gap-4 rounded-lg bg-gray-50 p-4 dark:bg-white/5">' + dashOutline("text-gray-200 dark:text-white/15", 8, 1, "8 8") +
      '<span aria-hidden="true" class="relative inline-flex size-12 shrink-0 items-center justify-center rounded-full text-gray-400  dark:text-gray-500">' + dashOutline("text-gray-300 dark:text-white/20", "50%", 1, "4 4") + ICON.userPlus + "</span>" +
      '<div class="flex min-w-0 flex-col gap-1"><h2 id="se-own-breakdown-title" class="type-title-card text-default">Add owners to provide the business ownership breakdown</h2>' +
      '<p class="type-description text-tertiary">The total must be of 100%.</p></div></div>'
    );
  }

  function showAddOwner() {
    if (view.readOnly || savedTotal() >= 10000) return false;
    // Figma: hidden while the very first owner is being filled; shown once one is saved.
    return state.owners.length > 0 || !state.draft;
  }

  function pageHtml() {
    var list = state.owners.slice();
    if (state.draft) list.push(state.draft);
    return (
      '<div class="flex flex-col gap-12">' +
      '<section aria-labelledby="se-own-breakdown-title" class="flex flex-col gap-2">' +
      (list.length
        ? '<h2 id="se-own-breakdown-title" class="type-label-large text-default">Provide the business ownership breakdown</h2>' +
          '<ul role="list" class="flex flex-col gap-2">' + list.map(ownerHtml).join("") + "</ul>"
        : emptyHtml()) +
      '<div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pt-2">' +
      // Figma R1 2. Ownership 29761:29724 (Andrian 2026-11-30): a plain "+ Add Owner" link (the SE pill, DS-060, is gone).
      (showAddOwner() ? '<button type="button" data-own-add class="' + ADD_OWNER_LINK + '">' + ICON.plus.replace("size-4", "size-4.5 text-blue-500 dark:text-blue-400") + "Add Owner</button>" : "<span></span>") +
      '<p data-own-total aria-live="polite" class="ml-auto flex items-center gap-4">' + totalHtml() + "</p>" +
      "</div></section>" +
      '<section aria-labelledby="se-own-legal-title" class="flex flex-col gap-4">' +
      '<div class="flex flex-col gap-1"><h2 id="se-own-legal-title" class="type-title-card text-default">Legal Entity</h2>' +
      '<p class="type-description text-tertiary">Please provide the documents related to your business organization.</p></div>' +
      '<div class="' + DIVIDER + '"></div>' +
      uploadRow("se-own-orgdoc", "Attach the Organization Document", "Articles of Incorporation, Articles of Association or Articles of Organization") +
      "</section></div>"
    );
  }

  /* ---------- render ---------- */

  function destroyUploads() {
    view.uploads.forEach(function (u) { if (u && u.destroy) u.destroy(); });
    view.uploads = [];
  }

  function mountUpload(slotId, opts) {
    var el = view.root.querySelector('[data-own-upload="' + slotId + '"]');
    if (!el || !window.FileUpload) return null;
    var up = window.FileUpload.mount(el, {
      id: slotId,
      name: slotId,
      label: opts.label,
      title: opts.title, // Figma File Upload Done: the document name as title, the file name in the gray line
      attach: UPLOAD_ROWS[slotId],
      accept: UPLOAD.accept,
      acceptLabel: UPLOAD.acceptLabel,
      maxSizeMb: UPLOAD.maxSizeMb,
      disabled: view.readOnly,
      files: opts.files || [],
      onChange: opts.onChange,
    });
    view.uploads.push(up);
    return up;
  }

  function render() {
    if (!view.root) return;
    destroyUploads();
    view.root.innerHTML = pageHtml();
    view.docUpload = mountUpload("se-own-orgdoc", {
      label: "Attach the Organization Document",
      title: "Organization Document",
      files: state.doc,
      onChange: function (files) { state.doc = files; persist(); progress(); applyDocError(); },
    });
    applyDocError();
    view.root.querySelectorAll("[data-own-form]").forEach(bindForm);
    progress();
  }

  function cardEl(id) {
    return view.root.querySelector('[data-own-card="' + id + '"]');
  }

  function focusLater(el) {
    if (el) setTimeout(function () { el.focus(); }, 30);
  }

  /* ---------- form: read, validate, visibility ---------- */

  /** Value of a field. A freshly rendered el-select reports "" until Tailwind Plus upgrades it a task later, so fall back
   *  to its value attribute (a saved owner reopened as UK kept showing US rules: State / Province, ID type cleared). */
  function valOf(el) {
    if (!el) return "";
    return el.tagName === "EL-SELECT" ? el.value || el.getAttribute("value") || "" : el.value;
  }

  function readForm(form) {
    var get = function (key) {
      var el = form.querySelector('[data-f="' + key + '"]:not([type="radio"])');
      return el ? String(valOf(el) || "").trim() : "";
    };
    var radio = function (key) {
      var el = form.querySelector('[data-f="' + key + '"]:checked');
      return el ? el.value : "";
    };
    var type = radio("type") || "individual";
    var out = {
      type: type,
      firstName: get("firstName"),
      lastName: get("lastName"),
      legalName: get("legalName"),
      answer: radio("answer"),
      share: get("share"),
      details: {},
      govId: form._govId ? form._govId.getFiles() : [],
    };
    var box = form.querySelector('[data-own-details="' + type + '"]');
    fieldsOf(type).forEach(function (f) {
      var el = box.querySelector('[data-f="' + f.key + '"]');
      out.details[f.key] = el ? String(valOf(el) || "").trim() : "";
    });
    return out;
  }

  function validDate(v) {
    var m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(v);
    if (!m) return false;
    var d = new Date(+m[3], +m[1] - 1, +m[2]);
    return d.getMonth() === +m[1] - 1 && d.getDate() === +m[2] && d < new Date() && +m[3] > 1900;
  }

  /** Errors by field key for the current values (only for what is visible). */
  function errorsFor(id, v) {
    var e = {};
    if (v.type === "legal") {
      if (!v.legalName) e.legalName = "Business Legal Name is required.";
    } else {
      if (!v.firstName) e.firstName = "First Name is required.";
      if (!v.lastName) e.lastName = "Last Name is required.";
    }
    if (!v.answer) e.answer = MSG.select;
    var c = cents(v.share);
    if (v.share === "" || c == null) e.share = MSG.share;
    else if (c > 10000 || savedTotal(id) + c > 10000) e.share = MSG.over;
    else if (v.answer === "yes" && c < 2000) e.share = MSG.shareYes;
    else if (v.answer === "no" && c >= 2000) e.share = MSG.shareNo;
    if (needsDetails(v.answer, c)) {
      fieldsOf(v.type).forEach(function (f) {
        var val = v.details[f.key];
        var uk = v.details.country === "GB";
        if (f.key === "state" && uk) return; // no State / Province in the United Kingdom
        if (!val) { if (!f.optional) e[f.key] = (uk && GEO_LABELS[f.key] ? GEO_LABELS[f.key][1] : f.label) + " is required."; return; }
        if (f.kind === "date" && !validDate(val)) e[f.key] = MSG.date;
        if (f.kind === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) e[f.key] = MSG.email;
        if (f.kind === "phone" && val.replace(/\D/g, "").length !== (uk ? 12 : 11)) e[f.key] = MSG.phone;
      });
      if (v.type === "individual" && !v.govId.length) e.govId = "Government Issued Identification is required.";
    }
    return e;
  }

  /** Visible wrapper of a field (the Individual and Legal details share keys such as zip / city). */
  function wrapFor(form, key) {
    var all = form.querySelectorAll('[data-own-field="' + key + '"]');
    for (var i = 0; i < all.length; i += 1) { if (!all[i].closest("[hidden]")) return all[i]; }
    return null;
  }

  function controlFor(form, key) {
    if (key === "govId") return form.querySelector('[data-own-upload] input[type="file"]');
    var wrap = wrapFor(form, key);
    if (!wrap) return null;
    var ctl = wrap.querySelector("[data-f]");
    if (!ctl) return null;
    if (ctl.tagName === "EL-SELECT") return ctl.querySelector("button");
    return ctl;
  }

  /** Shows the errors of touched fields (all after Save; the > 100 error at once). Returns the first shown key. */
  function applyErrors(form, errs) {
    var id = form.getAttribute("data-own-form");
    var tried = !!state.tried[id];
    var first = null;
    form.querySelectorAll("[data-own-field]").forEach(function (wrap) {
      var key = wrap.getAttribute("data-own-field");
      var hidden = !!wrap.closest("[hidden]");
      var ctl = wrap.querySelector("[data-f]");
      var p = wrap.querySelector(":scope > p[id$='-error']");
      if (!ctl || !p) return;
      var touchKey = ctl.type === "radio" ? ctl.name : ctl.id;
      var show = !hidden && !!errs[key] && (tried || !!state.touched[touchKey] || errs[key] === MSG.over);
      p.textContent = show ? errs[key] : "";
      p.classList.toggle("hidden", !show);
      if (ctl.type === "radio") {
        wrap.querySelectorAll('input[type="radio"]').forEach(function (r) { r.setAttribute("aria-invalid", show ? "true" : "false"); });
      } else if (ctl.tagName === "EL-SELECT") {
        ctl.querySelector("button").setAttribute("aria-invalid", show ? "true" : "false");
      } else {
        window.OBField.setError(ctl, show);
      }
      if (show && !first) first = key;
    });
    // Government Issued Identification: the File Upload shows its own error line.
    var gov = form._govId;
    if (gov) {
      var govShow = !!errs.govId && (tried || !!state.touched[fid(id, "govId")]);
      if (govShow) { gov.setError(errs.govId); form._govErr = true; if (!first) first = "govId"; }
      else if (form._govErr) { gov.setError(null); form._govErr = false; }
      flagUploadDesc(fid(id, "govId"), govShow);
    }
    return first;
  }

  function syncVisibility(form, v) {
    form.querySelectorAll("[data-own-names]").forEach(function (el) { el.hidden = el.getAttribute("data-own-names") !== v.type; });
    var on = needsDetails(v.answer, cents(v.share));
    form.querySelectorAll("[data-own-details]").forEach(function (el) { el.hidden = !(on && el.getAttribute("data-own-details") === v.type); });
  }

  function snapshot(v) {
    return JSON.stringify([v.type, v.firstName, v.lastName, v.legalName, v.answer, v.share, v.details, v.govId.map(function (f) { return f.name; })]);
  }

  function refresh(form) {
    var id = form.getAttribute("data-own-form");
    var v = readForm(form);
    syncVisibility(form, v);
    v = readForm(form);
    // Keep the new owner's typed values in state (and sessionStorage) as they change, not only on Save.
    if (isDraft(id) && !view.readOnly) {
      var keep = JSON.parse(JSON.stringify(v));
      keep.id = id;
      state.draft = keep;
      persist();
    }
    // Unsaved changes to a saved owner are kept too (dropped on Save / Cancel / opening another owner).
    if (!isDraft(id) && !view.readOnly && form._initial) {
      var changed = snapshot(v) !== form._initial;
      var had = !!(state.edit && state.edit.id === id);
      if (changed) state.edit = { id: id, v: JSON.parse(JSON.stringify(v)), initial: form._initial };
      else if (had) state.edit = null;
      if (changed || had) persist();
    }
    var errs = errorsFor(id, v);
    applyErrors(form, errs);
    var save = form.querySelector("[data-own-save]");
    if (save && !isDraft(id)) save.disabled = snapshot(v) === form._initial;
    return errs;
  }

  /* ---------- input masks ---------- */

  function maskShare(value) {
    var s = value.replace(/[^\d.]/g, "");
    var dot = s.indexOf(".");
    if (dot !== -1) s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, "").slice(0, 2);
    var intPart = dot === -1 ? s : s.slice(0, dot);
    if (intPart.length > 3) s = intPart.slice(0, 3) + (dot === -1 ? "" : s.slice(dot));
    return s;
  }

  function maskDate(value) {
    var d = value.replace(/\D/g, "").slice(0, 8);
    if (d.length > 4) return d.slice(0, 2) + "-" + d.slice(2, 4) + "-" + d.slice(4);
    if (d.length > 2) return d.slice(0, 2) + "-" + d.slice(2);
    return d;
  }

  function maskPhone(value, country) {
    var raw = String(value || "").trim();
    var d = raw.replace(/\D/g, "");
    if (country === "GB") {
      if (/^\+1 \(|^\+1\b/.test(raw)) d = d.slice(1);
      else if (d.slice(0, 2) === "44") d = d.slice(2);
      if (d.charAt(0) === "0") d = d.slice(1);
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


  // Dashed outline drawn as SVG so the dash length matches Figma (CSS border-dashed can't set it). Parent: relative.
  // w = stroke width, dash = "8 8", cls = colour classes (currentColor; group states / dark work as usual).
  function dashOutline(cls, rx, w, dash) {
    var half = w / 2;
    return '<svg aria-hidden="true" class="pointer-events-none absolute inset-0 size-full overflow-visible ' + cls + '">' +
      '<rect x="' + half + '" y="' + half + '" rx="' + rx + '" class="[height:calc(100%-' + w + 'px)] [width:calc(100%-' + w + 'px)]" fill="none" stroke="currentColor" stroke-width="' + w + '" stroke-dasharray="' + dash + '" /></svg>';
  }

  function bindOwnSelect(form, sel) {
    sel.addEventListener("change", function () {
      state.touched[sel.id] = true;
      if (sel.getAttribute("data-f") === "country") applyGeo(form, sel.closest("[data-own-details]"));
      refresh(form);
    });
  }

  /** Country of the Additional Details box an element sits in ("US" when unknown). */
  function countryIn(el) {
    var box = el && el.closest ? el.closest("[data-own-details]") : null;
    var sel = box && box.querySelector('el-select[data-f="country"]');
    return valOf(sel) || "US";
  }

  /** One Additional Details box follows its Country: State / Province list (US / Canada) or hidden (UK), City / Zip labels,
   *  phone placeholder and format. A State not in the new list is cleared. */
  function applyGeo(form, box) {
    if (!box) return;
    var country = countryIn(box.querySelector("[data-f]"));
    var uk = country === "GB";
    var stWrap = box.querySelector('[data-own-field="state"]');
    if (stWrap) {
      var list = country === "CA" ? PROVINCES : STATES;
      var kind = uk ? "none" : country === "CA" ? "ca" : "us";
      if (stWrap.getAttribute("data-geo") !== kind) {
        var sel = stWrap.querySelector("el-select");
        var value = valOf(sel);
        if (!list.some(function (o) { return o.value === value; }) || uk) value = "";
        var ownerId = form.getAttribute("data-own-form");
        var scope = sel ? sel.id.slice(fid(ownerId, "").length).replace(/-?state$/, "") : "";
        var f = { key: "state", label: "State / Province", kind: "select", options: list };
        var tmp = document.createElement("div");
        tmp.innerHTML = selectField(ownerId, f, value, scope);
        var fresh = tmp.firstElementChild;
        stWrap.replaceWith(fresh);
        stWrap = fresh;
        stWrap.setAttribute("data-geo", kind);
        var freshSel = stWrap.querySelector("el-select");
        if (freshSel && form._bound) bindOwnSelect(form, freshSel); // first pass: bindForm binds every select after
      }
      stWrap.hidden = uk;
    }
    // ID type list follows the Country too (UK / Canada: Passport, Driver's License, Other government issued ID).
    var noSsn = uk || country === "CA";
    var idWrap = box.querySelector('[data-own-field="idType"]');
    if (idWrap && idWrap.getAttribute("data-geo") !== (noSsn ? "nossn" : "us")) {
      var idSel = idWrap.querySelector("el-select");
      var idList = noSsn ? ID_TYPES_UK : ID_TYPES;
      var idVal = valOf(idSel);
      if (!idList.some(function (o) { return o.value === idVal; })) idVal = "";
      var oid = form.getAttribute("data-own-form");
      var idScope = idSel ? idSel.id.slice(fid(oid, "").length).replace(/-?idType$/, "") : "";
      var t2 = document.createElement("div");
      t2.innerHTML = selectField(oid, { key: "idType", label: "ID", kind: "select", options: idList, placeholder: "Select ID type" }, idVal, idScope);
      var freshId = t2.firstElementChild;
      idWrap.replaceWith(freshId);
      freshId.setAttribute("data-geo", noSsn ? "nossn" : "us");
      var fs = freshId.querySelector("el-select");
      if (fs && form._bound) bindOwnSelect(form, fs);
    }
    var zipWrap = box.querySelector('[data-own-field="zip"]');
    // The Individual State / Zip pair: Postcode takes the whole row in the UK.
    if (zipWrap && stWrap && zipWrap.parentElement === stWrap.parentElement) zipWrap.classList.toggle("col-span-2", uk);
    Object.keys(GEO_LABELS).forEach(function (key) {
      var w = box.querySelector('[data-own-field="' + key + '"]');
      var label = w && w.querySelector("label");
      if (label && !label.hasAttribute("data-geo-default")) label.setAttribute("data-geo-default", label.textContent);
      if (label) label.textContent = uk ? GEO_LABELS[key][1] : label.getAttribute("data-geo-default");
    });
    box.querySelectorAll('input[type="tel"]').forEach(function (input) {
      input.placeholder = PHONE_PH[uk ? "GB" : "US"];
      var masked = maskPhone(input.value, country);
      if (masked !== input.value) input.value = masked;
    });
  }

  function bindForm(form) {
    var id = form.getAttribute("data-own-form");
    var o = editFor(id) || ownerById(id);
    var gov = fid(id, "govId");
    form._govId = mountUpload(gov, {
      label: "Attach the Government Issued Identification",
      title: "Government Issued Identification",
      files: (o && o.govId) || [],
      onChange: function () { state.touched[gov] = true; refresh(form); },
    });
    form.querySelectorAll("[data-own-details]").forEach(function (box) { applyGeo(form, box); });
    if (view.readOnly) return;
    // With restored changes, compare against the saved owner's snapshot, so Save changes stays enabled.
    form._initial = state.edit && state.edit.id === id ? state.edit.initial : snapshot(readForm(form));
    if (state.edit && state.edit.id === id) refresh(form);

    form.addEventListener("input", function (e) {
      var t = e.target;
      var key = t.getAttribute && t.getAttribute("data-f");
      if (t.tagName === "INPUT" && t.type !== "radio" && t.type !== "file") {
        var masked = key === "share" ? maskShare(t.value) : key === "dob" ? maskDate(t.value) : /phone/i.test(key || "") ? maskPhone(t.value, countryIn(t)) : t.value;
        if (masked !== t.value) t.value = masked;
      }
      refresh(form);
    });
    form.addEventListener("change", function (e) {
      if (e.target.type === "radio") state.touched[e.target.name] = true;
      refresh(form);
    });
    // el-select fires change on itself; mark it touched once a value is picked.
    form.querySelectorAll("el-select").forEach(function (sel) { bindOwnSelect(form, sel); });
    form._bound = true;
    // Date of Birth calendar (smart-enroll/date-picker.js): a pick writes MM-DD-YYYY + input, so the mask and errors run.
    if (window.SEDatePicker) {
      form.querySelectorAll('input[data-f="dob"]').forEach(function (input) {
        window.SEDatePicker.attach(input, { button: input.parentElement.querySelector("[data-own-cal]") });
        // Field + calendar button + calendar card (with its Month / Year lists) are one unit: moving focus between
        // them doesn't mark the field touched (no "required" error while picking, Andrian 2026-12-01). It is
        // touched once focus has left the whole unit and the calendar is closed.
        var unit = input.parentElement;
        var leave = function () {
          setTimeout(function () {
            if ((input._sedp && input._sedp.matches(":popover-open")) || unit.contains(document.activeElement)) return;
            if (!state.touched[input.id]) { state.touched[input.id] = true; refresh(form); }
          }, 0);
        };
        unit.addEventListener("focusout", function (e) { if (!unit.contains(e.relatedTarget)) leave(); });
        if (input._sedp) input._sedp.addEventListener("toggle", function (e) { if (e.newState === "closed") leave(); });
      });
    }
    form.addEventListener("focusout", function (e) {
      var t = e.target;
      if (t._sedp) return; // Date of Birth with a calendar: see the unit above.
      if (t.tagName === "INPUT" && t.type !== "radio" && t.type !== "file" && t.id) {
        state.touched[t.id] = true;
        refresh(form);
      }
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      save(form);
    });
  }

  /* ---------- actions ---------- */

  function save(form) {
    var id = form.getAttribute("data-own-form");
    state.tried[id] = true;
    var errs = refresh(form);
    var keys = Object.keys(errs);
    if (keys.length) {
      var ctl = controlFor(form, applyErrors(form, errs));
      var total = view.root.querySelector("[data-own-total]");
      if (total) total.innerHTML = totalHtml();
      if (ctl) ctl.focus();
      return;
    }
    var v = readForm(form);
    if (!needsDetails(v.answer, cents(v.share))) { v.details = {}; v.govId = []; }
    if (v.type === "legal") { v.firstName = ""; v.lastName = ""; v.govId = []; } else { v.legalName = ""; }
    v.id = id;
    if (isDraft(id)) {
      state.owners.push(v);
      state.draft = null;
    } else {
      state.owners = state.owners.map(function (o) { return o.id === id ? v : o; });
    }
    delete state.tried[id];
    state.openId = null;
    state.edit = null;
    persist();
    render();
    focusLater(view.root.querySelector('[data-own-toggle="' + id + '"]'));
  }

  function cancel(id) {
    delete state.tried[id];
    if (isDraft(id)) {
      state.draft = null;
      state.openId = null;
      persist();
      render();
      focusLater(view.root.querySelector("[data-own-add]"));
      return;
    }
    state.openId = null;
    state.edit = null;
    persist();
    render();
    focusLater(view.root.querySelector('[data-own-toggle="' + id + '"]'));
  }

  function toggle(id) {
    // Keep what was typed in a collapsed new owner; edits to a saved owner are dropped (one form open).
    var openForm = state.openId && view.root.querySelector('[data-own-form="' + state.openId + '"]');
    if (openForm && isDraft(state.openId)) {
      var v = readForm(openForm);
      v.id = state.draft.id;
      state.draft = v;
    }
    state.openId = state.openId === id ? null : id;
    if (state.edit && state.edit.id !== state.openId) state.edit = null;
    if (!view.readOnly) persist(); // read-only: expanding an owner is view state only, storage stays untouched
    render();
    var btn = view.root.querySelector('[data-own-toggle="' + id + '"]');
    focusLater(btn);
  }

  function addOwner() {
    state.edit = null; // opening the new owner closes (and drops changes to) a saved one
    if (state.draft) {
      state.openId = state.draft.id;
      render();
    } else {
      state.draft = { id: uid(), type: "individual", firstName: "", lastName: "", legalName: "", answer: "", share: "", details: {}, govId: [] };
      state.openId = state.draft.id;
      render();
    }
    var card = cardEl(state.draft.id);
    if (card) {
      card.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      focusLater(card.querySelector('input[data-f="type"]:checked'));
    }
  }

  function removeOwner(id) {
    var o = ownerById(id);
    if (!o) return;
    var done = function () {
      var i = state.owners.indexOf(o);
      state.owners = state.owners.filter(function (x) { return x.id !== id; });
      if (state.openId === id) state.openId = null;
      if (state.edit && state.edit.id === id) state.edit = null;
      delete state.tried[id];
      persist();
      render();
      var next = state.owners[i] || state.owners[i - 1];
      focusLater(next ? view.root.querySelector('[data-own-remove="' + next.id + '"]') : view.root.querySelector("[data-own-add]"));
    };
    if (!window.OBModal) { done(); return; }
    // Figma 30219:79063: warning icon, "Are you sure you want to do this?", Confirm (danger) / Cancel (secondary), X.
    window.OBModal.open(
      '<div class="flex flex-col items-center gap-6 px-6 pb-6">' +
      '<span class="inline-flex size-11 items-center justify-center rounded-full bg-red-100 dark:bg-red-500/10">' + ICON.warning + "</span>" +
      '<div class="flex w-full flex-col gap-2 text-center">' +
      '<h2 id="se-own-remove-title" class="type-title-modal text-default">Are you sure you want to do this?</h2>' +
      '<p class="sr-only">' + esc(displayName(o)) + " will be removed from the ownership breakdown.</p>" +
      "</div></div>",
      "se-own-remove-title",
      {
        stack: !!view.root.closest("[data-ob-modal]"), // the form lent to Submit Step 2: confirm over Submit, not instead
        footer:
          '<div class="flex flex-col gap-3 px-6 pb-6">' +
          '<button type="button" data-own-remove-confirm class="' + BTN_DANGER_XL + '">Confirm</button>' +
          '<button type="button" data-ob-modal-close class="' + BTN_SECONDARY_XL + '">Cancel</button>' +
          "</div>",
      }
    );
    var confirm = document.querySelector("[data-own-remove-confirm]");
    if (confirm) {
      confirm.addEventListener("click", function () {
        window.OBModal.close();
        done();
      });
    }
  }

  function onClick(e) {
    var t = e.target.closest("[data-own-add], [data-own-toggle], [data-own-remove], [data-own-cancel]");
    if (!t || !view.root.contains(t)) return;
    if (t.tagName === "A") e.preventDefault(); // read-only toggle <a href="#" role="button">
    if (view.readOnly && !t.hasAttribute("data-own-toggle")) return; // read-only: only expand / collapse
    if (t.hasAttribute("data-own-add")) addOwner();
    else if (t.hasAttribute("data-own-toggle")) toggle(t.getAttribute("data-own-toggle"));
    else if (t.hasAttribute("data-own-remove")) removeOwner(t.getAttribute("data-own-remove"));
    else if (t.hasAttribute("data-own-cancel")) cancel(t.getAttribute("data-own-cancel"));
  }

  /** Space on the read-only toggle (<a role="button">; Enter already clicks a link). */
  function onKeydown(e) {
    if (e.key !== " ") return;
    var t = e.target.closest && e.target.closest("a[data-own-toggle]");
    if (!t || !view.root.contains(t)) return;
    e.preventDefault();
    t.click();
  }

  /* ---------- demo scenarios (shell "Ownership scenario" panel, ?own=<key>; Andrian 2026-12-08) ---------- */

  // Demo only — the tab's own behaviour is unchanged (T5 TCDM-5245 is Vasile's). Same pattern as Business Information: a
  // preset is written over this tab's storage (se_tab_ownership, the shape load() reads) on every load with ?own=; the
  // shell keeps and restores the user's own copy. Key = "<owners>.<type>.<share>.<total>.<country>.<doc>" (the panel
  // order: how a user builds the breakdown), parts in any order, unnamed parts = defaults (one.ind.ge20.under.us, doc
  // Attached for 100%, else Missing). Every combination is a state the real tab can be in: a pick that the ones above make
  // impossible is coerced (demoFix) and disabled in the panel (demoAllowed).
  //   owners  none (empty state, 0 / 100%) | one | two | three — owner rows, the open one (over / missing) included
  //   type    ind | legal | mixed (Individual, Legal Entity, Individual… ; 2+ owners)
  //   share   ge20 | lt20 — Owner 1's share: 20% or more (answer Yes, Additional Details filled) | under 20% (No, none)
  //   total   under (saved total under 100%) | full (100%) | over (the last owner open, filled, its share takes the total
  //           above 100: "The total ownership can't exceed 100%.", Save blocked — as when typing) | missing (the last
  //           owner open, every required error shown, as after Next Step — Figma 30198:47456). 1 owner under 20%: under /
  //           missing only.
  //   country the Additional Details address country of every owner that has them (US / UK / Canada), or multi (Mixed
  //           countries: those owners in turn US, UK, Canada, each with its own rules; needs 2+ such owners)
  //   doc     nodoc | doc — the Legal Entity section's Organization Document (the applicant business's, always required)
  // Old keys still load: empty = none, incomplete = under.one.ind, complete = full.two.mixed (Individual 75% + Legal 25%).
  var DEMO_SCENARIOS = [
    { key: "none", group: "Owners", label: "None", name: "No owners", hint: "No owners yet: the empty state, 0 / 100%.", figma: "29761:29724", tab: "empty" },
    { key: "one", group: "Owners", label: "1", name: "1 owner", hint: "", figma: "", tab: null },
    { key: "two", group: "Owners", label: "2", name: "2 owners", hint: "", figma: "", tab: null },
    { key: "three", group: "Owners", label: "3", name: "3 owners", hint: "", figma: "", tab: null },
    { key: "ind", group: "Type", label: "Individual", name: "Individual", hint: "Every owner an Individual.", figma: "30219:54511", tab: null },
    { key: "legal", group: "Type", label: "Legal Entity", name: "Legal Entity", hint: "Every owner a Legal Entity.", figma: "30219:68324", tab: null },
    { key: "mixed", group: "Type", label: "Mixed", name: "Mixed types", hint: "Individual, Legal Entity, Individual (2+ owners).", figma: "30219:75173", tab: null },
    { key: "ge20", group: "Share", label: "20% or more", name: "Owner 1 20%+", hint: "Owner 1 answers Yes: Additional Details shown and filled.", figma: "30219:54511", tab: null },
    { key: "lt20", group: "Share", label: "Under 20%", name: "Owner 1 <20%", hint: "Owner 1 answers No: no Additional Details.", figma: "30219:50256", tab: null },
    { key: "under", group: "Total", label: "Under 100%", short: "<100%", name: "Under 100%", hint: "Saved owners total under 100%.", figma: "30219:54511", tab: "progress" },
    { key: "full", group: "Total", label: "100%", name: "100%", hint: "Saved owners total exactly 100%.", figma: "30219:75173", tab: "complete" },
    { key: "over", group: "Total", label: "Over 100%", short: ">100%", name: "Over 100%", hint: "The last owner open with a share that takes the total above 100%: Save blocked.", figma: "", tab: "progress" },
    { key: "missing", group: "Total", label: "Missing", name: "Missing", hint: "The last owner open with every required error.", figma: "30198:47456", tab: "attention" },
    { key: "us", group: "Country", label: "US", name: "US", hint: "Owners' address in the United States.", figma: "30219:54511", tab: null },
    { key: "uk", group: "Country", label: "UK", name: "UK", hint: "London: no State, City / Town, Postcode, +44 phones.", figma: "", tab: null },
    { key: "ca", group: "Country", label: "Canada", name: "Canada", hint: "Toronto: Ontario, postal code, no SSN.", figma: "", tab: null },
    { key: "multi", group: "Country", label: "Mixed", name: "Mixed countries", hint: "Owners with Additional Details in turn US, UK, Canada, each with its own address rules (2+ such owners).", figma: "", tab: null },
    { key: "nodoc", group: "Document", label: "Missing", name: "No document", hint: "Organization Document not attached.", figma: "29761:29724", tab: null },
    { key: "doc", group: "Document", label: "Attached", name: "Document", hint: "Organization Document attached.", figma: "30219:75173", tab: null },
  ];
  var DEMO_DIMS = { owners: ["none", "one", "two", "three"], type: ["ind", "legal", "mixed"], share: ["ge20", "lt20"], total: ["under", "full", "over", "missing"], country: ["us", "uk", "ca", "multi"], doc: ["nodoc", "doc"] };
  var DEMO_ALIASES = { empty: ["none"], incomplete: ["under", "one", "ind"], complete: ["full", "two", "mixed"] }; // the first panel's keys
  var DEMO_CODES = { us: "US", uk: "GB", ca: "CA" };
  // Shares per Total / owners / Owner 1 share, in row order (over / missing: the last one is the open owner). Saved totals
  // stay under 100% where an owner is open (Add Owner is offered only then); missing: the open owner's share is empty.
  var DEMO_SHARES = {
    under: { one: { ge20: [60], lt20: [15] }, two: { ge20: [40, 20], lt20: [15, 45] }, three: { ge20: [30, 20, 10], lt20: [15, 25, 20] } },
    full: { one: { ge20: [100] }, two: { ge20: [75, 25], lt20: [15, 85] }, three: { ge20: [50, 30, 20], lt20: [15, 45, 40] } },
    over: { one: { ge20: [120] }, two: { ge20: [75, 40], lt20: [15, 90] }, three: { ge20: [50, 30, 30], lt20: [15, 45, 50] } },
    missing: { one: { ge20: [""], lt20: [""] }, two: { ge20: [60, ""], lt20: [15, ""] }, three: { ge20: [40, 20, ""], lt20: [15, 45, ""] } },
  };
  // Invented people and companies (no real clients). Phones in the tab's own mask (US / CA 11 digits, UK 12).
  var DEMO_PEOPLE = {
    US: {
      people: [["Daniel", "Reyes"], ["Maya", "Chen"], ["Samuel", "Ortiz"]], mail: "example.com",
      companies: ["Northwind Holdings LLC", "Bayview Partners LP", "Cedar Ridge Capital LLC"],
      person: { dob: "07-14-1982", address1: "2450 Mission Street", address2: "Apt 5B", city: "San Francisco", state: "CA", zip: "94110", phone: "+1 (415) 555-0136", nationality: "US", idType: "drivers-license", idNumber: "D4821937", idCountry: "US" },
      company: { address: "500 Market Street", zip: "94105", city: "San Francisco", building: "", apt: "", state: "CA", bizPhone: "+1 (415) 555-0190", incCountry: "US" },
    },
    GB: {
      people: [["Olivia", "Bennett"], ["Harry", "Collins"], ["Amelia", "Hughes"]], mail: "example.co.uk",
      companies: ["Thornbury Capital Ltd", "Ashford Ventures Ltd", "Kingsmere Holdings plc"],
      person: { dob: "03-22-1985", address1: "42 Camden High Street", address2: "Flat 3", city: "London", state: "", zip: "NW1 0JH", phone: "+44 2079 460321", nationality: "GB", idType: "passport", idNumber: "533401372", idCountry: "GB" },
      company: { address: "18 King William Street", zip: "EC4N 7BP", city: "London", building: "", apt: "", state: "", bizPhone: "+44 2079 460555", incCountry: "GB" },
    },
    CA: {
      people: [["Liam", "Tremblay"], ["Chloe", "Gagnon"], ["Noah", "MacDonald"]], mail: "example.ca",
      companies: ["Lakeshore Ventures Inc.", "Maple Crest Holdings Ltd.", "Northshore Capital Corp."],
      person: { dob: "11-05-1979", address1: "88 Queen Street West", address2: "Unit 1203", city: "Toronto", state: "ON", zip: "M5H 2N2", phone: "+1 (416) 555-0173", nationality: "CA", idType: "passport", idNumber: "AB123456", idCountry: "CA" },
      company: { address: "1 First Canadian Place", zip: "M5X 1A9", city: "Toronto", building: "", apt: "", state: "ON", bizPhone: "+1 (416) 555-0199", incCountry: "CA" },
    },
  };
  var DEMO_ID_FILE = { name: "passport_scan.pdf", size: 1258291, type: "PDF" };
  var DEMO_ORG_FILE = { name: "articles_of_incorporation.pdf", size: 2097152, type: "PDF" };
  // active = the spec in effect; errors = Missing (Next Step flags); open = an owner form is open (Missing / Over: refresh it
  // after the first render so its errors show).
  var demo = { active: null, urlDone: false, errors: false, open: false };

  /** The parts a key names ({ total?, owners?, type?, share?, country?, doc? }), null when a part is unknown or repeated. */
  function demoParts(key) {
    var raw = String(key || "").split(".");
    if (!raw[0] || raw.length > 6) return null;
    var parts = [];
    raw.forEach(function (x) { parts = parts.concat(DEMO_ALIASES[x] || [x]); });
    var out = {};
    for (var i = 0; i < parts.length; i++) {
      var dim = Object.keys(DEMO_DIMS).filter(function (d) { return DEMO_DIMS[d].indexOf(parts[i]) !== -1; })[0];
      if (!dim || out[dim]) return null;
      out[dim] = parts[i];
    }
    return out;
  }

  /** What the choices above allow: Mixed needs 2+ owners; one owner under 20% can't make 100% or more. */
  function demoAllowed(sp) {
    var one = sp.owners === "one", low = one && sp.share === "lt20";
    return { mixed: !one, full: !low, over: !low, multi: demoDetailsCount(sp) >= 2 };
  }

  /** Coerces a spec to a real state (a pick the ones above make impossible falls back to the nearest one). */
  function demoFix(sp) {
    var ok = demoAllowed(sp);
    if (!ok.mixed && sp.type === "mixed") sp.type = "ind";
    if (!ok[sp.total] && ok[sp.total] !== undefined) sp.total = "under";
    if (sp.country === "multi" && !demoAllowed(sp).multi) sp.country = "us"; // after the Total fix: it changes the owners
    return sp;
  }

  function demoDefaultDoc(sp) {
    return sp.owners !== "none" && sp.total === "full" ? "doc" : "nodoc";
  }

  /** Spec of a key; unnamed parts = defaults (doc follows Owners + Total). */
  function demoSpecOf(key) {
    var p = demoParts(key);
    if (!p) return null;
    var sp = { owners: p.owners || "one", type: p.type || "ind", share: p.share || "ge20", total: p.total || "under", country: p.country || "us", doc: p.doc };
    if (!sp.doc) sp.doc = demoDefaultDoc(sp);
    return demoFix(sp);
  }

  function demoKeyOf(sp) {
    return sp ? [sp.owners, sp.type, sp.share, sp.total, sp.country, sp.doc].join(".") : null;
  }

  function demoUrlKey() {
    return demoKeyOf(demoSpecOf(new URLSearchParams(window.location.search).get("own")));
  }

  function demoDated(file) {
    var d = new Date();
    return Object.assign({ date: ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2) + "-" + d.getFullYear() }, file);
  }

  /** The stored record a preset writes (same shape as persist()). */
  function demoRecord(sp) {
    var rot = ["US", "GB", "CA"], nD = 0; // Mixed countries: the k-th owner with Additional Details gets rot[k % 3]
    var code = DEMO_CODES[sp.country] || "US";
    var who = DEMO_PEOPLE[code];
    var rec = { owners: [], doc: sp.doc === "doc" ? [demoDated(DEMO_ORG_FILE)] : [], draft: null, edit: null, openId: null };
    if (sp.owners === "none") return rec;
    var shares = ((DEMO_SHARES[sp.total] || {})[sp.owners] || {})[sp.share];
    if (!shares) return rec; // an impossible mix (1 owner under 20% at 100%+) before demoFix: nothing to count
    var nP = 0, nC = 0;
    shares.forEach(function (share, i) {
      var legal = sp.type === "legal" || (sp.type === "mixed" && i % 2 === 1);
      var last = i === shares.length - 1;
      var open = last && (sp.total === "over" || sp.total === "missing");
      if (sp.country === "multi") {
        var yes = sp.total === "missing" && open ? !(i === 0 && sp.share === "lt20") : share >= 20;
        code = yes ? rot[nD++ % 3] : "US";
        who = DEMO_PEOPLE[code];
      }
      var o = { id: open ? "own_demo_new" : "own_demo_" + (i + 1), type: legal ? "legal" : "individual", firstName: "", lastName: "", legalName: "", answer: "", share: String(share), details: {}, govId: [] };
      if (sp.total === "missing" && open) {
        // Figma 30198:47456 (third frame): the open owner with its Entity Type and the 20% answer, everything else empty.
        o.answer = i === 0 && sp.share === "lt20" ? "no" : "yes";
        o.details = { country: code };
      } else {
        if (legal) o.legalName = who.companies[nC];
        else { o.firstName = who.people[nP][0]; o.lastName = who.people[nP][1]; }
        o.answer = share >= 20 ? "yes" : "no";
        if (share >= 20) {
          if (legal) {
            o.details = Object.assign({ country: code }, who.company, { bizEmail: "office@" + o.legalName.toLowerCase().replace(/[^a-z]+/g, "-").replace(/-+$/, "") + ".example" });
          } else {
            o.details = Object.assign({ country: code }, who.person, { email: (o.firstName + "." + o.lastName).toLowerCase() + "@" + who.mail });
            o.govId = [demoDated(DEMO_ID_FILE)];
          }
        }
      }
      if (legal) nC += 1; else nP += 1;
      if (open) { rec.draft = o; rec.openId = o.id; } else rec.owners.push(o);
    });
    return rec;
  }

  /** How many owners of the preset show Additional Details (where the address country applies). */
  function demoDetailsCount(sp) {
    var rec = demoRecord(Object.assign({}, sp, { country: "us" }));
    return rec.owners.concat(rec.draft ? [rec.draft] : []).filter(function (o) { return o.answer === "yes"; }).length;
  }

  function demoHasDetails(sp) {
    return demoDetailsCount(sp) > 0;
  }

  function demoWrite(sp) {
    try { window.sessionStorage.setItem(SE.storageKey(TAB), JSON.stringify(demoRecord(sp))); } catch (e) { /* private mode */ }
    demo.active = sp;
    demo.errors = sp.owners !== "none" && sp.total === "missing";
    demo.open = sp.owners !== "none" && (sp.total === "missing" || sp.total === "over");
    document.dispatchEvent(new CustomEvent("smart-enroll:own-demo-change", { detail: { key: demoKeyOf(sp) } }));
  }

  /** ?own= on this load: once, from the first load() (after the shell has kept the user's own copy). */
  function demoFromUrl() {
    if (demo.urlDone) return;
    demo.urlDone = true;
    var sp = demoSpecOf(new URLSearchParams(window.location.search).get("own"));
    if (sp) demoWrite(sp);
  }

  /** Missing preset: the flags Next Step sets (flagMissing), so the open owner, the total and the document show their errors. */
  function demoFlag() {
    state.tried = {};
    state.touched = {};
    if (state.openId) state.tried[state.openId] = true;
    state.docTried = true;
  }

  function demoShowErrors() {
    // A task later: the shell mounts the tab in a still-hidden panel, and applyErrors skips fields inside [hidden].
    // Missing: every error (tried); Over: only "can't exceed 100%", which shows without a Save (as when typing).
    setTimeout(function () {
      if (!view.root || view.readOnly) return;
      var open = state.openId && view.root.querySelector('[data-own-form="' + state.openId + '"]');
      if (open) refresh(open);
    }, 0);
  }

  /** In place: a whole key, or one part that keeps the other sections in effect. false = unknown. */
  function demoApply(key) {
    var p = demoParts(key);
    if (!p) return false;
    var cur = String(key).indexOf(".") === -1 && demo.active ? demo.active : {};
    var sp = { owners: p.owners || cur.owners || "one", type: p.type || cur.type || "ind", share: p.share || cur.share || "ge20", total: p.total || cur.total || "under",
      country: p.country || cur.country || "us", doc: p.doc || (p.total || p.owners ? null : cur.doc) };
    if (!sp.doc) sp.doc = demoDefaultDoc(sp);
    demoFix(sp);
    demo.urlDone = true;
    demoWrite(sp);
    load();
    if (!demo.errors) { state.tried = {}; state.touched = {}; state.docTried = false; }
    progress();
    if (view.root) { render(); if (demo.open) demoShowErrors(); }
    return demoKeyOf(sp);
  }

  window.SmartEnrollOwnership = window.SmartEnrollOwnership || {};
  window.SmartEnrollOwnership.demo = {
    /** [{ key, group, label, short?, name, hint, figma, tab }]: group Owners | Type | Share | Total | Country | Document, in
     *  panel order; short = the phone label, name = the toggle text; tab = the tab icon a Total (or None) gives. */
    scenarios: DEMO_SCENARIOS.map(function (q) { return Object.assign({}, q); }),
    /** Writes the preset in place and redraws ("full", "uk", "two.mixed.over"). Normalised key, false when unknown.
     *  Fires document "smart-enroll:own-demo-change" { key }. */
    apply: demoApply,
    /** "<owners>.<type>.<share>.<total>.<country>.<doc>" in effect (URL or apply), null = the user's own data. */
    currentKey: function () { return demoKeyOf(demo.active) || demoUrlKey(); },
    /** Normalised key of ?own= on this load, null without one. */
    demoKey: demoUrlKey,
    /** Spec of a key (coerced to a real state), null when unknown; specKey(spec) → the normalised key. */
    spec: demoSpecOf,
    specKey: function (sp) { return demoKeyOf(demoFix(Object.assign({}, sp))); },
    /** { mixed, full, over, multi }: which options the choices above allow (panel: disabled + note). */
    allowed: demoAllowed,
    /** true when an owner of the preset has Additional Details (Owner address applies). */
    hasDetails: demoHasDetails,
    /** Default document of a spec (owners + 100% → "doc"). */
    defaultDoc: demoDefaultDoc,
  };

  /* ---------- wire to the shell ---------- */

  SE.registerTab(TAB, function (el, ctx) {
    if (!view.loaded) load();
    if (view.root !== el) {
      view.root = el;
      el.addEventListener("click", onClick);
      el.addEventListener("keydown", onKeydown);
    }
    var wasReadOnly = view.readOnly;
    view.readOnly = !!ctx.readOnly;
    // Read-only: every owner collapsed; leaving it (edit mode) drops the owner expanded there, so Edit opens as before.
    if (view.readOnly) { state.draft = null; state.edit = null; state.openId = null; }
    else if (wasReadOnly && !keptOpen()) state.openId = null;
    render();
    if (demo.open) demoShowErrors(); // "Missing" preset: the open owner's errors, as after Next Step
  });

  SE.on("readonly-change", function (detail) {
    if (!view.root) return;
    var wasReadOnly = view.readOnly;
    view.readOnly = !!detail.readOnly;
    if (view.readOnly) { state.draft = null; state.edit = null; state.openId = null; state.tried = {}; }
    else if (wasReadOnly && !keptOpen()) state.openId = null; // the owner expanded in read-only doesn't stay open in Edit
    render();
    if (demo.open) demoShowErrors();
  });

  // Next Step / Submit from this tab: flag what is missing (open form, total, Organization Document) so it shows here.
  function flagMissing() {
    if (SE.isReadOnly()) return;
    state.docTried = true;
    if (state.openId) state.tried[state.openId] = true;
    // Also with no owner yet: Total breakdown 0 / 100% turns red with the "!" (Andrian 2026-11-30).
    else state.tried.total = true;
    if (view.root && view.loaded) {
      render();
      var open = state.openId && view.root.querySelector('[data-own-form="' + state.openId + '"]');
      if (open) refresh(open);
    }
  }
  document.addEventListener("click", function (e) {
    if (e.target.closest && e.target.closest("[data-se-next]") && SE.getActiveTab() === TAB) flagMissing();
  }, true);
  // Submit scenario applied in place (shell demo-reload): owners / document from storage again, flags reset until Next.
  SE.on("demo-reload", function () {
    load();
    state.tried = {};
    state.touched = {};
    state.docTried = false;
    progress();
    if (view.root) render();
  });
  // Header Save Changes in edit mode ("Update My Details"): an open owner form with changes is saved like its own Save
  // (errors → edit mode stays); an open form without changes just closes.
  SE.on("edit-save", function (d, ev) {
    if (d.tabId !== TAB || !view.root || !state.openId) return;
    var id = state.openId;
    var form = view.root.querySelector('[data-own-form="' + id + '"]');
    if (!form) return;
    var btn = form.querySelector("[data-own-save]");
    if (isDraft(id) || (btn && !btn.disabled)) {
      save(form);
      if (state.openId) ev.preventDefault();
      return;
    }
    state.openId = null;
    state.edit = null;
    persist();
  });
  SE.on("submit", flagMissing);
  SE.on("show-missing", function (d) { if (d.tabId === TAB) flagMissing(); });

  // Progress from the saved values even before the tab is opened.
  SE.ready.then(function () {
    if (!view.loaded) load();
    progress();
    if (SE.refreshDemo) SE.refreshDemo(); // the Ownership scenario panel, if init drew the bar before this script ran
  });
})();
