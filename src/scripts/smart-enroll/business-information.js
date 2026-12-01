/**
 * smart-enroll/business-information.js
 * SMART Enroll — Business Information tab (TCDM-5244, T4). Fills the tab slot through SmartEnroll.registerTab.
 * Spec: wiki/products/smart-enroll/flows/business-information.md.
 * Figma [R1] SMART Enroll jLooCmHwqJcYV5p5d8BHnO: 28471:37074 (initial), 28570:56408 (DBA = YES),
 * 28570:55462 (delete confirm), 28476:47758 (dropdowns + tooltips), 28632:81938 (errors).
 *
 * Needs (page): shell.js (SmartEnroll), file-upload.js (FileUpload), onboarding-field.js (OBField),
 * onboarding-modal.js (OBModal, delete confirm), @tailwindplus/elements (el-select).
 *
 * Fields: OBField text inputs, el-select selects (components skill trigger, h-10 / text-base like Text Field [New]),
 * T1 File Upload (one file each; the pencil = "Upload another" replaces it; Delete asks first).
 * Required: 14 (+ DBA Name and the DBA statement when DBA = YES). "<Field> is required." shows under each empty
 * one after Next Step (blocked while something is missing) or Submit; errors clear as fields are filled.
 * Values: sessionStorage SmartEnroll.storageKey('business-information') = { <businessId>: model }.
 *
 * Pre-fill: sessionStorage `se_signup_v1` from Speedy Sign up (T3) when present, else smart-enroll.json.
 *   { version: 1, prefill: { legalName, legalAddress, country, city, state, zip, email, phone },
 *     contact: { firstName, lastName, role, email, phone }, business, match, manualReview, … }
 * `prefill` (else `business`) fills the company fields of the first business (the one Sign up created / matched);
 * `contact` fills Applicant Information. Missing keys fall back to smart-enroll.json.
 */
(function () {
  "use strict";

  var TAB = "business-information";
  var SIGNUP_KEY = "se_signup_v1";
  var BUSINESS_KEY = "se_business_v1";
  var SIGNUP_STEP2 = "sign-up.html?step=2"; // TODO(confirm) T3 page path for Speedy Sign up Step 2.

  var STRUCTURES = [
    "Sole Proprietorship",
    "General Partnership",
    "Limited Liability Company (LLC)",
    "Corporations (C-Corp and S-Corp)",
  ];
  // Canada entity forms (Andrian 2026-12-01 screenshot): the US list without Sole Proprietorship.
  var STRUCTURES_CA = ["General Partnership", "Limited Liability Company (LLC)", "Corporations (C-Corp and S-Corp)"];
  // United Kingdom entity forms (Andrian 2026-12-01 screenshot).
  var STRUCTURES_UK = [
    "Private Limited Company (Ltd)",
    "Limited Liability Partnership (LLP)",
    "Partnership",
    "Cooperative Society",
    "Sole Trader",
    "Charitable Incorporated Organization",
  ];
  // TIN is only an option here — no separate TIN field (Figma comments 2026-10-20). Order + items = Figma R1 28476:47757 (Andrian 2026-11-30).
  var ORG_ID_TYPES = [
    "Tax Identification Number",
    "Bank Party Identification",
    "Central Bank Identification Number",
    "Legal entity identification",
    "Business identification code",
    "GS1GLN Identifier",
    "Employer Identification Number",
    "Data Universal Numbering System",
    "Customer Number",
    "Country Identification Code",
    "Certificate Of Incorporation Number",
    "Clearing Identification Number",
    "VAR Sheet",
  ];
  var STATES = {
    AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut",
    DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois",
    IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
    MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana",
    NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York",
    NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania",
    RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah",
    VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
  };

  // Address follows the Country, as in Sign up Step 1 (Andrian 2026-12-01): United Kingdom = no State / Province,
  // "City / Town", "Postcode", phones +44 0000 000000; Canada = State / Province lists the provinces and territories.
  var PROVINCES = ["Alberta", "British Columbia", "Manitoba", "New Brunswick", "Newfoundland and Labrador", "Northwest Territories",
    "Nova Scotia", "Nunavut", "Ontario", "Prince Edward Island", "Quebec", "Saskatchewan", "Yukon"];
  var UK_LABELS = { city: "City / Town", zip: "Postcode" };
  var UK_PHONE = "+44 0000 000000";
  var US_PHONE = "+1 (000) 000-0000";

  function isUK(m) {
    return (m || model()).country === "GB";
  }

  /** State / Province options for the Country (null = no State field). */
  function statesFor(m) {
    if (isUK(m)) return null;
    if (m.country === "CA") return PROVINCES;
    return Object.keys(STATES).map(function (k) { return STATES[k]; });
  }

  // Canada ID types (Andrian 2026-12-01 screenshot, texts as given; "Ballance Sheet" spelling TODO(confirm)).
  var ORG_ID_TYPES_CA = ["Business Identification Number", "Business Number", "Company Key", "Invoice json", "Bank Statements", "Ballance Sheet", "Profit Loss"];
  // United Kingdom ID types (Andrian 2026-12-01 screenshot).
  var ORG_ID_TYPES_UK = ["Company Registration Number (CRN)", "Unique Taxpayer Reference (UTR)", "Registered Charity Number"];

  function orgIdTypesFor(m) {
    if (isUK(m)) return ORG_ID_TYPES_UK;
    return m.country === "CA" ? ORG_ID_TYPES_CA : ORG_ID_TYPES;
  }

  function orgIdTypeHtml(m) {
    return selectField("orgIdType", "Organization Identification Type", orgIdTypesFor(m), m.orgIdType, "Please select ID type");
  }

  function structuresFor(m) {
    if (isUK(m)) return STRUCTURES_UK;
    return m.country === "CA" ? STRUCTURES_CA : STRUCTURES;
  }

  function structureHtml(m) {
    return selectField("structure", "Business Structure", structuresFor(m), m.structure, "Select entity form");
  }

  function labelFor(f, m) {
    return isUK(m) && UK_LABELS[f.key] ? UK_LABELS[f.key] : f.label;
  }

  // Required fields in form order (errors + progress). DBA ones only count when DBA = YES.
  var REQUIRED = [
    { key: "legalName", label: "Business Legal Name" },
    { key: "structure", label: "Business Structure", select: true },
    { key: "address", label: "Legal Address" },
    { key: "city", label: "City" },
    { key: "zip", label: "ZIP / Postal Code" },
    { key: "state", label: "State / Province", select: true },
    { key: "phone", label: "Main Business Phone Number" },
    { key: "email", label: "Main Business Email Address" },
    { key: "website", label: "Business Website URL" },
    { key: "csEmail", label: "Email" },
    { key: "csPhone", label: "Phone Number" },
    { key: "orgIdType", label: "Organization Identification Type", select: true },
    { key: "orgIdNumber", label: "ID number" },
    { key: "dba", label: "Doing Business As (DBA)", choice: true }, // TODO(confirm) message not in Figma.
    { key: "dbaName", label: "DBA Name", dba: true }, // TODO(confirm) message not in Figma.
    { key: "dbaStatement", label: "Fictitious / DBA business name statement", dba: true, file: true },
  ];

  /* ---------- classes (components skill; SMART System sizes) ---------- */

  var FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  // Select field trigger (components skill) at Text Field [New] size: h-10, text-base/6, + error / disabled states.
  var SELECT_TRIGGER =
    "group/select grid h-10 w-full cursor-default grid-cols-1 rounded-md bg-white py-1.5 pr-3 pl-3 text-left text-base/6 text-gray-900 shadow-xs outline-1 -outline-offset-1 outline-gray-300 hover:outline-gray-400 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 " +
    "aria-invalid:outline-red-300 aria-invalid:hover:outline-red-400 aria-invalid:focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 disabled:hover:outline-gray-300 " +
    "dark:bg-white/5 dark:text-white dark:outline-white/10 dark:hover:outline-white/20 dark:focus-visible:outline-blue-500 dark:aria-invalid:outline-red-400/50 dark:aria-invalid:focus-visible:outline-red-500 dark:disabled:bg-white/10 dark:disabled:text-gray-400 dark:disabled:hover:outline-white/10";
  var SELECT_CHEVRON =
    "col-start-1 row-start-1 size-5 self-center justify-self-end text-gray-400 group-hover/select:text-gray-500 group-disabled/select:text-gray-300 dark:text-gray-500 dark:group-hover/select:text-gray-300 dark:group-disabled/select:text-gray-500";
  var OPTIONS =
    "max-h-72 w-(--button-width) overflow-auto rounded-md bg-white py-1 divide-y divide-gray-100 dark:divide-white/5 text-base shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(1)] transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none sm:text-sm dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10";
  var OPTION =
    "group/option relative block cursor-default py-3 pr-11 pl-4 text-sm/5 font-medium text-gray-900 select-none focus:bg-gray-50 focus:outline-hidden aria-selected:bg-gray-100 dark:text-white dark:focus:bg-white/5 dark:aria-selected:bg-white/10";
  // Input with leading add-on (components skill, `$ 0.00`) at Text Field [New] size, for "http://".
  var ADDON_WRAP =
    "relative flex h-10 items-center rounded-md bg-white pl-3 shadow-xs outline-1 -outline-offset-1 outline-gray-300 hover:outline-gray-400 " +
    "has-[input:focus]:outline-2 has-[input:focus]:-outline-offset-2 has-[input:focus]:outline-blue-600 " +
    "has-[input[aria-invalid=true]]:outline-red-300 has-[input[aria-invalid=true]]:hover:outline-red-400 has-[input[aria-invalid=true]:focus]:outline-red-500 " +
    "has-[input:disabled]:cursor-not-allowed has-[input:disabled]:bg-gray-50 has-[input:disabled]:hover:outline-gray-300 " +
    "dark:bg-white/5 dark:outline-white/10 dark:hover:outline-white/20 dark:has-[input:focus]:outline-blue-400 dark:has-[input[aria-invalid=true]]:outline-red-400/50 " +
    "dark:has-[input:disabled]:bg-white/10 dark:has-[input:disabled]:hover:outline-white/10";
  var ADDON_INPUT =
    "block h-full min-w-0 grow bg-transparent pr-3 pl-1 text-base/6 font-medium text-gray-900 placeholder:font-normal placeholder:text-gray-400 focus:outline-none aria-invalid:pr-10 aria-invalid:text-red-900 disabled:cursor-not-allowed disabled:text-gray-500 dark:text-white dark:placeholder:text-gray-500 dark:aria-invalid:text-red-300 dark:disabled:text-gray-400";
  var BTN_SECONDARY_XL =
    "inline-flex w-full cursor-pointer items-center justify-center rounded-md bg-white px-3.5 py-2.5 text-base font-semibold text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 " + FOCUS +
    " dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/10 dark:hover:bg-white/20";
  var BTN_DANGER_XL =
    "inline-flex w-full cursor-pointer items-center justify-center rounded-md bg-red-600 px-3.5 py-2.5 text-base font-semibold text-white shadow-xs hover:bg-red-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:bg-red-500 dark:shadow-none dark:hover:bg-red-400 dark:focus-visible:outline-red-400";
  var CLOSE_X =
    "rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  var GRAY_BOX = "rounded-md bg-gray-50 p-4 dark:bg-white/5";
  var DIVIDER = "border-t border-default";

  /* ---------- icons ---------- */

  var ICON = {
    info: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4.5"><path fill-rule="evenodd" clip-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" /></svg>',
    infoBanner: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-blue-500 dark:text-blue-400"><path fill-rule="evenodd" clip-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" /></svg>',
    selector: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' + SELECT_CHEVRON + '"><path d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" fill-rule="evenodd" /></svg>',
    check: '<span class="absolute inset-y-0 right-0 flex items-center pr-4 text-green-500 group-not-aria-selected/option:hidden in-[el-selectedcontent]:hidden dark:text-green-400"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg></span>',
    phone: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-gray-400 peer-aria-[invalid=true]:hidden dark:text-gray-500"><path fill-rule="evenodd" d="M2 3.5A1.5 1.5 0 0 1 3.5 2h1.148a1.5 1.5 0 0 1 1.465 1.175l.716 3.223a1.5 1.5 0 0 1-1.052 1.767l-.933.267c-.41.117-.643.555-.48.95a11.542 11.542 0 0 0 6.254 6.254c.395.163.833-.07.95-.48l.267-.933a1.5 1.5 0 0 1 1.767-1.052l3.223.716A1.5 1.5 0 0 1 18 15.352V16.5a1.5 1.5 0 0 1-1.5 1.5H15c-1.149 0-2.263-.15-3.326-.43A13.022 13.022 0 0 1 2.43 8.326 13.019 13.019 0 0 1 2 5V3.5Z" clip-rule="evenodd" /></svg>',
    warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" class="size-6 text-red-600 dark:text-red-400"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" /></svg>',
    close: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="size-5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>',
  };

  /* ---------- helpers ---------- */

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function read(key) {
    try { return JSON.parse(window.sessionStorage.getItem(key)); } catch (e) { return null; }
  }

  function write(key, value) {
    try { window.sessionStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ }
  }

  function str(v) {
    return v == null ? "" : String(v).trim();
  }

  function maskPhone(value) {
    var raw = String(value || "").trim();
    var d = raw.replace(/\D/g, "");
    if (view && isUK()) {
      // +44 0000 000000 (Andrian 2026-12-01). A US number drops its +1, a UK one its trunk 0.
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

  function pick(list, value) {
    var v = str(value).toLowerCase();
    if (!v) return "";
    var hit = list.filter(function (o) { return o.toLowerCase() === v; })[0];
    return hit || list.filter(function (o) { return o.toLowerCase().indexOf(v) === 0 || v.indexOf(o.toLowerCase()) === 0; })[0] || "";
  }

  function stateName(value) {
    var v = str(value);
    if (!v) return "";
    if (STATES[v.toUpperCase()]) return STATES[v.toUpperCase()];
    return pick(Object.keys(STATES).map(function (k) { return STATES[k]; }).concat(PROVINCES), v);
  }

  /** "120 Harbor View Drive, Suite 400, Portland, OR 97209" → address, address2, city, state, zip. */
  function splitAddress(full) {
    var parts = str(full).split(",").map(str).filter(Boolean);
    var out = { address: "", address2: "", city: "", state: "", zip: "" };
    if (!parts.length) return out;
    var last = /^([A-Za-z .]+?)\s+(\d{5}(?:-\d{4})?)$/.exec(parts[parts.length - 1]);
    if (last && parts.length >= 3) {
      out.state = stateName(last[1]);
      out.zip = last[2];
      out.city = parts[parts.length - 2];
      out.address = parts[0];
      out.address2 = parts.slice(1, parts.length - 2).join(", ");
    } else {
      out.address = parts.join(", ");
    }
    return out;
  }

  function stripScheme(url) {
    return str(url).replace(/^https?:\/\//i, "");
  }

  /* ---------- model ---------- */

  var data = null;
  var businessId = null;
  var models = {}; // businessId → model
  var showErrors = false;
  var view = null; // { el, uploads: {}, ctx }

  function currentBusiness() {
    var list = (data && data.businesses) || [];
    return list.filter(function (b) { return b.id === businessId; })[0] || list[0] || {};
  }

  function signup() {
    var s = read(SIGNUP_KEY);
    return s && typeof s === "object" ? s : null;
  }

  function prefill() {
    var biz = currentBusiness();
    var s = signup();
    // Speedy Sign up (T3) `prefill` = the business it created / matched: the first business of the list.
    var first = ((data && data.businesses) || [])[0] || {};
    var sp = s && (s.prefill || s.business);
    // A business saved by Sign up (shell.js withAccount) brings its own answers, wherever it sits in the list.
    var sb = biz.signupPrefill && typeof biz.signupPrefill === "object" ? biz.signupPrefill : sp && typeof sp === "object" && biz.id === first.id ? sp : null;
    var addr = splitAddress(biz.legalAddress);
    if (sb) {
      // Step 1 keeps the address parts apart; legalAddress is the street (split it if it carries the rest).
      var street = splitAddress(sb.legalAddress);
      var whole = street.city !== "";
      addr = {
        address: whole ? street.address : str(sb.legalAddress),
        address2: whole ? street.address2 : "",
        city: str(sb.city) || street.city,
        zip: str(sb.zip) || street.zip,
        state: stateName(sb.state) || street.state,
      };
    }
    // Sign up doesn't ask structure, website or organization ID: those stay from smart-enroll.json.
    var src = {
      legalName: (sb && sb.legalName) || biz.legalName || biz.name,
      phone: (sb && sb.phone) || biz.phone,
      email: (sb && sb.email) || biz.email,
      structure: biz.structure,
      website: biz.website,
      orgIdType: biz.orgIdType,
      orgIdNumber: biz.orgIdNumber,
    };
    return {
      legalName: str(src.legalName),
      country: countryCode((sb && sb.country) || biz.country),
      referenceId: "",
      structure: "", // starts on the placeholder "Select entity form" (Andrian 2026-11-30)
      stockSymbol: "",
      address: addr.address,
      address2: addr.address2,
      city: addr.city,
      zip: addr.zip,
      state: addr.state,
      phone: str(src.phone),
      email: str(src.email),
      website: stripScheme(src.website),
      csEmail: "",
      csPhone: "",
      orgIdType: "", // starts on the placeholder "Please select ID type" (Andrian 2026-11-30)
      orgIdNumber: str(src.orgIdNumber),
      dba: "",
      dbaName: "",
      files: { icon: [], logo: [], dbaStatement: [] },
      bannerDismissed: false,
    };
  }

  function model() {
    if (!models[businessId]) models[businessId] = prefill();
    return models[businessId];
  }

  function save() {
    write(window.SmartEnroll.storageKey(TAB), models);
  }

  function applicant() {
    var s = signup();
    // A business saved by Sign up brings its own Step 3 contact (shell.js withAccount), also after Sign out / Sign in.
    var own = currentBusiness().signupContact;
    var sc = own && typeof own === "object" ? own : s && (s.contact || s.applicant);
    // A Sign up started but not finished leaves an empty contact: fall back to the demo applicant, then the
    // Sign in email, so Applicant Name / Email are never blank (Andrian 2026-11-30).
    var filled = sc && (str(sc.name) || str(sc.firstName) || str(sc.email));
    var c = filled ? sc : (data && data.applicant) || {};
    var si = read("se_signin_v1");
    if (!filled && si && str(si.email)) c = Object.assign({}, c, { email: str(si.email) });
    return {
      name: str(c.name) || [str(c.firstName), str(c.lastName)].filter(Boolean).join(" "),
      role: str(c.role),
      email: str(c.email),
      phone: str(c.phone),
    };
  }

  function activeRequired(m) {
    return REQUIRED.filter(function (f) { return (!f.dba || m.dba === "yes") && !(f.key === "state" && !statesFor(m)); });
  }

  function isFilled(m, f) {
    if (f.file) return ((m.files || {})[f.key] || []).length > 0;
    return str(m[f.key]) !== "";
  }

  function missing(m) {
    return activeRequired(m).filter(function (f) { return !isFilled(m, f); });
  }

  function report() {
    var m = model();
    var req = activeRequired(m);
    window.SmartEnroll.setProgress(TAB, { required: req.length, filled: req.length - missing(m).length });
  }

  /* ---------- markup ---------- */

  /** SMART System Info Bubble + Tooltip (SE 4929:492616: hover gray-100 r6, focus white + 2px blue-600; components skill). */
  function infoTip(id, label, text) {
    return (
      '<span data-se-bi-tip class="group/info relative inline-flex size-6 shrink-0 items-center justify-center">' +
      '<span tabindex="0" role="button" aria-describedby="' + esc(id) + '" class="inline-flex size-full cursor-help items-center justify-center rounded-md text-gray-400 hover:text-gray-900 focus-visible:text-gray-900 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:text-white dark:focus-visible:text-white dark:focus-visible:outline-blue-400">' +
      '<span class="sr-only">' + esc(label) + "</span>" + ICON.info + "</span>" +
      '<span id="' + esc(id) + '" role="tooltip" class="pointer-events-none invisible absolute bottom-full left-1/2 z-30 mb-3 w-max max-w-64 -translate-x-1/2 rounded-lg bg-gray-900 p-3 text-left text-sm/5 font-normal text-gray-100 opacity-0 shadow-xs transition-opacity duration-150 group-hover/info:visible group-hover/info:opacity-100 group-has-focus-visible/info:visible group-has-focus-visible/info:opacity-100 before:absolute before:-bottom-1 before:left-[calc(50%-var(--tip-dx,0px))] before:size-3 before:-translate-x-1/2 before:rotate-45 before:rounded-[2px] before:bg-inherit sm:max-w-[343px] dark:bg-gray-950 dark:ring-1 dark:ring-white/10">' +
      esc(text) + "</span></span>"
    );
  }

  function labelRow(forId, label, opts) {
    opts = opts || {};
    var F = window.OBField;
    var tag = opts.noFor ? "span" : "label";
    return (
      '<div class="flex items-center justify-between gap-2">' +
      '<span class="flex min-w-0 items-center gap-1">' +
      "<" + tag + (opts.noFor ? ' id="' + esc(forId) + '-label"' : ' for="' + esc(forId) + '"') + ' class="' + F.LABEL + '">' + esc(label) + "</" + tag + ">" +
      (opts.tip ? infoTip(forId + "-tip", "About " + label, opts.tip) : "") +
      "</span>" +
      (opts.optional ? '<span class="shrink-0 ' + F.HELPER + '">Optional</span>' : "") +
      "</div>"
    );
  }

  function errorLine(id) {
    return '<p id="' + esc(id) + '-error" class="hidden ' + window.OBField.ERROR_TEXT + '"></p>';
  }

  /** OBField text field: label row + input + error line. */
  function textField(key, label, value, opts) {
    opts = opts || {};
    var F = window.OBField;
    var id = "se-bi-" + key;
    return (
      '<div class="flex min-w-0 flex-col gap-1"' + (opts.wrapAttr ? " " + opts.wrapAttr : "") + ">" +
      labelRow(id, label, opts) +
      '<div class="relative">' +
      '<input id="' + id + '" name="' + esc(key) + '" data-se-bi-field="' + esc(key) + '" type="' + (opts.type || "text") + '"' +
      (opts.autocomplete ? ' autocomplete="' + opts.autocomplete + '"' : "") +
      (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : "") +
      (opts.disabled ? " disabled" : "") +
      ' value="' + esc(value) + '" aria-invalid="false" aria-describedby="' + id + '-error" class="peer ' + F.INPUT + (opts.phone ? " pr-10" : "") + '" />' +
      (opts.phone ? ICON.phone : "") +
      F.errorIcon() +
      "</div>" +
      errorLine(id) +
      "</div>"
    );
  }

  function websiteField(value) {
    var F = window.OBField;
    var id = "se-bi-website";
    return (
      '<div class="flex min-w-0 flex-col gap-1">' +
      labelRow(id, "Business Website URL") +
      '<div class="' + ADDON_WRAP + '">' +
      '<span aria-hidden="true" class="shrink-0 text-base text-gray-500 select-none dark:text-gray-400">http://</span>' +
      '<input id="' + id + '" name="website" data-se-bi-field="website" type="text" inputmode="url" autocomplete="url" value="' + esc(value) + '" aria-invalid="false" aria-describedby="' + id + '-error" class="' + ADDON_INPUT + '" />' +
      F.errorIcon() +
      "</div>" +
      errorLine(id) +
      "</div>"
    );
  }

  function selectField(key, label, options, value, placeholder) {
    var id = "se-bi-" + key;
    var opts = options.map(function (o) {
      return '<el-option value="' + esc(o) + '" class="' + OPTION + '"><span class="block truncate font-medium group-aria-selected/option:font-semibold">' + esc(o) + "</span>" + ICON.check + "</el-option>";
    }).join("");
    return (
      '<div class="flex min-w-0 flex-col gap-1">' +
      '<span class="flex items-center gap-1"><label for="' + id + '" class="' + window.OBField.LABEL + '">' + esc(label) + "</label></span>" +
      '<el-select name="' + esc(key) + '" data-se-bi-select="' + esc(key) + '"' + (value ? ' value="' + esc(value) + '"' : "") + ' class="block">' +
      '<button type="button" id="' + id + '" aria-invalid="false" aria-describedby="' + id + '-error" class="' + SELECT_TRIGGER + '">' +
      '<el-selectedcontent class="col-start-1 row-start-1 flex items-center gap-2 pr-6 font-medium text-gray-900 group-disabled/select:text-gray-500 dark:text-white dark:group-disabled/select:text-gray-400">' +
      (value ? "" : '<span class="truncate font-normal text-gray-400 dark:text-gray-500">' + esc(placeholder) + "</span>") +
      "</el-selectedcontent>" +
      ICON.selector +
      "</button>" +
      '<el-options anchor="bottom start" popover class="' + OPTIONS + '">' + opts + "</el-options>" +
      "</el-select>" +
      errorLine(id) +
      "</div>"
    );
  }

  // Country (Andrian 2026-11-30): active select with flags, same countries and labels as Sign up Step 1.
  var COUNTRIES = [
    { value: "CA", name: "Canada", label: "Canada", flag: "ca-20.svg" },
    { value: "GB", name: "United Kingdom", label: "United Kingdom of Great Britain and Northern Ireland (the)", flag: "gb-20.svg" },
    { value: "US", name: "United States", label: "United States of America (the)", flag: "us-20.svg" },
  ];
  var FLAGS = "../../../assets/icons/consumer-portal/flags/";

  function countryCode(v) {
    var t = str(v).toLowerCase();
    var hit = COUNTRIES.filter(function (c) { return c.value.toLowerCase() === t || c.name.toLowerCase() === t || c.label.toLowerCase() === t; })[0];
    return hit ? hit.value : "US";
  }

  function countryField(m) {
    var id = "se-bi-country";
    var value = countryCode(m && m.country);
    var ro = view.ctx && view.ctx.readOnly;
    var opts = COUNTRIES.map(function (c) {
      return '<el-option value="' + c.value + '" class="' + OPTION + '"><span class="flex min-w-0 items-center gap-2">' +
        '<img src="' + FLAGS + c.flag + '" alt="" width="28" height="20" class="h-5 w-7 shrink-0" />' +
        '<span class="truncate font-medium group-aria-selected/option:font-semibold">' + esc(c.label) + "</span></span>" + ICON.check + "</el-option>";
    }).join("");
    return (
      '<div class="flex min-w-0 flex-col gap-1">' +
      '<span class="flex items-center gap-1"><label for="' + id + '" class="' + window.OBField.LABEL + '">Country</label></span>' +
      '<el-select name="country" data-se-bi-select="country" value="' + value + '" class="block">' +
      '<button type="button" id="' + id + '"' + (ro ? " disabled" : "") + ' class="' + SELECT_TRIGGER + '">' +
      '<el-selectedcontent class="col-start-1 row-start-1 flex min-w-0 items-center gap-2 pr-6 font-medium text-gray-900 group-disabled/select:text-gray-500 dark:text-white dark:group-disabled/select:text-gray-400"></el-selectedcontent>' +
      ICON.selector +
      "</button>" +
      '<el-options anchor="bottom start" popover class="' + OPTIONS + '">' + opts + "</el-options></el-select>" +
      "</div>"
    );
  }

  function uploadBlock(key, label, description, tip) {
    var id = "se-bi-" + key;
    return (
      '<div class="flex min-w-0 flex-col gap-2">' +
      '<div class="flex flex-col gap-1">' +
      labelRow(id, label, { noFor: true, optional: true, tip: tip }) +
      '<p class="type-description-small text-tertiary">' + esc(description) + "</p>" +
      "</div>" +
      (IMAGE_PICK[key] ? imagePickerHtml(key, id) : '<div data-se-bi-upload="' + esc(key) + '"></div>') +
      "</div>"
    );
  }

  /* Image picker for Business Icon / Logo — Figma [R1] Business Information (28374:25979): dashed gray-50 placeholder
     (icon: 48px circle; logo: 195x48, r8) with a 28px image mark, then an Upload button 20px to the right
     (Andrian 2026-11-30). After a pick: the image fills the placeholder, Change + Remove. */
  var IMAGE_PICK = {
    icon: { box: "size-12 rounded-full", img: "object-cover" },
    logo: { box: "h-12 w-48.75 rounded-lg", img: "object-contain p-1" },
  };
  var BTN_SECONDARY_MD =
    "inline-flex cursor-pointer items-center justify-center rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 " + FOCUS +
    " disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/10 dark:hover:bg-white/20";
  var IMAGE_MARK = '<svg viewBox="0 0 28 28" fill="none" aria-hidden="true" class="size-7"><circle cx="21" cy="8" r="2" class="fill-gray-300 dark:fill-gray-600" /><path d="M2 23 10 12l5 7H2Z" class="fill-gray-300 dark:fill-gray-600" /><path d="M8 23l7.5-9L23 23H8Z" class="fill-gray-500 dark:fill-gray-400" /></svg>';

  var TRASH = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 shrink-0"><path fill-rule="evenodd" d="M5 3.25V4H2.75a.75.75 0 0 0 0 1.5h.3l.815 8.15A1.5 1.5 0 0 0 5.357 15h5.285a1.5 1.5 0 0 0 1.493-1.35l.815-8.15h.3a.75.75 0 0 0 0-1.5H11v-.75A2.25 2.25 0 0 0 8.75 1h-1.5A2.25 2.25 0 0 0 5 3.25Zm2.25-.75a.75.75 0 0 0-.75.75V4h3v-.75a.75.75 0 0 0-.75-.75h-1.5ZM6.05 6a.75.75 0 0 1 .787.713l.275 5.5a.75.75 0 0 1-1.498.075l-.275-5.5A.75.75 0 0 1 6.05 6Zm3.9 0a.75.75 0 0 1 .712.787l-.275 5.5a.75.75 0 0 1-1.498-.075l.275-5.5a.75.75 0 0 1 .786-.712Z" clip-rule="evenodd" /></svg>';
  var BTN_SECONDARY_XS =
    "inline-flex cursor-pointer items-center justify-center rounded-sm bg-white px-2 py-1 text-sm font-medium text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 " + FOCUS +
    " dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/10 dark:hover:bg-white/20";

  function imagePickerHtml(key, id) {
    var cfg = IMAGE_PICK[key];
    var f = ((model().files || {})[key] || [])[0];
    var ro = view.ctx && view.ctx.readOnly;
    var name = esc(UPLOADS[key].label);
    var input = '<input type="file" id="' + esc(id) + '" accept="' + esc(UPLOADS[key].accept) + '" class="sr-only" tabindex="-1" aria-describedby="' + esc(id) + '-error" data-se-bi-image-input="' + esc(key) + '"' + (ro ? " disabled" : "") + " />";
    // Uploaded (Andrian 2026-11-30 screenshot): the image on its own (icon = 48px circle, logo = 48px high, natural width),
    // then Remove (red, trash) and a small Change button.
    var row = f && f.url
      ? '<img src="' + esc(f.url) + '" alt="' + esc(f.name || UPLOADS[key].label) + '" class="' + (key === "icon" ? "size-12 shrink-0 rounded-full object-cover" : "h-12 w-auto max-w-60 shrink-0 object-contain") + '" />' +
        input +
        '<div class="flex items-center gap-4">' +
        (ro ? "" : '<button type="button" data-se-bi-image-remove="' + esc(key) + '" class="inline-flex cursor-pointer items-center gap-1.5 rounded-sm text-sm font-medium text-red-600 hover:text-red-700 ' + FOCUS + ' dark:text-red-400 dark:hover:text-red-300">' + TRASH + 'Remove<span class="sr-only"> ' + name + "</span></button>") +
        '<button type="button" data-se-bi-image-pick="' + esc(key) + '" class="' + BTN_SECONDARY_XS + '"' + (ro ? " disabled" : "") + '>Change<span class="sr-only"> ' + name + "</span></button></div>"
      // Figma Upload Container: gray-50, 1px gray-300 dash 5/5 (circle for the icon, r8 for the logo).
      : '<span class="relative flex shrink-0 items-center justify-center bg-gray-50 dark:bg-white/5 ' + cfg.box + '">' + dashOutline("text-gray-300 dark:text-white/15", key === "icon" ? "50%" : 8, 1, "5 5") + IMAGE_MARK + "</span>" +
        input +
        '<button type="button" data-se-bi-image-pick="' + esc(key) + '" class="' + BTN_SECONDARY_MD + '"' + (ro ? " disabled" : "") + '>Upload<span class="sr-only"> ' + name + "</span></button>";
    return (
      '<div data-se-bi-image="' + esc(key) + '" class="flex flex-col gap-2">' +
      '<div class="flex flex-wrap items-center gap-5">' + row + "</div>" +
      '<p id="' + esc(id) + '-error" role="alert" class="hidden ' + window.OBField.ERROR_TEXT + '"></p>' +
      "</div>"
    );
  }

  function redrawImage(key) {
    var box = view.el && view.el.querySelector('[data-se-bi-image="' + key + '"]');
    if (box) box.outerHTML = imagePickerHtml(key, "se-bi-" + key);
  }

  function imageError(key, msg) {
    var p = view.el && view.el.querySelector("#se-bi-" + key + "-error");
    if (!p) return;
    p.textContent = msg || "";
    p.classList.toggle("hidden", !msg);
  }

  function pickImage(key, file) {
    var u = UPLOADS[key];
    var ext = "." + String(file.name.split(".").pop() || "").toLowerCase();
    if (u.accept.split(",").indexOf(ext) === -1) { imageError(key, "Upload a " + u.acceptLabel.replace(/ up to.*$/, "") + " file."); return; }
    if (file.size > 8 * 1024 * 1024) { imageError(key, "The file is larger than 8MB."); return; }
    var done = function (url) {
      model().files[key] = [{ name: file.name, size: file.size, type: file.type, url: url }];
      changed();
      redrawImage(key);
      var btn = view.el.querySelector('[data-se-bi-image-pick="' + key + '"]');
      if (btn) btn.focus();
    };
    // Keep small images across reloads (sessionStorage); a large one shows for this page only.
    if (file.size <= 600 * 1024 && window.FileReader) {
      var r = new FileReader();
      r.onload = function () { done(String(r.result)); };
      r.onerror = function () { done(URL.createObjectURL(file)); };
      r.readAsDataURL(file);
    } else done(URL.createObjectURL(file));
  }

  function dbaChoice(m) {
    return (
      '<div class="flex flex-col gap-1">' +
      '<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">' +
      '<p id="se-bi-dba-label" class="text-sm/5 font-medium text-gray-900 dark:text-white">Do you operate under a fictitious name / Doing Business As (DBA)?</p>' +
      '<div role="radiogroup" aria-labelledby="se-bi-dba-label" aria-describedby="se-bi-dba-error" data-se-bi-dba-group class="group/yn flex shrink-0 gap-4">' +
      // Shared YES / NO pill (shell.js SmartEnroll.ui, Figma SE Buttons-Toggle 4929:491507).
      window.SmartEnroll.ui.yesNo({ name: "se-bi-dba", value: m.dba, attrs: " data-se-bi-dba" }) +
      "</div></div>" +
      errorLine("se-bi-dba") +
      "</div>"
    );
  }

  function dbaFields(m) {
    var id = "se-bi-dbaStatement";
    return (
      '<div data-se-bi-dba-fields class="flex flex-col gap-4.5' + (m.dba === "yes" ? "" : " hidden") + '">' +
      textField("dbaName", "Please input your Fictitious / Doing Business As (DBA) name:", m.dbaName, { placeholder: "DBA Name" }) +
      dbaAttachHtml(m) +
      "</div>"
    );
  }

  /* DBA statement — Figma R1 30609:41878 laid out with the SMART System "File Upload" attach row (PdvEp0MAIlof6O8MYaXCcy
     2557:47350, Andrian 2026-11-30): 48px document icon + title (16 medium) + formats (14 gray-500); 312x80 dashed drop zone
     (48px add-image icon, "Upload a file" blue / "or drag and drop", 12px hint). States: Default, Error (red caption + zone),
     Uploading ("Preparing your file" + %), Success ("Successfully uploaded: …" + green check, 1.2s), Done (name • size •
     Uploaded Date, Upload another + red Delete → confirm), read-only (No document attached / gray icon). Mobile: zone and
     actions (Re-upload / Delete) under the text. */
  // SMART System "(old)Doc icon" (2557:47352 › 8019:7483), exported: page blue-600 at 30 %, two blue-600 lines; gray when read-only.
  var DOC_ICON = function (gray) {
    var tone = gray ? "fill-gray-500 dark:fill-gray-400" : "fill-blue-600 dark:fill-blue-400";
    return '<svg viewBox="0 0 48 48" aria-hidden="true" class="size-12 shrink-0">' +
      '<path opacity="0.3" class="' + tone + '" d="M11.7143 4H27.4728C28.1822 4 28.8686 4.25137 29.4102 4.70948L38.9374 12.7679C39.6113 13.3379 40 14.1758 40 15.0584V40.1667C40 43.7478 39.9591 44 36.2857 44H11.7143C8.0409 44 8 43.7478 8 40.1667V7.83333C8 4.25225 8.0409 4 11.7143 4Z" />' +
      '<path class="' + tone + '" d="M28 22H14C12.8954 22 12 22.8954 12 24C12 25.1046 12.8954 26 14 26H28C29.1046 26 30 25.1046 30 24C30 22.8954 29.1046 22 28 22Z" />' +
      '<path class="' + tone + '" d="M20 30H14C12.8954 30 12 30.8954 12 32C12 33.1046 12.8954 34 14 34H20C21.1046 34 22 33.1046 22 32C22 30.8954 21.1046 30 20 30Z" /></svg>';
  };
  var UPLOAD_ICON = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0"><path d="M9.25 13.25a.75.75 0 0 0 1.5 0V4.636l2.955 3.129a.75.75 0 0 0 1.09-1.03l-4.25-4.5a.75.75 0 0 0-1.09 0l-4.25 4.5a.75.75 0 1 0 1.09 1.03L9.25 4.636v8.614Z" /><path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" /></svg>';
  var ADD_IMAGE = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="size-12 shrink-0"><path d="M28 10H10a3 3 0 0 0-3 3v22a3 3 0 0 0 3 3h26a3 3 0 0 0 3-3V24" /><path d="m7 32 9-9 8 8 4-4 11 11" /><circle cx="27" cy="20" r="1.5" fill="currentColor" stroke="none" /><path d="M37 6v10M32 11h10" /></svg>';
  var CHECK_GREEN = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-green-500 dark:text-green-400"><path fill-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" clip-rule="evenodd" /></svg>';
  var dbaUpload = null; // { name, pct, done } while a pick is being "uploaded" (simulated)
  var dbaErr = "";


  // Dashed outline drawn as SVG so the dash length matches Figma (CSS border-dashed can't set it). Parent: relative.
  // w = stroke width, dash = "8 8", cls = colour classes (currentColor; group states / dark work as usual).
  function dashOutline(cls, rx, w, dash) {
    var half = w / 2;
    return '<svg aria-hidden="true" class="pointer-events-none absolute inset-0 size-full overflow-visible ' + cls + '">' +
      '<rect x="' + half + '" y="' + half + '" rx="' + rx + '" class="[height:calc(100%-' + w + 'px)] [width:calc(100%-' + w + 'px)]" fill="none" stroke="currentColor" stroke-width="' + w + '" stroke-dasharray="' + dash + '" /></svg>';
  }

  function fileSize(bytes) {
    var mb = bytes / (1024 * 1024);
    return mb >= 1 ? (Math.round(mb * 10) / 10) + " mb" : Math.max(1, Math.round(bytes / 1024)) + " kb";
  }

  function dbaAttachHtml(m) {
    var f = ((m.files || {}).dbaStatement || [])[0];
    var ro = view && view.ctx && view.ctx.readOnly;
    var id = "se-bi-dbaStatement";
    var u = UPLOADS.dbaStatement;
    var input = '<input type="file" id="' + id + '-input" accept="' + esc(u.accept) + '" class="sr-only" tabindex="-1" data-se-bi-dba-input' + (ro ? " disabled" : "") + " />";
    var text = function (title, sub, subCls) {
      return '<div class="flex min-w-0 flex-1 flex-col gap-1"><p id="' + id + '-label" class="text-base/6 font-medium break-words text-gray-900 dark:text-white">' + title + "</p>" +
        (sub ? '<p class="text-sm/5 ' + (subCls || "text-gray-500 dark:text-gray-400") + '">' + sub + "</p>" : "") + "</div>";
    };
    var meta = f ? esc(f.name) + "  •  " + esc(fileSize(f.size || 0)) + (f.date ? "  •  Uploaded Date " + esc(f.date) : "") : "";
    var actions = function () {
      return '<div class="flex shrink-0 items-center justify-between gap-5 sm:justify-end">' +
        '<button type="button" data-se-bi-dba-pick class="inline-flex cursor-pointer items-center gap-1.5 rounded-sm text-sm/5 font-medium text-gray-700 hover:text-gray-900 ' + FOCUS + ' dark:text-gray-300 dark:hover:text-white">' + UPLOAD_ICON + '<span class="hidden sm:inline">Upload another</span><span class="sm:hidden">Re-upload</span></button>' +
        '<button type="button" data-se-bi-dba-remove class="inline-flex cursor-pointer items-center gap-1.5 rounded-sm text-sm/5 font-medium text-red-600 hover:text-red-700 ' + FOCUS + ' dark:text-red-400 dark:hover:text-red-300">' + TRASH.replace('class="size-4 shrink-0"', 'class="size-5 shrink-0"') + "Delete</button></div>";
    };
    var row;
    if (dbaUpload && !dbaUpload.done) {
      row = '<div class="flex items-center gap-2.5">' + DOC_ICON() + '<div class="flex min-w-0 flex-1 flex-col gap-2" role="status" aria-live="polite">' +
        '<div class="flex items-center justify-between gap-3 text-sm/5 font-medium text-gray-900 dark:text-white"><span>Preparing your file</span><span class="tabular-nums">' + dbaUpload.pct + "%</span></div>" +
        '<div class="h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-white/10"><div class="h-full rounded-full bg-blue-600 transition-[width] duration-150 dark:bg-blue-500" style="width:' + dbaUpload.pct + '%"></div></div></div></div>';
    } else if (dbaUpload && dbaUpload.done) {
      row = '<div class="flex items-center gap-2.5">' + DOC_ICON() + text("Successfully uploaded: " + esc(dbaUpload.name), meta) + CHECK_GREEN + "</div>";
    } else if (f) {
      row = '<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6"><div class="flex min-w-0 flex-1 items-center gap-2.5">' + DOC_ICON(ro) + text("Fictitious / DBA business name statement", meta) + "</div>" + (ro ? "" : actions()) + "</div>";
    } else if (ro) {
      row = '<div class="flex items-center justify-between gap-4">' + text("Attach the Fictitious / DBA business name statement", "Upload .PDF or .DOC file") + '<p class="shrink-0 text-sm/5 text-gray-500 dark:text-gray-400">No document attached</p></div>';
    } else {
      var bad = !!dbaErr;
      row = '<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6"><div class="flex min-w-0 flex-1 items-center gap-2.5">' + DOC_ICON() +
        text("Attach the Fictitious / DBA business name statement", "Upload .PDF or .DOC file", bad ? "text-red-600 dark:text-red-400" : "") + "</div>" +
        '<button type="button" data-se-bi-dba-pick data-se-bi-dba-drop aria-describedby="' + id + '-error"' + (bad ? ' aria-invalid="true"' : "") + ' class="group/dz relative flex h-20 w-full shrink-0 cursor-pointer items-center gap-4 rounded-[0.625rem] bg-transparent px-6 text-left hover:bg-gray-100 data-drag:bg-blue-50/60 sm:w-78 dark:hover:bg-white/5 dark:data-drag:bg-blue-400/10 ' + FOCUS + '">' +
        // Transparent zone, Figma dash 2px 8/8 r10 (SVG outline; Andrian 2026-11-30).
        dashOutline(bad ? "text-red-300 group-hover/dz:text-red-400 dark:text-red-400/50" : "text-gray-300 group-hover/dz:text-gray-400 group-data-drag/dz:text-blue-500 dark:text-white/15 dark:group-hover/dz:text-white/25 dark:group-data-drag/dz:text-blue-400", 10, 2, "8 8") +
        '<span class="' + (bad ? "text-red-300 dark:text-red-400/60" : "text-gray-500 dark:text-gray-400") + '">' + ADD_IMAGE + "</span>" +
        '<span class="flex min-w-0 flex-col gap-1"><span class="text-sm/5 font-medium whitespace-nowrap"><span class="text-blue-600 dark:text-blue-400">Upload a file</span> <span class="text-gray-700 dark:text-gray-300">or drag and drop</span></span>' +
        '<span class="text-xs/4 text-gray-500 dark:text-gray-400">' + esc(u.acceptLabel) + "</span></span></button></div>";
    }
    return (
      '<div data-se-bi-dba-attach class="flex flex-col gap-2">' + row + input +
      '<p id="' + id + '-error" role="alert" class="' + (dbaErr ? "" : "hidden ") + window.OBField.ERROR_TEXT + '">' + esc(dbaErr) + "</p></div>"
    );
  }

  function redrawDba() {
    var box = view.el && view.el.querySelector("[data-se-bi-dba-attach]");
    if (box) box.outerHTML = dbaAttachHtml(model());
  }

  function dbaError(msg) {
    if ((msg || "") === dbaErr) return;
    dbaErr = msg || "";
    redrawDba();
  }

  function pickDba(file) {
    var u = UPLOADS.dbaStatement;
    var ext = "." + String(file.name.split(".").pop() || "").toLowerCase();
    if (u.accept.split(",").indexOf(ext) === -1) { dbaError("Upload a PDF, DOC or DOCX file."); return; }
    if (file.size > 10 * 1024 * 1024) { dbaError("The file is larger than 10MB."); return; }
    dbaErr = "";
    var d = new Date();
    var date = ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2) + "-" + d.getFullYear();
    dbaUpload = { name: file.name, pct: 1, done: false };
    redrawDba();
    // Simulated upload: 1% → 100% in about a second, then "Successfully uploaded" for 1.2s, then the Done row.
    var timer = setInterval(function () {
      dbaUpload.pct = Math.min(100, dbaUpload.pct + 11 + Math.floor(Math.random() * 10));
      if (dbaUpload.pct >= 100) {
        clearInterval(timer);
        model().files.dbaStatement = [{ name: file.name, size: file.size, type: file.type, date: date }];
        changed();
        dbaUpload.done = true;
        redrawDba();
        setTimeout(function () {
          dbaUpload = null;
          redrawDba();
          var again = view.el.querySelector("[data-se-bi-dba-pick]");
          if (again) again.focus();
        }, 1200);
        return;
      }
      redrawDba();
    }, 110);
  }

  function banner(m, readOnly) {
    if (m.bannerDismissed || readOnly) return "";
    return (
      '<div data-se-bi-banner class="flex items-center gap-3 rounded-md bg-blue-50 px-4 py-2.5 dark:bg-blue-500/10 dark:outline dark:outline-blue-500/20">' +
      ICON.infoBanner +
      '<p class="min-w-0 flex-1 type-label text-blue-700 dark:text-blue-300">Not your business?</p>' +
      '<a href="' + SIGNUP_STEP2 + '" data-se-loading class="shrink-0 rounded-sm type-link text-blue-600 hover:text-blue-800 ' + FOCUS + ' dark:text-blue-400 dark:hover:text-blue-200">Change<span class="sr-only"> business</span></a>' +
      '<button type="button" data-se-bi-banner-close class="' + CLOSE_X + '"><span class="sr-only">Close</span>' + ICON.close + "</button>" +
      "</div>"
    );
  }

  function readOnlyField(id, label, value, type) {
    var F = window.OBField;
    return (
      '<div class="flex min-w-0 flex-col gap-1">' +
      '<label for="' + id + '" class="' + F.LABEL + '">' + esc(label) + "</label>" +
      '<input id="' + id + '" type="' + (type || "text") + '" value="' + esc(value) + '" disabled class="' + F.INPUT + '" />' +
      "</div>"
    );
  }

  // City + ZIP / State for the Country (re-rendered in place when the Country changes).
  function addressHtml(m) {
    var states = statesFor(m);
    var labels = { city: labelFor({ key: "city", label: "City" }, m), zip: labelFor({ key: "zip", label: "ZIP / Postal Code" }, m) };
    return (
      textField("city", labels.city, m.city, { autocomplete: "address-level2" }) +
      (states
        ? '<div class="grid grid-cols-2 gap-5">' +
          textField("zip", labels.zip, m.zip, { autocomplete: "postal-code" }) +
          selectField("state", "State / Province", states, m.state, "Select state") +
          "</div>"
        : textField("zip", labels.zip, m.zip, { autocomplete: "postal-code" }))
    );
  }

  /** Country changed: State list / labels / phone format follow it; a State not in the new list is cleared. */
  function applyCountry() {
    var m = model();
    var states = statesFor(m);
    if (!states || states.indexOf(m.state) === -1) m.state = "";
    if (structuresFor(m).indexOf(m.structure) === -1) m.structure = "";
    var sbox = view && view.el.querySelector("[data-se-bi-structure]");
    if (sbox) sbox.innerHTML = structureHtml(m);
    if (orgIdTypesFor(m).indexOf(m.orgIdType) === -1) m.orgIdType = "";
    var obox = view && view.el.querySelector("[data-se-bi-orgidtype]");
    if (obox) obox.innerHTML = orgIdTypeHtml(m);
    var box = view && view.el.querySelector("[data-se-bi-addr]");
    if (box) box.innerHTML = addressHtml(m);
    ["phone", "csPhone"].forEach(function (k) {
      if (m[k]) m[k] = maskPhone(m[k]);
      var input = view && view.el.querySelector("#se-bi-" + k);
      if (input) {
        input.value = m[k] || "";
        if (k === "csPhone") input.placeholder = isUK(m) ? UK_PHONE : US_PHONE;
      }
    });
  }

  function formHtml(m, ctx) {
    var a = applicant();
    return (
      '<div class="flex flex-col gap-6">' +
      banner(m, ctx.readOnly) +
      // Name + Reference ID
      '<div class="grid grid-cols-1 gap-x-16 gap-y-5 md:grid-cols-2">' +
      textField("legalName", "Business Legal Name", m.legalName, { autocomplete: "organization" }) +
      textField("referenceId", "Reference ID", m.referenceId, {
        optional: true,
        tip: "Please enter any internal identifier in this field. This number is used for your internal tracking and reference purposes.",
      }) +
      "</div>" +
      '<div class="' + DIVIDER + '"></div>' +
      // Icon + Logo
      '<div class="grid grid-cols-1 gap-x-16 gap-y-6 md:grid-cols-2">' +
      uploadBlock("icon", "Business Icon", "Your icon will be used as a web browser and app icon to customize your site.", "Icon must be square shaped and at least 16x16 pixels.") +
      uploadBlock("logo", "Business Logo", "Your logo will be used to customize your site.", "Logo must be 512 pixels in height and will be cropped to fit the container.") +
      "</div>" +
      '<div class="' + DIVIDER + '"></div>' +
      // Company details: two columns
      '<div class="grid grid-cols-1 gap-x-16 gap-y-5 md:grid-cols-2">' +
      '<div class="flex min-w-0 flex-col gap-5">' +
      // Country first, then Business Structure: its list follows the Country (Andrian 2026-12-01 screenshot).
      countryField(m) +
      '<div data-se-bi-structure class="flex min-w-0 flex-col">' + structureHtml(m) + "</div>" +
      textField("address", "Legal Address", m.address, { autocomplete: "address-line1" }) +
      textField("address2", "Address Line 2", m.address2, { optional: true, autocomplete: "address-line2" }) +
      '<div data-se-bi-addr class="flex min-w-0 flex-col gap-5">' + addressHtml(m) + "</div>" +
      "</div>" +
      '<div class="flex min-w-0 flex-col gap-5">' +
      textField("stockSymbol", "Stock Symbol", m.stockSymbol, { optional: true }) +
      textField("phone", "Main Business Phone Number", m.phone, { type: "tel", autocomplete: "tel", phone: true }) +
      textField("email", "Main Business Email Address", m.email, { type: "email", autocomplete: "email" }) +
      websiteField(m.website) +
      '<div role="group" aria-labelledby="se-bi-cs-title" class="flex min-w-0 flex-col gap-5 ' + GRAY_BOX + '">' +
      '<p id="se-bi-cs-title" class="type-label text-default">Your Customer Service Contact</p>' +
      textField("csEmail", "Email", m.csEmail, { type: "email", placeholder: "example@mail.com" }) +
      textField("csPhone", "Phone Number", m.csPhone, { type: "tel", phone: true, placeholder: isUK(m) ? UK_PHONE : US_PHONE }) +
      "</div>" +
      "</div></div>" +
      // Organization identification
      '<div class="grid grid-cols-1 gap-x-16 gap-y-5 md:grid-cols-2">' +
      '<div data-se-bi-orgidtype class="flex min-w-0 flex-col">' + orgIdTypeHtml(m) + "</div>" +
      textField("orgIdNumber", "ID number", m.orgIdNumber) +
      "</div>" +
      // DBA
      // Figma R1 30609:43781 (SE/Info Tabs/Business Information/Questions, Type=DBA): gray-50 r8, question row pt-3 px-4,
      // 24px to the DBA name, 18px to the attach row, pb-4.
      '<div class="flex flex-col gap-6 rounded-lg bg-gray-50 px-4 pt-3 pb-4 dark:bg-white/5">' + dbaChoice(m) + dbaFields(m) + "</div>" +
      // Applicant Information (read-only)
      '<section aria-labelledby="se-bi-applicant-title" class="mt-6 flex flex-col gap-5">' +
      '<div class="flex flex-col gap-1 border-b border-default pb-5">' +
      '<h2 id="se-bi-applicant-title" class="type-title-card text-default">Applicant Information</h2>' +
      '<p class="type-description text-tertiary">We\'ll contact you with the progress of your application or request for additional information.</p>' +
      "</div>" +
      '<div class="grid grid-cols-1 gap-x-5 gap-y-5 md:grid-cols-2">' +
      readOnlyField("se-bi-applicant-name", "Applicant Name", a.name) +
      readOnlyField("se-bi-applicant-role", "Applicant Business Role", a.role) +
      readOnlyField("se-bi-applicant-email", "Applicant Email", a.email, "email") +
      readOnlyField("se-bi-applicant-phone", "Applicant Phone Number", a.phone, "tel") +
      "</div></section>" +
      '<p data-se-bi-live class="sr-only" aria-live="polite"></p>' +
      "</div>"
    );
  }

  /* ---------- errors ---------- */

  function fieldEl(key) {
    return view && view.el.querySelector("#se-bi-" + key);
  }

  function setFieldError(f, on) {
    var msg = on ? labelFor(f, model()) + " is required." : "";
    if (f.file) {
      if (f.key === "dbaStatement") { dbaError(on ? msg : ""); return; }
      var up = view.uploads[f.key];
      if (up) up.setError(on ? msg : null);
      return;
    }
    var errEl = view.el.querySelector("#se-bi-" + (f.choice ? "dba" : f.key) + "-error");
    if (f.choice) {
      var group = view.el.querySelector("[data-se-bi-dba-group]");
      if (group) group.toggleAttribute("data-invalid", on);
    } else {
      var el = fieldEl(f.key);
      if (!el) return;
      if (f.select) el.setAttribute("aria-invalid", on ? "true" : "false");
      else window.OBField.setError(el, on);
    }
    if (errEl) {
      errEl.textContent = msg;
      errEl.classList.toggle("hidden", !on);
    }
  }

  function renderErrors() {
    if (!view) return;
    var m = model();
    var missed = showErrors && !view.ctx.readOnly ? missing(m) : [];
    REQUIRED.forEach(function (f) {
      setFieldError(f, missed.indexOf(f) !== -1);
    });
    return missed;
  }

  /** Next Step / Submit: show every missing field, scroll to the first (no focus, so the red stroke stays). */
  function validate() {
    showErrors = true;
    var missed = renderErrors() || missing(model());
    if (view && missed.length) {
      var f = missed[0];
      var target = f.file
        ? view.el.querySelector(f.key === "dbaStatement" ? "[data-se-bi-dba-attach]" : '[data-se-bi-upload="' + f.key + '"]')
        : f.choice ? view.el.querySelector("[data-se-bi-dba-group]") : fieldEl(f.key);
      if (target && target.scrollIntoView) target.scrollIntoView({ block: "center", behavior: "smooth" });
      var live = view.el.querySelector("[data-se-bi-live]");
      if (live) {
        live.textContent = "";
        setTimeout(function () { live.textContent = missed.length + (missed.length === 1 ? " required field is" : " required fields are") + " missing."; }, 30);
      }
    }
    return missed.length === 0;
  }

  /* ---------- delete confirm (Figma 28570:55462) ---------- */

  function confirmDelete(onConfirm) {
    if (!window.OBModal) { onConfirm(); return; }
    window.OBModal.open(
      '<div class="flex flex-col items-center gap-6 px-6 pb-6">' +
      '<span class="inline-flex size-11 items-center justify-center rounded-full bg-red-100 dark:bg-red-500/10">' + ICON.warning + "</span>" +
      '<h2 id="se-bi-delete-title" class="text-center type-title-modal text-default">Are you sure you want to do this?</h2>' +
      "</div>",
      "se-bi-delete-title",
      {
        footer:
          '<div class="flex flex-col gap-3 px-6 pb-6">' +
          '<button type="button" data-se-bi-delete-confirm class="' + BTN_DANGER_XL + '">Delete</button>' +
          '<button type="button" data-ob-modal-close class="' + BTN_SECONDARY_XL + '">Cancel</button>' +
          "</div>",
      }
    );
    var btn = document.querySelector("[data-se-bi-delete-confirm]");
    if (btn) {
      btn.addEventListener("click", function () {
        window.OBModal.close();
        onConfirm();
      });
    }
  }

  /* ---------- uploads ---------- */

  var UPLOADS = {
    icon: { label: "Business Icon", accept: ".png,.jpg,.jpeg,.svg,.ico", acceptLabel: "PNG, JPG, SVG, ICO up to 8MB" }, // TODO(confirm) formats
    logo: { label: "Business Logo", accept: ".png,.jpg,.jpeg,.svg", acceptLabel: "PNG, JPG, SVG up to 8MB" }, // TODO(confirm) formats
    // TODO(confirm): Figma 30609:41878 says ".PDF or .DOCS" on the left and "PNG, JPG, GIF up to 10MB" in the drop zone.
    dbaStatement: { label: "Fictitious / DBA business name statement", accept: ".pdf,.doc,.docx", acceptLabel: "PDF, DOC, DOCX up to 10MB" },
  };

  function mountUploads(el, m, readOnly) {
    view.uploads = {};
    if (!window.FileUpload) return;
    Object.keys(UPLOADS).forEach(function (key) {
      if (IMAGE_PICK[key] || key === "dbaStatement") return; // Icon / Logo / DBA statement have their own blocks
      var mountEl = el.querySelector('[data-se-bi-upload="' + key + '"]');
      if (!mountEl) return;
      var u = UPLOADS[key];
      var up = window.FileUpload.mount(mountEl, {
        id: "se-bi-" + key,
        name: key,
        label: u.label,
        accept: u.accept,
        acceptLabel: u.acceptLabel,
        maxSizeMb: 8,
        multiple: false,
        disabled: readOnly,
        files: (m.files && m.files[key]) || [],
        onChange: function (files) {
          model().files[key] = files;
          changed();
        },
      });
      view.uploads[key] = up;
      // Delete asks first (Figma 28570:55462). Capture so FileUpload's own remove never runs unconfirmed.
      mountEl.addEventListener("click", function (e) {
        var rm = e.target.closest && e.target.closest("[data-fu-remove]");
        if (!rm) return;
        e.stopPropagation();
        e.preventDefault();
        confirmDelete(function () {
          up.setFiles([]);
          model().files[key] = [];
          changed();
          if (up.input) up.input.focus();
        });
      }, true);
    });
  }

  /* ---------- render + events ---------- */

  function changed() {
    save();
    report();
    if (showErrors) renderErrors();
  }

  function render(el, ctx) {
    if (!window.OBField) {
      el.innerHTML = '<p class="type-body text-danger">Business Information needs onboarding-field.js.</p>';
      return;
    }
    boot(ctx.data);
    view = { el: el, ctx: ctx, uploads: {} };
    var m = model();
    el.innerHTML = formHtml(m, ctx);
    mountUploads(el, m, ctx.readOnly);
    report();
    renderErrors();

    // rerender() reuses the same element: bind once.
    if (el.hasAttribute("data-se-bi-bound")) return;
    el.setAttribute("data-se-bi-bound", "");
    // Info tooltips open above, centred on the (i); near the card edge they slide inwards and the arrow stays on the icon.
    var nudgeTip = function (e) {
      var g = e.target.closest && e.target.closest("[data-se-bi-tip]");
      var tip = g && g.querySelector('[role="tooltip"]');
      if (!tip) return;
      tip.style.removeProperty("--tip-dx");
      tip.style.translate = "";
      var card = el.getBoundingClientRect();
      var r = tip.getBoundingClientRect();
      var dx = r.left < card.left + 8 ? card.left + 8 - r.left : r.right > card.right - 8 ? card.right - 8 - r.right : 0;
      if (!dx) return;
      tip.style.translate = "calc(-50% + " + Math.round(dx) + "px) 0";
      tip.style.setProperty("--tip-dx", Math.round(dx) + "px");
    };
    el.addEventListener("pointerover", nudgeTip);
    el.addEventListener("focusin", nudgeTip);
    el.addEventListener("click", function (e) {
      var pick = e.target.closest && e.target.closest("[data-se-bi-image-pick]");
      if (pick) {
        var input = el.querySelector('[data-se-bi-image-input="' + pick.getAttribute("data-se-bi-image-pick") + '"]');
        if (input) { input.value = ""; input.click(); }
        return;
      }
      var rm = e.target.closest && e.target.closest("[data-se-bi-image-remove]");
      if (rm) {
        var key = rm.getAttribute("data-se-bi-image-remove");
        confirmDelete(function () {
          model().files[key] = [];
          changed();
          redrawImage(key);
          var b = el.querySelector('[data-se-bi-image-pick="' + key + '"]');
          if (b) b.focus();
        });
      }
    });
    el.addEventListener("click", function (e) {
      if (!e.target.closest) return;
      if (e.target.closest("[data-se-bi-dba-pick]")) {
        var inp = el.querySelector("[data-se-bi-dba-input]");
        if (inp && !inp.disabled) { inp.value = ""; inp.click(); }
        return;
      }
      if (e.target.closest("[data-se-bi-dba-remove]")) {
        confirmDelete(function () {
          model().files.dbaStatement = [];
          changed();
          redrawDba();
          var z = el.querySelector("[data-se-bi-dba-pick]");
          if (z) z.focus();
        });
      }
    });
    el.addEventListener("dragover", function (e) {
      var z = e.target.closest && e.target.closest("[data-se-bi-dba-drop]");
      if (!z || z.disabled) return;
      e.preventDefault();
      z.setAttribute("data-drag", "");
    });
    el.addEventListener("dragleave", function (e) {
      var z = e.target.closest && e.target.closest("[data-se-bi-dba-drop]");
      if (z) z.removeAttribute("data-drag");
    });
    el.addEventListener("drop", function (e) {
      var z = e.target.closest && e.target.closest("[data-se-bi-dba-drop]");
      if (!z || z.disabled) return;
      e.preventDefault();
      z.removeAttribute("data-drag");
      var file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) { dbaError(""); pickDba(file); }
    });
    el.addEventListener("change", function (e) {
      if (e.target.hasAttribute && e.target.hasAttribute("data-se-bi-dba-input")) {
        if (e.target.files && e.target.files[0]) { dbaError(""); pickDba(e.target.files[0]); }
        return;
      }
      var key = e.target.getAttribute && e.target.getAttribute("data-se-bi-image-input");
      if (!key || !e.target.files || !e.target.files[0]) return;
      imageError(key, "");
      pickImage(key, e.target.files[0]);
    });
    el.addEventListener("input", function (e) {
      var key = e.target.getAttribute && e.target.getAttribute("data-se-bi-field");
      if (!key) return;
      // Phone fields format as you type: +1 (512) 555-0182 (same mask as Ownership; Andrian 2026-11-30).
      if (key === "phone" || key === "csPhone") {
        var masked = maskPhone(e.target.value);
        if (masked !== e.target.value) e.target.value = masked;
      }
      model()[key] = e.target.value;
      changed();
    });
    el.addEventListener("change", function (e) {
      var t = e.target;
      var sel = t.closest && t.closest("[data-se-bi-select]");
      if (sel) {
        var skey = sel.getAttribute("data-se-bi-select");
        model()[skey] = sel.value || "";
        if (skey === "country") applyCountry();
        changed();
        return;
      }
      if (t.hasAttribute && t.hasAttribute("data-se-bi-dba")) {
        var mm = model();
        mm.dba = t.value;
        var box = el.querySelector("[data-se-bi-dba-fields]");
        if (box) box.classList.toggle("hidden", mm.dba !== "yes");
        changed();
      }
    });
    el.addEventListener("click", function (e) {
      if (e.target.closest && e.target.closest("[data-se-bi-banner-close]")) {
        model().bannerDismissed = true;
        save();
        var b = el.querySelector("[data-se-bi-banner]");
        if (b) b.remove();
        var first = el.querySelector("#se-bi-legalName");
        if (first) first.focus();
      }
    });
  }

  /** Reads the stored values and the current business once (the first render runs before SmartEnroll.ready). */
  function boot(d) {
    if (data && businessId) return;
    data = d;
    businessId = read(BUSINESS_KEY) || ((d.businesses || [])[0] || {}).id;
    var stored = read(window.SmartEnroll.storageKey(TAB));
    if (stored && typeof stored === "object") models = stored;
    // "Business Number" left the Organization Identification Type list (Figma R1 28476:47757): keep saved answers filled.
    Object.keys(models).forEach(function (id) {
      // (Canada lists "Business Number" again since 2026-12-01: leave it there.)
      if (models[id] && models[id].orgIdType === "Business Number" && models[id].country !== "CA") models[id].orgIdType = "Tax Identification Number";
    });
  }

  window.SmartEnroll.registerTab(TAB, render);

  // Progress counts from the first paint, also when the page opens on another tab.
  window.SmartEnroll.ready.then(function (d) {
    boot(d);
    report();
  });

  // Read-only flips (demo status): redraw so the banner, uploads and errors follow; values live in the model.
  window.SmartEnroll.on("readonly-change", function () {
    if (view) window.SmartEnroll.rerender(TAB);
  });

  window.SmartEnroll.on("business-change", function (detail) {
    businessId = (detail.business || {}).id || businessId;
    showErrors = false;
    report();
    if (view) window.SmartEnroll.rerender(TAB);
  });

  // Submit (last tab): mark the missing fields so they show when the user comes back here.
  window.SmartEnroll.on("show-missing", function (d) {
    if (d.tabId === TAB && !window.SmartEnroll.isReadOnly()) { showErrors = true; renderErrors(); }
  });

  window.SmartEnroll.on("submit", function () {
    if (!window.SmartEnroll.isReadOnly()) { showErrors = true; renderErrors(); }
  });

  // Next Step on this tab: stay and show the errors while a required field is empty. Capture runs before the
  // shell's document click handler.
  document.addEventListener("click", function (e) {
    var t = e.target;
    if (!t.closest || !t.closest("[data-se-next]")) return;
    if (window.SmartEnroll.getActiveTab() !== TAB || window.SmartEnroll.isReadOnly() || !data) return;
    if (!validate()) {
      e.stopPropagation();
      e.preventDefault();
    }
  }, true);
})();
