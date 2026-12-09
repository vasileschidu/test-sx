/**
 * sx-portal-ca-profile.js
 * Canada My Company Profile (TCDM-5291), loaded by dashboard/my-company-profile.html (only with ?region=ca) between shared.js and the
 * page script: the Canada profile data, the business structure / organization id lists (as in SMART Enroll),
 * the +1 (000) 000-0000 phone format (Main Business Phone, Primary Contact Phone), and the Canadian address
 * (City, Province / Territory select, Postal Code A0A 0A0, Country fixed to Canada). The page script and the
 * US page are unchanged.
 * TODO(confirm): the ticket's lists look like the US ones; the Organizational Identification Type "Business Number" is marked TBC.
 */
(function () {
  "use strict";

  if (!(window.SXPortalRegion && window.SXPortalRegion.ca)) return;

  // The profile the page loads (shared.js getMyCompanyProfile).
  if (typeof MY_COMPANY_PROFILE_PATHS !== "undefined") {
    MY_COMPANY_PROFILE_PATHS.length = 0;
    MY_COMPANY_PROFILE_PATHS.push("../../data/my-company-profile-ca.json", "/src/data/my-company-profile-ca.json");
  }

  var STRUCTURES = [
    "General Partnership",
    "Limited Liability Company",
    "Corporations (C-Corp and S-Corp)",
  ];
  var ORG_IDS = [
    ["BIN", "Business Identification Number"],
    ["BN", "Business Number"],
  ];
  var CFG = window.SXRegion.config;
  var POSTAL_RE = new RegExp(CFG.address.postalRe, "i");
  var PROVINCES = Object.keys(CFG.address.provinces).map(function (k) { return CFG.address.provinces[k]; });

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

  /** "m5h1j9" -> "M5H 1J9" */
  function formatPostal(value) {
    var raw = String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
    return raw.length > 3 ? raw.slice(0, 3) + " " + raw.slice(3) : raw;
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

    // Legal address: Province / Territory select, Postal Code mask + validation, Country fixed to Canada.
    var state = byId("business-legal-address-state-input");
    if (state && state.tagName === "INPUT") {
      var select = document.createElement("select");
      select.id = state.id;
      select.className = state.className + " appearance-none pr-8";
      var placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = "Select";
      select.appendChild(placeholder);
      PROVINCES.forEach(function (name) {
        var option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        select.appendChild(option);
      });
      select.value = PROVINCES.indexOf(state.value) !== -1 ? state.value : "";
      state.parentNode.replaceChild(select, state);
    }
    var stateLabel = document.querySelector('label[for="business-legal-address-state-input"]');
    if (stateLabel) stateLabel.textContent = CFG.address.region;
    var zipLabel = document.querySelector('label[for="business-legal-address-zip-input"]');
    if (zipLabel) zipLabel.textContent = CFG.address.postal;
    var zip = byId("business-legal-address-zip-input");
    if (zip) {
      zip.placeholder = CFG.address.postalMask;
      zip.maxLength = CFG.address.postalMax;
      zip.addEventListener("input", function () {
        zip.value = formatPostal(zip.value);
        zip.setAttribute("aria-invalid", "false");
      });
    }
    var country = byId("business-legal-address-country-input");
    if (country) {
      country.value = "ca";
      country.disabled = true;
      country.classList.remove("bg-white", "text-gray-900", "dark:bg-white/5", "dark:text-white");
      country.classList.add("cursor-not-allowed", "bg-gray-50", "text-gray-500", "dark:bg-white/10", "dark:text-gray-400");
      var chevron = country.parentElement && country.parentElement.querySelector("svg");
      if (chevron) { chevron.classList.remove("text-gray-500", "dark:text-gray-400"); chevron.classList.add("text-gray-400", "dark:text-gray-500"); }
      var flagEl = byId("business-legal-address-country-flag");
      if (flagEl) flagEl.className = flagEl.className.replace(/fi-\w+/, "fi-ca");
    }
    // An invalid postal code keeps the form open (capture: before the page's Update handler).
    var update = byId("business-info-update-btn");
    if (update && zip)
      update.addEventListener(
        "click",
        function (e) {
          if (!zip.value.trim() || POSTAL_RE.test(zip.value.trim())) return;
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
