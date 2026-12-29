---
title: SMART Enroll — Business Information tab
type: flow
status: draft
last_reviewed: 2026-11-18
product: smart-enroll
area: business-information
version: "R1"
figma: https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28495-22778
source: drafted from Figma jLooCmHwqJcYV5p5d8BHnO section 28495:22778 and comments (TIN decision 2026-10-20) on 2026-11-17; needs human review
---

# Business Information tab

First tab, always shown. Index: [standard.md](../standard.md).
Figma: [initial 28471:37074](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28471-37074) ·
[DBA = YES 28570:55462](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28570-55462) ·
[dropdowns 28476:47758](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28476-47758) ·
[errors 28632:81938](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28632-81938)

"Please provide your information below." Dismissible banner "Not your business? **Change**" (→ Speedy Sign up Step 2).
Fields pre-filled from [Speedy Sign up](speedy-sign-up.md) are editable here.

## Fields

| Field | Required | Notes |
|---|---|---|
| Business Legal Name | yes | |
| Reference ID | no | info: "Please enter any internal identifier in this field. This number is used for your internal tracking and reference purposes." |
| Business Icon | no | upload; "Icon must be square shaped and at least 16x16 pixels." (Figma typo "ne" fixed) |
| Business Logo | no | upload; "Logo must be 512 pixels in height…" |
| Business Structure | yes | select: Sole Proprietorship, General Partnership, Corporations (C-Corp and S-Corp), Limited Liability Company (LLC), … |
| Stock Symbol | no | |
| Country | — | disabled, United States |
| Legal Address | yes | |
| Address Line 2 | no | |
| City | yes | |
| ZIP / Postal Code | yes | |
| State / Province | yes | select |
| Main Business Phone Number | yes | |
| Main Business Email Address | yes | |
| Business Website URL | yes | `http://` prefix |
| Your Customer Service Contact — Email, Phone Number | yes | grey box |
| Organization Identification Type | yes | select: Tax Identification Number, Bank Party Identification, Central Bank Identification Number, Legal entity identification, Business identification code, GS1GLN Identifier, Employer Identification Number, Data Universal Numbering System, Country Identification Code, Certificate Of Incorporation Number, Clearing Identification Number, Customer Number, Business Number, … |
| ID number | yes | |
| Do you operate under a fictitious name / Doing Business As (DBA)? | yes | YES / NO |

**TIN** is only an option of Organization Identification Type — no separate TIN field (decided in Figma comments 2026-10-20).

### DBA = YES
"Please input your Fictitious / Doing Business As (DBA) name:" DBA Name (required) + "Fictitious / DBA business name
statement" upload: the shared File Upload in attach mode (doc icon + "Attach the Fictitious / DBA business name statement" /
"Upload .PDF or .DOC file" + drop zone; Done row full width), like the Ownership uploads (Andrian 2026-12-02). PDF, DOC, DOCX up
to 10 MB. Delete file → confirm "Are you sure you want to do this?" Delete / Cancel.

### Applicant Information (read-only)
Applicant Name, Applicant Business Role, Applicant Email, Applicant Phone Number — from Speedy Sign up Step 3.

## Rules
- Errors: "<Field> is required." under each empty required field, on Next Step / Submit.
- Uploads take **one file**; "Upload another" replaces it (multi-file is R2).

## Demo scenarios (`?bi=<form>.<country>.<dba>`, `&biimg=on`, `&biview=ro`; Andrian 2026-12-08)
**Business Information scenario** panel, Business Information tab only (2026-12-24: shown at once, nothing picked on My data; a first pick starts from `partial`): **Form**, **Country**, **DBA** (Not answered · No · Yes; "Not answered" = what Empty / Partial / Missing leave, TODO(confirm) label, 2026-12-24),
**Icon & Logo** and **View** segmented (no Quick scenario). Presets change only this business's Business Information data, run in Pending Enrollment
Data and stay editable (signed in too); **Reset this tab** (panel foot, disabled when the tab runs no scenario; **Reset all tabs** beside it ends every scenario) restores the session byte for byte. One part alone works
(`?bi=complete` = complete.us, `?bi=ca` = partial.ca); the old `none` / `uploaded` keys are hidden aliases for `us`.
The floating toggle shows "Scenario:" + what runs ("None", "Missing", "Complete · UK · Icon & Logo"…).

| Section | Key | State | Figma |
|---|---|---|---|
| Form | `empty` | Country picked, every other field blank | 28632:81938 |
| Form | `partial` | pre-filled from Sign up, the rest to do | 28471:37074 |
| Form | `missing` | partial + the real "is required" errors, amber "!" on the tab (every country) | 28632:81938 |
| Form | `complete` | every required field, DBA No (green check) | 28476:47758 |
| Country | `us` · `uk` · `ca` | US address · London business (Postcode, +44, CRN) · Toronto business (Ontario, Business Number) | 28471:37074 · TODO(confirm) · TODO(confirm) |
| DBA | `no` · `yes` | DBA answered No / Yes (DBA name typed, statement uploaded) | 28476:47758 · 28570:56408 |
| Icon & Logo | `&biimg=on` | Uploaded: Business Icon + Business Logo show a demo image ("Brightline" mark / wordmark, `src/assets/smart-enroll/demo-business-{icon,logo}.svg`) with Remove + Change (read-only: image + disabled Change); Empty = no param, the dashed Upload Containers. My data brings back the user's own uploads | — |
| View | `&biview=ro` | Read-only: the tab as after submit (Pending Approval, "Update My Details"); Edit = no param | — |

Key = `<form>.<country>.<dba>`, e.g. `?bi=complete.uk.yes&biimg=on&biview=ro`. Picking DBA, Country, Form, Icon & Logo or View scrolls the page to
that part when it isn't in view. Missing + Read-only shows the amber "!" on the tab (demo only, Andrian 2026-12-08: shell `demoLeftRo`); a real submitted
application still hides the "!" in read-only statuses. On phones the scenario / status pills sit under the card, not floating.

## Country-dependent address (Andrian 2026-12-01)
Same rules as Sign up Step 1: United Kingdom = no State / Province (not required), "City / Town", "Postcode", phones
"+44 0000 000000"; Canada = State / Province lists the 13 provinces and territories; US = the US states. Changing Country
clears a State not in the new list. Applicant Information comes from the Sign up Step 3 contact saved with the business
(also after Sign out / Sign in); businesses saved before 2026-12-01 have no contact and show the demo applicant.
Country sits above Business Structure; Business Structure follows the Country: United Kingdom = Private Limited Company (Ltd),
Limited Liability Partnership (LLP), Partnership, Cooperative Society, Sole Trader, Charitable Incorporated Organization
(Andrian 2026-12-01 screenshot); Canada = General Partnership, Limited Liability Company (LLC), Corporations (C-Corp and
S-Corp) (screenshot); US = the US list. Changing Country clears a
structure not in the new list.
Organization Identification Type follows the Country too: United Kingdom = Company Registration Number (CRN), Unique
Taxpayer Reference (UTR), Registered Charity Number (Andrian 2026-12-01 screenshot); Canada = Business Identification
Number, Business Number, Company Key, Invoice json, Bank Statements, Ballance Sheet, Profit Loss (screenshot +
Andrian; spelling TODO(confirm));
US = the default list. Changing Country clears a type not in the new list.

- **Demo status (Andrian 2026-12-24):** this tab's scenario presets keep the application status; only View Read-only holds
  Pending Approval while it runs (see application-shell.md, "Tab presets keep the application status").

**DBA in the panel (2026-12-29)**: "Not answered" is the DBA state of Empty / Partial / Missing; picking Form Complete turns it
into No (Complete always answers it), so the URL (`complete.us.no`), the panel and the pill agree. The pill names DBA only when it
is not the Form's own answer: "Complete · DBA: Yes", "Partial · DBA: Yes".

