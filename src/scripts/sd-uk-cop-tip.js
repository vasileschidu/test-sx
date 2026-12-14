/**
 * sd-uk-cop-tip.js
 * SMART Disburse UK, bank-details.html only: keeps the CoP info tooltips ("Close Match", "Doesn’t Match",
 * "Account Reference") inside the viewport. sx-uk-bank.js (SMART Exchange, not ours to change) opens them
 * 12px left of the (i), which ran off a 375 screen (right edge 438–463). When the default position comes
 * closer than 2rem to an edge, the tooltip is clamped to 2rem from both edges (375 → x 32, w 311, the
 * Figma mobile tooltip) and its arrow is moved back over the icon; otherwise nothing changes.
 * The positions are CSS variables read by src/styles/sd-uk-cop-tip.css (the arrow is a ::before).
 */
(function () {
  "use strict";

  var EDGE = 32; // 2rem, the same margin as the tooltip's max-w calc(100vw-4rem)
  var DEFAULT_X = -12; // sx-uk-bank.js: left-[-12px]
  var ARROW = 12; // before:size-3

  function tipOf(wrap) {
    var tip = wrap.querySelector('[role="tooltip"]');
    return tip && tip.id.indexOf("sxuk-") === 0 ? tip : null;
  }

  function place(wrap, tip) {
    tip.removeAttribute("data-sd-cop-tip");
    var vw = document.documentElement.clientWidth;
    var wb = wrap.getBoundingClientRect();
    var w = tip.offsetWidth;
    var x = wb.left + DEFAULT_X;
    if (x >= EDGE && x + w <= vw - EDGE) return;
    var nx = Math.max(EDGE, Math.min(x, vw - EDGE - w));
    var arrow = wb.left + wb.width / 2 - nx - ARROW / 2;
    tip.style.setProperty("--sd-cop-tip-x", Math.round(nx - wb.left) + "px");
    tip.style.setProperty("--sd-cop-tip-arrow", Math.round(Math.max(8, Math.min(arrow, w - 20))) + "px");
    tip.setAttribute("data-sd-cop-tip", "");
  }

  function onEnter(e) {
    var wrap = e.target.closest && e.target.closest(".group\\/info");
    if (!wrap || (e.relatedTarget && wrap.contains(e.relatedTarget))) return;
    var tip = tipOf(wrap);
    if (tip) place(wrap, tip);
  }

  document.addEventListener("mouseover", onEnter);
  document.addEventListener("focusin", onEnter);
})();
