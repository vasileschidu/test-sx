---
title: SMART Enroll — Ownership tab
type: flow
status: draft
last_reviewed: 2026-11-18
product: smart-enroll
area: ownership
version: "R1"
figma: https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=29777-35602
source: drafted from Figma jLooCmHwqJcYV5p5d8BHnO section 29777:35602 (2026-04 design) and comments on 2026-11-17; decisions D-5, D-6 (defaults accepted 2026-11-18); needs human review
---

# Ownership tab

Always shown. Index: [standard.md](../standard.md).
Figma (current design, D-5): [section 29777:35602](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=29777-35602) ·
[initial 29761:29724](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=29761-29724) ·
[errors 30198:47456](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30198-47456) ·
[total 100% 30219:75173](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30219-75173)

The older "owners with a share 20% or higher? YES/NO" design (e.g. [28632:82094](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28632-82094))
is **outdated** everywhere — add-on pages, Errors page and Submission review use this design too (D-5).

## Beneficial Ownership
"Please provide information on all owners of the business." Empty state: "Add owners to provide the business ownership
breakdown — The total must be of 100%." **+ Add Owner**. Counter "Total breakdown N / 100%".

### Owner form (Owner N)
| Field | Rule |
|---|---|
| Entity Type | Individual / Legal Entity |
| First Name, Last Name (Individual) · Name (Legal Entity) | required |
| Is the ownership share equal or higher than 20%? | No / Yes, required |
| Ownership Share or Voting Rights | required, 0.00–100.00 |

**Save** collapses the owner to a row "Name — N% ownership" (expand to edit, **Save changes**).
**Read-only** (submitted statuses, Andrian 2026-12-08): every owner starts collapsed to the same row, with the same expand / collapse chevron; one owner open at a time, its fields disabled (no Remove, Save / Cancel or Add Owner). Expanding is view state only (not stored); "Update My Details" opens Edit with every owner collapsed.
Remove → confirm ([30219:79063](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30219-79063)) **Confirm**.

### Additional Details — only when the share is 20% or more (D-6)
- **Individual** ([30219:54511](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30219-54511)):
  Date of Birth (MM-DD-YYYY), Nationality, Address Line 1, City, State / Province, Zip / Postal Code, Phone Number, Email,
  ID (Passport, Driver's License, SSN, Other government issued ID), ID Number, ID Issuing Country,
  Government Issued Identification upload ("Legible and not expired, one of: Passport, Drive License, ID card").
- **Legal Entity** ([30219:68324](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30219-68324)):
  Address, Building, Apt., City, State, ZIP, Business Contact Number, Business Email, Country of Incorporation.
  No nested owners of the legal entity in R1 (D-6).

## Legal Entity documents
"Please provide the documents related to your business organization." Attach the Organization Document
("Articles of Incorporation, Articles of Association or Articles of Organization"), PNG, JPG, GIF up to 10 MB. Required.

## Rules (D-6)
- The total must be **exactly 100%** for the tab to be complete. It is validated **as the user types**; a value that
  would take the total above 100 shows an error and the owner can't be saved.
- Errors: "First Name is required.", "Last Name is required.", "Please select an option.",
  "Ownership Share or Voting Rights is required.", "Enter an ownership share of 20% or more." (answered Yes, share < 20),
  "Enter an ownership share below 20%" (answered No, share ≥ 20), "<Field> is required." for each additional detail.
- Error text for total > 100 (not drawn; agent-written copy accepted by the product owner 2026-11-25): "The total ownership can't exceed 100%."

## Country-dependent address (Andrian 2026-12-01)
Additional Details (Individual and Legal Entity) follow their Country, same rules as Sign up / Business Information:
United Kingdom = no State / Province (not required), "City / Town", "Postcode", phones "+44 0000 000000" (12 digits);
Canada = State / Province lists the 13 provinces and territories; other countries = US states. Changing Country clears a
State not in the new list. Long country names truncate in the select.
Address Country lists Canada, United Kingdom, United States (same as Sign up / Business Information). Nationality and ID
Issuing Country list every country (249 ISO 3166 names, alphabetical, flags from flag-icons@7.3.2 CDN like the Hub pages;
Andrian 2026-12-01). Country of Incorporation lists every country too (Andrian 2026-12-02).
ID (Individual) follows the address Country: United Kingdom and Canada = Passport, Driver's License, Other government issued ID
(no SSN; Andrian 2026-12-01 screenshot); a value not in the new list is cleared.
Date of Birth has a calendar (Andrian 2026-12-01): the calendar icon (or a click in the field) opens a date picker with
month / year grids; days after today are disabled; typing MM-DD-YYYY still works.
Uploads (Government Issued Identification, Legal Entity document) accept PNG, JPG, GIF and PDF up to 10MB (PDF added by
Andrian 2026-12-01; Figma File Upload label says PNG, JPG, GIF).
A new owner being filled in (not saved yet) keeps what was typed when you switch tabs or reload (sessionStorage draft);
it still counts as not saved until Save; Cancel discards it (Andrian 2026-12-01). Unsaved edits to an already saved owner are
kept the same way across a tab switch / reload (form reopens, Save changes enabled; Andrian 2026-12-02); Cancel, Save,
opening another owner or Add owner drop them.

## Demo scenarios (prototype only, Andrian 2026-12-08)
"Ownership scenario" panel (scenario pill on the main card, Ownership tab only): seven sections (2026-12-24: shown at once; on My data nothing is picked and the
first pick starts from `one.ind.ge20.under.us.nodoc`) in the order a
user builds the breakdown; each section's options follow from the ones above (an impossible one is disabled with a
one-line note, and a deep link with that mix is coerced to the nearest real state). Every pick reloads with
`?own=<owners>.<type>.<share>.<total>.<country>.<doc>` (+ `&ownview=ro`); **Reset this tab** (panel foot, disabled when the tab runs no scenario; **Reset all tabs** beside it ends every scenario) puts the user's own application back
byte for byte (shell `OWN_BACKUP`). One tab demo at a time: picking it ends a Business Information / Financial /
Cross-Border demo. The tab's own behaviour is unchanged (T5 TCDM-5245, Vasile): `ownership.js` only writes a preset into
its storage, and every preset is a state the real tab can reach by typing.

| Section | Options | What the tab shows |
|---|---|---|
| Number of owners | None / 1 / 2 / 3 | Owner rows (the open one of Over / Missing included). None = empty state, 0 / 100% ([29761:29724](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=29761-29724)); hides the owner sections (only Document and View apply; 2026-12-24, no blank group while a scenario runs). |
| Owner type | Individual / Legal Entity / Mixed | Every owner Individual, every owner Legal Entity ([30219:68324](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30219-68324)), or Individual, Legal Entity, Individual. Mixed needs 2+ owners. For Missing it is the open owner's Entity Type (Individual vs Legal Entity errors). |
| Ownership share | 20% or more / Under 20% | Owner 1's share: Yes + Additional Details filled (Individual: ID upload) ([30219:54511](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30219-54511)) / No, no Additional Details ([30219:50256](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30219-50256)). Other owners follow the shares below (Yes only at 20%+). |
| Total breakdown | Under 100% / 100% / Over 100% / Missing | Under: saved total 60% (1 owner under 20%: 15%), red with "!". 100%: ✓ ([30219:75173](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30219-75173)). Over: the saved owners stay under 100% (Add Owner offered) and the last owner is open, filled, with a share that takes the total above 100% → "The total ownership can't exceed 100%.", Save blocked (as when typing; 1 owner = 120%). Missing: the last owner open with every required error, as after Next Step, tab amber "!" ([30198:47456](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=30198-47456)). 1 owner under 20% → 100% / Over disabled. |
| Owner address | US / UK / Canada / Mixed | Additional Details country of every owner that has them (UK: no State, City / Town, Postcode, +44; Canada: provinces). Mixed = those owners in turn US, UK, Canada, each with its own rules (needs 2+ owners with Additional Details). Disabled with a note when no owner has Additional Details. Invented people / companies per country. |
| Organization Document | Missing / Attached | The "Legal Entity" section's Organization Document — the applicant business's own document, always shown and required. Default: Attached for 100%, Missing otherwise. |
| View | Edit / Read-only | Read-only = Pending Approval (fieldset disabled, "Update My Details"); owners shown collapsed (expand one at a time), an unsaved open owner is not shown (as in the real read-only tab); Missing keeps its "!". Off for Over 100% (that state exists only while an owner is being edited). |

Shares (Owner 1 first; Over / Missing: the last is the open owner): Under 60 · 40+20 · 30+20+10 (Owner 1 under 20%: 15 ·
15+45 · 15+25+20); 100% 100 · 75+25 · 50+30+20 (15+85 · 15+45+40); Over 120 · 75+40 · 50+30+30 (— · 15+90 · 15+45+50);
Missing open · 60+open · 40+20+open (open "No" · 15+open · 15+45+open). Key parts may come in any order; unnamed parts =
defaults (1 · Individual · 20%+ · Under 100% · US). Old links still load: `empty` = None, `incomplete` = 1 Individual Under
100%, `complete` = 2 owners Mixed 100%. Toggle label = owners + Total + only what differs, e.g. "2 owners · Mixed types ·
100%", "3 owners · 100% · Mixed countries", "1 owner · Over 100%", "No owners · Document".

- **Demo status (Andrian 2026-12-24):** this tab's scenario presets keep the application status; only View Read-only holds
  Pending Approval while it runs (see application-shell.md, "Tab presets keep the application status").
