/**
 * smart-enroll/connectors.js
 * SMART Enroll — Connectors tab (TCDM-5246, T6). Fills the `connectors` slot of the shell via
 * SmartEnroll.registerTab. Spec: wiki/products/smart-enroll/flows/connectors.md (D-13).
 * Figma [R1] SMART Enroll jLooCmHwqJcYV5p5d8BHnO: initial 28511:32098 · ERP 28513:33218 · Batch 28555:37865 ·
 * API 28555:38922 · Bank Account 28555:40542. Data: src/data/smart-enroll-connectors.json (all values invented).
 *
 * Needs on the page (before this script): shell.js (SmartEnroll), data-source.js, onboarding-modal.js (OBModal:
 * every dialog + copy buttons), onboarding-field.js (OBField inputs), file-upload.js (treasury credentials),
 * shared.js (showGlobalTopToast, data-tooltip), @tailwindplus/elements (el-select, el-dropdown).
 *
 * What it does
 *   Data Source Preferences: ERP/Accounting Software | Batch Data Upload | API Connection, one at a time
 *   ("Current connection"). Switching asks "Information will be lost" and discards the old one.
 *   ERP: explainer → section with Connect → 3-step dialog (provider → sign in → Pending Verification,
 *   Validate Connection) → "Your ERP/Software accounts" table (Refresh connection, View Details).
 *   Batch: explainer only. API: explainer → "API Keys and Credentials" (View Details with copy buttons,
 *   Generate New Client Secret, Disconnect).
 *   Bank Account: Connect → Who do you bank with? → Sign In (2 steps) → Name Your Bank Account (Skip) →
 *   Please wait → "Your Bank Accounts" table. A skipped name = "Action Required" until it is named.
 *   Everything is simulated; state lives in sessionStorage (SmartEnroll.storageKey('connectors')).
 *
 * API (window.SmartEnrollConnectors) — for T9 (FX provider) and T11 (Submit):
 *   ready                 Promise, resolves after the data loaded
 *   isComplete()          true when a data source is selected AND one bank account is Connected (D-13).
 *                         Not required to submit: T11 shows `incompleteMessage()` as a warning only.
 *   incompleteMessage()   warning text for the Submit modal (null when complete)
 *   getState()            copy of { source, erp, api, banks }
 *   fxSlot()              the `<div data-se-fx-slot hidden>` under Bank Account (null before the tab rendered)
 * Events (document CustomEvents, same `smart-enroll:` prefix as the shell):
 *   smart-enroll:connectors-rendered  { slot, root }   after every draw of the tab: T9 fills `slot` (and
 *                                     removes `hidden`); the slot element is re-created on each draw.
 *   smart-enroll:connectors-change    { complete, source, bankConnected }   after every state change.
 * Progress: setProgress('connectors', { required: 2, filled }) — 1 for a data source, 1 for a Connected bank.
 */
window.SmartEnrollConnectors = (function () {
  "use strict";

  var DATA_PATH = "../../data/smart-enroll-connectors.json";
  var TAB = "connectors";
  var SE = window.SmartEnroll;
  var M = function () { return window.OBModal; };
  var F = function () { return window.OBField; };

  var data = null;
  var root = null;
  var state = { source: null, view: "choices", erp: null, api: null, banks: [] };
  var resolveReady;
  var ready = new Promise(function (r) { resolveReady = r; });

  /* ---------- classes (components skill + shell.js; SMART System button sizes) ---------- */

  var FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  var PRIMARY =
    "inline-flex cursor-pointer items-center justify-center gap-1.5 bg-blue-600 font-semibold text-white shadow-xs hover:bg-blue-500 " + FOCUS +
    " disabled:cursor-not-allowed disabled:bg-blue-300 dark:bg-blue-500 dark:shadow-none dark:hover:bg-blue-400 dark:disabled:bg-blue-500/40 dark:disabled:text-white/60";
  var SECONDARY =
    "inline-flex cursor-pointer items-center justify-center gap-1.5 bg-white font-semibold text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 " + FOCUS +
    " disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/10 dark:hover:bg-white/20";
  var DANGER =
    "inline-flex cursor-pointer items-center justify-center gap-1.5 bg-red-600 font-semibold text-white shadow-xs hover:bg-red-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:bg-red-500 dark:shadow-none dark:hover:bg-red-400 dark:focus-visible:outline-red-400";
  // Sizes (SMART System): sm 28 · md 32 · lg 40 · xl 44.
  var SM = " rounded px-2 py-1 text-sm";
  var MD = " rounded-md px-2.5 py-1.5 text-sm";
  var LG = " rounded-md px-3 py-2 text-base";
  // xl = SMART System library Button in the connector Modal/Footer (28517:38021): 50 high, text-base/6 font-medium,
  // padding 25 / 13 (Andrian 2026-12-02; the shared PRIMARY elsewhere stays semibold 44).
  var XL = " rounded-md px-6.25 py-3.25 text-base/6";
  // Library states (Button, Size=Extra Large): Primary hover blue-700, Secondary text gray-700 / hover gray-50,
  // Focus = 2px white + 2px blue ring (outline-offset-2), Disabled = whole button at 40 % opacity, no shadow
  // (Secondary disabled text gray-500). The shared PRIMARY (hover blue-500, disabled bg-blue-300) stays for md / lg.
  var PRIMARY_XL =
    "inline-flex cursor-pointer items-center justify-center gap-1.5 bg-blue-600 font-medium text-white shadow-xs hover:bg-blue-700 " + FOCUS +
    " disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none disabled:hover:bg-blue-600 dark:bg-blue-500 dark:shadow-none dark:hover:bg-blue-400 dark:disabled:hover:bg-blue-500";
  var SECONDARY_XL =
    "inline-flex cursor-pointer items-center justify-center gap-1.5 bg-white font-medium text-gray-700 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 " + FOCUS +
    " disabled:cursor-not-allowed disabled:text-gray-500 disabled:opacity-40 disabled:shadow-none disabled:hover:bg-white dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/10 dark:hover:bg-white/20 dark:disabled:text-gray-400 dark:disabled:hover:bg-white/10";
  // Library Button/Secondary md (source-card "Select", 28511:32098: 63x32, padding 6 / 10, r6, 14/20 semibold gray-700).
  var SECONDARY_MD_LIB = SECONDARY.replace("text-gray-900", "text-gray-700") + MD;
  // Section "Connect" (ERP 28554:65726, Bank 28555:48340): 38 high, padding 9 / 15, 14/20 medium, 20px plus.
  var PRIMARY_CONNECT =
    "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md bg-blue-600 px-3.75 py-2.25 text-sm/5 font-medium text-white shadow-xs hover:bg-blue-500 " + FOCUS +
    " disabled:cursor-not-allowed disabled:bg-blue-300 dark:bg-blue-500 dark:shadow-none dark:hover:bg-blue-400 dark:disabled:bg-blue-500/40 dark:disabled:text-white/60";
  var BTN = {
    primaryMd: PRIMARY + MD, primaryLg: PRIMARY + LG, primaryXl: PRIMARY_XL + XL,
    secondarySm: SECONDARY + SM, secondaryMd: SECONDARY + MD, secondaryXl: SECONDARY_XL + XL,
    dangerMd: DANGER + MD, dangerXl: DANGER + XL,
  };
  // Soft (Figma "+ Add" on Your Bank Accounts): blue-50 fill, blue text, md.
  var BTN_SOFT_MD =
    "inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1.5 text-sm font-semibold text-blue-600 hover:bg-blue-100 " + FOCUS +
    " dark:bg-blue-400/10 dark:text-blue-400 dark:hover:bg-blue-400/20";
  var LINK = "inline-flex cursor-pointer items-center gap-1.5 rounded-sm type-link text-blue-600 hover:text-blue-700 transition-colors " + FOCUS + " dark:text-blue-400 dark:hover:text-blue-300";
  // Button/Link Primary md (source cards "View Accounts →" / "Learn More", 28555:35899): 32 high, padding 6 / 10, gap 4,
  // 14/20 semibold blue-600 → hover blue-700, 18px arrow blue-500.
  var LINK_MD = "group/lnk inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1.5 text-sm/5 font-semibold text-blue-600 hover:text-blue-700 transition-colors " + FOCUS + " dark:text-blue-400 dark:hover:text-blue-300";
  // Badge Square / Large / Blue (Figma "Current connection"): 24 high, padding 2 / 8, radius 4, blue-100 + 1px blue-200, 14/20 medium blue-800.
  var BADGE_CURRENT = "inline-flex h-6 shrink-0 items-center rounded-sm bg-blue-100 px-2 py-0.5 text-sm/5 font-medium whitespace-nowrap text-blue-800 inset-ring inset-ring-blue-200 dark:bg-blue-400/10 dark:text-blue-300 dark:inset-ring-blue-400/20";
  // Inline text link inside a sentence (no flex, keeps the line).
  // Link inside a strong blue info box (ERP Step 1 "Help from Transcard →", 28513:33711): 14/20 medium blue-800.
  var LINK_INFO = "inline-flex cursor-pointer items-center gap-1.5 rounded-sm text-sm/5 font-medium text-blue-800 hover:text-blue-900 hover:underline transition-colors " + FOCUS + " dark:text-blue-300 dark:hover:text-blue-200";
  var LINK_INLINE = "cursor-pointer rounded-sm font-medium text-blue-600 hover:text-blue-700 hover:underline " + FOCUS + " dark:text-blue-400 dark:hover:text-blue-300";
  // Row options (Card details options button).
  var BTN_ICON =
    "inline-flex size-7.5 shrink-0 cursor-pointer items-center justify-center rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-500 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-hidden aria-expanded:ring-2 aria-expanded:ring-blue-600 disabled:cursor-not-allowed disabled:opacity-50 dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-gray-200 dark:focus-visible:ring-blue-400 dark:aria-expanded:ring-blue-400";
  var MENU =
    "rounded-md bg-white py-1 shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(2)] dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10 transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none";
  var MENU_ITEM =
    "flex w-full cursor-pointer items-center gap-3 p-4 text-left text-base/6 font-normal text-gray-900 hover:bg-gray-100 hover:text-gray-900 focus:outline-hidden data-focus:bg-gray-100 data-focus:text-gray-900 dark:text-gray-300 dark:hover:bg-white/5 dark:hover:text-white dark:data-focus:bg-white/5 dark:data-focus:text-white";
  // Dismiss X (CLAUDE.md rule 8 classes).
  var CLOSE_X =
    "shrink-0 rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  // Info-box dismiss (SE 5360:343203): blue X on the blue box.
  var CLOSE_X_INFO =
    "shrink-0 rounded-md p-1 text-blue-400 hover:bg-blue-100 hover:text-blue-600 dark:text-blue-300 dark:hover:bg-blue-400/20 dark:hover:text-blue-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  // Select field trigger, 40px like OBField (card-manager-linked-add.js) + chevron hover tone (lessons 2026-11-23).
  var SELECT_TRIGGER =
    "group/select grid h-10 w-full cursor-default grid-cols-1 items-center rounded-md bg-white py-0 pr-3 pl-3 text-left text-base/6 text-gray-900 shadow-xs " +
    "outline-1 -outline-offset-1 outline-gray-300 hover:outline-gray-400 " +
    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 " +
    "aria-expanded:outline-2 aria-expanded:-outline-offset-2 aria-expanded:outline-blue-600 " +
    "aria-invalid:outline-red-300 aria-invalid:hover:outline-red-400 aria-invalid:focus-visible:outline-red-600 " +
    "disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 disabled:outline-gray-200 " +
    "dark:bg-white/5 dark:text-white dark:outline-white/10 dark:hover:outline-white/20 " +
    "dark:focus-visible:outline-blue-500 dark:aria-expanded:outline-blue-500 " +
    "dark:aria-invalid:outline-red-400/50 dark:aria-invalid:focus-visible:outline-red-500 " +
    "dark:disabled:bg-white/10 dark:disabled:text-gray-500 dark:disabled:outline-white/5";
  var SELECT_OPTIONS =
    // max-h-64: the six banks fit without a scroll (Figma 28555:49624).
    "max-h-64 w-(--button-width) overflow-auto rounded-md bg-white py-1 divide-y divide-gray-100 dark:divide-white/5 text-base shadow-lg outline-1 outline-black/5 " +
    "[--anchor-gap:--spacing(1)] transition transition-discrete data-closed:opacity-0 " +
    "data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in " +
    "motion-reduce:transition-none dark:bg-gray-800 dark:outline-white/10";
  var SELECT_OPTION =
    "group/option relative block cursor-default py-2 pr-4 pl-3 text-gray-900 select-none " +
    "hover:bg-gray-100 focus:bg-gray-100 focus:outline-hidden aria-selected:bg-gray-100 " +
    "dark:text-white dark:hover:bg-white/10 dark:focus:bg-white/10 dark:aria-selected:bg-white/10";
  // Read-only value field (API details): OBField look, gray fill.
  // Figma 28565:43580: read-only values gray-500.
  var READONLY_EXTRA = " read-only:bg-gray-50 read-only:text-gray-500 dark:read-only:bg-white/10 dark:read-only:text-gray-400 truncate";

  // Badges (Tailwind Plus small badge, rounded-md; dark = {c}-400/10 + ring {c}-400/20).
  var BADGE = "inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-xs/4 font-medium inset-ring ";
  var BADGE_TONE = {
    blue: "bg-blue-50 text-blue-700 inset-ring-blue-700/10 dark:bg-blue-400/10 dark:text-blue-400 dark:inset-ring-blue-400/30",
    green: "bg-green-50 text-green-700 inset-ring-green-600/20 dark:bg-green-400/10 dark:text-green-400 dark:inset-ring-green-500/20",
    red: "bg-red-50 text-red-700 inset-ring-red-600/10 dark:bg-red-400/10 dark:text-red-400 dark:inset-ring-red-400/20",
    amber: "bg-yellow-50 text-yellow-800 inset-ring-yellow-600/20 dark:bg-yellow-400/10 dark:text-yellow-500 dark:inset-ring-yellow-400/20",
    gray: "bg-gray-50 text-gray-600 inset-ring-gray-500/10 dark:bg-gray-400/10 dark:text-gray-400 dark:inset-ring-gray-400/20",
  };

  // Section card inside the tab body (Figma: white card, gray-200 border, soft shadow).
  var CARD = "flex flex-col gap-4 rounded-lg border border-gray-200 bg-white p-4 shadow-xs sm:p-6 dark:border-white/10 dark:bg-white/5 dark:shadow-none";
  var DIVIDER = "border-t border-gray-200 dark:border-white/10";
  // Table/Cell (28555:33004, 28619:77297): header 40 high padding 12 / 16, body padding 16 (row 52).
  var TH = "px-4 py-3 text-left type-overline text-tertiary whitespace-nowrap";
  var TD = "px-4 py-4 type-body text-secondary whitespace-nowrap";
  // Primary cell (account / e-mail / Client ID): 14/20 medium gray-900.
  var TD_MAIN = "px-4 py-4 text-sm/5 font-medium text-gray-900 whitespace-nowrap dark:text-white";
  // Bank table body cells (Figma Table/Cell/Body 28555:65417): Inter Regular 14/20 gray-500, plain sans figures.
  var TD_MUTED = "px-4 py-4 type-body text-gray-500 whitespace-nowrap dark:text-gray-400";

  /* ---------- icons ---------- */

  var ICON = {
    userPlus: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path d="M10 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM1.615 16.428a1.224 1.224 0 0 1-.569-1.175 6.002 6.002 0 0 1 11.908 0c.058.467-.172.92-.57 1.174A9.953 9.953 0 0 1 7 18a9.953 9.953 0 0 1-5.385-1.572ZM16.25 5.75a.75.75 0 0 0-1.5 0v2h-2a.75.75 0 0 0 0 1.5h2v2a.75.75 0 0 0 1.5 0v-2h2a.75.75 0 0 0 0-1.5h-2v-2Z" /></svg>',
    plus: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" /></svg>',
    arrowRight: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4"><path fill-rule="evenodd" d="M2 8a.75.75 0 0 1 .75-.75h8.69L8.22 4.03a.75.75 0 0 1 1.06-1.06l4.5 4.5a.75.75 0 0 1 0 1.06l-4.5 4.5a.75.75 0 0 1-1.06-1.06l3.22-3.22H2.75A.75.75 0 0 1 2 8Z" clip-rule="evenodd" /></svg>',
    chevronLeft: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M11.78 5.22a.75.75 0 0 1 0 1.06L8.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06l-4.25-4.25a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0Z" clip-rule="evenodd" /></svg>',
    chevronRight: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>',
    selector: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="col-start-1 row-start-1 size-5 self-center justify-self-end text-gray-400 group-hover/select:text-gray-500 dark:text-gray-500 dark:group-hover/select:text-gray-300"><path fill-rule="evenodd" clip-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" /></svg>',
    // Heroicons 16 chevron-up-down (shell.js selector; Figma "Who do you bank with?" 28555:48833 / 28555:49624).
    selectorUpDown: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="col-start-1 row-start-1 size-5 self-center justify-self-end text-gray-400 group-hover/select:text-gray-500 dark:text-gray-500 dark:group-hover/select:text-gray-300"><path fill-rule="evenodd" clip-rule="evenodd" d="M5.22 10.22a.75.75 0 0 1 1.06 0L8 11.94l1.72-1.72a.75.75 0 1 1 1.06 1.06l-2.25 2.25a.75.75 0 0 1-1.06 0l-2.25-2.25a.75.75 0 0 1 0-1.06ZM10.78 5.78a.75.75 0 0 1-1.06 0L8 4.06 6.28 5.78a.75.75 0 0 1-1.06-1.06l2.25-2.25a.75.75 0 0 1 1.06 0l2.25 2.25a.75.75 0 0 1 0 1.06Z" /></svg>',
    infoMini: function (cls) { return '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" clip-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" /></svg>'; },
    warnMini: function (cls) { return '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" clip-rule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" /></svg>'; },
    checkCircle: function (cls) { return '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" clip-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" /></svg>'; },
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" class="size-5"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>',
    dots: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path d="M10 3a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3ZM10 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3ZM11.5 15.5a1.5 1.5 0 1 0-3 0 1.5 1.5 0 0 0 3 0Z" /></svg>',
    refresh: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" d="M15.312 11.424a5.5 5.5 0 0 1-9.201 2.466l-.312-.311h2.433a.75.75 0 0 0 0-1.5H3.989a.75.75 0 0 0-.75.75v4.242a.75.75 0 0 0 1.5 0v-2.43l.31.31a7 7 0 0 0 11.712-3.138.75.75 0 0 0-1.449-.39Zm1.23-3.723a.75.75 0 0 0 .219-.53V2.929a.75.75 0 0 0-1.5 0V5.36l-.31-.31A7 7 0 0 0 3.239 8.188a.75.75 0 1 0 1.448.389A5.5 5.5 0 0 1 13.89 6.11l.311.31h-2.432a.75.75 0 0 0 0 1.5h4.243a.75.75 0 0 0 .53-.219Z" clip-rule="evenodd" /></svg>',
    sliders: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 text-gray-400 dark:text-gray-500"><path d="M17 2.75a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5ZM17 15.75a.75.75 0 0 0-1.5 0v1.5a.75.75 0 0 0 1.5 0v-1.5ZM3.75 15a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5a.75.75 0 0 1 .75-.75ZM4.5 2.75a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5ZM10 11a.75.75 0 0 1 .75.75v5.5a.75.75 0 0 1-1.5 0v-5.5A.75.75 0 0 1 10 11ZM10.75 2.75a.75.75 0 0 0-1.5 0v1.5a.75.75 0 0 0 1.5 0v-1.5ZM10 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM3.75 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM16.25 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z" /></svg>',
    progress: function (cls) { return '<svg viewBox="0 0 20 20" fill="none" aria-hidden="true" class="' + cls + '"><circle cx="10" cy="10" r="7.25" stroke="currentColor" stroke-opacity=".3" stroke-width="1.5" /><path d="M10 2.75A7.25 7.25 0 0 1 17.25 10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" /></svg>'; },
    unlink: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 text-gray-400 dark:text-gray-500"><path d="M12.232 4.232a2.5 2.5 0 0 1 3.536 3.536l-1.225 1.224a.75.75 0 0 0 1.061 1.06l1.224-1.224a4 4 0 0 0-5.656-5.656l-3 3a4 4 0 0 0 .225 5.865.75.75 0 0 0 .977-1.138 2.5 2.5 0 0 1-.142-3.667l3-3Z" /><path d="M11.603 7.963a.75.75 0 0 0-.977 1.138 2.5 2.5 0 0 1 .142 3.667l-3 3a2.5 2.5 0 0 1-3.536-3.536l1.225-1.224a.75.75 0 0 0-1.061-1.06l-1.224 1.224a4 4 0 1 0 5.656 5.656l3-3a4 4 0 0 0-.225-5.865Z" /><path d="M2.22 2.22a.75.75 0 0 1 1.06 0l14.5 14.5a.75.75 0 1 1-1.06 1.06L2.22 3.28a.75.75 0 0 1 0-1.06Z" /></svg>',
    pencil: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4"><path d="M13.488 2.513a1.75 1.75 0 0 0-2.475 0L6.75 6.774a2.75 2.75 0 0 0-.596.892l-.848 2.047a.75.75 0 0 0 .98.98l2.047-.848a2.75 2.75 0 0 0 .892-.596l4.261-4.262a1.75 1.75 0 0 0 0-2.474Z" /><path d="M4.75 3.5c-.69 0-1.25.56-1.25 1.25v6.5c0 .69.56 1.25 1.25 1.25h6.5c.69 0 1.25-.56 1.25-1.25V9A.75.75 0 0 1 14 9v2.25A2.75 2.75 0 0 1 11.25 14h-6.5A2.75 2.75 0 0 1 2 11.25v-6.5A2.75 2.75 0 0 1 4.75 2H7a.75.75 0 0 1 0 1.5H4.75Z" /></svg>',
    // Heroicons 20 solid pencil (Figma 28619:71150 field edit icon).
    // Figma "heroicons-solid/pencil" 18px in the Edit Button/Secondary md (28555:34251, 28623:40896), paths as exported, gray-500.
    pencilEdit: '<svg viewBox="0 0 18 18" fill="currentColor" aria-hidden="true" class="size-4.5 text-gray-500 dark:text-gray-400"><path d="M16.2984 1.70163C15.5295 0.932789 14.283 0.932789 13.5141 1.70163L12.6463 2.5695L15.4305 5.35373L16.2984 4.48587C17.0672 3.71702 17.0672 2.47048 16.2984 1.70163Z" /><path d="M14.635 6.14923L11.8508 3.365L2.73766 12.4781C2.27507 12.9407 1.93502 13.5113 1.74826 14.1383L1.14842 16.1519C1.08946 16.3499 1.14372 16.5642 1.28977 16.7102C1.43581 16.8563 1.65015 16.9106 1.8481 16.8516L3.86177 16.2517C4.48875 16.065 5.05931 15.7249 5.5219 15.2623L14.635 6.14923Z" /></svg>',
    // Figma "Icon20/Solid/Arrow narrow right" 18px in Button/Link Primary md, blue-500.
    arrowNarrow: '<svg viewBox="0 0 18 18" fill="currentColor" aria-hidden="true" class="size-4.5 text-blue-500 group-hover/lnk:text-blue-700 dark:text-blue-400 dark:group-hover/lnk:text-blue-300"><path fill-rule="evenodd" clip-rule="evenodd" d="M11.0634 4.7636C11.4149 4.41213 11.9847 4.41213 12.3362 4.7636L15.9362 8.3636C16.2877 8.71508 16.2877 9.28492 15.9362 9.6364L12.3362 13.2364C11.9847 13.5879 11.4149 13.5879 11.0634 13.2364C10.7119 12.8849 10.7119 12.3151 11.0634 11.9636L13.127 9.9H2.69981C2.20275 9.9 1.7998 9.49706 1.7998 9C1.7998 8.50294 2.20275 8.1 2.69981 8.1H13.127L11.0634 6.0364C10.7119 5.68492 10.7119 5.11508 11.0634 4.7636Z" /></svg>',
    pencilPlain: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path d="m2.695 14.762-1.262 3.155a.5.5 0 0 0 .65.65l3.155-1.262a4 4 0 0 0 1.343-.886L17.5 5.501a2.121 2.121 0 0 0-3-3L3.58 13.419a4 4 0 0 0-.885 1.343Z" /></svg>',
    search: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 shrink-0 text-blue-600 dark:text-blue-400"><path fill-rule="evenodd" d="M9.965 11.026a5 5 0 1 1 1.06-1.06l2.755 2.754a.75.75 0 1 1-1.06 1.06l-2.755-2.754ZM10.5 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z" clip-rule="evenodd" /></svg>',
    // SMART System eye / eye-slash (payables-pay.html #pp-orig-bank-reveal-btn), gray inside a field.
    eye: '<svg data-icon="reveal" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-5"><path d="M8 10C9.10457 10 10 9.10457 10 8C10 6.89543 9.10457 6 8 6C6.89543 6 6 6.89543 6 8C6 9.10457 6.89543 10 8 10Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M0.882274 7.63113C1.87378 4.65047 4.68527 2.5 8.00035 2.5C11.3139 2.5 14.1243 4.64848 15.117 7.62697C15.1973 7.86768 15.1973 8.12812 15.1172 8.36887C14.1257 11.3495 11.3142 13.5 7.99918 13.5C4.68565 13.5 1.87522 11.3515 0.882492 8.37303C0.802265 8.13233 0.802188 7.87188 0.882274 7.63113ZM11.5 8C11.5 9.933 9.933 11.5 8 11.5C6.067 11.5 4.5 9.933 4.5 8C4.5 6.067 6.067 4.5 8 4.5C9.933 4.5 11.5 6.067 11.5 8Z"/></svg>',
    eyeSlash: '<svg data-icon="hide" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="hidden size-5"><path d="M2.35355 1.64645C2.15829 1.45118 1.84171 1.45118 1.64645 1.64645C1.45118 1.84171 1.45118 2.15829 1.64645 2.35355L13.6464 14.3536C13.8417 14.5488 14.1583 14.5488 14.3536 14.3536C14.5488 14.1583 14.5488 13.8417 14.3536 13.6464L2.35355 1.64645Z"/><path d="M15.1172 8.36887C14.7546 9.45913 14.1484 10.4383 13.3631 11.2418L11.2975 9.17615C11.4286 8.80857 11.5 8.41262 11.5 8C11.5 6.067 9.933 4.5 8 4.5C7.58738 4.5 7.19143 4.5714 6.82385 4.70253L5.17265 3.05133C6.04522 2.69587 6.99985 2.5 8.00035 2.5C11.3139 2.5 14.1243 4.64848 15.117 7.62697C15.1973 7.86768 15.1973 8.12812 15.1172 8.36887Z"/><path d="M10.5 8C10.5 8.12011 10.4915 8.23824 10.4752 8.35383L7.64617 5.52485C7.76176 5.50847 7.87989 5.5 8 5.5C9.38071 5.5 10.5 6.61929 10.5 8Z"/><path d="M8.35383 10.4752L5.52485 7.64617C5.50847 7.76176 5.5 7.87989 5.5 8C5.5 9.38071 6.61929 10.5 8 10.5C8.12011 10.5 8.23824 10.4915 8.35383 10.4752Z"/><path d="M4.5 8C4.5 7.58738 4.5714 7.19143 4.70253 6.82385L2.63662 4.75794C1.85124 5.56148 1.24498 6.54076 0.882274 7.63113C0.802188 7.87188 0.802265 8.13233 0.882492 8.37303C1.87522 11.3515 4.68565 13.5 7.99918 13.5C8.9998 13.5 9.95455 13.3041 10.8272 12.9485L9.17615 11.2975C8.80857 11.4286 8.41262 11.5 8 11.5C6.067 11.5 4.5 9.933 4.5 8Z"/></svg>',
    // Heroicons 24 solid exclamation-triangle (Figma confirm dialogs 28555:37239, 28565:35978, 28565:43789: filled triangle).
    triangleSolid: function (cls) { return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" clip-rule="evenodd" d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003ZM12 8.25a.75.75 0 0 1 .75.75v3.75a.75.75 0 0 1-1.5 0V9a.75.75 0 0 1 .75-.75Zm0 8.25a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Z" /></svg>'; },
    // Heroicons 16 solid calendar (Figma 28513:34370 / 28555:34251 "Connection Validity" chip). TODO(confirm) icon node.
    calendar: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 shrink-0 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" clip-rule="evenodd" d="M4 1.75a.75.75 0 0 1 1.5 0V3h5V1.75a.75.75 0 0 1 1.5 0V3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2V1.75ZM4.5 6a1 1 0 0 0-1 1v4.5a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-7Z" /></svg>',
  };

  /**
   * SMART System duotone icons, the vectors of the Figma assets (Icon24/Duotone/*): communication-10 (ERP), DownloadedFile
   * (Batch), Attachment2 (API) from "SE/Connector/Logo" 28511:32735 (src/assets/smart-enroll/source-*.svg) and finance-4
   * (bank) from src/assets/vendors/method-ach.svg. Drawn in currentColor (secondary layer 30 %) so one icon serves the gray
   * dialog header (28517:37945), the gray empty states (28554:65726, 28511:32098) and dark mode.
   * Replacing an icon set? grep every duo( / tile( call site before removing an entry.
   */
  var DUO = {
    erp: ["0 0 23.2727 23.2727",
      '<path opacity="0.3" d="M7.75758 7.75757C7.75758 7.17576 8.14545 6.78788 8.72727 6.78788H15.5152V2.90909C15.5152 2.32727 15.1273 1.93939 14.5455 1.93939H2.90909C2.32727 1.93939 1.93939 2.32727 1.93939 2.90909V12.6061C1.93939 13.1879 2.32727 13.5758 2.90909 13.5758H4.84848V15.6121C4.84848 16.2909 5.62423 16.5818 6.10908 16.097L7.75758 14.4485V7.75757Z"/>' +
      '<path d="M21.3333 7.75758V17.4545C21.3333 18.0364 20.9455 18.4242 20.3636 18.4242H18.4242V20.4606C18.4242 21.1394 17.6485 21.4303 17.1636 20.9455L14.5455 18.3273H8.72727C8.14545 18.3273 7.75758 17.9394 7.75758 17.3576V7.66063C7.75758 7.07881 8.14545 6.69093 8.72727 6.69093H20.3636C20.9455 6.7879 21.3333 7.17576 21.3333 7.75758ZM18.4242 10.6667C18.4242 10.0848 18.0364 9.69697 17.4545 9.69697H11.6364C11.0545 9.69697 10.6667 10.0848 10.6667 10.6667C10.6667 11.2485 11.0545 11.6364 11.6364 11.6364H17.4545C18.0364 11.6364 18.4242 11.2485 18.4242 10.6667ZM16.4848 14.5455C16.4848 13.9636 16.097 13.5758 15.5152 13.5758H11.6364C11.0545 13.5758 10.6667 13.9636 10.6667 14.5455C10.6667 15.1273 11.0545 15.5152 11.6364 15.5152H15.5152C16.097 15.5152 16.4848 15.1273 16.4848 14.5455Z"/>'],
    batch: ["0 0 23.2727 23.2727",
      '<path opacity="0.3" d="M5.67965 1.93939H13.3202C13.6641 1.93939 13.9969 2.06127 14.2595 2.28338L18.8787 6.19049C19.2055 6.46686 19.3939 6.87309 19.3939 7.30104V19.4747C19.3939 21.211 19.3741 21.3333 17.5931 21.3333H5.67965C3.89862 21.3333 3.87879 21.211 3.87879 19.4747V3.79798C3.87879 2.0617 3.89862 1.93939 5.67965 1.93939Z"/>' +
      '<path fill-rule="evenodd" clip-rule="evenodd" d="M14.4364 11.4722H12.5392V9.52535C12.5392 9.25757 12.3221 9.0405 12.0543 9.0405H11.062C10.7943 9.0405 10.5772 9.25757 10.5772 9.52535V11.4722H8.68001C8.41224 11.4722 8.19516 11.6893 8.19516 11.957C8.19516 12.0718 8.23584 12.1828 8.30998 12.2703L11.1882 15.6698C11.3612 15.8741 11.6671 15.8995 11.8715 15.7265C11.8919 15.7092 11.9109 15.6902 11.9282 15.6698L14.8064 12.2703C14.9794 12.066 14.954 11.76 14.7497 11.587C14.6621 11.5129 14.5511 11.4722 14.4364 11.4722Z"/>'],
    api: ["0 0 23.2727 23.2727",
      '<path opacity="0.3" fill-rule="evenodd" clip-rule="evenodd" d="M9.57932 12.322L7.52229 14.3791C7.1436 14.7578 7.1436 15.3717 7.52229 15.7504C7.90098 16.1291 8.51496 16.1291 8.89365 15.7504L10.9507 13.6934L11.6364 14.3791C12.3937 15.1365 12.3937 16.3644 11.6364 17.1218L8.89365 19.8645C8.13627 20.6219 6.90831 20.6219 6.15093 19.8645L3.40821 17.1218C2.65083 16.3644 2.65083 15.1365 3.40821 14.3791L6.15093 11.6364C6.90831 10.879 8.13626 10.879 8.89365 11.6364L9.57932 12.322Z"/>' +
      '<path fill-rule="evenodd" clip-rule="evenodd" d="M13.6934 10.9507L15.7504 8.89365C16.1291 8.51496 16.1291 7.90098 15.7504 7.52229C15.3717 7.1436 14.7578 7.1436 14.3791 7.52229L12.322 9.57933L11.6364 8.89365C10.879 8.13627 10.879 6.90831 11.6364 6.15093L14.3791 3.40821C15.1365 2.65083 16.3644 2.65083 17.1218 3.40821L19.8645 6.15093C20.6219 6.90831 20.6219 8.13626 19.8645 8.89365L17.1218 11.6364C16.3644 12.3937 15.1365 12.3937 14.3791 11.6364L13.6934 10.9507Z"/>' +
      '<path opacity="0.3" fill-rule="evenodd" clip-rule="evenodd" d="M4.09389 4.09389C4.47258 3.7152 5.08656 3.7152 5.46525 4.09389L6.83661 5.46525C7.2153 5.84394 7.2153 6.45792 6.83661 6.83661C6.45792 7.2153 5.84394 7.2153 5.46525 6.83661L4.09389 5.46525C3.7152 5.08656 3.7152 4.47258 4.09389 4.09389ZM9.06002 1.46882C9.59557 1.46882 10.0297 1.90297 10.0297 2.43852L10.0297 4.37791C10.0297 4.91346 9.59557 5.34761 9.06002 5.34761C8.52447 5.34761 8.09032 4.91346 8.09032 4.37791L8.09032 2.43852C8.09032 1.90297 8.52447 1.46882 9.06002 1.46882ZM1.63519 8.89365C1.63519 8.3581 2.06934 7.92395 2.60489 7.92395L4.54428 7.92395C5.07983 7.92395 5.51398 8.3581 5.51398 8.89365C5.51398 9.4292 5.07983 9.86334 4.54428 9.86334L2.60489 9.86334C2.06934 9.86334 1.63519 9.4292 1.63519 8.89365Z"/>' +
      '<path opacity="0.3" fill-rule="evenodd" clip-rule="evenodd" d="M19.0612 19.0612C19.4399 18.6825 19.4399 18.0685 19.0612 17.6898L17.6898 16.3185C17.3111 15.9398 16.6972 15.9398 16.3185 16.3185C15.9398 16.6972 15.9398 17.3111 16.3185 17.6898L17.6898 19.0612C18.0685 19.4399 18.6825 19.4399 19.0612 19.0612ZM21.6863 14.0951C21.6863 13.5595 21.2521 13.1254 20.7166 13.1254L18.7772 13.1254C18.2416 13.1254 17.8075 13.5595 17.8075 14.0951C17.8075 14.6306 18.2416 15.0648 18.7772 15.0648L20.7166 15.0648C21.2521 15.0648 21.6863 14.6306 21.6863 14.0951ZM14.2614 21.5199C14.797 21.5199 15.2311 21.0857 15.2311 20.5502V18.6108C15.2311 18.0753 14.797 17.6411 14.2614 17.6411C13.7259 17.6411 13.2917 18.0753 13.2917 18.6108L13.2917 20.5502C13.2917 21.0857 13.7259 21.5199 14.2614 21.5199Z"/>'],
    bank: ["0 0 18 18",
      '<path d="M15 14.7938V14.0438C15 13.5938 14.7 13.2938 14.25 13.2938H3.75C3.3 13.2938 3 13.5938 3 14.0438V14.7938H2.25C1.8 14.7938 1.5 15.0938 1.5 15.5438V16.2938H16.5V15.5438C16.5 15.0938 16.2 14.7938 15.75 14.7938H15Z"/>' +
      '<path opacity="0.3" d="M16.5 5.04375V5.79375C16.5 6.24375 16.2 6.54375 15.75 6.54375H13.5C13.95 6.54375 14.25 6.84375 14.25 7.29375C14.25 7.74375 13.95 8.04375 13.5 8.04375V11.7938C13.95 11.7938 14.25 12.0938 14.25 12.5438V13.2938H11.25V12.5438C11.25 12.0938 11.55 11.7938 12 11.7938V8.04375C11.55 8.04375 11.25 7.74375 11.25 7.29375C11.25 6.84375 11.55 6.54375 12 6.54375H9.75C10.2 6.54375 10.5 6.84375 10.5 7.29375C10.5 7.74375 10.2 8.04375 9.75 8.04375V11.7938C10.2 11.7938 10.5 12.0938 10.5 12.5438V13.2938H7.5V12.5438C7.5 12.0938 7.8 11.7938 8.25 11.7938V8.04375C7.8 8.04375 7.5 7.74375 7.5 7.29375C7.5 6.84375 7.8 6.54375 8.25 6.54375H6C6.45 6.54375 6.75 6.84375 6.75 7.29375C6.75 7.74375 6.45 8.04375 6 8.04375V11.7938C6.45 11.7938 6.75 12.0938 6.75 12.5438V13.2938H3.75V12.5438C3.75 12.0938 4.05 11.7938 4.5 11.7938V8.04375C4.05 8.04375 3.75 7.74375 3.75 7.29375C3.75 6.84375 4.05 6.54375 4.5 6.54375H2.25C1.8 6.54375 1.5 6.24375 1.5 5.79375V5.04375L8.25 1.66875C8.7 1.44375 9.3 1.44375 9.825 1.66875L16.5 5.04375ZM9 2.79375C8.4 2.79375 7.875 3.31875 7.875 3.91875C7.875 4.51875 8.4 5.04375 9 5.04375C9.6 5.04375 10.125 4.51875 10.125 3.91875C10.125 3.31875 9.6 2.79375 9 2.79375Z"/>'],
  };

  function duo(name, cls) {
    var d = DUO[name];
    if (!d) throw new Error("connectors.js: no duotone icon '" + name + "'");
    return '<svg viewBox="' + d[0] + '" fill="currentColor" aria-hidden="true" class="' + cls + '">' + d[1] + "</svg>";
  }

  // Figma "SE/Connector/Logo" tiles (28511:32735: Gradient/Dark Blue tile + white duotone icon) as assets
  // src/assets/smart-enroll/source-{erp,batch,api,bank}.svg. size: "sm" 32 (default) · "md" 40 · "lg" 48.
  var TILE_SIZE = { sm: "size-8 rounded-md", md: "size-10 rounded-lg", xl: "size-11 rounded-lg", lg: "size-12 rounded-lg" };
  function tile(name, size) {
    if (!DUO[name]) throw new Error("connectors.js: no tile '" + name + "'");
    return '<img src="../../assets/smart-enroll/source-' + name + '.svg?v=20261202b" alt="" width="32" height="32" class="' +
      TILE_SIZE[size || "sm"] + ' shrink-0 dark:ring-1 dark:ring-white/10" />';
  }

  /* ---------- helpers ---------- */

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function $(sel, scope) { return (scope || document).querySelector(sel); }

  function toast(message, tone) {
    if (typeof window.showGlobalTopToast === "function") window.showGlobalTopToast(message, { tone: tone || "success" });
  }

  function readOnly() { return SE && SE.isReadOnly ? SE.isReadOnly() : false; }

  var shellData = null;
  function biz() { return ((shellData && shellData.businesses) || [])[0] || { name: "Your business", legalName: "Your business" }; }
  function applicant() { return (shellData && shellData.applicant) || { email: "" }; }

  // Bank Step 1 address follows the Country like Business Information / Ownership: US states, Canada provinces, UK none.
  var BANK_COUNTRIES = { US: "United States", GB: "United Kingdom", CA: "Canada" };
  var US_STATES = ["Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware", "District of Columbia",
    "Florida", "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana", "Maine", "Maryland",
    "Massachusetts", "Michigan", "Minnesota", "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey",
    "New Mexico", "New York", "North Carolina", "North Dakota", "Ohio", "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island",
    "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont", "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming"];
  var CA_PROVINCES = ["Alberta", "British Columbia", "Manitoba", "New Brunswick", "Newfoundland and Labrador", "Northwest Territories",
    "Nova Scotia", "Nunavut", "Ontario", "Prince Edward Island", "Quebec", "Saskatchewan", "Yukon"];
  function bankStates(country) { return country === "United Kingdom" ? null : country === "Canada" ? CA_PROVINCES : US_STATES; }

  // Bank Step 1 prefill (Andrian 2026-12-02): the active business's saved Business Information
  // (sessionStorage SmartEnroll.storageKey('business-information') = { <businessId>: model }); a field BI has no value for stays empty.
  function bizInfo() {
    var b = SE && SE.getBusiness ? SE.getBusiness() : null;
    var all = null;
    try { all = JSON.parse(window.sessionStorage.getItem(SE.storageKey("business-information"))); } catch (e) { all = null; }
    var m = (all && b && all[b.id]) || {};
    var s = function (v) { return typeof v === "string" ? v.trim() : ""; };
    var country = BANK_COUNTRIES[s(m.country).toUpperCase()] || "United States";
    var states = bankStates(country);
    return {
      holder: s(m.legalName),
      address: [s(m.address), s(m.address2), s(m.city)].filter(Boolean).join(", "),
      country: country,
      state: states && states.indexOf(s(m.state)) > -1 ? s(m.state) : "",
      zip: s(m.zip),
    };
  }

  function bankStateField(d) {
    var states = bankStates(d.country) || [];
    return selectField({ id: "sec-bank-state", label: "State / Province", placeholder: "Select a state", value: d.state, options: states.map(function (s) { return { value: s, label: s }; }) });
  }

  function sourceById(id) { return (data.sources || []).filter(function (s) { return s.id === id; })[0]; }
  function providerById(id) { return (data.providers || []).filter(function (p) { return p.id === id; })[0]; }
  function bankById(id) { return (data.banks || []).filter(function (b) { return b.id === id; })[0]; }

  function mask(value) {
    var v = String(value || "");
    return v ? "******" + v.slice(-4) : "";
  }

  function initials(name) {
    return String(name || "").split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join("");
  }

  function badge(tone, label, icon) {
    return '<span class="' + BADGE + BADGE_TONE[tone] + '">' + (icon || "") + esc(label) + "</span>";
  }

  // SE Connector Status (4515:353665): h20, radius 4, 1px border, 100/200/800 colour family.
  var STATUS_BADGE = "inline-flex h-5 shrink-0 items-center gap-1 rounded-sm border px-1.5 text-xs/4 font-medium whitespace-nowrap ";
  var STATUS_TONE = {
    green: "border-green-200 bg-green-100 text-green-800 dark:border-green-500/20 dark:bg-green-400/10 dark:text-green-400",
    blue: "border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-300",
    yellow: "border-yellow-200 bg-yellow-100 text-yellow-800 dark:border-yellow-400/20 dark:bg-yellow-400/10 dark:text-yellow-500",
  };
  function statusBadge(status) {
    var t = status === "connected" ? ["green", "Connected", ICON.checkCircle("size-4 text-green-500 dark:text-green-400")]
      : status === "action" ? ["yellow", "Action Required", ICON.warnMini("size-4 text-amber-500 dark:text-yellow-400")]
      // SE has no "Pending Verification" badge; nearest = "In progress" (blue). Logged as a DS row.
      : ["blue", "Pending Verification", ICON.progress("size-4 text-blue-400 dark:text-blue-400")];
    return '<span class="' + STATUS_BADGE + STATUS_TONE[t[0]] + '">' + t[2] + esc(t[1]) + "</span>";
  }

  // Button/Link Primary: md 32 high, padding 6 / 10 (Data Source / ERP headers 28511:32098, 28554:65726); sm 28, padding 4 / 8
  // (API 28565:34173, Bank 28619:77297).
  function inviteLink(where, label, size) {
    var pad = size === "sm" ? "rounded-md px-2 py-1" : "rounded-md px-2.5 py-1.5";
    return '<button type="button" data-se-invite="' + esc(where) + '" class="' + LINK.replace("rounded-sm", pad) + '">' + esc(label || "Invite someone to help") + ICON.userPlus + "</button>";
  }

  // Information circle + tooltip (components skill; same markup as shell.js infoTip, end-aligned).
  function infoTip(id, label, text) {
    return (
      '<span class="group/info relative inline-flex size-5 shrink-0 items-center justify-center">' +
      '<span tabindex="0" role="button" aria-describedby="' + esc(id) + '" class="inline-flex cursor-help rounded-full text-gray-400 hover:text-gray-900 focus-visible:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:text-white dark:focus-visible:text-white dark:focus-visible:outline-blue-400">' +
      '<span class="sr-only">' + esc(label) + "</span>" + ICON.infoMini("size-4.5") + "</span>" +
      '<span id="' + esc(id) + '" role="tooltip" class="pointer-events-none invisible absolute top-full right-0 z-30 -mr-1 mt-3 w-max max-w-64 sm:max-w-[343px] rounded-lg bg-gray-900 p-3 text-left text-sm/5 font-normal text-gray-100 opacity-0 shadow-xs transition-opacity duration-150 group-hover/info:visible group-hover/info:opacity-100 group-has-focus-visible/info:visible group-has-focus-visible/info:opacity-100 before:absolute before:-top-1 before:right-1.5 before:size-3 before:rotate-45 before:rounded-[2px] before:bg-inherit dark:bg-gray-950 dark:ring-1 dark:ring-white/10">' +
      esc(text) + "</span></span>"
    );
  }

  function guideLink(label, href) {
    return '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer" class="' + LINK_INLINE + '">' + esc(label) + '<span class="sr-only"> (opens in a new tab)</span></a>';
  }

  /* ---------- state ---------- */

  function storageKey() { return SE.storageKey(TAB); }

  function load() {
    try {
      var saved = JSON.parse(window.sessionStorage.getItem(storageKey()));
      if (saved && typeof saved === "object") {
        state.source = saved.source || null;
        state.view = saved.view || "choices";
        state.erp = saved.erp || null;
        state.api = saved.api || null;
        state.banks = Array.isArray(saved.banks) ? saved.banks : [];
      }
    } catch (e) { /* keep defaults */ }
  }

  function save() {
    try { window.sessionStorage.setItem(storageKey(), JSON.stringify(state)); } catch (e) { /* private mode */ }
  }

  function bankConnected() { return state.banks.some(function (b) { return b.status === "connected"; }); }
  function isComplete() { return !!state.source && bankConnected(); }

  function commit(opts) {
    save();
    SE.setProgress(TAB, {
      required: 2,
      filled: (state.source ? 1 : 0) + (bankConnected() ? 1 : 0),
      // Tab status tooltip checklist (Andrian 2026-11-30 screenshot).
      items: [
        { title: "ERP/Accounting Software", text: "Connect in order to create payments against invoices in your accounting software.", done: !!state.source },
        { title: "Bank Account", text: "Originate payments and deposit payments directly into your bank account.", done: bankConnected() },
      ],
    });
    document.dispatchEvent(new CustomEvent("smart-enroll:connectors-change", {
      detail: { complete: isComplete(), source: state.source, bankConnected: bankConnected() },
    }));
    if (!opts || opts.draw !== false) draw(opts && opts.focus);
  }

  /* ---------- tab body ---------- */

  function render(el) {
    root = el;
    if (!root.hasAttribute("data-sec-bound")) {
      root.setAttribute("data-sec-bound", "");
      root.addEventListener("click", onClick);
    }
    draw();
  }

  function draw(focusSel) {
    if (!root || !data) return;
    root.innerHTML =
      '<div class="flex flex-col gap-6">' +
      dataSourceHtml() +
      bankHtml() +
      // T9 (Cross-Border FX Provider) fills this slot; see the header comment.
      '<div data-se-fx-slot hidden></div>' +
      "</div>";
    if (focusSel) {
      var target = root.querySelector(focusSel);
      if (target) target.focus();
    }
    document.dispatchEvent(new CustomEvent("smart-enroll:connectors-rendered", { detail: { slot: fxSlot(), root: root } }));
  }

  function fxSlot() { return root ? root.querySelector("[data-se-fx-slot]") : null; }

  function sectionHead(id, title, actions) {
    return (
      '<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">' +
      '<h2 id="' + id + '" tabindex="-1" class="type-title-section text-default focus:outline-none">' + esc(title) + "</h2>" +
      '<div class="flex flex-wrap items-center gap-4">' + actions + "</div>" +
      "</div>"
    );
  }

  function currentStrip() {
    var c = data.copy.dataSource;
    return (
      '<p class="inline-flex flex-wrap items-center gap-y-1 self-start rounded-md bg-gray-50 p-2 type-caption text-gray-600 dark:bg-white/5 dark:text-gray-400">' +
      esc(c.current) +
      '<button type="button" data-sec="switch" class="' + LINK.replace("rounded-sm", "-my-0.5 rounded-sm px-1.5 py-0.5") + ' text-xs/4">' + esc(c.switch) + ICON.arrowRight + "</button></p>"
    );
  }

  function emptyState(iconName, title, connectAction, connectLabel) {
    var text = esc(data.copy.bank.emptyText)
      .replace("{connect}", '<button type="button" data-sec="' + connectAction + '" class="' + LINK_INLINE + '">' + esc(connectLabel) + "</button>")
      .replace("{invite}", '<button type="button" data-se-invite="connectors-empty" class="' + LINK_INLINE + '">invite someone</button>');
    if (iconName === "erp") text = text.replace("your bank account", "your accounting software");
    return (
      '<div class="mt-2 flex flex-col items-center gap-1 rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 px-6 py-6 text-center dark:border-white/15 dark:bg-white/5">' +
      duo(iconName, "mb-2 size-10 text-gray-400 dark:text-gray-500") +
      '<p class="text-lg/6 font-medium text-gray-900 dark:text-white">' + esc(title) + "</p>" +
      '<p class="type-body text-tertiary">' + text + "</p>" +
      "</div>"
    );
  }

  function dataSourceHtml() {
    var c = data.copy.dataSource;
    if (state.source === "erp" && state.view === "detail") return erpSectionHtml();
    if (state.source === "api" && state.view === "detail") return apiSectionHtml();
    var cards = data.sources.map(sourceCardHtml).join("");
    return (
      '<section aria-labelledby="sec-ds-title" class="' + CARD.replace("gap-4", "gap-6") + ' sm:pb-7">' +
      '<div class="flex flex-col gap-2">' +
      sectionHead("sec-ds-title", c.title, '<span class="flex items-center gap-1">' + inviteLink("connectors-data-source") + infoTip("sec-ds-tip", "About data source preferences", c.info) + "</span>") +
      '<p class="type-description text-tertiary">' + esc(c.text) + "</p></div>" +
      '<ul role="list" class="grid gap-4 md:grid-cols-3">' + cards + "</ul>" +
      "</section>"
    );
  }

  function sourceCardHtml(s) {
    var current = state.source === s.id;
    var text = esc(s.text).replace("{guide}", guideLink("API integration guide", data.guides.api));
    var action;
    if (!current) action = '<button type="button" data-sec="select" data-sec-source="' + s.id + '" class="' + SECONDARY_MD_LIB + '">Select<span class="sr-only"> ' + esc(s.name) + "</span></button>";
    else if (s.id === "batch") action = '<button type="button" data-sec="learn" data-sec-source="batch" class="' + LINK_MD + '">Learn More<span class="sr-only"> about Batch Data Upload</span></button>';
    else action = '<button type="button" data-sec="view" class="' + LINK_MD + '">View Accounts' + ICON.arrowNarrow + "</button>";
    return (
      '<li class="flex flex-col gap-4 rounded-lg border bg-white p-4 sm:p-6 dark:bg-white/5 ' +
      (current ? "border-blue-600 ring-1 ring-blue-600 dark:border-blue-400 dark:ring-blue-400" : "border-gray-300 dark:border-white/10") + '">' +
      '<div class="flex items-center justify-between gap-2">' + tile(s.id) + (current ? '<span class="' + BADGE_CURRENT + '">Current connection</span>' : "") + "</div>" +
      '<div class="flex flex-1 flex-col gap-1"><h3 class="type-label-large text-default">' + esc(s.name) + "</h3>" +
      '<p class="type-description text-tertiary">' + text + "</p></div>" +
      '<div class="flex">' + action + "</div>" +
      "</li>"
    );
  }

  // width: Figma Dropdown Menu width (ERP / API 239 → w-60, bank 254 → w-63.5).
  function rowMenu(label, items, width) {
    return (
      '<el-dropdown class="inline-block">' +
      '<button type="button" class="' + BTN_ICON + '"><span class="sr-only">' + esc(label) + "</span>" + ICON.dots.replace("size-5", "size-4") + "</button>" +
      '<el-menu anchor="bottom end" popover class="' + (width || "w-60") + " " + MENU + '">' +
      items.map(function (it) {
        return '<button type="button" data-sec="' + it.action + '"' + (it.id ? ' data-sec-id="' + esc(it.id) + '"' : "") + ' class="' + MENU_ITEM + '">' + it.icon + esc(it.label) + "</button>";
      }).join("") +
      "</el-menu></el-dropdown>"
    );
  }

  function erpSectionHtml() {
    var s = sourceById("erp");
    if (!state.erp) {
      return (
        '<section aria-labelledby="sec-ds-title" class="' + CARD + '">' +
        '<div class="flex flex-col gap-2">' +
        sectionHead("sec-ds-title", s.name, inviteLink("connectors-erp") +
          '<button type="button" data-sec="erp-connect" class="' + PRIMARY_CONNECT + '">' + ICON.plus + "Connect</button>") +
        '<p class="type-description text-tertiary">' + esc(s.sectionText) + "</p></div>" +
        currentStrip() +
        '<div class="' + DIVIDER + '"></div>' +
        emptyState("erp", "No accounting software added yet", "erp-connect", "Connect") +
        "</section>"
      );
    }
    var p = providerById(state.erp.provider) || {};
    return (
      '<section aria-labelledby="sec-ds-title" class="' + CARD + '">' +
      sectionHead("sec-ds-title", "Your ERP/Software accounts", inviteLink("connectors-erp")) +
      currentStrip() +
      '<div class="' + DIVIDER + '"></div>' +
      // Phones: fixed layout, ERP column hidden, the e-mail truncates to what Status + menu leave (bank table keeps the same three).
      '<div class="relative -mx-4 mt-2 overflow-x-auto sm:mx-0"><table class="min-w-full max-sm:w-full max-sm:table-fixed"><thead class="border-b border-dashed border-gray-200 dark:border-white/10"><tr>' +
      '<th scope="col" class="' + TH + '">Account</th><th scope="col" class="' + TH + ' hidden sm:table-cell sm:w-38.5">ERP</th><th scope="col" class="' + TH + ' w-44 sm:w-45">Status</th>' +
      '<th scope="col" class="w-14 p-0 sm:w-7.5"><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
      "<tr>" +
      '<td class="' + TD_MAIN + ' truncate sm:max-w-72" title="' + esc(state.erp.email) + '">' + esc(state.erp.email) + "</td>" +
      '<td class="' + TD_MUTED + ' hidden sm:table-cell">' + esc(p.name) + "</td>" +
      '<td class="' + TD + '">' + statusBadge(state.erp.status) + "</td>" +
      '<td class="py-0 pr-4 pl-0 text-right align-middle sm:pr-0">' + rowMenu("Open options for " + state.erp.email, [
        { action: "erp-refresh", label: "Refresh connection", icon: ICON.refresh },
        { action: "erp-details", label: "View Details", icon: ICON.sliders },
        { action: "erp-disconnect", label: "Disconnect", icon: ICON.unlink },
      ]) + "</td></tr>" +
      "</tbody></table></div>" +
      "</section>"
    );
  }

  function apiSectionHtml() {
    return (
      '<section aria-labelledby="sec-ds-title" class="' + CARD + '">' +
      // Figma reads "Invite someone tohHelp" here (typo) — the copy of the other sections is used.
      sectionHead("sec-ds-title", "API Keys and Credentials", inviteLink("connectors-api", null, "sm")) +
      currentStrip() +
      '<div class="' + DIVIDER + '"></div>' +
      '<div class="relative -mx-4 mt-2 overflow-x-auto sm:mx-0"><table class="min-w-full"><thead class="border-b border-dashed border-gray-200 dark:border-white/10"><tr>' +
      '<th scope="col" class="' + TH.replace("py-3", "py-2") + '">Client ID</th><th scope="col" class="w-14 p-0 sm:w-7.5"><span class="sr-only">Actions</span></th></tr></thead><tbody>' +
      '<tr><td class="' + TD_MAIN + '">' + esc(data.api.clientId) + "</td>" +
      '<td class="py-0 pr-4 pl-0 text-right align-middle sm:pr-0">' + rowMenu("Open options for the API client", [
        { action: "api-details", label: "View Details", icon: ICON.sliders },
        { action: "api-disconnect", label: "Disconnect", icon: ICON.unlink },
      ]) + "</td></tr>" +
      "</tbody></table></div>" +
      "</section>"
    );
  }

  function bankHtml() {
    var c = data.copy.bank;
    if (!state.banks.length) {
      return (
        '<section aria-labelledby="sec-bank-title" class="' + CARD + '">' +
        '<div class="flex flex-col gap-2">' +
        sectionHead("sec-bank-title", c.title, inviteLink("connectors-bank") +
          '<button type="button" data-sec="bank-connect" class="' + PRIMARY_CONNECT + '">' + ICON.plus + "Connect</button>") +
        '<p class="type-description text-tertiary">' + esc(c.text) + "</p></div>" +
        '<div class="' + DIVIDER + '"></div>' +
        emptyState("bank", c.emptyTitle, "bank-connect", "Connect") +
        "</section>"
      );
    }
    return (
      '<section aria-labelledby="sec-bank-title" class="' + CARD + '">' +
      sectionHead("sec-bank-title", c.tableTitle, inviteLink("connectors-bank", null, "sm") +
        '<button type="button" data-sec="bank-connect" class="' + BTN_SOFT_MD + '">' + ICON.plus + "Add<span class=\"sr-only\"> bank account</span></button>") +
      // Separator, then the table 24 below (28619:77297).
      '<div class="' + DIVIDER + '"></div>' +
      '<div class="relative -mx-4 mt-2 overflow-x-auto sm:mx-0"><table class="min-w-full"><thead class="border-b border-dashed border-gray-200 dark:border-white/10"><tr>' +
      // Routing number only from 2xl: the main card is ~690px wide at 1280 (details dialog shows it). Phones keep Account, Status, menu.
      [["Account", ""], ["Bank", " hidden sm:table-cell"], ["Routing number", " hidden 2xl:table-cell"], ["Account number", " hidden sm:table-cell"], ["Status", ""]].map(function (h) { return '<th scope="col" class="' + TH + h[1] + '">' + h[0] + "</th>"; }).join("") +
      '<th scope="col" class="w-14 p-0 sm:w-7.5"><span class="sr-only">Actions</span></th></tr></thead>' +
      '<tbody class="divide-y divide-gray-200 dark:divide-white/10">' + state.banks.map(bankRowHtml).join("") + "</tbody></table></div>" +
      "</section>"
    );
  }

  function bankRowHtml(b) {
    var bank = bankById(b.bankId) || {};
    var label = b.name || b.holder;
    return (
      '<tr data-sec-row="' + esc(b.id) + '" class="' + (b.status === "action" ? "bg-yellow-50/60 dark:bg-yellow-400/5" : "") + '">' +
      // The name truncates on phones / narrow cards only; from xl the column (Figma 219) takes the full name.
      '<td class="' + TD_MAIN + ' max-w-28 truncate sm:max-w-40 xl:max-w-none" title="' + esc(label) + '">' + esc(label) + "</td>" +
      '<td class="' + TD_MUTED + ' hidden sm:table-cell">' + esc(bank.name) + "</td>" +
      '<td class="' + TD_MUTED + ' hidden 2xl:table-cell"><span class="sr-only">ending in </span>' + esc(mask(b.routing)) + "</td>" +
      '<td class="' + TD_MUTED + ' hidden sm:table-cell"><span class="sr-only">ending in </span>' + esc(mask(b.account)) + "</td>" +
      '<td class="' + TD + '">' + statusBadge(b.status) + "</td>" +
      '<td class="py-0 pr-4 pl-0 text-right align-middle sm:pr-0">' + rowMenu("Open options for " + label, [
        { action: "bank-refresh", id: b.id, label: "Refresh Connection", icon: ICON.refresh },
        { action: "bank-details", id: b.id, label: "View Details", icon: ICON.sliders },
      ], "w-63.5") + "</td></tr>"
    );
  }

  /* ---------- clicks in the tab ---------- */

  function closeMenu(el) {
    var menu = el.closest("el-menu");
    if (menu && menu.hidePopover) {
      try { menu.hidePopover(); } catch (e) { /* closed */ }
      var trigger = menu.parentElement && menu.parentElement.querySelector("button");
      if (trigger) trigger.focus();
    }
  }

  function onClick(e) {
    var el = e.target.closest && e.target.closest("[data-sec]");
    if (!el || !root.contains(el)) return;
    if (readOnly()) return;
    var action = el.getAttribute("data-sec");
    var id = el.getAttribute("data-sec-id");
    closeMenu(el);
    switch (action) {
      case "select": chooseSource(el.getAttribute("data-sec-source")); break;
      case "learn": explainer("batch", { info: true }); break;
      case "view": state.view = "detail"; commit({ focus: "#sec-ds-title" }); break;
      case "switch": state.view = "choices"; commit({ focus: "#sec-ds-title" }); break;
      case "erp-connect": erpWizard(1, { provider: null }); break;
      case "erp-refresh": toast("Connection refreshed."); break;
      case "erp-details": erpDetails(); break;
      case "erp-disconnect": erpDisconnect(); break;
      case "api-details": apiDetails(); break;
      case "api-disconnect": apiDisconnect(); break;
      case "bank-connect": bankWizard({}); break;
      case "bank-refresh": toast("Connection refreshed."); break;
      case "bank-details": bankDetails(id); break;
    }
  }

  /* ---------- dialogs: shared pieces ---------- */

  function panel(width) {
    return "relative flex w-full " + width + " flex-col rounded-lg bg-white shadow-xl dark:bg-gray-900 dark:ring-1 dark:ring-white/10";
  }

  // Centered confirm / result dialog (OBModal default 512, built-in X row).
  function centered(o) {
    var icon =
      o.tone === "success" ? ICON.checkCircle("size-11 text-green-500 dark:text-green-400")
      : o.tone === "danger" ? ICON.triangleSolid("size-11 text-red-500 dark:text-red-400")
      : ICON.triangleSolid("size-11 text-amber-500 dark:text-amber-400");
    M().open(
      '<div class="flex flex-col items-center gap-6 px-6 pb-6 text-center">' + icon +
      '<div class="flex flex-col gap-2"><h2 id="' + o.id + '" class="type-title-modal text-default">' + esc(o.title) + "</h2>" +
      (o.text ? [].concat(o.text).map(function (t) { return '<p class="type-description text-tertiary">' + esc(t) + "</p>"; }).join("") : "") + "</div>" +
      (o.extra || "") + "</div>",
      o.id,
      {
        footer:
          '<div class="flex flex-col gap-4 px-6 pb-6">' +
          '<button type="button" data-sec-ok class="' + (o.tone === "danger" && !o.okPrimary ? BTN.dangerXl : BTN.primaryXl) + ' w-full">' + esc(o.ok) + "</button>" +
          (o.cancel === false ? "" : '<button type="button" data-ob-modal-close class="' + BTN.secondaryXl + ' w-full">Cancel</button>') +
          "</div>",
      }
    );
    var ok = $("[data-sec-ok]");
    ok.addEventListener("click", function () {
      M().close();
      if (o.onOk) o.onOk();
    });
  }

  // Header bar for wide dialogs (Figma "SE/Connectors/Modal/*": icon · title · Invite · Step n of N + dots · X).
  function headerBar(o) {
    var steps = "";
    if (o.step) {
      var dots = "";
      for (var i = 1; i <= o.steps; i++) {
        dots += i < o.step || (o.checkCurrent && i === o.step)
          ? ICON.checkCircle("size-5 text-blue-600 dark:text-blue-400")
          : i === o.step
            ? '<span class="inline-flex size-5 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-400/20"><span class="size-2 rounded-full bg-blue-600 dark:bg-blue-400"></span></span>'
            : '<span class="inline-flex size-5 items-center justify-center"><span class="size-2 rounded-full bg-gray-300 dark:bg-white/20"></span></span>';
      }
      // Phones: the steps take their own row under the title, so the title keeps the width and never truncates.
      steps =
        '<span class="flex items-center gap-3 max-sm:order-last max-sm:basis-full">' +
        '<span class="whitespace-nowrap text-sm/5 font-medium text-gray-900 dark:text-white">Step ' + o.step + " of " + o.steps + "</span>" +
        '<span aria-hidden="true" class="hidden items-center gap-1 sm:flex">' + dots + "</span></span>";
    }
    var invite = o.invite === false ? "" :
      '<button type="button" data-se-invite="connectors-dialog" class="' + LINK.replace("inline-flex ", "") + ' hidden sm:inline-flex">' + esc(o.invite || "Invite") + ICON.userPlus + "</button>";
    return (
      '<div data-sec-header class="flex flex-wrap items-center gap-x-3 gap-y-1 sm:flex-nowrap border-b border-gray-200 px-4 py-4 sm:min-h-16 sm:pr-4 sm:pl-6 dark:border-white/10">' +
      (o.icon ? duo(o.icon, "hidden size-6 shrink-0 text-gray-500 sm:block dark:text-gray-400") : "") +
      '<h2 id="' + o.id + '" tabindex="-1" class="min-w-0 flex-1 text-lg/6 font-medium break-words text-gray-900 focus:outline-none dark:text-white">' + esc(o.title) + "</h2>" +
      invite +
      (invite && steps ? '<span aria-hidden="true" class="hidden h-6 w-px bg-gray-200 sm:block dark:bg-white/10"></span>' : "") +
      steps +
      // No divider before the X when the bar has nothing else (bank View Details 28623:40896).
      (invite || steps ? '<span aria-hidden="true" class="hidden h-6 w-px bg-gray-200 sm:block dark:bg-white/10"></span>' : "") +
      M().closeButton("data-ob-modal-close", "shrink-0") +
      "</div>"
    );
  }

  function footerBar(left, right) {
    return '<div class="flex items-center justify-between gap-3 border-t border-gray-200 px-4 py-4 sm:px-6 sm:pt-4.75 sm:pb-5 dark:border-white/10"><div>' + (left || "") + '</div><div class="flex gap-3">' + (right || "") + "</div></div>";
  }

  function backBtn() {
    return '<button type="button" data-sec-back class="' + BTN.secondaryXl + ' sm:w-50">' + ICON.chevronLeft + "Back</button>";
  }

  /**
   * Opens a wide dialog or, when one with the same key is open, swaps its header / body / footer in place
   * (no new enter motion between steps). Returns the dialog element.
   */
  var wide = null;
  function wideDialog(key, width, header, body, footer, labelledBy) {
    var current = document.querySelector("[data-ob-modal-dialog]");
    if (wide && wide.key === key && current && current === wide.dialog && current.isConnected) {
      current.querySelector("[data-sec-header]").outerHTML = header;
      current.querySelector("[data-ob-modal-body]").innerHTML = body;
      current.querySelector("[data-ob-modal-footer]").innerHTML = footer;
      var h = current.querySelector("#" + labelledBy);
      if (h) h.focus({ preventScroll: true });
      var scroller = current.closest("[data-ob-modal]");
      if (scroller) scroller.scrollTop = 0;
      current.querySelector("[data-ob-modal-body]").scrollTop = 0;
      return current;
    }
    // Header and footer stay put, the body scrolls (Figma 1150-high frames, e.g. 28555:51801): panel capped to the
    // viewport minus OBModal's py-6 frame (no spacing step for a viewport calc; same cap OBModal documents).
    var backdrop = M().open(body, labelledBy, { bare: true, header: header, footer: footer, panelClass: panel(width) + " max-h-[calc(100dvh-3rem)]" });
    backdrop.querySelector("[data-ob-modal-body]").classList.add("overflow-y-auto", "overscroll-contain");
    wide = { key: key, dialog: backdrop.querySelector("[data-ob-modal-dialog]") };
    guardSelectEsc(backdrop);
    return wide.dialog;
  }

  // OBModal.revealField scrolls the backdrop; wide dialogs scroll their body, so bring the field into the body's view.
  function reveal(field, errorEl) {
    var scroller = field.closest("[data-ob-modal-body]");
    if (!scroller || scroller.scrollHeight <= scroller.clientHeight) { M().revealField(field, errorEl); return; }
    field.focus({ preventScroll: true });
    var view = scroller.getBoundingClientRect();
    var top = field.getBoundingClientRect().top;
    var bottom = (errorEl && !errorEl.classList.contains("hidden") ? errorEl : field).getBoundingClientRect().bottom;
    var GAP = 24;
    if (bottom + GAP > view.bottom) scroller.scrollTop += Math.min(bottom + GAP - view.bottom, top - GAP - view.top);
    else if (top - GAP < view.top) scroller.scrollTop -= view.top - (top - GAP);
  }

  // Esc inside an open el-select list closes the list only (OBModal listens for Esc on document; lessons 2026-11-18).
  function guardSelectEsc(backdrop) {
    var listOpen = false;
    backdrop.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      listOpen = Array.prototype.some.call(backdrop.querySelectorAll("el-options"), function (o) {
        try { return o.matches(":popover-open"); } catch (e) { return false; }
      });
    }, true);
    backdrop.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && listOpen) event.stopPropagation();
    });
  }

  function textField(o) {
    var f = F();
    var reveal = o.reveal;
    var input =
      '<input id="' + o.id + '" name="' + esc(o.name || o.id) + '" type="' + (reveal ? "password" : o.type || "text") + '"' +
      (o.value ? ' value="' + esc(o.value) + '"' : "") +
      (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : "") +
      (o.autocomplete ? ' autocomplete="' + o.autocomplete + '"' : ' autocomplete="off"') +
      (o.inputmode ? ' inputmode="' + o.inputmode + '"' : "") +
      (o.maxlength ? ' maxlength="' + o.maxlength + '"' : "") +
      (o.readonly ? " readonly" : "") +
      ' aria-describedby="' + o.id + '-error" class="' + f.INPUT + (reveal ? " pr-20" : " pr-10") + (o.readonly ? READONLY_EXTRA : "") + '" />';
    var eye = reveal
      ? '<button type="button" data-sec-reveal="' + o.id + '" aria-pressed="false" class="absolute inset-y-0 right-0 flex cursor-pointer items-center rounded-r-md px-3 text-gray-400 hover:text-gray-600 ' + FOCUS + ' dark:text-gray-500 dark:hover:text-gray-300">' +
        '<span class="sr-only">Show ' + esc(o.label) + "</span>" + ICON.eye + ICON.eyeSlash + "</button>"
      : "";
    return (
      '<div class="flex flex-col gap-1">' +
      '<div class="flex items-center justify-between gap-2"><label for="' + o.id + '" class="' + f.LABEL + '">' + esc(o.label) + "</label>" +
      // "Optional" corner hint: 14/20 medium gray-400 (Figma 28555:51801, 28555:57252).
      (o.optional ? '<span class="type-label text-gray-400 dark:text-gray-500">Optional</span>' : "") + (o.after || "") + "</div>" +
      '<div class="relative">' + input + f.errorIcon(reveal ? "right-11!" : "") + eye + "</div>" +
      '<p id="' + o.id + '-error" role="alert" class="hidden ' + f.ERROR_TEXT + '"></p>' +
      "</div>"
    );
  }

  function selectField(o) {
    var f = F();
    // opt.lead = HTML before the label (country flag, 28555:51801); opt.logo = brand image at the right (bank logos, 28555:49624).
    function optionContent(opt, wrap) {
      return (opt.lead || "") + '<span class="min-w-0 flex-1 ' + (wrap ? "break-words" : "truncate") + '">' + esc(opt.label) + "</span>" + (opt.logo || "");
    }
    var options = o.options.map(function (opt) {
      return '<el-option value="' + esc(opt.value) + '" class="' + (o.rich ? SELECT_OPTION.replace("py-2 pr-4 pl-3", "p-4 text-sm/5") : SELECT_OPTION) + '"' + ">" +
        '<span class="flex w-full min-w-0 items-center gap-2 ' + (o.rich ? "min-h-6 font-medium" : "font-normal") + ' group-aria-selected/option:font-semibold">' + optionContent(opt, true) + "</span></el-option>";
    }).join("");
    var picked = o.options.filter(function (opt) { return opt.value === o.value; })[0];
    return (
      '<div class="flex flex-col gap-1">' +
      '<span id="' + o.id + '-label" class="' + f.LABEL + '">' + esc(o.label) + "</span>" +
      '<el-select id="' + o.id + '" name="' + esc(o.name || o.id) + '"' + (o.value ? ' value="' + esc(o.value) + '"' : "") + ' class="block">' +
      '<button type="button" data-sec-select="' + o.id + '" aria-labelledby="' + o.id + '-label" aria-describedby="' + o.id + '-error" class="' + SELECT_TRIGGER + '">' +
      '<el-selectedcontent class="col-start-1 row-start-1 flex min-w-0 items-center gap-2 pr-6 font-normal text-gray-900 dark:text-white">' +
      (picked ? optionContent(picked) : '<span class="truncate text-gray-400 dark:text-gray-500">' + esc(o.placeholder || "Select") + "</span>") +
      "</el-selectedcontent>" + (o.upDown ? ICON.selectorUpDown : ICON.selector) + "</button>" +
      '<el-options anchor="bottom start" popover class="' + (o.rich ? SELECT_OPTIONS.replace("max-h-64", "max-h-88").replace("py-1 divide-y divide-gray-100", "pt-1 divide-y divide-gray-200") : SELECT_OPTIONS) + '">' + options + "</el-options>" +
      "</el-select>" +
      '<p id="' + o.id + '-error" role="alert" class="hidden ' + f.ERROR_TEXT + '"></p>' +
      "</div>"
    );
  }

  function selectValue(dialog, id) {
    var sel = dialog.querySelector("#" + id);
    if (!sel) return "";
    var picked = sel.querySelector('el-option[aria-selected="true"]');
    return picked ? String(picked.getAttribute("value") || "") : String(sel.value || "");
  }

  function setSelectError(dialog, id, message) {
    var btn = dialog.querySelector('[data-sec-select="' + id + '"]');
    var err = dialog.querySelector("#" + id + "-error");
    if (message) btn.setAttribute("aria-invalid", "true");
    else btn.removeAttribute("aria-invalid");
    err.textContent = message || "";
    err.classList.toggle("hidden", !message);
  }

  function setFieldError(dialog, id, message) {
    var input = dialog.querySelector("#" + id);
    F().setError(input, !!message, dialog.querySelector("#" + id + "-error"), message || "");
  }

  // Eye buttons in password-type fields (one listener per dialog).
  function bindReveal(dialog) {
    if (dialog.hasAttribute("data-sec-reveal-bound")) return;
    dialog.setAttribute("data-sec-reveal-bound", "");
    dialog.addEventListener("click", function (e) {
      var btn = e.target.closest && e.target.closest("[data-sec-reveal]");
      if (!btn) return;
      var input = dialog.querySelector("#" + btn.getAttribute("data-sec-reveal"));
      var show = input.type === "password";
      input.type = show ? "text" : "password";
      btn.setAttribute("aria-pressed", String(show));
      btn.querySelector('[data-icon="reveal"]').classList.toggle("hidden", show);
      btn.querySelector('[data-icon="hide"]').classList.toggle("hidden", !show);
      var sr = btn.querySelector(".sr-only");
      sr.textContent = sr.textContent.replace(show ? "Show" : "Hide", show ? "Hide" : "Show");
    });
  }

  function infoBox(content, extraCls, strong) {
    return (
      '<div class="flex gap-3 rounded-md bg-blue-50 p-4 dark:bg-blue-400/10 ' + (extraCls || "") + '">' +
      ICON.infoMini("size-5 shrink-0 text-blue-400 dark:text-blue-400") +
      '<div class="flex min-w-0 flex-1 flex-col ' + (strong ? "gap-2.5 type-label text-blue-800" : "gap-2 type-body text-blue-700") + ' dark:text-blue-300">' + content + "</div></div>"
    );
  }

  function busy(btn, label) {
    var html = btn.innerHTML;
    btn.disabled = true;
    btn.setAttribute("aria-busy", "true");
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" class="size-5 animate-spin motion-reduce:animate-none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity=".3" stroke-width="3" /><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round" /></svg>' + esc(label);
    return function () { btn.disabled = false; btn.removeAttribute("aria-busy"); btn.innerHTML = html; };
  }

  /* ---------- data source: select / switch ---------- */

  function chooseSource(id) {
    if (state.source && state.source !== id) {
      var c = data.copy.lost;
      centered({ id: "sec-lost-title", tone: "warning", title: c.title, text: c.text, ok: "Continue", onOk: function () { explainer(id); } });
      return;
    }
    explainer(id);
  }

  function applySource(id) {
    state.source = id;
    state.erp = null;
    state.api = id === "api" ? { created: true } : null;
    // ERP opens its section (28554:65726); Batch and API stay on the cards with "Current connection" (28555:38384, 28555:39103).
    state.view = id === "erp" ? "detail" : "choices";
    commit({ focus: "#sec-ds-title" });
    toast(sourceById(id).name + " is now your current connection.");
  }

  // Explainer modal (Figma "SE/Main menu/Add new feature/Confirmation", 680 wide).
  function explainer(id, opts) {
    var s = sourceById(id);
    var info = opts && opts.info;
    var paras = s.modalText.map(function (t) {
      return '<p class="type-body text-tertiary">' + esc(t).replace("{guide}", guideLink("API integration guide", data.guides.api)) + "</p>";
    }).join("");
    var list = id === "erp"
      // Figma 28513:37163 Provider List: blue dot, provider logo in a 116px slot (24px high), name text-xs gray-700.
      // Logos are light-background art, so in dark mode they sit on a small white chip.
      ? '<ul role="list" class="flex flex-col gap-3">' + data.providers.map(function (p) {
          var logo = p.logo
            ? '<span class="flex w-29 shrink-0 items-center dark:w-32"><img src="../../assets/smart-enroll/' + esc(p.logo) + '?v=20261202" alt="" class="h-6 w-auto dark:rounded-sm dark:bg-white dark:px-1" /></span>'
            : "";
          return '<li class="flex items-center gap-2"><span aria-hidden="true" class="size-1.5 shrink-0 rounded-full bg-blue-600 dark:bg-blue-400"></span>' +
            '<span class="flex min-w-0 items-center gap-1">' + logo + '<span class="text-xs/4 text-gray-700 dark:text-gray-300">' + esc(p.name) + "</span></span></li>";
        }).join("") + "</ul>"
      : "";
    M().open(
      '<div class="flex flex-col gap-2 px-6">' + tile(id) +
      '<h2 id="sec-explainer-title" class="text-2xl/8 font-medium text-default">' + esc(s.modalTitle) + "</h2>" + paras + list + "</div>",
      "sec-explainer-title",
      {
        panelClass: panel("max-w-170"),
        footer: '<div class="flex flex-wrap gap-3 px-6 pt-4 pb-6">' +
          (info
            ? '<button type="button" data-ob-modal-close class="' + BTN.primaryMd + '">Got it</button>'
            : '<button type="button" data-sec-ok class="' + BTN.primaryMd + '">Continue</button><button type="button" data-ob-modal-close class="' + SECONDARY_MD_LIB + '">Cancel</button>') +
          "</div>",
      }
    );
    var ok = $("[data-sec-ok]");
    if (ok) ok.addEventListener("click", function () { M().close(); applySource(id); });
  }

  /* ---------- ERP: 3-step connect, details ---------- */

  var erpDraft = null;

  // Provider logo at its Figma size (Step 1 tile 28517:37952, Step 2 header 28513:34203): providers[].tileLogo || logo,
  // width/height = tileSize. Light-background art, so dark mode puts it on a white chip (like the explainer list).
  function providerLogo(p, scale) {
    var size = p.tileSize || [116, 24];
    var k = scale || 1;
    return '<img src="../../assets/smart-enroll/' + esc(p.tileLogo || p.logo) + '?v=20261202" alt="" width="' + Math.round(size[0] * k) + '" height="' + Math.round(size[1] * k) +
      // tileBox: the Figma frame is taller than the art (Oracle NetSuite tile 28517:38019, 123x64): keep the box, contain the art.
      '" class="pointer-events-none ' + (p.tileBox ? "h-16 " : "h-auto ") + 'max-w-full object-contain dark:box-content dark:rounded-md dark:bg-white dark:px-2 dark:py-1" />';
  }

  function erpWizard(step, draft) {
    if (draft) erpDraft = draft;
    var d = erpDraft;
    var title = step === 3 ? "Connect Your Accounting Software" : "Connect your Accounting Software";
    var header = headerBar({ id: "sec-erp-title", icon: "erp", title: title, step: step, steps: 3 });
    var body, footer;
    if (step === 1) {
      body =
        '<div data-sec-erp-body class="flex flex-col gap-8 p-4 sm:p-6">' +
        '<div class="flex flex-col items-center gap-3 text-center">' + tile("erp", "xl") +
        '<h3 class="text-lg/6 font-medium text-gray-900 dark:text-white">Connect your Accounting Software</h3>' +
        '<p class="rounded-md bg-gray-50 p-4 text-sm/5 text-gray-600 dark:bg-white/5 dark:text-gray-400">We\'ll embed in your accounting software or ERP to initiate payments from your accounts.</p></div>' +
        '<fieldset aria-describedby="sec-erp-provider-error"><legend class="mb-8 text-sm/5 font-medium tracking-wide text-gray-500 uppercase dark:text-gray-400">Select from one of these providers</legend>' +
        '<div class="grid gap-x-4 gap-y-8 sm:grid-cols-2">' +
        data.providers.map(function (p) {
          return (
            '<label class="group/tile relative flex h-20 cursor-pointer items-center justify-center rounded-lg border border-gray-300 bg-white px-4 text-center hover:border-gray-400 has-checked:border-blue-600 has-checked:ring-1 has-checked:ring-blue-600 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-600 dark:border-white/15 dark:bg-white/5 dark:hover:border-white/25 dark:has-checked:border-blue-400 dark:has-checked:ring-blue-400 dark:has-focus-visible:outline-blue-400">' +
            '<input type="radio" name="sec-erp-provider" value="' + esc(p.id) + '"' + (d.provider === p.id ? " checked" : "") + ' class="absolute inset-0 size-full cursor-pointer appearance-none focus:outline-none" />' +
            '<span class="sr-only">' + esc(p.name) + "</span>" + providerLogo(p) +
            "</label>"
          );
        }).join("") +
        "</div>" +
        // TODO(confirm): Figma shows Next enabled with no provider and no error state; message is ours.
        '<p id="sec-erp-provider-error" role="alert" class="mt-2 hidden ' + F().ERROR_TEXT + '"></p></fieldset>' +
        infoBox('<p>Your ERP is not listed? Let us know your accounting software provider.</p><p><a href="' + esc(data.guides.help) + '" target="_blank" rel="noopener noreferrer" class="' + LINK_INFO + '">Help from Transcard' + ICON.arrowRight + '<span class="sr-only"> (opens in a new tab)</span></a></p>', "mx-auto w-full max-w-md", true) +
        "</div>";
      footer = footerBar("", '<button type="button" data-sec-next class="' + BTN.primaryXl + ' sm:w-50">Next</button>');
    } else if (step === 2) {
      var p = providerById(d.provider);
      body =
        '<div class="flex flex-col gap-6 p-4 sm:p-6">' +
        (d.hideTip ? "" :
          '<div data-sec-tip class="flex gap-3 rounded-md bg-blue-50 p-4 dark:bg-blue-400/10">' + ICON.infoMini("size-5 shrink-0 text-blue-400") +
          '<p class="flex-1 text-sm/5 font-medium text-blue-800 dark:text-blue-300">To connect to your ERP, an ERP web services user from your organization must enter their credentials. If you do not have these credentials, use the ‘Invite someone to help’ button in this application to send a message to someone from within your business to assist.</p>' +
          '<button type="button" data-sec-tip-close class="' + CLOSE_X_INFO + ' -m-1 self-start"><span class="sr-only">Dismiss</span>' + ICON.x + "</button></div>") +
        '<div class="mx-auto flex w-full max-w-md flex-col items-center gap-3 text-center">' +
        providerLogo(p, 1.25) + '<span class="sr-only">' + esc(p.name) + "</span>" +
        '<h3 class="type-title-section text-default">Sign in to your account</h3>' +
        '<p class="rounded-md bg-gray-50 px-4 py-2 type-body text-gray-600 dark:bg-white/5 dark:text-gray-400">Need help? ' + guideLink("See the Integration Guide", data.guides.integration) + "</p></div>" +
        '<form data-sec-form novalidate class="mx-auto flex w-full max-w-md flex-col gap-4">' +
        textField({ id: "sec-erp-user", label: "User ID", reveal: true, value: d.user }) +
        textField({ id: "sec-erp-pass", label: "Password", reveal: true, value: d.pass }) +
        textField({ id: "sec-erp-company", label: "Company", reveal: true, value: d.company }) +
        "</form></div>";
      footer = footerBar(backBtn(), '<button type="button" data-sec-next class="' + BTN.primaryXl + ' sm:w-50">Connect</button>');
    } else {
      var prov = providerById(d.provider);
      body = erpAccountHtml(d, prov, "wizard");
      footer = footerBar(backBtn(), '<button type="button" data-sec-next class="' + BTN.primaryXl + ' sm:w-50">Save</button>');
    }
    var dialog = wideDialog("erp", "max-w-200", header, body, footer, "sec-erp-title");
    bindReveal(dialog);
    wireErpStep(dialog, step);
  }

  function erpAccountHtml(d, prov, mode) {
    var b = biz();
    var connected = d.status === "connected";
    var alert;
    if (connected) {
      alert =
        '<div role="status" class="flex gap-3 rounded-md bg-green-50 p-4 dark:bg-green-400/10">' + ICON.checkCircle("size-5 shrink-0 text-green-500 dark:text-green-400") +
        '<div class="flex flex-col gap-1"><p class="type-label text-green-800 dark:text-green-300">Connection validated</p>' +
        '<p class="type-body text-green-700 dark:text-green-300/80">Your ' + esc(prov.name) + " ERP connection is ready to use in the SMART Hub.</p></div></div>";
    } else if (mode === "details") {
      alert =
        '<div class="flex gap-3 rounded-md bg-red-50 p-4 dark:bg-red-400/10">' + ICON.warnMini("size-5 shrink-0 text-red-500 dark:text-red-400") +
        '<div class="flex flex-col items-start gap-2"><p class="type-label text-red-800 dark:text-red-300">Confirmation of connection required</p>' +
        '<p class="type-body text-red-700 dark:text-red-300/80">Your ' + esc(prov.name) + " ERP connection needs a validation to be usable in the SMART Hub.</p>" +
        '<button type="button" data-sec-validate class="' + BTN.dangerMd + ' mt-1">Validate Connection</button></div></div>';
    } else {
      alert =
        infoBox('<p class="type-label text-blue-800 dark:text-blue-300">Confirmation of connection required</p><p>Your ' + esc(prov.name) + " ERP connection needs a token confirmation to be usable in the SMART Hub.</p>") +
        // Figma 200 wide (library XL button kept, 50 high).
        '<div class="flex justify-center"><button type="button" data-sec-validate class="' + BTN.primaryXl + ' w-full sm:w-50">Validate Connection</button></div>';
    }
    return (
      '<div class="flex flex-col gap-6 p-4 sm:p-6">' +
      // Figma card radius 10 → nearest scale step rounded-lg (8); account name 14/20 semibold gray-900.
      '<div class="flex flex-wrap items-center gap-3 rounded-lg bg-gray-50 p-4 dark:bg-white/5">' +
      '<img src="../../assets/smart-enroll/avatar-orange.svg?v=20261202b" alt="" width="32" height="32" class="size-8 shrink-0" />' +
      '<div class="flex min-w-0 flex-1 flex-col"><p class="flex flex-wrap items-center gap-2 text-sm/5 font-semibold text-gray-900 dark:text-white">' + esc(b.legalName || b.name) + statusBadge(d.status) + "</p>" +
      '<p class="truncate type-body text-tertiary" title="' + esc(d.email) + '">' + esc(d.email) + "</p></div>" +
      (mode === "details" ? '<button type="button" data-sec-edit class="' + SECONDARY_MD_LIB.replace("gap-1.5", "gap-1") + '">' + ICON.pencilEdit + "Edit</button>" : "") +
      "</div>" +
      '<div data-sec-alert class="flex flex-col gap-6">' + alert + "</div>" +
      '<dl class="grid gap-4 border-t border-gray-200 pt-6 sm:grid-cols-2 dark:border-white/10">' +
      '<div class="flex flex-col gap-1"><dt class="type-label text-tertiary">ERP Software</dt><dd class="type-body text-default">' + esc(prov.name) + "</dd></div>" +
      '<div class="flex flex-col gap-1"><dt class="type-label text-tertiary">Connection Validity</dt><dd class="type-body text-default">' +
      (d.validUntil ? esc(d.validUntil) : '<span class="inline-flex items-center gap-1 rounded-md bg-gray-100 px-1.5 py-0.5 text-xs/4 font-medium text-gray-800 dark:bg-white/10 dark:text-gray-300">' + ICON.calendar + '<span class="sr-only">Not validated yet</span><span aria-hidden="true">--/--/----</span></span>') +
      "</dd></div></dl></div>"
    );
  }

  function validUntil() {
    var d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return ("0" + (d.getMonth() + 1)).slice(-2) + "/" + ("0" + d.getDate()).slice(-2) + "/" + d.getFullYear();
  }

  function validate(btn, d, after) {
    var restore = busy(btn, "Validating…");
    setTimeout(function () {
      restore();
      d.status = "connected";
      d.validUntil = validUntil();
      after();
    }, 900);
  }

  var DEMO_FAIL = "fail";

  // SE 120:45848. Second button is the "Button text" placeholder in SE.
  // TODO(confirm): support number ([TranscardNumber]) and the button label ("Try again").
  function erpFailed() {
    centered({
      id: "sec-erp-failed-title", tone: "danger", title: "Failed Connection",
      text: "Call our support team at [TranscardNumber] for further assistance.", ok: "Try again",
      okPrimary: true,
      onOk: function () { erpWizard(2); },
    });
  }

  function wireErpStep(dialog, step) {
    var next = dialog.querySelector("[data-sec-next]");
    var back = dialog.querySelector("[data-sec-back]");
    if (back) back.addEventListener("click", function () { erpWizard(step - 1); });
    if (step === 1) {
      dialog.querySelectorAll('input[name="sec-erp-provider"]').forEach(function (r) {
        r.addEventListener("change", function () { erpDraft.provider = r.value; providerError(""); });
      });
      // Next is always enabled (Figma 28513:33711); with no provider it shows the error and focuses the first tile.
      var providerError = function (msg) {
        var err = dialog.querySelector("#sec-erp-provider-error");
        err.textContent = msg;
        err.classList.toggle("hidden", !msg);
      };
      next.addEventListener("click", function () {
        if (erpDraft.provider) { erpWizard(2); return; }
        providerError("Select a provider.");
        dialog.querySelector('input[name="sec-erp-provider"]').focus();
      });
      return;
    }
    if (step === 2) {
      var tipClose = dialog.querySelector("[data-sec-tip-close]");
      if (tipClose) tipClose.addEventListener("click", function () {
        erpDraft.hideTip = true;
        dialog.querySelector("[data-sec-tip]").remove();
        dialog.querySelector("#sec-erp-user").focus();
      });
      var fields = [["sec-erp-user", "user", "User ID is required"], ["sec-erp-pass", "pass", "Password is required"], ["sec-erp-company", "company", "Company is required"]];
      fields.forEach(function (f) {
        dialog.querySelector("#" + f[0]).addEventListener("input", function (e) {
          erpDraft[f[1]] = e.target.value;
          if (e.target.value.trim()) setFieldError(dialog, f[0], null);
        });
      });
      function submit() {
        var first = null;
        fields.forEach(function (f) {
          var v = (erpDraft[f[1]] || "").trim();
          setFieldError(dialog, f[0], v ? null : f[2]);
          if (!v && !first) first = dialog.querySelector("#" + f[0]);
        });
        if (first) { reveal(first, dialog.querySelector("#" + first.id + "-error")); return; }
        // Demo trigger: password "fail" -> Failed Connection (SE 120:45848).
        var fails = (erpDraft.pass || "").trim().toLowerCase() === DEMO_FAIL;
        wide = null;
        waitDialog("sec-erp-wait-title", 1500, function () {
          if (fails) { erpFailed(); return; }
          erpDraft.status = erpDraft.status === "connected" ? "connected" : "pending";
          erpDraft.email = applicant().email;
          erpWizard(3);
        });
      }
      next.addEventListener("click", submit);
      dialog.querySelector("[data-sec-form]").addEventListener("submit", function (e) { e.preventDefault(); submit(); });
      return;
    }
    var v = dialog.querySelector("[data-sec-validate]");
    if (v) v.addEventListener("click", function () {
      validate(v, erpDraft, function () {
        erpWizard(3);
        toast("Connection validated.");
      });
    });
    next.addEventListener("click", function () {
      state.erp = { provider: erpDraft.provider, email: erpDraft.email, status: erpDraft.status, validUntil: erpDraft.validUntil || null };
      state.view = "detail";
      M().close();
      wide = null;
      commit({ focus: "#sec-ds-title" });
      toast(providerById(erpDraft.provider).name + " connected" + (erpDraft.status === "connected" ? "." : ". Validate the connection to start using it."));
    });
  }

  // SE 2099:425572: red confirm; back to the not-connected ERP state (source stays "erp").
  function erpDisconnect() {
    centered({
      id: "sec-erp-disconnect-title", tone: "danger", title: "Disconnect ERP", text: "Are you sure you want to disconnect the ERP?", ok: "Disconnect",
      onOk: function () {
        state.erp = null;
        commit({ focus: "#sec-ds-title" });
        toast("ERP disconnected.");
      },
    });
  }

  function erpDetails() {
    var d = JSON.parse(JSON.stringify(state.erp));
    var prov = providerById(d.provider);
    var header = headerBar({ id: "sec-erp-details-title", icon: "erp", title: biz().legalName || biz().name });
    var dialog = wideDialog("erp-details", "max-w-200", header, erpAccountHtml(d, prov, "details"),
      footerBar("", '<button type="button" data-sec-save class="' + BTN.primaryXl + ' sm:w-50">Save</button>'), "sec-erp-details-title");
    var v = dialog.querySelector("[data-sec-validate]");
    if (v) v.addEventListener("click", function () {
      validate(v, d, function () {
        state.erp = d;
        commit();
        dialog.querySelector("[data-ob-modal-body]").innerHTML = erpAccountHtml(d, prov, "details");
        wireEdit();
        dialog.querySelector("#sec-erp-details-title").focus();
        toast("Connection validated.");
      });
    });
    function wireEdit() {
      var edit = dialog.querySelector("[data-sec-edit]");
      edit.addEventListener("click", function () {
        wide = null;
        erpWizard(2, { provider: d.provider, status: d.status, validUntil: d.validUntil, email: d.email, hideTip: true });
      });
    }
    wireEdit();
    dialog.querySelector("[data-sec-save]").addEventListener("click", function () { M().close(); wide = null; });
  }

  /* ---------- API: details, new secret, disconnect ---------- */

  // Copy icon that can't copy (Figma 28565:43580, Client Secret: the secret is shown once, at creation): OBModal.copyButton's
  // duplicate icon, dimmed, disabled + aria-disabled, no data-ob-copy.
  function copyDisabled(label) {
    return '<button type="button" disabled aria-disabled="true" class="flex size-4.5 shrink-0 cursor-not-allowed items-center justify-center rounded-sm opacity-40">' +
      '<span class="sr-only">Copy ' + esc(label) + " (not available)</span>" +
      '<img src="../../assets/onboarding/icon-duplicate.svg" alt="" width="18" height="18" class="size-4.5" /></button>';
  }

  function apiDetails() {
    var a = data.api;
    var tips = a.fields;
    function row(key, label, value, o) {
      o = o || {};
      var id = "sec-api-" + key;
      return (
        '<div class="flex items-end gap-4"><div class="min-w-0 flex-1">' +
        textField({ id: id, label: label, value: value, readonly: true, reveal: o.reveal, after: "" }).replace(
          '<label for="' + id + '"',
          '<span class="flex items-center gap-1"><label for="' + id + '"'
        ).replace(esc(label) + "</label>", esc(label) + "</label>" + infoTip(id + "-tip", "About " + label, tips[key]) + "</span>") +
        "</div>" +
        '<div class="mb-2.5 flex size-5 shrink-0 items-center justify-center">' + (o.noCopy ? copyDisabled(label) : M().copyButton(label, value)) + "</div></div>"
      );
    }
    var body =
      '<div class="flex flex-col gap-4 p-4 sm:p-6">' +
      row("clientId", "Client ID", a.clientId) +
      row("clientSecret", "Client Secret", "****************", { noCopy: true }) +
      row("scope", "Scope", a.scope) +
      row("accessTokenUrl", "Access Token URL", a.accessTokenUrl) +
      row("payableKey", "Payable Key", a.payableKey, { reveal: true }) +
      row("partyKey", "Party Key", a.partyKey, { reveal: true }) +
      "</div>";
    var dialog = wideDialog("api", "max-w-170", headerBar({ id: "sec-api-title", icon: "erp", title: "Your API Keys and Credentials" }), body,
      footerBar("", '<button type="button" data-sec-generate class="' + BTN.primaryMd + '">Generate New Client Secret</button>'), "sec-api-title");
    bindReveal(dialog);
    // The masked secret field can't be revealed: it is shown once, at creation.
    dialog.querySelector("[data-sec-generate]").addEventListener("click", function () {
      wide = null;
      centered({
        id: "sec-api-sure-title", tone: "danger", title: "Are you sure you want to do this?", ok: "Confirm",
        onOk: function () {
          var secret = "sk_live_" + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 8);
          centered({
            id: "sec-api-created-title", tone: "success", title: "Client Secret Created", ok: "Done", cancel: false,
            // Figma 28565:44000: two lines, the second sentence on its own line.
            text: ["Please copy the new client secret and save it somewhere safe.", "For security reasons, we cannot show it to you again."],
            // Figma 28565:44000: the secret in mono, copy icon beside it, no box.
            extra: '<p class="flex items-center gap-3 font-mono text-sm text-secondary"><span class="break-all">' + esc(secret) + "</span>" + M().copyButton("client secret", secret) + "</p>",
          });
        },
      });
    });
  }

  function apiDisconnect() {
    centered({
      id: "sec-api-disconnect-title", tone: "danger", title: "Disconnect", text: "Are you sure you want to disconnect?", ok: "Disconnect",
      onOk: function () {
        state.source = null;
        state.api = null;
        state.view = "choices";
        commit({ focus: "#sec-ds-title" });
        toast("API Connection disconnected.");
      },
    });
  }

  /* ---------- bank account: connect wizard, details ---------- */

  var bankDraft = null;

  function bankWizard(draft) {
    bankDraft = draft;
    bankSelect();
  }

  // Bank brand logo (Figma: sign-in header 28555:51801 / 28555:55555 / 28619:71150, picker options and value 28555:49624 /
  // 28555:50971). banks[].logo = file in src/assets/smart-enroll/ (light-background art: white chip in dark mode).
  // logoSize = [w, h] of the art in the picker (Logo/Bank 104x24 slot); the sign-in header draws it 189/104.1 bigger (189x48 slot).
  function bankLogo(bank, where) {
    if (!bank || !bank.logo) {
      return where === "header" ? '<p class="type-title-card tracking-wide text-brand uppercase">' + esc(bank ? bank.name : "") + "</p>" : "";
    }
    var size = bank.logoSize || [104.1, 24];
    var k = where === "header" ? 189 / 104.1 : 1;
    var w = Math.round(size[0] * k * 100) / 100, h = Math.round(size[1] * k * 100) / 100;
    return '<img src="../../assets/smart-enroll/' + esc(bank.logo) + '?v=20261202b" alt="" width="' + w + '" height="' + h + '" class="' + (where === "header" ? "" : "shrink-0 ") +
      'max-w-none object-contain dark:box-content dark:rounded-sm dark:bg-white dark:px-1 dark:py-0.5" />' +
      (where === "header" ? '<span class="sr-only">' + esc(bank.name) + "</span>" : "");
  }

  var PLUS_ICON = '<span aria-hidden="true" class="flex size-12 shrink-0 items-center justify-center self-center"><span class="inline-flex size-10 items-center justify-center rounded-full bg-blue-600 text-white dark:bg-blue-500">' + ICON.plus + "</span></span>";
  var DESC_600 = "type-description text-gray-600 dark:text-gray-400";
  // 512 dialog footer (Modal/Footer): two equal buttons 24 apart.
  var FOOT_2 = '<div class="grid grid-cols-2 gap-6 border-t border-gray-200 px-6 py-4 dark:border-white/10">';

  // Step A — "Connect Your Bank Account" (Figma 28555:49446, 512 wide): Who do you bank with? select.
  function bankSelect() {
    var d = bankDraft;
    wide = null;
    var backdrop = M().open(
      // Content gap 32 (icon / text + field / info box), text -> field 24, info box p-16 r8 (476 high with the footer).
      '<div class="flex flex-col gap-8 px-6 pb-8">' + PLUS_ICON +
      '<div class="flex flex-col gap-6"><div class="flex flex-col gap-2 text-center">' +
      '<h2 id="sec-bank-select-title" class="type-title-modal text-default">Connect Your Bank Account</h2>' +
      '<p class="' + DESC_600 + '">We’ll connect to your bank to initiate payments from your accounts.</p></div>' +
      selectField({ id: "sec-bank-pick", label: "Who do you bank with?", placeholder: "Select a bank", upDown: true, rich: true, value: d.bankId, options: data.banks.map(function (b) { return { value: b.id, label: b.name, logo: bankLogo(b, "option") }; }) }) +
      "</div>" +
      '<div class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-50 p-4 dark:bg-white/5">' +
      '<span class="inline-flex items-center gap-2 text-sm/5 font-semibold text-gray-900 dark:text-white">' + ICON.search.replace("size-4", "size-5") + "Don’t see your bank listed?</span>" +
      '<button type="button" data-sec-funding class="' + LINK + '">Set up a Funding Account' + ICON.arrowRight + "</button></div>" +
      "</div>",
      "sec-bank-select-title",
      {
        footer:
          FOOT_2 +
          '<button type="button" data-ob-modal-close class="' + BTN.secondaryXl + '">Cancel</button>' +
          '<button type="button" data-sec-next class="' + BTN.primaryXl + '"' + (d.bankId ? "" : " disabled") + ">Continue</button></div>",
      }
    );
    guardSelectEsc(backdrop);
    var sel = backdrop.querySelector("#sec-bank-pick");
    var next = backdrop.querySelector("[data-sec-next]");
    function sync() {
      var v = selectValue(backdrop, "sec-bank-pick");
      if (v) { d.bankId = v; next.disabled = false; }
    }
    sel.addEventListener("change", sync);
    sel.addEventListener("input", sync);
    backdrop.querySelector("el-options").addEventListener("click", function () { setTimeout(sync, 0); });
    backdrop.querySelector("[data-sec-funding]").addEventListener("click", function () { funding(bankSelect); });
    next.addEventListener("click", function () { if (d.bankId) bankStep(1); });
  }

  /* ---------- Set up a Funding Account (Figma 28564:51779 / 28564:51963 / 28564:52210, Bank Account › Other States) ---------- */

  var fundingDraft = null;
  var ENVELOPE = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 shrink-0 text-blue-600 dark:text-blue-400"><path d="M2.5 3A1.5 1.5 0 0 0 1 4.5v.793c.026.009.051.02.076.032L7.674 8.51c.206.1.446.1.652 0l6.598-3.185A.755.755 0 0 1 15 5.293V4.5A1.5 1.5 0 0 0 13.5 3h-11Z" /><path d="M15 6.954 8.978 9.86a2.25 2.25 0 0 1-1.956 0L1 6.954V11.5A1.5 1.5 0 0 0 2.5 13h11a1.5 1.5 0 0 0 1.5-1.5V6.954Z" /></svg>';
  var PHONE = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 shrink-0 text-blue-600 dark:text-blue-400"><path fill-rule="evenodd" d="m3.855 7.286 1.067-.534a1 1 0 0 0 .542-1.046l-.44-2.858A1 1 0 0 0 4.036 2H3a1 1 0 0 0-1 1v2c0 .709.082 1.4.238 2.062a9.012 9.012 0 0 0 6.7 6.7A9.024 9.024 0 0 0 11 14h2a1 1 0 0 0 1-1v-1.036a1 1 0 0 0-.848-.988l-2.858-.44a1 1 0 0 0-1.046.542l-.534 1.067a7.52 7.52 0 0 1-4.86-4.859Z" clip-rule="evenodd" /></svg>';

  // The applicant's contact: the active business's Sign up contact, else this tab's Sign up, else the demo applicant.
  function fundingContact() {
    var b = SE && SE.getBusiness ? SE.getBusiness() : null;
    var c = b && b.signupContact;
    if (!c || !(c.firstName || c.lastName || c.email)) {
      try { var su = JSON.parse(window.sessionStorage.getItem("se_signup_v1")); c = su && su.contact; } catch (e) { c = null; }
    }
    if (!c || !(c.firstName || c.lastName || c.email)) c = applicant();
    return { name: [c.firstName, c.lastName].filter(Boolean).join(" "), email: c.email || "", phone: c.phone || "" };
  }

  // `back` reopens the dialog the link was in (bank picker or Step 2).
  function funding(back) {
    fundingDraft = { back: back, other: false, picked: false, email: "", phone: "", note: "" };
    fundingStep();
  }

  // Chained dialogs: park focus on the tab's Connect / Add button first so OBModal returns it there (lessons 2026-11-18).
  function parkFocus() {
    var anchor = root && root.querySelector('[data-sec="bank-connect"]');
    if (anchor) anchor.focus({ preventScroll: true });
  }

  function fundingHead() {
    var c = data.copy.funding;
    return (
      PLUS_ICON +
      '<div class="flex flex-col gap-2 text-center">' +
      '<h2 id="sec-funding-title" class="type-title-modal text-default">' + esc(c.title) + "</h2>" +
      '<p class="' + DESC_600 + '">' + esc(c.text) + "</p></div>"
    );
  }

  function fundingStep() {
    var f = fundingDraft;
    var c = data.copy.funding;
    var who = fundingContact();
    var body;
    if (!f.other) {
      body =
        // min-w-0: a fieldset defaults to min-width min-content, which pushed the card past the dialog (QA 2026-12-02).
        '<fieldset class="flex min-w-0 flex-col"><legend class="mb-1 ' + F().LABEL + '">' + esc(c.question) + "</legend>" +
        '<label class="relative flex min-w-0 cursor-pointer flex-col gap-1 rounded-lg border border-gray-300 bg-white px-4 py-4 text-left sm:px-6 hover:border-gray-400 has-checked:border-blue-600 has-checked:ring-1 has-checked:ring-blue-600 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-600 dark:border-white/15 dark:bg-white/5 dark:hover:border-white/25 dark:has-checked:border-blue-400 dark:has-checked:ring-blue-400 dark:has-focus-visible:outline-blue-400">' +
        '<input type="radio" name="sec-funding-contact" value="primary"' + (f.picked ? " checked" : "") + ' class="absolute inset-0 size-full cursor-pointer appearance-none focus:outline-none" />' +
        '<span class="text-base/6 font-medium text-gray-900 dark:text-white">' + esc(who.name || who.email) + "</span>" +
        // Email and phone on one row (Figma 28564:51779); a long email truncates.
        '<span class="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 type-body text-tertiary">' +
        (who.email ? '<span class="inline-flex min-w-0 items-center gap-1.5">' + ENVELOPE + '<span class="truncate" title="' + esc(who.email) + '">' + esc(who.email) + "</span></span>" : "") +
        (who.phone ? '<span class="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap tabular-nums">' + PHONE + esc(who.phone) + "</span>" : "") +
        "</span></label>" +
        '<div class="flex justify-center pt-3"><button type="button" data-sec-funding-other class="' + SECONDARY_MD_LIB + '">' + esc(c.other) + "</button></div></fieldset>";
    } else {
      body =
        '<form data-sec-form novalidate class="flex flex-col gap-4">' +
        textField({ id: "sec-funding-email", label: "Email Address", type: "email", autocomplete: "email", placeholder: "youremail@example.com", value: f.email }) +
        textField({ id: "sec-funding-phone", label: "Phone Number", type: "tel", autocomplete: "tel", inputmode: "tel", placeholder: "+1 (000) 000-0000", maxlength: 17, value: f.phone }) +
        '<div class="flex flex-col gap-1"><div class="flex items-center justify-between gap-2"><label for="sec-funding-note" class="' + F().LABEL + '">Add a note</label><span class="type-label text-tertiary">Optional</span></div>' +
        '<textarea id="sec-funding-note" name="sec-funding-note" rows="3" maxlength="500" class="' + F().TEXTAREA + '">' + esc(f.note) + "</textarea></div>" +
        "</form>";
    }
    wide = null;
    parkFocus();
    var backdrop = M().open(
      '<div class="flex flex-col gap-8 px-6 pb-8">' + fundingHead().replace("</p></div>", "</p></div>") + body + "</div>",
      "sec-funding-title",
      {
        footer:
          // Phones: the two buttons stack so "Send Request" stays on one line.
          FOOT_2.replace("grid-cols-2", "grid-cols-1 sm:grid-cols-2") +
          '<button type="button" data-sec-back class="' + BTN.secondaryXl + ' max-sm:order-last">Back</button>' +
          '<button type="button" data-sec-send class="' + BTN.primaryXl + ' whitespace-nowrap"' + (f.other || f.picked ? "" : " disabled") + ">Send Request</button></div>",
      }
    );
    var send = backdrop.querySelector("[data-sec-send]");
    backdrop.querySelector("[data-sec-back]").addEventListener("click", function () {
      if (f.other) { f.other = false; fundingStep(); return; }
      parkFocus();
      if (f.back) f.back(); else M().close();
    });
    if (!f.other) {
      backdrop.querySelector('input[name="sec-funding-contact"]').addEventListener("change", function () { f.picked = true; send.disabled = false; });
      backdrop.querySelector("[data-sec-funding-other]").addEventListener("click", function () {
        f.other = true;
        fundingStep();
        var first = document.querySelector("#sec-funding-email");
        if (first) first.focus();
      });
      send.addEventListener("click", function () { if (f.picked) fundingDone({ email: who.email, phone: who.phone, note: "" }); });
      return;
    }
    var email = backdrop.querySelector("#sec-funding-email");
    var phone = backdrop.querySelector("#sec-funding-phone");
    var note = backdrop.querySelector("#sec-funding-note");
    email.addEventListener("input", function () { f.email = email.value; setFieldError(backdrop, "sec-funding-email", null); });
    phone.addEventListener("input", function () {
      var digits = phone.value.replace(/\D/g, "");
      if (digits.charAt(0) === "1") digits = digits.slice(1);
      digits = digits.slice(0, 10);
      phone.value = digits ? "+1 (" + digits.slice(0, 3) + (digits.length > 3 ? ") " + digits.slice(3, 6) : "") + (digits.length > 6 ? "-" + digits.slice(6) : "") : "";
      f.phone = phone.value;
      setFieldError(backdrop, "sec-funding-phone", null);
    });
    note.addEventListener("input", function () { f.note = note.value; });
    // TODO(confirm): Figma shows no error state; Email and Phone are required, SE wording "<Field> is required".
    function submit() {
      var e = email.value.trim();
      var digits = phone.value.replace(/\D/g, "");
      var checks = [
        ["sec-funding-email", !e ? "Email Address is required" : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? null : "Enter a valid email address"],
        ["sec-funding-phone", !digits ? "Phone Number is required" : digits.length === 11 ? null : "Enter a 10-digit phone number"],
      ];
      var first = null;
      checks.forEach(function (ch) {
        setFieldError(backdrop, ch[0], ch[1]);
        if (ch[1] && !first) first = backdrop.querySelector("#" + ch[0]);
      });
      if (first) { first.focus(); return; }
      fundingDone({ email: e, phone: phone.value, note: note.value.trim() });
    }
    send.addEventListener("click", submit);
    backdrop.querySelector("[data-sec-form]").addEventListener("submit", function (ev) { ev.preventDefault(); submit(); });
  }

  // "Your request has been received!" (Figma 28564:52210): blue check, Got it. No resulting state in Figma: closes only.
  function fundingDone() {
    var c = data.copy.funding;
    fundingDraft = null;
    parkFocus();
    M().open(
      // Figma 28564:52210: 44px check, icon / title / text 24 apart, text gray-600.
      '<div class="flex flex-col items-center gap-6 px-6 pb-8 text-center">' +
      ICON.checkCircle("size-11 text-blue-600 dark:text-blue-400") +
      '<h2 id="sec-funding-done-title" class="type-title-modal text-default">' + esc(c.doneTitle) + "</h2>" +
      '<p class="' + DESC_600 + '">' + esc(c.doneText) + "</p></div>",
      "sec-funding-done-title",
      {
        footer:
          '<div class="flex flex-col border-t border-gray-200 px-6 py-4 dark:border-white/10">' +
          '<button type="button" data-ob-modal-close class="' + BTN.primaryXl + ' w-full">Got it</button></div>',
      }
    );
  }

  function chequeHtml() {
    return (
      '<div aria-hidden="true" class="mx-auto flex w-full max-w-sm flex-col gap-4 rounded-lg border border-gray-200 bg-gray-50 p-4 pb-10 dark:border-white/10 dark:bg-white/5">' +
      '<div class="flex items-end gap-3"><span class="h-px flex-1 bg-gray-300 dark:bg-white/15"></span><span class="type-caption text-tertiary">$</span><span class="h-6 w-18 rounded-sm border border-gray-300 dark:border-white/15"></span></div>' +
      '<span class="h-px bg-gray-300 dark:bg-white/15"></span>' +
      '<div class="flex gap-6"><span class="h-px flex-1 bg-gray-300 dark:bg-white/15"></span><span class="h-px flex-1 bg-gray-300 dark:bg-white/15"></span></div>' +
      '<div class="relative flex gap-4">' +
      '<span class="relative rounded-sm border border-blue-600 px-1.5 font-mono text-xs/5 text-default dark:border-blue-400">012345678<span class="absolute top-full left-0 mt-1.5 rounded-sm bg-gray-900 px-2 py-1 font-sans text-xs/4 whitespace-nowrap text-white dark:bg-gray-950 dark:ring-1 dark:ring-white/10">Routing#</span></span>' +
      '<span class="relative rounded-sm border border-blue-600 px-1.5 font-mono text-xs/5 text-default dark:border-blue-400">0987654321<span class="absolute top-full left-0 mt-1.5 rounded-sm bg-gray-900 px-2 py-1 font-sans text-xs/4 whitespace-nowrap text-white dark:bg-gray-950 dark:ring-1 dark:ring-white/10">Account#</span></span>' +
      "</div></div>"
    );
  }

  function radio(name, value, label, checked) {
    return (
      // Option label 14/20 medium gray-700 (28555:51801).
      '<label class="inline-flex cursor-pointer items-center gap-2 type-label text-gray-700 dark:text-gray-300">' +
      '<input type="radio" name="' + name + '" value="' + value + '"' + (checked ? " checked" : "") +
      ' class="relative size-4 cursor-pointer appearance-none rounded-full border border-gray-300 bg-white before:absolute before:inset-1 before:rounded-full before:bg-white not-checked:before:hidden checked:border-blue-600 checked:bg-blue-600 hover:border-gray-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:border-gray-300 disabled:bg-gray-100 dark:border-white/20 dark:bg-white/5 dark:checked:border-blue-500 dark:checked:bg-blue-500 dark:hover:border-white/30 dark:focus-visible:outline-blue-500" />' +
      esc(label) + "</label>"
    );
  }

  var SIGNIN_FORM = "mx-auto flex w-full max-w-162 flex-col gap-6 px-4 pt-6 pb-8 sm:px-6 sm:pb-14";
  // Steps 1–2 "Sign In to Your Account" (Figma 28555:51801 / 28555:55555, 1000 wide).
  function bankStep(step) {
    var d = bankDraft;
    var bank = bankById(d.bankId);
    var header = headerBar({ id: "sec-bank-signin-title", title: "Sign In to Your Account", invite: "Invite to Help", step: step, steps: 2, checkCurrent: step === 2 });
    var logo = bankLogo(bank, "header");
    var logoSlot = '<div class="flex h-12 items-center justify-center">' + logo + "</div>";
    var body, footer;
    if (step === 1) {
      // New bank: prefill from Business Information; editing a saved bank keeps its stored values.
      if (d.holder == null) Object.assign(d, bizInfo());
      if (["United States", "Canada", "United Kingdom"].indexOf(d.country) < 0) d.country = "United States";
      body =
        '<form data-sec-form novalidate class="' + SIGNIN_FORM + '">' +
        '<div class="mb-2 flex flex-col items-center gap-2.5 text-center">' + logoSlot + '<h3 class="type-title-section text-default">Sign In to Your Account</h3></div>' +
        textField({ id: "sec-bank-holder", label: "Name as it appears on the bank account", value: d.holder, autocomplete: "organization" }) +
        '<div class="' + DIVIDER + '"></div>' +
        textField({ id: "sec-bank-address", label: "Address", value: d.address, autocomplete: "street-address" }) +
        selectField({ id: "sec-bank-country", label: "Country", value: d.country, options: ["United States", "Canada", "United Kingdom"].map(function (c) { return { value: c, label: c, lead: flagImg(c) }; }) }) +
        '<div class="grid gap-4 sm:grid-cols-2">' +
        '<div data-sec-state-wrap' + (bankStates(d.country) ? "" : " hidden") + ">" + bankStateField(d) + "</div>" +
        textField({ id: "sec-bank-zip", label: "ZIP / Postal Code", value: d.zip, autocomplete: "postal-code", maxlength: 10 }) +
        "</div>" +
        '<div class="' + DIVIDER + '"></div>' +
        chequeHtml() +
        '<fieldset class="flex flex-col gap-2"><legend class="mb-2 ' + F().LABEL + '">Account type</legend>' +
        '<div class="flex gap-9">' + radio("sec-bank-type", "savings", "Savings", d.type === "savings") + radio("sec-bank-type", "checking", "Checking", d.type === "checking") + "</div>" +
        '<p id="sec-bank-type-error" role="alert" class="hidden ' + F().ERROR_TEXT + '"></p></fieldset>' +
        textField({ id: "sec-bank-routing", label: "ACH Routing Number", reveal: true, value: d.routing, inputmode: "numeric", maxlength: 9 }) +
        textField({ id: "sec-bank-account", label: "Account Number", reveal: true, value: d.account, inputmode: "numeric", maxlength: 17 }) +
        textField({ id: "sec-bank-company", label: "ACH Company ID", reveal: true, optional: true, value: d.companyId }) +
        "</form>";
    } else {
      var portal = bank.portal
        ? "<p>Access to " + esc(bank.portal) + " for ACH and RTP is required to complete this information. You also will need to obtain API credentials directly from your " + esc(bank.name) + " representative or via the link below:</p>" +
          '<p><a href="' + esc(bank.portalHref) + '" target="_blank" rel="noopener noreferrer" class="' + LINK_INFO.replace("font-medium", "font-semibold") + '">' + esc(bank.portalLink) + ICON.arrowRight + '<span class="sr-only"> (opens in a new tab)</span></a></p>'
        // TODO(confirm): Figma only shows the Bank of America text; the other banks get this generic line.
        : "<p>Access to your " + esc(bank.name) + " treasury services for ACH and RTP is required to complete this information. You also will need to obtain API credentials directly from your " + esc(bank.name) + " representative.</p>";
      body =
        '<form data-sec-form novalidate class="' + SIGNIN_FORM + '">' +
        // Header (logo -> title 10), 32 to the "Don't have…" row, 32 to the form.
        '<div class="mb-2 flex flex-col items-center gap-2.5 text-center">' + logoSlot +
        '<h3 class="max-w-md type-title-section text-default">Sign in with Your Treasury Services Banking Credentials</h3></div>' +
        '<p class="mb-2 flex flex-wrap items-center justify-center gap-2 type-label text-tertiary">Don’t have a treasury account for this bank?' +
        '<button type="button" data-sec-funding class="' + LINK.replace("rounded-sm", "rounded-md px-2 py-0.5") + '">Set up a Funding Account' + ICON.arrowRight + "</button></p>" +
        infoBox(portal, "", true) +
        '<p class="rounded-md bg-gray-50 p-4 type-body text-gray-600 dark:bg-white/5 dark:text-gray-400">Please ensure that you enter your banking credentials exactly as they were provided by your bank. Failure to do so will result in a connection error that can potentially delay the onboarding process.</p>' +
        '<p class="self-center rounded-md bg-gray-50 p-4 type-body text-gray-600 dark:bg-white/5 dark:text-gray-400">Need help? ' + guideLink("See the Integration Guide", data.guides.integration) + "</p>" +
        data.treasuryFields.map(function (name, i) {
          d.creds = d.creds || {};
          d.credsEdit = d.credsEdit || {};
          // Editing a saved bank (Figma 28619:71150): saved values masked + pencil; the pencil opens the field empty.
          return d.id && d.saved && d.saved[name] && !d.credsEdit[name]
            ? credMaskedField("sec-bank-cred-" + i, name, d.saved[name])
            : textField({ id: "sec-bank-cred-" + i, name: name, label: name, value: d.creds[name] });
        }).join("") +
        '<div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">' +
        '<div class="flex shrink-0 flex-col gap-1"><span id="sec-bank-upload-label" class="text-base/6 font-medium whitespace-nowrap text-gray-900 dark:text-white">Treasury Services Credentials</span><span class="type-description text-tertiary">Upload .PDF or .DOCX file</span></div>' +
        '<div class="flex w-full flex-col items-center gap-2 sm:max-w-xs"><div data-sec-upload class="w-full"></div>' + '<span class="inline-flex shrink-0 items-center rounded-md bg-gray-100 px-2 py-0.5 text-xs/4 font-medium text-gray-800 dark:bg-white/10 dark:text-gray-300">Optional attachment</span>' + "</div></div>" +
        "</form>";
    }
    footer = footerBar(backBtn(), '<button type="button" data-sec-next class="' + BTN.primaryXl + ' sm:w-50">Next' + ICON.chevronRight + "</button>");
    var dialog = wideDialog("bank", "max-w-250", header, body, footer, "sec-bank-signin-title");
    bindReveal(dialog);
    wireBankStep(dialog, step);
  }

  // "XXXX…2312": every character but the last 4 as X (Figma 28619:71150).
  function maskX(value) {
    var v = String(value || "");
    return v.length > 4 ? new Array(v.length - 3).join("X") + v.slice(-4) : new Array(v.length + 1).join("X");
  }

  // Saved treasury credential: read-only masked OBField + pencil button (Figma 28619:71150, Step 2 filled).
  function credMaskedField(id, label, value) {
    var f = F();
    return (
      '<div data-sec-cred-wrap class="flex flex-col gap-1">' +
      '<label for="' + id + '" class="' + f.LABEL + '">' + esc(label) + "</label>" +
      '<div class="relative"><input id="' + id + '" type="text" readonly value="' + esc(maskX(value)) + '" aria-describedby="' + id + '-hint" class="' + f.INPUT + " pr-11" + READONLY_EXTRA + '" />' +
      '<button type="button" data-sec-cred-edit="' + esc(label) + '" class="absolute inset-y-0 right-0 flex cursor-pointer items-center rounded-r-md px-3 text-gray-400 hover:text-gray-600 ' + FOCUS + ' dark:text-gray-500 dark:hover:text-gray-300">' +
      '<span class="sr-only">Edit ' + esc(label) + "</span>" + ICON.pencilPlain + "</button></div>" +
      '<span id="' + id + '-hint" class="sr-only">Saved, ending in ' + esc(String(value).slice(-4)) + "</span>" +
      "</div>"
    );
  }

  function wireBankStep(dialog, step) {
    var d = bankDraft;
    var next = dialog.querySelector("[data-sec-next]");
    dialog.querySelector("[data-sec-back]").addEventListener("click", function () {
      if (step === 1) bankSelect(); else bankStep(1);
    });
    dialog.querySelectorAll("[data-sec-funding]").forEach(function (f) { f.addEventListener("click", function () { funding(function () { bankStep(step); }); }); });
    if (step === 2) {
      data.treasuryFields.forEach(function (name, i) {
        dialog.querySelector("#sec-bank-cred-" + i).addEventListener("input", function (e) { d.creds[name] = e.target.value; });
      });
      // Pencil: swap the masked field for an empty editable one and focus it (TODO(confirm): Figma shows no edit state).
      dialog.querySelectorAll("[data-sec-cred-edit]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var name = btn.getAttribute("data-sec-cred-edit");
          var i = data.treasuryFields.indexOf(name);
          d.credsEdit[name] = true;
          d.creds[name] = "";
          var wrap = btn.closest("[data-sec-cred-wrap]");
          wrap.outerHTML = textField({ id: "sec-bank-cred-" + i, name: name, label: name, value: "" });
          var input = dialog.querySelector("#sec-bank-cred-" + i);
          input.addEventListener("input", function (e) { d.creds[name] = e.target.value; });
          input.focus();
        });
      });
      if (window.FileUpload) {
        window.FileUpload.mount(dialog.querySelector("[data-sec-upload]"), {
          id: "sec-bank-upload", name: "treasury-credentials", label: "Treasury Services Credentials",
          accept: ".pdf,.doc,.docx", acceptLabel: "PDF, DOC, DOCX up to 10MB", maxSizeMb: 10,
          files: d.file ? [d.file] : [],
          onChange: function (files) { d.file = files && files[0] ? { name: files[0].name, size: files[0].size, type: files[0].type } : null; },
        });
      }
      // TODO(confirm): which treasury fields are required — Figma shows them filled, no error state; none are enforced.
      next.addEventListener("click", function () { bankName(); });
      return;
    }
    var map = { "sec-bank-holder": "holder", "sec-bank-address": "address", "sec-bank-zip": "zip", "sec-bank-routing": "routing", "sec-bank-account": "account", "sec-bank-company": "companyId" };
    Object.keys(map).forEach(function (id) {
      dialog.querySelector("#" + id).addEventListener("input", function (e) {
        d[map[id]] = e.target.value;
        setFieldError(dialog, id, null);
      });
    });
    dialog.querySelectorAll('input[name="sec-bank-type"]').forEach(function (r) {
      r.addEventListener("change", function () { d.type = r.value; showTypeError(null); });
    });
    function showTypeError(msg) {
      var err = dialog.querySelector("#sec-bank-type-error");
      err.textContent = msg || "";
      err.classList.toggle("hidden", !msg);
      dialog.querySelectorAll('input[name="sec-bank-type"]').forEach(function (r) {
        if (msg) r.setAttribute("aria-invalid", "true"); else r.removeAttribute("aria-invalid");
        r.setAttribute("aria-describedby", "sec-bank-type-error");
      });
    }
    function submit() {
      d.state = selectValue(dialog, "sec-bank-state") || d.state;
      var checks = [
        ["sec-bank-holder", (d.holder || "").trim() ? null : "Enter the name on the bank account."],
        ["sec-bank-address", (d.address || "").trim() ? null : "Enter the address."],
        ["sec-bank-zip", d.country !== "United States" ? ((d.zip || "").trim() ? null : "Enter the postal code.") : /^\d{5}(-\d{4})?$/.test((d.zip || "").trim()) ? null : "Enter a 5-digit ZIP code."],
        ["sec-bank-routing", /^\d{9}$/.test(d.routing || "") ? null : "Enter the 9-digit routing number."],
        ["sec-bank-account", /^\d{4,17}$/.test(d.account || "") ? null : "Enter an account number of 4 to 17 digits."],
      ];
      var first = null;
      checks.forEach(function (c) {
        setFieldError(dialog, c[0], c[1]);
        if (c[1] && !first) first = dialog.querySelector("#" + c[0]);
      });
      var needState = !!bankStates(d.country);
      setSelectError(dialog, "sec-bank-state", d.state || !needState ? null : "Select a state.");
      if (needState && !d.state && !first) first = dialog.querySelector('[data-sec-select="sec-bank-state"]');
      showTypeError(d.type ? null : "Choose an account type.");
      if (!d.type && !first) first = dialog.querySelector('input[name="sec-bank-type"]');
      if (first) { reveal(first, dialog.querySelector("#" + (first.id || "sec-bank-type") + "-error")); return; }
      bankStep(2);
    }
    next.addEventListener("click", submit);
    dialog.querySelector("[data-sec-form]").addEventListener("submit", function (e) { e.preventDefault(); submit(); });
    // State lives in a wrapper the Country rebuilds: listen on the wrapper.
    var stateWrap = dialog.querySelector("[data-sec-state-wrap]");
    stateWrap.addEventListener("change", function () {
      d.state = selectValue(dialog, "sec-bank-state");
      if (d.state) setSelectError(dialog, "sec-bank-state", null);
    });
    // Country → State / Province list (US states, Canada provinces, UK none); a state not in the new list is cleared.
    dialog.querySelector("#sec-bank-country").addEventListener("change", function () {
      var c = selectValue(dialog, "sec-bank-country") || "United States";
      if (c === d.country) return;
      d.country = c;
      var list = bankStates(c);
      if (!list || list.indexOf(d.state) < 0) d.state = "";
      stateWrap.innerHTML = bankStateField(d);
      stateWrap.hidden = !list;
      setFieldError(dialog, "sec-bank-zip", null);
    });
  }

  // "Name Your Bank Account" (Figma 28555:58781): optional name, Skip / Next.
  function bankName() {
    var d = bankDraft;
    wide = null;
    var backdrop = M().open(
      '<div class="flex flex-col gap-8 px-6 pb-6">' +
      '<span class="self-center">' + tile("bank", "lg") + "</span>" +
      '<div class="flex flex-col gap-2 text-center">' +
      '<h2 id="sec-bank-name-title" class="type-title-modal text-default">Name Your Bank Account</h2>' +
      '<p class="type-description text-tertiary">You can name your bank account to be able to easily keep track of all your payment methods.</p></div>' +
      '<form data-sec-form novalidate>' + textField({ id: "sec-bank-nick", label: "Bank Account Name", optional: true, value: d.name, maxlength: 60 }) + "</form>" +
      "</div>",
      "sec-bank-name-title",
      {
        footer:
          FOOT_2 +
          '<button type="button" data-sec-skip class="' + BTN.secondaryXl + '">Skip</button>' +
          '<button type="button" data-sec-next class="' + BTN.primaryXl + '">Next' + ICON.chevronRight + "</button></div>",
      }
    );
    var input = backdrop.querySelector("#sec-bank-nick");
    backdrop.querySelector("[data-sec-skip]").addEventListener("click", function () { d.name = ""; bankWait(); });
    function done() { d.name = input.value.trim(); bankWait(); }
    backdrop.querySelector("[data-sec-next]").addEventListener("click", done);
    backdrop.querySelector("[data-sec-form]").addEventListener("submit", function (e) { e.preventDefault(); done(); });
  }

  // "Please wait" (SE 120:45846 / R1 28555:65404): busy, no X, runs `done` after `ms`.
  function waitDialog(id, ms, done) {
    var backdrop = M().open(
      '<div class="flex flex-col items-center gap-6 px-6 py-12 text-center" aria-live="polite">' +
      '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" class="size-11 animate-spin text-blue-600 motion-reduce:animate-none dark:text-blue-400"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-opacity=".15" stroke-width="2.5" /><path d="M22 12A10 10 0 0 0 12 2" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" /></svg>' +
      '<div class="flex flex-col gap-2"><h2 id="' + id + '" class="type-title-modal text-default">Please wait</h2>' +
      '<p class="type-description text-tertiary">This may take a few moments.</p></div></div>',
      id,
      { bare: true }
    );
    backdrop.setAttribute("data-busy", "");
    // Nothing focusable inside: focus the panel and keep Tab there (OBModal's trap gives up on an empty list).
    var panel = backdrop.querySelector("[data-ob-modal-dialog]");
    if (panel) { panel.setAttribute("tabindex", "-1"); panel.classList.add("focus:outline-none"); panel.focus(); }
    function holdTab(e) { if (e.key === "Tab") { e.preventDefault(); if (panel) panel.focus(); } }
    document.addEventListener("keydown", holdTab, true);
    setTimeout(function () {
      document.removeEventListener("keydown", holdTab, true);
      backdrop.removeAttribute("data-busy");
      M().close();
      done();
    }, ms);
  }

  // Treasury credentials kept on the bank: a field not reopened with the pencil keeps its saved value.
  function savedCreds(d) {
    var out = {};
    data.treasuryFields.forEach(function (name) {
      var typed = d.creds && d.creds[name];
      var keep = d.saved && d.saved[name] && !(d.credsEdit && d.credsEdit[name]);
      var v = keep ? d.saved[name] : typed;
      if (v) out[name] = v;
    });
    return out;
  }

  function bankWait() {
    var d = bankDraft;
    waitDialog("sec-bank-wait-title", 1500, function () {
      var entry = {
        id: d.id || "ba_" + Date.now().toString(36),
        bankId: d.bankId, name: d.name || "", holder: d.holder, address: d.address, country: d.country || "United States",
        state: d.state, zip: d.zip, type: d.type, routing: d.routing, account: d.account, companyId: d.companyId || "",
        creds: savedCreds(d), file: d.file || null,
        status: d.name ? "connected" : "action",
      };
      var i = state.banks.findIndex(function (b) { return b.id === entry.id; });
      if (i > -1) state.banks[i] = entry; else state.banks.push(entry);
      commit({ focus: "#sec-bank-title" });
      toast(entry.status === "connected" ? "Bank account connected." : "Bank account added. Add a name to finish the connection.");
    });
  }

  // Flag beside a country value (ownership.js flag(), 20×15 like the field add-ons). Unknown countries show the name only.
  var FLAGS = "../../../assets/icons/consumer-portal/flags/";
  var FLAG_FILES = { "United States": "us-20.svg", "Canada": "ca-20.svg", "United Kingdom": "gb-20.svg", "Mexico": "mx-20.svg" };
  function flagImg(name) {
    var file = FLAG_FILES[name];
    return file ? '<span class="relative inline-flex h-3.75 w-5 shrink-0 overflow-hidden rounded-xs ring-1 ring-black/10 dark:ring-white/10"><img src="' + FLAGS + file + '" alt="" class="size-full object-cover" /></span>' : "";
  }
  function countryValue(name) {
    return flagImg(name) + "<span>" + esc(name) + "</span>";
  }

  // ERP name in the bank account name label (Figma 28623:40896 "Intacct Bank Account Name"); "" without an ERP source.
  function erpFieldName() {
    if (state.source !== "erp" || !state.erp) return "";
    var p = providerById(state.erp.provider);
    return p ? p.fieldName || p.name : "";
  }

  function defaultFieldName() {
    var p = (data.providers || [])[0];
    return p ? p.fieldName || p.name : "ERP";
  }

  // Searchable select of the ERP's bank account names: el-autocomplete (Processor search pattern, merchant-services.js).
  function nameSearchField(o) {
    var f = F();
    return (
      '<div class="flex flex-col gap-1">' +
      '<label for="' + o.id + '" class="' + f.LABEL + '">' + esc(o.label) + "</label>" +
      '<el-autocomplete class="relative block">' +
      '<input id="' + o.id + '" name="' + o.id + '" type="text" autocomplete="off"' + (o.value ? ' value="' + esc(o.value) + '"' : "") +
      ' placeholder="' + esc(o.placeholder) + '" aria-describedby="' + o.id + '-error" class="' + f.INPUT + ' pr-10" />' +
      '<span class="pointer-events-none absolute inset-y-0 right-3 flex items-center">' + ICON.search.replace("size-4 shrink-0 text-blue-600 dark:text-blue-400", "size-5 shrink-0 text-gray-400 dark:text-gray-500") + "</span>" +
      '<el-options anchor="bottom start" popover class="max-h-60 w-(--input-width) overflow-auto rounded-md bg-white py-1 divide-y divide-gray-100 dark:divide-white/5 text-base shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(1)] transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none sm:text-sm dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10">' +
      o.options.map(function (n) {
        return '<el-option value="' + esc(n) + '" class="block cursor-default truncate px-3 py-2 text-gray-900 select-none aria-selected:bg-blue-600 aria-selected:text-white dark:text-white dark:aria-selected:bg-blue-500">' + esc(n) + "</el-option>";
      }).join("") +
      "</el-options></el-autocomplete>" +
      '<p id="' + o.id + '-error" role="alert" class="hidden ' + f.ERROR_TEXT + '"></p>' +
      "</div>"
    );
  }

  // Masked numbers at Figma's fixed lengths (28623:40896: routing 10, account 17), so the mask doesn't give the length away.
  var MASK_STARS = { routing: "**********", account: "*****************" };
  // Bank "View Details" (Figma 28623:40896): ERP bank account name (fixes Action Required), Edit, Disconnect, masked numbers.
  function bankDetails(id) {
    var b = state.banks.filter(function (x) { return x.id === id; })[0];
    if (!b) return;
    var bank = bankById(b.bankId) || {};
    var missing = b.status === "action";
    function masked(key, label, value) {
      return (
        '<div class="flex flex-col gap-1"><dt class="type-label text-tertiary">' + esc(label) + "</dt>" +
        '<dd class="flex items-center gap-2 type-body text-default tabular-nums"><span data-sec-mask="' + key + '">' + MASK_STARS[key] + "</span>" +
        '<button type="button" data-sec-show="' + key + '" aria-pressed="false" class="inline-flex cursor-pointer rounded-sm text-gray-400 hover:text-gray-600 ' + FOCUS + ' dark:text-gray-500 dark:hover:text-gray-300"><span class="sr-only">Show ' + esc(label) + "</span>" + ICON.eye + ICON.eyeSlash + "</button></dd></div>"
      );
    }
    var body =
      '<div class="flex flex-col gap-6 p-4 sm:p-6">' +
      '<div class="flex flex-wrap items-center gap-3 rounded-lg bg-gray-50 p-4 dark:bg-white/5">' + '<img src="../../assets/smart-enroll/avatar-navy.svg?v=20261202b" alt="" width="32" height="32" class="size-8 shrink-0" />' +
      '<div class="flex min-w-0 flex-1 flex-col"><p class="flex flex-wrap items-center gap-2 text-sm/5 font-semibold text-gray-900 dark:text-white">' + esc(b.name || b.holder) + statusBadge(b.status) + "</p>" +
      '<p class="type-body text-tertiary">' + esc(bank.name) + ", ending in " + esc(String(b.account).slice(-4)) + "</p></div>" +
      '<div class="flex items-center gap-4"><button type="button" data-sec-edit class="' + SECONDARY_MD_LIB.replace("gap-1.5", "gap-1") + '">' + ICON.pencilEdit + "Edit</button>" +
      '<button type="button" data-sec-disconnect class="inline-flex cursor-pointer items-center gap-1.5 rounded-sm type-link text-red-600 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:text-red-400 dark:hover:text-red-300 dark:focus-visible:outline-red-400">' +
      ICON.unlink.replace("text-gray-400 dark:text-gray-500", "text-current") + "Disconnect</button></div></div>" +
      '<form data-sec-form novalidate class="flex max-w-sm flex-col">' + nameSearchField({
        id: "sec-bank-rename", value: b.name, options: data.erpBankAccountNames || [], placeholder: "Select a Bank Account Name",
        // Figma 28623:40896 "Intacct Bank Account Name". TODO(confirm): with no ERP connected the demo ERP (first provider,
        // Sage Intacct) names the field — Figma only shows the Intacct case.
        label: (erpFieldName() || defaultFieldName()) + " Bank Account Name",
      }) + "</form>" +
      (missing
        ? '<div class="flex gap-3 rounded-md bg-yellow-50 p-4 dark:bg-yellow-400/10">' + ICON.warnMini("size-5 shrink-0 text-yellow-500 dark:text-yellow-400") +
          '<div class="flex flex-col gap-1"><p class="type-label text-yellow-800 dark:text-yellow-300">' + esc(data.copy.nameMissing.title) + "</p>" +
          '<p class="type-body text-yellow-700 dark:text-yellow-300/80">' + esc(data.copy.nameMissing.text) + "</p></div></div>"
        : "") +
      '<dl class="grid gap-4 border-t border-gray-200 pt-6 sm:grid-cols-2 dark:border-white/10">' +
      '<div class="flex flex-col gap-1"><dt class="type-label text-tertiary">Bank Account Name</dt><dd class="type-body text-default">' + esc(b.holder) + "</dd></div>" +
      '<div class="flex flex-col gap-1"><dt class="type-label text-tertiary">Address</dt><dd class="type-body text-default">' + esc(b.address) + (b.zip && b.address.indexOf(b.zip) === -1 ? " " + esc(b.zip) : "") + "</dd></div>" +
      '<div class="flex flex-col gap-1"><dt class="type-label text-tertiary">Country</dt><dd class="flex items-center gap-2 type-body text-default">' + countryValue(b.country) + "</dd></div>" +
      '<div class="flex flex-col gap-1"><dt class="type-label text-tertiary">State</dt><dd class="type-body text-default">' + esc(b.state) + "</dd></div>" +
      '</dl><dl class="grid gap-4 border-t border-gray-200 pt-6 sm:grid-cols-2 dark:border-white/10">' +
      masked("routing", "ACH Routing Number", b.routing) + masked("account", "Account Number", b.account) +
      "</dl></div>";
    var dialog = wideDialog("bank-details", "max-w-200", headerBar({ id: "sec-bank-details-title", title: b.name || b.holder, invite: false }), body,
      footerBar("", '<button type="button" data-sec-save class="' + BTN.primaryXl + ' sm:w-50" disabled>Save</button>'), "sec-bank-details-title");
    var input = dialog.querySelector("#sec-bank-rename");
    var saveBtn = dialog.querySelector("[data-sec-save]");
    function syncSave() {
      saveBtn.disabled = input.value.trim() === (b.name || "");
      setFieldError(dialog, "sec-bank-rename", null);
    }
    input.addEventListener("input", syncSave);
    input.addEventListener("change", syncSave);
    function saveName() {
      var name = input.value.trim();
      var listed = (data.erpBankAccountNames || []).indexOf(name) > -1;
      // TODO(confirm): Figma shows no error state; a name that is not in the ERP list is refused with this line.
      if (!listed) { setFieldError(dialog, "sec-bank-rename", name ? "Select a Bank Account Name from the list." : "Bank Account Name is required."); input.focus(); return; }
      b.name = name;
      b.status = "connected";
      M().close();
      wide = null;
      commit({ focus: "#sec-bank-title" });
      toast("Bank account name saved.");
    }
    saveBtn.addEventListener("click", saveName);
    dialog.querySelector("[data-sec-form]").addEventListener("submit", function (e) { e.preventDefault(); if (!saveBtn.disabled) saveName(); });
    dialog.addEventListener("click", function (e) {
      var btn = e.target.closest && e.target.closest("[data-sec-show]");
      if (!btn) return;
      var key = btn.getAttribute("data-sec-show");
      var span = dialog.querySelector('[data-sec-mask="' + key + '"]');
      var show = btn.getAttribute("aria-pressed") !== "true";
      span.textContent = show ? b[key] : MASK_STARS[key];
      btn.setAttribute("aria-pressed", String(show));
      btn.querySelector('[data-icon="reveal"]').classList.toggle("hidden", show);
      btn.querySelector('[data-icon="hide"]').classList.toggle("hidden", !show);
      var sr = btn.querySelector(".sr-only");
      sr.textContent = sr.textContent.replace(show ? "Show" : "Hide", show ? "Hide" : "Show");
    });
    dialog.querySelector("[data-sec-edit]").addEventListener("click", function () {
      wide = null;
      var draft = JSON.parse(JSON.stringify(b));
      draft.saved = draft.creds || {};
      draft.creds = {};
      draft.credsEdit = {};
      bankWizard(draft);
    });
    dialog.querySelector("[data-sec-disconnect]").addEventListener("click", function () {
      wide = null;
      centered({
        id: "sec-bank-disconnect-title", tone: "danger", title: "Disconnect", text: "Are you sure you want to disconnect?", ok: "Disconnect",
        onOk: function () {
          state.banks = state.banks.filter(function (x) { return x.id !== id; });
          commit({ focus: "#sec-bank-title" });
          toast("Bank account disconnected.");
        },
      });
    });
  }

  /* ---------- boot ---------- */

  // Demo / QA: ?connectors=demo → ERP pending + one bank Action Required + one Connected; =api → API Connection;
  // =reset → empty. Overwrites the tab's sessionStorage once.
  function seedDemo() {
    var mode = new URLSearchParams(window.location.search).get("connectors");
    if (!mode) return;
    var d = data.bankDefaults;
    var b = biz();
    var bank = function (id, bankId, name, account) {
      return { id: id, bankId: bankId, name: name, holder: b.legalName || b.name, address: d.address, country: "United States", state: d.state, zip: d.zip, type: "checking", routing: d.routing, account: account, companyId: "", creds: Object.assign({}, d.treasuryCreds), status: name ? "connected" : "action" };
    };
    state = { source: null, view: "choices", erp: null, api: null, banks: [] };
    if (mode === "demo") {
      state.source = "erp";
      state.view = "detail";
      state.erp = { provider: "sage-intacct", email: applicant().email, status: "pending", validUntil: null };
      state.banks = [bank("ba_demo1", "bofa", "", d.account), bank("ba_demo2", "wells", "Payroll account", "7700552218")];
    } else if (mode === "api") {
      state.source = "api";
      state.view = "detail";
      state.api = { created: true };
    }
  }

  if (SE) {
    SE.registerTab(TAB, { render: function (el) { if (data) render(el); else ready.then(function () { render(el); }); } });
    SE.on("readonly-change", function () { draw(); });
    // Shell tab alert "Add bank account name" (R1 28619:77297) → View Details of the first Action Required bank.
    SE.on("tab-alert-action", function (detail) {
      if (!detail || detail.tabId !== TAB || readOnly()) return;
      var missing = state.banks.filter(function (b) { return b.status === "action"; })[0];
      if (missing) bankDetails(missing.id);
    });
    Promise.all([SE.ready, window.DataSource.load(DATA_PATH)])
      .then(function (res) {
        shellData = res[0];
        data = res[1];
        load();
        seedDemo();
        commit({ draw: false });
        resolveReady(data);
      })
      .catch(function (err) { console.error("SMART Enroll Connectors: could not load data", err); });
  }

  return {
    ready: ready,
    isComplete: isComplete,
    incompleteMessage: function () { return isComplete() || !data ? null : data.copy.incomplete; },
    getState: function () { return JSON.parse(JSON.stringify({ source: state.source, erp: state.erp, api: state.api, banks: state.banks })); },
    fxSlot: fxSlot,
  };
})();
