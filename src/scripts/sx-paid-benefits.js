/**
 * sx-paid-benefits.js — SX Paid Benefits (TCDM-5308, requirements v0.3), phase 1.
 *
 * Demo switch: `?pb=1` turns the scenario on for this tab (a Paid Benefit Payor paying a Paid Benefit Payee),
 * `?pb=0` turns it off. Off = today's experience, nothing changes (PB-05).
 *
 * Rules while on:
 *   - SX onboarding with a payment: documents are preview only, no download (PB-06, TCDM-5309).
 *   - SX portal: a payment paid by free ACH or Check shows everything except Paid Benefit Features, which are
 *     locked with an option to purchase (PB-08, PB-10). Card and ACH Plus keep full access (PB-09).
 *     Phase 1 features: document view and document download.
 *
 * API (window.SXPaidBenefits):
 *   on()                      scenario on?
 *   previewOnly()             onboarding documents are preview only
 *   locked(entry, feature)    is this Paid Benefit Feature locked on this payment? feature: "documents" (phase 1)
 *   lockedNotice(opts)        generic locked block (TCDM-5314): lock icon, title, text, "Unlock access" button
 *   lockedChip(label)         a locked item (document name, …): lock icon, not clickable
 *   lockedSample(label)       a locked document as a blurred sample page + name (TCDM-5315)
 *   decorateMethods(group, ctx) method of payment panel: fee per method, "Full portal access" tags, ⓘ (TCDM-5310)
 *   openFeeInfo(ctx)          fee explainer dialog (OBModal, TCDM-5311). Demo: ?pbcheck=payor, ?pbfees=off
 *   unlockDialogId            id of the placeholder purchase dialog the button opens (TCDM-5316 fills it in)
 *
 * All copy is TODO(confirm): there is no Figma for Paid Benefits yet.
 */
(function () {
  "use strict";

  var KEY = "sx_paid_benefits_v1";
  var DIALOG_ID = "pb-unlock-dialog";

  function readOn() {
    try {
      var q = new URLSearchParams(window.location.search).get("pb");
      if (q === "1" || q === "0") sessionStorage.setItem(KEY, q);
      return sessionStorage.getItem(KEY) === "1";
    } catch (e) {
      return false;
    }
  }
  var ON = readOn();

  // Methods that do NOT include full portal access (section 3). Card and ACH Plus do.
  var LIMITED = { ach: true, "ach (free)": true, check: true };
  // Phase 1 Paid Benefit Features (PB-01). A later phase flags more here, nothing else changes.
  var FEATURES = { documents: true };

  function methodOf(entry) {
    if (!entry) return "";
    if (entry.paidBenefitMethod) return String(entry.paidBenefitMethod).toLowerCase();
    return String(entry.paymentMethod || "").toLowerCase();
  }

  // A pending payment has not been accepted yet (the method is chosen in Get Paid), so nothing is locked on it.
  function locked(entry, feature) {
    if (!ON || !FEATURES[feature || "documents"] || !entry) return false;
    if (String(entry.status || "").toLowerCase() === "pending") return false;
    return !!LIMITED[methodOf(entry)];
  }

  var LOCK_ICON =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="SIZE shrink-0"><path fill-rule="evenodd" clip-rule="evenodd" d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1Zm3 8V5.5a3 3 0 1 0-6 0V9h6Z"/></svg>';

  function icon(size) {
    return LOCK_ICON.replace("SIZE", size);
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Secondary sm button (components skill) + dark mode.
  var SECONDARY_SM =
    "inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-white px-2.5 py-1.5 text-sm font-semibold text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 active:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/5 dark:hover:bg-white/20 dark:active:bg-white/15 dark:focus-visible:outline-blue-400";

  /** Generic locked state for any Paid Benefit Feature (TCDM-5314). */
  function lockedNotice(opts) {
    opts = opts || {};
    ensureDialog();
    var title = opts.title || "Locked"; // TODO(confirm)
    var text = opts.text || "Included with Card and ACH Plus payments."; // TODO(confirm)
    var cta = opts.cta || "Unlock access"; // TODO(confirm)
    return (
      '<div data-pb-locked="' + esc(opts.feature || "documents") + '" class="flex w-full items-start gap-3 rounded-md bg-gray-50 p-4 outline-1 -outline-offset-1 outline-gray-200 dark:bg-white/5 dark:outline-white/10">' +
        '<span class="flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-gray-500 inset-ring inset-ring-gray-200 dark:bg-white/10 dark:text-gray-400 dark:inset-ring-white/10">' + icon("size-4") + "</span>" +
        '<div class="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">' +
          '<div class="flex min-w-0 flex-col">' +
            '<p class="text-sm/5 font-medium text-gray-900 dark:text-white">' + esc(title) + "</p>" +
            '<p class="text-sm/5 text-gray-500 dark:text-gray-400">' + esc(text) + "</p>" +
          "</div>" +
          '<button type="button" command="show-modal" commandfor="' + DIALOG_ID + '" data-pb-unlock="' + esc(opts.feature || "documents") + '" class="' + SECONDARY_SM + ' shrink-0 self-start sm:self-center">' + esc(cta) + "</button>" +
        "</div>" +
      "</div>"
    );
  }

  /** A locked item: shows that it exists (PB-08), but can't be opened. */
  function lockedChip(label) {
    return (
      '<span data-pb-locked-item aria-disabled="true" class="inline-flex cursor-not-allowed items-center gap-1.5 rounded border border-gray-200 bg-gray-50 px-2 py-0.5 text-sm font-medium text-gray-500 dark:border-white/10 dark:bg-white/5 dark:text-gray-400">' +
        icon("size-4 text-gray-400 dark:text-gray-500") +
        esc(label) +
        '<span class="sr-only"> (locked)</span>' +
      "</span>"
    );
  }

  /**
   * Blurred sample of a locked document (TCDM-5315, Cristian 2026-12-16: "Blurred"). The page is a generic
   * illustration (heading, lines, a small table) blurred behind a lock — never the real document, so nothing
   * readable leaks. Shows the file name under it. Not clickable.
   */
  function lockedSample(label) {
    var line = function (w) { return '<span class="block h-1 rounded-full bg-gray-300 dark:bg-white/20 ' + w + '"></span>'; };
    return (
      '<figure data-pb-locked-sample aria-disabled="true" class="flex w-28 shrink-0 cursor-not-allowed flex-col gap-2">' +
        '<div class="relative aspect-[3/4] w-full overflow-hidden rounded-md bg-white shadow-xs outline-1 -outline-offset-1 outline-gray-200 dark:bg-gray-800 dark:outline-white/10">' +
          '<div aria-hidden="true" class="flex h-full flex-col gap-1.5 p-3 blur-xs select-none">' +
            '<span class="block h-1.5 w-1/2 rounded-full bg-gray-400 dark:bg-white/30"></span>' +
            line("w-full") + line("w-5/6") + line("w-full") + line("w-2/3") +
            '<span class="mt-1 grid grid-cols-2 gap-1">' + line("w-full") + line("w-full") + line("w-full") + line("w-full") + "</span>" +
            line("w-full") + line("w-3/4") +
          "</div>" +
          '<span class="absolute inset-0 flex items-center justify-center bg-white/40 dark:bg-gray-900/40">' +
            '<span class="flex size-8 items-center justify-center rounded-full bg-white text-gray-500 shadow-xs inset-ring inset-ring-gray-200 dark:bg-gray-800 dark:text-gray-400 dark:inset-ring-white/10">' + icon("size-4") + "</span>" +
          "</span>" +
        "</div>" +
        '<figcaption class="truncate text-xs/4 font-medium text-gray-700 dark:text-gray-300" title="' + esc(label) + '">' + esc(label) + '<span class="sr-only"> (locked)</span></figcaption>' +
      "</figure>"
    );
  }

  /**
   * Placeholder purchase dialog (TCDM-5316 is open: per-payment fee, tokens or both).
   * Same el-dialog pattern, backdrop, motion and close X as the Supplier Portal "Decline Payment" dialog.
   */
  function ensureDialog() {
    if (document.getElementById(DIALOG_ID) || !document.body) return;
    var X_BTN =
      '<button type="button" command="close" commandfor="' + DIALOG_ID + '" class="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">' +
        '<span class="sr-only">Close</span>' +
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="size-5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>' +
      "</button>";
    var wrap = document.createElement("div");
    wrap.innerHTML =
      "<el-dialog>" +
        '<dialog id="' + DIALOG_ID + '" aria-labelledby="' + DIALOG_ID + '-title" class="fixed inset-0 size-auto max-h-none max-w-none overflow-y-auto bg-transparent backdrop:bg-transparent">' +
          '<el-dialog-backdrop class="fixed inset-0 bg-gray-900/75 transition-opacity data-closed:opacity-0 data-enter:duration-300 data-enter:ease-out data-leave:duration-200 data-leave:ease-in"></el-dialog-backdrop>' +
          '<div tabindex="0" class="flex min-h-full items-end justify-center p-4 text-center focus:outline-none sm:items-center sm:p-6">' +
            '<el-dialog-panel class="relative w-full transform rounded-lg bg-white text-left shadow-xl transition-all data-closed:translate-y-4 data-closed:opacity-0 data-enter:duration-300 data-enter:ease-out data-leave:duration-200 data-leave:ease-in sm:max-w-lg data-closed:sm:translate-y-0 data-closed:sm:scale-95 dark:bg-gray-900 dark:ring-1 dark:ring-white/10">' +
              '<div class="flex flex-col items-end px-4 pt-4">' + X_BTN + "</div>" +
              '<div class="flex flex-col items-center gap-2 px-6 pb-6 text-center">' +
                '<span class="flex size-11 items-center justify-center rounded-full bg-gray-100 text-gray-500 dark:bg-white/10 dark:text-gray-400">' + icon("size-5") + "</span>" +
                '<h2 id="' + DIALOG_ID + '-title" class="mt-4 text-lg/6 font-semibold text-gray-900 dark:text-white">Unlock access</h2>' +
                // TODO(confirm): what the purchase offers (per-payment fee, tokens or both) — TCDM-5316, open question 4.
                '<p class="text-sm/5 text-gray-500 dark:text-gray-400">Purchase options for this payment will be shown here.</p>' +
              "</div>" +
              '<div class="flex w-full border-t border-gray-200 px-6 py-5 dark:border-white/10">' +
                '<button type="button" command="close" commandfor="' + DIALOG_ID + '" class="w-full cursor-pointer rounded-md bg-white px-3.5 py-2.5 text-sm font-semibold text-gray-700 shadow-xs ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-white/5 dark:text-white dark:ring-white/10 dark:hover:bg-white/10 dark:focus-visible:outline-blue-400">Close</button>' +
              "</div>" +
            "</el-dialog-panel>" +
          "</div>" +
        "</dialog>" +
      "</el-dialog>";
    document.body.appendChild(wrap.firstChild);
  }

  // ---- Method of payment panel (TCDM-5310) + fee explainer (TCDM-5311) ------------------------------------

  // Demo fee table (PB-17 back office; values are placeholders, Fee levels not set — TODO(confirm)).
  // ?pbcheck=payor = the payor bears the Check fee, so the supplier sees "No fee" (PB-19).
  // ?pbfees=off   = the fee display setting is off (section 4): no fee labels, tags and explainer stay.
  function param(name) {
    try { return new URLSearchParams(window.location.search).get(name) || ""; } catch (e) { return ""; }
  }
  var CHECK_PAYOR = param("pbcheck") === "payor";
  var FEES_SHOWN = param("pbfees") !== "off";
  var METHODS = {
    card: { name: "Accept Card Payment", fee: null, full: true },
    "bank-account": { name: "Send to Bank Account", fee: null, full: false },
    "ach-plus": { name: "ACH Plus", fee: { type: "percent", value: 3 }, full: true },
    check: { name: "Request External Check", fee: CHECK_PAYOR ? null : { type: "flat", value: 25 }, full: false },
  };

  function money(amount, currency) {
    try {
      return new Intl.NumberFormat("en-US", { style: "currency", currency: currency || "USD" }).format(amount);
    } catch (e) {
      return "$" + Number(amount || 0).toFixed(2);
    }
  }
  function feeAmount(fee, amount) {
    if (!fee) return 0;
    return fee.type === "percent" ? Math.round(amount * fee.value) / 100 : fee.value;
  }
  function feeLabel(fee, currency) {
    if (!fee) return "No fee";
    return fee.type === "percent" ? fee.value + "% fee" : money(fee.value, currency) + " fee";
  }

  // Badge (Tailwind Plus small badge) + dark mode.
  var FULL_TAG =
    '<span data-pb-full class="inline-flex shrink-0 items-center rounded-md bg-blue-50 px-1.5 py-0.5 text-xs/4 font-medium text-blue-700 inset-ring inset-ring-blue-700/10 dark:bg-blue-400/10 dark:text-blue-400 dark:inset-ring-blue-400/30">Full portal access</span>';
  var INFO_ICON =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" clip-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z"/></svg>';

  /**
   * Adds the fee (or "No fee") to the right of each method row, a "Full portal access" tag on Card and ACH Plus,
   * and one information button next to the panel title that opens the fee explainer. Nothing else: no popups or
   * reminders (section 6.2). ctx = { amount, currency, payer }.
   */
  function decorateMethods(group, ctx) {
    if (!group || group.hasAttribute("data-pb-decorated")) return;
    group.setAttribute("data-pb-decorated", "");
    ctx = ctx || {};
    var radios = group.querySelectorAll('input[name="sx-payment-method"]');
    for (var i = 0; i < radios.length; i += 1) {
      var m = METHODS[radios[i].value];
      var row = radios[i].closest("label");
      if (!m || !row) continue;
      var title = row.querySelector(".font-semibold");
      if (title && m.full) {
        // Title + tag on one line (wraps under on narrow phones).
        var line = document.createElement("span");
        line.className = "flex flex-wrap items-center gap-x-2 gap-y-1";
        title.parentNode.insertBefore(line, title);
        line.appendChild(title);
        line.insertAdjacentHTML("beforeend", FULL_TAG);
      }
      if (FEES_SHOWN) {
        radios[i].insertAdjacentHTML(
          "beforebegin",
          '<span data-pb-fee="' + radios[i].value + '" class="shrink-0 text-right text-xs/4 font-medium ' +
            (m.fee ? "text-gray-900 dark:text-white" : "text-emerald-700 dark:text-emerald-400") + '">' +
            esc(feeLabel(m.fee, ctx.currency)) + "</span>",
        );
      }
    }
    var heading = document.getElementById(group.getAttribute("aria-labelledby"));
    if (heading && !heading.parentNode.querySelector("[data-pb-fee-info]")) {
      var head = document.createElement("div");
      head.className = "flex items-center justify-between gap-3";
      heading.parentNode.insertBefore(head, heading);
      head.appendChild(heading);
      head.insertAdjacentHTML(
        "beforeend",
        '<button type="button" data-pb-fee-info aria-label="How payment method fees work" class="shrink-0 cursor-pointer rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-500 active:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 dark:active:bg-white/15 dark:focus-visible:outline-blue-400">' +
          INFO_ICON + "</button>",
      );
      head.querySelector("[data-pb-fee-info]").addEventListener("click", function () { openFeeInfo(ctx); });
    }
  }

  /** Fee explainer (TCDM-5311): how the fee is calculated, the amount for this payment, what is included. */
  function openFeeInfo(ctx) {
    var M = window.OBModal;
    if (!M) return;
    var amount = Number(ctx.amount || 0);
    var rows = ["card", "bank-account", "ach-plus", "check"].map(function (key) {
      var m = METHODS[key];
      var fee = feeAmount(m.fee, amount);
      return (
        '<tr class="border-t border-gray-200 dark:border-white/10">' +
          '<td class="py-2.5 pr-3 align-top"><span class="block text-sm/5 font-medium text-gray-900 dark:text-white">' + esc(m.name) + "</span>" +
            '<span class="block text-xs/4 text-gray-500 dark:text-gray-400">' + (m.full ? "Full portal access" : "Payment only") + "</span></td>" +
          '<td class="py-2.5 pr-3 align-top text-sm/5 text-gray-700 dark:text-gray-300">' +
            (m.fee ? esc(m.fee.type === "percent" ? m.fee.value + "% of the payment" : "Flat " + money(m.fee.value, ctx.currency)) : "No fee") + "</td>" +
          '<td class="py-2.5 text-right align-top text-sm/5 font-medium whitespace-nowrap text-gray-900 tabular-nums dark:text-white">' + esc(money(amount - fee, ctx.currency)) + "</td>" +
        "</tr>"
      );
    }).join("");
    M.open(
      '<div class="flex flex-col gap-4 px-6 pb-6">' +
        '<div class="flex flex-col gap-2">' +
          '<h2 id="pb-fee-title" class="text-lg/6 font-medium text-gray-900 dark:text-white">Payment method fees</h2>' +
          // TODO(confirm) all copy: no Figma yet.
          '<p class="text-sm/5 text-gray-500 dark:text-gray-400">A fee is taken from the payment, so you receive the payment amount minus the fee. Send to Bank Account is always free.</p>' +
        "</div>" +
        '<table class="w-full text-left">' +
          '<caption class="sr-only">Fees for this payment</caption>' +
          '<thead><tr>' +
            '<th scope="col" class="pb-2 pr-3 text-xs/4 font-medium text-gray-500 dark:text-gray-400">Method</th>' +
            '<th scope="col" class="pb-2 pr-3 text-xs/4 font-medium text-gray-500 dark:text-gray-400">Fee</th>' +
            '<th scope="col" class="pb-2 text-right text-xs/4 font-medium text-gray-500 dark:text-gray-400">You receive</th>' +
          "</tr></thead>" +
          "<tbody>" + rows + "</tbody>" +
        "</table>" +
        '<p class="text-xs/4 text-gray-500 dark:text-gray-400">Based on this payment of ' + esc(money(amount, ctx.currency)) +
          '. Full portal access includes viewing and downloading your payment documents in SMART Exchange.</p>' +
      "</div>",
      "pb-fee-title",
      {
        footer:
          '<div class="flex flex-col px-6 pb-6"><button type="button" data-ob-modal-close class="' + M.PRIMARY_BUTTON + '">OK</button></div>',
      },
    );
  }

  window.SXPaidBenefits = {
    on: function () { return ON; },
    previewOnly: function () { return ON; },
    locked: locked,
    lockedNotice: lockedNotice,
    lockedChip: lockedChip,
    lockedSample: lockedSample,
    decorateMethods: decorateMethods,
    openFeeInfo: openFeeInfo,
    unlockDialogId: DIALOG_ID,
  };
})();
