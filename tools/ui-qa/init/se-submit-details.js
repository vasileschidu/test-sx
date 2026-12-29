// QA seed for SMART Enroll Submit → Step 3 → Yes → "Provide additional details" (Figma 29991:56044).
// Use with application.html?submit=3.on.none.ask: clicks "Yes" once the Step 3 question shows, so the audits see the dialog.
(function () {
  var tries = 0;
  var t = setInterval(function () {
    var yes = document.querySelector('[data-sub-signer][value="yes"]');
    if (yes || ++tries > 100) {
      clearInterval(t);
      if (yes && !document.getElementById("se-sub-details")) yes.click();
    }
  }, 100);
})();
