(function () {
  "use strict";

  // Figma "[REVIEW] Vendor Profile" › Vendor Profile - II › Business (8678:7011).
  // Renders the profile of a vendor from the Vendors table
  // (src/data/vendors-network.json); the rows share profileDefaults.

  var ASSETS = "../../../src/assets/vendor-profile/";
  var DATA_PATHS = [
    "../../../src/data/vendors-network.json",
    "/src/data/vendors-network.json",
    "./src/data/vendors-network.json",
  ];
  var STATUS_KEY = "sx_vendor_network_overrides_v1";
  var PREFS_KEY = "sx_vendor_profile_prefs_v1";
  var DEFAULT_VENDOR = "likangs-bakery";

  // TCDM-5321 concept (Global Party Data Sharing, delivery method 3 = SMART Hub vendor tab).
  // A vendor with `globalParty: { xref: true, hasUpdates: true }` in vendors-network.json shows the
  // "updated data" alert; Access opens #vp-gd-dialog. Global data never overrides Local on its own.
  // Demo URL params: ?globaldata=on (alert on any vendor) · off (hide it) · reset (forget enabled vendors).
  var GLOBAL_DATA_KEY = "sx_vendor_global_data_v1"; // sessionStorage: { [vendorId]: { plan, at } }
  // Service history (enable / plan change / cancel) per vendor; kept apart so it survives Cancel. Reset Demo clears it.
  var GD_EVENTS_KEY = "sx_vp_gd_events_v1"; // sessionStorage: { [vendorId]: [{ at, title, text, demo? }] }
  // "Set as current" state per vendor, kept apart from the access record so Cancel keeps the applied values, their
  // Updated pills and their history (Andrian 2026-12-21). Only Undo / Reset Demo change it.
  var GD_APPLIED_KEY = "sx_vp_gd_applied_v1"; // { [vendorId]: { applied, appliedFieldAt, appliedAt, history, badgeSim } }
  function readAppliedAll() {
    try {
      return JSON.parse(window.sessionStorage.getItem(GD_APPLIED_KEY) || "{}") || {};
    } catch (e) {
      return {};
    }
  }
  function writeAppliedAll(all) {
    try {
      window.sessionStorage.setItem(GD_APPLIED_KEY, JSON.stringify(all));
    } catch (e) {
      // Private mode.
    }
  }
  function gdAppliedRec() {
    return (state.vendor && readAppliedAll()[state.vendor.id]) || {};
  }
  // PLACEHOLDER amounts — Finance / Product set the final pricing. TODO(confirm)
  var GLOBAL_DATA_PRICING = {
    access: 49, // one-time access fee, always applies
    subscription: 29, // per month, all linked vendors
    flat: 9, // per update (Andrian 2026-12-18; was per vendor)
  };
  var GLOBAL_DATA_PLANS = {
    // note = [before, recurring (emphasised), after]; recurring "" when the plan has no repeat charge.
    subscription: { label: "Subscription", note: ["Then ", "$29.00 per month", "."] },
    flat: { label: "Flat Fee", note: ["Then ", "$9.00 per update", "."] }, // TODO(confirm)
  };
  var globalDataMode = ""; // "", "on" or "off" from ?globaldata=
  // Concept variants for the in-card indicator (Cristian's Figma comment, 2026-12-18), ?gdv=a|b|c|old:
  // a = blurred new value under the current one, b = current | updated side by side,
  // c = "Updated" badge + blurred chip, d = a's strip + c's badge + a's line under the value,
  // e = c's header + c's badge + a's line under the value, old = the first concept (alert above the cards).
  var GD_VARIANTS = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "old"];
  // F = side by side (Cristian 2026-12-18, default), E = by field; the others stay reachable by ?gdv= for comparison.
  // G = two cards, H = Current | Updated switch in the card (Andrian 2026-12-18, after F was turned down).
  // I = compact "Changes" table above the ribbon (Andrian 2026-12-18: side by side too big) — default.
  // Widget layouts: By field (E) | Side by side (F, default). The others stay reachable by ?gdv= only.
  var GD_DEFAULT_VARIANT = "f";
  var gdVariant = GD_DEFAULT_VARIANT;
  // E readable "New" style, ?newpos=1|2|3|4 (old a|b|c = 2|3|4): 1 muted "New:" line, 2 "NEW" label above,
  // 3 "NEW ·" inline, 4 blue rule + pill with the old value muted (default, Andrian 2026-12-18).
  var GD_NEW_DEFAULT = "5"; // 5 = soft blue "Vendor's update" callout (final)
  var gdNewPos = GD_NEW_DEFAULT;
  // After access (test option ?unlocked=review): "inline" = new values in the card (default); "review" = the card
  // stays clean, "Review Changes" opens #vp-gd-review-dialog and applied fields replace the current values.
  var gdAfter = "inline";
  // Widget toggle "Set per field" (access enabled): "Set as current" in each By field box, "Set as current" in the
  // Side by side header. Default on.
  var gdApplyPerField = true;
  // Vendor Details fields that can carry a vendor update (globalParty.updates keys).
  var GD_FIELD_LABELS = { name: "Business Name", billingAddress: "Billing Address", tin: "TIN" };
  // ?globaldata=on on a vendor without demo updates.
  var GD_DEMO_UPDATES = { billingAddress: ["22 Market St", "Short Hills, NJ 07078", "US"] };

  // Same network statuses as the Vendors table, as the soft badge in the
  // Activity & History header.
  var NETWORK_BADGES = {
    not_in_network: { label: "Not in Network", tone: "gray" },
    invitation_sent: { label: "Invitation sent", tone: "gray" },
    link_request_pending: { label: "Link Request Pending", tone: "blue" },
    in_network: { label: "In Network", tone: "green" },
    request_received: { label: "Request Received", tone: "amber" },
    rejected: { label: "Rejected", tone: "red" },
    linked: { label: "Linked", tone: "green" },
  };
  var TONES = {
    gray: "border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300",
    blue: "border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-400",
    green: "border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-400",
    amber: "border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-400",
    red: "border-red-200 bg-red-100 text-red-800 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-400",
  };

  // Page layout (demo widget "Page: v1 | v2"): v2 = Figma [R3] SMART Exchange 45521:181407. localStorage, read before
  // the first render (the card stays hidden until then), so a refresh never shows v1 first.
  var GD_PAGE_KEY = "sx_vp_page_v1";
  function vpPage() {
    try {
      return window.localStorage.getItem(GD_PAGE_KEY) === "v2" ? "v2" : "v1";
    } catch (e) {
      return "v1";
    }
  }
  var TABS_V2 = [
    { id: "overview", label: "Overview" },
    { id: "buyer", label: "Buyer Preferences" },
  ];
  function pageTabs() {
    return vpPage() === "v2" ? TABS_V2 : TABS;
  }
  var TABS = [
    { id: "overview", label: "Overview" },
    { id: "activity", label: "Activity & Invoice History" },
    { id: "buyer", label: "Buyer Preferences" },
  ];

  var state = {
    vendor: null,
    profile: null,
    tab: "overview",
    expanded: {},
    revealed: {},
    editingEmail: false,
    gdBusy: false,
    gdManage: "", // plan key while the dialog is in "Manage Subscription" mode
    gdTab: "current", // H: "current" | "updated"
    gdReveal: false, // one render after Enable: new values start blurred, then clear
  };
  var root = null;
  var bound = false;

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function icon(name, size, extra) {
    return (
      '<img src="' +
      ASSETS +
      name +
      '" alt="" width="' +
      size +
      '" height="' +
      size +
      '" class="shrink-0' +
      (extra ? " " + extra : "") +
      '" />'
    );
  }

  function readJson(key) {
    try {
      return JSON.parse(window.localStorage.getItem(key) || "{}") || {};
    } catch (e) {
      return {};
    }
  }

  function writeJson(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      // Kept for this visit only.
    }
  }

  function toast(message, options) {
    if (typeof window.showGlobalTopToast === "function")
      window.showGlobalTopToast(message, options);
  }

  function maskTail(value, visible, total) {
    var digits = String(value || "");
    if (!digits) return "---";
    var tail = digits.slice(-visible);
    return new Array(Math.max(0, total - visible) + 1).join("•") + tail;
  }

  // ── Building blocks ──

  function cardHeader(title, subtitle) {
    return (
      '<div class="flex flex-col gap-1 p-6"><h2 class="text-lg/6 font-semibold text-gray-900 dark:text-white">' +
      escapeHtml(title) +
      '</h2><p class="text-sm/5 text-gray-500 dark:text-gray-400">' +
      escapeHtml(subtitle) +
      '</p></div><div class="h-px bg-gray-200 dark:bg-white/10"></div>'
    );
  }

  function card(inner) {
    return (
      '<section class="overflow-hidden rounded-lg border border-gray-200 dark:border-white/10">' +
      inner +
      "</section>"
    );
  }

  function row(label, valueHtml, labelClass) {
    return (
      '<div class="flex flex-wrap gap-x-6 gap-y-1">' +
      '<div class="min-w-[180px] flex-1 text-sm/5 font-medium ' +
      (labelClass || "text-gray-900 dark:text-white") +
      '">' +
      escapeHtml(label) +
      "</div>" +
      '<div class="flex min-w-[180px] flex-1 items-center gap-2.5 text-sm/5 text-gray-700 dark:text-gray-300">' +
      valueHtml +
      "</div></div>"
    );
  }

  function presentBadge() {
    return (
      '<span class="inline-flex items-center gap-0.5 rounded border py-0.5 pr-1 pl-2 text-xs/4 font-medium ' +
      TONES.green +
      '">Present' +
      icon("badge-info-green.svg", 14) +
      "</span>"
    );
  }

  // "Updated" pill after "Set as current" (Andrian 2026-12-18; TODO(confirm)): xs rounded-full blue badge, text only;
  // tooltip says where the value came from. Shown 7 days (below); Undo / Reset Demo remove it.
  // Lifetime (Andrian 2026-12-18, option A; TODO(confirm) with Cristian): shown for 7 days after the field was set as
  // current (applied store appliedFieldAt[key]); widget "Updated badge: Expired" (badgeSim) simulates 8 days later.
  var GD_BADGE_DAYS = 7;
  function gdUpdatedPill(key) {
    var rec = gdAppliedRec();
    var at = (rec.appliedFieldAt && rec.appliedFieldAt[key]) || rec.appliedAt;
    var now = Date.now() + (rec.badgeSim === "expired" ? 8 * 864e5 : 0);
    if (!at || now - new Date(at).getTime() >= GD_BADGE_DAYS * 864e5) return "";
    return gdUpdatedPillHtml(' data-vp-gd-updated data-tooltip="Updated from the vendor\u2019s global profile on ' + escapeHtml(gdFormatDate(at)) + '"');
  }
  // Pill markup (attrs = data / tooltip attributes).
  function gdUpdatedPillHtml(attrs) {
    return (
      "<span" +
      (attrs || "") +
      // SMART System Badge "Type=Rounded, Size=Small, Color=Blue, Icon=False" (Andrian 2026-12-23): blue-100 fill,
      // 1 px blue-200 border, blue-700 12/16 medium, 22 px high (border + py-0.5), 9 px to the text (border + px-2).
      ' class="inline-flex shrink-0 items-center rounded-full border border-blue-200 bg-blue-100 px-2 py-0.5 text-xs/4 font-medium text-blue-700 dark:border-blue-400/30 dark:bg-blue-400/10 dark:text-blue-400">Updated</span>'
    );
  }

  // The row just set: a blue-50 wash fading to transparent over 1.5 s (skipped with reduced motion).
  function gdFlash(keys) {
    if (!root || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    keys.forEach(function (k) {
      Array.prototype.forEach.call(root.querySelectorAll('[data-vp-gd-applied-row="' + k + '"]'), function (rowEl) {
        if (!rowEl.offsetParent) return;
        var wash = document.createElement("span");
        wash.setAttribute("aria-hidden", "true");
        // -z-10 inside the row's own stacking context (isolate): behind the text, never over it.
        wash.className = "pointer-events-none absolute -inset-x-2 -inset-y-1 -z-10 rounded-md bg-blue-50 dark:bg-blue-500/10";
        rowEl.appendChild(wash);
        var a = wash.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1500, easing: "ease-out", fill: "forwards" });
        a.onfinish = function () {
          wash.remove();
        };
      });
    });
  }

  // ── Header: breadcrumbs, name, ID, tabs ──

  function renderHeader() {
    var v = state.vendor;
    var tabs = pageTabs().map(function (tab) {
      var active = tab.id === state.tab;
      return (
        '<button type="button" role="tab" data-vp-tab="' +
        tab.id +
        '" aria-selected="' +
        active +
        '" class="h-[42px] cursor-pointer border-b-2 py-2.5 text-sm/5 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ' +
        (active
          ? "border-blue-500 font-semibold text-blue-600 dark:text-blue-400"
          : "border-transparent font-medium text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200") +
        '">' +
        escapeHtml(tab.label) +
        "</button>"
      );
    }).join("");
    return (
      '<div class="flex flex-col gap-4 px-6 pt-6">' +
      '<div class="flex flex-col gap-2">' +
      '<nav aria-label="Breadcrumb"><ol class="flex items-center gap-4 text-sm/5 font-medium text-gray-500 dark:text-gray-400">' +
      '<li><a href="vendors.html" class="hover:text-gray-700 dark:hover:text-gray-200">Vendors</a></li>' +
      '<li aria-hidden="true">' +
      icon("breadcrumb-chevron.svg", 20) +
      "</li>" +
      '<li><span aria-current="page">' +
      escapeHtml(v.name) +
      "</span></li></ol></nav>" +
      '<div class="flex flex-wrap items-center gap-4">' +
      '<h1 class="text-3xl/9 font-bold text-gray-900 dark:text-white">' +
      escapeHtml(v.name) +
      "</h1>" +
      '<button type="button" data-vp-copy="' +
      escapeHtml(v.companyId) +
      '" title="Copy ID" class="cursor-pointer rounded-md bg-gray-100 px-2.5 py-1.5 text-sm/5 font-semibold text-gray-600 hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-white/10 dark:text-gray-300 dark:hover:bg-white/15">' +
      escapeHtml(v.companyId) +
      "</button>" +
      "</div></div>" +
      '<div role="tablist" aria-label="Vendor profile" class="relative -mb-px flex gap-6 overflow-x-auto overflow-y-hidden">' +
      tabs +
      "</div></div>" +
      '<div class="h-px bg-gray-200 dark:bg-white/10"></div>'
    );
  }

  // ── Overview ──

  function renderVendorDetails() {
    var v = state.vendor;
    var p = state.profile;
    var body =
      row("Entity Type", escapeHtml(p.entityType)) +
      gdRow("name", escapeHtml(gdEffective("name", v.name))) +
      row(
        "ID",
        '<span class="flex-1">' +
          escapeHtml(v.companyId) +
          '</span><button type="button" data-vp-copy="' +
          escapeHtml(v.companyId) +
          '" class="cursor-pointer rounded p-0.5 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-blue-600 dark:hover:bg-white/10"><span class="sr-only">Copy ID</span>' +
          icon("copy.svg", 18) +
          "</button>",
      ) +
      row("Onboarded Since", escapeHtml(p.onboardedSince)) +
      gdRow("billingAddress", gdEffective("billingAddress", p.billingAddress).map(escapeHtml).join("<br />")) +
      row("Payment Terms", escapeHtml(p.paymentTerms)) +
      gdRow("tin", p.tin === "present" ? presentBadge() : "---") +
      row("W9", p.w9 === "present" ? presentBadge() : "---");
    if (gdVariant === "f" && gdCount() && !gdClean()) body = gdSideBySideCompact();
    var hOn = gdVariant === "h" && gdCount();
    if (hOn && state.gdTab === "updated") body = gdUpdatedRows();
    return card(
      (hOn ? gdSwitchHeader() : gdCardHeader()) +
        gdCardStrip() +
        '<div class="flex flex-col gap-4 p-6">' +
        body +
        "</div>" +
        (gdVariant === "i" && !gdClean() ? gdChangesBlock() : "") +
        (gdVariant === "g" ? "" : gdRibbon()),
    );
  }

  var STATUS_ICONS = {
    verified: "pm-verified.svg",
    warning: "pm-warning.svg",
    unverified: "pm-unverified.svg",
  };
  var STATUS_LABELS = {
    verified: "Validated",
    warning: "Needs attention",
    unverified: "Not validated",
  };

  function methodHeader(m, open) {
    var logo =
      m.type === "card"
        ? '<span class="flex w-[34px] items-center justify-center rounded-full p-2"><span role="img" aria-label="Mastercard" class="relative block h-4 w-6 shrink-0 overflow-hidden rounded-[2px] bg-[#01326f]"><svg class="absolute top-[18.6%] left-[15.63%] block h-[62.8%] w-[68.24%] max-w-none" viewBox="0 0 16.3802 10.0465" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M10.4043 1.07422H5.97512V8.97237H10.4043V1.07422Z" fill="#FF5F00"/><path d="M6.25634 5.02454C6.25553 4.26378 6.42917 3.51281 6.76414 2.82849C7.0991 2.14418 7.5866 1.54447 8.18971 1.07476C7.44296 0.492439 6.54615 0.130329 5.6018 0.029814C4.65745 -0.0707008 3.70365 0.0944357 2.84941 0.50635C1.99517 0.918264 1.27496 1.56034 0.771083 2.35919C0.267207 3.15804 0 4.08143 0 5.02384C0 5.96624 0.267207 6.88964 0.771083 7.68849C1.27496 8.48734 1.99517 9.12941 2.84941 9.54132C3.70365 9.95324 4.65745 10.1184 5.6018 10.0179C6.54615 9.91734 7.44296 9.55523 8.18971 8.97291C7.58678 8.50335 7.0994 7.90386 6.76444 7.21981C6.42949 6.53575 6.25574 5.78506 6.25634 5.02454V5.02454Z" fill="#EB001B"/><path d="M16.3802 5.02395C16.3801 5.96643 16.1129 6.88988 15.6089 7.68876C15.1049 8.48764 14.3846 9.1297 13.5303 9.54155C12.6759 9.95341 11.722 10.1184 10.7776 10.0178C9.83322 9.91712 8.93641 9.55484 8.18971 8.97233C8.7924 8.50236 9.27965 7.9027 9.61469 7.21861C9.94973 6.53451 10.1238 5.78385 10.1238 5.02326C10.1238 4.26266 9.94973 3.512 9.61469 2.82791C9.27965 2.14381 8.7924 1.54416 8.18971 1.07418C8.93641 0.491677 9.83322 0.12939 10.7776 0.0287313C11.722 -0.0719277 12.6759 0.0931024 13.5303 0.504958C14.3846 0.916814 15.1049 1.55888 15.6089 2.35775C16.1129 3.15663 16.3801 4.08008 16.3802 5.02256V5.02395Z" fill="#F79E1B"/></svg></span></span>'
        : '<span class="flex rounded-full p-2">' + icon("pm-bank.svg", 18) + "</span>";
    return (
      '<button type="button" data-vp-method="' +
      escapeHtml(m.id) +
      '" aria-expanded="' +
      open +
      '" class="flex w-full cursor-pointer items-center gap-3 rounded-lg p-3 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 ' +
      (open ? "bg-gray-100 dark:bg-white/10" : "bg-gray-50 hover:bg-gray-100 dark:bg-white/5 dark:hover:bg-white/10") +
      '">' +
      '<span class="flex size-5 items-center justify-center rounded p-0.5">' +
      icon(open ? "pm-chevron-down.svg" : "pm-chevron-right.svg", 16) +
      "</span>" +
      logo +
      '<span class="flex flex-col gap-1">' +
      '<span class="flex items-center gap-2.5 text-sm/5 font-semibold text-gray-900 dark:text-white">' +
      escapeHtml(m.title) +
      '<img src="' +
      ASSETS +
      STATUS_ICONS[m.status] +
      '" alt="' +
      STATUS_LABELS[m.status] +
      '" title="' +
      STATUS_LABELS[m.status] +
      '" width="16" height="16" class="shrink-0" /></span>' +
      '<span class="text-sm/5 text-gray-500 dark:text-gray-400">••••' +
      escapeHtml(m.last4) +
      "</span></span></button>"
    );
  }

  function checkedValue(text, ok) {
    return (
      "<span>" +
      escapeHtml(text) +
      "</span>" +
      (ok ? icon("pm-check.svg", 20) : icon("pm-field-warning.svg", 20))
    );
  }

  function fraudBadge(score) {
    var good = score >= 7;
    return (
      '<span class="inline-flex items-center gap-0.5 rounded border py-0.5 pr-1 pl-2 text-xs/4 font-medium ' +
      (good ? TONES.green : TONES.red) +
      '">' +
      escapeHtml(score) +
      "/10" +
      icon(good ? "pm-shield-ok.svg" : "pm-shield-bad.svg", 14) +
      "</span>"
    );
  }

  function revealLink(m) {
    var shown = !!state.revealed[m.id];
    return (
      '<button type="button" data-vp-reveal="' +
      escapeHtml(m.id) +
      '" aria-pressed="' +
      shown +
      '" class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded px-1.5 py-0.5 text-xs/4 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400">' +
      (shown ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 text-blue-500 dark:text-blue-400"><path d="M2.35355 1.64645C2.15829 1.45118 1.84171 1.45118 1.64645 1.64645C1.45118 1.84171 1.45118 2.15829 1.64645 2.35355L13.6464 14.3536C13.8417 14.5488 14.1583 14.5488 14.3536 14.3536C14.5488 14.1583 14.5488 13.8417 14.3536 13.6464L2.35355 1.64645Z"/><path d="M15.1172 8.36887C14.7546 9.45913 14.1484 10.4383 13.3631 11.2418L11.2975 9.17615C11.4286 8.80857 11.5 8.41262 11.5 8C11.5 6.067 9.933 4.5 8 4.5C7.58738 4.5 7.19143 4.5714 6.82385 4.70253L5.17265 3.05133C6.04522 2.69587 6.99985 2.5 8.00035 2.5C11.3139 2.5 14.1243 4.64848 15.117 7.62697C15.1973 7.86768 15.1973 8.12812 15.1172 8.36887Z"/><path d="M10.5 8C10.5 8.12011 10.4915 8.23824 10.4752 8.35383L7.64617 5.52485C7.76176 5.50847 7.87989 5.5 8 5.5C9.38071 5.5 10.5 6.61929 10.5 8Z"/><path d="M8.35383 10.4752L5.52485 7.64617C5.50847 7.76176 5.5 7.87989 5.5 8C5.5 9.38071 6.61929 10.5 8 10.5C8.12011 10.5 8.23824 10.4915 8.35383 10.4752Z"/><path d="M4.5 8C4.5 7.58738 4.5714 7.19143 4.70253 6.82385L2.63662 4.75794C1.85124 5.56148 1.24498 6.54076 0.882274 7.63113C0.802188 7.87188 0.802265 8.13233 0.882492 8.37303C1.87522 11.3515 4.68565 13.5 7.99918 13.5C8.9998 13.5 9.95455 13.3041 10.8272 12.9485L9.17615 11.2975C8.80857 11.4286 8.41262 11.5 8 11.5C6.067 11.5 4.5 9.933 4.5 8Z"/></svg>' : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 text-blue-500 dark:text-blue-400"><path d="M8 10C9.10457 10 10 9.10457 10 8C10 6.89543 9.10457 6 8 6C6.89543 6 6 6.89543 6 8C6 9.10457 6.89543 10 8 10Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M0.882274 7.63113C1.87378 4.65047 4.68527 2.5 8.00035 2.5C11.3139 2.5 14.1243 4.64848 15.117 7.62697C15.1973 7.86768 15.1973 8.12812 15.1172 8.36887C14.1257 11.3495 11.3142 13.5 7.99918 13.5C4.68565 13.5 1.87522 11.3515 0.882492 8.37303C0.802265 8.13233 0.802188 7.87188 0.882274 7.63113ZM11.5 8C11.5 9.933 9.933 11.5 8 11.5C6.067 11.5 4.5 9.933 4.5 8C4.5 6.067 6.067 4.5 8 4.5C9.933 4.5 11.5 6.067 11.5 8Z"/></svg>') +
      (shown ? "Hide Details" : "Reveal Details") +
      "</button>"
    );
  }

  function methodBody(m) {
    var shown = !!state.revealed[m.id];
    var sep = '<div class="h-px bg-gray-200 dark:bg-white/10"></div>';
    var warn = "text-amber-600 dark:text-amber-400";
    var rows;
    if (m.type === "card") {
      rows =
        row("Name on Card", escapeHtml(m.title)) +
        row("Card Number", escapeHtml(shown ? m.cardNumber.replace(/(\d{4})(?=\d)/g, "$1 ") : maskTail(m.cardNumber, 4, 16))) +
        row("Valid Thru", escapeHtml(m.expiry));
    } else {
      var v = m.validated || {};
      rows =
        row("Name on Account", checkedValue(m.accountName, v.accountName)) +
        row(
          "Account Number",
          v.accountNumber
            ? checkedValue(shown ? m.accountNumber : maskTail(m.accountNumber, 4, 17), true)
            : '<span class="' + warn + '">---</span>' + icon("pm-field-warning.svg", 20),
          v.accountNumber ? "" : warn,
        ) +
        row(
          "Routing Number",
          v.routingNumber
            ? checkedValue(shown ? m.routingNumber : maskTail(m.routingNumber, 4, 9), true)
            : '<span class="' + warn + '">---</span>' + icon("pm-field-warning.svg", 20),
          v.routingNumber ? "" : warn,
        );
    }
    var account =
      '<div class="flex flex-col gap-2">' +
      rows +
      sep +
      '<div class="flex flex-wrap items-center gap-x-6 gap-y-1">' +
      '<p class="min-w-[180px] flex-1 text-xs/4 text-gray-500 dark:text-gray-400">' +
      (m.type === "card"
        ? ""
        : '<span class="font-medium">Last account validation: </span>' + escapeHtml(m.lastValidation)) +
      "</p>" +
      '<div class="min-w-[180px] flex-1">' +
      revealLink(m) +
      "</div></div></div>";
    var fraud =
      m.type === "card"
        ? ""
        : '<div class="flex flex-col gap-2">' +
          row("Fraud Score", fraudBadge(m.fraudScore)) +
          sep +
          '<p class="text-xs/4 font-medium text-gray-500 dark:text-gray-400">Last fraud score: <span class="font-semibold">' +
          escapeHtml(m.lastFraudScore) +
          "</span></p></div>";
    return (
      '<div id="vp-method-' +
      escapeHtml(m.id) +
      '" class="flex flex-col gap-9 p-4">' +
      account +
      fraud +
      "</div>"
    );
  }

  function paymentMethodItems() {
    return state.profile.paymentMethods
      .map(function (m) {
        var open = !!state.expanded[m.id];
        return (
          '<div class="rounded-lg' +
          (open ? " bg-gray-50 dark:bg-white/5" : "") +
          '">' +
          methodHeader(m, open) +
          (open ? methodBody(m) : "") +
          "</div>"
        );
      })
      .join("");
  }

  function renderPaymentMethods() {
    var items = paymentMethodItems();
    return card(
      cardHeader("Payment Methods", "Vendors account details for payment.") +
        '<div class="flex flex-col gap-4 p-6">' +
        items +
        "</div>",
    );
  }

  function renderContact() {
    var v = state.vendor;
    var line = function (name, html) {
      return '<div class="flex items-start gap-2.5">' + icon(name, 20) + html + "</div>";
    };
    return card(
      cardHeader("Contact Information", "Personal details and application.") +
        '<div class="flex flex-col gap-5 p-6 text-sm/5">' +
        line("contact-user.svg", '<span class="font-semibold text-gray-900 dark:text-white">' + escapeHtml(v.contactName || v.name) + "</span>") +
        line(
          "contact-mail.svg",
          '<a href="mailto:' +
            escapeHtml(v.email) +
            '" class="break-all text-gray-700 hover:text-blue-600 dark:text-gray-300">' +
            escapeHtml(v.email) +
            "</a>",
        ) +
        line(
          "contact-phone.svg",
          '<a href="tel:' +
            escapeHtml(String(v.phone || "").replace(/[^\d+]/g, "")) +
            '" class="text-gray-700 hover:text-blue-600 dark:text-gray-300">' +
            escapeHtml(v.phone || "---") +
            "</a>",
        ) +
        "</div>",
    );
  }

  function gdReadEvents() {
    try {
      return JSON.parse(window.sessionStorage.getItem(GD_EVENTS_KEY) || "{}") || {};
    } catch (e) {
      return {};
    }
  }
  function gdWriteEvents(all) {
    try {
      window.sessionStorage.setItem(GD_EVENTS_KEY, JSON.stringify(all));
    } catch (e) {
      // Private mode.
    }
  }
  // Add a service event (demo = added by the widget's "Access paid" toggle, removed when it is turned off).
  function gdAddEvent(title, text, demo) {
    var all = gdReadEvents();
    var list = all[state.vendor.id] || [];
    var ev = { at: new Date().toISOString(), title: title, text: text };
    if (demo) ev.demo = true;
    list.unshift(ev);
    all[state.vendor.id] = list;
    gdWriteEvents(all);
  }
  function gdDropDemoEvents() {
    var all = gdReadEvents();
    var list = all[state.vendor.id];
    if (!list) return;
    all[state.vendor.id] = list.filter(function (e) {
      return !e.demo;
    });
    gdWriteEvents(all);
  }
  // Copy TODO(confirm)
  function gdEnableEventText(plan) {
    return plan === "flat"
      ? "Flat Fee plan, " + money(GLOBAL_DATA_PRICING.flat) + " per update. Access fee " + money(GLOBAL_DATA_PRICING.access) + " paid."
      : "Subscription plan, " + money(GLOBAL_DATA_PRICING.subscription) + " per month. Access fee " + money(GLOBAL_DATA_PRICING.access) + " paid.";
  }

  // History above the vendor's activity, newest first: "Set as current" entries (applied store; Undo removes them) and
  // service events (enable / plan change / cancel). Copy TODO(confirm)
  function gdHistoryEvents() {
    var rec = gdAppliedRec();
    var list = (rec.history || []).map(function (h) {
      return { at: h.at, title: GD_FIELD_LABELS[h.key] + " Updated", text: "Updated from the vendor\u2019s global profile." };
    });
    list = list.concat((state.vendor && gdReadEvents()[state.vendor.id]) || []);
    list.sort(function (a, b) {
      return a.at < b.at ? 1 : a.at > b.at ? -1 : 0;
    });
    return list.map(function (h) {
      return {
        title: h.title,
        text: h.text,
        date: new Date(h.at).toLocaleString("en-US", { month: "short", day: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true }),
      };
    });
  }

  function activityItems() {
    var events = gdHistoryEvents().concat(state.profile.activity);
    return events
      .map(function (e, i) {
        var last = i === events.length - 1;
        return (
          '<li class="flex gap-2 pt-0.5">' +
          '<div class="flex flex-col items-center gap-0.5 self-stretch pt-0.5">' +
          icon(e.current ? "activity-dot-current.svg" : "activity-dot.svg", 16) +
          (last ? "" : '<div class="w-px flex-1 bg-gray-200 dark:bg-white/10"></div>') +
          "</div>" +
          '<div class="flex min-w-0 flex-1 flex-col gap-2 ' +
          (last ? "pb-3" : "pb-6") +
          '">' +
          // Title and date never collide (Andrian 2026-12-21): 12 px min gap; when they don't fit, the date wraps under.
          '<div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 font-medium">' +
          '<p class="grow text-sm/5 text-gray-950 dark:text-white">' +
          escapeHtml(e.title) +
          "</p>" +
          (e.date
            ? '<p class="shrink-0 text-xs/4 text-gray-500 dark:text-gray-400">' + escapeHtml(e.date) + "</p>"
            : "") +
          "</div>" +
          '<p class="text-xs/4 text-gray-500 dark:text-gray-400">' +
          escapeHtml(e.text) +
          "</p></div></li>"
        );
      })
      .join("");
  }

  function renderActivity() {
    var badge = NETWORK_BADGES[state.vendor.networkStatus] || NETWORK_BADGES.not_in_network;
    var items = activityItems();
    return card(
      '<div class="flex items-start gap-3 p-6">' +
        '<div class="flex min-w-0 flex-1 flex-wrap items-center gap-[11px]">' +
        '<h2 class="text-lg/6 font-semibold text-gray-900 dark:text-white">Activity &amp; History</h2>' +
        '<span class="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs/4 font-medium border ' +
        TONES[badge.tone] +
        '">' +
        escapeHtml(badge.label) +
        "</span></div>" +
        '<button type="button" data-vp-tab="activity" title="Open Activity & Invoice History" class="cursor-pointer rounded border border-gray-300 bg-white p-1 shadow-xs hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-white/10 dark:bg-white/5 dark:hover:bg-white/10"><span class="sr-only">More</span>' +
        icon("activity-menu.svg", 18) +
        "</button></div>" +
        '<div class="h-px bg-gray-200 dark:bg-white/10"></div>' +
        '<ol class="flex flex-col p-6">' +
        items +
        "</ol>",
    );
  }

  function toggleSwitch(on) {
    return (
      '<button type="button" role="switch" aria-checked="' +
      on +
      '" aria-label="Bulk Payments" data-vp-bulk class="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-xl p-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ' +
      (on ? "bg-blue-600" : "bg-gray-200 dark:bg-white/15") +
      '"><span class="size-5 rounded-full bg-white shadow-sm transition-transform ' +
      (on ? "translate-x-5" : "translate-x-0") +
      '"></span></button>'
    );
  }

  function renderPreferences() {
    var prefs = getPrefs();
    var editing = state.editingEmail;
    return (
      '<div class="flex flex-col gap-6 p-6 lg:flex-row">' +
      '<div class="flex max-w-[500px] min-w-0 flex-1 flex-col gap-1 lg:min-w-[320px]">' +
      '<h2 class="text-sm/5 font-semibold text-gray-900 dark:text-white">Preferences</h2>' +
      '<p class="text-sm/5 text-gray-500 dark:text-gray-400">Vendors preference</p></div>' +
      '<div class="flex min-w-0 flex-1 flex-col gap-2">' +
      preferenceCards() +
      "</div></div>"
    );
  }

  // Bulk Payments + SMART Presentment cards (v1 Preferences row, v2 Preferences section).
  function preferenceCards(v2) {
    var prefs = getPrefs();
    // v2's column is narrower than v1's full-width row: a 16 px gap (not 56) leaves the email room to show whole.
    var gap = v2 ? "gap-4" : "gap-4 sm:gap-14";
    var editing = state.editingEmail;
    return (
      '<div class="flex items-center rounded-lg bg-gray-50 p-4 dark:bg-white/5 ' + gap + '">' +
      '<div class="flex min-w-0 flex-1 flex-col gap-1 pt-0.5 text-sm/5">' +
      '<p class="font-semibold text-gray-900 dark:text-white">Bulk Payments</p>' +
      '<p class="text-gray-500 dark:text-gray-400">This option helps consolidate and streamline multiple payables into a single transaction, saving time, effort, and money.</p></div>' +
      toggleSwitch(prefs.bulkPayments) +
      "</div>" +
      '<div class="flex items-center rounded-lg bg-gray-50 p-4 dark:bg-white/5 ' + gap + '">' +
      '<div class="flex min-w-0 flex-1 flex-col gap-2 pt-0.5">' +
      '<div class="flex flex-col gap-1 text-sm/5">' +
      '<p class="font-semibold text-gray-900 dark:text-white">SMART Presentment</p>' +
      '<p class="text-gray-500 dark:text-gray-400">This email will be used to send you important updates and alerts regarding your payments.</p></div>' +
      '<div class="grid w-full max-w-[460px] grid-cols-1">' +
      '<input id="vp-presentment-email" type="email" aria-label="SMART Presentment email" value="' +
      escapeHtml(prefs.presentmentEmail) +
      '" title="' +
      escapeHtml(prefs.presentmentEmail) +
      '"' +
      (editing ? "" : " readonly") +
      ' class="col-start-1 row-start-1 block h-10 w-full rounded-md py-2 pr-3 pl-10 text-base/6 font-medium text-ellipsis text-gray-700 shadow-xs outline-1 -outline-offset-1 outline-gray-300 focus:outline-2 focus:-outline-offset-2 focus:outline-blue-600 dark:text-gray-200 dark:outline-white/10  hover:outline-gray-400 dark:hover:outline-white/20 dark:focus:outline-blue-500 aria-invalid:outline-red-300 aria-invalid:focus:outline-red-600 dark:aria-invalid:outline-red-400/50 dark:aria-invalid:focus:outline-red-500' +
      (editing ? "bg-white dark:bg-white/5" : "bg-gray-100 dark:bg-white/10") +
      '" />' +
      icon("presentment-mail.svg", 20, "pointer-events-none col-start-1 row-start-1 ml-3 self-center") +
      "</div>" +
      '<p id="vp-presentment-error" class="hidden text-sm/5 text-red-600 dark:text-red-400">Enter a valid email address.</p>' +
      "</div>" +
      '<button type="button" data-vp-presentment class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded-md px-2.5 py-1.5 text-sm/5 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400 shrink-0">' +
      (editing ? "Save" : "Update") +
      "</button></div>"
    );
  }

  // ── Global data updates (TCDM-5321 concept; copy TODO(confirm)) ──
  // Info Box with action = SMART Enroll tab alert markup (shell.js renderTabAlert), blue / green tones.

  var GD_ICON_INFO =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="mt-0.5 size-5 shrink-0 text-blue-400 dark:text-blue-300"><path fill-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" clip-rule="evenodd" /></svg>';
  var GD_ICON_CHECK =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="mt-0.5 size-5 shrink-0 text-green-500 dark:text-green-400"><path fill-rule="evenodd" clip-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" /></svg>';
  // Secondary sm (components skill › Buttons) + active / disabled.
  var GD_BTN =
    "shrink-0 cursor-pointer self-start whitespace-nowrap rounded-sm bg-white px-2 py-1 text-sm/5 font-semibold text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 active:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 max-sm:ml-8 dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/10 dark:hover:bg-white/20 dark:active:bg-white/15 dark:disabled:hover:bg-white/10 dark:focus-visible:outline-blue-400";

  function money(n) {
    return "$" + Number(n).toFixed(2);
  }

  function readGlobalData() {
    try {
      return JSON.parse(window.sessionStorage.getItem(GLOBAL_DATA_KEY) || "{}") || {};
    } catch (e) {
      return {};
    }
  }

  function writeGlobalData(value) {
    try {
      window.sessionStorage.setItem(GLOBAL_DATA_KEY, JSON.stringify(value));
    } catch (e) {
      // Kept for this visit only.
    }
  }

  // null = no alert, "available" = updates to access, { plan } = service enabled.
  function globalDataStatus() {
    var v = state.vendor;
    if (!v || globalDataMode === "off") return null;
    var enabled = readGlobalData()[v.id];
    if (enabled) return enabled;
    var gp = v.globalParty || {};
    if (globalDataMode === "on" || (gp.xref && gp.hasUpdates)) return "available";
    return null;
  }

  function gdBox(tone, icon, title, text, button) {
    var c =
      tone === "green"
        ? { box: "bg-green-50 dark:bg-green-400/10", title: "text-green-800 dark:text-green-200", text: "text-green-700 dark:text-green-300" }
        : { box: "bg-blue-50 dark:bg-blue-400/10", title: "text-blue-800 dark:text-blue-200", text: "text-blue-700 dark:text-blue-300" };
    return (
      '<div class="px-6 pt-6"><div data-vp-gd-box tabindex="-1" class="flex flex-col gap-3 rounded-md px-4 py-3 focus:outline-none sm:flex-row sm:items-start ' +
      c.box +
      '"><div class="flex min-w-0 flex-1 gap-3">' +
      icon +
      '<div class="flex min-w-0 flex-col gap-2"><p class="type-label ' +
      c.title +
      '">' +
      escapeHtml(title) +
      '</p><p class="type-body ' +
      c.text +
      '">' +
      escapeHtml(text) +
      "</p></div></div>" +
      button +
      "</div></div>"
    );
  }

  function renderGlobalData() {
    var status = globalDataStatus();
    if (!status) return "";
    if (status === "available") {
      return gdBox(
        "blue",
        GD_ICON_INFO,
        "This vendor has updated their data",
        "Updated company details are available from the vendor\u2019s global profile. Access them for a fee to review and apply what you need.",
        '<button type="button" data-vp-gd-access aria-haspopup="dialog" class="' + GD_BTN + '">Access</button>',
      );
    }
    var plan = GLOBAL_DATA_PLANS[status.plan] || GLOBAL_DATA_PLANS.subscription;
    // The side-by-side Global vs Local comparison is a later iteration: Review Changes stays disabled. TODO(confirm)
    // Body copy (TCDM-5321). TODO(confirm)
    return gdBox(
      "green",
      GD_ICON_CHECK,
      "Global data updates enabled",
      plan.label + " plan active. Review the vendor\u2019s updates and apply only what you need.",
      '<button type="button" disabled title="Available in a later iteration" class="' + GD_BTN + '">Review Changes</button>',
    );
  }

  // ── In-card indicator (variants a / b / c) ──

  var GD_ICON_LOCK =
    '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-3.5 shrink-0"><path fill-rule="evenodd" d="M8 1a3.5 3.5 0 0 0-3.5 3.5V7A1.5 1.5 0 0 0 3 8.5v5A1.5 1.5 0 0 0 4.5 15h7a1.5 1.5 0 0 0 1.5-1.5v-5A1.5 1.5 0 0 0 11.5 7V4.5A3.5 3.5 0 0 0 8 1Zm2 6V4.5a2 2 0 1 0-4 0V7h4Z" clip-rule="evenodd" /></svg>';
  var GD_ICON_CHECK_SM =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4 shrink-0 text-green-500 dark:text-green-400"><path fill-rule="evenodd" clip-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" /></svg>';

  // Changed Vendor Details fields for this vendor ({} when there is no indicator).
  function gdUpdates() {
    var status = globalDataStatus();
    if (!status || gdVariant === "old") return {};
    var gp = state.vendor.globalParty || {};
    var updates = gp.updates || (globalDataMode === "on" || status !== "available" ? GD_DEMO_UPDATES : {});
    var out = {};
    var applied = gdApplied();
    Object.keys(GD_FIELD_LABELS).forEach(function (key) {
      if (updates[key] && !applied[key]) out[key] = updates[key];
    });
    return out;
  }

  // Review mode: fields the buyer applied ({ key: true }), kept with the enabled record in sessionStorage.
  // Only Review mode reads them: Inline always shows every vendor change (else an earlier apply empties Inline).
  // Applied fields (Apply Update per field) leave the updates in every layout until Reset Demo.
  function gdApplied() {
    return gdAppliedRec().applied || {};
  }

  // The vendor's value for a field once it was applied, else the current one.
  function gdEffective(key, current) {
    if (!gdApplied()[key]) return current;
    var gp = state.vendor.globalParty || {};
    var up = gp.updates || GD_DEMO_UPDATES;
    return up[key] != null ? up[key] : current;
  }

  // Review mode after access: the card shows plain values only.
  function gdClean() {
    var status = globalDataStatus();
    return gdAfter === "review" && !!status && status !== "available";
  }

  function gdCount() {
    return Object.keys(gdUpdates()).length;
  }

  function gdLocked() {
    return globalDataStatus() === "available";
  }

  // Placeholder text of the same shape as the new value: the real value is never in the page while locked.
  function gdScramble(text) {
    var fill = "rnoaseuitlcm";
    var i = 0;
    return String(text).replace(/[A-Za-z0-9\u00C0-\u024F]/g, function (c) {
      var f = fill.charAt(i++ % fill.length);
      if (/[0-9]/.test(c)) return String((i * 7) % 10);
      return c === c.toUpperCase() && c !== c.toLowerCase() ? f.toUpperCase() : f;
    });
  }

  // New value: blurred placeholder while locked, readable once the service is enabled.
  function gdNewValue(key, sep, srPrefix) {
    var raw = gdUpdates()[key];
    var lines = Array.isArray(raw) ? raw : [raw];
    if (gdLocked()) {
      return (
        '<span class="sr-only">Updated value hidden. Get access to view it.</span>' +
        '<span aria-hidden="true" class="-mx-1 inline-block px-1 blur-xs select-none">' +
        lines.map(function (l) {
          return escapeHtml(gdScramble(l));
        }).join(sep) +
        "</span>"
      );
    }
    return (
      (srPrefix ? '<span class="sr-only">' + escapeHtml(srPrefix) + "</span>" : "") +
      '<span data-vp-gd-clear class="transition duration-500 ease-out motion-reduce:transition-none' +
      (state.gdReveal ? " blur-xs" : "") +
      '">' +
      lines.map(escapeHtml).join(sep) +
      "</span>"
    );
  }

  function gdBadge() {
    return (
      // Badge small, rounded pill (components skill › Badge).
      '<span class="inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs/4 font-medium ' +
      TONES.blue +
      '">Updated</span>'
    );
  }

  // A Vendor Details row; fields with a vendor update get the variant's treatment.
  function gdRow(key, currentHtml) {
    var label = GD_FIELD_LABELS[key];
    if (!gdUpdates()[key] && gdApplied()[key]) {
      // Set as current: the new value + "Updated" pill; the row is the flash target.
      return row(label, '<span class="min-w-0">' + currentHtml + "</span>" + gdUpdatedPill(key)).replace(
        '<div class="flex flex-wrap gap-x-6 gap-y-1">',
        '<div data-vp-gd-applied-row="' + key + '" class="relative isolate flex flex-wrap gap-x-6 gap-y-1">',
      ).replace("flex-1 items-center gap-2.5", "flex-1 flex-wrap items-start gap-x-2.5 gap-y-1"); // pill on the first line
    }
    if (!gdUpdates()[key] || /^[fghi]$/.test(gdVariant) || gdClean()) return row(label, currentHtml);
    var locked = gdLocked();
    var lock = locked ? GD_ICON_LOCK : "";
    if (gdVariant === "b") {
      return (
        '<div class="flex flex-col gap-2">' +
        '<div class="text-sm/5 font-medium text-gray-900 dark:text-white">' +
        escapeHtml(label) +
        "</div>" +
        '<div class="grid grid-cols-1 gap-2 text-sm/5 sm:grid-cols-2 sm:gap-3">' +
        '<div class="flex flex-col items-start gap-1 rounded-md bg-gray-50 px-2 py-1.5 text-gray-700 dark:bg-white/5 dark:text-gray-300"><span class="type-label-small text-gray-500 dark:text-gray-400">Current</span><div>' +
        currentHtml +
        "</div></div>" +
        '<div class="flex flex-col gap-1 rounded-md bg-blue-50 px-2 py-1.5 text-gray-900 dark:bg-blue-400/10 dark:text-white">' +
        '<span class="flex items-center gap-1 type-label-small text-blue-700 dark:text-blue-300">' +
        lock +
        "Updated</span><div>" +
        gdNewValue(key, "<br />") +
        "</div></div></div></div>"
      );
    }
    if (gdVariant === "c") {
      return (
        '<div class="flex flex-wrap gap-x-6 gap-y-1">' +
        '<div class="flex min-w-[180px] flex-1 flex-wrap items-center gap-2 text-sm/5 font-medium text-gray-900 dark:text-white">' +
        escapeHtml(label) +
        gdBadge() +
        "</div>" +
        '<div class="flex min-w-[180px] flex-1 flex-wrap items-center gap-x-2.5 gap-y-1.5 text-sm/5 text-gray-700 dark:text-gray-300">' +
        "<div>" +
        currentHtml +
        "</div>" +
        '<span class="inline-flex max-w-full items-center gap-1 rounded-md bg-gray-100 px-2 py-0.5 type-body text-gray-900 dark:bg-white/10 dark:text-white">' +
        (locked ? '<span class="text-gray-400 dark:text-gray-500">' + lock + "</span>" : "") +
        '<span class="min-w-0">' +
        gdNewValue(key, ", ", "Updated value: ") +
        "</span></span></div></div>"
      );
    }
    // a / d / e: the new value under the current one (d / e: "Updated" badge by the label).
    var valueHtml =
      '<div class="flex min-w-0 flex-col items-start gap-2">' +
        "<div>" +
        currentHtml +
        "</div>" +
        '<div class="flex flex-col gap-0.5">' +
        '<span class="flex items-center gap-1 type-label-small text-blue-700 dark:text-blue-300">' +
        lock +
        "Updated value</span>" +
        '<span class="text-gray-900 dark:text-white">' +
        gdNewValue(key, "<br />") +
        "</span></div></div>";
    if (gdVariant === "e") {
      // E (2026-12-18): the new value muted under the current one, on the same lines (address = 3 lines), lock
      // inline while locked; no truncate box, so the blur stays soft.
      valueHtml =
        '<div class="flex w-full min-w-0 flex-col items-start gap-1">' +
        // Readable, style 4: the old value steps back (gray-500, normal weight).
        (locked || gdNewPos !== "4" ? "<div>" : '<div class="font-normal text-gray-500 dark:text-gray-400">') +
        currentHtml +
        "</div>" +
        (locked
          ? // Locked: the line is a shortcut to the same dialog as Get Access.
            '<button type="button" data-vp-gd-access aria-haspopup="dialog" data-tooltip="Get access to view the new value" class="group/gdv flex max-w-full min-w-0 cursor-pointer items-start gap-1 rounded text-left text-sm/5 text-gray-500 hover:text-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-400 dark:hover:text-gray-200 dark:focus-visible:outline-blue-400">' +
            '<span class="mt-0.5 text-gray-400 group-hover/gdv:text-gray-500 dark:text-gray-500 dark:group-hover/gdv:text-gray-400">' +
            GD_ICON_LOCK +
            '</span><span class="min-w-0">' +
            gdNewValue(key, "<br />") +
            "</span></button>"
          : gdNewPlacement(key)) +
        "</div>";
    }
    if (gdVariant === "d" || gdVariant === "e") {
      return (
        '<div class="flex flex-wrap gap-x-6 gap-y-1">' +
        '<div class="flex min-w-[180px] flex-1 flex-wrap items-start gap-2 text-sm/5 font-medium text-gray-900 dark:text-white">' +
        escapeHtml(label) +
        // E: no badge (Andrian 2026-12-18), the lock + blurred line says it.
        (gdVariant === "d" ? gdBadge() : "") +
        "</div>" +
        '<div class="flex min-w-[180px] flex-1 items-center gap-2.5 text-sm/5 text-gray-700 dark:text-gray-300">' +
        valueHtml +
        "</div></div>"
      );
    }
    return row(label, valueHtml);
  }


  // ── E / F: bottom ribbon (Cristian 2026-12-18: no header button; a full-width strip at the card's bottom) ──

  // Link Primary sm (components skill › Buttons).
  var GD_LINK_SM =
    "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1 rounded px-2 py-1 text-sm/5 font-semibold text-blue-600 transition-colors hover:text-blue-700 active:text-blue-800 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:hover:text-blue-300 dark:active:text-blue-200 dark:disabled:hover:text-blue-400 dark:focus-visible:outline-blue-400";

  function gdRibbon() {
    var n = gdCount();
    var status = globalDataStatus();
    var anyApplied = Object.keys(gdApplied()).length > 0;
    if (!/^[efghi]$/.test(gdVariant) || (!n && !anyApplied)) return "";
    var wrap =
      '<div data-vp-gd-box tabindex="-1" class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-gray-200 bg-gray-50 px-6 py-2.5 focus:outline-none dark:border-white/10 dark:bg-white/5">';
    if (status === "available") {
      if (!n) return ""; // cancelled after applying everything: nothing left to unlock
      return (
        wrap +
        '<p class="flex min-w-0 items-start gap-1.5 type-caption text-gray-600 dark:text-gray-300">' +
        '<span class="mt-px text-gray-400 dark:text-gray-500">' +
        GD_ICON_LOCK +
        "</span>" +
        gdSentence(n) +
        "</p>" +
        // ml-auto: when it wraps (phones, narrow v2 box) it stays right-aligned, like Manage Subscription.
        '<button type="button" data-vp-gd-access aria-haspopup="dialog" class="-my-1 -mr-2 ml-auto ' +
        GD_LINK_SM +
        '">Get Access</button></div>'
      );
    }
    var plan = GLOBAL_DATA_PLANS[status.plan] || GLOBAL_DATA_PLANS.subscription;
    // Enabled: no icon, no green text; same once every update is applied (the rows carry "Updated" pills).
    // Copy TODO(confirm)
    var rec = readGlobalData()[state.vendor.id] || {};
    var note;
    if (status.plan === "flat") {
      note = money(GLOBAL_DATA_PRICING.flat) + " per update";
    } else {
      var next = rec.at ? new Date(rec.at) : new Date();
      next.setMonth(next.getMonth() + 1);
      note = "Next billing " + gdFormatDate(next.toISOString());
    }
    // Enabled ribbon (Andrian 2026-12-21, variant 1; v1 + v2, every layout/plan): line 1 = "Global data updates" +
    // the link top-right (wraps under on a too-narrow phone, still right-aligned); line 2 = "<Plan> · <note>" full width.
    var link = gdClean()
      ? // Review mode: the link opens "Review vendor updates".
        '<button type="button" data-vp-gd-review aria-haspopup="dialog" class="-my-1 -mr-2 ml-auto ' + GD_LINK_SM + '">Review Changes</button>'
      : gdManageLink();
    // Link centred on the two-line block (2026-12-21); when both don't fit on one row (phones, narrow v2 box) the
    // link wraps under the block, right-aligned (ml-auto), instead of squeezing the lines.
    // Layout by the ribbon's own width (container query, no JS):
    // - @sm (content >= 24rem): grid, text block left (title / note), link right, centred on both lines.
    // - narrower (v2 Subscription at 1280): title + link on line 1 (link top-right), full note on line 2.
    // - phones (< sm viewport): title, note, then the link under them, right-aligned (max-sm:order-last).
    // The note is never cut. grid-cols-[minmax(0,1fr)_auto] = text column + link column (no Tailwind step).
    return (
      wrap +
      '<div class="@container w-full min-w-0">' +
      '<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 @sm:grid @sm:grid-cols-[minmax(0,1fr)_auto] @sm:gap-y-0.5">' +
      '<span class="text-sm/5 font-medium text-gray-900 @sm:col-start-1 @sm:row-start-1 dark:text-gray-100">Global data updates<span class="sr-only"> enabled</span></span>' +
      link.replace('class="', 'class="max-sm:order-last @sm:col-start-2 @sm:row-span-2 @sm:row-start-1 @sm:self-center ') +
      '<span data-vp-gd-ribbon-note class="basis-full text-xs/4 text-gray-500 @sm:col-start-1 @sm:row-start-2 dark:text-gray-400"><span class="font-medium text-gray-700 dark:text-gray-300">' +
      escapeHtml(plan.label) +
      '</span> <span aria-hidden="true">\u00b7</span> ' +
      escapeHtml(note) +
      "</span></div></div></div>"
    );
  }

  // ── I: compact "Changes" table (only the changed fields) above the ribbon ──
  function gdChangesBlock() {
    var up = gdUpdates();
    var keys = Object.keys(up);
    if (!keys.length) return "";
    var v = state.vendor;
    var p = state.profile;
    var current = { name: v.name, billingAddress: p.billingAddress.join(", "), tin: p.tin === "present" ? "Present" : "---" };
    var locked = gdLocked();
    var head = '<span class="type-label-small text-gray-500 dark:text-gray-400">';
    var prefix = function (text) {
      return '<span class="shrink-0 text-gray-500 sm:hidden dark:text-gray-400">' + text + "</span>";
    };
    var rows = keys
      .map(function (key) {
        var raw = up[key];
        var full = Array.isArray(raw) ? raw.join(", ") : String(raw);
        var updated = locked
          ? '<button type="button" data-vp-gd-access aria-haspopup="dialog" data-tooltip="Get access to view the new value" class="group/gdv flex max-w-full min-w-0 cursor-pointer items-center gap-1 rounded text-left text-gray-500 hover:text-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-400 dark:hover:text-gray-200 dark:focus-visible:outline-blue-400">' +
            '<span class="text-gray-400 group-hover/gdv:text-gray-500 dark:text-gray-500 dark:group-hover/gdv:text-gray-400">' +
            GD_ICON_LOCK +
            '</span><span class="min-w-0 truncate">' +
            gdNewValue(key, ", ") +
            "</span></button>"
          : '<span class="min-w-0 truncate font-medium text-gray-900 dark:text-white" data-tooltip="' +
            escapeHtml(full) +
            '">' +
            gdNewValue(key, ", ", "Updated value: ") +
            "</span>";
        return (
          '<div role="row" class="grid grid-cols-1 gap-0.5 py-2 sm:grid-cols-7 sm:gap-3">' +
          '<div role="cell" class="truncate font-medium sm:col-span-2 text-gray-900 dark:text-white">' +
          escapeHtml(GD_FIELD_LABELS[key]) +
          "</div>" +
          '<div role="cell" class="flex min-w-0 gap-1 text-gray-700 sm:col-span-2 dark:text-gray-300">' +
          prefix("Current:") +
          '<span class="min-w-0 truncate" data-tooltip="' +
          escapeHtml(current[key]) +
          '">' +
          escapeHtml(current[key]) +
          "</span></div>" +
          '<div role="cell" class="flex min-w-0 items-center gap-1 sm:col-span-3">' +
          prefix("Updated:") +
          updated +
          "</div></div>"
        );
      })
      .join("");
    return (
      '<div class="px-6 pb-4">' +
      '<h3 class="text-sm/5 font-medium text-gray-900 dark:text-white">Changes</h3>' +
      '<div role="table" aria-label="Changes" class="mt-2 text-sm/5">' +
      '<div role="row" class="grid grid-cols-7 gap-3 border-b border-gray-200 pb-1.5 max-sm:hidden dark:border-white/10">' +
      '<div role="columnheader" class="col-span-2">' + head + "Field</span></div>" +
      '<div role="columnheader" class="col-span-2">' + head + "Current</span></div>" +
      '<div role="columnheader" class="col-span-3">' + head + "Updated by vendor</span></div></div>" +
      '<div class="divide-y divide-gray-100 dark:divide-white/5">' +
      rows +
      "</div></div></div>"
    );
  }

  // ── G / H helpers ──

  // Value + "Updated" badge (the badge is never blurred, so the changed rows show while locked).
  function gdValueWithBadge(f) {
    return (
      '<div class="flex flex-wrap items-start gap-x-2 gap-y-1"><div class="min-w-0">' +
      gdGlobalValue(f) +
      "</div>" +
      (f.changed ? gdBadge() : "") +
      "</div>"
    );
  }

  // The Vendor Details rows with the vendor's global values; one click target over them while locked.
  function gdUpdatedRows() {
    var locked = gdLocked();
    return (
      '<div class="relative flex flex-col gap-4">' +
      gdFields()
        .map(function (f) {
          return row(f.label, gdValueWithBadge(f));
        })
        .join("") +
      (locked ? gdLockButton("-m-2") : "") +
      "</div>"
    );
  }

  // G: a second card next to Vendor Details. Subtitle copy TODO(confirm)
  function renderGdUpdatedCard() {
    return card(
      cardHeader("Updated by vendor", "Details from the vendor’s global profile.") +
        '<div class="flex flex-col gap-4 p-6">' +
        gdUpdatedRows() +
        "</div>" +
        gdRibbon(),
    );
  }

  // Segmented control (components skill › Segmented control).
  var GD_SEG_OPTION =
    "relative flex min-h-8 cursor-pointer items-center justify-center rounded-md px-1.5 py-1 text-center text-xs leading-4 font-medium text-gray-600 hover:bg-white/60 hover:text-gray-900 has-checked:bg-white has-checked:text-gray-900 has-checked:shadow-xs has-checked:ring-1 has-checked:ring-gray-900/5 has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-blue-600 has-disabled:cursor-not-allowed has-disabled:opacity-50 has-disabled:hover:bg-transparent dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white dark:has-checked:bg-white/15 dark:has-checked:text-white dark:has-checked:ring-white/10 dark:has-focus-visible:outline-blue-400";

  // H: Vendor Details header with "Current | Updated by vendor" on the right.
  function gdSwitchHeader() {
    var opts = [
      ["current", "Current"],
      ["updated", "Updated by vendor"],
    ];
    return (
      '<div class="flex flex-col gap-4 p-6 sm:flex-row sm:items-start">' +
      '<div class="flex min-w-0 flex-1 flex-col gap-1"><h2 class="text-lg/6 font-semibold text-gray-900 dark:text-white">Vendor Details</h2>' +
      '<p class="text-sm/5 text-gray-500 dark:text-gray-400">Business details and application.</p></div>' +
      '<div role="radiogroup" aria-label="Show values" class="grid shrink-0 grid-cols-2 gap-1 rounded-lg bg-gray-100 p-1 sm:w-64 dark:bg-white/5">' +
      opts
        .map(function (o) {
          return (
            '<label class="' +
            GD_SEG_OPTION +
            '"><input type="radio" name="vp-gd-tab" value="' +
            o[0] +
            '"' +
            (state.gdTab === o[0] ? " checked" : "") +
            ' class="sr-only" />' +
            o[1] +
            "</label>"
          );
        })
        .join("") +
      "</div></div>" +
      '<div class="h-px bg-gray-200 dark:bg-white/10"></div>'
    );
  }

  // ── F condensed (Andrian 2026-12-18): Field | Current | Updated by vendor, one line per value, no taller than
  // the plain card. sm+: grid-cols-20 = 6 / 7 / 7 (~30 / 35 / 35 %; Updated cell reaches into the tint, dot in its gutter), tinted Updated column, one click target while
  // locked. Changed rows = a blue dot before the new value (the "Updated" pill doesn't fit at 1280). Phones: per field
  // "Current: …" / "Updated: …" lines.
  function gdSideBySideCompact() {
    var fields = gdFields();
    var locked = gdLocked();
    var n = fields.length + 1;
    var oneLine = function (f, updated) {
      var t = updated ? f.text : f.curText;
      return Array.isArray(t) ? t.join(", ") : String(t == null ? "" : t);
    };
    var dot = function (f) {
      return f.changed
        ? // No visible dot (Andrian 2026-12-18): the value alone, medium weight; screen readers still hear "Updated".
          '<span class="sr-only">Updated: </span>'
        : "";
    };
    // The vendor's value on one line.
    // Locked: a calm gray skeleton bar per row (no blurred text / badges / dots); the centre circle is the lock.
    var BAR_WIDTHS = ["w-1/2", "w-4/5", "w-2/5", "w-3/5", "w-3/4", "w-1/2", "w-2/5", "w-2/5"];
    // Multi-line values (Billing Address) keep their lines, like the plain card; everything else is one line.
    var isLines = function (t) {
      return Array.isArray(t);
    };
    var bar = function (w) {
      // h-5 slot = one text line; soft blur on the bar only (no clipping box around it).
      return '<span class="flex h-5 w-full items-center"><span class="block h-2.5 rounded-full bg-gray-200 blur-xs dark:bg-white/10 ' + w + '"></span></span>';
    };
    var updatedValue = function (f, i) {
      if (locked) {
        // Locked: a bar on every row, so there is "content" behind the lock (badge rows = a short pill).
        if (f.html) {
          return '<span aria-hidden="true" class="flex h-5 w-full items-center"><span class="block h-4 w-16 rounded-full bg-gray-200 blur-xs dark:bg-white/10"></span></span>';
        }
        var count = isLines(f.text) ? f.text.length : 1;
        var bars = "";
        for (var k = 0; k < count; k++) bars += bar(BAR_WIDTHS[(i + k) % BAR_WIDTHS.length]);
        return '<span aria-hidden="true" class="flex w-full flex-col">' + bars + "</span>";
      }
      // Unlocked: only the changed fields carry a value (Andrian 2026-12-18); the other cells stay empty.
      if (!f.changed) return '<span class="sr-only">No change</span>';
      // "Apply Change" right-aligned on the first line; pr-2 + the cell's -mr-2 = 12px from the tint edge.
      // Side by side: no per-row link (one "Apply All Updates" in the column header instead, Andrian 2026-12-18).
      var link = "";
      if (isLines(f.text)) {
        return (
          dot(f) +
          '<span data-vp-gd-clear class="flex w-full min-w-0 flex-col transition duration-500 ease-out motion-reduce:transition-none' +
          (state.gdReveal ? " blur-xs" : "") +
          (f.changed ? " font-medium text-gray-900 dark:text-white" : " text-gray-400 dark:text-gray-500") +
          '"><span class="flex min-w-0 flex-wrap items-baseline gap-x-2"><span class="min-w-0 truncate">' +
          escapeHtml(f.text[0]) +
          "</span>" +
          link +
          "</span>" +
          f.text
            .slice(1)
            .map(function (l) {
              return "<span>" + escapeHtml(l) + "</span>";
            })
            .join("") +
          "</span>"
        );
      }
      if (f.html) {
        var badgeHtml = locked
          ? '<span aria-hidden="true" class="-mx-1 px-1 blur-xs select-none">' + f.html + "</span>"
          : '<span data-vp-gd-clear class="transition duration-500 ease-out motion-reduce:transition-none' +
            (state.gdReveal ? " blur-xs" : "") +
            (f.changed ? "" : " opacity-60") +
            '">' +
            f.html +
            "</span>";
        return dot(f) + badgeHtml;
      }
      var text = oneLine(f, true);
      if (locked) {
        // Stand-in capped to fit the column: no truncate box, so the blur fades out softly.
        return dot(f) + '<span aria-hidden="true" class="-mx-1 px-1 whitespace-nowrap blur-xs select-none">' + escapeHtml(gdScramble(text).slice(0, 18)) + "</span>";
      }
      return (
        dot(f) +
        // flex-wrap: when value + link don't fit the column, the link drops under the value, right-aligned.
        // The vendor's value wraps (like the address) instead of being cut off (Andrian 2026-12-18).
        '<span class="flex w-full min-w-0 flex-wrap items-baseline gap-x-2"><span data-vp-gd-clear class="min-w-0 break-words transition duration-500 ease-out motion-reduce:transition-none' +
        (state.gdReveal ? " blur-xs" : "") +
        (f.changed ? " font-medium text-gray-900 dark:text-white" : " text-gray-400 dark:text-gray-500") +
        '">' +
        escapeHtml(text) +
        "</span>" +
        link +
        "</span>"
      );
    };
    var currentValue = function (f) {
      var html;
      if (f.curHtml) html = f.curHtml;
      else if (isLines(f.curText)) html = "<span>" + f.curText.map(escapeHtml).join("<br />") + "</span>";
      else {
        var text = oneLine(f, false);
        html = '<span class="min-w-0 truncate" data-tooltip="' + escapeHtml(text) + '">' + escapeHtml(text) + "</span>";
      }
      return f.applied ? '<span class="flex min-w-0 flex-wrap items-start gap-x-2 gap-y-1">' + html + gdUpdatedPill(f.key) + "</span>" : html;
    };
    var applyAll =
      !locked && gdApplyPerField && fields.some(function (f) {
        return f.changed;
      })
        ? gdApplyLink("", "Set as current", "Set updated values as current for every changed field")
        : "";
    var head = function (text) {
      return '<span class="type-label-small text-gray-500 dark:text-gray-400">' + text + "</span>";
    };
    var grid =
      // 20 tracks: no column gap (19 gaps would eat the width), the cells carry the spacing (pr-3, pl-2 in the tint).
      // Row gap = the plain Vendor Details rows (gap-4).
      '<div class="relative grid grid-cols-20 gap-y-4 text-sm/5 max-sm:hidden">' +
      '<div aria-hidden="true" class="col-start-14 col-span-7 row-start-1 row-span-' + n + ' -mt-3 -mr-4 -mb-3 -ml-1 rounded-md bg-gray-50 dark:bg-white/5"></div>' +
      '<div class="col-start-7 col-span-7 row-start-1 pr-2">' + head("Current") + "</div>" +
      // pr-2 + the cell's -mr-2 = 12px from the tint edge, like the By field link.
      // Short "Updated" so the header + "Set as current" fit one line at 1280 (sr: "Updated by vendor").
      // Even 12px inset inside the tint (Andrian 2026-12-18): tint -ml-1 -mr-4 -my-3 around the column; cells pl-2
      // (4 + 8 = 12 from the left edge), header -mr-3 + pr-2 (12 from the right edge); "Updated" + "Set as current"
      // fit one line at 1280 (49 + 89 + 4 <= 146).
      '<div class="col-start-14 col-span-7 row-start-1 -mr-3 flex flex-wrap items-baseline justify-between gap-x-1 pl-2 pr-2">' +
      head('Updated<span class="sr-only"> by vendor</span>') +
      applyAll +
      "</div>" +
      fields
        .map(function (f, i) {
          var r = " row-start-" + (i + 2);
          return (
            '<div class="col-start-1 col-span-6 truncate pr-2 font-medium text-gray-900 dark:text-white' + r + '">' + escapeHtml(f.label) + "</div>" +
            '<div' + (f.applied ? ' data-vp-gd-applied-row="' + f.key + '"' : "") + ' class="relative isolate col-start-7 col-span-7 flex min-w-0 items-start gap-2 pr-2 text-gray-700 dark:text-gray-300' + r + '">' + currentValue(f) + "</div>" +
            '<div class="relative col-start-14 col-span-7 -mr-3 flex min-w-0 items-start pl-2 pr-1 text-gray-700 dark:text-gray-300' + r + '">' + updatedValue(f, i) + "</div>"
          );
        })
        .join("") +
      (locked ? '<div class="relative col-start-14 col-span-7 row-start-1 row-span-' + n + ' -mt-3 -mr-4 -mb-3 -ml-1">' + gdLockButton("", true) + "</div>" : "") +
      "</div>";
    // Phones: the current rows, then one "Updated by vendor" block (one click target + lock circle while locked).
    var phoneRows = function (valueFn, onlyChanged) {
      return fields
        .filter(function (f) {
          return !onlyChanged || f.changed;
        })
        .map(function (f, i) {
          return (
            '<div class="flex min-w-0 flex-col gap-0.5"><div class="font-medium text-gray-900 dark:text-white">' +
            escapeHtml(f.label) +
            '</div><div class="flex min-w-0 items-start gap-1.5 text-gray-700 dark:text-gray-300">' +
            valueFn(f, i) +
            "</div></div>"
          );
        })
        .join("");
    };
    var phone =
      '<div class="flex flex-col gap-4 text-sm/5 sm:hidden">' +
      '<div class="flex flex-col gap-2.5">' +
      phoneRows(currentValue) +
      "</div>" +
      '<div class="relative flex flex-col gap-2.5 rounded-md bg-gray-50 p-4 dark:bg-white/5">' +
      '<div class="flex items-baseline justify-between gap-2">' +
      head("Updated by vendor") +
      applyAll +
      "</div>" +
      phoneRows(updatedValue, true) +
      (locked ? gdLockButton("", true) : "") +
      "</div></div>";
    return grid + phone;
  }

  // ── F: side by side (Current | Updated by vendor) ──

  // Every Vendor Details field with its current value and the vendor's global value.
  function gdFields() {
    var v = state.vendor;
    var p = state.profile;
    var up = gdUpdates();
    var badge = function (val) {
      return val === "present" ? presentBadge() : "---";
    };
    var list = [
      { label: "Entity Type", cur: escapeHtml(p.entityType), text: p.entityType },
      { key: "name", label: "Business Name", cur: escapeHtml(gdEffective("name", v.name)), text: gdEffective("name", v.name) },
      {
        label: "ID",
        cur:
          '<span class="flex items-center gap-2.5"><span class="min-w-0 flex-1">' +
          escapeHtml(v.companyId) +
          '</span><button type="button" data-vp-copy="' +
          escapeHtml(v.companyId) +
          '" class="cursor-pointer rounded p-0.5 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-blue-600 dark:hover:bg-white/10"><span class="sr-only">Copy ID</span>' +
          icon("copy.svg", 18) +
          "</button></span>",
        text: v.companyId,
      },
      { label: "Onboarded Since", cur: escapeHtml(p.onboardedSince), text: p.onboardedSince },
      { key: "billingAddress", label: "Billing Address", cur: gdEffective("billingAddress", p.billingAddress).map(escapeHtml).join("<br />"), text: gdEffective("billingAddress", p.billingAddress) },
      { label: "Payment Terms", cur: escapeHtml(p.paymentTerms), text: p.paymentTerms },
      { key: "tin", label: "TIN", cur: badge(p.tin), html: badge(p.tin) },
      { label: "W9", cur: badge(p.w9), html: badge(p.w9) },
    ];
    if (vpPage() === "v2") {
      // v2 (Figma): "Record ID"; W9 kept like v1 (Andrian 2026-12-18).
      list.forEach(function (f) {
        if (f.label === "ID") f.label = "Record ID";
      });
    }
    list.forEach(function (f) {
      f.curText = f.text;
      f.curHtml = f.html || (f.label === "ID" ? f.cur : null);
      f.changed = !!(f.key && up[f.key]);
      f.applied = !!(f.key && !f.changed && gdApplied()[f.key]);
      if (f.changed) {
        f.text = up[f.key];
        f.html = null;
      }
    });
    return list;
  }

  // The vendor's value: blurred placeholder while locked (never the real text), readable once enabled.
  function gdGlobalValue(f) {
    var lines = f.html ? null : Array.isArray(f.text) ? f.text : [f.text];
    if (gdLocked()) {
      return (
        '<span aria-hidden="true" class="-mx-1 block px-1 blur-xs select-none">' +
        (lines
          ? lines
              .map(function (l) {
                return escapeHtml(gdScramble(l));
              })
              .join("<br />")
          : f.html) +
        "</span>"
      );
    }
    return (
      '<span data-vp-gd-clear class="block transition duration-500 ease-out motion-reduce:transition-none' +
      (state.gdReveal ? " blur-xs" : "") +
      // Only the changed values stand out; unchanged ones are muted (badges faded).
      (f.changed ? " font-medium text-gray-900 dark:text-white" : f.html ? " opacity-60" : " text-gray-400 dark:text-gray-500") +
      '">' +
      (lines ? lines.map(escapeHtml).join("<br />") : f.html) +
      "</span>"
    );
  }

  // circle = F: a white lock circle centred over the blurred column (hover follows the whole target).
  function gdLockButton(extra, circle) {
    return (
      '<button type="button" data-vp-gd-access aria-haspopup="dialog" data-tooltip="Get access to view the new values" class="group/lock absolute inset-0 z-10 flex cursor-pointer items-center justify-center rounded-md hover:bg-gray-900/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:hover:bg-white/5 dark:focus-visible:outline-blue-400' +
      (extra ? " " + extra : "") +
      '"><span class="sr-only">Updated values hidden. Get access to view them.</span>' +
      (circle
        ? '<span aria-hidden="true" class="flex size-12 items-center justify-center rounded-full bg-white text-gray-500 shadow-sm ring-1 ring-gray-900/5 transition-colors group-hover/lock:text-gray-700 group-hover/lock:ring-gray-900/10 motion-reduce:transition-none dark:bg-gray-800 dark:text-gray-400 dark:ring-white/10 dark:group-hover/lock:text-gray-200 dark:group-hover/lock:ring-white/20">' +
          GD_ICON_LOCK.replace("size-3.5", "size-5") +
          "</span>"
        : "") +
      "</button>"
    );
  }

  // sm+: one grid, label | Current | Updated by vendor (tinted column; one click target over it while locked).
  // Phones: the current rows as now, then an "Updated by vendor" block under them.
  function gdSideBySide(currentRowsHtml) {
    var fields = gdFields();
    var locked = gdLocked();
    var n = fields.length + 1;
    var colHead = function (text) {
      return '<span class="type-label-small text-gray-500 dark:text-gray-400">' + text + "</span>";
    };
    var label = function (f) {
      return escapeHtml(f.label);
    };
    // Right-column value + the "Updated" badge (never blurred, so the changed rows show while locked).
    var value = function (f) {
      return (
        '<div class="flex flex-wrap items-start gap-x-2 gap-y-1"><div class="min-w-0">' +
        gdGlobalValue(f) +
        "</div>" +
        (f.changed ? gdBadge() : "") +
        "</div>"
      );
    };
    var grid =
      '<div class="relative grid grid-cols-3 gap-x-4 gap-y-4 text-sm/5 max-sm:hidden">' +
      // Tinted "Updated by vendor" column behind its cells.
      '<div aria-hidden="true" class="col-start-3 row-start-1 row-span-' + n + ' -mx-2 -my-2 rounded-md bg-gray-50 dark:bg-white/5"></div>' +
      '<div class="col-start-1 row-start-1"></div>' +
      '<div class="col-start-2 row-start-1">' + colHead("Current") + "</div>" +
      '<div class="col-start-3 row-start-1 flex items-center gap-1">' +
      (locked ? '<span class="text-gray-400 dark:text-gray-500">' + GD_ICON_LOCK + "</span>" : "") +
      colHead("Updated by vendor") +
      "</div>" +
      fields
        .map(function (f, i) {
          var r = " row-start-" + (i + 2);
          return (
            '<div class="col-start-1 font-medium text-gray-900 dark:text-white' + r + '">' + label(f) + "</div>" +
            '<div class="col-start-2 min-w-0 text-gray-700 dark:text-gray-300' + r + '">' + f.cur + "</div>" +
            '<div class="col-start-3 min-w-0 text-gray-700 dark:text-gray-300' + r + '">' + value(f) + "</div>"
          );
        })
        .join("") +
      (locked
        ? '<div class="relative col-start-3 row-start-1 row-span-' + n + ' -mx-2 -my-2">' + gdLockButton() + "</div>"
        : "") +
      "</div>";
    var phone =
      '<div class="flex flex-col gap-4 sm:hidden">' +
      currentRowsHtml +
      '<div class="relative mt-2 flex flex-col gap-3 rounded-md bg-gray-50 p-4 text-sm/5 dark:bg-white/5">' +
      '<div class="flex items-center gap-1">' +
      (locked ? '<span class="text-gray-400 dark:text-gray-500">' + GD_ICON_LOCK + "</span>" : "") +
      colHead("Updated by vendor") +
      "</div>" +
      fields
        .map(function (f) {
          return (
            '<div class="flex flex-col gap-1"><div class="font-medium text-gray-900 dark:text-white">' +
            label(f) +
            '</div><div class="text-gray-700 dark:text-gray-300">' +
            value(f) +
            "</div></div>"
          );
        })
        .join("") +
      (locked ? gdLockButton() : "") +
      "</div></div>";
    return grid + phone;
  }

  // E readable: where the "New" marker goes, ?newpos=a|b|c (compare, 2026-12-18). Label TODO(confirm)
  // a = "NEW" label above, b = "NEW ·" inline before the first line, c = "New" pill after the first line.
  var GD_NEW_LABEL = '<span aria-hidden="true" class="shrink-0 text-xs/5 font-medium tracking-wide text-blue-600 uppercase dark:text-blue-400">New</span>';
  function gdNewPlacement(key) {
    var value = "text-sm/5 font-medium text-gray-900 dark:text-white";
    if (gdNewPos === "5") {
      var applyBtn = gdApplyPerField
        ? '<button type="button" data-vp-gd-apply-field="' +
          key +
          '" data-tooltip="Replace the current value with the vendor\u2019s update" class="mr-auto shrink-0 cursor-pointer rounded-sm text-xs/4 font-semibold whitespace-nowrap text-blue-600 transition-colors hover:text-blue-700 active:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:hover:text-blue-300 dark:active:text-blue-200 dark:focus-visible:outline-blue-400">Set as current<span class="sr-only"> ' +
          escapeHtml(GD_FIELD_LABELS[key]) +
          "</span></button>"
        : "";
      // v1 + v2 (Andrian 2026-12-21, option B): caption, value (2 px), then "Set as current" on its own line,
      // left-aligned (6 px = gap-0.5 + mt-1). v1 keeps its gray-50 box; v2VendorDetailsBox restyles it there
      // (bg-gray-100 px-3 py-2). Caption TODO(confirm)
      return (
        '<div class="mt-0.5 flex min-w-0 flex-col gap-0.5 self-stretch rounded-md bg-gray-50 px-2.5 py-2.5 dark:bg-white/5">' +
        '<span aria-hidden="true" class="text-xs/4 font-medium text-gray-500 dark:text-gray-400">Vendor\u2019s update</span>' +
        '<div class="text-sm/5 text-gray-900 dark:text-white">' +
        gdNewValue(key, "<br />", "Vendor\u2019s update: ") +
        "</div>" +
        (applyBtn ? '<div class="mt-1 flex">' + applyBtn + "</div>" : "") +
        "</div>"
      );
    }
    if (gdNewPos === "1") {
      return (
        '<div class="min-w-0 text-sm/5 text-gray-500 dark:text-gray-400">' +
        '<span aria-hidden="true">New: </span>' +
        gdNewValue(key, "<br />", "Updated value: ") +
        "</div>"
      );
    }
    if (gdNewPos === "3") {
      return (
        '<div class="flex min-w-0 items-start gap-1.5">' +
        GD_NEW_LABEL +
        '<span aria-hidden="true" class="text-sm/5 text-gray-400 dark:text-gray-500">\u00b7</span>' +
        '<div class="min-w-0 ' + value + '">' +
        gdNewValue(key, "<br />", "Updated value: ") +
        "</div></div>"
      );
    }
    if (gdNewPos === "4") {
      var raw = gdUpdates()[key];
      var lines = Array.isArray(raw) ? raw : [raw];
      // Smallest pill: text-xs/4, px-1.5, no vertical padding.
      var pill =
        '<span aria-hidden="true" class="inline-flex shrink-0 items-center rounded-full border px-1.5 text-xs/4 font-medium ' + TONES.blue + '">New</span>';
      return (
        // Thin blue rule on the left groups the new value (address = 3 lines in the same block).
        '<div data-vp-gd-clear class="mt-0.5 min-w-0 border-l-2 border-blue-500 pl-2.5 transition duration-500 ease-out motion-reduce:transition-none dark:border-blue-400 ' +
        value +
        (state.gdReveal ? " blur-xs" : "") +
        '"><span class="sr-only">Updated value: </span>' +
        '<div class="flex flex-wrap items-center gap-x-2">' + escapeHtml(lines[0]) + pill + "</div>" +
        lines.slice(1).map(function (l) {
          return "<div>" + escapeHtml(l) + "</div>";
        }).join("") +
        "</div>"
      );
    }
    return (
      '<div class="flex min-w-0 flex-col gap-0.5">' +
      GD_NEW_LABEL.replace("text-xs/5", "text-xs/4") +
      '<div class="' + value + '">' +
      gdNewValue(key, "<br />", "Updated value: ") +
      "</div></div>"
    );
  }

  function gdAccessButton() {
    return '<button type="button" data-vp-gd-access aria-haspopup="dialog" class="' + GD_BTN + '">Get Access</button>';
  }

  // globalParty.updatedAt ("YYYY-MM-DD") → "Dec 12, 2026"; "" without a date.
  function gdManageLink() {
    // SMART System Link Secondary, size sm = SEButton("linkSecondary", "sm") verbatim (src/scripts/smart-enroll/buttons.js);
    // -my-1 -mr-2 keep the ribbon height and right edge.
    return '<button type="button" data-vp-gd-manage aria-haspopup="dialog" class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none gap-1 rounded px-2 py-1 text-sm/5 text-gray-700 hover:bg-gray-100 hover:text-gray-800 disabled:text-gray-500 disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white dark:disabled:text-gray-400 dark:disabled:hover:bg-transparent -my-1 -mr-2 ml-auto shrink-0 whitespace-nowrap">Manage Subscription</button>';
  }

  function gdFormatDate(iso) {
    var d = iso ? new Date(iso) : new Date();
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function gdUpdatedAt() {
    var raw = (state.vendor.globalParty || {}).updatedAt;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw || "");
    if (!m) return "";
    return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  // "The vendor updated 2 details on Dec 12, 2026" (one sentence; date medium). Date format TODO(confirm)
  function gdSentence(n) {
    var when = gdUpdatedAt();
    return (
      "<span>The vendor updated " +
      gdDetailsText(n) +
      (when ? ' on <span class="font-medium text-gray-700 dark:text-gray-200">' + escapeHtml(when) + "</span>" : "") +
      "</span>"
    );
  }

  function gdDetailsText(n) {
    return n + (n === 1 ? " detail" : " details");
  }

  // Vendor Details header: variant c carries the button and a subtle line.
  function gdCardHeader() {
    var n = gdCount();
    if (gdVariant !== "c" || !n) return cardHeader("Vendor Details", "Business details and application.");
    var status = globalDataStatus();
    var line;
    var action;
    if (status === "available" && gdVariant === "e") {
      // E: gray line (the "Updated" badges stay the only blue accent) + update date.
      line =
        '<p class="flex flex-wrap items-center gap-x-1.5 type-label-small text-gray-600 dark:text-gray-300">' +
        '<span class="text-gray-400 dark:text-gray-500">' +
        GD_ICON_LOCK +
        "</span>" +
        gdSentence(n) +
        "</p>";
      action = gdAccessButton().replace("max-sm:ml-8 ", "");
    } else if (status === "available") {
      line =
        '<p class="flex items-center gap-1.5 type-label-small text-blue-700 dark:text-blue-300">' +
        GD_ICON_LOCK +
        gdSentence(n) +
        "</p>";
      action = gdAccessButton().replace("max-sm:ml-8 ", "");
    } else {
      var plan = GLOBAL_DATA_PLANS[status.plan] || GLOBAL_DATA_PLANS.subscription;
      line =
        '<p data-vp-gd-box tabindex="-1" class="flex items-center gap-1.5 type-label-small text-green-700 focus:outline-none dark:text-green-300">' +
        GD_ICON_CHECK_SM +
        "Global data updates enabled \u00b7 " +
        escapeHtml(plan.label) +
        "</p>";
      action = '<button type="button" disabled title="Available in a later iteration" class="' + GD_BTN.replace("max-sm:ml-8 ", "") + '">Review Changes</button>';
    }
    return (
      '<div class="flex flex-col gap-3 p-6 sm:flex-row sm:items-start">' +
      '<div class="flex min-w-0 flex-1 flex-col gap-1">' +
      '<h2 class="text-lg/6 font-semibold text-gray-900 dark:text-white">Vendor Details</h2>' +
      '<p class="text-sm/5 text-gray-500 dark:text-gray-400">Business details and application.</p>' +
      line +
      "</div>" +
      action +
      '</div><div class="h-px bg-gray-200 dark:bg-white/10"></div>'
    );
  }

  // Variants a / b: compact strip under the card header (blue locked, green enabled).
  function gdCardStrip() {
    var n = gdCount();
    if (/^[cefghi]$/.test(gdVariant) || !n) return "";
    var status = globalDataStatus();
    if (status === "available") {
      return gdBox(
        "blue",
        GD_ICON_INFO,
        "This vendor has updated " + gdDetailsText(n),
        "Get access to view the new values. Your vendor record only changes when you apply an update.",
        gdAccessButton(),
      );
    }
    var plan = GLOBAL_DATA_PLANS[status.plan] || GLOBAL_DATA_PLANS.subscription;
    return gdBox(
      "green",
      GD_ICON_CHECK,
      "Global data updates enabled",
      plan.label + " plan active. Review the vendor\u2019s updates and apply only what you need.",
      '<button type="button" disabled title="Available in a later iteration" class="' + GD_BTN + '">Review Changes</button>',
    );
  }

  // ── Demo controls (prototype only) ──
  // Copied from the Paid Benefits demo (sx-paid-benefits.js on main, = SMART Enroll shell.js #se-demo-bar): a "Demo"
  // switch bottom-right; on = a small panel above it. Picks apply in place (URL replaceState + render, no reload).
  // ?gddemo=0 hides it (clean screenshots).
  // Two separate states (Andrian 2026-12-18): demo mode on/off (the toggle) and the panel open/closed (light-dismiss).
  var GD_DEMO_ON_KEY = "sx_vp_gd_demo_on_v1"; // localStorage, "1" = demo mode on
  var GD_DEMO_PANEL_KEY = "sx_vp_gd_demo_panel_v1"; // localStorage, "0" = panel closed (demo still on)
  // Pill = one rounded shell, two buttons: "Demo" label (opens / closes the panel) + the on/off switch.
  var GD_DEMO_PILL =
    "inline-flex items-center rounded-lg bg-white text-xs/4 font-medium text-gray-700 shadow-lg ring-1 ring-gray-900/10 dark:bg-gray-800 dark:text-gray-200 dark:ring-white/10";
  var GD_DEMO_PILL_LABEL =
    "cursor-pointer self-stretch rounded-l-lg py-1 pr-2 pl-3 hover:bg-gray-50 hover:text-gray-900 active:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:hover:bg-gray-700 dark:hover:text-white dark:active:bg-gray-600 dark:focus-visible:outline-blue-400";
  var GD_DEMO_PILL_SWITCH =
    "group flex cursor-pointer items-center self-stretch rounded-r-lg py-1 pr-1 pl-1 hover:bg-gray-50 active:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:hover:bg-gray-700 dark:active:bg-gray-600 dark:focus-visible:outline-blue-400";
  var GD_DEMO_ROW =
    "group flex w-full cursor-pointer items-center justify-between gap-4 rounded-md px-2 py-1.5 text-left text-xs/4 text-gray-700 hover:bg-gray-50 active:bg-gray-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent dark:text-gray-300 dark:hover:bg-white/5 dark:active:bg-white/10 dark:focus-visible:outline-blue-400";
  // Compact segmented option (components skill › Segmented control, SD Scenario panel size).
  var GD_DEMO_OPTION =
    "relative flex min-h-6 cursor-pointer items-center justify-center rounded-md px-1.5 py-0.5 text-center text-xs leading-4 font-medium text-gray-600 hover:bg-white/60 hover:text-gray-900 has-checked:bg-white has-checked:text-gray-900 has-checked:shadow-xs has-checked:ring-1 has-checked:ring-gray-900/5 has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-blue-600 dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white dark:has-checked:bg-white/15 dark:has-checked:text-white dark:has-checked:ring-white/10 dark:has-focus-visible:outline-blue-400 has-disabled:cursor-not-allowed has-disabled:hover:bg-transparent has-disabled:hover:text-gray-600 dark:has-disabled:hover:text-gray-400";
  // Link button xs (components skill › Buttons).
  var GD_DEMO_LINK =
    "inline-flex cursor-pointer items-center justify-center gap-1 rounded px-1.5 py-0.5 text-xs/4 font-semibold text-blue-600 transition-colors hover:text-blue-700 active:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:hover:text-blue-300 dark:active:text-blue-200 dark:focus-visible:outline-blue-400";

  function gdDemoOn() {
    try {
      return window.localStorage.getItem(GD_DEMO_ON_KEY) === "1";
    } catch (e) {
      return false;
    }
  }

  // Panel visible = demo on and not dismissed.
  function gdDemoOpen() {
    try {
      return gdDemoOn() && window.localStorage.getItem(GD_DEMO_PANEL_KEY) !== "0";
    } catch (e) {
      return false;
    }
  }

  function gdDemoStore(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (e) {
      // Private mode.
    }
  }

  function gdDemoClose(returnFocus) {
    if (!gdDemoOpen()) return;
    gdDemoStore(GD_DEMO_PANEL_KEY, "0"); // panel only: demo mode stays on
    renderGdDemo();
    var sw = returnFocus && document.getElementById("vp-gd-demo-label");
    if (sw) sw.focus();
  }

  function gdToggleTrack() {
    return (
      '<span aria-hidden="true" class="relative inline-flex h-5 w-9 shrink-0 rounded-full bg-gray-200 inset-ring inset-ring-gray-900/5 transition-colors duration-200 ease-in-out group-aria-checked:bg-blue-600 motion-reduce:transition-none dark:bg-white/10 dark:inset-ring-white/10 dark:group-aria-checked:bg-blue-500">' +
      '<span class="absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-xs ring-1 ring-gray-900/5 transition-transform duration-200 ease-in-out group-aria-checked:translate-x-4 motion-reduce:transition-none"></span></span>'
    );
  }

  function gdSyncUrl() {
    var params = new URLSearchParams(window.location.search);
    params.delete("globaldata");
    if (globalDataMode) params.set("globaldata", globalDataMode);
    if (gdAfter === "review") params.set("unlocked", "review");
    else params.delete("unlocked");
    if (gdNewPos === GD_NEW_DEFAULT) params.delete("newpos");
    else params.set("newpos", gdNewPos);
    if (gdVariant === GD_DEFAULT_VARIANT) params.delete("gdv");
    else params.set("gdv", gdVariant);
    var qs = params.toString();
    try {
      window.history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : "") + window.location.hash);
    } catch (e) {
      // URL stays as is.
    }
  }

  function gdDemoRows() {
    var status = globalDataStatus();
    var id = state.vendor.id;
    return [
      {
        id: "updates",
        label: "New data from vendor",
        hint: "The vendor has new data on the global profile",
        on: !!status,
        set: function (on) {
          // "on" shows the indicator on any vendor (demo updates when the vendor has none) and always starts
          // locked; "off" also drops Access enabled.
          var all = readGlobalData();
          delete all[id];
          writeGlobalData(all);
          gdDropDemoEvents(); // access drops too: so do the entries the Access toggle added
          globalDataMode = on ? "on" : "off";
        },
      },
      {
        id: "enabled",
        label: "Access paid",
        hint: "Service paid: the updated values are visible",
        on: !!status && status !== "available",
        needsUpdates: true,
        set: function (on) {
          var all = readGlobalData();
          if (on) all[id] = { plan: "subscription", at: new Date().toISOString() };
          else delete all[id];
          writeGlobalData(all);
          // As if paid: the same Enable entry; off removes the entries the toggle added.
          if (on) gdAddEvent("Global Data Updates Enabled", gdEnableEventText("subscription"), true);
          else gdDropDemoEvents();
          globalDataMode = "on";
        },
      },
    ];
  }

  // Under Layout: By field + access enabled only.
  function gdDemoFlagRows() {
    return [
      {
        id: "applyField",
        label: "Set as current",
        hint: "Set each value from its box",
        on: gdApplyPerField,
        set: function (on) {
          gdApplyPerField = on;
        },
      },
    ];
  }

  function gdDemoGroup(label, inner, first) {
    return (
      '<div class="flex flex-col gap-3 px-2 py-3' +
      (first ? "" : " border-t border-gray-200 dark:border-white/10") +
      '"><p class="text-xs/4 font-medium text-gray-500 dark:text-gray-400">' +
      escapeHtml(label) +
      "</p>" +
      inner +
      "</div>"
    );
  }

  // One segmented row: label left, a w-44 control right (components skill › Segmented control, compact).
  function gdDemoSeg(id, label, options) {
    return (
      '<div data-vp-gd-demo-' + id + ' class="flex min-h-8 items-center justify-between gap-2">' +
      '<span id="vp-gd-demo-' + id + '-label" class="min-w-0 truncate text-xs/4 font-medium text-gray-900 dark:text-white">' +
      escapeHtml(label) +
      "</span>" +
      '<div role="radiogroup" aria-labelledby="vp-gd-demo-' + id + '-label" class="grid w-44 shrink-0 grid-cols-2 gap-0.5 rounded-lg bg-gray-100 p-0.5 dark:bg-white/5">' +
      options
        .map(function (o) {
          return '<label class="' + GD_DEMO_OPTION + '"><input type="radio" name="vp-gd-demo-' + id + '" value="' + o[0] + '" class="sr-only" />' + escapeHtml(o[1]) + "</label>";
        })
        .join("") +
      "</div></div>"
    );
  }

  function gdDemoApply(focusSel) {
    gdSyncUrl();
    render();
    renderGdDemo();
    var bar = document.getElementById("vp-gd-demo-bar");
    var el = focusSel && bar && bar.querySelector(focusSel);
    if (el) el.focus();
  }

  function renderGdDemo() {
    if (!state.vendor || !document.body) return;
    if (new URLSearchParams(window.location.search).get("gddemo") === "0") return;
    var bar = document.getElementById("vp-gd-demo-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "vp-gd-demo-bar";
      bar.setAttribute("role", "region");
      bar.setAttribute("aria-label", "Demo controls");
      bar.setAttribute("data-toast-avoid", "");
      // Phones (< 640): in the page flow after the content, so it never covers the page.
      bar.className = "z-20 flex flex-col items-center gap-2 p-4 sm:fixed sm:right-4 sm:bottom-4 sm:items-end sm:p-0";
      bar.innerHTML =
        // Groups (Andrian 2026-12-18): Page / Vendor / Display / Plan, gray xs group labels, hairlines between groups.
        // Every row: label left, control right, min-h-8, 12 px apart; segmented controls one width (w-44), toggles in
        // one right column. Rows that don't apply are hidden (Set per field: By field + access; Plan: access).
        // Tall panel scrolls: max height = viewport minus the Demo pill and margins (no Tailwind step for that).
        '<div data-vp-gd-demo-panel id="vp-gd-demo-panel" class="w-80 max-w-full overflow-y-auto rounded-lg bg-white p-2 shadow-lg ring-1 ring-gray-900/10 sm:max-h-[calc(100dvh-5rem)] dark:bg-gray-800 dark:ring-white/10">' +
        '<p class="px-2 pt-1 pb-2 text-xs/4 font-semibold text-gray-900 dark:text-white">Global data demo</p>' +
        gdDemoGroup("Page", gdDemoSeg("page", "Vendor Page", [["v1", "v1"], ["v2", "v2"]]), true) +
        gdDemoGroup("Vendor", '<div data-vp-gd-demo-rows class="flex flex-col gap-3"></div>') +
        gdDemoGroup(
          "Display",
          gdDemoSeg("layout", "Layout", [["e", "By field"], ["f", "Side by side"]]) +
            '<div data-vp-gd-demo-flags class="flex flex-col gap-3"></div>' +
            // Only once a field was set as current: Expired = 8 days later (badges hidden, history kept).
            '<div data-vp-gd-demo-badge-row>' +
            gdDemoSeg("badge", "Updated badge", [["recent", "Recent"], ["expired", "Expired"]]) +
            "</div>",
        ) +
        '<div data-vp-gd-demo-plan-group>' +
        gdDemoGroup("Plan", gdDemoSeg("plan", "Plan", [["subscription", "Subscription"], ["flat", "Flat Fee"]])) +
        "</div>" +
        '<div class="mt-2 flex justify-end border-t border-gray-200 px-1 pt-2 pb-0.5 dark:border-white/10">' +
        '<button type="button" data-vp-gd-demo-reset class="' +
        GD_DEMO_LINK +
        '">Reset Demo</button></div>' +
        "</div>" +
        '<span class="' +
        GD_DEMO_PILL +
        '"><button type="button" id="vp-gd-demo-label" aria-controls="vp-gd-demo-panel" class="' +
        GD_DEMO_PILL_LABEL +
        '">Demo</button>' +
        '<button type="button" id="vp-gd-demo-switch" role="switch" aria-label="Demo mode" class="' +
        GD_DEMO_PILL_SWITCH +
        '">' +
        gdToggleTrack() +
        "</button></span>";
      document.body.appendChild(bar);
      // Room at the page end (sm+) so the fixed switch never covers the last row once scrolled down.
      document.body.classList.add("sm:pb-16");
      // Toggle: the only control that turns demo mode off (panel closes with it); on = panel opens.
      bar.querySelector("#vp-gd-demo-switch").addEventListener("click", function () {
        var on = !gdDemoOn();
        gdDemoStore(GD_DEMO_ON_KEY, on ? "1" : "0");
        gdDemoStore(GD_DEMO_PANEL_KEY, on ? "1" : "0");
        renderGdDemo();
      });
      // "Demo" label: opens / closes the panel (turns demo mode on first if it was off).
      bar.querySelector("#vp-gd-demo-label").addEventListener("click", function () {
        var open = !gdDemoOpen();
        if (open) gdDemoStore(GD_DEMO_ON_KEY, "1");
        gdDemoStore(GD_DEMO_PANEL_KEY, open ? "1" : "0");
        renderGdDemo();
      });
      bar.querySelector("[data-vp-gd-demo-panel]").addEventListener("click", function (e) {
        var btn = e.target.closest("[data-vp-gd-demo-row]");
        if (!btn || btn.disabled) return;
        var rowId = btn.getAttribute("data-vp-gd-demo-row");
        var r = gdDemoRows().concat(gdDemoFlagRows()).filter(function (x) {
          return x.id === rowId;
        })[0];
        if (!r) return;
        r.set(!r.on);
        gdDemoApply('[data-vp-gd-demo-row="' + rowId + '"]');
      });
      bar.addEventListener("change", function (e) {
        if (e.target.name === "vp-gd-demo-page") {
          try {
            window.localStorage.setItem(GD_PAGE_KEY, e.target.value);
          } catch (err) {
            // Private mode: this visit only.
          }
          gdDemoApply('input[name="vp-gd-demo-page"]:checked');
          return;
        }
        if (e.target.name === "vp-gd-demo-layout") {
          gdVariant = e.target.value;
          gdDemoApply('input[name="vp-gd-demo-layout"]:checked');
        } else if (e.target.name === "vp-gd-demo-badge") {
          var allB = readAppliedAll();
          var recB = allB[state.vendor.id];
          if (recB) {
            if (e.target.value === "expired") recB.badgeSim = "expired";
            else delete recB.badgeSim;
            writeAppliedAll(allB);
          }
          gdDemoApply('input[name="vp-gd-demo-badge"]:checked');
        } else if (e.target.name === "vp-gd-demo-plan") {
          // Same record the dialogs write (sessionStorage): survives refresh, cleared by Reset Demo.
          var all = readGlobalData();
          var rec = all[state.vendor.id];
          if (rec) {
            rec.plan = e.target.value;
            writeGlobalData(all);
          }
          gdDemoApply('input[name="vp-gd-demo-plan"]:checked');
        }
      });
      // Enter on a segmented option picks it (Space and the arrow keys already do).
      bar.addEventListener("keydown", function (e) {
        if (e.key === "Enter" && /^vp-gd-demo-(page|layout|plan)$/.test(e.target.name) && !e.target.checked) {
          e.preventDefault();
          e.target.click();
        }
      });
      bar.querySelector("[data-vp-gd-demo-reset]").addEventListener("click", function () {
        try {
          window.sessionStorage.removeItem(GLOBAL_DATA_KEY);
          window.sessionStorage.removeItem(GD_EVENTS_KEY);
          window.sessionStorage.removeItem(GD_APPLIED_KEY);
        } catch (err) {
          // Nothing stored.
        }
        try {
          window.localStorage.removeItem(GD_PAGE_KEY); // back to v1
        } catch (err2) {
          // Private mode.
        }
        // Always starts showing something: side by side, updates on, access off.
        globalDataMode = "on";
        gdVariant = GD_DEFAULT_VARIANT;
        gdNewPos = GD_NEW_DEFAULT;
        gdAfter = "inline";
        gdApplyPerField = true;
        gdDemoApply("[data-vp-gd-demo-reset]");
      });
      window.addEventListener("storage", function (e) {
        if (e.key === GD_DEMO_ON_KEY || e.key === GD_DEMO_PANEL_KEY) renderGdDemo();
      });
      // Light dismiss (like a popover): a press outside the bar closes the panel (the click itself still goes through,
      // so opening a dialog from the page closes it too); Esc closes it and returns focus to the Demo switch.
      document.addEventListener(
        "pointerdown",
        function (e) {
          if (gdDemoOpen() && !bar.contains(e.target)) gdDemoClose(false);
        },
        true,
      );
      // Tabbing out of the demo controls closes the panel too (demo mode stays on).
      bar.addEventListener("focusout", function (e) {
        if (gdDemoOpen() && e.relatedTarget && !bar.contains(e.relatedTarget)) gdDemoClose(false);
      });
      document.addEventListener("keydown", function (e) {
        if (e.key !== "Escape" || !gdDemoOpen() || document.querySelector("dialog[open]")) return;
        e.preventDefault();
        gdDemoClose(true);
      });
    }
    var open = gdDemoOpen();
    bar.querySelector("#vp-gd-demo-switch").setAttribute("aria-checked", gdDemoOn() ? "true" : "false");
    bar.querySelector("#vp-gd-demo-label").setAttribute("aria-expanded", open ? "true" : "false");
    var panel = bar.querySelector("[data-vp-gd-demo-panel]");
    panel.hidden = !open;
    var hasUpdates = !!globalDataStatus();
    var rowHtml = function (r, off) {
      return (
          '<button type="button" role="switch" data-vp-gd-demo-row="' +
          r.id +
          '" aria-checked="' +
          (r.on ? "true" : "false") +
          '"' +
          (off ? " disabled" : "") +
          ' title="' +
          escapeHtml(r.hint) +
          // -mx-2: the row's hover surface spans the group padding, so label and toggle line up with the segmented rows.
          '" class="-mx-2 min-h-8 ' +
          GD_DEMO_ROW.replace("flex w-full ", "flex ") +
          // One-line label; the longer hint is the title tooltip.
          '"><span class="truncate font-medium text-gray-900 dark:text-white">' +
          escapeHtml(r.label) +
          "</span>" +
          gdToggleTrack() +
          "</button>"
      );
    };
    panel.querySelector("[data-vp-gd-demo-rows]").innerHTML = gdDemoRows()
      .map(function (r) {
        return rowHtml(r, r.needsUpdates && !hasUpdates);
      })
      .join("");
    // Both layouts (By field callouts, Side by side cells) once access is enabled.
    // "Set per field" only where it applies (By field + access paid): hidden, not greyed.
    var flagsOn = hasUpdates && !gdLocked() && gdVariant === "e";
    var flagsEl = panel.querySelector("[data-vp-gd-demo-flags]");
    flagsEl.hidden = !flagsOn;
    flagsEl.innerHTML = flagsOn
      ? gdDemoFlagRows()
          .map(function (r) {
            return rowHtml(r, false);
          })
          .join("")
      : "";
    // Segmented row: Layout needs updates.
    var planRec = readGlobalData()[state.vendor.id];
    var planOn = hasUpdates && !gdLocked();
    panel.querySelector("[data-vp-gd-demo-plan-group]").hidden = !planOn;
    var anyApplied = Object.keys(gdApplied()).length > 0; // also after Cancel (values stay)
    panel.querySelector("[data-vp-gd-demo-badge-row]").hidden = !anyApplied;
    [
      ["page", vpPage(), true],
      ["layout", gdVariant, hasUpdates],
      ["plan", (planRec && planRec.plan) || "subscription", planOn],
      ["badge", gdAppliedRec().badgeSim === "expired" ? "expired" : "recent", true],
    ].forEach(function (cfg) {
      var rowEl = panel.querySelector("[data-vp-gd-demo-" + cfg[0] + "]");
      Array.prototype.forEach.call(rowEl.querySelectorAll("input"), function (input) {
        input.checked = input.value === cfg[1];
        input.disabled = !cfg[2];
      });
      rowEl.classList.toggle("opacity-50", !cfg[2]);
      rowEl.querySelector('[role="radiogroup"]').setAttribute("aria-disabled", cfg[2] ? "false" : "true");
    });
  }

  // ── Review vendor updates (test option ?unlocked=review) ──
  function gdReviewDialog() {
    return document.getElementById("vp-gd-review-dialog");
  }

  function gdReviewSync() {
    var d = gdReviewDialog();
    var any = d.querySelector("input[data-vp-gd-review-key]:checked");
    d.querySelector("[data-vp-gd-apply]").disabled = !any;
  }

  function gdReviewOpen() {
    var d = gdReviewDialog();
    if (!d || typeof d.showModal !== "function") return;
    var up = gdUpdates();
    var keys = Object.keys(up);
    var v = state.vendor;
    var p = state.profile;
    var current = { name: v.name, billingAddress: p.billingAddress, tin: p.tin === "present" ? "Present" : "---" };
    var lines = function (val) {
      return (Array.isArray(val) ? val : [val]).map(escapeHtml).join("<br />");
    };
    var when = gdUpdatedAt();
    d.querySelector("#vp-gd-review-text").textContent =
      "The vendor updated " + gdDetailsText(keys.length) + (when ? " on " + when : "") + ". Choose what to apply to your vendor record.";
    d.querySelector("[data-vp-gd-review-list]").innerHTML = keys
      .map(function (key) {
        var label = GD_FIELD_LABELS[key];
        return (
          '<div class="flex items-start gap-3 rounded-lg border border-gray-200 p-4 dark:border-white/10">' +
          '<app-checkbox checked aria-label="Apply ' + escapeHtml(label) + '" data-vp-gd-review-key="' + key + '" class="mt-0.5"></app-checkbox>' +
          '<div class="flex min-w-0 flex-1 flex-col gap-2">' +
          '<p class="type-title-small text-gray-900 dark:text-white">' + escapeHtml(label) + "</p>" +
          '<div class="grid grid-cols-1 gap-2 text-sm/5 sm:grid-cols-2 sm:gap-4">' +
          '<div class="flex min-w-0 flex-col gap-0.5"><span class="type-label-small text-gray-500 dark:text-gray-400">Current</span><span class="text-gray-500 dark:text-gray-400">' +
          lines(current[key]) +
          "</span></div>" +
          '<div class="flex min-w-0 flex-col gap-0.5"><span class="type-label-small text-gray-500 dark:text-gray-400">Updated</span><span class="font-medium text-gray-900 dark:text-white">' +
          lines(up[key]) +
          "</span></div></div></div></div>"
        );
      })
      .join("");
    if (!d.open) d.showModal();
    window.setTimeout(gdReviewSync, 0);
  }

  // "Apply Update" / "Apply All Updates" link (caption size, semibold like Link Primary, no padding). By field callouts + Side by side cells.
  function gdApplyLink(key, label, ariaLabel) {
    if (!key) {
      return (
        // Tooltips = shared data-tooltip (body-level, hover + keyboard focus, never clipped). Copy TODO(confirm)
        '<button type="button" data-vp-gd-apply-all data-tooltip="Replace all current values with the vendor\u2019s updates"' +
        (ariaLabel ? ' aria-label="' + escapeHtml(ariaLabel) + '"' : "") +
        ' class="ml-auto shrink-0 cursor-pointer rounded-sm text-xs/4 font-semibold whitespace-nowrap text-blue-600 transition-colors hover:text-blue-700 active:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:hover:text-blue-300 dark:active:text-blue-200 dark:focus-visible:outline-blue-400">' +
        escapeHtml(label) +
        "</button>"
      );
    }
    return (
      '<button type="button" data-vp-gd-apply-field="' +
      key +
      '" data-tooltip="Replace the current value with the vendor\u2019s update" class="ml-auto shrink-0 cursor-pointer rounded-sm text-xs/4 font-semibold whitespace-nowrap text-blue-600 transition-colors hover:text-blue-700 active:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:hover:text-blue-300 dark:active:text-blue-200 dark:focus-visible:outline-blue-400">Set as current<span class="sr-only"> ' +
      escapeHtml(GD_FIELD_LABELS[key]) +
      "</span></button>"
    );
  }

  // "Apply Update": that field takes the vendor's value (demo only, TODO(confirm)).
  function gdApplyField(key) {
    gdReplace([key], GD_FIELD_LABELS[key] + " updated");
  }

  // Replace current values with the vendor's (demo only, TODO(confirm)), then a toast with Undo (shared toast
  // `action`, 6 s): Undo restores the applied state exactly as before the click and focuses the control again.
  function gdReplace(keys, message) {
    if (!readGlobalData()[state.vendor.id] || !keys.length) return; // needs access
    var all = readAppliedAll();
    var rec = all[state.vendor.id] || (all[state.vendor.id] = {});
    var before = {
      applied: rec.applied ? JSON.parse(JSON.stringify(rec.applied)) : null,
      appliedAt: rec.appliedAt || null,
      appliedFieldAt: rec.appliedFieldAt ? JSON.parse(JSON.stringify(rec.appliedFieldAt)) : null,
      history: rec.history ? rec.history.slice() : null,
    };
    var vendorId = state.vendor.id;
    var undoFocus = keys.length === 1 ? '[data-vp-gd-apply-field="' + keys[0] + '"]' : "[data-vp-gd-apply-all]";
    var nowIso = new Date().toISOString();
    rec.applied = rec.applied || {};
    rec.appliedFieldAt = rec.appliedFieldAt || {};
    rec.history = rec.history || [];
    keys.forEach(function (k) {
      rec.applied[k] = true;
      rec.appliedFieldAt[k] = nowIso;
      rec.history.unshift({ key: k, at: nowIso });
    });
    rec.appliedAt = nowIso;
    writeAppliedAll(all);
    render();
    renderGdDemo(); // widget: "Updated badge" row appears
    gdFlash(keys);
    gdFocusAfterApply();
    toast(message, {
      duration: 6000,
      action: {
        label: "Undo",
        focus: true,
        onClick: function () {
          var now = readAppliedAll();
          var r = now[vendorId];
          if (!r) return;
          if (before.applied) r.applied = before.applied;
          else delete r.applied;
          if (before.appliedAt) r.appliedAt = before.appliedAt;
          else delete r.appliedAt;
          if (before.appliedFieldAt) r.appliedFieldAt = before.appliedFieldAt;
          else delete r.appliedFieldAt;
          if (before.history) r.history = before.history;
          else delete r.history;
          writeAppliedAll(now);
          render();
          renderGdDemo();
          window.setTimeout(function () {
            var el = gdVisible(undoFocus) || gdVisible("[data-vp-gd-box]");
            if (el) el.focus();
          }, 0);
        },
      },
      // Toast closed while Undo had focus: back to the next Replace link / the ribbon.
      returnFocus: function () {
        return gdVisible("[data-vp-gd-apply-field]") || gdVisible("[data-vp-gd-apply-all]") || gdVisible("[data-vp-gd-box]");
      },
    });
  }

  // Focus the next visible Apply link, else the ribbon (Side by side renders a grid and a phone copy).
  function gdFocusAfterApply() {
    var visible = function (sel) {
      return Array.prototype.filter.call(root.querySelectorAll(sel), function (el) {
        return el.offsetParent !== null;
      })[0];
    };
    var next = visible("[data-vp-gd-apply-field]") || visible("[data-vp-gd-box]");
    if (next) next.focus();
  }

  // Side by side "Apply All Updates": every remaining change becomes the current value (demo only, TODO(confirm)).
  function gdApplyAll() {
    gdReplace(Object.keys(gdUpdates()), "Vendor details updated");
  }

  function gdReviewApply() {
    var d = gdReviewDialog();
    var keys = Array.prototype.filter
      .call(d.querySelectorAll("input[data-vp-gd-review-key]"), function (i) {
        return i.checked;
      })
      .map(function (i) {
        return i.getAttribute("data-vp-gd-review-key");
      });
    if (!keys.length) return;
    var all = readAppliedAll();
    var rec = all[state.vendor.id] || (all[state.vendor.id] = {});
    rec.applied = rec.applied || {};
    keys.forEach(function (k) {
      rec.applied[k] = true;
    });
    rec.appliedAt = new Date().toISOString(); // Demo only: no real write. TODO(confirm)
    writeAppliedAll(all);
    d.addEventListener(
      "close",
      function () {
        window.setTimeout(function () {
          var box = root && root.querySelector("[data-vp-gd-box]");
          if (box) box.focus();
        }, 0);
      },
      { once: true },
    );
    d.close();
    render();
    if (typeof renderGdDemo === "function") renderGdDemo();
    toast("Vendor record updated.");
  }

  // v6: Enable uses #vp-gd-enable-dialog (two-column offer), Manage keeps #vp-gd-dialog.
  function gdDialog() {
    var id = state.gdManage ? "vp-gd-manage-dialog" : "vp-gd-enable-dialog";
    return document.getElementById(id) || document.getElementById("vp-gd-dialog");
  }

  function gdSelectedPlan() {
    var d = gdDialog();
    var checked = d && d.querySelector("input[data-vp-gd-plan]:checked");
    return checked ? checked.value : "";
  }

  // Manage mode: next billing for the current plan, or when the selected other plan takes effect.
  // Next billing = enabled date + 1 month. Dates + copy TODO(confirm) (Cristian).
  function gdBillingLine(selected) {
    var rec = readGlobalData()[state.vendor.id] || {};
    var current = state.gdManage;
    var next = rec.at ? new Date(rec.at) : new Date();
    next.setMonth(next.getMonth() + 1);
    var nextText = next.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
    var sub = money(GLOBAL_DATA_PRICING.subscription);
    var flat = money(GLOBAL_DATA_PRICING.flat);
    // [label (secondary), value (primary, medium), optional second line (description)]. All TODO(confirm) (Cristian)
    if (!selected || selected === current) {
      return current === "flat" ? ["Billing", flat + " per update"] : ["Next billing", nextText + " \u00b7 " + sub];
    }
    if (selected === "flat") {
      return [
        "Flat Fee starts",
        nextText,
        "Your subscription stays active until then. After that, you pay " + flat + " per update.",
      ];
    }
    var day = new Date().getDate();
    return [
      "Subscription starts",
      "today",
      "You\u2019ll be charged " + sub + " now, then every month on the " + gdOrdinal(day) + ". Flat Fee charges stop today.",
    ];
  }

  function gdOrdinal(n) {
    var t = n % 100;
    if (t >= 11 && t <= 13) return n + "th";
    return n + ({ 1: "st", 2: "nd", 3: "rd" }[n % 10] || "th");
  }

  // Manage v1: billing state box (current plan + next billing; the switched-plan note in reserved space).
  function gdManageSummary(d) {
    var box = d.querySelector("[data-vp-gd-mg-summary]");
    if (!box) return;
    var current = state.gdManage;
    var selected = gdSelectedPlan();
    var plans = { subscription: "Subscription", flat: "Flat Fee" };
    box.querySelector("[data-vp-gd-mg-current]").textContent = plans[current] || "";
    var now = gdBillingLine(current);
    box.querySelector("[data-vp-gd-mg-bill-label]").textContent = now[0];
    box.querySelector("[data-vp-gd-mg-bill-value]").textContent = now[1];
    var switched = !!selected && selected !== current;
    var viewNow = box.querySelector('[data-vp-gd-mg-view="current"]');
    var viewSwitch = box.querySelector('[data-vp-gd-mg-view="switch"]');
    // Always filled (with the other plan's note) so the stacked grid cell already has its final height.
    var other = current === "flat" ? "subscription" : "flat";
    {
      var parts = gdBillingLine(switched ? selected : other);
      viewSwitch.querySelector("[data-vp-gd-mg-switch-label]").textContent = parts[0];
      viewSwitch.querySelector("[data-vp-gd-mg-switch-value]").textContent = parts[1];
      viewSwitch.querySelector("[data-vp-gd-mg-switch-detail]").textContent = parts[2] || "";
    }
    // Crossfade the two stacked views (transition-opacity on each; none with reduced motion).
    viewNow.classList.toggle("opacity-0", switched);
    viewNow.setAttribute("aria-hidden", switched ? "true" : "false");
    viewSwitch.classList.toggle("opacity-0", !switched);
    viewSwitch.setAttribute("aria-hidden", switched ? "false" : "true");
  }

  function gdUpdateSummary() {
    var d = gdDialog();
    if (!d) return;
    gdManageSummary(d);
    var billing = d.querySelector("[data-vp-gd-billing]");
    if (billing) {
      billing.hidden = !state.gdManage;
      if (state.gdManage) {
        // DOM nodes, not innerHTML: label in the tertiary text colour, value in the default colour, medium.
        var parts = gdBillingLine(gdSelectedPlan());
        billing.textContent = "";
        var labelEl = document.createElement("span");
        labelEl.className = "text-tertiary";
        labelEl.textContent = parts[0] + " ";
        var valueEl = document.createElement("span");
        valueEl.className = "font-medium text-default";
        valueEl.textContent = parts[1];
        billing.appendChild(labelEl);
        billing.appendChild(valueEl);
        if (parts[2]) {
          // What the switch means, on its own line in the description style.
          var detailEl = document.createElement("span");
          detailEl.className = "mt-0.5 block text-tertiary";
          detailEl.textContent = parts[2];
          billing.appendChild(detailEl);
        }
      }
    }
    var plan = gdSelectedPlan();
    // Enable mode: Flat Fee charges today for the updates already waiting (vendor's real count).
    var waiting = Object.keys(gdUpdates()).length;
    var flatToday = waiting * GLOBAL_DATA_PRICING.flat;
    var badge = d.querySelector("[data-vp-gd-recommended]");
    if (badge) badge.hidden = !!state.gdManage;
    // v4 marketing bits: Enable mode only (Manage keeps its plain look).
    ["[data-vp-gd-benefits]", "[data-vp-gd-trust]"].forEach(function (sel) {
      var el = d.querySelector(sel);
      if (el) el.hidden = !!state.gdManage;
    });
    gdSwapText(
      d.querySelector("[data-vp-gd-total-detail]"),
      plan === "flat"
        ? "\u00b7 Access fee + " + waiting + (waiting === 1 ? " update" : " updates")
        : "\u00b7 Access fee + first month",
    );
    var waitingShort = d.querySelector("[data-vp-gd-waiting-short]");
    if (waitingShort) waitingShort.textContent = waiting + (waiting === 1 ? " update" : " updates") + " waiting";
    var waitingP = d.querySelector("[data-vp-gd-waiting]");
    if (waitingP) {
      waitingP.hidden = !waiting;
      d.querySelector("[data-vp-gd-waiting-text]").textContent =
        waiting + (waiting === 1 ? " update is" : " updates are") + " waiting for you right now.";
    }
    // Breakdown: Access fee + plan line, Total today, then the recurring charge. TODO(confirm)
    var planToday = plan === "flat" ? flatToday : plan ? GLOBAL_DATA_PRICING[plan] : 0;
    gdSwapText(d.querySelector('[data-vp-gd-line="access"]'), money(GLOBAL_DATA_PRICING.access));
    gdSwapText(
      d.querySelector('[data-vp-gd-line-label="plan"]'),
      plan === "flat"
        ? "Flat Fee \u00b7 " + waiting + (waiting === 1 ? " update" : " updates")
        : "Subscription \u00b7 first month",
    );
    gdSwapText(d.querySelector('[data-vp-gd-line="plan"]'), money(planToday));
    gdSwapText(d.querySelector("[data-vp-gd-due]"), money(GLOBAL_DATA_PRICING.access + planToday));
    gdSwapText(
      d.querySelector("[data-vp-gd-due-note]"),
      plan === "flat"
        ? "Then " + money(GLOBAL_DATA_PRICING.flat) + " per update"
        : "Then " + money(GLOBAL_DATA_PRICING.subscription) + " per month",
    );
    state.gdDueToday = GLOBAL_DATA_PRICING.access + planToday;
    if (!state.gdBusy) gdSetEnableLabel();
    if (!state.gdBusy) d.querySelector("[data-vp-gd-enable]").disabled = !plan || plan === state.gdManage;
  }

  // Primary label: "Pay $78.00 & Enable" (live with the plan); "Pay $78.00" if that would wrap; Manage: "Save Changes".
  // Copy TODO(confirm)
  // Plan switch: swap text with a 150 ms ease-out fade-in of the new value (no fade with reduced motion); widths
  // stay stable through + min-width on the amounts.
  function gdSwapText(el, text) {
    if (!el || el.textContent === text) return;
    var first = !el.textContent;
    el.textContent = text;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!first && !reduce && el.animate) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: "ease-out" });
  }

  function gdSetEnableLabel() {
    var d = gdDialog();
    var enable = d.querySelector("[data-vp-gd-enable]");
    if (state.gdManage) {
      enable.textContent = "Save Changes";
      return;
    }
    var amount = money(state.gdDueToday || GLOBAL_DATA_PRICING.access);
    var labelEl = enable.querySelector("[data-vp-gd-enable-label]") || enable;
    gdSwapText(labelEl, "Pay " + amount + " & Enable");
    if (labelEl !== enable) return; // v6: full-width button, never wraps
    var cancel = Array.prototype.slice.call(d.querySelectorAll("[data-vp-gd-close]")).pop();
    // Footer row broke into two lines (narrow phones): the short label.
    if (d.open && cancel && enable.getBoundingClientRect().top - cancel.getBoundingClientRect().top > 4) {
      enable.textContent = "Pay " + amount;
    }
  }

  function gdSetBusy(busy) {
    var d = gdDialog();
    state.gdBusy = busy;
    var enable = d.querySelector("[data-vp-gd-enable]");
    enable.disabled = busy || !gdSelectedPlan();
    enable.setAttribute("aria-busy", busy ? "true" : "false");
    enable.innerHTML = busy
      ? '<svg class="size-4 animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4Z"></path></svg><span>' +
        (state.gdManage ? "Saving\u2026" : "Enabling\u2026") +
        "</span>"
      : enable.hasAttribute("data-vp-gd-label-span")
        ? '<span data-vp-gd-enable-label></span>' // text only (arrow removed, Andrian 2026-12-18)
        : "";
    if (!busy) gdSetEnableLabel();
    if (!busy && state.gdManage) enable.disabled = !gdSelectedPlan() || gdSelectedPlan() === state.gdManage;
    var cancelSub = d.querySelector("[data-vp-gd-cancel-sub]");
    if (cancelSub) cancelSub.disabled = busy;
    d.querySelector("[data-vp-gd-form]").disabled = busy;
    Array.prototype.forEach.call(d.querySelectorAll("[data-vp-gd-close]"), function (b) {
      b.disabled = busy;
    });
  }

  // v12 Enable dialog illustration: a mini copy of the real By field rows (same classes as row() / gdRow locked line /
  // gdNewPlacement "5" box) with fixed example data; both cards show the same field.
  function gdFillIllustration(d) {
    var lockedEl = d.querySelector('[data-vp-gd-illo="locked"]');
    var openEl = d.querySelector('[data-vp-gd-illo="unlocked"]');
    if (!openEl) return;
    // Generic example (Andrian 2026-12-18): dummy data, not this vendor's values. The panel is aria-hidden.
    var lines = function (v) {
      return (Array.isArray(v) ? v : [v]).map(escapeHtml).join("<br />");
    };
    var open = { label: "Business Name", cur: "Northwind Supply Co.", next: "Northwind Supply Co. LLC" };
    var shut = open;
    var head = function (it) {
      return (
        '<div class="text-sm/5 font-medium text-gray-900 dark:text-white">' + escapeHtml(it.label) + "</div>" +
        '<div class="mt-1 text-sm/5 text-gray-700 dark:text-gray-300">' + lines(it.cur) + "</div>"
      );
    };
    if (lockedEl)
    // Locked line = gdRow E locked button (lock + blurred stand-in), not interactive here.
    lockedEl.innerHTML =
      head(shut) +
      '<div class="mt-1 flex items-start gap-1 text-sm/5 text-gray-500 dark:text-gray-400"><span class="mt-0.5 text-gray-400 dark:text-gray-500">' +
      GD_ICON_LOCK +
      '</span><span class="-mx-1 inline-block px-1 blur-xs select-none">' +
      (Array.isArray(shut.next) ? shut.next : [shut.next])
        .map(function (l) {
          return escapeHtml(gdScramble(l));
        })
        .join("<br />") +
      "</span></div>";
    // Unlocked = gdNewPlacement "5": gray box, caption + "Set as current", the vendor's value.
    // = the page's By field box (option B, 2026-12-21): caption, value, "Set as current" left-aligned below.
    openEl.innerHTML =
      head(open) +
      '<div class="mt-1.5 flex min-w-0 flex-col gap-0.5 rounded-md bg-gray-50 px-2.5 py-2.5 dark:bg-white/5">' +
      '<span class="text-xs/4 font-medium text-gray-500 dark:text-gray-400">Vendor’s update</span>' +
      '<div class="text-sm/5 text-gray-900 dark:text-white">' +
      lines(open.next) +
      "</div>" +
      '<span class="mt-1 text-xs/4 font-semibold whitespace-nowrap text-blue-600 dark:text-blue-400">Set as current</span></div>';
  }

  // manage = the current plan key: "Manage Subscription" (plan pre-selected, no access fee / total, Save Changes,
  // Cancel Subscription). Copy TODO(confirm)
  function gdOpen(manage) {
    state.gdManage = manage || "";
    var d = gdDialog();
    if (!d || typeof d.showModal !== "function") return;
    if (d.id === "vp-gd-dialog") {
      var title = d.querySelector("#vp-gd-title");
      var text = d.querySelector("#vp-gd-text");
      if (!d.hasAttribute("data-vp-gd-text-html")) d.setAttribute("data-vp-gd-text-html", text.innerHTML);
      title.textContent = manage ? "Manage Subscription" : "Enable Global Data Updates";
      if (manage) {
        text.textContent = "Change the plan for " + state.vendor.name + "\u2019s global data updates. The access fee is already paid.";
      } else {
        text.innerHTML = d.getAttribute("data-vp-gd-text-html");
      }
      d.querySelector("[data-vp-gd-total]").hidden = !!manage;
      d.querySelector("[data-vp-gd-cancel-sub]").hidden = !manage;
    }
    var vendorEl = d.querySelector("[data-vp-gd-vendor]");
    if (vendorEl) vendorEl.textContent = state.vendor.name;
    Object.keys(GLOBAL_DATA_PRICING).forEach(function (key) {
      var el = d.querySelector('[data-vp-gd-price="' + key + '"]');
      if (el) el.textContent = money(GLOBAL_DATA_PRICING[key]);
    });
    Array.prototype.forEach.call(d.querySelectorAll("input[data-vp-gd-plan]"), function (r) {
      // Enable: Subscription preselected (Recommended); Manage: the current plan.
      r.checked = manage ? r.value === manage : r.value === "subscription";
    });
    gdFillIllustration(d);
    gdSetBusy(false);
    gdUpdateSummary();
    gdDemoClose(false);
    if (!d.open) d.showModal();
    gdSetEnableLabel(); // measured once the dialog is laid out (short label if the long one wraps)
  }

  function gdEnable() {
    var plan = gdSelectedPlan();
    if (!plan || state.gdBusy) return;
    var vendorId = state.vendor.id;
    gdSetBusy(true);
    // Demo: the enable request takes a moment.
    window.setTimeout(function () {
      var all = readGlobalData();
      var managing = !!state.gdManage;
      if (managing) {
        // Plan change: "Subscription → Flat Fee, starts <date>" (= the Manage billing line before saving).
        var from = (GLOBAL_DATA_PLANS[state.gdManage] || {}).label;
        var to = (GLOBAL_DATA_PLANS[plan] || {}).label;
        var starts = gdBillingLine(plan)[1];
        gdAddEvent("Plan Changed", from + " \u2192 " + to + ", starts " + starts + ".");
      } else {
        gdAddEvent("Global Data Updates Enabled", gdEnableEventText(plan));
      }
      if (managing && all[vendorId]) all[vendorId].plan = plan; // keep applied fields
      else all[vendorId] = { plan: plan, at: new Date().toISOString() };
      writeGlobalData(all);
      var d = gdDialog();
      // Focus the confirmation once el-dialog has released the page (its trigger is gone after render).
      d.addEventListener(
        "close",
        function () {
          window.setTimeout(function () {
            // G renders its card twice (phone / desktop slot): focus the visible one.
            var box =
              root &&
              Array.prototype.filter.call(root.querySelectorAll("[data-vp-gd-box]"), function (el) {
                return el.offsetParent !== null;
              })[0];
            if (box) box.focus();
          }, 0);
        },
        { once: true },
      );
      gdSetBusy(false);
      d.close();
      state.gdReveal = !managing;
      state.gdManage = "";
      render();
      toast(managing ? "Subscription updated." : "Global data updates enabled.");
      renderGdDemo(); // the widget's Access / Plan rows follow the dialogs
    }, 900);
  }

  function gdVisible(sel) {
    return Array.prototype.filter.call(root.querySelectorAll(sel), function (el) {
      return el.offsetParent !== null;
    })[0];
  }

  // Close the confirm, then focus what target() returns once el-dialog has released focus.
  function gdCloseCancel(target) {
    var c = document.getElementById("vp-gd-cancel-dialog");
    c.addEventListener(
      "close",
      function () {
        window.setTimeout(function () {
          var el = target();
          if (el) el.focus();
        }, 0);
      },
      { once: true },
    );
    c.close();
  }

  // "Cancel Subscription" asks first: the Manage dialog closes, the danger confirm opens.
  // Modal over modal (Andrian 2026-12-18): the confirm opens on top of Manage (both native modal dialogs, so the later
  // one is the top layer with its own backdrop); Manage stays open and inert underneath.
  function gdCancelAsk() {
    var c = document.getElementById("vp-gd-cancel-dialog");
    if (!c || typeof c.showModal !== "function") return;
    if (!c.open) c.showModal();
  }

  // Confirmed: end the subscription → back to the locked state (demo; TODO(confirm)).
  function gdCancelSubscription() {
    // Matches the confirm text ("You'll lose access to the vendor's updated data…"). Copy TODO(confirm)
    gdAddEvent("Global Data Updates Cancelled", "Access to the vendor\u2019s updated data ended. The vendor record stays as it is.");
    var all = readGlobalData();
    delete all[state.vendor.id];
    writeGlobalData(all);
    var d = document.getElementById("vp-gd-manage-dialog");
    // The confirm leaves first (200 ms), then Manage closes.
    window.setTimeout(function () {
      state.gdManage = "";
      if (d.open) d.close();
      render();
      if (typeof renderGdDemo === "function") renderGdDemo();
      toast("Subscription cancelled.");
      window.setTimeout(function () {
        var box = gdVisible("[data-vp-gd-box]");
        if (box) box.focus();
      }, 250);
    }, 200);
  }

  function readGlobalDataParam() {
    var params = new URLSearchParams(window.location.search);
    var mode = (params.get("globaldata") || "").toLowerCase();
    if (mode === "reset") {
      try {
        window.sessionStorage.removeItem(GLOBAL_DATA_KEY);
          window.sessionStorage.removeItem(GD_EVENTS_KEY);
          window.sessionStorage.removeItem(GD_APPLIED_KEY);
      } catch (e) {
        // Nothing stored.
      }
      params.delete("globaldata");
      var qs = params.toString();
      try {
        window.history.replaceState(null, "", window.location.pathname + (qs ? "?" + qs : "") + window.location.hash);
      } catch (e) {
        // URL stays as is.
      }
      mode = "";
    }
    globalDataMode = mode === "on" || mode === "off" ? mode : "";
    var variant = (params.get("gdv") || "").toLowerCase();
    gdVariant = GD_VARIANTS.indexOf(variant) >= 0 ? variant : GD_DEFAULT_VARIANT;
    var newPos = (params.get("newpos") || "").toLowerCase();
    // Review mode removed (Andrian 2026-12-18): always Inline; ?unlocked= is ignored, the review code stays unreachable.
    gdAfter = "inline";
    newPos = { a: "2", b: "3", c: "4" }[newPos] || newPos;
    gdNewPos = /^[1-5]$/.test(newPos) ? newPos : GD_NEW_DEFAULT;
  }

  function renderOverview() {
    var gdG = gdVariant === "g" && gdCount();
    return (
      (gdVariant === "old" ? renderGlobalData() : "") +
      '<div class="flex flex-col gap-6 p-6 lg:flex-row lg:items-start">' +
      '<div class="flex min-w-0 flex-col gap-6 lg:flex-[760_1_0%]">' +
      renderVendorDetails() +
      // G on phones / tablets: the vendor's card right after Vendor Details.
      (gdG ? '<div class="lg:hidden">' + renderGdUpdatedCard() + "</div>" : "") +
      renderPaymentMethods() +
      "</div>" +
      '<div class="flex min-w-0 flex-col gap-6 lg:flex-[448_1_0%]">' +
      (gdG ? '<div class="max-lg:hidden">' + renderGdUpdatedCard() + "</div>" : "") +
      renderContact() +
      renderActivity() +
      "</div></div>" +
      '<div class="h-px bg-gray-200 dark:bg-white/10"></div>' +
      renderPreferences()
    );
  }

  // ── v2 page (Figma [R3] SMART Exchange 45521:181407): one card, sections = title + description left, content right.
  // Labels / order from Figma; every value from the vendor JSON + profileDefaults (same as v1).
  var V2_BOX = "rounded-lg bg-gray-50 dark:bg-white/5";

  // --vp-sticky-top = the sticky <app-topbar>'s real height (alert banner included) + 16 px, kept current on resize.
  function vpStickyTop() {
    var bar = document.querySelector("app-topbar");
    if (!bar || vpStickyTop.done) return;
    vpStickyTop.done = true;
    var set = function () {
      document.documentElement.style.setProperty("--vp-sticky-top", Math.round(bar.getBoundingClientRect().height + 16) + "px");
    };
    set();
    if (window.ResizeObserver) new ResizeObserver(set).observe(bar);
  }

  // Side by side with global data showing (Andrian 2026-12-18, option A): every v2 section switches from the Figma
  // 9 : 11 split to 1 : 2, so the three Vendor Details columns breathe at 1280 and all sections keep one left edge.
  function v2Wide() {
    return gdVariant === "f" && gdCount() > 0 && !gdClean();
  }

  function v2Section(title, desc, body, last) {
    return (
      // Figma: the content column is ~55 % of the row (9 : 11), the title column ~45 %.
      '<section class="flex flex-col gap-4 py-6 lg:flex-row lg:gap-8' +
      (last ? "" : " border-b border-gray-200 dark:border-white/10") +
      // lg+: the title block sticks under the sticky top bar while its section scrolls (released at the section end).
      '"><div class="flex min-w-0 flex-col gap-1 lg:sticky lg:top-(--vp-sticky-top) lg:self-start ' +
      (v2Wide() ? "lg:flex-1" : "lg:flex-9") +
      '"><h2 class="text-sm/5 font-semibold text-gray-900 dark:text-white">' +
      escapeHtml(title) +
      '</h2><p class="text-sm/5 text-gray-500 dark:text-gray-400">' +
      escapeHtml(desc) +
      '</p></div><div class="flex min-w-0 flex-col gap-6 ' +
      (v2Wide() ? "lg:flex-2" : "lg:flex-11") +
      '">' +
      body +
      "</div></section>"
    );
  }

  function v2Sub(title, inner, last) {
    return (
      '<div class="flex flex-col gap-3' +
      (last ? "" : " border-b border-gray-200 pb-6 dark:border-white/10") +
      '"><h3 class="text-sm/5 font-medium text-gray-900 dark:text-white">' +
      escapeHtml(title) +
      "</h3>" +
      inner +
      "</div>"
    );
  }

  // Vendor Details box: the same rows / Global Data Updates states as v1 (By field, Side by side, ribbon), in the gray box.
  function v2VendorDetailsBox() {
    var v = state.vendor;
    var p = state.profile;
    var copy =
      window.OBModal && window.OBModal.copyButton
        ? window.OBModal.copyButton("Record ID", v.companyId)
        : "";
    var body =
      row("Entity Type", escapeHtml(p.entityType)) +
      gdRow("name", escapeHtml(gdEffective("name", v.name))) +
      row("Record ID", '<span class="min-w-0 flex-1">' + escapeHtml(v.companyId) + "</span>" + copy) +
      row("Onboarded Since", escapeHtml(p.onboardedSince)) +
      gdRow("billingAddress", gdEffective("billingAddress", p.billingAddress).map(escapeHtml).join("<br />")) +
      row("Payment Terms", escapeHtml(p.paymentTerms)) +
      gdRow("tin", p.tin === "present" ? presentBadge() : "---") +
      row("W9", p.w9 === "present" ? presentBadge() : "---"); // as v1 (Andrian 2026-12-18)
    if (gdVariant === "f" && gdCount() && !gdClean()) body = gdSideBySideCompact();
    // Inside the gray box the inner gray surfaces (By field box, Side by side column) turn white.
    body = body
      // By field "Vendor's update" in v2 = compact inset box one step darker than the gray box (Andrian 2026-12-18,
      // option B; v1 keeps its callout): bg-gray-100 / dark white/5, rounded-md px-3 py-2, no ring; 6 px under the
      // current value (cell gap-1 + mt-0.5, = v1), caption -> value 2 px, then the normal 16 px row gap (= v1).
      // Value font-medium gray-900 / dark gray-100.
      .split("mt-0.5 flex min-w-0 flex-col gap-0.5 self-stretch rounded-md bg-gray-50 px-2.5 py-2.5 dark:bg-white/5")
      .join("mt-0.5 flex min-w-0 flex-col gap-0.5 self-stretch rounded-md bg-gray-100 px-3 py-2 dark:bg-white/5")
      .split('<div class="text-sm/5 text-gray-900 dark:text-white">')
      .join('<div class="text-sm/5 font-medium text-gray-900 dark:text-gray-100">')
      // Side by side: the "Updated" column blends into the gray box (Andrian 2026-12-18): no white card, a hairline
      // divider from "Current"; it stays inside the box padding (no -mr-* bleed, which v1's card padding allows).
      .split("-ml-1 rounded-md bg-gray-50 dark:bg-white/5")
      .join("-ml-1 border-l border-gray-200 dark:border-white/10")
      .split("-mt-3 -mr-4 -mb-3 -ml-1")
      .join("-mt-3 -mb-3 -ml-1")
      .split("col-start-14 col-span-7 row-start-1 -mr-3 flex")
      .join("col-start-14 col-span-7 row-start-1 flex")
      .split("relative col-start-14 col-span-7 -mr-3 flex")
      .join("relative col-start-14 col-span-7 flex")
      // "Current" header as a flex box like "Updated", so both labels sit on the same line (no 20px line-box offset).
      .split('<div class="col-start-7 col-span-7 row-start-1 pr-2">')
      .join('<div class="col-start-7 col-span-7 row-start-1 flex items-baseline pr-2">')
      // Polish (Andrian 2026-12-18): the divider runs exactly the rows area (header row top -> last row bottom);
      // the header link and the updated cells end at the box padding (= the 16 px left inset, no extra pr);
      // updated values font-medium gray-900 / dark gray-100 (calmer than white).
      .split("-mt-3 -mb-3 -ml-1 border-l")
      .join("-ml-1 border-l")
      .split("justify-between gap-x-1 pl-2 pr-2")
      .join("justify-between gap-x-1 pl-2")
      .split("flex min-w-0 items-start pl-2 pr-1")
      .join("flex min-w-0 items-start pl-2")
      .split("motion-reduce:transition-none font-medium text-gray-900 dark:text-white")
      .join("motion-reduce:transition-none font-medium text-gray-900 dark:text-gray-100");
    // No overflow-hidden on the box (it clipped the Record ID "Copy" tooltip): the ribbon rounds its own bottom corners.
    var ribbon = gdRibbon().split("px-6 py-2.5").join("rounded-b-lg px-6 py-2.5"); // aligned with the p-6 rows
    body = v2Rows(body)
      // Side by side in v2's narrower column: labels and current values wrap instead of being cut ("Onboarded Si…").
      .split("col-span-6 truncate pr-2")
      .join("col-span-6 break-words pr-2")
      .split('<span class="min-w-0 truncate" data-tooltip=')
      .join('<span class="min-w-0 break-words" data-tooltip=');
    return (
      '<div class="' +
      V2_BOX +
      // v1 description-list rhythm (Andrian 2026-12-18): rows 16 px apart (gap-4), 24 px padding (p-6), like v1's card.
      '"><div class="flex flex-col gap-4 p-6">' +
      body +
      "</div>" +
      ribbon +
      "</div>"
    );
  }

  // v2 boxes keep label | value on one line (Figma): the v1 row's 180px minimum widths go.
  function v2Rows(html) {
    return html.split("min-w-[180px] flex-1").join("min-w-0 flex-1");
  }

  function v2ContactBox() {
    var v = state.vendor;
    return v2Rows(
      '<div class="flex flex-col gap-4 p-6 ' +
      V2_BOX +
      '">' +
      row("Contact person", escapeHtml(v.contactName || v.name)) +
      row("Email", '<a href="mailto:' + escapeHtml(v.email) + '" title="' + escapeHtml(v.email) + '" class="min-w-0 truncate hover:text-blue-600 dark:hover:text-blue-400">' + escapeHtml(v.email) + "</a>") +
      row(
        "Phone number",
        '<a href="tel:' +
          escapeHtml(String(v.phone || "").replace(/[^\d+]/g, "")) +
          '" class="hover:text-blue-600 dark:hover:text-blue-400">' +
          escapeHtml(v.phone || "---") +
          "</a>",
      ) +
      "</div>"
    );
  }

  var V2_ICON_BUILDING =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-gray-500 dark:text-gray-400"><path fill-rule="evenodd" d="M4 16.5v-13h-.25a.75.75 0 0 1 0-1.5h12.5a.75.75 0 0 1 0 1.5H16v13h.25a.75.75 0 0 1 0 1.5h-3.5a.75.75 0 0 1-.75-.75v-2.5a.75.75 0 0 0-.75-.75h-2.5a.75.75 0 0 0-.75.75v2.5a.75.75 0 0 1-.75.75h-3.5a.75.75 0 0 1 0-1.5H4Zm3-11a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5v-1ZM7.5 9a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5h-1ZM11 5.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5v-1Zm.5 3.5a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5h-1Z" clip-rule="evenodd" /></svg>';

  // Address for Checks: the vendor's billing address (no separate check address in our data). TODO(confirm)
  function v2CheckAddress() {
    var addr = gdEffective("billingAddress", state.profile.billingAddress);
    return (
      '<div class="flex items-center gap-3 p-3 ' +
      V2_BOX +
      '">' +
      V2_ICON_BUILDING +
      '<div class="flex min-w-0 flex-col gap-0.5"><p class="text-sm/5 font-semibold text-gray-900 dark:text-white">Billing Address</p><p class="text-sm/5 text-gray-500 dark:text-gray-400">' +
      escapeHtml(addr.join(", ")) +
      "</p></div></div>" +
      // Link Primary sm + plus (components skill › Link button). No add-address flow on this page yet. TODO(confirm)
      '<div><button type="button" data-vp-add-address class="-ml-2 inline-flex cursor-pointer items-center justify-center gap-1 rounded px-2 py-1 text-sm/5 font-semibold text-blue-600 transition-colors hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:hover:text-blue-300 dark:focus-visible:outline-blue-400"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" /></svg>Add Address</button></div>'
    );
  }

  function renderOverviewV2() {
    vpStickyTop();
    return (
      '<div class="px-6">' +
      v2Section(
        "Details",
        "Business details and application.",
        v2Sub("Vendor Details", v2VendorDetailsBox()) + v2Sub("Contact Information", v2ContactBox(), true),
      ) +
      v2Section(
        "Payment Account Details",
        "Account details for payment acceptance.",
        v2Sub("Bank Accounts", '<div class="flex flex-col gap-2">' + paymentMethodItems() + "</div>") +
          v2Sub("Address for Checks", '<div class="flex flex-col gap-3">' + v2CheckAddress() + "</div>", true),
      ) +
      v2Section("Preferences", "Receiving Parties preference", '<div class="flex flex-col gap-2">' + preferenceCards(true) + "</div>") +
      v2Section("Activity & History", "Vendors activity & history", '<ol class="flex flex-col">' + activityItems() + "</ol>", true) +
      "</div>"
    );
  }

  // The other two tabs have no design yet.
  function renderEmptyTab(label) {
    return (
      '<div class="px-6 py-16 text-center"><h2 class="text-sm font-semibold text-gray-900 dark:text-white">' +
      escapeHtml(label) +
      '</h2><p class="mt-1 text-sm text-gray-500 dark:text-gray-400">Nothing to show here yet.</p></div>'
    );
  }

  // The card wrapper is hidden ([data-vp-pending]) until the first render; then it shows complete.
  function revealCard() {
    var wrap = root && root.closest("[data-vp-pending]");
    if (wrap) wrap.removeAttribute("data-vp-pending");
  }

  function render() {
    if (!root) return;
    revealCard(); // same task as the innerHTML below: shown and filled in one frame
    if (!state.vendor) {
      root.innerHTML =
        '<div class="px-6 py-16 text-center"><h1 class="text-lg font-semibold text-gray-900 dark:text-white">Vendor not found</h1><p class="mt-1 text-sm text-gray-500 dark:text-gray-400">This vendor is not in your list.</p><a href="vendors.html" class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded px-2 py-1 text-sm/5 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400 mt-4">Back to Vendors</a></div>';
      return;
    }
    document.title = state.vendor.name + " - Vendor Profile";
    // v2 hides the top bar's title row (CSS in the page head keys off this attribute).
    if (vpPage() === "v2") document.documentElement.setAttribute("data-vp-page", "v2");
    else document.documentElement.removeAttribute("data-vp-page");
    var tabList = pageTabs();
    var tab = tabList.find(function (t) {
      return t.id === state.tab;
    });
    if (!tab) {
      // v2 has no "Activity & Invoice History" tab.
      state.tab = "overview";
      tab = tabList[0];
    }
    root.innerHTML =
      renderHeader() +
      '<div role="tabpanel" aria-label="' +
      escapeHtml(tab.label) +
      '">' +
      (state.tab === "overview" ? (vpPage() === "v2" ? renderOverviewV2() : renderOverview()) : renderEmptyTab(tab.label)) +
      "</div>";
    if (state.gdReveal) {
      state.gdReveal = false;
      // Values render blurred, then the blur transitions away (short "unlock" moment).
      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          Array.prototype.forEach.call(root.querySelectorAll("[data-vp-gd-clear]"), function (el) {
            el.classList.remove("blur-xs");
          });
        });
      });
    }
  }

  // ── State ──

  function getPrefs() {
    var saved = readJson(PREFS_KEY)[state.vendor.id] || {};
    var defaults = state.profile.preferences || {};
    return {
      bulkPayments: saved.bulkPayments != null ? saved.bulkPayments : defaults.bulkPayments !== false,
      presentmentEmail: saved.presentmentEmail || state.vendor.email || "",
    };
  }

  function savePrefs(patch) {
    var all = readJson(PREFS_KEY);
    var current = getPrefs();
    Object.keys(patch).forEach(function (key) {
      current[key] = patch[key];
    });
    all[state.vendor.id] = current;
    writeJson(PREFS_KEY, all);
  }

  function rerenderKeepFocus(selector) {
    render();
    var el = selector && root.querySelector(selector);
    if (el) el.focus();
  }

  function copyText(text) {
    var done = function () {
      toast("ID copied.");
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, done);
    } else {
      done();
    }
  }

  function bindEvents() {
    if (bound) return;
    bound = true;
    var gdr = gdReviewDialog();
    if (gdr) {
      gdr.addEventListener("change", function (event) {
        if (event.target && event.target.hasAttribute("data-vp-gd-review-key")) gdReviewSync();
      });
    }
    ["vp-gd-dialog", "vp-gd-enable-dialog", "vp-gd-manage-dialog"].forEach(function (id) {
      var gd = document.getElementById(id);
      if (!gd) return;
      gd.addEventListener("change", function (event) {
        if (event.target && event.target.hasAttribute("data-vp-gd-plan")) gdUpdateSummary();
      });
      // No Esc while the enable request runs.
      gd.addEventListener("cancel", function (event) {
        if (state.gdBusy) event.preventDefault();
      });
    });
    document.addEventListener("click", function (event) {
      if (!root || !document.body.contains(root) || !state.vendor) return;
      var t = event.target;
      var tab = t.closest("[data-vp-tab]");
      if (tab) {
        state.tab = tab.getAttribute("data-vp-tab");
        rerenderKeepFocus('[data-vp-tab="' + state.tab + '"][role="tab"]');
        return;
      }
      if (t.closest("[data-vp-gd-access]")) return gdOpen();
      if (t.closest("[data-vp-gd-manage]")) {
        var rec = readGlobalData()[state.vendor.id];
        return gdOpen((rec && rec.plan) || "subscription");
      }
      if (t.closest("[data-vp-gd-cancel-sub]")) return gdCancelAsk();
      if (t.closest("[data-vp-gd-cancel-confirm]")) {
        gdCloseCancel(function () {
          return null;
        });
        return gdCancelSubscription();
      }
      if (t.closest("[data-vp-gd-cancel-keep]")) {
        // Back to Manage (still open underneath): focus its Cancel Subscription link.
        return gdCloseCancel(function () {
          return document.querySelector("#vp-gd-manage-dialog [data-vp-gd-cancel-sub]");
        });
      }
      if (t.closest("[data-vp-gd-review]")) return gdReviewOpen();
      if (t.closest("[data-vp-add-address]")) return toast("Adding an address isn\u2019t part of this prototype yet.", { tone: "info" });
      var applyField = t.closest("[data-vp-gd-apply-field]");
      if (applyField) return gdApplyField(applyField.getAttribute("data-vp-gd-apply-field"));
      if (t.closest("[data-vp-gd-apply-all]")) return gdApplyAll();
      if (t.closest("[data-vp-gd-apply]")) return gdReviewApply();
      if (t.closest("[data-vp-gd-review-close]")) return gdReviewDialog().close();
      if (t.closest("[data-vp-gd-enable]")) return gdEnable();
      if (t.closest("[data-vp-gd-close]")) {
        if (!state.gdBusy) gdDialog().close();
        return;
      }
      var copy = t.closest("[data-vp-copy]");
      if (copy) return copyText(copy.getAttribute("data-vp-copy"));
      var method = t.closest("[data-vp-method]");
      if (method) {
        var id = method.getAttribute("data-vp-method");
        state.expanded[id] = !state.expanded[id];
        rerenderKeepFocus('[data-vp-method="' + CSS.escape(id) + '"]');
        return;
      }
      var reveal = t.closest("[data-vp-reveal]");
      if (reveal) {
        var rid = reveal.getAttribute("data-vp-reveal");
        state.revealed[rid] = !state.revealed[rid];
        rerenderKeepFocus('[data-vp-reveal="' + CSS.escape(rid) + '"]');
        return;
      }
      if (t.closest("[data-vp-bulk]")) {
        var next = !getPrefs().bulkPayments;
        savePrefs({ bulkPayments: next });
        rerenderKeepFocus("[data-vp-bulk]");
        toast(next ? "Bulk Payments turned on." : "Bulk Payments turned off.");
        return;
      }
      if (t.closest("[data-vp-presentment]")) {
        if (!state.editingEmail) {
          state.editingEmail = true;
          render();
          root.querySelector("#vp-presentment-email").focus();
          return;
        }
        var field = root.querySelector("#vp-presentment-email");
        var value = field.value.trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          root.querySelector("#vp-presentment-error").classList.remove("hidden");
          field.setAttribute("aria-invalid", "true");
          field.focus();
          return;
        }
        savePrefs({ presentmentEmail: value });
        state.editingEmail = false;
        rerenderKeepFocus("[data-vp-presentment]");
        toast("SMART Presentment email updated.");
      }
    });
    // H: Current | Updated by vendor.
    document.addEventListener("change", function (event) {
      if (!root || !event.target || event.target.name !== "vp-gd-tab") return;
      state.gdTab = event.target.value;
      rerenderKeepFocus('input[name="vp-gd-tab"]:checked');
    });
    document.addEventListener("keydown", function (event) {
      if (!root || !document.body.contains(root)) return;
      if (event.target && event.target.id === "vp-presentment-email" && state.editingEmail) {
        if (event.key === "Enter") {
          event.preventDefault();
          root.querySelector("[data-vp-presentment]").click();
        } else if (event.key === "Escape") {
          state.editingEmail = false;
          rerenderKeepFocus("[data-vp-presentment]");
        }
      }
      // Arrow keys move between tabs.
      var tab = event.target && event.target.closest && event.target.closest('[role="tab"]');
      if (tab && (event.key === "ArrowRight" || event.key === "ArrowLeft")) {
        var TABS_NOW = pageTabs();
        var index = TABS_NOW.findIndex(function (t) {
          return t.id === tab.getAttribute("data-vp-tab");
        });
        var nextTab = TABS_NOW[(index + (event.key === "ArrowRight" ? 1 : TABS_NOW.length - 1)) % TABS_NOW.length];
        state.tab = nextTab.id;
        rerenderKeepFocus('[data-vp-tab="' + nextTab.id + '"][role="tab"]');
      }
    });
  }

  // Servers with clean URLs redirect vendor-profile.html?id=… to
  // /vendor-profile and drop the query, so a reload would lose the vendor.
  // The last opened vendor is kept for the tab as a fallback.
  var LAST_VENDOR_KEY = "sx_vendor_profile_last_id";

  function resolveVendorId() {
    var id = new URLSearchParams(window.location.search).get("id");
    try {
      if (id) window.sessionStorage.setItem(LAST_VENDOR_KEY, id);
      else id = window.sessionStorage.getItem(LAST_VENDOR_KEY);
    } catch (e) {
      // No storage: fall back to the default vendor.
    }
    return id || DEFAULT_VENDOR;
  }

  function init() {
    root = document.getElementById("vp-root");
    if (!root) return;
    var id = resolveVendorId();
    state.tab = "overview";
    state.expanded = {};
    state.revealed = {};
    state.editingEmail = false;
    readGlobalDataParam();
    bindEvents();
    window.DataSource.load(DATA_PATHS)
      .then(function (payload) {
        var rows = (payload && payload.data) || [];
        var vendor = rows.find(function (r) {
          return r.id === id;
        });
        if (vendor) {
          var status = readJson(STATUS_KEY)[vendor.id];
          if (status && NETWORK_BADGES[status]) vendor.networkStatus = status;
        }
        state.vendor = vendor || null;
        state.profile = (payload && payload.profileDefaults) || null;
        render();
        renderGdDemo();
      })
      .catch(function () {
        state.vendor = null;
        render();
      });
  }

  window.initVendorProfilePage = init;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
