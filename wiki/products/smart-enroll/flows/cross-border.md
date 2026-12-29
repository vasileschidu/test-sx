---
title: SMART Enroll — Cross-Border Payments add-on
type: flow
status: draft
last_reviewed: 2026-12-08
product: smart-enroll
area: cross-border
version: "R1"
figma: https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28598-246304
source: drafted from Figma jLooCmHwqJcYV5p5d8BHnO page 28598:246304 on 2026-11-17; needs human review
---

# Cross-Border Payments add-on

Added from the left panel (⊕). Adds the **Transactional** tab and an **FX Provider** block in Connectors.
Removing it discards both ([application-shell.md](application-shell.md#adding-and-removing-add-ons-d-11)).
Index: [standard.md](../standard.md).

## Transactional tab
Figma: [28603:49485](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28603-49485) ·
[errors 28665:83864](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28665-83864)

"Cross Border Transactions — Give us a few details on the nature of your cross-border transactions and expected volume
split by foreign currencies."

| Field | Rule |
|---|---|
| Estimated number of transactions for the next 12 months | required, whole number (Figma typo "transcations" fixed) |
| Average transaction value | required; currency code at the right of the field (no $ icon) by the Business Information country: US → USD, Canada → CAD, UK → GBP, else USD (Andrian 2026-12-15). TODO(confirm) |
| Highest transaction value | required, same currency code as Average |
| Purpose of Transactions | required, textarea, help "Provide a short description, preferably 1 or 2 sentences." |
| Are you involved in any of the following activities? | required, **one** YES / NO for the list: Dealer of precious stones · Dealer in weapons · Dealer in virtual currency · Controlled substances related · Are you a financial institution |

Order as in Figma (earlier drafts listed Highest first and a Yes/No per activity: DS-026). 5 required answers feed the
tab progress. Errors: "<Field> is required." on leaving an empty field; "Select Yes or No." (agent-written copy accepted by the product owner 2026-11-25).
The Figma error frame shows red fields without text — the app keeps the messages (TODO confirm).
Amounts and the count format **live** while typing (312,321 · money ≤ 2 decimals · count whole), stored without commas —
the same as every SMART Enroll money field (2026-12-08). Figma shows no follow-up questions for **Yes** (TODO confirm).
Prototype: `src/scripts/smart-enroll/cross-border.js` (TCDM-5249).

## FX Provider
In the Connectors tab, below Bank Account. Figma: [28603:106195](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28603-106195) ·
section 28603:87018 · menu 28607:78610 · dialogs 28607:79535 (existing) / 28607:80577 (new) / 28607:82675 (view details) ·
In Progress 28607:81708.

"Choose one or more preferred FX providers…" Provider card (Monex: phone, email) with **Begin Setup** ▾:
- *Already have an account* → dialog "Link your existing Monex account…" (steps 1–3, Contact Details, disclaimer) →
  Confirm → **In Progress** badge + ⋯ menu (View details / Cancel).
- *Don't have an account* → dialog "Begin exploring and setting up an account with Monex" ("Get started now · Set up
  with Monex →" opens the Monex site) → Confirm → In Progress.
- View details = the same dialog with one **Cancel request** button; Cancel request (or menu Cancel) resets the provider
  to Begin Setup. Figma has no confirm step for it (TODO confirm).

Disclaimer: "Transcard connects you with [provider]… We are not a licensed money transmitter…".
Not required to submit (same rule as other connectors, D-13).

Open points (TODO confirm): the dialog contact email is monex@company.com in Figma while the card shows support@monexusa.com
(app follows each frame); the disclaimer keeps Figma's literal "[Monex]" brackets; no "connected / done" state exists in Figma;
"Invite Someone to Help" is labelled "Invite People" (SMART Enroll rule); Connectors section titles stay 20/28 (shared) vs 24/32 in this frame.

## New-section dot on Connectors (Andrian 2026-12-08)
Adding Cross-Border to an application whose Connectors tab was already in progress or complete (or already submitted) puts the
blue sonar dot on **Connectors**, because the FX provider section is new there. Visiting keeps the dot; a choice in the FX
section (Confirm, or Cancel request) clears it; opening a setup dialog and leaving the tab without a choice shows the amber
"!". Removing Cross-Border clears it. Every status, including a late add-on after submit, where the FX section stays editable
while the rest of Connectors is read-only. FX is not required, so it never holds back the Connectors check.

## Demo scenarios (`?crossborder=<key>`)
- **Transactional scenario** panel (named after its tab, Andrian 2026-12-08), Transactional tab only: "Added after submit"
  (No / New / Incomplete / Filled; No = part of the original application) and "Transactional" (Empty / Partial / Yes /
  Missing / Complete). No Quick scenario: the two rows together express every preset (New / Incomplete / Filled = late /
  late-left / late-ready; No + a Transactional segment = that preset). A segment is selected only when the running preset
  maps to it. late-left opens Ownership, as in Figma 28598:278194. The URL param stays `?crossborder=`.
- **FX presets** live in the **Connectors scenario** panel: "FX provider" section (Not started / Setup / In progress + Setup step
  or View), shown while Cross-Border is added; it combines with the Connectors presets, and the Connectors panel's **Reset this tab** ends an FX preset too.
Presets change only Cross-Border data; **Reset this tab** (Transactional panel foot, disabled when it runs no scenario; 2026-12-24 no
"My data | Scenario" switch) restores the session as it was. **Per tab + status kept (Andrian 2026-12-24):** Transactional
presets write only `se_tab_transactional` (+ its left mark), FX presets only `se_tab_connectors-fx` (+ the Connectors
new-section dot); the other part stays the user's own, and ending a preset gives back only what it wrote (`CB_BACKUP.wrote`).
Non-late presets keep the application status (no switch to Pending Enrollment Data); "Added after submit" ones run in
Pending Approval and leaving them puts back the status from before.

| Group | Key | State |
|---|---|---|
| Added after submit | `late` · `late-left` · `late-ready` | add-on added after submit: new / left with errors (opens Ownership) / complete |
| Transactional | `empty` · `partial` · `missing` · `yes` · `complete` | blank / some answers / errors shown / activities YES / all answered |
| FX provider (Connectors panel) | `fx-none` · `fx-menu` · `fx-existing` · `fx-new` | Begin Setup / menu open / "existing" dialog / "new" dialog |
| FX in progress (Connectors panel) | `fx-progress` · `fx-details` | In Progress card / View details dialog |

**Transactional panel groups (2026-12-29)**: **Form** (was "Transactional") Empty / Partial / Missing / Complete — the Business
Information / Financial wording and order — then **Activities** No / Yes (No = the Complete preset, Yes = every field filled
with YES picked; pill "Complete · Activities: Yes"), then Added after submit. The Connectors panel's **FX provider** group
picks the user's own FX state when no FX preset runs (In progress once a request was sent, else Not started).

