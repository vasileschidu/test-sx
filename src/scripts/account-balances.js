/**
 * @file account-balances.js
 * @description SMART Hub Account Balances (proposal, TCDM-5307 review): connected bank accounts as a plain list —
 *   one white table with dividers, small round bank mark + name + "Checking ••1102", balance right with
 *   "Updated X ago", a total per currency on top, one "Refresh all". Only problems get a badge (Disconnected) with a
 *   Reconnect action. Row expand shows the account / routing numbers. Patterns from Mobbin research 2026-12-21
 *   (Monarch, Copilot, Mercury, Airwallex, Origin). All copy TODO(confirm).
 * Exposes window.initAccountBalancesPage (shell-navigation).
 */
(function () {
  "use strict";

  // Demo data. Bank names only (no client names). Balances are placeholders.
  var ACCOUNTS = [
    { id: "a1", bank: "Bank of America", type: "Checking", last4: "1102", number: "000123451102", routing: "026009593", routingLabel: "Routing Number", balance: 288234.15, currency: "USD", status: "connected", updated: 5, mark: "BA", tone: "bg-red-600" },
    { id: "a2", bank: "Wells Fargo", type: "Checking", last4: "4417", number: "000987654417", routing: "121000248", routingLabel: "Routing Number", balance: 976765.76, currency: "USD", status: "connected", updated: 5, mark: "WF", tone: "bg-amber-600" },
    { id: "a3", bank: "Bank of London", type: "Current", last4: "2345", number: "41922345", routing: "40-12-34", routingLabel: "Sort Code", balance: 8234.05, currency: "GBP", status: "connected", updated: 12, mark: "BL", tone: "bg-blue-600" },
    { id: "a4", bank: "Chase", type: "Savings", last4: "8821", number: "000555418821", routing: "021000021", routingLabel: "Routing Number", balance: 154900.0, currency: "USD", status: "connected", updated: 18, mark: "CH", tone: "bg-sky-700" },
    { id: "a5", bank: "JP Morgan Chase & Co.", type: "Checking", last4: "6610", number: "000771236610", routing: "021000021", routingLabel: "Routing Number", balance: 42510.33, currency: "USD", status: "disconnected", updated: 4320, mark: "JP", tone: "bg-gray-700" },
    { id: "a6", bank: "US Bank", type: "Checking", last4: "3390", number: "000148903390", routing: "091000022", routingLabel: "Routing Number", balance: 18250.0, currency: "USD", status: "disconnected", updated: 2880, mark: "US", tone: "bg-indigo-700" },
    { id: "a7", bank: "Florida Capital", type: "Funding", last4: "7702", number: "000300417702", routing: "063107513", routingLabel: "Routing Number", balance: 9800.5, currency: "USD", status: "disconnected", updated: 1440, mark: "FC", tone: "bg-teal-700" },
  ];
  // More than 20 accounts (Cristian 2026-12-22: "how would 20+ accounts look"): 43 more demo accounts, 50 in all.
  (function moreAccounts() {
    var BANKS = [
      { bank: "Bank of America", mark: "BA", tone: "bg-red-600", routing: "026009593" },
      { bank: "Wells Fargo", mark: "WF", tone: "bg-amber-600", routing: "121000248" },
      { bank: "Chase", mark: "CH", tone: "bg-sky-700", routing: "021000021" },
      { bank: "Citibank", mark: "CI", tone: "bg-blue-700", routing: "021000089" },
      { bank: "PNC Bank", mark: "PN", tone: "bg-orange-600", routing: "043000096" },
      { bank: "Truist", mark: "TR", tone: "bg-purple-700", routing: "061000104" },
      { bank: "Capital One", mark: "CO", tone: "bg-rose-700", routing: "056073502" },
      { bank: "TD Bank", mark: "TD", tone: "bg-green-700", routing: "031101266" },
    ];
    var TYPES = ["Checking", "Savings", "Checking", "Payroll", "Operating"];
    var seed = 7;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
    for (var i = 0; i < 43; i++) {
      var b = BANKS[i % BANKS.length];
      var last4 = String(1000 + Math.floor(rnd() * 8999));
      ACCOUNTS.push({
        id: "m" + i, bank: b.bank, type: TYPES[i % TYPES.length], last4: last4, number: "0004" + String(10000000 + i * 7919).slice(0, 4) + last4,
        routing: b.routing, routingLabel: "Routing Number", balance: Math.round(rnd() * 90000000) / 100, currency: "USD",
        status: i % 11 === 5 ? "disconnected" : "connected", updated: i % 11 === 5 ? 1440 + i * 60 : 5 + (i % 6) * 7, mark: b.mark, tone: b.tone,
      });
    }
  })();

  // Pagination = the Bills footer (Rows per Page, "Showing x - y of n results", first / prev / next / last).
  var PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
  var state = { query: "", expanded: {}, busy: false, syncing: {}, page: 1, pageSize: 25, filters: { bank: [], status: [], currency: [] } };
  // Column filters (user 2026-12-22: "do as per column"): shared ColumnFilter funnels on Account (bank), Status, Balance (currency).
  var FILTER_FIELD = { bank: "bank", status: "status", currency: "currency" };
  var FILTER_TITLE = { bank: "Bank", status: "Status", currency: "Currency" };
  var root = null;

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(n, cur) {
    try {
      return new Intl.NumberFormat("en-US", { style: "currency", currency: cur }).format(n);
    } catch (e) {
      return n.toFixed(2);
    }
  }
  function ago(min) {
    if (min < 1) return "just now";
    if (min < 60) return min + " min ago";
    if (min < 1440) return Math.round(min / 60) + " h ago";
    var d = Math.round(min / 1440);
    return d + (d === 1 ? " day ago" : " days ago");
  }

  var REFRESH_SVG =
    '<svg viewBox="0 0 18 18" width="18" height="18" fill="none" aria-hidden="true" data-ab-refresh-icon class="shrink-0 text-gray-500 transition-transform duration-[800ms] ease-out dark:text-gray-400"><path fill-rule="evenodd" clip-rule="evenodd" d="M3.6 1.8C4.09706 1.8 4.5 2.20294 4.5 2.7V4.59113C5.64308 3.4244 7.23647 2.7 9 2.7C11.7445 2.7 14.0769 4.45439 14.9413 6.90008C15.1069 7.36872 14.8613 7.88291 14.3927 8.04856C13.924 8.2142 13.4098 7.96857 13.2442 7.49992C12.626 5.75092 10.9579 4.5 9 4.5C7.52856 4.5 6.22083 5.20652 5.39942 6.3H8.1C8.59706 6.3 9 6.70294 9 7.2C9 7.69706 8.59706 8.1 8.1 8.1H3.6C3.10294 8.1 2.7 7.69706 2.7 7.2V2.7C2.7 2.20294 3.10294 1.8 3.6 1.8ZM3.60735 9.95144C4.07599 9.7858 4.59018 10.0314 4.75583 10.5001C5.37401 12.2491 7.04208 13.5 9 13.5C10.4714 13.5 11.7792 12.7935 12.6006 11.7L9.9 11.7C9.40294 11.7 9 11.2971 9 10.8C9 10.3029 9.40294 9.9 9.9 9.9H14.4C14.6387 9.9 14.8676 9.99482 15.0364 10.1636C15.2052 10.3324 15.3 10.5613 15.3 10.8V15.3C15.3 15.7971 14.8971 16.2 14.4 16.2C13.9029 16.2 13.5 15.7971 13.5 15.3V13.4089C12.3569 14.5756 10.7635 15.3 9 15.3C6.25553 15.3 3.92314 13.5456 3.05871 11.0999C2.89307 10.6313 3.1387 10.1171 3.60735 9.95144Z" fill="currentColor"/></svg>';
  var REFRESH_PATH = '<path fill-rule="evenodd" clip-rule="evenodd" d="M3.6 1.8C4.09706 1.8 4.5 2.20294 4.5 2.7V4.59113C5.64308 3.4244 7.23647 2.7 9 2.7C11.7445 2.7 14.0769 4.45439 14.9413 6.90008C15.1069 7.36872 14.8613 7.88291 14.3927 8.04856C13.924 8.2142 13.4098 7.96857 13.2442 7.49992C12.626 5.75092 10.9579 4.5 9 4.5C7.52856 4.5 6.22083 5.20652 5.39942 6.3H8.1C8.59706 6.3 9 6.70294 9 7.2C9 7.69706 8.59706 8.1 8.1 8.1H3.6C3.10294 8.1 2.7 7.69706 2.7 7.2V2.7C2.7 2.20294 3.10294 1.8 3.6 1.8ZM3.60735 9.95144C4.07599 9.7858 4.59018 10.0314 4.75583 10.5001C5.37401 12.2491 7.04208 13.5 9 13.5C10.4714 13.5 11.7792 12.7935 12.6006 11.7L9.9 11.7C9.40294 11.7 9 11.2971 9 10.8C9 10.3029 9.40294 9.9 9.9 9.9H14.4C14.6387 9.9 14.8676 9.99482 15.0364 10.1636C15.2052 10.3324 15.3 10.5613 15.3 10.8V15.3C15.3 15.7971 14.8971 16.2 14.4 16.2C13.9029 16.2 13.5 15.7971 13.5 15.3V13.4089C12.3569 14.5756 10.7635 15.3 9 15.3C6.25553 15.3 3.92314 13.5456 3.05871 11.0999C2.89307 10.6313 3.1387 10.1171 3.60735 9.95144Z" fill="currentColor"/>';
  var SEARCH_SVG =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" clip-rule="evenodd" d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z" /></svg>';
  var CHEVRON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" class="size-4 text-gray-600 transition-transform duration-200 group-aria-expanded/exp:rotate-90 dark:text-gray-300"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>';
  var WARN =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-yellow-400"><path fill-rule="evenodd" clip-rule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"/></svg>';

  // Badge square small (components skill), yellow = needs action.
  // Badge square small (components skill): amber = needs action, emerald = OK.
  var BADGE = "inline-flex items-center rounded border px-2 py-0.5 text-xs/4 font-medium whitespace-nowrap ";
  var BADGE_WARN = BADGE + "border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-400";
  var BADGE_OK = BADGE + "border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-400";
  // Link primary button (components skill).
  var LINK_BTN =
    "inline-flex cursor-pointer items-center gap-1.5 rounded-sm text-sm font-semibold text-blue-600 transition-colors hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60 dark:text-blue-400 dark:hover:text-blue-300 dark:focus-visible:outline-blue-400";
  var TH = "h-13 border-b border-dashed border-gray-200 px-3 align-middle type-overline whitespace-nowrap text-gray-500 dark:border-white/10 dark:text-gray-400";

  function visible() {
    var q = state.query.trim().toLowerCase();
    return ACCOUNTS.filter(function (a) {
      for (var k in state.filters) {
        var f = state.filters[k];
        if (f.length && f.indexOf(String(a[FILTER_FIELD[k]])) === -1) return false;
      }
      return !q || (a.bank + " " + a.type + " " + a.last4).toLowerCase().indexOf(q) !== -1;
    });
  }

  // Summary tiles (Mobbin 2026-12-21: Mercury balance with small cents, Midday KPI tiles, Monarch summary bar):
  // one tile per currency (connected accounts only) + a Connections tile with a two-colour bar.
  var CUR_NAME = { USD: "US Dollar", GBP: "British Pound", CAD: "Canadian Dollar", EUR: "Euro" };
  // Tiles are currency filters (user 2026-12-22; Mobbin: Airwallex card-type cards, Deel status cards): click = show only
  // that currency, click again = all. Pressed = blue outline + blue-50, like a selected option.
  var TILE = "flex min-w-0 cursor-pointer items-center gap-3 rounded-lg bg-gray-50 py-3 pr-4 pl-3 text-left outline-1 -outline-offset-1 outline-gray-200 transition-colors hover:bg-gray-100 hover:outline-gray-300 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 aria-pressed:bg-blue-50 aria-pressed:outline-2 aria-pressed:-outline-offset-2 aria-pressed:outline-blue-600 dark:bg-white/5 dark:outline-white/10 dark:hover:bg-white/10 dark:hover:outline-white/20 dark:focus-visible:outline-blue-500 dark:aria-pressed:bg-blue-400/10 dark:aria-pressed:outline-blue-500";
  function bigMoney(n, cur) {
    var txt = money(n, cur);
    var k = txt.lastIndexOf(".");
    if (k === -1) return esc(txt);
    return esc(txt.slice(0, k)) + '<span class="text-sm/5 text-gray-500 dark:text-gray-400">' + esc(txt.slice(k)) + "</span>";
  }
  function assetRoot() {
    var path = location.pathname, at = path.indexOf("/src/pages/");
    return at >= 0 ? path.slice(0, at) : "";
  }
  var FX_USD = { USD: 1, GBP: 1.27, CAD: 0.73, EUR: 1.08 }; // demo rates, TODO(confirm)
  function totalsHtml() {
    var sums = {};
    var counts = {};
    var order = [];
    ACCOUNTS.forEach(function (a) {
      if (a.status !== "connected") return;
      if (!(a.currency in sums)) { sums[a.currency] = 0; counts[a.currency] = 0; order.push(a.currency); }
      sums[a.currency] += a.balance;
      counts[a.currency] += 1;
    });
    // Compact tile (user 2026-12-21: smaller, no Connections tile): round currency mark, "US Dollar · 3 accounts",
    // amount with smaller cents.
    var FLAG = { USD: "/src/assets/onboarding/flag-us.svg", GBP: "/src/assets/onboarding/flag-gb.svg", CAD: "/src/assets/onboarding/flag-ca.svg", EUR: "/src/assets/smart-enroll/flag-eu.svg" };
    var tiles = order.map(function (c) {
      return (
        '<button type="button" data-ab-tile="' + esc(c) + '" aria-pressed="false" aria-label="Show only ' + esc(CUR_NAME[c] || c) + ' accounts" class="' + TILE + '">' +
          // Currency code in the circle + small round flag on its corner (user 2026-12-22; Mobbin: Wise, Airwallex, Whop, PayPal).
          '<span aria-hidden="true" class="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-white text-xs/4 font-semibold tracking-wide text-gray-700 shadow-xs outline-1 -outline-offset-1 outline-gray-200 dark:bg-white/10 dark:text-gray-200 dark:shadow-none dark:outline-white/10">' + esc(c) +
            (FLAG[c] ? '<img src="' + assetRoot() + FLAG[c] + '" alt="" width="16" height="16" class="absolute -right-0.5 -bottom-0.5 size-4 rounded-full object-cover outline-2 outline-white dark:outline-gray-900" />' : "") +
          "</span>" +
          '<div class="flex min-w-0 flex-col">' +
            '<span class="truncate text-xs/4 text-gray-500 dark:text-gray-400">' + esc(CUR_NAME[c] || c) + " · " + counts[c] + (counts[c] === 1 ? " account" : " accounts") + "</span>" +
            '<span class="text-xl/7 font-semibold tracking-tight whitespace-nowrap text-gray-900 tabular-nums dark:text-white">' + bigMoney(sums[c], c) +
              ' <span class="text-sm/5 font-normal text-gray-500 dark:text-gray-400">' + esc(c) + "</span></span>" +
          "</div>" +
        "</button>"
      );
    });
    // "≈ Total in USD" (proposal for Cristian, 2026-12-22; Mobbin: Wise "Total cash", Airwallex "Total balance",
    // PayPal "*estimate based on the most recent conversion rate"): only with 2+ currencies, always marked as an
    // estimate. Demo rates; real ones would come from the backend. TODO(confirm).
    var est = "";
    if (order.length > 1) {
      var total = 0;
      order.forEach(function (c) { total += sums[c] * (FX_USD[c] || 1); });
      var rates = order.filter(function (c) { return c !== "USD"; }).map(function (c) { return "1 " + c + " = " + FX_USD[c].toFixed(2) + " USD"; }).join(", ");
      var connected = order.reduce(function (n, c) { return n + counts[c]; }, 0);
      est =
        '<div data-ab-estimate class="flex min-w-0 items-center gap-3 rounded-lg bg-white py-3 pr-4 pl-3 outline-1 -outline-offset-1 outline-gray-200 dark:bg-white/5 dark:outline-white/10">' +
          '<span aria-hidden="true" class="flex size-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-lg/6 font-semibold text-gray-700 dark:bg-white/10 dark:text-gray-200">≈</span>' +
          '<div class="flex min-w-0 flex-col">' +
            '<span class="flex items-center gap-1 text-xs/4 whitespace-nowrap text-gray-500 dark:text-gray-400">Estimated total · ' + connected + " accounts" +
              '<span tabindex="0" data-tooltip="Converted at today\'s rate (' + esc(rates) + '). For guidance only." class="inline-flex cursor-help rounded-full text-gray-400 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:text-gray-500">' +
                '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-3.5"><path fill-rule="evenodd" d="M15 8A7 7 0 1 1 1 8a7 7 0 0 1 14 0ZM9 5a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM6.75 8a.75.75 0 0 0 0 1.5h.75v1.75a.75.75 0 0 0 1.5 0v-2.5A.75.75 0 0 0 8.25 8h-1.5Z" clip-rule="evenodd"/></svg>' +
                '<span class="sr-only">About this estimate</span></span>' +
            "</span>" +
            '<span class="text-xl/7 font-semibold tracking-tight whitespace-nowrap text-gray-900 tabular-nums dark:text-white">≈ ' + bigMoney(total, "USD") +
              ' <span class="text-sm/5 font-normal text-gray-500 dark:text-gray-400">USD</span></span>' +
          "</div>" +
        "</div>";
    }
    // What the totals cover (Monarch, PayPal label theirs): disconnected accounts are left out.
    var off = ACCOUNTS.filter(function (a) { return a.status !== "connected"; }).length;
    var note =
      '<p data-ab-totals-note class="mt-2 text-xs/4 text-gray-500 dark:text-gray-400">Totals include connected accounts only' +
      (off ? " · " + off + (off === 1 ? " disconnected account is" : " disconnected accounts are") + " not included" : "") + ".</p>";
    // Grid so the estimate + currency tiles share one row on desktop, whatever the amounts' length.
    var cols = order.length + (est ? 1 : 0);
    var grid = cols >= 3 ? "sm:grid-cols-2 xl:grid-cols-3" : cols === 2 ? "sm:grid-cols-2 xl:grid-cols-[repeat(2,minmax(0,22rem))]" : "sm:grid-cols-[minmax(0,22rem)]";
    return '<div class="grid gap-3 ' + grid + '">' + est + tiles.join("") + "</div>" + note;
  }

  function alertHtml() {
    var off = ACCOUNTS.filter(function (a) { return a.status !== "connected"; }).length;
    if (!off) return "";
    return (
      '<div role="status" class="flex items-start gap-3 rounded-md bg-yellow-50 p-4 dark:bg-yellow-500/10 dark:outline dark:outline-yellow-500/15">' + WARN +
        '<p class="text-sm/5 text-yellow-800 dark:text-yellow-300">' +
          '<span class="font-medium">' + off + (off === 1 ? " account is" : " accounts are") + " disconnected.</span> Reconnect to see their current balance." +
        "</p>" +
      "</div>"
    );
  }

  function rowHtml(a, isLast) {
    var open = !!state.expanded[a.id];
    var border = isLast && !open ? "" : " border-b border-gray-200 dark:border-white/10";
    var td = "h-16 px-3 align-middle" + border;
    var off = a.status !== "connected";
    var status = off
      ? '<div class="flex items-center gap-3"><span tabindex="0" data-tooltip="The bank connection stopped, so this balance isn&#39;t updating." class="' + BADGE_WARN + ' cursor-help rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">Disconnected</span>' +
          '<button type="button" data-ab-reconnect="' + esc(a.id) + '" class="' + LINK_BTN + '">Reconnect</button></div>'
      : '<span class="' + BADGE_OK + '">Connected</span>';
    var balance = off
      ? '<span class="block text-sm/5 font-medium text-gray-400 dark:text-gray-500">—</span>'
      : '<span class="block text-sm/5 font-semibold text-gray-900 tabular-nums dark:text-white">' + esc(money(a.balance, a.currency)) +
          ' <span class="font-normal text-gray-500 dark:text-gray-400">' + esc(a.currency) + "</span></span>";
    var html =
      '<tr data-ab-row="' + esc(a.id) + '" class="hover:bg-gray-50 dark:hover:bg-white/5' + (open ? " bg-gray-50 dark:bg-white/5" : "") + '">' +
        '<td class="w-12 ' + td + '"><button type="button" data-ab-expand="' + esc(a.id) + '" aria-expanded="' + open + '" aria-label="Show details for ' + esc(a.bank) + " ••" + esc(a.last4) +
          '" class="group/exp inline-flex size-8 cursor-pointer items-center justify-center rounded-md hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:hover:bg-white/10">' + CHEVRON + "</button></td>" +
        '<td class="' + td + '"><div class="flex items-center gap-3">' +
          '<span aria-hidden="true" class="flex size-8 shrink-0 items-center justify-center rounded-full text-xs/4 font-semibold text-white ' + a.tone + '">' + esc(a.mark) + "</span>" +
          '<div class="min-w-0"><span class="block truncate text-sm/5 font-medium text-gray-900 dark:text-white">' + esc(a.bank) + "</span>" +
          '<span class="block text-sm/5 text-gray-500 tabular-nums dark:text-gray-400">' + esc(a.type) + " ••" + esc(a.last4) + "</span></div>" +
        "</div></td>" +
        '<td class="' + td + '">' + status + "</td>" +
        '<td class="' + td + '"><div class="flex items-center justify-end gap-3"><div class="text-right">' +
          (state.syncing[a.id]
            ? '<span class="ml-auto block h-4 w-28 animate-pulse rounded-full bg-gray-200 dark:bg-white/10"></span><span class="mt-1 block text-xs/4 text-gray-500 dark:text-gray-400">Updating…</span>'
            : balance + '<span data-ab-updated class="block text-xs/4 whitespace-nowrap text-gray-500 dark:text-gray-400">' + (off ? "Last synced " : "Updated ") + esc(ago(a.updated)) + "</span>") +
          "</div>" + rowRefresh(a, off) + "</div></td>" +
      "</tr>";
    if (open) {
      // Same layout as the expanded payment rows (Bills/Payables "Payment Method Details" → Account Details card):
      // uppercase label column + @details card (gray header, gray-50 body, description list rows).
      html +=
        '<tr data-ab-details="' + esc(a.id) + '"><td colspan="4" class="p-0' + (isLast ? "" : " border-b border-gray-200 dark:border-white/10") + '">' +
          '<div class="flex flex-col sm:flex-row">' +
            '<div class="w-[156px] shrink-0 p-4 text-xs font-medium tracking-wide text-gray-500 uppercase dark:text-gray-400">Bank Account<br>Details</div>' +
            '<div class="flex-1 px-4 pb-4 sm:p-4"><div class="w-[460px] max-w-full">' +
              '<div class="flex flex-col items-start self-stretch">' +
                '<div class="flex items-center justify-between self-stretch rounded-t-md border border-gray-200 bg-gray-100 px-4 py-2 dark:border-white/10 dark:bg-white/10"><span class="text-sm font-semibold text-gray-900 dark:text-gray-100">Account Details</span></div>' +
                '<div class="flex flex-col items-start gap-2 self-stretch rounded-b-md border-r border-b border-l border-gray-200 bg-gray-50 p-4 dark:border-white/10 dark:bg-white/5">' +
                  detail("Name", "Big Kahuna Burger LLC") +
                  detail("Bank", a.bank) +
                  detail("Account Type", a.type) +
                  detail("Account Number", a.number) +
                  detail(a.routingLabel, a.routing) +
                "</div>" +
              "</div>" +
            "</div></div>" +
          "</div></td></tr>";
    }
    return html;
  }
  // Refresh one account (Cristian 2026-12-22; Alina's frames + Midday: icon at the end of the row). Disconnected rows
  // keep the same space empty (Reconnect is their action) so the balances stay aligned.
  function rowRefresh(a, off) {
    if (off) return '<span aria-hidden="true" class="size-8 shrink-0"></span>';
    var busy = !!state.syncing[a.id];
    return (
      '<button type="button" data-ab-sync="' + esc(a.id) + '" aria-label="Refresh ' + esc(a.bank) + " ••" + esc(a.last4) + ' balance"' +
      (busy ? ' disabled aria-busy="true"' : ' data-tooltip="Refresh balance"') +
      ' class="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-wait disabled:hover:bg-transparent dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 dark:focus-visible:outline-blue-500">' +
      '<svg viewBox="0 0 18 18" fill="none" aria-hidden="true" class="size-4' + (busy ? " animate-spin" : "") + '">' + REFRESH_PATH + "</svg></button>"
    );
  }
  function detail(label, value) {
    // Description list row (components skill): label medium, value normal.
    return '<div class="grid grid-cols-2 gap-4 self-stretch"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">' + esc(label) +
      '</span><span class="text-sm font-normal text-gray-700 dark:text-gray-300">' + esc(value) + "</span></div>";
  }

  function headLabel(label, key) {
    if (!window.ColumnFilter) return esc(label);
    var n = state.filters[key].length;
    // Applied (user 2026-12-22): one gray pill with 4px padding = blue count Badge + round × that clears this column.
    var applied = n
      ? '<span class="inline-flex items-center gap-1 rounded-full bg-gray-100 p-1 normal-case tracking-normal dark:bg-white/10">' +
          // The count opens this column's filter, like the funnel.
          '<button type="button" data-ab-open-col="' + key + '" aria-label="' + n + " " + esc(FILTER_TITLE[key]) + ' selected, edit filter" class="inline-flex min-w-5 cursor-pointer items-center justify-center rounded-full bg-blue-600 px-2 py-0.5 text-xs/4 font-semibold text-white tabular-nums transition-colors hover:bg-blue-500 active:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:bg-blue-500 dark:hover:bg-blue-400 dark:active:bg-blue-600 dark:focus-visible:outline-blue-500">' + n + "</button>" +
          '<button type="button" data-ab-clear-col="' + key + '" aria-label="Clear ' + esc(FILTER_TITLE[key]) + ' filter" data-tooltip="Clear filter" class="inline-flex size-5 cursor-pointer items-center justify-center rounded-full text-gray-400 transition-colors hover:bg-gray-300 hover:text-gray-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:text-gray-400 dark:hover:bg-white/20 dark:hover:text-white dark:focus-visible:outline-blue-500">' +
            '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-3.5"><path d="M5.28 4.22a.75.75 0 0 0-1.06 1.06L6.94 8l-2.72 2.72a.75.75 0 1 0 1.06 1.06L8 9.06l2.72 2.72a.75.75 0 1 0 1.06-1.06L9.06 8l2.72-2.72a.75.75 0 0 0-1.06-1.06L8 6.94 5.28 4.22Z"/></svg></button>' +
        "</span>"
      : "";
    return '<span class="inline-flex items-center gap-1.5">' + esc(label) +
      window.ColumnFilter.button(key, FILTER_TITLE[key], n > 0, { style: "bills" }) + applied + "</span>";
  }
  function describeFilter(key) {
    var field = FILTER_FIELD[key];
    var seen = [];
    ACCOUNTS.forEach(function (a) { if (seen.indexOf(a[field]) === -1) seen.push(a[field]); });
    if (key === "bank") seen.sort();
    return {
      title: FILTER_TITLE[key],
      search: key === "bank" && seen.length > 6 ? "Search bank" : "",
      options: seen.map(function (v) {
        var label = key === "status" ? (v === "connected" ? "Connected" : "Disconnected") : key === "currency" ? v + " · " + (CUR_NAME[v] || v) : v;
        return { value: v, label: label, checked: state.filters[key].indexOf(v) !== -1 };
      }),
    };
  }
  function optionLabel(key, v) {
    if (key === "status") return v === "connected" ? "Connected" : "Disconnected";
    if (key === "currency") return v;
    return v;
  }
  function anyFilter() {
    return Object.keys(state.filters).some(function (k) { return state.filters[k].length; });
  }

  function tableHtml() {
    var all = visible();
    var pages = Math.max(1, Math.ceil(all.length / state.pageSize));
    if (state.page > pages) state.page = pages;
    var rows = all.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);
    var body = rows.length
      ? rows.map(function (a, i) { return rowHtml(a, i === rows.length - 1); }).join("")
      : '<tr><td colspan="4" class="p-0">' +
          (window.TableUi ? window.TableUi.emptyState({ title: "No accounts found", text: anyFilter() ? "Try removing a filter or a different search." : "Try a different bank name or account number." }) : "No accounts found") +
        "</td></tr>";
    return (
      '<div class="overflow-x-auto"><table class="w-full min-w-[640px] table-fixed text-left">' +
        // Fixed column widths (user 2026-12-22): filtering must not move the columns.
        '<colgroup><col class="w-12" /><col class="w-[40%]" /><col class="w-[30%]" /><col /></colgroup>' +
        '<thead><tr>' +
          '<th scope="col" class="w-12 ' + TH + '"><span class="sr-only">Details</span></th>' +
          '<th scope="col" class="' + TH + '">' + headLabel("Account", "bank") + '</th>' +
          '<th scope="col" class="' + TH + '">' + headLabel("Status", "status") + '</th>' +
          '<th scope="col" class="' + TH + ' text-right">' + headLabel("Balance", "currency") + '</th>' +
        "</tr></thead><tbody data-ab-body>" + body + "</tbody></table></div>"
    );
  }

  function tableIcon(file) {
    return window.TableUi ? window.TableUi.icon(file, 20, 20) : "";
  }
  function pageButton(attr, label, file, disabled) {
    return (
      '<button type="button" ' + attr + ' aria-label="' + label +
      '" class="inline-flex size-8 items-center justify-center rounded-md border border-gray-300 bg-white p-1.5 dark:border-white/15 dark:bg-white/5 ' +
      (disabled
        ? "cursor-not-allowed opacity-40"
        : "cursor-pointer shadow-xs hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:hover:bg-white/10") +
      '"' + (disabled ? " disabled" : "") + ">" + tableIcon(file) + "</button>"
    );
  }
  /** Bills footer (card-manager-bills.js paginationHtml): Rows per Page, Showing x - y of n results, pager. */
  function paginationHtml(total) {
    var size = state.pageSize;
    var totalPages = Math.max(1, Math.ceil(total / size));
    var start = Math.min((state.page - 1) * size + 1, total);
    var end = Math.min(state.page * size, total);
    var first = state.page <= 1;
    var last = state.page >= totalPages;
    var options = PAGE_SIZE_OPTIONS.map(function (opt) {
      return (
        '<a href="#" data-page-size="' + opt + '" class="block px-4 py-3 text-sm ' +
        (opt === size ? "bg-gray-50 font-semibold text-gray-900 dark:bg-white/5 dark:text-white" : "text-gray-700 dark:text-gray-300") +
        ' hover:bg-gray-100 hover:text-gray-900 focus:bg-gray-100 focus:text-gray-900 focus:outline-hidden dark:hover:bg-white/5 dark:hover:text-white dark:focus:bg-white/5 dark:focus:text-white">' +
        opt + "</a>"
      );
    }).join("");
    return (
      '<div class="flex w-full flex-wrap items-center justify-end gap-4">' +
      '<div class="flex flex-wrap items-center justify-end gap-x-4 gap-y-3 sm:h-10 sm:flex-nowrap">' +
      '<span class="text-sm font-normal text-gray-700 dark:text-gray-300">Rows per Page:</span>' +
      '<el-dropdown class="inline-block">' +
      '<button type="button" class="inline-flex h-10 w-18.75 cursor-pointer items-center justify-between rounded-md border border-gray-300 bg-white px-3 text-base/6 font-medium text-gray-900 shadow-xs hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-white/15 dark:bg-white/5 dark:text-white dark:shadow-none dark:hover:bg-white/10">' +
      size + tableIcon("select-chevron.svg") + "</button>" +
      '<el-menu anchor="bottom end" popover class="w-18.75 rounded-md bg-white shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(1)] dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10 transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none">' +
      '<div class="py-1">' + options + "</div></el-menu></el-dropdown>" +
      '<p class="text-sm font-normal whitespace-nowrap text-gray-700 dark:text-gray-300">Showing ' +
      '<span class="font-semibold">' + (total ? start + " - " + end : "0 - 0") + "</span> of " +
      '<span class="font-semibold">' + total + "</span> results</p>" +
      '<div class="flex items-start gap-2" aria-label="Pagination">' +
      pageButton("data-page-first", "First page", "page-first.svg", first) +
      pageButton("data-page-prev", "Previous page", "page-prev.svg", first) +
      pageButton("data-page-next", "Next page", "page-next.svg", last) +
      pageButton("data-page-last", "Last page", "page-last.svg", last) +
      "</div></div></div>"
    );
  }

  function skeletonRows() {
    var bar = function (w) { return '<span class="block h-3 rounded-full bg-gray-200 dark:bg-white/10 ' + w + '"></span>'; };
    return ACCOUNTS.slice(0, 5).map(function () {
      return '<tr class="animate-pulse"><td class="h-16 w-12 border-b border-gray-200 px-3 dark:border-white/10"></td>' +
        '<td class="border-b border-gray-200 px-3 dark:border-white/10"><div class="flex items-center gap-3"><span class="size-8 rounded-full bg-gray-200 dark:bg-white/10"></span><div class="flex flex-col gap-2">' + bar("w-32") + bar("w-20") + "</div></div></td>" +
        '<td class="border-b border-gray-200 px-3 dark:border-white/10">' + bar("w-20") + "</td>" +
        '<td class="border-b border-gray-200 px-3 dark:border-white/10"><div class="flex flex-col items-end gap-2">' + bar("w-28") + bar("w-16") + "</div></td></tr>";
    }).join("");
  }

  function drawTable() {
    var shown = visible().length;
    // Title count stays the total (user 2026-12-22: it changed on every click). The filtered count is in the Bills
    // pagination footer under the table ("Showing 1 - 25 of 50 results").
    root.querySelector("[data-ab-count]").textContent = "(" + ACCOUNTS.length + ")";
    var foot = root.querySelector("[data-ab-foot]");
    if (foot) {
      foot.classList.toggle("hidden", !shown);
      foot.innerHTML = shown ? paginationHtml(shown) : "";
    }
    var tiles = root.querySelector("[data-ab-totals]");
    if (tiles) Array.prototype.forEach.call(tiles.querySelectorAll("[data-ab-tile]"), function (t) {
      var on = state.filters.currency.length === 1 && state.filters.currency[0] === t.getAttribute("data-ab-tile");
      t.setAttribute("aria-pressed", on ? "true" : "false");
    });
    var host = root.querySelector("[data-ab-table]");
    host.innerHTML = tableHtml();
    if (window.ColumnFilter) {
      window.ColumnFilter.bind(host, {
        describe: describeFilter,
        apply: function (key, values) { state.filters[key] = values; state.page = 1; drawTable(); },
        isActive: function (key) { return state.filters[key].length > 0; },
      });
      window.ColumnFilter.sync(host);
    }
  }

  function render() {
    root.querySelector("[data-ab-totals]").innerHTML = totalsHtml();
    root.querySelector("[data-ab-alert]").innerHTML = alertHtml();
    drawTable();
  }

  function toast(msg) {
    if (typeof window.showGlobalTopToast === "function") window.showGlobalTopToast(msg);
  }

  var turns = 0;
  function refreshAll(btn) {
    if (state.busy) return;
    state.busy = true;
    btn.setAttribute("aria-disabled", "true");
    turns += 1;
    var icon = btn.querySelector("[data-ab-refresh-icon]");
    if (icon) icon.style.transform = "rotate(" + turns * 180 + "deg)";
    var body = root.querySelector("[data-ab-body]");
    if (body) body.innerHTML = skeletonRows();
    setTimeout(function () {
      ACCOUNTS.forEach(function (a) { if (a.status === "connected") a.updated = 0; });
      state.busy = false;
      btn.removeAttribute("aria-disabled");
      render();
      toast("Balances updated.");
    }, 1000);
  }

  function syncOne(id) {
    var a = ACCOUNTS.filter(function (x) { return x.id === id; })[0];
    if (!a || state.syncing[id] || state.busy) return;
    state.syncing[id] = true;
    drawTable();
    setTimeout(function () {
      delete state.syncing[id];
      a.updated = 0;
      render();
      var again = root.querySelector('[data-ab-sync="' + id + '"]');
      if (again) again.focus();
      toast(a.bank + " ••" + a.last4 + " balance updated.");
    }, 1000);
  }

  function reconnect(btn) {
    var a = ACCOUNTS.filter(function (x) { return x.id === btn.getAttribute("data-ab-reconnect"); })[0];
    if (!a || btn.disabled) return;
    btn.disabled = true;
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" class="size-4 animate-spin"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity=".25" stroke-width="3"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>Reconnecting…';
    setTimeout(function () {
      a.status = "connected";
      a.updated = 0;
      render();
      toast(a.bank + " ••" + a.last4 + " reconnected.");
    }, 1200);
  }

  function bind() {
    root.addEventListener("click", function (e) {
      var ps = e.target.closest("[data-page-size]");
      if (ps) {
        e.preventDefault();
        state.pageSize = Number(ps.getAttribute("data-page-size")) || 25;
        state.page = 1;
        var menu = ps.closest("el-menu");
        if (menu && menu.hidePopover) try { menu.hidePopover(); } catch (err) {}
        drawTable();
        return;
      }
      var pg = e.target.closest("[data-page-first], [data-page-prev], [data-page-next], [data-page-last]");
      if (pg && !pg.disabled) {
        var tp = Math.max(1, Math.ceil(visible().length / state.pageSize));
        if (pg.hasAttribute("data-page-first")) state.page = 1;
        else if (pg.hasAttribute("data-page-prev")) state.page = Math.max(1, state.page - 1);
        else if (pg.hasAttribute("data-page-next")) state.page = Math.min(tp, state.page + 1);
        else state.page = tp;
        drawTable();
        var tbl = root.querySelector("[data-ab-table]");
        if (tbl && tbl.getBoundingClientRect().top < 0) tbl.scrollIntoView({ block: "start", behavior: "smooth" });
        return;
      }
      var sy = e.target.closest("[data-ab-sync]");
      if (sy) return syncOne(sy.getAttribute("data-ab-sync"));
      var oc = e.target.closest("[data-ab-open-col]");
      if (oc) {
        var ob = root.querySelector('[data-column-filter="' + oc.getAttribute("data-ab-open-col") + '"]');
        if (ob) { e.stopPropagation(); ob.click(); }
        return;
      }
      var cc = e.target.closest("[data-ab-clear-col]");
      if (cc) {
        var ck = cc.getAttribute("data-ab-clear-col");
        state.filters[ck] = [];
        state.page = 1;
        drawTable();
        var fbtn = root.querySelector('[data-column-filter="' + ck + '"]');
        if (fbtn) fbtn.focus();
        return;
      }
      var tile = e.target.closest("[data-ab-tile]");
      if (tile) {
        var cur = tile.getAttribute("data-ab-tile");
        var only = state.filters.currency.length === 1 && state.filters.currency[0] === cur;
        state.filters.currency = only ? [] : [cur];
        state.page = 1;
        drawTable();
        return;
      }
      var r = e.target.closest("[data-ab-refresh]");
      if (r) return refreshAll(r);
      var rc = e.target.closest("[data-ab-reconnect]");
      if (rc) return reconnect(rc);
      var ex = e.target.closest("[data-ab-expand]");
      if (ex) {
        var id = ex.getAttribute("data-ab-expand");
        state.expanded[id] = !state.expanded[id];
        drawTable();
        var again = root.querySelector('[data-ab-expand="' + id + '"]');
        if (again) again.focus();
      }
    });
    var input = root.querySelector("[data-ab-search]");
    if (input) input.addEventListener("input", function () {
      state.query = input.value;
      state.page = 1;
      drawTable();
    });
  }

  function init() {
    root = document.getElementById("account-balances");
    if (!root || root.getAttribute("data-ab-ready")) return;
    root.setAttribute("data-ab-ready", "");
    // Components checkbox look (app-checkbox in the column filter) needs checkbox.css, also after shell navigation.
    if (!document.querySelector('link[href*="styles/checkbox.css"]')) {
      var css = document.createElement("link");
      css.rel = "stylesheet";
      var path = location.pathname, at = path.indexOf("/src/pages/");
      css.href = (at >= 0 ? path.slice(0, at) : "") + "/src/styles/checkbox.css";
      document.head.appendChild(css);
    }
    render();
    // First load: short skeleton, like the other tables.
    var body = root.querySelector("[data-ab-body]");
    if (body) body.innerHTML = skeletonRows();
    setTimeout(render, 500);
    bind();
  }

  window.initAccountBalancesPage = init;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
