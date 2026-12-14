/**
 * card-created.js
 * Step 5 "Complete Payment" for the Instant Virtual Card (Figma "5. Complete
 * Payment", node 19484:120301).
 *
 *   - Fills the card (payment amount, number, CVC, expiry, holder) and the
 *     receipt from the details saved by virtual-card.js.
 *   - Download Receipt opens the "Get your receipt" dialog. "Send and
 *     Continue" needs a valid email, saves it and downloads; "Skip" just
 *     downloads; X cancels.
 *     "Terms of Use" shows the terms, then comes back to the dialog.
 *   - The Bank Account flow's "Successfully Submitted!" (Figma node
 *     19555:96979, bank-submitted.html, data-cc-variant="bank") is the same
 *     page with the payment amount card in place of the Virtual Card and the
 *     bank details at the top of the receipt. The check flow's "Check Request
 *     Submitted!" (node 20325:93858, check-submitted.html,
 *     data-cc-variant="check") lists the check request, adds "How This Works"
 *     and has Finish / Download Receipt / Share Receipt: Share sends the PDF
 *     to the device's share sheet, or opens the "Get your receipt" email
 *     dialog where files can't be shared. The debit card flow's version
 *     (debit-submitted.html, data-cc-variant="debit") starts the receipt with
 *     the card.
 *   - Trademark Disclaimer toggles its text; "How to Use This Card" opens the
 *     sample Virtual Card dialog (onboarding-vc-how.js).
 *   - The download saves "Card Created!" + card + receipt as a PDF file
 *     (html-to-image + jsPDF, loaded on first use); Finish and Close leaves
 *     the flow.
 * Content: src/data/sd-card-created.json (+ sd-virtual-card.json for state
 * codes and the terms).
 *
 * UK flow (?flow=uk, Figma "FPS - Final Screen" 17977:18802): the bank receipt
 * is the US one with UK fields: Full Name, Sort Code and Account Number
 * (endings) | Billing Address, Date of Birth, NIN | Contact Info, the receipt
 * date in UK time ("Wed, 20 May 2026 18:05:01 (BST)", GMT in winter) and the
 * US Transaction ID; processing time Instant.
 *
 * UK Virtual Card (TCDM-5306, Figma "VCN - Final Screen" 17154:30109 / 17154:49798):
 * the US Card Created page in pounds; the card as SX CA (TCDM-5285): "EXP."
 * instead of VALID THRU, no "debit"; the holder is the person or, for a
 * business payee, the business. Receipt rows: Full Name, Date of Birth, NIN |
 * Mailing Address | Contact Info (Business: Legal Business Name, Date of
 * Incorporation, CRN | Primary Business Address | Contact Info), the UK receipt
 * date; "How to Use This Card" opens the Canada sample (sd-uk-vcard.js).
 */
(function () {
  'use strict';

  var DATA_PATH = '../../data/sd-card-created.json';
  var VC_DATA_PATH = '../../data/sd-virtual-card.json';
  var ASSETS = '../../assets/onboarding/';
  var FORM_URL = 'instant-virtual-card.html';
  var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var UK = !!(window.OBFlow && window.OBFlow.isUK && window.OBFlow.isUK());

  function getState() {
    return window.SDOnboardingContext ? window.SDOnboardingContext.getState() : {};
  }
  function saveState(patch) {
    if (window.SDOnboardingContext) window.SDOnboardingContext.saveState(patch);
  }
  function esc(v) { return window.OBModal.escapeHtml(v); }
  function $(sel) { return document.querySelector(sel); }

  function money(value, currency) {
    try {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency || 'USD' }).format(Number(value || 0));
    } catch (error) {
      return '$' + Number(value || 0).toFixed(2);
    }
  }

  /** → "Wed, Jul 01 2022 01:12:01 PM (ET)" */
  function receiptDate(date) {
    var parts = {};
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York', weekday: 'short', month: 'short', day: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
    }).formatToParts(date).forEach(function (p) { parts[p.type] = p.value; });
    return parts.weekday + ', ' + parts.month + ' ' + parts.day + ' ' + parts.year + ' ' +
      parts.hour + ':' + parts.minute + ':' + parts.second + ' ' + parts.dayPeriod + ' (ET)';
  }

  /** UK → "Wed, 20 May 2026 18:05:01 (BST)" (London time; "GMT" in winter). */
  function receiptDateUK(date) {
    var parts = {};
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/London', weekday: 'short', day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZoneName: 'short'
    }).formatToParts(date).forEach(function (p) { parts[p.type] = p.value; });
    return parts.weekday + ', ' + parts.day + ' ' + parts.month + ' ' + parts.year + ' ' +
      parts.hour + ':' + parts.minute + ':' + parts.second + ' (' + parts.timeZoneName + ')';
  }

  /** Expiry "MM/YY", `years` from the day the card was created. */
  function validThru(date, years) {
    return String(date.getMonth() + 1).padStart(2, '0') + '/' + String((date.getFullYear() + years) % 100).padStart(2, '0');
  }

  function transactionId() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
    var out = '';
    for (var i = 0; i < 20; i += 1) out += chars.charAt(Math.floor(Math.random() * chars.length));
    return out;
  }

  function stateCode(name, codes) {
    for (var code in codes) if (codes[code] === name) return code;
    return name;
  }

  // ---- Receipt details -------------------------------------------------------

  // Separators: SVGs in light, CSS borders in dark (the SVG greys are near-white on a dark receipt).
  var LINE = '<img src="' + ASSETS + 'cc-line-dashed.svg" alt="" width="268" height="1" class="block h-px w-full dark:hidden">' +
    '<span aria-hidden="true" class="hidden w-full border-t border-dashed border-white/15 dark:block"></span>';
  var LINE_SOLID = '<img src="' + ASSETS + 'cc-line-solid.svg" alt="" width="268" height="1" class="block h-px w-full dark:hidden">' +
    '<span aria-hidden="true" class="hidden w-full border-t border-white/15 dark:block"></span>';

  function item(label, lines) {
    return '<div class="flex flex-col">' +
      '<dt class="text-xs leading-4 font-medium text-[#6b7280] dark:text-gray-400">' + esc(label) + '</dt>' +
      lines.filter(Boolean).map(function (l) {
        return '<dd class="text-base leading-6 break-words text-[#111827] dark:text-white"><span data-ob-skeleton>' + esc(l) + '</span></dd>';
      }).join('') +
    '</div>';
  }

  // ---- Download (PDF) ----------------------------------------------------------

  var LIBS = [
    'https://cdnjs.cloudflare.com/ajax/libs/html-to-image/1.11.11/html-to-image.min.js',
    'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
  ];
  var libsReady = null;
  var fileName = 'Receipt.pdf';

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var tag = document.createElement('script');
      tag.src = src;
      tag.onload = resolve;
      tag.onerror = function () { reject(new Error('Could not load ' + src)); };
      document.head.appendChild(tag);
    });
  }

  var fontCss = null;

  /**
   * The capture is drawn from an SVG, which can't load web fonts by URL, so
   * the page's Google Fonts (Latin subset) are inlined as data URLs once.
   */
  function embedFonts() {
    var link = document.querySelector('link[href^="https://fonts.googleapis.com/css2"]');
    if (!link) return Promise.resolve('');
    fontCss = fontCss || fetch(link.href).then(function (res) { return res.text(); }).then(function (css) {
      var faces = css.split('@font-face').slice(1).filter(function (block, i, all) {
        // Google labels each block with the subset in a comment before it.
        var before = i === 0 ? css.split('@font-face')[0] : all[i - 1];
        return /\/\*\s*latin\s*\*\/\s*$/.test(before);
      });
      return Promise.all(faces.map(function (block) {
        var url = (block.match(/url\(([^)]+)\)/) || [])[1];
        if (!url) return '';
        return fetch(url).then(function (res) { return res.blob(); }).then(function (blob) {
          return new Promise(function (resolve) {
            var reader = new FileReader();
            reader.onload = function () { resolve('@font-face' + block.replace(url, reader.result).replace(/\/\*[^*]*\*\/\s*$/, '')); };
            reader.readAsDataURL(blob);
          });
        });
      })).then(function (rules) { return rules.join('\n'); });
    }).catch(function () { return ''; });
    return fontCss;
  }

  /**
   * Renders the success header, amount/card and receipt into an A4 PDF (jsPDF).
   * `keepLinks` leaves the in-page links in, for builds that run unprompted
   * (hiding them would make the page jump).
   */
  function buildPdf(keepLinks) {
    var hidden = keepLinks ? [] : Array.prototype.slice.call(document.querySelectorAll('[data-cc-no-pdf]'));
    libsReady = libsReady || Promise.all(LIBS.map(loadScript));
    return Promise.all([libsReady, embedFonts()]).then(function (all) {
      // Hidden for the capture only (a filtered node would still leave its space).
      hidden.forEach(function (el) { el.classList.add('hidden'); });
      return window.htmlToImage.toJpeg($('[data-cc-capture]'), {
        quality: 0.92,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        fontEmbedCSS: all[1]
      });
    }).then(function (jpeg) {
      hidden.forEach(function (el) { el.classList.remove('hidden'); });
      var img = new Image();
      img.src = jpeg;
      return img.decode().then(function () { return img; });
    }).then(function (img) {
      var pdf = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4', compress: true });
      var pageW = pdf.internal.pageSize.getWidth();
      var pageH = pdf.internal.pageSize.getHeight();
      var margin = 32;
      var scale = Math.min((pageW - margin * 2) / img.width, (pageH - margin * 2) / img.height);
      var w = img.width * scale;
      var h = img.height * scale;
      pdf.addImage(img.src, 'JPEG', (pageW - w) / 2, margin, w, h);
      return pdf;
    }).catch(function (error) {
      hidden.forEach(function (el) { el.classList.remove('hidden'); });
      libsReady = null;
      throw error;
    });
  }

  /** Runs `work` with `btn` disabled until it settles. */
  function busy(btn, work) {
    if (btn) btn.disabled = true;
    return work().catch(function (error) {
      if (!error || error.name !== 'AbortError') console.error('[card-created]', error);
    }).then(function () {
      if (btn) btn.disabled = false;
    });
  }

  /** Saves the receipt PDF. */
  function download() {
    busy($('[data-cc-download]'), function () {
      return buildPdf().then(function (pdf) { pdf.save(fileName); });
    });
  }

  var shareFile = null;

  /**
   * Builds the PDF for Share ahead of time: the browser only opens the share
   * sheet straight after a click, which is too short to render a PDF in.
   */
  function prepareShare() {
    if (!navigator.share) return;
    buildPdf(true).then(function (pdf) {
      shareFile = new File([pdf.output('blob')], fileName, { type: 'application/pdf' });
    }).catch(function () { shareFile = null; });
  }

  /**
   * Shares the receipt PDF with the device's share sheet; where that isn't
   * possible (no Web Share, files not supported, PDF not ready), `fallback`
   * opens the "Get your receipt" email dialog instead.
   */
  function share(fallback) {
    if (!navigator.share || !shareFile || (navigator.canShare && !navigator.canShare({ files: [shareFile] }))) {
      fallback();
      return;
    }
    navigator.share({ files: [shareFile], title: 'Payment receipt' }).catch(function (error) {
      if (error && error.name === 'AbortError') return;  // closed by the user
      fallback();
    });
  }

  // ---- "Get your receipt" dialog ---------------------------------------------

  /** `after` runs once the dialog is done (Send or Skip); by default the download. */
  function openReceipt(data, vcData, draft, after) {
    after = after || download;
    var M = window.OBModal;
    var F = window.OBField;
    var r = data.receipt;
    draft = draft || { email: '', consent: false, checked: false };

    var backdrop = M.open(
      '<div class="flex flex-col items-center gap-6 px-6 pb-6">' +
        '<div class="flex w-full flex-col items-center gap-4">' +
          M.illustration('icon-mail-notification.svg', 'bg-[#2b61df]/10') +
          '<div class="flex w-full flex-col items-center gap-2 text-center">' +
            '<h2 id="cc-receipt-title" class="text-lg leading-6 font-medium text-[#111827] dark:text-white">' + esc(r.title) + '</h2>' +
            '<p class="text-sm leading-5 text-[#6b7280] dark:text-gray-400">' + esc(r.text) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="flex w-full flex-col gap-1">' +
          '<label for="cc-receipt-email" class="' + F.LABEL + '">Email</label>' +
          '<div class="relative">' +
            '<input id="cc-receipt-email" data-cc-email type="email" autocomplete="email" inputmode="email" value="' + esc(draft.email) + '" aria-invalid="false" aria-describedby="cc-receipt-email-error" class="' + F.INPUT + '">' +
            F.errorIcon() +
          '</div>' +
          '<p id="cc-receipt-email-error" data-cc-email-error class="hidden ' + F.ERROR_TEXT + '"></p>' +
        '</div>' +
        '<app-checkbox class="w-full" input-id="cc-receipt-consent" data-cc-consent>' + esc(r.consent) + ' ' +
          '<button type="button" data-cc-terms class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded px-2 py-1 text-sm/5 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400">' + esc(r.consentLink) + '</button>.' +
        '</app-checkbox>' +
      '</div>',
      'cc-receipt-title',
      {
        footer: '<div class="flex flex-col gap-4 px-6 pb-6">' +
          '<button type="button" data-cc-send class="' + M.PRIMARY_BUTTON + '">Send and Continue</button>' +
          '<button type="button" data-cc-skip class="' + M.BUTTON + ' border border-[#d1d5db] dark:border-white/10 bg-white dark:bg-white/5 text-[#374151] dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/10 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">Skip</button>' +
        '</div>'
      }
    );

    var input = backdrop.querySelector('[data-cc-email]');
    var error = backdrop.querySelector('[data-cc-email-error]');
    var consent = backdrop.querySelector('[data-cc-consent]');
    consent.checked = !!draft.consent;

    function message() {
      var v = input.value.trim();
      if (!v) return r.requiredMessage;
      if (!EMAIL_PATTERN.test(v)) return r.invalidMessage;
      return '';
    }
    function check() {
      var msg = message();
      F.setError(input, !!msg, error, msg);
      return !msg;
    }
    if (draft.checked) check();
    input.addEventListener('input', function () {
      if (draft.checked) check();
    });

    backdrop.querySelector('[data-cc-send]').addEventListener('click', function () {
      draft.checked = true;
      if (!check()) { M.revealField(input, error); return; }
      saveState({ receiptEmail: input.value.trim(), receiptEmailConsent: consent.checked });
      M.close();
      after();
    });
    backdrop.querySelector('[data-cc-skip]').addEventListener('click', function () {
      M.close();
      after();
    });

    // The terms replace this dialog for a moment, then bring it back as it was.
    backdrop.querySelector('[data-cc-terms]').addEventListener('click', function () {
      var terms = vcData.agreements[0];
      var keep = { email: input.value, consent: consent.checked, checked: draft.checked };
      // Same layout as the consents' "Review and agree" (onboarding-consents.js openReview):
      // the title bar stays put and the text box below it scrolls. Read-only, so no buttons.
      var termsBackdrop = M.open(
        '<div class="flex min-h-0 flex-1 flex-col p-6">' +
          '<div data-cc-terms-scroll tabindex="0" aria-label="' + esc(terms.title) + '" class="min-h-0 flex-1 overflow-y-auto rounded border border-[#e5e7eb] dark:border-white/10 bg-[#f9fafb] dark:bg-white/5 p-4 [scrollbar-color:rgba(17,24,39,0.5)_#f3f4f6] dark:[scrollbar-color:rgba(255,255,255,0.3)_transparent] [scrollbar-width:thin] focus-visible:outline-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">' +
            '<div class="flex flex-col gap-4 text-sm leading-5 text-[#374151] dark:text-gray-300">' +
              '<p class="text-base leading-6 font-semibold text-[#111827] dark:text-white">' + esc(terms.title) + '</p>' +
              M.agreementHtml(terms.body) +
            '</div>' +
          '</div>' +
        '</div>',
        'cc-terms-title',
        {
          bare: true,
          header: '<div class="flex shrink-0 items-center justify-between gap-2 border-b border-[#e5e7eb] dark:border-white/10 px-6 py-4">' +
            '<h2 id="cc-terms-title" class="text-base leading-6 text-[#111827] dark:text-white">' + esc(terms.name) + '</h2>' +
            '<button type="button" data-cc-terms-back class="inline-flex cursor-pointer items-center justify-center rounded-md p-1.5 hover:bg-gray-100 dark:hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">' +
              '<span class="sr-only">Close</span><img src="' + ASSETS + 'icon-x-mark-mini.svg" alt="" width="20" height="20" class="size-5"></button>' +
          '</div>',
          // Full height with a 16px gap on every side, like the SX document viewer (sx-onboarding.js).
          panelClass: 'relative flex h-[calc(100dvh-2rem)] w-full max-w-[1048px] flex-col overflow-hidden rounded-lg bg-white dark:bg-gray-900 shadow-lg ring-1 ring-black/5 dark:ring-white/10'
        }
      );
      var frame = termsBackdrop.querySelector('[data-ob-modal-frame]');
      frame.classList.remove('px-4', 'py-6');
      frame.classList.add('p-4');
      // Read-only: X goes back to the receipt as it was.
      termsBackdrop.querySelector('[data-cc-terms-back]').addEventListener('click', function () {
        openReceipt(data, vcData, keep, after);
      });
    });
  }

  // ---- "How This Works" (check) ---------------------------------------------

  function openCheckHow(how) {
    var M = window.OBModal;
    M.open(
      '<div class="flex flex-col items-center gap-6 px-6 pb-6">' +
        '<div class="flex w-full flex-col items-center gap-4">' +
          M.illustration('icon-mail-notification.svg', 'bg-[#2b61df]/10') +
          '<h2 id="cc-check-how-title" class="text-center text-lg leading-6 font-medium text-[#111827] dark:text-white">' + esc(how.title) + '</h2>' +
        '</div>' +
        '<ul class="w-full list-disc space-y-2 rounded-md bg-[#f9fafb] dark:bg-white/5 py-4 pr-4 pl-9 text-sm leading-5 text-[#374151] dark:text-gray-300">' +
          how.items.map(function (item) { return '<li>' + esc(item) + '</li>'; }).join('') +
        '</ul>' +
      '</div>',
      'cc-check-how-title',
      { footer: '<div class="flex flex-col px-6 pb-6"><button type="button" data-ob-modal-close class="' + M.PRIMARY_BUTTON + '">OK</button></div>' }
    );
  }

  // ---- Page ------------------------------------------------------------------

  function addressLines(info, codes) {
    return [
      info.address1 + (info.address2 ? ' ' + info.address2 : ''),
      info.city + ' ' + stateCode(info.state, codes) + ' ' + info.zip
    ];
  }
  function lastFour(v) { return 'ending in ' + String(v || '').replace(/\D/g, '').slice(-4); }

  /** One record per payment: keep its date and transaction ID across reloads. */
  function record(state, key, signature) {
    var created = state[key];
    if (!created) {
      created = { at: (signature && signature.signedAt) || new Date().toISOString(), transactionId: transactionId() };
      var patch = {};
      patch[key] = created;
      saveState(patch);
    }
    return created;
  }

  // ---- UK Virtual Card receipt (Canada layout) -------------------------------

  // Figma 17154:30377 "Receipt details": "Separator Doted" = 1px #d1d5db, dash 5 / gap 5 (dark: white/15).
  // It takes no height in Figma (the next section starts on it), hence -mb-px.
  var UK_LINE = '<span aria-hidden="true" class="-mb-px block h-px w-full bg-[linear-gradient(to_right,#d1d5db_50%,transparent_50%)] bg-size-[10px_1px] bg-repeat-x dark:bg-[linear-gradient(to_right,rgba(255,255,255,0.15)_50%,transparent_50%)]"></span>';

  /** One row: label 12/16 Medium gray-500, value 14/20 Medium gray-900. `pad` = the Figma section padding. */
  function ukItem(label, value, pad) {
    return '<div class="flex flex-col ' + pad + '">' +
      '<dt class="text-xs leading-4 font-medium text-gray-500 dark:text-gray-400">' + esc(label) + '</dt>' +
      '<dd class="text-sm leading-5 font-medium break-words text-gray-900 dark:text-white"><span data-ob-skeleton>' + esc(value) + '</span></dd>' +
    '</div>';
  }

  /**
   * UK (?flow=uk) Virtual Card, Figma 17154:30109 (individual) / 17154:49798 (business): title, "How to use
   * this card", card, Download Card Details, Trademark Disclaimer, then a "Receipt Details" card (grey head
   * with Download, rows, scalloped bottom) and Finish and Close. The US markup is rearranged here, so the
   * US page itself is unchanged.
   */
  function ukReceipt(t, layout, createdAt, created, state) {
    var capture = $('[data-cc-capture]');
    var title = capture.firstElementChild;
    var card = $('[data-cc-card]');
    var how = $('[data-cc-how]');
    var download = $('[data-cc-download]');
    var finish = $('[data-cc-finish]');
    var trademark = $('[data-cc-trademark]').parentElement;
    var oldReceipt = $('[data-cc-receipt]');
    var ctx = state.payableContext || {};

    capture.classList.remove('gap-14', 'lg:gap-6');
    capture.classList.add('gap-4');
    var h1 = title.querySelector('h1');
    h1.classList.replace('text-gray-800', 'text-gray-900');

    how.textContent = t.howLink;
    // Figma: 8 under the title (the column gap is 16).
    how.className = '-mt-2 cursor-pointer rounded-md px-2.5 py-1.5 text-sm leading-5 font-medium text-[#2563eb] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:focus-visible:outline-blue-400';

    card.classList.remove('w-[344px]', 'rounded-[10px]');
    card.classList.add('w-[343px]', 'rounded-xl');

    download.className = 'flex h-11 w-full max-w-[343px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#2563eb] px-3.5 py-2.5 text-base leading-6 font-medium text-white hover:bg-[#1d4ed8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-blue-500 dark:hover:bg-blue-400 dark:focus-visible:outline-blue-400';
    download.lastChild.textContent = t.download;
    download.setAttribute('data-cc-no-pdf', '');

    var receipt = document.createElement('section');
    receipt.setAttribute('aria-labelledby', 'cc-uk-receipt-title');
    receipt.className = 'mt-5 flex w-full max-w-[343px] flex-col';
    receipt.innerHTML =
      '<div class="flex h-[52px] items-center justify-between gap-4 rounded-t-lg bg-gray-200 px-4 py-2.5 dark:bg-white/10">' +
        '<h2 id="cc-uk-receipt-title" class="text-base leading-6 font-semibold text-gray-800 dark:text-white">' + esc(t.title) + '</h2>' +
        '<button type="button" data-cc-uk-download data-cc-no-pdf class="flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1.5 text-sm leading-5 font-semibold text-[#2563eb] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-blue-400 dark:focus-visible:outline-blue-400">' +
          '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-[18px] text-blue-500 dark:text-blue-400"><path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.614L6.295 8.235a.75.75 0 1 0-1.09 1.03l4.25 4.5a.75.75 0 0 0 1.09 0l4.25-4.5a.75.75 0 0 0-1.09-1.03l-2.955 3.129V2.75Z"/><path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z"/></svg>' +
          esc(t.downloadLink) +
        '</button>' +
      '</div>' +
      // Sections as in Figma: name 12 / 12 (+4 under the text), the next three 10 / 10 (56 tall), client name 12 / 12 (44).
      '<dl class="flex flex-col bg-gray-100 px-4 pb-4 dark:bg-white/5">' +
        ukItem(layout.label, layout.holder, 'pt-3 pb-4') + UK_LINE +
        ukItem('Receipt Date', receiptDateUK(createdAt), 'py-2.5') + UK_LINE +
        ukItem('Transaction ID', created.transactionId, 'py-2.5') + UK_LINE +
        ukItem(t.referenceLabel, ctx.billNumber || t.referenceDemo, 'py-2.5') +
        '<span aria-hidden="true" class="block h-px w-full bg-gray-300 dark:bg-white/15"></span>' +
        '<div class="py-3"><dt class="sr-only">Paid by</dt><dd class="text-sm leading-5 font-semibold text-gray-900 dark:text-white"><span data-ob-skeleton>' + esc(window.OBModal.clientName()) + '</span></dd></div>' +
      '</dl>' +
      // Torn edge (Figma "(circles)"): 7 tall, 14 × 7 half-circle bites every ~22.4px; the page shows through (light and dark).
      '<div aria-hidden="true" class="h-[7px] w-full bg-[radial-gradient(circle_at_50%_100%,transparent_7px,#f3f4f6_7.5px)] bg-size-[22.4px_7px] bg-position-[3.8px_0] bg-repeat-x dark:bg-[radial-gradient(circle_at_50%_100%,transparent_7px,rgba(255,255,255,0.05)_7.5px)]"></div>';

    title.after(how);
    how.after(card);
    card.after(download);
    download.after(trademark);
    trademark.after(receipt);
    oldReceipt.hidden = true;
    // Trademark Disclaimer: Figma "Button/Link Secondary" 12/16 gray-700, padding 2 / 6, gap 4, 16px info icon in gray-400.
    var tmBtn = trademark.firstElementChild;
    tmBtn.classList.remove('gap-2', 'px-1', 'leading-[18px]', 'text-gray-500', 'hover:text-gray-700');
    tmBtn.classList.add('gap-1', 'px-1.5', 'py-0.5', 'leading-4', 'text-gray-700', 'hover:text-gray-900');
    tmBtn.querySelector('img').outerHTML = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4 shrink-0 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" clip-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z"/></svg>';
    receipt.querySelector('[data-cc-uk-download]').addEventListener('click', function () { download.click(); });

    // Finish and Close: Figma "Button/Secondary" 343 × 44, 36 below the receipt on every width (Andrian 2026-12-10).
    var actions = finish.parentElement;
    actions.parentElement.hidden = true;
    actions.className = 'mt-5 flex w-full max-w-[343px] flex-col pb-6 lg:pb-14';
    actions.setAttribute('data-cc-no-pdf', '');
    receipt.after(actions);
    finish.className = 'flex h-11 w-full cursor-pointer items-center justify-center rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-base leading-6 font-medium text-gray-700 shadow-xs hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:border-white/10 dark:bg-white/5 dark:text-gray-300 dark:hover:bg-white/10 dark:focus-visible:outline-blue-400';
  }

  function init(data, vcData, ukVCard) {
    var state = getState();
    var variantEl = $('[data-cc-variant]');
    var variantName = variantEl ? variantEl.getAttribute('data-cc-variant') : 'card';
    var bankVariant = variantName === 'bank';
    var amountCard = variantName === 'bank' || variantName === 'check' || variantName === 'debit';
    var created, rows;
    var ukLayout = null;  // UK Virtual Card: the Canada receipt (Figma 17154:30109)

    if (bankVariant && UK) {
      // The US receipt with the UK bank and billing fields.
      var ukBank = state.bankAccount;
      var ukInfo = state.bankAccountInfo;
      if (!ukBank || !ukBank.sortCode || !ukInfo) {
        window.location.replace('bank-details.html');
        return;
      }
      created = record(state, 'bankSubmitted', state.bankSignature);
      // Processing time: Instant.
      var badge = $('[data-cc-integer]').closest('section').querySelector('.bg-\\[\\#f59e0b\\]');
      if (badge) {
        badge.classList.replace('bg-[#f59e0b]', 'bg-emerald-500');
        badge.lastChild.textContent = 'Instant';
      }
      rows =
        item('Full Name', [ukBank.holder || [ukBank.firstName, ukBank.lastName].join(' ')]) +
        item('Sort Code', [lastFour(ukBank.sortCode)]) +
        item('Account Number', [lastFour(ukBank.account)]) +
        LINE +
        item('Billing Address', [ukInfo.address1 + (ukInfo.address2 ? ' ' + ukInfo.address2 : ''), ukInfo.city + ' ' + ukInfo.postcode]) +
        item('Date of Birth', [ukInfo.dob]) +
        item('National Insurance Number (NIN)', ['ending in ' + String(ukInfo.nin || '').replace(/\s/g, '').slice(-4)]) +
        LINE +
        item('Contact Info', [ukInfo.phone, ukInfo.email]);
    } else if (bankVariant) {
      var bank = state.bankAccount;
      var info = state.bankAccountInfo;
      if (!bank || !info) {
        window.location.replace('bank-details.html');
        return;
      }
      created = record(state, 'bankSubmitted', state.bankSignature);
      rows =
        item('Full Name', [bank.holder]) +
        item('Routing Number', [lastFour(bank.routing)]) +
        item('Account Number', [lastFour(bank.account)]) +
        LINE +
        item('Billing Address', addressLines(info, vcData.stateCodes)) +
        item('Date of Birth', [info.dob]) +
        item('SSN (Social Security Number)', [lastFour(info.ssn)]) +
        LINE +
        item('Contact Info', [info.phone, info.email]);
    } else if (variantName === 'debit') {
      var card = state.debitCard;
      var debitInfo = state.debitAccountInfo;
      if (!card || !debitInfo) {
        window.location.replace('debit-card-details.html');
        return;
      }
      created = record(state, 'debitSubmitted', state.debitSignature);
      var cardLines = window.OBDebit.cardLines(card);
      rows =
        '<div><dt class="sr-only">Debit card</dt>' +
          '<dd class="flex flex-col items-start gap-3">' + window.OBDebit.badge(card.brand, true) +
            '<span class="flex flex-col gap-0.5">' +
              '<span class="text-base leading-6 text-[#111827] dark:text-white"><span data-ob-skeleton>' + esc(cardLines[0]) + '</span></span>' +
              '<span class="text-xs leading-4 font-medium text-[#6b7280] dark:text-gray-400">' + esc(cardLines[1]) + '</span>' +
              '<span class="text-xs leading-4 font-medium text-[#6b7280] dark:text-gray-400">' + esc(cardLines[2]) + '</span>' +
            '</span>' +
          '</dd></div>' +
        LINE +
        item('Billing Address', addressLines(debitInfo, vcData.stateCodes)) +
        item('Date of Birth', [debitInfo.dob]) +
        item('SSN (Social Security Number)', [lastFour(debitInfo.ssn)]) +
        LINE +
        item('Contact Info', [debitInfo.phone, debitInfo.email]);
    } else if (variantName === 'check') {
      var check = state.checkRequest;
      if (!check) {
        window.location.replace('check-request.html');
        return;
      }
      created = record(state, 'checkSubmitted', state.checkSignature);
      rows =
        item('Full Name', [(check.firstName + ' ' + check.lastName).trim()]) +
        item('Date of Birth', [check.dob]) +
        item('SSN (Social Security Number)', [lastFour(check.ssn)]) +
        LINE +
        item('Mailing Address', addressLines(check, vcData.stateCodes)) +
        LINE +
        item('Contact Info', [check.phone, check.email]);
    } else {
      var vc = state.virtualCard;
      if (!vc) {
        window.location.replace(FORM_URL);
        return;
      }
      created = record(state, 'virtualCardCreated', state.virtualCardSignature);
      var U = UK && window.SDUkVCard;
      var ukBusiness = U && U.isBusiness(vc, state);
      var holder = ukBusiness ? vc.businessName : (vc.firstName + ' ' + vc.lastName).trim();
      var cardDate = new Date(created.at);

      // Card
      $('[data-cc-number]').textContent = data.card.number;
      $('[data-cc-cvc]').textContent = data.card.cvc;
      $('[data-cc-type]').textContent = data.card.type;
      $('[data-cc-valid]').textContent = validThru(cardDate, data.card.validYears);
      $('[data-cc-holder]').textContent = holder;
      $('[data-cc-trademark-text]').textContent = data.trademark;

      if (U) {
        // UK: the Canada card labels (no "debit", EXP.); the receipt is built by ukReceipt() below.
        $('[data-cc-type]').hidden = true;
        $('[data-cc-valid]').closest('div').firstElementChild.textContent = 'EXP.';
        rows = '';
        ukLayout = { label: ukBusiness ? 'Legal Business Name' : 'Legal Full Name', holder: holder };
      } else rows =
        item('Full Name', [holder]) +
        item('Date of Birth', [vc.dob]) +
        item('SSN (Social Security Number)', [lastFour(vc.ssn)]) +
        LINE +
        item('Mailing Address', addressLines(vc, vcData.stateCodes)) +
        LINE +
        item('Contact Info', [vc.phone, vc.email]);
    }
    var createdAt = new Date(created.at);
    fileName = 'Receipt-' + created.transactionId + '.pdf';

    // Receipt
    $('[data-cc-details]').innerHTML = rows +
      LINE +
      item('Receipt Date', [UK && (bankVariant || variantName === 'card') ? receiptDateUK(createdAt) : receiptDate(createdAt)]) +
      LINE +
      item('Transaction ID', [created.transactionId]) +
      LINE_SOLID +
      '<div><dt class="sr-only">Paid by</dt><dd class="text-base leading-6 font-semibold text-[#111827] dark:text-white"><span data-ob-skeleton>' + esc(window.OBModal.clientName()) + '</span></dd></div>';

    if (ukLayout && ukVCard) ukReceipt(ukVCard.receipt, ukLayout, createdAt, created, state);

    // Amount: the payment amount from the start of the flow.
    var ctx = window.SDOnboardingContext;
    var amountReady = Promise.resolve(ctx && ctx.bootstrap ? ctx.bootstrap() : null).then(function (s) {
      var payable = (s && s.payableContext) || {};
      var amount = money(payable.amount || (s && s.amount), payable.currency);
      if (amountCard) {
        var m = amount.match(/^(.*?)(\.\d{2})$/) || [amount, amount, ''];
        $('[data-cc-integer]').textContent = m[1];
        $('[data-cc-decimal]').textContent = m[2];
      } else {
        $('[data-cc-amount]').textContent = amount;
        $('[data-cc-loaded]').textContent = amount;
      }
    });

    // Trademark Disclaimer (Virtual Card only)
    var tmBtn = $('[data-cc-trademark]');
    if (tmBtn) tmBtn.addEventListener('click', function () {
      var open = tmBtn.getAttribute('aria-expanded') !== 'true';
      tmBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      $('[data-cc-trademark-text]').hidden = !open;
    });

    var how = $('[data-cc-how]');
    if (how) how.addEventListener('click', function () {
      if (UK && window.SDUkVCard && ukVCard) window.OBVirtualCardHow.open(vcData, window.SDUkVCard.howOptions(ukVCard));
      else window.OBVirtualCardHow.open(vcData);
    });
    $('[data-cc-download]').addEventListener('click', function () { openReceipt(data, vcData); });
    $('[data-cc-finish]').addEventListener('click', function () { window.OBGo(data.finishUrl); });

    // Check flow: Share Receipt and "How This Works".
    var shareBtn = $('[data-cc-share]');
    if (shareBtn) {
      shareBtn.addEventListener('click', function () {
        share(function () { openReceipt(data, vcData, null, function () {}); });
      });
      // Once the page has settled (no skeletons), so the PDF shows real values.
      var T = window.OnboardingTransitions;
      if (T && T.whenReady) T.whenReady(function () { setTimeout(prepareShare, 300); });
      else prepareShare();
    }
    var checkHow = $('[data-cc-check-how]');
    if (checkHow) checkHow.addEventListener('click', function () { openCheckHow(data.checkHow); });

    return amountReady;
  }

  document.addEventListener('DOMContentLoaded', function () {
    var M = window.OBModal;
    var ready = (UK && window.SDUkVCard
      // UK: the Virtual Card texts too (Canada sample card, Virtual Card terms).
      ? Promise.all([
        M.loadJson(DATA_PATH, ['card', 'trademark', 'receipt', 'finishUrl']),
        M.loadJson(VC_DATA_PATH, ['agreements', 'stateCodes']),
        window.SDUkVCard.load()
      ])
      : Promise.all([
        M.loadJson(DATA_PATH, ['card', 'trademark', 'receipt', 'finishUrl']),
        M.loadJson(VC_DATA_PATH, ['agreements', 'stateCodes'])
      ])).then(function (all) {
      if (all[0] && all[1]) return init(all[0], all[1], all[2]);
    }).catch(function (error) {
      console.error('[card-created]', error);
    });
    if (window.OnboardingTransitions && window.OnboardingTransitions.waitFor) window.OnboardingTransitions.waitFor(ready);
  });
})();
