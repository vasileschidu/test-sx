/**
 * payables-pay.js
 * Populates Pay page using selected payable record.
 */
(function () {
  // SMART Disburse cube / SMART Exchange logomark (same assets as the Vendors page,
  // Figma R2 Pay page MoP list).
  var SD_METHOD_ICON =
    '<img src="../../../src/assets/vendors/method-smart-disburse.svg" alt="" width="20" height="20" class="size-5 shrink-0 object-contain" />';
  var SX_METHOD_ICON =
    '<img src="../../../src/assets/vendors/method-smart-exchange.svg" alt="" width="20" height="20" class="size-5 shrink-0 object-contain" />';

  "use strict";

  var JSON_PATH_FALLBACKS = [
    "../../../src/data/bills-payables.json",
    "/src/data/bills-payables.json",
    "./src/data/bills-payables.json",
  ];
  var PAYMENT_PREFERENCES_DATA_PATHS = [
    "../../../src/data/payment-preferences-data.json",
    "/src/data/payment-preferences-data.json",
    "./src/data/payment-preferences-data.json",
  ];
  var BANK_ACCOUNTS_PATHS = [
    "../../../src/data/bank-accounts.json",
    "/src/data/bank-accounts.json",
    "./src/data/bank-accounts.json",
  ];
  var PAYEES_PATH_FALLBACKS = [
    "../../../src/data/payees.json",
    "/src/data/payees.json",
    "./src/data/payees.json",
  ];
  var CHECK_ADDRESSES_PATHS = [
    "../../../src/data/check-addresses.json",
    "/src/data/check-addresses.json",
    "./src/data/check-addresses.json",
  ];
  var CARDS_DATA_PATHS = [
    "../../../src/data/cards.json",
    "/src/data/cards.json",
    "./src/data/cards.json",
  ];
  var PUBLIC_RUNTIME_CONFIG_PATHS = [
    "../../../src/data/public-runtime-config.json",
    "/src/data/public-runtime-config.json",
    "./src/data/public-runtime-config.json",
  ];
  var PAYABLE_ROW_OVERRIDES_STORAGE_KEY = "bp-row-overrides-v1";
  var PAY_PAGE_VIEW_CONTEXT_STORAGE_KEY = "bp-pay-page-view-context-v1";
  var PAYABLE_CARDS_STORAGE_KEY = "bp-cards-dataset-v1";
  var ORIGINATION_ACCOUNTS_STORAGE_KEY = "bp-origination-accounts-v1";
  var TOKEN_SERVICE_CONFIG_STORAGE_KEY = "sd-sx-token-test-config-v1";
  var _tokenServiceConfigPromise = null;
  var _origDetailsState = {
    account: null,
    expanded: false,
    revealed: false,
    bound: false,
  };
  var _originationAccountsState = {
    accounts: [],
  };
  var _payContext = {
    row: null,
    payeeProfile: null,
  };
  var _payInfoState = {
    collapsedMobile: true,
    bound: false,
  };
  var _schedulePickerState = {
    open: false,
    monthCursor: null,
    selectedDate: null,
    confirmedDate: null,
    bound: false,
  };
  var _cardFundingState = {
    cards: [],
    cardSource: "",
    selectedCardId: "",
    pendingNewCard: null,
    fundingMethod: "",
    fundingAmount: "",
    sendingMethod: "on_file",
  };
  var _lastSubmittedPayableSelection = null;
  var _smartTestEmailState = {
    smart_disburse: { sending: false },
    smart_exchange: { sending: false },
  };
  var _allowedTestEmails = [];
  var SMART_DISBURSE_PENDING_STATUS_LABEL = "Pending Payee Action";
  var STEP_BADGE_NUMBER_CLASS =
    "inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-gray-100 text-xs font-medium text-gray-800 dark:border-white/10 dark:bg-white/10 dark:text-gray-300";
  var STEP_BADGE_COMPLETE_CLASS =
    "inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-blue-300 bg-blue-100 text-blue-700 dark:border-blue-500/40 dark:bg-blue-400/15 dark:text-blue-300";
  var STEP_BADGE_CHECK_ICON =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-3.5" aria-hidden="true">' +
    '<path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" />' +
    "</svg>";
  var CARD_ICON_VISA =
    '<span role="img" aria-label="Visa" class="relative block h-4 w-6 shrink-0 overflow-hidden rounded-[1.2px] bg-[linear-gradient(17deg,#222357_14%,#254AA5_88%)]"><svg class="absolute inset-[32.56%_12.5%_31.4%_12.5%] block size-full max-w-none" viewBox="0 0 17.9996 5.76744" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M9.30897 1.84382C9.2987 2.64721 10.0305 3.09556 10.5818 3.36211C11.1483 3.63562 11.3385 3.811 11.3364 4.05555C11.3321 4.42989 10.8845 4.59508 10.4656 4.60151C9.73488 4.61277 9.31005 4.40576 8.97224 4.24916L8.70902 5.4714C9.04791 5.62639 9.67543 5.76154 10.3262 5.76744C11.8536 5.76744 12.853 5.01929 12.8584 3.85926C12.8644 2.3871 10.8061 2.30558 10.8202 1.64753C10.8251 1.44803 11.0169 1.23511 11.4374 1.18095C11.6455 1.1536 12.2201 1.13268 12.8714 1.43033L13.127 0.247774C12.7768 0.121205 12.3266 -8.9407e-08 11.7661 -8.9407e-08C10.3283 -8.9407e-08 9.31708 0.758338 9.30897 1.84382ZM15.5836 0.101898C15.3047 0.101898 15.0696 0.263326 14.9647 0.5111L12.7827 5.68056H14.3091L14.6129 4.84768H16.4781L16.6543 5.68056H17.9996L16.8257 0.101898H15.5836ZM15.7971 1.60892L16.2376 3.70373H15.0312L15.7971 1.60892ZM7.45831 0.101898L6.25517 5.68056H7.70964L8.91225 0.101898H7.45831ZM5.3066 0.101898L3.79266 3.89895L3.18028 0.670383C3.1084 0.309985 2.82464 0.101898 2.50953 0.101898H0.0345918L0 0.263863C0.508067 0.373269 1.08532 0.549714 1.43502 0.738494C1.64906 0.8538 1.71013 0.954626 1.7804 1.22868L2.9403 5.68056H4.47747L6.83404 0.101898H5.3066Z" fill="white"/></svg></span>';
  var CARD_ICON_MASTERCARD =
    '<span role="img" aria-label="Mastercard" class="relative block h-4 w-6 shrink-0 overflow-hidden rounded-[1.2px] bg-[#01326f]"><svg class="absolute inset-[18.6%_16.13%_18.6%_15.63%] block size-full max-w-none" viewBox="0 0 16.3802 10.0465" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M10.4043 1.07422H5.97512V8.97237H10.4043V1.07422Z" fill="#FF5F00"/><path d="M6.25634 5.02454C6.25553 4.26378 6.42917 3.51281 6.76414 2.82849C7.0991 2.14418 7.5866 1.54447 8.18971 1.07476C7.44296 0.492439 6.54615 0.130329 5.6018 0.029814C4.65745 -0.0707008 3.70365 0.0944357 2.84941 0.50635C1.99517 0.918264 1.27496 1.56034 0.771083 2.35919C0.267207 3.15804 0 4.08143 0 5.02384C0 5.96624 0.267207 6.88964 0.771083 7.68849C1.27496 8.48734 1.99517 9.12941 2.84941 9.54132C3.70365 9.95324 4.65745 10.1184 5.6018 10.0179C6.54615 9.91734 7.44296 9.55523 8.18971 8.97291C7.58678 8.50335 7.0994 7.90386 6.76444 7.21981C6.42949 6.53575 6.25574 5.78506 6.25634 5.02454V5.02454Z" fill="#EB001B"/><path d="M16.3802 5.02395C16.3801 5.96643 16.1129 6.88988 15.6089 7.68876C15.1049 8.48764 14.3846 9.1297 13.5303 9.54155C12.6759 9.95341 11.722 10.1184 10.7776 10.0178C9.83322 9.91712 8.93641 9.55484 8.18971 8.97233C8.7924 8.50236 9.27965 7.9027 9.61469 7.21861C9.94973 6.53451 10.1238 5.78385 10.1238 5.02326C10.1238 4.26266 9.94973 3.512 9.61469 2.82791C9.27965 2.14381 8.7924 1.54416 8.18971 1.07418C8.93641 0.491677 9.83322 0.12939 10.7776 0.0287313C11.722 -0.0719277 12.6759 0.0931024 13.5303 0.504958C14.3846 0.916814 15.1049 1.55888 15.6089 2.35775C16.1129 3.15663 16.3801 4.08008 16.3802 5.02256V5.02395Z" fill="#F79E1B"/></svg></span>';
  var _refreshHalfTurns = 0;

  function setText(id, value, fallback) {
    var el = document.getElementById(id);
    if (!el) return;
    var text = value == null || value === "" ? fallback || "--" : String(value);
    el.textContent = text;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function setStatusBadge(status, statusLabel) {
    var el = document.getElementById("gp-status-badge");
    if (!el) return;
    var styles = {
      ready_to_pay:
        "border border-gray-200 bg-gray-100 text-gray-900 dark:border-white/15 dark:bg-white/10 dark:text-gray-200",
      in_progress:
        "border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-400",
      scheduled:
        "border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300",
      paid: "border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-400",
      exception:
        "border-red-200 bg-red-100 text-red-800 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-400",
    };
    var labels = {
      ready_to_pay: "Unprocessed",
      in_progress: "In Progress",
      scheduled: "Scheduled",
      paid: "Paid",
      exception: "Exception",
    };
    var key = String(status || "ready_to_pay");
    var isReady = key === "ready_to_pay";
    el.className = isReady
      ? "inline-flex items-center gap-0.5 rounded py-0.5 pl-1 pr-2 text-sm/5 font-medium border " +
        styles.ready_to_pay
      : "inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs/4 font-medium border " +
        (styles[key] || styles.ready_to_pay);
    el.innerHTML =
      isReady
        ? '<img src="../../../src/assets/table/flag.svg" width="14" height="14" alt="" class="shrink-0" /><span>' +
          escapeHtml(
            String(statusLabel || labels.ready_to_pay),
          ) +
          "</span>"
        : key === "scheduled"
        ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" class="size-4 shrink-0" aria-hidden="true"><path fill-rule="evenodd" d="M4 1.75a.75.75 0 0 1 1.5 0V3h5V1.75a.75.75 0 0 1 1.5 0V3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2V1.75ZM4.5 6a1 1 0 0 0-1 1v4.5a1 1 0 0 0 1 1h7a1 1 0 0 0 1-1V7a1 1 0 0 0-1-1h-7Z" clip-rule="evenodd" /></svg><span class="leading-none">' +
          escapeHtml(
            String(statusLabel || labels[key] || labels.ready_to_pay),
          ) +
          "</span>"
        : escapeHtml(String(statusLabel || labels[key] || labels.ready_to_pay));
  }

  function getDisplayStatus(row) {
    var status = String((row && row.status) || "ready_to_pay");
    var statusType = String((row && row.statusType) || "").toLowerCase();
    if (
      status === "scheduled" ||
      (status === "in_progress" && statusType === "scheduled")
    ) {
      return { key: "scheduled", label: "Scheduled" };
    }
    if (isPendingSmartDisburseRow(row)) {
      return { key: "in_progress", label: SMART_DISBURSE_PENDING_STATUS_LABEL };
    }
    if (status === "in_progress") {
      return { key: "in_progress", label: "In Progress" };
    }
    if (status === "paid") {
      return { key: "paid", label: "Paid" };
    }
    if (status === "exception") {
      return { key: "exception", label: "Exception" };
    }
    return { key: "ready_to_pay", label: "Unprocessed" };
  }

  function isConfirmedPayableRow(row) {
    if (!row) return false;
    var status = String(row.status || "").toLowerCase();
    return status === "in_progress" || status === "paid";
  }

  function isScheduledPayableRow(row) {
    if (!row) return false;
    var status = String(row.status || "").toLowerCase();
    var statusType = String(row.statusType || "").toLowerCase();
    return (
      status === "scheduled" ||
      (status === "in_progress" && statusType === "scheduled")
    );
  }

  function isPendingSmartDisburseRow(row) {
    if (!row) return false;
    return (
      String(row.status || "").toLowerCase() === "in_progress" &&
      String(row.statusType || "").toLowerCase() === "smart_disburse_pending"
    );
  }

  function formatMoney(amount, currency) {
    var numeric = Number(amount || 0);
    try {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: currency || "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(numeric);
    } catch (err) {
      return "$" + numeric.toFixed(2);
    }
  }

  function formatDate(value) {
    if (!value) return "--";
    var date = new Date(String(value) + "T00:00:00");
    if (isNaN(date.getTime())) return String(value);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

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

  function isPastDue(dueDate) {
    var normalized = String(dueDate || "").slice(0, 10);
    return !!normalized && normalized < getTodayIsoDate();
  }

  function getHeaderDateMeta(row) {
    if (!row) return "--";
    var status = String(row.status || "").toLowerCase();
    var statusType = String(row.statusType || "").toLowerCase();
    if (status === "paid") return "";
    if (status === "exception")
      return "Exception on " + formatDate(row.adDate || row.dueDate);
    if (status === "scheduled" || status === "in_progress") return "";
    return "";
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
      // Ignore storage failures so the flow still completes.
    }
  }

  function applyStoredPayableOverrides(rows) {
    var overrides = getStoredPayableOverrides();
    return (Array.isArray(rows) ? rows : []).map(function (row) {
      if (!row || row.id == null) return row;
      var override = overrides[String(row.id)];
      return override ? cloneJson(override) : row;
    });
  }

  function normalizeCardsDataset(payload) {
    var list = Array.isArray(payload)
      ? payload
      : payload && Array.isArray(payload.data)
        ? payload.data
        : [];
    return list.map(function (card, idx) {
      var next = cloneJson(card) || {};
      next.id = String(next.id || "card_" + String(idx + 1).padStart(3, "0"));
      next.cardName = String(next.cardName || "Virtual Card #" + (idx + 1));
      next.brand = String(
        next.brand || (idx % 2 === 0 ? "visa" : "mastercard"),
      ).toLowerCase();
      next.last4 =
        getDigits(next.last4).slice(-4) || String(1000 + idx).slice(-4);
      next.expDate = String(next.expDate || "12/2027");
      next.currentBalance = Number(next.currentBalance || 0);
      next.projectedBalance = Number(
        next.projectedBalance != null
          ? next.projectedBalance
          : next.currentBalance || 0,
      );
      next.currency = String(next.currency || "USD");
      next.payments = Array.isArray(next.payments) ? next.payments : [];
      return next;
    });
  }

  function getStoredCardsDataset(seedCards) {
    var fallback = normalizeCardsDataset(seedCards);
    try {
      var raw = window.localStorage.getItem(PAYABLE_CARDS_STORAGE_KEY);
      if (!raw) return fallback;
      return normalizeCardsDataset(JSON.parse(raw)).filter(function (card) {
        return !(
          Number(card.currentBalance || 0) === 0 &&
          Number(card.projectedBalance || 0) === 0 &&
          (!Array.isArray(card.payments) || !card.payments.length)
        );
      });
    } catch (err) {
      return fallback;
    }
  }

  function persistCardsDataset(cards) {
    try {
      window.localStorage.setItem(
        PAYABLE_CARDS_STORAGE_KEY,
        JSON.stringify(normalizeCardsDataset(cards)),
      );
    } catch (err) {
      // Ignore storage failures.
    }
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

  function mergeOriginationAccounts(seedAccounts, storedAccounts) {
    var base = normalizeOriginationAccounts(seedAccounts);
    var storedById = {};
    normalizeOriginationAccounts(storedAccounts).forEach(function (account) {
      storedById[String(account.id || "")] = account;
    });
    return base.map(function (account) {
      var stored = storedById[String(account.id || "")];
      if (!stored) return account;
      return Object.assign({}, account, {
        availableAmount: Number(
          stored.availableAmount != null
            ? stored.availableAmount
            : account.availableAmount,
        ),
        currency: String(stored.currency || account.currency || "USD"),
      });
    });
  }

  function getStoredOriginationAccounts(seedAccounts) {
    var fallback = normalizeOriginationAccounts(seedAccounts);
    try {
      var raw = window.localStorage.getItem(ORIGINATION_ACCOUNTS_STORAGE_KEY);
      if (!raw) return fallback;
      return mergeOriginationAccounts(fallback, JSON.parse(raw));
    } catch (err) {
      return fallback;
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

  function getOriginationAccountById(accountId) {
    var id = String(accountId || "");
    for (var i = 0; i < _originationAccountsState.accounts.length; i += 1) {
      if (
        String(
          (_originationAccountsState.accounts[i] &&
            _originationAccountsState.accounts[i].id) ||
            "",
        ) === id
      ) {
        return _originationAccountsState.accounts[i];
      }
    }
    return null;
  }

  function getSmartDisburseBalanceAccount() {
    for (var i = 0; i < _originationAccountsState.accounts.length; i += 1) {
      var account = _originationAccountsState.accounts[i];
      if (
        String((account && account.accountType) || "").toLowerCase() ===
        "balance_account"
      ) {
        return account;
      }
    }
    return null;
  }

  function persistSmartDisburseBalanceFunding(updatedRow, selection) {
    if (!updatedRow || !selection) return;
    if (isScheduledPayableRow(updatedRow)) return;
    if (String(selection.methodId || "").toLowerCase() !== "smart_disburse")
      return;
    var amount = Number((updatedRow && updatedRow.amount) || 0);
    if (!(amount > 0)) return;

    var balanceAccount = getSmartDisburseBalanceAccount();
    if (!balanceAccount) return;

    var accounts = normalizeOriginationAccounts(
      _originationAccountsState.accounts,
    );
    var matched = null;
    accounts = accounts.map(function (account) {
      if (String(account.id || "") !== String(balanceAccount.id || ""))
        return account;
      matched = Object.assign({}, account, {
        availableAmount: Number(account.availableAmount || 0) + amount,
      });
      return matched;
    });
    if (!matched) return;
    _originationAccountsState.accounts = accounts;
    persistOriginationAccounts(accounts);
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

    var balanceAccount = getSmartDisburseBalanceAccount();
    var accounts = normalizeOriginationAccounts(
      _originationAccountsState.accounts,
    );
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

    _originationAccountsState.accounts = updatedAccounts;
    persistOriginationAccounts(updatedAccounts);
  }

  function getCardBrandIcon(brand) {
    return String(brand || "").toLowerCase() === "mastercard"
      ? CARD_ICON_MASTERCARD
      : CARD_ICON_VISA;
  }

  function getCardBrandLogoMarkup(brand, size) {
    var normalized = String(brand || "").toLowerCase();
    if (normalized === "mastercard") {
      return '<span role="img" aria-label="Mastercard" class="relative block h-4 w-6 shrink-0 overflow-hidden rounded-[1.2px] bg-[#01326f]"><svg class="absolute inset-[18.6%_16.13%_18.6%_15.63%] block size-full max-w-none" viewBox="0 0 16.3802 10.0465" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M10.4043 1.07422H5.97512V8.97237H10.4043V1.07422Z" fill="#FF5F00"/><path d="M6.25634 5.02454C6.25553 4.26378 6.42917 3.51281 6.76414 2.82849C7.0991 2.14418 7.5866 1.54447 8.18971 1.07476C7.44296 0.492439 6.54615 0.130329 5.6018 0.029814C4.65745 -0.0707008 3.70365 0.0944357 2.84941 0.50635C1.99517 0.918264 1.27496 1.56034 0.771083 2.35919C0.267207 3.15804 0 4.08143 0 5.02384C0 5.96624 0.267207 6.88964 0.771083 7.68849C1.27496 8.48734 1.99517 9.12941 2.84941 9.54132C3.70365 9.95324 4.65745 10.1184 5.6018 10.0179C6.54615 9.91734 7.44296 9.55523 8.18971 8.97291C7.58678 8.50335 7.0994 7.90386 6.76444 7.21981C6.42949 6.53575 6.25574 5.78506 6.25634 5.02454V5.02454Z" fill="#EB001B"/><path d="M16.3802 5.02395C16.3801 5.96643 16.1129 6.88988 15.6089 7.68876C15.1049 8.48764 14.3846 9.1297 13.5303 9.54155C12.6759 9.95341 11.722 10.1184 10.7776 10.0178C9.83322 9.91712 8.93641 9.55484 8.18971 8.97233C8.7924 8.50236 9.27965 7.9027 9.61469 7.21861C9.94973 6.53451 10.1238 5.78385 10.1238 5.02326C10.1238 4.26266 9.94973 3.512 9.61469 2.82791C9.27965 2.14381 8.7924 1.54416 8.18971 1.07418C8.93641 0.491677 9.83322 0.12939 10.7776 0.0287313C11.722 -0.0719277 12.6759 0.0931024 13.5303 0.504958C14.3846 0.916814 15.1049 1.55888 15.6089 2.35775C16.1129 3.15663 16.3801 4.08008 16.3802 5.02256V5.02395Z" fill="#F79E1B"/></svg></span>';
    }
    if (size === "large") {
      return '<svg xmlns="http://www.w3.org/2000/svg" width="59" height="18" viewBox="0 0 59 18" fill="none" aria-label="Visa" role="img"><path d="M49.0149 11.5661L50.911 6.68624C50.8879 6.73859 51.3015 5.67937 51.5423 5.02376L51.8689 6.53035L52.9693 11.5632H49.0117V11.5661H49.0149ZM11.5564 9.78621L12.0496 12.209L16.7013 0.317736H21.7424L14.2524 17.7318H9.22275L5.1113 2.98625C5.04534 2.74336 4.8883 2.53396 4.67367 2.40225C3.19221 1.6366 1.6228 1.05585 0 0.672661L0.0638636 0.305067H7.72453C8.76417 0.347157 9.60175 0.672659 9.88025 1.78224L11.5543 9.79564V9.78621H11.5564ZM23.6395 0.170012H28.399L25.4215 17.6176H20.6682L23.6395 0.164774V0.170012ZM54.8874 0.317736H51.2167C50.0744 0.317736 49.2138 0.631828 48.7155 1.76465L41.6568 17.7558H46.6509L47.6496 15.1331L53.7451 15.1397C53.8885 15.7531 54.3293 17.7558 54.3293 17.7558H58.7339L54.8874 0.317736ZM42.6954 0.737259C41.3312 0.239948 39.8885 -0.00985909 38.4353 0.000297546C33.7375 0.000297546 30.4197 2.36666 30.3956 5.76397C30.3663 8.25994 32.7534 9.66602 34.5594 10.5002C36.4125 11.3579 37.0313 11.8982 37.0261 12.6645C37.0145 13.8297 35.5456 14.3585 34.1804 14.3585C32.3042 14.3585 31.2792 14.0968 29.7025 13.4424L29.1183 13.1693L28.4524 17.0807C29.5947 17.5559 31.653 17.9644 33.7784 18C38.7734 18 42.0379 15.6473 42.0766 12.0331C42.1175 10.0385 40.8255 8.53309 38.1065 7.28825C36.4534 6.48009 35.4284 5.93986 35.4284 5.12113C35.4284 4.39558 36.3068 3.62093 38.1421 3.62093C39.3629 3.59151 40.5763 3.81975 41.7029 4.29287L42.1437 4.4896L42.8106 0.71035L42.6954 0.737259Z" fill="white"/></svg>';
    }
    if (size === "medium") {
      return '<svg width="24" height="16" viewBox="0 0 24 16" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Visa" role="img"><rect width="24" height="16" rx="1.2" fill="url(#visa-grad-pay-modal)" /><path d="M12.309 7.05313C12.2987 7.85651 13.0305 8.30487 13.5818 8.57141C14.1483 8.84493 14.3385 9.0203 14.3364 9.26485C14.3321 9.6392 13.8845 9.80438 13.4656 9.81081C12.7349 9.82208 12.3101 9.61506 11.9722 9.45846L11.709 10.6807C12.0479 10.8357 12.6754 10.9708 13.3262 10.9767C14.8536 10.9767 15.853 10.2286 15.8584 9.06857C15.8644 7.5964 13.8061 7.51489 13.8202 6.85684C13.8251 6.65733 14.0169 6.44442 14.4374 6.39025C14.6455 6.3629 15.2201 6.34198 15.8714 6.63963L16.127 5.45708C15.7768 5.33051 15.3266 5.2093 14.7661 5.2093C13.3283 5.2093 12.3171 5.96764 12.309 7.05313ZM18.5836 5.3112C18.3047 5.3112 18.0696 5.47263 17.9647 5.7204L15.7827 10.8899H17.3091L17.6129 10.057H19.4781L19.6543 10.8899H20.9996L19.8257 5.3112H18.5836ZM18.7971 6.81822L19.2376 8.91304H18.0312L18.7971 6.81822ZM10.4583 5.3112L9.25517 10.8899H10.7096L11.9122 5.3112H10.4583ZM8.3066 5.3112L6.79266 9.10825L6.18028 5.87969C6.1084 5.51929 5.82464 5.3112 5.50953 5.3112H3.03459L3 5.47317C3.50807 5.58257 4.08532 5.75902 4.43502 5.9478C4.64906 6.0631 4.71013 6.16393 4.7804 6.43798L5.9403 10.8899H7.47747L9.83404 5.3112H8.3066Z" fill="white" /><defs><linearGradient id="visa-grad-pay-modal" x1="10.7812" y1="16" x2="15.6708" y2="0.32624" gradientUnits="userSpaceOnUse"><stop stop-color="#222357" /><stop offset="1" stop-color="#254AA5" /></linearGradient></defs></svg>';
    }
    return '<span role="img" aria-label="Visa" class="relative block h-4 w-6 shrink-0 overflow-hidden rounded-[1.2px] bg-[linear-gradient(17deg,#222357_14%,#254AA5_88%)]"><svg class="absolute inset-[32.56%_12.5%_31.4%_12.5%] block size-full max-w-none" viewBox="0 0 17.9996 5.76744" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M9.30897 1.84382C9.2987 2.64721 10.0305 3.09556 10.5818 3.36211C11.1483 3.63562 11.3385 3.811 11.3364 4.05555C11.3321 4.42989 10.8845 4.59508 10.4656 4.60151C9.73488 4.61277 9.31005 4.40576 8.97224 4.24916L8.70902 5.4714C9.04791 5.62639 9.67543 5.76154 10.3262 5.76744C11.8536 5.76744 12.853 5.01929 12.8584 3.85926C12.8644 2.3871 10.8061 2.30558 10.8202 1.64753C10.8251 1.44803 11.0169 1.23511 11.4374 1.18095C11.6455 1.1536 12.2201 1.13268 12.8714 1.43033L13.127 0.247774C12.7768 0.121205 12.3266 -8.9407e-08 11.7661 -8.9407e-08C10.3283 -8.9407e-08 9.31708 0.758338 9.30897 1.84382ZM15.5836 0.101898C15.3047 0.101898 15.0696 0.263326 14.9647 0.5111L12.7827 5.68056H14.3091L14.6129 4.84768H16.4781L16.6543 5.68056H17.9996L16.8257 0.101898H15.5836ZM15.7971 1.60892L16.2376 3.70373H15.0312L15.7971 1.60892ZM7.45831 0.101898L6.25517 5.68056H7.70964L8.91225 0.101898H7.45831ZM5.3066 0.101898L3.79266 3.89895L3.18028 0.670383C3.1084 0.309985 2.82464 0.101898 2.50953 0.101898H0.0345918L0 0.263863C0.508067 0.373269 1.08532 0.549714 1.43502 0.738494C1.64906 0.8538 1.71013 0.954626 1.7804 1.22868L2.9403 5.68056H4.47747L6.83404 0.101898H5.3066Z" fill="white"/></svg></span>';
  }

  function getSuccessCardBrandLogo(brand) {
    return getCardBrandLogoMarkup(brand, "medium");
  }

  function getCardDisplayLabel(card) {
    if (!card) return "";
    return (
      String(card.cardName || "Virtual Card").trim() +
      " •••• " +
      String(card.last4 || "").trim()
    );
  }

  function getMyCompanyProfileSnapshot() {
    return window.__myCompanyProfileCache &&
      typeof window.__myCompanyProfileCache === "object"
      ? window.__myCompanyProfileCache
      : null;
  }

  function getMyCardholderName() {
    var profile = getMyCompanyProfileSnapshot();
    return String((profile && profile.cardholderName) || "My Card").trim();
  }

  function getMyCardholderAddress() {
    var profile = getMyCompanyProfileSnapshot();
    var mailing =
      profile && profile.mailingAddress
        ? String(profile.mailingAddress.address || "").trim()
        : "";
    if (mailing) return mailing;
    var legal = profile && profile.legalAddress ? profile.legalAddress : null;
    if (!legal) return "--";
    return (
      [
        legal.line1,
        legal.line2,
        [legal.city, legal.state].filter(Boolean).join(", "),
        [legal.postalCode, legal.country || legal.countryCode]
          .filter(Boolean)
          .join(" "),
      ]
        .filter(Boolean)
        .join("\n") || "--"
    );
  }

  function isSelectionNewCard(selection) {
    if (!selection) return false;
    if (selection.isNewCardCreated === true) return true;
    return String(selection.cardSource || "") === "new";
  }

  function getCardSearchDisplayLabel(card) {
    if (!card) return "";
    return getCardDisplayLabel(card) + " " + String(card.expDate || "").trim();
  }

  function cardMatchesSearch(card, query) {
    var normalizedQuery = String(query || "")
      .trim()
      .toLowerCase();
    if (!normalizedQuery) return true;
    var compactQuery = normalizedQuery.replace(/[^a-z0-9]/g, "");
    var haystack = [
      String((card && card.cardName) || ""),
      String((card && card.last4) || ""),
      String((card && card.expDate) || ""),
      String((card && card.expDate) || "").replace(/[^0-9]/g, ""),
      getCardDisplayLabel(card),
      getCardSearchDisplayLabel(card),
    ]
      .join(" ")
      .toLowerCase();
    var compactHaystack = haystack.replace(/[^a-z0-9]/g, "");
    return (
      haystack.indexOf(normalizedQuery) !== -1 ||
      (!!compactQuery && compactHaystack.indexOf(compactQuery) !== -1)
    );
  }

  function getCardFlagMarkup(brand) {
    if (String(brand || "").toLowerCase() === "mastercard") {
      return '<span role="img" aria-label="Mastercard" class="relative block h-4 w-6 shrink-0 overflow-hidden rounded-[1.2px] bg-[#01326f]"><svg class="absolute inset-[18.6%_16.13%_18.6%_15.63%] block size-full max-w-none" viewBox="0 0 16.3802 10.0465" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M10.4043 1.07422H5.97512V8.97237H10.4043V1.07422Z" fill="#FF5F00"/><path d="M6.25634 5.02454C6.25553 4.26378 6.42917 3.51281 6.76414 2.82849C7.0991 2.14418 7.5866 1.54447 8.18971 1.07476C7.44296 0.492439 6.54615 0.130329 5.6018 0.029814C4.65745 -0.0707008 3.70365 0.0944357 2.84941 0.50635C1.99517 0.918264 1.27496 1.56034 0.771083 2.35919C0.267207 3.15804 0 4.08143 0 5.02384C0 5.96624 0.267207 6.88964 0.771083 7.68849C1.27496 8.48734 1.99517 9.12941 2.84941 9.54132C3.70365 9.95324 4.65745 10.1184 5.6018 10.0179C6.54615 9.91734 7.44296 9.55523 8.18971 8.97291C7.58678 8.50335 7.0994 7.90386 6.76444 7.21981C6.42949 6.53575 6.25574 5.78506 6.25634 5.02454V5.02454Z" fill="#EB001B"/><path d="M16.3802 5.02395C16.3801 5.96643 16.1129 6.88988 15.6089 7.68876C15.1049 8.48764 14.3846 9.1297 13.5303 9.54155C12.6759 9.95341 11.722 10.1184 10.7776 10.0178C9.83322 9.91712 8.93641 9.55484 8.18971 8.97233C8.7924 8.50236 9.27965 7.9027 9.61469 7.21861C9.94973 6.53451 10.1238 5.78385 10.1238 5.02326C10.1238 4.26266 9.94973 3.512 9.61469 2.82791C9.27965 2.14381 8.7924 1.54416 8.18971 1.07418C8.93641 0.491677 9.83322 0.12939 10.7776 0.0287313C11.722 -0.0719277 12.6759 0.0931024 13.5303 0.504958C14.3846 0.916814 15.1049 1.55888 15.6089 2.35775C16.1129 3.15663 16.3801 4.08008 16.3802 5.02256V5.02395Z" fill="#F79E1B"/></svg></span>';
    }
    return (
      '<span class="inline-flex h-4 w-6 shrink-0 items-center overflow-hidden rounded-[1.2px]">' +
      getCardBrandLogoMarkup(brand, "medium") +
      "</span>"
    );
  }

  function getCardUsageBadgeHtml(card) {
    var usage = String((card && (card.usageType || card.cardType)) || "")
      .trim()
      .toLowerCase()
      .replace(/[\s-]+/g, "_");
    if (usage === "single_use") {
      return '<span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs/4 font-medium border border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300 shrink-0 in-[el-selectedcontent]:hidden">Single use</span>';
    }
    if (usage === "reloadable") {
      return (
        '<span class="inline-flex items-center gap-0.5 rounded-full py-0.5 pr-1 pl-2 text-xs/4 font-medium border border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300 shrink-0 in-[el-selectedcontent]:hidden">Reloadable' +
        '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-3.5 text-gray-400"><path fill-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" clip-rule="evenodd" /></svg>' +
        "</span>"
      );
    }
    return "";
  }

  function buildCardSelectContent(card) {
    if (!card) return "";
    return (
      "" +
      '<span class="inline-flex min-w-0 items-center gap-2">' +
      getCardFlagMarkup(card.brand) +
      '<span class="truncate font-medium text-gray-900 dark:text-white">' +
      escapeHtml(getCardDisplayLabel(card)) +
      (String(card.expDate || "").trim()
        ? ' <span class="text-gray-500 dark:text-gray-400">' +
          escapeHtml(String(card.expDate || "").trim()) +
          "</span>"
        : "") +
      "</span>" +
      "</span>"
    );
  }

  function buildPendingNewCardSummary(card) {
    var brand = String((card && card.brand) || "visa").toLowerCase();
    var message =
      "A new virtual card will be created after you confirm and submit this payment.";
    var brandIcon =
      brand === "mastercard"
        ? '<span role="img" aria-label="Mastercard" class="relative block h-4 w-6 shrink-0 overflow-hidden rounded-[1.2px] bg-[#01326f]"><svg class="absolute inset-[18.6%_16.13%_18.6%_15.63%] block size-full max-w-none" viewBox="0 0 16.3802 10.0465" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M10.4043 1.07422H5.97512V8.97237H10.4043V1.07422Z" fill="#FF5F00"/><path d="M6.25634 5.02454C6.25553 4.26378 6.42917 3.51281 6.76414 2.82849C7.0991 2.14418 7.5866 1.54447 8.18971 1.07476C7.44296 0.492439 6.54615 0.130329 5.6018 0.029814C4.65745 -0.0707008 3.70365 0.0944357 2.84941 0.50635C1.99517 0.918264 1.27496 1.56034 0.771083 2.35919C0.267207 3.15804 0 4.08143 0 5.02384C0 5.96624 0.267207 6.88964 0.771083 7.68849C1.27496 8.48734 1.99517 9.12941 2.84941 9.54132C3.70365 9.95324 4.65745 10.1184 5.6018 10.0179C6.54615 9.91734 7.44296 9.55523 8.18971 8.97291C7.58678 8.50335 7.0994 7.90386 6.76444 7.21981C6.42949 6.53575 6.25574 5.78506 6.25634 5.02454V5.02454Z" fill="#EB001B"/><path d="M16.3802 5.02395C16.3801 5.96643 16.1129 6.88988 15.6089 7.68876C15.1049 8.48764 14.3846 9.1297 13.5303 9.54155C12.6759 9.95341 11.722 10.1184 10.7776 10.0178C9.83322 9.91712 8.93641 9.55484 8.18971 8.97233C8.7924 8.50236 9.27965 7.9027 9.61469 7.21861C9.94973 6.53451 10.1238 5.78385 10.1238 5.02326C10.1238 4.26266 9.94973 3.512 9.61469 2.82791C9.27965 2.14381 8.7924 1.54416 8.18971 1.07418C8.93641 0.491677 9.83322 0.12939 10.7776 0.0287313C11.722 -0.0719277 12.6759 0.0931024 13.5303 0.504958C14.3846 0.916814 15.1049 1.55888 15.6089 2.35775C16.1129 3.15663 16.3801 4.08008 16.3802 5.02256V5.02395Z" fill="#F79E1B"/></svg></span>'
        : '<span role="img" aria-label="Visa" class="relative block h-4 w-6 shrink-0 overflow-hidden rounded-[1.2px] bg-[linear-gradient(17deg,#222357_14%,#254AA5_88%)]"><svg class="absolute inset-[32.56%_12.5%_31.4%_12.5%] block size-full max-w-none" viewBox="0 0 17.9996 5.76744" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M9.30897 1.84382C9.2987 2.64721 10.0305 3.09556 10.5818 3.36211C11.1483 3.63562 11.3385 3.811 11.3364 4.05555C11.3321 4.42989 10.8845 4.59508 10.4656 4.60151C9.73488 4.61277 9.31005 4.40576 8.97224 4.24916L8.70902 5.4714C9.04791 5.62639 9.67543 5.76154 10.3262 5.76744C11.8536 5.76744 12.853 5.01929 12.8584 3.85926C12.8644 2.3871 10.8061 2.30558 10.8202 1.64753C10.8251 1.44803 11.0169 1.23511 11.4374 1.18095C11.6455 1.1536 12.2201 1.13268 12.8714 1.43033L13.127 0.247774C12.7768 0.121205 12.3266 -8.9407e-08 11.7661 -8.9407e-08C10.3283 -8.9407e-08 9.31708 0.758338 9.30897 1.84382ZM15.5836 0.101898C15.3047 0.101898 15.0696 0.263326 14.9647 0.5111L12.7827 5.68056H14.3091L14.6129 4.84768H16.4781L16.6543 5.68056H17.9996L16.8257 0.101898H15.5836ZM15.7971 1.60892L16.2376 3.70373H15.0312L15.7971 1.60892ZM7.45831 0.101898L6.25517 5.68056H7.70964L8.91225 0.101898H7.45831ZM5.3066 0.101898L3.79266 3.89895L3.18028 0.670383C3.1084 0.309985 2.82464 0.101898 2.50953 0.101898H0.0345918L0 0.263863C0.508067 0.373269 1.08532 0.549714 1.43502 0.738494C1.64906 0.8538 1.71013 0.954626 1.7804 1.22868L2.9403 5.68056H4.47747L6.83404 0.101898H5.3066Z" fill="white"/></svg></span>';
    return (
      "" +
      '<div class="flex items-center gap-4">' +
      "<div class=\"flex h-[46px] w-[86px] flex-col items-end justify-between rounded-md bg-gray-950 p-2 text-gray-200 font-['Roboto_Mono'] text-[10px] leading-3\">" +
      '<div class="self-end">' +
      brandIcon +
      "</div>" +
      '<div class="w-full whitespace-nowrap text-left">•••• ••••</div>' +
      "</div>" +
      '<div class="min-w-0">' +
      '<p class="text-sm font-medium leading-5 text-gray-700 dark:text-gray-200">' +
      escapeHtml(message) +
      "</p>" +
      "</div>" +
      "</div>"
    );
  }

  function buildCardOptionHtml(card) {
    var expDate = String(card.expDate || "").trim();
    return (
      '<el-option value="' +
      escapeHtml(String(card.id || "")) +
      '" class="group/option flex cursor-pointer items-center justify-between gap-4 rounded-md px-4 py-3 select-none hover:bg-gray-50 focus:bg-gray-50 focus:outline-hidden aria-selected:bg-gray-50 dark:hover:bg-white/5 dark:focus:bg-white/5 dark:aria-selected:bg-white/5">' +
      '<span class="flex min-w-0 items-start gap-2">' +
      '<span class="mt-0.5">' +
      getCardFlagMarkup(card.brand) +
      "</span>" +
      '<span class="flex min-w-0 flex-col gap-0.5">' +
      '<span class="flex min-w-0 items-center gap-2">' +
      '<span class="truncate text-sm leading-5 font-semibold text-gray-900 dark:text-white">' +
      escapeHtml(getCardDisplayLabel(card)) +
      "</span>" +
      getCardUsageBadgeHtml(card) +
      "</span>" +
      (expDate
        ? '<span class="text-sm leading-5 font-normal text-gray-500 dark:text-gray-400">Expires ' +
          escapeHtml(expDate) +
          "</span>"
        : "") +
      "</span>" +
      "</span>" +
      '<span class="flex shrink-0 flex-col items-end gap-0.5 text-right text-sm leading-5 whitespace-nowrap">' +
      '<span class="font-normal text-gray-500 dark:text-gray-400">Balance</span>' +
      '<span class="font-medium text-gray-900 dark:text-white">' +
      escapeHtml(formatMoney(card.currentBalance, card.currency || "USD")) +
      "</span>" +
      "</span>" +
      "</el-option>"
    );
  }

  function buildCreateNewCardActionHtml() {
    return (
      '<div class="flex justify-center border-t border-gray-200 px-4 py-1.5 dark:border-white/10">' +
      '<button type="button" data-card-create-new class="inline-flex cursor-pointer items-center justify-center gap-1 rounded-md px-2.5 py-1.5 text-sm leading-5 font-semibold whitespace-nowrap text-blue-600 hover:bg-blue-600/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:hover:bg-blue-600/20">' +
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-[18px]"><path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" /></svg>' +
      "Create New Card" +
      "</button>" +
      "</div>"
    );
  }

  function getCurrentPayableAmountNumber() {
    return Number((_payContext.row && _payContext.row.amount) || 0);
  }

  function parseMoneyInput(value) {
    var raw = String(value == null ? "" : value).replace(/[^0-9.]/g, "");
    if (!raw) return 0;
    var parts = raw.split(".");
    var normalized = parts.shift();
    if (parts.length) normalized += "." + parts.join("").slice(0, 2);
    var numeric = Number(normalized);
    return isNaN(numeric) ? 0 : numeric;
  }

  function formatMoneyInputValue(value) {
    var numeric = Number(value || 0);
    return numeric ? numeric.toFixed(2) : "0.00";
  }

  function renderCardOptionsList(cardOpts, query) {
    if (!cardOpts) return;
    var filteredCards = (_cardFundingState.cards || []).filter(function (card) {
      return cardMatchesSearch(card, query);
    });
    cardOpts.innerHTML =
      '<div class="p-1">' +
      filteredCards
        .map(function (card) {
          return buildCardOptionHtml(card);
        })
        .join("") +
      "</div>" +
      buildCreateNewCardActionHtml();
    var selectedId = String(_cardFundingState.selectedCardId || "");
    if (selectedId) {
      cardOpts.querySelectorAll("el-option").forEach(function (el) {
        if (String(el.getAttribute("value") || "") === selectedId)
          el.setAttribute("aria-selected", "true");
      });
    }
  }

  function getCardById(cardId) {
    var id = String(cardId || "");
    for (var i = 0; i < _cardFundingState.cards.length; i += 1) {
      if (String(_cardFundingState.cards[i].id) === id)
        return _cardFundingState.cards[i];
    }
    return null;
  }

  function getRowCardLast4(row) {
    var digits = getDigits(
      (row &&
        (row.cardLast4 || row.paymentMethodEnding || row.paymentMethod)) ||
        "",
    );
    return digits ? digits.slice(-4) : "";
  }

  function getRowCardBrand(row) {
    var network = String((row && (row.cardNetwork || row.paymentMethod)) || "")
      .trim()
      .toLowerCase();
    if (network.indexOf("master") !== -1) return "mastercard";
    if (network.indexOf("visa") !== -1) return "visa";
    return "";
  }

  function resolveStoredCardForRow(row, preferredCardId) {
    var preferred = getCardById(preferredCardId);
    if (preferred) return preferred;

    var cards = Array.isArray(_cardFundingState.cards)
      ? _cardFundingState.cards
      : [];
    if (!cards.length) return null;

    var last4 = getRowCardLast4(row);
    var brand = getRowCardBrand(row);
    var matched = null;

    if (last4) {
      for (var i = 0; i < cards.length; i += 1) {
        if (String((cards[i] && cards[i].last4) || "").trim() !== last4)
          continue;
        if (
          brand &&
          String((cards[i] && cards[i].brand) || "")
            .trim()
            .toLowerCase() !== brand
        )
          continue;
        matched = cards[i];
        break;
      }
    }

    if (!matched && brand) {
      for (var j = 0; j < cards.length; j += 1) {
        if (
          String((cards[j] && cards[j].brand) || "")
            .trim()
            .toLowerCase() === brand
        ) {
          matched = cards[j];
          break;
        }
      }
    }

    return matched || getDeterministicListItem(cards, row, 43);
  }

  function getActiveCard() {
    if (String(_cardFundingState.cardSource || "") === "new")
      return _cardFundingState.pendingNewCard;
    return getCardById(_cardFundingState.selectedCardId);
  }

  function showCardOptionsPopover(cardOpts) {
    if (!cardOpts || typeof cardOpts.matches !== "function") return;
    if (cardOpts.matches(":popover-open")) return;
    if (typeof cardOpts.showPopover === "function") {
      try {
        cardOpts.showPopover();
      } catch (err) {
        return;
      }
    }
  }

  function hideCardOptionsPopover(cardOpts) {
    if (!cardOpts || typeof cardOpts.matches !== "function") return;
    if (!cardOpts.matches(":popover-open")) return;
    if (typeof cardOpts.hidePopover === "function") {
      try {
        cardOpts.hidePopover();
      } catch (err) {
        return;
      }
    }
  }

  function getCardFundingMethodMeta(card) {
    var payableAmount = getCurrentPayableAmountNumber();
    var currentBalance = Number((card && card.currentBalance) || 0);
    return [
      {
        id: "add_funds",
        label: "Add Funds",
        subtitle: "Fund this card with another specific amount.",
        disabled: false,
        badge: "",
      },
      {
        id: "spend_balance",
        label: "Spend Balance",
        subtitle: "Make payment with existing money on the card.",
        disabled: !card || currentBalance < payableAmount,
        badge:
          !card || currentBalance < payableAmount ? "Not enough funds" : "",
      },
    ];
  }

  function getCardProjectedBalance(card) {
    var currentBalance = Number((card && card.currentBalance) || 0);
    var fundingMethod = String(_cardFundingState.fundingMethod || "");
    var fundingAmount =
      fundingMethod === "spend_balance"
        ? 0
        : parseMoneyInput(_cardFundingState.fundingAmount);
    return currentBalance + fundingAmount;
  }

  function getCardAvailableBalanceForPayment(card) {
    var projected = getCardProjectedBalance(card);
    if (String(_cardFundingState.fundingMethod || "") === "spend_balance") {
      return Number((card && card.currentBalance) || 0);
    }
    return projected;
  }

  function syncCardProgressiveReveal() {
    var existingWrap = document.getElementById(
      "pp-card-existing-selector-wrap",
    );
    var createdWrap = document.getElementById("pp-card-created-summary");
    var fundingMethodWrap = document.getElementById(
      "pp-card-funding-method-wrap",
    );
    var fundingDetailsWrap = document.getElementById(
      "pp-card-funding-details-wrap",
    );
    var fundingAmountWrap = document.getElementById(
      "pp-card-funding-amount-wrap",
    );
    var sendingWrap = document.getElementById("pp-card-sending-methods");
    var paidRevealSection = document.getElementById(
      "pp-card-paid-reveal-section",
    );
    var hasCard = !!getActiveCard();
    var hasFundingMethod = !!String(_cardFundingState.fundingMethod || "");
    // The card dropdown is the entry point (select a card or "Create New
    // Card"), so it stays visible until the paid-card summary replaces it.
    var paidRevealShown =
      !!paidRevealSection && !paidRevealSection.classList.contains("hidden");

    if (existingWrap) existingWrap.classList.toggle("hidden", paidRevealShown);
    if (createdWrap)
      createdWrap.classList.toggle(
        "hidden",
        !(_cardFundingState.cardSource === "new" && hasCard),
      );
    if (fundingMethodWrap)
      fundingMethodWrap.classList.toggle("hidden", !hasCard);
    if (fundingDetailsWrap)
      fundingDetailsWrap.classList.toggle("hidden", !hasFundingMethod);
    if (fundingAmountWrap)
      fundingAmountWrap.classList.toggle("hidden", !hasFundingMethod);
    if (sendingWrap) sendingWrap.classList.toggle("hidden", !hasCard);
  }

  function renderCardBalanceSummary() {
    var projectedEl = document.getElementById("pp-card-projected-balance");
    var currentEl = document.getElementById("pp-card-current-balance");
    var warningEl = document.getElementById("pp-card-projected-warning");
    var okEl = document.getElementById("pp-card-projected-ok");
    var panelEl = document.getElementById("pp-card-balance-panel");
    var card = getActiveCard();
    if (!projectedEl || !warningEl || !panelEl) return;
    panelEl.classList.toggle("hidden", !card);
    if (!card) {
      projectedEl.textContent = "$0.00";
      if (currentEl) currentEl.textContent = "$0.00";
      warningEl.classList.add("hidden");
      if (okEl) okEl.classList.add("hidden");
      renderCardFundingDeficit();
      return;
    }
    var currency = card.currency || "USD";
    if (currentEl)
      currentEl.textContent = formatMoney(
        Number(card.currentBalance || 0),
        currency,
      );
    projectedEl.textContent = formatMoney(
      getCardProjectedBalance(card),
      currency,
    );
    var covered =
      getCardAvailableBalanceForPayment(card) >= getCurrentPayableAmountNumber();
    warningEl.classList.toggle("hidden", covered);
    if (okEl) okEl.classList.toggle("hidden", !covered);
    renderCardFundingDeficit();
    syncCardProgressiveReveal();
  }

  // Amount still missing for the card to cover this payable.
  function getCardFundingDeficit(card) {
    if (!card) return 0;
    var deficit =
      getCurrentPayableAmountNumber() - getCardAvailableBalanceForPayment(card);
    return deficit > 0 ? Math.round(deficit * 100) / 100 : 0;
  }

  function renderCardFundingDeficit() {
    var wrap = document.getElementById("pp-card-funding-deficit");
    var btn = document.getElementById("pp-card-funding-deficit-btn");
    if (!wrap || !btn) return;
    var card = getActiveCard();
    var deficit =
      String(_cardFundingState.fundingMethod || "") === "add_funds" &&
      !_cardFundingState.fundingMatch
        ? getCardFundingDeficit(card)
        : 0;
    wrap.classList.toggle("hidden", !(deficit > 0));
    btn.textContent = deficit > 0 ? formatMoney(deficit, card.currency || "USD") : "";
  }

  function syncFundingAmountInput() {
    var input = document.getElementById("pp-card-funding-amount");
    var info = document.getElementById("pp-card-funding-amount-info");
    if (!input) return;
    var disabled =
      String(_cardFundingState.fundingMethod || "") === "spend_balance" ||
      isCardFundingMatch();
    input.disabled = disabled;
    input.classList.toggle("cursor-not-allowed", disabled);
    input.classList.toggle("bg-gray-50", disabled);
    input.classList.toggle("text-gray-500", disabled);
    input.classList.toggle("outline-gray-200", disabled);
    var isSpend =
      String(_cardFundingState.fundingMethod || "") === "spend_balance";
    if (info) {
      info.classList.toggle("invisible", !isSpend);
      info.classList.toggle("opacity-0", !isSpend);
      info.classList.toggle("pointer-events-none", !isSpend);
    }
    if (isCardFundingMatch()) {
      // Match Payment = Add Funds locked to the amount that makes the card
      // cover this payable exactly.
      _cardFundingState.fundingAmount = formatMoneyInputValue(
        getCardMatchAmount(getActiveCard()),
      );
    } else if (_cardFundingState.fundingMethod === "spend_balance") {
      _cardFundingState.fundingAmount = "0.00";
    }
    input.value = _cardFundingState.fundingAmount;
    syncCardProgressiveReveal();
  }

  function isCardFundingMatch() {
    return (
      !!_cardFundingState.fundingMatch &&
      String(_cardFundingState.fundingMethod || "") === "add_funds"
    );
  }

  function getCardMatchAmount(card) {
    if (!card) return 0;
    var amount =
      getCurrentPayableAmountNumber() - Number(card.currentBalance || 0);
    return amount > 0 ? Math.round(amount * 100) / 100 : 0;
  }

  function getCardFundingSelectItems(card) {
    var match = {
      id: "match_payment",
      label: "Match Payment",
      subtitle: "Fund the virtual card with the exact payment amount.",
      disabled: !card || getCardMatchAmount(card) <= 0,
      badge: "",
    };
    return [match].concat(getCardFundingMethodMeta(card));
  }

  function getCardFundingSelectValue() {
    if (isCardFundingMatch()) return "match_payment";
    return String(_cardFundingState.fundingMethod || "");
  }

  function buildCardFundingOptionHtml(item) {
    if (item.disabled) {
      return (
        '<el-option value="' +
        escapeHtml(item.id) +
        '" disabled aria-disabled="true" class="flex cursor-not-allowed flex-col gap-1 border-b border-gray-200 bg-gray-100 px-4 py-3 select-none last:border-b-0 dark:border-white/10 dark:bg-white/5">' +
        '<span class="flex h-5 items-center gap-2 whitespace-nowrap">' +
        '<span class="text-sm leading-5 font-medium text-gray-500 dark:text-gray-400">' +
        escapeHtml(item.label) +
        "</span>" +
        (item.badge
          ? '<span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs/4 font-medium border border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-400">' +
            escapeHtml(item.badge) +
            "</span>"
          : "") +
        "</span>" +
        '<span class="text-sm leading-5 font-normal text-gray-400 dark:text-gray-500">' +
        escapeHtml(item.subtitle) +
        "</span>" +
        "</el-option>"
      );
    }
    return (
      '<el-option value="' +
      escapeHtml(item.id) +
      '" class="group/option flex cursor-pointer flex-col gap-1 border-b border-gray-200 px-4 py-3 select-none last:border-b-0 hover:bg-gray-50 focus:bg-gray-50 focus:outline-hidden aria-selected:bg-gray-50 dark:border-white/10 dark:hover:bg-white/5 dark:focus:bg-white/5 dark:aria-selected:bg-white/5">' +
      '<span class="text-sm leading-5 font-medium text-gray-900 group-aria-selected/option:font-semibold dark:text-white">' +
      escapeHtml(item.label) +
      "</span>" +
      '<span class="text-sm leading-5 font-normal text-gray-500 in-[el-selectedcontent]:hidden dark:text-gray-400">' +
      escapeHtml(item.subtitle) +
      "</span>" +
      "</el-option>"
    );
  }

  function renderCardFundingSelect() {
    var optionsEl = document.getElementById("pp-card-funding-options");
    var selectedEl = document.getElementById("pp-card-funding-selected");
    if (!optionsEl || !selectedEl) return;
    if (String(_cardFundingState.fundingMethod || "") !== "add_funds")
      _cardFundingState.fundingMatch = false;
    var items = getCardFundingSelectItems(getActiveCard());
    var value = getCardFundingSelectValue();
    optionsEl.innerHTML = items.map(buildCardFundingOptionHtml).join("");
    optionsEl.setAttribute("data-selected-value", value);
    var selectedItem = null;
    optionsEl.querySelectorAll("el-option").forEach(function (opt) {
      var isSelected = String(opt.getAttribute("value") || "") === value;
      if (isSelected) opt.setAttribute("aria-selected", "true");
      else opt.removeAttribute("aria-selected");
    });
    items.forEach(function (item) {
      if (item.id === value) selectedItem = item;
    });
    setSelectedContent(
      selectedEl,
      selectedItem ? selectedItem.label : "",
      "Funding method",
    );
  }

  // Mirrors the hidden radio handlers in renderCardFundingMethodRadios so the
  // funding state transitions stay identical.
  function selectCardFundingOption(value) {
    var radiosEl = document.getElementById("pp-card-funding-method-radios");
    var nextValue = String(value || "");
    var wasMatch = isCardFundingMatch();
    var prevMethod = String(_cardFundingState.fundingMethod || "");
    var isMatch = nextValue === "match_payment";
    var method = isMatch ? "add_funds" : nextValue;

    _cardFundingState.fundingMatch = isMatch;
    _cardFundingState.fundingMethod = method;
    if (!method) {
      _cardFundingState.fundingAmount = "";
    } else if (method === "add_funds" && !isMatch) {
      // Switching into plain Add Funds starts empty so the user enters it.
      if (prevMethod !== "add_funds" || wasMatch)
        _cardFundingState.fundingAmount = "";
    }
    if (radiosEl) {
      radiosEl.setAttribute("data-selected-value", method);
      radiosEl
        .querySelectorAll('input[name="pp-card-funding-method"]')
        .forEach(function (input) {
          input.checked = !!method && String(input.value || "") === method;
        });
    }
    syncFundingAmountInput();
    renderCardBalanceSummary();
    renderCardFundingSelect();
    updatePayStepStates();
  }

  function initCardFundingSelect() {
    var optionsEl = document.getElementById("pp-card-funding-options");
    if (!optionsEl || optionsEl.__fundingBound) return;
    optionsEl.__fundingBound = true;
    optionsEl.addEventListener("click", function (event) {
      var option = event.target.closest("el-option");
      if (!option || option.hasAttribute("disabled")) return;
      var optionValue = String(option.getAttribute("value") || "");
      var currentValue = getCardFundingSelectValue();
      selectCardFundingOption(
        currentValue && optionValue === currentValue ? "" : optionValue,
      );
    });

    var deficitBtn = document.getElementById("pp-card-funding-deficit-btn");
    if (deficitBtn) {
      deficitBtn.addEventListener("click", function () {
        var card = getActiveCard();
        var deficit = getCardFundingDeficit(card);
        if (!(deficit > 0)) return;
        _cardFundingState.fundingAmount = formatMoneyInputValue(
          parseMoneyInput(_cardFundingState.fundingAmount) + deficit,
        );
        var input = document.getElementById("pp-card-funding-amount");
        if (input) input.value = _cardFundingState.fundingAmount;
        renderCardBalanceSummary();
        updatePayStepStates();
      });
    }
  }

  function renderCardFundingMethodOptions() {
    renderCardFundingMethodRadios();
    renderCardFundingSelect();
  }

  function renderCardFundingMethodRadios() {
    var optionsEl = document.getElementById("pp-card-funding-method-radios");
    if (!optionsEl) return;
    var items = getCardFundingMethodMeta(getActiveCard());
    optionsEl.innerHTML = items
      .map(function (item) {
        var checked =
          String(_cardFundingState.fundingMethod || "") ===
          String(item.id || "");
        return (
          '<div class="flex items-center' +
          (item.disabled ? " opacity-60" : "") +
          '">' +
          '<input id="pp-card-funding-method-' +
          escapeHtml(String(item.id || "")) +
          '" type="radio" name="pp-card-funding-method" value="' +
          escapeHtml(item.id) +
          '" data-base-disabled="' +
          (item.disabled ? "true" : "false") +
          '" ' +
          (checked ? "checked " : "") +
          (item.disabled ? "disabled " : "") +
          'class="relative size-4 appearance-none rounded-full border border-gray-300 bg-white before:absolute before:inset-1 before:rounded-full before:bg-white not-checked:before:hidden checked:border-blue-600 checked:bg-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:border-gray-300 disabled:bg-gray-100 disabled:before:bg-gray-400 forced-colors:appearance-auto forced-colors:before:hidden" />' +
          '<label for="pp-card-funding-method-' +
          escapeHtml(String(item.id || "")) +
          '" class="ml-3 block text-sm/6 font-medium text-gray-900 dark:text-white">' +
          escapeHtml(item.label) +
          "</label>" +
          (item.badge
            ? '<span class="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs/4 font-medium border border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-400 ml-2 shrink-0">' +
              escapeHtml(item.badge) +
              "</span>"
            : "") +
          "</div>"
        );
      })
      .join("");
    optionsEl
      .querySelectorAll('input[name="pp-card-funding-method"]')
      .forEach(function (input) {
        input.addEventListener("click", function (event) {
          if (input.disabled) return;
          var optionValue = String(input.value || "");
          var currentValue = String(
            optionsEl.getAttribute("data-selected-value") || "",
          );
          if (currentValue && optionValue === currentValue) {
            event.preventDefault();
            _cardFundingState.fundingMethod = "";
            _cardFundingState.fundingAmount = "";
            optionsEl.setAttribute("data-selected-value", "");
            input.checked = false;
            syncFundingAmountInput();
            renderCardBalanceSummary();
            updatePayStepStates();
          }
        });
        input.addEventListener("change", function () {
          if (!input.checked || input.disabled) return;
          var optionValue = String(input.value || "");
          _cardFundingState.fundingMethod = optionValue;
          if (
            optionValue === "add_funds" &&
            !parseMoneyInput(_cardFundingState.fundingAmount)
          ) {
            _cardFundingState.fundingAmount = formatMoneyInputValue(
              getCurrentPayableAmountNumber(),
            );
          }
          optionsEl.setAttribute("data-selected-value", optionValue);
          syncFundingAmountInput();
          renderCardBalanceSummary();
          updatePayStepStates();
        });
      });
    if (!_cardFundingState.fundingMethod) {
      optionsEl.setAttribute("data-selected-value", "");
      return;
    }
    var selectedMeta = items.filter(function (item) {
      return item.id === _cardFundingState.fundingMethod && !item.disabled;
    })[0];
    if (!selectedMeta) {
      _cardFundingState.fundingMethod = "";
      _cardFundingState.fundingAmount = "";
      optionsEl.setAttribute("data-selected-value", "");
      syncFundingAmountInput();
      return;
    }
    optionsEl.setAttribute(
      "data-selected-value",
      _cardFundingState.fundingMethod,
    );
    syncCardProgressiveReveal();
  }

  function createNewVirtualCard() {
    var nextIndex = _cardFundingState.cards.length + 1;
    var rowSeed = getRowSeed(_payContext.row) + nextIndex * 17;
    var month = String(nextIndex % 12 || 12).padStart(2, "0");
    var year = String(2028 + (nextIndex % 3));
    var card = {
      id: "pending_card_" + String(Date.now()),
      cardName: "Virtual Card #" + nextIndex,
      brand: nextIndex % 2 === 0 ? "visa" : "mastercard",
      last4: "",
      expDate: month + "/" + year,
      currentBalance: 0,
      projectedBalance: 0,
      currency: String((_payContext.row && _payContext.row.currency) || "USD"),
      payments: [],
    };
    _cardFundingState.cardSource = "new";
    _cardFundingState.selectedCardId = "";
    _cardFundingState.pendingNewCard = card;
    _cardFundingState.fundingMethod = "";
    _cardFundingState.fundingAmount = "";
    return card;
  }

  function getSavedPayPageState(row) {
    var state = row && row.details && row.details.payPageState;
    return state && typeof state === "object" ? state : null;
  }

  function getStoredPayPageViewContext() {
    try {
      var raw = window.sessionStorage.getItem(
        PAY_PAGE_VIEW_CONTEXT_STORAGE_KEY,
      );
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : null;
    } catch (err) {
      return null;
    }
  }

  function applyStoredPayPageViewContext(row, params) {
    var context = getStoredPayPageViewContext();
    if (!context || !row) return row;
    var id = String(params.get("id") || "").trim();
    var bill = String(params.get("bill") || "").trim();
    var sameId =
      id && String(context.id || "") === id && String(row.id || "") === id;
    var sameBill =
      bill &&
      String(context.billNumber || "") === bill &&
      String(row.billNumber || "") === bill;
    // The normalized row from the current dataset is the source of truth for
    // payment method and status, so don't let stale session context override it.
    if (sameId || sameBill) return row;
    return row;
  }

  function getRowSeed(row) {
    var source = String(
      (row && (row.id || row.billNumber || row.payeeName)) || "",
    );
    var seed = 0;
    for (var i = 0; i < source.length; i += 1) seed += source.charCodeAt(i);
    return seed;
  }

  function getDeterministicListItem(list, row, offset) {
    var items = Array.isArray(list) ? list.filter(Boolean) : [];
    if (!items.length) return null;
    var seed = getRowSeed(row) + Number(offset || 0);
    return items[((seed % items.length) + items.length) % items.length] || null;
  }

  function getDigits(value) {
    return String(value == null ? "" : value).replace(/\D/g, "");
  }

  function normalizePayableRowsForPage(rows, payeesList) {
    var methods = ["card", "ach", "wire", "smart_disburse", "smart_exchange"];
    var byId = {};
    var byName = {};
    (Array.isArray(payeesList) ? payeesList : []).forEach(function (payee) {
      if (!payee || typeof payee !== "object") return;
      if (payee.id) byId[String(payee.id)] = payee;
      if (payee.name) byName[String(payee.name)] = payee;
    });

    return (Array.isArray(rows) ? rows : []).map(function (row, idx) {
      var next = cloneJson(row) || {};
      var payee =
        (next.payeeId && byId[next.payeeId]) ||
        (next.payeeName && byName[next.payeeName]) ||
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
          next.statusLabel = "In Progress";
        } else {
          next.statusLabel = "In Progress";
        }
      }

      return next;
    });
  }

  function inferRowMethodType(row) {
    var explicitType = String((row && row.paymentMethodType) || "")
      .trim()
      .toLowerCase();
    if (explicitType) return explicitType;
    var text = String((row && row.paymentMethod) || "")
      .trim()
      .toLowerCase();
    if (text.indexOf("smart exchange") !== -1) return "smart_exchange";
    if (text.indexOf("smart disburse") !== -1) return "smart_disburse";
    if (text.indexOf("wire") !== -1) return "wire";
    if (text.indexOf("bank") !== -1 || text.indexOf("ach") !== -1) return "ach";
    if (
      text.indexOf("visa") !== -1 ||
      text.indexOf("mastercard") !== -1 ||
      text.indexOf("card") !== -1
    )
      return "card";
    if (text.indexOf("check") !== -1) return "check";
    return "";
  }

  function buildFallbackOriginationState(row, accounts) {
    var selected = getDeterministicListItem(accounts, row, 7);
    if (!selected) return null;
    return {
      originationAccountId: String(selected.id || ""),
      originationExpanded: false,
      originationRevealed: false,
    };
  }

  function formatActivityDateTime(value) {
    if (!value) return "--";
    var str = String(value);
    var normalized = str.indexOf("T") === -1 ? str + "T00:00:00" : str;
    var date = new Date(normalized);
    if (isNaN(date.getTime())) return str;
    return date.toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  function getNowIsoDateTime() {
    var date = new Date();
    var year = date.getFullYear();
    var month = String(date.getMonth() + 1).padStart(2, "0");
    var day = String(date.getDate()).padStart(2, "0");
    var hours = String(date.getHours()).padStart(2, "0");
    var minutes = String(date.getMinutes()).padStart(2, "0");
    var seconds = String(date.getSeconds()).padStart(2, "0");
    return (
      year +
      "-" +
      month +
      "-" +
      day +
      "T" +
      hours +
      ":" +
      minutes +
      ":" +
      seconds
    );
  }

  function getMonthStart(date) {
    return new Date(date.getFullYear(), date.getMonth(), 1);
  }

  function shiftMonths(date, delta) {
    return new Date(date.getFullYear(), date.getMonth() + delta, 1);
  }

  function toIsoDate(date) {
    var year = date.getFullYear();
    var month = String(date.getMonth() + 1).padStart(2, "0");
    var day = String(date.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
  }

  function isoStringToDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ""))) return null;
    var date = new Date(String(iso) + "T00:00:00");
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function formatIsoAsUsInput(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ""))) return "";
    return iso.slice(5, 7) + " / " + iso.slice(8, 10) + " / " + iso.slice(0, 4);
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
      digits.slice(0, 2) + " / " + digits.slice(2, 4) + " / " + digits.slice(4)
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
    if (filledEl) filledEl.textContent = clamped;
    if (emptyEl) emptyEl.textContent = template.slice(clamped.length);
  }

  function isSameDay(a, b) {
    if (!a || !b) return false;
    return (
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
    );
  }

  function setScheduleDropdownOpen(open) {
    var wrap = document.getElementById("pp-schedule-wrap");
    var panel = document.getElementById("pp-schedule-dropdown");
    var simpleBtn = document.getElementById("pp-schedule-simple-btn");
    if (!wrap || !panel) return;
    _schedulePickerState.open = !!open;
    if (simpleBtn)
      simpleBtn.setAttribute(
        "aria-expanded",
        _schedulePickerState.open ? "true" : "false",
      );
    panel.classList.toggle("pointer-events-none", !_schedulePickerState.open);
    panel.classList.toggle("invisible", !_schedulePickerState.open);
    panel.classList.toggle("opacity-0", !_schedulePickerState.open);
    panel.classList.toggle("pointer-events-auto", _schedulePickerState.open);
    panel.classList.toggle("opacity-100", _schedulePickerState.open);
  }

  function applyConfirmedScheduleDate(iso) {
    var parsed = isoStringToDate(iso);
    setScheduleConfirmedDate(parsed);
    setScheduleDropdownOpen(false);
  }

  function getScheduledPaymentDateIso(row) {
    if (!isScheduledPayableRow(row)) return "";
    var savedState = getSavedPayPageState(row);
    if (savedState && savedState.paymentDateIso)
      return String(savedState.paymentDateIso);
    var scheduledFor = String((row && row.scheduledFor) || "").trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(scheduledFor))
      return scheduledFor.slice(0, 10);
    if (row && row.dueDate) {
      return String(row.dueDate);
    }
    return "";
  }

  /* ===== Schedule for later (Figma SH Sandbox 4364:163452) =====
   * Calendar button → menu with recommended times (Tomorrow morning, Monday
   * morning, Due date — 9 AM ET), "Choose another date" (the Schedule for Later
   * dialog) and "Cancel schedule". A set date shows as a chip under the actions
   * ("Schedule for:" / "Due Date:") and a blue dot on the calendar button.
   * Our additions to the Figma calendar: a dot on the due date and a line
   * saying how the chosen day sits against the due date. */

  function getTodayStart() {
    var t = new Date();
    return new Date(t.getFullYear(), t.getMonth(), t.getDate());
  }



  /** The payable's due date (local midnight), or null. */
  function getScheduleDueDate() {
    var row = _payContext && _payContext.row;
    var raw = String((row && row.dueDate) || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
    return isoStringToDate(raw);
  }

  function isSchedulableDate(d) {
    return !!d && d >= getTodayStart();
  }

  /** The recommended times, in Figma order. A row with no usable date is disabled. */
  function getScheduleRecommendations() {
    var t = getTodayStart();
    var tomorrow = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1);
    // The Monday after tomorrow, so the two rows never show the same day.
    var monday = new Date(tomorrow.getFullYear(), tomorrow.getMonth(), tomorrow.getDate() + 1);
    while (monday.getDay() !== 1) monday.setDate(monday.getDate() + 1);
    var due = getScheduleDueDate();
    // Due today: the row stays selectable and reads "Today, 09:00 AM (ET)" (Andrian, 2026-11-16).
    var dueIsToday = !!due && isSameDay(due, t);
    var dueDate = isSchedulableDate(due) ? due : null;
    // One row per day: when Tomorrow or Monday is the due date, only "Due date" stays
    // (it says more), so the list can have two rows instead of three.
    return [
      { key: "tomorrow", label: "Tomorrow morning", date: tomorrow },
      { key: "monday", label: "Monday morning", date: monday },
      {
        key: "due",
        label: "Due date",
        date: dueDate,
        note: !due ? "No due date" : "Overdue",
        display: dueIsToday ? "Today, 09:00 AM (ET)" : "",
      },
    ].filter(function (r) {
      return r.key === "due" || !dueDate || !isSameDay(r.date, dueDate);
    });
  }


  function formatScheduleRecTime(d) {
    return (
      d.toLocaleDateString("en-US", { month: "short", day: "2-digit" }) +
      ", 09:00 AM (ET)"
    );
  }

  /** "February 03, 2025" — the chip's date. */
  function formatScheduleChipDate(d) {
    return d.toLocaleDateString("en-US", {
      month: "long",
      day: "2-digit",
      year: "numeric",
    });
  }

  var SCHEDULE_CHECK_ICON =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-emerald-500 dark:text-emerald-400"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg>';

  /** Recommended rows for the menu (vs the set date) and the dialog (vs the picked date). */
  function renderScheduleRecs() {
    var baseRecs = getScheduleRecommendations();
    function rows(compareTo, attr) {
      var recs = baseRecs;
      // A date picked in the calendar isn't one of the three: show it on top, checked.
      var c = _schedulePickerState.confirmedDate;
      if (
        c &&
        !baseRecs.some(function (r) { return r.date && isSameDay(r.date, c); })
      )
        recs = [{ key: "selected", label: "Scheduled date", date: c }].concat(baseRecs);
      return recs
        .map(function (r) {
          var on = !!(compareTo && r.date && isSameDay(compareTo, r.date));
          var right = r.display
            ? r.display
            : r.date
            ? formatScheduleRecTime(r.date)
            : r.note === "Overdue"
              ? '<span class="text-red-600 dark:text-red-400">Overdue</span>'
              : r.note || "";
          return (
            '<button type="button" ' +
            attr +
            '="' +
            r.key +
            '"' +
            (r.date ? "" : " disabled") +
            ' aria-pressed="' +
            (on ? "true" : "false") +
            '" class="flex w-full items-center gap-2 py-2.5 text-left text-sm/5 focus-visible:outline-none ' +
            // In the dialog the list is inset (px-3) like the Schedule Timing box: rows px-3 put the
            // text on the dialog's 24px line, and they get the box's rounded-lg corners.
            (attr === "data-schedule-pick" ? "rounded-lg px-3 " : "px-4 ") +
            (r.date
              ? "cursor-pointer hover:bg-gray-100 focus-visible:bg-gray-100 dark:hover:bg-white/10 dark:focus-visible:bg-white/10 "
              : "cursor-not-allowed opacity-50 ") +
            (on ? "bg-gray-100 dark:bg-white/10 " : "") +
            '">' +
            '<span class="min-w-0 flex-1 truncate text-gray-900 dark:text-white ' +
            (on ? "font-semibold" : "font-medium") +
            '">' +
            r.label +
            "</span>" +
            '<span class="shrink-0 whitespace-nowrap text-gray-500 dark:text-gray-400">' +
            right +
            "</span>" +
            (on ? SCHEDULE_CHECK_ICON : "") +
            "</button>"
          );
        })
        .join("");
    }
    var menu = document.getElementById("pp-schedule-menu-recs");
    if (menu)
      menu.innerHTML = rows(_schedulePickerState.confirmedDate, "data-schedule-rec");
    var dlg = document.getElementById("pp-schedule-dialog-recs");
    if (dlg)
      dlg.innerHTML = rows(_schedulePickerState.selectedDate, "data-schedule-pick");
    var cancelSchedule = document.getElementById("pp-schedule-cancel-schedule-btn");
    if (cancelSchedule) {
      var hasDate = !!_schedulePickerState.confirmedDate;
      cancelSchedule.classList.toggle("hidden", !hasDate);
      cancelSchedule.classList.toggle("block", hasDate);
    }
  }

  function getScheduleRecDate(key) {
    var recs = getScheduleRecommendations();
    for (var i = 0; i < recs.length; i += 1) {
      if (recs[i].key === key) return recs[i].date;
    }
    return null;
  }

  /** Chip under the actions + dot on the calendar button(s). */
  function renderScheduleChip() {
    var chip = document.getElementById("pp-schedule-segmented-chip");
    var chipText = document.getElementById("pp-schedule-chip-text");
    var chipLabel = document.getElementById("pp-schedule-chip-label");
    var dot = document.getElementById("pp-schedule-dot");
    var c = _schedulePickerState.confirmedDate;
    if (chip) {
      chip.classList.toggle("hidden", !c);
      chip.classList.toggle("inline-flex", !!c);
      chip.style.display = c ? "" : "none";
      chip.setAttribute("aria-hidden", c ? "false" : "true");
    }
    if (chipText) chipText.textContent = c ? formatScheduleChipDate(c) : "--";
    if (chipLabel) {
      var dueRec = getScheduleRecDate("due");
      chipLabel.textContent =
        c && dueRec && isSameDay(c, dueRec) ? "Due Date:" : "Schedule for:";
    }
    if (dot) dot.classList.toggle("hidden", !c);
    var simpleBtn = document.getElementById("pp-schedule-simple-btn");
    if (simpleBtn)
      simpleBtn.setAttribute(
        "aria-label",
        c ? "Scheduled for " + formatScheduleChipDate(c) + ". Change schedule" : "Schedule payment",
      );
    renderScheduleRecs();
  }

  function renderScheduleCalendar() {
    var label = document.getElementById("pp-schedule-month-label");
    var grid = document.getElementById("pp-schedule-grid");
    if (!label || !grid) return;

    var monthStart =
      _schedulePickerState.monthCursor || getMonthStart(new Date());
    _schedulePickerState.monthCursor = getMonthStart(monthStart);
    label.textContent = _schedulePickerState.monthCursor.toLocaleDateString(
      "en-US",
      { month: "long", year: "numeric" },
    );

    // US calendar: weeks start on Sunday.
    var startWeekday = _schedulePickerState.monthCursor.getDay();
    var firstVisibleDate = new Date(_schedulePickerState.monthCursor);
    firstVisibleDate.setDate(firstVisibleDate.getDate() - startWeekday);
    var monthDays = new Date(
      _schedulePickerState.monthCursor.getFullYear(),
      _schedulePickerState.monthCursor.getMonth() + 1,
      0,
    ).getDate();
    // Only the weeks the month needs.
    var cellCount = Math.ceil((startWeekday + monthDays) / 7) * 7;

    var todayStart = getTodayStart();
    var dueDate = getScheduleDueDate();
    var dueOverdue = !!dueDate && dueDate < todayStart;
    var html = "";
    for (var i = 0; i < cellCount; i += 1) {
      var cellDate = new Date(firstVisibleDate);
      cellDate.setDate(firstVisibleDate.getDate() + i);
      // Only this month's days; other months' slots stay empty.
      if (cellDate.getMonth() !== _schedulePickerState.monthCursor.getMonth()) {
        html += '<div aria-hidden="true"></div>';
        continue;
      }
      var isToday = isSameDay(cellDate, todayStart);
      var isSelected =
        _schedulePickerState.selectedDate &&
        isSameDay(cellDate, _schedulePickerState.selectedDate);
      var isOff = !isSchedulableDate(cellDate);
      var isDue = !!dueDate && isSameDay(cellDate, dueDate);
      var iso = toIsoDate(cellDate);

      var dayClasses =
        "relative mx-auto flex size-10 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 " +
        (isSelected
          ? "cursor-pointer bg-blue-600 font-semibold text-white hover:bg-blue-500 dark:bg-blue-500 dark:hover:bg-blue-400"
          : isOff
            ? "cursor-not-allowed text-gray-300 dark:text-gray-600"
            : "cursor-pointer hover:bg-gray-100 dark:hover:bg-white/10 " +
              (isToday
                ? "font-semibold text-blue-600 dark:text-blue-400"
                : "font-medium text-gray-900 dark:text-white"));

      html +=
        '<button type="button" class="' +
        dayClasses +
        '" data-schedule-date="' +
        iso +
        '"' +
        (isOff ? " disabled" : "") +
        (isSelected ? ' aria-pressed="true"' : "") +
        ' aria-label="' +
        cellDate.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }) +
        (isToday ? ", today" : "") +
        (isDue ? ", due date" : "") +
        '">' +
        '<time datetime="' +
        iso +
        '">' +
        cellDate.getDate() +
        "</time>" +
        (isDue
          ? '<span aria-hidden="true" class="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full ' +
            (isSelected ? "bg-white" : dueOverdue ? "bg-red-500" : "bg-amber-500") +
            '"></span>'
          : "") +
        "</button>";
    }
    grid.innerHTML = html;

    // A schedule can't be in the past: no going back before this month.
    var thisMonth = getMonthStart(todayStart);
    var cur = _schedulePickerState.monthCursor;
    var prevBtn = document.getElementById("pp-schedule-prev");
    var prevYearBtn = document.getElementById("pp-schedule-prev-year");
    if (prevBtn) prevBtn.disabled = cur <= thisMonth;
    if (prevYearBtn)
      prevYearBtn.disabled =
        new Date(cur.getFullYear() - 1, cur.getMonth(), 1) < thisMonth;
    renderScheduleExtras();
  }

  /** Due line, "Pays on …" summary, Select state and the dialog's recommended rows. */
  function renderScheduleExtras() {
    var todayStart = getTodayStart();
    var due = getScheduleDueDate();
    var overdue = !!due && due < todayStart;
    var box = document.getElementById("pp-schedule-due");
    var text = document.getElementById("pp-schedule-due-text");
    var badge = document.getElementById("pp-schedule-due-badge");
    var legendDot = document.getElementById("pp-schedule-legend-dot");
    if (box) {
      box.classList.toggle("hidden", !due);
      box.classList.toggle("flex", !!due);
    }
    if (due && text)
      text.textContent = due.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    if (legendDot) {
      legendDot.classList.toggle("bg-red-500", overdue);
      legendDot.classList.toggle("bg-amber-500", !overdue);
    }

    var sel = _schedulePickerState.selectedDate;
    var confirmBtn = document.getElementById("pp-schedule-confirm-btn");
    // Nothing to save until a different, valid day is picked.
    var setDate = _schedulePickerState.confirmedDate;
    if (confirmBtn) {
      confirmBtn.disabled =
        !isSchedulableDate(sel) || !!(setDate && isSameDay(sel, setDate));
      // Rescheduling reads as a change, not a first pick.
      confirmBtn.textContent = setDate ? "Change date" : "Select";
    }

    // Two short lines: "● Due Tue, Dec 1, 2026 · in 18 days" and, once a day is
    // picked, "● Pays Fri, Nov 20, 2026 at 9:00 AM ET · 11 days early".
    var paysRow = document.getElementById("pp-schedule-pays-row");
    var paysText = document.getElementById("pp-schedule-pays-text");
    function days(n) {
      return n + (n === 1 ? " day" : " days");
    }
    if (badge) {
      var left = due ? Math.round((due - todayStart) / 86400000) : 0;
      badge.innerHTML = !due
        ? ""
        : '<span aria-hidden="true" class="mx-1.5">·</span>' +
          (overdue
            ? '<span class="font-medium text-red-600 dark:text-red-400">Overdue</span>'
            : left === 0
              ? '<span class="font-medium text-amber-700 dark:text-amber-400">Today</span>'
              : "in " + days(left));
    }
    if (paysRow) {
      paysRow.classList.toggle("hidden", !sel);
      paysRow.classList.toggle("flex", !!sel);
    }
    if (paysText) {
      if (!sel) {
        paysText.innerHTML = "";
      } else if (sel < todayStart) {
        paysText.innerHTML = '<span class="text-red-600 dark:text-red-400">Choose today or a later date</span>';
      } else {
        var rel = "";
        if (due) {
          var diff = Math.round((sel - due) / 86400000);
          rel =
            '<span aria-hidden="true" class="mx-1.5">·</span>' +
            (diff === 0
              ? '<span class="font-medium text-emerald-700 dark:text-emerald-400">On the due date</span>'
              : diff < 0
                ? '<span class="font-medium text-emerald-700 dark:text-emerald-400">' + days(-diff) + " early</span>"
                : '<span class="font-medium text-amber-700 dark:text-amber-400">' + days(diff) + " late</span>");
        }
        paysText.innerHTML =
          'Pays <span class="font-medium text-gray-700 dark:text-gray-300">' +
          sel.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }) +
          "</span> at 9:00 AM ET" +
          rel;
      }
    }
    renderScheduleRecs();
  }

  function setScheduleConfirmedDate(d) {
    _schedulePickerState.confirmedDate = d ? new Date(d.getTime()) : null;
    _schedulePickerState.selectedDate = d ? new Date(d.getTime()) : null;
    _schedulePickerState.monthCursor = getMonthStart(d || new Date());
    renderScheduleCalendar();
    renderScheduleChip();
    renderMethodEtaWarning();
  }

  function initScheduleDropdown() {
    // Always start from clean state on page init.
    _schedulePickerState.open = false;
    _schedulePickerState.selectedDate = null;
    _schedulePickerState.confirmedDate = null;
    _schedulePickerState.monthCursor = getMonthStart(new Date());
    if (_schedulePickerState.bound) {
      renderScheduleChip();
      return;
    }
    _schedulePickerState.bound = true;

    var wrap = document.getElementById("pp-schedule-wrap");
    var panel = document.getElementById("pp-schedule-dropdown");
    var simpleBtn = document.getElementById("pp-schedule-simple-btn");
    var dialog = document.getElementById("pp-schedule-dialog");
    var grid = document.getElementById("pp-schedule-grid");
    var confirmBtn = document.getElementById("pp-schedule-confirm-btn");
    var clearBtn = document.getElementById("pp-schedule-chip-clear-btn");
    var dateBtn = document.getElementById("pp-schedule-chip-date-btn");
    if (!wrap || !panel || !simpleBtn || !dialog || !grid || !confirmBtn) return;

    renderScheduleCalendar();
    renderScheduleChip();
    setScheduleDropdownOpen(false);

    function onScheduleTriggerClick(event) {
      event.preventDefault();
      event.stopPropagation();
      if (!_schedulePickerState.open) renderScheduleRecs();
      setScheduleDropdownOpen(!_schedulePickerState.open);
    }
    simpleBtn.addEventListener("click", onScheduleTriggerClick);

    function openScheduleDialog() {
      setScheduleDropdownOpen(false);
      var c = _schedulePickerState.confirmedDate;
      _schedulePickerState.selectedDate = c ? new Date(c.getTime()) : null;
      // Open on the set date's month, else on the current month.
      _schedulePickerState.monthCursor = getMonthStart(c || new Date());
      renderScheduleCalendar();
      // The dialog hands focus back to whatever had it. From the menu that was
      // "Choose another date", which then stayed highlighted (focus-visible)
      // the next time the menu opened; give it to the calendar button instead.
      var active = document.activeElement;
      if (active && panel.contains(active)) {
        var trigger = panel.parentNode && panel.parentNode.querySelector("button");
        if (trigger) trigger.focus({ preventScroll: true });
      }
      openDialogById("pp-schedule-dialog");
    }
    // The date in the chip opens the calendar on that date.
    if (dateBtn)
      dateBtn.addEventListener("click", function (event) {
        event.preventDefault();
        event.stopPropagation();
        openScheduleDialog();
      });

    function shiftMonth(by) {
      var m = _schedulePickerState.monthCursor || getMonthStart(new Date());
      var next = new Date(m.getFullYear(), m.getMonth() + by, 1);
      if (next < getMonthStart(getTodayStart())) return;
      _schedulePickerState.monthCursor = next;
      renderScheduleCalendar();
    }
    [
      ["pp-schedule-prev", -1],
      ["pp-schedule-next", 1],
      ["pp-schedule-prev-year", -12],
      ["pp-schedule-next-year", 12],
    ].forEach(function (pair) {
      var b = document.getElementById(pair[0]);
      if (b)
        b.addEventListener("click", function (event) {
          event.preventDefault();
          shiftMonth(pair[1]);
        });
    });

    grid.addEventListener("click", function (event) {
      var btnNode = event.target.closest("button[data-schedule-date]");
      if (!btnNode || btnNode.disabled) return;
      var iso = btnNode.getAttribute("data-schedule-date");
      if (!iso) return;
      _schedulePickerState.selectedDate = isoStringToDate(iso);
      renderScheduleCalendar();
    });

    // Menu: a recommended time sets the date at once.
    panel.addEventListener("click", function (event) {
      event.stopPropagation();
      var rec = event.target.closest("[data-schedule-rec]");
      if (rec && !rec.disabled) {
        var key = rec.getAttribute("data-schedule-rec");
        var d = key === "selected" ? null : getScheduleRecDate(key);
        if (d) setScheduleConfirmedDate(d);
        setScheduleDropdownOpen(false);
        return;
      }
      if (event.target.closest("#pp-schedule-other-btn")) {
        openScheduleDialog();
        return;
      }
      if (event.target.closest("#pp-schedule-cancel-schedule-btn")) {
        setScheduleConfirmedDate(null);
        setScheduleDropdownOpen(false);
      }
    });

    // Dialog: a recommended time picks that day in the calendar.
    var dialogRecs = document.getElementById("pp-schedule-dialog-recs");
    if (dialogRecs)
      dialogRecs.addEventListener("click", function (event) {
        var b = event.target.closest("[data-schedule-pick]");
        if (!b || b.disabled) return;
        var key = b.getAttribute("data-schedule-pick");
        var d =
          key === "selected"
            ? _schedulePickerState.confirmedDate
            : getScheduleRecDate(key);
        if (!d) return;
        _schedulePickerState.selectedDate = new Date(d.getTime());
        _schedulePickerState.monthCursor = getMonthStart(d);
        renderScheduleCalendar();
      });

    confirmBtn.addEventListener("click", function (event) {
      event.preventDefault();
      var sel = _schedulePickerState.selectedDate;
      if (!isSchedulableDate(sel)) return;
      setScheduleConfirmedDate(sel);
      closeDialogById("pp-schedule-dialog");
    });

    // Cancel / Esc / ×: nothing changes; the picked day goes back to the set one.
    dialog.addEventListener("close", function () {
      var c = _schedulePickerState.confirmedDate;
      _schedulePickerState.selectedDate = c ? new Date(c.getTime()) : null;
      renderScheduleExtras();
    });

    if (clearBtn) {
      clearBtn.addEventListener("click", function (event) {
        event.preventDefault();
        event.stopPropagation();
        setScheduleConfirmedDate(null);
        setScheduleDropdownOpen(false);
      });
    }

    document.addEventListener("click", function (event) {
      if (!_schedulePickerState.open) return;
      if (!wrap.contains(event.target)) setScheduleDropdownOpen(false);
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && _schedulePickerState.open) {
        setScheduleDropdownOpen(false);
      }
    });
  }

  /**
   * Footer calendar: the same button as the header (blue dot when a date is
   * set). It drives the header button, so there is one menu and one state; the
   * menu moves into whichever row opened it and opens upwards in the footer.
   */
  var PP_PANEL_DOWN = ["top-full", "mt-1", "origin-top-right"];
  var PP_PANEL_UP = ["bottom-full", "mb-1", "origin-bottom-right"];

  function initFooterSchedule() {
    var wrap = document.getElementById("pp-schedule-wrap");
    var panel = document.getElementById("pp-schedule-dropdown");
    var topBtn = document.getElementById("pp-schedule-simple-btn");
    var topDot = document.getElementById("pp-schedule-dot");
    var fWrap = document.getElementById("gp-footer-schedule-wrap");
    var fBtn = document.getElementById("gp-footer-schedule-btn");
    var fDot = document.getElementById("gp-footer-schedule-dot");
    if (!wrap || !panel || !topBtn || !fWrap || !fBtn) return;

    function sync() {
      var topShown =
        !wrap.classList.contains("hidden") &&
        topBtn.style.display !== "none" &&
        !topBtn.classList.contains("hidden");
      fWrap.style.display = topShown ? "" : "none";
      if (fDot && topDot) fDot.classList.toggle("hidden", topDot.classList.contains("hidden"));
      fBtn.setAttribute("aria-label", topBtn.getAttribute("aria-label") || "Schedule payment");
      fBtn.disabled = !!topBtn.disabled;
      fBtn.setAttribute(
        "aria-expanded",
        _schedulePickerState.open && fWrap.contains(panel) ? "true" : "false",
      );
    }

    function placePanel(inFooter) {
      var host = inFooter ? fWrap : wrap;
      if (panel.parentNode !== host) host.appendChild(panel);
      (inFooter ? PP_PANEL_DOWN : PP_PANEL_UP).forEach(function (c) { panel.classList.remove(c); });
      (inFooter ? PP_PANEL_UP : PP_PANEL_DOWN).forEach(function (c) { panel.classList.add(c); });
    }

    var fromFooter = false;
    // Opened from the header again: the menu goes back under it (capture runs before the toggle).
    topBtn.addEventListener("click", function () {
      if (!fromFooter && panel.parentNode !== wrap) {
        if (_schedulePickerState.open) setScheduleDropdownOpen(false);
        placePanel(false);
      }
    }, true);

    fBtn.addEventListener("click", function (event) {
      event.preventDefault();
      // The menu closes on any click outside the header wrap; keep this one to ourselves.
      event.stopPropagation();
      if (panel.parentNode !== fWrap) {
        if (_schedulePickerState.open) setScheduleDropdownOpen(false);
        placePanel(true);
      }
      fromFooter = true;
      topBtn.click();
      fromFooter = false;
      sync();
    });
    // Outside clicks while the menu sits in the footer.
    document.addEventListener("click", function (event) {
      if (!_schedulePickerState.open || panel.parentNode !== fWrap) return;
      if (!fWrap.contains(event.target)) setScheduleDropdownOpen(false);
    });

    var mo = new MutationObserver(sync);
    [wrap, topBtn, topDot].forEach(function (el) {
      if (el) mo.observe(el, { attributes: true, attributeFilter: ["class", "style", "aria-expanded", "aria-label", "disabled"] });
    });
    sync();
  }

  function setPayStepBadgeById(badgeId, displayNumber, isComplete) {
    var badge = document.getElementById(badgeId);
    if (!badge) return;
    if (isComplete) {
      badge.className = "sr-only";
      badge.innerHTML = STEP_BADGE_CHECK_ICON;
      badge.setAttribute("aria-label", "Step " + displayNumber + " complete");
    } else {
      badge.className = "sr-only";
      badge.textContent = String(displayNumber);
      badge.setAttribute("aria-label", "Step " + displayNumber);
    }
  }

  function getSelectedOptionValueFromOptions(optionsEl) {
    if (!optionsEl) return "";
    var selected = optionsEl.querySelector('el-option[aria-selected="true"]');
    return selected ? String(selected.getAttribute("value") || "") : "";
  }

  function getSelectedOptionValueByOptionsId(optionsId) {
    var optionsEl = document.getElementById(optionsId);
    return getSelectedOptionValueFromOptions(optionsEl);
  }

  function buildSelectFilledContent(item) {
    if (!item || !item.label) return "";
    // Brand-coloured SD / SX icons in the selected field too (were a gray variant).
    var iconSvg = item.hideSelectedIcon
      ? ""
      : item.icon || item.selectedIcon || "";
    if (!iconSvg) {
      return (
        '<span class="truncate font-medium">' +
        escapeHtml(item.label) +
        "</span>"
      );
    }
    return (
      "" +
      '<span class="inline-flex min-w-0 items-center gap-2">' +
      '  <span class="shrink-0 text-gray-500 dark:text-gray-400">' +
      iconSvg +
      "</span>" +
      '  <span class="truncate font-medium">' +
      escapeHtml(item.label) +
      "</span>" +
      "</span>"
    );
  }

  var _payStepState = {
    step1Done: false,
    step2Done: false,
    methodChosen: false,
    showErrors: false,
  };

  function setPayFieldError(selectId, msgId, message) {
    var trigger = document.querySelector("#" + selectId + " > button");
    var msg = document.getElementById(msgId);
    if (trigger) {
      if (message) {
        trigger.setAttribute("aria-invalid", "true");
        trigger.setAttribute("aria-describedby", msgId);
      } else {
        trigger.removeAttribute("aria-invalid");
        trigger.removeAttribute("aria-describedby");
      }
    }
    if (msg) {
      msg.textContent = message || "";
      msg.classList.toggle("hidden", !message);
    }
  }

  /** Red stroke + helper text on what's still missing (only after a Pay click). */
  function renderPayRequiredErrors() {
    var st = _payStepState;
    setPayFieldError(
      "pp-orig-bank-select",
      "pp-orig-required",
      st.step1Done ? "" : "Select an origination account.",
    );
    setPayFieldError(
      "pp-pay-method-select",
      "pp-method-required",
      !st.methodChosen
        ? "Select a payment method."
        : st.step2Done
          ? ""
          : "Complete the payment method details below.",
    );
    if (st.step1Done && st.step2Done) st.showErrors = false;
  }

  /** Pay clicked with something missing: show the errors and go to the first one. */
  function showPayRequiredErrors() {
    _payStepState.showErrors = true;
    renderPayRequiredErrors();
    var firstId = !_payStepState.step1Done
      ? "pp-orig-bank-select"
      : "pp-pay-method-select";
    var trigger = document.querySelector("#" + firstId + " > button");
    // Scroll only: focusing would paint the blue focus ring over the red error stroke.
    if (trigger) trigger.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function updatePayStepStates() {
    var step1Done = !!_origDetailsState.account;
    var selectedMethod = getSelectedOptionValueByOptionsId(
      "pp-pay-method-options",
    );
    var step2Done = false;
    if (selectedMethod === "card" && isConfirmedPayableRow(_payContext.row)) {
      step2Done = true;
    } else if (selectedMethod === "ach" || selectedMethod === "wire") {
      step2Done = !!getSelectedOptionValueByOptionsId("gp-bank-account-select");
    } else if (selectedMethod === "card") {
      var sourceChosen = !!String(_cardFundingState.cardSource || "");
      var selectedCard = !!getActiveCard();
      var fundingMethod = !!String(_cardFundingState.fundingMethod || "");
      var sendingMethod = !!String(_cardFundingState.sendingMethod || "");
      var deliveryWrap = document.getElementById(
        "pp-card-delivery-contact-combobox",
      );
      var deliveryInput = document.getElementById(
        "pp-card-delivery-contact-input",
      );
      var deliveryTokenCount = deliveryWrap
        ? Number(deliveryWrap.getAttribute("data-token-count") || "0")
        : 0;
      var deliveryReady =
        _cardFundingState.sendingMethod === "delivery_website"
          ? deliveryTokenCount > 0 ||
            !!(deliveryInput && String(deliveryInput.value || "").trim())
          : true;
      var fundingValid =
        _cardFundingState.fundingMethod === "spend_balance"
          ? true
          : parseMoneyInput(_cardFundingState.fundingAmount) > 0;
      var projectedValid = selectedCard
        ? getCardAvailableBalanceForPayment(getActiveCard()) >=
          getCurrentPayableAmountNumber()
        : false;
      step2Done =
        sourceChosen &&
        selectedCard &&
        fundingMethod &&
        sendingMethod &&
        deliveryReady &&
        fundingValid &&
        projectedValid;
    } else if (selectedMethod === "check") {
      step2Done = !!getSelectedOptionValueByOptionsId(
        "gp-check-address-select",
      );
    } else if (selectedMethod === "smart_disburse") {
      step2Done = getSmartEmailDestinations("smart_disburse").length > 0;
    } else if (selectedMethod === "smart_exchange") {
      var sxWrap = document.getElementById(
        "pp-smart-exchange-contact-combobox",
      );
      var sxInput = document.getElementById("pp-smart-exchange-contact-input");
      var sxTokenCount = sxWrap
        ? Number(sxWrap.getAttribute("data-token-count") || "0")
        : 0;
      step2Done =
        sxTokenCount > 0 || !!(sxInput && String(sxInput.value || "").trim());
    }

    // Visual order on Pay page:
    // 1 = Origination Account (gp-step-1-badge)
    // 2 = Payment Method + details (gp-step-2-badge)
    setPayStepBadgeById("gp-step-1-badge", 1, step1Done);
    setPayStepBadgeById("gp-step-2-badge", 2, step2Done);

    var canSubmit = step1Done && step2Done;
    var payBtn = document.getElementById("gp-submit-btn");
    var footerPayBtn = document.getElementById("gp-footer-pay-btn");
    var scheduleBtn =
      document.getElementById("pp-schedule-simple-btn") ||
      document.getElementById("pp-schedule-chip-date-btn");
    // Pay stays enabled; a click with something missing marks the required
    // fields instead (showPayRequiredErrors). Fixed fields clear here.
    if (payBtn) payBtn.disabled = false;
    if (footerPayBtn) footerPayBtn.disabled = false;
    _payStepState.step1Done = step1Done;
    _payStepState.step2Done = step2Done;
    _payStepState.methodChosen = !!selectedMethod;
    renderMethodEtaWarning();
    if (_payStepState.showErrors) renderPayRequiredErrors();
    var footerPayMenu = document.getElementById("gp-footer-pay-menu");
    if (footerPayMenu) footerPayMenu.disabled = !canSubmit;
    if (scheduleBtn) scheduleBtn.disabled = false;
    updateSmartTestEmailUi("smart_disburse");
    updateSmartTestEmailUi("smart_exchange");

    if (isConfirmedPayableRow(_payContext.row)) {
      applyConfirmedPayPageReadOnlyState(_payContext.row);
    }
  }

  function getCurrentCardPaymentSelection() {
    var card = getActiveCard();
    var fundingMethod = String(_cardFundingState.fundingMethod || "");
    if (!card || !fundingMethod) return null;
    if (
      fundingMethod !== "spend_balance" &&
      parseMoneyInput(_cardFundingState.fundingAmount) <= 0
    )
      return null;
    if (
      getCardAvailableBalanceForPayment(card) < getCurrentPayableAmountNumber()
    )
      return null;
    var origin =
      _origDetailsState && _origDetailsState.account
        ? _origDetailsState.account
        : null;
    var fundingLabels = {
      match_payment: "Match Payment",
      add_funds: "Add Funds",
      spend_balance: "Spend Balance",
    };
    var sendingLabels = {
      on_file: "Card on file with vendor",
      delivery_website: "Delivery Website",
      display_details: "Display card details",
    };
    var deliveryTokens = getSelectedDestinationTokens(
      "pp-card-delivery-contact-tokens",
      "pp-card-delivery-contact-input",
    );
    var deliveryBadgeTexts = getSmartBadgeTexts(deliveryTokens);
    var formattedProjectedBalance = formatMoney(
      getCardProjectedBalance(card),
      card.currency || "USD",
    );
    var formattedFundingAmount = formatMoney(
      fundingMethod === "spend_balance"
        ? 0
        : parseMoneyInput(_cardFundingState.fundingAmount),
      card.currency || "USD",
    );
    var formattedCurrentBalance = formatMoney(
      Number((card && card.currentBalance) || 0),
      card.currency || "USD",
    );
    var isNewCard =
      String(_cardFundingState.cardSource || "") === "new" &&
      !!_cardFundingState.pendingNewCard;
    return {
      methodId: "card",
      methodLabel: "Pay with a Card",
      amount: formatMoney(
        _payContext.row && _payContext.row.amount,
        (_payContext.row && _payContext.row.currency) || "USD",
      ),
      payeeName: String(
        (_payContext.row && _payContext.row.payeeName) || "Payee",
      ).trim(),
      paymentDateIso: getEffectivePaymentDateIso(),
      originName: origin
        ? String(
            origin.displayName ||
              origin.name ||
              origin.bankName ||
              "Origination account",
          ).trim()
        : "Origination account",
      originSub: origin ? "••••" + getAccountLast4(origin) : "--",
      recipientName: isNewCard
        ? String(card.cardName || "Virtual Card").trim() + " •••• ••••"
        : getCardDisplayLabel(card),
      recipientSub: isNewCard
        ? "New card will be created after confirmation"
        : "Expires " + String(card.expDate || "").trim(),
      confirmTitle: isNewCard
        ? "Create and fund new card with " +
          formatMoney(
            _payContext.row && _payContext.row.amount,
            (_payContext.row && _payContext.row.currency) || "USD",
          )
        : "Confirm " +
          formatMoney(
            _payContext.row && _payContext.row.amount,
            (_payContext.row && _payContext.row.currency) || "USD",
          ) +
          " payment",
      cardId: card.id,
      cardName: card.cardName,
      cardBrand: card.brand,
      cardLast4: card.last4,
      cardExpDate: card.expDate,
      cardSource: isNewCard ? "new" : "existing",
      isNewCardCreated: isNewCard,
      cardholderName: getMyCardholderName(),
      cardholderAddress: getMyCardholderAddress(),
      fundingMethod: fundingMethod,
      fundingMethodLabel:
        fundingLabels[isCardFundingMatch() ? "match_payment" : fundingMethod] ||
        "Funding",
      fundingAmount:
        fundingMethod === "spend_balance"
          ? 0
          : parseMoneyInput(_cardFundingState.fundingAmount),
      fundingAmountText: formattedFundingAmount,
      currentBalanceText: formattedCurrentBalance,
      isSpendBalance: fundingMethod === "spend_balance",
      sendingMethod: String(_cardFundingState.sendingMethod || "on_file"),
      sendingMethodLabel:
        sendingLabels[String(_cardFundingState.sendingMethod || "on_file")] ||
        "Card on file with vendor",
      deliveryTokens: deliveryTokens,
      cardDeliveryBadgeTexts: deliveryBadgeTexts,
      projectedBalance: getCardProjectedBalance(card),
      projectedBalanceText: formattedProjectedBalance,
      availableBalance: getCardAvailableBalanceForPayment(card),
    };
  }

  function getResolvedPayablesCardSelection() {
    if (!_payContext.row || inferRowMethodType(_payContext.row) !== "card")
      return null;
    var liveSelection = getCurrentCardPaymentSelection();
    if (liveSelection) return liveSelection;

    var savedState = getSavedPayPageState(_payContext.row) || {};
    var card =
      getActiveCard() ||
      resolveStoredCardForRow(
        _payContext.row,
        savedState.cardId || _cardFundingState.selectedCardId,
      );
    if (!card) return null;

    var currency = String(
      (_payContext.row && _payContext.row.currency) || card.currency || "USD",
    );
    var fundingMethod = String(
      savedState.cardFundingMethod ||
        _cardFundingState.fundingMethod ||
        "add_funds",
    );
    var rawFundingAmount =
      fundingMethod === "spend_balance"
        ? 0
        : parseMoneyInput(
            savedState.cardFundingAmount ||
              _cardFundingState.fundingAmount ||
              formatMoneyInputValue(
                Number((_payContext.row && _payContext.row.amount) || 0),
              ),
          );
    var projectedBalance = Number((card && card.currentBalance) || 0);
    var currentBalanceText = formatMoney(
      Number((card && card.currentBalance) || 0),
      currency,
    );

    return {
      methodId: "card",
      methodLabel: "Pay with a Card",
      amount: formatMoney(_payContext.row && _payContext.row.amount, currency),
      payeeName: String(
        (_payContext.row && _payContext.row.payeeName) || "",
      ).trim(),
      paymentDateIso: String(
        savedState.paymentDateIso ||
          (_payContext.row &&
            (_payContext.row.adDate || _payContext.row.dueDate)) ||
          "",
      ),
      originName:
        _origDetailsState && _origDetailsState.account
          ? String(
              _origDetailsState.account.displayName ||
                _origDetailsState.account.name ||
                _origDetailsState.account.bankName ||
                "Origination account",
            ).trim()
          : "Origination account",
      originSub:
        _origDetailsState && _origDetailsState.account
          ? "••••" + getAccountLast4(_origDetailsState.account)
          : "--",
      recipientName: getCardDisplayLabel(card),
      recipientSub: "Expires " + String(card.expDate || "").trim(),
      confirmTitle:
        "Confirm " +
        formatMoney(_payContext.row && _payContext.row.amount, currency) +
        " payment",
      cardId: String(card.id || ""),
      cardName: String(card.cardName || "Virtual Card").trim(),
      cardBrand: String(
        card.brand || getRowCardBrand(_payContext.row) || "visa",
      ).toLowerCase(),
      cardLast4: String(card.last4 || getRowCardLast4(_payContext.row) || ""),
      cardExpDate: String(card.expDate || "").trim(),
      cardSource: "existing",
      isNewCardCreated: false,
      cardholderName:
        String(card.cardholderName || "").trim() || getMyCardholderName(),
      cardholderAddress:
        String(card.cardholderAddress || "").trim() || getMyCardholderAddress(),
      fundingMethod: fundingMethod,
      fundingMethodLabel:
        fundingMethod === "spend_balance" ? "Spend Balance" : "Add Funds",
      fundingAmount: rawFundingAmount,
      fundingAmountText: formatMoney(rawFundingAmount, currency),
      currentBalanceText: currentBalanceText,
      isSpendBalance: fundingMethod === "spend_balance",
      sendingMethod: String(
        savedState.cardSendingMethod ||
          _cardFundingState.sendingMethod ||
          "on_file",
      ),
      sendingMethodLabel:
        String(
          savedState.cardSendingMethod ||
            _cardFundingState.sendingMethod ||
            "on_file",
        ) === "delivery_website"
          ? "Delivery Website"
          : String(
                savedState.cardSendingMethod ||
                  _cardFundingState.sendingMethod ||
                  "on_file",
              ) === "display_details"
            ? "Display card details"
            : "Card on file with vendor",
      deliveryTokens: Array.isArray(savedState.cardDeliveryTokens)
        ? savedState.cardDeliveryTokens
        : [],
      cardDeliveryBadgeTexts: getSmartBadgeTexts(
        Array.isArray(savedState.cardDeliveryTokens)
          ? savedState.cardDeliveryTokens
          : [],
      ),
      projectedBalance: projectedBalance,
      projectedBalanceText: formatMoney(projectedBalance, currency),
      availableBalance: projectedBalance,
    };
  }

  function getCardConfirmationCopy(selection) {
    if (!selection || String(selection.methodId || "") !== "card") return "";
    var isSpendBalance =
      String(selection.fundingMethod || "") === "spend_balance";
    var isSecure = String(selection.sendingMethod || "") === "delivery_website";
    var isNewCard = isSelectionNewCard(selection);

    if (isSecure) {
      if (isNewCard) {
        return "Review who will receive the secure card-delivery link, the new card, and the payment details before you continue.";
      }
      if (isSpendBalance) {
        return "Review who will receive the secure card-delivery link, the selected card, and the existing balance being used before you continue.";
      }
      return "Review who will receive the secure card-delivery link, the selected card, and the funding details before you continue.";
    }

    if (isNewCard) {
      return "Review the origination account, the new card, and the payment details before you continue.";
    }
    if (isSpendBalance) {
      return "Review the origination account, the selected card balance, and the payment details before you continue.";
    }
    return "Review the origination account, the selected card, and the funding details before you continue.";
  }

  function getCardRevealPrimaryAmountText(selection) {
    if (!selection || String(selection.methodId || "") !== "card") {
      return formatMoney(
        (_payContext.row && _payContext.row.amount) || 0,
        (_payContext.row && _payContext.row.currency) || "USD",
      );
    }
    if (!isSelectionNewCard(selection)) {
      return String(
        selection.currentBalanceText ||
          selection.projectedBalanceText ||
          selection.amount ||
          "--",
      );
    }
    return String(selection.fundingAmountText || selection.amount || "--");
  }

  function getCardRevealHelpText(selection) {
    if (!selection || String(selection.methodId || "") !== "card") {
      return "Use these card details with your vendor like a regular card payment.";
    }
    if (isSelectionNewCard(selection)) {
      return "This new virtual card has been created and funded for the payment amount shown. Use these card details with your vendor like a regular card payment.";
    }
    if (String(selection.fundingMethod || "") === "spend_balance") {
      return "This existing virtual card already has sufficient balance for the pending payment. Use these card details with your vendor like a regular card payment.";
    }
    return "This existing virtual card has been funded for the pending payment. Use these card details with your vendor like a regular card payment.";
  }

  function setPaySelectDisabled(selectEl, disabled) {
    if (!selectEl) return;
    var button = selectEl.querySelector("button, [data-select-control]");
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

  function applyConfirmedPayPageReadOnlyState(row) {
    var isConfirmed = isConfirmedPayableRow(row);
    var isScheduled = isScheduledPayableRow(row);
    var originationSelect = document.getElementById("pp-orig-bank-select");
    var methodSelect = document.getElementById("pp-pay-method-select");
    var bankRecipientSelect = document.getElementById("gp-bank-account-select");
    var cardSelect = document.getElementById("pp-pay-card-select");
    var cardSearchInput = document.getElementById("pp-pay-card-search-input");
    var cardFundingAmount = document.getElementById("pp-card-funding-amount");
    var bankEditBtn = document.getElementById("gp-edit-bank-btn");
    var checkEditBtn = document.getElementById("gp-edit-check-btn");
    var submitBtn = document.getElementById("gp-submit-btn");
    var headerCancelBtn = document.getElementById("pp-header-cancel-btn");
    var scheduleWrap = document.getElementById("pp-schedule-wrap");
    var simpleScheduleBtn = document.getElementById("pp-schedule-simple-btn");
    var segmentedChip = document.getElementById("pp-schedule-segmented-chip");
    var chipDateBtn = document.getElementById("pp-schedule-chip-date-btn");
    var chipClearBtn = document.getElementById("pp-schedule-chip-clear-btn");
    var chipText = document.getElementById("pp-schedule-chip-text");
    var cardSectionTitle = document.getElementById("pp-card-section-title");
    var cardSectionDescription = document.getElementById(
      "pp-card-section-description",
    );
    var cardSourceRadios = document.getElementById("pp-card-source-radios");
    var hasScheduledDate = isScheduled && !!getScheduledPaymentDateIso(row);
    var isConfirmedCard =
      isConfirmed &&
      getSelectedOptionValueByOptionsId("pp-pay-method-options") === "card";

    setPaySelectDisabled(originationSelect, isConfirmed);
    setPaySelectDisabled(methodSelect, isConfirmed);
    setPaySelectDisabled(bankRecipientSelect, isConfirmed);
    setPaySelectDisabled(cardSelect, isConfirmed);
    setPaySelectDisabled(
      document.getElementById("pp-card-funding-select"),
      isConfirmed,
    );
    if (cardSearchInput) cardSearchInput.disabled = !!isConfirmed;
    if (cardFundingAmount) {
      cardFundingAmount.disabled =
        !!isConfirmed ||
        String(_cardFundingState.fundingMethod || "") === "spend_balance" ||
        isCardFundingMatch();
      cardFundingAmount.classList.toggle(
        "cursor-not-allowed",
        !!isConfirmed ||
          String(_cardFundingState.fundingMethod || "") === "spend_balance",
      );
      cardFundingAmount.classList.toggle(
        "bg-gray-50",
        !!isConfirmed ||
          String(_cardFundingState.fundingMethod || "") === "spend_balance",
      );
      cardFundingAmount.classList.toggle(
        "text-gray-500",
        !!isConfirmed ||
          String(_cardFundingState.fundingMethod || "") === "spend_balance",
      );
      cardFundingAmount.classList.toggle(
        "outline-gray-200",
        !!isConfirmed ||
          String(_cardFundingState.fundingMethod || "") === "spend_balance",
      );
    }
    document
      .querySelectorAll('input[name="pp-card-sending-method"]')
      .forEach(function (input) {
        input.disabled = !!isConfirmed;
        input.classList.toggle("cursor-not-allowed", !!isConfirmed);
      });
    document
      .querySelectorAll('input[name="pp-card-source"]')
      .forEach(function (input) {
        input.disabled = !!isConfirmed;
        input.classList.toggle("cursor-not-allowed", !!isConfirmed);
      });
    document
      .querySelectorAll('input[name="pp-card-funding-method"]')
      .forEach(function (input) {
        var shouldDisable =
          !!isConfirmed || input.getAttribute("data-base-disabled") === "true";
        input.disabled = shouldDisable;
        input.classList.toggle("cursor-not-allowed", shouldDisable);
      });
    if (bankEditBtn) {
      bankEditBtn.classList.toggle("hidden", isConfirmed);
      bankEditBtn.style.display = isConfirmed ? "none" : "";
    }
    if (checkEditBtn) {
      checkEditBtn.classList.toggle("hidden", isConfirmed);
      checkEditBtn.style.display = isConfirmed ? "none" : "";
    }

    // style.display too: the buttons' own inline-flex beats the hidden class, so a
    // Paid / In Progress payable still showed a live "Pay: $…" button.
    if (submitBtn) {
      submitBtn.classList.toggle("hidden", isConfirmed);
      submitBtn.style.display = isConfirmed ? "none" : "";
    }
    var submitTip = document.getElementById("gp-submit-tip");
    if (submitTip) submitTip.style.display = isConfirmed ? "none" : "";
    var footerPayGroup = document.getElementById("gp-footer-pay-group");
    if (footerPayGroup) {
      footerPayGroup.classList.toggle("hidden", isConfirmed);
      footerPayGroup.style.display = isConfirmed ? "none" : "";
    }
    if (headerCancelBtn)
      headerCancelBtn.classList.toggle(
        "hidden",
        !(isScheduled || isPendingSmartDisburseRow(row)),
      );

    if (scheduleWrap) {
      if ((isConfirmed && !isScheduled) || (isConfirmed && !hasScheduledDate)) {
        scheduleWrap.classList.add("hidden");
      } else {
        scheduleWrap.classList.remove("hidden");
      }
    }

    if (simpleScheduleBtn) {
      simpleScheduleBtn.disabled = !!isConfirmed;
      if (isConfirmed) {
        simpleScheduleBtn.classList.add("hidden");
        simpleScheduleBtn.style.display = "none";
        simpleScheduleBtn.setAttribute("aria-hidden", "true");
      }
    }

    if (segmentedChip) {
      if (isConfirmed && !hasScheduledDate) {
        segmentedChip.classList.remove("inline-flex");
        segmentedChip.classList.add("hidden");
        segmentedChip.style.display = "none";
        segmentedChip.setAttribute("aria-hidden", "true");
      }
    }

    if (chipDateBtn) {
      chipDateBtn.disabled = !!isConfirmed;
      chipDateBtn.classList.toggle("pointer-events-none", isConfirmed);
      chipDateBtn.classList.toggle("cursor-not-allowed", isConfirmed);
      chipDateBtn.classList.toggle("text-blue-600", !isConfirmed);
      chipDateBtn.classList.toggle("dark:text-blue-400", !isConfirmed);
      chipDateBtn.classList.toggle("text-gray-700", isConfirmed);
      chipDateBtn.classList.toggle("dark:text-gray-300", isConfirmed);
    }
    if (chipText) {
      chipText.classList.toggle("text-blue-600", !isConfirmed);
      chipText.classList.toggle("dark:text-blue-400", !isConfirmed);
      chipText.classList.toggle("text-gray-700", isConfirmed);
      chipText.classList.toggle("dark:text-gray-300", isConfirmed);
    }
    if (chipClearBtn) {
      chipClearBtn.disabled = !!isConfirmed;
      chipClearBtn.classList.toggle("pointer-events-none", isConfirmed);
      chipClearBtn.classList.toggle("cursor-not-allowed", isConfirmed);
      chipClearBtn.classList.toggle("hidden", isConfirmed);
    }
    if (cardSectionTitle)
      cardSectionTitle.textContent = isConfirmedCard
        ? "My Cards"
        : "Select a card to pay with";
    if (cardSectionDescription) {
      cardSectionDescription.textContent = isConfirmedCard
        ? "This payment was completed with the card below."
        : "Simply load your card with the amount of the invoice, and send the card to your customer for a hassle-free checkout experience.";
    }
    if (cardSourceRadios)
      cardSourceRadios.classList.toggle("hidden", isConfirmedCard);
    syncPaidCardRevealSection();
  }

  function movePayableBackToReady(row) {
    if (!row || row.id == null) return null;
    var wasPendingSmartDisburse = isPendingSmartDisburseRow(row);
    if (wasPendingSmartDisburse) reversePendingSmartDisburseFunds(row);
    var updated = cloneJson(row) || {};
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
          : String((updated && updated.billNumber) || "This payable") +
            " is ready for payment initiation.",
      },
    ];
    persistPayableOverride(updated);
    return updated;
  }

  function getPaymentMethodLabel(methodId) {
    var labels = {
      ach: "Send to a Bank Account",
      wire: "Wire",
      card: "Pay with a Card",
      check: "Check",
      smart_disburse: "SMART Disburse",
      smart_exchange: "SMART Exchange",
    };
    return labels[String(methodId || "")] || "Payment Method";
  }

  function ensureMethodItemPresent(methodItems, methodId) {
    var id = String(methodId || "")
      .trim()
      .toLowerCase();
    if (!id) return methodItems;
    var items = Array.isArray(methodItems) ? methodItems.slice() : [];
    for (var i = 0; i < items.length; i += 1) {
      if (String((items[i] && items[i].id) || "") === id) return items;
    }

    var fallbackMap = {
      smart_disburse: {
        id: "smart_disburse",
        label: "SMART Disburse",
        subtitle: "Send a disbursement choice to payee",
        icon: SD_METHOD_ICON,
        selectedIcon: SD_METHOD_ICON,
      },
      smart_exchange: {
        id: "smart_exchange",
        label: "SMART Exchange",
        subtitle: "Pay inside SMART Exchange",
        icon: SX_METHOD_ICON,
        selectedIcon: SX_METHOD_ICON,
      },
    };

    if (fallbackMap[id]) items.unshift(fallbackMap[id]);
    return items;
  }

  function getEffectivePaymentDateIso() {
    if (_schedulePickerState && _schedulePickerState.confirmedDate) {
      return toIsoDate(_schedulePickerState.confirmedDate);
    }
    return toIsoDate(new Date());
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

  function getCurrentBankRecipientDetails() {
    var methodId = getSelectedOptionValueByOptionsId("pp-pay-method-options");
    if (methodId !== "ach" && methodId !== "wire") return null;
    if (!getSelectedOptionValueByOptionsId("gp-bank-account-select"))
      return null;
    var bankSelected = document.querySelector(
      "#gp-bank-account-select el-selectedcontent",
    );
    var origin =
      _origDetailsState && _origDetailsState.account
        ? _origDetailsState.account
        : null;
    var originName = origin
      ? String(
          origin.displayName || origin.name || origin.bankName || "My account",
        ).trim()
      : "My account";
    var originSub = origin ? "••••" + getAccountLast4(origin) : "--";
    var recipientName =
      String(
        (document.getElementById("gp-pmc-bank-name-val") || {}).textContent ||
          "",
      ).trim() || "--";
    var recipientAccount =
      String(
        (document.getElementById("gp-pmc-bank-acct") || {}).textContent || "",
      ).trim() || "--";
    var recipientRouting =
      String(
        (document.getElementById("gp-pmc-bank-routing") || {}).textContent ||
          "",
      ).trim() || "--";
    var recipientAddress =
      String(
        (document.getElementById("gp-pmc-bank-address") || {}).textContent ||
          "",
      ).trim() || "--";

    return {
      methodId: methodId,
      methodLabel: getPaymentMethodLabel(methodId),
      amount: formatMoney(
        _payContext.row && _payContext.row.amount,
        (_payContext.row && _payContext.row.currency) || "USD",
      ),
      payeeName: String(
        (_payContext.row && _payContext.row.payeeName) ||
          recipientName ||
          "Payee",
      ).trim(),
      paymentDateIso: getEffectivePaymentDateIso(),
      originName: originName,
      originSub: originSub,
      recipientName: recipientName,
      recipientAccount: recipientAccount,
      recipientRouting: recipientRouting,
      recipientAddress: recipientAddress,
      recipientBankLabel: bankSelected
        ? String(bankSelected.textContent || "").trim()
        : "--",
    };
  }

  function getCurrentCheckRecipientDetails() {
    var methodId = getSelectedOptionValueByOptionsId("pp-pay-method-options");
    if (methodId !== "check") return null;
    if (!getSelectedOptionValueByOptionsId("gp-check-address-select"))
      return null;
    var origin =
      _origDetailsState && _origDetailsState.account
        ? _origDetailsState.account
        : null;
    var originName = origin
      ? String(
          origin.displayName || origin.name || origin.bankName || "My account",
        ).trim()
      : "My account";
    var originSub = origin ? "••••" + getAccountLast4(origin) : "--";
    var recipientName =
      String(
        (document.getElementById("gp-pmc-check-name") || {}).textContent || "",
      ).trim() ||
      String((_payContext.row && _payContext.row.payeeName) || "Payee");
    var recipientAddress =
      String(
        (document.getElementById("gp-pmc-check-address") || {}).textContent ||
          "",
      ).trim() || "--";
    var attentionTo =
      String(
        (document.getElementById("gp-pmc-check-attention") || {}).value ||
          (document.getElementById("gp-pmc-check-attention-mobile") || {})
            .value ||
          recipientName,
      ).trim() || "--";
    var printDate =
      String(
        (document.getElementById("gp-pmc-check-print-date") || {}).value ||
          (document.getElementById("gp-pmc-check-print-date-mobile") || {})
            .value ||
          formatDate(getEffectivePaymentDateIso()),
      ).trim() || "--";
    var memo =
      String(
        (document.getElementById("gp-pmc-check-memo") || {}).value ||
          (document.getElementById("gp-pmc-check-memo-mobile") || {}).value ||
          "",
      ).trim() || "--";
    var amount = formatMoney(
      _payContext.row && _payContext.row.amount,
      (_payContext.row && _payContext.row.currency) || "USD",
    );
    var billNumber = String(
      (_payContext.row && _payContext.row.billNumber) || "",
    ).trim();

    return {
      methodId: methodId,
      methodLabel: getPaymentMethodLabel(methodId),
      amount: amount,
      payeeName: recipientName,
      paymentDateIso: getEffectivePaymentDateIso(),
      originName: originName,
      originSub: originSub,
      recipientName: recipientName,
      recipientAddress: recipientAddress,
      checkNumber: billNumber ? "#" + billNumber : "--",
      checkCompany: recipientName,
      checkAddress: recipientAddress,
      checkAttentionTo: attentionTo,
      checkAmount: amount,
      checkPrintDate: printDate,
      checkMemo: memo,
    };
  }

  function getSelectedDestinationTokens(tokensId, inputId) {
    var tokens = [];
    var host = document.getElementById(tokensId);
    var input = document.getElementById(inputId);
    var fallbackLabel = String(
      (_payContext.row && _payContext.row.payeeName) || "Payee",
    ).trim();

    if (host) {
      host.querySelectorAll("[data-token-value]").forEach(function (el) {
        var value = String(el.getAttribute("data-token-value") || "").trim();
        if (!value) return;
        tokens.push({
          label:
            String(el.getAttribute("data-token-label") || "").trim() ||
            fallbackLabel,
          value: value,
          type:
            String(el.getAttribute("data-token-type") || "").trim() || "custom",
        });
      });
    }

    if (input) {
      var pendingValue = String(input.value || "").trim();
      if (pendingValue) {
        tokens.push({
          label: fallbackLabel,
          value: pendingValue,
          type: pendingValue.indexOf("@") !== -1 ? "email" : "custom",
        });
      }
    }

    return tokens;
  }

  function getGroupedRecipientContacts(tokens) {
    var groups = [];
    (Array.isArray(tokens) ? tokens : []).forEach(function (token) {
      var name = String((token && token.label) || "").trim() || "Payee";
      var value = String((token && token.value) || "").trim();
      if (!value) return;
      var existing = null;
      for (var i = 0; i < groups.length; i++) {
        if (groups[i].name.toLowerCase() === name.toLowerCase()) {
          existing = groups[i];
          break;
        }
      }
      if (!existing) {
        existing = { name: name, values: [] };
        groups.push(existing);
      }
      if (existing.values.indexOf(value) === -1) existing.values.push(value);
    });
    return groups.map(function (group) {
      return {
        name: group.name,
        sub: group.values.join(" · "),
      };
    });
  }

  function getSmartBadgeTexts(tokens) {
    return (Array.isArray(tokens) ? tokens : [])
      .map(function (token) {
        var label = String((token && token.label) || "").trim();
        var value = String((token && token.value) || "").trim();
        if (label && value && label !== value) return label + " · " + value;
        return value || label;
      })
      .filter(Boolean);
  }

  function normalizeServiceBaseUrl(value) {
    return String(value || "")
      .trim()
      .replace(/\/+$/, "");
  }

  function getStoredTokenServiceConfig() {
    try {
      var raw = window.localStorage.getItem(TOKEN_SERVICE_CONFIG_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (err) {
      return {};
    }
  }

  function getTokenServiceConfig() {
    if (!_tokenServiceConfigPromise) {
      _tokenServiceConfigPromise = loadJsonWithFallbacks(
        PUBLIC_RUNTIME_CONFIG_PATHS,
      )
        .catch(function () {
          return {};
        })
        .then(function (runtimeConfig) {
          var storedConfig = getStoredTokenServiceConfig();
          var runtimeBaseUrl = normalizeServiceBaseUrl(
            runtimeConfig && runtimeConfig.tokenServiceBaseUrl,
          );
          var storedBaseUrl = normalizeServiceBaseUrl(
            storedConfig && storedConfig.tokenServiceBaseUrl,
          );
          var storedIsLocalhost =
            /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(storedBaseUrl);
          _allowedTestEmails = (
            Array.isArray(runtimeConfig && runtimeConfig.allowedTestEmails)
              ? runtimeConfig.allowedTestEmails
              : []
          )
            .map(function (email) {
              return String(email || "")
                .trim()
                .toLowerCase();
            })
            .filter(Boolean);
          return {
            tokenServiceBaseUrl: normalizeServiceBaseUrl(
              runtimeBaseUrl || (storedIsLocalhost ? "" : storedBaseUrl) || "",
            ),
            allowedTestEmails: _allowedTestEmails,
          };
        });
    }
    return _tokenServiceConfigPromise;
  }

  function isValidEmailAddress(value) {
    var email = String(value || "").trim();
    if (!email) return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  function getSmartTestEmailUi(methodId) {
    if (methodId !== "smart_exchange") return null;
    return {
      buttonId: "pp-smart-exchange-send-test-email-btn",
      helpId: "pp-smart-exchange-send-test-email-help",
      resultId: "pp-smart-exchange-send-test-email-result",
      noteId: "",
      flow: "sx",
      label: "SMART Exchange",
    };
  }

  function getSmartTestEmailDestination(methodId) {
    var isDisburse = methodId === "smart_disburse";
    var isExchange = methodId === "smart_exchange";
    if (!isDisburse && !isExchange) return null;
    var input = document.getElementById(
      isDisburse
        ? "pp-smart-disburse-contact-input"
        : "pp-smart-exchange-contact-input",
    );
    var pendingValue = String((input && input.value) || "").trim();
    var pendingNormalized = pendingValue.toLowerCase();
    if (
      isValidEmailAddress(pendingValue) &&
      _allowedTestEmails.indexOf(pendingNormalized) !== -1
    ) {
      return {
        email: pendingValue,
        label: String(
          (_payContext.row && _payContext.row.payeeName) || "Payee",
        ).trim(),
      };
    }
    var tokens = getSelectedDestinationTokens(
      isDisburse
        ? "pp-smart-disburse-contact-tokens"
        : "pp-smart-exchange-contact-tokens",
      isDisburse
        ? "pp-smart-disburse-contact-input"
        : "pp-smart-exchange-contact-input",
    );
    for (var i = 0; i < tokens.length; i += 1) {
      var token = tokens[i];
      var value = String((token && token.value) || "").trim();
      if (
        !isValidEmailAddress(value) ||
        _allowedTestEmails.indexOf(value.toLowerCase()) === -1
      )
        continue;
      return {
        email: value,
        label: String(
          (token && token.label) ||
            (_payContext.row && _payContext.row.payeeName) ||
            "Payee",
        ).trim(),
      };
    }
    return null;
  }

  function getSmartAllowedEmailDestinations(methodId) {
    var isDisburse = methodId === "smart_disburse";
    var isExchange = methodId === "smart_exchange";
    if (!isDisburse && !isExchange) return [];
    var seen = {};
    var allowed = [];
    var input = document.getElementById(
      isDisburse
        ? "pp-smart-disburse-contact-input"
        : "pp-smart-exchange-contact-input",
    );
    var pendingValue = String((input && input.value) || "")
      .trim()
      .toLowerCase();
    if (
      isValidEmailAddress(pendingValue) &&
      _allowedTestEmails.indexOf(pendingValue) !== -1
    ) {
      seen[pendingValue] = true;
      allowed.push(pendingValue);
    }
    var tokens = getSelectedDestinationTokens(
      isDisburse
        ? "pp-smart-disburse-contact-tokens"
        : "pp-smart-exchange-contact-tokens",
      isDisburse
        ? "pp-smart-disburse-contact-input"
        : "pp-smart-exchange-contact-input",
    );
    tokens.forEach(function (token) {
      var value = String((token && token.value) || "")
        .trim()
        .toLowerCase();
      if (
        !isValidEmailAddress(value) ||
        _allowedTestEmails.indexOf(value) === -1 ||
        seen[value]
      )
        return;
      seen[value] = true;
      allowed.push(value);
    });
    return allowed;
  }

  function getSmartEmailDestinations(methodId) {
    var isDisburse = methodId === "smart_disburse";
    var isExchange = methodId === "smart_exchange";
    if (!isDisburse && !isExchange) return [];
    var seen = {};
    var destinations = [];
    var input = document.getElementById(
      isDisburse
        ? "pp-smart-disburse-contact-input"
        : "pp-smart-exchange-contact-input",
    );
    var pendingValue = String((input && input.value) || "").trim();
    if (isValidEmailAddress(pendingValue)) {
      seen[pendingValue.toLowerCase()] = true;
      destinations.push({
        email: pendingValue,
        label: String(
          (_payContext.row && _payContext.row.payeeName) || "Payee",
        ).trim(),
      });
    }
    var tokens = getSelectedDestinationTokens(
      isDisburse
        ? "pp-smart-disburse-contact-tokens"
        : "pp-smart-exchange-contact-tokens",
      isDisburse
        ? "pp-smart-disburse-contact-input"
        : "pp-smart-exchange-contact-input",
    );
    tokens.forEach(function (token) {
      var value = String((token && token.value) || "").trim();
      var normalizedValue = value.toLowerCase();
      if (!isValidEmailAddress(value) || seen[normalizedValue]) return;
      seen[normalizedValue] = true;
      destinations.push({
        email: value,
        label: String(
          (token && token.label) ||
            (_payContext.row && _payContext.row.payeeName) ||
            "Payee",
        ).trim(),
      });
    });
    return destinations;
  }

  function getTokenTestPageUrl() {
    return (
      window.location.origin + "/test-sx/src/pages/tools/sd-sx-token-test.html"
    );
  }

  function setSmartTestEmailResult(methodId, type, lines) {
    var config = getSmartTestEmailUi(methodId);
    if (!config) return;
    var resultEl = document.getElementById(config.resultId);
    if (!resultEl) return;
    var palette = {
      success:
        "border-green-200 bg-green-50 text-green-800 dark:border-green-500/30 dark:bg-green-500/10 dark:text-green-200",
      error:
        "border-red-200 bg-red-50 text-red-800 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200",
      info: "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200",
    };
    resultEl.className =
      "mt-3 rounded-md border px-3 py-2 text-sm " +
      (palette[type] || palette.info);
    resultEl.innerHTML = (Array.isArray(lines) ? lines : [String(lines || "")])
      .filter(Boolean)
      .map(function (line) {
        return "<p>" + String(line) + "</p>";
      })
      .join("");
    resultEl.classList.remove("hidden");
  }

  function updateSmartTestEmailUi(methodId) {
    var config = getSmartTestEmailUi(methodId);
    if (!config) return;
    var button = document.getElementById(config.buttonId);
    var help = document.getElementById(config.helpId);
    var row =
      methodId === "smart_disburse"
        ? document.getElementById("pp-smart-disburse-send-test-email-row")
        : null;
    var note = document.getElementById(config.noteId);
    var noteText =
      methodId === "smart_disburse"
        ? document.getElementById("pp-smart-disburse-test-mode-note-text")
        : null;
    var inputWrap =
      methodId === "smart_disburse"
        ? document.getElementById("pp-smart-disburse-contact-input-wrap")
        : null;
    var input =
      methodId === "smart_disburse"
        ? document.getElementById("pp-smart-disburse-contact-input")
        : null;
    var state = _smartTestEmailState[methodId] || { sending: false };
    var selectedMethod = getSelectedOptionValueByOptionsId(
      "pp-pay-method-options",
    );
    var destination = getSmartTestEmailDestination(methodId);
    var isConfirmed = isConfirmedPayableRow(_payContext.row);
    var isActive = selectedMethod === methodId;
    var allowedEmails = getSmartAllowedEmailDestinations(methodId);
    var isAllowed = allowedEmails.length > 0;
    var hasDestination = !!destination;
    var showTestUi = isActive && isAllowed && !isConfirmed;
    if (row) {
      row.classList.toggle("hidden", !showTestUi);
      row.classList.toggle("flex", showTestUi);
    }
    if (button) {
      button.disabled =
        !isActive || !isAllowed || isConfirmed || !!state.sending;
      button.textContent = state.sending ? "Sending..." : "Send test email";
    }
    if (help) {
      help.classList.toggle("hidden", showTestUi);
      if (isConfirmed) {
        help.textContent =
          "Test email sending is available before the payment is confirmed.";
      } else if (state.sending) {
        help.textContent = "Sending test email request...";
      } else if (isAllowed) {
        help.textContent =
          allowedEmails.length > 1
            ? "Test email will be sent only to the allowlisted blue email chips."
            : "Test email will be sent only to the allowlisted blue email chip.";
      } else if (hasDestination) {
        help.textContent =
          "Test emails can be sent only to allowlisted email addresses.";
      } else {
        help.textContent =
          "Enter an allowlisted email destination to send a test token.";
      }
    }
    if (note) {
      note.classList.toggle("hidden", !(isActive && isAllowed && !isConfirmed));
    }
    if (noteText) {
      noteText.textContent =
        allowedEmails.length > 1
          ? "Test only: token will be sent to those blue email chips."
          : "Test only: token will be sent to that blue email chip.";
    }
    if (inputWrap) {
      inputWrap.classList.toggle(
        "bg-blue-50",
        isActive && isAllowed && !isConfirmed,
      );
      inputWrap.classList.toggle(
        "outline-blue-300",
        isActive && isAllowed && !isConfirmed,
      );
    }
    if (input) {
      input.classList.toggle(
        "text-blue-700",
        isActive && isAllowed && !isConfirmed,
      );
      input.classList.toggle(
        "placeholder:text-blue-400",
        isActive && isAllowed && !isConfirmed,
      );
    }
  }

  function buildSmartTestEmailPayload(methodId, destination, options) {
    options = options || {};
    var row = _payContext && _payContext.row ? _payContext.row : null;
    var payeeProfile =
      _payContext && _payContext.payeeProfile ? _payContext.payeeProfile : null;
    var amountValue = Number((row && row.amount) || 0);
    var currency = String((row && row.currency) || "USD");
    var paymentDate = String((row && (row.adDate || row.dueDate)) || "").trim();
    var normalizedMethods = normalizeMethods(payeeProfile, [], []);
    var methodProfiles =
      methodId === "smart_exchange"
        ? normalizedMethods.smartExchange
        : normalizedMethods.smartDisburse;
    var payeeContacts = collectSmartDisburseContacts(methodProfiles);
    var destinationEmail = String((destination && destination.email) || "")
      .trim()
      .toLowerCase();
    var matchedContact = null;
    var fallbackEmailContact = null;
    var fallbackAnyContact = null;
    payeeContacts.forEach(function (contact) {
      if (!contact) return;
      var value = String(contact.value || contact.destination || "")
        .trim()
        .toLowerCase();
      var type = String(contact.type || "")
        .trim()
        .toLowerCase();
      if (!fallbackAnyContact) fallbackAnyContact = contact;
      if (type === "email" && !fallbackEmailContact)
        fallbackEmailContact = contact;
      if (destinationEmail && value && value === destinationEmail)
        matchedContact = contact;
    });
    var recipientContact =
      matchedContact || fallbackEmailContact || fallbackAnyContact || null;
    return Promise.resolve(
      typeof window.getMyCompanyProfile === "function"
        ? window.getMyCompanyProfile().catch(function () {
            return null;
          })
        : null,
    ).then(function (companyProfile) {
      var senderName = String(
        (companyProfile &&
          (companyProfile.legalName || companyProfile.dbaName)) ||
          "SMART Hub",
      ).trim();
      var supportEmail = String(
        (companyProfile && companyProfile.businessEmail) ||
          (companyProfile &&
            companyProfile.contact &&
            companyProfile.contact.email) ||
          "",
      ).trim();
      var supportPhone = String(
        (companyProfile && companyProfile.businessPhone) ||
          (companyProfile &&
            companyProfile.contact &&
            companyProfile.contact.phone) ||
          "",
      ).trim();
      return {
        flow: methodId === "smart_exchange" ? "sx" : "sd",
        email: destination.email,
        recipientName: String(
          (recipientContact && recipientContact.label) ||
            (Array.isArray(methodProfiles) &&
              methodProfiles[0] &&
              methodProfiles[0].contactPerson) ||
            destination.label,
        ).trim(),
        sandbox: options.sandbox === true,
        verifyBaseUrl: String(options.verifyBaseUrl || getTokenTestPageUrl()),
        senderName: senderName,
        supportEmail: supportEmail,
        supportPhone: supportPhone,
        paymentAmount: amountValue,
        paymentAmountFormatted: formatMoney(amountValue, currency),
        paymentCurrency: currency,
        paymentDate: paymentDate,
        paymentDateFormatted: paymentDate ? formatDate(paymentDate) : "",
        paymentReference: String((row && row.billNumber) || "").trim(),
        payableId: String((row && (row.id || row.billNumber)) || "").trim(),
        payeeId: String(
          (payeeProfile && payeeProfile.id) || (row && row.payeeId) || "",
        ).trim(),
        payeeName: String(
          (payeeProfile && payeeProfile.name) ||
            (row && row.payeeName) ||
            destination.label ||
            "Payee",
        ).trim(),
        paymentTypeLabel:
          methodId === "smart_exchange" ? "SMART Exchange" : "SMART Disburse",
      };
    });
  }

  function postSmartTokenEmailRequest(methodId, destination, options) {
    return Promise.all([
      getTokenServiceConfig(),
      buildSmartTestEmailPayload(methodId, destination, options),
    ])
      .then(function (results) {
        var serviceConfig = results[0];
        var emailPayload = results[1];
        var baseUrl = normalizeServiceBaseUrl(
          serviceConfig && serviceConfig.tokenServiceBaseUrl,
        );
        if (!baseUrl)
          throw new Error(
            "Token service is not configured for this environment.",
          );
        return fetch(baseUrl + "/send-test-token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(emailPayload),
        });
      })
      .then(function (response) {
        return response
          .json()
          .catch(function () {
            return {};
          })
          .then(function (payload) {
            if (!response.ok || payload.ok === false) {
              throw new Error(
                payload.error || "Request failed with " + response.status,
              );
            }
            return payload;
          });
      });
  }

  function sendSmartDisbursePaymentEmails() {
    var destinations = getSmartEmailDestinations("smart_disburse");
    if (!destinations.length) {
      return Promise.reject(
        new Error(
          "Add at least one valid email destination for SMART Disburse before paying.",
        ),
      );
    }
    return Promise.all(
      destinations.map(function (destination) {
        return postSmartTokenEmailRequest("smart_disburse", destination, {
          sandbox: false,
          verifyBaseUrl: getTokenTestPageUrl(),
        }).then(function (payload) {
          return String(
            (payload && payload.email) || destination.email || "",
          ).trim();
        });
      }),
    ).then(function (emails) {
      return emails.filter(Boolean);
    });
  }

  function bindSmartTestEmailButton(methodId) {
    var config = getSmartTestEmailUi(methodId);
    if (!config) return;
    var button = document.getElementById(config.buttonId);
    if (!button) return;
    button.onclick = function () {
      var destination = getSmartTestEmailDestination(methodId);
      if (!destination) {
        setSmartTestEmailResult(
          methodId,
          "error",
          "Enter one valid email destination before sending a test email.",
        );
        updateSmartTestEmailUi(methodId);
        return;
      }

      _smartTestEmailState[methodId].sending = true;
      updateSmartTestEmailUi(methodId);

      postSmartTokenEmailRequest(methodId, destination, {
        sandbox: true,
        verifyBaseUrl: getTokenTestPageUrl(),
      })
        .then(function (payload) {
          var lines = [
            config.label + " test email request accepted.",
            "Recipient: " + escapeHtml(payload.email || destination.email),
          ];
          if (
            payload.delivery === "preview_only" ||
            payload.mode === "sandbox"
          ) {
            lines.push(
              "Live email sending is not enabled for this environment yet. A preview link was generated instead.",
            );
          } else {
            lines.push("Test email sent successfully.");
          }
          if (payload.previewUrl) {
            lines.push(
              'Preview link: <a class="font-medium underline" href="' +
                escapeHtml(payload.previewUrl) +
                '" target="_blank" rel="noreferrer">Open verification page</a>',
            );
          }
          setSmartTestEmailResult(methodId, "success", lines);
          if (typeof window.showGlobalTopToast === "function") {
            window.showGlobalTopToast(
              payload.delivery === "preview_only" || payload.mode === "sandbox"
                ? config.label +
                    " preview link generated for " +
                    (payload.email || destination.email)
                : config.label +
                    " test email sent to " +
                    (payload.email || destination.email),
            );
          }
        })
        .catch(function (error) {
          var message =
            error && error.message
              ? error.message
              : "Failed to send test email.";
          if (message === "Failed to fetch") {
            message =
              "Could not reach the token service. Refresh the page and try again.";
          }
          setSmartTestEmailResult(methodId, "error", message);
          if (typeof window.showGlobalTopToast === "function") {
            window.showGlobalTopToast(
              "Failed to send " + config.label + " test email",
            );
          }
        })
        .finally(function () {
          _smartTestEmailState[methodId].sending = false;
          updateSmartTestEmailUi(methodId);
        });
    };
  }

  function getCurrentSmartRecipientDetails(methodId) {
    var isDisburse = methodId === "smart_disburse";
    var isExchange = methodId === "smart_exchange";
    if (!isDisburse && !isExchange) return null;

    var tokens = getSelectedDestinationTokens(
      isDisburse
        ? "pp-smart-disburse-contact-tokens"
        : "pp-smart-exchange-contact-tokens",
      isDisburse
        ? "pp-smart-disburse-contact-input"
        : "pp-smart-exchange-contact-input",
    );
    if (!tokens.length) return null;

    var groups = getGroupedRecipientContacts(tokens);
    if (!groups.length) return null;

    var origin =
      _origDetailsState && _origDetailsState.account
        ? _origDetailsState.account
        : null;
    var balanceAccount = isDisburse ? getSmartDisburseBalanceAccount() : null;
    var originName = origin
      ? String(
          origin.displayName || origin.name || origin.bankName || "My account",
        ).trim()
      : "My account";
    var originSub = origin ? "••••" + getAccountLast4(origin) : "--";
    var amount = formatMoney(
      _payContext.row && _payContext.row.amount,
      (_payContext.row && _payContext.row.currency) || "USD",
    );

    return {
      methodId: methodId,
      methodLabel: getPaymentMethodLabel(methodId),
      amount: amount,
      payeeName: String(
        (_payContext.row && _payContext.row.payeeName) ||
          groups[0].name ||
          "Payee",
      ).trim(),
      paymentDateIso: getEffectivePaymentDateIso(),
      originName: originName,
      originSub: originSub,
      recipientName: isDisburse
        ? String(
            (balanceAccount &&
              (balanceAccount.displayName ||
                balanceAccount.bankName ||
                balanceAccount.name)) ||
              "Balance Account",
          ).trim()
        : groups[0].name,
      recipientSub: isDisburse
        ? String(
            (balanceAccount &&
              (balanceAccount.maskedRouting ||
                getMaskedValue(balanceAccount.routingNumber, 4))) ||
              "--",
          ).trim()
        : groups[0].sub,
      recipientSecondaryName: isDisburse ? "" : groups[1] ? groups[1].name : "",
      recipientSecondarySub: isDisburse ? "" : groups[1] ? groups[1].sub : "",
      confirmTitle: isDisburse
        ? "Confirm " + amount + " payment"
        : "Send payment link for " + amount,
      smartBadgeTexts: getSmartBadgeTexts(tokens),
    };
  }

  function getCurrentPaymentConfirmSelection() {
    var methodId = getSelectedOptionValueByOptionsId("pp-pay-method-options");
    var selection = null;
    if (methodId === "card") selection = getCurrentCardPaymentSelection();
    else if (methodId === "ach" || methodId === "wire")
      selection = getCurrentBankRecipientDetails();
    else if (methodId === "check")
      selection = getCurrentCheckRecipientDetails();
    else if (methodId === "smart_disburse" || methodId === "smart_exchange")
      selection = getCurrentSmartRecipientDetails(methodId);
    if (!selection) return null;

    selection.originationAccountId =
      _origDetailsState && _origDetailsState.account
        ? String(_origDetailsState.account.id || "")
        : "";
    selection.originationAvailableAmount =
      _origDetailsState && _origDetailsState.account
        ? getOriginationAvailableAmount(_origDetailsState.account)
        : 0;
    selection.originationAvailableAmountText =
      _origDetailsState && _origDetailsState.account
        ? formatOriginationAvailableAmount(_origDetailsState.account)
        : "--";
    return selection;
  }

  function buildFallbackPaidPayPageState(row, normalized, accounts) {
    if (!row || row.status !== "paid") return null;

    var methodId = inferRowMethodType(row);
    var availableMethods = [];
    if (
      normalized &&
      normalized.smartDisburse &&
      normalized.smartDisburse.length
    )
      availableMethods.push("smart_disburse");
    if (
      normalized &&
      normalized.smartExchange &&
      normalized.smartExchange.length
    )
      availableMethods.push("smart_exchange");
    if (normalized && normalized.ach && normalized.ach.length)
      availableMethods.push("ach");
    if (normalized && normalized.wire && normalized.wire.length)
      availableMethods.push("wire");
    if (normalized && normalized.card && normalized.card.length)
      availableMethods.push("card");
    if (normalized && normalized.check && normalized.check.length)
      availableMethods.push("check");
    if (!methodId || availableMethods.indexOf(methodId) === -1) {
      methodId = availableMethods.length
        ? availableMethods[getRowSeed(row) % availableMethods.length]
        : "";
    }
    if (!methodId) return null;

    var paymentDateIso = String((row && (row.adDate || row.dueDate)) || "");
    var state = Object.assign(
      {
        paymentDateIso: "",
        originationAccountId: "",
        originationExpanded: false,
        originationRevealed: false,
        methodId: methodId,
        bankAccountId: "",
        cardId: "",
        checkAddressId: "",
        checkAttention: String((row && row.payeeName) || "").trim(),
        checkPrintDate: paymentDateIso ? formatDate(paymentDateIso) : "",
        checkMemo:
          row && row.billNumber
            ? "Bill # " + String(row.billNumber).trim()
            : "",
        smartTokens: [],
        cardFundingMethod: "",
        cardFundingAmount: "",
        cardSendingMethod: "",
        cardDeliveryTokens: [],
      },
      buildFallbackOriginationState(row, accounts) || {},
    );

    if (methodId === "ach" || methodId === "wire") {
      var bankEntry = getDeterministicListItem(
        methodId === "wire" ? normalized.wire : normalized.ach,
        row,
        13,
      );
      if (bankEntry) state.bankAccountId = String(bankEntry.id || "");
    } else if (methodId === "card") {
      var storedCard = resolveStoredCardForRow(row, "");
      var cardEntry =
        storedCard || getDeterministicListItem(normalized.card, row, 19);
      if (cardEntry) state.cardId = String(cardEntry.id || "");
      state.cardFundingMethod = "add_funds";
      state.cardFundingAmount = formatMoneyInputValue(
        Number((row && row.amount) || 0),
      );
      state.cardSendingMethod = "on_file";
    } else if (methodId === "check") {
      var checkEntry = getDeterministicListItem(normalized.check, row, 23);
      if (checkEntry) state.checkAddressId = String(checkEntry.id || "");
    } else if (methodId === "smart_disburse" || methodId === "smart_exchange") {
      var contacts = collectSmartDisburseContacts(
        methodId === "smart_exchange"
          ? normalized.smartExchange
          : normalized.smartDisburse,
      );
      var preferredContacts = getNonMasterAllowlistContacts(contacts);
      if (!preferredContacts.length) preferredContacts = contacts;
      var primary = getDeterministicListItem(preferredContacts, row, 29);
      var secondary = getDeterministicListItem(preferredContacts, row, 31);
      var tokens = [];
      if (primary) {
        tokens.push({
          id: String(primary.id || "saved-primary"),
          label: String(primary.label || row.payeeName || "Payee"),
          value: String(primary.value || primary.destination || ""),
          type: String(primary.type || "").trim() || "custom",
        });
      }
      if (
        secondary &&
        primary &&
        String(secondary.id || "") !== String(primary.id || "")
      ) {
        tokens.push({
          id: String(secondary.id || "saved-secondary"),
          label: String(secondary.label || row.payeeName || "Payee"),
          value: String(secondary.value || secondary.destination || ""),
          type: String(secondary.type || "").trim() || "custom",
        });
      }
      state.smartTokens = tokens.filter(function (token) {
        return token && token.value;
      });
    }

    return state;
  }

  function reconcileSavedPayPageState(row, savedState) {
    if (!savedState || !row) return savedState;
    var rowMethodId = inferRowMethodType(row);
    if (rowMethodId && String(savedState.methodId || "") === rowMethodId) {
      if (rowMethodId === "card" && isConfirmedPayableRow(row)) {
        var nextCardState = Object.assign({}, savedState);
        if (!String(nextCardState.cardId || "").trim()) {
          var resolvedCard = resolveStoredCardForRow(row, nextCardState.cardId);
          if (resolvedCard)
            nextCardState.cardId = String(resolvedCard.id || "");
        }
        if (!String(nextCardState.cardFundingMethod || "").trim())
          nextCardState.cardFundingMethod = "add_funds";
        if (!String(nextCardState.cardFundingAmount || "").trim())
          nextCardState.cardFundingAmount = formatMoneyInputValue(
            Number((row && row.amount) || 0),
          );
        if (!String(nextCardState.cardSendingMethod || "").trim())
          nextCardState.cardSendingMethod = "on_file";
        return nextCardState;
      }
      return savedState;
    }

    var nextState = Object.assign({}, savedState, {
      methodId: rowMethodId,
      bankAccountId: "",
      cardId: "",
      checkAddressId: "",
      smartTokens: [],
      cardFundingMethod: "",
      cardFundingAmount: "",
      cardSendingMethod: "",
      cardDeliveryTokens: [],
    });

    if (rowMethodId !== "check") {
      nextState.checkAttention = "";
      nextState.checkPrintDate = "";
      nextState.checkMemo = "";
    }

    return nextState;
  }

  function buildConfirmedPayPageState(selection) {
    var methodId = String(
      (selection && selection.methodId) ||
        getSelectedOptionValueByOptionsId("pp-pay-method-options") ||
        "",
    );
    var state = {
      paymentDateIso:
        _schedulePickerState &&
        _schedulePickerState.confirmedDate &&
        selection &&
        selection.paymentDateIso
          ? String(selection.paymentDateIso)
          : "",
      originationAccountId:
        _origDetailsState && _origDetailsState.account
          ? String(_origDetailsState.account.id || "")
          : "",
      originationExpanded: !!(_origDetailsState && _origDetailsState.expanded),
      originationRevealed: !!(_origDetailsState && _origDetailsState.revealed),
      methodId: methodId,
      bankAccountId: "",
      cardId: "",
      checkAddressId: "",
      checkAttention: "",
      checkPrintDate: "",
      checkMemo: "",
      smartTokens: [],
      cardFundingMethod: "",
      cardFundingAmount: "",
      cardSendingMethod: "",
      cardDeliveryTokens: [],
    };

    if (methodId === "ach" || methodId === "wire") {
      state.bankAccountId = getSelectedOptionValueByOptionsId(
        "gp-bank-account-select",
      );
    } else if (methodId === "card") {
      state.cardId = String(
        (selection && selection.cardId) ||
          getSelectedOptionValueByOptionsId("pp-pay-card-options") ||
          (_cardFundingState.pendingNewCard &&
            _cardFundingState.pendingNewCard.id) ||
          "",
      );
      state.cardFundingMethod = String(_cardFundingState.fundingMethod || "");
      // Extra flag only for the UI; cardFundingMethod stays "add_funds".
      state.cardFundingMatch = isCardFundingMatch();
      state.cardFundingAmount = String(_cardFundingState.fundingAmount || "");
      state.cardSendingMethod = String(
        _cardFundingState.sendingMethod || "on_file",
      );
      state.cardDeliveryTokens = getSelectedDestinationTokens(
        "pp-card-delivery-contact-tokens",
        "pp-card-delivery-contact-input",
      );
    } else if (methodId === "check") {
      state.checkAddressId = getSelectedOptionValueByOptionsId(
        "gp-check-address-select",
      );
      state.checkAttention = String(
        (document.getElementById("gp-pmc-check-attention") || {}).value || "",
      ).trim();
      state.checkPrintDate = String(
        (document.getElementById("gp-pmc-check-print-date") || {}).value || "",
      ).trim();
      state.checkMemo = String(
        (document.getElementById("gp-pmc-check-memo") || {}).value || "",
      ).trim();
    } else if (methodId === "smart_disburse" || methodId === "smart_exchange") {
      state.smartTokens = getSelectedDestinationTokens(
        methodId === "smart_disburse"
          ? "pp-smart-disburse-contact-tokens"
          : "pp-smart-exchange-contact-tokens",
        methodId === "smart_disburse"
          ? "pp-smart-disburse-contact-input"
          : "pp-smart-exchange-contact-input",
      );
    }

    return state;
  }

  function populatePaymentConfirmModal(selection) {
    if (!selection) return;
    var defaultMethodCheckbox = document.getElementById(
      "pp-confirm-default-method",
    );
    var defaultMethodLabel = document.getElementById(
      "pp-confirm-default-method-label",
    );
    var confirmCopy = document.getElementById("pp-payment-confirm-copy");
    var sendToWrap = document.getElementById("pp-confirm-sendto-wrap");
    var sendToBadges = document.getElementById("pp-confirm-sendto-badges");
    var headerGrid = document.getElementById("pp-confirm-header-grid");
    var originLabel = document.getElementById("pp-confirm-origin-label");
    var originWrap = document.getElementById("pp-confirm-origin-wrap");
    var originCard = document.getElementById("pp-confirm-origin-card");
    var originPlaceholder = document.getElementById(
      "pp-confirm-origin-placeholder",
    );
    var arrowWrap = document.getElementById("pp-confirm-arrow-wrap");
    var arrowIcon = document.getElementById("pp-confirm-arrow-icon");
    var recipientLabel = document.getElementById("pp-confirm-recipient-label");
    var recipientNewCardBadge = document.getElementById(
      "pp-confirm-recipient-new-card-badge",
    );
    var recipientMobileLabel = document.getElementById(
      "pp-confirm-recipient-mobile-label",
    );
    var recipientMobileNewCardBadge = document.getElementById(
      "pp-confirm-recipient-mobile-new-card-badge",
    );
    var smartBadges = document.getElementById("pp-confirm-smart-badges");
    var recipientCardsLabel = document.getElementById(
      "pp-confirm-recipient-cards-label",
    );
    var recipientCards = document.getElementById("pp-confirm-recipient-cards");
    var recipientPrimaryCard = document.getElementById(
      "pp-confirm-recipient-primary-card",
    );
    var recipientNameEl = document.getElementById("pp-confirm-recipient-name");
    var recipientSubEl = document.getElementById("pp-confirm-recipient-sub");
    var dateLabel = document.getElementById("pp-confirm-date-label");
    var dateIcon = document.getElementById("pp-confirm-date-icon");
    var genericDetails = document.getElementById("pp-confirm-generic-details");
    var checkDetails = document.getElementById("pp-confirm-check-details");
    var payeeRow = document.getElementById("pp-confirm-payee-row");
    var methodRow = document.getElementById("pp-confirm-method-row");
    var recipientIcon = document.getElementById("pp-confirm-recipient-icon");
    var recipientSecondaryCard = document.getElementById(
      "pp-confirm-recipient-secondary-card",
    );
    var recipientSecondaryIcon = document.getElementById(
      "pp-confirm-recipient-secondary-icon",
    );
    var amountEl = document.getElementById("pp-confirm-amount");
    var amountInfo = document.getElementById("pp-confirm-amount-info");
    var amountTooltip = document.getElementById("pp-confirm-amount-tooltip");
    var projectedRow = document.getElementById("pp-confirm-projected-row");
    var projectedBalanceEl = document.getElementById(
      "pp-confirm-projected-balance",
    );
    var isScheduled = !!(
      _schedulePickerState && _schedulePickerState.confirmedDate
    );
    var isCheck = selection.methodId === "check";
    var isSmart =
      selection.methodId === "smart_disburse" ||
      selection.methodId === "smart_exchange";
    var isSmartDisburse = selection.methodId === "smart_disburse";
    var isSmartExchange = selection.methodId === "smart_exchange";
    var isCard = selection.methodId === "card";
    var isSpendBalance = isCard && selection.fundingMethod === "spend_balance";
    var isCardSecure = isCard && selection.sendingMethod === "delivery_website";
    var isNewCard = isCard && isSelectionNewCard(selection);
    var buildingIconSvg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 18 18" fill="none"><path fill-rule="evenodd" clip-rule="evenodd" d="M8.7075 1.86718C8.8929 1.77767 9.10901 1.77767 9.29441 1.86718L15.8194 5.01718C16.1552 5.17925 16.2959 5.58279 16.1339 5.9185C15.9827 6.23168 15.6213 6.37521 15.301 6.26151V14.85H15.526C15.8988 14.85 16.201 15.1523 16.201 15.525C16.201 15.8978 15.8988 16.2 15.526 16.2H2.47594C2.10314 16.2 1.80094 15.8978 1.80094 15.525C1.80094 15.1523 2.10314 14.85 2.47594 14.85H2.70094V6.26151C2.38057 6.37521 2.01925 6.23168 1.86806 5.9185C1.70599 5.58279 1.84676 5.17925 2.18248 5.01718L8.7075 1.86718ZM9.90081 5.40005C9.90081 5.89711 9.49786 6.30005 9.0008 6.30005C8.50375 6.30005 8.1008 5.89711 8.1008 5.40005C8.1008 4.90299 8.50375 4.50005 9.0008 4.50005C9.49786 4.50005 9.90081 4.90299 9.90081 5.40005ZM6.7508 8.77505C6.7508 8.40226 6.44859 8.10005 6.07579 8.10005C5.703 8.10005 5.40079 8.40226 5.40079 8.77505V13.725C5.40079 14.0978 5.703 14.4 6.07579 14.4C6.44859 14.4 6.7508 14.0978 6.7508 13.725V8.77505ZM9.6758 8.77505C9.6758 8.40226 9.3736 8.10005 9.0008 8.10005C8.62801 8.10005 8.3258 8.40226 8.3258 8.77505V13.725C8.3258 14.0978 8.62801 14.4 9.0008 14.4C9.3736 14.4 9.6758 14.0978 9.6758 13.725V8.77505ZM12.6008 8.77505C12.6008 8.40226 12.2986 8.10005 11.9258 8.10005C11.553 8.10005 11.2508 8.40226 11.2508 8.77505V13.725C11.2508 14.0978 11.553 14.4 11.9258 14.4C12.2986 14.4 12.6008 14.0978 12.6008 13.725V8.77505Z" fill="#6B7280"/></svg>';
    var contactIconSvg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-5"><path d="M10 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3.465 14.493a1.23 1.23 0 0 0 .41 1.412A9.957 9.957 0 0 0 10 18c2.31 0 4.438-.784 6.131-2.1.43-.333.604-.903.408-1.41a7.002 7.002 0 0 0-13.074.003Z" /></svg>';
    var cardIconSvg = isCard ? getCardBrandIcon(selection.cardBrand) : "";
    if (defaultMethodCheckbox) defaultMethodCheckbox.checked = false;
    if (defaultMethodLabel)
      defaultMethodLabel.textContent =
        "Make this the default payment method for " + selection.payeeName;
    if (confirmCopy)
      confirmCopy.textContent = isSmart
        ? isSmartDisburse
          ? "Review who will receive the SMART Disburse payment email before you continue."
          : "Review who will receive the payment link before you continue."
        : isCard
          ? getCardConfirmationCopy(selection)
          : "Review your account and recipient details before you continue.";
    if (headerGrid) {
      headerGrid.classList.toggle("hidden", false);
      headerGrid.classList.toggle("sm:grid", !isSmartExchange);
      headerGrid.classList.toggle("grid-cols-1", isSmartExchange);
      headerGrid.classList.toggle("sm:grid-cols-1", isSmartExchange);
      headerGrid.classList.toggle(
        "sm:grid-cols-[minmax(0,1fr)_56px_minmax(0,1fr)]",
        !isSmartExchange,
      );
    }
    if (sendToWrap)
      sendToWrap.classList.toggle("hidden", !(isSmart || isCardSecure));
    if (sendToBadges) {
      var sendToBadgeTexts = isSmart
        ? selection.smartBadgeTexts || []
        : selection.cardDeliveryBadgeTexts || [];
      sendToBadges.innerHTML =
        isSmart || isCardSecure
          ? sendToBadgeTexts
              .map(function (text) {
                return (
                  '<span class="inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm/5 font-medium border border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300 max-w-full"><span class="truncate">' +
                  escapeHtml(text) +
                  "</span></span>"
                );
              })
              .join("")
          : "";
    }
    if (sendToWrap)
      sendToWrap.classList.toggle("mb-5", isCardSecure || isSmart);
    if (originLabel) originLabel.textContent = "Origination Account";
    if (originWrap) originWrap.classList.toggle("hidden", isSmartExchange);
    if (originCard) originCard.classList.toggle("hidden", isSpendBalance);
    if (originPlaceholder)
      originPlaceholder.classList.toggle("hidden", !isSpendBalance);
    if (arrowWrap) {
      arrowWrap.classList.toggle("hidden", isSmartExchange);
      arrowWrap.classList.toggle("sm:flex", !isSmartExchange);
    }
    if (arrowIcon) {
      arrowIcon.classList.toggle("invisible", isSpendBalance);
      arrowIcon.classList.toggle("opacity-0", isSpendBalance);
    }
    if (recipientLabel) {
      recipientLabel.textContent = isSmartExchange
        ? ""
        : isCard
          ? "Card"
          : "Recipient";
    }
    if (recipientMobileLabel) {
      recipientMobileLabel.textContent = isCard ? "Card" : "Recipient";
    }
    if (recipientNewCardBadge) {
      recipientNewCardBadge.classList.toggle("hidden", !isNewCard);
      recipientNewCardBadge.style.display = isNewCard ? "" : "none";
      recipientNewCardBadge.setAttribute(
        "aria-hidden",
        isNewCard ? "false" : "true",
      );
    }
    if (recipientMobileNewCardBadge) {
      recipientMobileNewCardBadge.classList.toggle("hidden", !isNewCard);
      recipientMobileNewCardBadge.style.display = isNewCard ? "" : "none";
      recipientMobileNewCardBadge.setAttribute(
        "aria-hidden",
        isNewCard ? "false" : "true",
      );
    }
    if (recipientCards) {
      recipientCards.classList.toggle("sm:flex-row", isSmart);
      recipientCards.classList.toggle("sm:flex-wrap", isSmart);
      recipientCards.classList.toggle("sm:items-start", isSmart);
      recipientCards.classList.toggle("sm:justify-start", isSmart);
      recipientCards.classList.remove("mt-3", "sm:mt-3");
    }
    if (recipientPrimaryCard) {
      recipientPrimaryCard.classList.toggle("bg-gray-100", !isSmartDisburse);
      recipientPrimaryCard.classList.toggle("ring-1", !isSmartDisburse);
      recipientPrimaryCard.classList.toggle("ring-inset", !isSmartDisburse);
      recipientPrimaryCard.classList.toggle("ring-gray-200", !isSmartDisburse);
      recipientPrimaryCard.classList.toggle(
        "dark:bg-white/10",
        !isSmartDisburse,
      );
      recipientPrimaryCard.classList.toggle(
        "dark:ring-white/10",
        !isSmartDisburse,
      );
      recipientPrimaryCard.classList.toggle("border", isSmartDisburse);
      recipientPrimaryCard.classList.toggle("border-dashed", isSmartDisburse);
      recipientPrimaryCard.classList.toggle("border-gray-300", isSmartDisburse);
      recipientPrimaryCard.classList.toggle("bg-gray-100", isSmartDisburse);
      recipientPrimaryCard.classList.toggle("ring-0", isSmartDisburse);
      recipientPrimaryCard.classList.toggle(
        "dark:border-white/15",
        isSmartDisburse,
      );
      recipientPrimaryCard.classList.toggle(
        "dark:bg-white/10",
        isSmartDisburse,
      );
      recipientPrimaryCard.classList.toggle("dark:ring-0", isSmartDisburse);
      recipientPrimaryCard.classList.toggle("w-full", isSmartDisburse);
    }
    if (recipientNameEl) {
      recipientNameEl.classList.toggle("truncate", !isSmartDisburse);
      recipientNameEl.classList.toggle("whitespace-normal", isSmartDisburse);
    }
    if (recipientSubEl) {
      recipientSubEl.classList.toggle("truncate", !isSmartDisburse);
      recipientSubEl.classList.toggle("whitespace-normal", isSmartDisburse);
      recipientSubEl.classList.toggle("leading-5", isSmartDisburse);
    }
    if (payeeRow) payeeRow.classList.toggle("hidden", isSmart);
    if (methodRow) methodRow.classList.remove("hidden");
    if (dateLabel)
      dateLabel.textContent = isScheduled
        ? "Scheduled for"
        : isSmart
          ? "Send on"
          : "Payment date";
    if (dateIcon) dateIcon.classList.toggle("hidden", !isScheduled);
    // Figma 4715:133905: a scheduled payment is confirmed with "Schedule Payment".
    var confirmSubmitBtn = document.getElementById("pp-payment-confirm-submit-btn");
    if (confirmSubmitBtn)
      confirmSubmitBtn.textContent = isScheduled ? "Schedule Payment" : "Confirm payment";
    if (genericDetails) {
      genericDetails.classList.toggle("hidden", isCheck);
      genericDetails.classList.toggle("mt-3", !isSmart);
      genericDetails.classList.toggle("mt-6", isSmart);
    }
    if (checkDetails) checkDetails.classList.toggle("hidden", !isCheck);
    if (smartBadges) {
      var showRecipientChips = isSmart;
      var badgeTexts = isSmart ? selection.smartBadgeTexts || [] : [];
      var shouldShowSmartBadges = showRecipientChips && !isSmartDisburse;
      smartBadges.classList.toggle("hidden", !shouldShowSmartBadges);
      smartBadges.classList.toggle("flex", shouldShowSmartBadges);
      smartBadges.innerHTML = shouldShowSmartBadges
        ? badgeTexts
            .map(function (text) {
              return (
                '<span class="inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm/5 font-medium border border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300 max-w-full"><span class="truncate">' +
                escapeHtml(text) +
                "</span></span>"
              );
            })
            .join("")
        : "";
    }
    if (recipientCardsLabel) {
      recipientCardsLabel.classList.add("hidden");
      recipientCardsLabel.textContent = "Card";
    }
    if (recipientCards)
      recipientCards.classList.toggle("hidden", isSmartExchange);
    if (recipientIcon) {
      recipientIcon.innerHTML = isSmartDisburse
        ? buildingIconSvg
        : isSmart
          ? contactIconSvg
          : isCard
            ? cardIconSvg
            : buildingIconSvg;
    }
    if (recipientSecondaryIcon) {
      recipientSecondaryIcon.innerHTML = isSmart
        ? contactIconSvg
        : isCard
          ? contactIconSvg
          : buildingIconSvg;
    }
    if (recipientSecondaryCard) {
      recipientSecondaryCard.classList.toggle(
        "hidden",
        !selection.recipientSecondaryName,
      );
      recipientSecondaryCard.classList.toggle(
        "flex",
        !!selection.recipientSecondaryName,
      );
    }
    setText(
      "pp-payment-confirm-title",
      selection.confirmTitle || "Confirm " + selection.amount + " payment",
    );
    if (amountEl)
      amountEl.textContent = isCard
        ? String(selection.fundingAmountText || "--")
        : String(selection.amount || "--");
    if (amountInfo) {
      var showAmountInfo = isSpendBalance || isSmartDisburse;
      amountInfo.classList.toggle("invisible", !showAmountInfo);
      amountInfo.classList.toggle("opacity-0", !showAmountInfo);
      amountInfo.classList.toggle("pointer-events-none", !showAmountInfo);
    }
    if (amountTooltip) {
      amountTooltip.textContent = isSmartDisburse
        ? "This transfers " +
          String(selection.amount || "--") +
          " into the Balance Account first. After the recipient claims the SMART Disburse link, they choose how to receive the funds. If the link is not claimed, the funds can be transferred back to the origination account."
        : "No funds will be transferred because this payment will use the existing balance on the card.";
    }
    setText("pp-confirm-payee", selection.payeeName);
    setText("pp-confirm-date", formatDate(selection.paymentDateIso));
    setText("pp-confirm-method", selection.methodLabel);
    setText("pp-confirm-origin-name", selection.originName);
    setText("pp-confirm-origin-sub", selection.originSub);
    setText("pp-confirm-recipient-name", selection.recipientName);
    setText(
      "pp-confirm-recipient-sub",
      selection.recipientSub ||
        (isCheck
          ? selection.recipientAddress
          : selection.recipientAccount !== "--"
            ? selection.recipientAccount
            : selection.recipientRouting !== "--"
              ? selection.recipientRouting
              : selection.recipientAddress),
    );
    setText(
      "pp-confirm-recipient-secondary-name",
      selection.recipientSecondaryName || "--",
    );
    setText(
      "pp-confirm-recipient-secondary-sub",
      selection.recipientSecondarySub || "--",
    );
    if (projectedRow) projectedRow.classList.toggle("hidden", !isCard);
    if (projectedBalanceEl)
      projectedBalanceEl.textContent = isCard
        ? String(selection.projectedBalanceText || "--")
        : "--";
    if (isCheck) {
      setText("pp-confirm-check-number", selection.checkNumber);
      setText("pp-confirm-check-company", selection.checkCompany);
      setText("pp-confirm-check-address", selection.checkAddress);
      setText("pp-confirm-check-attention", selection.checkAttentionTo);
      setText("pp-confirm-check-amount", selection.checkAmount);
      setText("pp-confirm-check-print-date", selection.checkPrintDate);
      setText("pp-confirm-check-memo", selection.checkMemo);
    }
  }

  function populateSubmitSuccessModal(selection) {
    if (!selection) return;
    var isScheduled = !!(
      _schedulePickerState && _schedulePickerState.confirmedDate
    );
    var isCheck = selection.methodId === "check";
    var isSmart =
      selection.methodId === "smart_disburse" ||
      selection.methodId === "smart_exchange";
    var isSmartDisburse = selection.methodId === "smart_disburse";
    var isCard = selection.methodId === "card";
    var successCopy = document.getElementById("gp-submit-success-copy");
    var progressBar = document.getElementById("gp-submit-progress-bar");
    var stage1 = document.getElementById("gp-submit-stage-1");
    var stage2 = document.getElementById("gp-submit-stage-2");
    var stage3 = document.getElementById("gp-submit-stage-3");
    var successCardSummary = document.getElementById(
      "gp-submit-success-card-summary",
    );
    var successCardBrand = document.getElementById(
      "gp-submit-success-card-brand",
    );
    var successCardLast4 = document.getElementById(
      "gp-submit-success-card-last4",
    );

    function setStageState(el, label, active) {
      if (!el) return;
      el.textContent = label;
      el.classList.toggle("text-blue-600", !!active);
      el.classList.toggle("dark:text-blue-400", !!active);
    }

    if (successCardSummary)
      successCardSummary.classList.toggle("hidden", !isCard);
    if (successCardBrand)
      successCardBrand.innerHTML = isCard
        ? getSuccessCardBrandLogo(selection.cardBrand)
        : "";
    if (successCardLast4)
      successCardLast4.textContent = isCard
        ? String(getResolvedCardLast4(selection) || "0000")
        : "";

    if (isCard) {
      populatePayablesCardDetailsModal(selection);
    }

    if (isScheduled) {
      if (isSmart) {
        if (isSmartDisburse) {
          setText(
            "gp-submit-success-title",
            SMART_DISBURSE_PENDING_STATUS_LABEL,
          );
          setText(
            "gp-submit-success-copy",
            "The SMART Disburse email will be sent on " +
              formatDate(selection.paymentDateIso) +
              ". The payable will remain in progress until the recipient claims the link and chooses a payout method.",
          );
          setText(
            "gp-submit-progress-title",
            "SMART Disburse send is scheduled for " +
              formatDate(selection.paymentDateIso) +
              ".",
          );
        } else {
          setText("gp-submit-success-title", "Payment Link Scheduled!");
          setText(
            "gp-submit-success-copy",
            "Your payment link will be sent on " +
              formatDate(selection.paymentDateIso) +
              ". The payee will choose how to pay after opening the link.",
          );
          setText(
            "gp-submit-progress-title",
            "Payment link send is scheduled for " +
              formatDate(selection.paymentDateIso) +
              ".",
          );
        }
        if (progressBar) progressBar.style.width = "12.5%";
        setStageState(stage1, "Link Scheduled", true);
        setStageState(
          stage2,
          isSmartDisburse
            ? SMART_DISBURSE_PENDING_STATUS_LABEL
            : "Pending Payee Action",
          false,
        );
        setStageState(stage3, "Paid", false);
        return;
      }
      setText("gp-submit-success-title", "Payment Scheduled!");
      setText(
        "gp-submit-success-copy",
        "Your payment has been scheduled for " +
          formatDate(selection.paymentDateIso) +
          ". If there are additional actions for you to take, you'll be notified.",
      );
      setText(
        "gp-submit-progress-title",
        "Payment initiation is scheduled for " +
          formatDate(selection.paymentDateIso) +
          ".",
      );
      if (progressBar) progressBar.style.width = "12.5%";
      setStageState(stage1, "Payment Initiation", true);
      setStageState(stage2, "In Progress", false);
      setStageState(stage3, "Paid", false);
      return;
    }

    if (isCard) {
      var isNewCard = isSelectionNewCard(selection);
      var isSpendBalance =
        String(selection.fundingMethod || "") === "spend_balance";
      var isSecureDelivery =
        String(selection.sendingMethod || "") === "delivery_website";
      setText(
        "gp-submit-success-title",
        isNewCard ? "New Card Created and Funded!" : "Card Ready to Use!",
      );
      if (isNewCard) {
        setText(
          "gp-submit-success-copy",
          isSecureDelivery
            ? "Your new virtual card for " +
                selection.payeeName +
                " is ready and the secure delivery has been completed."
            : "Your new virtual card for " +
                selection.payeeName +
                " is funded and ready to be used.",
        );
        setText(
          "gp-submit-progress-title",
          selection.amount + " has been loaded onto the new card and is ready.",
        );
      } else if (isSpendBalance) {
        setText(
          "gp-submit-success-copy",
          isSecureDelivery
            ? "Your existing virtual card for " +
                selection.payeeName +
                " had sufficient balance and the secure delivery has been completed."
            : "Your existing virtual card for " +
                selection.payeeName +
                " already had sufficient balance and is ready to be used.",
        );
        setText(
          "gp-submit-progress-title",
          selection.amount + " will be paid using the existing card balance.",
        );
      } else {
        setText(
          "gp-submit-success-copy",
          isSecureDelivery
            ? "Your existing virtual card for " +
                selection.payeeName +
                " is ready and the secure delivery has been completed."
            : "Your existing virtual card for " +
                selection.payeeName +
                " has been funded and is ready to be used.",
        );
        setText(
          "gp-submit-progress-title",
          selection.amount +
            " has been loaded onto the selected card and is ready.",
        );
      }
      if (progressBar) progressBar.style.width = "100%";
      setStageState(stage1, isNewCard ? "Card Created" : "Card Selected", true);
      setStageState(stage2, "Funded", true);
      setStageState(
        stage2,
        isSpendBalance ? "Balance Confirmed" : "Funded",
        true,
      );
      setStageState(
        stage3,
        isSecureDelivery ? "Delivered" : "Ready to Use",
        true,
      );
      return;
    }

    if (isSmartDisburse) {
      var sentRecipients = Array.isArray(selection.smartEmailRecipients)
        ? selection.smartEmailRecipients.filter(Boolean)
        : [];
      var recipientSummary =
        sentRecipients.length > 1
          ? sentRecipients.join(", ")
          : sentRecipients[0] || selection.recipientSub || selection.payeeName;
      setText("gp-submit-success-title", SMART_DISBURSE_PENDING_STATUS_LABEL);
      setText(
        "gp-submit-success-copy",
        "The SMART Disburse email was sent to " +
          recipientSummary +
          ". This payable will remain in progress until the recipient claims the link and chooses a payout method.",
      );
      setText(
        "gp-submit-progress-title",
        "Waiting for the recipient to claim SMART Disburse and choose a payout method.",
      );
      if (progressBar) progressBar.style.width = "50%";
      setStageState(stage1, "Email Sent", true);
      setStageState(stage2, SMART_DISBURSE_PENDING_STATUS_LABEL, true);
      setStageState(stage3, "Paid", false);
      return;
    }

    if (isSmart) {
      setText("gp-submit-success-title", "Payment Link Sent!");
      setText(
        "gp-submit-success-copy",
        "Your payee has been notified. They still need to open the link and choose how to pay before funds can be collected.",
      );
      setText("gp-submit-progress-title", "Waiting for payee action...");
      if (progressBar) progressBar.style.width = "50%";
      setStageState(stage1, "Link Sent", true);
      setStageState(stage2, "Pending Payee Action", true);
      setStageState(stage3, "Paid", false);
      return;
    }

    setText("gp-submit-success-title", "Payment Submitted!");
    setText(
      "gp-submit-success-copy",
      "Your payment is in progress. Check back later for status updates. If there are additional actions for you to take, you'll be notified.",
    );
    setText(
      "gp-submit-progress-title",
      isCheck
        ? "Check payment is in progress..."
        : selection.amount +
            " to " +
            selection.payeeName +
            " is in progress...",
    );
    if (progressBar) progressBar.style.width = "50%";
    setStageState(stage1, "Payment Initiation", true);
    setStageState(stage2, "In Progress", true);
    setStageState(stage3, "Paid", false);
  }

  function getResolvedCardLast4(selection) {
    var last4 = String((selection && selection.cardLast4) || "").trim();
    if (last4) return last4;
    var seed = String((selection && selection.cardId) || Date.now()).replace(
      /\D/g,
      "",
    );
    return ("0000" + String(1000 + (Number(seed.slice(-6) || 0) % 9000))).slice(
      -4,
    );
  }

  function getResolvedCardCvv(selection) {
    var seed = String((selection && selection.cardId) || Date.now()).replace(
      /\D/g,
      "",
    );
    return ("000" + String(100 + (Number(seed.slice(-5) || 0) % 900))).slice(
      -3,
    );
  }

  function getResolvedCardNumber(selection) {
    var last4 = getResolvedCardLast4(selection);
    var brand = String(
      (selection && selection.cardBrand) || "visa",
    ).toLowerCase();
    var prefix = brand === "mastercard" ? "5424 18" : "4111 27";
    var seed = String((selection && selection.cardId) || Date.now()).replace(
      /\D/g,
      "",
    );
    var middle = (
      "000000" + String(Number(seed.slice(-8, -2) || 0) % 1000000)
    ).slice(-6);
    return (
      prefix +
      " " +
      middle.slice(0, 4) +
      " " +
      middle.slice(4, 6) +
      last4.slice(0, 2) +
      " " +
      last4
    );
  }

  function getResolvedCardAddress(selection) {
    return (
      String((selection && selection.cardholderAddress) || "").trim() ||
      getMyCardholderAddress()
    );
  }

  function populatePayablesCardDetailsModal(selection) {
    if (!selection || String(selection.methodId || "") !== "card") return;
    var brandLogo = document.getElementById("gp-vc-brand-logo");
    var typeLogo = document.getElementById("gp-vc-type-logo");
    var howCopy = document.getElementById("gp-card-how-copy");
    var pendingAmount = String(
      selection.amount ||
        formatMoney(
          (_payContext.row && _payContext.row.amount) || 0,
          (_payContext.row && _payContext.row.currency) || "USD",
        ),
    );
    var codeNetwork = window.CardNetwork.of(
      selection.cardBrand || getResolvedCardNumber(selection),
    );
    setText(
      "gp-vc-cvv-pill",
      window.CardNetwork.codeLabel(codeNetwork) +
        " : " +
        getResolvedCardCvv(selection),
    );
    document.querySelectorAll("[data-vc-code-label]").forEach(function (el) {
      el.textContent = window.CardNetwork.codeLabel(codeNetwork, "2");
    });
    setText("gp-vc-amount", getCardRevealPrimaryAmountText(selection));
    setText("gp-vc-card-amount", getCardRevealPrimaryAmountText(selection));
    setText("gp-vc-card-number", getResolvedCardNumber(selection));
    setText("gp-vc-expiry", String(selection.cardExpDate || "--"));
    setText(
      "gp-vc-name",
      String(
        selection.cardName || selection.payeeName || "Virtual Card",
      ).toUpperCase(),
    );
    setText("gp-vc-pending-amount", pendingAmount);
    setText(
      "gp-vc-holder-name",
      String(selection.cardholderName || getMyCardholderName() || "--"),
    );
    setText("gp-vc-card-address", getResolvedCardAddress(selection));
    setText("gp-vc-full-number", getResolvedCardNumber(selection));
    setText("gp-vc-full-expiry", String(selection.cardExpDate || "--"));
    setText("gp-vc-cvc2", getResolvedCardCvv(selection));
    if (howCopy) howCopy.textContent = getCardRevealHelpText(selection);
    if (brandLogo)
      brandLogo.innerHTML = getCardBrandLogoMarkup(
        selection.cardBrand,
        "large",
      );
    if (typeLogo)
      typeLogo.innerHTML = getCardBrandLogoMarkup(
        selection.cardBrand,
        "medium",
      );
  }

  function initPayablesCardDetailsModalSync() {
    document.addEventListener("click", function (event) {
      var trigger =
        event.target &&
        event.target.closest('[commandfor="gp-card-details-dialog"]');
      if (!trigger) return;
      var fromSuccessDialog = !!trigger.closest("#gp-submit-success-dialog");
      var selection =
        fromSuccessDialog && _lastSubmittedPayableSelection
          ? cloneJson(_lastSubmittedPayableSelection)
          : getResolvedPayablesCardSelection();
      if (!selection) return;
      var howContent = document.getElementById("gp-card-how-content");
      var howToggle = document.getElementById("gp-card-how-toggle");
      if (howContent) {
        howContent.classList.add("hidden");
        howContent.classList.remove("flex");
      }
      if (howToggle) {
        var howIcon = howToggle.querySelector("[data-collapse-icon]");
        if (howIcon) howIcon.classList.remove("rotate-180");
      }
      populatePayablesCardDetailsModal(selection);
    });
  }

  function initPayablesCardDetailsHowItWorksToggle() {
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

  function setInputValue(id, value) {
    var el = document.getElementById(id);
    if (!el) return;
    el.value = value == null ? "" : String(value);
  }

  function populateCheckDetails(selected) {
    var attentionTo = String(
      (selected && selected.name) ||
        (_payContext.row && _payContext.row.payeeName) ||
        "Payee",
    ).trim();
    var amount = formatMoney(
      _payContext.row && _payContext.row.amount,
      (_payContext.row && _payContext.row.currency) || "USD",
    );
    var printDate = formatDate(getEffectivePaymentDateIso());
    var memo =
      _payContext.row && _payContext.row.billNumber
        ? "Bill # " + String(_payContext.row.billNumber).trim()
        : "";

    setText(
      "gp-pmc-check-number",
      _payContext.row && _payContext.row.billNumber
        ? "#" + String(_payContext.row.billNumber).trim()
        : "--",
    );
    setInputValue("gp-pmc-check-attention", attentionTo);
    setInputValue("gp-pmc-check-attention-mobile", attentionTo);
    setInputValue("gp-pmc-check-amount", amount);
    setInputValue("gp-pmc-check-amount-mobile", amount);
    setInputValue("gp-pmc-check-print-date", printDate);
    setInputValue("gp-pmc-check-print-date-mobile", printDate);
    setInputValue("gp-pmc-check-memo", memo);
    setInputValue("gp-pmc-check-memo-mobile", memo);
  }

  function formatSlashDate(value) {
    if (!value) return "";
    var date = new Date(String(value).slice(0, 10) + "T00:00:00");
    if (isNaN(date.getTime())) return "";
    var month = String(date.getMonth() + 1).padStart(2, "0");
    var day = String(date.getDate()).padStart(2, "0");
    return month + "/" + day + "/" + date.getFullYear();
  }

  function formatActivityStamp(label) {
    var text = String(label || "").trim();
    if (!text) return "";
    if (/\([A-Z]{2,5}\)$/.test(text)) return text;
    return text + " (EST)";
  }

  function decoratePayPageActivityItem(item, row) {
    if (!item) return item;
    var status = String((row && row.status) || "")
      .trim()
      .toLowerCase();
    var next = {
      kind: item.kind,
      title: item.title,
      description: item.description,
      dateLabel: formatActivityStamp(item.dateLabel),
    };
    if (
      item.kind === "created" &&
      (status === "ready_to_pay" || status === "pending")
    ) {
      var payableId = String((row && (row.billNumber || row.id)) || "").trim();
      var due = formatSlashDate(row && row.dueDate);
      next.title = "Unprocessed";
      next.description =
        "Payment for payable id" +
        (payableId ? " #" + payableId : "") +
        " is pending initiation" +
        (due ? " on " + due : "");
    }
    return next;
  }

  function buildPayPageActivityLogItem(item, isLast) {
    var descriptionHtml = escapeHtml((item && item.description) || "").replace(
      /#([A-Za-z0-9-]+)/g,
      '<span class="font-medium text-blue-600 dark:text-blue-400">#$1</span>',
    );
    return (
      '<div class="flex items-start gap-4">' +
      '<div class="flex shrink-0 items-start pt-1.5">' +
      '<img src="../../../src/assets/table/flag.svg" width="14" height="14" alt="" class="shrink-0" />' +
      "</div>" +
      '<div class="flex flex-col gap-1' +
      (isLast ? "" : " pb-6") +
      '">' +
      '<p class="text-base leading-6 font-medium text-gray-900 dark:text-white">' +
      escapeHtml((item && item.title) || "") +
      "</p>" +
      '<p class="text-sm leading-5 font-normal text-gray-700 dark:text-gray-300">' +
      descriptionHtml +
      "</p>" +
      (item && item.dateLabel
        ? '<p class="text-xs leading-4 font-medium text-gray-400 dark:text-gray-500">' +
          escapeHtml(item.dateLabel) +
          "</p>"
        : "") +
      "</div>" +
      "</div>"
    );
  }

  function renderPayPageActivityLog(row) {
    var content = document.getElementById("gp-activity-content");
    if (!content) return;
    var log =
      typeof window.getActivityLog === "function"
        ? window.getActivityLog(row)
        : [];
    log = log.map(function (item) {
      return decoratePayPageActivityItem(item, row);
    });
    if (!log.length) {
      content.innerHTML =
        '<div class="rounded-lg border border-dashed border-gray-300 bg-gray-50/70 px-4 py-5 text-center dark:border-white/15 dark:bg-white/5">' +
        '<div class="mx-auto mb-2 inline-flex size-8 items-center justify-center rounded-full bg-white text-gray-500 ring-1 ring-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:ring-white/10">' +
        '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" class="size-4"><path fill-rule="evenodd" clip-rule="evenodd" d="M10 18C14.4183 18 18 14.4183 18 10C18 5.58172 14.4183 2 10 2C5.58172 2 2 5.58172 2 10C2 14.4183 5.58172 18 10 18ZM10.75 5C10.75 4.58579 10.4142 4.25 10 4.25C9.58579 4.25 9.25 4.58579 9.25 5V10C9.25 10.4142 9.58579 10.75 10 10.75H14C14.4142 10.75 14.75 10.4142 14.75 10C14.75 9.58579 14.4142 9.25 14 9.25H10.75V5Z" fill="#6B7280"/></svg>' +
        "</div>" +
        '<p class="text-sm font-medium text-gray-900 dark:text-white">No activity yet</p>' +
        '<p class="mt-1 text-sm text-gray-500 dark:text-gray-400">Activity entries will show here after you perform payment actions.</p>' +
        "</div>";
      return;
    }
    content.innerHTML = log
      .map(function (item, idx) {
        return buildPayPageActivityLogItem(item, idx === log.length - 1);
      })
      .join("");
  }

  function getSelectionTransferLabel(selection) {
    if (!selection) return "payment";
    var methodId = String(selection.methodId || "").toLowerCase();
    if (methodId === "ach") return "ACH transfer";
    if (methodId === "wire") return "wire transfer";
    if (methodId === "card") return "card payment";
    if (methodId === "check") return "check payment";
    if (methodId === "smart_disburse") return "SMART Disburse payment";
    if (methodId === "smart_exchange") return "SMART Exchange payment";
    return "payment";
  }

  function persistCardPaymentSelection(updatedRow, selection) {
    if (
      !selection ||
      String(selection.methodId || "") !== "card" ||
      !selection.cardId
    )
      return;
    var cards = normalizeCardsDataset(_cardFundingState.cards);
    var matched = false;
    for (var i = 0; i < cards.length; i += 1) {
      if (String(cards[i].id) !== String(selection.cardId)) continue;
      matched = true;
      var postPaymentBalance =
        Number(selection.availableBalance || 0) -
        Number((updatedRow && updatedRow.amount) || 0);
      cards[i].currentBalance = postPaymentBalance;
      cards[i].projectedBalance = postPaymentBalance;
      cards[i].cardholderName = String(
        selection.cardholderName ||
          cards[i].cardholderName ||
          getMyCardholderName(),
      ).trim();
      cards[i].cardholderAddress = String(
        selection.cardholderAddress ||
          cards[i].cardholderAddress ||
          getMyCardholderAddress(),
      ).trim();
      if (!Array.isArray(cards[i].payments)) cards[i].payments = [];
      cards[i].payments.unshift({
        payableId: String(
          (updatedRow && (updatedRow.id || updatedRow.billNumber)) || "",
        ),
        vendor: String((updatedRow && updatedRow.payeeName) || ""),
        amount: Number((updatedRow && updatedRow.amount) || 0),
        date: String((updatedRow && updatedRow.adDate) || ""),
      });
      break;
    }
    if (!matched) {
      var generatedLast4 = String(selection.cardLast4 || "").trim();
      if (!generatedLast4) {
        var generatedSeed = String(selection.cardId || Date.now()).replace(
          /\D/g,
          "",
        );
        generatedLast4 = (
          "0000" + String(1000 + (Number(generatedSeed.slice(-6) || 0) % 9000))
        ).slice(-4);
      }
      var postPaymentBalanceNew =
        Number(selection.availableBalance || 0) -
        Number((updatedRow && updatedRow.amount) || 0);
      cards.unshift({
        id: String(selection.cardId),
        cardName: String(selection.cardName || "Virtual Card").trim(),
        brand: String(selection.cardBrand || "visa").toLowerCase(),
        last4: generatedLast4,
        expDate: String(selection.cardExpDate || "").trim(),
        currentBalance: postPaymentBalanceNew,
        projectedBalance: postPaymentBalanceNew,
        cardholderName: String(
          selection.cardholderName || getMyCardholderName(),
        ).trim(),
        cardholderAddress: String(
          selection.cardholderAddress || getMyCardholderAddress(),
        ).trim(),
        currency: String((updatedRow && updatedRow.currency) || "USD"),
        payments: [
          {
            payableId: String(
              (updatedRow && (updatedRow.id || updatedRow.billNumber)) || "",
            ),
            vendor: String((updatedRow && updatedRow.payeeName) || ""),
            amount: Number((updatedRow && updatedRow.amount) || 0),
            date: String((updatedRow && updatedRow.adDate) || ""),
          },
        ],
      });
    }
    _cardFundingState.cards = cards;
    persistCardsDataset(cards);
  }

  function createUpdatedPayableRow(selection) {
    if (!_payContext.row) return null;
    var updated = cloneJson(_payContext.row) || {};
    var nowIso = getNowIsoDateTime();
    var paymentDateIso =
      selection && selection.paymentDateIso
        ? String(selection.paymentDateIso)
        : "";
    var isScheduled = !!(
      _schedulePickerState && _schedulePickerState.confirmedDate
    );
    var isInstantCard =
      !isScheduled && selection && String(selection.methodId || "") === "card";
    var isInstantSmartDisburse =
      !isScheduled &&
      selection &&
      String(selection.methodId || "") === "smart_disburse";
    var transferLabel = getSelectionTransferLabel(selection);
    var payeeName = String(
      (updated && updated.payeeName) ||
        (selection && selection.payeeName) ||
        "payee",
    ).trim();
    var amount = formatMoney(updated.amount, updated.currency || "USD");
    var smartRecipientSummary = Array.isArray(
      selection && selection.smartEmailRecipients,
    )
      ? selection.smartEmailRecipients.filter(Boolean).join(", ")
      : "";

    updated.details = Object.assign({}, updated.details || {});
    updated.adDate = String(nowIso).slice(0, 10);
    updated.paymentMethod =
      selection && selection.methodLabel
        ? selection.methodLabel
        : updated.paymentMethod;
    updated.processingStep = isScheduled
      ? "Release scheduled"
      : isInstantCard
        ? "Payment completed"
        : isInstantSmartDisburse
          ? "Pending payee action"
          : "Processing payment";
    updated.status = isInstantCard ? "paid" : "in_progress";
    updated.statusType = isScheduled
      ? "scheduled"
      : isInstantCard
        ? ""
        : isInstantSmartDisburse
          ? "smart_disburse_pending"
          : "processing";
    updated.statusLabel = isInstantCard
      ? "Paid"
      : isInstantSmartDisburse
        ? SMART_DISBURSE_PENDING_STATUS_LABEL
        : "In Progress";
    updated.scheduledFor =
      isScheduled && paymentDateIso ? paymentDateIso + "T09:00:00" : "";
    updated.details.payPageState = buildConfirmedPayPageState(selection);
    updated.details.activityLog = isScheduled
      ? [
          {
            type: "scheduled",
            title: "In Progress",
            description:
              "Payment is scheduled for " + formatDate(paymentDateIso) + ".",
          },
          {
            type: "event",
            title: "Payment Confirmed",
            description:
              amount +
              " for " +
              payeeName +
              " was confirmed on " +
              formatActivityDateTime(nowIso) +
              ".",
          },
          {
            type: "event",
            title: "Transfer Queued",
            description:
              "The " +
              transferLabel +
              " is queued to start on " +
              formatDate(paymentDateIso) +
              ".",
          },
          {
            type: "event",
            title: "Cancel",
            description:
              "This payment can be canceled before " +
              formatDate(paymentDateIso) +
              ".",
          },
        ]
      : isInstantCard
        ? [
            {
              type: "success",
              title: isSelectionNewCard(selection)
                ? "New Card Created"
                : "Card Ready",
              description: isSelectionNewCard(selection)
                ? "A new virtual card was created and funded for this payment."
                : "The selected virtual card was funded and is ready for use.",
            },
            {
              type: "success",
              title: "Payment Completed",
              description:
                amount + " for " + payeeName + " was completed successfully.",
            },
          ]
        : isInstantSmartDisburse
          ? [
              {
                type: "processing",
                title: "SMART Disburse Email Sent",
                description: smartRecipientSummary
                  ? "Payment email sent to " + smartRecipientSummary + "."
                  : "SMART Disburse payment email sent successfully.",
              },
              {
                type: "pending",
                title: SMART_DISBURSE_PENDING_STATUS_LABEL,
                description:
                  "This payable remains in progress until the recipient claims the link and chooses a payout method.",
              },
              {
                type: "event",
                title: "Cancel",
                description:
                  "If needed, cancel SMART Disburse to void the token and return the funds from the Balance Account to the origination account.",
              },
            ]
          : [
              {
                type: "processing",
                title: "In Progress",
                description:
                  amount + " for " + payeeName + " is now in progress.",
              },
              {
                type: "event",
                title: "Payment Confirmed",
                description:
                  "Payment was confirmed on " +
                  formatActivityDateTime(nowIso) +
                  ".",
              },
              {
                type: "event",
                title: "Transfer Submitted",
                description:
                  "The " +
                  transferLabel +
                  " was submitted and is moving through processing.",
              },
              {
                type: "event",
                title: "Cancel",
                description:
                  "This payment can be canceled until processing completes.",
              },
            ];

    return updated;
  }

  function syncCardPanelAfterConfirm(selection) {
    if (!selection || String(selection.methodId || "") !== "card") return;
    var cardSelContent = document.getElementById("pp-pay-card-selected");
    var cardOpts = document.getElementById("pp-pay-card-options");
    var createdWrap = document.getElementById("pp-card-created-summary");
    var existingWrap = document.getElementById(
      "pp-card-existing-selector-wrap",
    );
    var card = getCardById(selection.cardId) || {
      id: selection.cardId,
      cardName: selection.cardName,
      brand: selection.cardBrand,
      last4: getResolvedCardLast4(selection),
      expDate: selection.cardExpDate,
      currentBalance: selection.projectedBalance,
      currency: (_payContext.row && _payContext.row.currency) || "USD",
    };

    _cardFundingState.cardSource = "existing";
    _cardFundingState.pendingNewCard = null;
    _cardFundingState.selectedCardId = String(selection.cardId || "");

    if (cardOpts) renderCardOptionsList(cardOpts, "");
    if (cardSelContent) cardSelContent.innerHTML = buildCardSelectContent(card);
    if (createdWrap) createdWrap.classList.add("hidden");
    if (existingWrap) existingWrap.classList.remove("hidden");
    renderCardFundingMethodOptions();
    syncFundingAmountInput();
    renderCardBalanceSummary();
    syncCardProgressiveReveal();
    syncPaidCardRevealSection();
  }

  function syncPaidCardRevealSection() {
    var section = document.getElementById("pp-card-paid-reveal-section");
    var existingWrap = document.getElementById(
      "pp-card-existing-selector-wrap",
    );
    var createdWrap = document.getElementById("pp-card-created-summary");
    var fundingWrap = document.getElementById("pp-card-funding-method-wrap");
    var sendingWrap = document.getElementById("pp-card-sending-methods");
    var brand = document.getElementById("pp-card-paid-brand");
    var last4 = document.getElementById("pp-card-paid-last4");
    if (!section || !existingWrap || !createdWrap || !brand || !last4) return;

    var selectedMethod = getSelectedOptionValueByOptionsId(
      "pp-pay-method-options",
    );
    var shouldShow =
      isConfirmedPayableRow(_payContext.row) &&
      String(selectedMethod || "") === "card";
    section.classList.toggle("hidden", !shouldShow);
    if (shouldShow) {
      var resolvedCard = resolveStoredCardForRow(
        _payContext.row,
        _cardFundingState.selectedCardId,
      );
      if (resolvedCard) {
        _cardFundingState.cardSource = "existing";
        _cardFundingState.pendingNewCard = null;
        _cardFundingState.selectedCardId = String(resolvedCard.id || "");
        if (_cardFundingState.fundingMethod !== "spend_balance") {
          _cardFundingState.fundingMethod = String(
            _cardFundingState.fundingMethod || "add_funds",
          );
        }
        if (!_cardFundingState.fundingAmount) {
          _cardFundingState.fundingAmount = formatMoneyInputValue(
            Number((_payContext.row && _payContext.row.amount) || 0),
          );
        }
        _cardFundingState.sendingMethod = String(
          _cardFundingState.sendingMethod || "on_file",
        );
      }
      existingWrap.classList.add("hidden");
      createdWrap.classList.add("hidden");
      if (fundingWrap) fundingWrap.classList.remove("hidden");
      if (sendingWrap) sendingWrap.classList.remove("hidden");
      var activeCard =
        getActiveCard() ||
        getCardById(_cardFundingState.selectedCardId) ||
        resolvedCard;
      var fallbackSelection = getCurrentCardPaymentSelection();
      brand.innerHTML = getCardBrandLogoMarkup(
        activeCard
          ? activeCard.brand
          : fallbackSelection && fallbackSelection.cardBrand,
        "small",
      );
      last4.textContent = String(
        activeCard && activeCard.last4
          ? activeCard.last4
          : fallbackSelection
            ? getResolvedCardLast4(fallbackSelection)
            : "0000",
      );
      return;
    }
    if (String(_cardFundingState.cardSource || "") === "existing")
      existingWrap.classList.remove("hidden");
  }

  function initPaymentConfirmFlow() {
    var entryBtn = document.getElementById("gp-submit-btn");
    var confirmBtn = document.getElementById("pp-payment-confirm-submit-btn");
    if (!entryBtn || !confirmBtn) return;

    var footerPayBtn = document.getElementById("gp-footer-pay-btn");
    if (footerPayBtn) {
      footerPayBtn.addEventListener("click", function (event) {
        event.preventDefault();
        entryBtn.click();
      });
    }
    var footerPayMenu = document.getElementById("gp-footer-pay-menu");
    if (footerPayMenu) {
      footerPayMenu.addEventListener("click", function () {
        var scheduleBtn = document.getElementById("pp-schedule-simple-btn");
        if (scheduleBtn) scheduleBtn.click();
      });
    }

    entryBtn.addEventListener("click", function (event) {
      event.preventDefault();
      updatePayStepStates();
      var selection = getCurrentPaymentConfirmSelection();
      if (!_payStepState.step1Done || !_payStepState.step2Done) {
        showPayRequiredErrors();
        return;
      }
      if (!selection) {
        if (typeof window.showGlobalTopToast === "function")
          window.showGlobalTopToast("Complete the payment details to continue.");
        return;
      }
      populatePaymentConfirmModal(selection);
      openDialogById("pp-payment-confirm-dialog");
    });

    confirmBtn.addEventListener("click", function (event) {
      event.preventDefault();
      var selection = getCurrentPaymentConfirmSelection();
      if (!selection) return;
      var isImmediateSmartDisburse =
        String(selection.methodId || "") === "smart_disburse" &&
        !(_schedulePickerState && _schedulePickerState.confirmedDate);
      var originalText = confirmBtn.textContent;

      function finalizePayment(finalSelection) {
        _lastSubmittedPayableSelection = cloneJson(finalSelection);
        var updatedRow = createUpdatedPayableRow(finalSelection);
        if (updatedRow) {
          persistOriginationPaymentSelection(updatedRow, finalSelection);
          persistSmartDisburseBalanceFunding(updatedRow, finalSelection);
          persistCardPaymentSelection(updatedRow, finalSelection);
          _payContext.row = updatedRow;
          persistPayableOverride(updatedRow);
          if (finalSelection.methodId === "card")
            syncCardPanelAfterConfirm(finalSelection);
          var updatedStatus = getDisplayStatus(updatedRow);
          setStatusBadge(updatedStatus.key, updatedStatus.label);
          renderPayPageActivityLog(updatedRow);
          applyConfirmedScheduleDate(getScheduledPaymentDateIso(updatedRow));
          applyConfirmedPayPageReadOnlyState(updatedRow);
        }
        populateSubmitSuccessModal(finalSelection);
        closeDialogById("pp-payment-confirm-dialog");
        openDialogById("gp-submit-success-dialog");
      }

      if (!isImmediateSmartDisburse) {
        finalizePayment(selection);
        return;
      }

      confirmBtn.disabled = true;
      confirmBtn.textContent = "Sending...";
      sendSmartDisbursePaymentEmails()
        .then(function (emails) {
          selection.smartEmailRecipients = Array.isArray(emails)
            ? emails.slice()
            : [];
          finalizePayment(selection);
        })
        .catch(function (error) {
          var message =
            error && error.message
              ? error.message
              : "Failed to send SMART Disburse email.";
          if (message === "Failed to fetch") {
            message =
              "Could not reach the token service. Refresh the page and try again.";
          }
          if (typeof window.showGlobalTopToast === "function") {
            window.showGlobalTopToast(message);
          }
        })
        .finally(function () {
          confirmBtn.disabled = false;
          confirmBtn.textContent = originalText;
        });
    });
  }

  function initHeaderCancelAction() {
    var cancelBtn = document.getElementById("pp-header-cancel-btn");
    var confirmBtn = document.getElementById("pp-schedule-cancel-confirm-btn");
    var titleEl = document.getElementById("pp-cancel-dialog-title");
    var copyEl = document.getElementById("pp-cancel-dialog-copy");
    var keepBtn = document.getElementById("pp-cancel-dialog-keep-btn");
    if (!cancelBtn || !confirmBtn) return;

    function syncCancelDialogContent(row) {
      var isScheduled = isScheduledPayableRow(row);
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

    function cancelActivePayment() {
      if (
        !isScheduledPayableRow(_payContext.row) &&
        !isPendingSmartDisburseRow(_payContext.row)
      )
        return;
      var updatedRow = movePayableBackToReady(_payContext.row);
      if (!updatedRow) return;
      _payContext.row = updatedRow;
      populatePage(updatedRow, _payContext.payeeProfile);
      applyConfirmedScheduleDate("");
      updatePayStepStates();
      applyConfirmedPayPageReadOnlyState(updatedRow);
    }

    cancelBtn.addEventListener("click", function (event) {
      event.preventDefault();
      if (
        !isScheduledPayableRow(_payContext.row) &&
        !isPendingSmartDisburseRow(_payContext.row)
      )
        return;
      syncCancelDialogContent(_payContext.row);
      openDialogById("pp-schedule-cancel-dialog");
    });

    confirmBtn.addEventListener("click", function () {
      cancelActivePayment();
      closeDialogById("pp-schedule-cancel-dialog");
    });
  }

  function initPayStepStatusObserver() {
    var signedBadge = document.getElementById("gp-signed-badge");
    if (!signedBadge || typeof MutationObserver === "undefined") return;
    var observer = new MutationObserver(function () {
      updatePayStepStates();
    });
    observer.observe(signedBadge, {
      attributes: true,
      attributeFilter: ["class"],
    });
  }

  function getAccountLast4(account) {
    if (!account) return "";
    var v = String(account.last4 || "").trim();
    if (v) return v.slice(-4);
    var fromNum = String(account.accountNumber || "").replace(/\D/g, "");
    if (fromNum.length >= 4) return fromNum.slice(-4);
    var fromMask = String(account.maskedAccount || "").replace(/\D/g, "");
    if (fromMask.length >= 4) return fromMask.slice(-4);
    return "";
  }

  function getMaskedValue(value, visibleTail) {
    var raw = String(value == null ? "" : value).trim();
    if (!raw) return "--";
    if (/^[\u2022*Xx.\-\s\d]+$/.test(raw) && /[\u2022*Xx]/.test(raw))
      return raw;
    var digits = raw.replace(/\D/g, "");
    var tailSize = Math.max(1, Number(visibleTail || 4));
    if (!digits) return raw;
    if (digits.length <= tailSize) return digits;
    return (
      "•".repeat(Math.max(4, digits.length - tailSize)) +
      digits.slice(-tailSize)
    );
  }

  function getOriginationAvailableAmount(account) {
    return Number((account && account.availableAmount) || 0);
  }

  function formatOriginationAvailableAmount(account) {
    return formatMoney(
      getOriginationAvailableAmount(account),
      String((account && account.currency) || "USD"),
    );
  }

  var BANK_LIBRARY_ICON =
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 18 18" fill="none"><path fill-rule="evenodd" clip-rule="evenodd" d="M8.7075 1.86718C8.8929 1.77767 9.10901 1.77767 9.29441 1.86718L15.8194 5.01718C16.1552 5.17925 16.2959 5.58279 16.1339 5.9185C15.9827 6.23168 15.6213 6.37521 15.301 6.26151V14.85H15.526C15.8988 14.85 16.201 15.1523 16.201 15.525C16.201 15.8978 15.8988 16.2 15.526 16.2H2.47594C2.10314 16.2 1.80094 15.8978 1.80094 15.525C1.80094 15.1523 2.10314 14.85 2.47594 14.85H2.70094V6.26151C2.38057 6.37521 2.01925 6.23168 1.86806 5.9185C1.70599 5.58279 1.84676 5.17925 2.18248 5.01718L8.7075 1.86718ZM9.90081 5.40005C9.90081 5.89711 9.49786 6.30005 9.0008 6.30005C8.50375 6.30005 8.1008 5.89711 8.1008 5.40005C8.1008 4.90299 8.50375 4.50005 9.0008 4.50005C9.49786 4.50005 9.90081 4.90299 9.90081 5.40005ZM6.7508 8.77505C6.7508 8.40226 6.44859 8.10005 6.07579 8.10005C5.703 8.10005 5.40079 8.40226 5.40079 8.77505V13.725C5.40079 14.0978 5.703 14.4 6.07579 14.4C6.44859 14.4 6.7508 14.0978 6.7508 13.725V8.77505ZM9.6758 8.77505C9.6758 8.40226 9.3736 8.10005 9.0008 8.10005C8.62801 8.10005 8.3258 8.40226 8.3258 8.77505V13.725C8.3258 14.0978 8.62801 14.4 9.0008 14.4C9.3736 14.4 9.6758 14.0978 9.6758 13.725V8.77505ZM12.6008 8.77505C12.6008 8.40226 12.2986 8.10005 11.9258 8.10005C11.553 8.10005 11.2508 8.40226 11.2508 8.77505V13.725C11.2508 14.0978 11.553 14.4 11.9258 14.4C12.2986 14.4 12.6008 14.0978 12.6008 13.725V8.77505Z" fill="currentColor"/></svg>';

  function isOriginationAccountInactive(account) {
    return (
      !!account &&
      (account.inactive === true ||
        String(account.status || "").toLowerCase() === "inactive")
    );
  }

  function buildBankOptionHtml(account) {
    var rawLabel = String(
      account.displayName || account.bankName || "My Bank Account",
    );
    var cleanLabel = rawLabel
      .replace(/\s+[•*xX.]{3,}\s*\d{2,6}\s*$/, "")
      .trim();
    var label = escapeHtml(cleanLabel || rawLabel);
    var last4 = getAccountLast4(account);
    var bankName = String(account.bankName || "").trim();
    var summary = escapeHtml(
      [bankName, last4 ? "••••" + last4 : ""].filter(Boolean).join(" ") ||
        "Bank account",
    );
    var amount = escapeHtml(formatOriginationAvailableAmount(account));
    var inactive = isOriginationAccountInactive(account);
    var primaryTone = inactive
      ? "text-gray-500 dark:text-gray-400"
      : "text-gray-900 dark:text-white";
    return (
      '<el-option value="' +
      escapeHtml(String(account.id || "")) +
      '"' +
      (inactive ? ' disabled aria-disabled="true"' : "") +
      ' class="group/option flex flex-col gap-3 border-b border-gray-200 p-4 select-none dark:border-white/10 ' +
      (inactive
        ? "cursor-not-allowed bg-gray-100 dark:bg-white/5"
        : "cursor-pointer hover:bg-gray-50 focus:bg-gray-50 focus:outline-hidden aria-selected:bg-gray-50 dark:hover:bg-white/5 dark:focus:bg-white/5 dark:aria-selected:bg-white/5") +
      '">' +
      '<div class="flex items-start gap-3">' +
      '<div class="flex h-12 shrink-0 flex-col in-[el-selectedcontent]:h-auto ' +
      (inactive
        ? "text-gray-400 dark:text-gray-500"
        : "text-gray-500 dark:text-gray-400") +
      '">' +
      BANK_LIBRARY_ICON +
      "</div>" +
      '<div class="flex min-w-0 flex-1 gap-2 ' +
      (inactive ? "items-center" : "items-start") +
      '">' +
      '<div class="flex min-w-0 flex-1 flex-col gap-1">' +
      '<span class="truncate text-sm leading-5 font-medium group-aria-selected/option:font-semibold ' +
      primaryTone +
      '">' +
      label +
      "</span>" +
      '<span class="truncate text-sm leading-5 font-normal text-gray-500 in-[el-selectedcontent]:hidden dark:text-gray-400">' +
      summary +
      "</span>" +
      "</div>" +
      '<div class="flex shrink-0 flex-col items-end gap-1 text-right text-sm leading-5 whitespace-nowrap in-[el-selectedcontent]:hidden">' +
      '<span class="font-normal ' +
      (inactive
        ? "text-gray-400 dark:text-gray-500"
        : "text-gray-500 dark:text-gray-400") +
      '">Balance</span>' +
      '<span class="font-medium ' +
      primaryTone +
      '">' +
      amount +
      "</span>" +
      "</div>" +
      "</div>" +
      "</div>" +
      (inactive
        ? '<div class="flex items-start gap-3 rounded-md border border-yellow-200 in-[el-selectedcontent]:hidden bg-yellow-50 p-4 dark:border-yellow-500/20 dark:bg-yellow-500/10">' +
          '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-yellow-400"><path fill-rule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clip-rule="evenodd" /></svg>' +
          '<p class="min-w-0 flex-1 text-sm leading-5 font-normal text-yellow-700 dark:text-yellow-300">This bank account is inactive. ' +
          '<a href="./payment-preferences.html" class="font-semibold text-yellow-700 hover:text-yellow-600 dark:text-yellow-300">Click here</a>' +
          " to resolve this issue.</p>" +
          "</div>"
        : "") +
      "</el-option>"
    );
  }

  function buildOriginationAddBankActionHtml() {
    return (
      '<div class="flex justify-center px-4 py-1.5">' +
      '<button type="button" id="pp-orig-add-bank" class="inline-flex cursor-pointer items-center justify-center gap-1 rounded-md px-2.5 py-1.5 text-sm leading-5 font-semibold whitespace-nowrap text-blue-600 hover:bg-blue-600/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:hover:bg-blue-600/20">' +
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-[18px]"><path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" /></svg>' +
      "Add New Bank Account" +
      "</button>" +
      "</div>"
    );
  }

  function buildSelectedBankContent(account) {
    var rawLabel = String(
      account.displayName || account.bankName || "My Bank Account",
    );
    var cleanLabel = rawLabel
      .replace(/\s+[•*xX.]{3,}\s*\d{2,6}\s*$/, "")
      .trim();
    var label = escapeHtml(cleanLabel || rawLabel);
    var last4 = getAccountLast4(account);
    return (
      '<span class="inline-flex min-w-0 items-center justify-between gap-4 w-full pr-6">' +
      '<span class="flex min-w-0 items-center ' +
      (account.hideAmount ? "gap-2" : "gap-3") +
      '">' +
      '<span class="shrink-0 text-gray-500 dark:text-gray-400">' +
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 18 18" fill="none"><path fill-rule="evenodd" clip-rule="evenodd" d="M8.7075 1.86718C8.8929 1.77767 9.10901 1.77767 9.29441 1.86718L15.8194 5.01718C16.1552 5.17925 16.2959 5.58279 16.1339 5.9185C15.9827 6.23168 15.6213 6.37521 15.301 6.26151V14.85H15.526C15.8988 14.85 16.201 15.1523 16.201 15.525C16.201 15.8978 15.8988 16.2 15.526 16.2H2.47594C2.10314 16.2 1.80094 15.8978 1.80094 15.525C1.80094 15.1523 2.10314 14.85 2.47594 14.85H2.70094V6.26151C2.38057 6.37521 2.01925 6.23168 1.86806 5.9185C1.70599 5.58279 1.84676 5.17925 2.18248 5.01718L8.7075 1.86718ZM9.90081 5.40005C9.90081 5.89711 9.49786 6.30005 9.0008 6.30005C8.50375 6.30005 8.1008 5.89711 8.1008 5.40005C8.1008 4.90299 8.50375 4.50005 9.0008 4.50005C9.49786 4.50005 9.90081 4.90299 9.90081 5.40005ZM6.7508 8.77505C6.7508 8.40226 6.44859 8.10005 6.07579 8.10005C5.703 8.10005 5.40079 8.40226 5.40079 8.77505V13.725C5.40079 14.0978 5.703 14.4 6.07579 14.4C6.44859 14.4 6.7508 14.0978 6.7508 13.725V8.77505ZM9.6758 8.77505C9.6758 8.40226 9.3736 8.10005 9.0008 8.10005C8.62801 8.10005 8.3258 8.40226 8.3258 8.77505V13.725C8.3258 14.0978 8.62801 14.4 9.0008 14.4C9.3736 14.4 9.6758 14.0978 9.6758 13.725V8.77505ZM12.6008 8.77505C12.6008 8.40226 12.2986 8.10005 11.9258 8.10005C11.553 8.10005 11.2508 8.40226 11.2508 8.77505V13.725C11.2508 14.0978 11.553 14.4 11.9258 14.4C12.2986 14.4 12.6008 14.0978 12.6008 13.725V8.77505Z" fill="#6B7280"/></svg>' +
      "</span>" +
      '<span class="min-w-0 truncate font-medium">' +
      label +
      (last4 ? " ••••" + escapeHtml(last4) : "") +
      "</span>" +
      "</span>" +
      // R2: the closed field shows icon + name ••••last4 only; the balance is in the list.
      "</span>"
    );
  }

  function buildPayeeBankOptionHtml(account) {
    if (!account) return "";
    var mapped = Object.assign({}, account, {
      displayName:
        account.displayName ||
        account.label ||
        account.bankName ||
        "Bank Account",
      last4: getAccountLast4(account),
    });
    return buildBankOptionHtml(mapped);
  }

  function setMaskedField(id, masked, revealed, shownRevealed) {
    var el = document.getElementById(id);
    if (!el) return;
    var safeMasked = String(masked == null || masked === "" ? "--" : masked);
    var safeRevealed = String(
      revealed == null || revealed === "" ? safeMasked : revealed,
    );
    el.setAttribute("data-masked", safeMasked);
    el.setAttribute("data-revealed", safeRevealed);
    el.textContent = shownRevealed ? safeRevealed : safeMasked;
  }

  function buildSimpleOptionHtml(
    value,
    label,
    subtitle,
    iconSvg,
    selectedIconSvg,
  ) {
    var iconBlock = "";
    if (iconSvg && selectedIconSvg) {
      iconBlock =
        '<div class="shrink-0 in-[el-selectedcontent]:hidden">' +
        iconSvg +
        "</div>" +
        '<div class="hidden shrink-0 in-[el-selectedcontent]:block">' +
        selectedIconSvg +
        "</div>";
    } else if (iconSvg) {
      iconBlock =
        '<div class="shrink-0 text-blue-600 in-[el-selectedcontent]:text-gray-600 dark:in-[el-selectedcontent]:text-gray-400">' +
        iconSvg +
        "</div>";
    }
    return (
      '<el-option value="' +
      escapeHtml(value) +
      '" class="group/option relative block cursor-default select-none border-b border-gray-200 py-3 pr-4 pl-3 text-gray-900 aria-selected:bg-gray-100 focus:bg-gray-100 focus:outline-hidden dark:border-white/10 dark:text-white dark:aria-selected:bg-white/10 dark:focus:bg-white/10">' +
      '<div class="flex items-center gap-3">' +
      iconBlock +
      '<div class="in-[el-selectedcontent]:hidden">' +
      '<span class="block truncate font-normal group-aria-selected/option:font-semibold">' +
      escapeHtml(label) +
      "</span>" +
      (subtitle
        ? '<span class="block text-sm text-gray-500 dark:text-gray-400">' +
          escapeHtml(subtitle) +
          "</span>"
        : "") +
      "</div>" +
      '<span class="hidden in-[el-selectedcontent]:block truncate font-medium">' +
      escapeHtml(label + (value ? " • " + value : "")) +
      "</span>" +
      "</div>" +
      '<span class="absolute inset-y-0 right-0 flex items-center pr-3 text-blue-600 group-not-aria-selected/option:hidden in-[el-selectedcontent]:hidden">' +
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" fill-rule="evenodd" /></svg>' +
      "</span>" +
      "</el-option>"
    );
  }

  function buildCheckAddressOptionHtml(address) {
    var displayName = String(
      (address && (address.label || address.displayName || address.name)) ||
        "Mailing Address",
    );
    var fullAddress = String(
      (address && (address.address || address.summary || "")) || "",
    );
    var iconSolid =
      '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none">' +
      '<path d="M16.25 2C16.6642 2 17 2.33579 17 2.75C17 3.16421 16.6642 3.5 16.25 3.5H16V16.5H16.25C16.6642 16.5 17 16.8358 17 17.25C17 17.6642 16.6642 18 16.25 18H12.75C12.3358 18 12 17.6642 12 17.25V14.75C12 14.3358 11.6642 14 11.25 14H8.75C8.33579 14 8 14.3358 8 14.75V17.25C8 17.6642 7.66421 18 7.25 18H3.75C3.33579 18 3 17.6642 3 17.25C3 16.8358 3.33579 16.5 3.75 16.5H4V3.5H3.75C3.33579 3.5 3 3.16421 3 2.75C3 2.33579 3.33579 2 3.75 2H16.25ZM7.5 9C7.22386 9 7 9.22386 7 9.5V10.5C7 10.7761 7.22386 11 7.5 11H8.5C8.77614 11 9 10.7761 9 10.5V9.5C9 9.22386 8.77614 9 8.5 9H7.5ZM11.5 9C11.2239 9 11 9.22386 11 9.5V10.5C11 10.7761 11.2239 11 11.5 11H12.5C12.7761 11 13 10.7761 13 10.5V9.5C13 9.22386 12.7761 9 12.5 9H11.5ZM7.5 5C7.22386 5 7 5.22386 7 5.5V6.5C7 6.77614 7.22386 7 7.5 7H8.5C8.77614 7 9 6.77614 9 6.5V5.5C9 5.22386 8.77614 5 8.5 5H7.5ZM11.5 5C11.2239 5 11 5.22386 11 5.5V6.5C11 6.77614 11.2239 7 11.5 7H12.5C12.7761 7 13 6.77614 13 6.5V5.5C13 5.22386 12.7761 5 12.5 5H11.5Z" fill="#6B7280" />' +
      "</svg>";

    return (
      '<el-option value="' +
      escapeHtml(String((address && address.id) || "")) +
      '" class="group/option relative block cursor-default select-none border-b border-gray-200 py-3 pr-4 pl-3 text-gray-900 aria-selected:bg-gray-100 focus:bg-gray-100 focus:outline-hidden dark:border-white/10 dark:text-white dark:aria-selected:bg-white/10 dark:focus:bg-white/10">' +
      '<div class="flex items-center gap-3">' +
      '<div class="shrink-0 text-gray-500 in-[el-selectedcontent]:text-gray-600 dark:text-gray-400 dark:in-[el-selectedcontent]:text-gray-400">' +
      iconSolid +
      "</div>" +
      '<div class="in-[el-selectedcontent]:hidden">' +
      '<span class="block truncate font-medium group-aria-selected/option:font-semibold">' +
      escapeHtml(displayName) +
      "</span>" +
      '<span class="block text-sm text-gray-500 dark:text-gray-400">' +
      escapeHtml(fullAddress) +
      "</span>" +
      "</div>" +
      '<span class="hidden in-[el-selectedcontent]:block truncate font-medium">' +
      escapeHtml(displayName) +
      "</span>" +
      "</div>" +
      '<span class="absolute inset-y-0 right-0 flex items-center pr-3 text-blue-600 group-not-aria-selected/option:hidden in-[el-selectedcontent]:hidden">' +
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" fill-rule="evenodd" /></svg>' +
      "</span>" +
      "</el-option>"
    );
  }

  function setSelectedContent(selectedEl, text, placeholder) {
    if (!selectedEl) return;
    if (!text) {
      selectedEl.innerHTML =
        '<span class="truncate font-normal text-gray-400 dark:text-gray-500">' +
        escapeHtml(placeholder || "Select") +
        "</span>";
      return;
    }
    selectedEl.innerHTML =
      '<span class="truncate font-medium">' + escapeHtml(text) + "</span>";
  }

  // Figma R2 Pay page (DyBC356t1jIcoPrKjf9Ra8, "2. ACH as MoP"): ACH, Cross-border,
  // Wire, Card, Check, SMART Disburse, SMART Exchange; unavailable ones (RTP) last.
  var PAY_METHOD_ORDER = [
    "ach",
    "cross_border",
    "wire",
    "card",
    "check",
    "smart_disburse",
    "smart_exchange",
    "rtp",
  ];

  function orderPayMethodItems(items) {
    var rank = function (item) {
      var idx = PAY_METHOD_ORDER.indexOf(String((item && item.id) || ""));
      return (item && item.available === false ? 100 : 0) + (idx < 0 ? 50 : idx);
    };
    return items.slice().sort(function (a, b) {
      return rank(a) - rank(b);
    });
  }

  function buildPayMethodOptionHtml(item) {
    var available = item.available !== false;
    var label = escapeHtml(item.label || "");
    if (!available) {
      return (
        '<el-option value="' +
        escapeHtml(String(item.id)) +
        '" disabled aria-disabled="true" class="flex cursor-not-allowed flex-col gap-1 border-b border-gray-200 bg-gray-100 px-4 py-2.5 select-none last:border-b-0 dark:border-white/10 dark:bg-white/5">' +
        '<div class="flex items-center gap-2">' +
        '<span class="text-sm leading-5 font-normal text-gray-500 dark:text-gray-400">' +
        label +
        "</span>" +
        '<span class="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs/4 font-medium border border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300">Not available</span>' +
        "</div>" +
        '<p class="text-sm leading-5 font-normal text-gray-400 dark:text-gray-500">Payment method is not available for this bank account. Please select another bank account or contact support for more information.</p>' +
        "</el-option>"
      );
    }
    var showIcon = item.id === "smart_disburse" || item.id === "smart_exchange";
    return (
      '<el-option value="' +
      escapeHtml(String(item.id)) +
      '" class="group/option flex cursor-pointer items-center gap-3 border-b border-gray-200 px-4 py-2.5 select-none last:border-b-0 hover:bg-gray-50 focus:bg-gray-50 focus:outline-hidden aria-selected:bg-gray-50 dark:border-white/10 dark:hover:bg-white/5 dark:focus:bg-white/5 dark:aria-selected:bg-white/5">' +
      (showIcon && item.icon
        ? '<span class="flex size-5 shrink-0 items-center justify-center">' +
          item.icon +
          "</span>"
        : "") +
      '<span class="flex min-w-0 flex-1 items-baseline gap-2">' +
      '<span class="truncate text-sm leading-5 font-medium text-gray-900 group-aria-selected/option:font-semibold dark:text-white">' +
      label +
      "</span>" +
      (item.meta
        ? '<span class="truncate text-sm leading-5 font-normal text-gray-500 dark:text-gray-400">' +
          escapeHtml(item.meta) +
          "</span>"
        : "") +
      "</span>" +
      (item.badge
        ? '<span class="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs/4 font-medium border border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-400 shrink-0 in-[el-selectedcontent]:hidden">' +
          escapeHtml(item.badge) +
          "</span>"
        : "") +
      "</el-option>"
    );
  }

  function initSelect(
    selectId,
    selectedId,
    optionsId,
    items,
    placeholder,
    onChange,
  ) {
    var selectedEl = document.getElementById(selectedId);
    var optionsEl = document.getElementById(optionsId);
    if (!selectedEl || !optionsEl) return function () {};

    var list = Array.isArray(items) ? items.slice() : [];
    optionsEl.innerHTML = list
      .map(function (item) {
        if (item.optionHtml) return item.optionHtml;
        return buildSimpleOptionHtml(
          String(item.id),
          item.label,
          item.subtitle,
          item.icon,
          item.selectedIcon,
        );
      })
      .join("");
    setSelectedContent(selectedEl, "", placeholder);

    function apply(id) {
      var normalizedId = String(id || "");
      var selected = null;
      for (var i = 0; i < list.length; i++) {
        if (String(list[i].id) === normalizedId) {
          selected = list[i];
          break;
        }
      }
      optionsEl.setAttribute(
        "data-selected-value",
        selected ? normalizedId : "",
      );
      optionsEl.querySelectorAll("el-option").forEach(function (opt) {
        if (
          String(opt.getAttribute("value") || "") === normalizedId &&
          selected
        )
          opt.setAttribute("aria-selected", "true");
        else opt.removeAttribute("aria-selected");
      });
      if (!selected) {
        setSelectedContent(selectedEl, "", placeholder);
        if (onChange) onChange(null);
        return;
      }
      var selectedHtml = buildSelectFilledContent(selected);
      if (selectedHtml) {
        selectedEl.innerHTML = selectedHtml;
      } else {
        setSelectedContent(selectedEl, selected.label, placeholder);
      }
      if (onChange) onChange(selected);
    }

    optionsEl.addEventListener("click", function (event) {
      var option = event.target.closest("el-option");
      if (!option || option.hasAttribute("disabled")) return;
      var optionValue = String(option.getAttribute("value") || "");
      var currentValue = String(
        optionsEl.getAttribute("data-selected-value") || "",
      );
      if (currentValue && optionValue === currentValue) {
        apply("");
        return;
      }
      apply(optionValue);
    });

    return apply;
  }

  function hideAllPaymentMethodPanels() {
    [
      "gp-pmc-payers-card",
      "gp-pmc-bank-account",
      "gp-pmc-paper-check",
      "gp-pmc-smart-disburse",
      "gp-pmc-smart-exchange",
    ].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.classList.add("hidden");
    });
    var detailsWrap = document.getElementById("gp-payment-method-details");
    if (detailsWrap) detailsWrap.classList.add("hidden");
    var bankDetails = document.getElementById("gp-pmc-bank-details");
    var checkDetails = document.getElementById("gp-pmc-check-details");
    var smartDisburseDetails = document.getElementById(
      "gp-pmc-smart-disburse-details",
    );
    var smartExchangeDetails = document.getElementById(
      "gp-pmc-smart-exchange-details",
    );
    if (bankDetails) bankDetails.classList.add("hidden");
    if (checkDetails) checkDetails.classList.add("hidden");
    if (smartDisburseDetails) smartDisburseDetails.classList.add("hidden");
    if (smartExchangeDetails) smartExchangeDetails.classList.add("hidden");
  }

  // Copy next to a revealed value = the shared copy button (OBModal.copyButton:
  // hover chip, "Copy"/"Copied" tooltip, green check). The wrapper span holds the
  // value (data-copy-source) and an empty [data-copy-slot] filled only while revealed.
  function setCopySlot(wrapId, visible, label) {
    var wrap = document.getElementById(wrapId);
    if (!wrap) return;
    var slot = wrap.querySelector("[data-copy-slot]");
    if (!slot) return;
    var valueEl = document.getElementById(wrap.getAttribute("data-copy-source") || "");
    var value = valueEl ? String(valueEl.textContent || "").trim() : "";
    var ok = visible && value && value !== "--" && window.OBModal && OBModal.copyButton;
    slot.innerHTML = ok ? OBModal.copyButton(label, value) : "";
    slot.classList.toggle("hidden", !ok);
  }

  function setBankCopyVisible(buttonId, visible) {
    var btn = document.getElementById(buttonId);
    if (!btn) return;
    var icon = btn.querySelector('[data-copy-icon="true"]');
    btn.setAttribute("data-copy-enabled", visible ? "true" : "false");
    if (visible) {
      btn.classList.remove("pointer-events-none");
      btn.classList.add(
        "cursor-pointer",
        "transition-colors",
        "hover:bg-gray-200",
        "dark:hover:bg-white/20",
      );
      if (icon) icon.classList.remove("hidden");
    } else {
      btn.classList.add("pointer-events-none");
      btn.classList.remove(
        "cursor-pointer",
        "transition-colors",
        "hover:bg-gray-200",
        "dark:hover:bg-white/20",
      );
      if (icon) icon.classList.add("hidden");
    }
  }

  function initBankRevealToggle(account) {
    var btn = document.getElementById("gp-pmc-reveal-btn");
    var acctEl = document.getElementById("gp-pmc-bank-acct");
    var routingEl = document.getElementById("gp-pmc-bank-routing");
    if (!btn || !acctEl || !routingEl) return;

    var revealed = false;
    function render() {
      var revealIcon = btn.querySelector('[data-icon="reveal"]');
      var hideIcon = btn.querySelector('[data-icon="hide"]');
      var txt = document.getElementById("gp-pmc-reveal-text");
      if (revealIcon) revealIcon.classList.toggle("hidden", revealed);
      if (hideIcon) hideIcon.classList.toggle("hidden", !revealed);
      if (txt) txt.textContent = revealed ? "Hide Details" : "Reveal Details";
      acctEl.textContent = revealed
        ? account.accountNumber || account.maskedAccount || "--"
        : account.maskedAccount || "--";
      routingEl.textContent = revealed
        ? account.routingNumber || account.maskedRouting || "--"
        : account.maskedRouting || "--";
      setCopySlot("gp-pmc-bank-acct-copy-btn", revealed, "account number");
      setCopySlot("gp-pmc-bank-routing-copy-btn", revealed, "routing number");
    }

    btn.onclick = function () {
      revealed = !revealed;
      render();
    };
    render();
  }

  function findPayeeProfile(payeesList, row) {
    var list = Array.isArray(payeesList) ? payeesList : [];
    var payeeId = row && row.payeeId ? String(row.payeeId) : "";
    if (payeeId) {
      for (var j = 0; j < list.length; j++) {
        if (list[j] && String(list[j].id) === payeeId) return list[j];
      }
    }
    for (var i = 0; i < list.length; i++) {
      if (list[i] && String(list[i].name) === String(row && row.payeeName))
        return list[i];
    }
    return null;
  }

  function getPayeesArray(payload) {
    if (Array.isArray(payload)) return payload;
    if (payload && Array.isArray(payload.data)) return payload.data;
    return [];
  }

  function normalizeMethods(profile, fallbackBanks, fallbackAddresses) {
    var methods =
      profile && profile.paymentMethods ? profile.paymentMethods : {};
    var ach =
      Array.isArray(methods.ach) && methods.ach.length
        ? methods.ach
        : (fallbackBanks || []).map(function (b, idx) {
            return {
              id: "ach-fallback-" + idx,
              label: b.displayName || b.bankName || "Bank",
              accountName:
                b.name ||
                (_payContext.row && _payContext.row.payeeName) ||
                "Payee",
              bankName: b.bankName || "Bank",
              maskedAccount:
                b.maskedAccount || getMaskedValue(b.accountNumber, 4),
              accountNumber: b.accountNumber || "",
              maskedRouting:
                b.maskedRouting || getMaskedValue(b.routingNumber, 4),
              routingNumber: b.routingNumber || "",
              address: b.address || "--",
            };
          });
    var wire = Array.isArray(methods.wire) ? methods.wire : [];
    var card =
      Array.isArray(methods.card) && methods.card.length
        ? methods.card
        : [
            {
              id: "card-fallback",
              label: "Visa •••• 5511",
              cardholderName: getMyCardholderName(),
              cardholderAddress: getMyCardholderAddress(),
            },
          ];
    var check = Array.isArray(methods.check) ? methods.check : [];
    var smartDisburse = Array.isArray(methods.smartDisburse)
      ? methods.smartDisburse
      : [];
    var smartExchange = Array.isArray(methods.smartExchange)
      ? methods.smartExchange
      : [];

    // Fallback addresses for check (if provided by data and check method exists)
    if (
      !check.length &&
      methods.check &&
      fallbackAddresses &&
      fallbackAddresses.length
    ) {
      fallbackAddresses.forEach(function (a, idx) {
        check.push({
          id: a.id || "check-fallback-" + idx,
          label: a.displayName || "Mailing Address",
          name:
            a.name || (_payContext.row && _payContext.row.payeeName) || "Payee",
          address: a.address || a.summary || "--",
        });
      });
    }
    smartDisburse = smartDisburse.map(function (profileEntry, idx) {
      var contactPerson = String(
        (profileEntry && profileEntry.contactPerson) ||
          profileEntry.label ||
          (_payContext.row && _payContext.row.payeeName) ||
          "Payee",
      );
      var contacts = Array.isArray(profileEntry && profileEntry.contacts)
        ? profileEntry.contacts
        : [];
      if (!contacts.length && profileEntry && profileEntry.destination) {
        contacts = [
          {
            id: String((profileEntry.id || "sd-contact-" + idx) + "-default"),
            type:
              String(profileEntry.channel || "").toLowerCase() === "sms"
                ? "phone"
                : "email",
            label: contactPerson,
            value: String(profileEntry.destination),
          },
        ];
      }
      return Object.assign({}, profileEntry, {
        contactPerson: contactPerson,
        contacts: contacts,
      });
    });
    smartExchange = smartExchange.map(function (profileEntry, idx) {
      var contactPerson = String(
        (profileEntry && profileEntry.contactPerson) ||
          profileEntry.label ||
          (_payContext.row && _payContext.row.payeeName) ||
          "Payee",
      );
      var contacts = Array.isArray(profileEntry && profileEntry.contacts)
        ? profileEntry.contacts
        : [];
      if (!contacts.length && profileEntry && profileEntry.destination) {
        contacts = [
          {
            id: String((profileEntry.id || "sx-contact-" + idx) + "-default"),
            type:
              String(profileEntry.channel || "").toLowerCase() === "sms"
                ? "phone"
                : "email",
            label: contactPerson,
            value: String(profileEntry.destination),
          },
        ];
      }
      return Object.assign({}, profileEntry, {
        contactPerson: contactPerson,
        contacts: contacts,
      });
    });

    return {
      ach: ach,
      wire: wire,
      card: card,
      check: check,
      smartDisburse: smartDisburse,
      smartExchange: smartExchange,
    };
  }

  function getSmartDisburseContactIcon(type) {
    var kind = String(type || "").toLowerCase();
    if (kind === "phone" || kind === "sms") {
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="size-5"><path d="M10.5 18.75a.75.75 0 0 0 0 1.5h3a.75.75 0 0 0 0-1.5h-3Z" /><path fill-rule="evenodd" d="M8.625.75A3.375 3.375 0 0 0 5.25 4.125v15.75a3.375 3.375 0 0 0 3.375 3.375h6.75a3.375 3.375 0 0 0 3.375-3.375V4.125A3.375 3.375 0 0 0 15.375.75h-6.75ZM7.5 4.125C7.5 3.504 8.004 3 8.625 3H9.75v.375c0 .621.504 1.125 1.125 1.125h2.25c.621 0 1.125-.504 1.125-1.125V3h1.125c.621 0 1.125.504 1.125 1.125v15.75c0 .621-.504 1.125-1.125 1.125h-6.75A1.125 1.125 0 0 1 7.5 19.875V4.125Z" clip-rule="evenodd" /></svg>';
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" class="size-5"><path d="M1.5 8.67v8.58a3 3 0 0 0 3 3h15a3 3 0 0 0 3-3V8.67l-8.928 5.493a3 3 0 0 1-3.144 0L1.5 8.67Z" /><path d="M22.5 6.908V6.75a3 3 0 0 0-3-3h-15a3 3 0 0 0-3 3v.158l9.714 5.978a1.5 1.5 0 0 0 1.572 0L22.5 6.908Z" /></svg>';
  }

  function buildSmartDisburseContactOptionHtml(contact) {
    var id = String((contact && contact.id) || "");
    var label = String(
      (contact && contact.label) ||
        (contact && contact.contactPerson) ||
        "Contact",
    );
    var value = String(
      (contact && contact.value) || (contact && contact.destination) || "",
    );
    var icon = getSmartDisburseContactIcon(contact && contact.type);
    var isTestContact = !!(contact && contact.source === "master_allowlist");
    var iconClasses = isTestContact
      ? "shrink-0 text-blue-600 dark:text-blue-400"
      : "shrink-0 text-gray-500 dark:text-gray-400";
    return (
      '<button type="button" data-contact-id="' +
      escapeHtml(id) +
      '" class="group/option relative block w-full cursor-pointer select-none border-b border-gray-200 py-3 pr-4 pl-3 text-left text-gray-900 hover:bg-gray-100 focus:bg-gray-100 focus:outline-hidden dark:border-white/10 dark:text-white dark:hover:bg-white/10 dark:focus:bg-white/10">' +
      '<div class="flex items-center gap-3">' +
      '<div class="' +
      iconClasses +
      '">' +
      icon +
      "</div>" +
      "<div>" +
      '<span class="block truncate font-medium">' +
      escapeHtml(label) +
      "</span>" +
      '<span class="block text-sm text-gray-500 dark:text-gray-400">' +
      escapeHtml(value) +
      "</span>" +
      "</div>" +
      "</div>" +
      "</button>"
    );
  }

  function collectSmartDisburseContacts(smartDisburseProfiles) {
    var profiles = Array.isArray(smartDisburseProfiles)
      ? smartDisburseProfiles
      : [];
    var contacts = [];
    var seen = {};
    profiles.forEach(function (profile) {
      var profileContacts = Array.isArray(profile && profile.contacts)
        ? profile.contacts
        : [];
      if (!profileContacts.length && profile) {
        profileContacts = [
          {
            id: String(profile.id || "sd-contact") + "-fallback",
            type:
              String(profile.channel || "").toLowerCase() === "sms"
                ? "phone"
                : "email",
            label:
              profile.contactPerson ||
              profile.label ||
              (_payContext.row && _payContext.row.payeeName) ||
              "Contact",
            value: profile.destination || "--",
          },
        ];
      }
      profileContacts.forEach(function (entry, idx) {
        var value = String(
          (entry && (entry.value || entry.destination)) || "",
        ).trim();
        if (!value || value === "--") return;
        var key = String(value).trim().toLowerCase();
        if (seen[key]) return;
        seen[key] = true;
        contacts.push(
          Object.assign({}, entry, {
            id: String(
              (entry && entry.id) || (profile.id || "sd") + "-contact-" + idx,
            ),
          }),
        );
      });
    });
    _allowedTestEmails.forEach(function (email, idx) {
      var value = String(email || "")
        .trim()
        .toLowerCase();
      if (!value || seen[value]) return;
      seen[value] = true;
      contacts.push({
        id: "master-allow-email-" + idx,
        type: "email",
        label: value,
        value: value,
        source: "master_allowlist",
      });
    });
    return contacts;
  }

  function getNonMasterAllowlistContacts(list) {
    return (Array.isArray(list) ? list : []).filter(function (contact) {
      return !(contact && contact.source === "master_allowlist");
    });
  }

  function initDestinationTypeahead(config, contacts) {
    var combo = document.getElementById(config.comboboxId);
    var tokenHost = document.getElementById(config.tokensId);
    var input = document.getElementById(config.inputId);
    var list = document.getElementById(config.listId);
    if (!combo || !tokenHost || !input || !list) return;

    var allContacts = Array.isArray(contacts) ? contacts.slice() : [];
    var tokens = [];
    var isReadOnly = isConfirmedPayableRow(_payContext.row);

    function startsWith(value, query) {
      return (
        String(value || "")
          .toLowerCase()
          .indexOf(String(query || "").toLowerCase()) === 0
      );
    }

    function filterContacts(query) {
      var q = String(query || "").trim();
      if (!q) return allContacts.slice();
      return allContacts.filter(function (contact) {
        var label = String((contact && contact.label) || "");
        var val = String(
          (contact && (contact.value || contact.destination)) || "",
        );
        return startsWith(label, q) || startsWith(val, q);
      });
    }

    function tokenText(token) {
      return String(
        (token && (token.value || token.destination || token.label)) || "",
      );
    }

    function tokenDisplayText(token) {
      var label = String((token && token.label) || "").trim();
      var value = tokenText(token).trim();
      if (label && value && label !== value) return label + " · " + value;
      return value || label;
    }

    function tokenKey(token) {
      return tokenText(token).toLowerCase();
    }

    function setInputWeight() {
      if (String(input.value || "").trim())
        input.classList.replace("font-normal", "font-medium");
      else input.classList.replace("font-medium", "font-normal");
    }

    function renderTokens() {
      tokenHost.innerHTML = tokens
        .map(function (token, idx) {
          var tokenValue = String(
            (token && (token.value || token.destination || token.label)) || "",
          )
            .trim()
            .toLowerCase();
          var isAllowed = _allowedTestEmails.indexOf(tokenValue) !== -1;
          var badgeClass = isAllowed
            ? "border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-400"
            : "border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300";
          return (
            "" +
            '<span data-token-label="' +
            escapeHtml(String((token && token.label) || "")) +
            '" data-token-value="' +
            escapeHtml(
              String(
                (token && (token.value || token.destination || token.label)) ||
                  "",
              ),
            ) +
            '" data-token-type="' +
            escapeHtml(String((token && token.type) || "")) +
            '" class="inline-flex items-center gap-1 rounded px-2 py-0.5 text-sm/5 font-medium border max-w-full ' +
            badgeClass +
            '">' +
            '  <span class="truncate">' +
            escapeHtml(tokenDisplayText(token)) +
            "</span>" +
            (isReadOnly
              ? ""
              : '  <button type="button" data-token-remove="' +
                idx +
                '" class="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm ' +
                (isAllowed
                  ? "text-blue-500 hover:bg-blue-200 hover:text-blue-700 dark:text-blue-300 dark:hover:bg-blue-500/20 dark:hover:text-blue-200"
                  : "text-gray-500 hover:bg-gray-200 hover:text-gray-700 dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-gray-200") +
                ' cursor-pointer" aria-label="Remove destination">' +
                '    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-3.5"><path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z"/></svg>' +
                "  </button>") +
            "</span>"
          );
        })
        .join("");
      combo.setAttribute("data-token-count", String(tokens.length));
      input.placeholder = isReadOnly
        ? ""
        : tokens.length
          ? ""
          : config.placeholder || "Choose destination";
      input.classList.toggle("hidden", isReadOnly);
      input.disabled = !!isReadOnly;
      input.readOnly = !!isReadOnly;
      if (isReadOnly) {
        input.value = "";
        combo.classList.add("min-h-0");
        combo.classList.remove("min-h-[38px]");
      } else {
        combo.classList.remove("min-h-0");
        combo.classList.add("min-h-[38px]");
      }
      updatePayStepStates();
    }

    function addToken(token) {
      if (!token) return;
      var key = tokenKey(token);
      for (var i = 0; i < tokens.length; i++) {
        if (tokenKey(tokens[i]) === key) return;
      }
      tokens.push(token);
      renderTokens();
    }

    function addFreeToken(rawText) {
      var text = String(rawText || "").trim();
      if (!text) return;
      addToken({
        id: "custom-" + Date.now(),
        label: "",
        value: text,
        type: "custom",
      });
    }

    function renderList(query) {
      var items = filterContacts(query);
      if (!items.length) {
        list.innerHTML =
          '<div class="px-3 py-2 text-sm text-gray-500 dark:text-gray-400">No saved destinations</div>';
        list.classList.remove("hidden");
        return;
      }
      list.innerHTML = items
        .map(function (contact) {
          return buildSmartDisburseContactOptionHtml(contact);
        })
        .join("");
      list.classList.remove("hidden");
    }

    function commitSelectedContact(id) {
      var selected = null;
      allContacts.forEach(function (contact) {
        if (String(contact.id) === String(id)) selected = contact;
      });
      if (!selected) return;
      addToken(selected);
      input.value = "";
      list.classList.add("hidden");
      setInputWeight();
    }

    list.onmousedown = function (event) {
      var option = event.target.closest("[data-contact-id]");
      if (!option) return;
      // Commit selection before input blur can hide the list.
      event.preventDefault();
      commitSelectedContact(
        String(option.getAttribute("data-contact-id") || ""),
      );
      input.focus();
    };

    list.onclick = function () {
      // Selection is handled on mousedown to avoid blur timing issues.
    };

    tokenHost.onclick = function (event) {
      if (isReadOnly) return;
      var removeBtn = event.target.closest("[data-token-remove]");
      if (!removeBtn) return;
      var idx = Number(removeBtn.getAttribute("data-token-remove"));
      if (isNaN(idx) || idx < 0 || idx >= tokens.length) return;
      tokens.splice(idx, 1);
      renderTokens();
      input.focus();
    };

    input.onfocus = function () {
      if (isReadOnly) return;
      renderList(input.value);
    };

    input.oninput = function () {
      if (isReadOnly) return;
      setInputWeight();
      renderList(input.value);
      updatePayStepStates();
    };

    input.onkeydown = function (event) {
      if (isReadOnly) return;
      if (
        (event.key === "Enter" || event.key === "," || event.key === "Tab") &&
        String(input.value || "").trim()
      ) {
        event.preventDefault();
        addFreeToken(input.value);
        input.value = "";
        setInputWeight();
        renderList("");
        return;
      }
      if (
        event.key === "Backspace" &&
        !String(input.value || "").trim() &&
        tokens.length
      ) {
        tokens.pop();
        renderTokens();
      }
    };

    input.onblur = function () {
      if (isReadOnly) {
        list.classList.add("hidden");
        return;
      }
      window.setTimeout(function () {
        if (String(input.value || "").trim()) {
          addFreeToken(input.value);
          input.value = "";
          setInputWeight();
        }
        list.classList.add("hidden");
      }, 120);
    };

    input.value = "";
    tokens = [];
    setInputWeight();
    renderTokens();
    list.classList.add("hidden");

    return {
      setTokens: function (nextTokens) {
        tokens = (Array.isArray(nextTokens) ? nextTokens : [])
          .map(function (token, idx) {
            var value = String(
              (token && (token.value || token.destination || token.label)) ||
                "",
            ).trim();
            if (!value) return null;
            return {
              id: String((token && token.id) || "saved-token-" + idx),
              label: String((token && token.label) || "").trim(),
              value: value,
              type:
                String((token && token.type) || "").trim() ||
                (value.indexOf("@") !== -1 ? "email" : "custom"),
            };
          })
          .filter(Boolean);
        input.value = "";
        setInputWeight();
        renderTokens();
        list.classList.add("hidden");
      },
    };
  }

  function initSmartDisburseTypeahead(contacts) {
    return initDestinationTypeahead(
      {
        comboboxId: "pp-smart-disburse-contact-combobox",
        tokensId: "pp-smart-disburse-contact-tokens",
        inputId: "pp-smart-disburse-contact-input",
        listId: "pp-smart-disburse-contact-list",
        placeholder: "Choose destination",
      },
      contacts,
    );
  }

  function initSmartExchangeTypeahead(contacts) {
    return initDestinationTypeahead(
      {
        comboboxId: "pp-smart-exchange-contact-combobox",
        tokensId: "pp-smart-exchange-contact-tokens",
        inputId: "pp-smart-exchange-contact-input",
        listId: "pp-smart-exchange-contact-list",
        placeholder: "Choose destination",
      },
      contacts,
    );
  }

  function initCardDeliveryTypeahead(contacts) {
    return initDestinationTypeahead(
      {
        comboboxId: "pp-card-delivery-contact-combobox",
        tokensId: "pp-card-delivery-contact-tokens",
        inputId: "pp-card-delivery-contact-input",
        listId: "pp-card-delivery-contact-list",
        placeholder: "Email address or phone number",
      },
      contacts,
    );
  }

  function initCardDeliveryTypeahead(contacts) {
    return initDestinationTypeahead(
      {
        comboboxId: "pp-card-delivery-contact-combobox",
        tokensId: "pp-card-delivery-contact-tokens",
        inputId: "pp-card-delivery-contact-input",
        listId: "pp-card-delivery-contact-list",
        placeholder: "Email address or phone number",
      },
      contacts,
    );
  }

  function initPaymentMethodFlow(
    payeesList,
    row,
    fallbackBanks,
    fallbackAddresses,
    cardsData,
  ) {
    var detailsWrap = document.getElementById("gp-payment-method-details");
    if (!detailsWrap) return;
    _payContext.row = row || null;
    _payContext.payeeProfile = findPayeeProfile(payeesList, row);
    _cardFundingState.cards = getStoredCardsDataset(cardsData);
    var normalized = normalizeMethods(
      _payContext.payeeProfile,
      fallbackBanks,
      fallbackAddresses,
    );
    var isReadyToPay =
      String((row && row.status) || "").toLowerCase() === "ready_to_pay";
    var savedState = reconcileSavedPayPageState(
      row,
      getSavedPayPageState(row) ||
        (!isReadyToPay
          ? buildFallbackPaidPayPageState(row, normalized, fallbackBanks)
          : null),
    );
    bindSmartTestEmailButton("smart_disburse");
    bindSmartTestEmailButton("smart_exchange");
    getTokenServiceConfig()
      .catch(function () {
        return null;
      })
      .finally(function () {
        updatePayStepStates();
      });

    function applyBankRecipientSelection(
      accounts,
      bankSelContent,
      bankOpts,
      selectedId,
      placeholder,
    ) {
      var normalizedId = String(selectedId || "");
      var selected = null;
      (Array.isArray(accounts) ? accounts : []).forEach(function (account) {
        if (String(account.id) === normalizedId) selected = account;
      });
      bankOpts.setAttribute(
        "data-selected-value",
        selected ? normalizedId : "",
      );
      bankOpts.querySelectorAll("el-option").forEach(function (el) {
        if (String(el.getAttribute("value") || "") === normalizedId && selected)
          el.setAttribute("aria-selected", "true");
        else el.removeAttribute("aria-selected");
      });
      if (!selected) {
        setSelectedContent(bankSelContent, "", placeholder);
        var hiddenDetails = document.getElementById("gp-pmc-bank-details");
        if (hiddenDetails) hiddenDetails.classList.add("hidden");
        return;
      }
      bankSelContent.innerHTML = buildSelectedBankContent({
        displayName: selected.label || selected.bankName || "Bank Account",
        bankName: selected.bankName || "",
        last4: getAccountLast4(selected),
        accountNumber: selected.accountNumber || "",
        maskedAccount: selected.maskedAccount || "",
        hideAmount: true,
      });
      setText(
        "gp-pmc-bank-name-val",
        selected.accountName || _payContext.row.payeeName,
      );
      setText("gp-pmc-bank-acct", selected.maskedAccount);
      setText("gp-pmc-bank-routing", selected.maskedRouting);
      setText("gp-pmc-bank-address", selected.address);
      var details = document.getElementById("gp-pmc-bank-details");
      if (details) details.classList.remove("hidden");
      initBankRevealToggle(selected);
    }

    function applyCardSelection(
      cardOpts,
      cardContent,
      selectedId,
      cardSearchInput,
    ) {
      var normalizedId = String(selectedId || "");
      var selected = null;
      _cardFundingState.cards.forEach(function (card) {
        if (String(card.id) === normalizedId) selected = card;
      });
      cardOpts.setAttribute(
        "data-selected-value",
        selected ? normalizedId : "",
      );
      cardOpts.querySelectorAll("el-option").forEach(function (el) {
        if (String(el.getAttribute("value") || "") === normalizedId && selected)
          el.setAttribute("aria-selected", "true");
        else el.removeAttribute("aria-selected");
      });
      if (!selected) {
        setSelectedContent(cardContent, "", "Select a card");
        _cardFundingState.cardSource = "";
        _cardFundingState.selectedCardId = "";
        _cardFundingState.pendingNewCard = null;
        _cardFundingState.fundingMethod = "";
        _cardFundingState.fundingAmount = "";
        renderCardFundingMethodOptions();
        syncFundingAmountInput();
        renderCardBalanceSummary();
        return;
      }
      _cardFundingState.pendingNewCard = null;
      _cardFundingState.cardSource = "existing";
      _cardFundingState.selectedCardId = String(selected.id || "");
      cardContent.innerHTML = buildCardSelectContent(selected);
      if (cardContent) cardContent.classList.remove("hidden");
      if (
        _cardFundingState.fundingMethod === "spend_balance" &&
        selected.currentBalance < getCurrentPayableAmountNumber()
      ) {
        _cardFundingState.fundingMethod = "";
      }
      renderCardFundingMethodOptions();
      syncFundingAmountInput();
      renderCardBalanceSummary();
    }

    function syncCardSendingMethodDetails() {
      var deliveryDetails = document.getElementById("pp-card-delivery-details");
      if (!deliveryDetails) return;
      deliveryDetails.classList.toggle(
        "hidden",
        String(_cardFundingState.sendingMethod || "") !== "delivery_website",
      );
    }

    function syncCardSendingMethodDetails() {
      var deliveryDetails = document.getElementById("pp-card-delivery-details");
      if (deliveryDetails) {
        deliveryDetails.classList.toggle(
          "hidden",
          String(_cardFundingState.sendingMethod || "") !== "delivery_website",
        );
      }
      var displayDetails = document.getElementById("pp-card-display-details");
      if (displayDetails) {
        displayDetails.classList.toggle(
          "hidden",
          String(_cardFundingState.sendingMethod || "") !== "display_details",
        );
      }
    }

    function applyCheckSelection(checkSelContent, checkOpts, selectedId) {
      var normalizedId = String(selectedId || "");
      var selected = null;
      normalized.check.forEach(function (entry) {
        if (String(entry.id) === normalizedId) selected = entry;
      });
      checkOpts.setAttribute(
        "data-selected-value",
        selected ? normalizedId : "",
      );
      checkOpts.querySelectorAll("el-option").forEach(function (el) {
        if (String(el.getAttribute("value") || "") === normalizedId && selected)
          el.setAttribute("aria-selected", "true");
        else el.removeAttribute("aria-selected");
      });
      if (!selected) {
        setSelectedContent(checkSelContent, "", "Select mailing address");
        var emptyDetails = document.getElementById("gp-pmc-check-details");
        if (emptyDetails) emptyDetails.classList.add("hidden");
        var emptyFields = document.getElementById("gp-pmc-check-fields");
        if (emptyFields) emptyFields.classList.add("hidden");
        return;
      }
      checkSelContent.innerHTML = buildSelectFilledContent({
        label:
          selected.label ||
          selected.displayName ||
          selected.name ||
          "Mailing Address",
        icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M16.25 2C16.6642 2 17 2.33579 17 2.75C17 3.16421 16.6642 3.5 16.25 3.5H16V16.5H16.25C16.6642 16.5 17 16.8358 17 17.25C17 17.6642 16.6642 18 16.25 18H12.75C12.3358 18 12 17.6642 12 17.25V14.75C12 14.3358 11.6642 14 11.25 14H8.75C8.33579 14 8 14.3358 8 14.75V17.25C8 17.6642 7.66421 18 7.25 18H3.75C3.33579 18 3 17.6642 3 17.25C3 16.8358 3.33579 16.5 3.75 16.5H4V3.5H3.75C3.33579 3.5 3 3.16421 3 2.75C3 2.33579 3.33579 2 3.75 2H16.25ZM7.5 9C7.22386 9 7 9.22386 7 9.5V10.5C7 10.7761 7.22386 11 7.5 11H8.5C8.77614 11 9 10.7761 9 10.5V9.5C9 9.22386 8.77614 9 8.5 9H7.5ZM11.5 9C11.2239 9 11 9.22386 11 9.5V10.5C11 10.7761 11.2239 11 11.5 11H12.5C12.7761 11 13 10.7761 13 10.5V9.5C13 9.22386 12.7761 9 12.5 9H11.5ZM7.5 5C7.22386 5 7 5.22386 7 5.5V6.5C7 6.77614 7.22386 7 7.5 7H8.5C8.77614 7 9 6.77614 9 6.5V5.5C9 5.22386 8.77614 5 8.5 5H7.5ZM11.5 5C11.2239 5 11 5.22386 11 5.5V6.5C11 6.77614 11.2239 7 11.5 7H12.5C12.7761 7 13 6.77614 13 6.5V5.5C13 5.22386 12.7761 5 12.5 5H11.5Z" fill="#6B7280" /></svg>',
        selectedIcon:
          '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M16.25 2C16.6642 2 17 2.33579 17 2.75C17 3.16421 16.6642 3.5 16.25 3.5H16V16.5H16.25C16.6642 16.5 17 16.8358 17 17.25C17 17.6642 16.6642 18 16.25 18H12.75C12.3358 18 12 17.6642 12 17.25V14.75C12 14.3358 11.6642 14 11.25 14H8.75C8.33579 14 8 14.3358 8 14.75V17.25C8 17.6642 7.66421 18 7.25 18H3.75C3.33579 18 3 17.6642 3 17.25C3 16.8358 3.33579 16.5 3.75 16.5H4V3.5H3.75C3.33579 3.5 3 3.16421 3 2.75C3 2.33579 3.33579 2 3.75 2H16.25ZM7.5 9C7.22386 9 7 9.22386 7 9.5V10.5C7 10.7761 7.22386 11 7.5 11H8.5C8.77614 11 9 10.7761 9 10.5V9.5C9 9.22386 8.77614 9 8.5 9H7.5ZM11.5 9C11.2239 9 11 9.22386 11 9.5V10.5C11 10.7761 11.2239 11 11.5 11H12.5C12.7761 11 13 10.7761 13 10.5V9.5C13 9.22386 12.7761 9 12.5 9H11.5ZM7.5 5C7.22386 5 7 5.22386 7 5.5V6.5C7 6.77614 7.22386 7 7.5 7H8.5C8.77614 7 9 6.77614 9 6.5V5.5C9 5.22386 8.77614 5 8.5 5H7.5ZM11.5 5C11.2239 5 11 5.22386 11 5.5V6.5C11 6.77614 11.2239 7 11.5 7H12.5C12.7761 7 13 6.77614 13 6.5V5.5C13 5.22386 12.7761 5 12.5 5H11.5Z" fill="#6B7280" /></svg>',
      });
      setText("gp-pmc-check-name", selected.name || _payContext.row.payeeName);
      setText("gp-pmc-check-address", selected.address || "--");
      populateCheckDetails(selected);
      if (savedState) {
        setInputValue(
          "gp-pmc-check-attention",
          savedState.checkAttention || "",
        );
        setInputValue(
          "gp-pmc-check-attention-mobile",
          savedState.checkAttention || "",
        );
        setInputValue(
          "gp-pmc-check-print-date",
          savedState.checkPrintDate || "",
        );
        setInputValue(
          "gp-pmc-check-print-date-mobile",
          savedState.checkPrintDate || "",
        );
        setInputValue("gp-pmc-check-memo", savedState.checkMemo || "");
        setInputValue("gp-pmc-check-memo-mobile", savedState.checkMemo || "");
      }
      var details = document.getElementById("gp-pmc-check-details");
      if (details) details.classList.remove("hidden");
      var fields = document.getElementById("gp-pmc-check-fields");
      if (fields) fields.classList.remove("hidden");
    }

    var methodItems = [];
    methodItems.push({
        id: "smart_disburse",
        available: normalized.smartDisburse.length > 0,
        label: "SMART Disburse",
        subtitle: "Send a disbursement choice to payee",
        icon: SD_METHOD_ICON,
        selectedIcon: SD_METHOD_ICON,
      });
    {
      methodItems.push({
        id: "smart_exchange",
        available: !!(
          _payContext.payeeProfile &&
          _payContext.payeeProfile.smartExchangeEnabled &&
          normalized.smartExchange.length
        ),
        label: "SMART Exchange",
        subtitle: "Pay inside SMART Exchange",
        icon: SX_METHOD_ICON,
        selectedIcon: SX_METHOD_ICON,
      });
    }
    methodItems.push({
        id: "ach",
        available: normalized.ach.length > 0,
        label: "ACH",
        meta: "(1-3 business days)",
        badge: "Recommended",
        subtitle: "Typically processed in 1-3 business days",
        icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M12 21V12.75M15.75 21V12.75M8.25 21V12.75M3 9L12 3L21 9M19.5 21V10.3325C17.0563 9.94906 14.5514 9.75 12 9.75C9.44861 9.75 6.94372 9.94906 4.5 10.3325V21M3 21H21M12 6.75H12.0075V6.7575H12V6.75Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      });
    methodItems.push({
        id: "wire",
        available: normalized.wire.length > 0,
        label: "Wire",
        meta: "(Same business day)",
        subtitle: "Fast bank-to-bank transfer",
        icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M12 21V12.75M15.75 21V12.75M8.25 21V12.75M3 9L12 3L21 9M19.5 21V10.3325C17.0563 9.94906 14.5514 9.75 12 9.75C9.44861 9.75 6.94372 9.94906 4.5 10.3325V21M3 21H21M12 6.75H12.0075V6.7575H12V6.75Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      });
    methodItems.push({
        id: "card",
        available: _cardFundingState.cards.length > 0,
        label: "Pay with Card",
        subtitle: "No bank account details required",
        icon: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M2.25 8.25H21.75M2.25 9H21.75M5.25 14.25H11.25M5.25 16.5H8.25M21.75 11V6.75C21.75 5.50736 20.7426 4.5 19.5 4.5H4.5C3.25736 4.5 2.25 5.50736 2.25 6.75V17.25C2.25 18.4926 3.25736 19.5 4.5 19.5H14M19.5 19.75L19.8942 18.5673C20.1182 17.8954 20.6454 17.3682 21.3173 17.1442L22.5 16.75L21.3173 16.3558C20.6454 16.1318 20.1182 15.6046 19.8942 14.9327L19.5 13.75L19.1058 14.9327C18.8818 15.6046 18.3546 16.1318 17.6827 16.3558L16.5 16.75L17.6827 17.1442C18.3546 17.3682 18.8818 17.8954 19.1058 18.5673L19.5 19.75Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
      });
    methodItems.push({
        id: "check",
        available: normalized.check.length > 0,
        label: "Check",
        meta: "(Slowest)",
        subtitle: "Slowest form of payment (approximately 7-10 days)",
      });
    methodItems.push({
      id: "rtp",
      available: false,
      label: "RTP",
    });

    // Same rule as ensureMethodItemPresent: the row's own SMART method is
    // always offered, even without payee data.
    var rowMethodId = String(inferRowMethodType(row) || "").toLowerCase();
    methodItems.forEach(function (item, idx) {
      if (
        item.id === rowMethodId &&
        item.available === false &&
        (rowMethodId === "smart_disburse" || rowMethodId === "smart_exchange")
      ) {
        item.available = true;
        methodItems.unshift(methodItems.splice(idx, 1)[0]);
      }
    });
    // Original (pre-sort) order of selectable methods; the auto-pick below
    // relies on it.
    var availableMethodItems = methodItems.filter(function (item) {
      return item.available !== false;
    });
    methodItems = orderPayMethodItems(methodItems);
    methodItems.forEach(function (item) {
      item.optionHtml = buildPayMethodOptionHtml(item);
      item.hideSelectedIcon =
        item.id !== "smart_disburse" && item.id !== "smart_exchange";
    });

    var applyMethod = initSelect(
      "pp-pay-method-select",
      "pp-pay-method-selected",
      "pp-pay-method-options",
      methodItems,
      "Select payment method",
      function (item) {
        hideAllPaymentMethodPanels();
        if (!item) {
          updatePayStepStates();
          return;
        }
        detailsWrap.classList.remove("hidden");

        if (item.id === "ach" || item.id === "wire") {
          var panel = document.getElementById("gp-pmc-bank-account");
          if (panel) panel.classList.remove("hidden");
          var accounts = item.id === "wire" ? normalized.wire : normalized.ach;
          var bankSel = document.getElementById("gp-bank-account-select");
          var bankSelContent = bankSel
            ? bankSel.querySelector("el-selectedcontent")
            : null;
          var bankOpts = bankSel ? bankSel.querySelector("el-options") : null;
          if (bankSelContent && bankOpts) {
            bankOpts.innerHTML = accounts
              .map(function (a) {
                return buildPayeeBankOptionHtml(a);
              })
              .join("");
            setSelectedContent(
              bankSelContent,
              "",
              item.id === "wire"
                ? "Select wire destination"
                : "Select bank account",
            );
            bankOpts.onclick = function (ev) {
              var opt = ev.target.closest("el-option");
              if (!opt) return;
              var optionValue = String(opt.getAttribute("value") || "");
              var currentValue = String(
                bankOpts.getAttribute("data-selected-value") || "",
              );
              if (currentValue && optionValue === currentValue) {
                applyBankRecipientSelection(
                  accounts,
                  bankSelContent,
                  bankOpts,
                  "",
                  item.id === "wire"
                    ? "Select wire destination"
                    : "Select bank account",
                );
                updatePayStepStates();
                return;
              }
              applyBankRecipientSelection(
                accounts,
                bankSelContent,
                bankOpts,
                optionValue,
                item.id === "wire"
                  ? "Select wire destination"
                  : "Select bank account",
              );
              updatePayStepStates();
            };
            var bankSelectionId =
              savedState &&
              savedState.methodId === item.id &&
              savedState.bankAccountId
                ? savedState.bankAccountId
                : String(
                    (
                      getDeterministicListItem(
                        accounts,
                        row,
                        item.id === "wire" ? 41 : 37,
                      ) || {}
                    ).id || "",
                  );
            if (bankSelectionId) {
              applyBankRecipientSelection(
                accounts,
                bankSelContent,
                bankOpts,
                bankSelectionId,
                item.id === "wire"
                  ? "Select wire destination"
                  : "Select bank account",
              );
            }
          }
          updatePayStepStates();
          return;
        }

        if (item.id === "card") {
          var cardPanel = document.getElementById("gp-pmc-payers-card");
          if (cardPanel) cardPanel.classList.remove("hidden");
          var cardSel = document.getElementById("pp-pay-card-select");
          var cardContent = document.getElementById("pp-pay-card-selected");
          var cardOpts = document.getElementById("pp-pay-card-options");
          var fundingInput = document.getElementById("pp-card-funding-amount");
          var createdLabel = document.getElementById("pp-card-created-label");
          var sourceInputs = cardPanel.querySelectorAll(
            'input[name="pp-card-source"]',
          );
          var cardDeliveryContacts = collectSmartDisburseContacts(
            [].concat(
              normalized.smartExchange || [],
              normalized.smartDisburse || [],
            ),
          );
          var cardDeliveryApi = initCardDeliveryTypeahead(cardDeliveryContacts);
          if (cardSel && cardContent && cardOpts) {
            _cardFundingState.cardSource =
              savedState && savedState.methodId === "card" && savedState.cardId
                ? "existing"
                : "";
            _cardFundingState.sendingMethod =
              savedState &&
              savedState.methodId === "card" &&
              savedState.cardSendingMethod
                ? String(savedState.cardSendingMethod)
                : !isReadyToPay
                  ? "on_file"
                  : "on_file";
            _cardFundingState.fundingMethod =
              savedState &&
              savedState.methodId === "card" &&
              savedState.cardFundingMethod
                ? String(savedState.cardFundingMethod).replace(
                    "match_payment",
                    "add_funds",
                  )
                : !isReadyToPay
                  ? "add_funds"
                  : "";
            _cardFundingState.fundingMatch =
              !!savedState &&
              savedState.methodId === "card" &&
              (savedState.cardFundingMatch === true ||
                String(savedState.cardFundingMethod || "") === "match_payment");
            _cardFundingState.fundingAmount =
              savedState &&
              savedState.methodId === "card" &&
              savedState.cardFundingAmount
                ? String(savedState.cardFundingAmount)
                : !isReadyToPay
                  ? formatMoneyInputValue(getCurrentPayableAmountNumber())
                  : "";
            renderCardOptionsList(cardOpts, "");
            setSelectedContent(cardContent, "", "Select a card");
            cardOpts.onclick = function (ev) {
              if (ev.target.closest("[data-card-create-new]")) {
                // Same path as the (hidden) "Create New Card" source radio.
                hideCardOptionsPopover(cardOpts);
                var newSourceInput = document.getElementById(
                  "pp-card-source-new",
                );
                if (newSourceInput && !newSourceInput.disabled) {
                  newSourceInput.checked = true;
                  if (typeof newSourceInput.onchange === "function")
                    newSourceInput.onchange();
                }
                return;
              }
              var opt = ev.target.closest("el-option");
              if (!opt) return;
              var optionValue = String(opt.getAttribute("value") || "");
              var currentValue = String(
                cardOpts.getAttribute("data-selected-value") || "",
              );
              if (currentValue && optionValue === currentValue) {
                applyCardSelection(cardOpts, cardContent, "");
                updatePayStepStates();
                return;
              }
              applyCardSelection(cardOpts, cardContent, optionValue);
              updatePayStepStates();
            };
            sourceInputs.forEach(function (input) {
              input.checked = input.value === _cardFundingState.cardSource;
              input.onchange = function () {
                if (!input.checked) return;
                _cardFundingState.cardSource = String(input.value || "");
                _cardFundingState.selectedCardId = "";
                _cardFundingState.pendingNewCard = null;
                _cardFundingState.fundingMethod = "";
                _cardFundingState.fundingAmount = "";
                setSelectedContent(cardContent, "", "Select a card");
                cardOpts.setAttribute("data-selected-value", "");
                cardOpts.querySelectorAll("el-option").forEach(function (el) {
                  el.removeAttribute("aria-selected");
                });
                if (_cardFundingState.cardSource === "new") {
                  var createdCard = createNewVirtualCard();
                  if (createdLabel)
                    createdLabel.innerHTML =
                      buildPendingNewCardSummary(createdCard);
                } else if (createdLabel) {
                  createdLabel.textContent = "--";
                }
                renderCardFundingMethodOptions();
                syncFundingAmountInput();
                renderCardBalanceSummary();
                syncCardProgressiveReveal();
                updatePayStepStates();
              };
            });
            var sendingInputs = cardPanel.querySelectorAll(
              'input[name="pp-card-sending-method"]',
            );
            sendingInputs.forEach(function (input) {
              input.checked =
                String(input.value || "") === _cardFundingState.sendingMethod;
              input.onchange = function () {
                if (input.checked) {
                  _cardFundingState.sendingMethod = String(
                    input.value || "on_file",
                  );
                  syncCardSendingMethodDetails();
                  updatePayStepStates();
                }
              };
            });
            syncCardSendingMethodDetails();
            var savedDeliveryTokens =
              savedState &&
              savedState.methodId === "card" &&
              Array.isArray(savedState.cardDeliveryTokens)
                ? savedState.cardDeliveryTokens
                : [];
            if (cardDeliveryApi) {
              cardDeliveryApi.setTokens(savedDeliveryTokens);
            }
            if (fundingInput) {
              fundingInput.oninput = function () {
                _cardFundingState.fundingAmount = String(
                  fundingInput.value || "",
                ).replace(/[^0-9.]/g, "");
                renderCardBalanceSummary();
                updatePayStepStates();
              };
              fundingInput.onblur = function () {
                if (_cardFundingState.fundingMethod !== "spend_balance") {
                  _cardFundingState.fundingAmount = formatMoneyInputValue(
                    parseMoneyInput(fundingInput.value),
                  );
                  fundingInput.value = _cardFundingState.fundingAmount;
                  renderCardBalanceSummary();
                  updatePayStepStates();
                }
              };
            }
            renderCardFundingMethodOptions();
            syncFundingAmountInput();
            renderCardBalanceSummary();
            var cardSelectionId =
              savedState && savedState.methodId === "card" && savedState.cardId
                ? savedState.cardId
                : !isReadyToPay
                  ? String(
                      (
                        getDeterministicListItem(
                          _cardFundingState.cards,
                          row,
                          43,
                        ) || {}
                      ).id || "",
                    )
                  : "";
            if (cardSelectionId) {
              _cardFundingState.cardSource = "existing";
              sourceInputs.forEach(function (input) {
                input.checked = input.value === "existing";
              });
              applyCardSelection(cardOpts, cardContent, cardSelectionId);
            } else {
              if (createdLabel) createdLabel.textContent = "--";
              syncCardProgressiveReveal();
            }
          }
          updatePayStepStates();
          return;
        }

        if (item.id === "check") {
          var checkPanel = document.getElementById("gp-pmc-paper-check");
          if (checkPanel) checkPanel.classList.remove("hidden");
          var checkSel = document.getElementById("gp-check-address-select");
          var checkSelContent = checkSel
            ? checkSel.querySelector("el-selectedcontent")
            : null;
          var checkOpts = checkSel
            ? checkSel.querySelector("el-options")
            : null;
          if (checkSelContent && checkOpts) {
            checkOpts.innerHTML = normalized.check
              .map(function (c) {
                return buildCheckAddressOptionHtml(c);
              })
              .join("");
            setSelectedContent(checkSelContent, "", "Select mailing address");
            checkOpts.onclick = function (ev) {
              var opt = ev.target.closest("el-option");
              if (!opt) return;
              var optionValue = String(opt.getAttribute("value") || "");
              var currentValue = String(
                checkOpts.getAttribute("data-selected-value") || "",
              );
              if (currentValue && optionValue === currentValue) {
                applyCheckSelection(checkSelContent, checkOpts, "");
                updatePayStepStates();
                return;
              }
              applyCheckSelection(checkSelContent, checkOpts, optionValue);
              updatePayStepStates();
            };
            var checkSelectionId =
              savedState &&
              savedState.methodId === "check" &&
              savedState.checkAddressId
                ? savedState.checkAddressId
                : String(
                    (getDeterministicListItem(normalized.check, row, 47) || {})
                      .id || "",
                  );
            if (checkSelectionId) {
              applyCheckSelection(checkSelContent, checkOpts, checkSelectionId);
            }
          }
          updatePayStepStates();
          return;
        }

        if (item.id === "smart_disburse") {
          var sdPanel = document.getElementById("gp-pmc-smart-disburse");
          var sdDetailsPanel = document.getElementById(
            "gp-pmc-smart-disburse-details",
          );
          if (sdPanel) sdPanel.classList.remove("hidden");
          var activeSdContacts = collectSmartDisburseContacts(
            normalized.smartDisburse,
          );
          var defaultSdContacts =
            getNonMasterAllowlistContacts(activeSdContacts);
          if (!defaultSdContacts.length) defaultSdContacts = activeSdContacts;
          var sdApi = initSmartDisburseTypeahead(activeSdContacts);
          if (sdDetailsPanel) sdDetailsPanel.classList.remove("hidden");
          var sdTokens =
            savedState &&
            savedState.methodId === "smart_disburse" &&
            Array.isArray(savedState.smartTokens) &&
            savedState.smartTokens.length
              ? savedState.smartTokens
              : (function () {
                  var primary = getDeterministicListItem(
                    defaultSdContacts,
                    row,
                    53,
                  );
                  var secondary = getDeterministicListItem(
                    defaultSdContacts,
                    row,
                    59,
                  );
                  var tokens = [];
                  if (primary) tokens.push(primary);
                  if (
                    secondary &&
                    primary &&
                    String(secondary.id || "") !== String(primary.id || "")
                  )
                    tokens.push(secondary);
                  return tokens;
                })();
          if (sdApi && sdTokens && sdTokens.length) {
            sdApi.setTokens(sdTokens);
          }
          updatePayStepStates();
          return;
        }

        if (item.id === "smart_exchange") {
          var sxPanel = document.getElementById("gp-pmc-smart-exchange");
          var sxDetailsPanel = document.getElementById(
            "gp-pmc-smart-exchange-details",
          );
          if (sxPanel) sxPanel.classList.remove("hidden");
          var sxContacts = collectSmartDisburseContacts(
            normalized.smartExchange,
          );
          var defaultSxContacts = getNonMasterAllowlistContacts(sxContacts);
          if (!defaultSxContacts.length) defaultSxContacts = sxContacts;
          var sxApi = initSmartExchangeTypeahead(sxContacts);
          if (sxDetailsPanel) sxDetailsPanel.classList.remove("hidden");
          var sxTokens =
            savedState &&
            savedState.methodId === "smart_exchange" &&
            Array.isArray(savedState.smartTokens) &&
            savedState.smartTokens.length
              ? savedState.smartTokens
              : (function () {
                  var primary = getDeterministicListItem(
                    defaultSxContacts,
                    row,
                    61,
                  );
                  var secondary = getDeterministicListItem(
                    defaultSxContacts,
                    row,
                    67,
                  );
                  var tokens = [];
                  if (primary) tokens.push(primary);
                  if (
                    secondary &&
                    primary &&
                    String(secondary.id || "") !== String(primary.id || "")
                  )
                    tokens.push(secondary);
                  return tokens;
                })();
          if (sxApi && sxTokens && sxTokens.length) {
            sxApi.setTokens(sxTokens);
          }
          updatePayStepStates();
          return;
        }
      },
    );

    var desiredMethodId =
      savedState && savedState.methodId
        ? String(savedState.methodId)
        : isReadyToPay
          ? ""
          : String(inferRowMethodType(row) || "");
    var hasDesiredMethod = false;
    for (
      var methodIdx = 0;
      methodIdx < availableMethodItems.length;
      methodIdx += 1
    ) {
      if (String(availableMethodItems[methodIdx].id) === desiredMethodId) {
        hasDesiredMethod = true;
        break;
      }
    }
    if (!hasDesiredMethod && desiredMethodId) {
      desiredMethodId = availableMethodItems.length
        ? String(
            availableMethodItems[
              getRowSeed(row) % availableMethodItems.length
            ].id,
          )
        : "";
    }

    hideAllPaymentMethodPanels();
    if (desiredMethodId) applyMethod(desiredMethodId);
    updatePayStepStates();
  }

  function applyOriginationRevealState() {
    var button = document.getElementById("pp-orig-bank-reveal-btn");
    if (!button) return;
    var revealed = !!_origDetailsState.revealed;
    button.setAttribute("data-revealed", revealed ? "true" : "false");
    var revealIcon = button.querySelector('[data-icon="reveal"]');
    var hideIcon = button.querySelector('[data-icon="hide"]');
    var text = document.getElementById("pp-orig-bank-reveal-text");
    if (revealIcon) revealIcon.classList.toggle("hidden", revealed);
    if (hideIcon) hideIcon.classList.toggle("hidden", !revealed);
    if (text) text.textContent = revealed ? "Hide Details" : "Reveal Details";

    function setCopyVisible(buttonId, visible) {
      var copyBtn = document.getElementById(buttonId);
      if (!copyBtn) return;
      var icon = copyBtn.querySelector('[data-copy-icon="true"]');
      copyBtn.setAttribute("data-copy-enabled", visible ? "true" : "false");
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

    setTimeout(function () {
      setCopySlot("pp-orig-bank-acct-copy-btn", revealed, "account number");
      setCopySlot("pp-orig-bank-routing-copy-btn", revealed, "routing number");
    }, 0);

    setMaskedField(
      "pp-orig-bank-account",
      document.getElementById("pp-orig-bank-account") &&
        document
          .getElementById("pp-orig-bank-account")
          .getAttribute("data-masked"),
      document.getElementById("pp-orig-bank-account") &&
        document
          .getElementById("pp-orig-bank-account")
          .getAttribute("data-revealed"),
      revealed,
    );
    setMaskedField(
      "pp-orig-bank-routing",
      document.getElementById("pp-orig-bank-routing") &&
        document
          .getElementById("pp-orig-bank-routing")
          .getAttribute("data-masked"),
      document.getElementById("pp-orig-bank-routing") &&
        document
          .getElementById("pp-orig-bank-routing")
          .getAttribute("data-revealed"),
      revealed,
    );
  }

  function applyOriginationExpandedState() {
    var header = document.getElementById("pp-orig-bank-details-toggle");
    var body = document.getElementById("pp-orig-bank-details-body");
    var chevron = document.getElementById("pp-orig-bank-details-chevron");
    var expanded = !!_origDetailsState.expanded;

    if (header) {
      header.classList.toggle("rounded-md", !expanded);
      header.classList.toggle("rounded-t-md", expanded);
      header.classList.toggle("bg-gray-100", expanded);
      header.classList.toggle("dark:bg-white/10", expanded);
    }
    if (body) {
      body.classList.toggle("max-h-0", !expanded);
      body.classList.toggle("opacity-0", !expanded);
      body.classList.toggle("pointer-events-none", !expanded);
      body.classList.toggle("border-transparent", !expanded);
      body.classList.toggle("max-h-[560px]", expanded);
      body.classList.toggle("opacity-100", expanded);
      body.classList.toggle("pointer-events-auto", expanded);
      body.classList.toggle("border-gray-200", expanded);
      body.classList.toggle("dark:border-white/10", expanded);
    }
    if (chevron) {
      chevron.classList.remove("-rotate-90");
      chevron.classList.toggle("rotate-180", expanded);
    }
  }

  function initOriginationDetailsInteractions() {
    if (_origDetailsState.bound) return;
    _origDetailsState.bound = true;

    var toggleBtn = document.getElementById("pp-orig-bank-details-toggle");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", function () {
        _origDetailsState.expanded = !_origDetailsState.expanded;
        applyOriginationExpandedState();
      });
    }

    var revealBtn = document.getElementById("pp-orig-bank-reveal-btn");
    if (revealBtn) {
      revealBtn.addEventListener("click", function () {
        _origDetailsState.revealed = !_origDetailsState.revealed;
        applyOriginationRevealState();
      });
    }
  }

  function loadJsonWithFallbacks(paths) {
    // Single implementation lives in data-source.js.
    return window.DataSource.load(paths);
  }

  function findSelectedPayable(items, params) {
    var id = params.get("id");
    var bill = params.get("bill");
    var rows = Array.isArray(items) ? items : [];
    if (id) {
      for (var i = 0; i < rows.length; i++) {
        if (rows[i] && String(rows[i].id) === String(id)) return rows[i];
      }
    }
    if (bill) {
      for (var j = 0; j < rows.length; j++) {
        if (rows[j] && String(rows[j].billNumber) === String(bill))
          return rows[j];
      }
    }
    for (var k = 0; k < rows.length; k++) {
      if (rows[k] && rows[k].status === "ready_to_pay") return rows[k];
    }
    return rows[0] || null;
  }

  function initBackButton() {
    var backBtn = document.getElementById("get-paid-back");
    if (!backBtn) return;
    backBtn.addEventListener("click", function () {
      var params = new URLSearchParams(window.location.search || "");
      var nextUrl = "./bills-and-payables.html";
      var tab = String(params.get("tab") || "").trim();
      if (tab) nextUrl += "?tab=" + encodeURIComponent(tab);
      window.location.href = nextUrl;
    });
  }

  function reorderPaySteps() {
    // Steps are already in final order in markup.
  }

  function setOriginationDetails(account) {
    _origDetailsState.account = account || null;
    _origDetailsState.revealed = false;

    setText(
      "pp-orig-bank-available-amount",
      account ? formatOriginationAvailableAmount(account) : "--",
    );
    setText("pp-orig-bank-name", account && account.name);
    setText("pp-orig-bank-bank", account && account.bankName);
    setText("pp-orig-bank-address", account && account.address);

    var accountMasked = account
      ? account.maskedAccount || getMaskedValue(account.accountNumber, 4)
      : "--";
    var accountRevealed = account
      ? account.accountNumber || account.maskedAccount || "--"
      : "--";
    var routingMasked = account
      ? account.maskedRouting || getMaskedValue(account.routingNumber, 4)
      : "--";
    var routingRevealed = account
      ? account.routingNumber || account.maskedRouting || "--"
      : "--";
    setMaskedField(
      "pp-orig-bank-account",
      accountMasked,
      accountRevealed,
      false,
    );
    setMaskedField(
      "pp-orig-bank-routing",
      routingMasked,
      routingRevealed,
      false,
    );

    // R2 Pay page (DyBC356t1jIcoPrKjf9Ra8, 2. ACH as MoP): no "My Account Details"
    // box under the origination account — account details live under the MoP.
    var details = document.getElementById("pp-orig-bank-details");
    if (details) details.classList.add("hidden");

    if (account) {
      _origDetailsState.expanded = false;
      applyOriginationExpandedState();
      applyOriginationRevealState();
    }
  }

  // A mouse pick in any el-select returns focus to its button, which Chrome then
  // paints as focus-visible (the blue ring stayed after choosing). Drop that focus
  // after a real click (event.detail > 0); keyboard picks keep the ring.
  // A mouse pick in an el-select — or a click outside that closes it — hands focus
  // back to its button, which Chrome then paints as focus-visible (the blue ring
  // stayed). Drop that returned focus for mouse interactions; keyboard keeps it.
  if (!window.__ppSelectBlurBound) {
    window.__ppSelectBlurBound = true;
    var dropReturnedFocus = function (btn) {
      if (!btn) return;
      var until = Date.now() + 400;
      var drop = function () {
        if (Date.now() <= until) btn.blur();
        btn.removeEventListener("focus", drop);
      };
      btn.addEventListener("focus", drop);
      setTimeout(function () {
        if (document.activeElement === btn) btn.blur();
      }, 0);
      setTimeout(function () {
        btn.removeEventListener("focus", drop);
        if (document.activeElement === btn && Date.now() <= until + 50) btn.blur();
      }, 400);
    };
    // Pick with the mouse.
    document.addEventListener("click", function (event) {
      if (!event.detail) return;
      var option = event.target.closest && event.target.closest("el-option");
      var select = option && option.closest("el-select");
      if (select) dropReturnedFocus(select.querySelector("button"));
    });
    // Mouse down outside an open el-select (light dismiss).
    document.addEventListener(
      "pointerdown",
      function (event) {
        document.querySelectorAll("el-select").forEach(function (select) {
          var btn = select.querySelector("button");
          if (!btn || btn.getAttribute("aria-expanded") !== "true") return;
          if (select.contains(event.target)) return;
          dropReturnedFocus(btn);
        });
      },
      true,
    );
  }

  function initOriginationAccountSelector(accounts, row) {
    var list = Array.isArray(accounts)
      ? accounts.filter(function (a) {
          return (
            a &&
            a.id &&
            String(a.accountType || "").toLowerCase() !== "balance_account"
          );
        })
      : [];
    // Figma "Origination Account Input States" (SH Sandbox 4300:153413): the list also
    // shows an inactive account (gray, not selectable, amber "This bank account is
    // inactive" note). Demo-only here — bank-accounts.json is shared with SX / Consumer.
    if (!list.some(isOriginationAccountInactive)) {
      list.push({
        id: "insurance-1911",
        displayName: "Insurance Bank Account",
        bankName: "Regions Bank",
        last4: "1911",
        availableAmount: 56921.02,
        currency: "USD",
        status: "inactive",
      });
    }
    var selectEl = document.getElementById("pp-orig-bank-select");
    var optionsEl = document.getElementById("pp-orig-bank-options");
    var selectedEl = document.getElementById("pp-orig-bank-selected");
    var isReadyToPay =
      String((row && row.status) || "").toLowerCase() === "ready_to_pay";
    var savedState =
      getSavedPayPageState(row) ||
      (!isReadyToPay ? buildFallbackOriginationState(row, list) : null);
    if (!selectEl || !optionsEl || !selectedEl) return;

    optionsEl.innerHTML =
      list.map(buildBankOptionHtml).join("") +
      buildOriginationAddBankActionHtml();

    function resetSelection() {
      selectedEl.innerHTML =
        '<span class="truncate text-base leading-6 font-normal text-gray-400 dark:text-gray-500">Select account</span>';
      optionsEl.setAttribute("data-selected-value", "");
      optionsEl.querySelectorAll("el-option").forEach(function (opt) {
        opt.removeAttribute("aria-selected");
      });
      setOriginationDetails(null);
      updatePayStepStates();
    }

    function applySelection(accountId) {
      var selected = null;
      for (var i = 0; i < list.length; i++) {
        if (String(list[i].id) === String(accountId)) {
          selected = list[i];
          break;
        }
      }
      if (!selected) {
        resetSelection();
        return;
      }
      optionsEl.setAttribute("data-selected-value", String(selected.id || ""));
      selectedEl.innerHTML = buildSelectedBankContent(selected);
      setOriginationDetails(selected);
      optionsEl.querySelectorAll("el-option").forEach(function (opt) {
        if (String(opt.getAttribute("value") || "") === String(selected.id))
          opt.setAttribute("aria-selected", "true");
        else opt.removeAttribute("aria-selected");
      });
      updatePayStepStates();
    }

    optionsEl.addEventListener("click", function (event) {
      var option = event.target.closest("el-option");
      if (!option || option.hasAttribute("disabled")) return;
      var optionValue = String(option.getAttribute("value") || "");
      var currentValue = String(
        optionsEl.getAttribute("data-selected-value") || "",
      );
      if (currentValue && optionValue === currentValue) {
        resetSelection();
        return;
      }
      applySelection(optionValue);
    });

    if (savedState && savedState.originationAccountId) {
      applySelection(savedState.originationAccountId);
      _origDetailsState.expanded = !!savedState.originationExpanded;
      _origDetailsState.revealed = !!savedState.originationRevealed;
      applyOriginationExpandedState();
      applyOriginationRevealState();
      return;
    }

    resetSelection();
  }

  function getOriginationTransferAmount(selection, updatedRow) {
    if (!selection || !updatedRow) return 0;
    if (isScheduledPayableRow(updatedRow)) return 0;
    var methodId = String(selection.methodId || "").toLowerCase();
    if (methodId === "card") {
      return String(selection.fundingMethod || "") === "add_funds"
        ? Number(selection.fundingAmount || 0)
        : 0;
    }
    if (
      methodId === "ach" ||
      methodId === "wire" ||
      methodId === "check" ||
      methodId === "smart_disburse" ||
      methodId === "smart_exchange"
    ) {
      return Number((updatedRow && updatedRow.amount) || 0);
    }
    return 0;
  }

  function persistOriginationPaymentSelection(updatedRow, selection) {
    var accountId = String(
      (selection && selection.originationAccountId) ||
        (_origDetailsState.account && _origDetailsState.account.id) ||
        "",
    );
    if (!accountId) return;
    var transferAmount = getOriginationTransferAmount(selection, updatedRow);
    if (!(transferAmount > 0)) return;

    var accounts = normalizeOriginationAccounts(
      _originationAccountsState.accounts,
    );
    var matchedAccount = null;
    accounts = accounts.map(function (account) {
      if (String(account.id || "") !== accountId) return account;
      matchedAccount = Object.assign({}, account, {
        availableAmount: Math.max(
          0,
          Number(account.availableAmount || 0) - transferAmount,
        ),
      });
      return matchedAccount;
    });

    if (!matchedAccount) return;

    _originationAccountsState.accounts = accounts;
    persistOriginationAccounts(accounts);
    if (
      _origDetailsState.account &&
      String(_origDetailsState.account.id || "") === accountId
    ) {
      setOriginationDetails(matchedAccount);
    }
  }

  /* ===== Due date state (Figma SH Sandbox 4157:108844 / 4157:108789) =====
   * Overdue: orange date (amber-600, like the Bills table) + amber (!) "N days overdue"; no badge.
   * Today:   amber date + (!) "Due today"; no badge.
   * Not due yet (soon or later): plain gray date, like the Bills table. No "in N days" text.
   * Paid / in progress payables keep a plain date. */
  var DUE_SOON_DAYS = 3;
  var DUE_ICON_SVG =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-3.5 shrink-0"><path fill-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0v-4.5A.75.75 0 0 1 10 5Zm0 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clip-rule="evenodd" /></svg>';

  function getDueInfo(row) {
    var raw = String((row && row.dueDate) || "").slice(0, 10);
    var due = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? isoStringToDate(raw) : null;
    if (!due) return null;
    var days = Math.round((due - getTodayStart()) / 86400000);
    return {
      due: due,
      days: days,
      state: days < 0 ? "overdue" : days === 0 ? "today" : days <= DUE_SOON_DAYS ? "soon" : "later",
    };
  }

  function renderDueState(row) {
    var field = document.getElementById("gp-date");
    var icon = document.getElementById("gp-date-icon");
    var rel = document.getElementById("gp-date-rel");
    var badge = document.getElementById("gp-due-badge");
    var info = getDueInfo(row);
    var settled = isConfirmedPayableRow(row);
    var state = !info || settled ? "plain" : info.state;
    var n = info ? Math.abs(info.days) : 0;
    var plural = n === 1 ? " day" : " days";

    // Overdue = the Bills/Payables table's orange (amber-600 + amber-500 icon), not red.
    var DATE_TONES = ["text-gray-700", "dark:text-gray-200", "text-amber-600", "text-amber-700", "dark:text-amber-400"];
    if (field) {
      DATE_TONES.forEach(function (c) { field.classList.remove(c); });
      field.classList.add.apply(
        field.classList,
        state === "overdue"
          ? ["text-amber-600", "dark:text-amber-400"]
          : state === "today"
            ? ["text-amber-700", "dark:text-amber-400"]
            : ["text-gray-700", "dark:text-gray-200"],
      );
    }
    if (icon) {
      var showIcon = state === "overdue" || state === "today";
      var tipText = state === "overdue" ? n + plural + " overdue" : "Due today";
      icon.classList.toggle("hidden", !showIcon);
      icon.classList.toggle("inline-flex", showIcon);
      icon.classList.toggle("text-amber-500", showIcon);
      icon.classList.toggle("dark:text-amber-400", showIcon);
      if (showIcon) {
        icon.setAttribute("data-tooltip", tipText);
        icon.setAttribute("aria-label", tipText);
      } else {
        icon.removeAttribute("data-tooltip");
        icon.removeAttribute("aria-label");
      }
    }
    // No "in N days" next to the date (removed on request); the date colour carries the state.
    if (rel) {
      rel.classList.add("hidden");
      rel.textContent = "";
    }
    if (badge) {
      // No due badge at all (Andrian, 2026-11-16): the coloured date + (!) with its tooltip
      // ("N days overdue" / "Due today") already say it.
      badge.className = "hidden";
      badge.innerHTML = "";
    }
    renderMethodEtaWarning();
  }

  /** How long a method takes to land, from the day it's sent. */
  var METHOD_ETA = {
    ach: { businessDays: 3, label: "ACH usually takes 1–3 business days" },
    check: { calendarDays: 10, label: "A check usually takes 7–10 days" },
  };

  /** Amber note under Method of Payment when the chosen method lands after the due date. */
  function renderMethodEtaWarning() {
    var box = document.getElementById("pp-method-eta-warning");
    var text = document.getElementById("pp-method-eta-text");
    if (!box || !text) return;
    var row = _payContext && _payContext.row;
    var info = getDueInfo(row);
    var method = getSelectedOptionValueByOptionsId("pp-pay-method-options");
    var eta = METHOD_ETA[String(method || "")];
    var show = false;
    // Already overdue: the badge says so; nothing to add per method.
    if (info && eta && info.days >= 0 && !isConfirmedPayableRow(row)) {
      var start = (_schedulePickerState && _schedulePickerState.confirmedDate) || getTodayStart();
      var arrive = new Date(start.getFullYear(), start.getMonth(), start.getDate());
      if (eta.calendarDays) {
        arrive.setDate(arrive.getDate() + eta.calendarDays);
      } else {
        var left = eta.businessDays;
        while (left > 0) {
          arrive.setDate(arrive.getDate() + 1);
          if (arrive.getDay() !== 0 && arrive.getDay() !== 6) left -= 1;
        }
      }
      if (arrive > info.due) {
        show = true;
        text.textContent =
          eta.label +
          ", so it may arrive after the due date (" +
          info.due.toLocaleDateString("en-US", { month: "short", day: "numeric" }) +
          ").";
      }
    }
    box.classList.toggle("hidden", !show);
    box.classList.toggle("flex", show);
  }

  function populatePage(row, payeeProfile) {
    if (!row) return;
    setText("gp-date-label", "Due Date");
    setText("gp-customer-label", "Vendor");
    setText("gp-invoice-label", "Bill Reference");

    setText("gp-amount", formatMoney(row.amount, row.currency));
    setText("gp-header-pay-amount", formatMoney(row.amount, row.currency));
    setText("gp-footer-pay-amount", formatMoney(row.amount, row.currency));
    setText("gp-currency", row.currency || "USD");
    setText("gp-date", formatDate(row.dueDate));
    renderDueState(row);
    setText(
      "gp-customer",
      (payeeProfile && payeeProfile.name) || row.payeeName,
    );
    setText(
      "gp-payee-id-copy-source",
      (payeeProfile && payeeProfile.vendorId) || "",
    );
    setText("gp-invoice", row.billNumber);
    var payeeCopyButton = document.getElementById("gp-customer-copy");
    if (payeeCopyButton) {
      payeeCopyButton.classList.add("hidden");
      payeeCopyButton.classList.remove("inline-flex");
    }
    var headerMeta = document.getElementById("pp-header-date-meta");
    var statusDateChip = document.getElementById("pp-status-date-chip");
    var statusDateLabel = document.getElementById("pp-status-date-label");
    var statusDateText = document.getElementById("pp-status-date-text");
    var status = String(row.status || "").toLowerCase();
    var statusType = String(row.statusType || "").toLowerCase();
    var isScheduled =
      status === "scheduled" ||
      (status === "in_progress" && statusType === "scheduled");
    var isProcessing = status === "in_progress" && statusType !== "scheduled";
    var isPaid = status === "paid";
    if (headerMeta) {
      var headerMetaText = getHeaderDateMeta(row);
      headerMeta.textContent = headerMetaText || "";
      headerMeta.classList.toggle("hidden", !headerMetaText);
    }
    if (statusDateChip) {
      var showStatusDateChip = isProcessing || isPaid;
      statusDateChip.classList.toggle("hidden", !showStatusDateChip);
      statusDateChip.classList.toggle("inline-flex", showStatusDateChip);
    }
    if (statusDateLabel) {
      statusDateLabel.textContent = isPaid ? "Completed on" : "Initiated on";
    }
    if (statusDateText) {
      statusDateText.textContent = isPaid
        ? formatDate(row.processedDate || row.adDate || row.dueDate)
        : isProcessing
          ? formatDate(row.adDate || row.dueDate)
          : "--";
    }
    if (headerMeta && isScheduled) {
      headerMeta.classList.add("hidden");
    }

    setText("gp-submit-amount", formatMoney(row.amount, row.currency));
    setText("gp-submit-date", formatDate(row.dueDate));
    var displayStatus = getDisplayStatus(row);
    setStatusBadge(displayStatus.key, displayStatus.label);
    renderPillAttachments(row);
    renderPayableSummary(row);
    renderPayPageActivityLog(row);
  }

  // Payable Summary (R2 Pay page, DyBC356t1jIcoPrKjf9Ra8 "1. Default view"): the bill's
  // line items — ITEM (n) / QUANTITY / UNIT PRICE / AMOUNT — then subtotal, tax, total.
  // Same lines as the invoice PDF (details.items in bills-payables.json).
  function renderPayableSummary(row) {
    var box = document.getElementById("gp-receivable-content");
    var items = row && row.details && Array.isArray(row.details.items) ? row.details.items : [];
    if (!box || !items.length) return;
    var cur = escapeHtml((row && row.currency) || "USD");
    var money = function (n) {
      return (
        '<span class="text-gray-900 dark:text-white">$' +
        Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
        '</span> <span class="text-gray-500 dark:text-gray-400">' + cur + "</span>"
      );
    };
    // Figma SH Sandbox 4138:93499: dashed rule under the header, solid row rules,
    // plain item names, gray quantity, no totals.
    var TH = "px-3 py-2 text-xs/4 font-normal tracking-wide text-gray-500 uppercase dark:text-gray-400";
    var TD = "px-3 py-1.5 text-sm/5 whitespace-nowrap";
    var body = items
      .map(function (it) {
        var qty = escapeHtml(String(it.quantity == null ? 1 : it.quantity));
        return (
          '<tr class="border-t border-gray-200 first:border-t-0 dark:border-white/10">' +
          '<td class="' + TD + ' whitespace-normal text-gray-900 dark:text-white">' + escapeHtml(it.name || "Item") + "</td>" +
          '<td class="' + TD + ' text-gray-500 dark:text-gray-400">' + qty + "</td>" +
          '<td class="' + TD + ' text-right">' + money(it.unitPrice) + "</td>" +
          '<td class="' + TD + ' text-right">' + money(it.amount) + "</td>" +
          "</tr>"
        );
      })
      .join("");
    box.className = box.className.replace(/\bpx-5\b|\bsm:px-8\b|\bpt-4\b|\bpt-2\b/g, "").trim() + " pt-4";
    box.innerHTML =
      '<div class="overflow-x-auto">' +
      '<table class="w-full min-w-[32rem] text-left">' +
      '<thead><tr class="border-b border-dashed border-gray-200 dark:border-white/10">' +
      '<th class="' + TH + ' w-1/2">Item (' + items.length + ")</th>" +
      '<th class="' + TH + '">Quantity</th>' +
      '<th class="' + TH + ' text-right">Unit price</th>' +
      '<th class="' + TH + ' text-right">Amount</th>' +
      "</tr></thead><tbody>" + body + "</tbody></table></div>";
    // Open by default (Figma chevron up).
    box.classList.remove("hidden");
    var icon = document.querySelector("#gp-receivable-toggle [data-collapse-icon]");
    if (icon) icon.classList.add("rotate-180");
  }

  function renderPillAttachments(row) {
    var attachmentsWrap = document.getElementById("gp-pill-attachments");
    if (!attachmentsWrap) return;
    var attachments =
      row && row.details && Array.isArray(row.details.attachments)
        ? row.details.attachments
        : [];
    if (!attachments.length) {
      attachmentsWrap.innerHTML =
        '<span class="text-base leading-6 font-medium text-gray-700 dark:text-gray-200">--</span>';
      return;
    }

    var iconSvg =
      '<img src="../../../src/assets/table/document-text-14.svg" width="14" height="14" alt="" class="shrink-0" />';

    var PILL_CLASS =
      "inline-flex cursor-pointer items-center gap-0.5 rounded border border-gray-200 bg-gray-100 py-0.5 pr-2 pl-1 text-sm leading-5 font-medium text-gray-800 transition-colors hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-white/10 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10";
    var names = attachments.map(function (att, idx) {
      return escapeHtml((att && att.name) || "Attachment " + (idx + 1));
    });
    // Real file for the preview / download when the attachment has one (repo-relative).
    var srcs = attachments.map(function (att) {
      return att && att.src ? escapeHtml("../../../" + String(att.src).replace(/^\/+/, "")) : "";
    });
    // "PDF · 2.1 MB" under the document title in the preview.
    var metas = attachments.map(function (att, idx) {
      var ext = (names[idx].match(/\.([a-z0-9]+)$/i) || [])[1];
      var size = att && att.size ? String(att.size).replace(/^([\d.]+)\s*(kb|mb|gb)$/i, function (m, n, u) {
        return n + " " + u.toUpperCase();
      }) : "";
      return escapeHtml([ext ? ext.toUpperCase() : "", size].filter(Boolean).join(" · "));
    });

    // One row: as many pills as fit, the rest behind a "+N" menu (fitAttachmentPills).
    attachmentsWrap.innerHTML =
      names
        .map(function (name, idx) {
          return (
            '<button type="button" command="show-modal" commandfor="gp-review-dialog" data-attachment-pill data-review-item data-review-index="' +
            idx +
            '" data-review-name="' + name + '" data-review-meta="' + metas[idx] + '"' + (srcs[idx] ? ' data-review-src="' + srcs[idx] + '"' : "") + ' data-attachment-index="' +
            idx +
            '" title="' + name + '" class="' + PILL_CLASS + ' min-w-0 shrink-0">' +
            iconSvg +
            '<span class="truncate max-w-[220px]">' + name + "</span>" +
            "</button>"
          );
        })
        .join("") +
      '<el-dropdown data-attachment-more class="relative hidden shrink-0">' +
      '<button type="button" aria-haspopup="menu" class="' + PILL_CLASS + ' px-2 aria-expanded:bg-gray-200 dark:aria-expanded:bg-white/10"><span data-attachment-more-label></span></button>' +
      '<el-menu anchor="bottom start" popover class="w-max max-w-80 rounded-md bg-white py-1 shadow-[0px_10px_15px_-3px_rgba(0,0,0,0.1),0px_4px_6px_-2px_rgba(0,0,0,0.05),0px_0px_0px_1px_rgba(0,0,0,0.05)] outline outline-transparent [--anchor-gap:--spacing(1)] dark:bg-gray-800 dark:shadow-[0px_10px_15px_-3px_rgba(0,0,0,0.40),0px_4px_6px_-2px_rgba(0,0,0,0.30),0px_0px_0px_1px_rgba(255,255,255,0.10)] transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none">' +
      names
        .map(function (name, idx) {
          return (
            '<button type="button" command="show-modal" commandfor="gp-review-dialog" data-attachment-menu-item data-review-item data-review-index="' +
            idx +
            '" data-review-name="' + name + '" data-review-meta="' + metas[idx] + '"' + (srcs[idx] ? ' data-review-src="' + srcs[idx] + '"' : "") + ' data-attachment-index="' +
            idx +
            '" class="flex w-full cursor-pointer items-center gap-2 px-4 py-2 text-left text-sm leading-5 font-medium text-gray-700 hover:bg-gray-50 focus:bg-gray-50 focus:outline-hidden dark:text-gray-200 dark:hover:bg-white/5 dark:focus:bg-white/5">' +
            iconSvg +
            '<span class="truncate">' + name + "</span></button>"
          );
        })
        .join("") +
      "</el-menu></el-dropdown>";

    fitAttachmentPills(attachmentsWrap);
    if (!attachmentsWrap.__fitObserver && window.ResizeObserver) {
      attachmentsWrap.__fitObserver = new ResizeObserver(function () {
        fitAttachmentPills(attachmentsWrap);
      });
      attachmentsWrap.__fitObserver.observe(attachmentsWrap);
    }
  }

  // Shows the pills that fit on one row; the hidden ones move into the "+N" menu.
  // If even one pill doesn't fit, the first one truncates instead.
  function fitAttachmentPills(wrap) {
    var pills = Array.prototype.slice.call(wrap.querySelectorAll("[data-attachment-pill]"));
    var more = wrap.querySelector("[data-attachment-more]");
    if (!pills.length || !more) return;
    var items = wrap.querySelectorAll("[data-attachment-menu-item]");
    var label = more.querySelector("[data-attachment-more-label]");
    // style.display, not the hidden class: the pills' inline-flex would win over it.
    var show = function (el, on) {
      el.style.display = on ? "" : "none";
    };
    pills.forEach(function (p) {
      show(p, true);
      p.classList.add("shrink-0");
    });
    more.classList.remove("hidden");
    show(more, false);
    var fits = function () {
      return wrap.scrollWidth <= wrap.clientWidth + 1;
    };
    var shown = pills.length;
    if (!fits()) {
      show(more, true);
      while (shown > 1) {
        shown -= 1;
        show(pills[shown], false);
        if (label) label.textContent = "+" + (pills.length - shown);
        if (fits()) break;
      }
      if (!fits()) pills[0].classList.remove("shrink-0");
    }
    if (label) label.textContent = "+" + (pills.length - shown);
    for (var i = 0; i < items.length; i += 1) show(items[i], i >= shown);
  }

  function initSummaryAndActivityToggles() {
    function bindToggle(toggleId, contentId) {
      var toggle = document.getElementById(toggleId);
      var content = document.getElementById(contentId);
      if (!toggle || !content) return;
      toggle.addEventListener("click", function () {
        var opening = content.classList.contains("hidden");
        var icon = toggle.querySelector("[data-collapse-icon]");
        if (icon) icon.classList.toggle("rotate-180", opening);
        toggle.setAttribute("aria-expanded", opening ? "true" : "false");
        slideSection(content, opening);
      });
    }

    /** Height + fade slide (250ms ease-out) for Payable Summary / Activity Log; instant with reduced motion. */
    function slideSection(content, opening) {
      var MS = 250;
      clearTimeout(content._slideTimer);
      var reduce =
        window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      function clean() {
        content.style.height = "";
        content.style.overflow = "";
        content.style.opacity = "";
        content.style.transition = "";
        content.style.marginTop = "";
        content.style.paddingTop = "";
        content.style.paddingBottom = "";
      }
      if (reduce) {
        clean();
        content.classList.toggle("hidden", !opening);
        return;
      }
      var from = opening ? 0 : content.getBoundingClientRect().height;
      // Height can't shrink below the padding (border-box), so the padding slides too —
      // otherwise the panel stalls at its padding height and then snaps shut.
      // In a flex column (Activity Log) the gap above would jump at the end: slide it too.
      var pcs = window.getComputedStyle(content.parentElement);
      var gap = /flex/.test(pcs.display) ? parseFloat(pcs.rowGap) || 0 : 0;
      content.classList.remove("hidden");
      var to = opening ? content.scrollHeight : 0;
      var cs = window.getComputedStyle(content);
      var padT = cs.paddingTop;
      var padB = cs.paddingBottom;
      content.style.overflow = "hidden";
      content.style.transition = "none";
      content.style.height = from + "px";
      content.style.opacity = opening ? "0" : "1";
      content.style.marginTop = (opening ? -gap : 0) + "px";
      content.style.paddingTop = opening ? "0px" : padT;
      content.style.paddingBottom = opening ? "0px" : padB;
      void content.offsetHeight;
      content.style.transition =
        ["height", "margin-top", "padding-top", "padding-bottom"]
          .map(function (p) { return p + " " + MS + "ms cubic-bezier(0.4, 0, 0.2, 1)"; })
          .join(", ") + ", opacity " + MS + "ms ease-out";
      content.style.height = to + "px";
      content.style.marginTop = (opening ? 0 : -gap) + "px";
      content.style.paddingTop = opening ? padT : "0px";
      content.style.paddingBottom = opening ? padB : "0px";
      content.style.opacity = opening ? "1" : "0";
      content._slideTimer = setTimeout(function () {
        clean();
        if (!opening) content.classList.add("hidden");
      }, MS + 20);
    }

    bindToggle("gp-receivable-toggle", "gp-receivable-content");
    bindToggle("gp-activity-toggle", "gp-activity-content");
  }

  function applyPayInfoCollapsedState() {
    var content = document.getElementById("pp-pay-info-pill");
    var chevron = document.getElementById("pp-pay-info-chevron");
    var toggle = document.getElementById("pp-pay-info-toggle");
    if (!content) return;

    var isDesktop = window.matchMedia("(min-width: 1024px)").matches;
    var collapsed = !isDesktop && _payInfoState.collapsedMobile;

    if (collapsed) {
      content.classList.add(
        "hidden",
        "max-h-0",
        "opacity-0",
        "pointer-events-none",
        "p-0",
      );
      content.classList.remove(
        "block",
        "max-h-[900px]",
        "opacity-100",
        "pointer-events-auto",
        "p-4",
      );
    } else {
      content.classList.remove(
        "hidden",
        "max-h-0",
        "opacity-0",
        "pointer-events-none",
        "p-0",
      );
      content.classList.add(
        "block",
        "max-h-[900px]",
        "opacity-100",
        "pointer-events-auto",
        "p-4",
      );
    }

    if (toggle) {
      if (collapsed) {
        toggle.classList.remove("bg-gray-100", "dark:bg-white/10");
      } else {
        toggle.classList.add("bg-gray-100", "dark:bg-white/10");
      }
    }

    if (chevron) {
      chevron.classList.remove("-rotate-90");
      chevron.classList.toggle("rotate-180", !collapsed);
    }
    if (toggle)
      toggle.setAttribute("aria-expanded", collapsed ? "false" : "true");
  }

  function initPayInfoToggle() {
    if (_payInfoState.bound) return;
    _payInfoState.bound = true;
    var toggle = document.getElementById("pp-pay-info-toggle");
    if (!toggle) return;

    toggle.addEventListener("click", function () {
      _payInfoState.collapsedMobile = !_payInfoState.collapsedMobile;
      applyPayInfoCollapsedState();
    });

    window.addEventListener("resize", applyPayInfoCollapsedState);
    applyPayInfoCollapsedState();
  }

  function runRefreshAnimation(refreshBtn) {
    var buttons = document.querySelectorAll(".js-pay-refresh-btn");
    var icons = document.querySelectorAll(".js-pay-refresh-btn svg");
    var skeletonTargets = [
      {
        id: "gp-amount",
        classes: [
          "inline-block",
          "rounded-md",
          "bg-gray-200",
          "text-transparent",
          "animate-pulse",
          "dark:bg-white/15",
        ],
      },
      {
        id: "gp-currency",
        classes: [
          "inline-block",
          "rounded-md",
          "bg-gray-200",
          "text-transparent",
          "animate-pulse",
          "dark:bg-white/15",
        ],
      },
      {
        id: "gp-status-badge",
        classes: [
          "justify-center",
          "rounded-md",
          "bg-gray-200",
          "text-transparent",
          "animate-pulse",
          "inset-ring-0",
          "dark:bg-white/15",
        ],
      },
      {
        id: "gp-date-label",
        classes: [
          "inline-block",
          "rounded",
          "bg-gray-200",
          "text-transparent",
          "animate-pulse",
          "dark:bg-white/15",
        ],
      },
      {
        id: "gp-date",
        classes: [
          "inline-block",
          "rounded",
          "bg-gray-200",
          "text-transparent",
          "animate-pulse",
          "dark:bg-white/15",
        ],
      },
      {
        id: "gp-customer-label",
        classes: [
          "inline-block",
          "rounded",
          "bg-gray-200",
          "text-transparent",
          "animate-pulse",
          "dark:bg-white/15",
        ],
      },
      {
        id: "gp-customer",
        classes: [
          "inline-block",
          "rounded",
          "bg-gray-200",
          "text-transparent",
          "animate-pulse",
          "dark:bg-white/15",
        ],
      },
      {
        id: "gp-invoice-label",
        classes: [
          "inline-block",
          "rounded",
          "bg-gray-200",
          "text-transparent",
          "animate-pulse",
          "dark:bg-white/15",
        ],
      },
      {
        id: "gp-invoice",
        classes: [
          "inline-block",
          "rounded",
          "bg-gray-200",
          "text-transparent",
          "animate-pulse",
          "dark:bg-white/15",
        ],
      },
      {
        id: "gp-submit-btn",
        classes: [
          "bg-gray-200",
          "text-transparent",
          "shadow-none",
          "animate-pulse",
          "dark:bg-white/15",
        ],
      },
      {
        id: "pp-schedule-simple-btn",
        classes: [
          "bg-gray-200",
          "text-transparent",
          "shadow-none",
          "animate-pulse",
          "dark:bg-white/15",
        ],
      },
      {
        id: "pp-schedule-segmented-chip",
        classes: [
          "bg-gray-200",
          "text-transparent",
          "shadow-none",
          "animate-pulse",
          "dark:bg-white/15",
        ],
        hideChildren: true,
      },
      { id: "gp-receivable-toggle", classes: ["animate-pulse"] },
      { id: "gp-activity-toggle", classes: ["animate-pulse"] },
    ];
    var selectTargets = [
      document.getElementById("pp-orig-bank-select"),
      document.getElementById("pp-pay-method-select"),
      document.getElementById("pp-pay-card-select"),
      document.getElementById("pp-smart-exchange-select"),
      document.getElementById("gp-bank-account-select"),
      document.getElementById("gp-check-address-select"),
    ].filter(Boolean);
    var selectSkeletonClasses = [
      "rounded-md",
      "bg-gray-200",
      "animate-pulse",
      "dark:bg-white/15",
    ];

    function lockSize(el) {
      if (!el || el.getAttribute("data-skeleton-locked") === "true") return;
      var rect = el.getBoundingClientRect();
      el.setAttribute("data-skeleton-locked", "true");
      el.setAttribute("data-skeleton-style", el.getAttribute("style") || "");
      if (rect.width > 0) el.style.width = rect.width + "px";
      if (rect.height > 0) el.style.height = rect.height + "px";
      if (window.getComputedStyle(el).display === "inline")
        el.style.display = "inline-block";
    }

    function unlockSize(el) {
      if (!el || el.getAttribute("data-skeleton-locked") !== "true") return;
      var style = el.getAttribute("data-skeleton-style");
      if (style) el.setAttribute("style", style);
      else el.removeAttribute("style");
      el.removeAttribute("data-skeleton-locked");
      el.removeAttribute("data-skeleton-style");
    }

    function hideChildrenForSkeleton(el) {
      if (!el || el.getAttribute("data-skeleton-children-hidden") === "true")
        return;
      el.setAttribute("data-skeleton-children-hidden", "true");
      var children = el.children || [];
      for (var i = 0; i < children.length; i++) {
        var child = children[i];
        child.setAttribute(
          "data-skeleton-prev-opacity",
          child.style.opacity || "",
        );
        child.style.opacity = "0";
      }
    }

    function showChildrenAfterSkeleton(el) {
      if (!el || el.getAttribute("data-skeleton-children-hidden") !== "true")
        return;
      var children = el.children || [];
      for (var i = 0; i < children.length; i++) {
        var child = children[i];
        var prev = child.getAttribute("data-skeleton-prev-opacity");
        if (prev) child.style.opacity = prev;
        else child.style.removeProperty("opacity");
        child.removeAttribute("data-skeleton-prev-opacity");
      }
      el.removeAttribute("data-skeleton-children-hidden");
    }

    function applySkeleton(loading) {
      skeletonTargets.forEach(function (item) {
        var el = document.getElementById(item.id);
        if (!el) return;
        if (loading) {
          lockSize(el);
          if (item.hideChildren) hideChildrenForSkeleton(el);
          el.classList.add.apply(el.classList, item.classes);
        } else {
          el.classList.remove.apply(el.classList, item.classes);
          if (item.hideChildren) showChildrenAfterSkeleton(el);
          unlockSize(el);
        }
      });
      selectTargets.forEach(function (el) {
        if (loading) {
          lockSize(el);
          hideChildrenForSkeleton(el);
          el.classList.add.apply(el.classList, selectSkeletonClasses);
        } else {
          el.classList.remove.apply(el.classList, selectSkeletonClasses);
          showChildrenAfterSkeleton(el);
          unlockSize(el);
        }
      });

      // Attachments: skeleton each badge individually (not one combined block).
      var attachmentsWrap = document.getElementById("gp-pill-attachments");
      if (attachmentsWrap) {
        var items = attachmentsWrap.children || [];
        for (var i = 0; i < items.length; i += 1) {
          var item = items[i];
          if (!item) continue;
          if (loading) {
            lockSize(item);
            hideChildrenForSkeleton(item);
            item.classList.add(
              "rounded-md",
              "bg-gray-200",
              "animate-pulse",
              "dark:bg-white/15",
            );
          } else {
            item.classList.remove(
              "rounded-md",
              "bg-gray-200",
              "animate-pulse",
              "dark:bg-white/15",
            );
            showChildrenAfterSkeleton(item);
            unlockSize(item);
          }
        }
      }
    }

    if (buttons && buttons.length) {
      buttons.forEach(function (btn) {
        btn.disabled = true;
      });
    } else if (refreshBtn) {
      refreshBtn.disabled = true;
    }
    applySkeleton(true);
    _refreshHalfTurns += 1;
    if (icons && icons.length) {
      icons.forEach(function (icon) {
        icon.style.transition = "transform 800ms ease-out";
        icon.style.transform = "rotate(" + _refreshHalfTurns * 180 + "deg)";
      });
    }
    window.setTimeout(function () {
      applySkeleton(false);
      if (icons && icons.length) {
        icons.forEach(function (icon) {
          icon.style.transition = "";
        });
      }
      if (buttons && buttons.length) {
        buttons.forEach(function (btn) {
          btn.disabled = false;
        });
      } else if (refreshBtn) {
        refreshBtn.disabled = false;
      }
      if (typeof window.showGlobalTopToast === "function") {
        window.showGlobalTopToast("Data synced. You're up to date.");
      }
    }, 1000);
  }

  function initRefreshButtons() {
    var buttons = document.querySelectorAll(".js-pay-refresh-btn");
    if (!buttons || !buttons.length) return;
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        runRefreshAnimation(btn);
      });
    });
  }

  var _floatingUiPromise = null;

  function loadFloatingUi() {
    if (window.FloatingUIDOM && window.FloatingUIDOM.computePosition) {
      return Promise.resolve(window.FloatingUIDOM);
    }
    if (!_floatingUiPromise) {
      _floatingUiPromise = import(
        "https://cdn.jsdelivr.net/npm/@floating-ui/dom@1.7.6/+esm"
      ).then(function (mod) {
        window.FloatingUIDOM = mod;
        return mod;
      });
    }
    return _floatingUiPromise;
  }

  // Positions an <el-select> popover with Floating UI instead of the
  // element's built-in `anchor`. el-select still owns open/close/selection.
  function initFloatingSelectOptions(optionsId) {
    var optionsEl = document.getElementById(optionsId);
    if (!optionsEl || optionsEl.__floatingBound) return;
    var selectEl = optionsEl.closest("el-select");
    var reference = selectEl ? selectEl.querySelector("button") : null;
    if (!reference) return;
    optionsEl.__floatingBound = true;
    // Warm the module so the first open is positioned without a delay.
    loadFloatingUi().catch(function () {});

    var maxHeightCap = Number(optionsEl.getAttribute("data-max-height")) || 0;
    var cleanup = null;
    var gap = 4;
    var padding = 8;

    function applyBaseStyles() {
      optionsEl.style.position = "fixed";
      optionsEl.style.inset = "auto";
      optionsEl.style.margin = "0";
    }

    function getMinWidth() {
      return Number(optionsEl.getAttribute("data-min-width")) || 0;
    }

    function fallbackPosition() {
      var rect = reference.getBoundingClientRect();
      optionsEl.style.left = rect.left + "px";
      optionsEl.style.top = rect.bottom + gap + "px";
      optionsEl.style.width = Math.max(rect.width, getMinWidth()) + "px";
    }

    function start() {
      // Never hide the popover while positioning: el-select closes an open
      // popover that reports as invisible (ResizeObserver check). Place it
      // synchronously below the trigger first, then refine with Floating UI.
      applyBaseStyles();
      fallbackPosition();
      loadFloatingUi()
        .then(function (floating) {
          if (!optionsEl.matches(":popover-open")) return;
          if (cleanup) cleanup();
          cleanup = floating.autoUpdate(reference, optionsEl, function () {
            floating
              .computePosition(reference, optionsEl, {
                placement: "bottom-start",
                strategy: "fixed",
                middleware: [
                  floating.offset(gap),
                  floating.flip({ padding: padding }),
                  floating.size({
                    padding: padding,
                    apply: function (state) {
                      var available = Math.max(
                        120,
                        Math.floor(state.availableHeight),
                      );
                      optionsEl.style.width =
                        Math.max(state.rects.reference.width, getMinWidth()) +
                        "px";
                      optionsEl.style.maxHeight =
                        (maxHeightCap
                          ? Math.min(maxHeightCap, available)
                          : available) + "px";
                    },
                  }),
                  floating.shift({ padding: padding }),
                ],
              })
              .then(function (position) {
                optionsEl.style.left = position.x + "px";
                optionsEl.style.top = position.y + "px";
              });
          });
        })
        .catch(fallbackPosition);
    }

    function stop() {
      if (cleanup) cleanup();
      cleanup = null;
    }

    optionsEl.addEventListener("beforetoggle", function (event) {
      if (event.newState === "open") start();
    });
    optionsEl.addEventListener("toggle", function (event) {
      if (event.newState === "closed") stop();
    });
  }

  function init() {
    initBackButton();
    initFloatingSelectOptions("pp-orig-bank-options");
    initFloatingSelectOptions("pp-pay-method-options");
    initFloatingSelectOptions("pp-pay-card-options");
    initFloatingSelectOptions("pp-card-funding-options");
    initCardFundingSelect();
    reorderPaySteps();
    initOriginationDetailsInteractions();
    initPayStepStatusObserver();
    initSummaryAndActivityToggles();
    initPayInfoToggle();
    initRefreshButtons();
    initScheduleDropdown();
    initFooterSchedule();
    initPayablesCardDetailsModalSync();
    initPayablesCardDetailsHowItWorksToggle();
    initPaymentConfirmFlow();
    initHeaderCancelAction();
    var params = new URLSearchParams(window.location.search || "");
    Promise.all([
      loadJsonWithFallbacks(JSON_PATH_FALLBACKS),
      loadJsonWithFallbacks(PAYEES_PATH_FALLBACKS).catch(function () {
        return { data: [] };
      }),
      loadJsonWithFallbacks(PAYMENT_PREFERENCES_DATA_PATHS).catch(function () {
        return null;
      }),
      loadJsonWithFallbacks(BANK_ACCOUNTS_PATHS).catch(function () {
        return null;
      }),
      loadJsonWithFallbacks(CHECK_ADDRESSES_PATHS).catch(function () {
        return [];
      }),
      loadJsonWithFallbacks(CARDS_DATA_PATHS).catch(function () {
        return [];
      }),
    ])
      .then(function (results) {
        var payload = results[0];
        var payeesPayload = results[1];
        var prefs = results[2];
        var banksFallback = results[3];
        var checkAddresses = results[4];
        var cardsPayload = results[5];
        var payeesList = getPayeesArray(payeesPayload);
        var rows = normalizePayableRowsForPage(
          applyStoredPayableOverrides((payload && payload.data) || []),
          payeesList,
        );
        var row = applyStoredPayPageViewContext(
          findSelectedPayable(rows, params),
          params,
        );
        var payeeProfile = findPayeeProfile(payeesList, row);
        populatePage(row, payeeProfile);
        // Origination accounts come from SMART Enroll (wiki I-07). Enroll isn't built, so this JSON
        // stands in for it; it is NOT a link to Payment Preferences.
        var seedBankAccounts =
          (prefs && Array.isArray(prefs.bankAccounts)
            ? prefs.bankAccounts
            : null) || (Array.isArray(banksFallback) ? banksFallback : []);
        var bankAccounts = getStoredOriginationAccounts(seedBankAccounts);
        _originationAccountsState.accounts = bankAccounts.slice();
        applyConfirmedScheduleDate(getScheduledPaymentDateIso(row));
        initOriginationAccountSelector(bankAccounts, row);
        initPaymentMethodFlow(
          payeesList,
          row,
          bankAccounts,
          Array.isArray(checkAddresses) ? checkAddresses : [],
          cardsPayload,
        );
        updatePayStepStates();
        applyConfirmedPayPageReadOnlyState(row);
      })
      .catch(function () {
        setText("gp-amount", "$0.00");
        setText("gp-currency", "USD");
        setText("gp-date", "--");
        setText("gp-customer", "--");
        setText("gp-invoice", "--");
        setStatusBadge("ready_to_pay", "Ready to Pay");
        applyConfirmedScheduleDate("");
        _originationAccountsState.accounts = [];
        initOriginationAccountSelector([], null);
        initPaymentMethodFlow([], null, [], [], []);
        updatePayStepStates();
        applyConfirmedPayPageReadOnlyState(null);
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
