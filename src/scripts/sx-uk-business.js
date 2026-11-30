/**
 * sx-uk-business.js
 * UK Business Details for the SMART Exchange token flows, Preboarding and
 * Onboarding with payment (TCDM-5268). UK region only (`?region=uk`,
 * sx-region.js): US and Canada keep their own form.
 *
 * Spec: Jira TCDM-5268 (no Figma frame yet; every layout choice below is
 * TODO(confirm)). Fields:
 *   Business Information  Business Legal Name (mandatory)
 *   Business Address      Country (read-only, greyed flag + "United Kingdom"),
 *                         Address Line 1 (mandatory), Line 2 / 3 (optional),
 *                         City/Town (mandatory), Postcode (mandatory, mask
 *                         `SW1A 1AA`, UK validation, SUBMITTED WITH THE SPACE)
 *   Contact Information   Business Email Address (mandatory, `you@email.com`),
 *                         Business Phone Number (optional, flag, `0000 000000`,
 *                         first digit not 0, `7741 875498` -> `+447741875498`)
 *
 *   SXUkBusiness.isUk()
 *   SXUkBusiness.SAMPLE                       demo party data (UK)
 *   SXUkBusiness.postcode.{format,valid}      "ch48ss" -> "CH4 8SS"
 *   SXUkBusiness.phone.{national,e164,display,error}
 *   SXUkBusiness.addressText(parts)           multi-line text for the details card
 *   SXUkBusiness.addressFields(prefix, a)     HTML: Country, Lines 1-3, City/Town, Postcode
 *   SXUkBusiness.phoneField(id, value)        HTML: Business Phone Number
 *   SXUkBusiness.wire(prefix)                 postcode mask + live errors
 *   SXUkBusiness.read(prefix) / errors(a) / paint(prefix, errors, only)
 *   SXUkBusiness.openUpdate({ data, onSave, trigger })   "Update Your Information" dialog
 *
 * Needs onboarding-field.js (OBField) and onboarding-modal.js (OBModal).
 */
window.SXUkBusiness = (function () {
  "use strict";

  var ASSETS = (function () {
    var s = document.currentScript;
    return s ? s.src.replace(/\/scripts\/[^/]*$/, "/assets/onboarding/") : "../../assets/onboarding/";
  })();

  function isUk() {
    return !!(window.SXRegion && window.SXRegion.region === "uk");
  }

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  var SAMPLE = {
    name: "Pinnacle Group",
    line1: "14 Westbourne Grove",
    line2: "Suite 1010",
    line3: "",
    city: "London",
    postcode: "W2 5RH",
    regNumber: "01234567",
    email: "johnny@hotmail.com",
    phone: "7741 875498",
  };

  // ---- Postcode ---------------------------------------------------------------

  var POSTCODE_RE = /^(GIR ?0AA|[A-PR-UWYZ]([0-9]{1,2}|([A-HK-Y][0-9]([0-9ABEHMNPRV-Y])?)|[0-9][A-HJKPS-UW]) ?[0-9][ABD-HJLNP-UW-Z]{2})$/;

  var postcode = {
    /** "ch48ss" / "CH48SS" / "ch4  8ss" -> "CH4 8SS" (space before the last 3 characters). */
    format: function (v) {
      var raw = String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      if (raw.length <= 3) return raw;
      return raw.slice(0, raw.length - 3) + " " + raw.slice(-3);
    },
    valid: function (v) {
      return POSTCODE_RE.test(postcode.format(v));
    },
  };

  // ---- Phone ------------------------------------------------------------------

  var phone = {
    /** Digits of the national number, without +44 / leading 44. */
    national: function (v) {
      var d = String(v || "").replace(/\D/g, "");
      if (String(v || "").trim().indexOf("+44") === 0 || (d.indexOf("44") === 0 && d.length > 10)) d = d.slice(2);
      return d;
    },
    /** "7741 875498" -> "+447741875498" */
    e164: function (v) {
      var d = phone.national(v);
      return d ? "+44" + d : "";
    },
    /** "7741875498" -> "7741 875498" (typing mask, `0000 000000`). */
    mask: function (v) {
      var d = phone.national(v).slice(0, 10);
      return d.length > 4 ? d.slice(0, 4) + " " + d.slice(4) : d;
    },
    /** "+44 7741 875498" for read-only views. */
    display: function (v) {
      var m = phone.mask(v);
      return m ? "+44 " + m : "—";
    },
    error: function (v) {
      var d = phone.national(v);
      if (!d) return "";
      if (d.charAt(0) === "0") return "Phone number can’t start with 0";
      if (d.length !== 10) return "Enter a 10-digit phone number";
      return "";
    },
  };

  function addressText(a) {
    a = a || {};
    return [a.line1, a.line2, a.line3, [a.city, a.postcode].filter(Boolean).join("\n"), "United Kingdom"]
      .filter(function (l) {
        return l && String(l).trim();
      })
      .join("\n");
  }

  // ---- Fields -----------------------------------------------------------------

  function flag(extra) {
    return (
      '<img src="' + ASSETS + 'flag-gb.svg" alt="" width="20" height="14" class="h-3.5 w-5 rounded-xs' + (extra || "") + '">'
    );
  }

  /** OBField text input (same markup as SXUkBank / SXPreboarding text fields). */
  function field(id, label, value, o) {
    var F = window.OBField;
    o = o || {};
    var lead = "";
    var pad = "";
    if (o.flag) {
      lead =
        '<span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-0 flex w-11 items-center justify-center border-r border-gray-300 dark:border-white/10' +
        (o.disabled ? " opacity-50" : "") +
        '">' +
        flag() +
        "</span>";
      pad = " pl-14";
    }
    return (
      '<div class="flex w-full min-w-0 flex-col gap-1" data-sxub-field="' + id + '">' +
      '<div class="flex min-h-5 items-center gap-1"><label for="' + id + '" class="' + F.LABEL + '">' + esc(label) + "</label>" +
      (o.optional ? '<span class="ml-auto ' + F.HELPER + '">Optional</span>' : "") +
      "</div>" +
      '<div class="relative">' + lead +
      '<input id="' + id + '" type="' + (o.type || "text") + '" value="' + esc(value) + '" autocomplete="' + (o.autocomplete || "off") + '"' +
      (o.inputmode ? ' inputmode="' + o.inputmode + '"' : "") +
      (o.maxLength ? ' maxlength="' + o.maxLength + '"' : "") +
      (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : "") +
      (o.disabled ? " disabled" : "") +
      ' aria-invalid="false" aria-describedby="' + id + '-error" class="' + F.INPUT + pad + '">' +
      (o.disabled ? "" : F.errorIcon()) +
      "</div>" +
      '<p id="' + id + '-error" class="hidden ' + F.ERROR_TEXT + '"></p></div>'
    );
  }

  function addressFields(prefix, a) {
    a = a || {};
    return (
      field(prefix + "-country", "Country", "United Kingdom", { disabled: true, flag: true }) +
      field(prefix + "-line1", "Address Line 1", a.line1 || "", { autocomplete: "address-line1" }) +
      field(prefix + "-line2", "Address Line 2", a.line2 || "", { autocomplete: "address-line2", optional: true }) +
      field(prefix + "-line3", "Address Line 3", a.line3 || "", { autocomplete: "address-line3", optional: true }) +
      field(prefix + "-city", "City/Town", a.city || "", { autocomplete: "address-level2" }) +
      field(prefix + "-postcode", "Postcode", postcode.format(a.postcode || a.zip), { autocomplete: "postal-code", maxLength: 8, placeholder: "SW1A 1AA" })
    );
  }

  function phoneField(id, value) {
    return field(id, "Business Phone Number", phone.mask(value), {
      type: "tel",
      autocomplete: "tel-national",
      inputmode: "numeric",
      maxLength: 11,
      placeholder: "0000 000000",
      optional: true,
      flag: true,
    });
  }

  function el(id) {
    return document.getElementById(id);
  }

  function setError(input, msg) {
    if (!input) return;
    window.OBField.setError(input, !!msg, el(input.id + "-error"), msg || "");
  }

  function read(prefix) {
    var v = function (k) {
      var e = el(prefix + "-" + k);
      return e ? e.value.trim() : "";
    };
    return { line1: v("line1"), line2: v("line2"), line3: v("line3"), city: v("city"), postcode: postcode.format(v("postcode")) };
  }

  function errors(a) {
    var out = {};
    if (!a.line1) out.line1 = "Address Line 1 is required";
    if (!a.city) out.city = "City/Town is required";
    if (!a.postcode) out.postcode = "Postcode is required";
    else if (!postcode.valid(a.postcode)) out.postcode = "Enter a valid UK postcode, for example SW1A 1AA";
    return out;
  }

  function paint(prefix, errs, only) {
    ["line1", "city", "postcode"].forEach(function (k) {
      if (only && only !== k) return;
      setError(el(prefix + "-" + k), errs[k] || "");
    });
  }

  /** Postcode mask while typing (uppercase + the space), live errors, phone mask. */
  function wire(prefix, phoneId) {
    var pc = el(prefix + "-postcode");
    if (pc)
      pc.addEventListener("input", function () {
        var f = postcode.format(pc.value);
        if (f !== pc.value) pc.value = f;
        if (pc.getAttribute("aria-invalid") === "true") paint(prefix, errors(read(prefix)), "postcode");
      });
    ["line1", "city", "postcode"].forEach(function (k) {
      var e = el(prefix + "-" + k);
      if (!e) return;
      e.addEventListener("blur", function () {
        paint(prefix, errors(read(prefix)), k);
      });
      if (k !== "postcode")
        e.addEventListener("input", function () {
          if (e.getAttribute("aria-invalid") === "true") paint(prefix, errors(read(prefix)), k);
        });
    });
    var ph = phoneId && el(phoneId);
    if (ph) {
      ph.addEventListener("input", function () {
        var m = phone.mask(ph.value);
        if (m !== ph.value) ph.value = m;
        if (ph.getAttribute("aria-invalid") === "true") setError(ph, phone.error(ph.value));
      });
      ph.addEventListener("blur", function () {
        setError(ph, phone.error(ph.value));
      });
    }
  }

  // ---- "Update Your Information" dialog ------------------------------------------

  function section(title, body) {
    var id = "sxub-sec-" + title.toLowerCase().replace(/[^a-z]+/g, "-");
    return (
      '<section aria-labelledby="' + id + '" class="rounded-md border border-gray-200 dark:border-white/10">' +
      '<div class="rounded-t-md border-b border-gray-200 bg-gray-50 px-4 py-2 dark:border-white/10 dark:bg-white/5"><h3 id="' + id + '" class="type-title-small text-default">' + esc(title) + "</h3></div>" +
      '<div class="flex flex-col gap-4 p-4">' + body + "</div></section>"
    );
  }

  /**
   * opts: { data: { name, line1, line2, line3, city, postcode, email, phone }, onSave(data), trigger }
   * data.phone is saved as the national number with the mask ("7741 875498");
   * data.phoneE164 carries "+447741875498"; data.postcode keeps the space ("CH4 8SS").
   */
  function openUpdate(opts) {
    var M = window.OBModal;
    var d = opts.data || {};
    var header =
      '<div class="flex shrink-0 items-start justify-between gap-4 px-6 pt-5">' +
      '<h2 id="sxub-title" class="type-title-modal text-default">Update Your Information</h2>' +
      M.closeButton("data-ob-modal-close") + "</div>";
    var body =
      '<div class="flex flex-col gap-4 px-6 py-5">' +
      section("Business Information", field("sxub-name", "Business Legal Name", d.name || "", { autocomplete: "organization" })) +
      section("Business Address", addressFields("sxub-addr", d)) +
      section(
        "Contact Information",
        field("sxub-email", "Business Email Address", d.email || "", { type: "email", autocomplete: "email", placeholder: "you@email.com" }) +
          phoneField("sxub-phone", d.phone),
      ) +
      "</div>";
    var footer =
      '<div class="flex justify-end gap-3 border-t border-gray-200 px-6 py-4 dark:border-white/10">' +
      '<button type="button" data-ob-modal-close class="' + M.SECONDARY_BUTTON_MD + '">Cancel</button>' +
      '<button type="button" data-sxub-save class="' + M.PRIMARY_BUTTON_MD + '">Save</button></div>';
    M.open(body, "sxub-title", {
      bare: true,
      header: header,
      footer: footer,
      panelClass: "max-w-lg",
    });
    wire("sxub-addr", "sxub-phone");

    function checkName() {
      var n = el("sxub-name");
      setError(n, n.value.trim() ? "" : "Business Legal Name is required");
      return !!n.value.trim();
    }
    function checkEmail() {
      var e = el("sxub-email");
      var v = e.value.trim();
      var msg = !v ? "Business Email Address is required" : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "Enter a valid email address" : "";
      setError(e, msg);
      return !msg;
    }
    el("sxub-name").addEventListener("blur", checkName);
    el("sxub-email").addEventListener("blur", checkEmail);

    document.querySelector("[data-sxub-save]").addEventListener("click", function () {
      var a = read("sxub-addr");
      var errs = errors(a);
      paint("sxub-addr", errs);
      var phoneMsg = phone.error(el("sxub-phone").value);
      setError(el("sxub-phone"), phoneMsg);
      var ok = [checkName(), checkEmail()].every(Boolean);
      var firstBad = !ok
        ? !el("sxub-name").value.trim()
          ? el("sxub-name")
          : el("sxub-email")
        : Object.keys(errs).length
          ? el("sxub-addr-" + Object.keys(errs)[0])
          : phoneMsg
            ? el("sxub-phone")
            : null;
      if (!ok || Object.keys(errs).length || phoneMsg) {
        if (firstBad) firstBad.focus();
        return;
      }
      var out = {
        name: el("sxub-name").value.trim(),
        line1: a.line1,
        line2: a.line2,
        line3: a.line3,
        city: a.city,
        postcode: a.postcode, // with the space: "CH4 8SS"
        email: el("sxub-email").value.trim(),
        phone: phone.mask(el("sxub-phone").value),
        phoneE164: phone.e164(el("sxub-phone").value),
      };
      M.close();
      if (opts.onSave) opts.onSave(out);
    });
  }

  return {
    isUk: isUk,
    SAMPLE: SAMPLE,
    postcode: postcode,
    phone: phone,
    addressText: addressText,
    addressFields: addressFields,
    phoneField: phoneField,
    wire: wire,
    read: read,
    errors: errors,
    paint: paint,
    setError: setError,
    openUpdate: openUpdate,
  };
})();
