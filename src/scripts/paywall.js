/**
 * paywall.js
 * Step 4 "Receive Payment" (Figma "4. Receive Payment", node 19484:89366).
 *
 *   - Fills the payment card (amount split into dollars / cents, sender).
 *   - Message and Expiration chips open their dialogs (shared OBModal shell);
 *     the Contact Us / Full details chip opens OBContact via [data-ob-contact].
 *   - Renders the payment methods from src/data/sd-payment.json; choosing one
 *     records it in the onboarding session and moves to its screen.
 */
(function () {
  'use strict';

  // UK (?flow=uk, Figma 17977:17172): bank only, "Funds expected instantly" (src/data/sd-uk-payment.json).
  var UK = !!(window.OBFlow && window.OBFlow.isUK && window.OBFlow.isUK());
  var DATA_PATH = UK ? '../../data/sd-uk-payment.json' : '../../data/sd-payment.json';
  var ASSETS = '../../assets/onboarding/';

  // UK demo "Receive Payment scenario" (sd-uk-scenario.js): which methods are offered. `?methods=both|vc-only|bank-only|vc|bank`
  // (vc-only / bank-only = the other row is not listed at all, Figma "🇬🇧 UK Virtual Card" 4.0, Andrian 2026-12-16;
  // vc / bank = the other row is shown disabled), kept in the session state (`ukPayMethods`).
  // Value → the method id it removes (UK_HIDDEN) or disables.
  var UK_METHODS = { both: null, 'vc-only': 'bank-account', 'bank-only': 'instant-virtual-card', vc: 'bank-account', bank: 'instant-virtual-card' };
  var UK_HIDDEN = { 'vc-only': true, 'bank-only': true };
  var UK_METHOD_LABELS = { both: 'Both methods', 'vc-only': 'VC only', 'bank-only': 'Bank only', vc: 'Bank disabled', bank: 'VC disabled' };

  function ukMethods() {
    // Not in payableContext: bootstrap() rebuilds that from the payment data.
    var ctx = window.SDOnboardingContext;
    var saved = ctx ? ctx.getState().ukPayMethods : null;
    var param = new URLSearchParams(window.location.search).get('methods');
    if (param && UK_METHODS.hasOwnProperty(param)) {
      if (ctx && saved !== param) ctx.saveState({ ukPayMethods: param });
      return param;
    }
    return UK_METHODS.hasOwnProperty(saved) ? saved : 'both';
  }

  function mountUkScenario(mode) {
    window.SDUkScenario.mount({
      id: 'pay',
      title: 'Receive Payment scenario',
      label: UK_METHOD_LABELS[mode],
      // "Single method" is part of the same choice (one radio group): picking there clears "Payment methods" and back.
      sections: [
        { name: 'methods', title: 'Payment methods', options: [['both', 'Both'], ['vc', 'Bank disabled'], ['bank', 'VC disabled']], value: mode },
        { name: 'single', group: 'methods', title: 'Single method', options: [['vc-only', 'VC only'], ['bank-only', 'Bank only']], value: mode }
      ],
      onChange: function (v) {
        var ctx = window.SDOnboardingContext;
        if (ctx) ctx.saveState({ ukPayMethods: v.methods });
        var url = new URL(window.location.href);
        url.searchParams.set('methods', v.methods);
        url.hash = '';
        window.location.replace(url.toString());
      }
    });
  }

  function validateData(data, requiredFields) {
    if (!data) return false;
    return requiredFields.every(function (field) { return data[field] != null; });
  }

  function saveState(patch) {
    if (window.SDOnboardingContext) window.SDOnboardingContext.saveState(patch);
  }

  /** 487 → { integer: "$487", decimal: ".00" } */
  function amountParts(value, currency) {
    var amount = Number(value || 0);
    try {
      var text = new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || 'USD' }).format(amount);
      var m = text.match(/^(.*?)(\.\d{2})$/);
      if (m) return { integer: m[1], decimal: m[2] };
    } catch (error) { /* fall through */ }
    var fixed = amount.toFixed(2).split('.');
    return { integer: '$' + fixed[0], decimal: '.' + fixed[1] };
  }

  /** "2026-11-09" → "November 9, 2026" (en-GB: "9 November 2026") */
  function longDate(iso, locale) {
    var d = new Date(iso + 'T00:00:00');
    if (isNaN(d)) return iso;
    return d.toLocaleDateString(locale || 'en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  }

  /** Message / Expiration dialogs: icon, heading, text and an OK button. */
  function infoDialog(icon, title, bodyHtml) {
    var M = window.OBModal;
    M.open(
      '<div class="flex flex-col items-center gap-6 px-6 pb-6">' +
        '<div class="flex w-full flex-col items-center gap-4">' +
          M.illustration(icon, 'bg-blue-50 dark:bg-blue-500/10') +
          '<div class="flex w-full flex-col items-center gap-2 text-center">' +
            '<h2 id="pay-dialog-title" class="text-lg leading-6 font-medium text-gray-900 dark:text-white">' + M.escapeHtml(title) + '</h2>' +
            bodyHtml +
          '</div>' +
        '</div>' +
      '</div>',
      'pay-dialog-title',
      { footer: '<div class="flex flex-col px-6 pb-6"><button type="button" data-ob-modal-close class="' + M.PRIMARY_BUTTON + '">OK</button></div>' }
    );
  }

  function methodMarkup(method, i, disabled) {
    var esc = window.OBModal.escapeHtml;
    // On hover/focus the arrow nudges right (as in the previous version) and
    // darkens slightly: #9ca3af → about #7d828c.
    var chevron = '<img src="' + ASSETS + 'icon-chevron-right-gray.svg" alt="" width="20" height="20" ' +
      'class="size-5 shrink-0 transition duration-200 ease-out group-hover:translate-x-1 group-hover:brightness-[0.8] ' +
      'group-focus-visible:translate-x-1 group-focus-visible:brightness-[0.8] motion-reduce:transition-none">';
    var cls = 'group flex w-full cursor-pointer items-center gap-4 rounded-lg border border-gray-200 dark:border-white/10 bg-white dark:bg-gray-900 p-3 text-left hover:bg-gray-50 dark:hover:bg-white/5 ' +
      'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400';
    if (method.compact) {
      return '<li><button type="button" data-pay-method="' + i + '" class="' + cls + '">' +
        '<span class="flex min-w-0 flex-1 flex-wrap gap-x-1.5 text-xs leading-4">' +
          '<span data-ob-skeleton class="font-semibold text-gray-900 dark:text-white">' + esc(method.label) + '</span>' +
          '<span data-ob-skeleton class="text-gray-500 dark:text-gray-400">' + esc(method.detail) + '</span>' +
        '</span>' + chevron + '</button></li>';
    }
    // Disabled (UK demo, Figma 21081:69196): the row at 60% opacity, gray icon, no chevron; not a button, so it
    // can't be clicked or focused.
    var open = disabled
      ? '<li><div role="button" aria-disabled="true" data-pay-method-disabled class="flex w-full cursor-not-allowed items-center gap-4 rounded-lg border border-gray-200 bg-white p-3 text-left opacity-60 dark:border-white/10 dark:bg-gray-900">'
      : '<li><button type="button" data-pay-method="' + i + '" class="' + cls + '">';
    return open +
      '<span class="flex min-w-0 flex-1 items-center gap-3">' +
        '<span data-ob-skeleton class="flex size-8 shrink-0 items-center justify-center rounded-md bg-gray-50 dark:bg-white/5">' +
          '<img src="' + ASSETS + (disabled ? method.icon.replace(/\.svg$/, '-gray.svg') : method.icon) + '" alt="" width="24" height="24" class="size-6">' +
        '</span>' +
        '<span class="flex min-w-0 flex-col items-start gap-0.5">' +
          '<span data-ob-skeleton class="text-sm leading-5 font-semibold text-gray-900 dark:text-white">' + esc(method.label) + '</span>' +
          '<span data-ob-skeleton class="text-xs leading-4 text-gray-500 dark:text-gray-400">' + esc(method.detail) + '</span>' +
        '</span>' +
      '</span>' + (disabled ? '</div></li>' : chevron + '</button></li>');
  }

  function init(data) {
    var M = window.OBModal;
    var list = document.querySelector('[data-pay-methods]');
    var off = null;
    var hidden = false;
    if (UK && window.SDUkScenario) {
      var mode = ukMethods();
      off = UK_METHODS[mode];
      hidden = !!UK_HIDDEN[mode];
      mountUkScenario(mode);
    }
    // The index stays the one in data.methods (the click handler reads it), also when a row is left out.
    list.innerHTML = data.methods.map(function (method, i) { return hidden && method.id === off ? '' : methodMarkup(method, i, method.id === off); }).join('');

    list.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-pay-method]');
      if (!btn) return;
      var method = data.methods[Number(btn.getAttribute('data-pay-method'))];
      saveState(Object.assign({ paymentMethod: method.id }, method.state || {}));
      window.OBGo(method.href);
    });

    document.querySelector('[data-pay-chip="message"]').addEventListener('click', function () {
      infoDialog('icon-chat-alt-lined.svg', data.message.title,
        '<p class="text-sm leading-5 text-gray-500 dark:text-gray-400">' + M.escapeHtml(data.message.body) + '</p>');
    });

    document.querySelector('[data-pay-chip="expiration"]').addEventListener('click', function () {
      infoDialog('icon-calendar-lined.svg', 'Expiration',
        '<p class="text-sm leading-5 text-gray-500 dark:text-gray-400">This payment will be available for disbursement to your desired payment method until the date listed below. Funds will not be available after this day.</p>' +
        '<p class="text-sm leading-5 font-medium text-gray-900 dark:text-white">Expiration Date: ' + M.escapeHtml(longDate(data.expirationDate, data.dateLocale)) + '</p>');
    });

    // Amount and sender from the payment context.
    var ctx = window.SDOnboardingContext;
    Promise.resolve(ctx && ctx.bootstrap ? ctx.bootstrap() : null).then(function (state) {
      var payable = (state && state.payableContext) || {};
      var parts = amountParts(payable.amount || (state && state.amount), payable.currency);
      document.querySelector('[data-pay-integer]').textContent = parts.integer;
      document.querySelector('[data-pay-decimal]').textContent = parts.decimal;
      document.querySelector('[data-pay-sender]').textContent = payable.senderName || M.clientName();
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    // The methods list is built from data: the page skeleton waits for it.
    var ready = fetch(DATA_PATH, { cache: 'no-cache' })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (!validateData(data, ['message', 'expirationDate', 'methods'])) throw new Error('sd-payment.json is missing fields');
        init(data);
      })
      .catch(function (error) {
        console.error('[payment]', error);
        var list = document.querySelector('[data-pay-methods]');
        if (list) list.innerHTML = '<li class="text-sm text-gray-500 dark:text-gray-400">Payment methods are unavailable right now. Please try again later.</li>';
      });
    if (window.OnboardingTransitions && window.OnboardingTransitions.waitFor) window.OnboardingTransitions.waitFor(ready);
  });
})();
