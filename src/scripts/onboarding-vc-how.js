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
 *     opts.generic    UK (TCDM-5306; Anna review 2026-12-16, Figma 22957:87672): one-line title "Here’s a Virtual
 *                     Card Sample", the UK sample card (no amount, "CVC:", "EXP. ● / ●", CARDHOLDER NAME), the usage
 *                     text in a gray box; no Mastercard logo, so no Trademark Disclaimer; no Digital Wallet.
 *
 * Terms & Conditions in the footer opens data.agreements[0].
 */
window.OBVirtualCardHow = (function () {
  'use strict';

  var ASSETS = '../../assets/onboarding/';
  function esc(v) { return window.OBModal.escapeHtml(v); }

  function sampleCard(exp, symbol) {
    var pill = '<span class="block h-full min-w-0 flex-1 rounded-full bg-white/20"></span>';
    var dash = '<span class="block h-0.5 w-[7px] shrink-0 bg-white"></span>';
    return '<div aria-label="Sample Virtual Card" role="img" class="flex h-[178px] w-[280px] items-center justify-center rounded-lg bg-gradient-to-b from-[#1e326f] to-[#090c38] drop-shadow-[-3px_20px_12.5px_rgba(0,0,0,0.1)]">' +
      '<div class="relative h-[145.7px] w-[248.26px]">' +
        '<img src="' + ASSETS + 'vc-cvc.svg" alt="" width="53.4753" height="13.0233" class="absolute top-0 left-[194.78px]">' +
        '<div class="absolute top-[24.72px] left-[-0.28px] flex items-center gap-[5px]"><span class="text-xl leading-8 font-semibold text-white">' + esc(symbol || '$') + '</span><span class="block h-[18px] w-[101px] rounded-full bg-white/20"></span></div>' +
        (exp ? '' : '<span class="absolute inset-[31.57%_0.42%_62.17%_85.66%]"><img src="' + ASSETS + 'vc-debit.svg" alt="" class="block size-full max-w-none"></span>') +
        '<div class="absolute top-[63.98px] left-0 flex h-[17.09px] w-[205.93px] items-center gap-1">' + pill + dash + pill + dash + pill + dash + pill + '</div>' +
        (exp
          ? '<span class="absolute top-[93.98px] left-[75.72px] text-xs leading-4 font-medium text-white">EXP: MM/YY</span>'
          : '<img src="' + ASSETS + 'vc-valid-thru.svg" alt="" width="64.6315" height="14.7791" class="absolute top-[93.98px] left-[75.72px]">') +
        '<img src="' + ASSETS + 'vc-card-holder.svg" alt="" width="74.5705" height="8.33507" class="absolute top-[132.13px] left-[0.47px]">' +
        '<img src="' + ASSETS + 'vc-mastercard.svg" alt="" width="42.0662" height="26" class="absolute top-[119.85px] left-[206.13px]">' +
      '</div>' +
    '</div>';
  }

  /**
   * UK sample card (Anna review 2026-12-16, Figma "VCN/Sample Card (masked) – UK" in 22957:87672, 280×178): no
   * amount row; "CVC:" + pill top-right; 4 number pills centred; "EXP. ● / ●" centred; CARDHOLDER NAME bottom-left.
   */
  function ukSampleCard() {
    var mono = "font-['Roboto_Mono',ui-monospace,monospace] font-semibold whitespace-nowrap text-white";
    var pill = '<span class="block h-[15px] w-[51px] rounded-full bg-white/20"></span>';
    var dash = '<span class="block h-0.5 w-[7px] bg-white"></span>';
    var dot = '<span class="block h-2.5 w-5 rounded-full bg-white/20"></span>';
    return '<div aria-label="Sample Virtual Card" role="img" class="relative h-[178px] w-[280px] shrink-0 rounded-lg bg-gradient-to-b from-[#1e326f] to-[#090c38] drop-shadow-[-3px_20px_12.5px_rgba(0,0,0,0.1)]">' +
      '<div class="absolute top-4 right-[17px] flex items-center gap-1"><span class="' + mono + ' text-[8px] leading-[11px]">CVC:</span><span class="block h-3 w-[22px] rounded-full bg-white/20"></span></div>' +
      '<div class="absolute inset-x-0 top-16 flex items-center justify-center gap-[3px]">' + pill + dash + pill + dash + pill + dash + pill + '</div>' +
      '<div class="absolute inset-x-0 top-[102px] flex items-center justify-center gap-[5px]"><span class="' + mono + ' mr-px text-[8px] leading-[11px]">EXP.</span>' + dot + '<span class="' + mono + ' text-[8px] leading-[11px]">/</span>' + dot + '</div>' +
      '<span class="absolute top-[143px] left-[18px] ' + mono + ' text-[13.5px] leading-[18px]">CARDHOLDER NAME</span>' +
    '</div>';
  }

  /** UK (opts.generic): the usage text in a gray box, no "?", "CVC are required" (Anna review 2026-12-16). */
  function ukUsage(bullets) {
    var text = 'text-[13px] leading-4 text-gray-500 dark:text-gray-400';
    return '<div class="flex w-full flex-col gap-2.5 rounded-lg bg-gray-50 p-4 text-left dark:bg-white/5">' +
      '<p class="text-base leading-5 font-semibold text-gray-900 dark:text-white">How you can use your Virtual Card</p>' +
      '<p class="' + text + '">You may use your Virtual Card for payments where card number, expiry and CVC are required, such as:</p>' +
      bullets +
      '<p class="' + text + '">Your funds are immediately available for your online money management and can be used in mediums where non-tangible payments are accepted.</p>' +
      '<p class="' + text + '"><span class="font-semibold text-gray-900 dark:text-white">Please note:</span> you will not be able to withdraw cash from your Virtual Card or transfer money to bank accounts.</p>' +
    '</div>';
  }

  function bullet(strong, rest) {
    return '<li><span class="font-semibold text-gray-900 dark:text-white">' + strong + '</span> ' + rest + '</li>';
  }

  function open(data, opts) {
    opts = opts || {};
    var M = window.OBModal;
    var bullets = '<ul class="list-inside list-disc space-y-2 text-[13px] leading-4 text-gray-500 dark:text-gray-400">' +
            bullet('online shopping', 'to make online purchases on various retail and non-retail platforms as many e-commerce websites and online service providers accept them;') +
            bullet('food ordering and delivery platforms', 'to make online purchase from well-known food and grocery ordering and delivery platforms;') +
            bullet('app store purchases', 'to make purchases on app stores for mobile applications, digital content and various services;') +
            bullet('travel booking', 'to book transfers, flights, hotels, and other travel-related services online.') +
          '</ul>';
    var backdrop = M.open(opts.generic
      // UK: one-line title (18/24 medium, like the other SD modal titles), the UK sample card, the usage box.
      ? '<div class="flex flex-col items-center gap-4 px-6 pt-6 pb-4">' +
        '<h2 id="vc-how-title" class="text-center text-lg leading-6 font-medium text-gray-900 dark:text-white">Here’s a Virtual Card Sample</h2>' +
        ukSampleCard() +
        ukUsage(bullets) +
      '</div>'
      : '<div class="flex flex-col items-center gap-4 px-6 pt-6 pb-4">' +
        '<div class="flex flex-col items-center gap-3 text-center">' +
          '<p class="text-sm leading-5 text-gray-500 dark:text-gray-400">Here’s a Sample</p>' +
          '<h2 id="vc-how-title" class="text-3xl leading-9 text-gray-900 dark:text-white">Virtual Card</h2>' +
        '</div>' +
        sampleCard(opts.sampleExp, opts.currency) +
        '<button type="button" data-vc-trademark aria-expanded="false" class="-my-1.5 flex cursor-pointer items-center gap-2 rounded px-2.5 py-1.5 text-xs leading-4 font-medium text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">' +
          '<img src="' + ASSETS + 'icon-info-mini.svg" alt="" width="14" height="14" class="size-3.5">Trademark Disclaimer' +
        '</button>' +
        '<p data-vc-trademark-text class="hidden text-center text-xs leading-4 text-gray-500 dark:text-gray-400">Mastercard and the circles design are registered trademarks of Mastercard International Incorporated. The card shown is a sample; your card details will differ.</p>' +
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
          bullets +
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
          '<button type="button" data-vc-terms class="-my-0.5 cursor-pointer rounded px-1.5 py-0.5 text-xs leading-4 font-semibold text-blue-600 dark:text-blue-400 hover:underline focus-visible:outline-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">Terms &amp; Conditions</button>' +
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
