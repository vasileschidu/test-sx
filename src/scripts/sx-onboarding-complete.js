/**
 * sx-onboarding-complete.js — final screen of the SMART Exchange enrolment
 * (src/pages/sx-onboarding/complete.html, Figma "11. Final" 33456:52931 and the
 * card details dialog 33456:52985).
 *
 *   - Amount, mini card, Transaction ID, payment date, username from the case.
 *   - Info banner "Continue processing payments manually…" only with STP on.
 *   - Reveal Card Details → el-dialog with the card, copy buttons (OBModal.copyButton) and a demo
 *     control "I've processed this card in my terminal" →
 *     SXEnroll.markCardProcessed() (case: row Paid, MID/TID, STP step).
 *   - Bank account / paper check (TCDM-5262): no card, so no mini card,
 *     Reveal Card Details, STP or "card processed" banners; Payment method
 *     names the chosen method.
 *     Used or not, it decides whether the card was processed during enrolment
 *     (otherwise the payment stays pending and is processed in the portal).
 *   - "Go to SMART Exchange" → SXEnroll.urls().portal.
 *   - Sets enrol.completedAt if Submit didn't (direct visit).
 */
(function () {
  "use strict";

  var X = window.SXEnroll;
  var esc = X.esc;

  function txid(c) {
    // Stable per case: derived from the case id.
    var base = String(c.id || "SX").replace(/[^A-Z0-9]/gi, "").toUpperCase();
    return (base + "DFERDRGRG54EV45GT").slice(0, 16);
  }

  function shortExpiry(expires) {
    var m = String(expires || "").match(/^(\d{2})\/(\d{2,4})$/);
    return m ? m[1] + "/" + m[2].slice(-2) : expires;
  }

  // Figma has no SX final screen for bank / check: same labels as the SMART Disburse
  // receipts (OBFlow METHOD_LABELS in onboarding-flow.js).
  // UK (TCDM-5270): the bank transfer is FPS, not ACH.
  var UK = !!(window.SXUkBank && window.SXUkBank.isUk());
  var CA = !!(window.SXCaBank && window.SXCaBank.isCa()); // Canada (TCDM-5270): EFT, not ACH
  var METHOD_LABEL = { "bank-account": UK ? "Bank Transfer - FPS" : CA ? "Bank Transfer - EFT" : "Bank Transfer - ACH", check: "Check", "virtual-card": "Virtual Card" };


  /** UK FPS (TCDM-5272): "Bank account **** 5643", the account number masked to its last 4 digits. */
  function ukBankText() {
    var st = X.getState && X.getState();
    var acct = st && st.bank ? String(st.bank.account || "").replace(/\D/g, "") : "";
    return UK && X.paymentMethod() === "bank-account" && acct ? "Bank account **** " + acct.slice(-4) : "";
  }

  /** UK and Canada bank account on the confirmation page (Figma R3 26820:53729): "Bank account \u2022\u2022\u2022\u2022 5615", the last 4 digits only. */
  function bankAccountText() {
    var st = X.getState && X.getState();
    var acct = st && st.bank ? String(st.bank.account || "").replace(/\D/g, "") : "";
    return (UK || CA) && X.paymentMethod() === "bank-account" && acct ? "Bank account \u2022\u2022\u2022\u2022 " + acct.slice(-4) : "";
  }

  function methodText(c) {
    var bank = bankAccountText();
    if (bank) return bank;
    var label = METHOD_LABEL[X.paymentMethod()];
    if (label) return label;
    return (c.payment.cardBrand || "Visa") + " •••• " + String(c.payment.cardNumber || "").replace(/\D/g, "").slice(-4);
  }

  /** Canada EFT (TCDM-5281): masked bank rows for the confirmation page and the receipt. */
  function bankRows() {
    var st = X.getState && X.getState();
    return CA && X.paymentMethod() === "bank-account" && st && st.bank ? window.SXCaBank.fields(st.bank, { mask: true }) : [];
  }

  function isVCard() {
    return !!(window.SXCaVCard && window.SXCaVCard.isCa() && X.paymentMethod() === "virtual-card");
  }

  function download(c) {
    var lines = [
      "SMART Exchange · Payment receipt",
      "Amount: " + X.money(c.payment.amount, c.payment.currency),
      "From: " + c.payer.name,
      "To: " + c.supplier.name,
      "Invoice: " + c.payment.invoice,
      "Transaction ID: " + txid(c),
      "Payment date: " + X.longDate(c.payment.dateInitiated),
      "Payment method: " +
        (ukBankText() ||
          METHOD_LABEL[X.paymentMethod()] ||
          (c.payment.cardBrand || "Visa") + " ending in " + String(c.payment.cardNumber).slice(-4)),
    ];
    bankRows().forEach(function (r) {
      lines.push(r[0] + ": " + r[1]);
    });
    // Canada Virtual Card (TCDM-5285): the receipt carries the Trademark Disclaimer.
    if (isVCard()) window.SXCaVCard.receiptLines().forEach(function (l) { lines.push(l); });
    var name = "payment-" + c.payment.invoice;
    // Canada (TCDM-5285 / 5286): the receipt is a PDF (jsPDF from the CDN, as the table export); the text file
    // stays as the fallback when the library cannot load (offline) and for the other regions.
    if (CA) {
      loadJsPdf(function (ok) {
        if (ok) savePdf(lines, name + ".pdf");
        else saveBlob(new Blob([lines.join("\n") + "\n"], { type: "text/plain" }), name + ".txt");
      });
      return;
    }
    saveBlob(new Blob([lines.join("\n") + "\n"], { type: "text/plain" }), name + ".txt");
  }

  function saveBlob(blob, fileName) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    window.setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 0);
  }

  var JSPDF_SRC = "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js";
  function loadJsPdf(done) {
    if (window.jspdf && window.jspdf.jsPDF) return done(true);
    var s = document.createElement("script");
    s.src = JSPDF_SRC;
    s.onload = function () { done(!!(window.jspdf && window.jspdf.jsPDF)); };
    s.onerror = function () { done(false); };
    document.head.appendChild(s);
  }

  /** First line = title, the others are "Label: value" lines (the Trademark Disclaimer wraps). */
  function savePdf(lines, fileName) {
    var doc = new window.jspdf.jsPDF({ unit: "pt", format: "a4" });
    var left = 56;
    var width = 595 - left * 2;
    var y = 72;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text(lines[0], left, y);
    y += 14;
    doc.setDrawColor(209, 213, 219);
    doc.line(left, y, left + width, y);
    y += 26;
    doc.setFontSize(11);
    lines.slice(1).forEach(function (line) {
      var i = line.indexOf(": ");
      var label = i > 0 ? line.slice(0, i + 1) : "";
      var value = i > 0 ? line.slice(i + 2) : line;
      doc.setFont("helvetica", "bold");
      if (label) doc.text(label, left, y);
      doc.setFont("helvetica", "normal");
      // The Trademark Disclaimer is a long paragraph: wrap it under its title.
      if (value.length > 70) {
        y += 16;
        doc.splitTextToSize(value, width).forEach(function (part) {
          doc.text(part, left, y);
          y += 15;
        });
        y += 6;
      } else {
        doc.text(value, left + 130, y);
        y += 22;
      }
    });
    doc.save(fileName);
  }

  X.page("complete", function (c) {
    if (!c.enrol || !c.enrol.completedAt)
      c = X.update({ enrol: { completedAt: new Date().toISOString() } }) || c;

    var $ = function (sel) {
      return document.querySelector(sel);
    };
    var vc = function (name) {
      return document.querySelector('[data-sx-vc="' + name + '"]');
    };
    var amount = X.money(c.payment.amount, c.payment.currency);
    var digits = String(c.payment.cardNumber || "").replace(/\D/g, "");
    var last4 = digits.slice(-4);
    var isCard = !X.skipsCardProcessing();
    var stpOn = isCard && c.enrol && c.enrol.stp === "on";

    $("[data-sx-amount]").textContent = amount;
    $("[data-sx-last4]").textContent = last4;
    $("[data-sx-txid]").textContent = txid(c);
    $("[data-sx-txid]").title = txid(c);
    $("[data-sx-date]").textContent = X.longDate(c.payment.dateInitiated);
    $("[data-sx-method]").textContent = methodText(c);
    // UK and Canada bank account: the one row "Bank account \u2022\u2022\u2022\u2022 5615" (Figma R3 26820:53729); the masked bank rows stay on the receipt.
    var methodRow = $("[data-sx-method]").parentElement;
    // Canada Instant Virtual Card: the card itself is the payment method, so no "Payment method" row.
    if (isVCard()) methodRow.hidden = true;
    // Canada Virtual Card (TCDM-5285 / 5286): same top container as the other card payments (mini card +
    // Reveal Card Details, Figma "12. Main Content - MC Send Final"); the reveal dialog is the one below.
    // The Trademark Disclaimer is in the reveal dialog; the Visa marks become Mastercard (the CA card art).
    var vcard = isVCard();
    $("[data-sx-card-section]").hidden = !isCard && !vcard;
    if (vcard) {
      var mc = '<img src="../../assets/onboarding/vc-mastercard.svg" alt="Mastercard" width="24" height="15" class="block h-[15px] w-6 shrink-0">';
      document.querySelectorAll('[data-sx-card-section] [aria-label="Visa"], #sx-card-details-dialog [aria-label="Visa"]').forEach(function (v) {
        v.outerHTML = mc;
      });
      // Figma chip: logo on top, number under it.
      var chip = $("[data-sx-card-section] .flex-col-reverse");
      if (chip) { chip.classList.remove("flex-col-reverse"); chip.classList.add("flex-col", "justify-between"); }
      // The Trademark Disclaimer lives in the reveal dialog, under the card.
      var tm = document.createElement("div");
      tm.className = "flex justify-center";
      tm.innerHTML = window.SXCaVCard.disclaimerHtml();
      $("#sx-card-details-dialog .h-\\[200px\\]").insertAdjacentElement("afterend", tm);
      window.SXCaVCard.bind(tm);
      // Reveal dialog as Figma "Modal/VC": gray-50 bordered boxes (rounded-lg), bigger Mastercard mark,
      // "Expires" / "Expiration Date" wording, info blocks with a semibold heading and small grey text.
      var BOX = "overflow-hidden rounded-lg border border-gray-200 bg-gray-50 p-4 dark:border-white/10 dark:bg-white/5";
      var dlg = document.getElementById("sx-card-details-dialog");
      var details = dlg.querySelector("#sx-card-copy-details-section");
      details.className = "flex flex-col gap-2 self-stretch " + BOX;
      details.querySelectorAll("span.text-sm.font-normal").forEach(function (v) {
        // Figma: values are Gray/700 (the markup already has text-gray-700 / dark:text-gray-300).
        v.classList.add("text-gray-700", "dark:text-gray-300");
      });
      dlg.querySelectorAll(".w-full.rounded-md.bg-gray-100").forEach(function (b) {
        b.className = "w-full " + BOX;
        b.setAttribute("data-sx-info", "");
      });
      dlg.querySelectorAll("[data-sx-info] > p, [data-sx-info] > div p, [data-sx-how-toggle] span").forEach(function (el) {
        if (el.matches("[data-sx-how-toggle] span") || el.classList.contains("font-medium")) el.className = "text-sm leading-5 font-semibold text-gray-900 dark:text-white";
        else { el.classList.remove("text-sm", "leading-6", "text-gray-700", "dark:text-gray-300"); el.classList.add("text-xs", "leading-4", "text-gray-500", "dark:text-gray-400"); }
      });
      // Figma: Payment Preference / SMART Exchange are Medium (500) gray-900; 8px between heading and text.
      dlg.querySelectorAll("[data-sx-info] span.font-semibold").forEach(function (b) {
        if (!b.closest("[data-sx-how-toggle]")) { b.classList.remove("font-semibold"); b.classList.add("font-medium"); }
      });
      dlg.querySelectorAll("[data-sx-info] > p.mt-1").forEach(function (q) { q.classList.remove("mt-1"); q.classList.add("mt-2"); });
      dlg.querySelectorAll("[data-sx-info] ul").forEach(function (u) { u.className = "list-disc pl-5 text-xs leading-4 text-gray-500 dark:text-gray-400"; });
      dlg.querySelectorAll("#sx-card-how-content").forEach(function (u) { u.classList.remove("text-sm", "leading-6", "text-gray-700", "dark:text-gray-300"); });
      dlg.querySelectorAll("p").forEach(function (pp) {
        if (/^Valid\s*Thru$/i.test(pp.textContent.trim())) pp.innerHTML = "Expiration<br>Date";
      });
      var expSlot = dlg.querySelector('[data-sx-copy-slot="full-expiry"]');
      if (expSlot) expSlot.setAttribute("data-label", "Expires");
      dlg.querySelectorAll("span").forEach(function (sp) { if (sp.textContent.trim() === "Valid Thru") sp.textContent = "Expires"; });
      // Mastercard: large mark on the card, the small navy badge in the Type row.
      var cardMc = dlg.querySelector(".h-\\[200px\\] img[alt='Mastercard']");
      if (cardMc) cardMc.className = "block h-8 w-[52px] shrink-0";
      var typeMc = dlg.querySelector("#sx-card-copy-details-section img[alt='Mastercard']");
      if (typeMc) typeMc.outerHTML = '<span class="inline-flex h-4 w-6 items-center justify-center rounded-[2px] bg-[#0b2a5b]"><img src="../../assets/onboarding/vc-mastercard.svg" alt="Mastercard" class="block h-2.5 w-4"></span>';
      var demo = $("[data-sx-process]");
      if (demo) demo.hidden = true;
    }
    var username = (c.enrol.account && c.enrol.account.username) || c.supplier.email;
    var userEl = $("[data-sx-username]");
    userEl.textContent = username;
    userEl.title = username;
    $("[data-sx-stp-banner]").hidden = !stpOn;
    $("[data-sx-download]").addEventListener("click", function () {
      download(X.currentCase() || c);
    });

    // Card details dialog
    vc("amount").textContent = amount;
    vc("card-number").textContent = "•••• " + last4;
    vc("expiry").textContent = shortExpiry(c.payment.expires);
    vc("name").textContent = c.payer.name;
    // Canada: the amount already carries "CAD" (X.money).
    vc("pending-amount").textContent = new RegExp(" " + X.currency(c.payment.currency) + "$").test(amount) ? amount : amount + " " + X.currency(c.payment.currency);
    vc("holder-name").textContent = c.payer.name;
    vc("card-address").textContent = c.payer.address;
    vc("full-number").textContent = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
    vc("full-expiry").textContent = c.payment.expires;
    vc("cvc2").textContent = c.payment.cvc;
    // Security-code label follows the payer card's network (Visa → CVV, Mastercard → CVC).
    var network = vcard ? "mastercard" : window.CardNetwork.of(c.payment.cardBrand || digits);
    vc("code-label").textContent = window.CardNetwork.codeLabel(network, "2");
    vc("cvv-pill").textContent = window.CardNetwork.codeLabel(network) + " : •••";
    document.querySelectorAll("[data-sx-code-label]").forEach(function (slot) {
      slot.setAttribute("data-label", window.CardNetwork.codeLabel(network, "2"));
    });

    // "How can you use the payer's card?" opens and closes.
    var howBtn = $("[data-sx-how-toggle]");
    var howContent = document.getElementById("sx-card-how-content");
    howBtn.addEventListener("click", function () {
      var open = howBtn.getAttribute("aria-expanded") !== "true";
      howBtn.setAttribute("aria-expanded", String(open));
      howContent.classList.toggle("hidden", !open);
      howContent.classList.toggle("flex", open);
      howBtn.querySelector("[data-collapse-icon]").classList.toggle("rotate-180", open);
    });

    // Copy buttons: the shared OBModal one (as on Contact Us): icon, hover chip,
    // "Copy" / "Copied" tooltip and green check; OBModal handles the click.
    document.querySelectorAll("[data-sx-copy-slot]").forEach(function (slot) {
      var key = slot.getAttribute("data-sx-copy-slot");
      slot.outerHTML = window.OBModal.copyButton(esc(slot.getAttribute("data-label")), vc(key).textContent.trim());
    });

    // Processed state
    var processBtn = $("[data-sx-process-btn]");
    var hint = $("[data-sx-process-hint]");
    var processed = $("[data-sx-processed]");
    var paidBanner = $("[data-sx-paid-banner]");
    var portal = $("[data-sx-portal]");

    function paint() {
      var cur = X.currentCase() || c;
      var done = !!(cur.enrol && cur.enrol.cardProcessed);
      processBtn.hidden = done;
      hint.hidden = done;
      processed.hidden = !done;
      paidBanner.hidden = !done || !isCard;
      $("[data-sx-stp-banner]").hidden = !stpOn || done;
      if (done && cur.stp)
        processed.querySelector("[data-sx-mid-tid]").textContent =
          "MID " + cur.stp.mid + " · TID " + cur.stp.tid;
      portal.href = X.urls(cur).portal;
    }

    processBtn.addEventListener("click", function () {
      var restore = X.setLoading(processBtn, "Processing…");
      window.setTimeout(function () {
        X.markCardProcessed();
        restore();
        paint();
        processed.setAttribute("tabindex", "-1");
        processed.focus();
      }, 1200);
    });

    window.addEventListener(X.CHANGE_EVENT, paint);
    paint();
  });
})();
