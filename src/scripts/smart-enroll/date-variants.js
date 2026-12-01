/**
 * smart-enroll/date-variants.js — Date of Birth variants to compare (prototype only; Andrian 2026-12-01
 * "Mai încearcă variante"). Page: src/pages/smart-enroll/date-of-birth-variants.html.
 * Each variant fills its own "Value" line with MM-DD-YYYY. Variant 5 reuses SEDatePicker (date-picker.js).
 *   1 Three fields     Month (select) · Day · Year — no popup (GOV.UK "memorable date")
 *   2 Wheel picker     popover with three scrolling columns Month | Day | Year (iOS-style), Done
 *   3 Selects + days   popover: Month and Year as two select boxes on top, the day grid under them
 *   4 Segmented field  one field, MM / DD / YYYY segments: type digits (auto-advance) or ↑ ↓ to change
 */
(function () {
  "use strict";

  var MIN_YEAR = 1900;
  var today = new Date();
  today = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  var MAX_YEAR = today.getFullYear();
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var INPUT =
    "block h-10 w-full rounded-md bg-white px-3 text-base/6 text-gray-900 shadow-xs outline-1 -outline-offset-1 outline-gray-300 placeholder:text-gray-400 hover:outline-gray-400 focus:outline-2 focus:-outline-offset-2 focus:outline-blue-600 dark:bg-white/5 dark:text-white dark:outline-white/15 dark:placeholder:text-gray-500 dark:hover:outline-white/20 dark:focus:outline-blue-500";
  var CHEVRON = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="pointer-events-none col-start-1 row-start-1 mr-2 size-5 self-center justify-self-end text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>';
  function selectBox(attrs, options) {
    return '<div class="grid grid-cols-1"><select ' + attrs + ' class="col-start-1 row-start-1 ' + SELECT + '">' + options + "</select>" + CHEVRON + "</div>";
  }
  var SELECT =
    "block h-10 w-full cursor-pointer appearance-none rounded-md bg-white pr-9 pl-3 text-base/6 text-gray-900 shadow-xs outline-1 -outline-offset-1 outline-gray-300 hover:outline-gray-400 focus:outline-2 focus:-outline-offset-2 focus:outline-blue-600 dark:bg-white/5 dark:text-white dark:outline-white/15 dark:hover:outline-white/20 dark:focus:outline-blue-500 dark:[&>option]:bg-gray-800";
  var LABEL = "block text-sm/6 font-medium text-gray-900 dark:text-white";
  var HINT = "mt-1 text-sm/5 text-gray-500 dark:text-gray-400";
  var CARD = "m-0 rounded-lg bg-white shadow-lg outline-1 outline-black/5 dark:bg-gray-800 dark:outline-white/10";
  var BTN_PRIMARY = "inline-flex cursor-pointer items-center justify-center rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-blue-500 dark:hover:bg-blue-400";
  var BTN_SECONDARY = "inline-flex cursor-pointer items-center justify-center rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 shadow-xs ring-1 ring-gray-300 ring-inset hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:bg-white/10 dark:text-white dark:ring-white/10 dark:hover:bg-white/20";
  var CAL_ICON = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" clip-rule="evenodd" d="M5.75 2a.75.75 0 0 1 .75.75V4h7V2.75a.75.75 0 0 1 1.5 0V4h.25A2.75 2.75 0 0 1 18 6.75v8.5A2.75 2.75 0 0 1 15.25 18H4.75A2.75 2.75 0 0 1 2 15.25v-8.5A2.75 2.75 0 0 1 4.75 4H5V2.75A.75.75 0 0 1 5.75 2Zm-1 5.5c-.69 0-1.25.56-1.25 1.25v6.5c0 .69.56 1.25 1.25 1.25h10.5c.69 0 1.25-.56 1.25-1.25v-6.5c0-.69-.56-1.25-1.25-1.25H4.75Z" /></svg>';
  var CAL_BTN = "absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-500 focus-visible:outline-2 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300";

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function daysIn(y, m) { return new Date(y, m + 1, 0).getDate(); }
  function show(id, y, m, d) {
    var el = document.getElementById(id);
    if (!el) return;
    var ok = y && m != null && d && new Date(y, m, d) <= today;
    el.textContent = ok ? pad(m + 1) + "-" + pad(d) + "-" + y : "—";
  }
  function placeUnder(card, anchor) {
    var r = anchor.getBoundingClientRect();
    var h = card.offsetHeight, w = card.offsetWidth;
    var top = r.bottom + 8;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - 8 - h);
    card.style.inset = "auto";
    card.style.top = Math.round(top) + "px";
    card.style.left = Math.round(Math.max(8, Math.min(r.left, window.innerWidth - w - 8))) + "px";
  }

  /* ---------- 1. Three fields ---------- */
  function threeFields(root) {
    root.innerHTML =
      '<fieldset><legend class="' + LABEL + '">Date of Birth</legend><p class="' + HINT + '">For example, April 12 1985</p>' +
      '<div class="mt-2 flex gap-3">' +
      '<div class="min-w-0 flex-1"><label for="v1-m" class="text-xs/5 text-gray-500 dark:text-gray-400">Month</label>' +
      selectBox('id="v1-m"', '<option value="">Month</option>' + MONTHS.map(function (n, i) { return '<option value="' + i + '">' + n + "</option>"; }).join("")) + "</div>" +
      '<div class="w-16 shrink-0"><label for="v1-d" class="text-xs/5 text-gray-500 dark:text-gray-400">Day</label><input id="v1-d" inputmode="numeric" maxlength="2" placeholder="DD" class="' + INPUT + '"></div>' +
      '<div class="w-20 shrink-0"><label for="v1-y" class="text-xs/5 text-gray-500 dark:text-gray-400">Year</label><input id="v1-y" inputmode="numeric" maxlength="4" placeholder="YYYY" class="' + INPUT + '"></div>' +
      "</div></fieldset>";
    var m = root.querySelector("#v1-m"), d = root.querySelector("#v1-d"), y = root.querySelector("#v1-y");
    function upd() {
      d.value = d.value.replace(/\D/g, ""); y.value = y.value.replace(/\D/g, "");
      if (d.value.length === 2 && document.activeElement === d) y.focus();
      show("v1-out", +y.value >= MIN_YEAR && +y.value <= MAX_YEAR ? +y.value : 0, m.value === "" ? null : +m.value, +d.value && +d.value <= daysIn(+y.value || 2000, +m.value || 0) ? +d.value : 0);
    }
    [m, d, y].forEach(function (el) { el.addEventListener("input", upd); el.addEventListener("change", upd); });
  }

  /* ---------- 2. Wheel picker ---------- */
  function wheel(root) {
    root.innerHTML =
      '<label for="v2-in" class="' + LABEL + '">Date of Birth</label>' +
      '<div class="relative mt-2"><input id="v2-in" readonly placeholder="Select date" class="' + INPUT + ' cursor-pointer pr-10"><button type="button" data-v2-open class="' + CAL_BTN + '"><span class="sr-only">Open</span>' + CAL_ICON + "</button></div>";
    var input = root.querySelector("#v2-in");
    var card = document.createElement("div");
    card.setAttribute("popover", "auto");
    card.className = CARD + " w-80 p-4";
    root.appendChild(card);
    var ROW = 36, VISIBLE = 5;
    var sel = { m: 3, d: 12, y: MAX_YEAR - 30 };
    function col(name, items, value) {
      var pads = '<li class="h-[72px] shrink-0" aria-hidden="true"></li>';
      return '<ul data-col="' + name + '" class="relative h-[180px] flex-1 snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">' + pads +
        items.map(function (it) {
          return '<li data-v="' + it[0] + '" class="flex h-9 cursor-pointer snap-center items-center justify-center text-base ' + (it[0] === value ? "font-semibold text-gray-900 dark:text-white" : "text-gray-400 dark:text-gray-500") + '">' + it[1] + "</li>";
        }).join("") + pads + "</ul>";
    }
    function render() {
      var ms = MONTHS.map(function (n, i) { return [i, n]; });
      var ds = []; for (var i = 1; i <= daysIn(sel.y, sel.m); i += 1) ds.push([i, i]);
      var ys = []; for (var y = MAX_YEAR; y >= MIN_YEAR; y -= 1) ys.push([y, y]);
      if (sel.d > ds.length) sel.d = ds.length;
      card.innerHTML =
        '<p class="text-sm/6 font-semibold text-gray-900 dark:text-white">Date of Birth</p>' +
        '<div class="relative mt-2 flex gap-2">' +
        '<div aria-hidden="true" class="pointer-events-none absolute inset-x-0 top-1/2 h-9 -translate-y-1/2 rounded-md bg-gray-100 dark:bg-white/10"></div>' +
        '<div aria-hidden="true" class="pointer-events-none absolute inset-x-0 top-0 z-10 h-16 bg-linear-to-b from-white to-transparent dark:from-gray-800"></div>' +
        '<div aria-hidden="true" class="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-16 bg-linear-to-t from-white to-transparent dark:from-gray-800"></div>' +
        col("m", ms, sel.m) + col("d", ds, sel.d) + col("y", ys, sel.y) + "</div>" +
        '<div class="mt-4 flex justify-end gap-2"><button type="button" data-v2-cancel class="' + BTN_SECONDARY + '">Cancel</button><button type="button" data-v2-done class="' + BTN_PRIMARY + '">Done</button></div>';
      card.querySelectorAll("[data-col]").forEach(function (ul) {
        var name = ul.getAttribute("data-col");
        var li = ul.querySelector('[data-v="' + sel[name] + '"]');
        // Rows are 36px after two 72px spacers: row i is centred at scrollTop = i * 36.
        var setTop = function () { if (li) ul.scrollTop = Array.prototype.indexOf.call(ul.querySelectorAll("[data-v]"), li) * ROW; };
        setTop();
        requestAnimationFrame(setTop);
        var t = null;
        ul.addEventListener("scroll", function () {
          clearTimeout(t);
          t = setTimeout(function () {
            var idx = Math.round(ul.scrollTop / ROW);
            var items = ul.querySelectorAll("[data-v]");
            var pickedLi = items[Math.max(0, Math.min(items.length - 1, idx))];
            var v = +pickedLi.getAttribute("data-v");
            if (sel[name] !== v) {
              sel[name] = v;
              items.forEach(function (x) { x.className = x.className.replace(/font-semibold text-gray-900 dark:text-white|text-gray-400 dark:text-gray-500/g, ""); x.className += x === pickedLi ? " font-semibold text-gray-900 dark:text-white" : " text-gray-400 dark:text-gray-500"; });
              if (name !== "d" && daysIn(sel.y, sel.m) !== card.querySelectorAll('[data-col="d"] [data-v]').length) render();
            }
          }, 90);
        });
        ul.addEventListener("click", function (e) { var li2 = e.target.closest("[data-v]"); if (li2) ul.scrollTo({ top: Array.prototype.indexOf.call(ul.querySelectorAll("[data-v]"), li2) * ROW, behavior: "smooth" }); });
      });
    }
    function open() { try { card.showPopover(); } catch (e) {} render(); placeUnder(card, input); }
    input.addEventListener("click", open);
    root.querySelector("[data-v2-open]").addEventListener("click", open);
    card.addEventListener("click", function (e) {
      if (e.target.closest("[data-v2-cancel]")) card.hidePopover();
      if (e.target.closest("[data-v2-done]")) {
        input.value = MONTHS[sel.m] + " " + sel.d + ", " + sel.y;
        show("v2-out", sel.y, sel.m, sel.d);
        card.hidePopover();
      }
    });
    void VISIBLE;
  }

  /* ---------- 3. Selects + days ---------- */
  function selectsDays(root) {
    root.innerHTML =
      '<label for="v3-in" class="' + LABEL + '">Date of Birth</label>' +
      '<div class="relative mt-2"><input id="v3-in" placeholder="MM-DD-YYYY" class="' + INPUT + ' pr-10"><button type="button" data-v3-open class="' + CAL_BTN + '"><span class="sr-only">Open calendar</span>' + CAL_ICON + "</button></div>";
    var input = root.querySelector("#v3-in");
    var card = document.createElement("div");
    card.setAttribute("popover", "auto");
    card.className = CARD + " w-80 p-4";
    root.appendChild(card);
    var y = MAX_YEAR - 30, m = 3, picked = null;
    function render() {
      var years = ""; for (var yy = MAX_YEAR; yy >= MIN_YEAR; yy -= 1) years += '<option value="' + yy + '"' + (yy === y ? " selected" : "") + ">" + yy + "</option>";
      var cells = ""; var start = new Date(y, m, 1).getDay();
      for (var i = 0; i < start; i += 1) cells += "<div></div>";
      for (var d = 1; d <= daysIn(y, m); d += 1) {
        var on = picked && picked.y === y && picked.m === m && picked.d === d;
        var future = new Date(y, m, d) > today;
        cells += '<div class="flex justify-center"><button type="button" data-d="' + d + '"' + (future ? " disabled" : "") + ' class="flex size-9 cursor-pointer items-center justify-center rounded-full text-sm disabled:cursor-default disabled:text-gray-300 ' +
          (on ? "bg-blue-600 font-semibold text-white" : "text-gray-900 hover:bg-gray-100 dark:text-white dark:hover:bg-white/10") + '">' + d + "</button></div>";
      }
      card.innerHTML =
        '<div class="grid grid-cols-[1fr_6.5rem] gap-2">' +
        selectBox('aria-label="Month" data-v3-m', MONTHS.map(function (n, i) { return '<option value="' + i + '"' + (i === m ? " selected" : "") + ">" + n + "</option>"; }).join("")) +
        selectBox('aria-label="Year" data-v3-y', years) + "</div>" +
        '<div class="mt-3 grid grid-cols-7 text-center text-xs/6 font-medium text-gray-500 dark:text-gray-400"><span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span></div>' +
        '<div class="grid grid-cols-7 gap-y-0.5">' + cells + "</div>";
    }
    function open() { render(); try { card.showPopover(); } catch (e) {} placeUnder(card, input); }
    root.querySelector("[data-v3-open]").addEventListener("click", open);
    card.addEventListener("change", function (e) {
      if (e.target.hasAttribute("data-v3-m")) m = +e.target.value;
      if (e.target.hasAttribute("data-v3-y")) y = +e.target.value;
      render();
    });
    card.addEventListener("click", function (e) {
      var b = e.target.closest("[data-d]");
      if (!b || b.disabled) return;
      picked = { y: y, m: m, d: +b.getAttribute("data-d") };
      input.value = pad(m + 1) + "-" + pad(picked.d) + "-" + y;
      show("v3-out", y, m, picked.d);
      card.hidePopover();
    });
    input.addEventListener("input", function () {
      var v = input.value.replace(/\D/g, "").slice(0, 8);
      input.value = v.length > 4 ? v.slice(0, 2) + "-" + v.slice(2, 4) + "-" + v.slice(4) : v.length > 2 ? v.slice(0, 2) + "-" + v.slice(2) : v;
      if (v.length === 8) { m = +v.slice(0, 2) - 1; y = +v.slice(4); show("v3-out", y, m, +v.slice(2, 4)); }
    });
  }

  /* ---------- 4. Segmented field ---------- */
  function segmented(root) {
    var SEG = "rounded-sm px-0.5 tabular-nums caret-transparent outline-hidden focus:bg-blue-600 focus:text-white data-[empty=true]:text-gray-400 dark:data-[empty=true]:text-gray-500";
    root.innerHTML =
      '<span id="v4-label" class="' + LABEL + '">Date of Birth</span>' +
      '<div role="group" aria-labelledby="v4-label" class="mt-2 flex h-10 w-full items-center rounded-md bg-white px-3 text-base/6 text-gray-900 shadow-xs outline-1 -outline-offset-1 outline-gray-300 focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-blue-600 dark:bg-white/5 dark:text-white dark:outline-white/15 dark:focus-within:outline-blue-500">' +
      '<span tabindex="0" role="spinbutton" aria-label="Month" data-seg="m" data-empty="true" class="' + SEG + '">MM</span><span class="px-0.5 text-gray-400">/</span>' +
      '<span tabindex="0" role="spinbutton" aria-label="Day" data-seg="d" data-empty="true" class="' + SEG + '">DD</span><span class="px-0.5 text-gray-400">/</span>' +
      '<span tabindex="0" role="spinbutton" aria-label="Year" data-seg="y" data-empty="true" class="' + SEG + '">YYYY</span>' +
      "</div><p class=\"" + HINT + "\">Type the numbers, or use ↑ ↓</p>";
    var v = { m: null, d: null, y: null }, buf = "";
    var spec = { m: [1, 12, 2, "MM"], d: [1, 31, 2, "DD"], y: [MIN_YEAR, MAX_YEAR, 4, "YYYY"] };
    var order = ["m", "d", "y"];
    function paint() {
      order.forEach(function (k) {
        var el = root.querySelector('[data-seg="' + k + '"]');
        el.textContent = v[k] == null ? spec[k][3] : k === "y" ? String(v[k]) : pad(v[k]);
        el.setAttribute("data-empty", String(v[k] == null));
      });
      show("v4-out", v.y, v.m == null ? null : v.m - 1, v.d);
    }
    root.addEventListener("focusin", function () { buf = ""; });
    root.addEventListener("keydown", function (e) {
      var el = e.target.closest("[data-seg]"); if (!el) return;
      var k = el.getAttribute("data-seg"), s = spec[k], i = order.indexOf(k);
      if (e.key === "ArrowUp" || e.key === "ArrowDown") {
        e.preventDefault();
        var cur = v[k] == null ? (k === "y" ? MAX_YEAR - 30 : s[0]) : v[k] + (e.key === "ArrowUp" ? 1 : -1);
        v[k] = cur > s[1] ? s[0] : cur < s[0] ? s[1] : cur;
      } else if (/^\d$/.test(e.key)) {
        e.preventDefault();
        buf = (buf + e.key).slice(-s[2]);
        v[k] = +buf;
        if (buf.length >= s[2] || (k !== "y" && +buf * 10 > s[1])) {
          if (v[k] < s[0] || v[k] > s[1]) v[k] = Math.max(s[0], Math.min(s[1], v[k]));
          buf = "";
          if (order[i + 1]) root.querySelector('[data-seg="' + order[i + 1] + '"]').focus();
        }
      } else if (e.key === "Backspace") { e.preventDefault(); v[k] = null; buf = ""; }
      else if (e.key === "ArrowRight" && order[i + 1]) { e.preventDefault(); root.querySelector('[data-seg="' + order[i + 1] + '"]').focus(); }
      else if (e.key === "ArrowLeft" && order[i - 1]) { e.preventDefault(); root.querySelector('[data-seg="' + order[i - 1] + '"]').focus(); }
      else return;
      paint();
    });
    paint();
  }

  /* ---------- 5. Current (SEDatePicker) ---------- */
  function current(root) {
    root.innerHTML =
      '<label for="v5-in" class="' + LABEL + '">Date of Birth</label>' +
      '<div class="relative mt-2"><input id="v5-in" placeholder="MM-DD-YYYY" class="' + INPUT + ' pr-10"><button type="button" data-v5-open class="' + CAL_BTN + '"><span class="sr-only">Open calendar</span>' + CAL_ICON + "</button></div>";
    var input = root.querySelector("#v5-in");
    if (window.SEDatePicker) window.SEDatePicker.attach(input, { button: root.querySelector("[data-v5-open]") });
    input.addEventListener("input", function () { document.getElementById("v5-out").textContent = input.value || "—"; });
  }

  function boot() {
    var map = { v1: threeFields, v2: wheel, v3: selectsDays, v4: segmented, v5: current };
    Object.keys(map).forEach(function (id) { var el = document.getElementById(id); if (el) map[id](el); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
