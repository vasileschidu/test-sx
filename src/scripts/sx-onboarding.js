/**
 * sx-onboarding.js — SMART Exchange enrolment for the STP walkthrough
 * (src/pages/sx-onboarding/, Figma 9DRzbyv7FDCDYFYN5ZGuwZ "STP Enabled During
 * Payment Flow" 33456:52272).
 *
 * The pages reuse the SMART Disburse onboarding shell and scripts without
 * changing them (onboarding-sidebar / -stepper / -mobile-header / -modal /
 * -field / -sign / -consents, review-documents.js). This file adapts them:
 *   - window.OB_FLOW_STEPS: the 7 enrolment steps (links keep ?case=; signing is on Submit of the summary).
 *   - window.OB_MOBILE_MENU: Contact Us, plus Decline Payment before the
 *     payment is submitted (OBDecline → declined.html).
 *   - window.SDOnboardingContext: a small adapter (getState / saveState) on
 *     sessionStorage `sx-enroll-state`, so OBConsents, OBModal's Contact Us
 *     and review-documents.js keep their state; senderName / billNumber come
 *     from the demo case.
 *   - window.OBGo: wrapped to map SD hops (review-documents.js → paywall.html)
 *     onto this flow and to keep ?case= on every page change.
 *
 * Data: with ?case= the demo case (SXDemoCase, sx-demo-case.js; an unknown
 * case → a notice with a link to the case launcher instead of the step).
 * Without ?case= (standalone flow, Hub email link, root index card) the
 * built-in sample payment src/data/sx-onboarding.json, copied once per tab
 * into sessionStorage `sx-enroll-sample` (TCDM-5262). SXEnroll.update / urls /
 * markCardProcessed / CHANGE_EVENT work on whichever of the two is active.
 *
 * Payment method (Confirm Payment): "card" | "bank-account" | "check" in the
 * session state. Only card has the Automatic Card Processing step: for bank /
 * check it leaves the stepper, card-processing.html redirects to
 * create-account.html and Back on create-account goes to payment.html.
 *
 * Load order in <head>: sx-demo-case.js → onboarding-transitions.js →
 * sx-onboarding.js → onboarding-sidebar.js → … → onboarding-stepper.js.
 * Step pages set <body data-sx-step="…">; the Automatic Card Processing and
 * final pages add sx-onboarding-acp.js / sx-onboarding-complete.js.
 */
(function () {
  "use strict";

  var ASSETS = "../../assets/onboarding/";

  var CASE_ID = (function () {
    try {
      return new URLSearchParams(window.location.search).get("case") || "";
    } catch (error) {
      return "";
    }
  })();

  // Per case, so a tab reused for a new case never shows the previous case's answers.
  var STATE_KEY = "sx-enroll-state:" + CASE_ID; // old key name kept on purpose (TCDM-5261)

  /** "payment.html" → "payment.html?case=SX-…" (keeps any hash). */
  function withCase(href) {
    if (!href || !CASE_ID) return href;
    var hash = "";
    var at = href.indexOf("#");
    if (at !== -1) {
      hash = href.slice(at);
      href = href.slice(0, at);
    }
    if (/[?&]case=/.test(href)) return href + hash;
    return (
      href +
      (href.indexOf("?") === -1 ? "?" : "&") +
      "case=" +
      encodeURIComponent(CASE_ID) +
      hash
    );
  }

  // ---- Steps (stepper + mobile header) -------------------------------------

  var STEPS = [
    { id: "confirm-identity", label: "Confirm Identity" },
    { id: "confirm-business-details", label: "Confirm Business Details" },
    { id: "review-documents", label: "Review Documents" },
    { id: "payment", label: "Confirm Payment", alsoMatches: ["bank-account", "request-check", "virtual-card"] },
    { id: "card-processing", label: "Automatic Card Processing" },
    { id: "create-account", label: "Create SMART Exchange" },
    { id: "summary", label: "Complete" },
  ];
  /** The saved payment method ("card" | "bank-account" | "check"), "" before the choice. */
  function paymentMethod() {
    var method = String(getState().paymentMethod || "");
    // The state is per tab, not per region: a method picked in another region (e.g. Card in the US, then ?region=uk)
    // doesn't exist here, so it counts as not chosen yet.
    return methodsOffered().indexOf(method) === -1 ? "" : method;
  }

  /** Payment methods per region (TCDM-5267): US = Card; UK = FPS (bank) + External Check; Canada = EFT (bank) + External Check + Virtual Card. */
  function methodsOffered() {
    // SX Paid Benefits (TCDM-5310, PB-16, ?pb=1): the four methods Card, ACH (free), ACH Plus, Check.
    if (window.SXPaidBenefits && window.SXPaidBenefits.on()) return ["card", "bank-account", "ach-plus", "check"];
    var region = (window.SXRegion && window.SXRegion.region) || "us";
    return { us: ["card"], uk: ["bank-account", "check"], ca: ["virtual-card", "bank-account", "check"] }[region] || ["card"];
  }

  /** Automatic Card Processing only exists for a card payment (or before the choice); never in the UK. */
  function skipsCardProcessing() {
    // The UK has no card payment (FPS bank or external cheque only): the step never exists there.
    if (window.SXRegion && (window.SXRegion.region === "uk" || window.SXRegion.region === "ca")) return true;
    // Canada: Instant Virtual Card, EFT or cheque only, no card payment either (TCDM-5278).
    var method = paymentMethod();
    return !!method && method !== "card";
  }

  // Bank / check: card-processing.html opened directly goes on to the next step.
  if (skipsCardProcessing() && /\/card-processing\.html$/.test(window.location.pathname))
    window.location.replace(withCase("create-account.html"));

  window.OB_FLOW_STEPS = STEPS.filter(function (step) {
    return !(step.id === "card-processing" && skipsCardProcessing());
  }).map(function (step) {
    return {
      id: step.id,
      label: step.label,
      href: withCase(step.id + ".html"),
      alsoMatches: step.alsoMatches,
    };
  });

  window.OB_MOBILE_MENU = [
    {
      label: "Contact Us",
      icon:
        '<img src="' +
        ASSETS +
        'icon-envelope-mini.svg" alt="" width="20" height="20" class="block size-5">',
      onSelect: function () {
        if (window.OBContact) window.OBContact.open();
      },
    },
  ];
  // Decline Payment until the payment is submitted (not on the end screens).
  if (!/\/(complete|declined|business-updated|sign-agreement)\.html$/.test(window.location.pathname))
    window.OB_MOBILE_MENU.push({
      label: "Decline Payment",
      icon:
        '<img src="' +
        ASSETS +
        'icon-x-circle-mini.svg" alt="" width="20" height="20" class="block size-5">',
      onSelect: function () {
        if (window.OBDecline) window.OBDecline.open();
      },
    });

  // ---- Session state + SD context adapter ----------------------------------

  function getState() {
    try {
      var parsed = JSON.parse(sessionStorage.getItem(STATE_KEY) || "{}");
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (error) {
      return {};
    }
  }

  function saveState(patch) {
    var next = Object.assign(getState(), patch || {});
    try {
      sessionStorage.setItem(STATE_KEY, JSON.stringify(next));
    } catch (error) {}
    return next;
  }

  // ---- Payment data: the demo case (?case=) or the built-in sample ---------

  var SAMPLE_KEY = "sx-enroll-sample"; // "sx-enroll" prefix: a new demo case / Reset demo clears it too
  var CHANGE_EVENT = "sx-demo-case:change"; // same event as SXDemoCase, so listeners work in both modes
  // The sample is per tab (sessionStorage); a copy in localStorage lets the second
  // signer's tab (sign-agreement.html?sample=1, opened with noopener or from the
  // email) read and sign it, and the enrolment tab hear back (storage event).
  var SHARED_SAMPLE_KEY = "sx-enroll-sample-shared";
  var SIGNER_SAMPLE = (function () {
    try {
      return (
        !CASE_ID &&
        /\/sign-agreement\.html$/.test(window.location.pathname) &&
        new URLSearchParams(window.location.search).get("sample") === "1"
      );
    } catch (error) {
      return false;
    }
  })();

  function readSharedSample() {
    try {
      var parsed = JSON.parse(localStorage.getItem(SHARED_SAMPLE_KEY) || "null");
      return isPlainObject(parsed) && parsed.id ? parsed : null;
    } catch (error) {
      return null;
    }
  }

  function shareSample(value) {
    try {
      localStorage.setItem(SHARED_SAMPLE_KEY, JSON.stringify(value));
    } catch (error) {}
  }

  function isPlainObject(value) {
    return (
      value !== null &&
      typeof value === "object" &&
      Object.prototype.toString.call(value) === "[object Object]"
    );
  }

  /** Objects merge key by key; arrays, primitives and null replace (as SXDemoCase.update). */
  function deepMerge(base, patch) {
    var out = isPlainObject(base) ? Object.assign({}, base) : {};
    if (!isPlainObject(patch)) return out;
    Object.keys(patch).forEach(function (key) {
      var next = patch[key];
      if (next === undefined) return;
      out[key] = isPlainObject(next)
        ? deepMerge(isPlainObject(out[key]) ? out[key] : {}, next)
        : next;
    });
    return out;
  }

  function readSample() {
    try {
      var parsed = JSON.parse(sessionStorage.getItem(SAMPLE_KEY) || "null");
      if (isPlainObject(parsed) && parsed.id) return parsed;
    } catch (error) {}
    return SIGNER_SAMPLE ? readSharedSample() : null;
  }

  function writeSample(value) {
    try {
      sessionStorage.setItem(SAMPLE_KEY, JSON.stringify(value));
    } catch (error) {}
    shareSample(value);
    try {
      window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { case: value } }));
    } catch (error) {}
    return value;
  }

  function todayIso() {
    var now = new Date();
    return (
      now.getFullYear() +
      "-" +
      String(now.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(now.getDate()).padStart(2, "0")
    );
  }

  /** The sample payment, loaded once per tab from src/data/sx-onboarding.json. */
  function loadSample() {
    if (readSample() || !window.DataSource) return Promise.resolve(readSample());
    return window.DataSource.load("../../data/sx-onboarding.json").then(function (data) {
      if (!isPlainObject(data)) return null;
      var sample = deepMerge({}, data);
      delete sample._comment;
      sample.id = sample.id || "SAMPLE";
      sample.createdAt = new Date().toISOString();
      sample.payment = sample.payment || {};
      if (!sample.payment.dateInitiated) sample.payment.dateInitiated = todayIso();
      try {
        sessionStorage.setItem(SAMPLE_KEY, JSON.stringify(sample));
      } catch (error) {}
      shareSample(sample);
      return sample;
    });
  }

  // The signer's tab signed the shared copy → this tab's sample follows (same sample only).
  window.addEventListener("storage", function (event) {
    if (CASE_ID || event.key !== SHARED_SAMPLE_KEY) return;
    var mine = null;
    try {
      mine = JSON.parse(sessionStorage.getItem(SAMPLE_KEY) || "null");
    } catch (error) {}
    var shared = readSharedSample();
    if (!shared || !mine || mine.id !== shared.id || mine.createdAt !== shared.createdAt) return;
    try {
      sessionStorage.setItem(SAMPLE_KEY, JSON.stringify(shared));
    } catch (error) {}
    try {
      window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { case: shared } }));
    } catch (error) {}
  });

  /** Canada: the payer (cardholder) address is a Canadian one too, not the US sample. */
  function regionalize(c) {
    var R = window.SXRegion;
    if (c && c.payer && R && (R.region === "ca" || R.region === "uk") && R.config.payerAddress) c.payer = Object.assign({}, c.payer, { address: R.config.payerAddress });
    return c;
  }

  function currentCase() {
    if (!CASE_ID) return regionalize(readSample());
    var c = window.SXDemoCase ? window.SXDemoCase.get() : null;
    return regionalize(c && c.id === CASE_ID ? c : null);
  }

  /** Patch the active payment (demo case or sample); returns it, or null without one. */
  function update(patch) {
    if (CASE_ID) return window.SXDemoCase ? window.SXDemoCase.update(patch) : null;
    var current = readSample();
    if (!current) return null;
    var next = deepMerge(current, patch);
    next.id = current.id;
    return writeSample(next);
  }

  /** Links out of the flow. Sample: the general Supplier Portal, no case. */
  function urls(c) {
    if (CASE_ID && window.SXDemoCase) return window.SXDemoCase.urls(c);
    // Root-relative paths, as SXDemoCase.urls returns (callers prefix location.origin).
    var abs = function (relative) {
      try {
        return new URL(relative, window.location.href).pathname;
      } catch (error) {
        return relative;
      }
    };
    return {
      enrol: abs("index.html"),
      // The portal in the flow's region (TCDM-5296: one portal, ?region=us|uk; UK shows GBP).
      portal: abs("../dashboard/supplier-portal.html?business=abm-corp&region=" + ((window.SXRegion && window.SXRegion.region) || "us")),
      launcher: abs("../demo/stp-case.html"),
      // ?sample=1: the signer page reads the shared sample, not the stored demo case.
      sign: abs("sign-agreement.html") + "?sample=1",
    };
  }

  function randomCode(count, chars) {
    var out = "";
    while (out.length < count) out += chars.charAt(Math.floor(Math.random() * chars.length));
    return out;
  }

  /** Demo control "I've processed this card": case → SXDemoCase (portal row Paid, STP); sample → MID / TID only. */
  function markCardProcessed() {
    if (CASE_ID) return window.SXDemoCase ? window.SXDemoCase.markCardProcessed() : null;
    var current = readSample();
    if (!current) return null;
    var stp = current.stp || {};
    return update({
      enrol: { cardProcessed: true },
      stp: {
        mid: stp.mid || "1" + randomCode(14, "0123456789"),
        tid: stp.tid || randomCode(8, "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789"),
        processedAt: new Date().toISOString(),
      },
    });
  }

  if (!window.SDOnboardingContext) {
    window.SDOnboardingContext = {
      getState: function () {
        var c = currentCase();
        return Object.assign(
          c
            ? {
                senderName: c.payer.name,
                billNumber: c.payment.invoice,
                payableContext: {
                  senderName: c.payer.name,
                  amountFormatted: money(c.payment.amount, c.payment.currency),
                },
              }
            : {},
          getState(),
        );
      },
      saveState: saveState,
    };
  }

  // ---- Navigation ----------------------------------------------------------

  // SD hops used inside the shared scripts → this flow's pages.
  var ROUTES = { "paywall.html": "payment.html" };

  function route(href) {
    var file = String(href || "");
    if (ROUTES[file]) file = ROUTES[file];
    return withCase(file);
  }

  if (typeof window.OBGo === "function") {
    var sdGo = window.OBGo;
    window.OBGo = function (href) {
      sdGo(route(href));
    };
  }

  function go(href) {
    if (window.OBGo) window.OBGo(href);
    else window.location.href = route(href);
  }

  // ---- Formatting ----------------------------------------------------------

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (ch) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[ch];
    });
  }

  /** Canada (region setting, TCDM-5267): the TIN is the Business Number (fr: Numéro d'entreprise). */
  function idLabel() {
    var R = window.SXRegion;
    // Canada: Business Number (fr: Numéro d'entreprise); UK: Company Registration Number.
    return R && R.region !== "us" ? R.config.businessId.label : "Taxpayer Identification Number (TIN)";
  }
  function idShort() {
    var R = window.SXRegion;
    return R && R.region === "ca" ? "Business Number" : "TIN";
  }

  /** UK (FPS, with CoP) and Canada (EFT) ask for the bank details in their own step (TCDM-5266 / 5270). */
  function hasBankStep() {
    var R = window.SXRegion;
    return !!R && (R.region === "uk" || R.region === "ca");
  }

  function regionCurrency(currency) {
    var R = window.SXRegion;
    return R && R.region !== "us" ? R.config.currency : currency || "USD";
  }

  function regionLocale() {
    var R = window.SXRegion;
    return R && R.region === "uk" ? "en-GB" : R && R.region === "ca" ? "en-CA" : "en-US";
  }

  /**
   * Canada shows "$" like the US, so the amount carries the currency code: "$3,526.00 CAD"
   * (TCDM-5267). UK "£" and the US "$" are clear on their own.
   */
  function codeSuffix(currency) {
    var R = window.SXRegion;
    return R && R.region === "ca" ? regionCurrency(currency) : "";
  }

  function money(amount, currency) {
    var text;
    try {
      text = new Intl.NumberFormat(regionLocale(), {
        style: "currency",
        // Region setting (TCDM-5267): GBP for ?region=uk, CAD for ?region=ca, USD otherwise.
        currency: regionCurrency(currency),
      }).format(Number(amount) || 0);
    } catch (error) {
      text = "$" + (Number(amount) || 0).toFixed(2);
    }
    var code = codeSuffix(currency);
    return code ? text + " " + code : text;
  }

  /** 3526 → { integer: "$3,526", decimal: ".00", code: "" } (Canada: code "CAD") */
  function amountParts(amount, currency) {
    var code = codeSuffix(currency);
    var text = money(amount, currency);
    if (code) text = text.slice(0, text.length - code.length - 1);
    var m = text.match(/^(.*?)(\.\d{2})$/);
    return m ? { integer: m[1], decimal: m[2], code: code } : { integer: text, decimal: "", code: code };
  }

  function paintAmount(parts) {
    document.querySelector("[data-pay-integer]").textContent = parts.integer;
    document.querySelector("[data-pay-decimal]").textContent = parts.decimal;
    var cur = document.querySelector("[data-pay-currency]");
    if (cur) cur.textContent = parts.code ? " " + parts.code : "";
  }

  function contactName(c) {
    return [c.supplier.contactFirst, c.supplier.contactLast]
      .filter(Boolean)
      .join(" ");
  }

  /** "04/06/2026, 11:53:17 AM" as in the Figma acknowledgement cards. */
  function stamp(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleString("en-US", {
      month: "2-digit",
      day: "2-digit",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
    });
  }

  function longDate(iso) {
    var d = new Date(String(iso).length === 10 ? iso + "T00:00:00" : iso);
    if (isNaN(d.getTime())) return String(iso || "");
    return d.toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  }

  function isEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
  }

  // ---- UK Business Details (TCDM-5268, sx-uk-business.js) -----------------

  function isUkBusiness() {
    // UK and Canada (TCDM-5268 / 5270): regional business details, Edit and "This isn't my business".
    return !!(window.SXUkBusiness && window.SXUkBusiness.isActive());
  }

  /** UK: the supplier carries structured UK party data; seeded once from the UK sample. */
  function ensureUkSupplier(c) {
    var U = window.SXUkBusiness;
    // The seeded party is kept per region: a UK session must not leak its address/phone into Canada (or the US).
    var region = (window.SXRegion && window.SXRegion.region) || "us";
    var seeded = c.supplier.ukRegion || "uk";
    if (c.supplier.uk && seeded === region) return c;
    var uk = {
      line1: U.SAMPLE.line1,
      line2: U.SAMPLE.line2,
      line3: U.SAMPLE.line3,
      city: U.SAMPLE.city,
      state: U.SAMPLE.state,
      postcode: U.SAMPLE.postcode,
      regNumber: U.SAMPLE.regNumber,
    };
    return (
      update({
        supplier: {
          uk: uk,
          ukRegion: region,
          address: U.addressText(uk),
          phone: U.phone.display(U.SAMPLE.phone),
          phoneE164: U.phone.e164(U.SAMPLE.phone),
        },
      }) || c
    );
  }

  /** US: the supplier address is free text ("Street\nSuite\nCity, State ZIP\nUnited States"); split it for the dialog. */
  function usParts(c) {
    var U = window.SXUkBusiness;
    var lines = String(c.supplier.address || "").split("\n").filter(Boolean);
    if (/^united states$/i.test(lines[lines.length - 1] || "")) lines.pop();
    var m = /^(.*?),\s*(.+?)\s+(\d{5}(?:-\d{4})?)$/.exec(lines.pop() || "") || [];
    var code = "";
    Object.keys(U.US_STATES).forEach(function (k) {
      if (U.US_STATES[k] === m[2] || k === m[2]) code = k;
    });
    return { line1: lines[0] || "", line2: lines.slice(1).join(", "), line3: "", city: m[1] || "", state: code, postcode: m[3] || "" };
  }

  // ---- Shared bits of markup -----------------------------------------------

  /** Description list row (components skill). */
  function row(label, valueHtml, extra) {
    return (
      '<div class="grid grid-cols-2 gap-4 self-stretch">' +
      '<span class="text-sm font-medium text-gray-900 dark:text-white">' +
      esc(label) +
      "</span>" +
      '<span class="min-w-0 text-sm font-normal break-words text-gray-700 dark:text-gray-300' +
      (extra ? " " + extra : "") +
      '">' +
      valueHtml +
      "</span>" +
      "</div>"
    );
  }

  /** OBField text input with label, error icon and error line. */
  function textField(id, label, value, opts) {
    var F = window.OBField;
    opts = opts || {};
    return (
      '<div class="flex w-full flex-col gap-1" data-sx-field="' +
      id +
      '">' +
      '<label for="' +
      id +
      '" class="' +
      F.LABEL +
      '">' +
      esc(label) +
      "</label>" +
      '<div class="relative">' +
      (opts.multiline
        ? '<textarea id="' +
          id +
          '" rows="' +
          (opts.rows || 4) +
          '" aria-invalid="false" aria-describedby="' +
          id +
          '-error"' +
          (opts.maxLength ? ' maxlength="' + opts.maxLength + '"' : "") +
          ' class="' +
          F.TEXTAREA +
          ' resize-y">' +
          esc(value) +
          "</textarea>"
        : '<input id="' +
          id +
          '" type="' +
          (opts.type || "text") +
          '" value="' +
          esc(value) +
          '" autocomplete="' +
          (opts.autocomplete || "off") +
          '" aria-invalid="false" aria-describedby="' +
          id +
          '-error"' +
          (opts.disabled ? " disabled" : "") +
          (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : "") +
          ' class="' +
          F.INPUT +
          (opts.inputClass ? " " + opts.inputClass : "") +
          '">' +
          F.errorIcon()) +
      (opts.after || "") +
      "</div>" +
      (opts.helper
        ? '<p class="' + F.HELPER + '">' + esc(opts.helper) + "</p>"
        : "") +
      '<p id="' +
      id +
      '-error" class="hidden ' +
      F.ERROR_TEXT +
      '"></p>' +
      "</div>"
    );
  }

  function fieldError(input, message) {
    var helper = document.getElementById(input.id + "-error");
    window.OBField.setError(input, !!message, helper, message || "");
  }

  var SPINNER =
    '<svg class="size-4 animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
    '<circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>' +
    '<path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4Z"></path></svg>';

  /** Button loading state: disabled, spinner + label; returns a restore fn. */
  function setLoading(button, label) {
    var html = button.innerHTML;
    var wasDisabled = button.disabled;
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    button.innerHTML = SPINNER + "<span>" + esc(label) + "</span>";
    return function restore() {
      button.innerHTML = html;
      button.disabled = wasDisabled;
      button.removeAttribute("aria-busy");
    };
  }

  // ---- Missing case notice -------------------------------------------------

  function renderNotice() {
    var launcher = window.SXDemoCase
      ? window.SXDemoCase.urls().launcher
      : "../demo/stp-case.html";
    var content = document.querySelector("[data-ob-content]");
    if (!content) return;
    content.innerHTML =
      '<div class="flex flex-col gap-6 px-4 pt-10 pb-10 lg:px-14 lg:pt-14">' +
      '<div role="status" class="flex w-full max-w-md flex-col gap-3 rounded-lg border border-default bg-tertiary p-4">' +
      '<p class="type-title-small text-default">' +
      (CASE_ID ? "No demo case found" : "Payment not available") +
      "</p>" +
      '<p class="type-description text-tertiary">' +
      (CASE_ID
        ? "The case " + esc(CASE_ID) + " is not in this browser anymore. Create one in the case launcher and start the enrolment from there."
        : "The sample payment could not be loaded. Reload the page, or start a demo case in the case launcher.") +
      "</p>" +
      '<a href="' +
      esc(launcher) +
      '" class="inline-flex w-fit items-center gap-1.5 rounded-sm text-sm font-semibold text-blue-600 dark:text-blue-400 transition-colors hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:hover:text-blue-300">' +
      "Open the case launcher" +
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path fill-rule="evenodd" d="M3 10a.75.75 0 0 1 .75-.75h10.19L10.22 5.53a.75.75 0 1 1 1.06-1.06l5 5a.75.75 0 0 1 0 1.06l-5 5a.75.75 0 1 1-1.06-1.06l3.72-3.72H3.75A.75.75 0 0 1 3 10Z" clip-rule="evenodd" /></svg>' +
      "</a>" +
      "</div>" +
      "</div>";
  }

  // ---- Page registry -------------------------------------------------------

  var pages = {};

  function page(name, init) {
    pages[name] = init;
  }

  function keepCaseOnLinks() {
    if (!CASE_ID) return;
    var links = document.querySelectorAll("a[href]");
    for (var i = 0; i < links.length; i += 1) {
      var href = links[i].getAttribute("href");
      if (/^[\w-]+\.html(#.*)?$/.test(href))
        links[i].setAttribute("href", withCase(href));
    }
  }

  /** Bank / check skip Automatic Card Processing: links to it point at the step around it. */
  function skipCardProcessingLinks() {
    if (!skipsCardProcessing()) return;
    var back = document.querySelectorAll('a[href="card-processing.html"]');
    var step = hasBankStep() ? (paymentMethod() === "bank-account" ? "bank-account.html" : paymentMethod() === "check" ? "request-check.html" : paymentMethod() === "virtual-card" ? "virtual-card.html" : "") : "";
    for (var i = 0; i < back.length; i += 1) back[i].setAttribute("href", step || "payment.html");
  }

  /**
   * Demo case: below lg the "Demo case / New demo" bar (sx-demo-case.js, fixed
   * bottom-right) covered the footer links of the taller steps; there it joins
   * the page flow under the footer instead (it is already the body's last child).
   */
  function clearDemoBar() {
    var bar = document.getElementById("sx-demo-bar");
    if (!bar) return;
    ["max-lg:static", "max-lg:mx-auto", "max-lg:mb-4", "max-lg:w-fit"].forEach(function (cls) {
      bar.classList.add(cls);
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    clearDemoBar();
    skipCardProcessingLinks();
    keepCaseOnLinks();
    var step = document.body.getAttribute("data-sx-step");
    var source = !CASE_ID
      ? loadSample()
      : window.SXDemoCase
        ? window.SXDemoCase.ready()
        : Promise.resolve();
    var ready = source
      .then(function () {
        var c = currentCase();
        if (!c) {
          renderNotice();
          return;
        }
        if (pages[step]) return pages[step](c);
      })
      .catch(function (error) {
        console.error("[sx-onboarding]", error);
      });
    if (window.OnboardingTransitions && window.OnboardingTransitions.waitFor)
      window.OnboardingTransitions.waitFor(ready);
  });

  // =========================================================================
  // Steps
  // =========================================================================

  // ---- Declined (sidebar / mobile menu → OBDecline) --------------------------

  page("declined", function (c) {
    var declined = window.SDOnboardingContext.getState().declined || {};
    if (declined.reason && !(c.enrol && c.enrol.declined))
      update({ enrol: { declined: declined } });
    document.querySelector("[data-sx-declined-reason]").textContent = declined.reason || "—";
    document.querySelector("[data-sx-declined-note]").textContent = declined.note || "";
  });

  // ---- Thank you for the update! (UK "This isn't my business", Figma 26820:50737) ----

  page("business-updated", function (c) {
    var set = function (sel, text) {
      var nodes = document.querySelectorAll(sel);
      for (var i = 0; i < nodes.length; i += 1) nodes[i].textContent = text;
    };
    set("[data-sx-payer]", c.payer.name);
    // TODO(confirm): the case has no buyer email or transaction id; sample values.
    set("[data-sx-buyer-email]", c.payer.email || "accounts.payable@horizoninc.com");
    set("[data-sx-transaction]", c.id || c.payment.invoice);
  });

  // ---- Welcome -------------------------------------------------------------

  page("welcome", function (c) {
    var set = function (sel, text) {
      var nodes = document.querySelectorAll(sel);
      for (var i = 0; i < nodes.length; i += 1) nodes[i].textContent = text;
    };
    set("[data-sx-supplier]", c.supplier.name);
    set("[data-sx-amount]", money(c.payment.amount, c.payment.currency));
    set("[data-sx-payer]", c.payer.name);
    var learn = document.querySelector("[data-sx-learn]");
    if (learn)
      learn.addEventListener("click", function () {
        var M = window.OBModal;
        // Same modal as the US Preboarding welcome (sx-preboarding.js): copy, title, spacing.
        var payer = esc(c.payer.name);
        var strong = function (text) {
          return '<span class="font-semibold text-gray-900 dark:text-white">' + esc(text) + "</span>";
        };
        M.open(
          '<div class="flex flex-col gap-4 px-6 pb-6">' +
            '<img src="../../assets/onboarding/icon-info-circle-blue.svg" alt="" width="24" height="24" class="size-6">' +
            '<h2 id="sx-learn-title" class="type-title-modal text-default">' +
            payer +
            " is enhancing the way they will be paying you</h2>" +
            '<div class="flex flex-col gap-3 text-sm text-gray-500 dark:text-gray-400">' +
            "<p>" +
            strong(c.payer.name) +
            " has partnered with Transcard to transition to digital payment interactions and remove the legacy paper-based process.</p>" +
            "<p>With the new solution, the speed of sending payments and documentation is greatly enhanced with improved tracking, reporting, and reconciliation.</p>" +
            "<p>For more details on the changes we are making, you can contact " +
            strong(c.payer.name) +
            " by emailing " +
            strong(c.payer.email || "ap@horizon-inc.com") +
            " or calling " +
            strong(c.payer.phone || "+1 (555) 010-2000") +
            ", your reference code is " +
            strong(c.id || "PB-58210") +
            ".</p>" +
            "</div></div>",
          "sx-learn-title",
        );
      });
  });

  // ---- 1. Confirm Identity -------------------------------------------------

  page("confirm-identity", function (c) {
    var card = document.querySelector("[data-sx-identity]");
    var next = document.querySelector("[data-sx-next]");
    var saved = getState().identity || {};
    var tinDigits = String(c.supplier.tin || "").replace(/\D/g, "");
    card.innerHTML =
      textField("sx-invoice", "Invoice Number", saved.invoice || c.payment.invoice, {
        placeholder: "e.g. INV-1001",
      }) +
      textField("sx-vendor", "Your Vendor ID", saved.vendorId || tinDigits.slice(-4), {
        placeholder: "e.g. 0000",
      });
    var invoice = document.getElementById("sx-invoice");
    var vendor = document.getElementById("sx-vendor");
    var touched = {};

    function message(input) {
      var v = input.value.trim();
      if (input === invoice) {
        if (!v) return "Invoice Number is required";
        if (v.toLowerCase() !== String(c.payment.invoice).toLowerCase())
          return "This invoice number doesn’t match the payment (" + c.payment.invoice + ").";
        return "";
      }
      if (!v) return "Your Vendor ID is required";
      if (v.length < 4) return "Enter at least 4 characters";
      return "";
    }

    function sync() {
      [invoice, vendor].forEach(function (input) {
        if (touched[input.id]) fieldError(input, message(input));
      });
      next.disabled = !invoice.value.trim() || !vendor.value.trim();
    }

    [invoice, vendor].forEach(function (input) {
      input.addEventListener("input", sync);
      input.addEventListener("blur", function () {
        touched[input.id] = true;
        sync();
      });
    });

    document.querySelector("[data-sx-form]").addEventListener("submit", function (event) {
      event.preventDefault();
      touched[invoice.id] = touched[vendor.id] = true;
      sync();
      var bad = [invoice, vendor].filter(function (i) {
        return message(i);
      })[0];
      if (bad) {
        bad.focus();
        return;
      }
      saveState({
        identity: { invoice: invoice.value.trim(), vendorId: vendor.value.trim() },
      });
      go("confirm-business-details.html");
    });
    sync();
  });

  // ---- 2. Confirm Business Details -----------------------------------------

  page("confirm-business-details", function (c) {
    var body = document.querySelector("[data-sx-business]");
    var editBtn = document.querySelector("[data-sx-business-edit]");
    var next = document.querySelector("[data-sx-next]");
    var nameEls = document.querySelectorAll("[data-sx-supplier]");
    var revealed = false;

    function paintName() {
      for (var i = 0; i < nameEls.length; i += 1)
        nameEls[i].textContent = c.supplier.name;
    }

    function tinHtml() {
      var digits = String(c.supplier.tin || "").replace(/\D/g, "");
      var text = revealed ? c.supplier.tin : "•••••" + digits.slice(-4);
      return (
        '<span class="inline-flex items-center gap-1.5">' +
        "<span>" +
        esc(text) +
        "</span>" +
        '<button type="button" data-sx-tin-toggle aria-pressed="' +
        revealed +
        '" class="inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-gray-400 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-white/15 hover:text-gray-600 dark:hover:text-white active:bg-gray-300 dark:active:bg-white/20 focus-visible:outline-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">' +
        '<span class="sr-only">' +
        (revealed ? "Hide" : "Show") +
        " " + idShort() + "</span>" +
        (revealed
          ? '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path fill-rule="evenodd" d="M3.28 2.22a.75.75 0 0 0-1.06 1.06l14.5 14.5a.75.75 0 1 0 1.06-1.06l-1.745-1.745a10.029 10.029 0 0 0 3.3-4.38 1.651 1.651 0 0 0 0-1.185A10.004 10.004 0 0 0 9.999 3a9.956 9.956 0 0 0-4.744 1.194L3.28 2.22ZM7.752 6.69l1.092 1.092a2.5 2.5 0 0 1 3.374 3.373l1.091 1.092a4 4 0 0 0-5.557-5.557Z" clip-rule="evenodd" /><path d="m10.748 13.93 2.523 2.523a9.987 9.987 0 0 1-3.27.547c-4.258 0-7.894-2.66-9.337-6.41a1.651 1.651 0 0 1 0-1.186A10.007 10.007 0 0 1 2.839 6.02L6.07 9.252a4 4 0 0 0 4.678 4.678Z" /></svg>'
          : '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path d="M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" /><path fill-rule="evenodd" d="M.664 10.59a1.651 1.651 0 0 1 0-1.186A10.004 10.004 0 0 1 10 3c4.257 0 7.893 2.66 9.336 6.41.147.381.146.804 0 1.186A10.004 10.004 0 0 1 10 17c-4.257 0-7.893-2.66-9.336-6.41ZM14 10a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" clip-rule="evenodd" /></svg>') +
        "</button></span>"
      );
    }

    function renderView() {
      editBtn.hidden = false;
      next.disabled = false;
      body.innerHTML =
        row("Business Legal Name", '<span data-ob-skeleton>' + esc(c.supplier.name) + "</span>") +
        row("Business Address", '<span data-ob-skeleton>' + esc(c.supplier.address) + "</span>", "whitespace-pre-line") +
        (isUkBusiness()
          ? row(idLabel(), '<span data-ob-skeleton>' + esc(c.supplier.uk.regNumber) + "</span>")
          : row(idLabel(), tinHtml())) +
        row("Primary Contact Name", '<span data-ob-skeleton>' + esc(contactName(c)) + "</span>") +
        row("Primary Contact Email Address", '<span data-ob-skeleton>' + esc(c.supplier.email) + "</span>") +
        row("Primary Contact Phone Number", '<span data-ob-skeleton>' + esc(c.supplier.phone) + "</span>");
      paintName();
    }

    function renderEdit() {
      var M = window.OBModal;
      editBtn.hidden = true;
      next.disabled = true;
      body.innerHTML =
        '<div class="flex w-full flex-col gap-4">' +
        textField("sx-biz-name", "Business Legal Name", c.supplier.name, { autocomplete: "organization" }) +
        textField("sx-biz-address", "Business Address", c.supplier.address, { multiline: true, rows: 4 }) +
        '<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">' +
        textField("sx-biz-first", "Contact First Name", c.supplier.contactFirst, { autocomplete: "given-name" }) +
        textField("sx-biz-last", "Contact Last Name", c.supplier.contactLast, { autocomplete: "family-name" }) +
        "</div>" +
        textField("sx-biz-email", "Contact Email Address", c.supplier.email, { type: "email", autocomplete: "email" }) +
        textField("sx-biz-phone", "Contact Phone Number", c.supplier.phone, { type: "tel", autocomplete: "tel" }) +
        '<div class="flex justify-end gap-2">' +
        '<button type="button" data-sx-biz-cancel class="' + M.SECONDARY_BUTTON_MD + '">Cancel</button>' +
        '<button type="button" data-sx-biz-save class="' + M.PRIMARY_BUTTON_MD + '">Save</button>' +
        "</div>" +
        "</div>";
      var inputs = {
        name: document.getElementById("sx-biz-name"),
        address: document.getElementById("sx-biz-address"),
        contactFirst: document.getElementById("sx-biz-first"),
        contactLast: document.getElementById("sx-biz-last"),
        email: document.getElementById("sx-biz-email"),
        phone: document.getElementById("sx-biz-phone"),
      };
      var labels = {
        name: "Business Legal Name",
        address: "Business Address",
        contactFirst: "Contact First Name",
        contactLast: "Contact Last Name",
        email: "Contact Email Address",
        phone: "Contact Phone Number",
      };
      function check(key) {
        var v = inputs[key].value.trim();
        var msg = !v ? labels[key] + " is required" : key === "email" && !isEmail(v) ? "Enter a valid email address" : "";
        fieldError(inputs[key], msg);
        return !msg;
      }
      Object.keys(inputs).forEach(function (key) {
        inputs[key].addEventListener("blur", function () {
          check(key);
        });
        inputs[key].addEventListener("input", function () {
          if (inputs[key].getAttribute("aria-invalid") === "true") check(key);
        });
      });
      body.querySelector("[data-sx-biz-cancel]").addEventListener("click", function () {
        renderView();
        editBtn.focus();
      });
      body.querySelector("[data-sx-biz-save]").addEventListener("click", function () {
        var bad = Object.keys(inputs).filter(function (key) {
          return !check(key);
        });
        if (bad.length) {
          inputs[bad[0]].focus();
          return;
        }
        var patch = {};
        Object.keys(inputs).forEach(function (key) {
          patch[key] = inputs[key].value.trim();
        });
        c = update({ supplier: patch }) || c;
        renderView();
        editBtn.focus();
      });
      inputs.name.focus();
    }

    body.addEventListener("click", function (event) {
      if (!event.target.closest("[data-sx-tin-toggle]")) return;
      revealed = !revealed;
      renderView();
      body.querySelector("[data-sx-tin-toggle]").focus();
    });
    // UK: Edit -> "Update Your Information" (saved in place). "This isn't my business" -> confirm -> the same dialog -> Thank you page.
    // flow: "This isn't my business" (Figma 26820:50344): after Confirm the payment is cancelled
    // and the supplier lands on "Thank you for the update!" (business-updated.html).
    function openUkUpdate(flow) {
      var U = window.SXUkBusiness;
      var us = U.isUs();
      var uk = us ? usParts(c) : c.supplier.uk;
      U.openUpdate({
        data: {
          name: c.supplier.name,
          line1: uk.line1,
          line2: uk.line2,
          line3: uk.line3,
          city: uk.city,
          state: uk.state,
          postcode: uk.postcode,
          contactFirst: c.supplier.contactFirst,
          contactLast: c.supplier.contactLast,
          email: c.supplier.email,
          phone: c.supplier.phoneE164 || c.supplier.phone,
        },
        buyerName: c.payer.name,
        onSave: function (data) {
          var next = { line1: data.line1, line2: data.line2, line3: data.line3, city: data.city, state: data.state, postcode: data.postcode, regNumber: uk.regNumber };
          c =
            update({
              supplier: {
                name: data.name,
                uk: us ? undefined : next,
                address: U.addressText(next),
                contactFirst: data.contactFirst,
                contactLast: data.contactLast,
                email: data.email,
                phone: U.phone.display(data.phone),
                phoneE164: data.phoneE164,
              },
            }) || c;
          if (flow) {
            // TODO(confirm): cancelling the payment is only recorded here (no API in the prototype).
            update({ enrol: { businessUpdated: { at: new Date().toISOString() } } });
            go("business-updated.html");
            return;
          }
          renderView();
          editBtn.focus();
        },
      });
    }
    if (window.SXUkBusiness) {
      if (isUkBusiness()) c = ensureUkSupplier(c);
      // Edit (top right of the gray box) opens "Update Your Information"; Confirm saves in place. Every region
      // (US: State / ZIP Code, the address text is split for the dialog and saved back as text).
      editBtn.parentNode.classList.remove("hidden");
      editBtn.addEventListener("click", function () {
        openUkUpdate(false);
      });
      // "This isn't my business": confirm, then the update dialog (replaces Contact Us; every region, the US with State / ZIP Code).
      var notMine = document.querySelector("[data-sx-not-mine]");
      if (notMine) {
        notMine.removeAttribute("data-ob-contact");
        notMine.addEventListener("click", function () {
          window.SXUkBusiness.openNotMine({
            buyerName: c.payer.name,
            onUpdate: function () {
              openUkUpdate(true);
            },
          });
        });
      }
    } else editBtn.addEventListener("click", renderEdit);
    next.addEventListener("click", function () {
      if (!next.disabled) go("review-documents.html");
    });
    renderView();
  });

  // ---- 5. Confirm Payment --------------------------------------------------

  page("payment", function (c) {
    var M = window.OBModal;
    paintAmount(amountParts(c.payment.amount, c.payment.currency));
    document.querySelector("[data-pay-sender]").textContent = c.payer.name;

    function info(icon, title, html) {
      M.open(
        '<div class="flex flex-col items-center gap-6 px-6 pb-6">' +
          '<div class="flex w-full flex-col items-center gap-4">' +
          M.illustration(icon, "bg-blue-50 dark:bg-blue-500/10") +
          '<div class="flex w-full flex-col items-center gap-2 text-center">' +
          '<h2 id="pay-dialog-title" class="text-lg leading-6 font-medium text-gray-900 dark:text-white">' +
          esc(title) +
          "</h2>" +
          html +
          "</div></div></div>",
        "pay-dialog-title",
        {
          footer:
            '<div class="flex flex-col px-6 pb-6"><button type="button" data-ob-modal-close class="' +
            M.PRIMARY_BUTTON +
            '">OK</button></div>',
        },
      );
    }

    document.querySelector('[data-pay-chip="message"]').addEventListener("click", function () {
      info(
        "icon-chat-alt-lined.svg",
        "A note from " + c.payer.name,
        '<p class="text-sm leading-5 text-gray-500 dark:text-gray-400">Payment for invoice ' +
          esc(c.payment.invoice) +
          ". Thank you for your business.</p>",
      );
    });
    document.querySelector('[data-pay-chip="expiration"]').addEventListener("click", function () {
      var initiated = new Date(c.payment.dateInitiated + "T00:00:00");
      if (isNaN(initiated.getTime())) initiated = new Date();
      initiated.setDate(initiated.getDate() + 90);
      info(
        "icon-calendar-lined.svg",
        "Expiration",
        '<p class="text-sm leading-5 text-gray-500 dark:text-gray-400">This card payment can be processed until the date below. After that the card is closed.</p>' +
          '<p class="text-sm leading-5 font-medium text-gray-900 dark:text-white">Expiration Date: ' +
          esc(longDate(initiated.toISOString())) +
          "</p>",
      );
    });
    // Payment method radio group (Figma list 37236:77372): choose a row first, then the
    // Next button appears (same as Preboarding Payment Preference). Next saves the method
    // and moves on.
    // UK (?region=uk): Send to Bank Account asks for the bank details first, with the CoP check (TCDM-5266).
    var NEXT = {
      card: "card-processing.html",
      "bank-account": hasBankStep() ? "bank-account.html" : "create-account.html",
      // UK / Canada: Request a Cheque (billing address) first (TCDM-5271).
      check: hasBankStep() ? "request-check.html" : "create-account.html",
      // Canada (TCDM-5283 / 5284): Instant Virtual Card, the Account Information page.
      "virtual-card": "virtual-card.html",
    };
    // Paid Benefits: ACH Plus is a bank payment with full portal access (fee netted), same next step as the bank.
    NEXT["ach-plus"] = NEXT["bank-account"];
    var PB = window.SXPaidBenefits && window.SXPaidBenefits.on() ? window.SXPaidBenefits : null;
    var group = document.querySelector("[data-sx-methods]");
    var offered = methodsOffered();
    ["card", "bank-account", "ach-plus", "check", "virtual-card"].forEach(function (v) {
      var r = group.querySelector('input[value="' + v + '"]');
      if (r && r.closest("label")) r.closest("label").hidden = offered.indexOf(v) === -1;
    });
    var radios = group.querySelectorAll('input[name="sx-payment-method"]');
    var nextBtn = document.querySelector("[data-sx-next]");
    var saved = paymentMethod();
    for (var i = 0; i < radios.length; i += 1) radios[i].checked = radios[i].value === saved;
    function sync() {
      nextBtn.hidden = !group.querySelector('input[name="sx-payment-method"]:checked');
    }
    group.addEventListener("change", sync);
    var leaving = false;
    nextBtn.addEventListener("click", function () {
      var picked = group.querySelector('input[name="sx-payment-method"]:checked');
      if (leaving || !picked || !NEXT[picked.value]) return;
      leaving = true;
      saveState({ paymentMethod: picked.value });
      go(NEXT[picked.value]);
    });
    // US (card is the only method): selecting it goes straight to the next step, no Next button.
    if ((!window.SXRegion || window.SXRegion.region === "us") && !PB) {
      nextBtn.style.display = "none";
      for (var j = 0; j < radios.length; j += 1) {
        radios[j].checked = false;
        radios[j].addEventListener("click", function (e) {
          if (leaving || !NEXT[e.target.value]) return;
          leaving = true;
          saveState({ paymentMethod: e.target.value });
          go(NEXT[e.target.value]);
        });
      }
    }
    // Paid Benefits: fee next to each method, "Full portal access" tags and the fee explainer (TCDM-5310 / 5311).
    if (PB) PB.decorateMethods(group, { amount: c.payment.amount, currency: c.payment.currency, payer: c.payer.name });
    sync();
  });

  // ---- 7. Create SMART Exchange --------------------------------------------

  var RULES = {
    length: function (v) {
      return v.length >= 8;
    },
    upper: function (v) {
      return /[A-Z]/.test(v);
    },
    lower: function (v) {
      return /[a-z]/.test(v);
    },
    number: function (v) {
      return /[0-9]/.test(v);
    },
    special: function (v) {
      return /[^A-Za-z0-9]/.test(v);
    },
    sequence: function (v) {
      return !hasRun(v, 4);
    },
  };

  /** True when `value` holds a step-by-one run (1234, dcba) of `len` (create-account.js). */
  function hasRun(value, len) {
    var run = 1;
    var direction = 0;
    for (var i = 1; i < value.length; i += 1) {
      var delta = value.charCodeAt(i) - value.charCodeAt(i - 1);
      if (delta === 1 || delta === -1) {
        if (delta === direction) run += 1;
        else {
          direction = delta;
          run = 2;
        }
        if (run >= len) return true;
      } else {
        direction = 0;
        run = 1;
      }
    }
    return false;
  }

  var EYE =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5" data-eye-open><path d="M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" /><path fill-rule="evenodd" d="M.664 10.59a1.651 1.651 0 0 1 0-1.186A10.004 10.004 0 0 1 10 3c4.257 0 7.893 2.66 9.336 6.41.147.381.146.804 0 1.186A10.004 10.004 0 0 1 10 17c-4.257 0-7.893-2.66-9.336-6.41ZM14 10a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" clip-rule="evenodd" /></svg>';

  function eyeButton(id) {
    return (
      '<button type="button" data-sx-eye="' +
      id +
      '" aria-pressed="false" class="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-white/10 hover:text-gray-600 focus-visible:outline-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">' +
      '<span class="sr-only">Show password</span>' +
      EYE +
      "</button>"
    );
  }

  // ---- Bank account (UK only, TCDM-5266) -------------------------------------

  page("bank-account", function (c) {
    // Canada (EFT): Company Name, Transit, Institution, Account Number; no CoP.
    if (window.SXCaBank && window.SXCaBank.isCa()) {
      saveState({ paymentMethod: "bank-account" });
      window.SXCaBank.mount({
        fieldsEl: document.querySelector("[data-sx-bank]"),
        nextBtn: document.querySelector("[data-sx-next]"),
        saved: getState().bank || {},
        defaultHolder: c.supplier.name,
        withDefault: true,
        deferCop: true, // CoP runs on Almost Done
        paymentHref: withCase("payment.html"),
        onVerified: function (bank) {
          saveState({ bank: bank });
          go("create-account.html");
        },
      });
      return;
    }
    if (!window.SXUkBank || !window.SXUkBank.isUk()) {
      go("create-account.html");
      return;
    }
    saveState({ paymentMethod: "bank-account" });
    window.SXUkBank.mount({
      fieldsEl: document.querySelector("[data-sx-bank]"),
      nextBtn: document.querySelector("[data-sx-next]"),
      saved: getState().bank || {},
      defaultHolder: c.supplier.name,
      withDefault: true,
      deferCop: true, // CoP runs on Almost Done
      paymentHref: withCase("payment.html"),
      onVerified: function (bank) {
        saveState({ bank: bank });
        go("create-account.html");
      },
    });
  });

  // ---- Instant Virtual Card (Canada; TCDM-5283 / 5284) ----------------------------

  page("virtual-card", function (c) {
    var V = window.SXCaVCard;
    if (!V || !V.isCa()) {
      go("create-account.html");
      return;
    }
    saveState({ paymentMethod: "virtual-card" });
    c = ensureUkSupplier(c);
    // Open Account Information fields, as the SMART Disburse step; prefilled from Business Details.
    var saved = getState().vcard || {};
    var next = document.querySelector("[data-sx-next]");
    var form = window.SXCaVCard.mountForm(
      document.querySelector("[data-sx-vcard]"),
      {
        name: saved.name || c.supplier.name,
        address: saved.address || c.supplier.uk || {},
        email: saved.email || c.supplier.email,
        phone: saved.phone || window.SXUkBusiness.phone.mask(c.supplier.phoneE164 || c.supplier.phone),
      },
      next
    );
    V.mountPage({ amount: money(c.payment.amount, c.payment.currency), onBank: function () { go("bank-account.html"); } });
    next.addEventListener("click", function () {
      if (next.disabled) return;
      saveState({ vcard: form.read() });
      go("create-account.html");
    });
  });

  // ---- Request a Cheque (UK, Canada; TCDM-5271) -----------------------------------

  page("request-check", function (c) {
    var U = window.SXUkBusiness;
    if (!U || !U.isActive()) {
      go("create-account.html");
      return;
    }
    saveState({ paymentMethod: "check" });
    if (isUkBusiness()) c = ensureUkSupplier(c);
    var saved = getState().check || {};
    var next = document.querySelector("[data-sx-next]");
    document.querySelector("[data-sx-check-business]").innerHTML = row("Business Address", esc(c.supplier.address), "whitespace-pre-line");
    var box = document.querySelector("[data-sx-check]");
    box.innerHTML =
      '<h2 class="type-title-small text-default">Billing Address</h2>' +
      '<app-checkbox data-sx-same label="Billing Address is the same as Business Address"' + (saved.sameAsBusiness ? " checked" : "") + "></app-checkbox>" +
      '<div data-sx-billing class="flex flex-col gap-4"' + (saved.sameAsBusiness ? " hidden" : "") + ">" +
      U.addressFields("sxrc", saved.address || {}) +
      "</div>";
    U.wire("sxrc");
    var same = box.querySelector("input[data-sx-same]");
    var fields = box.querySelector("[data-sx-billing]");
    function sync() {
      var ok = (same && same.checked) || !Object.keys(U.errors(U.read("sxrc"))).length;
      next.disabled = !ok;
    }
    if (same)
      same.addEventListener("change", function () {
        fields.hidden = same.checked;
        sync();
      });
    fields.addEventListener("input", sync);
    fields.addEventListener("change", sync);
    next.addEventListener("click", function () {
      if (next.disabled) return;
      var onSame = !!(same && same.checked);
      if (!onSame) {
        var errs = U.errors(U.read("sxrc"));
        U.paint("sxrc", errs);
        if (Object.keys(errs).length) return;
      }
      saveState({ paymentMethod: "check", check: { sameAsBusiness: onSame, address: onSame ? null : U.read("sxrc") } });
      go("create-account.html");
    });
    sync();
  });

  page("create-account", function (c) {
    var customer = document.querySelector("[data-sx-payer]");
    if (customer) customer.textContent = c.payer.name;
    var account = (c.enrol && c.enrol.account) || {};
    var form = document.querySelector("[data-sx-account]");
    var next = document.querySelector("[data-sx-next]");
    form.innerHTML =
      '<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">' +
      textField("sx-first", "First Name", account.firstName || c.supplier.contactFirst, { autocomplete: "given-name" }) +
      textField("sx-last", "Last Name", account.lastName || c.supplier.contactLast, { autocomplete: "family-name" }) +
      "</div>" +
      textField("sx-email", "Email", c.supplier.email, {
        type: "email",
        disabled: true,
        inputClass: "pr-10",
        helper: "Your username. It’s the contact email on file.",
        after:
          '<svg viewBox="0 0 20 20" fill="currentColor" aria-label="Verified" role="img" class="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-green-600"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg>',
      }) +
      textField("sx-password", "Create Password", "", {
        type: "password",
        autocomplete: "new-password",
        inputClass: "pr-10 aria-invalid:pr-10",
        after: eyeButton("sx-password"),
      }) +
      textField("sx-confirm", "Confirm Password", "", {
        type: "password",
        autocomplete: "new-password",
        inputClass: "pr-10 aria-invalid:pr-10",
        after: eyeButton("sx-confirm"),
      }) +
      document.getElementById("sx-rules-template").innerHTML;

    // The eye button sits where the error icon would; keep only the eye.
    ["sx-password", "sx-confirm"].forEach(function (id) {
      var icon = document.getElementById(id).parentElement.querySelector("[data-ob-field-icon]");
      if (icon) icon.remove();
    });

    var first = document.getElementById("sx-first");
    var last = document.getElementById("sx-last");
    var password = document.getElementById("sx-password");
    var confirm = document.getElementById("sx-confirm");
    var rules = form.querySelector("[data-sx-rules]");
    var touched = {};

    function paintRules(value) {
      var all = true;
      Object.keys(RULES).forEach(function (key) {
        var li = rules.querySelector('[data-rule="' + key + '"]');
        var ok = RULES[key](value);
        if (!ok) all = false;
        var icon = li.querySelector("[data-rule-icon]");
        icon.classList.toggle("text-green-600", ok);
        icon.classList.toggle("text-gray-400", !ok);
        icon.classList.toggle("dark:text-gray-500", !ok);
        li.classList.toggle("text-gray-900", ok);
        li.classList.toggle("dark:text-white", ok);
        li.classList.toggle("text-gray-700", !ok);
        li.classList.toggle("dark:text-gray-300", !ok);
      });
      return all;
    }

    function sync() {
      var rulesOk = paintRules(password.value);
      if (touched.first) fieldError(first, first.value.trim() ? "" : "First Name is required");
      if (touched.last) fieldError(last, last.value.trim() ? "" : "Last Name is required");
      if (touched.password)
        fieldError(password, !password.value ? "Create a password" : rulesOk ? "" : "The password doesn’t meet every rule below");
      if (touched.confirm)
        fieldError(confirm, !confirm.value ? "Confirm your password" : confirm.value === password.value ? "" : "Passwords don’t match");
      next.disabled = !(first.value.trim() && last.value.trim() && rulesOk && confirm.value && confirm.value === password.value);
    }

    [["first", first], ["last", last], ["password", password], ["confirm", confirm]].forEach(function (pair) {
      pair[1].addEventListener("input", sync);
      pair[1].addEventListener("blur", function () {
        touched[pair[0]] = true;
        sync();
      });
    });

    form.addEventListener("click", function (event) {
      var eye = event.target.closest("[data-sx-eye]");
      if (!eye) return;
      var input = document.getElementById(eye.getAttribute("data-sx-eye"));
      var show = input.type === "password";
      input.type = show ? "text" : "password";
      eye.setAttribute("aria-pressed", String(show));
      eye.querySelector(".sr-only").textContent = show ? "Hide password" : "Show password";
    });

    next.addEventListener("click", function () {
      if (next.disabled) return;
      var patch = {
        enrol: {
          account: {
            username: c.supplier.email,
            firstName: first.value.trim(),
            lastName: last.value.trim(),
            createdAt: new Date().toISOString(),
          },
        },
        supplier: { contactFirst: first.value.trim(), contactLast: last.value.trim() },
      };
      update(patch);
      go("summary.html");
    });
    sync();
  });

  // ---- 8. Summary ("Almost Done") ------------------------------------------

  page("summary", function (c) {
    paintAmount(amountParts(c.payment.amount, c.payment.currency));
    if (isUkBusiness()) c = ensureUkSupplier(c);
    var digits = String(c.supplier.tin || "").replace(/\D/g, "");
    // Canada Virtual Card (TCDM-5284): Business Details and Primary Contact show what was entered on Account Information.
    var vcd = window.SXCaVCard && window.SXCaVCard.isCa() && paymentMethod() === "virtual-card" ? getState().vcard : null;
    document.querySelector("[data-sx-business]").innerHTML =
      row("Business Legal Name", esc(vcd ? vcd.name : c.supplier.name)) +
      row("Business Address", esc(vcd ? window.SXUkBusiness.addressText(vcd.address) : c.supplier.address), "whitespace-pre-line") +
      (isUkBusiness()
        ? row(idLabel(), esc((c.supplier.uk || {}).regNumber))
        : row(idLabel(), "•••••" + esc(digits.slice(-4)))) +
      row("Primary Contact Name", esc(contactName(c))) +
      row("Primary Contact Email Address", esc(vcd ? vcd.email : c.supplier.email)) +
      row("Primary Contact Phone Number", esc(vcd ? window.SXUkBusiness.phone.display(vcd.phone) : c.supplier.phone));
    // Bank / check (TCDM-5262): processing-time chip as on the SMART Disburse bank and
    // check summaries (Figma Multi-Party Flow); no card, so no cardholder block.
    var ETA = {
      "bank-account": { label: "Up to 3 Days", bg: "bg-amber-500", icon: "icon-check-circle-badge.svg" },
      "ach-plus": { label: "Up to 3 Days", bg: "bg-amber-500", icon: "icon-check-circle-badge.svg" },
      check: { label: "7-10 Days", bg: "bg-red-500", icon: "icon-exclamation-circle-badge.svg" },
      // Canada Virtual Card: instant, keeps the green chip; no cardholder block.
      "virtual-card": { label: "Instant", bg: "bg-emerald-500", icon: "icon-check-circle-badge.svg" },
    }[paymentMethod()];
    // UK and Canada have no card: never the cardholder block, even before a method is chosen.
    if (!ETA && window.SXRegion && (window.SXRegion.region === "uk" || window.SXRegion.region === "ca")) {
      var holder = document.querySelector("[data-sx-cardholder]");
      if (holder) holder.hidden = true;
    }
    if (ETA) {
      var chip = document.querySelector("[data-sx-eta]");
      chip.classList.replace("bg-emerald-500", ETA.bg);
      chip.querySelector("img").src = "../../assets/onboarding/" + ETA.icon;
      chip.querySelector("[data-sx-eta-label]").textContent = ETA.label;
      document.querySelector("[data-sx-cardholder]").hidden = true;
    }
    // UK bank (FPS): Payment Method Details with the labels of the bank step.
    var bankBox = document.querySelector("[data-sx-method-box]");
    var bankMod = window.SXUkBank && window.SXUkBank.isUk() ? window.SXUkBank : window.SXCaBank && window.SXCaBank.isCa() ? window.SXCaBank : null;
    var ukBank = bankMod && paymentMethod() === "bank-account" && getState().bank;
    if (bankBox && ukBank) {
      bankBox.innerHTML = bankMod.fields(ukBank, { holder: c.supplier.name })
        .map(function (f) {
          return row(f[0], esc(f[1]));
        })
        .join("");
      bankBox.hidden = false;
    }
    // UK / Canada check (TCDM-5271): Billing Address + the "check will be mailed" banner.
    var chk = getState().check;
    if (bankBox && hasBankStep() && paymentMethod() === "check" && chk) {
      var billing = chk.sameAsBusiness ? c.supplier.address : window.SXUkBusiness.addressText(chk.address);
      bankBox.innerHTML = row("Billing Address", esc(billing), "whitespace-pre-line");
      bankBox.hidden = false;
      var note = document.querySelector("[data-sx-check-note]");
      if (note) {
        note.innerHTML =
          '<img src="../../assets/onboarding/icon-info-circle-blue.svg" alt="" width="20" height="20" class="size-5 shrink-0">' +
          '<p class="min-w-0 flex-1 text-sm leading-5 text-blue-800 dark:text-blue-300">The check will be mailed to the address provided below. If address is wrong, please ' +
          '<button type="button" data-ob-contact class="cursor-pointer font-semibold focus-visible:outline-2 focus-visible:outline-blue-600">contact us</button> or ' +
          '<a href="payment.html" class="font-semibold focus-visible:outline-2 focus-visible:outline-blue-600">select different payment method</a>.</p>';
        note.hidden = false;
      }
    }
    document.querySelector("[data-sx-cardholder]").innerHTML =
      row("Cardholder Name", esc(c.payer.name)) +
      row("Cardholder Address", esc(c.payer.address), "whitespace-pre-line") +
      row("Type", document.getElementById("sx-visa-badge").innerHTML) +
      // Bank / check never pass Automatic Card Processing: no row for it.
      (skipsCardProcessing()
        ? ""
        : row(
            "Automatic Card Processing",
            c.enrol && c.enrol.stp === "on"
              ? c.enrol.signer === "other"
                ? "Enrolled · waiting for the authorized signer"
                : "Enrolled · agreement accepted"
              : "Not enrolled",
          ));

    var submit = document.querySelector("[data-sx-submit]");
    var list = document.querySelector("[data-sx-consents]");
    var loaded = window.OBModal.loadJson("../../data/sd-virtual-card.json", ["agreements"]).then(function (data) {
      if (!data) return;
      window.OBConsents.mount(list, window.SXCaVCard ? window.SXCaVCard.withTerms(data.agreements, paymentMethod()) : data.agreements, {
        stateKey: "consents",
        documentScroll: true,
        scrollToEnd: true,
        onChange: function (all) {
          submit.disabled = !all;
        },
      });
    });
    // Submit = sign: the shared "Sign to authorize payment" dialog (OBSign), then complete.
    // UK bank (not Canada): Confirmation of Payee runs here, on Next (Almost Done), then the signature.
    function copModule() {
      return paymentMethod() === "bank-account" && getState().bank && window.SXUkBank && window.SXUkBank.isUk() ? window.SXUkBank.cop : null;
    }
    var copEngine = copModule();
    if (copEngine) {
      copEngine.start({
        fieldsEl: null,
        nextBtn: submit,
        paymentHref: withCase("payment.html"),
        onEdit: function () {
          window.OBModal.close();
          go("bank-account.html");
        },
        onVerified: function () {
          openSign();
        },
      });
    }
    submit.addEventListener("click", function () {
      if (submit.disabled || submit.dataset.copLabel) return;
      if (copEngine) {
        var bk = Object.assign({ type: "business" }, getState().bank);
        copEngine.run(bk);
        return;
      }
      openSign();
    });
    function openSign() {
      window.OBSign.open({
        name: contactName(c),
        onSigned: function (signature) {
          saveState({
            signature: {
              method: signature.method,
              name: signature.name || contactName(c),
              signedAt: new Date().toISOString(),
            },
          });
          update({ enrol: { completedAt: new Date().toISOString() } });
          window.OBModal.close();
          go("complete.html");
        },
      });
    }
    return loaded;
  });

  /**
   * SX look for the shared SD sidebar (onboarding-sidebar.js renders it on
   * DOMContentLoaded, after this script's listener, hence the timeout): the
   * SMART Exchange logo from Figma (36525:48449) and a 48px side padding so
   * "Automatic Card Processing" stays on one line; the footer block is centred.
   */
  function applySidebarLook(only) {
    var slots = only && only.nodeType === 1 ? [only] : document.querySelectorAll("[data-ob-sidebar]");
    for (var i = 0; i < slots.length; i += 1) {
      slots[i].classList.replace("px-14", "px-12");
      // The 212px footer block (Contact / Decline, language, terms, Powered by) is
      // right-aligned like the logo; with 48px padding that leaves 65 left / 48 right.
      // Centre it in the sidebar.
      var footer = slots[i].querySelector(".w-\\[212px\\]");
      if (footer) footer.classList.add("self-center");
      var logo = slots[i].querySelector('img[src$="menu-logo.svg"]');
      if (!logo) continue;
      var mark = logo.parentNode;
      mark.classList.remove("rotate-180");
      logo.src = "../../assets/sx-onboarding/sx-menu-logo.svg";
      logo.width = 26;
      logo.height = 26;
      logo.className = "absolute inset-0 block size-full";
    }
  }
  // Called by onboarding-sidebar.js while it builds the menu (no late shift).
  window.SXSidebarLook = applySidebarLook;
  document.addEventListener("DOMContentLoaded", function () {
    setTimeout(applySidebarLook, 0);
  });

  /**
   * Document dialogs (SX only): the Review Documents viewer (review-documents.js
   * → OBModal, max 752px tall with a 24px top/bottom gap) and the Visa agreement
   * on Automatic Card Processing (sx-onboarding-acp.js) fill the screen
   * instead, with the same 16px gap on every side. The document area scrolls
   * inside; header and footer stay visible. OBModal itself is unchanged: the
   * call is wrapped and the frame padding swapped after it opens.
   */
  var VIEWER_PANEL =
    "relative flex h-[calc(100dvh-2rem)] w-full max-w-[1048px] flex-col overflow-hidden rounded-lg bg-white dark:bg-gray-900 shadow-lg ring-1 ring-black/5 dark:ring-white/10";

  var FULL_HEIGHT_DIALOGS = ["doc-viewer-title", "sx-agreement-title"];

  function fullHeightViewer() {
    var M = window.OBModal;
    if (!M || M.sxViewerWrapped) return;
    M.sxViewerWrapped = true;
    var open = M.open;
    M.open = function (body, labelledBy, opts) {
      if (FULL_HEIGHT_DIALOGS.indexOf(labelledBy) === -1)
        return open.apply(M, arguments);
      var backdrop = open.call(
        M,
        body,
        labelledBy,
        Object.assign({}, opts, { panelClass: VIEWER_PANEL }),
      );
      var frame = backdrop.querySelector("[data-ob-modal-frame]");
      if (frame) {
        frame.classList.remove("px-4", "py-6");
        frame.classList.add("p-4");
      }
      return backdrop;
    };
  }
  document.addEventListener("DOMContentLoaded", fullHeightViewer);

  window.SXEnroll = {
    CASE_ID: CASE_ID,
    page: page,
    go: go,
    withCase: withCase,
    getState: getState,
    saveState: saveState,
    currentCase: currentCase,
    isSample: !CASE_ID,
    isSignerSample: SIGNER_SAMPLE,
    update: update,
    urls: urls,
    markCardProcessed: markCardProcessed,
    CHANGE_EVENT: CHANGE_EVENT,
    paymentMethod: paymentMethod,
    skipsCardProcessing: skipsCardProcessing,
    esc: esc,
    money: money,
    currency: regionCurrency,
    amountParts: amountParts,
    contactName: contactName,
    stamp: stamp,
    longDate: longDate,
    isEmail: isEmail,
    row: row,
    textField: textField,
    fieldError: fieldError,
    setLoading: setLoading,
  };
})();
