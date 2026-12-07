/**
 * sx-ca-bank.js
 * Canada EFT bank step for the SMART Exchange token flows, Preboarding and Onboarding with
 * payment (TCDM-5270, Canada = same pattern as the UK FPS step). Canada region only
 * (`?region=ca`, sx-region.js). English and French: the labels go through sx-region.js
 * (src/pages/sx-*-regions/ca.json), so they are written in English here.
 *
 * Fields (ticket reference "Canada EFT"): Company Name (Account Holder), Transit Number,
 * Institution Number, Account Number, Confirm Account Number. CoP runs on Next, as for the UK
 * (the sx-uk-bank.js engine, same dialogs; sx-uk-bank.js must load first).
 * TODO(confirm): the exact labels ("Transit Number" / "Institution Number") and the digit
 * rules (transit 5, institution 3, account 7-12) have no Figma in the SX flows.
 *
 *   SXCaBank.isCa()
 *   SXCaBank.mount({ fieldsEl, nextBtn, saved, defaultHolder, withDefault, paymentHref, onVerified(bank) })
 *      bank = { holder, transit, institution, account, isDefault }
 *   SXCaBank.fields(bank, { mask })   [label, value] rows for Almost Done (and a receipt)
 *   SXCaBank.METHOD_LABEL             "Bank Transfer - EFT"
 */
window.SXCaBank = (function () {
  "use strict";

  function isCa() {
    return !!(window.SXRegion && window.SXRegion.region === "ca");
  }

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function digits(v) {
    return String(v || "").replace(/\D/g, "");
  }

  function textField(id, label, value, o) {
    var F = window.OBField;
    o = o || {};
    return (
      '<div class="flex w-full min-w-0 flex-col gap-1">' +
      '<div class="flex min-h-5 items-center gap-1"><label for="' + id + '" class="' + F.LABEL + '">' + esc(label) + "</label></div>" +
      '<div class="relative"><input id="' + id + '" type="text" value="' + esc(value) + '" autocomplete="' + (o.autocomplete || "off") + '"' +
      (o.inputmode ? ' inputmode="' + o.inputmode + '"' : "") +
      (o.maxLength ? ' maxlength="' + o.maxLength + '"' : "") +
      (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : "") +
      ' aria-invalid="false" aria-describedby="' + id + '-error" class="' + F.INPUT + '">' + F.errorIcon() + "</div>" +
      '<p id="' + id + '-error" class="hidden ' + F.ERROR_TEXT + '"></p></div>'
    );
  }

  function fieldError(input, message) {
    window.OBField.setError(input, !!message, document.getElementById(input.id + "-error"), message || "");
  }

  function mount(opts) {
    var saved = opts.saved || {};
    opts.fieldsEl.innerHTML =
      '<div role="note" class="flex w-full items-start gap-3 rounded-md bg-blue-50 p-4 dark:bg-blue-500/10"><img src="../../assets/onboarding/icon-info-circle-blue.svg" alt="" width="20" height="20" class="size-5 shrink-0"><p class="min-w-0 flex-1 text-sm leading-5 text-blue-800 dark:text-blue-300">Please make sure the details are accurate to ensure the payment is received.</p></div>' +
      textField("sxca-holder", "Company Name (Account Holder)", saved.holder || opts.defaultHolder || "", { placeholder: "Company Name", autocomplete: "organization" }) +
      textField("sxca-transit", "Transit Number", saved.transit || "", { inputmode: "numeric", maxLength: 5, placeholder: "00000" }) +
      textField("sxca-institution", "Institution Number", saved.institution || "", { inputmode: "numeric", maxLength: 3, placeholder: "000" }) +
      textField("sxca-account", "Account Number", saved.account || "", { inputmode: "numeric", maxLength: 12, placeholder: "000000000000" }) +
      textField("sxca-verify", "Confirm Account Number", saved.account || "", { inputmode: "numeric", maxLength: 12, placeholder: "000000000000" }) +
      (opts.withDefault
        ? '<app-checkbox data-pb-bank-default label="Set as default for future payments"' + (saved.isDefault ? " checked" : "") + "></app-checkbox>"
        : "");

    var el = {
      holder: document.getElementById("sxca-holder"),
      transit: document.getElementById("sxca-transit"),
      institution: document.getElementById("sxca-institution"),
      account: document.getElementById("sxca-account"),
      verify: document.getElementById("sxca-verify"),
    };
    var touched = {};
    var rules = {
      holder: function (v) {
        return v ? "" : "Company Name (Account Holder) is required";
      },
      transit: function (v) {
        return !v ? "Transit Number is required" : /^\d{5}$/.test(v) ? "" : "Enter a valid 5-digit Transit Number";
      },
      institution: function (v) {
        return !v ? "Institution Number is required" : /^\d{3}$/.test(v) ? "" : "Enter a valid 3-digit Institution Number";
      },
      account: function (v) {
        return !v ? "Account Number is required" : /^\d{7,12}$/.test(v) ? "" : "Enter a valid Account Number (7 to 12 digits)";
      },
      verify: function (v) {
        if (!v) return "Confirm Account Number is required";
        return v === el.account.value.trim() ? "" : "Account numbers do not match";
      },
    };
    function valid() {
      return Object.keys(rules).every(function (k) {
        return !rules[k](el[k].value.trim());
      });
    }
    function sync() {
      Object.keys(el).forEach(function (k) {
        if (touched[k]) fieldError(el[k], rules[k](el[k].value.trim()));
      });
      opts.nextBtn.disabled = !valid();
    }
    Object.keys(el).forEach(function (k) {
      el[k].addEventListener("input", function () {
        if (k !== "holder") el[k].value = digits(el[k].value);
        sync();
      });
      el[k].addEventListener("blur", function () {
        touched[k] = true;
        sync();
      });
    });
    // CoP (Confirmation of Payee) runs on Next, like the UK step (sx-uk-bank.js engine, same dialogs).
    var cop = window.SXUkBank && window.SXUkBank.cop;
    if (cop && !opts.deferCop) cop.start({ fieldsEl: opts.fieldsEl, nextBtn: opts.nextBtn, paymentHref: opts.paymentHref, onVerified: function (bank) { if (opts.onVerified) opts.onVerified(bank); } });
    opts.nextBtn.addEventListener("click", function () {
      if (!valid() || opts.nextBtn.dataset.copLabel) return;
      var def = opts.fieldsEl.querySelector("input[data-pb-bank-default]");
      var bank = {
        holder: el.holder.value.trim(),
        transit: el.transit.value.trim(),
        institution: el.institution.value.trim(),
        account: el.account.value.trim(),
        isDefault: !!(def && def.checked),
        type: "business", // a company account: the CoP name / type checks read it
      };
      if (cop && !opts.deferCop) cop.run(bank);
      else if (opts.onVerified) opts.onVerified(bank);
    });
    sync();
  }

  /** [label, value] rows with the labels of the bank step; mask = last digits only. */
  function fields(bank, opts) {
    bank = bank || {};
    var mask = !!(opts && opts.mask);
    var acct = String(bank.account || "");
    var transit = String(bank.transit || "");
    // Receipt (TCDM-5281): Transit last 2 digits, Institution all 3 (public data), Account last 4.
    return [
      ["Company Name (Account Holder)", bank.holder || (opts && opts.holder) || ""],
      ["Transit Number", mask && transit.length > 2 ? "•••" + transit.slice(-2) : transit],
      ["Institution Number", bank.institution || ""],
      ["Account Number", mask && acct.length > 4 ? "••••" + acct.slice(-4) : acct],
    ].filter(function (f) {
      return f[1];
    });
  }

  return { isCa: isCa, mount: mount, fields: fields, METHOD_LABEL: "Bank Transfer - EFT" };
})();
