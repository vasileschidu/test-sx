/**
 * SMART Enroll UI helpers (Enroll-local, loaded before every Enroll script): SEButton + SEFlag (below).
 *
 * SMART Enroll buttons = the SMART System library (Figma PdvEp0MAIlof6O8MYaXCcy, page "Buttons": Button/Primary 2200:43522,
 * Secondary 8841:59169, Gray 8841:59170, Link Primary 8841:59171, Link Secondary 8841:59172, Primary Transparent 8841:59173,
 * Link Red 8841:59174, Primary Red 8841:59175; read 2026-12-04, DS-087).
 *
 *   SEButton("primary", "xl")            → class string
 *   SEButton("secondary", "md", "w-full")
 *   SEButton("gray", "sm", "", true)     → icon-only (square: xs 20 / sm 28 / md 32 / lg 40 / xl 44)
 *
 * Sizes (all variants, label Semi Bold): xs 20 (2/6, 12/16, radius 4, gap 4) · sm 28 (4/8, 14/20, radius 4, gap 4) ·
 * md 32 (6/10, 14/20, radius 6, gap 4) · lg 40 (8/12, 16/24, radius 6, gap 6) · xl 44 (10/14, 16/24, radius 6, gap 8).
 * States: hover per variant (below); focus = 2px ring 2px off (outline-2 outline-offset-2 blue-600, Primary Red red-500);
 * disabled = 40 % opacity, no shadow, no hover (Secondary / Link Secondary text gray-500, Primary Red bg red-500).
 * Dark (no dark frames in the library): design-system dark rules, Tailwind Plus style.
 * Enroll-local on purpose: shared PRIMARY in the components skill (hover blue-500, disabled blue-300) is not touched (DS-087).
 */
(function () {
  "use strict";

  var FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  var FOCUS_RED = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500 dark:focus-visible:outline-red-400";
  var BASE = "inline-flex cursor-pointer items-center justify-center font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none";

  var SIZE = {
    xs: "gap-1 rounded px-1.5 py-0.5 text-xs/4",
    sm: "gap-1 rounded px-2 py-1 text-sm/5",
    md: "gap-1 rounded-md px-2.5 py-1.5 text-sm/5",
    lg: "gap-1.5 rounded-md px-3 py-2 text-base/6",
    xl: "gap-2 rounded-md px-3.5 py-2.5 text-base/6",
  };
  // Only Icon=True: square, icon 16 / 18 / 20 / 20 / 20.
  var ICON = {
    xs: "size-5 rounded p-0.5",
    sm: "size-7 rounded p-1.25",
    md: "size-8 rounded-md p-1.5",
    lg: "size-10 rounded-md p-2.5",
    xl: "size-11 rounded-md p-2.5",
  };

  var VARIANT = {
    primary:
      "bg-blue-600 text-white shadow-xs hover:bg-blue-700 disabled:hover:bg-blue-600 " + FOCUS +
      " dark:bg-blue-500 dark:shadow-none dark:hover:bg-blue-400 dark:disabled:hover:bg-blue-500",
    secondary:
      "bg-white text-gray-700 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 disabled:text-gray-500 disabled:hover:bg-white " + FOCUS +
      " dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/10 dark:hover:bg-white/20 dark:disabled:text-gray-400 dark:disabled:hover:bg-white/10",
    gray:
      "bg-gray-100 text-gray-600 hover:bg-gray-200 hover:text-gray-800 disabled:hover:bg-gray-100 disabled:hover:text-gray-600 " + FOCUS +
      " dark:bg-white/10 dark:text-gray-300 dark:hover:bg-white/20 dark:hover:text-white dark:disabled:hover:bg-white/10 dark:disabled:hover:text-gray-300",
    link:
      "text-blue-600 hover:text-blue-700 disabled:hover:text-blue-600 " + FOCUS +
      " dark:text-blue-400 dark:hover:text-blue-300 dark:disabled:hover:text-blue-400",
    linkSecondary:
      "text-gray-700 hover:bg-gray-100 hover:text-gray-800 disabled:text-gray-500 disabled:hover:bg-transparent " + FOCUS +
      " dark:text-gray-300 dark:hover:bg-white/10 dark:hover:text-white dark:disabled:text-gray-400 dark:disabled:hover:bg-transparent",
    soft:
      "bg-blue-50 text-blue-600 hover:bg-blue-100 disabled:hover:bg-blue-50 " + FOCUS +
      " dark:bg-blue-400/10 dark:text-blue-400 dark:hover:bg-blue-400/20 dark:disabled:hover:bg-blue-400/10",
    linkRed:
      "text-red-600 hover:text-red-700 disabled:hover:text-red-600 " + FOCUS +
      " dark:text-red-400 dark:hover:text-red-300 dark:disabled:hover:text-red-400",
    danger:
      "bg-red-600 text-white shadow-xs hover:bg-red-700 disabled:bg-red-500 disabled:hover:bg-red-500 " + FOCUS_RED +
      " dark:bg-red-500 dark:shadow-none dark:hover:bg-red-400 dark:disabled:hover:bg-red-500",
  };
  // Icon-only: the icon colour is the library's (Secondary / Gray / Link Secondary gray-500, hover one step darker).
  var ICON_VARIANT = {
    secondary:
      "bg-white text-gray-500 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 hover:text-gray-600 disabled:hover:bg-white " + FOCUS +
      " dark:bg-white/10 dark:text-gray-400 dark:shadow-none dark:inset-ring-white/10 dark:hover:bg-white/20 dark:hover:text-white",
    gray:
      "bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-700 disabled:hover:bg-gray-100 " + FOCUS +
      " dark:bg-white/10 dark:text-gray-400 dark:hover:bg-white/20 dark:hover:text-white",
    linkSecondary:
      "text-gray-500 hover:bg-gray-100 hover:text-gray-700 disabled:hover:bg-transparent " + FOCUS +
      " dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-white",
  };

  function SEButton(variant, size, extra, iconOnly) {
    var v = (iconOnly && ICON_VARIANT[variant]) || VARIANT[variant], s = (iconOnly ? ICON : SIZE)[size || "md"];
    if (!v || !s) throw new Error("SEButton: unknown " + (v ? "size " + size : "variant " + variant));
    return BASE + " " + s + " " + v + (extra ? " " + extra : "");
  }
  SEButton.FOCUS = FOCUS;
  window.SEButton = SEButton;

  /**
   * One flag look for every SMART Enroll country / currency (Andrian 2026-12-04): Figma R1 country selects
   * (BI 28471:37074, bank 28555:51801) draw "Flags/Country" 20x15, radius 1.5, 1px inside stroke black 10 %, shadow
   * 0 1 2/3 black 6-10 % → `h-3.75 w-5 rounded-xs shadow-sm` + an inset ring painted over the art (dark: white 10 %, no shadow).
   *   SEFlag("us")                      → assets/icons/consumer-portal/flags/us-20.svg
   *   SEFlag("flag-eu.svg")             → assets/smart-enroll/flag-eu.svg (currencies without a -20 file; flag-us.svg → us-20.svg)
   *   SEFlag.fi("de")                   → flag-icons class (Ownership countries with no -20 file)
   */
  var FLAGS = "../../../assets/icons/consumer-portal/flags/";
  var FLAG_20 = { us: 1, ca: 1, gb: 1, mx: 1, es: 1 };
  var FLAG_BOX =
    "relative inline-flex h-3.75 w-5 shrink-0 overflow-hidden rounded-xs shadow-sm " +
    "after:pointer-events-none after:absolute after:inset-0 after:rounded-xs after:inset-ring after:inset-ring-black/10 dark:shadow-none dark:after:inset-ring-white/10";
  function flagSrc(code) {
    var c = String(code || "").toLowerCase();
    var m = c.match(/flag-([a-z]{2})\.svg$/) || c.match(/^([a-z]{2})(-20\.svg)?$/);
    if (m && FLAG_20[m[1]]) return FLAGS + m[1] + "-20.svg";
    if (/\//.test(code)) return code;
    return /^flag-[a-z]+\.svg$/.test(c) ? "../../assets/smart-enroll/" + c : ""; // currency flags with no -20 file (EU, JP, KR, WW)
  }
  function SEFlag(code, extra) {
    var src = flagSrc(code);
    return src
      ? '<span aria-hidden="true" class="' + FLAG_BOX + (extra ? " " + extra : "") + '"><img src="' + src + '" alt="" width="20" height="15" class="block size-full object-cover" /></span>'
      : "";
  }
  SEFlag.fi = function (code, extra) {
    return '<span aria-hidden="true" class="' + FLAG_BOX + (extra ? " " + extra : "") + '"><span class="fi fi-' + code + ' block! size-full! bg-cover! bg-center!"></span></span>';
  };
  SEFlag.src = flagSrc;
  window.SEFlag = SEFlag;
})();
