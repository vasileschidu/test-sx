// QA seed: SMART Enroll add-on added after submission (application.html?status=pending-approval): adds Supply Chain Financing once
// the left panel renders, so the audits see the editable Early Payment Preferences card ("New" badge) in the read-only Configuration tab and the draft add-on row (the toast is dismissed so it doesn't cover controls).
(function () {
  var tries = 0;
  var t = setInterval(function () {
    var b = document.querySelector('[data-se-addon-add="supply-chain"]');
    if (b || ++tries > 100) { clearInterval(t); if (b) { b.click(); setTimeout(function () { var x = document.querySelector(".sx-global-top-toast__close"); if (x) x.click(); }, 300); } }
  }, 50);
})();
