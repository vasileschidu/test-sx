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
 *   decorateMethods(group, ctx) method of payment panel: fee per method, ⓘ (TCDM-5310)
 *   openFeeInfo(ctx)          fee explainer dialog (OBModal, TCDM-5311). Demo: ?pbcheck=payor, ?pbfees=off
 *
 * Demo controls: floating "Demo" switch bottom-right (like SMART Enroll); on = panel with Paid Benefits / Show fees /
 * Payor pays Check fee. Saved for the tab, page reloads. ?pbdemo=0 hides it.
 *   feeFor(method, amount)    { has, label, name, fee, gross, net } for one method on one payment (TCDM-5312 / 5313)
 *   netSettled(entry)         fee breakdown of a paid ACH Plus / payee-paid Check payment, else null (TCDM-5313)
 *   feesShown()               fee display setting on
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
    // Compact one-line notice (Cristian 2026-12-18: the card felt too big; smaller and aligned with the rest).
    return (
      '<div data-pb-locked="' + esc(opts.feature || "documents") + '" class="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm/5">' +
        icon("size-4 shrink-0 text-gray-400 dark:text-gray-500") +
        '<span class="font-medium text-gray-900 dark:text-white">' + esc(title) + "</span>" +
        '<span class="text-gray-500 dark:text-gray-400">' + esc(text) + "</span>" +
        '<button type="button" command="show-modal" commandfor="' + DIALOG_ID + '" data-pb-unlock="' + esc(opts.feature || "documents") + '" class="cursor-pointer rounded-sm font-semibold text-blue-600 transition-colors hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:hover:text-blue-300 dark:focus-visible:outline-blue-400">' + esc(cta) + "</button>" +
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
  // ?pbcheck=payor = the payor bears the Check fee, so the supplier sees "Fee applies" with no amount (PB-19).
  // ?pbfees=off   = the fee display setting is off (section 4): no fee labels, tags and explainer stay.
  // Both are kept for the tab (sessionStorage) like ?pb, so the demo panel can set them.
  function setting(name, key, fallback) {
    try {
      var q = new URLSearchParams(window.location.search).get(name);
      if (q) sessionStorage.setItem(key, q);
      return sessionStorage.getItem(key) || fallback;
    } catch (e) { return fallback; }
  }
  var CHECK_KEY = "sx_pb_check_v1";
  var FEES_KEY = "sx_pb_fees_v1";
  // Check defaults to "payor pays": no amount for the payee, the row says "Fee applies" (spec section 3; user 2026-12-18).
  var CHECK_PAYOR = setting("pbcheck", CHECK_KEY, "payor") === "payor";
  var FEES_SHOWN = setting("pbfees", FEES_KEY, "on") !== "off";
  var METHODS = {
    card: { name: "Accept Card Payment", fee: null, full: true },
    "bank-account": { name: "Send to Bank Account", fee: null, full: false },
    "ach-plus": { name: "ACH Plus", fee: { type: "flat", value: 10 }, full: true }, // Cristian 2026-12-17: flat $10 (was 3%). TODO(confirm)
    // Spec section 3: Check "Fee applies", structure pending confirmation. With no amount set (payor-pays demo
    // default) the payee sees "Fee applies" instead of an amount (user 2026-12-18). TODO(confirm)
    check: { name: "Request External Check", fee: CHECK_PAYOR ? null : { type: "flat", value: 25 }, applies: CHECK_PAYOR, full: false },
  };
  var FEE_APPLIES = "Fee applies"; // TODO(confirm)
  /** A fee exists but has no amount to show yet (Check). */
  function feeApplies(method) {
    var m = METHODS[method];
    return !!(m && !m.fee && m.applies);
  }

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

  var INFO_ICON =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" clip-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z"/></svg>';

  // Methods that include the Paid Benefit Features carry one blue badge (components skill Badge, blue, small, Square).
  // Generic wording ("benefits"), never "documents", so it holds when more features are flagged. TODO(confirm) copy.
  var BADGE_TEXT = "Benefits included";
  function badge() {
    // Badge icon variant (components skill: gap-0.5 py-0.5 pl-1 pr-2) with a sparkle (Heroicons mini sparkles).
    return '<span data-pb-badge class="inline-flex shrink-0 items-center gap-0.5 rounded border border-blue-200 bg-blue-100 py-0.5 pr-2 pl-1 text-xs/4 font-medium whitespace-nowrap text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-400">' +
      '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-3.5 shrink-0 text-blue-600 dark:text-blue-400"><path d="M7.53 1.282a.5.5 0 0 1 .94 0l.478 1.306a7.492 7.492 0 0 0 4.464 4.464l1.305.478a.5.5 0 0 1 0 .94l-1.305.478a7.492 7.492 0 0 0-4.464 4.464l-.478 1.305a.5.5 0 0 1-.94 0l-.478-1.305a7.492 7.492 0 0 0-4.464-4.464L1.282 8.47a.5.5 0 0 1 0-.94l1.306-.478a7.492 7.492 0 0 0 4.464-4.464L7.53 1.282Z"/></svg>' +
      BADGE_TEXT + "</span>";
  }
  // One short line per method under the title. TODO(confirm) copy.
  var SHORT = {
    card: "Paid by card, immediate",
    "bank-account": "Free bank transfer, 1-3 business days",
    "ach-plus": "Bank transfer, 1-3 business days",
    check: "Mailed check, 7-10 days",
  };
  /** Fee for this payment, right of the row: "$10.00 fee" (a percentage fee shows "$30.00 fee", or "3% fee" with no amount), "No fee". */
  function rowFee(method, amount, currency) {
    var m = METHODS[method];
    if (m && !m.fee && m.applies) return FEE_APPLIES;
    if (!m || !m.fee) return "No fee";
    return amount > 0 ? money(feeAmount(m.fee, amount), currency) + " fee" : feeLabel(m.fee, currency);
  }
  var INFO_BTN_CLASS =
    "-m-1 inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 dark:focus-visible:outline-blue-400";
  function infoButton() {
    return '<button type="button" data-pb-fee-info aria-haspopup="dialog" class="' + INFO_BTN_CLASS + '">' +
      INFO_ICON.replace('class="size-5"', 'class="size-4"') + '<span class="sr-only">How fees and benefits work</span></button>';
  }

  /**
   * Method of payment panel (TCDM-5310 / 5311, research 2026-12-17: one marker per row, fee on the right in dollars,
   * one net line, one info button). Each row: title + blue "Benefits included" badge (Card, ACH Plus), one short line,
   * fee on the right. Under the list one line: gross − fee = You receive (section 7.3 order) + the ⓘ.
   * ctx = { amount, currency, payer }.
   */
  function decorateMethods(group, ctx) {
    if (!group || group.hasAttribute("data-pb-decorated")) return;
    group.setAttribute("data-pb-decorated", "");
    ctx = ctx || {};
    var amount = Number(ctx.amount || 0);
    // Methods with benefits first: Card, then ACH Plus, then the payment-only ones.
    var labelOf = function (v) { var el = group.querySelector('input[name="sx-payment-method"][value="' + v + '"]'); return el && el.closest("label"); };
    var cardRow = labelOf("card"), achPlusRow = labelOf("ach-plus");
    if (cardRow && achPlusRow) cardRow.after(achPlusRow);
    var radios = group.querySelectorAll('input[name="sx-payment-method"]');
    for (var i = 0; i < radios.length; i += 1) {
      var key = radios[i].value;
      var m = METHODS[key];
      var row = radios[i].closest("label");
      if (!m || !row) continue;
      var title = row.querySelector(".font-semibold");
      if (!title) continue;
      var desc = title.nextElementSibling;
      // Check row is the compact one-line row: make it title + line like the others.
      var wrap = title.parentNode;
      if (wrap.classList.contains("flex-wrap")) {
        wrap.className = "flex min-w-0 flex-1 flex-col items-start gap-0.5";
        title.className = "text-sm leading-5 font-semibold text-gray-900 dark:text-white";
        if (desc) desc.className = "text-xs leading-4 text-gray-500 dark:text-gray-400";
      }
      if (desc && SHORT[key]) desc.textContent = SHORT[key];
      var line = document.createElement("span");
      line.className = "flex flex-wrap items-center gap-x-2 gap-y-1";
      title.parentNode.insertBefore(line, title);
      line.appendChild(title);
      if (m.full) line.insertAdjacentHTML("beforeend", badge());
      if (FEES_SHOWN) {
        radios[i].insertAdjacentHTML(
          "beforebegin",
          '<span data-pb-fee="' + key + '" class="shrink-0 text-right text-xs/4 font-medium whitespace-nowrap tabular-nums ' +
            (m.fee || m.applies ? "text-gray-900 dark:text-white" : "text-gray-700 dark:text-gray-300") + '">' +
            esc(rowFee(key, amount, ctx.currency)) + "</span>",
        );
      }
    }
    // Details of the selected method only, in a gray box UNDER its row (the row itself does not grow): what the
    // benefits are (or that the method is payment only), then gross − fee = You receive (7.3 order) and the ⓘ.
    // Opens smoothly (grid rows 0fr → 1fr, 200 ms ease-out; the box then fades in and drops 4px, 75 ms later); the box being left closes at once. The wrapper's -mt-2 cancels the list
    // gap while closed; the box's own mt-2 restores it when open.
    var wraps = [];
    for (var j = 0; j < radios.length; j += 1) {
      var r = radios[j];
      var lab = r.closest("label");
      if (!lab || !METHODS[r.value]) continue;
      var wrap = document.createElement("div");
      wrap.setAttribute("data-pb-details-wrap", r.value);
      wrap.className = "group/pbd -mt-2 grid grid-rows-[0fr] transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none data-open:grid-rows-[1fr]";
      wrap.innerHTML = '<div class="min-h-0 overflow-hidden">' + detailsHtml(r.value, amount, ctx.currency) + "</div>";
      lab.after(wrap);
      wraps.push(wrap);
    }
    var syncDetails = function () {
      var picked = group.querySelector('input[name="sx-payment-method"]:checked');
      wraps.forEach(function (w) {
        var open = !!picked && !picked.closest("label").hidden && w.getAttribute("data-pb-details-wrap") === picked.value;
        if (!open && w.hasAttribute("data-open")) {
          // The box being left closes at once, so only the new one moves the rows below.
          w.style.transition = "none";
          w.removeAttribute("data-open");
          void w.offsetHeight;
          w.style.transition = "";
        }
        w.toggleAttribute("data-open", open);
        w.setAttribute("aria-hidden", open ? "false" : "true");
        w.querySelectorAll("button").forEach(function (btn) { btn.tabIndex = open ? 0 : -1; });
      });
    };
    group.addEventListener("change", syncDetails);
    syncDetails();
    // The one info button: small gray "About fees" right of the panel title (as before the rework).
    var heading = document.getElementById(group.getAttribute("aria-labelledby"));
    if (heading && !heading.parentNode.querySelector("[data-pb-fee-info]")) {
      var head = document.createElement("div");
      head.className = "flex items-center justify-between gap-3";
      heading.parentNode.insertBefore(head, heading);
      head.appendChild(heading);
      head.insertAdjacentHTML("beforeend", aboutFeesButton());
      head.querySelector("[data-pb-fee-info]").addEventListener("click", function () { openFeeInfo(ctx); });
    }
  }

  /** The one info button: small gray "About fees" (16px info icon + word, hover gray bg). TODO(confirm) label. */
  function aboutFeesButton() {
    return '<button type="button" data-pb-fee-info aria-haspopup="dialog" class="-my-1 -mr-1.5 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 text-xs/4 font-semibold text-gray-600 hover:bg-gray-100 hover:text-gray-700 active:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-gray-200 dark:active:bg-white/15 dark:focus-visible:outline-blue-400">' +
      INFO_ICON.replace('class="size-5"', 'class="size-4"') + "About fees</button>";
  }

  var CHECK_ICON =
    '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="mt-0.5 size-4 shrink-0 text-blue-600 dark:text-blue-400"><path fill-rule="evenodd" clip-rule="evenodd" d="M12.416 3.376a.75.75 0 0 1 .208 1.04l-5 7.5a.75.75 0 0 1-1.154.114l-3-3a.75.75 0 0 1 1.06-1.06l2.353 2.353 4.493-6.74a.75.75 0 0 1 1.04-.207Z"/></svg>';
  var LOCK_MINI =
    '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="mt-0.5 size-4 shrink-0 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" clip-rule="evenodd" d="M8 1a3.5 3.5 0 0 0-3.5 3.5V7A1.5 1.5 0 0 0 3 8.5v5A1.5 1.5 0 0 0 4.5 15h7a1.5 1.5 0 0 0 1.5-1.5v-5A1.5 1.5 0 0 0 11.5 7V4.5A3.5 3.5 0 0 0 8 1Zm2 6V4.5a2 2 0 1 0-4 0V7h4Z"/></svg>';
  // What the benefits are, phase 1. TODO(confirm) copy.
  var BENEFITS = ["View and download your payment documents", "Full access to SMART Exchange features for this payment"];

  /** Gray details box shown only in the selected row (CSS group-has-checked). */
  function detailsHtml(key, amount, currency) {
    var m = METHODS[key];
    var item = function (iconHtml, text) {
      return '<li class="flex items-start gap-2">' + iconHtml + "<span>" + esc(text) + "</span></li>";
    };
    // Heading names what the box is about (user 2026-12-17: "include benefits included so it's clear what it refers to").
    var SPARK = '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-3.5 shrink-0 text-blue-600 dark:text-blue-400"><path d="M7.53 1.282a.5.5 0 0 1 .94 0l.478 1.306a7.492 7.492 0 0 0 4.464 4.464l1.305.478a.5.5 0 0 1 0 .94l-1.305.478a7.492 7.492 0 0 0-4.464 4.464l-.478 1.305a.5.5 0 0 1-.94 0l-.478-1.305a7.492 7.492 0 0 0-4.464-4.464L1.282 8.47a.5.5 0 0 1 0-.94l1.306-.478a7.492 7.492 0 0 0 4.464-4.464L7.53 1.282Z"/></svg>';
    var heading = m.full
      ? '<span data-pb-details-head class="flex items-center gap-1 font-semibold text-gray-900 dark:text-white">' + SPARK + esc(BADGE_TEXT) + "</span>"
      : '<span data-pb-details-head class="font-semibold text-gray-900 dark:text-white">Payment only</span>';
    var list = m.full
      ? BENEFITS.map(function (t) { return item(CHECK_ICON, t); }).join("")
      : item(LOCK_MINI, "Benefits such as viewing your payment documents can be unlocked later in SMART Exchange.");
    var receive = "";
    if (m.applies && !m.fee) {
      receive = '<span>A fee applies to checks. See About fees.</span>'; // TODO(confirm)
    } else if (amount > 0) {
      var info = feeFor(key, amount);
      receive = info.has && FEES_SHOWN
        ? '<span class="tabular-nums">' + esc(money(info.gross, currency)) + " − " + esc(money(info.fee, currency)) + " fee =</span>" +
          '<span class="font-semibold text-gray-900 tabular-nums dark:text-white">You receive ' + esc(money(info.net, currency)) + "</span>"
        : '<span class="font-semibold text-gray-900 tabular-nums dark:text-white">You receive ' + esc(money(info.gross, currency)) + "</span>";
    }
    return '<div data-pb-details class="mt-2 flex -translate-y-1 flex-col gap-2 rounded-md bg-gray-50 p-3 text-xs/4 text-gray-600 opacity-0 transition duration-200 ease-out group-data-open/pbd:translate-y-0 group-data-open/pbd:opacity-100 group-data-open/pbd:delay-75 motion-reduce:transition-none dark:bg-white/5 dark:text-gray-300">' +
      heading +
      '<ul class="flex flex-col gap-1.5">' + list + "</ul>" +
      '<span class="flex flex-wrap items-center gap-x-1.5 gap-y-1 border-t border-gray-200 pt-2 text-gray-500 dark:border-white/10 dark:text-gray-400">' +
        receive +
      "</span>" +
    "</div>";
  }

  /**
   * Fee and benefits explainer (TCDM-5311): what "Benefits included" means, how each fee is calculated, the amounts
   * for this payment, and that the bank transfer is always free. Short list, no table. ctx.okClass = the page's
   * primary button classes (portal); default OBModal.PRIMARY_BUTTON (onboarding).
   */
  function openFeeInfo(ctx) {
    var M = window.OBModal;
    if (!M) return;
    ctx = ctx || {};
    var amount = Number(ctx.amount || 0);
    var cur = ctx.currency;
    // Two separate groups, like fare bundles (Basic vs Main with a bag, research 2026-12-17): a blue card for the
    // methods WITH benefits (what is included, with checks) and a gray card for the payment-only methods (locked,
    // unlock later). Each card lists its methods with the fee for this payment on the right.
    var feeRow = function (key, label) {
      var m = METHODS[key];
      var value = m.applies && !m.fee ? FEE_APPLIES : !m.fee ? (key === "bank-account" ? "Free" : "No fee") : amount > 0 ? money(feeAmount(m.fee, amount), cur) : feeLabel(m.fee, cur);
      var how = m.fee ? (m.fee.type === "percent" ? m.fee.value + "% of the payment" : "Flat fee") : "";
      return '<div class="flex items-baseline justify-between gap-4">' +
        '<span class="text-sm/5 font-medium text-gray-900 dark:text-white">' + esc(label) +
          (how ? ' <span class="text-xs/4 font-normal text-gray-500 dark:text-gray-400">· ' + esc(how) + "</span>" : "") + "</span>" +
        '<span class="shrink-0 text-sm/5 tabular-nums ' + (m.fee ? "font-medium text-gray-900 dark:text-white" : "text-gray-500 dark:text-gray-400") + '">' + esc(value) + "</span>" +
      "</div>";
    };
    // Each group reads as a sentence: "When you choose" + the methods as chips (icon + name + fee for this payment,
    // same look as the Payment Program method chips, payment-program-config.js methodChip) → what you get.
    var MOP_ICON = {
      card: "M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3m-3.75 3h15a2.25 2.25 0 0 0 2.25-2.25V6.75A2.25 2.25 0 0 0 19.5 4.5h-15a2.25 2.25 0 0 0-2.25 2.25v10.5A2.25 2.25 0 0 0 4.5 19.5Z",
      bank: "M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.36 48.36 0 0 0 12 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75Z",
      check: "M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z",
    };
    var chip = function (key, label, iconName) {
      var m = METHODS[key];
      var value = m.applies && !m.fee ? FEE_APPLIES : !m.fee ? (key === "bank-account" ? "Free" : "No fee") : amount > 0 ? money(feeAmount(m.fee, amount), cur) + " fee" : feeLabel(m.fee, cur);
      return '<span class="inline-flex items-center gap-1.5 rounded-md bg-white px-1.5 py-1 text-xs/4 ring-1 ring-gray-200 ring-inset dark:bg-white/5 dark:ring-white/10">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" class="size-4 shrink-0 text-gray-600 dark:text-gray-400"><path stroke-linecap="round" stroke-linejoin="round" d="' + MOP_ICON[iconName] + '"/></svg>' +
        '<span class="font-medium text-gray-950 dark:text-white">' + esc(label) + "</span>" +
        '<span class="tabular-nums text-gray-500 dark:text-gray-400">' + esc(value) + "</span>" +
      "</span>";
    };
    var group = function (tone, line, badgeHtml, chips, what) {
      return '<div class="flex flex-col gap-3 rounded-lg p-4 ' + tone + '">' +
        '<div class="flex items-center justify-between gap-3">' +
          '<h3 class="text-sm/5 font-semibold text-gray-900 dark:text-white">When you choose</h3>' + badgeHtml +
        "</div>" +
        '<div class="flex flex-wrap gap-2">' + chips + "</div>" +
        '<div class="border-t pt-3 ' + line + '">' + what + "</div>" +
      "</div>";
    };
    var withBenefits = group(
      "bg-blue-50 ring-1 ring-blue-200 ring-inset dark:bg-blue-400/10 dark:ring-blue-400/20",
      "border-blue-200 dark:border-blue-400/20",
      badge(),
      chip("card", "Card", "card") + chip("ach-plus", "ACH Plus", "bank"),
      '<div class="flex flex-col gap-1.5 text-xs/4 text-gray-700 dark:text-gray-300"><p>You get paid and you get:</p><ul class="flex flex-col gap-1.5">' +
        BENEFITS.map(function (t) { return '<li class="flex items-start gap-2">' + CHECK_ICON.replace("mt-0.5 ", "") + "<span>" + esc(t) + "</span></li>"; }).join("") +
      "</ul></div>"
    );
    var paymentOnly = group(
      "bg-gray-50 ring-1 ring-gray-200 ring-inset dark:bg-white/5 dark:ring-white/10",
      "border-gray-200 dark:border-white/10",
      '<span class="inline-flex shrink-0 items-center rounded border border-gray-200 bg-gray-100 px-2 py-0.5 text-xs/4 font-medium whitespace-nowrap text-gray-700 dark:border-white/15 dark:bg-white/10 dark:text-gray-300">Payment only</span>',
      chip("bank-account", "Send to Bank Account", "bank") + chip("check", "Check", "check"),
      '<p class="flex items-start gap-2 text-xs/4 text-gray-700 dark:text-gray-300">' + LOCK_MINI.replace("mt-0.5 ", "") +
        "<span>You get paid. Benefits stay locked, and you can unlock them later in SMART Exchange.</span></p>"
    );
    M.open(
      '<div class="flex flex-col gap-4 px-6 pb-6">' +
        // TODO(confirm) all copy: no Figma yet.
        '<div class="flex flex-col gap-1">' +
          '<h2 id="pb-fee-title" class="text-lg/6 font-medium text-gray-900 dark:text-white">Fees and benefits</h2>' +
          '<p class="text-sm/5 text-gray-500 dark:text-gray-400">' + (amount > 0 ? "For this payment of " + esc(money(amount, cur)) + ". " : "") + "Fees are taken from the payment.</p>" +
        "</div>" +
        withBenefits + paymentOnly +
      "</div>",
      "pb-fee-title",
      {
        footer:
          '<div class="flex flex-col px-6 pb-6 ' + (ctx.okClass ? "sm:items-end" : "") + '"><button type="button" data-ob-modal-close class="' + (ctx.okClass || M.PRIMARY_BUTTON) + '">OK</button></div>',
      },
    );
  }

  // ---- Demo controls (prototype only) ----------------------------------------------------------------------
  // Same pattern as SMART Enroll (shell.js #se-demo-bar): a "Demo" switch bottom-right; on = a small panel above it with
  // the Paid Benefits settings. A change is saved for the tab and the page reloads, so every screen reads the same state.
  // ?pbdemo=0 hides the whole thing (clean screenshots / client demos).
  var DEMO_ON_KEY = "sx_pb_demo_on_v1"; // localStorage, "1" = panel open
  var DEMO_HIDDEN = (function () {
    try { return new URLSearchParams(window.location.search).get("pbdemo") === "0"; } catch (e) { return false; }
  })();
  function demoOpen() {
    try { return localStorage.getItem(DEMO_ON_KEY) === "1"; } catch (e) { return false; }
  }
  // Switch + small toggle: copied from shell.js (DEMO_SWITCH / DEMO_SWITCH_INNER).
  var DEMO_SWITCH =
    "group inline-flex cursor-pointer items-center gap-2 rounded-lg bg-white py-1 pr-1 pl-3 text-xs/4 font-medium text-gray-700 shadow-lg ring-1 ring-gray-900/10 hover:bg-gray-50 hover:text-gray-900 active:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-gray-800 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-gray-700 dark:hover:text-white dark:active:bg-gray-600 dark:focus-visible:outline-blue-400";
  function toggleTrack() {
    return '<span aria-hidden="true" class="relative inline-flex h-5 w-9 shrink-0 rounded-full bg-gray-200 inset-ring inset-ring-gray-900/5 transition-colors duration-200 ease-in-out group-aria-checked:bg-blue-600 motion-reduce:transition-none dark:bg-white/10 dark:inset-ring-white/10 dark:group-aria-checked:bg-blue-500">' +
      '<span class="absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-xs ring-1 ring-gray-900/5 transition-transform duration-200 ease-in-out group-aria-checked:translate-x-4 motion-reduce:transition-none"></span></span>';
  }
  var ROW =
    "group flex w-full cursor-pointer items-center justify-between gap-4 rounded-md px-2 py-1.5 text-left text-xs/4 text-gray-700 hover:bg-gray-50 active:bg-gray-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent dark:text-gray-300 dark:hover:bg-white/5 dark:active:bg-white/10 dark:focus-visible:outline-blue-400";

  function demoRows() {
    return [
      { id: "pb", label: "Paid Benefits", hint: "Payor and payee both flagged", on: ON, set: function (v) { sessionStorage.setItem(KEY, v ? "1" : "0"); } },
      { id: "fees", label: "Show fees", hint: "Fee next to each method", on: FEES_SHOWN, needsPb: true, set: function (v) { sessionStorage.setItem(FEES_KEY, v ? "on" : "off"); } },
      { id: "check", label: "Payor pays Check fee", hint: "Check shows Fee applies", on: CHECK_PAYOR, needsPb: true, set: function (v) { sessionStorage.setItem(CHECK_KEY, v ? "payor" : "payee"); } },
    ];
  }

  // Drop the PB params from the URL on reload, otherwise they would override the panel.
  function reloadClean() {
    try {
      var u = new URL(window.location.href);
      ["pb", "pbfees", "pbcheck"].forEach(function (k) { u.searchParams.delete(k); });
      window.location.replace(u.toString());
    } catch (e) { window.location.reload(); }
  }

  function renderDemo() {
    if (DEMO_HIDDEN || !document.body) return;
    var bar = document.getElementById("pb-demo-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "pb-demo-bar";
      bar.setAttribute("role", "region");
      bar.setAttribute("aria-label", "Demo controls");
      bar.setAttribute("data-toast-avoid", "");
      // Phones (< 640): in the page flow after the content (like SMART Enroll), so it never covers the footer.
      bar.className = "z-20 flex flex-col items-center gap-2 p-4 sm:fixed sm:right-4 sm:bottom-4 sm:items-end sm:p-0";
      bar.innerHTML =
        '<div data-pb-demo-panel class="w-64 rounded-lg bg-white p-2 shadow-lg ring-1 ring-gray-900/10 dark:bg-gray-800 dark:ring-white/10">' +
          '<p class="px-2 pt-1 pb-2 text-xs/4 font-semibold text-gray-900 dark:text-white">Paid Benefits demo</p>' +
          '<div data-pb-demo-rows class="flex flex-col"></div>' +
        "</div>" +
        '<button type="button" id="pb-demo-switch" role="switch" class="' + DEMO_SWITCH + '"><span>Demo</span>' + toggleTrack() + "</button>";
      document.body.appendChild(bar);
      // Room at the page end (sm+) so the fixed switch never covers the last row / footer once scrolled down.
      document.body.classList.add("sm:pb-16");
      bar.querySelector("#pb-demo-switch").addEventListener("click", function () {
        try { localStorage.setItem(DEMO_ON_KEY, demoOpen() ? "0" : "1"); } catch (e) { /* private mode */ }
        renderDemo();
      });
      bar.querySelector("[data-pb-demo-rows]").addEventListener("click", function (e) {
        var btn = e.target.closest("[data-pb-demo-row]");
        if (!btn || btn.disabled) return;
        var row = demoRows().filter(function (r) { return r.id === btn.getAttribute("data-pb-demo-row"); })[0];
        if (!row) return;
        try { row.set(!row.on); } catch (err) { /* private mode */ }
        reloadClean();
      });
      window.addEventListener("storage", function (e) { if (e.key === DEMO_ON_KEY) renderDemo(); });
    }
    var open = demoOpen();
    bar.querySelector("#pb-demo-switch").setAttribute("aria-checked", open ? "true" : "false");
    var panel = bar.querySelector("[data-pb-demo-panel]");
    panel.hidden = !open;
    panel.querySelector("[data-pb-demo-rows]").innerHTML = demoRows().map(function (r) {
      var off = r.needsPb && !ON;
      return '<button type="button" role="switch" data-pb-demo-row="' + r.id + '" aria-checked="' + (r.on ? "true" : "false") + '"' + (off ? " disabled" : "") + ' class="' + ROW + '">' +
        '<span class="flex min-w-0 flex-col"><span class="font-medium text-gray-900 dark:text-white">' + esc(r.label) + "</span>" +
        '<span class="text-gray-500 dark:text-gray-400">' + esc(r.hint) + "</span></span>" + toggleTrack() + "</button>";
    }).join("");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", renderDemo);
  else renderDemo();

  /**
   * Fee for one method on one payment (TCDM-5312 / 5313). method: card | bank-account | ach-plus | check.
   * → { has, label ("3% fee" / "No fee"), name (fee line label), fee, gross, net } (fee/gross/net are numbers).
   */
  function feeFor(method, amount) {
    var m = METHODS[method];
    var gross = Number(amount) || 0;
    var fee = 0;
    if (m && m.fee) fee = m.fee.type === "percent" ? Math.round(gross * m.fee.value) / 100 : m.fee.value;
    return {
      has: !!(m && m.fee),
      label: feeLabel(m && m.fee),
      // [Fee Name TBD] in the requirements (7.3). TODO(confirm)
      name: m && m.fee ? (method === "check" ? "Check fee" : "ACH Plus fee") + (m.fee.type === "percent" ? " (" + m.fee.value + "%)" : "") : "",
      fee: fee,
      gross: gross,
      net: Math.max(0, gross - fee),
    };
  }

  /**
   * A paid, net-settled payment (ACH Plus, or Check when the payee bears the fee) → its feeFor() breakdown, else null
   * (TCDM-5313). Demo data: entry.paidBenefitMethod = "ach-plus" | "check".
   */
  function netSettled(entry) {
    if (!ON || !entry || String(entry.status || "").toLowerCase() !== "paid") return null;
    var m = methodOf(entry);
    var key = m === "ach-plus" || m === "ach plus" ? "ach-plus" : m === "check" ? "check" : "";
    if (!key) return null;
    var info = feeFor(key, entry.amount);
    return info.has ? info : null;
  }

  window.SXPaidBenefits = {
    feeFor: feeFor,
    netSettled: netSettled,
    feesShown: function () { return FEES_SHOWN; },
    money: money,
    on: function () { return ON; },
    previewOnly: function () { return ON; },
    locked: locked,
    lockedNotice: lockedNotice,
    lockedChip: lockedChip,
    lockedSample: lockedSample,
    decorateMethods: decorateMethods,
    openFeeInfo: openFeeInfo,
    badge: badge,
    shortLine: function (key) { return SHORT[key] || ""; },
    rowFee: rowFee,
    feeApplies: feeApplies,
    infoButton: infoButton,
    details: detailsHtml,
    aboutFeesButton: aboutFeesButton,
    unlockDialogId: DIALOG_ID,
  };
})();
