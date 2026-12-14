/**
 * onboarding-vc-how.js
 * "How This Works" sample Virtual Card dialog, shared by the account form
 * ("How This Works") and the Card Created receipt ("How to Use This Card").
 *
 *   OBVirtualCardHow.open(data)   // data = src/data/sd-virtual-card.json
 *   OBVirtualCardHow.open(data, opts)   // opt-in (UK, sd-uk-vcard.js); without opts nothing changes:
 *     opts.sampleExp  Canada sample card (SX CA TCDM-5285): "EXP: MM/YY", no "debit"
 *     opts.wallet     false: no "Digital Wallet" row (Canada Figma 17154:8427)
 *     opts.terms      the agreement Terms & Conditions opens (default data.agreements[0])
 *     opts.currency   the sample card's currency symbol (default "$")
 *     opts.generic    UK (TCDM-5306, Figma 19555:31189 style): the US sample card with "£", no "debit",
 *                     "EXP." instead of "VALID THRU", "CARDHOLDER NAME", no Mastercard logo, so no Trademark
 *                     Disclaimer (there is no logo to disclaim); the US title
 *
 * Terms & Conditions in the footer opens data.agreements[0].
 */
window.OBVirtualCardHow = (function () {
  'use strict';

  var ASSETS = '../../assets/onboarding/';
  function esc(v) { return window.OBModal.escapeHtml(v); }

  /** `uk` (opts.generic): the US card with "£", no "debit", "EXP." for "VALID THRU", "CARDHOLDER NAME", no network logo. */
  function sampleCard(exp, symbol, uk) {
    var pill = '<span class="block h-full min-w-0 flex-1 rounded-full bg-white/20"></span>';
    var dash = '<span class="block h-0.5 w-[7px] shrink-0 bg-white"></span>';
    return '<div aria-label="Sample Virtual Card" role="img" class="flex h-[178px] w-[280px] items-center justify-center rounded-lg bg-gradient-to-b from-[#1e326f] to-[#090c38] drop-shadow-[-3px_20px_12.5px_rgba(0,0,0,0.1)]">' +
      '<div class="relative h-[145.7px] w-[248.26px]">' +
        '<img src="' + ASSETS + 'vc-cvc.svg" alt="" width="53.4753" height="13.0233" class="absolute top-0 left-[194.78px]">' +
        '<div class="absolute top-[24.72px] left-[-0.28px] flex items-center gap-[5px]"><span class="text-xl leading-8 font-semibold text-white">' + esc(symbol || '$') + '</span><span class="block h-[18px] w-[101px] rounded-full bg-white/20"></span></div>' +
        (exp || uk ? '' : '<span class="absolute inset-[31.57%_0.42%_62.17%_85.66%]"><img src="' + ASSETS + 'vc-debit.svg" alt="" class="block size-full max-w-none"></span>') +
        '<div class="absolute top-[63.98px] left-0 flex h-[17.09px] w-[205.93px] items-center gap-1">' + pill + dash + pill + dash + pill + dash + pill + '</div>' +
        (uk
          ? '<div class="absolute top-[93.98px] left-[75.72px] flex h-[14.78px] w-[64.63px] items-center justify-end gap-1.5"><span class="font-[\'Roboto_Mono\',ui-monospace,monospace] text-[10px] leading-none font-semibold text-white">EXP.</span><span class="block h-[13.84px] w-[34.19px] rounded-full bg-white/20"></span></div>'
          : exp
          ? '<span class="absolute top-[93.98px] left-[75.72px] text-xs leading-4 font-medium text-white">EXP: MM/YY</span>'
          : '<img src="' + ASSETS + 'vc-valid-thru.svg" alt="" width="64.6315" height="14.7791" class="absolute top-[93.98px] left-[75.72px]">') +
        // UK: "CARDHOLDER NAME" as text, sized to the US "CARD HOLDER" artwork (8.3px caps, 6.8px per character).
        (uk
          ? '<span class="absolute top-[130.6px] left-[0.47px] font-[\'Roboto_Mono\',ui-monospace,monospace] text-[11.3px] leading-none font-semibold whitespace-nowrap text-white">CARDHOLDER NAME</span>'
          : '<img src="' + ASSETS + 'vc-card-holder.svg" alt="" width="74.5705" height="8.33507" class="absolute top-[132.13px] left-[0.47px]">') +
        (uk ? '' : '<img src="' + ASSETS + 'vc-mastercard.svg" alt="" width="42.0662" height="26" class="absolute top-[119.85px] left-[206.13px]">') +
      '</div>' +
    '</div>';
  }

  function bullet(strong, rest) {
    return '<li><span class="font-semibold text-gray-900 dark:text-white">' + strong + '</span> ' + rest + '</li>';
  }

  function open(data, opts) {
    opts = opts || {};
    var M = window.OBModal;
    var backdrop = M.open(
      '<div class="flex flex-col items-center gap-4 px-6 pt-6 pb-4">' +
        '<div class="flex flex-col items-center gap-3 text-center">' +
          '<p class="text-sm leading-5 text-gray-500 dark:text-gray-400">Here’s a Sample</p>' +
          '<h2 id="vc-how-title" class="text-3xl leading-9 text-gray-900 dark:text-white">Virtual Card</h2>' +
        '</div>' +
        (opts.generic ? sampleCard(false, '£', true) : sampleCard(opts.sampleExp, opts.currency)) +
        (opts.generic ? '' : '<button type="button" data-vc-trademark aria-expanded="false" class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded px-1.5 py-0.5 text-xs/4 text-gray-700 hover:bg-gray-100 hover:text-gray-800 disabled:text-gray-500 disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white dark:disabled:text-gray-400 dark:disabled:hover:bg-transparent -my-1.5">' +
          '<img src="' + ASSETS + 'icon-info-mini.svg" alt="" width="14" height="14" class="size-3.5">Trademark Disclaimer' +
        '</button>' +
        '<p data-vc-trademark-text class="hidden text-center text-xs leading-4 text-gray-500 dark:text-gray-400">Mastercard and the circles design are registered trademarks of Mastercard International Incorporated. The card shown is a sample; your card details will differ.</p>') +
        '<div class="flex w-full flex-col gap-4 text-left">' +
          (opts.wallet === false ? '' :
          '<div class="flex flex-col items-center gap-4">' +
            '<p class="text-base leading-5 text-gray-900 dark:text-white">Digital Wallet:</p>' +
            '<p class="flex items-center gap-1.5 rounded-md border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/5 px-3.5 py-2 text-sm leading-5 font-medium text-gray-500 dark:text-gray-400">' +
              '<img src="' + ASSETS + 'icon-face-frown.svg" alt="" width="24" height="24" class="size-6">Currently not supported</p>' +
          '</div>') +
          '<div class="flex flex-col gap-2.5">' +
          '<p class="text-base leading-5 font-semibold text-gray-900 dark:text-white">How you can use your Virtual Card?</p>' +
          '<p class="text-[13px] leading-4 text-gray-500 dark:text-gray-400">You may use your Virtual Card for payments where card number, expiry and CVC is required, such as:</p>' +
          '<ul class="list-inside list-disc space-y-2 text-[13px] leading-4 text-gray-500 dark:text-gray-400">' +
            bullet('online shopping', 'to make online purchases on various retail and non-retail platforms as many e-commerce websites and online service providers accept them;') +
            bullet('food ordering and delivery platforms', 'to make online purchase from well-known food and grocery ordering and delivery platforms;') +
            bullet('app store purchases', 'to make purchases on app stores for mobile applications, digital content and various services;') +
            bullet('travel booking', 'to book transfers, flights, hotels, and other travel-related services online.') +
          '</ul>' +
          '<p class="text-[13px] leading-4 text-gray-500 dark:text-gray-400">Your funds are immediately available for your online money management and can be used in mediums where non-tangible payments are accepted.</p>' +
          '<p class="text-[13px] leading-4 text-gray-500 dark:text-gray-400"><span class="font-semibold text-gray-900 dark:text-white">Please note:</span> you will not be able to withdraw cash from your Virtual Card or transfer money to bank accounts.</p>' +
          '</div>' +
        '</div>' +
      '</div>',
      'vc-how-title',
      {
        bare: true,
        header: '<div class="flex shrink-0 items-center border-b border-gray-300 dark:border-white/10 px-4 py-3">' +
          '<button type="button" data-ob-modal-close class="m-1 inline-flex cursor-pointer items-center justify-center rounded-md p-1.5 hover:bg-gray-100 dark:hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">' +
            '<span class="sr-only">Close</span><img src="' + ASSETS + 'icon-x-mark-mini.svg" alt="" width="20" height="20" class="size-5">' +
          '</button>' +
        '</div>',
        footer: '<div class="flex justify-center border-t border-gray-300 dark:border-white/10 p-4">' +
          '<button type="button" data-vc-terms class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded px-1.5 py-0.5 text-xs/4 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400">Terms &amp; Conditions</button>' +
        '</div>',
        panelClass: 'relative flex w-full max-w-[512px] flex-col overflow-hidden rounded-lg bg-white dark:bg-gray-900 shadow-xl'
      }
    );

    var tmBtn = backdrop.querySelector('[data-vc-trademark]');
    if (tmBtn) tmBtn.addEventListener('click', function () {
      var open = tmBtn.getAttribute('aria-expanded') !== 'true';
      tmBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      backdrop.querySelector('[data-vc-trademark-text]').classList.toggle('hidden', !open);
    });
    backdrop.querySelector('[data-vc-terms]').addEventListener('click', function () {
      var terms = opts.terms || data.agreements[0];
      // min-h-0: on a short screen the text box shrinks and scrolls; the title stays.
      M.open(
        '<div class="flex min-h-0 flex-col gap-4 px-6 pb-4">' +
          '<h2 id="vc-terms-title" class="text-lg leading-6 font-medium text-gray-900 dark:text-white">' + esc(terms.title) + '</h2>' +
          '<div class="max-h-[50vh] min-h-0 space-y-3 overflow-y-auto text-sm leading-5 text-gray-700 dark:text-gray-300">' +
            M.agreementHtml(terms.body) +
          '</div>' +
        '</div>',
        'vc-terms-title',
        { footer: '<div class="flex flex-col px-6 pb-6"><button type="button" data-ob-modal-close class="' + M.PRIMARY_BUTTON + '">OK</button></div>' }
      );
    });
  }

  return { open: open };
})();
