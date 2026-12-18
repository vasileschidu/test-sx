/**
 * sd-terms-links.js
 * SMART Disburse onboarding (all flows: US Default, Multi-Party, UK; Andrian 2026-12-16 "Pune peste tot"):
 * "Terms of Use" and "Privacy Policy" open the real pages in a new tab instead of the in-app dialogs.
 *
 *   Terms of Use   → https://smart-enroll.com/terms-of-use/EN
 *   Privacy Policy → https://smart-enroll.com/privacy-policy/EN
 *
 * Where: the phone/tablet footer and the desktop menu (onboarding-sidebar.js), the summary consents (OBConsents: the
 * agreement name; "Review" still opens the accept dialog), the UK Virtual Card summary consent (sd-uk-vcard.js), the
 * "Get your receipt" consent (card-created.js) and any other button / link whose whole text is one of the two names.
 * Headings (dialog titles) are left alone; other links (Virtual Card T&C, E-Sign Consent) keep their behaviour.
 *
 * The shared scripts render these as <button>s and stay unchanged (onboarding-sidebar.js is shared with other
 * products): this SD-only file, loaded only by src/pages/onboarding/*.html, swaps each one for an <a href
 * target="_blank" rel="noopener"> with the same classes (inline-block, like the button), marked [data-sd-ext].
 * sd-link-restore.css styles a[data-sd-ext] like the buttons it restores, so nothing moves or changes colour.
 * A MutationObserver handles what is rendered later (consents, dialogs, the menu sheet); it runs before paint.
 */
(function () {
  'use strict';

  var EXTERNAL = {
    'Terms of Use': 'https://smart-enroll.com/terms-of-use/EN',
    'Privacy Policy': 'https://smart-enroll.com/privacy-policy/EN'
  };

  function linkify(el) {
    var href = EXTERNAL[el.textContent.trim()];
    if (!href || el.closest('h1, h2, h3')) return;
    var a = document.createElement('a');
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
    a.setAttribute('data-sd-ext', '');
    var cls = el.className;
    if (el.tagName === 'BUTTON' && !/(^|\s)(inline-flex|inline-block|flex|block|hidden)(\s|$)/.test(cls)) cls += ' inline-block';
    a.className = cls;
    a.textContent = el.textContent;
    if (el.getAttribute('aria-label')) a.setAttribute('aria-label', el.getAttribute('aria-label'));
    el.replaceWith(a);
  }

  function linkifyAll() {
    Array.prototype.forEach.call(document.querySelectorAll('button, a:not([data-sd-ext])'), linkify);
  }

  function start() {
    linkifyAll();
    new MutationObserver(linkifyAll).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
