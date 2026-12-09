// QA seed for the Ownership scenario panel (shell.js ownershipDemoHtml): opens the panel on load, so the audits reach
// every segment. Use with --pages "src/pages/smart-enroll/application.html?tab=ownership&own=one.ind.ge20.missing.us.nodoc".
(function () {
  try { sessionStorage.setItem("se_demo_scenario_open", "1"); } catch (e) {}
})();
