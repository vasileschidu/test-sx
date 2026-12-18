---
name: sd-design-rules
description: Shared design and workflow rules for the SMART Disburse (SD) onboarding prototype and its Figma file. Load before any SD work in Figma or in the sandbox, and before QA comparisons. Single source of truth for breakpoints, sizes, layout and working rules.
---

# SMART Disburse: shared rules

These rules are shared by the `sd-figma`, `sd-sandbox`, `sd-qa` and `sd-flow-mapper` agents, and by the suite agents (`proto-engineer`, `figma-designer`, `ui-qa-code`, `ui-qa-figma`) whenever they work on SD. **On SMART Disburse they override** the suite skills `components` and `design-system` and `CLAUDE.md` where those disagree; elsewhere in the suite they don't apply. If you learn a new rule or the
user changes one, update **this file** (not the agent files) and say so in your report.

Repo-wide rules still apply: `PROJECT_RULES.md` (code) and `wiki/AGENTS.md` (wiki, confidentiality,
humans approve all changes).

## Sources of truth

| Question | Source |
|---|---|
| How it looks | Figma file **[LAUNCHED] Default Flow** `4WZgq8XswZFkHcI6bzOIiK`, page **Multi-Party Flow** `867:9754` |
| How it behaves (flow, which button opens what) | Code in `src/pages/onboarding/` and `src/scripts/onboarding-*.js`, `review-documents.js`, `card-created.js`, … |
| Figma vs code disagree | **Do not pick one.** Report the discrepancy and ask the user. |

Demo data on every screen: Rachel Morris, $5,000.00, Horizon Inc., BP-01003. It is sample data, not a client.

## Breakpoints

- **Mobile** ≤ 767px (`max-md:`), **Tablet** 768–1023px (`md:` … `max-lg:`), **Desktop** ≥ 1024px (`lg:`).
- The page layout (left menu) switches at `lg`. Below 1024, content is capped at 640px and centred
  (`onboarding-sidebar.js`), so the content is 608px with `px-4`.
- **Welcome on tablet uses the desktop card** (505×624, desktop waves, larger type, 256px CTA). This is a user decision.

## Components and sizes

- **Buttons (General/Button):** 56px tall in SD, even though the design system's largest is 44. Labels are `text-base/font-medium` (Medium, not Semi Bold).
- **Disabled General/Button:** opacity 40%. Secondary: border gray-300, text gray-500, fill `#ebebeb` (renders `#f7f7f7`). Primary: blue gradient at 40%.
- **Bordered secondary buttons stay 56:** a 1px border on top of `py-4` makes 58. Use `py-[15px]` or `h-14` (`OBModal` buttons carry `h-14`). Pages that read `payableContext` must render after `SDOnboardingContext.bootstrap()` resolves, or they race (payment-closed showed $0.00).
- **Inputs:** SMART System "Text Field [New]" with all states. In code use `window.OBField` (`onboarding-field.js`), never hand-written input classes.
- **Closed screens** (revoked, expired, declined, disputed, no longer available) use the **Tokens** card style: left-aligned card, Reason/Details box, "Need assistance?" contact card with copy icons, language selector.
- **Modals:** dialog modals (illustration + title + buttons) have the X on the LEFT. Modals with a title bar (Review and agree, document viewer) have it on the RIGHT.
- **Modal structure (user, 2026-11-03, final): Tailwind Plus pattern — the WHOLE modal scrolls.** Nothing inside the
  modal is pinned: X, content and buttons scroll together. Replaces the earlier "fixed header/footer, Content scrolls"
  version (rejected the same day).
  - **Figma (FINAL, user-built reference 2026-11-03: `EXAMPLE – Modal scroll reference (Catalyst-style)` `1545:94795`, since deleted; live reference with the identical structure: 4.12 desktop `959:25701`):**
    ```
    Modal & Background  absolute, STRETCH/STRETCH, VERTICAL, CENTER/CENTER, padding 0 top/bottom, 16 sides,
                        fill #000 @75% + background blur 5, clipsContent, overflowDirection VERTICAL  ← the only scroll
    └─ Modal Wrapper    transparent auto-layout, HUG width + height, padding 24 top/bottom, no clip
       └─ Modal         the white card: FIXED width (512; phone 343), HUG height, NO maxHeight,
                        clip (rounded corners), no scroll → Header / Content / Footer, all HUG, original look
    ```
    The wrapper's 24/24 is the gap above and below. Keep the backdrop CENTER: in the editor a tall modal shows
    spilling above the frame (negative y), but the prototype scrolls it top to bottom correctly (user-tested). Fits →
    centred; doesn't fit → the whole modal scrolls with 24 at both ends, like Catalyst and the sandbox. Do not put the
    scroll inside the Modal (previous version, replaced) and do not top-align the backdrop.
    **Exception (user-built on 6.6 desktop `1170:9894`, 2026-11-03): Review and agree (6.6/6.7, 7.12/7.13, 8.14/8.15,
    9.5/9.6) and the Document viewer (3.3/3.7/3.8/3.9) scroll ONLY inside the card**: `Modal & Background` (CENTER,
    padding **16 all round**, #000 @75% + blur 5, no clip, no scroll) > `Modal` (FIXED width, height **FILL, no maxHeight**:
    full height, 16 from every frame edge, since 2026-11-09), clip, no scroll, with the inner "Agreement (scroll)" /
    "Viewer" FILL + vertical scroll. No Modal Wrapper.
  - **Code:** `OBModal.open(body, labelledBy, { header, footer, bare, panelClass })`. The backdrop `[data-ob-modal]` is
    `fixed inset-0 overflow-y-auto`; `[data-ob-modal-frame]` is `flex min-h-full items-center justify-center px-4 py-6`;
    the panel keeps its natural height. Dialogs whose design has an inner scroller (Review and agree, document viewer)
    are full height: `panelClass` `relative flex h-[calc(100dvh-2rem)] w-full max-w-[1048px] flex-col overflow-hidden`,
    the frame's `px-4 py-6` swapped for `p-4` (16 on every side), and a `min-h-0 flex-1` body root
    (`onboarding-consents.js` openReview, `review-documents.js` openViewer; commit 0343e34). Open with `dialog.focus({ preventScroll: true })`, or the backdrop jumps and the 24 top gap is lost.
    Popups inside a dialog (Decline reason list) are `fixed`: the backdrop's blur makes it their containing block and it
    scrolls, so add `backdrop.scrollTop` to the top. A footer submit button needs `form="<id>"`. On a failed submit use
    `OBModal.revealField(field, errorEl)` so the error message scrolls into view too (sd-qa, 2026-11-03).

## Decisions from the full QA sweep (user, 2026-10-26)

- **Gap above the primary CTA is 56 at every breakpoint.** Done in Figma (2026-10-26): forms use Content `itemSpacing 56`; summary screens (Title/Groups/Consents/Footer) keep 40 between blocks and use Footer `paddingTop 16`. Fixed-height mobile frames grew by 16.
- The receipt date may wrap to two lines on Submitted screens ("… AM (ET)"). Leave it as is.
- On tablet, the Submitted / Card Created **action buttons are 608** wide (the full tablet content width). The receipt paper itself stays 302, as in Figma (t).
- Verification-failure revoke uses the Tokens "Request no longer available – Revoked" screen (`payment-closed.html`). The old centred `revoked.html` is retired.
- "See allocations log" on Change Allocation shows **only after a change exists** (code: `mp.log.length > 1`). Figma states before any change hide it.
- Choose Payment Method chips (Message / Expiration / Full details): **phone hugs** (103/110/114, centred); **tablet and desktop are FILL, equal** (197 / 180 each). Code: `md:flex-1`. (Corrected 2026-10-26 after the Figma (t) frame was re-checked.)
- The Dispute Message textarea is **88** tall.
- **Dispute Total Amount path removed (user, 2026-11-05).** Current Allocation has ONE CTA, "Accept and Continue", for every party. Figma: the Dispute button, the 4.7 confirmation modal and the whole "Dispute" subsection of section 4 (4.2.0 form, 4.2.1 thank you, 4.2.2 errors) were deleted; one-button layout = "4.2 Other party view" (phone/tablet frames 80 shorter than the old two-button ones, desktop CTA bottom-anchored). Don't re-add a Dispute button.
- **Decline Payment in multi-party → revoked, not disputed (user, 2026-11-09).** Decline Payment leads to `declined.html` ("access has been revoked") in every flow. Nothing in the UI leads to the "Disputed" closed screen any more (Figma `875:15636`, `875:15681`, t `1374:95688`; code `dispute.html`, `disputePage`, `OBFlow.dispute`): known orphan, don't report it in QA and don't wire Decline to it. The demo Scenario's Payment option is **Declined** (was "Disputed by primary party"): it stores an example decline and opens `declined.html`; confirming the real Decline dialog in multi-party sets the same state (`OBFlow.decline()`, `OBFlow.closedUrl()`). The 4.1.2 (m) missing Comment row vs sandbox is accepted (the comment design lives in "4.1 – Others accepted (with comment)").
- **Titles are Regular + Semi Bold** (e.g. "Let's make sure **it's you!**"), consistent across steps.
- The Payment Amount card has **no shadow**.
- Disabled secondary button: keep the gray rule above (#ebebeb at 40%). Figma frames showing white are wrong.
- Title block gaps: forms (General/Title) title → subtitle **16**; summary screens ("One Final Step") **10**. Summaries on phone/tablet: 40 between amount block, groups and consents (desktop 36). "I want my money faster!" sits 24 below the amount card.
- Client contact card (closed screens, Contact Us modal): value rows are 20 tall (text-sm/leading-5).
- Modal primary buttons (Submit, OK, Send and Continue…) use the **gradient** primary style, as in Figma. They do not use flat blue. Code: `OBModal.PRIMARY_BUTTON` (`onboarding-modal.js`): gradient 153°, no glow, disabled 40%. The document viewer Next/Done stays a small flat button (Figma 3.3).
- A bank-verification failure goes to the Tokens revoked screen. The reason reads "Exhausted attempts to verify bank account by Rachel Morris", with a matching Figma screen in section 8.
- Figma row gaps of 240 (where mobile frames grew by 16) are accepted; don't re-layout just for that.
- **Button corner radius is 6** for every SD General/Button (primary, secondary, page, modal, md size), in Figma and code (`rounded-md`). The user changed this from 8 to 6 on 2026-10-26 (6 = design-system default). The "Change" pill keeps its pill radius.
- **No glow on buttons anywhere.** Remove the 0 16 24 rgba(55,115,255,.16) shadow from primary buttons in code and Figma (Figma: override effects locally on instances, don't change the library) (user, 2026-10-26).
- "Review and agree" dialog: **Cancel and Accept are General/Button size md** (secondary + primary), in Figma and code (user, 2026-10-26).
  Spec (Figma, 2026-10-26): h32, padding 6/10, gap 4, radius 6, label Inter Medium 14/20, hug width. Primary: gradient #3773FF→#2254CA, white text, no shadow; disabled = 40% opacity. Secondary: white fill, 1px inside stroke #D1D5DB, text #374151, shadow 0 1 2 rgba(0,0,0,.05). No icons. Footer gap 10 between them.
- **Primary buttons have no shadow at all** (gradient, flat blue, red; page, modal and pill). Only bordered secondaries keep shadow-xs (user, 2026-10-26).
  Code: `OBModal.BUTTON` = secondary base (with shadow-xs), `OBModal.BUTTON_BASE` = filled primaries (no shadow), `OBModal.PRIMARY_BUTTON_MD` / `SECONDARY_BUTTON_MD` = size md (Review and agree).
- The **56 gap above the CTA also applies to Change Allocation and Dispute** (multi-party), at every breakpoint (user, 2026-10-26). Figma: Spacer fixed 24 (16+24+16). Phone frames hug so the gap is exactly 56. Tablet/desktop 4.1 frames keep the CTA bottom-anchored, so the gap is at least 56 (user, 2026-10-26).
- 8.13 Bank Summary title stays all Semi Bold, as in Figma (user, 2026-10-26).
- Secondary buttons keep the design-system 0 1 2 rgba(0,0,0,.05) shadow (it is not the glow). The "Change" pill in the Current Allocation card keeps its pill radius (user, 2026-10-26).
- Change Allocation (m) frames: the gap above the CTA is exactly 56, matching code (user, 2026-10-26).
- **Disabled secondary buttons have no shadow**, and the Review and agree md Cancel has no shadow, as in Figma/library (user, 2026-10-26). Enabled 56px secondaries keep the 0 1 2 shadow. Code: `disabled:shadow-none`; `SECONDARY_BUTTON_MD` has no shadow.
- Don't change library components (SMART System) for SD-only fixes. Override locally in the SD file.

## Dark mode (SD, 2026-11-09)

Dark mode came from main (Vasile, `theme-init.js`, `?theme=dark|light`, class-based `dark:` variant). Every SD change ships light + dark (CLAUDE.md). Light must stay pixel-identical when fixing dark: keep the light classes/hex and **add** a `dark:` twin; check light with `sd-regression --local --visual`.

- **Dark twins used in SD:** `text-[#111827]`→`dark:text-white`, `#374151`→`dark:text-gray-300`, `#6b7280`→`dark:text-gray-400`, `#2563eb`→`dark:text-blue-400`, `bg-[#f9fafb]`/`bg-white` (inner boxes)→`dark:bg-white/5`, borders `#e5e7eb`/`#d1d5db`→`dark:border-white/10`. Dialog panels `bg-white`→`dark:bg-gray-900` + `dark:ring-white/10`. Every hover/focus gets its dark twin (`dark:hover:bg-white/10`, `dark:focus-visible:outline-blue-400`).
- **SVG assets made for a white page break in dark:** a check cut out of a blue circle shows the page (looks black); a pale `#BFDBFE` halo glows; near-white grey lines glare; a white band shows. Fix = keep the `<img>` with `dark:hidden` and add a CSS element `hidden dark:block` (dots/bullets: blue-500, current `ring-4 ring-blue-500/30`, pending `bg-white/20`; separators: `border-white/15`), or a `-dark.svg` asset (receipt edge: page-colour bites, white/10 outline, no fill over an already white/5 body).
- **Translucent dark inputs (`bg-white/5`) show anything tucked under them** (e.g. the routing note with `-mt-2`): give the input wrapper the page colour underneath (`dark:bg-gray-900`).
- The routing note is a shade darker than the input in dark (`gray-950/25`), mirroring light (gray-50 tray under a white input) (user, 2026-11-09).
- Canvas ink can't use classes: read the theme from a rendered element (signature: title colour white → `#ffffff`, else `#111827`).
- Review and agree on SD summaries: `documentScroll: true` + `scrollToEnd: true` (one click to the end; SX keeps a page per click). Figma (light only) matches since 2026-11-09: the whole Body scrolls (`Agreement (scroll)` = transparent p-24 scroller), the grey box `Agreement` hugs the full document, and the not-at-end frames carry `Fade` (h128, white 0→100 %) + `Scroll down` (48 round, gray-100, 2px white inside stroke, shadow/md, heroicons-mini/arrow-down 24 gray-700, ON_CLICK → the at-end frame). No dark frames yet.
  Since 2026-11-09 (user) the Review and agree card is **full height, 16 from every frame edge** (sandbox `h-[calc(100dvh-2rem)]`): `Modal & Background` padding 16 all round, `Modal` FILL with no maxHeight (375×812 → 343×780, 768×1024 → 736×992, desktop 1048×992). The document viewer keeps 24 + maxHeight 752. The Terms text in Figma = `src/data/sd-virtual-card.json` agreements[0] (24 items; `## ` headings sit in a "Heading (pt-2)" frame with paddingTop 8, matching `agreementHtml`).
- QA in dark: `qa:hover --dark` flags the sidebar / Contact Us / labels as `dark-low-contrast` (1.2) because it reads the container's colour, not the text's. Known false positives (same count before and after a change), not a reason to edit. Compare before/after with a worktree on another port (`SX_BASE=http://127.0.0.1:8898`).
- `revoked.html` is a redirect stub to `payment-closed.html`; it needs no theme.

## Dialog spacing (sd-sandbox, 2026-11-09)

- Message dialogs (4.5 How it works…): "Learn more" sits 8 below the body text (no extra `mt-2`), Actions 24 below, Content padding 0/36/36/36.
- Faster dialog (8.17/8.18, 9.8/9.9): 512 wide at every breakpoint, title 16 below the X row, options 60 tall (`border-2` + `py-[18px] px-[14px]`), card 428.
- VC "How this works" (6.4 / 6.2.2): header 65 (`px-4 py-3` around the 32 close button), body copy is Figma 13 px auto line height → `text-[13px] leading-4`, 16 px labels `leading-5`, text gap 10. Bullets in Figma are inline "•  " text with no hanging indent → `list-inside list-disc` (no `pl-*`), or the phone list wraps one line more.
- Fixed-height Figma phone frames (e.g. 1.0 (m) Verification, 830) bottom-anchor the CTA block: compare at the frame height (`--h 830`), not 812, before calling a Δ≈18 a bug.

## UK flow (`?flow=uk`, sd-sandbox, 2026-12-09)

- Gate every UK difference on `OBFlow.isUK()` and `src/data/sd-uk-*.json`; US Default / Multi-Party must stay pixel-identical
  (`sd-regression` snapshot/compare = 0 changed). Never change shared onboarding-* files for UK: the UK-only sidebar/footer
  changes (no E-Sign link, FCA line, GB flag) are post-processed by `onboarding-uk.js`, loaded after `onboarding-flow.js`.
- UK follows the US structure wherever US has a component (Andrian 2026-12-09): same steps (no "Provide Signature"
  step; signing = the US OBSign dialog from Summary), same viewer, mobile header, dialogs, amount card, chips. Only UK-only
  screens follow the UK Figma; where a Figma fix would change a shared component, keep the US look and say so.
- Stricter (Andrian, later 2026-12-09): **every UK page = the US page** (structure, layout, styling, behaviour, copy
  sentences, row labels, cards, prefill, error wording and punctuation, no preselection). Only data, currency, address
  fields, phone/postcode/NIN formats, the FCA line, the GB flag and no E-Sign differ. Examples: welcome/questionary use the
  US sentence with £; summary/receipt rows Full Name · Sort Code · Account Number | Billing Address (2 lines) · DOB ·
  NIN "ending in …" | Contact Info; country "United Kingdom" (short, like "United States"); phone `+44 7912 345656`
  (like `+1 (512) 555-0182`). Compare UK vs US with the walk + diff tools (pairs of JSON boxes), not only against Figma.
- Masked values in a sentence must not be wider than the US one, or the line wraps differently (verify phone at 1280).
- UK bank Account Number / Re-Enter = **exactly 8 digits** (Andrian 2026-12-12): `maxlength="8"` + digits-only slice,
  error "Account number must be 8 digits" (`sd-uk-bank.json` messages.accountInvalid, TODO(confirm) copy). US stays 1–17.
- Headless UK renders: `--seed index.html?flow=uk` sometimes doesn't stick (seen at 1280: the US page rendered, "3-17
  Digit Account #"). Put `?flow=uk` on the target URL too and check `OBFlow.isUK()` in the `--eval` before trusting a result.
- Headless renders default to dark: add `?theme=light` (or `&theme=dark`) to every render URL for a known theme.
- No real client names: UK Figma's insurer name is replaced by the demo client (Horizon Inc.).
- UK client contact = `sd-uk-client-contact.json`, swapped in by `onboarding-uk.js` overriding `OBModal.loadContact`
  (every page that shows the contact must load onboarding-uk.js after onboarding-modal.js, incl. declined.html).
- **US must not change at all** (Andrian 2026-12-09), not even bug fixes or load timing: every fix found while doing UK
  is gated on `OBFlow.isUK()` (or lives in onboarding-uk.js). Keep the US code path byte-identical: `UK ? newPath : <HEAD code>`,
  not a merged `Promise.all([…, UK ? x : null])`. Only exception agreed: fonts `display=block` on all SD pages.
  Done = `sd-regression --local --visual` 0 changed (re-run flagged shots against a fresh HEAD worktree: the first
  "before" run is often flaky — serif font, missing header).
- Layout jumps on load: the Tailwind CDN builds classes of JS-inserted markup a frame late, so anything JS renders
  above the h1 (substeps) needs its box from the first paint — in UK via static CSS from onboarding-uk.js
  (`[data-ob-substeps]{min-height:38px}` ≥ lg); UK-only layout must be set synchronously (static CSS), never after a fetch.
- An `sr-only` span in a link needs a positioned ancestor (`relative`), or it extends the document under the h-screen
  shell (bank-summary Edit links: fixed for UK only; the US keeps the stray scroll).
- UK FCA line on phone/tablet hangs below the footer (absolute, out of flow), so CTAs keep the US y.
- UK closed screens (payment-closed / declined, no footer): onboarding-uk.js `closed()` inserts the footer's FCA `<p>` (same
  classes) after `[data-ob-language]`; static CSS `[data-uk-fca="closed"]` = centred, max-width 24rem, margin-top -16 (card
  gap-8 → 16 under the pill). Measured 343×28 at 375, 384×28 at 768+ (sd-sandbox 2026-12-11).
- UK documents are separate PDFs (`documents/uk-*.pdf`, A4, UK content), printed from HTML with headless Chrome
  (`--print-to-pdf --no-pdf-header-footer`); the US PDFs are never edited. Same type sizes as the US PDFs (10pt body).
- **UK Virtual Card (TCDM-5306, sd-sandbox 2026-12-10):** UK-only pieces live in `sd-uk-vcard.js` (`window.SDUkVCard`
  is `null` outside UK) + `src/data/sd-uk-virtual-card.json`; the US pages that need them load `onboarding-uk.js` and
  `sd-uk-vcard.js` (inert in US). Shared SD scripts take **opt-ins** whose default output is byte-identical
  (`OBVirtualCardHow.open(data, opts)`: `sampleExp`, `wallet:false`, `terms`, `currency`, `generic`). Payee type = `?payee=business|individual` on any UK page, stored in `payableContext.payeeType`.
- Canada-layout titled cards: title 16 from the card top (`pt-4`, not the US `pt-6`), title→first label 53 and label
  rhythm 80, as Figma 16574:29343.
- The bottom sheet is phone-only (`max-md:`, < 768): add `max-md:items-end max-md:px-0 max-md:pb-0` to
  `[data-ob-modal-frame]` and `max-md:max-w-none max-md:rounded-b-none` to the panel after `OBModal.open`.
- CoP in SD reuses `SXUkBank.cop.start/run` (sx-uk-bank.js) unchanged: `start({ fieldsEl, nextBtn, paymentHref,
  onVerified })` once, `run({ holder, type, sortCode, account })` on Next. start() mounts the SX "Demo: CoP outcome" bar: SD removes it right after (`#sxuk-cop-demo`, Andrian 2026-12-10); outcome via `?cop=` only; without it bank-details.js resets `sx-uk-cop` to match.
- CoP info tooltips (sd-sandbox 2026-12-11): sx-uk-bank.js is SMART Exchange's, never edit it (Andrian: "Nu ne băgăm în SX"); SD-side fixes go in SD-only files loaded by bank-details.html. `sd-uk-cop-tip.js` + `src/styles/sd-uk-cop-tip.css` clamp the tooltips to 2rem from both viewport edges (375 → x 32, w 311) and move the arrow (::before, via `--sd-cop-tip-arrow`) back over the (i); wider screens keep the default. Open one headless with `SXUkBank.cop.run({...})` on bank-details.html?cop=close-name|no-name|reference, then hover / Tab to the (i).
- render.mjs: an `--eval` that navigates (form submit → OBGo) hangs the run; check state before the last submit.
  For console errors copy render.mjs to the scratchpad and log `Runtime.exceptionThrown` / console errors.
- UK-only re-layout of a shared US page (card-created Canada receipt): build the new pieces in JS and **move** the US
  nodes (title, card, buttons) into place inside the UK branch; never edit the US HTML. Hide what UK doesn't use.
- UK VC summary consents = two standard `<app-checkbox>` lines (box left, 14/20, no bordered list; sd-uk-vcard.js
  `mountConsents` clears the ul's box classes), not OBConsents (Andrian 2026-12-10). Links inside the label are
  `<button type="button">`, so they don't tick.
- **SD links keep the inline style (Andrian 2026-12-11):** the suite "Link Primary / Link Secondary" button classes
  (`inline-flex … px-2 py-1 font-semibold`, from main 965c5386 / 313a197a / 243fc90e) are NOT used in SD: they break
  inline links onto their own line, add a gap before the full stop and make rows 28 tall. SD-only files were reverted to
  the pre-audit classes (plain `rounded text-sm leading-5 font-medium text-[#2563eb] … hover:underline` etc.). The SHARED
  files from that audit (onboarding-sidebar.js footer, onboarding-consents.js Review, onboarding-sign.js Clear,
  onboarding-modal.js, review-documents.js) still carry it: ask the owner, don't edit them.
  **Done 2026-12-12 (sd-sandbox):** the footer terms, desktop-menu terms weight, OBConsents name/Review links and the
  OBSign Clear are restored on SD only by `src/styles/sd-link-restore.css` (loaded right after onboarding-sidebar.js on
  every onboarding page that loads it, `?v=20261212lnk`). Measured = pre-audit at 375/768/1280, light + dark, US/MP/UK.
- **Overriding shared Tailwind markup from an SD-only file:** Tailwind v4 (CDN) puts utilities in `@layer utilities`, so any
  plain (unlayered) stylesheet rule wins regardless of specificity, hover variants included. Re-state hover inside
  `@media (hover: hover)` and dark as `.dark …` (html class). `hidden` vs `inline-flex` on one element: the later utility
  in Tailwind's order wins (inline-flex), so a JS `classList.add('hidden')` silently stops working; fix with
  `[data-x].hidden{display:none}`. Measure pre-audit vs now with a worktree of the parent commit on another port, and
  with the override blocked (`ctx.route(/file\.css/, r => r.abort())`) to prove the file is what makes the difference.
- Python string edits: never write `\"` inside a `'''` / `"""` replacement meant for JS: it lands as `""` in the file.
- Shared opt-ins on `OBVirtualCardHow.open`: also `generic` (UK, Andrian 2026-12-10: the US sample card from Figma 19555:31189 with "£", no "debit", "EXP." for "VALID THRU", "CARDHOLDER NAME" for "CARD HOLDER", no Mastercard; no Trademark Disclaimer, no Digital Wallet; title exactly as US: "Here’s a Sample" + "Virtual Card").
- **Anna review in the app (sd-sandbox 2026-12-16, Figma SD Versioning 22957:68733):** `OBVirtualCardHow.open` `generic` now = one-line
  title "Here’s a Virtual Card Sample" (18/24 medium), the UK card (`ukSampleCard`: no amount, "CVC:" + pill, 4 centred pills,
  "EXP. ● / ●", CARDHOLDER NAME 13.5) and the usage text in a `bg-gray-50 dark:bg-white/5 rounded-lg p-4` box (supersedes the
  2026-12-10 "US title" note). UK red messages end with "." : UK-only strings fixed at source (virtual-card.js validateUK +
  required message when UK, sd-uk-*.json); the shared ones (OBField, receipt e-mail, …) get the "." from onboarding-uk.js
  (MutationObserver on `.text-red-600`, skips lists and text ending in ":" or other punctuation). UK address = 5 lines (AL1, AL2,
  City, Postcode, "United Kingdom"; empty AL2 dropped) on VC summary, bank summary and bank receipt. "Get Card Now" arrow hidden
  by static CSS in onboarding-uk.js (first paint). Consent 1 link text = `terms.linkName` ("Terms & Conditions").
- UK "Receive Payment scenario" (paywall.js, Andrian 2026-12-16): section "Payment methods" Both | Bank disabled | VC disabled and
  section "Single method" VC only | Bank only, one choice (sd-uk-scenario `group`: shared radio name, a pick clears the other
  section; Andrian rejected the 5-option wrap). `?methods=both|vc|bank|vc-only|bank-only`, state `ukPayMethods`. "… only" leaves
  the other row out (data index kept for the click); "VC only" also hides the VC form's "I'd rather … bank account" link
  (static CSS in sd-uk-vcard.js).
- **Terms of Use / Privacy Policy = external pages in every SD flow** (Andrian 2026-12-16 "Pune peste tot"):
  smart-enroll.com/terms-of-use/EN and /privacy-policy/EN, `target=_blank rel=noopener`. `src/scripts/sd-terms-links.js`
  (SD-only, on every onboarding page) swaps any button/link whose whole text is one of the two names for an `<a data-sd-ext>`
  with the same classes (headings skipped); sd-link-restore.css lists `a[data-sd-ext]` next to the buttons it restores.
  OBConsents "Review" still opens the accept dialog; VC T&C and E-Sign keep their dialogs. Shared scripts untouched.
- UK sign dialog: pass `name: ''` to `OBSign.open` in the UK paths only (onboarding-sign.js untouched; US keeps the prefill).
- Figma "Separator Doted" lines (0 high in auto-layout) take no height: the next section starts on them. In code give the
  1px line `-mb-px`, or a 3-row receipt ends up 3px taller than Figma. Dash 5/5 #d1d5db = `bg-[linear-gradient(to_right,#d1d5db_50%,transparent_50%)] bg-size-[10px_1px]`.
- **Figma "UK Flow" page** (`1702:93400`, file [LAUNCHED] Default Flow, sd-figma 2026-12-11): US frames cloned from
  Multi-Party Flow and converted (chrome swapped to the UK Side Menu / Mobile Header / Mobile Footer components in
  section "🧩 Sandbox Components (UK)"; (m)/(t) frames grow with the 144-high UK footer (+28 FCA line)). The running app wins over the
  UK Figma (`3xOqsx6…`): step 1 is "Verification Step" (email code), step 2 "Confirm Identity" (claim no + postcode).
  No demo-scenario pills; each top-level section has a "Scenario note" text (Inter Medium 24, gray/600, x 80 y 24).
  CoP dialogs = the Expiration modal recipe (centered illustration 48 on warning/danger secondary + result card), X right
  as in the app. Arrows: desktop column only, in-section plus the main cross-section flow (as Multi-Party).
- Check text styles with `getStyledTextSegments(['fontName'])` in Figma: `fontName.style` is undefined on mixed nodes, and the dump hides the real weight.
- "Is another snapshot.mjs running?": use `pgrep -f "^node .*snapshot.mjs"`. `ps aux | grep -c snapshot.mjs` also counts your own wait loop (its command line contains the name), so an until-loop on it never ends.
- Headless Chrome follows the macOS appearance: set `localStorage.theme='light'` explicitly for light shots.
- `tools/ui-qa/spec-diff.mjs` is not on feature/sd-uk: `git show andrian-sandbox:tools/ui-qa/spec-diff.mjs` + `browser.mjs`
  into the scratchpad, symlink the repo `node_modules`, seed the state in `setup` (goto index?flow=uk, saveState, goto page).

## Usage budget (all agents and the coordinator)

Adapted from the suite `usage-budget` skill. Quality comes first: if a cheaper setup misses things, go back.

- **Models:** `sd-qa` and `sd-flow-mapper` run on `sonnet` (set in their files). `sd-figma` and `sd-sandbox` stay on the default model. Trial started 2026-10-26: if QA on sonnet misses discrepancies, move it back. First run (post-merge check): correct overall, but it misread the layered `box-shadow` as no shadow on secondaries. The coordinator caught it by re-measuring. Spot-check sonnet QA claims that contradict known rules.
- **Figma MCP has a per-seat call limit.** Batch reads and writes into few `use_figma` scripts (one page-wide scan beats many small calls). In QA, do the Figma checks first. Screenshots only of what is being checked, ≤ 1000 px.
- **No Figma calls** while the work is code-only.
- **Briefs:** exact files, node ids, target values and an expected report length (≤ 40 lines). Reports: tables and numbers, no file dumps.
- **Reuse agents:** a follow-up on the same area goes to the agent that just did it (SendMessage); a new topic gets a new agent. One agent per Figma page or file at a time.
- **≤ 3 tool calls?** The coordinator does it inline, no agent.
- **Hand-off notes:** after a milestone (pushed batch, finished section), write `.claude/handoff/sd-<YYYY-MM-DD>.md` with: done, open jobs (files / node ids), decisions waiting, next step. A new session starts from the latest note instead of a long conversation.

## Figma page organisation

- **Names:** top-level sections are numbered ("4. Current Allocation"). Subsections have no number ("Validations").
  Frames are fully numbered with a device tag: `4.0. (m) …`, `4.0. (t) …`, `4.0. …` (desktop).
- **Order in a group:** mobile at x=80 (375 wide), tablet at mobile+375+128 (768 wide), desktop at tablet+768+128 (1728).
  Rows start 256px below the **tallest** frame of the previous row. Groups are 80 padding, with 512 between stacked groups.
- **Gaps:** 1024 between columns inside a section, 2048 between top-level sections (anchor: 0. Welcome).
  📝 Sign to authorize payment sits in row 7, between 7 and 7.1.
- **Section fill:** `#0F0F0F`. Validations sections use `#444444` @10%; copy the fill from an existing one.

## Tablet frames (768)

- Mobile layout, stretched. Container padding L/R 80 (content 608). Max widths from code: forms/titles 460,
  Welcome card = desktop card, Change Allocation/Dispute 666 (frame padding 51), lists full width.
- **Modals:** width = min(desktop modal width, 736), centred. Overlay and Top Bar stretched to 768.
- "Expiration + How it works" cells are **equal width** from tablet up (user decision). Figma: both FILL, How it works padding 10/10. Code: `md:grid md:grid-cols-2`, with How it works text visible and the icon hidden.
- **Footer gap on tablet:** keep the Figma content gap as the minimum (64 to the language pill) with the footer bottom-anchored. Do not copy the inflated gap that appears in (t) frames that kept the phone frame height (user decision, 2026-10-21).
- **Cell height is 40px everywhere**: phone, tablet and desktop, on Current Allocation and Payment Status alike (user decision, 2026-10-21).
  - Figma: the Expiration cell has padding 10/10 (its INSIDE stroke does not count). How it works has 10/10, or 9/9 when it carries the transparent stroke, because that stroke counts (strokesIncludedInLayout). The phone (i) button is fixed at 40.
  - Code: bordered badges `py-[9px]` + 1px border, the borderless badge `py-2.5`.
- Bordered Expiration cells have a 1px INSIDE stroke, so the How it works frame next to them gets the same stroke, transparent (opacity 0). Without it Figma makes the row 2px unequal (user wants them exactly equal, 2026-10-21).
- **Tooltips** (Copy/Copied): centred above the copy icon, top = icon.y − 36 (the desktop rule).
- **Closed screens** (Page/Card style) are cloned from the **desktop** frame and resized.
- **Mobile Menu:** dropdown panel x16 y56 736×108, close button at x720 y16.

## Flow arrows (Figma)

- Real connectors, attached at both ends (never vectors). ELBOWED, stroke 2, corner radius 24, blue `#2563EB`.
  Arrowhead only at the target. Label Onest Bold 32, white on blue.
- Enter the target screen through its TOP (Content/Container/Overlay). A side entry is allowed when
  stacked targets leave no room.
- One lane per arrow. Lines may cross, but never overlap and never pass over a screen.
- **6.1 Payment Status is the only status section with internal arrows** (user decision, 2026-10-26). 7.1, 8.1 and 9.1 have the same structure and do not repeat them, not even the entry from Sign (6.15 → N.1.0) or Continue → N.2.0. 6.1 is the reference.
- **Skip by default:** Validations/error states, pure state variants (e.g. "long name"), and exits out of the flow (Finish and Close).
- A label in a 128px gap may touch frame edges; the user fixes labels by hand. List them in your report.

### Arrow scope (Andrian, 2026-12-11)
- Fewer arrows, important ones only: the happy path step to step; each scenario or branch entry (CoP outcomes, disabled methods,
  3DS, Business vs Individual, OTP expired, revoked); the opening of each important dialog.
- Do not draw: Close/Cancel back to the parent, Edit links, Back links, arrows between error variants of one screen,
  duplicates at other breakpoints (arrows live on the desktop frames, as in MP), anything obvious from frame order.
- Each arrow ends exactly on its trigger: the button, link, checkbox or row itself, never its card, "Main Content" or a
  text next to it. For a link inside an instance, attach to the instance with `position` on the link.
- After wiring, list trigger -> target for every arrow and check each against the flow map.
- No screen may be cut off: frames grow to their full content; in the prototype the content container scrolls, while
  header, footer and side menu stay fixed (MP convention). Long dialogs scroll inside their body.
- **UK page arrows (Andrian 2026-12-12): sections 0–4 = 18 after his edit (he deleted Message/Expiration/Contact Us), sections 5–CoP = 22 (CoP = one "Next (CoP result)" arrow); desktop only.** Repeated screens with the same CTA (phone lane
  of step 1, 4.0.1/4.0.2 disabled variants, validation rows) get no arrow; one arrow from the frame closest to the target
  (e.g. Done from 3.3.3, not 3.3). Section 4 exits: one into 5.0 (VC) and one into 6.0 (Bank); the VC scenario entries
  (Business / 3DS) belong to section 5.
- No "Scenario note" texts and no app "Demo scenario" pill in any frame; lanes are named subsections (MP way).
- Chrome components (side menu, mobile header/footer): semi-transparent paints (white/10, /15, /25, /30) stay unbound,
  as in MP; binding them makes instances render opaque.

## Working rules (all agents)

1. **Read the current state before changing anything.** The user edits the same Figma page and repo in parallel
   (arrows re-targeted, sections moved). Never overwrite or delete their edits without asking.
2. **Small, reviewable steps:** one section, or one screen group, per run. No page-wide re-layout unless asked.
3. **Done means evidence:** IDs/files changed, screenshots or measurements, the overlap audit for arrows,
   and other breakpoints checked for regressions. No evidence means not done.
   - Sandbox: `sd-regression` (`changes.mjs --local --visual`) shows every SD screen your change touched, at all
     three widths. Each changed shot must be intended.
   - Figma: the prototype audit (`figma-sd-techniques` §4c) after any modal or prototype work.
   - Pushing goes through `sd-ship` (cache-buster, regression, commit, push to `andrian-sandbox`, hand-over).
4. **No commit, push or merge** without the user's explicit OK.
5. **Two agents never write to the same Figma page at the same time.** If that can't be avoided, each gets its own
   section and region (written in the notes file), and chrome components stay with one agent only.
6. **Clone, don't rebuild (Andrian 2026-12-11).** A screen, state, dialog or icon that already exists on Multi-Party
   Flow (or US) is cloned from there, and only the real UK/US difference is changed. Never pick a library icon or
   variant by name when a drawn twin exists. Example: "Check your phone" got an outline icon that rendered as a
   blue block, while MP already had the correct one.
7. **Look, don't only measure.** Before you report, screenshot every new or changed frame next to its MP twin or the
   app in the same state. Do it on real screens (instances), not on the master component: a master can look right
   while its instances render wrong.
8. End every run with the report format below.

## Report format

```
## Result: <one line>
Changed: <Figma node ids / files>
Evidence: <audit result, measurements, screenshots>
Not done / skipped: <what and why>
Needs a decision: <questions for the user>
Lessons: <new pitfalls; also add them to the right skill file>
```
- UK date fields (DOB, Date of Incorporation) get the Enroll SEDatePicker via `sd-uk-dates.js` (UK only). The picker
  works in MM-DD-YYYY, so it is attached to an invisible proxy input over the field and converts to/from
  `DD - MM - YYYY`; no calendar icon (Andrian 2026-12-10): click/tap or ArrowDown opens it, Esc/outside/Tab/pick closes.
  `smart-enroll/date-picker.js` = the andrian-sandbox copy + one approved option `weekStart` (0 Sunday default, 1 Monday,
  UK; Andrian 2026-12-10). Port that diff to andrian-sandbox; any other adaptation goes in the wrapper, not the picker.
- **UK Flow page, section "UK Flow · Dialogs"** (`1735:125096`, x 26707 y 37349, sd-figma 2026-12-11): every UK dialog the
  app has beyond the screen sections: CoP outcomes 8.3.6–8.3.12 (reference empty/error/filled, reference no match,
  close name + type, name no match, limit no alternatives, final-attempt note variants), Get your receipt 6.2.3–6.2.6 /
  8.2.1–8.2.4, UK document viewer 3.3.1–3.3.3 (real UK PDF page images, doc 3 "Done"), VC summary documents 6.6.1–6.6.3,
  bank Review and agree 8.14/8.15 (Terms) and 8.14.1/8.15.1 (Privacy, 2 dots). No arrows in it (another agent wires them).
  Library `text-lg/font-semibold` is 18/24, the app's `type-title-modal` 18/28: CoP cards come out 4 px shorter than the app.
- **MP page organisation (measured 2026-12-11), apply to UK too:** dialogs live in a "<Name> (modal)" subsection inside the
  step/substep where they open, right after the trigger state; then Validations, then ⛔ Revoked. No page-level dialogs
  section. Multi-substep steps put substeps side by side (x 80 / 4551 / 9022). Shared/branch sections (5, 📝 Sign) are blue
  147,197,253 @10 %. Payment methods are rows; x.1/x.2 follow-ups sit on the method's row. No text annotations in MP.
- **UK section 6 layout (Andrian 2026-12-11, final: model = MP "6. 💳 Instant Virtual Card" + "6.2. Card Created"):**
  step section > substeps "Account Information" | "Summary" (1024 apart) > MP subsections, each split into
  "<name> – Individual" | "<name> – Business" side by side (512 apart, MP depth — no 4th nesting level, nested chips
  collide): Initial (Initial + Filled), How you can use… (modal), Your security matters (modal), Validations, and at the
  bottom one "3DS not required" subsection (Individual | Business triplets side by side); everything above is 3DS
  required. Summary: Initial, Documents (modal) + consents accepted. Card Created is its own section "6.2. Card Created"
  (Card Created rows Individual, Business; Get your receipt (modal); Validations). Rows m/t/d x 80/583/1479, tallest+256.
  get_screenshot never renders section names: judge labels in the editor, not in exports.
### UK section 8 layout (2026-12-11, Andrian)
- Top row, MP columns: Bank Details (80) | Account Information (4551) | Summary (9022), each 3447 wide.
  Bank Details: Initial → Sort code & account number help (modal) → Validations. Account Information: Initial → Date of Birth calendar → Validations. Summary: Initial → Review and agree (modal).
- CoP is its own unnumbered section "Confirmation of Payee" (1807:145325), row 8 | 8.2 | Confirmation of Payee, 2048 gaps (Andrian: not "8.1"), as UK FPS does (CoP = separate section next to "7. Bank Account"). It holds the SD Versioning reference columns
  (3xOqsx6FVPNEAiSSpPCLJN 20476:105335), 512 apart: Additional Information Needed (initial, hover, filled, required, max 140, ref no match) |
  Close Match (name, name+type, final attempt, tooltip) | No Match (name, name+type, final attempt, tooltip) | Unable to Verify (initial, final attempt, limit + other method, limit no alternatives) | Verification Unavailable.
  The columns start 80 below the section top, like MP (Andrian 2026-12-11: 400 was too much).
- (Andrian, later the same day) "Confirmation of Payee" copies the reference's nesting and colour-coding exactly: root grey 68,68,68@10%;
  "Additional Information Needed" blue 147,197,253@10% with red 252,77,77@10% "Account ref no match" inside; "Validation Scenarios" black@10% holding
  "Close Match" yellow 252,211,77@10% and "No match" red, each with black sub-sections "…", "…", "Last Attempt", "Tooltips" (1184 tall, 128 apart);
  "Unable to verify" grey 203,203,203@10% with "Final attempt" inside, two orange 255,187,41@10% "Limit Reached" sections under it, "Verification unavailable" grey.
  The reference's offsets are kept (100/120/80); sub-sections are widened for m/t/d.

### Derived UK pages (Anna / Andrian, 2026-12-12)
- Page order: "🇬🇧 UK FPS & Virtual Card" (`1702:93400`, the full page, never edited from here), then
  "🇬🇧 UK Virtual Card" (`1925:162738`), then "🇬🇧 UK FPS & Virtual Card (simplified)" (`1927:162822`). Both derived
  pages are clones of the full page's sections at the same positions; components stay on the full page's 🧩 section.
- VC page: no section 6 / 6.2 / CoP, no arrows into bank screens ("I'd rather send it…" stays on the screen, no arrow);
  Tokens without "Payment Complete" (it shows Bank Transfer – Faster Payments). The app has no Payment Complete
  screen at all (payment-closed.html = expired / revoked / disputed only) and the Tokens reference only has a saved-MoP
  bank variant, so there is no VC copy to clone: don't invent one.
- Simplified page (Andrian 2026-12-12, final): main path only, one m/t/d row per state, no Tokens / Contact Us /
  Decline / menu / modals / validations. Rows: 0.0 | 1.2, 1.3 | 2.0 | 3.0, 3.2 | 4.0 | 5.0.4 (Individual, filled) |
  5.8 (Individual) | Sign Draw, Processing | 5.2.0 (Individual) || 6.3 | 6.10 | 6.16 | 6.2.0 | CoP 6.3.1 row (+ note).
  17 arrows, desktop frames, lanes in the 2048 gaps, bands at y −267/−331 (row 1) and 4400–4800 (between rows).
- When the full page changes, the derived pages do not follow: re-clone the changed section.
- 2026-12-16: Anna's review fixes are applied on BOTH SD Versioning UK pages (VC 22957:47204 and FPS & VC 22957:68733): phone prefix flag 50 % + chevron gray/300; calendar-open screens deleted (incl. bank 6.9.1); How-to modal + detached sample card; periods on red validations; address 18 Victoria Road / Unit 1 / Saltney / CH4 8SS (summaries 5 lines incl. bank 6.13; bank receipts 6.2.x keep 2 lines); Get Card Now without arrow; consent 1 link only on "Terms & Conditions". E-Sign Consent was added for Business and then REVERTED (Andrian 2026-12-16): Business consent 2 and footers stay "Terms of Use and/• Privacy Policy" like Individual. FPS page keeps both payment methods, "I'd rather…", 4.0.1/4.0.2 and the 4.1 copy.
- VC page, 2026-12-16 (Anna/Andrian): calendar-open rows 5.9 / 5.9.2 deleted. "How you can use your Virtual Card" modal (5.4, 5.4.2, 5.2.1): one-line title "Here’s a Virtual Card Sample" (Inter Medium 18/24, like the other SD modal titles), the usage text in a gray/50 box (radius 8, p-16), no "?", "CVC are required".
  Sample card there (Anna's email reference, Andrian 2026-12-16): the `VCN/Sample Card (masked)` instances are DETACHED as "VCN/Sample Card (masked) – UK" (280x178). No £/amount; "CVC:" + blob top-right; 4 number blobs 51x15 (x 18/82/146/210, centre y 71) with dashes; centred "EXP. ▭ / ▭" (20x10 blobs, centre y 107); CARDHOLDER NAME 13.5 px at x 18, centre y 152.
- VC page, Anna review 2026-12-16 (Andrian approved): "I'd rather send it directly to my bank account" link removed from every 5.x frame; the Choose Payment Method list shows only "Instant Virtual Card" (bank row removed from 4.0, 4.1, 4.2, 4.3; the 4.0.1 "Bank disabled" and 4.0.2 "VC disabled" rows deleted (Andrian 2026-12-16), subsection "Choose Payment Method" 1184 high, modal subsections moved up 2560 (512 gaps), section 4 now 6432 high). This supersedes the note above that the link stays.
- **UK phone country prefix = locked (Anna review + Andrian, 2026-12-16, SD [Versioning] page "🇬🇧 UK Virtual Card" 22957:47204):** UK is always +44. Only the flag and the chevron in `Country code (GB)` (inside the Phone Number input) look disabled: `Flags` instance opacity 50 %, chevron `gray/300`. The prefix frame keeps its original look (no fill, no divider, radius 6). Andrian rejected a grey `gray/50` prefix box. **Exception to sd-visual-review "flags stay full colour on disabled fields":** that rule still holds for the locked Country field, but not for this phone prefix. The number part stays a normal input. 78 frames carry this. **App done 2026-12-16** (virtual-card.js prefixFlag branch, VC + bank Account Information): flag `opacity-50`, inline chevron `text-gray-300 dark:text-gray-600`.

### UK Flow page (decision by Andrian, 2026-12-11)
- "📝 Sign to authorize payment (if Required)" sits between the VC row (6) and the Bank row (8): shared by both paths. Never move or resize it; keep other sections clear of it.
- Section chips: children start 80 below the parent top, exactly like MP (867:9754). Never 400 (Andrian 2026-12-11, "de ce acolo e 400 px"). Subsection chip sits under the parent chip, as in MP.
- UK numbering (Andrian 2026-12-11): UK has no section 4 (Current Allocation), 7 (Debit) or 9 (Check), so UK sections are numbered without gaps: 0, 1, 2, 3, 4 Choose Payment, 5 Instant Virtual Card (5.2 Card Created), 6 Bank Account (6.2 Successfully Submitted), then CoP. Never copy MP numbers that leave a gap.
- **UK date fields in Figma (2026-12-11):** put the calendar-open row directly under the screen's main row, in the same group (5.9 under 5.0, 5.9.2 under 5.0.2, 6.9.1 under 6.9; Andrian: "Pui aici calendar?"), never in a separate subsection lower down. Place the picker where the app puts it at the frame's viewport, 8 px from the input. Measured 2026-12-11. Open above: VC 5.9 / 5.9.2 (m, 375x812) and bank 6.9.1 (m/t). Open below: VC (t 768x1024, d 1728x1178) and bank (d). Copy the app's state: empty field, default month Dec 1978, no picked day.
- **UK "Tokens" section** (`1837:164283`, renamed by Andrian 2026-12-11; at the START of the page, x -13701 y 0 like MP, Sandbox Components moved to x -18504), drawn from
  the Tokens reference `3xOqsx6FVPNEAiSSpPCLJN 20024:45679` with UK data. Subsections: Revoked (security questions) |
  Expired (no fallback) | Future Dated | Payment Complete (saved method) | Copy (hover, copied, copied without hover, reset) | Generic
  (recoverable with Try again; generic). The UK app reaches only the verification revokes (1.7/2.7, bank), Declined (0.2.7) and
  the copy states. Everything else in this section is "not in app". Contact Us already lives in section "Contact Us".
- **UK closed/status screens carry the FCA line** (Andrian 2026-12-11, superseding "no FCA"). It applies to all of section 1837:164283 and to 0.2.7 / 1.7 / 2.7 m/t/d.
  Structure: the Card's last child is "Language & FCA" (VERTICAL, gap 16, centred) holding the Language row and a clone of the footer
  component's FCA text 1702:94609 (10/14, company Medium gray-700, rest Regular gray-600; 343 wide on m, 384 on t/d). Frames grow so the
  line is fully visible ((m) 1.7/2.7/copy 840, Expired 814, Payment Complete 888). The app gets the same line from a code agent: re-check it then.
- UK has no cheque: no "fallback (external check)" screens. Expired = Expired On / Issued By / Payment Amount + contact.
- Copy tooltip: the app's is 44 tall (`p-3`), while Figma (MP and reference) is 28 (4/10). In Figma the copied state keeps the gray chip
  behind the check; the app drops it (`:not([data-copied])`). These are known code-vs-design differences, not yet decided.
- Layout/style reference for the UK page (Andrian 2026-12-11): SD Versioning file 3xOqsx6FVPNEAiSSpPCLJN node 14688:37073 (whole flow: tinted subsections, coloured tags on scenario lines e.g. "Limit Reached – Other MoP Available", "NO MATCH", "UNABLE to verify"). CoP structure already follows 20476:105335 from the same file. Use it for arrangement ideas; styling stays MP/ours.
