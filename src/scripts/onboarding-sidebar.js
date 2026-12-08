/**
 * onboarding-sidebar.js
 * Renders the desktop left menu of the SMART Disburse onboarding flow
 * (Figma "SD Menu", node 19427:30373) into <div data-ob-sidebar></div>.
 *
 * The sidebar used to be hand-written into every onboarding page; it now lives
 * here once. The step list itself is filled in by onboarding-stepper.js, so
 * load this script BEFORE onboarding-stepper.js and onboarding-mobile-header.js:
 * both read the markup this file writes.
 *
 * The mobile header clones the progress nav and the first `.mt-auto` element
 * (the Contact / Decline card) into its sheet, so keep the nav a direct child
 * of the sidebar and keep `mt-auto` on that card. data-ob-no-decline on the
 * slot drops "Decline Payment" from that card (once the payment is done).
 *
 * On mobile and tablet (below 1024px) it also caps the content and footer
 * at 640px, centred; the top bar stays full width (the mobile layout otherwise stretches edge to edge).
 *
 * It also renders the light page footer (Figma "SD Footer/Mobile(2.1)", node
 * 19447:65057) into every <div data-ob-footer></div>. The slot keeps its own
 * classes, e.g. `lg:hidden` on pages whose sidebar already carries the footer.
 */
(function () {
  'use strict';

  var ASSETS = '../../assets/onboarding/';

  var TERMS = ['Terms of Use', 'Privacy Policy', 'E-Sign Consent'];

  var LINK = 'rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

  // Mobile and tablet (below 1024px): the page content and the footer are
  // capped and centred instead of stretching edge to edge (large phones in
  // landscape, tablets); the top bar keeps its full width. Desktop (left menu)
  // starts at 1024px.
  var TABLET_WIDTH = '640px';
  (function narrowLayout() {
    if (document.getElementById('ob-tablet-layout')) return;
    var style = document.createElement('style');
    style.id = 'ob-tablet-layout';
    style.textContent =
      '@media (max-width: 1023px) {' +
        '[data-ob-content], [data-ob-footer] > * {' +
          'width: 100%; max-width: ' + TABLET_WIDTH + '; margin-left: auto; margin-right: auto;' +
        '}' +
      '}';
    document.head.appendChild(style);
  })();

  // Mobile hamburger (Figma node 19652:43095): Contact / Decline in a dropdown
  // card over the blurred page. Read by onboarding-mobile-header.js on
  // DOMContentLoaded, so it has to be set while this script loads.
  if (!window.OB_MOBILE_MENU) {
    window.OB_MOBILE_MENU = [
      { label: 'Contact Us', icon: '<img src="' + ASSETS + 'icon-envelope-mini.svg" alt="" width="20" height="20" class="block size-5">',
        onSelect: openContact },
      { label: 'Decline Payment', icon: '<img src="' + ASSETS + 'icon-x-circle-mini.svg" alt="" width="20" height="20" class="block size-5">',
        onSelect: openDecline }
    ];
  }

  /**
   * Dialogs live in onboarding-modal.js (Contact Us) and onboarding-decline.js;
   * any [data-ob-contact] / [data-ob-decline] element opens them.
   */
  function openContact() {
    if (window.OBContact) window.OBContact.open();
  }

  function openDecline() {
    if (window.OBDecline) window.OBDecline.open();
  }

  document.addEventListener('click', function (event) {
    if (event.target.closest('[data-ob-contact]')) openContact();
    else if (event.target.closest('[data-ob-decline]')) openDecline();
  });

  function icon(file, extra) {
    return '<img src="' + ASSETS + file + '" alt="" width="16" height="16" class="size-4 shrink-0' + (extra || '') + '">';
  }

  /** Figma "Flags" component: 4:3 flag with gloss overlay and shadow (no border). */
  function flag(file, size) {
    return '<span class="relative block ' + (size || 'size-4') + ' shrink-0" aria-hidden="true">' +
      '<span class="absolute inset-x-0 inset-y-[12.5%] overflow-clip rounded-[1.5px] ' +
        'drop-shadow-[0px_1px_1.5px_rgba(0,0,0,0.1)]">' +
        '<img src="' + ASSETS + file + '" alt="" width="16" height="12" class="absolute inset-0 block size-full">' +
        '<span class="absolute inset-0 bg-gradient-to-b from-white/70 to-black/30 mix-blend-overlay"></span>' +
      '</span>' +
    '</span>';
  }

  function action(file, label, hook) {
    return '<button type="button" ' + (hook || '') + ' class="flex w-full cursor-pointer items-center gap-3 text-left text-white transition-colors hover:text-white/70 ' + LINK + '">' +
      icon(file) +
      '<span class="flex-1 text-xs font-medium">' + label + '</span>' +
    '</button>';
  }

  function terms() {
    return TERMS.map(function (label) {
      return '<a href="#" class="text-[11px] leading-4 font-medium text-white hover:underline ' + LINK + '">' + label + '</a>';
    }).join('<span aria-hidden="true" class="text-xs leading-4 font-medium text-white">&bull;</span>');
  }

  /** Language button looks: on the dark sidebar, and on the light page footer. */
  var LANG_TOGGLE = {
    dark: {
      button: 'bg-white/10 font-medium text-white hover:bg-white/15 ' + LINK,
      chevron: 'icon-chevron-down.svg'
    },
    light: {
      button: 'bg-gray-100 dark:bg-white/10 font-semibold text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-white/15 rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400',
      chevron: 'icon-chevron-down-gray.svg'
    }
  };

  var langCount = 0;

  // SX region showcases (?region=uk|ca, sx-region.js) show their own flag; every
  // other flow keeps the US one. The country name is translated by sx-region.js.
  function flagFile() {
    var r = window.SXRegion && window.SXRegion.region;
    return r === 'uk' ? 'flag-gb.svg' : r === 'ca' ? 'flag-ca.svg' : 'flag-us.svg';
  }

  /**
   * Language button + dropdown (Figma node 21874:66338), trimmed to the one
   * locale this flow supports: United States / English, shown as selected.
   * The menu opens upwards because the button sits at the foot of the page.
   */
  function language(tone) {
    var look = LANG_TOGGLE[tone];
    var id = 'ob-lang-menu-' + (langCount += 1);
    return '<div data-ob-lang class="relative">' +
      '<button type="button" data-ob-lang-toggle aria-haspopup="true" aria-expanded="false" aria-controls="' + id + '" ' +
        'class="flex cursor-pointer items-center justify-center gap-1 rounded px-1.5 py-0.5 text-xs leading-4 ' + look.button + '">' +
        flag(flagFile()) + 'English' +
        '<img src="' + ASSETS + look.chevron + '" alt="" width="16" height="16" data-ob-lang-chevron class="size-4 shrink-0 transition-transform duration-150">' +
      '</button>' +
      '<div id="' + id + '" data-ob-lang-menu class="absolute bottom-full left-1/2 z-10 mb-2 hidden w-max -translate-x-1/2 flex-col gap-1 rounded-md bg-white dark:bg-gray-900 p-[5px] shadow-lg ring-1 ring-black/5 dark:ring-white/10">' +
        countries().map(countryRow).join('') +
      '</div>' +
    '</div>';
  }

  /**
   * Countries in the menu. The SX flows (Preboarding, Onboarding with payment)
   * list United States, United Kingdom and Canada; choosing one opens the same
   * page in that region's flow (?region=, sx-region.js). Other flows: US only.
   * The rows carry data-no-i18n: they always show each country's own names.
   */
  var COUNTRIES = [
    { region: 'us', flag: 'flag-us.svg', name: 'United States', lang: 'English' },
    { region: 'uk', flag: 'flag-gb.svg', name: 'United Kingdom', lang: 'English (UK)' },
    { region: 'ca', flag: 'flag-ca.svg', name: 'Canada', langs: [{ code: 'en', label: 'English' }, { code: 'fr', label: 'Fran\u00e7ais' }] }
  ];

  function isSx() {
    return /\/pages\/sx-(onboarding|preboarding|portal-ca)\//.test(location.pathname) || isPortal();
  }

  /** Canada portal: Alina's sx-portal-ca/ copies (TODO: fold into ?region=ca like the UK). */
  var CA_PORTAL_PAGES = { 'supplier-portal.html': 1, 'payment-preferences.html': 1, 'my-company-profile.html': 1, 'user-management.html': 1, 'user-profile.html': 1 };
  function isCaPortal() {
    return !!(window.SXRegion && window.SXRegion.caPortal);
  }

  /** UK (?region=uk) and Canada SMART Exchange portal: the same dropdown in the sidebar footer. */
  function isPortal() {
    return !!(window.SXPortalRegion && window.SXPortalRegion.uk) || isCaPortal();
  }

  function countries() {
    return isSx() ? COUNTRIES : [COUNTRIES[0]];
  }

  function countryRow(c) {
    var R = window.SXRegion || {};
    var region = R.region || 'us';
    var buttons = (c.langs || [{ code: '', label: c.lang }]).map(function (l) {
      var current = region === c.region && (!l.code || (R.language || 'en') === l.code);
      // TODO(confirm): the Canada portal has no French pack yet, so Français is shown but can't be picked there.
      var off = isPortal() && c.region === 'ca' && l.code === 'fr';
      return '<button type="button" data-ob-lang-option data-ob-region="' + c.region + '"' + (l.code ? ' data-ob-lang-code="' + l.code + '"' : '') + ' aria-pressed="' + current + '"' + (off ? ' disabled' : '') + ' ' +
        'class="flex ' + (off ? 'cursor-not-allowed opacity-50' : 'cursor-pointer') + ' items-center gap-1 rounded-md ' + (current ? 'bg-gray-200 dark:bg-white/10' : (off ? '' : 'hover:bg-gray-100 dark:hover:bg-white/10')) + ' px-2.5 py-1.5 text-sm leading-5 font-semibold text-gray-900 dark:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">' +
        l.label + (current ? '<img src="' + ASSETS + 'icon-check.svg" alt="" width="18" height="18" class="size-[18px] shrink-0">' : '') +
      '</button>';
    }).join('');
    var here = region === c.region;
    return '<div data-no-i18n class="flex items-start gap-3 rounded-md px-4 py-3 ' + (here ? 'bg-gray-100 dark:bg-white/10' : '') + '">' +
      flag(c.flag, 'size-5') +
      '<div class="flex flex-col items-start gap-1">' +
        '<p class="text-sm leading-5 font-medium text-gray-900 dark:text-white">' + c.name + '</p>' +
        '<div class="flex flex-col items-start gap-1">' + buttons + '</div>' +
      '</div>' +
    '</div>';
  }

  function bindLanguage(root) {
    var wrap = root.querySelector('[data-ob-lang]');
    if (!wrap) return;
    var toggle = wrap.querySelector('[data-ob-lang-toggle]');
    var menu = wrap.querySelector('[data-ob-lang-menu]');
    var chevron = wrap.querySelector('[data-ob-lang-chevron]');

    function setOpen(open) {
      menu.classList.toggle('hidden', !open);
      menu.classList.toggle('flex', open);
      chevron.classList.toggle('rotate-180', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    toggle.addEventListener('click', function () {
      setOpen(menu.classList.contains('hidden'));
    });
    Array.prototype.forEach.call(wrap.querySelectorAll('[data-ob-lang-option]'), function (option) {
      option.addEventListener('click', function () {
        var picked = option.getAttribute('data-ob-region');
        var code = option.getAttribute('data-ob-lang-code');
        var now = (window.SXRegion && window.SXRegion.region) || 'us';
        var nowLang = (window.SXRegion && window.SXRegion.language) || 'en';
        setOpen(false);
        if (isPortal()) {
          var page = location.pathname.split('/').pop() || 'supplier-portal.html';
          if (isCaPortal()) {
            // Canada portal -> the same page of the one portal in the US / UK.
            if (picked === 'us' || picked === 'uk') {
              location.href = location.pathname.replace(/\/sx-portal-ca\/[^/]*$/, '/dashboard/' + page) + '?region=' + picked;
              return;
            }
          } else if (picked === 'ca' && code !== 'fr') {
            // UK portal -> the same page of the Canada portal (English only): its copy, or the shared menu page.
            if (CA_PORTAL_PAGES[page]) location.href = location.pathname.replace(/\/dashboard\/[^/]*$/, '/sx-portal-ca/' + page);
            else location.href = location.pathname + '?region=ca';
            return;
          }
          if (isCaPortal() || (picked !== 'us' && picked !== 'uk')) {
            toggle.focus();
            return;
          }
        }
        if (picked && (picked !== now || (code && code !== nowLang)) && isSx()) {
          var url = new URL(location.href);
          url.searchParams.set('region', picked);
          if (code) url.searchParams.set('lang', code);
          location.href = url.toString();
          return;
        }
        toggle.focus();
      });
    });
    document.addEventListener('click', function (event) {
      if (!wrap.contains(event.target)) setOpen(false);
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !menu.classList.contains('hidden')) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  /** noDecline: the payment is already done, so only Contact Us is offered. */
  function markup(noDecline) {
    var card = function (cls) {
      return '<div class="' + cls + ' flex flex-col items-start justify-center gap-3 self-stretch rounded-lg border border-white/10 p-3">' +
        action('icon-envelope.svg', 'Contact Us', 'data-ob-contact') +
        (noDecline ? '' :
        '<div class="h-px w-full self-stretch bg-white/10"></div>' +
        action('icon-x-circle.svg', 'Decline Payment', 'data-ob-decline')) +
      '</div>';
    };
    return (
      // Top icon: shown as in the design, no behaviour yet.
      '<div class="flex shrink-0 items-center rounded-lg bg-gray-900/25 p-2.5">' +
        '<span class="relative block size-[26px] rotate-180" aria-hidden="true">' +
          '<img src="' + ASSETS + 'menu-logo.svg" alt="" width="12.2504" height="22.0001" class="absolute inset-[7.69%_25.96%_7.69%_26.92%] block">' +
        '</span>' +
      '</div>' +

      '<nav aria-label="Progress" data-ob-stepper class="w-full flex-1"></nav>' +

      '<div class="flex w-[212px] shrink-0 flex-col gap-6">' +
        // SX flows (Figma [R3] 40180:234795): the language selector (left aligned) sits above the Contact Us /
        // Decline card; terms and Powered by Transcard are at the bottom of the content zone (footerMarkup).
        (isSx() ? '<div class="mt-auto flex flex-col items-start">' + language('dark') + '</div>' + card('') : card('mt-auto') +
        '<div class="flex flex-col items-center gap-4">' +
          language('dark') +
          '<div class="flex w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 opacity-80">' + terms() + '</div>' +
        '</div>' +

        '<div class="flex h-[18px] items-center justify-center">' +
          '<span class="relative block h-[18px] w-[154.123px]" role="img" aria-label="Powered by Transcard">' +
            '<img src="' + ASSETS + 'powered-by.svg" alt="" width="86.2589" height="18" class="absolute left-0 top-0 block">' +
            '<img src="' + ASSETS + 'transcard-wordmark.svg" alt="" width="63.1235" height="11.8737" class="absolute inset-[11.46%_0_22.58%_59.04%] block">' +
          '</span>' +
        '</div>') +
      '</div>'
    );
  }

  function footerMarkup() {
    var links = TERMS.map(function (label) {
      return '<a href="#" class="rounded text-xs leading-4 font-semibold text-gray-700 dark:text-gray-300 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">' + label + '</a>';
    }).join('<span aria-hidden="true" class="text-xs leading-4 font-medium text-gray-500 dark:text-gray-400">&bull;</span>');

    var powered =
      '<span class="relative block h-[18px] w-[154.123px]" role="img" aria-label="Powered by Transcard">' +
        '<img src="' + ASSETS + 'powered-by-dark.svg" alt="" width="86.2589" height="18" class="absolute left-0 top-0 block dark:hidden">' +
        '<img src="' + ASSETS + 'transcard-wordmark-dark.svg" alt="" width="63.1235" height="11.8737" class="absolute inset-[11.46%_0_22.58%_59.04%] block dark:hidden">' +
        // Dark mode: the light logo the navy sidebar uses.
        '<img src="' + ASSETS + 'powered-by.svg" alt="" width="86.2589" height="18" class="absolute left-0 top-0 hidden dark:block">' +
        '<img src="' + ASSETS + 'transcard-wordmark.svg" alt="" width="63.1235" height="11.8737" class="absolute inset-[11.46%_0_22.58%_59.04%] hidden dark:block">' +
      '</span>';

    if (isSx()) {
      // Figma [R3] 40180:234795 (SD/Footer): one centred row at the bottom of the content zone,
      // Powered by Transcard | Terms of Use • Privacy Policy • E-Sign Consent (the language selector
      // stays in the sidebar). On phones the sidebar is hidden, so the language selector sits above the links.
      // Canadian French: the terms links are too long for one row next to Powered by, so they get their own row.
      var twoRows = !!(window.SXRegion && window.SXRegion.region === 'ca' && window.SXRegion.language === 'fr');
      return '<div class="flex flex-col items-center justify-end gap-6 px-4 py-6 ' + (twoRows ? 'lg:gap-3' : 'lg:flex-row lg:justify-center lg:gap-3') + ' lg:px-4 lg:py-4">' +
        '<div class="order-1 lg:hidden">' + language('light') + '</div>' +
        '<div class="order-3 flex h-5 items-center justify-center lg:order-1">' + powered + '</div>' +
        (twoRows ? '' : '<div aria-hidden="true" class="hidden h-5 w-px bg-gray-300 dark:bg-white/20 lg:order-2 lg:block"></div>') +
        '<div class="order-2 flex flex-wrap items-center justify-center gap-2 ' + (twoRows ? 'lg:order-2' : 'lg:order-3 lg:flex-nowrap lg:whitespace-nowrap') + '">' + links + '</div>' +
      '</div>';
    }

    return '<div class="flex flex-col items-center justify-end gap-6 px-4 py-6">' +
      '<div class="flex w-full flex-col items-center gap-4">' +
        language('light') +
        '<div class="flex flex-wrap items-center justify-center gap-2">' + links + '</div>' +
      '</div>' +
      '<div class="flex h-5 items-center justify-center">' + powered + '</div>' +
    '</div>';
  }

  function init() {
    var slots = document.querySelectorAll('[data-ob-sidebar]');
    for (var i = 0; i < slots.length; i += 1) {
      // On short windows the menu scrolls on its own instead of being cut off.
      slots[i].className = 'hidden lg:flex w-[325px] shrink-0 self-stretch flex-col items-end gap-8 ' +
        'overflow-y-auto overscroll-contain [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.25)_transparent] ' +
        'bg-gradient-to-b from-[#1E326F] to-[#090C38] px-14 pt-14 pb-8';
      slots[i].innerHTML = markup(slots[i].hasAttribute('data-ob-no-decline'));
      // A page can pick the stepper state on the slot, e.g. data-ob-step="none".
      var step = slots[i].getAttribute('data-ob-step');
      if (step) slots[i].querySelector('[data-ob-stepper]').setAttribute('data-ob-step', step);
      // SX flows restyle the menu (logo, padding) here, before first paint,
      // so it doesn't shift when the next page loads.
      if (typeof window.SXSidebarLook === 'function') window.SXSidebarLook(slots[i]);
      bindLanguage(slots[i]);
    }

    // Standalone language button, e.g. on the declined page's card.
    var langs = document.querySelectorAll('[data-ob-language]');
    for (var k = 0; k < langs.length; k += 1) {
      langs[k].innerHTML = language('light');
      bindLanguage(langs[k]);
    }

    var footers = document.querySelectorAll('[data-ob-footer]');
    for (var j = 0; j < footers.length; j += 1) {
      footers[j].innerHTML = footerMarkup();
      bindLanguage(footers[j]);
    }
  }

  // For the UK portal sidebar (nav-component.js): the same dropdown, rendered and bound there.
  window.OBSidebar = {
    language: language,
    bind: function (root) {
      Array.prototype.forEach.call(root.querySelectorAll('[data-ob-lang]'), function (wrap) {
        bindLanguage(wrap.parentNode);
      });
    }
  };

  // Registered before the stepper's and mobile header's DOMContentLoaded
  // listeners, so both find the nav already in place.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
