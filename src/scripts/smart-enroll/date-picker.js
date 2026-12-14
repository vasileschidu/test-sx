/**
 * smart-enroll/date-picker.js — single-date calendar for a typed "MM-DD-YYYY" field (Ownership Date of Birth).
 * Andrian 2026-12-01: after comparing five variants (date-of-birth-variants.html) he chose no. 3 "Selects + days",
 * "dar sub stilul nostru".
 *
 *   SEDatePicker.attach(input, { max: Date, button: HTMLElement, start: Date, weekStart: 0 | 1 })
 *   (weekStart: first day of the week, 0 = Sunday (default, US / Enroll), 1 = Monday (SD UK, Andrian 2026-12-10).)
 *   (max defaults to today; `start` = the month shown with no date yet, default 30 years back — Financial PCI date
 *   passes a future max + this month.)
 *
 *   ┌──────────────────────────────────┐
 *   │ [ April          ⌄ ] [ 1985  ⌄ ] │   Month + Year = the SMART Enroll select (el-select, Text Field [New] trigger,
 *   │  S  M  T  W  T  F  S             │   SMART System Dropdown Item rows: 14 medium, keyboard gray-50, chosen
 *   │     1  2  3  4  5  6             │   gray-100 + semibold + green check, gray-100 separators)
 *   │  7  8  9 10 11 (12) 13 …         │   days: size-9 round, today blue, picked blue-600, after `max` disabled
 *   └──────────────────────────────────┘
 * The Year list holds every year from `max` back to 1900 (el-select scrolls to the chosen one; type digits to jump).
 * No date yet: opens about 30 years back. Floating card = native popover="auto" (top layer), a DOM child of the field's
 * wrapper (the el-options lists are nested popovers inside it); opens from the calendar button (2nd click closes) and on
 * a click in the input; typing keeps working. A pick writes "MM-DD-YYYY" + an `input` event, so the form's own mask /
 * validation stays the single source of state. Keyboard: Tab Month → Year → days; the selects work as everywhere in
 * Enroll (Enter on a closed select opens its list instead of submitting the form); days ← → ↑ ↓ Home End PageUp/Down
 * (Shift = year); Enter picks; Esc closes. Mouse actions leave no focus ring (a mouse day pick focuses the calendar
 * button, a keyboard pick the field). Placement: see place() / chooseSide(); the side is chosen with a six-row
 * height, a page CSS `zoom` is respected. Dark mode included. The host form treats field + button + card as one unit
 * for its "touched" state (ownership.js), so no required error shows while picking.
 */
(function () {
  "use strict";

  // Same classes as the Enroll selects (business-information.js SELECT_TRIGGER / OPTIONS / OPTION, components skill).
  var SELECT_TRIGGER =
    "group/select grid h-10 w-full cursor-default grid-cols-1 rounded-md bg-white py-1.5 pr-3 pl-3 text-left text-base/6 text-gray-900 shadow-xs outline-1 -outline-offset-1 outline-gray-300 hover:outline-gray-400 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 " +
    "dark:bg-white/5 dark:text-white dark:outline-white/10 dark:hover:outline-white/20 dark:focus-visible:outline-blue-500";
  var SELECT_CHEVRON =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="col-start-1 row-start-1 size-5 self-center justify-self-end text-gray-400 group-hover/select:text-gray-500 dark:text-gray-500 dark:group-hover/select:text-gray-300"><path fill-rule="evenodd" clip-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" /></svg>';
  var OPTIONS =
    "max-h-60 w-(--button-width) overflow-auto rounded-md bg-white py-1 divide-y divide-gray-100 dark:divide-white/5 text-base shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(1)] transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none sm:text-sm dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10";
  var OPTION =
    "group/option relative block cursor-default py-3 pr-11 pl-4 text-sm/5 font-medium text-gray-900 select-none focus:bg-gray-50 focus:outline-hidden aria-selected:bg-gray-100 aria-disabled:text-gray-300 dark:text-white dark:focus:bg-white/5 dark:aria-selected:bg-white/10 dark:aria-disabled:text-gray-600";
  var CHECK =
    '<span class="absolute inset-y-0 right-0 flex items-center pr-4 text-green-500 group-not-aria-selected/option:hidden in-[el-selectedcontent]:hidden dark:text-green-400"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg></span>';
  var DAY =
    "flex size-9 cursor-pointer items-center justify-center rounded-full text-sm/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-default disabled:text-gray-300 disabled:hover:bg-transparent dark:focus-visible:outline-blue-400 dark:disabled:text-gray-600 ";
  var PICKED = "bg-blue-600 font-semibold text-white hover:bg-blue-500 dark:bg-blue-500 dark:hover:bg-blue-400";
  var TODAY = "font-semibold text-blue-600 hover:bg-gray-100 dark:text-blue-400 dark:hover:bg-white/10";
  var PLAIN = "text-gray-900 hover:bg-gray-100 dark:text-white dark:hover:bg-white/10";
  var MIN_YEAR = 1900;

  function pad(n) {
    return (n < 10 ? "0" : "") + n;
  }
  function parse(value) {
    var d = String(value || "").replace(/\D/g, "");
    if (d.length !== 8) return null;
    var m = +d.slice(0, 2), day = +d.slice(2, 4), y = +d.slice(4, 8);
    var date = new Date(y, m - 1, day);
    return date.getMonth() === m - 1 && date.getDate() === day ? date : null;
  }
  function format(d) {
    return pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "-" + d.getFullYear();
  }
  function key(d) {
    return d ? d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate() : 0;
  }
  function dateOf(k) {
    return new Date(Math.floor(k / 10000), Math.floor(k / 100) % 100 - 1, k % 100);
  }
  function weekdays(weekStart) {
    var out = [];
    for (var i = 0; i < 7; i += 1) {
      var d = new Date(2026, 0, 4 + weekStart + i); // Sun 4 Jan 2026 … Sat 10 Jan (weeks start on Sunday, US); +1 = Mon … Sun
      out.push([d.toLocaleDateString("en-US", { weekday: "narrow" }), d.toLocaleDateString("en-US", { weekday: "long" })]);
    }
    return out;
  }
  function monthName(m) {
    return new Date(2000, m, 1).toLocaleDateString("en-US", { month: "long" });
  }

  function selectHtml(name, label, options, value) {
    return (
      '<el-select data-dp-select="' + name + '" value="' + value + '" class="block min-w-0">' +
      '<button type="button" aria-label="' + label + '" class="' + SELECT_TRIGGER + '">' +
      '<el-selectedcontent class="col-start-1 row-start-1 flex items-center pr-6 font-medium text-gray-900 dark:text-white"></el-selectedcontent>' +
      SELECT_CHEVRON + "</button>" +
      '<el-options anchor="bottom start" popover class="' + OPTIONS + '">' +
      options.map(function (o) {
        return '<el-option value="' + o[0] + '"' + (o[2] ? " disabled" : "") + ' class="' + OPTION + '"><span class="block truncate font-medium group-aria-selected/option:font-semibold in-[el-selectedcontent]:font-medium">' + o[1] + "</span>" + CHECK + "</el-option>";
      }).join("") +
      "</el-options></el-select>"
    );
  }

  function attach(input, opts) {
    if (!input || input._sedp) return null;
    opts = opts || {};
    var weekStart = opts.weekStart === 1 ? 1 : 0; // 0 = Sunday (default), 1 = Monday
    /** Column of a date in the week row (0…6), counted from weekStart. */
    function col(d) { return (d.getDay() - weekStart + 7) % 7; }
    var today = new Date();
    today = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    var max = opts.max || today;
    var picked, year, month, focusK = 0;

    var card = document.createElement("div");
    card.setAttribute("popover", "auto");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-label", "Choose a date");
    card.className = "m-0 w-80 max-w-[calc(100vw-2rem)] rounded-lg bg-white p-4 shadow-lg outline-1 outline-black/5 dark:bg-gray-800 dark:outline-white/10";
    (input.parentElement || document.body).appendChild(card);
    input._sedp = card;

    function reset() {
      picked = parse(input.value);
      // No date yet: a date of birth is usually decades back, start 30 years ago.
      var base = picked || opts.start || new Date(max.getFullYear() - 30, max.getMonth(), 1);
      year = base.getFullYear();
      month = base.getMonth();
      focusK = 0;
    }

    function isOpen() {
      return card.matches(":popover-open");
    }
    // Placement (Andrian 2026-12-01): under the field; when there's too little room below but enough above (under the
    // sticky top bar), above the field; when neither fits, under it and the page scrolls just enough. Decided on
    // open; while the page scrolls the card stays attached and flips side when needed (follow()).
    var side = "below";
    function topLimit() {
      var bar = document.querySelector("header.sticky, header.fixed, [data-topbar]");
      var b = bar ? bar.getBoundingClientRect().bottom : 0;
      return Math.max(8, b + 8);
    }
    /** el-select hides its lists a moment after it upgrades; until then the card looks ~700px tall. */
    function ready() {
      var lists = card.querySelectorAll("el-options");
      for (var i = 0; i < lists.length; i += 1) { if (lists[i].offsetParent !== null && !lists[i].matches(":popover-open")) return false; }
      return lists.length > 0;
    }
    /** All measures are viewport px (getBoundingClientRect); a CSS `zoom` on the page scales `top`/`left`, so divide. */
    function zoom() {
      return card.currentCSSZoom || 1;
    }
    function place() {
      var r = input.getBoundingClientRect(), c = card.getBoundingClientRect(), z = zoom();
      card.style.inset = "auto";
      card.style.top = Math.round(side === "above" ? r.top - 8 - c.height : r.bottom + 8) / z + "px";
      card.style.left = Math.round(Math.max(8, Math.min(r.left, window.innerWidth - c.width - 8))) / z + "px";
    }
    /** Height with six week rows: months have 4–6, so the side chosen on open never has to change with the month. */
    function fullHeight() {
      var h = card.getBoundingClientRect().height, grid = card.querySelector('[role="group"]');
      if (!grid || !grid.children.length) return h;
      var rows = Math.ceil(grid.children.length / 7), cell = grid.children[0].getBoundingClientRect().height;
      var step = rows > 1 ? (grid.getBoundingClientRect().height - cell) / (rows - 1) : cell;
      return h + Math.max(0, 6 - rows) * step;
    }
    function scrollBy(dy) {
      if (Math.abs(dy) >= 1) window.scrollBy({ top: dy, behavior: "instant" });
    }
    /**
     * Below if it fits; else above if it fits under the top bar; else below and scroll the page just enough.
     * A field cut by the window bottom or hidden under the top bar is scrolled fully into view first.
     */
    function chooseSide() {
      var H = window.innerHeight, lim = topLimit(), h = fullHeight();
      var r = input.getBoundingClientRect();
      if (r.bottom > H - 8) scrollBy(Math.min(r.bottom - (H - 8), r.top - lim));
      else if (r.top < lim) scrollBy(r.top - lim);
      r = input.getBoundingClientRect();
      if (H - 16 - (r.bottom + 8) >= h) side = "below";
      else if (r.top - 8 - lim >= h) side = "above";
      else {
        side = "below";
        scrollBy(Math.min(r.bottom + 8 + h + 16 - H, Math.max(0, r.top - lim))); // never pushes the field under the bar
      }
      place();
    }
    /** Decide once the card has its real height (retries a few frames while el-select upgrades). */
    var focusOnOpen = false;
    function settle(tries) {
      requestAnimationFrame(function () {
        if (!isOpen()) return;
        if (!ready() && tries < 30) return settle(tries + 1);
        card.style.visibility = "";
        chooseSide();
        // Keyboard open: focus Month now (nothing in a visibility:hidden card can take focus).
        if (focusOnOpen) { var btn = card.querySelector('[data-dp-select="month"] button'); if (btn) btn.focus({ preventScroll: true }); }
        focusOnOpen = false;
      });
    }
    function open(withFocus) {
      side = "below";
      focusOnOpen = !!withFocus;
      reset();
      render();
      if (!isOpen()) { try { card.showPopover(); } catch (e) { /* not supported */ } }
      // Hidden until its side is decided, so it never flashes in the wrong place.
      card.style.visibility = "hidden";
      place();
      settle(0);
    }
    function close() {
      if (isOpen()) { try { card.hidePopover(); } catch (e) { /* closed */ } }
    }

    function headerHtml() {
      var mk = key(max), months = [], years = [];
      for (var m = 0; m < 12; m += 1) months.push([m, monthName(m), key(new Date(year, m, 1)) > mk]);
      for (var y = max.getFullYear(); y >= MIN_YEAR; y -= 1) years.push([y, String(y)]);
      return (
        '<div data-dp-head class="grid grid-cols-[1fr_6.75rem] gap-2">' +
        selectHtml("month", "Month", months, month) +
        selectHtml("year", "Year", years, year) +
        "</div>"
      );
    }

    function daysHtml() {
      var pk = key(picked), nk = key(today), mk = key(max);
      var startDow = col(new Date(year, month, 1));
      var days = new Date(year, month + 1, 0).getDate();
      var inMonth = function (kk) { return kk && Math.floor(kk / 100) === year * 100 + month + 1 && kk <= mk; };
      var tabK = inMonth(focusK) ? focusK : inMonth(pk) ? pk : key(new Date(year, month, 1));
      var body = "";
      for (var i = 0; i < startDow; i += 1) body += "<div></div>";
      for (var d = 1; d <= days; d += 1) {
        var date = new Date(year, month, d);
        var k = key(date);
        body += '<div class="flex justify-center"><button type="button" data-dp-day="' + k + '" class="' + DAY + (k === pk ? PICKED : k === nk ? TODAY : PLAIN) + '"' +
          (k > mk ? " disabled" : "") + (k === pk ? ' aria-pressed="true"' : "") + ' tabindex="' + (k === tabK ? 0 : -1) + '"' +
          ' aria-label="' + date.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }) + '">' + d + "</button></div>";
      }
      return (
        '<div class="mt-3 grid grid-cols-7 text-center text-xs/6 font-medium text-gray-500 dark:text-gray-400">' +
        weekdays(weekStart).map(function (w) { return '<abbr title="' + w[1] + '" class="no-underline">' + w[0] + "</abbr>"; }).join("") +
        "</div>" +
        '<div role="group" aria-label="' + monthName(month) + " " + year + '" class="grid grid-cols-7 gap-y-0.5">' + body + "</div>"
      );
    }

    function render() {
      card.innerHTML = headerHtml() + '<div data-dp-days>' + daysHtml() + "</div>";
    }
    function renderDays() {
      var box = card.querySelector("[data-dp-days]");
      if (box) box.innerHTML = daysHtml();
    }

    // A mouse pick in a select leaves no focus ring on its trigger (same rule as the Sign up / BI selects).
    var byPointer = false;
    card.addEventListener("pointerdown", function (event) { byPointer = !!(event.target.closest && event.target.closest("el-option")); });
    card.addEventListener("keydown", function (event) {
      byPointer = false;
      // Enter on a closed Month / Year select: el-select would submit the surrounding form (the Ownership form saves
      // and shows its errors). Open the list instead (as ArrowDown does).
      var trigger = event.key === "Enter" && event.target.matches && event.target.matches("[data-dp-select] > button");
      if (trigger && event.target.getAttribute("aria-expanded") !== "true") {
        event.preventDefault();
        event.stopPropagation();
        event.target.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", code: "ArrowDown", bubbles: true, cancelable: true }));
      }
    }, true);

    // The selects: a change redraws the days; a new year redraws the header too (months after `max` get disabled).
    card.addEventListener("change", function (event) {
      var sel = event.target.closest && event.target.closest("[data-dp-select]");
      if (!sel) return;
      var which = sel.getAttribute("data-dp-select");
      if (which === "month") {
        month = +sel.value;
        renderDays();
        if (byPointer) setTimeout(function () { var b = sel.querySelector("button"); if (b) b.blur(); }, 150);
      }
      else {
        year = +sel.value;
        if (key(new Date(year, month, 1)) > key(max)) month = max.getMonth();
        // Redraw after el-select hands focus back (closing transition), then keep focus on the Year button.
        setTimeout(function () {
          render();
          var btn = card.querySelector('[data-dp-select="year"] button');
          if (btn && !byPointer) btn.focus({ preventScroll: true });
          byPointer = false;
        }, 150);
      }
      focusK = 0;
    });

    function moveDay(fromK, keyName, shift) {
      var d = dateOf(fromK);
      var y = d.getFullYear(), m = d.getMonth(), day = d.getDate();
      if (keyName === "ArrowLeft") d = new Date(y, m, day - 1);
      else if (keyName === "ArrowRight") d = new Date(y, m, day + 1);
      else if (keyName === "ArrowUp") d = new Date(y, m, day - 7);
      else if (keyName === "ArrowDown") d = new Date(y, m, day + 7);
      else if (keyName === "Home") d = new Date(y, m, day - col(d));
      else if (keyName === "End") d = new Date(y, m, day + 6 - col(d));
      else if (keyName === "PageUp" || keyName === "PageDown") {
        var st = (keyName === "PageUp" ? -1 : 1) * (shift ? 12 : 1);
        d = new Date(y, m + st, Math.min(day, new Date(y, m + st + 1, 0).getDate()));
      } else return false;
      if (key(d) > key(max)) d = max;
      if (d.getFullYear() < MIN_YEAR) d = new Date(MIN_YEAR, 0, 1);
      focusK = key(d);
      var crossed = d.getFullYear() !== year || d.getMonth() !== month;
      year = d.getFullYear();
      month = d.getMonth();
      if (crossed) render(); else renderDays();
      var btn = card.querySelector('[data-dp-day="' + focusK + '"]');
      if (btn) btn.focus({ preventScroll: true });
      return true;
    }

    card.addEventListener("click", function (event) {
      var t = event.target.closest("[data-dp-day]");
      if (!t || t.disabled) return;
      picked = dateOf(+t.getAttribute("data-dp-day"));
      input.value = format(picked);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      close();
      // Keyboard pick (Enter / Space, detail 0): back to the field. Mouse pick: focus the calendar button, which shows
      // no ring after a mouse action (the field always shows its focus outline; Andrian: no ring after a mouse pick).
      if (event.detail === 0 || !opts.button) input.focus({ preventScroll: true });
      else opts.button.focus({ preventScroll: true });
    });

    card.addEventListener("keydown", function (event) {
      // Esc in an open select closes that list (el-select); otherwise it closes the card.
      if (event.key === "Escape" && !(event.target.closest && event.target.closest("el-options"))) {
        event.preventDefault();
        close();
        input.focus({ preventScroll: true });
        return;
      }
      var day = event.target.closest && event.target.closest("[data-dp-day]");
      if (day && moveDay(+day.getAttribute("data-dp-day"), event.key, event.shiftKey)) event.preventDefault();
    });

    // Tab out of the card closes it; moving between the field, its button, the card and its lists doesn't.
    function inside(el) {
      return !!el && (card.contains(el) || el === input || (opts.button && opts.button.contains(el)));
    }
    card.addEventListener("focusout", function (event) {
      if (!inside(event.relatedTarget)) setTimeout(function () { if (!inside(document.activeElement) && document.activeElement !== document.body) close(); }, 0);
    });

    input.addEventListener("click", function () { if (!isOpen()) open(); });
    input.addEventListener("input", function (event) {
      if (!event.isTrusted || !isOpen()) return;
      var d = parse(input.value);
      if (d) { picked = d; year = d.getFullYear(); month = d.getMonth(); render(); }
    });
    if (opts.button) {
      // The popover's light dismiss closes it on pointerdown, before this click: remember it was open so the
      // second click on the icon closes the calendar instead of opening it again.
      var wasOpen = false;
      opts.button.addEventListener("pointerdown", function () {
        wasOpen = isOpen();
        // Focused with a ring from an earlier key (e.g. Esc): drop it, so the mouse focus that follows shows none.
        if (document.activeElement === opts.button && opts.button.matches(":focus-visible")) opts.button.blur();
      });
      opts.button.addEventListener("click", function (event) {
        if (wasOpen || isOpen()) { wasOpen = false; close(); return; }
        // Keyboard (Enter / Space, detail 0): focus goes into the card. A mouse click leaves no focus ring
        // (Andrian 2026-11-30: no focus ring after a mouse pick).
        open(event.detail === 0);
      });
    }
    // Page scroll / resize / height change: the card follows the field. When it would slide under the sticky top bar
    // (above) or past the window bottom (below), it flips to the other side if it fits there; it closes only when it
    // fits on neither side or the field itself leaves the visible area (Andrian 2026-12-01).
    function follow() {
      if (!isOpen() || card.style.visibility === "hidden") return;
      var r = input.getBoundingClientRect(), h = card.getBoundingClientRect().height;
      var bar = topLimit() - 8, H = window.innerHeight;
      if (r.top < bar || r.bottom > H) return close();
      var fitsBelow = r.bottom + 8 + h <= H, fitsAbove = r.top - 8 - h >= bar;
      if (side === "above" && !fitsAbove) side = "below";
      else if (side === "below" && !fitsBelow) side = "above";
      if (side === "below" ? !fitsBelow : !fitsAbove) return close();
      place();
    }
    window.addEventListener("resize", follow);
    window.addEventListener("scroll", function (event) { if (!card.contains(event.target)) follow(); }, true);
    // A month with more / fewer week rows changes the height: keep the card's edge on the field (matters above it).
    if (window.ResizeObserver) new ResizeObserver(follow).observe(card);
    return { open: open, close: close };
  }

  window.SEDatePicker = { attach: attach };
})();
