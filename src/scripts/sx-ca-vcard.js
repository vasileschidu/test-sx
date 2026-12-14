/**
 * sx-ca-vcard.js
 * Canada "Instant Virtual Card" rail of the SMART Exchange token flows, Preboarding and Onboarding with
 * payment (TCDM-5283 modal + Trademark Disclaimer, TCDM-5284 page + fees on Almost Done, TCDM-5285 card art /
 * labels / receipt, TCDM-5286 successful submission). Canada region only (`?region=ca`, sx-region.js).
 * The texts are written in English and French here (EN/FR copy from the tickets), picked from
 * SXRegion.language, so they do not go through the sx-*-regions/ca.json packs.
 *
 *   SXCaVCard.isCa()
 *   SXCaVCard.t(key)                       text in the current language
 *   SXCaVCard.withTerms(agreements, method) Canada + Virtual Card: puts "Virtual Card Terms & Conditions" (placeholder text) first
 *   SXCaVCard.openHow()                    "Here's a Virtual Card Sample" modal (TCDM-5283)
 *   SXCaVCard.howLinkHtml()                the "How you can use your Virtual Card" link (data-vcard-how)
 *   SXCaVCard.feesHtml(province)           "Virtual Card usage fees:" block / "no fees" line (TCDM-5284)
 *   SXCaVCard.cardArt()                    card image: default art, CVC / EXP: MM/YY labels, no "debit" (TCDM-5285)
 *   SXCaVCard.disclaimerHtml()             Trademark Disclaimer toggle for the receipt screen
 *   SXCaVCard.receiptLines()               text lines for the receipt file (disclaimer included)
 *   SXCaVCard.bind(root)                   wires [data-vcard-how] / [data-vcard-tm] inside root
 *
 * TODO(confirm): no Figma for the page, the card art source (businessId in SMART Configurator) or the Terms &
 * Conditions files; the fee configuration is the Xodus example from the ticket.
 */
window.SXCaVCard = (function () {
  "use strict";

  var ASSETS = "../../assets/onboarding/";

  function isCa() {
    return !!(window.SXRegion && window.SXRegion.region === "ca");
  }

  function fr() {
    return !!(window.SXRegion && window.SXRegion.language === "fr");
  }

  function esc(v) {
    return String(v == null ? "" : v)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  var TEXT = {
    method: ["Instant Virtual Card", "Carte virtuelle instantanée"],
    methodHint: ["Funds expected instantly", "Fonds attendus immédiatement"],
    howLink: ["How you can use your Virtual Card", "Comment utiliser votre carte virtuelle"],
    sampleSubtitle: ["Here\u2019s a Sample", "Voici un exemple"],
    sampleTitle: ["Virtual Card", "Carte virtuelle"],
    tmTitle: ["Trademark Disclaimer", "Avis de non-responsabilité relative aux marques déposées"],
    tmText: [
      "Mastercard is a registered trademark, and the circles design is a trademark of Mastercard International Incorporated. Cards issued by Peoples Trust Company under licence by Mastercard International Incorporated.",
      "Mastercard est une marque déposée et le concept de cercles est une marque de commerce de Mastercard International Incorporated. Les cartes sont émises par la Compagnie de Fiducie Peoples licence de Mastercard International Incorporated.",
    ],
    howTitle: ["How you can use your Virtual Card", "Comment utiliser votre carte virtuelle"],
    howIntro: [
      "You may use your Virtual Card for payments where card number, expiry and CVC are required, such as:",
      "Vous pouvez utiliser votre carte virtuelle pour des paiements où le numéro de carte, l’expiration et le CVC sont obligatoires, par exemple :",
    ],
    bullets: [
      [
        ["online shopping", "to make online purchases on various retail and non-retail platforms as many e-commerce websites and online service providers accept them;"],
        ["food ordering and delivery platforms", "to make online purchase from well-known food and grocery ordering and delivery platforms;"],
        ["app store purchases", "to make purchases on app stores for mobile applications, digital content and various services;"],
        ["travel booking", "to book transfers, flights, hotels, and other travel-related services online."],
      ],
      [
        ["magasinage en ligne", "pour effectuer des achats en ligne sur diverses plateformes de vente au détail ou autres, puisque de nombreux sites de commerce électronique et fournisseurs de services en ligne les acceptent;"],
        ["plateformes de commande et de livraison de nourriture", "pour effectuer des achats en ligne sur des plateformes de commande et de livraison de nourriture et d’épicerie connues;"],
        ["achats dans le magasin d’applications", "pour effectuer des achats d’applications mobiles, de contenu numérique et de divers services dans les magasins d’applications;"],
        ["réservation de voyages", "pour réserver en ligne des correspondances, des vols, des hôtels et d’autres services liés aux voyages."],
      ],
    ],
    howFunds: [
      "Your funds are immediately available for your online money management and can be used in mediums where non-tangible payments are accepted.",
      "Vos fonds peuvent être gérés en ligne immédiatement et utilisés partout où des paiements non tangibles sont acceptés.",
    ],
    noteLabel: ["Please note:", "Veuillez prendre note :"],
    noteText: [
      "you will not be able to withdraw cash from your Virtual Card or transfer money to bank accounts.",
      "il n’est pas possible de retirer de l’argent liquide de votre carte virtuelle ou de transférer de l’argent vers des comptes bancaires.",
    ],
    terms: ["Terms & Conditions", "Modalités et conditions"],
    feesTitle: ["Virtual Card usage fees:", "Frais d’utilisation de la carte virtuelle:"],
    noFees: ["This Virtual Card comes with no fees.", "Cette carte virtuelle est sans frais."],
    fxFee: ["Foreign exchange fee", "Frais de conversion de devises"],
    inactivityFee: ["Inactivity fee (after 12 months)", "Frais d’inactivité (après 12 mois)"],
    inactivityCharge: ["$4.95/month", "4,95 $ /mois"],
    info: ["Account Information", "Renseignements sur le compte"],
    cardLabel: ["Virtual Card", "Carte virtuelle"],
    // SMART Disburse "Instant with a Virtual Card" step (Account Information).
    title: ["Instant with a <b>Virtual Card</b>", "Instantané avec une <b>carte virtuelle</b>"],
    subAmount: ["will be deposited on an instantly issued Virtual Card", "sera déposé sur une carte virtuelle émise instantanément"],
    subNoAmount: ["Your payments will be deposited on an instantly issued Virtual Card", "Vos paiements seront déposés sur une carte virtuelle émise instantanément"],
    bankLink: ["I'd rather send it directly to my <b>bank account</b>", "Je préfère l’envoyer directement à mon <b>compte bancaire</b>"],
  };

  function t(key) {
    var v = TEXT[key];
    return v ? v[fr() ? 1 : 0] : key;
  }

  // ---- Fees (TCDM-5284, example configuration "for Xodus") ----------------------

  /** Configuration-driven in the real product; here the example of the ticket. exceptProvinces: no fee there. */
  var FEES = [
    { name: "fxFee", charge: function () { return "3%"; } },
    { name: "inactivityFee", charge: function () { return t("inactivityCharge"); }, exceptProvinces: ["SK", "QC"] },
  ];

  function feesFor(province) {
    return FEES.filter(function (f) {
      return !(f.exceptProvinces && f.exceptProvinces.indexOf(String(province || "").toUpperCase()) !== -1);
    });
  }

  function feesHtml(province) {
    var list = feesFor(province);
    if (!list.length)
      return '<p data-vcard-fees class="text-sm leading-5 text-gray-700 dark:text-gray-300">' + esc(t("noFees")) + "</p>";
    return (
      '<div data-vcard-fees class="flex flex-col gap-2">' +
      '<h2 class="text-base leading-6 font-normal text-gray-700 dark:text-gray-300">' + esc(t("feesTitle")) + "</h2>" +
      list
        .map(function (f) {
          return (
            '<div class="grid grid-cols-2 gap-4 self-stretch">' +
            '<span class="text-sm font-medium text-gray-900 dark:text-white">' + esc(t(f.name)) + "</span>" +
            '<span class="min-w-0 text-sm font-normal break-words text-gray-700 dark:text-gray-300">' + esc(f.charge()) + "</span>" +
            "</div>"
          );
        })
        .join("") +
      "</div>"
    );
  }

  // ---- Card art (TCDM-5285) ------------------------------------------------------

  /** Default card image (no business art configured): gradient card, CVC and EXP: MM/YY labels, no "debit". */
  function cardArt() {
    var pill = '<span class="block h-full min-w-0 flex-1 rounded-full bg-white/20"></span>';
    var dash = '<span class="block h-0.5 w-[7px] shrink-0 bg-white"></span>';
    return (
      '<div aria-label="' + esc(t("cardLabel")) + '" role="img" class="flex h-[178px] w-[280px] shrink-0 items-center justify-center rounded-lg bg-gradient-to-b from-[#1e326f] to-[#090c38] drop-shadow-[-3px_20px_12.5px_rgba(0,0,0,0.1)]">' +
      '<div class="relative h-[145.7px] w-[248.26px]">' +
      '<img src="' + ASSETS + 'vc-cvc.svg" alt="CVC" width="53.4753" height="13.0233" class="absolute top-0 left-[194.78px]">' +
      '<div class="absolute top-[24.72px] left-[-0.28px] flex items-center gap-[5px]"><span class="text-xl leading-8 font-semibold text-white">$</span><span class="block h-[18px] w-[101px] rounded-full bg-white/20"></span></div>' +
      '<div class="absolute top-[63.98px] left-0 flex h-[17.09px] w-[205.93px] items-center gap-1">' + pill + dash + pill + dash + pill + dash + pill + "</div>" +
      '<span class="absolute top-[93.98px] left-[75.72px] text-xs leading-4 font-medium text-white">EXP: MM/YY</span>' +
      '<img src="' + ASSETS + 'vc-card-holder.svg" alt="" width="74.5705" height="8.33507" class="absolute top-[132.13px] left-[0.47px]">' +
      '<img src="' + ASSETS + 'vc-mastercard.svg" alt="" width="42.0662" height="26" class="absolute top-[119.85px] left-[206.13px]">' +
      "</div></div>"
    );
  }

  // ---- Trademark Disclaimer ------------------------------------------------------

  var tmSeq = 0;

  /** Trademark Disclaimer with a tooltip (ticket TCDM-5283): shows on hover and keyboard focus; click pins it (touch). */
  function disclaimerHtml() {
    var id = "vcard-tm-tip-" + ++tmSeq;
    return (
      '<div data-vcard-tm-wrap class="relative flex flex-col items-center">' +
      '<button type="button" data-vcard-tm aria-describedby="' + id + '" aria-expanded="false" class="-my-1.5 flex cursor-pointer items-center gap-2 rounded px-2.5 py-1.5 text-xs leading-4 font-medium text-gray-500 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-gray-400 dark:hover:bg-white/5 dark:focus-visible:outline-blue-400">' +
      '<img src="' + ASSETS + 'icon-info-mini.svg" alt="" width="14" height="14" class="size-3.5">' + esc(t("tmTitle")) + "</button>" +
      '<div id="' + id + '" role="tooltip" data-vcard-tm-text class="pointer-events-none invisible absolute bottom-full left-1/2 z-10 mb-2 w-72 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-md bg-gray-900 px-3 py-2 text-center text-xs leading-4 font-normal text-white opacity-0 shadow-lg transition-opacity duration-150 dark:bg-gray-700 dark:ring-1 dark:ring-white/10">' +
      esc(t("tmText")) + "</div>" +
      "</div>"
    );
  }

  /** The pill button under the title, as the SMART Disburse step ("How this works"). */
  function howButtonHtml() {
    return (
      '<button type="button" data-vcard-how class="cursor-pointer rounded-md bg-blue-50 px-2.5 py-1.5 text-sm leading-5 font-semibold text-blue-600 hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-500/10 dark:text-blue-400 dark:hover:bg-white/10">' +
      esc(t("howLink")) + "</button>"
    );
  }

  /** Fills the SD-style header of the Account Information page (title, amount line, pill, bank link). */
  function mountPage(opts) {
    var weight = function (html) { return html.replace(/<b>/g, '<span class="font-semibold">').replace(/<\/b>/g, "</span>"); };
    var title = document.querySelector("[data-vcard-title]");
    if (title) title.innerHTML = weight(TEXT.title[fr() ? 1 : 0]);
    var sub = document.querySelector("[data-vcard-sub]");
    if (sub) {
      sub.innerHTML = opts.amount
        ? '<span class="font-medium text-gray-800 dark:text-white">' + esc(opts.amount) + "</span> " + esc(TEXT.subAmount[fr() ? 1 : 0])
        : esc(TEXT.subNoAmount[fr() ? 1 : 0]);
    }
    var slot = document.querySelector("[data-vcard-how-slot]");
    if (slot) slot.innerHTML = howButtonHtml();
    var bankText = document.querySelector("[data-vcard-bank-text]");
    if (bankText) bankText.textContent = TEXT.bankLink[fr() ? 1 : 0].replace(/<\/?b>/g, "");
    var bank = document.querySelector("[data-vcard-bank]");
    if (bank && opts.onBank) bank.addEventListener("click", opts.onBank);
    bind(document);
  }

  // ---- Account Information form (SMART Disburse step, open fields) ------------------

  var GROUP = "flex w-full flex-col gap-4 rounded-lg border border-gray-200 px-4 pt-6 pb-4 dark:border-white/10";

  function textField(id, label, value, o) {
    var F = window.OBField;
    o = o || {};
    return (
      '<div class="flex w-full min-w-0 flex-col gap-1">' +
      '<div class="flex min-h-5 items-center gap-1"><label for="' + id + '" class="' + F.LABEL + '">' + esc(label) + "</label></div>" +
      '<div class="relative"><input id="' + id + '" type="' + (o.type || "text") + '" value="' + esc(value) + '" autocomplete="' + (o.autocomplete || "off") + '"' +
      (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : "") +
      ' aria-invalid="false" aria-describedby="' + id + '-error" class="' + F.INPUT + '">' + F.errorIcon() + "</div>" +
      '<p id="' + id + '-error" class="hidden ' + F.ERROR_TEXT + '"></p></div>'
    );
  }

  /**
   * Renders the editable Account Information groups (Legal Business Name / Business Address / Primary Contact)
   * prefilled from d = { name, address, email, phone } and enables `next` once everything is valid.
   * Returns { read() }.
   */
  function mountForm(box, d, next) {
    var U = window.SXUkBusiness;
    var el = function (id) { return document.getElementById(id); };
    box.innerHTML =
      '<div class="' + GROUP + '">' + textField("vcf-name", "Legal Business Name", d.name || "", { autocomplete: "organization" }) + "</div>" +
      '<div class="' + GROUP + '">' + U.addressFields("vcf", d.address || {}) + "</div>" +
      '<div class="' + GROUP + '">' +
      textField("vcf-email", "Primary Contact Email Address", d.email || "", { type: "email", autocomplete: "email", placeholder: "you@email.com" }) +
      U.phoneField("vcf-phone", d.phone || "") + "</div>";
    var lab = box.querySelector('label[for="vcf-phone"]');
    if (lab) lab.textContent = "Primary Contact Phone Number";
    // "Optional": gray-500, medium (same on every Optional in the flows, see sx-uk-business.js).
    box.querySelectorAll("span.ml-auto").forEach(function (o) {
      o.className = "ml-auto text-sm leading-5 font-medium text-gray-400 dark:text-gray-500";
    });
    U.wire("vcf", "vcf-phone");
    function read() {
      return { name: el("vcf-name").value.trim(), address: U.read("vcf"), email: el("vcf-email").value.trim(), phone: el("vcf-phone").value.trim() };
    }
    function emailError(v) {
      return !v ? "Email is required" : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? "" : "Enter a valid email address";
    }
    function valid() {
      var v = read();
      return !!v.name && !emailError(v.email) && !Object.keys(U.errors(v.address)).length && !U.phone.error(v.phone);
    }
    function sync() { next.disabled = !valid(); }
    var name = el("vcf-name"), email = el("vcf-email");
    name.addEventListener("blur", function () { U.setError(name, name.value.trim() ? "" : "Legal Business Name is required"); });
    email.addEventListener("blur", function () { U.setError(email, emailError(email.value.trim())); });
    box.addEventListener("input", sync);
    box.addEventListener("change", sync);
    sync();
    return { read: read, valid: valid };
  }

  function howLinkHtml() {
    return (
      '<button type="button" data-vcard-how class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded px-2 py-1 text-sm/5 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400 w-fit">' +
      esc(t("howLink")) + "</button>"
    );
  }

  function bind(root) {
    root = root || document;
    root.querySelectorAll("[data-vcard-how]").forEach(function (b) {
      if (b.__vcardBound) return;
      b.__vcardBound = true;
      b.addEventListener("click", openHow);
    });
    root.querySelectorAll("[data-vcard-tm]").forEach(function (b) {
      if (b.__vcardBound) return;
      b.__vcardBound = true;
      var wrap = b.parentElement;
      var tip = wrap.querySelector("[data-vcard-tm-text]");
      var pinned = false;
      var hover = false;
      function show(on) {
        tip.classList.toggle("invisible", !on);
        tip.classList.toggle("opacity-0", !on);
        b.setAttribute("aria-expanded", on ? "true" : "false");
      }
      wrap.addEventListener("mouseenter", function () { hover = true; show(true); });
      wrap.addEventListener("mouseleave", function () { hover = false; show(pinned); });
      b.addEventListener("focus", function () { show(true); });
      b.addEventListener("blur", function () { show(pinned || hover); });
      b.addEventListener("click", function () {
        pinned = !pinned;
        show(pinned || hover);
      });
    });
  }

  // ---- "Here's a Virtual Card Sample" modal (TCDM-5283) --------------------------

  function openHow() {
    var M = window.OBModal;
    if (!M) return;
    var items = TEXT.bullets[fr() ? 1 : 0]
      .map(function (b) {
        return '<li><span class="font-semibold text-gray-900 dark:text-white">' + esc(b[0]) + "</span> " + esc(b[1]) + "</li>";
      })
      .join("");
    var backdrop = M.open(
      '<div class="flex flex-col items-center gap-4 px-6 pt-6 pb-4">' +
        '<div class="flex flex-col items-center">' +
        '<p class="text-sm leading-5 text-gray-500 dark:text-gray-400">' + esc(t("sampleSubtitle")) + "</p>" +
        '<h2 id="vcard-how-title" class="text-center text-3xl leading-9 text-gray-900 dark:text-white">' + esc(t("sampleTitle")) + "</h2></div>" +
        cardArt() +
        disclaimerHtml() +
        '<div class="flex w-full flex-col gap-2.5 text-left">' +
        '<p class="text-base leading-5 font-semibold text-gray-900 dark:text-white">' + esc(t("howTitle")) + "</p>" +
        '<p class="text-[13px] leading-4 text-gray-500 dark:text-gray-400">' + esc(t("howIntro")) + "</p>" +
        '<ul class="list-inside list-disc space-y-2 text-[13px] leading-4 text-gray-500 dark:text-gray-400">' + items + "</ul>" +
        '<p class="text-[13px] leading-4 text-gray-500 dark:text-gray-400">' + esc(t("howFunds")) + "</p>" +
        '<p class="text-[13px] leading-4 text-gray-500 dark:text-gray-400"><span class="font-semibold text-gray-900 dark:text-white">' + esc(t("noteLabel")) + "</span> " + esc(t("noteText")) + "</p>" +
        "</div></div>",
      "vcard-how-title",
      {
        // Same shell as the SMART Disburse "How this works" dialog (onboarding-vc-how.js).
        bare: true,
        header:
          '<div class="flex shrink-0 items-center justify-end border-b border-gray-300 px-4 py-3 dark:border-white/10">' +
          '<button type="button" data-ob-modal-close class="m-1 rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400">' +
          '<span class="sr-only">Close</span><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="size-5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12" /></svg></button></div>',
        footer:
          '<div class="flex shrink-0 justify-center border-t border-gray-300 p-4 dark:border-white/10">' +
          // TODO(confirm): the Terms & Conditions files are not attached to the ticket; opens the sample document.
          '<a href="../onboarding/sample-lorem.pdf" target="_blank" rel="noopener" class="inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 gap-1 rounded px-1.5 py-0.5 text-xs/4 text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400">' +
          esc(t("terms")) + "</a></div>",
        panelClass: "relative flex w-full max-w-[512px] flex-col overflow-hidden rounded-lg bg-white shadow-xl dark:bg-gray-900",
      }
    );
    bind(backdrop);
  }

  function receiptLines() {
    return [t("tmTitle") + ": " + t("tmText")];
  }

  // Almost Done consent for the Virtual Card (Canada). Placeholder text until the real document is supplied.
  var PLACEHOLDER = "Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.";
  function withTerms(agreements, method) {
    if (!isCa() || method !== "virtual-card") return agreements;
    var title = "Virtual Card Terms & Conditions";
    var body = [];
    for (var i = 1; i <= 12; i += 1) {
      body.push("## " + i + ". Placeholder section", PLACEHOLDER, PLACEHOLDER, PLACEHOLDER);
    }
    return [{ id: "vcard-terms", name: title, title: title, body: body }].concat(agreements);
  }

  // ---- Reveal Card Details dialog (Figma "Modal/VC") -------------------------------

  var MC_MARK = '<img src="' + ASSETS + 'vc-mastercard.svg" alt="Mastercard" width="24" height="15" class="block h-[15px] w-6 shrink-0">';

  /** The small card chip ("Reveal Card Details" strip): Visa mark becomes Mastercard, logo on top, number under it. */
  function styleCardChip(section) {
    if (!section) return;
    section.querySelectorAll('[aria-label="Visa"]').forEach(function (v) { v.outerHTML = MC_MARK; });
    var chip = section.querySelector(".flex-col-reverse");
    if (chip) { chip.classList.remove("flex-col-reverse"); chip.classList.add("flex-col", "justify-between"); }
  }

  /**
   * The Canada reveal dialog, shared by the SX onboarding Complete page (#sx-card-details-dialog) and the Get Paid
   * dialog (#gp-card-details-dialog): Mastercard art, Trademark Disclaimer under the card, gray-50 bordered boxes
   * (rounded-lg), "Expires" / "Expiration Date" wording, info blocks with a semibold heading and small grey text.
   * Idempotent. Call it before the copy buttons are rendered (the "Expires" label is read from the slot).
   */
  function styleRevealDialog(dlg, opts) {
    if (!dlg || dlg.__vcStyled) return;
    dlg.__vcStyled = true;
    // keepContent: only the format (boxes, type sizes); the card art, wording and info stay as the page has them.
    var content = !(opts && opts.keepContent);
    if (content) {
      dlg.querySelectorAll('[aria-label="Visa"]').forEach(function (v) { v.outerHTML = MC_MARK; });
      var tm = document.createElement("div");
      tm.className = "flex justify-center";
      tm.innerHTML = disclaimerHtml();
      var art = dlg.querySelector(".h-\\[200px\\]");
      if (art) art.insertAdjacentElement("afterend", tm);
      bind(tm);
    }
    var BOX = "overflow-hidden rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-white/10 dark:bg-white/5";
    var details = dlg.querySelector('[id$="card-copy-details-section"]');
    if (details) {
      details.className = "flex flex-col gap-2 self-stretch " + BOX;
      details.querySelectorAll("span.text-sm.font-normal").forEach(function (v) {
        v.classList.add("text-gray-700", "dark:text-gray-300");
      });
    }
    dlg.querySelectorAll(".w-full.rounded-md.bg-gray-100").forEach(function (b) {
      b.className = "w-full " + BOX;
      b.setAttribute("data-sx-info", "");
    });
    dlg.querySelectorAll('[data-sx-info] > p, [data-sx-info] > div p, [data-sx-how-toggle] span, [id$="card-how-toggle"] span').forEach(function (el) {
      if (el.matches('[data-sx-how-toggle] span, [id$="card-how-toggle"] span') || el.classList.contains("font-medium")) el.className = "text-sm leading-5 font-semibold text-gray-900 dark:text-white";
      else { el.classList.remove("text-sm", "leading-6", "text-gray-700", "dark:text-gray-300"); el.classList.add("text-xs", "leading-4", "text-gray-500", "dark:text-gray-400"); }
    });
    dlg.querySelectorAll("[data-sx-info] span.font-semibold").forEach(function (b) {
      if (!b.closest('[data-sx-how-toggle], [id$="card-how-toggle"]')) { b.classList.remove("font-semibold"); b.classList.add("font-medium"); }
    });
    dlg.querySelectorAll("[data-sx-info] > p.mt-1").forEach(function (q) { q.classList.remove("mt-1"); q.classList.add("mt-2"); });
    dlg.querySelectorAll("[data-sx-info] ul").forEach(function (u) { u.className = "list-disc pl-5 text-xs leading-4 text-gray-500 dark:text-gray-400"; });
    dlg.querySelectorAll('[id$="card-how-content"]').forEach(function (u) { u.classList.remove("text-sm", "leading-6", "text-gray-700", "dark:text-gray-300"); });
    if (!content) return;
    dlg.querySelectorAll("p").forEach(function (pp) {
      if (/^Valid\s*Thru$/i.test(pp.textContent.trim())) pp.innerHTML = "Expiration<br>Date";
    });
    var expSlot = dlg.querySelector('[data-sx-copy-slot="full-expiry"], [data-gp-copy-slot$="full-expiry"]');
    if (expSlot) expSlot.setAttribute("data-label", "Expires");
    dlg.querySelectorAll("span").forEach(function (sp) { if (sp.textContent.trim() === "Valid Thru") sp.textContent = "Expires"; });
    var cardMc = dlg.querySelector(".h-\\[200px\\] img[alt='Mastercard']");
    if (cardMc) cardMc.className = "block h-8 w-[52px] shrink-0";
    var typeMc = dlg.querySelector('[id$="card-copy-details-section"] img[alt=\'Mastercard\']');
    if (typeMc) typeMc.outerHTML = '<span class="inline-flex h-4 w-6 items-center justify-center rounded-[2px] bg-[#0b2a5b]"><img src="' + ASSETS + 'vc-mastercard.svg" alt="Mastercard" class="block h-2.5 w-4"></span>';
  }

  return {
    isCa: isCa,
    t: t,
    withTerms: withTerms,
    openHow: openHow,
    howLinkHtml: howLinkHtml,
    mountPage: mountPage,
    mountForm: mountForm,
    feesHtml: feesHtml,
    cardArt: cardArt,
    disclaimerHtml: disclaimerHtml,
    receiptLines: receiptLines,
    bind: bind,
    styleRevealDialog: styleRevealDialog,
    styleCardChip: styleCardChip,
    METHOD_LABEL: "Virtual Card",
  };
})();
