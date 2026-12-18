/**
 * exchanges-table.js
 *
 * Fully config-driven table renderer with working pagination.
 * Reads column definitions from tableConfig in exchanges.json,
 * builds <thead> and <tbody> dynamically — no hardcoded columns in HTML.
 */

(function () {
  "use strict";

  /**
   * Per-page configuration, set by the page before this script loads, so the
   * same table serves more than one product. The Consumer Portal uses it to
   * point at its own data and storage and to use its own wording; the Supplier
   * Portal only sets showTokenMethod and keeps every other default below.
   *   dataset       data file name under src/data (default 'exchanges')
   *   storageKey    localStorage key for row overrides
   *   methodLabels  { methodType: label }  e.g. { smart_exchange: 'Smart Disburse' }
   *   statusLabels  { status: label }      e.g. { pending: 'Pending Your Action' }
   *   showTokenMethod  show the token label (not a dash) before a method is chosen
   * Setting a dataset also means only that file's payee details are used —
   * no shared payment preferences, bank accounts, check addresses or profile.
   */
  var PAGE_CONFIG = window.EXCHANGES_TABLE_CONFIG || {};
  var IS_SUPPLIER_PORTAL = /supplier-portal(?:\.html)?(?:$|[?#])/.test(
    window.location.pathname || "",
  );

  // Get Paid "Confirm and Submit" step (step 4) came from the demo-speedbump
  // test. The product Get Paid is three steps, so it stays off unless a demo
  // asks for it with ?speedbump=1 (or a page sets speedbump: true).
  var SPEEDBUMP_ENABLED =
    PAGE_CONFIG.speedbump === true ||
    /(?:^|[?&])speedbump=1(?:&|$)/.test(String(window.location.search || ""));

  var JSON_PATH_FALLBACKS = [
    "../../../src/data/exchanges.json",
    "/src/data/exchanges.json",
    "./src/data/exchanges.json",
  ];
  var CHECK_ADDRESSES_PATH_FALLBACKS = [
    "../../../src/data/check-addresses.json",
    "/src/data/check-addresses.json",
    "./src/data/check-addresses.json",
  ];
  var CUSTOMERS_PATH_FALLBACKS = [
    "../../../src/data/customers.json",
    "/src/data/customers.json",
    "./src/data/customers.json",
  ];
  var BANK_ACCOUNTS_PATH_FALLBACKS = [
    "../../../src/data/bank-accounts.json",
    "/src/data/bank-accounts.json",
    "./src/data/bank-accounts.json",
  ];
  var PAYMENT_PREFERENCES_DATA_PATH_FALLBACKS = [
    "../../../src/data/payment-preferences-data.json",
    "/src/data/payment-preferences-data.json",
    "./src/data/payment-preferences-data.json",
  ];
  var TABLE_ID = "exchanges-table";
  var TABLE_SCROLL_SELECTOR = "[data-table-scroll]";
  var ACTION_COLUMN_SELECTOR = "[data-action-column]";
  var PAGINATION_SELECTOR = "[data-pagination]";
  var TAB_COUNT_SELECTOR = "[data-tab-count]";
  var TAB_NAV_SELECTOR = 'nav[aria-label="Tabs"]';
  var TAB_SELECT_SELECTOR = "[data-sx-tab-select]";

  // Supplier Portal tabs match Bills and Payables; the Consumer Portal keeps its own.
  var ACTIVE_TAB_LINK_CLASSES = IS_SUPPLIER_PORTAL
    ? ["bg-blue-50", "text-blue-600", "dark:bg-blue-500/15", "dark:text-blue-300"]
    : ["bg-blue-100", "text-blue-700", "dark:bg-blue-500/20", "dark:text-blue-300"];
  var INACTIVE_TAB_LINK_CLASSES = IS_SUPPLIER_PORTAL
    ? ["text-gray-500", "hover:bg-gray-50", "hover:text-gray-700", "dark:text-gray-400", "dark:hover:bg-white/5", "dark:hover:text-gray-200"]
    : ["text-gray-500", "dark:text-gray-400"];
  var EXCEPTION_TAB_LINK_CLASSES = [
    "bg-red-50",
    "text-red-600",
    "dark:bg-red-500/15",
    "dark:text-red-300",
  ];
  var ACTIVE_BADGE_CLASSES = ["border-blue-200", "bg-blue-100", "text-blue-800", "dark:border-blue-400/20", "dark:bg-blue-400/10", "dark:text-blue-400"];
  var INACTIVE_BADGE_CLASSES = ["border-gray-200", "bg-gray-100", "text-gray-800", "dark:border-white/15", "dark:bg-white/10", "dark:text-gray-300"];

  var DEFAULT_PAGE_SIZE = IS_SUPPLIER_PORTAL ? 10 : 16;
  var PAGE_SIZE_OPTIONS = IS_SUPPLIER_PORTAL
    ? [10, 25, 50, 100]
    : [10, 16, 25, 50];
  var TAB_SWITCH_SKELETON_MS = 500;
  var INITIAL_TABLE_SKELETON_MS = 500;
  var MANUAL_REFRESH_SKELETON_MS = 1000;
  var SEARCH_SKELETON_MS = 200;
  var FILTER_APPLY_SKELETON_MIN_MS = 100;
  var FILTER_APPLY_SKELETON_MAX_MS = 400;

  // Suppress history.pushState when responding to a popstate event
  var _suppressUrlUpdate = false;

  // My business info loaded from JSON (for bank account / check details)
  var _myBusiness = null;

  // MutationObserver for payment method select changes
  var _pmcObserver = null;

  // MutationObserver for bank account select changes
  var _bankSelectObserver = null;

  // MutationObserver for check address select changes
  var _checkSelectObserver = null;
  var _activeGetPaidEntry = null;
  var _activeTableTabKey = "pending";
  var _customers = [];

  // Pagination state
  var paginationState = {
    currentPage: 1,
    pageSize: DEFAULT_PAGE_SIZE,
    totalItems: 0,
    allEntries: [],
    sourceEntries: [],
    columns: [],
    allColumns: [],
  };
  var tabSwitchLoadingState = {
    active: false,
    timer: null,
  };
  var initialTableLoadingState = {
    active: false,
    timer: null,
  };
  var searchLoadingState = {
    active: false,
    timer: null,
  };
  var filterApplyLoadingState = {
    active: false,
    timer: null,
  };
  var manualRefreshHalfTurns = 0;
  var sortState = {
    key: "",
    direction: "", // '', 'asc', 'desc'
  };
  var tableFilterState = {
    search: "",
    selectedVendorEntries: new Set(),
    selectedCustomers: new Set(),
    selectedStatuses: new Set(),
    selectedMethods: new Set(),
    selectedFailureReasons: new Set(),
    initiatedDateFrom: "",
    initiatedDateTo: "",
    initiatedDateFromDraft: "",
    initiatedDateToDraft: "",
    initiatedDateActiveField: "from",
    initiatedDateMonth: null,
    menuOpen: false,
    activePanel: "amount",
    appliedSelectedVendorEntries: new Set(),
    appliedSelectedCustomers: new Set(),
    appliedSelectedStatuses: new Set(),
    appliedSelectedMethods: new Set(),
    appliedSelectedFailureReasons: new Set(),
    appliedInitiatedDateFrom: "",
    appliedInitiatedDateTo: "",
    // Date Initiated and Date Processed share one date panel. The initiatedDate* fields
    // hold the active date category; the other one waits in dateStore.
    dateCategory: "initiated_date",
    amountMin: "",
    amountMax: "",
    appliedAmountMin: "",
    appliedAmountMax: "",
    dateStore: {},
  };
  var columnVisibilityState = {
    initialized: false,
    visibleKeys: new Set(),
    orderedKeys: [],
    draftVisibleKeys: new Set(),
    draftOrderedKeys: [],
  };
  var syncTableFilterUi = function () {};
  var syncManageColumnsUi = function () {};

  // Maps tab key (from data-tab-count) to what that tab shows: either a list of
  // status values, or a predicate over the whole entry for tabs that cannot be
  // expressed as a status alone. null means no filter — show all entries.
  //
  // Tabs are mutually exclusive: every entry lands in exactly one. 'action-required'
  // is the subset of pending work only the supplier can clear by hand, so 'pending'
  // is a predicate too — it holds everything pending-like that is NOT on that worklist.
  var TAB_STATUS_FILTER = {
    pending: function (entry) {
      return (
        isPendingLikeStatus(entry.status) && !isPendingManualReviewEntry(entry)
      );
    },
    "action-required": function (entry) {
      return isPendingManualReviewEntry(entry);
    },
    paid: ["paid"],
    exceptions: ["exception", "declined"],
  };

  var STATUS_STYLES = {
    pending:
      "border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-400",
    processing:
      "border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-400",
    paid: "border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-400",
    exception:
      "border-red-200 bg-red-100 text-red-800 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-400",
    declined:
      "border-red-200 bg-red-100 text-red-800 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-400",
  };

  var STATUS_LABELS = {
    pending: "Pending",
    "action-required": "Action Required",
    processing: "Processing",
    paid: "Paid",
    exception: "Failed", // TCDM-5295: the tab is Exceptions, a failed payment's status is Failed
    declined: "Declined",
  };

  // 'action-required' is a display-only status: the data still says 'pending', but
  // the row needs the supplier to confirm funds by hand. It borrows the pending
  // palette rather than introducing another badge variant.
  STATUS_STYLES["action-required"] = STATUS_STYLES.pending;

  var METHOD_TYPE_LABELS = {
    smart_exchange: "SMART Exchange",
    card: "Card",
    ach: "ACH",
  };
  Object.assign(STATUS_LABELS, PAGE_CONFIG.statusLabels || {});
  if (IS_SUPPLIER_PORTAL) {
    STATUS_LABELS["action-required"] = "Pending Your Action";
  }
  Object.assign(METHOD_TYPE_LABELS, PAGE_CONFIG.methodLabels || {});
  // External Check as its own method (UK portal, TCDM-5274). Off elsewhere: the US page
  // keeps treating a requested check as the "ach" type, so it is unchanged.
  var HAS_CHECK_METHOD = PAGE_CONFIG.checkMethod === true;
  if (HAS_CHECK_METHOD && !METHOD_TYPE_LABELS.check) METHOD_TYPE_LABELS.check = "Check";

  var CLASS_NAMES = {
    tbody: "bg-white dark:bg-gray-900",
    row: "",
    cellBorder: " border-b border-gray-200 dark:border-white/10",
    actionCell:
      "bg-white h-[52px] align-middle py-0 pr-4 pl-3 whitespace-nowrap w-px text-right text-sm font-medium dark:bg-gray-900 sm:pr-2",
    detailCell:
      "bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-white/10",
  };
  var ACTION_GUIDE_PARAM = "card-rows";

  var actionGuideState = {
    active: false,
    step: 1,
    highlightFilter: "",
    selectedInvoice: "",
    backdropEl: null,
    closeBtnEl: null,
    spotlightLayerEl: null,
    tooltipEl: null,
    modalHighlightEl: null,
    onEsc: null,
    onViewportChange: null,
    onDocumentPointerDown: null,
    openTimer: null,
    stepTransitionTimer: null,
    step3Transitioning: false,
  };
  var pendingMarkPaidInvoice = "";
  var pendingMarkPaidCloseCardDialog = false;
  var pendingDeclineInvoice = "";
  var topActionToast = {
    el: null,
    removeTimer: null,
    autoHideTimer: null,
  };

  function ensureTopActionToastStyles() {
    if (document.getElementById("sx-top-action-toast-style")) return;
    var style = document.createElement("style");
    style.id = "sx-top-action-toast-style";
    style.textContent =
      ".sx-top-action-toast{" +
      "position:fixed;left:50%;top:36px;z-index:500;display:flex;align-items:center;gap:12px;" +
      "max-width:min(680px,calc(100vw - 24px));padding:10px 12px;border-radius:10px;" +
      "background:#111827;color:#fff;box-shadow:0 10px 25px rgba(0,0,0,.2);" +
      "transform:translate(-50%,-8px);opacity:0;pointer-events:auto;" +
      "transition:transform 220ms ease,opacity 220ms ease;}" +
      '.sx-top-action-toast[data-state="visible"]{transform:translate(-50%,0);opacity:1;}' +
      '.sx-top-action-toast[data-state="leaving"]{transform:translate(-50%,8px);opacity:0;}' +
      ".sx-top-action-toast__msg{font-size:14px;line-height:20px;font-weight:500;}" +
      ".sx-top-action-toast__close{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:4px;border:0;border-radius:6px;background:transparent;color:#9CA3AF;cursor:pointer;}" +
      ".sx-top-action-toast__close:hover{background:rgba(255,255,255,.1);color:#D1D5DB;}" +
    ".sx-top-action-toast__close:focus-visible{outline:2px solid #3B82F6;outline-offset:2px;}";
    document.head.appendChild(style);
  }

  function hideTopActionToast() {
    if (!topActionToast.el) return;
    if (topActionToast.autoHideTimer) {
      clearTimeout(topActionToast.autoHideTimer);
      topActionToast.autoHideTimer = null;
    }
    topActionToast.el.setAttribute("data-state", "leaving");
    if (topActionToast.removeTimer) clearTimeout(topActionToast.removeTimer);
    topActionToast.removeTimer = window.setTimeout(function () {
      if (!topActionToast.el) return;
      topActionToast.el.remove();
      topActionToast.el = null;
      topActionToast.removeTimer = null;
    }, 240);
  }

  function showTopActionToast(message) {
    var text = String(message || "").trim();
    if (!text) return;
    ensureTopActionToastStyles();
    if (topActionToast.removeTimer) {
      clearTimeout(topActionToast.removeTimer);
      topActionToast.removeTimer = null;
    }
    if (topActionToast.autoHideTimer) {
      clearTimeout(topActionToast.autoHideTimer);
      topActionToast.autoHideTimer = null;
    }
    if (topActionToast.el) {
      topActionToast.el.remove();
      topActionToast.el = null;
    }

    var toast = document.createElement("div");
    toast.className = "sx-top-action-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.innerHTML =
      '<span aria-hidden="true" class="inline-flex shrink-0 text-emerald-500">' +
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none">' +
      '<path fill-rule="evenodd" clip-rule="evenodd" d="M10 18C14.4183 18 18 14.4183 18 10C18 5.58172 14.4183 2 10 2C5.58172 2 2 5.58172 2 10C2 14.4183 5.58172 18 10 18ZM13.8566 8.19113C14.1002 7.85614 14.0261 7.38708 13.6911 7.14345C13.3561 6.89982 12.8871 6.97388 12.6434 7.30887L9.15969 12.099L7.28033 10.2197C6.98744 9.92678 6.51256 9.92678 6.21967 10.2197C5.92678 10.5126 5.92678 10.9874 6.21967 11.2803L8.71967 13.7803C8.87477 13.9354 9.08999 14.0149 9.30867 13.9977C9.52734 13.9805 9.72754 13.8685 9.85655 13.6911L13.8566 8.19113Z" fill="#10B981"/>' +
      "</svg>" +
      "</span>" +
      '<span class="sx-top-action-toast__msg">' +
      escapeHtml(text) +
      "</span>" +
      '<button type="button" aria-label="Dismiss notification" class="sx-top-action-toast__close">' +
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="size-5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>' +
      "</button>";
    document.body.appendChild(toast);
    topActionToast.el = toast;

    var closeBtn = toast.querySelector(".sx-top-action-toast__close");
    if (closeBtn) {
      closeBtn.addEventListener("click", function () {
        hideTopActionToast();
      });
    }

    window.requestAnimationFrame(function () {
      if (!topActionToast.el) return;
      topActionToast.el.setAttribute("data-state", "visible");
    });
    topActionToast.autoHideTimer = window.setTimeout(hideTopActionToast, 3000);
  }

  // ── SVG Icons ──

  // Check icon of the Consumer Portal's Get paid payment method dropdown ("I want a check").
  var ICON_CHECK_RECEIPT =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-gray-500 dark:text-gray-400"><path fill-rule="evenodd" clip-rule="evenodd" d="M3 4C3 2.89543 3.89543 2 5 2H15C16.1046 2 17 2.89543 17 4V18L13.5 16L10 18L6.5 16L3 18V4ZM6 6C6 5.44772 6.44772 5 7 5H13C13.5523 5 14 5.44772 14 6C14 6.55228 13.5523 7 13 7H7C6.44772 7 6 6.55228 6 6ZM6 10C6 9.44772 6.44772 9 7 9H13C13.5523 9 14 9.44772 14 10C14 10.5523 13.5523 11 13 11H7C6.44772 11 6 10.5523 6 10Z"/></svg>';
  var ICON_ACH =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-5 text-gray-500 dark:text-gray-400 shrink-0"><path fill-rule="evenodd" d="M9.674 2.075a.75.75 0 0 1 .652 0l7.25 3.5A.75.75 0 0 1 17 6.957V16.5h.25a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1 0-1.5H3V6.957a.75.75 0 0 1-.576-1.382l7.25-3.5ZM11 6a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM7.5 9.75a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5Zm3.25 0a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5Zm3.25 0a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5Z" clip-rule="evenodd" /></svg>';

  var ICON_VISA =
    '<span role="img" aria-label="Visa" class="relative block h-4 w-6 shrink-0 overflow-hidden rounded-[2px] bg-[linear-gradient(17deg,#222357_14%,#254AA5_88%)]"><svg class="absolute top-[32.56%] left-[12.5%] block h-[36.04%] w-[75%] max-w-none" viewBox="0 0 17.9996 5.76744" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M9.30897 1.84382C9.2987 2.64721 10.0305 3.09556 10.5818 3.36211C11.1483 3.63562 11.3385 3.811 11.3364 4.05555C11.3321 4.42989 10.8845 4.59508 10.4656 4.60151C9.73488 4.61277 9.31005 4.40576 8.97224 4.24916L8.70902 5.4714C9.04791 5.62639 9.67543 5.76154 10.3262 5.76744C11.8536 5.76744 12.853 5.01929 12.8584 3.85926C12.8644 2.3871 10.8061 2.30558 10.8202 1.64753C10.8251 1.44803 11.0169 1.23511 11.4374 1.18095C11.6455 1.1536 12.2201 1.13268 12.8714 1.43033L13.127 0.247774C12.7768 0.121205 12.3266 -8.9407e-08 11.7661 -8.9407e-08C10.3283 -8.9407e-08 9.31708 0.758338 9.30897 1.84382ZM15.5836 0.101898C15.3047 0.101898 15.0696 0.263326 14.9647 0.5111L12.7827 5.68056H14.3091L14.6129 4.84768H16.4781L16.6543 5.68056H17.9996L16.8257 0.101898H15.5836ZM15.7971 1.60892L16.2376 3.70373H15.0312L15.7971 1.60892ZM7.45831 0.101898L6.25517 5.68056H7.70964L8.91225 0.101898H7.45831ZM5.3066 0.101898L3.79266 3.89895L3.18028 0.670383C3.1084 0.309985 2.82464 0.101898 2.50953 0.101898H0.0345918L0 0.263863C0.508067 0.373269 1.08532 0.549714 1.43502 0.738494C1.64906 0.8538 1.71013 0.954626 1.7804 1.22868L2.9403 5.68056H4.47747L6.83404 0.101898H5.3066Z" fill="white"/></svg></span>';

  var ICON_SORT =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4"><path class="opacity-70" fill-rule="evenodd" d="M10.53 3.47a.75.75 0 0 0-1.06 0L6.22 6.72a.75.75 0 1 0 1.06 1.06L10 5.06l2.72 2.72a.75.75 0 1 0 1.06-1.06l-3.25-3.25Z" clip-rule="evenodd" /><path class="opacity-70" fill-rule="evenodd" d="M6.22 13.28a.75.75 0 0 1 1.06 0L10 15.94l2.72-2.66a.75.75 0 1 1 1.06 1.06l-3.25 3.19a.75.75 0 0 1-1.06 0l-3.25-3.19a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>';
  var ICON_SORT_ASC =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4"><path transform="translate(10 5.6) scale(1.2) translate(-10 -5.6)" fill-rule="evenodd" d="M10.53 3.47a.75.75 0 0 0-1.06 0L6.22 6.72a.75.75 0 1 0 1.06 1.06L10 5.06l2.72 2.72a.75.75 0 1 0 1.06-1.06l-3.25-3.25Z" clip-rule="evenodd" /><path class="opacity-40" fill-rule="evenodd" d="M6.22 13.28a.75.75 0 0 1 1.06 0L10 15.94l2.72-2.66a.75.75 0 1 1 1.06 1.06l-3.25 3.19a.75.75 0 0 1-1.06 0l-3.25-3.19a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>';
  var ICON_SORT_DESC =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4"><path class="opacity-40" fill-rule="evenodd" d="M10.53 3.47a.75.75 0 0 0-1.06 0L6.22 6.72a.75.75 0 1 0 1.06 1.06L10 5.06l2.72 2.72a.75.75 0 1 0 1.06-1.06l-3.25-3.25Z" clip-rule="evenodd" /><path transform="translate(10 14.4) scale(1.2) translate(-10 -14.4)" fill-rule="evenodd" d="M6.22 13.28a.75.75 0 0 1 1.06 0L10 15.94l2.72-2.66a.75.75 0 1 1 1.06 1.06l-3.25 3.19a.75.75 0 0 1-1.06 0l-3.25-3.19a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>';

  var ICON_FILTER =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4"><path fill-rule="evenodd" d="M2.628 1.601C5.028 1.206 7.49 1 10 1s4.973.206 7.372.601a.75.75 0 0 1 .628.74v2.288a2.25 2.25 0 0 1-.659 1.59l-4.682 4.683a2.25 2.25 0 0 0-.659 1.59v3.037c0 .684-.31 1.33-.844 1.757l-1.937 1.55A.75.75 0 0 1 8 18.25v-5.757a2.25 2.25 0 0 0-.659-1.591L2.659 6.22A2.25 2.25 0 0 1 2 4.629V2.34a.75.75 0 0 1 .628-.74Z" clip-rule="evenodd" /></svg>';

  var ICON_THREE_DOTS =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path d="M10 3a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3ZM10 8.5a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3ZM11.5 15.5a1.5 1.5 0 1 0-3 0 1.5 1.5 0 0 0 3 0Z" /></svg>';

  var ICON_CHEVRON_DOWN =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4"><path fill-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>';

  var ICON_COPY =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4 shrink-0 text-gray-400 dark:text-gray-500"><path d="M7 3.5A1.5 1.5 0 0 1 8.5 2h3.879a1.5 1.5 0 0 1 1.06.44l3.122 3.12A1.5 1.5 0 0 1 17 6.622V12.5a1.5 1.5 0 0 1-1.5 1.5h-1v-3.379a3 3 0 0 0-.879-2.121L10.5 5.379A3 3 0 0 0 8.379 4.5H7v-1Z" /><path d="M4.5 6A1.5 1.5 0 0 0 3 7.5v9A1.5 1.5 0 0 0 4.5 18h7a1.5 1.5 0 0 0 1.5-1.5v-5.879a1.5 1.5 0 0 0-.44-1.06L9.44 6.439A1.5 1.5 0 0 0 8.378 6H4.5Z" /></svg>';
  var ICON_EXPAND_RIGHT =
    '<svg class="size-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>';

  var ICON_EYE =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 text-blue-500 dark:text-blue-400"><path d="M8 10C9.10457 10 10 9.10457 10 8C10 6.89543 9.10457 6 8 6C6.89543 6 6 6.89543 6 8C6 9.10457 6.89543 10 8 10Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M0.882274 7.63113C1.87378 4.65047 4.68527 2.5 8.00035 2.5C11.3139 2.5 14.1243 4.64848 15.117 7.62697C15.1973 7.86768 15.1973 8.12812 15.1172 8.36887C14.1257 11.3495 11.3142 13.5 7.99918 13.5C4.68565 13.5 1.87522 11.3515 0.882492 8.37303C0.802265 8.13233 0.802188 7.87188 0.882274 7.63113ZM11.5 8C11.5 9.933 9.933 11.5 8 11.5C6.067 11.5 4.5 9.933 4.5 8C4.5 6.067 6.067 4.5 8 4.5C9.933 4.5 11.5 6.067 11.5 8Z"/></svg>';
  var ICON_EYE_SLASH =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 text-blue-500 dark:text-blue-400"><path d="M2.35355 1.64645C2.15829 1.45118 1.84171 1.45118 1.64645 1.64645C1.45118 1.84171 1.45118 2.15829 1.64645 2.35355L13.6464 14.3536C13.8417 14.5488 14.1583 14.5488 14.3536 14.3536C14.5488 14.1583 14.5488 13.8417 14.3536 13.6464L2.35355 1.64645Z"/><path d="M15.1172 8.36887C14.7546 9.45913 14.1484 10.4383 13.3631 11.2418L11.2975 9.17615C11.4286 8.80857 11.5 8.41262 11.5 8C11.5 6.067 9.933 4.5 8 4.5C7.58738 4.5 7.19143 4.5714 6.82385 4.70253L5.17265 3.05133C6.04522 2.69587 6.99985 2.5 8.00035 2.5C11.3139 2.5 14.1243 4.64848 15.117 7.62697C15.1973 7.86768 15.1973 8.12812 15.1172 8.36887Z"/><path d="M10.5 8C10.5 8.12011 10.4915 8.23824 10.4752 8.35383L7.64617 5.52485C7.76176 5.50847 7.87989 5.5 8 5.5C9.38071 5.5 10.5 6.61929 10.5 8Z"/><path d="M8.35383 10.4752L5.52485 7.64617C5.50847 7.76176 5.5 7.87989 5.5 8C5.5 9.38071 6.61929 10.5 8 10.5C8.12011 10.5 8.23824 10.4915 8.35383 10.4752Z"/><path d="M4.5 8C4.5 7.58738 4.5714 7.19143 4.70253 6.82385L2.63662 4.75794C1.85124 5.56148 1.24498 6.54076 0.882274 7.63113C0.802188 7.87188 0.802265 8.13233 0.882492 8.37303C1.87522 11.3515 4.68565 13.5 7.99918 13.5C8.9998 13.5 9.95455 13.3041 10.8272 12.9485L9.17615 11.2975C8.80857 11.4286 8.41262 11.5 8 11.5C6.067 11.5 4.5 9.933 4.5 8Z"/></svg>';

  var ICON_DOCUMENT =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" clip-rule="evenodd" d="M15.621 4.379a3 3 0 0 0-4.242 0l-7 7a3 3 0 0 0 4.241 4.243h.001l.497-.5a.75.75 0 0 1 1.064 1.057l-.498.501-.002.002a4.5 4.5 0 0 1-6.364-6.364l7-7a4.5 4.5 0 0 1 6.368 6.36l-3.455 3.553A2.625 2.625 0 1 1 9.52 9.52l3.45-3.451a.75.75 0 1 1 1.061 1.06l-3.45 3.451a1.125 1.125 0 0 0 1.587 1.595l3.454-3.553a3 3 0 0 0 0-4.242Z" /></svg>';

  // ── Helpers ──

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Page currency (UK portal, TCDM-5273: "GBP"): shown for every payable instead of the data's USD.
  var PAGE_CURRENCY = typeof PAGE_CONFIG.currency === "string" ? PAGE_CONFIG.currency : "";
  var CURRENCY_SYMBOLS = { GBP: "£", CAD: "$", USD: "$" };

  function formatCurrency(amount, currency) {
    try {
      var out = Number(amount).toLocaleString("en-US", {
        style: "currency",
        currency: currency,
        minimumFractionDigits: 2,
      });
      // Canada shows "$" like the US (no "CA$" prefix)
      return currency === "CAD" ? out.replace("CA$", "$") : out;
    } catch (err) {
      return "$" + Number(amount || 0).toFixed(2);
    }
  }

  function formatDate(isoDate) {
    var parsed = new Date(String(isoDate) + "T00:00:00");
    if (Number.isNaN(parsed.getTime())) return escapeHtml(isoDate || "");
    return parsed.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  // Formats an ISO datetime string (e.g. "2024-06-30T10:40") as
  // "June 30, 2024 10:40 AM (EST)" for activity log display.
  function formatActivityDate(isoDateTime) {
    if (!isoDateTime) return "";
    var str = String(isoDateTime);
    var tIdx = str.indexOf("T");
    var datePart = tIdx !== -1 ? str.slice(0, tIdx) : str;
    var timePart = tIdx !== -1 ? str.slice(tIdx + 1) : "";
    var date = new Date(datePart + "T00:00:00");
    if (Number.isNaN(date.getTime())) return escapeHtml(str);
    var dateStr = date.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    if (timePart) {
      var tp = timePart.split(":");
      var hour = parseInt(tp[0], 10);
      var minute = tp[1] ? tp[1].slice(0, 2) : "00";
      var ampm = hour >= 12 ? "PM" : "AM";
      var hour12 = hour % 12 || 12;
      return dateStr + " " + hour12 + ":" + minute + " " + ampm + " (EST)";
    }
    return dateStr;
  }

  function getDigits(value) {
    return String(value || "").replace(/\D/g, "");
  }

  // True when `entry` belongs in the given tab. Handles both TAB_STATUS_FILTER
  // shapes: a status list, or a predicate over the entry.
  function entryMatchesTab(entry, tabKey) {
    if (!entry) return false;
    var filter = TAB_STATUS_FILTER[tabKey];
    if (typeof filter === "function") return !!filter(entry);
    if (!filter || !filter.length) return true;
    return filter.indexOf(entry.status) !== -1;
  }

  // Returns entries filtered to the given tab key using TAB_STATUS_FILTER.
  function filterEntriesByTab(tabKey) {
    var filter = TAB_STATUS_FILTER[tabKey];
    if (!filter || (Array.isArray(filter) && !filter.length)) {
      return paginationState.sourceEntries.slice();
    }
    return paginationState.sourceEntries.filter(function (entry) {
      return entryMatchesTab(entry, tabKey);
    });
  }

  function applyTableFilters(entries) {
    var list = Array.isArray(entries) ? entries.slice() : [];
    var search = String(tableFilterState.search || "")
      .trim()
      .toLowerCase();
    if (search) {
      list = list.filter(function (entry) {
        var vendorEntry = String(
          (entry && entry.vendorEntry) || "",
        ).toLowerCase();
        var invoice = String((entry && entry.invoice) || "").toLowerCase();
        var customer = String((entry && entry.customer) || "").toLowerCase();
        var failureReason = String(getFailureReason(entry) || "").toLowerCase();
        return (
          vendorEntry.indexOf(search) !== -1 ||
          invoice.indexOf(search) !== -1 ||
          ("#" + invoice).indexOf(search) !== -1 ||
          customer.indexOf(search) !== -1 ||
          failureReason.indexOf(search) !== -1
        );
      });
    }
    // Categories whose column the current tab hides are ignored (wiki/design-system/table-filter.md).
    var visible = getVisibleFilterCategories();
    if (visible.vendor_entry && tableFilterState.appliedSelectedVendorEntries.size) {
      list = list.filter(function (entry) {
        return tableFilterState.appliedSelectedVendorEntries.has(
          String((entry && entry.vendorEntry) || ""),
        );
      });
    }
    if (visible.customer && tableFilterState.appliedSelectedCustomers.size) {
      list = list.filter(function (entry) {
        return tableFilterState.appliedSelectedCustomers.has(
          String((entry && entry.customer) || ""),
        );
      });
    }
    if (visible.status && tableFilterState.appliedSelectedStatuses.size) {
      list = list.filter(function (entry) {
        return tableFilterState.appliedSelectedStatuses.has(
          String((entry && entry.status) || ""),
        );
      });
    }
    if (visible.method && tableFilterState.appliedSelectedMethods.size) {
      list = list.filter(function (entry) {
        return tableFilterState.appliedSelectedMethods.has(
          String((entry && entry.methodType) || ""),
        );
      });
    }
    if (
      visible.failure_reason &&
      tableFilterState.appliedSelectedFailureReasons.size
    ) {
      list = list.filter(function (entry) {
        return tableFilterState.appliedSelectedFailureReasons.has(
          String(getFailureReason(entry) || ""),
        );
      });
    }
    if (
      visible.amount &&
      (tableFilterState.appliedAmountMin !== "" || tableFilterState.appliedAmountMax !== "")
    ) {
      list = list.filter(function (entry) {
        return amountInRange(entry && entry.amount, tableFilterState.appliedAmountMin, tableFilterState.appliedAmountMax);
      });
    }
    DATE_CATEGORIES.forEach(function (category) {
      var range = getDateFields(category);
      var from = range.appliedInitiatedDateFrom || "";
      var to = range.appliedInitiatedDateTo || "";
      if (!visible[category] || (!from && !to)) return;
      var columnKey = FILTER_CATEGORY_COLUMNS[category];
      list = list.filter(function (entry) {
        var dateKey = getEntryDateIso(entry, columnKey);
        if (!dateKey) return false;
        if (from && dateKey < from) return false;
        if (to && dateKey > to) return false;
        return true;
      });
    });
    return list;
  }

  // Filter categories follow the table's columns (wiki/design-system/table-filter.md):
  // one category per filterable column header, the same on every tab, labelled like the
  // column. Rows with no value for a filtered column simply don't match.
  /** Amount filter input: keep digits and one decimal point. */
  function cleanAmountInput(value) {
    var cleaned = String(value || "").replace(/[^0-9.]/g, "");
    var dot = cleaned.indexOf(".");
    if (dot !== -1)
      cleaned = cleaned.slice(0, dot + 1) + cleaned.slice(dot + 1).replace(/\./g, "");
    return cleaned;
  }

  function amountInRange(amount, min, max) {
    var value = Number(amount);
    if (!isFinite(value)) return false;
    if (min !== "" && value < Number(min)) return false;
    if (max !== "" && value > Number(max)) return false;
    return true;
  }

  function formatAmountBound(value) {
    if (value === "") return "Any";
    return (CURRENCY_SYMBOLS[PAGE_CURRENCY] || "$") + Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  var FILTER_CATEGORY_COLUMNS = {
    amount: "amount",
    vendor_entry: "vendorEntry",
    customer: "customer",
    status: "status",
    method: "paymentMethod",
    failure_reason: "failureReason",
    initiated_date: "dateInitiated",
    processed_date: "dateProcessed",
  };
  // Date Processed is added per tab (Paid), so it is not in the column config.
  var VIRTUAL_FILTER_COLUMNS = {
    dateProcessed: { key: "dateProcessed", label: "Date Processed" },
  };

  function getFilterColumn(panel) {
    var key = FILTER_CATEGORY_COLUMNS[panel];
    if (!key) return null;
    if (VIRTUAL_FILTER_COLUMNS[key]) return VIRTUAL_FILTER_COLUMNS[key];
    var source = paginationState.allColumns.length
      ? paginationState.allColumns
      : paginationState.columns;
    // Before columns load, treat every category as available.
    if (!source || !source.length) return { key: key, label: "" };
    for (var i = 0; i < source.length; i++) {
      if (source[i] && source[i].key === key) return source[i];
    }
    return null;
  }

  function getFilterCategoryLabel(panel) {
    var col = getFilterColumn(panel);
    if (col && col.label) return col.label;
    return panel === "vendor_entry" ? "Vendor Entry" : "";
  }

  function getVisibleFilterCategories() {
    var visible = {};
    Object.keys(FILTER_CATEGORY_COLUMNS).forEach(function (panel) {
      visible[panel] = panel === "vendor_entry" || !!getFilterColumn(panel);
    });
    return visible;
  }

  var DATE_CATEGORIES = ["initiated_date", "processed_date"];
  var DATE_FIELDS = [
    "initiatedDateFrom",
    "initiatedDateTo",
    "initiatedDateFromDraft",
    "initiatedDateToDraft",
    "initiatedDateActiveField",
    "initiatedDateMonth",
    "appliedInitiatedDateFrom",
    "appliedInitiatedDateTo",
  ];

  function isDateCategory(panel) {
    return DATE_CATEGORIES.indexOf(panel) !== -1;
  }

  // ── Column header filters (column-filter.js) ──
  // Same filter set as the global filter: they read and write its applied values.
  var COLUMN_FILTER_PANELS = { paymentMethod: "method" }; // column key → filter category; not Status: one status per tab (Andrian, 2026-11-20)
  var COLUMN_FILTER_LISTS = {
    method: { set: "appliedSelectedMethods", wrap: "sx-table-filter-methods" },
  };

  function isColumnFilterActive(panel) {
    var list = COLUMN_FILTER_LISTS[panel];
    return !!(list && tableFilterState[list.set] && tableFilterState[list.set].size);
  }

  function emptyDateFields() {
    return {
      initiatedDateFrom: "",
      initiatedDateTo: "",
      initiatedDateFromDraft: "",
      initiatedDateToDraft: "",
      initiatedDateActiveField: "from",
      initiatedDateMonth: null,
      appliedInitiatedDateFrom: "",
      appliedInitiatedDateTo: "",
    };
  }

  /** The date fields of a category: the live panel fields when it is active, else its stored copy. */
  function getDateFields(category) {
    if (category === tableFilterState.dateCategory) return tableFilterState;
    if (!tableFilterState.dateStore[category])
      tableFilterState.dateStore[category] = emptyDateFields();
    return tableFilterState.dateStore[category];
  }

  /** Point the shared date panel at another date category. */
  function switchDateCategory(category) {
    if (!isDateCategory(category) || category === tableFilterState.dateCategory)
      return;
    var saved = {};
    DATE_FIELDS.forEach(function (field) {
      saved[field] = tableFilterState[field];
    });
    tableFilterState.dateStore[tableFilterState.dateCategory] = saved;
    var next = getDateFields(category);
    DATE_FIELDS.forEach(function (field) {
      tableFilterState[field] = next[field];
    });
    tableFilterState.dateCategory = category;
  }

  function getVisibleEntriesForActiveTab() {
    var base = filterEntriesByTab(_activeTableTabKey || "pending");
    var filtered = applyTableFilters(base);
    return getSortedEntries(filtered);
  }

  function normalizeTabKey(tabKey) {
    var key = String(tabKey || "").trim();
    return Object.prototype.hasOwnProperty.call(TAB_STATUS_FILTER, key)
      ? key
      : "pending";
  }

  function isAlwaysVisibleColumn(col) {
    return !!(col && (col.type === "expand" || col.type === "action"));
  }

  function getManageableColumns(columns) {
    return (Array.isArray(columns) ? columns : []).filter(function (col) {
      return col && col.key && !isAlwaysVisibleColumn(col);
    });
  }

  function ensureColumnVisibilityState(columns) {
    var manageableColumns = getManageableColumns(columns);
    var defaultKeys = getDefaultManageableColumnKeys(columns);
    if (!columnVisibilityState.initialized) {
      columnVisibilityState.visibleKeys = new Set(defaultKeys);
      columnVisibilityState.orderedKeys = manageableColumns.map(function (col) {
        return col.key;
      });
      columnVisibilityState.draftVisibleKeys = new Set(defaultKeys);
      columnVisibilityState.draftOrderedKeys = manageableColumns.map(
        function (col) {
          return col.key;
        },
      );
      columnVisibilityState.initialized = true;
      return;
    }
    var validKeys = new Set(
      manageableColumns.map(function (col) {
        return col.key;
      }),
    );
    Array.from(columnVisibilityState.visibleKeys).forEach(function (key) {
      if (!validKeys.has(key)) columnVisibilityState.visibleKeys.delete(key);
    });
    Array.from(columnVisibilityState.draftVisibleKeys).forEach(function (key) {
      if (!validKeys.has(key))
        columnVisibilityState.draftVisibleKeys.delete(key);
    });
    columnVisibilityState.orderedKeys =
      columnVisibilityState.orderedKeys.filter(function (key) {
        return validKeys.has(key);
      });
    columnVisibilityState.draftOrderedKeys =
      columnVisibilityState.draftOrderedKeys.filter(function (key) {
        return validKeys.has(key);
      });
    manageableColumns.forEach(function (col) {
      if (columnVisibilityState.orderedKeys.indexOf(col.key) === -1) {
        columnVisibilityState.orderedKeys.push(col.key);
      }
      if (columnVisibilityState.draftOrderedKeys.indexOf(col.key) === -1) {
        columnVisibilityState.draftOrderedKeys.push(col.key);
      }
    });
    if (!columnVisibilityState.visibleKeys.size && manageableColumns.length) {
      defaultKeys.forEach(function (key) {
        columnVisibilityState.visibleKeys.add(key);
      });
    }
    if (
      !columnVisibilityState.draftVisibleKeys.size &&
      manageableColumns.length
    ) {
      defaultKeys.forEach(function (key) {
        columnVisibilityState.draftVisibleKeys.add(key);
      });
    }
  }

  function tableIcon(file, width, height) {
    if (window.TableUi && typeof window.TableUi.icon === "function") {
      return window.TableUi.icon(file, width, height);
    }
    return "";
  }


  // Every column is available on every tab, so Manage columns always lists all of them.
  // Each tab only decides which columns start switched off (wiki/design-system/table-filter.md
  // #manage-columns). Once the user applies a selection it stays as is on every tab;
  // applying the defaults again (Reset default) hands control back to the per-tab defaults.
  var TAB_COLUMNS_OFF_BY_DEFAULT = {
    pending: ["dateProcessed", "failureReason"],
    "action-required": ["dateProcessed", "failureReason"],
    paid: ["dateInitiated", "failureReason"],
    exceptions: ["dateProcessed"],
  };
  var columnsCustomizedByUser = false;
  var tabColumnsSyncedFor = "";

  function getActiveColumnTab() {
    return normalizeTabKey(_activeTableTabKey || "pending");
  }

  function isOffByDefaultOnTab(key, tab) {
    return (TAB_COLUMNS_OFF_BY_DEFAULT[tab] || []).indexOf(key) !== -1;
  }

  function getTabDependentColumnKeys() {
    var keys = [];
    Object.keys(TAB_COLUMNS_OFF_BY_DEFAULT).forEach(function (tab) {
      TAB_COLUMNS_OFF_BY_DEFAULT[tab].forEach(function (key) {
        if (keys.indexOf(key) === -1) keys.push(key);
      });
    });
    return keys;
  }

  /** On a tab change, apply that tab's defaults, unless the user has chosen columns themselves. */
  function syncTabColumns(columns) {
    var tab = getActiveColumnTab();
    if (tab === tabColumnsSyncedFor) return;
    tabColumnsSyncedFor = tab;
    if (columnsCustomizedByUser) return;
    var defaults = getDefaultManageableColumnKeys(columns);
    getTabDependentColumnKeys().forEach(function (key) {
      var show = defaults.indexOf(key) !== -1;
      [columnVisibilityState.visibleKeys, columnVisibilityState.draftVisibleKeys].forEach(
        function (keys) {
          if (show) keys.add(key);
          else keys.delete(key);
        },
      );
    });
  }

  function getDefaultManageableColumnKeys(columns) {
    var tab = getActiveColumnTab();
    return getManageableColumns(columns)
      .filter(function (col) {
        return !isOffByDefaultOnTab(col.key, tab);
      })
      .filter(function (col) {
        if (col.key === "failureReason") return false;
        return true;
      })
      .map(function (col) {
        return col.key;
      });
  }

  function cloneColumnDraftFromApplied(columns) {
    ensureColumnVisibilityState(columns);
    syncTabColumns(columns);
    columnVisibilityState.draftVisibleKeys = new Set(
      Array.from(columnVisibilityState.visibleKeys),
    );
    columnVisibilityState.draftOrderedKeys =
      columnVisibilityState.orderedKeys.slice();
  }

  function resetColumnDraftToDefault(columns) {
    var defaultKeys = getDefaultManageableColumnKeys(columns);
    columnVisibilityState.draftVisibleKeys = new Set(defaultKeys);
    columnVisibilityState.draftOrderedKeys = getManageableColumns(columns).map(
      function (col) {
        return col.key;
      },
    );
  }

  function commitColumnDraft() {
    columnVisibilityState.visibleKeys = new Set(
      Array.from(columnVisibilityState.draftVisibleKeys),
    );
    columnVisibilityState.orderedKeys =
      columnVisibilityState.draftOrderedKeys.slice();
    var defaults = getDefaultManageableColumnKeys(paginationState.allColumns.length ? paginationState.allColumns : paginationState.columns);
    columnsCustomizedByUser = !(
      defaults.length === columnVisibilityState.visibleKeys.size &&
      defaults.every(function (key) {
        return columnVisibilityState.visibleKeys.has(key);
      })
    );
    // Filter categories depend on which columns are on, so refresh them.
    syncTableFilterUi();
  }

  function setsMatch(a, b) {
    if (a.size !== b.size) return false;
    var isEqual = true;
    a.forEach(function (value) {
      if (!b.has(value)) isEqual = false;
    });
    return isEqual;
  }

  function arraysMatch(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i += 1) {
      if (a[i] !== b[i]) return false;
    }
    return true;
  }

  function isColumnDraftDirty() {
    return (
      !setsMatch(
        columnVisibilityState.draftVisibleKeys,
        columnVisibilityState.visibleKeys,
      ) ||
      !arraysMatch(
        columnVisibilityState.draftOrderedKeys,
        columnVisibilityState.orderedKeys,
      )
    );
  }

  function isColumnDraftDefault(columns) {
    var defaultKeys = getDefaultManageableColumnKeys(columns);
    var defaultOrder = getManageableColumns(columns).map(function (col) {
      return col.key;
    });
    return (
      setsMatch(columnVisibilityState.draftVisibleKeys, new Set(defaultKeys)) &&
      arraysMatch(columnVisibilityState.draftOrderedKeys, defaultOrder)
    );
  }

  function getVisibleColumns(columns) {
    ensureColumnVisibilityState(columns);
    syncTabColumns(columns);
    var originalColumns = Array.isArray(columns) ? columns : [];
    var manageableColumns = getManageableColumns(originalColumns);
    var manageableByKey = new Map();
    var manageColumnsDialog = document.getElementById(
      "sx-manage-columns-dialog",
    );
    var useDraftState = !!(manageColumnsDialog && manageColumnsDialog.open);
    var orderedKeys = useDraftState
      ? columnVisibilityState.draftOrderedKeys
      : columnVisibilityState.orderedKeys;
    var visibleKeys = useDraftState
      ? columnVisibilityState.draftVisibleKeys
      : columnVisibilityState.visibleKeys;
    manageableColumns.forEach(function (col) {
      manageableByKey.set(col.key, col);
    });
    var orderedVisibleManageable = orderedKeys
      .filter(function (key) {
        return manageableByKey.has(key) && visibleKeys.has(key);
      })
      .map(function (key) {
        return manageableByKey.get(key);
      });
    var merged = [];
    var insertedManageable = false;
    originalColumns.forEach(function (col) {
      if (isAlwaysVisibleColumn(col)) {
        merged.push(col);
        return;
      }
      if (!insertedManageable) {
        Array.prototype.push.apply(merged, orderedVisibleManageable);
        insertedManageable = true;
      }
    });
    if (!insertedManageable) {
      Array.prototype.push.apply(merged, orderedVisibleManageable);
    }
    return merged;
  }

  function getRenderableColumns(columns) {
    // Always resolve visibility against the full column set: callers sometimes pass
    // tab-filtered columns, and visibility state drops keys it does not see.
    var full = paginationState.allColumns.length ? paginationState.allColumns : columns;
    return getTabColumns(getVisibleColumns(full));
  }

  /** The columns the active tab offers, before Manage columns is applied. */
  /** Columns the active tab renders. Data columns are never removed per tab; Manage columns decides. */
  function getTabColumns(visibleColumns) {
    return Array.isArray(visibleColumns) ? visibleColumns.slice() : [];
  }

  // Date a paid entry settled: the "complete" activity event, else the last event.
  function getDateProcessedIso(entry) {
    if (!entry || entry.status !== "paid") return "";
    var log = (entry.details && entry.details.activityLog) || [];
    var done = null;
    log.forEach(function (item) {
      if (item && item.type === "complete") done = item;
    });
    var last = done || log[log.length - 1];
    return last && last.date ? String(last.date).slice(0, 10) : "";
  }

  function getEntryDateIso(entry, key) {
    if (key === "dateProcessed") return getDateProcessedIso(entry);
    return String((entry && entry[key]) || "").slice(0, 10);
  }

  function ensureCompleteExchangeColumns(columns) {
    var list = Array.isArray(columns) ? columns.slice() : [];
    var hasFailureReason = list.some(function (col) {
      return col && col.key === "failureReason";
    });
    if (!hasFailureReason) {
      var statusIndex = list.findIndex(function (col) {
        return col && col.key === "status";
      });
      var failureReasonColumn = {
        key: "failureReason",
        label: "Failure Reason",
        sortable: true,
      };
      if (statusIndex >= 0)
        list.splice(statusIndex + 1, 0, failureReasonColumn);
      else list.push(failureReasonColumn);
    }
    return list;
  }

  function getOrderedManageableColumns(columns) {
    ensureColumnVisibilityState(columns);
    var manageableColumns = getManageableColumns(columns);
    var manageableByKey = new Map();
    manageableColumns.forEach(function (col) {
      manageableByKey.set(col.key, col);
    });
    return columnVisibilityState.draftOrderedKeys
      .filter(function (key) {
        return manageableByKey.has(key);
      })
      .map(function (key) {
        return manageableByKey.get(key);
      });
  }

  function moveDraftColumnKeyBefore(movingKey, targetKey) {
    if (!movingKey || !targetKey || movingKey === targetKey) return false;
    var currentOrder = columnVisibilityState.draftOrderedKeys.slice();
    var fromIndex = currentOrder.indexOf(movingKey);
    var toIndex = currentOrder.indexOf(targetKey);
    if (fromIndex === -1 || toIndex === -1) return false;
    currentOrder.splice(fromIndex, 1);
    var nextTargetIndex = currentOrder.indexOf(targetKey);
    currentOrder.splice(nextTargetIndex, 0, movingKey);
    columnVisibilityState.draftOrderedKeys = currentOrder;
    return true;
  }

  function moveDraftColumnKeyToPosition(movingKey, targetKey, position) {
    if (!movingKey || !targetKey || movingKey === targetKey) return false;
    var currentOrder = columnVisibilityState.draftOrderedKeys.slice();
    var fromIndex = currentOrder.indexOf(movingKey);
    var targetIndex = currentOrder.indexOf(targetKey);
    if (fromIndex === -1 || targetIndex === -1) return false;
    currentOrder.splice(fromIndex, 1);
    targetIndex = currentOrder.indexOf(targetKey);
    currentOrder.splice(
      position === "after" ? targetIndex + 1 : targetIndex,
      0,
      movingKey,
    );
    columnVisibilityState.draftOrderedKeys = currentOrder;
    return true;
  }

  function buildManageColumnsRowHTML(col, checked, disabled) {
    var scopeBadge =
      col && col.key === "failureReason"
        ? '<span class="items-center gap-1 rounded px-2 py-0.5 text-xs/4 font-medium border border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300 shrink-0">Exceptions</span>'
        : "";
    return (
      "" +
      '<div data-column-order-row="' +
      escapeHtml(col.key) +
      '" class="group relative flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-gray-50 dark:hover:bg-white/5' +
      (disabled ? " opacity-60" : "") +
      '">' +
      '  <span data-drop-line="before" class="pointer-events-none absolute left-0 right-0 z-10 h-0.5 rounded-full bg-blue-600 opacity-0 transition-opacity duration-100 ease-out" style="top:0;transform:translateY(-50%);"></span>' +
      '  <span data-drop-line="after" class="pointer-events-none absolute left-0 right-0 z-10 h-0.5 rounded-full bg-blue-600 opacity-0 transition-opacity duration-100 ease-out" style="bottom:0;transform:translateY(50%);"></span>' +
      '  <button type="button" draggable="true" data-column-drag-handle="' +
      escapeHtml(col.key) +
      '" class="inline-flex size-5 shrink-0 cursor-grab items-center justify-center rounded text-gray-400 hover:bg-gray-100 hover:text-gray-500 active:cursor-grabbing dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300">' +
      '    <span class="sr-only">Reorder column</span>' +
      '    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4">' +
      '      <path d="M2.40039 10.8001C2.40039 10.1374 2.93765 9.6001 3.60039 9.6001C4.26313 9.6001 4.80039 10.1374 4.80039 10.8001C4.80039 11.4628 4.26313 12.0001 3.60039 12.0001C2.93765 12.0001 2.40039 11.4628 2.40039 10.8001Z" /><path d="M6.80039 10.8001C6.80039 10.1374 7.33765 9.6001 8.00039 9.6001C8.66313 9.6001 9.20039 10.1374 9.20039 10.8001C9.20039 11.4628 8.66313 12.0001 8.00039 12.0001C7.33765 12.0001 6.80039 11.4628 6.80039 10.8001Z" /><path d="M12.4004 9.6001C11.7376 9.6001 11.2004 10.1374 11.2004 10.8001C11.2004 11.4628 11.7376 12.0001 12.4004 12.0001C13.0631 12.0001 13.6004 11.4628 13.6004 10.8001C13.6004 10.1374 13.0631 9.6001 12.4004 9.6001Z" /><path d="M2.40039 6.00005C2.40039 5.33731 2.93765 4.80005 3.60039 4.80005C4.26313 4.80005 4.80039 5.33731 4.80039 6.00005C4.80039 6.66279 4.26313 7.20005 3.60039 7.20005C2.93765 7.20005 2.40039 6.66279 2.40039 6.00005Z" /><path d="M6.80039 6.00005C6.80039 5.33731 7.33765 4.80005 8.00039 4.80005C8.66313 4.80005 9.20039 5.33731 9.20039 6.00005C9.20039 6.66279 8.66313 7.20005 8.00039 7.20005C7.33765 7.20005 6.80039 6.66279 6.80039 6.00005Z" /><path d="M12.4004 4.80005C11.7376 4.80005 11.2004 5.33731 11.2004 6.00005C11.2004 6.66279 11.7376 7.20005 12.4004 7.20005C13.0631 7.20005 13.6004 6.66279 13.6004 6.00005C13.6004 5.33731 13.0631 4.80005 12.4004 4.80005Z" />' +
      "    </svg>" +
      "  </button>" +
      '  <app-checkbox class="min-w-0" data-column-visibility-toggle="' +
      escapeHtml(col.key) +
      '"' +
      (checked ? " checked" : "") +
      (disabled ? " disabled" : "") +
      ">" +
      '<span class="flex min-w-0 flex-1 items-center gap-2">' +
      '<span class="truncate">' +
      escapeHtml(col.label || col.key) +
      "</span>" +
      scopeBadge +
      "</span></app-checkbox>" +
      "</div>"
    );
  }

  function getUrlTabKey() {
    try {
      var params = new URLSearchParams(window.location.search || "");
      return normalizeTabKey(params.get("tab"));
    } catch (err) {
      return "pending";
    }
  }

  function setUrlTabKey(tabKey) {
    try {
      var nextTabKey = normalizeTabKey(tabKey);
      var url = new URL(window.location.href);
      url.searchParams.set("tab", nextTabKey);
      window.history.replaceState({}, "", url.toString());
    } catch (err) {
      // Ignore URL update failures; tab state still changes in memory.
    }
  }

  function getSortDirectionForKey(key) {
    return sortState.key === key ? sortState.direction : "";
  }

  function cycleSortDirection(key) {
    if (!key) return;
    if (sortState.key !== key) {
      sortState.key = key;
      sortState.direction = "asc";
      return;
    }
    if (sortState.direction === "asc") {
      sortState.direction = "desc";
      return;
    }
    if (sortState.direction === "desc") {
      sortState.key = "";
      sortState.direction = "";
      return;
    }
    sortState.direction = "asc";
  }

  function getSortedEntries(entries) {
    var list = Array.isArray(entries) ? entries.slice() : [];
    var key = sortState.key;
    var direction = sortState.direction;
    if (!key || !direction) return list;

    var multiplier = direction === "desc" ? -1 : 1;
    var statusRank = { pending: 1, paid: 2, exception: 3 };
    list.sort(function (a, b) {
      var av;
      var bv;

      if (key === "amount") {
        av = Number(a && a.amount) || 0;
        bv = Number(b && b.amount) || 0;
        if (av === bv) return 0;
        return (av > bv ? 1 : -1) * multiplier;
      }

      if (key === "dateInitiated" || key === "dateProcessed") {
        av = new Date(getEntryDateIso(a, key) + "T00:00:00").getTime();
        bv = new Date(getEntryDateIso(b, key) + "T00:00:00").getTime();
        av = Number.isFinite(av) ? av : 0;
        bv = Number.isFinite(bv) ? bv : 0;
        if (av === bv) return 0;
        return (av > bv ? 1 : -1) * multiplier;
      }

      if (key === "status") {
        av = statusRank[String((a && a.status) || "").toLowerCase()] || 99;
        bv = statusRank[String((b && b.status) || "").toLowerCase()] || 99;
        if (av === bv) return 0;
        return (av > bv ? 1 : -1) * multiplier;
      }

      if (key === "paymentMethod") {
        av = (
          String((a && a.paymentMethod) || "") +
          " " +
          String((a && a.paymentMethodEnding) || "")
        )
          .trim()
          .toLowerCase();
        bv = (
          String((b && b.paymentMethod) || "") +
          " " +
          String((b && b.paymentMethodEnding) || "")
        )
          .trim()
          .toLowerCase();
        var pmCmp = av.localeCompare(bv, undefined, {
          numeric: true,
          sensitivity: "base",
        });
        if (pmCmp === 0) return 0;
        return pmCmp * multiplier;
      }

      av = String((a && a[key]) || "").toLowerCase();
      bv = String((b && b[key]) || "").toLowerCase();
      var cmp = av.localeCompare(bv, undefined, {
        numeric: true,
        sensitivity: "base",
      });
      if (cmp === 0) return 0;
      return cmp * multiplier;
    });
    return list;
  }

  function isPendingLikeStatus(status) {
    return status === "pending" || status === "processing";
  }

  function normalizeStatusValue(status) {
    var value = String(status || "")
      .trim()
      .toLowerCase();
    if (value === "completed") return "paid";
    if (value === "failed") return "exception";
    if (
      value === "pending" ||
      value === "processing" ||
      value === "paid" ||
      value === "exception" ||
      value === "declined"
    )
      return value;
    return "pending";
  }

  function normalizeMethodTypeValue(entry) {
    var methodType = String((entry && entry.methodType) || "")
      .trim()
      .toLowerCase();
    if (
      methodType === "card" ||
      methodType === "ach" ||
      methodType === "smart_exchange" ||
      (HAS_CHECK_METHOD && methodType === "check")
    )
      return methodType;

    var infoType = String(
      (entry &&
        entry.details &&
        entry.details.paymentInfo &&
        entry.details.paymentInfo.type) ||
        "",
    )
      .trim()
      .toLowerCase();
    if (infoType === "card" || infoType === "ach") return infoType;
    if (HAS_CHECK_METHOD && infoType === "check") return "check";
    if (infoType === "smartexchange" || infoType === "smart_exchange")
      return "smart_exchange";

    var method = String((entry && entry.paymentMethod) || "")
      .trim()
      .toLowerCase();
    if (method === "card") return "card";
    if (method === "ach" || method === "bank account") return "ach";
    if (HAS_CHECK_METHOD && method.indexOf("check") !== -1) return "check";
    if (method === "smart exchange") return "smart_exchange";
    return "smart_exchange";
  }

  function getMethodLabelFromType(methodType) {
    return METHOD_TYPE_LABELS[methodType] || "SMART Exchange";
  }

  function getStatusLabel(status) {
    return STATUS_LABELS[status] || "Pending";
  }

  // The status to show for an entry. Rows on the Action Required worklist read
  // 'Action Required' instead of the bare 'Pending' the data carries.
  function getDisplayStatus(entry) {
    if (isPendingManualReviewEntry(entry)) return "action-required";
    return entry ? entry.status : "pending";
  }

  function getDeclineReason(entry) {
    if (!entry || !entry.details) return "";
    if (
      typeof entry.details.declineReason === "string" &&
      entry.details.declineReason.trim()
    ) {
      return entry.details.declineReason.trim();
    }
    var log = Array.isArray(entry.details.activityLog)
      ? entry.details.activityLog
      : [];
    for (var i = log.length - 1; i >= 0; i -= 1) {
      var item = log[i];
      if (
        item &&
        item.comment &&
        String(item.action || "")
          .toLowerCase()
          .indexOf("declined") !== -1
      ) {
        return String(item.comment).trim();
      }
    }
    return "";
  }

  function getFailureReason(entry) {
    if (!entry) return "";
    var declineReason = getDeclineReason(entry);
    if (declineReason) return declineReason;
    var details =
      entry.details && typeof entry.details === "object" ? entry.details : {};
    var directReason = [
      entry.failureReason,
      entry.exceptionReason,
      details.failureReason,
      details.exceptionReason,
      details.error,
      details.errorMessage,
      details.declineReason,
    ].find(function (value) {
      return typeof value === "string" && value.trim();
    });
    if (directReason) return String(directReason).trim();
    var log = Array.isArray(entry && entry.details && entry.details.activityLog)
      ? entry.details.activityLog
      : [];
    for (var i = log.length - 1; i >= 0; i -= 1) {
      var item = log[i];
      var action = String((item && item.action) || "").trim();
      var comment = String(
        (item && (item.comment || item.description)) || "",
      ).trim();
      var lower = action.toLowerCase();
      if (
        lower.indexOf("failed") !== -1 ||
        lower.indexOf("declined") !== -1 ||
        lower.indexOf("revoked") !== -1 ||
        lower.indexOf("rejected") !== -1 ||
        lower.indexOf("error") !== -1
      ) {
        return comment || action;
      }
    }
    return "";
  }

  function getDeclineDate(entry) {
    if (!entry || !entry.details || !Array.isArray(entry.details.activityLog))
      return "";
    var log = entry.details.activityLog;
    for (var i = log.length - 1; i >= 0; i -= 1) {
      var item = log[i];
      if (
        item &&
        item.date &&
        String(item.action || "")
          .toLowerCase()
          .indexOf("declined") !== -1
      ) {
        return formatDate(String(item.date).split("T")[0]);
      }
    }
    return "";
  }

  function normalizeDetails(details) {
    if (!details || typeof details !== "object") {
      return { notes: "", paymentInfo: null, attachments: [], activityLog: [] };
    }
    return {
      notes: typeof details.notes === "string" ? details.notes : "",
      paymentInfo:
        details.paymentInfo && typeof details.paymentInfo === "object"
          ? details.paymentInfo
          : null,
      attachments: Array.isArray(details.attachments)
        ? details.attachments
        : [],
      activityLog: Array.isArray(details.activityLog)
        ? details.activityLog
        : [],
      declineReason:
        typeof details.declineReason === "string" ? details.declineReason : "",
      requiresSignature: details.requiresSignature === true,
      requiresDocumentReview: details.requiresDocumentReview === true,
      processing:
        details.processing && typeof details.processing === "object"
          ? details.processing
          : null,
    };
  }

  function getEntryAttachments(entry) {
    return entry && entry.details && Array.isArray(entry.details.attachments)
      ? entry.details.attachments
      : [];
  }

  function requiresDocumentReview(entry) {
    if (!entry || !entry.details) return false;
    return (
      entry.details.requiresDocumentReview === true ||
      getEntryAttachments(entry).length > 0
    );
  }

  function requiresSignature(entry) {
    return !!(
      entry &&
      entry.details &&
      entry.details.requiresSignature === true
    );
  }

  function requiresGetPaidAction(entry) {
    return !!(
      entry &&
      isPendingLikeStatus(entry.status) &&
      (requiresDocumentReview(entry) || requiresSignature(entry))
    );
  }

  // Tabs that surface the inline "Mark as Paid" action. Manual-review rows now live
  // only on 'action-required'; 'pending' stays listed so the Get Paid panel opened
  // from a deep link still offers the action. Paid and Exceptions stay read-only.
  function activeTabShowsManualActions() {
    var key = normalizeTabKey(_activeTableTabKey || "pending");
    return key === "pending" || key === "action-required";
  }

  function isPendingManualReviewEntry(entry) {
    if (
      !entry ||
      !isPendingLikeStatus(entry.status) ||
      requiresGetPaidAction(entry)
    )
      return false;
    return String(entry.methodType || "").toLowerCase() === "card";
  }

  function isPendingAutoProcessingEntry(entry) {
    if (
      !entry ||
      !isPendingLikeStatus(entry.status) ||
      requiresGetPaidAction(entry)
    )
      return false;
    return String(entry.methodType || "").toLowerCase() === "ach";
  }

  function parseEntryDate(value) {
    var raw = String(value || "").trim();
    if (!raw) return null;
    var normalized = raw.indexOf("T") === -1 ? raw + "T00:00:00" : raw;
    var date = new Date(normalized);
    return isNaN(date.getTime()) ? null : date;
  }

  function getAutoSettleDays(entry) {
    var configured =
      entry && entry.details && entry.details.processing
        ? Number(entry.details.processing.autoSettleAfterDays)
        : NaN;
    return Number.isFinite(configured) && configured > 0 ? configured : 2;
  }

  function shouldAutoSettlePendingAch(entry) {
    if (!isPendingAutoProcessingEntry(entry)) return false;
    var processing =
      entry.details && entry.details.processing ? entry.details.processing : {};
    var now = new Date();
    var expectedDate = parseEntryDate(processing.expectedSettlementDate);
    if (expectedDate) return now.getTime() >= expectedDate.getTime();
    var initiatedDate = parseEntryDate(entry.dateInitiated);
    if (!initiatedDate) return false;
    var elapsedDays = (now.getTime() - initiatedDate.getTime()) / 86400000;
    return elapsedDays >= getAutoSettleDays(entry);
  }

  function autoSettlePendingAchIfReady(entry) {
    if (!shouldAutoSettlePendingAch(entry)) return entry;
    entry.status = "paid";
    if (entry.details && Array.isArray(entry.details.activityLog)) {
      var hasComplete = entry.details.activityLog.some(function (logItem) {
        return logItem && logItem.type === "complete";
      });
      if (!hasComplete) {
        var expectedDate =
          entry.details.processing &&
          entry.details.processing.expectedSettlementDate
            ? entry.details.processing.expectedSettlementDate
            : new Date().toISOString();
        entry.details.activityLog.push({
          user: "System",
          action: "completed ACH settlement",
          date: expectedDate,
          type: "complete",
        });
      }
    }
    return entry;
  }

  var EXCHANGE_OVERRIDES_STORAGE_KEY =
    PAGE_CONFIG.storageKey || "sx_exchange_entry_overrides_v1";

  function readExchangeEntryOverrides() {
    try {
      var raw = localStorage.getItem(EXCHANGE_OVERRIDES_STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (error) {
      return {};
    }
  }

  function writeExchangeEntryOverride(invoice, patch) {
    var key = String(invoice || "").trim();
    if (!key) return;
    var overrides = readExchangeEntryOverrides();
    overrides[key] = Object.assign({}, overrides[key] || {}, patch || {});
    try {
      localStorage.setItem(
        EXCHANGE_OVERRIDES_STORAGE_KEY,
        JSON.stringify(overrides),
      );
    } catch (error) {}
  }

  function normalizeEntry(entry, index) {
    if (!entry || typeof entry !== "object") {
      console.warn("Skipping malformed exchange row at index", index, entry);
      return null;
    }
    var methodType = normalizeMethodTypeValue(entry);
    var normalized = {
      amount: Number(entry.amount) || 0,
      currency: PAGE_CURRENCY || (typeof entry.currency === "string" ? entry.currency : "USD"),
      vendorEntry:
        typeof entry.vendorEntry === "string" ? entry.vendorEntry : "",
      invoice: typeof entry.invoice === "string" ? entry.invoice : "",
      customer: typeof entry.customer === "string" ? entry.customer : "",
      dateInitiated:
        typeof entry.dateInitiated === "string" ? entry.dateInitiated : "",
      paymentMethod: getMethodLabelFromType(methodType),
      methodType: methodType,
      paymentMethodEnding:
        typeof entry.paymentMethodEnding === "string"
          ? entry.paymentMethodEnding
          : "",
      // SX Paid Benefits demo: "ach-plus" | "check" (net-settled / limited access, sx-paid-benefits.js).
      paidBenefitMethod:
        typeof entry.paidBenefitMethod === "string" ? entry.paidBenefitMethod : "",
      status: normalizeStatusValue(entry.status),
      payeeId:
        typeof entry.payeeId === "string"
          ? entry.payeeId
          : (_myBusiness && _myBusiness.id) || "my-business",
      details: normalizeDetails(entry.details),
    };
    var overrides = readExchangeEntryOverrides();
    var saved = overrides[normalized.invoice];
    if (saved && typeof saved === "object") {
      if (saved.status) normalized.status = normalizeStatusValue(saved.status);
      if (saved.methodType)
        normalized.methodType = normalizeMethodTypeValue({
          methodType: saved.methodType,
        });
      if (typeof saved.paymentMethodEnding === "string")
        normalized.paymentMethodEnding = saved.paymentMethodEnding;
      if (typeof saved.paymentMethod === "string")
        normalized.paymentMethod = saved.paymentMethod;
      if (saved.details && typeof saved.details === "object") {
        normalized.details = Object.assign({}, normalized.details, {
          activityLog: Array.isArray(saved.details.activityLog)
            ? saved.details.activityLog
            : normalized.details.activityLog,
          declineReason:
            typeof saved.details.declineReason === "string"
              ? saved.details.declineReason
              : normalized.details.declineReason,
        });
      }
    }
    if (
      normalized.status === "pending" &&
      isPendingAutoProcessingEntry(normalized)
    ) {
      normalized.status = "processing";
    }
    normalized = autoSettlePendingAchIfReady(normalized);
    normalized.failureReason = getFailureReason(normalized);
    return normalized;
  }

  // ── Dynamic <thead> builder ──

  function supplierHeaderExtras(col) {
    var html = "";
    if (col.key === "dateInitiated") {
      html +=
        '<span class="inline-flex size-5 shrink-0 items-center justify-center" tabindex="0" data-tooltip="The date the payment was initiated by your customer to you.">' +
        tableIcon("info-14.svg", 14, 14) +
        "</span>";
    }
    if (col.type === "paymentMethod") {
      html +=
        '<span class="inline-flex size-5 shrink-0 items-center justify-center" tabindex="0" data-tooltip="How this payment is sent.">' +
        tableIcon("info-14.svg", 14, 14) +
        "</span>";
    }
    return html;
  }

  // Header filter icon on Payment Method (not Status: one status per tab) (column-filter.js).
  function supplierHeaderFilter(col) {
    var panel = COLUMN_FILTER_PANELS[col && col.key];
    if (!IS_SUPPLIER_PORTAL || !panel || !window.ColumnFilter) return "";
    return window.ColumnFilter.button(
      panel,
      getFilterCategoryLabel(panel) || col.label,
      isColumnFilterActive(panel),
      { style: "exchange" },
    );
  }

  function buildTheadHTML(columns) {
    var html = "<thead><tr>";

    columns.forEach(function (col) {
      var base = IS_SUPPLIER_PORTAL
        ? "border-b border-dashed border-gray-300 dark:border-white/15"
        : "border-b border-gray-200 dark:border-white/10";

      if (col.type === "expand") {
        html +=
          '<th scope="col" class="' +
          base +
          (IS_SUPPLIER_PORTAL
            ? " h-[52px] w-[52px] min-w-[52px] p-4"
            : " w-10 min-w-10 h-[52px] px-0") +
          ' text-center align-middle whitespace-nowrap"><span class="sr-only">Expand</span></th>';
        return;
      }

      if (col.type === "action") {
        html +=
          '<th data-action-column scope="col" class="' +
          base +
          " h-[52px] bg-white py-0 align-middle whitespace-nowrap dark:bg-gray-900 " +
          // w-px: the column hugs its widest button (Get paid / Mark as paid + menu).
          (IS_SUPPLIER_PORTAL ? "w-px px-4" : "w-px pr-4 pl-3 sm:pr-2") +
          '"><span class="sr-only">Action</span></th>';
        return;
      }

      var widthClass = "";
      if (IS_SUPPLIER_PORTAL) {
        if (col.key === "amount") widthClass = " w-[162px]";
        else if (col.key === "invoice") widthClass = " w-[120px]";
        else if (col.key === "dateInitiated") widthClass = " w-[186px]";
        else if (col.type === "paymentMethod") widthClass = " w-[192px]";
        else if (col.type === "status") widthClass = " w-[200px]";
      }
      var alignClass =
        IS_SUPPLIER_PORTAL && col.key === "amount" ? " text-right" : " text-left";
      var thClass =
        base +
        widthClass +
        " h-[52px] px-4 align-middle text-xs font-medium uppercase tracking-[0.6px] whitespace-nowrap text-gray-500 dark:text-gray-400" +
        alignClass;
      html += '<th scope="col" class="' + thClass + '">';

      var headerFilter = supplierHeaderFilter(col);
      if (col.sortable || col.filterable || headerFilter) {
        var headerBtnAttrs = "";
        if (col.sortable) {
          headerBtnAttrs +=
            ' data-sort-key="' + escapeHtml(col.key || "") + '"';
        }
        var justify =
          IS_SUPPLIER_PORTAL && col.key === "amount" ? " justify-end" : "";
        html +=
          '<div class="flex w-full items-center gap-1' +
          justify +
          '">';
        html +=
          '<button type="button"' +
          headerBtnAttrs +
          ' class="group inline-flex cursor-pointer items-center gap-1 rounded-sm text-left text-xs font-medium uppercase tracking-[0.6px] text-gray-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-400">';
        html += "<span>" + escapeHtml(col.label) + "</span>";

        if (col.sortable) {
          var sortDirection = getSortDirectionForKey(col.key || "");
          html += buildSortBadgeHTML(sortDirection);
        }

        html += "</button>";
        if (IS_SUPPLIER_PORTAL) html += supplierHeaderExtras(col);
        html += headerFilter;
        html += "</div>";
      } else {
        html += escapeHtml(col.label);
      }

      html += "</th>";
    });

    html += "</tr></thead>";
    return html;
  }

  function buildSortBadgeHTML(sortDirection) {
    var sortBtnClass = IS_SUPPLIER_PORTAL
      ? sortDirection
        ? "inline-flex size-5 shrink-0 items-center justify-center text-blue-600 dark:text-blue-400"
        : "inline-flex size-5 shrink-0 items-center justify-center text-gray-400 group-hover:text-gray-600 dark:text-gray-500"
      : sortDirection
        ? "inline-flex size-6 items-center justify-center rounded-md bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300"
        : "inline-flex size-6 items-center justify-center rounded-md bg-gray-100 text-gray-700 dark:bg-white/10 dark:text-gray-400";
    var sortIcon =
      sortDirection === "asc"
        ? ICON_SORT_ASC
        : sortDirection === "desc"
          ? ICON_SORT_DESC
          : ICON_SORT;
    return (
      '<span data-sort-badge="true" class="' +
      sortBtnClass +
      '">' +
      sortIcon +
      "</span>"
    );
  }

  function syncSortBadges(table) {
    if (!table) return;
    var sortButtons = table.querySelectorAll("[data-sort-key]");
    sortButtons.forEach(function (button) {
      var key = button.getAttribute("data-sort-key") || "";
      if (!key) return;
      var direction = getSortDirectionForKey(key);
      var badge = button.querySelector('[data-sort-badge="true"]');
      var badgeHtml = buildSortBadgeHTML(direction);
      if (!badge) {
        button.insertAdjacentHTML("beforeend", badgeHtml);
        return;
      }
      badge.outerHTML = badgeHtml;
    });
  }

  // ── Cell renderers by type ──

  function renderCellValue(col, entry) {
    switch (col.type) {
      case "paymentMethod":
        // SX Paid Benefits: an ACH Plus payment says so (net-settled, full access).
        if (IS_SUPPLIER_PORTAL && entry.paidBenefitMethod === "ach-plus" && window.SXPaidBenefits && window.SXPaidBenefits.on())
          return '<span class="truncate text-sm font-medium text-gray-900 dark:text-white">ACH Plus</span>';
        return renderPaymentMethod(entry);
      case "status":
        return renderStatus(getDisplayStatus(entry));
      default:
        break;
    }

    switch (col.key) {
      case "amount":
        if (IS_SUPPLIER_PORTAL) {
          // SX Paid Benefits (TCDM-5313): a net-settled payment shows the net amount under the gross one.
          var pbNet = window.SXPaidBenefits && window.SXPaidBenefits.netSettled ? window.SXPaidBenefits.netSettled(entry) : null;
          return (
            '<span class="font-medium text-gray-900 dark:text-white">' +
            formatCurrency(entry.amount, entry.currency) +
            '</span> <span class="font-normal text-gray-500 dark:text-gray-400">' +
            escapeHtml(entry.currency) +
            "</span>" +
            (pbNet
              ? '<span data-pb-net class="block text-xs/4 font-normal text-gray-500 dark:text-gray-400">Net ' +
                formatCurrency(pbNet.net, entry.currency) + "</span>"
              : "")
          );
        }
        return (
          formatCurrency(entry.amount, entry.currency) +
          ' <span class="text-gray-500 dark:text-gray-400">' +
          escapeHtml(entry.currency) +
          "</span>"
        );
      case "invoice":
        if (IS_SUPPLIER_PORTAL) {
          return (
            '<span class="text-sm font-normal text-gray-500 dark:text-gray-400">' +
            escapeHtml(entry.invoice) +
            "</span>"
          );
        }
        return (
          '<button type="button" data-get-paid-invoice="' +
          escapeHtml(entry.invoice) +
          '" class="cursor-pointer p-0 text-sm font-medium text-gray-500 transition-colors hover:text-gray-900 dark:text-gray-400 dark:hover:text-white">#' +
          escapeHtml(entry.invoice) +
          "</button>"
        );
      case "dateInitiated":
        return formatDate(entry.dateInitiated);
      case "dateProcessed":
        return getDateProcessedIso(entry)
          ? formatDate(getDateProcessedIso(entry))
          : "-";
      case "failureReason":
        return escapeHtml(getFailureReason(entry) || "--");
      default:
        return escapeHtml(entry[col.key] || "");
    }
  }

  function paymentBrandMark(kind) {
    if (!IS_SUPPLIER_PORTAL) return kind === "ach" ? ICON_ACH : ICON_VISA;
    if (kind === "ach") {
      return (
        '<span class="truncate text-sm font-medium text-gray-900 dark:text-white">ACH</span>'
      );
    }
    return (
      '<span class="inline-flex h-4 w-6 shrink-0 items-center justify-center overflow-hidden rounded-[2px] bg-[linear-gradient(17deg,#222357_14%,#254AA5_88%)]">' +
      tableIcon("brand-mark.svg", 18, 6) +
      "</span>"
    );
  }

  function renderPaymentMethod(entry) {
    var method = entry.paymentMethod;
    var ending = entry.paymentMethodEnding;
    var info = entry && entry.details ? entry.details.paymentInfo || {} : {};

    if (entry.methodType === "ach") {
      var payee = getResolvedPayee(entry);
      var receivingBank =
        resolveReceivingBankAccount(entry, info) ||
        (payee && payee.bankAccounts && payee.bankAccounts[0]);
      var achLast4 =
        getDigits(
          receivingBank &&
            (receivingBank.accountNumber ||
              receivingBank.maskedAccount ||
              receivingBank.last4 ||
              ""),
        ).slice(-4) ||
        getDigits(info && info.accountNumber).slice(-4) ||
        getDigits(ending).slice(-4);
      // UK portal, Paid and Exceptions: bank icon + last 4 digits of the bank account (TCDM-5274).
      if (IS_SUPPLIER_PORTAL && HAS_CHECK_METHOD && achLast4 && /^(paid|exception|declined)$/.test(String(entry.status || ""))) {
        return (
          '<span class="flex h-full items-center gap-1.5 leading-5">' +
          ICON_ACH +
          '<span class="truncate text-sm font-medium text-gray-900 dark:text-white">' +
          escapeHtml(achLast4) +
          "</span></span>"
        );
      }
      if (IS_SUPPLIER_PORTAL) return paymentBrandMark("ach");
      return (
        '<span class="inline-flex items-center ' +
        (IS_SUPPLIER_PORTAL ? "gap-1.5" : "gap-x-2") +
        '">' +
        paymentBrandMark("ach") +
        '<span class="text-sm font-medium text-gray-900 dark:text-white">' +
        escapeHtml(achLast4 || "") +
        "</span>" +
        "</span>"
      );
    }

    if (HAS_CHECK_METHOD && entry.methodType === "check") {
      // Check icon + last 4 digits of the check number (TCDM-5274).
      var checkLast4 = getDigits(info && info.checkNumber).slice(-4);
      return (
        '<span class="flex h-full items-center gap-1.5 leading-5">' +
        ICON_CHECK_RECEIPT +
        '<span class="truncate text-sm font-medium text-gray-900 dark:text-white">' +
        escapeHtml(checkLast4 || METHOD_TYPE_LABELS.check) +
        "</span></span>"
      );
    }

    if (entry.methodType === "card") {
      var customer = getCustomerForEntry(entry);
      var cardDetails = getPayerCardDetailsForRender(entry, info, customer);
      var last4 =
        getDigits(
          cardDetails &&
            (cardDetails.fullCardNumber || cardDetails.maskedCardNumber || ""),
        ).slice(-4) || getDigits(ending).slice(-4);
      return (
        '<span class="inline-flex items-center ' +
        (IS_SUPPLIER_PORTAL ? "gap-1.5" : "gap-x-2") +
        '">' +
        paymentBrandMark("card") +
        '<span class="text-sm font-medium text-gray-900 dark:text-white">' +
        escapeHtml(last4) +
        "</span>" +
        "</span>"
      );
    }

    if (entry.methodType === "smart_exchange" && entry.status === "paid") {
      var sxCustomer = getCustomerForEntry(entry);
      var sxCardDetails = getPayerCardDetailsForRender(entry, info, sxCustomer);
      var sxLast4 =
        getDigits(
          sxCardDetails &&
            (sxCardDetails.fullCardNumber ||
              sxCardDetails.maskedCardNumber ||
              ""),
        ).slice(-4) || getDigits(ending).slice(-4);
      if (sxLast4) {
        return (
          '<span class="inline-flex items-center ' +
          (IS_SUPPLIER_PORTAL ? "gap-1.5" : "gap-x-2") +
          '">' +
          paymentBrandMark("card") +
          '<span class="text-sm font-medium text-gray-900 dark:text-white">' +
          escapeHtml(sxLast4) +
          "</span>" +
          "</span>"
        );
      }
    }

    // A SMART Exchange row that has not settled has no method yet — printing
    // "SMART Exchange" here reads as a chosen method. An em dash says empty.
    // Pages that set showTokenMethod (Supplier Portal: "SMART Exchange",
    // Consumer Portal: "Smart Disburse") show the token label, as the design does.
    if (
      entry.methodType === "smart_exchange" &&
      entry.status !== "paid" &&
      PAGE_CONFIG.showTokenMethod
    ) {
      return (
        '<span class="text-sm font-medium text-gray-900 dark:text-white">' +
        escapeHtml(METHOD_TYPE_LABELS.smart_exchange) +
        "</span>"
      );
    }
    if (entry.methodType === "smart_exchange" && entry.status !== "paid") {
      return (
        '<span class="text-sm text-gray-400 dark:text-gray-500" data-tooltip="No payment method selected">' +
        '<span aria-hidden="true">&mdash;</span>' +
        '<span class="sr-only">No payment method selected</span>' +
        "</span>"
      );
    }

    return (
      '<span class="text-sm font-medium text-gray-900 dark:text-white">' +
      escapeHtml(method) +
      "</span>"
    );
  }

  function renderStatus(status) {
    if (IS_SUPPLIER_PORTAL) {
      var supplierBadge = {
        pending: "border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-400",
        "action-required": "border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-400",
        processing: "border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-400",
        paid: "border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-400",
        exception: "border-red-200 bg-red-100 text-red-800 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-400",
        declined: "border-red-200 bg-red-100 text-red-800 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-400",
      };
      var withClock = status === "pending" || status === "action-required";
      // Figma R3 27080:95041 / 27080:88095 (TCDM-5295, every region): Paid and Failed get a left icon
      // (check-circle, exclamation-circle); Paid's border is green/300.
      var withFailed = status === "exception";
      var withPaid = status === "paid";
      var withIcon = withClock || withFailed || withPaid;
      var badgeCls = supplierBadge[status] || supplierBadge.pending;
      if (withPaid) badgeCls = badgeCls.replace("border-emerald-200", "border-emerald-300");
      return (
        '<span class="inline-flex items-center justify-center whitespace-nowrap rounded border text-sm/5 font-medium ' +
        (withIcon ? "gap-0.5 py-0.5 pr-2 pl-1 " : "gap-1 px-2 py-0.5 ") +
        badgeCls +
        '">' +
        (withClock ? tableIcon("clock-14.svg", 14, 14) : "") +
        (withFailed ? tableIcon("exclamation-circle-14.svg", 14, 14) : "") +
        (withPaid ? tableIcon("check-circle-14.svg", 14, 14) : "") +
        escapeHtml(getStatusLabel(status)) +
        "</span>"
      );
    }
    var badgeClasses = STATUS_STYLES[status] || STATUS_STYLES.pending;
    if (status === "processing") {
      return (
        '<span tabindex="0" data-tooltip="ACH is processing automatically. Standard ACH processing time is typically 1-2 business days." class="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs/4 font-medium border cursor-default ' +
        badgeClasses +
        '">' +
        escapeHtml(getStatusLabel(status)) +
        "</span>"
      );
    }
    return (
      '<span class="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs/4 font-medium border ' +
      badgeClasses +
      '">' +
      escapeHtml(getStatusLabel(status)) +
      "</span>"
    );
  }

  function initProcessingStatusTooltip() {
    var tooltip = null;
    var tooltipText =
      "ACH is processing automatically. Standard ACH processing time is typically 1-2 business days.";

    function ensureTooltip() {
      if (tooltip) return tooltip;
      tooltip = document.createElement("div");
      tooltip.className =
        "pointer-events-none fixed z-[240] hidden w-[343px] max-w-[calc(100vw-2rem)] rounded-lg bg-gray-900 p-3 text-left text-sm/5 font-normal text-gray-100 shadow-xs dark:bg-gray-950 dark:ring-1 dark:ring-white/10";
      tooltip.textContent = tooltipText;
      document.body.appendChild(tooltip);
      return tooltip;
    }

    function positionTooltip(target) {
      var el = ensureTooltip();
      el.classList.remove("hidden");
      var rect = target.getBoundingClientRect();
      var tipRect = el.getBoundingClientRect();
      var left = rect.left + rect.width / 2 - tipRect.width / 2;
      left = Math.max(8, Math.min(left, window.innerWidth - tipRect.width - 8));
      var top = rect.top - tipRect.height - 10;
      if (top < 8) top = rect.bottom + 10;
      el.style.left = left + "px";
      el.style.top = top + "px";
    }

    document.addEventListener("mouseover", function (event) {
      var target = event.target.closest('[data-processing-tooltip="true"]');
      if (!target) return;
      positionTooltip(target);
    });

    document.addEventListener("mouseout", function (event) {
      var target = event.target.closest('[data-processing-tooltip="true"]');
      if (
        !target ||
        (event.relatedTarget && target.contains(event.relatedTarget))
      )
        return;
      if (tooltip) tooltip.classList.add("hidden");
    });
  }

  function renderActionMenu(entry, includeDecline, includeCardDetails) {
    var itemsHtml =
      '<a href="#" data-get-paid-invoice="' +
      escapeHtml(entry.invoice) +
      '" class="block cursor-pointer px-3 py-1.5 text-sm whitespace-nowrap text-gray-700 focus:bg-gray-100 focus:text-gray-900 focus:outline-hidden dark:text-gray-300 dark:focus:bg-white/5 dark:focus:text-white">View Details</a>';
    if (includeCardDetails) {
      itemsHtml +=
        '<a href="#" data-view-card-invoice="' +
        escapeHtml(entry.invoice) +
        '" class="block cursor-pointer px-3 py-1.5 text-sm whitespace-nowrap text-gray-700 focus:bg-gray-100 focus:text-gray-900 focus:outline-hidden dark:text-gray-300 dark:focus:bg-white/5 dark:focus:text-white">View Card Details</a>';
    }
    if (includeDecline) {
      itemsHtml +=
        '<a href="#" data-decline-invoice="' +
        escapeHtml(entry.invoice) +
        '" class="block cursor-pointer px-3 py-1.5 text-sm font-medium whitespace-nowrap text-red-600 focus:bg-red-50 focus:text-red-700 focus:outline-hidden dark:text-red-400 dark:focus:bg-red-500/10 dark:focus:text-red-300">Decline</a>';
    }

    return (
      '<el-dropdown class="inline-block">' +
      '<button data-action-menu-trigger="true" class="' +
      (IS_SUPPLIER_PORTAL
        ? "inline-flex size-7 cursor-pointer items-center justify-center rounded border border-gray-300 bg-white p-1 shadow-xs hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-white/15 dark:bg-white/5 dark:shadow-none dark:hover:bg-white/10"
        : "flex cursor-pointer items-center justify-center rounded-md bg-white p-1 text-gray-700 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-white/10 dark:text-gray-300 dark:shadow-none dark:inset-ring-white/10 dark:hover:bg-white/20 dark:hover:text-white") +
      '">' +
      '<span class="sr-only">Open options</span>' +
      (IS_SUPPLIER_PORTAL
        ? tableIcon("dots-vertical-18.svg", 18, 18)
        : ICON_THREE_DOTS) +
      "</button>" +
      '<el-menu anchor="bottom end" popover class="min-w-32 rounded-md bg-white shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(2)] dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10 transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none">' +
      '<div class="py-1">' +
      itemsHtml +
      "</div>" +
      "</el-menu>" +
      "</el-dropdown>"
    );
  }

  function renderActionCell(entry) {
    if (
      requiresGetPaidAction(entry) ||
      (entry.status === "pending" && entry.methodType === "smart_exchange")
    ) {
      if (IS_SUPPLIER_PORTAL) {
        return (
          '<button type="button" data-get-paid-invoice="' +
          escapeHtml(entry.invoice) +
          '" class="cursor-pointer rounded bg-blue-600 px-2 py-1 text-sm leading-5 font-semibold text-white shadow-sm hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-500 dark:shadow-none dark:hover:bg-blue-400 dark:focus-visible:outline-blue-500">Get Paid</button>'
        );
      }
      return (
        '<div class="inline-flex items-center justify-end gap-2">' +
        '<button type="button" data-get-paid-invoice="' +
        escapeHtml(entry.invoice) +
        '" class="cursor-pointer rounded-md bg-blue-600 px-2 py-1 text-sm font-semibold text-white shadow-xs hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-500 dark:shadow-none dark:hover:bg-blue-400 dark:focus-visible:outline-blue-500">Get Paid</button>' +
        renderActionMenu(entry, true) +
        "</div>"
      );
    }

    if (activeTabShowsManualActions() && isPendingManualReviewEntry(entry)) {
      return (
        '<div class="inline-flex items-center justify-end gap-2">' +
        '<button type="button" data-mark-paid-invoice="' +
        escapeHtml(entry.invoice) +
        '" class="cursor-pointer rounded-md bg-white px-2 py-1 text-sm font-semibold text-gray-700 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-white/10 dark:text-gray-300 dark:shadow-none dark:inset-ring-white/10 dark:hover:bg-white/20 dark:hover:text-white">Mark as Paid</button>' +
        renderActionMenu(entry, false, true) +
        "</div>"
      );
    }

    if (activeTabShowsManualActions() && isPendingLikeStatus(entry.status)) {
      return renderActionMenu(entry, false);
    }

    // 3-dot dropdown for ACH / Card
    return renderActionMenu(entry, false);
  }

  // ── Row builders ──

  function buildMainRowHTML(entry, columns, isLast) {
    var cb = isLast ? "" : CLASS_NAMES.cellBorder;
    var html =
      '<tr data-row data-method-type="' +
      escapeHtml(String(entry.methodType || "")) +
      '" data-invoice="' +
      escapeHtml(String(entry.invoice || "")) +
      '" class="' +
      CLASS_NAMES.row +
      (IS_SUPPLIER_PORTAL
        ? " group cursor-pointer hover:bg-gray-50 dark:hover:bg-white/5"
        : "") +
      '">';

    columns.forEach(function (col) {
      if (col.type === "expand") {
        html +=
          '<td class="' +
          (IS_SUPPLIER_PORTAL
            ? "h-[52px] w-[52px] min-w-[52px] p-0 align-middle text-center"
            : "h-12 w-10 min-w-10 align-middle py-2 px-0 text-center") +
          " whitespace-nowrap" +
          cb +
          '">' +
          '<button type="button" data-row-toggle aria-expanded="false" class="' +
          (IS_SUPPLIER_PORTAL
            ? "inline-flex h-[52px] w-full cursor-pointer items-center justify-center"
            : "inline-flex items-center justify-center rounded-md p-1 hover:bg-gray-200 dark:bg-white/10 dark:hover:bg-white/20") +
          '">' +
          '<svg class="size-4 text-gray-600 dark:text-gray-300 transition-transform duration-200" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>' +
          "</button>" +
          "</td>";
        return;
      }

      if (col.type === "action") {
        var actionClass = CLASS_NAMES.actionCell;
        if (IS_SUPPLIER_PORTAL) {
          actionClass = actionClass
            .replace("pr-4 pl-3", "px-4")
            .replace(" sm:pr-2", "");
          actionClass +=
            " group-hover:bg-gray-50 dark:group-hover:bg-gray-900 dark:group-hover:bg-linear-to-r dark:group-hover:from-white/5 dark:group-hover:to-white/5";
        }
        html +=
          '<td data-action-column class="' +
          actionClass +
          cb +
          '">' +
          renderActionCell(entry) +
          "</td>";
        return;
      }

      var cellClass;
      if (IS_SUPPLIER_PORTAL && col.key === "amount") {
        cellClass =
          "h-[52px] align-middle px-4 text-right text-sm whitespace-nowrap" +
          cb;
      } else if (col.type === "status" || col.type === "paymentMethod") {
        cellClass = "h-[52px] align-middle px-4 whitespace-nowrap" + cb;
      } else if (
        col.key === "invoice" ||
        col.key === "dateInitiated" ||
        col.key === "dateProcessed"
      ) {
        cellClass =
          "h-[52px] align-middle px-4 text-sm whitespace-nowrap text-gray-500 dark:text-gray-400" +
          cb;
      } else {
        cellClass =
          "h-[52px] align-middle px-4 text-sm font-medium whitespace-nowrap text-gray-900 dark:text-white" +
          cb;
      }

      html +=
        '<td class="' +
        cellClass +
        '">' +
        renderCellValue(col, entry) +
        "</td>";
    });

    html += "</tr>";
    return html;
  }

  // ── Detail Row: Section builders (Figma-matched layout) ──

  var DETAIL_LABEL =
    "w-[156px] shrink-0 p-4 text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400";
  var DETAIL_SEPARATOR =
    '<div class="border-t border-gray-200 dark:border-white/10"></div>';

  function buildNotesSection(entry) {
    if (!entry.details.notes) return "";
    return (
      '<div class="flex">' +
      '<div class="' +
      DETAIL_LABEL +
      '">Notes</div>' +
      '<div class="flex-1 p-4 text-sm font-medium text-gray-900 dark:text-white">' +
      escapeHtml(entry.details.notes) +
      "</div>" +
      "</div>"
    );
  }

  function buildStatusSection(entry) {
    var displayStatus = getDisplayStatus(entry);
    var statusClass = STATUS_STYLES[displayStatus] || STATUS_STYLES.pending;
    var declineReason =
      entry.status === "declined" ? getDeclineReason(entry) : "";
    return (
      '<div class="flex">' +
      '<div class="' +
      DETAIL_LABEL +
      '">Status</div>' +
      '<div class="flex-1 flex flex-col items-start gap-2 p-4">' +
      (IS_SUPPLIER_PORTAL
        ? renderStatus(displayStatus)
        : '<span class="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs/4 font-medium border ' +
          statusClass +
          '">' +
          escapeHtml(getStatusLabel(displayStatus)) +
          "</span>") +
      "</div>" +
      "</div>"
    );
  }

  /**
   * SX Paid Benefits (TCDM-5313, PB-13 / PB-14): a net-settled payment gets an Amount section with the fee as its own
   * line item, Gross → Fee → Net, even when the payment came with no line items. Copy TODO(confirm).
   */
  function buildPaidBenefitAmountSection(entry) {
    var pb = window.SXPaidBenefits;
    var info = IS_SUPPLIER_PORTAL && pb && pb.netSettled ? pb.netSettled(entry) : null;
    if (!info) return "";
    var cur = entry.currency;
    var row = function (label, value, strong) {
      return '<div class="grid grid-cols-2 gap-4 self-stretch">' +
        '<span class="text-sm font-medium text-gray-900 dark:text-gray-100">' + escapeHtml(label) + "</span>" +
        '<span class="text-right text-sm ' + (strong ? "font-semibold text-gray-900 dark:text-white" : "font-normal text-gray-700 dark:text-gray-300") + '">' + escapeHtml(value) + "</span></div>";
    };
    return (
      '<div class="flex" data-pb-amount>' +
      '<div class="' + DETAIL_LABEL + '">Amount</div>' +
      '<div class="flex-1 p-4">' +
        '<div class="flex w-full max-w-md flex-col gap-2 rounded-md bg-gray-50 p-4 outline-1 -outline-offset-1 outline-gray-200 dark:bg-white/5 dark:outline-white/10">' +
          row("Payment amount", formatCurrency(info.gross, cur)) +
          row(info.name, "−" + formatCurrency(info.fee, cur)) +
          '<div class="self-stretch border-t border-gray-200 dark:border-white/10"></div>' +
          row("Net amount", formatCurrency(info.net, cur), true) +
        "</div>" +
      "</div>" +
      "</div>"
    );
  }

  function buildAttachmentsSection(entry) {
    var attachments = entry.details.attachments;
    if (!attachments || !attachments.length) return "";

    // SX Paid Benefits (TCDM-5315, PB-08 / PB-10): free ACH or Check from a Paid Benefit Payor — the documents
    // still show that they exist, but view and download are locked, with the option to purchase (TCDM-5314).
    var pb = window.SXPaidBenefits;
    if (IS_SUPPLIER_PORTAL && pb && pb.locked(entry, "documents")) {
      var chips = attachments
        .map(function (att) {
          return pb.lockedSample(att.name || "");
        })
        .join("");
      return (
        '<div class="flex">' +
        '<div class="' +
        DETAIL_LABEL +
        '">Attachments</div>' +
        '<div class="flex-1 p-4 flex flex-col items-start gap-3">' +
        '<div class="flex flex-wrap items-start gap-3">' +
        chips +
        "</div>" +
        pb.lockedNotice({
          feature: "documents",
          title: "Documents are locked.", // TODO(confirm)
          text: "Included with Card and ACH Plus payments.", // TODO(confirm)
        }) +
        "</div>" +
        "</div>"
      );
    }

    var badges = "";
    attachments.forEach(function (att, idx) {
      badges +=
        '<button type="button" data-attachment-preview="true" data-attachment-name="' +
        escapeHtml(att.name || "") +
        '" data-attachment-index="' +
        idx +
        '" command="show-modal" commandfor="gp-review-dialog" class="inline-flex items-center gap-1.5 rounded border border-gray-200 bg-gray-100 px-2 py-0.5 text-sm font-medium text-gray-800 transition-colors hover:bg-gray-200 dark:border-white/10 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10 cursor-pointer">' +
        ICON_DOCUMENT +
        escapeHtml(att.name || "") +
        "</button>";
    });

    return (
      '<div class="flex">' +
      '<div class="' +
      DETAIL_LABEL +
      '">Attachments</div>' +
      '<div class="flex-1 p-4 flex flex-wrap items-center gap-2">' +
      badges +
      "</div>" +
      "</div>"
    );
  }

  var paymentInfoCopyIdCounter = 0;
  var EMPTY_DETAIL_VALUE =
    '<span class="text-gray-400 dark:text-gray-500">—</span>';

  // Payment info: each row is a 2-col layout (both flex-1, gap-6 = 24px)
  function buildPaymentInfoRow(label, value, hasCopy) {
    var valueHtml = value;
    if (hasCopy) {
      var copyId = "sx-payment-copy-" + ++paymentInfoCopyIdCounter;
      var requiresReveal = hasCopy === "revealed";
      var isMaskedValue = /[•]/.test(String(value || ""));
      var hideByDefault = requiresReveal || isMaskedValue;
      valueHtml =
        '<button type="button" data-copy-id="' +
        copyId +
        '"' +
        (requiresReveal ? ' data-copy-requires-reveal="true"' : "") +
        (isMaskedValue ? ' data-copy-masked="true"' : "") +
        ' class="copy-btn inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-gray-700 transition-colors hover:bg-gray-200 dark:text-gray-300 dark:hover:bg-white/20 cursor-pointer' +
        (hideByDefault ? " hidden" : "") +
        '">' +
        '<span id="' +
        copyId +
        '" class="text-sm font-normal">' +
        value +
        "</span>" +
        ICON_COPY +
        "</button>";
    }

    return (
      '<div class="flex gap-6">' +
      '<dt class="flex-1 text-sm font-medium text-gray-900 dark:text-gray-100">' +
      label +
      "</dt>" +
      '<dd class="flex-1 flex items-center gap-6 text-sm text-gray-700 dark:text-gray-300">' +
      (valueHtml || EMPTY_DETAIL_VALUE) +
      "</dd>" +
      "</div>"
    );
  }

  function getSafeTextValue(value) {
    var str = String(value || "").trim();
    return str ? escapeHtml(str) : EMPTY_DETAIL_VALUE;
  }

  function getSafeMultilineValue(value) {
    var str = String(value || "").trim();
    return str ? escapeHtml(str).replace(/\n/g, "<br>") : EMPTY_DETAIL_VALUE;
  }

  function getMaskedLast4(raw, prefix) {
    var digits = getDigits(raw);
    if (!digits) return "";
    return (prefix || "•••• ") + digits.slice(-4);
  }

  function buildMaskedCardField(maskedValue, fieldName, revealedValue) {
    if (!maskedValue) return EMPTY_DETAIL_VALUE;
    var safeMasked = escapeHtml(maskedValue);
    var safeRevealed = escapeHtml(revealedValue || maskedValue);
    return (
      '<span data-mask-field="' +
      fieldName +
      '" class="inline-block whitespace-nowrap" data-masked="' +
      safeMasked +
      '" data-revealed="' +
      safeRevealed +
      '">' +
      safeMasked +
      "</span>"
    );
  }

  function buildMaskedAchField(maskedValue, revealedValue) {
    if (!maskedValue) return EMPTY_DETAIL_VALUE;
    var safeMasked = escapeHtml(maskedValue);
    var safeRevealed = escapeHtml(revealedValue || maskedValue);
    return (
      '<span data-ach-mask-field="true" data-masked="' +
      safeMasked +
      '" data-revealed="' +
      safeRevealed +
      '" class="inline-block whitespace-nowrap">' +
      safeMasked +
      "</span>"
    );
  }

  function findMatchingBusinessBankAccount(info) {
    var banks =
      _myBusiness && Array.isArray(_myBusiness.bankAccounts)
        ? _myBusiness.bankAccounts
        : [];
    if (!banks.length) return null;
    var targetLast4 = getDigits(info && info.accountNumber).slice(-4);
    var targetBankName = String((info && info.bankName) || "")
      .trim()
      .toLowerCase();
    for (var i = 0; i < banks.length; i++) {
      var bank = banks[i];
      var bankLast4 = getDigits(
        bank && (bank.accountNumber || bank.maskedAccount || ""),
      ).slice(-4);
      var bankName = String(bank && (bank.bankName || bank.displayName || ""))
        .trim()
        .toLowerCase();
      if (targetLast4 && bankLast4 && targetLast4 === bankLast4) return bank;
      if (targetBankName && bankName && targetBankName === bankName)
        return bank;
    }
    return null;
  }

  function resolveReceivingBankAccount(entry, info) {
    var banks =
      _myBusiness && Array.isArray(_myBusiness.bankAccounts)
        ? _myBusiness.bankAccounts
        : [];
    if (!banks.length) return null;

    var endingLast4 = getDigits(entry && entry.paymentMethodEnding).slice(-4);
    if (endingLast4) {
      for (var i = 0; i < banks.length; i++) {
        var bank = banks[i];
        var bankLast4 = getDigits(
          bank &&
            (bank.accountNumber || bank.maskedAccount || bank.last4 || ""),
        ).slice(-4);
        if (bankLast4 && bankLast4 === endingLast4) return bank;
      }
    }

    var byInfo = findMatchingBusinessBankAccount(info);
    if (byInfo) return byInfo;

    return banks[0];
  }

  function getResolvedPayee(entry) {
    if (!_myBusiness) return null;
    if (
      entry &&
      entry.payeeId &&
      _myBusiness.id &&
      entry.payeeId !== _myBusiness.id
    )
      return null;
    return _myBusiness;
  }

  function mergeMyBusinessProfile(business, profile) {
    var next =
      business && typeof business === "object"
        ? Object.assign({}, business)
        : {};
    var normalized = window.normalizeMyCompanyProfile
      ? window.normalizeMyCompanyProfile(profile)
      : null;
    if (!normalized || !normalized.legalName) return next;
    next.id = String(next.id || normalized.id || "my-business");
    next.name = normalized.legalName;
    next.legalName = normalized.legalName;
    if (normalized.legalAddress && normalized.legalAddress.displayText) {
      next.address = normalized.legalAddress.displayText;
      next.mailingAddress = Object.assign({}, next.mailingAddress || {}, {
        name: normalized.legalName,
        address: normalized.legalAddress.displayText,
      });
    }
    return next;
  }

  // TCDM-5295: no red failure box in the expanded row (not in Figma); the reason is in the Failure Reason
  // column and the Activity Log.
  function exceptionBannerHtml() {
    return "";
  }

  function getExceptionContextMessage(entry) {
    if (entry && entry.status === "declined") {
      var declineReason = getDeclineReason(entry);
      return declineReason
        ? "Declined: " + declineReason
        : "Payment was declined and needs review.";
    }
    var log =
      entry && entry.details && Array.isArray(entry.details.activityLog)
        ? entry.details.activityLog
        : [];
    for (var i = log.length - 1; i >= 0; i--) {
      var item = log[i];
      if (item && item.type === "failed" && item.action)
        return String(item.action);
    }
    return "Payment is in exception state and requires review.";
  }

  function getCustomerForEntry(entry) {
    var targetCustomerName = String((entry && entry.vendorEntry) || "")
      .trim()
      .toLowerCase();
    var targetVendorEntry = String((entry && entry.customer) || "")
      .trim()
      .toLowerCase();
    for (var i = 0; i < _customers.length; i++) {
      var customer = _customers[i];
      var customerName = String((customer && customer.name) || "")
        .trim()
        .toLowerCase();
      if (targetCustomerName && customerName === targetCustomerName)
        return customer;
      var vendorEntries = Array.isArray(customer && customer.vendorEntries)
        ? customer.vendorEntries
        : [];
      for (var j = 0; j < vendorEntries.length; j++) {
        if (
          String(vendorEntries[j] || "")
            .trim()
            .toLowerCase() === targetVendorEntry
        )
          return customer;
      }
    }
    return null;
  }

  function getPayerCardDetailsForRender(entry, info, customer) {
    var paymentInfo = info || {};
    var payerCardInfo = paymentInfo.payerCard || paymentInfo;
    var myBusiness = getResolvedPayee(entry);
    var cardHolderName =
      (myBusiness &&
        (window.getMyCompanyDisplayName
          ? window.getMyCompanyDisplayName(myBusiness)
          : myBusiness.legalName || myBusiness.name)) ||
      (customer && customer.name) ||
      payerCardInfo.cardholderName ||
      entry.vendorEntry ||
      "";
    var cardHolderAddress =
      payerCardInfo.cardholderAddress ||
      paymentInfo.cardholderAddress ||
      (myBusiness &&
        (window.getMyCompanyAddressText
          ? window.getMyCompanyAddressText(myBusiness)
          : (myBusiness.mailingAddress && myBusiness.mailingAddress.address) ||
            myBusiness.address)) ||
      (customer && customer.address) ||
      "";
    var cardNumberRaw = String(
      paymentInfo.cardNumber ||
        payerCardInfo.cardNumber ||
        entry.paymentMethodEnding ||
        "",
    );
    var cardDigits = cardNumberRaw.replace(/\D/g, "");
    var cardLast4 = cardDigits.length >= 4 ? cardDigits.slice(-4) : "0000";
    var fullCardNumber =
      cardDigits.length >= 13
        ? cardDigits
            .slice(0, 16)
            .replace(/(.{4})/g, "$1 ")
            .trim()
        : "4000 0000 0000 " + cardLast4;
    var maskedCardNumber = "•••• " + cardLast4;
    var expiryFull = String(
      paymentInfo.expires || payerCardInfo.expires || "12/2026",
    );
    var rawCvc = String(
      paymentInfo.cvcFull ||
        paymentInfo.cvc ||
        payerCardInfo.cvcFull ||
        payerCardInfo.cvc ||
        "",
    ).trim();
    var cvcDigits = rawCvc.replace(/\D/g, "");
    var cvcValue = cvcDigits.length >= 3 ? cvcDigits.slice(0, 3) : "999";
    var maskedCvc = "•••";
    return {
      cardHolderName: cardHolderName,
      cardHolderAddress: cardHolderAddress,
      cardType: paymentInfo.cardType || payerCardInfo.cardType || "Visa",
      network: window.CardNetwork.of(
        paymentInfo.cardType || payerCardInfo.cardType || fullCardNumber,
      ),
      maskedCardNumber: maskedCardNumber,
      fullCardNumber: fullCardNumber,
      expiryFull: expiryFull,
      maskedCvc: maskedCvc,
      cvcValue: cvcValue,
    };
  }

  function getPaymentMethodDetailsVariant(
    status,
    methodType,
    entry,
    info,
    payee,
  ) {
    if (status === "pending" && methodType === "smart_exchange") {
      return {
        key: "smart_exchange_unselected",
        typeLabel: METHOD_TYPE_LABELS.smart_exchange,
        titleLabel: "No Payment Method Selected",
        revealKind: "",
        rowsHtml:
          '<div class="rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-600 dark:border-white/10 dark:bg-white/5 dark:text-gray-300">' +
          "No payment method selected yet. Click 'Get Paid' to choose how you want to be paid." +
          "</div>",
      };
    }

    if (methodType === "ach") {
      var receivingBank =
        resolveReceivingBankAccount(entry, info) ||
        (payee && payee.bankAccounts && payee.bankAccounts[0]);
      var achName = getSafeTextValue(
        (receivingBank &&
          (receivingBank.name ||
            receivingBank.displayName ||
            receivingBank.bankName)) ||
          (info && (info.accountHolder || info.bankName)),
      );
      var achAccountLast4 =
        getDigits(
          receivingBank &&
            (receivingBank.accountNumber ||
              receivingBank.maskedAccount ||
              receivingBank.last4 ||
              ""),
        ).slice(-4) || getDigits(info && info.accountNumber).slice(-4);
      var achRoutingLast4 =
        getDigits(
          receivingBank &&
            (receivingBank.routingNumber ||
              receivingBank.maskedRouting ||
              receivingBank.routing ||
              ""),
        ).slice(-4) || getDigits(info && info.routingNumber).slice(-4);
      var achAccountMasked =
        (receivingBank && receivingBank.maskedAccount) ||
        (achAccountLast4 ? "••••" + achAccountLast4 : "");
      var achRoutingMasked =
        (receivingBank && receivingBank.maskedRouting) ||
        (achRoutingLast4 ? "••••" + achRoutingLast4 : "");
      var achAccountRevealed = String(
        (receivingBank && receivingBank.accountNumber) ||
          (info && info.accountNumber) ||
          "",
      ).trim();
      var achRoutingRevealed = String(
        (receivingBank &&
          (receivingBank.routingNumber || receivingBank.routing)) ||
          (info && info.routingNumber) ||
          "",
      ).trim();
      var achAddress = getSafeMultilineValue(
        (receivingBank && receivingBank.address) || (info && info.address),
      );
      var accountCopyId = "sx-payment-copy-" + ++paymentInfoCopyIdCounter;
      var routingCopyId = "sx-payment-copy-" + ++paymentInfoCopyIdCounter;
      var achCardHtml =
        '<div data-ach-info-card class="flex flex-col items-start self-stretch">' +
        '<div class="flex items-center justify-between self-stretch px-4 py-2 rounded-t-md border border-gray-200 bg-gray-100 dark:border-white/10 dark:bg-white/10">' +
        '<span class="text-sm font-semibold text-gray-900 dark:text-gray-100">Account Details</span>' +
        "<span></span>" +
        "</div>" +
        '<div class="flex flex-col items-start gap-2 self-stretch p-4 rounded-b-md border-r border-b border-l border-gray-200 bg-gray-50 dark:border-white/10 dark:bg-white/5">' +
        '<div class="grid grid-cols-2 gap-4 self-stretch">' +
        '<span class="text-sm font-medium text-gray-900 dark:text-gray-100">Name</span>' +
        '<span class="text-sm font-normal text-gray-700 dark:text-gray-300">' +
        achName +
        "</span>" +
        "</div>" +
        '<div class="grid grid-cols-2 gap-4 self-stretch">' +
        '<span class="text-sm font-medium text-gray-900 dark:text-gray-100">Account Number</span>' +
        '<button type="button" data-copy-id="' +
        accountCopyId +
        '" data-copy-enabled="false" data-ach-copy-control="true" class="copy-btn -ml-1 inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-gray-700 dark:text-gray-300 pointer-events-none">' +
        '<span id="' +
        accountCopyId +
        '" data-ach-mask-field="true" data-masked="' +
        escapeHtml(achAccountMasked) +
        '" data-revealed="' +
        escapeHtml(achAccountRevealed) +
        '" class="text-sm font-normal">' +
        escapeHtml(achAccountMasked) +
        "</span>" +
        '<span data-copy-icon="true" class="hidden">' +
        ICON_COPY +
        "</span>" +
        "</button>" +
        "</div>" +
        '<div class="grid grid-cols-2 gap-4 self-stretch">' +
        '<span class="text-sm font-medium text-gray-900 dark:text-gray-100">Routing Number</span>' +
        '<button type="button" data-copy-id="' +
        routingCopyId +
        '" data-copy-enabled="false" data-ach-copy-control="true" class="copy-btn -ml-1 inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-gray-700 dark:text-gray-300 pointer-events-none">' +
        '<span id="' +
        routingCopyId +
        '" data-ach-mask-field="true" data-masked="' +
        escapeHtml(achRoutingMasked) +
        '" data-revealed="' +
        escapeHtml(achRoutingRevealed) +
        '" class="text-sm font-normal">' +
        escapeHtml(achRoutingMasked) +
        "</span>" +
        '<span data-copy-icon="true" class="hidden">' +
        ICON_COPY +
        "</span>" +
        "</button>" +
        "</div>" +
        '<div class="grid grid-cols-2 gap-4 self-stretch items-start">' +
        '<span class="text-sm font-medium text-gray-900 dark:text-gray-100">Address</span>' +
        '<div class="flex flex-col items-start gap-1.5">' +
        '<span class="text-sm font-normal text-gray-700 dark:text-gray-300 whitespace-pre-line">' +
        achAddress +
        "</span>" +
        '<button type="button" data-ach-reveal-toggle data-revealed="false" class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded-md px-2.5 py-1.5 text-sm/5 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400 mr-2.5">' +
        '<span data-icon="reveal">' +
        ICON_EYE +
        "</span>" +
        '<span data-icon="hide" class="hidden">' +
        ICON_EYE_SLASH +
        "</span>" +
        "<span data-ach-reveal-text>Reveal Details</span>" +
        "</button>" +
        "</div>" +
        "</div>" +
        "</div>" +
        "</div>";
      var achRows = achCardHtml;
      if (status === "exception" || status === "declined") {
        achRows += exceptionBannerHtml(entry);
      }
      return {
        key:
          status === "exception" || status === "declined"
            ? "exception_ach"
            : "ach",
        typeLabel: "ACH",
        titleLabel: "",
        revealKind: "",
        rawCardHtml: achRows,
      };
    }

    if (HAS_CHECK_METHOD && methodType === "check") {
      var checkPayee = getSafeTextValue(
        (info && (info.payeeName || info.accountHolder)) ||
          (payee && (payee.name || payee.legalName)),
      );
      var checkAddress = getSafeMultilineValue(
        (info && info.address) || (payee && payee.address),
      );
      var checkRows =
        buildPaymentInfoRow("Payee", checkPayee, false) +
        buildPaymentInfoRow("Mailed to", checkAddress, false) +
        buildPaymentInfoRow(
          "Check Number",
          getSafeTextValue(info && info.checkNumber),
          false,
        );
      if (status === "exception" || status === "declined") {
        checkRows += exceptionBannerHtml(entry);
      }
      return {
        key: status === "exception" || status === "declined" ? "exception_check" : "check",
        typeLabel: METHOD_TYPE_LABELS.check,
        titleLabel: "Check Details",
        revealKind: "",
        rowsHtml: checkRows,
      };
    }

    if (methodType === "card") {
      var customer = getCustomerForEntry(entry);
      var cardDetails = getPayerCardDetailsForRender(entry, info, customer);
      var cardNumberCopyId = "sx-payment-copy-" + ++paymentInfoCopyIdCounter;
      var expiryCopyId = "sx-payment-copy-" + ++paymentInfoCopyIdCounter;
      var cvcCopyId = "sx-payment-copy-" + ++paymentInfoCopyIdCounter;
      var cardRows =
        '<div data-payment-info-card class="flex flex-col items-start self-stretch">' +
        '<div class="flex items-center justify-between self-stretch px-4 py-2 rounded-t-md border border-gray-200 bg-gray-100 dark:border-white/10 dark:bg-white/10">' +
        '<span class="text-sm font-semibold text-gray-900 dark:text-gray-100">Card Details</span>' +
        "<span></span>" +
        "</div>" +
        '<div class="flex flex-col items-start gap-2 self-stretch p-4 rounded-b-md border-r border-b border-l border-gray-200 bg-gray-50 dark:border-white/10 dark:bg-white/5">' +
        '<div class="grid grid-cols-2 gap-4 self-stretch">' +
        '<span class="text-sm font-medium text-gray-900 dark:text-gray-100">Cardholder Name</span>' +
        '<span class="text-sm font-normal text-gray-700 dark:text-gray-300">' +
        getSafeTextValue(cardDetails.cardHolderName) +
        "</span>" +
        "</div>" +
        '<div class="grid grid-cols-2 gap-4 self-stretch items-start">' +
        '<span class="text-sm font-medium text-gray-900 dark:text-gray-100">Cardholder Address</span>' +
        '<span class="text-sm font-normal text-gray-700 dark:text-gray-300 whitespace-pre-line">' +
        getSafeMultilineValue(cardDetails.cardHolderAddress) +
        "</span>" +
        "</div>" +
        '<div class="grid grid-cols-2 gap-4 self-stretch">' +
        '<span class="text-sm font-medium text-gray-900 dark:text-gray-100">Type</span>' +
        '<span class="text-sm font-normal text-gray-700 dark:text-gray-300">' +
        escapeHtml(cardDetails.cardType) +
        "</span>" +
        "</div>" +
        '<div class="grid grid-cols-2 gap-4 self-stretch">' +
        '<span class="text-sm font-medium text-gray-900 dark:text-gray-100">Card Number</span>' +
        '<button type="button" data-copy-id="' +
        cardNumberCopyId +
        '" data-copy-enabled="false" data-card-copy-control="true" class="copy-btn -ml-1 inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-gray-700 dark:text-gray-300 pointer-events-none">' +
        '<span id="' +
        cardNumberCopyId +
        '" data-mask-field="card-number" data-masked="' +
        escapeHtml(cardDetails.maskedCardNumber) +
        '" data-revealed="' +
        escapeHtml(cardDetails.fullCardNumber) +
        '" class="text-sm font-normal">' +
        escapeHtml(cardDetails.maskedCardNumber) +
        "</span>" +
        '<span data-copy-icon="true" class="hidden">' +
        ICON_COPY +
        "</span>" +
        "</button>" +
        "</div>" +
        '<div class="grid grid-cols-2 gap-4 self-stretch">' +
        '<span class="text-sm font-medium text-gray-900 dark:text-gray-100">Valid Thru</span>' +
        '<button type="button" data-copy-id="' +
        expiryCopyId +
        '" data-copy-enabled="false" data-card-copy-control="true" class="copy-btn -ml-1 inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-gray-700 dark:text-gray-300 pointer-events-none">' +
        '<span id="' +
        expiryCopyId +
        '" data-mask-field="card-expiry" data-masked="' +
        escapeHtml(cardDetails.expiryFull) +
        '" data-revealed="' +
        escapeHtml(cardDetails.expiryFull) +
        '" class="text-sm font-normal">' +
        escapeHtml(cardDetails.expiryFull) +
        "</span>" +
        '<span data-copy-icon="true" class="hidden">' +
        ICON_COPY +
        "</span>" +
        "</button>" +
        "</div>" +
        '<div class="grid grid-cols-2 gap-4 self-stretch">' +
        '<span class="text-sm font-medium text-gray-900 dark:text-gray-100">' +
        window.CardNetwork.codeLabel(cardDetails.network, "2") +
        "</span>" +
        '<button type="button" data-copy-id="' +
        cvcCopyId +
        '" data-copy-enabled="false" data-card-copy-control="true" class="copy-btn -ml-1 inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-gray-700 dark:text-gray-300 pointer-events-none">' +
        '<span id="' +
        cvcCopyId +
        '" data-mask-field="card-cvc" data-masked="' +
        escapeHtml(cardDetails.maskedCvc) +
        '" data-revealed="' +
        escapeHtml(cardDetails.cvcValue) +
        '" class="text-sm font-normal">' +
        escapeHtml(cardDetails.maskedCvc) +
        "</span>" +
        '<span data-copy-icon="true" class="hidden">' +
        ICON_COPY +
        "</span>" +
        "</button>" +
        "</div>" +
        '<div class="grid grid-cols-2 gap-4 self-stretch items-start">' +
        "<span></span>" +
        '<button type="button" data-card-reveal-toggle data-revealed="false" class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded-md px-2.5 py-1.5 text-sm/5 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400 mr-2.5 w-fit self-start">' +
        '<span data-icon="reveal">' +
        ICON_EYE +
        "</span>" +
        '<span data-icon="hide" class="hidden">' +
        ICON_EYE_SLASH +
        "</span>" +
        "<span data-card-reveal-text>Reveal Details</span>" +
        "</button>" +
        "</div>" +
        "</div>" +
        "</div>";
      if (status === "exception" || status === "declined") {
        cardRows += exceptionBannerHtml(entry);
      }
      return {
        key:
          status === "exception" || status === "declined"
            ? "exception_card"
            : "card",
        typeLabel: "Card",
        titleLabel: "",
        revealKind: "",
        rawCardHtml: cardRows,
      };
    }

    if (status === "exception" || status === "declined") {
      return {
        key: "exception_smart_exchange_unselected",
        typeLabel: METHOD_TYPE_LABELS.smart_exchange,
        titleLabel: "No Payment Method Selected",
        revealKind: "",
        rowsHtml: "", // TCDM-5295: the title only, no red box
      };
    }

    return {
      key: "smart_exchange",
      typeLabel: METHOD_TYPE_LABELS.smart_exchange,
      titleLabel: "Exchange Details",
      revealKind: "",
      rowsHtml:
        buildPaymentInfoRow(
          "Exchange ID",
          getSafeTextValue(info && info.exchangeId),
          false,
        ) +
        buildPaymentInfoRow(
          "Exchange Rate",
          getSafeTextValue(info && info.exchangeRate),
          false,
        ) +
        buildPaymentInfoRow(
          "Source Amount",
          getSafeTextValue(info && info.sourceAmount),
          false,
        ) +
        buildPaymentInfoRow(
          "Target Amount",
          getSafeTextValue(info && info.targetAmount),
          false,
        ) +
        buildPaymentInfoRow(
          "Settlement Date",
          getSafeTextValue(info && info.settlementDate),
          false,
        ),
    };
  }

  function buildPaymentMethodDetailsSection(variant) {
    var revealKind = variant.revealKind;
    var revealAttr =
      revealKind === "card"
        ? " data-payment-info-card"
        : revealKind === "ach"
          ? " data-ach-info-card"
          : "";
    var revealLink =
      revealKind === "card"
        ? '<button type="button" data-card-reveal-toggle data-revealed="false" class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded-md px-2.5 py-1.5 text-sm/5 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400 mr-2.5">' +
          '<span data-icon="reveal">' +
          ICON_EYE +
          "</span>" +
          '<span data-icon="hide" class="hidden">' +
          ICON_EYE_SLASH +
          "</span>" +
          "<span data-card-reveal-text>Reveal Details</span>" +
          "</button>"
        : revealKind === "ach"
          ? '<button type="button" data-ach-reveal-toggle data-revealed="false" class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded-md px-2.5 py-1.5 text-sm/5 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400 mr-2.5">' +
            '<span data-icon="reveal">' +
            ICON_EYE +
            "</span>" +
            '<span data-icon="hide" class="hidden">' +
            ICON_EYE_SLASH +
            "</span>" +
            "<span data-ach-reveal-text>Reveal Details</span>" +
            "</button>"
          : "";

    if (variant.rawCardHtml) {
      return (
        '<div class="flex">' +
        '<div class="' +
        DETAIL_LABEL +
        '">Payment Method<br>Details</div>' +
        '<div class="flex-1 p-4">' +
        '<div class="w-[460px] max-w-full">' +
        variant.rawCardHtml +
        "</div>" +
        "</div>" +
        "</div>"
      );
    }

    return (
      '<div class="flex">' +
      '<div class="' +
      DETAIL_LABEL +
      '">Payment Method<br>Details</div>' +
      '<div class="flex-1 p-4">' +
      "<div" +
      revealAttr +
      ' class="flex flex-col gap-2 w-[460px] max-w-full">' +
      '<div class="flex gap-6">' +
      '<div class="flex-1 text-sm font-medium text-gray-900 dark:text-white">' +
      variant.titleLabel +
      "</div>" +
      '<div class="flex-1 flex items-center">' +
      revealLink +
      "</div>" +
      "</div>" +
      "<div>" +
      '<div class="border-t border-gray-200 dark:border-white/10"></div>' +
      '<dl class="mt-2 flex flex-col gap-3">' +
      variant.rowsHtml +
      "</dl>" +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>"
    );
  }

  function PaymentMethodDetails(params) {
    if (!params) return "";
    var status = params.status;
    var methodType = params.methodType;
    var payment = params.payment;
    var payee = params.payee;
    var info = payment && payment.details ? payment.details.paymentInfo : null;
    var variant = getPaymentMethodDetailsVariant(
      status,
      methodType,
      payment,
      info || {},
      payee,
    );
    if (!variant) return "";
    return buildPaymentMethodDetailsSection(variant);
  }

  function buildPaymentInfoSection(entry) {
    var info = entry.details.paymentInfo;
    var payee = getResolvedPayee(entry);
    return PaymentMethodDetails({
      status: entry.status,
      methodType: entry.methodType,
      payment: entry,
      payee: payee,
      paymentInfo: info || {},
    });
  }

  // Activity log — matches Figma Activity Log component (31822:55675)
  function buildInlineActivityDescription(description, timestampLabel) {
    if (!timestampLabel) return description || "";
    return (
      (description || "") +
      '<span class="text-gray-700 dark:text-gray-300"><span class="mx-1.5 text-base leading-none align-middle">&middot;</span>' +
      escapeHtml(timestampLabel) +
      "</span>"
    );
  }

  // Figma activity-log icons (14px): clock = pending, in-progress ring = initiated.
  // Paid / exception variants are not in the file, so they follow the same solid style.
  var CONSUMER_ACTIVITY_ICONS = {
    yellow: '<svg viewBox="0 0 14 14" fill="none" aria-hidden="true" class="size-3.5 shrink-0"><path fill-rule="evenodd" clip-rule="evenodd" d="M7 12.6C10.0928 12.6 12.6 10.0928 12.6 7C12.6 3.90721 10.0928 1.4 7 1.4C3.90721 1.4 1.4 3.90721 1.4 7C1.4 10.0928 3.90721 12.6 7 12.6ZM7.7 4.2C7.7 3.8134 7.3866 3.5 7 3.5C6.6134 3.5 6.3 3.8134 6.3 4.2V7C6.3 7.18565 6.37375 7.3637 6.50503 7.49497L8.48492 9.47487C8.75829 9.74824 9.20151 9.74824 9.47487 9.47487C9.74824 9.20151 9.74824 8.75829 9.47487 8.48492L7.7 6.71005V4.2Z" fill="#F59E0B"/></svg>',
    gray: '<svg viewBox="0 0 14 14" fill="none" aria-hidden="true" class="size-3.5 shrink-0"><g fill="#6B7280"><path d="M7.35005 12.5892C7.15712 12.6011 6.99999 12.4433 6.99999 12.25V11.55C6.99999 11.3567 7.15724 11.2015 7.34988 11.1856C9.50577 11.0078 11.2 9.20176 11.2 6.99999C11.2 4.79823 9.50577 2.99216 7.34988 2.81436C7.15724 2.79847 6.99999 2.64329 6.99999 2.44999V1.74999C6.99999 1.55669 7.15712 1.39886 7.35005 1.41076C10.2798 1.59146 12.6 4.02477 12.6 6.99999C12.6 9.97522 10.2798 12.4085 7.35005 12.5892Z"/><path d="M5.5433 10.9405C5.74655 11.0157 5.85735 11.245 5.76843 11.4426L5.48432 12.0739C5.41196 12.2348 5.23079 12.3177 5.06531 12.2568C4.81773 12.1657 4.57837 12.0575 4.34864 11.9338C4.19345 11.8503 4.13551 11.6597 4.20784 11.499L4.49194 10.8677C4.58088 10.67 4.82604 10.6009 5.01701 10.7033C5.18586 10.7939 5.36162 10.8733 5.5433 10.9405Z"/><path d="M4.34865 2.06619C4.19346 2.14976 4.13552 2.3403 4.20785 2.50103L4.49195 3.13236C4.58089 3.33 4.82604 3.39914 5.01702 3.29666C5.18587 3.20606 5.36163 3.12667 5.54331 3.05949C5.74655 2.98433 5.85736 2.75501 5.76843 2.5574L5.48433 1.92607C5.41197 1.76526 5.2308 1.68227 5.06532 1.74319C4.81774 1.83433 4.57838 1.94247 4.34865 2.06619Z"/><path d="M1.41352 6.6076C1.40479 6.7337 1.40024 6.86095 1.4 6.98921V7.0108C1.40024 7.13907 1.40479 7.26632 1.41352 7.39243C1.42572 7.56856 1.57583 7.70002 1.75238 7.70002H2.44445C2.66088 7.70002 2.82449 7.50533 2.8098 7.2894C2.80329 7.19378 2.79999 7.09728 2.79999 7.00001C2.79999 6.90274 2.80329 6.80625 2.8098 6.71063C2.82449 6.4947 2.66088 6.30002 2.44445 6.30002H1.75238C1.57583 6.30002 1.42571 6.43147 1.41352 6.6076Z"/><path d="M2.5302 10.3741C2.63653 10.5147 2.83376 10.5429 2.98159 10.4468L3.56193 10.0696C3.74358 9.95155 3.77448 9.69884 3.64407 9.52585C3.5283 9.37227 3.42282 9.21049 3.32867 9.04153C3.22327 8.85239 2.97989 8.77818 2.79835 8.89619L2.21796 9.27344C2.06998 9.36962 2.01573 9.56156 2.10144 9.71583C2.22914 9.94566 2.37254 10.1656 2.5302 10.3741Z"/><path d="M2.79835 5.10381C2.9799 5.22181 3.22328 5.1476 3.32868 4.95846C3.42283 4.78951 3.52831 4.62773 3.64408 4.47415C3.77449 4.30116 3.74359 4.04845 3.56195 3.93038L2.98161 3.55316C2.83377 3.45706 2.63655 3.48524 2.53022 3.62589C2.37256 3.83442 2.22915 4.05433 2.10145 4.28416C2.01574 4.43843 2.06999 4.63037 2.21797 4.72655L2.79835 5.10381Z"/></g></svg>',
    green: '<svg viewBox="0 0 14 14" fill="none" aria-hidden="true" class="size-3.5 shrink-0"><path fill-rule="evenodd" clip-rule="evenodd" d="M7 12.6C10.0928 12.6 12.6 10.0928 12.6 7C12.6 3.90721 10.0928 1.4 7 1.4C3.90721 1.4 1.4 3.90721 1.4 7C1.4 10.0928 3.90721 12.6 7 12.6ZM9.3 5.8C9.5 5.5 9.4 5.2 9.1 5C8.8 4.8 8.5 4.9 8.3 5.2L6.3 8.1L5.2 7C4.9 6.8 4.6 6.8 4.4 7C4.2 7.3 4.2 7.6 4.4 7.8L6 9.4C6.1 9.5 6.3 9.6 6.5 9.5C6.6 9.5 6.8 9.4 6.9 9.3L9.3 5.8Z" fill="#16A34A"/></svg>',
    red: '<svg viewBox="0 0 14 14" fill="none" aria-hidden="true" class="size-3.5 shrink-0"><path fill-rule="evenodd" clip-rule="evenodd" d="M7 12.6C10.0928 12.6 12.6 10.0928 12.6 7C12.6 3.90721 10.0928 1.4 7 1.4C3.90721 1.4 1.4 3.90721 1.4 7C1.4 10.0928 3.90721 12.6 7 12.6ZM7.7 4.2C7.7 3.8 7.4 3.5 7 3.5C6.6 3.5 6.3 3.8 6.3 4.2V7C6.3 7.4 6.6 7.7 7 7.7C7.4 7.7 7.7 7.4 7.7 7ZM7 10.5C7.4 10.5 7.7 10.2 7.7 9.8C7.7 9.4 7.4 9.1 7 9.1C6.6 9.1 6.3 9.4 6.3 9.8C6.3 10.2 6.6 10.5 7 10.5Z" fill="#DC2626"/></svg>'
  };

  function getConsumerActivityIcon(dotClasses) {
    var key = /bg-yellow/.test(dotClasses) ? 'yellow'
      : /bg-green/.test(dotClasses) ? 'green'
      : /bg-red/.test(dotClasses) ? 'red' : 'gray';
    return CONSUMER_ACTIVITY_ICONS[key];
  }

  // tableStyle: the expanded table row keeps the small-dot log; the Get Paid
  // panel uses the Figma icon timeline (same as the Consumer Portal).
  function buildActivityLogItem(
    dotClasses,
    title,
    description,
    timestampLabel,
    showLine,
    tableStyle,
  ) {
    if (!tableStyle) {
      return (
        '<div class="flex gap-4">' +
        '<div class="flex w-3.5 flex-none self-stretch flex-col items-center gap-1.5 pt-1.5">' +
        getConsumerActivityIcon(dotClasses) +
        (showLine
          ? '<div class="flex-1 w-0.5 bg-gray-200 dark:bg-white/10"></div>'
          : "") +
        "</div>" +
        '<div class="flex min-w-0 flex-col gap-1 pb-6">' +
        '<p class="text-base/6 font-medium text-gray-900 dark:text-white">' +
        title +
        "</p>" +
        '<p class="text-sm/5 text-gray-700 dark:text-gray-300">' +
        buildInlineActivityDescription(description, timestampLabel) +
        "</p>" +
        "</div>" +
        "</div>"
      );
    }
    var lineHtml = showLine
      ? '<div class="flex-1 w-px bg-gray-200 dark:bg-white/10"></div>'
      : "";
    return (
      '<div class="flex gap-3">' +
      '<div class="flex w-6 flex-none self-stretch flex-col items-center gap-[6px] pt-[6px]">' +
      '<div class="size-1.5 rounded-full ' +
      dotClasses +
      '"></div>' +
      lineHtml +
      "</div>" +
      '<div class="flex min-w-0 flex-col gap-2 pb-4">' +
      '<p class="text-sm font-medium text-gray-900 dark:text-white">' +
      title +
      "</p>" +
      '<p class="text-sm text-gray-700 dark:text-gray-300">' +
      buildInlineActivityDescription(description, timestampLabel) +
      "</p>" +
      "</div>" +
      "</div>"
    );
  }

  function buildActivityLogSection(entry) {
    // Same icon timeline as the Get Paid panel (Figma Activity Log row, 38663:249542).
    var items = buildEntryActivityLogItems(entry, false);

    return (
      '<div class="flex">' +
      '<div class="' +
      DETAIL_LABEL +
      '">Activity Log</div>' +
      '<div class="flex-1 px-6 py-3">' +
      items +
      "</div>" +
      "</div>"
    );
  }

  function buildEntryActivityLogItems(entry, tableStyle) {
    var inlineDates = !tableStyle;
    function item(dotClasses, title, description, timestampLabel, showLine) {
      return buildActivityLogItem(
        dotClasses,
        title,
        description,
        timestampLabel,
        showLine,
        tableStyle,
      );
    }
    var invoice = escapeHtml(entry.invoice || "");
    var log = entry.details.activityLog;
    var items = "";

    if (entry.status === "paid") {
      // Find most recent complete event for processed timestamp
      var completedEntry = null;
      for (var ci = log.length - 1; ci >= 0; ci--) {
        if (log[ci].type === "complete") {
          completedEntry = log[ci];
          break;
        }
      }
      var processedDate = completedEntry
        ? formatActivityDate(completedEntry.date)
        : "";
      var initiatedDate = log[0]
        ? formatActivityDate(log[0].date)
        : formatDate(entry.dateInitiated);

      items += item(
        "bg-green-100 ring-1 ring-green-700/60 dark:bg-green-400/10 dark:ring-green-400/20",
        "Paid",
        'Payment with id <span class="font-medium text-blue-600 dark:text-blue-400">#' +
          invoice +
          "</span> has been processed" +
          (inlineDates && processedDate ? " on " + processedDate : ""),
        inlineDates ? "" : processedDate,
        true,
      );
      items += item(
        "bg-gray-100 ring-1 ring-gray-300 dark:bg-white/10 dark:ring-white/20",
        "Initiated",
        'Payment with id <span class="font-medium text-blue-600 dark:text-blue-400">#' +
          invoice +
          "</span> has been initiated" +
          (inlineDates && initiatedDate ? " on " + initiatedDate : ""),
        inlineDates ? "" : initiatedDate,
        false,
      );
    } else if (entry.status === "exception" || entry.status === "declined") {
      var initiatedDateF = log[0]
        ? formatActivityDate(log[0].date)
        : formatDate(entry.dateInitiated);
      var failedLogEntry = log[log.length - 1] || null;
      var failedDate = failedLogEntry
        ? formatActivityDate(failedLogEntry.date)
        : "";
      var declined = entry.status === "declined";
      var reason = getDeclineReason(entry);
      var exceptionDescription = declined
        ? 'Payment for invoice <span class="font-medium text-blue-600 dark:text-blue-400">#' +
          invoice +
          "</span> was declined."
        : 'Payment for invoice <span class="font-medium text-blue-600 dark:text-blue-400">#' +
          invoice +
          "</span> has an exception and needs review.";
      // The failure message from the log (e.g. "payment failed — payment declined") is stated here (TCDM-5295).
      if (!reason && !declined && failedLogEntry && failedLogEntry.type === "failed" && failedLogEntry.action) {
        reason = String(failedLogEntry.action);
      }
      if (reason) {
        exceptionDescription +=
          ' <span class="text-gray-700 dark:text-gray-300">Reason: ' +
          escapeHtml(reason) +
          "</span>";
      }

      items += item(
        "bg-red-100 ring-1 ring-red-700/60 dark:bg-red-400/10 dark:ring-red-400/20",
        declined ? "Declined" : "Payment Exception",
        exceptionDescription,
        failedDate,
        true,
      );
      items += item(
        "bg-gray-100 ring-1 ring-gray-300 dark:bg-white/10 dark:ring-white/20",
        "Initiated",
        'Payment for invoice <span class="font-medium text-blue-600 dark:text-blue-400">#' +
          invoice +
          "</span> has been initiated",
        initiatedDateF,
        false,
      );
    } else {
      // Pending/default
      var pendingDate = log[0]
        ? formatActivityDate(log[0].date)
        : formatDate(entry.dateInitiated);
      var pendingTitle = "Pending Your Action";
      var pendingDescription =
        "Please review the required items before you get paid.";
      if (isPendingAutoProcessingEntry(entry)) {
        var processing =
          entry.details && entry.details.processing
            ? entry.details.processing
            : {};
        var expectedLabel = processing.expectedSettlementDate
          ? formatDate(processing.expectedSettlementDate)
          : "";
        pendingTitle = "Pending ACH Settlement";
        pendingDescription = expectedLabel
          ? 'ACH settlement is processing and is expected to complete by <span class="font-medium text-gray-900 dark:text-white">' +
            escapeHtml(expectedLabel) +
            "</span>."
          : "ACH settlement is processing and will complete automatically after the standard ACH window.";
      } else if (isPendingManualReviewEntry(entry)) {
        pendingTitle = "Pending Manual Confirmation";
        pendingDescription =
          "Card details have been provided. Mark this payment as paid once funds are confirmed.";
      }
      items += item(
        "bg-yellow-100 ring-1 ring-yellow-700/60 dark:bg-yellow-400/10 dark:ring-yellow-400/20",
        pendingTitle,
        pendingDescription,
        pendingDate,
        true,
      );
      items += item(
        "bg-gray-100 ring-1 ring-gray-300 dark:bg-white/10 dark:ring-white/20",
        "Initiated",
        'Payment for invoice <span class="font-medium text-blue-600 dark:text-blue-400">#' +
          invoice +
          "</span> has been initiated",
        pendingDate,
        false,
      );
    }

    return items;
  }

  function buildDetailRowHTML(entry, colCount, isLast) {
    var paymentSection = buildPaymentInfoSection(entry);
    var detailCellClass = isLast
      ? "bg-white dark:bg-gray-900"
      : CLASS_NAMES.detailCell;
    return (
      '<tr data-detail class="hidden">' +
      '<td colspan="' +
      colCount +
      '" class="' +
      detailCellClass +
      '">' +
      buildNotesSection(entry) +
      buildStatusSection(entry) +
      buildPaidBenefitAmountSection(entry) +
      buildAttachmentsSection(entry) +
      (paymentSection
        ? DETAIL_SEPARATOR + paymentSection + DETAIL_SEPARATOR
        : DETAIL_SEPARATOR) +
      buildActivityLogSection(entry) +
      "</td>" +
      "</tr>"
    );
  }

  function buildRowHTML(entry, columns, isLast) {
    var rowHighlightClass = getRowHighlightClass(
      entry,
      actionGuideState.highlightFilter,
    );
    return (
      '<tbody class="' +
      CLASS_NAMES.tbody +
      (rowHighlightClass ? " " + rowHighlightClass : "") +
      '">' +
      buildMainRowHTML(entry, columns, isLast) +
      buildDetailRowHTML(entry, columns.length, isLast) +
      "</tbody>"
    );
  }

  var EMPTY_STATE_DOCUMENT_ICON =
    '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6 text-gray-400 dark:text-gray-500"><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z" /></svg>';

  var EMPTY_STATE_CHECK_ICON =
    '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-6 text-green-500 dark:text-green-400"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>';

  /** True when a search term or any applied filter is narrowing the table. */
  function hasNarrowingTableFilters() {
    if (String(tableFilterState.search || "").trim()) return true;
    var sets = [
      tableFilterState.appliedSelectedCustomers,
      tableFilterState.appliedSelectedStatuses,
      tableFilterState.appliedSelectedMethods,
      tableFilterState.appliedSelectedFailureReasons,
    ];
    for (var i = 0; i < sets.length; i += 1) {
      if (sets[i] && sets[i].size) return true;
    }
    return !!(
      tableFilterState.appliedInitiatedDateFrom ||
      tableFilterState.appliedInitiatedDateTo
    );
  }

  function buildEmptyStateHTML(colspan) {
    // An empty Action Required tab means the work is done, not that the search
    // came up short — say so, unless a filter is what emptied it.
    var isClearedWorklist =
      normalizeTabKey(_activeTableTabKey || "pending") === "action-required" &&
      !hasNarrowingTableFilters();

    var heading = isClearedWorklist
      ? "You are all caught up"
      : "No payments found";
    var body = isClearedWorklist
      ? "No payments are waiting on your confirmation right now."
      : "Try a different search or adjust the active filters to see matching payments.";

    var empty = window.TableUi
      ? window.TableUi.emptyState({ title: heading, text: body })
      : "<p>" + escapeHtml(heading) + "</p>";
    return (
      '<tbody class="' + CLASS_NAMES.tbody + '">' +
      '<tr><td colspan="' + colspan + '" class="px-0">' + empty + "</td></tr>" +
      "</tbody>"
    );
  }

  // ── Sticky action column ──

  // Same approach as the Users and Bills tables (um-ui.js STUCK_CLASSES): no
  // divider line, a soft gradient on the pinned column's left edge while the
  // table overflows.
  var STUCK_EDGE_CLASSES = [
    "before:pointer-events-none",
    "before:absolute",
    "before:inset-y-0",
    "before:right-full",
    "before:w-6",
    "before:bg-linear-to-l",
    "before:from-black/5",
    "before:to-transparent",
    "dark:before:from-black/20",
  ];

  function applyActionDivider(cell, isActive) {
    STUCK_EDGE_CLASSES.forEach(function (cls) {
      cell.classList.toggle(cls, isActive);
    });
    cell.style.borderLeftWidth = "";
    cell.style.borderLeftStyle = "";
    cell.style.borderLeftColor = "";
    cell.style.boxShadow = "";
  }

  function initStickyAction(table) {
    var scroller =
      table.closest(TABLE_SCROLL_SELECTOR) || table.closest(".overflow-x-auto");
    if (!scroller) return function () {};

    function sync() {
      var maxScrollLeft = scroller.scrollWidth - scroller.clientWidth;
      var isOverflowing = maxScrollLeft > 0.5;
      var actionColumns = table.querySelectorAll(ACTION_COLUMN_SELECTOR);

      actionColumns.forEach(function (cell) {
        if (isOverflowing) {
          cell.classList.add("sticky", "right-0", "z-10");
        } else {
          cell.classList.remove("sticky", "right-0", "z-10");
        }
        applyActionDivider(cell, isOverflowing);
      });
    }

    scroller.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", sync);
    sync();

    return sync;
  }

  // ── Row expand/collapse toggle ──

  function toggleRow(button) {
    var mainRow = button.closest("tr[data-row]");
    var detailRow = mainRow ? mainRow.nextElementSibling : null;
    if (!mainRow || !detailRow) return;

    var icon = button.querySelector("svg, img");
    var isOpen = !detailRow.classList.contains("hidden");
    var stickyCell = mainRow.querySelector("td.sticky");
    var actionCell = mainRow.querySelector("[data-action-column]");

    button.setAttribute("aria-expanded", isOpen ? "false" : "true");

    if (isOpen) {
      detailRow.classList.add("hidden");
      if (icon) {
        icon.style.transform = "";
        icon.classList.remove("rotate-90");
      }
      mainRow.classList.remove("bg-gray-100", "dark:bg-white/5");
      setExpandedActionBackground(stickyCell, false);
      setExpandedActionBackground(actionCell, false);
    } else {
      detailRow.classList.remove("hidden");
      if (icon) {
        if (icon.tagName === "IMG") icon.classList.add("rotate-90");
        else icon.style.transform = "rotate(90deg)";
      }
      mainRow.classList.add("bg-gray-100", "dark:bg-white/5");
      setExpandedActionBackground(stickyCell, true);
      setExpandedActionBackground(actionCell, true);
    }
  }

  function setExpandedActionBackground(cell, expanded) {
    if (!cell) return;
    cell.classList.remove("!bg-gray-100", "dark:!bg-gray-900");
    cell.classList.toggle("bg-white", !expanded);
    // Dark: keep the opaque gray-900 and tint it with a gradient layer, so the
    // sticky cell matches the white/5 row without showing the columns beneath.
    cell.classList.remove("dark:bg-white/5");
    cell.classList.add("dark:bg-gray-900");
    cell.classList.toggle("bg-gray-100", expanded);
    cell.classList.toggle("dark:bg-linear-to-r", expanded);
    cell.classList.toggle("dark:from-white/5", expanded);
    cell.classList.toggle("dark:to-white/5", expanded);
  }

  function attachToggleListeners(table) {
    if (table.dataset.toggleBound === "1") return;
    table.dataset.toggleBound = "1";

    table.addEventListener("click", function (event) {
      var sortBtn = event.target.closest("[data-sort-key]");
      if (sortBtn && table.contains(sortBtn)) {
        event.preventDefault();
        event.stopPropagation();
        var sortKey = sortBtn.getAttribute("data-sort-key") || "";
        if (!sortKey) return;
        cycleSortDirection(sortKey);
        refreshTableForActiveTab();
        syncSortBadges(table);
        return;
      }

      var revealBtn = event.target.closest("[data-card-reveal-toggle]");
      if (revealBtn && table.contains(revealBtn)) {
        event.preventDefault();
        var cardSection = revealBtn.closest("[data-payment-info-card]");
        if (!cardSection) return;
        function setCardCopyVisible(copyBtn, visible) {
          if (!copyBtn) return;
          copyBtn.setAttribute("data-copy-enabled", visible ? "true" : "false");
          var icon = copyBtn.querySelector('[data-copy-icon="true"]');
          if (visible) {
            copyBtn.classList.remove("pointer-events-none");
            copyBtn.classList.add(
              "cursor-pointer",
              "transition-colors",
              "hover:bg-gray-200",
              "dark:hover:bg-white/20",
            );
            if (icon) icon.classList.remove("hidden");
          } else {
            copyBtn.classList.add("pointer-events-none");
            copyBtn.classList.remove(
              "cursor-pointer",
              "transition-colors",
              "hover:bg-gray-200",
              "dark:hover:bg-white/20",
            );
            if (icon) icon.classList.add("hidden");
          }
        }

        var revealed = revealBtn.getAttribute("data-revealed") === "true";
        revealed = !revealed;
        revealBtn.setAttribute("data-revealed", String(revealed));

        var maskFields = cardSection.querySelectorAll("[data-mask-field]");
        maskFields.forEach(function (field) {
          var maskedValue = field.getAttribute("data-masked") || "";
          var revealedValue = field.getAttribute("data-revealed") || "";
          field.textContent = revealed
            ? revealedValue || maskedValue
            : maskedValue;
        });

        var revealIcon = revealBtn.querySelector('[data-icon="reveal"]');
        var hideIcon = revealBtn.querySelector('[data-icon="hide"]');
        var text = revealBtn.querySelector("[data-card-reveal-text]");
        cardSection
          .querySelectorAll('[data-card-copy-control="true"]')
          .forEach(function (copyAction) {
            setCardCopyVisible(copyAction, revealed);
          });
        if (revealIcon) revealIcon.classList.toggle("hidden", revealed);
        if (hideIcon) hideIcon.classList.toggle("hidden", !revealed);
        if (text)
          text.textContent = revealed ? "Hide Details" : "Reveal Details";
        return;
      }

      var achRevealBtn = event.target.closest("[data-ach-reveal-toggle]");
      if (achRevealBtn && table.contains(achRevealBtn)) {
        event.preventDefault();
        var achSection = achRevealBtn.closest("[data-ach-info-card]");
        if (!achSection) return;
        function setAchCopyVisible(copyBtn, visible) {
          if (!copyBtn) return;
          copyBtn.setAttribute("data-copy-enabled", visible ? "true" : "false");
          var icon = copyBtn.querySelector('[data-copy-icon="true"]');
          if (visible) {
            copyBtn.classList.remove("pointer-events-none");
            copyBtn.classList.add(
              "cursor-pointer",
              "transition-colors",
              "hover:bg-gray-200",
              "dark:hover:bg-white/20",
            );
            if (icon) icon.classList.remove("hidden");
          } else {
            copyBtn.classList.add("pointer-events-none");
            copyBtn.classList.remove(
              "cursor-pointer",
              "transition-colors",
              "hover:bg-gray-200",
              "dark:hover:bg-white/20",
            );
            if (icon) icon.classList.add("hidden");
          }
        }

        var achRevealed = achRevealBtn.getAttribute("data-revealed") === "true";
        achRevealed = !achRevealed;
        achRevealBtn.setAttribute("data-revealed", String(achRevealed));

        var achFields = achSection.querySelectorAll(
          '[data-ach-mask-field="true"]',
        );
        achFields.forEach(function (field) {
          var maskedValue = field.getAttribute("data-masked") || "";
          var revealedValue = field.getAttribute("data-revealed") || "";
          field.textContent = achRevealed
            ? revealedValue || maskedValue
            : maskedValue;
        });

        var achRevealIcon = achRevealBtn.querySelector('[data-icon="reveal"]');
        var achHideIcon = achRevealBtn.querySelector('[data-icon="hide"]');
        var achText = achRevealBtn.querySelector("[data-ach-reveal-text]");
        achSection
          .querySelectorAll('[data-ach-copy-control="true"]')
          .forEach(function (copyAction) {
            setAchCopyVisible(copyAction, achRevealed);
          });
        if (achRevealIcon)
          achRevealIcon.classList.toggle("hidden", achRevealed);
        if (achHideIcon) achHideIcon.classList.toggle("hidden", !achRevealed);
        if (achText)
          achText.textContent = achRevealed ? "Hide Details" : "Reveal Details";
        return;
      }

      var previewBtn = event.target.closest("[data-attachment-preview]");
      if (previewBtn && table.contains(previewBtn)) {
        event.preventDefault();
        event.stopPropagation();
        var reviewDialog = document.getElementById("gp-review-dialog");
        if (
          reviewDialog &&
          !reviewDialog.open &&
          typeof reviewDialog.showModal === "function"
        ) {
          reviewDialog.showModal();
        }
        return;
      }

      if (IS_SUPPLIER_PORTAL) {
        var chevronToggle = event.target.closest("[data-row-toggle]");
        if (chevronToggle && table.contains(chevronToggle)) {
          toggleRow(chevronToggle);
          return;
        }
        var clickedRow = event.target.closest("tbody tr[data-row]");
        if (
          clickedRow &&
          table.contains(clickedRow) &&
          !event.target.closest("button, a, input, label, select, textarea")
        ) {
          var rowToggle = clickedRow.querySelector("[data-row-toggle]");
          if (rowToggle) toggleRow(rowToggle);
        }
        return;
      }

      var button = event.target.closest("[data-row-toggle]");
      if (!button || !table.contains(button)) return;
      toggleRow(button);
    });
  }

  // ── Pagination ──

  function getTotalPages() {
    return Math.max(
      1,
      Math.ceil(paginationState.totalItems / paginationState.pageSize),
    );
  }

  function getPageSlice() {
    var start = (paginationState.currentPage - 1) * paginationState.pageSize;
    var end = start + paginationState.pageSize;
    return paginationState.allEntries.slice(start, end);
  }

  // Build the array of page numbers to display (with ellipsis gaps)
  function getPageNumbers(current, total) {
    // Show all pages if 7 or fewer
    if (total <= 7) {
      var all = [];
      for (var i = 1; i <= total; i++) all.push(i);
      return all;
    }

    var pages = [];
    // Always show first page
    pages.push(1);

    if (current > 3) {
      pages.push("...");
    }

    // Pages around current
    var rangeStart = Math.max(2, current - 1);
    var rangeEnd = Math.min(total - 1, current + 1);

    for (var j = rangeStart; j <= rangeEnd; j++) {
      pages.push(j);
    }

    if (current < total - 2) {
      pages.push("...");
    }

    // Always show last page
    pages.push(total);

    return pages;
  }

  function renderPagination() {
    var container = document.querySelector(PAGINATION_SELECTOR);
    if (!container) return;

    var total = paginationState.totalItems;
    if (IS_SUPPLIER_PORTAL) {
      renderSupplierPagination(container, total);
      return;
    }
    var page = paginationState.currentPage;
    var size = paginationState.pageSize;
    var totalPages = getTotalPages();
    var start = Math.min((page - 1) * size + 1, total);
    var end = Math.min(page * size, total);

    var isFirstPage = page <= 1;
    var isLastPage = page >= totalPages;

    // Page number classes — compact size to match 3-dot button
    var activePageClass =
      "relative z-10 inline-flex items-center bg-blue-100 px-2.5 py-1 text-xs font-semibold text-blue-600 inset-ring inset-ring-blue-300 focus:z-20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-500/10 dark:text-blue-400 dark:inset-ring-blue-500/30 dark:focus-visible:outline-blue-400";
    var defaultPageClass =
      "relative inline-flex items-center px-2.5 py-1 text-xs font-semibold text-gray-900 inset-ring inset-ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 dark:text-gray-200 dark:inset-ring-gray-700 dark:hover:bg-white/5";
    var ellipsisClass =
      "relative inline-flex items-center px-2.5 py-1 text-xs font-semibold text-gray-700 inset-ring inset-ring-gray-300 focus:outline-offset-0 dark:text-gray-400 dark:inset-ring-gray-700";
    var prevClass =
      "relative inline-flex items-center rounded-l-sm px-1.5 py-1 text-gray-400 inset-ring inset-ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 dark:inset-ring-gray-700 dark:hover:bg-white/5";
    var nextClass =
      "relative inline-flex items-center rounded-r-sm px-1.5 py-1 text-gray-400 inset-ring inset-ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 dark:inset-ring-gray-700 dark:hover:bg-white/5";

    // Build page number buttons
    var pageNumbers = getPageNumbers(page, totalPages);
    var pagesHTML = "";
    pageNumbers.forEach(function (p) {
      if (p === "...") {
        pagesHTML += '<span class="' + ellipsisClass + '">...</span>';
      } else if (p === page) {
        pagesHTML +=
          '<a href="#" data-page-num="' +
          p +
          '" aria-current="page" class="' +
          activePageClass +
          '">' +
          p +
          "</a>";
      } else {
        pagesHTML +=
          '<a href="#" data-page-num="' +
          p +
          '" class="' +
          defaultPageClass +
          '">' +
          p +
          "</a>";
      }
    });

    // Build rows-per-page options
    var optionsHTML = "";
    PAGE_SIZE_OPTIONS.forEach(function (opt) {
      optionsHTML +=
        '<a href="#" data-page-size="' +
        opt +
        '" class="block px-4 py-2 text-sm ' +
        (opt === size
          ? "font-semibold text-gray-900 bg-gray-50 dark:text-white dark:bg-white/5"
          : "text-gray-700 dark:text-gray-300") +
        ' hover:bg-gray-100 hover:text-gray-900 focus:bg-gray-100 focus:text-gray-900 focus:outline-hidden dark:hover:bg-white/5 dark:hover:text-white dark:focus:bg-white/5 dark:focus:text-white">' +
        opt +
        "</a>";
    });

    // Mobile: simple prev/next
    var mobileHTML =
      '<div class="flex flex-1 justify-between sm:hidden">' +
      '<a href="#" data-page-prev class="relative inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-white/10 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10' +
      (isFirstPage ? " opacity-50 pointer-events-none" : "") +
      '">Previous</a>' +
      '<a href="#" data-page-next class="relative ml-3 inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-white/10 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10' +
      (isLastPage ? " opacity-50 pointer-events-none" : "") +
      '">Next</a>' +
      "</div>";

    // Desktop: full pagination
    var desktopHTML =
      '<div class="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">' +
      // Left: showing info + rows per page
      '<div class="flex items-center gap-x-6">' +
      '<p class="text-sm text-gray-700 dark:text-gray-300">' +
      'Showing <span class="font-medium">' +
      start +
      "</span> to " +
      '<span class="font-medium">' +
      end +
      "</span> of " +
      '<span class="font-medium">' +
      total +
      "</span> results" +
      "</p>" +
      '<div class="flex items-center gap-x-2 text-sm text-gray-500 dark:text-gray-400">' +
      "<span>Rows per page:</span>" +
      '<el-dropdown class="inline-block">' +
      '<button type="button" class="inline-flex items-center gap-x-1 rounded-sm bg-white px-2 py-1 text-xs font-semibold text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/5 dark:hover:bg-white/20">' +
      size +
      " " +
      ICON_CHEVRON_DOWN +
      "</button>" +
      '<el-menu anchor="bottom end" popover class="w-32 rounded-md bg-white shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(2)] dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10 transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none">' +
      '<div class="py-1">' +
      optionsHTML +
      "</div>" +
      "</el-menu>" +
      "</el-dropdown>" +
      "</div>" +
      "</div>" +
      // Right: page numbers nav
      "<div>" +
      '<nav aria-label="Pagination" class="isolate inline-flex -space-x-px overflow-hidden rounded-sm shadow-xs inset-ring inset-ring-gray-300 dark:shadow-none dark:inset-ring-gray-700">' +
      '<a href="#" data-page-prev class="' +
      prevClass +
      (isFirstPage ? " opacity-50 pointer-events-none" : "") +
      '">' +
      '<span class="sr-only">Previous</span>' +
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path d="M11.78 5.22a.75.75 0 0 1 0 1.06L8.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06l-4.25-4.25a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0Z" clip-rule="evenodd" fill-rule="evenodd" /></svg>' +
      "</a>" +
      pagesHTML +
      '<a href="#" data-page-next class="' +
      nextClass +
      (isLastPage ? " opacity-50 pointer-events-none" : "") +
      '">' +
      '<span class="sr-only">Next</span>' +
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" fill-rule="evenodd" /></svg>' +
      "</a>" +
      "</nav>" +
      "</div>" +
      "</div>";

    container.innerHTML = mobileHTML + desktopHTML;
  }

  function renderSupplierPagination(container, total) {
    var page = paginationState.currentPage;
    var size = paginationState.pageSize;
    var totalPages = getTotalPages();
    var start = total ? Math.min((page - 1) * size + 1, total) : 0;
    var end = total ? Math.min(page * size, total) : 0;
    var isFirstPage = page <= 1;
    var isLastPage = page >= totalPages;

    function pageIconButton(attr, label, iconFile, disabled) {
      return (
        '<button type="button" ' +
        attr +
        ' aria-label="' +
        label +
        '" class="inline-flex size-8 items-center justify-center rounded-md border border-gray-300 bg-white p-1.5 dark:border-white/15 dark:bg-white/5 ' +
        (disabled
          ? "cursor-not-allowed opacity-40"
          : "cursor-pointer shadow-xs hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:hover:bg-white/10") +
        '"' +
        (disabled ? " disabled" : "") +
        ">" +
        tableIcon(iconFile, 20, 20) +
        "</button>"
      );
    }

    var optionsHTML = "";
    PAGE_SIZE_OPTIONS.forEach(function (opt) {
      optionsHTML +=
        '<a href="#" data-page-size="' +
        opt +
        '" class="block px-4 py-3 text-sm ' +
        (opt === size
          ? "bg-gray-50 font-semibold text-gray-900 dark:bg-white/5 dark:text-white"
          : "font-medium text-gray-900 dark:text-gray-200") +
        ' hover:bg-gray-100 focus:bg-gray-100 focus:outline-hidden dark:hover:bg-white/10 dark:focus:bg-white/10">' +
        opt +
        "</a>";
    });

    container.innerHTML =
      '<div class="flex w-full flex-wrap items-center justify-end gap-4">' +
      '<div class="flex h-10 items-center gap-4">' +
      '<span class="text-sm font-normal text-gray-700 dark:text-gray-300">Rows per Page:</span>' +
      '<el-dropdown class="inline-block">' +
      '<button type="button" class="inline-flex h-10 w-[75px] cursor-pointer items-center justify-between rounded-md border border-gray-300 bg-white px-3 text-base leading-6 font-medium text-gray-900 shadow-[0px_1px_1px_rgba(0,0,0,0.05)] hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-white/15 dark:bg-white/5 dark:text-white dark:shadow-none dark:hover:bg-white/10">' +
      size +
      tableIcon("select-chevron.svg", 20, 20) +
      "</button>" +
      '<el-menu anchor="top end" popover class="w-[75px] rounded-md bg-white shadow-[0px_10px_15px_-3px_rgba(0,0,0,0.1),0px_4px_6px_-2px_rgba(0,0,0,0.05),0px_0px_0px_1px_rgba(0,0,0,0.05)] outline-1 outline-black/5 [--anchor-gap:--spacing(1)] dark:bg-gray-800 dark:shadow-none dark:outline-white/10 transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none">' +
      '<div class="py-1">' +
      optionsHTML +
      "</div>" +
      "</el-menu>" +
      "</el-dropdown>" +
      '<p class="text-sm font-normal whitespace-nowrap text-gray-700 dark:text-gray-300">Showing <span class="font-semibold">' +
      start +
      " - " +
      end +
      '</span> of <span class="font-semibold">' +
      total +
      "</span> results</p>" +
      '<div class="flex items-start gap-2">' +
      pageIconButton("data-page-first", "First page", "page-first.svg", isFirstPage) +
      pageIconButton("data-page-prev", "Previous page", "page-prev.svg", isFirstPage) +
      pageIconButton("data-page-next", "Next page", "page-next.svg", isLastPage) +
      pageIconButton("data-page-last", "Last page", "page-last.svg", isLastPage) +
      "</div></div></div>";
  }

  function renderPaginationSkeleton() {
    var container = document.querySelector(PAGINATION_SELECTOR);
    if (!container) return;
    container.innerHTML =
      "" +
      '<div class="flex flex-1 justify-between sm:hidden animate-pulse">' +
      '<span class="inline-flex h-9 w-24 rounded-md bg-gray-200 dark:bg-white/15"></span>' +
      '<span class="inline-flex h-9 w-20 rounded-md bg-gray-200 dark:bg-white/15"></span>' +
      "</div>" +
      '<div class="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between animate-pulse">' +
      '<div class="flex items-center gap-x-6">' +
      '<span class="inline-flex h-4 w-56 rounded bg-gray-200 dark:bg-white/15"></span>' +
      '<span class="inline-flex h-8 w-28 rounded-md bg-gray-200 dark:bg-white/15"></span>' +
      "</div>" +
      '<span class="inline-flex h-8 w-56 rounded-md bg-gray-200 dark:bg-white/15"></span>' +
      "</div>";
  }

  function renderTabSwitchSkeleton() {
    var table = document.getElementById(TABLE_ID);
    if (!table) return;
    var columns = getRenderableColumns(
      paginationState.allColumns && paginationState.allColumns.length
        ? paginationState.allColumns
        : paginationState.columns,
    );
    if (
      window.TableSkeleton &&
      typeof window.TableSkeleton.render === "function" &&
      columns.length
    ) {
      window.TableSkeleton.render({
        tableEl: table,
        columns: columns,
        rowCount: Math.min(10, paginationState.pageSize || DEFAULT_PAGE_SIZE),
        includeHeader: true,
        headerHtml: buildTheadHTML(columns),
      });
    } else {
      table.innerHTML =
        '<tbody><tr><td class="px-4 py-8 text-sm text-gray-500 dark:text-gray-400">Loading...</td></tr></tbody>';
    }
    renderPaginationSkeleton();
    refreshStickyAction();
    syncActionColumnGuide();
  }

  // Get Paid panel Refresh: the icon turns half a turn (same as the table Refresh) while a skeleton
  // covers the panel body for a moment; the form keeps what was filled in. Then the "Data synced" toast.
  var gpRefreshHalfTurns = 0;
  function gpSkeletonBar(cls) {
    return '<div class="animate-pulse rounded-md bg-gray-200 motion-reduce:animate-none dark:bg-white/10 ' + cls + '"></div>';
  }
  function gpPanelSkeletonHtml() {
    var section = function (w) {
      return '<div class="flex flex-col gap-3 border-t border-gray-200 pt-6 dark:border-white/10">' +
        gpSkeletonBar("h-5 " + w) + gpSkeletonBar("h-4 w-full max-w-xl") + gpSkeletonBar("h-4 w-2/3 max-w-md") + '</div>';
    };
    return '<div data-gp-skeleton aria-hidden="true" class="absolute inset-0 z-10 flex flex-col gap-6 overflow-hidden bg-white p-6 dark:bg-gray-900">' +
      '<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">' +
        '<div class="flex items-center gap-3">' + gpSkeletonBar("h-8 w-40") + gpSkeletonBar("h-5 w-16 rounded-full") + '</div>' +
        gpSkeletonBar("h-9 w-36") +
      '</div>' +
      section("w-40") + section("w-32") + section("w-48") +
    '</div>';
  }
  function initGpRefreshButton() {
    var btn = document.getElementById("gp-refresh-btn");
    var body = document.getElementById("gp-panel-body");
    if (!btn || !body) return;
    btn.addEventListener("click", function () {
      if (btn.getAttribute("aria-disabled") === "true") return;
      btn.setAttribute("aria-disabled", "true");
      body.setAttribute("aria-busy", "true");
      body.insertAdjacentHTML("beforeend", gpPanelSkeletonHtml());
      gpRefreshHalfTurns += 1;
      var icon = btn.querySelector("svg");
      if (icon) {
        icon.style.transition = "transform 800ms ease-out";
        icon.style.transform = "rotate(" + gpRefreshHalfTurns * 180 + "deg)";
      }
      window.setTimeout(function () {
        var sk = body.querySelector("[data-gp-skeleton]");
        if (sk) sk.remove();
        body.removeAttribute("aria-busy");
        btn.removeAttribute("aria-disabled");
        if (icon) icon.style.transition = "";
        if (typeof window.showGlobalTopToast === "function") {
          window.showGlobalTopToast("Data synced. You're up to date.");
        }
      }, 1000);
    });
  }

  function initTableRefreshButton() {
    var refreshBtn = document.getElementById("sx-table-refresh-btn");
    if (!refreshBtn) return;
    refreshBtn.addEventListener("click", function () {
      if (
        tabSwitchLoadingState.active ||
        initialTableLoadingState.active ||
        filterApplyLoadingState.active
      )
        return;
      if (tabSwitchLoadingState.timer) {
        clearTimeout(tabSwitchLoadingState.timer);
        tabSwitchLoadingState.timer = null;
      }
      tabSwitchLoadingState.active = true;
      renderTabSwitchSkeleton();
      manualRefreshHalfTurns += 1;
      var icon = refreshBtn.querySelector("svg");
      if (icon) {
        icon.style.transition = "transform 800ms ease-out";
        icon.style.transform =
          "rotate(" + manualRefreshHalfTurns * 180 + "deg)";
      }
      tabSwitchLoadingState.timer = window.setTimeout(function () {
        tabSwitchLoadingState.active = false;
        tabSwitchLoadingState.timer = null;
        refreshTableForActiveTab({ forceTableShell: true });
        if (icon) icon.style.transition = "";
        if (typeof window.showGlobalTopToast === "function") {
          window.showGlobalTopToast("Data synced. You're up to date.");
        }
      }, MANUAL_REFRESH_SKELETON_MS);
    });
  }

  function initTableSearchInput() {
    var input = document.getElementById("sx-table-search-input");
    if (!input) return;
    input.value = tableFilterState.search || "";
    input.addEventListener("input", function () {
      if (
        tabSwitchLoadingState.active ||
        initialTableLoadingState.active ||
        filterApplyLoadingState.active
      )
        return;
      tableFilterState.search = String(input.value || "");
      if (searchLoadingState.timer) {
        clearTimeout(searchLoadingState.timer);
        searchLoadingState.timer = null;
      }
      searchLoadingState.active = true;
      renderTabSwitchSkeleton();
      searchLoadingState.timer = window.setTimeout(function () {
        searchLoadingState.active = false;
        searchLoadingState.timer = null;
        refreshTableForActiveTab({ forceTableShell: true });
      }, SEARCH_SKELETON_MS);
    });
  }

  function startTabSwitchLoading(tabKey) {
    var nextTabKey = normalizeTabKey(tabKey);
    if (initialTableLoadingState.timer) {
      clearTimeout(initialTableLoadingState.timer);
      initialTableLoadingState.timer = null;
    }
    initialTableLoadingState.active = false;
    if (tabSwitchLoadingState.timer) {
      clearTimeout(tabSwitchLoadingState.timer);
      tabSwitchLoadingState.timer = null;
    }
    _activeTableTabKey = nextTabKey;
    setUrlTabKey(nextTabKey);
    tabSwitchLoadingState.active = true;
    renderTabSwitchSkeleton();
    syncTableFilterUi();
    tabSwitchLoadingState.timer = window.setTimeout(function () {
      tabSwitchLoadingState.active = false;
      tabSwitchLoadingState.timer = null;
      refreshTableForActiveTab({ forceTableShell: true });
      syncTableFilterUi();
    }, TAB_SWITCH_SKELETON_MS);
  }

  function calculateTabCounts(entries) {
    var tabKeys = Object.keys(TAB_STATUS_FILTER);
    var counts = {};
    tabKeys.forEach(function (key) {
      counts[key] = 0;
    });

    entries.forEach(function (entry) {
      tabKeys.forEach(function (key) {
        if (entryMatchesTab(entry, key)) counts[key] += 1;
      });
    });

    return counts;
  }

  function updateTabBadges(entries) {
    var badges = document.querySelectorAll(TAB_COUNT_SELECTOR);
    if (!badges.length) return;

    var counts = calculateTabCounts(entries);
    badges.forEach(function (badge) {
      var key = badge.getAttribute("data-tab-count");
      if (!Object.prototype.hasOwnProperty.call(counts, key)) return;
      badge.textContent = String(counts[key]);
    });
  }

  function setTabVisualState(tab, isActive) {
    var badge = tab.querySelector(TAB_COUNT_SELECTOR);
    // Like Bills and Payables, the Exceptions tab is red when active and its badge is always red.
    var isException = IS_SUPPLIER_PORTAL && tab.getAttribute("data-tab") === "exceptions";
    var activeLink = isException ? EXCEPTION_TAB_LINK_CLASSES : ACTIVE_TAB_LINK_CLASSES;

    tab.classList.remove.apply(tab.classList, ACTIVE_TAB_LINK_CLASSES);
    tab.classList.remove.apply(tab.classList, EXCEPTION_TAB_LINK_CLASSES);
    tab.classList.remove.apply(tab.classList, INACTIVE_TAB_LINK_CLASSES);
    if (isActive) tab.classList.add.apply(tab.classList, activeLink);
    else tab.classList.add.apply(tab.classList, INACTIVE_TAB_LINK_CLASSES);

    if (badge && !isException) {
      badge.classList.remove.apply(badge.classList, ACTIVE_BADGE_CLASSES);
      badge.classList.remove.apply(badge.classList, INACTIVE_BADGE_CLASSES);
      badge.classList.add.apply(
        badge.classList,
        isActive ? ACTIVE_BADGE_CLASSES : INACTIVE_BADGE_CLASSES,
      );
    }
  }

  function syncTabBadgeStyles(nav) {
    var tabs = nav.querySelectorAll("a");
    if (!tabs.length) return;

    tabs.forEach(function (tab) {
      var isActive = tab.getAttribute("aria-current") === "page";
      setTabVisualState(tab, isActive);
    });
  }

  function initTabBadges() {
    var nav = document.querySelector(TAB_NAV_SELECTOR);
    var tabSelect = document.querySelector(TAB_SELECT_SELECTOR);
    if (!nav && !tabSelect) return;

    _activeTableTabKey = getUrlTabKey();

    function getTabKeyFromTab(tab) {
      if (!tab) return "pending";
      var explicitKey = tab.getAttribute("data-tab");
      if (explicitKey) return normalizeTabKey(explicitKey);
      var tabCountEl = tab.querySelector(TAB_COUNT_SELECTOR);
      return tabCountEl
        ? normalizeTabKey(tabCountEl.getAttribute("data-tab-count"))
        : "pending";
    }

    function syncTabs(tabKey) {
      if (nav) {
        nav.querySelectorAll("a").forEach(function (tab) {
          if (getTabKeyFromTab(tab) === tabKey)
            tab.setAttribute("aria-current", "page");
          else tab.removeAttribute("aria-current");
        });
        syncTabBadgeStyles(nav);
      }
      if (tabSelect) tabSelect.value = tabKey;
    }

    syncTabs(_activeTableTabKey);

    if (nav && nav.dataset.tabBound !== "1") {
      nav.dataset.tabBound = "1";
      nav.addEventListener("click", function (event) {
        var clicked = event.target.closest("[data-tab], a");
        if (!clicked || !nav.contains(clicked)) return;
        event.preventDefault();
        event.stopPropagation();
        if (typeof event.stopImmediatePropagation === "function")
          event.stopImmediatePropagation();

        var tabKey = getTabKeyFromTab(clicked);
        if (tabKey === _activeTableTabKey) return;

        syncTabs(tabKey);

        // Filter table to the selected tab
        startTabSwitchLoading(tabKey);
      });
    }

    if (tabSelect && tabSelect.dataset.tabBound !== "1") {
      tabSelect.dataset.tabBound = "1";
      tabSelect.addEventListener("change", function (event) {
        var tabKey = normalizeTabKey(event.target.value);
        if (tabKey === _activeTableTabKey) return;
        syncTabs(tabKey);
        startTabSwitchLoading(tabKey);
      });
    }
  }

  function attachPaginationListeners() {
    var container = document.querySelector(PAGINATION_SELECTOR);
    if (!container || container.dataset.paginationBound === "1") return;
    container.dataset.paginationBound = "1";

    container.addEventListener("click", function (event) {
      // Page size selection
      var pageSizeLink = event.target.closest("[data-page-size]");
      if (pageSizeLink) {
        event.preventDefault();
        var newSize = parseInt(pageSizeLink.dataset.pageSize, 10);
        if (newSize && newSize !== paginationState.pageSize) {
          paginationState.pageSize = newSize;
          paginationState.currentPage = 1;
          renderCurrentPage();
        }
        return;
      }

      // Page number click
      var pageNumLink = event.target.closest("[data-page-num]");
      if (pageNumLink) {
        event.preventDefault();
        var targetPage = parseInt(pageNumLink.dataset.pageNum, 10);
        if (targetPage && targetPage !== paginationState.currentPage) {
          paginationState.currentPage = targetPage;
          renderCurrentPage();
        }
        return;
      }

      // Previous page
      var prevBtn = event.target.closest("[data-page-prev]");
      if (prevBtn) {
        event.preventDefault();
        if (paginationState.currentPage > 1) {
          paginationState.currentPage--;
          renderCurrentPage();
        }
        return;
      }

      // Next page
      var nextBtn = event.target.closest("[data-page-next]");
      if (nextBtn) {
        event.preventDefault();
        if (paginationState.currentPage < getTotalPages()) {
          paginationState.currentPage++;
          renderCurrentPage();
        }
        return;
      }

      var firstBtn = event.target.closest("[data-page-first]");
      if (firstBtn) {
        event.preventDefault();
        if (paginationState.currentPage > 1) {
          paginationState.currentPage = 1;
          renderCurrentPage();
        }
        return;
      }

      var lastBtn = event.target.closest("[data-page-last]");
      if (lastBtn) {
        event.preventDefault();
        var lastPage = getTotalPages();
        if (paginationState.currentPage < lastPage) {
          paginationState.currentPage = lastPage;
          renderCurrentPage();
        }
      }
    });
  }

  function initTableFilterDropdown() {
    var filterBtn = document.getElementById("sx-table-filter-btn");
    var filterDropdown = document.getElementById("sx-table-filter-dropdown");
    var filterMenu = document.getElementById("sx-table-filter-menu");
    var filterRootPanel = document.getElementById("sx-table-filter-panel-root");
    var filterNavButtons = filterMenu
      ? Array.from(
          filterMenu.querySelectorAll("[data-filter-nav][data-filter-open]"),
        )
      : [];
    var filterCountBadges = filterMenu
      ? Array.from(filterMenu.querySelectorAll("[data-filter-count-badge]"))
      : [];
    var filterVendorEntryPanel = document.getElementById(
      "sx-table-filter-panel-vendor-entry",
    );
    var filterVendorEntriesWrap = document.getElementById(
      "sx-table-filter-vendor-entries",
    );
    var filterCustomerPanel = document.getElementById(
      "sx-table-filter-panel-customer",
    );
    var filterStatusPanel = document.getElementById(
      "sx-table-filter-panel-status",
    );
    var filterMethodPanel = document.getElementById(
      "sx-table-filter-panel-method",
    );
    var filterFailureReasonPanel = document.getElementById(
      "sx-table-filter-panel-failure-reason",
    );
    var filterAmountPanel = document.getElementById("sx-table-filter-panel-amount");
    var filterAmountMinInput = document.getElementById("sx-table-filter-amount-min-input");
    var filterAmountMaxInput = document.getElementById("sx-table-filter-amount-max-input");
    [[filterAmountMinInput, "amountMin"], [filterAmountMaxInput, "amountMax"]].forEach(function (pair) {
      if (!pair[0]) return;
      // US money display ("1,234.50"); the state keeps the plain number string.
      var CF = window.ColumnFilter;
      if (CF) CF.attachAmount(pair[0]);
      pair[0].addEventListener("input", function () {
        if (!CF) pair[0].value = cleanAmountInput(pair[0].value);
        tableFilterState[pair[1]] = CF ? CF.cleanAmount(pair[0].value) : pair[0].value;
        renderFilterNavBadges();
        syncApplyButtonState();
      });
    });
    var filterInitiatedDatePanel = document.getElementById(
      "sx-table-filter-panel-initiated-date",
    );
    var filterCustomersWrap = document.getElementById(
      "sx-table-filter-customers",
    );
    var filterStatusesWrap = document.getElementById(
      "sx-table-filter-statuses",
    );
    var filterMethodsWrap = document.getElementById("sx-table-filter-methods");
    var filterFailureReasonsWrap = document.getElementById(
      "sx-table-filter-failure-reasons",
    );
    var filterDateFromInput = document.getElementById(
      "sx-table-filter-date-from-input",
    );
    var filterDateToInput = document.getElementById(
      "sx-table-filter-date-to-input",
    );
    var filterDateFromMaskFilled = document.getElementById(
      "sx-table-filter-date-from-mask-filled",
    );
    var filterDateFromMaskEmpty = document.getElementById(
      "sx-table-filter-date-from-mask-empty",
    );
    var filterDateToMaskFilled = document.getElementById(
      "sx-table-filter-date-to-mask-filled",
    );
    var filterDateToMaskEmpty = document.getElementById(
      "sx-table-filter-date-to-mask-empty",
    );
    var filterClearBtn = document.getElementById("sx-table-filter-clear-btn");
    var filterApplyActiveBtn = document.getElementById(
      "sx-table-filter-apply-active-btn",
    );
    var filterBackdrop = document.getElementById("sx-table-filter-backdrop");
    var activeFiltersWrap = document.getElementById("sx-table-active-filters");
    if (
      !filterBtn ||
      !filterMenu ||
      !filterRootPanel ||
      !filterNavButtons.length ||
      !filterCustomerPanel ||
      !filterStatusPanel ||
      !filterMethodPanel ||
      !filterFailureReasonPanel ||
      !filterInitiatedDatePanel ||
      !filterCustomersWrap ||
      !filterStatusesWrap ||
      !filterMethodsWrap ||
      !filterFailureReasonsWrap ||
      !filterDateFromInput ||
      !filterDateToInput ||
      !filterDateFromMaskFilled ||
      !filterDateFromMaskEmpty ||
      !filterDateToMaskFilled ||
      !filterDateToMaskEmpty ||
      !filterClearBtn ||
      !filterApplyActiveBtn
    )
      return;

    function cloneSet(source) {
      return new Set(Array.from(source || []));
    }

    function setsEqual(a, b) {
      if (a.size !== b.size) return false;
      var same = true;
      a.forEach(function (value) {
        if (!b.has(value)) same = false;
      });
      return same;
    }

    function buildFilterCheckbox(id, label, countText, value, checked) {
      return window.TableUi.filterCheckbox({
        id: id,
        label: label,
        countText: countText,
        value: value,
        checked: checked,
      });
    }

    function normalizeFilterPanel(panel) {
      return panel === "vendor_entry" ||
        panel === "customer" ||
        panel === "status" ||
        panel === "method" ||
        panel === "failure_reason" ||
        panel === "initiated_date" ||
        panel === "processed_date" ||
        panel === "amount"
        ? panel
        : "amount";
    }

    function copyAppliedFiltersToDraft() {
      tableFilterState.selectedVendorEntries = cloneSet(
        tableFilterState.appliedSelectedVendorEntries,
      );
      tableFilterState.selectedCustomers = cloneSet(
        tableFilterState.appliedSelectedCustomers,
      );
      tableFilterState.selectedStatuses = cloneSet(
        tableFilterState.appliedSelectedStatuses,
      );
      tableFilterState.selectedMethods = cloneSet(
        tableFilterState.appliedSelectedMethods,
      );
      tableFilterState.selectedFailureReasons = cloneSet(
        tableFilterState.appliedSelectedFailureReasons,
      );
      tableFilterState.initiatedDateFrom =
        tableFilterState.appliedInitiatedDateFrom || "";
      tableFilterState.initiatedDateTo =
        tableFilterState.appliedInitiatedDateTo || "";
      tableFilterState.initiatedDateFromDraft = formatIsoAsUsInput(
        tableFilterState.initiatedDateFrom,
      );
      tableFilterState.initiatedDateToDraft = formatIsoAsUsInput(
        tableFilterState.initiatedDateTo,
      );
      tableFilterState.initiatedDateActiveField = "from";
      tableFilterState.amountMin = tableFilterState.appliedAmountMin;
      tableFilterState.amountMax = tableFilterState.appliedAmountMax;
      Object.keys(tableFilterState.dateStore).forEach(function (category) {
        var range = tableFilterState.dateStore[category];
        range.initiatedDateFrom = range.appliedInitiatedDateFrom || "";
        range.initiatedDateTo = range.appliedInitiatedDateTo || "";
        range.initiatedDateFromDraft = formatIsoAsUsInput(range.initiatedDateFrom);
        range.initiatedDateToDraft = formatIsoAsUsInput(range.initiatedDateTo);
      });
    }

    function commitDraftFilters() {
      tableFilterState.appliedSelectedVendorEntries = cloneSet(
        tableFilterState.selectedVendorEntries,
      );
      tableFilterState.appliedSelectedCustomers = cloneSet(
        tableFilterState.selectedCustomers,
      );
      tableFilterState.appliedSelectedStatuses = cloneSet(
        tableFilterState.selectedStatuses,
      );
      tableFilterState.appliedSelectedMethods = cloneSet(
        tableFilterState.selectedMethods,
      );
      tableFilterState.appliedSelectedFailureReasons = cloneSet(
        tableFilterState.selectedFailureReasons,
      );
      tableFilterState.appliedInitiatedDateFrom =
        tableFilterState.initiatedDateFrom || "";
      tableFilterState.appliedInitiatedDateTo =
        tableFilterState.initiatedDateTo || "";
      tableFilterState.appliedAmountMin = tableFilterState.amountMin;
      tableFilterState.appliedAmountMax = tableFilterState.amountMax;
      Object.keys(tableFilterState.dateStore).forEach(function (category) {
        var range = tableFilterState.dateStore[category];
        range.appliedInitiatedDateFrom = range.initiatedDateFrom || "";
        range.appliedInitiatedDateTo = range.initiatedDateTo || "";
      });
    }

    function getBaseFilterEntries() {
      return Array.isArray(paginationState.sourceEntries)
        ? paginationState.sourceEntries
        : [];
    }

    function isIsoDateString(value) {
      return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ""));
    }

    function toIsoDate(value) {
      var str = String(value || "").slice(0, 10);
      return isIsoDateString(str) ? str : "";
    }

    function toLocalIsoDate(date) {
      if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
      var y = date.getFullYear();
      var m = String(date.getMonth() + 1).padStart(2, "0");
      var d = String(date.getDate()).padStart(2, "0");
      return y + "-" + m + "-" + d;
    }

    function isoToDate(iso) {
      if (!isIsoDateString(iso)) return null;
      var date = new Date(iso + "T00:00:00");
      return Number.isNaN(date.getTime()) ? null : date;
    }

    function partsToIso(mm, dd, yyyy) {
      var mmNum = parseInt(mm, 10);
      var ddNum = parseInt(dd, 10);
      var yyyyNum = parseInt(yyyy, 10);
      if (
        !mm ||
        !dd ||
        !yyyy ||
        Number.isNaN(mmNum) ||
        Number.isNaN(ddNum) ||
        Number.isNaN(yyyyNum)
      )
        return "";
      if (yyyy.length !== 4 || mm.length !== 2 || dd.length !== 2) return "";
      if (mmNum < 1 || mmNum > 12) return "";
      if (ddNum < 1 || ddNum > 31) return "";
      if (yyyyNum < 1900 || yyyyNum > 2099) return "";
      return yyyy + "-" + mm.padStart(2, "0") + "-" + dd.padStart(2, "0");
    }

    function formatIsoAsUsInput(iso) {
      if (!isIsoDateString(iso)) return "";
      return (
        iso.slice(5, 7) + " / " + iso.slice(8, 10) + " / " + iso.slice(0, 4)
      );
    }

    function sanitizeUsDateDigits(value) {
      var rawDigits = String(value || "")
        .replace(/\D/g, "")
        .slice(0, 8);
      var accepted = "";
      for (var i = 0; i < rawDigits.length; i++) {
        var ch = rawDigits.charAt(i);
        var ok = false;
        if (accepted.length === 0) {
          ok = ch === "0" || ch === "1";
        } else if (accepted.length === 1) {
          var monthTens = accepted.charAt(0);
          if (monthTens === "0") ok = ch >= "1" && ch <= "9";
          else if (monthTens === "1") ok = ch >= "0" && ch <= "2";
        } else if (accepted.length === 2) {
          ok = ch >= "0" && ch <= "3";
        } else if (accepted.length === 3) {
          var dayTens = accepted.charAt(2);
          if (dayTens === "0") ok = ch >= "1" && ch <= "9";
          else if (dayTens === "1" || dayTens === "2")
            ok = ch >= "0" && ch <= "9";
          else if (dayTens === "3") ok = ch >= "0" && ch <= "1";
        } else if (accepted.length === 4) {
          ok = ch === "1" || ch === "2";
        } else if (accepted.length === 5) {
          var yearThousands = accepted.charAt(4);
          if (yearThousands === "1") ok = ch === "9";
          else if (yearThousands === "2") ok = ch === "0";
        } else if (accepted.length === 6 || accepted.length === 7) {
          ok = ch >= "0" && ch <= "9";
        }
        if (ok) accepted += ch;
      }
      return accepted;
    }

    function formatUsInput(value) {
      var digits = sanitizeUsDateDigits(value);
      if (!digits) return "";
      if (digits.length <= 1) return digits;
      if (digits.length === 2) return digits + " / ";
      if (digits.length === 3)
        return digits.slice(0, 2) + " / " + digits.slice(2);
      if (digits.length === 4)
        return digits.slice(0, 2) + " / " + digits.slice(2, 4) + " / ";
      return (
        digits.slice(0, 2) +
        " / " +
        digits.slice(2, 4) +
        " / " +
        digits.slice(4)
      );
    }

    function usInputToIso(value) {
      var digits = sanitizeUsDateDigits(value);
      if (digits.length !== 8) return "";
      return partsToIso(
        digits.slice(0, 2),
        digits.slice(2, 4),
        digits.slice(4, 8),
      );
    }

    function renderInputMaskDisplay(inputValue, filledEl, emptyEl) {
      var template = "MM / DD / YYYY";
      var filled = String(inputValue || "");
      var clamped =
        filled.length > template.length
          ? filled.slice(0, template.length)
          : filled;
      filledEl.textContent = clamped;
      emptyEl.textContent = template.slice(clamped.length);
    }

    function setInitiatedDateMonthFromIso(iso) {
      var source = isoToDate(iso) || new Date();
      tableFilterState.initiatedDateMonth = new Date(
        source.getFullYear(),
        source.getMonth(),
        1,
      );
    }

    function shiftInitiatedDateMonth(offset) {
      if (!tableFilterState.initiatedDateMonth)
        setInitiatedDateMonthFromIso(
          tableFilterState.initiatedDateFrom ||
            tableFilterState.initiatedDateTo,
        );
      tableFilterState.initiatedDateMonth = new Date(
        tableFilterState.initiatedDateMonth.getFullYear(),
        tableFilterState.initiatedDateMonth.getMonth() + offset,
        1,
      );
    }

    function getSelectedDateForActiveField() {
      return tableFilterState.initiatedDateActiveField === "to"
        ? tableFilterState.initiatedDateTo
        : tableFilterState.initiatedDateFrom;
    }

    function renderInitiatedDateInputs() {
      var fromDisplay =
        tableFilterState.initiatedDateFromDraft ||
        formatIsoAsUsInput(tableFilterState.initiatedDateFrom);
      var toDisplay =
        tableFilterState.initiatedDateToDraft ||
        formatIsoAsUsInput(tableFilterState.initiatedDateTo);
      filterDateFromInput.value = fromDisplay;
      filterDateToInput.value = toDisplay;
      renderInputMaskDisplay(
        fromDisplay,
        filterDateFromMaskFilled,
        filterDateFromMaskEmpty,
      );
      renderInputMaskDisplay(
        toDisplay,
        filterDateToMaskFilled,
        filterDateToMaskEmpty,
      );
    }

    function clearPanelSelection(panel) {
      if (panel === "status") {
        tableFilterState.selectedStatuses.clear();
      } else if (panel === "method") {
        tableFilterState.selectedMethods.clear();
      } else if (panel === "failure_reason") {
        tableFilterState.selectedFailureReasons.clear();
      } else if (panel === "amount") {
        tableFilterState.amountMin = "";
        tableFilterState.amountMax = "";
      } else if (isDateCategory(panel)) {
        tableFilterState.initiatedDateFrom = "";
        tableFilterState.initiatedDateTo = "";
        tableFilterState.initiatedDateFromDraft = "";
        tableFilterState.initiatedDateToDraft = "";
        tableFilterState.initiatedDateActiveField = "from";
      } else if (panel === "vendor_entry") {
        tableFilterState.selectedVendorEntries.clear();
      } else {
        tableFilterState.selectedCustomers.clear();
      }
    }

    function getPanelDraftCount(panel) {
      if (panel === "vendor_entry")
        return tableFilterState.selectedVendorEntries.size;
      if (panel === "status") return tableFilterState.selectedStatuses.size;
      if (panel === "method") return tableFilterState.selectedMethods.size;
      if (panel === "failure_reason")
        return tableFilterState.selectedFailureReasons.size;
      if (panel === "amount")
        return tableFilterState.amountMin !== "" || tableFilterState.amountMax !== "" ? 1 : 0;
      if (isDateCategory(panel)) {
        var dateDraft = getDateFields(panel);
        return dateDraft.initiatedDateFrom || dateDraft.initiatedDateTo ? 1 : 0;
      }
      return tableFilterState.selectedCustomers.size;
    }

    function panelHasDraftSelection(panel) {
      return getPanelDraftCount(panel) > 0;
    }

    function panelDraftChanged(panel) {
      if (panel === "vendor_entry") {
        return !setsEqual(
          tableFilterState.selectedVendorEntries,
          tableFilterState.appliedSelectedVendorEntries,
        );
      }
      if (panel === "status") {
        return !setsEqual(
          tableFilterState.selectedStatuses,
          tableFilterState.appliedSelectedStatuses,
        );
      }
      if (panel === "method") {
        return !setsEqual(
          tableFilterState.selectedMethods,
          tableFilterState.appliedSelectedMethods,
        );
      }
      if (panel === "failure_reason") {
        return !setsEqual(
          tableFilterState.selectedFailureReasons,
          tableFilterState.appliedSelectedFailureReasons,
        );
      }
      if (panel === "amount") {
        return tableFilterState.amountMin !== tableFilterState.appliedAmountMin ||
          tableFilterState.amountMax !== tableFilterState.appliedAmountMax;
      }
      if (isDateCategory(panel)) {
        var dateRange = getDateFields(panel);
        return (
          dateRange.initiatedDateFrom !== dateRange.appliedInitiatedDateFrom ||
          dateRange.initiatedDateTo !== dateRange.appliedInitiatedDateTo
        );
      }
      return !setsEqual(
        tableFilterState.selectedCustomers,
        tableFilterState.appliedSelectedCustomers,
      );
    }

    function hasAnyDraftChanges() {
      return (
        panelDraftChanged("vendor_entry") ||
        panelDraftChanged("customer") ||
        panelDraftChanged("status") ||
        panelDraftChanged("method") ||
        panelDraftChanged("failure_reason") ||
        panelDraftChanged("initiated_date") ||
        panelDraftChanged("processed_date") ||
        panelDraftChanged("amount")
      );
    }

    function syncSelectedFiltersToAvailable() {
      var baseEntries = getBaseFilterEntries();
      var vendorEntrySet = new Set();
      var customerSet = new Set();
      var statusSet = new Set();
      var methodSet = new Set();
      var failureReasonSet = new Set();
      baseEntries.forEach(function (entry) {
        vendorEntrySet.add(String((entry && entry.vendorEntry) || ""));
        customerSet.add(String((entry && entry.customer) || ""));
        statusSet.add(String((entry && entry.status) || ""));
        methodSet.add(String((entry && entry.methodType) || ""));
      });
      (Array.isArray(paginationState.sourceEntries)
        ? paginationState.sourceEntries
        : []
      ).forEach(function (entry) {
        if (getFailureReason(entry))
          failureReasonSet.add(getFailureReason(entry));
      });
      Array.from(tableFilterState.selectedVendorEntries).forEach(
        function (vendorEntry) {
          if (!vendorEntrySet.has(vendorEntry))
            tableFilterState.selectedVendorEntries.delete(vendorEntry);
        },
      );
      Array.from(tableFilterState.appliedSelectedVendorEntries).forEach(
        function (vendorEntry) {
          if (!vendorEntrySet.has(vendorEntry))
            tableFilterState.appliedSelectedVendorEntries.delete(vendorEntry);
        },
      );
      Array.from(tableFilterState.selectedCustomers).forEach(
        function (customer) {
          if (!customerSet.has(customer))
            tableFilterState.selectedCustomers.delete(customer);
        },
      );
      Array.from(tableFilterState.appliedSelectedCustomers).forEach(
        function (customer) {
          if (!customerSet.has(customer))
            tableFilterState.appliedSelectedCustomers.delete(customer);
        },
      );
      Array.from(tableFilterState.selectedStatuses).forEach(function (status) {
        if (!statusSet.has(status))
          tableFilterState.selectedStatuses.delete(status);
      });
      Array.from(tableFilterState.appliedSelectedStatuses).forEach(
        function (status) {
          if (!statusSet.has(status))
            tableFilterState.appliedSelectedStatuses.delete(status);
        },
      );
      Array.from(tableFilterState.selectedMethods).forEach(function (method) {
        if (!methodSet.has(method))
          tableFilterState.selectedMethods.delete(method);
      });
      Array.from(tableFilterState.appliedSelectedMethods).forEach(
        function (method) {
          if (!methodSet.has(method))
            tableFilterState.appliedSelectedMethods.delete(method);
        },
      );
      Array.from(tableFilterState.selectedFailureReasons).forEach(
        function (reason) {
          if (!failureReasonSet.has(reason))
            tableFilterState.selectedFailureReasons.delete(reason);
        },
      );
      Array.from(tableFilterState.appliedSelectedFailureReasons).forEach(
        function (reason) {
          if (!failureReasonSet.has(reason))
            tableFilterState.appliedSelectedFailureReasons.delete(reason);
        },
      );
      tableFilterState.initiatedDateFrom = toIsoDate(
        tableFilterState.initiatedDateFrom,
      );
      tableFilterState.initiatedDateTo = toIsoDate(
        tableFilterState.initiatedDateTo,
      );
      tableFilterState.appliedInitiatedDateFrom = toIsoDate(
        tableFilterState.appliedInitiatedDateFrom,
      );
      tableFilterState.appliedInitiatedDateTo = toIsoDate(
        tableFilterState.appliedInitiatedDateTo,
      );
      tableFilterState.initiatedDateFromDraft = formatUsInput(
        tableFilterState.initiatedDateFromDraft,
      );
      tableFilterState.initiatedDateToDraft = formatUsInput(
        tableFilterState.initiatedDateToDraft,
      );
      if (
        tableFilterState.initiatedDateFrom &&
        tableFilterState.initiatedDateTo &&
        tableFilterState.initiatedDateFrom > tableFilterState.initiatedDateTo
      ) {
        tableFilterState.initiatedDateTo = tableFilterState.initiatedDateFrom;
      }
      if (
        tableFilterState.appliedInitiatedDateFrom &&
        tableFilterState.appliedInitiatedDateTo &&
        tableFilterState.appliedInitiatedDateFrom >
          tableFilterState.appliedInitiatedDateTo
      ) {
        tableFilterState.appliedInitiatedDateTo =
          tableFilterState.appliedInitiatedDateFrom;
      }
    }

    function renderVendorEntryFilters() {
      if (!filterVendorEntriesWrap) return;
      var counts = new Map();
      getBaseFilterEntries().forEach(function (entry) {
        var name = String((entry && entry.vendorEntry) || "").trim();
        if (!name) return;
        counts.set(name, (counts.get(name) || 0) + 1);
      });
      filterVendorEntriesWrap.innerHTML = Array.from(counts.entries())
        .sort(function (a, b) {
          return a[0].localeCompare(b[0]);
        })
        .map(function (entry, idx) {
          return buildFilterCheckbox(
            "sx-table-filter-vendor-entry-" + idx,
            entry[0],
            String(entry[1]),
            entry[0],
            tableFilterState.selectedVendorEntries.has(entry[0]),
          );
        })
        .join("");
    }

    /** Show only the categories whose column is visible in the current tab, labelled like the column. */
    function syncFilterCategoryVisibility() {
      if (!filterMenu) return;
      var visible = getVisibleFilterCategories();
      filterNavButtons.forEach(function (button) {
        var isVisible = !!visible[button.getAttribute("data-filter-open")];
        button.classList.toggle("hidden", !isVisible);
        button.classList.toggle("flex", isVisible);
      });
      Array.prototype.forEach.call(
        filterMenu.querySelectorAll("[data-filter-label]"),
        function (el) {
          var label = getFilterCategoryLabel(el.getAttribute("data-filter-label"));
          if (label) el.textContent = label;
        },
      );
    }

    function renderCustomerFilters() {
      var counts = new Map();
      getBaseFilterEntries().forEach(function (entry) {
        var name = String((entry && entry.customer) || "").trim();
        counts.set(name, (counts.get(name) || 0) + 1);
      });
      var rows = Array.from(counts.entries())
        .sort(function (a, b) {
          return a[0].localeCompare(b[0]);
        })
        .map(function (entry, idx) {
          return buildFilterCheckbox(
            "sx-table-filter-customer-" + idx,
            entry[0],
            String(entry[1]),
            entry[0],
            tableFilterState.selectedCustomers.has(entry[0]),
          );
        });
      filterCustomersWrap.innerHTML = rows.join("");
    }

    function renderStatusFilters() {
      var counts = {};
      getBaseFilterEntries().forEach(function (entry) {
        var key = String((entry && entry.status) || "");
        if (!key) return;
        counts[key] = (counts[key] || 0) + 1;
      });
      var statusOrder = [
        "pending",
        "processing",
        "paid",
        "exception",
        "declined",
      ];
      var statusLabels = {
        pending: "Pending",
        processing: "Processing",
        paid: "Paid",
        exception: "Failed",
        declined: "Declined",
      };
      var rows = statusOrder
        .filter(function (key) {
          return counts[key] > 0;
        })
        .map(function (key) {
          return {
            key: key,
            label: statusLabels[key] || key,
            count: counts[key],
          };
        });
      filterStatusesWrap.innerHTML = rows
        .map(function (row, idx) {
          return buildFilterCheckbox(
            "sx-table-filter-status-" + idx,
            row.label,
            String(row.count),
            row.key,
            tableFilterState.selectedStatuses.has(row.key),
          );
        })
        .join("");
    }

    function renderMethodFilters() {
      var counts = {};
      getBaseFilterEntries().forEach(function (entry) {
        var key = String((entry && entry.methodType) || "");
        if (!key) return;
        counts[key] = (counts[key] || 0) + 1;
      });
      var methodOrder = ["card", "ach", "check", "smart_exchange"];
      var rows = methodOrder
        .filter(function (key) {
          return counts[key] > 0;
        })
        .map(function (key) {
          return {
            key: key,
            label: getMethodLabelFromType(key),
            count: counts[key],
          };
        });
      filterMethodsWrap.innerHTML = rows
        .map(function (row, idx) {
          return buildFilterCheckbox(
            "sx-table-filter-method-" + idx,
            row.label,
            String(row.count),
            row.key,
            tableFilterState.selectedMethods.has(row.key),
          );
        })
        .join("");
    }

    function renderFailureReasonFilters() {
      var counts = new Map();
      (Array.isArray(paginationState.sourceEntries)
        ? paginationState.sourceEntries
        : []
      ).forEach(function (entry) {
        var reason = getFailureReason(entry);
        if (!reason) return;
        counts.set(reason, (counts.get(reason) || 0) + 1);
      });
      filterFailureReasonsWrap.innerHTML = Array.from(counts.entries())
        .sort(function (a, b) {
          return a[0].localeCompare(b[0]);
        })
        .map(function (entry, idx) {
          return buildFilterCheckbox(
            "sx-table-filter-failure-reason-" + idx,
            entry[0],
            String(entry[1]),
            entry[0],
            tableFilterState.selectedFailureReasons.has(entry[0]),
          );
        })
        .join("");
    }

    function renderFilterNavBadges() {
      filterCountBadges.forEach(function (badge) {
        var panel = normalizeFilterPanel(
          badge.getAttribute("data-filter-count-badge"),
        );
        var count = getPanelDraftCount(panel);
        badge.textContent = String(count);
        badge.classList.toggle("hidden", count <= 0);
        badge.classList.toggle("inline-flex", count > 0);
      });
    }

    function syncApplyButtonState() {
      var activePanel = normalizeFilterPanel(tableFilterState.activePanel);
      filterClearBtn.disabled = !panelHasDraftSelection(activePanel);
      filterApplyActiveBtn.disabled = !hasAnyDraftChanges();
    }

    /** Total applied filter values across every category, for the Filter button badge. */
    function countAppliedFilters(sets, fromKey, toKey) {
      var total = 0;
      sets.forEach(function (set) {
        total += set ? set.size : 0;
      });
      if (fromKey || toKey) total += 1;
      return total;
    }

    function renderFilterCountBadge(total) {
      var badges = document.querySelectorAll("[data-filter-count]");
      Array.prototype.forEach.call(badges, function (badge) {
        badge.textContent = total > 0 ? String(total) : "";
        badge.classList.toggle("hidden", total === 0);
        badge.classList.toggle("inline-flex", total > 0);
      });
    }

    function renderActiveFilterTags() {
      if (!activeFiltersWrap) return;
      // Categories whose column the current tab hides are ignored, so they are not counted or shown.
      var visible = getVisibleFilterCategories();
      var countedSets = [];
      if (visible.vendor_entry)
        countedSets.push(tableFilterState.appliedSelectedVendorEntries);
      if (visible.customer)
        countedSets.push(tableFilterState.appliedSelectedCustomers);
      if (visible.status) countedSets.push(tableFilterState.appliedSelectedStatuses);
      if (visible.method) countedSets.push(tableFilterState.appliedSelectedMethods);
      if (visible.failure_reason)
        countedSets.push(tableFilterState.appliedSelectedFailureReasons);
      if (
        visible.amount &&
        (tableFilterState.appliedAmountMin !== "" || tableFilterState.appliedAmountMax !== "")
      )
        countedSets.push({ size: 1 });
      renderFilterCountBadge(
        countAppliedFilters(
          countedSets,
        ) +
          DATE_CATEGORIES.filter(function (category) {
            var range = getDateFields(category);
            return (
              visible[category] &&
              (range.appliedInitiatedDateFrom || range.appliedInitiatedDateTo)
            );
          }).length,
      );

      var tags = [];
      if (
        visible.amount &&
        (tableFilterState.appliedAmountMin !== "" || tableFilterState.appliedAmountMax !== "")
      ) {
        tags.push({
          type: "amount",
          label: getFilterCategoryLabel("amount"),
          value:
            formatAmountBound(tableFilterState.appliedAmountMin) +
            " - " +
            formatAmountBound(tableFilterState.appliedAmountMax),
        });
      }
      var selectedVendorEntries = Array.from(
        tableFilterState.appliedSelectedVendorEntries,
      )
        .filter(function (vendorEntry) {
          return vendorEntry && vendorEntry.trim();
        })
        .sort(function (a, b) {
          return a.localeCompare(b);
        });
      if (visible.vendor_entry && selectedVendorEntries.length) {
        tags.push({
          type: "vendor_entry",
          label: getFilterCategoryLabel("vendor_entry"),
          value: selectedVendorEntries.join(", "),
        });
      }
      var selectedCustomers = Array.from(
        tableFilterState.appliedSelectedCustomers,
      )
        .filter(function (customer) {
          return customer && customer.trim();
        })
        .sort(function (a, b) {
          return a.localeCompare(b);
        });
      var selectedStatuses = Array.from(
        tableFilterState.appliedSelectedStatuses,
      )
        .filter(function (status) {
          return status && status.trim();
        })
        .sort(function (a, b) {
          return a.localeCompare(b);
        });

      if (visible.customer && selectedCustomers.length) {
        tags.push({
          type: "customer",
          label: getFilterCategoryLabel("customer"),
          value: selectedCustomers.join(", "),
        });
      }
      if (visible.status && selectedStatuses.length) {
        var statusText = selectedStatuses
          .map(function (status) {
            return STATUS_LABELS[status] || status;
          })
          .join(", ");
        tags.push({
          type: "status",
          label: getFilterCategoryLabel("status"),
          value: statusText,
        });
      }
      var selectedMethods = Array.from(tableFilterState.appliedSelectedMethods)
        .filter(function (method) {
          return method && method.trim();
        })
        .sort(function (a, b) {
          return a.localeCompare(b);
        });
      if (visible.method && selectedMethods.length) {
        var methodText = selectedMethods
          .map(function (method) {
            return getMethodLabelFromType(method);
          })
          .join(", ");
        tags.push({
          type: "method",
          label: getFilterCategoryLabel("method"),
          value: methodText,
        });
      }
      var selectedFailureReasons = Array.from(
        tableFilterState.appliedSelectedFailureReasons,
      )
        .filter(function (reason) {
          return reason && reason.trim();
        })
        .sort(function (a, b) {
          return a.localeCompare(b);
        });
      if (visible.failure_reason && selectedFailureReasons.length) {
        tags.push({
          type: "failure_reason",
          label: getFilterCategoryLabel("failure_reason"),
          value: selectedFailureReasons.join(", "),
        });
      }
      DATE_CATEGORIES.forEach(function (category) {
        var range = getDateFields(category);
        if (
          !visible[category] ||
          (!range.appliedInitiatedDateFrom && !range.appliedInitiatedDateTo)
        )
          return;
        var fromLabel = range.appliedInitiatedDateFrom
          ? formatDate(range.appliedInitiatedDateFrom)
          : "Any";
        var toLabel = range.appliedInitiatedDateTo
          ? formatDate(range.appliedInitiatedDateTo)
          : "Any";
        tags.push({
          type: category,
          label: getFilterCategoryLabel(category),
          value: fromLabel + " - " + toLabel,
        });
      });

      if (!tags.length) {
        activeFiltersWrap.innerHTML = "";
        activeFiltersWrap.classList.add("hidden");
        return;
      }
      activeFiltersWrap.classList.remove("hidden");

      activeFiltersWrap.innerHTML = tags
        .map(function (tag) {
          return window.TableUi.filterChip({
            label: tag.label,
            type: tag.type,
            value: tag.value,
          });
        })
        .join("");
    }

    function setDetailPanelVisibility(panel) {
      if (filterVendorEntryPanel) {
        filterVendorEntryPanel.classList.add("hidden");
        filterVendorEntryPanel.classList.remove("flex");
        if (panel === "vendor_entry") {
          filterVendorEntryPanel.classList.remove("hidden");
          filterVendorEntryPanel.classList.add("flex");
        }
      }
      filterCustomerPanel.classList.add("hidden");
      filterCustomerPanel.classList.remove("flex");
      filterStatusPanel.classList.add("hidden");
      filterStatusPanel.classList.remove("flex");
      filterMethodPanel.classList.add("hidden");
      filterMethodPanel.classList.remove("flex");
      filterFailureReasonPanel.classList.add("hidden");
      filterFailureReasonPanel.classList.remove("flex");
      filterInitiatedDatePanel.classList.add("hidden");
      filterInitiatedDatePanel.classList.remove("flex");
      if (filterAmountPanel) {
        filterAmountPanel.classList.add("hidden");
        filterAmountPanel.classList.remove("flex");
      }
      if (panel === "customer") {
        filterCustomerPanel.classList.remove("hidden");
        filterCustomerPanel.classList.add("flex");
      } else if (panel === "status") {
        filterStatusPanel.classList.remove("hidden");
        filterStatusPanel.classList.add("flex");
      } else if (panel === "method") {
        filterMethodPanel.classList.remove("hidden");
        filterMethodPanel.classList.add("flex");
      } else if (panel === "failure_reason") {
        filterFailureReasonPanel.classList.remove("hidden");
        filterFailureReasonPanel.classList.add("flex");
      } else if (panel === "amount" && filterAmountPanel) {
        filterAmountPanel.classList.remove("hidden");
        filterAmountPanel.classList.add("flex");
      } else if (isDateCategory(panel)) {
        filterInitiatedDatePanel.classList.remove("hidden");
        filterInitiatedDatePanel.classList.add("flex");
      }
    }

    function syncFilterNavState(panel) {
      filterNavButtons.forEach(function (button) {
        var isActive = button.getAttribute("data-filter-open") === panel;
        button.classList.toggle("bg-gray-100", isActive);
        button.classList.toggle("dark:bg-white/10", isActive);
        var chevron = button.querySelector("[data-nav-chevron]");
        if (chevron) chevron.classList.toggle("hidden", !isActive);
      });
    }

    function applyOpenFilterSearches() {
      if (!filterMenu) return;
      Array.prototype.forEach.call(
        filterMenu.querySelectorAll("[data-filter-search]"),
        function (input) {
          var list = document.getElementById(
            input.getAttribute("data-filter-search") || "",
          );
          if (!list) return;
          var query = input.value.trim().toLowerCase();
          Array.prototype.forEach.call(
            list.querySelectorAll("label, app-checkbox"),
            function (label) {
              var text = (label.textContent || "").toLowerCase();
              label.classList.toggle(
                "hidden",
                !!query && text.indexOf(query) === -1,
              );
            },
          );
        },
      );
    }

    function applyFilterMenuLayout() {
      var isMobileView = window.matchMedia("(max-width: 639px)").matches;
      if (isMobileView) {
        filterMenu.style.position = "fixed";
        filterMenu.style.left = "1rem";
        filterMenu.style.right = "1rem";
        filterMenu.style.bottom = "1rem";
        filterMenu.style.top = "auto";
        filterMenu.style.marginTop = "0";
        filterMenu.style.margin = "0";
        filterMenu.style.zIndex = "50";
        filterMenu.style.maxWidth = "none";
        filterMenu.style.width = "auto";
        filterMenu.style.maxHeight = "calc(100dvh - 2rem)";
      } else {
        filterMenu.style.position = "";
        filterMenu.style.left = "";
        filterMenu.style.right = "";
        filterMenu.style.bottom = "";
        filterMenu.style.top = "";
        filterMenu.style.marginTop = "";
        filterMenu.style.margin = "";
        filterMenu.style.zIndex = "";
        filterMenu.style.maxWidth = "";
        filterMenu.style.width = "";
        filterMenu.style.maxHeight = "";
        if (window.ColumnFilter) window.ColumnFilter.pinPanel(filterMenu, filterBtn);
      }
    }

    function setFilterPanel(panel) {
      var activePanel = normalizeFilterPanel(panel);
      if (!getVisibleFilterCategories()[activePanel]) activePanel = "amount";
      tableFilterState.activePanel = activePanel;
      switchDateCategory(activePanel);
      setDetailPanelVisibility(activePanel);
      syncFilterNavState(activePanel);
      if (isDateCategory(activePanel)) {
        Array.prototype.forEach.call(
          filterMenu.querySelectorAll("[data-date-panel-label]"),
          function (el) {
            el.textContent = getFilterCategoryLabel(activePanel);
          },
        );
        setInitiatedDateMonthFromIso(
          getSelectedDateForActiveField() ||
            tableFilterState.initiatedDateFrom ||
            tableFilterState.initiatedDateTo,
        );
        renderInitiatedDateInputs();
      }
      syncApplyButtonState();
    }

    /** Rotate the Filter chevron while its menu is open, as the sidebar submenu does. */
    function setFilterChevron(open) {
      var chevrons = document.querySelectorAll("[data-filter-chevron]");
      Array.prototype.forEach.call(chevrons, function (c) {
        c.classList.toggle("rotate-180", !!open);
      });
    }
    function setFilterMenuOpen(nextOpen, openPanel) {
      tableFilterState.menuOpen = !!nextOpen;
      setFilterChevron(tableFilterState.menuOpen);
      applyFilterMenuLayout();
      ["outline-2", "outline-offset-2", "outline-blue-600"].forEach(function (c) {
        filterBtn.classList.toggle(c, tableFilterState.menuOpen);
      });
      if (tableFilterState.menuOpen) {
        copyAppliedFiltersToDraft();
        syncTableFilterUi();
        setFilterPanel(openPanel || "amount");
        filterMenu.classList.remove(
          "invisible",
          "opacity-0",
          "pointer-events-none",
        );
        if (filterBackdrop && window.matchMedia("(max-width: 639px)").matches) {
          filterBackdrop.classList.remove(
            "invisible",
            "opacity-0",
            "pointer-events-none",
          );
        }
      } else {
        filterMenu.classList.add(
          "invisible",
          "opacity-0",
          "pointer-events-none",
        );
        if (filterBackdrop) {
          filterBackdrop.classList.add(
            "invisible",
            "opacity-0",
            "pointer-events-none",
          );
        }
      }
    }

    function startFilterApplyLoading() {
      if (filterApplyLoadingState.timer) {
        clearTimeout(filterApplyLoadingState.timer);
        filterApplyLoadingState.timer = null;
      }
      filterApplyLoadingState.active = true;
      setFilterMenuOpen(false);
      renderTabSwitchSkeleton();
      filterApplyLoadingState.timer = window.setTimeout(
        function () {
          filterApplyLoadingState.active = false;
          filterApplyLoadingState.timer = null;
          commitDraftFilters();
          refreshTableForActiveTab({ forceTableShell: true });
        },
        Math.floor(
          Math.random() *
            (FILTER_APPLY_SKELETON_MAX_MS - FILTER_APPLY_SKELETON_MIN_MS + 1),
        ) + FILTER_APPLY_SKELETON_MIN_MS,
      );
    }

    filterBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      var nextOpen = !tableFilterState.menuOpen;
      setFilterMenuOpen(nextOpen);
      if (nextOpen) filterBtn.focus();
      syncApplyButtonState();
    });

    filterMenu.addEventListener("click", function (event) {
      event.stopPropagation();
      var selectAll = event.target.closest("[data-filter-select-all]");
      if (selectAll) {
        event.preventDefault();
        var list = document.getElementById(
          selectAll.getAttribute("data-filter-select-all") || "",
        );
        if (!list) return;
        Array.prototype.forEach.call(
          list.querySelectorAll(
            "app-checkbox:not(.hidden) input[type='checkbox'][data-filter-value]",
          ),
          function (input) {
            if (input.checked) return;
            input.checked = true;
            input.dispatchEvent(new Event("change", { bubbles: true }));
          },
        );
        return;
      }
      var openBtn = event.target.closest("[data-filter-open]");
      if (openBtn) {
        event.preventDefault();
        setFilterPanel(openBtn.getAttribute("data-filter-open"));
      }
    });

    filterMenu.addEventListener("input", function (event) {
      if (!event.target.closest("[data-filter-search]")) return;
      applyOpenFilterSearches();
    });

    filterMenu.addEventListener("change", function (event) {
      var checkbox = event.target.closest(
        'input[type="checkbox"][data-filter-value]',
      );
      if (!checkbox) return;
      var panelEl = checkbox.closest(
        "#sx-table-filter-vendor-entries, #sx-table-filter-customers, #sx-table-filter-statuses",
      );
      if (!panelEl)
        panelEl = checkbox.closest(
          "#sx-table-filter-methods, #sx-table-filter-failure-reasons",
        );
      var value = checkbox.getAttribute("data-filter-value");
      if (!panelEl || !value) return;
      if (panelEl.id === "sx-table-filter-vendor-entries") {
        if (checkbox.checked) tableFilterState.selectedVendorEntries.add(value);
        else tableFilterState.selectedVendorEntries.delete(value);
      } else if (panelEl.id === "sx-table-filter-customers") {
        if (checkbox.checked) tableFilterState.selectedCustomers.add(value);
        else tableFilterState.selectedCustomers.delete(value);
      } else if (panelEl.id === "sx-table-filter-statuses") {
        if (checkbox.checked) tableFilterState.selectedStatuses.add(value);
        else tableFilterState.selectedStatuses.delete(value);
      } else if (panelEl.id === "sx-table-filter-failure-reasons") {
        if (checkbox.checked)
          tableFilterState.selectedFailureReasons.add(value);
        else tableFilterState.selectedFailureReasons.delete(value);
      } else {
        if (checkbox.checked) tableFilterState.selectedMethods.add(value);
        else tableFilterState.selectedMethods.delete(value);
      }
      renderFilterNavBadges();
      syncApplyButtonState();
    });

    function setActiveDateField(field) {
      tableFilterState.initiatedDateActiveField =
        field === "to" ? "to" : "from";
      setInitiatedDateMonthFromIso(
        getSelectedDateForActiveField() ||
          tableFilterState.initiatedDateFrom ||
          tableFilterState.initiatedDateTo,
      );
      renderInitiatedDateInputs();
    }

    function setDateFieldFromInput(field, rawInput) {
      var formatted = formatUsInput(rawInput);
      var iso = usInputToIso(formatted);
      if (field === "to") {
        tableFilterState.initiatedDateToDraft = formatted;
        if (!formatted || formatted === "MM / DD / YYYY")
          tableFilterState.initiatedDateTo = "";
        else if (iso) tableFilterState.initiatedDateTo = iso;
        if (
          tableFilterState.initiatedDateFrom &&
          tableFilterState.initiatedDateTo &&
          tableFilterState.initiatedDateFrom > tableFilterState.initiatedDateTo
        ) {
          tableFilterState.initiatedDateFrom = tableFilterState.initiatedDateTo;
          tableFilterState.initiatedDateFromDraft = formatIsoAsUsInput(
            tableFilterState.initiatedDateFrom,
          );
        }
      } else {
        tableFilterState.initiatedDateFromDraft = formatted;
        if (!formatted || formatted === "MM / DD / YYYY")
          tableFilterState.initiatedDateFrom = "";
        else if (iso) tableFilterState.initiatedDateFrom = iso;
        if (
          tableFilterState.initiatedDateFrom &&
          tableFilterState.initiatedDateTo &&
          tableFilterState.initiatedDateFrom > tableFilterState.initiatedDateTo
        ) {
          tableFilterState.initiatedDateTo = tableFilterState.initiatedDateFrom;
          tableFilterState.initiatedDateToDraft = formatIsoAsUsInput(
            tableFilterState.initiatedDateTo,
          );
        }
      }
      syncApplyButtonState();
      renderFilterNavBadges();
      return formatted;
    }

    function bindDateInput(inputEl, field) {
      function getCaretIndexFromDigitsCount(count, formatted) {
        if (!formatted) return 0;
        var map = [0, 1, 5, 6, 10, 11, 12, 13, 14];
        var safeCount = Math.max(0, Math.min(8, count));
        var idx = map[safeCount];
        return Math.max(0, Math.min(idx, formatted.length));
      }

      inputEl.addEventListener("focus", function () {
        setActiveDateField(field);
      });
      inputEl.addEventListener("click", function (event) {
        event.stopPropagation();
      });
      inputEl.addEventListener("keydown", function (event) {
        if (event.key !== "Backspace") return;
        var start =
          typeof inputEl.selectionStart === "number"
            ? inputEl.selectionStart
            : 0;
        var end =
          typeof inputEl.selectionEnd === "number" ? inputEl.selectionEnd : 0;
        if (start !== end || start <= 0) return;
        var value = String(inputEl.value || "");
        var prevChar = value.charAt(start - 1);
        if (prevChar !== " " && prevChar !== "/") return;
        var removeIdx = -1;
        for (var i = start - 1; i >= 0; i -= 1) {
          if (/\d/.test(value.charAt(i))) {
            removeIdx = i;
            break;
          }
        }
        if (removeIdx < 0) return;
        event.preventDefault();
        inputEl.value = value.slice(0, removeIdx) + value.slice(removeIdx + 1);
        try {
          inputEl.setSelectionRange(removeIdx, removeIdx);
        } catch (err) {
          // Ignore selection errors on unsupported input states.
        }
        inputEl.dispatchEvent(new Event("input", { bubbles: true }));
      });
      inputEl.addEventListener("input", function () {
        var selectionStart =
          typeof inputEl.selectionStart === "number"
            ? inputEl.selectionStart
            : inputEl.value.length;
        var digitsBeforeCaret = String(inputEl.value || "")
          .slice(0, selectionStart)
          .replace(/\D/g, "").length;
        var formatted = setDateFieldFromInput(field, inputEl.value);
        inputEl.value = formatted;
        if (field === "from") {
          renderInputMaskDisplay(
            formatted,
            filterDateFromMaskFilled,
            filterDateFromMaskEmpty,
          );
        } else {
          renderInputMaskDisplay(
            formatted,
            filterDateToMaskFilled,
            filterDateToMaskEmpty,
          );
        }
        var nextCaret = getCaretIndexFromDigitsCount(
          digitsBeforeCaret,
          formatted,
        );
        try {
          inputEl.setSelectionRange(nextCaret, nextCaret);
        } catch (err) {
          // Ignore selection errors on unsupported input states.
        }
      });
    }

    bindDateInput(filterDateFromInput, "from");
    bindDateInput(filterDateToInput, "to");
    // Inline range calendar under From / To (date-range-calendar.js), same as Bills.
    if (window.DateRangeCalendar && filterDateFromInput && filterDateToInput) {
      var drcHost = filterDateToInput.closest(".space-y-4");
      if (drcHost) {
        var drcMount = document.createElement("div");
        drcHost.appendChild(drcMount);
        window.DateRangeCalendar.attach(filterDateFromInput, filterDateToInput, drcMount);
      }
    }

    filterClearBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      if (filterClearBtn.disabled) return;
      clearPanelSelection(normalizeFilterPanel(tableFilterState.activePanel));
      syncTableFilterUi();
    });

    filterApplyActiveBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      if (filterApplyActiveBtn.disabled) return;
      startFilterApplyLoading();
    });

    document.addEventListener("click", function (event) {
      if (!filterDropdown || !tableFilterState.menuOpen) return;
      if (filterDropdown.contains(event.target)) return;
      setFilterMenuOpen(false);
    });

    if (filterBackdrop) {
      filterBackdrop.addEventListener("click", function () {
        if (!tableFilterState.menuOpen) return;
        setFilterMenuOpen(false);
      });
    }

    if (activeFiltersWrap) {
      activeFiltersWrap.addEventListener("click", function (event) {
        var openBtn = event.target.closest("button[data-filter-tag-open]");
        if (openBtn) {
          event.preventDefault();
          event.stopPropagation();
          var panelType = openBtn.getAttribute("data-filter-tag-open");
          if (
            panelType === "vendor_entry" ||
            panelType === "customer" ||
            panelType === "status" ||
            panelType === "method" ||
            panelType === "failure_reason" ||
            panelType === "initiated_date" ||
            panelType === "processed_date" ||
            panelType === "amount"
          ) {
            syncTableFilterUi();
            setFilterMenuOpen(true);
            setFilterPanel(panelType);
            syncApplyButtonState();
          }
          return;
        }
        var removeBtn = event.target.closest("button[data-filter-tag-remove]");
        if (!removeBtn) return;
        event.preventDefault();
        event.stopPropagation();
        var type = removeBtn.getAttribute("data-filter-tag-remove");
        if (!type) return;
        if (type === "vendor_entry") {
          tableFilterState.selectedVendorEntries.clear();
          tableFilterState.appliedSelectedVendorEntries.clear();
        }
        if (type === "customer") {
          tableFilterState.selectedCustomers.clear();
          tableFilterState.appliedSelectedCustomers.clear();
        }
        if (type === "status") {
          tableFilterState.selectedStatuses.clear();
          tableFilterState.appliedSelectedStatuses.clear();
        }
        if (type === "method") {
          tableFilterState.selectedMethods.clear();
          tableFilterState.appliedSelectedMethods.clear();
        }
        if (type === "failure_reason") {
          tableFilterState.selectedFailureReasons.clear();
          tableFilterState.appliedSelectedFailureReasons.clear();
        }
        if (type === "amount") {
          tableFilterState.amountMin = "";
          tableFilterState.amountMax = "";
          tableFilterState.appliedAmountMin = "";
          tableFilterState.appliedAmountMax = "";
        }
        if (isDateCategory(type)) {
          var removed = getDateFields(type);
          removed.initiatedDateFrom = "";
          removed.initiatedDateTo = "";
          removed.initiatedDateFromDraft = "";
          removed.initiatedDateToDraft = "";
          removed.initiatedDateActiveField = "from";
          removed.appliedInitiatedDateFrom = "";
          removed.appliedInitiatedDateTo = "";
        }
        refreshTableForActiveTab();
      });
    }

    window.addEventListener("resize", function () {
      if (!tableFilterState.menuOpen) return;
      applyFilterMenuLayout();
      setFilterPanel(tableFilterState.activePanel || "amount");
    });

    syncTableFilterUi = function () {
      if (filterAmountMinInput) filterAmountMinInput.value = window.ColumnFilter ? window.ColumnFilter.formatAmount(tableFilterState.amountMin, true) : tableFilterState.amountMin;
      if (filterAmountMaxInput) filterAmountMaxInput.value = window.ColumnFilter ? window.ColumnFilter.formatAmount(tableFilterState.amountMax, true) : tableFilterState.amountMax;
      syncSelectedFiltersToAvailable();
      renderVendorEntryFilters();
      renderCustomerFilters();
      renderStatusFilters();
      renderMethodFilters();
      renderFailureReasonFilters();
      applyOpenFilterSearches();
      renderInitiatedDateInputs();
      syncFilterCategoryVisibility();
      renderFilterNavBadges();
      renderActiveFilterTags();
      syncApplyButtonState();
      if (tableFilterState.menuOpen) {
        applyFilterMenuLayout();
        setFilterPanel(tableFilterState.activePanel || "amount");
      }
      if (window.ColumnFilter) window.ColumnFilter.sync();
    };

    if (window.ColumnFilter) {
      window.ColumnFilter.bind(document.getElementById(TABLE_ID), {
        isActive: isColumnFilterActive,
        describe: function (panel) {
          copyAppliedFiltersToDraft();
          syncTableFilterUi();
          var list = COLUMN_FILTER_LISTS[panel];
          return { title: getFilterCategoryLabel(panel), options: window.ColumnFilter.optionsFrom(document.getElementById(list.wrap)) };
        },
        apply: function (panel, values) {
          tableFilterState[COLUMN_FILTER_LISTS[panel].set] = new Set(values);
          copyAppliedFiltersToDraft();
          refreshTableForActiveTab();
        },
      });
    }

    syncTableFilterUi();
  }

  // ── Render ──

  var refreshStickyAction = function () {};

  function renderTableBody(table, columns, entries) {
    // Remove existing tbodies, keep thead
    table.querySelectorAll("tbody").forEach(function (tbody) {
      tbody.remove();
    });

    var rowsHTML = "";
    if (!entries.length) {
      rowsHTML = buildEmptyStateHTML(columns.length);
    } else {
      entries.forEach(function (entry, index) {
        var isLast = index === entries.length - 1;
        rowsHTML += buildRowHTML(entry, columns, isLast);
      });
    }

    var thead = table.querySelector("thead");
    if (thead) {
      thead.insertAdjacentHTML("afterend", rowsHTML);
    } else {
      table.innerHTML += rowsHTML;
    }
    if (window.TableUi) window.TableUi.fitEmptyStates();
  }

  function renderCurrentPage() {
    var table = document.getElementById(TABLE_ID);
    if (!table) return;

    var pageEntries = getPageSlice();
    renderTableBody(
      table,
      getRenderableColumns(
        paginationState.allColumns && paginationState.allColumns.length
          ? paginationState.allColumns
          : paginationState.columns,
      ),
      pageEntries,
    );
    renderPagination();
    refreshStickyAction();
    syncActionColumnGuide();
  }

  function refreshTableForActiveTab(options) {
    if (
      tabSwitchLoadingState.active ||
      initialTableLoadingState.active ||
      searchLoadingState.active ||
      filterApplyLoadingState.active
    )
      return;
    var forceTableShell = !!(options && options.forceTableShell);
    var filtered = getVisibleEntriesForActiveTab();
    paginationState.allEntries = filtered;
    paginationState.totalItems = filtered.length;
    paginationState.currentPage = 1;
    updateTabBadges(paginationState.sourceEntries);
    if (forceTableShell) {
      var table = document.getElementById(TABLE_ID);
      if (table) {
        renderTable(
          table,
          getRenderableColumns(paginationState.allColumns),
          filtered,
        );
      } else {
        renderCurrentPage();
      }
    } else {
      renderCurrentPage();
    }
    syncTableFilterUi();
  }

  function renderTable(table, columns, entries) {
    // Store in pagination state
    paginationState.allEntries = entries;
    paginationState.columns = getRenderableColumns(columns);
    paginationState.totalItems = entries.length;
    paginationState.currentPage = 1;

    // Clear everything and build thead
    table.innerHTML = buildTheadHTML(paginationState.columns);

    // Render first page of rows
    var pageEntries = getPageSlice();
    renderTableBody(table, paginationState.columns, pageEntries);
    attachToggleListeners(table);

    // Render pagination controls
    renderPagination();
    attachPaginationListeners();
    syncActionColumnGuide();
    syncManageColumnsUi();
  }

  function rerenderVisibleColumns() {
    var table = document.getElementById(TABLE_ID);
    if (!table) return;
    if (
      sortState.key &&
      !columnVisibilityState.visibleKeys.has(sortState.key)
    ) {
      var sortColumn = (paginationState.allColumns || []).find(function (col) {
        return col && col.key === sortState.key;
      });
      if (sortColumn && !isAlwaysVisibleColumn(sortColumn)) {
        sortState.key = "";
        sortState.direction = "";
        paginationState.allEntries = getVisibleEntriesForActiveTab();
      }
    }
    paginationState.columns = getRenderableColumns(paginationState.allColumns);
    paginationState.totalItems = paginationState.allEntries.length;
    paginationState.currentPage = Math.min(
      paginationState.currentPage,
      getTotalPages(),
    );
    table.innerHTML = buildTheadHTML(paginationState.columns);
    renderCurrentPage();
    attachToggleListeners(table);
    syncManageColumnsUi();
  }

  function initManageColumnsModal() {
    var manageColumnsDialog = document.getElementById(
      "sx-manage-columns-dialog",
    );
    var manageColumnsList = document.getElementById("sx-manage-columns-list");
    var manageColumnsApplyBtn = document.getElementById(
      "sx-manage-columns-apply-btn",
    );
    var manageColumnsResetBtn = document.getElementById(
      "sx-manage-columns-reset-btn",
    );
    var LIFT_CLASSES = [
      "!bg-white",
      "shadow-lg",
      "ring-1",
      "ring-gray-900/10",
      "dark:!bg-gray-800",
      "dark:ring-white/15",
    ];
    function liftRow(row, on) {
      if (!row) return;
      LIFT_CLASSES.forEach(function (c) {
        row.classList.toggle(c, on);
      });
    }
    function clearAllLifts(scope) {
      Array.prototype.forEach.call(
        scope.querySelectorAll("[data-column-order-row]"),
        function (r) {
          liftRow(r, false);
        },
      );
    }

    var draggingColumnKey = "";
    var dragTargetPosition = "before";
    var dragTargetKey = "";
    if (
      !manageColumnsDialog ||
      !manageColumnsList ||
      !manageColumnsApplyBtn ||
      !manageColumnsResetBtn
    )
      return;

    function clearDropIndicators() {
      Array.from(
        manageColumnsList.querySelectorAll("[data-drop-line]"),
      ).forEach(function (line) {
        line.classList.remove("opacity-100");
        line.classList.add("opacity-0");
      });
    }

    function setDropIndicator(row, position) {
      clearDropIndicators();
      if (!row) return;
      var indicator = row.querySelector(
        '[data-drop-line="' +
          (position === "after" ? "after" : "before") +
          '"]',
      );
      if (indicator) {
        indicator.classList.remove("opacity-0");
        indicator.classList.add("opacity-100");
      }
      dragTargetKey = row.getAttribute("data-column-order-row") || "";
      dragTargetPosition = position === "after" ? "after" : "before";
    }

    function getNearestDropTarget(clientY) {
      var rows = Array.from(
        manageColumnsList.querySelectorAll("[data-column-order-row]"),
      ).filter(function (row) {
        return row.getAttribute("data-column-order-row") !== draggingColumnKey;
      });
      if (!rows.length) return null;
      for (var i = 0; i < rows.length; i += 1) {
        var rect = rows[i].getBoundingClientRect();
        if (clientY < rect.top + rect.height / 2)
          return { row: rows[i], position: "before" };
      }
      return { row: rows[rows.length - 1], position: "after" };
    }

    syncManageColumnsUi = function () {
      var allColumns =
        paginationState.allColumns || paginationState.columns || [];
      var manageableColumns = getOrderedManageableColumns(allColumns);
      ensureColumnVisibilityState(allColumns);
      var visibleCount = manageableColumns.filter(function (col) {
        return columnVisibilityState.draftVisibleKeys.has(col.key);
      }).length;
      manageColumnsList.innerHTML = manageableColumns
        .map(function (col) {
          var checked = columnVisibilityState.draftVisibleKeys.has(col.key);
          var disabled = checked && visibleCount <= 1;
          return buildManageColumnsRowHTML(col, checked, disabled);
        })
        .join("");
      manageColumnsApplyBtn.disabled = !isColumnDraftDirty();
      manageColumnsResetBtn.disabled = isColumnDraftDefault(allColumns);
    };

    manageColumnsList.addEventListener("dragstart", function (event) {
      var handle = event.target.closest("[data-column-drag-handle]");
      if (!handle) return;
      var row = handle.closest("[data-column-order-row]");
      if (!row) return;
      draggingColumnKey = row.getAttribute("data-column-order-row") || "";
      dragTargetKey = "";
      dragTargetPosition = "before";
      if (!draggingColumnKey) return;
      // Lift the whole row, not just the grip, and drag the row as the ghost —
      // otherwise the cursor carries a lone six-dot icon.
      liftRow(row, true);
      if (event.dataTransfer) {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", draggingColumnKey);
        if (event.dataTransfer.setDragImage) {
          var box = row.getBoundingClientRect();
          event.dataTransfer.setDragImage(
            row,
            event.clientX - box.left,
            event.clientY - box.top,
          );
        }
      }
      // Figma: the row stays in place, faded, while its lifted copy follows the cursor.
      setTimeout(function () {
        liftRow(row, false);
        row.classList.add("opacity-40");
      }, 0);
    });

    manageColumnsList.addEventListener("dragend", function (event) {
      var row = event.target.closest("[data-column-order-row]");
      if (row) liftRow(row, false);
      clearAllLifts(manageColumnsList);
      Array.prototype.forEach.call(
        document.querySelectorAll("[data-column-order-row].opacity-40"),
        function (r) {
          r.classList.remove("opacity-40");
        },
      );
      draggingColumnKey = "";
      dragTargetKey = "";
      dragTargetPosition = "before";
      clearDropIndicators();
    });

    manageColumnsList.addEventListener("dragover", function (event) {
      if (!draggingColumnKey) return;
      event.preventDefault();
      var target = getNearestDropTarget(event.clientY);
      if (!target) {
        clearDropIndicators();
        return;
      }
      setDropIndicator(target.row, target.position);
      if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    });

    manageColumnsList.addEventListener("drop", function (event) {
      if (!draggingColumnKey) return;
      event.preventDefault();
      var targetKey = dragTargetKey;
      clearDropIndicators();
      if (
        moveDraftColumnKeyToPosition(
          draggingColumnKey,
          targetKey,
          dragTargetPosition,
        )
      ) {
        syncManageColumnsUi();
        rerenderVisibleColumns();
      } else {
        syncManageColumnsUi();
        rerenderVisibleColumns();
      }
      dragTargetKey = "";
    });

    manageColumnsList.addEventListener("change", function (event) {
      var checkbox = event.target.closest(
        'input[type="checkbox"][data-column-visibility-toggle]',
      );
      if (!checkbox) return;
      var key = checkbox.getAttribute("data-column-visibility-toggle");
      if (!key) return;
      if (checkbox.checked) {
        columnVisibilityState.draftVisibleKeys.add(key);
      } else {
        columnVisibilityState.draftVisibleKeys.delete(key);
      }
      if (
        checkbox.checked &&
        key === "failureReason" &&
        normalizeTabKey(_activeTableTabKey || "pending") !== "exceptions"
      ) {
        syncManageColumnsUi();
        var exceptionsTab = document.querySelector(
          TAB_NAV_SELECTOR + ' [data-tab="exceptions"]',
        );
        if (exceptionsTab) exceptionsTab.click();
        else startTabSwitchLoading("exceptions");
        return;
      }
      syncManageColumnsUi();
      rerenderVisibleColumns();
    });

    manageColumnsApplyBtn.addEventListener("click", function () {
      if (manageColumnsApplyBtn.disabled) return;
      commitColumnDraft();
      rerenderVisibleColumns();
      if (typeof manageColumnsDialog.close === "function")
        manageColumnsDialog.close();
    });

    manageColumnsResetBtn.addEventListener("click", function () {
      if (manageColumnsResetBtn.disabled) return;
      var allColumns =
        paginationState.allColumns || paginationState.columns || [];
      resetColumnDraftToDefault(allColumns);
      syncManageColumnsUi();
      rerenderVisibleColumns();
    });

    manageColumnsDialog.addEventListener("close", function () {
      var allColumns =
        paginationState.allColumns || paginationState.columns || [];
      draggingColumnKey = "";
      dragTargetKey = "";
      dragTargetPosition = "before";
      clearDropIndicators();
      cloneColumnDraftFromApplied(allColumns);
      syncManageColumnsUi();
      rerenderVisibleColumns();
    });

    cloneColumnDraftFromApplied(
      paginationState.allColumns || paginationState.columns || [],
    );
    syncManageColumnsUi();
  }

  function shouldShowActionColumnGuide() {
    try {
      var params = new URLSearchParams(window.location.search);
      return params.get("guide") === ACTION_GUIDE_PARAM;
    } catch (err) {
      return false;
    }
  }

  function removeGuideUrlParam() {
    try {
      var url = new URL(window.location.href);
      if (!url.searchParams.has("guide")) return;
      url.searchParams.delete("guide");
      var query = url.searchParams.toString();
      var next = url.pathname + (query ? "?" + query : "") + url.hash;
      window.history.replaceState({}, "", next);
    } catch (err) {
      // Ignore URL parsing errors
    }
  }

  function getRowHighlightClass(payment, highlightFilter) {
    if (highlightFilter !== "card") return "";
    if (String((payment && payment.methodType) || "") !== "card") return "";
    return "relative z-[210]";
  }

  function getGuideCardRows() {
    var table = document.getElementById(TABLE_ID);
    if (!table) return [];
    return Array.prototype.slice.call(
      table.querySelectorAll('tr[data-row][data-method-type="card"]'),
    );
  }

  function getFirstVisibleGuideCardRow() {
    var rows = getGuideCardRows();
    for (var i = 0; i < rows.length; i += 1) {
      var row = rows[i];
      if (!row || row.offsetParent === null) continue;
      var rect = row.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (rect.bottom <= 0 || rect.top >= window.innerHeight) continue;
      return row;
    }
    return null;
  }

  function isVisibleGuideTarget(el) {
    if (!el) return false;
    var row = el.closest("tr[data-row]");
    var target = row || el;
    if (!target || target.offsetParent === null) return false;
    var rect = target.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return false;
    // Must be in current viewport; otherwise positioning clamps to bottom.
    if (rect.bottom <= 0 || rect.top >= window.innerHeight) return false;
    return true;
  }

  function pickFirstVisibleTarget(nodeList) {
    var items = Array.prototype.slice.call(nodeList || []);
    for (var i = 0; i < items.length; i += 1) {
      if (isVisibleGuideTarget(items[i])) return items[i];
    }
    return null;
  }

  function getFirstGuideTargetButton() {
    var table = document.getElementById(TABLE_ID);
    if (!table) return null;
    var firstRow = getFirstVisibleGuideCardRow();
    var firstTarget = firstRow
      ? pickFirstVisibleTarget(
          firstRow.querySelectorAll('[data-action-menu-trigger="true"]'),
        )
      : null;
    if (!firstTarget) {
      firstTarget = pickFirstVisibleTarget(
        table.querySelectorAll(
          'tr[data-row] [data-action-menu-trigger="true"]',
        ),
      );
    }
    return firstTarget || null;
  }

  function getGuideTargetButton() {
    var selectedInvoice = String(actionGuideState.selectedInvoice || "");
    if (selectedInvoice) {
      var table = document.getElementById(TABLE_ID);
      if (table) {
        var selectedTargets = Array.prototype.slice.call(
          table.querySelectorAll(
            'tr[data-row] [data-action-menu-trigger="true"]',
          ),
        );
        for (var i = 0; i < selectedTargets.length; i += 1) {
          var target = selectedTargets[i];
          var row = target && target.closest("tr[data-row]");
          if (!row) continue;
          if (
            String(row.getAttribute("data-invoice") || "") !== selectedInvoice
          )
            continue;
          if (isVisibleGuideTarget(target)) return target;
        }
      }
    }
    return getFirstGuideTargetButton();
  }

  function getFirstGuideTargetButtonRect() {
    var guideTarget = getGuideTargetButton();
    if (guideTarget) {
      var rect = guideTarget.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) return rect;
    }
    return null;
  }

  function getGuideViewDetailsRect() {
    var selectedInvoice = String(actionGuideState.selectedInvoice || "");
    var links = Array.prototype.slice.call(
      document.querySelectorAll("el-menu a, [popover] a"),
    );
    for (var i = 0; i < links.length; i += 1) {
      var link = links[i];
      if (
        !link ||
        String(link.textContent || "")
          .trim()
          .toLowerCase() !== "view details"
      )
        continue;
      var invoice = String(
        link.getAttribute("data-view-details-invoice") || "",
      );
      var rect = link.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) continue;
      if (rect.bottom <= 0 || rect.top >= window.innerHeight) continue;
      if (selectedInvoice && invoice && invoice !== selectedInvoice) continue;
      return rect;
    }
    return null;
  }

  function getGuideCardDetailsHighlightEl() {
    var dialog = document.getElementById("gp-card-details-dialog");
    if (!dialog || !dialog.open) return null;
    return document.getElementById("gp-card-copy-details-section");
  }

  function clearGuideCardDetailsHighlight() {
    var section = document.getElementById("gp-card-copy-details-section");
    if (section) {
      section.classList.remove(
        "ring-2",
        "ring-blue-500",
        "ring-offset-2",
        "ring-offset-white",
        "dark:ring-offset-gray-900",
      );
    }
    actionGuideState.modalHighlightEl = null;
  }

  function getGuideCardDetailsRect() {
    var section = getGuideCardDetailsHighlightEl();
    if (!section) return null;
    var rect = section.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    if (rect.bottom <= 0 || rect.top >= window.innerHeight) return null;
    return rect;
  }

  function ensureGuideTooltipHostForCurrentStep() {
    if (!actionGuideState.tooltipEl) return;
    var host = document.body;
    if (actionGuideState.step === 3) {
      var dialog = document.getElementById("gp-card-details-dialog");
      var panel = dialog ? dialog.querySelector("el-dialog-panel") : null;
      if (dialog && dialog.open && panel) {
        host = panel;
        // Keep tooltip visible outside panel bounds while still counting as "inside modal".
        panel.classList.remove("overflow-hidden");
        panel.setAttribute("data-guide-tooltip-open", "true");
      }
    } else {
      var openDialog = document.getElementById("gp-card-details-dialog");
      var openPanel = openDialog
        ? openDialog.querySelector(
            'el-dialog-panel[data-guide-tooltip-open="true"]',
          )
        : null;
      if (openPanel) {
        openPanel.classList.add("overflow-hidden");
        openPanel.removeAttribute("data-guide-tooltip-open");
      }
    }
    if (actionGuideState.tooltipEl.parentNode !== host) {
      // Avoid one-frame flash at stale coordinates when host changes (step 2 -> step 3).
      actionGuideState.tooltipEl.style.display = "none";
      actionGuideState.tooltipEl.style.opacity = "0";
      host.appendChild(actionGuideState.tooltipEl);
    }
  }

  function setGuideModalHighlightActive(active) {
    var target = getGuideCardDetailsHighlightEl();
    if (
      actionGuideState.modalHighlightEl &&
      actionGuideState.modalHighlightEl !== target
    ) {
      clearGuideCardDetailsHighlight();
    }
    if (!active || !target) {
      if (!active) clearGuideCardDetailsHighlight();
      return;
    }
    target.classList.add(
      "ring-2",
      "ring-blue-500",
      "ring-offset-2",
      "ring-offset-white",
      "dark:ring-offset-gray-900",
    );
    actionGuideState.modalHighlightEl = target;
  }

  function openGuideMenuForTargetButton(button) {
    if (!button) return;
    var dropdown = button.closest("el-dropdown");
    var menu = dropdown
      ? dropdown.querySelector("el-menu[popover], [popover]")
      : null;
    if (
      menu &&
      typeof menu.matches === "function" &&
      menu.matches(":popover-open")
    )
      return;
    if (menu && typeof menu.showPopover === "function") {
      try {
        menu.showPopover();
        return;
      } catch (err) {
        // Fall through to click toggle if popover API call fails.
      }
    }
    button.click();
  }

  function setGuideSelectedInvoice(invoice) {
    actionGuideState.selectedInvoice = String(invoice || "");
  }

  function getEntryFromActionTrigger(button) {
    if (!button) return null;
    var row = button.closest("tr[data-row]");
    if (!row) return null;
    var invoice = row.getAttribute("data-invoice") || "";
    return invoice ? findEntryByInvoice(invoice) : null;
  }

  function getGuideSelectedEntry() {
    var selected = findEntryByInvoice(actionGuideState.selectedInvoice);
    if (selected) return selected;
    var firstGuideRow = getFirstVisibleGuideCardRow();
    if (!firstGuideRow) return null;
    return findEntryByInvoice(firstGuideRow.getAttribute("data-invoice") || "");
  }

  function openCardDetailsModalForEntry(entry) {
    if (!entry) return;
    if (entry.methodType !== "card") return;
    if (!(actionGuideState.active && actionGuideState.step === 3)) {
      clearGuideCardDetailsHighlight();
    }
    var howContent = document.getElementById("gp-card-how-content");
    var howToggle = document.getElementById("gp-card-how-toggle");
    if (howContent) {
      howContent.classList.remove("hidden");
      howContent.classList.add("flex");
    }
    if (howToggle) {
      var howIcon = howToggle.querySelector("[data-collapse-icon]");
      if (howIcon) howIcon.classList.add("rotate-180");
    }
    _activeGetPaidEntry = entry;
    populateGetPaidCardModal(entry);
    var dialog = document.getElementById("gp-card-details-dialog");
    if (dialog && typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    }
  }

  function openGuideSelectedEntryCardDetailsModal() {
    var entry = getGuideSelectedEntry();
    if (!entry) return false;
    openCardDetailsModalForEntry(entry);
    return true;
  }

  function setGuideTooltipContent(step) {
    if (!actionGuideState.tooltipEl) return;
    actionGuideState.step = step;
    ensureGuideTooltipHostForCurrentStep();
    if (step === 3) {
      // Demo instance: the payment is processed by Mark as paid (MID / TID),
      // so Done only closes the guide instead of jumping to the deposit.
      var demoInstance = Boolean(
        window.SXDemoCase &&
          typeof window.SXDemoCase.isPortalInstance === "function" &&
          window.SXDemoCase.isPortalInstance(),
      );
      actionGuideState.tooltipEl.innerHTML =
        '<div class="relative rounded-lg border border-gray-300 bg-gray-50 p-4 shadow-sm dark:border-white/10 dark:bg-gray-800">' +
        '<span class="pointer-events-none absolute top-1/2 -right-1 h-2.5 w-2.5 -translate-y-1/2 rotate-45 border-t border-r border-gray-300 bg-gray-50 dark:border-white/10 dark:bg-gray-800"></span>' +
        '<div class="flex items-start justify-between gap-4">' +
        '<div class="min-w-0">' +
        '<p class="text-sm font-semibold leading-5 text-gray-900 dark:text-gray-100">Use This Card in Your Terminal</p>' +
        '<p class="mt-1 text-sm font-normal leading-5 text-gray-600 dark:text-gray-300">Take these card details and run the payment through your terminal like a regular card charge.' +
        (demoInstance
          ? ' Then use <span class="font-medium text-gray-900 dark:text-gray-100">Mark as Paid</span> on this payment.'
          : "") +
        "</p>" +
        "</div>" +
        "</div>" +
        '<div class="mt-4 flex items-center justify-end gap-2">' +
        '<button type="button" data-guide-tooltip-done class="rounded bg-blue-600 px-2 py-1 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">Done</button>' +
        "</div>" +
        "</div>";
      var doneBtn = actionGuideState.tooltipEl.querySelector(
        "[data-guide-tooltip-done]",
      );
      if (doneBtn) {
        doneBtn.addEventListener(
          "pointerdown",
          function (event) {
            event.preventDefault();
            event.stopPropagation();
            if (typeof event.stopImmediatePropagation === "function")
              event.stopImmediatePropagation();
          },
          true,
        );
        doneBtn.addEventListener("click", function (event) {
          event.preventDefault();
          event.stopPropagation();
          if (typeof event.stopImmediatePropagation === "function")
            event.stopImmediatePropagation();
          if (
            !demoInstance &&
            window.STPState &&
            typeof window.STPState.setStpStep === "function"
          ) {
            window.STPState.setStpStep("bank_verification_required");
          }
          closeActionColumnGuide({ keepCardDetailsModalOpen: true });
        });
      }
      return;
    }

    if (step === 2) {
      actionGuideState.tooltipEl.innerHTML =
        '<div class="relative rounded-lg border border-gray-300 bg-gray-50 p-4 shadow-sm dark:border-white/10 dark:bg-gray-800">' +
        '<span class="pointer-events-none absolute top-1/2 -right-1 h-2.5 w-2.5 -translate-y-1/2 rotate-45 border-t border-r border-gray-300 bg-gray-50 dark:border-white/10 dark:bg-gray-800"></span>' +
        '<div class="flex items-start justify-between gap-4">' +
        '<div class="min-w-0">' +
        '<p class="text-sm font-semibold leading-5 text-gray-900 dark:text-gray-100">Reveal Card Details</p>' +
        '<p class="mt-1 text-sm font-normal leading-5 text-gray-600 dark:text-gray-300">Open <span class="font-medium text-gray-900 dark:text-gray-100">View Details</span> to verify this payment card information and continue setup.</p>' +
        "</div>" +
        "</div>" +
        '<div class="mt-4 flex items-center justify-end gap-2">' +
        '<button type="button" data-guide-tooltip-skip class="inline-flex items-center rounded-md px-2 py-1 text-sm font-semibold text-gray-700 hover:bg-gray-900/10 dark:text-gray-300 dark:hover:bg-gray-900/10">Skip for Now</button>' +
        '<button type="button" data-guide-tooltip-next class="rounded bg-blue-600 px-2 py-1 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">Next</button>' +
        "</div>" +
        "</div>";
      var skipBtnStep2 = actionGuideState.tooltipEl.querySelector(
        "[data-guide-tooltip-skip]",
      );
      var nextBtnStep2 = actionGuideState.tooltipEl.querySelector(
        "[data-guide-tooltip-next]",
      );
      if (skipBtnStep2)
        skipBtnStep2.addEventListener("click", closeActionColumnGuide);
      if (nextBtnStep2)
        nextBtnStep2.addEventListener("click", function () {
          goToGuideStep3();
        });
      return;
    }

    actionGuideState.tooltipEl.innerHTML =
      '<div class="relative rounded-lg border border-gray-300 bg-gray-50 p-4 shadow-sm dark:border-white/10 dark:bg-gray-800">' +
      '<span class="pointer-events-none absolute top-1/2 -right-1 h-2.5 w-2.5 -translate-y-1/2 rotate-45 border-t border-r border-gray-300 bg-gray-50 dark:border-white/10 dark:bg-gray-800"></span>' +
      '<div class="flex items-start justify-between gap-4">' +
      '<div class="min-w-0">' +
      '<p class="text-sm font-semibold leading-5 text-gray-900 dark:text-gray-100">Choose Any of These Payments</p>' +
      '<p class="mt-1 text-sm font-normal leading-5 text-gray-600 dark:text-gray-300">Start with any highlighted card payment to connect your terminal and begin the setup flow.</p>' +
      "</div>" +
      "</div>" +
      '<div class="mt-4 flex items-center justify-end gap-2">' +
      '<button type="button" data-guide-tooltip-skip class="inline-flex items-center rounded-md px-2 py-1 text-sm font-semibold text-gray-700 hover:bg-gray-900/10 dark:text-gray-300 dark:hover:bg-gray-900/10">Skip for Now</button>' +
      '<button type="button" data-guide-tooltip-next class="rounded bg-blue-600 px-2 py-1 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">Next</button>' +
      "</div>" +
      "</div>";

    var skipBtn = actionGuideState.tooltipEl.querySelector(
      "[data-guide-tooltip-skip]",
    );
    var nextBtn = actionGuideState.tooltipEl.querySelector(
      "[data-guide-tooltip-next]",
    );
    if (skipBtn) skipBtn.addEventListener("click", closeActionColumnGuide);
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        goToGuideStep2(true);
      });
    }
  }

  function goToGuideStep2(forceOpenMenu) {
    if (!actionGuideState.active) return;
    if (actionGuideState.step === 2 && getGuideViewDetailsRect()) {
      syncActionColumnGuide();
      return;
    }
    if (forceOpenMenu) {
      var guideTarget = getGuideTargetButton();
      var guideTargetEntry = getEntryFromActionTrigger(guideTarget);
      if (guideTargetEntry) setGuideSelectedInvoice(guideTargetEntry.invoice);
      if (!guideTargetEntry) {
        var fallbackRow = getFirstVisibleGuideCardRow();
        if (fallbackRow)
          setGuideSelectedInvoice(
            fallbackRow.getAttribute("data-invoice") || "",
          );
      }
      if (guideTarget && !getGuideViewDetailsRect())
        openGuideMenuForTargetButton(guideTarget);
    }
    var attempts = 0;
    function tryAdvance() {
      if (!actionGuideState.active) return;
      var rect = getGuideViewDetailsRect();
      if (rect) {
        var reducedMotion =
          window.matchMedia &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reducedMotion || !actionGuideState.tooltipEl) {
          setGuideTooltipContent(2);
          syncActionColumnGuide();
          if (actionGuideState.tooltipEl) {
            actionGuideState.tooltipEl.style.opacity = "1";
            actionGuideState.tooltipEl.style.transform = "translateX(0)";
          }
          return;
        }
        actionGuideState.tooltipEl.style.opacity = "0";
        actionGuideState.tooltipEl.style.transform = "translateX(-10px)";
        if (actionGuideState.stepTransitionTimer)
          clearTimeout(actionGuideState.stepTransitionTimer);
        actionGuideState.stepTransitionTimer = window.setTimeout(function () {
          setGuideTooltipContent(2);
          syncActionColumnGuide();
          if (actionGuideState.tooltipEl && actionGuideState.active) {
            actionGuideState.tooltipEl.style.opacity = "1";
            actionGuideState.tooltipEl.style.transform = "translateX(0)";
          }
        }, 160);
        return;
      }
      attempts += 1;
      if (attempts <= 30) {
        if (attempts === 10 && forceOpenMenu) {
          var retryTarget = getGuideTargetButton();
          if (retryTarget && !getGuideViewDetailsRect())
            openGuideMenuForTargetButton(retryTarget);
        }
        window.requestAnimationFrame(tryAdvance);
        return;
      }
      syncActionColumnGuide();
    }
    tryAdvance();
  }

  function goToGuideStep3() {
    if (!actionGuideState.active) return;
    if (actionGuideState.step === 3 && getGuideCardDetailsRect()) {
      syncActionColumnGuide();
      return;
    }
    actionGuideState.step3Transitioning = true;
    if (actionGuideState.tooltipEl) {
      actionGuideState.tooltipEl.style.display = "none";
      actionGuideState.tooltipEl.style.visibility = "hidden";
      actionGuideState.tooltipEl.style.opacity = "0";
    }
    var opened = openGuideSelectedEntryCardDetailsModal();
    if (!opened) {
      actionGuideState.step3Transitioning = false;
      syncActionColumnGuide();
      return;
    }
    var attempts = 0;
    function tryAdvance() {
      if (!actionGuideState.active) return;
      var rect = getGuideCardDetailsRect();
      if (rect) {
        var reducedMotion =
          window.matchMedia &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (reducedMotion || !actionGuideState.tooltipEl) {
          setGuideTooltipContent(3);
          syncActionColumnGuide();
          actionGuideState.step3Transitioning = false;
          syncActionColumnGuide();
          if (actionGuideState.tooltipEl) {
            actionGuideState.tooltipEl.style.opacity = "1";
            actionGuideState.tooltipEl.style.transform = "translateX(0)";
          }
          return;
        }
        actionGuideState.tooltipEl.style.opacity = "0";
        actionGuideState.tooltipEl.style.transform = "translateX(-10px)";
        if (actionGuideState.stepTransitionTimer)
          clearTimeout(actionGuideState.stepTransitionTimer);
        actionGuideState.stepTransitionTimer = window.setTimeout(function () {
          setGuideTooltipContent(3);
          actionGuideState.step3Transitioning = false;
          syncActionColumnGuide();
          syncActionColumnGuide();
          if (actionGuideState.tooltipEl && actionGuideState.active) {
            actionGuideState.tooltipEl.style.opacity = "1";
            actionGuideState.tooltipEl.style.transform = "translateX(0)";
          }
        }, 160);
        return;
      }
      attempts += 1;
      if (attempts <= 30) {
        window.requestAnimationFrame(tryAdvance);
      } else {
        actionGuideState.step3Transitioning = false;
        syncActionColumnGuide();
      }
    }
    tryAdvance();
  }

  function positionGuideTooltip() {
    if (!actionGuideState.tooltipEl) return;
    if (actionGuideState.step3Transitioning) {
      actionGuideState.tooltipEl.style.display = "none";
      actionGuideState.tooltipEl.style.visibility = "hidden";
      return;
    }
    ensureGuideTooltipHostForCurrentStep();
    var rect = null;
    if (actionGuideState.step === 3) rect = getGuideCardDetailsRect();
    else if (actionGuideState.step === 2) rect = getGuideViewDetailsRect();
    else rect = getFirstGuideTargetButtonRect();
    if (!rect) {
      actionGuideState.tooltipEl.style.display = "none";
      actionGuideState.tooltipEl.style.visibility = "hidden";
      return;
    }

    // Park offscreen before measuring to avoid a one-frame flash at stale coordinates.
    actionGuideState.tooltipEl.style.left = "-9999px";
    actionGuideState.tooltipEl.style.top = "-9999px";
    actionGuideState.tooltipEl.style.display = "inline-flex";
    actionGuideState.tooltipEl.style.visibility = "hidden";
    var gap = 16;
    var tooltipRect = actionGuideState.tooltipEl.getBoundingClientRect();
    var hostPanel =
      actionGuideState.step === 3
        ? actionGuideState.tooltipEl.closest("el-dialog-panel")
        : null;
    if (hostPanel) {
      actionGuideState.tooltipEl.style.position = "absolute";
      var panelRect = hostPanel.getBoundingClientRect();
      var leftInPanel = rect.left - panelRect.left - tooltipRect.width - gap;
      var topInPanel =
        rect.top - panelRect.top + rect.height / 2 - tooltipRect.height / 2;
      actionGuideState.tooltipEl.style.left = leftInPanel + "px";
      actionGuideState.tooltipEl.style.top = topInPanel + "px";
      actionGuideState.tooltipEl.style.visibility = "visible";
      return;
    }
    actionGuideState.tooltipEl.style.position = "fixed";
    var left = rect.left - tooltipRect.width - gap;
    var top = rect.top + rect.height / 2 - tooltipRect.height / 2;
    var maxLeft = window.innerWidth - tooltipRect.width - 16;
    var maxTop = window.innerHeight - tooltipRect.height - 16;
    if (left < 16 || left > maxLeft || top < 16 || top > maxTop) {
      actionGuideState.tooltipEl.style.display = "none";
      actionGuideState.tooltipEl.style.visibility = "hidden";
      return;
    }
    actionGuideState.tooltipEl.style.left = left + "px";
    actionGuideState.tooltipEl.style.top = top + "px";
    actionGuideState.tooltipEl.style.visibility = "visible";
  }

  function getGuideTransitionDuration() {
    if (
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return 0;
    return 300;
  }

  function buildGuideSpotlightBoxes() {
    if (!actionGuideState.spotlightLayerEl) return;
    if (actionGuideState.step === 3) {
      actionGuideState.spotlightLayerEl.innerHTML = "";
      setGuideModalHighlightActive(true);
      return;
    }
    setGuideModalHighlightActive(false);
    var rows = getGuideCardRows();
    actionGuideState.spotlightLayerEl.innerHTML = "";
    rows.forEach(function (row) {
      var rect = row.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      var box = document.createElement("div");
      box.className = "pointer-events-none fixed rounded-xl";
      box.style.left = Math.max(8, rect.left - 2) + "px";
      box.style.top = Math.max(8, rect.top - 2) + "px";
      box.style.width = Math.max(0, rect.width + 4) + "px";
      box.style.height = Math.max(0, rect.height + 4) + "px";
      actionGuideState.spotlightLayerEl.appendChild(box);
    });
  }

  function syncActionColumnGuide() {
    if (!actionGuideState.active) return;
    buildGuideSpotlightBoxes();
    positionGuideTooltip();
  }

  function closeActionColumnGuide(options) {
    var keepCardDetailsModalOpen = !!(
      options && options.keepCardDetailsModalOpen
    );
    var cardDetailsDialog = keepCardDetailsModalOpen
      ? document.getElementById("gp-card-details-dialog")
      : null;
    if (actionGuideState.openTimer) {
      clearTimeout(actionGuideState.openTimer);
      actionGuideState.openTimer = null;
    }
    if (!actionGuideState.active && !actionGuideState.highlightFilter) return;
    actionGuideState.active = false;

    if (actionGuideState.onEsc) {
      window.removeEventListener("keydown", actionGuideState.onEsc);
      actionGuideState.onEsc = null;
    }
    if (actionGuideState.onViewportChange) {
      window.removeEventListener("resize", actionGuideState.onViewportChange);
      window.removeEventListener(
        "scroll",
        actionGuideState.onViewportChange,
        true,
      );
      actionGuideState.onViewportChange = null;
    }
    if (actionGuideState.onDocumentPointerDown) {
      document.removeEventListener(
        "pointerdown",
        actionGuideState.onDocumentPointerDown,
        true,
      );
      actionGuideState.onDocumentPointerDown = null;
    }
    if (actionGuideState.stepTransitionTimer) {
      clearTimeout(actionGuideState.stepTransitionTimer);
      actionGuideState.stepTransitionTimer = null;
    }
    actionGuideState.step3Transitioning = false;
    setGuideModalHighlightActive(false);
    var guideDialog = document.getElementById("gp-card-details-dialog");
    var guidePanel = guideDialog
      ? guideDialog.querySelector(
          'el-dialog-panel[data-guide-tooltip-open="true"]',
        )
      : null;
    if (guidePanel) {
      guidePanel.classList.add("overflow-hidden");
      guidePanel.removeAttribute("data-guide-tooltip-open");
    }

    var backdropToRemove = actionGuideState.backdropEl;
    var closeBtnToRemove = actionGuideState.closeBtnEl;
    var spotlightToRemove = actionGuideState.spotlightLayerEl;
    var tooltipToRemove = actionGuideState.tooltipEl;

    if (backdropToRemove) {
      backdropToRemove.style.pointerEvents = "none";
      backdropToRemove.style.opacity = "0";
    }
    if (closeBtnToRemove) {
      closeBtnToRemove.style.pointerEvents = "none";
      closeBtnToRemove.style.opacity = "0";
    }
    if (spotlightToRemove) {
      spotlightToRemove.style.pointerEvents = "none";
      spotlightToRemove.style.opacity = "0";
    }
    if (tooltipToRemove) {
      tooltipToRemove.style.pointerEvents = "none";
      tooltipToRemove.style.opacity = "0";
    }

    actionGuideState.backdropEl = null;
    actionGuideState.closeBtnEl = null;
    actionGuideState.spotlightLayerEl = null;
    actionGuideState.tooltipEl = null;
    actionGuideState.modalHighlightEl = null;

    var cleanup = function () {
      if (backdropToRemove && backdropToRemove.parentNode)
        backdropToRemove.parentNode.removeChild(backdropToRemove);
      if (closeBtnToRemove && closeBtnToRemove.parentNode)
        closeBtnToRemove.parentNode.removeChild(closeBtnToRemove);
      if (spotlightToRemove && spotlightToRemove.parentNode)
        spotlightToRemove.parentNode.removeChild(spotlightToRemove);
      if (tooltipToRemove && tooltipToRemove.parentNode)
        tooltipToRemove.parentNode.removeChild(tooltipToRemove);
      actionGuideState.highlightFilter = "";
      actionGuideState.selectedInvoice = "";
      renderCurrentPage();
      if (
        keepCardDetailsModalOpen &&
        cardDetailsDialog &&
        !cardDetailsDialog.open &&
        typeof cardDetailsDialog.showModal === "function"
      ) {
        cardDetailsDialog.showModal();
      }
    };

    var duration = getGuideTransitionDuration();
    if (duration <= 0) {
      cleanup();
      return;
    }
    window.setTimeout(cleanup, duration);
  }

  function openActionColumnGuide() {
    if (actionGuideState.active) return;
    actionGuideState.active = true;
    actionGuideState.highlightFilter = "card";
    renderCurrentPage();

    actionGuideState.onEsc = function (event) {
      if (event.key === "Escape") closeActionColumnGuide();
    };
    window.addEventListener("keydown", actionGuideState.onEsc);

    var backdrop = document.createElement("button");
    backdrop.type = "button";
    backdrop.setAttribute("aria-label", "Close payments guide");
    backdrop.setAttribute("data-guide-overlay", "true");
    backdrop.className =
      "fixed inset-0 z-[200] bg-gray-900/75 transition-opacity duration-300 ease-out motion-reduce:transition-none";
    backdrop.style.opacity = "0";
    backdrop.addEventListener("click", closeActionColumnGuide);
    document.body.appendChild(backdrop);
    actionGuideState.backdropEl = backdrop;

    actionGuideState.closeBtnEl = null;

    var spotlightLayer = document.createElement("div");
    spotlightLayer.className =
      "fixed inset-0 z-[215] pointer-events-none transition-opacity duration-300 ease-out motion-reduce:transition-none";
    spotlightLayer.style.opacity = "0";
    document.body.appendChild(spotlightLayer);
    actionGuideState.spotlightLayerEl = spotlightLayer;

    var tooltip = document.createElement("div");
    tooltip.className =
      "fixed z-[230] w-[413px] max-w-[calc(100vw-32px)] transition-[opacity,transform] duration-400 ease-out motion-reduce:transition-none";
    tooltip.setAttribute("data-guide-tooltip-host", "true");
    tooltip.style.opacity = "0";
    tooltip.style.transform = "translateX(-10px)";
    document.body.appendChild(tooltip);
    actionGuideState.tooltipEl = tooltip;
    setGuideTooltipContent(1);

    actionGuideState.onDocumentPointerDown = function (event) {
      if (!actionGuideState.active) return;
      var tooltipEl = actionGuideState.tooltipEl;
      if (tooltipEl && tooltipEl.contains(event.target)) return;
      if (actionGuideState.step === 3) {
        var cardDialog = document.getElementById("gp-card-details-dialog");
        if (cardDialog && cardDialog.open && cardDialog.contains(event.target))
          return;
      }
      var actionTrigger = event.target.closest(
        '[data-action-menu-trigger="true"]',
      );
      if (actionTrigger && actionGuideState.step === 1) {
        var actionEntry = getEntryFromActionTrigger(actionTrigger);
        if (actionEntry) setGuideSelectedInvoice(actionEntry.invoice);
        window.setTimeout(function () {
          goToGuideStep2(false);
        }, 0);
        return;
      }
      var viewDetailsLink = event.target.closest("[data-view-details-invoice]");
      if (viewDetailsLink && actionGuideState.step === 2) return;
      closeActionColumnGuide();
    };
    document.addEventListener(
      "pointerdown",
      actionGuideState.onDocumentPointerDown,
      true,
    );

    actionGuideState.onViewportChange = function () {
      syncActionColumnGuide();
    };
    window.addEventListener("resize", actionGuideState.onViewportChange);
    window.addEventListener("scroll", actionGuideState.onViewportChange, true);
    syncActionColumnGuide();

    window.requestAnimationFrame(function () {
      if (actionGuideState.backdropEl)
        actionGuideState.backdropEl.style.opacity = "1";
      if (actionGuideState.spotlightLayerEl)
        actionGuideState.spotlightLayerEl.style.opacity = "1";
      var reducedMotion =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (actionGuideState.tooltipEl) {
        if (reducedMotion) {
          actionGuideState.tooltipEl.style.opacity = "1";
          actionGuideState.tooltipEl.style.transform = "translateX(0)";
        } else {
          actionGuideState.tooltipEl.style.transitionDuration = "400ms";
          actionGuideState.tooltipEl.style.transitionTimingFunction =
            "ease-out";
          window.setTimeout(function () {
            if (!actionGuideState.tooltipEl || !actionGuideState.active) return;
            actionGuideState.tooltipEl.style.opacity = "1";
            actionGuideState.tooltipEl.style.transform = "translateX(0)";
          }, 500);
        }
      }
      window.setTimeout(function () {
        syncActionColumnGuide();
      }, 50);
      window.setTimeout(function () {
        syncActionColumnGuide();
      }, 280);
    });
  }

  function startActionColumnGuide() {
    var firstTarget = getFirstGuideTargetButton();
    var firstRow = getFirstVisibleGuideCardRow();
    var table = document.getElementById(TABLE_ID);
    var scrollTarget = firstTarget || firstRow || table;
    if (scrollTarget && typeof scrollTarget.scrollIntoView === "function") {
      // Use instant scroll to avoid race where tooltip computes before smooth scroll finishes.
      scrollTarget.scrollIntoView({
        behavior: "auto",
        block: "center",
        inline: "nearest",
      });
    }
    actionGuideState.openTimer = window.setTimeout(function () {
      actionGuideState.openTimer = null;
      openActionColumnGuide();
      window.setTimeout(syncActionColumnGuide, 120);
    }, 50);
  }

  // ── Data fetching ──

  function getJsonPathCandidates() {
    if (PAGE_CONFIG.dataset) {
      var file = PAGE_CONFIG.dataset + ".json";
      return [
        "../../../src/data/" + file,
        "/src/data/" + file,
        "./src/data/" + file,
      ];
    }
    var candidates = JSON_PATH_FALLBACKS.slice();
    if (document.currentScript && document.currentScript.src) {
      try {
        candidates.unshift(
          new URL(
            "../data/exchanges.json",
            document.currentScript.src,
          ).toString(),
        );
      } catch (err) {
        // Ignore URL parse errors
      }
    }
    return Array.from(new Set(candidates));
  }

  function fetchJsonFromPath(path) {
    // Single implementation lives in data-source.js.
    return window.DataSource.load(path);
  }

  function getCheckAddressPathCandidates() {
    var candidates = CHECK_ADDRESSES_PATH_FALLBACKS.slice();
    if (document.currentScript && document.currentScript.src) {
      try {
        candidates.unshift(
          new URL(
            "../data/check-addresses.json",
            document.currentScript.src,
          ).toString(),
        );
      } catch (err) {
        // Ignore URL parse errors
      }
    }
    return Array.from(new Set(candidates));
  }

  function getBankAccountPathCandidates() {
    var candidates = BANK_ACCOUNTS_PATH_FALLBACKS.slice();
    if (document.currentScript && document.currentScript.src) {
      try {
        candidates.unshift(
          new URL(
            "../data/bank-accounts.json",
            document.currentScript.src,
          ).toString(),
        );
      } catch (err) {
        // Ignore URL parse errors
      }
    }
    return Array.from(new Set(candidates));
  }

  function getPaymentPreferencesDataPathCandidates() {
    var candidates = PAYMENT_PREFERENCES_DATA_PATH_FALLBACKS.slice();
    if (document.currentScript && document.currentScript.src) {
      try {
        candidates.unshift(
          new URL(
            "../data/payment-preferences-data.json",
            document.currentScript.src,
          ).toString(),
        );
      } catch (err) {
        // Ignore URL parse errors
      }
    }
    return Array.from(new Set(candidates));
  }

  function getCustomerPathCandidates() {
    var candidates = CUSTOMERS_PATH_FALLBACKS.slice();
    if (document.currentScript && document.currentScript.src) {
      try {
        candidates.unshift(
          new URL(
            "../data/customers.json",
            document.currentScript.src,
          ).toString(),
        );
      } catch (err) {
        // Ignore URL parse errors
      }
    }
    return Array.from(new Set(candidates));
  }

  function normalizeCustomer(customer) {
    if (!customer || typeof customer !== "object") return null;
    var id = typeof customer.id === "string" ? customer.id.trim() : "";
    var name = typeof customer.name === "string" ? customer.name.trim() : "";
    var vendorEntries = Array.isArray(customer.vendorEntries)
      ? customer.vendorEntries
          .map(function (v) {
            return String(v || "").trim();
          })
          .filter(Boolean)
      : [];
    var address =
      typeof customer.address === "string" ? customer.address.trim() : "";
    if (!id || !name) return null;
    return {
      id: id,
      name: name,
      vendorEntries: vendorEntries,
      address: address,
    };
  }

  function fetchCustomersData() {
    var paths = getCustomerPathCandidates();
    var index = 0;

    function tryNextPath() {
      if (index >= paths.length) {
        throw new Error("Failed to load customers from all candidate paths");
      }
      var path = paths[index++];
      return fetchJsonFromPath(path).catch(function () {
        return tryNextPath();
      });
    }

    return tryNextPath().then(function (payload) {
      if (!Array.isArray(payload)) return [];
      return payload.map(normalizeCustomer).filter(function (customer) {
        return customer !== null;
      });
    });
  }

  function normalizeCheckAddress(address) {
    if (!address || typeof address !== "object") return null;
    var id = typeof address.id === "string" ? address.id.trim() : "";
    var displayName =
      typeof address.displayName === "string" ? address.displayName.trim() : "";
    var name = typeof address.name === "string" ? address.name.trim() : "";
    var fullAddress =
      typeof address.address === "string" ? address.address.trim() : "";
    var cityState =
      typeof address.cityState === "string" ? address.cityState.trim() : "";
    var summary =
      typeof address.summary === "string" ? address.summary.trim() : "";
    if (!id || !displayName || !name || !fullAddress) return null;
    if (!cityState) {
      var lines = fullAddress
        .split("\n")
        .map(function (line) {
          return line.trim();
        })
        .filter(Boolean);
      cityState = lines.length > 1 ? lines[lines.length - 2] : lines[0] || "";
    }
    if (!summary) {
      var summaryLines = fullAddress
        .split("\n")
        .map(function (line) {
          return line.trim();
        })
        .filter(Boolean);
      summary = summaryLines.slice(0, 3).join(", ");
    }
    if (!cityState) return null;
    return {
      id: id,
      displayName: displayName,
      name: name,
      address: fullAddress,
      cityState: cityState,
      summary: summary,
    };
  }

  function fetchCheckAddressesData() {
    var paths = getCheckAddressPathCandidates();
    var index = 0;

    function tryNextPath() {
      if (index >= paths.length) {
        throw new Error(
          "Failed to load check addresses from all candidate paths",
        );
      }
      var path = paths[index++];
      return fetchJsonFromPath(path).catch(function () {
        return tryNextPath();
      });
    }

    return tryNextPath().then(function (payload) {
      if (!Array.isArray(payload)) return [];
      return payload.map(normalizeCheckAddress).filter(function (address) {
        return address !== null;
      });
    });
  }

  function normalizeBankAccount(account) {
    if (!account || typeof account !== "object") return null;
    var id = typeof account.id === "string" ? account.id.trim() : "";
    if (!id) return null;
    var displayName =
      typeof account.displayName === "string" ? account.displayName.trim() : "";
    var bankName =
      typeof account.bankName === "string" ? account.bankName.trim() : "";
    var name = typeof account.name === "string" ? account.name.trim() : "";
    var accountNumber =
      typeof account.accountNumber === "string"
        ? account.accountNumber.trim()
        : "";
    var maskedAccount =
      typeof account.maskedAccount === "string"
        ? account.maskedAccount.trim()
        : "";
    var routingNumber =
      typeof account.routingNumber === "string"
        ? account.routingNumber.trim()
        : "";
    var maskedRouting =
      typeof account.maskedRouting === "string"
        ? account.maskedRouting.trim()
        : "";
    var address =
      typeof account.address === "string" ? account.address.trim() : "";
    var last4 = typeof account.last4 === "string" ? account.last4.trim() : "";
    if (!last4) {
      var digits = accountNumber.replace(/\D/g, "");
      if (digits.length >= 4) last4 = digits.slice(-4);
    }
    if (!displayName) {
      if (bankName) displayName = bankName + " Account";
      else if (name) displayName = name;
      else displayName = "Bank Account";
    }
    return {
      id: id,
      displayName: displayName,
      name: name || displayName,
      bankName: bankName || displayName.replace(/\s+Account$/i, ""),
      accountNumber: accountNumber,
      maskedAccount: maskedAccount || (last4 ? "••••" + last4 : ""),
      routingNumber: routingNumber,
      maskedRouting: maskedRouting,
      address: address,
      last4: last4,
    };
  }

  function fetchBankAccountsData() {
    var paths = getBankAccountPathCandidates();
    var index = 0;

    function tryNextPath() {
      if (index >= paths.length) {
        throw new Error(
          "Failed to load bank accounts from all candidate paths",
        );
      }
      var path = paths[index++];
      return fetchJsonFromPath(path).catch(function () {
        return tryNextPath();
      });
    }

    return tryNextPath().then(function (payload) {
      if (!Array.isArray(payload)) return [];
      return payload.map(normalizeBankAccount).filter(function (account) {
        return account !== null;
      });
    });
  }

  function fetchPaymentPreferencesData() {
    var paths = getPaymentPreferencesDataPathCandidates();
    var index = 0;

    function tryNextPath() {
      if (index >= paths.length) {
        throw new Error(
          "Failed to load payment-preferences data from all candidate paths",
        );
      }
      var path = paths[index++];
      return fetchJsonFromPath(path).catch(function () {
        return tryNextPath();
      });
    }

    return tryNextPath().then(function (payload) {
      var banks = Array.isArray(payload && payload.bankAccounts)
        ? payload.bankAccounts
        : [];
      return {
        bankAccounts: banks.map(normalizeBankAccount).filter(function (item) {
          return item !== null;
        }),
      };
    });
  }

  function mergeBankAccounts(primary, secondary) {
    var byId = {};
    var orderedIds = [];

    (primary || []).forEach(function (account) {
      var normalized = normalizeBankAccount(account);
      if (!normalized) return;
      byId[normalized.id] = normalized;
      orderedIds.push(normalized.id);
    });

    (secondary || []).forEach(function (account) {
      var normalized = normalizeBankAccount(account);
      if (!normalized) return;
      var current = byId[normalized.id] || {};
      byId[normalized.id] = Object.assign({}, current, normalized, {
        accountNumber: normalized.accountNumber || current.accountNumber || "",
        maskedAccount: normalized.maskedAccount || current.maskedAccount || "",
        routingNumber: normalized.routingNumber || current.routingNumber || "",
        maskedRouting: normalized.maskedRouting || current.maskedRouting || "",
        address: normalized.address || current.address || "",
      });
      if (orderedIds.indexOf(normalized.id) === -1)
        orderedIds.push(normalized.id);
    });

    return orderedIds.map(function (id) {
      return byId[id];
    });
  }

  function fetchExchangesData() {
    var paths = getJsonPathCandidates();
    var index = 0;

    function tryNextPath() {
      if (index >= paths.length) {
        throw new Error(
          "Failed to load exchanges data from all candidate paths",
        );
      }
      var path = paths[index++];
      return fetchJsonFromPath(path).catch(function () {
        return tryNextPath();
      });
    }

    return tryNextPath().then(function (payload) {
      var columns;
      var rawData;

      // Optional page hook: reshape the dataset before rows are built (the
      // STP walkthrough swaps in its one demo payment). Return a new object.
      if (typeof PAGE_CONFIG.transformData === "function") {
        payload = PAGE_CONFIG.transformData(payload) || payload;
      }

      if (payload && payload.tableConfig && Array.isArray(payload.data)) {
        columns = ensureCompleteExchangeColumns(payload.tableConfig.columns);
        rawData = payload.data;
      } else if (Array.isArray(payload)) {
        columns = null;
        rawData = payload;
      } else {
        throw new Error("Unexpected JSON format in exchanges data");
      }

      var entries = rawData.map(normalizeEntry).filter(function (entry) {
        return entry !== null;
      });

      return {
        columns: columns,
        entries: entries,
        myBusiness: payload.myBusiness || null,
        customers: Array.isArray(payload.customers) ? payload.customers : [],
      };
    });
  }

  // ── Get Paid Panel ──

  function buildGetPaidActivityLog(entry) {
    return buildEntryActivityLogItems(entry);
  }

  var GET_PAID_ASSET_ROOT = "../../assets/get-paid/";

  var ATTACHMENT_ICON =
    '<img src="' +
    GET_PAID_ASSET_ROOT +
    'paper-clip.svg" alt="" width="20" height="20" class="size-5 shrink-0" />';

  // Reviewed state: green check. The hidden checkbox keeps the checked state
  // that updateGetPaidStepStates() and the review dialog read.
  var CHECKBOX_STATUS_HTML =
    '<img src="' +
    GET_PAID_ASSET_ROOT +
    'check-20.svg" alt="Reviewed" width="20" height="20" class="size-5 shrink-0" />' +
    '<input type="checkbox" class="hidden" tabindex="-1" aria-hidden="true" />';

  var STEP_BADGE_NUMBER_CLASS =
    "inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-gray-100 text-xs font-medium text-gray-800 dark:border-white/10 dark:bg-white/10 dark:text-gray-300";
  var STEP_BADGE_COMPLETE_CLASS =
    "inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-blue-300 bg-blue-100 text-blue-700 dark:border-blue-500/40 dark:bg-blue-400/15 dark:text-blue-300";
  var STEP_BADGE_CHECK_ICON =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-3.5" aria-hidden="true">' +
    '<path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" />' +
    "</svg>";
  var _getPaidStpOptInRequested = false;
  var _getPaidStpModalActive = false;
  var _getPaidStpModalConfirmed = false;

  function setGetPaidStepBadge(stepNum, isComplete) {
    var badge = document.getElementById("gp-step-" + stepNum + "-badge");
    if (!badge) return;
    var displayNum = badge.getAttribute("data-step-display") || String(stepNum);
    if (isComplete) {
      badge.className = STEP_BADGE_COMPLETE_CLASS;
      badge.innerHTML = STEP_BADGE_CHECK_ICON;
      badge.setAttribute("aria-label", "Step " + displayNum + " complete");
    } else {
      badge.className = STEP_BADGE_NUMBER_CLASS;
      badge.textContent = displayNum;
      badge.setAttribute("aria-label", "Step " + displayNum);
    }
  }

  function setGetPaidStepDisplayNumber(stepNum, displayNum) {
    var badge = document.getElementById("gp-step-" + stepNum + "-badge");
    if (!badge) return;
    badge.setAttribute("data-step-display", String(displayNum));
  }

  function getSelectedOptionValue(sel) {
    if (!sel) return "";
    var selected = sel.querySelector('el-option[aria-selected="true"]');
    var value = selected ? String(selected.getAttribute("value") || "") : "";
    // SX Paid Benefits: ACH Plus is a bank payment everywhere in the flow (bank account step, success, …);
    // only the fee summary and the Accept with Fee label read the raw value (gpRawMethod).
    return value === "ach-plus" ? "bank-account" : value;
  }

  // Collapsible Get Paid details card (Vasile 2026-12-17: rarely needed when getting paid often, so collapsed by
  // default): the bank Account Details and the check Mailing Address. The title (kept as the span JS renames) goes inside a
  // button with a chevron; the card body is the header's next sibling. Each time the card is shown it starts collapsed.
  // Cardholder Details stays open (Vasile 2026-12-17: it matters); only the bank Account Details collapses.
  var GP_COLLAPSE_TITLES = ["gp-pmc-bank-header-title", "gp-pmc-check-header-title"];
  function gpCollapseButton(titleId) {
    var title = document.getElementById(titleId);
    if (!title) return null;
    var btn = title.closest("[data-gp-collapse]");
    if (btn) return btn;
    var head = title.parentElement;
    var body = head && head.nextElementSibling;
    if (!body) return null;
    if (!body.id) body.id = titleId.replace("-header-title", "-body");
    head.setAttribute("data-gp-collapse-head", "");
    btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("data-gp-collapse", "");
    btn.setAttribute("aria-controls", body.id);
    btn.className =
      "group -my-1 -ml-2 inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 text-left hover:bg-gray-200 active:bg-gray-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:hover:bg-white/15 dark:active:bg-white/20 dark:focus-visible:outline-blue-400";
    btn.innerHTML =
      '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 shrink-0 text-gray-500 transition-transform duration-150 group-aria-expanded:rotate-90 motion-reduce:transition-none dark:text-gray-400"><path fill-rule="evenodd" d="M6.22 4.22a.75.75 0 0 1 1.06 0l3.25 3.25a.75.75 0 0 1 0 1.06l-3.25 3.25a.75.75 0 0 1-1.06-1.06L8.94 8 6.22 5.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>';
    head.insertBefore(btn, title);
    btn.appendChild(title);
    return btn;
  }
  function setGpCollapsed(btn, open) {
    if (!btn) return;
    var body = document.getElementById(btn.getAttribute("aria-controls"));
    var head = btn.closest("[data-gp-collapse-head]");
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    if (body) body.hidden = !open;
    if (head) {
      head.classList.toggle("rounded-md", !open);
      head.classList.toggle("rounded-t-md", open);
    }
  }
  function collapseGpDetails() {
    GP_COLLAPSE_TITLES.forEach(function (id) { setGpCollapsed(gpCollapseButton(id), false); });
  }
  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest("[data-gp-collapse]");
    if (btn) setGpCollapsed(btn, btn.getAttribute("aria-expanded") !== "true");
  });

  // "How accepting a card works" under the Payer's Card details (was a dead "How this works →" inside the option).
  // OBModal (onboarding-modal.js is on the page). All copy TODO(confirm): no Figma for this text.
  document.addEventListener("click", function (e) {
    if (!e.target.closest || !e.target.closest("[data-gp-card-how]") || !window.OBModal) return;
    var M = window.OBModal;
    var step = function (n, text) {
      return '<li class="flex gap-3"><span class="inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-gray-100 text-xs font-medium text-gray-800 dark:border-white/10 dark:bg-white/10 dark:text-gray-300">' + n + '</span><span class="text-sm/5 text-gray-700 dark:text-gray-300">' + text + "</span></li>";
    };
    M.open(
      '<div class="flex flex-col gap-4 px-6 pb-6">' +
        '<h2 id="gp-card-how-title" class="text-lg/6 font-medium text-gray-900 dark:text-white">How accepting a card works</h2>' +
        '<ol class="flex flex-col gap-3">' +
          step(1, "Your customer pays with a virtual card. You see its details here.") +
          step(2, "Submit and Get Paid: the card is processed for the payment amount.") +
          step(3, "The money is paid out to you. No bank account details needed.") +
        "</ol>" +
      "</div>",
      "gp-card-how-title",
      // Portal Primary button (not the onboarding one).
      { footer: '<div class="flex justify-end px-6 pb-6"><button type="button" data-ob-modal-close class="cursor-pointer rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-blue-500 active:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-500 dark:shadow-none dark:hover:bg-blue-400 dark:focus-visible:outline-blue-500">OK</button></div>' },
    );
  });

  // ---- SX Paid Benefits in Get Paid (TCDM-5312) ----------------------------------------------------------
  // Get Paid value → Paid Benefits method key.
  var GP_PB_METHOD = { "payers-card": "card", "bank-account": "bank-account", "ach-plus": "ach-plus", "paper-check": "check" };
  var GP_SUBMIT_LABEL = "Submit and Get Paid";
  var GP_FEE_LABEL = "Accept with Fee"; // PB-15, TODO(confirm)
  // Portal Primary button (OK in the fees explainer).
  var GP_OK_CLASS = "cursor-pointer rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-blue-500 active:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-500 dark:shadow-none dark:hover:bg-blue-400 dark:focus-visible:outline-blue-500";

  function gpPaidBenefits() {
    var pb = window.SXPaidBenefits;
    return IS_SUPPLIER_PORTAL && pb && pb.on() && pb.feeFor ? pb : null;
  }

  function gpRawMethod() {
    var sel = document.querySelector('el-select[name="paymentMethod"]');
    var opt = sel && sel.querySelector('el-option[aria-selected="true"]');
    return opt ? String(opt.getAttribute("value") || "") : "";
  }

  /**
   * Paid Benefits on: ACH Plus option (a copy of Bank Account); on every option the short line, the blue
   * "Benefits included" badge (Card, ACH Plus) and the fee for this payment on the right of the title
   * (same as the onboarding panel, TCDM-5310 / 5312). The badge also shows in the selected value; the fee does not.
   */
  function ensureGpPaidBenefitsOptions(sel, entry) {
    var pb = gpPaidBenefits();
    var ach = sel.querySelector('el-option[value="ach-plus"]');
    sel.querySelectorAll("[data-pb-gp-fee], [data-pb-badge]").forEach(function (el) { el.remove(); });
    if (!pb) {
      if (ach) ach.remove();
      return;
    }
    if (!ach) {
      var bank = sel.querySelector('el-option[value="bank-account"]');
      if (bank) {
        ach = bank.cloneNode(true);
        ach.setAttribute("value", "ach-plus");
        ach.removeAttribute("aria-selected");
        var title = ach.querySelector("span.font-semibold");
        if (title) title.textContent = "ACH Plus"; // TODO(confirm)
        // Methods with benefits first: Card, then ACH Plus.
        var cardOpt = sel.querySelector('el-option[value="payers-card"]');
        (cardOpt || bank).after(ach);
      }
    }
    var amount = entry ? Number(entry.amount) || 0 : 0;
    // "About fees" right of the "Method of Payment" label (same single info button as onboarding).
    var label = sel.previousElementSibling;
    if (label && label.tagName === "LABEL" && !label.parentNode.querySelector("[data-pb-gp-label]")) {
      var head = document.createElement("div");
      head.setAttribute("data-pb-gp-label", "");
      head.className = "flex w-full max-w-[512px] items-center justify-between gap-3";
      label.parentNode.insertBefore(head, label);
      head.appendChild(label);
      head.insertAdjacentHTML("beforeend", pb.aboutFeesButton());
      head.querySelector("[data-pb-fee-info]").addEventListener("click", function () {
        var e = _activeGetPaidEntry || entry;
        pb.openFeeInfo({ amount: e && e.amount, currency: e && e.currency, okClass: GP_OK_CLASS });
      });
    }
    sel.querySelectorAll("el-option").forEach(function (opt) {
      var key = GP_PB_METHOD[opt.getAttribute("value")];
      var title = opt.querySelector("span.font-semibold");
      var desc = opt.querySelector("span.font-normal");
      if (!key || !title) return;
      if (desc && pb.shortLine(key)) desc.textContent = pb.shortLine(key);
      var line = title.parentNode;
      line.classList.remove("items-baseline");
      line.classList.add("items-center", "flex-wrap", "gap-y-1");
      var optRow = line.parentNode && line.parentNode.parentNode; // div.flex.items-start: icon | text | fee
      var fee = pb.feeFor(key, amount);
      if (key === "card" || key === "ach-plus") {
        title.insertAdjacentHTML("afterend", pb.badge());
        // Phones: no badge in the selected value, so the field stays one line (36px).
        var b = title.nextElementSibling;
        if (b) b.classList.add("max-sm:in-[el-selectedcontent]:hidden");
      }
      if (pb.feesShown()) {
        (optRow || line).insertAdjacentHTML(
          "beforeend",
          '<span data-pb-gp-fee class="ml-auto shrink-0 pl-2 text-xs/5 font-medium whitespace-nowrap tabular-nums in-[el-selectedcontent]:hidden ' +
            (fee.has || (pb.feeApplies && pb.feeApplies(key)) ? "text-gray-900 dark:text-white" : "text-gray-700 dark:text-gray-300") + '">' +
            escapeHtml(pb.rowFee(key, amount, entry && entry.currency)) + "</span>",
        );
      }
    });
  }

  /**
   * Gray details box under the selected method (same as onboarding): Card / ACH Plus = the benefits, Bank / Check =
   * payment only; then gross − fee = You receive (7.3 order). Opens smoothly. "Accept with Fee" on both submit
   * buttons when the method has a fee (PB-14 / PB-15).
   */
  function syncGpFee(entry) {
    var pb = gpPaidBenefits();
    var raw = gpRawMethod();
    var key = GP_PB_METHOD[raw];
    var info = pb && key ? pb.feeFor(key, entry && entry.amount) : null;
    var pending = !!(entry && entry.status === "pending");
    var withFee = !!(info && info.has && pending);
    var card = document.getElementById("gp-pb-fee-summary");
    // Right under the Method of Payment select (user 2026-12-17), above the bank / card / check details.
    var methodSel = document.querySelector('el-select[name="paymentMethod"]');
    if (!card && methodSel) {
      card = document.createElement("div");
      card.id = "gp-pb-fee-summary";
      card.className = "w-full max-w-[512px]";
      methodSel.after(card);
    }
    if (card) {
      var show = !!(pb && key && pending);
      var shownKey = card.getAttribute("data-pb-key");
      if (!show) {
        card.hidden = true;
        card.removeAttribute("data-pb-key");
        card.innerHTML = "";
      } else if (shownKey !== key) {
        card.hidden = false;
        card.setAttribute("data-pb-key", key);
        card.innerHTML =
          '<div class="group/pbd grid grid-rows-[0fr] transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none data-open:grid-rows-[1fr]">' +
            '<div class="min-h-0 overflow-hidden">' + pb.details(key, Number(entry.amount) || 0, entry.currency) + "</div></div>";
        var wrap = card.firstChild;
        requestAnimationFrame(function () { requestAnimationFrame(function () { wrap.setAttribute("data-open", ""); }); });
      }
    }
    ["gp-submit-btn", "gp-submit-btn-footer"].forEach(function (id) {
      var btn = document.getElementById(id);
      if (!btn) return;
      var text = btn.textContent.trim();
      if (text !== GP_SUBMIT_LABEL && text !== GP_FEE_LABEL) return; // other states (Mark as Paid…) keep their label
      btn.textContent = withFee ? GP_FEE_LABEL : GP_SUBMIT_LABEL;
    });
  }

  function findEntryByInvoice(invoice) {
    var inv = String(invoice || "");
    for (var i = 0; i < paginationState.sourceEntries.length; i++) {
      if (paginationState.sourceEntries[i].invoice === inv)
        return paginationState.sourceEntries[i];
    }
    return null;
  }

  function populateGetPaidCardModal(entry) {
    if (!entry) return;
    var formattedAmount = formatCurrency(entry.amount, entry.currency);
    var paymentInfo =
      entry.details && entry.details.paymentInfo
        ? entry.details.paymentInfo
        : {};
    var customer = getCustomerForEntry(entry);
    var cardDetails = getPayerCardDetailsForRender(
      entry,
      paymentInfo,
      customer,
    );
    var cardHolderName = cardDetails.cardHolderName || entry.vendorEntry || "";
    var cardHolderAddress = cardDetails.cardHolderAddress || "";
    var displayCardNumber =
      cardDetails.fullCardNumber || cardDetails.maskedCardNumber || "";
    var expiryFull = String(cardDetails.expiryFull || "12/2026");
    var expiryShort = /^\d{2}\/\d{4}$/.test(expiryFull)
      ? expiryFull.slice(0, 3) + expiryFull.slice(-2)
      : expiryFull;
    var cvcValue = String(cardDetails.cvcValue || "999");

    var vcAmountEl = document.getElementById("gp-vc-amount");
    var vcPendingEl = document.getElementById("gp-vc-pending-amount");
    var vcNameOnCardEl = document.getElementById("gp-vc-name");
    var vcHolderNameEl = document.getElementById("gp-vc-holder-name");
    var vcHolderAddressEl = document.getElementById("gp-vc-card-address");
    var vcCardNumberEl = document.getElementById("gp-vc-card-number");
    var vcExpiryEl = document.getElementById("gp-vc-expiry");
    var vcFullNumberEl = document.getElementById("gp-vc-full-number");
    var vcFullExpiryEl = document.getElementById("gp-vc-full-expiry");
    var vcCvcEl = document.getElementById("gp-vc-cvc2");
    var vcCvvPillEl = document.getElementById("gp-vc-cvv-pill");

    if (vcAmountEl) vcAmountEl.textContent = formattedAmount;
    if (vcPendingEl) vcPendingEl.textContent = formattedAmount;
    if (vcNameOnCardEl) vcNameOnCardEl.textContent = cardHolderName;
    if (vcHolderNameEl) vcHolderNameEl.textContent = cardHolderName;
    if (vcHolderAddressEl) vcHolderAddressEl.textContent = cardHolderAddress;
    if (vcCardNumberEl) vcCardNumberEl.textContent = displayCardNumber;
    if (vcExpiryEl) vcExpiryEl.textContent = expiryShort;
    if (vcFullNumberEl) vcFullNumberEl.textContent = displayCardNumber;
    if (vcFullExpiryEl) vcFullExpiryEl.textContent = expiryFull;
    if (vcCvcEl) vcCvcEl.textContent = cvcValue;
    if (vcCvvPillEl)
      vcCvvPillEl.textContent =
        window.CardNetwork.codeLabel(cardDetails.network) + " : " + cvcValue;
    document.querySelectorAll("[data-vc-code-label]").forEach(function (el) {
      el.textContent = window.CardNetwork.codeLabel(cardDetails.network, "2");
    });

    // Canada: the format of the SX onboarding Complete page reveal dialog (Figma "Modal/VC"); the card (Visa) and the details of this payment stay.
    if (window.SXCaVCard && window.SXCaVCard.isCa()) {
      window.SXCaVCard.styleRevealDialog(document.getElementById("gp-card-details-dialog"), { keepContent: true });
    }
    // Copy buttons: the shared OBModal one (icon, hover chip, "Copy" / "Copied"), as on the SX onboarding Complete page.
    if (window.OBModal && window.OBModal.copyButton) {
      document.querySelectorAll("[data-gp-copy-slot]").forEach(function (slot) {
        var src = document.getElementById(slot.getAttribute("data-gp-copy-slot"));
        var label = slot.hasAttribute("data-vc-code-copy") && window.CardNetwork
          ? window.CardNetwork.codeLabel(cardDetails.network, "2")
          : slot.getAttribute("data-label");
        slot.innerHTML = window.OBModal.copyButton(label, src ? String(src.textContent || "").trim() : "");
      });
    }

    var footer = document.getElementById("gp-card-details-footer");
    var markPaidBtn = document.getElementById("gp-card-mark-paid-btn");
    var showMarkPaid =
      activeTabShowsManualActions() && isPendingManualReviewEntry(entry);
    if (footer) footer.classList.toggle("hidden", !showMarkPaid);
    if (markPaidBtn) {
      if (showMarkPaid)
        markPaidBtn.setAttribute("data-mark-paid-invoice", entry.invoice || "");
      else markPaidBtn.removeAttribute("data-mark-paid-invoice");
    }
  }

  function initGetPaidCardDetailsTrigger() {
    document.addEventListener("click", function (e) {
      var trigger = e.target.closest('[commandfor="gp-card-details-dialog"]');
      if (!trigger) return;
      if (!(actionGuideState.active && actionGuideState.step === 3)) {
        clearGuideCardDetailsHighlight();
      }
      var howContent = document.getElementById("gp-card-how-content");
      var howToggle = document.getElementById("gp-card-how-toggle");
      if (howContent) {
        howContent.classList.remove("hidden");
        howContent.classList.add("flex");
      }
      if (howToggle) {
        var howIcon = howToggle.querySelector("[data-collapse-icon]");
        if (howIcon) howIcon.classList.add("rotate-180");
      }
      if (_activeGetPaidEntry) populateGetPaidCardModal(_activeGetPaidEntry);
    });
  }

  function initCardDetailsHowItWorksToggle() {
    var howToggle = document.getElementById("gp-card-how-toggle");
    var howContent = document.getElementById("gp-card-how-content");
    if (!howToggle || !howContent) return;
    howToggle.addEventListener("click", function () {
      howContent.classList.toggle("hidden");
      howContent.classList.toggle(
        "flex",
        !howContent.classList.contains("hidden"),
      );
      var icon = howToggle.querySelector("[data-collapse-icon]");
      if (icon) icon.classList.toggle("rotate-180");
    });
  }

  function updateGetPaidStepStates() {
    if (_activeGetPaidEntry && _activeGetPaidEntry.status === "declined") {
      setGetPaidStepBadge(1, false);
      setGetPaidStepBadge(2, false);
      setGetPaidStepBadge(3, false);
      setGetPaidStepBadge(4, false);
      var declinedSubmitBtn = document.getElementById("gp-submit-btn");
      if (declinedSubmitBtn) {
        declinedSubmitBtn.disabled = true;
        declinedSubmitBtn.setAttribute("aria-disabled", "true");
      }
      return;
    }

    var docRequired = requiresDocumentReview(_activeGetPaidEntry);
    var signatureRequired = requiresSignature(_activeGetPaidEntry);

    // Step 1: all document review actions are complete
    var openReviewBtns = document.querySelectorAll(
      "#gp-attachments .gp-review-trigger:not(.hidden)",
    );
    var statusChecks = document.querySelectorAll(
      '#gp-attachments [id^="gp-attach-"][id$="-status"] input[type="checkbox"]',
    );
    var step1Done =
      !docRequired || (statusChecks.length > 0 && openReviewBtns.length === 0);

    // Step 2: signature has been completed
    var signedBadge = document.getElementById("gp-signed-badge");
    var step2Done =
      !signatureRequired ||
      !!(signedBadge && !signedBadge.classList.contains("hidden"));

    // Step 3: payment method selected; bank account method also requires bank selection
    var paymentSel = document.querySelector('el-select[name="paymentMethod"]');
    var paymentValue = getSelectedOptionValue(paymentSel);
    var step3Done = false;
    if (paymentValue) {
      if (paymentValue === "bank-account") {
        var bankSel = document.getElementById("gp-bank-account-select");
        step3Done = !!getSelectedOptionValue(bankSel);
      } else {
        step3Done = true;
      }
    }

    // Step 4: confirmation checkbox ticked (only when the speedbump demo is on)
    var confirmCheckbox = document.getElementById("gp-confirm-checkbox");
    var step4Done =
      !SPEEDBUMP_ENABLED || !!(confirmCheckbox && confirmCheckbox.checked);

    setGetPaidStepBadge(1, step1Done);
    setGetPaidStepBadge(2, step2Done);
    setGetPaidStepBadge(3, step3Done);
    setGetPaidStepBadge(4, step4Done);

    updateGetPaidConfirmSummary();

    var submitBtn = document.getElementById("gp-submit-btn");
    if (submitBtn) {
      var canSubmit = step1Done && step2Done && step3Done && step4Done;
      submitBtn.disabled = !canSubmit;
      submitBtn.setAttribute("aria-disabled", canSubmit ? "false" : "true");
    }
  }

  // Destination shown in the Step 4 summary for the currently selected payment
  // method. Reuses the exact bank/check lookups the submit handler already
  // performs — no new data, just read earlier.
  function getConfirmSummaryDestination(paymentValue) {
    if (paymentValue === "bank-account") {
      var bankSel = document.getElementById("gp-bank-account-select");
      var selectedBank =
        bankSel && bankSel.querySelector('el-option[aria-selected="true"]');
      var bankId = selectedBank && selectedBank.getAttribute("value");
      var bankAccounts = _myBusiness && _myBusiness.bankAccounts;
      if (bankAccounts && bankId) {
        for (var bi = 0; bi < bankAccounts.length; bi++) {
          if (bankAccounts[bi].id === bankId)
            return bankAccounts[bi].displayName;
        }
      }
      return "";
    }
    if (paymentValue === "paper-check") {
      var checkSel = document.getElementById("gp-check-address-select");
      var selectedCheck =
        checkSel && checkSel.querySelector('el-option[aria-selected="true"]');
      var checkId = selectedCheck && selectedCheck.getAttribute("value");
      var checkAddresses = _myBusiness && _myBusiness.checkAddresses;
      if (checkAddresses && checkId) {
        for (var ci = 0; ci < checkAddresses.length; ci++) {
          if (checkAddresses[ci].id === checkId)
            return checkAddresses[ci].displayName;
        }
      }
      return "";
    }
    if (paymentValue === "payers-card") return "Payer's Card";
    return "";
  }

  function updateGetPaidConfirmSummary() {
    var amountEl = document.getElementById("gp-confirm-amount");
    var methodEl = document.getElementById("gp-confirm-method");
    var destinationEl = document.getElementById("gp-confirm-destination");
    if (!amountEl || !methodEl || !destinationEl) return;

    var entry = _activeGetPaidEntry;
    amountEl.textContent = entry
      ? formatCurrency(entry.amount, entry.currency)
      : "";

    var paymentSel = document.querySelector('el-select[name="paymentMethod"]');
    var paymentValue = getSelectedOptionValue(paymentSel);
    var methodLabels = {
      "payers-card": "Payer's Card",
      "bank-account": "Bank Transfer",
      "paper-check": "Check",
    };
    methodEl.textContent = methodLabels[paymentValue] || "—";
    // UK: Bank Transfer shows its currency (TCDM-5273, TODO(confirm) exact wording).
    if ((PAGE_CURRENCY === "GBP" || PAGE_CURRENCY === "CAD") && paymentValue === "bank-account") methodEl.textContent += " (" + PAGE_CURRENCY + ")";
    destinationEl.textContent =
      getConfirmSummaryDestination(paymentValue) || "—";
  }

  function getAttachmentDisplayParts(att) {
    var name = String((att && att.name) || "");
    var dot = name.lastIndexOf(".");
    var ext = dot > 0 ? name.slice(dot + 1).toUpperCase() : "";
    var baseName = dot > 0 ? name.slice(0, dot) : name;
    var size = String((att && att.size) || "").trim();
    var sizeMatch = size.match(/^([\d.,]+)\s*([a-z]+)$/i);
    if (sizeMatch) size = sizeMatch[1] + " " + sizeMatch[2].toUpperCase();
    return { name: baseName, type: ext, size: size };
  }

  function buildAttachmentItem(att, idx) {
    var parts = getAttachmentDisplayParts(att);
    var metaHtml = [parts.type, parts.size]
      .filter(Boolean)
      .map(function (part) {
        return "<span>" + escapeHtml(part) + "</span>";
      })
      .join(
        '<img src="' +
          GET_PAID_ASSET_ROOT +
          'dot-2.svg" alt="" width="2" height="2" class="size-0.5 shrink-0" />',
      );
    return (
      '<li class="flex items-center gap-3 p-3.5">' +
      ATTACHMENT_ICON +
      '<div class="flex min-w-0 flex-1 flex-col gap-0.5">' +
      '<button type="button" command="show-modal" commandfor="gp-review-dialog"' +
      ' class="gp-review-name-trigger cursor-pointer truncate text-left text-sm leading-5 font-semibold text-gray-700 transition-colors hover:text-gray-900 dark:text-gray-200 dark:hover:text-white "' +
      ' data-attach-idx="' +
      idx +
      '">' +
      escapeHtml(parts.name) +
      "</button>" +
      '<div class="flex items-center gap-2 text-xs leading-4 font-normal text-gray-500 dark:text-gray-400">' +
      metaHtml +
      "</div>" +
      "</div>" +
      '<div class="flex shrink-0 items-center">' +
      '<button type="button" command="show-modal" commandfor="gp-review-dialog"' +
      ' class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded-md px-2.5 py-1.5 text-sm/5 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400 gp-review-trigger"' +
      ' data-attach-idx="' +
      idx +
      '">Review</button>' +
      '<div id="gp-attach-' +
      idx +
      '-status" class="hidden">' +
      CHECKBOX_STATUS_HTML +
      "</div>" +
      "</div>" +
      "</li>"
    );
  }

  function buildGetPaidAttachments(attachments) {
    var list = Array.isArray(attachments) ? attachments : [];
    if (!list.length) {
      return '<div class="rounded-md border border-dashed border-gray-300 bg-white px-4 py-3 text-sm text-gray-500 dark:border-white/15 dark:bg-white/5 dark:text-gray-400">No document review is required for this payment.</div>';
    }
    var items = "";
    list.forEach(function (att, idx) {
      items += buildAttachmentItem(att, idx);
    });
    return (
      '<ul role="list" class="divide-y divide-gray-200 overflow-clip rounded-lg border border-gray-200 dark:divide-white/10 dark:border-white/10">' +
      items +
      "</ul>"
    );
  }

  function syncGetPaidRequirementSections(entry) {
    var docStep = document.getElementById("gp-documents-step");
    var signatureStep = document.getElementById("gp-signature-step");
    var docRequired = requiresDocumentReview(entry);
    var signatureRequired = requiresSignature(entry);

    if (docStep) {
      docStep.classList.toggle("hidden", !docRequired);
      docStep.classList.toggle("sm:flex", docRequired);
    }
    if (signatureStep) {
      signatureStep.classList.toggle("hidden", !signatureRequired);
      signatureStep.classList.toggle("sm:flex", signatureRequired);
    }
    var step3DisplayNum =
      1 + (docRequired ? 1 : 0) + (signatureRequired ? 1 : 0);
    setGetPaidStepDisplayNumber(1, 1);
    setGetPaidStepDisplayNumber(2, docRequired ? 2 : 1);
    setGetPaidStepDisplayNumber(3, step3DisplayNum);
    setGetPaidStepDisplayNumber(4, step3DisplayNum + 1);
    var confirmStep = document.getElementById("gp-confirm-step");
    if (confirmStep) {
      confirmStep.classList.toggle("hidden", !SPEEDBUMP_ENABLED);
      confirmStep.classList.toggle("sm:flex", SPEEDBUMP_ENABLED);
    }
  }

  function setGetPaidMethodSelection(value, entry, displayLabel) {
    var sel = document.querySelector('el-select[name="paymentMethod"]');
    if (!sel || !value) return;
    var targetOption = sel.querySelector('el-option[value="' + value + '"]');
    if (!targetOption) return;
    sel.querySelectorAll("el-option").forEach(function (opt) {
      if (opt === targetOption) opt.setAttribute("aria-selected", "true");
      else opt.removeAttribute("aria-selected");
    });
    var selectedContent = sel.querySelector("el-selectedcontent");
    var labelMap = {
      "payers-card": payersCardLabel(),
      "bank-account": "Bank Account",
      "paper-check": "Request a Paper Check",
    };
    if (selectedContent) {
      var label = displayLabel || labelMap[value] || value;
      var selectedIcon =
        value === "payers-card"
          ? "credit-card-sparkle-20.svg"
          : value === "bank-account"
            ? "building-library-20.svg"
            : "";
      if (selectedIcon) {
        selectedContent.innerHTML =
          '<span class="flex min-w-0 items-center gap-2">' +
          '<img src="' +
          GET_PAID_ASSET_ROOT +
          selectedIcon +
          '" alt="" width="20" height="20" class="size-5 shrink-0" />' +
          '<span class="truncate font-medium text-gray-900 dark:text-white">' +
          escapeHtml(label) +
          "</span>" +
          "</span>";
      } else {
        selectedContent.innerHTML =
          '<span class="truncate font-medium text-gray-900 dark:text-white">' +
          escapeHtml(label) +
          "</span>";
      }
    }
    updatePaymentMethodDetails(value, entry);
  }

  function getPaidGetPaidMethodValue(entry) {
    var value = getPaidGetPaidMethodValueRaw(entry);
    // UK has no payer's-card method (no Accept Payer's Card in Get Paid).
    return PAGE_CONFIG.region === "uk" && value === "payers-card" ? "bank-account" : value;
  }

  function getPaidGetPaidMethodValueRaw(entry) {
    var methodType = String((entry && entry.methodType) || "").toLowerCase();
    var paymentMethod = String(
      (entry && entry.paymentMethod) || "",
    ).toLowerCase();
    if (methodType === "card") return "payers-card";
    if (
      methodType === "smart_exchange" ||
      paymentMethod.indexOf("smart exchange") !== -1
    )
      return "payers-card";
    if (paymentMethod.indexOf("check") !== -1) return "paper-check";
    if (
      methodType === "ach" ||
      paymentMethod.indexOf("bank") !== -1 ||
      paymentMethod.indexOf("transfer") !== -1 ||
      paymentMethod.indexOf("ach") !== -1
    ) {
      return "bank-account";
    }
    return "payers-card";
  }

  // Canada calls the payer's-card method "Instant Virtual Card"; the US keeps "Accept Payer's Card".
  function payersCardLabel() {
    return PAGE_CONFIG.region === "ca" ? "Instant Virtual Card" : "Accept Payer's Card";
  }

  function getPaidGetPaidMethodLabel(entry, paymentValue) {
    var methodType = String((entry && entry.methodType) || "").toLowerCase();
    var paymentMethod = String((entry && entry.paymentMethod) || "");
    if (
      methodType === "smart_exchange" ||
      paymentMethod.toLowerCase().indexOf("smart exchange") !== -1
    ) {
      return payersCardLabel();
    }
    if (paymentValue === "bank-account") return "Bank Account";
    if (paymentValue === "paper-check") return "Request a Paper Check";
    return payersCardLabel();
  }

  function getManualPendingGetPaidMethodLabel(paymentValue) {
    if (paymentValue === "bank-account") return "Send to My Bank";
    if (paymentValue === "paper-check") return "Request a Paper Check";
    return "Customers Card";
  }

  function getManualPendingBankDetailsTitle(entry) {
    return "Account Details";
  }

  function shouldUseCompactCardView(entry) {
    return (
      !!entry && (entry.status === "paid" || isPendingManualReviewEntry(entry))
    );
  }

  function getEntryPaymentEndingDigits(entry) {
    return getDigits(entry && (entry.paymentMethodEnding || "")).slice(-4);
  }

  function findMatchingBusinessBankAccountForEntry(entry) {
    var accounts =
      _myBusiness && Array.isArray(_myBusiness.bankAccounts)
        ? _myBusiness.bankAccounts
        : [];
    if (!accounts.length) return null;
    var targetLast4 = getEntryPaymentEndingDigits(entry);
    if (targetLast4) {
      for (var i = 0; i < accounts.length; i += 1) {
        if (getBankAccountLast4(accounts[i]) === targetLast4)
          return accounts[i];
      }
    }
    return accounts[0] || null;
  }

  function syncGetPaidBankEditVisibility(entry) {
    var editBankBtn = document.getElementById("gp-edit-bank-btn");
    if (!editBankBtn) return;
    var bankSelect = document.getElementById("gp-bank-account-select");
    var isDisabled = !!(
      bankSelect && bankSelect.getAttribute("aria-disabled") === "true"
    );
    var isReadOnlyState = !!(
      entry &&
      (entry.status === "paid" || isPendingManualReviewEntry(entry))
    );
    var shouldHide = isDisabled || isReadOnlyState;
    editBankBtn.hidden = shouldHide;
    editBankBtn.style.display = shouldHide ? "none" : "";
    editBankBtn.classList.toggle("hidden", shouldHide);
  }

  function setSelectOptionByValue(selectEl, value, selectedMarkup) {
    if (!selectEl || !value) return false;
    var targetOption = selectEl.querySelector(
      'el-option[value="' + value + '"]',
    );
    if (!targetOption) return false;
    selectEl.querySelectorAll("el-option").forEach(function (opt) {
      if (opt === targetOption) opt.setAttribute("aria-selected", "true");
      else opt.removeAttribute("aria-selected");
    });
    var selectedContent = selectEl.querySelector("el-selectedcontent");
    if (selectedContent && selectedMarkup)
      selectedContent.innerHTML = selectedMarkup;
    return true;
  }

  function applyResolvedMethodDetailsSelection(entry, paymentValue) {
    if (paymentValue === "bank-account") {
      var bankSelect = document.getElementById("gp-bank-account-select");
      var selectedBank = findMatchingBusinessBankAccountForEntry(entry);
      if (bankSelect && selectedBank) {
        setSelectOptionByValue(
          bankSelect,
          selectedBank.id,
          buildSelectedBankContent(selectedBank),
        );
        updateBankDetails(selectedBank.id);
      }
      return;
    }
    if (paymentValue === "paper-check") {
      var checkSelect = document.getElementById("gp-check-address-select");
      var addresses =
        _myBusiness && Array.isArray(_myBusiness.checkAddresses)
          ? _myBusiness.checkAddresses
          : [];
      if (checkSelect && addresses.length) {
        var selectedAddress = addresses[0];
        setSelectOptionByValue(
          checkSelect,
          selectedAddress.id,
          '<span class="truncate font-medium">' +
            escapeHtml(selectedAddress.displayName || "Mailing Address") +
            "</span>",
        );
        updateCheckDetails(selectedAddress.id);
      }
    }
  }

  function setGetPaidSelectDisabled(selectEl, disabled) {
    if (!selectEl) return;
    var button = selectEl.querySelector("button");
    var selectedContent = selectEl.querySelector("el-selectedcontent");
    if (button) {
      button.classList.toggle("pointer-events-none", disabled);
      button.classList.toggle("cursor-not-allowed", disabled);
      button.classList.toggle("bg-white", !disabled);
      button.classList.toggle("dark:bg-white/5", !disabled);
      button.classList.toggle("bg-gray-50", disabled);
      button.classList.toggle("text-gray-900", !disabled);
      button.classList.toggle("text-gray-500", disabled);
      button.classList.toggle("outline-gray-300", !disabled);
      button.classList.toggle("outline-gray-200", disabled);
      button.classList.toggle("dark:text-white", !disabled);
      button.classList.toggle("dark:text-gray-400", disabled);
    }
    if (selectedContent) {
      selectedContent.classList.toggle("text-gray-900", !disabled);
      selectedContent.classList.toggle("text-gray-500", disabled);
      selectedContent.classList.toggle("dark:text-white", !disabled);
      selectedContent.classList.toggle("dark:text-gray-400", disabled);
    }
    selectEl.setAttribute("aria-disabled", disabled ? "true" : "false");
  }

  function applyPaidGetPaidPanelState(entry) {
    var submitBtn = document.getElementById("gp-submit-btn");
    var declineBtn = document.getElementById("gp-decline-btn");
    var sigTrigger = document.getElementById("gp-signature-trigger");
    var sigBadge = document.getElementById("gp-signed-badge");
    var paymentValue = getPaidGetPaidMethodValue(entry);
    var paymentMethodSelect = document.querySelector(
      'el-select[name="paymentMethod"]',
    );
    var bankAccountSelect = document.getElementById("gp-bank-account-select");
    var checkAddressSelect = document.getElementById("gp-check-address-select");
    var paymentLabel = getPaidGetPaidMethodLabel(entry, paymentValue);

    document
      .querySelectorAll("#gp-attachments .gp-review-trigger")
      .forEach(function (btn) {
        btn.classList.add("hidden");
        btn.classList.remove("inline-flex");
        btn.style.display = "none";
      });
    document
      .querySelectorAll('#gp-attachments [id^="gp-attach-"][id$="-status"]')
      .forEach(function (status) {
        status.classList.remove("hidden");
        var checkbox = status.querySelector('input[type="checkbox"]');
        if (checkbox) {
          checkbox.checked = true;
          checkbox.disabled = true;
        }
      });

    if (sigTrigger) sigTrigger.classList.add("hidden");
    if (sigBadge) sigBadge.classList.remove("hidden");
    if (submitBtn) submitBtn.classList.add("hidden");
    if (declineBtn) {
      declineBtn.classList.add("hidden");
      declineBtn.removeAttribute("data-decline-invoice");
    }

    if (paymentValue)
      setGetPaidMethodSelection(paymentValue, entry, paymentLabel);
    applyResolvedMethodDetailsSelection(entry, paymentValue);
    setGetPaidSelectDisabled(paymentMethodSelect, true);
    setGetPaidSelectDisabled(bankAccountSelect, true);
    setGetPaidSelectDisabled(checkAddressSelect, true);
    syncGetPaidBankEditVisibility(entry);
    syncGetPaidHeaderStatus(entry);
    updateGetPaidStepStates();

    if (paymentValue === "bank-account") {
      window.requestAnimationFrame(function () {
        if (
          !_activeGetPaidEntry ||
          String(_activeGetPaidEntry.invoice || "") !==
            String(entry.invoice || "")
        )
          return;
        var fallbackBank = findMatchingBusinessBankAccountForEntry(entry);
        if (!fallbackBank || !bankAccountSelect) return;
        setSelectOptionByValue(
          bankAccountSelect,
          fallbackBank.id,
          buildSelectedBankContent(fallbackBank),
        );
        updateBankDetails(fallbackBank.id);
        setGetPaidSelectDisabled(bankAccountSelect, true);
        syncGetPaidBankEditVisibility(entry);
        setGetPaidStepBadge(3, true);
      });
    }
  }

  function applyPendingManualGetPaidPanelState(entry) {
    var submitBtn = document.getElementById("gp-submit-btn");
    var declineBtn = document.getElementById("gp-decline-btn");
    var paymentValue = getPaidGetPaidMethodValue(entry);
    var paymentMethodSelect = document.querySelector(
      'el-select[name="paymentMethod"]',
    );
    var bankAccountSelect = document.getElementById("gp-bank-account-select");
    var checkAddressSelect = document.getElementById("gp-check-address-select");

    applyPaidGetPaidPanelState(entry);

    if (paymentValue) {
      setGetPaidMethodSelection(
        paymentValue,
        entry,
        getManualPendingGetPaidMethodLabel(paymentValue),
      );
      applyResolvedMethodDetailsSelection(entry, paymentValue);
    }

    if (submitBtn) {
      submitBtn.classList.remove("hidden");
      submitBtn.textContent = "Mark as Paid";
      submitBtn.disabled = false;
    }
    if (declineBtn) {
      declineBtn.classList.add("hidden");
      declineBtn.removeAttribute("data-decline-invoice");
    }

    setGetPaidSelectDisabled(paymentMethodSelect, true);
    setGetPaidSelectDisabled(bankAccountSelect, true);
    setGetPaidSelectDisabled(checkAddressSelect, true);
    syncGetPaidBankEditVisibility(entry);
    syncGetPaidHeaderStatus(entry);

    if (paymentValue === "bank-account") {
      window.requestAnimationFrame(function () {
        if (
          !_activeGetPaidEntry ||
          String(_activeGetPaidEntry.invoice || "") !==
            String(entry.invoice || "")
        )
          return;
        var fallbackBank = findMatchingBusinessBankAccountForEntry(entry);
        if (!fallbackBank || !bankAccountSelect) return;
        setSelectOptionByValue(
          bankAccountSelect,
          fallbackBank.id,
          buildSelectedBankContent(fallbackBank),
        );
        updateBankDetails(fallbackBank.id);
        setGetPaidSelectDisabled(bankAccountSelect, true);
        syncGetPaidBankEditVisibility(entry);
        if (submitBtn) submitBtn.disabled = false;
        setGetPaidStepBadge(3, true);
      });
    }
  }

  function applyPendingRequiredActionGetPaidPanelState(entry) {
    var methodType = String((entry && entry.methodType) || "").toLowerCase();
    if (methodType === "smart_exchange") return;
    var declineBtn = document.getElementById("gp-decline-btn");

    // This row still needs the payee to act, so the method is theirs to choose:
    // review the documents, sign, then pick how to get paid. Pre-selecting it
    // from the stored preference and locking the selects completed step 3
    // before steps 1 and 2 had been touched. The caller has already reset the
    // select to its placeholder and enabled all three, so there is nothing to
    // undo here — only the decline affordance to add.
    syncGetPaidBankEditVisibility(entry);
    if (declineBtn) {
      declineBtn.classList.remove("hidden");
      declineBtn.setAttribute("data-decline-invoice", entry.invoice || "");
    }
  }

  function applyPendingAutoProcessingGetPaidPanelState(entry) {
    applyPaidGetPaidPanelState(entry);
    var submitBtn = document.getElementById("gp-submit-btn");
    var declineBtn = document.getElementById("gp-decline-btn");
    var paymentValue = getPaidGetPaidMethodValue(entry);
    if (paymentValue) {
      setGetPaidMethodSelection(
        paymentValue,
        entry,
        getPaidGetPaidMethodLabel(entry, paymentValue),
      );
      applyResolvedMethodDetailsSelection(entry, paymentValue);
    }
    if (submitBtn) {
      submitBtn.classList.add("hidden");
      submitBtn.textContent = "Submit and Get Paid";
    }
    if (declineBtn) {
      declineBtn.classList.add("hidden");
      declineBtn.removeAttribute("data-decline-invoice");
    }
    syncGetPaidHeaderStatus(entry);
    updateGetPaidStepStates();
  }

  function syncGetPaidDeclineMessage(entry) {
    var messageEl = document.getElementById("gp-decline-message");
    var messageTextEl = document.getElementById("gp-decline-message-text");
    var dateItem = document.getElementById("gp-decline-date-item");
    var dateSeparator = document.getElementById("gp-decline-date-separator");
    var dateEl = document.getElementById("gp-decline-date");
    var reasonItem = document.getElementById("gp-decline-reason-item");
    var reasonSeparator = document.getElementById(
      "gp-decline-reason-separator",
    );
    var reasonSummaryEl = document.getElementById("gp-decline-reason-summary");
    var reason =
      entry && entry.status === "declined" ? getDeclineReason(entry) : "";
    var declineDate = reason ? getDeclineDate(entry) : "";

    if (messageEl) {
      if (messageTextEl) messageTextEl.textContent = "";
      messageEl.classList.add("hidden");
    }

    if (dateEl) dateEl.textContent = declineDate || "";
    if (reasonSummaryEl) reasonSummaryEl.textContent = reason || "";

    [dateItem, dateSeparator].forEach(function (el) {
      if (!el) return;
      el.classList.toggle("hidden", !declineDate);
      if (el === dateItem) el.classList.toggle("flex", !!declineDate);
    });
    [reasonItem, reasonSeparator].forEach(function (el) {
      if (!el) return;
      el.classList.toggle("hidden", !reason);
      if (el === reasonItem) el.classList.toggle("flex", !!reason);
    });
  }

  function applyDeclinedGetPaidPanelState(entry) {
    applyPaidGetPaidPanelState(entry);
    var submitBtn = document.getElementById("gp-submit-btn");
    var declineBtn = document.getElementById("gp-decline-btn");
    document
      .querySelectorAll('#gp-attachments [id^="gp-attach-"][id$="-status"]')
      .forEach(function (status) {
        status.classList.add("hidden");
        var checkbox = status.querySelector('input[type="checkbox"]');
        if (checkbox) {
          checkbox.checked = false;
          checkbox.disabled = true;
        }
      });
    document
      .querySelectorAll("#gp-attachments .gp-review-trigger")
      .forEach(function (btn) {
        btn.classList.add("hidden");
        btn.classList.remove("inline-flex");
        btn.style.display = "none";
        btn.disabled = true;
      });
    if (submitBtn) submitBtn.classList.add("hidden");
    if (declineBtn) {
      declineBtn.classList.add("hidden");
      declineBtn.removeAttribute("data-decline-invoice");
    }
    syncGetPaidHeaderStatus(entry);
    syncGetPaidDeclineMessage(entry);
  }

  var GET_PAID_BADGE_BASE_CLASS =
    "inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm/5 font-medium border";
  var GET_PAID_BADGE_TONES = {
    yellow:
      "border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-400",
    green:
      "border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-400",
    red: "border-red-200 bg-red-100 text-red-800 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-400",
    blue: "border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-400",
  };

  function setGetPaidHeaderBadge(badge, text, tone, showClock) {
    var textEl = badge.querySelector("[data-badge-text]");
    var iconEl = badge.querySelector("[data-badge-icon]");
    var hasClock = !!(showClock && iconEl);
    badge.className =
      GET_PAID_BADGE_BASE_CLASS +
      " " +
      GET_PAID_BADGE_TONES[tone] +
      (hasClock ? " pl-1" : " pl-2");
    if (textEl) textEl.textContent = text;
    else badge.textContent = text;
    if (iconEl) iconEl.classList.toggle("hidden", !hasClock);
  }

  function syncGetPaidHeaderStatus(entry) {
    var badge = document.getElementById("gp-status-badge");
    if (!badge || !entry) return;
    badge.removeAttribute("title");
    if (entry.status === "paid") {
      setGetPaidHeaderBadge(badge, "Paid", "green", false);
      return;
    }
    if (entry.status === "declined") {
      setGetPaidHeaderBadge(badge, "Declined", "red", false);
      return;
    }
    if (entry.status === "exception") {
      setGetPaidHeaderBadge(badge, "Failed", "red", false);
      return;
    }
    if (entry.status === "processing") {
      setGetPaidHeaderBadge(badge, "Processing", "blue", false);
      badge.title =
        "ACH is processing automatically. Standard ACH processing time is typically 1-2 business days.";
      return;
    }
    if (isPendingAutoProcessingEntry(entry)) {
      setGetPaidHeaderBadge(badge, "Pending", "yellow", true);
      return;
    }
    setGetPaidHeaderBadge(badge, "Pending Your Action", "yellow", true);
  }

  function openGetPaidPanel(entry) {
    _activeGetPaidEntry = entry;
    _getPaidStpOptInRequested = false;
    var amountEl = document.getElementById("gp-amount");
    var currencyEl = document.getElementById("gp-currency");
    var dateEl = document.getElementById("gp-date");
    var customerEl = document.getElementById("gp-customer");
    var invoiceEl = document.getElementById("gp-invoice");
    var attachEl = document.getElementById("gp-attachments");
    var activityEl = document.getElementById("gp-activity-content");
    var declineMessageEl = document.getElementById("gp-decline-message");
    var declineDateItem = document.getElementById("gp-decline-date-item");
    var declineDateSeparator = document.getElementById(
      "gp-decline-date-separator",
    );
    var declineDateEl = document.getElementById("gp-decline-date");
    var declineReasonItem = document.getElementById("gp-decline-reason-item");
    var declineReasonSeparator = document.getElementById(
      "gp-decline-reason-separator",
    );
    var declineReasonSummaryEl = document.getElementById(
      "gp-decline-reason-summary",
    );

    if (amountEl)
      amountEl.textContent = formatCurrency(entry.amount, entry.currency);
    if (currencyEl) currencyEl.textContent = entry.currency;
    if (declineMessageEl) {
      var declineMessageTextEl = document.getElementById(
        "gp-decline-message-text",
      );
      if (declineMessageTextEl) declineMessageTextEl.textContent = "";
      declineMessageEl.classList.add("hidden");
    }
    [
      declineDateItem,
      declineDateSeparator,
      declineReasonItem,
      declineReasonSeparator,
    ].forEach(function (el) {
      if (!el) return;
      el.classList.add("hidden");
      el.classList.remove("flex");
    });
    if (declineDateEl) declineDateEl.textContent = "";
    if (declineReasonSummaryEl) declineReasonSummaryEl.textContent = "";
    if (dateEl) dateEl.textContent = formatDate(entry.dateInitiated);
    if (customerEl) customerEl.textContent = entry.vendorEntry;
    if (invoiceEl) invoiceEl.textContent = "#" + entry.invoice;
    syncGetPaidHeaderStatus(entry);

    syncGetPaidRequirementSections(entry);
    if (attachEl)
      attachEl.innerHTML = buildGetPaidAttachments(getEntryAttachments(entry));
    if (activityEl) activityEl.innerHTML = buildGetPaidActivityLog(entry);
    var activityToggle = document.getElementById("gp-activity-toggle");
    if (activityEl) activityEl.classList.add("hidden");
    if (activityToggle) {
      var activityIcon = activityToggle.querySelector("[data-collapse-icon]");
      if (activityIcon) activityIcon.classList.remove("rotate-180");
    }

    // Reset signature state
    var sigTrigger = document.getElementById("gp-signature-trigger");
    var sigBadge = document.getElementById("gp-signed-badge");
    if (sigTrigger) sigTrigger.classList.remove("hidden");
    if (sigBadge) sigBadge.classList.add("hidden");

    // Reset confirm checkbox (Step 4) — every open, including returning to
    // an entry already visited, starts unticked.
    var confirmCheckboxReset = document.getElementById("gp-confirm-checkbox");
    if (confirmCheckboxReset) confirmCheckboxReset.checked = false;

    if (!_suppressUrlUpdate) {
      history.pushState(
        { view: "get-paid", invoice: entry.invoice },
        "",
        location.pathname +
          "?view=get-paid&id=" +
          encodeURIComponent(entry.invoice) +
          caseQuery("&"),
      );
    }

    var panel = document.getElementById("get-paid-panel");
    var tableSection = document.getElementById("table-section");
    if (panel) panel.classList.remove("hidden");
    if (tableSection) tableSection.classList.add("hidden");
    window.scrollTo(0, 0);

    initPaymentMethodDetails(entry);
    var submitBtn = document.getElementById("gp-submit-btn");
    var declineBtn = document.getElementById("gp-decline-btn");
    setGetPaidSelectDisabled(
      document.querySelector('el-select[name="paymentMethod"]'),
      false,
    );
    setGetPaidSelectDisabled(
      document.getElementById("gp-bank-account-select"),
      false,
    );
    setGetPaidSelectDisabled(
      document.getElementById("gp-check-address-select"),
      false,
    );
    if (submitBtn) {
      submitBtn.classList.remove("hidden");
      submitBtn.textContent = "Submit and Get Paid";
    }
    if (declineBtn) {
      declineBtn.classList.add("hidden");
      declineBtn.removeAttribute("data-decline-invoice");
    }
    if (entry.status === "paid") applyPaidGetPaidPanelState(entry);
    else if (entry.status === "declined") applyDeclinedGetPaidPanelState(entry);
    else if (requiresGetPaidAction(entry))
      applyPendingRequiredActionGetPaidPanelState(entry);
    else if (isPendingManualReviewEntry(entry))
      applyPendingManualGetPaidPanelState(entry);
    else if (isPendingAutoProcessingEntry(entry))
      applyPendingAutoProcessingGetPaidPanelState(entry);
    updateGetPaidStepStates();
  }

  function pmcSetText(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = value || "";
  }

  function getGetPaidStpState() {
    if (window.STPState && typeof window.STPState.getStpState === "function") {
      return window.STPState.getStpState();
    }
    return { stpStatus: "disabled", stpStep: "opt_in_required" };
  }

  function updateGetPaidStpCardToggleState() {
    var enableToggle = document.getElementById("gp-stp-enable-toggle");
    if (!enableToggle) return;
    enableToggle.disabled = false;
  }

  function syncGetPaidStpToggle() {
    var enableToggle = document.getElementById("gp-stp-enable-toggle");
    if (!enableToggle) return;
    enableToggle.checked = !!_getPaidStpOptInRequested;
  }

  function openGetPaidStpModal() {
    _getPaidStpModalActive = true;
    _getPaidStpModalConfirmed = false;
    _getPaidStpOptInRequested = true;
    syncGetPaidStpToggle();
    if (
      window.STPState &&
      typeof window.STPState.openOptInModal === "function"
    ) {
      window.STPState.openOptInModal();
    }
    bindGetPaidStpModalBridge();
  }

  function bindGetPaidStpModalBridge() {
    var ppDialog = document.getElementById("pp-enable-stp-dialog");
    var ppConfirmBtn = document.getElementById("pp-enable-stp-confirm-btn");
    var inlineDialog = document.getElementById("sx-inline-stp-dialog");
    var inlineConfirmBtn =
      inlineDialog && inlineDialog.querySelector("[data-inline-stp-confirm]");

    function handleConfirm(event, dialog) {
      if (!_getPaidStpModalActive) return;
      var target = event.currentTarget;
      if (target && target.disabled) return;
      event.preventDefault();
      event.stopPropagation();
      if (typeof event.stopImmediatePropagation === "function")
        event.stopImmediatePropagation();
      _getPaidStpModalConfirmed = true;
      _getPaidStpOptInRequested = true;
      syncGetPaidStpToggle();
      if (dialog && dialog.open && typeof dialog.close === "function")
        dialog.close();
    }

    function handleClose() {
      if (!_getPaidStpModalActive) return;
      if (!_getPaidStpModalConfirmed) {
        _getPaidStpOptInRequested = false;
        syncGetPaidStpToggle();
      }
      _getPaidStpModalActive = false;
      _getPaidStpModalConfirmed = false;
    }

    if (
      ppConfirmBtn &&
      ppDialog &&
      ppConfirmBtn.getAttribute("data-gp-stp-bound") !== "true"
    ) {
      ppConfirmBtn.setAttribute("data-gp-stp-bound", "true");
      ppConfirmBtn.addEventListener(
        "click",
        function (event) {
          handleConfirm(event, ppDialog);
        },
        true,
      );
    }
    if (
      ppDialog &&
      ppDialog.getAttribute("data-gp-stp-close-bound") !== "true"
    ) {
      ppDialog.setAttribute("data-gp-stp-close-bound", "true");
      ppDialog.addEventListener("close", handleClose);
    }
    if (
      inlineConfirmBtn &&
      inlineDialog &&
      inlineConfirmBtn.getAttribute("data-gp-stp-bound") !== "true"
    ) {
      inlineConfirmBtn.setAttribute("data-gp-stp-bound", "true");
      inlineConfirmBtn.addEventListener(
        "click",
        function (event) {
          handleConfirm(event, inlineDialog);
        },
        true,
      );
    }
    if (
      inlineDialog &&
      inlineDialog.getAttribute("data-gp-stp-close-bound") !== "true"
    ) {
      inlineDialog.setAttribute("data-gp-stp-close-bound", "true");
      inlineDialog.addEventListener("close", handleClose);
    }
  }

  function updateGetPaidStpInlineUi() {
    var stpCardContainer = document.getElementById("gp-stp-card-container");
    var stpStatusBadge = document.getElementById("gp-stp-status-badge");
    var agreementCheckbox = document.getElementById(
      "gp-stp-agreement-checkbox",
    );
    var enableToggle = document.getElementById("gp-stp-enable-toggle");
    var paymentSel = document.querySelector('el-select[name="paymentMethod"]');
    var paymentValue = getSelectedOptionValue(paymentSel);
    var isPaidEntry = !!(
      _activeGetPaidEntry && _activeGetPaidEntry.status === "paid"
    );
    var state = getGetPaidStpState();
    var status =
      state && state.stpStatus ? String(state.stpStatus) : "disabled";
    var step =
      state && state.stpStep ? String(state.stpStep) : "opt_in_required";
    var showOptInCard =
      !isPaidEntry &&
      !isPendingManualReviewEntry(_activeGetPaidEntry) &&
      paymentValue === "payers-card" &&
      status === "disabled" &&
      step === "opt_in_required";
    var showStatusBadge =
      paymentValue === "payers-card" &&
      (status === "in_progress" || status === "enabled");

    if (stpCardContainer)
      stpCardContainer.classList.toggle("hidden", !showOptInCard);

    if (stpStatusBadge) {
      stpStatusBadge.hidden = !showStatusBadge;
      stpStatusBadge.classList.toggle("hidden", !showStatusBadge);
      if (showStatusBadge && status === "enabled") {
        stpStatusBadge.textContent = "Opted in";
        stpStatusBadge.className =
          "inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs/4 font-medium border border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-400";
      } else if (showStatusBadge) {
        stpStatusBadge.textContent = "Enabling pending";
        stpStatusBadge.className =
          "inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs/4 font-medium border border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300";
      }
    }

    if (enableToggle) {
      if (!showOptInCard) {
        _getPaidStpOptInRequested = false;
      }
      syncGetPaidStpToggle();
      updateGetPaidStpCardToggleState();
    }
  }

  function updatePaymentMethodDetails(value, entry) {
    if (value === "ach-plus") value = "bank-account"; // Paid Benefits: ACH Plus uses the bank account details
    if (PAGE_CONFIG.region === "uk" && value === "payers-card") value = "bank-account";
    var wrapper = document.getElementById("gp-payment-method-details");
    var cardPanel = document.getElementById("gp-pmc-payers-card");
    var bankPanel = document.getElementById("gp-pmc-bank-account");
    var checkPanel = document.getElementById("gp-pmc-paper-check");
    var cardholderDetailsWrap = document.getElementById(
      "gp-pmc-cardholder-details-wrap",
    );
    var paidCardSection = document.getElementById("gp-pmc-paid-card-section");
    var cardHeaderTitle = document.getElementById("gp-pmc-card-header-title");
    var bankHeaderTitle = document.getElementById("gp-pmc-bank-header-title");
    var editBankBtn = document.getElementById("gp-edit-bank-btn");
    var bankDefaultWrap = document.getElementById("gp-pmc-bank-default-wrap");

    if (cardPanel) cardPanel.classList.add("hidden");
    if (bankPanel) bankPanel.classList.add("hidden");
    if (checkPanel) checkPanel.classList.add("hidden");
    if (bankDefaultWrap) bankDefaultWrap.classList.toggle("hidden", false);

    if (value === "payers-card") {
      var paymentInfo =
        entry && entry.details ? entry.details.paymentInfo || {} : {};
      var customer = getCustomerForEntry(entry);
      var cardDetails = getPayerCardDetailsForRender(
        entry,
        paymentInfo,
        customer,
      );
      if (cardHeaderTitle) {
        cardHeaderTitle.textContent = isPendingManualReviewEntry(entry)
          ? "Customers Card"
          : "Cardholder Details";
      }
      if (bankHeaderTitle)
        bankHeaderTitle.textContent = getManualPendingBankDetailsTitle(entry);
      pmcSetText("gp-pmc-card-name", cardDetails.cardHolderName || "");
      pmcSetText("gp-pmc-card-address", cardDetails.cardHolderAddress || "");
      pmcSetText(
        "gp-pmc-card-last4",
        String(cardDetails.maskedCardNumber || "")
          .replace(/\D/g, "")
          .slice(-4) || "0000",
      );
      var useCompactCardView = shouldUseCompactCardView(entry);
      if (cardholderDetailsWrap)
        cardholderDetailsWrap.classList.toggle("hidden", useCompactCardView);
      if (paidCardSection) {
        paidCardSection.classList.toggle("hidden", !useCompactCardView);
        paidCardSection.classList.toggle("inline-flex", useCompactCardView);
      }
      if (cardPanel) cardPanel.classList.remove("hidden");
    } else if (value === "bank-account") {
      if (cardHeaderTitle) cardHeaderTitle.textContent = "Cardholder Details";
      if (bankHeaderTitle)
        bankHeaderTitle.textContent = getManualPendingBankDetailsTitle(entry);
      if (editBankBtn) {
        editBankBtn.hidden = false;
        editBankBtn.style.display = "";
        editBankBtn.classList.remove("hidden");
      }
      if (bankDefaultWrap)
        bankDefaultWrap.classList.toggle(
          "hidden",
          String((entry && entry.methodType) || "").toLowerCase() !==
            "smart_exchange",
        );
      if (bankPanel) bankPanel.classList.remove("hidden");
      initBankAccountSelector();
    } else if (value === "paper-check") {
      if (cardHeaderTitle) cardHeaderTitle.textContent = "Cardholder Details";
      if (bankHeaderTitle) bankHeaderTitle.textContent = "Account Details";
      if (checkPanel) checkPanel.classList.remove("hidden");
      initCheckAddressSelector();
    }

    if (wrapper) wrapper.classList.remove("hidden");
    collapseGpDetails();
    updateGetPaidStpInlineUi();
    syncGpFee(entry);
  }

  function updateBankDetails(bankId) {
    var details = document.getElementById("gp-pmc-bank-details");
    if (!details) return;

    var accounts = _myBusiness && _myBusiness.bankAccounts;
    if (!accounts) return;

    var account = null;
    for (var i = 0; i < accounts.length; i++) {
      if (accounts[i].id === bankId) {
        account = accounts[i];
        break;
      }
    }
    if (!account) return;

    pmcSetText("gp-pmc-bank-name-val", account.name);
    pmcSetText("gp-pmc-bank-acct", account.maskedAccount);
    pmcSetText("gp-pmc-bank-routing", account.maskedRouting);
    pmcSetText("gp-pmc-bank-address", account.address);

    // Reset reveal button to hidden state
    var btn = document.getElementById("gp-pmc-reveal-btn");
    var acctCopyBtn = document.getElementById("gp-pmc-bank-acct-copy-btn");
    var routingCopyBtn = document.getElementById(
      "gp-pmc-bank-routing-copy-btn",
    );
    if (btn) {
      btn.setAttribute("data-revealed", "false");
      var revealIcon = btn.querySelector('[data-icon="reveal"]');
      var hideIcon = btn.querySelector('[data-icon="hide"]');
      var revealText = document.getElementById("gp-pmc-reveal-text");
      if (revealIcon) revealIcon.classList.remove("hidden");
      if (hideIcon) hideIcon.classList.add("hidden");
      if (revealText) revealText.textContent = "Reveal Details";
    }
    if (acctCopyBtn) {
      acctCopyBtn.setAttribute("data-copy-enabled", "false");
      acctCopyBtn.classList.add("pointer-events-none");
      acctCopyBtn.classList.remove(
        "cursor-pointer",
        "transition-colors",
        "hover:bg-gray-200",
        "dark:hover:bg-white/20",
      );
      var acctIcon = acctCopyBtn.querySelector('[data-copy-icon="true"]');
      if (acctIcon) acctIcon.classList.add("hidden");
    }
    if (routingCopyBtn) {
      routingCopyBtn.setAttribute("data-copy-enabled", "false");
      routingCopyBtn.classList.add("pointer-events-none");
      routingCopyBtn.classList.remove(
        "cursor-pointer",
        "transition-colors",
        "hover:bg-gray-200",
        "dark:hover:bg-white/20",
      );
      var routingIcon = routingCopyBtn.querySelector('[data-copy-icon="true"]');
      if (routingIcon) routingIcon.classList.add("hidden");
    }

    details.classList.remove("hidden");
    setGpCollapsed(gpCollapseButton("gp-pmc-bank-header-title"), false); // every bank pick starts collapsed
    initRevealToggle(account);
    // The card is collapsed, so opening it already means "show me": numbers shown in full (copy works), no
    // Reveal / Hide Details action (Vasile 2026-12-17).
    var revealBtn = document.getElementById("gp-pmc-reveal-btn");
    if (revealBtn) {
      if (revealBtn.getAttribute("data-revealed") !== "true" && revealBtn.onclick) revealBtn.onclick();
      revealBtn.style.display = "none"; // inline-flex beats the hidden class
    }
    updateGetPaidStepStates();
  }

  function initRevealToggle(account) {
    var btn = document.getElementById("gp-pmc-reveal-btn");
    if (!btn) return;
    var acctCopyBtn = document.getElementById("gp-pmc-bank-acct-copy-btn");
    var routingCopyBtn = document.getElementById(
      "gp-pmc-bank-routing-copy-btn",
    );
    function setCopyBtnVisible(copyBtn, visible) {
      if (!copyBtn) return;
      copyBtn.setAttribute("data-copy-enabled", visible ? "true" : "false");
      var icon = copyBtn.querySelector('[data-copy-icon="true"]');
      if (visible) {
        copyBtn.classList.remove("pointer-events-none");
        copyBtn.classList.add(
          "cursor-pointer",
          "transition-colors",
          "hover:bg-gray-200",
          "dark:hover:bg-white/20",
        );
        if (icon) icon.classList.remove("hidden");
      } else {
        copyBtn.classList.add("pointer-events-none");
        copyBtn.classList.remove(
          "cursor-pointer",
          "transition-colors",
          "hover:bg-gray-200",
          "dark:hover:bg-white/20",
        );
        if (icon) icon.classList.add("hidden");
      }
    }

    if (acctCopyBtn) {
      acctCopyBtn.onclick = function (event) {
        event.preventDefault();
        event.stopPropagation();
        if (acctCopyBtn.getAttribute("data-copy-enabled") !== "true") return;
        var target = document.getElementById("gp-pmc-bank-acct");
        var text = target ? String(target.textContent || "").trim() : "";
        if (!text || /[•]/.test(text)) return;
        if (window.copyTextWithFeedback) {
          window.copyTextWithFeedback(text, acctCopyBtn);
        }
      };
    }

    if (routingCopyBtn) {
      routingCopyBtn.onclick = function (event) {
        event.preventDefault();
        event.stopPropagation();
        if (routingCopyBtn.getAttribute("data-copy-enabled") !== "true") return;
        var target = document.getElementById("gp-pmc-bank-routing");
        var text = target ? String(target.textContent || "").trim() : "";
        if (!text || /[•]/.test(text)) return;
        if (window.copyTextWithFeedback) {
          window.copyTextWithFeedback(text, routingCopyBtn);
        }
      };
    }

    btn.onclick = function () {
      var revealed = btn.getAttribute("data-revealed") === "true";
      revealed = !revealed;
      btn.setAttribute("data-revealed", String(revealed));

      var revealIcon = btn.querySelector('[data-icon="reveal"]');
      var hideIcon = btn.querySelector('[data-icon="hide"]');
      var revealText = document.getElementById("gp-pmc-reveal-text");

      if (revealed) {
        pmcSetText("gp-pmc-bank-acct", account.accountNumber);
        pmcSetText("gp-pmc-bank-routing", account.routingNumber);
        if (revealIcon) revealIcon.classList.add("hidden");
        if (hideIcon) hideIcon.classList.remove("hidden");
        if (revealText) revealText.textContent = "Hide Details";
        setCopyBtnVisible(acctCopyBtn, true);
        setCopyBtnVisible(routingCopyBtn, true);
      } else {
        pmcSetText("gp-pmc-bank-acct", account.maskedAccount);
        pmcSetText("gp-pmc-bank-routing", account.maskedRouting);
        if (revealIcon) revealIcon.classList.remove("hidden");
        if (hideIcon) hideIcon.classList.add("hidden");
        if (revealText) revealText.textContent = "Reveal Details";
        setCopyBtnVisible(acctCopyBtn, false);
        setCopyBtnVisible(routingCopyBtn, false);
      }
    };
  }

  function buildCheckAddressOptionHtml(address) {
    return (
      '<el-option value="' +
      escapeHtml(address.id) +
      '" class="group/option relative block cursor-default select-none border-b border-gray-200 py-3 pr-4 pl-3 text-gray-900 aria-selected:bg-gray-100 focus:bg-gray-100 focus:outline-hidden dark:border-white/10 dark:text-white dark:aria-selected:bg-white/10 dark:focus:bg-white/10">' +
      '<div class="flex items-center gap-3">' +
      '<div class="shrink-0 text-gray-500 in-[el-selectedcontent]:text-gray-600 dark:text-gray-400 dark:in-[el-selectedcontent]:text-gray-400">' +
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none">' +
      '<path d="M16.25 2C16.6642 2 17 2.33579 17 2.75C17 3.16421 16.6642 3.5 16.25 3.5H16V16.5H16.25C16.6642 16.5 17 16.8358 17 17.25C17 17.6642 16.6642 18 16.25 18H12.75C12.3358 18 12 17.6642 12 17.25V14.75C12 14.3358 11.6642 14 11.25 14H8.75C8.33579 14 8 14.3358 8 14.75V17.25C8 17.6642 7.66421 18 7.25 18H3.75C3.33579 18 3 17.6642 3 17.25C3 16.8358 3.33579 16.5 3.75 16.5H4V3.5H3.75C3.33579 3.5 3 3.16421 3 2.75C3 2.33579 3.33579 2 3.75 2H16.25ZM7.5 9C7.22386 9 7 9.22386 7 9.5V10.5C7 10.7761 7.22386 11 7.5 11H8.5C8.77614 11 9 10.7761 9 10.5V9.5C9 9.22386 8.77614 9 8.5 9H7.5ZM11.5 9C11.2239 9 11 9.22386 11 9.5V10.5C11 10.7761 11.2239 11 11.5 11H12.5C12.7761 11 13 10.7761 13 10.5V9.5C13 9.22386 12.7761 9 12.5 9H11.5ZM7.5 5C7.22386 5 7 5.22386 7 5.5V6.5C7 6.77614 7.22386 7 7.5 7H8.5C8.77614 7 9 6.77614 9 6.5V5.5C9 5.22386 8.77614 5 8.5 5H7.5ZM11.5 5C11.2239 5 11 5.22386 11 5.5V6.5C11 6.77614 11.2239 7 11.5 7H12.5C12.7761 7 13 6.77614 13 6.5V5.5C13 5.22386 12.7761 5 12.5 5H11.5Z" fill="#6B7280" />' +
      "</svg>" +
      "</div>" +
      '<div class="in-[el-selectedcontent]:hidden">' +
      '<span class="block truncate font-medium group-aria-selected/option:font-semibold">' +
      escapeHtml(address.displayName) +
      "</span>" +
      '<span class="block text-sm text-gray-500 dark:text-gray-400">' +
      escapeHtml(address.summary || address.cityState || "") +
      "</span>" +
      "</div>" +
      '<span class="hidden in-[el-selectedcontent]:block truncate font-medium">' +
      escapeHtml(address.displayName) +
      "</span>" +
      "</div>" +
      '<span class="absolute inset-y-0 right-0 flex items-center pr-3 text-blue-600 group-not-aria-selected/option:hidden in-[el-selectedcontent]:hidden">' +
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5">' +
      '<path d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" fill-rule="evenodd" />' +
      "</svg>" +
      "</span>" +
      "</el-option>"
    );
  }

  function getBankAccountDisplayName(account) {
    if (!account || typeof account !== "object") return "Bank Account";
    var displayName =
      typeof account.displayName === "string" ? account.displayName.trim() : "";
    if (displayName) return displayName;
    var bankName =
      typeof account.bankName === "string" ? account.bankName.trim() : "";
    if (bankName) return bankName + " Account";
    return "Bank Account";
  }

  function getBankAccountLast4(account) {
    if (!account || typeof account !== "object") return "";
    if (typeof account.last4 === "string" && account.last4.trim()) {
      return account.last4.trim().slice(-4);
    }
    var accountNumber =
      typeof account.accountNumber === "string" ? account.accountNumber : "";
    var accountDigits = accountNumber.replace(/\D/g, "");
    if (accountDigits.length >= 4) return accountDigits.slice(-4);
    var masked =
      typeof account.maskedAccount === "string" ? account.maskedAccount : "";
    var maskedDigits = masked.replace(/\D/g, "");
    if (maskedDigits.length >= 4) return maskedDigits.slice(-4);
    return "";
  }

  function buildBankAccountOptionHtml(account) {
    var label = getBankAccountDisplayName(account);
    var last4 = getBankAccountLast4(account);
    var summary = last4 ? "••••" + last4 : label;
    return (
      '<el-option value="' +
      escapeHtml(account.id) +
      '" class="group/option relative block cursor-default select-none border-b border-gray-200 py-3 pr-4 pl-3 text-gray-900 aria-selected:bg-gray-100 focus:bg-gray-100 focus:outline-hidden dark:border-white/10 dark:text-white dark:aria-selected:bg-white/10 dark:focus:bg-white/10">' +
      '<div class="flex items-center gap-3">' +
      '<div class="shrink-0 text-gray-500 in-[el-selectedcontent]:text-gray-600 dark:text-gray-400 dark:in-[el-selectedcontent]:text-gray-400">' +
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 18 18" fill="none"><path fill-rule="evenodd" clip-rule="evenodd" d="M8.7075 1.86718C8.8929 1.77767 9.10901 1.77767 9.29441 1.86718L15.8194 5.01718C16.1552 5.17925 16.2959 5.58279 16.1339 5.9185C15.9827 6.23168 15.6213 6.37521 15.301 6.26151V14.85H15.526C15.8988 14.85 16.201 15.1523 16.201 15.525C16.201 15.8978 15.8988 16.2 15.526 16.2H2.47594C2.10314 16.2 1.80094 15.8978 1.80094 15.525C1.80094 15.1523 2.10314 14.85 2.47594 14.85H2.70094V6.26151C2.38057 6.37521 2.01925 6.23168 1.86806 5.9185C1.70599 5.58279 1.84676 5.17925 2.18248 5.01718L8.7075 1.86718ZM9.90081 5.40005C9.90081 5.89711 9.49786 6.30005 9.0008 6.30005C8.50375 6.30005 8.1008 5.89711 8.1008 5.40005C8.1008 4.90299 8.50375 4.50005 9.0008 4.50005C9.49786 4.50005 9.90081 4.90299 9.90081 5.40005ZM6.7508 8.77505C6.7508 8.40226 6.44859 8.10005 6.07579 8.10005C5.703 8.10005 5.40079 8.40226 5.40079 8.77505V13.725C5.40079 14.0978 5.703 14.4 6.07579 14.4C6.44859 14.4 6.7508 14.0978 6.7508 13.725V8.77505ZM9.6758 8.77505C9.6758 8.40226 9.3736 8.10005 9.0008 8.10005C8.62801 8.10005 8.3258 8.40226 8.3258 8.77505V13.725C8.3258 14.0978 8.62801 14.4 9.0008 14.4C9.3736 14.4 9.6758 14.0978 9.6758 13.725V8.77505ZM12.6008 8.77505C12.6008 8.40226 12.2986 8.10005 11.9258 8.10005C11.553 8.10005 11.2508 8.40226 11.2508 8.77505V13.725C11.2508 14.0978 11.553 14.4 11.9258 14.4C12.2986 14.4 12.6008 14.0978 12.6008 13.725V8.77505Z" fill="#6B7280"/></svg>' +
      "</div>" +
      '<div class="in-[el-selectedcontent]:hidden">' +
      '<span class="block truncate font-medium group-aria-selected/option:font-semibold">' +
      escapeHtml(label) +
      "</span>" +
      '<span class="block text-sm text-gray-500 dark:text-gray-400">' +
      escapeHtml(summary) +
      "</span>" +
      "</div>" +
      '<span class="hidden in-[el-selectedcontent]:block truncate font-medium">' +
      escapeHtml(label + (last4 ? " ••••" + last4 : "")) +
      "</span>" +
      "</div>" +
      '<span class="absolute inset-y-0 right-0 flex items-center pr-3 text-blue-600 group-not-aria-selected/option:hidden in-[el-selectedcontent]:hidden">' +
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5">' +
      '<path d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" fill-rule="evenodd" />' +
      "</svg>" +
      "</span>" +
      "</el-option>"
    );
  }

  function buildSelectedBankContent(account) {
    var label = getBankAccountDisplayName(account);
    var last4 = getBankAccountLast4(account);
    return (
      '<span class="flex min-w-0 items-center gap-2">' +
      '<span class="shrink-0 text-gray-600 dark:text-gray-400">' +
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 18 18" fill="none"><path fill-rule="evenodd" clip-rule="evenodd" d="M8.7075 1.86718C8.8929 1.77767 9.10901 1.77767 9.29441 1.86718L15.8194 5.01718C16.1552 5.17925 16.2959 5.58279 16.1339 5.9185C15.9827 6.23168 15.6213 6.37521 15.301 6.26151V14.85H15.526C15.8988 14.85 16.201 15.1523 16.201 15.525C16.201 15.8978 15.8988 16.2 15.526 16.2H2.47594C2.10314 16.2 1.80094 15.8978 1.80094 15.525C1.80094 15.1523 2.10314 14.85 2.47594 14.85H2.70094V6.26151C2.38057 6.37521 2.01925 6.23168 1.86806 5.9185C1.70599 5.58279 1.84676 5.17925 2.18248 5.01718L8.7075 1.86718ZM9.90081 5.40005C9.90081 5.89711 9.49786 6.30005 9.0008 6.30005C8.50375 6.30005 8.1008 5.89711 8.1008 5.40005C8.1008 4.90299 8.50375 4.50005 9.0008 4.50005C9.49786 4.50005 9.90081 4.90299 9.90081 5.40005ZM6.7508 8.77505C6.7508 8.40226 6.44859 8.10005 6.07579 8.10005C5.703 8.10005 5.40079 8.40226 5.40079 8.77505V13.725C5.40079 14.0978 5.703 14.4 6.07579 14.4C6.44859 14.4 6.7508 14.0978 6.7508 13.725V8.77505ZM9.6758 8.77505C9.6758 8.40226 9.3736 8.10005 9.0008 8.10005C8.62801 8.10005 8.3258 8.40226 8.3258 8.77505V13.725C8.3258 14.0978 8.62801 14.4 9.0008 14.4C9.3736 14.4 9.6758 14.0978 9.6758 13.725V8.77505ZM12.6008 8.77505C12.6008 8.40226 12.2986 8.10005 11.9258 8.10005C11.553 8.10005 11.2508 8.40226 11.2508 8.77505V13.725C11.2508 14.0978 11.553 14.4 11.9258 14.4C12.2986 14.4 12.6008 14.0978 12.6008 13.725V8.77505Z" fill="currentColor"/></svg>' +
      "</span>" +
      '<span class="truncate font-medium text-gray-900 dark:text-white">' +
      escapeHtml(label + (last4 ? " ••••" + last4 : "")) +
      "</span>" +
      "</span>"
    );
  }

  function renderBankAccountOptions(accounts) {
    var sel = document.getElementById("gp-bank-account-select");
    if (!sel) return;
    var optionsEl = sel.querySelector("el-options");
    if (!optionsEl) return;
    var addButton = optionsEl.querySelector("[data-gp-add-bank-account]");
    var addFooter = addButton ? addButton.parentElement : null;

    optionsEl.querySelectorAll("el-option").forEach(function (opt) {
      opt.remove();
    });

    (accounts || []).forEach(function (account) {
      if (!account || !account.id) return;
      if (addFooter) {
        addFooter.insertAdjacentHTML(
          "beforebegin",
          buildBankAccountOptionHtml(account),
        );
      } else {
        optionsEl.insertAdjacentHTML(
          "beforeend",
          buildBankAccountOptionHtml(account),
        );
      }
    });

    var bankOptions = optionsEl.querySelectorAll("el-option");
    if (bankOptions.length) {
      bankOptions[bankOptions.length - 1].classList.remove(
        "border-b",
        "border-gray-200",
        "dark:border-white/10",
      );
    }
  }

  function renderCheckAddressOptions(addresses) {
    var sel = document.getElementById("gp-check-address-select");
    if (!sel) return;
    var optionsEl = sel.querySelector("el-options");
    if (!optionsEl) return;
    var addButton = optionsEl.querySelector("[data-gp-add-check-address]");
    var addFooter = addButton ? addButton.parentElement : null;

    optionsEl.querySelectorAll("el-option").forEach(function (opt) {
      opt.remove();
    });

    (addresses || []).forEach(function (address) {
      if (addFooter) {
        addFooter.insertAdjacentHTML(
          "beforebegin",
          buildCheckAddressOptionHtml(address),
        );
      } else {
        optionsEl.insertAdjacentHTML(
          "beforeend",
          buildCheckAddressOptionHtml(address),
        );
      }
    });

    var checkOptions = optionsEl.querySelectorAll("el-option");
    if (checkOptions.length) {
      checkOptions[checkOptions.length - 1].classList.remove(
        "border-b",
        "border-gray-200",
        "dark:border-white/10",
      );
    }
  }

  function updateCheckDetails(addressId) {
    var details = document.getElementById("gp-pmc-check-details");
    if (!details) return;

    var addresses = _myBusiness && _myBusiness.checkAddresses;
    if (!addresses) return;

    var addr = null;
    for (var i = 0; i < addresses.length; i++) {
      if (addresses[i].id === addressId) {
        addr = addresses[i];
        break;
      }
    }
    if (!addr) return;

    pmcSetText("gp-pmc-check-name", addr.name);
    pmcSetText("gp-pmc-check-address", addr.address);

    details.classList.remove("hidden");
    setGpCollapsed(gpCollapseButton("gp-pmc-check-header-title"), false); // every address pick starts collapsed
    updateGetPaidStepStates();
  }

  function initCheckAddressSelector() {
    if (_checkSelectObserver) {
      _checkSelectObserver.disconnect();
      _checkSelectObserver = null;
    }

    var details = document.getElementById("gp-pmc-check-details");
    if (details) details.classList.add("hidden");

    renderCheckAddressOptions(_myBusiness && _myBusiness.checkAddresses);

    var sel = document.getElementById("gp-check-address-select");
    if (!sel) return;

    // Reset to placeholder
    sel.querySelectorAll("el-option").forEach(function (opt) {
      opt.removeAttribute("aria-selected");
    });
    var selContent = sel.querySelector("el-selectedcontent");
    if (selContent) {
      selContent.innerHTML =
        '<span class="truncate text-gray-400 dark:text-gray-500">Select mailing address</span>';
    }

    var observer = new MutationObserver(function () {
      var selected = sel.querySelector('el-option[aria-selected="true"]');
      if (selected) updateCheckDetails(selected.getAttribute("value"));
      updateGetPaidStepStates();
    });
    sel.querySelectorAll("el-option").forEach(function (opt) {
      observer.observe(opt, {
        attributes: true,
        attributeFilter: ["aria-selected"],
      });
    });
    _checkSelectObserver = observer;
    updateGetPaidStepStates();
  }

  function initBankAccountSelector() {
    if (_bankSelectObserver) {
      _bankSelectObserver.disconnect();
      _bankSelectObserver = null;
    }

    var details = document.getElementById("gp-pmc-bank-details");
    if (details) details.classList.add("hidden");

    renderBankAccountOptions(_myBusiness && _myBusiness.bankAccounts);

    var sel = document.getElementById("gp-bank-account-select");
    if (!sel) return;

    // Reset to placeholder
    sel.querySelectorAll("el-option").forEach(function (opt) {
      opt.removeAttribute("aria-selected");
    });
    var selContent = sel.querySelector("el-selectedcontent");
    if (selContent) {
      selContent.innerHTML =
        '<span class="truncate text-gray-400 dark:text-gray-500">Select bank account</span>';
    }

    var observer = new MutationObserver(function () {
      var selected = sel.querySelector('el-option[aria-selected="true"]');
      if (selected) updateBankDetails(selected.getAttribute("value"));
      updateGetPaidStepStates();
    });
    sel.querySelectorAll("el-option").forEach(function (opt) {
      observer.observe(opt, {
        attributes: true,
        attributeFilter: ["aria-selected"],
      });
    });
    _bankSelectObserver = observer;
    updateGetPaidStepStates();
  }

  function initEditBankModal() {
    var btn = document.getElementById("gp-edit-bank-btn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var sel = document.getElementById("gp-bank-account-select");
      var selectedOpt =
        sel && sel.querySelector('el-option[aria-selected="true"]');
      var bankId = selectedOpt && selectedOpt.getAttribute("value");
      var accounts = _myBusiness && _myBusiness.bankAccounts;
      var account = null;
      if (accounts && bankId) {
        for (var i = 0; i < accounts.length; i++) {
          if (accounts[i].id === bankId) {
            account = accounts[i];
            break;
          }
        }
      }
      if (!account) return;

      var setVal = function (id, val) {
        var el = document.getElementById(id);
        if (el) el.value = val || "";
      };
      setVal("gp-edit-bank-name", account.name);
      setVal("gp-edit-bank-routing", account.routingNumber);
      setVal("gp-edit-bank-account", account.accountNumber);
      setVal("gp-edit-bank-confirm", account.accountNumber);
      setVal("gp-edit-bank-nickname", account.displayName);

      var dialog = document.getElementById("gp-edit-bank-dialog");
      if (dialog && typeof dialog.showModal === "function") dialog.showModal();
    });
  }

  // ── UK Add / Edit Bank Account in Get paid (TCDM-5275 / 5276) ──
  // The modals are the Consumer Portal's (same markup). UK fields: Sort Code (6 digits, 00-00-00), 8-digit
  // Account Number, City/Town, Postcode, no State, Country fixed to United Kingdom. No Consumer account validation.
  function initBankModals() {
    var UK = PAGE_CONFIG.region === "uk";
    var CA = PAGE_CONFIG.region === "ca"; // Canada (TCDM-5290): Transit (5) + Institution (3) + Account (7-12), Canadian address
    var byId = function (id) { return document.getElementById(id); };
    var digits = function (v, max) { return String(v || "").replace(/\D/g, "").slice(0, max); };
    var sortCode = function (v) { return digits(v, 6).replace(/(\d{2})(?=\d)/g, "$1-"); };
    var ROUTING_LEN = UK ? 6 : CA ? 5 : 9;
    var ACCOUNT_LEN = UK ? 8 : CA ? 12 : 17;
    var fmtRouting = function (v) { return UK ? sortCode(v) : CA ? digits(v, 8).slice(-5) : digits(v, 9); };
    var CA_PROVINCES = ["Alberta", "British Columbia", "Manitoba", "New Brunswick", "Newfoundland and Labrador", "Nova Scotia", "Northwest Territories", "Nunavut", "Ontario", "Prince Edward Island", "Quebec", "Saskatchewan", "Yukon"];
    var CA_POSTAL_RE = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] ?\d[ABCEGHJ-NPRSTV-Z]\d$/i;
    var caPostal = function (v) { var r = String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6); return r.length > 3 ? r.slice(0, 3) + " " + r.slice(3) : r; };
    var US_STATES = { AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", DC: "District of Columbia", FL: "Florida", GA: "Georgia", HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina", SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming" };
    var stateCode = function (name) { return Object.keys(US_STATES).filter(function (k) { return US_STATES[k] === name; })[0] || name; };

    function part(prefix) {
      var p = {
        dialog: byId("gp-" + prefix + "-bank-dialog"),
        save: byId("gp-" + prefix + "-bank-save"),
        name: byId("gp-" + prefix + "-bank-name"),
        routing: byId("gp-" + prefix + "-bank-routing"),
        account: byId("gp-" + prefix + "-bank-account"),
        confirm: byId("gp-" + prefix + "-bank-confirm"),
        nickname: byId("gp-" + prefix + "-bank-nickname"),
        country: byId("gp-" + prefix + "-bank-country"),
        flag: byId("gp-" + prefix + "-bank-country-flag"),
        line1: byId("gp-" + prefix + "-bank-line1"),
        line2: byId("gp-" + prefix + "-bank-line2"),
        line3: byId("gp-" + prefix + "-bank-line3"),
        city: byId("gp-" + prefix + "-bank-city"),
        state: byId("gp-" + prefix + "-bank-state"),
        zip: byId("gp-" + prefix + "-bank-zip"),
        isDefault: byId("gp-" + prefix + "-bank-default"),
      };
      if (!p.dialog || !p.save || !p.zip || !p.state) return null;
      if (UK) {
        // No State / Province: hide its field, the postcode takes the row.
        var stateField = p.state.closest(".flex-col");
        if (stateField) stateField.classList.add("hidden");
        if (stateField && stateField.parentElement) stateField.parentElement.classList.replace("grid-cols-2", "grid-cols-1");
        // Country fixed to United Kingdom: flag, greyed out, no chevron.
        p.country.value = "gb";
        p.country.disabled = true;
        p.country.classList.remove("bg-white", "text-gray-900", "dark:bg-white/5", "dark:text-white");
        p.country.classList.add("cursor-not-allowed", "bg-gray-50", "text-gray-500", "dark:bg-white/10", "dark:text-gray-400");
        var chevron = p.country.parentElement && p.country.parentElement.querySelector("svg");
        if (chevron) { chevron.classList.remove("text-gray-500", "dark:text-gray-400"); chevron.classList.add("text-gray-400", "dark:text-gray-500"); }
        p.flag.className = p.flag.className.replace(/fi-\w+/, "fi-gb");
        p.name.placeholder = "Company Name";
        p.routing.maxLength = 8;
        p.routing.placeholder = "00-00-00";
        [p.account, p.confirm].forEach(function (input) { input.maxLength = 8; input.placeholder = "00000000"; });
        p.zip.maxLength = 8;
        p.zip.placeholder = "SW1A 1AA";
        p.routing.addEventListener("input", function () { p.routing.value = sortCode(p.routing.value); });
        [p.account, p.confirm].forEach(function (input) {
          input.addEventListener("input", function () { input.value = digits(input.value, 8); });
        });
        p.zip.addEventListener("input", function () {
          p.zip.value = formatUkPostcode(p.zip.value);
          p.zip.setAttribute("aria-invalid", "false");
        });
      } else if (CA) {
        // Transit Number (5) + Institution Number (3): the routing field becomes the transit, a copy after it takes the institution.
        var routingLabel = p.routing.parentElement.querySelector("label");
        if (routingLabel) routingLabel.textContent = "Transit Number";
        var institutionWrap = p.routing.parentElement.cloneNode(true);
        var institutionLabel = institutionWrap.querySelector("label");
        p.institution = institutionWrap.querySelector("input");
        p.institution.id = "gp-" + prefix + "-bank-institution";
        p.institution.value = "";
        institutionLabel.setAttribute("for", p.institution.id);
        institutionLabel.textContent = "Institution Number";
        p.routing.parentElement.after(institutionWrap);
        p.routing.maxLength = 5; p.routing.placeholder = "00000";
        p.institution.maxLength = 3; p.institution.placeholder = "000";
        p.name.placeholder = "Company Name";
        [p.account, p.confirm].forEach(function (input) { input.maxLength = 12; input.placeholder = "000000000000"; });
        [p.routing, p.institution, p.account, p.confirm].forEach(function (input) {
          var max = input === p.routing ? 5 : input === p.institution ? 3 : 12;
          input.addEventListener("input", function () { input.value = digits(input.value, max); });
        });
        // Country fixed to Canada, Province / Territory select, Postal Code A0A 0A0.
        p.country.value = "ca";
        p.country.disabled = true;
        p.country.classList.remove("bg-white", "text-gray-900", "dark:bg-white/5", "dark:text-white");
        p.country.classList.add("cursor-not-allowed", "bg-gray-50", "text-gray-500", "dark:bg-white/10", "dark:text-gray-400");
        var caChevron = p.country.parentElement && p.country.parentElement.querySelector("svg");
        if (caChevron) { caChevron.classList.remove("text-gray-500", "dark:text-gray-400"); caChevron.classList.add("text-gray-400", "dark:text-gray-500"); }
        p.flag.className = p.flag.className.replace(/fi-\w+/, "fi-ca");
        p.state.innerHTML = '<option value="">Select</option>' + CA_PROVINCES.map(function (n) { return '<option value="' + n + '">' + n + "</option>"; }).join("");
        var stateLabel = p.state.closest(".flex-col") && p.state.closest(".flex-col").querySelector("label");
        if (stateLabel) stateLabel.textContent = "Province / Territory";
        var zipLabel = p.zip.closest(".flex-col") && p.zip.closest(".flex-col").querySelector("label");
        if (zipLabel) zipLabel.textContent = "Postal Code";
        p.zip.maxLength = 7;
        p.zip.placeholder = "A0A 0A0";
        p.zip.addEventListener("input", function () { p.zip.value = caPostal(p.zip.value); p.zip.setAttribute("aria-invalid", "false"); });
      } else {
      p.routing.maxLength = 9;
      [p.account, p.confirm].forEach(function (input) {
        input.maxLength = ACCOUNT_LEN;
        input.addEventListener("input", function () { input.value = digits(input.value, ACCOUNT_LEN); });
      });
      p.routing.addEventListener("input", function () { p.routing.value = digits(p.routing.value, 9); });
      p.zip.maxLength = 10;
      p.zip.addEventListener("input", function () { p.zip.setAttribute("aria-invalid", "false"); });
      }
      return p;
    }

    function buildAddress(p) {
      if (CA) {
        var caCity = [p.city.value.trim(), [p.state.value, p.zip.value.trim()].filter(Boolean).join(" ")].filter(Boolean).join(", ");
        return [p.line1.value, p.line2.value, p.line3.value]
          .map(function (l) { return l.trim(); })
          .filter(Boolean)
          .concat(caCity ? [caCity] : [], ["Canada"])
          .join("\n");
      }
      if (!UK) {
        var usCity = [p.city.value.trim(), [stateCode(p.state.value), p.zip.value.trim()].filter(Boolean).join(" ")].filter(Boolean).join(", ");
        return [p.line1.value, p.line2.value, p.line3.value]
          .map(function (l) { return l.trim(); })
          .filter(Boolean)
          .concat(usCity ? [usCity] : [], ["US"])
          .join("\n");
      }
      var cityLine = [p.city.value.trim(), p.zip.value.trim()].filter(Boolean).join(" ");
      return [p.line1.value, p.line2.value, p.line3.value]
        .map(function (l) { return l.trim(); })
        .filter(Boolean)
        .concat(cityLine ? [cityLine] : [], ["United Kingdom"])
        .join("\n");
    }

    // "14 Westbourne Grove\nSuite 1010\nLondon W2 5RH\nUnited Kingdom" -> lines, city, postcode.
    function fillAddress(p, text) {
      if (CA) {
        var cl = String(text || "").split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
        if (cl.length > 2 && /^Canada$/i.test(cl[cl.length - 1])) cl.pop();
        var cc = cl.length > 1 ? cl.pop() : "";
        var cm = cc.match(/^(.+?),\s*(.+?)\s+([A-Z]\d[A-Z] ?\d[A-Z]\d)$/i);
        p.line1.value = cl[0] || "";
        p.line2.value = cl[1] || "";
        p.line3.value = cl[2] || "";
        p.city.value = cm ? cm[1] : cc;
        p.state.value = cm && CA_PROVINCES.indexOf(cm[2]) !== -1 ? cm[2] : "";
        p.zip.value = cm ? caPostal(cm[3]) : "";
        p.zip.setAttribute("aria-invalid", "false");
        return;
      }
      if (!UK) {
        var ul = String(text || "").split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
        if (ul.length > 2 && /^(US|USA|United States)$/i.test(ul[ul.length - 1])) ul.pop();
        var uc = ul.length > 1 ? ul.pop() : "";
        var um = uc.match(/^(.+?),\s*([A-Z]{2})\s+(\S+)$/);
        p.line1.value = ul[0] || "";
        p.line2.value = ul[1] || "";
        p.line3.value = ul[2] || "";
        p.city.value = um ? um[1] : uc;
        p.state.value = um ? US_STATES[um[2]] || "" : "";
        p.zip.value = um ? um[3] : "";
        p.zip.setAttribute("aria-invalid", "false");
        return;
      }
      var lines = String(text || "").split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
      if (lines.length > 2 && /^(UK|United Kingdom)$/i.test(lines[lines.length - 1])) lines.pop();
      var cityLine = lines.length > 1 ? lines.pop() : "";
      var m = cityLine.match(/^(.+?)\s+([A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2})$/);
      p.line1.value = lines[0] || "";
      p.line2.value = lines[1] || "";
      p.line3.value = lines[2] || "";
      p.city.value = m ? m[1] : cityLine;
      p.zip.value = m ? formatUkPostcode(m[2]) : "";
      p.zip.setAttribute("aria-invalid", "false");
    }

    function formValues(p) {
      if (CA) {
        var cName = (p.name.value || "").trim();
        var cTransit = digits(p.routing.value, 5);
        var cInst = digits(p.institution.value, 3);
        var cAcc = digits(p.account.value, 12);
        var cConf = digits(p.confirm.value, 12);
        if (!cName || cTransit.length !== 5 || cInst.length !== 3 || cAcc.length < 7 || cAcc !== cConf) return null;
        if (!p.line1.value.trim() || !p.city.value.trim() || !p.state.value) return null;
        var postalOk = CA_POSTAL_RE.test(p.zip.value.trim());
        p.zip.setAttribute("aria-invalid", postalOk ? "false" : "true");
        if (!postalOk) return null;
        return { name: cName, routing: cInst + cTransit, account: cAcc, nickname: (p.nickname.value || "").trim() };
      }
      var name = (p.name.value || "").trim();
      var routing = digits(p.routing.value, ROUTING_LEN);
      var account = digits(p.account.value, ACCOUNT_LEN);
      var confirm = digits(p.confirm.value, ACCOUNT_LEN);
      if (!name || routing.length !== ROUTING_LEN || account !== confirm) return null;
      if (UK ? account.length !== 8 : account.length < 4) return null;
      if (!p.line1.value.trim() || !p.city.value.trim()) return null;
      if (!UK) {
        if (!p.state.value || !/^\d{5}(-\d{4})?$/.test(p.zip.value.trim())) {
          p.zip.setAttribute("aria-invalid", /^\d{5}(-\d{4})?$/.test(p.zip.value.trim()) ? "false" : "true");
          return null;
        }
      } else if (!UK_POSTCODE_RE.test(p.zip.value.trim())) {
        p.zip.setAttribute("aria-invalid", "true");
        return null;
      }
      return { name: name, routing: routing, account: account, nickname: (p.nickname.value || "").trim() };
    }

    function applyValues(p, account, values) {
      var last4 = values.account.slice(-4);
      account.name = values.name;
      account.displayName = values.nickname || values.name;
      account.last4 = last4;
      account.accountNumber = values.account;
      account.maskedAccount = (UK || CA ? "••••" : "•••••••••••••") + last4;
      account.routingNumber = values.routing;
      account.maskedRouting = UK ? "••-••-" + values.routing.slice(-2) : CA ? "•••••" + values.routing.slice(-3) : "•••••" + values.routing.slice(-4);
      if (CA) { account.institutionNumber = values.routing.slice(0, 3); account.transitNumber = values.routing.slice(-5); }
      account.address = buildAddress(p);
      account.isDefault = !!(p.isDefault && p.isDefault.checked);
      account.validationStatus = "verified";
    }

    function selectAccount(id, attempt) {
      var sel = byId("gp-bank-account-select");
      var opt = sel && sel.querySelector('el-option[value="' + id + '"]');
      if (opt) opt.click();
      var selected = sel && sel.querySelector('el-option[aria-selected="true"]');
      if ((!selected || selected.getAttribute("value") !== id) && (attempt || 0) < 10) {
        setTimeout(function () { selectAccount(id, (attempt || 0) + 1); }, 100);
      }
    }

    // Edit: the pencil next to the selected bank account.
    var edit = part("edit");
    var editBtn = byId("gp-edit-bank-btn");
    if (edit && editBtn) {
      var editingId = null;
      editBtn.addEventListener("click", function () {
        var sel = byId("gp-bank-account-select");
        var selectedOpt = sel && sel.querySelector('el-option[aria-selected="true"]');
        var bankId = selectedOpt && selectedOpt.getAttribute("value");
        var accounts = (_myBusiness && _myBusiness.bankAccounts) || [];
        var account = accounts.filter(function (a) { return a.id === bankId; })[0];
        if (!account) return;
        editingId = account.id;
        edit.name.value = account.name || "";
        edit.routing.value = fmtRouting(account.routingNumber);
        if (CA && edit.institution) edit.institution.value = digits(account.routingNumber, 8).slice(0, 3);
        edit.account.value = digits(account.accountNumber, ACCOUNT_LEN);
        edit.confirm.value = edit.account.value;
        edit.nickname.value = account.displayName || "";
        fillAddress(edit, account.address);
        if (edit.isDefault) edit.isDefault.checked = !!account.isDefault;
        edit.dialog.showModal();
      });
      edit.save.addEventListener("click", function () {
        var values = formValues(edit);
        if (!values) return;
        var accounts = (_myBusiness && _myBusiness.bankAccounts) || [];
        var account = accounts.filter(function (a) { return a.id === editingId; })[0];
        if (!account) return;
        applyValues(edit, account, values);
        edit.dialog.close();
        initBankAccountSelector();
        selectAccount(account.id);
      });
    }

    // Add: "Add Bank Account" at the bottom of the bank account dropdown.
    var add = part("add");
    var sel = byId("gp-bank-account-select");
    var addBtn = sel && sel.querySelector("[data-gp-add-bank-account]");
    if (add && addBtn) {
      addBtn.addEventListener("click", function () {
        var optionsEl = sel.querySelector("el-options");
        try { if (optionsEl && optionsEl.hidePopover) optionsEl.hidePopover(); } catch (e) { /* already closed */ }
        var index = ((_myBusiness && _myBusiness.bankAccounts) || []).length + 1;
        add.name.value = UK || CA ? "Pinnacle Group" : "Nexus Financial Group";
        add.routing.value = UK ? "20-42-35" : CA ? "12345" : "121000248";
        if (CA && add.institution) add.institution.value = "003";
        add.account.value = UK ? String(40000000 + index).slice(-8) : CA ? String(5000000 + index) : String(400000000000 + index).slice(-12);
        add.confirm.value = add.account.value;
        add.nickname.value = "My Bank Account " + index;
        add.line1.value = UK ? "14 Westbourne Grove" : CA ? "123 King St W" : "1200 Market Street";
        add.line2.value = "";
        add.line3.value = "";
        add.city.value = UK ? "London" : CA ? "Toronto" : "San Francisco";
        if (CA) add.state.value = "Ontario";
        else if (!UK) add.state.value = "California";
        add.zip.value = UK ? "W2 5RH" : CA ? "M5H 1J9" : "94102";
        add.zip.setAttribute("aria-invalid", "false");
        if (add.isDefault) add.isDefault.checked = false;
        add.dialog.showModal();
      });
      add.save.addEventListener("click", function () {
        var values = formValues(add);
        if (!values) return;
        var account = { id: "new-" + Date.now().toString(36), bankName: "" };
        applyValues(add, account, values);
        if (!_myBusiness.bankAccounts) _myBusiness.bankAccounts = [];
        _myBusiness.bankAccounts.push(account);
        add.dialog.close();
        initBankAccountSelector();
        selectAccount(account.id);
      });
    }
  }

  function initEditCheckModal() {
    var btn = document.getElementById("gp-edit-check-btn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      var sel = document.getElementById("gp-check-address-select");
      var selectedOpt =
        sel && sel.querySelector('el-option[aria-selected="true"]');
      var addrId = selectedOpt && selectedOpt.getAttribute("value");
      var addresses = _myBusiness && _myBusiness.checkAddresses;
      var addr = null;
      if (addresses && addrId) {
        for (var i = 0; i < addresses.length; i++) {
          if (addresses[i].id === addrId) {
            addr = addresses[i];
            break;
          }
        }
      }
      if (!addr) return;

      // Parse multi-line address string
      var lines = (addr.address || "").split("\n");
      var line1 = lines[0] || "";
      var line2 = lines.length > 3 ? lines[1] : "";
      var cityStateLine = lines.length > 3 ? lines[2] : lines[1] || "";
      var cityStateMatch = cityStateLine.match(/^(.+),\s*([A-Z]{2})\s+(\S+)$/);
      var city = cityStateMatch ? cityStateMatch[1] : cityStateLine;
      var state = cityStateMatch ? cityStateMatch[2] : "";
      var zip = cityStateMatch ? cityStateMatch[3] : "";
      // UK: "London W2 5RH" is city + postcode (no state).
      var ukMatch = !cityStateMatch && cityStateLine.match(/^(.+?)\s+([A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2})$/);
      if (ukMatch) {
        city = ukMatch[1];
        zip = ukMatch[2];
      }

      // Canada: "Toronto, Ontario M5H 1J9" is city, province (full name) and postal code.
      var caMatch = PAGE_CONFIG.region === "ca" && cityStateLine.match(/^(.+?),\s*(.+?)\s+([A-Z]\d[A-Z] ?\d[A-Z]\d)$/i);
      if (caMatch) {
        city = caMatch[1];
        state = caMatch[2];
        zip = caMatch[3];
      }

      var setVal = function (id, val) {
        var el = document.getElementById(id);
        if (el) el.value = val || "";
      };
      if (PAGE_CONFIG.region === "ca") setupCaCheckAddressDialog(document.getElementById("gp-edit-check-dialog"));
      setVal("gp-edit-check-nickname", addr.displayName);
      setVal("gp-edit-check-line1", line1);
      setVal("gp-edit-check-line2", line2);
      setVal("gp-edit-check-city", city);
      setVal("gp-edit-check-state", state);
      setVal("gp-edit-check-zip", zip);

      var dialog = document.getElementById("gp-edit-check-dialog");
      if (PAGE_CONFIG.region === "uk") setupUkCheckAddressDialog(dialog);
      if (dialog && typeof dialog.showModal === "function") dialog.showModal();
    });
  }

  // UK address (TCDM-5276): Postcode `SW1A 1AA` (mask, validation, kept with the space), Country fixed to
  // United Kingdom (flag, greyed out). The State field is already hidden in the UK page.
  var UK_POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?\s\d[A-Z]{2}$/;
  function formatUkPostcode(value) {
    var raw = String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7);
    return raw.length > 3 ? raw.slice(0, raw.length - 3) + " " + raw.slice(-3) : raw;
  }
  function setupUkCheckAddressDialog(dialog) {
    var zip = document.getElementById("gp-edit-check-zip");
    var country = document.getElementById("gp-edit-check-country");
    var flag = document.getElementById("gp-edit-check-country-flag");
    if (zip) {
      zip.value = formatUkPostcode(zip.value);
      zip.setAttribute("aria-invalid", "false");
      zip.placeholder = "SW1A 1AA";
      zip.maxLength = 8;
    }
    if (country) {
      country.value = "gb";
      country.disabled = true;
      country.classList.remove("bg-white", "text-gray-900", "dark:bg-white/5", "dark:text-white");
      country.classList.add("cursor-not-allowed", "bg-gray-50", "text-gray-500", "dark:bg-white/10", "dark:text-gray-400");
      var chevron = country.parentElement && country.parentElement.querySelector("svg");
      if (chevron) { chevron.classList.remove("text-gray-500", "dark:text-gray-400"); chevron.classList.add("text-gray-400", "dark:text-gray-500"); }
    }
    if (flag) flag.className = flag.className.replace(/fi-\w+/, "fi-gb");
    if (!dialog || dialog.getAttribute("data-uk-address") === "1") return;
    dialog.setAttribute("data-uk-address", "1");
    zip.addEventListener("input", function () {
      zip.value = formatUkPostcode(zip.value);
      zip.setAttribute("aria-invalid", "false");
    });
    var update = dialog.querySelector('button.bg-blue-600[command="close"]');
    if (update)
      update.addEventListener(
        "click",
        function (e) {
          if (UK_POSTCODE_RE.test(zip.value.trim())) return;
          zip.setAttribute("aria-invalid", "true");
          e.preventDefault();
          e.stopImmediatePropagation();
        },
        true,
      );
  }

  // Canada address (TCDM-5290): Province / Territory select (full names), Postal Code `A0A 0A0` (mask, validation),
  // Country fixed to Canada (flag, greyed out). The State field is un-hidden in the Canada page.
  var CA_CHECK_PROVINCES = ["Alberta", "British Columbia", "Manitoba", "New Brunswick", "Newfoundland and Labrador", "Nova Scotia", "Northwest Territories", "Nunavut", "Ontario", "Prince Edward Island", "Quebec", "Saskatchewan", "Yukon"];
  var CA_CHECK_POSTAL_RE = /^[ABCEGHJ-NPRSTVXY]\d[ABCEGHJ-NPRSTV-Z] ?\d[ABCEGHJ-NPRSTV-Z]\d$/i;
  function formatCaPostal(value) {
    var raw = String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    return raw.length > 3 ? raw.slice(0, 3) + " " + raw.slice(3) : raw;
  }
  function setupCaCheckAddressDialog(dialog) {
    var zip = document.getElementById("gp-edit-check-zip");
    var country = document.getElementById("gp-edit-check-country");
    var flag = document.getElementById("gp-edit-check-country-flag");
    var state = document.getElementById("gp-edit-check-state");
    var provinceOptions = '<option value="">Select</option>' + CA_CHECK_PROVINCES.map(function (n) { return '<option value="' + n + '">' + n + "</option>"; }).join("");
    if (state && state.tagName === "SELECT") {
      state.innerHTML = provinceOptions; // the dialog's State/Province dropdown (US states) becomes the province list
    } else if (state && state.tagName === "INPUT") {
      var select = document.createElement("select");
      select.id = state.id;
      select.className = state.className + " appearance-none pr-8";
      select.innerHTML = provinceOptions;
      state.parentNode.replaceChild(select, state);
    }
    var stateLabel = document.querySelector('label[for="gp-edit-check-state"]');
    if (stateLabel) stateLabel.textContent = "Province / Territory";
    var zipLabel = document.querySelector('label[for="gp-edit-check-zip"]');
    if (zipLabel) zipLabel.textContent = "Postal Code";
    if (zip) {
      zip.value = formatCaPostal(zip.value);
      zip.setAttribute("aria-invalid", "false");
      zip.placeholder = "A0A 0A0";
      zip.maxLength = 7;
    }
    if (country) {
      country.value = "ca";
      country.disabled = true;
      country.classList.remove("bg-white", "text-gray-900", "dark:bg-white/5", "dark:text-white");
      country.classList.add("cursor-not-allowed", "bg-gray-50", "text-gray-500", "dark:bg-white/10", "dark:text-gray-400");
      var chevron = country.parentElement && country.parentElement.querySelector("svg");
      if (chevron) { chevron.classList.remove("text-gray-500", "dark:text-gray-400"); chevron.classList.add("text-gray-400", "dark:text-gray-500"); }
    }
    if (flag) flag.className = flag.className.replace(/fi-\w+/, "fi-ca");
    if (!dialog || dialog.getAttribute("data-ca-address") === "1") return;
    dialog.setAttribute("data-ca-address", "1");
    zip.addEventListener("input", function () {
      zip.value = formatCaPostal(zip.value);
      zip.setAttribute("aria-invalid", "false");
    });
    var update = dialog.querySelector('button.bg-blue-600[command="close"]');
    if (update)
      update.addEventListener(
        "click",
        function (e) {
          if (CA_CHECK_POSTAL_RE.test(zip.value.trim())) return;
          zip.setAttribute("aria-invalid", "true");
          e.preventDefault();
          e.stopImmediatePropagation();
        },
        true,
      );
  }

  function initPaymentMethodDetails(entry) {
    if (_pmcObserver) {
      _pmcObserver.disconnect();
      _pmcObserver = null;
    }
    if (_bankSelectObserver) {
      _bankSelectObserver.disconnect();
      _bankSelectObserver = null;
    }
    if (_checkSelectObserver) {
      _checkSelectObserver.disconnect();
      _checkSelectObserver = null;
    }

    var wrapper = document.getElementById("gp-payment-method-details");
    if (wrapper) wrapper.classList.add("hidden");

    var sel = document.querySelector('el-select[name="paymentMethod"]');
    if (!sel) return;
    ensureGpPaidBenefitsOptions(sel, entry);

    // Reset select to placeholder state
    sel.querySelectorAll("el-option").forEach(function (opt) {
      opt.removeAttribute("aria-selected");
    });
    var selContent = sel.querySelector("el-selectedcontent");
    if (selContent) {
      selContent.innerHTML =
        '<span class="truncate text-gray-400 dark:text-gray-500">Select payment method</span>';
    }
    updateGetPaidStpInlineUi();
    syncGpFee(entry);

    // Watch for aria-selected changes on options
    var observer = new MutationObserver(function () {
      var selected = sel.querySelector('el-option[aria-selected="true"]');
      if (selected)
        updatePaymentMethodDetails(selected.getAttribute("value"), entry);
      else updateGetPaidStpInlineUi();
      updateGetPaidStepStates();
    });
    sel.querySelectorAll("el-option").forEach(function (opt) {
      observer.observe(opt, {
        attributes: true,
        attributeFilter: ["aria-selected"],
      });
    });
    _pmcObserver = observer;
    updateGetPaidStepStates();

    // Demo deep link ?gpmethod=ach-plus|check|bank-account|payers-card: preselects that method once
    // (the panel rewrites the URL, so the value is read when the script loads) and scrolls to its details.
    if (GP_DEMO_METHOD && sel.querySelector('el-option[value="' + GP_DEMO_METHOD + '"]')) {
      var demoMethod = GP_DEMO_METHOD;
      GP_DEMO_METHOD = null;
      // Played slowly, like a person doing it: scroll to the field, open the list, pick, close.
      var demoPick = function (select, value, done) {
        if (!select) { if (done) done(); return; }
        var trigger = select.querySelector("button");
        select.scrollIntoView({ block: "center", behavior: "smooth" });
        setTimeout(function () {
          var list = select.querySelector("el-options");
          try { if (list && list.showPopover && !list.matches(":popover-open")) list.showPopover(); } catch (e) { if (trigger) trigger.click(); }
          setTimeout(function () {
            var opt = value ? select.querySelector('el-option[value="' + value + '"]')
              : select.querySelector("el-option:not([disabled])");
            if (opt) {
              if (opt.focus) opt.focus({ preventScroll: true }); // highlight the option about to be picked
              setTimeout(function () {
                if (opt.getAttribute("aria-selected") !== "true") opt.click();
                var pop = select.querySelector("el-options");
                if (pop && pop.matches(":popover-open") && pop.hidePopover) pop.hidePopover();
                if (done) setTimeout(done, 1000);
              }, 700);
            } else if (done) done();
          }, 900);
        }, 800);
      };
      // Next step too: the first bank account (ACH Plus / Bank) or mailing address (Check).
      var nextId = demoMethod === "paper-check" ? "gp-check-address-select"
        : (demoMethod === "ach-plus" || demoMethod === "bank-account") ? "gp-bank-account-select" : null;
      // Start only once the loading skeletons (table, panel) are gone, then a short pause.
      var t0 = Date.now();
      var waitLoaded = function (cb) {
        var busy = [].some.call(document.querySelectorAll(".animate-pulse, [data-gp-skeleton]"), function (el) {
          return el.offsetParent !== null;
        });
        if (busy && Date.now() - t0 < 10000) { setTimeout(function () { waitLoaded(cb); }, 150); return; }
        setTimeout(cb, 1000);
      };
      waitLoaded(function () {
        demoPick(sel, demoMethod, function () {
          demoPick(nextId && document.getElementById(nextId), null, function () {
            var target = document.getElementById("gp-pb-fee-summary");
            if (!target || target.classList.contains("hidden")) target = document.getElementById("gp-payment-method-details");
            if (target) target.scrollIntoView({ block: "center", behavior: "smooth" });
          });
        });
      });
    }
  }
  var GP_DEMO_METHOD = new URLSearchParams(location.search).get("gpmethod");

  // The STP walkthrough instance (?case=, sx-demo-case.js) keeps its case
  // when the Get paid panel rewrites the URL.
  function caseQuery(prefix) {
    var id = new URLSearchParams(location.search).get("case");
    return id ? prefix + "case=" + encodeURIComponent(id) : "";
  }

  function closeGetPaidPanel() {
    _activeGetPaidEntry = null;
    if (!_suppressUrlUpdate) {
      history.pushState({}, "", location.pathname + caseQuery("?"));
    }
    var panel = document.getElementById("get-paid-panel");
    var tableSection = document.getElementById("table-section");
    if (panel) panel.classList.add("hidden");
    if (tableSection) tableSection.classList.remove("hidden");
  }

  function initGetPaidPanel() {
    // Edit modals
    initBankModals();
    initEditCheckModal();

    // Back button
    var backBtn = document.getElementById("get-paid-back");
    if (backBtn) backBtn.addEventListener("click", closeGetPaidPanel);

    // Footer submit mirrors the header submit (state, label and visibility)
    var headerSubmit = document.getElementById("gp-submit-btn");
    var footerSubmit = document.getElementById("gp-submit-btn-footer");
    if (headerSubmit && footerSubmit) {
      var syncFooterSubmit = function () {
        footerSubmit.disabled = headerSubmit.disabled;
        footerSubmit.textContent = headerSubmit.textContent;
        footerSubmit.parentElement.classList.toggle(
          "hidden",
          headerSubmit.classList.contains("hidden"),
        );
      };
      new MutationObserver(syncFooterSubmit).observe(headerSubmit, {
        attributes: true,
        attributeFilter: ["disabled", "class"],
        childList: true,
        characterData: true,
        subtree: true,
      });
      footerSubmit.addEventListener("click", function () {
        if (!headerSubmit.disabled) headerSubmit.click();
      });
      syncFooterSubmit();
    }

    // Receivable Summary toggle
    var receivableToggle = document.getElementById("gp-receivable-toggle");
    var receivableContent = document.getElementById("gp-receivable-content");
    if (receivableToggle && receivableContent) {
      receivableToggle.addEventListener("click", function () {
        receivableContent.classList.toggle("hidden");
        var icon = receivableToggle.querySelector("[data-collapse-icon]");
        if (icon) icon.classList.toggle("rotate-180");
      });
    }

    // Activity Log toggle
    var activityToggle = document.getElementById("gp-activity-toggle");
    var activityContent = document.getElementById("gp-activity-content");
    if (activityToggle && activityContent) {
      activityToggle.addEventListener("click", function () {
        activityContent.classList.toggle("hidden");
        var icon = activityToggle.querySelector("[data-collapse-icon]");
        if (icon) icon.classList.toggle("rotate-180");
      });
    }

    // Confirm checkbox (Step 4) — gates the Submit button
    var confirmCheckboxToggle = document.getElementById("gp-confirm-checkbox");
    if (confirmCheckboxToggle) {
      confirmCheckboxToggle.addEventListener("change", updateGetPaidStepStates);
    }

    var stpEnableToggle = document.getElementById("gp-stp-enable-toggle");
    var stpInfoBtn = document.getElementById("gp-stp-info-btn");
    bindGetPaidStpModalBridge();
    if (stpEnableToggle) {
      stpEnableToggle.checked = false;
      stpEnableToggle.addEventListener("change", function () {
        if (stpEnableToggle.checked) {
          openGetPaidStpModal();
          return;
        }
        _getPaidStpOptInRequested = false;
        syncGetPaidStpToggle();
      });
      updateGetPaidStpCardToggleState();
      syncGetPaidStpToggle();
    }
    if (stpInfoBtn) stpInfoBtn.addEventListener("click", openGetPaidStpModal);

    var submitBtn = document.getElementById("gp-submit-btn");
    if (submitBtn) {
      submitBtn.addEventListener("click", function () {
        if (submitBtn.disabled || !_activeGetPaidEntry) return;
        if (isPendingManualReviewEntry(_activeGetPaidEntry)) {
          openMarkPaidConfirm(_activeGetPaidEntry.invoice);
          return;
        }
        var paymentSel = document.querySelector(
          'el-select[name="paymentMethod"]',
        );
        var paymentValue = getSelectedOptionValue(paymentSel);
        var validMethods = ["payers-card", "bank-account", "paper-check"];
        if (validMethods.indexOf(paymentValue) === -1) return;

        var methodLabels = {
          "payers-card": "Payer's Card",
          "bank-account": "Bank Transfer",
          "paper-check": "Check",
        };

        var txIdEl = document.getElementById("gp-submit-txid");
        var amountEl = document.getElementById("gp-submit-amount");
        var dateEl = document.getElementById("gp-submit-date");
        var methodEl = document.getElementById("gp-submit-method");
        var cardLast4El = document.getElementById("gp-submit-card-last4");
        var cardSectionEl = document.getElementById("gp-submit-card-section");
        var bankRowEl = document.getElementById("gp-submit-bank-row");
        var bankNameEl = document.getElementById("gp-submit-bank-name");
        var checkRowEl = document.getElementById("gp-submit-check-row");
        var checkAddressEl = document.getElementById("gp-submit-check-address");

        var txId =
          "TXN-" +
          String(_activeGetPaidEntry.invoice || "")
            .replace(/[^A-Za-z0-9]/g, "")
            .toUpperCase() +
          "-" +
          Date.now().toString().slice(-6);
        var payerCard =
          _activeGetPaidEntry.details &&
          _activeGetPaidEntry.details.paymentInfo &&
          _activeGetPaidEntry.details.paymentInfo.payerCard;
        var cardLast4 = _activeGetPaidEntry.paymentMethodEnding || "";
        var shouldAdvanceStpAfterPayment =
          paymentValue === "payers-card" && _getPaidStpOptInRequested;
        if (!cardLast4 && payerCard && payerCard.cardNumber)
          cardLast4 = String(payerCard.cardNumber).slice(-4);

        if (txIdEl) txIdEl.textContent = txId;
        if (amountEl)
          amountEl.textContent = formatCurrency(
            _activeGetPaidEntry.amount,
            _activeGetPaidEntry.currency,
          );
        if (dateEl)
          dateEl.textContent = formatDate(_activeGetPaidEntry.dateInitiated);
        if (methodEl)
          methodEl.textContent = gpRawMethod() === "ach-plus" ? "ACH Plus" : methodLabels[paymentValue] || paymentValue;
        // UK / Canada: one row, "Bank account •••• 5615" (same as the onboarding Complete page, Figma Regions file).
        var singleBankRow = (PAGE_CURRENCY === "GBP" || PAGE_CURRENCY === "CAD") && paymentValue === "bank-account";
        if (cardLast4El) cardLast4El.textContent = cardLast4 || "0000";

        // Show card section only for payer's card
        if (cardSectionEl) {
          var showCard = paymentValue === "payers-card";
          cardSectionEl.classList.toggle("hidden", !showCard);
          // R3 "Modal - Confirmation": the card is the payment method, so no "Payment method" row for it.
          var methodRowEl = document.getElementById("gp-submit-method-row");
          if (methodRowEl) {
            methodRowEl.classList.toggle("hidden", showCard);
            methodRowEl.classList.toggle("grid", !showCard);
          }
        }

        // Bank account row
        if (bankRowEl && bankNameEl) {
          if (paymentValue === "bank-account") {
            var bankSel = document.getElementById("gp-bank-account-select");
            var selectedBank =
              bankSel &&
              bankSel.querySelector('el-option[aria-selected="true"]');
            var bankId = selectedBank && selectedBank.getAttribute("value");
            var bankAccounts = _myBusiness && _myBusiness.bankAccounts;
            var bankAccount = null;
            if (bankAccounts && bankId) {
              for (var bi = 0; bi < bankAccounts.length; bi++) {
                if (bankAccounts[bi].id === bankId) {
                  bankAccount = bankAccounts[bi];
                  break;
                }
              }
            }
            bankNameEl.textContent = bankAccount ? bankAccount.displayName : "";
            if (singleBankRow) {
              if (methodEl && bankAccount && bankAccount.last4) methodEl.textContent = "Bank account \u2022\u2022\u2022\u2022 " + bankAccount.last4;
              bankRowEl.classList.add("hidden");
              bankRowEl.classList.remove("grid");
            } else {
              bankRowEl.classList.remove("hidden");
              bankRowEl.classList.add("grid");
            }
          } else {
            bankRowEl.classList.add("hidden");
            bankRowEl.classList.remove("grid");
          }
        }

        // Check address row
        if (checkRowEl && checkAddressEl) {
          if (paymentValue === "paper-check") {
            var checkSel = document.getElementById("gp-check-address-select");
            var selectedCheck =
              checkSel &&
              checkSel.querySelector('el-option[aria-selected="true"]');
            var checkId = selectedCheck && selectedCheck.getAttribute("value");
            var checkAddresses = _myBusiness && _myBusiness.checkAddresses;
            var checkAddr = null;
            if (checkAddresses && checkId) {
              for (var ci = 0; ci < checkAddresses.length; ci++) {
                if (checkAddresses[ci].id === checkId) {
                  checkAddr = checkAddresses[ci];
                  break;
                }
              }
            }
            checkAddressEl.textContent = checkAddr ? checkAddr.displayName : "";
            checkRowEl.classList.remove("hidden");
            checkRowEl.classList.add("grid");
          } else {
            checkRowEl.classList.add("hidden");
            checkRowEl.classList.remove("grid");
          }
        }

        var originalMethodType = String(
          _activeGetPaidEntry.methodType || "",
        ).toLowerCase();
        var selectedMethodType =
          paymentValue === "payers-card"
            ? "card"
            : HAS_CHECK_METHOD && paymentValue === "paper-check"
              ? "check"
              : "ach";
        if (
          originalMethodType === "smart_exchange" &&
          paymentValue === "payers-card"
        ) {
          _activeGetPaidEntry.methodType = "smart_exchange";
          _activeGetPaidEntry.paymentMethod = METHOD_TYPE_LABELS.smart_exchange;
        } else {
          _activeGetPaidEntry.methodType = selectedMethodType;
          _activeGetPaidEntry.paymentMethod =
            getMethodLabelFromType(selectedMethodType);
        }
        _activeGetPaidEntry.status = "paid";
        if (
          _activeGetPaidEntry.details &&
          Array.isArray(_activeGetPaidEntry.details.activityLog)
        ) {
          _activeGetPaidEntry.details.activityLog.push({
            type: "complete",
            date: new Date().toISOString(),
          });
        }
        if (selectedMethodType === "card") {
          var selectedCardLast4 = String(
            _activeGetPaidEntry.paymentMethodEnding || "",
          )
            .replace(/\D/g, "")
            .slice(-4);
          if (selectedCardLast4)
            _activeGetPaidEntry.paymentMethodEnding = selectedCardLast4;
        } else {
          var selectedBank = document.getElementById("gp-bank-account-select");
          var selectedBankOption =
            selectedBank &&
            selectedBank.querySelector('el-option[aria-selected="true"]');
          var selectedBankId =
            selectedBankOption && selectedBankOption.getAttribute("value");
          var selectedBankAccount = null;
          var allBanks = _myBusiness && _myBusiness.bankAccounts;
          if (allBanks && selectedBankId) {
            for (var sb = 0; sb < allBanks.length; sb++) {
              if (allBanks[sb].id === selectedBankId) {
                selectedBankAccount = allBanks[sb];
                break;
              }
            }
          }
          var bankLast4 = getDigits(
            selectedBankAccount &&
              (selectedBankAccount.last4 ||
                selectedBankAccount.accountNumber ||
                selectedBankAccount.maskedAccount ||
                ""),
          ).slice(-4);
          if (bankLast4) _activeGetPaidEntry.paymentMethodEnding = bankLast4;
        }
        writeExchangeEntryOverride(_activeGetPaidEntry.invoice, {
          status: _activeGetPaidEntry.status,
          methodType: _activeGetPaidEntry.methodType,
          paymentMethod: _activeGetPaidEntry.paymentMethod,
          paymentMethodEnding: _activeGetPaidEntry.paymentMethodEnding,
          details: {
            activityLog:
              _activeGetPaidEntry.details &&
              Array.isArray(_activeGetPaidEntry.details.activityLog)
                ? _activeGetPaidEntry.details.activityLog
                : [],
          },
        });

        refreshTableForActiveTab();
        if (
          shouldAdvanceStpAfterPayment &&
          window.STPState &&
          typeof window.STPState.setStpStep === "function"
        ) {
          window.STPState.setStpStep("bank_verification_required");
          _getPaidStpOptInRequested = false;
          updateGetPaidStpInlineUi();
        }
        applyPaidGetPaidPanelState(_activeGetPaidEntry);
        var updatedActivityEl = document.getElementById("gp-activity-content");
        if (updatedActivityEl)
          updatedActivityEl.innerHTML =
            buildGetPaidActivityLog(_activeGetPaidEntry);
        populateGetPaidCardModal(_activeGetPaidEntry);
        showTopActionToast("Payment marked as paid.");

        var dialog = document.getElementById("gp-submit-success-dialog");
        if (dialog && typeof dialog.showModal === "function")
          dialog.showModal();
      });
    }

    function openMarkPaidConfirm(invoice, options) {
      var normalizedInvoice = String(invoice || "").trim();
      if (!normalizedInvoice) return;
      pendingMarkPaidInvoice = normalizedInvoice;
      pendingMarkPaidCloseCardDialog = !!(
        options && options.closeCardDetailsDialog
      );
      var dialog = document.getElementById("gp-mark-paid-confirm-dialog");
      if (dialog && typeof dialog.showModal === "function" && !dialog.open) {
        dialog.showModal();
      }
    }

    function applyPendingMarkPaid() {
      if (!pendingMarkPaidInvoice) return;
      var targetEntry = findEntryByInvoice(pendingMarkPaidInvoice);
      if (targetEntry) {
        targetEntry.status = "paid";
        if (
          targetEntry.details &&
          Array.isArray(targetEntry.details.activityLog)
        ) {
          targetEntry.details.activityLog.push({
            type: "complete",
            date: new Date().toISOString(),
          });
        }
        writeExchangeEntryOverride(targetEntry.invoice, {
          status: targetEntry.status,
          methodType: targetEntry.methodType,
          paymentMethod: targetEntry.paymentMethod,
          paymentMethodEnding: targetEntry.paymentMethodEnding,
          details: {
            activityLog:
              targetEntry.details &&
              Array.isArray(targetEntry.details.activityLog)
                ? targetEntry.details.activityLog
                : [],
          },
        });
        refreshTableForActiveTab();
        if (
          _activeGetPaidEntry &&
          String(_activeGetPaidEntry.invoice || "") ===
            String(targetEntry.invoice || "")
        ) {
          _activeGetPaidEntry = targetEntry;
          applyPaidGetPaidPanelState(targetEntry);
          var updatedActivityEl = document.getElementById(
            "gp-activity-content",
          );
          if (updatedActivityEl)
            updatedActivityEl.innerHTML = buildGetPaidActivityLog(targetEntry);
          populateGetPaidCardModal(targetEntry);
        }
        showTopActionToast("Payment marked as paid.");
        // Page hook (STP walkthrough: the case card was processed).
        var markedPaidHook = (window.EXCHANGES_TABLE_CONFIG || {})
          .onMarkedPaid;
        if (typeof markedPaidHook === "function") markedPaidHook(targetEntry);
      }
      if (pendingMarkPaidCloseCardDialog) {
        var cardDialog = document.getElementById("gp-card-details-dialog");
        if (
          cardDialog &&
          cardDialog.open &&
          typeof cardDialog.close === "function"
        )
          cardDialog.close();
      }
      pendingMarkPaidInvoice = "";
      pendingMarkPaidCloseCardDialog = false;
    }

    function openDeclineConfirm(invoice) {
      var normalizedInvoice = String(invoice || "").trim();
      if (!normalizedInvoice) return;
      pendingDeclineInvoice = normalizedInvoice;
      var dialog = document.getElementById("gp-decline-confirm-dialog");
      var clientEl = document.getElementById("gp-decline-client");
      var targetEntry = findEntryByInvoice(normalizedInvoice);
      if (clientEl) clientEl.textContent = (targetEntry && targetEntry.customer) || "the client";
      resetDeclineForm();
      if (dialog && typeof dialog.showModal === "function" && !dialog.open) {
        dialog.showModal();
      }
    }

    var DECLINE_NOTE_MIN = 10;
    var DECLINE_NOTE_MAX = 255;

    function getDeclineSelect() {
      return document.querySelector('el-select[name="declineReason"]');
    }

    function getDeclineReasonValue() {
      var sel = getDeclineSelect();
      var opt = sel && sel.querySelector('el-option[aria-selected="true"]');
      return opt ? String(opt.getAttribute("value") || "") : "";
    }

    function setDeclineError(field, message) {
      var isReason = field === "reason";
      var errEl = document.getElementById(isReason ? "gp-decline-reason-error" : "gp-decline-note-error");
      var control = isReason
        ? document.querySelector('#gp-decline-reason-select > button')
        : document.getElementById("gp-decline-reason");
      var icon = document.getElementById("gp-decline-reason-error-icon");
      if (errEl) {
        errEl.textContent = message || "";
        errEl.classList.toggle("hidden", !message);
      }
      if (control) {
        if (message) control.setAttribute("aria-invalid", "true");
        else control.removeAttribute("aria-invalid");
      }
      if (isReason && icon) icon.classList.toggle("hidden", !message);
    }

    function getDeclineNoteError(reasonValue, note) {
      var trimmed = String(note || "").trim();
      if (reasonValue === "Other" && !trimmed) return "Additional Note is required.";
      if (trimmed && (reasonValue === "Other" && trimmed.length < DECLINE_NOTE_MIN || trimmed.length > DECLINE_NOTE_MAX)) {
        return "Enter a minimum of " + DECLINE_NOTE_MIN + " and a maximum of " + DECLINE_NOTE_MAX + " characters.";
      }
      return "";
    }

    function syncDeclineNoteOptional() {
      var optionalEl = document.getElementById("gp-decline-note-optional");
      if (optionalEl) optionalEl.classList.toggle("hidden", getDeclineReasonValue() === "Other");
    }

    function resetDeclineForm() {
      var noteEl = document.getElementById("gp-decline-reason");
      var sel = getDeclineSelect();
      if (noteEl) noteEl.value = "";
      if (sel) {
        sel.querySelectorAll("el-option").forEach(function (opt) { opt.removeAttribute("aria-selected"); });
        var content = sel.querySelector("el-selectedcontent");
        if (content) content.innerHTML = '<span class="truncate text-gray-400 dark:text-gray-500">Select the reason</span>';
      }
      setDeclineError("reason", "");
      setDeclineError("note", "");
      syncDeclineNoteOptional();
    }

    function declinePendingPayment(invoice, reason) {
      var normalizedInvoice = String(invoice || "").trim();
      var normalizedReason = String(reason || "").trim();
      if (!normalizedInvoice || !normalizedReason) return;
      var targetEntry = findEntryByInvoice(normalizedInvoice);
      if (!targetEntry) return;
      targetEntry.status = "declined";
      if (targetEntry.details)
        targetEntry.details.declineReason = normalizedReason;
      if (
        targetEntry.details &&
        Array.isArray(targetEntry.details.activityLog)
      ) {
        targetEntry.details.activityLog.push({
          user: "You",
          action: "declined the payment",
          comment: normalizedReason,
          date: new Date().toISOString(),
          type: "failed",
        });
      }
      writeExchangeEntryOverride(targetEntry.invoice, {
        status: targetEntry.status,
        methodType: targetEntry.methodType,
        paymentMethod: targetEntry.paymentMethod,
        paymentMethodEnding: targetEntry.paymentMethodEnding,
        details: {
          activityLog:
            targetEntry.details &&
            Array.isArray(targetEntry.details.activityLog)
              ? targetEntry.details.activityLog
              : [],
          declineReason: normalizedReason,
        },
      });
      refreshTableForActiveTab();
      if (
        _activeGetPaidEntry &&
        String(_activeGetPaidEntry.invoice || "") === normalizedInvoice
      ) {
        _activeGetPaidEntry = targetEntry;
        syncGetPaidHeaderStatus(targetEntry);
        syncGetPaidDeclineMessage(targetEntry);
        var submitBtn = document.getElementById("gp-submit-btn");
        var declineBtn = document.getElementById("gp-decline-btn");
        if (submitBtn) submitBtn.classList.add("hidden");
        if (declineBtn) {
          declineBtn.classList.add("hidden");
          declineBtn.removeAttribute("data-decline-invoice");
        }
        var updatedActivityEl = document.getElementById("gp-activity-content");
        if (updatedActivityEl)
          updatedActivityEl.innerHTML = buildGetPaidActivityLog(targetEntry);
      }
      showTopActionToast("Payment declined.");
    }

    var markPaidConfirmDialog = document.getElementById(
      "gp-mark-paid-confirm-dialog",
    );
    var markPaidConfirmBtn = document.getElementById(
      "gp-mark-paid-confirm-btn",
    );
    if (markPaidConfirmBtn) {
      markPaidConfirmBtn.addEventListener("click", function () {
        applyPendingMarkPaid();
        if (
          markPaidConfirmDialog &&
          markPaidConfirmDialog.open &&
          typeof markPaidConfirmDialog.close === "function"
        ) {
          markPaidConfirmDialog.close();
        }
      });
    }
    if (markPaidConfirmDialog) {
      markPaidConfirmDialog.addEventListener("close", function () {
        pendingMarkPaidInvoice = "";
        pendingMarkPaidCloseCardDialog = false;
      });
    }

    var declineConfirmDialog = document.getElementById("gp-decline-confirm-dialog");
    var declineConfirmBtn = document.getElementById("gp-decline-confirm-btn");
    var declineReasonEl = document.getElementById("gp-decline-reason");
    var declineSelectEl = getDeclineSelect();
    if (declineSelectEl) {
      var declineSelectObserver = new MutationObserver(function () {
        if (getDeclineReasonValue()) setDeclineError("reason", "");
        syncDeclineNoteOptional();
        // Leaving "Other" makes the note optional again, so drop a stale note error.
        if (!getDeclineNoteError(getDeclineReasonValue(), declineReasonEl ? declineReasonEl.value : "")) setDeclineError("note", "");
      });
      declineSelectEl.querySelectorAll("el-option").forEach(function (opt) {
        declineSelectObserver.observe(opt, { attributes: true, attributeFilter: ["aria-selected"] });
      });
    }
    if (declineReasonEl) {
      declineReasonEl.addEventListener("input", function () {
        var noteEl = document.getElementById("gp-decline-note-error");
        // Clear the error once the text becomes valid; show nothing new while typing.
        if (noteEl && !noteEl.classList.contains("hidden") && !getDeclineNoteError(getDeclineReasonValue(), declineReasonEl.value)) {
          setDeclineError("note", "");
        }
      });
    }
    if (declineConfirmBtn) {
      declineConfirmBtn.addEventListener("click", function () {
        var reasonValue = getDeclineReasonValue();
        var note = declineReasonEl ? String(declineReasonEl.value || "").trim() : "";
        var noteError = getDeclineNoteError(reasonValue, note);
        setDeclineError("reason", reasonValue ? "" : "Reason is required.");
        setDeclineError("note", noteError);
        if (!reasonValue || noteError) return;
        declinePendingPayment(pendingDeclineInvoice, note ? reasonValue + ": " + note : reasonValue);
        pendingDeclineInvoice = "";
        if (declineConfirmDialog && declineConfirmDialog.open && typeof declineConfirmDialog.close === "function") {
          declineConfirmDialog.close();
        }
      });
    }
    if (declineConfirmDialog) {
      declineConfirmDialog.addEventListener("close", function () {
        pendingDeclineInvoice = "";
        resetDeclineForm();
      });
    }

    // "Get Paid" button clicks (delegated — buttons are rendered dynamically)
    document.addEventListener("click", function (e) {
      var viewDetailsLink = e.target.closest("[data-view-details-invoice]");
      if (viewDetailsLink) {
        e.preventDefault();
        var invoiceForDetails = viewDetailsLink.getAttribute(
          "data-view-details-invoice",
        );
        if (invoiceForDetails) setGuideSelectedInvoice(invoiceForDetails);
        var detailsEntry = findEntryByInvoice(invoiceForDetails);
        if (detailsEntry && detailsEntry.methodType !== "card") return;
        if (detailsEntry) openCardDetailsModalForEntry(detailsEntry);
        if (actionGuideState.active) {
          if (actionGuideState.step === 2) goToGuideStep3();
          else if (actionGuideState.step !== 3) closeActionColumnGuide();
        }
        return;
      }

      var viewCardLink = e.target.closest("[data-view-card-invoice]");
      if (viewCardLink) {
        e.preventDefault();
        var cardEntry = findEntryByInvoice(
          viewCardLink.getAttribute("data-view-card-invoice"),
        );
        if (cardEntry) openCardDetailsModalForEntry(cardEntry);
        return;
      }

      var markPaidBtn = e.target.closest(
        "#gp-card-mark-paid-btn[data-mark-paid-invoice]",
      );
      if (markPaidBtn) {
        e.preventDefault();
        var invoiceFromModal = markPaidBtn.getAttribute(
          "data-mark-paid-invoice",
        );
        openMarkPaidConfirm(invoiceFromModal, { closeCardDetailsDialog: true });
        return;
      }

      var markPaidLink = e.target.closest("[data-mark-paid-invoice]");
      if (markPaidLink) {
        e.preventDefault();
        var invoiceToMark = markPaidLink.getAttribute("data-mark-paid-invoice");
        openMarkPaidConfirm(invoiceToMark);
        return;
      }

      var declineLink = e.target.closest("[data-decline-invoice]");
      if (declineLink) {
        e.preventDefault();
        var invoiceToDecline = declineLink.getAttribute("data-decline-invoice");
        openDeclineConfirm(invoiceToDecline);
        return;
      }

      var btn = e.target.closest("[data-get-paid-invoice]");
      if (!btn) return;
      e.preventDefault();
      var invoice = btn.getAttribute("data-get-paid-invoice");
      var entry = null;
      for (var i = 0; i < paginationState.sourceEntries.length; i++) {
        if (paginationState.sourceEntries[i].invoice === invoice) {
          entry = paginationState.sourceEntries[i];
          break;
        }
      }
      if (entry) openGetPaidPanel(entry);
    });

    // Browser back/forward — reopen or close panel based on URL
    window.addEventListener("popstate", function () {
      _suppressUrlUpdate = true;
      var params = new URLSearchParams(location.search);
      if (params.get("view") === "get-paid") {
        var invoiceId = params.get("id");
        for (var i = 0; i < paginationState.sourceEntries.length; i++) {
          if (paginationState.sourceEntries[i].invoice === invoiceId) {
            openGetPaidPanel(paginationState.sourceEntries[i]);
            break;
          }
        }
      } else {
        closeGetPaidPanel();
      }
      _suppressUrlUpdate = false;
    });
  }

  // ── Review Modal ──

  function initReviewModal() {
    var markReadBtn = document.getElementById("gp-mark-read-btn");
    if (!markReadBtn) return;

    var activeAttachIdx = null;

    document.addEventListener("click", function (e) {
      var trigger = e.target.closest(
        ".gp-review-trigger, .gp-review-name-trigger",
      );
      if (trigger) {
        activeAttachIdx = trigger.getAttribute("data-attach-idx");
        var isDeclined = !!(
          _activeGetPaidEntry && _activeGetPaidEntry.status === "declined"
        );
        markReadBtn.textContent = isDeclined ? "Close" : "I have read";
        markReadBtn.className = isDeclined
          ? "inline-flex cursor-pointer items-center justify-center rounded-md bg-white px-2.5 py-1.5 text-sm font-semibold text-gray-700 shadow-xs ring-1 ring-inset ring-gray-300 hover:bg-gray-50 dark:bg-white/5 dark:text-white dark:ring-white/10 dark:hover:bg-white/10"
          : "inline-flex cursor-pointer items-center justify-center rounded-md bg-blue-600 px-2.5 py-1.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600";
      }
    });

    markReadBtn.addEventListener("click", function () {
      if (_activeGetPaidEntry && _activeGetPaidEntry.status === "declined") {
        activeAttachIdx = null;
        return;
      }
      if (activeAttachIdx === null) return;
      var btn = document.querySelector(
        '.gp-review-trigger[data-attach-idx="' + activeAttachIdx + '"]',
      );
      var status = document.getElementById(
        "gp-attach-" + activeAttachIdx + "-status",
      );
      if (btn) {
        btn.classList.add("hidden");
        btn.classList.remove("inline-flex");
        btn.style.display = "none";
      }
      if (status) {
        status.classList.remove("hidden");
        var checkbox = status.querySelector('input[type="checkbox"]');
        if (checkbox) checkbox.checked = true;
      }
      activeAttachIdx = null;
      updateGetPaidStepStates();
    });
  }

  // ── Signature Modal ──

  function initSignatureModal() {
    var canvas = document.getElementById("gp-signature-canvas");
    if (!canvas) return;

    var ctx = canvas.getContext("2d");
    var clearBtn = document.getElementById("gp-clear-signature");
    var signBtn = document.getElementById("gp-sign-btn");
    var tabDraw = document.getElementById("gp-tab-draw");
    var tabType = document.getElementById("gp-tab-type");
    var typeWrap = document.getElementById("gp-type-input-wrap");
    var fullNameInput = document.getElementById("gp-fullName");
    var sigDialog = document.getElementById("gp-signature-dialog");

    var isDrawing = false;
    var hasSignature = false;
    var sigMode = "draw";

    function getInkColor() {
      return (
        getComputedStyle(canvas).getPropertyValue("--gp-ink-color").trim() ||
        "#111827"
      );
    }

    function setCanvasSize() {
      var ratio = window.devicePixelRatio || 1;
      var bounds = canvas.getBoundingClientRect();
      canvas.width = Math.floor(bounds.width * ratio);
      canvas.height = Math.floor(bounds.height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = getInkColor();
      if (sigMode === "type" && fullNameInput)
        drawTypedSig(fullNameInput.value || "");
    }

    function updateSignBtn() {
      if (signBtn) signBtn.disabled = !hasSignature;
    }

    function clearCanvas() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }

    function getPoint(e) {
      var rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function drawTypedSig(text) {
      clearCanvas();
      var safe = (text || "").trim();
      if (!safe) {
        hasSignature = false;
        updateSignBtn();
        return;
      }
      ctx.save();
      ctx.fillStyle = getInkColor();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      var maxWidth = canvas.getBoundingClientRect().width - 48;
      var fontSize = 72;
      while (fontSize > 24) {
        ctx.font = fontSize + "px 'Meow Script', cursive";
        if (ctx.measureText(safe).width <= maxWidth) break;
        fontSize -= 2;
      }
      ctx.fillText(
        safe,
        canvas.getBoundingClientRect().width / 2,
        canvas.getBoundingClientRect().height / 2,
      );
      ctx.restore();
      hasSignature = true;
      updateSignBtn();
    }

    function setMode(nextMode) {
      sigMode = nextMode;
      if (sigMode === "draw") {
        if (tabDraw) {
          tabDraw.className =
            "cursor-pointer rounded-md bg-gray-100 px-3 py-2 text-base leading-6 font-semibold text-gray-900 dark:bg-white/10 dark:text-white";
          tabDraw.setAttribute("aria-current", "page");
        }
        if (tabType) {
          tabType.className =
            "cursor-pointer rounded-md px-3 py-2 text-base leading-6 font-semibold text-gray-700 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white";
          tabType.removeAttribute("aria-current");
        }
        if (typeWrap) typeWrap.classList.add("hidden");
        canvas.style.pointerEvents = "auto";
      } else {
        if (tabType) {
          tabType.className =
            "cursor-pointer rounded-md bg-gray-100 px-3 py-2 text-base leading-6 font-semibold text-gray-900 dark:bg-white/10 dark:text-white";
          tabType.setAttribute("aria-current", "page");
        }
        if (tabDraw) {
          tabDraw.className =
            "cursor-pointer rounded-md px-3 py-2 text-base leading-6 font-semibold text-gray-700 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white";
          tabDraw.removeAttribute("aria-current");
        }
        if (typeWrap) typeWrap.classList.remove("hidden");
        canvas.style.pointerEvents = "none";
        drawTypedSig(fullNameInput ? fullNameInput.value || "" : "");
      }
    }

    if (tabDraw)
      tabDraw.addEventListener("click", function () {
        setMode("draw");
      });
    if (tabType)
      tabType.addEventListener("click", function () {
        setMode("type");
      });

    if (fullNameInput) {
      fullNameInput.addEventListener("input", function (e) {
        if (sigMode !== "type") return;
        drawTypedSig(e.target.value);
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        clearCanvas();
        hasSignature = false;
        updateSignBtn();
        if (sigMode === "type" && fullNameInput) fullNameInput.value = "";
      });
    }

    canvas.addEventListener("pointerdown", function (e) {
      if (sigMode !== "draw") return;
      e.preventDefault();
      isDrawing = true;
      ctx.strokeStyle = getInkColor();
      var p = getPoint(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
    });
    canvas.addEventListener("pointermove", function (e) {
      if (sigMode !== "draw" || !isDrawing) return;
      e.preventDefault();
      var p = getPoint(e);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      if (!hasSignature) {
        hasSignature = true;
        updateSignBtn();
      }
    });
    canvas.addEventListener("pointerup", function () {
      if (sigMode === "draw") {
        isDrawing = false;
        ctx.closePath();
      }
    });
    canvas.addEventListener("pointerleave", function () {
      if (sigMode === "draw") {
        isDrawing = false;
        ctx.closePath();
      }
    });
    canvas.addEventListener("pointercancel", function () {
      if (sigMode === "draw") {
        isDrawing = false;
        ctx.closePath();
      }
    });

    // Reset + resize canvas on open; reset only on close
    function resetSigState() {
      clearCanvas();
      hasSignature = false;
      if (fullNameInput) fullNameInput.value = "";
      updateSignBtn();
      setMode("draw");
    }

    if (sigDialog) {
      new MutationObserver(function (mutations) {
        mutations.forEach(function (m) {
          if (m.attributeName !== "open") return;
          if (sigDialog.hasAttribute("open")) {
            resetSigState();
            setTimeout(setCanvasSize, 30);
          } else {
            resetSigState();
          }
        });
      }).observe(sigDialog, { attributes: true });
    }

    if (signBtn) {
      signBtn.addEventListener("click", function () {
        if (signBtn.disabled) return;
        if (sigDialog) sigDialog.close();
        var trigger = document.getElementById("gp-signature-trigger");
        var badge = document.getElementById("gp-signed-badge");
        if (trigger) trigger.classList.add("hidden");
        if (badge) badge.classList.remove("hidden");
        clearCanvas();
        hasSignature = false;
        updateGetPaidStepStates();
      });
    }

    setCanvasSize();
    updateSignBtn();
    setMode("draw");
  }

  function copyTextFallback(text, triggerEl) {
    if (!text) return;
    if (window.copyTextWithFeedback) {
      window.copyTextWithFeedback(text, triggerEl);
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(function () {
          if (window.showCopiedTooltip) window.showCopiedTooltip(triggerEl);
        })
        .catch(function () {});
      return;
    }
    var textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "readonly");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    var copied = false;
    try {
      copied = document.execCommand("copy");
    } catch (err) {}
    document.body.removeChild(textarea);
    if (copied && window.showCopiedTooltip) window.showCopiedTooltip(triggerEl);
  }

  function initSubmitSuccessModalCopy() {
    var cardDialog = document.getElementById("gp-card-details-dialog");
    if (!cardDialog) return;
    var pairs = [
      {
        valueId: "gp-vc-full-number",
        selector: '[data-copy-id="gp-vc-full-number"]',
      },
      {
        valueId: "gp-vc-full-expiry",
        selector: '[data-copy-id="gp-vc-full-expiry"]',
      },
      { valueId: "gp-vc-cvc2", selector: '[data-copy-id="gp-vc-cvc2"]' },
    ];
    pairs.forEach(function (item) {
      var valueEl = document.getElementById(item.valueId);
      var btn = cardDialog.querySelector(item.selector);
      if (!valueEl || !btn) return;
      btn.addEventListener("click", function (event) {
        event.preventDefault();
        event.stopPropagation();
        var text = String(valueEl.textContent || "").trim();
        if (!text) return;
        copyTextFallback(text, btn);
      });
    });
  }

  function initCardDetailsDialogGuards() {
    var cardDialog = document.getElementById("gp-card-details-dialog");
    if (
      !cardDialog ||
      cardDialog.getAttribute("data-outside-close-guard") === "true"
    )
      return;
    cardDialog.setAttribute("data-outside-close-guard", "true");

    // Keep this modal dismissible only via explicit controls (close button / commands).
    cardDialog.addEventListener("cancel", function (event) {
      event.preventDefault();
    });

    function isCardDialogBackdropInteraction(event) {
      var target = event.target;
      if (!target || typeof target.closest !== "function") return false;
      if (!cardDialog.open) return false;
      if (target.closest("[data-guide-tooltip-host]")) return false;
      if (target === cardDialog) return true;
      if (target.closest("el-dialog-panel")) return false;
      if (target.closest("el-dialog-backdrop")) return true;
      return cardDialog.contains(target);
    }

    function swallowBackdropInteraction(event) {
      if (!isCardDialogBackdropInteraction(event)) return;
      event.preventDefault();
      event.stopPropagation();
      if (typeof event.stopImmediatePropagation === "function")
        event.stopImmediatePropagation();
    }

    cardDialog.addEventListener(
      "pointerdown",
      swallowBackdropInteraction,
      true,
    );
    cardDialog.addEventListener("click", swallowBackdropInteraction, true);

    // Some dialog wrapper implementations emit light-dismiss from elements outside <dialog>.
    // Guard globally while this specific dialog is open so only explicit close controls can dismiss.
    function swallowOutsidePanelInteraction(event) {
      if (!cardDialog.open) return;
      var target = event.target;
      if (!target || typeof target.closest !== "function") return;
      var cardDialogHost = cardDialog.closest("el-dialog");
      if (target.closest("[data-guide-tooltip-host]")) return;
      if (
        target.closest('[command="close"][commandfor="gp-card-details-dialog"]')
      )
        return;
      if (target.closest("#gp-card-mark-paid-btn")) return;
      if (target.closest("#gp-card-details-dialog el-dialog-panel")) return;
      if (target.closest("#gp-card-details-dialog [data-copy-id]")) return;
      if (target.closest("#gp-card-how-toggle")) return;

      var inCardDialog = !!target.closest("#gp-card-details-dialog");
      var inCardDialogHost = !!(
        cardDialogHost && cardDialogHost.contains(target)
      );
      if (!inCardDialog && !inCardDialogHost) return;

      event.preventDefault();
      event.stopPropagation();
      if (typeof event.stopImmediatePropagation === "function")
        event.stopImmediatePropagation();
    }

    document.addEventListener(
      "pointerdown",
      swallowOutsidePanelInteraction,
      true,
    );
    document.addEventListener("click", swallowOutsidePanelInteraction, true);
  }

  // ── Init ──

  function init() {
    var table = document.getElementById(TABLE_ID);
    if (!table) return;
    var initialLoadStartedAt = Date.now();
    initialTableLoadingState.active = true;
    renderTabSwitchSkeleton();
    initTabBadges();
    initTableFilterDropdown();
    initManageColumnsModal();
    initGetPaidPanel();
    initGetPaidCardDetailsTrigger();
    initCardDetailsHowItWorksToggle();
    initReviewModal();
    initSignatureModal();
    initSubmitSuccessModalCopy();
    initCardDetailsDialogGuards();
    initTableRefreshButton();
    initGpRefreshButton();
    initTableSearchInput();
    var shouldOpenActionGuide = shouldShowActionColumnGuide();
    if (shouldOpenActionGuide) removeGuideUrlParam();

    if (window.STPState && typeof window.STPState.subscribe === "function") {
      window.STPState.subscribe(function () {
        if (
          !paginationState.sourceEntries ||
          !paginationState.sourceEntries.length
        )
          return;
        updateGetPaidStpInlineUi();
        refreshTableForActiveTab();
      });
    }

    // A page with its own dataset (the Consumer Portal) uses only the payee
    // details in that file; the supplier's shared banks and addresses aren't its.
    var ownDataOnly = !!PAGE_CONFIG.dataset;
    Promise.all([
      fetchExchangesData(),
      ownDataOnly
        ? Promise.resolve({ bankAccounts: [] })
        : fetchPaymentPreferencesData().catch(function () {
            return { bankAccounts: [] };
          }),
      ownDataOnly
        ? Promise.resolve([])
        : fetchCheckAddressesData().catch(function () {
            return [];
          }),
      ownDataOnly
        ? Promise.resolve([])
        : fetchBankAccountsData().catch(function () {
            return [];
          }),
      ownDataOnly
        ? Promise.resolve([])
        : fetchCustomersData().catch(function () {
            return [];
          }),
      !ownDataOnly && typeof window.getMyCompanyProfile === "function"
        ? window.getMyCompanyProfile().catch(function () {
            return null;
          })
        : Promise.resolve(null),
    ])
      .then(function (results) {
        var result = results[0];
        var paymentPreferencesData = results[1];
        var sharedCheckAddresses = results[2];
        var sharedBankAccounts = results[3];
        var customers = results[4];
        var myCompanyProfile = results[5];
        var columns = result.columns;
        var entries = result.entries;
        _myBusiness = mergeMyBusinessProfile(
          result.myBusiness || {},
          myCompanyProfile,
        );
        if (sharedCheckAddresses && sharedCheckAddresses.length) {
          _myBusiness.checkAddresses = sharedCheckAddresses;
        }
        var preferredBankAccounts =
          paymentPreferencesData && paymentPreferencesData.bankAccounts
            ? paymentPreferencesData.bankAccounts
            : [];
        if (sharedBankAccounts && sharedBankAccounts.length) {
          _myBusiness.bankAccounts = mergeBankAccounts(
            _myBusiness.bankAccounts,
            sharedBankAccounts,
          );
        } else if (preferredBankAccounts.length) {
          _myBusiness.bankAccounts = mergeBankAccounts(
            _myBusiness.bankAccounts,
            preferredBankAccounts,
          );
        } else {
          _myBusiness.bankAccounts = mergeBankAccounts(
            _myBusiness.bankAccounts,
            [],
          );
        }
        if (!_myBusiness.id) _myBusiness.id = "my-business";
        _customers =
          Array.isArray(customers) && customers.length
            ? customers
            : (result.customers || []) // a page with its own dataset carries its customers (UK portal)
                .map(normalizeCustomer)
                .filter(Boolean);
        paginationState.sourceEntries = entries;
        updateTabBadges(entries);
        var initialFilteredEntries = getVisibleEntriesForActiveTab();

        refreshStickyAction = initStickyAction(table);

        function afterInitialTableRender() {
          syncTableFilterUi();
          refreshStickyAction();

          // Auto-open Get Paid panel if URL contains ?view=get-paid&id=...
          var params = new URLSearchParams(location.search);
          if (shouldOpenActionGuide) {
            startActionColumnGuide();
          }
          // Demo deep link: ?expand=<invoice> opens that row's details (e.g. ?tab=paid&expand=MV-3302 for the
          // Paid Benefits locked documents). Only rows on the first page.
          var expandId = params.get("expand");
          if (expandId) {
            var expandRow = table.querySelector('tr[data-row][data-invoice="' + expandId.replace(/"/g, "") + '"]');
            var expandBtn = expandRow && expandRow.querySelector("[data-row-toggle]");
            if (expandBtn && expandBtn.getAttribute("aria-expanded") !== "true") {
              toggleRow(expandBtn);
              expandRow.scrollIntoView({ block: "center", behavior: "auto" });
            }
          }
          if (params.get("view") === "get-paid") {
            var invoiceId = params.get("id");
            for (var j = 0; j < paginationState.sourceEntries.length; j++) {
              if (paginationState.sourceEntries[j].invoice === invoiceId) {
                _suppressUrlUpdate = true;
                openGetPaidPanel(paginationState.sourceEntries[j]);
                _suppressUrlUpdate = false;
                break;
              }
            }
          }
        }

        if (columns) {
          paginationState.allColumns = columns;
          paginationState.columns = getRenderableColumns(columns);
          paginationState.allEntries = initialFilteredEntries;
          paginationState.totalItems = initialFilteredEntries.length;
          paginationState.currentPage = 1;
          if (initialTableLoadingState.timer) {
            clearTimeout(initialTableLoadingState.timer);
            initialTableLoadingState.timer = null;
          }
          var elapsed = Date.now() - initialLoadStartedAt;
          var remaining = Math.max(0, INITIAL_TABLE_SKELETON_MS - elapsed);
          initialTableLoadingState.active = remaining > 0;
          renderTabSwitchSkeleton();
          if (remaining > 0) {
            initialTableLoadingState.timer = window.setTimeout(function () {
              initialTableLoadingState.active = false;
              initialTableLoadingState.timer = null;
              renderTable(
                table,
                paginationState.allColumns,
                initialFilteredEntries,
              );
              afterInitialTableRender();
            }, remaining);
          } else {
            initialTableLoadingState.active = false;
            renderTable(
              table,
              paginationState.allColumns,
              initialFilteredEntries,
            );
            afterInitialTableRender();
          }
        } else {
          attachToggleListeners(table);
          afterInitialTableRender();
        }
      })
      .catch(function (error) {
        console.error("Failed to load exchanges data:", error);
        updateTabBadges([]);
      });
  }


  // ── Export (format menu, table-export.js) ──
  // Every filtered + sorted row of the active tab, the visible data columns,
  // cell text as rendered (badges / icons reduced to their text).
  function exportCellText(html) {
    var box = document.createElement("div");
    box.innerHTML = html == null ? "" : String(html);
    box.querySelectorAll(".sr-only, svg, img").forEach(function (n) {
      n.remove();
    });
    return box.textContent.replace(/\s+/g, " ").trim();
  }
  function getExportData() {
    var cols = (paginationState.columns || []).filter(function (c) {
      return c && c.type !== "expand" && c.type !== "action" && c.type !== "select" && (c.label || c.key);
    });
    var tab = document.querySelector('nav[aria-label="Tabs"] [aria-current="page"] span');
    var label = tab ? tab.textContent.trim() : "";
    return {
      columns: cols.map(function (c) {
        return c.label || c.key;
      }),
      label: label,
      title: "SMART Exchange payments" + (label ? " — " + label : ""),
      rows: (paginationState.allEntries || []).map(function (entry) {
        return cols.map(function (c) {
          return exportCellText(renderCellValue(c, entry));
        });
      }),
    };
  }
  var exportButton = document.getElementById("sx-export-btn");
  if (exportButton && window.TableExport) {
    window.TableExport.attach(exportButton, { name: "smart-exchange", getData: getExportData });
  }

  // Expanded rows show Account Details unmasked by default, no Reveal Details button (user 2026-12-18).
  // Uses the table's own reveal handler once, so values, copy buttons and icons stay in the revealed state.
  (function autoRevealAccountDetails() {
    function run(root) {
      root.querySelectorAll('#exchanges-table [data-ach-reveal-toggle]:not([data-auto-revealed])').forEach(function (btn) {
        btn.setAttribute("data-auto-revealed", "");
        if (btn.getAttribute("data-revealed") !== "true") btn.click();
        btn.hidden = true;
        var cell = btn.parentElement;
        if (cell && cell.children.length === 2 && cell.firstElementChild.tagName === "SPAN" && !cell.firstElementChild.textContent.trim()) cell.hidden = true;
      });
    }
    function start() {
      run(document);
      new MutationObserver(function () { run(document); }).observe(document.body, { childList: true, subtree: true });
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
  })();

  window.initSmartExchangePage = init;
  init();
})();
