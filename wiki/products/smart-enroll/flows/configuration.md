---
title: SMART Enroll — Configuration tab
type: flow
status: draft
last_reviewed: 2026-12-08
product: smart-enroll
area: configuration
version: "R1"
figma: https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28566-45739
source: drafted from Figma jLooCmHwqJcYV5p5d8BHnO section 28566:45739 on 2026-11-17; needs human review
---

# Configuration tab

Always shown, last tab. Index: [standard.md](../standard.md).
Figma: [28566:45740](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28566-45740) ·
[account select 28615:40095](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28615-40095)

"This is the first step to configuring your SMART Hub and adjacent payment solutions. You'll be able to change these in
the SMART Hub portal as well."

## SMART Exchange Payment Preferences
"SMART Exchange is an option you can enable for instant payments. What is SMART Exchange?" — **no toggle**: R1
`28566:45740` and SE `5136:333009` both draw the fields always visible (the earlier "toggle, off by default" is superseded, DS-009).
Save is disabled until something changes and disabled again after saving.

| Field | Rule |
|---|---|
| Select Default Receiving Account | required; lists **only** the bank accounts added in [Connectors](connectors.md) (any status; an Action Required bank without a name shows the account holder, as in the Connectors table), then "Add New Bank Account". No bank yet → the trigger shows the placeholder "Select bank account" and the list holds just "Add New Bank Account" (Andrian 2026-12-03; Figma 30669:28414). **Option rows** (2026-12-08, dropdown of SE Organisational Proposal `yi8Kl6bZ4iFqq34pbmVbsY` 17298:408881; only the dropdown is taken from that file): two lines — 32 px round bank mark (navy / orange / indigo in list order, TODO(confirm) the rule), account name + the Connectors status badge (Connected / Action Required / Pending Verification), then "<Bank>, ending in 1254" (bank brand from the Connectors data). **Chosen value** in the trigger: 24 px mark + name + "ending in 1254" (no Figma frame draws it: TODO(confirm)). Figma shows no chosen-row state; the app keeps the SMART System Dropdown Item one (gray-100 + semibold + green check) and its gray-100 separators (Figma: none between accounts, gray-300 above "Add") |
| Min. invoice amount | optional; currency code at the right of the field (no $ icon): the chosen account's country (US → USD, Canada → CAD, UK → GBP), no account yet → the Business Information country (Andrian 2026-12-15). TODO(confirm): product hasn't confirmed account / business currency vs invoice currency |
| Max. invoice amount | optional, same currency code as Min, must be ≥ min |

"Please set the minimum and maximum value of each invoice that you would like to be eligible for payment through SMART
Exchange. If no values are entered, all invoices will be eligible." **Save**.

## Early Payment Preferences (Supply Chain Financing add-on)
Shown **only while Supply Chain Financing is added** (D-10), as a second card under SMART Exchange Payment Preferences.
Figma SE `JXlBv04yGfuOpi0BnNtq7H` [5136:335037](https://www.figma.com/design/JXlBv04yGfuOpi0BnNtq7H?node-id=5136-335037) ·
[5138:335519](https://www.figma.com/design/JXlBv04yGfuOpi0BnNtq7H?node-id=5138-335519) (card `11560:319994`).

"Set preferences for which invoices, if any, that you want to finance. Supply chain financing enables suppliers to
accelerate payments from buyers on approved invoices, in exchange for a discount on the invoice due amount." Own **Save**
(disabled until something changes, again after saving; toast "Early payment preferences saved." TODO(confirm)).

| Section | Field | Rule |
|---|---|---|
| Rate — "The discount rate determines the percentage discount that you are willing to accept in exchange for receiving your supplier's invoice early." | APR % (placeholder 0.0, half width from 640 px) | optional; number 0–100, up to 2 decimals — "Enter a rate between 0 and 100." (TODO(confirm), not drawn) |
| Early payment tenor range — "Choose your preferred payment term length range to balance your cash flow needs with the desire to offer early payment incentives to your suppliers." | Minimum payment term length (in days) | optional; whole days, up to 999 (TODO(confirm) the cap) |
| | Maximum payment term length (in days) | optional; whole days; ≥ minimum — "Maximum must be greater than or equal to minimum." (TODO(confirm)) |

- **Optional**: the card does not count towards the tab's progress (TODO(confirm) whether any field is required).
- Removing Supply Chain Financing asks first ("Removing Supply Chain Financing deletes its Early Payment Preferences in
  Configuration.") and deletes the values; adding it again starts empty.
- Added when Configuration was already completed (or after submission) → the Configuration tab gets the blue new-section
  dot (same as Cross-Border's FX provider in Connectors); typing in the card and leaving without saving → amber "!";
  Save clears it.
- Read-only statuses: the card is read-only with the rest of the tab (Update My Details makes both editable; its Save
  Changes stores both).
- **Added after submission** (Andrian 2026-12-08, same as Cross-Border's FX provider in Connectors): until the application
  is submitted again the card is **editable on its own** — inputs and its own Save work while SMART Exchange Payment
  Preferences stays read-only until Update My Details — and its title carries a blue **"New"** badge. Badge and
  editability last until the next submission (the add-on's "changes not submitted" mark), not until Save: saving clears
  only the tab's dot. After resubmitting, the card is read-only with the tab and the badge goes. Also editable on its own
  in the Submit Step 2 Configuration accordion. Added before submission: nothing changes (part of the editable tab, no badge).

## Rules
- The tab counts as complete when it was saved once (account chosen; min / max optional). Save needs the account ("Select a default receiving account.").
- The list follows Connectors live: a bank added / removed there shows up / disappears here without a reload. Removing the
  bank that was the saved default clears the selection and the tab is incomplete again.
- **"Add New Bank Account" is an action, never a value** (Andrian 2026-12-04): choosing it (click or Enter) leaves the
  trigger on the previous account or the placeholder, changes nothing saved (default account, progress) and opens the
  Connectors "Connect Your Bank Account" wizard — over the Submit dialog in Submit Step 2 (stacked; Submit comes back
  after it), as a normal dialog on the tab. Done → the new bank appears in the list, **not** selected (same as adding a
  bank on the Connectors tab; the user picks and saves); Cancel / Esc → back on the select, nothing changed. Focus
  returns to the select either way. In a Submit scenario nothing is persisted (`se_app_v1` unchanged).
- Error text for max < min (not drawn; agent-written copy accepted by the product owner 2026-11-25): "Max. invoice amount must be greater than Min. invoice amount."
- A bank added from "Add New Bank Account" is selected in the list automatically; Save stores it (Andrian 2026-12-07).
- **Demo: Configuration scenario + Supply Chain Financing** (2026-12-24): while `?cfg=` runs, adding Supply Chain Financing
  fills the new Early Payment Preferences card from the running preset (Filled → sample rate 2.5 / min 10 / max 45,
  TODO(confirm) values; Empty → empty; Errors → its errors), so "Scenario: Filled" stays true; removing it drops the card.
  Reset this tab gives back the user's own Configuration and Early Payment values (the card's values only while the add-on
  is still added); the add-on itself stays as the user left it. See application-shell.md, demo controls.
- **Demo: two form groups** (Andrian 2026-12-24, supersedes "Filled fills the card"): the panel has **Payment Preferences
  (AP/AR)** Empty / Filled and, only while Supply Chain Financing is added, **Early Payment (Supply Chain Financing)** Empty /
  Filled; then Validation (Errors go to the filled section(s), to both when neither is filled) and View (Read-only needs both
  filled, no errors). Pill: "Filled" / "Empty" without SCF, "AP/AR filled · SCF empty" with it (+ " · Errors" / " · Read-only").
  Adding SCF while a preset runs keeps AP/AR and starts Early Payment Empty (unless picked; written into `?cfg=` so a reload
  keeps it) → the Configuration tab gets the new-section dot until Early Payment is filled. URL
  `?cfg=<empty|filled>[.ep-<empty|filled>].<ok|errors>.<edit|ro>`; old links without `ep-` → Early Payment follows the form
  (`cfg=filled` = both filled).

- **Demo status (Andrian 2026-12-24):** this tab's scenario presets keep the application status; only View Read-only holds
  Pending Approval while it runs (see application-shell.md, "Tab presets keep the application status").

**Removing Supply Chain Financing while a Configuration scenario runs** (2026-12-29): the `ep-…` part leaves `?cfg=` at once
(e.g. `filled.ep-empty.ok.edit` → `filled.ok.edit`), the AP/AR part keeps running.

