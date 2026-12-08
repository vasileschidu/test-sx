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
  function isCa() {
    return !!(window.SXRegion && window.SXRegion.region === "ca");
  }
  /** UK or Canada: the regional business fields (Canada added with its "This isn't my business" flow). */
  function isActive() {
    return isUk() || isCa();
  }
  /** US (default region): the same dialog with State / ZIP Code and +1 numbers ("This isn't my business"). */
  function isUs() {
    return !isUk() && !isCa();
  }
  /** Phone numbers are NANP (+1) in the US and Canada. */
  function nanp() {
    return !isUk();
  }
  var US_STATES = {AL:"Alabama",AK:"Alaska",AZ:"Arizona",AR:"Arkansas",CA:"California",CO:"Colorado",CT:"Connecticut",DE:"Delaware",DC:"District of Columbia",FL:"Florida",GA:"Georgia",HI:"Hawaii",ID:"Idaho",IL:"Illinois",IN:"Indiana",IA:"Iowa",KS:"Kansas",KY:"Kentucky",LA:"Louisiana",ME:"Maine",MD:"Maryland",MA:"Massachusetts",MI:"Michigan",MN:"Minnesota",MS:"Mississippi",MO:"Missouri",MT:"Montana",NE:"Nebraska",NV:"Nevada",NH:"New Hampshire",NJ:"New Jersey",NM:"New Mexico",NY:"New York",NC:"North Carolina",ND:"North Dakota",OH:"Ohio",OK:"Oklahoma",OR:"Oregon",PA:"Pennsylvania",RI:"Rhode Island",SC:"South Carolina",SD:"South Dakota",TN:"Tennessee",TX:"Texas",UT:"Utah",VT:"Vermont",VA:"Virginia",WA:"Washington",WV:"West Virginia",WI:"Wisconsin",WY:"Wyoming"};
  function cfg() {
    return (window.SXRegion && window.SXRegion.config) || { address: {}, phone: {}, businessId: {}, sample: {} };
  }

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /** Demo party of the current region (sx-region.js config.sample). */
  function sample() {
    var s = cfg().sample || {};
    return {
      name: "Pinnacle Group",
      line1: s.line1 || "",
      line2: s.line2 || "",
      line3: s.line3 || "",
      city: s.city || "",
      state: s.state || "",
      postcode: s.zip || "",
      regNumber: s.businessId || "",
      email: "johnny@hotmail.com",
      phone: s.phone || "",
    };
  }

  // ---- Postcode ---------------------------------------------------------------

  var POSTCODE_RE = /^(GIR ?0AA|[A-PR-UWYZ]([0-9]{1,2}|([A-HK-Y][0-9]([0-9ABEHMNPRV-Y])?)|[0-9][A-HJKPS-UW]) ?[0-9][ABD-HJLNP-UW-Z]{2})$/;

  var postcode = {
    /** "ch48ss" / "CH48SS" / "ch4  8ss" -> "CH4 8SS" (space before the last 3 characters). */
    format: function (v) {
      if (isUs()) {
        var z = String(v || "").replace(/\D/g, "").slice(0, 9);
        return z.length > 5 ? z.slice(0, 5) + "-" + z.slice(5) : z;
      }
      var raw = String(v || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      // Canada "A0A 0A0": the space after the first 3 characters.
      if (isCa()) raw = raw.slice(0, 6);
      if (raw.length <= 3) return raw;
      return isCa() ? raw.slice(0, 3) + " " + raw.slice(3) : raw.slice(0, raw.length - 3) + " " + raw.slice(-3);
    },
    valid: function (v) {
      if (isUs()) return /^\d{5}(-\d{4})?$/.test(postcode.format(v));
      if (isCa()) return new RegExp(cfg().address.postalRe, "i").test(postcode.format(v));
      return POSTCODE_RE.test(postcode.format(v));
    },
  };

  // ---- Phone ------------------------------------------------------------------

  var phone = {
    /** Digits of the national number, without +44 / leading 44. */
    national: function (v) {
      var d = String(v || "").replace(/\D/g, "");
      var code = nanp() ? "1" : "44";
      var plus = String(v || "").trim().indexOf("+" + code) === 0;
      if (plus || (d.indexOf(code) === 0 && d.length > 10)) d = d.slice(code.length);
      return d;
    },
    /** UK "7741 875498" -> "+447741875498"; Canada "(416) 555-0123" -> "+14165550123" */
    e164: function (v) {
      var d = phone.national(v);
      return d ? (nanp() ? "+1" : "+44") + d : "";
    },
    /** Typing mask: UK `0000 000000`, Canada `(000) 000-0000`. */
    mask: function (v) {
      var d = phone.national(v).slice(0, 10);
      if (nanp()) return !d ? "" : d.length <= 3 ? "(" + d : d.length <= 6 ? "(" + d.slice(0, 3) + ") " + d.slice(3) : "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6);
      return d.length > 4 ? d.slice(0, 4) + " " + d.slice(4) : d;
    },
    /** "+44 7741 875498" / "+1 (416) 555-0123" for read-only views. */
    display: function (v) {
      var m = phone.mask(v);
      return m ? (nanp() ? "+1 " : "+44 ") + m : "—";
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
    if (isUs())
      return [a.line1, a.line2, a.line3, [a.city, [US_STATES[a.state] || a.state, a.postcode].filter(Boolean).join(" ")].filter(Boolean).join(", "), "United States"]
        .filter(function (l) {
          return l && String(l).trim();
        })
        .join("\n");
    if (isCa()) {
      var prov = (cfg().address.provinces || {})[a.state] || a.state;
      return [a.line1, a.line2, a.line3, [a.city, [prov, a.postcode].filter(Boolean).join(" ")].filter(Boolean).join(", "), "Canada"]
        .filter(function (l) {
          return l && String(l).trim();
        })
        .join("\n");
    }
    return [a.line1, a.line2, a.line3, [a.city, a.postcode].filter(Boolean).join("\n"), "United Kingdom"]
      .filter(function (l) {
        return l && String(l).trim();
      })
      .join("\n");
  }

  // ---- Fields -----------------------------------------------------------------

  function flag(extra) {
    return (
      '<img src="' + ASSETS + (cfg().flag || "flag-gb.svg") + '" alt="" width="20" height="14" class="h-3.5 w-5 rounded-xs' + (extra || "") + '">'
    );
  }

  /** OBField text input (same markup as SXUkBank / SXPreboarding text fields). */
  function field(id, label, value, o) {
    var F = window.OBField;
    o = o || {};
    var lead = "";
    var pad = "";
    var trail = "";
    if (o.envelope) {
      lead = ENVELOPE;
      pad = " pl-10";
    } else if (o.flag && o.disabled) {
      // Disabled Country (Figma Text Field [New], State=Disabled): flag inline, chevron-down on the right.
      lead = '<span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-3 flex items-center">' + flag() + "</span>";
      pad = " pl-10";
      trail =
        '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="pointer-events-none absolute inset-y-0 right-3 my-auto size-5 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd"/></svg>';
    } else if (o.flag) {
      lead =
        '<span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-0 flex w-11 items-center justify-center border-r border-gray-300 dark:border-white/10">' +
        flag() +
        "</span>";
      pad = " pl-14";
    }
    return (
      '<div class="flex w-full min-w-0 flex-col gap-1" data-sxub-field="' + id + '">' +
      '<div class="flex min-h-5 items-center gap-1"><label for="' + id + '" class="' + F.LABEL + '">' + esc(label) + "</label>" +
      (o.optional ? '<span class="ml-auto text-sm leading-5 font-medium text-gray-400 dark:text-gray-500">Optional</span>' : "") +
      "</div>" +
      '<div class="relative">' + lead +
      '<input id="' + id + '" type="' + (o.type || "text") + '" value="' + esc(value) + '" autocomplete="' + (o.autocomplete || "off") + '"' +
      (o.inputmode ? ' inputmode="' + o.inputmode + '"' : "") +
      (o.maxLength ? ' maxlength="' + o.maxLength + '"' : "") +
      (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : "") +
      (o.disabled ? " disabled" : "") +
      ' aria-invalid="false" aria-describedby="' + id + '-error" class="' + F.INPUT + pad + '">' +
      (o.disabled ? trail : F.errorIcon()) +
      "</div>" +
      '<p id="' + id + '-error" class="hidden ' + F.ERROR_TEXT + '"></p></div>'
    );
  }

  /** Province / Territory select (Canada). Native select styled like the fields (the dialog pages don't load el-select). */
  function provinceField(id, value) {
    var F = window.OBField;
    var list = isUs() ? US_STATES : cfg().address.provinces || {};
    return (
      '<div class="flex w-full min-w-0 flex-col gap-1" data-sxub-field="' + id + '">' +
      '<div class="flex min-h-5 items-center gap-1"><label for="' + id + '" class="' + F.LABEL + '">' + (isUs() ? "State" : "Province / Territory") + "</label></div>" +
      '<div class="relative"><select id="' + id + '" aria-invalid="false" aria-describedby="' + id + '-error" autocomplete="address-level1" class="' + F.INPUT + ' appearance-none pr-10">' +
      '<option value="">Select</option>' +
      Object.keys(list).map(function (c) {
        return '<option value="' + c + '"' + (c === value ? " selected" : "") + ">" + esc(list[c]) + "</option>";
      }).join("") +
      "</select>" +
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-gray-400"><path fill-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg></div>' +
      '<p id="' + id + '-error" class="hidden ' + F.ERROR_TEXT + '"></p></div>'
    );
  }

  function addressFields(prefix, a) {
    a = a || {};
    var ca = isCa() || isUs();
    var us = isUs();
    var c = cfg();
    return (
      field(prefix + "-country", "Country", c.country || "United Kingdom", { disabled: true, flag: true }) +
      field(prefix + "-line1", "Address Line 1", a.line1 || "", { autocomplete: "address-line1" }) +
      field(prefix + "-line2", "Address Line 2", a.line2 || "", { autocomplete: "address-line2", optional: true }) +
      (us ? "" : field(prefix + "-line3", "Address Line 3", a.line3 || "", { autocomplete: "address-line3", optional: true })) +
      field(prefix + "-city", ca ? "City" : "City/Town", a.city || "", { autocomplete: "address-level2" }) +
      (us
        ? '<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">' + provinceField(prefix + "-state", a.state || "") +
          field(prefix + "-postcode", "ZIP Code", postcode.format(a.postcode || a.zip), { autocomplete: "postal-code", inputmode: "numeric", maxLength: 10, placeholder: "00000" }) + "</div>"
        : ca
        ? '<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">' + provinceField(prefix + "-state", a.state || "") +
          field(prefix + "-postcode", "Postal Code", postcode.format(a.postcode || a.zip), { autocomplete: "postal-code", maxLength: 7, placeholder: "A0A 0A0" }) + "</div>"
        : field(prefix + "-postcode", "Postcode", postcode.format(a.postcode || a.zip), { autocomplete: "postal-code", maxLength: 8, placeholder: "SW1A 1AA" }))
    );
  }

  function phoneField(id, value) {
    return field(id, "Business Phone Number", phone.mask(value), {
      type: "tel",
      autocomplete: "tel-national",
      inputmode: "numeric",
      maxLength: nanp() ? 14 : 11,
      placeholder: isUs() ? "(000) 000-0000" : cfg().phone.placeholder || "0000 000000",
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
    return { line1: v("line1"), line2: v("line2"), line3: v("line3"), city: v("city"), state: v("state"), postcode: postcode.format(v("postcode")) };
  }

  function errors(a) {
    var out = {};
    if (!a.line1) out.line1 = "Address Line 1 is required";
    if (!a.city) out.city = isCa() || isUs() ? "City is required" : "City/Town is required";
    if (isCa() && !a.state) out.state = "Province / Territory is required";
    if (isUs() && !a.state) out.state = "State is required";
    if (!a.postcode) out.postcode = isUs() ? "ZIP Code is required" : isCa() ? "Postal Code is required" : "Postcode is required";
    else if (!postcode.valid(a.postcode)) out.postcode = cfg().address.postalError || "Enter a valid UK postcode, for example SW1A 1AA";
    return out;
  }

  function paint(prefix, errs, only) {
    ["line1", "city", "state", "postcode"].forEach(function (k) {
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
    ["line1", "city", "state", "postcode"].forEach(function (k) {
      var e = el(prefix + "-" + k);
      if (!e) return;
      if (k === "state") e.addEventListener("change", function () { paint(prefix, errors(read(prefix)), "state"); });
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
  // Figma SMART Exchange [R3] 26820:50461 (US version: the UK one swaps State / Zip for
  // Postcode and the Country select for the read-only UK field, per TCDM-5268).

  var ENVELOPE =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-gray-400"><path d="M3 4a2 2 0 0 0-2 2v1.161l8.441 4.221a1.25 1.25 0 0 0 1.118 0L19 7.162V6a2 2 0 0 0-2-2H3Z" /><path d="m19 8.839-7.77 3.885a2.75 2.75 0 0 1-2.46 0L1 8.839V14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8.839Z" /></svg>';

  function section(title, body) {
    var id = "sxub-sec-" + title.toLowerCase().replace(/[^a-z]+/g, "-");
    return (
      '<section aria-labelledby="' + id + '" class="overflow-clip rounded-lg border border-gray-200 bg-white dark:border-white/10 dark:bg-gray-900">' +
      '<div class="border-b border-gray-200 bg-gray-50 px-4 py-2 dark:border-white/10 dark:bg-white/5"><h3 id="' + id + '" class="text-sm/5 font-semibold text-gray-900 dark:text-white">' + esc(title) + "</h3></div>" +
      '<div class="flex flex-col gap-4 p-4">' + body + "</div></section>"
    );
  }

  /**
   * opts: { data: { name, line1, line2, line3, city, postcode, contactFirst, contactLast, email, phone },
   *         buyerName, onSave(data) }
   * Saved: postcode with the space ("CH4 8SS"), phone as the masked national number
   * ("7741 875498") plus phoneE164 ("+447741875498").
   */
  function openUpdate(opts) {
    var M = window.OBModal;
    var d = opts.data || {};
    var buyer = esc(opts.buyerName || "[BuyerName]");
    var header =
      '<div class="flex shrink-0 items-center gap-6 border-b border-gray-200 py-3 pr-4 pl-6 dark:border-white/10">' +
      '<h2 id="sxub-title" class="min-w-0 flex-1 text-lg/6 font-medium text-gray-900 dark:text-white">Update Your Information</h2>' +
      M.closeButton("data-ob-modal-close") + "</div>";
    var body =
      '<div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-6">' +
      '<div class="flex flex-col gap-2"><p class="text-base/6 font-medium text-gray-900 dark:text-white">Please provide your updated business and contact details below.</p>' +
      '<p class="text-sm/5 text-gray-500 dark:text-gray-400">We may notify <span class="text-gray-800 dark:text-gray-200">' + buyer + "</span> with this updated information.</p></div>" +
      '<div class="h-px bg-gray-200 dark:bg-white/10"></div>' +
      '<div class="flex flex-col gap-4">' +
      section("Business Information", field("sxub-name", "Business Legal Name", d.name || "", { autocomplete: "organization" })) +
      section("Business Address", addressFields("sxub-addr", d)) +
      section(
        "Contact Information",
        '<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">' +
          field("sxub-first", "First Name", d.contactFirst || "", { autocomplete: "given-name" }) +
          field("sxub-last", "Last Name", d.contactLast || "", { autocomplete: "family-name" }) +
          "</div>" +
          field("sxub-email", "Business Email Address", d.email || "", { type: "email", autocomplete: "email", placeholder: "you@email.com", envelope: true }) +
          phoneField("sxub-phone", d.phone),
      ) +
      "</div>" +
      '<div class="rounded-md bg-gray-50 p-3 dark:bg-white/5"><app-checkbox data-sxub-agree label="I understand and agree that this information may be provided to ' + buyer + '."></app-checkbox></div>' +
      "</div>";
    var footer =
      '<div class="flex shrink-0 items-center justify-end gap-4 border-t border-gray-200 px-6 py-5 dark:border-white/10">' +
      '<button type="button" data-ob-modal-close class="' + M.SECONDARY_BUTTON_MD + '">Cancel</button>' +
      '<button type="button" data-sxub-save disabled class="' + M.PRIMARY_BUTTON_MD + '">Confirm</button></div>';
    M.open(body, "sxub-title", {
      bare: true,
      header: header,
      footer: footer,
      panelClass: "relative flex max-h-[calc(100dvh-2rem)] w-full max-w-[600px] flex-col overflow-clip rounded-lg bg-white shadow-xl dark:bg-gray-900",
    });
    wire("sxub-addr", "sxub-phone");

    var save = document.querySelector("[data-sxub-save]");
    var agree = document.querySelector("[data-sxub-agree]");
    function sync() {
      save.disabled = !agree.checked;
    }
    agree.addEventListener("change", sync);
    sync();

    function required(id, label) {
      var e = el(id);
      var ok = !!e.value.trim();
      setError(e, ok ? "" : label + " is required");
      return ok;
    }
    function checkEmail() {
      var e = el("sxub-email");
      var v = e.value.trim();
      var msg = !v ? "Business Email Address is required" : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "Enter a valid email address" : "";
      setError(e, msg);
      return !msg;
    }
    [["sxub-name", "Business Legal Name"], ["sxub-first", "First Name"], ["sxub-last", "Last Name"]].forEach(function (p) {
      el(p[0]).addEventListener("blur", function () {
        required(p[0], p[1]);
      });
    });
    el("sxub-email").addEventListener("blur", checkEmail);

    save.addEventListener("click", function () {
      if (save.disabled) return;
      var a = read("sxub-addr");
      var errs = errors(a);
      paint("sxub-addr", errs);
      var phoneMsg = phone.error(el("sxub-phone").value);
      setError(el("sxub-phone"), phoneMsg);
      var checks = [
        ["sxub-name", required("sxub-name", "Business Legal Name")],
        ["sxub-first", required("sxub-first", "First Name")],
        ["sxub-last", required("sxub-last", "Last Name")],
        ["sxub-email", checkEmail()],
      ];
      var bad = checks.filter(function (c) {
        return !c[1];
      });
      var addrKeys = Object.keys(errs);
      if (bad.length || addrKeys.length || phoneMsg) {
        var target = bad.length ? el(bad[0][0]) : addrKeys.length ? el("sxub-addr-" + addrKeys[0]) : el("sxub-phone");
        if (target) target.focus();
        return;
      }
      var out = {
        name: el("sxub-name").value.trim(),
        line1: a.line1,
        line2: a.line2,
        line3: a.line3,
        city: a.city,
        state: a.state, // Canada: Province / Territory code
        postcode: a.postcode, // with the space: "CH4 8SS" / "M5H 1J9"
        contactFirst: el("sxub-first").value.trim(),
        contactLast: el("sxub-last").value.trim(),
        email: el("sxub-email").value.trim(),
        phone: phone.mask(el("sxub-phone").value),
        phoneE164: phone.e164(el("sxub-phone").value),
      };
      M.close();
      if (opts.onSave) opts.onSave(out);
    });
  }

  // ---- "Please Provide Your Business Information" confirm (This isn't my business) ----
  // Figma SMART Exchange [R3] 26820:50386: amber warning, title, two lines, Update / Cancel stacked.

  /** opts: { buyerName, onUpdate() } */
  function openNotMine(opts) {
    var M = window.OBModal;
    var buyer = esc(opts.buyerName || "[buyerName]");
    M.open(
      '<div class="flex flex-col items-center gap-6 px-6 pb-6">' +
        '<div class="flex w-full flex-col items-center gap-4">' +
        '<img src="' + ASSETS.replace("/onboarding/", "/cards-manager/") + 'icon-warning-amber.svg" alt="" width="44" height="44" class="size-11">' +
        '<div class="flex w-full flex-col items-center gap-4 text-center">' +
        '<h2 id="sxub-confirm-title" class="text-lg/6 font-medium text-gray-900 dark:text-white">Please Provide Your Business Information</h2>' +
        '<p class="text-sm/5 text-gray-500 dark:text-gray-400">Let’s make sure we have the correct information for your business.</p>' +
        '<p class="text-sm/5 text-gray-500 dark:text-gray-400">This payment will be cancelled and <span class="font-medium text-gray-700 dark:text-gray-200">' + buyer + "</span> will be notified.</p>" +
        "</div></div></div>",
      "sxub-confirm-title",
      {
        footer:
          '<div class="flex flex-col gap-3 px-6 pb-6">' +
          '<button type="button" data-sxub-update class="' + M.PRIMARY_BUTTON + '">Update</button>' +
          '<button type="button" data-ob-modal-close class="' + M.BUTTON_BASE + ' border border-gray-300 bg-white text-gray-700 shadow-xs hover:bg-gray-50 dark:border-white/10 dark:bg-gray-900 dark:text-gray-300 dark:hover:bg-white/5 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">Cancel</button></div>',
      },
    );
    document.querySelector("[data-sxub-update]").addEventListener("click", function () {
      M.close();
      if (opts.onUpdate) opts.onUpdate();
    });
  }

  var api = {
    isUk: isUk,
    isCa: isCa,
    isActive: isActive,
    isUs: isUs,
    US_STATES: US_STATES,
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
    openNotMine: openNotMine,
  };
  // The demo party follows the region (read when used, the region is known by then).
  Object.defineProperty(api, "SAMPLE", { get: sample, enumerable: true });
  return api;
})();
