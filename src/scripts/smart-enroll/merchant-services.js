/**
 * smart-enroll/merchant-services.js
 * SMART Enroll — Merchant Services add-on (TCDM-5248, T8): fills the Financial and Business Plan tab slots.
 * Spec: wiki/products/smart-enroll/flows/merchant-services.md (D-3 BlueSnap default, D-4 signer copy).
 * Figma [R1] SMART Enroll jLooCmHwqJcYV5p5d8BHnO: Financial 28582:53698 (BlueSnap 30397:62328),
 * change processor 28582:56003, attestation Yes 30243:53172 / No 30251:71007, Business Plan 28141:35114.
 *
 * Page: src/pages/smart-enroll/application.html. Data: src/data/smart-enroll-merchant.json.
 * Needs: shell.js (window.SmartEnroll), file-upload.js, onboarding-field.js (OBField), onboarding-modal.js (OBModal),
 * checkbox.css, shared.js (data-tooltip, showGlobalTopToast), @tailwindplus/elements (el-select, el-autocomplete).
 *
 * State per tab in sessionStorage (SmartEnroll.storageKey): Financial { processor, selecting, v, files, att },
 * Business Plan { files }. Removing the add-on drops both (shell) and clears the copy here (addon-discard).
 * Progress: requiredFin() / requiredBp() list every required answer for the current answers; the counts go to
 * SmartEnroll.setProgress on every change, also before the tab is opened.
 */
(function () {
  "use strict";

  var SE = window.SmartEnroll;
  if (!SE) return;

  var ADDON = "merchant";
  var FIN = "financial";
  var BP = "business-plan";
  var DATA_PATH = "../../data/smart-enroll-merchant.json";
  var ASSETS = "../../assets/smart-enroll/";
  // Payments processor card icon (Figma 28597:83896, exported SVG, blue-600 art; reads on gray-900 too).
  var PROCESSOR_ICON = '<img src="../../../assets/icons/payments-processor-card.svg?v=20261207" alt="" width="36" height="36" class="size-9 shrink-0" />';

  var cfg = null;
  var banksData = null; // smart-enroll-connectors.json (bank names for the settlement account list)
  var base = null;
  var S = { fin: blankFin(), bp: blankBp() };
  var roots = {};
  var uploads = { fin: {}, bp: {} };
  var discarding = false;
  var openYears = { 1: true, 2: false, 3: false };

  /* ---------- classes (components skill + SMART System button sizes, as in shell.js) ---------- */

  var FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  // Buttons = SMART System library via SEButton (buttons.js, DS-087).
  var BTN_PRIMARY_XL = window.SEButton("primary", "xl");
  var BTN_SECONDARY_XL = window.SEButton("secondary", "xl", "w-full");
  var BTN_GRAY_MD = window.SEButton("gray", "md", "shrink-0 active:bg-gray-300 dark:active:bg-white/25");
  // Link primary (shell.js LINK).
  var LINK =
    "inline-flex cursor-pointer items-center gap-1.5 rounded-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors " + FOCUS +
    " disabled:cursor-not-allowed disabled:text-gray-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:text-gray-500";
  // Select trigger at Text Field height (card-manager-account-picker.js TRIGGER_CLS) + chevron hover tone.
  var SELECT_TRIGGER =
    "group/select grid h-10 w-full cursor-default grid-cols-1 items-center rounded-md bg-white py-0 pr-3 pl-3 text-left text-base/6 text-gray-900 shadow-xs " +
    "outline-1 -outline-offset-1 outline-gray-300 hover:outline-gray-400 " +
    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 " +
    "aria-expanded:outline-2 aria-expanded:-outline-offset-2 aria-expanded:outline-blue-600 " +
    "aria-invalid:outline-red-300 aria-invalid:focus-visible:outline-red-600 " +
    "disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 disabled:outline-gray-200 disabled:hover:outline-gray-200 " +
    "dark:bg-white/5 dark:text-white dark:outline-white/10 dark:hover:outline-white/20 " +
    "dark:focus-visible:outline-blue-500 dark:aria-expanded:outline-blue-500 " +
    "dark:aria-invalid:outline-red-400/50 dark:aria-invalid:focus-visible:outline-red-500 " +
    "dark:disabled:bg-white/10 dark:disabled:text-gray-500 dark:disabled:outline-white/5 dark:disabled:hover:outline-white/5";
  var OPTIONS =
    "max-h-72 w-(--button-width) overflow-auto rounded-md bg-white py-1 divide-y divide-gray-100 dark:divide-white/5 text-base shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(1)] " +
    "transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none " +
    "sm:text-sm dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10";
  var OPTION =
    "group/option relative block cursor-default py-3 pr-11 pl-4 text-sm/5 font-medium text-gray-900 select-none focus:bg-gray-50 focus:outline-hidden aria-selected:bg-gray-100 dark:text-white dark:focus:bg-white/5 dark:aria-selected:bg-white/10";
  // Radio (sx-onboarding-acp.js RADIO) and radio card label row.
  var RADIO =
    "relative size-4 shrink-0 cursor-pointer appearance-none rounded-full border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 before:absolute before:inset-1 before:rounded-full before:bg-white not-checked:before:hidden checked:border-blue-600 dark:checked:border-blue-500 checked:bg-blue-600 dark:checked:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 disabled:cursor-not-allowed disabled:border-gray-300 dark:disabled:border-white/10 disabled:bg-gray-100 dark:disabled:bg-white/10 disabled:before:bg-gray-400 dark:disabled:before:bg-white/30 " +
    // Checked + disabled (accepted terms, Figma 30312:159020): light blue dot, not gray.
    "disabled:checked:border-blue-300 disabled:checked:bg-blue-300 disabled:checked:before:bg-white dark:disabled:checked:border-blue-400/40 dark:disabled:checked:bg-blue-400/40 dark:disabled:checked:before:bg-gray-900";
  var RADIO_ROW =
    "flex cursor-pointer items-center gap-3 px-4 py-3 text-gray-900 hover:bg-gray-50 dark:text-white dark:hover:bg-white/5 has-checked:bg-gray-50 dark:has-checked:bg-white/5 has-disabled:cursor-not-allowed has-disabled:hover:bg-white dark:has-disabled:hover:bg-gray-900";
  // Toggle switch (components skill) + Tailwind Plus dark pair.
  var TOGGLE =
    "group relative inline-flex w-11 shrink-0 cursor-pointer rounded-full bg-gray-200 p-0.5 inset-ring inset-ring-gray-900/5 outline-offset-2 outline-blue-600 transition-colors duration-200 ease-in-out has-checked:bg-blue-600 has-focus-visible:outline-2 has-disabled:cursor-not-allowed has-disabled:opacity-50 " +
    "dark:bg-white/5 dark:inset-ring-white/10 dark:outline-blue-500 dark:has-checked:bg-blue-500";
  var BADGE_BLUE = "inline-flex w-fit items-center rounded-full border border-blue-200 bg-blue-100 px-2 py-0.5 text-xs/4 font-medium text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-400";
  var GROUP = "flex flex-col gap-4 rounded-lg bg-gray-50 p-4 dark:bg-white/5";
  var GROUP_INNER = "flex flex-col gap-4 rounded-lg bg-white p-4 dark:bg-gray-900";
  var GRID2 = "grid grid-cols-1 gap-x-9 gap-y-5 md:grid-cols-2";
  // Section / picker titles: Figma Financial (30243:53173, 28597:82011) draws 18px medium — no type-* role has that weight
  // (type-title-modal is semibold), so Tailwind primitives with their dark pair.
  var SECTION_TITLE = "text-lg/7 font-medium text-gray-900 dark:text-white";

  /* ---------- icons ---------- */

  var ICON = {
    check: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-green-500 dark:text-green-400"><path fill-rule="evenodd" clip-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" /></svg>',
    checkSelected: '<span class="absolute inset-y-0 right-0 flex items-center pr-4 text-green-500 group-not-aria-selected/option:hidden in-[el-selectedcontent]:hidden dark:text-green-400"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg></span>',
    chevronRight: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>',
    arrowRight: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4"><path fill-rule="evenodd" d="M2 8a.75.75 0 0 1 .75-.75h8.69L8.22 4.03a.75.75 0 0 1 1.06-1.06l4.5 4.5a.75.75 0 0 1 0 1.06l-4.5 4.5a.75.75 0 0 1-1.06-1.06l3.22-3.22H2.75A.75.75 0 0 1 2 8Z" clip-rule="evenodd" /></svg>',
    selector: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="col-start-1 row-start-1 size-5 self-center justify-self-end text-gray-400 group-hover/select:text-gray-500 dark:text-gray-500 dark:group-hover/select:text-gray-300"><path d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" fill-rule="evenodd" /></svg>',
    calendar: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" clip-rule="evenodd" d="M6 2a1 1 0 0 0-1 1v1H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-1V3a1 1 0 1 0-2 0v1H7V3a1 1 0 0 0-1-1Zm0 5a1 1 0 0 0 0 2h8a1 1 0 1 0 0-2H6Z" /></svg>',
    upDown: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" clip-rule="evenodd" d="M10.53 3.47a.75.75 0 0 0-1.06 0L6.22 6.72a.75.75 0 0 0 1.06 1.06L10 5.06l2.72 2.72a.75.75 0 1 0 1.06-1.06l-3.25-3.25Zm-4.31 9.81 3.25 3.25a.75.75 0 0 0 1.06 0l3.25-3.25a.75.75 0 1 0-1.06-1.06L10 14.94l-2.72-2.72a.75.75 0 0 0-1.06 1.06Z" /></svg>',
    search: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z" clip-rule="evenodd" /></svg>',
    // Figma Icon20/Solid "percent" (path from the Financial frame), currentColor.
    percent: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" clip-rule="evenodd" d="M6 7C6.55228 7 7 6.55228 7 6C7 5.44772 6.55228 5 6 5C5.44772 5 5 5.44772 5 6C5 6.55228 5.44772 7 6 7ZM6 9C7.65685 9 9 7.65685 9 6C9 4.34315 7.65685 3 6 3C4.34315 3 3 4.34315 3 6C3 7.65685 4.34315 9 6 9ZM14 15C14.5523 15 15 14.5523 15 14C15 13.4477 14.5523 13 14 13C13.4477 13 13 13.4477 13 14C13 14.5523 13.4477 15 14 15ZM14 17C15.6569 17 17 15.6569 17 14C17 12.3431 15.6569 11 14 11C12.3431 11 11 12.3431 11 14C11 15.6569 12.3431 17 14 17ZM16.2071 5.20711C16.5976 4.81658 16.5976 4.18342 16.2071 3.79289C15.8166 3.40237 15.1834 3.40237 14.7929 3.79289L3.79289 14.7929C3.40237 15.1834 3.40237 15.8166 3.79289 16.2071C4.18342 16.5976 4.81658 16.5976 5.20711 16.2071L16.2071 5.20711Z" /></svg>',
    phone: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path d="M2 3a1 1 0 0 1 1-1h2.153a1 1 0 0 1 .986.836l.74 4.435a1 1 0 0 1-.54 1.06l-1.548.773a11.04 11.04 0 0 0 6.105 6.105l.774-1.548a1 1 0 0 1 1.059-.54l4.435.74a1 1 0 0 1 .836.986V17a1 1 0 0 1-1 1h-2C7.82 18 2 12.18 2 5V3Z" /></svg>',
    envelope: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path d="M2.003 5.884 10 9.882l7.997-3.998A2 2 0 0 0 16 4H4a2 2 0 0 0-1.997 1.884Z" /><path d="m18 8.118-8 4-8-4V14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8.118Z" /></svg>',
    bank: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-gray-500 dark:text-gray-400"><path fill-rule="evenodd" d="M9.674 2.075a.75.75 0 0 1 .652 0l7.25 3.5A.75.75 0 0 1 17 6.957V16.5h.25a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1 0-1.5H3V6.957a.75.75 0 0 1-.576-1.382l7.25-3.5ZM11 6a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM7.5 9.75a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5Zm3.25 0a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5Zm3.25 0a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5Z" clip-rule="evenodd" /></svg>',
    // Figma Icon20/Solid/Pencil (7235:91898, exported from 28597:131869 Edit), gray-400.
    pencilFigma: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-gray-400 dark:text-gray-500"><path d="M13.5858 3.58579C14.3668 2.80474 15.6332 2.80474 16.4142 3.58579C17.1953 4.36683 17.1953 5.63316 16.4142 6.41421L15.6213 7.20711L12.7929 4.37868L13.5858 3.58579Z" /><path d="M11.3787 5.79289L3 14.1716V17H5.82842L14.2071 8.62132L11.3787 5.79289Z" /></svg>',
    // Information circle for field labels (business-information.js ICON.info).
    infoTip: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4.5"><path fill-rule="evenodd" clip-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" /></svg>',
    plus: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" /></svg>',
    minus: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M4 10a.75.75 0 0 1 .75-.75h10.5a.75.75 0 0 1 0 1.5H4.75A.75.75 0 0 1 4 10Z" clip-rule="evenodd" /></svg>',
    info: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="mt-0.5 size-4 shrink-0 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" clip-rule="evenodd" /></svg>',
    warningMini: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-amber-400 dark:text-amber-500"><path fill-rule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clip-rule="evenodd" /></svg>',
    warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" class="size-6 text-amber-600 dark:text-amber-400"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" /></svg>',
    checkCircleOutline: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" class="size-5 shrink-0 text-green-600 dark:text-green-400"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>',
    checkCircle: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="mt-0.5 size-5 shrink-0 text-green-500 dark:text-green-400"><path fill-rule="evenodd" clip-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" /></svg>',
    spinner: '<svg class="size-4 animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4Z"></path></svg>',
  };

  /* ---------- helpers ---------- */

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function F() {
    return window.OBField;
  }

  // Starts on the processor picker (Andrian 2026-12-07: initial state = Figma 28597:82011); "Get started" = BlueSnap form.
  function blankFin() {
    return { processor: "bluesnap", selecting: true, v: { currency: "USD" }, files: {}, att: {} };
  }

  function blankBp() {
    return { files: {} };
  }

  function read(key) {
    try { return JSON.parse(window.sessionStorage.getItem(key)); } catch (e) { return null; }
  }

  function write(key, value) {
    try { window.sessionStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage full or blocked */ }
  }

  function save(which) {
    write(SE.storageKey(which === "bp" ? BP : FIN), S[which]);
  }

  function restore() {
    var fin = read(SE.storageKey(FIN));
    var bp = read(SE.storageKey(BP));
    S.fin = fin && typeof fin === "object" ? Object.assign(blankFin(), fin) : blankFin();
    S.bp = bp && typeof bp === "object" ? Object.assign(blankBp(), bp) : blankBp();
  }

  /* ---------- demo seed (shell Demo status: Pending Approval / Approved / Declined / Suspended = submitted complete) ---------- */

  var DEMO_FILE = { name: "resume_back_end_developer.pdf", size: 245760, type: "PDF" };

  /** MM-DD-YYYY date n months after today (demo "Date of going live"). */
  function monthsAhead(n) {
    var d = new Date();
    d = new Date(d.getFullYear(), d.getMonth() + n, 1);
    var pad = function (x) { return (x < 10 ? "0" : "") + x; };
    return pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "-" + d.getFullYear();
  }

  function demoFin() {
    var v = {
      parentCompany: "Brightline Holdings", currency: "USD", mcc: cfg.mccCodes[0].value, incorporationDate: "03-15-2012",
      productDescription: "Wholesale supply of packaging and office products to retail chains.",
      revenueSources: "Product sales to retail and wholesale customers.", industry: "Wholesale trade", employees: "48",
      salesVolume: "4,200,000.00", operatingStatus: "inactive", // Figma draws "InActive" in every filled frame
      goLiveDate: monthsAhead(3), // required while InActive / Start-up (Andrian 2026-12-08)
      regulated: "no", cardPayments: "no", pci: "yes", pciLevel: (cfg.pciLevels[2] || cfg.pciLevels[0]).value,
      volume12: "1,200,000.00", growth: "8.00", advanceOrders: "no",
      purchaseProcess: "Customers order online or through their account manager, pay by card or ACH, and receive goods within 3 to 5 business days.",
      subscription: "no", termsPublic: "yes",
    };
    v["geo_" + cfg.regions[0].id] = "100";
    [1, 2, 3].forEach(function (y) {
      v["y" + y + "Volume"] = (400000 * y).toLocaleString("en-US", { minimumFractionDigits: 2 });
      v["y" + y + "Count"] = String(1600 * y);
      v["y" + y + "Average"] = "250.00";
      v["y" + y + "Highest"] = "12,000.00";
      v["y" + y + "Refund"] = "1.00";
      v["y" + y + "Chargeback"] = "0.20";
    });
    var files = { termsFile: [DEMO_FILE] };
    cfg.proofingDocuments.forEach(function (d) { if (!d.optional) files["doc-" + d.id] = [DEMO_FILE]; });
    var a = SE.getPeople()[0] || {};
    return {
      processor: "bluesnap", selecting: false, v: v, files: files,
      att: { choice: "yes", reviewed: { terms: true, privacy: true }, agreed: { terms: true, privacy: true }, accepted: { at: new Date().toISOString(), by: [a.firstName, a.lastName].filter(Boolean).join(" ") || "Jordan Ellis" } },
    };
  }

  /** Completed demo statuses: fill both tabs once with valid answers (the shell's restore later drops these keys). */
  function seedDemo() {
    if (!SE.isDemoSeeded || !SE.isDemoSeeded() || !SE.hasAddon(ADDON)) return;
    // Added after submission (incl. re-added after removing the submitted one, Andrian 2026-12-08): its tabs start empty.
    if (SE.isAddonPending && SE.isAddonPending(ADDON)) return;
    // Submit scenario "Information" other than Complete: the shell seeded these tabs partly / empty on purpose.
    var info = SE.submitDemoInfo && SE.submitDemoInfo();
    if (info && info !== "complete") return;
    if (requiredFin().every(Boolean) && hasFiles("bp", "businessPlan")) return;
    S.fin = demoFin();
    S.bp = { files: { businessPlan: [DEMO_FILE] } };
    save("fin");
    save("bp");
  }

  /* ---------- demo scenarios (shell "Financial scenario" panel, ?financial=<key>; Andrian 2026-12-07) ---------- */

  // One preset per Figma frame of the Financial tab. The shell keeps / restores the user's own value (FIN_BACKUP, saving
  // paused); here the preset is written over se_tab_financial on every load with the param. Figma 28596:77785 (PCI level
  // + subscription lists open) is the filled frame's dropdowns, and the PCI "No / self certify" state is part of 28582:53700,
  // so both live in other presets.
  var OWN_DEMO = "Barclaycard HISO UK/EU - EMV"; // Figma 28597:85894 / 86859
  // Andrian 2026-12-07 "prea multe": 15 listed in the panel, in this order. hidden = not listed, the ?financial= key still loads
  // (old links keep working).
  var SCENARIOS = [
    // Per tab (Andrian 2026-12-24): these change only Financial; Business Plan has its own "Added after submit" group.
    // Old ?financial=late | late-left | late-ready links still change both tabs (the shell rewrites them to added* + ?bplan=).
    { key: "added", group: "Added after submit", label: "New tab (blue dot)", hint: "Financial added later, empty.", node: "28597:82011", tab: "new", status: "Pending Approval" },
    { key: "added-left", group: "Added after submit", label: "New tab left incomplete", hint: "Amber “!”, Financial partly filled.", node: "28597:82011", tab: "attention", status: "Pending Approval" },
    { key: "added-ready", group: "Added after submit", label: "New tab filled", hint: "Financial complete: green check.", node: "", tab: "complete", status: "Pending Approval" },
    { key: "picker", group: "Processor", label: "Processor picker", hint: "Prysym USA card + processor search.", node: "28597:82011", tab: "progress" },
    { key: "own", group: "Processor", label: "Own processor form", hint: "Barclaycard HISO, empty form.", node: "28597:86859", tab: "progress" },
    { key: "discard", group: "Processor", label: "Change processor warning", hint: "“Information will be discarded” open.", node: "28582:56004", tab: "progress" },
    { key: "prysym-no", group: "Prysym USA", label: "Every answer No", hint: "Empty form, PCI self certify.", node: "28582:53700", tab: "progress" },
    { key: "prysym-yes", group: "Prysym USA", label: "Every answer Yes", hint: "Follow-ups shown, nothing uploaded.", node: "28595:16433", tab: "progress" },
    { key: "prysym-filled", group: "Prysym USA", label: "Filled + uploads", hint: "Partly filled, all documents uploaded.", node: "28596:58389", tab: "progress" },
    { key: "missing", group: "Prysym USA", label: "Missing fields shown", hint: "Left incomplete, required errors in red.", node: "28595:16433", tab: "attention" },
    { key: "terms-agreed", group: "Terms", label: "Yes: both reviewed", hint: "Both checked, Accept enabled.", node: "30251:69007", tab: "progress" },
    { key: "terms-accepted", group: "Terms", label: "Yes: terms accepted", hint: "Authorized, both terms agreed.", node: "30312:159020", tab: "progress" },
    { key: "signer-filled", group: "Terms", label: "Send to signer: dialog filled", hint: "Name and email typed, Send ready.", node: "30251:87021", tab: "progress" },
    { key: "terms-sent", group: "Terms", label: "Sent to an authorized signer", hint: "Request sent, waiting for the signer.", node: "30251:91306", tab: "progress" },
    { key: "complete", group: "Done", label: "Complete", hint: "Every required answer filled.", node: "", tab: "complete" },
    // Not listed (deep link only):
    { key: "search", group: "Processor", label: "Searching own processor", hint: "“EMV” typed, matches listed.", node: "28597:84519", tab: "progress", hidden: true },
    { key: "own-picked", group: "Processor", label: "Own processor picked", hint: "Barclaycard HISO, › to continue.", node: "28597:85894", tab: "progress", hidden: true },
    { key: "own-filled", group: "Own processor", label: "Own processor filled", hint: "Barclaycard HISO, every answer given.", node: "28597:86859", tab: "complete", hidden: true },
    { key: "industry", group: "Own processor", label: "Default industry list", hint: "Classification list open on retail.", node: "28598:174394", tab: "progress", hidden: true },
    { key: "pay-new", group: "Own processor", label: "New settlement account", hint: "Payment Details, ABA still empty.", node: "28598:173416", tab: "progress", hidden: true },
    { key: "pay-bank", group: "Own processor", label: "Existing bank account", hint: "First Connectors bank (none: 28598:34803).", node: "28598:173416", tab: "progress", hidden: true },
    { key: "att-none", group: "Terms", label: "Not answered yet", hint: "Neither Yes nor No chosen.", node: "30251:71008", tab: "progress", hidden: true },
    { key: "terms-review", group: "Terms", label: "Yes: terms to review", hint: "Review links, no checkboxes yet.", node: "30243:53173", tab: "progress", hidden: true },
    { key: "terms-reviewed", group: "Terms", label: "Yes: reviewed, unchecked", hint: "Checkboxes shown, Accept disabled.", node: "30251:67003", tab: "progress", hidden: true },
    { key: "signer-empty", group: "Terms", label: "No: signer dialog empty", hint: "“Send to an authorized signatory” open.", node: "30251:72365", tab: "progress", hidden: true },
  ];
  var OWN_KEYS = { own: 1, "own-filled": 1, industry: 1, "pay-new": 1, "pay-bank": 1 };
  var TERMS_KEYS = { "att-none": 1, "terms-review": 1, "terms-reviewed": 1, "terms-agreed": 1, "terms-accepted": 1, "signer-empty": 1, "signer-filled": 1, "terms-sent": 1 };
  var scenarioFx = null; // one-off view effect of the scenario after its first render (open the search list / scroll)

  /** ?financial= key of this load when it names a preset, else null (My data). */
  function scenarioKey() {
    var k = new URLSearchParams(window.location.search).get("financial");
    k = { late: "added", "late-left": "added-left", "late-ready": "added-ready" }[k] || k; // old links (the shell rewrites them too)
    return SCENARIOS.some(function (q) { return q.key === k; }) ? k : null;
  }

  function demoDoc(name, kb) {
    return { name: name, size: Math.round(kb * 1024), type: "PDF" };
  }

  /** Own processor form with every answer (Figma 28597:86859 layout); Payment Details / industry presets leave their part open. */
  function ownFilled(fin, key) {
    var d = demoFin().v;
    ["parentCompany", "currency", "mcc", "incorporationDate", "productDescription", "revenueSources", "industry", "employees", "salesVolume", "operatingStatus", "goLiveDate"]
      .forEach(function (n) { fin.v[n] = d[n]; });
    var a = SE.getPeople()[0] || {};
    Object.assign(fin.v, {
      ownMcc: "4215", ownMaxMonthly: "10,500.00", ownMerchantNumber: "4215", ownAccountNumber: "12345678", ownSortCode: "", ownDescription: "Vantiv Processor",
      ownIndustry: "retail", contactFirst: a.firstName || "Jordan", contactLast: a.lastName || "Ellis", contactPhone: "202-55-50147", contactEmail: a.email || "jordan.ellis@example.com",
      accountType: "new", abaNumber: "021000021",
    });
    fin.files = { varSheet: [demoDoc("var-sheet.pdf", 96.2)] };
    if (key === "pay-new") fin.v.abaNumber = ""; // Figma 28598:173416 (last state): new account picked, ABA empty
    if (key === "pay-bank") {
      // Figma 28598:173416: an existing bank picked. Banks come from Connectors (never seeded here): none → 28598:34803.
      var bank = bankAccounts()[0];
      if (bank) { fin.v.accountType = "existing"; fin.v.bankAccount = bank.id; delete fin.v.abaNumber; }
      else delete fin.v.accountType;
    }
    return fin;
  }

  function scenarioFin(key) {
    var fin = blankFin();
    // Operating Status as Figma draws it: "InActive" in 84519 / 85894 / 53700 / 16433 / 58389, placeholder in 86859; the
    // picker frame 82011 (and the late add-on presets built on it) has no value.
    if (key === "search" || key === "own-picked" || key === "discard" || key === "missing" || /^prysym/.test(key) || TERMS_KEYS[key]) fin.v.operatingStatus = "inactive";
    if (key === "picker" || key === "search" || key === "added") return fin;
    if (key === "added-left") { fin.v.parentCompany = (SE.getBusiness() || {}).legalName || "ABM Industries Incorporated"; return fin; } // edited, then left
    if (key === "own-picked") { fin.pending = OWN_DEMO; return fin; }
    if (key === "complete" || key === "added-ready") return demoFin();
    fin.selecting = false;
    if (key === "discard") { fin.v.mcc = "7631"; return fin; } // Figma 28582:56004: Prysym USA, MCC "Watch, Clock and Jewelry Repair"
    if (OWN_KEYS[key]) { fin.processor = OWN_DEMO; return key === "own" ? fin : ownFilled(fin, key); }
    var v = fin.v;
    var yn = function (answer) {
      ["regulated", "cardPayments", "breach", "violation", "providers", "pci", "advanceOrders", "subscription", "termsPublic"].forEach(function (n) { v[n] = answer; });
    };
    // Figma 28582:53700 / 28595:16433 / 28596:58389 all draw Year 1 filled (Volume, Count, Average, Highest, Refund, Chargeback).
    Object.assign(v, { y1Volume: "300,000.00", y1Count: "126", y1Average: "300,000.00", y1Highest: "300,000.00", y1Refund: "40", y1Chargeback: "12" });
    if (key === "prysym-no") { yn("no"); return fin; }
    yn("yes");
    // Figma 28595:16433 already shows Visa (last 12 months) and PCI Level 3 picked.
    v.card_p12_visa = true;
    v.pciLevel = "level-3";
    if (key === "prysym-yes" || key === "missing") return fin;
    // Figma 28596:58389: the values drawn in the frame ("How often?" still empty), everything uploaded.
    var b = SE.getBusiness() || {};
    Object.assign(v, {
      parentCompany: b.legalName || b.name || "ABM Industries Incorporated", incorporationDate: "06-01-2011", goLiveDate: monthsAhead(3), industry: "Medicine", employees: "80",
      geo_usa: "70", geo_eu: "20", geo_canada: "10",
      chargebackHistory: "0.00", refundHistory: "0.00", averageTicket: "0.00", highestTicket: "0.00", deliveryPeriod: "0.00",
    });
    fin.files = {
      license: [demoDoc("business-service-license.pdf", 212.4)],
      transactionalFile: [demoDoc("bank-statement-request-AI431792.pdf", 81.48), demoDoc("bank-statement-request-AI431793.pdf", 371.41), demoDoc("bank-statement-request-AI431794.pdf", 491.4)],
      termsFile: [DEMO_FILE],
    };
    cfg.proofingDocuments.forEach(function (d) { fin.files["doc-" + d.id] = [DEMO_FILE]; });
    var a = SE.getPeople()[0] || {};
    var now = new Date().toISOString();
    if (key === "terms-review") fin.att = { choice: "yes" };
    if (key === "terms-reviewed") fin.att = { choice: "yes", reviewed: { terms: true, privacy: true } };
    if (key === "terms-agreed") fin.att = { choice: "yes", reviewed: { terms: true, privacy: true }, agreed: { terms: true, privacy: true } };
    if (key === "terms-accepted") {
      fin.att = { choice: "yes", reviewed: { terms: true, privacy: true }, agreed: { terms: true, privacy: true }, accepted: { at: now, by: [a.firstName, a.lastName].filter(Boolean).join(" ") || "Jordan Ellis" } };
    }
    if (key === "terms-sent") {
      fin.att = { choice: "no", request: { firstName: "Morgan", lastName: "Reyes", email: "morgan.reyes@example.com", note: "", sentAt: now } };
    }
    return fin;
  }

  /** Writes the preset of ?financial= over the tab (after restore / seedDemo, so it always wins on this load). */
  function applyScenario() {
    var key = scenarioKey();
    if (!key || !SE.hasAddon(ADDON)) return;
    S.fin = scenarioFin(key);
    save("fin");
    // Added after submit: only Financial (Andrian 2026-12-24) — Business Plan follows its own scenario / the user's data.
    scenarioFx = { search: "search", discard: "discard", industry: "industry", "pay-new": "payment", "pay-bank": "payment", missing: "missing", "signer-empty": "signer", "signer-filled": "signer-filled" }[key] ||
      (TERMS_KEYS[key] ? "attestation" : null);
  }

  /** After the first render: the search frame has its list open, the Terms frames show the attestation. */
  function runScenarioFx(root) {
    var fx = scenarioFx;
    scenarioFx = null;
    if (!fx) return;
    setTimeout(function () {
      if (fx === "missing") { flagMissing(); return; } // the live form, even if it was redrawn meanwhile
      if (!root.isConnected) return;
      if (fx === "discard") { confirmSwitch(null, root.querySelector("[data-ms-change]")); return; }
      if (fx === "payment" || fx === "industry") {
        var sec = root.querySelector(fx === "payment" ? "#ms-payment-title" : "#ms-ownIndustry");
        if (!sec) return;
        sec.scrollIntoView({ block: fx === "payment" ? "start" : "center" });
        // Figma 28598:174394: the list open (as a click on the trigger does).
        var list = fx === "industry" && root.querySelector("#ms-ownIndustry-select el-options");
        if (list && typeof list.showPopover === "function" && !list.matches(":popover-open")) { try { list.showPopover(); } catch (err) { /* not upgraded */ } }
        return;
      }
      if (fx === "signer" || fx === "signer-filled") {
        var section = root.querySelector("[data-ms-attestation]");
        if (section) section.scrollIntoView({ block: "start" });
        var no = root.querySelector('[data-ms-signer][value="no"]');
        if (no) no.checked = true; // as when the user picks "No": the dialog opens over it, Cancel unchecks it
        openSignerModal();
        if (fx === "signer-filled") {
          // Figma 30251:87021 values
          [["ms-signer-first", "Johhny"], ["ms-signer-last", "Anderson"], ["ms-signer-email", "example@email.com"]].forEach(function (f) {
            var el = document.getElementById(f[0]);
            if (el) el.value = f[1];
          });
        }
        return;
      }
      if (fx === "attestation") {
        var att = root.querySelector("[data-ms-attestation]");
        if (att) att.scrollIntoView({ block: "start" });
        return;
      }
      var input = root.querySelector("#ms-processor-search");
      if (!input) return;
      input.scrollIntoView({ block: "center" });
      input.focus({ preventScroll: true });
      input.value = "EMV";
      // Typing opens the list with no active row (Figma 28597:84519); ArrowDown would highlight the first one.
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, 300);
  }

  window.SmartEnrollFinancial = {
    /** [{ key, group, label, hint, node, tab, status }] for the shell's Quick scenario list (grouped by `group`, in this
     *  order; tab = the Financial tab icon it produces: progress | complete | new | attention; status = another status). */
    scenarios: SCENARIOS.map(function (q) { return Object.assign({}, q); }),
    demoKey: scenarioKey,
  };

  function toast(message, tone) {
    if (typeof window.showGlobalTopToast === "function") window.showGlobalTopToast(message, { tone: tone || "success" });
  }

  function val(name) {
    var x = S.fin.v[name];
    return x == null ? "" : x;
  }

  function has(name) {
    var x = S.fin.v[name];
    return x === true || (x != null && x !== false && String(x).trim() !== "");
  }

  function hasFiles(which, key) {
    return ((S[which].files || {})[key] || []).length > 0;
  }

  function isOwn() {
    return !S.fin.selecting && S.fin.processor !== "bluesnap";
  }

  function recommended() {
    return cfg.processors.recommended;
  }

  function processorName() {
    return S.fin.processor === "bluesnap" ? recommended().name : S.fin.processor;
  }

  function yearStart() {
    return Number(val("yearStart")) || new Date().getFullYear();
  }

  /* ---------- required answers → progress ---------- */

  /**
   * Required answers of the current branch, in form order: { ok, k, n }. k = the kind of control flagged by flagMissing:
   * f (field(s) #ms-<n>, n may be a list), yn (Yes / No group), file (FileUpload), geo / delay (at least one %), cards,
   * accountType, att (attestation), processor (picker). Progress counts each entry once.
   */
  function finReqs() {
    var out = [];
    var v = S.fin.v;
    function req(ok, k, n) { out.push({ ok: !!ok, k: k, n: n }); }
    function f(n) { req(has(n), "f", n); }
    ["parentCompany", "currency", "incorporationDate", "productDescription", "revenueSources", "industry", "employees", "salesVolume", "operatingStatus"]
      .forEach(f);
    if (goLiveShown()) f("goLiveDate");
    if (S.fin.selecting) { req(false, "processor"); return out; }
    if (isOwn()) {
      ["ownMcc", "ownMaxMonthly", "ownAccountNumber", "ownMerchantNumber", "ownIndustry", "contactFirst", "contactLast", "contactPhone", "contactEmail"].forEach(f);
      req(has("accountType"), "accountType");
      if (v.accountType === "existing") f("bankAccount");
      if (v.accountType === "new") f("abaNumber");
      req(hasFiles("fin", "varSheet"), "file", "varSheet");
      return out;
    }
    req(has("regulated"), "yn", "regulated");
    if (v.regulated === "yes") req(hasFiles("fin", "license"), "file", "license");
    req(cfg.regions.some(function (r) { return has("geo_" + r.id); }), "geo");
    req(has("cardPayments"), "yn", "cardPayments");
    if (v.cardPayments === "yes") {
      req(anyCard(), "cards");
      req(has("breach"), "yn", "breach");
      if (v.breach === "yes") f("breachDescription");
      req(has("violation"), "yn", "violation");
      if (v.violation === "yes") f("violationDescription");
      req(has("providers"), "yn", "providers");
      if (v.providers === "yes") f("providersList");
      req(hasFiles("fin", "transactionalFile"), "file", "transactionalFile");
      ["chargebackHistory", "refundHistory", "averageTicket", "highestTicket", "deliveryPeriod"].forEach(f);
    }
    req(has("pci"), "yn", "pci");
    if (v.pci === "yes") f("pciLevel");
    if (v.pci === "no") f("pciDate"); // TODO(confirm): Figma marks it neither required nor optional
    f("volume12");
    f("growth");
    [1, 2, 3].forEach(function (y) {
      var names = ["Volume", "Count", "Average", "Highest", "Refund", "Chargeback"].map(function (k) { return "y" + y + k; });
      req(names.every(has), "f", names);
    });
    req(has("advanceOrders"), "yn", "advanceOrders");
    if (v.advanceOrders === "yes") req(cfg.delayPeriods.some(function (d) { return has("delay_" + d.id); }), "delay");
    f("purchaseProcess");
    req(has("subscription"), "yn", "subscription");
    if (v.subscription === "yes") f("subscriptionPeriod");
    req(has("termsPublic"), "yn", "termsPublic");
    if (v.termsPublic === "yes") req(hasFiles("fin", "termsFile"), "file", "termsFile");
    cfg.proofingDocuments.forEach(function (d) { if (!d.optional) req(hasFiles("fin", "doc-" + d.id), "file", "doc-" + d.id); });
    var att = S.fin.att || {};
    req((att.choice === "yes" && att.accepted) || (att.choice === "no" && att.request), "att");
    return out;
  }

  /** "Date of going live" shows (and is required) only for InActive / Start-up (Andrian 2026-12-08); the value stays in
   *  storage when the status changes but is neither shown nor counted. */
  var GO_LIVE_STATUSES = "inactive|start-up";
  function goLiveShown() {
    return GO_LIVE_STATUSES.split("|").indexOf(String(val("operatingStatus"))) !== -1;
  }

  function requiredFin() {
    return finReqs().map(function (r) { return r.ok; });
  }

  /* ---------- % fields: each value at most 100 ---------- */

  // Andrian 2026-12-08 ("not in total 100, but per input"): every Financial % input (regions, delayed-payment periods,
  // growth year-on-year, Refund % / Chargeback % of each year, refund / chargeback history) above 100 (typed or pasted)
  // is set to 100 and that field shows the error until its next edit to 100 or less. Sums across a group are not checked.
  var MAX_MSG = "Maximum is 100%."; // TODO(confirm): not drawn in Figma 28582:53700.
  var overMax = {}; // field name → true while its "Maximum is 100%." shows (view state, not saved)

  /** Per-field max errors on every % input; region / period inputs also carry the group "at least one" error (after a
   *  Next Step / Submit try); other % inputs keep a required error flagged by renderFinErrors (data-ms-req). */
  function syncMax(root, missing) {
    if (!root) return;
    var ro = SE.isReadOnly(FIN);
    root.querySelectorAll('input[data-ms-kind="percent"]').forEach(function (i) {
      var max = !ro && !!overMax[i.getAttribute("data-ms-field")];
      var group = i.getAttribute("data-ms-group-input");
      var line = document.getElementById(i.id + "-error");
      if (max) F().setError(i, true, line, MAX_MSG);
      else if (group) F().setError(i, !!(missing && missing[group + ":"]), line, "");
      else if (!i.hasAttribute("data-ms-req")) F().setError(i, false, line, "");
    });
  }

  /* ---------- Financial: required-field errors (show-missing / Submit / edit-save) ---------- */

  // Same look as Business Information / Ownership: OBField red ring + (!) + "<Label> is required." in the error line, select
  // triggers aria-invalid, Yes / No groups data-invalid (shared group/yn pill style), uploads FileUpload.setError (it stays
  // quiet while a file is uploading). Shown once flagged; each error clears as soon as its field is answered.
  var finTried = false;
  var REQ_GROUP_MSG = {
    // TODO(confirm): group / picker messages are not in Figma.
    processor: "Select a payments processor.",
    geo: "Enter the % for at least one region.",
    delay: "Enter the % for at least one period.",
    accountType: "Account type is required.",
    att: "Authorized Signatory Attestation is required.",
  };

  function labelText(id) {
    var l = roots.fin.querySelector('label[for="' + id + '"]');
    return l ? l.textContent.trim().replace(/[:?]$/, "") : "This field";
  }

  function errorText(id, msg) {
    var p = document.getElementById(id + "-error");
    if (!p) return;
    p.textContent = msg || "";
    p.classList.toggle("hidden", !msg);
  }

  function flagField(el, on) {
    if (!el || (!on && !el.hasAttribute("data-ms-req"))) return;
    el.toggleAttribute("data-ms-req", on);
    var msg = on ? labelText(el.id) + " is required." : "";
    if (el.tagName === "BUTTON") { el.setAttribute("aria-invalid", on ? "true" : "false"); errorText(el.id, msg); }
    else F().setError(el, on, document.getElementById(el.id + "-error"), msg);
  }

  function renderFinErrors() {
    var root = roots.fin;
    if (!root || !root.isConnected || !cfg || rendering) return;
    var on = finTried && !SE.isReadOnly(FIN);
    var missing = {};
    if (on) finReqs().forEach(function (r) { if (!r.ok) missing[r.k + ":" + [].concat(r.n || "")] = r; });
    // Fields: clear the ones flagged earlier, flag the empty required ones of this branch.
    root.querySelectorAll("[data-ms-req]").forEach(function (el) { flagField(el, false); });
    root.querySelectorAll("[data-ms-yn]").forEach(function (g) {
      var bad = !!missing["yn:" + g.getAttribute("data-ms-yn")];
      g.toggleAttribute("data-invalid", bad);
      errorText("ms-" + g.getAttribute("data-ms-yn"), bad ? "This field is required." : ""); // TODO(confirm): question copy
    });
    Object.keys(missing).forEach(function (key) {
      var r = missing[key];
      if (r.k === "f") [].concat(r.n).forEach(function (n) { if (!has(n)) flagField(root.querySelector("#ms-" + n), true); });
    });
    ["processor", "geo", "delay", "accountType", "att"].forEach(function (k) { errorText("ms-" + k, missing[k + ":"] ? REQ_GROUP_MSG[k] : ""); });
    syncMax(root, missing);
    if (missing["cards:"]) { cardsTouched = true; syncCards(root); }
    Object.keys(uploads.fin).forEach(function (key) {
      var up = uploads.fin[key];
      if (!up.setError) return;
      var r = missing["file:" + key];
      if (r) up.setError((root.querySelector('[data-ms-upload="' + key + '"]') || { getAttribute: function () { return "Document"; } }).getAttribute("data-ms-upload-label") + " is required.");
      else if (up._msReq) up.setError(null);
      up._msReq = !!r;
    });
  }

  /** Flag every empty required field of the visible branch (no focus move). Collapsed years with gaps open. */
  function flagMissing() {
    if (!cfg || !SE.hasAddon(ADDON) || SE.isReadOnly(FIN)) return;
    finTried = true;
    var reopen = false;
    finReqs().forEach(function (r) {
      if (r.ok || r.k !== "f" || !Array.isArray(r.n)) return;
      var y = Number(r.n[0].charAt(1));
      if (!openYears[y] || yearsClosed) { openYears[y] = true; yearsClosed = false; reopen = true; }
    });
    if (reopen) renderFin();
    else renderFinErrors();
  }

  function counts(list) {
    return { required: list.length, filled: list.filter(Boolean).length };
  }

  function pushProgress() {
    if (!cfg || !SE.hasAddon(ADDON)) return;
    SE.setProgress(FIN, counts(requiredFin()));
    SE.setProgress(BP, counts([hasFiles("bp", "businessPlan")]));
    if (finTried) renderFinErrors();
  }

  /* ---------- field builders (OBField "Text Field [New]") ---------- */

  // Information circle + tooltip, start-aligned under the icon: the connectors.js infoTip(…, "start") markup (components
  // skill); its document-level fitTip keeps the bubble inside the viewport ([data-se-tip-fit], same page).
  function infoTip(id, label, text) {
    return (
      '<span data-se-tip-fit class="group/info relative inline-flex size-5 shrink-0 items-center justify-center">' +
      '<span tabindex="0" role="button" aria-describedby="' + esc(id) + '" class="inline-flex cursor-help rounded-full text-gray-400 hover:text-gray-900 focus-visible:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:text-white dark:focus-visible:text-white dark:focus-visible:outline-blue-400">' +
      '<span class="sr-only">' + esc(label) + "</span>" + ICON.infoTip + "</span>" +
      '<span id="' + esc(id) + '" role="tooltip" class="pointer-events-none invisible absolute top-full left-0 z-30 -ml-1 mt-3 w-max max-w-[min(343px,calc(100vw-5rem))] translate-x-(--tip-shift) rounded-lg bg-gray-900 p-3 text-left text-sm/5 font-normal text-gray-100 opacity-0 shadow-xs transition-opacity duration-150 group-hover/info:visible group-hover/info:opacity-100 group-has-focus-visible/info:visible group-has-focus-visible/info:opacity-100 before:absolute before:-top-1 before:left-[calc(--spacing(1.5)-var(--tip-shift,0px))] data-up:top-auto data-up:bottom-full data-up:mt-0 data-up:mb-3 data-up:before:top-auto data-up:before:-bottom-1 before:size-3 before:rotate-45 before:rounded-[2px] before:bg-inherit dark:bg-gray-950 dark:ring-1 dark:ring-white/10">' +
      esc(text) + "</span></span>"
    );
  }

  function labelRow(id, text, opts) {
    return (
      '<div class="' + (opts && opts.srLabel ? "sr-only" : "flex items-center justify-between gap-2") + '">' +
      (opts && opts.tip
        ? '<span class="flex min-w-0 items-center gap-1"><label for="' + id + '" class="' + F().LABEL + '">' + esc(text) + "</label>" + infoTip(id + "-tip", "About " + text, opts.tip) + "</span>"
        : '<label for="' + id + '" class="' + F().LABEL + '">' + esc(text) + "</label>") +
      (opts && opts.optional ? '<span class="type-description text-tertiary">Optional</span>' : "") +
      "</div>"
    );
  }

  function errorLine(id) {
    return '<p id="' + id + '-error" class="hidden ' + F().ERROR_TEXT + '"></p>';
  }

  /**
   * opts: type, inputmode, placeholder, optional, helper, prefix ('percent' | 'phone' | 'envelope' | flag file),
   * suffix ('USD' | 'percent'), kind ('money' | 'percent' | 'int'), autocomplete, disabled, after (HTML next to the input)
   */
  function textField(name, label, opts) {
    opts = opts || {};
    var id = "ms-" + name;
    var pad = "";
    var prefix = "";
    var suffix = "";
    if (opts.prefix) {
      pad += " pl-10";
      var inner = opts.prefix === "percent" ? ICON.percent : opts.prefix === "phone" ? ICON.phone : opts.prefix === "envelope" ? ICON.envelope
        : window.SEFlag(opts.prefix);
      prefix = '<span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-gray-400 dark:text-gray-500">' + inner + "</span>";
    }
    if (opts.suffix) {
      // Money fields show the chosen Currency code, not a fixed "USD" (Andrian 2026-12-07).
      var money = opts.suffix === "USD";
      pad += money ? " pr-14 aria-invalid:pr-14" : " pr-10"; // OBField.INPUT's aria-invalid:pr-10 would let digits run under the code
      suffix = '<span' + (money ? " data-ms-cur" : "") + ' class="pointer-events-none absolute inset-y-0 right-3 flex items-center type-body-large text-gray-500 dark:text-gray-400">' +
        (opts.suffix === "percent" ? ICON.percent : esc(money ? curCode() : opts.suffix)) + "</span>";
    }
    var isDate = opts.type === "date";
    if (isDate) {
      // R1 Financial: text field "MM-DD-YYYY" (masked like Ownership Date of Birth) + the calendar button that opens
      // SEDatePicker (Andrian 2026-12-07: every Enroll date field has the picker); the (!) of an error sits left of it.
      opts.kind = "date"; opts.inputmode = "numeric"; opts.placeholder = "MM-DD-YYYY"; opts.maxlength = 10; opts.type = "text"; // placeholder as every Enroll date (Andrian 2026-12-08)
      pad += " pr-10 aria-invalid:pr-16";
      suffix = '<button type="button" data-ms-cal aria-label="Open calendar" aria-controls="' + id + '" class="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 dark:focus-visible:outline-blue-400">' +
        ICON.calendar + "</button>" + F().errorIcon("right-10!");
    }
    var describedBy = (opts.helper ? id + "-help " : "") + id + "-error";
    return (
      '<div class="flex min-w-0 flex-col gap-1">' +
      labelRow(id, label, opts) +
      '<div class="relative">' + prefix +
      '<input id="' + id + '" name="' + esc(name) + '" data-ms-field="' + esc(name) + '"' + (opts.kind ? ' data-ms-kind="' + opts.kind + '"' : "") + (opts.future ? " data-ms-future" : "") +
      ' type="' + (opts.type || "text") + '"' + (opts.inputmode ? ' inputmode="' + opts.inputmode + '"' : "") +
      ' value="' + esc(NUM_KINDS[opts.kind] ? SE.ui.formatNumber(val(name), NUM_KINDS[opts.kind].decimals) : val(name)) + '" autocomplete="' + (opts.autocomplete || "off") + '"' +
      (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : "") +
      (opts.maxlength ? ' maxlength="' + opts.maxlength + '"' : "") +
      (opts.disabled ? " disabled" : "") + (opts.group ? ' data-ms-group-input="' + opts.group + '"' : "") +
      ' aria-invalid="false" aria-describedby="' + describedBy + (opts.group ? " ms-" + opts.group + "-error" : "") + '" class="' + F().INPUT + pad + '">' +
      suffix + (opts.suffix || isDate ? "" : F().errorIcon()) +
      "</div>" +
      (opts.after || "") +
      (opts.helper ? '<p id="' + id + '-help" class="' + F().HELPER + '">' + esc(opts.helper) + "</p>" : "") +
      errorLine(id) +
      "</div>"
    );
  }

  function textArea(name, label, opts) {
    opts = opts || {};
    var id = "ms-" + name;
    return (
      '<div class="flex min-w-0 flex-col gap-1">' +
      labelRow(id, label, opts) +
      '<textarea id="' + id + '" name="' + esc(name) + '" data-ms-field="' + esc(name) + '" rows="' + (opts.rows || 4) + '"' +
      (opts.maxlength ? ' maxlength="' + opts.maxlength + '"' : "") +
      ' aria-invalid="false" aria-describedby="' + (opts.helper ? id + "-help " : "") + id + '-error" class="' + F().TEXTAREA + ' resize-y">' + esc(val(name)) + "</textarea>" +
      (opts.helper ? '<p id="' + id + '-help" class="' + F().HELPER + '">' + esc(opts.helper) + "</p>" : "") +
      errorLine(id) +
      "</div>"
    );
  }

  function selectField(name, label, options, opts) {
    opts = opts || {};
    var id = "ms-" + name;
    var current = String(val(name));
    var picked = options.filter(function (o) { return o.value === current; })[0];
    return (
      '<div class="flex min-w-0 flex-col gap-1">' +
      labelRow(id, label, opts) +
      '<el-select id="' + id + '-select" name="' + esc(name) + '" data-ms-field="' + esc(name) + '"' + (picked ? ' value="' + esc(current) + '"' : "") + ' class="block">' +
      '<button type="button" id="' + id + '" class="' + SELECT_TRIGGER + '">' +
      '<el-selectedcontent class="col-start-1 row-start-1 flex min-w-0 items-center gap-2 pr-6 text-gray-900 dark:text-white">' +
      (picked ? "" : '<span class="truncate text-gray-400 dark:text-gray-500">' + esc(opts.placeholder != null ? opts.placeholder : "Select") + "</span>") +
      "</el-selectedcontent>" + ICON.selector + "</button>" +
      '<el-options anchor="bottom start" popover class="' + OPTIONS + '">' +
      options.map(function (o) {
        var flag = o.flag ? window.SEFlag(o.flag) : "";
        return '<el-option value="' + esc(o.value) + '" class="' + OPTION + '">' +
          '<span class="flex items-center gap-2">' + flag + '<span class="block truncate font-medium group-aria-selected/option:font-semibold">' + esc(o.label) + "</span></span>" + ICON.checkSelected + "</el-option>";
      }).join("") +
      "</el-options></el-select>" +
      errorLine(id) +
      "</div>"
    );
  }

  /* Searchable select (Figma Currency / MCC, Andrian 2026-12-07): el-autocomplete input showing the chosen label, gray
     magnifier inside at right-3, list at field width; rows regular, hover / keyboard row gray-100 (dark white/5), the
     current value semibold + green check. Typing filters; leaving with text that matches nothing puts the last value back. */
  var COMBO_OPTION =
    "group/opt relative flex cursor-default items-center py-2.5 pr-11 pl-3 text-sm/5 font-normal text-gray-900 select-none " +
    "hover:bg-gray-100 aria-selected:bg-gray-100 data-current:font-semibold dark:text-white dark:hover:bg-white/5 dark:aria-selected:bg-white/5";

  var currencyCache = null;
  // Country flags for currencies (Andrian 2026-12-07 "Poate adaugi și țări"): SEFlag like the old select. Country = the
  // first 2 letters of the code; EUR = EU; X.. (XAF, XOF, XCD, XPF, metals…) = the generic WW flag; no art = WW.
  var FI_CODES = "ad ae af ag ai al am ao ar as at au aw az ba bb bd be bf bg bh bi bj bm bn bo br bs bt bw by bz ca cd cf cg ch ci ck cl cm cn co cr cu cv cw cy cz de dj dk dm do dz ec ee eg er es et fi fj fk fm fo fr ga gb gd ge gh gi gl gm gn gq gr gt gu gw gy hk hn hr ht hu id ie il in iq ir is it jm jo jp ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mg mh mk ml mm mn mo mr mt mu mv mw mx my mz na ne ng ni nl no np nr nz om pa pe pg ph pk pl pr pt pw py qa ro rs ru rw sa sb sc sd se sg sh si sk sl sm sn so sr ss st sv sy sz th tj tm tn to tr tt tv tw tz ua ug us uy uz va ve vn vu ws ye za zm zw";
  var SE_FLAG_FILES = { jp: 1, kr: 1 }; // src/assets/smart-enroll/flag-xx.svg beyond SEFlag's -20 set
  function currencyFlag(code) {
    var cc = String(code).slice(0, 2).toLowerCase();
    if (code === "EUR") return window.SEFlag("flag-eu.svg");
    if (code.charAt(0) === "X" || !/^[a-z]{2}$/.test(cc)) return window.SEFlag("flag-ww.svg");
    return window.SEFlag(cc) || (SE_FLAG_FILES[cc] ? window.SEFlag("flag-" + cc + ".svg") : "") ||
      ((" " + FI_CODES + " ").indexOf(" " + cc + " ") !== -1 ? window.SEFlag.fi(cc) : window.SEFlag("flag-ww.svg"));
  }
  var REGION_ALIAS = { TR: "Turkey", CZ: "Czech Republic", CI: "Ivory Coast", CV: "Cape Verde", MM: "Burma", SZ: "Swaziland", MK: "Macedonia" };
  /** Country name(s) of a currency, for the search only (not shown): "Turkey" finds Turkish Lira. */
  function currencyRegion(code, regions) {
    var cc = code.slice(0, 2);
    if (code === "EUR") return "European Union Eurozone";
    if (code.charAt(0) === "X" || !regions) return "";
    var n = "";
    try { n = regions.of(cc) || ""; } catch (e) { n = ""; }
    if (n === cc) n = "";
    var ascii = n.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return [n, ascii !== n ? ascii : "", REGION_ALIAS[cc] || ""].filter(Boolean).join(" ");
  }
  /** Full ISO list from Intl ("Name (CODE)", by name); cfg.currencies when Intl can't list them. */
  function currencyOptions() {
    if (currencyCache) return currencyCache;
    try {
      var names = new Intl.DisplayNames(["en"], { type: "currency" });
      var regions = null;
      try { regions = new Intl.DisplayNames(["en"], { type: "region" }); } catch (e) { regions = null; }
      currencyCache = Intl.supportedValuesOf("currency").map(function (code) {
        return { value: code, label: (names.of(code) || code) + " (" + code + ")", flag: currencyFlag(code), search: currencyRegion(code, regions) };
      }).sort(function (a, b) { return a.label.localeCompare(b.label, "en"); });
    } catch (e) {
      currencyCache = cfg.currencies.map(function (c) { return { value: c.value, label: c.label, flag: currencyFlag(c.value) }; });
    }
    return currencyCache;
  }

  function searchField(name, label, options, opts) {
    opts = opts || {};
    var id = "ms-" + name;
    var current = String(val(name));
    var picked = options.filter(function (o) { return o.value === current; })[0];
    var flags = options.some(function (o) { return o.flag; });
    return (
      '<div class="flex min-w-0 flex-col gap-1">' +
      labelRow(id, label, opts) +
      // Flags (Currency): the chosen one sits at left-3 while the field shows that value; typing hides it (data-flag off).
      '<el-autocomplete class="group/combo relative block"' + (flags && picked ? " data-flag" : "") + ">" +
      (flags ? '<span data-ms-combo-flag class="pointer-events-none absolute inset-y-0 left-3 z-10 hidden items-center group-data-flag/combo:flex">' + (picked ? picked.flag || "" : "") + "</span>" : "") +
      '<input id="' + id + '" type="text" autocomplete="off" data-ms-combo="' + esc(name) + '" value="' + esc(picked ? picked.label : "") + '"' +
      ' placeholder="' + esc(opts.placeholder || "Search") + '" aria-invalid="false" aria-describedby="' + id + '-error" class="' + F().INPUT + ' pr-10 aria-invalid:pr-10 data-chosen:placeholder:text-gray-900 dark:data-chosen:placeholder:text-white' + (flags ? " group-data-flag/combo:pl-10" : "") + '" />' +
      '<span class="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400 dark:text-gray-500">' + ICON.search + "</span>" +
      '<el-options anchor="bottom start" popover class="max-h-72 w-(--input-width) overflow-auto rounded-md bg-white py-1 text-base shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(1)] transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none sm:text-sm dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10">' +
      options.map(function (o) {
        return '<el-option value="' + esc(o.label) + '" data-code="' + esc(o.value) + '"' + (picked && picked.value === o.value ? " data-current" : "") + ' class="' + COMBO_OPTION + '">' +
          (o.flag ? '<span data-flag-html class="mr-3 flex shrink-0 items-center" aria-hidden="true">' + o.flag + "</span>" : "") +
          '<span class="block truncate">' + esc(o.label) + "</span>" +
          (o.search ? '<span class="hidden">' + esc(o.search) + "</span>" : "") + // country names: matched by el-autocomplete, never shown
          '<span class="absolute inset-y-0 right-0 hidden items-center pr-4 text-green-500 group-data-current/opt:flex dark:text-green-400"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg></span>' +
          "</el-option>";
      }).join("") +
      "</el-options></el-autocomplete>" +
      errorLine(id) +
      "</div>"
    );
  }

  function bindCombos(root) {
    root.querySelectorAll("input[data-ms-combo]").forEach(function (input) {
      var name = input.getAttribute("data-ms-combo");
      var list = input.parentNode.querySelector("el-options");
      function byLabel(text) {
        return [].filter.call(list.querySelectorAll("el-option"), function (o) { return o.getAttribute("value") === text; })[0];
      }
      function currentLabel() {
        var o = list.querySelector('el-option[data-code="' + String(val(name)).replace(/"/g, "") + '"]');
        return o ? o.getAttribute("value") : "";
      }
      var auto = input.parentNode;
      var flagBox = auto.querySelector("[data-ms-combo-flag]");
      // Flag shown while the field shows the chosen value (or is empty with it as placeholder); hidden while typing.
      function syncFlag() {
        if (!flagBox) return;
        var label = currentLabel();
        var cur = list.querySelector("el-option[data-current] [data-flag-html]");
        var on = !!label && !!cur && (input.value === label || (input.value === "" && input.getAttribute("placeholder") === label));
        if (on && flagBox.getAttribute("data-code") !== String(val(name))) { flagBox.innerHTML = cur.innerHTML; flagBox.setAttribute("data-code", String(val(name))); }
        auto.toggleAttribute("data-flag", on);
      }
      function commit() {
        var o = byLabel(input.value);
        if (!o) { syncFlag(); return false; }
        var code = o.getAttribute("data-code");
        if (code !== val(name)) {
          list.querySelectorAll("el-option[data-current]").forEach(function (x) { x.removeAttribute("data-current"); });
          o.setAttribute("data-current", "");
          setField(name, code, root);
        }
        F().setError(input, false, document.getElementById(input.id + "-error"), "");
        syncFlag();
        return true;
      }
      input.addEventListener("change", commit);
      input.addEventListener("input", function () { syncFlag(); if (byLabel(input.value)) setTimeout(commit, 0); });
      // Opening shows the whole list (el-autocomplete filters by the text): on focus the chosen label moves to the
      // placeholder and the field empties; blur without a pick puts the label back (below).
      var placeholder = input.getAttribute("placeholder");
      // The field showing the chosen value never filters the list down to that one row: on focus AND on a click while
      // already focused (e.g. right after a pick), the value moves to the placeholder so the whole list shows
      // (Andrian 2026-12-07 "să nu fie search doar 1").
      function showAll() {
        var label = currentLabel();
        if (!label || input.value !== label) return;
        // Empty query so the whole list shows; the chosen value stays visible as a dark (filled-looking) placeholder until the
        // user types (Andrian 2026-12-07 "în field nu trebuie să fie filled?").
        input.setAttribute("placeholder", label);
        input.setAttribute("data-chosen", "");
        input.value = "";
        input.dispatchEvent(new Event("input", { bubbles: true }));
        setTimeout(function () { revealCurrent(); }, 150); // some browsers open the list after the input event settles
      }
      input.addEventListener("focus", showAll);
      // Whenever the full list opens, it starts at the chosen value (centred, with its check), e.g. Turkish Lira
      // (Andrian 2026-12-07 "fă să arate unde este selectat").
      function revealCurrent() {
        var cur = list.querySelector("el-option[data-current]");
        if (!cur || input.value !== "" || !list.matches(":popover-open")) return;
        list.scrollTop = Math.max(0, cur.offsetTop - (list.clientHeight - cur.offsetHeight) / 2);
      }
      list.addEventListener("toggle", function (e) { if (e.newState === "open") { requestAnimationFrame(revealCurrent); setTimeout(revealCurrent, 80); } });
      // A click opens the full list (el-autocomplete opens an empty query only on ArrowDown) at the current value.
      input.addEventListener("click", function () {
        showAll();
        if (list.matches(":popover-open")) return;
        input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
        setTimeout(revealCurrent, 50);
      });
      // Text that matches nothing when leaving the field: the last valid value comes back (empty when there was none).
      input.addEventListener("blur", function () {
        setTimeout(function () {
          if (document.activeElement === input) return;
          input.setAttribute("placeholder", placeholder);
          input.removeAttribute("data-chosen");
          if (commit()) return;
          input.value = currentLabel();
          syncFlag();
        }, 150);
      });
    });
  }

  /** YES / NO question (Figma "Master Info Logic Group"): text left, two choice pills right. */
  function yesNo(name, question) {
    var qid = "ms-" + name + "-q";
    var current = val(name);
    return (
      // Required error = Business Information DBA pattern: group/yn + data-invalid (red pill rings) + error line under the row.
      '<div class="flex flex-col gap-1"><div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">' +
      '<p id="' + qid + '" class="type-label text-default">' + esc(question) + "</p>" +
      '<div role="radiogroup" aria-labelledby="' + qid + '" aria-describedby="ms-' + esc(name) + '-error" data-ms-yn="' + esc(name) + '" class="group/yn flex shrink-0 gap-4">' + window.SmartEnroll.ui.yesNo({ name: "ms-" + name, value: current, attrs: ' data-ms-field="' + esc(name) + '"' }) + "</div>" +
      "</div>" + errorLine("ms-" + name) + "</div>"
    );
  }

  /** Visible only when field === value (data-ms-when; value may list alternatives "a|b"). */
  function when(field, value, html, extra) {
    var on = value.split("|").indexOf(String(val(field))) !== -1 || (value === "true" && S.fin.v[field] === true);
    return '<div data-ms-when="' + field + ":" + value + '"' + (on ? "" : " hidden") +
      ' class="' + (extra || "flex flex-col gap-4") + '">' + html + "</div>";
  }

  function toggleRow(name, title, text, left) {
    var id = "ms-" + name;
    var copy = '<div class="flex min-w-0 flex-col gap-1"><span id="' + id + '-label" class="type-label text-default">' + esc(title) + "</span>" +
      '<span id="' + id + '-desc" class="' + (left ? "type-description-small" : "type-description") + ' text-tertiary">' + esc(text) + "</span></div>";
    return (
      // Figma 28597:86859: Duplicate Checking rows = gray box, toggle centred right; Capture more = toggle left, no box.
      '<div class="flex ' + (left ? "flex-row-reverse items-start justify-end gap-3" : "items-center justify-between gap-6 rounded-lg bg-gray-50 p-4 dark:bg-white/5") + '">' + copy +
      '<div class="' + TOGGLE + '">' +
      '<span class="size-5 rounded-full bg-white shadow-xs ring-1 ring-gray-900/5 transition-transform duration-200 ease-in-out group-has-checked:translate-x-5 motion-reduce:transition-none"></span>' +
      '<input type="checkbox" role="switch" id="' + id + '" name="' + esc(name) + '" data-ms-field="' + esc(name) + '"' + (S.fin.v[name] === true ? " checked" : "") +
      ' aria-labelledby="' + id + '-label" aria-describedby="' + id + '-desc" class="absolute inset-0 size-full cursor-pointer appearance-none focus:outline-hidden disabled:cursor-not-allowed" />' +
      "</div></div>"
    );
  }

  /** "Attach the X" row: text left, T1 File Upload right (mounted after render). */
  function uploadRow(which, key, name, description, opts) {
    opts = opts || {};
    // Financial (Figma 28596:58389): once a single-file upload holds a file, the row is the File Upload Done row on the full
    // width ("Shareholder Register / description", Upload another, Delete): the text column and the pill hide (data-filled).
    var fullDone = which === "fin" && !opts.multiple;
    var filled = fullDone && hasFiles(which, key);
    if (opts.attach) {
      // Figma VAR Sheet (28597:86859) draws the attach row with the doc icon: File Upload attach mode.
      return '<div data-ms-upload="' + esc(key) + '" data-ms-upload-tab="' + which + '" data-ms-upload-label="' + esc(name) + '" data-ms-upload-text="' + esc(description || "") + '" data-ms-attach></div>';
    }
    if (which === "fin" && opts.multiple) {
      // opts.doneOnly (License, Figma 28596:58389): with a file the title and the zone go, the Done rows take the full width
      // and the last one carries "Upload another" (FileUpload addAnother). The Transactional data file keeps zone + rows.
      var done = opts.doneOnly && hasFiles(which, key);
      // Several files (License, Transactional data file — Figma 28596:58389): title left + drop zone right on one line, the
      // uploaded rows on the full width under both (FileUpload's own box is flattened with `contents`, so its list / zone /
      // error become cells of this grid; the row is the @container for the Done rows). Phones: title, zone, error, files.
      return (
        '<div' + (opts.doneOnly ? " data-ms-up-row" : "") + (done ? " data-filled" : "") + ' class="group/up @container grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_19.5rem] md:items-center md:gap-x-9 md:gap-y-4 ' +
        "[&_[data-file-upload]>div]:contents [&_[data-file-upload]>div]:[container-type:normal] [&_[data-fu-zone]]:order-2 [&_[data-fu-error]]:order-3 [&_[data-fu-list]]:order-4 " +
        'md:[&_[data-fu-zone]]:col-start-2 md:[&_[data-fu-zone]]:row-start-1 md:[&_[data-fu-error]]:col-start-2 md:[&_[data-fu-error]]:row-start-2 md:[&_[data-fu-list]]:col-span-2">' +
        '<div class="order-1 flex min-w-0 flex-col gap-1 group-data-filled/up:hidden md:col-start-1 md:row-start-1' + (opts.doneOnly ? " group-has-[[data-fu-has-file]]/up:hidden" : "") + '">' +
        '<p id="ms-up-' + esc(key) + '-title" class="type-label-large text-default">Attach the ' + esc(name) + "</p>" +
        (description ? '<p class="type-description text-tertiary">' + esc(description) + "</p>" : "") +
        "</div>" +
        '<div class="contents" data-ms-upload="' + esc(key) + '" data-ms-upload-tab="' + which + '" data-ms-upload-label="' + esc(name) + '" data-ms-multiple' + (opts.doneOnly ? " data-ms-add-another" : "") + "></div>" +
        "</div>"
      );
    }
    return (
      // SMART System File Upload attach row (Andrian 2026-11-30 screenshot): text left, a 312px drop zone right; an optional
      // document carries a gray "Optional attachment" pill centred under the zone.
      // From the pick until Delete (FileUpload data-fu-has-file: uploading and Done) the File Upload takes the whole row like
      // the component (Preparing your file + % + bar on the full width, then the Done row) and title / pill hide.
      '<div' + (fullDone ? " data-ms-up-row" : "") + (filled ? " data-filled" : "") + ' class="group/up flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-9">' +
      '<div class="flex min-w-0 flex-1 flex-col gap-1 group-data-filled/up:hidden group-has-[[data-fu-has-file]]/up:hidden">' +
      // 16px medium: measured on Figma 28582:53700 ("Attach the Account voided check…" = 514px wide at 1x). TODO(confirm) vs 14/20 reported for 28596:57724.
      '<p id="ms-up-' + esc(key) + '-title" class="type-label-large text-default">Attach the ' + esc(name) + "</p>" +
      (description ? '<p class="type-description text-tertiary">' + esc(description) + "</p>" : "") +
      "</div>" +
      '<div class="flex w-full min-w-0 shrink-0 flex-col items-center gap-2 md:w-78 md:group-data-filled/up:w-full md:group-has-[[data-fu-has-file]]/up:w-full">' +
      '<div class="w-full" data-ms-upload="' + esc(key) + '" data-ms-upload-tab="' + which + '" data-ms-upload-label="' + esc(name) + '"' +
      (fullDone ? ' data-ms-upload-text="' + esc(description || "") + '"' : "") + (opts.multiple ? " data-ms-multiple" : "") + "></div>" +
      (opts.optional ? '<span class="group-data-filled/up:hidden group-has-[[data-fu-has-file]]/up:hidden inline-flex items-center rounded-full border border-gray-200 bg-gray-100 px-2 py-px text-xs/4 font-medium text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300">Optional attachment</span>' : "") +
      "</div></div>"
    );
  }

  function sectionHeader(id, title, text, border) {
    return (
      '<div class="flex flex-col gap-1' + (border ? " border-b border-gray-200 pb-4 dark:border-white/10" : "") + '">' +
      '<h2 id="' + id + '" class="' + SECTION_TITLE + '">' + esc(title) + "</h2>" +
      (text ? '<p class="type-description text-tertiary">' + esc(text) + "</p>" : "") +
      "</div>"
    );
  }

  /* ---------- Financial: Business and Financial Information ---------- */

  function businessInfoHtml() {
    return (
      '<section aria-label="Business and Financial Information" class="' + GRID2 + '">' +
      textField("parentCompany", "Parent Company", { autocomplete: "organization" }) +
      searchField("currency", "Currency", currencyOptions(), { placeholder: "Search currency" }) +
      textField("incorporationDate", "Date of Incorporation", { type: "date" }) +
      searchField("mcc", "Merchant Category Code (MCC Code)", cfg.mccCodes, { optional: true, placeholder: "Select category code" }) +
      textArea("productDescription", "Give us a short business and/or product line description:", { helper: "Provide a short description of your product line, preferably 1 or 2 sentences." }) +
      textArea("revenueSources", "Describe your revenue of funding sources:", { helper: "Provide a short description of your source of funds, preferably 1 or 2 sentences." }) +
      textField("industry", "Industry") +
      textField("employees", "Number of Employees", { inputmode: "numeric", kind: "count" }) +
      textField("salesVolume", "Business Sales Volume/Turnover", { inputmode: "decimal", kind: "money", placeholder: "0.00", suffix: "USD" }) +
      // Operating Status restored (Andrian 2026-12-07; shown in every frame after 28597:82011, right of Sales Volume, no
      // "Optional" → required). Merchant Tax ID # stays removed.
      selectField("operatingStatus", "Operating Status", cfg.operatingStatuses, { placeholder: "Select Status" }) +
      // Date of going live back (Andrian 2026-12-08, was removed by the Figma comment of 2025-08-28): directly under
      // Operating Status, only for InActive / Start-up, required, SEDatePicker opening on this month (future dates).
      when("operatingStatus", GO_LIVE_STATUSES, textField("goLiveDate", "Date of going live", { type: "date", future: true }), "md:col-start-2") +
      "</section>"
    );
  }

  /* ---------- Financial: processor (D-3) ---------- */

  function processorBoxHtml() {
    return (
      '<div class="-mt-2 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg bg-gray-50 p-4 dark:bg-white/5">' +
      PROCESSOR_ICON +
      '<div class="flex min-w-0 flex-1 flex-col">' +
      '<span class="type-description text-tertiary">Current option</span>' +
      '<span class="truncate type-label-large text-default" title="' + esc(processorName()) + '">' + esc(processorName()) + "</span>" +
      "</div>" +
      '<div class="flex items-center gap-4">' +
      (isOwn() ? '<button type="button" data-ms-try-recommended class="' + window.SEButton("link", "md") + '">Try ' + esc(recommended().name) + "</button>" : "") +
      '<button type="button" data-ms-change class="' + BTN_GRAY_MD + '">Change</button>' +
      "</div></div>"
    );
  }

  function selectorHtml() {
    var r = recommended();
    var pending = S.fin.pending && cfg.processors.own.indexOf(S.fin.pending) !== -1 ? S.fin.pending : "";
    return (
      '<section aria-labelledby="ms-select-title" class="flex flex-col gap-6">' +
      '<div class="flex flex-col gap-2">' +
      '<h2 id="ms-select-title" class="flex items-center gap-2 ' + SECTION_TITLE + '">' + PROCESSOR_ICON + "Select a payments processor</h2>" +
      '<p class="type-description text-tertiary">In order to use merchant services you need to have a payments processor.</p>' +
      "</div>" +
      '<div class="grid grid-cols-1 gap-x-12 gap-y-8 pt-3 md:grid-cols-2">' +
      // Recommended card: the badge sits on the card's top edge (Figma 28597:82011).
      '<div class="relative flex flex-col gap-4 rounded-lg bg-gray-50 p-6 dark:bg-white/5">' +
      '<span class="absolute -top-3 left-6 ' + BADGE_BLUE.replace("text-xs/4", "text-sm/5").replace("py-0.5", "py-px") + '">Recommended</span>' +
      '<div class="flex flex-col gap-2">' +
      '<h3 class="' + SECTION_TITLE + '">Onboard with our payments processor</h3>' +
      // No "Learn more" link (Andrian 2026-12-08 "Scoate learn more").
      '<p class="type-description text-tertiary">Onboard with our preferred provider, <span class="font-semibold text-default">' + esc(r.name) + "</span>.</p>" +
      "</div>" +
      '<ul role="list" class="flex flex-col gap-2">' +
      r.benefits.map(function (b) { return '<li class="flex items-center gap-2 type-description text-tertiary">' + ICON.check + esc(b) + "</li>"; }).join("") +
      "</ul>" +
      '<button type="button" data-ms-pick-recommended class="' + BTN_PRIMARY_XL + ' mt-4 w-full">Get started ' + ICON.chevronRight + "</button>" +
      "</div>" +
      '<div class="flex flex-col gap-2 md:pt-6">' +
      '<h3 class="' + SECTION_TITLE + '">Or use your own payments processor</h3>' +
      '<p class="type-description text-tertiary">Please search for your payments processor to ensure compatibility with our platform. If your payment processor is not in the list have any issues or questions, please contact our support team for assistance.</p>' +
      '<label for="ms-processor-search" class="sr-only">Search payments processor</label>' +
      // Figma 28597:85894: a picked processor shows in the field with the up-down selector icon and a soft "›" button
      // next to it; the button (not the pick) switches the tab to that processor.
      '<div class="mt-4 flex items-center gap-2.5">' +
      '<el-autocomplete class="relative block min-w-0 flex-1">' +
      '<input id="ms-processor-search" type="text" autocomplete="off" value="' + esc(pending) + '" placeholder="Search payments processor..." class="' + F().INPUT + ' pr-10" />' +
      '<span class="pointer-events-none absolute inset-y-0 right-3 flex items-center text-gray-400 dark:text-gray-500">' + (pending ? ICON.upDown : ICON.search) + "</span>" +
      '<el-options anchor="bottom start" popover class="max-h-60 w-(--input-width) overflow-auto rounded-md bg-white py-1 text-base shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(1)] transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none sm:text-sm dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10">' +
      cfg.processors.own.map(function (p) {
        return '<el-option value="' + esc(p) + '" class="block cursor-default truncate px-4 py-3 text-sm/5 font-medium text-gray-900 select-none aria-selected:bg-blue-600 aria-selected:text-white dark:text-white dark:aria-selected:bg-blue-500">' + esc(p) + "</el-option>";
      }).join("") +
      "</el-options></el-autocomplete>" +
      (pending ? '<button type="button" data-ms-pick-own class="' + window.SEButton("soft", "lg", "shrink-0", true) + '">' + ICON.chevronRight + '<span class="sr-only">Continue with ' + esc(pending) + "</span></button>" : "") +
      "</div>" +
      "</div></div>" + errorLine("ms-processor") + "</section>"
    );
  }

  /* ---------- Financial: BlueSnap sections ---------- */

  function cardTile(period, card) {
    var name = "card_" + period.id + "_" + card.id;
    return (
      '<label class="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-gray-300 bg-white px-4 py-4 shadow-xs hover:border-gray-400 group-data-invalid/cards:border-red-300 group-data-invalid/cards:hover:border-red-400 has-checked:border-blue-300 has-checked:bg-blue-50 has-checked:hover:border-blue-400 has-disabled:cursor-not-allowed has-disabled:opacity-60 dark:border-white/10 dark:bg-white/5 dark:shadow-none dark:hover:border-white/20 dark:group-data-invalid/cards:border-red-400/50 dark:group-data-invalid/cards:hover:border-red-400/70 dark:has-checked:border-blue-400/40 dark:has-checked:bg-blue-400/10 dark:has-checked:hover:border-blue-400/60">' +
      '<span class="flex min-w-0 items-center gap-2">' +
      '<img src="' + ASSETS + esc(card.logo) + '" alt="" width="35" height="24" class="h-6 w-auto shrink-0" />' +
      '<span class="truncate type-label text-default">' + esc(card.label) + "</span></span>" +
      '<input type="checkbox" name="' + name + '" data-ms-field="' + name + '"' + (S.fin.v[name] === true ? " checked" : "") +
      ' aria-label="' + esc(card.label + ", " + period.label) + '" />' +
      "</label>"
    );
  }

  // SE Card Payments error: red tile borders when "Yes" is answered, the user has touched the tiles and none is selected.
  var cardsTouched = false;
  function anyCard() {
    return cfg.cardPeriods.some(function (p) { return cfg.cards.some(function (c) { return S.fin.v["card_" + p.id + "_" + c.id] === true; }); });
  }
  function cardsInvalid() {
    return cardsTouched && !anyCard();
  }
  function syncCards(root) {
    root.querySelectorAll(".group\\/cards").forEach(function (g) { g.toggleAttribute("data-invalid", cardsInvalid()); });
  }

  function processingHtml() {
    var geo = cfg.regions.map(function (r) {
      return textField("geo_" + r.id, r.label, { inputmode: "decimal", kind: "percent", placeholder: "0", prefix: r.flag, suffix: "percent", group: "geo" });
    }).join("");
    var cards = cfg.cardPeriods.map(function (p) {
      return '<fieldset class="flex flex-col gap-2"><legend class="mb-2 type-description text-tertiary">' + esc(p.label) + "</legend>" +
        // Columns follow the grid's own width (container query), not the viewport: 4 only where "Mastercard" fits (Figma tile 224).
        '<div class="@container"><div class="group/cards grid grid-cols-1 gap-4 @sm:grid-cols-2 @4xl:grid-cols-4"' + (cardsInvalid() ? " data-invalid" : "") + ">" + cfg.cards.map(function (c) { return cardTile(p, c); }).join("") + "</div></div></fieldset>";
    }).join("");
    var cardInfo =
      '<p class="type-description text-tertiary">Select and specify what card payments you’ve accepted for each respective periods:</p>' + cards +
      '<div class="border-t border-gray-200 dark:border-white/10"></div>' +
      '<div class="' + GROUP_INNER + '">' + yesNo("breach", "Have you ever experienced a breach with loss of cardholder data?") +
      when("breach", "yes", textArea("breachDescription", "Provide a short description of the incident:", { rows: 3 })) + "</div>" +
      '<div class="' + GROUP_INNER + '">' + yesNo("violation", "Have you ever received a violation notice from Card Networks?") +
      when("violation", "yes", textArea("violationDescription", "Provide a short description of the incident:", { rows: 3 })) + "</div>" +
      '<div class="' + GROUP_INNER + '">' + yesNo("providers", "Do you have any current payment processing service providers?") +
      when("providers", "yes", textArea("providersList", "Please identify Acquiring Banks, Acquiring Processors and/or others", { rows: 3 })) + "</div>" +
      uploadRow("fin", "transactionalFile", "Transactional data file for last 6 months", "Merchant processing statements", { multiple: true }) + // Figma 28595:16433 / 28596:58389: several files
      '<div class="' + GROUP_INNER + '">' +
      '<p class="type-label text-default">Transactional data for the past 6 months:</p>' +
      '<div class="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">' +
      textField("chargebackHistory", "Chargeback history", { inputmode: "decimal", kind: "percent", placeholder: "0.00", prefix: "percent" }) +
      textField("refundHistory", "Refund history", { inputmode: "decimal", kind: "percent", placeholder: "0.00", prefix: "percent" }) +
      textField("averageTicket", "Average Ticket/Transaction Value", { inputmode: "decimal", kind: "money", placeholder: "0.00", suffix: "USD" }) +
      textField("highestTicket", "Highest Ticket/Transaction Value", { inputmode: "decimal", kind: "money", placeholder: "0.00", suffix: "USD" }) +
      textField("deliveryPeriod", "Delivery period from purchase point") +
      "</div></div>";
    var pci =
      when("pci", "yes", selectField("pciLevel", "PCI compliance level", cfg.pciLevels, { placeholder: "Select level", srLabel: true })) +
      // Figma 28582:53700: "Self certify for PCI Compliance ›" link left, expected date right. What the link opens is not
      // drawn: TODO(confirm) — prototype toast, like Get Started Now.
      when("pci", "no",
        '<div class="flex items-end md:pb-1"><button type="button" data-ms-pci-certify class="' + window.SEButton("link", "md") + '">Self certify for PCI Compliance ' + ICON.chevronRight.replace("size-5", "size-4.5") + "</button></div>" +
        textField("pciDate", "Expected date for certification:", { type: "date", future: true }), GRID2);
    return (
      '<section aria-labelledby="ms-processing-title" class="flex flex-col gap-6">' +
      sectionHeader("ms-processing-title", "Processing Information", "In order to process payments we need to make sure we understand your business activity.", true) +
      '<div class="' + GROUP + '">' + yesNo("regulated", "Is the service you provide a regulated activity?") +
      when("regulated", "yes", uploadRow("fin", "license", "Business or Service License", "Upload as many documents as you need", { multiple: true, doneOnly: true })) + "</div>" +
      '<div class="flex flex-col gap-3"><p class="type-label text-secondary">How is your business activity or sales geographically distributed? Please indicate % estimates across these regions.</p>' +
      '<div class="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">' + geo + "</div>" + errorLine("ms-geo") + "</div>" +
      '<div class="' + GROUP + '">' + yesNo("cardPayments", "Have you accepted card payments in the last 24 months?") + when("cardPayments", "yes", cardInfo) + "</div>" +
      // Label of the level select is not drawn (Figma shows only the selected value): sr-only TODO(confirm).
      '<div class="' + GROUP + '">' + yesNo("pci", "Are you PCI Compliant?") + pci + "</div>" +
      "</section>"
    );
  }

  // "Next 3 years" group open / closed (Figma 28582:53700 draws a minus; read-only statuses keep it open).
  var yearsClosed = false;
  function yearsOpen() {
    return !yearsClosed || SE.isReadOnly();
  }

  function yearHtml(y) {
    // Read-only statuses disable the toggle buttons (fieldset): show every year open there.
    var open = !!openYears[y] || SE.isReadOnly();
    var start = yearStart();
    var head = '<span class="type-title-card text-default">Year ' + y + "</span>";
    var picker = "";
    if (y === 1) {
      var thisYear = new Date().getFullYear();
      picker = '<div role="radiogroup" aria-label="First year" class="relative z-10 flex gap-2">' + [thisYear, thisYear + 1].map(function (yr) {
        var current = start;
        return window.SmartEnroll.ui.choicePill({ name: "ms-yearStart", value: yr, text: yr, checked: current === yr, attrs: ' data-ms-field="yearStart"' });
      }).join("") + "</div>";
    } else {
      head += '<span class="type-caption text-tertiary">' + (start + y - 1) + "</span>";
    }
    function f(key, label, kind) {
      var o = kind === "money" ? { inputmode: "decimal", kind: "money", placeholder: "0.00", suffix: "USD" }
        : kind === "percent" ? { inputmode: "decimal", kind: "percent", placeholder: "0", prefix: "percent" }
        : { inputmode: "numeric", kind: "count", placeholder: "0" }; // counts get thousands separators (live, shell liveNumber)
      return textField("y" + y + key, label, o);
    }
    return (
      '<div class="rounded-lg border border-gray-300 bg-gray-50 max-sm:bg-gray-100 dark:border-white/15 dark:bg-white/5">' +
      '<div class="relative flex items-center gap-4 px-4 py-3">' +
      '<div class="flex min-w-0 flex-1 flex-wrap items-center gap-x-6 gap-y-2"><span class="flex items-baseline gap-2">' + head + "</span>" + picker + "</div>" +
      '<button type="button" data-ms-year="' + y + '" aria-expanded="' + open + '" aria-controls="ms-year-' + y + '" class="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-gray-500 hover:text-gray-700 after:absolute after:inset-0 after:rounded-lg ' + FOCUS + ' dark:text-gray-400 dark:hover:text-white">' +
      '<span class="sr-only">' + (open ? "Hide" : "Show") + " Year " + y + "</span>" + (open ? ICON.minus : ICON.plus) + "</button>" +
      "</div>" +
      '<div id="ms-year-' + y + '"' + (open ? "" : " hidden") + ' class="grid grid-cols-1 gap-x-9 gap-y-5 px-4 pb-4 md:grid-cols-2">' +
      f("Volume", "Volume", "money") + f("Count", "Count", "int") + f("Average", "Average transaction", "money") + f("Highest", "Highest transaction", "money") +
      f("Refund", "Refund %", "percent") + f("Chargeback", "Chargeback %", "percent") +
      "</div></div>"
    );
  }

  function transactionalHtml() {
    var delays = cfg.delayPeriods.map(function (d) {
      return textField("delay_" + d.id, d.label, { inputmode: "decimal", kind: "percent", placeholder: "0", prefix: "percent", group: "delay" });
    }).join("");
    return (
      '<section aria-labelledby="ms-transactional-title" class="mt-8 flex flex-col gap-6">' +
      sectionHeader("ms-transactional-title", "Merchant Transactional Data & Reserve Calculation", "Please provide historic data and forecast estimates for your company.", true) +
      textField("volume12", "What is your 12 month volume request?", { inputmode: "decimal", kind: "money", suffix: "USD" }) +
      '<div class="' + GROUP + '">' +
      '<div class="relative flex items-center justify-between gap-4">' +
      '<p id="ms-years-title" class="type-label text-default">Next 3 years estimated transaction requirements</p>' +
      '<button type="button" data-ms-years aria-expanded="' + yearsOpen() + '" aria-controls="ms-years" aria-labelledby="ms-years-title" class="-my-1.5 inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-gray-500 hover:text-gray-700 after:absolute after:inset-0 after:rounded-md ' + FOCUS + ' dark:text-gray-400 dark:hover:text-white">' +
      (yearsOpen() ? ICON.minus : ICON.plus) + "</button></div>" +
      '<div id="ms-years" class="flex flex-col gap-4"' + (yearsOpen() ? "" : " hidden") + ">" +
      textField("growth", "Percentage growth year-on-year", { inputmode: "decimal", kind: "percent", placeholder: "0.00", prefix: "percent" }) +
      [1, 2, 3].map(yearHtml).join("") +
      "</div></div>" +
      '<div class="' + GROUP + '">' + yesNo("advanceOrders", "Do you accept orders in advance?") +
      when("advanceOrders", "yes", '<p class="type-description text-tertiary">Indicate in % how much of your sales are delayed payments by these periods (estimated):</p>' +
        '<div class="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">' + delays + "</div>" + errorLine("ms-delay")) +
      "</div>" +
      textArea("purchaseProcess", "Briefly explain the purchase process", { helper: "Provide a short description of the purchase process your customer goes through, preferably 200-300 characters." }) +
      '<div class="' + GROUP + '">' + yesNo("subscription", "Do you accept subscription-based payments?") +
      when("subscription", "yes", selectField("subscriptionPeriod", "How often?", cfg.subscriptionPeriods, { placeholder: "Select period" })) + "</div>" +
      '<div class="' + GROUP + '">' + yesNo("termsPublic", "Are customer Terms & Conditions and any other policies (Shipping, Return, Cancellation policies) publicly available on your website?") +
      when("termsPublic", "yes", uploadRow("fin", "termsFile", "T&Cs and policies", "Regarding Shipping, Returns and Cancellations in a single or separate files.")) + "</div>" +
      // Fraud/Risk Monitoring, Previously terminated, FTC complaint: removed (Andrian 2026-12-07: no Figma frame has them).
      "</section>"
    );
  }

  function proofingHtml() {
    return (
      '<section aria-labelledby="ms-proofing-title" class="mt-8 flex flex-col gap-6">' +
      sectionHeader("ms-proofing-title", "Proofing Documents", "Upload all mandatory documents to complete this section.", true) +
      '<div class="flex flex-col divide-y divide-gray-200 dark:divide-white/10">' +
      cfg.proofingDocuments.map(function (d) {
        return '<div class="py-4 first:pt-0 last:pb-0">' + uploadRow("fin", "doc-" + d.id, d.name, d.description, { optional: d.optional }) + "</div>";
      }).join("") +
      "</div></section>"
    );
  }

  /* ---------- Financial: Authorized Signatory Attestation (D-4) ---------- */

  function radioCard(value, label, bodyHtml, disabled) {
    var att = S.fin.att || {};
    var checked = att.choice === value;
    return (
      '<div class="overflow-hidden rounded-lg border border-gray-200 bg-white dark:border-white/10 dark:bg-gray-900">' +
      '<label class="group/sig ' + RADIO_ROW + '">' +
      '<input type="radio" name="ms-signer" value="' + value + '" data-ms-signer' + (checked ? " checked" : "") + (disabled ? " disabled" : "") + ' class="' + RADIO + '">' +
      // Figma 30251:91306: the other (locked) choice reads gray; an accepted, locked "Yes" stays dark.
      '<span class="type-label text-default group-has-[input:disabled:not(:checked)]/sig:text-gray-500 dark:group-has-[input:disabled:not(:checked)]/sig:text-gray-400">' + esc(label) + "</span></label>" +
      (checked && bodyHtml ? '<div class="flex flex-col gap-4 border-t border-gray-200 p-4 dark:border-white/10">' + bodyHtml + "</div>" : "") +
      "</div>"
    );
  }

  function termsBodyHtml() {
    var att = S.fin.att || {};
    var reviewed = att.reviewed || {};
    var agreed = att.agreed || {};
    var accepted = !!att.accepted;
    var terms = recommended().terms;
    var rows = terms.map(function (t) {
      var cid = "ms-agree-" + t.id;
      var link = '<a href="' + esc(t.href) + '" target="_blank" rel="noopener noreferrer" data-ms-review="' + t.id + '" class="rounded-sm font-medium text-blue-600 hover:text-blue-700 ' + FOCUS + ' dark:text-blue-400 dark:hover:text-blue-300">' + esc(t.label) + '<span class="sr-only"> (opens in a new tab)</span></a>';
      var text = "Agree and consent to the " + link + " for " + esc(recommended().termsName || recommended().name) + "."; // Figma 30243 / 30251 still say BlueSnap
      var right = reviewed[t.id]
        ? '<input type="checkbox" id="' + cid + '" data-ms-agree="' + t.id + '"' + (agreed[t.id] ? " checked" : "") + (accepted ? " disabled" : "") + " />"
        : '<a href="' + esc(t.href) + '" target="_blank" rel="noopener noreferrer" data-ms-review="' + t.id + '" class="' + LINK + ' shrink-0 text-xs">Review<span class="sr-only"> the ' + esc(t.label) + " (opens in a new tab)</span></a>";
      return '<li class="flex items-center justify-between gap-3 px-3 py-2.5">' +
        // Figma 30251:62424: rows at 12px.
        (reviewed[t.id] ? '<label for="' + cid + '" class="type-caption text-secondary">' + text + "</label>" : '<p class="type-caption text-secondary">' + text + "</p>") +
        right + "</li>";
    }).join("");
    var allAgreed = terms.every(function (t) { return agreed[t.id]; });
    return (
      // Figma 30312:159020: once accepted only the two checked (disabled) rows stay.
      (accepted ? "" : '<p class="type-description text-tertiary">Please confirm that you consent to the terms and conditions by checking the boxes and signing below.</p>') +
      '<ul role="list" class="divide-y divide-gray-200 rounded-md border border-gray-200 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-white/5">' + rows + "</ul>" +
      (accepted ? "" :
        '<p class="flex gap-1.5 type-caption text-tertiary">' + ICON.info + "Must review Terms and Conditions and Privacy Policy before proceeding to the next step.</p>" +
        '<div class="flex justify-end border-t border-gray-200 pt-4 dark:border-white/10"><button type="button" data-ms-accept class="' + window.SEButton("primary", "sm") + '"' + (allAgreed ? "" : " disabled") + ">Accept Terms</button></div>")
    );
  }

  function attestationHtml() {
    var att = S.fin.att || {};
    var lockedYes = att.choice === "yes" && att.accepted;
    var lockedNo = att.choice === "no" && att.request;
    return (
      '<section aria-labelledby="ms-att-title" data-ms-attestation class="mt-8 flex flex-col gap-6">' +
      sectionHeader("ms-att-title", "Authorized Signatory Attestation", "By signing and consenting to this application, I authorize Transcard and its agents to investigate and access the business and credit information, as well as records of the company, for purposes related to payment initiation and integrated banking services.", true) +
      '<fieldset class="flex md:max-w-1/2 flex-col gap-2"><legend class="mb-2 type-label text-default">Are you authorized to sign?</legend>' +
      radioCard("yes", "Yes, I am authorized to sign", termsBodyHtml(), lockedNo || lockedYes) +
      radioCard("no", "No, send to an authorized signer", "", lockedYes) +
      errorLine("ms-att") + "</fieldset>" +
      (lockedNo
        // Figma 30251:91306: green-50 box with a green-300 border, outline check, dark title + gray text (2026-12-07 Andrian: copy = Figma).
        ? '<div role="status" class="-mt-4 flex md:max-w-1/2 gap-3 rounded-md border border-green-300 bg-green-50 p-4 dark:border-green-400/30 dark:bg-green-400/10">' + ICON.checkCircleOutline +
          '<div class="flex min-w-0 flex-col gap-1"><p class="type-label text-default">Request sent to an authorized signer</p>' +
          "<p class=\"type-body text-tertiary dark:text-gray-400\">The authorized signer will receive an email with a secure link to review and consent to this application. Once terms are reviewed and accepted, you'll be able to complete your application.</p></div></div>"
        : "") +
      "</section>"
    );
  }

  /* ---------- Financial: own processor (D-3 "use your own") ---------- */

  function ownHtml() {
    var v = S.fin.v;
    var accounts = bankAccounts();
    var bankOptions = accounts.map(function (a) {
      return '<el-option value="' + esc(a.id) + '" class="group/option block cursor-default border-b border-gray-200 px-4 py-3 select-none last:border-b-0 hover:bg-gray-50 focus:bg-gray-50 focus:outline-hidden aria-selected:bg-gray-50 dark:border-white/10 dark:hover:bg-white/5 dark:focus:bg-white/5 dark:aria-selected:bg-white/5">' +
        '<div class="flex items-start gap-3 in-[el-selectedcontent]:hidden">' + ICON.bank +
        '<span class="flex min-w-0 flex-col gap-1"><span class="truncate text-sm/5 font-semibold text-gray-900 dark:text-white">' + esc(a.name) + "</span>" +
        '<span class="text-sm/5 text-gray-500 dark:text-gray-400">' + esc(a.bank) + " ••••" + esc(a.last4) + "</span></span></div>" +
        '<span class="hidden min-w-0 items-center gap-2 in-[el-selectedcontent]:flex">' + ICON.bank + '<span class="truncate">' + esc(a.name) + " ••••" + esc(a.last4) + "</span></span>" +
        "</el-option>";
    }).join("");
    var bank = accounts.length
      ? '<div class="flex flex-col gap-1"><label for="ms-bankAccount" class="' + F().LABEL + '">Bank Account</label>' +
        '<el-select name="bankAccount" data-ms-field="bankAccount"' + (v.bankAccount ? ' value="' + esc(v.bankAccount) + '"' : "") + ' class="block">' +
        '<button type="button" id="ms-bankAccount" class="' + SELECT_TRIGGER + '"><el-selectedcontent class="col-start-1 row-start-1 flex min-w-0 items-center gap-2 pr-6 text-gray-900 dark:text-white">' +
        (v.bankAccount ? "" : '<span class="truncate text-gray-400 dark:text-gray-500">Select bank account</span>') + "</el-selectedcontent>" + ICON.selector + "</button>" +
        '<el-options anchor="bottom start" popover class="' + OPTIONS.replace("py-1 ", "") + '">' + bankOptions + "</el-options></el-select></div>"
      : "";
    // Figma 28598:34803: no Connectors bank → the "existing" card is disabled and this line sits under it.
    var noBanks = accounts.length ? "" :
      '<p class="type-description text-tertiary">You don\'t have any bank account connectors set up.<br>Start adding one by clicking <button type="button" data-ms-connect class="' + LINK + ' text-sm">Connect ' + ICON.arrowRight + "</button></p>";
    var settlementEditable = false; // Edit opens the processor change (confirmSwitch), the field is never typed in
    return (
      '<section aria-labelledby="ms-own-processing-title" class="flex flex-col gap-6">' +
      sectionHeader("ms-own-processing-title", "Processing Information", "In order to process payments we need to make sure we understand your business activity.") +
      // Figma 28597:86859 draws an (i) on these labels with lorem ipsum: the tooltip copy is ours, TODO(confirm) with Andrian.
      '<div class="' + GRID2 + '">' +
      textField("ownMcc", "MCC Code", { inputmode: "numeric", kind: "int", placeholder: "4215", tip: "The Merchant Category Code your payments processor assigned to this account." }) +
      '<div class="flex min-w-0 flex-col gap-1">' + labelRow("ms-settlementPlatform", "Settlement Platform") +
      '<div class="flex">' +
      '<input id="ms-settlementPlatform" name="settlementPlatform" data-ms-field="settlementPlatform" type="text" autocomplete="off" value="' + esc(processorName()) + '"' +
      (settlementEditable ? "" : " disabled") + ' class="' + F().INPUT + ' rounded-r-none">' +
      '<button type="button" data-ms-settlement-edit' + (settlementEditable ? " hidden" : "") + ' class="-ml-px inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-r-md bg-white px-3 type-button text-gray-900 inset-ring inset-ring-gray-300 hover:bg-gray-50 ' + FOCUS + ' disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white/10 dark:text-white dark:inset-ring-white/10 dark:hover:bg-white/20">' +
      ICON.pencilFigma + 'Edit<span class="sr-only"> Settlement Platform</span></button>' +
      "</div></div>" +
      textField("ownMaxMonthly", "The Maximum Monthly Amount", { inputmode: "decimal", kind: "money", placeholder: "10500.00", tip: "The highest amount you expect to process in one month." }) +
      textField("ownMerchantNumber", "Merchant Number", { inputmode: "numeric", placeholder: "4215", tip: "The merchant ID your payments processor gave you." }) +
      textField("ownAccountNumber", "Account Number", { inputmode: "numeric", tip: "Your merchant account number at the payments processor." }) +
      textField("ownSortCode", "Sort Code", { tip: "The sort code of the account, if your processor uses one." }) +
      textField("ownDescription", "Processor Description", { placeholder: "Vantiv Processor", tip: "A short name for this processor in your account." }) +
      toggleRow("duplicateChecking", "Duplicate Checking", "Valid values: true or false. Duplicate checking prevents the merchant from running the same transaction twice within a period of time. The amount of time is controlled by the duplicate_checking_seconds field.") +
      textField("duplicateSeconds", "Duplicate Check Time (in seconds)", { inputmode: "numeric", kind: "int", placeholder: "900", tip: "How long the same transaction counts as a duplicate." }) +
      selectField("ownIndustry", "Default Industry Classification", cfg.industryClassifications, { placeholder: "" }) +
      toggleRow("duplicateOverride", "Duplicate Checking Override", "Valid values: true or false. If set to true, the merchant can choose to ignore the duplicate check on a per-transaction basis using a checkbox in the Virtual Terminal or an API parameter.") +
      "</div></section>" +
      '<section aria-labelledby="ms-msd-title" class="mt-8 flex flex-col gap-6">' +
      sectionHeader("ms-msd-title", "Merchant Service Details", "This will be used to contact you and notify of onboarding progress, approval or request for additional requirements, if necessary.", true) +
      '<div class="grid grid-cols-1 gap-6 md:grid-cols-2 md:gap-9">' +
      '<div class="flex flex-col gap-1"><h3 class="' + SECTION_TITLE + '">Contact Information</h3><p class="type-description text-tertiary">Primary contact person for your merchant service account.</p></div>' +
      '<div class="flex flex-col gap-5"><div class="grid grid-cols-1 gap-4 sm:grid-cols-2">' +
      textField("contactFirst", "First name", { autocomplete: "given-name" }) + textField("contactLast", "Last Name", { autocomplete: "family-name" }) + "</div>" +
      textField("contactPhone", "Merchant Services Point of Contact Phone Number", { type: "tel", autocomplete: "tel", placeholder: "000-00-00000", prefix: "phone" }) +
      textField("contactEmail", "Merchant Services Point of Contact Email Address", { type: "email", autocomplete: "email", placeholder: "example@mail.com", prefix: "envelope" }) +
      "</div></div></section>" +
      '<section aria-labelledby="ms-payment-title" class="grid grid-cols-1 gap-6 border-t border-gray-200 pt-6 md:grid-cols-2 md:gap-9 dark:border-white/10">' +
      '<div class="flex flex-col gap-1"><h2 id="ms-payment-title" class="' + SECTION_TITLE + '">Payment Details</h2><p class="type-description text-tertiary">Payment details related to your account, including fee details and features such as capturing more than was pre-authorized and allowing payment facilitator fields</p></div>' +
      '<div class="flex flex-col gap-4">' +
      '<fieldset class="flex flex-col gap-2"><legend class="mb-2 type-label text-default">Account type</legend>' +
      accountTypeCard("existing", "Use one of existing bank accounts as a settlement account for merchant services.", bank, !accounts.length) + noBanks +
      accountTypeCard("new", "Set up new settlement account for merchant services.", textField("abaNumber", "ABA Number / Routing Number", { inputmode: "numeric", kind: "int", maxlength: 9 })) +
      errorLine("ms-accountType") + "</fieldset>" +
      toggleRow("captureMore", "Capture more than was Pre-Authorized", "Allows capturing an amount greater than the initial pre-authorized payment.", true) +
      "</div></section>" +
      '<div class="border-t border-gray-200 pt-6 dark:border-white/10">' +
      // Figma reuses the T&Cs description here ("Regarding Shipping, Returns…"): kept as drawn, TODO(confirm).
      uploadRow("fin", "varSheet", "VAR Sheet", "Regarding Shipping, Returns and Cancellations in a single or separate files.", { attach: true }) +
      "</div>"
    );
  }

  // Figma 28598:173416: gray-50 cards without a border; the chosen card opens its field inside (no rule).
  function accountTypeCard(value, label, bodyHtml, disabled) {
    var checked = !disabled && S.fin.v.accountType === value;
    return (
      '<div class="rounded-lg bg-gray-50 dark:bg-white/5">' +
      '<label class="group/acct flex cursor-pointer items-center gap-3 px-4 py-3 has-disabled:cursor-not-allowed">' +
      '<input type="radio" name="ms-accountType" value="' + value + '" data-ms-field="accountType"' + (checked ? " checked" : "") + (disabled ? " disabled" : "") + ' class="' + RADIO + '">' +
      '<span class="type-label text-default group-has-disabled/acct:text-gray-500 dark:group-has-disabled/acct:text-gray-400">' + esc(label) + "</span></label>" +
      (bodyHtml ? '<div data-ms-when="accountType:' + value + '"' + (checked ? "" : " hidden") + ' class="flex flex-col gap-4 px-4 pb-4">' + bodyHtml + "</div>" : "") +
      "</div>"
    );
  }

  // Settlement accounts = the banks added in Connectors (like Configuration, Andrian 2026-12-03: no demo fallback).
  function bankAccounts() {
    var c = read(SE.storageKey("connectors"));
    var names = {};
    ((banksData && banksData.banks) || []).forEach(function (b) { names[b.id === "jackhenry" ? "keybank" : b.id] = b.name; });
    return ((c && c.banks) || []).map(function (b) {
      var digits = String(b.account || "").replace(/\D/g, "");
      return { id: b.id, name: b.name || b.holder || "Bank account", bank: names[b.bankId === "jackhenry" ? "keybank" : b.bankId] || "Bank", last4: digits.slice(-4) };
    });
  }

  /* ---------- Financial: render ---------- */

  function finHtml() {
    var parts = [businessInfoHtml()];
    if (S.fin.selecting) {
      parts.push('<div class="border-t border-gray-200 dark:border-white/10"></div>', selectorHtml());
    } else {
      parts.push(processorBoxHtml());
      if (isOwn()) parts.push(ownHtml());
      else parts.push(processingHtml(), transactionalHtml(), proofingHtml(), attestationHtml());
    }
    return '<div data-ms-root="fin" class="flex flex-col gap-8">' + parts.join("") + "</div>";
  }

  var rendering = false;
  function renderFin(focusSelector) {
    var root = roots.fin;
    // Replacing the markup blurs a focused field, which can fire `change` and ask for another render.
    if (!root || !root.isConnected || rendering) return;
    rendering = true;
    destroyUploads("fin");
    var active = document.activeElement && root.contains(document.activeElement) ? document.activeElement.id : null;
    root.innerHTML = finHtml();
    mountUploads("fin", root);
    bindSelects(root);
    var target = focusSelector ? root.querySelector(focusSelector) : active ? document.getElementById(active) : null;
    rendering = false;
    if (finTried) renderFinErrors();
    else syncMax(root);
    if (target) target.focus({ preventScroll: !focusSelector });
  }

  function renderAttestation() {
    var root = roots.fin;
    var section = root && root.querySelector("[data-ms-attestation]");
    if (!section) return;
    var wrap = document.createElement("div");
    wrap.innerHTML = attestationHtml();
    section.replaceWith(wrap.firstElementChild);
  }

  /* ---------- Business Plan ---------- */

  // Figma "Get Started Now" (4991:343061, 13): an 80px primary block button (no SEButton size that tall): SEButton primary
  // colours + states, 24px padding, 18/24 semibold, label left / chevron right.
  var BTN_BIG =
    "inline-flex h-20 w-full shrink-0 cursor-pointer items-center justify-between gap-4 rounded-lg bg-blue-600 p-6 text-lg/6 font-semibold text-white shadow-xs transition-colors " +
    "hover:bg-blue-700 active:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-blue-600 " + FOCUS +
    " dark:bg-blue-500 dark:shadow-none dark:hover:bg-blue-400 dark:active:bg-blue-600 dark:disabled:hover:bg-blue-500";

  // Figma SE (In Progress) 4991:343061 frames 13 / 13.1 / 13.9: attach row in a gray box (no amber alert), help card with the
  // big Get Started Now button that opens the Business Plan Creation wizard (business-plan-wizard.js, loaded on demand).
  function bpHtml() {
    var bp = cfg.businessPlan;
    return (
      '<div data-ms-root="bp" class="flex flex-col gap-5">' +
      // Attach mode draws its own red description + zone on error; the extra message line is not in Figma 13.9 (kept for SR).
      '<div class="rounded-lg bg-gray-50 p-4 sm:p-6 dark:bg-white/5 [&_[data-fu-error]]:sr-only">' + uploadRow("bp", "businessPlan", "Business Plan", bp.attachText, { attach: true }) + "</div>" +
      '<div class="flex flex-col gap-4 rounded-lg bg-gray-50 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-8 sm:p-6 dark:bg-white/5">' +
      '<div class="flex min-w-0 flex-col gap-1"><h2 class="type-label-large text-default">Need help with your business plan?</h2>' +
      '<p class="type-description text-tertiary">Answer some simple questions to create a lean business plan</p></div>' +
      '<button type="button" data-ms-bp-start' + (SE.isReadOnly(BP) ? " disabled" : "") + ' class="' + BTN_BIG + ' sm:w-78">Get Started Now' + ICON.chevronRight + "</button>" +
      "</div></div>"
    );
  }

  var BP_WIZARD = "../../scripts/smart-enroll/business-plan-wizard.js?v=20261208pr1";
  var bpWizardLoading = null;

  function loadBpWizard() {
    if (window.SEBusinessPlanWizard) return Promise.resolve();
    if (!bpWizardLoading) {
      bpWizardLoading = new Promise(function (resolve, reject) {
        var s = document.createElement("script");
        s.src = BP_WIZARD;
        s.onload = resolve;
        s.onerror = function () { bpWizardLoading = null; reject(new Error("business-plan-wizard.js")); };
        document.head.appendChild(s);
      });
    }
    return bpWizardLoading;
  }

  /** Owners for the wizard's "Current ownership structure" (Ownership tab storage). */
  function bpOwners() {
    var own = read(SE.storageKey("ownership")) || {};
    return (own.owners || []).map(function (x) {
      var name = x.type === "legal" || x.legalName && !x.firstName ? x.legalName : [x.firstName, x.lastName].filter(Boolean).join(" ");
      return { name: name || "", share: x.share };
    }).filter(function (x) { return x.name; });
  }

  /** Get Started Now (or the ?bp= demo): open the wizard over the tab. demo = { at, sub }. */
  function openBpWizard(demo) {
    if (SE.isReadOnly(BP)) return;
    loadBpWizard().then(function () {
      if (!S.bp.wizard) S.bp.wizard = {};
      var b = SE.getBusiness() || {};
      window.SEBusinessPlanWizard.open({
        state: S.bp.wizard,
        save: function () { save("bp"); },
        cfg: cfg.businessPlan.wizard,
        business: b.dbaName || b.legalName || "",
        owners: bpOwners,
        ui: { SELECT_TRIGGER: SELECT_TRIGGER, OPTIONS: OPTIONS, OPTION: OPTION, TOGGLE: TOGGLE, BTN_BIG: BTN_BIG, ICON: ICON },
        at: demo ? demo.at : null,
        sub: demo ? demo.sub : null,
        // Done + "Add this business plan to my data profile": the plan becomes the tab's Business Plan file.
        onCreate: function (file) {
          var d = new Date();
          var date = ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2) + "-" + d.getFullYear(); // FileUpload today()
          S.bp.files.businessPlan = [{ name: file.name, size: file.size, type: file.type, date: date }];
          save("bp");
          renderBp();
          pushProgress();
          toast("Business plan added to your profile.", "success");
        },
        onClose: function () {
          var btn = roots.bp && roots.bp.querySelector("[data-ms-bp-start]");
          if (btn && !document.querySelector("[data-ob-modal-dialog]")) btn.focus();
        },
      });
    }).catch(function (err) {
      console.error("SMART Enroll Business Plan: could not load the wizard", err);
    });
  }

  // Demo / verifier states: ?bp=start|1…5|done|error|owner|owner-error|role|role-error|edit-owner|edit-role|expenses
  // (Figma 13.2 … 13.10, 13.3.1 … 13.4.1). Seeds the Figma sample answers.
  var bpDemoDone = false;
  function bpDemo() {
    if (bpDemoDone) return;
    bpDemoDone = true;
    var v = new URLSearchParams(location.search).get("bp");
    if (!v) return;
    var map = { start: [0], done: [6], error: ["error"], owner: [1, "owner"], "owner-error": [1, "owner-error"], role: [1, "role"],
      "role-error": [1, "role-error"], "edit-owner": [1, "edit-owner"], "edit-role": [1, "edit-role"], expenses: [2, "edit-expense"] };
    var m = map[v] || (/^[1-5]$/.test(v) ? [Number(v)] : null);
    if (m) openBpWizard({ at: m[0], sub: m[1] || null });
  }

  /* ---------- Business Plan scenarios (shell "Business Plan scenario" panel, ?bplan=<file>.<creator>.<check>.<view>; 2026-12-15) ---------- */

  // Prototype states, not drawn in Figma: every label is TODO(confirm). The tab's only required answer is the Business Plan
  // file; "Get Started Now" opens the creator wizard, whose answers + step are kept in the tab storage (it resumes there).
  // File: Empty | Attached. Plan creator: Not started (no answers) | In progress (Figma sample answers, open at Step 3 of 5) |
  // Done (open on the Done screen). Validation: None | Errors ("Business Plan is required.", the tab's show-missing message,
  // + the shell's amber "!"). View: Edit | Read-only (Pending Approval, as after submit). Upper sections win: an attached
  // plan has nothing missing; read-only needs the plan attached and the creator closed (Get Started Now is disabled there).
  var BP_SCENARIOS = [
    { key: "empty", group: "File", label: "Empty" }, // TODO(confirm) label
    { key: "attached", group: "File", label: "Attached" }, // TODO(confirm) label
    { key: "notstarted", group: "Creator", label: "Not started" }, // TODO(confirm) label
    { key: "progress", group: "Creator", label: "In progress", short: "Step 3" }, // TODO(confirm) label
    { key: "done", group: "Creator", label: "Done" }, // TODO(confirm) label
    { key: "ok", group: "Validation", label: "None" }, // TODO(confirm) label
    { key: "errors", group: "Validation", label: "Errors" }, // TODO(confirm) label
    { key: "edit", group: "View", label: "Edit" }, // TODO(confirm) label
    { key: "ro", group: "View", label: "Read-only" }, // TODO(confirm) label
    // Added after submit (Andrian 2026-12-24, per tab): New = dot + empty, Incomplete = amber "!" (left without the file),
    // Filled = attached + green check; Pending Approval with the Merchant Services "added after submit" mark (shell).
    { key: "late-new", group: "Late", label: "New" },
    { key: "late-left", group: "Late", label: "Incomplete" },
    { key: "late-filled", group: "Late", label: "Filled" },
  ];
  var BP_DEMO_FILE = { name: "Business plan.pdf", size: 318464, type: "PDF" }; // TODO(confirm) sample file
  var BP_CREATOR_AT = { progress: 3, done: 6 }; // wizard step the preset opens at (0 intro … 5, 6 Done)
  var bpScn = { fx: null };

  function bpSpecOf(key) {
    if (!key) return null;
    var parts = String(key).split(".");
    var g = {};
    for (var i = 0; i < parts.length; i++) {
      var q = BP_SCENARIOS.filter(function (x) { return x.key === parts[i]; })[0];
      if (!q || g[q.group]) return null;
      g[q.group] = q.key;
    }
    return bpFix({ file: g.File || "empty", creator: g.Creator || "notstarted", check: g.Validation || "ok", view: g.View || "edit", late: g.Late ? g.Late.slice(5) : null });
  }
  function bpFix(sp) {
    // Added after submit decides the file (New / Incomplete: none, Filled: attached); a new tab is editable.
    if (sp.late) { sp.file = sp.late === "filled" ? "attached" : "empty"; sp.view = "edit"; }
    if (sp.file === "attached") sp.check = "ok";
    if (sp.file !== "attached" || sp.creator !== "notstarted" || sp.check === "errors") sp.view = "edit";
    return sp;
  }
  function bpKeyOf(sp) {
    return sp ? [sp.file, sp.creator, sp.check, sp.view].concat(sp.late ? ["late-" + sp.late] : []).join(".") : null;
  }
  function bpUrlKey() {
    return bpKeyOf(bpSpecOf(new URLSearchParams(window.location.search).get("bplan")));
  }

  /** Writes the preset of ?bplan= over the tab (after restore / seedDemo); the creator / errors show on the first render. */
  function applyBpScenario() {
    var sp = bpSpecOf(new URLSearchParams(window.location.search).get("bplan"));
    if (!sp || !SE.hasAddon(ADDON)) return;
    S.bp = blankBp(); // no wizard answers: Not started (In progress / Done get the sample answers when the wizard opens)
    if (sp.file === "attached") S.bp.files.businessPlan = [Object.assign({}, BP_DEMO_FILE)];
    save("bp");
    bpScn.fx = { at: BP_CREATOR_AT[sp.creator], errors: sp.check === "errors" };
  }

  /** After the first render: the errors under the upload, the creator open at its step (not in read-only). */
  function runBpScenarioFx() {
    var fx = bpScn.fx;
    bpScn.fx = null;
    if (!fx) return;
    if (fx.errors && !SE.isReadOnly(BP)) {
      var up = uploads.bp.businessPlan;
      if (up && up.setError) up.setError("Business Plan is required.");
    }
    if (fx.at != null && !new URLSearchParams(window.location.search).has("bp")) openBpWizard({ at: fx.at, sub: null });
  }

  window.SmartEnrollBusinessPlan = window.SmartEnrollBusinessPlan || {};
  window.SmartEnrollBusinessPlan.demo = {
    /** [{ key, group, label, short? }]: group File | Creator | Validation | View, in panel order (short = phone label). */
    scenarios: BP_SCENARIOS.map(function (q) { return Object.assign({}, q); }),
    /** Normalised "<file>.<creator>.<check>.<view>" of ?bplan= on this load, null = the user's own data. */
    demoKey: bpUrlKey,
    /** Spec { file, creator, check, view } of a key (coerced), null when unknown; specKey(spec) → the normalised key. */
    spec: bpSpecOf,
    specKey: function (sp) { return bpKeyOf(bpFix(Object.assign({}, sp))); },
  };

  function renderBp() {
    var root = roots.bp;
    if (!root || !root.isConnected) return;
    destroyUploads("bp");
    root.innerHTML = bpHtml();
    mountUploads("bp", root);
  }

  /* ---------- uploads (T1 File Upload) ---------- */

  function destroyUploads(which) {
    Object.keys(uploads[which]).forEach(function (k) { uploads[which][k].destroy(); });
    uploads[which] = {};
  }

  function mountUploads(which, root) {
    if (!window.FileUpload) return;
    var up = cfg.upload;
    root.querySelectorAll("[data-ms-upload]").forEach(function (el) {
      var key = el.getAttribute("data-ms-upload");
      uploads[which][key] = window.FileUpload.mount(el, {
        id: "ms-up-" + key,
        name: key,
        label: el.getAttribute("data-ms-upload-label"),
        accept: up.accept, // Business Plan too (Figma 13: the shared File Upload hint)
        acceptLabel: up.acceptLabel,
        maxSizeMb: up.maxSizeMb,
        // Several files: Business or Service License and the Transactional data file (Andrian 2026-12-07, Figma 28596:58389).
        multiple: el.hasAttribute("data-ms-multiple"),
        addAnother: el.hasAttribute("data-ms-add-another"),
        disabled: SE.isReadOnly(which === "bp" ? BP : FIN),
        finishOnDestroy: true, // a re-render mid-upload (years toggle, processor switch...) keeps the file
        files: (S[which].files || {})[key] || [],
        // Financial Done row = document title + "file • size • Uploaded Date" (Andrian 2026-12-07 keeps the shared row; Figma
        // 28596:58389 repeats the description instead); attach mode = VAR Sheet.
        title: el.hasAttribute("data-ms-upload-text") || el.hasAttribute("data-ms-add-another") ? el.getAttribute("data-ms-upload-label") : undefined,
        attach: el.hasAttribute("data-ms-attach") ? { title: "Attach the " + el.getAttribute("data-ms-upload-label"), text: el.getAttribute("data-ms-upload-text") } : undefined,
        onChange: function (files) {
          if (discarding) return; // add-on removed mid-upload: nothing to keep
          S[which].files[key] = files;
          save(which);
          var row = el.closest("[data-ms-up-row]");
          if (row) row.toggleAttribute("data-filled", files.length > 0);
          pushProgress();
        },
      });
    });
  }

  /* ---------- events ---------- */

  function applyWhen(root) {
    root.querySelectorAll("[data-ms-when]").forEach(function (el) {
      var parts = el.getAttribute("data-ms-when").split(":");
      var x = S.fin.v[parts[0]];
      el.hidden = parts[1].split("|").indexOf(String(x)) === -1;
    });
  }

  // Amount / count fields format live with the shared SmartEnroll.ui.liveNumber (thousands separators, 2 decimals for money,
  // caret kept; Andrian 2026-12-08) and are stored plain (no commas). "int" (MCC, ABA, seconds) stays digits only.
  var NUM_KINDS = { money: { decimals: 2 }, count: { decimals: 0 } };

  function clean(kind, raw) {
    var s = String(raw);
    if (kind === "int" || kind === "count") return s.replace(/[^\d]/g, "");
    if (kind === "date") {
      var d = s.replace(/\D/g, "").slice(0, 8);
      return d.length > 4 ? d.slice(0, 2) + "-" + d.slice(2, 4) + "-" + d.slice(4) : d.length > 2 ? d.slice(0, 2) + "-" + d.slice(2) : d;
    }
    if (kind === "money" || kind === "percent") {
      s = s.replace(/[^\d.]/g, "");
      var i = s.indexOf(".");
      if (i !== -1) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, "");
      if (kind === "percent" && i !== -1) s = s.slice(0, i + 3); // 2 decimals at most
      return s;
    }
    return s;
  }

  function formatOnBlur(input) {
    var kind = input.getAttribute("data-ms-kind");
    var raw = input.value.replace(/,/g, "");
    if (!raw || isNaN(Number(raw))) return;
    var n = Number(raw);
    if (kind === "percent") input.value = String(Math.min(100, n));
    if (NUM_KINDS[kind]) input.value = SE.ui.formatNumber(raw, NUM_KINDS[kind].decimals);
  }

  function curCode() { return String(val("currency") || "USD"); }

  function setField(name, value, root) {
    S.fin.v[name] = value;
    save("fin");
    if (name === "currency") document.querySelectorAll("[data-ms-cur]").forEach(function (el) { el.textContent = curCode(); });
    if (root) applyWhen(root);
    pushProgress();
  }

  /** Date fields: SEDatePicker like the Ownership Date of Birth. Field + button + calendar are one unit: the date is
   *  checked once focus has left all three and the calendar is closed (no error while picking). */
  function bindDates(root) {
    if (!window.SEDatePicker) return;
    root.querySelectorAll('input[data-ms-kind="date"]').forEach(function (input) {
      if (input._sedp) return;
      var today = new Date();
      var future = input.hasAttribute("data-ms-future");
      // Expected certification date lies ahead: allow 10 years on, open on this month (opt-in `start`).
      window.SEDatePicker.attach(input, future
        ? { max: new Date(today.getFullYear() + 10, 11, 31), start: new Date(today.getFullYear(), today.getMonth(), 1), button: input.parentElement.querySelector("[data-ms-cal]") }
        : { button: input.parentElement.querySelector("[data-ms-cal]") });
      var unit = input.parentElement;
      var leave = function () {
        setTimeout(function () {
          if ((input._sedp && input._sedp.matches(":popover-open")) || unit.contains(document.activeElement)) return;
          checkDate(input);
        }, 0);
      };
      unit.addEventListener("focusout", function (e) { if (!unit.contains(e.relatedTarget)) leave(); });
      if (input._sedp) input._sedp.addEventListener("toggle", function (e) { if (e.newState === "closed") leave(); });
    });
  }

  function bindSelects(root) {
    bindCombos(root);
    bindDates(root);
    // el-select fires `change` on the element itself; listen per element (bubbling is not guaranteed).
    root.querySelectorAll("el-select[data-ms-field]").forEach(function (sel) {
      sel.addEventListener("change", function () {
        setField(sel.getAttribute("data-ms-field"), sel.value, root);
      });
    });
    var search = root.querySelector("#ms-processor-search");
    if (search) {
      var pick = function () {
        var name = search.value.trim();
        if (!S.fin.selecting || rendering || cfg.processors.own.indexOf(name) === -1 || S.fin.pending === name) return;
        S.fin.pending = name;
        save("fin");
        renderFin("#ms-processor-search");
      };
      search.addEventListener("change", pick);
      search.addEventListener("input", function () {
        if (cfg.processors.own.indexOf(search.value) !== -1) { setTimeout(pick, 0); return; }
        // Typing past a picked processor drops it: the "›" button goes and the search icon comes back.
        if (S.fin.pending) {
          delete S.fin.pending;
          save("fin");
          var go = root.querySelector("[data-ms-pick-own]");
          if (go) go.remove();
          var icon = search.parentNode.querySelector("span.pointer-events-none");
          if (icon) icon.innerHTML = ICON.search;
        }
      });
    }
  }

  function bindFin(root) {
    root.addEventListener("input", function (e) {
      var t = e.target;
      var name = t.getAttribute && t.getAttribute("data-ms-field");
      if (!name || t.type === "radio" || t.type === "checkbox") return;
      var kind = t.getAttribute("data-ms-kind");
      if (NUM_KINDS[kind]) {
        SE.ui.liveNumber(t, NUM_KINDS[kind]);
        setField(name, SE.ui.plainNumber(t.value), null);
        return;
      }
      if (kind) {
        var cleaned = clean(kind, t.value);
        if (cleaned !== t.value.replace(/,/g, "")) t.value = cleaned;
      }
      if (kind === "percent") {
        // Over 100 → 100 + "Maximum is 100%." under this field; the next edit to ≤ 100 clears it.
        if (Number(t.value) > 100) { t.value = "100"; overMax[name] = true; }
        else delete overMax[name];
      }
      if (t.id === "ms-contactEmail" && t.getAttribute("aria-invalid") === "true") checkEmail(t);
      if (kind === "date" && t.getAttribute("aria-invalid") === "true") checkDate(t);
      setField(name, t.value, null);
      if (kind === "percent" && !finTried) syncMax(root);
    });
    root.addEventListener("change", function (e) {
      var t = e.target;
      if (t.matches && t.matches("[data-ms-signer]")) { onSignerChoice(t.value); return; }
      if (t.matches && t.matches("[data-ms-agree]")) {
        var att = S.fin.att;
        att.agreed = att.agreed || {};
        att.agreed[t.getAttribute("data-ms-agree")] = t.checked;
        save("fin");
        var btn = root.querySelector("[data-ms-accept]");
        if (btn) btn.disabled = !recommended().terms.every(function (x) { return att.agreed[x.id]; });
        return;
      }
      var name = t.getAttribute && t.getAttribute("data-ms-field");
      if (!name || t.tagName === "EL-SELECT") return;
      if (t.type === "checkbox") {
        setField(name, t.checked, root);
        if (name.indexOf("card_") === 0) { cardsTouched = true; syncCards(root); }
      }
      else if (t.type === "radio") {
        setField(name, t.value, root);
        if (name === "yearStart") renderFin();
      } else if (t.tagName === "INPUT" || t.tagName === "TEXTAREA") {
        if (t.getAttribute("data-ms-kind")) {
          formatOnBlur(t);
          S.fin.v[name] = NUM_KINDS[t.getAttribute("data-ms-kind")] ? SE.ui.plainNumber(t.value) : t.value;
          save("fin");
        }
      }
    });
    root.addEventListener("focusout", function (e) {
      if (e.target.id === "ms-contactEmail") checkEmail(e.target);
    });
    root.addEventListener("click", function (e) {
      var t = e.target;
      if (!t.closest) return;
      var el;
      if (t.closest("[data-ms-change]")) { confirmSwitch(null, t.closest("[data-ms-change]")); return; }
      if (t.closest("[data-ms-try-recommended]")) { confirmSwitch("bluesnap", t.closest("[data-ms-try-recommended]")); return; }
      if (t.closest("[data-ms-pick-recommended]")) { chooseProcessor("bluesnap"); return; }
      if (t.closest("[data-ms-pick-own]")) { chooseProcessor(S.fin.pending); return; }
      if (t.closest("[data-ms-years]")) {
        yearsClosed = !yearsClosed;
        renderFin("[data-ms-years]");
        return;
      }
      if (t.closest("[data-ms-pci-certify]")) { toast("Coming soon.", "info"); return; }
      if ((el = t.closest("[data-ms-year]"))) {
        var y = Number(el.getAttribute("data-ms-year"));
        openYears[y] = !openYears[y];
        renderFin('[data-ms-year="' + y + '"]');
        return;
      }
      if ((el = t.closest("[data-ms-review]"))) {
        // The link opens the document in a new tab (default action); mark it reviewed so its checkbox appears.
        var id = el.getAttribute("data-ms-review");
        var att = S.fin.att;
        if (SE.isReadOnly()) return;
        att.reviewed = att.reviewed || {};
        if (!att.reviewed[id]) {
          att.reviewed[id] = true;
          save("fin");
          setTimeout(function () {
            renderAttestation();
            var box = document.getElementById("ms-agree-" + id);
            if (box) box.focus();
          }, 0);
        }
        return;
      }
      if ((el = t.closest("[data-ms-accept]"))) { if (!el.hasAttribute("data-busy")) acceptTerms(); return; }
      // Settlement Platform "Edit" = the processor "Change" (Andrian 2026-12-07): discard warning, then the picker.
      if (t.closest("[data-ms-settlement-edit]")) { confirmSwitch(null, t.closest("[data-ms-settlement-edit]")); return; }
      if (t.closest("[data-ms-connect]")) { SE.goToTab("connectors"); return; }
    });
  }

  function checkDate(input) {
    var v = input.value.trim();
    var m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(v);
    var d = m && new Date(+m[3], +m[1] - 1, +m[2]);
    var real = !!m && d.getMonth() === +m[1] - 1 && d.getDate() === +m[2] && +m[3] > 1900;
    var past = input.id !== "ms-incorporationDate" || (real && d < new Date());
    var msg = v && !(real && past) ? "Enter a valid date (MM-DD-YYYY)." : ""; // TODO(confirm): copy
    F().setError(input, !!msg, document.getElementById(input.id + "-error"), msg);
    return !msg;
  }

  function checkEmail(input) {
    var v = input.value.trim();
    var msg = v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "Enter a valid email address" : "";
    F().setError(input, !!msg, document.getElementById(input.id + "-error"), msg);
    return !msg;
  }

  /* ---------- processor switch (D-3) ---------- */

  /** The Financial form sits in the Submit dialog (Step 2 lends the tab body): its own dialogs stack over Submit. */
  function inSubmit() {
    return !!(roots.fin && roots.fin.closest("[data-ob-modal]"));
  }

  function confirmSwitch(target, trigger) {
    if (!window.OBModal) { switchProcessor(target); return; }
    if (trigger) trigger.focus();
    window.OBModal.open(
      '<div class="flex flex-col items-center gap-6 px-6 pb-6">' +
      '<span class="inline-flex size-11 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-500/10">' + ICON.warning + "</span>" +
      '<div class="flex w-full flex-col gap-2 text-center">' +
      '<h2 id="ms-discard-title" class="type-title-modal text-default">Information will be discarded</h2>' +
      '<p class="type-description text-tertiary">Changing payment processor will discard all information from Merchant Service tab! Are you sure you want to do this?</p>' +
      "</div></div>",
      "ms-discard-title",
      {
        stack: inSubmit(), // the form lent to Submit Step 2: confirm over Submit, not instead
        footer:
          '<div class="flex flex-col gap-4 px-6 pb-6">' +
          '<button type="button" data-ms-discard-confirm class="' + BTN_PRIMARY_XL + ' w-full">Change</button>' +
          '<button type="button" data-ob-modal-close class="' + BTN_SECONDARY_XL + '">Cancel</button>' +
          "</div>",
      }
    );
    var btn = document.querySelector("[data-ms-discard-confirm]");
    if (btn) {
      btn.addEventListener("click", function () {
        window.OBModal.close();
        switchProcessor(target);
      });
    }
  }

  /** Discards the Financial tab (D-3) and shows the picker, or goes straight to `target`. */
  function switchProcessor(target) {
    discarding = true; // uploads still running belong to the discarded form
    destroyUploads("fin");
    discarding = false;
    S.fin = blankFin();
    openYears = { 1: true, 2: false, 3: false };
    if (target) { S.fin.processor = target; S.fin.selecting = false; }
    save("fin");
    renderFin(target ? "[data-ms-change]" : "#ms-processor-search");
    pushProgress();
  }

  function chooseProcessor(name) {
    if (!name) return;
    S.fin.selecting = false;
    delete S.fin.pending;
    S.fin.processor = name;
    save("fin");
    renderFin("[data-ms-change]");
    pushProgress();
  }

  /* ---------- attestation (D-4) ---------- */

  function onSignerChoice(value) {
    var att = S.fin.att;
    if (value === "yes") {
      att.choice = "yes";
      save("fin");
      renderAttestation();
      var r = roots.fin.querySelector('[data-ms-signer][value="yes"]');
      if (r) r.focus();
      pushProgress();
      return;
    }
    openSignerModal();
  }

  function acceptTerms() {
    var att = S.fin.att;
    var btn = roots.fin.querySelector("[data-ms-accept]");
    // Figma 30312:161034: spinner in Accept Terms, "No" disabled while it runs.
    if (btn && !btn.hasAttribute("data-busy")) {
      btn.setAttribute("data-busy", "");
      btn.setAttribute("aria-disabled", "true");
      btn.innerHTML = ICON.spinner + "Accept Terms";
      var no = roots.fin.querySelector('[data-ms-signer][value="no"]');
      if (no) no.disabled = true;
      roots.fin.querySelectorAll("[data-ms-agree]").forEach(function (c) { c.disabled = true; });
      setTimeout(acceptTerms, 900);
      return;
    }
    var a = (base && base.applicant) || {};
    // Stored with timestamp and signer name (Figma comment); not shown on screen (not drawn).
    att.accepted = { at: new Date().toISOString(), by: [a.firstName, a.lastName].filter(Boolean).join(" ") };
    save("fin");
    renderAttestation();
    var r = roots.fin.querySelector('[data-ms-signer][value="yes"]');
    if (r) r.focus();
    pushProgress();
  }

  function signerField(id, label, type, autocomplete, placeholder) {
    return (
      '<div class="flex flex-col gap-1">' +
      '<label for="' + id + '" class="' + F().LABEL + '">' + label + "</label>" +
      '<div class="relative"><input id="' + id + '" type="' + type + '" autocomplete="' + autocomplete + '"' + (placeholder ? ' placeholder="' + placeholder + '"' : "") + ' aria-invalid="false" aria-describedby="' + id + '-error" class="' + F().INPUT + '">' + F().errorIcon() + "</div>" +
      errorLine(id) + "</div>"
    );
  }

  function openSignerModal() {
    var M = window.OBModal;
    var sent = false;
    var radioNo = roots.fin.querySelector('[data-ms-signer][value="no"]');
    if (radioNo) radioNo.focus();
    var backdrop = M.open(
      '<form id="ms-signer-form" novalidate class="flex flex-col gap-4 px-6 py-5">' +
      signerField("ms-signer-first", "First Name", "text", "off") +
      signerField("ms-signer-last", "Last Name", "text", "off") +
      signerField("ms-signer-email", "Email", "email", "off", "example@email.com") +
      '<div class="flex flex-col gap-1"><label for="ms-signer-note" class="' + F().LABEL + '">Note</label>' +
      '<textarea id="ms-signer-note" rows="1" maxlength="100" aria-describedby="ms-signer-note-help" class="' + F().TEXTAREA + ' resize-y"></textarea>' +
      '<p id="ms-signer-note-help" class="' + F().HELPER + '">Maximum 100 characters</p></div>' +
      "</form>",
      "ms-signer-title",
      {
        stack: inSubmit(), // the form lent to Submit Step 2: over Submit, not instead
        bare: true,
        panelClass: "relative flex w-full max-w-lg flex-col rounded-lg bg-white shadow-xl dark:bg-gray-900 dark:ring-1 dark:ring-white/10",
        header:
          // Figma 30251:72365: 64px header, 44px footer buttons (Button xl), one-line note.
          '<div class="flex items-center justify-between gap-4 border-b border-gray-200 py-4.5 pr-4 pl-6 dark:border-white/10">' +
          '<h2 id="ms-signer-title" class="type-title-modal text-default">Send to an authorized signatory</h2>' + M.closeButton("data-ob-modal-close") + "</div>",
        footer:
          '<div class="flex justify-end gap-6 border-t border-gray-200 px-6 py-5 dark:border-white/10">' +
          '<button type="button" data-ob-modal-close class="' + window.SEButton("secondary", "xl") + '">Cancel</button>' +
          '<button type="submit" form="ms-signer-form" data-ms-signer-send class="' + BTN_PRIMARY_XL + '">Send</button>' +
          "</div>",
      }
    );
    var form = backdrop.querySelector("#ms-signer-form");
    var first = form.querySelector("#ms-signer-first");
    var last = form.querySelector("#ms-signer-last");
    var email = form.querySelector("#ms-signer-email");
    var note = form.querySelector("#ms-signer-note");
    var send = backdrop.querySelector("[data-ms-signer-send]");
    function err(input, msg) {
      F().setError(input, !!msg, document.getElementById(input.id + "-error"), msg);
      return !msg;
    }
    function required(input, label) {
      return err(input, input.value.trim() ? "" : label + " is required");
    }
    function mail() {
      var v = email.value.trim();
      return err(email, !v ? "Email is required" : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "" : "Enter a valid email address");
    }
    first.addEventListener("blur", function () { required(first, "First Name"); });
    last.addEventListener("blur", function () { required(last, "Last Name"); });
    email.addEventListener("blur", mail);
    [first, last, email].forEach(function (input) {
      input.addEventListener("input", function () {
        if (input.getAttribute("aria-invalid") !== "true") return;
        if (input === email) mail();
        else required(input, input === first ? "First Name" : "Last Name");
      });
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var ok = [required(first, "First Name"), required(last, "Last Name"), mail()];
      if (ok.indexOf(false) !== -1) {
        var bad = [first, last, email].filter(function (i) { return i.getAttribute("aria-invalid") === "true"; })[0];
        if (bad) M.revealField(bad, document.getElementById(bad.id + "-error"));
        return;
      }
      backdrop.setAttribute("data-busy", "");
      send.disabled = true;
      [first, last, email, note].forEach(function (i) { i.disabled = true; }); // Figma 30251:89147: fields gray while sending
      send.innerHTML = ICON.spinner + "Sending…";
      setTimeout(function () {
        sent = true;
        S.fin.att = {
          choice: "no",
          request: { firstName: first.value.trim(), lastName: last.value.trim(), email: email.value.trim(), note: note.value.trim(), sentAt: new Date().toISOString() },
        };
        save("fin");
        backdrop.removeAttribute("data-busy");
        M.close();
      }, 900);
    });
    setTimeout(function () { first.focus(); }, 50);
    // OBModal has no close callback: watch for the dialog leaving the page, then sync the radios with the state
    // (cancel puts the previous choice back; send shows the sent box).
    var observer = new MutationObserver(function () {
      if (backdrop.isConnected && !backdrop.hasAttribute("data-leave") && !backdrop.querySelector("[data-ob-modal-dialog][data-leave]")) return;
      observer.disconnect();
      renderAttestation();
      var r = roots.fin.querySelector('[data-ms-signer][value="' + (sent ? "no" : S.fin.att.choice || "no") + '"]') || roots.fin.querySelector("[data-ms-signer]");
      if (r) r.focus();
      if (sent) pushProgress();
    });
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-leave"] });
  }

  /* ---------- tab renderers ---------- */

  function whenReady(fn) {
    return function (el, ctx) {
      if (cfg) { fn(el, ctx); return; }
      el.innerHTML = '<p class="type-description text-tertiary" role="status">Loading…</p>';
      loaded.then(function () { if (el.isConnected) fn(el, ctx); });
    };
  }

  function renderFinTab(el) {
    roots.fin = el;
    if (!el.hasAttribute("data-ms-bound")) {
      el.setAttribute("data-ms-bound", "");
      bindFin(el);
    }
    renderFin();
    pushProgress();
    runScenarioFx(el);
  }

  function renderBpTab(el) {
    roots.bp = el;
    if (!el.hasAttribute("data-ms-bound")) {
      el.setAttribute("data-ms-bound", "");
      el.addEventListener("click", function (e) {
        if (e.target.closest && e.target.closest("[data-ms-bp-start]")) openBpWizard();
      });
    }
    renderBp();
    pushProgress();
    bpDemo();
    runBpScenarioFx();
  }

  var loaded = Promise.all([SE.ready, window.DataSource.load(DATA_PATH), window.DataSource.load("../../data/smart-enroll-connectors.json").catch(function () { return null; })]).then(function (res) {
    base = res[0];
    cfg = res[1];
    banksData = res[2];
    restore();
    seedDemo();
    applyScenario();
    applyBpScenario();
    pushProgress();
    if (SE.refreshDemo) SE.refreshDemo(); // the Financial scenario button, if init drew the bar before this script booted
  }).catch(function (err) {
    console.error("SMART Enroll Merchant Services: could not load data", err);
  });

  SE.registerTab(FIN, whenReady(renderFinTab));
  SE.registerTab(BP, whenReady(renderBpTab));

  SE.on("addon-change", function (d) {
    if (d.addon !== ADDON) return;
    if (d.added) {
      finTried = false; // a just-added Financial opens clean (no required errors) until show-missing / Submit
      restore();
      seedDemo();
      pushProgress();
    }
  });

  // Submit scenario applied in place (shell demo-reload): both tabs from storage again (Information Partial / Started /
  // Empty seed them partly), progress re-reported, open forms redrawn.
  SE.on("demo-reload", function () {
    if (!cfg || !SE.hasAddon(ADDON)) return;
    restore();
    seedDemo();
    finTried = false; // flags reset until the next show-missing / Submit
    cardsTouched = false;
    pushProgress();
    renderFin();
    renderBp();
  });

  // Removing the add-on discards both tabs (shell drops the storage + panels); forget the copy here too.
  SE.on("addon-discard", function (d) {
    if (d.addon !== ADDON) return;
    discarding = true;
    destroyUploads("fin");
    destroyUploads("bp");
    discarding = false;
    S.fin = blankFin();
    S.bp = blankBp();
    roots = {};
    openYears = { 1: true, 2: false, 3: false };
    finTried = false;
    cardsTouched = false;
  });

  // A bank added / removed in Connectors updates the settlement account list of the own-processor form.
  document.addEventListener("smart-enroll:connectors-change", function () {
    if (cfg && isOwn() && roots.fin && roots.fin.isConnected) renderFin();
  });

  SE.on("readonly-change", function (d) {
    // Per tab: a late add-on tab under Pending Approval stays editable (SE.isReadOnly(tabId)).
    ["fin", "bp"].forEach(function (w) {
      var ro = SE.isReadOnly(w === "bp" ? BP : FIN);
      Object.keys(uploads[w]).forEach(function (k) { uploads[w][k].setDisabled(ro); });
    });
    if (cfg && roots.fin && roots.fin.isConnected) renderFin();
    var bpStart = roots.bp && roots.bp.isConnected && roots.bp.querySelector("[data-ms-bp-start]");
    if (bpStart) bpStart.disabled = SE.isReadOnly(BP);
  });

  // Business Plan left without a file (Submit Step 2 / back to an incomplete tab): the upload shows "Business Plan is required."
  // Financial left incomplete: flagMissing (fields red, no focus move). Read-only checked per tab (late add-on = editable).
  SE.on("show-missing", function (d) {
    if (d.tabId === FIN) { flagMissing(); return; }
    if (d.tabId !== BP || !cfg || SE.isReadOnly(BP) || hasFiles("bp", "businessPlan")) return;
    var up = uploads.bp.businessPlan;
    if (up && up.setError) up.setError("Business Plan is required.");
  });
})();
