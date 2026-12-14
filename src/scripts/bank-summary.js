/**
 * bank-summary.js
 * Send to my Bank Account · Summary, "One Final Step" (Figma node 19555:80882).
 *
 *   - Bank details (holder, routing, account) with the verify reminder — or,
 *     after a failed attempt, "Final attempt, review your details carefully"
 *     (node 21226:91915) — then address and contact, each with an Edit link.
 *   - "I want my money faster!" offers the Virtual Card or a debit card
 *     (onboarding-faster.js).
 *   - Consents: onboarding-consents.js. "Deposit $…" unlocks once all are
 *     accepted, opens "Sign to authorize payment" (onboarding-sign.js) and
 *     then runs the prototype verification (onboarding-bank.js):
 *       ok        → bank-submitted.html
 *       failed    → back to bank-details.html with the result, until the
 *                   attempts run out → payment-closed.html (revoked)
 *
 * UK (?flow=uk): the US page with UK data — Processing Time Instant, no "money
 * faster" offer; groups Full Name, Sort Code, Account Number | Billing Address,
 * Date of Birth, NIN (ending in …) | Contact Info, each with Edit; the US consents (OBConsents)
 * with the UK Terms of Use and Privacy Policy; "Deposit £…" opens the US "Sign to authorize payment"
 * dialog (OBSign), then bank-submitted.html. The UK account check (Confirmation of Payee) runs
 * on bank-details.html (bank-details.js, SXUkBank.cop); the UK Figma draws its dialogs over this page.
 */
(function () {
  'use strict';

  var DETAILS_URL = 'bank-details.html';
  var INFO_URL = 'bank-account-info.html';
  var DONE_URL = 'bank-submitted.html';
  var REVOKED_URL = 'payment-closed.html';
  var UK = !!(window.OBFlow && window.OBFlow.isUK && window.OBFlow.isUK());
  var UK_DATA_PATH = '../../data/sd-uk-bank.json';

  function getState() {
    return window.SDOnboardingContext ? window.SDOnboardingContext.getState() : {};
  }
  function saveState(patch) {
    if (window.SDOnboardingContext) window.SDOnboardingContext.saveState(patch);
  }
  function esc(v) { return window.OBModal.escapeHtml(v); }

  function stateCode(name, codes) {
    for (var code in codes) if (codes[code] === name) return code;
    return name;
  }

  // ---- Details ---------------------------------------------------------------

  function item(label, lines) {
    return '<div class="flex flex-col">' +
      '<p class="text-xs leading-4 font-medium text-[#6b7280] dark:text-gray-400">' + esc(label) + '</p>' +
      lines.filter(Boolean).map(function (l) { return '<p class="text-base leading-6 break-words text-[#111827] dark:text-white"><span data-ob-skeleton>' + esc(l) + '</span></p>'; }).join('') +
    '</div>';
  }

  function edit(href, what) {
    // UK only (US unchanged, Andrian): relative keeps the absolute sr-only label inside the scrolling panel (else it extends the document).
    return '<a href="' + href + '" class="' + (UK ? 'relative ' : '') + 'inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded px-2 py-1 text-sm/5 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400 shrink-0">Edit<span class="sr-only"> ' + what + '</span></a>';
  }

  function group(items, href, what, extra) {
    return '<div class="flex flex-col gap-4 rounded-lg bg-[#f9fafb] dark:bg-white/5 p-6">' +
      '<div class="flex items-center gap-4">' +
        '<div class="flex min-w-0 flex-1 flex-col gap-4">' + items + '</div>' +
        edit(href, what) +
      '</div>' +
      (extra ? '<div>' + extra + '</div>' : '') +
    '</div>';
  }

  // ---- UK ----------------------------------------------------------------------

  function initUK(data, uk) {
    var B = window.OBBank;
    var state = getState();
    var bank = state.bankAccount;
    var info = state.bankAccountInfo;
    if (!bank || !bank.sortCode) { window.location.replace(DETAILS_URL); return; }
    if (!info || !info.postcode) { window.location.replace(INFO_URL); return; }
    var submitBtn = document.querySelector('[data-bks-submit]');
    var sort = String(bank.sortCode).replace(/\D/g, '');

    // Processing time: Instant (green), no "money faster" offer.
    var badge = document.querySelector('[data-bks-faster]').previousElementSibling.querySelector('.bg-\\[\\#f59e0b\\]');
    if (badge) {
      badge.classList.replace('bg-[#f59e0b]', 'bg-emerald-500');
      badge.lastChild.textContent = uk.finalCopy.processingTime;
    }
    document.querySelector('[data-bks-faster]').hidden = true;

    document.querySelector('[data-bks-groups]').innerHTML =
      group(
        item('Full Name', [bank.holder || [bank.firstName, bank.lastName].filter(Boolean).join(' ')]) +
        item('Sort Code', [sort.slice(0, 2) + '-' + sort.slice(2, 4) + '-' + sort.slice(4, 6)]) +
        item('Account Number', [bank.account]),
        DETAILS_URL, 'bank details',
        B.notice('info', '', data.info)
      ) +
      group(
        item('Billing Address', [
          info.address1 + (info.address2 ? ' ' + info.address2 : ''),
          info.city + ' ' + info.postcode
        ]) +
        item('Date of Birth', [info.dob]) +
        item('National Insurance Number (NIN)', ['ending in ' + String(info.nin || '').slice(-4)]),
        INFO_URL + '#address', 'address'
      ) +
      group(item('Contact Info', [info.phone, info.email]), INFO_URL + '#contact', 'contact info');

    // Consents as in the US (OBConsents: Review → agreement dialog → tick), UK texts, no E-Sign Consent.
    window.OBConsents.mount(document.querySelector('[data-bks-consents]'), uk.agreements, {
      stateKey: 'bankConsents',
      documentScroll: true,
      scrollToEnd: true,
      onChange: function (all) { submitBtn.disabled = !all; }
    });

    var ctx = window.SDOnboardingContext;
    var ready = Promise.resolve(ctx && ctx.bootstrap ? ctx.bootstrap() : state).then(function (s) {
      s = s || state;
      var payable = s.payableContext || {};
      var amount = B.money(payable.amount || s.amount, payable.currency);
      var m = amount.match(/^(.*?)(\.\d{2})$/) || [amount, amount, ''];
      document.querySelector('[data-bks-integer]').textContent = m[1];
      document.querySelector('[data-bks-decimal]').textContent = m[2];
      document.querySelector('[data-bks-deposit-amount]').textContent = amount;
    });

    submitBtn.addEventListener('click', function () {
      if (submitBtn.disabled) return;
      // Signed as in the US (OBSign), but "Your Full Name" starts empty: the payee types it (Andrian 2026-12-10).
      window.OBSign.open({
        name: '',
        allowedPattern: data.allowedPattern,
        allowedMessage: data.allowedMessage,
        onSigned: function (signature) {
          saveState({
            paymentMethod: 'bank-account',
            bankSignature: { method: signature.method, name: signature.name || '', signedAt: new Date().toISOString() },
            bankVerification: { attempts: 0, status: 'ok' }
          });
          window.OBGo(DONE_URL);
        }
      });
    });

    return ready;
  }

  // ---- Page ------------------------------------------------------------------

  function init(data) {
    var B = window.OBBank;
    var state = getState();
    var bank = state.bankAccount;
    var info = state.bankAccountInfo;
    if (!bank) { window.location.replace(DETAILS_URL); return; }
    if (!info) { window.location.replace(INFO_URL); return; }
    var verification = state.bankVerification || {};
    var finalAttempt = (verification.attempts || 0) >= data.maxAttempts - 1;
    var submitBtn = document.querySelector('[data-bks-submit]');

    // Details
    var ssnDigits = String(info.ssn || '').replace(/\D/g, '');
    document.querySelector('[data-bks-groups]').innerHTML =
      group(
        item('Full Name', [bank.holder]) + item('Routing Number', [bank.routing]) + item('Account Number', [bank.account]),
        DETAILS_URL, 'bank details',
        finalAttempt ? B.notice('final', data.finalAttempt, data.info) : B.notice('info', '', data.info)
      ) +
      group(
        item('Billing Address', [
          info.address1 + (info.address2 ? ' ' + info.address2 : ''),
          info.city + ' ' + stateCode(info.state, data.stateCodes) + ' ' + info.zip
        ]) +
        item('Date of Birth', [info.dob]) +
        item('SSN (Social Security Number)', ['ending in ' + ssnDigits.slice(-4)]),
        INFO_URL + '#address', 'address'
      ) +
      group(item('Contact Info', [info.phone, info.email]), INFO_URL + '#contact', 'contact info');

    // Amount
    var ctx = window.SDOnboardingContext;
    var ready = Promise.resolve(ctx && ctx.bootstrap ? ctx.bootstrap() : state).then(function (s) {
      s = s || state;
      var payable = s.payableContext || {};
      var amount = B.money(payable.amount || s.amount, payable.currency);
      var m = amount.match(/^(.*?)(\.\d{2})$/) || [amount, amount, ''];
      document.querySelector('[data-bks-integer]').textContent = m[1];
      document.querySelector('[data-bks-decimal]').textContent = m[2];
      document.querySelector('[data-bks-deposit-amount]').textContent = amount;
    });

    window.OBConsents.mount(document.querySelector('[data-bks-consents]'), data.agreements, {
      stateKey: 'bankConsents',
      documentScroll: true,
      scrollToEnd: true,
      onChange: function (all) { submitBtn.disabled = !all; }
    });

    document.querySelector('[data-bks-faster]').addEventListener('click', function () { window.OBFaster.open(); });

    // Deposit → sign to authorize → verify the account (prototype rules in
    // onboarding-bank.js) → next step.
    function deposit(signature) {
      saveState({ bankSignature: { method: signature.method, name: signature.name || '', signedAt: new Date().toISOString() } });
      var current = getState();
      var result = B.verify(data, current);
      if (result === 'ok') {
        saveState({ paymentMethod: 'bank-account', bankVerification: { attempts: verification.attempts || 0, status: 'ok' } });
        window.OBGo(DONE_URL);
        return;
      }
      var attempts = (verification.attempts || 0) + 1;
      if (attempts >= data.maxAttempts) {
        saveState({ bankVerification: { attempts: attempts, status: result }, revokedReason: 'Exhausted attempts to verify bank account' });
        window.OBGo(REVOKED_URL);
        return;
      }
      saveState({ bankVerification: { attempts: attempts, status: result } });
      window.OBGo(DETAILS_URL);
    }

    submitBtn.addEventListener('click', function () {
      if (submitBtn.disabled) return;
      window.OBSign.open({
        name: bank.holder,
        allowedPattern: data.allowedPattern,
        allowedMessage: data.allowedMessage,
        onSigned: deposit
      });
    });

    return ready;
  }

  document.addEventListener('DOMContentLoaded', function () {
    // Details and consents are built from data: the page skeleton waits for them.
    var ready = UK
      ? Promise.all([
        window.OBBank.load(),
        window.OBModal.loadJson(UK_DATA_PATH, ['accountInfo', 'agreements', 'finalCopy'])
      ]).then(function (all) {
        if (all[0] && all[1]) return initUK(all[0], all[1]);
      })
      : window.OBBank.load().then(function (data) {
        if (data) return init(data);
      });
    if (window.OnboardingTransitions && window.OnboardingTransitions.waitFor) window.OnboardingTransitions.waitFor(ready);
  });
})();
