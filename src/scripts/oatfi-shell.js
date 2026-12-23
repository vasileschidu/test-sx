/**
 * oatfi-shell.js — sandbox only: the shell of the temporary OatFi validation flow (oatfi-payments.html,
 * oatfi-pay-early.html). Load right after app-plans.js. Everything here lives in these pages only.
 *  - Existing SMART Exchange menu (app-plans "supplier-portal" plan) for Big Kahuna Burger Ltd, no Automated Card
 *    Processing banner.
 *  - Intelligence disabled as in Figma 7941:40643 (the normal item at 40 % opacity; Figma has no disabled hover).
 *  - A reviewer can't leave the flow: SMART Exchange and Home open the payments table, every other menu / top bar link
 *    and the business switcher do nothing.
 */
(function () {
  "use strict";
  var TABLE = "oatfi-payments.html";
  var plans = window.AppPlans;
  if (plans) {
    plans.plans["supplier-portal"].hideStp = true;
    plans.getBusinesses().forEach(function (b) {
      if (b.id === "big-kahuna-burger") { b.plan = "supplier-portal"; b.view = "SMART Exchange"; }
    });
    // Active on this page only: put the tab's saved business back, so the normal sandbox isn't switched.
    var KEY = "app-active-business", saved = null;
    try { saved = sessionStorage.getItem(KEY); } catch (e) {}
    plans.setActiveBusiness("big-kahuna-burger");
    try { if (saved === null) sessionStorage.removeItem(KEY); else sessionStorage.setItem(KEY, saved); } catch (e) {}
  }

  // Window capture runs before every shell handler, and before the browser follows the link (middle click too).
  function guard(e) {
    var t = e.target && e.target.closest && e.target.closest("app-nav a[href], app-topbar a[href], [data-topbar-business]");
    if (!t) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (t.getAttribute("href") !== "supplier-portal.html" || e.type !== "click") return;
    var here = new URLSearchParams(location.search), keep = new URLSearchParams();
    ["modal", "demo"].forEach(function (k) { if (here.get(k)) keep.set(k, here.get(k)); });
    location.href = TABLE + (keep.toString() ? "?" + keep : "");
  }
  window.addEventListener("click", guard, true);
  window.addEventListener("auxclick", guard, true);

  // The menu redraws itself, so the disabled look is applied again after each redraw.
  function disableIntelligence() {
    document.querySelectorAll('app-nav a[href="insights.html"]:not([aria-disabled])').forEach(function (a) {
      a.setAttribute("aria-disabled", "true");
      a.setAttribute("tabindex", "-1");
      a.classList.remove("cursor-pointer");
      a.className += " cursor-not-allowed! opacity-40 hover:bg-transparent! hover:text-gray-600! dark:hover:text-gray-300!";
      var icon = a.querySelector(".nav-icon");
      if (icon) icon.setAttribute("class", (icon.getAttribute("class") || "").replace(/\S*group-(hover|focus-visible):\S+/g, ""));
    });
  }
  document.addEventListener("DOMContentLoaded", function () {
    var bar = document.querySelector("app-topbar");
    if (bar && bar.refresh) bar.refresh(); // shows the last breadcrumb (data-crumb-tail)
    disableIntelligence();
    var nav = document.querySelector("app-nav");
    if (nav) new MutationObserver(disableIntelligence).observe(nav, { childList: true, subtree: true });
  });
})();
