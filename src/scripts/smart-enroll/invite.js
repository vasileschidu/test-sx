/**
 * smart-enroll/invite.js
 * SMART Enroll "Invite people" (TCDM-5250, T10), rebuilt from Figma [REVIEW] User Management qiy6GvUHQMhdbC7hkXCCyb,
 * page "In SMART Enroll" 12:58150 (Andrian 2026-11-30, replaces D-14 "reuse the User Management Invite modal"):
 *   Invite tab   271:137982 … 271:138271  Invite via Email (email chips + Select Permission View Only / Edit),
 *                "add to the payment portal user list" checkbox → Grant Access to SMART Hub, Add a Message, Send →
 *                Invitation Sent.
 *                Picking a permission opens "<View Only|Edit> Permissions" (6 permission chips, toggle × / +, Cancel /
 *                Confirm); the pencil next to the picked option re-opens it to customise.
 *   Members tab  271:157125 … 271:166791  row = avatar + email, "Grant access to payment portal" checkbox (check →
 *                Grant Access, uncheck → Remove SMART Hub Access), permission menu View Only / Edit / Remove User
 *                (→ Edit Permissions modal / Remove User from list).
 * Dialogs: Tailwind Plus el-dialog (native <dialog>, so the small modals stack over Invite People), flat backdrop,
 * rounded-lg, standard close X (CLAUDE.md rules 6–8). Widths from Figma: 980 / 680 / 512.
 *
 * Triggers: the shell's `smart-enroll:invite` event, fired by every [data-se-invite] (top bar, card header, links).
 * Members: sessionStorage se_members_v1 [{ id, email, permission: "view"|"edit", perms: [ids], hub: bool }];
 * each member is also an avatar in the top bar / card header (SmartEnroll.addPerson / removePerson).
 * Needs: shell.js, onboarding-field.js (OBField), onboarding-modal.js (OBModal.closeButton), checkbox-component.js,
 * @tailwindplus/elements.
 */
(function () {
  "use strict";

  var KEY = "se_members_v1";
  var COLORS = ["bg-purple-500", "bg-pink-500", "bg-amber-500", "bg-emerald-500", "bg-indigo-500"];
  var PERMS = [
    { id: "data-source", label: "Data Source Integration" },
    { id: "bank", label: "Bank Integration" },
    { id: "business", label: "Onboarding Business" },
    { id: "ownership", label: "Onboarding Ownership" },
    { id: "financial", label: "Onboarding Financial" },
    { id: "configuration", label: "Configuration" },
  ];
  var LEVELS = { view: "View Only", edit: "Edit" };
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /* ---------- classes (components skill; SMART System sizes) ---------- */

  var FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  var PRIMARY_MD =
    "inline-flex cursor-pointer items-center justify-center rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white shadow-xs hover:bg-blue-500 " + FOCUS +
    " disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-blue-600 dark:bg-blue-500 dark:shadow-none dark:hover:bg-blue-400 dark:disabled:hover:bg-blue-500";
  var PRIMARY_LG = PRIMARY_MD.replace("px-3 py-2 text-sm", "px-4 py-2.5 text-base");
  var SECONDARY_MD =
    "inline-flex cursor-pointer items-center justify-center rounded-md bg-white px-3 py-2 text-sm font-semibold text-gray-900 shadow-xs inset-ring inset-ring-gray-300 hover:bg-gray-50 " + FOCUS +
    " dark:bg-white/10 dark:text-white dark:shadow-none dark:inset-ring-white/10 dark:hover:bg-white/20";
  var SECONDARY_LG = SECONDARY_MD.replace("px-3 py-2 text-sm", "px-4 py-2.5 text-base");
  var DANGER_LG =
    "inline-flex cursor-pointer items-center justify-center rounded-md bg-red-600 px-4 py-2.5 text-base font-semibold text-white shadow-xs hover:bg-red-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 dark:bg-red-500 dark:shadow-none dark:hover:bg-red-400 dark:focus-visible:outline-red-400";
  var TAB = "inline-flex cursor-pointer items-center gap-2 border-b-2 px-1 py-2.5 text-sm/5 font-medium whitespace-nowrap " + FOCUS;
  var TAB_ON = "border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400";
  var TAB_OFF = "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:text-gray-400 dark:hover:border-white/20 dark:hover:text-gray-200";
  var COUNT = "rounded-full px-2.5 py-0.5 text-xs/4 font-medium";
  var COUNT_ON = "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300";
  var COUNT_OFF = "bg-gray-100 text-gray-800 dark:bg-white/10 dark:text-gray-300";
  var MENU =
    "w-43.5 rounded-md bg-white py-1 shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(1)] transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-75 data-leave:ease-in motion-reduce:transition-none dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10";
  var MENU_ITEM =
    "flex w-full cursor-pointer items-center gap-2 px-4 py-3 text-left text-sm/5 font-normal text-gray-900 hover:bg-gray-100 focus:bg-gray-100 focus:outline-hidden " +
    "aria-checked:bg-gray-50 aria-checked:font-semibold dark:text-white dark:hover:bg-white/5 dark:focus:bg-white/5 dark:aria-checked:bg-white/5";
  var PERM_TRIGGER =
    "inline-flex shrink-0 cursor-pointer items-center gap-1.5 bg-white px-3 text-sm/5 font-semibold text-gray-900 hover:bg-gray-50 aria-expanded:bg-gray-50 " +
    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 dark:bg-transparent dark:text-white dark:hover:bg-white/5 dark:aria-expanded:bg-white/5 dark:focus-visible:outline-blue-400";

  var ICON = {
    userPlus: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-6 shrink-0 text-gray-400 dark:text-gray-500"><path d="M10 5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM1.615 16.428a1.224 1.224 0 0 1-.569-1.175 6.002 6.002 0 0 1 11.908 0c.058.467-.172.92-.57 1.174A9.953 9.953 0 0 1 7 18a9.953 9.953 0 0 1-5.385-1.572ZM16.25 5.75a.75.75 0 0 0-1.5 0v2h-2a.75.75 0 0 0 0 1.5h2v2a.75.75 0 0 0 1.5 0v-2h2a.75.75 0 0 0 0-1.5h-2v-2Z" /></svg>',
    person: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="size-full text-gray-300 dark:text-gray-500"><path d="M24 20.993V24H0v-2.996A14.977 14.977 0 0 1 12.004 15c4.904 0 9.26 2.354 11.996 5.993zM16.002 8.999a4 4 0 1 1-8 0 4 4 0 0 1 8 0z" /></svg>',
    xSmall: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-3.5"><path d="M5.28 4.22a.75.75 0 0 0-1.06 1.06L6.94 8l-2.72 2.72a.75.75 0 1 0 1.06 1.06L8 9.06l2.72 2.72a.75.75 0 1 0 1.06-1.06L9.06 8l2.72-2.72a.75.75 0 0 0-1.06-1.06L8 6.94 5.28 4.22Z" /></svg>',
    plusSmall: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-3.5"><path d="M8.75 3.75a.75.75 0 0 0-1.5 0v3.5h-3.5a.75.75 0 0 0 0 1.5h3.5v3.5a.75.75 0 0 0 1.5 0v-3.5h3.5a.75.75 0 0 0 0-1.5h-3.5v-3.5Z" /></svg>',
    chevron: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4 shrink-0 text-gray-500 transition-transform in-aria-expanded:rotate-180 motion-reduce:transition-none dark:text-gray-400"><path fill-rule="evenodd" d="M4.22 6.22a.75.75 0 0 1 1.06 0L8 8.94l2.72-2.72a.75.75 0 1 1 1.06 1.06l-3.25 3.25a.75.75 0 0 1-1.06 0L4.22 7.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>',
    check: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="ml-auto size-5 shrink-0 text-emerald-500 dark:text-emerald-400"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg>',
    pencil: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-blue-500 dark:text-blue-400"><path d="m2.695 14.762-1.262 3.155a.5.5 0 0 0 .65.65l3.155-1.262a4 4 0 0 0 1.343-.886L17.5 5.501a2.121 2.121 0 0 0-3-3L3.58 13.419a4 4 0 0 0-.885 1.343Z" /></svg>',
    info: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path fill-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" clip-rule="evenodd" /></svg>',
    checkCircle: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-12 text-green-500 dark:text-green-400"><path fill-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" clip-rule="evenodd" /></svg>',
    warning: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-10 text-red-500 dark:text-red-400"><path fill-rule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clip-rule="evenodd" /></svg>',
  };
  var HUB_LOGO = '<img src="../../assets/illustrations/smart-hub-tile.svg" alt="" width="28" height="28" class="size-7 shrink-0 rounded-md" />';

  /* ---------- state ---------- */

  var draft = { emails: [], permission: null, perms: [], hub: false, message: "" };
  var view = "invite"; // "invite" | "members"
  var permCtx = null; // { level, perms, onConfirm }
  var confirmCtx = null; // { onConfirm, onCancel }
  var ready = null;

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // Members per business for the ones the user created (Sign up, shell business.saved): a new business starts with
  // nobody invited (Andrian 2026-12-01). The demo businesses share the original list.
  function storeKey() {
    var b = window.SmartEnroll && window.SmartEnroll.getBusiness ? window.SmartEnroll.getBusiness() : null;
    return b && b.saved ? KEY + ":" + b.id : KEY;
  }

  function read() {
    var raw = null;
    try {
      raw = window.sessionStorage.getItem(storeKey());
    } catch (e) {
      raw = null;
    }
    if (raw === null) return seed();
    try {
      var list = JSON.parse(raw || "[]");
      return Array.isArray(list) ? list.filter(function (m) { return m && m.email && LEVELS[m.permission]; }) : [];
    } catch (e) {
      return [];
    }
  }

  /** First visit in this tab: the people already on the application (smart-enroll.json people, after the applicant)
   *  are members too, so the avatars and the Members list agree (Andrian 2026-11-30). Contributor = Edit. */
  function seed() {
    var people = window.SmartEnroll && window.SmartEnroll.getPeople ? window.SmartEnroll.getPeople() : [];
    if (!people.length) return []; // shell not ready yet: don't store an empty list
    var list = people.slice(1).filter(function (p) { return p.email; }).map(function (p) {
      return { id: p.id, email: p.email, permission: /view/i.test(p.role || "") ? "view" : "edit", perms: allPerms(), hub: false };
    });
    write(list);
    return list;
  }

  function write(list) {
    try {
      window.sessionStorage.setItem(storeKey(), JSON.stringify(list));
    } catch (e) {
      /* private mode: the list lives for this page */
    }
  }

  function allPerms() {
    return PERMS.map(function (p) { return p.id; });
  }

  function initials(email) {
    var local = String(email || "").split("@")[0].split(/[._-]+/).filter(Boolean);
    return ((local[0] || "?").charAt(0) + (local[1] || "").charAt(0)).toUpperCase();
  }

  function nameOf(email) {
    var local = String(email || "").split("@")[0].split(/[._-]+/).filter(Boolean);
    return local.map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(" ") || email;
  }

  function toPerson(m, i) {
    return {
      id: m.id,
      name: nameOf(m.email),
      email: m.email,
      role: LEVELS[m.permission] || "View Only",
      initials: initials(m.email),
      color: COLORS[i % COLORS.length],
      pending: true,
    };
  }

  /* ---------- dialog shells ---------- */

  var BACKDROP =
    '<el-dialog-backdrop class="fixed inset-0 bg-gray-900/75 transition-opacity data-closed:opacity-0 data-enter:duration-300 data-enter:ease-out data-leave:duration-200 data-leave:ease-in"></el-dialog-backdrop>';
  var PANEL =
    "relative flex w-full transform flex-col overflow-hidden rounded-lg bg-white text-left shadow-xl ring-1 ring-black/5 transition-all " +
    "data-closed:translate-y-4 data-closed:opacity-0 data-enter:duration-300 data-enter:ease-out data-leave:duration-200 data-leave:ease-in " +
    "data-closed:sm:translate-y-0 data-closed:sm:scale-95 motion-reduce:transition-none dark:bg-gray-900 dark:ring-white/10";

  function shell(id, labelledBy, width, inner) {
    return (
      '<el-dialog><dialog id="' + id + '" aria-labelledby="' + labelledBy + '" class="fixed inset-0 size-auto max-h-none max-w-none overflow-y-auto bg-transparent backdrop:bg-transparent">' +
      BACKDROP +
      '<div tabindex="0" class="flex min-h-full items-end justify-center p-4 focus:outline-none sm:items-center">' +
      '<el-dialog-panel class="' + PANEL + " " + width + '">' + inner + "</el-dialog-panel></div></dialog></el-dialog>"
    );
  }

  function closeX(id, extra) {
    return window.OBModal.closeButton('command="close" commandfor="' + id + '"', extra || "", false);
  }

  function dialogsHtml() {
    var main = shell(
      "sei-dialog",
      "sei-title",
      "sm:max-w-245",
      '<div class="box-content flex h-16 shrink-0 items-center gap-2.5 border-b border-gray-200 pr-4 pl-6 dark:border-white/10">' + ICON.userPlus +
        '<h2 id="sei-title" class="flex-1 text-lg/6 font-medium text-gray-900 dark:text-white">Invite People</h2>' + closeX("sei-dialog") + "</div>" +
        '<div role="tablist" aria-label="Invite People" class="flex gap-8 border-b border-gray-200 px-6 pt-4 dark:border-white/10">' +
        '<button type="button" role="tab" id="sei-tab-invite" data-sei-tab="invite" aria-controls="sei-pane"></button>' +
        '<button type="button" role="tab" id="sei-tab-members" data-sei-tab="members" aria-controls="sei-pane"></button></div>' +
        '<div id="sei-pane" role="tabpanel" class="flex min-h-80 flex-col"></div>'
    );
    var perms = shell(
      "sei-perms",
      "sei-perms-title",
      "sm:max-w-170",
      '<div class="flex items-start gap-4 border-b border-gray-200 px-5 py-4 dark:border-white/10"><div class="flex flex-1 flex-col gap-1">' +
        '<h3 id="sei-perms-title" class="text-lg/6 font-medium text-gray-900 dark:text-white"></h3>' +
        '<p id="sei-perms-text" class="text-sm/5 text-gray-500 dark:text-gray-400"></p></div>' + closeX("sei-perms") + "</div>" +
        '<div id="sei-perms-chips" class="flex flex-wrap gap-2 px-5 py-6" role="group" aria-label="Permissions"></div>' +
        '<div class="flex justify-end gap-3 border-t border-gray-200 px-5 py-4 dark:border-white/10">' +
        '<button type="button" command="close" commandfor="sei-perms" class="' + SECONDARY_MD + ' min-w-20">Cancel</button>' +
        '<button type="button" data-sei-perms-confirm class="' + PRIMARY_MD + '">Confirm</button></div>'
    );
    var grant = shell(
      "sei-grant",
      "sei-grant-title",
      "sm:max-w-170",
      '<div class="flex flex-col gap-4 px-5 pt-4 pb-6"><div class="flex justify-end">' + closeX("sei-grant") + "</div>" +
        '<h3 id="sei-grant-title" class="-mt-4 flex items-center gap-3 text-2xl/8 text-gray-900 dark:text-white">' + HUB_LOGO + '<span>Grant Access to <span class="font-bold">SMART</span> Hub</span></h3>' +
        '<p class="text-sm/5 text-gray-600 dark:text-gray-400">The payment portal - SMART Hub becomes accessible after your business receives approval from our compliance department. This ensures alignment with regulations and high operational standards.</p></div>' +
        '<div class="flex justify-end gap-3 border-t border-gray-200 px-5 py-4 dark:border-white/10">' +
        '<button type="button" data-sei-confirm-cancel class="' + SECONDARY_MD + '">Cancel</button>' +
        '<button type="button" data-sei-confirm-ok class="' + PRIMARY_MD + '">Confirm</button></div>'
    );
    var danger = shell(
      "sei-danger",
      "sei-danger-title",
      "sm:max-w-lg",
      '<div class="flex justify-end px-4 pt-4">' + closeX("sei-danger") + "</div>" +
        '<div class="flex flex-col items-center gap-2 px-6 pb-6 text-center">' + ICON.warning +
        '<h3 id="sei-danger-title" class="mt-2 text-lg/7 font-semibold text-gray-900 dark:text-white"></h3>' +
        '<p id="sei-danger-text" class="text-sm/5 text-gray-500 dark:text-gray-400"></p></div>' +
        '<div class="grid grid-cols-2 gap-4 border-t border-gray-200 p-5 dark:border-white/10">' +
        '<button type="button" data-sei-confirm-cancel class="' + SECONDARY_LG + '">Cancel</button>' +
        '<button type="button" data-sei-confirm-ok class="' + DANGER_LG + '">Remove</button></div>'
    );
    var sent = shell(
      "sei-sent",
      "sei-sent-title",
      "sm:max-w-lg",
      '<div class="flex justify-end px-4 pt-4">' + closeX("sei-sent") + "</div>" +
        '<div class="flex flex-col items-center gap-2 px-6 pb-6 text-center">' + ICON.checkCircle +
        '<h3 id="sei-sent-title" class="mt-2 text-lg/7 font-semibold text-gray-900 dark:text-white">Invitation Sent</h3>' +
        '<p id="sei-sent-text" class="text-sm/5 text-gray-500 dark:text-gray-400"></p>' +
        '<button type="button" command="close" commandfor="sei-sent" class="' + PRIMARY_LG + ' mt-4 w-full">Done</button></div>'
    );
    return main + perms + grant + danger + sent;
  }

  /* ---------- Invite tab ---------- */

  function chipsHtml() {
    return draft.emails.map(function (e, i) {
      return '<span class="inline-flex max-w-full items-center gap-1.5 rounded-full bg-gray-100 py-0.5 pr-1.5 pl-0.5 text-sm/5 text-gray-900 dark:bg-white/10 dark:text-white">' +
        '<span class="size-5 shrink-0 overflow-hidden rounded-full bg-gray-200 dark:bg-white/10">' + ICON.person + "</span>" +
        '<span class="truncate">' + esc(e) + "</span>" +
        '<button type="button" data-sei-chip-remove="' + i + '" class="cursor-pointer rounded-full p-0.5 text-gray-400 hover:bg-gray-200 hover:text-gray-600 ' + FOCUS + ' dark:hover:bg-white/10 dark:hover:text-gray-200"><span class="sr-only">Remove ' + esc(e) + "</span>" + ICON.xSmall + "</button></span>";
    }).join("");
  }

  function levelMenuHtml(id, current, member) {
    var memberAttr = member ? ' data-sei-member="' + esc(member) + '"' : "";
    var items = Object.keys(LEVELS).map(function (lvl) {
      var on = lvl === current;
      // Figma: the picked option shows a pencil + green check; clicking it (anywhere) opens its permissions to customise.
      return '<button type="button" role="menuitemradio" aria-checked="' + on + '" data-sei-level="' + lvl + '"' + memberAttr + ' class="' + MENU_ITEM + '">' +
        "<span>" + LEVELS[lvl] + "</span>" + (on ? ICON.pencil + '<span class="sr-only">, customise permissions</span>' + ICON.check : "") + "</button>";
    }).join("");
    if (member) {
      items += '<button type="button" role="menuitem" data-sei-remove="' + esc(member) + '" class="' + MENU_ITEM + ' text-red-600! dark:text-red-400!">Remove User</button>';
    }
    return '<el-menu id="' + id + '" anchor="bottom end" popover class="' + MENU + '">' + items + "</el-menu>";
  }

  function inviteHtml() {
    var lvl = draft.permission;
    return (
      '<div class="flex flex-col gap-4 p-6">' +
      '<h3 class="text-base/6 font-semibold text-gray-900 dark:text-white">Invite via Email</h3>' +
      '<div class="flex flex-col gap-2">' +
      '<div data-sei-field class="flex min-h-10 flex-col items-stretch rounded-md bg-white shadow-xs outline-1 -outline-offset-1 outline-gray-300 sm:flex-row not-aria-[invalid=true]:hover:not-has-[input:focus]:outline-gray-400 aria-[invalid=true]:hover:not-has-[input:focus]:outline-red-400 has-[input:focus]:outline-2 has-[input:focus]:-outline-offset-2 has-[input:focus]:outline-blue-600 aria-invalid:outline-red-300 aria-invalid:has-[input:focus]:outline-red-500 dark:bg-white/5 dark:outline-white/10 dark:not-aria-[invalid=true]:hover:not-has-[input:focus]:outline-white/20 dark:has-[input:focus]:outline-blue-400">' +
      '<div class="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 px-2 py-1.5">' + chipsHtml() +
      '<input id="sei-email" type="email" autocomplete="off" aria-label="Email addresses" aria-describedby="sei-email-error" placeholder="' + (draft.emails.length ? "" : "name@company.com") + '" class="min-w-24 flex-1 border-0 bg-transparent px-1 py-0.5 text-base/6 font-medium text-gray-900 placeholder:font-normal placeholder:text-gray-400 focus:ring-0 focus:outline-hidden sm:min-w-40 dark:text-white dark:placeholder:text-gray-500" /></div>' +
      '<el-dropdown class="flex border-t border-gray-300 sm:border-t-0 sm:border-l dark:border-white/10">' +
      '<button type="button" id="sei-level-btn" aria-describedby="sei-email-error" class="' + PERM_TRIGGER + ' h-10 w-full justify-between rounded-b-md sm:h-auto sm:w-auto sm:justify-start sm:rounded-r-md sm:rounded-bl-none">' + (lvl ? LEVELS[lvl] : "Select Permission") + ICON.chevron + "</button>" +
      levelMenuHtml("sei-level-menu", lvl) + "</el-dropdown></div>" +
      '<p id="sei-email-error" role="alert" class="hidden ' + window.OBField.ERROR_TEXT + '"></p></div>' +
      '<div class="flex items-center gap-3 rounded-md bg-gray-50 px-3 py-2.5 dark:bg-white/5">' +
      '<app-checkbox bare class="flex!" data-sei-hub="draft"' + (draft.hub ? " checked" : "") + ' aria-label="Add this user to the user list of the payment portal"></app-checkbox>' +
      '<span class="text-sm/5 text-gray-700 dark:text-gray-300">Check this box if you want this user to be added to the user list of the payment portal.</span>' +
      // Information circle + Tooltip, same as the shell's infoTip (Invite people in the top bar): gray-900 bubble with an
      // arrow, below the icon, on hover and keyboard focus.
      '<span class="group/info relative inline-flex shrink-0 items-center justify-center"><span tabindex="0" role="button" aria-describedby="sei-hub-tip" class="inline-flex cursor-help rounded-md p-0.5 text-gray-400 hover:text-gray-900 focus-visible:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:text-white dark:focus-visible:text-white dark:focus-visible:outline-blue-400"><span class="sr-only">About payment portal access</span>' + ICON.info + "</span>" +
      '<span id="sei-hub-tip" role="tooltip" class="pointer-events-none invisible absolute top-full right-0 z-30 mt-3 -mr-1 w-max max-w-64 rounded-lg bg-gray-900 p-3 text-left text-sm/5 font-normal text-gray-100 opacity-0 shadow-xs transition-opacity duration-150 group-hover/info:visible group-hover/info:opacity-100 group-has-focus-visible/info:visible group-has-focus-visible/info:opacity-100 before:absolute before:-top-1 before:right-1.5 before:size-3 before:rotate-45 before:rounded-[2px] before:bg-inherit sm:right-auto sm:left-1/2 sm:mr-0 sm:max-w-[343px] sm:-translate-x-1/2 sm:before:right-auto sm:before:left-1/2 sm:before:-translate-x-1/2 dark:bg-gray-950 dark:ring-1 dark:ring-white/10">After your business is approved by compliance you will have access to SMART Hub - the payment portal to make, receive and manage payments.</span></span></div>' +
      '<div class="flex flex-col gap-2"><div class="flex items-center justify-between gap-2"><label for="sei-message" class="' + window.OBField.LABEL + '">Add a Message</label>' +
      '<span class="' + window.OBField.HELPER + '">Optional</span></div>' +
      '<textarea id="sei-message" rows="4" placeholder="e.g. Hi, please help me with setting up the company profile for SMART Hub." class="' + window.OBField.TEXTAREA + ' resize-y">' + esc(draft.message) + "</textarea></div></div>" +
      '<div class="mt-auto flex justify-end border-t border-gray-200 px-6 py-4 dark:border-white/10"><button type="button" data-sei-send class="' + PRIMARY_LG + '">Send</button></div>'
    );
  }

  /* ---------- Members tab ---------- */

  /** The signed-in applicant: Sign up contact / business email, else the Sign in email, else the demo applicant. */
  function me() {
    var su = null, si = null;
    try { su = JSON.parse(window.sessionStorage.getItem("se_signup_v1")); } catch (e) { /* none */ }
    try { si = JSON.parse(window.sessionStorage.getItem("se_signin_v1")); } catch (e) { /* none */ }
    // A business created by Sign up knows its applicant (shell business.signupContact), also after Sign out / Sign in.
    var b = window.SmartEnroll && window.SmartEnroll.getBusiness ? window.SmartEnroll.getBusiness() : null;
    var c = (b && b.signupContact) || (su && su.contact) || {};
    var email = c.email || (su && su.business && su.business.email) || (si && si.email) || "jordan.ellis@brightline-supply.example";
    var name = [c.firstName, c.lastName].filter(Boolean).join(" ");
    var ini = name ? name.split(/\s+/).map(function (w) { return w.charAt(0); }).join("").slice(0, 2).toUpperCase() : initials(email);
    return { email: email, initials: ini };
  }

  var MEMBER_BTN =
    "inline-flex h-9 min-w-28 items-center justify-between gap-1.5 rounded-md whitespace-nowrap px-3 text-sm font-semibold outline-1 -outline-offset-1 ";

  function membersHtml() {
    var list = read();
    var self = me();
    // You first (Andrian 2026-11-30): initials avatar, email, your own permission shown as a disabled "Edit" — no portal
    // checkbox, no menu (you can't change or remove yourself).
    var mine =
      '<li class="flex flex-wrap items-center gap-3 py-2.5 sm:flex-nowrap">' +
      '<span aria-hidden="true" class="flex size-8 shrink-0 items-center justify-center rounded-full bg-teal-600 text-xs/4 font-medium text-white dark:bg-teal-500">' + esc(self.initials) + "</span>" +
      '<span class="min-w-0 flex-1 truncate text-sm/5 text-gray-900 dark:text-white" title="' + esc(self.email) + '">' + esc(self.email) + '<span class="sr-only"> (you)</span></span>' +
      '<button type="button" disabled class="' + MEMBER_BTN + 'cursor-not-allowed bg-gray-50 text-gray-400 outline-gray-200 dark:bg-white/5 dark:text-gray-500 dark:outline-white/10">' +
      '<span class="sr-only">Your permission: </span>Edit' + ICON.chevron.replace("text-gray-500", "text-gray-300").replace("dark:text-gray-400", "dark:text-gray-600") + "</button></li>";
    return '<ul role="list" class="divide-y divide-gray-200 px-6 py-2 dark:divide-white/10">' + mine + list.map(function (m, i) {
      // Initials in the member's avatar colour, same as the top bar (Andrian 2026-11-30).
      var person = toPerson(m, i);
      return '<li class="flex flex-wrap items-center gap-3 py-2.5 sm:flex-nowrap">' +
        '<span aria-hidden="true" class="flex size-8 shrink-0 items-center justify-center rounded-full text-xs/4 font-medium text-white ' + person.color + '">' + esc(person.initials) + "</span>" +
        '<span class="min-w-0 flex-1 truncate text-sm/5 text-gray-900 dark:text-white" title="' + esc(m.email) + '">' + esc(m.email) + "</span>" +
        '<span class="flex items-center gap-3 rounded-md bg-gray-50 px-3 py-2 dark:bg-white/5"><app-checkbox bare class="flex!" data-sei-hub="' + esc(m.id) + '"' + (m.hub ? " checked" : "") + ' aria-label="Grant ' + esc(m.email) + ' access to payment portal"></app-checkbox>' +
        '<span aria-hidden="true" class="text-sm/5 text-gray-700 dark:text-gray-300">Grant access to payment portal</span></span>' +
        '<el-dropdown class="shrink-0"><button type="button" class="' + MEMBER_BTN + 'cursor-pointer bg-white text-gray-900 outline-gray-300 hover:bg-gray-50 aria-expanded:outline-2 aria-expanded:-outline-offset-2 aria-expanded:outline-blue-600 ' + FOCUS + ' dark:bg-white/5 dark:text-white dark:outline-white/10 dark:hover:bg-white/10 dark:aria-expanded:outline-blue-500">' +
        '<span class="sr-only">Permission for ' + esc(m.email) + ": </span>" + LEVELS[m.permission] + ICON.chevron + "</button>" +
        levelMenuHtml("sei-member-menu-" + m.id, m.permission, m.id) + "</el-dropdown></li>";
    }).join("") + "</ul>";
  }

  /* ---------- render ---------- */

  function render(focusSel) {
    var count = read().length + 1; // + you
    var tabs = { invite: "Invite", members: "Members" };
    Object.keys(tabs).forEach(function (k) {
      var btn = document.getElementById("sei-tab-" + k);
      var on = view === k;
      btn.className = TAB + " " + (on ? TAB_ON : TAB_OFF);
      btn.setAttribute("aria-selected", String(on));
      btn.innerHTML = tabs[k] + (k === "members" ? '<span class="' + COUNT + " " + (on ? COUNT_ON : COUNT_OFF) + '">' + count + "</span>" : "");
    });
    var pane = document.getElementById("sei-pane");
    pane.setAttribute("aria-labelledby", "sei-tab-" + view);
    pane.innerHTML = view === "invite" ? inviteHtml() : membersHtml();
    if (focusSel) {
      var el = document.querySelector(focusSel);
      if (el) el.focus();
    }
  }

  function setError(msg) {
    var p = document.getElementById("sei-email-error");
    var field = document.querySelector("[data-sei-field]");
    if (!p) return;
    p.textContent = msg || "";
    p.classList.toggle("hidden", !msg);
    if (field) field.setAttribute("aria-invalid", msg ? "true" : "false");
  }

  /** Adds the typed address(es) as chips. Returns false when something typed is not an email. */
  function commitTyped() {
    var input = document.getElementById("sei-email");
    if (!input) return true;
    var parts = input.value.split(/[\s,;]+/).filter(Boolean);
    if (!parts.length) return true;
    var bad = parts.filter(function (p) { return !EMAIL_RE.test(p); });
    parts.filter(function (p) { return EMAIL_RE.test(p); }).forEach(function (p) {
      var low = p.toLowerCase();
      if (draft.emails.map(function (e) { return e.toLowerCase(); }).indexOf(low) === -1) draft.emails.push(p);
    });
    render("#sei-email");
    if (bad.length) {
      document.getElementById("sei-email").value = bad.join(" ");
      setError("Enter a valid email address.");
      return false;
    }
    setError("");
    return true;
  }

  /* ---------- small dialogs ---------- */

  function openPerms(level, perms, onConfirm) {
    permCtx = { level: level, perms: perms.slice(), onConfirm: onConfirm };
    document.getElementById("sei-perms-title").textContent = LEVELS[level] + " Permissions";
    document.getElementById("sei-perms-text").textContent = "Full list of " + LEVELS[level] + " permissions. You can customize the selection according to your needs:";
    renderPermChips();
    document.getElementById("sei-perms").showModal();
  }

  function renderPermChips() {
    document.getElementById("sei-perms-chips").innerHTML = PERMS.map(function (p) {
      var on = permCtx.perms.indexOf(p.id) !== -1;
      return '<button type="button" aria-pressed="' + on + '" data-sei-perm="' + p.id + '" class="inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-0.5 text-sm/5 font-medium ' + FOCUS + " " +
        (on ? "bg-blue-100 text-blue-800 hover:bg-blue-200 dark:bg-blue-500/20 dark:text-blue-200 dark:hover:bg-blue-500/30" : "bg-gray-100 text-gray-800 hover:bg-gray-200 dark:bg-white/10 dark:text-gray-200 dark:hover:bg-white/15") + '">' +
        '<span class="' + (on ? "text-blue-500 dark:text-blue-300" : "text-gray-500 dark:text-gray-400") + '">' + (on ? ICON.xSmall : ICON.plusSmall) + "</span>" + esc(p.label) + "</button>";
    }).join("");
    // TODO(confirm): Figma doesn't show Confirm with every permission removed; the prototype needs at least one.
    document.querySelector("[data-sei-perms-confirm]").disabled = !permCtx.perms.length;
  }

  function openConfirm(kind, opts) {
    confirmCtx = opts;
    if (kind === "danger") {
      document.getElementById("sei-danger-title").textContent = opts.title;
      document.getElementById("sei-danger-text").innerHTML = opts.html;
      document.getElementById("sei-danger").showModal();
    } else {
      document.getElementById("sei-grant").showModal();
    }
  }

  function settleConfirm(ok) {
    var ctx = confirmCtx;
    confirmCtx = null;
    ["sei-grant", "sei-danger"].forEach(function (id) {
      var d = document.getElementById(id);
      if (d.open) d.close();
    });
    if (!ctx) return;
    if (ok && ctx.onConfirm) ctx.onConfirm();
    if (!ok && ctx.onCancel) ctx.onCancel();
  }

  /* ---------- actions ---------- */

  /** Avatars follow the Members list: everyone on it is shown, anyone removed from it (also a seeded person such as
   *  Maya Chen) disappears, after a reload too. The applicant (first person) always stays. */
  function syncPeople() {
    var list = read();
    // You (the first person) = the same initials avatar as your row in Members, not the demo photo (Andrian 2026-11-30).
    var first = window.SmartEnroll.getPeople()[0];
    if (first && window.SmartEnroll.updatePerson) {
      var self = me();
      window.SmartEnroll.updatePerson(first.id, { photo: "", initials: self.initials, color: "bg-teal-600 dark:bg-teal-500", name: self.email + " (You)", role: "", email: self.email });
    }
    var ids = list.map(function (m) { return m.id; });
    if (window.SmartEnroll.removePerson) {
      window.SmartEnroll.getPeople().slice(1).forEach(function (p) {
        if (ids.indexOf(p.id) === -1) window.SmartEnroll.removePerson(p.id);
      });
    }
    list.forEach(function (m, i) {
      if (window.SmartEnroll.removePerson) window.SmartEnroll.removePerson(m.id);
      window.SmartEnroll.addPerson(toPerson(m, i));
    });
  }

  function updateMember(id, patch) {
    write(read().map(function (m) { return m.id === id ? Object.assign({}, m, patch) : m; }));
    syncPeople();
    render();
  }

  function removeMember(id) {
    write(read().filter(function (m) { return m.id !== id; }));
    if (window.SmartEnroll.removePerson) window.SmartEnroll.removePerson(id);
    render();
    // The row (and the menu item the confirm dialog returns focus to) is gone: once that dialog has left (200 ms),
    // put focus on the Members tab so Esc / Tab keep working inside Invite People.
    setTimeout(function () {
      var tab = document.getElementById("sei-tab-members");
      if (tab && document.getElementById("sei-dialog").open) tab.focus();
    }, 260);
  }

  function send() {
    if (!commitTyped()) return;
    // TODO(confirm): Figma shows no error state for Send without an email / permission.
    var msg = !draft.emails.length ? "Add at least one email address." : !draft.permission ? "Select a permission." : "";
    if (msg) {
      setError(msg);
      var target = document.getElementById(!draft.emails.length ? "sei-email" : "sei-level-btn");
      if (target) target.focus();
      return;
    }
    var list = read();
    var known = list.map(function (m) { return m.email.toLowerCase(); });
    var stamp = Date.now().toString(36);
    draft.emails.forEach(function (email, i) {
      if (known.indexOf(email.toLowerCase()) !== -1) return;
      list.push({ id: "inv_" + stamp + "_" + i, email: email, permission: draft.permission, perms: draft.perms.slice(), hub: draft.hub });
    });
    write(list);
    syncPeople();
    var sentTo = draft.emails.slice();
    draft = { emails: [], permission: null, perms: [], hub: false, message: "" };
    document.getElementById("sei-dialog").close();
    document.getElementById("sei-sent-text").innerHTML =
      (sentTo.length > 1 ? "Invitations to " : "Invitation to ") +
      sentTo.map(function (e) { return '<span class="font-medium text-gray-900 dark:text-white">[' + esc(e) + "]</span>"; }).join(", ") +
      (sentTo.length > 1 ? " were" : " was") + " successfully sent. " +
      (sentTo.length > 1 ? "They were" : "The user was") + " added to your business user list.";
    document.getElementById("sei-sent").showModal();
  }

  function pickLevel(level, memberId, customise) {
    var member = memberId ? read().filter(function (m) { return m.id === memberId; })[0] : null;
    // Figma: picking an option opens its permission list; the pencil on the picked option re-opens it to customise.
    if ((member ? member.permission : draft.permission) === level) customise = true;
    var current = customise ? (member ? member.perms : draft.perms) : allPerms();
    openPerms(level, current && current.length ? current : allPerms(), function (perms) {
      if (member) updateMember(member.id, { permission: level, perms: perms });
      else {
        draft.permission = level;
        draft.perms = perms;
        setError("");
        render("#sei-level-btn");
      }
    });
  }

  /* ---------- events ---------- */

  function hideMenu(el) {
    var menu = el && el.closest("el-menu");
    if (menu && menu.hidePopover) {
      try { menu.hidePopover(); } catch (e) { /* already closed */ }
    }
  }

  function bind() {
    document.addEventListener("click", function (e) {
      var t = e.target;
      if (!t.closest || !t.closest("#sei-dialog, #sei-perms, #sei-grant, #sei-danger, #sei-sent")) return;
      var el;
      if ((el = t.closest("[data-sei-tab]"))) {
        if (view === "invite") commitTyped();
        view = el.getAttribute("data-sei-tab");
        render("#sei-tab-" + view);
        return;
      }
      if ((el = t.closest("[data-sei-chip-remove]"))) {
        draft.emails.splice(Number(el.getAttribute("data-sei-chip-remove")), 1);
        render("#sei-email");
        return;
      }
      if ((el = t.closest("[data-sei-level]"))) {
        hideMenu(el);
        pickLevel(el.getAttribute("data-sei-level"), el.getAttribute("data-sei-member"), false);
        return;
      }
      if ((el = t.closest("[data-sei-remove]"))) {
        hideMenu(el);
        var id = el.getAttribute("data-sei-remove");
        var m = read().filter(function (x) { return x.id === id; })[0];
        openConfirm("danger", {
          title: "Remove User from list",
          html: 'Are you sure you want to Remove User<br><span class="font-medium text-gray-900 dark:text-white">[' + esc(m ? nameOf(m.email) : "") + "]</span>?",
          onConfirm: function () { removeMember(id); },
        });
        return;
      }
      if ((el = t.closest("[data-sei-perm]"))) {
        var pid = el.getAttribute("data-sei-perm");
        var at = permCtx.perms.indexOf(pid);
        if (at === -1) permCtx.perms.push(pid);
        else permCtx.perms.splice(at, 1);
        renderPermChips();
        var again = document.querySelector('[data-sei-perm="' + pid + '"]');
        if (again) again.focus();
        return;
      }
      if (t.closest("[data-sei-perms-confirm]")) {
        var ctx = permCtx;
        var picked = allPerms().filter(function (p) { return ctx.perms.indexOf(p) !== -1; });
        document.getElementById("sei-perms").close();
        permCtx = null;
        ctx.onConfirm(picked);
        return;
      }
      if (t.closest("[data-sei-confirm-ok]")) { settleConfirm(true); return; }
      if (t.closest("[data-sei-confirm-cancel]")) { settleConfirm(false); return; }
      if (t.closest("[data-sei-send]")) { send(); return; }
    });

    document.addEventListener("change", function (e) {
      var box = e.target.closest && e.target.closest("[data-sei-hub]");
      if (!box) return;
      var who = box.getAttribute("data-sei-hub");
      var checked = !!box.checked;
      // The box only changes after Confirm in the dialog that follows (Figma Grant Access / Remove SMART Hub Access).
      box.checked = !checked;
      var apply = function (value) {
        if (who === "draft") { draft.hub = value; render(); }
        else updateMember(who, { hub: value });
      };
      if (checked) openConfirm("grant", { onConfirm: function () { apply(true); } });
      else if (who === "draft") apply(false);
      else {
        openConfirm("danger", {
          title: "Remove SMART Hub Access",
          html: "By un-checking this box you're removing access to SMART Hub for this user. SMART Hub will be available only after your business is approved by our compliance department.",
          onConfirm: function () { apply(false); },
        });
      }
    });

    document.addEventListener("keydown", function (e) {
      if (!e.target || e.target.id !== "sei-email") return;
      if (e.key === "Enter" || e.key === "," || e.key === ";" || (e.key === " " && e.target.value.trim())) {
        e.preventDefault();
        commitTyped();
      } else if (e.key === "Backspace" && !e.target.value && draft.emails.length) {
        draft.emails.pop();
        render("#sei-email");
      }
    });
    document.addEventListener("focusout", function (e) {
      if (!e.target || e.target.id !== "sei-email" || !e.target.value.trim()) return;
      // Leaving the field turns what was typed into a chip.
      setTimeout(function () {
        var input = document.getElementById("sei-email");
        if (input && input.value.trim() && document.activeElement !== input) commitTyped();
      }, 0);
    });
    document.addEventListener("input", function (e) {
      if (e.target && e.target.id === "sei-message") draft.message = e.target.value;
    });
    // Closing a confirm dialog with Esc / X counts as Cancel.
    ["sei-grant", "sei-danger"].forEach(function (id) {
      document.getElementById(id).addEventListener("close", function () {
        if (confirmCtx) settleConfirm(false);
      });
    });
  }

  function ensure() {
    if (ready) return ready;
    var host = document.createElement("div");
    host.innerHTML = dialogsHtml();
    while (host.firstChild) document.body.appendChild(host.firstChild);
    bind();
    // A just-inserted <el-dialog> initialises a tick later (components skill): open on the next frame.
    ready = new Promise(function (resolve) {
      requestAnimationFrame(function () { setTimeout(resolve, 0); });
    });
    return ready;
  }

  function open(source) {
    view = source === "members" ? "members" : "invite";
    ensure().then(function () {
      render();
      var dialog = document.getElementById("sei-dialog");
      dialog.showModal();
      // No field looks active on open (Andrian 2026-11-30): focus the dialog frame (tabindex 0, no outline), not the email.
      var frame = dialog.querySelector("div[tabindex]");
      if (frame) frame.focus({ preventScroll: true });
    });
  }

  function init() {
    window.SmartEnroll.on("invite", function (detail, event) {
      event.preventDefault();
      open(detail.source);
    });
    // People invited earlier in this tab come back after a reload.
    window.SmartEnroll.ready.then(syncPeople);
    window.SmartEnroll.on("business-change", function () { syncPeople(); });
  }

  window.SmartEnrollInvite = { open: open };

  if (window.SmartEnroll) init();
  else document.addEventListener("DOMContentLoaded", init);
})();
