/**
 * onboarding-uk.js
 * Page chrome of the SMART Disburse UK flow (?flow=uk, Figma "⌛️ SD Versioning"
 * page "🇬🇧 UK FPS" 17977:979). Does nothing unless OBFlow.isUK().
 *
 *   - Menu and footer stay as in the US flow (Andrian 2026-12-09: "păstrezi menu cum e la US"), with the UK
 *     flag in the language selector ("flag să fie uk") and the FCA line (Figma SD Footer/Destop(2.1)
 *     19427:77755: 10/14, Medium company name, white, centred, 8px under Powered by) "Transcard Payments Ltd. is authorised and regulated by the
 *     Financial Conduct Authority (FRN 1007133)." (the FCA constant below), after Powered by; on the closed
 *     screens (payment-closed, declined) under the language pill.
 *
 * The footer markup itself comes from onboarding-sidebar.js (shared): this file
 * only reshapes it, after it is rendered, so the shared script is unchanged.
 * Load after onboarding-sidebar.js and onboarding-flow.js.
 */
(function () {
  'use strict';

  if (!window.OBFlow || !window.OBFlow.isUK || !window.OBFlow.isUK()) return;

  var ASSETS = '../../assets/onboarding/';
  // FCA line (Figma SD Footer 19427:77755), inline so it is in the first paint (no fetch, no jump).
  var FCA = { company: 'Transcard Payments Ltd.', text: 'is authorised and regulated by the Financial Conduct Authority (FRN 1007133).' };

  // Its box (size, line height, gap, width) in static CSS: the Tailwind CDN builds classes of JS-inserted markup a
  // frame late, which made the menu and footer move once. Colours stay Tailwind classes (they don't move anything).
  (function styles() {
    var style = document.createElement('style');
    style.textContent =
      '[data-uk-fca]{font-size:10px;line-height:14px;text-align:center}' +
      '[data-uk-fca="menu"]{margin-top:-16px}' +
      // Phone/tablet: the line hangs below the US footer (out of flow), so the footer keeps its US height and the
      // page CTAs stay at the US y. It starts right under the footer (whose py-6 = the gap-6 between its rows) and keeps 24px below.
      '[data-ob-footer]>*{position:relative}' +
      '[data-uk-fca="footer"]{position:absolute;top:100%;left:0;right:0;max-width:calc(24rem + 32px);margin:0 auto;padding:0 16px 24px}' +
      '[data-uk-fca]>span{font-weight:500}' +
      // Closed / status screens (payment-closed, declined): in the card's flow, 16px under the language pill
      // (the card's gap-8 minus 16, Figma UK closed screens 2026-12-11), centred, 343 wide at 375 / 384 at md+.
      '[data-uk-fca="closed"]{align-self:center;max-width:24rem;margin-top:-16px}' +
      // UK only: the desktop substeps bar (JS-rendered, Tailwind classes a frame late) keeps its 38px from the
      // first paint, so the h1 below doesn't jump. US keeps its own load behaviour (Andrian: no US changes).
      '@media (min-width:1024px){[data-ob-substeps]{min-height:38px}}' +
      // VC summary: "Get Card Now" without the arrow (Anna review, Andrian 2026-12-16; Figma 5.5). The button markup is the
      // US page's, so it is hidden here, from the first paint.
      '[data-vcs-submit]>img[src$="icon-arrow-narrow-right.svg"]{display:none}';
    document.head.appendChild(style);
  })();
  var CONTACT_PATH = '../../data/sd-uk-client-contact.json';

  // Client contact (Contact Us dialog, Learn more, Declined page): the UK number and e-mail instead of
  // sd-client-contact.json. OBContact / onboarding-declined / onboarding-welcome all go through
  // OBModal.loadContact, so swapping it here keeps the shared onboarding-modal.js unchanged.
  // Load after onboarding-modal.js; it runs now, before any page script asks for the contact.
  if (window.OBModal && window.OBModal.loadJson) {
    window.OBModal.loadContact = function () {
      return window.OBModal.loadJson(CONTACT_PATH, ['phone', 'email']);
    };
  }

  /** UK has no E-Sign Consent (Andrian 2026-12-09 "Scoate e-sign"): drop the link and the bullet before it. */
  function dropESign(root) {
    Array.prototype.forEach.call(root.querySelectorAll('a, button'), function (a) {
      if (a.textContent.trim() !== 'E-Sign Consent') return;
      var bullet = a.previousElementSibling;
      if (bullet && bullet.getAttribute('aria-hidden') === 'true') bullet.remove();
      a.remove();
    });
  }

  function flags(root) {
    Array.prototype.forEach.call(root.querySelectorAll('[data-ob-lang] img[src$="flag-us.svg"]'), function (img) {
      img.src = ASSETS + 'flag-gb.svg';
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-ob-lang-menu] p'), function (p) {
      if (p.textContent.trim() === 'United States') p.textContent = 'United Kingdom';
    });
  }

  /** Desktop menu: the US menu unchanged, plus the FCA line under Powered by, centred like it. */
  function sidebar(slot) {
    var lang = slot.querySelector('[data-ob-lang]');
    var block = lang && lang.parentElement;
    if (!block || !block.parentElement) return null;
    var fca = document.createElement('p');
    fca.setAttribute('data-uk-fca', 'menu');
    fca.className = '-mt-4 text-center text-[10px] leading-[14px] text-white/80';
    block.parentElement.appendChild(fca);
    return fca;
  }

  /** Phone / tablet footer: the US footer unchanged, plus the FCA line last, centred. */
  function footer(slot) {
    var inner = slot.firstElementChild;
    if (!inner) return null;
    var fca = document.createElement('p');
    fca.setAttribute('data-uk-fca', 'footer');
    fca.className = 'max-w-sm text-center text-[10px] leading-[14px] text-gray-600 dark:text-gray-400';
    inner.appendChild(fca);
    return fca;
  }

  /** Closed / status screens (no menu, no footer): the footer's FCA line right under the language pill
   *  (Andrian 2026-12-11: every UK screen shows it). Same classes as the phone/tablet footer line. */
  function closed(slot) {
    if (slot.closest('[data-ob-footer], [data-ob-sidebar]') || !slot.parentElement) return null;
    var fca = document.createElement('p');
    fca.setAttribute('data-uk-fca', 'closed');
    fca.className = 'max-w-sm text-center text-[10px] leading-[14px] text-gray-600 dark:text-gray-400';
    slot.parentElement.insertBefore(fca, slot.nextSibling);
    return fca;
  }

  function init() {
    var lines = [];
    Array.prototype.forEach.call(document.querySelectorAll('[data-ob-sidebar]'), function (slot) {
      flags(slot);
      dropESign(slot);
      var fca = sidebar(slot);
      if (fca) lines.push({ el: fca, strong: 'font-medium' });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-ob-footer], [data-ob-language]'), function (slot) {
      flags(slot);
      dropESign(slot);
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-ob-footer]'), function (slot) {
      var fca = footer(slot);
      if (fca) lines.push({ el: fca, strong: 'font-medium text-gray-700 dark:text-gray-300' });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-ob-language]'), function (slot) {
      var fca = closed(slot);
      if (fca) lines.push({ el: fca, strong: 'font-medium text-gray-700 dark:text-gray-300' });
    });
    lines.forEach(function (line) {
      var strong = document.createElement('span');
      strong.className = line.strong;
      strong.textContent = FCA.company;
      line.el.appendChild(strong);
      line.el.appendChild(document.createTextNode(' ' + FCA.text));
    });
  }

  /**
   * UK: every red validation message ends with "." (Anna review, Andrian 2026-12-16, SD [Versioning] 22957:68733).
   * The messages come from shared scripts (OBField, decline, receipt e-mail, SX CoP) that US keeps unchanged, so the
   * full stop is added here, on the red message text (`text-red-600`) as it is shown. A line ending in ":" (the list
   * intro) or other punctuation is left as is; lists are skipped. Runs before paint (MutationObserver microtask).
   */
  function punctuate(el) {
    if (el.closest('li') || el.querySelector('ul, ol, li, svg, img')) return;
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    var last = null;
    for (var n = walker.nextNode(); n; n = walker.nextNode()) if (n.nodeValue.trim()) last = n;
    if (!last || !/[A-Za-z0-9)\]’'"]\s*$/.test(last.nodeValue)) return;
    last.nodeValue = last.nodeValue.replace(/\s*$/, '.');
  }
  function punctuateAll() {
    Array.prototype.forEach.call(document.querySelectorAll('.text-red-600'), punctuate);
  }

  function watchMessages() {
    punctuateAll();
    new MutationObserver(punctuateAll).observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  // After onboarding-sidebar.js has rendered the menu and footers (its listener is registered first).
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { init(); watchMessages(); });
  else { init(); watchMessages(); }
})();
