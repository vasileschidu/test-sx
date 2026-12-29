/**
 * smart-enroll/configuration.js
 * SMART Enroll Configuration tab (TCDM-5247, T7): SMART Exchange payment preferences.
 * Spec: wiki/products/smart-enroll/flows/configuration.md. Figma [R1] SMART Enroll jLooCmHwqJcYV5p5d8BHnO
 * 28566:45740 (tab), 28615:40095 (account select open). Account option rows: SE Organisational Proposal yi8Kl6bZ4iFqq34pbmVbsY
 * 17298:408881 (dropdown I19410:77084;19410:76299, "SE/Connector/Element - Mini" rows): only the dropdown is taken from that file.
 *
 * Fills the Configuration slot via SmartEnroll.registerTab("configuration"). Needs shell.js, onboarding-field.js (OBField),
 * @tailwindplus/elements (el-select). Values live in sessionStorage under SmartEnroll.storageKey("configuration").
 * No toggle (R1 28566:45740 and SE 5136:333009 agree); the tab is complete once saved: setProgress("configuration", { required: 1, filled: 0|1 }).
 * Bank accounts: only the ones added in the Connectors tab (T6, storageKey("connectors").banks); none → just
 * "Add New Bank Account": an action (never a value) that opens the Connectors bank wizard (openFlow; stacked over Submit).
 * Early Payment Preferences (Supply Chain Financing add-on, SE JXlBv04yGfuOpi0BnNtq7H 11560:319994 in 5138:335519): a second
 * card with its own Save, only while the add-on is added (addon-change); values in storageKey("configuration-ep"), dropped on
 * addon-discard. Optional: not part of the tab's progress. Added after Configuration was done → shell new-section dot.
 * Added after submission (Andrian 2026-12-08): until the next submission the card is editable on its own (own Save, "New"
 * badge) while the SMART Exchange card stays read-only until Update My Details — like Connectors' FX slot, its holder then
 * sits right after the read-only fieldset that holds the tab body (tab panel or Submit Step 2 accordion), see epPlace().
 */
(function () {
  "use strict";

  var TAB = "configuration";
  // "What is SMART Exchange?" (Andrian 2026-12-04): a button styled as the link that opens the dark tooltip-look panel on click,
  // like the sidebar add-on info bubbles (el-popover + popovertarget: click / Enter / Space toggle, Esc or outside click closes,
  // aria-expanded via the shell's toggle listener). No longer a link to the support page. Single layer gray-900 + arrow,
  // the SMART System tooltip look (shell infoTip). Same markup in the tab and in the Submit Step 2 accordion (the body moves).
  // Trigger = <a role="button" data-se-pop> (Andrian 2026-12-08): a <button> is disabled by the read-only fieldset; the shell
  // toggles the popover with the link as its source.
  var SX_INFO = "SMART Exchange is an account-to-account (A2A) payment solution that facilitates the digital exchange of payments and related data between buyers and suppliers via connected networks. Businesses sign up for SMART Exchange through the SMART Hub onboarding portal.";
  var LOGO = "../../assets/sx-onboarding/sx-logomark.svg";
  var FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  // Save = library Primary md (R1 28615:40181 draws the old 36px "Regular" button; the library decides the look, DS-087).
  var BTN_PRIMARY = window.SEButton("primary", "md", "shrink-0");
  var TRIGGER =
    "group/select grid h-10 w-full cursor-default grid-cols-[minmax(0,1fr)] items-center rounded-md bg-white py-1.5 pr-3 pl-3 text-left text-base/6 font-medium text-gray-900 shadow-xs outline-1 -outline-offset-1 outline-gray-300 hover:outline-gray-400 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 aria-invalid:outline-red-300 aria-invalid:hover:outline-red-400 aria-invalid:focus-visible:outline-red-500 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500 dark:bg-white/5 dark:text-white dark:outline-white/10 dark:hover:outline-white/20 dark:focus-visible:outline-blue-400 dark:aria-invalid:outline-red-400/60 dark:disabled:bg-white/10 dark:disabled:text-gray-400";
  // Account row = Figma "SE/Connector/Element - Mini" (5136:334595): padding 12, gap 12, 32 round mark, name 14/20 medium +
  // Connector Status badge (gap 8), then "<Bank>, ending in 1254" 14/20 regular gray-500 (gap 2) → 66 high. States from the
  // SMART System Dropdown Item (components skill): keyboard / hover gray-50, chosen gray-100 + semibold + green check (pr-11).
  var OPTION =
    "group/option relative block cursor-default py-3 pr-11 pl-3 text-sm/5 font-medium text-gray-900 select-none focus:bg-gray-50 focus:outline-hidden aria-selected:bg-gray-100 dark:text-white dark:focus:bg-white/5 dark:aria-selected:bg-white/10";
  // Round bank marks (Figma Icon 4515:353687: Gradient/Dark Blue, Gradient/Orange, RfP indigo + white Icon24/Duotone/Compiling)
  // as assets; the Figma rows cycle navy / orange / indigo, so the n-th account takes the n-th colour. TODO(confirm) the rule.
  var MARKS = ["navy", "orange", "indigo"];
  // Same SE Connector Status badge as the Connectors bank table (connectors.js statusBadge, 4515:353665; not exported, so
  // copied like submission.js does): h20, rounded-sm, 1px border, 14px icon. Connected green, Action Required yellow, else red.
  var STATUS_BADGE = "inline-flex h-5 shrink-0 items-center gap-0.5 rounded-sm border pr-2 pl-1 text-xs/4 font-medium whitespace-nowrap ";
  var STATUS = {
    connected: ["border-green-200 bg-green-100 text-green-800 dark:border-green-500/20 dark:bg-green-400/10 dark:text-green-400", "Connected", "text-emerald-400",
      '<path fill-rule="evenodd" clip-rule="evenodd" d="M7 12.6C10.0928 12.6 12.6 10.0928 12.6 7C12.6 3.90721 10.0928 1.4 7 1.4C3.90721 1.4 1.4 3.90721 1.4 7C1.4 10.0928 3.90721 12.6 7 12.6ZM9.59497 6.09497C9.86834 5.82161 9.86834 5.37839 9.59497 5.10503C9.32161 4.83166 8.87839 4.83166 8.60503 5.10503L6.3 7.41005L5.39497 6.50502C5.12161 6.23166 4.67839 6.23166 4.40503 6.50502C4.13166 6.77839 4.13166 7.22161 4.40503 7.49497L5.80503 8.89497C6.07839 9.16834 6.52161 9.16834 6.79497 8.89497L9.59497 6.09497Z" />'],
    action: ["border-yellow-200 bg-yellow-100 text-yellow-800 dark:border-yellow-400/20 dark:bg-yellow-400/10 dark:text-yellow-500", "Action Required", "text-amber-400"],
    pending: ["border-red-200 bg-red-100 text-red-800 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-400", "Pending Verification", "text-red-400"],
  };
  var EXCL14 = '<path fill-rule="evenodd" clip-rule="evenodd" d="M5.79318 2.11771C6.32254 1.16076 7.67746 1.16076 8.20682 2.11771L12.0702 9.10172C12.5894 10.0403 11.9224 11.2 10.8633 11.2H3.13665C2.07765 11.2 1.41065 10.0403 1.92984 9.10173L5.79318 2.11771ZM7.69226 9.08809C7.69226 9.4769 7.3823 9.79209 6.99994 9.79209C6.61758 9.79209 6.30762 9.4769 6.30762 9.08809C6.30762 8.69929 6.61758 8.3841 6.99994 8.3841C7.3823 8.3841 7.69226 8.69929 7.69226 9.08809ZM6.99994 3.45613C6.61758 3.45613 6.30762 3.77132 6.30762 4.16012V6.27211C6.30762 6.66092 6.61758 6.97611 6.99994 6.97611C7.3823 6.97611 7.69226 6.66092 7.69226 6.27211V4.16012C7.69226 3.77132 7.3823 3.45613 6.99994 3.45613Z" />';
  function statusBadge(status) {
    var t = STATUS[status === "connected" || status === "action" ? status : "pending"];
    return '<span class="' + STATUS_BADGE + t[0] + '"><svg viewBox="0 0 14 14" fill="currentColor" aria-hidden="true" class="size-3.5 shrink-0 ' + t[2] + '">' + (t[3] || EXCL14) + "</svg>" + t[1] + "</span>";
  }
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
  // Min / Max show a currency code (right suffix) instead of the Figma $ icon (28615:40197), Andrian 2026-12-15: the chosen
  // receiving account's country; no account / "Add New Bank Account" → the Business Information country (shared helper
  // SmartEnroll.ui.currencyFor / businessCurrency, also used by Cross-Border). TODO(confirm): account vs invoice currency.
  function currencyOf(accounts, id) {
    var ui = window.SmartEnroll.ui;
    var a = id && id !== "__add" ? accounts.filter(function (x) { return x.id === id; })[0] : null;
    return a ? ui.currencyFor(a.country) : ui.businessCurrency();
  }

  var ERR_ACCOUNT = "Select a default receiving account.";
  var ERR_RANGE = "Max. invoice amount must be greater than Min. invoice amount."; // TODO(confirm): not drawn in Figma
  var ERR_NUMBER = "Enter a valid amount."; // TODO(confirm)

  // Early Payment Preferences (Supply Chain Financing). Figma draws no error state: copy + limits TODO(confirm).
  var EP_ADDON = "supply-chain";
  var EP_KEY = "configuration-ep";
  var EP_EMPTY = { rate: "", min: "", max: "" };
  var ERR_RATE = "Enter a rate between 0 and 100."; // TODO(confirm)
  var ERR_TENOR = "Maximum must be greater than or equal to minimum."; // TODO(confirm)
  // Figma Icon20/Solid/Percentage (Text Field/Add-on "APR %", path from the Figma asset), 20px gray-400.
  var PERCENT =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" clip-rule="evenodd" d="M6 7C6.55228 7 7 6.55228 7 6C7 5.44772 6.55228 5 6 5C5.44772 5 5 5.44772 5 6C5 6.55228 5.44772 7 6 7ZM6 9C7.65685 9 9 7.65685 9 6C9 4.34315 7.65685 3 6 3C4.34315 3 3 4.34315 3 6C3 7.65685 4.34315 9 6 9ZM14 15C14.5523 15 15 14.5523 15 14C15 13.4477 14.5523 13 14 13C13.4477 13 13 13.4477 13 14C13 14.5523 13.4477 15 14 15ZM14 17C15.6569 17 17 15.6569 17 14C17 12.3431 15.6569 11 14 11C12.3431 11 11 12.3431 11 14C11 15.6569 12.3431 17 14 17ZM16.2071 5.20711C16.5976 4.81658 16.5976 4.18342 16.2071 3.79289C15.8166 3.40237 15.1834 3.40237 14.7929 3.79289L3.79289 14.7929C3.40237 15.1834 3.40237 15.8166 3.79289 16.2071C4.18342 16.5976 4.81658 16.5976 5.20711 16.2071L16.2071 5.20711Z" /></svg>';

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function load() {
    demoFromUrl(); // ?cfg= (demo scenario): written over this tab's storage once per page load, before it is read
    try { return JSON.parse(sessionStorage.getItem(window.SmartEnroll.storageKey(TAB))) || null; } catch (e) { return null; }
  }
  function persist(v) {
    try { sessionStorage.setItem(window.SmartEnroll.storageKey(TAB), JSON.stringify(v)); } catch (e) { /* private mode */ }
  }
  function loadEp() {
    try { return JSON.parse(sessionStorage.getItem(window.SmartEnroll.storageKey(EP_KEY))) || null; } catch (e) { return null; }
  }
  function persistEp(v) {
    try {
      if (v) sessionStorage.setItem(window.SmartEnroll.storageKey(EP_KEY), JSON.stringify(v));
      else sessionStorage.removeItem(window.SmartEnroll.storageKey(EP_KEY));
    } catch (e) { /* private mode */ }
  }
  function epOn() { return !!(window.SmartEnroll.hasAddon && window.SmartEnroll.hasAddon(EP_ADDON)); }
  // Supply Chain Financing added after submission and not submitted yet (shell se_changes_v1 add-on mark).
  function epNew() { var SE = window.SmartEnroll; return epOn() && !!(SE.isNewAddon && SE.isNewAddon(EP_ADDON)); }
  // The card is editable while the rest of the tab is read-only (not in Update My Details edit mode).
  function epAlone() { return epNew() && window.SmartEnroll.isReadOnly(TAB); }
  // Same blue SE badge as Connector Status "In progress" (components skill: Badge, Square Small Blue): until resubmitted.
  var NEW_BADGE = '<span class="inline-flex h-5 shrink-0 items-center rounded-sm border border-blue-200 bg-blue-100 px-1.5 text-xs/4 font-medium text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-400">New<span class="sr-only"> section, not submitted yet</span></span>';

  // Bank accounts come only from the Connectors tab (state key storageKey("connectors") → banks[]). No demo fallback:
  // with no bank connected the list holds just "Add New Bank Account" (Andrian 2026-12-03).
  function bankAccounts() {
    try {
      var c = JSON.parse(sessionStorage.getItem(window.SmartEnroll.storageKey("connectors")));
      return ((c && c.banks) || []).map(function (b) {
        var digits = String(b.account || "").replace(/\D/g, "");
        // A bank still "Action Required" has no account name yet: label it like the Connectors table (holder).
        return { id: b.id, name: b.name || b.holder || "Bank account", last4: digits.slice(-4), bankId: b.bankId || "", status: b.status || "", country: b.country || "United States" };
      });
    } catch (e) { return []; }
  }

  // Bank brand names (Connectors data file, banks[].name) for the option's second line. Loaded once; until then (or for an
  // unknown bank) the line reads "Ending in 1254". The open panel is patched in place when they arrive (no re-render).
  var CONNECTORS_DATA = "../../data/smart-enroll-connectors.json";
  var bankNames = null;
  // Only the bank name truncates (phones): "ending in 1254" always stays whole.
  function detailText(bankId, last4) {
    var bank = bankNames && bankNames[bankId];
    return bank ? bank + ", ending in " + last4 : "Ending in " + last4;
  }
  function detailHtml(bankId, last4) {
    var bank = bankNames && bankNames[bankId];
    return (bank ? '<span class="truncate">' + esc(bank) + ",</span>" : "") + '<span class="shrink-0">' + (bank ? "ending" : "Ending") + " in " + esc(last4) + "</span>";
  }
  if (window.DataSource) {
    window.DataSource.load(CONNECTORS_DATA).then(function (d) {
      bankNames = {};
      ((d && d.banks) || []).forEach(function (b) { bankNames[b.id] = b.name; });
      if (!mounted || !mounted.el.isConnected) return;
      [].forEach.call(mounted.el.querySelectorAll("[data-cfg-detail]"), function (n) {
        n.innerHTML = detailHtml(n.getAttribute("data-cfg-detail"), n.getAttribute("data-cfg-last4"));
        n.title = detailText(n.getAttribute("data-cfg-detail"), n.getAttribute("data-cfg-last4"));
      });
    }).catch(function () { /* keeps "Ending in …" */ });
  }

  // One account option. el-select copies the option's content into the trigger (el-selectedcontent): the two-line block is
  // hidden there and the compact value shows instead (components skill "two-line option with a one-line selected value"):
  // name + "ending in 1321" (Andrian 2026-12-08: logo only in the list; no Figma frame draws a chosen value: TODO(confirm)).
  function accountOption(a, i) {
    var detail = detailText(a.bankId, a.last4);
    return (
      '<el-option value="' + esc(a.id) + '" class="' + OPTION + '">' +
      '<span class="flex min-w-0 items-center gap-3 in-[el-selectedcontent]:gap-2">' +
      '<img src="../../assets/smart-enroll/bank-mark-' + MARKS[i % MARKS.length] + '.svg?v=20261208dd1" alt="" width="32" height="32" class="size-8 shrink-0 rounded-full in-[el-selectedcontent]:hidden dark:ring-1 dark:ring-white/10" />' +
      '<span class="flex min-w-0 flex-1 flex-col gap-0.5 in-[el-selectedcontent]:hidden">' +
      // Name + badge wrap (badge under the name) when the row is too narrow for both (phones); a longer name truncates.
      '<span class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"><span class="max-w-full truncate group-aria-selected/option:font-semibold" title="' + esc(a.name) + '">' + esc(a.name) + "</span>" + statusBadge(a.status) + "</span>" +
      '<span data-cfg-detail="' + esc(a.bankId) + '" data-cfg-last4="' + esc(a.last4) + '" class="flex min-w-0 gap-1 font-normal text-gray-500 dark:text-gray-400" title="' + esc(detail) + '">' + detailHtml(a.bankId, a.last4) + "</span></span>" +
      '<span class="hidden min-w-0 items-baseline gap-2 in-[el-selectedcontent]:flex"><span class="truncate">' + esc(a.name) + '</span><span class="shrink-0 font-normal text-gray-500 dark:text-gray-400">ending in ' + esc(a.last4) + "</span></span>" +
      "</span>" + CHECK + "</el-option>"
    );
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

  function amountField(id, label, ph, code) {
    return (
      // Figma 28615:40192: label 14/20 medium gray-900, 16 above the field.
      '<div class="flex min-w-0 flex-col gap-4">' +
      '<label for="' + id + '" class="text-sm/5 font-medium text-gray-900 dark:text-white">' + label + "</label>" +
      '<div class="flex flex-col gap-1.5"><div class="relative">' +
      // Currency code at the right = the Merchant Services money suffix ([data-ms-cur], textField opts.suffix): pr-14, no (!)
      // icon (the code holds that spot; the red outline + message show the error), Andrian 2026-12-15.
      '<input type="text" id="' + id + '" name="' + id + '" inputmode="decimal" autocomplete="off" placeholder="' + ph + '" aria-describedby="' + id + '-cur ' + id + '-error" class="' + OBField.INPUT + ' pr-14 aria-invalid:pr-14" />' +
      '<span id="' + id + '-cur" data-cfg-cur class="pointer-events-none absolute inset-y-0 right-3 flex items-center type-body-large text-gray-500 dark:text-gray-400">' + code + "</span>" +
      "</div>" +
      '<p id="' + id + '-error" role="alert" class="hidden ' + OBField.ERROR_TEXT + '"></p></div></div>'
    );
  }

  /* ================= Early Payment Preferences (Supply Chain Financing) ================= */

  // Section inside the card (Figma: 1px gray-200 rule, 24 above and below; title 16/24 medium + description gap 2).
  function epSectionHead(id, title, text) {
    return (
      '<div class="flex flex-col gap-0.5">' +
      '<h3 id="' + id + '" class="type-label-large text-gray-900 dark:text-white">' + title + "</h3>" +
      '<p id="' + id + '-desc" class="type-description text-tertiary">' + text + "</p></div>"
    );
  }
  // Tenor field = Text Field [New] with a corner hint (Figma 3615:83363): label 14/20 medium gray-700 + "(in days)" 14/20
  // medium gray-400 at the right, 4 above the input. The hint is part of the label (screen readers hear the unit).
  function daysField(id, label) {
    return (
      '<div class="flex min-w-0 flex-col gap-1">' +
      '<label for="' + id + '" class="flex items-start gap-1 ' + OBField.LABEL + '"><span class="min-w-0">' + label + "</span>" +
      '<span class="ml-auto shrink-0 text-gray-400 dark:text-gray-500">(in days)</span></label>' +
      '<div class="relative"><input type="text" id="' + id + '" name="' + id + '" inputmode="numeric" autocomplete="off" placeholder="0" aria-describedby="' + id + '-error" class="' + OBField.INPUT + '" />' +
      OBField.errorIcon() + "</div>" +
      '<p id="' + id + '-error" role="alert" class="hidden ' + OBField.ERROR_TEXT + '"></p></div>'
    );
  }

  function epHtml() {
    return (
      '<section aria-labelledby="se-cfg-ep-title" class="rounded-lg border border-gray-200 bg-white p-4 shadow-xs sm:p-6 dark:border-white/10 dark:bg-white/5 dark:shadow-none">' +
      // Figma 11560:308309: text block and Save 56 apart; title 20/32 semibold gray-900 (type-title-section is 20/28 and text-default
      // gray-950: Figma's numbers win, as the amount labels above), description 14/20 gray-500 (gap 2).
      '<div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-14">' +
      '<div class="flex min-w-0 flex-col gap-0.5">' +
      '<div class="flex flex-wrap items-center gap-x-2 gap-y-1">' +
      '<h2 id="se-cfg-ep-title" tabindex="-1" class="text-xl/8 font-semibold text-gray-900 focus:outline-none dark:text-white">Early Payment Preferences</h2>' +
      (epNew() ? NEW_BADGE : "") + "</div>" +
      '<p class="type-description text-tertiary">Set preferences for which invoices, if any, that you want to finance. Supply chain financing enables suppliers to accelerate payments from buyers on approved invoices, in exchange for a discount on the invoice due amount.</p>' +
      "</div>" +
      '<div class="flex shrink-0 items-center"><button type="button" data-cfg-ep-save class="' + BTN_PRIMARY + '">Save</button></div>' +
      "</div>" +
      // Rate: heading = the field's label; the field takes the left half from sm (Figma: second column empty, gap 24).
      '<div class="mt-6 flex flex-col gap-2 border-t border-gray-200 pt-6 dark:border-white/10">' +
      epSectionHead("se-cfg-ep-rate-title", "Rate", "The discount rate determines the percentage discount that you are willing to accept in exchange for receiving your supplier's invoice early.") +
      '<div class="grid grid-cols-1 gap-x-6 sm:grid-cols-2"><div class="flex min-w-0 flex-col gap-1">' +
      // Leading add-on "APR %" (Text Field/Add-on: 16/24 gray-500 + 20px icon, px 12, gap 4), value 12 after it (pl 92).
      '<div class="relative"><span class="pointer-events-none absolute inset-y-0 left-3 flex items-center gap-1 text-base/6 text-gray-500 dark:text-gray-400" aria-hidden="true">APR' + PERCENT + "</span>" +
      '<input type="text" id="se-cfg-ep-rate" name="early-payment-rate" inputmode="decimal" autocomplete="off" placeholder="0.0" aria-labelledby="se-cfg-ep-rate-title" aria-describedby="se-cfg-ep-rate-title-desc se-cfg-ep-rate-error" class="' + OBField.INPUT + ' pl-23" />' +
      OBField.errorIcon() + "</div>" +
      '<p id="se-cfg-ep-rate-error" role="alert" class="hidden ' + OBField.ERROR_TEXT + '"></p></div></div></div>' +
      // Tenor: two equal fields, 36 apart (Figma 11560:307498); stacked on phones.
      '<div class="mt-6 flex flex-col gap-4 border-t border-gray-200 pt-6 dark:border-white/10">' +
      epSectionHead("se-cfg-ep-tenor-title", "Early payment tenor range", "Choose your preferred payment term length range to balance your cash flow needs with the desire to offer early payment incentives to your suppliers.") +
      '<div role="group" aria-labelledby="se-cfg-ep-tenor-title" class="grid grid-cols-1 gap-x-9 gap-y-4 sm:grid-cols-2">' +
      daysField("se-cfg-ep-min", "Minimum payment term length") + daysField("se-cfg-ep-max", "Maximum payment term length") +
      "</div></div></section>"
    );
  }

  /** "5.6" → 5.6; "" → null; junk → NaN (APR: up to 2 decimals). */
  function parseRate(s) {
    var t = String(s || "").trim();
    if (t === "") return null;
    return /^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(t) ? parseFloat(t) : NaN;
  }
  function parseDays(s) {
    var t = String(s || "").replace(/,/g, "").trim();
    if (t === "") return null;
    return /^\d+$/.test(t) ? parseInt(t, 10) : NaN;
  }

  // Fills the holder under the SMART Exchange card: the card while Supply Chain Financing is added, else nothing.
  // alone = the holder sits outside the read-only fieldset (epPlace): Save follows only the values, not the tab's read-only.
  function renderEp(holder, alone) {
    var SE = window.SmartEnroll;
    if (!epOn()) { holder.innerHTML = ""; holder.hidden = true; if (mounted) { mounted.epCommit = null; mounted.epDirty = null; } return; }
    holder.hidden = false;
    holder.innerHTML = epHtml();
    var saved = loadEp();
    var save = holder.querySelector("[data-cfg-ep-save]");
    var rate = holder.querySelector("#se-cfg-ep-rate");
    var min = holder.querySelector("#se-cfg-ep-min");
    var max = holder.querySelector("#se-cfg-ep-max");
    var errs = { rate: holder.querySelector("#se-cfg-ep-rate-error"), min: holder.querySelector("#se-cfg-ep-min-error"), max: holder.querySelector("#se-cfg-ep-max-error") };
    rate.value = (saved && saved.rate) || "";
    min.value = (saved && saved.min) || "";
    max.value = (saved && saved.max) || "";

    function snapshot() { return { rate: rate.value.trim(), min: min.value.trim(), max: max.value.trim() }; }
    function same(a, b) { return a.rate === b.rate && a.min === b.min && a.max === b.max; }
    function syncSave() { save.disabled = (!alone && window.SmartEnroll.isReadOnly(TAB)) || same(snapshot(), saved || EP_EMPTY); }
    function validate() {
      var r = parseRate(rate.value);
      var a = parseDays(min.value);
      var b = parseDays(max.value);
      var m = { rate: r !== null && (isNaN(r) || r > 100) ? ERR_RATE : "", min: "", max: "" };
      if (a !== null && b !== null && !isNaN(a) && !isNaN(b) && b < a) m.max = ERR_TENOR;
      OBField.setError(rate, !!m.rate, errs.rate, m.rate);
      OBField.setError(min, !!m.min, errs.min, m.min);
      OBField.setError(max, !!m.max, errs.max, m.max);
      return !m.rate && !m.min && !m.max;
    }
    // Live input: APR at most 3 integer digits + 2 decimals, days whole numbers up to 999 (TODO(confirm) the caps).
    var LIVE = { rate: { decimals: 2, maxInt: 3 }, min: { decimals: 0, maxInt: 3 }, max: { decimals: 0, maxInt: 3 } };
    [["rate", rate], ["min", min], ["max", max]].forEach(function (f) {
      var inp = f[1];
      inp.addEventListener("input", function () {
        SE.ui.liveNumber(inp, LIVE[f[0]]);
        if (SE.sectionTouched) SE.sectionTouched(TAB); // the new section was started (shell: "!" if left unsaved)
        if (holder.querySelector('input[aria-invalid="true"]')) validate();
        syncSave();
      });
      inp.addEventListener("blur", function () {
        if (f[0] === "rate" && /\.$/.test(inp.value)) inp.value = inp.value.slice(0, -1); // "5." → "5"
        validate();
        syncSave();
      });
      inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); if (!save.disabled) save.click(); } });
    });

    // quiet = the shell's Save Changes (edit mode). Returns false when a field is invalid.
    function commit(quiet) {
      if (!validate()) {
        var bad = holder.querySelector('input[aria-invalid="true"]');
        if (bad) bad.focus();
        return false;
      }
      var v = snapshot();
      v.rate = v.rate.replace(/\.$/, "");
      rate.value = v.rate;
      saved = v;
      persistEp(v);
      if (SE.sectionDone) SE.sectionDone(TAB); // Configuration's new-section dot goes
      syncSave();
      if (quiet) return true;
      if (typeof window.showGlobalTopToast === "function") window.showGlobalTopToast("Early payment preferences saved.", { tone: "success" }); // TODO(confirm) copy
      holder.querySelector("#se-cfg-ep-title").focus();
      return true;
    }
    save.addEventListener("click", function () { commit(false); });
    syncSave();
    if (mounted) {
      mounted.epCommit = commit;
      mounted.epDirty = function () { return !same(snapshot(), saved || EP_EMPTY); };
    }
  }

  // Where the card goes: inside the tab body (data-cfg-ep) normally; right after the fieldset around the body (shell
  // [data-se-fieldset] in the panel, or Submit Step 2's [data-sub-form] when the body is lent) while epAlone(), because a
  // disabled fieldset disables every control in it. redraw = draw the card again; "auto" = only when the card's mode
  // (alone / New) changed, so typed values survive tab switches; false = the outside holder only moves with the body.
  var epMode = "";
  function epPlace(redraw) {
    if (!mounted || !mounted.el.isConnected) return;
    var mode = (epOn() ? "on" : "off") + (epAlone() ? ".alone" : "") + (epNew() ? ".new" : "");
    if (redraw === "auto") redraw = mode !== epMode;
    epMode = mode;
    var body = mounted.el;
    var inner = body.querySelector(":scope > [data-cfg-ep]");
    if (!inner) return;
    var fs = body.parentElement && body.parentElement.closest("[data-se-fieldset], [data-sub-form]");
    var out = document.querySelector("[data-cfg-ep-out]");
    if (!(epAlone() && fs)) {
      if (out) out.remove();
      if (redraw || !inner.firstChild) renderEp(inner, false);
      return;
    }
    if (inner.firstChild || !inner.hidden) { inner.innerHTML = ""; inner.hidden = true; }
    var fresh = !out;
    if (fresh) {
      out = document.createElement("div");
      out.setAttribute("data-cfg-ep-out", "");
    }
    // Panel: 24 below the SMART Exchange card (mt-6). Accordion: the form fieldset's own p-4 / sm:p-6 continues around it.
    out.className = fs.hasAttribute("data-sub-form") ? "px-4 pb-4 sm:px-6 sm:pb-6" : "mt-6";
    if (out.previousElementSibling !== fs) fs.after(out);
    if (fresh || redraw) renderEp(out, true);
  }
  // Submit Step 2 lends the tab body to its accordion and gives it back: the outside holder follows it.
  var lendObserver = null;
  function watchLend() {
    if (lendObserver) lendObserver.disconnect();
    var fs = mounted && mounted.el.parentElement && mounted.el.parentElement.closest("[data-se-fieldset]");
    var panel = fs && fs.closest("[role=tabpanel]");
    if (!fs || !panel || !window.MutationObserver) return;
    lendObserver = new MutationObserver(function () { if (epOn()) epPlace(false); });
    lendObserver.observe(fs, { childList: true });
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

    var code = currencyOf(accounts, cur.account);
    var opts = accounts.map(accountOption).join("");
    opts += '<el-option value="__add" class="' + ADD_OPTION + '"><span class="' + ADD_LINK + '">' + PLUS + "Add New Bank Account</span></el-option>";

    el.innerHTML =
      // Same card (and Save) inside the Submit Step 2 accordion: card-in-card, as on the tab (Andrian 2026-12-04 screenshot).
      '<section aria-labelledby="se-cfg-title" class="rounded-lg border border-gray-200 bg-white p-4 shadow-xs sm:p-6 dark:border-white/10 dark:bg-white/5 dark:shadow-none">' +
      '<div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">' +
      '<div class="flex min-w-0 gap-4">' +
      '<img src="' + LOGO + '" alt="" width="36" height="36" class="size-9 shrink-0" />' +
      '<div class="flex min-w-0 flex-col gap-2">' +
      '<h2 id="se-cfg-title" tabindex="-1" class="text-2xl/8 font-semibold text-default focus:outline-none">SMART Exchange Payment Preferences</h2>' +
      '<p class="type-description text-tertiary">SMART Exchange is an option you can enable for instant payments. <a href="#" role="button" data-se-pop="se-cfg-sx-info" aria-expanded="false" class="cursor-pointer rounded-sm font-medium text-blue-600 hover:text-blue-700 aria-expanded:text-blue-700 ' + FOCUS + ' dark:text-blue-400 dark:hover:text-blue-300 dark:aria-expanded:text-blue-300">What is SMART Exchange?</a></p>' +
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
      '<div class="grid min-w-0 grow basis-70 grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-3">' + amountField("se-cfg-min", "Min. invoice amount", "0.00", code) + amountField("se-cfg-max", "Max. invoice amount", "0.00", code) + "</div>" +
      "</div></div></section>" +
      // Early Payment Preferences card (Supply Chain Financing), 24 below (Figma 5138:335519).
      '<div data-cfg-ep class="mt-6" hidden></div>';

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
      if (o) trigger.title = o.name + ", ending in " + o.last4; else trigger.removeAttribute("title");
    }
    // Min / Max currency code follows the chosen account's country, live (typed amounts stay).
    function syncCurrency() {
      var c = currencyOf(accounts, select.value);
      [].forEach.call(el.querySelectorAll("[data-cfg-cur]"), function (n) { n.textContent = c; });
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
      syncCurrency();
      syncSave();
    });
    // Live money input (Andrian 2026-12-04, raw "10000000000" while typing): the shared SmartEnroll.ui.liveNumber (thousands
    // separators as you type, 2 decimals, caret kept), at most 10 integer digits (TODO(confirm) the real cap).
    function liveMoney(inp) { window.SmartEnroll.ui.liveNumber(inp, { decimals: 2, maxInt: 10 }); }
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
    epPlace(true);
    watchLend();
    // Demo "Errors" (shell Configuration scenario): values typed but not saved, as right after Save with them — no
    // account (Empty form only: a Filled one keeps its saved account) and Max below Min; the Early Payment card likewise.
    // Once per load; focus stays where it is.
    if (demo.errors && !ctx.readOnly) {
      var esp = demo.errors;
      demo.errors = false;
      if (demoErrIn(esp, "ap")) {
        min.value = DEMO_ERR.min;
        max.value = DEMO_ERR.max;
        if (!select.value) setAccountError(ERR_ACCOUNT);
        validateAmounts();
        syncSave();
      }
      var ep = demoErrIn(esp, "ep") ? el.querySelector("[data-cfg-ep]") : null;
      if (ep && !ep.hidden) {
        [["#se-cfg-ep-rate", DEMO_ERR.rate], ["#se-cfg-ep-min", DEMO_ERR.epMin], ["#se-cfg-ep-max", DEMO_ERR.epMax]].forEach(function (f) {
          var inp = ep.querySelector(f[0]);
          if (inp) { inp.value = f[1]; inp.dispatchEvent(new Event("blur")); } // the field's own validate + Save state
        });
      }
    }
  }

  /* ---------- demo scenarios (shell "Configuration scenario" panel, ?cfg=<form>.<check>.<view>; 2026-12-15) ---------- */

  // Prototype states, not drawn in Figma: every label is TODO(confirm). Demo only — the tab's own behaviour is unchanged.
  // Form: Empty | Filled (the first Connectors bank as default account — the shell adds the demo bank when there is none —,
  // Min / Max, and Early Payment Preferences while Supply Chain Financing is added). Validation: None | Errors (the tab's own
  // messages). View: Edit | Read-only (the shell runs it in Pending Approval, as after submit). Upper sections win: an Empty
  // form or Errors can't be read-only (a submitted Configuration is complete and saved).
  var DEMO_SCENARIOS = [
    { key: "empty", group: "Form", label: "Empty" }, // TODO(confirm) label
    { key: "filled", group: "Form", label: "Filled" }, // TODO(confirm) label
    // Early Payment Preferences (Supply Chain Financing), its own group (Andrian 2026-12-24); only used while the add-on is on.
    { key: "ep-empty", group: "Early Payment", label: "Empty" },
    { key: "ep-filled", group: "Early Payment", label: "Filled" },
    { key: "ok", group: "Validation", label: "None" }, // TODO(confirm) label
    { key: "errors", group: "Validation", label: "Errors" }, // TODO(confirm) label
    { key: "edit", group: "View", label: "Edit" }, // TODO(confirm) label
    { key: "ro", group: "View", label: "Read-only" }, // TODO(confirm) label
  ];
  var DEMO_FILLED = { min: "100.00", max: "50,000.00" }; // = the shell's complete-application seed
  var DEMO_EP = { rate: "2.5", min: "10", max: "45" }; // TODO(confirm) sample values
  var DEMO_ERR = { min: "50,000.00", max: "100.00", rate: "120", epMin: "60", epMax: "30" };
  var demo = { urlDone: false, errors: false };

  /** Spec of a key ("filled", "empty.errors", "filled.ok.ro"), coerced to a real state; null when unknown. */
  function demoSpecOf(key) {
    if (!key) return null;
    var parts = String(key).split(".");
    var g = {};
    for (var i = 0; i < parts.length; i++) {
      var q = DEMO_SCENARIOS.filter(function (x) { return x.key === parts[i]; })[0];
      if (!q || g[q.group]) return null;
      g[q.group] = q.key;
    }
    return demoFix({ form: g.Form || "empty", ep: g["Early Payment"] ? g["Early Payment"].slice(3) : null, check: g.Validation || "ok", view: g.View || "edit" });
  }
  // Early Payment state of a spec: its own pick, else (older links without it: ?cfg=filled…) the AP/AR form's.
  function demoEp(sp) { return sp.ep || sp.form; }
  function demoFix(sp) {
    if (sp.form === "empty" || sp.check === "errors" || (epOn() && demoEp(sp) === "empty")) sp.view = "edit";
    return sp;
  }
  function demoKeyOf(sp) {
    return sp ? [sp.form].concat(sp.ep ? ["ep-" + sp.ep] : [], [sp.check, sp.view]).join(".") : null;
  }
  // Errors go to the filled section(s); with none filled, to both (AP/AR: no account + Max below Min).
  function demoErrIn(sp, part) {
    var ap = sp.form === "filled", ep = epOn() && demoEp(sp) === "filled";
    return part === "ep" ? ep || !ap : ap || !ep;
  }
  function demoUrlKey() {
    return demoKeyOf(demoSpecOf(new URLSearchParams(window.location.search).get("cfg")));
  }

  /** ?cfg= on this load: once, from the first load() (after the shell has kept the user's own copy). */
  function demoFromUrl() {
    if (demo.urlDone) return;
    demo.urlDone = true;
    var sp = demoSpecOf(new URLSearchParams(window.location.search).get("cfg"));
    if (!sp) return;
    var acc = bankAccounts()[0];
    persist(sp.form === "filled" ? { account: acc ? acc.id : "", min: DEMO_FILLED.min, max: DEMO_FILLED.max } : { account: "", min: "", max: "" });
    if (epOn()) persistEp(demoEp(sp) === "filled" ? Object.assign({}, DEMO_EP) : null);
    demo.errors = sp.check === "errors" ? sp : false;
  }

  window.SmartEnrollConfiguration = window.SmartEnrollConfiguration || {};
  window.SmartEnrollConfiguration.demo = {
    /** [{ key, group, label }]: group Form | Early Payment | Validation | View, in panel order. */
    scenarios: DEMO_SCENARIOS.map(function (q) { return Object.assign({}, q); }),
    /** Normalised "<form>.<check>.<view>" of ?cfg= on this load, null = the user's own data. */
    demoKey: demoUrlKey,
    /** Spec { form, ep, check, view } of a key (coerced; ep null = follows form), null when unknown; specKey(spec) → the normalised key. */
    spec: demoSpecOf,
    specKey: function (sp) { return demoKeyOf(demoFix(Object.assign({}, sp))); },
    /** true while Supply Chain Financing is added (the Early Payment card shows and is part of the presets). */
    earlyPayment: function () { return epOn(); },
    /** Early Payment state ("empty" | "filled") a spec gives the card. */
    ep: demoEp,
  };
  /** Currency code ("USD" / "CAD" / "GBP") of a Connectors bank account id, by its country; unknown / none → "USD". */
  window.SmartEnrollConfiguration.currency = function (accountId) { return currencyOf(bankAccounts(), accountId); };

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
    if (d.tabId !== TAB || !mounted || !mounted.el.isConnected) return;
    if ((mounted.dirty && mounted.dirty()) || (mounted.epDirty && mounted.epDirty())) d.dirty = true;
  });
  window.SmartEnroll.on("edit-save", function (d, ev) {
    if (d.tabId !== TAB || !mounted || !mounted.el.isConnected || !mounted.commit) return;
    var ok = !mounted.pending() || mounted.commit(true);
    if (mounted.epDirty && mounted.epDirty() && !mounted.epCommit(true)) ok = false; // Early Payment card too
    if (!ok) ev.preventDefault();
  });
  // Supply Chain Financing added / removed: only the Early Payment card is redrawn (typed SMART Exchange values stay).
  window.SmartEnroll.on("addon-discard", function (d) { if (d.addon === EP_ADDON) persistEp(null); });
  window.SmartEnroll.on("addon-change", function (d) {
    if (d.addon !== EP_ADDON) return;
    if (!d.added) { var out = document.querySelector("[data-cfg-ep-out]"); if (out) out.remove(); }
    // A Configuration scenario running (Andrian 2026-12-24): AP/AR stays as it is, Early Payment starts at its group's default
    // (Empty) unless the user picked it — written into ?cfg= so a reload keeps it; Errors shows there too when it applies.
    var sp = d.added ? demoSpecOf(new URLSearchParams(window.location.search).get("cfg")) : null;
    if (sp && !sp.ep) {
      sp.ep = "empty";
      demoFix(sp);
      var u = new URL(window.location.href);
      u.searchParams.set("cfg", demoKeyOf(sp));
      window.history.replaceState(null, "", u);
    }
    if (sp) persistEp(demoEp(sp) === "filled" ? Object.assign({}, DEMO_EP) : null);
    // Supply Chain removed while a Configuration scenario runs: its Early Payment part leaves ?cfg= too (QA 2026-12-29: a
    // stale "ep-…" stayed in the URL), the AP/AR part keeps running.
    var spOff = !d.added ? demoSpecOf(new URLSearchParams(window.location.search).get("cfg")) : null;
    if (spOff && spOff.ep) {
      spOff.ep = null;
      var u2 = new URL(window.location.href);
      u2.searchParams.set("cfg", demoKeyOf(demoFix(spOff)));
      window.history.replaceState(null, "", u2);
    }
    epPlace(true);
    var ep = sp && sp.check === "errors" && demoErrIn(sp, "ep") && mounted && mounted.el.isConnected ? document.querySelector("[data-cfg-ep]") : null;
    if (ep && !ep.hidden) {
      [["#se-cfg-ep-rate", DEMO_ERR.rate], ["#se-cfg-ep-min", DEMO_ERR.epMin], ["#se-cfg-ep-max", DEMO_ERR.epMax]].forEach(function (f) {
        var inp = ep.querySelector(f[0]);
        if (inp) { inp.value = f[1]; inp.dispatchEvent(new Event("blur")); }
      });
    }
  });
  // Resubmitted (the "New" mark goes, the card turns read-only with the tab) or edit mode on / off: card in its place again.
  window.SmartEnroll.on("status-change", function () { if (epOn()) epPlace("auto"); });
  window.SmartEnroll.on("readonly-change", function () { if (epOn()) epPlace("auto"); });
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
    if (window.SmartEnroll.refreshDemo) window.SmartEnroll.refreshDemo(); // the scenario button, if init drew the bar before this script booted
  });
})();
