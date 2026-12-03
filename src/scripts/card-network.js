/**
 * @description Card network rule for card-detail labels (QA: "MC uses CVC but Visa uses CVV").
 *   CardNetwork.of(numberOrNetwork)   -> "visa" | "mastercard"
 *     Accepts a brand/network name ("Visa", "mastercard", "MC") or a card number (any spacing / masking).
 *     Number: 4… → Visa; 51–55 or 2221–2720 → Mastercard. Unknown → Mastercard (SMART virtual cards are 5444…).
 *   CardNetwork.codeLabel(networkOrNumber, suffix) -> "CVV" / "CVC" (+ suffix, e.g. "2" → "CVV2" / "CVC2")
 *   CardNetwork.expiryLabel -> "Valid Thru" (expiry label of a card's details)
 *   CardNetwork.apply(root) -> sets the text of every [data-card-code-label] under root
 *     from its data-card-network (or data-card-number) and data-card-code-suffix.
 */
(function () {
  "use strict";

  function fromNumber(value) {
    var d = String(value || "").replace(/\D/g, "");
    if (!d) return "";
    if (d.charAt(0) === "4") return "visa";
    var two = Number(d.slice(0, 2));
    var four = Number(d.slice(0, 4));
    if (two >= 51 && two <= 55) return "mastercard";
    if (d.length >= 4 && four >= 2221 && four <= 2720) return "mastercard";
    return "";
  }

  function of(value) {
    var s = String(value == null ? "" : value).trim().toLowerCase();
    if (!s) return "mastercard";
    if (s.indexOf("visa") !== -1) return "visa";
    if (s.indexOf("master") !== -1 || s === "mc") return "mastercard";
    return fromNumber(s) || "mastercard";
  }

  function codeLabel(value, suffix) {
    return (of(value) === "visa" ? "CVV" : "CVC") + (suffix == null ? "" : String(suffix));
  }

  function apply(root) {
    var scope = root || document;
    if (!scope.querySelectorAll) return;
    scope.querySelectorAll("[data-card-code-label]").forEach(function (el) {
      var src = el.getAttribute("data-card-network") || el.getAttribute("data-card-number") || "";
      el.textContent = codeLabel(src, el.getAttribute("data-card-code-suffix") || "");
    });
  }

  window.CardNetwork = {
    of: of,
    codeLabel: codeLabel,
    expiryLabel: "Valid Thru",
    apply: apply,
  };
})();
