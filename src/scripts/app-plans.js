/**
 * app-plans.js
 * Single source of truth for businesses, plans and what each plan can see.
 *
 * A BUSINESS is the tenant. A business is on a PLAN. A plan is a named set of
 * CAPABILITIES. Every module declares which capability it needs, so nav,
 * routing and page access all derive from one place — adding or gating a
 * module never means editing navigation in two files.
 *
 * Module state resolves to one of three values:
 *   'enabled'  normal
 *   'locked'   visible, carries an Upgrade badge, routes to its upgrade page
 *   'hidden'   absent, and unreachable by direct URL
 */
window.AppPlans = (function () {
  "use strict";

  /**
   * Canonical module registry. `nav` describes the module's contribution to the
   * sidebar; `byPlan` lets a module present differently under a given plan
   * without the shell special-casing it.
   */
  var MODULES = [
    {
      id: "insights",
      capability: "insights",
      order: 10,
      nav: { type: "link", label: "Intelligence", href: "insights.html", icon: "insights" },
    },

    {
      id: "ap-ar",
      capability: "ap-ar",
      order: 20,
      upgradeHref: "ap-ar-payments.html",
      nav: {
        type: "link",
        label: "AP/AR Payments",
        href: "ap-ar-payments.html",
        icon: "invoices",
      },
    },

    {
      id: "bills",
      capability: "payables",
      order: 30,
      dividerBefore: true,
      nav: {
        type: "link",
        label: "Bills/Payables",
        href: "bills-and-payables.html",
        icon: "bills",
      },
    },
    {
      id: "vendors",
      capability: "payables",
      order: 31,
      nav: {
        type: "link",
        label: "Vendors",
        href: "vendors.html",
        icon: "vendors",
      },
    },
    {
      // Proposal (TCDM-5307 review, 2026-12-21): connected bank accounts and balances.
      id: "account-balances",
      capability: "payables",
      order: 31.5,
      nav: {
        type: "link",
        label: "Account Balances",
        href: "account-balances.html",
        icon: "account-balances",
      },
    },
    {
      id: "card-manager",
      capability: "payables",
      order: 32,
      nav: {
        type: "link",
        label: "Cards Manager",
        href: "card-manager.html",
        icon: "card-manager",
      },
    },

    {
      id: "invoices",
      capability: "receivables",
      order: 40,
      dividerBefore: true,
      nav: {
        type: "link",
        label: "Invoices/Receivables",
        href: "#",
        icon: "invoices",
      },
    },
    {
      id: "customers",
      capability: "receivables",
      order: 41,
      nav: { type: "link", label: "Customers", href: "#", icon: "customers" },
    },

    // SMART Exchange menu (US and UK / Canada portals), as in Figma R3 SMART Exchange (44570:111362) and the
    // SMART System "Sidebar Navigation/SMART Exchange": Intelligence, AP/AR Payments (Upgrade), SMART Exchange,
    // Payment Preferences, My Company Profile, Settings, then Help from Transcard. No dividers.
    {
      id: "supplier-portal",
      capability: "supplier-portal",
      order: 50,
      dividerBefore: true,
      nav: {
        type: "smart-exchange",
        label: "SMART Exchange",
        href: "supplier-portal.html",
        icon: "smart-exchange",
      },
      byPlan: {
        "supplier-portal": { dividerBefore: false, nav: { type: "link" } },
        "sx-instance": { dividerBefore: false, nav: { type: "link" } },
        "sx-uk": { dividerBefore: false, nav: { type: "link" } },
      },
    },

    {
      id: "payment-preferences",
      capability: "supplier-portal",
      order: 51,
      parent: "supplier-portal",
      nav: {
        label: "Payment Preferences",
        href: "payment-preferences.html",
        icon: "payment-preferences",
      },
      byPlan: {
        "supplier-portal": { parent: null, nav: { type: "link" } },
        // Prod SX menu: Payment Preferences is a top-level link after SMART Exchange.
        "sx-instance": { parent: null, nav: { type: "link" } },
        "sx-uk": { parent: null, nav: { type: "link" } },
      },
    },

    {
      id: "my-company-profile",
      capability: "core",
      order: 60,
      dividerBefore: true,
      nav: {
        type: "link-arrow",
        label: "My Company Profile",
        href: "my-company-profile.html",
        icon: "my-company-profile",
      },
      byPlan: {
        "supplier-portal": { order: 52, dividerBefore: false, nav: { type: "link" } },
        "sx-instance": { order: 52, dividerBefore: false, nav: { type: "link" } },
        "sx-uk": { order: 52, dividerBefore: false, nav: { type: "link" } },
      },
    },

    {
      id: "settings",
      capability: "core",
      order: 61,
      nav: {
        type: "expandable",
        label: "Settings",
        icon: "settings",
        children: [
          {
            id: "business-details",
            label: "Business Details",
            href: "business-details.html",
          },
          {
            id: "user-management",
            label: "User Management",
            href: "user-management.html",
          },
        ],
      },
      // The SX instance (prod SMART Exchange menu, 2026-11-18): Settings is
      // open and holds only User Management.
      byPlan: {
        "sx-instance": {
          dividerBefore: false,
          nav: {
            expanded: true,
            children: [
              {
                id: "user-management",
                label: "User Management",
                href: "user-management.html",
              },
            ],
          },
        },
        // TODO(confirm): Settings' children are not drawn open in R3; US keeps Business Details + User Management.
        "supplier-portal": { dividerBefore: false },
        "sx-uk": {
          dividerBefore: false,
          nav: {
            children: [
              {
                id: "user-management",
                label: "User Management",
                href: "user-management.html",
              },
            ],
          },
        },
      },
    },

    // Consumer Portal: a person or business holding the Smart Disburse tokens
    // they've been sent. Its own product, so its own modules and capability.
    {
      id: "cp-insights",
      capability: "consumer",
      order: 80,
      nav: { type: "link", label: "Intelligence", href: "#", icon: "insights" },
    },
    {
      id: "payments-received",
      capability: "consumer",
      order: 81,
      nav: {
        type: "link",
        label: "Payments Received",
        href: "consumer-payments-received.html",
        icon: "payments-received",
      },
    },
    {
      id: "my-cards",
      capability: "consumer",
      order: 82,
      nav: {
        type: "link",
        label: "My Cards",
        href: "consumer-my-cards.html",
        icon: "card-manager",
      },
    },
    {
      id: "cp-payment-preferences",
      capability: "consumer",
      order: 83,
      nav: {
        type: "link",
        label: "Payment Preferences",
        href: "consumer-payment-preferences.html",
        icon: "payment-preferences",
      },
    },
    {
      id: "my-profile",
      capability: "consumer",
      order: 84,
      nav: {
        type: "link",
        label: "My Profile",
        href: "consumer-my-profile.html",
        icon: "my-profile",
      },
    },

    {
      id: "transcard-only",
      capability: "transcard-admin",
      order: 70,
      dividerBefore: true,
      nav: {
        type: "expandable",
        label: "Transcard Only",
        icon: "transcard-only",
        children: [
          { id: "businesses", label: "Businesses", href: "#" },
          {
            id: "se-recipients",
            label: "SMART Exchange Recipients",
            href: "#",
          },
          { id: "tenants", label: "Tenants", href: "#" },
          { id: "connections", label: "Connections", href: "#" },
          { id: "connectors", label: "Connectors", href: "#" },
          { id: "integrations", label: "Integrations", href: "#" },
          { id: "message-templates", label: "Message Templates", href: "#" },
          {
            id: "statement-templates",
            label: "Statement Templates",
            href: "#",
          },
          { id: "reports", label: "Reports", href: "#" },
          {
            id: "payment-program-config",
            label: "Payment Program Configuration",
            href: "payment-program-configuration.html",
          },
        ],
      },
    },
  ];

  var PLANS = {
    "supplier-portal": {
      label: "SMART Exchange",
      home: "supplier-portal.html",
      capabilities: ["core", "insights", "supplier-portal"],
      // Offered but not owned: shown with an Upgrade badge.
      locked: ["ap-ar"],
      // What "Start free trial" grants. Never transcard-admin — a supplier who
      // upgrades gains AP/AR, it does not become an internal Transcard user.
      upgradeGrants: ["ap-ar", "payables", "receivables"],
      hideAccountInfo: true, // R3 SMART Exchange: no Account Information block
    },
    // STP walkthrough case instance (supplier-portal.html?case=<id>): the SX
    // supplier menu as it is in prod (product feedback 2026-11-18) — Intelligence,
    // SMART Exchange, Payment Preferences, My Company Profile, Settings › User
    // Management, then Help from Transcard. No AP/AR upgrade, no Account
    // Information block.
    "sx-instance": {
      label: "SMART Exchange",
      home: "supplier-portal.html",
      capabilities: ["core", "insights", "supplier-portal"],
      locked: [],
      upgradeGrants: [],
      hideAccountInfo: true,
    },
    // UK SMART Exchange portal (dashboard/ pages with ?region=uk, TCDM-5296; Figma SX Token – Regions, SH/Side Menu):
    // Intelligence, AP/AR Payments (Upgrade), SMART Exchange, Payment Preferences, My Company Profile,
    // Settings › User Management, Help from Transcard (R3 SMART Exchange). No Account Information.
    "sx-uk": {
      label: "SMART Exchange",
      home: "supplier-portal.html",
      capabilities: ["core", "insights", "supplier-portal"],
      locked: ["ap-ar"],
      upgradeGrants: ["ap-ar"],
      hideAccountInfo: true, // R3: Help from Transcard, no Account Information block
    },
    "bills-payables": {
      label: "Bills & Payables",
      home: "bills-and-payables.html",
      capabilities: ["core", "insights", "payables"],
      locked: ["ap-ar"],
      upgradeGrants: ["ap-ar", "receivables"],
    },
    // Transcard sees the platform as it always was: every module, and no
    // AP/AR upgrade — there is nothing for an internal view to upgrade to.
    "consumer-portal": {
      label: "Consumer Portal",
      capabilities: ["consumer"],
      locked: [],
      brand: "consumer-portal",
      // Card processing (STP) is a supplier concern; a consumer never sees it.
      hideStp: true,
      home: "consumer-payments-received.html",
      // The account/switcher menus point at this product's own pages.
      accountLinks: {
        profile: { href: "consumer-my-profile.html", label: "My Profile" },
        preferences: {
          href: "consumer-payment-preferences.html",
          label: "Payment Preferences",
        },
      },
    },
    // A business that signed in through SMART Enroll and picked SMART Hub (app-enroll-business
    // below): every customer module, no internal Transcard admin (Andrian, 2026-11-27).
    "enroll-business": {
      label: "Full Platform",
      home: "insights.html",
      capabilities: [
        "core",
        "insights",
        "ap-ar",
        "payables",
        "receivables",
        "supplier-portal",
      ],
      locked: [],
    },
    full: {
      label: "Full Platform",
      home: "supplier-portal.html",
      capabilities: [
        "core",
        "insights",
        "payables",
        "receivables",
        "supplier-portal",
        "transcard-admin",
      ],
      locked: [],
    },
  };

  /**
   * The switcher's entries. Each is a business seen through a view: a supplier
   * sees the portal, a buyer sees payables, and Transcard sees everything.
   * Transcard is the initial state so the full product is visible by default.
   */
  var BUSINESSES = [
    {
      id: "transcard",
      name: "Transcard",
      view: "All products",
      plan: "full",
    },
    {
      id: "abm-corp",
      name: "ABM Corp",
      view: "SMART Exchange",
      plan: "supplier-portal",
    },
    {
      id: "big-kahuna-burger",
      name: "Big Kahuna Burger Ltd",
      view: "SMART Hub",
      plan: "bills-payables",
    },
    {
      id: "johnny-anderson",
      name: "Johnny Anderson",
      view: "Consumer Portal",
      plan: "consumer-portal",
    },
  ];

  // STP walkthrough: on the case's portal instance (?case=<id>, sx-demo-case.js
  // loaded before this script) the demo case's supplier is the only business,
  // on its own SX plan. Without ?case= nothing changes.
  var DEMO_BUSINESS_ID = "sx-demo";
  // UK / Canada portal pages (portal pages with ?region=uk|ca, sx-portal-region.js) always wear the SMART Exchange menu.
  var IS_UK_PORTAL = !!(window.SXPortalRegion && window.SXPortalRegion.intl);
  var demoCase =
    window.SXDemoCase && window.SXDemoCase.isPortalInstance()
      ? window.SXDemoCase.get()
      : null;
  if (demoCase) {
    var demoBusiness = {
      id: DEMO_BUSINESS_ID,
      name: (demoCase.supplier && demoCase.supplier.name) || "Demo Supplier",
      view: "SMART Exchange",
      plan: IS_UK_PORTAL ? "sx-uk" : "sx-instance",
    };
    BUSINESSES.length = 0;
    BUSINESSES.push(demoBusiness);
    window.addEventListener("sx-demo-case:change", function (event) {
      var next = event.detail && event.detail.case;
      if (next && next.supplier && next.supplier.name)
        demoBusiness.name = next.supplier.name;
    });
  }

  if (IS_UK_PORTAL && !demoCase) {
    BUSINESSES.length = 0;
    BUSINESSES.push({
      id: "abm-corp-uk",
      name: "ABM Corp",
      view: "SMART Exchange",
      plan: "sx-uk",
    });
  }

  // SMART Enroll hand-off: "Go to SMART Hub" on Select Platform (smart-enroll/sign-in.js)
  // saves the approved business the user signed in with ({id, name}) in this tab and
  // makes it the active one, so Hub shows the same business (e.g. Northwind). It gets
  // every customer module (no Transcard Only) and opens on Intelligence (insights.html; Andrian, 2026-11-27). Without the key nothing changes.
  var ENROLL_KEY = "app-enroll-business";
  // Not on the UK / Canada portals: they show only their own business.
  if (!demoCase && !IS_UK_PORTAL) {
    try {
      var enrolled = JSON.parse(sessionStorage.getItem(ENROLL_KEY) || "null");
      if (enrolled && enrolled.id && enrolled.name) {
        BUSINESSES.unshift({
          id: String(enrolled.id),
          name: String(enrolled.name),
          view: "SMART Enroll business", // TODO(confirm): label under the name in the switcher
          plan: "enroll-business",
          // Who signed in to SMART Enroll: the top bar greets them, not the demo user.
          contact: enrolled.contact || null,
        });
      }
    } catch (error) {}
  }

  // Persistence is deliberately behind this pair so it can become a URL
  // parameter, or the Worker, without touching a single caller.
  var SESSION_KEY = "app-active-business";
  var activeBusinessId = (function () {
    // The instance never touches the tab's saved view.
    if (demoCase) return DEMO_BUSINESS_ID;
    // Deep link (TCDM-5294): ?business=<id> (transcard, abm-corp, big-kahuna-burger, johnny-anderson) opens that
    // business and keeps it for the tab, like picking it in the switcher. An unknown id changes nothing.
    try {
      var asked = new URLSearchParams(window.location.search).get("business");
      for (var b = 0; asked && b < BUSINESSES.length; b += 1) {
        if (BUSINESSES[b].id === asked) {
          sessionStorage.setItem(SESSION_KEY, asked);
          return asked;
        }
      }
    } catch (error) {}
    try {
      var saved = sessionStorage.getItem(SESSION_KEY);
      for (var i = 0; i < BUSINESSES.length; i += 1)
        if (BUSINESSES[i].id === saved) return saved;
    } catch (error) {}
    return BUSINESSES[0].id;
  })();
  var listeners = [];

  function rememberActive() {
    if (demoCase) return;
    try {
      sessionStorage.setItem(SESSION_KEY, activeBusinessId);
    } catch (error) {}
  }

  function getBusinesses() {
    return BUSINESSES.slice();
  }

  function getActiveBusiness() {
    for (var i = 0; i < BUSINESSES.length; i += 1) {
      if (BUSINESSES[i].id === activeBusinessId) return BUSINESSES[i];
    }
    return BUSINESSES[0];
  }

  function setActiveBusiness(id) {
    if (!id || id === activeBusinessId) return getActiveBusiness();
    for (var i = 0; i < BUSINESSES.length; i += 1) {
      if (BUSINESSES[i].id === id) {
        activeBusinessId = id;
        rememberActive();
        var business = BUSINESSES[i];
        listeners.forEach(function (fn) {
          try {
            fn(business);
          } catch (e) {}
        });
        return business;
      }
    }
    return getActiveBusiness();
  }

  function onChange(fn) {
    if (typeof fn === "function") listeners.push(fn);
  }

  /** Grant the active business everything its plan's upgrade offers. */
  function upgradeActiveBusiness() {
    var business = getActiveBusiness();
    var grants = (PLANS[business.plan] || {}).upgradeGrants || [];
    business.grantedCapabilities = (business.grantedCapabilities || []).concat(
      grants,
    );
    listeners.forEach(function (fn) {
      try {
        fn(business);
      } catch (e) {}
    });
    return business;
  }

  function getPlan(business) {
    var target = business || getActiveBusiness();
    var plan = PLANS[target.plan] || PLANS.full;
    if (!target.grantedCapabilities || !target.grantedCapabilities.length)
      return plan;
    // A business that has upgraded carries extra capabilities on top of its plan.
    return Object.assign({}, plan, {
      capabilities: plan.capabilities.concat(target.grantedCapabilities),
      locked: (plan.locked || []).filter(function (id) {
        return id !== "ap-ar";
      }),
    });
  }

  /** 'enabled' | 'locked' | 'hidden' for a module under the active plan. */
  function moduleState(moduleId, business) {
    var plan = getPlan(business);
    var module = null;
    for (var i = 0; i < MODULES.length; i += 1)
      if (MODULES[i].id === moduleId) module = MODULES[i];
    if (!module) return "hidden";
    if (plan.capabilities.indexOf(module.capability) !== -1) return "enabled";
    if ((plan.locked || []).indexOf(moduleId) !== -1) return "locked";
    return "hidden";
  }

  /** Deep-ish merge of a module's plan override onto its base definition. */
  function resolveModule(module, planId) {
    var override = (module.byPlan || {})[planId];
    if (!override) return module;
    var merged = Object.assign({}, module, override);
    merged.nav = Object.assign({}, module.nav, override.nav || {});
    if (Object.prototype.hasOwnProperty.call(override, "parent"))
      merged.parent = override.parent;
    return merged;
  }

  /**
   * The modules visible under the active plan, resolved and ordered, each
   * tagged with its state. Hidden modules are omitted entirely.
   */
  function visibleModules(business) {
    var target = business || getActiveBusiness();
    var planId = target.plan;
    return MODULES.map(function (m) {
      return resolveModule(m, planId);
    })
      .map(function (m) {
        m = Object.assign({}, m);
        m.state = moduleState(m.id, target);
        return m;
      })
      .filter(function (m) {
        return m.state !== "hidden";
      })
      .sort(function (a, b) {
        return a.order - b.order;
      });
  }

  /** Which module owns a page, for active-state and access checks. */
  function moduleForPage(file) {
    var name = String(file || "")
      .split("/")
      .pop()
      .split("?")[0];
    var owners = {
      "supplier-portal.html": "supplier-portal",
      "payment-preferences.html": "payment-preferences",
      "bills-and-payables.html": "bills",
      "payables-pay.html": "bills",
      "vendors.html": "vendors",
      "vendor-profile.html": "vendors",
      "card-manager.html": "card-manager",
      "account-balances.html": "account-balances",
      "my-company-profile.html": "my-company-profile",
      "user-management.html": "settings",
      "user-profile.html": "settings",
      "business-details.html": "settings",
      "ap-ar-payments.html": "ap-ar",
      "payment-program-configuration.html": "transcard-only",
      "consumer-payments-received.html": "payments-received",
      "consumer-my-cards.html": "my-cards",
      "consumer-payment-preferences.html": "cp-payment-preferences",
      "consumer-my-profile.html": "my-profile",
    };
    return owners[name] || null;
  }

  function currentPageFile() {
    return (window.location.pathname || "").split("/").pop() || "";
  }

  /** Where this business lands: its plan's home page. */
  function homeFor(business) {
    return getPlan(business).home || "supplier-portal.html";
  }

  /**
   * After a switch: if the page on screen belongs to a module the new view
   * can't see, the page it should go to instead. Null when it can stay.
   */
  var DEFAULT_ACCOUNT_LINKS = {
    profile: { href: "my-company-profile.html", label: "My Company Profile" },
    preferences: {
      href: "payment-preferences.html",
      label: "Payment Preferences",
    },
  };

  /** Profile + preferences links for the account menus, per product. */
  function accountLinks(business) {
    return getPlan(business).accountLinks || DEFAULT_ACCOUNT_LINKS;
  }

  // The same screen in the other product: switching view while on Payment
  // Preferences lands on the new product's Payment Preferences, not its home.
  var COUNTERPARTS = {
    "payment-preferences.html": "consumer-payment-preferences.html",
    "consumer-payment-preferences.html": "payment-preferences.html",
    "my-company-profile.html": "consumer-my-profile.html",
    "consumer-my-profile.html": "my-company-profile.html",
  };

  function redirectForCurrentPage() {
    var file = currentPageFile();
    var owner = moduleForPage(file);
    if (!owner || moduleState(owner) !== "hidden") return null;
    var twin =
      COUNTERPARTS[
        String(file || "")
          .split("/")
          .pop()
          .split("?")[0]
      ];
    var twinOwner = twin && moduleForPage(twin);
    if (twinOwner && moduleState(twinOwner) !== "hidden")
      return twin + (window.location.search || "");
    return homeFor();
  }

  // A deep link to a page the default view can't see (a consumer page opened
  // directly, say) starts in the first view that owns it rather than
  // rendering one product's page inside another's shell.
  (function startInOwningView() {
    var owner = moduleForPage(currentPageFile());
    if (!owner || moduleState(owner) !== "hidden") return;
    for (var i = 0; i < BUSINESSES.length; i += 1) {
      if (moduleState(owner, BUSINESSES[i]) !== "hidden") {
        activeBusinessId = BUSINESSES[i].id;
        rememberActive();
        return;
      }
    }
  })();

  return {
    modules: MODULES,
    homeFor: homeFor,
    redirectForCurrentPage: redirectForCurrentPage,
    accountLinks: accountLinks,
    plans: PLANS,
    getBusinesses: getBusinesses,
    getActiveBusiness: getActiveBusiness,
    setActiveBusiness: setActiveBusiness,
    onChange: onChange,
    upgradeActiveBusiness: upgradeActiveBusiness,
    getPlan: getPlan,
    moduleState: moduleState,
    visibleModules: visibleModules,
    moduleForPage: moduleForPage,
  };
})();
