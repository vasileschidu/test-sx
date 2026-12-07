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
   (Pending Approval / Approved…) the base and added products show as "Sticked" rows with a clock, no ×.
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
Figma [R1] "Application Progress" 28370:15445 has 5 statuses; "Not submitted" (before the first submission) is not a Figma status, it is the plain application without a status box. Set by compliance in the back office. The prototype simulates them with a floating "Demo status" pill at the bottom right (the 5 statuses; "Back to before submission" link returns to the draft) (also `?status=<id>`). Each status seeds a consistent state: Pending Approval / Approved / Declined / Suspended fill every tab with valid demo data (Application Progress 100%, tab icons done / clock, read-only); Not submitted / Pending enrollment data restore what the user had. The Financial and Business Plan tabs (Merchant Services add-on) are not seeded.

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
- Pending Approval / Approved: every tab shows the green check (not the clock); the top bar shows "Everything up to Date"
  (blue-50, check, blue-600; "Up to date" below sm) instead of Next Step. TODO(confirm): no Figma frame for this pill.
- Added add-on rows show no clock icon (Andrian). Add-ons not yet added stay active. Adding one after submission (Andrian 2026-12-07, same pattern as
  Update My Details) **keeps the status** and the status box and marks "changes not submitted": its row turns Added=On with the blue In-progress spinner
  and the remove X (the submitted products keep their read-only look); its tabs appear with a blue pulsing blue dot (was a "New" badge), the app opens the first one (1 s blue
  highlight on the tab) and only those tabs are editable (the submitted tabs stay read-only with Update My Details); toast "<Add-on> added. Complete
  <Tab A> and <Tab B>, then submit." The top bar shows Next Step: it walks to the new tabs still incomplete, then opens Submit (blocker if something
  is missing). Confirm → Pending Approval, badges / spinner / mark cleared → "Everything up to Date". Removing the add-on (X) before submitting drops
  its tabs and its mark; a pending Update My Details change keeps Next Step.
- "Update My Details" (secondary md, pencil) in the tab header for every read-only status (Pending Approval, Approved, Declined, Suspended), not in Pending Enrollment Data; hidden for contributors. It opens an **edit mode of the active tab, status unchanged** (Andrian 2026-12-07 reference): the header shows Invite Someone to Help, Cancel and Save Changes (no avatars); the tab's fields become editable. Save Changes stays disabled until something changes (and again when the values are back to the original). Save Changes checks the tab's required fields (errors shown, stays in edit mode), then keeps the edits, saves them and shows "Your changes have been saved."; Cancel puts the values back. Leaving the tab, picking another business or reloading while editing discards the unsaved edits (no confirm; toast "Your unsaved changes were discarded.", TODO(confirm)). Not built: the reference's per-field "Externally added" badges with inline Update buttons.
- Saved changes after submission (Andrian 2026-12-07): Save Changes with a real change marks the business "changes not submitted" (sessionStorage `se_changes_v1` { businessId: true }, saved with the application). While it is set the status and status box stay as they are, the top bar shows **Next Step** instead of "Everything up to Date", and Next Step opens Submit (normal flow, blocker if something is missing). Confirm → Pending Approval and the mark is cleared ("Everything up to Date" again); any other status change clears it too. Cancel or a save with no net change sets nothing.

### Tab bar overflow hint (Andrian 2026-12-07)
When the tabs don't fit (e.g. 6 tabs with Merchant Services, or at 375), the side that has more tabs shows a white fade
(dark: gray-900) and a small round arrow button; clicking it scrolls the tab bar by ~60 % of its width. The scrollbar is
hidden. Both hints disappear when there is nothing more to scroll to on that side. Keyboard users still move with the arrow keys in the tablist.

### New-tab dot = heartbeat (Andrian 2026-12-07)
The blue dot on a late-added tab beats like a heart: two quick beats (scale 1 → 1.3 → 1 → 1.3 → 1) and then a rest, every 1.4 s, with a soft halo after the beat. It stays still under prefers-reduced-motion.
Update (later 2026-12-07): the dot is now a **sonar ripple** (steady dot, two rings spreading out, 1.8 s, staggered) instead of the heartbeat.
A new add-on tab that the user leaves with required fields still empty loses the dot and shows the amber "!" like any other tab (Attention).
Refined (2026-12-07): only visiting a new add-on tab keeps the dot; it turns "!" only when the user changed something in that tab and then left it incomplete.
