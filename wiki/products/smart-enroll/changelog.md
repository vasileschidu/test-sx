---
title: SMART Enroll — changelog
type: changelog
status: draft
last_reviewed: 2026-12-08
product: smart-enroll
---

# SMART Enroll — changelog

Standard versions only, newest first. Entry format: [templates/changelog-entry.md](../../templates/changelog-entry.md).

## R1 — built (2026-12-08)

- Added: the whole R1 flow in the prototype — Sign in, Speedy Sign up, application shell with every tab (Business
  Information, Ownership, Financial, Business Plan, Transactional, Connectors, Configuration), add-ons (added / removed,
  also after submission), Submission (4-step Submit, authorized signer `sign.html`) and the six statuses
  (TCDM-5241…5251). Pages in [standard.md](standard.md).
- Added: demo deep links `src/pages/demo/smart-enroll-go.html` (every status, tab, add-on combination and tab demo
  preset; TCDM-5252).
- Changed: [standard.md](standard.md) status "not built yet" → built.
- Final pass (TCDM-5252): responsive 375 / 768 / 1280, light + dark, qa:code / qa:hover / qa:consistency —
  [qa/2026-12-08-final-pass.md](qa/2026-12-08-final-pass.md). Open Figma differences: DS-003, DS-007…DS-088 in
  [discrepancies.md](../../design-system/discrepancies.md).
- Cross-product impact: none (SMART Hub hand-off after Approved stays a demo).

## R1 — draft (2026-11-18)
- First wiki description of the R1 Figma file: [standard.md](standard.md) and one page per area in `flows/`.
- Decisions D-1…D-14 (defaults from the Batch 1 audit) recorded in [standard.md](standard.md#decisions-r1).
- Not built in code yet.
- 2026-11-24 Sign in built (TCDM-5242): `src/pages/smart-enroll/sign-in.html`, demo emails in [flows/sign-in.md](flows/sign-in.md#prototype-notes).
