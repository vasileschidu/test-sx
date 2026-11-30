/**
 * sx-preboarding-forms.js — the three form steps of SMART Exchange Preboarding
 * (TCDM-5263), on top of sx-preboarding.js (window.SXPreboarding):
 *
 *   business-details  Figma 38223:36606 / 36819 (m 36677 / 36748)
 *   bank-account      Figma 39297:245663 / 245711 (m 247063 / 247459)
 *   paper-check       Figma 39297:276923 / 276975 (m 277443 / 277880)
 *
 * Needs onboarding-field.js (OBField), onboarding-modal.js (OBModal),
 * checkbox-component.js (<app-checkbox>), @tailwindplus/elements (el-select);
 * bank-account also onboarding-bank.js (OBBank: help dialog, messages).
 * US states come from src/data/sd-virtual-card.json (stateCodes).
 */
(function () {
  "use strict";

  var P = window.SXPreboarding;
  if (!P) return;
  var esc = P.esc;

  var DBA_TIP =
    "Is only necessary if you are operating your business under a name different from your legal, given name (for sole proprietors) or your formally registered entity name (for LLCs/ Corporations).";
  var ADDRESS_TIP = "Enter the address most associated with your business.";

  // Region setting (TCDM-5267): Canada swaps the US states for Province / Territory.
  var RC = window.SXRegion && window.SXRegion.config;
  var CA = !!(window.SXRegion && window.SXRegion.region === "ca");

  function loadStates() {
    if (CA) {
      P.setStateNames(RC.address.provinces);
      return Promise.resolve(
        Object.keys(RC.address.provinces).map(function (code) {
          return { value: code, label: RC.address.provinces[code] };
        }),
      );
    }
    return window.OBModal.loadJson("../../data/sd-virtual-card.json", ["stateCodes"]).then(function (data) {
      var codes = (data && data.stateCodes) || {};
      P.setStateNames(codes);
      return Object.keys(codes).map(function (code) {
        return { value: code, label: codes[code] };
      });
    });
  }

  /** Form section card: gray title bar + white body (Figma "Primary Contact Information"). */
  function section(title, bodyHtml, opts) {
    opts = opts || {};
    var id = "pb-sec-" + title.toLowerCase().replace(/[^a-z]+/g, "-");
    return (
      '<section aria-labelledby="' +
      id +
      '" class="rounded-md border border-gray-200 dark:border-white/10">' +
      '<div class="flex items-center gap-1 rounded-t-md border-b border-gray-200 bg-gray-50 px-4 py-2 dark:border-white/10 dark:bg-white/5">' +
      '<h2 id="' +
      id +
      '" class="type-title-small text-default">' +
      esc(title) +
      "</h2>" +
      (opts.tip ? P.infoTip(id + "-tip", "About " + title, opts.tip) : "") +
      "</div>" +
      '<div class="flex flex-col gap-4 p-4">' +
      bodyHtml +
      "</div></section>"
    );
  }

  /** Address fields (Country, Address Line 1–3, City, State / Province, Zip / Postal Code). */
  function addressFields(prefix, a, states, labels) {
    a = a || {};
    return (
      P.selectField(prefix + "-country", "Country", [CA ? P.countryOption(RC.country, RC.code, RC.flag) : P.countryOption(labels.country)], CA ? RC.code : "US") +
      P.textField(prefix + "-line1", "Address Line 1", a.line1 || "", { autocomplete: "address-line1" }) +
      P.textField(prefix + "-line2", "Address Line 2", a.line2 || "", { autocomplete: "address-line2", optional: true }) +
      P.textField(prefix + "-line3", "Address Line 3", a.line3 || "", { autocomplete: "address-line3", optional: true }) +
      P.textField(prefix + "-city", "City", a.city || "", { autocomplete: "address-level2" }) +
      '<div class="grid grid-cols-2 gap-4">' +
      P.selectField(prefix + "-state", labels.state, states, a.state || "", { placeholder: "Select" }) +
      P.textField(prefix + "-zip", labels.zip, a.zip || "", { autocomplete: "postal-code", inputmode: CA ? "text" : "numeric", maxLength: CA ? RC.address.postalMax : 10, placeholder: CA ? RC.address.postalMask : undefined }) +
      "</div>"
    );
  }

  function readAddress(prefix) {
    var v = function (key) {
      var el = document.getElementById(prefix + "-" + key);
      return el ? el.value.trim() : "";
    };
    return {
      country: P.selectValue(prefix + "-country") || (CA ? RC.code : "US"),
      line1: v("line1"),
      line2: v("line2"),
      line3: v("line3"),
      city: v("city"),
      state: P.selectValue(prefix + "-state"),
      zip: v("zip"),
    };
  }

  /** Address checks: { key: message } for the empty required fields. */
  function addressErrors(prefix, a, labels) {
    var out = {};
    if (!a.line1) out.line1 = "Address Line 1 is required";
    if (!a.city) out.city = "City is required";
    if (!a.state) out.state = labels.state + " is required";
    if (!a.zip) out.zip = labels.zip + " is required";
    else if (CA) {
      if (!new RegExp(RC.address.postalRe, "i").test(a.zip)) out.zip = RC.address.postalError;
    } else if (!/^\d{5}(-\d{4})?$/.test(a.zip)) out.zip = "Enter a 5-digit ZIP code";
    return out;
  }

  function paintAddressErrors(prefix, errors, only) {
    ["line1", "city", "zip"].forEach(function (key) {
      if (only && only !== key) return;
      var el = document.getElementById(prefix + "-" + key);
      if (el) P.fieldError(el, errors[key] || "");
    });
    if (!only || only === "state") P.selectError(prefix + "-state", errors.state || "");
  }

  // ---- 2. Business Details ("Business Information on File") ------------------

  P.page("business-details", function (s) {
    var b = P.business(s);
    var body = document.querySelector("[data-pb-business]");
    var editWrap = document.querySelector("[data-pb-edit-wrap]");
    var editBtn = document.querySelector("[data-pb-business-edit]");
    var next = document.querySelector("[data-pb-next]");
    // UK / Canada: regional demo party (same data as Confirm Business Details in Onboarding).
    var U = window.SXUkBusiness && window.SXUkBusiness.isUk() ? window.SXUkBusiness : null;
    // "This isn't my business" -> Update Your Information works in every region (US with State / ZIP Code);
    // Edit is UK / Canada only (no Figma for the US).
    var UB = window.SXUkBusiness || null;
    if (U && (!b.address || b.address.country !== "GB")) {
      b = Object.assign({}, b, {
        phone: U.SAMPLE.phone,
        tin: U.SAMPLE.regNumber,
        address: { country: "GB", line1: U.SAMPLE.line1, line2: U.SAMPLE.line2, line3: U.SAMPLE.line3, city: U.SAMPLE.city, zip: U.SAMPLE.postcode },
      });
    }
    if (CA && (!b.address || b.address.country !== "CA")) {
      var cs = RC.sample;
      b = Object.assign({}, b, {
        phone: cs.phone,
        tin: cs.businessId,
        address: { country: "CA", line1: cs.line1, line2: cs.line2, line3: cs.line3, city: cs.city, state: cs.state, zip: cs.zip },
      });
    }
    var revealed = false;
    var idLabel = U ? "Company Registration Number" : CA ? RC.businessId.label : "Taxpayer Identification Number (TIN)";
    var idShort = CA ? "Business Number" : "TIN";

    function phoneText() {
      if (!b.phone) return "\u2014";
      return U ? "+44 " + b.phone.replace(/^\+44\s*/, "") : "+1 " + b.phone.replace(/^\+1\s*/, "");
    }
    function idValue() {
      if (U || CA) return esc(b.tin || "\u2014");
      return tinHtml();
    }
    function tinHtml() {
      var d = P.digits(b.tin);
      if (!d) return "\u2014";
      return (
        '<span class="inline-flex items-center gap-1.5"><span>' +
        esc(revealed ? b.tin : "\u2022\u2022\u2022\u2022\u2022" + d.slice(-4)) +
        "</span>" +
        '<button type="button" data-pb-tin-toggle aria-pressed="' + revealed +
        '" class="inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-gray-400 hover:bg-gray-200 hover:text-gray-600 active:bg-gray-300 dark:text-gray-400 dark:hover:bg-white/15 dark:hover:text-white dark:active:bg-white/20 focus-visible:outline-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">' +
        '<span class="sr-only">' + (revealed ? "Hide" : "Show") + " " + idShort + "</span>" +
        (revealed
          ? '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path fill-rule="evenodd" d="M3.28 2.22a.75.75 0 0 0-1.06 1.06l14.5 14.5a.75.75 0 1 0 1.06-1.06l-1.745-1.745a10.029 10.029 0 0 0 3.3-4.38 1.651 1.651 0 0 0 0-1.185A10.004 10.004 0 0 0 9.999 3a9.956 9.956 0 0 0-4.744 1.194L3.28 2.22ZM7.752 6.69l1.092 1.092a2.5 2.5 0 0 1 3.374 3.373l1.091 1.092a4 4 0 0 0-5.557-5.557Z" clip-rule="evenodd" /><path d="m10.748 13.93 2.523 2.523a9.987 9.987 0 0 1-3.27.547c-4.258 0-7.894-2.66-9.337-6.41a1.651 1.651 0 0 1 0-1.186A10.007 10.007 0 0 1 2.839 6.02L6.07 9.252a4 4 0 0 0 4.678 4.678Z" /></svg>'
          : '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path d="M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" /><path fill-rule="evenodd" d="M.664 10.59a1.651 1.651 0 0 1 0-1.186A10.004 10.004 0 0 1 10 3c4.257 0 7.893 2.66 9.336 6.41.147.381.146.804 0 1.186A10.004 10.004 0 0 1 10 17c-4.257 0-7.893-2.66-9.336-6.41ZM14 10a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" clip-rule="evenodd" /></svg>') +
        "</button></span>"
      );
    }

    function renderView() {
      next.disabled = false;
      body.innerHTML =
        P.row("Business Legal Name", esc(b.name)) +
        P.row("Business Address", esc(P.addressText(b.address)), "whitespace-pre-line") +
        P.row(idLabel, idValue()) +
        P.row("Primary Contact Name", esc([b.contactFirst, b.contactLast].filter(Boolean).join(" "))) +
        P.row("Primary Contact Email Address", esc(b.email)) +
        P.row("Primary Contact Phone Number", esc(phoneText()));
      setName(b.name);
    }

    function persist(patch) {
      b = Object.assign({}, b, patch);
      P.saveState({ business: b });
    }

    // UK / Canada: "Update Your Information" dialog (TCDM-5268 / 5270). Edit saves in place;
    // "This isn't my business" confirms first, then the same dialog, then the Thank you page.
    function openUpdate(flow) {
      UB.openUpdate({
        data: {
          name: b.name,
          line1: b.address.line1,
          line2: b.address.line2,
          line3: b.address.line3,
          city: b.address.city,
          state: b.address.state,
          postcode: b.address.zip,
          contactFirst: b.contactFirst,
          contactLast: b.contactLast,
          email: b.email,
          phone: b.phoneE164 || b.phone,
        },
        buyerName: s.buyer.name,
        onSave: function (d) {
          persist({
            name: d.name,
            contactFirst: d.contactFirst,
            contactLast: d.contactLast,
            email: d.email,
            phone: d.phone,
            phoneE164: d.phoneE164,
            address: { country: window.SXRegion ? window.SXRegion.config.code : "US", line1: d.line1, line2: d.line2, line3: d.line3, city: d.city, state: d.state || "", zip: d.postcode },
          });
          if (flow) {
            P.saveState({ businessUpdated: { at: new Date().toISOString() } });
            P.go("business-updated.html");
            return;
          }
          renderView();
          editBtn.focus();
        },
      });
    }

    body.addEventListener("click", function (event) {
      if (!event.target.closest("[data-pb-tin-toggle]")) return;
      revealed = !revealed;
      renderView();
      body.querySelector("[data-pb-tin-toggle]").focus();
    });
    if (UB) {
      // Edit (top right of the gray box): UK and Canada only, as in Confirm Business Details (Figma has none for the US).
      if (UB.isActive()) {
        editWrap.classList.remove("hidden");
        editBtn.addEventListener("click", function () {
          openUpdate(false);
        });
      }
      var notMine = document.querySelector("[data-pb-not-mine]");
      if (notMine) {
        notMine.removeAttribute("data-ob-contact");
        notMine.addEventListener("click", function () {
          UB.openNotMine({
            buyerName: s.buyer.name,
            onUpdate: function () {
              openUpdate(true);
            },
          });
        });
      }
    }
    next.addEventListener("click", function () {
      if (next.disabled) return;
      P.saveState({ business: b });
      P.go("payment-preference.html");
    });
    renderView();
  });

  function setName(name) {
    var nodes = document.querySelectorAll("[data-pb-supplier]");
    for (var i = 0; i < nodes.length; i += 1) nodes[i].textContent = name;
  }

  // ---- Payment Preference → Send to Bank Account ------------------------------

  function radio(name, value, label, checked) {
    return (
      '<label class="flex cursor-pointer items-center gap-2 text-sm leading-5 text-gray-700 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white">' +
      '<input type="radio" name="' +
      name +
      '" value="' +
      value +
      '"' +
      (checked ? " checked" : "") +
      ' aria-invalid="false" aria-describedby="pb-type-error" class="' +
      P.RADIO +
      '">' +
      esc(label) +
      "</label>"
    );
  }

  function cornerLink(attr, label) {
    return '<button type="button" ' + attr + ' class="ml-auto shrink-0 ' + P.LINK + '">' + esc(label) + "</button>";
  }

  P.page("bank-account", function () {
    P.saveState({ method: "bank-account" });
    var saved = P.getState().bank || {};
    var fieldsEl = document.querySelector("[data-pb-bank]");
    var next = document.querySelector("[data-pb-next]");
    // UK (?region=uk): sort code / account number + Account validation with CoP (TCDM-5266, sx-uk-bank.js).
    if (window.SXUkBank && window.SXUkBank.isUk()) {
      window.SXUkBank.mount({
        fieldsEl: fieldsEl,
        nextBtn: next,
        saved: { holder: saved.holder, type: saved.type, sortCode: saved.sortCode, account: saved.account, isDefault: saved.isDefault },
        withDefault: true,
        paymentHref: "payment-preference.html",
        onVerified: function (bank) {
          P.saveState({
            method: "bank-account",
            bank: {
              holder: bank.holder,
              type: bank.type,
              sortCode: bank.sortCode,
              routing: bank.sortCode,
              account: bank.account,
              isDefault: bank.isDefault,
            },
          });
          P.go("create-account.html");
        },
      });
      return;
    }
    // Canada (?region=ca, TCDM-5270): Company Name, Transit, Institution, Account Number (sx-ca-bank.js).
    if (window.SXCaBank && window.SXCaBank.isCa()) {
      window.SXCaBank.mount({
        fieldsEl: fieldsEl,
        nextBtn: next,
        saved: { holder: saved.holder, transit: saved.transit, institution: saved.institution, account: saved.account, isDefault: saved.isDefault },
        withDefault: true,
        paymentHref: "payment-preference.html",
        onVerified: function (bank) {
          P.saveState({
            method: "bank-account",
            bank: {
              holder: bank.holder,
              transit: bank.transit,
              institution: bank.institution,
              routing: bank.institution + bank.transit,
              account: bank.account,
              isDefault: bank.isDefault,
            },
          });
          P.go("create-account.html");
        },
      });
      return;
    }
    return window.OBBank.load().then(function (data) {
      if (!data) return;
      var msg = data.messages;
      fieldsEl.innerHTML =
        P.infoNotice("Please make sure the details are accurate to ensure the payment is received.") +
        P.textField("pb-holder", "Name on Account", saved.holder || "", { placeholder: "Account Name", autocomplete: "name" }) +
        '<fieldset class="flex flex-col gap-3">' +
        '<legend class="mb-3 ' +
        window.OBField.LABEL +
        '">Account Type</legend>' +
        '<div class="flex gap-6">' +
        radio("pb-type", "checking", "Checking", saved.type === "checking") +
        radio("pb-type", "savings", "Savings", saved.type === "savings") +
        "</div>" +
        '<p id="pb-type-error" class="hidden ' +
        window.OBField.ERROR_TEXT +
        '"></p></fieldset>' +
        P.textField("pb-routing", "Routing Number", saved.routing || "", {
          inputmode: "numeric",
          maxLength: 9,
          placeholder: "000000000",
          corner: cornerLink("data-pb-help", "Can’t find routing number?"),
        }) +
        P.textField("pb-account", "Account Number", saved.account || "", {
          inputmode: "numeric",
          maxLength: 17,
          placeholder: "00000000000000000",
          corner: cornerLink("data-pb-help", "Can’t find account number?"),
        }) +
        P.textField("pb-verify", "Confirm Account Number", saved.account || "", {
          inputmode: "numeric",
          maxLength: 17,
          placeholder: "00000000000000000",
        }) +
        // TODO(confirm): what unticking means when the payment preference is already the default.
        '<app-checkbox data-pb-bank-default label="Set as default for future payments"' +
        (saved.isDefault ? " checked" : "") +
        "></app-checkbox>";

      var el = {
        holder: document.getElementById("pb-holder"),
        routing: document.getElementById("pb-routing"),
        account: document.getElementById("pb-account"),
        verify: document.getElementById("pb-verify"),
      };
      var types = fieldsEl.querySelectorAll('input[name="pb-type"]');
      var typeError = document.getElementById("pb-type-error");
      var touched = {};

      function routingValid(v) {
        return /^\d{9}$/.test(v) && !/^0+$/.test(v);
      }
      function accountValid(v) {
        return /^\d{3,17}$/.test(v) && !/^0+$/.test(v);
      }
      var rules = {
        holder: function (v) {
          if (!v) return msg.holderRequired.replace("Account Holder Name", "Name on Account");
          if (data.allowedPattern && !new RegExp(data.allowedPattern).test(v)) return data.allowedMessage;
          return "";
        },
        routing: function (v) {
          return !v ? msg.routingRequired : routingValid(v) ? "" : msg.routingInvalid;
        },
        account: function (v) {
          return !v ? msg.accountRequired : accountValid(v) ? "" : msg.accountInvalid;
        },
        verify: function (v) {
          if (!v) return "Confirm Account Number is required";
          return v === el.account.value.trim() ? "" : msg.accountMismatch;
        },
      };
      function typeValue() {
        var t = fieldsEl.querySelector('input[name="pb-type"]:checked');
        return t ? t.value : "";
      }
      function valid() {
        return (
          !!typeValue() &&
          Object.keys(rules).every(function (k) {
            return !rules[k](el[k].value.trim());
          })
        );
      }
      function sync() {
        Object.keys(el).forEach(function (k) {
          if (touched[k]) P.fieldError(el[k], rules[k](el[k].value.trim()));
        });
        next.disabled = !valid();
      }
      Object.keys(el).forEach(function (k) {
        el[k].addEventListener("input", function () {
          if (k !== "holder") el[k].value = el[k].value.replace(/\D/g, "");
          sync();
        });
        el[k].addEventListener("blur", function () {
          touched[k] = true;
          sync();
        });
      });
      for (var i = 0; i < types.length; i += 1)
        types[i].addEventListener("change", function () {
          for (var j = 0; j < types.length; j += 1) types[j].setAttribute("aria-invalid", "false");
          typeError.classList.add("hidden");
          sync();
        });
      fieldsEl.addEventListener("click", function (event) {
        if (event.target.closest("[data-pb-help]")) window.OBBank.openHelp(data);
      });

      next.addEventListener("click", function () {
        if (!valid()) return;
        var isDefault = fieldsEl.querySelector("input[data-pb-bank-default]");
        P.saveState({
          method: "bank-account",
          bank: {
            holder: el.holder.value.trim(),
            type: typeValue(),
            routing: el.routing.value.trim(),
            account: el.account.value.trim(),
            isDefault: !!(isDefault && isDefault.checked),
          },
        });
        P.go("create-account.html");
      });
      sync();
    });
  });

  // ---- Payment Preference → Request a Paper Check ----------------------------

  P.page("paper-check", function (s) {
    P.saveState({ method: "check" });
    var b = P.business(s);
    var saved = P.getState().check || {};
    var box = document.querySelector("[data-pb-check]");
    var next = document.querySelector("[data-pb-next]");
    var LABELS = { country: "United States", state: "State/Province", zip: "Zip/Postal Code" };
    // UK / Canada (TCDM-5271): the billing address uses the regional fields (sx-uk-business.js).
    var UB = window.SXUkBusiness && window.SXUkBusiness.isActive() ? window.SXUkBusiness : null;
    return loadStates().then(function (states) {
      document.querySelector("[data-pb-business-address]").innerHTML = P.row(
        "Business Address",
        esc(P.addressText(b.address)),
        "whitespace-pre-line",
      );
      box.innerHTML =
        '<h2 class="type-title-small text-default">Billing Address</h2>' +
        "<app-checkbox data-pb-same label=\"Billing Address is the same as Business Address\"" +
        (saved.sameAsBusiness ? " checked" : "") +
        "></app-checkbox>" +
        '<div data-pb-billing class="flex flex-col gap-4"' +
        (saved.sameAsBusiness ? " hidden" : "") +
        ">" +
        (UB ? UB.addressFields("pb-bill", saved.address ? Object.assign({}, saved.address, { postcode: saved.address.zip }) : {}) : addressFields("pb-bill", saved.address, states, LABELS)) +
        "</div>";
      if (UB) UB.wire("pb-bill");

      var same = box.querySelector("input[data-pb-same]");
      var fields = box.querySelector("[data-pb-billing]");
      var touched = {};

      function errors() {
        if (same && same.checked) return {};
        return UB ? UB.errors(UB.read("pb-bill")) : addressErrors("pb-bill", readAddress("pb-bill"), LABELS);
      }
      function sync(onlyKey) {
        var errs = errors();
        Object.keys(touched).forEach(function (key) {
          if (!onlyKey || onlyKey === key) paintAddressErrors("pb-bill", errs, key);
        });
        next.disabled = Object.keys(errs).length > 0;
      }
      if (same)
        same.addEventListener("change", function () {
          fields.hidden = same.checked;
          sync();
        });
      if (UB) {
        fields.addEventListener("input", function () { sync(); });
        fields.addEventListener("change", function () { sync(); });
      }
      (UB ? [] : ["line1", "city", "zip"]).forEach(function (key) {
        var input = document.getElementById("pb-bill-" + key);
        input.addEventListener("input", function () {
          sync(key);
        });
        input.addEventListener("blur", function () {
          touched[key] = true;
          sync(key);
        });
      });
      var stateSel = document.getElementById("pb-bill-state-select");
      if (stateSel)
        stateSel.addEventListener("change", function () {
          touched.state = true;
          sync("state");
        });

      next.addEventListener("click", function () {
        if (next.disabled) return;
        P.saveState({
          method: "check",
          check: {
            sameAsBusiness: !!(same && same.checked),
            address:
              same && same.checked
                ? null
                : UB
                  ? (function () {
                      var a = UB.read("pb-bill");
                      return { country: window.SXRegion.config.code, line1: a.line1, line2: a.line2, line3: a.line3, city: a.city, state: a.state || "", zip: a.postcode };
                    })()
                  : readAddress("pb-bill"),
          },
        });
        P.go("create-account.html");
      });
      sync();
    });
  });
})();
