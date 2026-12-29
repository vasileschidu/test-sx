---
title: SMART Enroll — Connectors tab
type: flow
status: draft
last_reviewed: 2026-12-02
product: smart-enroll
area: connectors
version: "R1"
figma: https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28276-88185
source: drafted from Figma jLooCmHwqJcYV5p5d8BHnO section 28276:88185 on 2026-11-17; decision D-13 (defaults accepted 2026-11-18); needs human review
---

# Connectors tab

Always shown. Index: [standard.md](../standard.md).
Figma: [initial 28511:32098](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28511-32098).
"Connections for Integration — Connect your source for AP/AR data and bank accounts to make and receive payments in SMART Hub."

**Not required to submit** (D-13): an application can be submitted without a data source or bank account; the Submit
modal shows "Your connections are incomplete" and payments in SMART Hub stay blocked until both are connected.
For progress %, Connectors counts as complete when one data source is selected and one bank account is Connected.

## 1. Data Source Preferences
"By selecting one of the options below, you will allow us to establish a connection to your AP/AR data that will be managed
and configured through SMART Hub." + Invite someone to help. Three cards, **one active at a time** ("Current connection" tag).
Switching → "Information will be lost — Once you change the option your current progress will be discarded. Do you wish to continue?"

### ERP/Accounting Software — [28513:33218](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28513-33218)
Modal "Enable ERP/Accounting Software":
1. Step 1 of 3 — "Select from one of these providers": Sage Intacct, QuickBooks, Acumatica, KNNX, Guide ClaimCenter,
   Oracle NetSuite. "Your ERP is not listed? Let us know…"
2. Step 2 of 3 — Sign in: User ID, Password, Company; "See the Integration Guide".
3. Step 3 of 3 — "Pending Verification — Confirmation of connection required … needs a token confirmation…" **Validate Connection**.

Then table "Your ERP/Software accounts" (Account, ERP, status), Refresh connection, View Details / Edit, Switch to Another Connection.

### Batch Data Upload — [28555:37865](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28555-37865)
Explainer modal: "You will be given details on how to upload a data file within the platform." Continue / Cancel → "Current connection", Learn More.

### API Connection — [28555:38922](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28555-38922)
Explainer; "View accounts →". **API Keys and Credentials**: Client ID; View Details: Client Secret (masked), Scope,
Access Token URL, Payable Key, Party Key (Client ID in the regular sans font; the Client Secret copy icon is shown
disabled — the secret is only shown once, at creation; Figma 28565:34173 / 28565:43580). **Generate New Client Secret** → confirm → "Client Secret Created — Please copy
the new client secret and save it somewhere safe. For security reasons, we cannot show it to you again." Done.
Disconnect → "Are you sure you want to disconnect?"

## 2. Bank Account — [28555:40542](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28555-40542)
"By connecting to your bank account, SMART Hub can draw the funds necessary to originate payments and deposit payments
directly into your bank account." Empty: "No bank account added yet — Connect your bank account and get started, invite
someone from your team to help." **Connect** →

1. "Connect Your Bank Account — Who do you bank with?" — bank tiles (Bank of America, JPMorgan Chase & Co., US Bank,
   Wells Fargo, Goldman Sachs, KeyBank — Andrian 2026-12-03, replaces Jack Henry; official logo bank-keybank.png); "Don't see your bank listed?"
2. Sign In to Your Account, Step 1 of 2 — Name as it appears on the bank account, Address, State, ZIP, Country,
   Account type (Savings / Checking), ACH Routing Number, Account Number, ACH Company ID (cheque illustration).
   Step 1 prefilled from Business Information (empty when BI is empty) — differs from Figma 28555:51801 (empty);
   TODO(confirm) with design (Andrian 2026-12-02, TCDM-5246). Name = legal business name; Address = BI address, line 2 and
   city joined; Country (United States / Canada / United Kingdom) drives the State / Province list (UK: no state); ZIP.
   All editable. Editing a saved bank keeps the bank's stored values. Country options show the long names of Business
   Information's list ("United States of America (the)", "United Kingdom of Great Britain and Northern Ireland (the)"); the
   stored value stays "United States" / "Canada" / "United Kingdom".
   **United Kingdom** (Andrian 2026-12-04, screenshot; no R1 frame has "Sort Code" — TODO(confirm) with design): after the
   divider Country first, then Address, City / Town, Postcode (full width, no State) · divider · Account type Business /
   Personal (Business default) · Sort Code (`00-00-00`, 6 digits, formatted while typing) · Account Number (`00000000`,
   8 digits, eye). No cheque, no ACH Routing / Company ID. BI prefill splits City / Town from Address. Switching Country
   between US/Canada and UK rebuilds Step 1 in place (address kept, bank numbers + type reset). Saved UK banks keep
   city / postcode / sort code; the table shows the sort code masked under "Routing number" (TODO(confirm) label) and
   View Details labels it "Sort Code".
3. Step 2 of 2 — "Sign in with Your Treasury Services Banking Credentials" (bank-specific API fields; optional credentials
   upload; link "Set up a Funding Account →"). **Always opens prefilled** (Figma 28619:71150, Andrian 2026-12-04): the 8
   credentials show masked `XXXX…2312` + pencil, also on a first connect (demo values, saved on the bank by Next, so a later
   edit shows the same); the upload row stays an empty drop zone.
4. "Name Your Bank Account" (Skip) → "Please wait" → table.

**Set up a Funding Account** ([28564:51779](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28564-51779),
28564:51963, 28564:52210; link in the bank picker and in Step 2): "Our implementation team will contact you to finalize your
setup." · "Is this your primary contact details?" card with the applicant (business Sign up contact, else the demo applicant):
name, email, phone — picking it enables **Send Request**. "No, I want to use other contact details" → Email Address, Phone
Number (`+1 (000) 000-0000`), Add a note (Optional); Back returns to the card, then to the dialog the link was in.
→ "Your request has been received!" (blue check) **Got it**. Nothing is stored (Figma shows no resulting state).
TODO(confirm): Email + Phone required ("<Field> is required", valid email, 10 digits) — Figma shows no error state.

**Step 2 (new and edited bank)** ([28619:71150](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28619-71150)):
the 8 treasury credentials are kept on the bank and show read-only, masked `XXXX…2312` (last 4) with a pencil; the pencil
opens that field empty for a new value (TODO(confirm): Figma has no edit state). Untouched fields keep the saved value.

**Your Bank Accounts** table: Bank, Routing number, Account number (masked), status (Connected / Action Required) + Add.
Action Required ([28619:77297](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28619-77297)):
one alert above the tab card (shell `setTabAlert` with `action`) "Bank account name missing — Your ERP connector is missing
the Bank Account Name. SMART Hub is unable to update your information. Please select one from the list." + **Add bank account
name** (opens that bank's View Details; hidden while read-only). Row actions: Refresh Connection, View Details.
**View Details** ([28623:40896](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28623-40896)):
Edit / Disconnect; searchable select "<ERP> Bank Account Name" (Sage Intacct → "Intacct Bank Account Name"; no ERP source →
"Bank Account Name", TODO(confirm)), placeholder "Select a Bank Account Name", options = the ERP's names
(`erpBankAccountNames`, demo); Save only accepts a listed name (TODO(confirm)). Details: Bank Account Name, Address,
Country (flag), State, masked ACH Routing / Account Number with eye.

## 3. Cross-Border FX Provider
Only with Cross-Border Payments — see [cross-border.md](cross-border.md#fx-provider).

## Prototype notes
All connections are simulated: no real ERP or bank calls; Validate Connection succeeds after a short delay.

**States and dialogs from SE (In Progress) Figma, TCDM-5246** (flow stays R1):
- ERP step 2 **Connect** opens "Please wait — This may take a few moments." (SE 120:45846), then step 3 (Pending Verification).
- **Demo trigger for a failed connection: enter the password `fail`** (any case) in the ERP sign-in. After "Please wait" the
  "Failed Connection" dialog opens (SE 120:45848): "Call our support team at [TranscardNumber] for further assistance."
  Primary **Try again** returns to the sign-in step with the entered values; Cancel / X close the wizard.
  TODO(confirm): the support number (SE shows the placeholder) and the button label (SE shows "Button text").
- ERP row menu: Refresh connection, View Details, **Disconnect** → red confirm "Disconnect ERP — Are you sure you want to
  disconnect the ERP?" (SE 2099:425572) → back to the empty ERP state (the ERP card stays the selected source).
- Status badges follow SE Connector Status (4515:353665): h20, radius 4, 1px border; Connected green-100/200/800;
  Pending Verification is red (as Submit 28676:94218; Andrian 2026-12-04, was blue); Action Required yellow.
- Field errors: red outline + red (!) icon + "<Field> is required" (SE 5360:343203). Info-box dismiss X is blue.
- The Connectors tab shows the error icon (shell tab status) while a bank account is Action Required.

Prototype: `src/scripts/smart-enroll/connectors.js` (TCDM-5246, T6), demo `?tab=connectors&connectors=<key>` (see Demo below).
The FX Provider section (T9) goes into the empty `[data-se-fx-slot]` under Bank Account (`SmartEnrollConnectors.fxSlot()` /
event `smart-enroll:connectors-rendered`); the Submit warning (T11) reads `SmartEnrollConnectors.isComplete()` /
`incompleteMessage()` — API in the components skill.
- Data source tiles and the ERP explainer use the Figma assets (2026-12-02): `source-{erp,batch,api}.svg` (28511:32735) and provider logos `erp-*` (28513:37163). Figma labels the Guidewire row "Guide ClaimCenter" next to a "Guidewire ClaimCenter" logo; we keep "Guidewire ClaimCenter" (TODO(confirm) with design).
- "API integration guide" link (API card + API explainer) → https://developer-sandbox.transcard.com/ (Andrian 2026-12-02), new tab.
- Full Figma pass (2026-12-02, all 39 frames of 28276:88185):
  - Icons are the Figma vectors: dialog headers (ERP wizard, ERP details, API details) and the empty states use the gray
    duotone icons (communication-10, finance-4); Name Your Bank Account and bank View Details use the dark bank tile
    (`source-bank.svg`); confirm dialogs use the solid warning triangle.
  - ERP Step 1 provider tiles and the Step 2 sign-in header show the provider logos. TODO(asset): Figma draws a newer
    "Sage" logo on the tile (28517:37969) — until it is exported, the "sage Intacct" art is shown.
  - Bank logos (sign-in header, "Who do you bank with?" options and value) are wired through `banks[].logo`;
    TODO(asset): the logos are not exported yet — the header shows the bank name, the picker text only.
  - After **Continue** on the API explainer the cards stay with "Current connection" + "View Accounts →" (28555:39103);
    the link opens "API Keys and Credentials". ERP still opens its section right away (28554:65726).
  - "Are you sure you want to do this?" has no description (28565:43789); the new client secret shows in mono with its
    copy icon, no box (28565:44000). Connection Validity chip has a calendar icon (TODO(confirm) icon node).
  - 2026-12-02 (Figma measure pass, TCDM-5246): ERP Step 1 matches 28513:33711 (spec-diff PASS); Next is always enabled
    and with no provider shows "Select a provider." under the tiles (TODO(confirm) copy, Figma has no error state). Bank
    sign-in Step 2: bullet 1 = check, bullet 2 = current dot like every other wizard (decision Andrian 2026-12-04;
    28555:55555 / 28619:71150 draw both as checks). Phones: dialog titles wrap
    (steps move to a second row); the bank table keeps Account, Status and the menu (Bank / Account number from sm).
  - Country in bank Step 1 shows the flag; the bank picker uses the up-down chevron and lists all six banks without a scroll.
  - Long wide dialogs (bank Sign In) keep header and footer visible and scroll their body, as in the 1150-high frames.
  - Not matched yet (assets / decisions): business avatar in the ERP account card (Figma: orange logo circle) and bank
    View Details (navy logo circle) — we show initials / the bank tile; Figma "View accounts" (API card) vs "View Accounts"
    (ERP card) — we use "View Accounts" on both; bank Step 1 opens prefilled from Business Information (Figma 28555:51801 shows it empty).
- Figma measure pass round 4 (2026-12-03, TCDM-5246; numbers in the components skill):
  - Wizard headers follow Figma Modal/Header (Invite button / Link per frame, Step bullets 20 every 30, no divider before X).
  - Bank section: empty state "Invite someone to help" is the 38-high Button; table columns 156 / 156 / 148, Action
    Required row amber-50, 20px More options that opens as a 30 circle, menu 254x116 with the Figma icons.
  - "Bank account name missing" banner: padding 12 / 16, 24 above the tab card.
  - Bank Sign In: fixed 838 panel; Step 1 cheque illustration as drawn (343 card, pills + Routing# / Account# tooltips);
    Step 2 upload row = the shared File Upload in attach mode (doc icon + title + description, 312 zone; with a file the
    Done row takes the full width, file name truncated with a title, Re-upload / Delete on the same line), no divider under
    it (Andrian 2026-12-04); the saved-bank edit (28619:71150) adds the "Optional attachment" pill under the zone. Funding links end with "→" as in Figma.
  - View Details: Disconnect is the red Link button with the Figma icon; name field 358; two 358 columns.
  - Phones: no top toast while a dialog is open (it would cover the dialog title); the bank picker keeps every bank on one line.
  - Open (needs design / platform): "Are you sure?" (28565:43789) can't stack over API details (OBModal shows one dialog
    at a time, it replaces it); Connection Validity calendar icon is still the Heroicons solid calendar (TODO(asset));
    Goldman Sachs logo 55 vs Figma 60 wide; the funding contact card wraps to two lines with the long demo e-mail (Figma 80).

## Demo (prototype only)

Andrian 2026-12-03: switch the tab between its states while demoing, without the wizards. On the Connectors tab the
floating demo bar (bottom-right, above "Status: …") shows the dark round **"Scenario"** button (sliders icon), the same
panel as the SMART Disburse "Demo scenario": header "Demo scenario" + "Prototype only. Changes reload the page." +
close X; body = segmented controls (components skill); then the Quick scenario select; **Reset this tab** / **Reset all tabs** pinned at the
panel's foot (= My data; disabled while My data runs — 2026-12-24, no "My data | Scenario" switch any more) (no dialog launcher: dialogs are opened from their real
buttons on the page). Each change applies at once (reload; the panel stays open; Esc closes).

| Control | Options | Shown |
|---|---|---|
| Data source | None · ERP · Batch · API | always |
| ERP status (own group) | Pending · Connected · Switching | only with ERP |
| Bank account | 0 · 1 · 2 · 3 (2 = the "ERP + 2 banks" quick scenario, 2026-12-24) | always |
| Bank status (own group) | Connected · Action required (· Mixed for 2 or 3) | with 1 or more banks |
| Quick scenario | preset select, text only (name + a states line in the list; "Custom" when no preset matches) | always in Demo |

Key: `?connectors=<source>.<erp|->.<banks>.<bank|->`, e.g. `erp.pending.3.mixed`, `batch.-.1.connected`,
`none.-.0.-` (nothing connected). An old `&open=<dialog>` is ignored. Seeded states: ERP pending / connected (Sage Intacct, e-mail = the signed-in user's `erpEmail()`),
Switching = the cards with ERP as Current connection; 1 bank = Bank of America; 3 banks = BofA, Wells Fargo, Chase
(Mixed = Connected, Action required, Connected; bank holder = the active business's legal name). Old pill keys
(`erp-pending`, `banks`, `demo`, `api`…) still resolve (`DEMO_LEGACY`). No ?connectors = My data
(every control shown, nothing picked); a control picked from My data starts from the first scenario: ERP pending, 1 bank,
Action required (2026-12-24).

- **Never saved over the user's data**: with the param, saving to localStorage `se_app_v1` pauses (`se_app_paused_v1`)
  and the shell keeps the tab's own value in sessionStorage `se_connectors_demo_backup_v1`. **My data** drops the param:
  signed in, the saved copy is reloaded; session only, the backup is put back. A status seed (Pending Approval…) taken
  during a demo stores the user's Connectors, not the demo ones.
- **From the Submit dialog** (2026-12-04, submission.md "Connectors buttons inside Submit"): bank Connect / Add bank
  account / Validate Connection run this tab's dialogs over Submit (`openFlow(part)`, OBModal stack); data-source Connect
  and Step 2 Edit inside a Submit scenario start the matching Connectors scenario (table there) and scroll to the section
  (`focusPart(part)`). My data restores the user's data as above.
- Code: `connectors.js` `DEMO_LEGACY` + `demoSpecOf(key)` + `seedDemo()` (API `demoSpec()`, `demoKey(spec)`); shell `connectorsDemoHtml()`, `scnSegmented()`, `scnChange()`, `scnApply()`.
- Panel: `w-80`, `max-h-[calc(100dvh-9rem)]` (no step), body scrolls only if the viewport is shorter; tallest case
  (ERP + 3 banks) is about 520 px: fits 1440x900 and 375x812 without scroll.
- Known limit: the fixed bar covers content at scroll 0; the main column's bottom padding lets every row scroll clear of it.
- A bank in Action Required after submission (Pending Approval / Approved) sends the application back to Pending Enrollment Data, data kept (Figma 28619:77297 shows this screen in Pending Enrollment Data; Andrian 2026-12-07 "A"). The alert keeps "Add bank account name"; Next Step opens Submit; Confirm sets Pending Approval again.
