---
title: SMART Enroll — R1 final pass (QA report)
type: qa-report
status: draft
last_reviewed: 2026-12-08
product: smart-enroll
source: TCDM-5252 (T12 Final pass: responsive, consistency check, wiki update); proto-engineer run 2026-12-08 on andrian-sandbox, http://localhost:8899
---

# SMART Enroll — R1 final pass (2026-12-08)

Ticket TCDM-5252. Branch `andrian-sandbox`, served at `http://localhost:8899` (`tools/serve.py`, no cache).
Every state below was opened through the new demo deep-link page
[`src/pages/demo/smart-enroll-go.html`](../../../../src/pages/demo/smart-enroll-go.html) (fresh signed-out demo per link).
Raw output: `tools/ui-qa/out/t12/` (not committed).

## Result

| Check | Result |
|---|---|
| `qa:code` (375 / 768 / 1280 × light + dark), 29 page states | **0 real majors.** 90 majors reported, all known false positives (below); minors: spacing-off-scale 264, radius-off-scale 12 |
| `qa:hover` light + `--dark`, same states | **dark-light-hover 0.** no-hover: 2 fixed (Sign up select), the rest disabled read-only YES / NO pills; covered: page under an open Submit modal; dark-low-contrast 2.5 = blue primary buttons (accepted by the design-system skill) |
| `qa:consistency` | no new off-standard buttons, headings or headers (numbers below) |
| Demo links | 65 / 65 open the right screen, status, tab and add-ons, no console errors |

## Pages × viewports × modes

All at 375, 768 and 1280, light and dark (code-audit screenshots); hover at 1440 light and dark.

| Area | States checked |
|---|---|
| Sign in | `sign-in.html` |
| Speedy Sign up | `sign-up.html` (step 1) |
| Authorized signer | `sign.html` (expired link), `sign.html?token=qa-token` (review), `&view=email` (demo email) — seed `tools/ui-qa/init/smart-enroll-submission.js` |
| Statuses | Not submitted · Pending Enrollment Data · Pending Approval · Approved · Declined · Suspended (`application.html?status=…`) |
| Tabs | Business Information, Ownership, Financial + Business Plan (Merchant Services), Transactional (Cross-Border), Connectors, Configuration |
| Add-ons after submission | `?financial=late`, `?crossborder=late` (new tabs, blue dot, Pending Approval) |
| Read-only tab demos | `?bi=complete&biview=ro&biimg=on`, `?own=complete&ownview=ro` |
| Submit | `?submit=1.on.none.me` (Step 1), `2.on.none.me` (Step 2), `received` (Pending Approval) |
| Configuration with a signer request open | `application.html?status=pending-enrollment-data&tab=configuration` + submission seed |
| Demo links page | `demo/smart-enroll-go.html` (list) |

Not re-walked by hand in this pass (automated states only): adding / removing an add-on from the left panel and
Submit → Confirm. Their start states have links in the "Add-ons" and "Submission" groups of the demo page; the
interactions were verified in their own tickets (TCDM-5241, 5251).

## qa:code — known false positives (not fixed on purpose)

| Finding | Count | Why it is not a defect |
|---|---|---|
| controls-overlap `#se-demo-bar` pills (status / tab scenario) at 768 and 1280 | 56 | Prototype-only floating demo pills over content at ≥ 640 px (lessons 2026-12-08 "demo bar"). Below sm they sit in the page flow. |
| controls-overlap with an open Submit modal (`?submit=…`) | 34 | The audit compares the modal's controls with the inert page under it (lessons 2026-12-04). |

serve.py connection resets: none in this run.

## qa:hover — details

- Sign up "Country" select: no hover on the chevron (trigger without `group/select`) — **fixed**.
- YES / NO pills in read-only tabs (Pending Approval, Approved, Declined, Suspended, `biview=ro`): disabled, static on
  purpose (`has-disabled:` hover = rest).
- dark-low-contrast 2.5 on Next Step, Get started, Connect, Confirm, Review and Acknowledge, Contact Us, Sign in: blue
  primary buttons, accepted by Tailwind design (design-system skill).

## qa:consistency

Before = [consistency-report.md](../../../design-system/consistency-report.md) (2026-11-19: SMART Enroll not built, 0
instances). After = this run, 221 files.

| SMART Enroll (`src/**/smart-enroll*`) | Before (11-19) | After (12-08) |
|---|---|---|
| Buttons (sized) | 0 | 8 — exact 3, off-scale 4, unknown 1 (6 variants) |
| Headings h1–h3 | 0 | 87 — `type-*` role 37, matches a role but not using it 22, no matching role 28 (14 variants) |
| Modal / card headers | 0 | 4 |
| Text inputs (counted) | 0 | 5 |
| Hand-typed colours `-[#…]` | — | 0 |
| Hand-typed values `x-[…]` | — | 50 (shell.js 20) |

Most Enroll buttons go through `SEButton()` (class constants), so the static count sees only 8. The 4 "off-scale" are not
library buttons: the platform cards in Sign in (`<a>` card, `p-8 rounded-3xl`), the floating demo pills (Sign in / Sign
up, kept on purpose) and the email CTA inside the demo email of `sign.html` (follows the email mock-up). Unknown = the
Settlement Platform "Edit" add-on glued to its input.

Whole suite, before this pass → after: buttons 402 / 102 variants → same; headings 392, "no matching role" 153 → same
(the new page uses `type-title-page`); headers 48 / 17; inputs 238 / 32; hex 148 — unchanged.

## Fixes made in this pass

1. `src/scripts/smart-enroll/sign-up.js` — select trigger gets `group/select`, so the chevron darkens on hover like
   every other Enroll select (`sign-up.js?v=20261208t12`).
2. `tools/ui-qa/code-audit.mjs` — `--dark` also sets `theme-reset-20261127`; before, `theme-init.js` dropped the dark
   choice on a fresh browser and every "dark" code-audit ran light. All dark results above are from the fixed tool.
3. New `src/pages/demo/smart-enroll-go.html` (+ a "Demo links" row in `index.html`, components skill row).
4. Wiki: [standard.md](../standard.md) status → built with page links; [changelog.md](../changelog.md) R1 built entry.

## Remaining known issues

- Figma differences already logged: DS-003, DS-007 … DS-041, DS-046, DS-049, DS-050, DS-052, DS-053, DS-082 … DS-088
  in [discrepancies.md](../../../design-system/discrepancies.md); open copy / behaviour questions: DS-089 (list below).
- Demo pills overlap content at ≥ 640 px (prototype-only).

### Open TODO(confirm) (not drawn in Figma; prototype wording or rule) — DS-089

| Area | What is ours until confirmed | Covered by |
|---|---|---|
| Sign in / Sign up | support address placeholder; invalid-email copy; Next Step without a pick; Contact Us (no Enroll frame); Step 2 path | DS-010, DS-016 |
| Shell | leave-edit-mode copy; tabs without field errors get a toast; submitted-add-on copy; status hint wording | DS-083 |
| Business Information | DBA messages; icon / logo formats (Figma 30609:41878 contradicts itself); UK / Canada presets (Figma draws US only) | DS-012, DS-014 |
| Ownership | total > 100 % copy; date / email / phone messages; country + state lists | DS-018 … DS-020 |
| Financial / Business Plan | max 100 % message; group / picker / question copy; PCI date required?; own-processor tooltip copy; attach-row copy; date copy; Business Plan steps 2+ optional | DS-028 … DS-031 |
| Transactional / FX | Cancel request has no confirm step; Monex email differs card vs dialogs | DS-025 … DS-027 |
| Connectors | ERP Next without provider; support number / "Try again"; contact required fields; non-BofA bank line; UK Sort Code; edit pencil state; treasury required fields; unknown bank-name error; mixed-table column label | DS-021 … DS-024, DS-046, DS-049, DS-084 |
| Configuration | invoice range / number / rate / tenor errors and caps; account colour rule; chosen-account display; saved toast | DS-009 |
| Submission / signer | E-Sign Consent copy and URL; Step 1 already-added tile; minimum signer age; Step 1 discard warning; "Waiting for signature" label; undrawn Step 1 / Step 2 combinations | DS-032 … DS-036 |
| Invite people | Confirm with no permission; Send without email | DS-008 |

## Links (local)

- Demo links: http://localhost:8899/src/pages/demo/smart-enroll-go.html
- Live (GitHub Pages, same path): `<Pages root>/src/pages/demo/smart-enroll-go.html?status=approved` etc.
