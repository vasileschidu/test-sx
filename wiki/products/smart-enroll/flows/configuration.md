---
title: SMART Enroll — Configuration tab
type: flow
status: draft
last_reviewed: 2026-12-04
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
| Select Default Receiving Account | required; lists **only** the bank accounts added in [Connectors](connectors.md) (any status; an Action Required bank without a name shows the account holder, as in the Connectors table), then "Add New Bank Account". No bank yet → the trigger shows the placeholder "Select bank account" and the list holds just "Add New Bank Account" (Andrian 2026-12-03; Figma 30669:28414) |
| Min. invoice amount | optional, USD |
| Max. invoice amount | optional, USD, must be ≥ min |

"Please set the minimum and maximum value of each invoice that you would like to be eligible for payment through SMART
Exchange. If no values are entered, all invoices will be eligible." **Save**.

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
