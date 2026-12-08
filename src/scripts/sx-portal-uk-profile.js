/**
 * sx-portal-uk-profile.js
 * UK My Company Profile (TCDM-5277), loaded by dashboard/my-company-profile.html (?region=uk) between shared.js and the
 * page script: the UK profile data, the UK business structure / organization id lists, the +44 phone format
 * (Main Business Phone, Primary Contact Phone), and the UK address (City/Town, Postcode, no State, Country
 * fixed to United Kingdom). The page script and the US page are unchanged.
 */
(function () {
  "use strict";
  // TCDM-5296: loaded by dashboard/my-company-profile.html in every region; only the UK portal uses it.
  if (!(window.SXPortalRegion && window.SXPortalRegion.uk)) return;

  // The profile the page loads (shared.js getMyCompanyProfile).
  if (typeof MY_COMPANY_PROFILE_PATHS !== "undefined") {
    MY_COMPANY_PROFILE_PATHS.length = 0;
    MY_COMPANY_PROFILE_PATHS.push("../../data/my-company-profile-uk.json", "/src/data/my-company-profile-uk.json");
  }

  var STRUCTURES = [
    "Private Limited Company (Ltd)",
    "Limited Liability Partnership (LLP)",
    "Partnership",
    "Cooperative Society",
    "Sole Trader",
    "Charitable Incorporated Organization",
  ];
  var ORG_IDS = [
    ["CRN", "Company Registration Number (CRN)"],
    ["UTR", "Unique Taxpayer Reference (UTR)"],
    ["RCN", "Registered Charity Number"],
  ];
  var POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?\s\d[A-Z]{2}$/;

  function byId(id) {
    return document.getElementById(id);
  }

  function fillSelect(select, items) {
    if (!select) return;
    select.innerHTML = "";
    items.forEach(function (item) {
      var option = document.createElement("option");
      option.value = Array.isArray(item) ? item[0] : item;
      option.textContent = Array.isArray(item) ? item[1] : item;
      select.appendChild(option);
    });
  }

  function formatPostcode(value) {
    var raw = String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 7);
    return raw.length > 3 ? raw.slice(0, raw.length - 3) + " " + raw.slice(-3) : raw;
  }

  function phoneField(id) {
    var input = byId(id);
    if (!input) return;
    input.placeholder = window.SXRegion.phoneWatermark;
    input.maxLength = 15;
    input.setAttribute("inputmode", "tel");
    input.addEventListener("input", function () {
      input.value = window.SXRegion.formatPhone(input.value);
    });
  }

  function apply() {
    fillSelect(byId("business-structure-input"), STRUCTURES);
    fillSelect(byId("business-org-id-type-input"), ORG_IDS);
    phoneField("business-phone-input");
    phoneField("contact-phone-input");

    // Legal address: no State, Postcode mask + validation, Country fixed to United Kingdom.
    var state = byId("business-legal-address-state-input");
    var stateField = state && state.closest(".grid > div");
    if (stateField) {
      stateField.classList.add("hidden");
      stateField.parentElement.classList.replace("grid-cols-2", "grid-cols-1");
    }
    var zip = byId("business-legal-address-zip-input");
    if (zip) {
      zip.placeholder = "SW1A 1AA";
      zip.maxLength = 8;
      zip.addEventListener("input", function () {
        zip.value = formatPostcode(zip.value);
        zip.setAttribute("aria-invalid", "false");
      });
    }
    var country = byId("business-legal-address-country-input");
    if (country) {
      country.value = "gb";
      country.disabled = true;
      country.classList.remove("bg-white", "text-gray-900", "dark:bg-white/5", "dark:text-white");
      country.classList.add("cursor-not-allowed", "bg-gray-50", "text-gray-500", "dark:bg-white/10", "dark:text-gray-400");
      var chevron = country.parentElement && country.parentElement.querySelector("svg");
      if (chevron) { chevron.classList.remove("text-gray-500", "dark:text-gray-400"); chevron.classList.add("text-gray-400", "dark:text-gray-500"); }
    }
    // An invalid postcode keeps the form open (capture: before the page's Update handler).
    var update = byId("business-info-update-btn");
    if (update && zip)
      update.addEventListener(
        "click",
        function (e) {
          if (!zip.value.trim() || POSTCODE_RE.test(zip.value.trim())) return;
          zip.setAttribute("aria-invalid", "true");
          zip.focus();
          e.preventDefault();
          e.stopImmediatePropagation();
        },
        true,
      );
  }

  // Registered before the page script's own .then: the lists exist when it fills the form.
  if (typeof getMyCompanyProfile === "function") getMyCompanyProfile().then(apply, apply);
})();
