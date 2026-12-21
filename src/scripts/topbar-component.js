/**
 * @file topbar-component.js
 * @description <app-topbar> web component for dashboard top header bar.
 * Uses a Catalyst-style action header adapted for the static dashboard shell.
 */

(function () {
  var TOPBAR_BREADCRUMB_CONFIGS = {
    "supplier-portal.html": [{ label: "SMART Exchange", href: null }],
    "insights.html": [{ label: "Intelligence", href: null }],
    "bills-and-payables.html": [{ label: "Bills and Payables", href: null }],
    "vendors.html": [{ label: "Vendors", href: null }],
    "card-manager.html": [{ label: "Manage Cards", href: "card-manager.html" }],
    "account-balances.html": [{ label: "Account Balances", href: "account-balances.html" }],
    "vendor-profile.html": [
      { label: "Vendors", href: "vendors.html" },
      { label: "Vendor Profile", href: null },
    ],
    "payables-pay.html": [
      { label: "Bills and Payables", href: "bills-and-payables.html" },
      { label: "Pay Page", href: null },
    ],
    "payment-preferences.html": [
      { label: "SMART Exchange", href: "supplier-portal.html" },
      { label: "Payment Preferences", href: null },
    ],
    "payment-program-configuration.html": [
      { label: "Payment Program Configuration", href: null },
    ],
    "consumer-payments-received.html": [
      { label: "Payments Received", href: null },
    ],
    "consumer-my-cards.html": [{ label: "My Cards", href: null }],
    "consumer-payment-preferences.html": [
      { label: "Payment Preferences", href: null },
    ],
    "consumer-my-profile.html": [{ label: "My Profile", href: null }],
    "my-company-profile.html": [{ label: "My Company Profile", href: null }],
    "user-management.html": [
      { label: "Settings", href: "user-management.html" },
      { label: "User Management", href: null },
    ],
    "user-profile.html": [
      { label: "Settings", href: "user-management.html" },
      { label: "User Management", href: null },
    ],
    "business-details.html": [
      { label: "Settings", href: "user-management.html" },
      { label: "Business Details", href: null },
    ],
  };

  function normalizePageFile(file) {
    var name = String(file || "")
      .split("?")[0]
      .split("#")[0];
    if (!name || /\.html$/i.test(name)) return name;
    return name + ".html";
  }

  function pageTitleFromPath(overridePath) {
    var file = normalizePageFile(
      overridePath || (window.location.pathname || "").split("/").pop() || "",
    );
    var map = {
      "supplier-portal.html": "SMART Exchange",
      "insights.html": "Intelligence",
      "bills-and-payables.html": "Bills and Payables",
      "payables-pay.html": "Pay Page",
      "vendors.html": "Vendors",
      "card-manager.html": "Manage Cards",
      "account-balances.html": "Account Balances",
      "vendor-profile.html": "Vendor Profile",
      "payment-preferences.html": "Payment Preferences",
      "payment-program-configuration.html": "Transcard Only",
      "consumer-payments-received.html": "Payments Received",
      "consumer-my-cards.html": "My Cards",
      "consumer-payment-preferences.html": "Payment Preferences",
      "consumer-my-profile.html": "My Profile",
      "my-company-profile.html": "My Company Profile",
      "user-management.html": "User Management",
      "user-profile.html": "User Management",
      "business-details.html": "Business Details",
    };
    return map[file] || "Dashboard";
  }

  function pagePathFromContext() {
    var raw =
      this && this.getAttribute
        ? this.getAttribute("data-page") ||
          (document.body && document.body.getAttribute("data-page")) ||
          (window.location.pathname || "").split("/").pop() ||
          ""
        : (document.body && document.body.getAttribute("data-page")) ||
          (window.location.pathname || "").split("/").pop() ||
          "";
    return normalizePageFile(raw);
  }

  function topbarAsset(file) {
    var path = window.location.pathname || "";
    var marker = "/src/pages/";
    var index = path.indexOf(marker);
    var root = index >= 0 ? path.slice(0, index) : "";
    return root + "/src/assets/topbar/" + encodeURIComponent(file);
  }

  function topbarIcon(file, width, height) {
    return (
      '<img src="' +
      topbarAsset(file) +
      '" width="' +
      width +
      '" height="' +
      height +
      '" alt="" class="shrink-0">'
    );
  }

  function buildInitials(name) {
    var tokens = String(name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!tokens.length) return "JA";
    return tokens
      .slice(0, 2)
      .map(function (part) {
        return part.charAt(0).toUpperCase();
      })
      .join("");
  }

  function resolveBreadcrumbHref(href) {
    if (!href) return href;
    var routerMode = document.body && document.body.getAttribute("data-router");
    var routeMap = {
      "supplier-portal.html": "#/smart-exchange",
      "bills-and-payables.html": "#/payables",
      "payables-pay.html": "#/payables",
      "vendors.html": "#/vendors",
      "vendor-profile.html": "#/vendors",
      "payment-preferences.html": "#/payment-preferences",
      "my-company-profile.html": "#/smart-exchange",
    };
    if (routerMode === "hash" && routeMap[href]) return routeMap[href];
    return href;
  }

  function buildBreadcrumbHtml(pagePath) {
    var items = TOPBAR_BREADCRUMB_CONFIGS[pagePath] || [];
    // A page can add a last crumb (e.g. the active tab) with
    // <app-topbar data-crumb-tail="SMART Cards"> and then call topbar.refresh().
    var host = document.querySelector("app-topbar");
    var tail = host && host.getAttribute("data-crumb-tail");
    if (items.length && tail) items = items.concat([{ label: tail, href: null }]);
    if (!items.length) {
      return '<span class="text-sm font-medium text-gray-500 dark:text-gray-400">Dashboard</span>';
    }

    var crumbClass =
      "text-sm font-medium leading-5 text-gray-500 transition-colors hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200";
    var html =
      "" +
      '<ol role="list" class="flex items-center gap-4">' +
      "<li>" +
      '<a href="' +
      resolveBreadcrumbHref(
        window.AppPlans ? window.AppPlans.homeFor() : "supplier-portal.html",
      ) +
      '" class="flex text-gray-400 transition-colors hover:text-gray-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:text-gray-300">' +
      topbarIcon("home.svg", 20, 20) +
      '<span class="sr-only">Home</span>' +
      "</a>" +
      "</li>";

    items.forEach(function (item, index) {
      var isLast = index === items.length - 1;
      html += "<li>" + '<div class="flex items-center gap-4">';
      html += topbarIcon("chevron-right.svg", 20, 20);
      if (item.href && !isLast) {
        html +=
          '<a href="' +
          resolveBreadcrumbHref(item.href) +
          '" class="' +
          crumbClass +
          ' focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">' +
          item.label +
          "</a>";
      } else {
        html +=
          '<a href="#" aria-current="page" class="' +
          crumbClass +
          ' focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">' +
          item.label +
          "</a>";
      }
      html += "</div></li>";
    });

    html += "</ol>";
    return html;
  }

  function consumerTopbarSection(pagePath) {
    return pagePath === "consumer-payment-preferences.html" ||
      pagePath === "consumer-my-profile.html"
      ? "Settings"
      : pagePath === "consumer-my-cards.html"
        ? "Cards"
        : "Payments";
  }

  function isConsumerPortalPage(pagePath) {
    return (
      pagePath === "consumer-payments-received.html" ||
      pagePath === "consumer-my-cards.html" ||
      pagePath === "consumer-payment-preferences.html" ||
      pagePath === "consumer-my-profile.html"
    );
  }

  function buildConsumerBreadcrumbHtml(pagePath) {
    var section = consumerTopbarSection(pagePath);
    var title = pageTitleFromPath(pagePath);
    var home = resolveBreadcrumbHref(
      window.AppPlans
        ? window.AppPlans.homeFor()
        : "consumer-payments-received.html",
    );
    var assetBase = "../../../src/assets/figma/top-nav/";
    return (
      "" +
      '<ol role="list" class="flex flex-wrap items-center gap-4">' +
      '  <li><a href="' +
      home +
      '" aria-label="Home" class="flex size-5 items-center justify-center rounded-md transition-colors hover:bg-gray-100 dark:hover:bg-white/10"><img src="' +
      assetBase +
      'breadcrumb-home.svg" alt="" /></a></li>' +
      '  <li aria-hidden="true" class="flex size-5 items-center justify-center"><img src="' +
      assetBase +
      'chevron-right.svg" alt="" /></li>' +
      '  <li><span class="text-sm font-medium leading-5 text-gray-500 dark:text-gray-400">' +
      section +
      "</span></li>" +
      '  <li aria-hidden="true" class="flex size-5 items-center justify-center"><img src="' +
      assetBase +
      'chevron-right-secondary.svg" alt="" /></li>' +
      '  <li><span aria-current="page" class="text-sm font-medium leading-5 text-gray-500 dark:text-gray-400">' +
      title +
      "</span></li>" +
      "</ol>"
    );
  }

  function buildConsumerTopbarLowerRow(pagePath) {
    var section = consumerTopbarSection(pagePath);
    return (
      "" +
      '<p data-topbar-section class="shrink-0 text-xl font-semibold leading-8 text-gray-900 dark:text-white">' +
      section +
      "</p>" +
      '<div aria-hidden="true" class="h-5 w-px shrink-0 bg-gray-300 dark:bg-white/20"></div>' +
      '<nav id="dynamic-breadcrumbs" aria-label="Breadcrumb" data-page="' +
      pagePath +
      '" class="min-w-0">' +
      buildConsumerBreadcrumbHtml(pagePath) +
      "</nav>"
    );
  }

  function buildConsumerTopbarSubheader(pagePath) {
    return "";
  }

  function iconSearch(cls) {
    return (
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' +
      cls +
      '">' +
      '<path fill-rule="evenodd" d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z" clip-rule="evenodd" />' +
      "</svg>"
    );
  }

  function iconBell(cls) {
    return (
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' +
      cls +
      '">' +
      '<path fill-rule="evenodd" d="M10 2a6 6 0 0 0-6 6c0 1.887-.454 3.665-1.257 5.234a.75.75 0 0 0 .515 1.076 32.91 32.91 0 0 0 3.256.508 3.5 3.5 0 0 0 6.972 0 32.903 32.903 0 0 0 3.256-.508.75.75 0 0 0 .515-1.076A11.448 11.448 0 0 1 16 8a6 6 0 0 0-6-6ZM8.05 14.943a33.54 33.54 0 0 0 3.9 0 2 2 0 0 1-3.9 0Z" clip-rule="evenodd" />' +
      "</svg>"
    );
  }

  function iconSun(cls) {
    return (
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' +
      cls +
      '">' +
      '<path d="M10 2a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5A.75.75 0 0 1 10 2ZM10 15a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5A.75.75 0 0 1 10 15ZM10 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM15.657 5.404a.75.75 0 1 0-1.06-1.06l-1.061 1.06a.75.75 0 0 0 1.06 1.06l1.06-1.06ZM6.464 14.596a.75.75 0 1 0-1.06-1.06l-1.06 1.06a.75.75 0 0 0 1.06 1.06l1.06-1.06ZM18 10a.75.75 0 0 1-.75.75h-1.5a.75.75 0 0 1 0-1.5h1.5A.75.75 0 0 1 18 10ZM5 10a.75.75 0 0 1-.75.75h-1.5a.75.75 0 0 1 0-1.5h1.5A.75.75 0 0 1 5 10ZM14.596 15.657a.75.75 0 0 0 1.06-1.06l-1.06-1.061a.75.75 0 1 0-1.06 1.06l1.06 1.06ZM5.404 6.464a.75.75 0 0 0 1.06-1.06l-1.06-1.06a.75.75 0 1 0-1.061 1.06l1.06 1.06Z" />' +
      "</svg>"
    );
  }

  function iconMoon(cls) {
    return (
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' +
      cls +
      '">' +
      '<path fill-rule="evenodd" d="M7.455 2.004a.75.75 0 0 1 .26.77 7 7 0 0 0 9.958 7.967.75.75 0 0 1 1.067.853A8.5 8.5 0 1 1 6.647 1.921a.75.75 0 0 1 .808.083Z" clip-rule="evenodd" />' +
      "</svg>"
    );
  }

  function iconBuilding(cls) {
    return (
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' +
      cls +
      '">' +
      '<path fill-rule="evenodd" d="M1 2.75A.75.75 0 0 1 1.75 2h10.5a.75.75 0 0 1 0 1.5H12v13.75a.75.75 0 0 1-.75.75h-1.5a.75.75 0 0 1-.75-.75v-2.5a.75.75 0 0 0-.75-.75h-2.5a.75.75 0 0 0-.75.75v2.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5H2v-13h-.25A.75.75 0 0 1 1 2.75ZM4 5.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5v-1ZM4.5 9a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5h-1ZM8 5.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5v-1ZM8.5 9a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5h-1ZM14.25 6a.75.75 0 0 0-.75.75V17a1 1 0 0 0 1 1h3.75a.75.75 0 0 0 0-1.5H18v-9h.25a.75.75 0 0 0 0-1.5h-4Zm.5 3.5a.5.5 0 0 1 .5-.5h1a.5.5 0 0 1 .5.5v1a.5.5 0 0 1-.5.5h-1a.5.5 0 0 1-.5-.5v-1Zm.5 3.5a.5.5 0 0 0-.5.5v1a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5v-1a.5.5 0 0 0-.5-.5h-1Z" clip-rule="evenodd" />' +
      "</svg>"
    );
  }

  function iconUser(cls) {
    return (
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' +
      cls +
      '">' +
      '<path d="M10 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM3.465 14.493a1.23 1.23 0 0 0 .41 1.412A9.957 9.957 0 0 0 10 18c2.31 0 4.438-.784 6.131-2.1.43-.333.604-.903.408-1.41a7.002 7.002 0 0 0-13.074.003Z" />' +
      "</svg>"
    );
  }

  function iconCog(cls) {
    return (
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' +
      cls +
      '">' +
      '<path fill-rule="evenodd" d="M8.34 1.804A1 1 0 0 1 9.32 1h1.36a1 1 0 0 1 .98.804l.295 1.473c.497.144.971.342 1.416.587l1.25-.834a1 1 0 0 1 1.262.125l.962.962a1 1 0 0 1 .125 1.262l-.834 1.25c.245.445.443.919.587 1.416l1.473.294a1 1 0 0 1 .804.98v1.361a1 1 0 0 1-.804.98l-1.473.295a6.95 6.95 0 0 1-.587 1.416l.834 1.25a1 1 0 0 1-.125 1.262l-.962.962a1 1 0 0 1-1.262.125l-1.25-.834a6.953 6.953 0 0 1-1.416.587l-.294 1.473a1 1 0 0 1-.98.804H9.32a1 1 0 0 1-.98-.804l-.295-1.473a6.957 6.957 0 0 1-1.416-.587l-1.25.834a1 1 0 0 1-1.262-.125l-.962-.962a1 1 0 0 1-.125-1.262l.834-1.25a6.957 6.957 0 0 1-.587-1.416l-1.473-.294A1 1 0 0 1 1 10.68V9.32a1 1 0 0 1 .804-.98l1.473-.295c.144-.497.342-.971.587-1.416l-.834-1.25a1 1 0 0 1 .125-1.262l.962-.962A1 1 0 0 1 5.38 3.03l1.25.834a6.957 6.957 0 0 1 1.416-.587l.294-1.473ZM13 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z" clip-rule="evenodd" />' +
      "</svg>"
    );
  }

  function iconShield(cls) {
    return (
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' +
      cls +
      '">' +
      '<path fill-rule="evenodd" d="M9.661 2.237a.531.531 0 0 1 .678 0 11.947 11.947 0 0 0 7.078 2.749.5.5 0 0 1 .479.425c.069.52.104 1.05.104 1.59 0 5.162-3.26 9.563-7.834 11.256a.48.48 0 0 1-.332 0C5.26 16.564 2 12.163 2 7c0-.538.035-1.069.104-1.589a.5.5 0 0 1 .48-.425 11.947 11.947 0 0 0 7.077-2.75Zm4.196 5.954a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" clip-rule="evenodd" />' +
      "</svg>"
    );
  }

  function iconLightBulb(cls) {
    return (
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' +
      cls +
      '">' +
      '<path d="M10 1a6 6 0 0 0-3.815 10.631C7.237 12.5 8 13.443 8 14.456v.644a.75.75 0 0 0 .572.729 6.016 6.016 0 0 0 2.856 0A.75.75 0 0 0 12 15.1v-.644c0-1.013.762-1.957 1.815-2.825A6 6 0 0 0 10 1ZM8.863 17.414a.75.75 0 0 0-.226 1.483 9.066 9.066 0 0 0 2.726 0 .75.75 0 0 0-.226-1.483 7.553 7.553 0 0 1-2.274 0Z" />' +
      "</svg>"
    );
  }

  function iconArrowRightOnRectangle(cls) {
    return (
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' +
      cls +
      '">' +
      '<path fill-rule="evenodd" d="M3 4.25A2.25 2.25 0 0 1 5.25 2h5.5A2.25 2.25 0 0 1 13 4.25v2a.75.75 0 0 1-1.5 0v-2a.75.75 0 0 0-.75-.75h-5.5a.75.75 0 0 0-.75.75v11.5c0 .414.336.75.75.75h5.5a.75.75 0 0 0 .75-.75v-2a.75.75 0 0 1 1.5 0v2A2.25 2.25 0 0 1 10.75 18h-5.5A2.25 2.25 0 0 1 3 15.75V4.25Z" clip-rule="evenodd" />' +
      '<path fill-rule="evenodd" d="M6 10a.75.75 0 0 1 .75-.75h9.546l-1.048-.943a.75.75 0 1 1 1.004-1.114l2.5 2.25a.75.75 0 0 1 0 1.114l-2.5 2.25a.75.75 0 1 1-1.004-1.114l1.048-.943H6.75A.75.75 0 0 1 6 10Z" clip-rule="evenodd" />' +
      "</svg>"
    );
  }

  function catalystMenuLink(href, iconHtml, label) {
    return (
      "" +
      '<a href="' +
      href +
      '" class="group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-zinc-950 transition-colors hover:bg-zinc-950/5 focus:bg-blue-500 focus:text-white focus:outline-hidden dark:text-white dark:hover:bg-white/5 dark:focus:bg-blue-500">' +
      iconHtml +
      "<span>" +
      label +
      "</span>" +
      "</a>"
    );
  }

  function catalystDivider() {
    return '<div class="mx-3 my-1 h-px bg-zinc-950/5 dark:bg-white/10"></div>';
  }

  function currentAccountLinks() {
    return window.AppPlans && window.AppPlans.accountLinks
      ? window.AppPlans.accountLinks()
      : {
          profile: {
            href: "my-company-profile.html",
            label: "My Company Profile",
          },
          preferences: {
            href: "payment-preferences.html",
            label: "Payment Preferences",
          },
        };
  }

  /**
   * User Management (SMART Hub settings) is in this view: the avatar menu's
   * "Profile" opens the user's own profile and the bar shows the UM user.
   * Not in views without the module (Consumer Portal) nor in the STP demo
   * case instance (?case=), which keep the company-profile behaviour.
   */
  function hasUserManagement() {
    if (window.SXDemoCase && window.SXDemoCase.isPortalInstance()) return false;
    if (!window.AppPlans || !window.AppPlans.visibleModules) return false;
    return window.AppPlans.visibleModules().some(function (module) {
      return (
        module.state === "enabled" &&
        ((module.nav && module.nav.children) || []).some(function (child) {
          return child.id === "user-management";
        })
      );
    });
  }

  function profileMenuHref() {
    return hasUserManagement()
      ? "user-profile.html"
      : currentAccountLinks().profile.href;
  }

  /**
   * The signed-in user from User Management's saved state (localStorage
   * sx_um_v1, written by um-store.js), read directly so no page has to load the
   * store. Null when there is none or it can't be read.
   */
  var UM_STORAGE_KEY = "sx_um_v1";
  function umCurrentUser() {
    if (!hasUserManagement()) return null;
    try {
      var state = JSON.parse(window.localStorage.getItem(UM_STORAGE_KEY) || "null");
      if (!state || !state.users) return null;
      var me = state.users.filter(function (user) {
        return user.id === state.currentUserId;
      })[0];
      if (!me) return null;
      return {
        id: me.id,
        name: [me.firstName, me.lastName].filter(Boolean).join(" ").trim(),
        email: String(me.email || "").trim(),
        photo: me.photo || "",
      };
    } catch (error) {
      return null;
    }
  }

  /** A UM photo is a data URL or a path under src/ (e.g. assets/topbar/avatar.png). */
  function umPhotoSrc(photo) {
    if (/^data:image\//.test(photo)) return photo;
    var path = window.location.pathname || "";
    var index = path.indexOf("/src/pages/");
    return (index >= 0 ? path.slice(0, index) : "") + "/src/" + photo;
  }

  // Initials avatar colours, as in the User Management list (um-ui.js).
  var UM_AVATAR_TONES = [
    "bg-purple-500",
    "bg-cyan-500",
    "bg-indigo-500",
    "bg-pink-500",
    "bg-emerald-500",
    "bg-orange-500",
  ];
  function umAvatarTone(id) {
    var hash = 5381;
    for (var i = 0; i < String(id).length; i += 1)
      hash = ((hash * 33) ^ String(id).charCodeAt(i)) >>> 0;
    return UM_AVATAR_TONES[hash % UM_AVATAR_TONES.length];
  }

  /** A profile/preferences link that follows the active product. */
  function accountLink(kind, iconHtml) {
    var link = currentAccountLinks()[kind];
    return catalystMenuLink(link.href, iconHtml, link.label).replace(
      "<a ",
      '<a data-topbar-account-link="' + kind + '" ',
    );
  }

  /** Re-point the menus after a view switch, without re-rendering them. */
  function syncAccountLinks(host) {
    var links = currentAccountLinks();
    host
      .querySelectorAll("[data-topbar-account-link]")
      .forEach(function (anchor) {
        var link = links[anchor.getAttribute("data-topbar-account-link")];
        if (!link) return;
        anchor.setAttribute("href", link.href);
        var labels = anchor.querySelectorAll("span");
        if (labels.length) labels[labels.length - 1].textContent = link.label;
      });
    host.querySelectorAll("[data-topbar-profile-link]").forEach(function (anchor) {
      anchor.setAttribute("href", profileMenuHref());
    });
  }

  /** Supplier user menu: same content as the Consumer Portal (name, role, Profile, Sign out). */
  function accountMenuHtml() {
    return consumerAccountMenuHtml();
  }

  function organizationMenuHtml() {
    return (
      "" +
      accountLink(
        "profile",
        iconBuilding(
          "size-4 shrink-0 text-zinc-500 group-focus:text-white dark:text-zinc-400",
        ),
      ) +
      accountLink(
        "preferences",
        iconCog(
          "size-4 shrink-0 text-zinc-500 group-focus:text-white dark:text-zinc-400",
        ),
      ) +
      catalystDivider() +
      '<div class="px-3 py-2 text-xs/5 font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Switch view</div>' +
      businessOptionsHtml()
    );
  }

  /** One entry per business/view, driven by the plan model. */
  function businessOptionsHtml() {
    var plans = window.AppPlans;
    if (!plans) return "";
    var activeId = plans.getActiveBusiness().id;
    return plans
      .getBusinesses()
      .map(function (business) {
        var isActive = business.id === activeId;
        var check = isActive
          ? '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="ml-auto size-4 shrink-0 text-blue-600 group-focus:text-white dark:text-blue-400"><path d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" fill-rule="evenodd"/></svg>'
          : "";
        var label =
          '<span class="flex min-w-0 flex-1 flex-col">' +
          '<span class="truncate">' +
          business.name +
          "</span>" +
          '<span class="truncate text-xs text-zinc-500 dark:text-zinc-400">' +
          (business.view || "") +
          "</span>" +
          "</span>" +
          check;
        return (
          '<button type="button" data-topbar-business="' +
          business.id +
          '" ' +
          'class="group flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left text-sm/6 text-zinc-950 focus:bg-blue-600 focus:text-white focus:outline-none dark:text-white">' +
          iconBuilding(
            "size-4 shrink-0 text-zinc-500 group-focus:text-white dark:text-zinc-400",
          ) +
          label +
          "</button>"
        );
      })
      .join("");
  }

  function actionsButton(label, iconHtml, extraAttrs) {
    return (
      "" +
      '<button type="button" ' +
      (extraAttrs || "") +
      ' class="inline-flex items-center justify-center rounded-lg p-2 text-zinc-500 transition-colors hover:bg-zinc-950/5 hover:text-zinc-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white cursor-pointer">' +
      '<span class="sr-only">' +
      label +
      "</span>" +
      iconHtml +
      "</button>"
    );
  }

  /**
   * "Appearance" row in the user menu (Andrian, 2026-11-11): label + current
   * value + chevron; hover / click opens a submenu to the left with
   * System default (we'll match your system preferences) / Dark mode / Light mode.
   * State lives in theme-init.js (window.SXTheme): localStorage.theme =
   * "system" | "light" | "dark". The submenu is its own manual popover so it
   * sits in the top layer beside the el-menu popover (which clips overflow).
   */
  var APPEARANCE_OPTIONS = [
    { mode: "system", label: "System default", hint: "We’ll match your system preferences" },
    { mode: "dark", label: "Dark mode" },
    { mode: "light", label: "Light mode" },
  ];

  function currentThemeMode() {
    return window.SXTheme && window.SXTheme.get
      ? window.SXTheme.get()
      : document.documentElement.classList.contains("dark")
        ? "dark"
        : "light";
  }

  function appearanceLabel(mode) {
    for (var i = 0; i < APPEARANCE_OPTIONS.length; i++)
      if (APPEARANCE_OPTIONS[i].mode === mode) return APPEARANCE_OPTIONS[i].label;
    return "";
  }

  var CHECK_ICON =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 text-blue-600 dark:text-blue-400"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd"/></svg>';

  function themeToggleRowHtml() {
    return (
      '<button type="button" data-topbar-appearance aria-haspopup="menu" aria-expanded="false" class="group flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors hover:bg-gray-50 focus:bg-gray-50 focus:outline-hidden aria-expanded:bg-gray-50 dark:hover:bg-white/5 dark:focus:bg-white/5 dark:aria-expanded:bg-white/5">' +
      '<span class="flex min-w-0 flex-col">' +
      '<span class="text-sm font-medium leading-5 text-gray-900 dark:text-white">Appearance</span>' +
      '<span data-topbar-appearance-value class="truncate text-xs leading-4 text-gray-500 dark:text-gray-400">' +
      appearanceLabel(currentThemeMode()) +
      "</span></span>" +
      // Heroicons mini chevron-right
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-gray-400 group-hover:text-gray-500 dark:text-gray-500 dark:group-hover:text-gray-400"><path fill-rule="evenodd" d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd"/></svg>' +
      "</button>"
    );
  }

  var appearanceMenu = null;
  var appearanceTrigger = null;
  var appearanceCloseTimer = null;

  function ensureAppearanceMenu() {
    if (appearanceMenu) return appearanceMenu;
    appearanceMenu = document.createElement("div");
    appearanceMenu.id = "topbar-appearance-menu";
    appearanceMenu.setAttribute("popover", "manual");
    appearanceMenu.setAttribute("role", "menu");
    appearanceMenu.setAttribute("aria-label", "Appearance");
    appearanceMenu.className =
      "m-0 w-max min-w-64 rounded-lg bg-white p-1 font-['Inter'] shadow-[0px_10px_15px_-3px_rgba(0,0,0,0.10),0px_4px_6px_-2px_rgba(0,0,0,0.05),0px_0px_0px_1px_rgba(0,0,0,0.05)] dark:bg-gray-800 dark:shadow-[0px_10px_15px_-3px_rgba(0,0,0,0.40),0px_4px_6px_-2px_rgba(0,0,0,0.30),0px_0px_0px_1px_rgba(255,255,255,0.10)]";
    appearanceMenu.style.inset = "auto";
    appearanceMenu.addEventListener("mouseenter", cancelAppearanceClose);
    appearanceMenu.addEventListener("mouseleave", scheduleAppearanceClose);
    appearanceMenu.addEventListener("click", function (event) {
      var opt = event.target.closest("[data-topbar-theme]");
      if (!opt) return;
      if (window.SXTheme && window.SXTheme.set) window.SXTheme.set(opt.getAttribute("data-topbar-theme"));
      renderAppearanceOptions();
      syncAppearanceValue();
      // The user menu is gone by now (focus / click left it): close and give
      // focus back to the avatar button.
      var userMenu = appearanceTrigger && appearanceTrigger.closest("el-menu");
      if (!userMenu || !userMenu.matches(":popover-open")) {
        var avatarBtn = userMenu && userMenu.parentElement && userMenu.parentElement.querySelector('button[aria-label="Open user menu"]');
        closeAppearanceMenu(false);
        if (avatarBtn && event.detail === 0) avatarBtn.focus();
      }
    });
    appearanceMenu.addEventListener("keydown", function (event) {
      var items = Array.prototype.slice.call(appearanceMenu.querySelectorAll("[data-topbar-theme]"));
      var idx = items.indexOf(document.activeElement);
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        var next = (idx + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        items[next].focus();
      } else if (event.key === "Escape" || event.key === "ArrowRight") {
        event.preventDefault();
        event.stopPropagation();
        closeAppearanceMenu(true);
      }
    });
    document.body.appendChild(appearanceMenu);
    return appearanceMenu;
  }

  function renderAppearanceOptions() {
    var menu = ensureAppearanceMenu();
    var mode = currentThemeMode();
    menu.innerHTML = APPEARANCE_OPTIONS.map(function (opt) {
      var on = opt.mode === mode;
      return (
        '<button type="button" role="menuitemradio" data-topbar-theme="' +
        opt.mode +
        '" aria-checked="' +
        on +
        '" class="flex w-full cursor-pointer items-start gap-2 rounded-md px-2 py-2 text-left transition-colors hover:bg-gray-50 focus:bg-gray-50 focus:outline-hidden dark:hover:bg-white/5 dark:focus:bg-white/5">' +
        '<span class="flex size-5 shrink-0 items-center justify-center">' +
        (on ? CHECK_ICON : "") +
        "</span>" +
        '<span class="flex flex-col gap-0.5">' +
        '<span class="text-sm font-medium leading-5 text-gray-900 dark:text-white">' +
        opt.label +
        "</span>" +
        (opt.hint
          ? '<span class="text-xs leading-4 text-gray-500 dark:text-gray-400">' + opt.hint + "</span>"
          : "") +
        "</span></button>"
      );
    }).join("");
  }

  function syncAppearanceValue() {
    var label = appearanceLabel(currentThemeMode());
    document.querySelectorAll("[data-topbar-appearance-value]").forEach(function (el) {
      el.textContent = label;
    });
  }

  function positionAppearanceMenu(trigger) {
    var menu = ensureAppearanceMenu();
    var host = trigger.closest("el-menu") || trigger;
    var hostRect = host.getBoundingClientRect();
    var rowRect = trigger.getBoundingClientRect();
    var w = menu.offsetWidth;
    var h = menu.offsetHeight;
    var gap = 8;
    // Left of the user menu (it sits at the right edge); right of it if no room.
    var left = hostRect.left - gap - w;
    if (left < 8) left = Math.min(hostRect.right + gap, window.innerWidth - w - 8);
    var top = Math.max(8, Math.min(rowRect.top - 4, window.innerHeight - h - 8));
    menu.style.left = left + "px";
    menu.style.top = top + "px";
  }

  function openAppearanceMenu(trigger, focusFirst) {
    cancelAppearanceClose();
    var menu = ensureAppearanceMenu();
    renderAppearanceOptions();
    appearanceTrigger = trigger;
    trigger.setAttribute("aria-expanded", "true");
    if (!menu.matches(":popover-open")) menu.showPopover();
    positionAppearanceMenu(trigger);
    if (focusFirst) {
      var first = menu.querySelector('[aria-checked="true"]') || menu.querySelector("[data-topbar-theme]");
      if (first) first.focus();
    }
  }

  function closeAppearanceMenu(returnFocus) {
    cancelAppearanceClose();
    if (appearanceMenu && appearanceMenu.matches(":popover-open")) appearanceMenu.hidePopover();
    if (appearanceTrigger) {
      appearanceTrigger.setAttribute("aria-expanded", "false");
      if (returnFocus) appearanceTrigger.focus();
    }
    appearanceTrigger = null;
  }

  function cancelAppearanceClose() {
    if (appearanceCloseTimer) clearTimeout(appearanceCloseTimer);
    appearanceCloseTimer = null;
  }

  function scheduleAppearanceClose() {
    cancelAppearanceClose();
    appearanceCloseTimer = setTimeout(function () {
      closeAppearanceMenu(false);
    }, 200);
  }

  // Row: hover opens, leaving closes after 200 ms (unless the pointer reaches the submenu).
  document.addEventListener("mouseover", function (event) {
    var row = event.target.closest && event.target.closest("[data-topbar-appearance]");
    if (row) openAppearanceMenu(row, false);
  });
  document.addEventListener("mouseout", function (event) {
    var row = event.target.closest && event.target.closest("[data-topbar-appearance]");
    if (!row || (event.relatedTarget && row.contains(event.relatedTarget))) return;
    scheduleAppearanceClose();
  });
  // Click / Enter / ArrowLeft open it; capture so el-menu does not close the user menu.
  document.addEventListener(
    "click",
    function (event) {
      var row = event.target.closest && event.target.closest("[data-topbar-appearance]");
      if (!row) return;
      event.preventDefault();
      event.stopPropagation();
      openAppearanceMenu(row, event.detail === 0);
    },
    true,
  );
  document.addEventListener(
    "keydown",
    function (event) {
      var row = event.target.closest && event.target.closest("[data-topbar-appearance]");
      if (!row || event.key !== "ArrowLeft") return;
      event.preventDefault();
      event.stopPropagation();
      openAppearanceMenu(row, true);
    },
    true,
  );
  // The user menu closing (light dismiss, Escape, item) closes the submenu too,
  // unless the click was inside the submenu itself.
  document.addEventListener(
    "toggle",
    function (event) {
      if (event.newState !== "closed" || !event.target.matches || !event.target.matches("el-menu")) return;
      if (!appearanceTrigger || !event.target.contains(appearanceTrigger)) return;
      // Keyboard: focus moved into the submenu (which closes el-menu) — keep it.
      if (appearanceMenu && appearanceMenu.contains(document.activeElement)) return;
      closeAppearanceMenu(false);
    },
    true,
  );
  window.addEventListener("app-theme-change", function () {
    syncAppearanceValue();
    if (appearanceMenu && appearanceMenu.matches(":popover-open")) renderAppearanceOptions();
  });
  window.addEventListener("resize", function () {
    closeAppearanceMenu(false);
  });

  /** Consumer portal user menu (Figma "User Dropdown Menu"): name + role, Profile, Sign out. */
  function consumerAccountMenuHtml(withTour) {
    var itemCls =
      "group flex w-full items-center gap-3 px-4 py-3 text-sm font-medium leading-5 text-gray-900 transition-colors hover:bg-gray-50 focus:bg-gray-50 focus:outline-hidden dark:text-white dark:hover:bg-white/5 dark:focus:bg-white/5";
    var signOutIcon =
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-gray-500 dark:text-gray-400"><path fill-rule="evenodd" d="M3 4.25A.75.75 0 0 1 3.75 3.5h0a.75.75 0 0 1 .75.75v11.5a.75.75 0 0 1-1.5 0V4.25Z" clip-rule="evenodd"/><path fill-rule="evenodd" d="M7 10a.75.75 0 0 1 .75-.75h6.69l-2.22-2.22a.75.75 0 1 1 1.06-1.06l3.5 3.5a.75.75 0 0 1 0 1.06l-3.5 3.5a.75.75 0 1 1-1.06-1.06l2.22-2.22H7.75A.75.75 0 0 1 7 10Z" clip-rule="evenodd"/></svg>';
    return (
      "" +
      '<div class="border-b border-gray-200 px-4 py-3 dark:border-white/10">' +
      '  <p data-topbar-profile-name class="truncate text-base font-semibold leading-6 text-gray-900 dark:text-white">Johnny Anderson</p>' +
      '  <p class="truncate text-sm leading-5 text-gray-500 dark:text-gray-400">Role</p>' +
      "</div>" +
      '<a data-topbar-profile-link href="' +
      profileMenuHref() +
      '" class="' +
      itemCls +
      '"><span>Profile</span></a>' +
      (withTour
        ? '<button type="button" data-consumer-tour-start class="' + itemCls.replace("group flex ", "group hidden lg:flex ") + ' cursor-pointer text-left"><span>Show me around</span></button>'
        : "") +
      themeToggleRowHtml() +
      '<a href="#" class="' +
      itemCls +
      '">' +
      signOutIcon +
      "<span>Sign out</span></a>"
    );
  }

  function businessInitials(name) {
    var words = String(name || "")
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    return (
      ((words[0] || "").charAt(0) + (words[1] || "").charAt(0)).toUpperCase() ||
      "?"
    );
  }

  /** Consumer portal business switcher (Figma "Business Change"): current business card, then the other businesses. */
  function consumerBusinessMenuHtml() {
    var plans = window.AppPlans;
    if (!plans) return "";
    var active = plans.getActiveBusiness();
    var badge = function (text) {
      return (
        '<span class="inline-flex w-fit items-center gap-1 rounded px-2 py-0.5 text-xs/4 font-medium border border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300">' +
        text +
        "</span>"
      );
    };
    var current =
      "" +
      '<div class="border-b border-gray-200 p-3 dark:border-white/10">' +
      '  <div class="flex items-start gap-3 rounded-lg bg-gray-50 p-4 dark:bg-white/5">' +
      '    <span class="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-white bg-blue-600 text-lg leading-6 text-white dark:border-gray-800">' +
      businessInitials(active.name) +
      "</span>" +
      '    <span class="flex min-w-0 flex-1 flex-col gap-1">' +
      '      <span class="truncate text-base font-semibold leading-6 text-gray-900 dark:text-white">' +
      active.name +
      "</span>" +
      "      " +
      badge(active.view || "") +
      "    </span>" +
      "  </div>" +
      "</div>";
    var others = plans
      .getBusinesses()
      .filter(function (business) {
        return business.id !== active.id;
      })
      .map(function (business) {
        return (
          '<button type="button" data-topbar-business="' +
          business.id +
          '" class="flex w-full cursor-pointer items-center gap-3 border-b border-gray-200 p-4 text-left transition-colors last:border-b-0 hover:bg-gray-50 focus:bg-gray-50 focus:outline-hidden dark:border-white/10 dark:hover:bg-white/5 dark:focus:bg-white/5">' +
          '<span class="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-white bg-indigo-500 text-base leading-6 text-white dark:border-gray-800">' +
          businessInitials(business.name) +
          "</span>" +
          '<span class="flex min-w-0 flex-1 flex-col items-start">' +
          '<span class="w-full truncate text-sm font-medium leading-5 text-gray-700 dark:text-gray-200">' +
          business.name +
          "</span>" +
          badge(business.view || "") +
          "</span></button>"
        );
      })
      .join("");
    return current + others;
  }

  /** Supplier business switcher (Figma "Business Change"): current business card with Business Details, the other businesses, Onboard, Sign Out. */
  function supplierBusinessMenuHtml() {
    var plans = window.AppPlans;
    if (!plans) return "";
    var active = plans.getActiveBusiness();
    var idBadge = function (business) {
      return (
        '<span class="inline-flex w-fit items-center gap-1 rounded px-2 py-0.5 text-xs/4 font-medium border border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300">ID : ' +
        (business.accountId || "593596832") +
        "</span>"
      );
    };
    var secondaryBtn =
      "flex w-full cursor-pointer items-center justify-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm leading-5 font-semibold text-gray-700 shadow-xs transition-colors hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-white/20 dark:bg-white/5 dark:text-gray-200 dark:hover:bg-white/10";
    var plusIcon =
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0"><path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z"/></svg>';
    var current =
      '<div class="border-b border-gray-200 p-3 dark:border-white/10">' +
      '  <div class="flex flex-col gap-3 rounded-lg bg-gray-50 p-4 dark:bg-white/5">' +
      '    <div class="flex items-start gap-3">' +
      '      <span class="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-white bg-blue-600 text-lg leading-6 text-white dark:border-gray-800">' +
      businessInitials(active.name) +
      "</span>" +
      '      <span class="flex min-w-0 flex-1 flex-col gap-1">' +
      '        <span class="truncate text-base font-semibold leading-6 text-gray-900 dark:text-white">' +
      active.name +
      "</span>" +
      idBadge(active) +
      "      </span>" +
      "    </div>" +
      // UK portal (Figma SH/Side Menu has no Business Details): no link in the card.
      (window.SXPortalRegion && window.SXPortalRegion.intl
        ? ""
        : '    <a href="business-details.html" class="' + secondaryBtn + '">Business Details</a>') +
      "  </div>" +
      "</div>";
    var others = plans
      .getBusinesses()
      .filter(function (business) {
        return business.id !== active.id;
      })
      .map(function (business) {
        return (
          '<button type="button" data-topbar-business="' +
          business.id +
          '" class="flex w-full cursor-pointer items-center gap-3 border-b border-gray-200 p-4 text-left transition-colors hover:bg-gray-50 focus:bg-gray-50 focus:outline-hidden dark:border-white/10 dark:hover:bg-white/5 dark:focus:bg-white/5">' +
          '<span class="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-white bg-indigo-500 text-base leading-6 text-white dark:border-gray-800">' +
          businessInitials(business.name) +
          "</span>" +
          '<span class="flex min-w-0 flex-1 flex-col items-start">' +
          '<span class="w-full truncate text-sm font-medium leading-5 text-gray-700 dark:text-gray-200">' +
          business.name +
          "</span>" +
          idBadge(business) +
          "</span></button>"
        );
      })
      .join("");
    var onboard =
      '<div class="border-b border-gray-200 p-4 dark:border-white/10">' +
      ' <a href="#" class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1.5 rounded-md px-3 py-2 text-base/6 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400 w-full">' +
      plusIcon +
      "<span>Onboard for a Different Business</span></a>" +
      "</div>";
    var signOut =
      '<div class="p-4"><a href="#" class="' +
      secondaryBtn +
      '">Sign Out</a></div>';
    return current + others + onboard + signOut;
  }

  function consumerBusinessMenuClass() {
    return "w-[361px] origin-top-right overflow-hidden rounded-lg bg-white shadow-[0px_10px_15px_-3px_rgba(0,0,0,0.1),0px_4px_6px_-2px_rgba(0,0,0,0.05),0px_0px_0px_1px_rgba(0,0,0,0.05)] outline outline-transparent transition transition-discrete [--anchor-gap:--spacing(2)] data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in dark:bg-gray-800";
  }

  /** Consumer portal notifications (Figma "Notification Modal"): right-hand panel opened from the bell. */
  function ensureConsumerNotificationPanel() {
    var existing = document.getElementById("consumer-notification-panel");
    if (existing) return existing;
    var exclamation =
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-yellow-500"><path fill-rule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clip-rule="evenodd"/></svg>';
    var close =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="size-5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>';
    var panel = document.createElement("div");
    panel.id = "consumer-notification-panel";
    panel.className =
      "invisible fixed inset-0 z-[90] transition-[visibility] duration-300";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-labelledby", "consumer-notification-title");
    panel.innerHTML =
      "" +
      '<div data-notification-backdrop class="absolute inset-0 bg-gray-900/75 opacity-0 transition-opacity duration-300"></div>' +
      '<div data-notification-sheet class="absolute inset-y-0 right-0 flex w-full max-w-[512px] translate-x-full flex-col bg-white shadow-xl transition-transform duration-300 ease-in-out dark:bg-gray-900">' +
      '  <div class="flex items-center gap-6 border-b border-gray-200 py-3 pr-4 pl-6 dark:border-white/10">' +
      '    <h2 id="consumer-notification-title" class="flex-1 text-lg leading-6 font-medium text-gray-900 dark:text-white">Notifications</h2>' +
      '    <button type="button" data-notification-close aria-label="Close notifications" class="rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">' +
      close +
      "</button>" +
      "  </div>" +
      '  <div class="flex flex-1 flex-col gap-4 overflow-y-auto p-6">' +
      '    <div class="overflow-hidden rounded-md bg-yellow-50 dark:bg-yellow-500/10">' +
      '      <div class="flex items-start gap-3 p-4">' +
      exclamation +
      '        <div class="flex min-w-0 flex-1 flex-col gap-2 text-sm leading-5">' +
      '          <p class="font-medium text-yellow-800 dark:text-yellow-300">Attention needed</p>' +
      '          <p class="text-yellow-700 dark:text-yellow-200">4 unpaid Invoices are due today.</p>' +
      "        </div>" +
      "      </div>" +
      '      <div class="pr-4 pb-4 pl-12"><a href="#" class="inline-flex items-center rounded-sm bg-yellow-500 px-1.5 py-0.5 text-xs leading-4 font-semibold text-white shadow-xs transition-colors hover:bg-yellow-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-yellow-600">Pay Now</a></div>' +
      "    </div>" +
      "  </div>" +
      "</div>";
    document.body.appendChild(panel);

    var sheet = panel.querySelector("[data-notification-sheet]");
    var backdrop = panel.querySelector("[data-notification-backdrop]");
    var opener = null;
    function setOpen(open) {
      if (open) {
        panel.classList.remove("invisible");
        // force a frame so the slide-in transition runs
        void sheet.offsetWidth;
        sheet.classList.remove("translate-x-full");
        backdrop.classList.remove("opacity-0");
        document.documentElement.style.overflow = "hidden";
        panel.querySelector("[data-notification-close]").focus();
      } else {
        sheet.classList.add("translate-x-full");
        backdrop.classList.add("opacity-0");
        panel.classList.add("invisible");
        document.documentElement.style.overflow = "";
        if (opener) {
          opener.focus();
          opener = null;
        }
      }
    }
    panel._open = function (trigger) {
      opener = trigger || null;
      setOpen(true);
    };
    panel.addEventListener("click", function (e) {
      if (
        e.target === backdrop ||
        e.target.closest("[data-notification-close]")
      )
        setOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !panel.classList.contains("invisible"))
        setOpen(false);
    });
    return panel;
  }

  function bindConsumerNotifications(host) {
    host.addEventListener("click", function (event) {
      var trigger = event.target.closest(
        "[data-consumer-notification-trigger]",
      );
      if (!trigger) return;
      ensureConsumerNotificationPanel()._open(trigger);
    });
  }

  function consumerUserMenuClass() {
    return "w-[206px] origin-top-right overflow-hidden rounded-md bg-white pt-1 shadow-[0px_10px_15px_-3px_rgba(0,0,0,0.1),0px_4px_6px_-2px_rgba(0,0,0,0.05),0px_0px_0px_1px_rgba(0,0,0,0.05)] outline outline-transparent transition transition-discrete [--anchor-gap:--spacing(2)] data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in dark:bg-gray-800";
  }

  function headerMenuClass(widthClass) {
    return (
      (widthClass || "w-64") +
      " origin-top-right rounded-xl bg-white/85 p-1 shadow-lg ring-1 ring-zinc-950/10 outline outline-transparent backdrop-blur-xl transition transition-discrete [--anchor-gap:--spacing(2)] data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in dark:bg-gray-800/85 dark:ring-white/10"
    );
  }

  function activeBusinessName() {
    return window.AppPlans
      ? window.AppPlans.getActiveBusiness().name
      : "ABC Corporation Ltd.";
  }

  /** Switching view re-renders the sidebar in place; no reload. */
  function bindBusinessSwitcher(host) {
    host.addEventListener("click", function (event) {
      var button = event.target.closest("[data-topbar-business]");
      if (!button || !window.AppPlans) return;
      var nextId = button.getAttribute("data-topbar-business");
      var menu = button.closest("el-menu");
      if (menu && typeof menu.hidePopover === "function") {
        try {
          menu.hidePopover();
        } catch (e) {}
      }
      // Picking the view you're already in is not a switch.
      if (nextId === window.AppPlans.getActiveBusiness().id) return;

      function applySwitch() {
        window.AppPlans.setActiveBusiness(nextId);
        document.querySelectorAll("app-topbar").forEach(function (bar) {
          // The greeting/avatar can depend on the business (SMART Enroll hand-off).
          if (bar._lastProfile && typeof bar.applyProfileData === "function")
            bar.applyProfileData(bar._lastProfile);
          bar.querySelectorAll("[data-topbar-org-name]").forEach(function (n) {
            n.textContent = activeBusinessName();
          });
          bar.querySelectorAll("[data-topbar-business]").forEach(function (b) {
            var active = b.getAttribute("data-topbar-business") === nextId;
            var check = b.querySelector("svg.ml-auto");
            if (active && !check)
              b.insertAdjacentHTML(
                "beforeend",
                '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="ml-auto size-4 shrink-0 text-blue-600 group-focus:text-white dark:text-blue-400"><path d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" fill-rule="evenodd"/></svg>',
              );
            if (!active && check) check.remove();
          });
          bar
            .querySelectorAll("[data-topbar-business-menu]")
            .forEach(function (menu) {
              menu.innerHTML =
                menu.getAttribute("data-topbar-business-menu") === "supplier"
                  ? supplierBusinessMenuHtml()
                  : consumerBusinessMenuHtml();
            });
          syncAccountLinks(bar);
          // The new view may or may not have User Management: re-pick the user.
          if (bar._lastProfile && typeof bar.applyProfileData === "function")
            bar.applyProfileData(bar._lastProfile);
        });
      }
      // Changing view swaps the whole instance, so it gets a real loading
      // state rather than items rearranging under the cursor.
      if (window.AppSwitch) {
        var target = window.AppPlans.getBusinesses().filter(function (b) {
          return b.id === nextId;
        })[0];
        var targetName = target ? target.name : button.textContent.trim();
        window.AppSwitch.run(applySwitch, null, {
          name: targetName,
          initials: businessInitials(targetName),
        });
      } else {
        applySwitch();
        document.querySelectorAll("app-nav").forEach(function (nav) {
          if (typeof nav.connectedCallback === "function")
            nav.connectedCallback();
        });
      }
    });
  }

  class AppTopbar extends HTMLElement {
    connectedCallback() {
      this.style.display = "block";
      this.style.width = "100%";
      this.style.position = "sticky";
      this.style.top = "0";
      this.style.zIndex = "40";
      var pagePath = pagePathFromContext.call(this);
      var title =
        this.getAttribute("data-title") || pageTitleFromPath(pagePath);
      this.innerHTML = this.render(title, pagePath);
      bindBusinessSwitcher(this);
      bindConsumerNotifications(this);
      this._renderAlerts();
      this._observeAlertHost();
      if (window.AppPlans && !this._planAlertBound) {
        this._planAlertBound = true;
        var selfTopbar = this;
        window.AppPlans.onChange(function () {
          selfTopbar._updateAlertSpacing();
        });
      }
      this.bindStp();
      this.bindProfileData();
      this.bindUmUpdates();
    }

    // The STP banner sits inside the top bar, between the greeting row and the
    // breadcrumbs. The Consumer Portal top bar has no slot for it.
    _ensureAlertHost() {
      return this.querySelector("#stp-alert-host");
    }

    _observeAlertHost() {
      var host = document.getElementById("stp-alert-host");
      if (!host) return;

      var self = this;

      if (!this._alertResizeObserver && typeof ResizeObserver !== "undefined") {
        this._alertResizeObserver = new ResizeObserver(function () {
          self._updateAlertSpacing();
        });
        this._alertResizeObserver.observe(host);
      }

      if (!this._alertWindowResizeHandler) {
        this._alertWindowResizeHandler = function () {
          self._updateAlertSpacing();
        };
        window.addEventListener("resize", this._alertWindowResizeHandler);
        window.addEventListener("load", this._alertWindowResizeHandler);
      }

      if (
        !this._alertFontsReadyBound &&
        document.fonts &&
        document.fonts.ready
      ) {
        this._alertFontsReadyBound = true;
        document.fonts.ready.then(function () {
          self._updateAlertSpacing();
        });
      }

      requestAnimationFrame(function () {
        self._updateAlertSpacing();
      });
    }

    _renderAlerts() {
      var host = this._ensureAlertHost();
      if (!host || host.dataset.rendered) return;
      host.dataset.rendered = "true";
      // UK SMART Exchange portal: no card payments, so no Automated Card Processing banner.
      if (window.SXPortalRegion && window.SXPortalRegion.intl) {
        host.hidden = true;
        return;
      }
      // heroicons-outline/credit-card-sparkle and heroicons-mini/exclamation-triangle, as in the Figma Info Box.
      var cardIcon =
        "" +
        '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">' +
        '<path d="M1.875 6.875H18.125M1.875 7.5H18.125M4.375 11.875H9.375M4.375 13.75H6.875M18.125 9.16667V5.625C18.125 4.58947 17.2855 3.75 16.25 3.75H3.75C2.71447 3.75 1.875 4.58947 1.875 5.625V14.375C1.875 15.4105 2.71447 16.25 3.75 16.25H11.6667M16.25 16.4583L16.5785 15.4727C16.7652 14.9128 17.2045 14.4735 17.7644 14.2869L18.75 13.9583L17.7644 13.6298C17.2045 13.4432 16.7652 13.0038 16.5785 12.4439L16.25 11.4583L15.9215 12.4439C15.7348 13.0038 15.2955 13.4432 14.7356 13.6298L13.75 13.9583L14.7356 14.2869C15.2955 14.4735 15.7348 14.9128 15.9215 15.4727L16.25 16.4583Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>' +
        "</svg>";
      var warningIcon =
        "" +
        '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">' +
        '<path fill-rule="evenodd" clip-rule="evenodd" d="M8.27598 3.0253C9.0322 1.65823 10.9678 1.65823 11.724 3.0253L17.2431 13.0025C17.9848 14.3433 17.0319 16 15.5191 16H4.48093C2.96807 16 2.01521 14.3433 2.75691 13.0025L8.27598 3.0253ZM10.9889 12.983C10.9889 13.5384 10.5461 13.9887 9.99992 13.9887C9.45369 13.9887 9.01089 13.5384 9.01089 12.983C9.01089 12.4276 9.45369 11.9773 9.99992 11.9773C10.5461 11.9773 10.9889 12.4276 10.9889 12.983ZM9.99991 4.93733C9.45369 4.93733 9.01089 5.3876 9.01089 5.94303V8.96016C9.01089 9.51559 9.45369 9.96587 9.99991 9.96587C10.5461 9.96587 10.9889 9.51559 10.9889 8.96016V5.94303C10.9889 5.3876 10.5461 4.93733 9.99991 4.93733Z" fill="#FBBF24"/>' +
        "</svg>";
      var secondaryBtn =
        "inline-flex items-center justify-center whitespace-nowrap rounded border border-gray-300 bg-white px-2 py-1 text-sm leading-5 font-semibold text-gray-800 shadow-xs hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-white/10 dark:bg-white/10 dark:text-gray-200 dark:hover:bg-white/20 cursor-pointer";
      var linkBtn =
        "inline-flex items-center justify-center whitespace-nowrap rounded px-2 py-1 text-sm leading-5 font-semibold text-gray-800 hover:bg-gray-900/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-200 dark:hover:bg-white/10 cursor-pointer";
      var tones = {
        blue: {
          box: "border-blue-200 bg-blue-50 dark:border-blue-400/20 dark:bg-blue-500/10",
          icon: '<div class="shrink-0 text-blue-600 dark:text-blue-400">' + cardIcon + "</div>",
          title: "text-slate-950 dark:text-white",
          text: "text-gray-700 dark:text-gray-300",
        },
        yellow: {
          box: "border-yellow-200 bg-yellow-50 dark:border-yellow-400/20 dark:bg-yellow-400/10",
          icon: '<div class="shrink-0">' + warningIcon + "</div>",
          title: "text-gray-900 dark:text-white",
          text: "text-gray-600 dark:text-gray-300",
        },
      };
      function infoBox(attr, tone, title, textHtml, actionsHtml) {
        var t = tones[tone];
        return (
          "<div " +
          attr +
          ' class="hidden">' +
          '<div class="flex items-start gap-3 rounded-md border p-4 ' +
          t.box +
          '">' +
          t.icon +
          '  <div class="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-start">' +
          '    <div class="flex min-w-0 flex-1 flex-col gap-2 text-sm leading-5">' +
          '      <p class="font-medium ' +
          t.title +
          '">' +
          title +
          "</p>" +
          '      <p class="font-normal ' +
          t.text +
          '">' +
          textHtml +
          "</p>" +
          "    </div>" +
          '    <div class="flex shrink-0 items-center gap-4">' +
          actionsHtml +
          "</div>" +
          "  </div>" +
          "</div>" +
          "</div>"
        );
      }
      var learnMore = function (trigger) {
        return (
          '<button type="button" data-stp-learn-more-trigger="' +
          trigger +
          '" class="' +
          linkBtn +
          '">Learn More</button>'
        );
      };
      host.innerHTML =
        infoBox(
          "data-global-stp-alert-blue",
          "blue",
          "Interested in Automated Card Processing?",
          "Your business may be eligible for Automated Card Processing. Select Opt in to get started.",
          '<button type="button" data-stp-opt-in-trigger="topbar" class="' +
            secondaryBtn +
            '">Opt In</button>' +
            learnMore("topbar-blue"),
        ) +
        infoBox(
          "data-global-stp-alert-eligibility",
          "blue",
          "Let&rsquo;s Confirm Eligibility for Automatic Card Processing",
          "Process your pending payment via virtual card, this will help us confirm eligibility.",
          learnMore("topbar-eligibility"),
        ) +
        infoBox(
          "data-global-stp-alert-agreement",
          "blue",
          "Visa Agreement Signature Pending",
          "<span data-global-stp-agreement-text></span>",
          '<button type="button" data-stp-agreement-review-trigger="topbar" class="' +
            secondaryBtn +
            '">Review</button>',
        ) +
        infoBox(
          "data-global-stp-alert-yellow",
          "yellow",
          "Action Required",
          "To complete Automatic Card Processing set-up, please confirm the small deposit amount.",
          '<button type="button" data-stp-verify-trigger="topbar" class="' +
            secondaryBtn +
            '">Verify now &rarr;</button>' +
            learnMore("topbar-yellow"),
        );
    }

    _updateAlertSpacing() {
      var host = this._ensureAlertHost();
      if (!host) return;
      // Plans that don't process cards (the Consumer Portal) never show the STP banner.
      var hidden = false;
      try {
        hidden = !!(window.AppPlans && window.AppPlans.getPlan().hideStp);
      } catch (error) {}
      var visible = host.querySelector(
        "[data-global-stp-alert-blue]:not(.hidden), [data-global-stp-alert-eligibility]:not(.hidden), [data-global-stp-alert-yellow]:not(.hidden), [data-global-stp-alert-agreement]:not(.hidden)",
      );
      host.classList.toggle("hidden", hidden || !visible);
      // Sticky content under the top bar that assumes its default height
      // (e.g. the Pay page hero row) adds this, banner plus its 16px gap.
      var extra =
        hidden || !visible
          ? 0
          : Math.ceil(host.getBoundingClientRect().height) + 16;
      document.documentElement.style.setProperty(
        "--stp-banner-height",
        extra + "px",
      );
    }

    disconnectedCallback() {
      if (this._stpUnsubscribe) this._stpUnsubscribe();
      if (this._alertResizeObserver) {
        this._alertResizeObserver.disconnect();
        this._alertResizeObserver = null;
      }
      if (this._alertWindowResizeHandler) {
        window.removeEventListener("resize", this._alertWindowResizeHandler);
        window.removeEventListener("load", this._alertWindowResizeHandler);
        this._alertWindowResizeHandler = null;
      }
      if (this._profileReadyHandler) {
        document.removeEventListener(
          "DOMContentLoaded",
          this._profileReadyHandler,
        );
        this._profileReadyHandler = null;
      }
      if (this._umUpdateHandler) {
        window.removeEventListener("storage", this._umUpdateHandler);
        document.removeEventListener("sx-um-change", this._umUpdateHandler);
        this._umUpdateHandler = null;
        this._umUpdatesBound = false;
      }
    }

    bindProfileData() {
      var self = this;
      function hydrate() {
        if (typeof window.getMyCompanyProfile !== "function") return;
        window
          .getMyCompanyProfile()
          .then(function (profile) {
            self.applyProfileData(profile);
          })
          .catch(function () {});
      }

      if (
        typeof window.getMyCompanyProfile !== "function" &&
        document.readyState === "loading"
      ) {
        this._profileReadyHandler = function () {
          hydrate();
          document.removeEventListener(
            "DOMContentLoaded",
            self._profileReadyHandler,
          );
          self._profileReadyHandler = null;
        };
        document.addEventListener(
          "DOMContentLoaded",
          this._profileReadyHandler,
        );
      } else {
        hydrate();
      }
    }

    applyProfileData(profile) {
      if (!profile || typeof profile !== "object") return;

      var organizationName =
        String(profile.legalName || "").trim() || "ABC Corporation Ltd.";
      var secondaryName =
        profile.dbaEnabled && String(profile.dbaName || "").trim()
          ? String(profile.dbaName || "").trim()
          : "";
      var personName =
        profile.contact && profile.contact.name
          ? String(profile.contact.name || "").trim()
          : "Johnny Anderson";
      var personEmail =
        profile.contact && profile.contact.email
          ? String(profile.contact.email || "").trim()
          : String(profile.businessEmail || "").trim() || "j.anderson@mail.com";
      // User Management's signed-in user (sx_um_v1) wins over the company profile.
      var me = umCurrentUser();
      if (me) {
        personName = me.name || personName;
        personEmail = me.email || personEmail;
      }
      // A business opened from SMART Enroll (app-plans.js "app-enroll-business") greets
      // the person who signed in there.
      var activeBiz = window.AppPlans ? window.AppPlans.getActiveBusiness() : null;
      if (activeBiz && activeBiz.contact && activeBiz.contact.name) {
        personName = activeBiz.contact.name;
        personEmail = activeBiz.contact.email || personEmail;
      }
      // STP walkthrough instance: the demo case's supplier and contact.
      var demoCase =
        window.SXDemoCase && window.SXDemoCase.isPortalInstance()
          ? window.SXDemoCase.get()
          : null;
      if (demoCase && demoCase.supplier) {
        var demoContact = [
          demoCase.supplier.contactFirst,
          demoCase.supplier.contactLast,
        ]
          .filter(Boolean)
          .join(" ")
          .trim();
        organizationName = demoCase.supplier.name || organizationName;
        secondaryName = "";
        personName = demoContact || personName;
        personEmail = demoCase.supplier.email || personEmail;
      }
      var initials = buildInitials(personName);
      this._lastProfile = profile;
      this.applyAvatar(demoCase ? null : me, initials);

      // The switcher label names the active business/view; the company
      // profile only supplies it when no plan model is present.
      var switcherLabel = window.AppPlans
        ? activeBusinessName()
        : organizationName;
      this.querySelectorAll("[data-topbar-org-name]").forEach(function (node) {
        node.textContent = switcherLabel;
      });
      this.querySelectorAll("[data-topbar-org-primary]").forEach(
        function (node) {
          node.textContent = organizationName;
        },
      );
      // Prod SMART Exchange greets by first name only (STP instance).
      var greetingName =
        demoCase && demoCase.supplier
          ? demoCase.supplier.contactFirst || personName.split(" ")[0]
          : personName;
      this.querySelectorAll("[data-topbar-profile-name]").forEach(
        function (node) {
          node.textContent = personName;
        },
      );
      this.querySelectorAll("[data-topbar-greeting-name]").forEach(
        function (node) {
          node.textContent = greetingName;
        },
      );
      // The greeting truncates on phones: keep the full text as its tooltip.
      this.querySelectorAll("[data-topbar-greeting]").forEach(function (node) {
        node.title = "Hello, " + greetingName;
      });
      // Time zone chip: hidden for now (STP feedback, 2026-11-20). To bring it
      // back on the STP instance, toggle "sm:inline-flex" with !!demoCase.
      this.querySelectorAll("[data-topbar-timezone]").forEach(function (node) {
        node.classList.remove("sm:inline-flex");
      });
      this.querySelectorAll("[data-topbar-profile-email]").forEach(
        function (node) {
          node.textContent = personEmail;
        },
      );
      this.querySelectorAll("[data-topbar-avatar-initials]").forEach(
        function (node) {
          node.textContent = initials;
        },
      );

      var secondaryWrap = this.querySelector(
        "[data-topbar-org-secondary-wrap]",
      );
      var secondaryText = this.querySelector("[data-topbar-org-secondary]");
      if (secondaryWrap && secondaryText) {
        if (secondaryName && secondaryName !== organizationName) {
          secondaryText.textContent = secondaryName;
          secondaryWrap.classList.remove("hidden");
        } else {
          secondaryWrap.classList.add("hidden");
        }
      }
    }

    /** The avatar button: the UM user's photo, their initials, or the default picture. */
    applyAvatar(me, initials) {
      var img = this.querySelector("[data-topbar-avatar-img]");
      if (!img) return;
      if (!img.hasAttribute("data-default-src"))
        img.setAttribute("data-default-src", img.getAttribute("src"));
      var button = img.parentElement;
      var fallback = button.querySelector("[data-topbar-avatar-fallback]");
      if (me && !me.photo) {
        img.hidden = true;
        if (!fallback) {
          fallback = document.createElement("span");
          fallback.setAttribute("data-topbar-avatar-fallback", "");
          fallback.setAttribute("aria-hidden", "true");
          button.appendChild(fallback);
        }
        fallback.className =
          "flex size-10 items-center justify-center rounded-full border-2 border-white text-base text-white dark:border-gray-800 " +
          umAvatarTone(me.id);
        fallback.textContent = initials;
        return;
      }
      if (fallback) fallback.remove();
      img.hidden = false;
      var src = me && me.photo ? umPhotoSrc(me.photo) : img.getAttribute("data-default-src");
      if (img.getAttribute("src") !== src) img.setAttribute("src", src);
    }

    /** Re-apply when User Management changes (this tab: sx-um-change; other tabs: storage). */
    bindUmUpdates() {
      if (this._umUpdatesBound) return;
      this._umUpdatesBound = true;
      var self = this;
      this._umUpdateHandler = function (event) {
        if (event.type === "storage" && event.key !== UM_STORAGE_KEY && event.key !== null) return;
        if (self._lastProfile) self.applyProfileData(self._lastProfile);
      };
      window.addEventListener("storage", this._umUpdateHandler);
      document.addEventListener("sx-um-change", this._umUpdateHandler);
    }

    bindStp() {
      var host = document.getElementById("stp-alert-host");
      var blueAlertEl =
        host && host.querySelector("[data-global-stp-alert-blue]");
      var yellowAlertEl =
        host && host.querySelector("[data-global-stp-alert-yellow]");
      var optInButtons = host
        ? host.querySelectorAll('[data-stp-opt-in-trigger="topbar"]')
        : [];
      var verifyButtons = host
        ? host.querySelectorAll('[data-stp-verify-trigger="topbar"]')
        : [];
      var learnMoreButtons = host
        ? host.querySelectorAll("[data-stp-learn-more-trigger]")
        : [];
      var eligibilityAlertEl =
        host && host.querySelector("[data-global-stp-alert-eligibility]");
      var agreementAlertEl =
        host && host.querySelector("[data-global-stp-alert-agreement]");
      var agreementTextEl =
        host && host.querySelector("[data-global-stp-agreement-text]");
      var agreementReviewButtons = host
        ? host.querySelectorAll('[data-stp-agreement-review-trigger="topbar"]')
        : [];
      if (!blueAlertEl && !yellowAlertEl) return;

      agreementReviewButtons.forEach(function (button) {
        button.addEventListener("click", function (event) {
          event.preventDefault();
          // Figma 36684:121796: Review shows the set-up steps (pending
          // signature, Resend / Send to another person), not the sign dialog.
          if (
            window.STPState &&
            typeof window.STPState.openSetupStepsModal === "function"
          ) {
            window.STPState.openSetupStepsModal();
          }
        });
      });

      optInButtons.forEach(function (button) {
        button.addEventListener("click", function (event) {
          event.preventDefault();
          if (
            window.STPState &&
            typeof window.STPState.openOptInModal === "function"
          ) {
            window.STPState.openOptInModal();
          }
        });
      });

      verifyButtons.forEach(function (button) {
        button.addEventListener("click", function (event) {
          event.preventDefault();
          if (
            window.STPState &&
            typeof window.STPState.openVerifyModal === "function"
          ) {
            window.STPState.openVerifyModal();
          }
        });
      });

      learnMoreButtons.forEach(function (button) {
        button.addEventListener("click", function (event) {
          event.preventDefault();
          if (
            window.STPState &&
            typeof window.STPState.openSetupStepsModal === "function"
          ) {
            window.STPState.openSetupStepsModal();
          }
        });
      });

      var self = this;
      var sync = function (status, state) {
        var stpStep = state && state.stpStep ? state.stpStep : "";
        var showYellow =
          status === "in_progress" && stpStep === "bank_verification_required";
        var showAgreement =
          status === "in_progress" && stpStep === "agreement_signature_pending";
        // Agreement signed, waiting for the first virtual card payment.
        var showEligibility =
          status === "in_progress" &&
          stpStep === "terminal_completed_tid_mid_received";
        var showBlue = status === "disabled";
        if (blueAlertEl) blueAlertEl.classList.toggle("hidden", !showBlue);
        if (eligibilityAlertEl)
          eligibilityAlertEl.classList.toggle("hidden", !showEligibility);
        if (yellowAlertEl)
          yellowAlertEl.classList.toggle("hidden", !showYellow);
        if (agreementAlertEl)
          agreementAlertEl.classList.toggle("hidden", !showAgreement);
        if (agreementTextEl && showAgreement) {
          agreementTextEl.textContent =
            window.STPState &&
            typeof window.STPState.getAgreementSentText === "function"
              ? window.STPState.getAgreementSentText()
              : "";
        }
        self._updateAlertSpacing();
      };

      if (window.STPState && typeof window.STPState.subscribe === "function") {
        this._stpUnsubscribe = window.STPState.subscribe(sync);
      } else {
        sync("disabled", null);
      }
    }

    refresh(pagePath) {
      var nextPagePath = pagePath || pagePathFromContext.call(this);
      var nextTitle =
        this.getAttribute("data-title") || pageTitleFromPath(nextPagePath);
      this.setAttribute("data-page", nextPagePath);

      if (isConsumerPortalPage(nextPagePath)) {
        var consumerSubheader = this.querySelector(
          "[data-topbar-consumer-subheader]",
        );
        if (consumerSubheader)
          consumerSubheader.innerHTML =
            buildConsumerTopbarSubheader(nextPagePath);
      } else {
        var breadcrumb = this.querySelector("#dynamic-breadcrumbs");
        if (breadcrumb) {
          breadcrumb.setAttribute("data-page", nextPagePath);
          breadcrumb.innerHTML = buildBreadcrumbHtml(nextPagePath);
        }
      }

      this.querySelectorAll(
        "[data-topbar-mobile-title], [data-topbar-page-title]",
      ).forEach(function (node) {
        node.textContent = nextTitle;
      });
    }

    render(title, pagePath) {
      if (isConsumerPortalPage(pagePath)) return this.renderConsumer(pagePath);

      return (
        "" +
        '<div class="flex flex-col gap-4 bg-white px-6 pb-4 pt-6 dark:bg-gray-900 border-b border-gray-200 dark:border-white/10">' +
        '  <div class="flex items-center gap-8">' +
        '    <div class="flex min-w-0 flex-1 items-center gap-3">' +
        '      <button type="button" command="show-modal" commandfor="sidebar" class="-m-2.5 shrink-0 rounded-lg p-2.5 text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 lg:hidden dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-white cursor-pointer">' +
        '        <span class="sr-only">Open sidebar</span>' +
        '        <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path d="M2 5.75A.75.75 0 0 1 2.75 5h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 5.75Zm0 4.25a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 10Zm0 4.25a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 14.25Z" /></svg>' +
        "      </button>" +
        "      <p data-topbar-greeting title=\"Hello, Johnny Anderson\" class=\"min-w-0 truncate font-['Inter'] text-2xl font-bold leading-8 text-gray-900 dark:text-white\">Hello, <span data-topbar-greeting-name>Johnny Anderson</span></p>" +
        "    </div>" +
        '    <div class="flex shrink-0 items-center gap-6">' +
        '      <span data-topbar-timezone class="hidden items-center gap-1.5 rounded-md bg-gray-50 px-2 py-1 text-xs font-medium whitespace-nowrap text-gray-600 inset-ring inset-ring-gray-500/10 dark:bg-gray-400/10 dark:text-gray-400 dark:inset-ring-gray-400/20">' +
        '        <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" d="M1 8a7 7 0 1 1 14 0A7 7 0 0 1 1 8Zm7.75-4.25a.75.75 0 0 0-1.5 0V8c0 .414.336.75.75.75h3.25a.75.75 0 0 0 0-1.5h-2.5v-3.5Z" clip-rule="evenodd" /></svg>' +
        '        Eastern Time (EST)' +
        "      </span>" +
        '      <button type="button" data-topbar-notification-trigger data-consumer-notification-trigger aria-haspopup="dialog" aria-label="Notifications, 6 unread" class="group relative flex size-9 shrink-0 items-center justify-center rounded-full p-1.5 text-gray-500 transition-colors hover:bg-gray-200 hover:text-gray-600 active:bg-gray-200 dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 dark:active:bg-white/10 cursor-pointer">' +
        '        <span aria-hidden="true" class="absolute top-[-2px] left-[18px] z-[2] flex h-4 min-w-4 items-center justify-center rounded-full border border-red-200 bg-red-500 px-1 text-center text-xs font-medium leading-4 text-white">6</span>' +
        '        <img src="' +
        topbarAsset("bell.svg") +
        '" alt="" class="transition-[filter] group-hover:brightness-[.7] dark:group-hover:brightness-125" />' +
        "      </button>" +
        '      <el-dropdown class="relative hidden sm:block">' +
        '        <button type="button" aria-label="Select business" class="flex h-10 w-[238px] min-w-0 items-center justify-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-2 text-left shadow-sm transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:shadow-[0px_1px_2px_rgba(0,0,0,0.05),0px_0px_0px_2px_#fff,0px_0px_0px_4px_#2563eb] aria-expanded:shadow-[0px_1px_2px_rgba(0,0,0,0.05),0px_0px_0px_2px_#fff,0px_0px_0px_4px_#2563eb] cursor-pointer dark:border-white/20 dark:bg-white/5 dark:hover:bg-white/10 dark:focus-visible:shadow-[0px_0px_0px_2px_#111827,0px_0px_0px_4px_#3b82f6] dark:aria-expanded:shadow-[0px_0px_0px_2px_#111827,0px_0px_0px_4px_#3b82f6]">' +
        topbarIcon("briefcase.svg", 20, 20) +
        "          <span data-topbar-org-name class=\"min-w-0 flex-1 truncate text-base font-semibold leading-6 text-gray-800 dark:text-gray-100\">" +
        activeBusinessName() +
        "</span>" +
        topbarIcon("selector.svg", 20, 20) +
        "        </button>" +
        '        <el-menu data-topbar-business-menu="supplier" anchor="bottom end" popover class="' + consumerBusinessMenuClass() + '">' +
        supplierBusinessMenuHtml() +
        "        </el-menu>" +
        "      </el-dropdown>" +
        '      <el-dropdown class="relative">' +
        '        <button type="button" aria-label="Open user menu" class="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full shadow-[0px_1px_2px_rgba(0,0,0,0.05)] transition-shadow hover:ring-2 hover:ring-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 aria-expanded:shadow-[0px_1px_2px_rgba(0,0,0,0.05),0px_0px_0px_2px_#fff,0px_0px_0px_4px_#2563eb] aria-expanded:hover:ring-0 dark:hover:ring-white/20 dark:aria-expanded:shadow-[0px_0px_0px_2px_#111827,0px_0px_0px_4px_#3b82f6]">' +
        '          <img src="' +
        topbarAsset("avatar.png") +
        '" data-topbar-avatar-img width="40" height="40" alt="" class="size-10 rounded-full border-2 border-white object-cover dark:border-gray-800">' +
        "        </button>" +
        '        <el-menu anchor="bottom end" popover class="' + consumerUserMenuClass() + '">' +
        accountMenuHtml() +
        "        </el-menu>" +
        "      </el-dropdown>" +
        "    </div>" +
        "  </div>" +
        '  <div id="stp-alert-host" class="hidden"></div>' +
        '  <div class="h-px w-full bg-gray-200 dark:bg-white/10"></div>' +
        '  <div class="hidden items-center gap-6 sm:flex">' +
        "    <p data-topbar-page-title class=\"shrink-0 whitespace-nowrap font-['Inter'] text-xl font-semibold leading-8 text-gray-900 dark:text-white\">" +
        title +
        "</p>" +
        '    <div aria-hidden="true" class="h-5 w-px shrink-0 bg-gray-300 dark:bg-white/10"></div>' +
        '    <nav id="dynamic-breadcrumbs" aria-label="Breadcrumb" data-page="' +
        pagePath +
        '">' +
        buildBreadcrumbHtml(pagePath) +
        "</nav>" +
        "  </div>" +
        "</div>"
      );
    }

    renderConsumer(pagePath) {
      var assetBase = "../../../src/assets/figma/top-nav/";
      return (
        "" +
        '<div class="bg-white text-gray-900 shadow-[0px_1px_1.5px_rgba(0,0,0,0.1),0px_1px_1px_rgba(0,0,0,0.06)] dark:bg-gray-900 dark:text-white">' +
        '  <div class="flex items-center justify-between gap-8 px-6 pt-6 pb-4">' +
        '    <p class="min-w-0 flex-1 text-2xl font-bold leading-8 text-gray-900 dark:text-white">Hello, <span data-topbar-greeting-name>Johnny Anderson</span></p>' +
        '    <div class="flex shrink-0 items-center gap-6">' +
        '      <button type="button" data-topbar-notification-trigger data-consumer-notification-trigger aria-haspopup="dialog" aria-label="Notifications, 6 unread" class="group relative flex size-9 shrink-0 items-center justify-center rounded-full p-1.5 text-gray-500 transition-colors hover:bg-gray-200 hover:text-gray-600 active:bg-gray-200 dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 dark:active:bg-white/10 cursor-pointer">' +
        '        <span aria-hidden="true" class="absolute top-[-2px] left-[18px] z-[2] flex h-4 min-w-4 items-center justify-center rounded-full border border-red-200 bg-red-500 px-1 text-center text-xs font-medium leading-4 text-white">6</span>' +
        '        <img src="' +
        assetBase +
        'bell.svg" alt="" class="transition-[filter] group-hover:brightness-[.7] dark:group-hover:brightness-125" />' +
        "      </button>" +
        '      <el-dropdown class="relative hidden sm:block">' +
        '        <button type="button" aria-label="Select business" class="flex h-10 w-[238px] min-w-0 items-center justify-center gap-1.5 rounded-md border border-gray-300 bg-white px-3 py-2 text-left shadow-sm transition-colors hover:bg-gray-50 focus-visible:outline-none focus-visible:shadow-[0px_1px_2px_rgba(0,0,0,0.05),0px_0px_0px_2px_#fff,0px_0px_0px_4px_#2563eb] aria-expanded:shadow-[0px_1px_2px_rgba(0,0,0,0.05),0px_0px_0px_2px_#fff,0px_0px_0px_4px_#2563eb] cursor-pointer dark:border-white/20 dark:bg-white/5 dark:hover:bg-white/10 dark:focus-visible:shadow-[0px_0px_0px_2px_#111827,0px_0px_0px_4px_#3b82f6] dark:aria-expanded:shadow-[0px_0px_0px_2px_#111827,0px_0px_0px_4px_#3b82f6]">' +
        '          <span class="flex size-5 shrink-0 items-center justify-center"><img src="' +
        assetBase +
        'business.svg" alt="" /></span>' +
        '          <span data-topbar-org-name class="min-w-0 flex-1 truncate text-base font-semibold leading-6 text-gray-800 dark:text-gray-100">' +
        activeBusinessName() +
        "</span>" +
        '          <span class="flex size-5 shrink-0 items-center justify-center"><img src="' +
        assetBase +
        'selector.svg" alt="" /></span>' +
        "        </button>" +
        '        <el-menu data-topbar-business-menu anchor="bottom end" popover class="' + consumerBusinessMenuClass() + '">' +
        consumerBusinessMenuHtml() +
        "</el-menu>" +
        "      </el-dropdown>" +
        '      <el-dropdown class="relative">' +
        '        <button type="button" aria-label="Open user menu" class="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full shadow-[0px_1px_2px_rgba(0,0,0,0.05)] transition-shadow hover:ring-2 hover:ring-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 aria-expanded:shadow-[0px_1px_2px_rgba(0,0,0,0.05),0px_0px_0px_2px_#fff,0px_0px_0px_4px_#2563eb] aria-expanded:hover:ring-0 dark:hover:ring-white/20 dark:aria-expanded:shadow-[0px_0px_0px_2px_#111827,0px_0px_0px_4px_#3b82f6]">' +
        '          <img src="' +
        assetBase +
        'avatar-cody-fisher.jpg" alt="" class="size-10 rounded-full border-2 border-white object-cover dark:border-gray-800" />' +
        "        </button>" +
        '        <el-menu anchor="bottom end" popover class="' + consumerUserMenuClass() + '">' +
        consumerAccountMenuHtml(true) +
        "</el-menu>" +
        "      </el-dropdown>" +
        "    </div>" +
        "  </div>" +
        "  <div data-topbar-consumer-subheader>" +
        buildConsumerTopbarSubheader(pagePath) +
        "</div>" +
        "</div>"
      );
    }
  }

  if (!customElements.get("app-topbar")) {
    customElements.define("app-topbar", AppTopbar);
  }
})();
