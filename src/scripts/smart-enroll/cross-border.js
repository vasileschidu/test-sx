/**
 * smart-enroll/cross-border.js
 * SMART Enroll — Cross-Border Payments add-on (TCDM-5249, T9): the Transactional tab and the FX Provider
 * section of the Connectors tab. Spec: wiki/products/smart-enroll/flows/cross-border.md.
 * Figma [R1] SMART Enroll jLooCmHwqJcYV5p5d8BHnO: Transactional 28603:49485 · errors 28665:83864 ·
 * FX Provider 28603:87018 · Begin Setup menu 28607:78610 · Already have an account 28607:79535 ·
 * Don't have an account 28607:80577 · In Progress menu 28607:81708 · View details 28607:82675.
 * Data: src/data/smart-enroll-cross-border.json.
 *
 * Needs on the page (before this script): shell.js (SmartEnroll), connectors.js (SmartEnrollConnectors, FX slot),
 * data-source.js, onboarding-modal.js (OBModal), onboarding-field.js (OBField), shared.js (showGlobalTopToast),
 * @tailwindplus/elements (el-dropdown).
 *
 * What it does
 *   Transactional tab (SmartEnroll.registerTab): 3 number fields + Purpose (textarea) + one Yes/No question over
 *   five activities, all required (5 counts → setProgress). "<Field> is required." on blur of an empty field.
 *   Values in sessionStorage[SmartEnroll.storageKey('transactional')] (the shell drops it on add-on discard).
 *   FX Provider: rendered into the Connectors `[data-se-fx-slot]` on every `smart-enroll:connectors-rendered`
 *   while the add-on is added. Provider card → Begin Setup ▾ → "Already have an account" (link steps 1–3) or
 *   "Don't have an account" (Set up with Monex) → Confirm → In Progress badge + ⋯ menu (View details / Cancel).
 *   Cancel (menu) or Cancel request (View details) resets the provider. Not required to submit (D-13).
 *   State in sessionStorage[SmartEnroll.storageKey('connectors-fx')]; cleared when the add-on is discarded.
 *   Demo: ?crossborder=<key> (shell "Transactional scenario" panel; SCENARIOS below, one per Figma frame); old ?fx=existing|new|reset.
 *
 * API (window.SmartEnrollCrossBorder)
 *   ready               Promise, resolves after the data loaded
 *   validate()          shows every missing-field error on the tab (if mounted); returns true when complete
 *   getValues()         copy of the Transactional values
 *   getFx()             copy of { monex: { status: 'in-progress', path: 'existing'|'new' } } (empty = not set up)
 */
window.SmartEnrollCrossBorder = (function () {
  "use strict";

  var DATA_PATH = "../../data/smart-enroll-cross-border.json";
  var ADDON = "cross-border";
  var TAB = "transactional";
  var FX_KEY = "connectors-fx";
  var SE = window.SmartEnroll;
  var M = function () { return window.OBModal; };
  var F = function () { return window.OBField; };

  var data = null;
  var tabRoot = null;
  var values = {};
  var touched = {};
  var fx = {};
  var resolveReady;
  var ready = new Promise(function (r) { resolveReady = r; });

  /* ---------- classes (components skill + connectors.js; SMART System button sizes) ---------- */

  var FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  // Primary / secondary md (32px, Figma dialog footer and Begin Setup).
  // Buttons = SMART System library via SEButton (buttons.js, DS-087).
  var BTN_PRIMARY_MD = window.SEButton("primary", "md");
  var BTN_SECONDARY_MD = window.SEButton("secondary", "md"); // open = white, as Figma 28607:78610
  // Secondary md with red label (Figma "Cancel request").
  var BTN_SECONDARY_DANGER_MD =
    "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md bg-white px-2.5 py-1.5 text-sm font-semibold text-red-600 shadow-xs inset-ring inset-ring-gray-300 hover:bg-red-50 " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:bg-white/10 dark:text-red-400 dark:shadow-none dark:inset-ring-white/10 dark:hover:bg-red-400/10 dark:focus-visible:outline-red-400";
  var LINK = "inline-flex cursor-pointer items-center gap-1.5 rounded-sm type-link text-blue-600 hover:text-blue-700 transition-colors " + FOCUS + " dark:text-blue-400 dark:hover:text-blue-300";
  var LINK_INLINE = "cursor-pointer rounded-sm font-medium text-blue-600 hover:text-blue-700 hover:underline " + FOCUS + " dark:text-blue-400 dark:hover:text-blue-300";
  // Row options button: library Link Secondary icon-only xs (20, 16px dots; Figma 28607:81957), no round buttons.
  var BTN_ICON = window.SEButton("linkSecondary", "xs", "aria-expanded:bg-gray-100 aria-expanded:text-gray-700 dark:aria-expanded:bg-white/10 dark:aria-expanded:text-white", true);
  // Figma Dropdown Menu (28607:81957 / 28607:78610): rounded-md, pt-1, rows px-4 py-3 14/20 regular gray-900; width per menu.
  var MENU =
    "rounded-md bg-white pt-1 shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(2)] dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10 transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none";
  var MENU_ITEM =
    "flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left text-sm/5 text-gray-900 hover:bg-gray-100 focus:outline-hidden data-focus:bg-gray-100 dark:text-white dark:hover:bg-white/5 dark:hover:text-white dark:data-focus:bg-white/5 dark:data-focus:text-white";
  var MENU_ITEM_DANGER =
    "flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left text-sm/5 text-red-600 hover:bg-red-50 hover:text-red-700 focus:outline-hidden data-focus:bg-red-50 data-focus:text-red-700 dark:text-red-400 dark:hover:bg-red-400/10 dark:hover:text-red-300 dark:data-focus:bg-red-400/10 dark:data-focus:text-red-300";
  // Gray Badge with icon (components skill "Badge", rounded small: Figma Payment Option/Status 28607:81957 "In Progress").
  var BADGE_GRAY =
    "inline-flex shrink-0 items-center gap-0.5 rounded-full border border-gray-200 bg-gray-100 py-0.5 pr-2 pl-1 text-xs/4 font-medium text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300";
  // Section card (connectors.js CARD; Figma FX section: 24 between header and provider cards).
  var CARD = "flex flex-col gap-6 rounded-lg border border-gray-200 bg-white p-4 shadow-xs sm:p-6 dark:border-white/10 dark:bg-white/5 dark:shadow-none";

  /* ---------- icons (Heroicons mini 20 unless noted) ---------- */

  function svg(path, cls, evenodd) {
    return '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' + cls + '"><path' + (evenodd ? ' fill-rule="evenodd" clip-rule="evenodd"' : "") + ' d="' + path + '" /></svg>';
  }
  var P = {
    userPlus: "M8 9C9.65685 9 11 7.65685 11 6C11 4.34315 9.65685 3 8 3C6.34315 3 5 4.34315 5 6C5 7.65685 6.34315 9 8 9Z M8 11C11.3137 11 14 13.6863 14 17H2C2 13.6863 4.68629 11 8 11Z M16 7C16 6.44772 15.5523 6 15 6C14.4477 6 14 6.44772 14 7V8H13C12.4477 8 12 8.44771 12 9C12 9.55228 12.4477 10 13 10H14V11C14 11.5523 14.4477 12 15 12C15.5523 12 16 11.5523 16 11V10H17C17.5523 10 18 9.55228 18 9C18 8.44772 17.5523 8 17 8H16V7Z",
    info: "M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z",
    phone: "M2 3a1 1 0 0 1 1-1h2.153a1 1 0 0 1 .986.836l.74 4.435a1 1 0 0 1-.54 1.06l-1.548.773a11.04 11.04 0 0 0 6.105 6.105l.774-1.548a1 1 0 0 1 1.059-.54l4.435.74a1 1 0 0 1 .836.986V17a1 1 0 0 1-1 1h-2C7.82 18 2 12.18 2 5V3Z",
    envelope: "M2.003 5.884 10 9.882l7.997-3.998A2 2 0 0 0 16 4H4a2 2 0 0 0-1.997 1.884ZM18 8.118l-8 4-8-4V14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8.118Z",
    chevronDown: "M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z",
    dotsH: "M3 10a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0ZM8.5 10a1.5 1.5 0 1 1 3 0 1.5 1.5 0 0 1-3 0ZM15.5 8.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3Z",
    sparkles: "M15.98 1.804a1 1 0 0 0-1.96 0l-.24 1.192a1 1 0 0 1-.784.785l-1.192.238a1 1 0 0 0 0 1.962l1.192.238a1 1 0 0 1 .785.785l.238 1.192a1 1 0 0 0 1.962 0l.238-1.192a1 1 0 0 1 .785-.785l1.192-.238a1 1 0 0 0 0-1.962l-1.192-.238a1 1 0 0 1-.785-.785l-.238-1.192ZM6.949 5.684a1 1 0 0 0-1.898 0l-.683 2.051a1 1 0 0 1-.633.633l-2.051.683a1 1 0 0 0 0 1.898l2.051.684a1 1 0 0 1 .633.632l.683 2.051a1 1 0 0 0 1.898 0l.683-2.051a1 1 0 0 1 .633-.633l2.051-.683a1 1 0 0 0 0-1.898l-2.051-.683a1 1 0 0 1-.633-.633L6.95 5.684ZM13.949 13.684a1 1 0 0 0-1.898 0l-.184.551a1 1 0 0 1-.632.633l-.551.183a1 1 0 0 0 0 1.898l.551.183a1 1 0 0 1 .633.633l.183.551a1 1 0 0 0 1.898 0l.184-.551a1 1 0 0 1 .632-.633l.551-.183a1 1 0 0 0 0-1.898l-.551-.184a1 1 0 0 1-.633-.632l-.183-.551Z",
  };
  var ICON = {
    userPlus: svg(P.userPlus, "size-5 text-blue-500 dark:text-blue-400"),
    arrowRight: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4.5 text-blue-500 dark:text-blue-400"><path fill-rule="evenodd" d="M2 8a.75.75 0 0 1 .75-.75h8.69L8.22 4.03a.75.75 0 0 1 1.06-1.06l4.5 4.5a.75.75 0 0 1 0 1.06l-4.5 4.5a.75.75 0 0 1-1.06-1.06l3.22-3.22H2.75A.75.75 0 0 1 2 8Z" clip-rule="evenodd" /></svg>',
    // Amount filter prefix (components skill: Figma Icon20/Solid "$", bills-and-payables.html).
    dollar: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" clip-rule="evenodd" d="M10.9999 2C10.9999 1.44772 10.5522 1 9.99988 1C9.44759 1 8.99988 1.44772 8.99988 2V3.07498C6.65825 3.43371 4.99988 5.03858 4.99988 7C4.99988 8.96142 6.65825 10.5663 8.99988 10.925V14.9249C8.28519 14.8122 7.77152 14.5905 7.42483 14.3873C7.17579 14.2413 6.79177 13.8893 6.79177 13.8893C6.45923 13.4578 5.8407 13.3714 5.40227 13.6982C4.95945 14.0283 4.86879 14.6558 5.19884 15.0986C5.19884 15.0986 5.43609 15.3705 5.53528 15.4636C5.73371 15.6498 6.02272 15.8837 6.41344 16.1127C7.02974 16.474 7.88157 16.8126 8.99988 16.9433V18C8.99988 18.5523 9.44759 19 9.99988 19C10.5522 19 10.9999 18.5523 10.9999 18V16.9411C12.1388 16.8009 13.0588 16.4132 13.7409 15.8135C14.6201 15.0405 14.9999 14.0047 14.9999 13C14.9999 12.0588 14.7218 11.007 13.8511 10.2029C13.1686 9.57251 12.2186 9.18454 10.9999 9.05167V5.10673C11.5005 5.22046 11.8712 5.40776 12.1327 5.58205C12.3429 5.72223 12.5402 5.88371 12.6684 6.05562C13 6.5 13.5992 6.63563 14.0546 6.33205C14.5141 6.0257 14.6383 5.40483 14.3319 4.9453C14.2809 4.86873 14.1203 4.67298 14.0316 4.579C13.8543 4.39127 13.5943 4.15277 13.2421 3.91795C12.7031 3.55861 11.9621 3.21778 10.9999 3.07298V2ZM8.99988 5.10182C7.58473 5.41216 6.99988 6.36373 6.99988 7C6.99988 7.63627 7.58473 8.58784 8.99988 8.89818V5.10182ZM10.9999 11.0673V14.9203C11.6836 14.8011 12.1339 14.5634 12.4203 14.3115C12.8207 13.9595 12.9999 13.4953 12.9999 13C12.9999 12.4412 12.8416 11.993 12.4942 11.6721C12.2319 11.4299 11.7783 11.1828 10.9999 11.0673Z" /></svg>',
    // shell.js "in progress" mark (dashed ring).
    dashed: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-dasharray="2.6 2.6" aria-hidden="true" class="size-3.5 text-gray-400"><circle cx="10" cy="10" r="7.25" /></svg>',
  };

  /* ---------- helpers ---------- */

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fill(text, provider) { return String(text || "").replace(/\{provider\}/g, provider.name); }

  function toast(message, tone) {
    if (typeof window.showGlobalTopToast === "function") window.showGlobalTopToast(message, { tone: tone || "success" });
  }

  // The FX provider is part of the add-on: editable whenever its Transactional tab is (a late add-on after submit included,
  // so the Connectors new-section dot can be cleared there).
  function readOnly() { return SE && SE.isReadOnly ? SE.isReadOnly() && SE.isReadOnly(TAB) : false; }
  function added() { return !!(SE && SE.hasAddon && SE.hasAddon(ADDON)); }

  function readStore(tabId) {
    try { return JSON.parse(window.sessionStorage.getItem(SE.storageKey(tabId))) || {}; } catch (e) { return {}; }
  }
  function writeStore(tabId, value) {
    try {
      if (value === null) window.sessionStorage.removeItem(SE.storageKey(tabId));
      else window.sessionStorage.setItem(SE.storageKey(tabId), JSON.stringify(value));
    } catch (e) { /* private mode */ }
  }

  function providerById(id) { return (data.fx.providers || []).filter(function (p) { return p.id === id; })[0]; }

  function newTabLink(href, label, cls) {
    return '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer" class="' + cls + '">' + label + '<span class="sr-only"> (opens in a new tab)</span></a>';
  }

  /* ================= Transactional tab ================= */

  function fields() { return data.transactional.fields; }

  function isFilled(id) { return String(values[id] || "").trim() !== ""; }

  function counts() {
    var filled = fields().filter(function (f) { return isFilled(f.id); }).length + (values.activities ? 1 : 0);
    return { required: fields().length + 1, filled: filled };
  }

  function commitTab() {
    writeStore(TAB, values);
    SE.setProgress(TAB, counts());
  }

  // Live number fields (shell SmartEnroll.ui.liveNumber, the same as Financial and Configuration): count = whole number,
  // money = 2 decimals; stored plain (no commas), shown formatted.
  var NUM = { count: { decimals: 0 }, money: { decimals: 2 } };

  function inputHtml(f) {
    var id = "sxb-" + f.id;
    var v = NUM[f.kind] ? SE.ui.formatNumber(values[f.id] || "", NUM[f.kind].decimals) : values[f.id] || "";
    var described = id + "-error" + (f.help ? " " + id + "-help" : "");
    var control;
    if (f.kind === "text") {
      // Figma 28603:86243: the field is 70 high (label 20 + 4 + 70 + 8 + helper 20 = 122).
      control = '<textarea id="' + id + '" name="' + f.id + '" rows="2" aria-invalid="false" aria-describedby="' + described + '" class="' + F().TEXTAREA + ' h-17.5 resize-y">' + esc(v) + "</textarea>";
    } else {
      var money = f.kind === "money";
      control =
        '<div class="relative">' +
        (money ? '<span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-3 z-10 flex items-center text-gray-400 dark:text-gray-500">' + ICON.dollar + "</span>" : "") +
        '<input id="' + id + '" name="' + f.id + '" type="text" inputmode="' + (money ? "decimal" : "numeric") + '" autocomplete="off"' +
        ' placeholder="' + esc(f.placeholder) + '" value="' + esc(v) + '" aria-invalid="false" aria-describedby="' + described + '" class="' + F().INPUT + (money ? " pl-10" : "") + '" />' +
        F().errorIcon() + "</div>";
    }
    return (
      // Number fields: a 2-row subgrid from md (label | field + error) so the inputs line up when one label wraps.
      // Figma: 24 between the number fields and Purpose (grid rows 20 + md:mt-1), helper 8 under the text area.
      '<div class="flex flex-col gap-1' + (f.kind === "text" ? " md:col-span-2 md:mt-1" : " md:row-span-2 md:grid md:grid-rows-subgrid md:gap-y-1") + '">' +
      '<label for="' + id + '" class="' + F().LABEL + (f.kind === "text" ? "" : " md:self-end") + '">' + esc(f.label) + "</label>" +
      '<div class="flex flex-col ' + (f.kind === "text" ? "gap-2" : "gap-1") + '">' +
      control +
      (f.help ? '<p id="' + id + '-help" class="' + F().HELPER + '">' + esc(f.help) + "</p>" : "") +
      '<p id="' + id + '-error" role="alert" class="hidden ' + F().ERROR_TEXT + '"></p>' +
      "</div>" +
      "</div>"
    );
  }

  function activitiesHtml() {
    var a = data.transactional.activities;
    return (
      // Figma 28603:86244: 16 above (pt-4 → 40 under the helper), gray-50 box px-4 py-3 rounded-lg, gap 24, list gray-600.
      '<div class="mt-5 flex flex-col gap-4 rounded-lg bg-gray-50 px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6 md:col-span-2 dark:bg-white/5">' +
      '<div class="flex min-w-0 flex-col gap-3">' +
      '<p id="sxb-activities-q" class="type-label text-gray-900 dark:text-white">' + esc(a.question) + "</p>" +
      '<ul id="sxb-activities-list" role="list" class="list-disc pl-5 type-body text-gray-600 dark:text-gray-400">' +
      a.items.map(function (item) { return "<li>" + esc(item) + "</li>"; }).join("") + "</ul>" +
      '<p id="sxb-activities-error" role="alert" class="hidden ' + F().ERROR_TEXT + '"></p>' +
      "</div>" +
      '<div role="radiogroup" data-sxb-yn aria-labelledby="sxb-activities-q" aria-describedby="sxb-activities-list sxb-activities-error" class="group/yn flex shrink-0 gap-4">' +
      // Shared YES / NO pill (shell.js SmartEnroll.ui, Figma SE Buttons-Toggle 4929:491507); text uppercased by the pill.
      window.SmartEnroll.ui.yesNo({ name: "sxb-activities", value: values.activities, labels: ["Yes", "No"] }) +
      "</div></div>"
    );
  }

  function renderTab(el) {
    tabRoot = el;
    values = readStore(TAB);
    touched = {};
    el.innerHTML =
      // Figma 28603:86237: columns 36 apart, number fields 20 apart.
      '<div class="grid gap-x-9 gap-y-5 md:grid-cols-2">' +
      fields().map(inputHtml).join("") +
      activitiesHtml() +
      "</div>";
    if (!el.hasAttribute("data-sxb-bound")) {
      el.setAttribute("data-sxb-bound", "");
      el.addEventListener("input", onTabInput);
      el.addEventListener("focusout", onTabBlur);
      el.addEventListener("change", onTabChange);
    }
    commitTab();
    runTabFx();
  }

  function fieldById(id) { return fields().filter(function (f) { return f.id === id; })[0]; }


  function showFieldError(f, on) {
    if (!tabRoot) return;
    var input = tabRoot.querySelector("#sxb-" + f.id);
    if (!input) return;
    F().setError(input, on, tabRoot.querySelector("#sxb-" + f.id + "-error"), on ? f.label + " is required." : "");
  }

  function showActivitiesError(on) {
    if (!tabRoot) return;
    var group = tabRoot.querySelector("[data-sxb-yn]");
    var err = tabRoot.querySelector("#sxb-activities-error");
    group.toggleAttribute("data-invalid", on);
    err.textContent = on ? data.transactional.activities.error : "";
    err.classList.toggle("hidden", !on);
  }

  function onTabInput(e) {
    var t = e.target;
    var f = t.name && fieldById(t.name);
    if (!f) return;
    if (NUM[f.kind]) {
      SE.ui.liveNumber(t, NUM[f.kind]);
      values[f.id] = SE.ui.plainNumber(t.value);
    } else values[f.id] = t.value;
    if (isFilled(f.id)) showFieldError(f, false);
    commitTab();
  }

  function onTabBlur(e) {
    var t = e.target;
    var f = t.name && fieldById(t.name);
    if (!f || readOnly()) return;
    touched[f.id] = true;
    if (NUM[f.kind] && isFilled(f.id)) {
      t.value = SE.ui.formatNumber(t.value, NUM[f.kind].decimals);
      values[f.id] = SE.ui.plainNumber(t.value);
      commitTab();
    }
    showFieldError(f, !isFilled(f.id));
  }

  function onTabChange(e) {
    if (e.target.name !== "sxb-activities") return;
    values.activities = e.target.value;
    showActivitiesError(false);
    commitTab();
  }

  function validate() {
    if (!data) return false;
    var ok = true;
    fields().forEach(function (f) {
      var missing = !isFilled(f.id);
      if (missing) ok = false;
      showFieldError(f, missing);
    });
    if (!values.activities) ok = false;
    showActivitiesError(!values.activities);
    return ok;
  }

  /* ================= FX Provider (Connectors slot) ================= */

  function slot() {
    var C = window.SmartEnrollConnectors;
    return C && C.fxSlot ? C.fxSlot() : null;
  }

  function saveFx() { writeStore(FX_KEY, fx); }

  function renderFx(target, focusSel) {
    var el = target || slot();
    if (!el || !data) return;
    if (!added()) {
      el.innerHTML = "";
      el.hidden = true;
      return;
    }
    var c = data.fx;
    el.hidden = false;
    // Figma 28603:102556: section card p-6, 24 between the header and the provider cards; header rows 8 apart; info box and
    // card row 885 wide (cards 434.5 = two columns, 16 apart); info paragraphs one empty line (20) apart.
    el.innerHTML =
      '<section aria-labelledby="sxb-fx-title" class="' + CARD + '">' +
      '<div class="flex flex-col gap-2">' +
      '<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">' +
      '<h2 id="sxb-fx-title" tabindex="-1" class="type-title-section text-default focus:outline-none">' + esc(c.title) + "</h2>" +
      '<button type="button" data-se-invite="connectors-fx" class="' + LINK.replace("rounded-sm", "rounded-md px-2.5 py-1.5").replace("gap-1.5", "gap-1") + '">Invite People' + ICON.userPlus.replace("size-5", "size-4.5") + "</button>" +
      "</div>" +
      '<p class="type-description text-tertiary">' + esc(c.text) + "</p>" +
      '<div class="flex gap-3 rounded-md bg-gray-50 p-4 lg:max-w-221.25 dark:bg-white/5">' +
      svg(P.info, "size-5 shrink-0 text-gray-400 dark:text-gray-500", true) +
      '<div class="flex min-w-0 flex-col gap-5 type-body text-secondary">' + c.info.map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("") + "</div>" +
      "</div></div>" +
      '<ul role="list" class="grid gap-4 lg:max-w-221.25 lg:grid-cols-2">' + c.providers.map(providerCardHtml).join("") + "</ul>" +
      "</section>";
    if (!el.hasAttribute("data-sxb-bound")) {
      el.setAttribute("data-sxb-bound", "");
      el.addEventListener("click", onFxClick);
    }
    if (focusSel) {
      var f = el.querySelector(focusSel);
      if (f) f.focus();
    }
    runFxFx(el);
  }

  // Provider wordmark from Figma (SE/FX Provider Logo, Monex (center) 104.25×24 = src/assets/smart-enroll/fx-monex.svg).
  // Dark-blue art: in dark mode it sits on a small white chip, like the Connectors ERP logos.
  function logoHtml(p, cls) {
    return '<img src="../../assets/smart-enroll/' + esc(p.logo) + '?v=20261208" alt="' + esc(p.name) + '" class="' + cls + ' w-auto shrink-0 dark:rounded-sm dark:bg-white dark:px-1" />';
  }

  // Phone + email (Icon20 Solid, gray-500 in Figma). Card: stacked 8 apart, gray-700. Dialog: one row 24 apart with a divider, gray-900.
  function contactsHtml(p, inline) {
    var row = function (path, text, evenodd) {
      return '<span class="flex min-w-0 items-center gap-2">' + svg(path, "size-5 shrink-0 text-gray-500 dark:text-gray-400", evenodd) +
        '<span class="truncate" title="' + esc(text) + '">' + esc(text) + "</span></span>";
    };
    return inline
      ? '<div class="flex flex-wrap items-center gap-x-6 gap-y-2 type-body text-gray-900 dark:text-white">' + row(P.phone, p.phone, true) +
        '<span aria-hidden="true" class="hidden h-5 w-px bg-gray-200 sm:block dark:bg-white/10"></span>' + row(P.envelope, p.dialogEmail || p.email) + "</div>"
      : '<div class="flex flex-col gap-2 type-body text-secondary">' + row(P.phone, p.phone, true) + row(P.envelope, p.email) + "</div>";
  }

  // Figma SE/FX Provider Cards (28603:102560 · In Progress 28607:81957): p-6, 24 between rows; logo 24 high | 40px divider |
  // name 14 medium. Action: Begin Setup ▾ (Secondary md, 18px chevron) or the In Progress badge + ⋯ (Link Secondary xs 20).
  function providerCardHtml(p) {
    var st = fx[p.id];
    var action;
    if (st && st.status === "in-progress") {
      action =
        '<div class="flex shrink-0 items-center gap-2">' +
        '<span class="' + BADGE_GRAY + '">' + ICON.dashed + "In Progress</span>" +
        '<el-dropdown class="inline-block">' +
        '<button type="button" data-sxb-options="' + p.id + '"' + (readOnly() ? " disabled" : "") + ' class="' + BTN_ICON + '"><span class="sr-only">Open options for ' + esc(p.name) + "</span>" + svg(P.dotsH, "size-4") + "</button>" +
        '<el-menu anchor="bottom end" popover class="' + MENU + ' w-40.5">' +
        '<button type="button" data-sxb="details" data-sxb-id="' + p.id + '" class="' + MENU_ITEM + '">View details</button>' +
        '<button type="button" data-sxb="cancel" data-sxb-id="' + p.id + '" class="' + MENU_ITEM_DANGER + '">Cancel<span class="sr-only"> ' + esc(p.name) + " request</span></button>" +
        "</el-menu></el-dropdown></div>";
    } else {
      action =
        '<el-dropdown class="inline-block shrink-0">' +
        '<button type="button" data-sxb-begin="' + p.id + '"' + (readOnly() ? " disabled" : "") + ' class="' + BTN_SECONDARY_MD + '">Begin Setup<span class="sr-only"> with ' + esc(p.name) + "</span>" +
        svg(P.chevronDown, "size-4.5 text-gray-400 dark:text-gray-500", true) + "</button>" +
        '<el-menu anchor="bottom end" popover class="' + MENU + ' w-57.5">' +
        '<button type="button" data-sxb="existing" data-sxb-id="' + p.id + '" class="' + MENU_ITEM + '">Already have an account</button>' +
        '<button type="button" data-sxb="new" data-sxb-id="' + p.id + '" class="' + MENU_ITEM + '">Don\'t have an account</button>' +
        "</el-menu></el-dropdown>";
    }
    return (
      '<li class="flex flex-col gap-6 rounded-lg border border-gray-200 bg-white p-6 shadow-xs dark:border-white/10 dark:bg-white/5 dark:shadow-none">' +
      // The action wraps under the name on narrow cards instead of squeezing the name.
      '<div class="flex flex-wrap items-center justify-between gap-4">' +
      '<div class="flex min-w-max flex-1 items-center gap-3">' +
      // Figma: the card's wordmark is 86.6×20 in a 24-high slot (the dialog's is 104×24).
      '<span class="flex h-6 shrink-0 items-center">' + logoHtml(p, "h-5") + "</span>" +
      '<span aria-hidden="true" class="h-10 w-px bg-gray-200 dark:bg-white/10"></span>' +
      '<h3 class="type-label text-gray-900 dark:text-white">' + esc(p.name) + "</h3></div>" +
      action +
      "</div>" +
      contactsHtml(p, false) +
      "</li>"
    );
  }

  function closeMenu(el) {
    var menu = el.closest("el-menu");
    if (menu && menu.hidePopover) {
      try { menu.hidePopover(); } catch (e) { /* closed */ }
      var trigger = menu.parentElement && menu.parentElement.querySelector("button");
      if (trigger) trigger.focus();
    }
  }

  function onFxClick(e) {
    var el = e.target.closest && e.target.closest("[data-sxb]");
    if (!el || readOnly()) return;
    var p = providerById(el.getAttribute("data-sxb-id"));
    if (!p) return;
    closeMenu(el);
    switch (el.getAttribute("data-sxb")) {
      case "existing": SE.sectionTouched && SE.sectionTouched("connectors"); setupDialog(p, "existing", false); break;
      case "new": SE.sectionTouched && SE.sectionTouched("connectors"); setupDialog(p, "new", false); break;
      case "details": setupDialog(p, (fx[p.id] || {}).path || "existing", true); break;
      case "cancel": cancelRequest(p); break;
    }
  }

  function setInProgress(p, path) {
    fx[p.id] = { status: "in-progress", path: path };
    saveFx();
    if (SE.sectionDone) SE.sectionDone("connectors"); // a choice in the new FX section: the Connectors sonar dot goes
    renderFx(null, '[data-sxb-options="' + p.id + '"]');
    toast(fill(data.fx.toast.requested, p));
  }

  // Figma has no confirm step for Cancel / Cancel request: it resets at once. TODO(confirm).
  function cancelRequest(p) {
    delete fx[p.id];
    saveFx();
    if (SE.sectionDone) SE.sectionDone("connectors");
    renderFx(null, '[data-sxb-begin="' + p.id + '"]');
    toast(fill(data.fx.toast.cancelled, p));
  }

  /**
   * Monex dialog (Figma 28607:79535 / 28607:80577; View details 28607:82675). OBModal, bare, 744 wide: header strip with the
   * standard X only (h-14, px-4 pt-4); content px-6 pb-6, 40 between the top part and Contact Details: logo (104×24), 24, title
   * 24/32 medium, 4, subtitle 16/24 gray-600 over a rule (pb-4), 16, steps (gray-100 rail with 16px gray-400 numbers, text 14
   * medium gray-700, 12 apart) or paragraphs (one empty line apart) + the "Get started now" card. Contact Details 16/24 medium
   * over a rule (pb-3), 24, phone | email row, 24, disclaimer box (p-3, 12/16 gray-600). Footer px-6 py-4, 16 apart.
   * Setup: Cancel / Confirm → In Progress. Details: Cancel request → reset.
   */
  // Figma draws the rules under the subtitle / Contact Details and over the footer as inside strokes (they take no height):
  // pb-3.75 / pb-2.75 / pt-3.75 + the 1px border keep each block on Figma's y (dialog 644 / 724 high, Andrian 2026-12-08).
  function setupDialog(p, path, details) {
    var c = p[path];
    var body;
    if (path === "existing") {
      var n = c.steps.length;
      var steps = c.steps.map(function (s, i) {
        var text = esc(s).replace("{here}", newTabLink(p.linkUrl, "here", LINK_INLINE));
        // The rail is drawn per step (dot cell + a 12px piece down to the next dot): it ends at the last dot, as in Figma,
        // whatever the text wraps to.
        var rail = (i === 0 ? " rounded-t-full" : "") + (i === n - 1 ? " rounded-b-full" : "");
        return '<li class="flex gap-2">' +
          '<span aria-hidden="true" class="relative flex size-5 shrink-0 items-center justify-center bg-gray-100 dark:bg-white/10' + rail + '">' +
          '<span class="flex size-4 items-center justify-center rounded-full bg-gray-400 text-xs/4 font-medium text-white dark:bg-gray-500">' + (i + 1) + "</span>" +
          (i < n - 1 ? '<span class="absolute top-full left-0 h-3 w-5 bg-gray-100 dark:bg-white/10"></span>' : "") + "</span>" +
          '<span class="min-w-0"><span class="sr-only">Step ' + (i + 1) + ": </span>" + text + "</span></li>";
      }).join("");
      body = '<ol role="list" class="flex flex-col gap-3 py-1 text-sm/5 font-medium text-gray-700 dark:text-gray-300">' + steps + "</ol>";
    } else {
      body =
        '<div class="flex flex-col gap-5 type-body text-secondary">' + c.paragraphs.map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("") + "</div>" +
        // Figma CTA 28607:81640: rounded-xl p-4, Gradient/Aurora + two star clusters (assets), sparkles 20, 14 semibold gray-900,
        // Link Primary "Set up with Monex →" (18px arrow blue-500). Dark: the art is light-only, so a blue tint instead.
        '<div class="relative isolate flex flex-wrap items-center justify-between gap-x-6 gap-y-2 overflow-hidden rounded-xl p-4 dark:bg-blue-400/10">' +
        '<img src="../../assets/smart-enroll/fx-cta-aurora.svg?v=20261208" alt="" class="absolute inset-0 -z-10 size-full object-cover dark:hidden" />' +
        '<img src="../../assets/smart-enroll/fx-cta-stars-left.svg?v=20261208" alt="" class="absolute -top-9.5 -left-3.5 -z-10 size-34 dark:hidden" />' +
        '<img src="../../assets/smart-enroll/fx-cta-stars-right.svg?v=20261208" alt="" class="absolute -top-0.5 -right-6.5 -z-10 size-34 dark:hidden" />' +
        '<span class="flex items-center gap-3 text-sm/5 font-semibold text-gray-900 dark:text-white"><img src="../../assets/smart-enroll/fx-cta-sparkles.svg?v=20261208" alt="" class="size-5 shrink-0" />' + esc(c.cta) + "</span>" +
        newTabLink(p.website, esc(c.ctaLink) + ICON.arrowRight, LINK.replace("rounded-sm", "rounded-lg px-2 py-1").replace("gap-1.5", "gap-1")) +
        "</div>";
    }
    var footer = details
      ? '<button type="button" data-sxb-cancel-request class="' + BTN_SECONDARY_DANGER_MD + '">Cancel request</button>'
      : '<button type="button" data-ob-modal-close class="' + BTN_SECONDARY_MD + '">Cancel</button>' +
        '<button type="button" data-sxb-confirm class="' + BTN_PRIMARY_MD + '">Confirm</button>';
    var backdrop = M().open(
      '<div class="flex flex-col gap-10 px-4 pb-6 sm:px-6">' +
      '<div class="flex flex-col gap-1">' +
      '<div class="flex flex-col items-start gap-6">' + logoHtml(p, "h-6") +
      '<h2 id="sxb-dialog-title" class="text-2xl/8 font-medium text-gray-900 dark:text-white">' + esc(c.title) + "</h2></div>" +
      '<div class="flex flex-col gap-4">' +
      '<p class="border-b border-gray-200 pb-3.75 text-base/6 text-gray-600 dark:border-white/10 dark:text-gray-400">' + esc(c.text) + "</p>" +
      '<div class="flex flex-col gap-6">' + body + "</div>" +
      "</div></div>" +
      '<section aria-labelledby="sxb-contact-title" class="flex flex-col gap-6">' +
      '<h3 id="sxb-contact-title" class="border-b border-gray-200 pb-2.75 text-base/6 font-medium text-gray-900 dark:text-white dark:border-white/10">' + esc(data.fx.contactTitle) + "</h3>" +
      contactsHtml(p, true) +
      '<p class="rounded-md bg-gray-50 p-3 text-xs/4 text-gray-600 dark:bg-white/5 dark:text-gray-400">' + esc(fill(data.fx.disclaimer, p)) + "</p>" +
      "</section></div>",
      "sxb-dialog-title",
      {
        bare: true,
        header: '<div class="flex h-14 shrink-0 items-end justify-end px-4 pt-4">' + M().closeButton("data-ob-modal-close", "shrink-0") + "</div>",
        footer: '<div class="flex justify-end gap-4 border-t border-gray-200 px-4 pt-3.75 pb-4 sm:px-6 dark:border-white/10">' + footer + "</div>",
        panelClass: "relative flex w-full max-w-186 flex-col rounded-lg bg-white shadow-xl dark:bg-gray-900 dark:ring-1 dark:ring-white/10",
      }
    );
    var confirm = backdrop.querySelector("[data-sxb-confirm]");
    if (confirm) confirm.addEventListener("click", function () { M().close(); setInProgress(p, path); });
    var cancel = backdrop.querySelector("[data-sxb-cancel-request]");
    if (cancel) cancel.addEventListener("click", function () { M().close(); cancelRequest(p); });
  }

  /* ---------- add-on lifecycle ---------- */

  function syncProgress() {
    if (!data || !added()) return;
    values = readStore(TAB);
    SE.setProgress(TAB, counts());
  }

  function discard() {
    values = {};
    touched = {};
    tabRoot = null;
    fx = {};
    writeStore(FX_KEY, null);
    renderFx();
  }

  function seedDemo() {
    var mode = new URLSearchParams(window.location.search).get("fx");
    if (!mode || !added() || scenarioKey()) return;
    if (mode === "reset") fx = {};
    else if (mode === "existing" || mode === "new") fx = { monex: { status: "in-progress", path: mode } };
    saveFx();
  }

  /* ---------- demo scenarios (shell "Transactional scenario" panel, ?crossborder=<key>; Andrian 2026-12-08) ---------- */

  // Same pattern as Financial (merchant-services.js SCENARIOS): one preset per Figma frame. The shell keeps / restores the
  // user's own values (CB_BACKUP, saving paused, status forced); here the preset is written over se_tab_transactional and
  // se_tab_connectors-fx on every load with the param — only Cross-Border data. tab = the Transactional tab icon it gives:
  // progress | complete | new (sonar dot) | attention. fx = FX presets (Connectors tab). status = another status.
  var SCENARIOS = [
    { key: "late", group: "Added after submit", label: "New tab (blue dot)", hint: "Cross-Border added later, Transactional empty.", node: "", tab: "new", status: "Pending Approval" },
    { key: "late-left", group: "Added after submit", label: "Transactional left incomplete", hint: "Amber “!” on the tab, partly filled.", node: "28598:278194", tab: "attention", status: "Pending Approval", open: "ownership" }, // Figma: the user is on Ownership
    { key: "late-ready", group: "Added after submit", label: "New tab filled", hint: "Ready to resubmit: Next Step → Submit.", node: "", tab: "complete", status: "Pending Approval" },
    { key: "empty", group: "Transactional", label: "Empty form", hint: "Nothing answered yet.", node: "28603:49485", tab: "progress" },
    { key: "partial", group: "Transactional", label: "Partly filled", hint: "Count and average value given.", node: "28603:49485", tab: "progress" },
    { key: "missing", group: "Transactional", label: "Missing fields shown", hint: "Required errors on every empty field.", node: "28665:83864", tab: "progress" },
    { key: "yes", group: "Transactional", label: "Activities: Yes", hint: "Every field filled, YES picked.", node: "28603:49485", tab: "complete" },
    { key: "complete", group: "Transactional", label: "Complete", hint: "Every field filled, NO picked.", node: "28603:49485", tab: "complete" },
    { key: "fx-none", group: "FX provider", label: "Not started", hint: "Monex card with Begin Setup.", node: "28603:87018", tab: "complete", fx: true },
    { key: "fx-menu", group: "FX provider", label: "Begin Setup menu", hint: "Already have / Don’t have an account.", node: "28607:78610", tab: "complete", fx: true },
    { key: "fx-existing", group: "FX provider", label: "Link existing account", hint: "“Already have an account” dialog open.", node: "28607:79535", tab: "complete", fx: true },
    { key: "fx-new", group: "FX provider", label: "Set up a new account", hint: "“Don’t have an account” dialog open.", node: "28607:80577", tab: "complete", fx: true },
    { key: "fx-progress", group: "FX in progress", label: "In Progress", hint: "Request sent, options menu open.", node: "28607:81708", tab: "complete", fx: true },
    { key: "fx-details", group: "FX in progress", label: "View details", hint: "In Progress, details with Cancel request.", node: "28607:82675", tab: "complete", fx: true },
  ];
  // Figma 28603:49485 placeholders → demo values (stored plain, shown formatted).
  var TX_FULL = { "estimated-count": "12000", "average-value": "2500.00", "highest-value": "40000.00", purpose: "Paying overseas suppliers for inventory in EUR and GBP.", activities: "no" };
  var scenarioFx = null; // one-off view effect after the first render (errors, menu, dialog)

  /** ?crossborder= key of this load when it names a preset, else null (My data). */
  function scenarioKey() {
    var k = new URLSearchParams(window.location.search).get("crossborder");
    return SCENARIOS.some(function (q) { return q.key === k; }) ? k : null;
  }

  function scenarioTx(key) {
    if (key === "late" || key === "empty" || key === "missing") return {};
    if (key === "late-left") return { "estimated-count": "12000" }; // edited, then left
    if (key === "partial") return { "estimated-count": "12000", "average-value": "2500.00" };
    if (key === "yes") return Object.assign({}, TX_FULL, { activities: "yes" });
    return Object.assign({}, TX_FULL);
  }

  /** Writes the preset of ?crossborder= over both Cross-Border keys (after restore, so it always wins on this load). */
  function applyScenario() {
    var key = scenarioKey();
    if (!key || !added()) return;
    values = scenarioTx(key);
    writeStore(TAB, values);
    fx = key === "fx-progress" || key === "fx-details" ? { monex: { status: "in-progress", path: "existing" } } : {};
    saveFx();
    scenarioFx = { missing: "missing", "fx-none": "fx", "fx-menu": "menu", "fx-existing": "existing", "fx-new": "new", "fx-progress": "options", "fx-details": "details" }[key] || null;
  }

  /** Transactional: the errors once the form is drawn (Figma 28665:83864). */
  function runTabFx() {
    if (scenarioFx !== "missing") return;
    scenarioFx = null;
    setTimeout(validate, 0);
  }

  /** FX presets: the section in view, then the Figma frame's menu / dialog open. */
  function runFxFx(el) {
    var f = scenarioFx;
    if (!f || f === "missing" || !el || !el.isConnected || el.hidden) return;
    scenarioFx = null;
    var p = providerById("monex");
    // Connectors redraws its tab (and this slot) a few times while it boots: act on the live slot once it settled, and
    // re-open a menu that a redraw closed (up to 2 s).
    var tries = 0;
    (function go() {
      setTimeout(function () {
        var live = slot();
        if (!live || live.hidden) { if (++tries < 8) go(); return; }
        if (tries === 0) {
          var title = live.querySelector("#sxb-fx-title");
          if (title) title.scrollIntoView({ block: "start" });
          if (f === "existing" || f === "new") setupDialog(p, f, false);
          else if (f === "details") setupDialog(p, "existing", true);
        }
        if (f !== "menu" && f !== "options") return;
        var menu = live.querySelector(f === "menu" ? "[data-sxb-begin] + el-menu" : "[data-sxb-options] + el-menu");
        if (menu && !menu.matches(":popover-open")) {
          // el-dropdown ignores scripted clicks; the popover API opens it anchored. Figma 28607:78610 / 81708 draw the trigger
          // focused (keyboard ring): focus it first, so :focus-visible shows the shared ring as after Enter on the button.
          var trigger = menu.previousElementSibling;
          try { menu.showPopover(); } catch (err) { /* not upgraded yet: next tick */ }
          if (trigger) setTimeout(function () { trigger.focus({ preventScroll: true, focusVisible: true }); }, 50);
          if (menu.matches(":popover-open")) return;
        }
        if (!menu && ++tries < 8) go();
      }, 250);
    })();
  }

  function init() {
    if (!SE) return;
    SE.on("show-missing", function (d) { if (d.tabId === TAB && !SE.isReadOnly()) validate(); });
    SE.registerTab(TAB, { render: function (el) { if (data) renderTab(el); else ready.then(function () { renderTab(el); }); } });
    document.addEventListener("smart-enroll:connectors-rendered", function (e) { renderFx(e.detail && e.detail.slot); });
    // The FX slot sits outside Connectors' read-only fieldset: redraw its buttons (disabled / enabled) when that changes.
    SE.on("status-change", function () { renderFx(); });
    SE.on("addon-change", function (d) {
      if (d.addon !== ADDON) return;
      if (d.added) syncProgress();
      renderFx();
    });
    SE.on("addon-discard", function (d) { if (d.addon === ADDON) discard(); });
    // Submit scenario applied in place (shell demo-reload): Transactional from storage again, open form redrawn.
    SE.on("demo-reload", function () {
      if (!data || !added()) return;
      syncProgress();
      if (tabRoot && tabRoot.isConnected) renderTab(tabRoot);
    });
    Promise.all([window.DataSource.load(DATA_PATH), SE.ready])
      .then(function (res) {
        data = res[0];
        if (added()) fx = readStore(FX_KEY);
        else writeStore(FX_KEY, null);
        seedDemo();
        applyScenario();
        syncProgress();
        if (SE.refreshDemo) SE.refreshDemo(); // the Transactional scenario button, if init drew the bar before this script booted
        renderFx();
        resolveReady();
      })
      .catch(function (err) { console.error("SMART Enroll Cross-Border: could not load data", err); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  return {
    ready: ready,
    validate: validate,
    getValues: function () { return JSON.parse(JSON.stringify(values)); },
    getFx: function () { return JSON.parse(JSON.stringify(fx)); },
    /** [{ key, group, label, hint, node, tab, status, fx }] for the shell's Quick scenario list (grouped by `group`, in this order). */
    scenarios: SCENARIOS.map(function (q) { return Object.assign({}, q); }),
    demoKey: scenarioKey,
  };
})();
