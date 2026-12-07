// QA seed for SMART Enroll edit mode ("Update My Details", src/pages/smart-enroll/application.html?status=pending-approval):
// clicks Update My Details once it renders, so the audits see the edit header (Invite Someone to Help, Cancel, Save Changes)
// and the editable tab.
(function () {
  var tries = 0;
  var t = setInterval(function () {
    var b = document.querySelector('[data-se-people="card"] [data-se-update-details]');
    if (b || ++tries > 100) {
      clearInterval(t);
      if (b) b.click();
    }
  }, 50);
})();
