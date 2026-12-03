/**
 * smart-enroll/shell.js
 * Invite hook (T10): put data-se-invite="<where>" on ANY button/link ("Invite someone to help" in a tab, etc.) — the
 * shell's delegated click fires `invite` and invite.js opens the User Management Invite People modal.
 * SMART Enroll application shell (TCDM-5241, T1). Own shell, not <app-nav>/<app-topbar>.
 * Spec: wiki/products/smart-enroll/flows/application-shell.md (D-10, D-11, D-12, D-14).
 * Figma [R1] SMART Enroll jLooCmHwqJcYV5p5d8BHnO: 28107:8955 (menu anatomy), 28471:37074 (standard frame),
 * status boxes 28471:32962 / 31765 / 33991 / 35020 / 36047.
 *
 * Page: src/pages/smart-enroll/application.html. Data: src/data/smart-enroll.json.
 * Needs: data-source.js, onboarding-modal.js (OBModal, add-on remove confirm), shared.js (data-tooltip,
 * showGlobalTopToast), @tailwindplus/elements (business switcher, demo status select). The tabs load their own helpers
 * (e.g. file-upload.js for Business Information).
 * Demo status switcher: floating bar bottom-right (#se-demo-bar, prototype only); ?status=<id> too.
 * Connectors demo pill in the same bar (Connectors tab only): ?connectors=<key>, session only, "My data" restores.
 * Card heading: tab.cardTitle || tab.title (smart-enroll.json); the tab strip and prev/next always use tab.title.
 *
 * API (window.SmartEnroll) — for the tab tasks (T2+):
 *   ready                      Promise → data (the JSON)
 *   events: show-missing {tabId} — the user came back to a tab left incomplete; the tab flags its missing fields.
 *   registerTab(id, renderer)  renderer = fn(el, ctx) or { render(el, ctx) }; ctx = { tabId, readOnly, status,
 *                              data, addons }. Called once when the tab is first shown (and again via rerender(id)).
 *                              The body is wrapped in a <fieldset> that is `disabled` while read-only.
 *   rerender(id)
 *   setProgress(id, { required, filled, error })   per-tab counts → progress % + tab icon (✓ / in progress / empty;
 *                              error: true → Figma Tab "Error" amber exclamation, e.g. after a blocked submit)
 *   setTabAlert(tabId, { tone: 'amber'|'red'|'blue'|'green', title, text, icon: 'warning'?, action: label? }) / clearTabAlert(tabId)
 *                              Info Box above the tab card while that tab is active (R1 28619:77297); `action` adds a Secondary
 *                              sm button on the right that emits `tab-alert-action` {tabId}. Connectors' Action Required banks
 *                              raise it from the `smart-enroll:connectors-change` event.
 *   getProgress()              { percent, required, filled, tabs: { id: { required, filled, state } } }
 *   getStatus() / setStatus(id) / isReadOnly()
 *   getAddons() / hasAddon(id) / addAddon(id) / removeAddon(id, { confirm: false })
 *   getTabs() (visible) / getActiveTab() / goToTab(id) / next() / prev()
 *   on(name, fn) → off()       events on document as `smart-enroll:<name>` CustomEvents:
 *     tab-change {tabId, previous} · progress {percent,…} · status-change {status, previous, readOnly} ·
 *     readonly-change {readOnly} · addon-change {addon, added, tabs} · addon-discard {addon, tabs} ·
 *     business-change {business} · invite {source = the data-se-invite value} (cancelable; invite.js handles it) · submit {} (cancelable: preventDefault = handled)
 *   getPeople() / addPerson({ id, name, role, initials, color, photo }) / removePerson(id) / updatePerson(id, patch)   people shown as top-bar avatars (+ card header);
 *                              addPerson re-renders them (no duplicate ids). Invite people itself is invite.js (T10).
 *   getRole() / setRole(id)    "applicant" (default) | "contributor" — demo viewer, also ?role=contributor (kept for the tab).
 *                              A contributor fills and edits tabs but cannot submit: Next Step on the last tab is
 *                              aria-disabled with the tooltip "Only the applicant can submit this application" and next() does nothing.
 *   storageKey(tabId)          sessionStorage key a tab should keep its values in; dropped on add-on discard. Signed in
 *                              (se_account_v1 email), the shell mirrors it to localStorage se_app_v1 per email + business
 *                              ("saved application" below), so it survives a closed tab; tabs keep using sessionStorage.
 *   ui.yesNo({ name, value, attrs, labels }) / ui.choicePill({ name, value, text, checked, attrs }) / ui.CHOICE
 *                              shared YES / NO pill (Figma SE Buttons-Toggle 4929:491507), used by every tab.
 */
window.SmartEnroll = (function () {
  "use strict";

  var DATA_PATH = "../../data/smart-enroll.json";
  var ROOT = "../../";
  var KEY = { status: "se_status_v1", addons: "se_addons_v1", business: "se_business_v1", role: "se_role_v1", left: "se_left_tabs_v1" };
  var CONTRIBUTOR_REASON = "Only the applicant can submit this application";
  var LG = window.matchMedia("(min-width: 1024px)");

  var state = {
    data: null,
    status: "not-submitted",
    role: "applicant",
    addons: {},
    businessId: null,
    activeTab: null,
    progress: {},
  };
  var renderers = {};
  var mounted = {};
  var refs = {};
  var resolveReady;
  var ready = new Promise(function (resolve) { resolveReady = resolve; });

  /* ---------- classes (copied from the components skill; SMART System button sizes) ---------- */

  var FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  // Secondary lg (40px, Figma Button/Secondary Size=lg).
  var BTN_SECONDARY_LG =
    "inline-flex cursor-pointer items-center gap-2 rounded-md bg-white px-3 py-2 text-base font-semibold text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 aria-expanded:bg-gray-50 " + FOCUS +
    " dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/10 dark:hover:bg-white/20 dark:aria-expanded:bg-white/20";
  // Secondary / primary / danger xl (44px) for dialogs.
  var BTN_SECONDARY_XL =
    "inline-flex w-full cursor-pointer items-center justify-center rounded-md bg-white px-3.5 py-2.5 text-base font-semibold text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 " + FOCUS +
    " dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/10 dark:hover:bg-white/20";
  var BTN_DANGER_XL =
    "inline-flex w-full cursor-pointer items-center justify-center rounded-md bg-red-600 px-3.5 py-2.5 text-base font-semibold text-white shadow-xs hover:bg-red-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:bg-red-500 dark:shadow-none dark:hover:bg-red-400 dark:focus-visible:outline-red-400";
  // Link primary (Add / Invite actions).
  var LINK = "inline-flex cursor-pointer items-center gap-1.5 rounded-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors " + FOCUS + " dark:text-blue-400 dark:hover:text-blue-300";
  // Previous / next tab in the card footer: Figma Footer "Move between tabs" = Button/Link Secondary (no fill at rest).
  var BTN_NAV =
    "-mx-2.5 inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1.5 type-button text-gray-700 hover:bg-gray-100 hover:text-gray-900 " + FOCUS + " dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white";
  // Underline tabs (Card details page, card-manager-details.js).
  var TAB_BASE =
    "inline-flex h-10.5 shrink-0 cursor-pointer items-center gap-2 border-b-2 px-1 py-2.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  var TAB_ON = "border-blue-500 text-blue-600 hover:text-blue-700 dark:border-blue-400 dark:text-blue-300 dark:hover:text-blue-200";
  var TAB_OFF = "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:text-gray-400 dark:hover:border-white/20 dark:hover:text-gray-200";
  // Menu items (el-menu, card-manager-details.js).
  var MENU_ITEM =
    "flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-left text-sm/5 font-medium text-gray-700 hover:bg-gray-100 hover:text-gray-900 focus:outline-hidden data-focus:bg-gray-100 data-focus:text-gray-900 dark:text-gray-300 dark:hover:bg-white/5 dark:hover:text-white dark:data-focus:bg-white/5 dark:data-focus:text-white";
  // Select field trigger (components skill).
  var SELECT_TRIGGER =
    "group/select grid w-full cursor-default grid-cols-1 rounded-md bg-white py-1.5 pr-2 pl-3 text-left text-gray-900 outline-1 -outline-offset-1 outline-gray-300 hover:outline-gray-400 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 sm:text-sm/6 dark:bg-white/5 dark:text-white dark:outline-white/10 dark:hover:outline-white/20 dark:focus-visible:outline-blue-500";

  // Figma SE Badge 5385:385066: h20, radius 4 (rounded-sm), 1px border; Approved = green-100 / green-200 (not emerald).
  var BADGE = "inline-flex items-center gap-1 rounded-sm border px-2 py-0.5 text-xs/4 font-medium";
  var BADGE_TONE = {
    blue: "border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-400",
    green: "border-green-200 bg-green-100 text-green-800 dark:border-green-500/20 dark:bg-green-400/10 dark:text-green-400",
    gray: "border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300",
  };

  // Status box (Figma SE Main Menu 4511:349454 / Application Progress): Info Box, 20px icon + title (800) + text (700).
  // Pending enrollment data + Pending Approval = blue (icon blue-400), Approved = green (icon green-500).
  var STATUS_TONE = {
    amber: { box: "bg-amber-50 dark:bg-amber-400/10", title: "text-amber-800 dark:text-amber-200", text: "text-amber-700 dark:text-amber-300", icon: "text-amber-500 dark:text-amber-400" },
    blue: { box: "bg-blue-50 dark:bg-blue-400/10", title: "text-blue-800 dark:text-blue-200", text: "text-blue-700 dark:text-blue-300", icon: "text-blue-400 dark:text-blue-300" },
    // Figma [R1] Application Progress 28370:15445 "Approved" Info Box: emerald-50 / emerald-800 / emerald-700.
    emerald: { box: "bg-emerald-50 dark:bg-emerald-400/10", title: "text-emerald-800 dark:text-emerald-200", text: "text-emerald-700 dark:text-emerald-300", icon: "text-emerald-500 dark:text-emerald-400" },
    green: { box: "bg-green-50 dark:bg-green-400/10", title: "text-green-800 dark:text-green-200", text: "text-green-700 dark:text-green-300", icon: "text-green-500 dark:text-green-400" },
    red: { box: "bg-red-50 dark:bg-red-400/10", title: "text-red-800 dark:text-red-200", text: "text-red-700 dark:text-red-300", icon: "text-red-500 dark:text-red-400" },
  };

  /* ---------- icons ---------- */

  var ICON = {
    // Figma "Actions" Small: 18px icon in a p-0.5 rounded-md box (info bubbles, remove add-on).
    // Figma SE "Icon24/Duotone/Info-circle" 18px (Info Bubbles): 30% disc + solid i, currentColor.
    info: '<svg viewBox="0 0 18 18" fill="currentColor" aria-hidden="true" class="size-4.5"><path opacity="0.3" d="M9 16.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Z" /><path d="M9.75 8.25a.75.75 0 0 0-1.5 0V12a.75.75 0 0 0 1.5 0V8.25ZM9.75 6a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Z" /></svg>',
    userPlus: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 text-blue-500 dark:text-blue-400"><path d="M8 9C9.65685 9 11 7.65685 11 6C11 4.34315 9.65685 3 8 3C6.34315 3 5 4.34315 5 6C5 7.65685 6.34315 9 8 9Z" /><path d="M8 11C11.3137 11 14 13.6863 14 17H2C2 13.6863 4.68629 11 8 11Z" /><path d="M16 7C16 6.44772 15.5523 6 15 6C14.4477 6 14 6.44772 14 7V8H13C12.4477 8 12 8.44771 12 9C12 9.55228 12.4477 10 13 10H14V11C14 11.5523 14.4477 12 15 12C15.5523 12 16 11.5523 16 11V10H17C17.5523 10 18 9.55228 18 9C18 8.44772 17.5523 8 17 8H16V7Z" /></svg>',
    briefcase: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-blue-600 dark:text-blue-400"><path fill-rule="evenodd" d="M6 3.75A2.75 2.75 0 0 1 8.75 1h2.5A2.75 2.75 0 0 1 14 3.75v.443c.572.055 1.14.122 1.706.2C17.053 4.582 18 5.75 18 7.07v3.469c0 1.126-.694 2.191-1.83 2.54-1.952.599-4.024.921-6.17.921s-4.219-.322-6.17-.921C2.694 12.73 2 11.665 2 10.539V7.07c0-1.321.947-2.489 2.294-2.676A41.047 41.047 0 0 1 6 4.193V3.75Zm6.5 0v.325a41.622 41.622 0 0 0-5 0V3.75c0-.69.56-1.25 1.25-1.25h2.5c.69 0 1.25.56 1.25 1.25ZM10 10a1 1 0 0 0-1 1v.01a1 1 0 0 0 1 1h.01a1 1 0 0 0 1-1V11a1 1 0 0 0-1-1H10Z" clip-rule="evenodd" /><path d="M3 15.055v-.684c.126.053.255.1.39.142 2.092.642 4.313.987 6.61.987 2.297 0 4.518-.345 6.61-.987.135-.041.264-.089.39-.142v.684c0 1.347-.985 2.53-2.363 2.686a41.454 41.454 0 0 1-9.274 0C3.985 17.585 3 16.402 3 15.055Z" /></svg>',
    selector: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" clip-rule="evenodd" d="M5.22 10.22a.75.75 0 0 1 1.06 0L8 11.94l1.72-1.72a.75.75 0 1 1 1.06 1.06l-2.25 2.25a.75.75 0 0 1-1.06 0l-2.25-2.25a.75.75 0 0 1 0-1.06ZM10.78 5.78a.75.75 0 0 1-1.06 0L8 4.06 6.28 5.78a.75.75 0 0 1-1.06-1.06l2.25-2.25a.75.75 0 0 1 1.06 0l2.25 2.25a.75.75 0 0 1 0 1.06Z" /></svg>',
    check: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="ml-auto size-4 shrink-0 text-blue-600 dark:text-blue-400"><path fill-rule="evenodd" clip-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" /></svg>',
    checkCircle: function (cls) { return '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" clip-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" /></svg>'; },
    warningMini: function (cls) { return '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" clip-rule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" /></svg>'; },
    exclamationCircle: function (cls) { return '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" clip-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0v-4.5A.75.75 0 0 1 10 5Zm0 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" /></svg>'; },
    xCircle: function (cls) { return '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" clip-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM8.28 7.22a.75.75 0 0 0-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 1 0 1.06 1.06L10 11.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L11.06 10l1.72-1.72a.75.75 0 0 0-1.06-1.06L10 8.94 8.28 7.22Z" /></svg>'; },
    // Figma SE "Icon20/Solid/Clock" (Sticked add-on rows, Pending Approval status box + tab icon), currentColor.
    clock: function (cls) { return '<svg viewBox="0 0 18 18" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" clip-rule="evenodd" d="M9 16.2C12.9764 16.2 16.2 12.9764 16.2 9C16.2 5.02355 12.9764 1.8 9 1.8C5.02355 1.8 1.8 5.02355 1.8 9C1.8 12.9764 5.02355 16.2 9 16.2ZM9.9 5.4C9.9 4.90294 9.49706 4.5 9 4.5C8.50294 4.5 8.1 4.90294 8.1 5.4V9C8.1 9.23869 8.19482 9.46761 8.3636 9.6364L10.9092 12.182C11.2607 12.5335 11.8305 12.5335 12.182 12.182C12.5335 11.8305 12.5335 11.2607 12.182 10.9092L9.9 8.62721V5.4Z" /></svg>'; },
    // Figma SE "Icon20/Lined/In Progress" (added add-on rows, tab In progress), static, currentColor.
    spinner: function (cls) { return '<svg viewBox="0 0 18 18" fill="currentColor" aria-hidden="true" class="' + cls + '"><path d="M9.45008 16.1862C9.20202 16.2015 9 15.9985 9 15.75V14.85C9 14.6015 9.20218 14.4019 9.44986 14.3815C12.2217 14.1529 14.4 11.8308 14.4 8.99999C14.4 6.16915 12.2217 3.84707 9.44986 3.61846C9.20218 3.59804 9 3.39852 9 3.14999V2.24999C9 2.00146 9.20202 1.79853 9.45008 1.81383C13.2169 2.04616 16.2 5.1747 16.2 8.99999C16.2 12.8253 13.2169 15.9538 9.45008 16.1862Z" /><path d="M7.12712 14.0664C7.38843 14.163 7.53089 14.4579 7.41656 14.7119L7.05129 15.5236C6.95824 15.7304 6.72532 15.8371 6.51255 15.7588C6.19424 15.6416 5.88648 15.5025 5.59111 15.3435C5.39158 15.236 5.31709 14.9911 5.41009 14.7844L5.77536 13.9727C5.88971 13.7186 6.20491 13.6297 6.45045 13.7614C6.66755 13.8779 6.89353 13.98 7.12712 14.0664Z" /><path d="M5.59112 2.65652C5.3916 2.76397 5.3171 3.00895 5.4101 3.21561L5.77537 4.02732C5.88972 4.28143 6.20492 4.37032 6.45046 4.23857C6.66755 4.12208 6.89353 4.02001 7.12712 3.93363C7.38844 3.83699 7.5309 3.54216 7.41657 3.28809L7.0513 2.47638C6.95826 2.26962 6.72533 2.16291 6.51256 2.24124C6.19425 2.35843 5.88649 2.49746 5.59112 2.65652Z" /><path d="M1.81739 8.49549C1.80617 8.65762 1.80031 8.82122 1.8 8.98613V9.01389C1.80031 9.1788 1.80617 9.34242 1.81739 9.50455C1.83307 9.73101 2.02607 9.90002 2.25306 9.90002H3.14287C3.42113 9.90002 3.6315 9.64971 3.6126 9.37208C3.60424 9.24914 3.59999 9.12507 3.59999 9.00001C3.59999 8.87495 3.60424 8.75089 3.6126 8.62796C3.63149 8.35033 3.42113 8.10002 3.14286 8.10002H2.25306C2.02606 8.10002 1.83306 8.26904 1.81739 8.49549Z" /><path d="M3.25312 13.3381C3.38983 13.519 3.64341 13.5552 3.83348 13.4316L4.57964 12.9466C4.81318 12.7948 4.85291 12.4699 4.68524 12.2475C4.53639 12.0501 4.40078 11.8421 4.27972 11.6248C4.14421 11.3816 3.8313 11.2862 3.59788 11.438L2.85166 11.923C2.66141 12.0467 2.59165 12.2934 2.70185 12.4918C2.86604 12.7873 3.05041 13.07 3.25312 13.3381Z" /><path d="M3.59789 6.56204C3.8313 6.71376 4.14422 6.61835 4.27974 6.37517C4.40079 6.15794 4.5364 5.94994 4.68526 5.75248C4.85293 5.53006 4.81319 5.20515 4.57965 5.05335L3.8335 4.56834C3.64343 4.4448 3.38985 4.48103 3.25314 4.66186C3.05043 4.92997 2.86606 5.2127 2.70187 5.50821C2.59167 5.70656 2.66142 5.95333 2.85167 6.07699L3.59789 6.56204Z" /></svg>'; },
    // Heroicons v2 mini clipboard-document-list (Figma SE "Clipboard copy", Pending enrollment data status box). Status mark, not a copy action.
    clipboard: function (cls) { return '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" clip-rule="evenodd" d="M15.988 3.012A2.25 2.25 0 0 1 18 5.25v6.5A2.25 2.25 0 0 1 15.75 14H13.5V7A2.5 2.5 0 0 0 11 4.5H8.128a2.252 2.252 0 0 1 1.884-1.488A2.25 2.25 0 0 1 12.25 1h1.5a2.25 2.25 0 0 1 2.238 2.012ZM11.5 3.25a.75.75 0 0 1 .75-.75h1.5a.75.75 0 0 1 .75.75v.25h-3v-.25Z" /><path fill-rule="evenodd" clip-rule="evenodd" d="M2 7a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7Zm2 3.25a.75.75 0 0 1 .75-.75h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1-.75-.75Zm0 3.5a.75.75 0 0 1 .75-.75h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1-.75-.75Z" /></svg>'; },
    // Figma SE Step Tabs Status "Dot" (None): small solid dot.
    dot: function (cls) { return '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' + cls + '"><circle cx="10" cy="10" r="3" /></svg>'; },
    // Figma "in progress" mark: a dashed ring (static; motion-safe spin would distract on a tab).
    dashed: function (cls) { return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-dasharray="2.6 2.6" aria-hidden="true" class="' + cls + '"><circle cx="10" cy="10" r="7.25" /></svg>'; },
    plusDashed: '<span aria-hidden="true" class="inline-flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-gray-300 text-gray-400 group-hover/add:border-blue-500 group-hover/add:text-blue-500 group-disabled/add:border-gray-200 group-disabled/add:text-gray-300 dark:border-white/20 dark:text-gray-500 dark:group-hover/add:border-blue-400 dark:group-hover/add:text-blue-400 dark:group-disabled/add:border-white/10 dark:group-disabled/add:text-gray-600"><svg viewBox="0 0 20 20" fill="currentColor" class="size-5"><path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" /></svg></span>',
    x: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4.5"><path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" /></svg>',
    question: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM8.94 6.94a.75.75 0 1 1-1.061-1.061 3 3 0 1 1 2.871 5.026v.345a.75.75 0 0 1-1.5 0v-.5c0-.72.57-1.172 1.081-1.287A1.5 1.5 0 1 0 8.94 6.94ZM10 15a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clip-rule="evenodd" /></svg>',
    chevronDown: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-gray-400 transition-transform group-aria-expanded/help:rotate-180 motion-reduce:transition-none dark:text-gray-500"><path fill-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>',
    chevronLeft: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4.5 shrink-0 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" d="M11.78 5.22a.75.75 0 0 1 0 1.06L8.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06l-4.25-4.25a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0Z" clip-rule="evenodd" /></svg>',
    chevronRight: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4.5 shrink-0 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>',
    external: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4"><path d="M6.22 8.72a.75.75 0 0 0 1.06 1.06l5.22-5.22v1.69a.75.75 0 0 0 1.5 0v-3.5a.75.75 0 0 0-.75-.75h-3.5a.75.75 0 0 0 0 1.5h1.69L6.22 8.72Z" /><path d="M3.5 6.75c0-.69.56-1.25 1.25-1.25H7A.75.75 0 0 0 7 4H4.75A2.75 2.75 0 0 0 2 6.75v4.5A2.75 2.75 0 0 0 4.75 14h4.5A2.75 2.75 0 0 0 12 11.25V9a.75.75 0 0 0-1.5 0v2.25c0 .69-.56 1.25-1.25 1.25h-4.5c-.69 0-1.25-.56-1.25-1.25v-4.5Z" /></svg>',
    warning: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" class="size-6 text-red-600 dark:text-red-400"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" /></svg>',
  };

  /* ---------- helpers ---------- */

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function store(kind, key, value) {
    try {
      if (value === undefined) return JSON.parse(window[kind].getItem(key));
      if (value === null) window[kind].removeItem(key);
      else window[kind].setItem(key, JSON.stringify(value));
    } catch (e) {
      return null;
    }
    return value;
  }

  function emit(name, detail, cancelable) {
    var event = new CustomEvent("smart-enroll:" + name, { detail: detail || {}, cancelable: !!cancelable });
    document.dispatchEvent(event);
    return event;
  }

  function on(name, fn) {
    var handler = function (event) { fn(event.detail, event); };
    document.addEventListener("smart-enroll:" + name, handler);
    return function () { document.removeEventListener("smart-enroll:" + name, handler); };
  }

  function toast(message, tone) {
    if (typeof window.showGlobalTopToast === "function") window.showGlobalTopToast(message, { tone: tone || "success" });
  }

  function statusById(id) {
    return (state.data.statuses || []).filter(function (s) { return s.id === id; })[0];
  }

  function productById(id) {
    return (state.data.products || []).filter(function (p) { return p.id === id; })[0];
  }

  function tabById(id) {
    return (state.data.tabs || []).filter(function (t) { return t.id === id; })[0];
  }

  function phoneText(text) {
    return String(text || "").replace(/\{phone\}/g, (state.data.support || {}).phone || "");
  }

  /**
   * SMART System "Information circle + Tooltip" (components skill); trigger = Figma SE "Info Bubbles" (Actions Small:
   * p-0.5 rounded-md, hover gray-100 box). Figma Focus draws a 2px blue border; code keeps the shared outline (DS-038). `align: 'end'` anchors the bubble to
   * the icon's right edge so icons at the right of a narrow panel never push it off-screen.
   */
  // narrow: inside the left panel (scrolls, clips): 256px wide and opens ABOVE the icon so the panel edge never cuts it.
  function infoTip(id, label, text, align, narrow) {
    var pos = align === "end"
      ? "right-0 -mr-1 before:right-1.5"
      : "left-1/2 -translate-x-2/5 before:left-2/5 before:-translate-x-1/2";
    return (
      '<span class="group/info relative inline-flex shrink-0 items-center justify-center">' +
      '<span tabindex="0" role="button" aria-describedby="' + esc(id) + '" class="inline-flex cursor-help rounded-md p-0.5 text-gray-400 hover:text-gray-900 focus-visible:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:text-white dark:focus-visible:text-white dark:focus-visible:outline-blue-400">' +
      '<span class="sr-only">' + esc(label) + "</span>" + ICON.info + "</span>" +
      '<span id="' + esc(id) + '" role="tooltip" class="pointer-events-none invisible absolute z-30 w-max max-w-64 ' + (narrow ? "bottom-full mb-3 before:-bottom-1 " : "top-full mt-3 before:-top-1 sm:max-w-[343px] ") + 'rounded-lg bg-gray-900 p-3 text-left text-sm/5 font-normal text-gray-100 opacity-0 shadow-xs transition-opacity duration-150 group-hover/info:visible group-hover/info:opacity-100 group-has-focus-visible/info:visible group-has-focus-visible/info:opacity-100 before:absolute before:size-3 before:rotate-45 before:rounded-[2px] before:bg-inherit dark:bg-gray-950 dark:ring-1 dark:ring-white/10 ' + pos + '">' +
      esc(text) + "</span></span>"
    );
  }

  /**
   * Add-on info bubble = Figma SE "SE/Menu/Add-ons/Info Bubbles" 4511:349353 + Card 4511:349551.
   * Trigger (Actions Small, 22px): default gray-400 duotone icon; hover gray-100 square + gray-500; open (= SE Focus
   * variant) white square + 2px blue-600 ring. Opens on click / Enter / Space and on keyboard focus; closes on Esc,
   * outside click and blur (el-popover = native auto popover, top layer, so the narrow panel never clips it).
   * Popover: gray-900 panel rounded-lg shadow-2xl w-72, one card per product.infoCards item (gray-800 rounded-md p-4):
   * 36px product icon + outline pill badge, title (white, semibold, base), description (gray-300, sm).
   * Opens to the right of the menu (SE) on lg+, below the icon in the phone drawer.
   */
  var INFO_BADGE_TONE = {
    blue: "border-blue-400/50 bg-blue-500/20 text-blue-400",
    cyan: "border-cyan-400/50 bg-cyan-500/20 text-cyan-400",
    orange: "border-orange-400/50 bg-orange-500/20 text-orange-400",
    yellow: "border-yellow-400/50 bg-yellow-500/20 text-yellow-400",
    green: "border-emerald-400/50 bg-emerald-500/20 text-emerald-400",
  };
  var INFO_TRIGGER =
    "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-500 " +
    "aria-expanded:bg-white aria-expanded:text-gray-500 aria-expanded:outline-2 aria-expanded:-outline-offset-2 aria-expanded:outline-blue-600 " +
    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 " +
    "dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 dark:aria-expanded:bg-white/10 dark:aria-expanded:text-gray-300 dark:aria-expanded:outline-blue-400 dark:focus-visible:outline-blue-400";

  function infoBubble(p) {
    var id = "se-product-info-" + p.id;
    var cards = (p.infoCards || []).map(function (c) {
      return '<div class="flex flex-col gap-2.5 rounded-md bg-gray-800 p-4">' +
        '<div class="flex items-center gap-2">' +
        '<img src="' + ROOT + "assets/smart-enroll/" + esc(c.icon) + '.svg?v=20261126se" alt="" width="36" height="36" class="size-9 shrink-0" />' +
        '<span class="inline-flex items-center rounded-full border px-2 py-0.5 text-xs/4 font-medium ' + (INFO_BADGE_TONE[c.tone] || INFO_BADGE_TONE.blue) + '">' + esc(c.badge) + "</span></div>" +
        '<div class="flex flex-col gap-1.5"><p class="type-title-card text-white">' + esc(c.title) + "</p>" +
        '<p class="type-body text-gray-300">' + esc(c.text) + "</p></div></div>";
    }).join("");
    return (
      '<button type="button" popovertarget="' + id + '" data-se-info-trigger aria-expanded="false" class="' + INFO_TRIGGER + '">' +
      '<span class="sr-only">About ' + esc(p.name) + "</span>" + ICON.info + "</button>" +
      '<el-popover id="' + id + '" popover anchor="' + (LG.matches ? "right start" : "bottom end") + '" role="dialog" aria-label="About ' + esc(p.name) + '" ' +
      'class="w-72 max-w-[calc(100vw-2rem)] rounded-lg bg-gray-900 shadow-2xl ring-1 ring-white/10 [--anchor-gap:--spacing(3)] transition transition-discrete data-closed:opacity-0 data-enter:duration-150 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none dark:bg-gray-950">' +
      '<div class="flex flex-col gap-4 p-4">' + cards + "</div></el-popover>"
    );
  }

  /* ---------- state ---------- */

  function visibleTabs() {
    return (state.data.tabs || []).filter(function (t) { return !t.addon || state.addons[t.addon]; });
  }

  function isReadOnly() {
    var s = statusById(state.status);
    return !(s && s.editable);
  }

  // Tabs the user left with required fields still empty (Andrian 2026-11-30): they turn amber "!" until complete.
  function leftTabs() {
    return store("sessionStorage", KEY.left) || {};
  }

  function tabState(id) {
    var p = state.progress[id] || { required: 0, filled: 0 };
    if (p.error) return "error";
    if (p.required > 0 && p.filled >= p.required) return "complete";
    if (p.required > 0 && leftTabs()[id] && !isReadOnly()) return "attention";
    if (p.filled > 0) return "progress";
    return "empty";
  }

  function getProgress() {
    var required = 0;
    var filled = 0;
    var tabs = {};
    visibleTabs().forEach(function (t) {
      var p = state.progress[t.id] || { required: 0, filled: 0 };
      required += p.required;
      filled += Math.min(p.filled, p.required);
      tabs[t.id] = { required: p.required, filled: p.filled, state: tabState(t.id) };
    });
    // Every visible tab weighs the same, add-on tabs included as soon as they are added (Andrian 2026-11-30; Figma R1
    // shows 25% = 1 of 4 tabs done). A tab counts filled / required; a tab with nothing required counts as done.
    var list = visibleTabs();
    var share = list.reduce(function (sum, t) {
      var p = state.progress[t.id] || { required: 0, filled: 0 };
      return sum + (p.required ? Math.min(p.filled, p.required) / p.required : 1);
    }, 0);
    var percent = list.length ? Math.floor((share / list.length) * 100) : 0;
    return { percent: percent, required: required, filled: filled, tabs: tabs };
  }

  function pctClass(pct) {
    return pct <= 0 ? "w-0" : pct >= 100 ? "w-full" : "w-" + pct + "/100";
  }

  function defaultProgress(t) {
    return { required: t.required || 0, filled: t.filled || 0 };
  }

  /* ---------- top bar + card header: Invite people + avatars ---------- */

  function avatarHtml(person) {
    var ring = "ring-2 ring-white dark:ring-gray-900";
    if (person.photo) {
      return '<img src="' + esc(ROOT + person.photo) + '" alt="' + esc(person.name) + '" data-tooltip="' + esc(person.role ? person.name + " · " + person.role : person.name) + '" class="inline-block size-8 rounded-full object-cover ' + ring + '" />';
    }
    return (
      '<span role="img" aria-label="' + esc(person.name) + '" data-tooltip="' + esc(person.role ? person.name + " · " + person.role : person.name) + '" class="inline-flex size-8 items-center justify-center rounded-full ' + esc(person.color || "bg-gray-500") + " type-label-small text-white " + ring + '">' +
      esc(person.initials || "") + "</span>"
    );
  }

  function addPerson(person) {
    if (!person || !person.id || !state.data) return;
    state.data.people = state.data.people || [];
    if (state.data.people.some(function (p) { return p.id === person.id; })) return;
    state.data.people.push(person);
    renderPeople();
  }

  function updatePerson(id, patch) {
    if (!id || !state.data || !state.data.people) return;
    state.data.people = state.data.people.map(function (p) { return p.id === id ? Object.assign({}, p, patch) : p; });
    renderPeople();
  }

  function removePerson(id) {
    if (!id || !state.data || !state.data.people) return;
    var before = state.data.people.length;
    state.data.people = state.data.people.filter(function (p) { return p.id !== id; });
    if (state.data.people.length !== before) renderPeople();
  }

  function setRole(id) {
    state.role = id === "contributor" ? "contributor" : "applicant";
    store("sessionStorage", KEY.role, state.role);
    if (state.data) renderFooterNav();
  }

  function renderPeople() {
    var people = state.data.people || [];
    document.querySelectorAll("[data-se-people]").forEach(function (mount) {
      var where = mount.getAttribute("data-se-people");
      var size = "text-sm/5"; // Link Primary md everywhere (same as the Connectors "Invite someone to help")
      mount.innerHTML =
        '<span class="flex items-center gap-2.5">' +
        '<button type="button" data-se-invite="' + where + '" class="' + LINK.replace("rounded-sm", "rounded-md px-2.5 py-1.5").replace("gap-1.5", "gap-1") + " " + size + '">Invite people' + ICON.userPlus.replace("size-5", "size-4.5") + "</button>" +
        infoTip("se-invite-tip-" + where, "About inviting people", (state.data.invite || {}).info, "end") +
        "</span>" +
        '<span aria-hidden="true" class="' + (where === "top" ? "h-11" : "h-8") + ' w-px bg-gray-300 dark:bg-white/15"></span>' +
        '<span class="flex -space-x-2">' + people.map(avatarHtml).join("") + "</span>";
    });
  }

  /* ---------- business switcher (Figma Business Change/Action) ---------- */

  function currentBusiness() {
    var list = state.data.businesses || [];
    return list.filter(function (b) { return b.id === state.businessId; })[0] || list[0] || { name: "" };
  }

  // Business Change menu (Andrian 2026-11-30 screenshot; same pattern as the Supplier Portal switcher in
  // topbar-component.js and Sign in "Choose a Business"): current business card (blue initials, name, ID badge, green
  // check), Search business, the other businesses, Set Up a New Business, Sign out. el-popover (not el-menu) so the
  // search field gets every key.
  var ID_BADGE = "inline-flex w-fit shrink-0 items-center rounded-sm border border-gray-200 bg-gray-100 px-2 py-0.5 text-xs/4 font-medium text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300";
  // No native search clear (×) — not in the SMART System (Andrian 2026-11-30).
  var SEARCH_INPUT =
    "block w-full appearance-none rounded-md [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none bg-white py-2 pr-3 pl-10 text-base text-gray-900 outline-1 -outline-offset-1 outline-gray-300 placeholder:text-gray-400 " +
    "focus:outline-2 focus:-outline-offset-2 focus:outline-blue-600 sm:text-sm/6 dark:bg-white/5 dark:text-white dark:outline-white/10 dark:placeholder:text-gray-500 dark:focus:outline-blue-500";
  var SEARCH_ICON = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z" clip-rule="evenodd" /></svg>';
  var PLUS_ICON = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0"><path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z"/></svg>';
  var SIGN_UP_URL = "sign-up.html?new=1";
  var SIGN_IN_URL = "sign-in.html";

  function initialsOf(name) {
    var words = String(name || "").replace(/[^A-Za-z0-9 ]/g, " ").trim().split(/\s+/).filter(Boolean);
    return ((words[0] || "")[0] || "").concat((words[1] || "")[0] || "").toUpperCase();
  }

  function businessMenuHtml(id, current, list) {
    var others = list.filter(function (b) { return b.id !== current.id; });
    var rows = others.map(function (b) {
      return '<li><button type="button" data-se-business-pick="' + esc(b.id) + '" class="flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 active:bg-gray-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 dark:hover:bg-white/5 dark:active:bg-white/10 dark:focus-visible:outline-blue-400">' +
        '<span aria-hidden="true" class="flex size-10 shrink-0 items-center justify-center rounded-full bg-gray-500 text-base text-white">' + esc(initialsOf(b.name)) + "</span>" +
        '<span class="flex min-w-0 flex-1 flex-col items-start gap-1"><span class="w-full truncate text-sm/5 font-medium text-gray-700 dark:text-gray-200">' + esc(b.name) + "</span>" +
        // ID • who invited you (same as Sign in "Choose a Business"; Andrian 2026-11-30 screenshot).
        '<span class="flex w-full min-w-0 items-center gap-2"><span class="' + ID_BADGE + '">ID: ' + esc(b.number || "") + "</span>" +
        (b.invitedBy ? '<span aria-hidden="true" class="type-caption text-tertiary">•</span><span class="min-w-0 truncate type-caption text-secondary" title="' + esc(b.invitedBy) + '"><span class="sr-only">Invited by </span>' + esc(b.invitedBy) + "</span>" : "") +
        "</span></span></button></li>";
    }).join("");
    return (
      '<el-popover id="' + id + '" popover anchor="bottom end" role="dialog" aria-label="Choose a Business" ' +
      'class="flex max-h-[min(44rem,calc(100dvh-6rem))] w-[min(25rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-lg bg-white shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(2)] transition transition-discrete not-open:hidden data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10">' +
      '<div class="shrink-0 border-b border-gray-200 p-3 dark:border-white/10"><div class="flex items-center gap-3 rounded-lg bg-gray-50 p-4 dark:bg-white/5">' +
      '<span aria-hidden="true" class="flex size-12 shrink-0 items-center justify-center rounded-full bg-blue-600 text-lg text-white dark:bg-blue-500">' + esc(initialsOf(current.name)) + "</span>" +
      '<span class="flex min-w-0 flex-1 flex-col items-start gap-1"><span class="w-full truncate text-base/6 font-semibold text-gray-900 dark:text-white">' + esc(current.name) + "</span>" +
      '<span class="' + ID_BADGE + '">ID: ' + esc(current.number || "") + "</span></span>" +
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 self-start text-green-500 dark:text-green-400"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg>' +
      '<span class="sr-only">Current business</span></div></div>' +
      (others.length
        ? '<div class="shrink-0 border-b border-gray-200 p-4 dark:border-white/10"><div class="relative">' + SEARCH_ICON +
          '<input type="search" data-se-business-search placeholder="Search business" aria-label="Search business" class="' + SEARCH_INPUT + '" /></div></div>' +
          '<ul role="list" data-se-business-list class="min-h-0 flex-1 divide-y divide-gray-200 overflow-y-auto dark:divide-white/10">' + rows + "</ul>" +
          '<p data-se-business-empty role="status" class="hidden px-6 py-6 text-center type-body text-tertiary">No business matches your search.</p>'
        : "") +
      '<div class="flex shrink-0 justify-center border-t border-gray-200 p-4 dark:border-white/10"><a href="' + SIGN_UP_URL + '" class="' + LINK + ' px-2 py-1.5 text-base">' + PLUS_ICON + "Set Up a New Business</a></div>" +
      '<div class="shrink-0 border-t border-gray-200 p-4 dark:border-white/10"><button type="button" data-se-sign-out class="' + BTN_SECONDARY_LG + ' w-full justify-center">Sign out</button></div>' +
      "</el-popover>"
    );
  }

  function renderBusiness() {
    var list = state.data.businesses || [];
    var current = currentBusiness();
    document.querySelectorAll("[data-se-business]").forEach(function (mount) {
      var where = mount.getAttribute("data-se-business");
      var id = "se-business-menu-" + where;
      mount.innerHTML =
        '<button type="button" popovertarget="' + id + '" aria-expanded="false" class="' + BTN_SECONDARY_LG + (where === "drawer" ? " w-full" : " max-w-64 xl:max-w-80") + '">' +
        '<span class="sr-only">Business: </span>' + ICON.briefcase +
        '<span class="truncate" title="' + esc(current.name) + '">' + esc(current.name) + "</span>" + ICON.selector + "</button>" +
        businessMenuHtml(id, current, list);
    });
  }

  function filterBusinesses(input) {
    var pop = input.closest("el-popover");
    var q = input.value.trim().toLowerCase();
    var shown = 0;
    pop.querySelectorAll("[data-se-business-list] li").forEach(function (li) {
      var match = li.textContent.toLowerCase().indexOf(q) !== -1;
      li.classList.toggle("hidden", !match);
      if (match) shown += 1;
    });
    var empty = pop.querySelector("[data-se-business-empty]");
    if (empty) empty.classList.toggle("hidden", shown > 0);
  }

  function signOut() {
    store("sessionStorage", KEY.business, null);
    store("sessionStorage", "se_account_v1", null);
    try { window.sessionStorage.removeItem("se_signup_v1"); } catch (e) { /* storage off */ }
    window.location.href = SIGN_IN_URL;
  }

  // A business the user created (Sign up, saved on the email) has only its applicant until someone is invited
  // (Andrian 2026-12-01); the demo businesses keep the demo people (smart-enroll.json). invite.js keeps each saved
  // business's members apart and re-adds them on business-change.
  function applyBusinessPeople() {
    if (!state.basePeople) state.basePeople = (state.data.people || []).slice();
    state.data.people = currentBusiness().saved ? state.basePeople.slice(0, 1) : state.basePeople.slice();
  }

  function pickBusiness(id) {
    if (id === state.businessId) return;
    if (swapBusiness(id)) return; // signed in: each business keeps its own saved application (reloads)
    state.businessId = id;
    store("sessionStorage", KEY.business, id);
    applyBusinessPeople();
    renderPeople();
    renderBusiness();
    var b = currentBusiness();
    toast("Switched to " + b.name + ".");
    emit("business-change", { business: b });
  }

  /* ---------- left panel ---------- */

  function renderProgress() {
    var p = getProgress();
    var badge = refs.panel.querySelector("[data-se-progress-badge]");
    var bar = refs.panel.querySelector("[data-se-progress-bar]");
    var fill = refs.panel.querySelector("[data-se-progress-fill]");
    var done = state.status === "approved" || p.percent >= 100;
    // Figma State=Approved: green badge with a 14px check circle (pl-1), green bar fill.
    badge.innerHTML = (done ? ICON.checkCircle("size-3.5 shrink-0 text-emerald-500 dark:text-emerald-400") : "") + esc(p.percent + "%");
    // Figma Application Progress badge: fully rounded (r512).
    badge.className = BADGE.replace("rounded-sm", "rounded-full") + " " + (done ? "border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-500/20 dark:bg-emerald-400/10 dark:text-emerald-400 pl-1" : BADGE_TONE.blue);
    bar.setAttribute("aria-valuenow", String(p.percent));
    bar.setAttribute("aria-valuetext", p.percent + "% · " + p.filled + " of " + p.required + " required fields");
    // Tailwind v4 fraction width (w-37/100), so the bar stays class-only (no inline style).
    fill.className = fill.className.replace(/\bw-(0|full|\d+\/100)\b/g, "").replace(/\s*\b(dark:)?bg-(blue|emerald|green)-\d+\b/g, "").trim() + " " + pctClass(p.percent) +
      (done ? " bg-emerald-500 dark:bg-emerald-400" : " bg-blue-600 dark:bg-blue-500");
    emit("progress", p);
  }

  function renderStatusBox() {
    var box = refs.panel.querySelector("[data-se-status-box]");
    var s = statusById(state.status);
    if (!s || !s.tone) {
      box.className = "hidden";
      box.innerHTML = "";
      return;
    }
    var tone = STATUS_TONE[s.tone] || STATUS_TONE.blue;
    var iconCls = "mt-0.5 size-5 shrink-0 " + tone.icon;
    var icon = s.icon === "check" ? ICON.checkCircle(iconCls)
      : s.icon === "exclamation" ? ICON.exclamationCircle(iconCls)
      : s.icon === "x" ? ICON.xCircle(iconCls)
      : s.icon === "progress" ? ICON.spinner(iconCls) // Figma Icon20/Lined/In Progress (Pending Enrollment Data / Approval)
      : s.icon === "clock" ? ICON.clock(iconCls)
      : s.icon === "clipboard" ? ICON.clipboard(iconCls)
      : ICON.dashed(iconCls);
    box.className = "flex gap-2 rounded-md p-3 " + tone.box;
    box.innerHTML =
      icon +
      '<div class="flex min-w-0 flex-col gap-2">' +
      '<p class="type-label ' + tone.title + '">' + esc(s.label) + "</p>" +
      '<p class="type-body ' + tone.text + '">' + esc(phoneText(s.text)) + "</p>" +
      "</div>";
  }

  // Figma SE (In Progress) Main Menu/Add-ons 4511:377691, row h52 rounded-md. 1px border = p-2.5, 2px border = p-2 (same height).
  var ROW = "flex items-center justify-between gap-2 rounded-md border border-gray-200 bg-white p-2.5 dark:border-white/10 dark:bg-gray-900";
  // Figma "Actions" Small (remove add-on): p-0.5 rounded-md, 18px X, gray-400 → hover gray-100 box + gray-500.
  var ACTION_SM =
    "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-500 " + FOCUS +
    " disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-gray-400 dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 dark:disabled:hover:bg-transparent dark:disabled:hover:text-gray-500";

  function productLogo(p) {
    // Figma "Master ADDS-ON": 32px gradient circle + white 20px product logomark (asset per product), shadow/sm.
    return '<img src="' + ROOT + "assets/smart-enroll/addon-" + esc(p.id) + '.svg?v=20261126se" alt="" width="32" height="32" class="size-8 shrink-0 rounded-full shadow-xs" />';
  }

  /**
   * One add-on row per SE variant:
   *   base (AP/AR) while editable        → Added=On without X (2px blue border, logo, In Progress spinner, info)
   *   add-on added while editable        → Added=On (same + X = remove, confirm modal)
   *   base / added add-on when read-only → Sticked/Not editable (1px gray border, logo, Clock, info; no plus, no X)
   *   not added                          → Added=Off (dashed plus gray-300, blue label; hover gray-50 bg + blue-500 ring)
   *   soon (Supply Chain Financing, D-10) → disabled Added=Off, no badge, no action
   * Status icon sits right after the label; the info bubble is always the trailing slot (before X).
   */
  function productRow(p) {
    var tip = infoBubble(p);
    var readOnly = isReadOnly();
    var on = p.kind === "base" || (p.kind === "addon" && state.addons[p.id]);
    if (on) {
      var label = '<span class="min-w-0 truncate type-label text-gray-800 dark:text-gray-100">' + esc(p.name) + "</span>";
      if (readOnly) {
        return '<li class="' + ROW + '">' +
          '<span class="flex min-w-0 items-center gap-2">' + productLogo(p) + label +
          ICON.clock("size-4.5 shrink-0 text-blue-500 dark:text-blue-400") + '<span class="sr-only">(' + (p.kind === "base" ? "included" : "added") + ", pending)</span></span>" +
          '<span class="flex shrink-0 items-center">' + tip + "</span></li>";
      }
      var remove = p.kind === "addon"
        ? '<button type="button" data-se-addon-remove="' + esc(p.id) + '" data-tooltip="Remove ' + esc(p.name) + '" class="' + ACTION_SM + '"><span class="sr-only">Remove ' + esc(p.name) + "</span>" + ICON.x + "</button>"
        : "";
      // No blue 2px "focus" border on the added product (Andrian 2026-11-30; Figma R1 Application Progress shows a plain row).
      return '<li class="' + ROW + '">' +
        '<span class="flex min-w-0 items-center gap-2">' + productLogo(p) + label +
        ICON.spinner("size-4.5 shrink-0 text-blue-500 dark:text-blue-400") + '<span class="sr-only">(' + (p.kind === "base" ? "included" : "added") + ", in progress)</span></span>" +
        '<span class="flex shrink-0 items-center">' + tip + remove + "</span></li>";
    }
    if (p.kind === "soon") {
      // D-10: listed but not addable (disabled Added=Off look, no click action). No "Coming soon" badge (PO 2026-11-26).
      return '<li class="' + ROW + '">' +
        '<button type="button" disabled class="group/add flex min-w-0 flex-1 cursor-not-allowed items-center gap-2 text-left text-gray-400 dark:text-gray-500">' + ICON.plusDashed +
        '<span class="min-w-0 truncate type-label text-gray-400 dark:text-gray-500">' + esc(p.name) + '<span class="sr-only"> (not available yet)</span></span></button>' + tip + "</li>";
    }
    // Added=Off. Hover (SE): row gray-50, dashed ring + plus blue-500, label stays blue-600. Pressed (not drawn): gray-100.
    return '<li class="' + ROW + ' has-[[data-se-addon-add]:hover:not(:disabled)]:bg-gray-50 has-[[data-se-addon-add]:active:not(:disabled)]:bg-gray-100 dark:has-[[data-se-addon-add]:hover:not(:disabled)]:bg-white/5 dark:has-[[data-se-addon-add]:active:not(:disabled)]:bg-white/10">' +
      '<button type="button" data-se-addon-add="' + esc(p.id) + '"' + (readOnly ? " disabled" : "") +
      ' class="group/add flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-sm text-left text-blue-600 ' + FOCUS + ' disabled:cursor-not-allowed disabled:text-gray-400 dark:text-blue-400 dark:disabled:text-gray-500">' + ICON.plusDashed +
      '<span class="min-w-0 truncate type-label text-blue-600 group-disabled/add:text-gray-400 dark:text-blue-400 dark:group-disabled/add:text-gray-500"><span class="sr-only">Add </span>' + esc(p.name) + "</span></button>" +
      tip + "</li>";
  }

  function renderProducts() {
    refs.panel.querySelector("[data-se-products]").innerHTML = (state.data.products || []).map(productRow).join("");
  }

  function renderHelp() {
    var h = state.data.help || {};
    var mount = refs.panel.querySelector("[data-se-help]");
    // Toggle = Figma SE Transcard Support Off (question icon + gray-500 label, chevron). Expanded content per R1 28107:8955
    // (content rule): "SMART Suite Knowledge Base" link + info bubble (help.linkLabel / href / info). The SE popover
    // (support team card, Email / Call) is replaced by this R1 content (DS row in discrepancies.md).
    mount.innerHTML =
      '<button type="button" aria-expanded="false" aria-controls="se-help-body" data-se-help-toggle class="group/help -mx-2 flex cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-left text-gray-500 hover:bg-gray-50 hover:text-gray-700 ' + FOCUS + ' dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-gray-200">' +
      ICON.question + '<span class="flex-1 type-label">' + esc(h.title) + "</span>" + ICON.chevronDown + "</button>" +
      '<div id="se-help-body" hidden class="flex items-center gap-1 pl-7">' +
      '<a href="' + esc(h.href) + '" target="_blank" rel="noopener noreferrer" class="' + LINK + ' text-sm">' + esc(h.linkLabel) +
      '<span class="sr-only"> (opens in a new tab)</span></a>' +
      infoTip("se-help-tip", "About " + h.linkLabel, h.info, "end", true) +
      "</div>";
  }

  /* ---------- tabs + main card ---------- */

  /**
   * Figma SE Step Tabs Status Icons 4944:363327 (18px): None = gray-400 dot, In progress = blue-500 spinner,
   * Pending Approval = blue-500 clock, Approved / Completed = green-500 check, Error = amber-500 exclamation.
   * Hover / focus on the icon shows the shared dark tooltip (SE 1240:272484, status + "filled / required" like the SE
   * status dropdown). Titles from SE Status Description 5242:334566 (Progress / Error / Completed); the
   * description lines are adapted from its designer notes: TODO(confirm) wording with design.
   */
  var TAB_STATUS = {
    empty: { label: "Not started", text: "No required field filled yet." },
    progress: { label: "In progress", text: "At least one field is filled." },
    // Left with required fields still empty: amber "!" like Error, but the tooltip still says In progress (Andrian 2026-11-30).
    attention: { label: "In progress", text: "Some required fields are still empty." },
    error: { label: "Error", text: "Required fields are missing or have a wrong format." },
    complete: { label: "Completed", text: "All required fields are filled in with no format errors." },
    pending: { label: "Pending Approval", text: "Submitted and under review." },
    approved: { label: "Approved", text: "Verified and approved." },
  };

  // A tab not started yet shows the same In progress mark as a started one (Andrian 2026-11-30: no gray dot).
  function shownTabState(id) {
    var s = state.status === "pending-approval" ? "pending" : state.status === "approved" ? "approved" : tabState(id);
    return s === "empty" ? "progress" : s;
  }

  function tabIcon(id) {
    var s = shownTabState(id);
    var cls = "size-4.5 shrink-0 ";
    var icon = s === "error" || s === "attention" ? ICON.exclamationCircle(cls + "text-amber-500 dark:text-amber-400")
      : s === "complete" || s === "approved" ? ICON.checkCircle(cls + "text-emerald-500 dark:text-emerald-400") // Figma R1 Tab Menu 29761:29762: #10b981
      : s === "progress" ? ICON.spinner(cls + "text-blue-500 dark:text-blue-400")
      : s === "pending" ? ICON.clock(cls + "text-blue-500 dark:text-blue-400")
      : ICON.dot(cls + "text-gray-400 dark:text-gray-500");
    var p = state.progress[id] || { required: 0, filled: 0 };
    var meta = TAB_STATUS[s];
    var counts = p.required > 0 && s !== "pending" && s !== "approved" ? " " + Math.min(p.filled, p.required) + " / " + p.required + " required fields." : "";
    var tip = meta.label + ". " + meta.text + counts;
    // Hover / keyboard focus shows the tab status tooltip (Andrian 2026-11-30): "In progress 7 / 14", or for a tab with a
    // checklist (Connectors, Configuration) a card of its items. The sr-only text gives the same to screen readers.
    return '<span data-se-tabtip="' + esc(id) + '" class="inline-flex shrink-0">' + icon + '</span><span class="sr-only">(' + esc(tip) + ")</span>";
  }

  function renderTabs() {
    var tabs = visibleTabs();
    refs.tabs.innerHTML = tabs.map(function (t) {
      var on = t.id === state.activeTab;
      return '<button type="button" role="tab" id="se-tab-' + esc(t.id) + '" data-se-tab="' + esc(t.id) + '" aria-controls="se-panel-' + esc(t.id) + '" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '" class="' + TAB_BASE + " " + (on ? TAB_ON : TAB_OFF) + '">' +
        esc(t.title) + tabIcon(t.id) + "</button>";
    }).join("");
  }

  function placeholderRenderer(el, ctx) {
    var t = tabById(ctx.tabId) || {};
    el.innerHTML =
      '<div class="flex flex-col items-center gap-2 rounded-lg border border-dashed border-gray-300 px-6 py-12 text-center dark:border-white/15">' +
      '<p class="type-title-small text-default">' + esc(t.title) + "</p>" +
      '<p class="max-w-md type-description text-tertiary">The fields of this tab come in a later task. The shell already counts its required fields toward the progress.</p>' +
      "</div>";
  }

  function ctxFor(id) {
    return { tabId: id, readOnly: isReadOnly(), status: state.status, data: state.data, addons: getAddons() };
  }

  function ensurePanel(id) {
    var panel = document.getElementById("se-panel-" + id);
    if (!panel) {
      panel = document.createElement("div");
      panel.id = "se-panel-" + id;
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", "se-tab-" + id);
      panel.setAttribute("tabindex", "0");
      panel.className = "p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 sm:p-6 dark:focus-visible:outline-blue-400";
      panel.hidden = true;
      panel.innerHTML = '<fieldset data-se-fieldset class="min-w-0"><legend class="sr-only">' + esc((tabById(id) || {}).title) + "</legend><div data-se-body></div></fieldset>";
      refs.panels.appendChild(panel);
    }
    return panel;
  }

  function mountTab(id, force) {
    var panel = ensurePanel(id);
    if (mounted[id] && !force) return;
    var body = panel.querySelector("[data-se-body]");
    var r = renderers[id] || placeholderRenderer;
    var fn = typeof r === "function" ? r : r.render;
    body.innerHTML = "";
    fn(body, ctxFor(id));
    mounted[id] = true;
  }

  function renderActive() {
    var t = tabById(state.activeTab);
    refs.title.textContent = t ? t.cardTitle || t.title : "";
    refs.description.textContent = t ? t.description : "";
    visibleTabs().forEach(function (v) {
      var panel = document.getElementById("se-panel-" + v.id);
      if (panel) panel.hidden = v.id !== state.activeTab;
    });
    // Panels of removed add-on tabs go away.
    Array.prototype.forEach.call(refs.panels.children, function (panel) {
      var id = panel.id.replace("se-panel-", "");
      if (!visibleTabs().some(function (v) { return v.id === id; })) panel.hidden = true;
    });
    mountTab(state.activeTab);
    document.getElementById("se-panel-" + state.activeTab).hidden = false;
    applyReadOnly();
    renderFooterNav();
  }

  function renderFooterNav() {
    var tabs = visibleTabs();
    var i = tabs.findIndex(function (t) { return t.id === state.activeTab; });
    var prev = tabs[i - 1];
    var next = tabs[i + 1];
    refs.prevSlot.innerHTML = prev
      ? '<button type="button" data-se-go="' + esc(prev.id) + '" class="' + BTN_NAV + '">' + ICON.chevronLeft + '<span class="sr-only">Previous: </span>' + esc(prev.title) + "</button>"
      : "";
    refs.nextSlot.innerHTML = next
      ? '<button type="button" data-se-go="' + esc(next.id) + '" class="' + BTN_NAV + '"><span class="sr-only">Next: </span>' + esc(next.title) + ICON.chevronRight + "</button>"
      : "";
    var last = !next;
    var noSubmit = last && state.role === "contributor";
    refs.next.disabled = last && isReadOnly();
    // aria-disabled (not disabled) so the button stays focusable and the reason tooltip shows on hover and focus.
    refs.next.setAttribute("aria-disabled", String(noSubmit));
    if (noSubmit) refs.next.setAttribute("data-tooltip", CONTRIBUTOR_REASON);
    else refs.next.removeAttribute("data-tooltip");
    refs.next.setAttribute("aria-label", last ? "Next Step: submit the application" : "Next Step: " + next.title);
  }

  function applyReadOnly() {
    var ro = isReadOnly();
    refs.panels.querySelectorAll("[data-se-fieldset]").forEach(function (fs) { fs.disabled = ro; });
  }

  function goToTab(id, opts) {
    if (!visibleTabs().some(function (t) { return t.id === id; })) return false;
    var previous = state.activeTab;
    if (previous && previous !== id) {
      var pp = state.progress[previous] || { required: 0, filled: 0 };
      if (pp.required > 0 && pp.filled < pp.required) {
        var left = leftTabs();
        left[previous] = true;
        store("sessionStorage", KEY.left, left);
      }
    }
    state.activeTab = id;
    var url = new URL(window.location.href);
    url.searchParams.set("tab", id);
    window.history.replaceState(null, "", url);
    renderTabs();
    renderTabAlert();
    renderActive();
    if (opts && opts.focusTab) {
      var btn = document.getElementById("se-tab-" + id);
      if (btn) btn.focus();
    }
    var tabBtn = document.getElementById("se-tab-" + id);
    if (tabBtn && tabBtn.scrollIntoView) tabBtn.scrollIntoView({ block: "nearest", inline: "nearest" });
    if (previous !== id) emit("tab-change", { tabId: id, previous: previous });
    // Back on a tab left incomplete (amber "!"): ask it to show what is still missing (Andrian 2026-11-30).
    if (previous !== id && tabState(id) === "attention") emit("show-missing", { tabId: id });
    return true;
  }

  function step(dir) {
    var tabs = visibleTabs();
    var i = tabs.findIndex(function (t) { return t.id === state.activeTab; });
    var target = tabs[i + dir];
    if (target) {
      goToTab(target.id);
      if (refs.main.getBoundingClientRect().top < 0) refs.main.scrollIntoView({ block: "start" });
      return true;
    }
    return false;
  }

  function next() {
    if (step(1)) return;
    if (state.role === "contributor") return;
    // Last tab: Submission is T11. Stub event; listeners call preventDefault() when they handle it.
    var event = emit("submit", { status: state.status, progress: getProgress() }, true);
    if (!event.defaultPrevented) toast("Submission opens here in a later release.", "info");
  }

  /* ---------- demo status seed ---------- */

  // Pending Approval / Approved / Declined / Suspended mean the application was submitted complete: every tab is filled with
  // valid demo data (the same sessionStorage keys the tab scripts read). Not submitted / Pending enrollment data restore
  // what the user had before (snapshot in SEED_BACKUP). Financial and Business Plan (Merchant Services add-on) are seeded by
  // merchant-services.js itself (it owns that config), when SmartEnroll.isDemoSeeded() is true.
  var SEED_BACKUP = "se_demo_backup_v1";
  // Connectors demo pill (?connectors=<key>): { raw } = the Connectors tab value without the demo (see syncConnectorsDemo).
  var CONN_BACKUP = "se_connectors_demo_backup_v1";
  var COMPLETE_STATUSES = { "pending-approval": true, approved: true, declined: true, suspended: true };
  var DEMO_FILE = { name: "resume_back_end_developer.pdf", size: 245760, type: "PDF" };
  var STATE_NAMES = { OR: "Oregon", OH: "Ohio", CT: "Connecticut", CO: "Colorado", TX: "Texas" };

  function tabStorageKeys() {
    var keys = [];
    for (var i = 0; i < window.sessionStorage.length; i++) {
      var k = window.sessionStorage.key(i);
      if (k && k.indexOf("se_tab_") === 0) keys.push(k);
    }
    return keys;
  }

  // A business saved from Sign up keeps its own Country (and address): UK / Canada get values from their own lists
  // (business-information.js STRUCTURES_UK / _CA, ORG_ID_TYPES_UK / _CA), not the US demo ones (Andrian 2026-12-02).
  var DEMO_BY_COUNTRY = {
    GB: { structure: "Private Limited Company (Ltd)", orgIdType: "Company Registration Number (CRN)", orgIdNumber: "09876543" },
    CA: { structure: "Corporations (C-Corp and S-Corp)", orgIdType: "Business Number", orgIdNumber: "123456789" },
  };

  function demoCountry(v) {
    var t = String(v || "").trim().toLowerCase();
    if (t === "gb" || t === "uk" || t.indexOf("united kingdom") === 0) return "GB";
    if (t === "ca" || t === "canada") return "CA";
    return "US";
  }

  function demoBusinessModel(b, isFirst) {
    var sp = b.signupPrefill;
    if (!sp && isFirst) {
      var su = store("sessionStorage", "se_signup_v1");
      sp = su && (su.prefill || su.business);
    }
    var country = demoCountry(sp && sp.country);
    if (country !== "US") {
      var base = demoBusinessModel(Object.assign({}, b, { signupPrefill: null }), false);
      var c = DEMO_BY_COUNTRY[country];
      return Object.assign(base, {
        legalName: sp.legalName || base.legalName, country: country, structure: c.structure, orgIdType: c.orgIdType, orgIdNumber: c.orgIdNumber,
        address: sp.legalAddress || "", address2: "", city: sp.city || "", zip: sp.zip || "",
        state: country === "GB" ? "" : sp.state || "", phone: sp.phone || base.phone, email: sp.email || base.email,
      });
    }
    var parts = String(b.legalAddress || "").split(",").map(function (x) { return x.trim(); });
    var last = /^([A-Za-z]{2})\s+(\d{5})/.exec(parts[parts.length - 1]) || [];
    var host = String(b.website || "").replace(/^www\./, "");
    return {
      legalName: b.legalName || b.name, referenceId: "", structure: /LLC/.test(b.structure) ? "Limited Liability Company (LLC)" : "Corporations (C-Corp and S-Corp)",
      stockSymbol: "", address: parts[0] || "", address2: parts.length > 3 ? parts.slice(1, -2).join(", ") : "", city: parts[parts.length - 2] || "",
      zip: last[2] || "", state: STATE_NAMES[last[1]] || "", phone: b.phone || "", email: b.email || "", website: b.website || "",
      csEmail: "support@" + host, csPhone: b.phone || "", orgIdType: "Tax Identification Number", orgIdNumber: b.orgIdNumber || "4723250093",
      dba: "no", dbaName: "", files: { icon: [], logo: [], dbaStatement: [] }, bannerDismissed: true,
    };
  }

  function seAccountEmail() {
    var a = store("sessionStorage", "se_account_v1");
    return a && a.email ? a.email : "";
  }

  function seedCompleteApplication() {
    var d = state.data;
    var write = function (tabId, v) { store("sessionStorage", storageKey(tabId), v); };
    var models = {};
    (d.businesses || []).forEach(function (b, i) { models[b.id] = demoBusinessModel(b, i === 0); });
    write("business-information", models);
    var applicant = d.applicant || {};
    write("ownership", {
      owners: [{
        id: "own_demo", type: "individual", firstName: applicant.firstName || "Jordan", lastName: applicant.lastName || "Ellis", legalName: "", answer: "yes", share: "100",
        details: { dob: "04-12-1980", country: "US", address1: "120 Harbor View Drive", address2: "", city: "Portland", state: "OR", zip: "97209", phone: applicant.phone || "", email: applicant.email || "", nationality: "US", idType: "passport", idNumber: "X1234567", idCountry: "US" },
        govId: [DEMO_FILE],
      }],
      doc: [DEMO_FILE],
    });
    write("connectors", {
      source: "erp", view: "detail", api: null,
      erp: { provider: "quickbooks", email: seAccountEmail() || applicant.email || "", status: "connected", validUntil: "11/26/2027" },
      banks: [{ id: "ba_demo1", bankId: "bofa", name: "Pacific Coast Bank Checking", holder: ((d.businesses || [])[0] || {}).legalName || "", address: "", country: "United States", state: "OR", zip: "97209", type: "checking", routing: "021000021", account: "000123454821", companyId: "", status: "connected" }],
    });
    write("configuration", { account: "ba_demo1", min: "100.00", max: "50,000.00" }); // = the demo bank seeded in connectors above
    if (state.addons["cross-border"]) {
      write("transactional", { "estimated-count": "1200", "average-value": "2,500.00", "highest-value": "40,000.00", purpose: "Paying overseas suppliers for inventory.", activities: "no" });
    }
  }

  /** Writes (or restores) the tab storage for a status. Returns true when it changed anything. */
  function seedForStatus(id) {
    var backup = store("sessionStorage", SEED_BACKUP);
    var connKey = storageKey("connectors");
    var cb = store("sessionStorage", CONN_BACKUP); // Connectors demo active: its backup holds the value without the demo
    if (COMPLETE_STATUSES[id]) {
      if (backup) return false;
      var snap = {};
      tabStorageKeys().forEach(function (k) { snap[k] = window.sessionStorage.getItem(k); });
      if (cb) snap[connKey] = cb.raw; // the user's own Connectors, not the demo state on screen
      store("sessionStorage", SEED_BACKUP, snap);
      seedCompleteApplication();
      if (cb) store("sessionStorage", CONN_BACKUP, { raw: window.sessionStorage.getItem(connKey) });
      return true;
    }
    if (!backup) return false;
    if (cb) store("sessionStorage", CONN_BACKUP, { raw: backup[connKey] == null ? null : backup[connKey] });
    tabStorageKeys().forEach(function (k) { window.sessionStorage.removeItem(k); });
    Object.keys(backup).forEach(function (k) { window.sessionStorage.setItem(k, backup[k]); });
    window.sessionStorage.removeItem(SEED_BACKUP);
    return true;
  }

  /* ---------- saved application (per account email + business) ---------- */

  // Andrian 2026-12-03: the application survives closing the tab / a new tab / a server restart. The tabs keep their
  // sessionStorage contract (storageKey(tabId) etc.); the shell mirrors those keys to localStorage
  // se_app_v1 { "<email>": { "<businessId>": { "<sessionKey>": "<raw json>" } } }.
  // - Owner: sessionStorage se_app_owner_v1 { email, business } = whose data this tab holds (set by syncSaved / loadApp).
  // - Save: every sessionStorage setItem / removeItem of an app key (Storage.prototype wrap) queues one save per task
  //   (microtask, so the last edit is written before the tab can close); pagehide flushes too.
  // - Restore: init() → syncSaved() before any tab renders; Business Change → swapBusiness() + reload.
  // - Demo stays in this tab: a demo-seeded status saves the SEED_BACKUP values (the real ones) and the last real status;
  //   ?connectors= / ?fx= pause saving (se_app_paused_v1); the next load without them restores the saved data.
  // - No signed-in email (sessionStorage se_account_v1): session only, as before.
  var APP_STORE = "se_app_v1";
  var APP_OWNER = "se_app_owner_v1";
  var APP_PAUSED = "se_app_paused_v1";
  var APP_EXTRA_KEYS = [KEY.status, KEY.addons, KEY.role, KEY.left, "se_submission_v1"];
  var saveQueued = false;

  function isAppKey(k) {
    return !!k && (k.indexOf("se_tab_") === 0 || k.indexOf("se_members_v1") === 0 || APP_EXTRA_KEYS.indexOf(k) !== -1);
  }

  function appKeys() {
    var keys = [];
    for (var i = 0; i < window.sessionStorage.length; i++) {
      var k = window.sessionStorage.key(i);
      if (isAppKey(k)) keys.push(k);
    }
    return keys;
  }

  function clearAppKeys() {
    appKeys().concat(SEED_BACKUP).forEach(function (k) { window.sessionStorage.removeItem(k); });
  }

  function accountEmail() {
    var acc = store("sessionStorage", "se_account_v1");
    return acc && acc.email ? String(acc.email).trim().toLowerCase() : "";
  }

  function savedRecord(email, businessId) {
    var all = store("localStorage", APP_STORE) || {};
    return (all[email] || {})[businessId] || null;
  }

  function saveApp() {
    saveQueued = false;
    try {
      var owner = store("sessionStorage", APP_OWNER);
      if (!owner || !owner.email || !owner.business || window.sessionStorage.getItem(APP_PAUSED)) return;
      var all = store("localStorage", APP_STORE) || {};
      var prev = (all[owner.email] || {})[owner.business] || {};
      var rec = {};
      appKeys().forEach(function (k) { rec[k] = window.sessionStorage.getItem(k); });
      var backup = store("sessionStorage", SEED_BACKUP);
      if (backup) {
        // Demo-seeded status: save the user's own tab values (the backup) and the last real status, not the demo ones.
        Object.keys(rec).forEach(function (k) { if (k.indexOf("se_tab_") === 0) delete rec[k]; });
        Object.keys(backup).forEach(function (k) { if (backup[k] != null) rec[k] = backup[k]; });
        if (prev[KEY.status]) rec[KEY.status] = prev[KEY.status];
        else delete rec[KEY.status];
      }
      all[owner.email] = all[owner.email] || {};
      all[owner.email][owner.business] = rec;
      if (store("localStorage", APP_STORE, all) === null) console.warn("SMART Enroll: could not save the application (storage full?)");
    } catch (e) { /* storage off: session only */ }
  }

  function queueSave() {
    if (saveQueued) return;
    saveQueued = true;
    Promise.resolve().then(saveApp);
  }

  /** Puts the saved data of email + business in this tab (replacing another owner's copy) and marks the owner. */
  function loadApp(email, businessId) {
    window.sessionStorage.removeItem(APP_OWNER); // nothing is saved under the old owner while the keys change
    clearAppKeys();
    var rec = savedRecord(email, businessId) || {};
    Object.keys(rec).forEach(function (k) { if (rec[k] != null) window.sessionStorage.setItem(k, rec[k]); });
    store("sessionStorage", APP_OWNER, { email: email, business: businessId });
  }

  /** init(): before the status / add-ons / role are read and before any tab renders. */
  function syncSaved(businessId, params) {
    try {
      var email = accountEmail();
      var owner = store("sessionStorage", APP_OWNER);
      if (!email || !businessId) {
        // Signed out: the saved copy stays in localStorage; this tab drops it (no email = demo, session only).
        if (owner) { window.sessionStorage.removeItem(APP_OWNER); window.sessionStorage.removeItem(CONN_BACKUP); clearAppKeys(); }
        return;
      }
      var demo = params.has("connectors") || params.has("fx");
      var wasPaused = !!window.sessionStorage.getItem(APP_PAUSED);
      var mine = owner && owner.email === email && owner.business === businessId;
      if (!mine || (wasPaused && !demo)) {
        if (!owner && !wasPaused && !savedRecord(email, businessId) && appKeys().length) {
          store("sessionStorage", APP_OWNER, { email: email, business: businessId }); // first save: adopt what this tab has
        } else {
          loadApp(email, businessId);
          window.sessionStorage.removeItem(CONN_BACKUP); // the saved copy is the real one
        }
      }
      if (demo) window.sessionStorage.setItem(APP_PAUSED, "1");
      else window.sessionStorage.removeItem(APP_PAUSED);
      queueSave();
    } catch (e) { /* storage off: session only */ }
  }

  /**
   * Connectors demo pill (Andrian 2026-12-03). ?connectors=<key>: keep the tab's own value in CONN_BACKUP (once) before
   * connectors.js seeds the demo state; saving is paused by syncSaved. Back to "My data" (no param): signed in, syncSaved
   * already reloaded the saved copy (and dropped the backup); session only, put the backup back. Runs before seedForStatus.
   */
  function syncConnectorsDemo(params) {
    try {
      var key = storageKey("connectors");
      var cb = store("sessionStorage", CONN_BACKUP);
      if (params.has("connectors")) {
        if (!cb) store("sessionStorage", CONN_BACKUP, { raw: window.sessionStorage.getItem(key) });
        return;
      }
      if (!cb) return;
      window.sessionStorage.removeItem(CONN_BACKUP);
      if (cb.raw == null) window.sessionStorage.removeItem(key);
      else window.sessionStorage.setItem(key, cb.raw);
    } catch (e) { /* storage off */ }
  }

  /** Business Change with a signed-in email: load the other business's own data, then reload (tabs read storage on load). */
  function swapBusiness(id) {
    if (!accountEmail()) return false;
    try {
      if (saveQueued) saveApp();
      window.sessionStorage.removeItem(APP_PAUSED);
      store("sessionStorage", KEY.business, id);
      loadApp(accountEmail(), id);
      window.sessionStorage.removeItem(CONN_BACKUP);
    } catch (e) { return false; }
    var url = new URL(window.location.href);
    ["status", "connectors", "open", "fx"].forEach(function (p) { url.searchParams.delete(p); }); // its own status, no demo
    navigateWithLoader(url.toString());
    return true;
  }

  (function watchSessionStorage() {
    try {
      var proto = window.Storage && window.Storage.prototype;
      if (!proto) return;
      ["setItem", "removeItem"].forEach(function (m) {
        var orig = proto[m];
        proto[m] = function (k) {
          var out = orig.apply(this, arguments);
          if (this === window.sessionStorage && isAppKey(String(k))) queueSave();
          return out;
        };
      });
      window.addEventListener("pagehide", function () { if (saveQueued) saveApp(); });
    } catch (e) { /* storage off */ }
  })();

  /* ---------- tab alert (R1 28619:77297: warning Info Box above the tab card, optional action button right) ---------- */

  var tabAlerts = {};
  // Secondary sm (28px) on the Info Box (Figma "Add bank account name").
  var BTN_SECONDARY_SM =
    "inline-flex cursor-pointer items-center justify-center rounded-sm bg-white px-2 py-1 text-sm font-semibold whitespace-nowrap text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 " + FOCUS +
    " dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/10 dark:hover:bg-white/20";

  function tabAlertSlot() {
    var card = refs.tabs && refs.tabs.parentElement && refs.tabs.parentElement.parentElement;
    if (!card || !card.parentElement) return null;
    var slot = card.parentElement.querySelector("[data-se-tab-alert]");
    if (!slot) {
      slot = document.createElement("div");
      slot.setAttribute("data-se-tab-alert", "");
      card.parentElement.insertBefore(slot, card);
      slot.addEventListener("click", function (e) {
        var btn = e.target.closest && e.target.closest("[data-se-tab-alert-action]");
        if (btn) emit("tab-alert-action", { tabId: btn.getAttribute("data-se-tab-alert-action") });
      });
    }
    return slot;
  }

  function renderTabAlert() {
    var slot = tabAlertSlot();
    if (!slot) return;
    var a = tabAlerts[state.activeTab];
    if (!a) { slot.className = "hidden"; slot.innerHTML = ""; return; }
    var tone = STATUS_TONE[a.tone] || STATUS_TONE.amber;
    var cls = "mt-0.5 size-5 shrink-0 " + tone.icon;
    // Figma Info Box (28619:77297): padding 12 / 16, title -> text 8, 24 above the tab card (92 high with two text lines).
    slot.className = "mb-6";
    slot.innerHTML =
      '<div role="alert" class="flex flex-col gap-3 rounded-md px-4 py-3 sm:flex-row sm:items-start ' + tone.box + '">' +
      '<div class="flex min-w-0 flex-1 gap-3">' +
      (a.icon === "warning" ? ICON.warningMini(cls) : ICON.exclamationCircle(cls)) +
      '<div class="flex min-w-0 flex-col gap-2">' +
      '<p class="type-label ' + tone.title + '">' + esc(a.title) + "</p>" +
      (a.text ? '<p class="type-body ' + tone.text + '">' + esc(a.text) + "</p>" : "") + "</div></div>" +
      (a.action ? '<button type="button" data-se-tab-alert-action="' + esc(state.activeTab) + '" class="' + BTN_SECONDARY_SM + ' self-start max-sm:ml-8">' + esc(a.action) + "</button>" : "") +
      "</div>";
  }

  function setTabAlert(tabId, alert) {
    if (!alert) delete tabAlerts[tabId];
    else tabAlerts[tabId] = { tone: alert.tone || "amber", title: alert.title || "", text: alert.text || "", icon: alert.icon || "", action: alert.action || "" };
    renderTabAlert();
  }

  // Connectors: a bank in Action Required (missing account name) raises the tab alert (R1 28619:77297 "Bank account name
  // missing" + "Add bank account name"; connectors.js opens that bank's View Details on `tab-alert-action`).
  function syncConnectorsAlert() {
    var c = window.SmartEnrollConnectors;
    var action = c && c.getState().banks.some(function (b) { return b.status === "action"; });
    setTabAlert("connectors", action ? {
      tone: "amber", icon: "warning", title: "Bank account name missing", action: isReadOnly() ? "" : "Add bank account name",
      text: "Your ERP connector is missing the Bank Account Name. SMART Hub is unable to update your information. Please select one from the list.",
    } : null);
  }

  /* ---------- statuses ---------- */

  function setStatus(id) {
    if (!statusById(id) || id === state.status) return;
    var previous = state.status;
    var wasRO = isReadOnly();
    state.status = id;
    store("sessionStorage", KEY.status, id);
    var url = new URL(window.location.href);
    url.searchParams.set("status", id);
    window.history.replaceState(null, "", url);
    // The tab scripts read their storage on load: re-seed, then reload so every tab, icon and the progress follow the status.
    if (seedForStatus(id)) { window.location.reload(); return; }
    renderStatusBox();
    renderProducts();
    renderTabs();
    renderProgress();
    applyReadOnly();
    renderFooterNav();
    syncDemo();
    emit("status-change", { status: id, previous: previous, readOnly: isReadOnly() });
    if (wasRO !== isReadOnly()) emit("readonly-change", { readOnly: isReadOnly() });
  }

  /* ---------- add-ons (D-11) ---------- */

  function getAddons() {
    var out = {};
    (state.data.products || []).forEach(function (p) { if (p.kind === "addon") out[p.id] = !!state.addons[p.id]; });
    return out;
  }

  function storageKey(tabId) {
    return "se_tab_" + tabId;
  }

  function addAddon(id) {
    var p = productById(id);
    if (!p || p.kind !== "addon" || state.addons[id] || isReadOnly()) return;
    state.addons[id] = true;
    store("sessionStorage", KEY.addons, state.addons);
    (p.tabs || []).forEach(function (tid) { if (!state.progress[tid]) state.progress[tid] = defaultProgress(tabById(tid)); });
    renderProducts();
    renderTabs();
    renderFooterNav();
    renderProgress();
    toast(p.name + " added.");
    emit("addon-change", { addon: id, added: true, tabs: p.tabs || [] });
    // SE prototype (page 215:99777, frame 10130:351897): no modal; the add-on turns Added=On and its tab opens.
    // Select + scroll to the first new tab, close the drawer (<1024) and move focus to the card heading.
    var first = (p.tabs || [])[0];
    if (first && goToTab(first)) {
      closeDrawer(false);
      var tabBtn = document.getElementById("se-tab-" + first);
      if (tabBtn && tabBtn.scrollIntoView) tabBtn.scrollIntoView({ block: "nearest", inline: "nearest" });
      if (refs.main.getBoundingClientRect().top < 0) refs.main.scrollIntoView({ block: "start" });
      refs.title.setAttribute("tabindex", "-1");
      refs.title.classList.add("focus:outline-hidden"); // programmatic focus target only, not a control
      refs.title.focus({ preventScroll: true });
    }
  }

  function discardAddon(id) {
    var p = productById(id);
    state.addons[id] = false;
    store("sessionStorage", KEY.addons, state.addons);
    (p.tabs || []).forEach(function (tid) {
      state.progress[tid] = defaultProgress(tabById(tid));
      store("sessionStorage", storageKey(tid), null);
      var panel = document.getElementById("se-panel-" + tid);
      if (panel) panel.remove();
      mounted[tid] = false;
    });
    emit("addon-discard", { addon: id, tabs: p.tabs || [] });
    if ((p.tabs || []).indexOf(state.activeTab) !== -1) {
      goToTab(visibleTabs()[0].id);
    } else {
      renderTabs();
      renderFooterNav();
    }
    renderProducts();
    renderProgress();
    toast(p.name + " removed. Its information was discarded.");
    emit("addon-change", { addon: id, added: false, tabs: p.tabs || [] });
    var add = refs.panel.querySelector('[data-se-addon-add="' + id + '"]');
    if (add) add.focus();
  }

  function removeAddon(id, opts) {
    var p = productById(id);
    if (!p || !state.addons[id] || isReadOnly()) return;
    if (opts && opts.confirm === false) { discardAddon(id); return; }
    if (!window.OBModal) { discardAddon(id); return; }
    // An add-on without tabs (Supply Chain Financing) holds no data: remove it without the discard warning.
    if (!p.tabs || !p.tabs.length) { discardAddon(id); return; }
    var tabNames = (p.tabs || []).map(function (t) { return (tabById(t) || {}).title; }).join(" and ");
    var trigger = refs.panel.querySelector('[data-se-addon-remove="' + id + '"]');
    if (trigger) trigger.focus();
    window.OBModal.open(
      '<div class="flex flex-col items-center gap-6 px-6 pb-6">' +
      '<span class="inline-flex size-11 items-center justify-center rounded-full bg-red-100 dark:bg-red-500/10">' + ICON.warning + "</span>" +
      '<div class="flex w-full flex-col gap-2 text-center">' +
      '<h2 id="se-discard-title" class="type-title-modal text-default">Information will be discarded</h2>' +
      '<p class="type-description text-tertiary">Removing ' + esc(p.name) + " deletes everything entered for it: the " + esc(tabNames) +
      (p.tabs && p.tabs.length > 1 ? " tabs" : " tab") + " and its Ownership and Connectors extras. This can't be undone.</p>" +
      "</div></div>",
      "se-discard-title",
      {
        footer:
          '<div class="flex flex-col gap-3 px-6 pb-6">' +
          '<button type="button" data-se-discard-confirm class="' + BTN_DANGER_XL + '">Remove and discard</button>' +
          '<button type="button" data-ob-modal-close class="' + BTN_SECONDARY_XL + '">Cancel</button>' +
          "</div>",
      }
    );
    var confirmBtn = document.querySelector("[data-se-discard-confirm]");
    if (confirmBtn) {
      confirmBtn.addEventListener("click", function () {
        window.OBModal.close();
        discardAddon(id);
      });
    }
  }

  /* ---------- drawer (below 1024) ---------- */

  function drawerOpen() {
    return refs.panel.hasAttribute("data-open");
  }

  function focusables() {
    return Array.prototype.filter.call(
      refs.panel.querySelectorAll('a[href], button:not([disabled]), [tabindex="0"], input:not([disabled])'),
      function (el) { return el.offsetParent !== null; }
    );
  }

  function openDrawer() {
    if (LG.matches) return;
    refs.panel.setAttribute("data-open", "");
    refs.backdrop.setAttribute("data-open", "");
    refs.panel.setAttribute("role", "dialog");
    refs.panel.setAttribute("aria-modal", "true");
    refs.drawerBtn.setAttribute("aria-expanded", "true");
    document.documentElement.style.overflow = "hidden";
    var close = refs.panel.querySelector("[data-se-drawer-close]");
    setTimeout(function () { if (close) close.focus(); }, 30);
  }

  function closeDrawer(restore) {
    if (!drawerOpen()) return;
    refs.panel.removeAttribute("data-open");
    refs.backdrop.removeAttribute("data-open");
    refs.panel.removeAttribute("role");
    refs.panel.removeAttribute("aria-modal");
    refs.drawerBtn.setAttribute("aria-expanded", "false");
    document.documentElement.style.overflow = "";
    if (restore !== false) refs.drawerBtn.focus();
  }

  /* ---------- demo status switcher ---------- */

  // Floating bottom-right demo control (prototype only).
  // Demo status widget (prototype only): compact pill bottom-right, same pattern as Sign in "Demo emails" and Sign up
  // "Search results" (Andrian 2026-11-30): "Status: <label>" opens a menu of the statuses, the current one checked.
  var DEMO_PILL =
    "inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs/4 font-medium text-secondary shadow-lg ring-1 ring-gray-900/10 hover:bg-gray-50 hover:text-gray-900 active:bg-gray-100 " + FOCUS +
    " dark:bg-gray-800 dark:ring-white/10 dark:hover:bg-gray-700 dark:hover:text-white dark:active:bg-gray-600";
  // Rows: Tailwind Plus dropdown items, rounded inside a p-1 list; selected = blue-50 / blue-700 + check (Andrian 2026-12-03).
  var DEMO_ROW =
    "flex w-full cursor-pointer items-start gap-2 rounded-md px-2.5 py-1.5 text-left text-sm/5 text-gray-900 hover:bg-gray-50 focus:bg-gray-50 focus:outline-hidden aria-current:bg-blue-50 aria-current:text-blue-700 dark:text-white dark:hover:bg-white/5 dark:focus:bg-white/5 dark:aria-current:bg-blue-400/10 dark:aria-current:text-blue-300";
  var DEMO_CHEVRON = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 shrink-0 text-gray-400 transition-transform in-aria-expanded:rotate-180 motion-reduce:transition-none dark:text-gray-500"><path fill-rule="evenodd" d="M11.78 9.78a.75.75 0 0 1-1.06 0L8 7.06 5.28 9.78a.75.75 0 0 1-1.06-1.06l3.25-3.25a.75.75 0 0 1 1.06 0l3.25 3.25a.75.75 0 0 1 0 1.06Z" clip-rule="evenodd" /></svg>';
  var DEMO_CHECK = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="mt-0.5 size-4 shrink-0 text-blue-600 dark:text-blue-300"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg>';
  // Status menu: one dot in the status tone (Approved emerald, Rejected / Suspended red…), 8px before the label.
  var DEMO_DOT = {
    emerald: "bg-emerald-500 dark:bg-emerald-400",
    blue: "bg-blue-500 dark:bg-blue-400",
    amber: "bg-amber-500 dark:bg-amber-400",
    red: "bg-red-500 dark:bg-red-400",
  };
  var DEMO_PROTO_BADGE = '<span class="inline-flex items-center rounded-full border border-gray-200 bg-gray-100 px-2 py-0.5 text-xs/4 font-medium text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300">Prototype</span>';

  // Shared menu panel of the demo pills (Status + Connectors). Scrolls inside when the viewport is short (header sticky).
  var DEMO_MENU =
    "w-[min(22rem,calc(100vw-2rem))] max-h-[calc(100dvh-6rem)] overflow-y-auto rounded-lg bg-white shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(2)] transition transition-discrete data-closed:translate-y-1 data-closed:opacity-0 data-enter:duration-150 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10";

  function demoHead(title, text) {
    return '<div class="sticky top-0 z-10 border-b border-gray-200 bg-white px-3.5 py-2.5 dark:border-white/10 dark:bg-gray-800">' +
      '<p class="flex items-center justify-between gap-2 text-sm/5 font-medium text-default">' + esc(title) + DEMO_PROTO_BADGE + "</p>" +
      '<p class="mt-0.5 text-xs/4 text-tertiary">' + esc(text) + "</p></div>";
  }

  // opts.dot = status tone (Status menu, left); opts.chips = { html, title } Connectors state chips (right, after the check).
  function demoRow(attr, value, label, hint, on, opts) {
    opts = opts || {};
    var dot = opts.dot ? '<span aria-hidden="true" class="flex h-5 shrink-0 items-center"><span class="size-2 rounded-full ' + (DEMO_DOT[opts.dot] || DEMO_DOT.blue) + '"></span></span>' : "";
    var chips = opts.chips;
    return '<button type="button" ' + attr + '="' + esc(value) + '"' + (on ? ' aria-current="true"' : "") +
      (chips && chips.title ? ' title="' + esc(chips.title) + '"' : "") + ' class="' + DEMO_ROW + '">' + dot +
      '<span class="flex min-w-0 flex-1 flex-col"><span class="truncate">' + esc(label) +
      (chips && chips.title ? '<span class="sr-only">, ' + esc(chips.title) + "</span>" : "") + "</span>" +
      (hint ? '<span class="text-xs/4 font-normal text-tertiary">' + esc(hint) + "</span>" : "") + "</span>" +
      (on ? DEMO_CHECK : "") +
      (chips && chips.html ? '<span aria-hidden="true" class="flex h-5 shrink-0 items-center gap-1">' + chips.html + "</span>" : "") +
      "</button>";
  }

  // Connectors demo = the SD "Demo scenario" panel (onboarding-flow.js, Andrian 2026-12-03): dark round "Scenario" button
  // (only on the Connectors tab) → panel with segmented controls. Every change reloads with ?connectors=<key> (+ &open=<dialog>),
  // Reset = My data (no param; the real saved data is never touched, connectors.js pauses / restores it).
  var SCN_SECONDARY = "inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-white px-2.5 py-1 text-sm font-semibold text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 active:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/5 dark:hover:bg-white/20 dark:active:bg-white/25 dark:focus-visible:outline-blue-400";
  var SCN_TOGGLE = "inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs/4 font-medium text-gray-700 shadow-sm ring-1 ring-gray-900/10 hover:bg-gray-50 hover:text-gray-900 active:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 aria-expanded:bg-gray-50 dark:bg-gray-800 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-gray-700 dark:hover:text-white dark:active:bg-gray-600 dark:aria-expanded:bg-gray-700 dark:focus-visible:outline-blue-400";
  var SCN_HEAD_BTN = "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-gray-600 hover:bg-gray-100 hover:text-gray-900 active:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white dark:active:bg-white/15 dark:focus-visible:outline-blue-400";
  var SCN_CLOSE = "-mr-1 inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 active:bg-gray-200 focus-visible:outline-2 focus-visible:outline-blue-600 dark:hover:bg-white/10 dark:hover:text-gray-200 dark:active:bg-white/15 dark:focus-visible:outline-blue-400";
  var SCN_OPTION = "relative flex min-h-6 cursor-pointer items-center justify-center gap-1.5 rounded-md px-1.5 py-1 text-center text-xs leading-4 font-medium text-gray-600 hover:bg-white/60 hover:text-gray-900 has-checked:bg-white has-checked:text-gray-900 has-checked:shadow-xs has-checked:ring-1 has-checked:ring-gray-900/5 has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-blue-600 has-disabled:cursor-not-allowed has-disabled:opacity-50 has-disabled:hover:bg-transparent dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white dark:has-checked:bg-white/15 dark:has-checked:text-white dark:has-checked:ring-white/10 dark:has-focus-visible:outline-blue-400";
  var SCN_SLIDERS = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path d="M17 2.75a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5ZM17 15.75a.75.75 0 0 0-1.5 0v1.5a.75.75 0 0 0 1.5 0v-1.5ZM3.75 15a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5a.75.75 0 0 1 .75-.75ZM4.5 2.75a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5ZM10 11a.75.75 0 0 1 .75.75v5.5a.75.75 0 0 1-1.5 0v-5.5A.75.75 0 0 1 10 11ZM10.75 2.75a.75.75 0 0 0-1.5 0v1.5a.75.75 0 0 0 1.5 0v-1.5ZM10 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM3.75 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM16.25 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z" /></svg>';
  var SCN_X = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" /></svg>';
  var SCN_RESET = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-3.5"><path fill-rule="evenodd" d="M13.836 2.477a.75.75 0 0 1 .75.75v3.182a.75.75 0 0 1-.75.75h-3.182a.75.75 0 0 1 0-1.5h1.37l-.84-.841a4.5 4.5 0 0 0-7.08.932.75.75 0 0 1-1.3-.75 6 6 0 0 1 9.44-1.242l.842.84V3.227a.75.75 0 0 1 .75-.75Zm-.911 7.5A.75.75 0 0 1 13.199 11a6 6 0 0 1-9.44 1.241l-.84-.84v1.371a.75.75 0 0 1-1.5 0V9.591a.75.75 0 0 1 .75-.75H5.35a.75.75 0 0 1 0 1.5H3.98l.841.841a4.5 4.5 0 0 0 7.08-.932.75.75 0 0 1 1.025-.273Z" clip-rule="evenodd" /></svg>';
  var SCN_OPEN_KEY = "se_demo_scenario_open";
  var SCN_LAST_KEY = "se_demo_scenario_last"; // last demo key, so My data \u2192 Demo returns to it

  function connectorsDemoApi() {
    var c = window.SmartEnrollConnectors;
    return c && c.demoSpec && c.demoKey && c.demoDialogs ? c : null;
  }

  var SCN_NO_SYMBOL = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4 shrink-0"><path fill-rule="evenodd" d="M2 10a8 8 0 1 1 16 0 8 8 0 0 1-16 0Zm1.5 0a6.47 6.47 0 0 0 1.45 4.09l9.14-9.14A6.5 6.5 0 0 0 3.5 10Zm11.55-4.09-9.14 9.14A6.5 6.5 0 0 0 15.05 5.91Z" clip-rule="evenodd" /></svg>';
  // Segmented control (components skill): one row of 2–4 options, the picked one raised.
  function scnSegmented(name, title, options, value) {
    var cols = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" }[options.length];
    // The first control of a group repeats the group title: its legend stays for screen readers only.
    var same = name === "src" || name === "n" || name === "mode";
    return '<fieldset data-se-scn-group="' + name + '" class="flex flex-col gap-1.5">' +
      '<legend class="' + (same ? "sr-only " : "") + 'text-xs font-medium text-gray-500 dark:text-gray-400">' + esc(title) + "</legend>" +
      '<div class="grid ' + cols + ' gap-1 rounded-lg bg-gray-100 p-1 dark:bg-white/5">' +
      options.map(function (o) {
        return '<label class="' + SCN_OPTION + '"><input type="radio" name="se-scn-' + name + '" value="' + o[0] + '"' + (String(value) === o[0] ? " checked" : "") + ' class="sr-only">' + (o[2] || "") + esc(o[1]) + "</label>";
      }).join("") + "</div></fieldset>";
  }

  // Quick scenarios: preset rows (label left, state chips right). key = ?connectors= value; spec = what the controls show.
  // Chip = rounded-full, 1px ring of its hue, glyph at the start (source glyph for the source, bank glyph for banks).
  var SCN_CHIP = {
    blue: "bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-400/10 dark:text-blue-300 dark:ring-blue-400/30",
    green: "bg-green-50 text-green-700 ring-green-200 dark:bg-green-400/10 dark:text-green-300 dark:ring-green-400/30",
    amber: "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-400/10 dark:text-amber-300 dark:ring-amber-400/30"
  };
  // Chips are computed from the preset's spec (source state + the banks connectors.js really seeds), never hard-coded.
  var SCN_PRESETS = [
    { key: "none.-.0.-", label: "Nothing connected", spec: { src: "none", erp: null, n: 0, bank: null } },
    { key: "demo", label: "ERP + 2 banks", spec: { src: "erp", erp: "pending", n: 2, bank: "mixed" } },
    { key: "erp.connected.3.mixed", label: "ERP + 3 banks", spec: { src: "erp", erp: "connected", n: 3, bank: "mixed" } },
    { key: "api.-.3.mixed", label: "API + 3 banks", spec: { src: "api", erp: null, n: 3, bank: "mixed" } },
    { key: "batch.-.1.connected", label: "Batch + 1 bank", spec: { src: "batch", erp: null, n: 1, bank: "connected" } }
  ];
  // Quick scenario = one el-select (components skill "Select field", compact h-9 text-sm). Option = name + fixed cells
  // [source pill | green bank pill | amber bank pill] so the pills align in the list and in the closed trigger.
  var SCN_SEL_TRIGGER = "group/select grid h-9 w-full cursor-default grid-cols-1 items-center rounded-md bg-white py-0 pr-3 pl-3 text-left text-sm/5 text-gray-900 shadow-xs outline-1 -outline-offset-1 outline-gray-300 hover:outline-gray-400 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 aria-expanded:outline-2 aria-expanded:-outline-offset-2 aria-expanded:outline-blue-600 dark:bg-white/5 dark:text-white dark:shadow-none dark:outline-white/10 dark:hover:outline-white/20 dark:focus-visible:outline-blue-500 dark:aria-expanded:outline-blue-500";
  var SCN_SEL_OPTIONS = "max-h-64 w-(--button-width) overflow-auto rounded-md bg-white py-1 text-sm shadow-lg outline-1 outline-black/5 divide-y divide-gray-100 [--anchor-gap:--spacing(1)] transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none dark:divide-white/5 dark:bg-gray-800 dark:outline-white/10";
  var SCN_SEL_OPTION = "group/option relative block cursor-default px-3 py-2 text-gray-900 select-none hover:bg-gray-50 focus-visible:bg-gray-50 focus:outline-hidden aria-selected:bg-gray-100 dark:text-white dark:hover:bg-white/5 dark:focus-visible:bg-white/5 dark:aria-selected:bg-white/10";
  var SCN_SEL_CHEVRON = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="col-start-1 row-start-1 size-5 self-center justify-self-end text-gray-400 group-hover/select:text-gray-500 dark:text-gray-500 dark:group-hover/select:text-gray-300"><path fill-rule="evenodd" clip-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" /></svg>';
  // "Open a dialog" select: groups, short names, dialog-type icon (Heroicons 20 solid), order = the user flow. Ids = connectors.js DEMO_DIALOGS.
  var SCN_DLG_ICONS = {
    info: "M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z",
    eye: "M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM.664 10.59a1.651 1.651 0 0 1 0-1.186A10.004 10.004 0 0 1 10 3c4.257 0 7.893 2.66 9.336 6.41.147.381.146.804 0 1.186A10.004 10.004 0 0 1 10 17c-4.257 0-7.893-2.66-9.336-6.41ZM14 10a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
    warn: "M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z",
    plus: "M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm.75-11.25a.75.75 0 0 0-1.5 0v2.5h-2.5a.75.75 0 0 0 0 1.5h2.5v2.5a.75.75 0 0 0 1.5 0v-2.5h2.5a.75.75 0 0 0 0-1.5h-2.5v-2.5Z",
    check: "M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.06l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z",
    edit: "M2.695 14.763l-1.262 3.154a.5.5 0 0 0 .65.65l3.155-1.262a4 4 0 0 0 1.343-.885L17.5 5.5a2.121 2.121 0 0 0-3-3L3.58 13.42a4 4 0 0 0-.885 1.343Z"
  };
  var SCN_USER_PATH = "M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-5.5-2.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM10 12a5.99 5.99 0 0 0-4.793 2.39A6.483 6.483 0 0 0 10 16.5a6.483 6.483 0 0 0 4.793-2.11A5.99 5.99 0 0 0 10 12Z";
  // Dialog id (before ":") -> icon type; groups come from connectors.js demoDialogs (page order, flow order).
  var SCN_DLG_TYPE = {
    "erp-explainer": "info", "batch-explainer": "info", "api-explainer": "info", "batch-learn": "info", "bank-wait": "info", "funding-contact": "info", "funding-other": "info",
    "erp-step1": "plus", "erp-step2": "plus", "erp-validate": "plus", "bank-connect": "plus", "bank-signin1": "plus", "bank-signin2": "plus", "bank-name": "plus",
    "erp-details": "eye", "api-details": "eye", "bank-details": "eye", "bank-edit1": "edit", "bank-edit2": "edit",
    "erp-failed": "warn", "source-lost": "warn", "erp-disconnect": "warn", "api-sure": "warn", "api-disconnect": "warn", "bank-disconnect": "warn",
    "api-secret": "check", "funding-done": "check"
  };
  var SCN_DLG_GLYPH = { "ERP/Accounting Software": "erp", "Batch Data Upload": "batch", API: "api", "Bank Account": "bank", "Funding account": "user" };
  function scnDialogOptions(dialogs, icon) {
    var svg = function (path, cls) { return '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" clip-rule="evenodd" d="' + path + '" /></svg>'; };
    var html = "", last = "";
    dialogs.forEach(function (d) {
      if (d.group !== last) {
        last = d.group;
        var g = SCN_DLG_GLYPH[d.group];
        html += '<div role="presentation" class="flex items-center gap-1.5 bg-gray-50 px-3 py-1.5 text-xs/4 font-medium text-gray-500 dark:bg-white/5 dark:text-gray-400">' + (g === "user" ? svg(SCN_USER_PATH, "size-3.5 shrink-0") : icon(g, "size-3.5 shrink-0")) + esc(d.group) + "</div>";
      }
      var type = SCN_DLG_TYPE[d.id.split(":")[0]] || "info";
      html += '<el-option value="' + esc(d.id) + '" class="' + SCN_SEL_OPTION + '"><span class="flex items-start gap-2">' + svg(SCN_DLG_ICONS[type], "mt-0.5 size-4 shrink-0 text-gray-400 dark:text-gray-500") +
        '<span class="flex min-w-0 flex-col"><span class="truncate text-sm/5 font-medium group-aria-selected/option:font-semibold">' + esc(d.label) + '</span><span class="truncate text-xs/4 font-normal text-gray-500 dark:text-gray-400">From: ' + esc(d.from) + "</span></span></span></el-option>";
    });
    return html;
  }

  function scnPresetCells(q, icon, c) {
    var s = q.spec, k = c.demoBankCounts(s);
    var pill = function (ico, txt, tone) { return '<span class="inline-flex items-center gap-1 rounded-full px-2 text-xs/4 font-medium ring-1 ring-inset ' + SCN_CHIP[tone] + '">' + icon(ico, "size-3 shrink-0") + txt + "</span>"; };
    var src = "";
    if (s.src !== "none") {
      var st = s.src === "erp" ? (s.erp === "pending" ? ["Pending", "blue"] : ["Connected", "green"]) : ["Current", "green"];
      src = pill(s.src, st[0], st[1]);
    }
    var title = k.connected + k.action ? [k.connected ? k.connected + " connected" : "", k.action ? k.action + " action required" : ""].filter(Boolean).join(", ") : "";
    return '<span class="grid w-full min-w-0 grid-cols-[minmax(0,1fr)_8.875rem_2.5rem] items-center gap-x-1.5 font-medium group-aria-selected/option:font-semibold">' +
      '<span class="truncate">' + esc(q.label) + (title ? '<span class="sr-only">, ' + title + "</span>" : "") + "</span>" +
      '<span class="flex justify-end gap-1.5">' + src + (k.connected ? pill("bank", k.connected, "green") : "") + "</span>" +
      '<span class="flex">' + (k.action ? pill("bank", k.action, "amber") : "") + "</span></span>";
  }
  function scnPresetsHtml(sp, c) {
    var icon = c.demoIcon;
    var cur = SCN_PRESETS.filter(function (q) { var s = q.spec; return !!sp && sp.src === s.src && sp.erp === s.erp && sp.n === s.n && sp.bank === s.bank; })[0];
    if (cur && cur.spec.src === "none") cur = null; // None + 0 banks: the trigger keeps its placeholder
    return '<el-select id="se-scn-quick" data-se-scn-quick name="se-scn-quick-select"' + (cur ? ' value="' + esc(cur.key) + '"' : "") + ' class="block">' +
      '<button type="button" aria-labelledby="se-scn-quick-label" class="' + SCN_SEL_TRIGGER + '">' +
      '<el-selectedcontent class="col-start-1 row-start-1 flex min-w-0 items-center pr-6">' +
      (cur ? scnPresetCells(cur, icon, c) : '<span class="truncate text-gray-400 dark:text-gray-500">Choose a quick scenario</span>') + "</el-selectedcontent>" + SCN_SEL_CHEVRON + "</button>" +
      '<el-options anchor="bottom start" popover class="' + SCN_SEL_OPTIONS + '">' +
      SCN_PRESETS.map(function (q) { return '<el-option value="' + q.key + '" class="' + SCN_SEL_OPTION + '">' + scnPresetCells(q, icon, c) + "</el-option>"; }).join("") +
      "</el-options></el-select>";
  }

  function connectorsDemoHtml() {
    var c = connectorsDemoApi();
    if (!c || state.activeTab !== "connectors") return "";
    var params = new URLSearchParams(window.location.search);
    var sp = c.demoSpec(); // null = My data
    var cur = sp || { src: "none", erp: null, n: 0, bank: null };
    var ic = function (n) { return c.demoIcon(n, "size-4 shrink-0"); };
    var open = params.get("open") || "";
    var isOpen = false;
    try { isOpen = window.sessionStorage.getItem(SCN_OPEN_KEY) === "1"; } catch (err) { /* private mode */ }
    var T = function (t) { return '<h3 class="text-sm/5 font-semibold text-gray-900 dark:text-white">' + t + "</h3>"; };
    var G = function (t, inner) { return '<section class="flex flex-col gap-2 py-4">' + T(t) + '<div class="flex flex-col gap-3">' + inner + "</div></section>"; };
    var USER = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4 shrink-0"><path fill-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-5.5-2.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM10 12a5.99 5.99 0 0 0-4.793 2.39A6.483 6.483 0 0 0 10 16.5a6.483 6.483 0 0 0 4.793-2.11A5.99 5.99 0 0 0 10 12Z" clip-rule="evenodd" /></svg>';
    var modeSeg = scnSegmented("mode", "Data", [["mydata", "My data", USER], ["demo", "Demo", SCN_SLIDERS]], sp ? "demo" : "mydata");
    var body = '<section class="flex flex-col gap-2 py-4">' + modeSeg + (!sp ? '<p class="text-xs/4 text-gray-500 dark:text-gray-400">Showing your saved connections.</p>' : "") + "</section>" + (!sp ? "" : G("Data source", scnSegmented("src", "Data source", [["none", "None", SCN_NO_SYMBOL], ["erp", "ERP", ic("erp")], ["batch", "Batch", ic("batch")], ["api", "API", ic("api")]], sp ? cur.src : "") +
      (cur.src === "erp" ? scnSegmented("erp", "ERP status", [["pending", "Pending"], ["connected", "Connected"], ["switching", "Switching"]], cur.erp) : "")) +
      G("Bank account", scnSegmented("n", "Bank accounts", [["0", "0", ic("bank")], ["1", "1", ic("bank")], ["3", "3", ic("bank")]], sp ? String(cur.n) : "") +
      (cur.n === 1 || cur.n === 3 ? scnSegmented("bank", "Bank status", cur.n === 3 ? [["connected", "Connected"], ["action", "Action required"], ["mixed", "Mixed"]] : [["connected", "Connected"], ["action", "Action required"]], cur.bank) : "")) +
      '<section class="flex flex-col gap-2 py-4"><h3 id="se-scn-quick-label" class="text-sm/5 font-semibold text-gray-900 dark:text-white">Quick scenario</h3>' + scnPresetsHtml(sp, c) + "</section>");
    var dialogs = sp ? c.demoDialogs(cur) : [];
    var foot = dialogs.length
      ? '<div class="flex shrink-0 flex-col gap-1 border-t border-gray-200 bg-gray-50 px-4 py-3 dark:border-white/10 dark:bg-white/5">' +
        '<span id="se-scn-dialog-label" class="sr-only">Open a dialog</span>' +
        '<el-select id="se-scn-dialog" data-se-scn-dialog-select name="se-scn-dialog-select" class="block">' +
        '<button type="button" aria-labelledby="se-scn-dialog-label" class="' + SCN_SEL_TRIGGER + '"><el-selectedcontent class="col-start-1 row-start-1 flex min-w-0 items-center gap-2 pr-6 text-gray-500 dark:text-gray-400"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4 shrink-0"><path d="M5.22 14.78a.75.75 0 0 0 1.06 0l7.22-7.22v5.69a.75.75 0 0 0 1.5 0v-7.5a.75.75 0 0 0-.75-.75h-7.5a.75.75 0 0 0 0 1.5h5.69l-7.22 7.22a.75.75 0 0 0 0 1.06Z" /></svg><span class="truncate">Open a dialog\u2026</span></el-selectedcontent>' + SCN_SEL_CHEVRON + "</button>" +
        '<el-options anchor="top start" popover class="' + SCN_SEL_OPTIONS.replace("max-h-64", "max-h-[min(24rem,calc(100dvh-8rem))]").replace(" divide-y divide-gray-100", "").replace("dark:divide-white/5 ", "") + '">' +
        scnDialogOptions(dialogs, c.demoIcon) +
        "</el-options></el-select></div>"
      : '<div class="shrink-0 border-t border-gray-200 bg-gray-50 px-4 py-3 text-xs text-gray-500 dark:border-white/10 dark:bg-white/5 dark:text-gray-400">' + (sp ? "No dialogs for this scenario." : "Switch to Demo to try a state and open its dialogs.") + "</div>";
    return '<div data-se-scn class="flex flex-col items-end gap-2">' +
      '<div data-se-scn-panel role="dialog" aria-labelledby="se-scn-title"' + (isOpen ? "" : " hidden") + ' class="flex max-h-[calc(100dvh-12.5rem)] w-96 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-gray-900/10 dark:bg-gray-800 dark:ring-white/10">' +
      '<div class="flex shrink-0 items-center gap-3 border-b border-gray-200 px-4 py-3 dark:border-white/10">' +
      '<span aria-hidden="true" class="flex size-8 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300">' + SCN_SLIDERS + "</span>" +
      '<div class="min-w-0 flex-1"><div class="flex items-center gap-2">' +
      '<h2 id="se-scn-title" class="truncate text-sm/5 font-semibold text-gray-900 dark:text-white">Connectors scenario</h2>' +
      '<span class="inline-flex shrink-0 items-center rounded-full bg-gray-100 px-2 text-xs/4 font-medium text-gray-600 dark:bg-white/10 dark:text-gray-300">Prototype</span></div>' +
      '<p class="text-xs/4 text-gray-500 dark:text-gray-400">Simulate states \u2014 your data is kept</p></div>' +
      '<button type="button" data-se-scn-close aria-label="Close" class="' + SCN_CLOSE + '">' + SCN_X + "</button></div>" +
      '<div class="flex min-h-0 flex-col divide-y divide-gray-200 overflow-y-auto px-4 dark:divide-white/10">' + body + "</div>" + foot + "</div>" +
      '<button type="button" id="se-demo-connectors-btn" data-se-scn-toggle aria-expanded="' + isOpen + '" class="' + SCN_TOGGLE + '">' + SCN_SLIDERS.replace("class=\"size-4\"", "class=\"size-4 text-gray-500 dark:text-gray-400\"") + (sp ? "Connectors scenario" : "Connectors: My data") + "</button></div>";
  }

  function scnSetOpen(bar, on, noFocus) {
    var panel = bar.querySelector("[data-se-scn-panel]");
    var toggle = bar.querySelector("[data-se-scn-toggle]");
    if (!panel || !toggle) return;
    panel.hidden = !on;
    toggle.setAttribute("aria-expanded", String(on));
    try { window.sessionStorage.setItem(SCN_OPEN_KEY, on ? "1" : "0"); } catch (err) { /* private mode */ }
    if (!on && !noFocus) toggle.focus();
  }

  // A dialog launched from the panel ("Open a dialog") hides the panel; when the last dialog of the chain has been closed
  // (Cancel / X / Esc / backdrop, a chained flow included) the panel comes back with the focus on its dialog select.
  // The flag lives for one page load only, so a dialog opened from the page itself never reopens the panel.
  var SCN_RETURN_KEY = "se_demo_scenario_return";
  function scnWatchReturn(bar) {
    var launched = false;
    try { launched = window.sessionStorage.getItem(SCN_RETURN_KEY) === "1"; window.sessionStorage.removeItem(SCN_RETURN_KEY); } catch (err) { /* private mode */ }
    if (!launched) return;
    var seen = false, quiet = 0, ticks = 0;
    var timer = window.setInterval(function () {
      ticks++;
      var modal = !!document.querySelector("[data-ob-modal-dialog], dialog[open]");
      if (modal) {
        if (!seen) { try { var u = new URL(window.location.href); u.searchParams.delete("open"); window.history.replaceState(null, "", u); } catch (err) { /* keep the URL */ } }
        seen = true; quiet = 0; return;
      }
      quiet++;
      if ((seen && quiet >= 3) || (!seen && ticks >= 20)) {
        window.clearInterval(timer);
        scnSetOpen(bar, true, true);
        var trigger = bar.querySelector("[data-se-scn-dialog-select] button");
        if (trigger) trigger.focus({ preventScroll: true });
      }
    }, 200);
  }

  // Apply: reload with the new key (connectors.js seeds on load and pauses / restores the saved data); null = My data.
  function scnApply(key, dialog, keepOpen) {
    var url = new URL(window.location.href);
    url.searchParams.delete("open");
    if (!key) url.searchParams.delete("connectors");
    else url.searchParams.set("connectors", key);
    try { if (key) window.sessionStorage.setItem(SCN_LAST_KEY, key); } catch (err) { /* private mode */ }
    if (dialog) url.searchParams.set("open", dialog);
    url.searchParams.set("tab", "connectors");
    try { window.sessionStorage.setItem(SCN_OPEN_KEY, keepOpen ? "1" : "0"); if (dialog) window.sessionStorage.setItem(SCN_RETURN_KEY, "1"); } catch (err) { /* private mode */ }
    window.history.replaceState(null, "", url);
    window.location.reload();
  }

  function scnChange(input) {
    var c = connectorsDemoApi();
    if (!c) return;
    var sp = c.demoSpec() || { src: "none", erp: null, n: 0, bank: null };
    sp = { src: sp.src, erp: sp.erp, n: sp.n === 2 ? 0 : sp.n, bank: sp.bank, view: null };
    var name = input.name.replace("se-scn-", "");
    if (name === "mode") {
      var last = "";
      try { last = window.sessionStorage.getItem(SCN_LAST_KEY) || ""; } catch (err) { /* private mode */ }
      scnApply(input.value === "demo" ? (last || "erp.pending.1.action") : null, "", true);
      return;
    }
    if (name === "src") { sp.src = input.value; sp.erp = input.value === "erp" ? "pending" : null; }
    else if (name === "erp") sp.erp = input.value;
    else if (name === "n") { sp.n = +input.value; if (sp.n === 1 && sp.bank === "mixed") sp.bank = "connected"; if (sp.n === 3 && !sp.bank) sp.bank = "mixed"; if (sp.n === 1 && !sp.bank) sp.bank = "connected"; }
    else if (name === "bank") sp.bank = input.value;
    scnApply(c.demoKey(sp), "", true);
  }

  function demoHtml() {
    var current = statusById(state.status) || { label: state.status };
    var draft = !current.tone; // before the first submission: not a Figma status (Andrian 2026-11-30)
    var rows = (state.data.statuses || []).filter(function (s) { return s.tone; }).map(function (s) {
      return demoRow("data-se-demo-status", s.id, s.label, s.demoHint, s.id === state.status, { dot: s.tone });
    }).join("");
    var conn = connectorsDemoHtml();
    // With the Connectors pill stacked above, phones keep the "Status:" prefix hidden (sr-only) like the Connectors one.
    var narrow = conn ? " max-sm:max-w-28" : "";
    return conn + (
      '<el-dropdown class="block">' +
      '<button type="button" id="se-demo-status-btn"' + (draft ? "" : ' title="Status: ' + esc(current.label) + '"') + ' class="' + DEMO_PILL + '">' +
      (draft ? '<span class="truncate text-default' + narrow + '">Demo status</span>' : '<span class="text-tertiary' + (conn ? " max-sm:sr-only" : "") + '">Status:</span><span class="max-w-40 truncate text-default' + narrow + '">' + esc(current.label) + "</span>") +
      DEMO_CHEVRON + "</button>" +
      '<el-menu anchor="top end" popover class="' + DEMO_MENU + '">' +
      demoHead("Demo status", "Shows the application in a status set by compliance.") +
      '<div class="p-1">' + rows + "</div>" +
      (draft ? "" : '<div class="border-t border-gray-200 bg-gray-50 px-3.5 py-2 dark:border-white/10 dark:bg-white/5">' +
        '<button type="button" data-se-demo-status="not-submitted" class="cursor-pointer rounded-sm text-xs/4 font-medium text-blue-600 hover:text-blue-700 ' + FOCUS + ' dark:text-blue-400 dark:hover:text-blue-300">Back to before submission</button>' +
        '<p class="text-xs/4 text-tertiary">' + esc((statusById("not-submitted") || {}).demoHint || "") + "</p></div>") +
      "</el-menu></el-dropdown>"
    );
  }

  function renderDemo() {
    var bar = document.getElementById("se-demo-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "se-demo-bar";
      bar.setAttribute("role", "region");
      bar.setAttribute("aria-label", "Demo controls");
      bar.className = "fixed right-4 bottom-4 z-20 flex flex-col items-end gap-2";
      document.body.appendChild(bar);
      scnWatchReturn(bar);
      // Room under the card so the fixed pill never covers the footer — on the main column, not <body>, so the sticky
      // left panel's container reaches the page end and the panel never shifts at the bottom (Andrian 2026-11-30).
      if (refs.main) refs.main.classList.add("pb-16", "lg:pb-8");
      bar.addEventListener("click", function (e) {
        var t = e.target;
        if (t.closest("[data-se-scn-toggle]")) { scnSetOpen(bar, bar.querySelector("[data-se-scn-panel]").hidden); return; }
        if (t.closest("[data-se-scn-close]")) { scnSetOpen(bar, false); return; }
        var row = e.target.closest("[data-se-demo-status]");
        if (!row) return;
        var menu = row.closest("el-menu");
        if (menu && menu.hidePopover) { try { menu.hidePopover(); } catch (err) { /* already closed */ } }
        var id = row.getAttribute("data-se-demo-status");
        if (id === state.status) return;
        setStatus(id);
        var s = statusById(state.status);
        toast(s.tone ? "Status: " + s.label + (isReadOnly() ? " (read-only)" : "") + "." : "Back to before submission.", "info");
        var btn = document.getElementById("se-demo-status-btn");
        if (btn) btn.focus();
      });
      bar.addEventListener("change", function (e) {
        var quick = e.target.closest && e.target.closest("[data-se-scn-quick]");
        var dsel = e.target.closest && e.target.closest("[data-se-scn-dialog-select]");
        if (dsel) { if (dsel.value) scnApply(new URLSearchParams(window.location.search).get("connectors"), dsel.value, false); return; }
        if (quick) { if (quick.value && quick.value !== new URLSearchParams(window.location.search).get("connectors")) scnApply(quick.value, "", true); return; }
        if (e.target.name && e.target.name.indexOf("se-scn-") === 0) scnChange(e.target);
      });
      // Light dismiss: a press anywhere outside the panel and its button closes it (pointerdown, so a re-render can't
      // detach the target first; the event is never stopped, so the clicked control still works; focus stays where it went).
      document.addEventListener("pointerdown", function (e) {
        var panel = bar.querySelector("[data-se-scn-panel]");
        if (!panel || panel.hidden || !e.target.closest) return;
        if (panel.contains(e.target) || e.target.closest("[data-se-scn-toggle]")) return;
        scnSetOpen(bar, false, true);
      });
      document.addEventListener("keydown", function (e) {
        var panel = bar.querySelector("[data-se-scn-panel]");
        if (e.key === "Escape" && panel && !panel.hidden) scnSetOpen(bar, false);
      });
    }
    bar.innerHTML = demoHtml();
    // Connectors pill stacks above Status: one more pill of room under the card on that tab only.
    if (refs.main) {
      var two = !!bar.querySelector("#se-demo-connectors-btn");
      refs.main.classList.toggle("pb-28", two);
      refs.main.classList.toggle("lg:pb-24", two);
      refs.main.classList.toggle("pb-16", !two);
      refs.main.classList.toggle("lg:pb-8", !two);
    }
  }

  function syncDemo() {
    if (document.getElementById("se-demo-bar")) renderDemo();
  }

  /* ---------- events ---------- */

  function bind() {
    document.addEventListener("input", function (e) {
      if (e.target.matches && e.target.matches("[data-se-business-search]")) filterBusinesses(e.target);
    });
    document.addEventListener("click", function (e) {
      var t = e.target;
      if (!t.closest || !t.isConnected) return;
      var el;
      if ((el = t.closest("[data-se-tab]"))) { goToTab(el.getAttribute("data-se-tab")); return; }
      if ((el = t.closest("[data-se-go]"))) {
        goToTab(el.getAttribute("data-se-go"));
        if (refs.main.getBoundingClientRect().top < 0) refs.main.scrollIntoView({ block: "start" });
        return;
      }
      if (t.closest("[data-se-next]")) { next(); return; }
      if ((el = t.closest("[data-se-addon-add]"))) { addAddon(el.getAttribute("data-se-addon-add")); return; }
      if ((el = t.closest("[data-se-addon-remove]"))) { removeAddon(el.getAttribute("data-se-addon-remove")); return; }
      if (t.closest("[data-se-sign-out]")) { signOut(); return; }
      if ((el = t.closest("[data-se-business-pick]"))) {
        var menu = el.closest("el-menu, el-popover");
        if (menu && menu.hidePopover) { try { menu.hidePopover(); } catch (err) { /* already closed */ } }
        pickBusiness(el.getAttribute("data-se-business-pick"));
        return;
      }
      if ((el = t.closest("[data-se-invite]"))) {
        // D-14: any [data-se-invite] (top bar, card header, "Invite someone to help" links in tabs) fires
        // `invite`; invite.js (T10) handles it and opens the User Management modal.
        var ev = emit("invite", { source: el.getAttribute("data-se-invite") }, true);
        if (!ev.defaultPrevented) toast("Invite people is not available on this page.", "info");
        return;
      }
      if ((el = t.closest("[data-se-help-toggle]"))) {
        var open = el.getAttribute("aria-expanded") === "true";
        el.setAttribute("aria-expanded", String(!open));
        document.getElementById("se-help-body").hidden = open;
        return;
      }
      if (t.closest("[data-se-drawer-open]")) { openDrawer(); return; }
      if (t.closest("[data-se-drawer-close]") || t.closest("[data-se-drawer-backdrop]")) { closeDrawer(); return; }
    });

    // Add-on info bubbles: aria-expanded follows the popover (open style = SE Focus), keyboard focus opens, blur closes.
    document.addEventListener("toggle", function (e) {
      var pop = e.target;
      if (!pop || !pop.id || pop.id.indexOf("se-product-info-") !== 0) return;
      var trigger = document.querySelector('[popovertarget="' + pop.id + '"]');
      if (trigger) trigger.setAttribute("aria-expanded", String(e.newState === "open"));
    }, true);
    refs.panel.addEventListener("focusin", function (e) {
      var trigger = e.target.closest && e.target.closest("[data-se-info-trigger]");
      if (!trigger || !trigger.matches(":focus-visible")) return;
      var pop = document.getElementById(trigger.getAttribute("popovertarget"));
      if (pop && pop.showPopover && !pop.matches(":popover-open")) { try { pop.showPopover(); } catch (err) { /* not connected */ } }
    });
    refs.panel.addEventListener("focusout", function (e) {
      var trigger = e.target.closest && e.target.closest("[data-se-info-trigger]");
      if (!trigger) return;
      var pop = document.getElementById(trigger.getAttribute("popovertarget"));
      if (pop && pop.matches(":popover-open") && !pop.contains(e.relatedTarget)) { try { pop.hidePopover(); } catch (err) { /* closed */ } }
    });

    // Tabs: arrows / Home / End move and activate (automatic activation).
    refs.tabs.addEventListener("keydown", function (e) {
      var keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
      if (keys.indexOf(e.key) === -1) return;
      e.preventDefault();
      var tabs = visibleTabs();
      var i = tabs.findIndex(function (t) { return t.id === state.activeTab; });
      var j = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      goToTab(tabs[j].id, { focusTab: true });
    });

    document.addEventListener("keydown", function (e) {
      if (!drawerOpen()) return;
      if (e.key === "Escape") { closeDrawer(); return; }
      if (e.key !== "Tab") return;
      var f = focusables();
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });

    LG.addEventListener("change", function () { if (LG.matches) closeDrawer(false); });
  }

  /* ---------- shared UI builders (tabs) ---------- */

  /**
   * Yes / No choice pill = Figma SE Buttons-Toggle YES/NO 4929:491507: 48x32 (h-8 min-w-12), rounded-md, 1px ring.
   * Off: white / gray-300 / gray-700 → hover ring gray-400 + text gray-900 (bg stays white).
   * On (checked radio): blue-50 / blue-300 / blue-700 → hover blue-100 / blue-400 / blue-800.
   * Disabled: off ring gray-400 + text gray-500; on blue-100 / blue-400 + text gray-500.
   * Focus: SE draws none; keeps the shared focus-visible outline (a11y). Error: `group/yn` wrapper with data-invalid.
   */
  // Figma R1 Buttons-Toggle in the DBA question (30609:43781): px-2.5, YES 48 / NO 42 wide (no min width).
  var CHOICE =
    "relative inline-flex h-8 cursor-pointer items-center justify-center rounded-md bg-white px-2.5 type-button uppercase text-gray-700 inset-ring inset-ring-gray-300 hover:text-gray-900 hover:inset-ring-gray-400 " +
    "has-checked:bg-blue-50 has-checked:text-blue-700 has-checked:inset-ring-blue-300 has-checked:hover:bg-blue-100 has-checked:hover:text-blue-800 has-checked:hover:inset-ring-blue-400 " +
    "group-data-invalid/yn:inset-ring-red-300 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-600 " +
    "has-disabled:cursor-not-allowed has-disabled:text-gray-500 has-disabled:inset-ring-gray-400 has-disabled:hover:text-gray-500 has-disabled:hover:inset-ring-gray-400 " +
    "has-disabled:has-checked:bg-blue-100 has-disabled:has-checked:text-gray-500 has-disabled:has-checked:inset-ring-blue-400 has-disabled:has-checked:hover:bg-blue-100 has-disabled:has-checked:hover:text-gray-500 has-disabled:has-checked:hover:inset-ring-blue-400 " +
    "dark:bg-white/5 dark:text-gray-300 dark:inset-ring-white/15 dark:hover:bg-white/10 dark:hover:text-white dark:hover:inset-ring-white/25 " +
    "dark:has-checked:bg-blue-400/10 dark:has-checked:text-blue-300 dark:has-checked:inset-ring-blue-400/40 dark:has-checked:hover:bg-blue-400/20 dark:has-checked:hover:text-blue-200 dark:has-checked:hover:inset-ring-blue-400/60 " +
    "dark:group-data-invalid/yn:inset-ring-red-400/50 dark:has-focus-visible:outline-blue-400 " +
    "dark:has-disabled:text-gray-500 dark:has-disabled:inset-ring-white/15 dark:has-disabled:hover:bg-white/5 dark:has-disabled:hover:text-gray-500 dark:has-disabled:hover:inset-ring-white/15 " +
    "dark:has-disabled:has-checked:bg-blue-400/15 dark:has-disabled:has-checked:text-gray-400 dark:has-disabled:has-checked:inset-ring-blue-400/30 dark:has-disabled:has-checked:hover:bg-blue-400/15 dark:has-disabled:has-checked:hover:text-gray-400";

  /** One pill: a label wrapping an sr-only radio. o = { name, value, text, checked, attrs (raw attribute string) }. */
  function choicePill(o) {
    return '<label class="' + CHOICE + '"><input type="radio" class="sr-only" name="' + esc(o.name) + '" value="' + esc(o.value) + '"' + (o.attrs || "") +
      (o.checked ? " checked" : "") + " />" + esc(o.text) + "</label>";
  }

  /** YES + NO pills. o = { name, value (current: "yes" | "no" | null), attrs, labels: ["YES", "NO"] }. The caller owns the radiogroup wrapper. */
  function yesNo(o) {
    var labels = o.labels || ["YES", "NO"];
    return ["yes", "no"].map(function (v, i) {
      return choicePill({ name: o.name, value: v, text: labels[i], checked: o.value === v, attrs: o.attrs });
    }).join("");
  }

  /* ---------- public API ---------- */

  function registerTab(id, renderer) {
    renderers[id] = renderer;
    if (state.data && mounted[id]) mountTab(id, true);
  }

  function setProgress(id, counts) {
    if (!counts) return;
    state.progress[id] = {
      required: Math.max(0, counts.required | 0),
      filled: Math.max(0, counts.filled | 0),
      error: !!counts.error,
      // Optional checklist for the tab status tooltip: [{ title, text, done }] (Connectors, Configuration).
      items: Array.isArray(counts.items) ? counts.items : null,
    };
    if (!state.data) return;
    renderTabs();
    renderProgress();
  }

  /* ---------- tab status tooltip ---------- */

  var TIP_COUNT_TONE = {
    progress: "text-blue-400", error: "text-amber-400", attention: "text-amber-400", complete: "text-emerald-400", empty: "text-gray-400",
  };
  var TIP_X = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="mt-0.5 size-4 shrink-0 text-gray-400"><path fill-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM8.28 7.22a.75.75 0 0 0-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 1 0 1.06 1.06L10 11.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L11.06 10l1.72-1.72a.75.75 0 0 0-1.06-1.06L10 8.94 8.28 7.22Z" clip-rule="evenodd" /></svg>';
  var tabTip = null;
  var tabTipTimer = null;

  function tabTipHtml(id) {
    var p = state.progress[id] || { required: 0, filled: 0 };
    var s = shownTabState(id);
    if (p.items && p.items.length && s !== "pending" && s !== "approved") {
      // Compact checklist card (Andrian 2026-11-30 screenshots): 14px title + text, p-3 rows, 16px status icon.
      return '<div class="flex w-[min(22rem,calc(100vw-2rem))] flex-col gap-2 p-2">' + p.items.map(function (it) {
        return '<div class="flex gap-2.5 rounded-md bg-gray-800 p-3 dark:bg-white/5">' +
          (it.done ? ICON.checkCircle("mt-0.5 size-4 shrink-0 text-emerald-400") : TIP_X) +
          '<div class="flex min-w-0 flex-col gap-0.5"><p class="text-sm/5 font-medium text-white">' + esc(it.title) + "</p>" +
          '<p class="text-sm/5 text-gray-400">' + esc(it.text) + "</p></div></div>";
      }).join("") + "</div>";
    }
    var label = (TAB_STATUS[s] || TAB_STATUS.empty).label;
    var count = p.required > 0 && s !== "pending" && s !== "approved"
      ? '<span class="tabular-nums"><span class="' + (TIP_COUNT_TONE[s] || "text-gray-300") + '">' + Math.min(p.filled, p.required) + '</span><span class="text-gray-300"> / ' + p.required + "</span></span>"
      : "";
    return '<div class="flex items-center gap-3 px-3 py-2 text-sm/5 font-medium whitespace-nowrap text-white">' + esc(label) + count + "</div>";
  }

  function showTabTip(anchor) {
    var id = anchor.getAttribute("data-se-tabtip");
    if (!tabTip) {
      tabTip = document.createElement("div");
      tabTip.setAttribute("popover", "manual");
      tabTip.setAttribute("role", "tooltip");
      tabTip.id = "se-tab-tip";
      tabTip.className = "inset-auto m-0 overflow-visible rounded-lg bg-gray-900 p-0 shadow-lg ring-1 ring-black/5 dark:bg-gray-950 dark:ring-white/10";
      document.body.appendChild(tabTip);
    }
    tabTip.innerHTML = tabTipHtml(id);
    try { if (!tabTip.matches(":popover-open")) tabTip.showPopover(); } catch (e) { /* no popover support */ }
    var r = anchor.getBoundingClientRect();
    var box = tabTip.getBoundingClientRect();
    var card = !!tabTip.querySelector(".rounded-md");
    // Count chip above the icon (tabs sit under the card header); checklist card below the tab strip.
    var top = card ? r.bottom + 14 : r.top - box.height - 12;
    if (top < 8) top = r.bottom + 12;
    var left = Math.max(16, Math.min(r.left + r.width / 2 - box.width / 2, window.innerWidth - box.width - 16));
    tabTip.style.position = "fixed";
    tabTip.style.left = Math.round(left) + "px";
    tabTip.style.top = Math.round(top) + "px";
  }

  function hideTabTip() {
    clearTimeout(tabTipTimer);
    if (tabTip) { try { tabTip.hidePopover(); } catch (e) { /* closed */ } }
  }

  function bindTabTip() {
    refs.tabs.addEventListener("pointerover", function (e) {
      var a = e.target.closest("[data-se-tabtip]");
      if (!a) return;
      clearTimeout(tabTipTimer);
      tabTipTimer = setTimeout(function () { showTabTip(a); }, 150);
    });
    refs.tabs.addEventListener("pointerout", function (e) {
      if (e.target.closest("[data-se-tabtip]")) hideTabTip();
    });
    refs.tabs.addEventListener("focusin", function (e) {
      var tab = e.target.closest("[data-se-tab]");
      var a = tab && tab.querySelector("[data-se-tabtip]");
      if (a && tab.matches(":focus-visible")) showTabTip(a);
    });
    refs.tabs.addEventListener("focusout", hideTabTip);
    refs.tabs.addEventListener("click", hideTabTip);
    window.addEventListener("scroll", hideTabTip, { passive: true });
  }

  /* ---------- page loader (Figma "SMART Loading (Spinner)" 28465:1240, same as Sign in #si-loading) ---------- */
  // Any link with data-se-loading shows the full-screen loader, then navigates (Andrian 2026-11-30: "Change" on Business
  // Information). The Figma loader is a video; the prototype pulses the SMART suite mark like Sign in.
  var LOADING_MS = 600;

  function showLoader() {
    var el = document.getElementById("se-loading");
    if (!el) {
      el = document.createElement("div");
      el.id = "se-loading";
      el.setAttribute("role", "status");
      el.className = "fixed inset-0 z-[100] flex items-center justify-center bg-gray-100 dark:bg-gray-950";
      // Figma 28465:1240 shows the SMART Hub mark (32px) in the middle of a gray-100 screen.
      // Motion from the Figma video frames: the tile shrinks into a small diamond, turns, and grows back (1.4s loop).
      if (!document.getElementById("se-loading-style")) {
        var st = document.createElement("style");
        st.id = "se-loading-style";
        st.textContent = "@keyframes se-loading{0%{transform:rotate(0deg) scale(1)}35%{transform:rotate(45deg) scale(.45)}65%{transform:rotate(120deg) scale(.7)}100%{transform:rotate(360deg) scale(1)}}" +
          ".se-loading-mark{animation:se-loading 1.4s cubic-bezier(.65,0,.35,1) infinite}@media (prefers-reduced-motion:reduce){.se-loading-mark{animation:none}}";
        document.head.appendChild(st);
      }
      el.innerHTML = '<img src="' + ROOT + 'assets/illustrations/smart-hub-tile.svg" width="40" height="40" alt="" class="se-loading-mark size-10 rounded-lg ring-4 ring-gray-300/60 dark:ring-white/10" /><span class="sr-only">Loading…</span>';
      document.body.appendChild(el);
    }
    el.hidden = false;
    return el;
  }

  function navigateWithLoader(href) {
    showLoader();
    setTimeout(function () { window.location.href = href; }, LOADING_MS);
  }

  function bindLoaderLinks() {
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest("a[data-se-loading]");
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === "_blank") return;
      e.preventDefault();
      navigateWithLoader(a.href);
    });
    // Back from the next page (bfcache): never come back to a stuck loader.
    window.addEventListener("pageshow", function () {
      var el = document.getElementById("se-loading");
      if (el) el.hidden = true;
    });
  }

  /* ---------- boot ---------- */

  // Speedy Sign up (T3) creates / matches the first business: the switcher shows the name typed there (Andrian
  // 2026-11-30), as Business Information already does. sessionStorage se_signup_v1 { prefill | business }.legalName.
  function withSignupName(data) {
    var s = store("sessionStorage", "se_signup_v1");
    var sp = s && (s.prefill || s.business);
    var name = sp && typeof sp.legalName === "string" ? sp.legalName.trim() : "";
    var list = (data && data.businesses) || [];
    if (!name || !list.length) return data;
    var copy = Object.assign({}, data);
    if (s.newBusiness && s.submittedAt && s.businessId) {
      // "Set Up a New Business" from a signed-in account: the new business joins the list, first (Business
      // Information pre-fills the first business from se_signup_v1); the others stay.
      var added = Object.assign({}, list[0], { id: s.businessId, number: s.number || "", name: name, legalName: name });
      copy.businesses = [added].concat(list.filter(function (b) { return b.id !== s.businessId; }));
      return copy;
    }
    var mine = Object.assign({}, list[0], { name: name });
    // A business that has just signed up has only itself: no other demo businesses in the Business
    // Change menu (it keeps Set Up a New Business and Sign out). Sign in clears se_signup_v1, so existing accounts keep their list.
    copy.businesses = s.submittedAt ? [mine] : [mine].concat(list.slice(1));
    return copy;
  }

  // Businesses Sign up saved on the account email (Andrian 2026-12-01; sign-up.js remember()): localStorage
  // se_enrolled_v1 { "<email>": [{ id, number, name, prefill }] }, account = sessionStorage se_account_v1 { email, enrolledOnly }.
  // They lead the Business Change menu after Sign out / Sign in too; enrolledOnly (an email known only from Sign up)
  // lists just them. Business Information pre-fills each one from its own Sign up answers (signupPrefill).
  function withAccount(data) {
    var list = (data && data.businesses) || [];
    var acc = store("sessionStorage", "se_account_v1");
    var email = acc && acc.email ? String(acc.email).trim().toLowerCase() : "";
    var all = email ? store("localStorage", "se_enrolled_v1") : null;
    var saved = all && Array.isArray(all[email]) ? all[email].filter(function (r) { return r && r.id; }) : [];
    if (!list.length || !saved.length) return withSignupName(data);
    // The applicant is the account owner: a business saved before its Step 3 contact was stored (before 2026-12-01 12:00)
    // takes the contact of another business of the same email, or of the Sign up in this tab; it is written back.
    var sp = store("sessionStorage", "se_signup_v1");
    var spContact = sp && sp.contact && (sp.contact.firstName || sp.contact.lastName) ? sp.contact : null;
    var known = saved.filter(function (r) { return r.contact && (r.contact.firstName || r.contact.lastName); })[0];
    var fallback = (known && known.contact) || spContact;
    if (fallback && saved.some(function (r) { return !r.contact; })) {
      saved.forEach(function (r) { if (!r.contact) r.contact = fallback; });
      all[email] = saved;
      store("localStorage", "se_enrolled_v1", all);
    }
    var ids = saved.map(function (r) { return r.id; });
    var mine = saved.map(function (r) {
      return Object.assign({}, list[0], {
        id: r.id, number: r.number || "", name: r.name || "New business", legalName: r.name || "", invitedBy: "", signupPrefill: r.prefill || null, signupContact: r.contact || null, saved: true,
      });
    });
    var copy = Object.assign({}, data);
    copy.businesses = acc.enrolledOnly ? mine : mine.concat(list.filter(function (b) { return ids.indexOf(b.id) === -1; }));
    return copy;
  }

  function init(data) {
    state.data = withAccount(data);
    var params = new URLSearchParams(window.location.search);
    state.businessId = store("sessionStorage", KEY.business) || ((data.businesses || [])[0] || {}).id;
    syncSaved(state.businessId, params); // this account + business's saved application, before anything reads it
    syncConnectorsDemo(params);
    var fromUrl = params.get("status");
    // No ?status= and nothing chosen yet: open on the first Demo status, Pending Enrollment Data (Andrian 2026-11-30).
    // Sign up → application and Sign in still pass their own ?status= (a new sign-up stays before submission).
    state.status = statusById(fromUrl) ? fromUrl : statusById(store("sessionStorage", KEY.status)) ? store("sessionStorage", KEY.status) : "pending-enrollment-data";
    store("sessionStorage", KEY.status, state.status);
    var roleParam = params.get("role");
    state.role = (roleParam || store("sessionStorage", KEY.role)) === "contributor" ? "contributor" : "applicant";
    store("sessionStorage", KEY.role, state.role);
    state.addons = store("sessionStorage", KEY.addons) || {};
    seedForStatus(state.status); // before any tab renders: ?status= applies the same seed
    (data.tabs || []).forEach(function (t) { if (!state.progress[t.id]) state.progress[t.id] = defaultProgress(t); });

    refs.panel = document.getElementById("se-panel");
    refs.backdrop = document.querySelector("[data-se-drawer-backdrop]");
    refs.drawerBtn = document.querySelector("[data-se-drawer-open]");
    refs.tabs = document.querySelector("[data-se-tabs]");
    refs.panels = document.querySelector("[data-se-panels]");
    refs.title = document.querySelector("[data-se-title]");
    refs.description = document.querySelector("[data-se-description]");
    refs.prevSlot = document.querySelector("[data-se-prev-slot]");
    refs.nextSlot = document.querySelector("[data-se-next-slot]");
    refs.next = document.querySelector("[data-se-next]");
    refs.main = document.getElementById("se-main");

    var tabParam = params.get("tab");
    state.activeTab = visibleTabs().some(function (t) { return t.id === tabParam; }) ? tabParam : visibleTabs()[0].id;

    applyBusinessPeople();
    renderPeople();
    renderBusiness();
    renderStatusBox();
    renderProducts();
    renderHelp();
    renderTabs();
    renderActive();
    renderProgress();
    renderDemo();
    bind();
    document.addEventListener("smart-enroll:connectors-change", syncConnectorsAlert);
    on("tab-change", syncDemo); // the Connectors demo pill shows on the Connectors tab only
    // connectors.js can still be loading when init runs (data fetched first): add the pill once it has booted.
    document.addEventListener("smart-enroll:connectors-change", function () {
      if (state.activeTab === "connectors" && !document.getElementById("se-demo-connectors-btn")) syncDemo();
    });
    document.addEventListener("smart-enroll:readonly-change", syncConnectorsAlert);
    renderTabAlert();
    bindTabTip();
    bindLoaderLinks();
    resolveReady(state.data); // with the Sign up / saved businesses (withAccount), so the tabs see the same list
  }

  function boot() {
    window.DataSource.load(DATA_PATH)
      .then(init)
      .catch(function (err) {
        console.error("SMART Enroll: could not load data", err);
      });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  return {
    ready: ready,
    registerTab: registerTab,
    rerender: function (id) { mountTab(id, true); applyReadOnly(); },
    setProgress: setProgress,
    setTabAlert: setTabAlert,
    clearTabAlert: function (tabId) { setTabAlert(tabId, null); },
    getProgress: getProgress,
    getStatus: function () { return state.status; },
    setStatus: setStatus,
    isReadOnly: isReadOnly,
    getPeople: function () { return ((state.data || {}).people || []).slice(); },
    getBusiness: function () { return state.data ? currentBusiness() : null; },
    addPerson: addPerson,
    removePerson: removePerson,
    navigateWithLoader: navigateWithLoader,
    updatePerson: updatePerson,
    getRole: function () { return state.role; },
    setRole: setRole,
    getAddons: getAddons,
    hasAddon: function (id) { return !!state.addons[id]; },
    addAddon: addAddon,
    removeAddon: removeAddon,
    getTabs: function () { return visibleTabs().map(function (t) { return { id: t.id, title: t.title, state: tabState(t.id) }; }); },
    getActiveTab: function () { return state.activeTab; },
    goToTab: goToTab,
    next: next,
    prev: function () { return step(-1); },
    on: on,
    storageKey: storageKey,
    isDemoSeeded: function () { return !!store("sessionStorage", SEED_BACKUP); },
    ui: { CHOICE: CHOICE, choicePill: choicePill, yesNo: yesNo },
  };
})();
