/**
 * smart-enroll/submission.js
 * SMART Enroll — Submission (TCDM-5251, T11): blockers, the 4-step Submit modal and the authorized signer (D-1, D-2, D-13).
 * Spec: wiki/products/smart-enroll/flows/submission.md. Figma [R1] SMART Enroll jLooCmHwqJcYV5p5d8BHnO:
 *   blocker 28676:95729 · Step 1 28676:94186 · Step 2 28676:94333 / 28676:95586 (connections incomplete) / 28676:132706 ·
 *   Step 3 29621:11095 (Authorized Signatory Attestation · Provide additional details 29991:56308 · signer 29621:29488) · Step 4 28676:94930 ·
 *   signer 29624:11989 (email 29624:12852, review 29624:11990 … acknowledgement 29624:12732).
 *
 * Two pages load this file:
 *   application.html  listens to the shell's cancelable `submit` (Next Step on the last tab) and calls preventDefault():
 *                     required fields missing → "Important Information Missing!" (Figma illustration, I understand → first incomplete tab);
 *                     else the Submit modal: 1 "Hey, there is more!" (add-ons left + Connectors and Configuration cards; skipped only read-only)
 *                     → 2 "One Final Step" (connections warning only, D-13; every tab accordion (Business Information, Ownership, add-on
 *                       tabs, Configuration) holds the tab's page header (SmartEnroll.tabHeader) + own form (SmartEnroll.tabBody);
 *                       no Connectors row)
 *                     → 3 "Authorized Signatory Attestation" (Are you authorized to sign? Yes → Provide additional details (stacked
 *                       over Submit; Personal Details per 29991:56044: Full Name, Date of Birth, Nationality (US for a new answer),
 *                       ID, ID Number, ID Issuing Country (= Ownership's fields), Upload Government ID; then Address, Contact) → Accept the terms (T&C + Privacy) → Next; No → Send to an authorized signatory (stacked) →
 *                       Request sent) → 4 "Your information has been received!" →
 *                     SmartEnroll.setStatus('pending-approval').
 *                     While a signer request is open: amber "Waiting for signature" box under the status box (Resend, demo email
 *                     link) and Next Step on the last tab is aria-disabled with the reason as tooltip.
 *   sign.html         the signer's secure link (?token=…, ?view=email for the demo email). Review → Confirm → name → Confirm
 *                     Acceptance → Acknowledgement Complete. The applicant's tab follows through the `storage` event and sets
 *                     Pending Approval (also on the next load: the shell keeps the status in sessionStorage).
 *
 * Storage:
 *   localStorage   se_sign_v1         { requests: { <token>: { token, businessId, businessName, signer: { firstName, lastName, email },
 *                                       note, requestedBy: { name, role, email }, sentAt, summary: [{ title, rows: [[label, value]] }],
 *                                       status: 'pending' | 'signed' | 'void', signedBy, confirmedAt, applied } } }
 *                                     localStorage (not sessionStorage) so the signer's tab and the applicant's tab share it.
 *   sessionStorage se_submission_v1   { <businessId>: { choice: 'yes' | 'no', details (… idType, idNumber, idCountry; an older govIdNumber is read as idNumber), dda (unused since 29621:11095), reviewed: {terms, privacy},
 *                                       agreed: {terms, privacy}, submittedAt } }
 *
 * API: window.SmartEnrollSubmission = { open(), missingTabs(), request(), reset() } (application page only).
 * Needs (application): shell.js, onboarding-modal.js (OBModal), onboarding-field.js (OBField), file-upload.js, connectors.js,
 * shared.js (data-tooltip, toast), @tailwindplus/elements (selects), checkbox.css. (sign.html): onboarding-field.js, shared.js.
 */
(function () {
  "use strict";

  var SIGN_KEY = "se_sign_v1";
  var SUB_KEY = "se_submission_v1";
  var CONNECTORS_DATA = "../../data/smart-enroll-connectors.json";
  var TERMS = [
    { id: "terms", label: "Terms and Conditions", href: "https://smart-enroll.com/terms-of-use/EN" },
    { id: "privacy", label: "Privacy Policy", href: "https://smart-enroll.com/privacy-policy/EN" },
  ];

  /* ---------- classes (components skill; SMART System button sizes, as in connectors.js / merchant-services.js) ---------- */

  var FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400";
  // Buttons = SMART System library via SEButton (buttons.js, DS-087).
  var B = window.SEButton;
  var BTN = {
    secondaryXs: B("secondary", "xs"),
    primaryLg: B("primary", "lg"), primaryXl: B("primary", "xl"),
    secondaryMd: B("secondary", "md"), secondaryLg: B("secondary", "lg"), secondaryXl: B("secondary", "xl"),
    dangerMd: B("danger", "md"),
  };
  var LINK = "inline-flex cursor-pointer items-center gap-1.5 rounded-sm type-link text-blue-600 hover:text-blue-700 transition-colors " + FOCUS + " dark:text-blue-400 dark:hover:text-blue-300";
  var LINK_INLINE = "rounded-sm font-medium text-blue-600 hover:text-blue-700" + FOCUS + " dark:text-blue-400 dark:hover:text-blue-300";
  // Previous / next text button (shell.js BTN_NAV) — "Go back to onboarding".
  var BTN_NAV = B("linkSecondary", "sm");
  // Tailwind Plus small badge (connectors.js), + gray.
  var BADGE = "inline-flex shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-xs/4 font-medium inset-ring ";
  var BADGE_TONE = {
    gray: "bg-gray-50 text-gray-600 inset-ring-gray-500/10 dark:bg-gray-400/10 dark:text-gray-400 dark:inset-ring-gray-400/20",
    blue: "bg-blue-50 text-blue-700 inset-ring-blue-700/10 dark:bg-blue-400/10 dark:text-blue-400 dark:inset-ring-blue-400/30",
    green: "bg-green-50 text-green-700 inset-ring-green-600/20 dark:bg-green-400/10 dark:text-green-400 dark:inset-ring-green-500/20",
    red: "bg-red-50 text-red-700 inset-ring-red-600/10 dark:bg-red-400/10 dark:text-red-400 dark:inset-ring-red-400/20",
    yellow: "bg-yellow-100 text-yellow-800 inset-ring-yellow-200 dark:bg-yellow-400/10 dark:text-yellow-500 dark:inset-ring-yellow-400/20",
    amber: "bg-yellow-50 text-yellow-800 inset-ring-yellow-600/20 dark:bg-yellow-400/10 dark:text-yellow-500 dark:inset-ring-yellow-400/20",
  };
  // Status card badge "Completed" (sx-sign-agreement.js BADGE_DONE).
  var BADGE_DONE =
    "inline-flex w-fit items-center gap-1 rounded px-2 py-0.5 text-xs/4 font-medium border border-emerald-200 bg-emerald-100 text-emerald-800 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-400";
  // Radio (sx-onboarding-acp.js RADIO) and radio card label row (merchant-services.js).
  var RADIO =
    "relative size-4 shrink-0 cursor-pointer appearance-none rounded-full border border-gray-300 dark:border-white/10 bg-white dark:bg-white/5 before:absolute before:inset-1 before:rounded-full before:bg-white not-checked:before:hidden checked:border-blue-600 dark:checked:border-blue-500 checked:bg-blue-600 dark:checked:bg-blue-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 dark:focus-visible:outline-blue-400 disabled:cursor-not-allowed disabled:border-gray-300 dark:disabled:border-white/10 disabled:bg-gray-100 dark:disabled:bg-white/10 disabled:before:bg-gray-400 dark:disabled:before:bg-white/30";
  var RADIO_ROW =
    "flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-4 py-3 text-gray-900 hover:bg-gray-50 dark:text-white dark:hover:bg-white/5";
  // Select trigger at Text Field height (merchant-services.js SELECT_TRIGGER) + options.
  var SELECT_TRIGGER =
    "group/select grid h-10 w-full cursor-default grid-cols-[minmax(0,1fr)] items-center rounded-md bg-white py-0 pr-3 pl-3 text-left text-base/6 text-gray-900 shadow-xs " +
    "outline-1 -outline-offset-1 outline-gray-300 hover:outline-gray-400 " +
    "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 " +
    "aria-expanded:outline-2 aria-expanded:-outline-offset-2 aria-expanded:outline-blue-600 " +
    "aria-invalid:outline-red-300 aria-invalid:focus-visible:outline-red-600 " +
    "dark:bg-white/5 dark:text-white dark:outline-white/10 dark:hover:outline-white/20 " +
    "dark:focus-visible:outline-blue-500 dark:aria-expanded:outline-blue-500 " +
    "dark:aria-invalid:outline-red-400/50 dark:aria-invalid:focus-visible:outline-red-500";
  var OPTIONS =
    "max-h-60 w-(--button-width) overflow-auto rounded-md bg-white py-1 divide-y divide-gray-100 dark:divide-white/5 text-base shadow-lg outline-1 outline-black/5 [--anchor-gap:--spacing(1)] " +
    "transition transition-discrete data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-100 data-leave:ease-in motion-reduce:transition-none " +
    "sm:text-sm dark:bg-gray-800 dark:shadow-none dark:-outline-offset-1 dark:outline-white/10";
  var OPTION =
    "group/option relative block cursor-default py-3 pr-11 pl-4 text-sm/5 font-medium text-gray-900 select-none focus:bg-gray-50 focus:outline-hidden aria-selected:bg-gray-100 dark:text-white dark:focus:bg-white/5 dark:aria-selected:bg-white/10";
  var CARD = "rounded-lg border border-gray-200 dark:border-white/10";
  // Figma draws the sub-section rule 1292 of 1608 (fixed instance width); full width here so it lines up with the review
// rows under it at every window width (Andrian 2026-12-04).
  var RULE = '<div aria-hidden="true" class="h-px w-full bg-gray-200 dark:bg-white/10"></div>';
  // Product row (shell.js ROW).
  var ROW = "flex items-center gap-2 rounded-md border border-gray-200 bg-white p-2.5 dark:border-white/10 dark:bg-gray-900";

  /* ---------- icons ---------- */

  var ICON = {
    // Figma "Icon24/Duotone/Flag" (Submit modal header 28676:94189), exported paths, gray-500 duotone (0.3 flag).
    flag: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="hidden size-6 shrink-0 text-gray-500 sm:block dark:text-gray-400"><path fill-rule="evenodd" clip-rule="evenodd" d="M3.5 3H5V19.5C5 20.3284 4.32843 21 3.5 21C2.67157 21 2 20.3284 2 19.5V4.5C2 3.67157 2.67157 3 3.5 3Z" /><path opacity="0.3" fill-rule="evenodd" clip-rule="evenodd" d="M6.99988 2.99995L19.7546 2.99999C20.3069 2.99999 20.7546 3.44771 20.7546 4C20.7546 4.24704 20.6632 4.48533 20.4979 4.66896L17.5 8L20.4979 11.331C20.8674 11.7415 20.8341 12.3738 20.4236 12.7433C20.24 12.9086 20.0017 13 19.7546 13H6.99988V2.99995Z" /></svg>',
    // Heroicons v2 outline check-circle at 20 (Request sent 29621:29689).
    checkCircleOutline: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" class="size-5 shrink-0 text-emerald-500 dark:text-emerald-400"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" /></svg>',
    checkCircle: function (cls) { return '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" clip-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" /></svg>'; },
    xCircle: function (cls) { return '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" clip-rule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM8.28 7.22a.75.75 0 0 0-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 1 0 1.06 1.06L10 11.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L11.06 10l1.72-1.72a.75.75 0 0 0-1.06-1.06L10 8.94 8.28 7.22Z" /></svg>'; },
    // Heroicons v2 solid exclamation-triangle (Figma Icon20/Solid/Exclamation, blocker 28676:95737).
    triangleSolid: function (cls) { return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" d="M9.401 3.003c1.155-2 4.043-2 5.197 0l7.355 12.748c1.154 2-.29 4.5-2.599 4.5H4.645c-2.309 0-3.752-2.5-2.598-4.5L9.4 3.003ZM12 8.25a.75.75 0 0 1 .75.75v3.75a.75.75 0 0 1-1.5 0V9a.75.75 0 0 1 .75-.75Zm.008 8.25a.75.75 0 1 0 0-1.5H12a.75.75 0 0 0 0 1.5h.008Z" clip-rule="evenodd" /></svg>'; },
    // Heroicons v2 mini exclamation-circle (the tab Error status in shell.js).
    exclamationCircle: function (cls) { return '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-5a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0v-4.5A.75.75 0 0 1 10 5Zm0 10a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clip-rule="evenodd" /></svg>'; },
    warnMini: function (cls) { return '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" clip-rule="evenodd" /></svg>'; },
    dashed: function (cls) { return '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-dasharray="2.6 2.6" aria-hidden="true" class="' + cls + '"><circle cx="10" cy="10" r="7.25" /></svg>'; },
    chevronLeft: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M11.78 5.22a.75.75 0 0 1 0 1.06L8.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06l-4.25-4.25a.75.75 0 0 1 0-1.06l4.25-4.25a.75.75 0 0 1 1.06 0Z" clip-rule="evenodd" /></svg>',
    chevronRight: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>',
    chevronDown: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 transition-transform group-aria-expanded/acc:rotate-180 motion-reduce:transition-none"><path fill-rule="evenodd" d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" /></svg>',
    plus: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" /></svg>',
    plusSm: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" /></svg>',
    minus: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M4 10a.75.75 0 0 1 .75-.75h10.5a.75.75 0 0 1 0 1.5H4.75A.75.75 0 0 1 4 10Z" clip-rule="evenodd" /></svg>',
    pencil: '<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" class="size-4"><path d="M13.488 2.513a1.75 1.75 0 0 0-2.475 0L6.75 6.774a2.75 2.75 0 0 0-.596.892l-.848 2.047a.75.75 0 0 0 .98.98l2.047-.848a2.75 2.75 0 0 0 .892-.596l4.261-4.262a1.75 1.75 0 0 0 0-2.474Z" /><path d="M4.75 3.5c-.69 0-1.25.56-1.25 1.25v6.5c0 .69.56 1.25 1.25 1.25h6.5c.69 0 1.25-.56 1.25-1.25V9A.75.75 0 0 1 14 9v2.25A2.75 2.75 0 0 1 11.25 14h-6.5A2.75 2.75 0 0 1 2 11.25v-6.5A2.75 2.75 0 0 1 4.75 2H7a.75.75 0 0 1 0 1.5H4.75Z" /></svg>',
    info: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="mt-0.5 size-4 shrink-0 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" clip-rule="evenodd" /></svg>',
    infoTip: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4.5"><path fill-rule="evenodd" clip-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-7-4a1 1 0 1 1-2 0 1 1 0 0 1 2 0ZM9 9a.75.75 0 0 0 0 1.5h.253a.25.25 0 0 1 .244.304l-.459 2.066A1.75 1.75 0 0 0 10.747 15H11a.75.75 0 0 0 0-1.5h-.253a.25.25 0 0 1-.244-.304l.459-2.066A1.75 1.75 0 0 0 9.253 9H9Z" /></svg>',
    phone: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="pointer-events-none absolute top-1/2 right-3 size-5 -translate-y-1/2 text-gray-400 peer-aria-[invalid=true]:hidden dark:text-gray-500"><path d="M2 3a1 1 0 0 1 1-1h2.153a1 1 0 0 1 .986.836l.74 4.435a1 1 0 0 1-.54 1.06l-1.548.773a11.04 11.04 0 0 0 6.105 6.105l.774-1.548a1 1 0 0 1 1.059-.54l4.435.74a1 1 0 0 1 .836.986V17a1 1 0 0 1-1 1h-2C7.82 18 2 12.18 2 5V3Z" /></svg>',
    externalLink: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-4"><path fill-rule="evenodd" d="M4.25 5.5a.75.75 0 0 0-.75.75v8.5c0 .414.336.75.75.75h8.5a.75.75 0 0 0 .75-.75v-4a.75.75 0 0 1 1.5 0v4A2.25 2.25 0 0 1 12.75 17h-8.5A2.25 2.25 0 0 1 2 14.75v-8.5A2.25 2.25 0 0 1 4.25 4h5a.75.75 0 0 1 0 1.5h-5Z" clip-rule="evenodd" /><path fill-rule="evenodd" d="M6.194 12.753a.75.75 0 0 0 1.06.053L16.5 4.44v2.81a.75.75 0 0 0 1.5 0v-4.5a.75.75 0 0 0-.75-.75h-4.5a.75.75 0 0 0 0 1.5h2.553l-9.056 8.194a.75.75 0 0 0-.053 1.06Z" clip-rule="evenodd" /></svg>',
    spinner: '<svg class="size-4 animate-spin motion-reduce:animate-none" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 0 1 8-8v4a4 4 0 0 0-4 4H4Z"></path></svg>',
    // Connectors glyphs (connectors.js ICON.document / bank, 24 outline).
    software: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" class="size-5 shrink-0 text-blue-600 dark:text-blue-400"><path stroke-linecap="round" stroke-linejoin="round" d="M9 17.25v1.007a3 3 0 0 1-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0 1 15 18.257V17.25m6-12V15a2.25 2.25 0 0 1-2.25 2.25H5.25A2.25 2.25 0 0 1 3 15V5.25m18 0A2.25 2.25 0 0 0 18.75 3H5.25A2.25 2.25 0 0 0 3 5.25m18 0V12a2.25 2.25 0 0 1-2.25 2.25H5.25A2.25 2.25 0 0 1 3 12V5.25" /></svg>',
    bank: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true" class="size-5 shrink-0 text-blue-600 dark:text-blue-400"><path stroke-linecap="round" stroke-linejoin="round" d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.36 48.36 0 0 0 12 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75Z" /></svg>',
    // SE/Menu/Add-ons "Icon": 32 circle, 2px dashed gray-300, 20 solid plus gray-400 (hover blue).
    plusDashed: '<span aria-hidden="true" class="inline-flex size-8 shrink-0 items-center justify-center rounded-full border-2 border-dashed border-gray-300 text-gray-400 group-hover/add:border-blue-400 group-hover/add:text-blue-600 dark:border-white/20 dark:text-gray-500 dark:group-hover/add:border-blue-400 dark:group-hover/add:text-blue-400"><svg viewBox="0 0 20 20" fill="currentColor" class="size-5"><path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" /></svg></span>',
    // Icon20/Solid/Question mark circle (gray-400) and User add (blue-500), Other States 28676:95078 / 95084.
    question: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-gray-400 dark:text-gray-500"><path fill-rule="evenodd" clip-rule="evenodd" d="M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm-8-3c-.369 0-.692.199-.867.501a1 1 0 1 1-1.731-1.002A3 3 0 0 1 13 8a3 3 0 0 1-2 2.829V11a1 1 0 1 1-2 0v-1a1 1 0 0 1 1-1 1 1 0 1 0 0-2Zm0 8a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z" /></svg>',
    userAdd: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 shrink-0 text-blue-500 dark:text-blue-400"><path d="M8 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8 11a6 6 0 0 1 6 6H2a6 6 0 0 1 6-6ZM16 7a1 1 0 1 0-2 0v1h-1a1 1 0 1 0 0 2h1v1a1 1 0 1 0 2 0v-1h1a1 1 0 1 0 0-2h-1V7Z" /></svg>',
    selector: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="col-start-1 row-start-1 size-5 self-center justify-self-end text-gray-400 group-hover/select:text-gray-500 dark:text-gray-500 dark:group-hover/select:text-gray-300"><path d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z" clip-rule="evenodd" fill-rule="evenodd" /></svg>',
    // Figma Submit (28676:94188 / 94337) exports, colour from the class (duotone = 0.3 layer).
    check14: function (cls) { return '<svg viewBox="0 0 14 14" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" clip-rule="evenodd" d="M7 12.6C10.0928 12.6 12.6 10.0928 12.6 7C12.6 3.90721 10.0928 1.4 7 1.4C3.90721 1.4 1.4 3.90721 1.4 7C1.4 10.0928 3.90721 12.6 7 12.6ZM9.59497 6.09497C9.86834 5.82161 9.86834 5.37839 9.59497 5.10503C9.32161 4.83166 8.87839 4.83166 8.60503 5.10503L6.3 7.41005L5.39497 6.50502C5.12161 6.23166 4.67839 6.23166 4.40503 6.50502C4.13166 6.77839 4.13166 7.22161 4.40503 7.49497L5.80503 8.89497C6.07839 9.16834 6.52161 9.16834 6.79497 8.89497L9.59497 6.09497Z" /></svg>'; },
    excl14: function (cls) { return '<svg viewBox="0 0 14 14" fill="currentColor" aria-hidden="true" class="' + cls + '"><path fill-rule="evenodd" clip-rule="evenodd" d="M5.79318 2.11771C6.32254 1.16076 7.67746 1.16076 8.20682 2.11771L12.0702 9.10172C12.5894 10.0403 11.9224 11.2 10.8633 11.2H3.13665C2.07765 11.2 1.41065 10.0403 1.92984 9.10173L5.79318 2.11771ZM7.69226 9.08809C7.69226 9.4769 7.3823 9.79209 6.99994 9.79209C6.61758 9.79209 6.30762 9.4769 6.30762 9.08809C6.30762 8.69929 6.61758 8.3841 6.99994 8.3841C7.3823 8.3841 7.69226 8.69929 7.69226 9.08809ZM6.99994 3.45613C6.61758 3.45613 6.30762 3.77132 6.30762 4.16012V6.27211C6.30762 6.66092 6.61758 6.97611 6.99994 6.97611C7.3823 6.97611 7.69226 6.66092 7.69226 6.27211V4.16012C7.69226 3.77132 7.3823 3.45613 6.99994 3.45613Z" /></svg>'; },
    // Icon20/Lined/In Progress (14).
    inProgress: function (cls) { return '<svg viewBox="0 0 14 14" fill="currentColor" aria-hidden="true" class="' + cls + '"><path d="M7.35006 12.5892C7.15713 12.6011 7 12.4433 7 12.25V11.55C7 11.3567 7.15725 11.2015 7.34989 11.1856C9.50578 11.0078 11.2 9.20176 11.2 6.99999C11.2 4.79823 9.50578 2.99216 7.34989 2.81436C7.15725 2.79847 7 2.64329 7 2.44999V1.74999C7 1.55669 7.15713 1.39886 7.35006 1.41076C10.2798 1.59146 12.6 4.02477 12.6 6.99999C12.6 9.97522 10.2798 12.4085 7.35006 12.5892Z" /><path d="M5.54331 10.9405C5.74656 11.0157 5.85736 11.245 5.76844 11.4426L5.48433 12.0739C5.41197 12.2348 5.2308 12.3177 5.06532 12.2568C4.81774 12.1657 4.57838 12.0575 4.34864 11.9338C4.19345 11.8503 4.13551 11.6597 4.20785 11.499L4.49195 10.8677C4.58089 10.67 4.82604 10.6009 5.01702 10.7033C5.18587 10.7939 5.36163 10.8733 5.54331 10.9405Z" /><path d="M4.34865 2.06619C4.19346 2.14976 4.13552 2.3403 4.20785 2.50103L4.49195 3.13236C4.58089 3.33 4.82605 3.39914 5.01703 3.29666C5.18588 3.20606 5.36164 3.12667 5.54332 3.05949C5.74656 2.98433 5.85737 2.75501 5.76844 2.5574L5.48434 1.92607C5.41198 1.76526 5.23081 1.68227 5.06533 1.74319C4.81775 1.83433 4.57838 1.94247 4.34865 2.06619Z" /><path d="M1.41352 6.6076C1.4048 6.7337 1.40024 6.86095 1.4 6.98921V7.0108C1.40024 7.13907 1.4048 7.26632 1.41353 7.39243C1.42572 7.56856 1.57583 7.70002 1.75238 7.70002H2.44445C2.66088 7.70002 2.8245 7.50533 2.8098 7.2894C2.8033 7.19378 2.79999 7.09728 2.79999 7.00001C2.79999 6.90274 2.8033 6.80625 2.8098 6.71063C2.8245 6.4947 2.66088 6.30002 2.44445 6.30002H1.75238C1.57583 6.30002 1.42572 6.43147 1.41352 6.6076Z" /><path d="M2.5302 10.3741C2.63654 10.5147 2.83376 10.5429 2.98159 10.4468L3.56194 10.0696C3.74358 9.95155 3.77449 9.69884 3.64408 9.52585C3.5283 9.37227 3.42283 9.21049 3.32867 9.04153C3.22327 8.85239 2.9799 8.77818 2.79835 8.89619L2.21796 9.27344C2.06999 9.36962 2.01573 9.56156 2.10144 9.71583C2.22914 9.94566 2.37254 10.1656 2.5302 10.3741Z" /><path d="M2.79836 5.10381C2.9799 5.22181 3.22328 5.1476 3.32868 4.95846C3.42284 4.78951 3.52831 4.62773 3.64409 4.47415C3.7745 4.30116 3.74359 4.04845 3.56195 3.93038L2.98161 3.55316C2.83378 3.45706 2.63655 3.48524 2.53022 3.62589C2.37256 3.83442 2.22915 4.05433 2.10146 4.28416C2.01574 4.43843 2.07 4.63037 2.21797 4.72655L2.79836 5.10381Z" /></svg>'; },
    // Icon24/Duotone/communication-10 (Accounting Software) and finance-4 (Bank Account).
    software24: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="size-6 shrink-0 text-blue-600 dark:text-blue-400"><path opacity="0.3" d="M8 8c0-.6.4-1 1-1h7V3c0-.6-.4-1-1-1H3c-.6 0-1 .4-1 1v10c0 .6.4 1 1 1h2v2.1c0 .7.8 1 1.3.5L8 14.9V8Z" /><path d="M22 8v10c0 .6-.4 1-1 1h-2v2.1c0 .7-.8 1-1.3.5L15 18.9H9c-.6 0-1-.4-1-1v-10c0-.6.4-1 1-1h12c.6.1 1 .5 1 1.1Zm-3 3c0-.6-.4-1-1-1h-6c-.6 0-1 .4-1 1s.4 1 1 1h6c.6 0 1-.4 1-1Zm-2 4c0-.6-.4-1-1-1h-4c-.6 0-1 .4-1 1s.4 1 1 1h4c.6 0 1-.4 1-1Z" /></svg>',
    bank24: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" class="size-6 shrink-0 text-blue-600 dark:text-blue-400"><path d="M20 19.725v-1c0-.6-.4-1-1-1H5c-.6 0-1 .4-1 1v1H3c-.6 0-1 .4-1 1v1h20v-1c0-.6-.4-1-1-1h-1Z" /><path opacity="0.3" d="M22 6.725v1c0 .6-.4 1-1 1h-3c.6 0 1 .4 1 1s-.4 1-1 1v5c.6 0 1 .4 1 1v1h-4v-1c0-.6.4-1 1-1v-5c-.6 0-1-.4-1-1s.4-1 1-1h-3c.6 0 1 .4 1 1s-.4 1-1 1v5c.6 0 1 .4 1 1v1h-4v-1c0-.6.4-1 1-1v-5c-.6 0-1-.4-1-1s.4-1 1-1H8c.6 0 1 .4 1 1s-.4 1-1 1v5c.6 0 1 .4 1 1v1H5v-1c0-.6.4-1 1-1v-5c-.6 0-1-.4-1-1s.4-1 1-1H3c-.6 0-1-.4-1-1v-1l9-4.5c.6-.3 1.4-.3 2.1 0l8.9 4.5Zm-10-3c-.8 0-1.5.7-1.5 1.5s.7 1.5 1.5 1.5 1.5-.7 1.5-1.5-.7-1.5-1.5-1.5Z" /></svg>',
    // Icon24/Duotone/Info-circle at 18 (SE/Menu/Add-ons info bubble).
    infoDuo: '<svg viewBox="0 0 18 18" fill="currentColor" aria-hidden="true" class="size-4.5"><path opacity="0.3" d="M9 16.5a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Z" /><path d="M9.75 8.25a.75.75 0 0 0-1.5 0V12a.75.75 0 0 0 1.5 0V8.25ZM9.75 6a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Z" /></svg>',
    // Connectors "Expand Icon" (24, 2px chevron-up stroke, gray-400); rotates when collapsed.
    expand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="size-6 transition-transform group-aria-[expanded=false]/exp:rotate-180 motion-reduce:transition-none"><path d="M5 15l7-7 7 7" /></svg>',
    // Icon20/Solid/Minus (Review Info Drops, open) + Heroicons mini plus (closed).
    minus20: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="hidden size-5 group-aria-expanded/acc:block"><path fill-rule="evenodd" clip-rule="evenodd" d="M3 10a1 1 0 0 1 1-1h12a1 1 0 1 1 0 2H4a1 1 0 0 1-1-1Z" /></svg>',
    plus20: '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5 group-aria-expanded/acc:hidden"><path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" /></svg>',
    checkSelected: '<span class="absolute inset-y-0 right-0 flex items-center pr-4 text-green-500 group-not-aria-selected/option:hidden in-[el-selectedcontent]:hidden dark:text-green-400"><svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clip-rule="evenodd" /></svg></span>',
  };

  /* ---------- shared helpers ---------- */

  function esc(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function readJson(kind, key) {
    try { return JSON.parse(window[kind].getItem(key)); } catch (e) { return null; }
  }

  function writeJson(kind, key, value) {
    try { window[kind].setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ }
  }

  function readSign() {
    var s = readJson("localStorage", SIGN_KEY);
    return s && s.requests ? s : { requests: {} };
  }

  function writeSign(s) { writeJson("localStorage", SIGN_KEY, s); }

  function stamp(iso) {
    var d = iso ? new Date(iso) : null;
    return d && !isNaN(d) ? d.toLocaleString("en-US") : "";
  }

  function fullName(p) {
    return [p && p.firstName, p && p.lastName].filter(Boolean).join(" ").trim();
  }

  function toast(message, tone) {
    if (typeof window.showGlobalTopToast === "function") window.showGlobalTopToast(message, { tone: tone || "success" });
  }

  function F() { return window.OBField; }

  function errorLine(id) {
    return '<p id="' + id + '-error" class="hidden ' + F().ERROR_TEXT + '"></p>';
  }

  // OBField text field (label row + input + (!) + error line).
  function textField(o) {
    var f = F();
    var label = '<div class="flex items-center justify-between gap-2"><label for="' + o.id + '" class="' + f.LABEL + '">' + esc(o.label) + "</label>" +
      (o.optional ? '<span class="' + f.HELPER + '">Optional</span>' : "") + "</div>";
    var input = o.textarea
      ? '<textarea id="' + o.id + '" rows="2" maxlength="' + (o.maxlength || 100) + '" aria-describedby="' + o.id + '-help" class="' + f.TEXTAREA + ' resize-y">' + esc(o.value || "") + "</textarea>"
      : '<input id="' + o.id + '" type="' + (o.type || "text") + '" autocomplete="' + (o.autocomplete || "off") + '"' +
        (o.inputmode ? ' inputmode="' + o.inputmode + '"' : "") +
        (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : "") +
        (o.maxlength ? ' maxlength="' + o.maxlength + '"' : "") +
        ' value="' + esc(o.value || "") + '" aria-invalid="false" aria-describedby="' + o.id + '-error" class="peer ' + f.INPUT + (o.icon ? " pr-10" : "") + (o.calendar ? " pr-10 aria-invalid:pr-16" : "") + '">';
    // o.calendar: the Ownership Date of Birth field (ownership.js textField kind "date") — calendar button on the right that
    // opens SEDatePicker; the (!) of an error sits left of it.
    var cal = o.calendar
      ? '<button type="button" data-sub-cal aria-label="Open calendar" aria-controls="' + o.id + '" class="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:bg-white/10 dark:hover:text-gray-300 dark:focus-visible:outline-blue-400">' +
        '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path fill-rule="evenodd" clip-rule="evenodd" d="M6 2a1 1 0 0 0-1 1v1H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-1V3a1 1 0 1 0-2 0v1H7V3a1 1 0 0 0-1-1Zm0 5a1 1 0 0 0 0 2h8a1 1 0 1 0 0-2H6Z" /></svg></button>'
      : "";
    return (
      '<div class="flex flex-col gap-1">' + label +
      '<div class="relative">' + input + cal + (o.textarea ? "" : f.errorIcon(o.calendar ? "right-10!" : "")) + (o.icon || "") + "</div>" +
      (o.textarea ? '<p id="' + o.id + '-help" class="' + f.HELPER + '">Maximum 100 characters</p>' : errorLine(o.id)) +
      "</div>"
    );
  }

  function setFieldError(input, message) {
    F().setError(input, !!message, document.getElementById(input.id + "-error"), message || "");
    return !message;
  }

  /* =====================================================================================================
   * sign.html — the authorized signer's secure link
   * ===================================================================================================== */

  function initSignPage() {
    var params = new URLSearchParams(window.location.search);
    var token = params.get("token") || "";
    var emailEl = document.querySelector("[data-sign-email]");
    var pageEl = document.querySelector("[data-sign-page]");
    var expiredEl = document.querySelector("[data-sign-expired]");
    var panel = document.querySelector("[data-sign-panel]");
    var actions = document.querySelector("[data-sign-actions]");
    var confirmBtn = document.querySelector("[data-sign-confirm]");
    var LOADER =
      '<div role="status" class="absolute inset-0 flex items-center justify-center rounded-lg bg-white/70 dark:bg-gray-900/70">' +
      '<img src="../../assets/onboarding/loader.svg" alt="" width="44" height="44" class="size-11 animate-spin motion-reduce:animate-none">' +
      '<span class="sr-only">Loading…</span></div>';

    function rec() { return readSign().requests[token] || null; }
    function valid() { var r = rec(); return !!(r && r.status === "pending"); }

    var r0 = rec();
    var view = params.get("view") === "email" && r0 ? "email" : valid() ? "document" : "expired";
    var form = { first: (r0 && r0.signer.firstName) || "", last: (r0 && r0.signer.lastName) || "" };
    var busy = false;
    var doneRec = null;

    function documentView() {
      var r = rec();
      var sections = (r.summary || []).map(function (s) {
        return (
          '<section class="flex flex-col gap-3"><h3 class="type-title-small text-default">' + esc(s.title) + "</h3>" +
          '<dl class="flex flex-col gap-2">' + s.rows.map(function (row) {
            return '<div class="grid grid-cols-1 gap-0.5 sm:grid-cols-2 sm:gap-4"><dt class="type-label text-default">' + esc(row[0]) + '</dt><dd class="type-body text-secondary break-words">' + esc(row[1] || "—") + "</dd></div>";
          }).join("") + "</dl></section>"
        );
      }).join('<div aria-hidden="true" class="h-px bg-gray-200 dark:bg-white/10"></div>');
      return (
        '<div class="relative">' +
        '<div tabindex="0" aria-label="Application summary and E-Sign Consent" class="flex h-96 flex-col gap-5 overflow-y-auto rounded-lg border border-gray-200 bg-gray-50 p-4 lg:h-150 dark:border-white/10 dark:bg-white/5 ' + FOCUS + '">' +
        '<p class="type-description text-tertiary">Application for <span class="font-medium text-default">' + esc(r.businessName) + "</span>, sent by " + esc(r.requestedBy.name) + " on " + esc(stamp(r.sentAt)) + ".</p>" +
        sections +
        '<div aria-hidden="true" class="h-px bg-gray-200 dark:bg-white/10"></div>' +
        // TODO(confirm) E-Sign Consent copy: not in Figma (the frame shows a Terms of Use document); neutral prototype text.
        '<section id="se-sign-consent" class="flex flex-col gap-2"><h3 class="type-title-small text-default">E-Sign Consent</h3>' +
        '<p class="type-body text-secondary">By confirming, you agree to review and sign this application electronically. Your electronic signature has the same effect as a handwritten signature. You authorize Transcard and its agents to investigate and access the business and credit information, as well as records of the company, for purposes related to payment initiation and integrated banking services.</p>' +
        '<p class="type-body text-secondary">You can ask for a paper copy of this application or withdraw your consent by contacting Transcard Customer Service before you confirm.</p></section>' +
        "</div>" + (busy ? LOADER : "") + "</div>"
      );
    }

    function formView() {
      return (
        '<div class="relative flex flex-col gap-4 rounded-lg border border-gray-200 bg-white p-4 dark:border-white/10 dark:bg-gray-900">' +
        '<div class="flex items-center gap-3 rounded-md bg-green-50 px-4 py-3 dark:bg-green-500/10">' + ICON.checkCircle("size-5 shrink-0 text-green-500 dark:text-green-400") +
        '<p class="min-w-0 flex-1 type-label text-default">Agreement was confirmed</p></div>' +
        '<fieldset data-sign-fieldset class="flex min-w-0 flex-col gap-4"' + (busy ? " disabled" : "") + ">" +
        '<legend class="sr-only">Your name</legend>' +
        textField({ id: "se-sign-first", label: "First Name", value: form.first, autocomplete: "given-name", placeholder: "Enter first name" }) +
        textField({ id: "se-sign-last", label: "Last Name", value: form.last, autocomplete: "family-name", placeholder: "Enter last name" }) +
        '<div><button type="button" data-sign-accept class="' + B("primary", "md") + '">Confirm Acceptance</button></div>' +
        "</fieldset>" + (busy ? LOADER : "") + "</div>"
      );
    }

    // Status card (components skill). Figma 29624:12732 says "Competed" — fixed to "Completed" (DS-035).
    function doneView() {
      var r = doneRec || rec() || {};
      return (
        '<section aria-labelledby="se-sign-done-title" class="overflow-hidden rounded-lg border border-gray-200 bg-white dark:border-white/10 dark:bg-gray-900">' +
        '<h2 id="se-sign-done-title" tabindex="-1" class="border-b border-gray-200 px-4 py-3 type-title-small text-default focus:outline-hidden dark:border-white/10">Acknowledgement Complete</h2>' +
        '<dl class="flex flex-col gap-2 p-4">' +
        '<div class="grid grid-cols-2 gap-4"><dt class="type-label text-default">Status</dt><dd><span class="' + BADGE_DONE + '">Completed</span></dd></div>' +
        '<div class="grid grid-cols-2 gap-4"><dt class="type-label text-default">Signed by</dt><dd class="type-body text-secondary break-words">' + esc(r.signedBy) + "</dd></div>" +
        '<div class="grid grid-cols-2 gap-4"><dt class="type-label text-default">Confirmed at</dt><dd class="type-body text-secondary">' + esc(stamp(r.confirmedAt)) + "</dd></div>" +
        "</dl></section>"
      );
    }

    function renderEmail() {
      var r = rec();
      document.querySelector("[data-sign-email-to]").textContent = r.signer.email;
      document.querySelector("[data-sign-email-signer]").textContent = fullName(r.signer);
      document.querySelector("[data-sign-email-from]").textContent = r.requestedBy.name;
      document.querySelector("[data-sign-email-contact]").textContent = r.requestedBy.name + (r.requestedBy.email ? " (" + r.requestedBy.email + ")" : "");
      var note = document.querySelector("[data-sign-email-note]");
      note.hidden = !r.note;
      document.querySelector("[data-sign-email-note-text]").textContent = r.note || "";
      document.querySelector("[data-sign-email-cta]").setAttribute("href", "sign.html?token=" + encodeURIComponent(token));
    }

    function render() {
      emailEl.hidden = view !== "email";
      pageEl.hidden = view === "email" || view === "expired";
      expiredEl.hidden = view !== "expired";
      document.title = (view === "email" ? "Action Required: Sign the Application" : view === "expired" ? "Link expired" : "Review & Sign Application") + " · SMART Enroll";
      if (view === "email") { renderEmail(); return; }
      if (view === "expired") return;
      actions.hidden = view !== "document";
      confirmBtn.disabled = busy;
      if (busy) confirmBtn.setAttribute("aria-busy", "true");
      else confirmBtn.removeAttribute("aria-busy");
      panel.innerHTML = view === "document" ? documentView() : view === "form" ? formView() : doneView();
      if (view === "form") bindForm();
    }

    function filled() { return !!(form.first.trim() && form.last.trim()); }

    function bindForm() {
      var first = document.getElementById("se-sign-first");
      var last = document.getElementById("se-sign-last");
      var accept = panel.querySelector("[data-sign-accept]");
      accept.disabled = busy || !filled();
      [[first, "first", "First Name"], [last, "last", "Last Name"]].forEach(function (t) {
        t[0].addEventListener("input", function () {
          form[t[1]] = t[0].value;
          accept.disabled = !filled();
          if (t[0].value.trim()) setFieldError(t[0], "");
        });
        t[0].addEventListener("blur", function () {
          if (!busy && pageEl.contains(t[0])) setFieldError(t[0], t[0].value.trim() ? "" : t[2] + " is required.");
        });
      });
      accept.addEventListener("click", function () {
        if (!filled() || busy) return;
        if (!valid()) { view = "expired"; render(); return; }
        busy = true;
        render();
        window.setTimeout(function () {
          var s = readSign();
          var r = s.requests[token];
          r.status = "signed";
          r.signedBy = (form.first.trim() + " " + form.last.trim()).trim();
          r.confirmedAt = new Date().toISOString();
          writeSign(s);
          doneRec = r;
          busy = false;
          view = "done";
          render();
          var h = document.getElementById("se-sign-done-title");
          if (h) h.focus({ preventScroll: true });
        }, 1500);
      });
    }

    confirmBtn.addEventListener("click", function () {
      if (busy) return;
      busy = true;
      render();
      window.setTimeout(function () {
        busy = false;
        view = valid() ? "form" : "expired";
        render();
        var input = document.getElementById("se-sign-first");
        if (input) input.focus({ preventScroll: true });
      }, 1200);
    });

    // The applicant cancels / resends to someone else, or the request is signed in another tab → this link is used up.
    window.addEventListener("storage", function (e) {
      if (e.key !== SIGN_KEY || busy || view === "done" || view === "expired") return;
      if (!valid()) { view = "expired"; render(); }
    });

    render();
  }

  /* =====================================================================================================
   * application.html — blockers, Submit modal, waiting box
   * ===================================================================================================== */

  function initApplication() {
    var SE = window.SmartEnroll;
    var M = function () { return window.OBModal; };
    var data = null;
    var conn = null; // smart-enroll-connectors.json (provider / source / bank names)
    var ui = { step: 1, view: "step", open: {}, cards: {}, skipped: false, from: null };
    var details = null; // working copy while the "Provide additional details" view is open
    var govUpload = null;

    function bizId() {
      return readJson("sessionStorage", "se_business_v1") || ((data.businesses || [])[0] || {}).id;
    }

    function business() {
      var id = bizId();
      return (data.businesses || []).filter(function (b) { return b.id === id; })[0] || (data.businesses || [])[0] || {};
    }

    // The applicant = the Sign up Step 3 contact of this business (as Business Information shows it), not the demo
    // person; the demo applicant only when Sign up left no contact (verifier 2026-12-03: signer was always "Jordan Ellis").
    function applicant() {
      var parse = function (k) { try { return JSON.parse(window.sessionStorage.getItem(k)); } catch (e) { return null; } };
      var su = parse("se_signup_v1");
      var own = business().signupContact;
      var sc = own && typeof own === "object" ? own : su && (su.contact || su.applicant);
      var filled = sc && (sc.name || sc.firstName || sc.email);
      var a = filled ? sc : data.applicant || {};
      var person = filled ? {} : (data.people || []).filter(function (p) { return p.id === a.id; })[0] || {};
      var name = a.name || fullName(a);
      return { name: name, role: a.role || "", email: a.email || "", phone: a.phone || "", photo: person.photo || "" };
    }

    function sub() {
      var all = readJson("sessionStorage", SUB_KEY) || {};
      return all[bizId()] || { choice: null, details: null, dda: false, reviewed: {}, agreed: {} };
    }

    function saveSub(s) {
      var all = readJson("sessionStorage", SUB_KEY) || {};
      all[bizId()] = s;
      writeJson("sessionStorage", SUB_KEY, all);
    }

    /** The open (or signed, not yet applied) signer request for this business. */
    function request() {
      var reqs = readSign().requests;
      var id = bizId();
      return Object.keys(reqs).map(function (k) { return reqs[k]; })
        .filter(function (r) { return r.businessId === id && r.status !== "void"; })
        .sort(function (a, b) { return a.sentAt < b.sentAt ? 1 : -1; })[0] || null;
    }

    function editable() {
      var s = (data.statuses || []).filter(function (x) { return x.id === SE.getStatus(); })[0];
      return !!(s && s.editable) || unsubmitted();
    }

    // Saved edits after submission (shell "changes not submitted", Andrian 2026-12-07): the application is submitted again.
    function unsubmitted() {
      return !!(SE.hasUnsubmittedChanges && SE.hasUnsubmittedChanges());
    }

    function waiting() {
      var r = request();
      return !!(r && r.status === "pending" && editable());
    }

    /* ---------- what's missing (blocker) ---------- */

    function missingTabs() {
      var p = SE.getProgress().tabs || {};
      return SE.getTabs().filter(function (t) {
        if (t.id === "connectors") return false; // D-13: connectors only warn
        var c = p[t.id] || { required: 0, filled: 0 };
        return c.required > 0 && c.filled < c.required;
      }).map(function (t) {
        var c = p[t.id];
        return { id: t.id, title: t.title, missing: c.required - c.filled, required: c.required, filled: c.filled };
      });
    }

    /** Figma R1 "Modal/Illustation" (28676:95742): three tab skeletons, the middle one yellow with the Error mark and
 * , the others gray at 30 %. Decorative. */
 function blockerArt() {
 var dim = function () {
 return '<div class="flex h-10.5 flex-1 flex-col justify-center opacity-30"><div class="flex items-center gap-2 px-1 py-2.5">' +
          '<span class="size-5 shrink-0 rounded-full bg-gray-300 dark:bg-gray-400"></span><span class="h-3 flex-1 rounded-full bg-gray-300 dark:bg-gray-400"></span></div></div>';
      };
      return '<div aria-hidden="true" class="flex w-full items-center gap-3 py-4">' + dim() +
        '<div class="flex h-10.5 flex-1 flex-col justify-between"><div class="flex items-center gap-2 px-1 py-2.5">' +
        '<span class="size-5 shrink-0 rounded-full bg-amber-300 dark:bg-amber-400/80"></span><span class="h-3 flex-1 rounded-full bg-amber-300 dark:bg-amber-400/80"></span>' +
        ICON.exclamationCircle("size-5 shrink-0 text-amber-500 dark:text-amber-400") + "</div>" +
        '<span class="h-0.5 w-full bg-amber-300 dark:bg-amber-400/80"></span></div>' + dim() + "</div>";
    }

    // Figma R1 blocker 28676:95728 (Andrian 2026-12-02: as drawn — illustration, not a list of tabs). "I understand"
    // still opens the first incomplete tab.
    function openBlocker(list) {
      var blockerBody =
        '<div class="flex flex-col items-center px-6 pb-4 text-center">' +
        '<div class="flex w-full flex-col items-center gap-3">' + ICON.triangleSolid("size-11 text-amber-600 dark:text-amber-500") +
        '<div class="flex flex-col gap-2"><h2 id="se-sub-missing-title" class="type-title-modal text-default">Important Information Missing!</h2>' +
        '<p class="type-description text-tertiary">Required fields are left uncompleted. Please make sure to complete all required inputs. We will guide you on what\'s missing.</p></div></div>' +
        blockerArt() +
        "</div>";
      var blockerFoot = '<div class="flex flex-col px-6 py-5"><button type="button" data-sub-go="' + esc(list[0].id) + '" class="' + BTN.primaryXl + ' w-full">I Understand</button></div>';
      // Submit scenario switch (demo): the dialog on screen stays the same node, only its content and size change.
      var live = liveDialog();
      if (live) {
        live.innerHTML = '<div class="flex h-14 shrink-0 items-start justify-end px-4 pt-4">' + M().closeButton("data-ob-modal-close", "") + "</div>" +
          '<div data-ob-modal-body class="flex min-h-0 flex-auto flex-col">' + blockerBody + "</div>" +
          '<div data-ob-modal-footer class="flex shrink-0 flex-col">' + blockerFoot + "</div>";
        live.setAttribute("aria-labelledby", "se-sub-missing-title");
        swapClasses(live, PANEL + " " + STEP_SIZE + " " + SIZES.narrow, BLOCKER_PANEL);
        var bd = live.closest("[data-ob-modal]");
        if (!bd.hasAttribute("data-sub-bound")) bindDialog(bd); // handles data-sub-go too
        dialog = null;
        live.focus({ preventScroll: true });
        return;
      }
      var backdrop = M().open(blockerBody, "se-sub-missing-title", { footer: blockerFoot });
      backdrop.addEventListener("click", function (e) {
        var go = e.target.closest && e.target.closest("[data-sub-go]");
        if (!go) return;
        goTo(go.getAttribute("data-sub-go"), go.getAttribute("data-sub-focus"));
      });
    }

    // Connectors buttons (data-sub-focus, Andrian 2026-12-04): a flow the Connectors tab runs in a dialog (bank Connect /
    // Add bank account, Validate Connection) opens ON TOP of Submit (OBModal stack; Submit stays behind, dimmed) and Step 1
    // updates when it is done (connectors-change). The rest (data-source Connect, Step 2 Edit) goes to the tab: inside a
    // Submit scenario as its Connectors scenario (shell submitToConnectors), on own data by closing + switching tab.
    function goTo(tabId, part) {
      var C = window.SmartEnrollConnectors;
      if (tabId === "connectors" && part && C && C.openFlow && C.openFlow(part)) return;
      if (tabId === "connectors" && SE.submitToConnectors && SE.submitToConnectors(part || "")) return;
      M().close();
      SE.goToTab(tabId);
      var main = document.getElementById("se-main");
      if (main && main.getBoundingClientRect().top < 0) main.scrollIntoView({ block: "start" });
      var tab = document.getElementById("se-tab-" + tabId);
      if (tab) tab.focus({ preventScroll: true });
    }

    /* ---------- summaries (Step 2 accordions + the signer's read-only copy) ---------- */

    function connState() {
      return window.SmartEnrollConnectors ? window.SmartEnrollConnectors.getState() : { source: null, erp: null, api: null, banks: [] };
    }

    function connComplete() {
      return window.SmartEnrollConnectors ? window.SmartEnrollConnectors.isComplete() : true;
    }

    function nameOf(list, id) {
      var x = ((conn || {})[list] || []).filter(function (i) { return i.id === id; })[0];
      return x ? x.name : id || "";
    }

    function bankLabel(b) {
      var acc = String(b.account || "");
      return (b.name || nameOf("banks", b.bankId)) + (acc ? ", ending in " + acc.slice(-4) : "");
    }

    function bankStatus(b) {
      return b.status === "connected" ? "Connected" : b.status === "action" ? "Action Required" : "Pending Verification";
    }

    // The Configuration tab's account list = Connectors banks[] (configuration.js bankAccounts); "" when the bank is gone
    // (the tab drops that default too, so it counts as missing).
    function accountLabel(id) {
      var b = (connState().banks || []).filter(function (x) { return x.id === id; })[0];
      if (!b) return "";
      var last4 = String(b.account || "").replace(/\D/g, "").slice(-4);
      return (b.name || b.holder || "Bank account") + (last4 ? " •••• " + last4 : "");
    }

    function summaryRows(tabId) {
      var b = business();
      if (tabId === "business-information") {
        var m = (readJson("sessionStorage", SE.storageKey(tabId)) || {})[bizId()] || {};
        var addr = [m.address, m.address2, m.city, [m.state, m.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
        return [
          ["Business Legal Name", m.legalName || b.legalName],
          ["Business Structure", m.structure || b.structure],
          ["Legal Address", addr || b.legalAddress],
          ["Main Business Phone Number", m.phone || b.phone],
          ["Main Business Email Address", m.email || b.email],
          ["Organization Identification", [m.orgIdType || b.orgIdType, m.orgIdNumber || b.orgIdNumber].filter(Boolean).join(" · ")],
          ["Applicant", [applicant().name, applicant().role].filter(Boolean).join(", ")],
        ];
      }
      if (tabId === "ownership") {
        var o = readJson("sessionStorage", SE.storageKey(tabId)) || {};
        var owners = (o.owners || []).map(function (x) {
          return [x.type === "legal" ? x.legalName : fullName(x), (x.share ? x.share + "%" : "—") + " ownership"];
        });
        return owners.length ? owners : [["Owners", "None added yet"]];
      }
      if (tabId === "connectors") {
        var s = connState();
        var rows = [["Data source", s.source ? nameOf("sources", s.source) + (s.erp ? " · " + nameOf("providers", s.erp.provider) : "") : "Not started"]];
        if (!s.banks.length) rows.push(["Bank accounts", "Not started"]);
        s.banks.forEach(function (x) { rows.push([bankLabel(x), bankStatus(x)]); });
        return rows;
      }
      if (tabId === "configuration") {
        var c = readJson("sessionStorage", SE.storageKey(tabId));
        if (!c) return [["Default receiving account", "", true]];
        // Same currency code as the tab's Min / Max fields (the account's country; Andrian 2026-12-15).
        var acc = (connState().banks || []).filter(function (x) { return x.id === c.account; })[0];
        var ui = SE.ui || {};
        var cur = (acc ? (ui.currencyFor ? ui.currencyFor(acc.country) : "USD") : ui.businessCurrency ? ui.businessCurrency() : "USD") + " ";
        return [
          ["Default receiving account", accountLabel(c.account)],
          ["Min. invoice amount", c.min ? cur + c.min : "—", false],
          ["Max. invoice amount", c.max ? cur + c.max : "—", false],
        ];
      }
      var p = (SE.getProgress().tabs || {})[tabId] || { required: 0, filled: 0 };
      return [["Required fields", p.filled + " of " + p.required + " completed"]];
    }

    function percentOf(tabId) {
      var p = (SE.getProgress().tabs || {})[tabId] || { required: 0, filled: 0 };
      return p.required ? Math.floor((Math.min(p.filled, p.required) / p.required) * 100) : 100;
    }

    function addedProducts() {
      var addons = SE.getAddons();
      return (data.products || []).filter(function (p) { return p.kind === "base" || (p.kind === "addon" && addons[p.id]); });
    }

    function summarySnapshot() {
      var out = [{ title: "Products", rows: addedProducts().map(function (p) { return [p.name, "Requested"]; }) }];
      SE.getTabs().forEach(function (t) { out.push({ title: t.title, rows: summaryRows(t.id) }); });
      return out;
    }

    /* ---------- dialog frame ---------- */

    // Information circle + tooltip (components skill; shell.js infoTip, end-aligned so it stays inside a narrow row).
    function infoTip(id, label, text, align, icon) {
      var pos = align === "start"
        ? "left-0 -ml-1 before:left-1.5"
        : "right-0 -mr-1 before:right-1.5";
      return (
        '<span class="group/info relative inline-flex size-5 shrink-0 items-center justify-center">' +
        '<span tabindex="0" role="button" aria-describedby="' + esc(id) + '" class="inline-flex cursor-help rounded-full text-gray-400 hover:text-gray-900 focus-visible:text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 dark:text-gray-500 dark:hover:text-white dark:focus-visible:text-white dark:focus-visible:outline-blue-400">' +
        '<span class="sr-only">' + esc(label) + "</span>" + (icon || ICON.infoTip) + "</span>" +
        '<span id="' + esc(id) + '" role="tooltip" class="pointer-events-none invisible absolute top-full z-30 mt-3 w-max max-w-64 sm:max-w-[343px] rounded-lg bg-gray-900 p-3 text-left text-sm/5 font-normal text-gray-100 opacity-0 shadow-xs transition-opacity duration-150 group-hover/info:visible group-hover/info:opacity-100 group-has-focus-visible/info:visible group-has-focus-visible/info:opacity-100 before:absolute before:-top-1 before:size-3 before:rotate-45 before:rounded-[2px] before:bg-inherit dark:bg-gray-950 dark:ring-1 dark:ring-white/10 ' + pos + '">' +
        esc(text) + "</span></span>"
      );
    }

    function header(title) {
      return (
        // Figma Master/Overlay/Heading (Submit 28676:94189) = the Connectors dialog header bar: 64 high, pl 24 / pr 16,
        // 24px duotone icon 10 before an 18/24 medium gray-900 title, X centred in a 40 slot (Andrian 2026-12-04).
        '<div data-sub-header class="flex items-center gap-x-6 border-b border-gray-200 px-4 py-3 sm:min-h-16 sm:pr-4 sm:pl-6 dark:border-white/10">' +
        '<div class="flex min-w-0 flex-1 items-center gap-2.5">' + (title === "Submit" ? ICON.flag : "") +
        '<h2 id="se-sub-title" class="min-w-0 flex-1 truncate text-lg/6 font-medium text-gray-900 dark:text-white">' + esc(title) + "</h2></div>" +
        '<span class="flex size-10 shrink-0 items-center justify-center max-sm:-mr-2">' + M().closeButton("data-ob-modal-close", "shrink-0") + "</span>" +
        "</div>"
      );
    }

    // Figma Progress Indicator/Bullet/List (28676:94192): 14/20 medium gray-900, 32 to the bullets, bullets 20 apart 10:
    // done = solid check-circle blue-600, current = blue-600 dot in a blue-200 halo, next = gray-200 dot (connectors.js headerBar).
    function stepper(n) {
      var dots = "";
      for (var i = 1; i <= 4; i++) {
        dots += i < n
          ? ICON.checkCircle("size-5 shrink-0 text-blue-600 dark:text-blue-400")
          : i === n
            ? '<span class="inline-flex size-5 items-center justify-center rounded-full bg-blue-200 dark:bg-blue-400/30"><span class="size-2.5 rounded-full bg-blue-600 dark:bg-blue-400"></span></span>'
            : '<span class="inline-flex size-5 items-center justify-center"><span class="size-2.5 rounded-full bg-gray-200 dark:bg-white/20"></span></span>';
      }
      return '<div class="flex items-center gap-8"><span class="text-sm/5 font-medium whitespace-nowrap text-gray-900 dark:text-white">Step ' + n + " of 4</span>" +
        '<span aria-hidden="true" class="flex items-center gap-2.5">' + dots + "</span></div>";
    }

    // Step title 24/32 bold gray-800 + 14/20 gray-500 (4 apart); 24 under the stepper.
    function stepTitle(title, text) {
      return '<div class="flex flex-col gap-1"><h3 id="se-sub-step-title" tabindex="-1" class="text-2xl/8 font-bold text-gray-800 focus:outline-hidden dark:text-white">' + esc(title) + "</h3>" +
        (text ? '<p class="text-sm/5 text-gray-500 dark:text-gray-400">' + esc(text) + "</p>" : "") + "</div>";
    }

    // Figma "Header (sub-section)": 18/24 medium gray-900 + 14/20 gray-500 (4 apart).
    function sectionTitle(id, title, html) {
      return '<div class="flex flex-col gap-1"><h4 id="' + id + '" class="text-lg/6 font-medium text-gray-900 dark:text-white">' + esc(title) + "</h4>" +
        (html ? '<p class="text-sm/5 text-gray-500 dark:text-gray-400">' + html + "</p>" : "") + "</div>";
    }

    // Header (sub-section) block: title, 20, separator (1292 wide), then 16 to the content under it.
    function subSection(id, label, title, html, content) {
      return '<section aria-labelledby="' + id + '" class="flex flex-col gap-4"' + (label ? ' aria-label="' + esc(label) + '"' : "") + '><div class="flex flex-col gap-5">' + sectionTitle(id, title, html) + RULE + "</div>" + content + "</section>";
    }

    // Body of a Submit step (Modal Content 28676:94190): p-24, 36 between the top (stepper + title) and the content,
    // content pb-24; scrolls inside the fixed-height panel.
    function stepBody(n, title, text, content, gap, topGap) {
      return '<div class="flex min-h-0 flex-1 flex-col ' + (topGap || "gap-9") + ' overflow-y-auto p-4 sm:p-6">' +
        '<div class="flex flex-col gap-6">' + stepper(n) + stepTitle(title, text) + "</div>" +
        '<div class="flex flex-1 flex-col pb-6 ' + (gap || "gap-9") + '">' + content + "</div></div>";
    }

    // Modal/Footer: border-t, px-24 py-20, 200-wide Back / Next (library XL, DS-087).
    function footer(left, right) {
      return '<div class="flex flex-col-reverse gap-3 border-t border-gray-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:py-5 dark:border-white/10">' +
        '<div class="flex">' + (left || "") + '</div><div class="flex flex-col gap-3 sm:flex-row sm:gap-6">' + (right || "") + "</div></div>";
    }

    // SE/Submit/Modal-Steps: 8px radius; on sm+ 50 from the top and bottom of the window (924 at 1024) and at least 36 from
    // the sides. Width: Andrian 2026-12-04: max 1280 (Figma draws 1656 for Steps 1-2, 1340 for Steps 3-4) for every step.
    // Sub-dialogs (details, signer) 512 (Modal 29621:29289).
    var PANEL = "relative flex w-full flex-col rounded-lg bg-white shadow-xl dark:bg-gray-900 dark:ring-1 dark:ring-white/10";
    // Demo on (prototype): the Submit scenario row floats bottom-right over the dialog (shell.js renderDemo) — the dialog
    // keeps 64 below for it (phones: scroll room). The scenario panel floats over it and never moves it (shell subPlacePanel).
    var STEP_SIZE = "sm:my-6.5 sm:max-h-[calc(100dvh-(--spacing(25)))] sm:max-w-[min(--spacing(320),calc(100%-(--spacing(10))))]" +
      " in-data-se-demo-sub:mb-16 sm:in-data-se-demo-sub:mb-10 sm:in-data-se-demo-sub:max-h-[calc(100dvh-(--spacing(29)))]";
    var SIZES = { wide: STEP_SIZE, mid: STEP_SIZE, narrow: "max-w-lg" };
    function sizeOf(size) { return size === true ? "narrow" : size || "wide"; }

    var dialog = null;
    var BLOCKER_PANEL = "relative flex w-full max-w-[512px] flex-col rounded-lg bg-white dark:bg-gray-900 shadow-xl"; // OBModal default panel

    /** The Submit dialog or the blocker on screen (not leaving), else null. */
    function liveDialog() {
      var d = document.querySelector("[data-ob-modal]:not([aria-hidden]) [data-ob-modal-dialog]");
      return d && ["se-sub-title", "se-sub-missing-title"].indexOf(d.getAttribute("aria-labelledby")) !== -1 ? d : null;
    }

    function swapClasses(el, from, to) {
      from.split(" ").forEach(function (c) { if (c) el.classList.remove(c); });
      to.split(" ").forEach(function (c) { if (c) el.classList.add(c); });
    }

    function isOpen() {
      var current = document.querySelector("[data-ob-modal-dialog]");
      return !!(dialog && current === dialog && dialog.isConnected && !dialog.hasAttribute("data-leave"));
    }

    /** Opens the Submit dialog or swaps its header / body / footer in place (connectors.js wideDialog). size: wide | mid | narrow (true). */
    function show(title, body, foot, size, focusSel) {
      size = sizeOf(size);
      if (subDlg) { subSilent = true; M().close(); }
      var live = !isOpen() && liveDialog();
      if (live) {
        // Blocker on screen (Submit scenario switch): same node, Submit header / body / footer.
        live.innerHTML = header(title) + '<div data-ob-modal-body class="flex min-h-0 flex-auto flex-col"></div><div data-ob-modal-footer class="flex shrink-0 flex-col"></div>';
        live.setAttribute("aria-labelledby", "se-sub-title");
        swapClasses(live, BLOCKER_PANEL, PANEL);
        dialog = live;
        var bd = live.closest("[data-ob-modal]");
        if (!bd.hasAttribute("data-sub-bound")) bindDialog(bd);
      }
      giveBack();
      if (isOpen()) {
        dialog.querySelector("[data-sub-header]").outerHTML = header(title);
        dialog.querySelector("[data-ob-modal-body]").innerHTML = body;
        dialog.querySelector("[data-ob-modal-footer]").innerHTML = foot;
        [STEP_SIZE, SIZES.narrow].forEach(function (v) { v.split(" ").forEach(function (c) { dialog.classList.remove(c); }); });
        SIZES[size].split(" ").forEach(function (c) { dialog.classList.add(c); });
        var scroller = dialog.closest("[data-ob-modal]");
        if (scroller) scroller.scrollTop = 0;
      } else {
        var backdrop = M().open(body, "se-sub-title", { bare: true, header: header(title), footer: foot, panelClass: PANEL + " " + SIZES[size] });
        dialog = backdrop.querySelector("[data-ob-modal-dialog]");
        bindDialog(backdrop);
      }
      var target = dialog.querySelector(focusSel || "#se-sub-step-title");
      if (target) setTimeout(function () { target.focus({ preventScroll: true }); }, 30);
    }

    /* ---------- Step 1: Hey, there is more! ---------- */

    // Step 1 always has the Connectors + Configuration cards (Andrian 2026-12-04); only read-only skips it.
    function step1Needed() {
      return !SE.isReadOnly() || unsubmitted();
    }

    // Add-on info bubble = the sidebar's (shell infoBubble: el-popover, gray-900 panel, a gray-800 card per infoCards item;
    // Andrian 2026-12-04), with ids of its own. Top layer, so it sits over the dialog; right of the icon on lg+, below it on
    // smaller screens. A product without infoCards gets one text card from p.info.
    function bubble(id, p) {
      var prod = (p.infoCards || []).length ? p : Object.assign({}, p, { infoCards: [{ text: p.info || "" }] });
      return SE.ui.infoBubble(prod, { id: id, anchor: window.matchMedia("(min-width: 1024px)").matches ? "right start" : "bottom end" });
    }

    // SE/Menu/Add-ons (not added, 28676:94199): 316 wide, border gray-200 rounded-md p-10, 20 to the bubble;
    // 32 dashed circle (2px gray-300) + 20 plus; p-9 + 1px border = Figma's 10 inside stroke (52 high), 8 to the 14/20 medium blue-600 name.
    function addonRow(p) {
      return '<li class="flex w-full items-center gap-5 rounded-md border border-gray-200 bg-white p-2.25 sm:w-79 dark:border-white/10 dark:bg-white/5">' +
        '<button type="button" data-sub-addon="' + esc(p.id) + '" class="group/add flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-sm text-left ' + FOCUS + '">' + ICON.plusDashed +
        '<span class="min-w-0 flex-1 truncate text-sm/5 font-medium text-blue-600 group-hover/add:text-blue-700 dark:text-blue-400 dark:group-hover/add:text-blue-300"><span class="sr-only">Add </span>' + esc(p.name) + "</span></button>" +
        bubble("se-sub-tip-" + p.id, p) + "</li>";
    }

    // Step 1 add-on already added (TODO(confirm): not drawn for Step 1 — Andrian 2026-12-04): the "+" tile frame (w-79 p-2.25)
    // with the Step 2 added look (productChip, SE/Menu/Add-ons added 28676:94364: 32 gradient tile + 14/20 medium gray-800) +
    // bubble + a remove X (Figma 28676:138061 / 138062 draw it): removes it in place, the tile turns back into "+".
    function addedAddonRow(p) {
      return '<li class="flex w-full items-center gap-2 rounded-md border border-gray-200 bg-white p-2.25 sm:w-79 dark:border-white/10 dark:bg-white/5">' +
        '<span class="flex min-w-0 flex-1 items-center gap-2"><img src="' + addonIcon(p) + '" alt="" width="32" height="32" class="size-8 shrink-0" />' +
        '<span class="min-w-0 truncate text-sm/5 font-medium text-gray-800 dark:text-gray-200">' + esc(p.name) + '<span class="sr-only"> (added)</span></span></span>' +
        bubble("se-sub-tip-" + p.id, p) +
        '<button type="button" data-sub-addon-remove="' + esc(p.id) + '" class="' + B("linkSecondary", "sm", "text-gray-400 hover:text-gray-500 dark:text-gray-500 dark:hover:text-gray-300", true) + '"><span class="sr-only">Remove ' + esc(p.name) + "</span>" +
        '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" class="size-5"><path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" /></svg></button></li>';
    }

    function initialsTile(name, tone) {
      var ini = String(name || "").split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join("");
      return '<span aria-hidden="true" class="inline-flex size-10 shrink-0 items-center justify-center rounded-full ' + tone + ' type-label-small text-white">' + esc(ini) + "</span>";
    }

    function badge(tone, label, icon) {
      return '<span class="' + BADGE + BADGE_TONE[tone] + '">' + (icon || "") + esc(label) + "</span>";
    }

    // SE/Connector/Element/Status (4515:353665, connectors.js statusBadge): h20, rounded-sm, 1px border, pl-4 pr-8, 14px icon,
    // 12/16 medium. Submit draws Pending Verification red (28676:94218); the Connectors tab keeps blue (DS row there).
    var STATUS_BADGE = "inline-flex h-5 shrink-0 items-center gap-0.5 rounded-sm border pr-2 pl-1 text-xs/4 font-medium whitespace-nowrap ";
    var STATUS = {
      connected: ["border-green-200 bg-green-100 text-green-800 dark:border-green-500/20 dark:bg-green-400/10 dark:text-green-400", "Connected", function () { return ICON.check14("size-3.5 shrink-0 text-emerald-400"); }],
      action: ["border-yellow-200 bg-yellow-100 text-yellow-800 dark:border-yellow-400/20 dark:bg-yellow-400/10 dark:text-yellow-500", "Action Required", function () { return ICON.excl14("size-3.5 shrink-0 text-amber-400"); }],
      pending: ["border-red-200 bg-red-100 text-red-800 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-400", "Pending Verification", function () { return ICON.excl14("size-3.5 shrink-0 text-red-400"); }],
      progress: ["border-blue-200 bg-blue-100 text-blue-800 dark:border-blue-400/20 dark:bg-blue-400/10 dark:text-blue-300", "In progress", function () { return ICON.inProgress("size-3.5 shrink-0 text-blue-400"); }],
      none: ["border-gray-200 bg-gray-100 text-gray-900 dark:border-white/10 dark:bg-white/10 dark:text-gray-300", "Not Started", function () { return ICON.xCircle("size-3.5 shrink-0 text-gray-400 dark:text-gray-500"); }],
    };
    function statusBadge(key) {
      var t = STATUS[key] || STATUS.pending;
      return '<span class="' + STATUS_BADGE + t[0] + '">' + t[2]() + esc(t[1]) + "</span>";
    }
    function connStatusBadge(status) {
      return statusBadge(status === "connected" ? "connected" : status === "action" ? "action" : "pending");
    }

    function guideHref() {
      return (conn && conn.guides && conn.guides.integration) || "";
    }

    // Not-started connector (Other States 28676:95072): gray-50 rounded-lg p-16, 36 duotone icon + Not Started, "Need help"
    // (Integration Guide) on the right; 16/24 semibold title + 14/20 gray-500 text; Connect (Primary md) / Invite someone for help.
    // Mixed state (one column connected, the other Not Started): the Not Started card gets the same 16/24 heading as the
    // connected column so both columns start at the same line. Both Not Started = Figma 28676:95072 (no headings).
    function titled(html, isNotStarted, title) {
      var s = connState();
      var mixed = !s.source !== !s.banks.length;
      return isNotStarted && mixed
        ? '<div class="flex flex-col gap-2"><h5 class="text-base/6 font-semibold text-gray-900 dark:text-white">' + title + "</h5>" + html + "</div>"
        : html;
    }

    function notStarted(kind) {
      var sw = kind === "software";
      var help = guideHref()
        ? '<a href="' + esc(guideHref()) + '" target="_blank" rel="noopener noreferrer" class="' + B("linkSecondary", "md") + '">' + ICON.question + "Need help<span class=\"sr-only\"> (opens in a new tab)</span></a>"
        : "";
      return (
        '<div class="flex min-w-0 flex-1 flex-col gap-4 rounded-lg bg-gray-50 p-4 dark:bg-white/5">' +
        '<div class="flex flex-col gap-1"><div class="flex items-center justify-between gap-4"><div class="flex items-center gap-4">' +
        (sw ? ICON.software24 : ICON.bank24).replace("size-6", "size-9") + statusBadge("none") + "</div>" + help + "</div>" +
        '<div class="flex flex-col gap-0.5"><h5 class="text-base/6 font-semibold text-gray-900 dark:text-white">' + (sw ? "Connect your accounting software" : "Connect your bank account") + "</h5>" +
        '<p class="text-sm/5 text-gray-500 dark:text-gray-400">' + (sw
          ? "By connecting to your accounting software, SMART Hub can pull invoices, pull supplier data, and create payments against invoices in your accounting software."
          : "By connecting to your bank account, SMART Hub can draw the funds necessary to originate payments and deposit payments directly into your bank account.") + "</p></div></div>" +
        '<div class="flex flex-wrap items-center justify-between gap-2"><button type="button" data-sub-go="connectors" data-sub-focus="' + (sw ? "software" : "bank-connect") + '" class="' + B("primary", "md") + '">Connect<span class="sr-only"> ' + (sw ? "your accounting software" : "your bank account") + "</span></button>" +
        '<button type="button" data-se-invite="submit-connectors" class="' + B("link", "md") + '">Invite People' + ICON.userAdd + "</button></div></div>"
      );
    }

    // SE/Connectors (28676:94201): white, 1px Yellow/500 (#f59e0b = amber-500) border + /20 ring, rounded-xl, p-24, 24 between header and
    // columns; header 16/24 semibold + 14/20 gray-500 (2 apart) and the 24 Expand chevron (collapses the columns).
    function connectorsCard() {
      var s = connState();
      var b = business();
      var software, bank;
      if (!s.source) {
        software = notStarted("software");
      } else if (s.source === "erp" && s.erp) {
        var provider = nameOf("providers", s.erp.provider);
        software = '<div class="flex flex-col gap-2"><h5 class="text-base/6 font-semibold text-gray-900 dark:text-white">Accounting Software</h5><div class="flex flex-1 flex-col gap-4 rounded-lg bg-gray-50 p-4 dark:bg-white/5">' +
          '<div class="flex items-center gap-4 rounded-lg bg-gray-100 p-4 dark:bg-white/5"><img src="../../assets/smart-enroll/avatar-orange.svg?v=20261202b" alt="" width="32" height="32" class="size-8 shrink-0" />' +
          '<div class="flex min-w-0 flex-col gap-0.5"><div class="flex flex-wrap items-center gap-2"><span class="text-sm/5 font-semibold text-gray-900 dark:text-white">' + esc(b.legalName || b.name) + "</span>" + connStatusBadge(s.erp.status) + "</div>" +
          '<span class="truncate text-sm/5 text-gray-500 dark:text-gray-400" title="' + esc(s.erp.email || provider) + '">' + esc(s.erp.email || provider) + "</span></div></div>" +
          (s.erp.status === "connected" ? "" :
            '<div class="flex gap-3 rounded-md bg-red-50 p-4 dark:bg-red-400/10">' + ICON.warnMini("size-5 shrink-0 text-red-400") +
            '<div class="flex min-w-0 flex-col items-start gap-2.5"><div class="flex flex-col gap-2"><p class="text-sm/5 font-medium text-red-800 dark:text-red-200">Confirmation of connection required</p>' +
            '<p class="text-sm/5 text-red-700 dark:text-red-300">Your ' + esc(provider) + " ERP connection needs a validation to be usable in the SMART Hub.</p></div>" +
            '<button type="button" data-sub-go="connectors" data-sub-focus="erp-validate" class="' + BTN.dangerMd + '">Validate Connection</button></div></div>') + "</div></div>";
      } else {
        software = '<div class="flex flex-col gap-2"><h5 class="text-base/6 font-semibold text-gray-900 dark:text-white">Accounting Software</h5><div class="flex flex-1 flex-col gap-4 rounded-lg bg-gray-50 p-4 dark:bg-white/5">' +
          '<div class="flex items-center gap-4 rounded-lg bg-gray-100 p-4 dark:bg-white/5">' + ICON.software24.replace("size-6", "size-8") +
          '<span class="text-sm/5 font-semibold text-gray-900 dark:text-white">' + esc(nameOf("sources", s.source)) + "</span>" + statusBadge("connected").replace(">Connected<", ">Selected<") + "</div></div></div>";
      }
      if (!s.banks.length) {
        bank = notStarted("bank");
      } else {
        // SE/Connector/Element - Mini (28676:94225): p-12 rounded-lg, 32 navy logo, 14/20 medium name + status, 14/20 gray-500 detail.
        var rows = s.banks.map(function (x) {
          var action = x.status === "action";
          return '<li class="flex items-center gap-3 rounded-lg border p-3 ' + (action ? "border-yellow-300 bg-yellow-50 dark:border-yellow-400/30 dark:bg-yellow-400/10" : "border-gray-200 bg-white dark:border-white/10 dark:bg-white/5") + '">' +
            '<img src="../../assets/smart-enroll/avatar-navy.svg?v=20261202b" alt="" width="32" height="32" class="size-8 shrink-0" />' +
            '<div class="flex min-w-0 flex-col gap-0.5"><div class="flex flex-wrap items-center gap-2"><span class="text-sm/5 font-medium text-gray-900 dark:text-white">' + esc(x.holder || b.legalName || b.name) + "</span>" + connStatusBadge(x.status) + "</div>" +
            '<span class="truncate text-sm/5 text-gray-500 dark:text-gray-400" title="' + esc(bankLabel(x)) + '">' + esc(bankLabel(x)) + "</span></div></li>";
        }).join("");
        bank = '<div class="flex flex-col gap-2"><h5 class="text-base/6 font-semibold text-gray-900 dark:text-white">Bank Accounts</h5><div class="flex flex-1 flex-col gap-4 rounded-lg bg-gray-50 p-4 dark:bg-white/5">' +
          '<ul role="list" class="flex max-h-41 flex-col gap-2 overflow-y-auto">' + rows + "</ul>" +
          '<div><button type="button" data-sub-go="connectors" data-sub-focus="bank-connect" class="' + BTN.secondaryMd + '">' + ICON.plusSm.replace("size-4", "size-4.5") + "Add bank account</button></div></div></div>";
      }
      return step1Card("conn", "Connectors", "Once connected, you'll also be able to quickly validate your business legal details and complete the onboarding process.",
        '<div class="grid grid-cols-1 gap-4 md:grid-cols-2">' + titled(software, !s.source, "Accounting Software") + titled(bank, !s.banks.length, "Bank Accounts") + "</div>", connAttention(s), connSummary());
    }

    // Collapsed Connectors summary (Andrian 2026-12-04): two equal chips (gray-50 rounded-lg px-4 py-2, 24 duotone icon,
    // 16/24 semibold label, statusBadge on the right) — each badge = the one the expanded column shows (ERP Pending
    // Verification red, batch / API "Selected", banks: Connected if one is, else Action Required / Pending Verification).
    function connSummary() {
      var s = connState();
      var sw = !s.source ? statusBadge("none")
        : s.source === "erp" && s.erp ? connStatusBadge(s.erp.status)
        : statusBadge("connected").replace(">Connected<", ">Selected<");
      var st = function (k) { return s.banks.some(function (x) { return x.status === k; }); };
      var bank = statusBadge(!s.banks.length ? "none" : st("connected") ? "connected" : st("action") ? "action" : "pending");
      var chip = function (icon, label, badgeHtml) {
        // Under sm the badge drops under the label (a 375 row can't hold label + "Pending Verification").
        return '<li class="flex min-w-0 items-center gap-3 rounded-lg bg-gray-50 px-3 py-2 sm:gap-4 sm:px-4 dark:bg-white/5">' + icon +
          '<span class="flex min-w-0 flex-1 flex-col items-start gap-1 sm:flex-row sm:items-center sm:gap-4"><span class="w-full min-w-0 truncate text-base/6 font-semibold text-gray-900 sm:w-auto sm:flex-1 dark:text-white" title="' + esc(label) + '">' + esc(label) + "</span>" + badgeHtml + "</span></li>";
      };
      return '<ul role="list" class="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">' + chip(ICON.software24, "Accounting Software", sw) + chip(ICON.bank24, "Bank Account", bank) + "</ul>";
    }

    // Amber while something is not started / pending / needs action (wiki submission.md), not only while incomplete:
    // ERP Pending Verification + bank Connected is complete (D-13) but still has its Validate box.
    function connAttention(s) {
      return !connComplete() || !!(s.source === "erp" && s.erp && s.erp.status !== "connected") ||
        s.banks.some(function (x) { return x.status !== "connected"; });
    }

    // Step 1 card frame (SE/Connectors 28676:94201): rounded-xl p-24, 24 between the header (16/24 semibold + 14/20 gray-500,
    // 2 apart, 24 Expand chevron `data-sub-card` collapses the body) and the body. attention = the amber border + /20 ring
    // (something to finish); else the neutral card (Andrian 2026-12-04: Connectors stays visible when everything is connected).
    // Collapsed (Andrian 2026-12-04, from his screenshot; no Figma frame read here): the header is one row — title (no
    // description) + the optional `summary` (Connectors: two status chips) + the chevron; the description and the summary
    // swap with the body on toggle (`data-sub-desc` / `data-sub-sum`). The `gap-6` collapses with the hidden body.
    function step1Card(key, title, text, body, attention, summary) {
      var open = (ui.cards || {})[key] !== false;
      var tid = "se-sub-" + key + "-title";
      return (
        '<section aria-labelledby="' + tid + '" class="flex flex-col gap-6 rounded-xl border bg-white p-4 sm:p-6 dark:bg-white/5 ' +
        (attention ? "border-amber-500 ring-1 ring-amber-500/20 dark:border-amber-400/50 dark:ring-amber-400/10" : "border-gray-200 dark:border-white/10") + '">' +
        '<div class="flex items-center gap-4"><div class="flex min-w-0 flex-1 flex-col gap-x-6 gap-y-3 md:flex-row md:items-center"><div class="flex min-w-0 flex-col gap-0.5"><div class="flex flex-wrap items-center gap-x-3 gap-y-1"><h4 id="' + tid + '" class="text-base/6 font-semibold text-gray-900 dark:text-white">' + esc(title) + "</h4></div>" +
        '<p data-sub-desc class="text-sm/5 text-gray-500 dark:text-gray-400"' + (open ? "" : " hidden") + ">" + esc(text) + "</p></div>" +
        (summary ? '<div data-sub-sum class="min-w-0 flex-1"' + (open ? " hidden" : "") + ">" + summary + "</div>" : "") + "</div>" +
        '<button type="button" data-sub-card="' + key + '" aria-expanded="' + open + '" aria-controls="se-sub-' + key + '-body" class="group/exp shrink-0 cursor-pointer max-md:aria-[expanded=false]:self-start rounded-md text-gray-400 hover:text-gray-500 ' + FOCUS + ' dark:text-gray-500 dark:hover:text-gray-300"><span class="sr-only">' + (open ? "Collapse" : "Expand") + " " + esc(title) + "</span>" + ICON.expand + "</button></div>" +
        '<div id="se-sub-' + key + '-body"' + (open ? "" : " hidden") + ">" + body + "</div></section>"
      );
    }

    function renderStep1() {
      // Every add-on in the data order (Supply Chain, Merchant, Cross-Border): added ones in their added look, the rest "+".
      var added = SE.getAddons();
      var addons = (data.products || []).filter(function (p) { return p.kind === "addon"; });
      var content =
        (addons.length
          ? subSection("se-sub-more-title", "", "Take advantage of more payment capabilities and features", "You can opt in for additional capabilities below, or at a later date by accessing SMART Hub through your ERP or accounting software.",
            '<ul role="list" class="flex flex-wrap gap-4">' + addons.map(function (p) { return added[p.id] ? addedAddonRow(p) : addonRow(p); }).join("") + "</ul>")
          : "") +
        connectorsCard(); // Andrian 2026-12-04: the Configuration card is gone (Step 2 still reviews the tab)
      show("Submit", stepBody(1, "Hey, there is more!", "", content, "gap-14"),
        footer("", '<button type="button" data-sub-next class="' + BTN.primaryXl + ' sm:w-50">Next' + ICON.chevronRight + "</button>"), "wide");
    }

    /* ---------- Step 2: One Final Step ---------- */

    // SE/Connector/Element (Step 2, 28676:94348): gray-50 rounded-lg p-8, 24 duotone icon, 16 to the 16/24 semibold title + status.
    function connChip(icon, label, state) {
      return '<li class="flex items-center gap-4 rounded-lg bg-gray-50 p-2 dark:bg-white/5">' + icon + '<span class="text-base/6 font-semibold text-gray-900 dark:text-white">' + esc(label) + "</span>" + statusBadge(state) + "</li>";
    }

    function connStates() {
      var s = connState();
      var sw = !s.source ? "none" : s.source === "erp" && s.erp && s.erp.status !== "connected" ? "progress" : "connected";
      // A bank that needs action shows Action Required here too (as its Step 1 row), not In progress.
      var bank = !s.banks.length ? "none" : s.banks.some(function (x) { return x.status === "connected"; }) ? "connected" : s.banks.some(function (x) { return x.status === "action"; }) ? "action" : "progress";
      return { software: sw, bank: bank };
    }

    // SE/Submit/Modal/Review Info Drops (28676:94366): border gray-300 rounded-md shadow-xs, pl-16 pr-24 py-16, 16/24 regular
    // gray-700 title, badge (gray-100, px-10 py-2, 14/20 medium gray-800; green at 100%), 36 to the 20 minus. Expanded = the body
    // under a gray-200 rule.
    // Read-only summary row [label, value, missing?] (Step 2 accordions): missing = amber + warn icon + "--".
    function dlRow(r) {
      var miss = r[2] === undefined ? !r[1] : r[2];
      return '<div class="grid grid-cols-1 gap-0.5 rounded-sm px-2 py-1.5 sm:grid-cols-2 sm:gap-4"><dt class="type-label ' + (miss ? "flex items-center gap-1.5 text-amber-800 dark:text-amber-300" : "text-gray-900 dark:text-white") + '">' +
        (miss ? ICON.warnMini("size-4 shrink-0 text-amber-500 dark:text-amber-400") : "") + esc(r[0]) + '</dt><dd class="type-body break-words ' + (miss ? "text-amber-800 dark:text-amber-300" : "text-gray-700 dark:text-gray-300") + '">' + esc(r[1] || "--") + "</dd></div>";
    }

    // Every Step 2 accordion opens as the tab's own page header + form (Figma 28676:132706 / 28676:133867; Andrian 2026-12-04
    // "formular", then "if new tabs appear, make them like the rest, Business Information"): Business Information, Ownership,
    // Configuration and the add-on tabs (Financial, Business Plan, Transactional, any later one). The tab's [data-se-body] is
    // moved in (SmartEnroll.tabBody) and back when the step changes or the dialog closes, so values, validation, uploads and
    // storage are the tab's. Connectors has no row. The read-only summary + Edit is only the fallback without the shell API.
    var lent = {}; // tabId → the tab body while it sits in an accordion

    function isFormTab(id) {
      return id !== "connectors" && !!SE.tabBody;
    }

    // Next on Step 2 checks the tabs that have their own required-field validation (they flag fields on show-missing):
    // Business Information, Ownership and Transactional (SmartEnrollCrossBorder.validate). Configuration / Connectors never block
    // here (a Submit scenario without a bank leaves Configuration open on purpose); Financial and Business Plan have no
    // tab-level validation API (TODO(confirm)).
    // Financial + Business Plan block too (Andrian 2026-12-07).
    var STEP2_CHECKED = { "business-information": true, ownership: true, transactional: true, financial: true, "business-plan": true };

    // Yellow row + "Missing required information" only for a partly filled tab; 0 % and 100 % keep the gray-50 bar with a red /
    // green "N% complete" badge (Andrian 2026-12-04 screenshots).
    // Figma 28676:138062 (Andrian 2026-12-04 "1"): white header bar, gray "N% complete" for any incomplete tab, green at 100 %; no yellow row.
    function accTone() {
      return false;
    }

    function accItemClass(missing) {
      return "overflow-hidden rounded-md border shadow-xs " + (missing ? "border-yellow-300 dark:border-yellow-400/30" : "border-gray-300 dark:border-white/15") + " bg-white dark:bg-white/5";
    }

    function accHead(t) {
      var open = !!ui.open[t.id];
      var pct = percentOf(t.id);
      var missing = false;
      var pctBadge = missing
        ? badge("yellow", "Missing required information", ICON.warnMini("size-3"))
        : '<span class="inline-flex shrink-0 items-center rounded-sm px-2.5 py-0.5 text-sm/5 font-medium ' + (pct === 100 ? "bg-green-100 text-green-800 dark:bg-green-400/10 dark:text-green-400" : "bg-gray-100 text-gray-800 dark:bg-white/10 dark:text-gray-300") + '">' + pct + "% complete</span>";
      // Header bar = gray-50 (dark white/5), yellow while partly filled (Andrian 2026-12-04 screenshots).
      return (
        '<h4 data-sub-acc-head class="flex items-center pr-4 sm:pr-6 ' + (missing ? "bg-yellow-50 dark:bg-yellow-400/10" : "") + '">' +
        '<button type="button" data-sub-acc="' + esc(t.id) + '" aria-expanded="' + open + '" aria-controls="se-sub-acc-' + esc(t.id) + '" class="group/acc flex min-w-0 flex-1 cursor-pointer items-center gap-4 py-4 pl-4 text-left text-gray-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600 sm:gap-9 dark:text-gray-300 dark:focus-visible:outline-blue-400">' +
        '<span class="min-w-0 flex-1 break-words text-base/6 text-gray-700 dark:text-gray-300">' + esc(t.title) + "</span>" + pctBadge +
        '<span class="text-gray-500 group-hover/acc:text-gray-700 dark:text-gray-400 dark:group-hover/acc:text-gray-200">' + ICON.plus20 + ICON.minus20 + "</span></button></h4>"
      );
    }

    function accordion(t) {
      var open = !!ui.open[t.id];
      var missing = accTone(t);
      var body;
      if (isFormTab(t.id)) {
        // The tab's page header first (SmartEnroll.tabHeader: title, description, Invite people, info, divider, avatars, gray-200
        // rule — Andrian 2026-12-04 screenshots, Figma 28676:132706 draws none), then the form body with the tab panel's padding
        // (p-4 sm:p-6); the fieldset is disabled while read-only, like the shell's.
        body = '<div id="se-sub-acc-' + esc(t.id) + '"' + (open ? "" : " hidden") + ' class="border-t border-gray-200 dark:border-white/10">' +
          '<div data-sub-head="' + esc(t.id) + '"></div>' +
          '<fieldset data-sub-form="' + esc(t.id) + '" class="min-w-0 p-4 sm:p-6"><legend class="sr-only">' + esc(t.title) + "</legend></fieldset></div>";
      } else {
        // Figma's header has no Edit (its body is the editable form); a summary tab is read-only, so Edit (Link primary sm)
        // sits at the top right of the open body and jumps to the tab.
        body = '<div id="se-sub-acc-' + esc(t.id) + '"' + (open ? "" : " hidden") + ' class="flex items-start gap-4 border-t border-gray-200 p-2 sm:pr-4 dark:border-white/10">' +
          '<dl class="flex min-w-0 flex-1 flex-col gap-0.5">' + summaryRows(t.id).map(dlRow).join("") + "</dl>" +
          '<button type="button" data-sub-go="' + esc(t.id) + '" class="' + B("link", "sm") + ' mt-1 shrink-0">' + ICON.pencil + "Edit" + '<span class="sr-only"> ' + esc(t.title) + "</span></button></div>";
      }
      return '<li data-sub-acc-item="' + esc(t.id) + '" class="' + accItemClass(missing) + '">' + accHead(t) + body + "</li>";
    }

    /** Moves the tab's form into its open accordion. */
    function lend(id) {
      if (lent[id] || !isOpen()) return;
      var slot = dialog.querySelector('[data-sub-form="' + id + '"]');
      var body = slot && SE.tabBody(id);
      if (!body) return;
      slot.disabled = SE.isReadOnly(id); // per tab: an add-on added after submission stays editable here
      var headSlot = dialog.querySelector('[data-sub-head="' + id + '"]');
      if (headSlot && !headSlot.firstChild && SE.tabHeader) {
        var head = SE.tabHeader(id, 5);
        if (head) headSlot.appendChild(head);
      }
      slot.appendChild(body);
      lent[id] = body;
      watchLent();
    }

    /** Puts every lent form back in its tab panel (step change, dialog closed or replaced). */
    function giveBack() {
      Object.keys(lent).forEach(function (id) {
        var fs = document.querySelector("#se-panel-" + id + " [data-se-fieldset]");
        if (fs) fs.appendChild(lent[id]);
        delete lent[id];
      });
    }

    // OBModal has no close callback: give the forms back once the Submit dialog leaves or is removed (a stacked dialog over it
    // only parks it, the forms stay).
    var lentObserver = null;
    function watchLent() {
      if (lentObserver) return;
      lentObserver = new MutationObserver(function () {
        var ids = Object.keys(lent);
        if (!ids.length) return;
        var gone = ids.some(function (id) { var b = lent[id]; return !b.isConnected || !!b.closest("[data-leave]"); });
        if (gone) giveBack();
      });
      lentObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-leave"] });
    }

    /** Badges, amber border and fill follow the tab's progress while the user edits in Step 2. */
    function refreshAccHeads() {
      if (!isOpen() || ui.step !== 2 || ui.view !== "step") return;
      SE.getTabs().forEach(function (t) {
        var li = dialog.querySelector('[data-sub-acc-item="' + t.id + '"]');
        if (!li) return;
        var head = li.querySelector("[data-sub-acc-head]");
        var focused = head && head.contains(document.activeElement);
        li.className = accItemClass(accTone(t));
        if (head) head.outerHTML = accHead(t);
        if (focused) li.querySelector("[data-sub-acc]").focus({ preventScroll: true });
      });
    }

    /** Next on Step 2 after a Business Information / Ownership required field was emptied there: open it, flag the fields like
     *  the tab does, stay (else an incomplete application reached Confirm; the blocker only runs when Submit opens). */
    function step2Blocked() {
      var p = SE.getProgress().tabs || {};
      var miss = SE.getTabs().filter(function (t) {
        var c = p[t.id] || { required: 0, filled: 0 };
        return STEP2_CHECKED[t.id] && isFormTab(t.id) && c.required > 0 && c.filled < c.required;
      });
      if (!miss.length) return false;
      miss.forEach(function (t) {
        if (!ui.open[t.id]) {
          ui.open[t.id] = true;
          var btn = dialog.querySelector('[data-sub-acc="' + t.id + '"]');
          if (btn) btn.setAttribute("aria-expanded", "true");
          var region = document.getElementById("se-sub-acc-" + t.id);
          if (region) region.hidden = false;
          lend(t.id);
        }
        document.dispatchEvent(new CustomEvent("smart-enroll:show-missing", { detail: { tabId: t.id } }));
      });
      var first = dialog.querySelector('[data-sub-acc="' + miss[0].id + '"]');
      if (first) {
        first.focus({ preventScroll: true });
        first.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }
      return true;
    }

    // Product ids of smart-enroll.json (Merchant Services is "merchant": the old "merchant-services" key fell back to the Hub tile).
    var ADDON_ICON = { "ap-ar": "addon-ap-ar", "supply-chain": "addon-supply-chain", merchant: "addon-merchant", "cross-border": "addon-cross-border" };
    function addonIcon(p) {
      return ADDON_ICON[p.id] ? "../../assets/smart-enroll/" + ADDON_ICON[p.id] + ".svg?v=20261204" : "../../assets/illustrations/smart-hub-tile.svg?v=20261111";
    }

    // SE/Menu/Add-ons (added, 28676:94364): 296 wide, border gray-200 rounded-md p-10, 32 gradient add-on tile + 14/20 medium
    // gray-800 name (8 apart), bubble on the right.
    function productChip(p) {
      var icon = addonIcon(p);
      return '<li class="flex w-full items-center justify-between gap-2 rounded-md border border-gray-200 bg-white p-2.25 sm:w-74 dark:border-white/10 dark:bg-white/5"><span class="flex min-w-0 items-center gap-2">' +
        '<img src="' + icon + '" alt="" width="32" height="32" class="size-8 shrink-0" />' +
        '<span class="min-w-0 truncate text-sm/5 font-medium text-gray-800 dark:text-gray-200">' + esc(p.name) + "</span></span>" + bubble("se-sub-ptip-" + p.id, p) + "</li>";
    }

    function renderStep2() {
      var cs = connStates();
      var chips = '<ul role="list" class="flex flex-wrap gap-4">' + connChip(ICON.software24, "Accounting Software", cs.software) + connChip(ICON.bank24, "Bank Account", cs.bank) + "</ul>";
      var conns;
      if (!connComplete()) {
        var parts = [];
        if (cs.software !== "connected") parts.push('<strong class="font-semibold text-gray-900 dark:text-white">Accounting Software</strong>');
        if (cs.bank !== "connected") parts.push('<strong class="font-semibold text-gray-900 dark:text-white">Bank Account</strong>');
        // Other States 28676:95597: the warning header (with its rule) sits above the chips.
        conns = subSection("se-sub-conn-warn", "", "Your connections are incomplete",
          "Your " + parts.join(" and ") + (parts.length > 1 ? " are" : " is") + " not connected. You can't initiate payments from your accounts until you connect your accounting software and bank account.", chips);
      } else {
        conns = '<section aria-label="Connections">' + chips + "</section>";
      }
      var content = conns +
        subSection("se-sub-order-title", "", "Make sure everything is in order", "Below are the solutions and capabilities you're eligible for and the data you provided. Please review and make sure everything is accurate.",
          '<ul role="list" class="flex flex-wrap gap-4">' + addedProducts().map(productChip).join("") + "</ul>") +
        // No Connectors accordion (Andrian 2026-12-04: the connection chips above cover it; Figma has no Connectors row).
        '<ul role="list" class="flex flex-col gap-4" aria-label="Your information">' + SE.getTabs().filter(function (t) { return t.id !== "connectors"; }).map(accordion).join("") + "</ul>";
      var back = ui.skipped ? "" : '<button type="button" data-sub-back class="' + BTN.secondaryXl + ' w-full sm:w-50">' + ICON.chevronLeft + "Back</button>";
      show("Submit", stepBody(2, "One Final Step", "Confirm the information you provided.", content),
        footer(back, '<button type="button" data-sub-next class="' + BTN.primaryXl + ' sm:w-50">Next' + ICON.chevronRight + "</button>"), "wide");
      Object.keys(ui.open).forEach(function (id) { if (ui.open[id]) lend(id); });
    }

    /* ---------- Step 3: Authorized Signatory Attestation (R1 29621:11095, Andrian 2026-12-04: replaces v1 28676:95204) ---------- */

    // Radio card (merchant-services.js): label row flex-1 + optional action beside it; disabled = the Yes card once a
    // request is sent (29621:29689 draws it gray).
    function radioCard(value, label, extra, disabled) {
      var s = sub();
      var checked = s.choice === value;
      var row = disabled ? RADIO_ROW.replace("cursor-pointer", "cursor-not-allowed").replace(" hover:bg-gray-50", "").replace(" dark:hover:bg-white/5", "") : RADIO_ROW;
      return (
        '<div class="flex items-center overflow-hidden rounded-lg border border-gray-200 bg-white has-checked:bg-gray-50 dark:border-white/10 dark:bg-gray-900 dark:has-checked:bg-white/5">' +
        '<label class="' + row + '">' +
        '<input type="radio" name="se-sub-signer" value="' + value + '" data-sub-signer' + (checked ? " checked" : "") + (disabled ? " disabled" : "") + ' class="' + RADIO + '">' +
        '<span class="type-label ' + (disabled ? "text-gray-400 dark:text-gray-500" : "text-default") + '">' + esc(label) + "</span></label>" + (extra || "") + "</div>"
      );
    }

    // Accept the terms list (29621:11486 / 29621:12222): same width as the radio cards, border gray-200 rounded-lg, rows p-14
    // split by gray-200 rules; 12/16 medium gray-700 text with the document name in blue-600; Review = Button/Link Primary xs
    // until the document was opened, then the row's checkbox.
    var CONSENT_LIST = "divide-y divide-gray-200 rounded-lg border border-gray-200 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-white/5";
    var CONSENT_TEXT = "text-xs/4 font-medium text-gray-700 dark:text-gray-300";
    function termsRows(s) {
      return TERMS.map(function (t) {
        var cid = "se-sub-agree-" + t.id;
        var reviewed = s.reviewed && s.reviewed[t.id];
        var link = '<a href="' + esc(t.href) + '" target="_blank" rel="noopener noreferrer" data-sub-review="' + t.id + '" class="rounded-sm text-blue-600 hover:text-blue-700' + FOCUS + ' dark:text-blue-400 dark:hover:text-blue-300">' + esc(t.label) + '<span class="sr-only"> (opens in a new tab)</span></a>';
        var text = "Agree and consent to the " + link + " for SMART Suite.";
        var right = reviewed
          ? '<input type="checkbox" id="' + cid + '" data-sub-agree="' + t.id + '"' + (s.agreed && s.agreed[t.id] ? " checked" : "") + " />"
          : '<a href="' + esc(t.href) + '" target="_blank" rel="noopener noreferrer" data-sub-review="' + t.id + '" class="' + B("link", "xs") + ' shrink-0">Review<span class="sr-only"> the ' + esc(t.label) + " (opens in a new tab)</span></a>";
        // min-h-11 (44, Figma): the row keeps its height whether it ends in Review (20 high) or the checkbox.
        return '<li class="flex min-h-11 items-center justify-between gap-6 px-3.5 py-2">' +
          (reviewed ? '<label for="' + cid + '" class="flex-1 ' + CONSENT_TEXT + '">' + text + "</label>" : '<p class="flex-1 ' + CONSENT_TEXT + '">' + text + "</p>") + right + "</li>";
      }).join("");
    }

    // Next (submits): Yes with details on file + both documents agreed. The DDA consent of v1 is gone (29621:11095).
    function canConfirm(s) {
      return s.choice === "yes" && !!s.details && TERMS.every(function (t) { return s.agreed && s.agreed[t.id]; });
    }

    // "Request sent to an authorized signer" (29621:29689): emerald-50, 1px emerald-200, rounded-md, p-16, 12 to the text;
    // outline check-circle; 14/20 semibold gray-900 title + 14/20 gray-500 text (4 apart). Figma's text names a client line
    // of credit: the neutral copy accepted by the product owner 2026-11-25 stays. The demo email link stays (prototype only).
    function sentBox(r) {
      return '<div role="status" class="flex max-w-154 gap-3 rounded-md border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-400/20 dark:bg-emerald-400/10">' +
        ICON.checkCircleOutline +
        '<div class="flex min-w-0 flex-col items-start gap-1"><p class="text-sm/5 font-semibold text-gray-900 dark:text-white">Request sent to an authorized signer</p>' +
        '<p class="text-sm/5 text-gray-500 dark:text-gray-400"><span class="font-medium text-gray-900 dark:text-white">' + esc(fullName(r.signer)) + "</span> will receive an email with a secure link to review and consent to this application. We'll submit it for approval as soon as they sign.</p>" +
        emailLink(r) + "</div></div>";
    }

    // 29621:11292 (not answered) · 29621:11486 / 11773 / 12222 (Yes: Accept the terms) · 29621:29689 (No: request sent).
    // Title + attestation = the step title; 20 to the question; cards 8 apart (616); Yes with details → 24, full-width rule,
    // 24, "Accept the terms" (18/24 medium + 14/20 gray-500), 16, terms list (616), 12, "Must review…" (12/16 gray-500).
    function renderStep3() {
      var s = sub();
      var r = s.choice === "no" ? request() : null;
      var sent = !!(r && r.status === "pending");
      var yes = s.choice === "yes" && !!s.details;
      var yesExtra = yes
        ? '<button type="button" data-sub-edit-details class="' + LINK + ' mr-4 shrink-0">' + ICON.pencil + "Edit Details</button>"
        : "";
      var terms = yes
        ? RULE +
          '<section aria-labelledby="se-sub-terms-title" class="flex min-w-0 flex-col gap-4">' +
          sectionTitle("se-sub-terms-title", "Accept the terms", "Please confirm that you consent to the terms and conditions by checking the boxes and signing below.") +
          '<div class="flex max-w-154 flex-col gap-3"><ul role="list" class="' + CONSENT_LIST + '">' + termsRows(s) + "</ul>" +
          '<p class="flex gap-1 text-xs/4 text-gray-500 dark:text-gray-400">' + ICON.info.replace("mt-0.5 ", "") + "Must review Terms and Conditions and Privacy Policy before proceeding to the next step.</p></div></section>"
        : "";
      var content =
        '<fieldset class="flex max-w-154 min-w-0 flex-col gap-2"><legend class="mb-2 type-label text-gray-900 dark:text-white">Are you authorized to sign?</legend>' +
        radioCard("yes", "Yes, I am authorized to sign", yesExtra, sent) +
        radioCard("no", "No, send to an authorized signer") +
        "</fieldset>" + (sent ? sentBox(r) : "") + terms;
      show("Submit", stepBody(3, "Authorized Signatory Attestation", "By signing and consenting to this application, I authorize Transcard and its agents to investigate and access the business and credit information, as well as records of the company, for purposes related to payment initiation and integrated banking services.", content, "gap-6", "gap-5"), footer(
        '<button type="button" data-sub-back class="' + BTN.secondaryXl + ' w-full sm:w-50">' + ICON.chevronLeft + "Back</button>",
        sent
          // 29621:29689: once the request is sent the primary action is Close.
          ? '<button type="button" data-ob-modal-close class="' + BTN.primaryXl + ' sm:w-50">Close</button>'
          : '<button type="button" data-sub-confirm class="' + BTN.primaryXl + ' sm:w-50"' + (canConfirm(s) ? "" : " disabled") + ">Next</button>"
      ), "mid");
    }

    /* ---------- Step 3 sub-dialogs over Submit (29991:56308 draws "Provide additional details" on top of Step 3) ---------- */

    var subDlg = null; // the stacked details / signer dialog, else null
    var subSilent = false; // closed by a step switch: don't redraw Step 3 behind it
    var subFocus = null; // what gets focus on Step 3 once it closed

    // Modal header of the 512 sub-dialogs (Figma 29621:29289): 18/24 medium title, X.
    // 512 wide, full content height (Andrian 2026-12-04: "no scroll inside — scroll on the whole screen"): a tall dialog
    // scrolls in OBModal's own fixed overflow-y-auto layer (frame py-6 → 24 above and below), header and footer move with
    // the content; the page and the Submit dialog behind stay put (html overflow hidden, layer overscroll-contain).
    var SUB_PANEL = PANEL + " " + SIZES.narrow;

    function subHeader(title) {
      return '<div class="flex items-center gap-x-6 border-b border-gray-200 px-4 py-3 sm:min-h-16 sm:pr-4 sm:pl-6 dark:border-white/10">' +
        '<h2 id="se-sub-sub-title" class="min-w-0 flex-1 truncate text-lg/6 font-medium text-gray-900 dark:text-white">' + esc(title) + "</h2>" +
        '<span class="flex size-10 shrink-0 items-center justify-center max-sm:-mr-2">' + M().closeButton("data-ob-modal-close", "shrink-0") + "</span></div>";
    }

    // Opens a details / signer dialog ON TOP of Submit (OBModal stack). However it closes (Cancel, X, Esc, backdrop, Save,
    // Send) Step 3 is drawn again from the saved answers, so a cancelled Yes / No goes back to the previous answer.
    function openSub(title, body, foot, focusSel) {
      var bd = M().open(body, "se-sub-sub-title", { stack: true, bare: true, header: subHeader(title), footer: foot, panelClass: SUB_PANEL });
      subDlg = bd.querySelector("[data-ob-modal-dialog]");
      subFocus = null;
      bindEvents(bd);
      var mine = subDlg;
      var observer = new MutationObserver(function () {
        if (bd.isConnected && !bd.hasAttribute("aria-hidden")) return;
        observer.disconnect();
        if (govUpload) { govUpload.destroy(); govUpload = null; }
        if (subDlg !== mine) return;
        subDlg = null;
        ui.view = "step";
        if (subSilent) { subSilent = false; return; }
        if (isOpen() && ui.step === 3) { renderStep3(); focusAfter(subFocus || "[data-sub-signer]:checked, [data-sub-signer]"); }
      });
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-hidden"] });
      var target = subDlg.querySelector(focusSel);
      if (target) setTimeout(function () { target.focus({ preventScroll: true }); }, 30);
    }

    function closeSub(focusSel) {
      if (!subDlg) return;
      subFocus = focusSel || null;
      M().close();
    }

    /* ---------- Step 3 sub-view: Provide additional details (v2 29991:55520, in place of a second dialog) ---------- */

    // Country = Business Information's list and labels (Andrian 2026-12-04 overrides Figma 29991:56308 "USA / Canada /
    // Mexico"): Canada, United Kingdom…, United States…; State / Province, City / Zip labels and phone follow the Country as
    // in BI (business-information.js SmartEnrollBIAddress: US states, Canadian provinces, UK = no State field).
    function geo() { return window.SmartEnrollBIAddress; }
    function countryOf(v) { return geo() ? geo().countryCode(v) : "US"; }
    function countryOptions() {
      return (geo() ? geo().countries : []).map(function (c) { return { value: c.value, label: c.label, icon: window.SEFlag(c.flag), title: true }; });
    }
    function stateOptions(code) {
      var list = geo() ? geo().statesFor(code) : null;
      return list ? list.map(function (x) { return { value: x, label: x }; }) : null;
    }
    function geoLabel(key, fallback, code) { return geo() ? geo().label(key, fallback, code) : fallback; }
    // Nationality = the Ownership select (Andrian 2026-12-04 screenshot overrides the Figma 29991:56308 text field "American"):
    // every country with its flag, same list as Ownership (ownership.js SmartEnrollNationality); an older free-text answer
    // ("American") maps to its country, anything unknown shows the placeholder.
    function nat() { return window.SmartEnrollNationality; }
    function nationalityOptions() {
      return (nat() ? nat().countries : []).map(function (c) { return { value: c.value, label: c.label, icon: nat().flag(c), title: true }; });
    }
    // ID / ID Number / ID Issuing Country (Figma 29991:56044, replaces "Government ID Number") = the Ownership fields:
    // same ID type list and labels (SmartEnrollNationality.idTypes: no SSN when the Address Country is UK / Canada) and
    // every country with its flag for the issuing country.
    function idTypeOptions(code) {
      return (nat() && nat().idTypes ? nat().idTypes(code) : []).map(function (t) { return { value: t.value, label: t.label }; });
    }
    function idTypeHtml(d) {
      var opts = idTypeOptions(d.country);
      if (opts.every(function (o) { return o.value !== d.idType; })) d.idType = "";
      return selectField("se-sub-idType", "ID", d.idType, opts, "Select ID type");
    }

    function selectField(id, label, value, options, placeholder) {
      var opts = options.map(function (o) {
        return '<el-option value="' + esc(o.value) + '" class="' + OPTION + '"><span class="flex min-w-0 items-center gap-2">' + (o.icon || "") +
          '<span class="block truncate font-medium group-aria-selected/option:font-semibold"' + (o.title ? ' title="' + esc(o.label) + '"' : "") + ">" + esc(o.label) + "</span></span>" + ICON.checkSelected + "</el-option>";
      }).join("");
      return (
        '<div class="flex flex-col gap-1"><label for="' + id + '" class="' + F().LABEL + '">' + esc(label) + "</label>" +
        '<el-select id="' + id + '-select" data-sub-select="' + id + '" name="' + id + '"' + (value ? ' value="' + esc(value) + '"' : "") + ' class="block">' +
        '<button type="button" id="' + id + '" aria-invalid="false" aria-describedby="' + id + '-error" class="' + SELECT_TRIGGER + '">' +
        '<el-selectedcontent class="col-start-1 row-start-1 flex min-w-0 items-center gap-2 pr-6 text-gray-900 dark:text-white">' +
        (value ? "" : '<span class="truncate text-gray-400 dark:text-gray-500">' + esc(placeholder || "Select") + "</span>") + "</el-selectedcontent>" + ICON.selector + "</button>" +
        '<el-options anchor="bottom start" popover class="' + OPTIONS + '">' + opts + "</el-options></el-select>" + errorLine(id) + "</div>"
      );
    }

    function group(title, html) {
      // Figma 29991:56044: 1px inside stroke, p-16, head px-16 → a ring (takes no width) keeps fields 432 in a 464 card.
      return '<section class="shrink-0 overflow-hidden rounded-lg ring-1 ring-gray-200 dark:ring-white/10">' +
        '<h4 class="border-b border-gray-200 bg-gray-50 px-4 py-2 type-title-small text-default dark:border-white/10 dark:bg-white/5">' + esc(title) + "</h4>" +
        '<div class="flex flex-col gap-4 p-4">' + html + "</div></section>";
    }

    var DETAIL_FIELDS = [
      { key: "fullName", label: "Full Name" }, { key: "dob", label: "Date of Birth" }, { key: "nationality", label: "Nationality", select: true },
      { key: "idType", label: "ID", select: true }, { key: "idNumber", label: "ID Number" },
      { key: "idCountry", label: "ID Issuing Country", select: true }, { key: "country", label: "Country", select: true },
      { key: "address1", label: "Address Line 1" }, { key: "city", label: "City" }, { key: "state", label: "State / Province", select: true },
      { key: "zip", label: "Zip / Postal Code" }, { key: "phone", label: "Phone Number" },
    ];

    function renderDetails() {
      var a = applicant();
      var saved = sub().details;
      // A new answer starts with Nationality = United States (Figma 29991:56044, Ownership `initial: "US"`); saved ones keep theirs.
      details = JSON.parse(JSON.stringify(saved || { fullName: a.name, dob: "", nationality: "US", idType: "", idNumber: "", idCountry: "", govId: [], country: "US", address1: "", address2: "", city: "", state: "", zip: "", phone: a.phone }));
      details.country = countryOf(details.country); // older answers could hold MX (the Figma list)
      if (nat()) details.nationality = nat().code(details.nationality); // older answers: free text ("American")
      if (details.govIdNumber && !details.idNumber) details.idNumber = details.govIdNumber; // older answers: "Government ID Number"
      delete details.govIdNumber;
      if (nat()) details.idCountry = nat().code(details.idCountry);
      var body =
        // No inner scroller: the whole dialog scrolls in its OBModal layer (SUB_PANEL).
        '<form id="se-sub-details" novalidate class="flex flex-col gap-4 px-4 py-5 sm:px-6">' +
        group("Personal Details",
          textField({ id: "se-sub-fullName", label: "Full Name", value: details.fullName, placeholder: "e.g. Johnny Anderson", autocomplete: "name" }) +
          textField({ id: "se-sub-dob", label: "Date of Birth", value: details.dob, placeholder: "MM-DD-YYYY", inputmode: "numeric", maxlength: 10, autocomplete: "bday", calendar: true }) +
          (nat()
            ? selectField("se-sub-nationality", "Nationality", details.nationality, nationalityOptions(), "Select nationality")
            : textField({ id: "se-sub-nationality", label: "Nationality", value: details.nationality, placeholder: "e.g. American" })) +
          '<div data-sub-idtype class="flex flex-col">' + idTypeHtml(details) + "</div>" +
          textField({ id: "se-sub-idNumber", label: "ID Number", value: details.idNumber, placeholder: "Enter ID number", autocomplete: "off" }) +
          selectField("se-sub-idCountry", "ID Issuing Country", details.idCountry, nationalityOptions(), "Select country") +
          '<div class="flex flex-col gap-1"><p id="se-sub-govid-label" class="flex items-baseline gap-2"><span class="' + F().LABEL + '">Upload Government ID</span><span class="' + F().HELPER + '">Passport, DL</span></p>' +
          '<div data-sub-govid></div></div>') +
        group("Address",
          selectField("se-sub-country", "Country", details.country, countryOptions()) +
          textField({ id: "se-sub-address1", label: "Address Line 1", value: details.address1, autocomplete: "address-line1" }) +
          textField({ id: "se-sub-address2", label: "Address Line 2", value: details.address2, optional: true, autocomplete: "address-line2" }) +
          '<div data-sub-geo class="flex flex-col gap-4">' + geoHtml(details) + "</div>") +
        group("Contact",
          textField({ id: "se-sub-phone", label: "Phone Number", value: details.phone, placeholder: geo() ? geo().phonePlaceholder(details.country) : "+1 (000) 000-0000", type: "tel", autocomplete: "tel", icon: ICON.phone })) +
        "</form>";
      openSub("Provide additional details", body, footer("",
        '<button type="button" data-sub-details-cancel class="' + BTN.secondaryXl + '">Cancel</button>' +
        '<button type="submit" form="se-sub-details" class="' + BTN.primaryXl + '">Save</button>'
      ), "#se-sub-fullName");
      // Date of Birth calendar = the Ownership one (SEDatePicker: no date after today, MM-DD-YYYY typing still works; a pick
      // writes the value + input). TODO(confirm) a minimum age. The card is a top-layer popover inside the field, so the
      // stacked dialog never clips it; Esc closes only the card (guardSelectEsc).
      var dob = document.getElementById("se-sub-dob");
      if (window.SEDatePicker && dob) {
        window.SEDatePicker.attach(dob, { button: dob.parentElement.querySelector("[data-sub-cal]") });
        if (dob._sedp) dob._sedp.addEventListener("toggle", function (e) { if (e.newState === "closed") dobLeave(dob); });
      }
      var mount = subDlg.querySelector("[data-sub-govid]");
      if (window.FileUpload && mount) {
        govUpload = window.FileUpload.mount(mount, {
          id: "se-sub-govid", name: "govId", label: "Upload Government ID", title: "Government ID", compact: true, accept: ".pdf,.doc,.docx", acceptLabel: "PDF or DOCS file up to 10MB", maxSizeMb: 10,
          files: details.govId || [],
          onChange: function (files) { details.govId = files; if (files.length) govUpload.setError(null); },
        });
      }
    }

    // City + State / Province + Zip for the Country (BI rule): US / Canada = State list next to Zip; UK = no State field,
    // "City / Town", "Postcode". Redrawn in place when the Country changes (geoChanged).
    function geoHtml(d) {
      var states = stateOptions(d.country);
      if (states && states.every(function (o) { return o.value !== d.state; })) d.state = "";
      var zip = textField({ id: "se-sub-zip", label: geoLabel("zip", "Zip / Postal Code", d.country), value: d.zip, autocomplete: "postal-code" });
      return textField({ id: "se-sub-city", label: geoLabel("city", "City", d.country), value: d.city, autocomplete: "address-level2" }) +
        (states
          ? '<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">' + selectField("se-sub-state", "State / Province", d.state, states, "Select") + zip + "</div>"
          : zip);
    }

    function geoChanged() {
      var box = subDlg && subDlg.querySelector("[data-sub-geo]");
      if (!box) return;
      readDetails();
      if (!stateOptions(details.country)) details.state = "";
      box.innerHTML = geoHtml(details);
      var phone = detailInput("phone");
      if (phone && geo()) phone.placeholder = geo().phonePlaceholder(details.country);
      // ID type list follows the Country (Ownership rule): redraw only when the list changes (UK / Canada = no SSN).
      var idBox = subDlg.querySelector("[data-sub-idtype]");
      var idTrigger = detailInput("idType");
      if (idBox && idBox.querySelectorAll("el-option").length !== idTypeOptions(details.country).length) {
        var idErr = idTrigger && idTrigger.getAttribute("aria-invalid") === "true";
        idBox.innerHTML = idTypeHtml(details);
        if (idErr && !details.idType) validateDetail(DETAIL_FIELDS.filter(function (x) { return x.key === "idType"; })[0]);
      }
    }

    // Field + calendar button + calendar card are one unit: no "required" error while picking; validated once focus left
    // the unit with the card closed (ownership.js).
    function dobLeave(input) {
      setTimeout(function () {
        var unit = input.parentElement;
        if (!input.isConnected || (input._sedp && input._sedp.matches(":popover-open")) || unit.contains(document.activeElement)) return;
        validateDetail(DETAIL_FIELDS.filter(function (x) { return x.key === "dob"; })[0]);
      }, 0);
    }

    function detailInput(key) { return document.getElementById("se-sub-" + key); }

    function readDetails() {
      DETAIL_FIELDS.concat([{ key: "address2" }]).forEach(function (f) {
        if (f.select) {
          var sel = document.querySelector('[data-sub-select="se-sub-' + f.key + '"]');
          details[f.key] = sel ? sel.value || "" : "";
        } else {
          var el = detailInput(f.key);
          if (el) details[f.key] = el.value.trim();
        }
      });
      details.govId = govUpload ? govUpload.getFiles() : details.govId;
    }

    function validateDetail(f) {
      var el = detailInput(f.key);
      if (!el) return true; // UK: no State field
      if (f.key === "city" || f.key === "zip") f = { key: f.key, label: geoLabel(f.key, f.label, details.country) };
      var v = f.select ? (document.querySelector('[data-sub-select="se-sub-' + f.key + '"]') || {}).value : el.value.trim();
      var msg = v ? "" : f.label + " is required.";
      if (!msg && f.key === "dob" && !/^\d{2}-\d{2}-\d{4}$/.test(v)) msg = "Enter the date as MM-DD-YYYY.";
      return setFieldError(el, msg);
    }

    function saveDetails() {
      readDetails();
      var ok = DETAIL_FIELDS.map(validateDetail).every(Boolean);
      if (!details.govId || !details.govId.length) {
        if (govUpload) govUpload.setError("Government ID is required.");
        ok = false;
      }
      if (!ok) {
        var bad = document.querySelector('#se-sub-details [aria-invalid="true"]');
        if (bad) M().revealField(bad, document.getElementById(bad.id + "-error"));
        return;
      }
      var s = sub();
      s.choice = "yes";
      s.details = details;
      saveSub(s);
      closeSub('[data-sub-signer][value="yes"]'); // Step 3 redraws with Yes + Accept the terms
    }

    function focusAfter(sel) {
      setTimeout(function () { var el = dialog && dialog.querySelector(sel); if (el) el.focus({ preventScroll: true }); }, 40);
    }

    /* ---------- Step 3 sub-view: Send to an authorized signatory (merchant-services.js signer form) ---------- */

    function renderSigner() {
      var body =
        // Figma 29621:29291: four fields only, pt-16 pb-24 px-24, 16 apart.
        '<form id="se-sub-signer-form" novalidate class="flex flex-col gap-4 px-4 pt-4 pb-6 sm:px-6">' +
        textField({ id: "se-sub-signer-first", label: "First Name", autocomplete: "off" }) +
        textField({ id: "se-sub-signer-last", label: "Last Name", autocomplete: "off" }) +
        textField({ id: "se-sub-signer-email", label: "Email", type: "email", autocomplete: "off" }) +
        textField({ id: "se-sub-signer-note", label: "Note", textarea: true }) +
        "</form>";
      openSub("Send to an authorized signatory", body, footer("",
        '<button type="button" data-sub-signer-cancel class="' + BTN.secondaryXl + '">Cancel</button>' +
        '<button type="submit" form="se-sub-signer-form" data-sub-send class="' + BTN.primaryXl + '">Send</button>'
      ), "#se-sub-signer-first");
    }

    function signerValidate(input) {
      var v = input.value.trim();
      if (input.id === "se-sub-signer-email") {
        return setFieldError(input, !v ? "Email is required." : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? "" : "Enter a valid email address.");
      }
      return setFieldError(input, v ? "" : (input.id === "se-sub-signer-first" ? "First Name" : "Last Name") + " is required.");
    }

    function token() {
      var a = new Uint8Array(12);
      (window.crypto || {}).getRandomValues ? window.crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.floor(Math.random() * 256); });
      return Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
    }

    function sendRequest() {
      var form = document.getElementById("se-sub-signer-form");
      var inputs = ["first", "last", "email"].map(function (k) { return form.querySelector("#se-sub-signer-" + k); });
      var ok = inputs.map(signerValidate).every(Boolean);
      if (!ok) {
        var bad = inputs.filter(function (i) { return i.getAttribute("aria-invalid") === "true"; })[0];
        if (bad) M().revealField(bad, document.getElementById(bad.id + "-error"));
        return;
      }
      var send = subDlg.querySelector("[data-sub-send]");
      var backdrop = subDlg.closest("[data-ob-modal]");
      backdrop.setAttribute("data-busy", "");
      send.disabled = true;
      send.innerHTML = ICON.spinner + "Sending…";
      var a = applicant();
      var b = business();
      var rec = {
        token: token(),
        businessId: bizId(),
        businessName: b.legalName || b.name,
        signer: { firstName: inputs[0].value.trim(), lastName: inputs[1].value.trim(), email: inputs[2].value.trim() },
        note: form.querySelector("#se-sub-signer-note").value.trim(),
        requestedBy: { name: a.name, role: a.role, email: a.email },
        sentAt: new Date().toISOString(),
        summary: summarySnapshot(),
        status: "pending",
      };
      setTimeout(function () {
        var s = readSign();
        // One open request per business: an older pending one is voided (its link expires).
        Object.keys(s.requests).forEach(function (k) {
          var r = s.requests[k];
          if (r.businessId === rec.businessId && r.status === "pending") r.status = "void";
        });
        s.requests[rec.token] = rec;
        writeSign(s);
        var st = sub();
        st.choice = "no";
        saveSub(st);
        backdrop.removeAttribute("data-busy");
        renderWaiting();
        gateNext();
        closeSub('[data-sub-signer][value="no"]'); // Step 3 redraws with No + Request sent
      }, 900);
    }

    function emailLink(r, cls) {
      return '<a data-sub-email-link href="sign.html?token=' + encodeURIComponent(r.token) + '&amp;view=email" target="_blank" rel="noopener" class="' + (cls || LINK) + '">Open the email (demo)' + ICON.externalLink + '<span class="sr-only">(opens in a new tab)</span></a>';
    }

    /* ---------- Step 4: Your information has been received! ---------- */

    // Step 4 (28676:94932): centred in the body, 24 apart: 44 solid check-circle emerald-500, 24/32 bold gray-800 title,
    // 14/20 gray-600 text (680 wide), Button/Link Secondary XL "Go back to onboarding" with the 20 chevron.
    function renderStep4() {
      var body =
        '<div class="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto p-4 sm:p-6"><div class="flex flex-col items-center gap-6 py-6 text-center">' +
        ICON.checkCircle("size-11 text-emerald-500 dark:text-emerald-400") +
        '<h3 id="se-sub-step-title" tabindex="-1" class="text-2xl/8 font-bold text-gray-800 focus:outline-hidden dark:text-white">Your information has been received!</h3>' +
        "<p class=\"max-w-170 text-sm/5 text-gray-600 dark:text-gray-400\">The data you provided has been securely transferred to the relevant department. If there'll be additional queries, we'll contact you via the email and phone you provided. Please check back in to view the status of your application.</p>" +
        '<button type="button" data-ob-modal-close class="' + B("linkSecondary", "xl") + '">' + ICON.chevronLeft + "Go back to onboarding</button></div></div>";
      show("Submit", body, footer("", '<button type="button" data-ob-modal-close class="' + BTN.primaryXl + ' sm:w-50">Done</button>'), "mid");
    }

    function submitSelf() {
      var s = sub();
      s.submittedAt = new Date().toISOString();
      saveSub(s);
      ui.step = 4;
      renderStep4();
      SE.setStatus("pending-approval", { submitted: true }); // in place: no reload, Step 4 stays until Done
    }

    /* ---------- dialog events ---------- */

    function goStep(n) {
      ui.step = n;
      ui.view = "step";
      if (n === 1) renderStep1();
      else if (n === 2) renderStep2();
      else if (n === 3) renderStep3();
      else renderStep4();
    }

    function bindDialog(backdrop) {
      backdrop.setAttribute("data-sub-bound", "");
      bindEvents(backdrop);
      // OBModal has no close callback: drop the upload widget and re-render the waiting box when the dialog leaves.
      var observer = new MutationObserver(function () {
        if (backdrop.isConnected && !backdrop.hasAttribute("aria-hidden")) return;
        observer.disconnect();
        if (govUpload) { govUpload.destroy(); govUpload = null; }
        dialog = null;
      });
      observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-hidden"] });
    }

    // Delegated events of the Submit dialog and of its stacked details / signer dialogs.
    function bindEvents(backdrop) {
      guardSelectEsc(backdrop);
      backdrop.addEventListener("click", function (e) {
        var t = e.target;
        if (!t.closest) return;
        var el;
        if (t.closest("[data-sub-next]")) { if (!(ui.step === 2 && step2Blocked())) goStep(ui.step + 1); return; }
        if (t.closest("[data-sub-back]")) { goStep(ui.step - 1); return; }
        if ((el = t.closest("[data-sub-go]"))) { goTo(el.getAttribute("data-sub-go"), el.getAttribute("data-sub-focus")); return; }
        if ((el = t.closest("[data-sub-addon-remove]"))) {
          // In place (no discard dialog: OBModal is one dialog at a time; TODO(confirm) whether Step 1 needs that warning).
          var rid = el.getAttribute("data-sub-addon-remove");
          SE.removeAddon(rid, { confirm: false });
          renderStep1();
          var plus = document.querySelector('[data-sub-addon="' + rid + '"]');
          if (plus) { plus.focus(); setTimeout(function () { plus.focus(); }, 60); }
          return;
        }
        if ((el = t.closest("[data-sub-addon]"))) {
          var id = el.getAttribute("data-sub-addon");
          var p = (data.products || []).filter(function (x) { return x.id === id; })[0];
          M().close();
          SE.addAddon(id);
          if (p && p.tabs && p.tabs[0]) SE.goToTab(p.tabs[0]);
          return;
        }
        if ((el = t.closest("[data-sub-card]"))) {
          var ck = el.getAttribute("data-sub-card");
          var on = el.getAttribute("aria-expanded") !== "true";
          (ui.cards = ui.cards || {})[ck] = on;
          el.setAttribute("aria-expanded", String(on));
          var sr = el.querySelector(".sr-only");
          sr.textContent = sr.textContent.replace(/^(Collapse|Expand)/, on ? "Collapse" : "Expand");
          document.getElementById("se-sub-" + ck + "-body").hidden = !on;
          var head = el.parentElement;
          var desc = head.querySelector("[data-sub-desc]");
          var sum = head.querySelector("[data-sub-sum]");
          if (desc) desc.hidden = !on;
          if (sum) sum.hidden = on;
          return;
        }
        if ((el = t.closest("[data-sub-acc]"))) {
          var tid = el.getAttribute("data-sub-acc");
          ui.open[tid] = !ui.open[tid];
          el.setAttribute("aria-expanded", String(ui.open[tid]));
          document.getElementById("se-sub-acc-" + tid).hidden = !ui.open[tid];
          if (ui.open[tid]) lend(tid);
          return;
        }
        if ((el = t.closest("[data-sub-review]"))) {
          // The document opens in a new tab (Figma v2 29621:11705); the row then shows its checkbox.
          var rid = el.getAttribute("data-sub-review");
          var s = sub();
          if (!(s.reviewed || {})[rid]) {
            s.reviewed = s.reviewed || {};
            s.reviewed[rid] = true;
            saveSub(s);
            setTimeout(function () { renderStep3(); focusAfter("#se-sub-agree-" + rid); }, 0);
          }
          return;
        }
        if (t.closest("[data-sub-edit-details]")) { ui.view = "details"; renderDetails(); return; }
        if (t.closest("[data-sub-details-cancel]") || t.closest("[data-sub-signer-cancel]")) { closeSub(); return; }
        if (t.closest("[data-sub-confirm]")) {
          if (canConfirm(sub())) submitSelf();
          return;
        }
      });

      backdrop.addEventListener("change", function (e) {
        var t = e.target;
        if (t.matches("[data-sub-signer]")) {
          if (t.value === "yes") {
            if (sub().details) { var s = sub(); s.choice = "yes"; saveSub(s); renderStep3(); focusAfter('[data-sub-signer][value="yes"]'); }
            else { ui.view = "details"; renderDetails(); }
          } else {
            ui.view = "signer";
            renderSigner();
          }
          return;
        }
        if (t.matches("[data-sub-agree]")) {
          var st = sub();
          st.agreed = st.agreed || {};
          st.agreed[t.getAttribute("data-sub-agree")] = t.checked;
          saveSub(st);
          var c = dialog.querySelector("[data-sub-confirm]");
          if (c) c.disabled = !canConfirm(st);
          return;
        }
        if (t.matches("el-select[data-sub-select]")) {
          var trigger = document.getElementById(t.getAttribute("data-sub-select"));
          if (trigger && t.value) setFieldError(trigger, "");
          if (t.getAttribute("data-sub-select") === "se-sub-country") geoChanged();
        }
      });

      backdrop.addEventListener("submit", function (e) {
        e.preventDefault();
        if (e.target.id === "se-sub-details") saveDetails();
        if (e.target.id === "se-sub-signer-form") sendRequest();
      });

      backdrop.addEventListener("input", function (e) {
        var t = e.target;
        if (t.id === "se-sub-dob") {
          var d = t.value.replace(/\D/g, "").slice(0, 8);
          t.value = d.length > 4 ? d.slice(0, 2) + "-" + d.slice(2, 4) + "-" + d.slice(4) : d.length > 2 ? d.slice(0, 2) + "-" + d.slice(2) : d;
        }
        if (t.getAttribute("aria-invalid") !== "true") return;
        if (/^se-sub-signer-(first|last|email)$/.test(t.id)) signerValidate(t);
        else {
          var f = DETAIL_FIELDS.filter(function (x) { return "se-sub-" + x.key === t.id; })[0];
          if (f) validateDetail(f);
        }
      });

      backdrop.addEventListener("focusout", function (e) {
        var t = e.target;
        var dobEl = document.getElementById("se-sub-dob");
        if (dobEl && dobEl.parentElement.contains(t) && t !== dobEl) { dobLeave(dobEl); return; } // calendar button / card
        if (t.id === "se-sub-dob") { dobLeave(t); return; }
        if (!t.id || t.tagName !== "INPUT") return;
        if (/^se-sub-signer-(first|last|email)$/.test(t.id)) { signerValidate(t); return; }
        var f = DETAIL_FIELDS.filter(function (x) { return "se-sub-" + x.key === t.id && !x.select; })[0];
        if (f) validateDetail(f);
      });

    }

    // Esc inside an open el-select list closes the list only (connectors.js guardSelectEsc).
    function guardSelectEsc(backdrop) {
      var listOpen = false;
      backdrop.addEventListener("keydown", function (event) {
        if (event.key !== "Escape") return;
        // An open select list or info panel (el-popover) takes Esc first; the Submit dialog stays.
        listOpen = Array.prototype.some.call(backdrop.querySelectorAll("el-options, el-popover, [popover]"), function (o) {
          try { return o.matches(":popover-open"); } catch (e) { return false; }
        });
      }, true);
      backdrop.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && listOpen) event.stopPropagation();
      });
      // Enter on a closed select (Nationality, ID, ID Issuing Country, Country, State in the details form): el-select would submit the form (Save).
      // Open the list instead, as ArrowDown does (date-picker.js does the same for Month / Year).
      backdrop.addEventListener("keydown", function (event) {
        var t = event.target;
        if (event.key !== "Enter" || !t.matches || !t.matches("el-select > button") || t.getAttribute("aria-expanded") === "true") return;
        event.preventDefault();
        event.stopPropagation();
        t.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", code: "ArrowDown", bubbles: true, cancelable: true }));
      }, true);
    }

    /* ---------- entry ---------- */

    function open() {
      if ((SE.isReadOnly() && !unsubmitted()) || SE.getRole() === "contributor") return;
      if (waiting()) {
        var r = request();
        toast("Waiting for " + fullName(r.signer) + " to sign the application.", "info");
        return;
      }
      var missing = missingTabs();
      if (missing.length) { openBlocker(missing); return; }
      ui = { step: 1, view: "step", open: {}, cards: {}, skipped: false };
      if (step1Needed()) goStep(1);
      else { ui.skipped = true; goStep(2); }
    }

    /* ---------- Submit scenario (demo bar, shell SmartEnroll.submitDemo(); Andrian 2026-12-04) ---------- */

    // Opens the modal in a scenario's state. 1–3 skip the waiting toast (Request sent is Step 3 with the open request);
    // 4 renders "received" (the shell seeded Pending Approval as a real submission).
    // A scenario never asks the real readiness check (missingTabs reads progress the tab scripts may still report from the
    // user's own data, e.g. the open Configuration tab re-rendering on connectors-change): Step N always shows Step N, and
    // only "blocker" shows the blocker (Andrian 2026-12-04 bug: Step 1 "Not connected" sometimes opened the blocker).
    function openAt(at) {
      if (at === "blocker") {
        var own = SE.getTabs().filter(function (t) { return t.id === "ownership"; })[0];
        var list = own ? [{ id: own.id, title: own.title }] : missingTabs();
        if (list.length) { openBlocker(list); return; }
        open();
        return;
      }
      if (at === "waiting") {
        M().close();
        var tabs = SE.getTabs();
        if (tabs.length) SE.goToTab(tabs[tabs.length - 1].id); // Next Step there shows the waiting gate
        gateNext();
        open(); // toast "Waiting for … to sign the application."
        return;
      }
      var n = +at;
      ui = { step: n, view: "step", open: {}, cards: {}, skipped: !step1Needed() };
      goStep(n === 1 && ui.skipped ? 2 : n);
    }

    // Fresh scenario: this business's signer state is replaced (the shell restores se_sign_v1 / se_submission_v1 on My data).
    function seedDemo(sp) {
      var s = readSign();
      Object.keys(s.requests).forEach(function (k) { if (s.requests[k].businessId === bizId()) delete s.requests[k]; });
      var a = applicant();
      var st = { choice: null, details: null, dda: false, reviewed: {}, agreed: {} };
      if (sp.signer === "other") {
        var host = String(business().email || "").split("@")[1] || "example.com";
        var b = business();
        var rec = {
          token: token(), businessId: bizId(), businessName: b.legalName || b.name,
          signer: { firstName: "Michelle", lastName: "Jackson", email: "michelle.jackson@" + host },
          note: "Please review and sign by Friday.", requestedBy: { name: a.name, role: a.role, email: a.email },
          sentAt: new Date().toISOString(), summary: summarySnapshot(), status: "pending",
        };
        s.requests[rec.token] = rec;
        st.choice = "no";
      } else if (sp.signer !== "ask") { // ask = "Are you authorized to sign?" not answered yet
        st.choice = "yes";
        st.details = {
          fullName: a.name, dob: "04-12-1980", nationality: "US", idType: "drivers-license", idNumber: "X1234567", idCountry: "US",
          govId: [{ name: "passport.pdf", size: 245760, type: "PDF" }], country: "US", address1: "120 Harbor View Drive", address2: "",
          city: "Portland", state: "Oregon", zip: "97209", phone: a.phone,
        };
        if (sp.at === "4") st.submittedAt = new Date().toISOString();
      }
      writeSign(s);
      saveSub(st);
    }

    function applyDemo() {
      var d = SE.submitDemo && SE.submitDemo();
      if (!d) return;
      // A reload inside a scenario (not Waiting) shows its dialog again: the scenario ends when that dialog closes.
      if (!d.fresh) { if (d.spec.at !== "waiting") setTimeout(function () { openAt(d.spec.at); }, 500); return; }
      seedDemo(d.spec);
      refresh();
      // Like ?submit=open: once the tabs have reported their progress.
      setTimeout(function () { openAt(d.spec.at); }, 500);
    }

    /* ---------- waiting for the signer (left panel) + Next Step gate ---------- */

    function waitingReason() {
      var r = request();
      return r ? "Waiting for " + fullName(r.signer) + " to sign the application" : "";
    }

    function renderWaiting() {
      var anchor = document.querySelector("[data-se-status-box]");
      if (!anchor) return;
      var box = document.querySelector("[data-se-signer-box]");
      if (!box) {
        box = document.createElement("div");
        box.setAttribute("data-se-signer-box", "");
        anchor.insertAdjacentElement("afterend", box);
      }
      if (!waiting()) { box.className = "hidden"; box.innerHTML = ""; return; }
      var r = request();
      // Shell status box markup (amber tone + dashed ring). Label "Waiting for signature" is TODO(confirm): not drawn.
      box.className = "flex gap-2 rounded-md bg-amber-50 p-3 dark:bg-amber-400/10";
      box.innerHTML =
        ICON.dashed("mt-0.5 size-5 shrink-0 text-amber-500 dark:text-amber-400") +
        '<div class="flex min-w-0 flex-col gap-1 text-amber-700 dark:text-amber-300">' +
        '<p class="type-label">Waiting for signature</p>' +
        '<p class="type-body">We sent the application to <span class="font-medium">' + esc(fullName(r.signer)) + '</span> (<span class="break-all">' + esc(r.signer.email) + "</span>) on " + esc(stamp(r.sentAt)) +
        ". We'll submit it for approval as soon as they sign. You can keep editing in the meantime.</p>" +
        '<div class="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1">' +
        '<button type="button" data-sub-resend class="' + LINK + '">Resend</button>' + emailLink(r) +
        "</div></div>";
    }

    function gateNext() {
      var btn = document.querySelector("[data-se-next]");
      if (!btn || SE.getRole() === "contributor") return;
      var tabs = SE.getTabs();
      var last = tabs.length && tabs[tabs.length - 1].id === SE.getActiveTab();
      if (last && waiting()) {
        btn.setAttribute("aria-disabled", "true");
        btn.setAttribute("data-tooltip", waitingReason());
      } else if (btn.getAttribute("data-tooltip") && btn.getAttribute("data-tooltip").indexOf("Waiting for ") === 0) {
        btn.setAttribute("aria-disabled", "false");
        btn.removeAttribute("data-tooltip");
      }
    }

    /** A signer finished (this tab or another): the application goes to Pending Approval once. */
    function applySigned() {
      var r = request();
      if (!r || r.status !== "signed" || r.applied) return;
      var s = readSign();
      s.requests[r.token].applied = true;
      writeSign(s);
      if (editable()) {
        if (isOpen()) M().close();
        SE.setStatus("pending-approval");
        toast(r.signedBy + " signed the application. It's now pending approval.");
      }
    }

    /** Demo (Submit scenario widget, Andrian 2026-12-04 — not product UI): void this business's pending signer request; Submit
     *  starts again from Step 1. */
    function cancelRequest() {
      var cs = readSign();
      var cr = request();
      if (!cr || cr.status !== "pending") return false;
      cs.requests[cr.token].status = "void";
      writeSign(cs);
      var subs = readJson("sessionStorage", SUB_KEY) || {};
      delete subs[bizId()];
      writeJson("sessionStorage", SUB_KEY, subs);
      refresh();
      // Submit open on the "Request sent" box: redraw Step 3 so the question starts again (Andrian 2026-12-04 "restart").
      if (isOpen() && ui.view === "step" && ui.step === 3) { renderStep3(); focusAfter("[data-sub-signer]"); }
      toast("Signature request to " + cr.signer.email + " cancelled.");
      return true;
    }

    function refresh() {
      applySigned();
      renderWaiting();
      gateNext();
    }

    document.addEventListener("click", function (e) {
      var t = e.target;
      if (!t.closest) return;
      if (t.closest("[data-sub-resend]")) {
        var s = readSign();
        var r = request();
        if (!r) return;
        s.requests[r.token].sentAt = new Date().toISOString();
        writeSign(s);
        renderWaiting();
        toast("Email sent again to " + r.signer.email + ".");
        var again = document.querySelector("[data-sub-resend]");
        if (again) again.focus();
      }
    });

    window.addEventListener("storage", function (e) { if (e.key === SIGN_KEY && data) refresh(); });

    SE.on("submit", function (detail, event) {
      event.preventDefault();
      if (data) open();
    });
    SE.on("progress", function () { if (data) refreshAccHeads(); });
    ["tab-change", "status-change", "addon-change", "business-change", "readonly-change"].forEach(function (n) {
      SE.on(n, function () { if (data) { renderWaiting(); gateNext(); } });
    });

    Promise.all([SE.ready, window.DataSource.load(CONNECTORS_DATA).catch(function () { return null; })]).then(function (res) {
      data = res[0];
      conn = res[1];
      refresh();
      applyDemo();
      // Demo / QA: ?submit=open opens the Submit flow once the tabs have reported their progress.
      var demo = new URLSearchParams(window.location.search).get("submit");
      if (demo === "open") setTimeout(open, 400);
    });

    // A Connectors flow finished over Step 1 (stacked dialog): redraw only the Connectors card (columns, badges, amber
    // border), no scroll / focus jump; the shell keeps a Submit scenario's Connectors choice in step (submitConnFollow).
    document.addEventListener("smart-enroll:connectors-change", function () {
      if (!data || !isOpen() || ui.step !== 1) return;
      var body = dialog.querySelector("#se-sub-conn-body");
      var card = body && body.closest("section");
      if (card) card.outerHTML = connectorsCard();
    });

    window.SmartEnrollSubmission = {
      open: function () { if (data) open(); },
      openAt: function (at) { if (data) openAt(String(at)); },
      /** Submit scenario applied in place (shell): this business's signer state for spec, then the dialog in that state. */
      demo: function (spec) {
        if (!data) return;
        if (!spec) {
          // My data: Submit on the user's own application, in the same dialog (closed when it can't open on it).
          refresh();
          if (!liveDialog()) return;
          if (!editable() || waiting() || SE.getRole() === "contributor") { if (liveDialog()) M().close(); }
          open();
          return;
        }
        seedDemo(spec);
        refresh();
        openAt(spec.at);
      },
      waiting: function () { return data ? waiting() : false; },
      cancelRequest: function () { return data ? cancelRequest() : false; },
      missingTabs: function () { return data ? missingTabs() : []; },
      request: function () { return data ? request() : null; },
      reset: function () {
        var s = readSign();
        Object.keys(s.requests).forEach(function (k) { if (s.requests[k].businessId === bizId()) delete s.requests[k]; });
        writeSign(s);
        var all = readJson("sessionStorage", SUB_KEY) || {};
        delete all[bizId()];
        writeJson("sessionStorage", SUB_KEY, all);
        refresh();
      },
    };
  }

  function boot() {
    if (document.body && document.body.hasAttribute("data-se-sign")) initSignPage();
    else if (window.SmartEnroll) initApplication();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
