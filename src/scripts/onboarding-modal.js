/**
 * onboarding-modal.js
 * Shared dialog shell for the SMART Disburse onboarding flow, plus the
 * "Contact Us" dialog (Figma "Contact", node 19652:53918).
 *
 * OBModal  – opens one dialog at a time over a dimmed page: close (X) button,
 *            Escape, backdrop click, focus trap, focus restored on close. Also
 *            renders the client's contact card (name, phone, email, reference
 *            with copy buttons), used by Contact Us and declined.html.
 * OBContact – the Contact Us dialog; opened from the sidebar button and the
 *            mobile menu (see onboarding-sidebar.js).
 *
 * Backdrop + motion (opts.backdrop = 'flat' | 'blur'):
 *   flat  (default everywhere except the Disburse flow) – the Tailwind Plus
 *         el-dialog look: flat bg-gray-900/75, no blur; the backdrop fades in
 *         300ms ease-out while the panel fades in and slides up 1rem (mobile) /
 *         scales from 95% (sm+); leaving takes 200ms ease-in. close() restores
 *         focus + scroll at once and clears `current` at once; the node only
 *         lingers (pointer-events-none) for the 200ms leave. open() while one is
 *         open or leaving (dialog to dialog) crossfades: the old one fades out
 *         under the new panel, the backdrop stays at full strength.
 *         prefers-reduced-motion: no transition, instant removal.
 *   blur  (default on /pages/onboarding/, the SMART Disburse flow, per its Figma)
 *         – bg-black/75 + 5px blur, no motion, removed instantly.
 *
 * Stack (opt-in, opts.stack, SMART Enroll 2026-12-04: Connect your Bank Account over Submit): open(…, { stack: true })
 *   parks the open dialog (inert, its Esc / Tab handler off, still visible under the new backdrop) and opens the new one
 *   above it with its own fading backdrop. While parked dialogs exist, open() without stack replaces only the top one
 *   (a multi-step flow stays on top), and close() of the top brings the parked one back on the next task — unless
 *   open() is called first (close-then-open steps). Focus returns to the control that opened the stack. Without
 *   opts.stack nothing changes.
 *
 * Client contact details live in src/data/sd-client-contact.json.
 */
window.OBModal = (function () {
  'use strict';

  var ASSETS = '../../assets/onboarding/';
  var CONTACT_PATH = '../../data/sd-client-contact.json';
  var cache = {};
  var current = null;
  var leaving = null; // backdrop node of a flat dialog that is playing its 200ms leave
  var parked = []; // dialogs under a stacked one (opts.stack), last = right below the top
  var popTimer = null; // close() of a stacked top: the parked one comes back on the next task
  var popFocus = null; // the control that opened the stack (focus goes back there)

  // Flat backdrop + panel motion = Tailwind Plus el-dialog (Decline Payment, Opt in). The data-closed /
  // data-enter / data-leave attributes are toggled by open() / close() below.
  // The motion lives in static CSS (injected once, below), not in Tailwind utilities: the Tailwind CDN builds
  // utilities for JS-inserted markup asynchronously, so on the very first open the closed state did not exist yet
  // and the dialog flashed fully visible before it animated. Timings = el-dialog: enter 300ms ease-out, leave 200ms ease-in.
  var SCRIM_CLASS = 'ob-m-scrim';
  var PANEL_MOTION = ' ob-m-panel';
  (function injectMotionCss() {
    if (document.getElementById('ob-modal-motion')) return;
    var css =
      '.ob-m-scrim{position:fixed;inset:0;background-color:rgb(17 24 39 / .75);transition-property:opacity;transition-timing-function:cubic-bezier(0,0,.2,1)}' +
      '.ob-m-scrim[data-closed]{opacity:0}' +
      '.ob-m-scrim[data-enter]{transition-duration:300ms;transition-timing-function:cubic-bezier(0,0,.2,1)}' +
      '.ob-m-scrim[data-leave]{transition-duration:200ms;transition-timing-function:cubic-bezier(.4,0,1,1)}' +
      '.ob-m-panel{transition-property:opacity,transform;transition-timing-function:cubic-bezier(0,0,.2,1)}' +
      '.ob-m-panel[data-closed]{opacity:0;transform:translateY(1rem)}' +
      '@media (min-width:640px){.ob-m-panel[data-closed]{transform:scale(.95)}}' +
      '.ob-m-panel[data-enter]{transition-duration:300ms;transition-timing-function:cubic-bezier(0,0,.2,1)}' +
      '.ob-m-panel[data-leave]{transition-duration:200ms;transition-timing-function:cubic-bezier(.4,0,1,1)}' +
      '@media (prefers-reduced-motion:reduce){.ob-m-scrim,.ob-m-panel{transition:none}}';
    var el = document.createElement('style');
    el.id = 'ob-modal-motion';
    el.textContent = css;
    document.head.appendChild(el);
  })();

  // Primary (filled) buttons have no shadow at all; only bordered secondaries keep shadow-xs.
  var BUTTON_BASE = 'flex h-14 w-full cursor-pointer items-center justify-center rounded-md px-[25px] py-4 text-base leading-6 font-medium focus-visible:outline-2 focus-visible:outline-offset-2';
  var BUTTON = BUTTON_BASE + ' shadow-xs';
  // Modal primary button (Figma "Button/Primary": blue gradient, no glow, radius 6, 56 tall).
  // Disabled: 40% opacity, no hover change.
  var PRIMARY_BUTTON = BUTTON_BASE + ' bg-[linear-gradient(153deg,#3773ff_3.3%,#2254ca_99.2%)] text-white hover:brightness-110 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:brightness-100';

  // General/Button size md (Figma, e.g. "Review and agree" Cancel/Accept): 32 tall, padding 6/10,
  // gap 4, radius 6, Inter Medium 14/20, hugs the label. The secondary's 1px border sits inside the 32.
  var BUTTON_MD_BASE = 'inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-md px-2.5 text-sm leading-5 font-medium focus-visible:outline-2 focus-visible:outline-offset-2';
  var PRIMARY_BUTTON_MD = BUTTON_MD_BASE + ' py-1.5 bg-[linear-gradient(153deg,#3773ff_3.3%,#2254ca_99.2%)] text-white hover:brightness-110 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:brightness-100';
  var SECONDARY_BUTTON_MD = BUTTON_MD_BASE + ' border border-gray-300 dark:border-white/10 bg-white dark:bg-gray-900 py-[5px] text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400';

  function validateData(data, requiredFields) {
    if (!data) return false;
    return requiredFields.every(function (field) { return data[field] != null; });
  }

  /** Fetches a JSON data file once, validates it, and resolves to null on failure. */
  function loadJson(path, requiredFields) {
    if (!cache[path]) {
      cache[path] = fetch(path, { cache: 'no-cache' })
        .then(function (res) { return res.json(); })
        .then(function (data) {
          if (!validateData(data, requiredFields)) throw new Error(path + ' is missing fields');
          return data;
        })
        .catch(function (error) {
          console.error('[OBModal]', error);
          delete cache[path];
          return null;
        });
    }
    return cache[path];
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  /**
   * Agreement text (src/data/sd-virtual-card.json "agreements[].body"): one
   * paragraph per item; an item starting "## " is a section heading. The
   * contact email becomes a mail link.
   */
  function agreementHtml(body) {
    return (body || []).map(function (p) {
      if (p.indexOf('## ') === 0) return '<p class="pt-2 font-semibold text-gray-900 dark:text-white">' + escapeHtml(p.slice(3)) + '</p>';
      return '<p>' + escapeHtml(p).replace(/sales@transcard\.com/g, '<a href="mailto:sales@transcard.com" class="underline">sales@transcard.com</a>') + '</p>';
    }).join('');
  }

  function getState() {
    return window.SDOnboardingContext ? window.SDOnboardingContext.getState() : {};
  }

  function clientName() {
    return getState().senderName || 'Horizon Inc.';
  }

  function loadContact() {
    return loadJson(CONTACT_PATH, ['phone', 'email']);
  }

  /** Icon in a 48px tinted circle, as in the design's "Modals/Illustration". */
  function illustration(file, tint) {
    return '<div class="flex size-12 shrink-0 items-center justify-center rounded-full ' + tint + '">' +
      '<img src="' + ASSETS + file + '" alt="" width="24" height="24" class="size-6">' +
    '</div>';
  }

  // ---- Contact card ---------------------------------------------------------

  /**
   * A value with a copy button (Figma "Copy", node 20102:32395):
   *   hover / focus  icon darkens on a gray-100 chip, tooltip "Copy"
   *   pressed        icon turns into a green check, tooltip "Copied"
   *   pointer away   the check stays, the tooltip hides
   *   after ~2s      back to the copy icon
   * The tooltip is visual only; the result is announced through a live region.
   */
  /** Just the copy button of copyRow (icon, hover chip, tooltip, check), for rows laid out elsewhere. */
  function copyButton(label, copyValue) {
    return '<button type="button" data-ob-copy="' + escapeHtml(copyValue) + '" ' +
      'class="group relative flex size-[18px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] ' +
      '[&:hover:not([data-copied])]:bg-[#f3f4f6] [&:hover:not([data-copied])]:shadow-[0_0_0_4px_#f3f4f6] dark:[&:hover:not([data-copied])]:bg-white/10 dark:[&:hover:not([data-copied])]:shadow-[0_0_0_4px_rgba(255,255,255,0.1)] ' +
      'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">' +
      '<span class="sr-only">Copy ' + label + '</span>' +
      '<img src="' + ASSETS + 'icon-duplicate.svg" alt="" width="18" height="18" class="size-[18px] group-hover:hidden group-data-copied:hidden">' +
      '<img src="' + ASSETS + 'icon-duplicate-dark.svg" alt="" width="18" height="18" class="hidden size-[18px] group-hover:block group-data-copied:hidden dark:group-hover:hidden">' +
      // Dark: the hover icon gets lighter (gray-200), not darker.
      '<img src="' + ASSETS + 'icon-duplicate-light.svg" alt="" width="18" height="18" class="hidden size-[18px] dark:group-[:hover:not([data-copied])]:block">' +
      '<img src="' + ASSETS + 'icon-copy-check-green.svg" alt="" width="18" height="18" class="hidden size-[18px] group-data-copied:block">' +
      '<span aria-hidden="true" class="pointer-events-none invisible absolute bottom-full left-1/2 z-10 mb-2 max-w-[200px] -translate-x-1/2 translate-y-1 rounded-lg bg-gray-900 p-3 text-sm/5 font-normal whitespace-nowrap text-gray-100 opacity-0 shadow-xs dark:bg-gray-950 dark:ring-1 dark:ring-white/10 transition duration-150 ease-out ' +
        'group-hover:visible group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:visible group-focus-visible:translate-y-0 group-focus-visible:opacity-100 motion-reduce:transition-none">' +
        '<span class="group-data-copied:hidden">Copy</span><span class="hidden group-data-copied:inline">Copied</span>' +
      '</span>' +
      '<span data-ob-copied role="status" class="sr-only"></span>' +
    '</button>';
  }

  function copyRow(label, valueHtml, copyValue) {
    return '<div class="flex flex-col gap-0.5">' +
      '<dt class="text-sm leading-5 text-gray-600 dark:text-gray-400">' + label + '</dt>' +
      '<dd class="flex items-center gap-3.5">' +
        '<span class="min-w-0 flex-1 truncate text-sm leading-5">' + valueHtml + '</span>' +
        copyButton(label, copyValue) +
      '</dd>' +
    '</div>';
  }

  /** Client name + phone / email / reference rows (Figma "Summary Description" list). */
  function contactCard(contact) {
    var state = getState();
    var ctx = state.payableContext || {};
    var phone = (contact && contact.phone) || '';
    var email = (contact && contact.email) || '';
    var reference = ctx.billNumber || state.billNumber || '';
    var link = 'text-sm leading-5 font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300';

    return '<dl class="flex w-full flex-col gap-2">' +
      '<div><dt class="sr-only">Company</dt>' +
        '<dd class="text-base leading-6 font-semibold text-gray-900 dark:text-white">' + escapeHtml(clientName()) + '</dd></div>' +
      copyRow('Phone Number', phone
        ? '<a href="tel:' + escapeHtml(phone.replace(/[^\d+]/g, '')) + '" class="' + link + '">' + escapeHtml(phone) + '</a>'
        : '<span class="text-sm text-gray-500 dark:text-gray-400">—</span>', phone) +
      copyRow('Email Address', email
        ? '<a href="mailto:' + escapeHtml(email) + '" class="' + link + '">' + escapeHtml(email) + '</a>'
        : '<span class="text-sm text-gray-500 dark:text-gray-400">—</span>', email) +
      copyRow('Reference', '<span class="text-sm leading-5 font-medium text-gray-900 dark:text-white">' + escapeHtml(reference || '—') + '</span>', reference) +
    '</dl>';
  }

  document.addEventListener('click', function (event) {
    var btn = event.target.closest('[data-ob-copy]');
    if (!btn) return;
    var value = btn.getAttribute('data-ob-copy');
    if (!value || !navigator.clipboard) return;
    navigator.clipboard.writeText(value).then(function () {
      var status = btn.querySelector('[data-ob-copied]');
      clearTimeout(btn._copiedTimer);
      btn.setAttribute('data-copied', '');
      status.textContent = 'Copied';
      btn._copiedTimer = setTimeout(function () {
        btn.removeAttribute('data-copied');
        status.textContent = '';
      }, 2000);
    });
  });

  // ---- Dialog shell -----------------------------------------------------------

  // Dialog close (X) button = the Supplier Portal "Decline Payment" X (20px, stroke 1.5, p-1, rounded-md, gray-400,
  // hover gray-100 / gray-500, dark white/10 / gray-300). The Disburse onboarding flow keeps its Figma X.
  var CLOSE_FLAT = 'rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400';
  var CLOSE_ICON_FLAT = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="size-5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>';

  function isDisburse() {
    return location.pathname.indexOf('/pages/onboarding/') !== -1;
  }

  /** The dialog X: `attrs` e.g. 'data-ob-modal-close', `extra` positioning classes (e.g. '-m-1.5'). */
  function closeButton(attrs, extra, legacy) {
    if (legacy === undefined) legacy = isDisburse();
    if (legacy) {
      return '<button type="button" ' + attrs + ' class="' + (extra ? extra + ' ' : 'm-1 ') + 'inline-flex cursor-pointer items-center justify-center rounded-md p-1.5 hover:bg-gray-100 dark:hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">' +
        '<span class="sr-only">Close</span>' +
        '<img src="' + ASSETS + 'icon-x-mark-mini.svg" alt="" width="20" height="20" class="size-5">' +
      '</button>';
    }
    return '<button type="button" ' + attrs + ' class="' + (extra ? extra + ' ' : '') + CLOSE_FLAT + '"><span class="sr-only">Close</span>' + CLOSE_ICON_FLAT + '</button>';
  }

  /**
   * Opens a dialog. `body` is the HTML below the close button; `labelledBy`
   * names the heading id. Returns the backdrop element.
   *
   * Tailwind Plus modal pattern: the backdrop is fixed and scrolls; the panel
   * keeps its natural height, centred with 24px above and below. A panel taller
   * than the screen scrolls as a whole (X, content and buttons together); the
   * page behind stays put.
   *
   * opts.header    HTML above `body` (dialogs with a title bar); usually with
   *                opts.bare.
   * opts.footer    HTML below `body`: the dialog's buttons.
   * opts.bare      no built-in close (X) row.
   * opts.backdrop 'flat' | 'blur' (see the header); default by page path.
   * opts.panelClass replaces the default 512px panel classes. A panel with its
   *                own inner scroller (Review and agree, the document viewer)
   *                caps itself with max-h-[min(752px,calc(100dvh-3rem))] and a
   *                body root with min-h-0.
   */
  function open(body, labelledBy, opts) {
    opts = opts || {};
    var blur = opts.backdrop ? opts.backdrop === 'blur' : location.pathname.indexOf('/pages/onboarding/') !== -1;
    // A dialog replacing one that is still open or leaving: no second backdrop fade.
    var replacing = !!(current || leaving);
    var lastFocus = null; // set below: a stack keeps its opener, else what has focus after the old dialog closed
    var stacked = false;
    if (popTimer) { clearTimeout(popTimer); popTimer = null; stacked = true; lastFocus = popFocus; } // close-then-open inside a stack
    if (opts.stack && current) {
      // Park the open dialog under the new one: visible, inert, no key handler; the new backdrop fades in above it.
      lastFocus = document.activeElement;
      if (leaving) removeLeaving();
      current.backdrop.setAttribute('inert', '');
      document.removeEventListener('keydown', current.onKeydown);
      parked.push(current);
      current = null;
      replacing = false;
      stacked = true;
    } else if (current) {
      if (current.stacked) { stacked = true; lastFocus = current.lastFocus; }
      close(true);
    }
    if (!stacked) lastFocus = document.activeElement; // as before: after close() put focus back
    // Flat: the old dialog keeps fading out under the new one (crossfade, the backdrop never dips).
    if (leaving && blur) removeLeaving();
    var panelClass = opts.panelClass || 'relative flex w-full max-w-[512px] flex-col rounded-lg bg-white dark:bg-gray-900 shadow-xl';
    var wrap = document.createElement('div');
    wrap.innerHTML =
      '<div data-ob-modal class="fixed inset-0 z-50 overflow-y-auto' + (blur ? ' bg-black/75 backdrop-blur-[5px]' : '') + '">' +
        (blur ? '' : '<div data-ob-modal-scrim class="' + SCRIM_CLASS + '"></div>') +
        '<div data-ob-modal-frame class="' + (blur ? '' : 'relative ') + 'flex min-h-full items-center justify-center px-4 py-6">' +
        '<div role="dialog" aria-modal="true" tabindex="-1" data-ob-modal-dialog aria-labelledby="' + labelledBy + '" ' +
          'class="' + panelClass + (blur ? '' : PANEL_MOTION) + ' focus:outline-none">' +
          (opts.bare ? '' :
          '<div class="flex h-14 shrink-0 ' + (blur ? 'items-end' : 'items-start justify-end') + ' px-4 pt-4">' +
            closeButton('data-ob-modal-close', '', blur) +
          '</div>') +
          (opts.header ? '<div data-ob-modal-header class="contents">' + opts.header + '</div>' : '') +
          '<div data-ob-modal-body class="flex min-h-0 flex-auto flex-col">' + body + '</div>' +
          (opts.footer ? '<div data-ob-modal-footer class="flex shrink-0 flex-col">' + opts.footer + '</div>' : '') +
        '</div>' +
        '</div>' +
      '</div>';
    var backdrop = wrap.firstElementChild;
    var dialog = backdrop.querySelector('[data-ob-modal-dialog]');
    var scrim = backdrop.querySelector('[data-ob-modal-scrim]');

    function onKeydown(event) {
      // A native modal <dialog> opened over this one (e.g. SMART Enroll Invite People over Submit) owns its keys: Esc closes
      // only it and Tab stays in it.
      var t = event.target;
      if (t && t.closest && !backdrop.contains(t) && t.closest('dialog[open]')) return;
      // A dialog marked busy (e.g. "processing") can't be dismissed.
      if (event.key === 'Escape') { if (!backdrop.hasAttribute('data-busy')) close(); return; }
      if (event.key !== 'Tab') return;
      // Keep focus inside the dialog. The list is built at keydown time and skips what Tab skips (disabled, hidden,
      // tabindex=-1, unchecked radios of a group with a checked one), else a disabled last button let Tab escape.
      var focusable = Array.prototype.filter.call(
        dialog.querySelectorAll('a[href], button, input, select, textarea, [tabindex]'),
        function (el) {
          if (el.disabled || el.getAttribute('tabindex') === '-1' || el.offsetParent === null) return false;
          if (el.closest('[inert], fieldset:disabled')) return false;
          if (el.type === 'hidden') return false;
          if (el.type === 'radio' && el.name) {
            var group = dialog.querySelectorAll('input[type="radio"][name="' + (window.CSS && CSS.escape ? CSS.escape(el.name) : el.name) + '"]');
            var checked = Array.prototype.filter.call(group, function (r) { return r.checked; })[0];
            return checked ? el === checked : el === group[0];
          }
          return true;
        }
      );
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      var active = document.activeElement;
      if (!dialog.contains(active)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); }
      else if (event.shiftKey && (active === first || active === dialog)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus(); }
    }

    backdrop.addEventListener('click', function (event) {
      if (backdrop.hasAttribute('data-busy')) return;
      if (event.target === backdrop || event.target === scrim || event.target.hasAttribute('data-ob-modal-frame') ||
        event.target.closest('[data-ob-modal-close]')) close();
    });

    // Stacked (dark): a 1px white/10 edge so the panel separates from the dimmed dark dialog behind (Tailwind Plus dark panel).
    if (stacked) dialog.classList.add('dark:outline', 'dark:-outline-offset-1', 'dark:outline-white/10');
    current = { backdrop: backdrop, scrim: scrim, dialog: dialog, onKeydown: onKeydown, lastFocus: lastFocus, flat: !blur, stacked: stacked };
    if (!blur) {
      // Start closed; open on the next frames so the transition runs.
      dialog.setAttribute('data-closed', '');
      dialog.setAttribute('data-enter', '');
      if (!replacing) { scrim.setAttribute('data-closed', ''); scrim.setAttribute('data-enter', ''); }
    }
    document.body.appendChild(backdrop);
    if (!blur) {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          dialog.removeAttribute('data-closed');
          scrim.removeAttribute('data-closed');
        });
      });
      setTimeout(function () { dialog.removeAttribute('data-enter'); scrim.removeAttribute('data-enter'); }, 300);
    }
    document.documentElement.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeydown);
    // Focus the dialog itself so no field looks active until the user picks one.
    dialog.focus({ preventScroll: true });
    return backdrop;
  }

  /**
   * Swaps the content of the open dialog in place (multi-step dialogs such as the document
   * viewer's Previous / Next): same panel, backdrop and focus trap, no close and re-open, so
   * nothing flashes or re-animates. parts: { header, body, footer, labelledBy } (HTML strings;
   * a missing part is left as it is). Returns the backdrop, or null when no dialog is open.
   */
  function swap(parts) {
    if (!current) return null;
    parts = parts || {};
    var dialog = current.dialog;
    var header = dialog.querySelector('[data-ob-modal-header]');
    var body = dialog.querySelector('[data-ob-modal-body]');
    var footer = dialog.querySelector('[data-ob-modal-footer]');
    if (parts.header != null && header) header.innerHTML = parts.header;
    if (parts.body != null && body) { body.innerHTML = parts.body; body.scrollTop = 0; }
    if (parts.footer != null && footer) footer.innerHTML = parts.footer;
    if (parts.labelledBy) dialog.setAttribute('aria-labelledby', parts.labelledBy);
    // The control that was clicked is gone: keep focus inside the dialog.
    if (!dialog.contains(document.activeElement)) dialog.focus({ preventScroll: true });
    return current.backdrop;
  }

  function reducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function removeLeaving() {
    if (leaving) { leaving.remove(); leaving = null; }
  }

  /** Brings the parked dialog back after its stacked top closed (no open() came in between). */
  function popParked() {
    popTimer = null;
    var back = parked.pop();
    if (!back) return;
    current = back;
    back.backdrop.removeAttribute('inert');
    document.addEventListener('keydown', back.onKeydown);
    document.documentElement.style.overflow = 'hidden';
    var to = popFocus && popFocus.isConnected && back.dialog.contains(popFocus) && popFocus.offsetParent !== null ? popFocus : back.dialog;
    popFocus = null;
    to.focus({ preventScroll: true });
  }

  // replacing = called by open() for a dialog that takes this one's place (no focus restore, no pop).
  function close(replacing) {
    if (!current) return;
    var closing = current;
    current = null;
    if (closing.flat && !reducedMotion()) {
      // Leave: 200ms ease-in; the node can't catch pointer or keyboard events meanwhile.
      leaving = closing.backdrop;
      leaving.classList.add('pointer-events-none');
      leaving.setAttribute('aria-hidden', 'true');
      // A dead node must not answer id / data-ob-modal lookups meant for the dialog that replaces it.
      [leaving].concat([].slice.call(leaving.querySelectorAll('*'))).forEach(function (el) {
        el.removeAttribute('id');
        [].slice.call(el.attributes).forEach(function (a) { if (a.name.indexOf('data-ob-modal') === 0) el.removeAttribute(a.name); });
      });
      [closing.scrim, closing.dialog].forEach(function (el) {
        el.removeAttribute('data-enter');
        el.setAttribute('data-leave', '');
        el.setAttribute('data-closed', '');
      });
      var node = leaving;
      setTimeout(function () { node.remove(); if (leaving === node) leaving = null; }, 200);
    } else {
      closing.backdrop.remove();
    }
    document.removeEventListener('keydown', closing.onKeydown);
    if (closing.stacked) {
      // Top of a stack: the parked dialog comes back on the next task (an open() before that replaces the top instead).
      if (replacing !== true && !popTimer) { popFocus = closing.lastFocus; popTimer = setTimeout(popParked, 0); }
      return;
    }
    document.documentElement.style.overflow = '';
    if (closing.lastFocus && closing.lastFocus.focus) closing.lastFocus.focus();
  }

  /**
   * Focuses an invalid field and scrolls the dialog so the field and its error
   * message both show. Plain focus() brings only the field into view and can
   * leave the message below the screen edge.
   */
  function revealField(field, errorEl) {
    field.focus({ preventScroll: true });
    var scroller = field.closest('[data-ob-modal]');
    if (!scroller) return;
    var view = scroller.getBoundingClientRect();
    var top = field.getBoundingClientRect().top;
    var bottom = (errorEl && !errorEl.classList.contains('hidden') ? errorEl : field).getBoundingClientRect().bottom;
    var GAP = 24;
    if (bottom + GAP > view.bottom) scroller.scrollTop += Math.min(bottom + GAP - view.bottom, top - GAP - view.top);
    else if (top - GAP < view.top) scroller.scrollTop -= view.top - (top - GAP);
  }

  return {
    BUTTON_BASE: BUTTON_BASE,
    BUTTON: BUTTON,
    PRIMARY_BUTTON: PRIMARY_BUTTON,
    PRIMARY_BUTTON_MD: PRIMARY_BUTTON_MD,
    SECONDARY_BUTTON_MD: SECONDARY_BUTTON_MD,
    validateData: validateData,
    loadJson: loadJson,
    escapeHtml: escapeHtml,
    agreementHtml: agreementHtml,
    clientName: clientName,
    loadContact: loadContact,
    illustration: illustration,
    contactCard: contactCard,
    copyButton: copyButton,
    closeButton: closeButton,
    open: open,
    swap: swap,
    close: close,
    revealField: revealField
  };
})();

window.OBContact = (function () {
  'use strict';

  var M = window.OBModal;

  function open() {
    M.loadContact().then(function (contact) {
      M.open(
        '<div class="flex flex-col items-center gap-6 px-6 pb-6">' +
          '<div class="flex w-full flex-col items-center gap-4">' +
            M.illustration('icon-menu-lined.svg', 'bg-blue-50 dark:bg-blue-500/10') +
            '<h2 id="ob-contact-title" class="w-full text-center text-lg leading-6 font-medium text-gray-900 dark:text-white">Contact Us</h2>' +
          '</div>' +
          M.contactCard(contact) +
        '</div>',
        'ob-contact-title',
        { footer: '<div class="flex flex-col px-6 pb-6"><button type="button" data-ob-modal-close class="' + M.PRIMARY_BUTTON + '">OK</button></div>' }
      );
    });
  }

  return { open: open };
})();
