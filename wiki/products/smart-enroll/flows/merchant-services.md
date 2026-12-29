---
title: SMART Enroll — Merchant Services add-on
type: flow
status: draft
last_reviewed: 2026-12-07
product: smart-enroll
area: merchant-services
version: "R1"
figma: https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28003-46286
source: drafted from Figma jLooCmHwqJcYV5p5d8BHnO page 28003:46286 (incl. BlueSnap section 30397:63675) and comments on 2026-11-17; decisions D-2, D-3, D-4 (defaults accepted 2026-11-18); needs human review
---

# Merchant Services add-on

Added from the left panel (⊕). Adds the **Financial** and **Business Plan** tabs. Removing it discards both.
Index: [standard.md](../standard.md).

## Payment processor (D-3)
**2026-12-07 Andrian: recommended provider shown as Prysym USA** (Figma 28597:82011 / 86859; overrides the earlier
"BlueSnap replaces Prysym USA"). Internal id stays `bluesnap` (stored data). Still "BlueSnap" only where the Figma frames
draw it: the attestation terms rows "… for BlueSnap." and their BlueSnap document links (30243 / 30251).
**2026-12-08 Andrian: no "Learn more" link** in the Recommended card ("Onboard with our preferred provider, **Prysym USA**." only). Earlier text: **BlueSnap is the preferred processor** in R1 and replaced Prysym USA
([old 28582:56003](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28582-56003) is outdated for the default).
"Use your own payments processor" stays.

- Default: "Current option: BlueSnap" in Financial. BlueSnap section:
  [30397:63675](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30397-63675)
  (Business Information [30397:61468](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30397-61468),
  Financial [30397:62328](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30397-62328)).
- **Change processor** → "Select a payments processor — Onboard with our preferred provider, BlueSnap (Recommended)… Or use
  your own payments processor": search of EMV processors → processor-specific fields (MCC Code, Maximum Monthly Amount,
  Account Number, Processor Description, Settlement Platform, Merchant Number, Sort Code, Duplicate Checking + seconds +
  override, Default Industry Classification retail / ecommerce / moto), Merchant Service Details (contact), Payment Details
  (use existing bank account vs set up a new settlement account; Capture more than was Pre-Authorized), VAR Sheet.
- Switching processor → "Information will be discarded — Changing payment processor will discard all information from Merchant Service tab!"

## Financial tab
Figma: [section 28582:53698](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28582-53698) ·
errors [28665:78897](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28665-78897),
[28665:80967](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28665-80967),
[28665:82835](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28665-82835)

1. **Business and Financial Information** — Parent Company, Date of Incorporation, product line description, Industry,
   Business Sales Volume / Turnover (USD), Number of Employees, revenue / funding sources, MCC Code, Currency, current
   processor, **Operating Status** (select, "Select Status" placeholder, required; options Active / InActive — Figma only
   shows InActive, the rest TODO(confirm)). Operating Status restored (Andrian 2026-12-07; shown in every frame after
   82011). **Merchant Tax ID # stays removed.**
   **"Date of going live"** (Andrian 2026-12-08, back after its removal by the Figma comment of 2025-08-28): date field
   (MM-DD-YYYY + SEDatePicker calendar, opens on this month, future dates allowed) directly under Operating Status, shown
   **only when Operating Status = InActive or Start-up**, hidden for Active / no status. **Required whenever shown**
   ("Date of going live is required."). Switching to Active hides it and drops it from validation and progress; the
   typed value is kept and comes back with InActive / Start-up.
2. **Processing Information** (no Invite people widget on this header — Andrian 2026-12-07, although Figma draws one) — regulated activity Y/N → Business or Service License (**multi-file** upload);
   geographic % split (USA, EU, Canada, Mexico, Japan, South Korea, Other); card payments in the last 24 months Y/N →
   Visa / Mastercard / AMEX / Discover per period; data breach Y/N → description; violation notice Y/N;
   current processors Y/N → Transactional data file upload (**multi-file**, at least 1; Andrian 2026-12-07, Figma 28596:58389); chargeback / refund history, average / highest ticket, delivery period;
   PCI compliant → Level 1–4 / Not Compliant / I do not know / Self certify + expected date.
   The three BlueSnap Y/N questions (Fraud/Risk Monitoring Program, Previously terminated, FTC complaint) are **removed**
   (Andrian 2026-12-07: no Figma frame has them).
3. **Merchant Transactional Data & Reserve Calculation** — 12-month volume; 3-year table (Volume, Count, Average, Highest,
   Refund %, Chargeback %); orders in advance Y/N → delayed-payment % (1 week … 12 months); purchase process;
   subscription Y/N → How often? (Monthly … Yearly); T&Cs public Y/N → upload.
   **Every % field of the tab is 0–100, at most 2 decimals** (Andrian 2026-12-08 — Financial is Vasile's T8 / TCDM-5248, asked
   by Andrian himself): region split, delayed-payment periods, growth year-on-year, each year's Refund % / Chargeback %,
   chargeback / refund history. A value above 100 (typed or pasted) is set to 100 and that field shows "Maximum is 100%."
   (TODO(confirm), not in Figma) until its next edit. **Per field only — no running total and no sum check** across the
   regions or periods (Andrian: "NU în total 100, dar per input"); completion rule unchanged (at least one region / period).
4. **Proofing Documents** — Shareholder Register, Bank Account Statement, Financial Statements, Proof of Federal Tax ID / VAT,
   Certificate of Good Standing, Evidence for the Source of Funds, ID for the account signatory, Interim Financials,
   voided check / ABA-DDA letter. TODO(confirm) which are optional (Figma marks some).
5. **Authorized Signatory Attestation** — "Are you authorized to sign?"
   - **Yes** ([30243:53172](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30243-53172)):
     "Accept the terms" — BlueSnap Terms & Conditions and Privacy rows, each **Review** (opens the document), **Accept Terms**.
     Acceptance is stored with **timestamp and signer name** (Figma comment).
   - **No** ([30251:71007](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30251-71007)):
     "Send to an authorized signatory" — First Name, Last Name, Email, Note (max 100) → Sending →
     "Request sent to an authorized signer — The authorized signer will receive an email with a secure link to review and
     consent to this application. Once terms are reviewed and accepted, you'll be able to complete your application."
     (**2026-12-07 Andrian: copy = Figma** 30251:91306, replaces the D-4 copy, **without** the "line of credit with OatFi"
     part for now — Andrian 2026-12-07 "până ce fără OatFi".) The signer follows the
     [signer flow](submission.md#authorized-signer).

Upload hint "PNG, JPG, GIF, PDF up to 10MB", as in Ownership (Andrian 2026-12-07: keep PDF in the hint; Figma reads
"PNG, JPG, GIF up to 10MB"). All uploads: one file each, "Upload another" replaces it, except the Business or Service License and the Transactional
data file (several files).

## Demo: Financial scenario (prototype)
Andrian 2026-12-07 ("Fă și aici scenarii cum avem la connectors"): on the Financial tab the demo bar shows a **Financial
scenario** button + panel, built like the Connectors scenario. **Form** first (Andrian 2026-12-24, Business Information's
wording): Empty / Partial / Missing / Complete = the presets `picker` / `prysym-filled` (filled + uploads) / `missing`
(required errors shown) / `complete`; it fills only Financial, sets Added after submit to No and **never changes the status**
(no Financial / Business Plan preset does, except Added after submit and Business Plan Read-only → Pending Approval; leaving
those puts back the status from before). Then its sections (Processor — with Answers + Terms for the Prysym presets that set them; Terms has "Not answered" — then Added after submit, Quick scenario; text only, 2026-12-24)
show at once; on **My data** (the user's own answers) nothing is picked (2026-12-24, no "My data | Scenario" switch). A pick reloads with `?financial=<key>` (a deep link works the same; it switches the Merchant
Services add-on on if needed). Saving goes on during a scenario with the user's own values (shell `demoUserRecord`, 2026-12-24), and **Reset this tab** (panel foot; disabled when the tab runs no scenario; **Reset all tabs** ends every scenario) brings back the user's own Financial
answers, add-ons and "left incomplete" marks exactly (shell `FIN_BACKUP`; when signed in, the saved copy).

Listed (Andrian 2026-12-07 "prea multe": 15, in this order; the list shows one group open at a time):

| Group | Key | Label | Figma |
|---|---|---|---|
| Added after submit | `added` | New tab (blue dot): status Pending Approval, Merchant Services in the `se_changes_v1` add-on mark → sonar dot on Financial, empty | 28597:82011 |
| | `added-left` | New tab left incomplete: Parent Company edited and left → amber "!" (`se_left_tabs_v1`) | 28597:82011 |
| | `added-ready` | New tab filled: complete and visited (green check) | — |

**Per tab (Andrian 2026-12-24):** the Financial presets change only Financial. Business Plan has its own "Added after submit"
group (No / New / Incomplete / Filled, after Validation, before View; same hint) → `?bplan=…​.late-<new|left|filled>`: New =
empty + dot, Incomplete = no file + left mark ("!"), Filled = attached + left mark (check); Pending Approval, read-only off. The
Merchant Services mark is on while either tab's late scenario runs (`DEMO_OWNS`: financial `m:merchant`, bplan `m:merchant`;
Reset this tab on one keeps the other's; the mark goes when the last ends). Old links `?financial=late | late-left | late-ready`
still change both tabs: init rewrites them to `added*` + `?bplan=empty|attached.notstarted.ok.edit.late-<new|filled>` (an
existing `?bplan=` wins). While only one tab's scenario runs, the other tab is a late add-on tab too (one mark per add-on): it
shows the dot until it is filled or left with changes.
| Processor | `picker` | Processor picker | 28597:82011 |
| | `own` | Own processor form, empty | 28597:86859 |
| | `discard` | Change processor warning: "Information will be discarded" open over Prysym USA (MCC 7631) as drawn — not over the own form | 28582:56004 |
| Prysym USA | `prysym-no` | Every answer No (PCI self certify) | 28582:53700 |
| | `prysym-yes` | Every answer Yes, nothing uploaded | 28595:16433 |
| | `prysym-filled` | Filled + uploads (PCI Level 3, "How often?" empty) | 28596:58389, 28596:77785 |
| | `missing` | Missing fields shown: Every answer Yes, left incomplete → "!" + required errors (flagMissing) | 28595:16433 |
| Terms | `terms-agreed` | Yes: both reviewed, both checked, Accept enabled | 30251:69007 |
| | `terms-accepted` | Yes: terms accepted (tab stays in progress: the frame's data is partial) | 30312:159020 |
| | `signer-filled` | Send to signer: dialog open, filled (Johhny Anderson, example@email.com); Cancel puts the previous choice back | 30251:87021 |
| | `terms-sent` | Sent to an authorized signer | 30251:91306 |
| Done | `complete` | Complete (tab green check) | — |

Not listed, deep link only (old links keep working; `hidden: true` in `SCENARIOS`): `search` (28597:84519), `own-picked`
(28597:85894), `own-filled`, `industry` (list open, 28598:174394), `pay-new` / `pay-bank` (Payment Details 28598:173416;
`pay-bank` picks the first Connectors bank, none → the disabled card of 28598:34803), `att-none` (nothing chosen,
30251:71008), `terms-review` (30243:53173), `terms-reviewed` (reviewed, unchecked, 30251:67003), `signer-empty`
(30251:72365). "Upload in progress" has no preset: FileUpload's simulated progress is random and timed, it can't be held.

**What a preset may change** (Andrian 2026-12-07): only the Financial tab, the Business Plan tab (late presets), the status and
the add-on / changes / left marks. Every non-late preset runs in **Pending Enrollment Data** (editable), the late ones in
Pending Approval; the preset's status wins over a `?status=` in the URL (Sign in puts one there). The other tabs keep exactly
what they show — no demo-status seed or restore while a preset runs. "My data" puts everything back byte for byte (session
snapshot in `FIN_BACKUP`; signed in, the saved copy).

The "Added after submit" presets set the real storage marks (status, add-on mark, left-tab mark), so Next Step walks the new
tabs then opens Submit as for a real late add-on; another preset or "My data" puts the user's own status and marks back.

Merged: "PCI No / self certify" is part of 28582:53700 (`prysym-no`); 28596:77785 is the filled frame with its PCI level
and subscription lists open (`prysym-filled`). Seeds: merchant-services.js `SCENARIOS` / `scenarioFin()` / `ownFilled()`.

## Business Plan tab
Figma (current): SE (In Progress) [4991:343061](https://www.figma.com/design/JXlBv04yGfuOpi0BnNtq7H/?node-id=4991-343061)
(Andrian 2026-12-07) — frames 13 default, 13.1 uploading, 13.9 error, 13.2 wizard start, 13.3–13.7 steps 1–5, 13.8 done,
13.10 step 1 errors, 13.3.1 / 13.3.2 / 13.3.3 / 13.4.1 item dialogs; phones 1473:738124…740671. Older R1 frames:
[28141:35114](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28141-35114).

- **Tab**: gray box with the File Upload attach row ("Attach the Business Plan" + "Articles of Incorporation, Articles of
  Association or Articles of Organization" as drawn, shared hint "PNG, JPG, GIF, PDF up to 10MB"); no amber alert. Left
  without a file (Submit Step 2 / show-missing) → description + zone red ("Business Plan is required." for screen readers).
  Complete = a file. Help card "Need help with your business plan?" + 80px **Get Started Now** → the wizard.
- **Business Plan Creation wizard** (`business-plan-wizard.js`, loaded on demand): full-size dialog. Intro "How to write a
  business plan" → Steps 1–5 (business + key roles, revenue & expenses, customers, competitors, marketing) → Done "You
  did it!". Only Step 1 validates (drawn: What do you sell, industry, both descriptions). Owners pre-filled once from the
  Ownership tab; roles / expenses / competitors / marketing added in stacked dialogs (max 5 expenses / competitors).
  Answers kept in the tab storage (`wizard`). Done with "Add this business plan to my data profile" on → the plan
  becomes the tab's file (tab complete). Download = a .txt of the answers; Review = the same text in a new tab.
- Demo: `&bp=start|1…5|done|error|owner|owner-error|role|role-error|edit-owner|edit-role|expenses` opens that state
  with the Figma sample answers.
- TODO(confirm): option lists (industries, sales ranges, demographics, locations) are not drawn; card header "Your
  Business Plan / File should be Docs, PDF." (Figma) vs the R1 header + PNG/JPG/GIF/PDF zone hint; attach text reads like
  Business Information copy; add labels ("Add Another Competitors" desktop vs "Add Another expense" phone / step 5);
  13.3.3 "Edit Role" shows "Edit structure" with owner fields (typo "Owenership" corrected); what Back to Dashboard /
  Review / Download really do; how new tags are typed in the expenses dialog (Enter / comma).

## Figma pass 2026-12-07 (section 28582:53698, Andrian's link)
- **Initial state = the processor picker** (Andrian 2026-12-07, Figma 28597:82011): a new Financial tab opens on
  "Select a payments processor"; **Get started** = the recommended form (shown as Prysym USA, see D-3).
  Own processor: the search list picks a processor into the field (up-down icon) and a soft square **›** button next to
  it switches the tab (28597:85894); typing again drops the pick. Change → "Information will be discarded" as before.
- Picker / section titles 18px medium; Recommended pill on the card's top edge; Get started = Button xl.
- No rule between the business fields and the "Current option" box; Processing Information has a rule under its text.
- **PCI = No** → "Self certify for PCI Compliance ›" link + "Expected date for certification:" (required, TODO(confirm));
  what the link opens is not drawn → "Coming soon." toast, TODO(confirm).
- "Next 3 years estimated transaction requirements" collapses (minus / plus). 12-month volume has no placeholder.
- Uploads: PNG, JPG, GIF (Figma) + PDF (as Ownership, Andrian 2026-12-01) up to 10MB. Once a file is there the row is the
  shared File Upload Done row on the full width (doc icon, document title without "Attach the", file • size • Uploaded
  Date, Upload another / Delete — Andrian 2026-12-07 keeps this row; Figma 28596:58389 repeats the description instead).
  A re-render mid-upload keeps the file; no "required" error while a file is uploading. VAR Sheet = attach row with doc icon.
- Own processor: Duplicate Checking toggles centred; "Capture more than was Pre-Authorized" = toggle left, 12px text;
  Account type cards gray-50 without border; settlement accounts = Connectors banks — none → the "existing" card is
  disabled and "You don't have any bank account connectors set up. Start adding one by clicking Connect →" sits under it.
  Default Industry Classification has no placeholder.
- Attestation (Figma 30243:53173 … 30312:159020, the "Step 3" frames are this Financial section): terms rows 12px,
  Accept Terms = Button sm with a spinner while it runs ("No" disabled); accepted → only the two checked rows stay, both
  radios locked (Yes light blue). Sent box green-50 + green-300 border, dark title, gray text (Figma copy, 2026-12-07).
  Signer modal 512 wide, Email placeholder "example@email.com", one-line Note, Button xl footer, fields locked while sending.
  BlueSnap Privacy Policy link = bluesnap.com/legal/privacy-policy/.
- **Currency / MCC = searchable selects** (as drawn): field shows the chosen label, gray magnifier right; typing filters,
  a click opens the whole list at the current value; no match on leaving → last value back. Currency = full ISO list
  (Intl, "Name (CODE)", by name, default USD) with the **country flag** in each row and in the field (Andrian 2026-12-07
  "Poate adaugi și țări"; 2-letter prefix, EUR = EU, X.. = generic); typing a country name finds its currency
  ("Turkey" → Turkish Lira). MCC: no flags, placeholder "Select category code".
- **Date fields** (Date of Incorporation, PCI expected date) open the Enroll calendar (SEDatePicker) from the calendar
  button or a click in the field; typing MM-DD-YYYY still works. Incorporation: no date after today; PCI date: future
  allowed (10 years on, opens on this month).
- Not followed (list): Figma "Do yo accept orders in advance?" typo;
  Get started 50 / search 52 high (library 44 / 40); own-form "Processing Information" drawn with a page-size title and
  Invite people (TODO(confirm)); currency flag in the field (Andrian's request, not drawn); License drawn as one row
  (kept multi-file).

**Business Plan decisions (Andrian 2026-12-07):** upload hint stays "PNG, JPG, GIF, PDF up to 10MB" (not Figma's "Docs, PDF"); the attach text stays as drawn (same copy as Articles of Incorporation); the competitors button reads "Add Another Competitor".

**Financial panel (2026-12-29)**: the Form group has no hint line any more; a Form preset's pill reads the option name
(Empty / Partial / Missing / Complete), not the preset's own label ("Processor picker", "Filled + uploads").

