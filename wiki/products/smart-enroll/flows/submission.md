---
title: SMART Enroll — Submission and authorized signer
type: flow
status: draft
last_reviewed: 2026-12-04
product: smart-enroll
area: submission
version: "R1"
figma: https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28676-83254
source: drafted from Figma jLooCmHwqJcYV5p5d8BHnO page 28676:83254 (v1 2025, v2 2026-04, signer 29624:11989) on 2026-11-17; decisions D-1, D-2, D-13 (defaults accepted 2026-11-18); needs human review
---

# Submission

Opened by **Next Step** on the last tab (or a Submit button once progress is 100%). Index: [standard.md](../standard.md).

**Standard = v1, the 4-step Submit modal** (D-1). From v2 we take only the authorized-signer question in Step 3.
The v2 co-branded shell (different left panel, line-of-credit products, partner logo) is a **client variant**, not the standard —
record it under [variants/](../variants/README.md) with a client code when it's needed.

## Before the modal: blockers
- Required fields missing → "Important Information Missing!"
  ([28676:95729](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28676-95729)) lists the tabs, **I understand** → first incomplete tab. Can't submit.
- Connectors incomplete → "Your connections are incomplete"
  ([28676:95586](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28676-95586)) — warning only, can continue (D-13).

## Submit modal (4 steps)
| Step | Figma | Content |
|---|---|---|
| 1 "Hey, there is more!" | [28676:94186](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28676-94186) | Offer of the add-ons not yet added (⊕ adds and returns to the new tabs) + Connectors summary (Accounting Software Pending Verification → Validate Connection; Bank Accounts Action Required; Add bank account). Skip if nothing to show. |
| 2 "One Final Step — Make sure everything is in order" | [28676:94333](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28676-94333) | Accordion per tab with "% complete" (every tab opens as the tab's own page header + editable form; no Connectors row) ([expanded 28676:132706](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28676-132706); with add-ons [28676:138062](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28676-138062), [28676:139259](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28676-139259)). Ownership uses the new design. Add-on tabs (Financial, Business Plan, Transactional) open like Business Information (Andrian 2026-12-04). |
| 3 "Authorized Signatory Attestation" | [29621:11095](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=29621-11095) (Andrian 2026-12-04: replaces v1 28676:95204 "Accept the terms") | Attestation text as the step subtitle, "Are you authorized to sign?". **Yes** → Provide additional details (stacked over Submit; Full Name, DOB with calendar, Nationality, ID, ID Number, ID Issuing Country, Government ID card, address, contact; Edit Details) → rule + **Accept the terms**: T&C + Privacy rows (each **Review** → checkbox), "Must review…" → **Next** submits. No DDA row, no signatory block, no closing consent paragraph. **No** → "Send to an authorized signatory" (stacked; First Name, Last Name, Email, Note) → Request sent. |
| 4 "Your information has been received!" | [28676:94930](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28676-94930) | Go back to onboarding / Done. Status becomes **Pending Approval**. |

DDA consent: removed from Step 3 with the 29621:11095 design (2026-12-04); the `dda` key in `se_submission_v1` is unused.

## Authorized signer (D-2)
Figma: [29624:11989](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=29624-11989)

When the applicant answers **No**, the application **waits for the signer**: status box "Waiting for signature" (not drawn; agent-written copy accepted by the product owner 2026-11-25),
Submit disabled, the applicant can still edit. The signer **does not sign in** — they use a secure, single-use link.

1. Email "Action Required: Sign the Application" from SMART Enroll (signer name, custom note, **Review and Acknowledge**).
2. "Review & Sign Application" page — read-only summary of the application.
3. E-Sign Consent → type First and Last Name → **Confirm Acceptance**.
4. "Acknowledgement Complete" — Status Completed (Figma typo "Competed" fixed), Signed by, Confirmed at.

**Signing completes the application** (TCDM-5251 brief, 2026-11-24): once the signer confirms, the application goes to
**Pending Approval** on its own — the applicant does not submit again. (The earlier draft said the applicant's Step 3 shows
"Signed by <name> on <date>" and they submit; changed with the T11 brief.) Agreed by the product owner 2026-11-25: the signer's signature moves the
application straight to Pending Approval. The same signer flow
serves the Merchant Services BlueSnap terms ([merchant-services.md](merchant-services.md)).
TODO(confirm): link expiry and resend; prototype: Resend from the status box, no expiry; a new request voids the previous link.

## Prototype (T11, TCDM-5251)
- Code: `src/scripts/smart-enroll/submission.js` (application + signer page), `src/pages/smart-enroll/sign.html`; components skill
  "SMART Enroll Submission". Discrepancies DS-032 … DS-036.
- Blocker = Figma R1 28676:95728 as drawn (Andrian 2026-12-02): solid amber triangle, title, text, decorative tab illustration (no list of tabs); "I understand" opens the first incomplete tab (Connectors excluded, D-13).
- Step 1 always shows (only read-only skips it; Andrian 2026-12-04): **every add-on** in a fixed order (Supply Chain, Merchant
  Services, Cross-Border) — not added = the "+" tile (⊕ adds it and opens its first tab); added = the Step 2 added look (gradient
  icon, gray-800 name, info bubble) + a remove **X** that removes it in place (no discard warning, TODO(confirm); Figma
  28676:138061/138062 draw the X; the Step 1 added state is not drawn, TODO(confirm)) — then the **Connectors** card, also when
  everything is connected (neutral gray border; amber while something is not started / pending / needs action, also ERP Pending
  Verification with a Connected bank). The Configuration card was removed (Andrian 2026-12-04); Step 2 still reviews the tab.
  Collapsed Connectors card (chevron down, Andrian 2026-12-04, from his screenshot — no Figma frame read) = one row: title (no
  description) + two equal chips "Accounting Software" / "Bank Account" with the same status badge the expanded column shows +
  the chevron; under 768 the chips stack and the badge drops under the label.
- Step 2 connection chips: software Not Started / In progress (ERP pending, as drawn) / Connected; bank Not Started / Connected
  (one is) / **Action Required** (Andrian 2026-12-04, was In progress) / In progress.
  Connectors actions (Validate Connection, Add bank account, Connect a data source) close the dialog and open the Connectors tab.
  Step 2 therefore always has Back.
- Step 2 accordions (SE Review Info Drops 28676:94366): header bar gray-50 (dark white/5) = title (16 regular gray-700) + badge
  ("N% complete": green at 100 %, **red at 0 %** — Andrian 2026-12-04 screenshots; partly filled → the row turns yellow with
  "Missing required information") + plus (closed) / minus (open), gray-200 rule under it. Badges and the
  yellow row follow the tab's progress live while the user edits. Rows: every visible tab **except Connectors** (Andrian
  2026-12-04: the connection chips at the top cover it; Figma has no Connectors row).
  - **Every tab = the tab's own form**: Business Information, Ownership, the add-on tabs (Financial, Business Plan,
    Transactional, any later add-on tab) and Configuration (Andrian 2026-12-04 "formular", then "if new tabs appear, make them
    like the rest, Business Information"; no read-only summary, no Edit link; Figma 28676:132706 /
    28676:133867; Configuration has no expanded frame — TODO(confirm)). The tab's form body is *moved* into the accordion
    (`SmartEnroll.tabBody(id)`) and back when the step changes or the dialog closes: same fields, validation, uploads, delete
    confirms (stacked over Submit) and storage as the tab, so an edit there is an edit of the tab (own data persists, a Submit
    scenario saves nothing to `se_app_v1`). **Above the form: the tab's own page header** (Andrian 2026-12-04 screenshots,
    "I want it like this" — **deviates from Figma 28676:132706, which draws no tab header**): title ("Business Information" /
    "Beneficial Ownership" / "Configuration"), the tab description, and on the right Invite people + info icon + divider +
    avatars, working as on the tab (Invite People and the Financial dialogs — Change processor, Send to an authorized
    signatory — open over Submit; Esc closes only them), then a gray-200 rule and the form
    (padding 16, 24 from sm). Configuration keeps its SMART Exchange card (card-in-card) and its own **Save**, as on the tab.
  - Next on Step 2 with Business Information, Ownership or Transactional missing required fields opens those accordions,
    shows the tab's "… is required." errors and stays (the tabs with their own required-field validation; Transactional =
    Cross-Border `validate()`). Financial and Business Plan have no tab-level validation yet (TODO(confirm)); Configuration
    and Connectors never block here.
- Add-on info bubbles in Step 1 and Step 2 = the sidebar's (`SmartEnroll.ui.infoBubble`: gray-900 panel, one gray-800 card per
  infoCards item), top layer over the dialog; Esc closes the panel, not the dialog.
- Step 3 (29621:11095, 2026-12-04): "Provide additional details" (29991:56308) and "Send to an authorized signatory" (29621:29488)
  open **stacked over** the Submit dialog (OBModal `stack`); however they close (Cancel, X, Esc, backdrop) Step 3 is redrawn
  from the saved answers, so a cancelled Yes / No reverts. Date of Birth = the Ownership field + calendar (`SEDatePicker`, no
  future dates; TODO(confirm) minimum age). Government ID uploaded = one card (paperclip, "Government ID", "PDF · 1.3 MB",
  Re-upload). **Country** (Andrian 2026-12-04, overrides Figma 29991:56308 "USA / Canada / Mexico") = Business Information's
  list and labels (Canada, United Kingdom of Great Britain and Northern Ireland (the), United States of America (the); long
  names truncate with a tooltip; no Mexico) and BI's address rule: US states / Canadian provinces in State / Province, UK = no
  State field + "City / Town", "Postcode", +44 phone placeholder. **Nationality** (Andrian 2026-12-04 screenshot, overrides
  Figma 29991:56308 text field "American") = the Ownership Nationality select: every country with its flag
  (`window.SmartEnrollNationality` from ownership.js); a new answer starts on United States of America (the) (Figma
  29991:56044, as Ownership), a saved one keeps its value, type to jump; an older free-text answer maps to its country
  ("American" → United States of America (the)), anything unknown shows the placeholder. **Personal Details** order
  (2026-12-24, Figma 29991:56044 inside 29991:55520): Full Name · Date of Birth · Nationality · **ID** (select "Select ID
  type") · **ID Number** ("Enter ID number") · **ID Issuing Country** (every country with flag, "Select country") · Upload
  Government ID "Passport, DL". ID / ID Number / ID Issuing Country replace "Government ID Number" and are the Ownership
  fields (same list and labels via `SmartEnrollNationality.idTypes`: Passport, Driver's License, SSN, Other government
  issued ID; no SSN when the Address Country is UK / Canada, an SSN answer clears when the Country changes there); all three
  required. Saved as `idType`, `idNumber`, `idCountry`; an older `govIdNumber` is read as `idNumber`. Date of Birth keeps
  the calendar and "MM-DD-YYYY" (Figma "mm-dd-yyyy"; house rule for Enroll date fields). The dialog is 512 wide, centred, **full content height** (Andrian 2026-12-04: "no scroll inside —
  scroll on the whole screen"): a tall dialog scrolls in its own overlay layer (24 above / below), header and footer move
  with the content; the page and the Submit dialog behind do not move. Same for "Send to an authorized signatory".
  Review opens the document in a new tab (Figma draws in-app overlays 29621:11705 / 11992 — not built,
  TODO(confirm)), then the row shows its checkbox. **Next** needs details + both boxes checked (Figma 29621:11773 / 12222
  draw Next enabled with the boxes unchecked — we require them, flagged) → Step 4 and status **Pending Approval**.
- Step counter stays "Step 3 of 4" with 4 dots: Figma 29621:11095 writes "Step 3 of 3" but draws 4 dots (and "Step 2 of 3" on
  29621:29689) — inconsistent, flagged.
- **No** → Send → back on Step 3 with **No** checked, **Yes disabled** (29621:29689 draws it gray; TODO(confirm) how the applicant changes their mind — today: Cancel request in the demo / a new request) and the inline green "Request sent" box (29621:29689, outline check; agent-written copy accepted by the product owner 2026-11-25 — v2's text mentions a client line of credit, so not used) with the demo link; footer Back / **Close**; the left panel shows the amber **Waiting for signature**
  box (Resend, "Open the email (demo)") and Next Step on the last tab is `aria-disabled` with the reason as tooltip.
- Signer page: `sign.html?token=<token>` (`&view=email` = the demo email). The review box shows a snapshot of the application
  taken when the request was sent + the E-Sign Consent text (agent-written copy accepted by the product owner 2026-11-25; Figma shows a Terms of Use document). A used or
  unknown token shows "This link has expired".
- State: localStorage `se_sign_v1` (shared by the applicant's tab and the signer's tab, so the applicant's tab turns Pending Approval
  as soon as the signer confirms), sessionStorage `se_submission_v1` (Step 3 answers), status via the shell (`se_status_v1`).
  Contributors (`?role=contributor`) still cannot submit (T10).

## Figma alignment 2026-12-04 (section ↳ Submission 28676:83254)
- **Panel size — Andrian 2026-12-04: max 1280 (Figma draws 1656)**, centred, every step and state (details / signer sub-views stay 512).
  Height **fits the content** up to the viewport minus 50 px top and bottom, then the body scrolls; Figma draws a fixed 924
  (Andrian 2026-12-04: no empty space above the footer). Dividers are full width so they line up with the review rows.
- Step 1: add-on tiles (316 × 52) and the Connectors card (amber border while incomplete, gray when connected) per 28676:94201 (Configuration card removed 2026-12-04). Not-started connectors follow
  Other States 28676:95072: Not Started badge, **Need help** (opens the Integration Guide), Connect → Connectors tab,
  **Invite someone for help**. "Pending Verification" is red in Submit (as drawn) and blue in the Connectors tab.
- Step 2: connection chips (gray-50, 24 duotone icon, status badge) under "Your connections are incomplete"; added add-ons as
  296-wide tiles. Figma's MS frame shows an X to remove an added add-on — not built (needs a decision).
- Step 3: 29621:11095 (attestation "Transcard and its agents" as the step subtitle). Signer dialog has no intro line (Figma).
- Footer buttons are the library XL (44 high); Figma's old Button is 50 (DS-087).
- Fixed 2026-12-04: Confirm → `SE.setStatus("pending-approval", { submitted: true })` switches in place (no reload); Step 4
  stays until Done / close, then the app is Pending Approval (read-only). `se_submitted_v1` keeps the status seed from
  replacing the user's own data after a reload.
- Resubmit after saved changes (Andrian 2026-12-07): with the shell's "changes not submitted" mark (`SE.hasUnsubmittedChanges()`) Submit opens while the status is read-only (Pending Approval / Approved / Declined / Suspended), Step 1 shows as usual; Confirm → Pending Approval and the mark is cleared. Step 2 forms stay read-only (edit the tab with Update My Details first).

## Demo: Submit scenario (prototype only, Andrian 2026-12-04)

The demo bar shows the **Submit scenario** pill only while the Submit dialog or the blocker is open (then every other demo
pill — Status, Connectors — is hidden and the bar sits above the dialog) or while a signer request is waiting. Same button,
panel and controls as the Connectors scenario: header + Prototype badge + close; **Step** and Step 1's controls show at once, nothing
picked on My data (2026-12-24); **Reset this tab** at the panel's foot = your application back exactly, in the open dialog
(disabled on My data). **Step** (1 · 2 · 3 · 4 · Waiting · Blocker, journey order) and that step's
**Scenario** as radio rows (title + one-line description). A pick applies at once and **only the dialog content changes**:
same dialog node, no reload, no tab switch, no scroll; the storage behind is seeded silently with saving paused. Closing the
dialog ends the scenario (back to your data, one reload so the tabs drop the scenario data); Waiting is a page state: its
box keeps the pill, with **Cancel request** (voids the pending request). The last combo per matrix step is kept
(`se_demo_submit_last1` / `_last2`) for Step switches. Pill label "Submit scenario: None" / "Submit scenario: Step 2 · All connected · Merchant Services".

| Step | Scenario | Figma (R1) |
|---|---|---|
| 1 | **Add-ons** (segmented, above): AP/AR Only · One left (only Merchant Services offered) · All added — × **Connectors** (radio rows): All connected · Data source pending (ERP Pending Verification, bank Connected) · Bank needs action (ERP Connected, bank Action Required) · Bank not connected · Data source not connected · Both pending · Nothing connected = 21 combos | 28676:94186 (Both pending · None), 28676:95072 (Nothing · None), 28676:95050 (Nothing · One left); the rest TODO(confirm) |
| 2 | **Add-ons** (segmented): AP/AR Only · 1 add-on (Merchant Services) · 2 add-ons (Merchant Services + Cross-Border) · All 3 (Supply Chain + Merchant Services + Cross-Border) — × **Information** (segmented): Empty · Started · Partial · Complete — × **Connectors** (the 7 Step 1 rows) = 112 combos | 28676:94333 (AP/AR Only, Partial), 28676:138062 (Merchant, Partial), 28676:139259 (Merchant + Cross-Border), 28676:95586 (connections incomplete); the rest TODO(confirm) |
| 3 | Not answered | 29621:11292 |
| 3 | I sign (details on file, terms to accept) | 29621:11486 |
| 3 | Someone else (request sent) | 29621:29689 |
| 4 | Received (Pending Approval) | 28676:94930 |
| Waiting | Waiting for signature (dialog closed, left-panel box) | TODO(confirm): not drawn |
| Blocker | Info missing (Ownership empty) | 28676:95729 |

- Step 1 panel = Step → **Add-ons** → **Connectors** (the dialog's order); changing either applies in place and keeps the other;
  the last Step 1 combo comes back when Step 1 is picked again (sessionStorage `se_demo_submit_last1`). Pill "Submit scenario: Step 1 ·
  <connectors> · <add-ons>". A Step 1–4 scenario always opens that step, never the blocker (it ignores the real progress);
  only Blocker shows the blocker.
- Step 2 panel (Andrian 2026-12-04 "look how we did Step 1 and improve Step 2") = Step → **Add-ons** → **Information** →
  **Connectors**: the two short segmented controls together at the top (a one-line note under each names the pick), the long
  Connectors list last as in Step 1. Any combination, applied in place; the last Step 2 combo comes back when Step 2 is picked
  again (`se_demo_submit_last2`, apart from Step 1's). Pill "Submit scenario: Step 2 · <connectors> · <add-ons>" + " · Info partial |
  Info started | Info empty" (nothing for Complete). Add-ons "AP/AR Only" (pill "AP/AR only") = only AP/AR Payments, no
  add-ons (Andrian 2026-12-04, also Step 1's first segment). **Information** (Andrian 2026-12-04 "work more on the
  Information scenarios"), journey order Empty → Complete; with no remembered Step 2 pick the default is **Complete**.
  Badge % = floor(filled / required) of each tab's own count:

  | Information | Business Information | Ownership | Financial | Business Plan | Transactional | Configuration |
  |---|---|---|---|---|---|---|
  | Complete | 100 | 100 | 100 | 100 | 100 | 100 |
  | Partial, without Merchant (Figma 94333: BI 35, Own 92) | 35 (5 of 14: name, structure, address, city, ZIP; GB 5/13 = 38) | 80 (3 owners 50/30/20, no Organization Document: 4 of 5) | — | — | 40 (2 of 5) | 100 |
  | Partial, with Merchant (Figma 138062: BI 100, Own 92, Fin 8, BP 0) | 100 | 80 | 9 (3 of 31: parent company, currency, incorporation date) | 0 | 40 | 100 |
  | Started | 21 (3 of 14: name, structure, address; GB 23) | 0 | 0 | 0 | 0 | 0 |
  | Empty | 0 | 0 | 0 | 0 | 0 | 0 |

  Configuration per connector value: 100 % in Complete / Partial with a bank (on, erp, bank, nosw, pending — the seeded
  bank is the default account, min / max filled); 0 % with no bank (nobank, off) in every state, so Complete's note then
  reads "Every tab 100 % except Configuration — no bank account yet." and Next still goes to Step 3 (Configuration never
  blocks). Started / Empty: 0 %.
  Not reachable as drawn: Ownership 92 % needs 11 owners (required = 2 + owners), Financial 8 % no combination of its
  required list gives (closest 9 %). Configuration is 0 without a bank in every state (as before). Supply Chain has no tab.
  Empty / Started clear the Financial default currency, so Financial is 0. **Next**: Business Information, Ownership or Transactional
  below 100 % → stays on Step 2, opens them with the field errors (never the blocker); Complete → Step 3. `missing` (old
  links) = Partial.
  Data source pending (ERP Pending Verification) counts as connected for Step 2 (Connectors `isComplete()`): chip "In
  progress", no "Your connections are incomplete" warning.
  A pick applied in place emits shell `demo-reload`: Business Information, Ownership, Configuration, Financial, Business Plan and
  Transactional re-read their storage,
  so the accordion forms show the scenario values (not the ones from before the switch).
- Deep link `?submit=<at>.<conn>.<addons>.<signer>[.<info>]` (info = `complete|partial|started|empty`, Step 2 only; `missing` = alias of partial; old 4-part links = complete): at `1|2|3|4|blocker|waiting`; conn `on|off|pending|erp|bank|nobank|nosw`
  (erp = ERP Pending Verification + bank Connected; bank = ERP Connected + bank Action Required; nobank = no bank; nosw = no
  data source, bank Connected); with no bank (off, nobank) the Configuration default account is cleared too (Step 2 shows it
  missing); addons `none|ms|ms-cb|sc-cb|all` (sc-cb = Supply Chain + Cross-Border added, Merchant Services left; all = all three); signer `me|other|ask` (only
  Step 3 keeps other / ask). Aliases `blocker`, `sent`, `waiting`, `received`. `?submit=open` stays the QA hook. The link
  seeds and opens the dialog; a reload inside a scenario reopens its dialog.
- Data safety: the first scenario snapshots every app key, the status / Connectors demo backups, the progress and
  localStorage `se_sign_v1` (`se_submit_demo_v1`); saving to `se_app_v1` is paused from the seed until the next load
  without a scenario (signed in, that load reads the untouched saved copy; signed out, the snapshot is put back).
  Tabs are filled with `seedCompleteApplication()` (the Pending Approval demo data); scenario status = Pending Enrollment
  Data (Step 4: Pending Approval).
- Code: shell.js `submitSpecOf`, `syncSubmitDemo`, `seedSubmitDemo`, `endSubmitDemo`, `subApplyInPlace`, `submitDemoHtml`,
  `SUB_STEPS`; submission.js `SmartEnrollSubmission.demo(spec)`, `openAt(at)`, `waiting()`, `cancelRequest()` (blocker and
  steps swap in the same dialog node: `liveDialog()`, `show()`); connectors.js `reloadFromStorage()`.
- Wording (Andrian 2026-12-04): the widget says **Data source** (the Connectors tab's "Data Source Preferences"
  section), never "Software" — titles "Data source pending" / "Data source not connected", descriptions "Data source
  pending, bank connected." etc.; every row title and description fits one line at 375 (the pill truncates, full label
  in its `title`).

### Connectors buttons inside Submit (Andrian 2026-12-04)

- **Dialog over Submit** — bank **Connect** (Not Started), **Add bank account** and **Validate Connection** open the
  Connectors tab's own dialog ON TOP of the Submit dialog (Submit stays visible, dimmed, inert behind it; OBModal stack):
  "Connect Your Bank Account" (the whole bank wizard) and the ERP details dialog with Validate Connection. Cancel / X / Esc
  closes only the top dialog → Submit Step 1 unchanged, focus back on the button. Finishing the flow → Step 1's
  Connectors card redraws in place (columns, badges, amber / neutral border). Own data: saved like on the tab. In a
  scenario: storage only (saving stays paused, `se_app_v1` untouched) and the widget's **Connectors** choice follows the
  new state (e.g. Bank not connected → All connected; URL `?submit=` key updated, never re-seeded on a reload). State →
  choice: data source none / pending (ERP not validated) / ok × banks none / action (one not Connected) / ok (all);
  no-source + bank action → "Data source not connected", pending + no bank → "Bank not connected" (closest,
  TODO(confirm)). A bank connected from "Bank not connected" leaves Configuration's default account empty (it was cleared
  with the bank): Step 2 shows Configuration to finish, as on real data.
- **Tab hand-over** — data-source **Connect** (the source is picked from cards on the tab, no dialog) and Step 2 **Edit**
  (Connectors): own data = close + switch tab (as before); in a scenario the Submit scenario becomes the matching
  Connectors scenario (pill "Connectors scenario", Demo checked in its panel) and the tab scrolls to Data Source
  Preferences (Edit: top of the tab):

  | Submit conn | `?connectors=` | State |
  |---|---|---|
  | on | `erp.connected.1.connected` | ERP Connected + bank Connected |
  | erp | `erp.pending.1.connected` | ERP Pending Verification + bank Connected |
  | bank | `erp.connected.1.action` | ERP Connected + bank Action Required |
  | pending | `erp.pending.1.action` | ERP Pending Verification + bank Action Required |
  | nobank | `erp.connected.0.-` | ERP Connected, no bank |
  | nosw | `none.-.1.connected` | no data source, bank Connected |
  | off | `none.-.0.-` | nothing connected |

  The other tabs keep the scenario data; the Submit snapshot stays (`se_submit_demo_v1.handover`) until **My data** in the
  Connectors panel, which puts the user's application back exactly (`se_app_v1` byte-identical). Code: shell.js
  `SUB_TO_CONN`, `submitToConnectors()`, `connFocusAfterHandover()`, `CONN_VALUE` / `submitConnFollow()`; connectors.js
  `openFlow(part)`, `focusPart(part)`; submission.js `goTo(tabId, part)`.
- Step 2 Next also blocks on incomplete Financial and Business Plan (Merchant Services), like Business Information, Ownership and Transactional (Andrian 2026-12-07). Step 3 counter stays "Step 3 of 4" (Andrian 2026-12-07).

**Submit scenario panel (2026-12-29)**: the foot's first button reads **Reset Submit** (was "Reset this tab"). With Demo on, the
Submit dialog makes room for the floating Submit scenario row / panel (see application-shell.md "Demo QA round").

