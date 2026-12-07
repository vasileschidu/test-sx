/**
 * smart-enroll/file-upload.js
 * File Upload — SMART System "File Upload" (2557:47350; was "Upload File Parts") (Figma PdvEp0MAIlof6O8MYaXCcy, frame 9431:16522,
 * set 9432:4806: Upload / Upload Hover / Upload (error) / Preparing your file / Uploaded file /
 * Uploaded Hover). Never the "(old) File Upload" still used in the Enroll file (DS-003).
 *
 * One file by default (R1); `multiple: true` only for the Business or Service License.
 * States: default, hover, focus-visible, drag-over, uploading (simulated), done (file row with
 * replace + remove), error, disabled. Dark mode on every state.
 *
 *   var up = FileUpload.mount(el, {
 *     id: 'license',                 // ids for the input / error line (required, unique on the page)
 *     name: 'license',               // input name
 *     label: 'Business License',     // aria-label of the input (the visible label lives outside)
 *     accept: '.pdf,.png,.jpg',      // extensions checked on pick / drop
 *     acceptLabel: 'PDF, PNG, JPG up to 8MB',
 *     maxSizeMb: 8,
 *     multiple: false,
 *     disabled: false,
 *     files: [{ name, size, type, date }], // already uploaded (optional)
 *     title: 'Business License',     // optional: title on the uploaded row (else label, else the file name)
 *     finishOnDestroy: false,        // true: destroy() completes uploads still running (their onChange fires) instead of dropping them
 *     compact: false,                // true: the uploaded file as one bordered card (paperclip, title, TYPE · size, Re-upload)
 *     addAnother: false,             // with multiple: once a file is there the zone hides and the last row gets "Upload another"
 *                                    // (adds a file, never replaces) next to Delete — Financial License, Figma 28596:58389
 *     onChange: function (files) {}  // after an upload finishes or a file is removed
 *   });
 *   up.getFiles() / setFiles(list) / setError(msg|null) / setDisabled(bool) / clear() / destroy()
 */
window.FileUpload = (function () {
  "use strict";

  // SMART System "File Upload" (PdvEp0MAIlof6O8MYaXCcy 2557:47350, Andrian 2026-11-30 "replace everywhere with the component"):
  // transparent 2px dashed drop zone, r8, 80px, 48px add-image icon + "Upload a file" (blue) / "or drag and drop" + 12px hint.
  var ZONE =
    "group/fu relative flex h-20 w-full cursor-pointer items-center justify-center gap-4 rounded-[0.625rem] bg-transparent px-6 transition-colors " +
    "not-has-disabled:hover:bg-gray-100 dark:not-has-disabled:hover:bg-white/5 " +
    "has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-blue-600 " +
    "data-dragover:bg-blue-50/60 has-disabled:cursor-not-allowed has-disabled:opacity-60 " +
    "dark:has-focus-visible:outline-blue-400 dark:data-dragover:bg-blue-400/10";
  // Figma "(old)File Upload/Upload Area": 2px gray-300, dash 8 8, r10 (Andrian 2026-11-30).
  var ZONE_DASH =
    "text-gray-300 group-hover/fu:text-gray-400 group-data-invalid/fu:text-red-300 group-data-dragover/fu:text-blue-500 group-has-disabled/fu:text-gray-200 " +
    "dark:text-white/15 dark:group-hover/fu:text-white/25 dark:group-data-invalid/fu:text-red-400/50 dark:group-data-dragover/fu:text-blue-400";
  var ZONE_ICON = "text-gray-500 group-data-invalid/fu:text-red-300 dark:text-gray-400 dark:group-data-invalid/fu:text-red-400/60";
  var ZONE_LINK = "text-blue-600 group-has-disabled/fu:text-gray-400 dark:text-blue-400 dark:group-has-disabled/fu:text-gray-500";
  var ZONE_TEXT = "text-sm/5 font-medium whitespace-nowrap text-gray-700 group-has-disabled/fu:text-gray-400 dark:text-gray-300 dark:group-has-disabled/fu:text-gray-500";
  var ZONE_HINT = "text-xs/4 text-gray-500 group-has-disabled/fu:text-gray-400 dark:text-gray-400 dark:group-has-disabled/fu:text-gray-500";

  // File rows (Type=Uploading / Done, Figma 2557:47350): 48px document icon, gap 10, title 16/24 medium, 3px, meta 14/20
  // gray-500. Actions = library Button/Link Secondary md + Button/Link Red md via SEButton (buttons.js, DS-087), icon 18.
  // Laid out by the width of its slot (container query): Desktop variant side by side from 32rem (actions hug, gap 10);
  // Mobile variant below: 16px under the file, the two buttons share the width (each FILL, centred).
  var ROW = "flex flex-col gap-4 @lg:flex-row @lg:items-center @lg:gap-6";

  // SMART System "(old)Doc icon" 2557:47352 › 8019:7483 (exported): page blue-600 at 30 % + two lines; gray when disabled.
  function docIcon(gray) {
    var tone = gray ? "fill-gray-500 dark:fill-gray-400" : "fill-blue-600 dark:fill-blue-400";
    return '<svg viewBox="0 0 48 48" aria-hidden="true" class="size-12 shrink-0">' +
      '<path opacity="0.3" class="' + tone + '" d="M11.7143 4H27.4728C28.1822 4 28.8686 4.25137 29.4102 4.70948L38.9374 12.7679C39.6113 13.3379 40 14.1758 40 15.0584V40.1667C40 43.7478 39.9591 44 36.2857 44H11.7143C8.0409 44 8 43.7478 8 40.1667V7.83333C8 4.25225 8.0409 4 11.7143 4Z" />' +
      '<path class="' + tone + '" d="M28 22H14C12.8954 22 12 22.8954 12 24C12 25.1046 12.8954 26 14 26H28C29.1046 26 30 25.1046 30 24C30 22.8954 29.1046 22 28 22Z" />' +
      '<path class="' + tone + '" d="M20 30H14C12.8954 30 12 30.8954 12 32C12 33.1046 12.8954 34 14 34H20C21.1046 34 22 33.1046 22 32C22 30.8954 21.1046 30 20 30Z" /></svg>';
  }
  var ICON_ADD_IMAGE = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="size-12 shrink-0"><path d="M28 10H10a3 3 0 0 0-3 3v22a3 3 0 0 0 3 3h26a3 3 0 0 0 3-3V24" /><path d="m7 32 9-9 8 8 4-4 11 11" /><circle cx="27" cy="20" r="1.5" fill="currentColor" stroke="none" /><path d="M37 6v10M32 11h10" /></svg>';
  var ICON_UPLOAD = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0"><path d="M9.25 13.25a.75.75 0 0 0 1.5 0V4.636l2.955 3.129a.75.75 0 0 0 1.09-1.03l-4.25-4.5a.75.75 0 0 0-1.09 0l-4.25 4.5a.75.75 0 1 0 1.09 1.03L9.25 4.636v8.614Z" /><path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" /></svg>';
  // Heroicons v2 mini paper-clip (Submit details Government ID card 29991:56308), gray-400.
  var ICON_CLIP = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" d="M15.621 4.379a3 3 0 0 0-4.242 0l-7 7a3 3 0 0 0 4.241 4.243h.001l.497-.5a.75.75 0 0 1 1.064 1.057l-.498.501-.002.002a4.5 4.5 0 0 1-6.364-6.364l7-7a4.5 4.5 0 0 1 6.368 6.36l-3.455 3.553A2.625 2.625 0 1 1 9.52 9.52l3.45-3.451a.75.75 0 1 1 1.061 1.06l-3.45 3.451a1.125 1.125 0 0 0 1.587 1.595l3.454-3.553a3 3 0 0 0 0-4.243Z" clip-rule="evenodd" /></svg>';
  var ICON_TRASH =
    '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0"><path fill-rule="evenodd" d="M8.75 1A2.75 2.75 0 0 0 6 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 1 0 .23 1.482l.149-.022.841 10.518A2.75 2.75 0 0 0 7.596 19h4.807a2.75 2.75 0 0 0 2.742-2.53l.841-10.52.149.023a.75.75 0 0 0 .23-1.482A41.03 41.03 0 0 0 14 4.193V3.75A2.75 2.75 0 0 0 11.25 1h-2.5ZM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4ZM8.58 7.72a.75.75 0 0 0-1.5.06l.3 7.5a.75.75 0 1 0 1.5-.06l-.3-7.5Zm4.34.06a.75.75 0 1 0-1.5-.06l-.3 7.5a.75.75 0 1 0 1.5.06l.3-7.5Z" clip-rule="evenodd" /></svg>';


  // Dashed outline drawn as SVG so the dash length matches Figma (CSS border-dashed can't set it). Parent: relative.
  // w = stroke width, dash = "8 8", cls = colour classes (currentColor; group states / dark work as usual).
  function dashOutline(cls, rx, w, dash) {
    var half = w / 2;
    return '<svg aria-hidden="true" class="pointer-events-none absolute inset-0 size-full overflow-visible ' + cls + '">' +
      '<rect x="' + half + '" y="' + half + '" rx="' + rx + '" class="[height:calc(100%-' + w + 'px)] [width:calc(100%-' + w + 'px)]" fill="none" stroke="currentColor" stroke-width="' + w + '" stroke-dasharray="' + dash + '" /></svg>';
  }
  function today() {
    var d = new Date();
    return ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2) + "-" + d.getFullYear();
  }

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function ext(name) {
    var m = /\.([a-z0-9]+)$/i.exec(name || "");
    return m ? m[1].toLowerCase() : "";
  }

  function formatSize(bytes) {
    if (!bytes && bytes !== 0) return "";
    if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + " kb";
    return (Math.round((bytes / 1024 / 1024) * 10) / 10) + " mb";
  }

  function reducedMotion() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function mount(root, opts) {
    opts = opts || {};
    var addAnother = !!opts.multiple && !!opts.addAnother;
    var id = opts.id || "fu-" + Math.random().toString(36).slice(2, 8);
    var accept = (opts.accept || "").split(",").map(function (s) { return s.trim().replace(/^\./, "").toLowerCase(); }).filter(Boolean);
    var maxBytes = (opts.maxSizeMb || 8) * 1024 * 1024;
    var state = {
      files: (opts.files || []).map(function (f) { return { name: f.name, size: f.size, type: f.type || ext(f.name).toUpperCase(), date: f.date || "" }; }),
      uploading: [], // { key, name, size, type, pct }
      error: null,
      disabled: !!opts.disabled,
    };
    var timers = [];

    // opts.attach = { title, text }: the whole Figma attach row (State=Default Desktop): doc icon + "Attach the …" title
    // (16 medium) + description (14 gray-500, red on error) on the left, the 312px zone on the right; once a file is there
    // the row becomes the Done row on the full width (Andrian 2026-12-01: "like Business Information"). Read-only and
    // empty: "No document attached" on the right (State=No docs).
    var attach = opts.attach && opts.attach.title ? opts.attach : null;
    var attachLeft = attach
      ? '<span class="flex min-w-0 flex-1 items-center gap-2.5">' + docIcon(false) +
        '<span class="flex min-w-0 flex-1 flex-col gap-0.75"><span class="text-base/6 font-medium text-gray-900 dark:text-white">' + esc(attach.title) + "</span>" +
        (attach.text ? '<span data-fu-attach-text class="text-sm/5 text-gray-500 dark:text-gray-400">' + esc(attach.text) + "</span>" : "") +
        "</span></span>"
      : "";
    root.setAttribute("data-file-upload", id);
    root.innerHTML =
      '<div class="@container flex flex-col gap-2">' +
      '<ul data-fu-list role="list" class="flex flex-col gap-4 empty:hidden"></ul>' +
      (attach ? '<div data-fu-attach class="flex flex-col gap-4 @lg:flex-row @lg:items-center @lg:gap-6">' + attachLeft +
        '<p data-fu-nodocs class="hidden shrink-0 text-sm/5 text-gray-500 dark:text-gray-400">No document attached</p>' : "") +
      '<label data-fu-zone class="' + ZONE + (attach ? " shrink-0 @lg:w-78" : "") + '">' + dashOutline(ZONE_DASH, 10, 2, "8 8") + '<span class="' + ZONE_ICON + '">' + ICON_ADD_IMAGE + "</span>" +
      '<input type="file" id="' + esc(id) + '-input" name="' + esc(opts.name || id) + '"' +
      (accept.length ? ' accept="' + esc(accept.map(function (a) { return "." + a; }).join(",")) + '"' : "") +
      (opts.multiple ? " multiple" : "") +
      ' aria-label="' + esc(opts.label || "Upload a file") + '" aria-describedby="' + esc(id) + '-hint" class="sr-only">' +
      '<span class="flex min-w-0 flex-col gap-1 text-left">' +
      '<span class="' + ZONE_TEXT + '"><span class="' + ZONE_LINK + '">Upload a file</span> or drag and drop</span>' +
      '<span id="' + esc(id) + '-hint" class="' + ZONE_HINT + '">' + esc(opts.acceptLabel || "") + "</span>" +
      "</span>" +
      "</label>" +
      (attach ? "</div>" : "") +
      '<p data-fu-error id="' + esc(id) + '-error" class="hidden type-description text-red-600 dark:text-red-400"></p>' +
      '<span data-fu-live class="sr-only" aria-live="polite"></span>' +
      "</div>";

    var list = root.querySelector("[data-fu-list]");
    var zone = root.querySelector("[data-fu-zone]");
    var input = root.querySelector('input[type="file"]');
    var errorEl = root.querySelector("[data-fu-error]");
    var live = root.querySelector("[data-fu-live]");

    function announce(msg) {
      live.textContent = "";
      setTimeout(function () { live.textContent = msg; }, 30);
    }

    // opts.compact (Submit "Provide additional details" 29991:56308): the uploaded file as one bordered card —
    // 20 paperclip gray-400, title 14/20 medium + "PDF · 1.3 MB" 12/16 gray-500, Re-upload (Button/Link Secondary sm) on the
    // right; no Delete (Re-upload replaces the file). Empty / uploading / error = the usual zone and rows.
    function compactRowHtml(file, index) {
      var title = opts.title || file.name;
      var meta = [String(file.type || ext(file.name)).toUpperCase(), formatSize(file.size).toUpperCase()].filter(Boolean).map(esc).join(" · ");
      return (
        '<li class="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-3 dark:border-white/10 dark:bg-white/5">' + ICON_CLIP +
        '<span class="flex min-w-0 flex-1 flex-col"><span class="truncate text-sm/5 font-medium text-gray-900 dark:text-white" title="' + esc(title) + '">' + esc(title) + "</span>" +
        '<span class="truncate text-xs/4 text-gray-500 dark:text-gray-400" title="' + esc(file.name) + '">' + meta + "</span></span>" +
        (state.disabled ? "" : '<button type="button" data-fu-replace="' + index + '" class="' + window.SEButton("linkSecondary", "sm") + ' shrink-0">' + ICON_UPLOAD.replace("size-5", "size-4") +
          'Re-upload<span class="sr-only"> ' + esc(title) + "</span></button>") +
        "</li>"
      );
    }

    function rowHtml(file, index) {
      if (opts.compact) return compactRowHtml(file, index);
      // With opts.title the row reads "Title / file • size • date"; without it (the caller shows its own label) the file
      // name is the title, so nothing repeats.
      var title = opts.title || file.name;
      var meta = [opts.title ? file.name : "", formatSize(file.size), file.date ? "Uploaded Date " + file.date : ""].filter(Boolean).map(esc).join("  •  ");

      var actions = state.disabled
        ? ""
        : '<span class="' + (opts.multiple && !addAnother ? "flex" : "grid grid-cols-2") + ' shrink-0 gap-2.5 @lg:flex @lg:items-center">' +
          (addAnother && index === state.files.length - 1 && !state.uploading.length
            ? '<button type="button" data-fu-add class="' + window.SEButton("linkSecondary", "md") + '">' + ICON_UPLOAD.replace("size-5", "size-4.5") +
              'Upload another<span class="sr-only"> ' + esc(title) + "</span></button>"
            : "") +
          (opts.multiple ? "" : '<button type="button" data-fu-replace="' + index + '" class="' + window.SEButton("linkSecondary", "md") + '">' + ICON_UPLOAD.replace("size-5", "size-4.5") +
            '<span class="hidden @lg:inline">Upload another</span><span class="@lg:hidden">Re-upload</span><span class="sr-only"> for ' + esc(title) + "</span></button>") +
          '<button type="button" data-fu-remove="' + index + '" class="' + window.SEButton("linkRed", "md") + '">' + ICON_TRASH.replace("size-5", "size-4.5") +
          'Delete<span class="sr-only"> ' + esc(file.name) + "</span></button></span>";
      return (
        '<li class="' + ROW + '"><span class="flex min-w-0 flex-1 items-center gap-2.5">' + docIcon(state.disabled) +
        '<span class="flex min-w-0 flex-1 flex-col gap-0.75">' +
        '<span class="truncate text-base/6 font-medium text-gray-900 dark:text-white" title="' + esc(title) + '">' + esc(title) + "</span>" +
        '<span class="text-sm/5 break-words text-gray-500 dark:text-gray-400">' + meta + "</span>" +
        "</span></span>" + actions + "</li>"
      );
    }

    function uploadingHtml(up) {
      return (
        '<li class="flex items-center gap-2.5" aria-busy="true">' + docIcon(false) +
        '<span class="flex min-w-0 flex-1 flex-col gap-2">' +
        '<span class="flex items-center justify-between gap-3 text-sm/5 font-medium text-gray-900 dark:text-white">' +
        '<span>Preparing your file<span class="sr-only">: ' + esc(up.name) + "</span></span>" +
        '<span class="shrink-0 tabular-nums">' + up.pct + "%</span>" +
        "</span>" +
        '<span class="block h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-white/10" role="progressbar" aria-label="Uploading ' + esc(up.name) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + up.pct + '">' +
        '<span data-fu-bar class="block h-full rounded-full bg-blue-600 transition-[width] duration-150 ease-out motion-reduce:transition-none dark:bg-blue-500 ' + widthClass(up.pct) + '"></span>' +
        "</span>" +
        "</span></li>"
      );
    }

    // Tailwind v4 fraction width (w-37/100): class-only, no inline style.
    function widthClass(pct) {
      return pct <= 0 ? "w-0" : pct >= 100 ? "w-full" : "w-" + pct + "/100";
    }

    function render() {
      list.innerHTML =
        state.files.map(rowHtml).join("") +
        state.uploading.map(uploadingHtml).join("");
      var full = (!opts.multiple || addAnother) && (state.files.length > 0 || state.uploading.length > 0);
      // State on the mount for the caller's layout (CSS `has-[[data-fu-has-file]]`): a file is there or on its way
      // (from the pick until Delete) / an upload is running. E.g. the "Optional attachment" pill hides on data-fu-has-file.
      root.toggleAttribute("data-fu-has-file", state.files.length > 0 || state.uploading.length > 0);
      root.toggleAttribute("data-fu-busy", state.uploading.length > 0);
      // A file on its way is a file given (Andrian 2026-12-07): no red zone / "… is required." while one is uploading.
      var showError = !!state.error && !state.uploading.length;
      var attachRow = root.querySelector("[data-fu-attach]");
      if (attachRow) {
        // Attach row: hidden with a file (the Done row takes the full width); read-only + empty = "No document attached".
        attachRow.classList.toggle("hidden", full);
        var nodocs = root.querySelector("[data-fu-nodocs]");
        if (nodocs) nodocs.classList.toggle("hidden", !state.disabled);
        zone.classList.toggle("hidden", state.disabled);
        var desc = root.querySelector("[data-fu-attach-text]");
        if (desc) {
          desc.classList.toggle("text-red-600", showError);
          desc.classList.toggle("dark:text-red-400", showError);
          desc.classList.toggle("text-gray-500", !showError);
          desc.classList.toggle("dark:text-gray-400", !showError);
        }
      } else {
        zone.classList.toggle("hidden", full);
      }
      input.disabled = state.disabled;
      if (showError) {
        zone.setAttribute("data-invalid", "");
        input.setAttribute("aria-invalid", "true");
        input.setAttribute("aria-describedby", id + "-hint " + id + "-error");
        errorEl.textContent = state.error;
        errorEl.classList.remove("hidden");
      } else {
        zone.removeAttribute("data-invalid");
        input.removeAttribute("aria-invalid");
        input.setAttribute("aria-describedby", id + "-hint");
        errorEl.textContent = "";
        errorEl.classList.add("hidden");
      }
    }

    function changed() {
      if (typeof opts.onChange === "function") opts.onChange(getFiles());
    }

    function validate(file) {
      if (accept.length && accept.indexOf(ext(file.name)) === -1) {
        return "Invalid file format. Please upload a file in one of the supported formats (" +
          accept.map(function (a) { return "." + a; }).join(", ") + ").";
      }
      if (file.size > maxBytes) return "This file is too large. The maximum size is " + (opts.maxSizeMb || 8) + "MB.";
      return null;
    }

    function startUpload(file) {
      var up = { key: Math.random().toString(36).slice(2), name: file.name, size: file.size, type: ext(file.name).toUpperCase(), pct: 1 };
      state.uploading.push(up);
      function finish() {
        state.uploading = state.uploading.filter(function (u) { return u.key !== up.key; });
        state.files.push({ name: up.name, size: up.size, type: up.type, date: today() });
        state.error = null; // a file is there now: a "required" error set by the caller no longer applies
        render();
        announce(up.name + " uploaded");
        changed();
      }
      var t = null;
      var f = null;
      up.finish = function () { if (up.done) return; up.done = true; clearInterval(t); clearTimeout(f); finish(); };
      if (reducedMotion()) { up.pct = 100; up.finish(); return; }
      t = setInterval(function () {
        up.pct = Math.min(100, up.pct + 12 + Math.round(Math.random() * 14));
        // 100 % -> the Done row right after (the bar is never left on "Preparing your file 100%").
        if (up.pct >= 100) { clearInterval(t); f = setTimeout(up.finish, 150); }
        render();
      }, 120);
      timers.push(t);
    }

    function take(fileList) {
      if (state.disabled) return;
      var files = Array.prototype.slice.call(fileList || []);
      if (!files.length) return;
      if (!opts.multiple) files = files.slice(0, 1);
      var firstError = null;
      files.forEach(function (file) {
        var err = validate(file);
        if (err) { firstError = firstError || err; return; }
        if (!opts.multiple) state.files = [];
        startUpload(file);
      });
      state.error = firstError;
      render();
      if (firstError) announce(firstError);
    }

    var replaceIndex = null;
    input.addEventListener("change", function () {
      if (replaceIndex != null && input.files && input.files[0]) {
        var err = validate(input.files[0]);
        if (!err) state.files.splice(replaceIndex, 1);
      }
      replaceIndex = null;
      take(input.files);
      input.value = "";
    });

    // Drag and drop on the zone.
    var depth = 0;
    zone.addEventListener("dragenter", function (e) {
      if (state.disabled) return;
      e.preventDefault();
      depth += 1;
      zone.setAttribute("data-dragover", "");
    });
    zone.addEventListener("dragover", function (e) {
      if (state.disabled) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
    });
    zone.addEventListener("dragleave", function () {
      depth = Math.max(0, depth - 1);
      if (!depth) zone.removeAttribute("data-dragover");
    });
    zone.addEventListener("drop", function (e) {
      e.preventDefault();
      depth = 0;
      zone.removeAttribute("data-dragover");
      if (e.dataTransfer) take(e.dataTransfer.files);
    });

    list.addEventListener("click", function (e) {
      var rm = e.target.closest("[data-fu-remove]");
      var rp = e.target.closest("[data-fu-replace]");
      if (e.target.closest("[data-fu-add]")) { replaceIndex = null; input.click(); return; } // addAnother: the zone is hidden
      if (rm) {
        var idx = Number(rm.getAttribute("data-fu-remove"));
        var removed = state.files.splice(idx, 1)[0];
        state.error = null;
        render();
        input.focus();
        if (removed) announce(removed.name + " removed");
        changed();
      } else if (rp) {
        replaceIndex = Number(rp.getAttribute("data-fu-replace"));
        // Single mode hides the zone while a file is there; the picker still opens from the hidden input.
        input.click();
      }
    });

    function getFiles() {
      return state.files.map(function (f) { return { name: f.name, size: f.size, type: f.type, date: f.date || "" }; });
    }

    function setFiles(files) {
      state.files = (files || []).map(function (f) { return { name: f.name, size: f.size, type: f.type || ext(f.name).toUpperCase(), date: f.date || "" }; });
      state.error = null;
      render();
    }

    function setError(msg) {
      state.error = msg || null;
      render();
    }

    function setDisabled(on) {
      state.disabled = !!on;
      render();
    }

    function clear() {
      timers.forEach(clearInterval);
      state.uploading = [];
      setFiles([]);
    }

    function destroy() {
      // opts.finishOnDestroy (Merchant Services): a form re-rendered mid-upload keeps the file - the simulated upload is
      // completed (onChange) before the old markup goes, so the new mount shows the Done row instead of an empty zone.
      if (opts.finishOnDestroy) state.uploading.slice().forEach(function (u) { if (u.finish) u.finish(); });
      timers.forEach(clearInterval);
      root.innerHTML = "";
      root.removeAttribute("data-file-upload");
    }

    render();
    return { getFiles: getFiles, setFiles: setFiles, setError: setError, setDisabled: setDisabled, clear: clear, destroy: destroy, input: input };
  }

  return { mount: mount, formatSize: formatSize };
})();
