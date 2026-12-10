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
  var LINK = "inline-flex cursor-pointer items-center justify-center gap-1 rounded px-2 py-1 text-sm/5 font-semibold transition-colors text-blue-600 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:hover:text-blue-300 dark:focus-visible:outline-blue-400";

  function heading(text) { return '<h1 class="text-4xl/10 font-medium text-gray-800 dark:text-white">' + text + "</h1>"; }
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

  // ── Forgot password flow (Figma "Forgot your password?" 26820:55665): request sent → reset → changed. ──
  var ICON_INFO = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4.5"><path fill-rule="evenodd" clip-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" /></svg>';
  var OK_TEXT = "text-sm/5 text-emerald-500 dark:text-emerald-400";

  function infoTip(id, name, html) {
    return '<span class="group/info relative inline-flex size-5 items-center justify-center">' +
      '<span tabindex="0" role="button" aria-describedby="' + id + '" class="inline-flex cursor-help rounded-full text-gray-400 hover:text-gray-900 focus-visible:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:text-white dark:focus-visible:text-white dark:focus-visible:outline-blue-400">' +
      '<span class="sr-only">About ' + name + "</span>" + ICON_INFO + "</span>" +
      '<span id="' + id + '" role="tooltip" class="pointer-events-none invisible absolute top-full left-1/2 z-30 mt-3 w-max max-w-64 -translate-x-2/5 rounded-lg bg-gray-900 p-3 text-left text-sm/5 font-normal text-gray-100 opacity-0 shadow-xs transition-opacity duration-150 group-hover/info:visible group-hover/info:opacity-100 group-has-focus-visible/info:visible group-has-focus-visible/info:opacity-100 before:absolute before:-top-1 before:left-2/5 before:size-3 before:-translate-x-1/2 before:rotate-45 before:rounded-[2px] before:bg-inherit sm:max-w-[343px] dark:bg-gray-950 dark:ring-1 dark:ring-white/10">' + html + "</span></span>";
  }

  var TIP_CREATE = '<span class="font-semibold">Create a strong password</span>:<ul class="mt-2 list-disc pl-5"><li>Don’t reuse a previous password;</li><li>Don’t use your name or email in the password;</li><li>Use 15 or more characters with at least one upper and lower case letter, one number, and one special character.</li></ul>';
  // TODO(confirm): Figma has placeholder text (Lorem ipsum) in the Confirm Password tooltip.
  var TIP_CONFIRM = "Re-enter your new password.";

  function isStrong(v) {
    var local = state.email.split("@")[0].toLowerCase();
    return v.length >= 15 && /[a-z]/.test(v) && /[A-Z]/.test(v) && /\d/.test(v) && /[^A-Za-z0-9]/.test(v) &&
      !(local && v.toLowerCase().indexOf(local) >= 0);
  }

  function setDemoLink() {
    // The forgot-password frames in Figma have no "Get help signing in" link.
    var h = document.querySelector("[data-si-help]");
    if (h) h.classList.toggle("hidden", state.step !== "email" && state.step !== "password");
  }

  function renderSent() {
    state.step = "sent";
    setDemoLink();
    view.innerHTML =
      heading("Your password reset request") +
      '<div class="flex flex-col gap-4 text-sm/5 text-gray-700 dark:text-gray-300">' +
      "<p>Thank you, we have sent you an email to <span class=\"font-medium\">" + esc(state.email) + "</span> with a link to reset your password.</p>" +
      // TODO(confirm): "resend" has no result in Figma; it does nothing here.
      '<p>Didn’t get the email? Wait a few minutes or <button type="button" data-si-resend class="cursor-pointer rounded-sm font-medium text-blue-600 hover:text-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:hover:text-blue-300 dark:focus-visible:outline-blue-400">resend</button>.</p>' +
      // Prototype only: stands in for the link in the reset email.
      '<p class="mt-6 text-xs/4 text-gray-500 dark:text-gray-400">Demo: <button type="button" data-si-demo-link class="cursor-pointer rounded-sm font-medium text-gray-700 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-300 dark:hover:text-white dark:focus-visible:outline-blue-400">Open the link from the email</button></p></div>';
    view.querySelector("[data-si-demo-link]").addEventListener("click", renderReset);
  }

  function pwField(id, text, tipHtml) {
    return '<div class="flex flex-col gap-1">' +
      '<div class="flex items-start gap-1"><label for="' + id + '" class="' + OBField.LABEL + '">' + text + "</label>" + infoTip(id + "-tip", text, tipHtml) + "</div>" +
      '<div class="relative"><input id="' + id + '" type="password" autocomplete="new-password" class="' + OBField.INPUT + ' pr-10" aria-describedby="' + id + '-error ' + id + '-ok">' +
      '<button type="button" data-si-eye="' + id + '" aria-pressed="false" aria-label="Show password" class="absolute top-1/2 right-2 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-500 focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 dark:focus-visible:outline-blue-400">' + ICON_EYE + "</button></div>" +
      errorLine(id + "-error") + '<p id="' + id + '-ok" class="' + OK_TEXT + ' hidden"></p></div>';
  }

  function renderReset() {
    state.step = "reset";
    setDemoLink();
    view.innerHTML =
      '<div class="flex flex-col gap-6">' + heading("Reset your password") +
      '<p class="text-sm/5 text-gray-700 dark:text-gray-300">Please enter your new password</p></div>' +
      '<form id="si-form" novalidate class="flex flex-col gap-6">' +
      '<div class="flex flex-col gap-4">' + pwField("si-new", "Create Password", TIP_CREATE) + pwField("si-confirm", "Confirm Password", TIP_CONFIRM) + "</div>" +
      '<button type="submit" class="' + PRIMARY + '">Continue</button></form>';

    var form = document.getElementById("si-form");
    var a = document.getElementById("si-new");
    var b = document.getElementById("si-confirm");
    function ok(id, on, text) {
      var el = document.getElementById(id + "-ok");
      el.textContent = text || "";
      el.classList.toggle("hidden", !on);
    }
    function sync() {
      var strong = isStrong(a.value);
      if (strong) OBField.setError(a, false, document.getElementById("si-new-error"), "");
      ok("si-new", strong, "Strong password.");
      var match = !!b.value && b.value === a.value;
      if (match) OBField.setError(b, false, document.getElementById("si-confirm-error"), "");
      ok("si-confirm", match, "Passwords match.");
    }
    a.addEventListener("input", function () { OBField.setError(a, false, document.getElementById("si-new-error"), ""); sync(); });
    b.addEventListener("input", function () { OBField.setError(b, false, document.getElementById("si-confirm-error"), ""); sync(); });
    form.querySelectorAll("[data-si-eye]").forEach(function (eye) {
      eye.addEventListener("click", function () {
        var input = document.getElementById(eye.getAttribute("data-si-eye"));
        var show = input.type === "password";
        input.type = show ? "text" : "password";
        eye.setAttribute("aria-pressed", show ? "true" : "false");
        eye.setAttribute("aria-label", show ? "Hide password" : "Show password");
        eye.innerHTML = show ? ICON_EYE_OFF : ICON_EYE;
        input.focus();
      });
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = null;
      // TODO(confirm): Figma shows only the valid state; these error messages are placeholders.
      if (!isStrong(a.value)) {
        OBField.setError(a, true, document.getElementById("si-new-error"), "Your password doesn’t meet the requirements.");
        bad = a;
      }
      if (b.value !== a.value || !b.value) {
        OBField.setError(b, true, document.getElementById("si-confirm-error"), "Passwords don’t match.");
        bad = bad || b;
      }
      if (bad) { bad.focus(); return; }
      renderDone();
    });
    a.focus();
  }

  function renderDone() {
    state.step = "done";
    setDemoLink();
    view.innerHTML =
      heading("Your password has been changed successfully.") +
      '<button type="button" id="si-dashboard" class="' + PRIMARY + '">Continue to Dashboard</button>';
    var btn = document.getElementById("si-dashboard");
    btn.addEventListener("click", function () { window.location.href = PORTAL; });
    btn.focus();
  }

  // ── One-time passcode (Figma "4. OTP" 47255:193504): shown after a successful email + password. ──
  var ICON_ARROW_LEFT = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M17 10a.75.75 0 0 1-.75.75H5.612l4.158 3.96a.75.75 0 1 1-1.04 1.08l-5.5-5.25a.75.75 0 0 1 0-1.08l5.5-5.25a.75.75 0 1 1 1.04 1.08L5.612 9.25H16.25A.75.75 0 0 1 17 10Z" clip-rule="evenodd"/></svg>';
  var OTP_LENGTH = 6;
  // TODO(confirm): Figma has no tooltip text for the passcode info icon, no error state and no demo code; any 6 digits are accepted.
  var TIP_OTP = "Enter the 6 digit code we sent to your email.";

  function renderOtp() {
    state.step = "otp";
    setDemoLink();
    var boxes = "";
    for (var i = 0; i < OTP_LENGTH; i++) {
      boxes += '<input type="text" inputmode="numeric" pattern="[0-9]*" maxlength="1" autocomplete="' + (i === 0 ? "one-time-code" : "off") + '" aria-label="Digit ' + (i + 1) + ' of ' + OTP_LENGTH + '" data-si-otp class="' + OBField.INPUT + ' min-w-0 flex-1 px-0! text-center">';
    }
    view.innerHTML =
      heading("Let’s verify it’s you") +
      '<form id="si-form" novalidate class="flex flex-col gap-6">' +
      '<div class="flex flex-col gap-4">' +
      '<button type="button" id="si-otp-back" class="w-fit cursor-pointer rounded-sm text-gray-400 hover:text-gray-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:text-gray-300 dark:focus-visible:outline-blue-400">' + ICON_ARROW_LEFT + '<span class="sr-only">Back</span></button>' +
      '<p class="text-base/6 text-gray-700 dark:text-gray-300">A one-time passcode has been sent to <span class="block font-semibold break-all">' + esc(state.email) + "</span></p></div>" +
      '<div class="flex flex-col gap-1"><div class="flex items-start gap-2"><span id="si-otp-label" class="' + OBField.LABEL + '">Enter the 6 digit code</span>' + infoTip("si-otp-tip", "the passcode", TIP_OTP) + "</div>" +
      '<div role="group" aria-labelledby="si-otp-label" class="flex gap-2.5">' + boxes + "</div>" + errorLine("si-otp-error") + "</div>" +
      '<div class="flex flex-col gap-4"><button type="submit" class="' + PRIMARY + '">Submit</button>' +
      '<button type="button" id="si-otp-resend" class="' + SECONDARY + '">Resend Code</button></div></form>';

    var form = document.getElementById("si-form");
    var inputs = Array.prototype.slice.call(form.querySelectorAll("[data-si-otp]"));
    var err = document.getElementById("si-otp-error");
    function clearErr() { inputs.forEach(function (b) { OBField.setError(b, false, err, ""); }); }
    function code() { return inputs.map(function (b) { return b.value; }).join(""); }
    inputs.forEach(function (box, i) {
      box.addEventListener("input", function () {
        box.value = box.value.replace(/\D/g, "").slice(0, 1);
        clearErr();
        if (box.value && inputs[i + 1]) inputs[i + 1].focus();
      });
      box.addEventListener("keydown", function (e) {
        if (e.key === "Backspace" && !box.value && inputs[i - 1]) { inputs[i - 1].focus(); inputs[i - 1].value = ""; }
        if (e.key === "ArrowLeft" && inputs[i - 1]) inputs[i - 1].focus();
        if (e.key === "ArrowRight" && inputs[i + 1]) inputs[i + 1].focus();
      });
      box.addEventListener("paste", function (e) {
        var text = ((e.clipboardData || window.clipboardData).getData("text") || "").replace(/\D/g, "").slice(0, OTP_LENGTH);
        if (!text) return;
        e.preventDefault();
        text.split("").forEach(function (d, k) { if (inputs[k]) inputs[k].value = d; });
        clearErr();
        (inputs[Math.min(text.length, OTP_LENGTH - 1)]).focus();
      });
    });
    document.getElementById("si-otp-back").addEventListener("click", function () { state.error = false; renderPassword(); });
    // TODO(confirm): Resend Code has no result in Figma; it clears the boxes.
    document.getElementById("si-otp-resend").addEventListener("click", function () {
      inputs.forEach(function (b) { b.value = ""; });
      clearErr();
      inputs[0].focus();
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (code().length < OTP_LENGTH) {
        var first = inputs.filter(function (b) { return !b.value; })[0] || inputs[0];
        inputs.forEach(function (b) { OBField.setError(b, true, err, "Enter the 6 digit code."); });
        first.focus();
        return;
      }
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = "Signing in…";
      window.location.href = PORTAL;
    });
    inputs[0].focus();
  }

  function renderEmail() {
    state.step = "email";
    setDemoLink();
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
    setDemoLink();
    var bad = state.error;
    // Scenario 2 (Figma 27062:76599): the email has no account. The error text is the same as in scenario 1
    // (it never says the account is missing); the alert only adds the Enroll prompt.
    var enroll = scenario === 2
      ? '<p class="text-sm/5 text-red-800 dark:text-red-200">Don\u2019t have an account? <a href="' + ENROLL + '" data-si-enroll class="rounded-sm font-semibold hover:text-red-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:hover:text-white dark:focus-visible:outline-red-400">Enroll now</a></p>'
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
      '<a href="#" data-si-forgot class="-mr-2 shrink-0 ' + LINK + '">Forgot your password?</a></div>' +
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
      renderOtp();
    });
    form.querySelector("[data-si-forgot]").addEventListener("click", function (e) { e.preventDefault(); state.error = false; renderSent(); });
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
      : "Any other email or password shows the error. After sign in, any 6 digit code works.";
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
