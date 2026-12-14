/**
 * bank-details.js
 * Send to my Bank Account · Bank Details (Figma node 19555:31325).
 *
 *   - Account Type (Checking / Savings), Account Holder Name, Routing Number,
 *     Account Number and Verify Account Number, prefilled from the session
 *     (holder name from the payee).
 *   - While a number field is focused it shows its hint and a "Can't find …?"
 *     link that opens the sample-check help (onboarding-bank.js).
 *   - A valid routing number shows the bank it belongs to.
 *   - Next validates everything (messages from sd-bank.json); after that,
 *     fields re-check as they change. Valid → bank-account-info.html.
 *   - After a failed deposit (bank-summary.js) the page opens with the result:
 *     "no-match" marks the holder name, "unable" shows the red alert and marks
 *     every field.
 *
 * UK (?flow=uk, Figma "FPS - Account Details" 17977:18221 / 18869 / 18990,
 * errors 17977:20387 / 20465), US page and behaviour: the US sample check with
 * UK numbers (£, sort code, 8-digit account), no debit link; Account Type
 * Personal / Business, Account Holder First / Last Name (prefilled with the
 * payee), Sort Code (6 digits, shown 40-12-55, "This Sort Code is linked to …"),
 * Account Number (8) and Re-Enter Account Number. "Can't find …?" shows on focus
 * and opens the US help dialog with UK texts. Texts: src/data/sd-uk-bank.json.
 * TCDM-5306: Next runs Confirmation of Payee with the SX UK build (sx-uk-bank.js
 * SXUkBank.cop, TCDM-5266, Figma board 20476:105335): match → next step;
 * close match / no match / unable / unavailable / limit dialogs, 3 attempts.
 * Demo outcome: `?cop=<scenario>` only (without it the page resets to match). The SX "Demo: CoP
 * outcome" bar is removed here (Andrian 2026-12-10); SX keeps it.
 */
(function () {
  'use strict';

  var NEXT_URL = 'bank-account-info.html';
  var ASSETS = '../../assets/onboarding/';
  var UK = !!(window.OBFlow && window.OBFlow.isUK && window.OBFlow.isUK());
  var UK_DATA_PATH = '../../data/sd-uk-bank.json';

  function getState() {
    return window.SDOnboardingContext ? window.SDOnboardingContext.getState() : {};
  }
  function saveState(patch) {
    if (window.SDOnboardingContext) window.SDOnboardingContext.saveState(patch);
  }
  function esc(v) { return window.OBModal.escapeHtml(v); }
  function digits(v) { return String(v || '').replace(/\D/g, ''); }

  // ---- Markup --------------------------------------------------------------

  var RADIO = 'peer size-4 cursor-pointer appearance-none rounded-full border border-[#d1d5db] bg-white not-checked:hover:border-[#9ca3af] checked:border-transparent ' +
    'aria-invalid:border-[#ef4444] aria-invalid:not-checked:hover:border-[#f87171] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563eb]';

  function radio(value, label) {
    return '<label class="flex cursor-pointer items-center gap-2">' +
      '<span class="relative flex size-4 shrink-0">' +
        '<input type="radio" name="accountType" value="' + value + '" data-bank-type aria-invalid="false" aria-describedby="bank-type-error" class="' + RADIO + '">' +
        '<img src="' + ASSETS + 'radio-checked.svg" alt="" width="16" height="16" class="pointer-events-none absolute inset-0 hidden size-4 peer-checked:block">' +
      '</span>' +
      '<span class="text-sm leading-5 font-medium text-[#374151] dark:text-gray-300">' + label + '</span>' +
    '</label>';
  }

  /** A design-system text field; `help` adds the corner link and the focus hint. */
  function field(id, label, opts) {
    var F = window.OBField;
    opts = opts || {};
    return '<div data-bank-wrap="' + id + '" class="flex w-full flex-col">' +
      '<div class="relative z-[1] flex w-full flex-col gap-1">' +
        '<div class="flex items-start gap-1">' +
          '<label for="bank-' + id + '" class="' + F.LABEL + '">' + label + '</label>' +
          (opts.help ? '<button type="button" data-bank-help hidden class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded px-2 py-1 text-sm/5 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400 ml-auto">' + opts.help + '</button>' : '') +
        '</div>' +
        // Linked note tucks under the input: in dark the input is translucent, so give it the page colour underneath.
        '<div class="relative' + (opts.linked ? ' rounded-md dark:bg-gray-900' : '') + '">' +
          '<input id="bank-' + id + '" data-bank-field="' + id + '" data-ob-skeleton type="text"' +
            (opts.numeric ? ' inputmode="numeric"' : '') +
            ' autocomplete="' + (opts.autocomplete || 'off') + '" aria-invalid="false" aria-describedby="bank-' + id + '-hint bank-' + id + '-error" class="' + F.INPUT + '">' +
          F.errorIcon() +
        '</div>' +
        (opts.hint ? '<p id="bank-' + id + '-hint" data-bank-hint hidden class="' + F.HELPER + '">' + esc(opts.hint) + '</p>' : '') +
        '<p id="bank-' + id + '-error" data-bank-error class="hidden ' + F.ERROR_TEXT + '"></p>' +
      '</div>' +
      (opts.linked ? '<p data-bank-linked hidden class="-mt-2 rounded-md bg-[#f9fafb] dark:bg-gray-950/25 px-3 pt-5 pb-3 text-sm leading-5 text-[#374151] dark:text-gray-300"></p>' : '') +
    '</div>';
  }

  // ---- UK (Faster Payments) ---------------------------------------------------

  /** "401255" → "40-12-55" */
  function sortCodeText(v) {
    var d = digits(v).slice(0, 6);
    return [d.slice(0, 2), d.slice(2, 4), d.slice(4, 6)].filter(Boolean).join('-');
  }

  // The US sample check with UK numbers and callouts (OBBank.check opt-in).
  var UK_CHECK = {
    label: 'Sample cheque: the sort code is at the bottom left, the 8-digit account number just to its right',
    currency: '£',
    left: '00-12-34',
    right: '12345678',
    leftLabel: 'Sort Code',
    rightLabel: '8-Digit Account #',
    rightBracket: 72,
    leftAt: 'left-[22px]',
    rightAt: 'left-[102px]'
  };

  function initUK(data, uk) {
    var F = window.OBField;
    var B = window.OBBank;
    var msg = uk.messages;
    var state = getState();
    var saved = state.bankAccount || {};

    document.querySelector('[data-bank-check]').innerHTML = B.check(UK_CHECK);
    var debit = document.querySelector('a[href="debit-card-details.html"]');
    if (debit) debit.hidden = true;
    document.querySelector('[data-bank-notice]').innerHTML = B.notice('info', '', data.info);

    var fieldsEl = document.querySelector('[data-bank-fields]');
    fieldsEl.innerHTML =
      '<fieldset class="flex w-full flex-col gap-3">' +
        '<legend class="mb-3 ' + F.LABEL + '">Account Type</legend>' +
        '<div class="flex gap-6">' + uk.accountTypes.map(function (t) { return radio(t.value, t.label); }).join('') + '</div>' +
        '<p id="bank-type-error" data-bank-type-error class="hidden ' + F.ERROR_TEXT + '"></p>' +
      '</fieldset>' +
      field('firstName', 'Account Holder First Name', { autocomplete: 'given-name' }) +
      field('lastName', 'Account Holder Last Name', { autocomplete: 'family-name' }) +
      field('sortCode', 'Sort Code', { numeric: true, help: 'Can’t find sort code?', hint: uk.hints.sortCode, linked: true }) +
      field('account', 'Account Number', { numeric: true, help: 'Can’t find account number?', hint: uk.hints.account }) +
      field('verify', 'Re-Enter Account Number', { numeric: true });

    var types = Array.prototype.slice.call(fieldsEl.querySelectorAll('[data-bank-type]'));
    var typeError = fieldsEl.querySelector('[data-bank-type-error]');
    var el = {};
    ['firstName', 'lastName', 'sortCode', 'account', 'verify'].forEach(function (id) {
      el[id] = fieldsEl.querySelector('[data-bank-field="' + id + '"]');
    });
    function wrap(id) { return fieldsEl.querySelector('[data-bank-wrap="' + id + '"]'); }
    var submitted = false;

    function bankFor(code) { return uk.sortCodeBanks[digits(code)] || uk.defaultBank; }
    function sortCodeValid(v) { return /^\d{6}$/.test(digits(v)) && !/^0+$/.test(digits(v)); }
    // TODO(confirm): Figma's message says 1-17 digits; UK account numbers are 8, so 8 are required.
    function accountValid(v) { return /^\d{8}$/.test(v) && !/^0+$/.test(v); }
    function name(required) {
      return function (v) {
        if (!v) return required;
        if (!new RegExp(data.allowedPattern).test(v)) return data.allowedMessage;
        return '';
      };
    }
    var rules = {
      firstName: name(msg.firstNameRequired),
      lastName: name(msg.lastNameRequired),
      sortCode: function (v) { return !v ? msg.sortCodeRequired : (sortCodeValid(v) ? '' : msg.sortCodeInvalid); },
      account: function (v) { return !v ? msg.accountRequired : (accountValid(v) ? '' : msg.accountInvalid); },
      verify: function (v) {
        if (!v) return msg.accountRequired;
        if (!accountValid(v)) return msg.accountInvalid;
        return v === el.account.value.trim() ? '' : msg.accountMismatch;
      }
    };

    function setFieldError(id, on, message) {
      F.setError(el[id], on, wrap(id).querySelector('[data-bank-error]'), message);
      syncHelp(id);
    }
    function checkField(id) {
      var message = rules[id](el[id].value.trim());
      setFieldError(id, !!message, message);
      return !message;
    }
    function setTypeError(on, message) {
      types.forEach(function (t) { t.setAttribute('aria-invalid', on ? 'true' : 'false'); });
      typeError.textContent = message || '';
      typeError.classList.toggle('hidden', !message);
    }
    function checkType() {
      var ok = types.some(function (t) { return t.checked; });
      setTypeError(!ok, ok ? '' : msg.accountTypeRequired);
      return ok;
    }

    // Hint while focused, the "Can't find …?" link, and the bank a valid sort code belongs to.
    function syncHelp(id) {
      var w = wrap(id);
      var focused = document.activeElement === el[id];
      var hasError = el[id].getAttribute('aria-invalid') === 'true';
      var link = w.querySelector('[data-bank-help]');
      var hint = w.querySelector('[data-bank-hint]');
      var linked = w.querySelector('[data-bank-linked]');
      var v = el[id].value.trim();
      if (link) link.hidden = !focused;
      if (linked) {
        var show = sortCodeValid(v) && !hasError;
        linked.hidden = !show;
        if (show) linked.innerHTML = 'This Sort Code is linked to <span class="font-semibold">' + esc(bankFor(v)) + '</span>.';
      }
      if (hint) hint.hidden = !focused || hasError || (linked && !linked.hidden);
    }

    ['sortCode', 'account'].forEach(function (id) {
      var link = wrap(id).querySelector('[data-bank-help]');
      link.addEventListener('mousedown', function (event) { event.preventDefault(); });
      link.addEventListener('click', function () { B.openHelp(uk, UK_CHECK); });
    });

    var MAX = { account: 8, verify: 8 };
    Object.keys(el).forEach(function (id) {
      var input = el[id];
      input.addEventListener('input', function () {
        if (id === 'sortCode') input.value = sortCodeText(input.value);
        if (MAX[id]) input.value = digits(input.value).slice(0, MAX[id]);
        if (submitted) checkField(id);
        else if (input.getAttribute('aria-invalid') === 'true') setFieldError(id, false, '');
        if (id === 'account' && submitted && el.verify.value) checkField('verify');
        syncHelp(id);
      });
      input.addEventListener('focus', function () { syncHelp(id); });
      input.addEventListener('blur', function () { syncHelp(id); });
    });
    types.forEach(function (t) {
      t.addEventListener('change', function () { setTypeError(false, ''); });
    });

    function prefill(s) {
      var ctx = s.payableContext || {};
      var info = ctx.accountInformation || {};
      types.forEach(function (t) { t.checked = t.value === saved.accountType; });
      el.firstName.value = saved.firstName || info.firstName || '';
      el.lastName.value = saved.lastName || info.lastName || '';
      el.sortCode.value = sortCodeText(saved.sortCode || '');
      el.account.value = saved.account || '';
      el.verify.value = saved.account || '';
      Object.keys(el).forEach(syncHelp);
      var amountEl = document.querySelector('[data-bank-amount]');
      if (amountEl) amountEl.textContent = B.money(ctx.amount || s.amount, ctx.currency);
    }
    var ctx = window.SDOnboardingContext;
    var ready = Promise.resolve(ctx && ctx.bootstrap ? ctx.bootstrap() : state).then(function (s) { prefill(s || getState()); });

    document.getElementById('bank-form').addEventListener('submit', function (event) {
      event.preventDefault();
      submitted = true;
      var firstBad = null;
      if (!checkType()) firstBad = types[0];
      Object.keys(el).forEach(function (id) { if (!checkField(id) && !firstBad) firstBad = el[id]; });
      if (firstBad) {
        firstBad.focus();
        return;
      }
      var first = el.firstName.value.trim();
      var last = el.lastName.value.trim();
      var sortCode = digits(el.sortCode.value);
      var account = el.account.value.trim();
      var accountType = types.filter(function (t) { return t.checked; })[0].value;
      var bankAccount = {
          accountType: accountType,
          firstName: first,
          lastName: last,
          holder: (first + ' ' + last).trim(),
          sortCode: sortCode,
          account: account,
          bankName: bankFor(sortCode),
          accountHolderName: (first + ' ' + last).trim(),
          accountNumber: account
      };
      copNext = function () {
        saveState({ paymentMethod: 'bank-account', bankAccount: bankAccount });
        window.OBGo(NEXT_URL);
      };
      // Confirmation of Payee (the SX UK build) before the next step.
      if (window.SXUkBank && window.SXUkBank.cop) {
        window.SXUkBank.cop.run({ holder: bankAccount.holder, type: accountType, sortCode: sortCode, account: account });
      } else copNext();
    });

    // CoP dialogs; "Choose Another Method" goes back to Receive Payment.
    var copNext = null;
    if (window.SXUkBank && window.SXUkBank.cop) {
      // Without ?cop= the outcome is "match" (fresh attempts): SD has no bar to change a scenario stored by an
      // earlier visit (sessionStorage sx-uk-cop, shared with SX). ?cop=<scenario> still sets it for testers.
      if (!new URLSearchParams(window.location.search).get('cop')) {
        try { sessionStorage.setItem('sx-uk-cop', JSON.stringify({ scenario: 'match', attempts: 0, reference: '' })); } catch (e) { /* storage blocked */ }
      }
      window.SXUkBank.cop.start({
        fieldsEl: fieldsEl,
        nextBtn: document.querySelector('#bank-form [type="submit"]'),
        paymentHref: 'paywall.html',
        onVerified: function () { if (copNext) copNext(); }
      });
      // No demo bar in SD UK (Andrian 2026-12-10): start() adds it synchronously, so it is gone before the first paint.
      var copBar = document.getElementById('sxuk-cop-demo');
      if (copBar) copBar.remove();
    }

    return ready;
  }

  // ---- Page ----------------------------------------------------------------

  function init(data) {
    var F = window.OBField;
    var B = window.OBBank;
    var msg = data.messages;
    var state = getState();
    var saved = state.bankAccount || {};
    var verification = state.bankVerification || {};

    document.querySelector('[data-bank-check]').innerHTML = B.check();
    document.querySelector('[data-bank-notice]').innerHTML = verification.status === 'unable'
      ? B.notice('alert', data.unable.title, data.unable.text)
      : B.notice('info', '', data.info);

    var fieldsEl = document.querySelector('[data-bank-fields]');
    fieldsEl.innerHTML =
      '<fieldset class="flex w-full flex-col gap-3">' +
        '<legend class="mb-3 ' + F.LABEL + '">Account Type</legend>' +
        '<div class="flex gap-6">' + radio('checking', 'Checking') + radio('savings', 'Savings') + '</div>' +
        '<p id="bank-type-error" data-bank-type-error class="hidden ' + F.ERROR_TEXT + '"></p>' +
      '</fieldset>' +
      field('holder', 'Account Holder Name', { autocomplete: 'name' }) +
      field('routing', 'Routing Number', { numeric: true, help: 'Can’t find routing number?', hint: data.hints.routing, linked: true }) +
      field('account', 'Account Number', { numeric: true, help: 'Can’t find account number?', hint: data.hints.account }) +
      field('verify', 'Verify Account Number', { numeric: true });

    var types = Array.prototype.slice.call(fieldsEl.querySelectorAll('[data-bank-type]'));
    var typeError = fieldsEl.querySelector('[data-bank-type-error]');
    var el = {};
    ['holder', 'routing', 'account', 'verify'].forEach(function (id) {
      el[id] = fieldsEl.querySelector('[data-bank-field="' + id + '"]');
    });
    function wrap(id) { return fieldsEl.querySelector('[data-bank-wrap="' + id + '"]'); }
    var submitted = false;

    // ---- Rules
    function bankFor(routing) { return data.routingBanks[routing] || data.defaultBank; }
    function routingValid(v) { return /^\d{9}$/.test(v) && !/^0+$/.test(v); }
    function accountValid(v) { return /^\d{1,17}$/.test(v) && !/^0+$/.test(v); }

    var rules = {
      holder: function (v) {
        if (!v) return msg.holderRequired;
        if (!new RegExp(data.allowedPattern).test(v)) return data.allowedMessage;
        return '';
      },
      routing: function (v) { return !v ? msg.routingRequired : (routingValid(v) ? '' : msg.routingInvalid); },
      account: function (v) { return !v ? msg.accountRequired : (accountValid(v) ? '' : msg.accountInvalid); },
      verify: function (v) {
        if (!v) return msg.accountRequired;
        if (!accountValid(v)) return msg.accountInvalid;
        return v === el.account.value.trim() ? '' : msg.accountMismatch;
      }
    };

    function setFieldError(id, on, message) {
      F.setError(el[id], on, wrap(id).querySelector('[data-bank-error]'), message);
      syncHelp(id);
    }
    function checkField(id) {
      var message = rules[id](el[id].value.trim());
      setFieldError(id, !!message, message);
      return !message;
    }
    function setTypeError(on, message) {
      types.forEach(function (t) { t.setAttribute('aria-invalid', on ? 'true' : 'false'); });
      typeError.textContent = message || '';
      typeError.classList.toggle('hidden', !message);
    }
    function checkType() {
      var ok = types.some(function (t) { return t.checked; });
      setTypeError(!ok, ok ? '' : msg.accountTypeRequired);
      return ok;
    }

    // ---- Hint, help link and linked bank
    function syncHelp(id) {
      var w = wrap(id);
      var focused = document.activeElement === el[id];
      var hasError = el[id].getAttribute('aria-invalid') === 'true';
      var link = w.querySelector('[data-bank-help]');
      var hint = w.querySelector('[data-bank-hint]');
      var linked = w.querySelector('[data-bank-linked]');
      var v = el[id].value.trim();
      if (link) link.hidden = !focused;
      if (linked) {
        var show = routingValid(v) && !hasError;
        linked.hidden = !show;
        if (show) linked.innerHTML = 'This routing number is linked to <span class="font-semibold">' + esc(bankFor(v)) + '</span>.';
      }
      if (hint) hint.hidden = !focused || hasError || (linked && !linked.hidden);
    }

    ['routing', 'account'].forEach(function (id) {
      var link = wrap(id).querySelector('[data-bank-help]');
      // Keep focus in the field so the link doesn't vanish before the click.
      link.addEventListener('mousedown', function (event) { event.preventDefault(); });
      link.addEventListener('click', function () { B.openHelp(data); });
    });

    // ---- Typing
    var MAX = { routing: 9, account: 17, verify: 17 };
    Object.keys(el).forEach(function (id) {
      var input = el[id];
      input.addEventListener('input', function () {
        if (MAX[id]) input.value = digits(input.value).slice(0, MAX[id]);
        // A server-side result no longer applies once the field changes.
        if (submitted || input.getAttribute('aria-invalid') === 'true') {
          if (submitted) checkField(id);
          else setFieldError(id, false, '');
        }
        if (id === 'account' && submitted && el.verify.value) checkField('verify');
        syncHelp(id);
      });
      input.addEventListener('focus', function () { syncHelp(id); });
      input.addEventListener('blur', function () { syncHelp(id); });
    });
    types.forEach(function (t) {
      t.addEventListener('change', function () { setTypeError(false, ''); });
    });

    // ---- Prefill
    function prefill(s) {
      var ctx = s.payableContext || {};
      types.forEach(function (t) { t.checked = t.value === saved.accountType; });
      el.holder.value = saved.holder || B.payeeName(s);
      el.routing.value = saved.routing || '';
      el.account.value = saved.account || '';
      el.verify.value = saved.account || '';
      Object.keys(el).forEach(syncHelp);
      var amountEl = document.querySelector('[data-bank-amount]');
      if (amountEl) amountEl.textContent = B.money(ctx.amount || s.amount, ctx.currency);

      // Result of the last deposit attempt.
      if (verification.status === 'no-match') setFieldError('holder', true, msg.noMatch);
      if (verification.status === 'unable') {
        setTypeError(true, '');
        Object.keys(el).forEach(function (id) { setFieldError(id, true, ''); });
      }
    }
    var ctx = window.SDOnboardingContext;
    var ready = Promise.resolve(ctx && ctx.bootstrap ? ctx.bootstrap() : state).then(function (s) { prefill(s || getState()); });

    // ---- Next
    document.getElementById('bank-form').addEventListener('submit', function (event) {
      event.preventDefault();
      submitted = true;
      var firstBad = null;
      if (!checkType()) firstBad = types[0];
      Object.keys(el).forEach(function (id) { if (!checkField(id) && !firstBad) firstBad = el[id]; });
      if (firstBad) {
        firstBad.focus();
        return;
      }
      var routing = el.routing.value.trim();
      var holder = el.holder.value.trim();
      var account = el.account.value.trim();
      saveState({
        paymentMethod: 'bank-account',
        bankAccount: {
          accountType: types.filter(function (t) { return t.checked; })[0].value,
          holder: holder,
          routing: routing,
          account: account,
          bankName: bankFor(routing),
          // Names complete.html reads.
          accountHolderName: holder,
          accountNumber: account
        },
        // The details changed: the last result no longer applies (attempts stay).
        bankVerification: { attempts: verification.attempts || 0 }
      });
      window.OBGo(NEXT_URL);
    });

    return ready;
  }

  document.addEventListener('DOMContentLoaded', function () {
    // The form is built from data: the page skeleton waits for it.
    var ready = UK
      ? Promise.all([
        window.OBBank.load(),
        window.OBModal.loadJson(UK_DATA_PATH, ['sortCodeBanks', 'accountTypes', 'hints', 'messages', 'help'])
      ]).then(function (all) {
        if (all[0] && all[1]) return initUK(all[0], all[1]);
        document.querySelector('[data-bank-fields]').textContent = 'The form is unavailable right now. Please try again later.';
      })
      : window.OBBank.load().then(function (data) {
        if (data) return init(data);
        document.querySelector('[data-bank-fields]').textContent = 'The form is unavailable right now. Please try again later.';
      });
    if (window.OnboardingTransitions && window.OnboardingTransitions.waitFor) window.OnboardingTransitions.waitFor(ready);
  });
})();
