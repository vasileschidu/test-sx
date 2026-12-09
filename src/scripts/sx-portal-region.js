/**
 * sx-portal-region.js
 * SMART Exchange portal region (TCDM-5296): one set of portal pages (src/pages/dashboard/supplier-portal.html,
 * payment-preferences.html, my-company-profile.html, user-management.html, user-profile.html) for every region.
 * The region comes from sx-region.js (`?region=us|uk|ca`, remembered for the tab; load it first).
 *
 * In the UK it gives the page scripts their UK config (GBP, External Check, UK datasets and storage) and applies the
 * few markup differences of the UK portal (TCDM-5273 to 5277) before the page scripts start:
 *   - Get paid: no Quick Pay (payer's card) option, check icon on "Request an External Check"
 *   - amount filter: £ instead of $
 *   - Get paid check address dialog: no State, Country United Kingdom
 *   - Payment Preferences: no Payers' Cards section, editable account name in Edit Bank Account
 *   - elements marked data-sx-region-hide="uk"
 * In Canada (TCDM-5287 to 5291) it gives the page scripts the Canada config (CAD, EFT, External Check, Canada datasets)
 * and applies the Canada markup differences: no Payers' Cards section in Payment Preferences, "$" in the amount filter,
 * Canada in the Get paid check address dialog, editable account name in Edit Bank Account. Canada keeps the Instant
 * Virtual Card (payer's card) option. English wording comes from sx-portal-regions/ca.json (sx-region.js).
 * US pages are unchanged.
 */
window.SXPortalRegion = (function () {
  "use strict";

  var asked = window.SXRegion && window.SXRegion.region;
  var region = asked === "uk" || asked === "ca" ? asked : "us";
  var uk = region === "uk";
  var ca = region === "ca";

  var api = {
    region: region,
    uk: uk,
    ca: ca,
    // Not the US portal (UK or Canada): the portal pages wear the SMART Exchange token-flow menu and country selector
    intl: uk || ca,
    // EXCHANGES_TABLE_CONFIG additions (exchanges-table.js)
    table: ca
      ? {
          currency: "CAD",
          region: "ca", // Canadian address rules in the Get paid bank and check address dialogs (TCDM-5290)
          checkMethod: true, // External Check is its own method type (TCDM-5274)
          methodLabels: { check: "External Check" },
          dataset: "exchanges-ca", // src/data/exchanges-ca.json: Canadian customers, addresses, bank accounts
          storageKey: "sx_ca_exchange_entry_overrides_v1",
        }
      : uk
      ? {
          currency: "GBP",
          region: "uk", // UK address rules in the Get paid check address dialog (TCDM-5276)
          checkMethod: true, // External Check is its own method type (TCDM-5274)
          methodLabels: { check: "External Check" },
          dataset: "exchanges-uk", // src/data/exchanges-uk.json: UK customers, addresses, bank accounts
          storageKey: "sx_uk_exchange_entry_overrides_v1",
        }
      : {},
    // PAYMENT_PREFERENCES_CONFIG (payment-preferences-page.js), TCDM-5275
    paymentPreferences: ca
      ? { dataset: "payment-preferences-ca", storagePrefix: "sx_ca_pp_", region: "ca", validation: false } // TCDM-5290
      : uk
      ? { dataset: "payment-preferences-uk", storagePrefix: "sx_uk_pp_", region: "uk", validation: false }
      : null,
  };

  if (!uk && !ca) return api;

  document.documentElement.setAttribute("data-sx-region", region);

  var CHECK_ICON =
    '<div class="shrink-0 py-0.5 text-gray-500 in-[el-selectedcontent]:py-0 dark:text-gray-400">' +
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" clip-rule="evenodd" d="M3 4C3 2.89543 3.89543 2 5 2H15C16.1046 2 17 2.89543 17 4V18L13.5 16L10 18L6.5 16L3 18V4ZM6 6C6 5.44772 6.44772 5 7 5H13C13.5523 5 14 5.44772 14 6C14 6.55228 13.5523 7 13 7H7C6.44772 7 6 6.55228 6 6ZM6 10C6 9.44772 6.44772 9 7 9H13C13.5523 9 14 9.44772 14 10C14 10.5523 13.5523 11 13 11H7C6.44772 11 6 10.5523 6 10Z"/></svg>' +
    "</div>";

  var BANK_NAME_CLASS =
    "block h-10 w-full rounded-md bg-white px-3 text-base font-medium text-gray-900 shadow-xs outline-1 -outline-offset-1 outline-gray-300 placeholder:text-gray-400 placeholder:font-normal focus:outline-2 focus:-outline-offset-2 focus:outline-blue-600 dark:bg-white/5 dark:text-white dark:outline-white/10 hover:outline-gray-400 dark:hover:outline-white/20 dark:focus:outline-blue-500 aria-invalid:outline-red-300 aria-invalid:focus:outline-red-600 dark:aria-invalid:outline-red-400/50 dark:aria-invalid:focus:outline-red-500";

  function byId(id) {
    return document.getElementById(id);
  }

  function apply() {
    // Marked elements (e.g. the Payers' Cards section of Payment Preferences)
    Array.prototype.forEach.call(document.querySelectorAll('[data-sx-region-hide~="' + region + '"]'), function (el) {
      el.style.display = "none";
      el.setAttribute("aria-hidden", "true");
    });

    // Get paid: no card in the UK (Canada keeps the Instant Virtual Card option)
    if (uk) {
      Array.prototype.forEach.call(document.querySelectorAll('el-option[value="payers-card"]'), function (el) {
        el.remove();
      });
    }
    // Get paid: check icon on the check option
    Array.prototype.forEach.call(document.querySelectorAll('el-option[value="paper-check"] span.size-5.shrink-0[aria-hidden="true"]'), function (el) {
      el.insertAdjacentHTML("beforebegin", CHECK_ICON);
      el.remove();
    });

    // Amount filter: £ (UK), $ (Canada, CAD)
    ["sx-table-filter-amount-min-input", "sx-table-filter-amount-max-input"].forEach(function (id) {
      var input = byId(id);
      var icon = input && input.previousElementSibling;
      if (icon && icon.tagName === "SPAN") icon.innerHTML = '<span class="text-base/6 font-medium">' + (uk ? "£" : "$") + "</span>";
    });

    // Get paid check address dialog: UK has no State and Country United Kingdom; Canada has Province / Territory and Country Canada
    var flag = byId("gp-edit-check-country-flag");
    var country = byId("gp-edit-check-country");
    if (uk) {
      var state = byId("gp-edit-check-state");
      var stateField = state && state.closest(".mt-2") && state.closest(".mt-2").parentElement;
      if (stateField) stateField.classList.add("hidden");
      if (flag) flag.classList.replace("fi-us", "fi-gb");
      if (country) country.value = "gb";
    } else {
      if (flag) flag.classList.replace("fi-us", "fi-ca");
      if (country) country.value = "ca";
    }

    // Payment Preferences, Edit Bank Account: the account name can be edited
    var bankName = byId("pp-edit-bank-name");
    if (bankName) {
      bankName.removeAttribute("readonly");
      bankName.setAttribute("autocomplete", "off");
      bankName.className = BANK_NAME_CLASS;
    }
  }

  // "interactive" = the markup is parsed, before deferred scripts, el-select and DOMContentLoaded handlers run.
  if (document.readyState !== "loading") apply();
  else
    document.addEventListener("readystatechange", function once() {
      if (document.readyState === "loading") return;
      document.removeEventListener("readystatechange", once);
      apply();
    });

  return api;
})();
