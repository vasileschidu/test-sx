/**
 * smart-enroll/configuration.js
 * SMART Enroll Configuration tab (TCDM-5247, T7): SMART Exchange payment preferences.
 * Spec: wiki/products/smart-enroll/flows/configuration.md. Figma [R1] SMART Enroll jLooCmHwqJcYV5p5d8BHnO
 * 28566:45740 (tab), 28615:40095 (account select open).
 *
 * Fills the Configuration slot via SmartEnroll.registerTab("configuration"). Needs shell.js, onboarding-field.js (OBField),
 * @tailwindplus/elements (el-select). Values live in sessionStorage under SmartEnroll.storageKey("configuration").
 * No toggle (R1 28566:45740 and SE 5136:333009 agree); the tab is complete once saved: setProgress("configuration", { required: 1, filled: 0|1 }).
 * Bank accounts: only the ones added in the Connectors tab (T6, storageKey("connectors").banks); none → just
 * "Add New Bank Account": an action (never a value) that opens the Connectors bank wizard (openFlow; stacked over Submit).
 */
(function () {
  "use strict";

  var TAB = "configuration";
  // "What is SMART Exchange?" (Andrian 2026-12-04): a button styled as the link that opens the dark tooltip-look panel on click,
  // like the sidebar add-on info bubbles (el-popover + popovertarget: click / Enter / Space toggle, Esc or outside click closes,
  // aria-expanded via the shell's toggle listener). No longer a link to the support page. Single layer gray-900 + arrow,
  // the SMART System tooltip look (shell infoTip). Same markup in the tab and in the Submit Step 2 accordion (the body moves).
  var SX_INFO = "SMART Exchange is an account-to-account (A2A) payment solution that facilitates the digital exchange of payments and related data between buyers and suppliers via connected networks. Businesses sign up for SMART Exchange through the SMART Hub onboarding portal.";
  var LOGO = "../../assets/sx-onboarding/sx-logomark.svg";
  var FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  // Save = library Primary md (R1 28615:40181 draws the old 36px "Regular" button; the library decides the look, DS-087).
  var BTN_PRIMARY = window.SEButton("primary", "md", "shrink-0");
  var TRIGGER =
    "group/select grid h-10 w-full cursor-default grid-cols-[minmax(0,1fr)] items-center rounded-md bg-white py-1.5 pr-3 pl-3 text-left text-base/6 font-medium text-gray-900 shadow-xs outline-1 -outline-offset-1 outline-gray-300 hover:outline-gray-400 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 aria-invalid:outline-red-300 aria-invalid:hover:outline-red-400 aria-invalid:focus-visible:outline-red-500 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 dark:bg-white/5 dark:text-white dark:outline-white/10 dark:hover:outline-white/20 dark:focus-visible:outline-blue-400 dark:aria-invalid:outline-red-400/60 dark:disabled:bg-white/10 dark:disabled:text-gray-400";
  var OPTION =
    "group/option relative block cursor-default py-3 pr-11 pl-4 text-sm/5 font-medium text-gray-900 select-none focus:bg-gray-50 focus:outline-hidden aria-selected:bg-gray-100 dark:text-white dark:focus:bg-white/5 dark:aria-selected:bg-white/10";
  var OPTIONS =
    "max-h-72 w-(--button-width) overflow-auto rounded-md bg-white divide-y divide-gray-100 dark:divide-white/5 text-base shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(1)] transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none sm:text-sm dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10";
  // Figma Icon20/Solid/Selector (30669:28414, path from the Figma asset): up-down chevron, gray-400.
  var CHEVRON =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="col-start-1 row-start-1 size-5 self-center justify-self-end text-gray-400 group-hover/select:text-gray-500 dark:text-gray-500 dark:group-hover/select:text-gray-300"><path fill-rule="evenodd" clip-rule="evenodd" d="M10 3C10.2652 3 10.5196 3.10536 10.7071 3.29289L13.7071 6.29289C14.0976 6.68342 14.0976 7.31658 13.7071 7.70711C13.3166 8.09763 12.6834 8.09763 12.2929 7.70711L10 5.41421L7.70711 7.70711C7.31658 8.09763 6.68342 8.09763 6.29289 7.70711C5.90237 7.31658 5.90237 6.68342 6.29289 6.29289L9.29289 3.29289C9.48043 3.10536 9.73478 3 10 3ZM6.29289 12.2929C6.68342 11.9024 7.31658 11.9024 7.70711 12.2929L10 14.5858L12.2929 12.2929C12.6834 11.9024 13.3166 11.9024 13.7071 12.2929C14.0976 12.6834 14.0976 13.3166 13.7071 13.7071L10.7071 16.7071C10.3166 17.0976 9.68342 17.0976 9.29289 16.7071L6.29289 13.7071C5.90237 13.3166 5.90237 12.6834 6.29289 12.2929Z" /></svg>';
  var CHECK =
    '<span class="absolute inset-y-0 right-0 flex items-center pr-4 text-green-500 group-not-aria-selected/option:hidden in-[el-selectedcontent]:hidden dark:text-green-400"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg></span>';
  // "Add New Bank Account" row = Figma SE/Connector/Element - Mini 30669:28421 (row padding 6 / 12, centred) holding a
  // Button/Link Primary md (padding 6 / 10, gap 4, 14/20 semibold blue-600, heroicons-mini plus 18px blue-500).
  var ADD_OPTION =
    "group/option flex cursor-pointer justify-center px-3 py-1.5 select-none focus:bg-gray-50 focus:outline-hidden dark:focus:bg-white/5";
  var ADD_LINK =
    "inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-sm/5 font-semibold text-blue-600 group-hover/option:text-blue-700 dark:text-blue-400 dark:group-hover/option:text-blue-300";
  var PLUS =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4.5 shrink-0 text-blue-500 dark:text-blue-400"><path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" /></svg>';
  // Figma Icon20/Solid/Currency Dollar (28615:40197), 20px gray-400 at the left of the Min / Max fields.
  var DOLLAR =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" clip-rule="evenodd" d="M10.9999 2C10.9999 1.44772 10.5522 1 9.99988 1C9.44759 1 8.99988 1.44772 8.99988 2V3.07498C6.65825 3.43371 4.99988 5.03858 4.99988 7C4.99988 8.96142 6.65825 10.5663 8.99988 10.925V14.9249C8.28519 14.8122 7.77152 14.5905 7.42483 14.3873C7.17579 14.2413 6.79177 13.8893 6.79177 13.8893C6.45923 13.4578 5.8407 13.3714 5.40227 13.6982C4.95945 14.0283 4.86879 14.6558 5.19884 15.0986C5.19884 15.0986 5.43609 15.3705 5.53528 15.4636C5.73371 15.6498 6.02272 15.8837 6.41344 16.1127C7.02974 16.474 7.88157 16.8126 8.99988 16.9433V18C8.99988 18.5523 9.44759 19 9.99988 19C10.5522 19 10.9999 18.5523 10.9999 18V16.9411C12.1388 16.8009 13.0588 16.4132 13.7409 15.8135C14.6201 15.0405 14.9999 14.0047 14.9999 13C14.9999 12.0588 14.7218 11.007 13.8511 10.2029C13.1686 9.57251 12.2186 9.18454 10.9999 9.05167V5.10673C11.5005 5.22046 11.8712 5.40776 12.1327 5.58205C12.3429 5.72223 12.5402 5.88371 12.6684 6.05562C13 6.5 13.5992 6.63563 14.0546 6.33205C14.5141 6.0257 14.6383 5.40483 14.3319 4.9453C14.2809 4.86873 14.1203 4.67298 14.0316 4.579C13.8543 4.39127 13.5943 4.15277 13.2421 3.91795C12.7031 3.55861 11.9621 3.21778 10.9999 3.07298V2ZM8.99988 5.10182C7.58473 5.41216 6.99988 6.36373 6.99988 7C6.99988 7.63627 7.58473 8.58784 8.99988 8.89818V5.10182ZM10.9999 11.0673V14.9203C11.6836 14.8011 12.1339 14.5634 12.4203 14.3115C12.8207 13.9595 12.9999 13.4953 12.9999 13C12.9999 12.4412 12.8416 11.993 12.4942 11.6721C12.2319 11.4299 11.7783 11.1828 10.9999 11.0673Z" /></svg>';

  var ERR_ACCOUNT = "Select a default receiving account.";
  var ERR_RANGE = "Max. invoice amount must be greater than Min. invoice amount."; // TODO(confirm): not drawn in Figma
  var ERR_NUMBER = "Enter a valid amount."; // TODO(confirm)

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function load() {
    try { return JSON.parse(sessionStorage.getItem(window.SmartEnroll.storageKey(TAB))) || null; } catch (e) { return null; }
  }
  function persist(v) {
    try { sessionStorage.setItem(window.SmartEnroll.storageKey(TAB), JSON.stringify(v)); } catch (e) { /* private mode */ }
  }

  // Bank accounts come only from the Connectors tab (state key storageKey("connectors") → banks[]). No demo fallback:
  // with no bank connected the list holds just "Add New Bank Account" (Andrian 2026-12-03).
  function bankAccounts() {
    try {
      var c = JSON.parse(sessionStorage.getItem(window.SmartEnroll.storageKey("connectors")));
      return ((c && c.banks) || []).map(function (b) {
        var digits = String(b.account || "").replace(/\D/g, "");
        // A bank still "Action Required" has no account name yet: label it like the Connectors table (holder).
        return { id: b.id, name: b.name || b.holder || "Bank account", last4: digits.slice(-4) };
      });
    } catch (e) { return []; }
  }

  /** "1,250.5" -> 1250.5; "" -> null; junk / negative -> NaN. */
  function parseAmount(s) {
    var t = String(s || "").replace(/[$,\s]/g, "");
    if (t === "") return null;
    if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return NaN;
    return parseFloat(t);
  }
  function fmt(n) {
    return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function amountField(id, label, ph) {
    return (
      // Figma 28615:40192: label 14/20 medium gray-900, 16 above the field.
      '<div class="flex min-w-0 flex-col gap-4">' +
      '<label for="' + id + '" class="text-sm/5 font-medium text-gray-900 dark:text-white">' + label + "</label>" +
      '<div class="flex flex-col gap-1.5"><div class="relative">' + DOLLAR +
      '<input type="text" id="' + id + '" name="' + id + '" inputmode="decimal" autocomplete="off" placeholder="' + ph + '" aria-describedby="' + id + '-error" class="' + OBField.INPUT + ' pl-10" />' +
      OBField.errorIcon() +
      "</div>" +
      '<p id="' + id + '-error" role="alert" class="hidden ' + OBField.ERROR_TEXT + '"></p></div></div>'
    );
  }

  function progress(done) {
    window.SmartEnroll.setProgress(TAB, { required: 1, filled: done ? 1 : 0, items: [{ title: "SMART Exchange Payment Preferences", text: "SMART Exchange is an option you can enable for instant payments.", done: done }] });
  }

  var mounted = null; // { el, ctx } of the last render, to refresh the account list when Connectors changes
  var addPending = false; // "Add New Bank Account" opened the Connectors wizard from this select (focus comes back here)

  function render(el, ctx) {
    mounted = { el: el, ctx: ctx };
    var saved = load();
    var accounts = bankAccounts();
    var cur = saved ? { account: saved.account || "", min: saved.min || "", max: saved.max || "" } : { account: "", min: "", max: "" };
    // A saved default that is no longer in Connectors (bank removed) is dropped, and the tab is incomplete again.
    if (cur.account && !accounts.some(function (a) { return a.id === cur.account; })) {
      cur.account = "";
      if (saved && !ctx.readOnly) { saved.account = ""; persist(saved); progress(false); }
    }

    var opts = accounts.map(function (a) {
      return '<el-option value="' + esc(a.id) + '" class="' + OPTION + '"><span class="block truncate font-medium group-aria-selected/option:font-semibold">' + esc(a.name) + " •••• " + esc(a.last4) + "</span>" + CHECK + "</el-option>";
    }).join("");
    opts += '<el-option value="__add" class="' + ADD_OPTION + '"><span class="' + ADD_LINK + '">' + PLUS + "Add New Bank Account</span></el-option>";

    el.innerHTML =
      // Same card (and Save) inside the Submit Step 2 accordion: card-in-card, as on the tab (Andrian 2026-12-04 screenshot).
      '<section aria-labelledby="se-cfg-title" class="rounded-lg border border-gray-200 bg-white p-4 shadow-xs sm:p-6 dark:border-white/10 dark:bg-white/5 dark:shadow-none">' +
      '<div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">' +
      '<div class="flex min-w-0 gap-4">' +
      '<img src="' + LOGO + '" alt="" width="36" height="36" class="size-9 shrink-0" />' +
      '<div class="flex min-w-0 flex-col gap-2">' +
      '<h2 id="se-cfg-title" tabindex="-1" class="text-2xl/8 font-semibold text-default focus:outline-none">SMART Exchange Payment Preferences</h2>' +
      '<p class="type-description text-tertiary">SMART Exchange is an option you can enable for instant payments. <button type="button" popovertarget="se-cfg-sx-info" aria-expanded="false" class="cursor-pointer rounded-sm font-medium text-blue-600 hover:text-blue-700 aria-expanded:text-blue-700 ' + FOCUS + ' dark:text-blue-400 dark:hover:text-blue-300 dark:aria-expanded:text-blue-300">What is SMART Exchange?</button></p>' +
      // After the <p> (its block content would close the paragraph); top layer, so its place in the DOM doesn't show.
      '<el-popover id="se-cfg-sx-info" data-se-info-pop popover anchor="bottom start" role="dialog" aria-label="What is SMART Exchange?" class="w-max max-w-[min(--spacing(80),calc(100vw-2rem))] overflow-visible rounded-lg bg-gray-900 p-3 text-left text-sm/5 font-normal text-gray-100 shadow-xs [--anchor-gap:--spacing(3)] transition transition-discrete before:absolute before:-top-1 before:left-4 before:size-3 before:rotate-45 before:rounded-[2px] before:bg-inherit data-closed:opacity-0 data-enter:duration-150 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none dark:bg-gray-950 dark:ring-1 dark:ring-white/10">' + esc(SX_INFO) + "</el-popover>" +
      "</div></div>" +
      '<div class="flex shrink-0 items-center">' +
      '<button type="button" data-cfg-save class="' + BTN_PRIMARY + '">Save</button>' +
      "</div></div>" +
      '<div data-cfg-fields class="mt-6 flex flex-col gap-6 border-t border-gray-200 pt-6 dark:border-white/10">' +
      '<div class="flex max-w-102 flex-col gap-1">' +
      '<label id="se-cfg-account-label" for="se-cfg-account-btn" class="' + OBField.LABEL + '">Select Default Receiving Account</label>' +
      // value in the markup: setting .value before el-select upgrades is lost (same bug as Ownership 2026-12-02).
      '<el-select data-cfg-account name="default-receiving-account" value="' + esc(cur.account) + '" class="block">' +
      '<button type="button" id="se-cfg-account-btn" aria-describedby="se-cfg-account-error" class="' + TRIGGER + '">' +
      '<el-selectedcontent class="col-start-1 row-start-1 flex min-w-0 items-center gap-2 truncate pr-6 text-gray-900 dark:text-white"><span class="truncate font-normal text-gray-400 dark:text-gray-500">Select bank account</span></el-selectedcontent>' +
      CHEVRON + "</button>" +
      '<el-options anchor="bottom start" popover class="' + OPTIONS + '">' + opts + "</el-options></el-select>" +
      '<p id="se-cfg-account-error" role="alert" class="hidden ' + OBField.ERROR_TEXT + '"></p></div>' +
      // Figma Invoice Amount Range 28615:40188: rounded-lg gray-50 p-4, two equal columns (min 280) that wrap, gap 16 / 36.
      '<div class="flex flex-wrap gap-x-9 gap-y-4 rounded-lg bg-gray-50 p-4 dark:bg-white/5">' +
      '<p class="min-w-0 grow basis-70 type-description text-tertiary">Please set the minimum and maximum value of each invoice that you would like to be eligible for payment through SMART Exchange. If no values are entered, all invoices will be eligible.</p>' +
      '<div class="grid min-w-0 grow basis-70 grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">' + amountField("se-cfg-min", "Min. invoice amount", "0.00") + amountField("se-cfg-max", "Max. invoice amount", "0.00") + "</div>" +
      "</div></div></section>";

    var save = el.querySelector("[data-cfg-save]");
    var select = el.querySelector("[data-cfg-account]");
    var trigger = el.querySelector("#se-cfg-account-btn");
    var accErr = el.querySelector("#se-cfg-account-error");
    var min = el.querySelector("#se-cfg-min");
    var max = el.querySelector("#se-cfg-max");
    var minErr = el.querySelector("#se-cfg-min-error");
    var maxErr = el.querySelector("#se-cfg-max-error");

    function setAccountError(msg) {
      if (msg) trigger.setAttribute("aria-invalid", "true"); else trigger.removeAttribute("aria-invalid");
      accErr.textContent = msg || "";
      accErr.classList.toggle("hidden", !msg);
    }
    function validateAmounts() {
      var a = parseAmount(min.value);
      var b = parseAmount(max.value);
      var ok = true;
      var minMsg = "";
      var maxMsg = "";
      if (a !== null && isNaN(a)) { minMsg = ERR_NUMBER; ok = false; }
      if (b !== null && isNaN(b)) { maxMsg = ERR_NUMBER; ok = false; }
      if (!minMsg && !maxMsg && a !== null && b !== null && b < a) { maxMsg = ERR_RANGE; ok = false; }
      OBField.setError(min, !!minMsg, minErr, minMsg);
      OBField.setError(max, !!maxMsg, maxErr, maxMsg);
      return ok;
    }
    function snapshot() {
      return { account: select.value && select.value !== "__add" ? select.value : "", min: min.value.trim(), max: max.value.trim() };
    }
    function same(a, b) {
      return a.account === b.account && a.min === b.min && a.max === b.max;
    }
    function syncTitle() {
      // Long account names are truncated in the trigger: full text on hover.
      var o = select.value && select.value !== "__add" ? accounts.filter(function (a) { return a.id === select.value; })[0] : null;
      if (o) trigger.title = o.name + " •••• " + o.last4; else trigger.removeAttribute("title");
    }
    function syncSave() {
      // SE 5136:333009: Save is disabled until something changes, and again after saving.
      save.disabled = ctx.readOnly || same(snapshot(), saved || { account: "", min: "", max: "" });
    }

    min.value = cur.min;
    max.value = cur.max;
    var hasAccount = cur.account && accounts.some(function (a) { return a.id === cur.account; });
    select.value = hasAccount ? cur.account : "";
    syncTitle();
    syncSave();

    var prev = select.value;
    var shown = el.querySelector("el-selectedcontent");
    var placeholderHtml = shown.innerHTML;
    // "Add New Bank Account" is an action, never a value (Andrian 2026-12-04 screenshot: the trigger showed the blue "+ Add
    // New Bank Account"). el-select has already copied the row into el-selectedcontent: put the previous value back, or the
    // placeholder when there was none (el-select leaves the stale copy when no option matches ""), then run the action.
    function undoAdd() {
      select.value = prev;
      if (!prev) shown.innerHTML = placeholderHtml;
      var add = select.querySelector('el-option[value="__add"]');
      if (add) add.setAttribute("aria-selected", "false");
    }
    // Opens Connectors' "Connect Your Bank Account" wizard: over the Submit dialog it stacks (openFlow → OBModal stack), on
    // the tab it is a plain dialog (stack needs an open dialog). Saving is the Connectors tab's own; the new bank shows up
    // in this list via connectors-change and is selected (Andrian 2026-12-07); Save stores it. Cancel → nothing changes.
    function addBank() {
      var C = window.SmartEnrollConnectors;
      trigger.focus({ preventScroll: true }); // the opener OBModal returns focus to (Cancel / Esc)
      // Done re-renders this panel (connectors-change) after the wizard closed, so OBModal's opener is gone: the new trigger
      // takes focus back (see the connectors-change handler). Cancel focuses this trigger → nothing to do.
      addPending = true;
      trigger.addEventListener("focus", function () { addPending = false; }, { once: true });
      if (C && C.openFlow && C.openFlow("bank-connect")) return;
      window.SmartEnroll.goToTab("connectors"); // Connectors data not loaded yet / read-only: the tab instead
    }
    select.addEventListener("change", function () {
      if (select.value === "__add") {
        undoAdd();
        // Next task: el-select closes its list first; OBModal then keeps the trigger as the control to return focus to.
        setTimeout(addBank, 0);
        return;
      }
      prev = select.value;
      setAccountError("");
      syncTitle();
      syncSave();
    });
    // Live money input (Andrian 2026-12-04, raw "10000000000" while typing): digits and one "." only, 2 decimals, at most
    // 10 integer digits (TODO(confirm) the real cap), thousands separators as you type; the caret keeps its place.
    function liveMoney(inp) {
      var v = inp.value, caret = inp.selectionStart == null ? v.length : inp.selectionStart;
      var before = v.slice(0, caret).replace(/[^\d.]/g, "").length; // digits / dot left of the caret
      var s = v.replace(/[^\d.]/g, "");
      var dot = s.indexOf(".");
      var int = (dot === -1 ? s : s.slice(0, dot)).replace(/^0+(?=\d)/, "").slice(0, 10);
      var dec = dot === -1 ? null : s.slice(dot + 1).replace(/\./g, "").slice(0, 2);
      var out = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (dec === null ? "" : "." + dec);
      if (out === v) return;
      inp.value = out;
      var pos = 0, seen = 0;
      while (pos < out.length && seen < before) { if (out[pos] !== ",") seen++; pos++; }
      if (document.activeElement === inp) inp.setSelectionRange(pos, pos);
    }
    [min, max].forEach(function (inp) {
      inp.addEventListener("input", function () {
        liveMoney(inp);
        if (inp.getAttribute("aria-invalid") === "true") validateAmounts();
        syncSave();
      });
      function settle() {
        var n = parseAmount(inp.value);
        if (n !== null && !isNaN(n)) inp.value = fmt(n);
        validateAmounts();
        syncSave();
      }
      inp.addEventListener("blur", settle);
      inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); save.click(); } });
    });

    // quiet = the shell's Save Changes (edit mode): no own toast / focus. Returns false when a field is invalid.
    function commit(quiet) {
      var v = snapshot();
      {
        var ok = true;
        if (!v.account) { setAccountError(ERR_ACCOUNT); ok = false; }
        if (!validateAmounts()) ok = false;
        if (!ok) {
          var bad = !v.account ? trigger : el.querySelector('input[aria-invalid="true"]');
          if (bad) bad.focus();
          return false;
        }
        var a = parseAmount(min.value);
        var b = parseAmount(max.value);
        v.min = a === null ? "" : fmt(a);
        v.max = b === null ? "" : fmt(b);
        min.value = v.min;
        max.value = v.max;
      }
      saved = v;
      persist(v);
      progress(true);
      syncSave();
      if (quiet) return true;
      if (typeof window.showGlobalTopToast === "function") window.showGlobalTopToast("Configuration saved.", { tone: "success" });
      el.querySelector("#se-cfg-title").focus();
      return true;
    }
    save.addEventListener("click", function () { commit(false); });
    mounted.commit = commit;
    mounted.pending = function () { return !saved || !saved.account || !same(snapshot(), saved); };
    mounted.dirty = function () { return !same(snapshot(), saved || { account: "", min: "", max: "" }); };
  }

  window.SmartEnroll.registerTab(TAB, { render: render });
  // A bank added / removed / renamed in Connectors shows up here without a reload (the panel is re-rendered only when
  // its list of accounts actually changed, so typed amounts are not lost on unrelated Connectors updates).
  document.addEventListener("smart-enroll:connectors-change", function () {
    if (!mounted || !mounted.el.isConnected) return;
    var sel = mounted.el.querySelector("[data-cfg-account]");
    var shown = sel ? [].map.call(sel.querySelectorAll("el-option"), function (o) { return o.getAttribute("value"); }).filter(function (v) { return v !== "__add"; }).join(",") : "";
    var now = bankAccounts().map(function (a) { return a.id; }).join(",");
    // On the tab OBModal has already put focus back on the trigger this render replaces; over Submit the parked dialog
    // comes back on the next task and focuses its box (the opener is gone).
    var a0 = document.activeElement;
    var refocus = addPending || (a0 && a0.id === "se-cfg-account-btn" && mounted.el.contains(a0));
    var added = addPending ? now.split(",").filter(function (id) { return id && shown.split(",").indexOf(id) === -1; }) : [];
    if (shown !== now) render(mounted.el, mounted.ctx);
    // A bank added from "Add New Bank Account" is picked in the list (Andrian 2026-12-07); Save still stores it.
    if (added.length) {
      var ns = mounted.el.querySelector("[data-cfg-account]");
      if (ns) { ns.value = added[added.length - 1]; ns.dispatchEvent(new Event("change", { bubbles: true })); }
    }
    addPending = false;
    if (!refocus) return;
    var host = mounted.el;
    setTimeout(function () {
      var a = document.activeElement;
      var t = host.querySelector("#se-cfg-account-btn");
      if (t && host.isConnected && !host.closest("[inert]") && (!a || a === document.body || a.hasAttribute("data-ob-modal-dialog"))) t.focus({ preventScroll: true });
    }, 0);
  });
  // Header Save Changes in edit mode ("Update My Details"): unsaved values here are stored like Save (no second toast);
  // an invalid field keeps edit mode open.
  // Shell edit mode asks whether the form holds values not stored yet (Save Changes enabled then).
  window.SmartEnroll.on("edit-dirty", function (d) {
    if (d.tabId === TAB && mounted && mounted.el.isConnected && mounted.dirty && mounted.dirty()) d.dirty = true;
  });
  window.SmartEnroll.on("edit-save", function (d, ev) {
    if (d.tabId !== TAB || !mounted || !mounted.el.isConnected || !mounted.commit) return;
    if (mounted.pending() && !mounted.commit(true)) ev.preventDefault();
  });
  // Submit scenario applied in place (shell demo-reload): default account from storage again.
  window.SmartEnroll.on("demo-reload", function () {
    var v = load();
    progress(!!(v && v.account));
    if (mounted && mounted.el.isConnected) render(mounted.el, mounted.ctx);
  });
  window.SmartEnroll.ready.then(function () {
    // Tab status must show without opening it first.
    var v = load();
    progress(!!(v && v.account));
  });
})();
