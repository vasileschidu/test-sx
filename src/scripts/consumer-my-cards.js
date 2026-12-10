/**
 * consumer-my-cards.js
 * Consumer Portal — My Cards: the virtual cards issued when a person claimed a
 * Smart Disburse payment to a card.
 *
 * Two views on one page, the same way Payment Program Configuration does it:
 *   list  — stacked rows (the Payment Preferences card pattern), search,
 *           Active only, filter by sender/status, Show all
 *   card  — balances, card details, reveal, and transaction history
 * The open card lives in the URL (?card=<id>), so browser back/forward,
 * reload and shared links all land on the right view, and the breadcrumb
 * gains a "My Cards › <card>" step. Each view shows a deliberate skeleton first.
 */
(function () {
  'use strict';

  var LOAD_MIN_MS = 1000;
  var LOAD_MAX_MS = 1500;
  var INITIAL_VISIBLE = 6;
  var PAGE_SIZES = [10, 25, 50];

  var cards = [];
  var loadTimer = null;
  var toastTimer = null;
  var listenersBound = false;
  var initGeneration = 0;

  var list = { search: '', activeOnly: false, senders: new Set(), statuses: new Set(), expanded: false, filterOpen: false };
  // Card transactions are split in two tabs (TCDM-5300, Anna's review; tabs like the Payables
  // table per Cristian's QA): Pending only, and Settled / Declined (+ Refunded). Each tab keeps
  // its own search, filter, sort and page.
  var TX_TABLES = {
    pending: { title: 'Pending Transactions', tab: 'Pending', statuses: ['Pending'], filter: false, empty: 'No pending transactions' },
    posted: { title: 'Settled and Declined Transactions', tab: 'Settled / Declined', statuses: ['Settled', 'Declined', 'Refunded'], filter: true, empty: 'No transactions match' }
  };
  var TX_TABLE_KEYS = ['pending', 'posted'];
  function newTxTable(pageSize) {
    return { search: '', statuses: new Set(), sortKey: 'dateTime', sortDir: 'desc', page: 1, pageSize: pageSize || 10, filterOpen: false };
  }
  function newDetail(cardId) {
    return { cardId: cardId, revealed: false, open: new Set(), activeTx: 'pending', tables: { pending: newTxTable(), posted: newTxTable() } };
  }
  var detail = newDetail(null);

  function $(id) { return document.getElementById(id); }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function money(n) {
    return '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function amountHtml(n, big, muted) {
    return '<span class="' + (big ? 'text-2xl/8 font-semibold' : 'text-sm font-medium') + ' tabular-nums ' + (muted ? 'text-gray-500 dark:text-gray-400' : 'text-gray-950 dark:text-white') + '">' + money(n) + '</span>' +
      '<span class="' + (big ? 'ml-1 text-base' : 'ml-1 text-sm') + ' font-normal text-gray-500 dark:text-gray-400">USD</span>';
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function formatDate(iso) {
    var d = new Date(iso);
    return isNaN(d.getTime()) ? '' : pad(d.getMonth() + 1) + '/' + pad(d.getDate()) + '/' + d.getFullYear();
  }

  function formatTxDate(iso) {
    var d = new Date(iso);
    return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatCreated(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.getDate() + ' ' + d.toLocaleDateString('en-US', { month: 'short' }) + ' ' + d.getFullYear() + ', ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function shortExpiry(exp) {
    var m = String(exp || '').match(/^(\d{2})\/(\d{2,4})$/);
    return m ? m[1] + '/' + m[2].slice(-2) : exp;
  }

  function findCard(id) {
    for (var i = 0; i < cards.length; i += 1) if (cards[i].id === id) return cards[i];
    return null;
  }

  function loadDelay() { return LOAD_MIN_MS + Math.random() * (LOAD_MAX_MS - LOAD_MIN_MS); }

  function later(fn) { clearTimeout(loadTimer); loadTimer = setTimeout(fn, loadDelay()); }

  function bar(w, h, strong) {
    return '<span class="pp-skel max-w-full' + (strong ? ' pp-skel-strong' : '') + '" style="width:' + w + ';height:' + h + '"></span>';
  }

  // ── Shared bits ──

  var CHEVRON_RIGHT = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-[18px] shrink-0 text-gray-400 transition-colors group-hover:text-gray-600 dark:group-hover:text-gray-300"><path fill-rule="evenodd" d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>';
  var CHEVRON_DOWN = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-[18px] transition-transform"><path fill-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>';
  function checkbox(attrs, checked, label) {
    return '<app-checkbox ' + attrs + (checked ? ' checked' : '') + '>' + escapeHtml(label) + '</app-checkbox>';
  }

  function miniCard(card) {
    // The thumbnail used by Payment Preferences' card list, so both read the same.
    if (window.PPComponents && window.PPComponents.createMiniCardComponent) {
      return window.PPComponents.createMiniCardComponent({ brand: card.network, last4: card.last4 });
    }
    return '<span class="block h-8 w-10 rounded-md bg-gray-900"></span>';
  }

  function brandLogo(brand, size) {
    return window.PPComponents && window.PPComponents.getCardBrandLogoMarkup
      ? window.PPComponents.getCardBrandLogoMarkup(brand, size)
      : '';
  }

  function showToast(message) {
    var toast = $('mc-toast');
    $('mc-toast-text').textContent = message;
    toast.classList.remove('opacity-0', 'translate-y-2');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.add('opacity-0', 'translate-y-2'); }, 3500);
  }

  function openDisputeDialog(card) {
    var dialog = $("mc-dispute-dialog");
    var contact = $("mc-dispute-contact");
    if (!dialog || !contact || typeof dialog.showModal !== "function") return;

    $("mc-dispute-payer").textContent = card.sentBy || "—";
    var emailSource = contact.querySelector('a[href^="mailto:"]');
    var phoneSource = contact.querySelector('a[href^="tel:"]');
    var email = $("mc-dispute-email");
    var phone = $("mc-dispute-phone");
    email.textContent = emailSource ? emailSource.textContent.trim() : "—";
    phone.textContent = phoneSource ? phoneSource.textContent.trim() : "—";
    if (emailSource) email.href = emailSource.href;
    else email.removeAttribute("href");
    if (phoneSource) phone.href = phoneSource.href;
    else phone.removeAttribute("href");

    if (!dialog.open) dialog.showModal();
  }

  // ── Request New Card (TCDM-5300): reason is required ──
  var REQUEST_REASONS = ['Lost', 'Stolen', 'Expired', 'Compromised'];   // Anna, 4 Dec 2026
  var SELECT_TRIGGER = 'grid h-10 w-full cursor-default grid-cols-1 items-center rounded-md bg-white py-0 pr-2 pl-3 text-left text-base/6 text-gray-900 outline-1 -outline-offset-1 outline-gray-300 hover:outline-gray-400 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 aria-expanded:outline-2 aria-expanded:-outline-offset-2 aria-expanded:outline-blue-600 aria-invalid:outline-red-300 aria-invalid:focus-visible:outline-red-600 aria-invalid:aria-expanded:outline-red-600 sm:text-sm/6 dark:bg-white/5 dark:text-white dark:outline-white/10 dark:hover:outline-white/20 dark:focus-visible:outline-blue-500 dark:aria-expanded:outline-blue-500 dark:aria-invalid:outline-red-400/50 dark:aria-invalid:focus-visible:outline-red-500 dark:aria-invalid:aria-expanded:outline-red-500';
  var SELECT_OPTIONS = 'max-h-60 w-(--button-width) overflow-auto rounded-md bg-white py-1 text-base shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(1)] transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none sm:text-sm dark:bg-gray-800 dark:outline-white/10';
  var SELECT_OPTION = 'group/option relative block cursor-default py-2 pr-9 pl-3 text-gray-900 select-none focus:bg-blue-600 focus:text-white focus:outline-hidden dark:text-white dark:focus:bg-blue-500';
  var SELECT_CHECK = '<span class="absolute inset-y-0 right-0 flex items-center pr-4 text-blue-600 group-not-aria-selected/option:hidden group-focus/option:text-white in-[el-selectedcontent]:hidden dark:text-blue-400"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg></span>';

  function reasonSelectHtml() {
    return '<el-select name="reason" class="block">' +
      '<button type="button" id="mc-request-reason-trigger" aria-labelledby="mc-request-reason-label" aria-describedby="mc-request-reason-error" class="' + SELECT_TRIGGER + '">' +
        '<el-selectedcontent class="col-start-1 row-start-1 flex items-center gap-2 pr-6 text-gray-900 dark:text-white"><span class="truncate text-gray-400 dark:text-gray-500">Select a reason</span></el-selectedcontent>' +
        '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="col-start-1 row-start-1 size-5 self-center justify-self-end text-gray-500 sm:size-4 dark:text-gray-400"><path d="M5.22 10.22a.75.75 0 0 1 1.06 0L8 11.94l1.72-1.72a.75.75 0 1 1 1.06 1.06l-2.25 2.25a.75.75 0 0 1-1.06 0l-2.25-2.25a.75.75 0 0 1 0-1.06ZM10.78 5.78a.75.75 0 0 1-1.06 0L8 4.06 6.28 5.78a.75.75 0 0 1-1.06-1.06l2.25-2.25a.75.75 0 0 1 1.06 0l2.25 2.25a.75.75 0 0 1 0 1.06Z" clip-rule="evenodd" fill-rule="evenodd" /></svg>' +
      '</button>' +
      '<el-options anchor="bottom start" popover class="' + SELECT_OPTIONS + '">' +
        REQUEST_REASONS.map(function (r) {
          return '<el-option value="' + r.toLowerCase() + '" class="' + SELECT_OPTION + '"><span class="block truncate font-normal group-aria-selected/option:font-semibold">' + r + '</span>' + SELECT_CHECK + '</el-option>';
        }).join('') +
      '</el-options></el-select>';
  }

  function requestReasonValue() {
    var picked = document.querySelector('#mc-request-reason el-option[aria-selected="true"]');
    return picked ? picked.getAttribute('value') : '';
  }

  function setRequestError(on) {
    var trigger = $('mc-request-reason-trigger');
    if (trigger) { if (on) trigger.setAttribute('aria-invalid', 'true'); else trigger.removeAttribute('aria-invalid'); }
    $('mc-request-reason-error').classList.toggle('hidden', !on);
  }

  function openRequestDialog(card) {
    var dialog = $('mc-request-dialog');
    if (!dialog || typeof dialog.showModal !== 'function') return;
    $('mc-request-card').textContent = card.name + ' •••• ' + card.last4;
    $('mc-request-reason').innerHTML = reasonSelectHtml();
    setRequestError(false);
    if (!dialog.open) dialog.showModal();
  }

  function submitRequest() {
    if (!requestReasonValue()) { setRequestError(true); return; }
    $('mc-request-dialog').close();
    showToast('New card requested. We’ll email you when it’s ready.');
  }

  function copyText(text, btn) {
    if (window.copyTextWithFeedback) { window.copyTextWithFeedback(text, btn); return; }
    try { navigator.clipboard.writeText(text); } catch (error) {}
    showToast('Copied to clipboard');
  }

  // ── Breadcrumb: My Cards › <card> ──

  function setBreadcrumb(cardName) {
    var nav = $('dynamic-breadcrumbs');
    var ol = nav && nav.querySelector('ol');
    if (!ol) return;
    var extra = ol.querySelector('[data-mc-crumb]');
    if (extra) extra.remove();
    var items = ol.querySelectorAll(':scope > li');
    var last = items.length ? items[items.length - 1] : null;
    var link = last ? last.querySelector('a') : null;
    if (!link) return;
    if (cardName) {
      link.setAttribute('href', window.location.pathname);
      link.setAttribute('data-mc-list-crumb', '');
      link.removeAttribute('aria-current');
      var li = last.cloneNode(true);
      li.setAttribute('data-mc-crumb', '');
      var cloned = li.querySelector('a');
      var label = document.createElement('span');
      label.setAttribute('aria-current', 'page');
      label.className = cloned ? cloned.className : 'ml-4 text-sm font-medium text-gray-500';
      label.textContent = cardName;
      if (cloned) cloned.replaceWith(label);
      ol.appendChild(li);
    } else {
      link.removeAttribute('data-mc-list-crumb');
      link.setAttribute('aria-current', 'page');
    }
  }

  // ════════════════════════════ LIST ════════════════════════════

  function listMatches() {
    var q = list.search.trim().toLowerCase();
    return cards.filter(function (c) {
      if (list.activeOnly && c.status !== 'active') return false;
      if (list.senders.size && !list.senders.has(c.sentBy)) return false;
      if (list.statuses.size && !list.statuses.has(c.status)) return false;
      if (!q) return true;
      return (c.name + ' ' + c.holderName + ' ' + c.last4 + ' ' + c.sentBy).toLowerCase().indexOf(q) !== -1;
    });
  }

  // "Card Provider" from the Consumer Portal Figma list: the 24x16 brand flag.
  function listFlag(network) {
    if (String(network || '').toLowerCase() === 'mastercard') {
      return MASTERCARD_FLAG.replace('h-5 w-[30px]', 'h-4 w-6');
    }
    return '<span class="inline-flex h-4 min-w-6 items-center justify-center rounded-[2px] bg-gray-200 px-1 text-[8px] font-semibold text-gray-700 uppercase">' + escapeHtml(network || 'Card') + '</span>';
  }

  function listRow(c) {
    var dim = c.status === 'inactive' ? ' opacity-50' : '';
    return '<a href="?card=' + encodeURIComponent(c.id) + '" data-open-card="' + escapeHtml(c.id) + '"' +
      ' class="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-lg bg-gray-50 p-3 transition-colors hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 sm:grid-cols-[40px_minmax(0,1fr)_minmax(0,1fr)_9rem_28px] sm:gap-x-6 dark:bg-white/5 dark:hover:bg-white/10">' +
      '<span class="flex w-10 shrink-0 items-start justify-center rounded-full py-2' + dim + '">' + listFlag(c.network) + '</span>' +
      '<span class="flex min-w-0 flex-col gap-1' + dim + '">' +
        '<span class="truncate text-sm/5 font-semibold text-gray-900 dark:text-gray-100">' + escapeHtml(c.holderName) + ' <span class="tabular-nums">•••• ' + escapeHtml(c.last4) + '</span></span>' +
        '<span class="text-sm/5 text-gray-500 dark:text-gray-400">Expiration ' + escapeHtml(c.expiration) + '</span>' +
      '</span>' +
      '<span class="col-start-2 flex min-w-0 flex-col gap-1 sm:col-start-auto' + dim + '">' +
        '<span class="text-sm/5 text-gray-500 dark:text-gray-400">Sent by</span>' +
        '<span data-sent-by="' + escapeHtml(c.sentBy) + '" class="w-fit truncate text-sm/5 font-medium text-slate-950 underline hover:text-gray-600 dark:text-white dark:hover:text-gray-300">' + escapeHtml(c.sentBy) + '</span>' +
      '</span>' +
      '<span class="col-start-2 whitespace-nowrap sm:col-start-auto sm:text-right">' + amountHtml(c.availableBalance) + '</span>' +
      '<span class="col-start-3 row-start-1 flex w-7 justify-center sm:col-start-auto sm:row-start-auto">' + CHEVRON_RIGHT + '</span>' +
    '</a>';
  }

  function listSkeleton() {
    var rows = '';
    for (var i = 0; i < INITIAL_VISIBLE; i += 1) {
      rows += '<div class="grid grid-cols-[40px_minmax(0,1fr)_minmax(0,1fr)_9rem_28px] items-center gap-6 rounded-lg bg-gray-50 p-3 dark:bg-white/5" aria-hidden="true">' +
        bar('2.5rem', '2rem', true) +
        '<span class="flex flex-col gap-1.5">' + bar('13rem', '0.9rem', true) + bar('8rem', '0.8rem', true) + '</span>' +
        '<span class="flex flex-col gap-1.5">' + bar('3.5rem', '0.8rem', true) + bar('7rem', '0.9rem', true) + '</span>' +
        bar('7rem', '0.9rem', true) + bar('1.25rem', '1.25rem', true) + '</div>';
    }
    return rows;
  }

  function renderList() {
    var body = $('mc-list-body');
    if (!body) return;
    var matches = listMatches();
    if (!matches.length) {
      body.innerHTML = '<div class="flex flex-col items-center rounded-2xl border border-dashed border-gray-300 bg-gray-50/80 px-6 py-10 text-center dark:border-white/10 dark:bg-white/5">' +
        '<p class="text-sm font-semibold text-gray-900 dark:text-white">' + (cards.length ? 'No cards match' : 'No cards yet') + '</p>' +
        '<p class="mt-1 text-sm text-gray-500 dark:text-gray-400">' + (cards.length ? 'Try a different search or clear the filters.' : 'Cards appear here when you claim a payment to a virtual card.') + '</p></div>';
    } else {
      var shown = list.expanded ? matches : matches.slice(0, INITIAL_VISIBLE);
      var html = shown.map(listRow).join('');
      if (matches.length > INITIAL_VISIBLE) {
        html += '<button type="button" data-mc-toggle class="mx-3 my-2 inline-flex cursor-pointer items-center gap-1 self-start rounded text-sm/5 font-semibold whitespace-nowrap text-gray-700 hover:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-300 dark:hover:text-gray-100" aria-expanded="' + list.expanded + '">' +
          '<span>' + (list.expanded ? 'Show Less' : 'Show all (' + matches.length + ')') + '</span>' +
          CHEVRON_DOWN.replace('transition-transform', 'transition-transform' + (list.expanded ? ' rotate-180' : '')) + '</button>';
      }
      body.innerHTML = html;
    }
    body.setAttribute('aria-busy', 'false');
    var count = list.senders.size + list.statuses.size;
    var badge = $('mc-filter-count');
    badge.textContent = count ? String(count) : '';
    badge.classList.toggle('hidden', !count);
    badge.classList.toggle('inline-flex', !!count);
  }

  function listFilterPanel() {
    var senders = Array.from(new Set(cards.map(function (c) { return c.sentBy; }))).sort();
    var group = function (title, items) {
      return '<div class="border-b border-gray-200 p-3 last:border-b-0 dark:border-white/10"><p class="mb-2 text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">' + title + '</p><div class="flex max-h-48 flex-col gap-2 overflow-y-auto">' + items + '</div></div>';
    };
    var clear = (list.senders.size || list.statuses.size)
      ? '<div class="flex justify-end p-2"><button type="button" data-mc-filter-clear class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded px-2 py-1 text-sm/5 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400">Clear All</button></div>' : '';
    return group('Sent by', senders.map(function (s) { return checkbox('data-mc-sender="' + escapeHtml(s) + '"', list.senders.has(s), s); }).join('')) +
      group('Status', [['active', 'Active'], ['inactive', 'Inactive']].map(function (s) { return checkbox('data-mc-status="' + s[0] + '"', list.statuses.has(s[0]), s[1]); }).join('')) +
      clear;
  }

  function setListFilterOpen(open) {
    list.filterOpen = open;
    var panel = $('mc-filter-panel');
    if (open) panel.innerHTML = listFilterPanel();
    panel.classList.toggle('hidden', !open);
    $('mc-filter-btn').setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  // ════════════════════════════ CARD PAGE ════════════════════════════

  // Same badge palette and icons as the Payments Received table.
  var TX_STATUS = {
    Settled: 'border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-400',
    Pending: 'border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-400',
    Declined: 'border-red-200 bg-red-100 text-red-800 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-400',
    Refunded: 'border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300'
  };
  var TX_STATUS_ICON = {
    Settled: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-3.5 shrink-0 text-green-500"><path fill-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" clip-rule="evenodd"/></svg>',
    Pending: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-3.5 shrink-0 text-yellow-500"><path fill-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm.75-13a.75.75 0 0 0-1.5 0v5c0 .414.336.75.75.75h4a.75.75 0 0 0 0-1.5h-3.25V5Z" clip-rule="evenodd"/></svg>',
    Declined: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-3.5 shrink-0 text-red-500"><path fill-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0v-4.5A.75.75 0 0 1 10 5Zm0 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clip-rule="evenodd"/></svg>',
    Refunded: ''
  };
  var ICON_SORT_PATH_UP = 'M10.53 3.47a.75.75 0 0 0-1.06 0L6.22 6.72a.75.75 0 1 0 1.06 1.06L10 5.06l2.72 2.72a.75.75 0 1 0 1.06-1.06l-3.25-3.25Z';
  var ICON_SORT_PATH_DOWN = 'M6.22 13.28a.75.75 0 0 1 1.06 0L10 15.94l2.72-2.66a.75.75 0 1 1 1.06 1.06l-3.25 3.19a.75.75 0 0 1-1.06 0l-3.25-3.19a.75.75 0 0 1 0-1.06Z';

  function txStatusBadge(status, label) {
    var icon = TX_STATUS_ICON[status] || '';
    return '<span class="inline-flex items-center gap-0.5 rounded-[4px] border py-0.5 ' + (icon ? 'pr-2 pl-1' : 'px-2') + ' text-sm/5 font-medium whitespace-nowrap ' + (TX_STATUS[status] || TX_STATUS.Refunded) + '">' + icon + escapeHtml(label || status) + '</span>';
  }

  // Sort affordance from the Payments Received header: neutral up/down arrows,
  // blue with the active direction emphasised.
  function sortIcon(st, key) {
    var dir = st.sortKey === key ? st.sortDir : '';
    var up = dir === 'asc' ? 'translate(10 5.6) scale(1.2) translate(-10 -5.6)' : '';
    var down = dir === 'desc' ? 'translate(10 14.4) scale(1.2) translate(-10 -14.4)' : '';
    var upOp = dir === 'desc' ? 'opacity-40' : (dir ? '' : 'opacity-70');
    var downOp = dir === 'asc' ? 'opacity-40' : (dir ? '' : 'opacity-70');
    return '<span class="inline-flex size-5 items-center justify-center ' + (dir ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400 group-hover:text-gray-600 dark:text-gray-500') + '">' +
      '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path class="' + upOp + '"' + (up ? ' transform="' + up + '"' : '') + ' fill-rule="evenodd" d="' + ICON_SORT_PATH_UP + '" clip-rule="evenodd"/><path class="' + downOp + '"' + (down ? ' transform="' + down + '"' : '') + ' fill-rule="evenodd" d="' + ICON_SORT_PATH_DOWN + '" clip-rule="evenodd"/></svg></span>';
  }

  function dots(n) {
    var out = '';
    for (var i = 0; i < n; i += 1) out += '<span class="size-1 rounded-full bg-current"></span>';
    return '<span class="flex gap-1">' + out + '</span>';
  }

  function cardVisual(c) {
    // "Card_VC" from the Consumer Portal Figma: flat #142435, 20px padding,
    // Roboto Mono details, square bottom so the details panel tucks under it.
    var mono = "font-['Roboto_Mono',ui-monospace,monospace]";
    var number = detail.revealed ? escapeHtml(c.fullNumber) : '•••• •••• •••• ' + escapeHtml(c.last4);
    return '<div class="relative z-10 flex h-[200px] w-full flex-col justify-end overflow-hidden rounded-t-xl border-[0.94px] border-white/30 bg-[#142435] p-5 text-white shadow-lg ' + mono + '">' +
      '<div class="flex h-[108px] flex-col justify-end">' +
        '<p class="font-[Inter] text-[28px] leading-8 font-bold tabular-nums">' + money(c.availableBalance) + '</p>' +
        '<div class="flex flex-col gap-2">' +
          '<p class="text-lg/6 whitespace-nowrap">' + number + '</p>' +
          '<div class="flex items-center gap-1 pl-14"><span class="text-[8px] leading-[normal] font-bold uppercase">Valid<br>Thru</span><span class="text-sm/6">' + escapeHtml(shortExpiry(c.expiration)) + '</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="flex h-9 items-end gap-4"><span class="min-w-0 flex-1 truncate text-sm/5 font-medium uppercase">' + escapeHtml(c.holderName) + '</span>' +
        (String(c.network || '').toLowerCase() === 'mastercard'
          ? '<img src="../../../assets/icons/mastercard-card-logo.svg" alt="Mastercard" class="h-[22px] w-auto shrink-0" />'
          : '<span class="[&>img]:h-[22px] [&>img]:w-auto">' + brandLogo(c.network, 'large') + '</span>') + '</div>' +
    '</div>';
  }

  function maskedPill(w) { return '<span class="inline-block h-[13px] rounded-full bg-gray-200 dark:bg-white/15" style="width:' + w + '"></span>'; }

  // Details panel from Figma: tucks 16px under the card (pt 28 = 12 + the overlap),
  // 12px padding, 120px label column, divider, then the reveal link.
  function cardSecrets(c) {
    var row = function (label, value) {
      return '<div class="flex items-center gap-4"><dt class="' + (detail.revealed ? '' : 'w-[120px] ') + 'shrink-0 text-sm/5 font-medium whitespace-nowrap text-gray-500 dark:text-gray-400">' + label + '</dt><dd class="flex min-w-0 flex-1 items-center justify-end gap-1 text-sm/5 whitespace-nowrap text-gray-900 tabular-nums dark:text-white">' + value + '</dd></div>';
    };
    var number = detail.revealed ? escapeHtml(c.fullNumber) : maskedPill('32px') + maskedPill('32px') + maskedPill('32px') + '<span class="ml-1">' + escapeHtml(c.last4) + '</span>';
    var eye = detail.revealed
      ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 text-blue-500 dark:text-blue-400"><path d="M2.35355 1.64645C2.15829 1.45118 1.84171 1.45118 1.64645 1.64645C1.45118 1.84171 1.45118 2.15829 1.64645 2.35355L13.6464 14.3536C13.8417 14.5488 14.1583 14.5488 14.3536 14.3536C14.5488 14.1583 14.5488 13.8417 14.3536 13.6464L2.35355 1.64645Z"/><path d="M15.1172 8.36887C14.7546 9.45913 14.1484 10.4383 13.3631 11.2418L11.2975 9.17615C11.4286 8.80857 11.5 8.41262 11.5 8C11.5 6.067 9.933 4.5 8 4.5C7.58738 4.5 7.19143 4.5714 6.82385 4.70253L5.17265 3.05133C6.04522 2.69587 6.99985 2.5 8.00035 2.5C11.3139 2.5 14.1243 4.64848 15.117 7.62697C15.1973 7.86768 15.1973 8.12812 15.1172 8.36887Z"/><path d="M10.5 8C10.5 8.12011 10.4915 8.23824 10.4752 8.35383L7.64617 5.52485C7.76176 5.50847 7.87989 5.5 8 5.5C9.38071 5.5 10.5 6.61929 10.5 8Z"/><path d="M8.35383 10.4752L5.52485 7.64617C5.50847 7.76176 5.5 7.87989 5.5 8C5.5 9.38071 6.61929 10.5 8 10.5C8.12011 10.5 8.23824 10.4915 8.35383 10.4752Z"/><path d="M4.5 8C4.5 7.58738 4.5714 7.19143 4.70253 6.82385L2.63662 4.75794C1.85124 5.56148 1.24498 6.54076 0.882274 7.63113C0.802188 7.87188 0.802265 8.13233 0.882492 8.37303C1.87522 11.3515 4.68565 13.5 7.99918 13.5C8.9998 13.5 9.95455 13.3041 10.8272 12.9485L9.17615 11.2975C8.80857 11.4286 8.41262 11.5 8 11.5C6.067 11.5 4.5 9.933 4.5 8Z"/></svg>'
      : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 text-blue-500 dark:text-blue-400"><path d="M8 10C9.10457 10 10 9.10457 10 8C10 6.89543 9.10457 6 8 6C6.89543 6 6 6.89543 6 8C6 9.10457 6.89543 10 8 10Z"/><path fill-rule="evenodd" clip-rule="evenodd" d="M0.882274 7.63113C1.87378 4.65047 4.68527 2.5 8.00035 2.5C11.3139 2.5 14.1243 4.64848 15.117 7.62697C15.1973 7.86768 15.1973 8.12812 15.1172 8.36887C14.1257 11.3495 11.3142 13.5 7.99918 13.5C4.68565 13.5 1.87522 11.3515 0.882492 8.37303C0.802265 8.13233 0.802188 7.87188 0.882274 7.63113ZM11.5 8C11.5 9.933 9.933 11.5 8 11.5C6.067 11.5 4.5 9.933 4.5 8C4.5 6.067 6.067 4.5 8 4.5C9.933 4.5 11.5 6.067 11.5 8Z"/></svg>';
    return '<div class="-mt-4 flex flex-col gap-3 rounded-lg border border-gray-200 px-3 pt-7 pb-3 dark:border-white/10">' +
      '<dl class="flex flex-col gap-2">' +
        row('Card Number', number) +
        row('Valid Thru', escapeHtml(c.expiration)) +
        row(window.CardNetwork.codeLabel(c.network || c.fullNumber), detail.revealed ? escapeHtml(c.cvc) : maskedPill('32px')) +
      '</dl>' +
      '<div class="flex flex-col gap-3">' +
        '<div class="h-px w-full bg-gray-200 dark:bg-white/10"></div>' +
        '<button type="button" data-mc-reveal class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded px-1.5 py-0.5 text-xs/4 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400 w-fit" aria-pressed="' + detail.revealed + '">' +
          eye + (detail.revealed ? 'Hide Details' : 'Reveal Details') +
        '</button>' +
        // TCDM-5302: issuing bank's cardholder T&C. TODO(confirm): real PDF per issuing bank; placeholder for now.
        '<a href="' + TERMS_PDF + '" target="_blank" rel="noopener" class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded px-1.5 py-0.5 text-xs/4 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400 w-fit">' +
          '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 text-blue-500 dark:text-blue-400"><path fill-rule="evenodd" d="M4 2a1.5 1.5 0 0 0-1.5 1.5v9A1.5 1.5 0 0 0 4 14h8a1.5 1.5 0 0 0 1.5-1.5V6.621a1.5 1.5 0 0 0-.44-1.06L9.94 2.439A1.5 1.5 0 0 0 8.878 2H4Zm1 5.75A.75.75 0 0 1 5.75 7h4.5a.75.75 0 0 1 0 1.5h-4.5A.75.75 0 0 1 5 7.75Zm0 3a.75.75 0 0 1 .75-.75h4.5a.75.75 0 0 1 0 1.5h-4.5a.75.75 0 0 1-.75-.75Z" clip-rule="evenodd"/></svg>' +
          'View Terms and Conditions<span class="sr-only"> (PDF, opens in a new tab)</span>' +
        '</a>' +
      '</div>' +
    '</div>';
  }

  var TERMS_PDF = '../../../assets/docs/cardholder-terms-placeholder.pdf';

  // Balance explanations from Anna (Consumer Portal review, 4 Dec 2026), TCDM-5300.
  var BALANCE_TIPS = {
    available: 'The funds you can use for new purchases right now. This is your current balance minus any pending transactions or holds that haven’t settled yet.',
    current: 'The total funds on this card based on settled transactions. Pending transactions and holds aren’t included yet, so this amount may be higher than your available balance.'
  };
  var ICON_INFO = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4.5"><path fill-rule="evenodd" clip-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" /></svg>';

  // Components skill "Information circle + Tooltip" (same markup as um-invite.js).
  function infoTip(id, label, text) {
    return '<span class="group/info relative inline-flex size-5 items-center justify-center">' +
      '<span tabindex="0" role="button" aria-describedby="' + id + '" class="inline-flex cursor-help rounded-full text-gray-400 hover:text-gray-900 focus-visible:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:text-white dark:focus-visible:text-white dark:focus-visible:outline-blue-400">' +
        '<span class="sr-only">About ' + escapeHtml(label) + '</span>' + ICON_INFO + '</span>' +
      '<span id="' + id + '" role="tooltip" class="pointer-events-none invisible absolute top-full left-1/2 z-30 mt-3 w-max max-w-64 -translate-x-2/5 sm:max-w-[343px] rounded-lg bg-gray-900 p-3 text-left text-sm/5 font-normal text-gray-100 opacity-0 shadow-xs transition-opacity duration-150 group-hover/info:visible group-hover/info:opacity-100 group-has-focus-visible/info:visible group-has-focus-visible/info:opacity-100 before:absolute before:-top-1 before:left-2/5 before:size-3 before:-translate-x-1/2 before:rotate-45 before:rounded-[2px] before:bg-inherit dark:bg-gray-950 dark:ring-1 dark:ring-white/10">' + escapeHtml(text) + '</span>' +
    '</span>';
  }

  function statTile(label, value, muted, tipKey) {
    return '<div class="flex flex-col gap-1 p-6"><span class="flex items-center gap-1 text-sm font-medium text-gray-500 dark:text-gray-400">' + label +
      (tipKey ? infoTip('mc-balance-tip-' + tipKey, label, BALANCE_TIPS[tipKey]) : '') + '</span>' +
      '<span class="flex items-baseline">' + amountHtml(value, true, muted) + '</span></div>';
  }

  function dlRow(label, valueHtml) {
    return '<div class="grid grid-cols-1 gap-1 py-1 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-0">' +
      '<dt class="text-sm font-medium text-gray-900 dark:text-gray-100">' + label + '</dt>' +
      '<dd class="text-sm text-gray-700 dark:text-gray-300">' + valueHtml + '</dd></div>';
  }

  var COPY_ICON = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path d="M7 3.5A1.5 1.5 0 0 1 8.5 2h3.879a1.5 1.5 0 0 1 1.06.44l3.122 3.12A1.5 1.5 0 0 1 17 6.622V12.5a1.5 1.5 0 0 1-1.5 1.5h-1v-3.379a3 3 0 0 0-.879-2.121L10.5 5.379A3 3 0 0 0 8.379 4.5H7v-1Z" /><path d="M4.5 6A1.5 1.5 0 0 0 3 7.5v9A1.5 1.5 0 0 0 4.5 18h7a1.5 1.5 0 0 0 1.5-1.5v-5.879a1.5 1.5 0 0 0-.44-1.06L9.44 6.439A1.5 1.5 0 0 0 8.378 6H4.5Z" /></svg>';

  // "Logo/Brand Flag" from the Consumer Portal Figma: the network mark on a
  // navy 30×20 badge, as the Payment Network row shows it.
  var MASTERCARD_FLAG = '<span role="img" aria-label="Mastercard" class="relative block h-5 w-[30px] shrink-0 overflow-hidden rounded-[2px] bg-[#01326f]"><svg class="absolute top-[18.6%] left-[15.63%] block h-[62.8%] w-[68.24%] max-w-none" viewBox="0 0 16.3802 10.0465" preserveAspectRatio="none" fill="none" aria-hidden="true"><path d="M10.4043 1.07422H5.97512V8.97237H10.4043V1.07422Z" fill="#FF5F00"/><path d="M6.25634 5.02454C6.25553 4.26378 6.42917 3.51281 6.76414 2.82849C7.0991 2.14418 7.5866 1.54447 8.18971 1.07476C7.44296 0.492439 6.54615 0.130329 5.6018 0.029814C4.65745 -0.0707008 3.70365 0.0944357 2.84941 0.50635C1.99517 0.918264 1.27496 1.56034 0.771083 2.35919C0.267207 3.15804 0 4.08143 0 5.02384C0 5.96624 0.267207 6.88964 0.771083 7.68849C1.27496 8.48734 1.99517 9.12941 2.84941 9.54132C3.70365 9.95324 4.65745 10.1184 5.6018 10.0179C6.54615 9.91734 7.44296 9.55523 8.18971 8.97291C7.58678 8.50335 7.0994 7.90386 6.76444 7.21981C6.42949 6.53575 6.25574 5.78506 6.25634 5.02454V5.02454Z" fill="#EB001B"/><path d="M16.3802 5.02395C16.3801 5.96643 16.1129 6.88988 15.6089 7.68876C15.1049 8.48764 14.3846 9.1297 13.5303 9.54155C12.6759 9.95341 11.722 10.1184 10.7776 10.0178C9.83322 9.91712 8.93641 9.55484 8.18971 8.97233C8.7924 8.50236 9.27965 7.9027 9.61469 7.21861C9.94973 6.53451 10.1238 5.78385 10.1238 5.02326C10.1238 4.26266 9.94973 3.512 9.61469 2.82791C9.27965 2.14381 8.7924 1.54416 8.18971 1.07418C8.93641 0.491677 9.83322 0.12939 10.7776 0.0287313C11.722 -0.0719277 12.6759 0.0931024 13.5303 0.504958C14.3846 0.916814 15.1049 1.55888 15.6089 2.35775C16.1129 3.15663 16.3801 4.08008 16.3802 5.02256V5.02395Z" fill="#F79E1B"/></svg></span>';

  function networkFlag(network) {
    if (String(network || '').toLowerCase() === 'mastercard') return MASTERCARD_FLAG;
    return '<span class="inline-flex h-5 items-center rounded bg-gray-100 px-1.5 text-xs font-semibold text-gray-700 uppercase dark:bg-white/10 dark:text-gray-300">' + escapeHtml(network || 'Card') + '</span>';
  }

  function cardDetails(c) {
    return '<div class="flex flex-col gap-4">' +
      '<h2 class="border-b border-gray-200 pb-4 text-base font-semibold text-gray-900 dark:border-white/10 dark:text-white">Card Details</h2>' +
      '<dl>' +
        dlRow('Admin Number', '<span class="inline-flex items-center gap-2 tabular-nums">' + escapeHtml(c.adminNumber) +
          '<button type="button" data-mc-copy="' + escapeHtml(c.adminNumber) + '" aria-label="Copy admin number" class="cursor-pointer rounded-md p-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-white/10">' + COPY_ICON + '</button></span>') +
        dlRow('Name on Card', escapeHtml(c.holderName)) +
        dlRow('Card Name', escapeHtml(c.name)) +
        dlRow('Created', escapeHtml(formatCreated(c.created))) +
        dlRow('Sent by', escapeHtml(c.sentBy)) +
        dlRow('Payment Network', networkFlag(c.network)) +
        dlRow('Address', '<span class="whitespace-pre-line">' + escapeHtml(c.address) + '</span>') +
        dlRow('Status', c.status === 'active' ? txStatusBadge('Settled', 'Active') : txStatusBadge('Refunded', 'Inactive')) +
      '</dl></div>';
  }

  function gearMenu() {
    var item = function (attr, icon, label) {
      return '<button type="button" ' + attr + ' class="flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left text-sm font-medium text-gray-700 hover:bg-gray-100 focus:bg-gray-100 focus:outline-hidden dark:text-gray-300 dark:hover:bg-white/5 dark:focus:bg-white/5">' + icon + label + '</button>';
    };
    return '<el-dropdown class="inline-block">' +
      '<button type="button" aria-label="Card actions" class="flex size-9 cursor-pointer items-center justify-center rounded-md bg-white text-gray-600 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 aria-expanded:inset-ring-2 aria-expanded:inset-ring-blue-600 dark:bg-white/10 dark:text-gray-300 dark:inset-ring-white/10 dark:hover:bg-white/20">' +
        '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M7.84 1.804A1 1 0 0 1 8.82 1h2.36a1 1 0 0 1 .98.804l.331 1.652a6.993 6.993 0 0 1 1.929 1.115l1.598-.54a1 1 0 0 1 1.186.447l1.18 2.044a1 1 0 0 1-.205 1.251l-1.267 1.113a7.047 7.047 0 0 1 0 2.228l1.267 1.113a1 1 0 0 1 .206 1.25l-1.18 2.045a1 1 0 0 1-1.187.447l-1.598-.54a6.993 6.993 0 0 1-1.929 1.115l-.33 1.652a1 1 0 0 1-.98.804H8.82a1 1 0 0 1-.98-.804l-.331-1.652a6.993 6.993 0 0 1-1.929-1.115l-1.598.54a1 1 0 0 1-1.186-.447l-1.18-2.044a1 1 0 0 1 .205-1.251l1.267-1.114a7.05 7.05 0 0 1 0-2.227L1.821 7.773a1 1 0 0 1-.206-1.25l1.18-2.045a1 1 0 0 1 1.187-.447l1.598.54A6.992 6.992 0 0 1 7.51 3.456l.33-1.652ZM10 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" clip-rule="evenodd" /></svg>' +
      '</button>' +
      '<el-menu anchor="bottom end" popover class="min-w-52 rounded-md bg-white py-1 shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(2)] dark:bg-gray-800 dark:outline-white/10 transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none">' +
        item('data-mc-statement', '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 text-gray-500"><path fill-rule="evenodd" d="M4.5 2A1.5 1.5 0 0 0 3 3.5v13A1.5 1.5 0 0 0 4.5 18h11a1.5 1.5 0 0 0 1.5-1.5V7.621a1.5 1.5 0 0 0-.44-1.06l-4.12-4.122A1.5 1.5 0 0 0 11.378 2H4.5Zm2.25 8.5a.75.75 0 0 0 0 1.5h6.5a.75.75 0 0 0 0-1.5h-6.5Zm0 3a.75.75 0 0 0 0 1.5h6.5a.75.75 0 0 0 0-1.5h-6.5Z" clip-rule="evenodd" /></svg>', 'Card statement') +
        item('data-mc-request', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" class="size-5 text-gray-500"><path stroke-linecap="round" stroke-linejoin="round" d="M2.25 8.25h19.5M2.25 9h19.5m-16.5 5.25h6m-6 2.25h3M18 13.5v4.5m2.25-2.25h-4.5M4.5 19.5h9m6-9V6.75A2.25 2.25 0 0 0 17.25 4.5h-12A2.25 2.25 0 0 0 3 6.75v10.5A2.25 2.25 0 0 0 5.25 19.5" /></svg>', 'Request new card') +
        item('data-mc-dispute', '<img src="../../../assets/icons/dispute-x-circle.svg" alt="" class="shrink-0" />', 'Dispute a transaction') +
      '</el-menu></el-dropdown>';
  }

  // ── Transactions (two tables: pending, posted) ──

  function txTable(key) { return detail.tables[key]; }

  // The card's transactions that belong in this table, before its own filters.
  function txBase(c, key) {
    var allowed = TX_TABLES[key].statuses;
    return c.transactions.filter(function (t) { return allowed.indexOf(t.status) !== -1; });
  }

  function txMatches(c, key) {
    var st = txTable(key);
    var q = st.search.trim().toLowerCase();
    var rows = txBase(c, key).filter(function (t) {
      if (st.statuses.size && !st.statuses.has(t.status)) return false;
      if (!q) return true;
      return (t.id + ' ' + t.merchant + ' ' + t.status).toLowerCase().indexOf(q) !== -1;
    });
    if (!st.sortKey) return rows;
    var dir = st.sortDir === 'asc' ? 1 : -1;
    var value = st.sortKey === 'amount'
      ? function (t) { return t.status === 'Refunded' ? -t.amount : t.amount; }
      : function (t) { return new Date(t.dateTime).getTime(); };
    return rows.slice().sort(function (a, b) { return (value(a) - value(b)) * dir; });
  }

  var TH = 'h-[52px] px-3 py-2 text-left text-xs font-medium tracking-[0.6px] whitespace-nowrap text-gray-500 uppercase dark:text-gray-400';
  var SEP = '<tr aria-hidden="true"><td colspan="6" class="bg-gray-200 p-0 dark:bg-white/10" style="height:1px;line-height:0;font-size:0"></td></tr>';

  function txAmount(t) {
    var neg = t.status === 'Refunded' || t.amount < 0;
    var n = Math.abs(t.amount);
    var text = neg ? '(' + money(n) + ')' : money(n);
    return '<span class="text-sm font-medium text-gray-950 tabular-nums dark:text-white">' + text + '</span><span class="ml-1 text-sm font-normal text-gray-500 dark:text-gray-400">USD</span>';
  }

  function txRow(t, last) {
    var open = detail.open.has(t.id);
    var main = '<tr data-mc-tx="' + escapeHtml(t.id) + '" class="h-[52px] cursor-pointer hover:bg-gray-50/60 dark:hover:bg-white/5' + (open ? ' bg-gray-50 dark:bg-white/5' : '') + '">' +
      '<td class="w-10 pl-3"><button type="button" aria-expanded="' + open + '" aria-label="Transaction details" class="rounded-md p-1 text-gray-500 hover:bg-gray-200 dark:hover:bg-white/10">' +
        '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4 transition-transform' + (open ? ' rotate-90' : '') + '"><path fill-rule="evenodd" d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg></button></td>' +
      '<td class="px-3 py-2 text-sm text-gray-500 tabular-nums dark:text-gray-400">' + escapeHtml(t.id) + '</td>' +
      '<td class="px-3 py-2 text-sm whitespace-nowrap text-gray-500 dark:text-gray-400">' + escapeHtml(formatTxDate(t.dateTime)) + '</td>' +
      '<td class="px-3 py-2 text-sm font-medium text-gray-900 dark:text-white">' + escapeHtml(t.merchant) + '</td>' +
      '<td class="px-3 py-2 text-right whitespace-nowrap">' + txAmount(t) + '</td>' +
      '<td class="px-3 py-2">' + txStatusBadge(t.status) + '</td>' +
    '</tr>' + (last && !open ? '' : SEP);
    if (!open) return main;
    var d = function (label, value) {
      return '<div class="grid grid-cols-1 gap-1 py-1.5 sm:grid-cols-[14rem_minmax(0,1fr)] sm:gap-4"><dt class="text-sm text-gray-500 dark:text-gray-400">' + label + '</dt><dd class="text-sm text-gray-900 dark:text-white">' + value + '</dd></div>';
    };
    return main + '<tr><td colspan="6" class="px-4 pt-4 pb-5 sm:pl-14">' +
      '<h3 class="border-b border-gray-200 pb-3 text-sm font-semibold text-gray-900 dark:border-white/10 dark:text-white">Transaction Details</h3>' +
      '<dl class="pt-2">' +
        d('Transaction Code', escapeHtml(t.transactionCode)) +
        d('Response Code', escapeHtml(t.responseCode)) +
        d('Response Description', escapeHtml(t.responseDescription)) +
        d('Merchant Category Code', escapeHtml(t.mcc) + ' <span class="text-gray-500 dark:text-gray-400">· ' + escapeHtml(t.mccDescription) + '</span>') +
        d('Transaction Type', escapeHtml(t.type)) +
        d('Merchant Location', '<span class="whitespace-pre-line">' + escapeHtml(t.merchantLocation) + '</span>') +
        d('Fee', amountHtml(t.fee)) +
      '</dl></td></tr>' + (last ? '' : SEP);
  }

  var PAGE_BTN = 'flex size-8 cursor-pointer items-center justify-center rounded-md border border-gray-300 bg-white text-gray-500 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-gray-400 dark:hover:bg-white/10 dark:disabled:hover:bg-white/5';
  function pageBtn(key, dir, label, path, disabled) {
    return '<button type="button" data-mc-table="' + key + '" data-mc-page="' + dir + '" aria-label="' + label + '"' + (disabled ? ' disabled' : '') + ' class="' + PAGE_BTN + '"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path fill-rule="evenodd" clip-rule="evenodd" d="' + path + '" /></svg></button>';
  }

  function sortTh(key, sortKey, label, right) {
    var st = txTable(key);
    var active = st.sortKey === sortKey ? st.sortDir : '';
    return '<th class="' + TH.replace('text-left', right ? 'text-right' : 'text-left') + '" aria-sort="' + (active === 'asc' ? 'ascending' : active === 'desc' ? 'descending' : 'none') + '">' +
      '<button type="button" data-mc-table="' + key + '" data-mc-sort="' + sortKey + '" class="group flex w-full cursor-pointer items-center gap-x-1 rounded-md ' + (right ? 'justify-end text-right' : 'text-left') + ' text-xs font-medium tracking-[0.6px] text-gray-500 uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-400"><span>' + label + '</span>' + sortIcon(st, sortKey) + '</button></th>';
  }

  function txPages(c, key) { return Math.max(1, Math.ceil(txMatches(c, key).length / txTable(key).pageSize)); }

  function txSection(c, key) {
    var st = txTable(key);
    var rows = txMatches(c, key);
    var pages = Math.max(1, Math.ceil(rows.length / st.pageSize));
    if (st.page > pages) st.page = pages;
    var slice = rows.slice((st.page - 1) * st.pageSize, st.page * st.pageSize);
    var start = rows.length ? (st.page - 1) * st.pageSize + 1 : 0;
    var end = Math.min(st.page * st.pageSize, rows.length);
    var sizes = PAGE_SIZES.map(function (n) { return '<option value="' + n + '"' + (n === st.pageSize ? ' selected' : '') + '>' + n + '</option>'; }).join('');
    var filtered = st.search.trim() || st.statuses.size;
    var emptyTitle = filtered ? 'No transactions match' : TX_TABLES[key].empty;
    var emptyText = filtered ? 'Try a different search or clear the filter.' : '';
    var body = slice.length ? slice.map(function (t, index) { return txRow(t, index === slice.length - 1); }).join('')
      : '<tr><td colspan="6" class="px-4 py-10 text-center"><p class="text-sm font-semibold text-gray-900 dark:text-white">' + emptyTitle + '</p>' + (emptyText ? '<p class="mt-1 text-sm text-gray-500 dark:text-gray-400">' + emptyText + '</p>' : '') + '</td></tr>';
    var table = '<div class="overflow-x-auto"><table class="w-full min-w-[720px]">' +
        '<thead><tr><th class="w-10"></th>' +
        '<th class="' + TH + '">Transaction ID</th>' +
        sortTh(key, 'dateTime', 'Date') +
        '<th class="' + TH + '">Merchant Details</th>' + sortTh(key, 'amount', 'Amount', true) +
        '<th class="' + TH + '">Status</th></tr><tr aria-hidden="true"><td colspan="6" class="bg-gray-200 p-0 dark:bg-white/10" style="height:1px;line-height:0;font-size:0"></td></tr></thead>' +
        '<tbody>' + body + '</tbody></table></div>';
    if (!rows.length) return table;
    return table +
      '<div class="flex flex-col items-end gap-3 border-t border-gray-200 pt-4 sm:flex-row sm:items-center sm:justify-end sm:gap-6 dark:border-white/10">' +
        '<div class="flex items-center gap-3 text-sm text-gray-700 dark:text-gray-300"><label for="mc-page-size-' + key + '">Rows per Page:</label><div class="grid grid-cols-1">' +
          '<select id="mc-page-size-' + key + '" data-mc-table="' + key + '" data-mc-page-size class="col-start-1 row-start-1 h-10 w-20 appearance-none rounded-md bg-white pr-8 pl-3 text-base text-gray-900 shadow-xs outline-1 -outline-offset-1 outline-gray-300 focus:outline-2 focus:-outline-offset-2 focus:outline-blue-600 dark:bg-white/5 dark:text-white dark:outline-white/10 dark:*:bg-gray-800">' + sizes + '</select>' +
          '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="pointer-events-none col-start-1 row-start-1 mr-2 size-5 self-center justify-self-end text-gray-500"><path fill-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg></div></div>' +
        '<p class="text-sm text-gray-700 dark:text-gray-300">Showing <span class="font-semibold">' + start + ' - ' + end + '</span> of <span class="font-semibold">' + rows.length + '</span> results</p>' +
        '<div class="flex items-center gap-2">' +
          pageBtn(key, 'first', 'First page', 'M15.79 14.77a.75.75 0 0 1-1.06.02l-4.5-4.25a.75.75 0 0 1 0-1.08l4.5-4.25a.75.75 0 1 1 1.04 1.08L11.832 10l3.938 3.71a.75.75 0 0 1 .02 1.06Zm-6 0a.75.75 0 0 1-1.06.02l-4.5-4.25a.75.75 0 0 1 0-1.08l4.5-4.25a.75.75 0 1 1 1.04 1.08L5.832 10l3.938 3.71a.75.75 0 0 1 .02 1.06Z', st.page <= 1) +
          pageBtn(key, 'prev', 'Previous page', 'M11.78 5.22a.75.75 0 0 1 0 1.06L8.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06l-4.25-4.25a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0Z', st.page <= 1) +
          pageBtn(key, 'next', 'Next page', 'M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z', st.page >= pages) +
          pageBtn(key, 'last', 'Last page', 'M10.21 14.77a.75.75 0 0 1 .02-1.06L14.168 10 10.23 6.29a.75.75 0 1 1 1.04-1.08l4.5 4.25a.75.75 0 0 1 0 1.08l-4.5 4.25a.75.75 0 0 1-1.06-.02Zm-6 0a.75.75 0 0 1 .02-1.06L8.168 10 4.23 6.29a.75.75 0 1 1 1.04-1.08l4.5 4.25a.75.75 0 0 1 0 1.08l-4.5 4.25a.75.75 0 0 1-1.06-.02Z', st.page >= pages) +
        '</div></div>';
  }

  function txFilterPanel(key) {
    var st = txTable(key);
    var items = TX_TABLES[key].statuses.map(function (s) {
      return checkbox('data-mc-table="' + key + '" data-mc-tx-status="' + s + '"', st.statuses.has(s), s);
    }).join('');
    return '<div class="p-3"><p class="mb-2 text-xs font-semibold tracking-wide text-gray-500 uppercase dark:text-gray-400">Status</p><div class="flex flex-col gap-2">' + items + '</div></div>' +
      (st.statuses.size ? '<div class="flex justify-end border-t border-gray-200 p-2 dark:border-white/10"><button type="button" data-mc-table="' + key + '" data-mc-tx-filter-clear class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded px-2 py-1 text-sm/5 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400">Clear</button></div>' : '');
  }

  // Tab strip = the Payables / Payments Received status tabs (pills with a count badge on sm+,
  // a native select on phones).
  function txTabs(c, active) {
    var options = '', tabs = '';
    TX_TABLE_KEYS.forEach(function (k) {
      var on = k === active;
      var n = txBase(c, k).length;
      options += '<option value="' + k + '"' + (on ? ' selected' : '') + '>' + TX_TABLES[k].tab + '</option>';
      tabs += '<button type="button" role="tab" data-mc-tx-tab="' + k + '" aria-selected="' + on + '"' + (on ? ' aria-current="page"' : '') +
        ' class="inline-flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm/5 font-medium ' +
        (on ? 'bg-blue-50 text-blue-600 dark:bg-blue-500/20 dark:text-blue-300' : 'text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200') + '">' +
        '<span>' + TX_TABLES[k].tab + '</span>' +
        '<span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs/4 font-medium border ' +
        (on ? 'border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-400' : 'border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300') +
        '">' + n + '</span></button>';
    });
    return '<div class="grid grid-cols-1 sm:hidden">' +
        '<select aria-label="Select a tab" data-mc-tx-tab-select class="col-start-1 row-start-1 w-full appearance-none rounded-md bg-white py-2 pr-8 pl-3 text-base text-gray-900 outline-1 -outline-offset-1 outline-gray-300 focus:outline-2 focus:-outline-offset-2 focus:outline-indigo-600 dark:bg-gray-800/50 dark:text-gray-100 dark:outline-white/10 dark:*:bg-gray-800 dark:focus:outline-indigo-500">' + options + '</select>' +
        '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="pointer-events-none col-start-1 row-start-1 mr-2 size-5 self-center justify-self-end fill-gray-500 dark:fill-gray-400"><path d="M4.22 6.22a.75.75 0 0 1 1.06 0L8 8.94l2.72-2.72a.75.75 0 1 1 1.06 1.06l-3.25 3.25a.75.75 0 0 1-1.06 0L4.22 7.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" fill-rule="evenodd" /></svg>' +
      '</div>' +
      '<nav aria-label="Transaction tabs" role="tablist" class="hidden items-center gap-6 sm:flex">' + tabs + '</nav>';
  }

  // The active tab: tab strip, search, filter (Settled / Declined only), table.
  function txBlock(c, key) {
    var st = txTable(key);
    var cfg = TX_TABLES[key];
    var count = txBase(c, key).length;
    var filter = cfg.filter
      ? '<div class="relative"><button type="button" data-mc-table="' + key + '" data-mc-tx-filter aria-expanded="' + st.filterOpen + '" class="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-white px-2.5 py-1.5 text-sm font-semibold whitespace-nowrap text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 dark:bg-white/5 dark:text-white dark:inset-ring-white/10 dark:hover:bg-white/10">' +
          '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path d="M10 4.75a.75.75 0 0 1 .75.75v3.75h3.75a.75.75 0 0 1 0 1.5h-3.75v3.75a.75.75 0 0 1-1.5 0v-3.75H5.5a.75.75 0 0 1 0-1.5h3.75V5.5a.75.75 0 0 1 .75-.75Z" /></svg>Filter' +
          (st.statuses.size ? '<span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs/4 font-medium border border-gray-200 bg-gray-100 text-gray-800 dark:border-white/15 dark:bg-white/10 dark:text-gray-300">' + st.statuses.size + '</span>' : '') +
        '</button><div id="mc-tx-filter-panel-' + key + '" data-mc-filter-panel class="absolute right-0 z-30 mt-2 w-56 overflow-hidden rounded-md bg-white shadow-lg outline-1 outline-black/5 dark:bg-gray-800 dark:outline-white/10' + (st.filterOpen ? '' : ' hidden') + '">' + (st.filterOpen ? txFilterPanel(key) : '') + '</div></div>'
      : '';
    var search = count
      ? '<div class="relative w-full sm:w-80"><div class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4 text-gray-400"><path fill-rule="evenodd" d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z" clip-rule="evenodd" /></svg></div>' +
          '<input id="mc-tx-search-' + key + '" data-mc-table="' + key + '" data-mc-tx-search type="search" autocomplete="off" placeholder="Search transactions" aria-label="Search ' + escapeHtml(cfg.title.toLowerCase()) + '" value="' + escapeHtml(st.search) + '" class="block h-8 w-full rounded-md border-0 bg-white py-0 pr-3 pl-9 text-sm font-medium text-gray-900 shadow-xs ring-1 ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-blue-600 focus:outline-none dark:bg-white/5 dark:text-white dark:ring-white/10 hover:not-focus:ring-gray-400 dark:hover:not-focus:ring-white/20 dark:focus:ring-blue-500" /></div>'
      : '';
    return '<div id="mc-tx-block-' + key + '" class="flex flex-col gap-3">' +
        '<div class="flex flex-col gap-3 sm:flex-row sm:items-center">' +
          txTabs(c, key) +
          (search || filter ? '<div class="flex gap-3 sm:ml-auto">' + search + filter + '</div>' : '') +
        '</div>' +
        '<div id="mc-tx-' + key + '">' + txSection(c, key) + '</div>' +
      '</div>';
  }

  function detailHtml(c) {
    return '<div class="flex items-center gap-3 border-b border-gray-200 px-4 py-4 sm:px-6 dark:border-white/10">' +
        '<button type="button" data-mc-back aria-label="Back to My Cards" class="flex size-8 cursor-pointer items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-white/10">' +
          '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" class="size-5"><path stroke-linecap="round" stroke-linejoin="round" d="M16 10H4m0 0 5-5m-5 5 5 5" /></svg></button>' +
        '<h1 class="min-w-0 flex-1 truncate text-lg font-semibold text-gray-950 dark:text-white">' + escapeHtml(c.name) + '</h1>' +
        gearMenu() +
      '</div>' +
      '<div class="grid grid-cols-1 gap-8 p-4 sm:p-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-0">' +
        '<div class="lg:border-r lg:border-gray-200 lg:pr-6 dark:lg:border-white/10">' + cardVisual(c) + cardSecrets(c) + '</div>' +
        '<div class="flex flex-col gap-8 lg:pl-6">' +
          '<div class="grid grid-cols-1 divide-y divide-gray-200 rounded-xl border border-gray-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0 dark:divide-white/10 dark:border-white/10">' +
            statTile('Available Balance', c.availableBalance, false, 'available') + statTile('Current Balance', c.fundedAmount, true, 'current') +
          '</div>' +
          cardDetails(c) +
        '</div>' +
      '</div>' +
      '<div class="mx-4 h-px bg-gray-200 sm:mx-6 dark:bg-white/10"></div>' +
      '<div class="flex flex-col gap-4 p-4 sm:p-6">' +
        '<h2 class="text-lg font-semibold text-gray-900 dark:text-white">Card Transaction History</h2>' +
        '<div id="mc-dispute-contact" class="flex items-start gap-3 rounded-lg bg-gray-50 px-4 py-3 text-sm text-gray-700 dark:bg-white/5 dark:text-gray-300">' +
          '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="mt-0.5 size-4 shrink-0 text-gray-400"><path fill-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" clip-rule="evenodd" /></svg>' +
          '<p>For dispute request you can contact: <a href="tel:8008903128" class="font-medium text-gray-900 dark:text-white">800-890-3128</a> or <a href="mailto:dispute-ticket@transcard.com" class="font-medium text-gray-900 dark:text-white">dispute-ticket@transcard.com</a></p>' +
        '</div>' +
        '<div id="mc-tx-panel">' + txBlock(c, detail.activeTx) + '</div>' +
      '</div>';
  }

  function detailSkeleton() {
    var dl = '';
    for (var i = 0; i < 7; i += 1) dl += '<div class="grid grid-cols-[14rem_1fr] gap-4 py-1.5"><span class="text-sm font-medium text-gray-900 dark:text-gray-100">' + ['Admin Number', 'Name on Card', 'Card Name', 'Created', 'Sent by', 'Payment Network', 'Address'][i] + '</span>' + bar(i === 6 ? '10rem' : '8rem', '1rem') + '</div>';
    var rows = '';
    for (var r = 0; r < 6; r += 1) rows += '<div class="grid grid-cols-[2rem_8rem_7rem_minmax(0,1fr)_8rem_5rem] items-center gap-3 border-b border-gray-200 py-4 dark:border-white/10">' + bar('1rem', '1rem') + bar('6rem', '0.9rem') + bar('5rem', '0.9rem') + bar('7rem', '0.9rem') + bar('6rem', '0.9rem') + bar('4rem', '1.2rem') + '</div>';
    return '<div class="flex items-center gap-3 border-b border-gray-200 px-4 py-4 sm:px-6 dark:border-white/10" aria-hidden="true">' + bar('2rem', '2rem') + bar('14rem', '1.4rem', true) + '<span class="ml-auto">' + bar('2.25rem', '2.25rem') + '</span></div>' +
      '<div class="grid grid-cols-1 gap-8 p-4 sm:p-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-0" aria-hidden="true">' +
        '<div class="lg:border-r lg:border-gray-200 lg:pr-6 dark:lg:border-white/10"><span class="pp-skel pp-skel-strong block aspect-[1.6/1] w-full rounded-xl"></span><div class="mt-3 flex flex-col gap-2">' + bar('100%', '1rem') + bar('100%', '1rem') + bar('100%', '1rem') + '</div></div>' +
        '<div class="flex flex-col gap-8 lg:pl-6"><div class="grid grid-cols-2 rounded-xl border border-gray-200 dark:border-white/10">' +
          '<div class="flex flex-col gap-2 p-5"><span class="text-sm text-gray-500">Available Balance</span>' + bar('9rem', '1.75rem') + '</div>' +
          '<div class="flex flex-col gap-2 p-5"><span class="text-sm text-gray-500">Current Balance</span>' + bar('9rem', '1.75rem') + '</div></div>' +
          '<div><h2 class="border-b border-gray-200 pb-4 text-base font-semibold text-gray-900 dark:border-white/10 dark:text-white">Card Details</h2><div class="pt-4">' + dl + '</div></div></div>' +
      '</div>' +
      '<div class="flex flex-col gap-4 p-4 sm:p-6" aria-hidden="true"><h2 class="text-lg font-semibold text-gray-900 dark:text-white">Card Transaction History</h2>' + bar('100%', '2.75rem') + rows + '</div>';
  }

  // Rows only (keeps focus in the search box) / the whole block (count, filter button).
  function renderTx(key) {
    var c = findCard(detail.cardId);
    var el = $('mc-tx-' + key);
    if (c && el) el.innerHTML = txSection(c, key);
  }
  function renderTxBlock(key) {
    var c = findCard(detail.cardId);
    var el = $('mc-tx-block-' + key);
    if (c && el) el.outerHTML = txBlock(c, key);
  }

  function showTxTab(key, focusTab) {
    var c = findCard(detail.cardId);
    var panel = $('mc-tx-panel');
    if (!c || !panel || !TX_TABLES[key]) return;
    TX_TABLE_KEYS.forEach(function (k) { txTable(k).filterOpen = false; });
    detail.activeTx = key;
    panel.innerHTML = txBlock(c, key);
    if (focusTab) { var b = panel.querySelector('[data-mc-tx-tab="' + key + '"]'); if (b) b.focus(); }
  }

  // ════════════════════════════ ROUTING ════════════════════════════

  function currentCardId() {
    try { return new URLSearchParams(window.location.search).get('card'); } catch (error) { return null; }
  }

  function showList(opts) {
    opts = opts || {};
    detail.cardId = null;
    $('mc-detail-view').classList.add('hidden');
    $('mc-list-view').classList.remove('hidden');
    setBreadcrumb(null);
    document.title = 'My Cards - Consumer Portal';
    if (opts.instant) { renderList(); return; }
    $('mc-list-body').setAttribute('aria-busy', 'true');
    $('mc-list-body').innerHTML = listSkeleton();
    later(renderList);
  }

  function showCard(id, opts) {
    opts = opts || {};
    var c = findCard(id);
    if (!c) { showList({ instant: true }); return; }
    if (detail.cardId !== id) {
      // A different card starts clean: details hidden, first page, no filters (page sizes kept).
      var sizes = { pending: detail.tables.pending.pageSize, posted: detail.tables.posted.pageSize };
      detail = newDetail(id);
      detail.tables.pending.pageSize = sizes.pending;
      detail.tables.posted.pageSize = sizes.posted;
    }
    $('mc-list-view').classList.add('hidden');
    var view = $('mc-detail-view');
    view.classList.remove('hidden');
    setBreadcrumb(c.name);
    document.title = c.name + ' - My Cards';
    window.scrollTo(0, 0);
    if (opts.instant) { view.innerHTML = detailHtml(c); return; }
    view.setAttribute('aria-busy', 'true');
    view.innerHTML = detailSkeleton();
    later(function () {
      if (currentCardId() !== id) return;
      view.setAttribute('aria-busy', 'false');
      view.innerHTML = detailHtml(c);
    });
  }

  function navigate(id) {
    var url = window.location.pathname + (id ? '?card=' + encodeURIComponent(id) : '');
    try { window.history.pushState({}, '', url); } catch (error) {}
    if (id) showCard(id); else showList();
  }

  // ── Actions ──

  // Card statement opens in the browser (TCDM-5302): a document view with Download CSV + Print / Save as PDF.
  function openStatement(c) {
    window.open('consumer-card-statement.html?card=' + encodeURIComponent(c.id), '_blank', 'noopener');
  }


  // ── Events ──

  function bind() {
    if (listenersBound) return;
    listenersBound = true;
    document.addEventListener('click', function (event) {
      var t = event.target;

      if (t.closest("[data-mc-dispute-close]")) {
        var disputeDialog = $("mc-dispute-dialog");
        if (disputeDialog && disputeDialog.open) disputeDialog.close();
        return;
      }
      if (t.closest('[data-mc-request-close]')) { $('mc-request-dialog').close(); return; }
      if (t.closest('[data-mc-request-submit]')) { submitRequest(); return; }
      // Picking a reason clears the error (el-select sets aria-selected after the click).
      if (t.closest('#mc-request-reason el-option')) { setTimeout(function () { if (requestReasonValue()) setRequestError(false); }, 0); return; }
      if (t.closest('#mc-request-dialog')) return;

      // "Sent by" inside a row goes to that payer's payments, not the card.
      var sender = t.closest('[data-sent-by]');
      if (sender) {
        event.preventDefault();
        window.location.href = 'consumer-payments-received.html';
        return;
      }
      var open = t.closest('[data-open-card]');
      if (open) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button === 1) return;   // new tab keeps working
        event.preventDefault();
        navigate(open.getAttribute('data-open-card'));
        return;
      }
      if (t.closest('[data-mc-toggle]')) { list.expanded = !list.expanded; renderList(); return; }
      if (t.closest('#mc-filter-btn')) { setListFilterOpen(!list.filterOpen); return; }
      if (t.closest('[data-mc-filter-clear]')) { list.senders.clear(); list.statuses.clear(); renderList(); setListFilterOpen(true); return; }
      if (list.filterOpen && !t.closest('#mc-filter-panel')) setListFilterOpen(false);

      if (t.closest('[data-mc-back]') || t.closest('[data-mc-list-crumb]')) { event.preventDefault(); navigate(null); return; }

      var c = findCard(detail.cardId);
      if (!c) return;
      if (t.closest('[data-mc-reveal]')) { detail.revealed = !detail.revealed; $('mc-detail-view').innerHTML = detailHtml(c); return; }
      var copy = t.closest('[data-mc-copy]');
      if (copy) { copyText(copy.getAttribute('data-mc-copy'), copy); return; }
      if (t.closest('[data-mc-statement]')) { openStatement(c); return; }
      if (t.closest('[data-mc-request]')) { openRequestDialog(c); return; }
      if (t.closest('[data-mc-dispute]')) {
        openDisputeDialog(c);
        return;
      }
      var txTab = t.closest('[data-mc-tx-tab]');
      if (txTab) { showTxTab(txTab.getAttribute('data-mc-tx-tab'), true); return; }
      var tableEl = t.closest('[data-mc-table]');
      var key = tableEl ? tableEl.getAttribute('data-mc-table') : '';
      var st = key ? txTable(key) : null;
      if (st && t.closest('[data-mc-tx-filter]')) { st.filterOpen = !st.filterOpen; renderTxBlock(key); return; }
      if (st && t.closest('[data-mc-tx-filter-clear]')) { st.statuses.clear(); st.page = 1; renderTxBlock(key); return; }
      // A click outside an open filter panel closes it.
      var closedFilter = false;
      TX_TABLE_KEYS.forEach(function (k) {
        if (txTable(k).filterOpen && !t.closest('#mc-tx-filter-panel-' + k)) { txTable(k).filterOpen = false; renderTxBlock(k); closedFilter = true; }
      });
      if (closedFilter) return;
      var sortBtn = st && t.closest('[data-mc-sort]');
      if (sortBtn) {
        // Same cycle as Payments Received: ascending, descending, then unsorted.
        var sortKey = sortBtn.getAttribute('data-mc-sort');
        if (st.sortKey !== sortKey) { st.sortKey = sortKey; st.sortDir = 'asc'; }
        else if (st.sortDir === 'asc') st.sortDir = 'desc';
        else { st.sortKey = ''; st.sortDir = ''; }
        st.page = 1; renderTx(key); return;
      }
      var nav = st && t.closest('[data-mc-page]');
      if (nav && !nav.disabled) {
        var pages = txPages(c, key);
        var dir = nav.getAttribute('data-mc-page');
        st.page = dir === 'first' ? 1 : dir === 'last' ? pages : dir === 'prev' ? st.page - 1 : st.page + 1;
        st.page = Math.max(1, Math.min(pages, st.page));
        renderTx(key);
        return;
      }
      var tx = t.closest('[data-mc-tx]');
      if (tx) {
        var id = tx.getAttribute('data-mc-tx');
        if (detail.open.has(id)) detail.open.delete(id); else detail.open.add(id);
        var block = tx.closest('[id^="mc-tx-block-"]');
        if (block) renderTx(block.id.replace('mc-tx-block-', ''));
      }
    });

    document.addEventListener('input', function (event) {
      if (event.target.id === 'mc-search') { list.search = event.target.value; renderList(); }
      if (event.target.hasAttribute && event.target.hasAttribute('data-mc-tx-search')) {
        var sk = event.target.getAttribute('data-mc-table');
        txTable(sk).search = event.target.value; txTable(sk).page = 1; renderTx(sk);
      }
    });

    document.addEventListener('change', function (event) {
      var t = event.target;
      if (t.id === 'mc-active-only') { list.activeOnly = t.checked; renderList(); return; }
      if (t.closest && t.closest('#mc-request-reason')) { if (requestReasonValue()) setRequestError(false); return; }
      if (t.hasAttribute('data-mc-sender')) {
        var s = t.getAttribute('data-mc-sender');
        if (t.checked) list.senders.add(s); else list.senders.delete(s);
        renderList(); setListFilterOpen(true); return;
      }
      if (t.hasAttribute('data-mc-status')) {
        var st = t.getAttribute('data-mc-status');
        if (t.checked) list.statuses.add(st); else list.statuses.delete(st);
        renderList(); setListFilterOpen(true); return;
      }
      if (t.hasAttribute('data-mc-tx-tab-select')) { showTxTab(t.value, false); return; }
      if (t.hasAttribute('data-mc-tx-status')) {
        var fk = t.getAttribute('data-mc-table');
        var ts = t.getAttribute('data-mc-tx-status');
        if (t.checked) txTable(fk).statuses.add(ts); else txTable(fk).statuses.delete(ts);
        txTable(fk).page = 1;
        renderTxBlock(fk);
        return;
      }
      if (t.hasAttribute('data-mc-page-size')) {
        var pk = t.getAttribute('data-mc-table');
        txTable(pk).pageSize = Number(t.value) || 10; txTable(pk).page = 1; renderTx(pk);
      }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape') return;
      if (list.filterOpen) setListFilterOpen(false);
      TX_TABLE_KEYS.forEach(function (k) {
        if (txTable(k).filterOpen) { txTable(k).filterOpen = false; renderTxBlock(k); }
      });
    });

    window.addEventListener('popstate', function () {
      if (!$('mc-list-view')) return;
      var id = currentCardId();
      if (id) showCard(id, { instant: true }); else showList({ instant: true });
    });
  }

  function init() {
    if (!$("mc-list-view")) return;
    clearTimeout(loadTimer);
    var generation = ++initGeneration;
    bind();
    var id = currentCardId();
    // First paint is a skeleton for whichever view the URL asks for.
    if (id) { $('mc-list-view').classList.add('hidden'); $('mc-detail-view').classList.remove('hidden'); $('mc-detail-view').innerHTML = detailSkeleton(); }
    else { $('mc-list-body').innerHTML = listSkeleton(); }
    Promise.resolve(window.DataSource ? window.DataSource.load('consumer-cards') : null)
      .catch(function () { return null; })
      .then(function (data) {
        if (generation !== initGeneration || !$("mc-list-view")) return;
        cards = data && Array.isArray(data.cards) ? data.cards : [];
        if (id && findCard(id)) showCard(id); else showList();
      });
  }

  window.initConsumerMyCards = init;
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
