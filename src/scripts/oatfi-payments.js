/**
 * oatfi-payments.js — sandbox proposal for the OatFi SX Outbound > Pending table (Figma R2 OatFi, 
 * Payments > Pending Tab, frame 7640:28766).
 *
 * ACH Debit rows paid to OatFi: the debit account lives in OatFi and needs one extra API call per payment (PO), so
 * the table makes no call. Payment Reference shows text only: "Default account" + info tooltip (OatFi confirms
 * the account when the payment is processed). Expanding the row = the one API call: the Account Details card shows a
 * 1.5 s skeleton, then the account + the "most likely" note. The result is cached per row (no second call).
 * Pay Early opens the Initiate a Payment page (oatfi-pay-early.html), where Pay Early lets the user pick the account.
 * All copy TODO(confirm).
 */
(function () {
  "use strict";

  var ROWS = [
    { id: "KQ5-B", amount: "$1,892.00", recipient: "Cargo Co.", method: "Financing", ref: "1728", date: "Oct 28, 2025", status: "hold" },
    { id: "LC7-C", amount: "$6,663.00", recipient: "OatFi", method: "ACH Debit", ref: null, date: "Oct 28, 2025", status: "scheduled",
      account: { id: "1728", name: "Big Kahuna Burger Ltd", routing: "8282" } },
    { id: "TN1-F", amount: "$30,317.00", recipient: "Cargo Co.", method: "Financing", ref: "1728", date: "Oct 22, 2025", status: "hold" },
    { id: "PL2-D", amount: "$4,120.00", recipient: "OatFi", method: "ACH Debit", ref: null, date: "Oct 31, 2025", status: "scheduled",
      account: { id: "1728", name: "Big Kahuna Burger Ltd", routing: "8282" } },
    { id: "FX8-C", amount: "$1,785.00", recipient: "Cargo Co.", method: "Financing", ref: "1728", date: "Oct 15, 2025", status: "hold" },
    { id: "MR2-A", amount: "$12,480.00", recipient: "OatFi", method: "ACH Debit", ref: "4410", date: "Oct 12, 2025", status: "progress" },
    { id: "HG4-D", amount: "$2,487,240.00", recipient: "Cargo Co.", method: "Financing", ref: "1728", date: "Oct 10, 2025", status: "hold" }
  ];
  var expanded = {};
  var loaded = {}; // rowId -> true once the OatFi account call has returned (cache)
  var loading = {};
  var LOAD_MS = 1500;

  var OV = "text-xs/4 font-medium tracking-wide text-gray-500 uppercase dark:text-gray-400";
  var BANK =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4 shrink-0 text-gray-500 dark:text-gray-400"><path fill-rule="evenodd" d="M9.674 2.075a.75.75 0 0 1 .652 0l7.25 3.5A.75.75 0 0 1 17 6.957V16.5h.25a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1 0-1.5H3V6.957a.75.75 0 0 1-.576-1.382l7.25-3.5ZM11 6a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM7.5 9.75a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5Zm3.25 0a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5Zm3.25 0a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5Z" clip-rule="evenodd" /></svg>';
  var INFO =
    '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4"><path fill-rule="evenodd" d="M15 8A7 7 0 1 1 1 8a7 7 0 0 1 14 0ZM9 5a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM6.75 8a.75.75 0 0 0 0 1.5h.75v1.75a.75.75 0 0 0 1.5 0v-2.5A.75.75 0 0 0 8.25 8h-1.5Z" clip-rule="evenodd" /></svg>';
  var CHEVRON =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 transition-transform"><path fill-rule="evenodd" d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>';

  // Badge component (components skill "Badge", Figma SMART System 13387:1709), same markup as buildBadgeHTML in
  // bills-payables-table.js. Statuses = square large + icon; "Default" / "Not confirmed" = rounded small.
  var BADGE_COLORS = {
    gray: "border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300",
    yellow: "border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-400",
    blue: "border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-400"
  };
  function badge(label, color, rounded, icon) {
    return '<span class="inline-flex shrink-0 items-center justify-center border font-medium whitespace-nowrap ' +
      (rounded ? "rounded-full text-xs/4 " : "rounded text-sm/5 ") + (icon ? "gap-0.5 py-0.5 pl-1 pr-2 " : "px-2 py-0.5 ") +
      BADGE_COLORS[color] + '">' + (icon || "") + label + "</span>";
  }
  // Figma status icons, 14px files in src/assets/table (same as the SX Payments table).
  function tableIcon(name) {
    return '<img src="../../../src/assets/table/' + name + '.svg" alt="" width="14" height="14" class="size-3.5 shrink-0" />';
  }
  var BADGE = {
    hold: badge("On Hold", "yellow", false, tableIcon("clock-14")),
    scheduled: badge("Scheduled", "blue", false, tableIcon("calendar-14")),
    progress: badge("In Progress", "blue", false, tableIcon("progress-14"))
  };
  var FILE_ICON = tableIcon("document-text-14");
  var NOT_CONFIRMED = badge("Not confirmed", "yellow", true);
  var PAY_NOW_CLS =
    "inline-flex cursor-pointer items-center rounded-md bg-white px-2.5 py-1.5 text-sm font-semibold whitespace-nowrap text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/5 dark:hover:bg-white/20 dark:focus-visible:outline-blue-500";

  function isOatfiDebit(r) { return r.method === "ACH Debit" && !r.ref; }

  function refCell(r) {
    if (r.ref) return '<span class="inline-flex items-center gap-1.5 font-medium text-gray-900 dark:text-white">' + BANK + r.ref + "</span>";
    // No API call in the table: text only, tooltip explains it's not final.
    return (
      '<span class="inline-flex items-center gap-1 text-gray-500 dark:text-gray-400">Default account' +
      '<span tabindex="0" role="img" aria-label="More info" data-tooltip="Default account to be used. Can change when processed." class="cursor-help rounded-full text-gray-400 hover:text-gray-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:text-gray-400">' + INFO + "</span></span>"
    );
  }

  function payNow(r) {
    return '<a href="oatfi-pay-early.html' + location.search + '" class="' + PAY_NOW_CLS + '">Pay Early<span class="sr-only"> ' + r.id + "</span></a>";
  }

  function descRow(label, value) {
    return (
      '<div class="grid grid-cols-2 gap-4 self-stretch">' +
      '<span class="text-sm font-medium text-gray-900 dark:text-gray-100">' + label + "</span>" +
      '<span class="text-sm font-normal text-gray-700 dark:text-gray-300">' + value + "</span></div>"
    );
  }
  // A value that comes from the OatFi call: a 16px bar in a 20px line while loading, then the text fades in. Same height
  // in both states, and everything around it (labels, Manage, blue alert) is there from the start, so nothing moves.
  function loadedValue(ready, value, barWidth) {
    return ready
      ? '<span class="transition-opacity duration-200 motion-reduce:transition-none starting:opacity-0">' + value + "</span>"
      : '<span aria-hidden="true" class="flex h-5 animate-pulse items-center motion-reduce:animate-none"><span class="h-4 ' + barWidth + ' rounded-sm bg-gray-200 dark:bg-white/10"></span></span>';
  }

  // Blue info alert under the details box, same look as the note on the pay page (oatfi-pay-early.js
  // accountNote). Copy: Cristian, 2026-12-24.
  var ACCOUNT_NOTE =
    '<div class="mt-3 flex items-start gap-2 self-stretch rounded-md border border-blue-200 bg-blue-50 p-3 text-sm/5 whitespace-normal text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200">' +
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-blue-600 dark:text-blue-400"><path fill-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" clip-rule="evenodd" /></svg>' +
    '<p>Your default bank account for OatFi payments. The final account is confirmed after processing.</p></div>';

  function accountCard(r) {
    var ready = loaded[r.id];
    var a = r.account;
    var body =
      descRow("Account Source", 'OatFi <a href="#" data-op-manage class="ml-1 inline-flex items-center gap-1 font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300">Manage <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path fill-rule="evenodd" d="M4.25 5.5a.75.75 0 0 0-.75.75v8.5c0 .414.336.75.75.75h8.5a.75.75 0 0 0 .75-.75v-4a.75.75 0 0 1 1.5 0v4A2.25 2.25 0 0 1 12.75 17h-8.5A2.25 2.25 0 0 1 2 14.75v-8.5A2.25 2.25 0 0 1 4.25 4h5a.75.75 0 0 1 0 1.5h-5Z" clip-rule="evenodd" /><path fill-rule="evenodd" d="M6.194 12.753a.75.75 0 0 0 1.06.053L16.5 4.44v2.81a.75.75 0 0 0 1.5 0v-4.5a.75.75 0 0 0-.75-.75h-4.5a.75.75 0 0 0 0 1.5h2.553l-9.056 8.194a.75.75 0 0 0-.053 1.06Z" clip-rule="evenodd" /></svg><span class="sr-only">(opens OatFi)</span></a>') +
      descRow("Name on Account", loadedValue(ready, a.name, "w-36")) +
      descRow("Routing Number", loadedValue(ready, "••••" + a.routing, "w-16")) +
      descRow("Account Number", loadedValue(ready, "••••" + a.id, "w-16")) +
      (ready ? "" : '<span class="sr-only" role="status">Loading account details from OatFi…</span>');
    return (
      '<div class="flex w-full max-w-[460px] flex-col items-start">' +
      '<div class="flex items-center gap-2 self-stretch rounded-t-md border border-gray-200 bg-gray-100 px-4 py-2 dark:border-white/10 dark:bg-white/10">' +
      '<span class="text-sm font-semibold text-gray-900 dark:text-gray-100">Account Details</span>' + NOT_CONFIRMED + "</div>" +
      '<div aria-busy="' + (ready ? "false" : "true") + '" class="flex flex-col items-start gap-2 self-stretch rounded-b-md border-r border-b border-l border-gray-200 bg-gray-50 p-4 dark:border-white/10 dark:bg-white/5">' +
      body + "</div>" + ACCOUNT_NOTE + "</div>"
    );
  }

  function section(label, content) {
    return (
      '<div class="flex flex-col gap-2 border-b border-gray-100 px-4 py-3 sm:flex-row sm:gap-4 dark:border-white/5">' +
      '<div class="' + OV + ' sm:w-39 sm:shrink-0 sm:pt-0.5">' + label + "</div>" +
      '<div class="min-w-0 flex-1 text-sm/5 text-gray-900 dark:text-white">' + content + "</div></div>"
    );
  }

  function detailRow(r) {
    var html =
      section("Status", BADGE[r.status]) +
      section("Attachments", badge("file01.xml", "gray", false, FILE_ICON));
    if (isOatfiDebit(r)) {
      html += section("Actions", payNow(r));
      html += section("Payment Method Details",
        '<div data-op-card="' + r.id + '" class="min-w-0">' + accountCard(r) + "</div>"); // card directly after the label, as in the SX Payments rows
    } else {
      html += section("Payment Method Details", r.method + (r.ref ? " · ••••" + r.ref : ""));
    }
    return '<tr data-op-detail="' + r.id + '"><td colspan="8" class="bg-white p-0 dark:bg-gray-900"><div class="mx-0 border-b border-gray-200 dark:border-white/10">' + html + "</div></td></tr>";
  }

  function rowHtml(r) {
    var open = !!expanded[r.id];
    var td = "px-2 py-3 text-sm/5 whitespace-nowrap";
    return (
      '<tr data-row class="cursor-pointer border-b border-gray-200 ' + (open ? "bg-gray-50 dark:bg-white/5" : "hover:bg-gray-50 dark:hover:bg-white/5") + ' dark:border-white/10">' +
      '<td class="w-10 py-3"><button type="button" data-op-toggle="' + r.id + '" aria-expanded="' + open + '" aria-label="Details for ' + r.id + '" class="flex size-8 cursor-pointer items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-400 dark:hover:bg-white/10 [&[aria-expanded=true]_svg]:rotate-90">' + CHEVRON + "</button></td>" +
      '<td class="' + td + ' text-right font-medium text-gray-900 dark:text-white">' + r.amount + ' <span class="font-normal text-gray-500 dark:text-gray-400">USD</span></td>' +
      '<td class="' + td + ' text-gray-500 dark:text-gray-400">' + r.id + "</td>" +
      '<td class="' + td + ' font-medium text-gray-900 dark:text-white">' + r.recipient + "</td>" +
      '<td class="' + td + ' text-gray-900 dark:text-white">' + r.method + "</td>" +
      '<td class="' + td + '">' + refCell(r) + "</td>" +
      '<td class="' + td + ' text-gray-500 dark:text-gray-400">' + r.date + "</td>" +
      '<td class="' + td + '"><div class="flex items-center justify-between gap-3">' + BADGE[r.status] + (isOatfiDebit(r) ? payNow(r) : "") + "</div></td>" +
      "</tr>" +
      (open ? detailRow(r) : "")
    );
  }

  function render() {
    var host = document.querySelector("[data-op-table]");
    if (!host) return;
    var th = "px-2 py-3 text-left " + OV + " whitespace-nowrap";
    host.innerHTML =
      '<table class="w-full min-w-[980px]"><thead><tr class="border-b border-gray-200 dark:border-white/10">' +
      '<th class="w-10"><span class="sr-only">Expand</span></th>' +
      '<th scope="col" class="' + th + ' text-right">Amount</th>' +
      '<th scope="col" class="' + th + '">Invoice #</th>' +
      '<th scope="col" class="' + th + '">Recipient</th>' +
      '<th scope="col" class="' + th + '">Payment Method</th>' +
      '<th scope="col" class="' + th + '">Payment Reference</th>' +
      '<th scope="col" class="' + th + '">To Be Processed</th>' +
      '<th scope="col" class="' + th + '">Status</th>' +
      "</tr></thead><tbody>" + ROWS.map(rowHtml).join("") + "</tbody></table>";
  }

  function byId(id) { for (var i = 0; i < ROWS.length; i++) if (ROWS[i].id === id) return ROWS[i]; return null; }

  // The expand = the one OatFi account call (demo: 1.5 s). Cached: re-expanding shows the result at once.
  function fetchAccount(r) {
    if (loaded[r.id] || loading[r.id]) return;
    loading[r.id] = true;
    setTimeout(function () {
      loading[r.id] = false;
      loaded[r.id] = true;
      var card = document.querySelector('[data-op-card="' + r.id + '"]');
      if (card) card.innerHTML = accountCard(r);
    }, LOAD_MS);
  }

  function init() {
    render();
    document.addEventListener("click", function (e) {
      var t = e.target.closest("[data-op-toggle]");
      // The whole row opens the details, as in the SX Payments table; links, buttons and the info icon keep their own click.
      var row = !t && e.target.closest("[data-op-table] tr[data-row]");
      var viaRow = row && !e.target.closest("button, a, input, label, select, textarea, [data-tooltip]") && !String(window.getSelection());
      if (viaRow) t = row.querySelector("[data-op-toggle]");
      if (t) {
        var id = t.getAttribute("data-op-toggle");
        expanded[id] = !expanded[id];
        render();
        var r = byId(id);
        if (expanded[id] && r && isOatfiDebit(r)) fetchAccount(r);
        var again = document.querySelector('[data-op-toggle="' + id + '"]');
        if (again && !viaRow) again.focus();
      }
      if (e.target.closest("[data-op-manage]")) {
        e.preventDefault();
        if (typeof window.showGlobalTopToast === "function") window.showGlobalTopToast("Opens your accounts in OatFi (demo).");
      }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
