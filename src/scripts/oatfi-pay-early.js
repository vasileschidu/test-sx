/**
 * oatfi-pay-early.js — sandbox proposal for the OatFi SX "Initiate a Payment" page (ACH Debit loan repayment).
 *
 * Problem in the current Figma ( R2 OatFi, ACH Debit - Pay Now Page): the page shows an account dropdown,
 * but a change only counts when the user clicks Pay Early; leave the page and it resets to the default account.
 * Proposal (user 2026-12-23): same page as Figma 7256:108949, but the Account dropdown is disabled and the blue note
 * says the account can only be changed in Pay Early (the dialog holds the account choice). Note copy TODO(confirm).
 */
(function () {
  "use strict";

  var AMOUNT = "$6,663.00";
  var ACCOUNTS = [
    { id: "1728", name: "Big Kahuna Burger Ltd", routing: "8282", isDefault: true },
    { id: "4410", name: "Big Kahuna Burger Ltd", routing: "0219" },
    { id: "9035", name: "Big Kahuna Burger Ltd", routing: "6610" }
  ];
  var params = new URLSearchParams(location.search);
  var state = { paid: false, paidFrom: null };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function acct(id) {
    for (var i = 0; i < ACCOUNTS.length; i++) if (ACCOUNTS[i].id === id) return ACCOUNTS[i];
    return ACCOUNTS[0];
  }

  var BANK_ICON =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4 shrink-0 text-gray-500 dark:text-gray-400"><path fill-rule="evenodd" d="M9.674 2.075a.75.75 0 0 1 .652 0l7.25 3.5A.75.75 0 0 1 17 6.957V16.5h.25a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1 0-1.5H3V6.957a.75.75 0 0 1-.576-1.382l7.25-3.5ZM11 6a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM7.5 9.75a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5Zm3.25 0a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5Zm3.25 0a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5Z" clip-rule="evenodd" /></svg>';
  var EXT_ICON =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path fill-rule="evenodd" d="M4.25 5.5a.75.75 0 0 0-.75.75v8.5c0 .414.336.75.75.75h8.5a.75.75 0 0 0 .75-.75v-4a.75.75 0 0 1 1.5 0v4A2.25 2.25 0 0 1 12.75 17h-8.5A2.25 2.25 0 0 1 2 14.75v-8.5A2.25 2.25 0 0 1 4.25 4h5a.75.75 0 0 1 0 1.5h-5Z" clip-rule="evenodd" /><path fill-rule="evenodd" d="M6.194 12.753a.75.75 0 0 0 1.06.053L16.5 4.44v2.81a.75.75 0 0 0 1.5 0v-4.5a.75.75 0 0 0-.75-.75h-4.5a.75.75 0 0 0 0 1.5h2.553l-9.056 8.194a.75.75 0 0 0-.053 1.06Z" clip-rule="evenodd" /></svg>';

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
  var BADGE_DEFAULT = badge("Default", "blue", true);
  var BADGE_PROCESSING = badge("Processing", "blue", false, '<img src="../../../src/assets/table/progress-14.svg" alt="" width="14" height="14" class="size-3.5 shrink-0" />');

  // @description list row (memory: label medium, value normal, grid-cols-2).
  function row(label, value) {
    return (
      '<div class="grid grid-cols-2 gap-4 self-stretch">' +
      '<span class="text-sm font-medium text-gray-900 dark:text-gray-100">' + label + "</span>" +
      '<span class="text-sm font-normal text-gray-700 dark:text-gray-300">' + value + "</span>" +
      "</div>"
    );
  }

  // @details card (header + body).
  function detailsCard(title, badge, body) {
    return (
      '<div class="flex flex-col items-start self-stretch">' +
      '<div class="flex items-center justify-between gap-2 self-stretch rounded-t-md border border-gray-200 bg-gray-100 px-4 py-2 dark:border-white/10 dark:bg-white/10">' +
      '<span class="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-gray-100">' + title + (badge || "") + "</span>" +
      "</div>" +
      '<div class="flex flex-col items-start gap-2 self-stretch rounded-b-md border-r border-b border-l border-gray-200 bg-gray-50 p-4 dark:border-white/10 dark:bg-white/5">' +
      body +
      "</div></div>"
    );
  }

  function accountRows(a, withManage) {
    var src = "OatFi" + (withManage
      ? ' <a href="#" data-pe-manage class="ml-1 inline-flex items-center gap-1 rounded-sm font-semibold text-blue-600 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:hover:text-blue-300">Manage ' + EXT_ICON + '<span class="sr-only">(opens OatFi)</span></a>'
      : "");
    return (
      row("Account Source", src) +
      row("Name on Account", esc(a.name)) +
      row("Routing Number", "••••" + a.routing) +
      row("Account Number", "••••" + a.id)
    );
  }

  /* ---------- Page: Account (Figma 7256:116704) ---------- */

  // Disabled account field (the Figma "Account" dropdown, read-only here: the account can only change in Pay Early).
  // Same trigger as the @input field el-select, disabled look: gray-50 fill, gray-500 text, gray-200 outline.
  function accountField(a) {
    return '<button type="button" id="pe-acct-ro" disabled aria-labelledby="pe-acct-title pe-acct-ro"' + (state.paid ? "" : ' aria-describedby="pe-acct-note"') + ' class="grid w-full cursor-not-allowed grid-cols-1 rounded-md bg-gray-50 py-1.5 pr-2 pl-3 text-left text-gray-500 outline-1 -outline-offset-1 outline-gray-200 sm:text-sm/6 dark:bg-white/5 dark:text-gray-400 dark:outline-white/5">' +
      '<span class="col-start-1 row-start-1 flex items-center gap-2 pr-6">' + BANK_ICON + '<span class="truncate">Account ••••' + a.id + "</span>" + (a.isDefault && !state.paid ? BADGE_DEFAULT : "") + "</span>" +
      '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="col-start-1 row-start-1 size-5 self-center justify-self-end text-gray-400 sm:size-4 dark:text-gray-500"><path d="M5.22 10.22a.75.75 0 0 1 1.06 0L8 11.94l1.72-1.72a.75.75 0 1 1 1.06 1.06l-2.25 2.25a.75.75 0 0 1-1.06 0l-2.25-2.25a.75.75 0 0 1 0-1.06ZM10.78 5.78a.75.75 0 0 1-1.06 0L8 4.06 6.28 5.78a.75.75 0 0 1-1.06-1.06l2.25-2.25a.75.75 0 0 1 1.06 0l2.25 2.25a.75.75 0 0 1 0 1.06Z" clip-rule="evenodd" fill-rule="evenodd" /></svg>' +
      "</button>";
  }

  // Blue info note (Figma 13255:67422 look), moved out of the card to sit under the disabled dropdown it explains
  // (user 2026-12-23). Names the scheduled date, so it follows a reschedule. Copy TODO(confirm).
  function accountNote() {
    return '<div id="pe-acct-note" class="flex items-start gap-2 self-stretch rounded-md border border-blue-200 bg-blue-50 p-3 text-sm/5 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200">' +
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-blue-600 dark:text-blue-400"><path fill-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" clip-rule="evenodd" /></svg>' +
    '<p>This account is for the <span class="font-semibold">scheduled payment on ' + fmtLong(sched.date) + "</span>. To pay from a different account, choose Pay Early. To change your default account, choose Manage.</p></div>";
  }

  // Bill Reference copy icon (Figma 13245:59948): shared OBModal copy button.
  function renderCopy() {
    var c = document.querySelector("[data-pe-copy]");
    if (c && window.OBModal) c.innerHTML = window.OBModal.copyButton("Bill Reference", "LC7-C");
  }

  function renderAccount() {
    var host = document.querySelector("[data-pe-account]");
    if (!host) return;
    var a = state.paid ? acct(state.paidFrom) : ACCOUNTS[0];
    // Two columns from lg: account left, the blue note right, level with the dropdown it explains (user 2026-12-23).
    // DOM order = dropdown, note, card, so on phones the note sits between the dropdown and the card.
    host.innerHTML =
      '<div class="grid gap-3 py-6 lg:grid-cols-2 lg:gap-x-6">' +
      '<div class="min-w-0"><p id="pe-acct-title" class="mb-1 text-sm/5 font-medium text-gray-700 dark:text-gray-200">Account</p>' + accountField(a) + "</div>" +
      (state.paid ? "" : '<div class="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:pt-6">' + accountNote() + "</div>") +
      '<div class="min-w-0 lg:col-start-1">' + detailsCard("OatFi Financing Account", state.paid ? BADGE_PROCESSING : "", accountRows(a, !state.paid)) + "</div>" +
      "</div>";
  }

  /* ---------- Header: "Scheduled for | date" Button Group + Pay Early (Figma 13252:66632) ---------- */

  // Button Group copied from the Pay page schedule chip (payables-pay.html #pp-schedule-segmented-chip), without the ×;
  // Pay Early = @secondary md (32px). After an early payment the group reads "Paid early on | today" and Pay Early goes.
  // TODO(confirm) the after-payment label (not in Figma).
  function renderHeader() {
    var host = document.querySelector("[data-pe-head-actions]");
    if (!host) return;
    var label = state.paid ? "Paid early on" : "Scheduled for";
    var date = state.paid ? todayLong() : fmtLong(sched.date);
    host.innerHTML =
      '<span class="relative inline-flex max-w-full items-stretch overflow-hidden rounded-md bg-white text-sm/5 font-semibold text-gray-600 shadow-xs dark:bg-white/5 dark:text-gray-300 dark:shadow-none">' +
      '<span class="inline-flex shrink-0 items-center gap-1 bg-gray-100 px-2 py-1.5 font-semibold text-gray-600 dark:bg-white/10 dark:text-gray-300">' +
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4.5 shrink-0"><path fill-rule="evenodd" d="M5.75 2a.75.75 0 0 1 .75.75V4h7V2.75a.75.75 0 0 1 1.5 0V4h.25A2.75 2.75 0 0 1 18 6.75v8.5A2.75 2.75 0 0 1 15.25 18H4.75A2.75 2.75 0 0 1 2 15.25v-8.5A2.75 2.75 0 0 1 4.75 4H5V2.75A.75.75 0 0 1 5.75 2Zm-1 5.5c-.69 0-1.25.56-1.25 1.25v6.5c0 .69.56 1.25 1.25 1.25h10.5c.69 0 1.25-.56 1.25-1.25v-6.5c0-.69-.56-1.25-1.25-1.25H4.75Z" clip-rule="evenodd" /></svg>' +
      "<span>" + label + "</span></span>" +
      (state.paid
        ? '<span class="inline-flex min-w-0 items-center border-l border-gray-300 px-3 py-1.5 dark:border-gray-500/40"><span class="truncate text-sm/5 font-semibold text-blue-600 dark:text-blue-400">' + date + "</span></span>"
        : '<button type="button" data-pe-date aria-label="Change payment date, scheduled for ' + date + '" aria-haspopup="dialog" class="inline-flex min-w-0 cursor-pointer items-center border-l border-gray-300 px-3 py-1.5 text-left hover:bg-gray-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 dark:border-gray-500/40 dark:hover:bg-white/10"><span class="truncate text-sm/5 font-semibold text-blue-600 dark:text-blue-400">' + date + "</span></button>") +
      '<span aria-hidden="true" class="pointer-events-none absolute inset-0 rounded-md inset-ring inset-ring-gray-300 dark:inset-ring-gray-500/40"></span>' +
      "</span>" +
      (state.paid ? "" :
      '<button type="button" data-pe-open class="cursor-pointer rounded-md bg-blue-600 px-2.5 py-1.5 text-sm font-semibold whitespace-nowrap text-white shadow-xs hover:bg-blue-500 active:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-500 dark:shadow-none dark:hover:bg-blue-400 dark:active:bg-blue-600 dark:focus-visible:outline-blue-500">Pay Early</button>');
    var when = document.querySelector("[data-pe-when]");
    if (when) when.textContent = state.paid ? todayLong() : fmtLong(sched.date);
  }

  // Demo "today" sits in 2025 with the rest of the data (user 2026-12-23): before the Oct 28 due date.
  function todayLong() {
    return "October 20, 2025";
  }


  /* ---------- Schedule for Later (payables-pay.js schedule picker, trimmed) ---------- */
  // Demo today Oct 20, 2025; due Oct 28, 2025. A loan repayment can move earlier, never past the due date
  // (TODO(confirm) with PO). Picking a date changes only the date; the account stays the default (Pay Early picks it).
  var TODAY = new Date(2025, 9, 20);
  var DUE = new Date(2025, 9, 28);
  var sched = { date: new Date(DUE), picked: null, cursor: new Date(2025, 9, 1) };
  var CHECK = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-emerald-500 dark:text-emerald-400"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg>';

  function same(a, b) { return !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }
  function fmtLong(d) { return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }); }
  function fmtShort(d) { return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" }); }
  function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function ok(d) { return !!d && d > TODAY && d <= DUE; }
  function $(id) { return document.getElementById(id); }

  function recs() {
    var tomorrow = new Date(TODAY); tomorrow.setDate(TODAY.getDate() + 1);
    var monday = new Date(tomorrow); monday.setDate(tomorrow.getDate() + ((8 - tomorrow.getDay()) % 7 || 7));
    var list = [];
    if (!same(tomorrow, DUE)) list.push({ label: "Tomorrow morning", date: tomorrow });
    if (monday < DUE) list.push({ label: "Monday morning", date: monday });
    list.push({ label: "Due date", date: new Date(DUE) });
    return list;
  }

  function renderCalendar() {
    var cur = sched.cursor;
    $("oe-schedule-month-label").textContent = cur.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    var start = cur.getDay();
    var days = new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate();
    var html = "";
    for (var i = 0; i < start; i++) html += '<div aria-hidden="true"></div>';
    for (var d = 1; d <= days; d++) {
      var dt = new Date(cur.getFullYear(), cur.getMonth(), d);
      var sel = same(dt, sched.picked), off = !ok(dt), isToday = same(dt, TODAY), isDue = same(dt, DUE);
      var cls = "relative mx-auto flex size-10 items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 " +
        (sel ? "cursor-pointer bg-blue-600 font-semibold text-white hover:bg-blue-500 dark:bg-blue-500 dark:hover:bg-blue-400"
          : off ? "cursor-not-allowed text-gray-300 dark:text-gray-600"
          : "cursor-pointer hover:bg-gray-100 dark:hover:bg-white/10 " + (isToday ? "font-semibold text-blue-600 dark:text-blue-400" : "font-medium text-gray-900 dark:text-white"));
      html += '<button type="button" class="' + cls + '" data-oe-date="' + iso(dt) + '"' + (off ? " disabled" : "") + (sel ? ' aria-pressed="true"' : "") +
        ' aria-label="' + dt.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }) + (isToday ? ", today" : "") + (isDue ? ", due date" : "") + '">' +
        '<time datetime="' + iso(dt) + '">' + d + "</time>" +
        (isDue ? '<span aria-hidden="true" class="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full ' + (sel ? "bg-white" : "bg-amber-500") + '"></span>' : "") + "</button>";
    }
    $("oe-schedule-grid").innerHTML = html;
    var first = new Date(TODAY.getFullYear(), TODAY.getMonth(), 1), last = new Date(DUE.getFullYear(), DUE.getMonth(), 1);
    $("oe-schedule-prev").disabled = cur <= first;
    $("oe-schedule-prev-year").disabled = true;
    $("oe-schedule-next").disabled = cur >= last;
    $("oe-schedule-next-year").disabled = true;
    renderExtras();
  }

  function renderExtras() {
    var left = Math.round((DUE - TODAY) / 86400000);
    var dueRow = $("oe-schedule-due");
    dueRow.classList.remove("hidden"); dueRow.classList.add("flex");
    $("oe-schedule-due-text").textContent = fmtShort(DUE);
    $("oe-schedule-due-badge").innerHTML = '<span aria-hidden="true" class="mx-1.5">·</span>in ' + left + (left === 1 ? " day" : " days");
    var p = sched.picked, row = $("oe-schedule-pays-row");
    row.classList.toggle("hidden", !p); row.classList.toggle("flex", !!p);
    if (p) {
      var early = Math.round((DUE - p) / 86400000);
      $("oe-schedule-pays-text").innerHTML = "Pays <span class=\"font-medium text-gray-700 dark:text-gray-300\">" + fmtShort(p) + " at 9:00 AM ET</span>" +
        '<span aria-hidden="true" class="mx-1.5">·</span>' + (early === 0 ? '<span class="font-medium text-emerald-700 dark:text-emerald-400">On the due date</span>' : early + (early === 1 ? " day early" : " days early"));
    }
    var btn = $("oe-schedule-confirm-btn");
    btn.disabled = !ok(p) || same(p, sched.date);
    btn.textContent = "Change date";
    var recHost = $("oe-schedule-dialog-recs");
    if (recHost) recHost.innerHTML = recs().map(function (r) {
      var on = same(p, r.date);
      return '<button type="button" data-oe-pick="' + iso(r.date) + '" aria-pressed="' + on + '" class="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm/5 hover:bg-gray-100 focus-visible:bg-gray-100 focus-visible:outline-none dark:hover:bg-white/10 dark:focus-visible:bg-white/10 ' + (on ? "bg-gray-100 dark:bg-white/10" : "") + '">' +
        '<span class="min-w-0 flex-1 truncate text-gray-900 dark:text-white ' + (on ? "font-semibold" : "font-medium") + '">' + r.label + "</span>" +
        '<span class="shrink-0 whitespace-nowrap text-gray-500 dark:text-gray-400">' + r.date.toLocaleDateString("en-US", { month: "short", day: "numeric" }) + ", 09:00 AM (ET)</span>" + (on ? CHECK : "") + "</button>";
    }).join("");
  }

  function parseIso(v) { var a = v.split("-"); return new Date(+a[0], +a[1] - 1, +a[2]); }

  function openSchedule() {
    sched.picked = new Date(sched.date);
    sched.cursor = new Date(sched.date.getFullYear(), sched.date.getMonth(), 1);
    renderCalendar();
    var d = $("oe-schedule-dialog");
    if (d && d.showModal) d.showModal();
  }

  function initSchedule() {
    var d = $("oe-schedule-dialog");
    if (!d) return;
    d.addEventListener("click", function (e) {
      var day = e.target.closest("[data-oe-date]");
      var pick = e.target.closest("[data-oe-pick]");
      if (day && !day.disabled) { sched.picked = parseIso(day.getAttribute("data-oe-date")); renderCalendar(); var again = d.querySelector('[data-oe-date="' + iso(sched.picked) + '"]'); if (again) again.focus(); }
      if (pick) { sched.picked = parseIso(pick.getAttribute("data-oe-pick")); sched.cursor = new Date(sched.picked.getFullYear(), sched.picked.getMonth(), 1); renderCalendar(); }
      if (e.target.closest("#oe-schedule-prev")) { sched.cursor = new Date(sched.cursor.getFullYear(), sched.cursor.getMonth() - 1, 1); renderCalendar(); }
      if (e.target.closest("#oe-schedule-next")) { sched.cursor = new Date(sched.cursor.getFullYear(), sched.cursor.getMonth() + 1, 1); renderCalendar(); }
      if (e.target.closest("#oe-schedule-confirm-btn")) {
        sched.date = new Date(sched.picked);
        d.close();
        renderHeader();
        renderAccount();
        var b = document.querySelector("[data-pe-date]"); if (b) b.focus();
        if (typeof window.showGlobalTopToast === "function") window.showGlobalTopToast("Payment rescheduled to " + fmtLong(sched.date) + ".");
      }
    });
  }

  /* ---------- Demo outcome (sandbox only) ---------- */

  var OUTCOMES = [
    { key: "success", label: "Payment succeeds" },
    { key: "failed", label: "Early payment fails" },
    { key: "gone", label: "Account no longer available" },
    { key: "load", label: "Accounts fail to load" }
  ];
  var outcome = (new URLSearchParams(location.search).get("outcome")) || "success";
  var accountsLoadFailed = outcome === "load";

  function renderDemo() {
    var bar = document.createElement("div");
    bar.className = "fixed right-4 bottom-4 z-40 w-64 rounded-lg bg-white p-3 shadow-lg ring-1 ring-gray-900/10 dark:bg-gray-800 dark:ring-white/10";
    bar.innerHTML =
      '<p class="mb-2 text-xs/4 font-semibold text-gray-900 dark:text-white">Demo: outcome</p>' +
      '<div class="flex flex-col gap-1" role="radiogroup" aria-label="Demo outcome">' +
      OUTCOMES.map(function (o) {
        return '<label class="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-xs/4 text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-white/5">' +
          '<input type="radio" name="pe-outcome" value="' + o.key + '"' + (o.key === outcome ? " checked" : "") + ' class="size-3.5 accent-blue-600" />' + o.label + "</label>";
      }).join("") + "</div>" +
      '<p class="mt-3 mb-2 text-xs/4 font-semibold text-gray-900 dark:text-white">Demo: Pay Early modal</p>' +
      '<div class="flex flex-col gap-1" role="radiogroup" aria-label="Demo Pay Early modal">' +
      MODALS.map(function (m) {
        return '<label class="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-xs/4 text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-white/5">' +
          '<input type="radio" name="pe-modal" value="' + m.key + '"' + (m.key === modal ? " checked" : "") + ' class="size-3.5 accent-blue-600" />' + m.label + "</label>";
      }).join("") + "</div>";
    document.body.appendChild(bar);
    bar.addEventListener("change", function (e) {
      if (e.target.name === "pe-modal") { modal = e.target.value; return; }
      if (e.target.name !== "pe-outcome") return;
      outcome = e.target.value;
      accountsLoadFailed = outcome === "load";
      gone = {};
    });
  }

  /* ---------- Pay Early dialog (Figma 6819:83355 + account choice) ---------- */

  var gone = {}; // accounts OatFi reported as no longer available (demo)
  var BOLT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" class="size-5 text-blue-600 dark:text-blue-400"><path stroke-linecap="round" stroke-linejoin="round" d="m3.75 13.5 10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75Z" /></svg>';
  var WARN = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-8 text-amber-500 dark:text-amber-400"><path fill-rule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clip-rule="evenodd" /></svg>';
  var PRIMARY_FULL = "inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-blue-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-blue-500 active:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-wait disabled:opacity-60 dark:bg-blue-500 dark:shadow-none dark:hover:bg-blue-400 dark:active:bg-blue-600 dark:focus-visible:outline-blue-500";
  var SECONDARY_FULL = "inline-flex w-full cursor-pointer items-center justify-center rounded-md bg-white px-3.5 py-2.5 text-sm font-semibold text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/5 dark:hover:bg-white/20 dark:focus-visible:outline-blue-500";

  function optionHtml(a) {
    var two = modal === "b"; // B: the selected value keeps both lines, like the origination account card in Confirm Payment
    return (
      '<el-option value="' + a.id + '" class="group/option relative block cursor-default py-3 pr-11 pl-3 text-gray-900 select-none focus:bg-gray-50 focus:outline-hidden aria-selected:bg-gray-100 dark:text-white dark:focus:bg-white/5 dark:aria-selected:bg-white/10">' +
      '<div class="flex min-w-0 items-start gap-3' + (two ? " in-[el-selectedcontent]:items-center" : " in-[el-selectedcontent]:hidden") + '">' + BANK_ICON.replace("size-4", "mt-0.5 size-4") +
      '<div class="min-w-0"><span class="flex items-center gap-2"><span class="block truncate text-sm/5 font-medium group-aria-selected/option:font-semibold">Account ••••' + a.id + "</span>" + (a.isDefault ? (two ? '<span class="inline-flex in-[el-selectedcontent]:hidden">' + BADGE_DEFAULT + "</span>" : BADGE_DEFAULT) : "") + "</span>" +
      '<span class="block truncate text-sm/5 text-gray-500 dark:text-gray-400">' + esc(a.name) + "</span></div></div>" +
      (two ? "" : '<span class="hidden items-center gap-2 in-[el-selectedcontent]:flex">' + BANK_ICON + '<span class="truncate">Account ••••' + a.id + "</span>" + (a.isDefault ? BADGE_DEFAULT : "") + "</span>") +
      '<span class="absolute inset-y-0 right-0 hidden items-center pr-4 text-green-600 group-aria-selected/option:flex in-[el-selectedcontent]:hidden! dark:text-green-400">' +
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg></span>' +
      "</el-option>"
    );
  }

  // Options list: the OatFi accounts, or (accounts failed to load, Figma 13252:65134) the default only + amber alert + Refresh.
  function optionsHtml() {
    var list = accountsLoadFailed ? [ACCOUNTS[0]] : ACCOUNTS.filter(function (a) { return !gone[a.id]; });
    var alert = accountsLoadFailed
      ? '<div class="px-2 py-2"><div class="flex items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm/5 text-amber-800 outline-1 -outline-offset-1 outline-amber-200 dark:bg-amber-400/10 dark:text-amber-300 dark:outline-amber-400/20">' +
        '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4 shrink-0 text-amber-500 dark:text-amber-400"><path fill-rule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clip-rule="evenodd" /></svg>' +
        "We couldn&#39;t load your accounts from OatFi. Select &#39;Refresh&#39; to try again.</div></div>"
      : "";
    return '<div class="px-3 pt-2 pb-1 text-xs/4 font-medium tracking-wide text-gray-500 uppercase dark:text-gray-400">Accounts on file with OatFi</div>' +
      (accountsLoadFailed ? alert : list.map(optionHtml).join("")) +
      (accountsLoadFailed ? '<div class="hidden">' + list.map(optionHtml).join("") + "</div>" : "") +
      '<div class="flex justify-center px-3 py-1.5"><button type="button" data-pe-refresh class="inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1.5 text-sm/5 font-semibold text-blue-600 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:hover:text-blue-300">' +
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" data-pe-refresh-icon class="size-4"><path fill-rule="evenodd" d="M15.312 11.424a5.5 5.5 0 0 1-9.201 2.466l-.312-.311h2.433a.75.75 0 0 0 0-1.5H3.989a.75.75 0 0 0-.75.75v4.242a.75.75 0 0 0 1.5 0v-2.43l.31.31a7 7 0 0 0 11.712-3.138.75.75 0 0 0-1.449-.39Zm1.23-3.723a.75.75 0 0 0 .219-.53V2.929a.75.75 0 0 0-1.5 0V5.36l-.31-.31A7 7 0 0 0 3.239 8.188a.75.75 0 1 0 1.448.389A5.5 5.5 0 0 1 13.89 6.11l.311.31h-2.432a.75.75 0 0 0 0 1.5h4.243a.75.75 0 0 0 .53-.219Z" clip-rule="evenodd" /></svg>Refresh</button></div>';
  }

  function firstAvailable() {
    for (var i = 0; i < ACCOUNTS.length; i++) if (!gone[ACCOUNTS[i].id]) return ACCOUNTS[i].id;
    return ACCOUNTS[0].id;
  }

  /* Two versions of the modal to compare (user 2026-12-23), ?modal=a|b or the demo panel; both side by side in
   * oatfi-pay-early-compare.html.
   *  A  Short: amount, account, account details.
   *  B  Like the Pay page "Confirm Payment" dialog (payables-pay.html #pp-payment-confirm-dialog): account → recipient,
   *     then the summary box. The account stays a dropdown; "Make this my default" is left out (this payment only). */
  var MODALS = [{ key: "a", label: "A · Short" }, { key: "b", label: "B · Like Confirm Payment" }];
  var modal = params.get("modal") === "b" ? "b" : "a"; // A chosen (user 2026-12-23); B stays behind ?modal=b

  var RECIPIENT_ICON = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-gray-500 dark:text-gray-400"><path fill-rule="evenodd" d="M4 16.5v-13h-.25a.75.75 0 0 1 0-1.5h12.5a.75.75 0 0 1 0 1.5H16v13h.25a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1-.75-.75v-2.5a.75.75 0 0 0-.75-.75h-2.5a.75.75 0 0 0-.75.75v2.5a.75.75 0 0 1-.75.75h-3.5a.75.75 0 0 1 0-1.5H4Zm3-11a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5v-1ZM7.5 9a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5h-1ZM11 5.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5v-1Zm.5 3.5a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5h-1Z" clip-rule="evenodd" /></svg>';
  var ARROW = '<span class="flex shrink-0 justify-center"><span class="inline-flex rounded-full bg-gray-50 p-2 dark:bg-white/5"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 rotate-90 text-gray-500 sm:rotate-0 dark:text-gray-400"><path fill-rule="evenodd" d="M3 10a.75.75 0 0 1 .75-.75h10.638L10.23 5.29a.75.75 0 1 1 1.04-1.08l5.5 5.25a.75.75 0 0 1 0 1.08l-5.5 5.25a.75.75 0 1 1-1.04-1.08l4.158-3.96H3.75A.75.75 0 0 1 3 10Z" clip-rule="evenodd" /></svg></span></span>';

  function bodyB(selected, openList) {
    var label = "text-sm/6 font-medium text-gray-900 dark:text-gray-100";
    function sum(k, v) {
      return '<div class="grid grid-cols-2 gap-4"><dt class="' + label + '">' + k + '</dt><dd class="text-right text-sm/6 font-normal text-gray-700 dark:text-gray-300">' + v + "</dd></div>";
    }
    return '<div class="px-6 pb-6 sm:px-8">' +
      '<h2 id="pe-title" class="text-xl font-semibold text-gray-900 dark:text-white">Pay Early</h2>' +
      '<p class="mt-2 text-sm text-gray-500 dark:text-gray-400">Review your account and recipient details before you continue.</p>' +
      '<div class="mt-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:gap-2">' +
      '<div class="min-w-0 sm:flex-1"><p id="pe-acct-label" class="mb-2 ' + label + '">Choose Account</p>' + accountSelect(selected, openList) + "</div>" +
      '<div class="sm:pb-4">' + ARROW + "</div>" +
      '<div class="min-w-0 sm:flex-1"><p class="mb-2 ' + label + '">Recipient</p>' +
      '<div class="flex items-center gap-3 rounded-md bg-gray-100 px-4 py-3 ring-1 ring-gray-200 ring-inset dark:bg-white/10 dark:ring-white/10">' + RECIPIENT_ICON +
      '<div class="min-w-0"><p class="truncate text-sm/5 font-medium text-gray-900 dark:text-white">OatFi</p><p class="truncate text-sm/5 text-gray-500 dark:text-gray-400">Loan repayment</p></div></div></div></div>' +
      '<dl class="mt-3 space-y-2 rounded-md bg-gray-100 p-4 ring-1 ring-gray-200 ring-inset dark:bg-white/10 dark:ring-white/10">' +
      sum("Transfer Amount", AMOUNT + " USD") + sum("Payment method", "ACH Debit") + sum("Payment date", todayLong()) + "</dl></div>";
  }

  function accountSelect(selected, openList) {
    return (
      '<el-select name="pe-account" value="' + selected + '" class="block" aria-labelledby="pe-acct-label"' + (openList ? " data-pe-open-list" : "") + ">" +
      '<button type="button" class="grid w-full cursor-default grid-cols-1 rounded-md bg-white ' + (modal === "b" ? "py-3 pr-3 pl-4" : "py-1.5 pr-2 pl-3") + ' text-left text-gray-900 outline-1 -outline-offset-1 outline-gray-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 sm:text-sm/6 dark:bg-white/5 dark:text-white dark:outline-white/10 dark:focus-visible:outline-blue-500">' +
      '<el-selectedcontent class="col-start-1 row-start-1 flex min-w-0 items-center gap-2 pr-6 text-gray-900 dark:text-white"></el-selectedcontent>' +
      '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="col-start-1 row-start-1 size-5 self-center justify-self-end text-gray-500 sm:size-4 dark:text-gray-400"><path d="M5.22 10.22a.75.75 0 0 1 1.06 0L8 11.94l1.72-1.72a.75.75 0 1 1 1.06 1.06l-2.25 2.25a.75.75 0 0 1-1.06 0l-2.25-2.25a.75.75 0 0 1 0-1.06ZM10.78 5.78a.75.75 0 0 1-1.06 0L8 4.06 6.28 5.78a.75.75 0 0 1-1.06-1.06l2.25-2.25a.75.75 0 0 1 1.06 0l2.25 2.25a.75.75 0 0 1 0 1.06Z" clip-rule="evenodd" fill-rule="evenodd" /></svg>' +
      "</button>" +
      '<el-options data-pe-options anchor="bottom start" popover class="max-h-80 w-(--button-width) ' + (modal === "b" ? "min-w-72 " : "") + 'overflow-auto divide-y divide-gray-100 rounded-md bg-white shadow-lg outline-1 outline-black/5 transition-discrete [--anchor-gap:--spacing(1)] data-leave:transition data-leave:duration-100 data-leave:ease-in data-closed:data-leave:opacity-0 dark:divide-white/5 dark:bg-gray-800 dark:-outline-offset-1 dark:outline-white/10">' +
      optionsHtml() + "</el-options></el-select>"
    );
  }

  function dialogHeader() {
    if (modal === "b") return '<div class="flex justify-end px-4 pt-4">' + window.OBModal.closeButton("data-ob-modal-close") + "</div>";

    return '<div class="flex items-center justify-between gap-3 border-b border-gray-200 px-4 py-3 sm:px-5 dark:border-white/10">' +
      '<h2 id="pe-title" class="text-base/6 font-medium text-gray-900 dark:text-white">Pay Early</h2>' +
      window.OBModal.closeButton("data-ob-modal-close") + "</div>";
  }

  function dialogBody(selected, openList) {
    if (modal === "b") return bodyB(selected, openList);
    return (
      '<div class="flex flex-col gap-4 px-4 py-5 sm:px-5">' +
      '<p class="text-center"><span class="text-2xl/8 font-semibold text-gray-900 dark:text-white">' + AMOUNT + '</span> <span class="text-xl/7 text-gray-500 dark:text-gray-400">USD</span></p>' +
      '<div class="flex flex-col gap-1">' +
      '<label id="pe-acct-label" class="text-sm/5 font-medium text-gray-900 dark:text-white">Choose Account</label>' +
      accountSelect(selected, openList) +
      '<p class="text-xs/4 text-gray-500 dark:text-gray-400">Only for this payment.</p>' +
      "</div>" +
      '<div data-pe-dialog-details></div>' +
      "</div>"
    );
  }

  function dialogFooter() {
    if (modal === "b") return '<div class="flex justify-end gap-3 px-6 py-5">' +
      '<button type="button" data-ob-modal-close class="' + SECONDARY_FULL.replace("w-full ", "") + '">Cancel</button>' +
      '<button type="button" data-pe-pay class="' + PRIMARY_FULL.replace("w-full ", "") + '">Confirm Payment</button></div>';
    return '<div class="flex gap-3 border-t border-gray-200 px-4 py-4 sm:px-5 dark:border-white/10">' +
      '<button type="button" data-ob-modal-close class="' + SECONDARY_FULL + '">Cancel</button>' +
      '<button type="button" data-pe-pay class="' + PRIMARY_FULL + '">Pay ' + AMOUNT + "</button></div>";
  }

  function syncDialogDetails(root) {
    var sel = root.querySelector("el-select");
    var host = root.querySelector("[data-pe-dialog-details]");
    if (!sel || !host) return;
    var a = acct(sel.value || sel.getAttribute("value") || ACCOUNTS[0].id);
    // Only what the dropdown doesn't already show (no Default badge / account number), and no Payment Details card:
    // it repeats the page behind (user 2026-12-23; Figma 6819:83355 has both, without a dropdown).
    host.innerHTML = detailsCard("Account Details", "", row("Account Source", "OatFi") + row("Name on Account", esc(a.name)) + row("Routing Number", "••••" + a.routing));
  }

  var dlg = null; // backdrop of the open dialog

  function wireForm(openList) {
    syncDialogDetails(dlg);
    var sel = dlg.querySelector("el-select");
    sel.addEventListener("change", function () { syncDialogDetails(dlg); });
    dlg.querySelector("[data-pe-pay]").addEventListener("click", pay);
    if (openList) setTimeout(function () { var b = sel.querySelector("button"); if (b) { b.focus(); b.click(); } }, 350);
  }

  function openDialog() {
    if (!window.OBModal) return;
    dlg = window.OBModal.open(dialogBody(firstAvailable()), "pe-title", {
      bare: true, header: dialogHeader(), footer: dialogFooter(),
      panelClass: modal === "b" ? "relative flex w-full max-w-[600px] flex-col rounded-lg bg-white dark:bg-gray-900 shadow-xl" : undefined
    });
    wireForm(false);
  }

  function backToForm(openList) {
    window.OBModal.swap({ labelledBy: "pe-title", header: dialogHeader(), body: dialogBody(firstAvailable()), footer: dialogFooter() });
    wireForm(openList);
  }

  function pay() {
    var sel = dlg.querySelector("el-select");
    var from = (sel && (sel.value || sel.getAttribute("value"))) || ACCOUNTS[0].id;
    var btn = dlg.querySelector("[data-pe-pay]");
    btn.disabled = true;
    dlg.setAttribute("data-busy", "");
    btn.innerHTML = '<svg class="size-4 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="10" stroke="currentColor" stroke-opacity=".25" stroke-width="4"/><path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>Paying…';
    setTimeout(function () {
      dlg.removeAttribute("data-busy");
      if (outcome === "failed") return showResult("failed");
      if (outcome === "gone" && !Object.keys(gone).length) { gone[from] = true; return showResult("gone", from); }
      state.paid = true;
      state.paidFrom = from;
      showResult("success", from);
      renderAccount();
      renderHeader();
    }, 1200);
  }

  function resultBody(icon, titleId, title, text, extra) {
    return '<div class="flex flex-col items-center gap-2 px-4 pt-2 pb-5 text-center sm:px-5">' + icon +
      '<h2 id="' + titleId + '" class="mt-2 text-base/6 font-semibold text-gray-900 dark:text-white">' + title + "</h2>" +
      '<p class="max-w-sm text-sm/5 text-gray-600 dark:text-gray-400">' + text + "</p>" + (extra || "") + "</div>";
  }
  function oneButton(attr, label) {
    return '<div class="px-4 pb-5 sm:px-5"><button type="button" ' + attr + ' class="' + PRIMARY_FULL + '">' + label + "</button></div>";
  }
  var CLOSE_ROW = function () { return '<div class="flex justify-end px-4 pt-4">' + window.OBModal.closeButton("data-ob-modal-close") + "</div>"; };

  // Progress (Figma 6819:84847): Payment Initiation done, In Progress current, Paid next.
  function progress() {
    function seg(label, st) {
      var bar = st === "next" ? "bg-gray-200 dark:bg-white/10" : "bg-blue-600 dark:bg-blue-500";
      var txt = st === "done" ? "text-blue-600 dark:text-blue-400" : st === "current" ? "text-gray-900 dark:text-white" : "text-gray-500 dark:text-gray-400";
      var check = st === "done" ? '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path fill-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" clip-rule="evenodd" /></svg>' : "";
      return '<li class="flex flex-1 flex-col gap-2"' + (st === "current" ? ' aria-current="step"' : "") + '><span class="h-1 rounded-full ' + bar + '"></span><span class="flex items-center gap-1 text-xs/4 font-medium ' + txt + '">' + check + label + "</span></li>";
    }
    return '<ol class="mt-3 flex w-full gap-4 rounded-md p-3 text-left outline-1 -outline-offset-1 outline-gray-200 dark:outline-white/10">' +
      seg("Payment Initiation", "done") + seg("In Progress", "current") + seg("Paid", "next") + "</ol>";
  }

  function showResult(kind, from) {
    var a = from ? acct(from) : null;
    if (kind === "success") {
      window.OBModal.swap({
        labelledBy: "pe-done-title",
        header: CLOSE_ROW(),
        body: resultBody('<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-8 text-green-500 dark:text-green-400"><path fill-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" clip-rule="evenodd" /></svg>',
          "pe-done-title", "Early Payment Submitted",
          "Your payment is in progress. Check back later for status updates. If there are additional actions for you to take, you&#39;ll be notified.",
          progress() + '<div class="mt-3 w-full text-left">' + detailsCard("Payment Details", "", row("Amount", AMOUNT + " USD") + row("Account Number", "••••" + a.id) + row("Name on Account", esc(a.name)) + row("Recipient", "OatFi") + row("Invoice #", "LC7-C")) + "</div>"),
        footer: oneButton("data-ob-modal-close", "Done")
      });
    } else if (kind === "failed") {
      window.OBModal.swap({
        labelledBy: "pe-fail-title",
        header: CLOSE_ROW(),
        body: resultBody(WARN, "pe-fail-title", "Unfortunately, something went wrong", "We were unable to process your early payment. Please try again later."),
        footer: oneButton("data-ob-modal-close", "Done")
      });
    } else if (kind === "gone") {
      window.OBModal.swap({
        labelledBy: "pe-gone-title",
        header: CLOSE_ROW(),
        body: resultBody(WARN, "pe-gone-title", "This account is no longer available", "Account ••••" + esc(from) + " can no longer be used for this payment. Select a different account to continue."),
        footer: oneButton("data-pe-reselect", "Select another account")
      });
      var b = dlg.querySelector("[data-pe-reselect]");
      if (b) b.addEventListener("click", function () { backToForm(true); });
    }
  }

  function refreshAccounts(btn) {
    var icon = btn.querySelector("[data-pe-refresh-icon]");
    if (icon) icon.classList.add("animate-spin");
    btn.disabled = true;
    setTimeout(function () {
      accountsLoadFailed = false; // demo: the retry works
      var opts = dlg && dlg.querySelector("[data-pe-options]");
      if (opts) opts.innerHTML = optionsHtml();
    }, 1000);
  }

  // Keep the chosen modal version (and the demo panel) between the table and this page.
  function keepParams() {
    var q = new URLSearchParams();
    ["modal", "demo"].forEach(function (k) { if (params.get(k)) q.set(k, params.get(k)); });
    return q.toString() ? "?" + q : "";
  }

  function init() {
    renderCopy();
    renderHeader();
    renderAccount();
    if (params.get("demo") === "1") renderDemo(); // hidden for client reviews
    var back = document.querySelector('a[href="oatfi-payments.html"]');
    if (back) back.setAttribute("href", "oatfi-payments.html" + keepParams());
    initSchedule();
    if (params.get("open") === "1") openDialog(); // compare page
    document.addEventListener("click", function (e) {
      if (e.target.closest("[data-pe-open]")) openDialog();
      if (e.target.closest("[data-pe-date]") || e.target.closest("[data-pe-date-link]")) openSchedule();
      var rf = e.target.closest("[data-pe-refresh]");
      if (rf) { e.preventDefault(); e.stopPropagation(); refreshAccounts(rf); }
      if (e.target.closest("[data-pe-page-refresh]")) {
        if (typeof window.showGlobalTopToast === "function") window.showGlobalTopToast("Payment details refreshed.");
      }
      if (e.target.closest("[data-pe-manage]")) {
        e.preventDefault();
        if (typeof window.showGlobalTopToast === "function") window.showGlobalTopToast("Opens your accounts in OatFi (demo).");
      }
      var acc = e.target.closest("[data-pe-acc]");
      if (acc) {
        var panel = document.getElementById(acc.getAttribute("aria-controls"));
        var open = acc.getAttribute("aria-expanded") === "true";
        acc.setAttribute("aria-expanded", open ? "false" : "true");
        if (panel) panel.hidden = open;
      }
    }, true);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
