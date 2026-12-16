// QA seed for the Configuration / Business Plan scenario panels (shell.js tabScenarioDemoHtml): Merchant Services +
// Supply Chain Financing added (Business Plan tab, Early Payment card) and the panel open on load. Use with --pages
// "src/pages/smart-enroll/application.html?tab=configuration&cfg=empty.errors.edit" or "…?tab=business-plan&bplan=empty.notstarted.errors.edit".
(function () {
  try {
    sessionStorage.setItem("se_addons_v1", JSON.stringify({ merchant: true, "supply-chain": true }));
    sessionStorage.setItem("se_demo_scenario_open", "1");
    localStorage.setItem("se_demo_on_v1", "1"); // demo pills show only with the Demo switch on (2026-12-15)
  } catch (e) {}
})();
