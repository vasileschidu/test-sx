/**
 * sd-uk-dates.js
 * Calendar on the UK date fields of the SMART Disburse flow (?flow=uk only; on US it does nothing):
 * Date of Birth / Date of Incorporation on the Virtual Card form (instant-virtual-card.html, Individual and Business)
 * and Date of Birth on bank-account-info.html. virtual-card.js renders them as `input[data-vc-field="dob"]` /
 * `input[data-vc-field="incorporated"]` with the typed "DD - MM - YYYY" masks `dobUK` / `dateUK`.
 *
 * Picker = the SMART Enroll SEDatePicker (src/scripts/smart-enroll/date-picker.js, byte-identical copy from
 * andrian-sandbox) + Tailwind Plus Elements for its Month / Year selects; both are loaded here, on UK pages only.
 * The picker reads and writes "MM-DD-YYYY", so it is attached to an invisible proxy input laid over the field (same
 * box, for its placement; it never takes clicks). Opening syncs the typed value into the proxy; a pick is written to the real field as
 * "DD - MM - YYYY" with `input` + `change` events, so the form's own mask and errors run ("… is required" clears).
 * No calendar icon (Andrian 2026-12-10): a click / tap in the field opens it, ArrowDown / Alt+ArrowDown too; Esc, a
 * click outside, Tab away or a pick closes it. Typing keeps working while it is open.
 * Limits: Date of Birth up to 18 years ago (virtual-card.js validateUK: "at least 18"), incorporation up to today.
 * The form can re-render (demo scenario switch), so a MutationObserver attaches to every new date input.
 */
(function () {
  'use strict';

  if (!window.OBFlow || !window.OBFlow.isUK || !window.OBFlow.isUK()) return;

  var PICKER = '../../scripts/smart-enroll/date-picker.js?v=20261210cal2';
  var ELEMENTS = 'https://cdn.jsdelivr.net/npm/@tailwindplus/elements@1';
  var SELECTOR = 'input[data-vc-field="dob"], input[data-vc-field="incorporated"]';

  function load(src, module) {
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      if (module) s.type = 'module';
      s.src = src;
      s.onload = resolve;
      s.onerror = resolve; // no picker: the typed field keeps working
      document.head.appendChild(s);
    });
  }
  var ready = Promise.all([
    window.SEDatePicker ? null : load(PICKER),
    document.querySelector('script[src*="@tailwindplus/elements"]') ? null : load(ELEMENTS, true)
  ]);

  function digits(v) { return String(v || '').replace(/\D/g, ''); }

  function attach(input) {
    if (!window.SEDatePicker || input._sdUkDate) return;
    var wrap = input.parentElement;
    if (!wrap) return;
    input._sdUkDate = true;
    var dob = input.getAttribute('data-vc-field') === 'dob';
    var today = new Date();
    today = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    var max = dob ? new Date(today.getFullYear() - 18, today.getMonth(), today.getDate()) : today;

    var proxy = document.createElement('input');
    proxy.type = 'text';
    proxy.tabIndex = -1;
    proxy.setAttribute('aria-hidden', 'true');
    proxy.className = 'pointer-events-none absolute inset-0 size-full opacity-0';
    wrap.appendChild(proxy);
    input.setAttribute('aria-haspopup', 'dialog');

    // Typed "DD - MM - YYYY" → the picker's "MM-DD-YYYY", so it opens on that month with that day picked.
    function sync() {
      var d = digits(input.value);
      proxy.value = d.length === 8 ? d.slice(2, 4) + '-' + d.slice(0, 2) + '-' + d.slice(4) : '';
    }
    // A pick: "MM-DD-YYYY" → the field as "DD - MM - YYYY" + input / change (mask, validation).
    var writing = false;
    proxy.addEventListener('input', function () {
      var d = digits(proxy.value);
      if (d.length !== 8) return;
      writing = true;
      input.value = d.slice(2, 4) + ' - ' + d.slice(0, 2) + ' - ' + d.slice(4);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      writing = false;
    });
    // The picker focuses "its" field after a pick / Esc: hand focus to the real one.
    proxy.addEventListener('focus', function () { input.focus({ preventScroll: true }); });

    var picker = window.SEDatePicker.attach(proxy, { max: max, start: dob ? undefined : today, weekStart: 1 }); // UK weeks start on Monday
    if (!picker) return;
    var card = proxy._sedp;
    function isOpen() { return card.matches(':popover-open'); }
    function open(withFocus) { sync(); picker.open(withFocus); }

    // No calendar icon (Andrian 2026-12-10): a click / tap in the field opens the calendar, focus stays in the
    // field so typing keeps working; ArrowDown / Alt+ArrowDown opens it and moves focus into it (Month first).
    input.addEventListener('click', function () { if (!isOpen()) open(false); });
    input.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowDown' && !isOpen()) { event.preventDefault(); open(true); }
      else if (event.key === 'Escape' && isOpen()) { event.preventDefault(); picker.close(); }
    });
    // Typing while it is open: a complete date moves the calendar to it.
    input.addEventListener('input', function () {
      if (writing || !isOpen()) return;
      var d = digits(input.value);
      if (d.length === 8) open(false);
    });
    // Tab / click away from the field closes it (focus moving into the calendar doesn't).
    input.addEventListener('blur', function (event) {
      if (!isOpen() || (event.relatedTarget && card.contains(event.relatedTarget))) return;
      setTimeout(function () { if (!card.contains(document.activeElement) && document.activeElement !== input) picker.close(); }, 0);
    });
  }

  function scan() {
    document.querySelectorAll(SELECTOR).forEach(attach);
  }

  var domReady = new Promise(function (resolve) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', resolve);
    else resolve();
  });
  Promise.all([ready, domReady]).then(function () {
    scan();
    // virtual-card.js renders the fields after its data loads, and again on a demo scenario switch.
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  });
})();
