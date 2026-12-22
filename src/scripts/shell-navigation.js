(function () {
  var PAGE_CONFIGS = {
    "supplier-portal.html": {
      scripts: [
        "/src/scripts/card-network.js?v=20261203cvv",
        "/src/scripts/table-ui.js?v=20261113es3",
        "/src/scripts/table-skeleton.js",
        "/src/scripts/date-range-calendar.js?v=20261116m2",
        "/src/scripts/column-filter.js?v=20261120cf11",
        "/src/scripts/onboarding-modal.js?v=20261204sf",
        "/src/scripts/sx-ca-vcard.js?v=20261216fa",
        "/src/scripts/sx-paid-benefits.js?v=20261218pb35",
        "/src/scripts/exchanges-table.js?v=20261218pb28",
      ],
      init: "initSmartExchangePage",
    },
    "bills-and-payables.html": {
      scripts: [
        "/src/scripts/card-network.js?v=20261203cvv",
        "/src/scripts/date-range-calendar.js?v=20261116m2",
        "/src/scripts/column-filter.js?v=20261120cf11",
        "/src/scripts/sx-paid-benefits.js?v=20261218pb35",
        "/src/scripts/bills-payables-table.js?v=20261218pb5",
      ],
      init: "initBillsPayablesTable",
    },
    "payment-preferences.html": {
      scripts: ["/src/scripts/card-network.js?v=20261203cvv", "/src/scripts/payment-preferences-components.js?v=20261208ca"],
      reloadScripts: [
        "/src/scripts/payment-preferences-tabs.js",
        "/src/scripts/pages/payment-preferences-page.js?v=20261208ci",
      ],
      init: null,
    },
    "account-balances.html": {
      scripts: ["/src/scripts/column-filter.js?v=20261120cf11", "/src/scripts/account-balances.js?v=20261222tt3"],
      init: "initAccountBalancesPage",
    },
    "vendors.html": {
      scripts: ["/src/scripts/vendors-data.js", "/src/scripts/vendors-page.js?v=20261203tc"],
      init: "initVendorsPage",
    },
    "vendor-profile.html": {
      scripts: [
        "/src/scripts/card-network.js?v=20261203cvv",
        "/src/scripts/vendors-data.js",
        "/src/scripts/vendor-profile-page.js?v=20261208pc",
      ],
      init: "initVendorProfilePage",
    },
    "my-company-profile.html": {
      preScripts: [],
      scripts: [],
      reloadScripts: ["/src/scripts/pages/my-company-profile-page.js"],
      init: null,
    },
    "payables-pay.html": {
      preScripts: [],
      scripts: [],
      init: null,
    },
    "consumer-payments-received.html": {
      scripts: [
        "/src/scripts/card-network.js?v=20261203cvv",
        "/src/scripts/table-skeleton.js",
        "/src/scripts/date-range-calendar.js?v=20261116m2",
        "/src/scripts/column-filter.js?v=20261120cf11",
        "/src/scripts/onboarding-field.js?v=20261204sf",
        "/src/scripts/consumer-exchanges-table.js?v=20261218pb28",
      ],
      init: "initConsumerExchangesPage",
    },
    "consumer-my-cards.html": {
      scripts: [
        "/src/scripts/card-network.js?v=20261203cvv",
        "/src/scripts/payment-preferences-components.js?v=20261208ca",
        "/src/scripts/consumer-my-cards.js?v=20261208ca",
      ],
      init: "initConsumerMyCards",
    },
    "consumer-payment-preferences.html": {
      scripts: ["/src/scripts/card-network.js?v=20261203cvv", "/src/scripts/payment-preferences-components.js?v=20261208ca"],
      reloadScripts: [
        "/src/scripts/payment-preferences-tabs.js",
        "/src/scripts/pages/payment-preferences-page.js?v=20261208ci",
      ],
      init: null,
    },
    "consumer-my-profile.html": {
      scripts: ["/src/scripts/consumer-my-profile.js"],
      init: "initConsumerMyProfile",
    },
  };

  var activeNavigation = null;
  var loadedScripts = new Set();
  var currentPageFile = window.location.pathname.split("/").pop() || "";

  function normalizeScriptUrl(url) {
    try {
      var parsed = new URL(url, window.location.href);
      return parsed.origin + parsed.pathname;
    } catch (error) {
      return String(url || "");
    }
  }

  function registerCurrentScripts() {
    document.querySelectorAll("script[src]").forEach(function (script) {
      loadedScripts.add(normalizeScriptUrl(script.src));
    });
  }

  function getPageFile(url) {
    var pathname = (url && url.pathname) || window.location.pathname || "";
    return pathname.split("/").pop() || "";
  }

  function isSupportedPageFile(pageFile) {
    return Object.prototype.hasOwnProperty.call(PAGE_CONFIGS, pageFile);
  }

  function isDashboardPageUrl(url) {
    if (!url || url.origin !== window.location.origin) return false;
    return /\.html$/.test(url.pathname || "");
  }

  function shouldInterceptLink(link, event) {
    if (!link || event.defaultPrevented) return false;
    if (link.target && link.target !== "_self") return false;
    if (link.hasAttribute("download")) return false;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return false;

    var href = link.getAttribute("href");
    if (
      !href ||
      href === "#" ||
      href.startsWith("mailto:") ||
      href.startsWith("tel:")
    )
      return false;

    var url;
    try {
      url = new URL(link.href, window.location.href);
    } catch (error) {
      return false;
    }

    if (!isDashboardPageUrl(url)) return false;
    // Another folder (e.g. dashboard/ <-> sx-portal-ca/, which has its own <base>): full page load, so relative
    // links and the region keep working.
    var folder = function (p) { return (p || "").replace(/[^/]*$/, ""); };
    if (folder(url.pathname) !== folder(window.location.pathname)) return false;
    return isSupportedPageFile(getPageFile(url));
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var script = document.createElement("script");
      script.src = src;
      script.defer = true;
      script.onload = function () {
        loadedScripts.add(normalizeScriptUrl(src));
        resolve();
      };
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  function ensurePreScripts(pageFile) {
    var config = PAGE_CONFIGS[pageFile];
    if (!config || !config.preScripts || !config.preScripts.length)
      return Promise.resolve();
    var missing = config.preScripts.filter(function (src) {
      return !loadedScripts.has(normalizeScriptUrl(src));
    });
    if (!missing.length) return Promise.resolve();
    return missing.reduce(function (promise, src) {
      return promise.then(function () {
        return loadScript(src);
      });
    }, Promise.resolve());
  }

  function ensurePageScripts(pageFile) {
    var config = PAGE_CONFIGS[pageFile];
    if (!config) return Promise.resolve(false);

    var missing = config.scripts.filter(function (src) {
      return !loadedScripts.has(normalizeScriptUrl(src));
    });

    if (!missing.length) {
      return Promise.resolve(false);
    }

    return missing
      .reduce(function (promise, src) {
        return promise.then(function () {
          return loadScript(src);
        });
      }, Promise.resolve())
      .then(function () {
        return true;
      });
  }

  function reloadPageScripts(pageFile) {
    var config = PAGE_CONFIGS[pageFile];
    if (!config || !config.reloadScripts || !config.reloadScripts.length)
      return Promise.resolve(false);
    return config.reloadScripts
      .reduce(function (promise, src) {
        return promise.then(function () {
          return loadScript(src);
        });
      }, Promise.resolve())
      .then(function () {
        return true;
      });
  }

  var PAGE_DIALOG_SELECTOR = "el-dialog, dialog";

  /** The body-level element that contains the main wrapper (currently #app-shell). */
  function shellRoot(doc) {
    var node = doc.getElementById("main-content-wrapper");
    if (!node) return null;
    while (node.parentElement && node.parentElement !== doc.body) {
      node = node.parentElement;
    }
    return node.parentElement === doc.body ? node : null;
  }

  /**
   * Swap the page's modals, which live at body level next to the shell — not
   * next to #main-content-wrapper, which has no siblings at all. Only dialogs
   * are touched: <script> tags must not re-execute, and shell furniture added
   * at runtime (the nav tooltip, the alert host) has to survive the swap.
   */
  function replaceBodyExtras(targetDoc) {
    var currentShell = shellRoot(document);
    var targetShell = shellRoot(targetDoc);
    if (!currentShell || !targetShell) return;

    var stale = [];
    var node = currentShell.nextElementSibling;
    while (node) {
      if (node.matches(PAGE_DIALOG_SELECTOR)) stale.push(node);
      node = node.nextElementSibling;
    }
    stale.forEach(function (dialog) {
      dialog.remove();
    });

    var incoming = targetShell.nextElementSibling;
    while (incoming) {
      if (incoming.matches(PAGE_DIALOG_SELECTOR)) {
        document.body.appendChild(document.importNode(incoming, true));
      }
      incoming = incoming.nextElementSibling;
    }
  }

  function replaceMainContent(targetDoc) {
    var currentWrapper = document.getElementById("main-content-wrapper");
    var targetWrapper = targetDoc.getElementById("main-content-wrapper");
    if (!currentWrapper || !targetWrapper) return false;

    currentWrapper.className = targetWrapper.className;

    var currentMain = currentWrapper.querySelector("main");
    var targetMain = targetWrapper.querySelector("main");
    if (!currentMain || !targetMain) return false;

    currentMain.replaceWith(document.importNode(targetMain, true));
    replaceBodyExtras(targetDoc);
    return true;
  }

  function refreshShell(pageFile) {
    currentPageFile = pageFile;
    document.body.setAttribute("data-page", pageFile);

    var appNav = document.querySelector("app-nav");
    if (appNav && typeof appNav.refresh === "function") {
      appNav.refresh(pageFile);
    }

    var appTopbar = document.querySelector("app-topbar");
    if (appTopbar && typeof appTopbar.refresh === "function") {
      appTopbar.refresh(pageFile);
    }
  }

  function runPageInit(pageFile) {
    var config = PAGE_CONFIGS[pageFile];
    if (!config || !config.init) return;
    if (typeof window[config.init] === "function") {
      window[config.init]();
    }
  }

  function configurePage(pageFile) {
    if (
      pageFile === "supplier-portal.html" ||
      pageFile === "consumer-payments-received.html"
    ) {
      window.EXCHANGES_TABLE_CONFIG =
        pageFile === "consumer-payments-received.html"
          ? {
              dataset: "consumer-payments",
              storageKey: "cp_payment_overrides_v1",
              methodLabels: { smart_exchange: "SMART Disburse" },
              statusLabels: {
                pending: "Pending Your Action",
                exception: "Failed",
              },
              showTokenMethod: true,
            }
          : { showTokenMethod: true };
    }
    if (
      pageFile === "payment-preferences.html" ||
      pageFile === "consumer-payment-preferences.html"
    ) {
      window.PAYMENT_PREFERENCES_CONFIG =
        pageFile === "consumer-payment-preferences.html"
          ? { dataset: "consumer-payment-preferences", storagePrefix: "cp_pp_" }
          : {};
      window.__ppConfig = window.PAYMENT_PREFERENCES_CONFIG;
      window.__ppStorageKey = function (name) {
        return (window.__ppConfig.storagePrefix || "pp_") + name;
      };
    }
    // STP walkthrough case instance: its data hooks (no-op without ?case=).
    if (window.SXDemoCase && typeof window.SXDemoCase.applyPageConfig === "function")
      window.SXDemoCase.applyPageConfig(pageFile);
  }

  function finalizePageSwap(url, targetDoc) {
    var pageFile = getPageFile(url);

    if (!replaceMainContent(targetDoc)) {
      window.location.href = url.href;
      return false;
    }

    document.title = targetDoc.title || document.title;
    if (document.body && targetDoc.body) {
      var routerMode = targetDoc.body.getAttribute("data-router");
      if (routerMode) document.body.setAttribute("data-router", routerMode);
      else document.body.removeAttribute("data-router");
    }

    refreshShell(pageFile);
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    return true;
  }

  function navigateTo(url, options) {
    var settings = options || {};
    var pageFile = getPageFile(url);
    if (!isSupportedPageFile(pageFile)) {
      window.location.href = url.href;
      return Promise.resolve();
    }

    if (activeNavigation) {
      activeNavigation.abort();
    }

    var controller = new AbortController();
    activeNavigation = controller;

    return fetch(url.href, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
      signal: controller.signal,
    })
      .then(function (response) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return response.text();
      })
      .then(function (html) {
        if (activeNavigation !== controller) return;

        var parser = new DOMParser();
        var targetDoc = parser.parseFromString(html, "text/html");

        if (!settings.replace) {
          window.history.pushState(
            {},
            "",
            url.pathname + url.search + url.hash,
          );
        }

        configurePage(pageFile);
        return ensurePreScripts(pageFile).then(function () {
          if (activeNavigation !== controller) return;
          if (!finalizePageSwap(url, targetDoc)) return;

          return ensurePageScripts(pageFile)
            .then(function (loadedScriptsNow) {
              return reloadPageScripts(pageFile).then(
                function (reloadedScriptsNow) {
                  return {
                    loadedScriptsNow: loadedScriptsNow,
                    reloadedScriptsNow: reloadedScriptsNow,
                  };
                },
              );
            })
            .then(function (scriptState) {
              if (
                !scriptState.loadedScriptsNow &&
                !scriptState.reloadedScriptsNow
              ) {
                runPageInit(pageFile);
              }
            });
        });
      })
      .catch(function (error) {
        if (error && error.name === "AbortError") return;
        window.location.href = url.href;
      })
      .finally(function () {
        if (activeNavigation === controller) {
          activeNavigation = null;
        }
      });
  }

  document.addEventListener(
    "click",
    function (event) {
      var link = event.target.closest("a[href]");
      if (!shouldInterceptLink(link, event)) return;

      event.preventDefault();
      navigateTo(new URL(link.href, window.location.href), { replace: false });
    },
    true,
  );

  window.addEventListener("popstate", function () {
    var url = new URL(window.location.href);
    if (!isDashboardPageUrl(url) || !isSupportedPageFile(getPageFile(url)))
      return;
    if (getPageFile(url) === currentPageFile) return;
    navigateTo(url, { replace: true });
  });

  registerCurrentScripts();
})();
