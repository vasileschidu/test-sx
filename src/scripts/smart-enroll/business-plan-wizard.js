/**
 * smart-enroll/business-plan-wizard.js
 * SMART Enroll — Business Plan tab, "Get Started Now" = Business Plan Creation wizard (Merchant Services add-on).
 * Figma SE (In Progress) JXlBv04yGfuOpi0BnNtq7H, section "Business Plan TAB" 4991:343061: Creation Start 164:97147,
 * Step 1 164:100296 (+ Add another owner 164:103475 / 5450:398178, Add another role 164:104173 / 5450:398170,
 * Edit structure 164:105686), Step 2 164:100652 (+ business expenses 164:102924), Step 3 164:101452, Step 4 164:101808,
 * Step 5 164:102164, Done 164:102520, Step 1 errors 5448:383525; phones 1473:738124 … 1473:740671.
 *
 * Loaded on demand by merchant-services.js (no page <script> tag): window.SEBusinessPlanWizard.open(opts)
 *   opts.state   wizard answers (object, kept by the caller in the Business Plan tab storage; mutated here)
 *   opts.save()  persist opts.state
 *   opts.ui      class strings / icons from merchant-services.js (SELECT_TRIGGER, OPTIONS, OPTION, TOGGLE, BTN_BIG, ICON)
 *   opts.cfg     smart-enroll-merchant.json businessPlan.wizard (option lists, demo sample)
 *   opts.business  business name (Done badge)
 *   opts.owners()  [{ name, share }] from the Ownership tab (first open only: "We have pre-populated details")
 *   opts.onCreate(file)  Done with "Add this business plan to my data profile" on → the tab gets the plan as its file
 *   opts.onClose()       the wizard closed (any way)
 *   opts.at / opts.sub   demo: open at a step (0 intro … 6 done) / with a dialog ("owner", "owner-error", …) on top
 *
 * Dialogs: OBModal (flat backdrop, rule-8 X); item dialogs stack over the wizard (OBModal stack). Every list item dialog
 * (owner, role, expense, competitor, marketing) is the Figma "Detailed Modals" shell: 64px header (24px duotone icon +
 * 18 medium title), body p-6, footer two equal Button xl (Cancel / Save).
 */
(function () {
  "use strict";

  var ASSETS = "../../assets/smart-enroll/business-plan/";
  var V = "?v=20261207bp1";
  var STEPS = 5;
  var M = function () { return window.OBModal; };
  var F = function () { return window.OBField; };
  var BTN = function (v, s, extra, icon) { return window.SEButton(v, s, extra, icon); };

  var o = null; // open() options
  var st = null; // answers
  var backdrop = null;
  var dialog = null;
  var showErrors = false;

  /* ---------- helpers ---------- */

  function esc(value) {
    return String(value == null ? "" : value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // Figma icons, exported as files (src/assets/smart-enroll/business-plan/). 20px solid gray-500 unless sized otherwise.
  function img(name, cls, size) {
    var s = size || 20;
    return '<img src="' + ASSETS + name + ".svg" + V + '" alt="" width="' + s + '" height="' + s + '" class="' + (cls || "size-5") + ' shrink-0" />';
  }

  var X14 = '<svg viewBox="0 0 14 14" fill="currentColor" aria-hidden="true" class="size-3.5"><path fill-rule="evenodd" clip-rule="evenodd" d="M3.00503 3.00503C3.27839 2.73166 3.72161 2.73166 3.99497 3.00503L7 6.01005L10.005 3.00503C10.2784 2.73166 10.7216 2.73166 10.995 3.00503C11.2683 3.27839 11.2683 3.72161 10.995 3.99497L7.98995 7L10.995 10.005C11.2683 10.2784 11.2683 10.7216 10.995 10.995C10.7216 11.2683 10.2784 11.2683 10.005 10.995L7 7.98995L3.99497 10.995C3.72161 11.2683 3.27839 11.2683 3.00503 10.995C2.73166 10.7216 2.73166 10.2784 3.00503 10.005L6.01005 7L3.00503 3.99497C2.73166 3.72161 2.73166 3.27839 3.00503 3.00503Z" /></svg>';
  var CHEVRON_LEFT = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 max-sm:hidden"><path fill-rule="evenodd" d="M11.78 5.22a.75.75 0 0 1 0 1.06L8.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06l-4.25-4.25a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0Z" clip-rule="evenodd" /></svg>';

  // Progress bullets = sign-up.js / onboarding-substeps.js bullet() (Figma Progress Indicator/Bullet: check / ringed dot / gray dot).
  var BULLETS = "../../assets/onboarding/";
  var DARK = '<span class="hidden size-5 shrink-0 items-center justify-center dark:flex">';
  var CHECK = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-3 text-white"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg>';
  function bullet(state) {
    if (state === "done") {
      return '<img src="' + BULLETS + 'substep-complete.svg" alt="" width="20" height="20" class="size-5 shrink-0 dark:hidden">' +
        DARK + '<span class="flex size-4 items-center justify-center rounded-full bg-blue-500">' + CHECK + "</span></span>";
    }
    if (state === "current") {
      return '<img src="' + BULLETS + 'substep-current.svg" alt="" width="20" height="20" class="size-5 shrink-0 dark:hidden">' +
        DARK + '<span class="block size-2.5 rounded-full bg-blue-500 ring-4 ring-blue-500/30"></span></span>';
    }
    return '<span class="flex size-5 shrink-0 items-center justify-center"><span class="block size-2.5 rounded-full bg-gray-200 dark:bg-white/10"></span></span>';
  }

  function uid() {
    return "bp" + Math.random().toString(36).slice(2, 9);
  }

  function initials(name) {
    return String(name || "").trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join("") || "?";
  }

  function save() {
    if (o && o.save) o.save();
  }

  /* ---------- state ---------- */

  function blank() {
    return {
      step: 0, sell: [], industry: "", productKinds: "", productWhy: "", owners: [], roles: [],
      revenue: [], inStoreRange: "", onlineRange: "", expenses: [],
      buyers: [], productsFor: [], demographic: "", location: "", customerIndustry: "", reason: "",
      competitorTypes: [], competitorChannels: [], competitors: [],
      tactics: [], marketing: [], addToProfile: true, prefilled: false,
    };
  }

  function prepare(state) {
    var b = blank();
    Object.keys(b).forEach(function (k) { if (state[k] === undefined) state[k] = b[k]; });
    if (!state.prefilled) {
      // "We have pre-populated details already provided": the Ownership tab's owners, once.
      state.owners = (o.owners ? o.owners() : []).map(function (x) { return { id: uid(), name: x.name, share: String(x.share || "") }; });
      state.prefilled = true;
    }
    return state;
  }

  /** Demo (?bp=<state>): the Figma sample answers (13.3–13.7). */
  function demoState(empty) {
    var d = (o.cfg && o.cfg.demo) || {};
    var s = blank();
    s.prefilled = true;
    if (empty) return s;
    s.sell = (d.sell || []).slice();
    s.owners = (d.owners || []).map(function (x) { return { id: uid(), name: x.name, share: x.share }; });
    s.roles = (d.roles || []).map(function (x) { return { id: uid(), name: x.name, role: x.role }; });
    ["expenses", "competitors", "marketing"].forEach(function (k) { s[k] = (d[k] || []).map(function (tags) { return { id: uid(), tags: tags.slice() }; }); });
    return s;
  }

  /* ---------- markup pieces ---------- */

  var LABEL = "type-label text-secondary";
  // Figma "SE/Info Tabs/Bussiness Plan/Generate Business Plan/Radio Group" = the Financial card-brand checkbox tile
  // (merchant-services.js cardTile) at 56px with a 20px icon; error = red checkbox (checkbox.css aria-invalid).
  var TILE =
    "flex h-14 min-w-0 cursor-pointer items-center gap-2 rounded-lg text-secondary border border-gray-300 bg-white px-6 shadow-xs hover:border-gray-400 " +
    "has-checked:border-blue-300 has-checked:bg-blue-50 has-checked:hover:border-blue-400 has-disabled:cursor-not-allowed has-disabled:opacity-60 " +
    "dark:border-white/10 dark:bg-white/5 dark:shadow-none dark:hover:border-white/20 dark:has-checked:border-blue-400/40 dark:has-checked:bg-blue-400/10 dark:has-checked:hover:border-blue-400/60";
  // Widget Edit / Delete: Figma text pills (sm+) / 38px round icon buttons (phones). Shared focus outline.
  var PILL =
    "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full border bg-white shadow-xs transition-colors max-sm:size-9.5 sm:px-2.5 sm:py-0.5 text-sm/5 font-medium " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-white/5 dark:shadow-none dark:focus-visible:outline-blue-400 ";
  var PILL_EDIT = PILL + "border-gray-300 text-gray-700 hover:bg-gray-50 hover:text-gray-900 dark:border-white/15 dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white";
  var PILL_DELETE = PILL + "border-red-300 text-red-700 hover:bg-red-50 hover:text-red-800 dark:border-red-400/40 dark:text-red-400 dark:hover:bg-red-400/10 dark:hover:text-red-300";
  var WIDGET = "flex w-full min-w-0 items-center gap-2 rounded-full border border-gray-300 bg-white shadow-xs dark:border-white/10 dark:bg-white/5 dark:shadow-none";
  // Figma "SE/Info Tabs/Ownership/Add Owner Button" (4929:491770 family): white pill, dashed 40px user-add circle, blue label.
  var ADD_PILL =
    "group/add inline-flex cursor-pointer items-center gap-3 rounded-full border border-gray-200 bg-white py-2 pr-4 pl-2 shadow-xs type-label text-blue-600 transition-colors hover:bg-gray-50 hover:text-blue-700 active:bg-gray-100 " +
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-white/10 dark:bg-white/5 dark:text-blue-400 dark:shadow-none dark:hover:bg-white/10 dark:hover:text-blue-300 dark:active:bg-white/15 dark:focus-visible:outline-blue-400";
  var AVATAR = ["bg-gray-500", "bg-amber-500"];

  // Tile icon follows the tile state (Andrian 2026-12-07: "albastru când e selectat"): gray-500 by default, blue-600 when
  // checked. The Figma SVG is used as a mask so its baked-in colour doesn't matter.
  function tileIcon(name) {
    var url = "url('" + ASSETS + name + ".svg" + V + "')";
    return '<span aria-hidden="true" class="size-5 shrink-0 bg-gray-500 group-has-checked/tile:bg-blue-600 dark:bg-gray-400 dark:group-has-checked/tile:bg-blue-400" ' +
      'style="-webkit-mask:' + url + ' center / contain no-repeat;mask:' + url + ' center / contain no-repeat"></span>';
  }

  function question(id, text, hint) {
    return (
      '<div class="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-2.5">' +
      '<p id="' + id + '" class="' + LABEL + '">' + esc(text) + "</p>" +
      (hint ? '<p class="type-caption text-tertiary">' + esc(hint) + "</p>" : "") +
      "</div>"
    );
  }

  /** Select-all-that-apply tiles. cols = container-query grid classes. */
  function tiles(key, text, hint, items, cols) {
    var id = "bp-q-" + key;
    var invalid = showErrors && required(key) && !st[key].length;
    return (
      '<div role="group" aria-labelledby="' + id + '" class="flex min-w-0 flex-col gap-2.5">' +
      question(id, text, hint) +
      '<div class="grid grid-cols-1 gap-4 ' + cols + '">' +
      items.map(function (it) {
        var on = st[key].indexOf(it.value) !== -1;
        return (
          '<label class="group/tile ' + TILE + '">' + (it.icon ? tileIcon(it.icon) : "") +
          '<span class="min-w-0 flex-1 truncate ' + LABEL + '">' + esc(it.label) + "</span>" +
          '<input type="checkbox" data-bp-check="' + key + '" value="' + esc(it.value) + '"' + (on ? " checked" : "") +
          (invalid ? ' aria-invalid="true" aria-describedby="' + id + '-error"' : "") + " />" +
          "</label>"
        );
      }).join("") +
      "</div>" +
      (invalid ? '<p id="' + id + '-error" class="sr-only">This field is required</p>' : "") +
      "</div>"
    );
  }

  function selectField(key, label, options, placeholder) {
    var ui = o.ui;
    var id = "bp-" + key;
    var cur = st[key];
    var picked = options.filter(function (x) { return x.value === cur; })[0];
    var invalid = showErrors && required(key) && !picked;
    return (
      '<div class="flex min-w-0 flex-col gap-1">' +
      '<label for="' + id + '" class="' + LABEL + '">' + esc(label) + "</label>" +
      '<el-select data-bp-select="' + key + '"' + (picked ? ' value="' + esc(cur) + '"' : "") + ' class="block">' +
      '<button type="button" id="' + id + '"' + (invalid ? ' aria-invalid="true" aria-describedby="' + id + '-error"' : "") + ' class="' + ui.SELECT_TRIGGER + '">' +
      '<el-selectedcontent class="col-start-1 row-start-1 flex min-w-0 items-center gap-2 pr-6 text-gray-900 dark:text-white">' +
      (picked ? "" : '<span class="truncate text-gray-400 dark:text-gray-500">' + esc(placeholder) + "</span>") +
      "</el-selectedcontent>" + ui.ICON.selector + "</button>" +
      '<el-options anchor="bottom start" popover class="' + ui.OPTIONS + '">' +
      options.map(function (x) {
        return '<el-option value="' + esc(x.value) + '" class="' + ui.OPTION + '"><span class="block truncate font-medium group-aria-selected/option:font-semibold">' + esc(x.label) + "</span>" + ui.ICON.checkSelected + "</el-option>";
      }).join("") +
      "</el-options></el-select>" +
      (invalid ? '<p id="' + id + '-error" class="' + F().ERROR_TEXT + '">This field is required</p>' : "") +
      "</div>"
    );
  }

  // Figma Text Area: helper under the field; error = red stroke + the helper in red with " This field is required." (5448:383525).
  function textArea(key, label, heightCls) {
    var id = "bp-" + key;
    var invalid = showErrors && required(key) && !String(st[key]).trim();
    var helper = "Provide a short description of your product line, preferably 1 or 2 sentences.";
    return (
      '<div class="flex min-w-0 flex-col gap-2">' +
      '<div class="flex flex-col gap-1"><label for="' + id + '" class="' + LABEL + '">' + esc(label) + "</label>" +
      '<textarea id="' + id + '" data-bp-text="' + key + '" rows="3" aria-invalid="' + invalid + '" aria-describedby="' + id + '-help" class="' + F().TEXTAREA + " resize-y " + heightCls + '">' + esc(st[key]) + "</textarea></div>" +
      '<p id="' + id + '-help" class="' + (invalid ? F().ERROR_TEXT : F().HELPER) + '">' + helper + (invalid ? " This field is required." : "") + "</p>" +
      "</div>"
    );
  }

  function sectionHeader(title) {
    return (
      '<div class="flex flex-col gap-5 pt-12">' +
      '<div class="flex flex-col gap-1"><h4 class="text-lg/6 font-medium text-default">' + esc(title) + "</h4>" +
      '<p class="type-description text-tertiary">We have pre-populated details already provided. Review and edit if necessary.</p></div>' +
      '<div class="h-px bg-gray-200 dark:bg-white/10"></div></div>'
    );
  }

  function widgetActions(kind, item, label) {
    return (
      '<span class="flex shrink-0 items-center gap-2">' +
      '<button type="button" data-bp-edit="' + kind + '" data-id="' + item.id + '" aria-label="Edit ' + esc(label) + '" class="' + PILL_EDIT + '">' +
      '<span class="max-sm:hidden">Edit</span>' + img("pencil", "size-5 sm:hidden") + "</button>" +
      '<button type="button" data-bp-delete="' + kind + '" data-id="' + item.id + '" aria-label="Delete ' + esc(label) + '" class="' + PILL_DELETE + '">' +
      '<span class="max-sm:hidden">Delete</span>' + img("trash", "size-5 sm:hidden") + "</button>" +
      "</span>"
    );
  }

  /** Owner / role widget: avatar + name + share / role (Figma Widget, 340 wide on desktop, full width on phones). */
  function personWidget(kind, item, i) {
    var sub = kind === "owner" ? (item.share ? item.share + "%" : "") : item.role;
    return (
      '<li class="' + WIDGET + ' p-2 sm:w-85">' +
      '<span class="flex min-w-0 flex-1 items-center gap-3">' +
      '<span aria-hidden="true" class="flex size-10 shrink-0 items-center justify-center rounded-full ' + AVATAR[i % 2] + ' text-base/6 text-white">' + esc(initials(item.name)) + "</span>" +
      '<span class="flex min-w-0 flex-col"><span class="truncate type-label-large text-default" title="' + esc(item.name) + '">' + esc(item.name) + "</span>" +
      '<span class="truncate type-label text-tertiary">' + esc(sub) + "</span></span></span>" +
      widgetActions(kind, item, item.name) +
      "</li>"
    );
  }

  /** Text widget (expense / competitor / marketing): the item's tags joined. */
  function textWidget(kind, item) {
    var text = item.tags.join(", ");
    return (
      '<li class="' + WIDGET + ' py-2 pr-2 pl-4 sm:w-auto sm:max-w-full">' +
      '<span class="min-w-0 flex-1 type-label-large text-default max-sm:line-clamp-2 sm:max-w-sm sm:truncate" title="' + esc(text) + '">' + esc(text) + "</span>" +
      widgetActions(kind, item, text) +
      "</li>"
    );
  }

  function addPill(kind, text) {
    return (
      '<li><button type="button" data-bp-add="' + kind + '" class="' + ADD_PILL + '">' +
      '<span class="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-gray-300 transition-colors group-hover/add:border-blue-400 dark:border-white/15 dark:group-hover/add:border-blue-400/60">' + img("user-add") + "</span>" +
      esc(text) + "</button></li>"
    );
  }

  function addLink(kind, text) {
    return '<li><button type="button" data-bp-add="' + kind + '" class="' + BTN("link", "md", "gap-2 py-2.25") + '">' + img("plus") + esc(text) + "</button></li>";
  }

  function people(kind, label, list, addText) {
    var id = "bp-l-" + kind;
    return (
      '<div class="flex min-w-0 flex-col gap-2.5">' +
      '<p id="' + id + '" class="' + LABEL + '">' + esc(label) + "</p>" +
      '<ul role="list" aria-labelledby="' + id + '" class="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center">' +
      list.map(function (it, i) { return personWidget(kind, it, i); }).join("") +
      addPill(kind, addText) +
      "</ul></div>"
    );
  }

  function items(kind, label, hint, list, addText, max) {
    var id = "bp-l-" + kind;
    return (
      '<div class="flex min-w-0 flex-col gap-2.5">' +
      question(id, label, hint) +
      '<ul role="list" aria-labelledby="' + id + '" class="flex flex-col items-start gap-4 sm:flex-row sm:flex-wrap sm:items-center">' +
      list.map(function (it) { return textWidget(kind, it); }).join("") +
      (max && list.length >= max ? "" : addLink(kind, addText)) +
      "</ul></div>"
    );
  }

  /* ---------- steps ---------- */

  var SELL = [{ value: "products", label: "Products", icon: "color-swatch" }, { value: "services", label: "Services", icon: "users" }, { value: "others", label: "Others", icon: "view-grid-add" }];
  var CHANNELS = [{ value: "in-store", label: "In-store", icon: "home" }, { value: "online", label: "Online", icon: "shopping-cart" }, { value: "others", label: "Others", icon: "view-grid-add" }];
  var BUYERS = [{ value: "adults", label: "Adults" }, { value: "teens", label: "Teens" }, { value: "children", label: "Children" }, { value: "infants", label: "Infants" }];
  var FOR = [{ value: "business", label: "Business", icon: "office-building" }, { value: "personal", label: "Personal", icon: "user" }];
  var SIZES = [{ value: "big", label: "Big Business" }, { value: "medium", label: "Medium Business" }, { value: "small", label: "Small Business" }];
  var TACTICS = [
    { value: "email", label: "Email", icon: "mail" }, { value: "online-ads", label: "Online ads", icon: "desktop-computer" },
    { value: "social", label: "Social media", icon: "speakerphone" }, { value: "print", label: "Print ads", icon: "printer" },
    { value: "phone", label: "Phone call", icon: "phone" }, { value: "others", label: "Others", icon: "view-grid-add" },
  ];
  var COL3 = "@2xl:grid-cols-3 @2xl:gap-6";
  var COL2 = "@lg:grid-cols-2 @lg:gap-6";

  // Only Step 1 has a drawn error state (5448:383525); the other steps stay optional (TODO(confirm)).
  var REQUIRED = { sell: 1, industry: 1, productKinds: 1, productWhy: 1 };
  function required(key) {
    return st.step === 1 && !!REQUIRED[key];
  }

  var TITLES = [
    "", "Let’s talk about your business", "Let’s talk about your business’s revenue & expenses", "Let’s talk about your customers",
    "Let’s talk about your competitors", "Let’s talk about marketing",
  ];

  function stepBody(n) {
    var c = o.cfg || {};
    if (n === 1) {
      return (
        tiles("sell", "What do you sell?", "", SELL, COL3) +
        selectField("industry", "Select your product industry", c.industries || [], "Select industry") +
        '<div class="grid grid-cols-1 gap-8 @2xl:grid-cols-2 @2xl:gap-6">' +
        textArea("productKinds", "What kind of products do you sell?", "h-31") +
        textArea("productWhy", "Why do your customers like your product more than others?", "h-31") +
        "</div>" +
        sectionHeader("Key Business Roles") +
        people("owner", "Current ownership structure", st.owners, "Add Another Owner") +
        people("role", "Other key roles for your business", st.roles, "Add Another Role")
      );
    }
    if (n === 2) {
      return (
        tiles("revenue", "What are your revenue streams?", "(select all that apply)", CHANNELS, COL3) +
        '<div class="grid grid-cols-1 gap-5 @2xl:grid-cols-2 @2xl:gap-6">' +
        selectField("inStoreRange", "Estimated in-store sales", c.salesRanges || [], "Select a range") +
        selectField("onlineRange", "Estimated online sales", c.salesRanges || [], "Select a range") +
        "</div>" +
        sectionHeader("Key Expenses") +
        items("expense", "What are your business expenses?", "(Add up to 5 key expenses for your business)", st.expenses, "Add Another Expense", 5)
      );
    }
    if (n === 3) {
      return (
        tiles("buyers", "Who will be buying your products?", "(select all that apply)", BUYERS, "@lg:grid-cols-2 @lg:gap-6 @3xl:grid-cols-4") +
        tiles("productsFor", "What are these products for?", "(select all that apply)", FOR, COL2) +
        '<div class="grid grid-cols-1 gap-5 @3xl:grid-cols-3 @3xl:gap-6">' +
        selectField("demographic", "What is key demographic?", c.demographics || [], "Select a demographic") +
        selectField("location", "What is key geographic location?", c.locations || [], "Select a location") +
        selectField("customerIndustry", "What is your customer’s main industry?", c.industries || [], "Select customer’s industry") +
        "</div>" +
        textArea("reason", "What is the reason for their purchase?", "h-26")
      );
    }
    if (n === 4) {
      return (
        tiles("competitorTypes", "Type of competitors", "(select all that apply)", SIZES, COL3) +
        tiles("competitorChannels", "What type of business", "(select all that apply)", CHANNELS, COL3) +
        sectionHeader("Key Competitors") +
        // Figma reads "Add Another Competitors" (desktop) / "Add Another expense" (phone): Andrian 2026-12-07 → "Add Another Competitor".
        items("competitor", "Who are your competitors?", "(Add up to 5 competitors)", st.competitors, "Add Another Competitor", 5)
      );
    }
    return (
      tiles("tactics", "What are your key marketing tactics?", "(select all that apply)", TACTICS, "@lg:grid-cols-2 @lg:gap-6 @3xl:grid-cols-3 @6xl:grid-cols-6") +
      // Figma 164:97834 / 1473:740214 both read "Add Another expense" here (TODO(confirm)).
      items("marketing", "What are the other types of marketing you might use?", "", st.marketing, "Add Another Expense")
    );
  }

  function stepHtml(n) {
    var list = [];
    for (var i = 1; i <= STEPS; i += 1) {
      var s = i < n ? "done" : i === n ? "current" : "next";
      list.push('<li class="flex"' + (s === "current" ? ' aria-current="step"' : "") + '><span class="sr-only">Step ' + i + (s === "done" ? ", completed" : s === "current" ? ", current" : "") + "</span>" + bullet(s) + "</li>");
    }
    return (
      '<div class="@container flex flex-col gap-6 px-4 py-6 sm:p-6">' +
      '<div class="flex flex-col gap-4">' +
      '<div class="flex items-center gap-8"><p class="type-label text-default">Step ' + n + " of " + STEPS + "</p>" +
      '<ol aria-label="Progress" class="flex items-center gap-2.5">' + list.join("") + "</ol></div>" +
      '<div class="flex flex-col gap-6"><h3 id="bp-step-title" tabindex="-1" class="text-2xl/8 font-bold text-gray-800 focus:outline-none dark:text-white">' + esc(TITLES[n]) + "</h3>" +
      '<div class="h-px bg-gray-200 dark:bg-white/10"></div></div>' +
      "</div>" +
      '<div class="flex flex-col gap-8 pb-6">' + stepBody(n) + "</div>" +
      "</div>"
    );
  }

  function introHtml() {
    return (
      '<div class="flex min-h-full flex-col items-center justify-between gap-12 px-4 py-6 sm:justify-center sm:p-6">' +
      '<div class="flex w-full max-w-170 flex-col items-center gap-5 text-center">' +
      img("doc-intro", "size-12", 48) +
      '<h3 id="bp-step-title" tabindex="-1" class="flex flex-col gap-1.5 text-lg/7 text-gray-800 focus:outline-none sm:flex-row sm:gap-1.25 sm:text-2xl/8 dark:text-white">' +
      '<span class="font-bold">How to write a business plan:</span><span class="font-normal">A step-by-step guide</span></h3>' +
      '<p class="type-body text-gray-600 dark:text-gray-300">A good business plan guides you through each stage of starting and managing your business. You’ll use your business plan as a roadmap for how to structure, run, and grow your new business. It’s a way to think through the key elements of your business.</p>' +
      '<p class="w-full rounded-md bg-gray-50 p-4 text-left type-body text-gray-600 dark:bg-white/5 dark:text-gray-300">Business plans can help you get funding or bring on new business partners. Investors want to feel confident they’ll see a return on their investment. Your business plan is the tool you’ll use to convince people that working with you — or investing in your company — is a smart choice.</p>' +
      "</div>" +
      '<button type="button" data-bp-go="1" class="' + o.ui.BTN_BIG + ' sm:w-111.5">Get Started Now' + o.ui.ICON.chevronRight + "</button>" +
      "</div>"
    );
  }

  function doneHtml() {
    var name = o.business || "your business";
    return (
      '<div class="flex min-h-full items-center justify-center px-4 py-6 sm:p-6">' +
      '<div class="flex w-full max-w-271 items-start gap-12 rounded-xl bg-gray-50 p-4 sm:p-8 dark:bg-white/5">' +
      '<img src="' + ASSETS + "illustration-laptop.svg" + V + '" alt="" width="344" height="319" class="mt-20 -mb-20 hidden h-79.75 w-86 shrink-0 lg:block" />' +
      '<div class="flex min-w-0 flex-1 flex-col gap-6 sm:gap-9">' +
      '<div class="flex flex-col gap-3 sm:flex-row sm:items-center">' +
      '<span class="flex items-center gap-2 sm:contents">' + img("flag", "size-7 sm:size-13.5", 54) +
      '<h3 id="bp-step-title" tabindex="-1" class="text-xl/8 font-semibold text-default focus:outline-none sm:hidden">You did it!</h3></span>' +
      '<span class="flex min-w-0 flex-col items-start gap-0.5">' +
      '<span aria-hidden="true" class="text-xl/8 font-semibold text-default max-sm:hidden">You did it!</span>' +
      '<span role="status" class="inline-flex max-w-full rounded-full bg-green-100 px-2.5 py-0.5 text-xs/4 font-medium text-green-800 dark:bg-green-400/10 dark:text-green-400">' +
      "A lean business plan has been created<span class=\"max-sm:hidden\">&nbsp;for " + esc(name) + "</span>.</span></span></div>" +
      '<div class="flex flex-col gap-1"><h4 class="text-lg/6 font-medium text-default">Your lean business plan</h4>' +
      '<p class="type-body text-tertiary">This type of plan is high-level focus, fast to write, and contains key elements only. Some lenders and investors may ask for more information. If you would like to create a traditional business plan, use this plan as a guide and add more detail to each section.</p></div>' +
      '<div class="flex items-center justify-between gap-6 sm:justify-start">' +
      '<button type="button" data-bp-download class="' + BTN("secondary", "xl", "max-sm:flex-1") + '">' + img("download") + '<span>Download<span class="max-sm:hidden"> your Business Plan</span></span></button>' +
      '<button type="button" data-bp-review class="' + BTN("link", "xl") + '"><span>Review<span class="max-sm:hidden"> my Business Plan</span></span></button>' +
      "</div>" +
      '<div class="flex items-center gap-3">' +
      '<div class="' + o.ui.TOGGLE + '">' +
      '<span class="size-5 rounded-full bg-white shadow-xs ring-1 ring-gray-900/5 transition-transform duration-200 ease-in-out group-has-checked:translate-x-5 motion-reduce:transition-none"></span>' +
      '<input type="checkbox" role="switch" id="bp-profile" data-bp-profile' + (st.addToProfile ? " checked" : "") + ' aria-labelledby="bp-profile-label" class="absolute inset-0 size-full cursor-pointer appearance-none focus:outline-hidden" />' +
      "</div>" +
      '<label id="bp-profile-label" for="bp-profile" class="cursor-pointer ' + LABEL + '">Add this business plan to my data profile</label>' +
      "</div>" +
      "</div></div></div>"
    );
  }

  function footerHtml(n) {
    if (n === 0) return '<div aria-hidden="true" class="hidden h-21 shrink-0 border-t border-gray-200 sm:block dark:border-white/10"></div>';
    if (n === 6) {
      return (
        '<div class="flex shrink-0 flex-col-reverse gap-4 border-t border-gray-200 px-4 pt-5 pb-8 sm:flex-row sm:justify-between sm:px-6 sm:pb-5 dark:border-white/10">' +
        '<button type="button" data-bp-close class="' + BTN("secondary", "xl", "w-full sm:w-50") + '">Back to Dashboard</button>' +
        '<button type="button" data-bp-done class="' + BTN("primary", "xl", "w-full sm:w-50") + '">Done</button>' +
        "</div>"
      );
    }
    var last = n === STEPS;
    return (
      '<div class="grid shrink-0 grid-cols-2 gap-4 border-t border-gray-200 px-4 pt-5 pb-8 sm:flex sm:justify-between sm:px-6 sm:pb-5 dark:border-white/10">' +
      '<button type="button" data-bp-go="' + (n - 1) + '" class="' + BTN("secondary", "xl", "w-full sm:w-50") + '">' + CHEVRON_LEFT + "Back</button>" +
      (last
        ? '<button type="button" data-bp-create class="' + BTN("primary", "xl", "w-full sm:w-50") + '"><span class="max-sm:hidden">Create Business Plan</span><span class="sm:hidden">Create</span></button>'
        : '<button type="button" data-bp-go="' + (n + 1) + '" class="' + BTN("primary", "xl", "w-full sm:w-50") + '">Next' + o.ui.ICON.chevronRight.replace('class="size-5"', 'class="size-5 max-sm:hidden"') + "</button>") +
      "</div>"
    );
  }

  /* ---------- render ---------- */

  function render(focusTitle) {
    if (!dialog) return;
    var n = st.step;
    var body = dialog.querySelector("[data-ob-modal-body]");
    var foot = dialog.querySelector("[data-bp-foot]");
    var scroller = body.querySelector("[data-bp-scroll]");
    var keepScroll = !focusTitle && scroller ? scroller.scrollTop : 0;
    body.innerHTML = '<div data-bp-scroll class="min-h-0 flex-1 overflow-y-auto">' + (n === 0 ? introHtml() : n === 6 ? doneHtml() : stepHtml(n)) + "</div>";
    foot.innerHTML = footerHtml(n);
    bindSelects();
    var sc = body.querySelector("[data-bp-scroll]");
    sc.scrollTop = keepScroll;
    if (focusTitle) {
      var t = dialog.querySelector("#bp-step-title");
      if (t) t.focus({ preventScroll: true });
    }
  }

  function bindSelects() {
    dialog.querySelectorAll("el-select[data-bp-select]").forEach(function (sel) {
      sel.addEventListener("change", function () {
        var key = sel.getAttribute("data-bp-select");
        st[key] = sel.value;
        save();
        var btn = sel.querySelector("button");
        if (btn && btn.getAttribute("aria-invalid") === "true") {
          btn.removeAttribute("aria-invalid");
          var err = document.getElementById(btn.id + "-error");
          if (err) err.remove();
        }
      });
    });
  }

  function stepValid() {
    if (st.step !== 1) return true;
    return st.sell.length > 0 && !!st.industry && !!String(st.productKinds).trim() && !!String(st.productWhy).trim();
  }

  function go(n) {
    if (n > st.step && st.step >= 1 && !stepValid()) {
      showErrors = true;
      render(false);
      var bad = dialog.querySelector('[aria-invalid="true"]');
      if (bad) {
        bad.focus({ preventScroll: true });
        bad.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }
      return;
    }
    showErrors = false;
    st.step = Math.max(0, Math.min(6, n));
    save();
    render(true);
  }

  /* ---------- item dialogs (stacked over the wizard) ---------- */

  var KINDS = {
    owner: { list: "owners", add: "Add Another Owner", edit: "Edit structure", icon: "add-user-duotone", fields: [["name", "Name", "Gary Widget"], ["share", "Share of Ownership", "50%"]] },
    role: { list: "roles", add: "Add Another Role", edit: "Edit role", icon: "add-user-duotone", fields: [["name", "Name", "Gary Widget"], ["role", "Role", "Lead Fabricator"]] },
    expense: { list: "expenses", title: "What are your business expenses?", short: "Business expenses", icon: "wallet-duotone" },
    competitor: { list: "competitors", title: "Who are your competitors?", short: "Competitors", icon: "file-duotone" },
    marketing: { list: "marketing", title: "What are the other types of marketing you might use?", short: "Other marketing", icon: "file-duotone" },
  };

  function find(kind, id) {
    return st[KINDS[kind].list].filter(function (x) { return x.id === id; })[0] || null;
  }

  function itemHeader(id, icon, title, short) {
    return (
      '<div class="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-gray-200 pr-4 pl-6 dark:border-white/10">' +
      '<div class="flex min-w-0 items-center gap-2.5">' + img(icon, "size-6", 24) +
      '<h2 id="' + id + '" class="truncate text-lg/6 font-medium text-default">' +
      (short ? '<span class="max-sm:hidden">' + esc(title) + '</span><span class="sm:hidden">' + esc(short) + "</span>" : esc(title)) + "</h2></div>" +
      '<span class="flex size-10 shrink-0 items-center justify-center">' + M().closeButton("data-ob-modal-close") + "</span>" +
      "</div>"
    );
  }

  function itemFooter(formId, saveDisabled) {
    return (
      '<div class="grid grid-cols-2 gap-6 border-t border-gray-200 px-6 py-5 dark:border-white/10">' +
      '<button type="button" data-ob-modal-close class="' + BTN("secondary", "xl", "w-full") + '">Cancel</button>' +
      '<button type="submit" form="' + formId + '" data-bp-item-save' + (saveDisabled ? " disabled" : "") + ' class="' + BTN("primary", "xl", "w-full") + '">Save</button>' +
      "</div>"
    );
  }

  /** Owner / role: two text fields; errors "Name is required" / "<Field> is required" (5450:398185 / 5450:398177). */
  function openPerson(kind, id, withErrors) {
    var k = KINDS[kind];
    var item = id ? find(kind, id) : null;
    var title = item ? k.edit : k.add;
    var fields = k.fields.map(function (f) {
      var fid = "bp-item-" + f[0];
      var v = item ? item[f[0]] : "";
      if (f[0] === "share" && v) v = v + "%";
      return (
        '<div class="flex flex-col gap-2"><div class="flex flex-col gap-1">' +
        '<label for="' + fid + '" class="' + LABEL + '">' + esc(f[1]) + "</label>" +
        '<input id="' + fid + '" data-bp-field="' + f[0] + '" type="text" autocomplete="off"' + (f[0] === "share" ? ' inputmode="numeric"' : "") +
        ' value="' + esc(v) + '" placeholder="' + esc(f[2]) + '" aria-invalid="false" aria-describedby="' + fid + '-error" class="' + F().INPUT + '" /></div>' +
        '<p id="' + fid + '-error" class="hidden ' + F().ERROR_TEXT + '"></p></div>'
      );
    }).join("");
    var bd = M().open(
      '<form id="bp-item-form" novalidate class="flex flex-col gap-6 p-6">' + fields + "</form>",
      "bp-item-title",
      {
        stack: true, bare: true,
        panelClass: "relative flex w-full max-w-md flex-col overflow-hidden rounded-lg bg-white shadow-xl dark:bg-gray-900 dark:ring-1 dark:ring-white/10",
        header: itemHeader("bp-item-title", k.icon, title),
        footer: itemFooter("bp-item-form"),
      }
    );
    var form = bd.querySelector("#bp-item-form");
    var inputs = form.querySelectorAll("[data-bp-field]");
    function check(input) {
      var label = k.fields.filter(function (f) { return f[0] === input.getAttribute("data-bp-field"); })[0][1];
      var ok = !!input.value.replace(/%/g, "").trim();
      F().setError(input, !ok, document.getElementById(input.id + "-error"), ok ? "" : label + " is required");
      return ok;
    }
    inputs.forEach(function (input) {
      input.addEventListener("input", function () {
        if (input.getAttribute("data-bp-field") === "share") {
          var n = input.value.replace(/[^\d]/g, "").slice(0, 3);
          if (n && Number(n) > 100) n = "100";
          input.value = n;
        }
        if (input.getAttribute("aria-invalid") === "true") check(input);
      });
      input.addEventListener("blur", function () {
        if (input.getAttribute("data-bp-field") === "share" && input.value) input.value = input.value.replace(/%/g, "") + "%";
      });
      input.addEventListener("focus", function () {
        if (input.getAttribute("data-bp-field") === "share") input.value = input.value.replace(/%/g, "");
      });
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var ok = Array.prototype.map.call(inputs, check).every(Boolean);
      if (!ok) {
        var bad = form.querySelector('[aria-invalid="true"]');
        if (bad) M().revealField(bad, document.getElementById(bad.id + "-error"));
        return;
      }
      var v = {};
      inputs.forEach(function (i) { v[i.getAttribute("data-bp-field")] = i.value.replace(/%/g, "").trim(); });
      if (item) Object.assign(item, v);
      else st[k.list].push(Object.assign({ id: uid() }, v));
      save();
      M().close();
      render(false);
    });
    if (withErrors) form.dispatchEvent(new Event("submit", { cancelable: true }));
    else setTimeout(function () { inputs[0].focus(); }, 60);
  }

  /** Expense / competitor / marketing: tag box (Figma 1456:351331): gray chips with an × + a text input; Enter or ","
   *  adds, Backspace on an empty input removes the last chip. Save stays disabled while the box is empty. */
  function openTags(kind, id) {
    var k = KINDS[kind];
    var item = id ? find(kind, id) : null;
    var tags = item ? item.tags.slice() : [];
    var bd = M().open(
      '<form id="bp-item-form" novalidate class="p-6">' +
      '<div data-bp-tags class="flex min-h-24 cursor-text flex-wrap content-start items-center gap-x-2 gap-y-3 rounded-md bg-white p-4 shadow-xs outline-1 -outline-offset-1 outline-gray-300 hover:outline-gray-400 has-focus-visible:outline-2 has-focus-visible:-outline-offset-2 has-focus-visible:outline-blue-600 dark:bg-white/5 dark:outline-white/10 dark:hover:outline-white/20 dark:has-focus-visible:outline-blue-500"></div>' +
      "</form>",
      "bp-item-title",
      {
        stack: true, bare: true,
        panelClass: "relative flex w-full max-w-150 flex-col overflow-hidden rounded-lg bg-white shadow-xl dark:bg-gray-900 dark:ring-1 dark:ring-white/10",
        header: itemHeader("bp-item-title", k.icon, k.title, k.short),
        footer: itemFooter("bp-item-form", !tags.length),
      }
    );
    var box = bd.querySelector("[data-bp-tags]");
    var saveBtn = bd.querySelector("[data-bp-item-save]");
    var input;
    function draw(focus) {
      box.innerHTML = tags.map(function (t, i) {
        return (
          '<span class="inline-flex max-w-full items-center gap-0.5 rounded-full bg-gray-100 py-0.5 pr-1.25 pl-2.5 type-body-large text-gray-800 dark:bg-white/10 dark:text-gray-200">' +
          '<span class="truncate">' + esc(t) + "</span>" +
          '<button type="button" data-bp-tag-remove="' + i + '" class="cursor-pointer rounded-full p-px text-gray-400 hover:bg-gray-200 hover:text-gray-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:bg-white/15 dark:hover:text-gray-300 dark:focus-visible:outline-blue-400">' +
          '<span class="sr-only">Remove ' + esc(t) + "</span>" + X14 + "</button></span>"
        );
      }).join("") +
        // TODO(confirm): typing a new item is not drawn; placeholder only while the box is empty.
        '<input type="text" data-bp-tag-input autocomplete="off" aria-label="' + esc(k.title) + '"' + (tags.length ? "" : ' placeholder="Type and press Enter"') +
        ' class="min-w-32 flex-1 border-0 bg-transparent p-0 py-0.5 type-body-large text-default placeholder:text-gray-400 focus:ring-0 focus:outline-none dark:placeholder:text-gray-500" />';
      input = box.querySelector("[data-bp-tag-input]");
      saveBtn.disabled = !tags.length && !input.value.trim();
      if (focus) input.focus();
    }
    function commit() {
      var v = input.value.replace(/,/g, " ").trim();
      if (v) { tags.push(v); draw(true); }
    }
    box.addEventListener("click", function (e) {
      var rm = e.target.closest("[data-bp-tag-remove]");
      if (rm) { tags.splice(Number(rm.getAttribute("data-bp-tag-remove")), 1); draw(true); return; }
      if (e.target === box) input.focus();
    });
    box.addEventListener("keydown", function (e) {
      if (e.target !== input) return;
      if (e.key === "Enter" || e.key === ",") { e.preventDefault(); commit(); }
      else if (e.key === "Backspace" && !input.value && tags.length) { tags.pop(); draw(true); }
    });
    box.addEventListener("input", function () { saveBtn.disabled = !tags.length && !input.value.trim(); });
    bd.querySelector("#bp-item-form").addEventListener("submit", function (e) {
      e.preventDefault();
      commit();
      if (!tags.length) return;
      if (item) item.tags = tags.slice();
      else st[k.list].push({ id: uid(), tags: tags.slice() });
      save();
      M().close();
      render(false);
    });
    draw(false);
    setTimeout(function () { input.focus(); }, 60);
  }

  function openItem(kind, id, withErrors) {
    if (kind === "owner" || kind === "role") openPerson(kind, id, withErrors);
    else openTags(kind, id);
  }

  /* ---------- Done: download / review ---------- */

  function labelOf(list, value) {
    var x = (list || []).filter(function (i) { return i.value === value; })[0];
    return x ? x.label : "";
  }

  function planText() {
    var c = o.cfg || {};
    function pick(list, values) { return values.map(function (v) { return labelOf(list, v); }).filter(Boolean).join(", "); }
    var lines = [
      "Lean business plan — " + (o.business || ""), "",
      "BUSINESS", "What we sell: " + pick(SELL, st.sell), "Industry: " + labelOf(c.industries, st.industry),
      "Products: " + st.productKinds, "Why customers choose us: " + st.productWhy,
      "Owners: " + st.owners.map(function (x) { return x.name + (x.share ? " (" + x.share + "%)" : ""); }).join(", "),
      "Key roles: " + st.roles.map(function (x) { return x.name + (x.role ? " (" + x.role + ")" : ""); }).join(", "), "",
      "REVENUE & EXPENSES", "Revenue streams: " + pick(CHANNELS, st.revenue),
      "Estimated in-store sales: " + labelOf(c.salesRanges, st.inStoreRange), "Estimated online sales: " + labelOf(c.salesRanges, st.onlineRange),
      "Key expenses: " + st.expenses.map(function (x) { return x.tags.join(", "); }).join("; "), "",
      "CUSTOMERS", "Buyers: " + pick(BUYERS, st.buyers), "Products for: " + pick(FOR, st.productsFor),
      "Key demographic: " + labelOf(c.demographics, st.demographic), "Key location: " + labelOf(c.locations, st.location),
      "Customers' industry: " + labelOf(c.industries, st.customerIndustry), "Reason for purchase: " + st.reason, "",
      "COMPETITORS", "Types: " + pick(SIZES, st.competitorTypes), "Channels: " + pick(CHANNELS, st.competitorChannels),
      "Key competitors: " + st.competitors.map(function (x) { return x.tags.join(", "); }).join("; "), "",
      "MARKETING", "Tactics: " + pick(TACTICS, st.tactics), "Other marketing: " + st.marketing.map(function (x) { return x.tags.join(", "); }).join("; "),
    ];
    return lines.join("\n") + "\n";
  }

  function download() {
    var blob = new Blob([planText()], { type: "text/plain" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "lean-business-plan.txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function review() {
    var url = URL.createObjectURL(new Blob([planText()], { type: "text/plain" }));
    window.open(url, "_blank", "noopener");
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  /* ---------- events ---------- */

  function onClick(e) {
    var t = e.target.closest("button, input");
    if (!t || !dialog.contains(t)) return;
    if (t.hasAttribute("data-bp-go")) { go(Number(t.getAttribute("data-bp-go"))); return; }
    if (t.hasAttribute("data-bp-add")) { openItem(t.getAttribute("data-bp-add")); return; }
    if (t.hasAttribute("data-bp-edit")) { openItem(t.getAttribute("data-bp-edit"), t.getAttribute("data-id")); return; }
    if (t.hasAttribute("data-bp-delete")) {
      var kind = t.getAttribute("data-bp-delete");
      var list = st[KINDS[kind].list];
      var i = list.indexOf(find(kind, t.getAttribute("data-id")));
      if (i !== -1) list.splice(i, 1);
      save();
      render(false);
      var next = dialog.querySelector('[data-bp-add="' + kind + '"]');
      if (next) next.focus();
      return;
    }
    if (t.hasAttribute("data-bp-create")) {
      // Loading state while the plan is "generated" (not drawn: spinner in the button, dialog busy).
      backdrop.setAttribute("data-busy", "");
      t.disabled = true;
      t.setAttribute("aria-busy", "true");
      t.innerHTML = o.ui.ICON.spinner + '<span class="max-sm:hidden">Create Business Plan</span><span class="sm:hidden">Create</span>';
      setTimeout(function () {
        backdrop.removeAttribute("data-busy");
        go(6);
      }, 900);
      return;
    }
    if (t.hasAttribute("data-bp-download")) { download(); return; }
    if (t.hasAttribute("data-bp-review")) { review(); return; }
    if (t.hasAttribute("data-bp-close")) { M().close(); return; }
    if (t.hasAttribute("data-bp-done")) {
      if (st.addToProfile && o.onCreate) {
        var text = planText();
        o.onCreate({ name: "Lean business plan.pdf", size: Math.max(2048, text.length * 8), type: "PDF" });
      }
      st.step = 0; // next Get Started Now starts at the guide again, answers kept
      save();
      M().close();
    }
  }

  function onChange(e) {
    var t = e.target;
    if (t.hasAttribute("data-bp-check")) {
      var key = t.getAttribute("data-bp-check");
      var list = st[key];
      var i = list.indexOf(t.value);
      if (t.checked && i === -1) list.push(t.value);
      if (!t.checked && i !== -1) list.splice(i, 1);
      save();
      if (showErrors && list.length) {
        dialog.querySelectorAll('[data-bp-check="' + key + '"]').forEach(function (c) { c.removeAttribute("aria-invalid"); c.removeAttribute("aria-describedby"); });
      }
      return;
    }
    if (t.hasAttribute("data-bp-profile")) { st.addToProfile = t.checked; save(); }
  }

  function onInput(e) {
    var t = e.target;
    if (!t.hasAttribute("data-bp-text")) return;
    var key = t.getAttribute("data-bp-text");
    st[key] = t.value;
    save();
    if (t.getAttribute("aria-invalid") === "true" && t.value.trim()) {
      t.setAttribute("aria-invalid", "false");
      var help = document.getElementById(t.id + "-help");
      if (help) { help.className = F().HELPER; help.textContent = "Provide a short description of your product line, preferably 1 or 2 sentences."; }
    }
  }

  /* ---------- open ---------- */

  function open(options) {
    o = options;
    var demo = o.at != null;
    st = demo ? Object.assign(o.state, demoState(o.at === "error"), { step: 0 }) : prepare(o.state);
    if (demo) st.step = o.at === "error" ? 1 : Number(o.at) || 0;
    showErrors = o.at === "error";
    if (demo) save();
    // Full-size wizard (Figma 1340x924 at 1440x1024 = 50px around; phones full screen). rounded-lg in every state (CLAUDE.md 6).
    backdrop = M().open("", "bp-wiz-title", {
      bare: true,
      panelClass:
        "relative flex h-dvh w-screen flex-col overflow-hidden rounded-lg bg-white shadow-xl max-sm:-mx-4 max-sm:-my-6 " +
        "sm:mx-8 sm:h-[calc(100dvh-6rem)] sm:max-h-231 sm:w-full sm:max-w-335 dark:bg-gray-900 dark:ring-1 dark:ring-white/10",
      header:
        '<div class="flex shrink-0 items-center justify-between gap-2 border-b border-gray-200 py-2 pr-4 pl-6 sm:h-16 sm:py-0 dark:border-white/10">' +
        '<div class="flex min-w-0 items-center gap-2.5">' + img("file-duotone", "size-6", 24) +
        '<h2 id="bp-wiz-title" class="truncate text-base/6 font-medium text-default sm:text-lg/6">Business Plan Creation</h2></div>' +
        '<span class="flex size-10 shrink-0 items-center justify-center">' + M().closeButton("data-ob-modal-close") + "</span></div>",
      footer: '<div data-bp-foot class="contents"></div>',
    });
    dialog = backdrop.querySelector("[data-ob-modal-dialog]");
    dialog.addEventListener("click", onClick);
    dialog.addEventListener("change", onChange);
    dialog.addEventListener("input", onInput);
    render(false);
    setTimeout(function () {
      var t = dialog && dialog.querySelector("#bp-step-title");
      if (t) t.focus({ preventScroll: true });
      if (showErrors) go(2); // demo "error": Next on an empty Step 1 shows the drawn errors
      if (o.sub) {
        var sub = String(o.sub).split("-");
        var first = sub[0] === "edit" ? st[KINDS[sub[1]].list][0] : null;
        openItem(sub[0] === "edit" ? sub[1] : sub[0], first ? first.id : null, sub[1] === "error");
      }
    }, 80);
    // OBModal has no close callback: watch the wizard backdrop leave the page.
    var obs = new MutationObserver(function () {
      if (backdrop && !backdrop.isConnected) {
        obs.disconnect();
        backdrop = null;
        dialog = null;
        if (o.onClose) o.onClose();
      }
    });
    obs.observe(document.body, { childList: true });
  }

  window.SEBusinessPlanWizard = { open: open };
})();
