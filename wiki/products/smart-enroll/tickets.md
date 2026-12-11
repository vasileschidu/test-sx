---
title: SMART Enroll R1 — ticket map
version: "R1"
---

# SMART Enroll R1 — ticket map

Story **TCDM-5240** "SMART Enroll | R1 prototype build" (epic TCDM-5253). One row per sub-task: which Jira key a change
belongs to, who owns it, which files it owns. A commit that touches several tickets lists every key, and each ticket gets
a Jira comment with only its part. Status: see Jira (statuses below were read 2026-12-02).

| T | Jira | Title | Owner | Files (owns) |
|---|---|---|---|---|
| T1 | TCDM-5241 | Foundation: application shell, data, File Upload | Vasile | `src/pages/smart-enroll/application.html`, `scripts/smart-enroll/shell.js`, `file-upload.js`, `date-picker.js`, `src/data/smart-enroll.json` |
| T2 | TCDM-5242 | Sign in: email + code, Microsoft, Choose a Business, Select Platform | Andrian | `sign-in.html`, `sign-in.js`, `src/data/smart-enroll-sign-in.json`, demo emails / demo businesses seed |
| T3 | TCDM-5243 | Speedy Sign up (3 steps) | Andrian | `sign-up.html`, `sign-up.js` |
| T4 | TCDM-5244 | Business Information tab | Vasile | `business-information.js` |
| T5 | TCDM-5245 | Ownership tab (breakdown to 100%) | Vasile | `ownership.js` |
| T6 | TCDM-5246 | Connectors tab: data source and bank account | Andrian | `connectors.js`, `src/data/smart-enroll-connectors.json`, `src/assets/smart-enroll/source-*.svg` |
| T7 | TCDM-5247 | Configuration tab: SMART Exchange payment preferences | Andrian | `configuration.js` |
| T8 | TCDM-5248 | Merchant Services add-on: Financial and Business Plan tabs | Vasile | `merchant-services.js` |
| T9 | TCDM-5249 | Cross-Border Payments add-on: Transactional tab and FX provider | Andrian | `cross-border.js` |
| T10 | TCDM-5250 | Invite people (User Management modal, Contributor role) | Andrian | `invite.js` |
| T11 | TCDM-5251 | Submission: blockers, 4-step Submit modal, authorized signer | Vasile | `submission.js`, `sign.html` |
| T12 | TCDM-5252 | Final pass: responsive, consistency check, wiki update | Andrian | cross-cutting (wiki, consistency) |
| T13 | TCDM-5260 | SE element states (shared): Yes/No pill, badges, tab status icons, status box | Vasile | shared states across tabs |

Owner = Jira assignee. Changing a file owned by someone else's ticket: post the comment on **that** ticket and say so.
Spec per area: `flows/*.md`; decisions D-n in `overview.md`.
