/*
 * consumer-tour.js — Consumer Portal "Show me around" tour (TCDM-5301, proposal for review).
 *
 * Same look as the SMART Exchange payments guide (exchanges-table.js, ?guide=card-rows): flat
 * bg-gray-900/75 backdrop, the target lifted out of it with a blue ring, and the light guide card
 * (bg-gray-50, border, arrow, "Skip for Now" + "Next", "Done" on the last step). Here the backdrop is
 * a box-shadow around the spotlight, because the sidebar links sit inside the shell's own stacking
 * context and can't be raised above a body-level overlay.
 *
 * Shows once (localStorage "consumer-tour-done") on the first visit to a Consumer Portal page, at lg+
 * where the sidebar is visible. Restart: user menu › "Show me around" ([data-consumer-tour-start])
 * or ?tour=1. Skipped automatically in automated browsers (navigator.webdriver) so QA runs and
 * screenshots aren't covered by it.
 * TODO(confirm): step text is our proposal for Anna; no Figma frame yet.
 */
(function () {
  "use strict";

  var DONE_KEY = "consumer-tour-done";
  var GAP = 16;
  // Same breakpoint as the shell sidebar (nav-component.js: desktop sidebar `hidden lg:flex`,
  // mobile drawer `lg:hidden`). Below lg the side menu is a drawer, so there is no tour.
  var DESKTOP = window.matchMedia("(min-width: 64rem)");

  var STEPS = [
    {
      target: '[data-nav="desktop"] a[href*="consumer-payments-received"]',
      title: "Payments Received",
      text: "See every payment sent to you, with its status and details. Search, filter and download them here.",
    },
    {
      target: '[data-nav="desktop"] a[href*="consumer-my-cards"]',
      title: "My Cards",
      text: "Your virtual cards, their balances and transactions. Reveal the card details when you want to use a card.",
    },
    {
      target: '[data-nav="desktop"] a[href*="consumer-payment-preferences"]',
      title: "Payment Preferences",
      text: "Choose how you want to receive your payments, and manage your bank accounts.",
    },
    {
      target: '[data-nav="desktop"] a[href*="consumer-my-profile"]',
      title: "My Profile",
      text: "Keep your contact details and address up to date.",
    },
    {
      target: "[data-help-trigger], [data-support-trigger]",
      title: "Need Help?",
      text: "Contact our support team from here. You can restart this tour any time from your user menu.",
    },
  ];

  var BTN_SKIP =
    "inline-flex cursor-pointer items-center rounded-md px-2 py-1 text-sm font-semibold text-gray-700 hover:bg-gray-900/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:text-gray-300 dark:hover:bg-white/10 dark:focus-visible:outline-blue-400";
  var BTN_NEXT =
    "cursor-pointer rounded-sm bg-blue-600 px-2 py-1 text-sm font-semibold text-white shadow-xs hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-500 dark:shadow-none dark:hover:bg-blue-400 dark:focus-visible:outline-blue-400";

  var state = { switching: false, active: false, step: 0, catcher: null, spot: null, card: null, lastFocus: null };

  function t(s) { return s; } // strings are translated in place by consumer-i18n.js

  function isConsumerPage() {
    return /\/consumer-(payments-received|my-cards|payment-preferences|my-profile)\.html/.test(location.pathname);
  }

  function visible(el) {
    if (!el) return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function findTarget(sel) {
    var list = document.querySelectorAll(sel);
    for (var i = 0; i < list.length; i++) if (visible(list[i])) return list[i];
    return null;
  }

  function cardHtml(i) {
    var s = STEPS[i];
    var last = i === STEPS.length - 1;
    return (
      '<div class="relative rounded-lg border border-gray-300 bg-gray-50 p-4 shadow-sm dark:border-white/10 dark:bg-gray-800">' +
      '<span data-tour-arrow class="pointer-events-none absolute top-1/2 -left-1 size-2.5 -translate-y-1/2 rotate-45 border-b border-l border-gray-300 bg-gray-50 dark:border-white/10 dark:bg-gray-800"></span>' +
      '<p id="consumer-tour-title" class="text-sm/5 font-semibold text-gray-900 dark:text-gray-100">' + t(s.title) + "</p>" +
      '<p id="consumer-tour-text" class="mt-1 text-sm/5 font-normal text-gray-600 dark:text-gray-300">' + t(s.text) + "</p>" +
      '<div class="mt-4 flex items-center justify-between gap-2">' +
      '<span class="text-sm/5 text-gray-500 dark:text-gray-400"><span class="font-semibold text-gray-900 dark:text-white">' + (i + 1) + "</span> / <span>" + STEPS.length + "</span></span>" +
      '<div class="flex items-center gap-2">' +
      (last ? "" : '<button type="button" data-tour-skip class="' + BTN_SKIP + '">Skip for Now</button>') +
      '<button type="button" data-tour-next class="' + BTN_NEXT + '">' + (last ? "Done" : "Next") + "</button>" +
      "</div></div></div>"
    );
  }

  function layout() {
    if (!state.active) return;
    if (!DESKTOP.matches) return end({ keepUnseen: true });
    var target = findTarget(STEPS[state.step].target);
    var card = state.card;
    var arrow = card.querySelector("[data-tour-arrow]");
    var cw = card.offsetWidth;
    var ch = card.offsetHeight;
    if (!target) {
      // Target not on screen (e.g. collapsed nav): centre the card, no spotlight.
      state.spot.style.opacity = "0";
      state.catcher.classList.add("bg-gray-900/75");
      card.style.left = Math.max(GAP, (innerWidth - cw) / 2) + "px";
      card.style.top = Math.max(GAP, (innerHeight - ch) / 2) + "px";
      if (arrow) arrow.hidden = true;
      return;
    }
    state.catcher.classList.remove("bg-gray-900/75");
    var r = target.getBoundingClientRect();
    var pad = 4;
    state.spot.style.opacity = "1";
    state.spot.style.left = r.left - pad + "px";
    state.spot.style.top = r.top - pad + "px";
    state.spot.style.width = r.width + pad * 2 + "px";
    state.spot.style.height = r.height + pad * 2 + "px";
    var left = r.right + pad + GAP;
    var top = r.top + r.height / 2 - ch / 2;
    top = Math.min(Math.max(GAP, top), innerHeight - ch - GAP);
    left = Math.min(left, innerWidth - cw - GAP);
    card.style.left = left + "px";
    card.style.top = top + "px";
    if (arrow) {
      arrow.hidden = false;
      arrow.style.top = r.top + r.height / 2 - top + "px";
    }
  }

  function render() {
    state.card.innerHTML = cardHtml(state.step);
    state.card.setAttribute("aria-labelledby", "consumer-tour-title");
    state.card.setAttribute("aria-describedby", "consumer-tour-text");
    layout();
    var next = state.card.querySelector("[data-tour-next]");
    if (next) next.focus({ preventScroll: true });
  }

  function end(opts) {
    if (!state.active) return;
    state.active = false;
    // Closed because the window went below lg: not "seen", so it shows again on desktop.
    if (!(opts && opts.keepUnseen)) { try { localStorage.setItem(DONE_KEY, "1"); } catch (e) {} }
    window.removeEventListener("resize", layout);
    window.removeEventListener("scroll", layout, true);
    document.removeEventListener("keydown", onKey, true);
    var nodes = [state.catcher, state.spot, state.card];
    nodes.forEach(function (n) { if (n) n.style.opacity = "0"; });
    setTimeout(function () {
      nodes.forEach(function (n) { if (n && n.parentNode) n.parentNode.removeChild(n); });
    }, reduced() ? 0 : 200);
    if (state.lastFocus && state.lastFocus.focus) state.lastFocus.focus({ preventScroll: true });
  }

  // Step change: the card fades out sliding right (150 ms ease-in), jumps to the next item while
  // hidden, then fades back in from the left (300 ms ease-out), so it's clear the step changed.
  // The spotlight glides to the next item meanwhile. Reduced motion: instant swap.
  function go(i) {
    if (i >= STEPS.length) return end();
    if (state.switching) return;
    var card = state.card;
    if (reduced()) { state.step = i; render(); return; }
    state.switching = true;
    card.style.transitionDuration = "150ms";
    card.style.transitionTimingFunction = "ease-in";
    card.style.opacity = "0";
    card.style.transform = "translateX(12px)";
    state.step = i;
    layoutSpot();
    setTimeout(function () {
      if (!state.active) { state.switching = false; return; }
      card.style.transitionDuration = "0ms";
      card.style.transform = "translateX(-12px)";
      render();
      void card.offsetWidth; // commit the start position before animating in
      card.style.transitionDuration = "300ms";
      card.style.transitionTimingFunction = "ease-out";
      card.style.opacity = "1";
      card.style.transform = "translateX(0)";
      state.switching = false;
    }, 160);
  }

  function layoutSpot() {
    var target = findTarget(STEPS[state.step].target);
    if (!target) return;
    var r = target.getBoundingClientRect();
    state.spot.style.left = r.left - 4 + "px";
    state.spot.style.top = r.top - 4 + "px";
    state.spot.style.width = r.width + 8 + "px";
    state.spot.style.height = r.height + 8 + "px";
  }

  function onKey(e) {
    if (!state.active) return;
    if (e.key === "Escape") { e.preventDefault(); end(); }
    else if (e.key === "Tab") {
      // keep focus inside the card
      var f = state.card.querySelectorAll("button");
      if (!f.length) return;
      var first = f[0], lastEl = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
    }
  }

  function reduced() {
    return window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function start() {
    if (state.active || !isConsumerPage() || !DESKTOP.matches) return;
    state.active = true;
    state.step = 0;
    state.lastFocus = document.activeElement;

    var catcher = document.createElement("div");
    catcher.setAttribute("data-consumer-tour", "overlay");
    catcher.className = "fixed inset-0 z-[200] transition-[opacity,background-color] duration-300 ease-out motion-reduce:transition-none";
    catcher.style.opacity = "0";
    catcher.addEventListener("click", end);

    var spot = document.createElement("div");
    spot.setAttribute("data-consumer-tour", "spotlight");
    spot.setAttribute("aria-hidden", "true");
    spot.className =
      "pointer-events-none fixed z-[210] rounded-lg ring-2 ring-blue-500 shadow-[0_0_0_9999px_rgb(17_24_39/0.75)] transition-all duration-300 ease-out motion-reduce:transition-none";
    spot.style.opacity = "0";

    var card = document.createElement("div");
    card.setAttribute("data-consumer-tour", "card");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.className =
      "fixed z-[230] w-80 max-w-[calc(100vw-2rem)] transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none";
    card.style.opacity = "0";
    if (!reduced()) card.style.transform = "translateX(-12px)";
    card.addEventListener("click", function (e) {
      if (e.target.closest("[data-tour-skip]")) end();
      else if (e.target.closest("[data-tour-next]")) go(state.step + 1);
    });

    document.body.appendChild(catcher);
    document.body.appendChild(spot);
    document.body.appendChild(card);
    state.catcher = catcher; state.spot = spot; state.card = card;

    window.addEventListener("resize", layout);
    window.addEventListener("scroll", layout, true);
    document.addEventListener("keydown", onKey, true);
    render();
    requestAnimationFrame(function () {
      catcher.style.opacity = "1";
      card.style.opacity = "1";
      card.style.transform = "translateX(0)";
      layout();
    });
  }

  // Restart from the user menu (topbar-component.js renders [data-consumer-tour-start]).
  document.addEventListener("click", function (e) {
    var btn = e.target.closest && e.target.closest("[data-consumer-tour-start]");
    if (!btn) return;
    e.preventDefault();
    var menu = btn.closest("[popover]");
    if (menu && menu.hidePopover) { try { menu.hidePopover(); } catch (err) {} }
    setTimeout(start, 150);
  });

  function autoStart() {
    if (!isConsumerPage()) return;
    var forced = /[?&]tour=1\b/.test(location.search);
    var done = false;
    try { done = localStorage.getItem(DONE_KEY) === "1"; } catch (e) {}
    if (!forced && (done || navigator.webdriver)) return;
    if (!DESKTOP.matches) return;
    // Wait for the shell (app-nav) to draw the sidebar links.
    var tries = 0;
    (function wait() {
      if (findTarget(STEPS[0].target) || tries++ > 30) return start();
      setTimeout(wait, 100);
    })();
  }

  window.ConsumerTour = { start: start, end: end };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", autoStart);
  else autoStart();
})();
