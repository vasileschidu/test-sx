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
 * Demo controls (prototype only, variant D 2026-12-15): "Demo" switch bottom-right (#se-demo-bar); on = Status pill on the
 * left card's top edge, scenario pill on the main card's top edge ([data-se-demo-slot]); ?status=<id> too.
 * Scenario panels (Connectors, Financial, Business Plan, Business Information, Ownership, Configuration, Transactional,
 * Submit; 2026-12-24): no "My data | Scenario" switch — the controls show at once, nothing picked while My data runs (no
 * param); the first pick reloads with its ?<param> (unpicked controls take the panel's first scenario). Scenarios of
 * different tabs stack (several params at once, one snapshot of the user's data: syncTabDemos). Panel foot: "Reset this
 * tab" (ends only this tab's scenario; disabled on My data) + "Reset all tabs" link (every scenario + the Status demo, the
 * user's data back byte for byte; disabled when nothing runs).
 * From 1280 px the open tab's panel is shown as section controls next to what they change (secHtml, 2026-12-29).
 * Card heading: tab.cardTitle || tab.title (smart-enroll.json); the tab strip and prev/next always use tab.title.
 *
 * API (window.SmartEnroll) — for the tab tasks (T2+):
 *   ready                      Promise → data (the JSON)
 *   events: show-missing {tabId} — the user came back to a tab left incomplete; the tab flags its missing fields.
 *   registerTab(id, renderer)  renderer = fn(el, ctx) or { render(el, ctx) }; ctx = { tabId, readOnly, status,
 *                              data, addons }. Called once when the tab is first shown (and again via rerender(id)).
 *                              The body is wrapped in a <fieldset> that is `disabled` while read-only.
 *   rerender(id)
 *   tabBody(id)                the tab's [data-se-body] (mounted if needed); Submit Step 2 lends it to its accordion and back.
 *   setProgress(id, { required, filled, error })   per-tab counts → progress % + tab icon (✓ / in progress / empty;
 *                              error: true → Figma Tab "Error" amber exclamation, e.g. after a blocked submit)
 *   setTabAlert(tabId, { tone: 'amber'|'red'|'blue'|'green', title, text, icon: 'warning'?, action: label? }) / clearTabAlert(tabId)
 *                              Info Box above the tab card while that tab is active (R1 28619:77297); `action` adds a Secondary
 *                              sm button on the right that emits `tab-alert-action` {tabId}. Connectors' Action Required banks
 *                              raise it from the `smart-enroll:connectors-change` event.
 *   getProgress()              { percent, required, filled, tabs: { id: { required, filled, state } } }
 *   getStatus() / setStatus(id, { submitted }) / isReadOnly()   (submitted: Submit → Confirm, in place, own data kept)
 *   isReadOnly(tabId?) / getEditing()   "Update My Details" edit mode of one read-only tab: isReadOnly() and that tab's
 *                              ctx.readOnly are false while it lasts (status unchanged); getEditing() = its tab id or null.
 *   getAddons() / hasAddon(id) / addAddon(id) / removeAddon(id, { confirm: false })
 *   getTabs() (visible) / getActiveTab() / goToTab(id) / next() / prev()
 *   on(name, fn) → off()       events on document as `smart-enroll:<name>` CustomEvents:
 *     tab-change {tabId, previous} · progress {percent,…} · status-change {status, previous, readOnly} ·
 *     readonly-change {readOnly, editing?} · edit-save {tabId} (cancelable: preventDefault = the tab's own form is invalid) · addon-change {addon, added, tabs} · addon-discard {addon, tabs} ·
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
  var KEY = { status: "se_status_v1", addons: "se_addons_v1", business: "se_business_v1", role: "se_role_v1", left: "se_left_tabs_v1", submitted: "se_submitted_v1", changes: "se_changes_v1", newsec: "se_new_sections_v1", newtabs: "se_new_tabs_v1" };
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
    editing: null, // edit mode of a read-only tab ("Update My Details"): { tab, snap, paused }
  };
  var renderers = {};
  var mounted = {};
  var bodies = {}; // tabId → its [data-se-body]; Submit Step 2 can lend it to an accordion (tabBody), so the panel may not hold it
  var refs = {};
  var resolveReady;
  var ready = new Promise(function (resolve) { resolveReady = resolve; });

  /* ---------- classes (copied from the components skill; SMART System button sizes) ---------- */

  var FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  // Secondary lg (40px, Figma Button/Secondary Size=lg).
  // Buttons = SMART System library via SEButton (buttons.js, DS-087).
  var BTN_SECONDARY_LG = window.SEButton("secondary", "lg", "aria-expanded:bg-gray-50 dark:aria-expanded:bg-white/20").replace("justify-center ", "");
  // Secondary / primary / danger xl (44px) for dialogs.
  var BTN_SECONDARY_XL = window.SEButton("secondary", "xl", "w-full");
  var BTN_DANGER_XL = window.SEButton("danger", "xl", "w-full");
  // Link primary (Add / Invite actions).
  var LINK = "inline-flex cursor-pointer items-center gap-1.5 rounded-sm font-semibold text-blue-600 hover:text-blue-700 transition-colors " + FOCUS + " dark:text-blue-400 dark:hover:text-blue-300";
  // Previous / next tab in the card footer: Figma Footer "Move between tabs" = Button/Link Secondary (no fill at rest).
  var BTN_NAV = window.SEButton("linkSecondary", "md", "-mx-2.5");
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

  function toast(message, tone, duration, description) {
    if (typeof window.showGlobalTopToast === "function")
      window.showGlobalTopToast(message, { tone: tone || "success", duration: duration, description: description });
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

  // One gray-800 card; the icon + badge row and the title only when the card has them (the SMART Exchange card is text only).
  function infoCard(c) {
    var top = c.icon || c.badge
      ? '<div class="flex items-center gap-2">' +
        (c.icon ? '<img src="' + ROOT + "assets/smart-enroll/" + esc(c.icon) + '.svg?v=20261126se" alt="" width="36" height="36" class="size-9 shrink-0" />' : "") +
        (c.badge ? '<span class="inline-flex items-center rounded-full border px-2 py-0.5 text-xs/4 font-medium ' + (INFO_BADGE_TONE[c.tone] || INFO_BADGE_TONE.blue) + '">' + esc(c.badge) + "</span>" : "") + "</div>"
      : "";
    return '<div class="flex flex-col gap-2.5 rounded-md bg-gray-800 p-4">' + top +
      '<div class="flex flex-col gap-1.5">' + (c.title ? '<p class="type-title-card text-white">' + esc(c.title) + "</p>" : "") +
      '<p class="type-body text-gray-300">' + esc(c.text) + "</p></div></div>";
  }

  /** The gray-900 info panel (el-popover, top layer) with one card per item. o = { id, label, cards, anchor }. */
  function infoPopover(o) {
    return '<el-popover id="' + esc(o.id) + '" data-se-info-pop popover anchor="' + esc(o.anchor || (LG.matches ? "right start" : "bottom end")) + '" role="dialog" aria-label="' + esc(o.label) + '" ' +
      'class="w-72 max-w-[calc(100vw-2rem)] rounded-lg bg-gray-900 shadow-2xl ring-1 ring-white/10 [--anchor-gap:--spacing(3)] transition transition-discrete data-closed:opacity-0 data-enter:duration-150 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none dark:bg-gray-950">' +
      '<div class="flex flex-col gap-4 p-4">' + (o.cards || []).map(infoCard).join("") + "</div></el-popover>";
  }

  /** Info bubble of a product (trigger + panel). opts = { id, anchor } (Submit dialog: its own ids, see ui.infoBubble). */
  function infoBubble(p, opts) {
    opts = opts || {};
    var id = opts.id || "se-product-info-" + p.id;
    return (
      '<button type="button" popovertarget="' + esc(id) + '" data-se-info-trigger aria-expanded="false" class="' + INFO_TRIGGER + '">' +
      '<span class="sr-only">About ' + esc(p.name) + "</span>" + ICON.info + "</button>" +
      infoPopover({ id: id, label: "About " + p.name, cards: p.infoCards || [], anchor: opts.anchor })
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
    // demoLeftRo: DEMO ONLY (Andrian 2026-12-08) — a "Missing" preset in a read-only view keeps its "!"; real submitted tabs don't.
    if (p.required > 0 && leftTabs()[id] && (!isReadOnly() || newTab(id) || demoLeftRo[id])) return "attention"; // new add-on tab left incomplete → "!" (Andrian 2026-12-07)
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
    document.querySelectorAll("[data-se-people]").forEach(function (mount) {
      mount.innerHTML = peopleHtml(mount.getAttribute("data-se-people"));
    });
  }

  /** The tab's page header (card header of application.html: title, description, Invite people + info + divider + avatars),
   *  cloned from the live one so the markup has one source. Submit Step 2 puts it at the top of an open form accordion
   *  (Andrian 2026-12-04 screenshots). Its people mount is "sub-<id>" (own tooltip id), refreshed by renderPeople. */
  function tabHeader(id, level) {
    var t = tabById(id);
    var src = refs.title && refs.title.parentNode && refs.title.parentNode.parentNode;
    if (!t || !src || !state.data) return null;
    var head = src.cloneNode(true);
    head.setAttribute("data-se-tab-head", id);
    var h = document.createElement("h" + (level || 2));
    h.className = refs.title.className.replace(/\s*focus:outline-hidden/, "");
    h.textContent = t.cardTitle || t.title;
    head.querySelector("[data-se-title]").replaceWith(h);
    var d = head.querySelector("[data-se-description]");
    d.removeAttribute("data-se-description");
    d.textContent = t.description || "";
    var m = head.querySelector("[data-se-people]");
    m.setAttribute("data-se-people", "sub-" + id);
    m.innerHTML = peopleHtml("sub-" + id);
    return head;
  }

  function peopleHtml(where) {
    var people = state.data.people || [];
    // Edit mode of the card header (Andrian 2026-12-07 reference): Invite Someone to Help + Cancel + Save Changes; no info,
    // divider or avatars.
    if (where === "card" && state.editing) {
      return (
        '<button type="button" data-se-invite="card" class="' + window.SEButton("link", "md", "whitespace-nowrap") + '">Invite People' + ICON.userPlus.replace("size-5", "size-4.5") + "</button>" +
        '<span class="flex items-center gap-3">' +
        '<button type="button" data-se-edit-cancel class="' + window.SEButton("secondary", "md", "whitespace-nowrap") + '">Cancel</button>' +
        '<button type="button" data-se-edit-save disabled class="' + window.SEButton("primary", "md", "whitespace-nowrap") + '">Save Changes</button>' +
        "</span>"
      );
    }
    // Link Primary md everywhere (same as the Connectors "Invite someone to help")
    return (
      '<span class="flex items-center gap-2.5">' +
      '<button type="button" data-se-invite="' + where + '" class="' + window.SEButton("link", "md") + '">Invite People' + ICON.userPlus.replace("size-5", "size-4.5") + "</button>" +
      infoTip("se-invite-tip-" + where, "About inviting people", (state.data.invite || {}).info, "end") +
      "</span>" +
      '<span aria-hidden="true" class="' + (where === "top" ? "h-11" : "h-8") + ' w-px bg-gray-300 dark:bg-white/15"></span>' +
      '<span class="flex -space-x-2">' + people.map(avatarHtml).join("") + "</span>" +
      // Submitted (every read-only status): "Update My Details" (Andrian 2026-12-07 screenshot) = edit mode of this tab.
      (where === "card" && isReadOnly() && !newTab(state.activeTab) && state.role !== "contributor"
        ? '<button type="button" data-se-update-details class="' + window.SEButton("secondary", "md", "whitespace-nowrap") + '">' + ICON_PENCIL + "Update My Details</button>"
        : "")
    );
  }
  // Heroicons 20 solid pencil.
  var ICON_PENCIL = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4.5 shrink-0 text-gray-500 dark:text-gray-400"><path d="m2.695 14.762-1.262 3.155a.5.5 0 0 0 .65.65l3.155-1.262a4 4 0 0 0 1.343-.886L17.5 5.501a2.121 2.121 0 0 0-3-3L3.58 13.419a4 4 0 0 0-.885 1.343Z" /></svg>';

  /* ---------- edit mode ("Update My Details", Andrian 2026-12-07) ----------
   * Read-only status, status unchanged: the active tab becomes editable in place (public isReadOnly() / ctx.readOnly false,
   * its fieldset enabled), the card header swaps to Invite People + Cancel + Save Changes.
   * - Snapshot of every se_tab_* key on entry (also in sessionStorage EDIT_BACKUP, so a reload mid-edit discards it).
   * - Signed in: saving to se_app_v1 is paused while editing (closing the tab mid-edit keeps the saved copy).
   * - Cancel / leaving the tab / picking another business: the snapshot goes back, tabs re-read storage (demo-reload).
   * - Save Changes: `edit-save` (cancelable; tabs with an inner form commit it, preventDefault = invalid), then the tab's
   *   required fields (show-missing); complete → edits kept, saving resumes, toast.
   */
  var EDIT_BACKUP = "se_edit_backup_v1";
  // Tabs that show their own required-field errors on show-missing (same set as Submit Step 2 + Configuration's edit-save).
  var OWN_ERRORS = { "business-information": true, ownership: true, transactional: true, configuration: true, financial: true, "business-plan": true };

  function tabReadOnly(id) {
    return isReadOnly() && !(state.editing && state.editing.tab === id) && !newTab(id);
  }

  /** What tab scripts see (SmartEnroll.isReadOnly()): false while a tab is in edit mode; isReadOnly(tabId) per tab. */
  function publicReadOnly(id) {
    return id ? tabReadOnly(id) : isReadOnly() && !state.editing && !newTab(state.activeTab);
  }

  function restoreSnap(snap) {
    tabStorageKeys().forEach(function (k) { if (!Object.prototype.hasOwnProperty.call(snap, k)) window.sessionStorage.removeItem(k); });
    Object.keys(snap).forEach(function (k) {
      if (snap[k] == null) window.sessionStorage.removeItem(k);
      else if (window.sessionStorage.getItem(k) !== snap[k]) window.sessionStorage.setItem(k, snap[k]);
    });
  }

  // Stored value without key-order / null-key noise (a tab may rewrite the same model with its keys in another order, or add
  // empty keys: Ownership writes draft / edit / openId = null when a form opens).
  function canon(raw) {
    if (raw == null) return null;
    var sort = function (v) {
      if (Array.isArray(v)) return v.map(sort);
      if (v && typeof v === "object") { var o = {}; Object.keys(v).sort().forEach(function (k) { if (v[k] !== null) o[k] = sort(v[k]); }); return o; }
      return v;
    };
    try { return JSON.stringify(sort(JSON.parse(raw))); } catch (e) { return raw; }
  }

  /** Something changed since Update My Details: any se_tab_* value (tabs store as you type / pick / upload), or a value a
   *  tab keeps unsaved in its form (`edit-dirty` {tabId, dirty}: Configuration sets dirty). Back to the original = clean. */
  function editDirty(ed) {
    var keys = tabStorageKeys();
    Object.keys(ed.snap).forEach(function (k) { if (keys.indexOf(k) === -1) keys.push(k); });
    if (keys.some(function (k) { return canon(window.sessionStorage.getItem(k)) !== canon(ed.snap[k]); })) return true;
    return !!emit("edit-dirty", { tabId: ed.tab, dirty: false }).detail.dirty;
  }

  // Save Changes is disabled until something changed (Andrian 2026-12-07), and again when the values are back to the original.
  var editSyncQueued = false;
  function syncEditSave() {
    editSyncQueued = false;
    var btn = document.querySelector('[data-se-people="card"] [data-se-edit-save]');
    if (btn && state.editing) btn.disabled = !editDirty(state.editing);
  }
  function queueEditSync() {
    if (!state.editing || editSyncQueued) return;
    editSyncQueued = true;
    setTimeout(syncEditSave, 0); // after the tab's own input / change / click handlers have stored the value
  }

  /** A reload / new load while a tab was in edit mode: its unsaved edits are dropped (init, before any tab reads storage). */
  function restoreEditBackup() {
    var eb = store("sessionStorage", EDIT_BACKUP);
    if (!eb) return;
    if (eb.snap) restoreSnap(eb.snap);
    window.sessionStorage.removeItem(EDIT_BACKUP);
  }

  function focusEditStart(id) {
    var panel = document.getElementById("se-panel-" + id);
    if (!panel) return;
    var shown = function (el) { return !el.disabled && !el.closest("[hidden], .hidden") && el.getClientRects().length > 0; };
    var field = [].filter.call(panel.querySelectorAll('input:not([type="hidden"]):not([type="file"]), textarea, select, el-select > button'), shown)[0];
    if (field) { field.focus(); return; }
    panel.focus({ preventScroll: true }); // no field shown (e.g. Ownership, owners collapsed): the panel, Tab goes in
  }

  function enterEdit() {
    if (state.editing || !isReadOnly() || state.role === "contributor") return;
    var id = state.activeTab;
    var snap = {};
    tabStorageKeys().forEach(function (k) { snap[k] = window.sessionStorage.getItem(k); });
    var paused = false;
    try {
      if (accountEmail() && !window.sessionStorage.getItem(APP_PAUSED)) {
        if (saveQueued) saveApp();
        window.sessionStorage.setItem(APP_PAUSED, "1");
        paused = true;
      }
    } catch (e) { /* storage off */ }
    state.editing = { tab: id, snap: snap, paused: paused };
    store("sessionStorage", EDIT_BACKUP, { tab: id, snap: snap });
    renderPeople();
    applyReadOnly();
    emit("readonly-change", { readOnly: false, editing: id });
    mountTab(id, true); // tabs that read ctx.readOnly only at render (Configuration's Save) follow too
    applyReadOnly();
    syncEditSave(); // disabled until something changes
    setTimeout(function () { if (state.editing && state.editing.tab === id) focusEditStart(id); }, 0);
  }

  /** Leaves edit mode. keep = Save Changes (edits stay), else the snapshot goes back. Returns true when edits were dropped. */
  function finishEdit(keep, opts) {
    var ed = state.editing;
    if (!ed) return false;
    var dropped = !keep && editDirty(ed);
    state.editing = null;
    window.sessionStorage.removeItem(EDIT_BACKUP);
    if (!keep) restoreSnap(ed.snap);
    if (ed.paused) window.sessionStorage.removeItem(APP_PAUSED);
    if (keep) saveApp(); // the edits go to se_app_v1 now (no-op when nothing changed or not signed in)
    if (opts && opts.silent) return dropped; // setStatus re-renders and emits itself
    renderPeople();
    applyReadOnly();
    if (!keep) {
      // Same in-place re-read as a Submit scenario (Business Information, Ownership, Configuration, Merchant Services,
      // Transactional; Connectors through its API).
      emit("demo-reload", { scenario: null, reason: "edit-cancel" });
      var c = window.SmartEnrollConnectors;
      if (c && c.reloadFromStorage) c.reloadFromStorage();
    }
    emit("readonly-change", { readOnly: isReadOnly() });
    if (mounted[ed.tab]) mountTab(ed.tab, true);
    applyReadOnly();
    renderTabs();
    renderProgress();
    renderFooterNav();
    if (opts && opts.focus === false) return dropped;
    var upd = document.querySelector('[data-se-people="card"] [data-se-update-details]');
    if (upd) upd.focus({ preventScroll: true });
    return dropped;
  }

  function cancelEdit() {
    finishEdit(false);
  }

  /** Before the user leaves the tab / business: unsaved edits are discarded like Cancel (no confirm in the app to reuse). */
  function discardEdit() {
    if (!state.editing) return;
    // TODO(confirm) text: no Figma for leaving edit mode.
    if (finishEdit(false, { focus: false })) toast("Your unsaved changes were discarded.", "info");
  }

  // Changes after submission not submitted yet (Andrian 2026-12-07), per business: { businessId: { edits, addons: { id: true } } }
  // (an app key, saved with the application). edits = Update My Details saved a real change; addons = add-ons added after
  // submission (their tabs are editable and show "New", the row keeps the In-progress spinner + remove X). While any is set:
  // status unchanged, Next Step (not "Everything up to Date") walks the new tabs then opens Submit. Cleared by any status change
  // (Confirm → Pending Approval, bank reopen). Removing a late add-on drops its mark (status unchanged); removing a submitted
  // one sends the application back to Pending Enrollment Data instead (discardAddon, Andrian 2026-12-08).
  function changesRec() {
    var m = store("sessionStorage", KEY.changes) || {};
    var r = state.businessId ? m[state.businessId] : null;
    if (r === true) return { edits: true, addons: {} }; // first version of the mark
    return { edits: !!(r && r.edits), addons: (r && r.addons) || {} };
  }

  function writeChanges(r) {
    var m = store("sessionStorage", KEY.changes) || {};
    var addons = {};
    Object.keys(r.addons || {}).forEach(function (k) { if (r.addons[k]) addons[k] = true; });
    if (r.edits || Object.keys(addons).length) m[state.businessId] = { edits: !!r.edits, addons: addons };
    else delete m[state.businessId];
    if (Object.keys(m).length) store("sessionStorage", KEY.changes, m);
    else window.sessionStorage.removeItem(KEY.changes);
  }

  function unsubmitted() {
    var r = changesRec();
    return r.edits || Object.keys(r.addons).length > 0;
  }

  /** on = mark the saved edits; false = clear every pending change (edits and new add-ons). */
  function setUnsubmitted(on) {
    if (!on) { if (unsubmitted()) writeChanges({ edits: false, addons: {} }); return; }
    var r = changesRec();
    if (r.edits) return;
    r.edits = true;
    writeChanges(r);
  }

  function pendingAddon(id) {
    return !!changesRec().addons[id];
  }

  function markAddon(id, on) {
    var r = changesRec();
    if (!!r.addons[id] === on) return;
    r.addons[id] = on;
    writeChanges(r);
  }

  /** Submitted add-on row (Sticked) that can be removed: read-only status, not a pending late add-on, not a contributor. */
  function removableSubmitted(p) {
    return !!(p && p.kind === "addon" && state.addons[p.id] && isReadOnly() && !pendingAddon(p.id) && state.role !== "contributor");
  }

  /** A tab of an add-on added after submission and not submitted yet: editable, "New" badge. */
  function newTab(tid) {
    var a = changesRec().addons;
    return Object.keys(a).some(function (id) { var p = productById(id); return !!(p && state.addons[id] && (p.tabs || []).indexOf(tid) !== -1 && !demoLateElsewhere(id, tid)); });
  }
  // "Added after submit" is per tab (QA 2026-12-29): while only Financial's (or only Business Plan's) late preset runs, the
  // add-on mark it sets gives the dot to that tab only — unless the user's own data had the add-on marked already.
  var DEMO_LATE_TAB = {
    financial: { re: /^added(-left|-ready)?$/, tab: "financial", addon: "merchant", backup: "fin" },
    bplan: { re: /(^|\.)late-(new|left|filled)(\.|$)/, tab: "business-plan", addon: "merchant", backup: "bplan" },
    crossborder: { re: /^late(-left|-ready)?$/, tab: "transactional", addon: "cross-border", backup: "cb" }
  };
  function demoLateElsewhere(addonId, tid) {
    var q = new URLSearchParams(window.location.search), on = [], own = false;
    Object.keys(DEMO_LATE_TAB).forEach(function (p) {
      var d = DEMO_LATE_TAB[p];
      if (d.addon !== addonId || !d.re.test(q.get(p) || "")) return;
      on.push(d.tab);
      var b = store("sessionStorage", { fin: FIN_BACKUP, bplan: BPLAN_BACKUP, cb: CB_BACKUP }[d.backup]);
      if (b && b.own && b.own["m:" + addonId]) own = true;
    });
    return on.length > 0 && !own && on.indexOf(tid) === -1;
  }

  // New section in a tab the user had already been through (Andrian 2026-12-08: Cross-Border adds "FX provider" to
  // Connectors → Connectors gets the sonar dot). se_new_sections_v1 = { tabId: "new" | "left" }: "new" = dot until the
  // user changes something in the section (sectionDone); "left" = they touched it (sectionTouched) and left the tab
  // without a choice → amber "!" until done. Every status; removing the add-on clears it.
  // Supply Chain Financing adds "Early Payment Preferences" to Configuration (configuration.js) the same way.
  var NEW_SECTION_OF = { "cross-border": "connectors", "supply-chain": "configuration" };
  // Name of the section an add-on adds to that tab (remove dialog "FX provider in Connectors", added toast "a new FX
  // provider section in Connectors"; the tab script drops it on addon-discard).
  var NEW_SECTION_NAME = { "cross-border": "FX provider", "supply-chain": "Early Payment Preferences" };
  function addonSection(id) {
    var t = NEW_SECTION_OF[id] && tabById(NEW_SECTION_OF[id]);
    return NEW_SECTION_NAME[id] && t ? NEW_SECTION_NAME[id] + " in " + t.title : "";
  }
  /** "A", "A and B", "A, B and C" as toast parts: names { strong }, joiners plain. */
  function andParts(a) {
    var out = [];
    a.forEach(function (name, i) {
      if (i) out.push(i === a.length - 1 ? " and " : ", ");
      out.push({ strong: name });
    });
    return out;
  }
  // Add-on added → two-level toast (Andrian 2026-12-08): title "<Add-on> added", description names where to look, place
  // names emphasised: "New tabs: Financial and Business Plan" / "New tab: Transactional · New section: FX provider in
  // Connectors" / "New section: Early Payment Preferences in Configuration". Same text after submission.
  function addonAddedToast(p) {
    var tabs = (p.tabs || []).map(function (t) { return (tabById(t) || {}).title; }).filter(Boolean);
    var sec = NEW_SECTION_NAME[p.id], secTab = NEW_SECTION_OF[p.id] && (tabById(NEW_SECTION_OF[p.id]) || {}).title;
    var desc = [];
    if (tabs.length) desc = desc.concat([tabs.length > 1 ? "New tabs: " : "New tab: "], andParts(tabs));
    if (sec && secTab) desc = desc.concat([(desc.length ? " · " : "") + "New section: ", { strong: sec }, " in ", { strong: secTab }]);
    return { title: p.name + " added", description: desc };
  }
  function newSection(tid) {
    return (store("sessionStorage", KEY.newsec) || {})[tid] || "";
  }
  function setNewSection(tid, v) {
    var m = store("sessionStorage", KEY.newsec) || {};
    if ((m[tid] || "") === (v || "")) return;
    if (v) m[tid] = v; else delete m[tid];
    if (Object.keys(m).length) store("sessionStorage", KEY.newsec, m);
    else window.sessionStorage.removeItem(KEY.newsec);
    renderTabs();
  }
  var sectionTouchedIn = {}; // tabId → the user started on the new section this visit
  function sectionTouched(tid) {
    if (newSection(tid)) sectionTouchedIn[tid] = true;
  }
  function sectionDone(tid) {
    delete sectionTouchedIn[tid];
    setNewSection(tid, "");
  }
  // Storage of the section an add-on adds to a tab: the section dot shows only while it holds nothing (Andrian 2026-12-24: a
  // running Configuration "Filled" scenario already fills Early Payment → the tab shows its own state icon).
  var NEW_SECTION_KEY = { connectors: "connectors-fx", configuration: "configuration-ep" };
  function hasValue(v) {
    if (v == null || v === false || v === "") return false;
    if (typeof v !== "object") return true;
    return Object.keys(v).some(function (k) { return hasValue(v[k]); });
  }
  function sectionFilled(tid) {
    return !!NEW_SECTION_KEY[tid] && hasValue(store("sessionStorage", storageKey(NEW_SECTION_KEY[tid])));
  }
  // ... and only while an add-on that adds a section to that tab is on (Andrian 2026-12-24 bug: a left-over
  // se_new_sections_v1 mark from an earlier Cross-Border add / scenario showed the dot on Connectors with no add-on).
  function sectionAddonOn(tid) {
    return Object.keys(NEW_SECTION_OF).some(function (a) { return NEW_SECTION_OF[a] === tid && state.addons && state.addons[a]; });
  }
  function sectionDotOn(tid) {
    return newSection(tid) === "new" && sectionAddonOn(tid) && !sectionFilled(tid);
  }
  // Tabs of an add-on added BEFORE submission (Andrian 2026-12-24: the new-tab dot whenever an add-on is added, not only after
  // submit). se_new_tabs_v1 = { tabId: true }; set by addAddon, dropped when the user leaves the tab after changing it, when
  // the add-on is removed and on any status change. Late add-ons use the se_changes_v1 mark (newTab) instead.
  function newTabMarked(tid) {
    return !!(store("sessionStorage", KEY.newtabs) || {})[tid];
  }
  function setNewTabMarks(tids, on) {
    var m = store("sessionStorage", KEY.newtabs) || {}, n = Object.keys(m).length;
    tids.forEach(function (t) { if (on) m[t] = true; else delete m[t]; });
    if (Object.keys(m).length) store("sessionStorage", KEY.newtabs, m);
    else if (n) window.sessionStorage.removeItem(KEY.newtabs);
  }

  function saveEdit() {
    var ed = state.editing;
    if (!ed) return;
    if (emit("edit-save", { tabId: ed.tab }, true).defaultPrevented) return; // the tab's own form is invalid: errors shown
    var p = state.progress[ed.tab] || { required: 0, filled: 0 };
    if (ed.tab !== "connectors" && p.required > 0 && p.filled < p.required) {
      emit("show-missing", { tabId: ed.tab });
      // TODO(confirm) text: tabs without their own field errors (Merchant Services) get a toast.
      if (!OWN_ERRORS[ed.tab]) toast("Fill in the required fields to save your changes.", "error");
      return;
    }
    if (editDirty(ed)) setUnsubmitted(true); // no net change → nothing to submit again
    finishEdit(true);
    toast("Your changes have been saved.");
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
      // Only one business: the current card's border-b already separates it, so no border-t here (no 2px double line; Andrian 2026-12-07).
      '<div class="flex shrink-0 justify-center ' + (others.length ? "border-t border-gray-200 dark:border-white/10 " : "") + 'p-4"><a href="' + SIGN_UP_URL + '" class="' + window.SEButton("link", "lg") + '">' + PLUS_ICON + "Set Up a New Business</a></div>" +
      '<div class="shrink-0 border-t border-gray-200 p-4 dark:border-white/10"><button type="button" data-se-sign-out class="' + BTN_SECONDARY_LG + ' w-full justify-center">Sign Out</button></div>' +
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
    store("localStorage", LAST_KEY, null); // a new tab opens the demo again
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
    discardEdit(); // edit mode of the old business's tab = Cancel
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
    // Green only at 100 % (Andrian 2026-12-29: an Approved application with an incomplete tab shows its real progress).
    var done = p.percent >= 100;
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
   *   base / added add-on when read-only → Sticked/Not editable (1px gray border, logo, Clock, info; no plus; X only on a
   *                                         submitted add-on, not AP/AR or a contributor — Andrian 2026-12-08)
   *   not added                          → Added=Off (dashed plus gray-300, blue label; hover gray-50 bg + blue-500 ring)
   *   soon (Supply Chain Financing, D-10) → disabled Added=Off, no badge, no action
   * Status icon sits right after the label; the info bubble is always the trailing slot (before X).
   */
  function productRow(p) {
    var tip = infoBubble(p);
    var readOnly = isReadOnly() && !pendingAddon(p.id); // added after submission: draft look until submitted
    var on = p.kind === "base" || (p.kind === "addon" && state.addons[p.id]);
    if (on) {
      var label = '<span class="min-w-0 truncate type-label text-gray-800 dark:text-gray-100">' + esc(p.name) + "</span>";
      // Same X on a submitted add-on (Sticked row) — removable after submission (Andrian 2026-12-08), not for a contributor.
      var remove = p.kind === "addon" && (!readOnly || removableSubmitted(p))
        ? '<button type="button" data-se-addon-remove="' + esc(p.id) + '" data-tooltip="Remove ' + esc(p.name) + '" class="' + ACTION_SM + '"><span class="sr-only">Remove ' + esc(p.name) + "</span>" + ICON.x + "</button>"
        : "";
      if (readOnly) {
        return '<li class="' + ROW + '">' +
          '<span class="flex min-w-0 items-center gap-2">' + productLogo(p) + label +
          // No clock after the label once submitted (Andrian 2026-12-04 "Scoate icon albastru").
          '<span class="sr-only">(' + (p.kind === "base" ? "included" : "added") + ")</span></span>" +
          '<span class="flex shrink-0 items-center">' + tip + remove + "</span></li>";
      }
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
      '<button type="button" data-se-addon-add="' + esc(p.id) + '"' +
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
    // Pending Approval: a filled tab → green check, not the clock (Andrian 2026-12-04); a tab that still needs action (e.g. a
    // bank in Action Required, Figma 28619:77297) keeps its real state (Andrian 2026-12-07).
    if (newSection(id) === "left" && sectionAddonOn(id)) return "attention"; // new section touched and left without a choice
    // Read-only / final statuses (Pending Approval, Approved, Declined, Suspended — Andrian 2026-12-29): only a complete tab
    // gets the green check; an incomplete one shows its real state (spinner, or "!" when flagged), tooltip and progress agree.
    var real = tabState(id);
    var s = state.status === "approved" && !newTab(id) && real === "complete" ? "approved" : real;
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

  // Tab of an add-on added after submission, until it is submitted: pulsing blue dot in place of the status icon (Andrian
  // 2026-12-07 screenshot, was a "New" badge). 18px like the status icons: blue-500 dot + blue-200 halo that pings.
  // New add-on tab dot = sonar ripple: steady dot, two rings spreading out one after the other (Andrian 2026-12-07,
  // after pulse and heartbeat).
  // Hover shows what the dot means (shared data-tooltip, QA 2026-12-29); screen readers get the sr-only text.
  function newDotHtml(tip, sr) {
    return '<span data-tooltip="' + esc(tip) + '" class="relative inline-flex size-4.5 shrink-0 items-center justify-center">' +
      '<span aria-hidden="true" class="absolute inline-flex size-2.5 rounded-full ring-2 ring-blue-500 animate-se-ripple motion-reduce:hidden dark:ring-blue-400"></span>' +
      '<span aria-hidden="true" class="absolute inline-flex size-2.5 rounded-full ring-2 ring-blue-500 animate-se-ripple [animation-delay:0.9s] motion-reduce:hidden dark:ring-blue-400"></span>' +
      '<span aria-hidden="true" class="relative inline-flex size-2.5 rounded-full bg-blue-500 dark:bg-blue-400"></span></span>' +
      '<span class="sr-only">(' + esc(sr) + ")</span>";
  }
  var NEW_DOT = newDotHtml("New, not submitted yet", "New, not submitted yet");
  var NEW_SECTION_DOT = newDotHtml("New section, not filled in yet", "New section added");
  var NEW_TAB_DOT = newDotHtml("New, not filled in yet", "New tab, not filled in yet"); // added before submission

  // The selected tab is always in view (deep link ?tab=configuration on a narrow card opened it off-screen). Only the
  // strip scrolls, never the page; the fade (w-12) is kept clear of the tab.
  function revealActiveTab() {
    var t = refs.tabs;
    var a = t && t.querySelector('[aria-selected="true"]');
    if (!a) return;
    var tr = t.getBoundingClientRect(), ar = a.getBoundingClientRect(), pad = 48;
    if (ar.left < tr.left + pad) t.scrollLeft -= tr.left + pad - ar.left;
    else if (ar.right > tr.right - pad) t.scrollLeft += ar.right - (tr.right - pad);
  }
  // Adding an add-on marks tabs (its new tabs, the sonar dot on the tab it extends): scroll the strip so the marked tabs
  // are clear of the fade — all of them when they fit with the open tab; else the open tab wins (+ the rightmost marked
  // one if both fit), the edge dot hints at the rest (Andrian 2026-12-08). Only the strip scrolls; the selected tab and
  // focus stay. Smooth, instant with prefers-reduced-motion.
  function revealTabs(ids) {
    var t = refs.tabs;
    if (!t) return;
    var tr = t.getBoundingClientRect(), pad = 48, rects = [];
    ids.forEach(function (id) {
      var b = document.getElementById("se-tab-" + id);
      if (b) rects.push(b.getBoundingClientRect());
    });
    if (!rects.length) return;
    var act = t.querySelector('[aria-selected="true"]');
    var ar = act && act.getBoundingClientRect();
    var span = function (set) {
      return [Math.min.apply(null, set.map(function (x) { return x.left; })), Math.max.apply(null, set.map(function (x) { return x.right; }))];
    };
    var fits = function (lr) { return lr[1] - lr[0] <= tr.width - 2 * pad; };
    var right = rects.reduce(function (a, x) { return x.right > a.right ? x : a; });
    var lr = [ar ? rects.concat(ar) : rects, ar ? [ar, right] : [right], ar ? [ar] : [right]].map(span).filter(fits)[0] || span([ar || right]);
    var l = lr[0], r = lr[1];
    var d = r > tr.right - pad ? r - (tr.right - pad) : l < tr.left + pad ? l - (tr.left + pad) : 0;
    if (Math.abs(d) < 1) return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (t.scrollBy) t.scrollBy({ left: d, behavior: reduce ? "auto" : "smooth" });
    else t.scrollLeft += d;
  }
  // Tab bar overflow hint: a fade on each side that has more tabs (Andrian 2026-12-07; arrows removed 2026-12-08).
  // A marked tab (blue dot: new add-on tab / new section) hidden on that side → a small blue dot in the fade (2026-12-08).
  function syncTabEdges() {
    var t = refs.tabs;
    if (!t) return;
    var max = t.scrollWidth - t.clientWidth;
    var l = document.querySelector('[data-se-tabs-edge="left"]');
    var r = document.querySelector('[data-se-tabs-edge="right"]');
    var onL = max > 1 && t.scrollLeft > 1, onR = max > 1 && t.scrollLeft < max - 1;
    if (l) l.toggleAttribute("data-on", onL);
    if (r) r.toggleAttribute("data-on", onR);
    var tr = t.getBoundingClientRect(), pad = 48, hidL = false, hidR = false;
    Array.prototype.forEach.call(t.querySelectorAll("[data-se-tab-marked]"), function (b) {
      var br = b.getBoundingClientRect();
      if (br.left < tr.left + pad) hidL = true;
      if (br.right > tr.right - pad) hidR = true;
    });
    [[l, onL && hidL], [r, onR && hidR]].forEach(function (e) {
      var dot = e[0] && e[0].querySelector("[data-se-tabs-edge-dot]");
      if (dot) dot.hidden = !e[1];
    });
  }
  function wireTabScroll() {
    var t = refs.tabs;
    if (!t) return;
    t.addEventListener("scroll", syncTabEdges, { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(revealActiveTab); // Inter loads after the first render
    window.addEventListener("resize", syncTabEdges);
    if (window.ResizeObserver) new ResizeObserver(syncTabEdges).observe(t);
    // No arrow buttons (Andrian 2026-12-08: fade only). A mouse wheel scrolls the strip sideways (trackpads already do).
    t.addEventListener("wheel", function (e) {
      if (t.scrollWidth <= t.clientWidth + 1 || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      t.scrollLeft += e.deltaY;
    }, { passive: false });
  }

  // The blue "new" dot of an add-on's tab (added after submit: newTab; before: newTabMarked) — only while the new tab is not
  // filled (Andrian 2026-12-24, every tab, by the user or a running scenario): a complete tab shows the Completed icon, a tab
  // left after changes its normal icon ("!" / In progress). A pre-submit mark gives way to a running scenario of that tab.
  function newDotOn(tid) {
    if (leftTabs()[tid] || tabState(tid) === "complete") return false;
    if (newTab(tid)) return true;
    return newTabMarked(tid) && !isReadOnly() && !demoRunning().some(function (p) { return DEMO_OWNS[p].indexOf("k:" + tid) !== -1; });
  }
  function newTabDot(tid) {
    return newTab(tid) ? NEW_DOT : NEW_TAB_DOT;
  }

  function renderTabs() {
    var tabs = visibleTabs();
    refs.tabs.innerHTML = tabs.map(function (t) {
      var on = t.id === state.activeTab;
      var marked = newDotOn(t.id) || sectionDotOn(t.id);
      return '<button type="button" role="tab" id="se-tab-' + esc(t.id) + '" data-se-tab="' + esc(t.id) + '"' + (marked ? " data-se-tab-marked" : "") + ' aria-controls="se-panel-' + esc(t.id) + '" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '" class="' + TAB_BASE + " " + (on ? TAB_ON : TAB_OFF) + '">' +
        esc(t.title) + (newDotOn(t.id) ? newTabDot(t.id) : sectionDotOn(t.id) ? NEW_SECTION_DOT : tabIcon(t.id)) + "</button>";
    }).join("");
    revealActiveTab();
    if (window.requestAnimationFrame) requestAnimationFrame(revealActiveTab); // again once the labels / icons have laid out
    syncTabEdges();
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
    return { tabId: id, readOnly: tabReadOnly(id), status: state.status, data: state.data, addons: getAddons() };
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
    var body = panel.querySelector("[data-se-body]") || bodies[id];
    bodies[id] = body;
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
    refs.next.disabled = false; // read-only: shown only while a tab needs action, and then it leads there (2026-12-07)
    // aria-disabled (not disabled) so the button stays focusable and the reason tooltip shows on hover and focus.
    refs.next.setAttribute("aria-disabled", String(noSubmit));
    if (noSubmit) refs.next.setAttribute("data-tooltip", CONTRIBUTOR_REASON);
    else refs.next.removeAttribute("data-tooltip");
    refs.next.setAttribute("aria-label", last ? "Next Step: submit the application" : "Next Step: " + next.title);
    // Submitted (Pending Approval / Approved) with every tab complete: "Everything up to Date" takes Next Step's place
    // (Andrian 2026-12-04). A tab still needing action (e.g. bank Action Required) keeps Next Step (Andrian 2026-12-07).
    var done = (state.status === "pending-approval" || state.status === "approved") && !unsubmitted() &&
      visibleTabs().every(function (t) { return tabState(t.id) === "complete"; });
    refs.next.hidden = done;
    var upToDate = document.querySelector("[data-se-uptodate]");
    if (upToDate) upToDate.hidden = !done;
  }

  function applyReadOnly() {
    refs.panels.querySelectorAll("[data-se-fieldset]").forEach(function (fs) {
      fs.disabled = tabReadOnly(fs.closest("[role=tabpanel]").id.replace("se-panel-", ""));
    });
  }

  function goToTab(id, opts) {
    if (!visibleTabs().some(function (t) { return t.id === id; })) return false;
    if (state.editing && state.editing.tab !== id) discardEdit(); // leaving a tab in edit mode = Cancel
    var wasPublicRO = publicReadOnly();
    var previous = state.activeTab;
    // The app moving the user (adding an add-on opens its tab) is not the user leaving a tab: no "!" for that (Andrian 2026-12-08).
    if (previous && previous !== id && !(opts && opts.noLeftMark)) {
      if (sectionTouchedIn[previous] && newSection(previous) === "new") setNewSection(previous, "left");
      delete sectionTouchedIn[previous];
      var pp = state.progress[previous] || { required: 0, filled: 0 };
      // A new add-on tab (sonar dot) turns "!" only when the user changed something there before leaving; just
      // looking at it keeps the dot (Andrian 2026-12-07).
      // "Changed" = the user typed, picked, dropped or pressed a button in the tab (trusted events, markTabTouched) — not the
      // stored value: tab scripts normalise it after mount (cross-border.js writes "{}"), which read as a change and opened a
      // just-added tab with errors after another tab was visited (QA 2026-12-29).
      var untouched = state.enterData && state.enterData.tab === previous && !state.enterData.touched;
      var untouchedNew = (newTab(previous) || newTabMarked(previous)) && untouched;
      if (newTabMarked(previous) && !untouched) setNewTabMarks([previous], false); // changed, then left: its normal icon from now on
      if (pp.required > 0 && pp.filled < pp.required && !untouchedNew) {
        var left = leftTabs();
        left[previous] = true;
        store("sessionStorage", KEY.left, left);
      }
    }
    state.activeTab = id;
    state.enterData = { tab: id, touched: false }; // markTabTouched sets touched
    var url = new URL(window.location.href);
    url.searchParams.set("tab", id);
    window.history.replaceState(null, "", url);
    renderTabs();
    renderTabAlert();
    renderActive();
    renderPeople(); // Update My Details: not on a new add-on tab (editable)
    // Between a submitted (read-only) tab and a new add-on tab: tab scripts that ask isReadOnly() follow.
    if (wasPublicRO !== publicReadOnly()) emit("readonly-change", { readOnly: publicReadOnly() });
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

  // Every tab the submission needs is filled (Connectors only warn, D-13 — same rule as submission.js missingTabs()).
  function readyToSubmit() {
    return visibleTabs().every(function (t) {
      if (t.id === "connectors") return true;
      var p = state.progress[t.id] || { required: 0, filled: 0 };
      return !p.required || p.filled >= p.required;
    });
  }

  function next() {
    // Top-bar Next Step: once everything is filled it opens Submit from any tab instead of walking to the next tab
    // (Andrian 2026-12-04). Otherwise it steps to the next tab; on the last tab it asks for Submit (blocker if missing).
    // A contributor cannot submit, so for them it keeps walking the tabs.
    // Submitted (read-only) with a tab still needing action (Andrian 2026-12-07, e.g. bank Action Required): Next Step goes
    // to that tab, and on it runs the tab's alert action ("Add bank account name").
    // Saved changes not submitted yet (Andrian 2026-12-07): Next Step opens Submit (blocker if something is missing).
    if (isReadOnly() && unsubmitted() && state.role !== "contributor") {
      // New add-on tabs still incomplete come first (the next one after this tab, else the first other one).
      var tabs = visibleTabs();
      var at = tabs.findIndex(function (t) { return t.id === state.activeTab; });
      var open = tabs.filter(function (t, i) { return t.id !== state.activeTab && newTab(t.id) && tabState(t.id) !== "complete"; });
      var go = open.filter(function (t) { return tabs.indexOf(t) > at; })[0] || open[0];
      if (go) { goToTab(go.id); if (refs.main.getBoundingClientRect().top < 0) refs.main.scrollIntoView({ block: "start" }); return; }
      var ev = emit("submit", { status: state.status, progress: getProgress() }, true);
      if (!ev.defaultPrevented) toast("Submission opens here in a later release.", "info");
      return;
    }
    if (isReadOnly()) {
      var todo = visibleTabs().filter(function (t) { return tabState(t.id) !== "complete"; })[0];
      if (!todo) { step(1); return; } // Declined / Suspended: walks the tabs as before
      if (todo.id !== state.activeTab) { goToTab(todo.id); return; }
      if (tabAlerts[todo.id] && tabAlerts[todo.id].action) emit("tab-alert-action", { tabId: todo.id });
      return;
    }
    if ((state.role === "contributor" || !readyToSubmit()) && step(1)) return;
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
  // Financial demo panel (?financial=<key>): { fin, addons, left } = the raw values without the demo (see syncFinancialDemo).
  var FIN_BACKUP = "se_financial_demo_backup_v1";
  // Cross-Border demo panel (?crossborder=<key>): { session, tx, fx, left, late } = the user's own values (see syncCrossBorderDemo).
  var CB_BACKUP = "se_crossborder_demo_backup_v1";
  var BI_BACKUP = "se_bi_demo_backup_v1"; // Business Information scenario (?bi=), same snapshot as FIN_BACKUP
  var OWN_BACKUP = "se_own_demo_backup_v1"; // Ownership scenario (?own=), same snapshot as BI_BACKUP
  var CFG_BACKUP = "se_cfg_demo_backup_v1"; // Configuration scenario (?cfg=), same snapshot (syncTabDemo)
  var BPLAN_BACKUP = "se_bplan_demo_backup_v1"; // Business Plan scenario (?bplan=), same snapshot (syncTabDemo)
  // Tab scenarios stack (Cristian's bug 2026-12-24: Ownership Complete → BI Complete dropped Ownership). One snapshot of the
  // user's own session for all of them (DEMO_SNAP { session, urlStatus }), taken before the first one starts; each running
  // scenario keeps only its marker backup (own values it starts from). URL param → its backup:
  var DEMO_SNAP = "se_demo_snap_v1";
  var DEMO_LAST = "se_demo_last_v1"; // the scenario picked last: its status wins when several run (sessionStorage)
  var DEMO_BACKUP_OF = { connectors: CONN_BACKUP, financial: FIN_BACKUP, crossborder: CB_BACKUP, bi: BI_BACKUP, own: OWN_BACKUP, cfg: CFG_BACKUP, bplan: BPLAN_BACKUP };
  // Every URL key of a tab scenario (Reset all tabs drops them all); `open` / `v` are one-shot helpers.
  var DEMO_URL_KEYS = ["connectors", "financial", "crossborder", "bi", "biview", "biimg", "own", "ownview", "cfg", "bplan", "bp", "fx"];
  function demoBackupKeys() {
    return Object.keys(DEMO_BACKUP_OF).map(function (p) { return DEMO_BACKUP_OF[p]; });
  }
  function dropTabDemoBackups() {
    demoBackupKeys().concat(DEMO_SNAP).forEach(function (k) { window.sessionStorage.removeItem(k); });
  }
  /** The stored snapshot, or one a backup of an older version (each scenario its own `session`) still holds; null = none. */
  function demoSnapStored() {
    var s = store("sessionStorage", DEMO_SNAP);
    if (s && s.session) return s;
    var legacy = null;
    demoBackupKeys().forEach(function (k) { var b = store("sessionStorage", k); if (!legacy && b && b.session) legacy = { session: b.session, urlStatus: b.urlStatus || null }; });
    return legacy;
  }
  /**
   * The user's own session (every app key + the status-seed backup), taken once before the first tab scenario starts.
   * After a Submit → Connectors hand-over the session holds the Submit seed: the user's own is the Submit snapshot's.
   */
  function demoSnap(params) {
    var s = demoSnapStored();
    if (!s) {
      var sd = store("sessionStorage", SUBMIT_DEMO);
      if (sd && sd.handover && sd.session) {
        try { s = sd.session[DEMO_SNAP] ? JSON.parse(sd.session[DEMO_SNAP]) : null; } catch (e) { s = null; }
        if (!s) {
          s = { session: {}, urlStatus: params ? params.get("status") : null };
          Object.keys(sd.session).forEach(function (k) { if (isAppKey(k) || k === SEED_BACKUP) s.session[k] = sd.session[k]; });
        }
      } else {
        s = { session: {}, urlStatus: params ? params.get("status") : null };
        appKeys().concat(SEED_BACKUP).forEach(function (k) { var v = window.sessionStorage.getItem(k); if (v != null) s.session[k] = v; });
      }
    }
    if (!s.userStatus) s.userStatus = demoUserStatus(s, params);
    store("sessionStorage", DEMO_SNAP, s);
    return s;
  }
  function demoOwn(s, k) { return s.session[k] == null ? null : s.session[k]; }
  /**
   * The status the user has while tab scenarios run (QA 2026-12-29): the one they started from, or the one they picked /
   * reached since (Status pill, Submit, removing an add-on — setStatus). A status a scenario holds (Read-only / Added after
   * submit → Pending Approval, a bank in Action Required → Pending Enrollment Data) ends with that scenario, even while others run.
   */
  function demoUserStatus(s, params) {
    if (s && statusById(s.userStatus)) return s.userStatus;
    var u = s ? s.urlStatus : params ? params.get("status") : null;
    if (statusById(u)) return u;
    var raw = s ? demoOwn(s, KEY.status) : window.sessionStorage.getItem(KEY.status);
    try { raw = raw == null ? null : JSON.parse(raw); } catch (e) { raw = null; }
    return statusById(raw) ? raw : null;
  }
  function demoNoteUserStatus(id) {
    try {
      var s = demoSnapStored();
      if (!s || !demoRunning().length) return;
      s.userStatus = id;
      store("sessionStorage", DEMO_SNAP, s);
    } catch (e) { /* storage off */ }
  }
  // Ending a scenario restores ONLY what it changed (Andrian 2026-12-24 "never lose the user's own entries"): a tab without
  // a scenario holds the user's real data — typed while others ran too — and keeps it on Reset this tab / Reset all tabs /
  // reload. Each scenario's backup holds `own` = the user's values of the resources it writes, taken when it starts:
  //   k:<tab storage key>  l:<tab> left-incomplete mark (se_left_tabs_v1)  m:<add-on> "added after submit" mark
  //   (se_changes_v1)  a:<add-on> (se_addons_v1, only the scenarios that switch one on)  n:<tab> new-section dot.
  // A resource two running scenarios write (Business Plan: Financial late + bplan; merchant mark) goes back when the last
  // of them ends. Shared keys are never restored whole: the user's own add-ons, edit marks, role, members… stay current.
  var DEMO_OWNS = {
    connectors: ["k:connectors"],
    financial: ["a:merchant", "k:financial", "l:financial", "m:merchant"], // per tab (2026-12-24): Business Plan is bplan's
    crossborder: ["a:cross-border", "k:transactional", "k:connectors-fx", "l:transactional", "m:cross-border", "n:connectors"],
    bi: ["k:business-information", "l:business-information"],
    own: ["k:ownership", "l:ownership"],
    cfg: ["k:configuration", "k:configuration-ep", "l:configuration"],
    bplan: ["k:business-plan", "l:business-plan", "m:merchant"],
  };
  // Tab keys that only exist while an add-on is added: restored only if the add-on is still on (the user may have removed it).
  var DEMO_KEY_ADDON = { financial: "merchant", "business-plan": "merchant", transactional: "cross-border", "connectors-fx": "cross-border", "configuration-ep": "supply-chain" };
  var DEMO_BANK_ID = "ba_demo1"; // the bank Configuration Filled adds when Connectors has none (syncTabDemo)
  /** get / set of raw values on sessionStorage (map null) or on a plain { key: raw } record (saveApp). */
  function demoAcc(map) {
    return {
      get: function (k) { return map ? (map[k] == null ? null : map[k]) : window.sessionStorage.getItem(k); },
      set: function (k, v) {
        if (map) { if (v == null) delete map[k]; else map[k] = v; }
        else if (v == null) window.sessionStorage.removeItem(k);
        else window.sessionStorage.setItem(k, v);
      },
    };
  }
  function demoJson(acc, k) { try { return JSON.parse(acc.get(k) || "null"); } catch (e) { return null; } }
  function demoResGet(acc, r) {
    var t = r.charAt(0), n = r.slice(2);
    if (t === "k") return acc.get(storageKey(n));
    if (t === "l") return (demoJson(acc, KEY.left) || {})[n] ? true : null;
    if (t === "a") { var a = demoJson(acc, KEY.addons) || {}; return a[n] == null ? null : a[n]; }
    if (t === "n") { var ns = demoJson(acc, KEY.newsec) || {}; return ns[n] == null ? null : ns[n]; }
    var c = (demoJson(acc, KEY.changes) || {})[state.businessId]; // m
    return c && c !== true && c.addons && c.addons[n] ? true : null;
  }
  function demoResSet(acc, r, v) {
    if (JSON.stringify(demoResGet(acc, r)) === JSON.stringify(v == null ? null : v)) return; // unchanged: no write, no save
    var t = r.charAt(0), n = r.slice(2);
    if (t === "k") { acc.set(storageKey(n), v); return; }
    if (t === "m") {
      var m = demoJson(acc, KEY.changes) || {}, c = m[state.businessId];
      c = c === true ? { edits: true, addons: {} } : { edits: !!(c && c.edits), addons: Object.assign({}, (c && c.addons) || {}) };
      if (v) c.addons[n] = true; else delete c.addons[n];
      if (c.edits || Object.keys(c.addons).length) m[state.businessId] = c; else delete m[state.businessId];
      acc.set(KEY.changes, Object.keys(m).length ? JSON.stringify(m) : null);
      return;
    }
    var key = t === "l" ? KEY.left : t === "a" ? KEY.addons : KEY.newsec;
    var o = demoJson(acc, key) || {};
    if (v == null) delete o[n]; else o[n] = v;
    acc.set(key, Object.keys(o).length || t === "a" ? JSON.stringify(o) : null);
  }
  function demoNoBank(raw) {
    var c = null;
    try { c = JSON.parse(raw || "null"); } catch (e) { return raw; }
    if (!c || !(c.banks || []).some(function (b) { return b.id === DEMO_BANK_ID; })) return raw;
    c.banks = c.banks.filter(function (b) { return b.id !== DEMO_BANK_ID; });
    return JSON.stringify(c);
  }
  /** The backup of scenario p with its `own` values (taken now from the session, once; an older backup: the snapshot's). */
  function demoOwnCapture(p) {
    var bk = DEMO_BACKUP_OF[p], b = store("sessionStorage", bk);
    if (b && b.own) return b;
    var s = demoSnapStored();
    var acc = b && s ? demoAcc(Object.assign({}, s.session)) : demoAcc(null);
    var own = {};
    DEMO_OWNS[p].forEach(function (r) {
      var v = demoResGet(acc, r);
      // Already written by another running scenario: the user's value is the one in that scenario's backup.
      if (!b) Object.keys(DEMO_BACKUP_OF).forEach(function (q) {
        var qb = q !== p ? store("sessionStorage", DEMO_BACKUP_OF[q]) : null;
        if (qb && qb.own && r in qb.own) v = qb.own[r];
      });
      own[r] = v == null ? null : v;
    });
    var cfgB = p === "connectors" ? store("sessionStorage", CFG_BACKUP) : null;
    if (cfgB && cfgB.demoBank) own["k:connectors"] = demoNoBank(own["k:connectors"]);
    b = Object.assign(b || {}, { own: own });
    store("sessionStorage", bk, b);
    return b;
  }
  /**
   * Puts back, on acc, the resources the `ended` scenarios changed that none of `keep` still writes. Add-ons first: a tab
   * key of an add-on that is off by then is dropped (removed while the scenario ran = the user's choice).
   */
  function demoEndOn(acc, ended, keep) {
    var held = {}, res = {}, bank = false;
    keep.forEach(function (q) { DEMO_OWNS[q].forEach(function (r) { held[r] = true; }); });
    var s = demoSnapStored();
    ended.forEach(function (p) {
      var b = store("sessionStorage", DEMO_BACKUP_OF[p]);
      if (b && b.demoBank) bank = true;
      var own = b && b.own;
      var snapAcc = s ? demoAcc(Object.assign({}, s.session)) : null; // older backup without `own`: the snapshot's values
      DEMO_OWNS[p].forEach(function (r) {
        if (held[r] || r in res) return;
        if (b && b.wrote && /^[kln]:/.test(r) && !b.wrote[r]) return; // never changed by this scenario: the user's current value stays
        res[r] = own && r in own ? own[r] : snapAcc ? demoResGet(snapAcc, r) : undefined;
      });
    });
    var order = Object.keys(res).filter(function (r) { return res[r] !== undefined; });
    order.sort(function (x, y) { return (x.charAt(0) === "a" ? 0 : 1) - (y.charAt(0) === "a" ? 0 : 1); });
    var addons = null;
    order.forEach(function (r) {
      var n = r.slice(2);
      if (r.charAt(0) === "k" && DEMO_KEY_ADDON[n]) {
        addons = addons || demoJson(acc, KEY.addons) || {};
        if (!addons[DEMO_KEY_ADDON[n]]) { acc.set(storageKey(n), null); return; }
      }
      if (r.charAt(0) === "a" && res[r]) return; // add-on: only the one a scenario switched on goes off; the user's choice stays
      demoResSet(acc, r, res[r]);
    });
    if (bank && !held["k:connectors"]) {
      var ck = storageKey("connectors"), raw = acc.get(ck), nb = demoNoBank(raw);
      if (nb !== raw) acc.set(ck, nb);
    }
  }
  /** Running tab scenarios = the ones with a backup. */
  function demoRunning() {
    return Object.keys(DEMO_BACKUP_OF).filter(function (p) { return !!window.sessionStorage.getItem(DEMO_BACKUP_OF[p]); });
  }
  /**
   * Ends tab scenarios: `ended` (default: all running) give back what they changed; the user's other data stays as it is
   * now. The last one ended also puts back the status (and status-seed backup) the scenarios started from.
   */
  function restoreDemoSnap(ended) {
    var running = demoRunning();
    ended = ended || running;
    var keep = running.filter(function (p) { return ended.indexOf(p) === -1; });
    var s = demoSnapStored();
    if (!ended.length && !s) return false;
    // Tab presets keep the status now (2026-12-24), so a Status pill seed made while they run stays until here: the last one
    // ending undoes it first (pre-seed values on the None tabs and in the scenarios' own), then each scenario gives back its own.
    if (!keep.length) dropSeedBackup();
    demoEndOn(demoAcc(null), ended, keep);
    ended.forEach(function (p) { window.sessionStorage.removeItem(DEMO_BACKUP_OF[p]); });
    if (!keep.length) {
      if (s) {
        [KEY.status, SEED_BACKUP].forEach(function (k) { demoAcc(null).set(k, s.session[k] == null ? null : s.session[k]); });
      }
      dropTabDemoBackups();
    }
    return true;
  }
  /**
   * A tab scenario drops the status-seed backup (its presets run in their own status; init then skips seedForStatus). A seed
   * older than the scenarios is in their snapshot (restored when the last one ends). A seed made while scenarios ran (the
   * Status pill) is undone now for the tabs without a scenario — their seeded values were never the user's — and the
   * running scenarios' own values go back to the pre-seed ones.
   */
  function dropSeedBackup() {
    var b = store("sessionStorage", SEED_BACKUP);
    window.sessionStorage.removeItem(SEED_BACKUP);
    var s = demoSnapStored();
    if (!b || !s || s.session[SEED_BACKUP] != null) return;
    var held = {};
    demoRunning().forEach(function (p) {
      var pb = store("sessionStorage", DEMO_BACKUP_OF[p]);
      DEMO_OWNS[p].forEach(function (r) { if (r.charAt(0) === "k") held[storageKey(r.slice(2))] = true; });
      if (pb && pb.own) {
        Object.keys(pb.own).forEach(function (r) { if (r.charAt(0) === "k") pb.own[r] = b[storageKey(r.slice(2))] == null ? null : b[storageKey(r.slice(2))]; });
        store("sessionStorage", DEMO_BACKUP_OF[p], pb);
      }
    });
    tabStorageKeys().concat(Object.keys(b)).forEach(function (k) {
      if (held[k]) return;
      if (b[k] == null) window.sessionStorage.removeItem(k); else window.sessionStorage.setItem(k, b[k]);
    });
  }
  /** saveApp while tab scenarios run: the record with every running scenario's changes taken out (the user's own data). */
  function demoUserRecord(rec) {
    var running = demoRunning();
    if (!running.length) return rec;
    var acc = demoAcc(rec);
    demoEndOn(acc, running, []);
    var s = demoSnapStored();
    if (s) [KEY.status, SEED_BACKUP].forEach(function (k) { acc.set(k, s.session[k] == null ? null : s.session[k]); });
    return rec;
  }
  /** "Left incomplete" marks of a running scenario: edit the current ones (other scenarios' marks stay). */
  function demoLeft(s, edit) {
    var left = store("sessionStorage", KEY.left) || {};
    edit(left);
    if (Object.keys(left).length || s.session[KEY.left] != null) store("sessionStorage", KEY.left, left);
    else window.sessionStorage.removeItem(KEY.left);
  }
  /** Which tab scenarios this URL runs ({ param: true }); none while a Submit scenario runs (it seeds everything itself). */
  function tabDemosOn(params) {
    var on = {};
    if (submitDemoSpec(params)) return on;
    ["connectors", "financial", "crossborder"].forEach(function (p) { if (params.has(p)) on[p] = true; });
    if (params.has("bi") && biSpecOf(params.get("bi"))) on.bi = true;
    if (params.has("own") && /^[a-z0-9]+(\.[a-z0-9]+){0,5}$/.test(params.get("own") || "")) on.own = true;
    Object.keys(TAB_DEMOS).forEach(function (p) {
      var d = TAB_DEMOS[p];
      var re = new RegExp("^[a-z-]+(\\.[a-z-]+){0," + (d.parts - 1) + "}$");
      var addonOn = !d.addon || !!(store("sessionStorage", KEY.addons) || {})[d.addon] || (d.addon === "merchant" && on.financial);
      if (params.has(p) && re.test(params.get(p) || "") && addonOn) on[p] = true;
    });
    return on;
  }
  /** Any scenario in the URL (tab or Submit): "Reset all tabs" is enabled. */
  function demoAnyRunning() {
    var q = new URLSearchParams(window.location.search);
    return !!submitDemoSpec(q) || DEMO_URL_KEYS.some(function (k) { return q.has(k); });
  }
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

  // A status seed under a running Connectors / Financial scenario: its own value (`own`, see DEMO_OWNS) follows the seed.
  function seedOwnMirror(map, val) {
    Object.keys(map).forEach(function (p) {
      var b = store("sessionStorage", DEMO_BACKUP_OF[p]);
      if (!map[p][0] || !b || !b.own) return;
      map[p].slice(1).forEach(function (k) { b.own["k:" + k.slice(7)] = val(k); }); // "se_tab_<tab>" → k:<tab>
      store("sessionStorage", DEMO_BACKUP_OF[p], b);
    });
  }

  /** Writes (or restores) the tab storage for a status. Returns true when it changed anything. */
  function seedForStatus(id) {
    var backup = store("sessionStorage", SEED_BACKUP);
    var connKey = storageKey("connectors");
    var cb = store("sessionStorage", CONN_BACKUP); // Connectors demo active: its backup holds the value without the demo
    var finKey = storageKey("financial");
    var fb = store("sessionStorage", FIN_BACKUP); // Financial demo active: same, for the Financial tab
    var xb = store("sessionStorage", CB_BACKUP); // Cross-Border demo active: same, for Transactional + FX provider
    var txKey = storageKey("transactional");
    var fxKey = storageKey("connectors-fx");
    // Really submitted (Submit → Confirm, KEY.submitted): the tabs hold the user's own complete data — never seed over it.
    if (!COMPLETE_STATUSES[id]) window.sessionStorage.removeItem(KEY.submitted);
    else if (store("sessionStorage", KEY.submitted)) return false;
    if (COMPLETE_STATUSES[id]) {
      if (backup) return false;
      var snap = {};
      tabStorageKeys().forEach(function (k) { snap[k] = window.sessionStorage.getItem(k); });
      if (cb) snap[connKey] = cb.raw; // the user's own Connectors, not the demo state on screen
      if (fb) { if (fb.fin == null) delete snap[finKey]; else snap[finKey] = fb.fin; }
      if (xb) {
        if (xb.tx == null) delete snap[txKey]; else snap[txKey] = xb.tx;
        if (xb.fx == null) delete snap[fxKey]; else snap[fxKey] = xb.fx;
      }
      // Every running tab scenario: the user's own value, not its preset (DEMO_OWNS; Configuration, Ownership, BI… too).
      demoRunning().forEach(function (p) {
        var pb = store("sessionStorage", DEMO_BACKUP_OF[p]);
        if (pb && pb.own) Object.keys(pb.own).forEach(function (r) {
          if (r.charAt(0) !== "k") return;
          var k = storageKey(r.slice(2));
          if (pb.own[r] == null) delete snap[k]; else snap[k] = pb.own[r];
        });
      });
      store("sessionStorage", SEED_BACKUP, snap);
      seedCompleteApplication();
      if (cb) store("sessionStorage", CONN_BACKUP, Object.assign({}, cb, { raw: window.sessionStorage.getItem(connKey) }));
      if (fb) store("sessionStorage", FIN_BACKUP, Object.assign({}, fb, { fin: window.sessionStorage.getItem(finKey) }));
      if (xb) store("sessionStorage", CB_BACKUP, Object.assign({}, xb, { tx: window.sessionStorage.getItem(txKey), fx: window.sessionStorage.getItem(fxKey) }));
      seedOwnMirror({ connectors: [cb, connKey], financial: [fb, finKey], crossborder: [xb, txKey, fxKey] }, function (k) { return window.sessionStorage.getItem(k); });
      return true;
    }
    if (!backup) return false;
    if (cb) store("sessionStorage", CONN_BACKUP, Object.assign({}, cb, { raw: backup[connKey] == null ? null : backup[connKey] }));
    if (fb) store("sessionStorage", FIN_BACKUP, Object.assign({}, fb, { fin: backup[finKey] == null ? null : backup[finKey] }));
    if (xb) store("sessionStorage", CB_BACKUP, Object.assign({}, xb, { tx: backup[txKey] == null ? null : backup[txKey], fx: backup[fxKey] == null ? null : backup[fxKey] }));
    seedOwnMirror({ connectors: [cb, connKey], financial: [fb, finKey], crossborder: [xb, txKey, fxKey] }, function (k) { return backup[k] == null ? null : backup[k]; });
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
  var APP_EXTRA_KEYS = [KEY.status, KEY.addons, KEY.role, KEY.left, KEY.submitted, KEY.changes, KEY.newsec, KEY.newtabs, "se_submission_v1"];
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
      appKeys().concat(SEED_BACKUP).forEach(function (k) { var v = window.sessionStorage.getItem(k); if (v != null) rec[k] = v; });
      // Tab scenarios running: saving goes on (a tab without a scenario is the user's real data, Andrian 2026-12-24) with
      // each scenario's changes taken out — the record holds the user's own values only.
      demoUserRecord(rec);
      var backup = null;
      try { backup = JSON.parse(rec[SEED_BACKUP] || "null"); } catch (e) { backup = null; }
      delete rec[SEED_BACKUP];
      if (backup) {
        // Demo-seeded status: save the user's own tab values (the backup) and the last real status, not the demo ones.
        Object.keys(rec).forEach(function (k) { if (k.indexOf("se_tab_") === 0) delete rec[k]; });
        Object.keys(backup).forEach(function (k) { if (backup[k] != null) rec[k] = backup[k]; });
        if (prev[KEY.status]) rec[KEY.status] = prev[KEY.status];
        else delete rec[KEY.status];
      }
      // Same values as saved: leave se_app_v1 untouched (sessionStorage key order varies between loads, a rewrite would
      // only reorder the record — e.g. after a Submit → Connectors hand-over, "My data" must give the same bytes back).
      var pk = Object.keys(prev), rk = Object.keys(rec);
      if (pk.length === rk.length && rk.every(function (k) { return prev[k] === rec[k]; })) return;
      all[owner.email] = all[owner.email] || {};
      var sorted = {}; // stable key order: a record rewritten while scenarios ran gives the same bytes back (2026-12-24)
      rk.sort().forEach(function (k) { sorted[k] = rec[k]; });
      all[owner.email][owner.business] = sorted;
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
        if (owner) { window.sessionStorage.removeItem(APP_OWNER); dropTabDemoBackups(); clearAppKeys(); }
        return;
      }
      // Saving pauses only for the Submit scenario (it seeds every tab) and a bare ?fx=; tab scenarios keep saving the
      // user's own data (saveApp → demoUserRecord), so a None tab's entries reach the saved copy while they run.
      var demo = (params.has("fx") && !params.has("crossborder")) || !!submitDemoSpec(params);
      var wasPaused = !!window.sessionStorage.getItem(APP_PAUSED);
      var mine = owner && owner.email === email && owner.business === businessId;
      // Back to "My data" from a tab demo (Connectors / Financial / Cross-Border / BI / Ownership) of this same owner: its
      // whole-session snapshot puts the session back byte for byte (status-seed backup + seeded tabs included). Loading the
      // saved copy instead lost SEED_BACKUP, so ?status=pending-approval re-seeded the tabs (bug 2026-12-08). Saving was
      // paused during the demo, so the saved copy still equals that snapshot's own data.
      // One snapshot for every stacked tab scenario (DEMO_SNAP, restored in init).
      var tabSnap = mine && wasPaused && !demo && !!demoSnapStored();
      if (!mine || (wasPaused && !demo && !tabSnap)) {
        if (!owner && !wasPaused && !savedRecord(email, businessId) && appKeys().length) {
          store("sessionStorage", APP_OWNER, { email: email, business: businessId }); // first save: adopt what this tab has
        } else {
          loadApp(email, businessId);
          dropTabDemoBackups(); // the saved copy is the real one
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
      var cb0 = store("sessionStorage", CONN_BACKUP);
      if (cb0 && "raw" in cb0) return;
      // raw = the user's own Connectors (seedForStatus); urlStatus = the ?status= the scenarios started from (a bank in
      // Action Required rewrites it, syncConnectorsAlert; Reset all tabs puts it back). Ending: init → restoreDemoSnap.
      var s = demoSnap(params);
      store("sessionStorage", CONN_BACKUP, Object.assign(cb0 || {}, { raw: cb0 && cb0.own ? cb0.own["k:connectors"] : demoOwn(s, storageKey("connectors")), urlStatus: s.urlStatus }));
    } catch (e) { /* storage off */ }
  }

  /**
   * Financial demo panel (Andrian 2026-12-07, same pattern as Connectors). ?financial=<key>: keep the user's own Financial
   * value, add-ons and "left incomplete" marks in FIN_BACKUP (once); the Financial tab needs the Merchant Services add-on,
   * so it is switched on for the demo. merchant-services.js seeds the preset on every load with the param (applyScenario).
   * Back to "My data" (no param): signed in, syncSaved already reloaded the saved copy (and dropped the backup); session
   * only, put the backup back exactly. Runs before seedForStatus and before init reads the add-ons.
   */
  // Tab presets keep the application status (Andrian 2026-12-24: "fill Financial" must not move it): only the Added after submit
  // (Pending Approval) and read-only presets set one; leaving them puts back the status from before (bk.preStatus, raw).
  function demoStatusHold(bk, st) {
    if (st) {
      if (!("preStatus" in bk)) bk.preStatus = window.sessionStorage.getItem(KEY.status);
      window.sessionStorage.setItem(KEY.status, JSON.stringify(st));
      return;
    }
    if (!("preStatus" in bk)) return;
    if (bk.preStatus == null) window.sessionStorage.removeItem(KEY.status);
    else window.sessionStorage.setItem(KEY.status, bk.preStatus);
    delete bk.preStatus;
  }
  var demoTabsOn = false; // a Financial / Transactional / Business Plan preset runs (init: no status seed over it)
  var finDemoStatus = null; // status a Financial preset runs in (wins over ?status=, e.g. the one Sign in puts in the URL)
  function syncFinancialDemo(params) {
    try {
      var keys = { fin: storageKey("financial"), bp: storageKey("business-plan"), addons: KEY.addons, left: KEY.left, status: KEY.status, changes: KEY.changes };
      var fb = store("sessionStorage", FIN_BACKUP);
      var put = function (n, v) { if (v == null) window.sessionStorage.removeItem(keys[n]); else window.sessionStorage.setItem(keys[n], v); };
      // The whole application as the user had it is the shared snapshot (DEMO_SNAP, "My data" byte for byte even after a
      // preset changed the status); fin / bp / left = the user's own values the presets start from. Ending: restoreDemoSnap.
      var s = demoSnap(params);
      if (!fb || !("fin" in fb)) {
        fb = fb || {};
        Object.keys(keys).forEach(function (n) { fb[n] = demoOwn(s, keys[n]); });
        if (fb.own) { fb.fin = fb.own["k:financial"]; fb.bp = fb.own["k:business-plan"]; }
      }
      // Every preset runs in the status its Figma frames show (Andrian 2026-12-07): the form presets in Pending Enrollment
      // Data (editable, whatever the user's own status), the "Added after submit" presets (?financial=late | late-left) in
      // the real late add-on state — Pending Approval + Merchant Services in the se_changes_v1 add-on mark (newTab → sonar
      // dot on Financial and Business Plan), late-left also the leftTabs mark on Financial ("!").
      // Per tab (Andrian 2026-12-24): the late presets change only Financial (Business Plan has its own late group).
      var late = /^added(-left|-ready)?$/.test(params.get("financial") || "");
      fb.late = late;
      var addons = store("sessionStorage", KEY.addons) || {};
      if (!addons.merchant) { addons.merchant = true; store("sessionStorage", KEY.addons, addons); }
      // Form / Processor / Answers / Terms presets keep the status (2026-12-24); Added after submit runs in Pending Approval.
      finDemoStatus = late ? "pending-approval" : null;
      demoStatusHold(fb, finDemoStatus);
      store("sessionStorage", FIN_BACKUP, fb);
      demoTabsOn = true;
      // Only Financial, the status and the marks change: the other tabs keep what they show.
      // Not late: drop the demo-status seed backup, so Pending Enrollment Data doesn't put older tab data back (the
      // snapshot still holds it for "My data"); init then skips seedForStatus while a preset runs.
      demoAddonMark("merchant", late);
      var fk = params.get("financial");
      demoLeft(s, function (left) {
        if (late) delete left.financial;
        // Left incomplete ("!" + errors); added-ready: visited and complete → green check, not the dot.
        if (fk === "added-left" || fk === "missing" || fk === "added-ready") left.financial = true;
      });
    } catch (e) { /* storage off */ }
  }

  /**
   * Cross-Border demo panel (Andrian 2026-12-08, the Financial pattern exactly). ?crossborder=<key>: keep the whole
   * application as the user had it in CB_BACKUP (once); the Transactional tab and the FX provider need the Cross-Border
   * add-on, so it is switched on for the demo. cross-border.js writes the preset on every load with the param
   * (applyScenario). Form + FX presets run in Pending Enrollment Data (editable, whatever the user's own status, ?status=
   * in the URL included); the "Added after submit" presets (late | late-left | late-ready) in the real late add-on state:
   * Pending Approval + Cross-Border in the se_changes_v1 add-on mark (sonar dot on Transactional), late-left / late-ready
   * also the leftTabs mark ("!" while incomplete). Back to "My data" (no param): signed in, syncSaved already reloaded the
   * saved copy (and dropped the backup); session only, the snapshot goes back byte for byte.
   */
  var cbDemoStatus = null; // status a Cross-Border preset runs in (wins over ?status=)

  /**
   * Business Information scenario (Andrian 2026-12-08, the Financial pattern): ?bi=<form>.<uploads> (business-information.js
   * writes the preset over the current business's model on every load with the param). The whole application as the user
   * had it goes into BI_BACKUP (once); presets run in Pending Enrollment Data (editable, signed in too); "missing" also sets
   * the leftTabs mark (amber "!", like the Financial missing preset). Back to "My data" (no param): signed in, syncSaved
   * already reloaded the saved copy; session only, the snapshot goes back byte for byte.
   */
  var biDemoStatus = null;
  // Tabs a demo preset makes "missing" while it runs in a read-only status (?bi=missing.*&biview=ro): tabState keeps their
  // amber "!" there (Andrian 2026-12-08). Demo only — a real submitted application never sets it. Financial / Transactional
  // "missing" presets run editable (late-left is a new tab: "!" already), so only Business Information uses it today.
  var demoLeftRo = {};
  var BI_FORMS = ["empty", "partial", "missing", "complete"];
  // Before business-information.js has loaded only the Form part matters here (the second part — Country — is that
  // script's: demo.spec / scenarios); "<form>.<other>", one part alone, lower-case words only.
  function biSpecOf(key) {
    var parts = String(key || "").split(".");
    if (!parts[0] || parts.length > 4 || parts.some(function (x) { return !/^[a-z]+$/.test(x); })) return null;
    var form = parts.filter(function (x) { return BI_FORMS.indexOf(x) !== -1; })[0];
    return { form: form || "partial", other: parts.filter(function (x) { return x !== form; })[0] || "" };
  }
  function syncBusinessInfoDemo(params) {
    try {
      var sp = biSpecOf(params.get("bi"));
      var s = demoSnap(params);
      if (!store("sessionStorage", BI_BACKUP)) store("sessionStorage", BI_BACKUP, { left: demoOwn(s, KEY.left) });
      // &biview=ro: the tab as after submit (Pending Approval → read-only, "Update My Details"); every other preset keeps the
      // status (Andrian 2026-12-24, was Pending Enrollment Data), leaving Read-only puts back the one from before.
      biDemoStatus = params.get("biview") === "ro" ? "pending-approval" : null;
      var bib = store("sessionStorage", BI_BACKUP);
      demoStatusHold(bib, biDemoStatus);
      store("sessionStorage", BI_BACKUP, bib);
      if (biDemoStatus) dropSeedBackup(); // init skips seedForStatus while a preset runs (the snapshot holds it)
      demoTabsOn = true;
      if (sp.form === "missing" && biDemoStatus === "pending-approval") demoLeftRo["business-information"] = true;
      demoLeft(s, function (left) {
        delete left["business-information"];
        if (sp.form === "missing") left["business-information"] = true;
      });
    } catch (e) { /* storage off */ }
  }

  /**
   * Ownership scenario (Andrian 2026-12-08, the Business Information pattern): ?own=<owners>.<type>.<share>.<total>.<country>.<doc> (ownership.js
   * writes the preset over se_tab_ownership on every load with the param). The whole application as the user had it goes
   * into OWN_BACKUP (once); presets run in Pending Enrollment Data, &ownview=ro in Pending Approval (read-only, "Update My
   * Details"); "missing" also sets the leftTabs mark (amber "!"). Back to "My data" (no param): signed in, syncSaved already
   * reloaded the saved copy; session only, the snapshot goes back byte for byte.
   */
  var ownDemoStatus = null;
  function syncOwnershipDemo(params) {
    try {
      var ok = params.get("own") || "";
      var s = demoSnap(params);
      if (!store("sessionStorage", OWN_BACKUP)) store("sessionStorage", OWN_BACKUP, { left: demoOwn(s, KEY.left) });
      // View Read-only: Pending Approval while it runs; every other preset keeps the status (Andrian 2026-12-24).
      ownDemoStatus = ownView() ? "pending-approval" : null; // Over 100%: edit only
      var obk = store("sessionStorage", OWN_BACKUP);
      demoStatusHold(obk, ownDemoStatus);
      store("sessionStorage", OWN_BACKUP, obk);
      if (ownDemoStatus) dropSeedBackup(); // init skips seedForStatus while a preset runs (the snapshot holds it)
      demoTabsOn = true;
      var missing = ok.split(".").indexOf("missing") !== -1 && !/(^|\.)(none|empty)(\.|$)/.test(ok); // the open owner's errors
      if (missing && ownDemoStatus === "pending-approval") demoLeftRo.ownership = true;
      demoLeft(s, function (left) {
        delete left.ownership;
        if (missing) left.ownership = true;
      });
    } catch (e) { /* storage off */ }
  }

  /**
   * Configuration (?cfg=<form>.<check>.<view>) and Business Plan (?bplan=<file>.<creator>.<check>.<view>) scenarios
   * (2026-12-15, the Ownership pattern; presets written by configuration.js / merchant-services.js on load). The whole
   * application as the user had it goes into the tab's backup (once); presets run in Pending Enrollment Data, a read-only
   * one in Pending Approval; Errors on an incomplete tab also set the leftTabs mark (amber "!"). Back to "My data" (no
   * param): signed in, syncSaved already reloaded the saved copy; session only, the snapshot goes back byte for byte.
   */
  var TAB_DEMOS = {
    cfg: { tab: "configuration", backup: CFG_BACKUP, parts: 4 }, // <form>[.ep-<state>].<check>.<view>
    bplan: { tab: "business-plan", backup: BPLAN_BACKUP, parts: 5, addon: "merchant" }, // + optional late-<new|left|filled>
  };
  var tabDemoStatus = null;
  // The coercion of the tab scripts' spec() (they may not have booted yet): read-only only for a complete, closed state.
  function tabDemoRo(param, parts) {
    if (parts.indexOf("ro") === -1) return false;
    if (param === "cfg") return parts.indexOf("filled") !== -1 && parts.indexOf("errors") === -1 && parts.indexOf("ep-empty") === -1;
    return parts.indexOf("attached") !== -1 && parts.indexOf("progress") === -1 && parts.indexOf("done") === -1;
  }
  function syncTabDemo(param, params) {
    var d = TAB_DEMOS[param];
    try {
      var val = params.get(param) || "";
      var s = demoSnap(params);
      if (!store("sessionStorage", d.backup)) store("sessionStorage", d.backup, { left: demoOwn(s, KEY.left) });
      var parts = val.split(".");
      var ro = tabDemoRo(param, parts);
      var bpLate0 = param === "bplan" && /(^|\.)late-(new|left|filled)(\.|$)/.test(val);
      if (param === "bplan") {
        // Business Plan presets keep the status (2026-12-24); Read-only / Added after submit run in Pending Approval.
        var bb = store("sessionStorage", d.backup) || {};
        demoStatusHold(bb, ro || bpLate0 ? "pending-approval" : null);
        store("sessionStorage", d.backup, bb);
        if (ro || bpLate0) tabDemoStatus = "pending-approval";
        demoTabsOn = true;
      } else {
        // Configuration: View Read-only holds Pending Approval; every other preset keeps the status (Andrian 2026-12-24).
        var cb2 = store("sessionStorage", d.backup) || {};
        demoStatusHold(cb2, ro ? "pending-approval" : null);
        store("sessionStorage", d.backup, cb2);
        if (ro) { tabDemoStatus = tabDemoStatus || "pending-approval"; dropSeedBackup(); }
        demoTabsOn = true;
      }
      var missing = parts.indexOf("errors") !== -1 && parts.indexOf(param === "cfg" ? "filled" : "attached") === -1;
      demoLeft(s, function (left) {
        delete left[d.tab];
        if (missing) left[d.tab] = true;
      });
      // Business Plan read-only: as submitted with the application (a Merchant Services added after submit stays editable).
      // A running "Added after submit" Financial preset keeps the mark (Andrian 2026-12-24 bug: Financial lost its dot).
      // Business Plan "Added after submit" (late-*): Pending Approval + the Merchant Services mark, left mark for Incomplete / Filled.
      var bpLate = param === "bplan" && (val.match(/(^|\.)late-(new|left|filled)(\.|$)/) || [])[2];
      if (bpLate) {
        demoAddonMark("merchant", true);
        demoLeft(s, function (left) { delete left["business-plan"]; if (bpLate !== "new") left["business-plan"] = true; });
      }
      if (d.addon && ro && !bpLate && !(d.addon === "merchant" && /^added(-left|-ready)?$/.test(params.get("financial") || ""))) demoAddonMark(d.addon, false);
      // Configuration Filled picks the first Connectors bank: none → the demo bank of the complete-application seed.
      if (param === "cfg" && parts.indexOf("filled") !== -1) {
        var ck = storageKey("connectors"), conn = store("sessionStorage", ck) || { source: null, view: "choices", erp: null, api: null, banks: [] };
        if (!(conn.banks || []).length) {
          conn.banks = [{ id: "ba_demo1", bankId: "bofa", name: "Pacific Coast Bank Checking", holder: ((state.data.businesses || [])[0] || {}).legalName || "", address: "", country: "United States", state: "OR", zip: "97209", type: "checking", routing: "021000021", account: "000123454821", companyId: "", status: "connected" }];
          store("sessionStorage", ck, conn);
          var cb0 = store("sessionStorage", CFG_BACKUP) || {};
          if (!cb0.demoBank) { cb0.demoBank = true; store("sessionStorage", CFG_BACKUP, cb0); } // ending Configuration takes it out again
        }
      }
    } catch (e) { /* storage off */ }
  }

  // A tab demo's "added after submit" mark (Andrian 2026-12-08 bug: a late preset over the user's own Merchant Services /
  // Cross-Border left the new tabs read-only with a spinner): start from the current se_changes_v1 (init puts the user's own
  // back on every load, other running scenarios then add theirs) and set / clear only this add-on.
  function demoAddonMark(addon, late) {
    var m = store("sessionStorage", KEY.changes) || {}; // the user's own (init resets it to the snapshot's) + other scenarios' marks
    var r = m[state.businessId];
    r = r === true ? { edits: true, addons: {} } : { edits: !!(r && r.edits), addons: Object.assign({}, (r && r.addons) || {}) };
    if (late) r.addons[addon] = true; else delete r.addons[addon];
    if (r.edits || Object.keys(r.addons).length) m[state.businessId] = r; else delete m[state.businessId];
    if (Object.keys(m).length) store("sessionStorage", KEY.changes, m);
    else window.sessionStorage.removeItem(KEY.changes);
  }
  // A running "Added after submit" preset (?financial= / ?crossborder= late*) keeps its add-on mark when the demo Status pill
  // changes the status (Andrian 2026-12-24: status → Pending Enrollment Data cleared se_changes_v1 and the new tabs lost the dot).
  function keepLateDemoMarks() {
    var q = new URLSearchParams(window.location.search), re = /^late(-left|-ready)?$/;
    if (/^added(-left|-ready)?$/.test(q.get("financial") || "") || /(^|\.)late-(new|left|filled)(\.|$)/.test(q.get("bplan") || "")) demoAddonMark("merchant", true);
    if (re.test(q.get("crossborder") || "")) demoAddonMark("cross-border", true);
  }
  function syncCrossBorderDemo(params) {
    try {
      var keys = { tx: storageKey("transactional"), fx: storageKey("connectors-fx"), addons: KEY.addons, left: KEY.left, status: KEY.status, changes: KEY.changes };
      var s = demoSnap(params);
      var xb = store("sessionStorage", CB_BACKUP);
      if (!xb || !("tx" in xb)) {
        xb = xb || {};
        Object.keys(keys).forEach(function (n) { xb[n] = demoOwn(s, keys[n]); });
        if (xb.own) { xb.tx = xb.own["k:transactional"]; xb.fx = xb.own["k:connectors-fx"]; }
      }
      var ck = params.get("crossborder") || "";
      var late = /^late(-left|-ready)?$/.test(ck);
      var isFx = /^fx-/.test(ck);
      xb.late = late;
      // Per tab (Andrian 2026-12-24): Transactional presets write only Transactional, FX presets only the FX provider
      // (Connectors). `wrote` = what this scenario really changed, so ending it gives back only that (demoEndOn).
      xb.wrote = xb.wrote || {};
      (isFx ? ["k:connectors-fx", "n:connectors"] : ["k:transactional", "l:transactional"].concat(late ? ["n:connectors"] : [])).forEach(function (r) { xb.wrote[r] = true; });
      store("sessionStorage", CB_BACKUP, xb);
      var addons = store("sessionStorage", KEY.addons) || {};
      if (!addons["cross-border"]) { addons["cross-border"] = true; store("sessionStorage", KEY.addons, addons); }
      // Transactional / FX presets keep the status (2026-12-24); Added after submit runs in Pending Approval.
      cbDemoStatus = late ? "pending-approval" : null;
      demoStatusHold(xb, cbDemoStatus);
      store("sessionStorage", CB_BACKUP, xb);
      demoTabsOn = true;
      // Only Transactional + FX, the status and the marks change; not late: drop the status-seed backup (the snapshot
      // holds it) — init skips seedForStatus while a preset runs.
      if (!late) dropSeedBackup();
      demoAddonMark("cross-border", late);
      if (!isFx) demoLeft(s, function (left) {
        delete left.transactional;
        if (ck === "late-left" || ck === "late-ready") left.transactional = true;
      });
      // The empty presets' value as cross-border.js writes it, before the shell notes what the tab held on entry (an
      // untouched new tab keeps its dot when left).
      if (/^(late|empty|missing)$/.test(ck)) window.sessionStorage.setItem(keys.tx, "{}");
      // Connectors "FX provider" new-section dot: late presets and the FX presets before a choice (Andrian 2026-12-08).
      // Transactional form presets leave it as the user has it (per tab).
      var ns = store("sessionStorage", KEY.newsec) || {};
      if (late || /^fx-(none|menu|existing|new)$/.test(ck)) ns.connectors = "new"; else if (isFx) delete ns.connectors;
      if (Object.keys(ns).length) store("sessionStorage", KEY.newsec, ns);
      else window.sessionStorage.removeItem(KEY.newsec);
    } catch (e) { /* storage off */ }
  }

  /**
   * Tab scenarios, every load (init, before the status is read): they stack (Cristian 2026-12-24) — every param in the URL
   * runs, each over the tab(s) it owns, on one snapshot of the user's own session (DEMO_SNAP). A scenario whose param left
   * the URL (an old link, a hand-edited address) or no param at all (Reset all tabs): the snapshot goes back byte for byte and
   * the ones still in the URL apply again over it. While a Submit scenario runs they wait (its snapshot holds them).
   */
  function syncTabDemos(params) {
    if (submitDemoSpec(params)) return;
    var on = tabDemosOn(params);
    var any = Object.keys(on).length > 0;
    var ended = demoRunning().filter(function (p) { return !on[p]; });
    try {
      if (!any) { if (ended.length || demoSnapStored()) restoreDemoSnap(); else dropTabDemoBackups(); window.sessionStorage.removeItem(DEMO_LAST); return; }
      // Ended ones give back only what they changed (the user's other entries stay); the rest apply again below.
      if (ended.length) restoreDemoSnap(ended);
      demoSnap(params);
      var runs = Object.keys(on).filter(function (p) { return DEMO_OWNS[p]; });
      runs.forEach(demoOwnCapture); // all before any scenario writes (two starting together share the user's values)
      // Marks start from the user's own on every load (each scenario then sets its tab's): only the marks they write.
      runs.forEach(function (p) {
        var own = store("sessionStorage", DEMO_BACKUP_OF[p]).own;
        DEMO_OWNS[p].forEach(function (r) { if (/^[lmn]:/.test(r)) demoResSet(demoAcc(null), r, own[r]); });
      });
    } catch (e) { /* storage off */ }
    if (on.connectors) syncConnectorsDemo(params);
    if (on.financial) syncFinancialDemo(params);
    if (on.crossborder) syncCrossBorderDemo(params);
    if (on.bi) syncBusinessInfoDemo(params);
    if (on.own) syncOwnershipDemo(params);
    if (on.cfg) syncTabDemo("cfg", params);
    if (on.bplan) syncTabDemo("bplan", params);
  }
  /** The status the running scenarios need: the last picked one's, else the first in tab order; null = none runs. */
  function demoStatusOf(params) {
    var by = { financial: finDemoStatus, crossborder: cbDemoStatus, bi: biDemoStatus, own: ownDemoStatus, cfg: tabDemoStatus, bplan: tabDemoStatus };
    var last = null;
    try { last = window.sessionStorage.getItem(DEMO_LAST); } catch (e) { /* storage off */ }
    if (last && by[last] && params.has(last)) return by[last];
    return biDemoStatus || ownDemoStatus || tabDemoStatus || finDemoStatus || cbDemoStatus || null;
  }
  /** Notes the scenario picked last (scenario panels, before their reload). */
  function demoNoteLast(param) {
    try { window.sessionStorage.setItem(DEMO_LAST, param); } catch (e) { /* private mode */ }
  }

  /**
   * Submit scenario (demo bar, Andrian 2026-12-04): ?submit=<at>.<conn>.<addons>.<signer>
   *   at      1 | 2 | 3 | 4 (Step 4 = received, status Pending Approval) | blocker (Ownership empty) | waiting (signer request open)
   *   conn    on (ERP + 1 bank connected) | off (nothing connected: Not Started, Other States 28676:95072) |
   *           pending (Figma Step 1 28676:94186: ERP Pending Verification + a bank Action Required) |
   *           erp (ERP Pending Verification, bank Connected) | bank (ERP Connected, bank Action Required) — the two columns of
   *           "pending" one at a time (Andrian 2026-12-04) | nobank (ERP Connected, no bank: Not Started) | nosw (no data
   *           source: Not Started, bank Connected)
   *   addons  none | ms (Merchant Services) | ms-cb (Merchant Services + Cross-Border) | sc-cb (Supply Chain + Cross-Border:
   *           only Merchant Services left to offer, Figma Step 1 28676:95050) | all (all three added)
   *   signer  me (Step 3 Yes, details on file) | other (request sent to an authorized signer) | ask (Step 3 question not
   *           answered, v2 29621:11095); only Step 3 keeps "other" / "ask", waiting is always "other", every other step "me".
   *   info    optional 5th part, Step 2 only (Andrian 2026-12-04 "work more on the Information scenarios"): complete (every
   *           tab 100 %) | partial (Figma 94333 / 138062: some tabs partly filled) | started (Business Information begun,
   *           the rest 0 %) | empty (all tabs 0 %); `missing` = old alias of partial; absent = complete (4-part links
   *           keep working). Per-tab numbers: SUB_INFO_SEED below / wiki submission.md "Demo".
   *   Aliases: blocker, sent, waiting, received. `?submit=open` stays the QA hook (not a scenario).
   * The tabs are filled by seedCompleteApplication() (same data as Pending Approval). The first demo load keeps a snapshot of
   * every app key + the status / Connectors demo backups + localStorage se_sign_v1 (se_submit_demo_v1); saving is paused like
   * ?connectors= (syncSaved). A load without a scenario (My data) puts the snapshot back exactly. A key is seeded once (a plain
   * reload keeps what the user did inside the demo); the panel's Open forces a fresh seed (SUBMIT_FRESH "apply").
   * submission.js reads SmartEnroll.submitDemo() for the signer state (se_submission_v1 / se_sign_v1) and opens the modal.
   */
  var SUBMIT_DEMO = "se_submit_demo_v1";
  var SUBMIT_FRESH = "se_submit_demo_fresh_v1"; // "apply" (panel Open, before the reload) → "open" (seeded; submission.js opens)
  var SIGN_STORE = "se_sign_v1";
  var SUB_ADDONS = { none: {}, ms: { merchant: true }, "ms-cb": { merchant: true, "cross-border": true }, "sc-cb": { "supply-chain": true, "cross-border": true }, all: { "supply-chain": true, merchant: true, "cross-border": true } };
  var SUB_ALIASES = { blocker: "blocker.on.none.me", sent: "3.on.none.other", waiting: "waiting.on.none.other", received: "4.on.none.me" };

  function submitSpecOf(key) {
    key = SUB_ALIASES[key] || key;
    var m = /^(1|2|3|4|blocker|waiting)\.(on|off|pending|erp|bank|nobank|nosw)\.(none|ms|ms-cb|sc-cb|all)\.(me|other|ask)(?:\.(complete|partial|started|empty|missing))?$/.exec(key || "");
    if (!m) return null;
    var sp = { at: m[1], conn: m[2], addons: m[3], signer: m[4], info: m[1] === "2" && m[5] ? (m[5] === "missing" ? "partial" : m[5]) : "complete" };
    if (sp.at === "waiting") sp.signer = "other";
    else if (sp.at !== "3") sp.signer = "me";
    return sp;
  }

  function submitKey(sp) {
    return [sp.at, sp.conn, sp.addons, sp.signer].join(".") + (sp.at === "2" && sp.info && sp.info !== "complete" ? "." + sp.info : "");
  }

  /**
   * Submit → Connectors hand-over (Andrian 2026-12-04): a Submit scenario's button that goes to the Connectors tab (Connect,
   * Validate Connection, Add bank account, Step 2 Edit) starts the matching Connectors scenario instead of ending the demo.
   * Submit conn → ?connectors= key (connectors.js demoSpecOf: <source>.<erp|->.<banks>.<bank|->; 1 bank = Bank of America):
   */
  var SUB_TO_CONN = {
    on: "erp.connected.1.connected", //  ERP Connected + bank Connected
    erp: "erp.pending.1.connected", //   ERP Pending Verification + bank Connected
    bank: "erp.connected.1.action", //   ERP Connected + bank Action Required
    pending: "erp.pending.1.action", //  ERP Pending Verification + bank Action Required (Figma 28676:94186)
    nobank: "erp.connected.0.-", //      ERP Connected, no bank (Not Started)
    nosw: "none.-.1.connected", //       no data source (Not Started), bank Connected
    off: "none.-.0.-" //                 nothing connected
  };
  var CONN_FOCUS = "se_demo_conn_focus"; // part of the Connectors tab to open / scroll to after the hand-over reload

  /**
   * Ends the Submit scenario without restoring the user's data and reloads into its Connectors scenario. The Submit
   * snapshot stays (rec.handover): the next load without ?submit / ?connectors ("My data") puts it back exactly, saving
   * stays paused meanwhile. part = connectors.js focusPart() (bank-connect | erp-validate | software | bank | "").
   * false = no Submit scenario (own data: the caller just switches tabs, unchanged).
   */
  function submitToConnectors(part) {
    var sp = submitDemoSpec();
    var rec = store("sessionStorage", SUBMIT_DEMO);
    if (!sp || !rec || !SUB_TO_CONN[sp.conn]) return false;
    var key = SUB_TO_CONN[sp.conn];
    try {
      rec.handover = true;
      store("sessionStorage", SUBMIT_DEMO, rec);
      window.sessionStorage.removeItem(SUBMIT_FRESH);
      window.sessionStorage.setItem(SCN_OPEN_KEY, "0");
      window.sessionStorage.setItem(SUB_OPEN_KEY, "0");
      if (part) window.sessionStorage.setItem(CONN_FOCUS, part);
      else window.sessionStorage.removeItem(CONN_FOCUS);
    } catch (e) { return false; }
    subHandingOver = true; // the dialog-close watcher must not restore / reload on its own
    var url = new URL(window.location.href);
    ["submit", "open", "fx", "status"].forEach(function (p) { url.searchParams.delete(p); });
    url.searchParams.set("connectors", key);
    url.searchParams.set("tab", "connectors");
    window.history.replaceState(null, "", url); // before the dialog closes: its watcher reads the address
    var M = window.OBModal;
    if (M && M.close) M.close();
    scnReload(url);
    return true;
  }

  /**
   * Submit conn value of a Connectors state (inverse of the seeds above). Data source: none | pending (ERP not validated) |
   * ok (ERP connected, Batch, API); banks: none | action (one not Connected: Step 1's amber card, submission.js
   * connAttention) | ok (all Connected).
   * The two combos no Submit value has take the closest one (TODO(confirm)): no source + bank action → nosw,
   * source pending + no bank → nobank.
   */
  var CONN_VALUE = {
    "ok.ok": "on", "pending.ok": "erp", "ok.action": "bank", "pending.action": "pending",
    "ok.none": "nobank", "none.ok": "nosw", "none.none": "off", "none.action": "nosw", "pending.none": "nobank"
  };
  function connValueOf(s) {
    var sw = !s.source ? "none" : s.source === "erp" && (!s.erp || s.erp.status !== "connected") ? "pending" : "ok";
    var banks = s.banks || [];
    var bk = !banks.length ? "none" : banks.some(function (b) { return b.status !== "connected"; }) ? "action" : "ok";
    return CONN_VALUE[sw + "." + bk];
  }

  /**
   * A Connectors flow finished over the Submit dialog (stacked Connect your Bank Account / Validate Connection): the
   * Submit scenario's Connectors choice follows the new state (e.g. Bank not connected → All connected). Key only — the
   * storage already holds the result (saving stays paused); the same key is never re-seeded on a reload.
   */
  function submitConnFollow() {
    var sp = submitDemoSpec();
    var c = window.SmartEnrollConnectors;
    var rec = store("sessionStorage", SUBMIT_DEMO);
    if (!sp || !rec || !subDialogOpen || !c || !c.getState) return;
    var v = connValueOf(c.getState());
    if (!v || v === sp.conn) return;
    sp.conn = v;
    var key = submitKey(sp);
    rec.key = key;
    store("sessionStorage", SUBMIT_DEMO, rec);
    var url = new URL(window.location.href);
    url.searchParams.set("submit", key);
    window.history.replaceState(null, "", url);
    try {
      if (SUB_LASTN[sp.at]) window.sessionStorage.setItem(SUB_LASTN[sp.at], key);
    } catch (err) { /* private mode */ }
    renderDemo();
  }

  /** After the hand-over reload: open / scroll to the part once the Connectors tab has drawn its seeded scenario. */
  function connFocusAfterHandover() {
    var part = null;
    try { part = window.sessionStorage.getItem(CONN_FOCUS); window.sessionStorage.removeItem(CONN_FOCUS); } catch (e) { return; }
    if (part === null || state.activeTab !== "connectors") return;
    var done = false;
    var run = function () {
      var c = window.SmartEnrollConnectors;
      if (done || !c || !c.focusPart) return;
      done = true;
      setTimeout(function () { c.focusPart(part); }, 250); // after the tab's own first-load redraws / scroll restore
    };
    document.addEventListener("smart-enroll:connectors-rendered", run);
    var c0 = window.SmartEnrollConnectors;
    if (c0 && c0.fxSlot && c0.fxSlot()) run(); // already drawn
  }

  /** Scenario of the URL (?submit=), null = My data (or the QA hook ?submit=open). */
  function submitDemoSpec(params) {
    return submitSpecOf((params || new URLSearchParams(window.location.search)).get("submit"));
  }

  function subNoBank(sp) {
    return sp.conn === "off" || sp.conn === "nobank";
  }

  function seedSubmitDemo(sp) {
    // Clean slate: no status seed or Connectors demo underneath (both are in the snapshot).
    tabStorageKeys().forEach(function (k) { window.sessionStorage.removeItem(k); });
    window.sessionStorage.removeItem(SEED_BACKUP);
    dropTabDemoBackups();
    state.addons = Object.assign({}, SUB_ADDONS[sp.addons]);
    store("sessionStorage", KEY.addons, state.addons);
    seedCompleteApplication(); // Merchant Services fills Financial + Business Plan itself (isDemoSeeded)
    if (sp.conn === "off") store("sessionStorage", storageKey("connectors"), { source: null, view: "choices", erp: null, api: null, banks: [] });
    if (sp.conn === "nobank" || sp.conn === "nosw") {
      // One column Not Started (Other States 28676:95072 card), the other as seeded (Connected).
      var cn = store("sessionStorage", storageKey("connectors"));
      if (sp.conn === "nobank") cn.banks = [];
      else Object.assign(cn, { source: null, view: "choices", erp: null, api: null });
      store("sessionStorage", storageKey("connectors"), cn);
    }
    if (sp.conn === "pending" || sp.conn === "erp" || sp.conn === "bank") {
      // Figma Step 1 (28676:94186): Accounting Software Pending Verification + Bank Accounts Action Required (no account name yet).
      // erp / bank = only that column of it (the other one stays Connected, as seeded).
      var c = store("sessionStorage", storageKey("connectors"));
      c.source = "erp";
      if (sp.conn !== "bank") c.erp = Object.assign({}, c.erp, { provider: "sage-intacct", status: "pending", validUntil: null });
      if (sp.conn !== "erp") c.banks = c.banks.map(function (b) { return Object.assign({}, b, { name: "", status: "action" }); });
      store("sessionStorage", storageKey("connectors"), c);
    }
    if (subNoBank(sp)) {
      // No bank → no default receiving account (configuration.js lists Connectors banks only): Configuration is incomplete,
      // in storage and in progress alike, so Step 1 (amber card) and Step 2 (accordion) agree before and after a reload.
      var cfg = store("sessionStorage", storageKey("configuration")) || {};
      store("sessionStorage", storageKey("configuration"), Object.assign({}, cfg, { account: "" }));
    }
    if (sp.at === "blocker") window.sessionStorage.removeItem(storageKey("ownership"));
    if (sp.at === "2" && sp.info !== "complete") seedSubmitInfo(sp);
    store("sessionStorage", KEY.status, sp.at === "4" ? "pending-approval" : "pending-enrollment-data"); // the app's default status
    store("sessionStorage", KEY.role, "applicant"); // a contributor cannot submit
    // Step 4 = submitted with these tabs (the status seed leaves them, like a real Confirm).
    if (sp.at === "4") store("sessionStorage", KEY.submitted, true);
    else window.sessionStorage.removeItem(KEY.submitted);
  }

  /**
   * Step 2 "Information" (Andrian 2026-12-04): partial / started / empty on top of the complete seed. Numbers (floor of
   * filled / required, as the badges): see the table in wiki submission.md "Demo". Partial follows Figma: without Merchant
   * Services 28676:94333 (BI 35 %, Ownership 92 %), with it 28676:138062 (BI 100 %, Ownership 92 %, Financial 8 %, Business
   * Plan 0 %). Ownership 92 % needs 11 owners (required 2 + owners): 3 owners at 100 % without the Organization Document =
   * 80 %. Financial 8 % is not reachable with its required list (31 answers blank): 3 of 31 = 9 %. Merchant Services skips
   * its own complete seed while this is not "complete" (SmartEnroll.submitDemoInfo).
   */
  var BI_REQ_KEYS = ["legalName", "structure", "address", "city", "zip", "state", "phone", "email", "website", "csEmail", "csPhone", "orgIdType", "orgIdNumber", "dba"];
  var SUB_INFO_SEED = {
    // keep = BI required answers kept (the rest blanked; null = BI untouched). Transactional = answers kept of 5.
    partial: { keep: ["legalName", "structure", "address", "city", "zip"], owners: 3, fin: ["parentCompany", "currency", "incorporationDate"], tx: ["estimated-count", "average-value"], cfg: true },
    started: { keep: ["legalName", "structure", "address"], owners: 0, fin: [], tx: [], cfg: false },
    empty: { keep: [], owners: 0, fin: [], tx: [], cfg: false }
  };
  function seedSubmitInfo(sp) {
    var o = SUB_INFO_SEED[sp.info];
    if (!o) return;
    var add = SUB_ADDONS[sp.addons] || {};
    // Partial with Merchant Services = Figma 138062: Business Information complete.
    if (!(sp.info === "partial" && add.merchant)) {
      var bi = store("sessionStorage", storageKey("business-information")) || {};
      Object.keys(bi).forEach(function (id) {
        var blank = {};
        BI_REQ_KEYS.forEach(function (k) { if (o.keep.indexOf(k) < 0) blank[k] = ""; });
        bi[id] = Object.assign({}, bi[id], blank, { dbaName: "", files: Object.assign({}, (bi[id] || {}).files, { dbaStatement: [] }) });
      });
      store("sessionStorage", storageKey("business-information"), bi);
    }
    var own = store("sessionStorage", storageKey("ownership"));
    if (!o.owners || !own || !own.owners || !own.owners[0]) window.sessionStorage.removeItem(storageKey("ownership"));
    else {
      // Three owners 50 / 30 / 20 (each 20 %+, so each with details and ID), no Organization Document.
      var first = own.owners[0];
      var more = [["Avery", "Brooks", "30"], ["Morgan", "Hayes", "20"]].map(function (n, i) {
        return Object.assign({}, first, { id: "own_demo" + (i + 2), firstName: n[0], lastName: n[1], share: n[2], details: Object.assign({}, first.details) });
      });
      store("sessionStorage", storageKey("ownership"), { owners: [Object.assign({}, first, { share: "50" })].concat(more), doc: [] });
    }
    if (add.merchant) {
      var demoFin = { parentCompany: "Brightline Holdings", currency: "USD", incorporationDate: "03-15-2012" };
      var v = {};
      o.fin.forEach(function (k) { v[k] = demoFin[k]; });
      store("sessionStorage", storageKey("financial"), { processor: "bluesnap", selecting: false, v: v, files: {}, att: {} });
      store("sessionStorage", storageKey("business-plan"), { files: {} });
    }
    if (add["cross-border"]) {
      var tx = store("sessionStorage", storageKey("transactional")) || {};
      var keep = {};
      o.tx.forEach(function (k) { if (tx[k]) keep[k] = tx[k]; });
      if (o.tx.length) store("sessionStorage", storageKey("transactional"), keep);
      else window.sessionStorage.removeItem(storageKey("transactional"));
    }
    if (!o.cfg) {
      var cfg = store("sessionStorage", storageKey("configuration")) || {};
      store("sessionStorage", storageKey("configuration"), Object.assign({}, cfg, { account: "" }));
    }
  }

  /**
   * Back to My data: se_sign_v1 always; the session app keys (status, role, add-ons, submitted, tabs, backups) from the
   * snapshot when `session` — signed in, init passes false: syncSaved has just loaded the saved copy (se_app_v1), which a
   * scenario never writes (saving stays paused from the seed until that load), so it is the user's data exactly.
   */
  function endSubmitDemo(rec, session) {
    if (session !== false) {
      clearAppKeys();
      dropTabDemoBackups(); // tab scenarios running before the Submit one come back with the snapshot (DEMO_SNAP in it)
      Object.keys(rec.session || {}).forEach(function (k) { window.sessionStorage.setItem(k, rec.session[k]); });
    }
    if (rec.sign == null) window.localStorage.removeItem(SIGN_STORE);
    else window.localStorage.setItem(SIGN_STORE, rec.sign);
    window.sessionStorage.removeItem(SUBMIT_DEMO);
    window.sessionStorage.removeItem(SUBMIT_FRESH);
  }

  /** init(): after syncSaved, before the Connectors demo / status seed read the storage. */
  function syncSubmitDemo(params) {
    try {
      var rec = store("sessionStorage", SUBMIT_DEMO);
      var sp = submitDemoSpec(params);
      if (!sp) {
        // Handed over to a Connectors scenario (submitToConnectors): keep the snapshot until "My data" (no ?connectors).
        if (rec && rec.handover && params.has("connectors")) return;
        if (rec) endSubmitDemo(rec, !accountEmail());
        return;
      }
      var key = submitKey(sp);
      if (SUB_LASTN && SUB_LASTN[sp.at]) window.sessionStorage.setItem(SUB_LASTN[sp.at], key); // a deep link counts as the step's last pick
      var force = window.sessionStorage.getItem(SUBMIT_FRESH) === "apply";
      if (rec && rec.handover) { delete rec.handover; rec.key = null; } // back to a Submit scenario: seed it fresh, same snapshot
      if (rec && rec.key === key && !force) return;
      if (!rec) {
        rec = { session: {}, sign: window.localStorage.getItem(SIGN_STORE) };
        appKeys().concat(SEED_BACKUP, DEMO_SNAP, demoBackupKeys()).forEach(function (k) {
          var v = window.sessionStorage.getItem(k);
          if (v != null) rec.session[k] = v;
        });
      }
      rec.key = key;
      store("sessionStorage", SUBMIT_DEMO, rec);
      seedSubmitDemo(sp);
      window.sessionStorage.setItem(SUBMIT_FRESH, "open");
    } catch (e) { /* storage off */ }
  }

  /**
   * Last signed-in account + business (Andrian 2026-12-04): a link opened in a new tab has an empty sessionStorage, so it
   * landed on the demo business. localStorage se_last_v1 { account: { email, enrolledOnly }, business } is written on every
   * signed-in load (after Sign in / Sign up) and Business Change, removed on Sign out; init restores it into a tab that
   * has neither an account nor a business yet (a signed-out demo tab that picked a business stays a demo).
   */
  var LAST_KEY = "se_last_v1";

  function restoreLast() {
    try {
      if (store("sessionStorage", "se_account_v1") || store("sessionStorage", KEY.business)) return;
      var last = store("localStorage", LAST_KEY);
      if (!last || !last.account || !last.account.email) return;
      store("sessionStorage", "se_account_v1", last.account);
      if (last.business) store("sessionStorage", KEY.business, last.business);
    } catch (e) { /* storage off */ }
  }

  function rememberLast(businessId) {
    var acc = store("sessionStorage", "se_account_v1");
    if (acc && acc.email && businessId) store("localStorage", LAST_KEY, { account: acc, business: businessId });
  }

  /** Business Change with a signed-in email: load the other business's own data, then reload (tabs read storage on load). */
  function swapBusiness(id) {
    if (!accountEmail()) return false;
    try {
      if (saveQueued) saveApp();
      window.sessionStorage.removeItem(APP_PAUSED);
      var sd = store("sessionStorage", SUBMIT_DEMO); // Submit scenario: the signer storage goes back; the session is replaced below
      if (sd) {
        if (sd.sign == null) window.localStorage.removeItem(SIGN_STORE);
        else window.localStorage.setItem(SIGN_STORE, sd.sign);
        window.sessionStorage.removeItem(SUBMIT_DEMO);
      }
      store("sessionStorage", KEY.business, id);
      rememberLast(id);
      loadApp(accountEmail(), id);
      dropTabDemoBackups();
    } catch (e) { return false; }
    var url = new URL(window.location.href);
    ["status", "connectors", "financial", "crossborder", "bi", "biview", "biimg", "own", "ownview", "cfg", "bplan", "open", "fx", "submit", "business"].forEach(function (p) { url.searchParams.delete(p); }); // its own status, no demo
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
          if (this === window.sessionStorage && state.editing && String(k).indexOf("se_tab_") === 0) queueEditSync();
          return out;
        };
      });
      window.addEventListener("pagehide", function () { if (saveQueued) saveApp(); });
    } catch (e) { /* storage off */ }
  })();

  /* ---------- tab alert (R1 28619:77297: warning Info Box above the tab card, optional action button right) ---------- */

  var tabAlerts = {};
  // Secondary sm (28px) on the Info Box (Figma "Add bank account name").
  var BTN_SECONDARY_SM = window.SEButton("secondary", "sm", "whitespace-nowrap");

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
    // Demo on: the scenario pill and the Demo switch sit on #se-main's top edge — the alert starts below them (2026-12-29).
    slot.className = "mb-6 in-data-se-demo:pt-5";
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
    // A bank needing action after submission sends the application back to Pending Enrollment Data, data kept (Figma
    // 28619:77297; Andrian 2026-12-07 "A"): Next Step → Submit again, which sets Pending Approval on Confirm.
    if (action && (state.status === "pending-approval" || state.status === "approved")) {
      window.sessionStorage.removeItem(SEED_BACKUP);
      setStatus("pending-enrollment-data", { demoHold: !!demoRunning().length }); // held by the scenario, not the user's
    }
    setTabAlert("connectors", action ? {
      tone: "amber", icon: "warning", title: "Bank account name missing", action: "Add Bank Account Name", // also after submission: compliance needs it (Figma 28619:77297; Andrian 2026-12-07)
      text: "Your ERP connector is missing the Bank Account Name. SMART Hub is unable to update your information. Please select one from the list.",
    } : null);
  }

  /* ---------- statuses ---------- */

  /**
   * opts.submitted (Submit → Confirm, Andrian 2026-12-04): the application really was submitted complete, so the user's own
   * data stays (no demo complete-data seed) and nothing reloads — Step 4 stays open; the left panel, tabs, read-only and the
   * demo bar switch in place.
   */
  function setStatus(id, opts) {
    if (!statusById(id)) return;
    if (!(opts && opts.demoHold)) demoNoteUserStatus(id);
    if (unsubmitted() && (id !== state.status || id === "pending-approval" || (opts && opts.submitted))) {
      setUnsubmitted(false); // submitted again (or the status moved on): the saved changes are no longer pending
      if (!(opts && opts.submitted)) keepLateDemoMarks();
      if (opts && opts.submitted) store("sessionStorage", KEY.submitted, true);
      if (id === state.status) {
        // Submitted again in the same status: "New" badges, the add-on spinner and Next Step go; new tabs turn read-only.
        renderProducts();
        renderTabs();
        renderProgress();
        renderPeople();
        applyReadOnly();
        renderFooterNav();
        syncDemo();
        emit("status-change", { status: id, previous: id, readOnly: isReadOnly() });
        emit("readonly-change", { readOnly: publicReadOnly() });
        return;
      }
    }
    if (id === state.status) return;
    var previous = state.status;
    var wasRO = publicReadOnly();
    // Pre-submit new-tab dots end when the application is submitted (or put in a read-only status); editable ↔ editable keeps them.
    if ((opts && opts.submitted) || !(statusById(id) || {}).editable) window.sessionStorage.removeItem(KEY.newtabs);
    finishEdit(true, { silent: true }); // e.g. the bank Action Required reopen while editing: the edits stay
    state.status = id;
    store("sessionStorage", KEY.status, id);
    var url = new URL(window.location.href);
    url.searchParams.set("status", id);
    window.history.replaceState(null, "", url);
    // The tab scripts read their storage on load: re-seed, then reload so every tab, icon and the progress follow the status.
    if (opts && opts.submitted) store("sessionStorage", KEY.submitted, true);
    if (seedForStatus(id)) { window.location.reload(); return; }
    renderStatusBox();
    renderProducts();
    renderTabs();
    renderProgress();
    renderPeople(); // "Update My Details" shows only while read-only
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
    if (!p || p.kind !== "addon" || state.addons[id]) return;
    var late = isReadOnly();
    discardEdit(); // a tab in Update My Details edit mode: Cancel first
    state.addons[id] = true;
    store("sessionStorage", KEY.addons, state.addons);
    // Submitted (any read-only status): add-ons stay addable (Andrian 2026-12-04). Adding one keeps the status (Andrian
    // 2026-12-07, same pattern as Update My Details): "changes not submitted" mark, its tabs editable with "New", Next Step →
    // the new tabs → Submit; Confirm clears it.
    // A just-added tab is new: no left-incomplete mark from an earlier copy of the add-on (status seed / scenario restore kept
    // se_left_tabs_v1) — it opened with every required error in red and the "!" (Andrian 2026-12-24).
    var lt = leftTabs(), stale = (p.tabs || []).filter(function (t) { return lt[t]; });
    if (stale.length) { stale.forEach(function (t) { delete lt[t]; }); store("sessionStorage", KEY.left, lt); }
    if (late) markAddon(id, true);
    else setNewTabMarks((p.tabs || []).filter(function (t) { return tabState(t) === "empty"; }), true); // new-tab dot before submit too
    // A tab the add-on extends (Cross-Border → Connectors "FX provider", Supply Chain → Configuration "Early Payment"): sonar
    // dot in every editable status, Not submitted with an empty tab included (QA 2026-12-29; supersedes 2026-12-08 "empty
    // pre-submit gets no dot"), until its new part is filled (sectionDotOn).
    var ext = NEW_SECTION_OF[id];
    if (ext) setNewSection(ext, "new");
    (p.tabs || []).forEach(function (tid) { if (!state.progress[tid]) state.progress[tid] = defaultProgress(tabById(tid)); });
    renderProducts();
    renderTabs();
    renderFooterNav();
    renderProgress();
    var added = addonAddedToast(p);
    toast(added.title, "success", 8000, added.description); // 8 s, held while hovered / focused (Andrian 2026-12-08)
    emit("addon-change", { addon: id, added: true, tabs: p.tabs || [] });
    renderTabs(); // a tab script may have filled the new section on the event (a running Configuration scenario): no section dot
    syncDemo(); // the Configuration panel shows its Early Payment group only while Supply Chain Financing is added
    // SE prototype (page 215:99777, frame 10130:351897): no modal; the add-on turns Added=On and its tab opens.
    // Select + scroll to the first new tab, close the drawer (<1024) and move focus to the card heading.
    var first = (p.tabs || [])[0];
    // The tabs it marked come into view past the fade, after renderTabs' own revealActiveTab (2 frames).
    var marked = (p.tabs || []).concat(ext && tabById(ext) ? [ext] : []); // the extended tab even without its dot (named in the toast)
    if (marked.length && window.requestAnimationFrame) requestAnimationFrame(function () { requestAnimationFrame(function () { revealTabs(marked); }); });
    if (first && goToTab(first, { noLeftMark: true })) {
      closeDrawer(false);
      if (refs.main.getBoundingClientRect().top < 0) refs.main.scrollIntoView({ block: "start" });
      refs.title.setAttribute("tabindex", "-1");
      refs.title.classList.add("focus:outline-hidden"); // programmatic focus target only, not a control
      refs.title.focus({ preventScroll: true });
      if (late) flashTab(first);
    }
  }

  // Short highlight on a just-added tab (1 s blue-50 that fades; motion-reduce: no fade).
  function flashTab(tid) {
    var btn = document.getElementById("se-tab-" + tid);
    if (!btn) return;
    var on = ["rounded-t-md", "bg-blue-50", "dark:bg-blue-400/10"];
    btn.classList.add.apply(btn.classList, on.concat("duration-700", "motion-reduce:transition-none"));
    setTimeout(function () { btn.classList.remove("bg-blue-50", "dark:bg-blue-400/10"); }, 1000);
  }

  function discardAddon(id) {
    var p = productById(id);
    // Add-on whose data was submitted (Andrian 2026-12-08): removing it is an unsubmitted change → the application goes back to
    // Pending Enrollment Data until it is submitted again. The data on screen becomes the user's own (no demo-seed snapshot to
    // restore, no re-seed on reload). A late add-on (not submitted yet) only drops its mark below; the status stays.
    var submitted = removableSubmitted(p);
    if (submitted) window.sessionStorage.removeItem(SEED_BACKUP);
    markAddon(id, false); // the mark stays when Update My Details edits are pending too
    setNewTabMarks(p.tabs || [], false);
    var lt = leftTabs(), hadLeft = (p.tabs || []).filter(function (t) { return lt[t]; });
    if (hadLeft.length) { hadLeft.forEach(function (t) { delete lt[t]; }); store("sessionStorage", KEY.left, lt); } // re-added: new again
    if (NEW_SECTION_OF[id]) { delete sectionTouchedIn[NEW_SECTION_OF[id]]; setNewSection(NEW_SECTION_OF[id], ""); }
    state.addons[id] = false;
    store("sessionStorage", KEY.addons, state.addons);
    (p.tabs || []).forEach(function (tid) {
      state.progress[tid] = defaultProgress(tabById(tid));
      store("sessionStorage", storageKey(tid), null);
      var panel = document.getElementById("se-panel-" + tid);
      if (panel) panel.remove();
      mounted[tid] = false;
      delete bodies[tid];
    });
    emit("addon-discard", { addon: id, tabs: p.tabs || [] });
    syncDemo();
    if ((p.tabs || []).indexOf(state.activeTab) !== -1) {
      goToTab(visibleTabs()[0].id);
    } else {
      renderTabs();
      renderFooterNav();
    }
    renderProducts();
    renderProgress();
    if (submitted) setStatus("pending-enrollment-data"); // in place (no backup → no reload); URL ?status= rewritten
    // TODO(confirm) copy of the submitted case (not in Figma).
    toast(submitted ? p.name + " removed. Submit your application again to send the change for review." : p.name + " removed. Its information was discarded.");
    emit("addon-change", { addon: id, added: false, tabs: p.tabs || [] });
    var add = refs.panel.querySelector('[data-se-addon-add="' + id + '"]');
    if (add) add.focus();
    endDemosOfAddon(id);
  }

  // Removing an add-on whose tab a scenario shows (Financial / Business Plan: Merchant Services, Transactional: Cross-Border)
  // ends that scenario (Andrian 2026-12-24: running scenarios follow add-on changes) — its tab is gone, and a reload must
  // not switch the add-on on again. In place; only when no scenario is left and the status has to change: a reload.
  var DEMO_ADDON_PARAMS = { merchant: { financial: ["financial"], bplan: ["bplan", "bp"] }, "cross-border": { crossborder: ["crossborder", "fx"] } };
  function endDemosOfAddon(id) {
    var map = DEMO_ADDON_PARAMS[id] || {};
    var ending = demoRunning().filter(function (p) { return map[p]; });
    if (!ending.length) return;
    var url = new URL(window.location.href);
    ending.forEach(function (p) { map[p].forEach(function (k) { url.searchParams.delete(k); }); });
    var left = demoRunning().filter(function (p) { return ending.indexOf(p) === -1; });
    var s = demoSnapStored();
    var st = left.length || !s ? null : s.session[KEY.status] == null ? null : JSON.parse(s.session[KEY.status]);
    try {
      restoreDemoSnap(ending);
      if (DEMO_LAST && ending.indexOf(window.sessionStorage.getItem(DEMO_LAST)) !== -1) window.sessionStorage.removeItem(DEMO_LAST);
    } catch (e) { /* storage off */ }
    if (!left.length && s && "urlStatus" in s) { if (s.urlStatus) url.searchParams.set("status", s.urlStatus); else url.searchParams.delete("status"); }
    window.history.replaceState(null, "", url);
    if (!left.length && st && st !== state.status) { scnReload(url); return; }
    if (window.SmartEnroll.refreshDemo) window.SmartEnroll.refreshDemo();
  }

  function removeAddon(id, opts) {
    var p = productById(id);
    var submitted = removableSubmitted(p);
    if (!p || !state.addons[id] || (isReadOnly() && !pendingAddon(id) && !submitted)) return;
    if (opts && opts.confirm === false) { discardAddon(id); return; }
    if (!window.OBModal) { discardAddon(id); return; }
    // An add-on without tabs and without a section elsewhere holds no data: remove it without the discard warning
    // (a submitted one always asks: removing it is a change sent for review).
    var tabs = p.tabs || [];
    if (!tabs.length && !addonSection(id) && !submitted) { discardAddon(id); return; }
    var trigger = refs.panel.querySelector('[data-se-addon-remove="' + id + '"]');
    if (trigger) trigger.focus();
    window.OBModal.open(
      '<div class="flex flex-col items-center gap-6 px-6 pb-6">' +
      '<span class="inline-flex size-11 items-center justify-center rounded-full bg-red-100 dark:bg-red-500/10">' + ICON.warning + "</span>" +
      '<div class="flex w-full flex-col gap-2 text-center">' +
      // Andrian 2026-12-08: title + button name the action; one paragraph, key words medium. Only what is really deleted:
      // the add-on's tabs (+ addonSection: Cross-Border's FX provider, Supply Chain's Early Payment Preferences); nothing in Ownership.
      '<h2 id="se-discard-title" class="type-title-modal text-default">Remove ' + esc(p.name) + "?</h2>" +
      // Supply Chain Financing (no tab): "deletes its Early Payment Preferences in Configuration".
      '<p class="type-description text-tertiary">Removing <span class="font-medium">' + esc(p.name) + "</span> deletes " +
      (tabs.length
        ? 'everything entered in the <span class="font-medium">' + esc(tabs.map(function (t) { return (tabById(t) || {}).title; }).join(" and ")) + (tabs.length > 1 ? " tabs" : " tab") + "</span>" +
          (addonSection(id) ? ' and its <span class="font-medium">' + esc(addonSection(id)) + "</span>" : "")
        : 'its <span class="font-medium">' + esc(addonSection(id)) + "</span>") +
      '. <span class="font-medium">This can\'t be undone.</span></p>' +
      // Submitted add-on (Andrian 2026-12-08; TODO(confirm) copy, not in Figma).
      (submitted ? '<p class="type-description text-tertiary">' + esc(p.name) + " is part of your submitted application. Removing it returns your application to Pending Enrollment Data until you submit again.</p>" : "") +
      "</div></div>",
      "se-discard-title",
      {
        footer:
          '<div class="flex flex-col gap-3 px-6 pb-6">' +
          '<button type="button" data-se-discard-confirm class="' + BTN_DANGER_XL + '">Remove ' + esc(p.name) + "</button>" +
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
  // Chevron down (the Status menu opens downward since variant D, 2026-12-15); turns up while open.
  var DEMO_CHEVRON = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 shrink-0 text-gray-400 transition-transform in-aria-expanded:rotate-180 motion-reduce:transition-none dark:text-gray-500"><path fill-rule="evenodd" d="M4.22 6.22a.75.75 0 0 1 1.06 0L8 8.94l2.72-2.72a.75.75 0 1 1 1.06 1.06l-3.25 3.25a.75.75 0 0 1-1.06 0L4.22 7.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>';
  var DEMO_CHECK = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="mt-0.5 size-4 shrink-0 text-blue-600 dark:text-blue-300"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg>';
  // Status menu: one dot in the status tone (Approved emerald, Rejected / Suspended red…), 8px before the label.
  // Scenario toggle (Andrian 2026-12-08, every panel): sliders + "Scenario:" (gray) + what runs — "None" on the user's own
  // data (tester 2026-12-24: "My data" was unclear) or the preset's short label; the panel name only in the aria-label;
  // only the value truncates.
  var SCN_NONE = "None";
  // What "None" means (Andrian 2026-12-24): the tab shows what the user filled in. Pill tooltip + panel subtitle.
  function scnSubtitle(running) {
    return running ? "Simulating a state. Reset brings back what you filled in." : "No scenario: you see what you filled in. Pick one to simulate a state.";
  }
  function scnPillTip(label) {
    return label === SCN_NONE ? "No scenario: the tab shows what you filled in." : "Simulated data. Reset this tab to see what you filled in.";
  }
  function scnPillText(prefix, label, max) {
    return '<span class="shrink-0 text-gray-500 dark:text-gray-400">' + prefix + '</span><span class="' + max + ' min-w-0 truncate">' + esc(label) + "</span>";
  }
  function scnToggle(id, isOpen, name, label) {
    return '<button type="button" id="' + id + '" data-se-scn-toggle aria-expanded="' + isOpen + '" aria-label="' + esc(name + " scenario: " + label) + '" data-tooltip="' + esc(scnPillTip(label)) + '" class="' + SCN_TOGGLE + '">' +
      SCN_SLIDERS.replace("class=\"size-4\"", "class=\"size-4 shrink-0 text-gray-500 dark:text-gray-400\"") + scnPillText("Scenario:", label, "max-w-60") + "</button>";
  }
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
  // (only on the Connectors tab) → panel with segmented controls. Every change reloads with ?connectors=<key>,
  // Reset this tab = My data (no param; the real saved data is never touched, connectors.js pauses / restores it).
  var SCN_SECONDARY = "inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-md bg-white px-2.5 py-1 text-sm font-semibold text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 active:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/5 dark:hover:bg-white/20 dark:active:bg-white/25 dark:focus-visible:outline-blue-400";
  var SCN_TOGGLE = "inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs/4 font-medium text-gray-700 shadow-lg ring-1 ring-gray-900/10 hover:bg-gray-50 hover:text-gray-900 active:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 aria-expanded:bg-gray-50 dark:bg-gray-800 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-gray-700 dark:hover:text-white dark:active:bg-gray-600 dark:aria-expanded:bg-gray-700 dark:focus-visible:outline-blue-400";
  var SCN_HEAD_BTN = "inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-gray-600 hover:bg-gray-100 hover:text-gray-900 active:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white dark:active:bg-white/15 dark:focus-visible:outline-blue-400";
  var SCN_CLOSE = "-mr-1 inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 active:bg-gray-200 focus-visible:outline-2 focus-visible:outline-blue-600 dark:hover:bg-white/10 dark:hover:text-gray-200 dark:active:bg-white/15 dark:focus-visible:outline-blue-400";
  var SCN_OPTION = "relative flex min-h-6 cursor-pointer items-center justify-center gap-1.5 rounded-md px-1.5 py-1 text-center text-xs leading-4 font-medium text-gray-600 hover:bg-white/60 hover:text-gray-900 has-checked:bg-white has-checked:text-gray-900 has-checked:shadow-xs has-checked:ring-1 has-checked:ring-gray-900/5 has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-blue-600 has-disabled:cursor-not-allowed has-disabled:text-gray-400 has-disabled:hover:bg-transparent has-disabled:hover:text-gray-400 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white dark:has-checked:bg-white/15 dark:has-checked:text-white dark:has-checked:ring-white/10 dark:has-focus-visible:outline-blue-400 dark:has-disabled:text-gray-600 dark:has-disabled:hover:bg-transparent dark:has-disabled:hover:text-gray-600";
  var SCN_SLIDERS = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path d="M17 2.75a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5ZM17 15.75a.75.75 0 0 0-1.5 0v1.5a.75.75 0 0 0 1.5 0v-1.5ZM3.75 15a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5a.75.75 0 0 1 .75-.75ZM4.5 2.75a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5ZM10 11a.75.75 0 0 1 .75.75v5.5a.75.75 0 0 1-1.5 0v-5.5A.75.75 0 0 1 10 11ZM10.75 2.75a.75.75 0 0 0-1.5 0v1.5a.75.75 0 0 0 1.5 0v-1.5ZM10 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM3.75 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM16.25 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z" /></svg>';
  var SCN_X = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" /></svg>';
  var SCN_RESET = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-3.5"><path fill-rule="evenodd" d="M13.836 2.477a.75.75 0 0 1 .75.75v3.182a.75.75 0 0 1-.75.75h-3.182a.75.75 0 0 1 0-1.5h1.37l-.84-.841a4.5 4.5 0 0 0-7.08.932.75.75 0 0 1-1.3-.75 6 6 0 0 1 9.44-1.242l.842.84V3.227a.75.75 0 0 1 .75-.75Zm-.911 7.5A.75.75 0 0 1 13.199 11a6 6 0 0 1-9.44 1.241l-.84-.84v1.371a.75.75 0 0 1-1.5 0V9.591a.75.75 0 0 1 .75-.75H5.35a.75.75 0 0 1 0 1.5H3.98l.841.841a4.5 4.5 0 0 0 7.08-.932.75.75 0 0 1 1.025-.273Z" clip-rule="evenodd" /></svg>';
  // Panel footer (Andrian 2026-12-24, every scenario panel incl. Submit), pinned under the scrolling list, text only:
  // left "Reset this tab" = gray bordered secondary, ends only this tab's scenario (reload without its param; the other
  // tabs' scenarios keep running; Submit resets in place); right "Reset all tabs" = Soft (tonal blue) + count badge, ends
  // every scenario + the Status demo (demoResetAll). 36 px high (py-2). aria-disabled when there is nothing to reset
  // (stays focusable, so focus isn't lost when Submit resets in place); the click handler ignores it then.
  // cursor-not-allowed! : styles/cursor.css (unlayered) gives every enabled `button` the pointer, which beats a layered utility.
  var SCN_RESET_OFF = "aria-disabled:cursor-not-allowed! aria-disabled:opacity-50 aria-disabled:hover:bg-white aria-disabled:active:bg-white dark:aria-disabled:hover:bg-white/10 dark:aria-disabled:active:bg-white/10";
  var SCN_RESET_TAB = SCN_SECONDARY.replace(" py-1 ", " py-2 ") + " whitespace-nowrap " + SCN_RESET_OFF;
  var SCN_RESET_ALL = "inline-flex w-full cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-blue-50 px-2.5 py-2 text-sm font-semibold text-blue-600 hover:bg-blue-100 active:bg-blue-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-500/10 dark:text-blue-400 dark:hover:bg-blue-500/20 dark:active:bg-blue-500/25 dark:focus-visible:outline-blue-400 " +
    "aria-disabled:cursor-not-allowed! aria-disabled:opacity-50 aria-disabled:hover:bg-blue-50 aria-disabled:active:bg-blue-50 dark:aria-disabled:hover:bg-blue-500/10 dark:aria-disabled:active:bg-blue-500/10";
  var SCN_RESET_BADGE = "inline-flex items-center rounded-full bg-blue-100 px-1.5 text-xs/4 font-medium text-blue-700 dark:bg-blue-400/15 dark:text-blue-300";
  /** Tabs running a scenario now (Submit counts as one). */
  function demoRunningCount() {
    var q = new URLSearchParams(window.location.search);
    return Object.keys(tabDemosOn(q)).length + (submitDemoSpec(q) ? 1 : 0);
  }
  // Names of what "Reset all tabs" ends (Andrian 2026-12-29, instead of a marker on the tabs): the tabs running a scenario in
  // tab-strip order, then "Submit", then "Demo status" for a Status pill pick.
  var DEMO_PARAM_TAB = { connectors: "connectors", financial: "financial", bi: "business-information", own: "ownership", cfg: "configuration", bplan: "business-plan" };
  function demoRunningNames() {
    var q = new URLSearchParams(window.location.search), on = tabDemosOn(q), tabs = {};
    Object.keys(on).forEach(function (p) {
      if (p === "crossborder") tabs[/^fx-/.test(q.get(p) || "") ? "connectors" : "transactional"] = true;
      else if (DEMO_PARAM_TAB[p]) tabs[DEMO_PARAM_TAB[p]] = true;
    });
    var names = visibleTabs().filter(function (t) { return tabs[t.id]; }).map(function (t) { return t.title; });
    if (submitDemoSpec(q)) names.push("Submit");
    var sf = null;
    try { sf = window.sessionStorage.getItem(STATUS_FROM); } catch (err) { /* private mode */ }
    if (sf) names.push("Demo status");
    return names;
  }
  function scnResetHtml(kind, on) {
    var n = demoRunningCount();
    var all = demoResettable(); // also the Status demo alone (no badge then)
    var sub = kind === "sub"; // the Submit panel resets the Submit scenario, not a tab (QA 2026-12-29)
    var tabText = sub ? "Reset the Submit scenario" : "Reset this tab's scenario";
    var names = demoRunningNames();
    var allText = n ? "Reset all tabs, " + n + " scenario" + (n === 1 ? "" : "s") + " running" : "Reset all tabs";
    if (names.length) allText += ": " + names.join(", ");
    return '<div class="grid shrink-0 grid-cols-2 gap-2 border-t border-gray-200 px-4 py-3 dark:border-white/10">' +
      '<button type="button" data-se-scn-reset="' + kind + '"' + (on ? "" : ' aria-disabled="true"') + ' aria-label="' + tabText + '" title="' + tabText + '" class="' + SCN_RESET_TAB + '">' + (sub ? "Reset Submit" : "Reset this tab") + "</button>" +
      '<button type="button" data-se-scn-reset-all' + (all ? (names.length ? ' data-tooltip="' + esc(names.join(", ")) + '"' : "") : ' aria-disabled="true"') + ' aria-label="' + esc(allText) + '" class="' + SCN_RESET_ALL + '">Reset all tabs' +
      (n ? '<span aria-hidden="true" class="' + SCN_RESET_BADGE + '">' + n + "</span>" : "") + "</button></div>";
  }




  var SCN_OPEN_KEY = "se_demo_scenario_open";
  // Scroll to what a segment changed (Andrian 2026-12-08: "when I press DBA, scroll down if I'm not in that area"). Every
  // pick reloads, so the change handler notes the target (SCN_SCROLL_KEY = { tab, to }) and scnScrollAfterLoad brings it
  // into view once the tab has drawn — smooth (auto with reduced motion), centred, below the sticky top bar, only when it
  // isn't fully visible. Focus never moves.
  var SCN_SCROLL_KEY = "se_demo_scenario_scroll";
  function scnScrollTarget(name, value) {
    if (secOn()) return; // section controls sit next to what they change: the page stays still
    var tab = { "bi": "business-information", "fin": "financial", "cb": "transactional", "own": "ownership" }[name.split("-")[0]];
    var to = null;
    if (name === "bi-form" || name === "cb-tx" || name === "fin-ans" || name === "fin-form") to = value === "missing" ? "error" : name === "fin-ans" ? "[data-ms-yn]" : "top";
    else if (name === "bi-view") to = "[data-se-update-details]";
    else if (name === "bi-img") to = "[data-se-bi-images]";
    // Ownership: Total → the open owner's first error (Missing / Over) or the breakdown counter; owners / type / share →
    // the first owner; address → the first Additional Details address shown; document → its upload row.
    else if (name === "own-total") to = value === "missing" || value === "over" ? "error" : "[data-own-total]";
    else if (name === "own-owners") to = "[data-own-total]";
    else if (name === "own-type" || name === "own-share") to = "[data-own-card]";
    else if (name === "own-country") to = "own-address";
    else if (name === "own-doc") to = '[data-own-upload="se-own-orgdoc"]';
    else if (name === "own-view") to = "[data-se-update-details]";
    else if (name === "fin-terms") to = "[data-ms-attestation]";
    else if (/^bi-g\d+$/.test(name)) {
      var b = businessInfoDemoApi(), sp = b && (biPanelSpec(b, b.demoKey()) || biPanelSpec(b, BI_FIRST));
      var g = sp && sp.groups[+name.replace("bi-g", "")];
      to = g && { Country: "#se-bi-country", DBA: "dba" }[g.name] || null;
    }
    try { if (to && tab) window.sessionStorage.setItem(SCN_SCROLL_KEY, JSON.stringify({ tab: tab, to: to })); } catch (err) { /* private mode */ }
  }
  function scnScrollAfterLoad() {
    var job = null;
    try { job = JSON.parse(window.sessionStorage.getItem(SCN_SCROLL_KEY) || "null"); window.sessionStorage.removeItem(SCN_SCROLL_KEY); } catch (err) { /* private mode */ }
    if (!job || job.tab !== state.activeTab) return;
    var tries = 0;
    var find = function () {
      var root = document.getElementById("se-panel-" + job.tab);
      if (!root) return null;
      if (job.to === "top") return root;
      if (job.to === "dba") { var l = root.querySelector("#se-bi-dba-label"); return l && l.parentElement; }
      if (job.to === "own-address") {
        var box = [].slice.call(root.querySelectorAll("[data-own-details]")).filter(function (e) { return !e.closest("[hidden]"); })[0];
        return (box && (box.querySelector('[data-own-field="country"]') || box)) || root.querySelector("[data-own-card]");
      }
      if (job.to === "error") {
        // The first field flagged invalid, else the first visible "… is required." message.
        var bad = [].slice.call(root.querySelectorAll('[aria-invalid="true"]')).filter(function (e) { return e.offsetParent || e.getClientRects().length; })[0];
        return bad || [].slice.call(root.querySelectorAll("p, span")).filter(function (e) { return e.offsetParent && !e.children.length && /is required\.?$/.test(e.textContent.trim()); })[0] || null;
      }
      return document.querySelector(job.to);
    };
    var run = function () {
      var el = find();
      if (!el) { if (++tries < 20) setTimeout(run, 100); return; } // the tab / preset draws after ready
      // Top offset = the sticky / fixed bar at the top of the viewport, if any.
      var top = 0, hit = document.elementFromPoint(window.innerWidth / 2, 1);
      for (var n = hit; n && n !== document.body; n = n.parentElement) {
        var pos = window.getComputedStyle(n).position;
        if (pos === "sticky" || pos === "fixed") { top = n.getBoundingClientRect().bottom; break; }
      }
      var r = el.getBoundingClientRect();
      if (r.top >= top && r.bottom <= window.innerHeight) return; // already fully visible
      el.classList.add("scroll-mt-24");
      var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ block: r.height > window.innerHeight - top ? "start" : "center", behavior: reduce ? "auto" : "smooth" });
    };
    setTimeout(run, 350); // after the presets' own first-render steps (dialogs, menus)
  }
  function connectorsDemoApi() {
    var c = window.SmartEnrollConnectors;
    return c && c.demoSpec && c.demoKey ? c : null;
  }

  // Segmented control (components skill): one row of 2–4 options, the picked one raised.
  // cols (optional) overrides the equal-column grid, e.g. narrow digit columns on phones.
  function scnSegmented(name, title, options, value, cols) {
    cols = cols || { 1: "grid-cols-1", 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4", 6: "grid-cols-6" }[options.length];
    // The first control of a group repeats the group title: its legend stays for screen readers only.
    var same = name === "src" || name === "n" || name === "erp" || name === "bank" || name === "fx-step" || name === "fx-view" || name === "sub-step" || name === "sub-variant" || name === "sub-addons" || name === "sub-info" || name === "fx" || name === "fin-form" || name === "fin-proc" || name === "fin-ans" || name === "fin-terms" || name === "cb-tx" || name === "cb-act" || name === "fin-late" || name === "cb-late" || name === "bi-form" || name === "bi-view" || name === "bi-img" || /^bi-g\d+$/.test(name) || /^own-/.test(name) || /^(cfg|bplan)-/.test(name);
    return '<fieldset data-se-scn-group="' + name + '" class="flex flex-col gap-1.5">' +
      '<legend class="' + (same ? "sr-only " : "") + 'text-xs font-medium text-gray-500 dark:text-gray-400">' + esc(title) + "</legend>" +
      '<div class="grid ' + cols + ' gap-1 rounded-lg bg-gray-100 p-1 dark:bg-white/5">' +
      options.map(function (o) {
        // o[3] = a shorter label for phones (a 3-up row would wrap at 375): the full one stays for screen readers + title.
        var text = o[3] ? '<span aria-hidden="true" class="sm:hidden">' + esc(o[3]) + '</span><span class="max-sm:sr-only">' + esc(o[1]) + "</span>" : esc(o[1]);
        return '<label class="' + SCN_OPTION + '"' + (o[3] ? ' title="' + esc(o[1]) + '"' : "") + '><input type="radio" name="se-scn-' + name + '" value="' + o[0] + '"' + (String(value) === o[0] ? " checked" : "") + ' class="sr-only">' + (o[2] || "") + text + "</label>";
      }).join("") + "</div></fieldset>";
  }

  // Quick scenarios: preset rows (name + a text line of states). key = ?connectors= value; spec = what the controls show;
  // the states are computed from the spec (source state + the banks connectors.js really seeds), never hard-coded.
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
  // Option = name + (list only) a gray line naming the states (Andrian 2026-12-24: no status icons / glyph chips in scenario
  // panels; text only). The trigger shows the name alone (in-[el-selectedcontent]:hidden).
  // Short label of a Connectors combination no quick preset matches (Andrian 2026-12-24: the pill read "Custom"), the
  // Configuration style: "ERP connected · 1 bank", "API current · 2 banks (1 needs action)", "No data source".
  function connComboLabel(sp, c) {
    var k = c.demoBankCounts(sp), n = k.connected + k.action;
    var src = sp.src === "erp" ? "ERP " + (sp.erp === "pending" ? "pending" : "connected") : sp.src === "api" ? "API current" : sp.src === "batch" ? "Batch current" : "No data source";
    var banks = !n ? "no bank" : n + (n === 1 ? " bank" : " banks") + (k.action ? (n === 1 ? " needs action" : " (" + k.action + " needs action)") : "");
    return src + " · " + banks;
  }
  function scnPresetCells(q, icon, c) {
    var s = q.spec, k = c.demoBankCounts(s);
    var src = s.src === "none" ? "" : s.src === "erp" ? "ERP " + (s.erp === "pending" ? "pending" : "connected") : s.src === "api" ? "API current" : "Batch current";
    var n = k.connected + k.action, parts = [k.connected ? k.connected + " connected" : "", k.action ? k.action + " needs action" : ""].filter(Boolean);
    var banks = !n ? "" : n === 1 ? "1 bank " + (k.connected ? "connected" : "needs action") : n + " banks: " + parts.join(", ");
    var line = [src, banks].filter(Boolean).join(" · ");
    return '<span class="flex w-full min-w-0 flex-col font-medium group-aria-selected/option:font-semibold">' +
      '<span class="truncate" title="' + esc(q.label) + '">' + esc(q.label) + "</span>" +
      (line ? '<span class="truncate text-xs/4 font-normal text-tertiary in-[el-selectedcontent]:hidden">' + esc(line) + "</span>" : "") + "</span>";
  }
  function scnPresetsHtml(sp, c) {
    var icon = c.demoIcon;
    var cur = SCN_PRESETS.filter(function (q) { var s = q.spec; return !!sp && sp.src === s.src && sp.erp === s.erp && sp.n === s.n && sp.bank === s.bank; })[0];
    if (cur && cur.spec.src === "none") cur = null; // None + 0 banks: the trigger keeps its placeholder
    return '<el-select id="se-scn-quick" data-se-scn-quick name="se-scn-quick-select"' + (cur ? ' value="' + esc(cur.key) + '"' : "") + ' class="block">' +
      '<button type="button" aria-labelledby="se-scn-quick-label" class="' + SCN_SEL_TRIGGER + '">' +
      '<el-selectedcontent class="col-start-1 row-start-1 flex min-w-0 items-center pr-6">' +
      // A running combination no preset matches reads "Custom" (as the pill), never a blank prompt (2026-12-24).
      (cur ? scnPresetCells(cur, icon, c) : sp && sp.src !== "none" || sp && sp.n ? '<span class="truncate">' + esc(connComboLabel(sp, c)) + "</span>" : '<span class="truncate text-gray-400 dark:text-gray-500">Choose a quick scenario</span>') + "</el-selectedcontent>" + SCN_SEL_CHEVRON + "</button>" +
      '<el-options anchor="bottom start" popover class="' + SCN_SEL_OPTIONS + '">' +
      SCN_PRESETS.map(function (q) { return '<el-option value="' + q.key + '" class="' + SCN_SEL_OPTION + '">' + scnPresetCells(q, icon, c) + "</el-option>"; }).join("") +
      "</el-options></el-select>";
  }

  // Quick scenario dropdown with option groups (Andrian 2026-12-08: Financial and Cross-Border panels "structured like the
  // Connectors scenario panel"): the Connectors el-select (SCN_SEL_*), options grouped under small uppercase headings,
  // option = name only (text, 2026-12-24). kind: "fin" | "cb" (change → finApply / cbApply). Hidden presets
  // (deep link only) are not listed; while one runs the trigger shows its name.
  function scnGroupedSelect(kind, items, curKey, tabLabel) {
    var cells = function (q) {
      // Text only (Andrian 2026-12-24 "consistent everywhere": no status icons in scenario panels); the tab state the preset
      // leaves stays for screen readers.
      return '<span class="flex w-full min-w-0 items-center font-medium group-aria-selected/option:font-semibold">' +
        '<span class="truncate" title="' + esc(q.label) + '">' + esc(q.label) + '<span class="sr-only">, ' + esc(tabLabel[q.tab] || "") + "</span></span></span>";
    };
    var cur = items.filter(function (q) { return q.key === curKey; })[0];
    var listed = items.filter(function (q) { return !q.hidden; });
    var groups = [];
    listed.forEach(function (q) {
      var g = groups.filter(function (x) { return x.name === q.group; })[0];
      if (!g) groups.push((g = { name: q.group || "", items: [] }));
      g.items.push(q);
    });
    // Same order as the panel's groups (2026-12-24): the main / tab groups first, "Added after submit" last.
    groups.sort(function (a, b) { return (/^added after submit$/i.test(a.name) ? 1 : 0) - (/^added after submit$/i.test(b.name) ? 1 : 0); });
    return '<el-select id="se-scn-quick-' + kind + '" data-se-scn-select="' + kind + '" name="se-scn-quick-' + kind + '"' + (cur && !cur.hidden ? ' value="' + esc(cur.key) + '"' : "") + ' class="block">' +
      '<button type="button" aria-labelledby="se-scn-quick-label" class="' + SCN_SEL_TRIGGER + '">' +
      '<el-selectedcontent class="col-start-1 row-start-1 flex min-w-0 items-center pr-6">' +
      (cur ? cells(cur) : '<span class="truncate text-gray-400 dark:text-gray-500">Choose a quick scenario</span>') + "</el-selectedcontent>" + SCN_SEL_CHEVRON + "</button>" +
      '<el-options anchor="bottom start" popover class="' + SCN_SEL_OPTIONS.replace("max-h-64", "max-h-80") + '">' +
      groups.map(function (g) {
        return '<div role="presentation" class="px-3 pt-3 pb-1.5 text-xs/5 font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">' + esc(g.name) + "</div>" +
          g.items.map(function (q) { return '<el-option value="' + esc(q.key) + '"' + (q.node ? ' data-figma="' + esc(q.node) + '"' : "") + ' class="' + SCN_SEL_OPTION + '">' + cells(q) + "</el-option>"; }).join("");
      }).join("") +
      "</el-options></el-select>";
  }

  // Manual sections of the Financial / Cross-Border panels: segmented controls (scnSegmented) whose every option is an
  // existing preset key. SCN_SEG[name][value] = preset key; segOf(kind, key) = which option each control shows for a preset.
  var SCN_SEG = {
    "fin-proc": { picker: "picker", prysym: "prysym-no", own: "own", discard: "discard" }, // discard: section controls only (secHtml)
    "fin-own": { empty: "own", filled: "own-filled" },
    "fin-ans": { no: "prysym-no", yes: "prysym-yes", filled: "prysym-filled", missing: "missing" },
    "fin-terms": { none: "att-none", reviewed: "terms-agreed", accepted: "terms-accepted", signer: "signer-filled", sent: "terms-sent" },
    // Transactional "Form" (QA 2026-12-29: the Business Information / Financial wording and order) + "Activities" (No = the
    // Complete preset, Yes = every field filled with YES picked).
    "cb-tx": { empty: "empty", partial: "partial", missing: "missing", complete: "complete" },
    "cb-act": { no: "complete", yes: "yes" },
    // "Added after submit" (Andrian 2026-12-08, first manual section): Off = the same state before submit.
    // Form (Andrian 2026-12-24, Business Information's wording): fills only Financial, keeps the status.
    "fin-form": { empty: "picker", partial: "prysym-filled", missing: "missing", complete: "complete" },
    "fin-late": { off: "picker", "new": "added", left: "added-left", filled: "added-ready" },
    "cb-late": { off: "empty", "new": "late", left: "late-left", filled: "late-ready" }
  };
  // Off from a late preset goes to its own non-late counterpart (late → empty form, late-left → missing / partial, late-ready → complete).
  var SCN_LATE_OFF = { fin: { added: "picker", "added-left": "missing", "added-ready": "complete" }, cb: { late: "empty", "late-left": "partial", "late-ready": "complete" } };
  var SCN_SEG_KIND = { "fin-form": "fin", "fin-proc": "fin", "fin-own": "fin", "fin-ans": "fin", "fin-terms": "fin", "cb-tx": "cb", "cb-act": "cb", "fin-late": "fin", "cb-late": "cb" };
  function segOf(key) {
    var out = {};
    Object.keys(SCN_SEG).forEach(function (n) { Object.keys(SCN_SEG[n]).forEach(function (v) { if (SCN_SEG[n][v] === key) out[n] = v; }); });
    if (/^(own|own-filled|industry|pay-new|pay-bank)$/.test(key || "")) out["fin-proc"] = "own";
    if (/^(search|own-picked)$/.test(key || "")) out["fin-proc"] = "picker";
    if (out["fin-ans"] || out["fin-terms"]) out["fin-proc"] = "prysym";
    // Every Financial preset shows its Processor (2026-12-24: no group left blank while a scenario runs): the processor the
    // preset seeds (merchant-services.js scenarioFin) — picker presets, Prysym USA (= the recommended "bluesnap") for the rest.
    if (/^(added|added-left)$/.test(key || "")) out["fin-proc"] = "picker";
    if (/^(discard|missing|complete|added-ready|att-none|terms-review|terms-reviewed|signer-empty)$/.test(key || "")) out["fin-proc"] = "prysym";
    // The Terms presets are built on the "Filled + uploads" answers.
    if (/^(att-none|terms-review|terms-reviewed|terms-agreed|terms-accepted|signer-empty|signer-filled|terms-sent)$/.test(key || "")) out["fin-ans"] = "filled";
    // The answer presets have no attestation yet: Terms "Not answered".
    if (/^(prysym-no|prysym-yes|prysym-filled|missing)$/.test(key || "")) out["fin-terms"] = "none";
    // "Added after submit" (Andrian 2026-12-08: a segment is picked only when the preset maps to it): late presets → their
    // segment; "No" only while a non-late preset of the same panel is picked in another section; nothing else → none.
    if (key === "yes") out["cb-tx"] = "complete"; // Activities Yes: the form is complete too
    var late = { late: "new", "late-left": "left", "late-ready": "filled", added: "new", "added-left": "left", "added-ready": "filled" }[key];
    if (late) {
      out["fin-late"] = out["cb-late"] = late;
      // Transactional panel (no Quick scenario): the form state the late preset seeds shows in the Transactional section.
      if (SCN_LATE_OFF.cb[key]) out["cb-tx"] = SCN_LATE_OFF.cb[key];
    } else {
      if (out["fin-proc"] || out["fin-own"] || out["fin-ans"] || out["fin-terms"]) out["fin-late"] = "off";
      if (out["cb-tx"]) out["cb-late"] = "off";
    }
    if (out["cb-tx"] === "complete" && !out["cb-act"]) out["cb-act"] = "no";
    return out;
  }
  // "Added after submit" segmented: No | New | Incomplete | Filled — text only (Andrian 2026-12-24: no icons inside segmented
  // options anywhere; the dot / "!" / check were removed). "No" (not "Off") + a helper line under the control.
  function scnLateSection(kind, key) {
    return scnSection("Added after submit", scnSegmented(kind + "-late", "Added after submit", [
        ["off", "No"], ["new", "New"], ["left", "Incomplete"], ["filled", "Filled"]
      ], segOf(key)[kind + "-late"]) + scnNote("No = the add-on was part of the original application."));
  }
  // Scenario panels, one rule set (Andrian 2026-12-24 "they're not consistent"): title = the tab's own name + " scenario";
  // groups = scnSection (h3 + controls, py-4, divide-y between); a group's hint sits ONLY under its control (scnNote: 8 px
  // below it = mt-2 in the gap-3 stack, text-xs/4 text-tertiary); icons inside options only where the option is a tab state
  // (Added after submit: New / Incomplete / Filled, the tab bar's icons); order = main state group, tab-specific groups,
  // Added after submit, View last (Quick scenario, a shortcut over the same states, closes the list where a panel has one).
  function scnNote(t) { return '<p class="-mt-1 text-xs/4 text-tertiary">' + t + "</p>"; }
  /**
   * A list of described states as a select (Submit Connectors / Scenario, 2026-12-24): the Quick scenario trigger + menu,
   * option = label + a text-tertiary hint line (list only), the picked one's hint as scnNote under it. Text only.
   * items = [[value, label, hint]]; change → data-se-sub-select = the subChange name.
   */
  function scnHintSelect(name, labelId, items, value, placeholder) {
    var cur = items.filter(function (x) { return x[0] === value; })[0];
    var cell = function (x) {
      return '<span class="flex w-full min-w-0 flex-col font-medium group-aria-selected/option:font-semibold">' +
        '<span class="truncate" title="' + esc(x[1]) + '">' + esc(x[1]) + "</span>" +
        (x[2] ? '<span class="truncate text-xs/4 font-normal text-tertiary in-[el-selectedcontent]:hidden">' + esc(x[2]) + "</span>" : "") + "</span>";
    };
    return '<el-select id="se-scn-' + name + '" data-se-sub-select="' + name + '"' + (cur ? ' value="' + esc(cur[0]) + '"' : "") + ' class="block">' +
      '<button type="button" aria-labelledby="' + labelId + '" class="' + SCN_SEL_TRIGGER + '">' +
      '<el-selectedcontent class="col-start-1 row-start-1 flex min-w-0 items-center pr-6">' +
      (cur ? cell(cur) : '<span class="truncate text-gray-400 dark:text-gray-500">' + esc(placeholder || "Choose a scenario") + "</span>") + "</el-selectedcontent>" + SCN_SEL_CHEVRON + "</button>" +
      '<el-options anchor="bottom start" popover class="' + SCN_SEL_OPTIONS.replace("max-h-64", "max-h-80") + '">' +
      items.map(function (x) { return '<el-option value="' + esc(x[0]) + '"' + (x[3] ? " " + x[3] : "") + ' class="' + SCN_SEL_OPTION + '">' + cell(x) + "</el-option>"; }).join("") +
      "</el-options></el-select>" + (cur && cur[2] ? scnNote(esc(cur[2])) : "");
  }
  function scnTitle(tabId) { return esc(((tabById(tabId) || {}).title || tabId)) + " scenario"; }
  function scnSection(title, inner) {
    return '<section class="flex flex-col gap-2 py-4"><h3 class="text-sm/5 font-semibold text-gray-900 dark:text-white">' + title + '</h3><div class="flex flex-col gap-3">' + inner + "</div></section>";
  }

  function connectorsDemoHtml() {
    var c = connectorsDemoApi();
    if (!c || state.activeTab !== "connectors") return "";
    var params = new URLSearchParams(window.location.search);
    var sp = c.demoSpec(); // null = My data
    var demo = !!sp || !!cbFxCurrent(); // an FX preset (Cross-Border) runs: Demo, its segments picked in "FX provider"
    var cur = sp || { src: "none", erp: null, n: 0, bank: null };
    var isOpen = false;
    try { isOpen = window.sessionStorage.getItem(SCN_OPEN_KEY) === "1"; } catch (err) { /* private mode */ }
    var G = scnSection;
    // My data: every control shows, nothing picked (Andrian 2026-12-24); the first pick starts a scenario (scnChange).
    // No glyphs in the options (2026-12-24 one rule set: icons only for tab states); the Quick scenario chips keep theirs.
    // ERP status / Bank status are groups of their own (2026-12-24, one rule set: no gray sub-labels), shown when they apply;
    // Bank account covers every count a quick scenario uses (0 / 1 / 2 / 3), so a running one is always picked.
    var body = G("Data source", scnSegmented("src", "Data source", [["none", "None"], ["erp", "ERP"], ["batch", "Batch"], ["api", "API"]], sp ? cur.src : "")) +
      (cur.src === "erp" ? G("ERP status", scnSegmented("erp", "ERP status", [["pending", "Pending"], ["connected", "Connected"], ["switching", "Switching"]], cur.erp)) : "") +
      G("Bank account", scnSegmented("n", "Bank account", [["0", "0"], ["1", "1"], ["2", "2"], ["3", "3"]], sp ? String(cur.n) : "")) +
      (cur.n >= 1 ? G("Bank status", scnSegmented("bank", "Bank status", cur.n >= 2 ? [["connected", "Connected"], ["action", "Action required", "", "Action"], ["mixed", "Mixed"]] : [["connected", "Connected"], ["action", "Action required"]], cur.bank)) : "") +
      scnFxSection(G) +
      '<section class="flex flex-col gap-2 py-4"><h3 id="se-scn-quick-label" class="text-sm/5 font-semibold text-gray-900 dark:text-white">Quick scenario</h3>' + scnPresetsHtml(sp, c) + "</section>";
    return '<div data-se-scn class="relative flex flex-col items-start">' +
      '<div data-se-scn-panel role="dialog" aria-labelledby="se-scn-title"' + (isOpen ? "" : " hidden") + ' class="absolute top-full left-0 z-10 mt-2 flex max-h-[calc(100dvh-12.5rem)] w-96 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-gray-900/10 dark:bg-gray-800 dark:ring-white/10">' +
      '<div class="flex shrink-0 items-center gap-3 border-b border-gray-200 px-4 py-3 dark:border-white/10">' +
      '<span aria-hidden="true" class="flex size-8 shrink-0 items-center justify-center rounded-md max-sm:hidden bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300">' + SCN_SLIDERS + "</span>" +
      '<div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">' +
      '<h2 id="se-scn-title" class="text-sm/5 font-semibold text-gray-900 dark:text-white">' + scnTitle("connectors") + "</h2>" +
      '<span class="inline-flex shrink-0 items-center rounded-full bg-gray-100 px-2 text-xs/4 font-medium text-gray-600 dark:bg-white/10 dark:text-gray-300">Prototype</span></div>' +
      '<p class="text-xs/4 text-gray-500 dark:text-gray-400">' + scnSubtitle(demo) + "</p></div>" +
      '<button type="button" data-se-scn-close aria-label="Close" class="' + SCN_CLOSE + '">' + SCN_X + "</button></div>" +
      '<div class="flex min-h-0 flex-col divide-y divide-gray-200 overflow-y-auto px-4 dark:divide-white/10">' + body + "</div>" + scnResetHtml("connectors", demo) + "</div>" +
      scnToggle("se-demo-connectors-btn", isOpen, "Connectors", !demo ? SCN_NONE : (function () {
        var q = SCN_PRESETS.filter(function (x) { var t = x.spec; return !!sp && sp.src === t.src && sp.erp === t.erp && sp.n === t.n && sp.bank === t.bank; })[0];
        return q ? q.label : cbFxCurrent() ? cbFxCurrent().label : connComboLabel(sp, c);
      })()) + "</div>";
  }

  // Financial scenario (Andrian 2026-12-07 "Fă și aici scenarii cum avem la connectors"): the same button + panel, shown only
  // on the Financial tab. Manual sections + Quick scenario (presets from merchant-services.js, one per Figma
  // frame — the states are frames, not combinations, so no segmented controls). Every pick reloads with ?financial=<key>.
  function financialDemoApi() {
    var f = window.SmartEnrollFinancial;
    return f && f.scenarios && f.demoKey ? f : null;
  }

  var FIN_FORM_LABEL = { empty: "Empty", partial: "Partial", missing: "Missing", complete: "Complete" };
  var FIN_TAB_LABEL = { progress: "Financial tab in progress", complete: "Financial tab complete", new: "Financial tab new", attention: "Financial tab needs attention" };

  function financialDemoHtml() {
    var f = financialDemoApi();
    if (!f || state.activeTab !== "financial") return "";
    var key = f.demoKey(); // null = My data
    var cur = key ? f.scenarios.filter(function (q) { return q.key === key; })[0] : null;
    var isOpen = false;
    try { isOpen = window.sessionStorage.getItem(SCN_OPEN_KEY) === "1"; } catch (err) { /* private mode */ }
    // My data (cur null): the same sections, nothing picked (Andrian 2026-12-24); every option is a preset key (SCN_SEG).
    var body = (function () {
        // Same structure as the Connectors panel: manual sections, then Quick scenario (Andrian 2026-12-08).
        var sg = segOf(cur ? cur.key : null);
        // Order (2026-12-24 one rule set): main state group (Processor), its sub-groups, Added after submit, Quick scenario last.
        return scnSection("Form", scnSegmented("fin-form", "Form", [["empty", "Empty"], ["partial", "Partial"], ["missing", "Missing"], ["complete", "Complete"]], sg["fin-form"] || "")) +
          scnSection("Processor", scnSegmented("fin-proc", "Processor", [["picker", "Picker"], ["prysym", "Prysym USA"], ["own", "Own processor", "", "Own"]], sg["fin-proc"] || "") +
            (sg["fin-proc"] === "own" ? scnSegmented("fin-own", "Own processor", [["empty", "Empty"], ["filled", "Filled"]], sg["fin-own"] || "") : "")) +
          // Answers / Terms: only for the Prysym presets that set them (Complete, Change processor warning: Processor only).
          (sg["fin-proc"] === "prysym" && (!cur || sg["fin-ans"]) ? scnSection("Answers", scnSegmented("fin-ans", "Answers", [["no", "All No"], ["yes", "All Yes"], ["filled", "Filled"], ["missing", "Missing"]], sg["fin-ans"] || "")) +
            scnSection("Terms", scnSegmented("fin-terms", "Terms", [["none", "Not answered", "", "None"], ["reviewed", "Reviewed"], ["accepted", "Accepted"], ["signer", "Signer"], ["sent", "Sent"]], sg["fin-terms"] || "", "grid-cols-[repeat(5,minmax(max-content,1fr))]")) : "") +
          scnLateSection("fin", cur ? cur.key : null) +
          '<section class="flex flex-col gap-2 py-4"><h3 id="se-scn-quick-label" class="text-sm/5 font-semibold text-gray-900 dark:text-white">Quick scenario</h3>' +
          scnGroupedSelect("fin", f.scenarios, cur ? cur.key : null, FIN_TAB_LABEL) + "</section>";
      })();
    return '<div data-se-scn class="relative flex flex-col items-start">' +
      '<div data-se-scn-panel role="dialog" aria-labelledby="se-scn-title"' + (isOpen ? "" : " hidden") + ' class="absolute top-full left-0 z-10 mt-2 flex max-h-[calc(100dvh-12.5rem)] w-96 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-gray-900/10 dark:bg-gray-800 dark:ring-white/10">' +
      '<div class="flex shrink-0 items-center gap-3 border-b border-gray-200 px-4 py-3 dark:border-white/10">' +
      '<span aria-hidden="true" class="flex size-8 shrink-0 items-center justify-center rounded-md max-sm:hidden bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300">' + SCN_SLIDERS + "</span>" +
      '<div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">' +
      '<h2 id="se-scn-title" class="text-sm/5 font-semibold text-gray-900 dark:text-white">' + scnTitle("financial") + "</h2>" +
      '<span class="inline-flex shrink-0 items-center rounded-full bg-gray-100 px-2 text-xs/4 font-medium text-gray-600 dark:bg-white/10 dark:text-gray-300">Prototype</span></div>' +
      '<p class="text-xs/4 text-gray-500 dark:text-gray-400">' + scnSubtitle(!!cur) + "</p></div>" +
      '<button type="button" data-se-scn-close aria-label="Close" class="' + SCN_CLOSE + '">' + SCN_X + "</button></div>" +
      '<div class="flex min-h-0 flex-col divide-y divide-gray-200 overflow-y-auto px-4 dark:divide-white/10">' + body + "</div>" + scnResetHtml("fin", !!cur) + "</div>" +
      // A Form preset reads as its option name (QA 2026-12-29: was "Processor picker" / "Filled + uploads").
      scnToggle("se-demo-financial-btn", isOpen, "Financial", !cur ? SCN_NONE : FIN_FORM_LABEL[segOf(cur.key)["fin-form"]] || cur.label) + "</div>";
  }

  // Apply: reload with the new key (merchant-services.js seeds it on load; the shell keeps / restores the user's data); null = My data.
  function finApply(key, keepOpen) {
    if (!key) { scnReset(null, "connectors"); return; }
    var url = new URL(window.location.href);
    url.searchParams.delete("open");
    url.searchParams.set("financial", key); // other tabs' scenarios stay (they stack)
    demoNoteLast("financial");
    url.searchParams.set("tab", "financial");
    try { window.sessionStorage.setItem(SCN_OPEN_KEY, keepOpen ? "1" : "0"); } catch (err) { /* private mode */ }
    scnReload(url);
  }

  // Transactional scenario (Cross-Border presets; named after its tab like Financial, Andrian 2026-12-08): shown on the Transactional tab only. The
  // Connectors tab always keeps its own Connectors panel, untouched by Cross-Border (Andrian: "don't break the Connectors
  // scenarios"); an FX preset opens Connectors at the FX section and the Connectors panel shows there as usual.
  // Presets from cross-border.js (one per Figma frame); every pick reloads with ?crossborder=<key>.
  function crossBorderDemoApi() {
    var c = window.SmartEnrollCrossBorder;
    return c && c.scenarios && c.demoKey && state.addons["cross-border"] ? c : null;
  }

  // The tab a preset opens on: its `open` (late-left: Ownership, as in Figma 28598:278194), else Connectors for FX presets, else Transactional.
  function cbOpenTab(q) { return q.open || (q.fx ? "connectors" : "transactional"); }

  function cbCurrent(c) {
    var key = c.demoKey(); // null = My data
    return key ? c.scenarios.filter(function (q) { return q.key === key; })[0] : null;
  }
  // FX presets (fx: true) belong to the Connectors panel; only while Cross-Border is added.
  function cbFxPresets() {
    var c = crossBorderDemoApi();
    return c ? c.scenarios.filter(function (q) { return q.fx && !q.hidden; }) : [];
  }
  function cbFxCurrent() {
    var c = crossBorderDemoApi();
    var q = c && cbCurrent(c);
    return q && q.fx ? q : null;
  }
  // Connectors panel "FX provider" section (Andrian 2026-12-08: "make the FX Provider scenarios look like this too"): the
  // Data source / Bank account pattern — main segmented + a sub-row where it applies. Each segment = one Cross-Border FX
  // preset (?crossborder=fx-…). Shown only while Cross-Border is added.
  var CB_FX_SEG = {
    "fx-none": ["none", ""], "fx-menu": ["setup", "menu"], "fx-existing": ["setup", "existing"], "fx-new": ["setup", "new"],
    "fx-progress": ["progress", "card"], "fx-details": ["progress", "details"]
  };
  var CB_FX_KEY = {
    fx: { none: "fx-none", setup: "fx-menu", progress: "fx-progress" },
    "fx-step": { menu: "fx-menu", existing: "fx-existing", "new": "fx-new" },
    "fx-view": { card: "fx-progress", details: "fx-details" }
  };
  function scnFxSection(G) {
    if (!cbFxPresets().length) return "";
    var q = cbFxCurrent();
    // No FX preset: the user's own FX state is picked (QA 2026-12-29) — In progress (card) once a request was sent, else
    // Not started (the menu / dialogs are moments, not states).
    var own = function () {
      var c = window.SmartEnrollCrossBorder, fx = c && c.getFx ? c.getFx() : {};
      return fx && fx.monex && fx.monex.status === "in-progress" ? ["progress", "card"] : ["none", ""];
    };
    var seg = q ? CB_FX_SEG[q.key] || ["", ""] : own();
    return G("FX provider", scnSegmented("fx", "FX provider", [["none", "Not started"], ["setup", "Setup"], ["progress", "In progress"]], seg[0])) +
      (seg[0] === "setup" ? G("FX setup step", scnSegmented("fx-step", "FX setup step", [["menu", "Menu"], ["existing", "Have account"], ["new", "New account"]], seg[1])) : "") +
      (seg[0] === "progress" ? G("FX provider view", scnSegmented("fx-view", "FX provider view", [["card", "Card"], ["details", "Details"]], seg[1])) : "");
  }

  // Business Information scenario (Andrian 2026-12-08): Business Information tab only, the Transactional panel pattern —
  // "Form" + one segmented per group (no Quick scenario); presets from business-information.js
  // (SmartEnrollBusinessInfo.demo, key "<form>.<uploads>"); every pick reloads with ?bi=<key>.
  var BI_FIRST = "partial"; // My data: what the controls not picked yet take (the first scenario of the former "Scenario" segment)
  function businessInfoDemoApi() {
    var b = window.SmartEnrollBusinessInfo && window.SmartEnrollBusinessInfo.demo;
    return b && b.scenarios && b.demoKey ? b : null;
  }
  function businessInfoDemoHtml() {
    var b = businessInfoDemoApi();
    if (!b || state.activeTab !== "business-information") return "";
    var key = b.demoKey(); // null = My data
    var sp = biPanelSpec(b, key);
    var isOpen = false;
    try { isOpen = window.sessionStorage.getItem(SCN_OPEN_KEY) === "1"; } catch (err) { /* private mode */ }
    var opts = function (g) { return b.scenarios.filter(function (q) { return q.group === g; }).map(function (q) { return [q.key, q.label.replace(/ fields shown$/, "")]; }); };
    // My data (sp null): the sections of the first scenario, nothing picked (Andrian 2026-12-24).
    var shown = sp || biPanelSpec(b, BI_FIRST) || { form: "", groups: [] };
    var v = function (x) { return sp ? x : ""; };
    var body = scnSection("Form", scnSegmented("bi-form", "Form", opts("Form"), v(shown.form))) +
        shown.groups.map(function (g, i) { return scnSection(esc(g.name), scnSegmented("bi-g" + i, g.name, opts(g.name), v(g.value))); }).join("") +
        // Icon & Logo (shell, Andrian 2026-12-08): Uploaded = demo Business Icon + Logo (&biimg=on), Empty = none.
        scnSection("Icon &amp; Logo", scnSegmented("bi-img", "Icon & Logo", [["empty", "Empty"], ["uploaded", "Uploaded"]], v(biImg() ? "uploaded" : "empty"))) +
        // View (shell, Andrian 2026-12-08): Read-only = the tab as after submit (Pending Approval, Update My Details).
        scnSection("View", scnSegmented("bi-view", "View", [["edit", "Edit"], ["ro", "Read-only"]], v(biView() ? "ro" : "edit")));
    return '<div data-se-scn class="relative flex flex-col items-start">' +
      '<div data-se-scn-panel role="dialog" aria-labelledby="se-scn-title"' + (isOpen ? "" : " hidden") + ' class="absolute top-full left-0 z-10 mt-2 flex max-h-[calc(100dvh-12.5rem)] w-96 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-gray-900/10 dark:bg-gray-800 dark:ring-white/10">' +
      '<div class="flex shrink-0 items-center gap-3 border-b border-gray-200 px-4 py-3 dark:border-white/10">' +
      '<span aria-hidden="true" class="flex size-8 shrink-0 items-center justify-center rounded-md max-sm:hidden bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300">' + SCN_SLIDERS + "</span>" +
      '<div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">' +
      '<h2 id="se-scn-title" class="text-sm/5 font-semibold text-gray-900 dark:text-white">' + scnTitle("business-information") + "</h2>" +
      '<span class="inline-flex shrink-0 items-center rounded-full bg-gray-100 px-2 text-xs/4 font-medium text-gray-600 dark:bg-white/10 dark:text-gray-300">Prototype</span></div>' +
      '<p class="text-xs/4 text-gray-500 dark:text-gray-400">' + scnSubtitle(!!sp) + "</p></div>" +
      '<button type="button" data-se-scn-close aria-label="Close" class="' + SCN_CLOSE + '">' + SCN_X + "</button></div>" +
      '<div class="flex min-h-0 flex-col divide-y divide-gray-200 overflow-y-auto px-4 dark:divide-white/10">' + body + "</div>" + scnResetHtml("bi", !!sp) + "</div>" +
      scnToggle("se-demo-business-information-btn", isOpen, "Business Information", !sp ? SCN_NONE : (function () {
        var lab = function (k) { var q = b.scenarios.filter(function (x) { return x.key === k; })[0]; return q ? q.label.replace(/ fields shown$/, "") : k; };
        // Other parts only when not the plain case: Country "US"; DBA the Form's own answer (No for Complete, Not answered
        // for the others) — else "DBA: <answer>".
        return [lab(sp.form)].concat(sp.groups.filter(function (g) {
          if (g.name === "DBA") return g.value && g.value !== (sp.form === "complete" ? "no" : "unanswered");
          return g.value && g.value !== g.keys[0];
        }).map(function (g) {
          return g.name === "DBA" ? "DBA: " + lab(g.value) : lab(g.value);
        })).concat(biImg() ? ["Icon & Logo"] : []).concat(biView() ? ["Read-only"] : []).join(" · ");
      })()) + "</div>";
  }
  // Section controls (2026-12-29): instead of one panel over the tabs, each scenario group floats on the right, on the line
  // above the section it changes; the whole-tab ones (Form, Errors, Read-only, Reset) on the card's top edge. Built FROM the
  // tab's panel (same radios, values, disabled options and notes), so the scenario rules live in one place: a new panel group
  // only needs a row in SEC_PLACE (without one it goes to the card's top edge). Under 1280 px the panel stays (no room). They
  // sit in the scenario slot, never inside the tab panel: a tab re-render would drop them and a pick would count as the user's
  // own edit; scnPlaceSections lines them up. The Quick scenario lists are left out: the groups reach the same states.
  var SEC_CHIP = "flex h-8 items-center gap-1 rounded-lg bg-white p-1 text-xs/4 shadow-lg ring-1 ring-gray-900/10 dark:bg-gray-800 dark:ring-white/10";
  var SEC_LABEL = "pr-1 pl-2 font-medium whitespace-nowrap text-gray-500 dark:text-gray-400";
  var SEC_OPTION = "flex h-6 cursor-pointer items-center rounded-md px-2 font-medium whitespace-nowrap text-gray-700 hover:bg-gray-100 hover:text-gray-900 active:bg-gray-200 has-checked:bg-blue-50 has-checked:text-blue-700 has-disabled:cursor-not-allowed has-disabled:bg-transparent has-disabled:text-gray-400 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-blue-600 dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white dark:active:bg-white/15 dark:has-checked:bg-blue-400/15 dark:has-checked:text-blue-300 dark:has-focus-visible:outline-blue-500 dark:has-disabled:bg-transparent dark:has-disabled:text-gray-500";
  var SEC_RESET = "flex h-6 cursor-pointer items-center rounded-md px-2 font-medium whitespace-nowrap text-gray-700 hover:bg-gray-100 hover:text-gray-900 active:bg-gray-200 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 aria-disabled:cursor-not-allowed aria-disabled:hover:bg-transparent aria-disabled:text-gray-400 dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white dark:active:bg-white/15 dark:focus-visible:outline-blue-500 dark:aria-disabled:hover:bg-transparent dark:aria-disabled:text-gray-500";
  // Several groups at one place stack, one row each with a line between, labels and options in columns (a single long row was hard to read).
  var SEC_STACK = "grid grid-cols-[auto_auto] rounded-lg bg-white text-xs/4 shadow-lg ring-1 ring-gray-900/10 dark:bg-gray-800 dark:ring-white/10";
  var SEC_LINE = '<span aria-hidden="true" class="mx-1 h-4 w-px shrink-0 bg-gray-200 dark:bg-white/10"></span>';
  // group name (se-scn-<name>) → [place (secAnchor), label (default: the group's title), [on, off, switch label]].
  // A switch only where the group is a plain on / off; everything else = segments.
  var SEC_PLACE = {
    "bi-form": ["top"], "bi-view": ["top", "", ["ro", "edit", "Read-only"]], "bi-img": ["bi-images", "", ["uploaded", "empty", "Icon & Logo uploaded"]],
    "bi-g0": ["bi-country"], "bi-g1": ["bi-dba"],
    "own-view": ["top", "", ["ro", "edit", "Read-only"]], "own-owners": ["head", "Owners"], "own-type": ["head", "Type"], "own-share": ["head", "Share"],
    "own-country": ["own-total", "Address"], "own-total": ["own-total", "Total"], "own-doc": ["own-doc", "", ["doc", "nodoc", "Document attached"]],
    "src": ["conn-source"], "erp": ["conn-source"], "n": ["conn-bank", "Banks"], "bank": ["conn-bank", "Status"],
    "fx": ["conn-fx"], "fx-step": ["conn-fx", "Step"], "fx-view": ["conn-fx", "View"],
    "cfg-check": ["top", "", ["errors", "ok", "Errors"]], "cfg-view": ["top", "", ["ro", "edit", "Read-only"]], "cfg-form": ["cfg-form", "AP/AR"], "cfg-ep": ["cfg-ep", "Early Payment"],
    "fin-form": ["top"], "fin-late": ["head"], "fin-proc": ["fin-proc"], "fin-own": ["fin-own"], "fin-ans": ["fin-ans"], "fin-terms": ["fin-terms"],
    "bplan-check": ["top", "", ["errors", "ok", "Errors"]], "bplan-view": ["top", "", ["ro", "edit", "Read-only"]], "bplan-late": ["head"],
    "bplan-file": ["bplan-file", "", ["attached", "empty", "Plan attached"]], "bplan-creator": ["bplan-creator"],
    "cb-tx": ["top"], "cb-late": ["head"], "cb-act": ["cb-act"]
  };
  // Two layouts of the same controls, picked above the Demo switch (kept in this browser): "By section" (default) | "Menu"
  // = the one panel over the tabs. Under 1280 px only the menu, so no choice there.
  var SEC_LAYOUT_KEY = "se_demo_layout_v1"; // localStorage: "menu" | none
  function secWide() { return window.matchMedia("(min-width: 80rem)").matches; }
  function secMenu() { try { return window.localStorage.getItem(SEC_LAYOUT_KEY) === "menu"; } catch (err) { return false; } }
  function secOn() { return secWide() && !secMenu(); }
  function secLayoutHtml() {
    var opt = function (v, text, on) {
      return '<label class="' + SEC_OPTION + '"><input type="radio" name="se-demo-layout" value="' + v + '"' + (on ? " checked" : "") + ' class="sr-only">' + text + "</label>";
    };
    return '<div role="radiogroup" aria-label="Demo controls layout" class="' + SEC_CHIP + '">' + opt("menu", "Menu", secMenu()) + opt("sections", "By section", !secMenu()) + "</div>";
  }
  function secLabel(t) { return '<span aria-hidden="true" class="' + SEC_LABEL + '">' + esc(t) + "</span>"; }
  // g = { name, title, note, options: [{ value, text, checked, disabled }] } read from the panel.
  function secSegments(g, label, stacked, row) {
    // role=group, not <fieldset>: a fieldset can't be a subgrid
    return '<div data-se-sec-row role="radiogroup" aria-label="Demo: ' + esc(g.title) + '" class="' + (stacked ? "col-span-2 grid grid-cols-subgrid px-1.5 py-1" + (row ? " border-t border-gray-200 dark:border-white/10" : "") : "flex gap-1") + ' items-center">' + secLabel(label || g.title) + '<div class="flex items-center gap-1">' + g.options.map(function (o) {
      return '<label class="' + SEC_OPTION + '"' + (o.disabled && g.note ? ' title="' + esc(g.note) + '"' : "") + '><input type="radio" name="se-scn-' + g.name + '" value="' + esc(o.value) + '"' + (o.checked ? " checked" : "") + (o.disabled ? " disabled" : "") + ' class="sr-only">' + esc(o.text) + "</label>";
    }).join("") + "</div></div>";
  }
  function secSwitch(g, sw, icon) {
    var opt = function (v) { return g.options.filter(function (o) { return o.value === v; })[0] || {}; };
    var on = !!opt(sw[0]).checked, off = !on && !!opt(sw[0]).disabled;
    return '<label' + (off && g.note ? ' title="' + esc(g.note) + '"' : "") + ' class="flex h-6 items-center gap-2 rounded-md pr-1 font-medium whitespace-nowrap ' + (off ? "cursor-not-allowed text-gray-400 dark:text-gray-500" : "cursor-pointer text-gray-700 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white") + '">' + (icon ? secLabel(sw[2]) : '<span class="pl-1.5">' + esc(sw[2]) + "</span>") +
      '<span class="group relative inline-flex h-5 w-9 shrink-0 rounded-full bg-gray-200 p-0.5 inset-ring inset-ring-gray-900/5 outline-offset-2 outline-blue-600 transition-colors duration-200 ease-in-out has-checked:bg-blue-600 has-focus-visible:outline-2 has-disabled:opacity-50 motion-reduce:transition-none dark:bg-white/10 dark:inset-ring-white/10 dark:outline-blue-500 dark:has-checked:bg-blue-500">' +
      '<span class="size-4 rounded-full bg-white shadow-xs ring-1 ring-gray-900/5 transition-transform duration-200 ease-in-out group-has-checked:translate-x-4 motion-reduce:transition-none"></span>' +
      '<input type="checkbox" role="switch" name="se-scn-' + g.name + '" data-on="' + sw[0] + '" data-off="' + sw[1] + '" aria-label="Demo: ' + esc(sw[2]) + '"' + (on ? " checked" : "") + (off ? " disabled" : "") + ' class="absolute inset-0 size-full cursor-pointer appearance-none focus:outline-hidden disabled:cursor-not-allowed"></span></label>';
  }
  /** The open tab's scenario panel (its HTML) as section controls; "" when the tab has none. */
  function secHtml(panelHtml) {
    if (!panelHtml) return "";
    var t = document.createElement("template");
    t.innerHTML = panelHtml;
    var places = { top: [] };
    t.content.querySelectorAll("[data-se-scn-group]").forEach(function (f) {
      var name = f.getAttribute("data-se-scn-group"), sec = f.closest("section");
      var g = { name: name, title: f.querySelector("legend").textContent, note: [].map.call(sec ? sec.querySelectorAll("p") : [], function (p) { return p.textContent; }).join(" "),
        options: [].map.call(f.querySelectorAll("label"), function (l) {
          var i = l.querySelector("input"), full = l.querySelector(".max-sm\\:sr-only");
          return { value: i.value, text: i.value === "missing" ? "Errors" : (full || l).textContent.trim(), checked: i.hasAttribute("checked"), disabled: i.hasAttribute("disabled") };
        }) };
      // "Change processor warning" was only in Financial's Quick scenario list, left out here: an option of Processor.
      if (name === "fin-proc") {
        var warn = new URLSearchParams(window.location.search).get("financial") === "discard";
        if (warn) g.options.forEach(function (o) { o.checked = false; });
        g.options.push({ value: "discard", text: "Change warning", checked: warn });
      }
      var at = SEC_PLACE[name] || ["top"];
      (places[at[0]] = places[at[0]] || []).push(function (stacked, row) { return at[2] ? secSwitch(g, at[2], !row) : secSegments(g, at[1], stacked, row); });
    });
    var rst = t.content.querySelector("[data-se-scn-reset]");
    if (rst) { var rstHtml = '<button type="button" data-se-scn-reset="' + rst.getAttribute("data-se-scn-reset") + '"' + (rst.getAttribute("aria-disabled") === "true" ? ' aria-disabled="true"' : "") + ' aria-label="Reset this tab\'s scenario" class="' + SEC_RESET + '">' + (places.top.length ? "Reset" : "Reset this tab") + "</button>"; places.top.push(function () { return rstHtml; }); }
    try { window.sessionStorage.setItem(SCN_OPEN_KEY, "0"); } catch (err) { /* private mode */ } // a panel (narrow window) starts closed
    return Object.keys(places).map(function (k) {
      var stacked = k !== "top" && places[k].length > 1; // the card's top edge has no room for rows: one line
      return '<div data-se-sec="' + k + '" class="' + (stacked ? SEC_STACK : SEC_CHIP) + (k === "top" ? "" : " invisible absolute top-0 right-0 -translate-y-1/2") + '">' + places[k].map(function (f, i) { return f(stacked, i); }).join(stacked ? "" : SEC_LINE) + "</div>";
    }).join("");
  }
  // The line (viewport y) each place sits on, clear of the fields and buttons around it; null = section not on screen: hidden.
  function secAnchor(key, rows) { // rows = groups stacked there
    var root = document.getElementById("se-panel-" + state.activeTab);
    var q = function (s) { var e = root && root.querySelector(s); return e && e.getClientRects().length ? e : null; };
    var top = function (e, d) { return e ? e.getBoundingClientRect().top + (d || 0) : null; };
    var bottom = function (e, d) { return e ? e.getBoundingClientRect().bottom + (d || 0) : null; };
    var up = function (e, s) { return e && e.closest(s); };
    var el;
    switch (key) {
      case "head": el = document.querySelector("[data-se-title]"); return bottom(el && el.parentElement.parentElement, rows > 2 ? 18 : 0); // line under the tab's title
      case "bi-images": el = q("[data-se-bi-images]"); return top(el && el.previousElementSibling);
      case "bi-country": el = q("[data-se-bi-structure]"); return top(el && el.parentElement.parentElement.previousElementSibling);
      case "bi-dba": return bottom(up(q("[data-se-bi-dba-group]"), ".rounded-lg"), 8); // under the box: Yes / No is at its top
      case "own-total": return bottom(q("[data-own-total]"), rows > 1 ? 37 : 24);
      case "own-doc": return top(q('[data-own-upload="se-own-orgdoc"]'), -16);
      case "conn-source": return top(q("section"), rows > 1 ? -21 : -4);
      case "conn-bank": return top(q('section[aria-labelledby="sec-bank-title"]') || root && root.querySelectorAll("section")[1], rows > 1 ? -21 : -4);
      case "conn-fx": return top(q('section[aria-labelledby="sxb-fx-title"]'), rows > 1 ? -21 : -4);
      case "cfg-form": return top(q('section[aria-labelledby="se-cfg-title"]'), -4);
      case "cfg-ep": return top(q('section[aria-labelledby="se-cfg-ep-title"]'), -4);
      case "fin-proc": // the divider above the picker, or the "Current option" box
        el = q('section[aria-label="Business and Financial Information"]');
        el = el && el.nextElementSibling;
        return top(el, el && el.getBoundingClientRect().height > 4 ? -8 : 0);
      case "fin-own": return top(q('section[aria-labelledby="ms-own-processing-title"]'), -16);
      case "fin-ans": return top(q('section[aria-labelledby="ms-processing-title"]'), -16);
      case "fin-terms": return top(q("[data-ms-attestation]"), -32);
      case "bplan-file": el = q("[data-se-body] > div"); return bottom(el && el.children[0], 10);
      case "bplan-creator": el = q("[data-se-body] > div"); return bottom(el && el.children[1], 8);
      case "cb-act": el = q("[data-sxb-yn]"); return bottom(up(el, "[data-se-body] > div > div"), 8);
    }
    return null;
  }
  var secObserver = null;
  function scnPlaceSections() {
    var slot = document.querySelector('[data-se-demo-slot="scenario"]');
    if (!slot) return;
    if (!slot.querySelector("[data-se-sec]")) { slot.style.right = ""; return; }
    // Right edge = the Demo switch's (#se-demo-bar, right-4 of the window), at every width.
    var sw = document.getElementById("se-demo-switch");
    if (sw) slot.style.right = Math.round(slot.offsetParent.getBoundingClientRect().right - sw.getBoundingClientRect().right) + "px";
    var base = slot.getBoundingClientRect().top;
    slot.querySelectorAll("[data-se-sec]:not([data-se-sec=top])").forEach(function (el) {
      var y = secAnchor(el.getAttribute("data-se-sec"), el.querySelectorAll("[data-se-sec-row]").length);
      el.classList.toggle("invisible", y == null);
      if (y != null) el.style.top = Math.round(y - base) + "px";
    });
    var panels = document.querySelector("[data-se-panels]");
    if (!secObserver && panels && window.ResizeObserver) { secObserver = new ResizeObserver(scnPlaceSections); secObserver.observe(panels); }
  }

  // Reload with ?bi=<key> (null = My data); one tab demo at a time: a Financial / Cross-Border preset ends.
  // view: true = &biview=ro (read-only), false = edit, undefined = keep; img: true = &biimg=on (Icon & Logo uploaded), same.
  function biApply(key, keepOpen, view, img) {
    if (!key) { scnReset(null, "fin"); return; }
    var url = new URL(window.location.href);
    url.searchParams.delete("open");
    url.searchParams.set("bi", key); // other tabs' scenarios stay (they stack)
    demoNoteLast("bi");
    if (view === false) url.searchParams.delete("biview");
    else if (view === true) url.searchParams.set("biview", "ro");
    if (img === false) url.searchParams.delete("biimg");
    else if (img === true) url.searchParams.set("biimg", "on");
    url.searchParams.set("tab", "business-information");
    try { window.sessionStorage.setItem(SCN_OPEN_KEY, keepOpen ? "1" : "0"); } catch (err) { /* private mode */ }
    scnReload(url);
  }
  // Panel state from the API: form, the second section's group name (the first non-Form group: Country, formerly Uploads)
  // and its value (demo.spec's non-form field, so a one-part key shows its default).
  // Panel state from the API: form + one entry per other group (Country, DBA…, in scenarios order) with its value from
  // demo.spec (so a short key shows the defaults).
  function biPanelSpec(b, key) {
    if (!key) return null;
    var full = b.spec && b.spec(key);
    if (!full) return null;
    var vals = Object.keys(full).map(function (k) { return full[k]; });
    var names = [];
    b.scenarios.forEach(function (q) { if (q.group !== "Form" && names.indexOf(q.group) === -1) names.push(q.group); });
    return { form: full.form, groups: names.map(function (n) {
      var keys = b.scenarios.filter(function (q) { return q.group === n; }).map(function (q) { return q.key; });
      // A group the key leaves unset shows its "unanswered" option (BI DBA on Empty / Partial / Missing), never blank.
      var v = vals.filter(function (x) { return keys.indexOf(x) !== -1; })[0] || (keys.indexOf("unanswered") !== -1 ? "unanswered" : "");
      return { name: n, keys: keys, value: v };
    }) };
  }
  function biView() { return new URLSearchParams(window.location.search).get("biview") === "ro"; }
  function biImg() { return new URLSearchParams(window.location.search).get("biimg") === "on"; }
  function biSegment(name, value) {
    var b = businessInfoDemoApi();
    var sp = (b && (biPanelSpec(b, b.demoKey()) || biPanelSpec(b, BI_FIRST))) || { form: BI_FIRST, groups: [] };
    var view = biView(), img = biImg();
    if (name === "se-scn-bi-form") sp.form = value;
    else if (name === "se-scn-bi-view") view = value === "ro";
    else if (name === "se-scn-bi-img") img = value === "uploaded";
    else { var g = sp.groups[+name.replace("se-scn-bi-g", "")]; if (g) g.value = value; }
    // DBA "Not answered" is the Empty / Partial / Missing state: Complete always answers it (No), so the URL, the panel and
    // the pill name what really runs (QA 2026-12-29: Complete read "complete.us.unanswered", data DBA No).
    sp.groups.forEach(function (x) { if (x.name === "DBA" && x.value === "unanswered") x.value = sp.form === "complete" ? "no" : ""; });
    biApply([sp.form].concat(sp.groups.map(function (x) { return x.value; }).filter(Boolean)).join("."), true, view, img);
  }

  // Ownership scenario (Andrian 2026-12-08, "relevant for Ownership"): Ownership tab only, the Business Information panel
  // pattern — Number of owners · Owner type · Ownership share · Total breakdown · Owner address ·
  // Organization Document · View; presets from ownership.js (SmartEnrollOwnership.demo, key "<owners>.<type>.<share>.<total>.<country>.<doc>");
  // every pick reloads with ?own=<key> (&ownview=ro). Options the other picks make impossible are disabled with a note.
  var OWN_FIRST = "one.ind.ge20.under.us.nodoc"; // My data: what the controls not picked yet take
  function ownershipDemoApi() {
    var o = window.SmartEnrollOwnership && window.SmartEnrollOwnership.demo;
    return o && o.scenarios && o.demoKey && o.spec && o.allowed ? o : null;
  }
  // Read-only = Pending Approval. Over 100% exists only while an owner is typed (read-only drops the open owner): edit.
  function ownView() {
    var q = new URLSearchParams(window.location.search);
    var parts = (q.get("own") || "").split(".");
    return q.get("ownview") === "ro" && (parts.indexOf("over") === -1 || parts.indexOf("none") !== -1 || parts.indexOf("empty") !== -1);
  }
  function ownershipDemoHtml() {
    var o = ownershipDemoApi();
    if (!o || state.activeTab !== "ownership") return "";
    var key = o.demoKey(); // null = My data
    var sp = key ? o.spec(key) : null;
    var isOpen = false;
    try { isOpen = window.sessionStorage.getItem(SCN_OPEN_KEY) === "1"; } catch (err) { /* private mode */ }
    var q = function (k) { return o.scenarios.filter(function (x) { return x.key === k; })[0] || { label: k, name: k }; };
    // x.short = the phone label (scnSegmented o[3]): "Under 100%" / "Over 100%" would wrap in a 4-up row at 375.
    var opts = function (g) { return o.scenarios.filter(function (x) { return x.group === g; }).map(function (x) { return x.short ? [x.key, x.label, "", x.short] : [x.key, x.label]; }); };
    var off = function (html, values) { values.forEach(function (v) { html = html.replace('value="' + v + '" ', 'value="' + v + '" disabled '); }); return html; };
    var note = scnNote;
    // My data (sp null): the sections of the first scenario (its disabled options + notes), nothing picked (Andrian 2026-12-24).
    var my = !sp;
    var body = "";
    var label = SCN_NONE;
    var pick = function (x) { return my ? "" : x; };
    if (my) sp = o.spec(OWN_FIRST);
    if (sp) {
      // Sections in the order a user builds the breakdown; each one's options follow from the ones above.
      var none = sp.owners === "none";
      var ok = o.allowed(sp);
      var addr = !none && o.hasDetails(sp);
      var keysOf = function (g) { return o.scenarios.filter(function (x) { return x.group === g; }).map(function (x) { return x.key; }); };
      // No owners: the owner sections are disabled with nothing picked.
      var seg = function (g, name, title, value, cols) { return none ? off(scnSegmented(name, title, opts(g), "", cols), keysOf(g)) : scnSegmented(name, title, opts(g), pick(value), cols); };
      var owners = scnSegmented("own-owners", "Number of owners", opts("Owners"), pick(sp.owners)) + (none ? note("No owners: only the document and the view apply.") : "");
      var type = off(seg("Type", "own-type", "Owner type", sp.type), none || ok.mixed ? [] : ["mixed"]) + (none || ok.mixed ? "" : note("Mixed needs 2 or more owners."));
      var share = seg("Share", "own-share", "Ownership share", sp.share) + (none ? "" : note("Owner 1’s share: 20% or more adds Additional Details."));
      var total = off(seg("Total", "own-total", "Total breakdown", sp.total, "grid-cols-4"), none || ok.full ? [] : ["full", "over"]) +
        (none || ok.full ? "" : note("1 owner under 20% can’t reach 100%."));
      var country = addr ? off(scnSegmented("own-country", "Owner address", opts("Country"), pick(sp.country), "grid-cols-4"), ok.multi ? [] : ["multi"]) +
          (ok.multi ? "" : note("Mixed needs 2 or more owners with Additional Details."))
        : off(scnSegmented("own-country", "Owner address", opts("Country"), "", "grid-cols-4"), keysOf("Country")) + (none ? "" : note("No owner at 20% or more, so no address."));
      var roOff = !none && sp.total === "over";
      var viewSeg = scnSegmented("own-view", "View", [["edit", "Edit"], ["ro", "Read-only"]], pick(ownView() ? "ro" : "edit"));
      if (roOff) viewSeg = off(viewSeg, ["ro"]) + note("Over 100% exists only while an owner is being edited.");
      // No owners (2026-12-24): the owner groups don't apply, so they are not shown (no blank group while a scenario runs).
      body += scnSection("Number of owners", owners) + (none ? "" : scnSection("Owner type", type) + scnSection("Ownership share", share) +
        scnSection("Total breakdown", total) + scnSection("Owner address", country)) +
        scnSection("Organization Document", scnSegmented("own-doc", "Organization Document", opts("Document"), pick(sp.doc))) +
        scnSection("View", viewSeg);
      // Toggle: owners count + the Total, then only what differs from the plain case (Individual, Owner 1 20%+, US, the
      // default document, Edit), in panel order — e.g. "2 owners · Mixed · 100%", "1 owner · Over 100%".
      if (!my) label = (none ? ["No owners"] : [q(sp.owners).name, sp.type !== "ind" ? q(sp.type).name : "", sp.share === "lt20" ? q("lt20").name : "", q(sp.total).name, addr && sp.country !== "us" ? q(sp.country).name : ""])
        .concat([sp.doc !== o.defaultDoc(sp) ? q(sp.doc).name : "", ownView() ? "Read-only" : ""])
        .filter(Boolean).join(" · ");
    }
    return '<div data-se-scn class="relative flex flex-col items-start">' +
      '<div data-se-scn-panel role="dialog" aria-labelledby="se-scn-title"' + (isOpen ? "" : " hidden") + ' class="absolute top-full left-0 z-10 mt-2 flex max-h-[calc(100dvh-12.5rem)] w-96 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-gray-900/10 dark:bg-gray-800 dark:ring-white/10">' +
      '<div class="flex shrink-0 items-center gap-3 border-b border-gray-200 px-4 py-3 dark:border-white/10">' +
      '<span aria-hidden="true" class="flex size-8 shrink-0 items-center justify-center rounded-md max-sm:hidden bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300">' + SCN_SLIDERS + "</span>" +
      '<div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">' +
      '<h2 id="se-scn-title" class="text-sm/5 font-semibold text-gray-900 dark:text-white">' + scnTitle("ownership") + "</h2>" +
      '<span class="inline-flex shrink-0 items-center rounded-full bg-gray-100 px-2 text-xs/4 font-medium text-gray-600 dark:bg-white/10 dark:text-gray-300">Prototype</span></div>' +
      '<p class="text-xs/4 text-gray-500 dark:text-gray-400">' + scnSubtitle(!my) + "</p></div>" +
      '<button type="button" data-se-scn-close aria-label="Close" class="' + SCN_CLOSE + '">' + SCN_X + "</button></div>" +
      '<div class="flex min-h-0 flex-col divide-y divide-gray-200 overflow-y-auto px-4 dark:divide-white/10">' + body + "</div>" + scnResetHtml("own", !my) + "</div>" +
      scnToggle("se-demo-ownership-btn", isOpen, "Ownership", label) + "</div>";
  }
  // Reload with ?own=<key> (null = My data); one tab demo at a time: a Financial / Cross-Border / Business Information preset
  // ends. view: true = &ownview=ro, false = edit, undefined = keep.
  function ownApply(key, keepOpen, view) {
    if (!key) { scnReset(null, "bi"); return; }
    var url = new URL(window.location.href);
    url.searchParams.delete("open");
    url.searchParams.set("own", key); // other tabs' scenarios stay (they stack)
    demoNoteLast("own");
    if (view === false) url.searchParams.delete("ownview");
    else if (view === true) url.searchParams.set("ownview", "ro");
    url.searchParams.set("tab", "ownership");
    try { window.sessionStorage.setItem(SCN_OPEN_KEY, keepOpen ? "1" : "0"); } catch (err) { /* private mode */ }
    scnReload(url);
  }
  function ownSegment(name, value) {
    var o = ownershipDemoApi();
    if (!o) return;
    var sp = (o.demoKey() && o.spec(o.demoKey())) || o.spec(OWN_FIRST);
    var view = ownView();
    var part = name.replace("se-scn-own-", "");
    if (part === "view") view = value === "ro";
    else if (part === "total") {
      // A new Total takes its own default document (100% = attached), like a whole preset.
      sp.total = value;
      sp.doc = o.defaultDoc(sp);
    } else if (part === "owners" || part === "type" || part === "share" || part === "country" || part === "doc") sp[part] = value;
    if (sp.owners !== "none" && sp.total === "over") view = false;
    ownApply(o.specKey(sp), true, view); // specKey coerces an impossible mix (1 owner + Mixed → Individual, …)
  }

  // Configuration and Business Plan scenarios (2026-12-15): the Ownership panel pattern — one
  // segmented per section in the order a user meets them, options the sections above make impossible disabled with a
  // one-line note; presets from configuration.js (SmartEnrollConfiguration.demo) / merchant-services.js
  // (SmartEnrollBusinessPlan.demo); every pick reloads with ?cfg=<key> / ?bplan=<key>. Section titles + labels TODO(confirm).
  var TAB_DEMO_UI = {
    // first = what the controls not picked yet take on My data (the former "Scenario" segment's first scenario).
    cfg: { title: "Configuration scenario", name: "Configuration", btn: "se-demo-configuration-btn", first: "empty.ok.edit" },
    bplan: { title: "Business Plan scenario", name: "Business Plan", btn: "se-demo-business-plan-btn", first: "empty.notstarted.ok.edit" },
  };
  function tabDemoApi(param) {
    var w = param === "cfg" ? window.SmartEnrollConfiguration : window.SmartEnrollBusinessPlan;
    var d = w && w.demo;
    return d && d.scenarios && d.demoKey && d.spec && d.specKey ? d : null;
  }
  // The scenario of the tab on screen (Configuration / Business Plan), null on any other tab.
  function tabDemoShown() {
    return state.activeTab === "configuration" ? "cfg" : state.activeTab === "business-plan" ? "bplan" : null;
  }
  function tabScenarioDemoHtml() {
    var param = tabDemoShown();
    var a = param && tabDemoApi(param);
    if (!a) return "";
    var ui = TAB_DEMO_UI[param];
    var key = a.demoKey(); // null = My data
    var sp = key ? a.spec(key) : null;
    var isOpen = false;
    try { isOpen = window.sessionStorage.getItem(SCN_OPEN_KEY) === "1"; } catch (err) { /* private mode */ }
    var opts = function (g) { return a.scenarios.filter(function (x) { return x.group === g; }).map(function (x) { return x.short ? [x.key, x.label, "", x.short] : [x.key, x.label]; }); };
    var lab = function (k) { var q = a.scenarios.filter(function (x) { return x.key === k; })[0]; return q ? q.label : k; };
    var off = function (html, values) { values.forEach(function (v) { html = html.replace('value="' + v + '" ', 'value="' + v + '" disabled '); }); return html; };
    var note = scnNote;
    // My data (sp null): the first scenario's sections (disabled options + notes), nothing picked (Andrian 2026-12-24).
    var my = !sp;
    if (my) sp = a.spec(ui.first);
    var pick = function (x) { return my ? "" : x; };
    var body = "";
    var label = SCN_NONE;
    if (sp && param === "cfg") {
      // Two form groups (Andrian 2026-12-24): Payment Preferences (AP/AR) and, only while Supply Chain Financing is added,
      // Early Payment (Supply Chain Financing). Validation / View apply to both.
      var scf = !!(a.earlyPayment && a.earlyPayment());
      var epSt = a.ep ? a.ep(sp) : sp.form;
      var epOpts = opts("Early Payment").map(function (o) { return [o[0].slice(3)].concat(o.slice(1)); });
      var roOk = sp.form === "filled" && sp.check !== "errors" && (!scf || epSt === "filled");
      var errNote = !scf ? (sp.form === "filled" ? "Errors: Max. below Min. (the saved account stays)." : "Errors: no account and Max. below Min.")
        : "Errors: shown in the filled section(s); in both when neither is filled.";
      body += scnSection("Payment Preferences (AP/AR)", scnSegmented("cfg-form", "Payment Preferences (AP/AR)", opts("Form"), pick(sp.form))) +
        (scf ? scnSection("Early Payment (Supply Chain Financing)", scnSegmented("cfg-ep", "Early Payment (Supply Chain Financing)", epOpts, pick(epSt))) : "") +
        scnSection("Validation", scnSegmented("cfg-check", "Validation", opts("Validation"), pick(sp.check)) + note(errNote)) +
        scnSection("View", (roOk ? scnSegmented("cfg-view", "View", opts("View"), pick(sp.view)) : off(scnSegmented("cfg-view", "View", opts("View"), pick(sp.view)), ["ro"]) +
          note(scf ? "Read-only needs both sections filled, without errors (as submitted)." : "Read-only needs a filled form without errors (as submitted).")));
      var formLab = scf ? "AP/AR " + lab(sp.form).toLowerCase() + " · SCF " + epSt : lab(sp.form);
      if (!my) label = [formLab, sp.check === "errors" ? "Errors" : "", sp.view === "ro" ? "Read-only" : ""].filter(Boolean).join(" · ");
    }
    if (sp && param === "bplan") {
      var att = sp.file === "attached";
      var roOk2 = att && sp.creator === "notstarted" && !sp.late;
      body += scnSection("Business Plan file", scnSegmented("bplan-file", "Business Plan file", opts("File"), pick(sp.file))) +
        scnSection("Plan creator", scnSegmented("bplan-creator", "Plan creator", opts("Creator"), pick(sp.creator)) +
          note("In progress opens the creator at Step 3 of 5; Done on its last screen.")) +
        scnSection("Validation", (att ? off(scnSegmented("bplan-check", "Validation", opts("Validation"), pick(sp.check)), ["errors"]) + note("A plan is attached: nothing is missing.")
          : scnSegmented("bplan-check", "Validation", opts("Validation"), pick(sp.check)))) +
        // Added after submit (Andrian 2026-12-24, per tab, the Financial group): only Business Plan; after its own groups, before View.
        scnSection("Added after submit", scnSegmented("bplan-late", "Added after submit", [["off", "No"], ["new", "New"], ["left", "Incomplete"], ["filled", "Filled"]], my ? "" : sp.late || "off") +
          scnNote("No = the add-on was part of the original application.")) +
        scnSection("View", (roOk2 ? scnSegmented("bplan-view", "View", opts("View"), pick(sp.view)) : off(scnSegmented("bplan-view", "View", opts("View"), pick(sp.view)), ["ro"]) +
          note(sp.late ? "Read-only: not while the tab is new (added after submit)." : "Read-only needs the plan attached and the creator closed (as submitted).")));
      var BP_LATE_LAB = { "new": "New tab", left: "New tab incomplete", filled: "New tab filled" };
      if (!my) label = sp.late ? BP_LATE_LAB[sp.late] : [lab(sp.file), sp.creator !== "notstarted" ? "Creator " + lab(sp.creator) : "", sp.check === "errors" ? "Errors" : "", sp.view === "ro" ? "Read-only" : ""].filter(Boolean).join(" · ");
    }
    return '<div data-se-scn class="relative flex flex-col items-start">' +
      '<div data-se-scn-panel role="dialog" aria-labelledby="se-scn-title"' + (isOpen ? "" : " hidden") + ' class="absolute top-full left-0 z-10 mt-2 flex max-h-[calc(100dvh-12.5rem)] w-96 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-gray-900/10 dark:bg-gray-800 dark:ring-white/10">' +
      '<div class="flex shrink-0 items-center gap-3 border-b border-gray-200 px-4 py-3 dark:border-white/10">' +
      '<span aria-hidden="true" class="flex size-8 shrink-0 items-center justify-center rounded-md max-sm:hidden bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300">' + SCN_SLIDERS + "</span>" +
      '<div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">' +
      '<h2 id="se-scn-title" class="text-sm/5 font-semibold text-gray-900 dark:text-white">' + scnTitle(TAB_DEMOS[param].tab) + "</h2>" +
      '<span class="inline-flex shrink-0 items-center rounded-full bg-gray-100 px-2 text-xs/4 font-medium text-gray-600 dark:bg-white/10 dark:text-gray-300">Prototype</span></div>' +
      '<p class="text-xs/4 text-gray-500 dark:text-gray-400">' + scnSubtitle(!my) + "</p></div>" +
      '<button type="button" data-se-scn-close aria-label="Close" class="' + SCN_CLOSE + '">' + SCN_X + "</button></div>" +
      '<div class="flex min-h-0 flex-col divide-y divide-gray-200 overflow-y-auto px-4 dark:divide-white/10">' + body + "</div>" + scnResetHtml(param, !my) + "</div>" +
      scnToggle(ui.btn, isOpen, ui.name, label) + "</div>";
  }
  // Reload with ?cfg= / ?bplan= <key> (null = My data); one tab demo at a time: every other tab preset ends. The panel
  // stays open unless the Business Plan creator opens over the page.
  function tabDemoApply(param, key, keepOpen) {
    if (!key) { scnReset(null, "own"); return; }
    var url = new URL(window.location.href);
    url.searchParams.delete("open");
    if (param === "bplan") url.searchParams.delete("bp"); // the Business Plan wizard step of the previous preset
    url.searchParams.set(param, key); // other tabs' scenarios stay (they stack)
    demoNoteLast(param);
    url.searchParams.set("tab", TAB_DEMOS[param].tab);
    var creator = param === "bplan" && key && /\.(progress|done)\./.test(key);
    try { window.sessionStorage.setItem(SCN_OPEN_KEY, keepOpen && !creator ? "1" : "0"); } catch (err) { /* private mode */ }
    scnReload(url);
  }
  var TAB_DEMO_PART = { "cfg-form": "form", "cfg-ep": "ep", "cfg-check": "check", "cfg-view": "view", "bplan-file": "file", "bplan-creator": "creator", "bplan-check": "check", "bplan-view": "view", "bplan-late": "late" };
  function tabDemoSegment(name, value) {
    var seg = name.replace("se-scn-", ""), param = seg.split("-")[0], a = tabDemoApi(param);
    if (!a) return;
    var sp = (a.demoKey() && a.spec(a.demoKey())) || a.spec(TAB_DEMO_UI[param].first);
    if (seg === "bplan-late") sp.late = value === "off" ? null : value;
    else {
      sp[TAB_DEMO_PART[seg]] = value;
      if (param === "bplan" && sp.late) sp.late = null; // another group picked: the tab is no longer "added after submit" (Financial's rule)
    }
    tabDemoApply(param, a.specKey(sp), true); // specKey coerces an impossible mix (Empty + Read-only → Edit, …)
  }

  // Scenario switches re-show the page with a navigation instead of reload() (2026-12-15: a reload flashed white for
  // ~100–170 ms and My data jumped to the top). location.replace(url) is a "replace" navigation, so the page's
  // cross-document view transition (@view-transition in application.html) crossfades old → new; the scroll position (page
  // and the open panel's list) is kept in SCN_VIEW_KEY and put back once on the next load, only on the same tab — a plain
  // refresh has no key and starts at the top as before. url: the new address (default: the current one).
  var SCN_VIEW_KEY = "se_demo_scenario_view";
  var secPicked = null; // the section control just used: { key, top (viewport y) }, it stays under the pointer after the switch
  function secNote(t) {
    var el = t.closest && t.closest("[data-se-sec]");
    secPicked = el ? { key: el.getAttribute("data-se-sec"), top: el.getBoundingClientRect().top } : null;
  }
  /** The new page is drawn: height and section controls unchanged for 4 frames → the crossfade may start (application.html). */
  function scnMarkDrawn() {
    var root = document.documentElement, last = "", same = 0;
    var tick = function () {
      if (root.hasAttribute("data-se-drawn")) return;
      var sig = root.scrollHeight + "|" + window.scrollY + [].map.call(document.querySelectorAll("[data-se-sec]"), function (e) { var r = e.getBoundingClientRect(); return "|" + Math.round(r.top) + "," + Math.round(r.left); }).join("");
      same = sig === last ? same + 1 : 0;
      last = sig;
      if (same >= 4) root.setAttribute("data-se-drawn", ""); else window.requestAnimationFrame(tick);
    };
    window.requestAnimationFrame(tick);
  }
  function scnReload(url) {
    var href = String(url || window.location.href);
    try {
      var list = document.querySelector("[data-se-scn-panel]:not([hidden]) .overflow-y-auto, [data-se-sub-panel]:not([hidden]) .overflow-y-auto");
      var to = new URL(href, window.location.href).searchParams.get("tab") || state.activeTab;
      window.sessionStorage.setItem(SCN_VIEW_KEY, JSON.stringify({ tab: to, from: state.activeTab, y: window.scrollY, list: list ? list.scrollTop : 0, sec: secPicked }));
    } catch (err) { /* private mode */ }
    // Same address as now (history already replaced): Chrome treats that as a reload (no view transition), so mark it.
    if (href === window.location.href) {
      var u = new URL(href);
      u.searchParams.set("v", String(Date.now() % 100000));
      href = u.toString();
    }
    window.location.replace(href);
  }
  // Once, right after the first render of a load that scnReload started (same tab only); the tab bodies can still grow
  // (data / late scripts), so it re-applies for a few frames until the page is tall enough.
  function scnRestoreView() {
    var job = null;
    try { job = JSON.parse(window.sessionStorage.getItem(SCN_VIEW_KEY) || "null"); window.sessionStorage.removeItem(SCN_VIEW_KEY); } catch (err) { /* private mode */ }
    var u = new URL(window.location.href);
    if (u.searchParams.has("v")) { u.searchParams.delete("v"); window.history.replaceState(null, "", u); }
    if (!job || job.tab !== state.activeTab || job.from !== state.activeTab) return;
    var tries = 0;
    var apply = function () {
      var y = job.y, el = job.sec && document.querySelector('[data-se-sec="' + job.sec.key + '"]:not(.invisible)');
      if (el) y = Math.max(0, Math.round(window.scrollY + el.getBoundingClientRect().top - job.sec.top)); // the used control keeps its place
      if (y !== Math.round(window.scrollY)) window.scrollTo({ top: y, behavior: "instant" });
      if (job.sec) { if (++tries < 20) window.requestAnimationFrame(apply); return; } // the tab can still grow above it
      var list = document.querySelector("[data-se-scn-panel]:not([hidden]) .overflow-y-auto, [data-se-sub-panel]:not([hidden]) .overflow-y-auto");
      if (list && job.list) list.scrollTop = job.list;
      if (Math.abs(window.scrollY - job.y) > 1 && ++tries < 60) window.requestAnimationFrame(apply);
    };
    apply();
  }

  function crossBorderDemoShown() {
    return !!crossBorderDemoApi() && state.activeTab === "transactional";
  }

  function crossBorderDemoHtml() {
    if (!crossBorderDemoShown()) return "";
    var c = crossBorderDemoApi();
    var cur = cbCurrent(c);
    var isOpen = false;
    try { isOpen = window.sessionStorage.getItem(SCN_OPEN_KEY) === "1"; } catch (err) { /* private mode */ }
    // No Quick scenario (Andrian 2026-12-08): the two sections together express every preset. My data: nothing picked.
    var ck = cur ? cur.key : null;
    var sgx = segOf(ck);
    var body = scnSection("Form", scnSegmented("cb-tx", "Form", [["empty", "Empty"], ["partial", "Partial"], ["missing", "Missing"], ["complete", "Complete"]], sgx["cb-tx"] || "")) +
      scnSection("Activities", scnSegmented("cb-act", "Activities", [["no", "No"], ["yes", "Yes"]], sgx["cb-act"] || "") +
        scnNote("Every field filled; the answer to the activities question.")) +
      scnLateSection("cb", ck); // main group first, Added after submit after it (2026-12-24)
    return '<div data-se-scn class="relative flex flex-col items-start">' +
      '<div data-se-scn-panel role="dialog" aria-labelledby="se-scn-title"' + (isOpen ? "" : " hidden") + ' class="absolute top-full left-0 z-10 mt-2 flex max-h-[calc(100dvh-12.5rem)] w-96 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-gray-900/10 dark:bg-gray-800 dark:ring-white/10">' +
      '<div class="flex shrink-0 items-center gap-3 border-b border-gray-200 px-4 py-3 dark:border-white/10">' +
      '<span aria-hidden="true" class="flex size-8 shrink-0 items-center justify-center rounded-md max-sm:hidden bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300">' + SCN_SLIDERS + "</span>" +
      '<div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">' +
      '<h2 id="se-scn-title" class="text-sm/5 font-semibold text-gray-900 dark:text-white">' + scnTitle("transactional") + "</h2>" +
      '<span class="inline-flex shrink-0 items-center rounded-full bg-gray-100 px-2 text-xs/4 font-medium text-gray-600 dark:bg-white/10 dark:text-gray-300">Prototype</span></div>' +
      '<p class="text-xs/4 text-gray-500 dark:text-gray-400">' + scnSubtitle(!!cur) + "</p></div>" +
      '<button type="button" data-se-scn-close aria-label="Close" class="' + SCN_CLOSE + '">' + SCN_X + "</button></div>" +
      '<div class="flex min-h-0 flex-col divide-y divide-gray-200 overflow-y-auto px-4 dark:divide-white/10">' + body + "</div>" + scnResetHtml("cb", !!cur) + "</div>" +
      scnToggle("se-demo-transactional-btn", isOpen, "Transactional", !cur ? SCN_NONE : (function () {
        var sg = segOf(cur.key);
        var late = { "new": "New", left: "Incomplete", filled: "Filled" }[sg["cb-late"]];
        var tx = { empty: "Empty", partial: "Partial", missing: "Missing", complete: "Complete" }[sg["cb-tx"]];
        return late || (tx && sg["cb-act"] === "yes" ? tx + " · Activities: Yes" : tx) || cur.label;
      })()) + "</div>";
  }

  // Apply: reload with the new key (cross-border.js seeds it on load; the shell keeps / restores the user's data); null = My
  // data. One tab demo at a time: a Financial preset in the URL ends. FX presets open the Connectors tab, the others Transactional.
  function cbApply(key, keepOpen) {
    if (!key) { scnReset(null, param); return; }
    var c = crossBorderDemoApi();
    var q = c ? c.scenarios.filter(function (x) { return x.key === key; })[0] : null;
    var url = new URL(window.location.href);
    url.searchParams.delete("open");
    url.searchParams.delete("fx");
    url.searchParams.set("crossborder", key); // other tabs' scenarios stay (they stack)
    demoNoteLast("crossborder");
    if (q) url.searchParams.set("tab", cbOpenTab(q));
    // The panel stays open when the preset stays on this tab (FX rows: Connectors → Connectors; late-left leaves Transactional).
    var stay = !q || cbOpenTab(q) === state.activeTab;
    try { window.sessionStorage.setItem(SCN_OPEN_KEY, keepOpen && stay ? "1" : "0"); } catch (err) { /* private mode */ }
    scnReload(url);
  }

  function scnSetOpen(bar, on, noFocus) {
    var panel = demoQ("[data-se-scn-panel]");
    var toggle = demoQ("[data-se-scn-toggle]");
    if (!panel || !toggle) return;
    panel.hidden = !on;
    toggle.setAttribute("aria-expanded", String(on));
    try { window.sessionStorage.setItem(SCN_OPEN_KEY, on ? "1" : "0"); } catch (err) { /* private mode */ }
    if (on) subSetOpen(bar, false, true); // one scenario panel at a time
    // The panel opens downward from the main card's top edge (in the page flow at every width): no reveal needed.
    if (!on && !noFocus) toggle.focus();
  }

  // Phones: the bar sits in the page flow (renderDemo), so a panel opening above its pill can start below the fold —
  // scroll the bar's end (pills + panel) into view. Floating (over the Submit dialog): nothing to do.
  function demoBarReveal(bar) {
    if (window.getComputedStyle(bar).position === "fixed") return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    bar.scrollIntoView({ block: "end", behavior: reduce ? "auto" : "smooth" });
  }

  // Apply: reload with the new key (connectors.js seeds on load and pauses / restores the saved data); null = My data.
  function scnApply(key, keepOpen) {
    if (!key) { scnReset(null, "cb"); return; }
    var url = new URL(window.location.href);
    url.searchParams.delete("open");
    url.searchParams.set("connectors", key); // other tabs' scenarios stay (they stack)
    demoNoteLast("connectors");
    url.searchParams.set("tab", "connectors");
    try { window.sessionStorage.setItem(SCN_OPEN_KEY, keepOpen ? "1" : "0"); } catch (err) { /* private mode */ }
    scnReload(url);
  }

  function scnChange(input) {
    var c = connectorsDemoApi();
    if (!c) return;
    // My data: the controls not picked yet take the first scenario's values (ERP pending, 1 bank needing action), as the
    // former "Scenario" segment started with.
    var sp = c.demoSpec() || { src: "erp", erp: "pending", n: 1, bank: "action" };
    sp = { src: sp.src, erp: sp.erp, n: sp.n, bank: sp.bank, view: null };
    var name = input.name.replace("se-scn-", "");
    if (name === "src") { sp.src = input.value; sp.erp = input.value === "erp" ? "pending" : null; }
    else if (name === "erp") sp.erp = input.value;
    else if (name === "n") { sp.n = +input.value; if (sp.n === 1 && sp.bank === "mixed") sp.bank = "connected"; if (sp.n >= 2 && !sp.bank) sp.bank = "mixed"; if (sp.n === 1 && !sp.bank) sp.bank = "connected"; }
    else if (name === "bank") sp.bank = input.value;
    scnApply(c.demoKey(sp), true);
  }


  // Submit scenario (Andrian 2026-12-04): the Connectors scenario button + panel + segmented controls, shown only while the
  // Submit dialog or its blocker is open (the bar then sits above the dialog). The controls and the Quick scenario only pick;
  // **Apply** switches the open dialog in place when only the step / signer change (same Connectors, add-ons, blocker data),
  // else reloads with ?submit=<key> (fresh seed — see syncSubmitDemo) and the dialog reopens in that state.
  // My data = no param (reload; the user's data comes back and Submit reopens on it).
  var SUB_OPEN_KEY = "se_demo_submit_open";
  // Scenarios per Submit step (Andrian 2026-12-04: "scenarios for EACH step separately"): a step selector, then that step's
  // variants (one click applies, the current one highlighted). Variants follow the Figma Submission frames (28676:83254).
  // figma = the Submission frame each variant follows (data-figma on its card); todo = not drawn, TODO(confirm).
  // Journey order (Andrian 2026-12-04): steps 1 · 2 · 3 · 4 · Waiting · Blocker; inside a step the common / happy case first,
  // then partial, then edge cases. figma = the Submission frame (R1 jLooCmHwqJcYV5p5d8BHnO) a variant follows; todo = no
  // frame of its own known here, TODO(confirm).
  var SUB_STEPS = [
    // Step 1 = two independent choices (Andrian 2026-12-04): Connectors (radio rows) × Add-ons (segmented), 7 × 3 combos;
    // variants are generated from SUB_S1_CONN × SUB_S1_ADDONS (key 1.<conn>.<addons>.me). Figma: on.none TODO(confirm),
    // pending.none 28676:94186, off.none 28676:95072, off.sc-cb 28676:95050; the rest is not drawn, TODO(confirm).
    { id: "1", label: "Step 1", matrix: true, variants: [] },
    // Step 2 = the same idea plus Information (Andrian 2026-12-04 "look how we did Step 1 and improve Step 2"): Add-ons
    // (segmented, 4) × Information (Complete · Partial · Started · Empty) × Connectors (the Step 1 rows), key 2.<conn>.<addons>.me[.<info>].
    { id: "2", label: "Step 2", matrix: true, variants: [] },
    { id: "3", label: "Step 3", variants: [
      { key: "3.on.none.ask", label: "Not answered", hint: "Are you authorized to sign?", figma: "29621:11292" },
      { key: "3.on.none.me", label: "I sign", hint: "Details on file, terms to accept.", figma: "29621:11486" },
      { key: "3.on.none.other", label: "Someone else", hint: "Request sent to the signer.", figma: "29621:29689" }
    ] },
    { id: "4", label: "Step 4", variants: [
      { key: "4.on.none.me", label: "Received", hint: "Submitted, pending approval.", figma: "28676:94930" }
    ] },
    { id: "waiting", label: "Waiting", variants: [
      { key: "waiting.on.none.other", label: "Waiting for signature", hint: "The signer hasn't signed yet.", todo: true }
    ] },
    { id: "blocker", label: "Blocker", variants: [
      { key: "blocker.on.none.me", label: "Info missing", hint: "Ownership is empty.", figma: "28676:95729" }
    ] }
  ];
  var SUB_S1_CONN = [
    // "Data source" = the Connectors tab's "Data Source Preferences" section (Andrian 2026-12-04), short for the narrow rows.
    ["on", "All connected", "Data source and bank connected."],
    ["erp", "Data source pending", "Data source pending, bank connected."],
    ["bank", "Bank needs action", "Data source connected, bank needs action."],
    ["nobank", "Bank not connected", "Data source connected, no bank yet."],
    ["nosw", "Data source not connected", "No data source yet, bank connected."],
    ["pending", "Both pending", "Data source pending, bank needs action."],
    ["off", "Nothing connected", "Connect both to start."]
  ];
  // [value, segment label, pill label] (Andrian 2026-12-04: "None" → "AP/AR Only", the base product without add-ons).
  var SUB_S1_ADDONS = [["none", "AP/AR Only", "AP/AR only"], ["sc-cb", "One left", "One left"], ["all", "All added", "All added"]];
  // Step 2 shows the add-ons that were added: [value, segment label (fits a quarter of the 375 panel), pill label, note].
  var SUB_S2_ADDONS = [
    ["none", "AP/AR Only", "AP/AR only", "Only AP/AR Payments, no add-ons."],
    ["ms", "1 add-on", "Merchant Services", "Merchant Services."],
    ["ms-cb", "2 add-ons", "Merchant + Cross-Border", "Merchant Services and Cross-Border."],
    ["all", "All 3", "All add-ons", "Supply Chain, Merchant Services and Cross-Border."]
  ];
  // [value, segment label (a quarter of the 375 panel), pill suffix, note]. Per-tab numbers: SUB_INFO_SEED.
  // Journey order, empty first (Andrian 2026-12-04); the default pick stays Complete (SUB_S2_INFO_DEFAULT_FIRST).
  var SUB_S2_INFO = [
    ["empty", "Empty", "Info empty", "Nothing filled in yet, every tab 0 %."],
    ["started", "Started", "Info started", "Business Information begun, the rest 0 %."],
    ["partial", "Partial", "Info partial", "Some tabs partly filled, as in Figma."],
    ["complete", "Complete", "", "Every tab 100 %, Next goes to Step 3."]
  ];
  var SUB_S2_INFO_DEFAULT_FIRST = ["complete", "partial", "started", "empty"]; // variants[0] = Step 2's default pick
  // Figma (R1): Step 2 28676:94333 (None; draws the Missing badges), 28676:138062 (Merchant), 28676:139259 (Merchant +
  // Cross-Border), 28676:95586 (connections incomplete); the other combos are not drawn, TODO(confirm).
  var SUB_MATRIX_FIGMA = {
    "1.pending.none.me": "28676:94186", "1.off.none.me": "28676:95072", "1.off.sc-cb.me": "28676:95050",
    "2.on.none.me.partial": "28676:94333", "2.on.ms.me.partial": "28676:138062", "2.on.ms.me": "28676:138062", "2.on.ms-cb.me": "28676:139259", "2.off.none.me": "28676:95586"
  };
  var SUB_LAST1_KEY = "se_demo_submit_last1"; // last Step 1 combo (both dimensions), restored when Step 1 is picked again
  var SUB_LASTN = { 1: SUB_LAST1_KEY, 2: "se_demo_submit_last2" }; // last combo per matrix step (Step 1 and Step 2 apart)
  function subConnRow(conn) { return SUB_S1_CONN.filter(function (x) { return x[0] === conn; })[0]; }
  /** Variant of a Step 1 / Step 2 key (any add-on set, also ones the panel doesn't list, e.g. a deep link's ms). */
  function subMatrixVariant(sp) {
    var key = submitKey(sp);
    var c = subConnRow(sp.conn);
    var a = (sp.at === "1" ? SUB_S1_ADDONS : SUB_S2_ADDONS).filter(function (x) { return x[0] === sp.addons; })[0];
    var label = c[1] + " · " + (a ? a[2] : { ms: "Merchant Services", "ms-cb": "Merchant + Cross-Border", "sc-cb": "Supply Chain + Cross-Border" }[sp.addons]) + (sp.at === "2" && sp.info !== "complete" ? " · " + (SUB_S2_INFO.filter(function (x) { return x[0] === sp.info; })[0] || [])[2] : "");
    return { key: key, conn: sp.conn, addons: sp.addons, info: sp.info, label: label, hint: c[2], figma: SUB_MATRIX_FIGMA[key], todo: !SUB_MATRIX_FIGMA[key] };
  }
  SUB_S1_CONN.forEach(function (c) {
    SUB_S1_ADDONS.forEach(function (a) { SUB_STEPS[0].variants.push(subMatrixVariant(submitSpecOf("1." + c[0] + "." + a[0] + ".me"))); });
  });
  SUB_S2_ADDONS.forEach(function (a) {
    SUB_S2_INFO_DEFAULT_FIRST.forEach(function (n) {
      SUB_S1_CONN.forEach(function (c) {
        SUB_STEPS[1].variants.push(subMatrixVariant(submitSpecOf("2." + c[0] + "." + a[0] + ".me" + (n === "complete" ? "" : "." + n))));
      });
    });
  });
  // Scenario rows (never wrapped into a segmented control): the components skill radio row ("Payment method radio rows"),
  // radio first, title + one-line description inside the row, selected = blue ring + checked radio.
  var SUB_DIALOGS = ["se-sub-title", "se-sub-missing-title"]; // submission.js: Submit dialog, blocker
  var subDialogOpen = false; // Submit dialog / blocker on screen (bar above it, Status pill hidden)
  var subWaiting = false; // signer request pending (waiting box in the left panel)
  var subUi = null; // { step } = the step whose variants the panel lists
  var subHandingOver = false; // submitToConnectors() is reloading into a Connectors scenario

  function subState() {
    if (subUi) return subUi;
    var applied = submitDemoSpec();
    subUi = { step: applied ? applied.at : "1" };
    return subUi;
  }

  /** Submit dialog or blocker on screen (OBModal backdrop not leaving). */
  function submitDialogShown() {
    return Array.prototype.some.call(document.querySelectorAll("[data-ob-modal]:not([aria-hidden])"), function (m) {
      var d = m.querySelector("[data-ob-modal-dialog]");
      return !!d && SUB_DIALOGS.indexOf(d.getAttribute("aria-labelledby")) !== -1;
    });
  }

  function watchSubmitDialog() {
    var sync = function () {
      if (subHandingOver) return;
      var on = submitDialogShown();
      var wait = !!document.querySelector("[data-se-signer-box]:not(.hidden)");
      if (on === subDialogOpen && wait === subWaiting) { subPlacePanel(); return; }
      var closed = subDialogOpen && !on;
      subDialogOpen = on;
      subWaiting = wait;
      syncDemo();
      if (!closed) return;
      // A scenario lives in the dialog (Andrian 2026-12-04): closing it goes back to the user's own data — except Waiting
      // for signature, which is a state of the page (its box keeps the widget, Reset / Cancel request end it).
      var sp = submitDemoSpec();
      if (sp && sp.at !== "waiting") subApplyInPlace(null); // restores, then reloads (no dialog)
      else if (subStale()) subReload();
    };
    new MutationObserver(sync).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-hidden", "aria-labelledby", "class"] });
  }

  // What the tab scripts hold in memory: they read their storage once per page load. A scenario switched in place seeds the
  // storage and the shell (progress, add-ons, status) silently; the tabs catch up with one reload once the dialog closes.
  function subSig(params) {
    params = params || new URLSearchParams(window.location.search);
    var sp = submitDemoSpec(params);
    if (sp) return [sp.conn, sp.addons, sp.at === "blocker" ? "b" : "", sp.info].join(".");
    return params.has("connectors") || params.has("financial") || params.has("crossborder") || params.has("bi") || params.has("own") || params.has("cfg") || params.has("bplan") || params.has("fx") ? "other-demo" : "mine";
  }
  var subLoadSig = null; // set in init

  var subTouched = false; // a scenario was applied in place on this page: tab memory and the paused saving need a reload

  function subStale() {
    return subTouched || (subLoadSig !== null && subSig() !== subLoadSig);
  }

  function subReload() {
    // Waiting for signature: the reload shows it again (last tab + toast) through submission.js applyDemo.
    var sp = submitDemoSpec();
    try { if (sp && sp.at === "waiting") window.sessionStorage.setItem(SUBMIT_FRESH, "open"); } catch (e) { /* storage off */ }
    scnReload();
  }

  /** Snapshot of the user's own state before the first scenario (see syncSubmitDemo). */
  function submitSnapshot() {
    var rec = { session: {}, sign: window.localStorage.getItem(SIGN_STORE), progress: JSON.parse(JSON.stringify(state.progress)) };
    appKeys().concat(SEED_BACKUP, DEMO_SNAP, demoBackupKeys()).forEach(function (k) {
      var v = window.sessionStorage.getItem(k);
      if (v != null) rec.session[k] = v;
    });
    return rec;
  }

  /** Status / add-ons / role from storage into the shell, re-rendered in place (no status seed, no reload). */
  function subSyncShell() {
    var wasRO = isReadOnly();
    var prev = state.status;
    var st = store("sessionStorage", KEY.status);
    state.status = statusById(st) ? st : "pending-enrollment-data";
    state.addons = store("sessionStorage", KEY.addons) || {};
    state.role = store("sessionStorage", KEY.role) === "contributor" ? "contributor" : "applicant";
    visibleTabs().forEach(function (t) { if (!state.progress[t.id]) state.progress[t.id] = defaultProgress(t); });
    renderStatusBox();
    renderProducts();
    renderTabs();
    renderProgress();
    renderPeople(); // "Update My Details" shows only while read-only
    applyReadOnly();
    renderFooterNav();
    if (prev !== state.status) emit("status-change", { status: state.status, previous: prev, readOnly: isReadOnly() });
    if (wasRO !== isReadOnly()) emit("readonly-change", { readOnly: isReadOnly() });
  }

  /**
   * Applies a scenario in place (Andrian 2026-12-04): only the open dialog's content changes (same node, no reload, no tab
   * switch). Storage is seeded as on a load with ?submit= (saving paused first, the user's state snapshotted once), the shell
   * and the progress follow; sp = null = My data (snapshot back, saving resumes).
   */
  function subApplyInPlace(sp) {
    discardEdit(); // a Submit scenario over a tab in edit mode: Cancel first
    var api = window.SmartEnrollSubmission;
    var url = new URL(window.location.href);
    ["open", "connectors", "fx", "status"].forEach(function (p) { url.searchParams.delete(p); });
    var rec = store("sessionStorage", SUBMIT_DEMO);
    subTouched = true;
    if (!sp) {
      if (!rec) return;
      url.searchParams.delete("submit");
      window.history.replaceState(null, "", url);
      // The snapshot shows in the dialog; saving stays paused (tab scripts still hold scenario data in memory) until the
      // reload when the dialog closes: then syncSaved loads the saved copy (signed in) / the restored session (signed out).
      endSubmitDemo(rec);
      if (rec.progress) state.progress = rec.progress;
    } else {
      var key = submitKey(sp);
      if (saveQueued) saveApp(); // the user's last edit is saved before saving pauses
      if (accountEmail()) window.sessionStorage.setItem(APP_PAUSED, "1");
      if (!rec) rec = submitSnapshot();
      delete rec.handover;
      rec.key = key;
      store("sessionStorage", SUBMIT_DEMO, rec);
      url.searchParams.set("submit", key);
      window.history.replaceState(null, "", url);
      seedSubmitDemo(sp);
      // Progress as the tabs will report it after the reload: complete, Ownership empty for the blocker, Configuration
      // without a default account when there is no bank.
      visibleTabs().forEach(function (t) {
        var p = state.progress[t.id] || defaultProgress(t);
        var req = p.required || t.required || 0;
        if (t.id === "connectors") return;
        state.progress[t.id] = Object.assign({}, p, { required: req, filled: (sp.at === "blocker" && t.id === "ownership") || (t.id === "configuration" && subNoBank(sp)) ? 0 : req, error: false });
      });
    }
    subSyncShell();
    // Business Information, Ownership and Configuration read their storage again and report their real progress (the
    // Step 2 accordions lend their bodies, so "Information: Missing" shows the empty fields, not the old in-memory values).
    emit("demo-reload", { scenario: sp ? submitKey(sp) : null });
    var c = window.SmartEnrollConnectors;
    if (c && c.reloadFromStorage) c.reloadFromStorage();
    if (sp && sp.addons !== "none") emit("addon-change", { addon: "merchant", added: true, tabs: (productById("merchant") || {}).tabs || [] }); // MS seeds its tabs
    if (api && api.demo) api.demo(sp);
    syncDemo();
    if (!sp && !subDialogOpen) subReload(); // Reset without a dialog (waiting): the tabs and saving come back now
  }

  function subVariant(key) {
    var out = null;
    SUB_STEPS.forEach(function (g) { g.variants.forEach(function (q) { if (q.key === key) out = { step: g, variant: q }; }); });
    var sp = !out && submitSpecOf(key);
    // Deep link with an add-on set the panel doesn't list (Step 1 ms / ms-cb, Step 2 sc-cb): the connector row stays checked.
    if (sp && (sp.at === "1" || sp.at === "2")) out = { step: SUB_STEPS[+sp.at - 1], variant: subMatrixVariant(sp) };
    return out;
  }

  // Step 1 / Step 2: Add-ons segmented (+ Step 2's Information segmented) + Connectors select with a hint per option (scnHintSelect). Segments are
  // one row at 375 (3 / 4 / 2 columns); Step 2 names the picked add-ons / information in a note under its control.
  // v = the applied variant, at = "1" | "2".
  // blank = My data: nothing picked, no notes (the defaults conn "on" / add-ons "none" / info "complete" apply on the first pick).
  function subMatrixHtml(v, at, blank) {
    var conn = blank ? "" : v ? v.conn : "on";
    var add = blank ? "" : v ? v.addons : "none";
    var figma = v && v.figma ? ' data-figma="' + v.figma + '"' : v ? ' data-todo="confirm"' : "";
    var note = function (list, val) {
      var x = !blank && list.filter(function (o) { return o[0] === val; })[0];
      return x ? scnNote(esc(x[3])) : "";
    };
    var seg2 = function (o) { return [o[0], o[1]]; }; // [value, label] only (scnSegmented's 3rd item is an icon)
    var sec = scnSection; // same group markup as every scenario panel (2026-12-24)
    // Order: Step 1 = the dialog's (Add-ons, then Connectors). Step 2 = Add-ons, Information, Connectors (Andrian
    // 2026-12-04): the two short segmented controls stay together at the top, the long Connectors list last as in Step 1.
    return (at === "2"
      ? sec("Add-ons", scnSegmented("sub-addons", "Add-ons", SUB_S2_ADDONS.map(seg2), add, "grid-cols-[repeat(4,minmax(max-content,1fr))]") + note(SUB_S2_ADDONS, add)) +
        sec("Information", scnSegmented("sub-info", "Information", SUB_S2_INFO.map(seg2), blank ? "" : v ? v.info : "complete", "grid-cols-4") +
          // Complete without a bank (nobank, off): Configuration has no default account, say so (Next still goes to Step 3).
          (!blank && (v ? v.info : "complete") === "complete" && subNoBank({ conn: conn })
            ? scnNote("Every tab 100 % except Configuration — no bank account yet.")
            : note(SUB_S2_INFO, v ? v.info : "complete")))
      : sec("Add-ons", scnSegmented("sub-addons", "Add-ons", SUB_S1_ADDONS.map(seg2), add, "grid-cols-3"))) +
      // Connectors: a select with a hint per option (2026-12-24, one rule set: no radio-card stacks), hint of the pick below.
      '<section class="flex flex-col gap-2 py-4"' + figma + '><h3 id="se-scn-sub-conn-label" class="text-sm/5 font-semibold text-gray-900 dark:text-white">Connectors</h3>' +
      '<div class="flex flex-col gap-3">' + scnHintSelect("sub-conn", "se-scn-sub-conn-label", SUB_S1_CONN, conn, "Choose a Connectors state") + "</div></section>";
  }

  // Same panel, rows and controls as the Connectors scenario (connectorsDemoHtml): the Step
  // (Reset this tab = My data, in place) and that step's Scenario as segmented controls (each pick applies at once, in the open dialog).
  // The one-line hint of the picked scenario sits under it; Figma ids stay in data-figma / TODO(confirm) in data-todo.
  function submitDemoHtml() {
    if (!state.data || !(subDialogOpen || subWaiting)) return "";
    var applied = submitDemoSpec();
    var cur = applied ? subVariant(submitKey(applied)) : null;
    var step = SUB_STEPS.filter(function (g) { return g.id === (cur ? cur.step.id : subState().step); })[0] || SUB_STEPS[0];
    var isOpen = false;
    try { isOpen = window.sessionStorage.getItem(SUB_OPEN_KEY) === "1"; } catch (err) { /* private mode */ }
    var G = scnSection;
    // My data (Andrian 2026-12-24): Step and Step 1's controls show with nothing picked; the first pick starts a scenario.
    var v = cur ? cur.variant : null;
    var body = G("Step", scnSegmented("sub-step", "Step", SUB_STEPS.map(function (g) {
        return /^\d$/.test(g.id) ? [g.id, g.id, '<span class="sr-only">Step </span>'] : [g.id, g.label];
      }), applied ? step.id : "", "grid-cols-6 max-sm:grid-cols-[repeat(4,minmax(0,1fr))_repeat(2,minmax(max-content,1.5fr))]")) +
        (step.matrix ? subMatrixHtml(v, step.id, !applied) :
        '<section class="flex flex-col gap-2 py-4"><h3 id="se-scn-sub-variant-label" class="text-sm/5 font-semibold text-gray-900 dark:text-white">Scenario</h3>' +
        '<div class="flex flex-col gap-3">' + scnHintSelect("sub-variant", "se-scn-sub-variant-label", step.variants.map(function (q) {
          return [q.key, q.label, q.hint, (q.figma ? 'data-figma="' + q.figma + '"' : "") + (q.todo ? ' data-todo="confirm"' : "")];
        }), v ? v.key : "") + "</div></section>");
    if (subWaiting) {
      body += G("Signer request", '<button type="button" data-se-sub-cancel class="' + window.SEButton("secondary", "md", "w-full") + '">Cancel Request</button>');
    }
    var label = cur ? cur.step.label + " · " + cur.variant.label : SCN_NONE;
    return '<div data-se-sub class="flex flex-col items-end gap-2">' +
      '<div data-se-sub-panel role="dialog" aria-labelledby="se-sub-scn-title"' + (isOpen ? "" : " hidden") + ' class="absolute right-0 bottom-full mb-2 flex max-h-[calc(100dvh-9rem)] w-96 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-gray-900/10 dark:bg-gray-800 dark:ring-white/10">' +
      '<div class="flex shrink-0 items-center gap-3 border-b border-gray-200 px-4 py-3 dark:border-white/10">' +
      '<span aria-hidden="true" class="flex size-8 shrink-0 items-center justify-center rounded-md max-sm:hidden bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300">' + SCN_SLIDERS + "</span>" +
      '<div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-x-2 gap-y-0.5">' +
      '<h2 id="se-sub-scn-title" class="text-sm/5 font-semibold text-gray-900 dark:text-white">Submit scenario</h2>' +
      '<span class="inline-flex shrink-0 items-center rounded-full bg-gray-100 px-2 text-xs/4 font-medium text-gray-600 dark:bg-white/10 dark:text-gray-300">Prototype</span></div>' +
      '<p class="text-xs/4 text-gray-500 dark:text-gray-400">' + scnSubtitle(!!applied) + "</p></div>" +
      '<button type="button" data-se-sub-close aria-label="Close" class="' + SCN_CLOSE + '">' + SCN_X + "</button></div>" +
      '<div class="flex min-h-0 flex-col divide-y divide-gray-200 overflow-y-auto px-4 dark:divide-white/10">' + body + "</div>" + scnResetHtml("sub", !!applied) + "</div>" +
      '<button type="button" id="se-demo-submit-btn" data-se-sub-toggle aria-expanded="' + isOpen + '" aria-label="' + esc("Submit scenario: " + label) + '" data-tooltip="' + esc(scnPillTip(label)) + '" class="' + SCN_TOGGLE + '">' + SCN_SLIDERS.replace("class=\"size-4\"", "class=\"size-4 shrink-0 text-gray-500 dark:text-gray-400\"") + scnPillText("Submit scenario:", label, "max-w-48 sm:max-w-72") + "</button></div>";
  }

  function subSetOpen(bar, on, noFocus) {
    var panel = demoQ("[data-se-sub-panel]");
    var toggle = demoQ("[data-se-sub-toggle]");
    if (!panel || !toggle) return;
    panel.hidden = !on;
    toggle.setAttribute("aria-expanded", String(on));
    subPlacePanel();
    try { window.sessionStorage.setItem(SUB_OPEN_KEY, on ? "1" : "0"); } catch (err) { /* private mode */ }
    if (on) scnSetOpen(bar, false, true);
    if (on) demoBarReveal(bar);
    // role=dialog: focus moves in (the checked step), Esc / X bring it back to the button.
    // The checked Step, else (My data) the first Step option.
    if (on && !noFocus) { var first = panel.querySelector('input[name="se-scn-sub-step"]:checked') || panel.querySelector('input[name="se-scn-sub-step"]'); if (first) first.focus(); }
    if (!on && !noFocus) toggle.focus();
  }

  // The open Submit scenario panel floats above the pill row and may overlap the dialog's right side, but never its footer
  // (Next / Back, Andrian 2026-12-29: the dialog must not move to make room): when the panel would reach the footer it is
  // lifted to end 8 px above it and capped to the room left (its list scrolls). Measured, so a fixed-position style like the
  // tab tooltip's; below 160 px of room (short phones, the footer scrolls with the dialog there) it keeps its place.
  function subPlacePanel() {
    var panel = demoQ("[data-se-sub-panel]");
    var bar = document.getElementById("se-demo-bar");
    if (!panel || !bar) return;
    panel.style.marginBottom = "";
    panel.style.maxHeight = "";
    if (panel.hidden || !subDialogOpen) return;
    var foot = document.querySelector("[data-ob-modal]:not([aria-hidden]) [data-ob-modal-dialog] [data-ob-modal-footer]");
    if (!foot) return;
    var f = foot.getBoundingClientRect(), b = bar.getBoundingClientRect(), pr = panel.getBoundingClientRect();
    var overlapsX = pr.left < f.right && pr.right > f.left;
    if (!overlapsX || pr.bottom <= f.top - 8 || f.top <= 0) return;
    var room = f.top - 8 - 16;
    if (room < 160) return;
    panel.style.marginBottom = Math.round(b.top - f.top + 8) + "px";
    panel.style.maxHeight = Math.round(room) + "px";
  }

  /** Re-renders the bar after a pick and puts focus back on the same control (innerHTML replaces it). */
  function subRefresh(bar, focusSel) {
    renderDemo();
    var put = function () { var el = focusSel && demoQ(focusSel); if (el) el.focus(); };
    put();
    setTimeout(put, 60); // the dialog focuses its step title 30 ms after a swap: the pick in the panel keeps focus
  }

  function subChange(bar, input) {
    var name = input.name.replace("se-scn-", "");
    var key = null;
    if (name === "sub-step") {
      var g = SUB_STEPS.filter(function (x) { return x.id === input.value; })[0];
      key = g ? g.variants[0].key : null;
      if (g && g.matrix) { var ln = ""; try { ln = window.sessionStorage.getItem(SUB_LASTN[g.id]) || ""; } catch (err) { /* private mode */ } if (submitSpecOf(ln)) key = ln; }
    } else if (name === "sub-variant") key = input.value;
    else if (name === "sub-conn" || name === "sub-addons" || name === "sub-info") {
      // Step 1 / Step 2: change one dimension, keep the others (from the applied scenario).
      var cur = submitDemoSpec() || { at: "1", conn: "on", addons: "none", signer: "me", info: "complete" };
      var nx = Object.assign({}, cur, { signer: "me" });
      nx[{ "sub-conn": "conn", "sub-addons": "addons", "sub-info": "info" }[name]] = input.value;
      key = submitKey(nx);
    }
    if (!key) return;
    subGo(key);
    subRefresh(bar, /^se-scn-sub-(conn|variant)$/.test(input.name) ? "#" + input.name + " button" : 'input[name="' + input.name + '"]:checked');
  }

  /** Applies a scenario in place; "" = My data. */
  function subGo(key) {
    if (!key) { subUi = null; if (submitDemoSpec()) subApplyInPlace(null); return; } // My data lists Step 1 again
    var sp = submitSpecOf(key);
    if (!sp) return;
    if (SUB_LASTN[sp.at]) { try { window.sessionStorage.setItem(SUB_LASTN[sp.at], submitKey(sp)); } catch (err) { /* private mode */ } }
    subState().step = sp.at;
    subApplyInPlace(sp);
  }

  // Demo controls, variant D (Andrian 2026-12-15, mock-up tools/se-demo-bar-test.html?v=d): a "Demo" on/off switch
  // bottom-right; on = the Status pill hangs on the top edge of the left card ("Application Progress"), the scenario pill on
  // the top edge of the main card (tabs), both 16 px from the card's left edge, centred on its top border, menus / panels
  // opening downward. Off = only the switch (presets in the URL still apply). The pills are rendered straight into static
  // slots in application.html ([data-se-demo-slot]) — nothing is moved or measured, so no flash / jump on load.
  // Phones / tablets (< 1024): the left card is the drawer, so the Status pill sits on it there (open the menu).
  var DEMO_ON_KEY = "se_demo_on_v1"; // localStorage: every tab + reload; "1" = on
  // TODO(confirm): default off (Andrian's brief 2026-12-15); a fresh browser shows only the switch.
  function demoOn() {
    try { return window.localStorage.getItem(DEMO_ON_KEY) === "1"; } catch (err) { return false; }
  }
  var DEMO_SWITCH =
    "group inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white py-1 pr-1 pl-3 text-xs/4 font-medium text-gray-700 shadow-lg ring-1 ring-gray-900/10 hover:bg-gray-50 hover:text-gray-900 active:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-gray-800 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-gray-700 dark:hover:text-white dark:active:bg-gray-600 dark:focus-visible:outline-blue-400";
  // 36×20 track (Tailwind Plus toggle, small), 16 px knob; blue when on. Colour fades / knob slides (none with reduced motion).
  var DEMO_SWITCH_INNER =
    "<span>Demo</span>" +
    '<span aria-hidden="true" class="relative inline-flex h-5 w-9 shrink-0 rounded-full bg-gray-200 inset-ring inset-ring-gray-900/5 transition-colors duration-200 ease-in-out group-aria-checked:bg-blue-600 motion-reduce:transition-none dark:bg-white/10 dark:inset-ring-white/10 dark:group-aria-checked:bg-blue-500">' +
    '<span class="absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-xs ring-1 ring-gray-900/5 transition-transform duration-200 ease-in-out group-aria-checked:translate-x-4 motion-reduce:transition-none"></span></span>';

  function demoRoots() {
    return [document.getElementById("se-demo-bar"), document.querySelector('[data-se-demo-slot="status"]'), document.querySelector('[data-se-demo-slot="scenario"]')].filter(Boolean);
  }
  /** First demo control matching sel in the bar or a card slot. */
  function demoQ(sel) {
    var roots = demoRoots();
    for (var i = 0; i < roots.length; i++) { var el = roots[i].querySelector(sel); if (el) return el; }
    return null;
  }

  /** { status, scenario, submit } HTML of the demo pills ("" where none shows). */
  function demoParts() {
    var current = statusById(state.status) || { label: state.status };
    var draft = !current.tone; // before the first submission: not a Figma status (Andrian 2026-11-30)
    var rows = (state.data.statuses || []).filter(function (s) { return s.tone; }).map(function (s) {
      return demoRow("data-se-demo-status", s.id, s.label, s.demoHint, s.id === state.status, { dot: s.tone });
    }).join("");
    // Submit dialog / blocker open: only the Submit scenario pill (Andrian 2026-12-04); the others come back when it closes.
    if (subDialogOpen) return { status: "", scenario: "", submit: submitDemoHtml() };
    // One scenario panel at a time: Cross-Border (Transactional only), else Connectors (Connectors tab), else Financial.
    var conn = crossBorderDemoHtml() || connectorsDemoHtml() || financialDemoHtml() || businessInfoDemoHtml() || ownershipDemoHtml() || tabScenarioDemoHtml();
    if (secOn()) conn = secHtml(conn);
    var status =
      '<el-dropdown class="block">' +
      // Andrian 2026-12-08: no "Status:" text — the status's own colour dot (statuses[].tone, as in the menu rows) + its name.
      '<button type="button" id="se-demo-status-btn"' + (draft ? "" : ' aria-label="Status: ' + esc(current.label) + '"') + ' class="' + DEMO_PILL + '">' +
      (draft ? '<span class="truncate text-default">Demo status</span>' : '<span aria-hidden="true" class="size-2 shrink-0 rounded-full ' + (DEMO_DOT[current.tone] || DEMO_DOT.blue) + '"></span><span class="max-w-40 truncate text-default">' + esc(current.label) + "</span>") +
      DEMO_CHEVRON + "</button>" +
      '<el-menu anchor="bottom start" popover class="' + DEMO_MENU + '">' +
      demoHead("Demo status", "Shows the application in a status set by compliance.") +
      '<div class="p-1">' + rows + "</div>" +
      // No "Back to Before Submission" footer (Andrian 2026-12-29): Not submitted comes only from the real flow or Reset all tabs.
      "</el-menu></el-dropdown>";
    return { status: status, scenario: conn, submit: submitDemoHtml() };
  }

  // "Reset tab" (Andrian 2026-12-24) = the former "My data" segment of each panel: reload without this tab's params (the
  // panel stays open; init puts the snapshot back and the scenarios still in the URL apply again over it). Submit resets in
  // place in the open dialog (subGo("")), focus stays on the now disabled button.
  var SCN_TAB_KEYS = { connectors: ["connectors"], fin: ["financial"], cb: ["crossborder", "fx"], bi: ["bi", "biview", "biimg"], own: ["own", "ownview"], cfg: ["cfg"], bplan: ["bplan", "bp"] };
  function scnReset(bar, kind) {
    if (kind === "sub") { subGo(""); subRefresh(bar, '[data-se-scn-reset="sub"]'); return; }
    var url = new URL(window.location.href);
    // Connectors also ends an FX preset (the FX provider section is on its tab), as its "My data" did.
    if (kind === "connectors" && /^fx-/.test(url.searchParams.get("crossborder") || "")) url.searchParams.delete("crossborder");
    (SCN_TAB_KEYS[kind] || []).concat("open").forEach(function (k) { url.searchParams.delete(k); });
    // The last scenario ended: back to the ?status= they started from (a Connectors bank in Action Required rewrote it).
    if (!DEMO_URL_KEYS.some(function (k) { return url.searchParams.has(k); })) {
      var s = demoSnapStored();
      if (s && "urlStatus" in s) { if (s.urlStatus) url.searchParams.set("status", s.urlStatus); else url.searchParams.delete("status"); }
    }
    url.searchParams.set("tab", state.activeTab);
    try { window.sessionStorage.setItem(SCN_OPEN_KEY, "1"); } catch (err) { /* private mode */ }
    scnReload(url);
  }

  // Status demo (the Status pill): the status before its first pick, so Reset all can put it back — { url: the ?status=
  // then, raw: se_status_v1 then }. With tab scenarios running, their snapshot holds the user's own.
  var STATUS_FROM = "se_demo_status_from_v1";
  var RESET_STATUS = "se_demo_reset_status_v1"; // one-shot: Reset all → init writes this se_status_v1 before reading it
  function noteStatusFrom() {
    try {
      if (window.sessionStorage.getItem(STATUS_FROM)) return;
      var s = demoSnapStored();
      var from = s ? { url: s.urlStatus || null, raw: demoOwn(s, KEY.status) }
        : { url: new URLSearchParams(window.location.search).get("status"), raw: window.sessionStorage.getItem(KEY.status) };
      store("sessionStorage", STATUS_FROM, from);
    } catch (err) { /* private mode */ }
  }

  /** Anything to reset: a scenario in the URL, a tab-scenario snapshot or a Status demo pick. */
  function demoResettable() {
    var sf = null;
    try { sf = window.sessionStorage.getItem(STATUS_FROM); } catch (err) { /* private mode */ }
    return demoAnyRunning() || !!demoSnapStored() || !!sf;
  }

  /**
   * Reset all tabs (every panel footer link): reload without any scenario param (tab ones + Submit), on the same tab, with the ?status= the
   * demo started from; init puts the user's own session back byte for byte (syncTabDemos → restoreDemoSnap; signed in:
   * syncSaved keeps that snapshot over the saved copy; Submit: its snapshot) and the status before the Status pill.
   */
  function demoResetAll() {
    var url = new URL(window.location.href);
    DEMO_URL_KEYS.concat("open", "submit").forEach(function (k) { url.searchParams.delete(k); });
    // Status: always Pending Enrollment Data, the first demo step (Andrian 2026-12-29: not the status from before the demo);
    // the tabs still come back exactly as the user had them (snapshot), PED seeds nothing over them.
    url.searchParams.set("status", "pending-enrollment-data");
    url.searchParams.set("tab", state.activeTab); // the shell falls back when the tab is gone (an add-on the demo added)
    try {
      window.sessionStorage.removeItem(DEMO_LAST);
      window.sessionStorage.removeItem(STATUS_FROM);
      window.sessionStorage.setItem(RESET_STATUS, JSON.stringify({ raw: JSON.stringify("pending-enrollment-data") }));
      window.sessionStorage.setItem(SCN_OPEN_KEY, "0");
      window.sessionStorage.setItem(SUB_OPEN_KEY, "0");
    } catch (err) { /* private mode */ }
    scnReload(url);
  }
  // Clicks / changes of every demo control, bound once per root (bar + the two card slots).
  function bindDemoRoot(root, bar) {
    if (root.hasAttribute("data-se-demo-bound")) return;
    root.setAttribute("data-se-demo-bound", "");
    root.addEventListener("click", function (e) {
      var t = e.target;
      if (t.closest("[data-se-scn-toggle]")) { scnSetOpen(bar, demoQ("[data-se-scn-panel]").hidden); return; }
      if (t.closest("[data-se-scn-close]")) { scnSetOpen(bar, false); return; }
      if (t.closest("[data-se-sub-toggle]")) { subSetOpen(bar, demoQ("[data-se-sub-panel]").hidden); return; }
      if (t.closest("[data-se-sub-close]")) { subSetOpen(bar, false); return; }
      var rst = t.closest("[data-se-scn-reset]");
      if (rst) { if (rst.getAttribute("aria-disabled") !== "true") secNote(rst), scnReset(bar, rst.getAttribute("data-se-scn-reset")); return; }
      var rsa = t.closest("[data-se-scn-reset-all]");
      if (rsa) { if (rsa.getAttribute("aria-disabled") !== "true") demoResetAll(); return; }
      var api = window.SmartEnrollSubmission;
      if (t.closest("[data-se-sub-cancel]")) {
        // Andrian 2026-12-04 "Vreau să fie my data": Cancel request ends the scenario too — back to My data, then the
        // user's own pending request (if any) is cancelled and Step 3 starts again.
        if (submitDemoSpec()) subApplyInPlace(null);
        if (api && api.cancelRequest) api.cancelRequest();
        return;
      }
      var pre = t.closest("[data-se-sub-preset]");
      if (pre) { subGo(pre.getAttribute("data-se-sub-preset")); return; }
      var row = e.target.closest("[data-se-demo-status]");
      if (!row) return;
      var menu = row.closest("el-menu");
      if (menu && menu.hidePopover) { try { menu.hidePopover(); } catch (err) { /* already closed */ } }
      var id = row.getAttribute("data-se-demo-status");
      if (id === state.status) return;
      noteStatusFrom(); // before setStatus: it can reload (status seed)
      setStatus(id);
      syncDemo(); // the panels' "Reset all tabs" can now reset the status
      var s = statusById(state.status);
      toast("Status: " + s.label + (isReadOnly() ? " (read-only)" : "") + ".", "info");
      var btn = document.getElementById("se-demo-status-btn");
      if (btn) btn.focus();
    });
    root.addEventListener("change", function (e) {
      if (e.target.name === "se-demo-layout") {
        try {
          if (e.target.value === "menu") window.localStorage.setItem(SEC_LAYOUT_KEY, "menu"); else window.localStorage.removeItem(SEC_LAYOUT_KEY);
          window.sessionStorage.setItem(SCN_OPEN_KEY, "0");
        } catch (err) { /* private mode */ }
        renderDemo();
        var picked = document.querySelector('#se-demo-bar input[name="se-demo-layout"]:checked');
        if (picked) picked.focus({ preventScroll: true });
        return;
      }
      secNote(e.target);
      // Section switch: takes the panel value of its new side, then goes on as that radio.
      if (e.target.hasAttribute && e.target.hasAttribute("data-on")) e.target.value = e.target.getAttribute(e.target.checked ? "data-on" : "data-off");
      if (e.target.name && /^se-scn-(bi-|own-(total|owners|type|share|country|doc|view)$|fin-(form|ans|terms)$|cb-tx$)/.test(e.target.name)) scnScrollTarget(e.target.name.replace("se-scn-", ""), e.target.value);
      var subSel = e.target.closest && e.target.closest("[data-se-sub-select]");
      if (subSel) { if (subSel.value) subChange(bar, { name: "se-scn-" + subSel.getAttribute("data-se-sub-select"), value: subSel.value }); return; }
      var quick = e.target.closest && e.target.closest("[data-se-scn-quick]");
      if (quick) { if (quick.value && quick.value !== new URLSearchParams(window.location.search).get("connectors")) scnApply(quick.value, true); return; }
      var sel = e.target.closest && e.target.closest("[data-se-scn-select]");
      if (sel) {
        var sk = sel.getAttribute("data-se-scn-select"), qp2 = new URLSearchParams(window.location.search);
        if (sel.value && sel.value !== qp2.get(sk === "fin" ? "financial" : "crossborder")) (sk === "fin" ? finApply : cbApply)(sel.value, true);
        return;
      }
      var segName = e.target.name && e.target.name.replace("se-scn-", "");
      if (SCN_SEG[segName] && SCN_SEG[segName][e.target.value]) {
        var segKind = SCN_SEG_KIND[segName], segKey = SCN_SEG[segName][e.target.value];
        if (/-late$/.test(segName) && e.target.value === "off") {
          var curK = new URLSearchParams(window.location.search).get(segKind === "fin" ? "financial" : "crossborder");
          segKey = SCN_LATE_OFF[segKind][curK] || segKey;
        }
        (segKind === "fin" ? finApply : cbApply)(segKey, true);
        return;
      }
      var fxName = e.target.name && e.target.name.replace("se-scn-", "");
      if (CB_FX_KEY[fxName]) { cbApply(CB_FX_KEY[fxName][e.target.value], true); return; }
      if (e.target.name === "se-scn-bi-form" || e.target.name === "se-scn-bi-view" || e.target.name === "se-scn-bi-img" || /^se-scn-bi-g\d+$/.test(e.target.name || "")) { biSegment(e.target.name, e.target.value); return; }
      if (/^se-scn-own-(total|owners|type|share|country|doc|view)$/.test(e.target.name || "")) { ownSegment(e.target.name, e.target.value); return; }
      if (TAB_DEMO_PART[(e.target.name || "").replace("se-scn-", "")]) { tabDemoSegment(e.target.name, e.target.value); return; }
      if (e.target.name && e.target.name.indexOf("se-scn-sub-") === 0) { subChange(bar, e.target); return; }
      if (e.target.name && e.target.name.indexOf("se-scn-") === 0) scnChange(e.target);
    });
  }

  function renderDemo() {
    var bar = document.getElementById("se-demo-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "se-demo-bar";
      bar.setAttribute("role", "region");
      bar.setAttribute("aria-label", "Demo controls");
      bar.setAttribute("data-toast-avoid", ""); // bottom toasts rise above the pills (shared.js)
      bar.className = "fixed right-4 bottom-4 z-20 flex flex-col items-end gap-2";
      // Prototype-only dev control floating over the page: qa:code skips its overlaps (data-qa-ignore-overlap, Andrian 2026-12-29).
      bar.setAttribute("data-qa-ignore-overlap", "");
      // Submit scenario pill (+ panel) above the switch; the switch is built once so its knob can slide.
      var stack = document.createElement("div");
      stack.setAttribute("data-se-demo-stack", "");
      stack.className = "flex flex-col items-end gap-2 empty:hidden";
      var sw = document.createElement("button");
      sw.type = "button";
      sw.id = "se-demo-switch";
      sw.setAttribute("role", "switch");
      sw.setAttribute("aria-checked", demoOn() ? "true" : "false");
      sw.className = DEMO_SWITCH;
      sw.innerHTML = DEMO_SWITCH_INNER;
      // A native button: Space / Enter click it.
      sw.addEventListener("click", function () {
        var next = !demoOn();
        try { window.localStorage.setItem(DEMO_ON_KEY, next ? "1" : "0"); } catch (err) { /* private mode */ }
        if (!next) {
          // Off closes what was open, so turning Demo on again starts with closed pills.
          try { window.sessionStorage.setItem(SCN_OPEN_KEY, "0"); window.sessionStorage.setItem(SUB_OPEN_KEY, "0"); } catch (err) { /* private mode */ }
          var m = document.querySelector('[data-se-demo-slot="status"] el-menu');
          if (m && m.hidePopover) { try { m.hidePopover(); } catch (err) { /* closed */ } }
        }
        renderDemo();
      });
      bar.append(stack, sw);
      document.body.appendChild(bar);
      // Room under the card so the fixed pill never covers the footer — on the main column, not <body>, so the sticky
      // left panel's container reaches the page end and the panel never shifts at the bottom (Andrian 2026-11-30).
      // Phones (< 640): the bar sits in the page flow after the card (renderDemo), so it needs no room there.
      if (refs.main) refs.main.classList.add("sm:pb-16", "lg:pb-8");
      // Another tab switched Demo on / off (storage fires in the other tabs only).
      window.addEventListener("storage", function (e) { if (e.key === DEMO_ON_KEY || e.key === SEC_LAYOUT_KEY) renderDemo(); });
      window.addEventListener("resize", subPlacePanel);
      window.addEventListener("resize", scnPlaceSections);
      window.matchMedia("(min-width: 80rem)").addEventListener("change", syncDemo); // section controls ↔ panel
      // Light dismiss: a press anywhere outside the panel and its button closes it (pointerdown, so a re-render can't
      // detach the target first; the event is never stopped, so the clicked control still works; focus stays where it went).
      document.addEventListener("pointerdown", function (e) {
        if (!e.target.closest) return;
        var panel = demoQ("[data-se-scn-panel]");
        if (panel && !panel.hidden && !panel.contains(e.target) && !e.target.closest("[data-se-scn-toggle]")) scnSetOpen(bar, false, true);
        var sub = demoQ("[data-se-sub-panel]");
        if (sub && !sub.hidden && !sub.contains(e.target) && !e.target.closest("[data-se-sub-toggle]")) subSetOpen(bar, false, true);
      });
      document.addEventListener("keydown", function (e) {
        var panel = demoQ("[data-se-scn-panel]");
        if (e.key === "Escape" && panel && !panel.hidden) scnSetOpen(bar, false);
      });
      // Submit panel: capture, so an open Quick scenario list is seen before el-select closes it (that Esc closes the list only).
      document.addEventListener("keydown", function (e) {
        var sub = demoQ("[data-se-sub-panel]");
        if (e.key !== "Escape" || !sub || sub.hidden) return;
        var listOpen = Array.prototype.some.call(sub.querySelectorAll("el-options"), function (o) { try { return o.matches(":popover-open"); } catch (err) { return false; } });
        if (listOpen) return;
        e.stopPropagation(); // closes the panel only, not the Submit dialog under it
        subSetOpen(bar, false);
      }, true);
      // Above the Submit dialog its focus trap would pull Tab back into the dialog: Tab inside the bar moves natively.
      bar.addEventListener("keydown", function (e) { if (e.key === "Tab") e.stopPropagation(); });
    }
    demoRoots().forEach(function (r) { bindDemoRoot(r, bar); });
    var on = demoOn();
    document.documentElement.toggleAttribute("data-se-demo", on); // phones: room above the tabs (application.html)
    var parts = on ? demoParts() : { status: "", scenario: "", submit: "" };
    var sw2 = document.getElementById("se-demo-switch");
    if (sw2) sw2.setAttribute("aria-checked", on ? "true" : "false");
    bar.querySelector("[data-se-demo-stack]").innerHTML = parts.submit + (on && !subDialogOpen && secOn() && demoResettable()
      ? '<button type="button" data-se-scn-reset-all class="cursor-pointer rounded-lg bg-white px-3 py-1.5 text-xs/4 font-medium text-gray-700 shadow-lg ring-1 ring-gray-900/10 hover:bg-gray-50 hover:text-gray-900 active:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-gray-800 dark:text-gray-300 dark:ring-white/10 dark:hover:bg-gray-700 dark:hover:text-white dark:active:bg-gray-600 dark:focus-visible:outline-blue-500">Reset all tabs</button>' : "") +
      (on && !subDialogOpen && secWide() ? secLayoutHtml() : "");
    // Card slots: the pill first, its panel / menu below it (DOM order = Tab order; the panel is absolute under the pill).
    [["status", parts.status], ["scenario", parts.scenario]].forEach(function (p) {
      var slot = document.querySelector('[data-se-demo-slot="' + p[0] + '"]');
      if (!slot) return;
      slot.innerHTML = p[1];
      var wrap = slot.querySelector("[data-se-scn]"), tg = wrap && wrap.querySelector("[data-se-scn-toggle]");
      if (tg && wrap.firstElementChild !== tg) wrap.insertBefore(tg, wrap.firstElementChild);
      slot.hidden = !p[1];
      var sec = !!slot.querySelector("[data-se-sec]"); // section controls: on the right; else the pill, left
      slot.classList.toggle("left-4", !sec);
      slot.classList.toggle("right-4", sec);
    });
    scnPlaceSections();
    // Fixed bottom-right as before (Andrian 2026-12-29: a dev tool floating over the page). Over the Submit dialog (QA 2026-12-29:
    // the pill covered its Next): pill + switch in one row (z-60) and the dialog keeps room below for it (html[data-se-demo-sub],
    // read by submission.js STEP_SIZE); the Submit panel floats above the row and never moves the dialog (subPlacePanel).
    bar.className = "fixed right-4 bottom-4 flex items-end gap-2 " + (subDialogOpen ? "z-60 flex-col sm:flex-row" : "z-20 flex-col max-sm:relative max-sm:inset-auto max-sm:px-2 max-sm:pb-4");
    document.documentElement.toggleAttribute("data-se-demo-sub", on && subDialogOpen);
    subPlacePanel();
    // Room under the card for each pill in the bar (Demo switch + Submit scenario); sm+ only.
    if (refs.main) {
      var pills = Math.min(3, 1 + bar.querySelector("[data-se-demo-stack]").children.length);
      var pad = { 1: ["sm:pb-16", "lg:pb-8"], 2: ["sm:pb-28", "lg:pb-24"], 3: ["sm:pb-40", "lg:pb-36"] };
      Object.keys(pad).forEach(function (n) { pad[n].forEach(function (c) { refs.main.classList.toggle(c, +n === pills); }); });
    }
  }

  function syncDemo() {
    if (document.getElementById("se-demo-bar")) renderDemo();
  }

  /* ---------- events ---------- */

  // The user changed something in the open tab (goToTab: a new tab left untouched keeps its dot, no "!"). Trusted events
  // only — the tab scripts' own writes and the demo presets don't count. Buttons that only open / show (menus, tooltips,
  // disclosures) don't count either.
  function markTabTouched(e) {
    if (!e.isTrusted || !state.enterData || !e.target.closest) return;
    var panel = e.target.closest("[role=tabpanel]");
    if (!panel || panel.id !== "se-panel-" + state.enterData.tab) return;
    if (e.type === "click") {
      var btn = e.target.closest("button");
      if (!btn || btn.disabled || btn.matches("[aria-haspopup],[aria-expanded],[data-tooltip],[data-ob-copy]")) return;
    }
    state.enterData.touched = true;
  }

  function bind() {
    ["input", "change", "drop", "click"].forEach(function (n) { document.addEventListener(n, markTabTouched, true); });
    // Edit mode: Save Changes follows every change in the tab (typing, selects, radios, uploads, add / remove owner).
    ["input", "change", "click"].forEach(function (n) { document.addEventListener(n, queueEditSync, true); });
    document.addEventListener("input", function (e) {
      if (e.target.matches && e.target.matches("[data-se-business-search]")) filterBusinesses(e.target);
    });
    document.addEventListener("pointerdown", function (e) {
      var a = e.target.closest && e.target.closest("a[data-se-pop]");
      var sp = a && document.getElementById(a.getAttribute("data-se-pop"));
      if (a) a._sePopWasOpen = !!(sp && sp.matches(":popover-open"));
    }, true);
    // Space on an <a role="button" data-se-invite>: read-only tabs keep Invite usable (a disabled fieldset doesn't disable links).
    document.addEventListener("keydown", function (e) {
      var a = e.key === " " && e.target.closest && e.target.closest("a[data-se-invite], a[data-se-pop]");
      if (a) { e.preventDefault(); a.click(); }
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
      if (t.closest("[data-se-update-details]")) { enterEdit(); return; }
      if (t.closest("[data-se-edit-cancel]")) { cancelEdit(); return; }
      if (t.closest("[data-se-edit-save]")) { saveEdit(); return; }
      if (t.closest("[data-se-sign-out]")) { signOut(); return; }
      if ((el = t.closest("[data-se-business-pick]"))) {
        var menu = el.closest("el-menu, el-popover");
        if (menu && menu.hidePopover) { try { menu.hidePopover(); } catch (err) { /* already closed */ } }
        pickBusiness(el.getAttribute("data-se-business-pick"));
        return;
      }
      // <a role="button" data-se-pop="<popover id>">: a popover trigger that a read-only (disabled) fieldset can't disable.
      if ((el = t.closest("a[data-se-pop]"))) {
        e.preventDefault();
        var sp = document.getElementById(el.getAttribute("data-se-pop"));
        var wasOpen = el._sePopWasOpen; // light dismiss already closed it on pointerdown: this click only closes
        el._sePopWasOpen = false;
        if (!sp || !sp.showPopover) return;
        if (wasOpen || sp.matches(":popover-open")) { try { sp.hidePopover(); } catch (err) { /* closed */ } return; }
        try { sp.showPopover({ source: el }); } catch (err) { try { sp.showPopover(); } catch (err2) { /* gone */ } }
        return;
      }
      if ((el = t.closest("[data-se-invite]"))) {
        if (el.tagName === "A") e.preventDefault(); // <a role="button"> invite inside a read-only (disabled) fieldset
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
    // Document-wide (not only the left panel): the Submit dialog uses the same bubbles (ui.infoBubble), the Configuration tab its
    // "What is SMART Exchange?" panel (any el-popover[data-se-info-pop] gets aria-expanded synced on its trigger).
    document.addEventListener("toggle", function (e) {
      var pop = e.target;
      if (!pop || !pop.id || !pop.hasAttribute || !pop.hasAttribute("data-se-info-pop")) return;
      var trigger = document.querySelector('[popovertarget="' + pop.id + '"], [data-se-pop="' + pop.id + '"]');
      if (trigger) trigger.setAttribute("aria-expanded", String(e.newState === "open"));
    }, true);
    document.addEventListener("focusin", function (e) {
      var trigger = e.target.closest && e.target.closest("[data-se-info-trigger]");
      if (!trigger || !trigger.matches(":focus-visible")) return;
      var pop = document.getElementById(trigger.getAttribute("popovertarget"));
      if (pop && pop.showPopover && !pop.matches(":popover-open")) { try { pop.showPopover(); } catch (err) { /* not connected */ } }
    });
    document.addEventListener("focusout", function (e) {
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

  /**
   * Live number fields — every SMART Enroll amount / count (Andrian 2026-12-08 "Fă te rog live formatarea"; first built for
   * Configuration 2026-12-04): thousands separators while typing, money at most 2 decimals, counts whole numbers, the caret
   * keeps its place when commas come and go; paste "1234567.891" → "1,234,567.89". Call liveNumber on every `input` event,
   * formatNumber on blur (money gets ".00"), store plainNumber (no commas). opts: { decimals: 2 (default) | 0, maxInt }.
   */
  function liveNumber(inp, opts) {
    var dec = opts && opts.decimals != null ? opts.decimals : 2;
    var v = inp.value;
    var caret = inp.selectionStart == null ? v.length : inp.selectionStart;
    var drop = dec ? /[^\d.]/g : /\D/g;
    // Whole numbers: a pasted "12000.75" keeps 12,000 (the decimals are dropped, never merged into the number).
    if (!dec && v.indexOf(".") !== -1) { v = v.slice(0, v.indexOf(".")); caret = Math.min(caret, v.length); }
    var before = v.slice(0, caret).replace(drop, "").length; // digits (and the dot) left of the caret
    var s = v.replace(drop, "");
    var dot = dec ? s.indexOf(".") : -1;
    var int = (dot === -1 ? s : s.slice(0, dot)).replace(/^0+(?=\d)/, "");
    if (opts && opts.maxInt) int = int.slice(0, opts.maxInt);
    var frac = dot === -1 ? null : s.slice(dot + 1).replace(/\./g, "").slice(0, dec);
    var out = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (frac === null ? "" : "." + frac);
    if (out === inp.value) return out;
    inp.value = out;
    var pos = 0, seen = 0;
    while (pos < out.length && seen < before) { if (out[pos] !== ",") seen++; pos++; }
    if (document.activeElement === inp) inp.setSelectionRange(pos, pos);
    return out;
  }
  function plainNumber(v) { return String(v == null ? "" : v).replace(/,/g, "").trim(); }

  // Currency code shown on Enroll money fields (Andrian 2026-12-15): US → USD, Canada → CAD, UK → GBP, anything else → USD.
  // Takes a country name ("United Kingdom", Connectors banks) or a code ("GB", Business Information).
  // TODO(confirm): product hasn't said which currency these amounts are in (account / business country vs invoice currency).
  var CURRENCY_OF = { us: "USD", "united states": "USD", ca: "CAD", canada: "CAD", gb: "GBP", uk: "GBP", "united kingdom": "GBP" };
  function currencyFor(country) {
    var t = String(country || "").trim().toLowerCase();
    if (CURRENCY_OF[t]) return CURRENCY_OF[t];
    var A = window.SmartEnrollBIAddress;
    return (A && CURRENCY_OF[String(A.countryCode(country)).toLowerCase()]) || "USD";
  }
  /** Code of the Business Information country (what the BI tab shows, incl. the sign-up prefill; else the saved model / business). */
  function businessCurrency() {
    var BI = window.SmartEnrollBusinessInfo;
    var c = BI && BI.country ? BI.country() : null;
    if (!c && state.data) {
      var biz = currentBusiness();
      var m = (store("sessionStorage", storageKey("business-information")) || {})[biz.id] || {};
      c = m.country || biz.country;
    }
    return currencyFor(c);
  }
  /** "1234.5" / "1,234.5" → "1,234.50" (decimals 2) or "1,235" (0); "" or junk → the input unchanged. */
  function formatNumber(v, decimals) {
    var raw = plainNumber(v);
    var n = Number(raw);
    if (raw === "" || !isFinite(n)) return v == null ? "" : String(v);
    var d = decimals == null ? 2 : decimals;
    return (d ? n : Math.round(n)).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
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
    renderFooterNav(); // Next Step ↔ "Everything up to Date" follows the tabs' completeness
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
    restoreLast(); // new tab: the last signed-in account + business (before withAccount reads the account)
    state.data = withAccount(data);
    var params = new URLSearchParams(window.location.search);
    // Old links (before the per-tab rule, Andrian 2026-12-24): ?financial=late | late-left | late-ready changed Financial AND
    // Business Plan → Financial's added* preset + the Business Plan late group (unless the link has its own ?bplan=).
    var oldLate = { late: ["added", "late-new"], "late-left": ["added-left", "late-new"], "late-ready": ["added-ready", "late-filled"] }[params.get("financial") || ""];
    if (oldLate) {
      params.set("financial", oldLate[0]);
      if (!params.has("bplan")) params.set("bplan", (oldLate[1] === "late-filled" ? "attached" : "empty") + ".notstarted.ok.edit." + oldLate[1]);
      var mig = new URL(window.location.href);
      mig.search = params.toString();
      window.history.replaceState(null, "", mig);
    }
    // ?business=<id>: open that business of this account (unknown ids are ignored).
    var bizParam = params.get("business");
    if (bizParam && (state.data.businesses || []).some(function (b) { return b.id === bizParam; })) store("sessionStorage", KEY.business, bizParam);
    state.businessId = store("sessionStorage", KEY.business) || ((data.businesses || [])[0] || {}).id;
    rememberLast(state.businessId);
    syncSaved(state.businessId, params); // this account + business's saved application, before anything reads it
    syncSubmitDemo(params); // Submit scenario: snapshot + seed, or put the snapshot back (My data)
    subLoadSig = subSig(params);
    syncTabDemos(params);
    try { // Reset all: the status before the Status pill (over what the snapshot put back)
      var rsx = store("sessionStorage", RESET_STATUS);
      if (rsx) {
        window.sessionStorage.removeItem(RESET_STATUS);
        if (rsx.raw == null) window.sessionStorage.removeItem(KEY.status); else window.sessionStorage.setItem(KEY.status, rsx.raw);
      }
    } catch (e) { /* storage off */ }
    restoreEditBackup(); // a reload in edit mode drops the unsaved edits
    var fromUrl = params.get("status");
    // No ?status= and nothing chosen yet: open on the first Demo status, Pending Enrollment Data (Andrian 2026-11-30).
    // Sign up → application and Sign in still pass their own ?status= (a new sign-up stays before submission).
    var storedStatus = store("sessionStorage", KEY.status);
    state.status = demoStatusOf(params) || (statusById(fromUrl) ? fromUrl : statusById(storedStatus) ? storedStatus : "pending-enrollment-data");
    // No status-holding scenario runs (any more) while other tab scenarios do: the user's own status (QA 2026-12-29 — it
    // stayed Pending Enrollment Data / Pending Approval after Reset of the Read-only or Action Required one).
    if (!demoStatusOf(params) && !params.get("submit") && demoRunning().length) {
      var userSt = demoUserStatus(demoSnapStored(), null);
      if (userSt && userSt !== state.status) {
        state.status = userSt;
        if (fromUrl) { var stUrl = new URL(window.location.href); stUrl.searchParams.set("status", userSt); window.history.replaceState(null, "", stUrl); }
      }
    }
    store("sessionStorage", KEY.status, state.status);
    var roleParam = params.get("role");
    state.role = (roleParam || store("sessionStorage", KEY.role)) === "contributor" ? "contributor" : "applicant";
    store("sessionStorage", KEY.role, state.role);
    state.addons = store("sessionStorage", KEY.addons) || {};
    // Left-over add-on marks (a scenario / snapshot restore turned the add-on off without them): drop them on load.
    var nsOld = store("sessionStorage", KEY.newsec) || {};
    var nsKeep = {};
    Object.keys(nsOld).forEach(function (t) { if (sectionAddonOn(t)) nsKeep[t] = nsOld[t]; });
    if (Object.keys(nsKeep).length !== Object.keys(nsOld).length) {
      if (Object.keys(nsKeep).length) store("sessionStorage", KEY.newsec, nsKeep); else window.sessionStorage.removeItem(KEY.newsec);
    }
    var ntOld = store("sessionStorage", KEY.newtabs) || {};
    setNewTabMarks(Object.keys(ntOld).filter(function (t) { return !visibleTabs().some(function (x) { return x.id === t; }); }), false);
    if (!demoTabsOn && !finDemoStatus && !cbDemoStatus && !biDemoStatus && !ownDemoStatus && !tabDemoStatus) seedForStatus(state.status); // before any tab renders: ?status= applies the same seed
    (data.tabs || []).forEach(function (t) { if (!state.progress[t.id]) state.progress[t.id] = defaultProgress(t); });

    refs.panel = document.getElementById("se-panel");
    refs.backdrop = document.querySelector("[data-se-drawer-backdrop]");
    refs.drawerBtn = document.querySelector("[data-se-drawer-open]");
    refs.tabs = document.querySelector("[data-se-tabs]");
    wireTabScroll();
    refs.panels = document.querySelector("[data-se-panels]");
    refs.title = document.querySelector("[data-se-title]");
    refs.description = document.querySelector("[data-se-description]");
    refs.prevSlot = document.querySelector("[data-se-prev-slot]");
    refs.nextSlot = document.querySelector("[data-se-next-slot]");
    refs.next = document.querySelector("[data-se-next]");
    refs.main = document.getElementById("se-main");

    var tabParam = params.get("tab");
    // A bare ?crossborder=<key> deep link opens the preset's tab (FX presets: Connectors; the others: Transactional).
    if (!tabParam && params.has("financial") && (finDemoStatus || demoTabsOn)) tabParam = "financial";
    if (!tabParam && (ownDemoStatus || (demoTabsOn && params.has("own")))) tabParam = "ownership"; // bare ?own= opens its tab
    if (!tabParam && (tabDemoStatus || (demoTabsOn && (params.has("cfg") || params.has("bplan"))))) tabParam = TAB_DEMOS[params.has("cfg") ? "cfg" : "bplan"].tab; // bare ?cfg= / ?bplan= opens its tab
    if (!tabParam && (biDemoStatus || (demoTabsOn && params.has("bi")))) tabParam = "business-information"; // bare ?bi= opens its tab // bare ?financial= opens its tab, like ?crossborder=
    if (!tabParam && params.has("crossborder") && (cbDemoStatus || demoTabsOn)) {
      var cbQ = crossBorderDemoApi() && crossBorderDemoApi().scenarios.filter(function (x) { return x.key === params.get("crossborder"); })[0];
      tabParam = cbQ ? cbOpenTab(cbQ) : /^fx-/.test(params.get("crossborder")) ? "connectors" : "transactional";
    }
    state.activeTab = visibleTabs().some(function (t) { return t.id === tabParam; }) ? tabParam : visibleTabs()[0].id;
    // The tab's raw value is taken at its first setProgress: a scenario preset (?financial=late) is written by the tab script
    // after this point, and comparing with the value from before it marked an untouched new tab as "left" (Andrian 2026-12-24).
    state.enterData = { tab: state.activeTab, touched: false };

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
    scnRestoreView(); // a scenario switch: back to where the page was (before the scroll-to-change below)
    scnScrollAfterLoad();
    watchSubmitDialog();
    connFocusAfterHandover();
    bind();
    document.addEventListener("smart-enroll:connectors-change", syncConnectorsAlert);
    document.addEventListener("smart-enroll:connectors-change", submitConnFollow);
    on("tab-change", syncDemo); // the Connectors demo pill shows on the Connectors tab only
    // connectors.js can still be loading when init runs (data fetched first): add the pill once it has booted.
    document.addEventListener("smart-enroll:connectors-change", function () {
      if (state.activeTab === "connectors" && !document.getElementById("se-demo-connectors-btn")) syncDemo();
    });
    document.addEventListener("smart-enroll:readonly-change", syncConnectorsAlert);
    renderTabAlert();
    bindTabTip();
    bindLoaderLinks();
    scnMarkDrawn();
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
    /** The tab's form body ([data-se-body]), mounted if needed. Submit Step 2 moves it into its accordion and back (same
     *  DOM, listeners and storage as the tab: an edit there is an edit of the tab). null for a hidden / unknown tab. */
    tabBody: function (id) {
      if (!state.data || !visibleTabs().some(function (t) { return t.id === id; })) return null;
      mountTab(id);
      return bodies[id] || null;
    },
    tabHeader: tabHeader,
    setProgress: setProgress,
    setTabAlert: setTabAlert,
    /** New section in an existing tab (Connectors "FX provider"): the user started on it / made a choice (dot off). */
    sectionTouched: sectionTouched,
    sectionDone: sectionDone,
    clearTabAlert: function (tabId) { setTabAlert(tabId, null); },
    getProgress: getProgress,
    getStatus: function () { return state.status; },
    setStatus: setStatus,
    /** isReadOnly() = status read-only and no tab in edit mode; isReadOnly(tabId) = that tab (edit mode = editable). */
    isReadOnly: publicReadOnly,
    /** Tab id in edit mode ("Update My Details"), or null. */
    getEditing: function () { return state.editing ? state.editing.tab : null; },
    /** Saved edits after submission not submitted again yet (this business): Submit is allowed while read-only. */
    hasUnsubmittedChanges: unsubmitted,
    /** Add-on added after submission, not submitted yet (its tabs editable, "New"). */
    isNewAddon: pendingAddon,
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
    /** Add-on added after submission, not submitted yet (its tabs start empty; demo seeds skip it). */
    isAddonPending: pendingAddon,
    getTabs: function () { return visibleTabs().map(function (t) { return { id: t.id, title: t.title, state: tabState(t.id) }; }); },
    getActiveTab: function () { return state.activeTab; },
    goToTab: goToTab,
    next: next,
    prev: function () { return step(-1); },
    on: on,
    storageKey: storageKey,
    /** Submit scenario → its Connectors scenario (Connect / Validate / Add bank account); false = no scenario, nothing done. */
    submitToConnectors: submitToConnectors,
    /** Redraws the demo bar (a tab script that adds a scenario panel after init, e.g. merchant-services.js). */
    refreshDemo: function () { syncDemo(); },
    /** Step 2 "Information" of the open Submit scenario (complete | partial | started | empty), null without one. */
    submitDemoInfo: function () { var sp = submitDemoSpec(); return sp ? sp.info : null; },
    isDemoSeeded: function () { return !!store("sessionStorage", SEED_BACKUP) || !!submitDemoSpec(); },
    /** Submit scenario of this load: { key, spec, fresh } (fresh = just seeded: submission.js sets the signer state and opens). */
    submitDemo: function () {
      var sp = submitDemoSpec();
      if (!sp) return null;
      var fresh = false;
      try { fresh = window.sessionStorage.getItem(SUBMIT_FRESH) === "open"; if (fresh) window.sessionStorage.removeItem(SUBMIT_FRESH); } catch (e) { /* storage off */ }
      return { key: submitKey(sp), spec: sp, fresh: fresh };
    },
    ui: {
      CHOICE: CHOICE, choicePill: choicePill, yesNo: yesNo,
      /** Live amount / count fields: liveNumber(input, { decimals, maxInt }) on input, formatNumber(v, decimals) on blur, store plainNumber(v). */
      liveNumber: liveNumber, formatNumber: formatNumber, plainNumber: plainNumber,
      /** Money-field currency code: currencyFor(country name or code) → USD | CAD | GBP; businessCurrency() = by the BI country. */
      currencyFor: currencyFor, businessCurrency: businessCurrency,
      /** Product info bubble (sidebar look): infoBubble(product, { id, anchor }); pass an id of your own outside the sidebar. */
      infoBubble: infoBubble,
    },
  };
})();
