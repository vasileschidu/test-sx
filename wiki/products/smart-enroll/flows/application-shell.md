---
title: SMART Enroll — Application shell, statuses and progress
type: flow
status: draft
last_reviewed: 2026-11-18
product: smart-enroll
area: application-shell
version: "R1"
figma: https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28107-8955
source: drafted from Figma jLooCmHwqJcYV5p5d8BHnO frames 28107:8955, 28471:37074, section 28370:15445 on 2026-11-17; decisions D-10, D-11, D-12, D-14 (defaults accepted 2026-11-18); needs human review
---

# Application shell

The frame every application tab lives in. Index: [standard.md](../standard.md).
Figma: [menu anatomy 28107:8955](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28107-8955) ·
[standard frame 28471:37074](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28471-37074).

SMART Enroll is its own product with its own shell (`src/pages/smart-enroll/`). It does **not** use `<app-nav>` /
`<app-topbar>` from the Hub; it gets its own shared shell script inside the product folder.

## Top bar
SMART Hub logo · **Invite people** (+ info icon) · avatars of people on the application · business switcher
(name + chevrons → Choose a Business) · **Next Step** (primary, goes to the next tab; on the last tab it opens
[Submission](submission.md)).

## Left panel
1. **Application Progress** — % badge + bar (rule below).
2. **Status box** — only after the first submission (statuses below).
3. **What are you looking to do?** — product list, each with ⊕ to add and an info icon:
   - AP/AR Payments — base, always selected, cannot be removed.
   - Supply Chain Financing — listed but **not addable** (disabled row, no click action, no badge; D-10, badge removed 2026-11-26).
   - Merchant Services — add-on, see [merchant-services.md](merchant-services.md).
   - Cross-Border Payments — add-on, see [cross-border.md](cross-border.md).
   Row states follow SE `Main Menu/Add-ons` (DS-050): not added = dashed ⊕ + blue name (hover gray row, blue ring);
   added while editable = 2px blue border + shadow + logo + in-progress spinner (+ × for add-ons); after submission
   (Pending Approval / Approved…) the base and added products show as "Sticked" rows with a clock; submitted add-ons keep
   the × (Andrian 2026-12-08, see "Removing an add-on after submission"), AP/AR never has one.
   The info icon opens a dark card popover per product (click or keyboard focus; Esc / outside click closes; DS-053).
4. **Help from Transcard** (collapsible) — opens the R1 content: "SMART Suite Knowledge Base" link (new tab) + info icon (DS-051).
5. Footer: Powered by Transcard · Terms of Use • Privacy Policy.

### Adding and removing add-ons (D-11)
- ⊕ adds the product at once (no dialog, SE prototype 10130:351897): its tabs appear, the progress % is recomputed, its
  first tab opens and focus moves to the card heading.
- An added add-on can be removed. Confirm dialog "Information will be discarded" — everything entered for it
  (its tabs, its Ownership/Connectors extras) is deleted. Cancel keeps it.

## Main card and tabs
Card header: card title (the Figma heading, longer than the tab label on some tabs: Beneficial Ownership,
Connections for Integration, Business and Financial Information, Cross Border Transactions) + description + Invite people + avatars. Footer: ‹ previous tab / next tab ›.
Each tab has an 18px status icon (SE Step Tabs Status Icons): gray dot = not started, blue spinner = in progress,
amber ! = error, green ✓ = complete; after submission all tabs show the blue clock (Pending Approval) or green ✓ (Approved).
Hovering the icon shows a dark tooltip with the status and "filled / required" (DS-054).

| Tab | Shown when | Page |
|---|---|---|
| Business Information | always | [business-information.md](business-information.md) |
| Ownership | always | [ownership.md](ownership.md) |
| Financial | Merchant Services added | [merchant-services.md](merchant-services.md) |
| Transactional | Cross-Border Payments added | [cross-border.md](cross-border.md) |
| Business Plan | Merchant Services added | [merchant-services.md](merchant-services.md) |
| Connectors | always | [connectors.md](connectors.md) |
| Configuration | always | [configuration.md](configuration.md) |

## Progress (D-12)
`progress % = average of every visible tab's (required filled ÷ required)`, rounded down — each tab weighs the same, add-on tabs count from the moment they are added (Andrian 2026-11-30; Figma R1 shows 25% = 1 of 4 tabs). A tab with nothing required counts as done. The badge is fully rounded (Figma r512).
Optional fields don't count. A tab is ✓ when all its required fields are filled and valid.

## Statuses (D-12)
Figma [R1] "Application Progress" 28370:15445 has 5 statuses; "Not submitted" (before the first submission) is not a Figma status, it is the plain application without a status box. Set by compliance in the back office. The prototype simulates them with a "Demo status" pill (the 5 statuses, Pending Enrollment Data first; no "Back to before submission" footer since 2026-12-29 — Not submitted comes only from the real flow (`?status=not-submitted`, Sign up) or Reset all tabs restoring the user's own status) (also `?status=<id>`). Demo controls show only with the "Demo" switch (bottom right, remembered in the browser, off by default; it floats over the page like a dev tool — Andrian 2026-12-29: covering a field there is accepted, qa:code skips it via `data-qa-ignore-overlap`): then the Status pill sits on the top edge of the Application Progress card (in the menu drawer below 1024 px) and the tab's scenario pill ("My data" / preset) on the top edge of the main card; both open downward. Every scenario panel (Connectors, Financial, Business Plan, Business Information, Ownership, Configuration, Transactional, Submit; 2026-12-24) follows one rule set — title = the tab's name + " scenario"; a group's hint only under its control; options are text only — no icons anywhere in a scenario panel (Andrian 2026-12-24; the Quick scenario lists too); lists of described states are selects with a hint line (Submit Connectors / Scenario); sub-choices are groups of their own; while a scenario runs every group shows its value (groups that don't apply are hidden); order = main state group, tab-specific groups, Added after submit, View last (a Quick scenario list closes the panel where there is one) — and shows its controls at once — no "My data | Scenario" switch: on My data nothing is picked and the first pick starts a scenario; the pill reads "Scenario: None" while the tab shows what the user filled in (tooltip "No scenario: the tab shows what you filled in.") and "Scenario: <preset>" while one runs. **Scenarios of different tabs stack** (2026-12-24, Cristian's bug: Ownership Complete then Business Information Complete dropped Ownership): every tab's param stays in the URL together (`?own=…&bi=…&connectors=…&cfg=…`, also `financial`, `crossborder`, `bplan`), each tab keeps its scenario, tab icons and progress %, a reload keeps them all, and with every tab complete Next Step opens Submit Step 1 without the blocker. One snapshot of the user's own session is taken before the first scenario (sessionStorage `se_demo_snap_v1`: status, status-seed backup, `?status=`). **The user's own entries are never lost** (Andrian 2026-12-24): a tab without a scenario ("Scenario: None") is the user's real data — typed while other tabs run scenarios too — and stays on Reset this tab, Reset all tabs and any reload; signed in, saving goes on while scenarios run (the saved copy gets the user's values, each running scenario's changes taken out). Ending a scenario gives back only what it changed: each scenario's backup holds the user's values of what it writes (`own`: its tab storage keys, its tab's "left incomplete" mark, its add-on's "added after submit" mark, an add-on it switched on, the Connectors new-section dot; Configuration Filled also takes out the demo bank it added). Shared keys are never restored whole: add-ons, Update My Details edit marks, role and members keep the user's current value (an add-on the user added or removed while a scenario ran stays as the user left it; only an add-on the scenario itself switched on goes off). The last scenario to end (Reset this tab) also puts back the status it started from; Reset all tabs sets Pending Enrollment Data (2026-12-29). A Status-pill pick while tab scenarios run seeds the other tabs; the next scenario load undoes that seed on the tabs without a scenario. **Running scenarios follow add-on changes** (2026-12-24): adding Supply Chain Financing while Configuration runs "Filled" fills the new Early Payment Preferences card too ("Empty" leaves it empty, "Errors" shows its errors), so the label stays true; removing it drops the card and the pill keeps its label. Removing Merchant Services / Cross-Border while the Financial / Business Plan / Transactional scenario runs ends that scenario (its tab is gone; a reload doesn't switch the add-on on again). Business Information and Ownership have no add-on sections; a Connectors scenario does not describe the FX provider section (that is the Transactional panel's FX presets), so it is left as the user has it. A late add-on tab a running scenario fills (Business Plan "Attached", Financial / Transactional "Filled") shows the Completed icon, not the blue "new" dot; the dot stays only while the new tab is not filled. When several scenarios need different statuses, the last one picked wins (`se_demo_last_v1`; TODO(confirm)). The panel's foot has **Reset this tab** (ends only that tab's scenario; that tab shows the user's data again, the others keep running; disabled when the tab runs none) and **Reset all tabs (n)** (ends every scenario, the Submit one and a Status-pill pick; what the scenarios changed comes back byte for byte and the status is set to Pending Enrollment Data — 2026-12-29, the user's entries on other tabs stay; disabled when nothing runs). A Submit scenario pauses the tab scenarios and gives them back when it ends. Each status seeds a consistent state: Pending Approval / Approved / Declined / Suspended fill every tab with valid demo data (Application Progress 100%, tab icons done / clock, read-only); Not submitted / Pending enrollment data restore what the user had. The Financial and Business Plan tabs (Merchant Services add-on) are not seeded.

A tab-level warning alert (`SmartEnroll.setTabAlert`) sits above the tab strip, e.g. "Bank account name missing" on Connectors (SE `6017:347689`).
The application is **editable only before submission and in Pending enrollment data**; every other status is read-only.

| Status | Colour | Status box text | Figma |
|---|---|---|---|
| Pending Enrollment Data | amber, In Progress icon (R1 28374:25979) | "Your application is under review and additional information is needed. You should have received an email from our customer service team indicating that information, if you have not received an email, please contact our Customer Service team at <support phone>" | [28471:32962](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28471-32962) |
| Pending Approval | blue, In Progress icon (R1 28374:25978) | "We are completing our final checks and setups for you to use SMART Hub. You'll receive an email soon when the process is complete. If you have any questions, please contact our Customer Service team at <support phone>" | [28471:31765](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28471-31765) |
| Approved | emerald, check circle (R1 28374:25980) | "Your application to use SMART Hub has been approved. You should have received an email with your SMART Hub URL. If you did not receive an email, please contact our Customer Service team at <support phone>" | [28471:33991](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28471-33991) |
| Declined | red, exclamation circle | "Unfortunately, your application has been declined based on the information that we received as part of the enrollment process. If you believe that our decision was made in error, please contact a member of our Customer Service team at <support phone>" | [28471:35020](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28471-35020) |
| Suspended | red, x circle | "Your SMART Hub account has been suspended following an internal review. If you believe this to be an error, please contact a member of our Customer Service team at <support phone>" | [28471:36047](https://www.figma.com/design/jLooCmHwqJcYV5p5d8BHnO/-R1--SMART-Enroll?node-id=28471-36047) |

Lifecycle: *Not submitted* → (Submit) → Pending Approval → Approved / Declined / Pending enrollment data
(→ edit → resubmit → Pending Approval). Approved → Suspended (and back) is a back-office action.
Once Approved, sign-in shows Select Platform ([sign-in.md](sign-in.md)).

## Business switcher (Andrian 2026-11-30)
Business Change menu from the top bar: current business card (initials, name, ID badge, green check), Search business,
the other businesses (initials, name, ID badge, and "• <email>" = who invited you to that business, only on businesses
you were invited to — `invitedBy` in smart-enroll.json / smart-enroll-sign-in.json; TODO(confirm) the meaning with design),
+ Set Up a New Business (fresh Speedy Sign up, `?new=1`; the new business joins the list and opens), Sign out.

Saved businesses (Andrian 2026-12-01): every business created by Speedy Sign up (Enroll now or Set Up a New Business) is
saved on the account email (prototype: browser localStorage `se_enrolled_v1`). It stays in this menu after Sign out, and
Sign in with that email lists it again; Business Information pre-fills each one from its own Sign up answers. An email
known only from Sign up has just its own businesses; a demo account shows the saved ones first, then its demo businesses.

## Invite people (D-14, revised 2026-11-30)
Figma: [REVIEW] User Management `qiy6GvUHQMhdbC7hkXCCyb`, page "In SMART Enroll" 12:58150 (Invite TAB 271:118081,
Members TAB 271:147553). Code: `src/scripts/smart-enroll/invite.js` (own el-dialogs; the User Management
"Invite Business Member" modal is no longer used here). Every `[data-se-invite]` (top bar, card header, "Invite someone
to help" links) opens it.

- **Invite** tab (modal 980): "Invite via Email" = email chips (Enter / comma / space / leaving the field adds one,
  Backspace removes the last, × removes one) + **Select Permission** (View Only / Edit). Picking a level opens
  "<Level> Permissions" (680): the 6 permissions as chips (Data Source Integration, Bank Integration, Onboarding Business,
  Onboarding Ownership, Onboarding Financial, Configuration; × removes, + adds back), Cancel / Confirm. The picked level
  shows a pencil (customise again) and a green check. Checkbox "add this user to the user list of the payment portal"
  (+ info tooltip) → **Grant Access to SMART Hub** (Cancel / Confirm). Add a Message. **Send** → **Invitation Sent**
  (Done). Invitees become avatars in the top bar and card header.
- **Members** tab (count badge): avatar + email, "Grant access to payment portal" checkbox (check → Grant Access,
  uncheck → **Remove SMART Hub Access**), menu View Only / Edit (→ Edit Permissions) / **Remove User** (→ "Remove User
  from list"). sessionStorage `se_members_v1`.
- TODO(confirm), not in Figma: errors on Send without an email / a permission ("Add at least one email address.",
  "Select a permission.", "Enter a valid email address."); Confirm disabled with no permission left; empty Members text.
- `?role=contributor` still shows the application as a Contributor (Next Step on the last tab disabled, tooltip "Only the
  applicant can submit this application").

A business the user created (Speedy Sign up, saved on the email) starts with only the applicant in the avatars and in
Members (Andrian 2026-12-01): its members are kept per business (sessionStorage `se_members_v1:<business id>`); the demo
businesses keep the demo people (Maya Chen…).

## Storage: saved application (Andrian 2026-12-03)
The application survives closing the tab, a new tab and a server restart, per account email + business (prototype:
browser localStorage). The tabs still read / write sessionStorage (`SmartEnroll.storageKey(tabId)` = `se_tab_<id>`, plus
`se_status_v1`, `se_addons_v1`, `se_role_v1`, `se_left_tabs_v1`, `se_members_v1*`, `se_submission_v1`); shell.js mirrors
them to localStorage `se_app_v1` `{ "<email>": { "<businessId>": { "<sessionKey>": "<raw json>" } } }`.
- **Owner**: sessionStorage `se_app_owner_v1` `{ email, business }` = whose data this tab holds.
- **Save**: on every sessionStorage write / remove of one of those keys (one save per task, so the last edit is written
  before the tab closes) and on `pagehide`.
- **Restore**: on load, before any tab renders: signed in (`se_account_v1.email`) and the tab holds another owner's data
  or none → the saved record of that email + business (none = empty, e.g. Set Up a New Business). A first sign-in adopts
  what the tab already had. Business Change saves, loads the other business's record and reloads (without `?status=`).
- **Sign out** keeps the record; signing in again with the same email shows it. Another email never sees it.
- **Demo stays in the tab**: a demo-seeded status (Pending Approval / Approved / Declined / Suspended) saves the user's
  own values (`se_demo_backup_v1`) and the last real status; `?connectors=` / `?fx=` / a Submit scenario (`?submit=`, see
  [submission.md](submission.md) Demo) pause saving (`se_app_paused_v1`) and the next load without them restores the saved data.
- **New tab / link** (Andrian 2026-12-04): localStorage `se_last_v1` `{ account: { email, enrolledOnly }, business }` = the
  last signed-in account + business, written on every signed-in load (after Sign in / Sign up) and on Business Change,
  removed on Sign out. A tab with neither an account nor a business in sessionStorage (a new tab) restores it, then the
  saved record loads as above. `?business=<id>` opens that business of the account (unknown ids are ignored).
- **No email** (demo without sign-in): session only, as before; a tab left by a signed-out owner is emptied.
- **Real submit** (Submit → Confirm, 2026-12-04): `SmartEnroll.setStatus("pending-approval", { submitted: true })` switches
  in place (no reload, Step 4 stays until Done) and sets `se_submitted_v1`, so the status seed never replaces the user's
  own complete data with demo data, also after a reload; the status is saved.
- Limits: one browser only (no server); localStorage quota ~5 MB (large uploads
  kept as data URLs can fail to save — a console warning).

## Responsive
Figma is desktop only (1728). We build 375 / 768 / 1280 ourselves: below 1024 the left panel collapses into a
drawer opened from the top bar, tabs scroll horizontally.

## After submission (Andrian 2026-12-04)
- Pending Approval / Approved: every **complete** tab shows the green check (not the clock); an incomplete tab in any
  read-only / final status (Pending Approval, Approved, Declined, Suspended — Andrian 2026-12-29) shows its real state
  (In progress spinner, or the amber "!" when flagged) with the matching tooltip, and the progress badge turns green only at 100 %; the top bar shows "Everything up to Date"
  (blue-50, check, blue-600; "Up to date" below sm) instead of Next Step. TODO(confirm): no Figma frame for this pill.
- Added add-on rows show no clock icon (Andrian). Add-ons not yet added stay active. Adding one after submission (Andrian 2026-12-07, same pattern as
  Update My Details) **keeps the status** and the status box and marks "changes not submitted": its row turns Added=On with the blue In-progress spinner
  and the remove X (the submitted products keep their read-only look); its tabs appear with a blue pulsing blue dot (was a "New" badge), the app opens the first one (1 s blue
  highlight on the tab) and only those tabs are editable (the submitted tabs stay read-only with Update My Details); toast as for any add-on (see "Add-on added: toast + tab
  strip" below). The top bar shows Next Step: it walks to the new tabs still incomplete, then opens Submit (blocker if something
  is missing). Confirm → Pending Approval, badges / spinner / mark cleared → "Everything up to Date". Removing the add-on (X) before submitting drops
  its tabs and its mark; a pending Update My Details change keeps Next Step.

### Removing an add-on after submission (Andrian 2026-12-08, not in Figma)
It depends on whether the add-on's information was already sent:
- **Submitted add-on** (part of the submitted application; Merchant Services, Cross-Border Payments, Supply Chain Financing —
  never AP/AR): its Sticked row keeps the same × as an editable row (not for a Contributor). × → the usual remove dialog plus
  "<name> is part of your submitted application. Removing it returns your application to Pending Enrollment Data until you
  submit again." (TODO(confirm) copy). Confirm → its tabs and sections elsewhere (FX provider in Connectors, Early Payment
  Preferences in Configuration) and their data are deleted, and the **status goes back to Pending Enrollment Data** (status
  box, pill, editable tabs, Next Step), whether one or all add-ons are removed. The data on screen becomes the user's own
  (the demo status-seed snapshot is dropped, the URL `?status=` is rewritten), so a reload stays in Pending Enrollment Data.
  Toast "<name> removed. Submit your application again to send the change for review." (TODO(confirm)). Submitting again →
  Pending Approval. Re-adding the add-on gives empty tabs. No undo.
- **Late add-on** (added after submission, not submitted yet): removing it only undoes that unsent change — the status stays
  (Pending Approval / Approved), its dot / mark go, and with no other unsubmitted change the header returns to "Everything
  up to Date". Other pending changes (another late add-on, Update My Details edits) stay as they are. Dialog without the
  "submitted" sentence.
- "Update My Details" (secondary md, pencil) in the tab header for every read-only status (Pending Approval, Approved, Declined, Suspended), not in Pending Enrollment Data; hidden for contributors. It opens an **edit mode of the active tab, status unchanged** (Andrian 2026-12-07 reference): the header shows Invite Someone to Help, Cancel and Save Changes (no avatars); the tab's fields become editable. Save Changes stays disabled until something changes (and again when the values are back to the original). Save Changes checks the tab's required fields (errors shown, stays in edit mode), then keeps the edits, saves them and shows "Your changes have been saved."; Cancel puts the values back. Leaving the tab, picking another business or reloading while editing discards the unsaved edits (no confirm; toast "Your unsaved changes were discarded.", TODO(confirm)). Not built: the reference's per-field "Externally added" badges with inline Update buttons.
- Saved changes after submission (Andrian 2026-12-07): Save Changes with a real change marks the business "changes not submitted" (sessionStorage `se_changes_v1` { businessId: true }, saved with the application). While it is set the status and status box stay as they are, the top bar shows **Next Step** instead of "Everything up to Date", and Next Step opens Submit (normal flow, blocker if something is missing). Confirm → Pending Approval and the mark is cleared ("Everything up to Date" again); any other status change clears it too. Cancel or a save with no net change sets nothing.

### Tab bar overflow hint (Andrian 2026-12-07)
When the tabs don't fit (e.g. 6 tabs with Merchant Services, or at 375), the side that has more tabs shows a white fade
(dark: gray-900) and a small round arrow button; clicking it scrolls the tab bar by ~60 % of its width. The scrollbar is
hidden. Both hints disappear when there is nothing more to scroll to on that side. Keyboard users still move with the arrow keys in the tablist.

### Add-on added: toast + tab strip (Andrian 2026-12-08)
- The toast says what was added and where, in two levels (Andrian 2026-12-08: "să arăte mai bine textul"): a title
  "<Add-on> added" and a lighter line naming where to look, the tab / section names in white medium. Built from the
  add-on's tabs in `smart-enroll.json` + the shell's section map; same text before and after submission; no links.
  TODO(confirm) copy:
  - Merchant Services: **Merchant Services added** / "New tabs: Financial and Business Plan"
  - Cross-Border Payments: **Cross-Border Payments added** / "New tab: Transactional · New section: FX provider in Connectors"
  - Supply Chain Financing: **Supply Chain Financing added** / "New section: Early Payment Preferences in Configuration"
- The tab strip then scrolls smoothly (instantly with reduced motion) so the add-on's tabs and the tab it extends
  (Connectors / Configuration) are clear of the edge fade, together with the open tab when they all fit; otherwise the
  open tab stays visible (+ the rightmost marked tab if both fit) and the fade's blue dot hints at the hidden one. The
  selected tab (the add-on's first tab opens as before; Supply Chain keeps the current one) and the focus don't change.
- The add-on toast stays 6 s (other toasts keep 3 s) and doesn't close while hovered or focused (2 s after leaving).
- A marked tab (blue dot: new add-on tab / new section) hidden behind a fade shows a small blue dot in that fade.
- The toast is `width:max-content` capped at 680 px / viewport − 24 px: one line each at 1440, the description wraps
  at 375 (full width).
- **All SMART Enroll toasts sit at the bottom** (Andrian 2026-12-08: "snack bar să nu fie de sus, dar de jos";
  application, sign-up and sign pages): bottom-centre, 24 px above the viewport bottom + safe area, rising and fading in
  (fade only with reduced motion). They lift 12 px above the demo pills when they would touch them (tablet widths; at
  1440 the centred toast clears them, on phones the pills are in the page) and above an open dialog's footer. Other
  products keep their toasts at the top.

### New-tab dot = heartbeat (Andrian 2026-12-07)
The blue dot on a late-added tab beats like a heart: two quick beats (scale 1 → 1.3 → 1 → 1.3 → 1) and then a rest, every 1.4 s, with a soft halo after the beat. It stays still under prefers-reduced-motion.
Update (later 2026-12-07): the dot is now a **sonar ripple** (steady dot, two rings spreading out, 1.8 s, staggered) instead of the heartbeat.

**New section in an existing tab** (Andrian 2026-12-08): when an add-on adds a section to a tab the user had already been
through (in progress, complete, or the application already submitted), that tab shows the same sonar dot. Today: Cross-Border
→ Connectors "FX provider" ([cross-border.md](cross-border.md#new-section-dot-on-connectors-andrian-2026-12-08)). The dot stays on
a visit, goes when the user makes a choice in the section, turns into the amber "!" if they started on it and left without a
choice, and clears when the add-on is removed. Any status, late add-on included.
A new add-on tab that the user leaves with required fields still empty loses the dot and shows the amber "!" like any other tab (Attention).
Refined (2026-12-07): only visiting a new add-on tab keeps the dot; it turns "!" only when the user changed something in that tab and then left it incomplete.

**Dot whenever an add-on is added, only while not filled** (Andrian 2026-12-24):
- Adding an add-on gives its new tabs the sonar dot in **every status**, not only after submit (before submit: `se_new_tabs_v1`,
  screen-reader text "New tab, not filled in yet"; after submit: the `se_changes_v1` add-on mark, "New, not submitted yet").
  Visiting keeps it; changing something and leaving gives the tab its normal icon ("!" / In progress); removing the add-on (or
  a status change) clears it, and a re-added add-on starts new again.
- The dot (new tab **or** new section) shows only while that new part is not filled: a complete tab shows the green check, a
  new section that holds data (Configuration "Early Payment Preferences", Connectors "FX provider") shows the tab's own icon —
  whether the user or a running scenario filled it (e.g. Configuration "Filled" + adding Supply Chain Financing → check).
- The dot has a hover tooltip (shared `data-tooltip`, 2026-12-29): "New, not filled in yet" (new tab before submit),
  "New, not submitted yet" (added after submit), "New section, not filled in yet" (new section); screen readers keep the sr-only text.
- A just-added add-on tab always opens clean: an old left-incomplete mark from an earlier copy of the add-on is dropped on
  add (it showed every required error and the "!"), Financial's error flags reset. A running "Added after submit" scenario
  keeps its add-on mark when the demo Status pill changes the status (the dot stays on both new tabs).
- Demo "Added after submit" is per tab (Andrian 2026-12-24): Financial's group changes only Financial, Business Plan has its
  own group; the Merchant Services mark is on while either runs. Details in merchant-services.md.
- Tab scenarios never write another tab (2026-12-24 audit): Transactional ↔ FX provider split (cross-border.md). Known
  exception kept: Configuration AP/AR "Filled" adds the demo bank to Connectors when it has none (the account needs one;
  removed again when the scenario ends).
- **Tab presets keep the application status** (Andrian 2026-12-24, every tab panel: Business Information, Ownership,
  Financial, Business Plan, Transactional / FX, Configuration): the status stays as the user / Status pill set it. Held
  statuses (shell `demoStatusHold`, put back when the preset ends or changes): View **Read-only** (Business Information,
  Ownership, Configuration, Business Plan) and **Added after submit** (Financial, Business Plan, Transactional) → Pending
  Approval. Still changing the status by meaning: the **Submit** scenario (its step's status, e.g. Step 4 = Pending
  Approval) and a Connectors bank in **Action Required** under a submitted status (the real rule sends the application
  back to Pending Enrollment Data). Reset all tabs also undoes a Status pill change and sets Pending Enrollment Data (2026-12-29).
- A new-section dot also needs its add-on on (2026-12-24 bug: a left-over `se_new_sections_v1` mark from an earlier
  Cross-Border showed the dot on Connectors with no add-on); left-over section / new-tab marks of add-ons that are off are
  dropped on load.
- Connectors pill: a combination no quick preset matches shows its short label ("ERP connected · 1 bank", "API current ·
  3 banks (1 needs action)", "No data source · no bank") instead of "Custom" (2026-12-24).

## Demo QA round (2026-12-29)
- **Demo controls next to their section** (2026-12-29, windows from 1280 px): each scenario control floats on the right of the
  section it changes instead of one menu over the tabs; whole-tab controls (Form, Errors, Read-only, Reset) sit on the card's top
  edge. "Menu | By section" above the Demo switch
  goes back to the one menu (remembered in the browser). Narrower windows have only the menu. Same scenarios and rules as the menu; the Quick scenario lists are only in the menu
  ("Change processor" warning = an option of Processor).
- **Demo switch stays fixed bottom-right** (Andrian 2026-12-29; a move to the card's top edge was rejected): a dev tool over
  the page, its overlap with page fields is a known exception. **Submit scenario over the Submit dialog**: pill + switch float
  bottom-right in one row (phones: stacked); the dialog keeps room below for them (html `data-se-demo-sub`, submission.js `STEP_SIZE`). The open Submit
  scenario panel never moves the dialog (Andrian 2026-12-29): it floats over the dialog's right side, anchored above the pill,
  and is lifted / capped to end above the dialog's footer so Next / Back stay visible.
- **Reset all tabs → Pending Enrollment Data** (Andrian 2026-12-29): the status is always the first demo step, not the one from
  before the demo; the tabs come back exactly as the user had them (snapshot; a Status pill seed is undone, PED seeds nothing).
- The Demo status menu has no "Back to Before Submission" footer any more.
- **Status held by a scenario ends with it**: Read-only / Added after submit (Pending Approval) and a Connectors bank in
  Action Required (Pending Enrollment Data under a submitted status) hold the status only while they run; resetting one while
  other scenarios run brings back the user's status (`se_demo_snap_v1.userStatus` — the status they started from, or the one
  they picked / reached since: Status pill, Submit, removing an add-on).
- **New add-on tab stays clean whatever the visit path**: "changed" = a trusted input / change / drop / button press inside
  the tab (not the stored value, which tab scripts normalise on mount). Before, adding Cross-Border, visiting Connectors and
  coming back showed 9 errors and the "!".
- **New-section dot in every editable status** (supersedes 2026-12-08 "an empty pre-submit tab gets no dot"): adding Supply
  Chain Financing / Cross-Border gives Configuration / Connectors the dot also in Not submitted, until the new part is filled.
- **Which tabs run a scenario**: no marker on the tabs (a sliders glyph was rejected, Andrian 2026-12-29); **Reset all tabs**
  has a hover / focus tooltip listing them in tab order, e.g. "Business Information, Ownership, Connectors" ("Submit" for the
  Submit scenario, "Demo status" for a Status pill pick), none when disabled; its aria-label carries the same list.
- With Demo on, a tab alert (e.g. Connectors "Bank account name missing") starts 20 px lower so the scenario pill on the main
  card's top edge no longer covers its title.
- **"Added after submit" is per tab**: while only Financial's (or only Business Plan's / Transactional's) late preset runs,
  only that tab gets the "new" dot — unless the user's own data had the add-on marked already.

