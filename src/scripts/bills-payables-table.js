/**
 * bills-payables-table.js
 * Data-driven table renderer for Bills and Payables page.
 */

(function () {
  "use strict";

  var JSON_PATH_FALLBACKS =
    window.__BP_JSON_PATHS && window.__BP_JSON_PATHS.length
      ? window.__BP_JSON_PATHS
      : [
          "../../../src/data/bills-payables.json",
          "/src/data/bills-payables.json",
          "./src/data/bills-payables.json",
        ];
  var PAYEES_PATH_FALLBACKS =
    window.__BP_PAYEES_PATHS && window.__BP_PAYEES_PATHS.length
      ? window.__BP_PAYEES_PATHS
      : [
          "../../../src/data/payees.json",
          "/src/data/payees.json",
          "./src/data/payees.json",
        ];
  var PAYABLE_ROW_OVERRIDES_STORAGE_KEY = "bp-row-overrides-v1";
  var PAY_PAGE_VIEW_CONTEXT_STORAGE_KEY = "bp-pay-page-view-context-v1";
  var ORIGINATION_ACCOUNTS_STORAGE_KEY = "bp-origination-accounts-v1";
  var SMART_DISBURSE_PENDING_STATUS_LABEL = "Pending Payee Action";

  var DEFAULT_PAGE_SIZE = 10;
  var PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
  var TAB_SWITCH_SKELETON_MS = 500;
  var INITIAL_TABLE_SKELETON_MS = 500;
  var MANUAL_REFRESH_SKELETON_MS = 1000;
  var SEARCH_SKELETON_MS = 200;
  var FILTER_APPLY_SKELETON_MIN_MS = 100;
  var FILTER_APPLY_SKELETON_MAX_MS = 400;

  var TAB_LABELS = {
    ready_to_pay: "Ready to Pay",
    in_progress: "In Progress",
    paid: "Paid",
    exception: "Exceptions",
  };

  var STATUS_LABELS = {
    ready_to_pay: "Ready to Pay",
    in_progress: "In Progress",
    paid: "Paid",
    exception: "Failed", // TCDM-5295
  };

  function normalizeTabKey(tabKey) {
    var key = String(tabKey || "").trim();
    if (key === "exceptions") return "exception";
    return Object.prototype.hasOwnProperty.call(TAB_LABELS, key)
      ? key
      : "ready_to_pay";
  }

  var BADGE_COLORS = {
    gray: "border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300",
    red: "border-red-200 bg-red-100 text-red-800 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-400",
    yellow:
      "border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-400",
    green:
      "border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-400",
    blue: "border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-400",
    indigo:
      "border-indigo-200 bg-indigo-100 text-indigo-800 dark:border-indigo-400/20 dark:bg-indigo-400/10 dark:text-indigo-400",
    purple:
      "border-violet-200 bg-violet-100 text-violet-800 dark:border-violet-400/30 dark:bg-violet-500/15 dark:text-violet-200",
    pink: "border-pink-200 bg-pink-100 text-pink-800 dark:border-pink-400/20 dark:bg-pink-400/10 dark:text-pink-400",
  };

  var STATUS_BADGE_COLORS = {
    ready_to_pay: "gray",
    in_progress: "blue",
    scheduled: "yellow",
    paid: "green",
    exception: "red",
  };

  var ACTIVE_TAB_LINK_CLASSES = [
    "bg-blue-50",
    "text-blue-600",
    "dark:bg-blue-500/15",
    "dark:text-blue-300",
  ];
  var INACTIVE_TAB_LINK_CLASSES = [
    "text-gray-500",
    "hover:bg-gray-50",
    "hover:text-gray-700",
    "dark:text-gray-400",
    "dark:hover:bg-white/5",
    "dark:hover:text-gray-200",
  ];
  var ACTIVE_BADGE_CLASSES = [
    "border-blue-200",
    "bg-blue-100",
    "text-blue-800",
    "dark:border-blue-400/20",
    "dark:bg-blue-400/10",
    "dark:text-blue-400",
  ];
  var INACTIVE_BADGE_CLASSES = [
    "border-gray-200",
    "bg-gray-100",
    "text-gray-800",
    "dark:border-white/15",
    "dark:bg-white/10",
    "dark:text-gray-300",
  ];
  var EXCEPTION_TAB_LINK_CLASSES = [
    "bg-red-50",
    "text-red-600",
    "dark:bg-red-500/15",
    "dark:text-red-300",
  ];
  var EXCEPTION_BADGE_CLASSES = [
    "border-red-200",
    "bg-red-100",
    "text-red-800",
    "dark:border-red-400/20",
    "dark:bg-red-400/10",
    "dark:text-red-400",
  ];

  var state = {
    allRows: [],
    columns: [],
    activeTab: "ready_to_pay",
    search: "",
    selectedPayees: new Set(),
    selectedSources: new Set(),
    selectedStatuses: new Set(),
    selectedMethods: new Set(),
    selectedFailureReasons: new Set(),
    initiatedDateFrom: "",
    initiatedDateTo: "",
    initiatedDateFromDraft: "",
    initiatedDateToDraft: "",
    initiatedDateActiveField: "from",
    dueDateFrom: "",
    dueDateTo: "",
    dueDateFromDraft: "",
    dueDateToDraft: "",
    dueDateActiveField: "from",
    paymentDateFrom: "",
    paymentDateTo: "",
    paymentDateFromDraft: "",
    paymentDateToDraft: "",
    paymentDateActiveField: "from",
    amountMin: "",
    amountMax: "",
    filterMenuOpen: false,
    activeFilterPanel: "amount",
    appliedSelectedPayees: new Set(),
    appliedSelectedSources: new Set(),
    appliedSelectedStatuses: new Set(),
    appliedSelectedMethods: new Set(),
    appliedSelectedFailureReasons: new Set(),
    appliedInitiatedDateFrom: "",
    appliedInitiatedDateTo: "",
    appliedDueDateFrom: "",
    appliedDueDateTo: "",
    appliedPaymentDateFrom: "",
    appliedPaymentDateTo: "",
    appliedAmountMin: "",
    appliedAmountMax: "",
    selectedRowIds: new Set(),
    expandedRows: new Set(),
    sortKey: "",
    sortDirection: "",
    currentPage: 1,
    pageSize: DEFAULT_PAGE_SIZE,
    isTabLoading: false,
    isInitialLoading: false,
    isSearchLoading: false,
    payeesById: {},
    payeesByName: {},
    myCompanyProfile: null,
  };
  var columnVisibilityState = {
    initialized: false,
    visibleKeys: new Set(),
    orderedKeys: [],
    draftVisibleKeys: new Set(),
    draftOrderedKeys: [],
  };

  var refs = {};
  var refreshStickyAction = function () {};
  var syncFilterUi = function () {};
  var syncManageColumnsUi = function () {};
  var tabLoadingTimer = null;
  var initialLoadingTimer = null;
  var searchLoadingTimer = null;
  var filterApplyLoadingTimer = null;
  var filterDismissHandler = null;
  var filterResizeHandler = null;
  var refreshHalfTurns = 0;
  var pendingScheduleCancelId = "";
  var pendingRerunId = "";
  var draggingColumnKey = "";
  var ICON_CHEVRON_DOWN =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4"><path fill-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>';

  function tableAsset(file) {
    var path = window.location.pathname || "";
    var marker = "/src/pages/";
    var index = path.indexOf(marker);
    var root = index >= 0 ? path.slice(0, index) : "";
    return root + "/src/assets/table/" + encodeURIComponent(file);
  }

  function tableIcon(file, width, height, extraClass) {
    return (
      '<img src="' +
      tableAsset(file) +
      '" width="' +
      width +
      '" height="' +
      height +
      '" alt="" class="shrink-0' +
      (extraClass ? " " + extraClass : "") +
      '">'
    );
  }

  function columnWidthClass(col) {
    if (!col) return " px-4";
    if (col.type === "expand") return " w-[52px] min-w-[52px] px-0";
    if (col.type === "select") return " w-8 min-w-8 px-2";
    // Shrinks to the button (as the Users table): no empty space left of "Pay".
    if (col.type === "action") return " w-px whitespace-nowrap px-4";
    if (col.key === "amount") return " w-[162px] min-w-[162px] px-4";
    if (col.key === "billNumber") return " w-[140px] min-w-[140px] px-4";
    if (col.key === "source") return " w-[208px] min-w-[208px] px-4";
    if (col.key === "dueDate") return " w-[160px] min-w-[160px] px-4";
    if (col.key === "status") return " w-[170px] min-w-[170px] px-4";
    return " px-4";
  }

  function updatePaymentsCount(count) {
    var el = document.querySelector("[data-payments-count]");
    if (!el) return;
    var total = Number(count) || 0;
    el.textContent = total + (total === 1 ? " Payment" : " Payments");
  }
  function updateSelectionActions() {
    var panel = document.getElementById("bp-selection-actions");
    if (!panel) return;
    var count = state.selectedRowIds.size;
    var refresh = document.getElementById("bp-refresh-btn");
    panel.style.display = count > 0 ? "flex" : "none";
    if (refresh) refresh.style.display = count > 0 ? "none" : "";
    // The header compacts its toolbar while a selection shows (see bills-and-payables.html).
    var head = panel.closest(".group\\/head");
    if (head) head.setAttribute("data-selecting", count > 0 ? "true" : "false");
    var label = panel.querySelector("[data-selected-count]");
    if (label) label.textContent = count + " selected";
  }
  var ICON_SCHEDULED =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" class="size-3.5 shrink-0" aria-hidden="true"><path fill-rule="evenodd" d="M4 1.75a.75.75 0 0 1 1.5 0V3h5V1.75a.75.75 0 0 1 1.5 0V3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2V1.75ZM4.5 6a1 1 0 0 0-1 1v4.5a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-7Z" clip-rule="evenodd" /></svg>';
  var ICON_ACH =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-5 text-gray-500 dark:text-gray-400 shrink-0"><path fill-rule="evenodd" d="M9.674 2.075a.75.75 0 0 1 .652 0l7.25 3.5A.75.75 0 0 1 17 6.957V16.5h.25a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1 0-1.5H3V6.957a.75.75 0 0 1-.576-1.382l7.25-3.5ZM11 6a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM7.5 9.75a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5Zm3.25 0a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5Zm3.25 0a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5Z" clip-rule="evenodd" /></svg>';
  // SMART Disburse cube / SMART Exchange logomark (same assets as Vendors and the Pay page).
  var ICON_SMART_DISBURSE =
    '<img src="../../../src/assets/vendors/method-smart-disburse.svg" alt="" width="20" height="20" class="size-5 shrink-0 object-contain" />';
  var ICON_SMART_EXCHANGE =
    '<img src="../../../src/assets/vendors/method-smart-exchange.svg" alt="" width="20" height="20" class="size-5 shrink-0 object-contain" />';

  function getTodayIsoDate() {
    var now = new Date();
    var localMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    var year = localMidnight.getFullYear();
    var month = String(localMidnight.getMonth() + 1).padStart(2, "0");
    var day = String(localMidnight.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
  }

  function normalizeOriginationAccounts(payload) {
    var list = Array.isArray(payload)
      ? payload
      : payload && Array.isArray(payload.data)
        ? payload.data
        : [];
    var fallbackBalances = [184250, 96740, 128500, 75200];
    return list.map(function (account, idx) {
      var next = cloneJson(account) || {};
      next.id = String(
        next.id || "origination_" + String(idx + 1).padStart(3, "0"),
      );
      next.displayName = String(
        next.displayName ||
          next.bankName ||
          next.name ||
          "Origination Account " + (idx + 1),
      );
      next.name = String(
        next.name || next.displayName || next.bankName || "Origination Account",
      );
      next.bankName = String(
        next.bankName || next.displayName || next.name || "Bank Account",
      );
      next.accountType = String(next.accountType || next.type || "origination");
      next.currency = String(next.currency || "USD");
      next.availableAmount = Number(
        next.availableAmount != null
          ? next.availableAmount
          : fallbackBalances[idx % fallbackBalances.length],
      );
      return next;
    });
  }

  function getStoredOriginationAccounts() {
    try {
      var raw = window.localStorage.getItem(ORIGINATION_ACCOUNTS_STORAGE_KEY);
      if (!raw) return [];
      return normalizeOriginationAccounts(JSON.parse(raw));
    } catch (err) {
      return [];
    }
  }

  function persistOriginationAccounts(accounts) {
    try {
      window.localStorage.setItem(
        ORIGINATION_ACCOUNTS_STORAGE_KEY,
        JSON.stringify(normalizeOriginationAccounts(accounts)),
      );
    } catch (err) {
      // Ignore storage failures.
    }
  }

  function isPendingSmartDisburseRow(row) {
    return (
      !!row &&
      String(row.status || "").toLowerCase() === "in_progress" &&
      String(row.statusType || "").toLowerCase() === "smart_disburse_pending"
    );
  }

  function reversePendingSmartDisburseFunds(row) {
    if (!isPendingSmartDisburseRow(row)) return;
    var payPageState =
      row && row.details && row.details.payPageState
        ? row.details.payPageState
        : null;
    var originationAccountId = String(
      (payPageState && payPageState.originationAccountId) || "",
    ).trim();
    if (!originationAccountId) return;
    var amount = Number((row && row.amount) || 0);
    if (!(amount > 0)) return;

    var accounts = getStoredOriginationAccounts();
    if (!accounts.length) return;
    var balanceAccount = null;
    for (var i = 0; i < accounts.length; i += 1) {
      if (
        String(accounts[i].accountType || "").toLowerCase() ===
        "balance_account"
      ) {
        balanceAccount = accounts[i];
        break;
      }
    }

    var updatedAccounts = accounts.map(function (account) {
      if (
        balanceAccount &&
        String(account.id || "") === String(balanceAccount.id || "")
      ) {
        return Object.assign({}, account, {
          availableAmount: Math.max(
            0,
            Number(account.availableAmount || 0) - amount,
          ),
        });
      }
      if (String(account.id || "") === originationAccountId) {
        return Object.assign({}, account, {
          availableAmount: Number(account.availableAmount || 0) + amount,
        });
      }
      return account;
    });

    persistOriginationAccounts(updatedAccounts);
  }

  function isPastDue(dueDate) {
    var normalized = String(dueDate || "").slice(0, 10);
    return !!normalized && normalized < getTodayIsoDate();
  }
  var ICON_VISA =
    '<span role="img" aria-label="Visa" class="relative block h-4 w-6 shrink-0 overflow-hidden rounded-[2px] bg-[linear-gradient(17deg,#222357_14%,#254AA5_88%)]"><svg class="absolute top-[32.56%] left-[12.5%] block h-[36.04%] w-[75%] max-w-none" viewBox="0 0 17.9996 5.76744" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M9.30897 1.84382C9.2987 2.64721 10.0305 3.09556 10.5818 3.36211C11.1483 3.63562 11.3385 3.811 11.3364 4.05555C11.3321 4.42989 10.8845 4.59508 10.4656 4.60151C9.73488 4.61277 9.31005 4.40576 8.97224 4.24916L8.70902 5.4714C9.04791 5.62639 9.67543 5.76154 10.3262 5.76744C11.8536 5.76744 12.853 5.01929 12.8584 3.85926C12.8644 2.3871 10.8061 2.30558 10.8202 1.64753C10.8251 1.44803 11.0169 1.23511 11.4374 1.18095C11.6455 1.1536 12.2201 1.13268 12.8714 1.43033L13.127 0.247774C12.7768 0.121205 12.3266 -8.9407e-08 11.7661 -8.9407e-08C10.3283 -8.9407e-08 9.31708 0.758338 9.30897 1.84382ZM15.5836 0.101898C15.3047 0.101898 15.0696 0.263326 14.9647 0.5111L12.7827 5.68056H14.3091L14.6129 4.84768H16.4781L16.6543 5.68056H17.9996L16.8257 0.101898H15.5836ZM15.7971 1.60892L16.2376 3.70373H15.0312L15.7971 1.60892ZM7.45831 0.101898L6.25517 5.68056H7.70964L8.91225 0.101898H7.45831ZM5.3066 0.101898L3.79266 3.89895L3.18028 0.670383C3.1084 0.309985 2.82464 0.101898 2.50953 0.101898H0.0345918L0 0.263863C0.508067 0.373269 1.08532 0.549714 1.43502 0.738494C1.64906 0.8538 1.71013 0.954626 1.7804 1.22868L2.9403 5.68056H4.47747L6.83404 0.101898H5.3066Z" fill="white"/></svg></span>';
  var ICON_MASTERCARD =
    '<span role="img" aria-label="Mastercard" class="relative block h-4 w-6 shrink-0 overflow-hidden rounded-[2px] bg-[#01326f]"><svg class="absolute top-[18.6%] left-[15.63%] block h-[62.8%] w-[68.24%] max-w-none" viewBox="0 0 16.3802 10.0465" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M10.4043 1.07422H5.97512V8.97237H10.4043V1.07422Z" fill="#FF5F00"/><path d="M6.25634 5.02454C6.25553 4.26378 6.42917 3.51281 6.76414 2.82849C7.0991 2.14418 7.5866 1.54447 8.18971 1.07476C7.44296 0.492439 6.54615 0.130329 5.6018 0.029814C4.65745 -0.0707008 3.70365 0.0944357 2.84941 0.50635C1.99517 0.918264 1.27496 1.56034 0.771083 2.35919C0.267207 3.15804 0 4.08143 0 5.02384C0 5.96624 0.267207 6.88964 0.771083 7.68849C1.27496 8.48734 1.99517 9.12941 2.84941 9.54132C3.70365 9.95324 4.65745 10.1184 5.6018 10.0179C6.54615 9.91734 7.44296 9.55523 8.18971 8.97291C7.58678 8.50335 7.0994 7.90386 6.76444 7.21981C6.42949 6.53575 6.25574 5.78506 6.25634 5.02454V5.02454Z" fill="#EB001B"/><path d="M16.3802 5.02395C16.3801 5.96643 16.1129 6.88988 15.6089 7.68876C15.1049 8.48764 14.3846 9.1297 13.5303 9.54155C12.6759 9.95341 11.722 10.1184 10.7776 10.0178C9.83322 9.91712 8.93641 9.55484 8.18971 8.97233C8.7924 8.50236 9.27965 7.9027 9.61469 7.21861C9.94973 6.53451 10.1238 5.78385 10.1238 5.02326C10.1238 4.26266 9.94973 3.512 9.61469 2.82791C9.27965 2.14381 8.7924 1.54416 8.18971 1.07418C8.93641 0.491677 9.83322 0.12939 10.7776 0.0287313C11.722 -0.0719277 12.6759 0.0931024 13.5303 0.504958C14.3846 0.916814 15.1049 1.55888 15.6089 2.35775C16.1129 3.15663 16.3801 4.08008 16.3802 5.02256V5.02395Z" fill="#F79E1B"/></svg></span>';
  var ICON_COPY =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-4 shrink-0 text-gray-400 dark:text-gray-500"><path d="M7 3.5A1.5 1.5 0 0 1 8.5 2h3.879a1.5 1.5 0 0 1 1.06.44l3.122 3.12A1.5 1.5 0 0 1 17 6.622V12.5a1.5 1.5 0 0 1-1.5 1.5h-1v-3.379a3 3 0 0 0-.879-2.121L10.5 5.379A3 3 0 0 0 8.379 4.5H7v-1Z" /><path d="M4.5 6A1.5 1.5 0 0 0 3 7.5v9A1.5 1.5 0 0 0 4.5 18h7a1.5 1.5 0 0 0 1.5-1.5v-5.879a1.5 1.5 0 0 0-.44-1.06L9.44 6.439A1.5 1.5 0 0 0 8.378 6H4.5Z" /></svg>';
  var ICON_EYE =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 text-blue-500 dark:text-blue-400"><path d="M8 10C9.10457 10 10 9.10457 10 8C10 6.89543 9.10457 6 8 6C6.89543 6 6 6.89543 6 8C6 9.10457 6.89543 10 8 10Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M0.882274 7.63113C1.87378 4.65047 4.68527 2.5 8.00035 2.5C11.3139 2.5 14.1243 4.64848 15.117 7.62697C15.1973 7.86768 15.1973 8.12812 15.1172 8.36887C14.1257 11.3495 11.3142 13.5 7.99918 13.5C4.68565 13.5 1.87522 11.3515 0.882492 8.37303C0.802265 8.13233 0.802188 7.87188 0.882274 7.63113ZM11.5 8C11.5 9.933 9.933 11.5 8 11.5C6.067 11.5 4.5 9.933 4.5 8C4.5 6.067 6.067 4.5 8 4.5C9.933 4.5 11.5 6.067 11.5 8Z"/></svg>';
  var ICON_EYE_SLASH =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 text-blue-500 dark:text-blue-400"><path d="M2.35355 1.64645C2.15829 1.45118 1.84171 1.45118 1.64645 1.64645C1.45118 1.84171 1.45118 2.15829 1.64645 2.35355L13.6464 14.3536C13.8417 14.5488 14.1583 14.5488 14.3536 14.3536C14.5488 14.1583 14.5488 13.8417 14.3536 13.6464L2.35355 1.64645Z"/><path d="M15.1172 8.36887C14.7546 9.45913 14.1484 10.4383 13.3631 11.2418L11.2975 9.17615C11.4286 8.80857 11.5 8.41262 11.5 8C11.5 6.067 9.933 4.5 8 4.5C7.58738 4.5 7.19143 4.5714 6.82385 4.70253L5.17265 3.05133C6.04522 2.69587 6.99985 2.5 8.00035 2.5C11.3139 2.5 14.1243 4.64848 15.117 7.62697C15.1973 7.86768 15.1973 8.12812 15.1172 8.36887Z"/><path d="M10.5 8C10.5 8.12011 10.4915 8.23824 10.4752 8.35383L7.64617 5.52485C7.76176 5.50847 7.87989 5.5 8 5.5C9.38071 5.5 10.5 6.61929 10.5 8Z"/><path d="M8.35383 10.4752L5.52485 7.64617C5.50847 7.76176 5.5 7.87989 5.5 8C5.5 9.38071 6.61929 10.5 8 10.5C8.12011 10.5 8.23824 10.4915 8.35383 10.4752Z"/><path d="M4.5 8C4.5 7.58738 4.5714 7.19143 4.70253 6.82385L2.63662 4.75794C1.85124 5.56148 1.24498 6.54076 0.882274 7.63113C0.802188 7.87188 0.802265 8.13233 0.882492 8.37303C1.87522 11.3515 4.68565 13.5 7.99918 13.5C8.9998 13.5 9.95455 13.3041 10.8272 12.9485L9.17615 11.2975C8.80857 11.4286 8.41262 11.5 8 11.5C6.067 11.5 4.5 9.933 4.5 8Z"/></svg>';
  var ICON_EXPAND_RIGHT =
    '<svg class="size-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>';
  var paymentInfoCopyIdCounter = 0;

  function initRefs() {
    refs.table = document.getElementById("bills-payables-table");
    refs.pagination = document.querySelector("[data-pagination]");
    refs.searchInput = document.getElementById("bp-search-input");
    refs.refreshBtn = document.getElementById("bp-refresh-btn");
    refs.exportBtn = document.getElementById("bp-export-btn");
    refs.tabNav = document.getElementById("bp-tab-nav");
    refs.tabSelect = document.getElementById("bp-tab-select");

    refs.filterDropdown = document.getElementById("bp-table-filter-dropdown");
    refs.filterBtn = document.getElementById("bp-table-filter-btn");
    refs.filterMenu = document.getElementById("bp-table-filter-menu");
    refs.filterTrack = document.getElementById("bp-table-filter-track");
    refs.filterRootPanel = document.getElementById(
      "bp-table-filter-panel-root",
    );
    refs.filterDetailSlot = document.getElementById(
      "bp-table-filter-detail-slot",
    );
    refs.filterPayeePanel = document.getElementById(
      "bp-table-filter-panel-payee",
    );
    refs.filterSourcePanel = document.getElementById(
      "bp-table-filter-panel-source",
    );
    refs.filterStatusPanel = document.getElementById(
      "bp-table-filter-panel-status",
    );
    refs.filterMethodPanel = document.getElementById(
      "bp-table-filter-panel-method",
    );
    refs.filterFailureReasonPanel = document.getElementById(
      "bp-table-filter-panel-failure-reason",
    );
    refs.filterInitiatedDatePanel = document.getElementById(
      "bp-table-filter-panel-initiated-date",
    );
    refs.filterDueDatePanel = document.getElementById(
      "bp-table-filter-panel-due-date",
    );
    refs.filterDueFromInput = document.getElementById(
      "bp-table-filter-due-from-input",
    );
    refs.filterDueToInput = document.getElementById(
      "bp-table-filter-due-to-input",
    );
    refs.filterAmountPanel = document.getElementById(
      "bp-table-filter-panel-amount",
    );
    refs.filterAmountMinInput = document.getElementById(
      "bp-table-filter-amount-min-input",
    );
    refs.filterAmountMaxInput = document.getElementById(
      "bp-table-filter-amount-max-input",
    );
    refs.filterPaymentDatePanel = document.getElementById(
      "bp-table-filter-panel-payment-date",
    );
    refs.filterPaymentFromInput = document.getElementById(
      "bp-table-filter-payment-from-input",
    );
    refs.filterPaymentToInput = document.getElementById(
      "bp-table-filter-payment-to-input",
    );
    refs.filterPayeesWrap = document.getElementById("bp-table-filter-payees");
    refs.filterSourcesWrap = document.getElementById("bp-table-filter-sources");
    refs.filterStatusesWrap = document.getElementById(
      "bp-table-filter-statuses",
    );
    refs.filterMethodsWrap = document.getElementById("bp-table-filter-methods");
    refs.filterFailureReasonsWrap = document.getElementById(
      "bp-table-filter-failure-reasons",
    );
    refs.filterDateFromInput = document.getElementById(
      "bp-table-filter-date-from-input",
    );
    refs.filterDateToInput = document.getElementById(
      "bp-table-filter-date-to-input",
    );
    refs.filterClearBtn = document.getElementById("bp-table-filter-clear-btn");
    refs.filterApplyActiveBtn = document.getElementById(
      "bp-table-filter-apply-active-btn",
    );
    refs.filterBackdrop = document.getElementById("bp-table-filter-backdrop");
    refs.activeFilters = document.getElementById("bp-table-active-filters");
    refs.filterCountBadges = Array.from(
      document.querySelectorAll("[data-filter-count-badge]"),
    );
    refs.manageColumnsBtn = document.getElementById("bp-manage-columns-btn");
    refs.manageColumnsDialog = document.getElementById(
      "bp-manage-columns-dialog",
    );
    refs.manageColumnsList = document.getElementById("bp-manage-columns-list");
    refs.manageColumnsApplyBtn = document.getElementById(
      "bp-manage-columns-apply-btn",
    );
    refs.manageColumnsResetBtn = document.getElementById(
      "bp-manage-columns-reset-btn",
    );
  }

  function formatMoney(amount, currency) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(amount || 0));
  }

  function formatDate(value) {
    if (!value) return "--";
    var date = new Date(value + "T00:00:00");
    if (isNaN(date.getTime())) return value;
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  function getDigits(value) {
    return String(value || "").replace(/\D/g, "");
  }

  function formatScheduledDateTime(value) {
    if (!value) return "";
    var parsed = new Date(value);
    if (isNaN(parsed.getTime())) return String(value);
    return parsed.toLocaleString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function cloneJson(value) {
    if (value == null) return value;
    return JSON.parse(JSON.stringify(value));
  }

  function getStoredPayableOverrides() {
    try {
      var raw = window.localStorage.getItem(PAYABLE_ROW_OVERRIDES_STORAGE_KEY);
      if (!raw) return {};
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (err) {
      return {};
    }
  }

  function applyStoredPayableOverrides(rows) {
    var overrides = getStoredPayableOverrides();
    return (Array.isArray(rows) ? rows : []).map(function (row) {
      if (!row || row.id == null) return row;
      var override = overrides[String(row.id)];
      if (!override || typeof override !== "object") return row;
      var merged = Object.assign({}, cloneJson(row), cloneJson(override));
      var baseDetails =
        row.details && typeof row.details === "object"
          ? cloneJson(row.details)
          : {};
      var overrideDetails =
        override.details && typeof override.details === "object"
          ? cloneJson(override.details)
          : null;
      if (overrideDetails) {
        merged.details = Object.assign({}, baseDetails, overrideDetails);
      } else if (Object.keys(baseDetails).length) {
        merged.details = baseDetails;
      }
      return merged;
    });
  }

  function persistPayableOverride(row) {
    if (!row || row.id == null) return;
    try {
      var overrides = getStoredPayableOverrides();
      overrides[String(row.id)] = cloneJson(row);
      window.localStorage.setItem(
        PAYABLE_ROW_OVERRIDES_STORAGE_KEY,
        JSON.stringify(overrides),
      );
    } catch (err) {
      // Ignore storage failures.
    }
  }

  function persistPayPageViewContext(row) {
    if (!row) return;
    try {
      window.sessionStorage.setItem(
        PAY_PAGE_VIEW_CONTEXT_STORAGE_KEY,
        JSON.stringify(cloneJson(row)),
      );
    } catch (err) {
      // Ignore storage failures.
    }
  }

  function clearPayableOverride(rowId) {
    if (rowId == null) return;
    try {
      var overrides = getStoredPayableOverrides();
      delete overrides[String(rowId)];
      window.localStorage.setItem(
        PAYABLE_ROW_OVERRIDES_STORAGE_KEY,
        JSON.stringify(overrides),
      );
    } catch (err) {
      // Ignore storage failures.
    }
  }

  function getDisplayStatusKey(row) {
    if (row && row.status === "in_progress" && row.statusType === "scheduled")
      return "scheduled";
    return row && row.status ? row.status : "ready_to_pay";
  }

  function getDisplayStatusLabel(row) {
    if (isPendingSmartDisburseRow(row))
      return SMART_DISBURSE_PENDING_STATUS_LABEL;
    var status = getDisplayStatusKey(row);
    return (row && row.statusLabel) || STATUS_LABELS[status] || status || "";
  }

  function getFailureReason(row) {
    if (!row) return "";
    var details =
      row.details && typeof row.details === "object" ? row.details : {};
    var directReason = [
      row.failureReason,
      row.exceptionReason,
      details.exceptionReason,
      details.error,
      details.errorMessage,
      details.failureReason,
    ].find(function (value) {
      return typeof value === "string" && value.trim();
    });
    if (directReason) return String(directReason).trim();

    var log = Array.isArray(details.activityLog) ? details.activityLog : [];
    for (var i = 0; i < log.length; i += 1) {
      var item = log[i] || {};
      var title = String(item.title || item.action || "").toLowerCase();
      var description = String(item.description || item.comment || "").trim();
      if (
        description &&
        /fail|failed|exception|declin|reject|error|returned/.test(title)
      ) {
        return description;
      }
    }
    return "";
  }

  function isAlwaysVisibleColumn(col) {
    return !!(
      col &&
      (col.type === "expand" || col.type === "action" || col.type === "select")
    );
  }

  function getManageableColumns(columns) {
    return (Array.isArray(columns) ? columns : []).filter(function (col) {
      return col && col.key && !isAlwaysVisibleColumn(col);
    });
  }


  // Every column is available on every tab, so Manage columns always lists all of them.
  // Each tab only decides which columns start switched off (wiki/design-system/table-filter.md
  // #manage-columns). Once the user applies a selection it stays as is on every tab;
  // applying the defaults again (Reset default) hands control back to the per-tab defaults.
  var TAB_COLUMNS_OFF_BY_DEFAULT = {
    ready_to_pay: ["paymentMethod", "adDate", "processedDate", "failureReason"],
    in_progress: ["dueDate", "processedDate", "failureReason"],
    paid: ["dueDate", "adDate", "failureReason"],
    exception: ["processedDate"],
  };
  var columnsCustomizedByUser = false;
  var tabColumnsSyncedFor = "";

  function getActiveColumnTab() {
    return state.activeTab;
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
        return col.key !== "paymentMethod";
      })
      .map(function (col) {
        return col.key;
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
    ensureColumnVisibilityState(columns);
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
    var defaults = getDefaultManageableColumnKeys(state.columns);
    columnsCustomizedByUser = !(
      defaults.length === columnVisibilityState.visibleKeys.size &&
      defaults.every(function (key) {
        return columnVisibilityState.visibleKeys.has(key);
      })
    );
    // Filter categories depend on which columns are on, so refresh them.
    syncFilterUi();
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
    var useDraftState = !!(
      refs.manageColumnsDialog && refs.manageColumnsDialog.open
    );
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
    if (!insertedManageable)
      Array.prototype.push.apply(merged, orderedVisibleManageable);
    return merged;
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
    currentOrder.splice(currentOrder.indexOf(targetKey), 0, movingKey);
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
        ? '<span class="inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-xs/4 font-medium border border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300">Exceptions</span>'
        : "";
    return (
      "" +
      '<div data-column-order-row="' +
      escapeHtml(col.key) +
      '" class="group relative flex items-center gap-2.5 rounded-lg p-2 hover:bg-gray-50 dark:hover:bg-white/5' +
      (disabled ? " opacity-60" : "") +
      '">' +
      '  <span data-drop-line="before" class="pointer-events-none absolute top-0 right-0 left-0 z-10 h-0.5 -translate-y-1/2 rounded-full bg-blue-600 opacity-0 transition-opacity duration-100 ease-out"></span>' +
      '  <span data-drop-line="after" class="pointer-events-none absolute right-0 bottom-0 left-0 z-10 h-0.5 translate-y-1/2 rounded-full bg-blue-600 opacity-0 transition-opacity duration-100 ease-out"></span>' +
      '  <button type="button" draggable="true" data-column-drag-handle="' +
      escapeHtml(col.key) +
      '" class="inline-flex shrink-0 cursor-grab items-center justify-center rounded p-0.5 text-gray-500 active:cursor-grabbing dark:text-gray-400">' +
      '    <span class="sr-only">Reorder column</span>' +
      '    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">' +
      '      <path d="M2.40039 10.8001C2.40039 10.1374 2.93765 9.6001 3.60039 9.6001C4.26313 9.6001 4.80039 10.1374 4.80039 10.8001C4.80039 11.4628 4.26313 12.0001 3.60039 12.0001C2.93765 12.0001 2.40039 11.4628 2.40039 10.8001Z" /><path d="M6.80039 10.8001C6.80039 10.1374 7.33765 9.6001 8.00039 9.6001C8.66313 9.6001 9.20039 10.1374 9.20039 10.8001C9.20039 11.4628 8.66313 12.0001 8.00039 12.0001C7.33765 12.0001 6.80039 11.4628 6.80039 10.8001Z" /><path d="M12.4004 9.6001C11.7376 9.6001 11.2004 10.1374 11.2004 10.8001C11.2004 11.4628 11.7376 12.0001 12.4004 12.0001C13.0631 12.0001 13.6004 11.4628 13.6004 10.8001C13.6004 10.1374 13.0631 9.6001 12.4004 9.6001Z" /><path d="M2.40039 6.00005C2.40039 5.33731 2.93765 4.80005 3.60039 4.80005C4.26313 4.80005 4.80039 5.33731 4.80039 6.00005C4.80039 6.66279 4.26313 7.20005 3.60039 7.20005C2.93765 7.20005 2.40039 6.66279 2.40039 6.00005Z" /><path d="M6.80039 6.00005C6.80039 5.33731 7.33765 4.80005 8.00039 4.80005C8.66313 4.80005 9.20039 5.33731 9.20039 6.00005C9.20039 6.66279 8.66313 7.20005 8.00039 7.20005C7.33765 7.20005 6.80039 6.66279 6.80039 6.00005Z" /><path d="M12.4004 4.80005C11.7376 4.80005 11.2004 5.33731 11.2004 6.00005C11.2004 6.66279 11.7376 7.20005 12.4004 7.20005C13.0631 7.20005 13.6004 6.66279 13.6004 6.00005C13.6004 5.33731 13.0631 4.80005 12.4004 4.80005Z" />' +
      "    </svg>" +
      "  </button>" +
      '  <app-checkbox class="min-w-0" data-column-visibility-toggle="' +
      escapeHtml(col.key) +
      '"' +
      (checked ? " checked" : "") +
      (disabled ? " disabled" : "") +
      ">" +
      escapeHtml(col.label || col.key) +
      "</app-checkbox>" +
      scopeBadge +
      "</div>"
    );
  }

  var DETAIL_LABEL =
    "w-[156px] shrink-0 p-4 text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400";
  var DETAIL_SEPARATOR =
    '<div class="border-t border-gray-200 dark:border-white/10"></div>';
  var ATTACHMENT_ICON =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-gray-400 dark:text-gray-500">' +
    '<path fill-rule="evenodd" clip-rule="evenodd" d="M15.621 4.379a3 3 0 0 0-4.242 0l-7 7a3 3 0 0 0 4.241 4.243h.001l.497-.5a.75.75 0 0 1 1.064 1.057l-.498.501-.002.002a4.5 4.5 0 0 1-6.364-6.364l7-7a4.5 4.5 0 0 1 6.368 6.36l-3.455 3.553A2.625 2.625 0 1 1 9.52 9.52l3.45-3.451a.75.75 0 1 1 1.061 1.06l-3.45 3.451a1.125 1.125 0 0 0 1.587 1.595l3.454-3.553a3 3 0 0 0 0-4.242Z" />' +
    "</svg>";

  function getStatusDotClass(type) {
    if (type === "scheduled") {
      return "bg-gray-200 ring-1 ring-gray-400/60 dark:bg-white/15 dark:ring-white/20";
    }
    if (type === "processing" || type === "in_progress") {
      return "bg-blue-100 ring-1 ring-blue-700/60 dark:bg-blue-400/10 dark:ring-blue-400/20";
    }
    if (type === "paid" || type === "complete" || type === "completed") {
      return "bg-green-100 ring-1 ring-green-700/60 dark:bg-green-400/10 dark:ring-green-400/20";
    }
    if (type === "exception" || type === "failed") {
      return "bg-red-100 ring-1 ring-red-700/60 dark:bg-red-400/10 dark:ring-red-400/20";
    }
    return "bg-gray-100 ring-1 ring-gray-300 dark:bg-white/10 dark:ring-white/20";
  }

  function buildNotesSection(row) {
    var notes = row && row.details && row.details.notes;
    if (!notes) return "";
    return (
      '<div class="flex">' +
      '<div class="' +
      DETAIL_LABEL +
      '">Notes</div>' +
      '<div class="flex-1 p-4 text-sm font-medium text-gray-900 dark:text-white">' +
      escapeHtml(notes) +
      "</div>" +
      "</div>"
    );
  }

  function buildBadgeHTML(options) {
    var opts = options || {};
    var color = BADGE_COLORS[opts.color] || BADGE_COLORS.gray;
    var size = opts.size === "small" ? "small" : "large";
    var shape = opts.type === "rounded" ? "rounded" : "square";
    var icon = opts.icon || "none";
    var radius = shape === "rounded" ? "rounded-full" : "rounded";
    var typeSize = size === "small" ? "text-xs/4" : "text-sm/5";
    var pad = "px-2 py-0.5";
    if (icon === "left") pad = "gap-0.5 py-0.5 pl-1 pr-2";
    else if (icon === "right") pad = "gap-0.5 py-0.5 pl-2 pr-1";
    else if (icon === "both") pad = "gap-0.5 px-1 py-0.5";
    var left = icon === "left" || icon === "both" ? opts.leftHtml || "" : "";
    var right = icon === "right" || icon === "both" ? opts.rightHtml || "" : "";
    return (
      '<span class="inline-flex items-center justify-center border font-medium whitespace-nowrap ' +
      radius +
      " " +
      typeSize +
      " " +
      pad +
      " " +
      color +
      (opts.className ? " " + opts.className : "") +
      '">' +
      left +
      escapeHtml(opts.label || "") +
      right +
      "</span>"
    );
  }

  function statusBadgeOptions(row) {
    var status = (row && row.status) || "ready_to_pay";
    var label = getDisplayStatusLabel(row);
    if (status === "in_progress" && row && row.statusType === "scheduled") {
      return {
        color: "yellow",
        label: "Scheduled",
        icon: "left",
        leftHtml: ICON_SCHEDULED,
      };
    }
    if (label === SMART_DISBURSE_PENDING_STATUS_LABEL) {
      return { color: "purple", label: label, icon: "none" };
    }
    if (status === "ready_to_pay" && label === "Ready to Pay") label = "Unprocessed";
    if (status === "ready_to_pay") {
      return {
        color: "gray",
        label: label,
        icon: "left",
        leftHtml: tableIcon("flag.svg", 14, 14),
      };
    }
    return {
      color: STATUS_BADGE_COLORS[status] || "gray",
      label: label,
      icon: "none",
    };
  }

  function buildStatusSection(row) {
    return (
      '<div class="flex">' +
      '<div class="' +
      DETAIL_LABEL +
      '">Status</div>' +
      '<div class="flex-1 flex items-center p-4">' +
      buildBadgeHTML(statusBadgeOptions(row)) +
      "</div>" +
      "</div>"
    );
  }

  /**
   * SX Paid Benefits (TCDM-5313, PB-13 / PB-14), payor view: the payee took this payment as ACH Plus (or a Check
   * with a payee fee), so the fee is netted from what they received. Gross → Fee → Net. Copy TODO(confirm).
   */
  function buildPaidBenefitAmountSection(row) {
    var pb = window.SXPaidBenefits;
    var info = pb && pb.netSettled ? pb.netSettled(row) : null;
    if (!info) return "";
    var cur = row.currency;
    var line = function (label, value, strong) {
      return '<div class="grid grid-cols-[1fr_auto] gap-4 self-stretch">' +
        '<span class="text-sm font-medium text-gray-900 dark:text-gray-100">' + escapeHtml(label) + "</span>" +
        '<span class="text-right text-sm ' + (strong ? "font-semibold text-gray-900 dark:text-white" : "font-normal text-gray-700 dark:text-gray-300") + '">' + escapeHtml(value) + "</span></div>";
    };
    return (
      '<div class="flex" data-pb-amount>' +
      '<div class="' + DETAIL_LABEL + '">Amount</div>' +
      '<div class="flex-1 p-4">' +
        '<div class="flex w-full max-w-md flex-col gap-2 rounded-md bg-gray-50 p-4 outline-1 -outline-offset-1 outline-gray-200 dark:bg-white/5 dark:outline-white/10">' +
          line("Payment amount", formatMoney(info.gross, cur)) +
          line(info.name, "−" + formatMoney(info.fee, cur)) +
          '<div class="self-stretch border-t border-gray-200 dark:border-white/10"></div>' +
          line("Net amount", formatMoney(info.net, cur), true) +
        "</div>" +
      "</div>" +
      "</div>"
    );
  }

  function buildAttachmentsSection(row) {
    var attachments = row && row.details && row.details.attachments;
    if (!attachments || !attachments.length) return "";
    var badges = "";
    attachments.forEach(function (att, idx) {
      badges +=
        '<button type="button" data-attachment-preview="true" data-attachment-name="' +
        escapeHtml((att && att.name) || "") +
        '" data-attachment-index="' +
        idx +
        '" command="show-modal" commandfor="gp-review-dialog" class="inline-flex items-center gap-1.5 rounded border border-gray-200 bg-gray-100 px-2 py-0.5 text-sm font-medium text-gray-800 transition-colors hover:bg-gray-200 dark:border-white/10 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10 cursor-pointer">' +
        ATTACHMENT_ICON +
        escapeHtml((att && att.name) || "") +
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

  function buildPaymentMethodDetailsSection(row) {
    if (
      !row ||
      (row.status !== "in_progress" &&
        row.status !== "paid" &&
        row.status !== "exception")
    )
      return "";
    var type = String(row.paymentMethodType || "").toLowerCase();
    if (type !== "card" && type !== "ach") return "";

    if (type === "card") {
      var cardLast4 =
        getDigits(row.cardLast4 || row.paymentMethodEnding || "").slice(-4) ||
        "0000";
      var cardFull = "4000 0000 0000 " + cardLast4;
      var expiry = row.cardExpiry || "12/2028";
      var cvcValue = row.cardCvc || "123";
      var holder =
        row.cardholderName ||
        (state.myCompanyProfile &&
          (window.getMyCompanyDisplayName
            ? window.getMyCompanyDisplayName(state.myCompanyProfile)
            : state.myCompanyProfile.legalName)) ||
        row.payeeName ||
        "Cardholder";
      var address =
        row.cardholderAddress ||
        (state.myCompanyProfile &&
          (window.getMyCompanyAddressText
            ? window.getMyCompanyAddressText(state.myCompanyProfile)
            : (state.myCompanyProfile.mailingAddress &&
                state.myCompanyProfile.mailingAddress.address) ||
              "")) ||
        "892 Innovation Blvd\nAustin, TX 78701\nUnited States";
      var cardNetworkValue = String(row.cardNetwork || "Visa");
      var typeIcon =
        cardNetworkValue.toLowerCase().indexOf("master") !== -1
          ? ICON_MASTERCARD
          : ICON_VISA;
      var numberId = "bp-payment-copy-" + ++paymentInfoCopyIdCounter;
      var expId = "bp-payment-copy-" + ++paymentInfoCopyIdCounter;
      var cvcId = "bp-payment-copy-" + ++paymentInfoCopyIdCounter;
      return (
        '<div class="flex">' +
        '<div class="' +
        DETAIL_LABEL +
        '">Payment Method<br>Details</div>' +
        '<div class="flex-1 p-4">' +
        '<div class="w-[460px] max-w-full">' +
        '<div data-payment-info-card class="flex flex-col items-start self-stretch">' +
        '<div class="flex items-center justify-between self-stretch rounded-t-md border border-gray-200 bg-gray-100 px-4 py-2 dark:border-white/10 dark:bg-white/10">' +
        '<span class="text-sm font-semibold text-gray-900 dark:text-gray-100">Card Details</span><span></span>' +
        "</div>" +
        '<div class="flex flex-col items-start gap-2 self-stretch rounded-b-md border-r border-b border-l border-gray-200 bg-gray-50 p-4 dark:border-white/10 dark:bg-white/5">' +
        '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Cardholder Name</span><span class="text-sm font-normal text-gray-700 dark:text-gray-300">' +
        escapeHtml(holder) +
        "</span></div>" +
        '<div class="grid grid-cols-2 gap-4 self-stretch items-start"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Cardholder Address</span><span class="text-sm font-normal text-gray-700 dark:text-gray-300 whitespace-pre-line">' +
        escapeHtml(address).replace(/\n/g, "<br>") +
        "</span></div>" +
        '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Type</span><span class="text-sm font-normal text-gray-700 dark:text-gray-300">' +
        typeIcon +
        "</span></div>" +
        '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Card Number</span><button type="button" data-copy-id="' +
        numberId +
        '" data-copy-enabled="false" data-card-copy-control="true" class="copy-btn -ml-1 inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-gray-700 dark:text-gray-300 pointer-events-none"><span id="' +
        numberId +
        '" data-mask-field="card-number" data-masked="•••• ' +
        escapeHtml(cardLast4) +
        '" data-revealed="' +
        escapeHtml(cardFull) +
        '" class="text-sm font-normal">•••• ' +
        escapeHtml(cardLast4) +
        '</span><span data-copy-icon="true" class="hidden">' +
        ICON_COPY +
        "</span></button></div>" +
        '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Valid Thru</span><button type="button" data-copy-id="' +
        expId +
        '" data-copy-enabled="false" data-card-copy-control="true" class="copy-btn -ml-1 inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-gray-700 dark:text-gray-300 pointer-events-none"><span id="' +
        expId +
        '" data-mask-field="card-expiry" data-masked="' +
        escapeHtml(expiry) +
        '" data-revealed="' +
        escapeHtml(expiry) +
        '" class="text-sm font-normal">' +
        escapeHtml(expiry) +
        '</span><span data-copy-icon="true" class="hidden">' +
        ICON_COPY +
        "</span></button></div>" +
        '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">' +
        window.CardNetwork.codeLabel(row.cardNetwork || cardFull, "2") +
        '</span><button type="button" data-copy-id="' +
        cvcId +
        '" data-copy-enabled="false" data-card-copy-control="true" class="copy-btn -ml-1 inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-gray-700 dark:text-gray-300 pointer-events-none"><span id="' +
        cvcId +
        '" data-mask-field="card-cvc" data-masked="•••" data-revealed="' +
        escapeHtml(cvcValue) +
        '" class="text-sm font-normal">•••</span><span data-copy-icon="true" class="hidden">' +
        ICON_COPY +
        "</span></button></div>" +
        '<div class="grid grid-cols-2 gap-4 self-stretch items-start"><span></span><button type="button" data-card-reveal-toggle data-revealed="false" class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded-md px-2.5 py-1.5 text-sm/5 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400 w-fit shrink-0 self-start"><span data-icon="reveal">' +
        ICON_EYE +
        '</span><span data-icon="hide" class="hidden">' +
        ICON_EYE_SLASH +
        "</span><span data-card-reveal-text>Reveal Details</span></button></div>" +
        "</div>" +
        "</div>" +
        "</div>" +
        "</div>" +
        "</div>"
      );
    }

    var bankLast4 =
      getDigits(row.bankLast4 || row.paymentMethodEnding || "").slice(-4) ||
      "0000";
    var acctId = "bp-payment-copy-" + ++paymentInfoCopyIdCounter;
    var routingId = "bp-payment-copy-" + ++paymentInfoCopyIdCounter;
    return (
      '<div class="flex">' +
      '<div class="' +
      DETAIL_LABEL +
      '">Payment Method<br>Details</div>' +
      '<div class="flex-1 p-4">' +
      '<div class="w-[460px] max-w-full">' +
      '<div data-ach-info-card class="flex flex-col items-start self-stretch">' +
      '<div class="flex items-center justify-between self-stretch rounded-t-md border border-gray-200 bg-gray-100 px-4 py-2 dark:border-white/10 dark:bg-white/10"><span class="text-sm font-semibold text-gray-900 dark:text-gray-100">Account Details</span><span></span></div>' +
      '<div class="flex flex-col items-start gap-2 self-stretch rounded-b-md border-r border-b border-l border-gray-200 bg-gray-50 p-4 dark:border-white/10 dark:bg-white/5">' +
      '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Name</span><span class="text-sm font-normal text-gray-700 dark:text-gray-300">' +
      escapeHtml(row.payeeName || "Account Holder") +
      "</span></div>" +
      '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Account Number</span><button type="button" data-copy-id="' +
      acctId +
      '" data-copy-enabled="false" data-ach-copy-control="true" class="copy-btn -ml-1 inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-gray-700 dark:text-gray-300 pointer-events-none"><span id="' +
      acctId +
      '" data-ach-mask-field="true" data-masked="••••' +
      escapeHtml(bankLast4) +
      '" data-revealed="' +
      escapeHtml(row.bankAccountNumber || "00000000" + bankLast4) +
      '" class="text-sm font-normal">••••' +
      escapeHtml(bankLast4) +
      '</span><span data-copy-icon="true" class="hidden">' +
      ICON_COPY +
      "</span></button></div>" +
      '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">Routing Number</span><button type="button" data-copy-id="' +
      routingId +
      '" data-copy-enabled="false" data-ach-copy-control="true" class="copy-btn -ml-1 inline-flex w-fit items-center gap-1.5 rounded-md px-1.5 py-0.5 text-gray-700 dark:text-gray-300 pointer-events-none"><span id="' +
      routingId +
      '" data-ach-mask-field="true" data-masked="••••1100" data-revealed="' +
      escapeHtml(row.bankRoutingNumber || "021000021") +
      '" class="text-sm font-normal">••••1100</span><span data-copy-icon="true" class="hidden">' +
      ICON_COPY +
      "</span></button></div>" +
      '<div class="grid grid-cols-2 gap-4 self-stretch items-start"><span></span><button type="button" data-ach-reveal-toggle data-revealed="false" class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded-md px-2.5 py-1.5 text-sm/5 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400 w-fit shrink-0 self-start"><span data-icon="reveal">' +
      ICON_EYE +
      '</span><span data-icon="hide" class="hidden">' +
      ICON_EYE_SLASH +
      "</span><span data-ach-reveal-text>Reveal Details</span></button></div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>"
    );
  }

  function buildActivityDescription(description, timestamp) {
    var copy = escapeHtml(description || "");
    if (!timestamp) return copy;
    return (
      copy +
      '<span class="text-gray-700 dark:text-gray-300"><span class="mx-1.5 text-base leading-none align-middle">&middot;</span>' +
      formatActivityLogDate(timestamp) +
      "</span>"
    );
  }

  function buildActivityLogItem(
    dotClasses,
    title,
    description,
    timestamp,
    showLine,
  ) {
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
      escapeHtml(title || "") +
      "</p>" +
      '<p class="text-sm text-gray-700 dark:text-gray-300">' +
      buildActivityDescription(description, timestamp) +
      "</p>" +
      "</div>" +
      "</div>"
    );
  }

  function buildActivityLogSection(row) {
    if (!row || typeof window.getActivityLog !== "function") return "";
    var log = window.getActivityLog(row);
    if (!log.length) return "";
    var items = log
      .map(function (item, idx) {
        var dotType = item && item.type;
        if (dotType === "pending") {
          dotType = "processing";
        }
        return buildActivityLogItem(
          getStatusDotClass(dotType),
          item && (item.title || item.label),
          item && item.description,
          item && item.timestamp,
          idx < log.length - 1,
        );
      })
      .join("");
    return (
      '<div class="flex">' +
      '<div class="' +
      DETAIL_LABEL +
      '">Activity Log</div>' +
      '<div class="flex-1 p-4">' +
      items +
      "</div>" +
      "</div>"
    );
  }

  function buildExpandedDetails(row) {
    var notes = buildNotesSection(row);
    var status = buildStatusSection(row);
    var attachments = buildAttachmentsSection(row);
    var paymentMethodDetails = buildPaymentMethodDetailsSection(row);
    var activity = buildActivityLogSection(row);
    var sections = [notes, status, buildPaidBenefitAmountSection(row), attachments].filter(Boolean);
    if (paymentMethodDetails)
      sections.push(DETAIL_SEPARATOR + paymentMethodDetails);
    if (activity) sections.push(DETAIL_SEPARATOR + activity);
    if (!sections.length) return "";
    return sections.join("");
  }

  function loadJsonWithFallbacks(paths) {
    // Single implementation lives in data-source.js.
    return window.DataSource.load(paths);
  }

  function matchesSearch(row, query) {
    if (!query) return true;
    var q = query.toLowerCase();
    var billNumber = String(row.billNumber || "").trim();
    var normalizedBillNumber = billNumber.replace(/^#/, "");
    var haystack = [
      billNumber,
      normalizedBillNumber,
      normalizedBillNumber ? "#" + normalizedBillNumber : "",
      row.payeeName,
      row.source,
      row.paymentMethod,
      row.paymentMethodType,
      row.exceptionReason,
      row.statusLabel || STATUS_LABELS[row.status] || row.status,
      String(row.amount),
      row.id,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.indexOf(q) !== -1;
  }


  function buildEmptyStateRow(colspan, title, description) {
    var empty = window.TableUi
      ? window.TableUi.emptyState({ title: title, text: description })
      : "<p>" + escapeHtml(title) + "</p>";
    return '<tr><td colspan="' + colspan + '" class="px-0">' + empty + "</td></tr>";
  }


  // Filter categories follow the table's columns (wiki/design-system/table-filter.md):
  // one category per filterable column header, the same on every tab, labelled like the
  // column. Rows with no value for a filtered column (e.g. Payment Date before payment)
  // simply don't match.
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
    return "$" + Number(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  var FILTER_CATEGORY_COLUMNS = {
    amount: "amount",
    payee: "payeeName",
    method: "paymentMethod",
    source: "source",
    due_date: "dueDate",
    initiated_date: "adDate",
    payment_date: "processedDate",
    status: "status",
    failure_reason: "failureReason",
  };

  function getFilterColumn(panel) {
    var key = FILTER_CATEGORY_COLUMNS[panel];
    if (!key) return null;
    // Before columns load, treat every category as available.
    if (!state.columns || !state.columns.length) return { key: key, label: "" };
    for (var i = 0; i < state.columns.length; i++) {
      if (state.columns[i] && state.columns[i].key === key) return state.columns[i];
    }
    return null;
  }

  function isFilterCategoryVisible(panel) {
    // Source is always offered, even on tabs where its column is switched off.
    return panel === "source" || !!getFilterColumn(panel);
  }

  function getFilterCategoryLabel(panel) {
    var col = getFilterColumn(panel);
    if (col && col.label) return col.label;
    return panel === "source" ? "Source" : "";
  }

  // ── Column header filters (column-filter.js) ──
  // Only the columns that had a header filter icon before TCDM-5238 (Payee, Source). Same filter set as the
  // global filter: Apply writes the applied values, then copies them into the global panel's draft.
  var COLUMN_FILTER_PANELS = { payeeName: "payee", source: "source" }; // column key → filter category
  var COLUMN_FILTER_LISTS = {
    payee: { set: "appliedSelectedPayees", wrap: "filterPayeesWrap", search: "Search payee" },
    source: { set: "appliedSelectedSources", wrap: "filterSourcesWrap" },
  };

  function isColumnFilterActive(panel) {
    var list = COLUMN_FILTER_LISTS[panel];
    return !!(list && state[list.set] && state[list.set].size);
  }

  function bindColumnFilters() {
    if (!window.ColumnFilter || !refs.table) return;
    window.ColumnFilter.bind(refs.table, {
      isActive: isColumnFilterActive,
      describe: function (panel) {
        copyAppliedFiltersToDraft();
        syncFilterUi();
        var list = COLUMN_FILTER_LISTS[panel];
        return {
          title: getFilterCategoryLabel(panel),
          search: list.search,
          options: window.ColumnFilter.optionsFrom(refs[list.wrap]),
        };
      },
      apply: function (panel, values) {
        state[COLUMN_FILTER_LISTS[panel].set] = new Set(values);
        copyAppliedFiltersToDraft();
        state.currentPage = 1;
        renderAll();
      },
    });
  }

  function getVisibleFilterCategories() {
    var visible = {};
    Object.keys(FILTER_CATEGORY_COLUMNS).forEach(function (panel) {
      visible[panel] = isFilterCategoryVisible(panel);
    });
    return visible;
  }

  function dateInRange(value, from, to) {
    var rowDate = toIsoDate(value);
    if (!rowDate) return false;
    if (from && rowDate < from) return false;
    if (to && rowDate > to) return false;
    return true;
  }

  function matchesFilters(row, visible) {
    visible = visible || getVisibleFilterCategories();
    if (
      visible.payee &&
      state.appliedSelectedPayees.size &&
      !state.appliedSelectedPayees.has(String((row && row.payeeName) || ""))
    )
      return false;
    if (
      visible.source &&
      state.appliedSelectedSources.size &&
      !state.appliedSelectedSources.has(row.source)
    )
      return false;
    if (
      visible.status &&
      state.appliedSelectedStatuses.size &&
      !state.appliedSelectedStatuses.has(row.status)
    )
      return false;
    if (
      visible.method &&
      state.appliedSelectedMethods.size &&
      !state.appliedSelectedMethods.has(row.paymentMethodType)
    )
      return false;
    if (
      visible.failure_reason &&
      state.appliedSelectedFailureReasons.size &&
      !state.appliedSelectedFailureReasons.has(getFailureReason(row))
    )
      return false;
    if (
      visible.initiated_date &&
      (state.appliedInitiatedDateFrom || state.appliedInitiatedDateTo) &&
      !dateInRange(
        row.adDate,
        state.appliedInitiatedDateFrom,
        state.appliedInitiatedDateTo,
      )
    )
      return false;
    if (
      visible.payment_date &&
      (state.appliedPaymentDateFrom || state.appliedPaymentDateTo) &&
      !dateInRange(
        row.processedDate,
        state.appliedPaymentDateFrom,
        state.appliedPaymentDateTo,
      )
    )
      return false;
    if (
      visible.amount &&
      (state.appliedAmountMin !== "" || state.appliedAmountMax !== "") &&
      !amountInRange(row.amount, state.appliedAmountMin, state.appliedAmountMax)
    )
      return false;
    if (
      visible.due_date &&
      (state.appliedDueDateFrom || state.appliedDueDateTo) &&
      !dateInRange(row.dueDate, state.appliedDueDateFrom, state.appliedDueDateTo)
    )
      return false;
    return true;
  }

  function compareValues(a, b) {
    if (a == null && b == null) return 0;
    if (a == null) return -1;
    if (b == null) return 1;
    if (typeof a === "number" && typeof b === "number") return a - b;
    var aDate = Date.parse(a);
    var bDate = Date.parse(b);
    if (!isNaN(aDate) && !isNaN(bDate)) return aDate - bDate;
    return String(a).localeCompare(String(b), undefined, {
      numeric: true,
      sensitivity: "base",
    });
  }

  // Two-tone sort arrows, same as the Users table (um-ui.js sortHeader): the
  // active half blue, the other dimmed; click the upper / lower arrow to pick asc / desc.
  var SORT_ARROW_UP = "M10 3C10.2652 3 10.5196 3.10536 10.7071 3.29289L13.7071 6.29289C14.0976 6.68342 14.0976 7.31658 13.7071 7.70711C13.3166 8.09763 12.6834 8.09763 12.2929 7.70711L10 5.41421L7.70711 7.70711C7.31658 8.09763 6.68342 8.09763 6.29289 7.70711C5.90237 7.31658 5.90237 6.68342 6.29289 6.29289L9.29289 3.29289C9.48043 3.10536 9.73478 3 10 3Z";
  var SORT_ARROW_DOWN = "M6.29289 12.2929C6.68342 11.9024 7.31658 11.9024 7.70711 12.2929L10 14.5858L12.2929 12.2929C12.6834 11.9024 13.3166 11.9024 13.7071 12.2929C14.0976 12.6834 14.0976 13.3166 13.7071 13.7071L10.7071 16.7071C10.3166 17.0976 9.68342 17.0976 9.29289 16.7071L6.29289 13.7071C5.90237 13.3166 5.90237 12.6834 6.29289 12.2929Z";
  var SORT_TONE_IDLE =
    "text-gray-400 group-hover:text-gray-600 dark:text-gray-500 dark:group-hover:text-gray-300";
  var SORT_TONE_ON = "text-blue-600 dark:text-blue-400";
  var SORT_TONE_DIM = "text-gray-300 dark:text-gray-600";

  function buildSortBadge(direction) {
    var upTone = !direction ? SORT_TONE_IDLE : direction === "asc" ? SORT_TONE_ON : SORT_TONE_DIM;
    var downTone = !direction ? SORT_TONE_IDLE : direction === "desc" ? SORT_TONE_ON : SORT_TONE_DIM;
    return (
      '<svg viewBox="0 0 20 20" aria-hidden="true" data-sort-arrows class="size-5 shrink-0">' +
      '<path fill="currentColor" class="' + upTone + '" d="' + SORT_ARROW_UP + '"/>' +
      '<path fill="currentColor" class="' + downTone + '" d="' + SORT_ARROW_DOWN + '"/>' +
      "</svg>"
    );
  }

  function sortRows(rows) {
    if (!state.sortKey || !state.sortDirection) return rows.slice();
    var dir = state.sortDirection === "asc" ? 1 : -1;
    return rows.slice().sort(function (a, b) {
      return compareValues(a[state.sortKey], b[state.sortKey]) * dir;
    });
  }

  function getTabRows() {
    return state.allRows.filter(function (row) {
      return row.status === state.activeTab;
    });
  }

  function getFilteredRows() {
    var visible = getVisibleFilterCategories();
    return sortRows(
      getTabRows().filter(function (row) {
        return matchesSearch(row, state.search) && matchesFilters(row, visible);
      }),
    );
  }

  function getRenderableColumns() {
    return getTabColumns(getVisibleColumns(state.columns));
  }

  /** The columns the active tab offers (and their per-tab labels), before Manage columns is applied. */
  /** Structural columns per tab (row selection, row action). Data columns are never removed per tab. */
  function getTabColumns(cols) {
    var tab = state.activeTab;
    return cols.filter(function (col) {
      if (!col) return false;
      if (col.type === "select") return tab === "ready_to_pay";
      if (col.type === "action") return tab !== "paid";
      return true;
    });
  }

  function normalizeRows(rows) {
    var payeesById = state.payeesById || {};
    var payeesByName = state.payeesByName || {};
    var methods = ["card", "ach", "wire", "smart_disburse", "smart_exchange"];
    return rows.map(function (row, idx) {
      var next = Object.assign({}, row);
      var payee =
        (next.payeeId && payeesById[next.payeeId]) ||
        (next.payeeName && payeesByName[next.payeeName]) ||
        null;
      if (payee) {
        next.payeeId = next.payeeId || payee.id;
        next.payeeName = payee.name || next.payeeName;
      }
      var methodType = String(next.paymentMethodType || "")
        .trim()
        .toLowerCase();
      if (!methodType) methodType = methods[idx % methods.length];
      next.paymentMethodType = methodType;

      if (methodType === "card") {
        var network = String(
          next.cardNetwork || (idx % 2 === 0 ? "Visa" : "Mastercard"),
        );
        var cardLast4 = getDigits(
          next.cardLast4 ||
            next.paymentMethodEnding ||
            String(4100 + (idx % 9000)),
        ).slice(-4);
        next.cardNetwork = network;
        next.cardLast4 = cardLast4;
        next.paymentMethod = network + " •••• " + cardLast4;
      } else if (methodType === "ach" || methodType === "wire") {
        var bankLast4 = getDigits(
          next.bankLast4 ||
            next.paymentMethodEnding ||
            String(1200 + (idx % 8000)),
        ).slice(-4);
        next.bankLast4 = bankLast4;
        next.paymentMethod =
          (methodType === "wire" ? "Wire" : "Bank") + " •••• " + bankLast4;
        // SX Paid Benefits (TCDM-5313): the payee took this payment as ACH Plus (net-settled).
        if (next.paidBenefitMethod === "ach-plus" && window.SXPaidBenefits && window.SXPaidBenefits.on())
          next.paymentMethod = "ACH Plus •••• " + bankLast4;
      } else if (methodType === "smart_exchange") {
        next.paymentMethod = "SMART Exchange";
      } else if (methodType === "smart_disburse") {
        next.paymentMethod = "SMART Disburse";
      } else {
        next.paymentMethodType = "smart_disburse";
        next.paymentMethod = "SMART Disburse";
      }
      if (next.status === "in_progress") {
        var statusType = next.statusType;
        if (!statusType) {
          statusType = idx % 3 === 0 ? "scheduled" : "processing";
        }
        next.statusType = statusType;
        if (statusType === "scheduled") {
          if (!next.scheduledFor) {
            var day = 14 + (idx % 10);
            var minute = idx % 2 === 0 ? "45" : "15";
            next.scheduledFor =
              "2026-07-" +
              String(day).padStart(2, "0") +
              "T00:" +
              minute +
              ":00";
          }
          next.statusLabel = "Scheduled";
          next.details = next.details || {};
          if (
            !Array.isArray(next.details.activityLog) ||
            !next.details.activityLog.length
          ) {
            next.details.activityLog = [
              {
                type: "scheduled",
                title: "Scheduled",
                description:
                  "Payment is scheduled for " +
                  formatScheduledDateTime(next.scheduledFor) +
                  ".",
              },
              {
                type: "event",
                title: "Queued",
                description:
                  "Payment request was queued and is waiting for the scheduled run.",
              },
            ];
          }
        } else if (statusType === "smart_disburse_pending") {
          next.statusLabel = SMART_DISBURSE_PENDING_STATUS_LABEL;
          next.processingStep = "Pending payee action";
        } else {
          next.statusLabel = "Processing";
          next.details = next.details || {};
          if (
            !Array.isArray(next.details.activityLog) ||
            !next.details.activityLog.length
          ) {
            next.details.activityLog = [
              {
                type: "processing",
                title: "Processing",
                description: "Payment is currently being processed.",
              },
              {
                type: "event",
                title: "Initiated",
                description: "Payment entered processing pipeline.",
              },
            ];
          }
        }
      }
      if (next.status === "exception") {
        next.statusLabel = "Failed";
      }
      next.exceptionReason = getFailureReason(next);
      next.failureReason = next.exceptionReason;
      return next;
    });
  }

  function indexPayees(payload) {
    var list = [];
    if (Array.isArray(payload)) list = payload;
    else if (payload && Array.isArray(payload.data)) list = payload.data;
    var byId = {};
    var byName = {};
    list.forEach(function (p) {
      if (!p) return;
      var id = String(p.id || "").trim();
      var name = String(p.name || "").trim();
      if (id) byId[id] = p;
      if (name) byName[name] = p;
    });
    state.payeesById = byId;
    state.payeesByName = byName;
  }

  function getTodayIsoDate() {
    var now = new Date();
    var y = now.getFullYear();
    var m = String(now.getMonth() + 1).padStart(2, "0");
    var d = String(now.getDate()).padStart(2, "0");
    return y + "-" + m + "-" + d;
  }

  function moveRowToInProgress(rowId) {
    var today = getTodayIsoDate();
    state.allRows = state.allRows.map(function (row) {
      if (String(row.id || "") !== String(rowId || "")) return row;
      var updated = Object.assign({}, row);
      updated.status = "in_progress";
      updated.statusType = "processing";
      updated.statusLabel = "Processing";
      updated.adDate = today;
      updated.details = Object.assign({}, updated.details || {});
      var previousActivity = Array.isArray(updated.details.activityLog)
        ? updated.details.activityLog
        : [];
      updated.details.activityLog = [
        {
          type: "processing",
          title: "Processing",
          description:
            "Payment was re-run on " +
            formatDate(today) +
            " and is currently processing.",
        },
        {
          type: "event",
          title: "Re-run confirmed",
          description:
            "Payment re-run was confirmed on " + formatDate(today) + ".",
        },
      ].concat(previousActivity);
      persistPayableOverride(updated);
      return updated;
    });
  }

  function openPayPage(rowId) {
    var selected = null;
    for (var i = 0; i < state.allRows.length; i++) {
      if (state.allRows[i] && String(state.allRows[i].id) === String(rowId)) {
        selected = state.allRows[i];
        break;
      }
    }
    var params = new URLSearchParams();
    params.set("view", "pay");
    params.set("tab", state.activeTab);
    if (selected) persistPayPageViewContext(selected);
    if (selected && selected.id) params.set("id", String(selected.id));
    if (selected && selected.billNumber)
      params.set("bill", String(selected.billNumber));
    window.location.href = "./payables-pay.html?" + params.toString();
  }

  function moveRowBackToReady(rowId) {
    state.allRows = state.allRows.map(function (row) {
      if (row.id !== rowId) return row;
      var wasPendingSmartDisburse = isPendingSmartDisburseRow(row);
      if (wasPendingSmartDisburse) reversePendingSmartDisburseFunds(row);
      var updated = Object.assign({}, row);
      updated.status = "ready_to_pay";
      updated.statusType = "";
      updated.statusLabel = "Ready to Pay";
      updated.processingStep = "";
      updated.scheduledFor = "";
      updated.adDate = "";
      updated.details = Object.assign({}, updated.details || {});
      delete updated.details.payPageState;
      updated.details.activityLog = [
        {
          type: "ready",
          title: "Ready to Pay",
          description: wasPendingSmartDisburse
            ? "SMART Disburse was canceled. Funds were returned from the Balance Account to the origination account."
            : "Payment was returned to Ready to Pay.",
        },
      ];
      persistPayableOverride(updated);
      return updated;
    });
  }

  function openDialogById(id) {
    var dialog = document.getElementById(id);
    if (!dialog || typeof dialog.showModal !== "function") return false;
    if (!dialog.open) dialog.showModal();
    return true;
  }

  function closeDialogById(id) {
    var dialog = document.getElementById(id);
    if (!dialog || typeof dialog.close !== "function") return;
    if (dialog.open) dialog.close();
  }

  function findRowById(rowId) {
    for (var i = 0; i < state.allRows.length; i += 1) {
      if (
        String((state.allRows[i] && state.allRows[i].id) || "") ===
        String(rowId || "")
      ) {
        return state.allRows[i];
      }
    }
    return null;
  }

  function setRerunDialogText(id, value) {
    var element = document.getElementById(id);
    if (element) element.textContent = String(value || "--");
  }

  function getRerunOriginationAccount(row) {
    var payPageState =
      row && row.details && row.details.payPageState
        ? row.details.payPageState
        : {};
    var selectedId = String(payPageState.originationAccountId || "").trim();
    var accounts = getStoredOriginationAccounts();
    var selected = null;

    for (var i = 0; i < accounts.length; i += 1) {
      if (
        selectedId &&
        String((accounts[i] && accounts[i].id) || "") === selectedId
      ) {
        selected = accounts[i];
        break;
      }
    }
    if (!selected) {
      for (var j = 0; j < accounts.length; j += 1) {
        if (
          String(
            (accounts[j] && accounts[j].accountType) || "",
          ).toLowerCase() !== "balance_account"
        ) {
          selected = accounts[j];
          break;
        }
      }
    }

    var name = selected
      ? String(
          selected.displayName ||
            selected.bankName ||
            selected.name ||
            "Origination Account",
        )
      : "Wells Fargo Account";
    var last4 = selected
      ? getDigits(
          selected.last4 ||
            selected.accountNumber ||
            selected.maskedAccount ||
            "",
        ).slice(-4)
      : "8419";
    return {
      name: name,
      sub: last4 ? "••••" + last4 : "Bank account",
    };
  }

  function getRerunRecipientSummary(row) {
    var type = String(
      (row && (row.paymentMethodType || row.method)) || "",
    ).toLowerCase();
    var last4 = getDigits(
      (row && (row.paymentMethodEnding || row.bankLast4 || row.cardLast4)) ||
        "",
    ).slice(-4);
    if (type === "card") {
      return String(row.cardNetwork || "Card") + (last4 ? " ••••" + last4 : "");
    }
    if (type === "ach" || type === "wire") {
      return (
        (type === "wire" ? "Wire account" : "Bank account") +
        (last4 ? " ••••" + last4 : "")
      );
    }
    return String(
      (row && (row.paymentMethodLabel || row.paymentMethod)) ||
        "Payment recipient",
    );
  }

  function syncRerunConfirmDialogContent(row) {
    if (!row) return;
    var origin = getRerunOriginationAccount(row);
    var method = String(
      row.paymentMethodLabel || row.paymentMethod || "Payment method",
    );
    var amount = formatMoney(row.amount, row.currency);
    setRerunDialogText(
      "bp-rerun-confirm-title",
      "Re-run " + amount + " payment",
    );
    setRerunDialogText("bp-rerun-origin-name", origin.name);
    setRerunDialogText("bp-rerun-origin-sub", origin.sub);
    setRerunDialogText("bp-rerun-recipient-name", row.payeeName || "Payee");
    setRerunDialogText("bp-rerun-recipient-sub", getRerunRecipientSummary(row));
    setRerunDialogText("bp-rerun-amount", amount);
    setRerunDialogText("bp-rerun-payee", row.payeeName || "Payee");
    setRerunDialogText("bp-rerun-method", method);
    setRerunDialogText("bp-rerun-date", formatDate(getTodayIsoDate()));
    setRerunDialogText("bp-rerun-failure-reason", getFailureReason(row));
  }

  function initRerunConfirmDialog() {
    var dialog = document.getElementById("bp-rerun-confirm-dialog");
    var confirmBtn = document.getElementById("bp-rerun-confirm-btn");
    if (!dialog || !confirmBtn) return;

    dialog.querySelectorAll("[data-bp-rerun-close]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        pendingRerunId = "";
        closeDialogById("bp-rerun-confirm-dialog");
      });
    });

    dialog.addEventListener("close", function () {
      pendingRerunId = "";
    });

    confirmBtn.addEventListener("click", function () {
      if (!pendingRerunId) {
        closeDialogById("bp-rerun-confirm-dialog");
        return;
      }
      moveRowToInProgress(pendingRerunId);
      pendingRerunId = "";
      state.currentPage = 1;
      renderAll();
      closeDialogById("bp-rerun-confirm-dialog");
    });
  }

  function syncScheduledCancelDialogContent(row) {
    var confirmBtn = document.getElementById("bp-schedule-cancel-confirm-btn");
    var titleEl = document.getElementById("bp-cancel-dialog-title");
    var copyEl = document.getElementById("bp-cancel-dialog-copy");
    var keepBtn = document.getElementById("bp-cancel-dialog-keep-btn");
    var isPendingSmartDisburse = isPendingSmartDisburseRow(row);
    if (titleEl)
      titleEl.textContent = isPendingSmartDisburse
        ? "Cancel SMART Disburse"
        : "Cancel Scheduled Payment";
    if (copyEl) {
      copyEl.textContent = isPendingSmartDisburse
        ? "Are you sure you want to cancel this SMART Disburse payment? This will void the SMART Disburse token and move the funds from the Balance Account back to the origination account."
        : "This will cancel the scheduled payment and move it back to Ready to Pay. Are you sure you want to continue?";
    }
    if (keepBtn)
      keepBtn.textContent = isPendingSmartDisburse
        ? "Keep In Progress"
        : "Keep Scheduled";
    if (confirmBtn)
      confirmBtn.textContent = isPendingSmartDisburse
        ? "Cancel SMART Disburse"
        : "Cancel Schedule";
  }

  function initScheduledCancelDialog() {
    var dialog = document.getElementById("bp-schedule-cancel-dialog");
    var confirmBtn = document.getElementById("bp-schedule-cancel-confirm-btn");
    if (!dialog || !confirmBtn) return;

    dialog.querySelectorAll("[data-bp-cancel-close]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        pendingScheduleCancelId = "";
        closeDialogById("bp-schedule-cancel-dialog");
      });
    });

    dialog.addEventListener("close", function () {
      pendingScheduleCancelId = "";
    });

    confirmBtn.addEventListener("click", function () {
      if (!pendingScheduleCancelId) {
        closeDialogById("bp-schedule-cancel-dialog");
        return;
      }
      moveRowBackToReady(pendingScheduleCancelId);
      pendingScheduleCancelId = "";
      state.currentPage = 1;
      renderAll();
      closeDialogById("bp-schedule-cancel-dialog");
    });
  }

  function renderPaymentMethodCell(row, cb) {
    var type = String((row && row.paymentMethodType) || "").toLowerCase();
    if (type === "ach" || type === "wire") {
      var achLast4 = getDigits(
        row && (row.bankLast4 || row.paymentMethodEnding || ""),
      ).slice(-4);
      return (
        '<td class="h-[52px] align-middle px-4 text-sm font-medium whitespace-nowrap text-gray-900 dark:text-white' +
        cb +
        '">' +
        '<span class="inline-flex items-center gap-x-2">' +
        ICON_ACH +
        '<span class="text-sm font-medium text-gray-900 dark:text-white">' +
        escapeHtml(achLast4 || "") +
        "</span>" +
        "</span>" +
        "</td>"
      );
    }
    if (type === "card") {
      var cardLast4 = getDigits(
        row && (row.cardLast4 || row.paymentMethodEnding || ""),
      ).slice(-4);
      var network = String((row && row.cardNetwork) || "").toLowerCase();
      var cardIcon =
        network.indexOf("master") !== -1 ? ICON_MASTERCARD : ICON_VISA;
      return (
        '<td class="h-[52px] align-middle px-4 text-sm font-medium whitespace-nowrap text-gray-900 dark:text-white' +
        cb +
        '">' +
        '<span class="inline-flex items-center gap-x-2">' +
        cardIcon +
        '<span class="text-sm font-medium text-gray-900 dark:text-white">' +
        escapeHtml(cardLast4 || "") +
        "</span>" +
        "</span>" +
        "</td>"
      );
    }
    if (type === "smart_disburse") {
      return (
        '<td class="h-[52px] align-middle px-4 text-sm font-medium whitespace-nowrap text-gray-900 dark:text-white' +
        cb +
        '">' +
        '<span class="inline-flex items-center gap-x-2">' +
        ICON_SMART_DISBURSE +
        '<span class="text-sm font-medium text-gray-900 dark:text-white">SMART Disburse</span></span>' +
        "</td>"
      );
    }
    if (type === "smart_exchange") {
      return (
        '<td class="h-[52px] align-middle px-4 text-sm font-medium whitespace-nowrap text-gray-900 dark:text-white' +
        cb +
        '">' +
        '<span class="inline-flex items-center gap-x-2">' +
        ICON_SMART_EXCHANGE +
        '<span class="text-sm font-medium text-gray-900 dark:text-white">SMART Exchange</span></span>' +
        "</td>"
      );
    }
    return (
      '<td class="h-[52px] align-middle px-4 text-sm font-medium whitespace-nowrap text-gray-900 dark:text-white' +
      cb +
      '">' +
      escapeHtml(
        row && row.paymentMethod ? row.paymentMethod : "SMART Disburse",
      ) +
      "</td>"
    );
  }

  function ensurePaymentMethodColumn(columns) {
    var list = Array.isArray(columns) ? columns.slice() : [];
    var hasColumn = list.some(function (col) {
      return col && col.key === "paymentMethod";
    });
    if (!hasColumn) {
      var payeeIndex = list.findIndex(function (col) {
        return col && col.key === "payeeName";
      });
      var paymentMethodColumn = {
        key: "paymentMethod",
        label: "Payment Method",
        sortable: true,
      };
      if (payeeIndex >= 0) {
        list.splice(payeeIndex + 1, 0, paymentMethodColumn);
      } else {
        list.push(paymentMethodColumn);
      }
    }
    list = list.map(function (col) {
      if (col && col.key === "paymentMethod") {
        return {
          key: "paymentMethod",
          label: "Payment Method",
          sortable: true,
        };
      }
      return col;
    });
    var hasFailureReasonColumn = list.some(function (col) {
      return col && col.key === "failureReason";
    });
    if (!hasFailureReasonColumn) {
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

  function getCompleteManageColumnsSchema() {
    return ensurePaymentMethodColumn(state.columns);
  }

  function getVisibleRows(filteredRows) {
    var start = (state.currentPage - 1) * state.pageSize;
    return filteredRows.slice(start, start + state.pageSize);
  }

  function updateTabUi() {
    if (refs.tabNav) {
      refs.tabNav.querySelectorAll("[data-tab]").forEach(function (tabEl) {
        var key = tabEl.getAttribute("data-tab");
        var isActive = key === state.activeTab;
        var isException = key === "exception";
        ACTIVE_TAB_LINK_CLASSES.forEach(function (c) {
          tabEl.classList.toggle(c, isActive && !isException);
        });
        EXCEPTION_TAB_LINK_CLASSES.forEach(function (c) {
          tabEl.classList.toggle(c, isActive && isException);
        });
        INACTIVE_TAB_LINK_CLASSES.forEach(function (c) {
          tabEl.classList.toggle(c, !isActive);
        });
        tabEl.setAttribute("aria-current", isActive ? "page" : "false");

        var badge = tabEl.querySelector("[data-tab-count]");
        if (badge) {
          ACTIVE_BADGE_CLASSES.forEach(function (c) {
            badge.classList.toggle(c, isActive && !isException);
          });
          INACTIVE_BADGE_CLASSES.forEach(function (c) {
            badge.classList.toggle(c, !isActive && !isException);
          });
          EXCEPTION_BADGE_CLASSES.forEach(function (c) {
            badge.classList.toggle(c, isException);
          });
        }
      });
    }
    if (refs.tabSelect) refs.tabSelect.value = state.activeTab;
  }

  function renderTabCounts() {
    var counts = {
      ready_to_pay: 0,
      in_progress: 0,
      paid: 0,
      exception: 0,
    };
    state.allRows.forEach(function (row) {
      if (counts[row.status] != null) counts[row.status] += 1;
    });
    document.querySelectorAll("[data-tab-count]").forEach(function (el) {
      var key = el.getAttribute("data-tab-count");
      if (counts[key] != null) el.textContent = String(counts[key]);
    });
    updatePaymentsCount(counts[state.activeTab] || 0);
    window.dispatchEvent(
      new CustomEvent("app-nav-counts", {
        detail: { bills: counts.ready_to_pay },
      }),
    );
  }

  function getBaseFilterRows() {
    return Array.isArray(state.allRows) ? state.allRows : [];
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

  function toIsoDate(value) {
    var str = String(value || "").slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(str) ? str : "";
  }

  function formatUsInput(value) {
    var digits = String(value || "")
      .replace(/\D/g, "")
      .slice(0, 8);
    if (!digits) return "";
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) return digits.slice(0, 2) + " / " + digits.slice(2);
    return (
      digits.slice(0, 2) + " / " + digits.slice(2, 4) + " / " + digits.slice(4)
    );
  }

  function usInputToIso(value) {
    var digits = String(value || "")
      .replace(/\D/g, "")
      .slice(0, 8);
    if (digits.length !== 8) return "";
    var mm = parseInt(digits.slice(0, 2), 10);
    var dd = parseInt(digits.slice(2, 4), 10);
    var yyyy = parseInt(digits.slice(4, 8), 10);
    if (Number.isNaN(mm) || Number.isNaN(dd) || Number.isNaN(yyyy)) return "";
    if (mm < 1 || mm > 12 || dd < 1 || dd > 31 || yyyy < 1900 || yyyy > 2099)
      return "";
    return (
      digits.slice(4, 8) + "-" + digits.slice(0, 2) + "-" + digits.slice(2, 4)
    );
  }

  function formatIsoAsUsInput(iso) {
    if (!toIsoDate(iso)) return "";
    return iso.slice(5, 7) + " / " + iso.slice(8, 10) + " / " + iso.slice(0, 4);
  }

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

  function normalizeFilterPanel(panel) {
    if (panel === "root") return "root";
    if (
      panel === "payee" ||
      panel === "source" ||
      panel === "status" ||
      panel === "method" ||
      panel === "failure_reason" ||
      panel === "initiated_date" ||
      panel === "due_date" ||
      panel === "payment_date" ||
      panel === "amount"
    )
      return panel;
    return "amount";
  }

  function copyAppliedFiltersToDraft() {
    state.selectedPayees = cloneSet(state.appliedSelectedPayees);
    state.selectedSources = cloneSet(state.appliedSelectedSources);
    state.selectedStatuses = cloneSet(state.appliedSelectedStatuses);
    state.selectedMethods = cloneSet(state.appliedSelectedMethods);
    state.selectedFailureReasons = cloneSet(
      state.appliedSelectedFailureReasons,
    );
    state.initiatedDateFrom = state.appliedInitiatedDateFrom || "";
    state.initiatedDateTo = state.appliedInitiatedDateTo || "";
    state.initiatedDateFromDraft = formatIsoAsUsInput(state.initiatedDateFrom);
    state.initiatedDateToDraft = formatIsoAsUsInput(state.initiatedDateTo);
    state.initiatedDateActiveField = "from";
    state.dueDateFrom = state.appliedDueDateFrom || "";
    state.dueDateTo = state.appliedDueDateTo || "";
    state.dueDateFromDraft = formatIsoAsUsInput(state.dueDateFrom);
    state.dueDateToDraft = formatIsoAsUsInput(state.dueDateTo);
    state.dueDateActiveField = "from";
    state.paymentDateFrom = state.appliedPaymentDateFrom || "";
    state.paymentDateTo = state.appliedPaymentDateTo || "";
    state.paymentDateFromDraft = formatIsoAsUsInput(state.paymentDateFrom);
    state.paymentDateToDraft = formatIsoAsUsInput(state.paymentDateTo);
    state.paymentDateActiveField = "from";
    state.amountMin = state.appliedAmountMin;
    state.amountMax = state.appliedAmountMax;
  }

  function commitDraftFilters() {
    state.appliedSelectedPayees = cloneSet(state.selectedPayees);
    state.appliedSelectedSources = cloneSet(state.selectedSources);
    state.appliedSelectedStatuses = cloneSet(state.selectedStatuses);
    state.appliedSelectedMethods = cloneSet(state.selectedMethods);
    state.appliedSelectedFailureReasons = cloneSet(
      state.selectedFailureReasons,
    );
    state.appliedInitiatedDateFrom = state.initiatedDateFrom || "";
    state.appliedInitiatedDateTo = state.initiatedDateTo || "";
    state.appliedDueDateFrom = state.dueDateFrom || "";
    state.appliedDueDateTo = state.dueDateTo || "";
    state.appliedPaymentDateFrom = state.paymentDateFrom || "";
    state.appliedPaymentDateTo = state.paymentDateTo || "";
    state.appliedAmountMin = state.amountMin;
    state.appliedAmountMax = state.amountMax;
  }

  function syncSelectedFiltersToAvailable() {
    var baseRows = getBaseFilterRows();
    var payeeSet = new Set();
    var sourceSet = new Set();
    var statusSet = new Set();
    var methodSet = new Set();
    var failureReasonSet = new Set();
    baseRows.forEach(function (row) {
      payeeSet.add(String((row && row.payeeName) || ""));
      sourceSet.add(String((row && row.source) || ""));
      statusSet.add(String((row && row.status) || ""));
      methodSet.add(String((row && row.paymentMethodType) || ""));
    });
    (Array.isArray(state.allRows) ? state.allRows : []).forEach(function (row) {
      if (getFailureReason(row)) failureReasonSet.add(getFailureReason(row));
    });

    Array.from(state.selectedPayees).forEach(function (payee) {
      if (!payeeSet.has(payee)) state.selectedPayees.delete(payee);
    });
    Array.from(state.appliedSelectedPayees).forEach(function (payee) {
      if (!payeeSet.has(payee)) state.appliedSelectedPayees.delete(payee);
    });
    Array.from(state.selectedSources).forEach(function (source) {
      if (!sourceSet.has(source)) state.selectedSources.delete(source);
    });
    Array.from(state.appliedSelectedSources).forEach(function (source) {
      if (!sourceSet.has(source)) state.appliedSelectedSources.delete(source);
    });
    Array.from(state.selectedStatuses).forEach(function (status) {
      if (!statusSet.has(status)) state.selectedStatuses.delete(status);
    });
    Array.from(state.appliedSelectedStatuses).forEach(function (status) {
      if (!statusSet.has(status)) state.appliedSelectedStatuses.delete(status);
    });
    Array.from(state.selectedMethods).forEach(function (method) {
      if (!methodSet.has(method)) state.selectedMethods.delete(method);
    });
    Array.from(state.appliedSelectedMethods).forEach(function (method) {
      if (!methodSet.has(method)) state.appliedSelectedMethods.delete(method);
    });
    Array.from(state.selectedFailureReasons).forEach(function (reason) {
      if (!failureReasonSet.has(reason))
        state.selectedFailureReasons.delete(reason);
    });
    Array.from(state.appliedSelectedFailureReasons).forEach(function (reason) {
      if (!failureReasonSet.has(reason))
        state.appliedSelectedFailureReasons.delete(reason);
    });
    state.initiatedDateFrom = toIsoDate(state.initiatedDateFrom);
    state.initiatedDateTo = toIsoDate(state.initiatedDateTo);
    state.appliedInitiatedDateFrom = toIsoDate(state.appliedInitiatedDateFrom);
    state.appliedInitiatedDateTo = toIsoDate(state.appliedInitiatedDateTo);
    state.initiatedDateFromDraft = formatUsInput(state.initiatedDateFromDraft);
    state.initiatedDateToDraft = formatUsInput(state.initiatedDateToDraft);
    if (
      state.initiatedDateFrom &&
      state.initiatedDateTo &&
      state.initiatedDateFrom > state.initiatedDateTo
    ) {
      state.initiatedDateTo = state.initiatedDateFrom;
    }
    if (
      state.appliedInitiatedDateFrom &&
      state.appliedInitiatedDateTo &&
      state.appliedInitiatedDateFrom > state.appliedInitiatedDateTo
    ) {
      state.appliedInitiatedDateTo = state.appliedInitiatedDateFrom;
    }
    state.dueDateFrom = toIsoDate(state.dueDateFrom);
    state.dueDateTo = toIsoDate(state.dueDateTo);
    state.appliedDueDateFrom = toIsoDate(state.appliedDueDateFrom);
    state.appliedDueDateTo = toIsoDate(state.appliedDueDateTo);
    state.dueDateFromDraft = formatUsInput(state.dueDateFromDraft);
    state.dueDateToDraft = formatUsInput(state.dueDateToDraft);
    state.paymentDateFrom = toIsoDate(state.paymentDateFrom);
    state.paymentDateTo = toIsoDate(state.paymentDateTo);
    state.appliedPaymentDateFrom = toIsoDate(state.appliedPaymentDateFrom);
    state.appliedPaymentDateTo = toIsoDate(state.appliedPaymentDateTo);
    state.paymentDateFromDraft = formatUsInput(state.paymentDateFromDraft);
    state.paymentDateToDraft = formatUsInput(state.paymentDateToDraft);
  }

  function renderPayeeFilters() {
    if (!refs.filterPayeesWrap) return;
    var counts = new Map();
    getBaseFilterRows().forEach(function (row) {
      var key = String((row && row.payeeName) || "");
      if (!key) return;
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    var rows = Array.from(counts.entries())
      .sort(function (a, b) {
        return a[0].localeCompare(b[0]);
      })
      .map(function (entry, idx) {
        return buildFilterCheckbox(
          "bp-table-filter-payee-" + idx,
          entry[0],
          String(entry[1]),
          entry[0],
          state.selectedPayees.has(entry[0]),
        );
      });
    refs.filterPayeesWrap.innerHTML = rows.join("");
  }

  function renderSourceFilters() {
    if (!refs.filterSourcesWrap) return;
    var counts = new Map();
    getBaseFilterRows().forEach(function (row) {
      var key = String((row && row.source) || "");
      if (!key) return;
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    var rows = Array.from(counts.entries())
      .sort(function (a, b) {
        return a[0].localeCompare(b[0]);
      })
      .map(function (entry, idx) {
        return buildFilterCheckbox(
          "bp-table-filter-source-" + idx,
          entry[0],
          String(entry[1]),
          entry[0],
          state.selectedSources.has(entry[0]),
        );
      });
    refs.filterSourcesWrap.innerHTML = rows.join("");
  }

  function renderStatusFilters() {
    if (!refs.filterStatusesWrap) return;
    var counts = {};
    getBaseFilterRows().forEach(function (row) {
      var key = String((row && row.status) || "");
      if (!key) return;
      counts[key] = (counts[key] || 0) + 1;
    });
    var statusOrder = ["ready_to_pay", "in_progress", "paid", "exception"];
    var rows = statusOrder
      .filter(function (key) {
        return counts[key] > 0;
      })
      .map(function (key) {
        return buildFilterCheckbox(
          "bp-table-filter-status-" + key,
          TAB_LABELS[key] || key,
          String(counts[key]),
          key,
          state.selectedStatuses.has(key),
        );
      });
    refs.filterStatusesWrap.innerHTML = rows.join("");
  }

  function renderMethodFilters() {
    if (!refs.filterMethodsWrap) return;
    var counts = {};
    getBaseFilterRows().forEach(function (row) {
      var key = String((row && row.paymentMethodType) || "");
      if (!key) return;
      counts[key] = (counts[key] || 0) + 1;
    });
    var labels = {
      card: "Card",
      ach: "ACH",
      wire: "Wire",
      smart_disburse: "SMART Disburse",
      smart_exchange: "SMART Exchange",
    };
    var order = ["card", "ach", "wire", "smart_disburse", "smart_exchange"];
    var rows = order
      .filter(function (key) {
        return counts[key] > 0;
      })
      .map(function (key, idx) {
        return buildFilterCheckbox(
          "bp-table-filter-method-" + idx,
          labels[key] || key,
          String(counts[key]),
          key,
          state.selectedMethods.has(key),
        );
      });
    refs.filterMethodsWrap.innerHTML = rows.join("");
  }

  function renderFailureReasonFilters() {
    if (!refs.filterFailureReasonsWrap) return;
    var counts = new Map();
    (Array.isArray(state.allRows) ? state.allRows : []).forEach(function (row) {
      var reason = getFailureReason(row);
      if (!reason) return;
      counts.set(reason, (counts.get(reason) || 0) + 1);
    });
    var rows = Array.from(counts.entries())
      .sort(function (a, b) {
        return a[0].localeCompare(b[0]);
      })
      .map(function (entry, idx) {
        return buildFilterCheckbox(
          "bp-table-filter-failure-reason-" + idx,
          entry[0],
          String(entry[1]),
          entry[0],
          state.selectedFailureReasons.has(entry[0]),
        );
      });
    refs.filterFailureReasonsWrap.innerHTML = rows.join("");
  }

  function renderFilterNavBadges() {
    if (!refs.filterCountBadges || !refs.filterCountBadges.length) return;
    refs.filterCountBadges.forEach(function (badge) {
      var panel = normalizeFilterPanel(
        badge.getAttribute("data-filter-count-badge"),
      );
      var count = getPanelDraftCount(panel);
      badge.textContent = String(count);
      badge.classList.toggle("hidden", count <= 0);
      badge.classList.toggle("inline-flex", count > 0);
    });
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

  var appliedFilterTotal = 0; // last applied-filter count, for the empty-state wording
  function renderFilterCountBadge(total) {
    appliedFilterTotal = total;
    var badges = document.querySelectorAll("[data-filter-count]");
    Array.prototype.forEach.call(badges, function (badge) {
      badge.textContent = total > 0 ? String(total) : "";
      badge.classList.toggle("hidden", total === 0);
      badge.classList.toggle("inline-flex", total > 0);
    });
  }

  function renderActiveFilters() {
    // Categories whose column the current tab hides are ignored, so they are not counted or shown.
    var visible = getVisibleFilterCategories();
    var countedSets = [];
    if (visible.payee) countedSets.push(state.appliedSelectedPayees);
    if (visible.source) countedSets.push(state.appliedSelectedSources);
    if (visible.status) countedSets.push(state.appliedSelectedStatuses);
    if (visible.method) countedSets.push(state.appliedSelectedMethods);
    if (visible.failure_reason)
      countedSets.push(state.appliedSelectedFailureReasons);
    if (
      visible.amount &&
      (state.appliedAmountMin !== "" || state.appliedAmountMax !== "")
    )
      countedSets.push({ size: 1 });
    var dateCount =
      (visible.initiated_date &&
      (state.appliedInitiatedDateFrom || state.appliedInitiatedDateTo)
        ? 1
        : 0) +
      (visible.due_date && (state.appliedDueDateFrom || state.appliedDueDateTo)
        ? 1
        : 0) +
      (visible.payment_date &&
      (state.appliedPaymentDateFrom || state.appliedPaymentDateTo)
        ? 1
        : 0);
    renderFilterCountBadge(countAppliedFilters(countedSets) + dateCount);

    if (!refs.activeFilters) return;
    var tags = [];
    if (
      visible.amount &&
      (state.appliedAmountMin !== "" || state.appliedAmountMax !== "")
    ) {
      tags.push({
        type: "amount",
        label: getFilterCategoryLabel("amount"),
        value:
          formatAmountBound(state.appliedAmountMin) +
          " - " +
          formatAmountBound(state.appliedAmountMax),
      });
    }
    if (visible.payee && state.appliedSelectedPayees.size) {
      var payeeText = Array.from(state.appliedSelectedPayees)
        .sort(function (a, b) {
          return a.localeCompare(b);
        })
        .join(", ");
      tags.push({
        type: "payee",
        label: getFilterCategoryLabel("payee"),
        value: payeeText,
      });
    }
    if (visible.source && state.appliedSelectedSources.size) {
      var sourceText = Array.from(state.appliedSelectedSources)
        .sort(function (a, b) {
          return a.localeCompare(b);
        })
        .join(", ");
      tags.push({
        type: "source",
        label: getFilterCategoryLabel("source"),
        value: sourceText,
      });
    }
    if (visible.status && state.appliedSelectedStatuses.size) {
      var statusText = Array.from(state.appliedSelectedStatuses)
        .sort(function (a, b) {
          return a.localeCompare(b);
        })
        .map(function (status) {
          return TAB_LABELS[status] || status;
        })
        .join(", ");
      tags.push({
        type: "status",
        label: getFilterCategoryLabel("status"),
        value: statusText,
      });
    }
    if (visible.method && state.appliedSelectedMethods.size) {
      var methodLabels = {
        card: "Card",
        ach: "ACH",
        wire: "Wire",
        smart_disburse: "SMART Disburse",
        smart_exchange: "SMART Exchange",
      };
      var methodText = Array.from(state.appliedSelectedMethods)
        .sort(function (a, b) {
          return a.localeCompare(b);
        })
        .map(function (method) {
          return methodLabels[method] || method;
        })
        .join(", ");
      tags.push({
        type: "method",
        label: getFilterCategoryLabel("method"),
        value: methodText,
      });
    }
    if (visible.failure_reason && state.appliedSelectedFailureReasons.size) {
      tags.push({
        type: "failure_reason",
        label: getFilterCategoryLabel("failure_reason"),
        value: Array.from(state.appliedSelectedFailureReasons)
          .sort(function (a, b) {
            return a.localeCompare(b);
          })
          .join(", "),
      });
    }
    function dateRangeText(from, to) {
      return (
        (from ? formatDate(from) : "Any") + " - " + (to ? formatDate(to) : "Any")
      );
    }
    if (
      visible.due_date &&
      (state.appliedDueDateFrom || state.appliedDueDateTo)
    ) {
      tags.push({
        type: "due_date",
        label: getFilterCategoryLabel("due_date"),
        value: dateRangeText(state.appliedDueDateFrom, state.appliedDueDateTo),
      });
    }
    if (
      visible.initiated_date &&
      (state.appliedInitiatedDateFrom || state.appliedInitiatedDateTo)
    ) {
      tags.push({
        type: "initiated_date",
        label: getFilterCategoryLabel("initiated_date"),
        value: dateRangeText(
          state.appliedInitiatedDateFrom,
          state.appliedInitiatedDateTo,
        ),
      });
    }
    if (
      visible.payment_date &&
      (state.appliedPaymentDateFrom || state.appliedPaymentDateTo)
    ) {
      tags.push({
        type: "payment_date",
        label: getFilterCategoryLabel("payment_date"),
        value: dateRangeText(
          state.appliedPaymentDateFrom,
          state.appliedPaymentDateTo,
        ),
      });
    }

    if (!tags.length) {
      refs.activeFilters.innerHTML = "";
      refs.activeFilters.classList.add("hidden");
      return;
    }
    refs.activeFilters.classList.remove("hidden");
    refs.activeFilters.innerHTML = tags
      .map(function (tag) {
        return window.TableUi.filterChip({
          label: tag.label,
          type: tag.type,
          value: tag.value,
        });
      })
      .join("");
  }

  function renderPaginationSkeleton() {
    if (!refs.pagination) return;
    refs.pagination.innerHTML =
      '<div class="flex w-full animate-pulse items-center justify-end gap-4">' +
      '<span class="inline-flex h-4 w-28 rounded bg-gray-200 dark:bg-white/15"></span>' +
      '<span class="inline-flex h-10 w-[75px] rounded-md bg-gray-200 dark:bg-white/15"></span>' +
      '<span class="inline-flex h-4 w-56 rounded bg-gray-200 dark:bg-white/15"></span>' +
      '<span class="inline-flex h-[30px] w-[138px] rounded-md bg-gray-200 dark:bg-white/15"></span>' +
      "</div>";
  }

  function renderTableSkeleton(renderColumns) {
    if (!refs.table) return;
    if (
      window.TableSkeleton &&
      typeof window.TableSkeleton.render === "function"
    ) {
      window.TableSkeleton.render({
        tableEl: refs.table,
        columns: (renderColumns || []).map(function (col) {
          if (col.key !== "billNumber") return col;
          return Object.assign({}, col, { label: "Bill<br>Reference" });
        }),
        rowCount: Math.min(10, state.pageSize),
        includeHeader: true,
        columnClass: columnWidthClass,
        headerAddon: function (col) {
          return COLUMN_FILTER_PANELS[col.key] && window.ColumnFilter
            ? window.ColumnFilter.icon(false)
            : "";
        },
      });
    } else {
      refs.table.innerHTML =
        '<tbody><tr><td class="px-4 py-8 text-sm text-gray-500 dark:text-gray-400">Loading...</td></tr></tbody>';
    }
    renderPaginationSkeleton();
    refreshStickyAction();
  }

  function startTabSwitchLoading(nextTab) {
    nextTab = normalizeTabKey(nextTab);
    if (!TAB_LABELS[nextTab] || nextTab === state.activeTab) return;
    if (tabLoadingTimer) {
      clearTimeout(tabLoadingTimer);
      tabLoadingTimer = null;
    }
    state.activeTab = nextTab;
    state.currentPage = 1;
    state.expandedRows.clear();
    state.isTabLoading = true;
    try {
      var nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set("tab", nextTab);
      window.history.replaceState({}, "", nextUrl.toString());
    } catch (err) {
      // Ignore URL update failures and continue switching tabs.
    }
    if (state.filterMenuOpen) {
      setFilterMenuOpen(false);
    }
    renderAll();
    tabLoadingTimer = setTimeout(function () {
      state.isTabLoading = false;
      tabLoadingTimer = null;
      renderAll();
    }, TAB_SWITCH_SKELETON_MS);
  }

  function clearPanelSelection(panel) {
    if (panel === "payee") {
      state.selectedPayees.clear();
    } else if (panel === "status") {
      state.selectedStatuses.clear();
    } else if (panel === "method") {
      state.selectedMethods.clear();
    } else if (panel === "failure_reason") {
      state.selectedFailureReasons.clear();
    } else if (panel === "initiated_date") {
      state.initiatedDateFrom = "";
      state.initiatedDateTo = "";
      state.initiatedDateFromDraft = "";
      state.initiatedDateToDraft = "";
      state.initiatedDateActiveField = "from";
    } else if (panel === "due_date") {
      state.dueDateFrom = "";
      state.dueDateTo = "";
      state.dueDateFromDraft = "";
      state.dueDateToDraft = "";
      state.dueDateActiveField = "from";
    } else if (panel === "amount") {
      state.amountMin = "";
      state.amountMax = "";
    } else if (panel === "payment_date") {
      state.paymentDateFrom = "";
      state.paymentDateTo = "";
      state.paymentDateFromDraft = "";
      state.paymentDateToDraft = "";
      state.paymentDateActiveField = "from";
    } else {
      state.selectedSources.clear();
    }
  }

  function getPanelDraftCount(panel) {
    if (panel === "payee") return state.selectedPayees.size;
    if (panel === "status") return state.selectedStatuses.size;
    if (panel === "method") return state.selectedMethods.size;
    if (panel === "failure_reason") return state.selectedFailureReasons.size;
    if (panel === "initiated_date")
      return state.initiatedDateFrom || state.initiatedDateTo ? 1 : 0;
    if (panel === "due_date")
      return state.dueDateFrom || state.dueDateTo ? 1 : 0;
    if (panel === "payment_date")
      return state.paymentDateFrom || state.paymentDateTo ? 1 : 0;
    if (panel === "amount")
      return state.amountMin !== "" || state.amountMax !== "" ? 1 : 0;
    return state.selectedSources.size;
  }

  function panelHasDraftSelection(panel) {
    return getPanelDraftCount(panel) > 0;
  }

  function panelDraftChanged(panel) {
    if (panel === "payee")
      return !setsEqual(state.selectedPayees, state.appliedSelectedPayees);
    if (panel === "status")
      return !setsEqual(state.selectedStatuses, state.appliedSelectedStatuses);
    if (panel === "method")
      return !setsEqual(state.selectedMethods, state.appliedSelectedMethods);
    if (panel === "failure_reason")
      return !setsEqual(
        state.selectedFailureReasons,
        state.appliedSelectedFailureReasons,
      );
    if (panel === "initiated_date") {
      return (
        state.initiatedDateFrom !== state.appliedInitiatedDateFrom ||
        state.initiatedDateTo !== state.appliedInitiatedDateTo
      );
    }
    if (panel === "due_date") {
      return (
        state.dueDateFrom !== state.appliedDueDateFrom ||
        state.dueDateTo !== state.appliedDueDateTo
      );
    }
    if (panel === "payment_date") {
      return (
        state.paymentDateFrom !== state.appliedPaymentDateFrom ||
        state.paymentDateTo !== state.appliedPaymentDateTo
      );
    }
    if (panel === "amount") {
      return (
        state.amountMin !== state.appliedAmountMin ||
        state.amountMax !== state.appliedAmountMax
      );
    }
    return !setsEqual(state.selectedSources, state.appliedSelectedSources);
  }

  function hasAnyDraftChanges() {
    return (
      panelDraftChanged("payee") ||
      panelDraftChanged("source") ||
      panelDraftChanged("status") ||
      panelDraftChanged("method") ||
      panelDraftChanged("failure_reason") ||
      panelDraftChanged("initiated_date") ||
      panelDraftChanged("due_date") ||
      panelDraftChanged("payment_date") ||
      panelDraftChanged("amount")
    );
  }

  function syncFilterApplyButtonState() {
    var activePanel = normalizeFilterPanel(state.activeFilterPanel);
    if (refs.filterClearBtn)
      refs.filterClearBtn.disabled = !panelHasDraftSelection(activePanel);
    if (refs.filterApplyActiveBtn)
      refs.filterApplyActiveBtn.disabled = !hasAnyDraftChanges();
    if (refs.filterCountBadges && refs.filterCountBadges.length)
      renderFilterNavBadges();
    if (refs.filterBtn)
      refs.filterBtn.dataset.hasDraft = hasAnyDraftChanges() ? "true" : "false";
    if (refs.filterBackdrop)
      refs.filterBackdrop.dataset.activePanel = activePanel;
  }

  function setFilterDetailPanelVisibility(panel) {
    if (refs.filterPayeePanel) refs.filterPayeePanel.classList.add("hidden");
    if (refs.filterSourcePanel) refs.filterSourcePanel.classList.add("hidden");
    if (refs.filterStatusPanel) refs.filterStatusPanel.classList.add("hidden");
    if (refs.filterMethodPanel) refs.filterMethodPanel.classList.add("hidden");
    if (refs.filterFailureReasonPanel)
      refs.filterFailureReasonPanel.classList.add("hidden");
    if (refs.filterInitiatedDatePanel)
      refs.filterInitiatedDatePanel.classList.add("hidden");
    if (refs.filterPayeePanel) refs.filterPayeePanel.classList.remove("flex");
    if (refs.filterSourcePanel) refs.filterSourcePanel.classList.remove("flex");
    if (refs.filterStatusPanel) refs.filterStatusPanel.classList.remove("flex");
    if (refs.filterMethodPanel) refs.filterMethodPanel.classList.remove("flex");
    if (refs.filterFailureReasonPanel)
      refs.filterFailureReasonPanel.classList.remove("flex");
    if (refs.filterInitiatedDatePanel)
      refs.filterInitiatedDatePanel.classList.remove("flex");
    if (refs.filterDueDatePanel) {
      refs.filterDueDatePanel.classList.add("hidden");
      refs.filterDueDatePanel.classList.remove("flex");
    }
    if (refs.filterAmountPanel) {
      refs.filterAmountPanel.classList.add("hidden");
      refs.filterAmountPanel.classList.remove("flex");
      if (panel === "amount") {
        refs.filterAmountPanel.classList.remove("hidden");
        refs.filterAmountPanel.classList.add("flex");
      }
    }
    if (refs.filterPaymentDatePanel) {
      refs.filterPaymentDatePanel.classList.add("hidden");
      refs.filterPaymentDatePanel.classList.remove("flex");
      if (panel === "payment_date") {
        refs.filterPaymentDatePanel.classList.remove("hidden");
        refs.filterPaymentDatePanel.classList.add("flex");
      }
    }
    if (panel === "due_date" && refs.filterDueDatePanel) {
      refs.filterDueDatePanel.classList.remove("hidden");
      refs.filterDueDatePanel.classList.add("flex");
    } else if (panel === "payee" && refs.filterPayeePanel) {
      refs.filterPayeePanel.classList.remove("hidden");
      refs.filterPayeePanel.classList.add("flex");
    } else if (panel === "source" && refs.filterSourcePanel) {
      refs.filterSourcePanel.classList.remove("hidden");
      refs.filterSourcePanel.classList.add("flex");
    } else if (panel === "status" && refs.filterStatusPanel) {
      refs.filterStatusPanel.classList.remove("hidden");
      refs.filterStatusPanel.classList.add("flex");
    } else if (panel === "method" && refs.filterMethodPanel) {
      refs.filterMethodPanel.classList.remove("hidden");
      refs.filterMethodPanel.classList.add("flex");
    } else if (panel === "failure_reason" && refs.filterFailureReasonPanel) {
      refs.filterFailureReasonPanel.classList.remove("hidden");
      refs.filterFailureReasonPanel.classList.add("flex");
    } else if (panel === "initiated_date" && refs.filterInitiatedDatePanel) {
      refs.filterInitiatedDatePanel.classList.remove("hidden");
      refs.filterInitiatedDatePanel.classList.add("flex");
    }
  }

  function syncFilterNavState(panel) {
    var navButtons = refs.filterMenu
      ? Array.from(
          refs.filterMenu.querySelectorAll(
            "[data-filter-nav][data-filter-open]",
          ),
        )
      : [];
    navButtons.forEach(function (button) {
      var isActive = button.getAttribute("data-filter-open") === panel;
      button.classList.toggle("bg-gray-100", isActive);
      button.classList.toggle("dark:bg-white/10", isActive);
      var chevron = button.querySelector("[data-nav-chevron]");
      if (chevron) chevron.classList.toggle("hidden", !isActive);
    });
  }

  function applyFilterMenuLayout() {
    if (!refs.filterMenu) return;
    var isMobileView = window.matchMedia("(max-width: 639px)").matches;
    if (isMobileView) {
      refs.filterMenu.style.position = "fixed";
      refs.filterMenu.style.left = "1rem";
      refs.filterMenu.style.right = "1rem";
      refs.filterMenu.style.bottom = "1rem";
      refs.filterMenu.style.top = "auto";
      refs.filterMenu.style.marginTop = "0";
      refs.filterMenu.style.margin = "0";
      refs.filterMenu.style.zIndex = "50";
      refs.filterMenu.style.maxWidth = "none";
      refs.filterMenu.style.width = "auto";
      refs.filterMenu.style.maxHeight = "calc(100dvh - 2rem)";
    } else {
      refs.filterMenu.style.position = "";
      refs.filterMenu.style.left = "";
      refs.filterMenu.style.right = "";
      refs.filterMenu.style.bottom = "";
      refs.filterMenu.style.top = "";
      refs.filterMenu.style.marginTop = "";
      refs.filterMenu.style.margin = "";
      refs.filterMenu.style.zIndex = "";
      refs.filterMenu.style.maxWidth = "";
      refs.filterMenu.style.width = "";
      refs.filterMenu.style.maxHeight = "";
      if (window.ColumnFilter) window.ColumnFilter.pinPanel(refs.filterMenu, refs.filterBtn);
    }
  }

  /** Show only the categories whose column is visible in the current tab, labelled like the column. */
  function syncFilterCategoryVisibility() {
    if (!refs.filterMenu) return;
    Array.prototype.forEach.call(
      refs.filterMenu.querySelectorAll("[data-filter-nav][data-filter-open]"),
      function (button) {
        var visible = isFilterCategoryVisible(
          button.getAttribute("data-filter-open"),
        );
        button.classList.toggle("hidden", !visible);
        button.classList.toggle("flex", visible);
      },
    );
    Array.prototype.forEach.call(
      refs.filterMenu.querySelectorAll("[data-filter-label]"),
      function (el) {
        var label = getFilterCategoryLabel(el.getAttribute("data-filter-label"));
        if (label) el.textContent = label;
      },
    );
  }

  function setFilterPanel(panel) {
    if (!refs.filterMenu) return;
    var normalizedPanel = normalizeFilterPanel(panel);
    if (!isFilterCategoryVisible(normalizedPanel)) normalizedPanel = "amount";
    state.activeFilterPanel = normalizedPanel;
    setFilterDetailPanelVisibility(normalizedPanel);
    syncFilterNavState(normalizedPanel);
    syncFilterApplyButtonState();
  }

  /** Rotate the Filter chevron while its menu is open, as the sidebar submenu does. */
  function setFilterChevron(open) {
    var chevrons = document.querySelectorAll("[data-filter-chevron]");
    Array.prototype.forEach.call(chevrons, function (c) {
      c.classList.toggle("rotate-180", !!open);
    });
  }
  function setFilterMenuOpen(nextOpen, openPanel) {
    if (!refs.filterMenu) return;
    state.filterMenuOpen = !!nextOpen;
    setFilterChevron(state.filterMenuOpen);
    applyFilterMenuLayout();
    if (refs.filterBtn)
      ["outline-2", "outline-offset-2", "outline-blue-600"].forEach(function (c) {
        refs.filterBtn.classList.toggle(c, state.filterMenuOpen);
      });
    if (state.filterMenuOpen) {
      copyAppliedFiltersToDraft();
      syncFilterUi();
      setFilterPanel(openPanel || "amount");
      refs.filterMenu.classList.remove(
        "invisible",
        "opacity-0",
        "pointer-events-none",
      );
      if (
        refs.filterBackdrop &&
        window.matchMedia("(max-width: 639px)").matches
      ) {
        refs.filterBackdrop.classList.remove(
          "invisible",
          "opacity-0",
          "pointer-events-none",
        );
      }
    } else {
      refs.filterMenu.classList.add(
        "invisible",
        "opacity-0",
        "pointer-events-none",
      );
      refs.filterMenu.style.width = "";
      refs.filterMenu.style.height = "";
      if (refs.filterBackdrop)
        refs.filterBackdrop.classList.add(
          "invisible",
          "opacity-0",
          "pointer-events-none",
        );
    }
  }

  function startFilterApplyLoading() {
    if (filterApplyLoadingTimer) {
      clearTimeout(filterApplyLoadingTimer);
      filterApplyLoadingTimer = null;
    }
    state.isTabLoading = true;
    setFilterMenuOpen(false);
    renderAll();
    filterApplyLoadingTimer = window.setTimeout(
      function () {
        filterApplyLoadingTimer = null;
        commitDraftFilters();
        state.isTabLoading = false;
        state.currentPage = 1;
        renderAll();
      },
      Math.floor(
        Math.random() *
          (FILTER_APPLY_SKELETON_MAX_MS - FILTER_APPLY_SKELETON_MIN_MS + 1),
      ) + FILTER_APPLY_SKELETON_MIN_MS,
    );
  }

  function applyOpenFilterSearches() {
    if (!refs.filterMenu) return;
    Array.prototype.forEach.call(
      refs.filterMenu.querySelectorAll("[data-filter-search]"),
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
            label.classList.toggle("hidden", !!query && text.indexOf(query) === -1);
          },
        );
      },
    );
  }

  function initTableFilterDropdown() {
    if (
      !refs.filterBtn ||
      !refs.filterMenu ||
      !refs.filterTrack ||
      !refs.filterRootPanel ||
      !refs.filterDetailSlot
    )
      return;

    syncFilterUi = function () {
      syncSelectedFiltersToAvailable();
      renderPayeeFilters();
      renderSourceFilters();
      renderStatusFilters();
      renderMethodFilters();
      renderFailureReasonFilters();
      renderActiveFilters();
      if (refs.filterDateFromInput)
        refs.filterDateFromInput.value =
          state.initiatedDateFromDraft ||
          formatIsoAsUsInput(state.initiatedDateFrom);
      if (refs.filterDateToInput)
        refs.filterDateToInput.value =
          state.initiatedDateToDraft ||
          formatIsoAsUsInput(state.initiatedDateTo);
      if (refs.filterDueFromInput)
        refs.filterDueFromInput.value =
          state.dueDateFromDraft || formatIsoAsUsInput(state.dueDateFrom);
      if (refs.filterDueToInput)
        refs.filterDueToInput.value =
          state.dueDateToDraft || formatIsoAsUsInput(state.dueDateTo);
      if (refs.filterPaymentFromInput)
        refs.filterPaymentFromInput.value =
          state.paymentDateFromDraft || formatIsoAsUsInput(state.paymentDateFrom);
      if (refs.filterPaymentToInput)
        refs.filterPaymentToInput.value =
          state.paymentDateToDraft || formatIsoAsUsInput(state.paymentDateTo);
      if (refs.filterAmountMinInput) refs.filterAmountMinInput.value = window.ColumnFilter ? window.ColumnFilter.formatAmount(state.amountMin, true) : state.amountMin;
      if (refs.filterAmountMaxInput) refs.filterAmountMaxInput.value = window.ColumnFilter ? window.ColumnFilter.formatAmount(state.amountMax, true) : state.amountMax;
      syncFilterCategoryVisibility();
      renderFilterNavBadges();
      applyOpenFilterSearches();
      syncFilterApplyButtonState();
      if (state.filterMenuOpen) {
        applyFilterMenuLayout();
        setFilterPanel(
          state.activeFilterPanel && state.activeFilterPanel !== "root"
            ? state.activeFilterPanel
            : "amount",
        );
      }
    };

    refs.filterBtn.addEventListener("click", function (event) {
      event.stopPropagation();
      var nextOpen = !state.filterMenuOpen;
      setFilterMenuOpen(nextOpen);
      if (nextOpen) refs.filterBtn.focus();
      syncFilterApplyButtonState();
    });

    refs.filterTrack.addEventListener("click", function (event) {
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

    refs.filterTrack.addEventListener("input", function (event) {
      var searchInput = event.target.closest("[data-filter-search]");
      if (!searchInput) return;
      applyOpenFilterSearches();
    });

    refs.filterTrack.addEventListener("change", function (event) {
      var checkbox = event.target.closest(
        'input[type="checkbox"][data-filter-value]',
      );
      if (!checkbox) return;
      var panelEl = checkbox.closest(
        "#bp-table-filter-payees, #bp-table-filter-sources, #bp-table-filter-statuses, #bp-table-filter-methods, #bp-table-filter-failure-reasons",
      );
      var value = checkbox.getAttribute("data-filter-value");
      if (!panelEl || !value) return;
      if (panelEl.id === "bp-table-filter-payees") {
        if (checkbox.checked) state.selectedPayees.add(value);
        else state.selectedPayees.delete(value);
      } else if (panelEl.id === "bp-table-filter-sources") {
        if (checkbox.checked) state.selectedSources.add(value);
        else state.selectedSources.delete(value);
      } else if (panelEl.id === "bp-table-filter-statuses") {
        if (checkbox.checked) state.selectedStatuses.add(value);
        else state.selectedStatuses.delete(value);
      } else if (panelEl.id === "bp-table-filter-failure-reasons") {
        if (checkbox.checked) state.selectedFailureReasons.add(value);
        else state.selectedFailureReasons.delete(value);
      } else {
        if (checkbox.checked) state.selectedMethods.add(value);
        else state.selectedMethods.delete(value);
      }
      renderFilterNavBadges();
      syncFilterApplyButtonState();
    });

    // prefix is the state key stem of the date range: "initiatedDate", "dueDate" or "paymentDate".
    function bindDateInput(inputEl, field, prefix) {
      if (!inputEl) return;
      var fromKey = prefix + "From";
      var toKey = prefix + "To";
      inputEl.addEventListener("focus", function () {
        state[prefix + "ActiveField"] = field === "to" ? "to" : "from";
      });
      inputEl.addEventListener("input", function () {
        var formatted = formatUsInput(inputEl.value);
        var iso = usInputToIso(formatted);
        inputEl.value = formatted;
        if (field === "to") {
          state[toKey + "Draft"] = formatted;
          state[toKey] = iso || "";
        } else {
          state[fromKey + "Draft"] = formatted;
          state[fromKey] = iso || "";
        }
        if (state[fromKey] && state[toKey] && state[fromKey] > state[toKey]) {
          if (field === "to") state[fromKey] = state[toKey];
          else state[toKey] = state[fromKey];
        }
        syncFilterApplyButtonState();
      });
    }

    bindDateInput(refs.filterDateFromInput, "from", "initiatedDate");
    bindDateInput(refs.filterDateToInput, "to", "initiatedDate");
    bindDateInput(refs.filterDueFromInput, "from", "dueDate");
    bindDateInput(refs.filterDueToInput, "to", "dueDate");
    bindDateInput(refs.filterPaymentFromInput, "from", "paymentDate");
    bindDateInput(refs.filterPaymentToInput, "to", "paymentDate");

    // Inline range calendar under each From / To pair (date-range-calendar.js).
    if (window.DateRangeCalendar) {
      [
        [refs.filterDateFromInput, refs.filterDateToInput],
        [refs.filterDueFromInput, refs.filterDueToInput],
        [refs.filterPaymentFromInput, refs.filterPaymentToInput],
      ].forEach(function (pair) {
        if (!pair[0] || !pair[1]) return;
        var host = pair[1].closest(".space-y-4");
        if (!host) return;
        var mount = document.createElement("div");
        host.appendChild(mount);
        window.DateRangeCalendar.attach(pair[0], pair[1], mount);
      });
    }

    function bindAmountInput(inputEl, field) {
      if (!inputEl) return;
      // US money display ("1,234.50"); the state keeps the plain number string.
      var CF = window.ColumnFilter;
      if (CF) CF.attachAmount(inputEl);
      inputEl.addEventListener("input", function () {
        if (!CF) inputEl.value = cleanAmountInput(inputEl.value);
        state[field] = CF ? CF.cleanAmount(inputEl.value) : inputEl.value;
        syncFilterApplyButtonState();
      });
    }
    bindAmountInput(refs.filterAmountMinInput, "amountMin");
    bindAmountInput(refs.filterAmountMaxInput, "amountMax");

    if (refs.filterClearBtn) {
      refs.filterClearBtn.addEventListener("click", function (event) {
        event.stopPropagation();
        if (refs.filterClearBtn.disabled) return;
        clearPanelSelection(normalizeFilterPanel(state.activeFilterPanel));
        syncFilterUi();
        if (window.DateRangeCalendar) window.DateRangeCalendar.refreshAll();
      });
    }

    if (refs.filterApplyActiveBtn) {
      refs.filterApplyActiveBtn.addEventListener("click", function (event) {
        event.stopPropagation();
        if (refs.filterApplyActiveBtn.disabled) return;
        startFilterApplyLoading();
      });
    }

    if (refs.filterBackdrop) {
      refs.filterBackdrop.addEventListener("click", function () {
        if (!state.filterMenuOpen) return;
        setFilterMenuOpen(false);
      });
    }

    if (refs.activeFilters) {
      refs.activeFilters.addEventListener("click", function (event) {
        var openBtn = event.target.closest("button[data-filter-tag-open]");
        if (openBtn) {
          event.preventDefault();
          event.stopPropagation();
          var panelType = openBtn.getAttribute("data-filter-tag-open");
          state.activeFilterPanel = panelType || "payee";
          setFilterMenuOpen(true);
          setFilterPanel(state.activeFilterPanel);
          syncFilterApplyButtonState();
          return;
        }
        var removeBtn = event.target.closest("button[data-filter-tag-remove]");
        if (!removeBtn) return;
        event.preventDefault();
        var type = removeBtn.getAttribute("data-filter-tag-remove");
        if (type === "payee") state.appliedSelectedPayees.clear();
        if (type === "source") state.appliedSelectedSources.clear();
        if (type === "status") state.appliedSelectedStatuses.clear();
        if (type === "method") state.appliedSelectedMethods.clear();
        if (type === "failure_reason")
          state.appliedSelectedFailureReasons.clear();
        if (type === "initiated_date") {
          state.appliedInitiatedDateFrom = "";
          state.appliedInitiatedDateTo = "";
          state.initiatedDateFromDraft = "";
          state.initiatedDateToDraft = "";
          if (refs.filterDateFromInput) refs.filterDateFromInput.value = "";
          if (refs.filterDateToInput) refs.filterDateToInput.value = "";
        }
        if (type === "due_date") {
          state.appliedDueDateFrom = "";
          state.appliedDueDateTo = "";
          state.dueDateFromDraft = "";
          state.dueDateToDraft = "";
          if (refs.filterDueFromInput) refs.filterDueFromInput.value = "";
          if (refs.filterDueToInput) refs.filterDueToInput.value = "";
        }
        if (type === "amount") {
          state.appliedAmountMin = "";
          state.appliedAmountMax = "";
          state.amountMin = "";
          state.amountMax = "";
          if (refs.filterAmountMinInput) refs.filterAmountMinInput.value = "";
          if (refs.filterAmountMaxInput) refs.filterAmountMaxInput.value = "";
        }
        if (type === "payment_date") {
          state.appliedPaymentDateFrom = "";
          state.appliedPaymentDateTo = "";
          state.paymentDateFromDraft = "";
          state.paymentDateToDraft = "";
          if (refs.filterPaymentFromInput) refs.filterPaymentFromInput.value = "";
          if (refs.filterPaymentToInput) refs.filterPaymentToInput.value = "";
        }
        state.currentPage = 1;
        syncFilterUi();
        renderAll();
      });
    }

    if (!filterDismissHandler) {
      filterDismissHandler = function (event) {
        if (!refs.filterDropdown || !state.filterMenuOpen) return;
        if (refs.filterDropdown.contains(event.target)) return;
        setFilterMenuOpen(false);
      };
      document.addEventListener("click", filterDismissHandler);
    }

    if (!filterResizeHandler) {
      filterResizeHandler = function () {
        if (!state.filterMenuOpen) return;
        applyFilterMenuLayout();
        setFilterPanel(
          state.activeFilterPanel && state.activeFilterPanel !== "root"
            ? state.activeFilterPanel
            : "amount",
        );
      };
      window.addEventListener("resize", filterResizeHandler);
    }
  }

  function initManageColumnsModal() {
    if (
      !refs.manageColumnsBtn ||
      !refs.manageColumnsDialog ||
      !refs.manageColumnsList ||
      !refs.manageColumnsApplyBtn ||
      !refs.manageColumnsResetBtn
    )
      return;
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

    var dragTargetPosition = "before";
    var dragTargetKey = "";

    function clearDropIndicators() {
      Array.from(
        refs.manageColumnsList.querySelectorAll("[data-drop-line]"),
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
        refs.manageColumnsList.querySelectorAll("[data-column-order-row]"),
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
      var allColumns = getCompleteManageColumnsSchema();
      var orderedColumns = getOrderedManageableColumns(allColumns);
      refs.manageColumnsList.innerHTML = orderedColumns
        .map(function (col) {
          var checked = columnVisibilityState.draftVisibleKeys.has(col.key);
          var visibleCount = orderedColumns.reduce(function (count, item) {
            return (
              count +
              (columnVisibilityState.draftVisibleKeys.has(item.key) ? 1 : 0)
            );
          }, 0);
          var disabled = checked && visibleCount <= 1;
          return buildManageColumnsRowHTML(col, checked, disabled);
        })
        .join("");
      refs.manageColumnsApplyBtn.disabled = !isColumnDraftDirty();
      refs.manageColumnsResetBtn.disabled = isColumnDraftDefault(allColumns);
    };

    refs.manageColumnsBtn.addEventListener("click", function () {
      cloneColumnDraftFromApplied(getCompleteManageColumnsSchema());
      syncManageColumnsUi();
    });

    refs.manageColumnsDialog.addEventListener("close", function () {
      draggingColumnKey = "";
      dragTargetKey = "";
      dragTargetPosition = "before";
      clearDropIndicators();
      cloneColumnDraftFromApplied(getCompleteManageColumnsSchema());
      syncManageColumnsUi();
      renderTable();
    });

    refs.manageColumnsApplyBtn.addEventListener("click", function () {
      if (refs.manageColumnsApplyBtn.disabled) return;
      commitColumnDraft();
      syncManageColumnsUi();
      renderTable();
      if (typeof refs.manageColumnsDialog.close === "function")
        refs.manageColumnsDialog.close();
    });

    refs.manageColumnsResetBtn.addEventListener("click", function () {
      resetColumnDraftToDefault(getCompleteManageColumnsSchema());
      syncManageColumnsUi();
      renderTable();
    });

    refs.manageColumnsList.addEventListener("change", function (event) {
      var input = event.target.closest("[data-column-visibility-toggle]");
      if (!input) return;
      var key = input.getAttribute("data-column-visibility-toggle");
      if (!key) return;
      if (input.checked) columnVisibilityState.draftVisibleKeys.add(key);
      else columnVisibilityState.draftVisibleKeys.delete(key);
      if (
        input.checked &&
        key === "failureReason" &&
        state.activeTab !== "exception"
      ) {
        startTabSwitchLoading("exception");
        return;
      }
      syncManageColumnsUi();
      renderTable();
    });

    refs.manageColumnsList.addEventListener("dragstart", function (event) {
      var handle = event.target.closest("[data-column-drag-handle]");
      if (!handle) return;
      draggingColumnKey = handle.getAttribute("data-column-drag-handle") || "";
      dragTargetKey = "";
      dragTargetPosition = "before";
      // Lift the whole row, not just the grip, and drag the row as the ghost.
      var row = handle.closest("[data-column-order-row]");
      liftRow(row, true);
      event.dataTransfer.effectAllowed = "move";
      try {
        event.dataTransfer.setData("text/plain", draggingColumnKey);
        if (row && event.dataTransfer.setDragImage) {
          var box = row.getBoundingClientRect();
          event.dataTransfer.setDragImage(
            row,
            event.clientX - box.left,
            event.clientY - box.top,
          );
        }
      } catch (error) {}
      // Figma: the row stays in place, faded, while its lifted copy follows the cursor.
      setTimeout(function () {
        liftRow(row, false);
        row.classList.add("opacity-40");
      }, 0);
    });

    refs.manageColumnsList.addEventListener("dragover", function (event) {
      if (!draggingColumnKey) return;
      event.preventDefault();
      var target = getNearestDropTarget(event.clientY);
      if (!target) {
        clearDropIndicators();
        return;
      }
      setDropIndicator(target.row, target.position);
      event.dataTransfer.dropEffect = "move";
    });

    refs.manageColumnsList.addEventListener("drop", function (event) {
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
        renderTable();
      }
      dragTargetKey = "";
    });

    refs.manageColumnsList.addEventListener("dragend", function () {
      clearAllLifts(refs.manageColumnsList);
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

    cloneColumnDraftFromApplied(getCompleteManageColumnsSchema());
    syncManageColumnsUi();
  }

  function renderTable() {
    if (!refs.table) return;
    var renderColumns = getRenderableColumns();
    var filteredRows = getFilteredRows();
    updatePaymentsCount(filteredRows.length);
    if (state.isTabLoading || state.isInitialLoading || state.isSearchLoading) {
      renderTableSkeleton(renderColumns);
      return;
    }

    var totalPages = Math.max(
      1,
      Math.ceil(filteredRows.length / state.pageSize),
    );
    if (state.currentPage > totalPages) state.currentPage = totalPages;

    var visibleRows = getVisibleRows(filteredRows);
    var visibleIds = visibleRows.map(function (r) {
      return r.id;
    });
    var selectedVisibleCount = visibleIds.filter(function (id) {
      return state.selectedRowIds.has(id);
    }).length;
    var allVisibleSelected =
      visibleRows.length > 0 && selectedVisibleCount === visibleRows.length;
    var hasSomeVisibleSelected =
      selectedVisibleCount > 0 && !allVisibleSelected;

    function buildHeaderLabel(col) {
      if (col.key === "billNumber") return "Bill<br>Reference";
      return escapeHtml(col.label);
    }

    function buildHeaderFilterButton(panel, label) {
      return window.ColumnFilter
        ? window.ColumnFilter.button(panel, label, isColumnFilterActive(panel), {
            style: "bills",
          })
        : "";
    }

    var headerHtml =
      '<thead class="bg-white dark:bg-gray-900"><tr>' +
      renderColumns
        .map(function (col) {
          var base =
            "border-b border-dashed border-gray-200 align-middle dark:border-white/10";
          if (col.type === "expand") {
            return (
              '<th class="' +
              base +
              columnWidthClass(col) +
              ' h-[52px] text-center"><span class="sr-only">Expand</span></th>'
            );
          }
          if (col.type === "select") {
            return (
              "" +
              '<th class="' +
              base +
              columnWidthClass(col) +
              ' h-[52px] text-center">' +
              '<div class="flex items-center justify-center">' +
              '<app-checkbox bare input-id="bp-select-all"' +
              (allVisibleSelected ? " checked" : "") +
              "></app-checkbox>" +
              "</div>" +
              "</th>"
            );
          }
          if (col.type === "action") {
            return (
              '<th data-action-column scope="col" class="' +
              base +
              columnWidthClass(col) +
              ' h-[52px] bg-white dark:bg-gray-900"><span class="sr-only">Action</span></th>'
            );
          }

          var headerTextClass =
            "text-xs font-medium uppercase tracking-[0.6px] text-gray-500 dark:text-gray-400";
          var alignEnd = col.key === "amount";
          // Header filter icons: only Payee and Source (TCDM-5238).
          var filterPanel = COLUMN_FILTER_PANELS[col.key] || "";
          var sortButton = col.sortable
            ? '<button type="button" data-sort-key="' +
              col.key +
              '" class="group inline-flex cursor-pointer items-center gap-1 rounded-sm ' +
              (alignEnd ? "justify-end " : "") +
              headerTextClass +
              " focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600" +
              '"><span class="' +
              (col.key === "billNumber"
                ? "text-left leading-4"
                : "whitespace-nowrap") +
              '">' +
              buildHeaderLabel(col) +
              "</span>" +
              buildSortBadge(
                state.sortKey === col.key ? state.sortDirection : "",
              ) +
              "</button>"
            : '<span class="' +
              headerTextClass +
              " " +
              (col.key === "billNumber"
                ? "leading-4"
                : "whitespace-nowrap") +
              '">' +
              buildHeaderLabel(col) +
              "</span>";
          var content =
            '<div class="flex items-center gap-1' +
            (alignEnd ? " justify-end" : "") +
            '">' +
            sortButton +
            (filterPanel
              ? buildHeaderFilterButton(filterPanel, col.label)
              : "") +
            "</div>";
          return (
            '<th class="' +
            base +
            columnWidthClass(col) +
            " h-[52px]" +
            (alignEnd ? " text-right" : " text-left") +
            '">' +
            content +
            "</th>"
          );
        })
        .join("") +
      "</tr></thead>";

    var bodyRows = visibleRows
      .map(function (row, rowIndex) {
        var isLastRow = rowIndex === visibleRows.length - 1;
        var cb = isLastRow
          ? ""
          : " border-b border-gray-200 dark:border-white/10";
        var expanded = state.expandedRows.has(row.id);
        var actionBgClass = expanded
          ? " bg-gray-100 dark:bg-gray-900 dark:bg-linear-to-r dark:from-white/5 dark:to-white/5"
          : " bg-white dark:bg-gray-900";
        var rowCells = renderColumns
          .map(function (col) {
            if (col.type === "expand") {
              return (
                "" +
                '<td class="h-[52px] p-0 align-middle text-center whitespace-nowrap' +
                columnWidthClass(col) +
                cb +
                '">' +
                '<button type="button" data-expand-id="' +
                row.id +
                '" aria-expanded="' +
                (expanded ? "true" : "false") +
                '" class="inline-flex h-[52px] w-full cursor-default items-center justify-center">' +
                '<svg class="size-4 text-gray-600 dark:text-gray-300 transition-transform duration-200' +
                (expanded ? " rotate-90" : "") +
                '" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>' +
                "</button>" +
                "</td>"
              );
            }
            if (col.type === "select") {
              return (
                "" +
                '<td class="h-[52px] align-middle text-center whitespace-nowrap' +
                columnWidthClass(col) +
                cb +
                '">' +
                '<div class="flex items-center justify-center">' +
                '<app-checkbox bare data-row-select-id="' +
                row.id +
                '"' +
                (state.selectedRowIds.has(row.id) ? " checked" : "") +
                "></app-checkbox>" +
                "</div>" +
                "</td>"
              );
            }
            if (col.type === "action") {
              var isScheduledAction =
                row.status === "scheduled" ||
                (row.status === "in_progress" &&
                  row.statusType === "scheduled");
              var isPendingSmartDisburseAction = isPendingSmartDisburseRow(row);
              var actionButton =
                isScheduledAction || isPendingSmartDisburseAction
                  ? '<button type="button" data-cancel-id="' +
                    row.id +
                    '" class="rounded-md bg-gray-100 px-2.5 py-1.5 text-sm font-semibold text-gray-700 hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 dark:bg-white/10 dark:text-gray-200 dark:hover:bg-white/20 dark:focus-visible:outline-white/40">Cancel</button>'
                  : row.status === "in_progress"
                    ? '<span class="inline-flex h-8"></span>'
                    : row.status === "exception"
                      ? '<button type="button" data-rerun-id="' +
                        row.id +
                        '" class="rounded-md bg-gray-100 px-2.5 py-1.5 text-sm font-semibold text-gray-700 hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500 dark:bg-white/10 dark:text-gray-200 dark:hover:bg-white/20 dark:focus-visible:outline-white/40">Re-run</button>'
                      : '<button type="button" data-pay-id="' +
                        row.id +
                        '" class="cursor-pointer rounded-md bg-blue-600 px-2.5 py-1.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-500 dark:shadow-none dark:hover:bg-blue-400 dark:focus-visible:outline-blue-500">Pay</button>';
              return (
                '<td data-action-column class="h-[52px] align-middle whitespace-nowrap text-right text-sm font-medium' +
                columnWidthClass(col) +
                cb +
                actionBgClass +
                // Opaque sticky cell: same white/5 layer as the row, over gray-900 (as exchanges-table.js),
                // so the pinned Pay column does not show a lighter block on dark hover.
                ' group-hover:bg-gray-50 dark:group-hover:bg-gray-900 dark:group-hover:bg-linear-to-r dark:group-hover:from-white/5 dark:group-hover:to-white/5">' +
                actionButton +
                "</td>"
              );
            }
            if (col.key === "amount") {
              return (
                '<td class="h-[52px] align-middle text-right whitespace-nowrap' +
                columnWidthClass(col) +
                cb +
                '">' +
                '<span class="inline-flex items-center justify-end gap-1">' +
                '<span class="text-sm font-medium text-gray-900 dark:text-white">' +
                escapeHtml(formatMoney(row.amount, row.currency)) +
                "</span>" +
                '<span class="text-sm font-normal text-gray-500 dark:text-gray-400">' +
                escapeHtml(row.currency || "USD") +
                "</span></span>" +
                // SX Paid Benefits (TCDM-5313): what the payee received after the fee.
                (function () {
                  var pb = window.SXPaidBenefits;
                  var info = pb && pb.netSettled ? pb.netSettled(row) : null;
                  return info
                    ? '<span data-pb-net class="block text-xs/4 font-normal text-gray-500 dark:text-gray-400">Net ' +
                        escapeHtml(formatMoney(info.net, row.currency)) + "</span>"
                    : "";
                })() +
                "</td>"
              );
            }
            if (col.key === "dueDate") {
              // Figma SH Sandbox 4157:108789: an overdue date is amber with a (!) icon.
              // A paid payable is never "overdue".
              var pastDue =
                isPastDue(row.dueDate) &&
                String(row.status || "").toLowerCase() !== "paid";
              var overdueDays = pastDue
                ? Math.round(
                    (new Date(getTodayIsoDate() + "T00:00:00") -
                      new Date(String(row.dueDate).slice(0, 10) + "T00:00:00")) /
                      86400000,
                  )
                : 0;
              var overdueLabel =
                overdueDays + (overdueDays === 1 ? " day" : " days") + " overdue";
              return (
                '<td class="h-[52px] align-middle text-sm font-normal whitespace-nowrap' +
                columnWidthClass(col) +
                cb +
                '">' +
                '<span class="inline-flex items-center gap-1 ' +
                (pastDue
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-gray-500 dark:text-gray-400") +
                '">' +
                escapeHtml(formatDate(row.dueDate)) +
                (pastDue
                  ? '<span tabindex="0" role="img" aria-label="' +
                    overdueLabel +
                    '" data-tooltip="' +
                    overdueLabel +
                    '" class="inline-flex rounded-full text-amber-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:text-amber-400"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path fill-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0v-4.5A.75.75 0 0 1 10 5Zm0 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clip-rule="evenodd" /></svg></span>'
                  : "") +
                "</span>" +
                "</td>"
              );
            }
            if (col.key === "adDate" || col.key === "processedDate") {
              return (
                '<td class="h-[52px] align-middle text-sm font-normal whitespace-nowrap text-gray-500 dark:text-gray-400' +
                columnWidthClass(col) +
                cb +
                '">' +
                escapeHtml(formatDate(row[col.key])) +
                "</td>"
              );
            }
            if (col.type === "status" || col.key === "status") {
              if (row.status === "in_progress" && row.statusType === "scheduled") {
                var scheduledText = formatScheduledDateTime(row.scheduledFor);
                return (
                  '<td class="h-[52px] align-middle whitespace-nowrap' +
                  columnWidthClass(col) +
                  cb +
                  '">' +
                  '<span class="group/scheduled relative inline-flex cursor-default select-none">' +
                  buildBadgeHTML(statusBadgeOptions(row)) +
                  '<span class="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 hidden -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-lg bg-gray-900 p-3 text-sm/5 font-normal text-gray-100 shadow-xs group-hover/scheduled:inline-flex dark:bg-gray-950 dark:ring-1 dark:ring-white/10">' +
                  ICON_SCHEDULED +
                  "<span>Scheduled for: " +
                  escapeHtml(scheduledText) +
                  "</span>" +
                  "</span>" +
                  "</span>" +
                  "</td>"
                );
              }
              return (
                '<td class="h-[52px] align-middle whitespace-nowrap' +
                columnWidthClass(col) +
                cb +
                '">' +
                buildBadgeHTML(statusBadgeOptions(row)) +
                "</td>"
              );
            }
            if (col.key === "billNumber") {
              var billValue = escapeHtml(
                row[col.key] == null ? "--" : row[col.key],
              );
              return (
                '<td class="h-[52px] align-middle text-sm font-normal whitespace-nowrap text-gray-500 dark:text-gray-400' +
                columnWidthClass(col) +
                cb +
                '">' +
                billValue +
                "</td>"
              );
            }
            if (col.key === "paymentMethod") {
              return renderPaymentMethodCell(row, cb);
            }
            if (col.key === "failureReason") {
              return (
                '<td class="h-[52px] align-middle text-sm leading-5 font-medium whitespace-nowrap text-gray-900 dark:text-white' +
                columnWidthClass(col) +
                cb +
                '">' +
                escapeHtml(getFailureReason(row) || "--") +
                "</td>"
              );
            }
            if (col.key === "payeeName" || col.key === "source") {
              return (
                '<td class="h-[52px] align-middle whitespace-nowrap' +
                columnWidthClass(col) +
                cb +
                '">' +
                '<span class="block max-w-full truncate text-sm font-medium text-gray-900 dark:text-white">' +
                escapeHtml(row[col.key] == null ? "--" : row[col.key]) +
                "</span></td>"
              );
            }
            return (
              '<td class="h-[52px] align-middle text-sm font-normal whitespace-nowrap text-gray-500 dark:text-gray-400' +
              columnWidthClass(col) +
              cb +
              '">' +
              escapeHtml(row[col.key] == null ? "--" : row[col.key]) +
              "</td>"
            );
          })
          .join("");

        var expandedHtml = "";
        if (expanded) {
          expandedHtml =
            "" +
            "<tr>" +
            '<td colspan="' +
            renderColumns.length +
            '" class="bg-white dark:bg-gray-900 ' +
            (isLastRow ? "" : "border-b border-gray-200 dark:border-white/10") +
            '">' +
            buildExpandedDetails(row) +
            "</td>" +
            "</tr>";
        }

        return (
          '<tr class="group cursor-pointer ' +
          (expanded ? "bg-gray-100 dark:bg-white/5 " : "") +
          'hover:bg-gray-50 dark:hover:bg-white/5">' +
          rowCells +
          "</tr>" +
          expandedHtml
        );
      })
      .join("");

    if (!bodyRows) {
      // Figma [R1] text when the tab is simply empty; the search/filter hint when they emptied it.
      bodyRows = buildEmptyStateRow(
        renderColumns.length,
        "No payables found",
        state.search || appliedFilterTotal > 0
          ? "Try a different search or adjust the active filters to find matching bills."
          : "Looks like you don't have any outstanding payments in here.",
      );
    }

    refs.table.innerHTML =
      headerHtml +
      '<tbody class="bg-white dark:bg-gray-900">' +
      bodyRows +
      "</tbody>";
    if (window.TableUi) window.TableUi.fitEmptyStates();

    var selectAll = document.getElementById("bp-select-all");
    if (selectAll) {
      selectAll.indeterminate = hasSomeVisibleSelected;
    }

    updateSelectionActions();
    renderPagination(filteredRows.length, visibleRows.length);
    refreshStickyAction();
  }

  // Pinned Pay column, same approach as the Users table (um-ui.js STUCK_CLASSES):
  // no divider line, just a soft gradient on its left edge while the table overflows.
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
      table.closest("[data-table-scroll]") || table.closest(".overflow-x-auto");
    if (!scroller) return function () {};

    function sync() {
      var maxScrollLeft = scroller.scrollWidth - scroller.clientWidth;
      var isOverflowing = maxScrollLeft > 0.5;
      var actionColumns = table.querySelectorAll("[data-action-column]");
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

  function getPageNumbers(current, total) {
    if (total <= 7) {
      var all = [];
      for (var i = 1; i <= total; i++) all.push(i);
      return all;
    }
    var pages = [];
    pages.push(1);
    if (current > 3) pages.push("...");
    var rangeStart = Math.max(2, current - 1);
    var rangeEnd = Math.min(total - 1, current + 1);
    for (var j = rangeStart; j <= rangeEnd; j++) pages.push(j);
    if (current < total - 2) pages.push("...");
    pages.push(total);
    return pages;
  }

  function renderPagination(totalItems, visibleCount) {
    if (!refs.pagination) return;

    var total = totalItems;
    var page = state.currentPage;
    var size = state.pageSize;
    var totalPages = Math.max(1, Math.ceil(total / size));
    var start = Math.min((page - 1) * size + 1, total);
    var end = Math.min(page * size, total);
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
          ? "font-semibold text-gray-900 bg-gray-50 dark:text-white dark:bg-white/5"
          : "text-gray-700 dark:text-gray-300") +
        ' hover:bg-gray-100 hover:text-gray-900 focus:bg-gray-100 focus:text-gray-900 focus:outline-hidden dark:hover:bg-white/5 dark:hover:text-white dark:focus:bg-white/5 dark:focus:text-white">' +
        opt +
        "</a>";
    });

    var rangeLabel = total ? start + " - " + end : "0 - 0";
    refs.pagination.innerHTML =
      '<div class="flex w-full flex-wrap items-center justify-end gap-4">' +
      // Phones: let "Rows per Page / Showing / buttons" wrap instead of running off the card.
      '<div class="flex flex-wrap items-center justify-end gap-x-4 gap-y-3 sm:h-10 sm:flex-nowrap">' +
      '<span class="text-sm font-normal text-gray-700 dark:text-gray-300">Rows per Page:</span>' +
      '<el-dropdown class="inline-block">' +
      '<button type="button" class="inline-flex h-10 w-[75px] items-center justify-between rounded-md border border-gray-300 bg-white px-3 text-base leading-6 font-medium text-gray-900 shadow-[0px_1px_1px_rgba(0,0,0,0.05)] hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-white/15 dark:bg-white/5 dark:text-white dark:shadow-none dark:hover:bg-white/10">' +
      size +
      tableIcon("select-chevron.svg", 20, 20) +
      "</button>" +
      '<el-menu anchor="bottom end" popover class="w-[75px] rounded-md bg-white shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(1)] dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10 transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none">' +
      '<div class="py-1">' +
      optionsHTML +
      "</div>" +
      "</el-menu>" +
      "</el-dropdown>" +
      '<p class="text-sm font-normal whitespace-nowrap text-gray-700 dark:text-gray-300">' +
      "Showing " +
      '<span class="font-semibold">' +
      rangeLabel +
      "</span> of " +
      '<span class="font-semibold">' +
      total +
      "</span> results" +
      "</p>" +
      '<div class="flex items-start gap-2" aria-label="Pagination">' +
      pageIconButton(
        'data-page-first',
        "First page",
        "page-first.svg",
        isFirstPage,
      ) +
      pageIconButton(
        "data-page-prev",
        "Previous page",
        "page-prev.svg",
        isFirstPage,
      ) +
      pageIconButton(
        "data-page-next",
        "Next page",
        "page-next.svg",
        isLastPage,
      ) +
      pageIconButton(
        "data-page-last",
        "Last page",
        "page-last.svg",
        isLastPage,
      ) +
      "</div>" +
      "</div>" +
      "</div>";
  }

  /** Export data for TableExport: every filtered row of the active tab, 8 columns. */
  function getExportData() {
    var rows = getFilteredRows();
    var columns = [
      "amount",
      "billNumber",
      "payeeName",
      "paymentMethod",
      "source",
      "dueDate",
      "adDate",
      "statusLabel",
    ];
    var headers = [
      "Amount",
      "Bill Reference",
      "Payee",
      "Payment Method",
      "Source",
      "Due Date",
      "Date Initiated",
      "Status",
    ];
    var activeTab = document.querySelector('nav[aria-label="Tabs"] [data-tab][aria-current="page"] span');
    var label = activeTab ? activeTab.textContent.trim() : "";
    return {
      columns: headers,
      label: label,
      title: "Bills and Payables" + (label ? " — " + label : ""),
      rows: rows.map(function (row) {
        return columns.map(function (key) {
          return key === "amount"
            ? formatMoney(row.amount, row.currency)
            : key === "dueDate" || key === "adDate"
              ? formatDate(row[key])
              : key === "statusLabel"
                ? getDisplayStatusLabel(row)
                : row[key];
        });
      }),
    };
  }

  function bindEvents() {
    if (refs.searchInput) {
      refs.searchInput.addEventListener("input", function (e) {
        state.search = String(e.target.value || "").trim();
        state.currentPage = 1;
        state.isSearchLoading = true;
        if (searchLoadingTimer) clearTimeout(searchLoadingTimer);
        renderTable();
        searchLoadingTimer = setTimeout(function () {
          state.isSearchLoading = false;
          searchLoadingTimer = null;
          renderTable();
        }, SEARCH_SKELETON_MS);
      });
    }

    if (refs.refreshBtn) {
      refs.refreshBtn.addEventListener("click", function () {
        if (state.isTabLoading || state.isInitialLoading) return;
        state.isTabLoading = true;
        renderAll();
        refreshHalfTurns += 1;
        var icon = refs.refreshBtn.querySelector("img, svg");
        if (icon) {
          icon.style.transition = "transform 800ms ease-out";
          icon.style.transform = "rotate(" + refreshHalfTurns * 180 + "deg)";
        }
        setTimeout(function () {
          state.isTabLoading = false;
          renderAll();
          if (icon) icon.style.transition = "";
          if (typeof window.showGlobalTopToast === "function") {
            window.showGlobalTopToast("Data synced. You're up to date.");
          }
        }, MANUAL_REFRESH_SKELETON_MS);
      });
    }

    // Export = format menu (CSV / JSON / Excel / PDF), table-export.js.
    if (refs.exportBtn && window.TableExport) {
      window.TableExport.attach(refs.exportBtn, { name: "bills-payables", getData: getExportData });
    }

    if (refs.tabNav && refs.tabNav.dataset.tabBound !== "1") {
      refs.tabNav.dataset.tabBound = "1";
      refs.tabNav.addEventListener("click", function (e) {
        var tab = e.target.closest("[data-tab]");
        if (!tab) return;
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function")
          e.stopImmediatePropagation();
        var key = normalizeTabKey(tab.getAttribute("data-tab"));
        startTabSwitchLoading(key);
      });
    }

    if (refs.tabSelect && refs.tabSelect.dataset.tabBound !== "1") {
      refs.tabSelect.dataset.tabBound = "1";
      refs.tabSelect.addEventListener("change", function (e) {
        var key = normalizeTabKey(e.target.value);
        startTabSwitchLoading(key);
      });
    }

    if (refs.table) {
      refs.table.addEventListener("click", function (e) {
        var previewBtn = e.target.closest("[data-attachment-preview]");
        if (previewBtn) {
          e.preventDefault();
          e.stopPropagation();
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

        var cardRevealBtn = e.target.closest("[data-card-reveal-toggle]");
        if (cardRevealBtn) {
          e.preventDefault();
          var cardSection = cardRevealBtn.closest("[data-payment-info-card]");
          if (!cardSection) return;

          function setCardCopyVisible(copyBtn, visible) {
            if (!copyBtn) return;
            copyBtn.setAttribute(
              "data-copy-enabled",
              visible ? "true" : "false",
            );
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

          var revealed = cardRevealBtn.getAttribute("data-revealed") === "true";
          revealed = !revealed;
          cardRevealBtn.setAttribute("data-revealed", String(revealed));
          cardSection
            .querySelectorAll("[data-mask-field]")
            .forEach(function (field) {
              var maskedValue = field.getAttribute("data-masked") || "";
              var revealedValue = field.getAttribute("data-revealed") || "";
              field.textContent = revealed
                ? revealedValue || maskedValue
                : maskedValue;
            });
          cardSection
            .querySelectorAll('[data-card-copy-control="true"]')
            .forEach(function (copyAction) {
              setCardCopyVisible(copyAction, revealed);
            });
          var revealIcon = cardRevealBtn.querySelector('[data-icon="reveal"]');
          var hideIcon = cardRevealBtn.querySelector('[data-icon="hide"]');
          var text = cardRevealBtn.querySelector("[data-card-reveal-text]");
          if (revealIcon) revealIcon.classList.toggle("hidden", revealed);
          if (hideIcon) hideIcon.classList.toggle("hidden", !revealed);
          if (text)
            text.textContent = revealed ? "Hide Details" : "Reveal Details";
          return;
        }

        var achRevealBtn = e.target.closest("[data-ach-reveal-toggle]");
        if (achRevealBtn) {
          e.preventDefault();
          var achSection = achRevealBtn.closest("[data-ach-info-card]");
          if (!achSection) return;

          function setAchCopyVisible(copyBtn, visible) {
            if (!copyBtn) return;
            copyBtn.setAttribute(
              "data-copy-enabled",
              visible ? "true" : "false",
            );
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

          var achRevealed =
            achRevealBtn.getAttribute("data-revealed") === "true";
          achRevealed = !achRevealed;
          achRevealBtn.setAttribute("data-revealed", String(achRevealed));
          achSection
            .querySelectorAll('[data-ach-mask-field="true"]')
            .forEach(function (field) {
              var maskedValue = field.getAttribute("data-masked") || "";
              var revealedValue = field.getAttribute("data-revealed") || "";
              field.textContent = achRevealed
                ? revealedValue || maskedValue
                : maskedValue;
            });
          achSection
            .querySelectorAll('[data-ach-copy-control="true"]')
            .forEach(function (copyAction) {
              setAchCopyVisible(copyAction, achRevealed);
            });
          var achRevealIcon = achRevealBtn.querySelector(
            '[data-icon="reveal"]',
          );
          var achHideIcon = achRevealBtn.querySelector('[data-icon="hide"]');
          var achText = achRevealBtn.querySelector("[data-ach-reveal-text]");
          if (achRevealIcon)
            achRevealIcon.classList.toggle("hidden", achRevealed);
          if (achHideIcon) achHideIcon.classList.toggle("hidden", !achRevealed);
          if (achText)
            achText.textContent = achRevealed
              ? "Hide Details"
              : "Reveal Details";
          return;
        }

        var payBtn = e.target.closest("[data-pay-id]");
        if (payBtn) {
          openPayPage(payBtn.getAttribute("data-pay-id"));
          return;
        }

        var cancelBtn = e.target.closest("[data-cancel-id]");
        if (cancelBtn) {
          pendingScheduleCancelId = String(
            cancelBtn.getAttribute("data-cancel-id") || "",
          ).trim();
          if (!pendingScheduleCancelId) return;
          var pendingRow = null;
          for (var i = 0; i < state.allRows.length; i += 1) {
            if (
              String((state.allRows[i] && state.allRows[i].id) || "") ===
              pendingScheduleCancelId
            ) {
              pendingRow = state.allRows[i];
              break;
            }
          }
          syncScheduledCancelDialogContent(pendingRow);
          openDialogById("bp-schedule-cancel-dialog");
          return;
        }

        var rerunBtn = e.target.closest("[data-rerun-id]");
        if (rerunBtn) {
          pendingRerunId = String(
            rerunBtn.getAttribute("data-rerun-id") || "",
          ).trim();
          if (!pendingRerunId) return;
          var rerunRow = findRowById(pendingRerunId);
          if (!rerunRow) {
            pendingRerunId = "";
            return;
          }
          syncRerunConfirmDialogContent(rerunRow);
          openDialogById("bp-rerun-confirm-dialog");
          return;
        }

        // Header filter icons open their own dropdown (column-filter.js, bound in bindColumnFilters).
        if (e.target.closest("[data-column-filter]")) return;

        var sortBtn = e.target.closest("[data-sort-key]");
        if (sortBtn) {
          var sortKey = sortBtn.getAttribute("data-sort-key");
          // Mouse click on the arrows: upper half = asc, lower half = desc
          // (clicking the active arrow again turns sorting off).
          var arrows = e.target.closest && e.target.closest("[data-sort-arrows]");
          if (arrows && e.detail > 0) {
            var box = arrows.getBoundingClientRect();
            var picked = e.clientY < box.top + box.height / 2 ? "asc" : "desc";
            if (state.sortKey === sortKey && state.sortDirection === picked) {
              state.sortKey = "";
              state.sortDirection = "";
            } else {
              state.sortKey = sortKey;
              state.sortDirection = picked;
            }
          } else if (state.sortKey !== sortKey) {
            state.sortKey = sortKey;
            state.sortDirection = "asc";
          } else if (state.sortDirection === "asc") {
            state.sortDirection = "desc";
          } else if (state.sortDirection === "desc") {
            state.sortDirection = "";
            state.sortKey = "";
          } else {
            state.sortDirection = "asc";
          }
          state.currentPage = 1;
          renderTable();
          return;
        }

        var expandBtn = e.target.closest("[data-expand-id]");
        var clickedRow = e.target.closest("tbody tr");
        if (
          !expandBtn &&
          clickedRow &&
          !e.target.closest("button, a, input, label, select, textarea")
        ) {
          expandBtn = clickedRow.querySelector("[data-expand-id]");
        }
        if (expandBtn) {
          var rowId = expandBtn.getAttribute("data-expand-id");
          if (state.expandedRows.has(rowId)) state.expandedRows.delete(rowId);
          else state.expandedRows.add(rowId);
          renderTable();
        }
      });

      refs.table.addEventListener("change", function (e) {
        var rowCheckbox = e.target.closest("[data-row-select-id]");
        if (rowCheckbox) {
          var rowId = rowCheckbox.getAttribute("data-row-select-id");
          if (rowCheckbox.checked) state.selectedRowIds.add(rowId);
          else state.selectedRowIds.delete(rowId);
          renderTable();
          return;
        }

        var selectAll = e.target.closest("#bp-select-all");
        if (selectAll) {
          var visibleRows = getVisibleRows(getFilteredRows());
          visibleRows.forEach(function (row) {
            if (selectAll.checked) state.selectedRowIds.add(row.id);
            else state.selectedRowIds.delete(row.id);
          });
          renderTable();
        }
      });
    }

    var deselectBtn = document.querySelector("[data-deselect-all]");
    if (deselectBtn) {
      deselectBtn.addEventListener("click", function () {
        state.selectedRowIds.clear();
        renderTable();
      });
    }

    if (refs.pagination) {
      refs.pagination.addEventListener("click", function (e) {
        var pageSizeLink = e.target.closest("[data-page-size]");
        if (pageSizeLink) {
          e.preventDefault();
          var newSize = parseInt(
            pageSizeLink.getAttribute("data-page-size"),
            10,
          );
          if (newSize && newSize !== state.pageSize) {
            state.pageSize = newSize;
            state.currentPage = 1;
            renderTable();
          }
          return;
        }

        var pageNumLink = e.target.closest("[data-page-num]");
        if (pageNumLink) {
          e.preventDefault();
          var targetPage = parseInt(
            pageNumLink.getAttribute("data-page-num"),
            10,
          );
          if (targetPage && targetPage !== state.currentPage) {
            state.currentPage = targetPage;
            renderTable();
          }
          return;
        }

        var totalPages = Math.max(
          1,
          Math.ceil(getFilteredRows().length / state.pageSize),
        );
        var first = e.target.closest("[data-page-first]");
        var last = e.target.closest("[data-page-last]");
        var prev = e.target.closest("#bp-page-prev");
        var next = e.target.closest("#bp-page-next");
        if (!prev) prev = e.target.closest("[data-page-prev]");
        if (!next) next = e.target.closest("[data-page-next]");
        if (first) {
          e.preventDefault();
          if (state.currentPage !== 1) {
            state.currentPage = 1;
            renderTable();
          }
          return;
        }
        if (last) {
          e.preventDefault();
          if (state.currentPage !== totalPages) {
            state.currentPage = totalPages;
            renderTable();
          }
          return;
        }
        if (prev) {
          e.preventDefault();
          state.currentPage = Math.max(1, state.currentPage - 1);
          renderTable();
        }
        if (next) {
          e.preventDefault();
          state.currentPage = Math.min(totalPages, state.currentPage + 1);
          renderTable();
        }
      });
    }
  }

  function renderAll() {
    renderTabCounts();
    updateTabUi();
    syncFilterUi();
    syncManageColumnsUi();
    renderTable();
  }

  function init() {
    initRefs();
    if (!refs.table || !refs.pagination) return;
    try {
      window.dispatchEvent(new CustomEvent("bp:loading-start"));
    } catch (err) {}
    try {
      var params = new URLSearchParams(window.location.search || "");
      var initialTab = normalizeTabKey(params.get("tab"));
      if (TAB_LABELS[initialTab]) state.activeTab = initialTab;
    } catch (err) {
      // Ignore malformed query params.
    }
    var initialLoadStartedAt = Date.now();
    state.isInitialLoading = true;
    renderTableSkeleton([]);

    Promise.all([
      loadJsonWithFallbacks(JSON_PATH_FALLBACKS),
      loadJsonWithFallbacks(PAYEES_PATH_FALLBACKS).catch(function () {
        return { data: [] };
      }),
      typeof window.getMyCompanyProfile === "function"
        ? window.getMyCompanyProfile().catch(function () {
            return null;
          })
        : Promise.resolve(null),
    ])
      .then(function (results) {
        var payload = results[0];
        var payeesPayload = results[1];
        state.myCompanyProfile = results[2] || null;
        indexPayees(payeesPayload);
        state.columns = ensurePaymentMethodColumn(
          (payload && payload.tableConfig && payload.tableConfig.columns) || [],
        );
        state.allRows = normalizeRows(
          applyStoredPayableOverrides((payload && payload.data) || []),
        );
        // Demo deep link: ?expand=<bill number or row id> opens that row's details after the skeleton
        // (e.g. ?pb=1&tab=paid&expand=VR-01129 for the Paid Benefits "Net $X").
        try {
          var expandKey = new URLSearchParams(window.location.search || "").get("expand");
          var expandRow = expandKey && state.allRows.filter(function (r) {
            return r.id === expandKey || r.billNumber === expandKey ||
              (r.raw && r.raw.billNumber === expandKey);
          })[0];
          if (expandRow) {
            state.expandedRows.add(expandRow.id);
            window.addEventListener("bp:loading-end", function () {
              setTimeout(function () {
                var btn = refs.table.querySelector('[data-expand-id="' + expandRow.id + '"]');
                if (btn) btn.scrollIntoView({ block: "center", behavior: "smooth" });
              }, 100);
            }, { once: true });
          }
        } catch (err) {}
        if (!state.columns.length || !state.allRows.length) {
          refs.table.innerHTML =
            '<tbody><tr><td class="px-4 py-12 text-sm text-gray-500">No data available.</td></tr></tbody>';
          return;
        }
        bindEvents();
        initRerunConfirmDialog();
        initScheduledCancelDialog();
        initTableFilterDropdown();
        bindColumnFilters();
        initManageColumnsModal();
        refreshStickyAction = initStickyAction(refs.table);
        if (initialLoadingTimer) {
          clearTimeout(initialLoadingTimer);
          initialLoadingTimer = null;
        }
        var elapsed = Date.now() - initialLoadStartedAt;
        var remaining = Math.max(0, INITIAL_TABLE_SKELETON_MS - elapsed);
        state.isInitialLoading = remaining > 0;
        renderAll();
        if (remaining > 0) {
          initialLoadingTimer = setTimeout(function () {
            state.isInitialLoading = false;
            initialLoadingTimer = null;
            renderAll();
            try {
              window.dispatchEvent(
                new CustomEvent("bp:loading-end", {
                  detail: { status: "ready" },
                }),
              );
            } catch (err) {}
          }, remaining);
        } else {
          try {
            window.dispatchEvent(
              new CustomEvent("bp:loading-end", {
                detail: { status: "ready" },
              }),
            );
          } catch (err) {}
        }
      })
      .catch(function (err) {
        refs.table.innerHTML =
          '<tbody><tr><td class="px-4 py-12 text-sm text-red-600">Failed to load data.</td></tr></tbody>';
        try {
          window.dispatchEvent(
            new CustomEvent("bp:loading-end", {
              detail: {
                status: "error",
                error:
                  err && err.message ? err.message : "Failed to load data.",
              },
            }),
          );
        } catch (eventError) {}
        console.error(err);
      });
  }

  window.initBillsPayablesTable = init;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  // Expanded rows show Account Details unmasked by default, no Reveal Details button (user 2026-12-18).
  // Uses the table's own reveal handler once, so values, copy buttons and icons stay in the revealed state.
  (function autoRevealAccountDetails() {
    function run(root) {
      root.querySelectorAll('#bills-payables-table [data-ach-reveal-toggle]:not([data-auto-revealed])').forEach(function (btn) {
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
})();
