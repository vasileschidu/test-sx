/**
 * oatfi-shell.js — sandbox only: the OatFi validation pages (oatfi-payments.html, oatfi-pay-early.html) wear the
 * existing SMART Exchange menu (app-plans "supplier-portal" plan) for Big Kahuna Burger Ltd, without the Automated Card
 * Processing banner. Load right after app-plans.js. Changes live in this page only; pages opened from here use the
 * SMART Exchange business (ABM Corp), so a reviewer never lands in the internal Transcard menu.
 */
(function () {
  "use strict";
  var plans = window.AppPlans;
  if (!plans) return;
  plans.plans["supplier-portal"].hideStp = true;
  plans.getBusinesses().forEach(function (b) {
    if (b.id === "big-kahuna-burger") { b.plan = "supplier-portal"; b.view = "SMART Exchange"; }
  });
  plans.setActiveBusiness("big-kahuna-burger");
  try { sessionStorage.setItem("app-active-business", "abm-corp"); } catch (e) {}
  // The last breadcrumb (data-crumb-tail) shows after a top bar refresh.
  document.addEventListener("DOMContentLoaded", function () {
    var bar = document.querySelector("app-topbar");
    if (bar && bar.refresh) bar.refresh();
  });
})();
