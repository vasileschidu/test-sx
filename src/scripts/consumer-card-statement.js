/*
 * consumer-card-statement.js — Consumer Portal card statement (TCDM-5302, placeholder).
 * Page: consumer-card-statement.html?card=<id>. Data: DataSource 'consumer-cards' (same as My Cards).
 * Opens in the browser (no forced download); Download CSV keeps the old export, Print / Save as PDF
 * uses the browser's print dialog. Printing always uses the light theme.
 * TODO(confirm): issuer name, logo, address and legal text per issuing bank; one statement per month.
 */
(function () {
  "use strict";

  var ISSUER = {
    // TODO(confirm): per issuing bank, from the bank's statement PDF.
    name: "Issuing Bank",
    address: "Bank address line 1\nCity, ST 00000",
    phone: "800-890-3128",
  };

  function $(sel) { return document.querySelector(sel); }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function money(n) {
    var v = Number(n || 0);
    return (v < 0 ? "-$" : "$") + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fmtDate(d) {
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  var STATUS = {
    Settled: "text-emerald-700 dark:text-emerald-400",
    Pending: "text-amber-700 dark:text-amber-400",
    Declined: "text-red-700 dark:text-red-400",
    Refunded: "text-blue-700 dark:text-blue-400",
  };

  function cardFromUrl(cards) {
    var id = new URLSearchParams(location.search).get("card");
    for (var i = 0; i < cards.length; i++) if (cards[i].id === id) return cards[i];
    return null;
  }

  function summaryItem(label, value) {
    return (
      '<div class="flex flex-col gap-1 px-4 py-3">' +
      '<dt class="text-sm/5 text-gray-500 dark:text-gray-400">' + esc(label) + "</dt>" +
      '<dd class="text-base/6 font-semibold tabular-nums text-gray-900 dark:text-white">' + value + "</dd>" +
      "</div>"
    );
  }

  function render(c) {
    var txs = c.transactions.slice().sort(function (a, b) { return new Date(a.dateTime) - new Date(b.dateTime); });
    var dates = txs.map(function (t) { return new Date(t.dateTime); });
    var from = dates.length ? dates[0] : new Date();
    var to = dates.length ? dates[dates.length - 1] : new Date();
    var sum = function (st) {
      return txs.filter(function (t) { return t.status === st; }).reduce(function (a, t) { return a + t.amount; }, 0);
    };
    var settled = sum("Settled"), refunded = sum("Refunded"), pending = sum("Pending");

    var rows = txs.map(function (t) {
      var credit = t.status === "Refunded";
      return (
        '<tr class="border-b border-gray-200 break-inside-avoid dark:border-white/10">' +
        '<td class="py-2.5 pr-3 text-sm/5 whitespace-nowrap text-gray-700 dark:text-gray-300">' + esc(fmtDate(new Date(t.dateTime))) + "</td>" +
        '<td class="py-2.5 pr-3 text-sm/5 text-gray-900 dark:text-white">' + esc(t.merchant) +
        '<span class="block text-xs/4 text-gray-500 dark:text-gray-400">' + esc(t.id) + "</span></td>" +
        '<td class="py-2.5 pr-3 text-sm/5 text-gray-700 dark:text-gray-300">' + esc(t.type) + "</td>" +
        '<td class="py-2.5 pr-3 text-sm/5 font-medium ' + (STATUS[t.status] || "text-gray-700 dark:text-gray-300") + '">' + esc(t.status) + "</td>" +
        '<td class="py-2.5 text-right text-sm/5 font-medium tabular-nums whitespace-nowrap text-gray-900 dark:text-white">' +
        (credit ? "+" : "") + money(t.amount) + "</td>" +
        "</tr>"
      );
    }).join("");

    $("#st-doc").innerHTML =
      // Issuer + statement header
      '<header class="flex flex-col gap-6 border-b border-gray-200 pb-6 sm:flex-row sm:items-start sm:justify-between dark:border-white/10">' +
      "<div>" +
      '<p class="text-lg/7 font-semibold text-gray-900 dark:text-white">' + esc(ISSUER.name) + "</p>" +
      '<p class="mt-1 text-sm/5 whitespace-pre-line text-gray-500 dark:text-gray-400">' + esc(ISSUER.address) + "</p>" +
      "</div>" +
      '<div class="sm:text-right">' +
      '<h2 class="type-title-section text-gray-900 dark:text-white">Card Statement</h2>' +
      '<p class="mt-1 text-sm/5 text-gray-500 dark:text-gray-400">' + esc(fmtDate(from)) + " – " + esc(fmtDate(to)) + "</p>" +
      "</div>" +
      "</header>" +
      // Cardholder + card
      '<section class="grid gap-6 border-b border-gray-200 py-6 sm:grid-cols-2 dark:border-white/10">' +
      "<div>" +
      '<p class="type-overline text-gray-500 dark:text-gray-400">Cardholder</p>' +
      '<p class="mt-2 text-sm/5 font-medium text-gray-900 dark:text-white">' + esc(c.holderName) + "</p>" +
      '<p class="mt-1 text-sm/5 whitespace-pre-line text-gray-700 dark:text-gray-300">' + esc(c.address) + "</p>" +
      "</div>" +
      "<div>" +
      '<p class="type-overline text-gray-500 dark:text-gray-400">Card</p>' +
      '<p class="mt-2 text-sm/5 font-medium text-gray-900 dark:text-white">' + esc(c.name) + " •••• " + esc(c.last4) + "</p>" +
      '<p class="mt-1 text-sm/5 text-gray-700 dark:text-gray-300"><span>Sent by</span> ' + esc(c.sentBy) + "</p>" +
      "</div>" +
      "</section>" +
      // Summary
      '<dl class="my-6 grid grid-cols-2 divide-gray-200 rounded-lg border border-gray-200 sm:grid-cols-4 sm:divide-x dark:divide-white/10 dark:border-white/10">' +
      summaryItem("Available Balance", money(c.availableBalance)) +
      summaryItem("Settled", money(settled)) +
      summaryItem("Refunded", money(refunded)) +
      summaryItem("Pending", money(pending)) +
      "</dl>" +
      // Transactions
      '<h3 class="type-title-card text-gray-900 dark:text-white">Transactions</h3>' +
      '<div class="mt-3 overflow-x-auto">' +
      '<table class="w-full min-w-xl text-left">' +
      '<thead><tr class="border-b border-gray-300 dark:border-white/20">' +
      '<th scope="col" class="py-2 pr-3 type-overline text-gray-500 dark:text-gray-400">Date</th>' +
      '<th scope="col" class="py-2 pr-3 type-overline text-gray-500 dark:text-gray-400">Merchant</th>' +
      '<th scope="col" class="py-2 pr-3 type-overline text-gray-500 dark:text-gray-400">Type</th>' +
      '<th scope="col" class="py-2 pr-3 type-overline text-gray-500 dark:text-gray-400">Status</th>' +
      '<th scope="col" class="py-2 text-right type-overline text-gray-500 dark:text-gray-400">Amount (USD)</th>' +
      "</tr></thead>" +
      "<tbody>" + (rows || '<tr><td colspan="5" class="py-6 text-center text-sm/5 text-gray-500 dark:text-gray-400">No transactions</td></tr>') + "</tbody>" +
      "</table></div>" +
      // Footer
      '<footer class="mt-8 border-t border-gray-200 pt-4 text-xs/4 text-gray-500 dark:border-white/10 dark:text-gray-400">' +
      "<p><span>Questions about this statement? Call</span> " + esc(ISSUER.phone) + ".</p>" +
      "</footer>";
    $("#st-doc").removeAttribute("aria-busy");
    document.title = c.name + " •••• " + c.last4 + " - Card Statement";
  }

  function downloadCsv(c) {
    var cell = function (v) { var t = String(v == null ? "" : v); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
    var all = c.transactions.slice().sort(function (a, b) { return new Date(b.dateTime) - new Date(a.dateTime); });
    var lines = [["Transaction ID", "Date", "Merchant", "Amount (USD)", "Status", "Type", "Fee (USD)"].join(",")].concat(
      all.map(function (t) {
        return [t.id, fmtDate(new Date(t.dateTime)), t.merchant, t.amount.toFixed(2), t.status, t.type, (t.fee || 0).toFixed(2)].map(cell).join(",");
      })
    );
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + lines.join("\n")], { type: "text/csv;charset=utf-8" }));
    a.download = c.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + c.last4 + "-statement.csv";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 0);
  }

  // Print in the light theme, whatever the screen theme is.
  var wasDark = false;
  window.addEventListener("beforeprint", function () {
    wasDark = document.documentElement.classList.contains("dark");
    document.documentElement.classList.remove("dark");
  });
  window.addEventListener("afterprint", function () {
    if (wasDark) document.documentElement.classList.add("dark");
  });

  function notFound() {
    $("#st-doc").removeAttribute("aria-busy");
    $("#st-doc").innerHTML =
      '<p class="text-sm/5 text-gray-700 dark:text-gray-300">This statement isn\'t available. Open it again from My Cards.</p>';
  }

  function init() {
    Promise.resolve(window.DataSource ? window.DataSource.load("consumer-cards") : null)
      .catch(function () { return null; })
      .then(function (data) {
        var cards = data && Array.isArray(data.cards) ? data.cards : [];
        var c = cardFromUrl(cards);
        if (!c) return notFound();
        render(c);
        var dl = $("[data-st-download]"), pr = $("[data-st-print]");
        dl.disabled = false;
        pr.disabled = false;
        dl.addEventListener("click", function () { downloadCsv(c); });
        pr.addEventListener("click", function () { window.print(); });
      });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
