/**
 * @file sx-sign-in.js
 * @description SMART Exchange sign in experience, scenarios 1 and 2 (Figma R3 9DRzbyv7FDCDYFYN5ZGuwZ, section
 * "Sign In" 27062:76588). Step "email": email + Continue. Step "password": email read-only, free password,
 * Sign in / Go back. A wrong email or password shows the error alert above the fields (the same message for
 * both, so it never says which one is wrong); Go back returns to the editable email. A match opens the portal.
 * No real auth: the demo account below.
 * Needs onboarding-field.js (OBField) and checkbox-component.js (<app-checkbox>) on the page.
 */
(function () {
  "use strict";

  var DEMO = { email: "johnny@hotmail.com", password: "Password1!" };
  var PORTAL = "../dashboard/supplier-portal.html?business=abm-corp&region=us";
  var ENROLL = "../smart-enroll/sign-up.html";
  var ERROR_MESSAGE = "Couldn’t sign in. Email or password is incorrect.";

  // Scenario 1 (default): known account, wrong email or password gives the error alert only.
  // Scenario 2 (?scenario=2): the email has no account; the error is the same, plus the subtle Enroll prompt.
  var scenario = new URLSearchParams(window.location.search).get("scenario") === "2" ? 2 : 1;

  var view = document.getElementById("si-view");
  var state = { email: "", step: "email", error: false };

  var BTN = "flex w-full cursor-pointer items-center justify-center rounded-md px-3.5 py-2.5 text-base/6 font-semibold shadow-xs focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  var PRIMARY = BTN + " bg-blue-600 text-white hover:bg-blue-500 disabled:cursor-not-allowed disabled:bg-blue-300 dark:disabled:bg-blue-500/40 dark:disabled:text-white/60";
  var SECONDARY = BTN + " bg-white text-gray-700 inset-ring inset-ring-gray-300 hover:bg-gray-50 dark:bg-white/10 dark:text-white dark:inset-ring-white/10 dark:hover:bg-white/20";
  var LINK = "rounded-full text-sm/5 font-medium text-blue-600 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:hover:text-blue-300 dark:focus-visible:outline-blue-400";

  var TITLE = '<h1 class="text-4xl/10 font-medium text-gray-800 dark:text-white">Sign into your account</h1>';

  var ICON_ERROR = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-red-500 dark:text-red-400"><path fill-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0v-4.5A.75.75 0 0 1 10 5Zm0 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clip-rule="evenodd"/></svg>';
  var ICON_EYE = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path d="M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z"/><path fill-rule="evenodd" d="M.664 10.59a1.651 1.651 0 0 1 0-1.186A10.004 10.004 0 0 1 10 3c4.257 0 7.893 2.66 9.336 6.41.147.381.146.804 0 1.186A10.004 10.004 0 0 1 10 17c-4.257 0-7.893-2.66-9.336-6.41ZM14 10a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z" clip-rule="evenodd"/></svg>';
  var ICON_EYE_OFF = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M3.28 2.22a.75.75 0 0 0-1.06 1.06l14.5 14.5a.75.75 0 1 0 1.06-1.06l-1.745-1.745a10.029 10.029 0 0 0 3.3-4.38 1.651 1.651 0 0 0 0-1.185A10.004 10.004 0 0 0 9.999 3a9.956 9.956 0 0 0-4.744 1.194L3.28 2.22ZM7.752 6.69l1.092 1.092a2.5 2.5 0 0 1 3.374 3.373l1.091 1.092a4 4 0 0 0-5.557-5.557Z" clip-rule="evenodd"/><path d="m10.748 13.93 2.523 2.523a9.987 9.987 0 0 1-3.27.547c-4.258 0-7.894-2.66-9.337-6.41a1.651 1.651 0 0 1 0-1.186A10.007 10.007 0 0 1 2.839 6.02L6.07 9.252a4 4 0 0 0 4.678 4.678Z"/></svg>';

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function label(id, text) {
    return '<label for="' + id + '" class="' + OBField.LABEL + '">' + text + "</label>";
  }

  function errorLine(id) {
    return '<p id="' + id + '" class="' + OBField.ERROR_TEXT + ' hidden" role="alert"></p>';
  }

  function checkbox(id) {
    return '<app-checkbox input-id="' + id + '" label="Remember me"></app-checkbox>';
  }

  function renderEmail() {
    state.step = "email";
    view.innerHTML =
      TITLE +
      '<form id="si-form" novalidate class="flex flex-col gap-6">' +
      '<div class="flex flex-col gap-1">' + label("si-email", "Email address") +
      '<input id="si-email" type="email" name="email" autocomplete="username" inputmode="email" class="' + OBField.INPUT + '" aria-describedby="si-email-error" value="' + esc(state.email) + '">' +
      errorLine("si-email-error") + "</div>" +
      checkbox("si-remember") +
      '<button type="submit" class="' + PRIMARY + '">Continue</button>' +
      "</form>";

    var form = document.getElementById("si-form");
    var input = document.getElementById("si-email");
    var err = document.getElementById("si-email-error");
    input.addEventListener("input", function () { OBField.setError(input, false, err, ""); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = input.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
        // TODO(confirm): Figma shows no email format error; message is a placeholder.
        OBField.setError(input, true, err, "Enter a valid email address.");
        input.focus();
        return;
      }
      state.email = v;
      state.error = false;
      renderPassword();
    });
    input.focus();
  }

  function renderPassword() {
    state.step = "password";
    var bad = state.error;
    // Scenario 2 (Figma 27062:76599): the email has no account. The error text is the same as in scenario 1
    // (it never says the account is missing); the alert only adds the Enroll prompt.
    var enroll = scenario === 2
      ? '<p class="text-sm/5 text-red-800 dark:text-red-200">Don\u2019t have an account? <a href="' + ENROLL + '" data-si-enroll class="rounded-sm font-semibold underline hover:text-red-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:hover:text-white dark:focus-visible:outline-red-400">Enroll now</a></p>'
      : "";
    var alert = bad
      ? '<div role="alert" class="flex items-start gap-3 rounded-lg border border-red-300 bg-red-50 p-4 dark:border-red-400/30 dark:bg-red-500/10">' + ICON_ERROR +
        '<div class="flex flex-col gap-1"><p class="text-sm/5 text-red-800 dark:text-red-200">' + ERROR_MESSAGE + "</p>" + enroll + "</div></div>"
      : "";
    view.innerHTML =
      TITLE +
      '<form id="si-form" novalidate class="flex flex-col gap-6">' +
      alert +
      '<div class="flex flex-col gap-1"><span id="si-email-label" class="' + OBField.LABEL + '">Email address</span>' +
      '<input id="si-email" type="email" name="email" autocomplete="username" readonly tabindex="-1" aria-labelledby="si-email-label" class="pointer-events-none ' + OBField.INPUT + ' read-only:bg-gray-50 read-only:text-gray-500 dark:read-only:bg-white/10 dark:read-only:text-gray-400 read-only:aria-invalid:text-red-900 dark:read-only:aria-invalid:text-red-300"' + (bad ? ' aria-invalid="true"' : "") + ' value="' + esc(state.email) + '"></div>' +
      '<div class="flex flex-col gap-1">' + label("si-password", "Password") +
      '<div class="relative">' +
      '<input id="si-password" type="password" name="password" autocomplete="current-password" class="' + OBField.INPUT + ' pr-10" aria-describedby="si-password-error"' + (bad ? ' aria-invalid="true"' : "") + ">" +
      '<button type="button" id="si-eye" aria-pressed="false" aria-label="Show password" class="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-500 focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 dark:focus-visible:outline-blue-400">' + ICON_EYE + "</button>" +
      "</div>" + errorLine("si-password-error") + "</div>" +
      '<div class="flex items-start justify-between gap-4">' + checkbox("si-remember") +
      '<a href="#" data-si-forgot class="shrink-0 ' + LINK + '">Forgot your password?</a></div>' +
      '<div class="flex flex-col gap-4">' +
      '<button type="submit" class="' + PRIMARY + '">Sign in</button>' +
      '<button type="button" id="si-back" class="' + SECONDARY + '">Go back</button></div>' +
      "</form>";

    var form = document.getElementById("si-form");
    var pw = document.getElementById("si-password");
    var perr = document.getElementById("si-password-error");
    var eye = document.getElementById("si-eye");

    pw.addEventListener("input", function () { OBField.setError(pw, false, perr, ""); });
    eye.addEventListener("click", function () {
      var show = pw.type === "password";
      pw.type = show ? "text" : "password";
      eye.setAttribute("aria-pressed", show ? "true" : "false");
      eye.setAttribute("aria-label", show ? "Hide password" : "Show password");
      eye.innerHTML = show ? ICON_EYE_OFF : ICON_EYE;
      pw.focus();
    });
    document.getElementById("si-back").addEventListener("click", function () {
      state.error = false;
      renderEmail();
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!pw.value) {
        // TODO(confirm): Figma shows no empty-password state; message is a placeholder.
        OBField.setError(pw, true, perr, "Enter your password.");
        pw.focus();
        return;
      }
      var ok = scenario === 1 && state.email.toLowerCase() === DEMO.email && pw.value === DEMO.password;
      if (!ok) {
        state.error = true;
        renderPassword();
        return;
      }
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = "Signing in…";
      window.location.href = PORTAL;
    });
    form.querySelector("[data-si-forgot]").addEventListener("click", function (e) { e.preventDefault(); });
    pw.focus();
  }

  // TODO(confirm): "Get help signing in" has no target in Figma.
  var help = document.querySelector("[data-si-help]");
  if (help) help.addEventListener("click", function (e) { e.preventDefault(); });

  var note = document.querySelector("[data-si-demo-note]");
  var acct = document.querySelector("[data-si-demo-account]");
  var title = document.querySelector("[data-si-demo-title]");
  var pick = document.getElementById("si-scenario");
  function applyScenario() {
    pick.value = String(scenario);
    if (acct) acct.classList.toggle("hidden", scenario === 2);
    if (title) title.textContent = scenario === 2 ? "Scenario 2 logic:" : "Use this for demo purpose:";
    if (note) note.textContent = scenario === 2
      ? "No account exists for any email, so every attempt shows the error and the Enroll prompt."
      : "Any other email or password shows the error.";
  }
  pick.addEventListener("change", function () {
    scenario = pick.value === "2" ? 2 : 1;
    var u = new URL(window.location.href);
    if (scenario === 2) u.searchParams.set("scenario", "2"); else u.searchParams.delete("scenario");
    window.history.replaceState(null, "", u);
    applyScenario();
    state.email = "";
    state.error = false;
    renderEmail();
  });
  applyScenario();

  var de = document.querySelector("[data-si-demo-email]");
  var dp = document.querySelector("[data-si-demo-password]");
  if (de) de.textContent = DEMO.email;
  if (dp) dp.textContent = DEMO.password;

  var demoBtn = document.getElementById("si-demo-btn");
  var demoBox = document.getElementById("si-demo");
  function toggleDemo(open) {
    demoBox.classList.toggle("hidden", !open);
    demoBtn.setAttribute("aria-expanded", open ? "true" : "false");
  }
  demoBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    toggleDemo(demoBtn.getAttribute("aria-expanded") !== "true");
  });
  document.addEventListener("click", function (e) {
    if (!demoBox.contains(e.target)) toggleDemo(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && demoBtn.getAttribute("aria-expanded") === "true") {
      toggleDemo(false);
      demoBtn.focus();
    }
  });

  renderEmail();
})();
