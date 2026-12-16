/**
 * sd-uk-scenario.js
 *
 * SMART Disburse UK (?flow=uk) prototype "scenario" widget: the SMART Enroll pattern (andrian-sandbox
 * src/scripts/smart-enroll/shell.js scnSegmented / scnSection, the Connectors panel), pill fixed bottom-right,
 * panel above it. Classes copied as they are there. Used by sd-uk-vcard.js (Account Information) and
 * paywall.js (Receive Payment).
 *
 *   SDUkScenario.mount({
 *     id: 'vc',                                  // unique per page: radio names, title id, open/closed key
 *     title: 'Account Information scenario',
 *     label: 'Individual · 3DS',                 // pill text (the current scenario)
 *     sections: [{ name: 'payee', title: 'Payee', options: [['individual', 'Individual'], …], value: 'individual' }],
 *                                                // group: 'x' on a section = its options belong to section 'x' (one radio
 *                                                // group shown as two sections: a pick in one clears the other)
 *     onChange: function (values) { … }          // { payee: 'business', … } after any pick (usually saves + reloads)
 *   });
 *
 * Esc / outside press close; Tab stays in the open panel; closing returns focus to the pill; Enter on an option
 * picks it. The open/closed state is kept for the session, so the panel is still open after a reload.
 */
window.SDUkScenario = (function () {
  'use strict';

  function esc(v) { return window.OBModal.escapeHtml(v); }

  var SCN_TOGGLE = 'inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs/4 font-medium text-gray-700 shadow-lg ring-1 ring-gray-900/10 hover:bg-gray-50 hover:text-gray-900 active:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 aria-expanded:bg-gray-50 dark:bg-gray-800 dark:text-gray-200 dark:ring-white/10 dark:hover:bg-gray-700 dark:hover:text-white dark:active:bg-gray-600 dark:aria-expanded:bg-gray-700 dark:focus-visible:outline-blue-400';
  var SCN_CLOSE = '-mr-1 inline-flex shrink-0 cursor-pointer items-center justify-center rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 active:bg-gray-200 focus-visible:outline-2 focus-visible:outline-blue-600 dark:hover:bg-white/10 dark:hover:text-gray-200 dark:active:bg-white/15 dark:focus-visible:outline-blue-400';
  var SCN_OPTION = 'relative flex min-h-6 cursor-pointer items-center justify-center gap-1.5 rounded-md px-1.5 py-1 text-center text-xs leading-4 font-medium text-gray-600 hover:bg-white/60 hover:text-gray-900 has-checked:bg-white has-checked:text-gray-900 has-checked:shadow-xs has-checked:ring-1 has-checked:ring-gray-900/5 has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-blue-600 has-disabled:cursor-not-allowed has-disabled:opacity-50 has-disabled:hover:bg-transparent dark:text-gray-400 dark:hover:bg-white/5 dark:hover:text-white dark:has-checked:bg-white/15 dark:has-checked:text-white dark:has-checked:ring-white/10 dark:has-focus-visible:outline-blue-400';
  var SCN_SLIDERS = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path d="M17 2.75a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5ZM17 15.75a.75.75 0 0 0-1.5 0v1.5a.75.75 0 0 0 1.5 0v-1.5ZM3.75 15a.75.75 0 0 1 .75.75v1.5a.75.75 0 0 1-1.5 0v-1.5a.75.75 0 0 1 .75-.75ZM4.5 2.75a.75.75 0 0 0-1.5 0v5.5a.75.75 0 0 0 1.5 0v-5.5ZM10 11a.75.75 0 0 1 .75.75v5.5a.75.75 0 0 1-1.5 0v-5.5A.75.75 0 0 1 10 11ZM10.75 2.75a.75.75 0 0 0-1.5 0v1.5a.75.75 0 0 0 1.5 0v-1.5ZM10 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM3.75 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM16.25 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z" /></svg>';
  var SCN_X = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" /></svg>';
  // Tailwind sees whole class names only.
  var COLS = { 2: 'grid-cols-2', 3: 'grid-cols-3' };

  function segmented(id, s) {
    return '<fieldset class="flex flex-col gap-1.5">' +
      '<legend class="sr-only text-xs font-medium text-gray-500 dark:text-gray-400">' + esc(s.title) + '</legend>' +
      '<div class="grid ' + (COLS[s.options.length] || 'grid-cols-2') + ' gap-1 rounded-lg bg-gray-100 p-1 dark:bg-white/5">' +
        s.options.map(function (o) {
          return '<label class="' + SCN_OPTION + '"><input type="radio" name="sd-scn-' + id + '-' + (s.group || s.name) + '" value="' + esc(o[0]) + '"' + (o[0] === s.value ? ' checked' : '') + ' class="sr-only">' + esc(o[1]) + '</label>';
        }).join('') +
      '</div></fieldset>';
  }

  function section(id, s) {
    return '<section class="flex flex-col gap-2 py-4"><h3 class="text-sm/5 font-semibold text-gray-900 dark:text-white">' + esc(s.title) + '</h3><div class="flex flex-col gap-3">' + segmented(id, s) + '</div></section>';
  }

  function mount(cfg) {
    var id = cfg.id;
    var openKey = 'sd-uk-scn-open-' + id;
    var isOpen = false;
    try { isOpen = sessionStorage.getItem(openKey) === '1'; } catch (err) { /* private mode */ }

    var bar = document.createElement('div');
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Demo controls');
    bar.setAttribute('data-sd-scn', id);
    bar.setAttribute('data-ob-no-skeleton', '');
    bar.className = "fixed right-4 bottom-4 z-20 flex flex-col items-end gap-2 font-['Inter']";
    bar.innerHTML =
      '<div data-sd-scn-panel role="dialog" aria-labelledby="sd-scn-' + id + '-title"' + (isOpen ? '' : ' hidden') + ' class="flex max-h-[calc(100dvh-5rem)] w-96 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-gray-900/10 dark:bg-gray-800 dark:ring-white/10">' +
        '<div class="flex shrink-0 items-center gap-3 border-b border-gray-200 px-4 py-3 dark:border-white/10">' +
          '<span aria-hidden="true" class="flex size-8 shrink-0 items-center justify-center rounded-md max-sm:hidden bg-blue-50 text-blue-600 dark:bg-blue-400/10 dark:text-blue-300">' + SCN_SLIDERS + '</span>' +
          '<div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-x-2">' +
            // Longer than the Enroll titles: wraps instead of truncating.
            '<h2 id="sd-scn-' + id + '-title" class="text-sm/5 font-semibold text-gray-900 dark:text-white">' + esc(cfg.title) + '</h2>' +
            '<span class="inline-flex shrink-0 items-center rounded-full bg-gray-100 px-2 text-xs/4 font-medium text-gray-600 dark:bg-white/10 dark:text-gray-300">Prototype</span></div>' +
            '<p class="text-xs/4 text-gray-500 dark:text-gray-400">Simulate states — your data is kept</p></div>' +
          '<button type="button" data-sd-scn-close aria-label="Close" class="' + SCN_CLOSE + '">' + SCN_X + '</button></div>' +
        '<div class="flex min-h-0 flex-col divide-y divide-gray-200 overflow-y-auto px-4 dark:divide-white/10">' +
          cfg.sections.map(function (s) { return section(id, s); }).join('') +
        '</div></div>' +
      '<button type="button" data-sd-scn-toggle aria-expanded="' + isOpen + '" aria-label="' + esc(cfg.title + ': ' + cfg.label) + '" class="' + SCN_TOGGLE + '">' +
        SCN_SLIDERS.replace('class="size-4"', 'class="size-4 shrink-0 text-gray-500 dark:text-gray-400"') + '<span class="max-w-72 truncate" title="' + esc(cfg.label) + '">' + esc(cfg.label) + '</span></button>';
    document.body.appendChild(bar);
    // Phones / tablets: room at the page end so the pill never sits on content there. The UK FCA line hangs 52px below
    // the footer (absolute: 28 text + 24 padding); with 128 the FCA text ends 56px above the pill (16 + 28 from
    // the bottom), spare room for mobile browser toolbars.
    document.body.classList.add('max-lg:pb-32');

    var panel = bar.querySelector('[data-sd-scn-panel]');
    var toggle = bar.querySelector('[data-sd-scn-toggle]');
    function setOpen(on, noFocus) {
      panel.hidden = !on;
      toggle.setAttribute('aria-expanded', String(on));
      try { sessionStorage.setItem(openKey, on ? '1' : '0'); } catch (err) { /* private mode */ }
      if (on) (panel.querySelector('input:checked') || panel.querySelector('button')).focus();
      else if (!noFocus) toggle.focus();
    }
    toggle.addEventListener('click', function () { setOpen(panel.hidden); });
    bar.querySelector('[data-sd-scn-close]').addEventListener('click', function () { setOpen(false); });
    document.addEventListener('pointerdown', function (e) {
      if (!panel.hidden && !panel.contains(e.target) && !toggle.contains(e.target)) setOpen(false, true);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !panel.hidden) setOpen(false);
    });
    // Focus stays in the open panel: Tab from the last control goes to the first, Shift+Tab from the first to the last.
    panel.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.type === 'radio') { e.preventDefault(); if (!e.target.checked) e.target.click(); return; }
      if (e.key !== 'Tab') return;
      var items = Array.prototype.filter.call(panel.querySelectorAll('button, input'), function (el) {
        return el.tagName === 'BUTTON' || el.checked; // one tab stop per radio group
      });
      var first = items[0];
      var last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    panel.addEventListener('change', function () {
      var values = {};
      cfg.sections.forEach(function (s) {
        if (s.group) return; // its pick is read with the section it belongs to
        values[s.name] = panel.querySelector('[name="sd-scn-' + id + '-' + s.name + '"]:checked').value;
      });
      cfg.onChange(values);
    });
    if (isOpen) requestAnimationFrame(function () { (panel.querySelector('input:checked') || toggle).focus({ preventScroll: true }); });
    return bar;
  }

  return { mount: mount };
})();
