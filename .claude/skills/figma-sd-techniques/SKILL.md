---
name: figma-sd-techniques
description: Proven Figma Plugin API techniques for the SMART Disburse Multi-Party Flow page. Covers making attached elbow flow arrows (clone model), the reliable arrow/screen overlap audit, the read-only prototype audit (modal structure, fixed children, broken interactions, detached arrows), building tablet frames, and re-layout without breaking arrows. Load before writing flow arrows, tablet frames, modals or moving sections in Figma.
---

# Figma techniques for SD

Load the official `figma-use` skill first (`get_figma_skill` → `skill://figma/figma-use/SKILL.md`) and
pass `skillNames: "resource:figma-use"` on every `use_figma` call. Rules about *what* to build are in
`sd-design-rules`; this file is about *how*.

Ready-to-paste helpers:
- `references/arrows.js`: `deriveW()`, `cloneArrow()`.
- `references/audit.js`: the overlap audit (reports a DETACHED line instead of crashing on a connector with a lost end).
- `references/prototype-audit.js`: the read-only prototype audit (§4c).

## 1. Flow arrows: the clone model

`figma.createConnector()` does not exist in design files, and **elbow routes are only computed by the editor**.
A clone keeps its source's stored route. What works:

- **Source:** the connector named **"Request Code"** in subsection "📩 Email (Code Verification)" (section 1).
  It is an editor-routed connector. Don't hard-code its id: find it by name and parent, then read its bend point with `deriveW()`.
- **Model:** a clone behaves like **one bend point W = (lane x, approach y)**.
  - The route goes trigger → (horizontal first for a `position` endpoint, vertical first for magnet BOTTOM) → W → horizontal to the target x → vertical into the target.
  - With a side magnet (LEFT/RIGHT) on the target, the final lane is fixed about 49px outside that edge. Two side entries on the same edge collide.
- **Translation:** stored waypoints are relative to the connector's **parent**. To move the route by Δ:
  1. Create a temp frame **inside the destination parent**.
  2. Place it at `tmp = W_new − W_src + parentAbs(src) − parentAbs(dest)`.
  3. Clone the source into it at the same `x/y` as the source and set both ends.
  4. `appendChild` the clone to the destination parent, then remove the temp frame.
  `cloneArrow()` does all of this.
- **Choosing W:**
  - **Lane:** a free vertical corridor, either in a gap between frames or beside the column.
  - **Approach y:** in the gap row just above the target.
  - **L-shape:** W = (target x, trigger y).
  - **Straight down:** W = (x, midpoint).
- **Endpoints:**
  - **Target** (`connectorStart`): magnet TOP, or `position {x, 0}` to offset the entry when two arrows share a target.
  - **Trigger** (`connectorEnd`): `position` at the edge you exit from, or magnet BOTTOM.
  - Magnets on **instance sublayers** are rejected. Attach to the instance itself with a `position`.
- **Nesting rule** for several arrows that share a corridor: an arrow whose horizontal is higher must enter
  farther right (or farther from the corridor). Otherwise its vertical crosses the others' horizontals.
- **Labels:** `c.text.characters`. Load the font first with `await figma.loadFontAsync(c.text.fontName)`.
  Label position cannot be set from the plugin; it sits at the path midpoint.
- Unsupported in plugins: `connectorControlPoints`, `resetConnectorControlPoints`, `connectorTextPosition`, resize/rescale.

## 2. Overlap audit (run after every arrow change)

`exportAsync({format:'SVG_STRING'})` returns the outlined stroke.
1. Anchor it at the **arrow tip**, using the first subpath and the target point.
2. Keep only segments that have a **twin 0.5–4px away with the same span (±30)**. Those are the two edges of the real stroke. Unpaired segments are phantom jumps between subpaths and give false alarms.
3. Test the real segments against every screen frame (a FRAME whose parent is a SECTION), excluding the arrow's own start and end screens.

`references/audit.js` returns `{n, issues}`. **0 issues** is the bar. `get_screenshot` renders connectors
inside sections wrongly, so trust the audit.

## 3. Tablet frames

1. Clone the `(m)` frame and rename `(m)` → `(t)`.
   - Use the **desktop** frame instead when the screen has no side menu, i.e. closed/Tokens pages whose desktop child is named `Page`.
   - **Pair mobile↔desktop by y, not by name.** Some frames have no number prefix.
2. `t.maxWidth = null` **before** `resize` (mobile frames have a hidden maxWidth of 414). Resize to 768 × max(1024, mobile height). Then set `minWidth 768`, `maxWidth 1023`.
3. Apply the tablet rules from `sd-design-rules`:
   - Container padding;
   - absolute modals centred, with width from the desktop twin, at most 736;
   - Overlay and Top Bar stretched to 768;
   - cells, tooltips.
   - **Centre only real modals.** Other absolute children (dropdown lists, menus, cursors) keep the desktop twin's offset from their anchor: the modal, or the element they point at. The Decline "Reason" list and a Revoked cursor were once wrongly centred or left outside the frame.
4. Placement: x = mobile.x + 503, same y. Desktop frames move +896. Widen the subsection and the section.

## 4. Re-layout without breaking arrows

- Moving **frames** inside a section breaks the arrows attached to them: their waypoints stay put.
  Moving a **whole section** keeps the routes of connectors parented inside it.
- So after a re-layout, **rebuild every connector whose endpoints shift differently from its parent**:
  1. Before moving, record each connector's W from its current route with `deriveW()`. This keeps the user's edits.
  2. Lane shift = the shift of the unit that contains the lane, or the nearest unit to its left that overlaps in y. For an L-shape, include the target y in that y-range.
  3. Move, then rebuild with the shifted W, then audit.
- Check for section overlaps after every move, using all four edges of each pair.
- **Moving top-level sections re-routes PAGE-level connectors** (cross-section arrows), even when both ends move by the same amount; shifting `c.x` too doesn't help. What works (2026-11-05, sections 5+ moved −4471, 11 arrows, SVG byte-identical): create a temp SECTION at x/y 0 (so relative = absolute), `appendChild` the moved sections AND the page-level connectors whose both ends move, `tmp.x += D`, then append each section back to the page and reset `s.x` to its absolute x, append the connectors back plainly (they keep the absolute position), `tmp.remove()`, and restore the z-order with `page.insertChild(origIndex, node)`. Verify with the exported SVG (identical) and bbox (x shifted by D). Arrows with only one end moving: rebuild with cloneArrow (lane shifted with the unit that holds it).
- **Connector ids change when someone rebuilds an arrow.** 2026-11-09: "Expiration" 1367:73000 no longer existed; the
  section-4 one was already rebuilt as `1621:93324` with its lane back at x≈22707 (gap 22643–22771). Find arrows by
  name + parent section, never trust an id from an older brief, and don't rebuild what is already right.
- **An arrow can be re-routed by the editor after a plugin edit to its endpoint frame** (2026-11-05: "Expiration" 1367:73000; after the Dispute button was removed from 4.0 desktop, its lane slid from the tablet–desktop gap to x 22626, inside the tablet column). The plugin audit right after the edit was clean, so re-run `auditArrows()` at the start of the next run and rebuild any such arrow with its lane back in the gap.

## 4b. Modal structure recipe (FINAL 2026-11-03; built by the user on `1545:94795`, since deleted; live reference: 4.12 desktop `959:25701`)

Target: `Modal & Background` (the scroll layer) > `Modal Wrapper` (24 top/bottom) > `Modal` (white card). In one script per frame:
1. Check that no connector endpoint is on the Overlay / old backdrop, the Modal or anything inside it, and no reactions.
2. Backdrop: reuse an existing "Modal & Background" or create one at the Overlay's index (then remove the Overlay):
   absolute, x/y 0, resized to the frame, STRETCH/STRETCH, VERTICAL, both axes FIXED, align CENTER/CENTER,
   padding 0/16/0/16, gap 0, fill #000 @0.75, BACKGROUND_BLUR 5, `clipsContent=true`, `overflowDirection='VERTICAL'`.
3. `Modal Wrapper` (exactly as the reference 1537:101776, user 2026-11-03): `figma.createAutoLayout('HORIZONTAL')`,
   no fills, padding 24/0/24/0, gap 8, counter axis CENTER, width **HUG**, height **HUG**, `clipsContent=false`;
   append it to the backdrop.
4. Card "Modal": append to the wrapper, `layoutPositioning='AUTO'`, width **FIXED = its current width** (512 desktop /
   tablet, 343 phone, or the modal's own width, e.g. 1048 Review/viewer), height **HUG**, `maxHeight=null`,
   `clipsContent=true`, `overflowDirection='NONE'`. Children Header / "Content" / Footer: HUG, no own scroll, original
   look. Exception: Review and agree and the Document viewer use `Modal & Background` (padding 24, no scroll) > `Modal`
   (height FILL, no maxHeight; backdrop padding 16 all round since 2026-11-09) with the inner scroller FILL — no wrapper (user's 6.6 desktop, 2026-11-03). Instance children: don't set `overflowDirection` (throws "cannot be overridden").
5. Verify: the card box at normal size is unchanged (x, y, w, h); a tall card shows y < 0 in the editor — expected.
Node ids of the card and its children survive the reparent.
**Screen frame: `numberOfFixedChildren = 0`.** Phone/tablet screens had 2–3 "Fixed" children; with the backdrop among
them the modal did NOT scroll in the prototype (6.2.2 (m), user-confirmed fix 2026-11-03). Always clear it when converting.
Review and agree "Accept after scroll": an invisible absolute "Scroll end trigger" (48 tall, no fill) at the bottom of
"Agreement (scroll)" with MOUSE_ENTER → NAVIGATE to the 'scrolled to end' frame (6.6→6.7, 7.12→7.13, 8.14→8.15, 9.5→9.6).
Rollout notes (0.2 Decline, 2026-11-03):
- Popups drawn at frame level (e.g. 0.2.2 "Dropdown Menu" above the backdrop) stay where they are; don't move them in.
- Layout reads of nested HUG children in a freshly resized clone can be stale; check the card box or a screenshot.
- Annotations: `node.annotations = [{ label: '…' }]` works (categories exist: Development, Interaction, Accessibility,
  Content). The 0.2.1 Modal nodes carry the short-screen note; keep it on the card when restructuring.
- (FINAL rollout, 0.2 all 27 frames, 2026-11-03) Setting `overflowDirection` on an **instance** child (Modal/Header,
  Modal/Footer) throws "cannot be overridden in an instance", even to 'NONE'. Only touch `type==='FRAME'` children whose
  value differs. A failed `use_figma` call is rolled back as a whole, so a batch either fully applies or not at all.
- With a FILL-height card capped by maxHeight, the old card box can include dead white space below the footer
  (0.2.2.2 (t), 0.2.6 (t): Text Area 64 instead of 88 → card 542 vs 566). HUG shrinks it; the box check flags it. Report it.
- The reference wrapper `1537:101776` is HORIZONTAL + HUG with a FIXED card. The first 0.2 rollout used a VERTICAL +
  FILL wrapper and a FILL card + maxWidth; all 27 0.2 frames were switched to the reference form the same day (card
  boxes unchanged). Convert order: card `layoutSizingHorizontal='FIXED'` + `resize(w, h)` + `layoutSizingVertical='HUG'`
  FIRST, then the wrapper `layoutMode='HORIZONTAL'` + HUG/HUG (a FILL child in a HUG wrapper conflicts).
- (Contact Us / MP info modals rollout, 2026-11-03) Many **desktop** frames have a flow arrow attached to the
  **Overlay** RECTANGLE (5.3, 4.12, 4.5, 4.7 — also on its "Dispute" button —, 5.1, 8.4). Removing the Overlay would
  detach the arrow, so those frames are skipped until the user re-targets the arrow (e.g. to the backdrop or frame).
  Always run the endpoint check before removing the Overlay; (m)/(t) frames had no endpoints.
- Some (t) cards were FIXED height (5.1, 5.2, 8.4 (t)). HUG can shrink them: 8.4 (t) 447 → 421.5 (dead space under
  the Body), re-centred y +12. Old absolute cards were already centred, so the boxes otherwise stayed identical.
- (Sections 6–9 small modals, 2026-11-03: Expiration, How it works, Get your money faster, Get your receipt, How this
  works; 79 frames) Same Overlay-arrow pattern on desktop 6.1.5, 6.1.6, 6.2.3 (also on its Text Field), 6.2.6, 8.17
  (also on a Radio), 8.18, 9.8 (also on a Radio), 9.9: skipped. Odd card heights (455, 479) in a 1024 frame centre
  at y 284.5 / 272.5 instead of the old rounded 285 / 273 (0.5 px, expected). FIXED (t) cards kept their height under HUG.
- (How to use / Sign / Review and agree / Document viewer, 2026-11-03; 50 frames) **Inner-scroller modals** (Review and
  agree "Agreement (scroll)", viewer "Viewer"): wrap only — card `layoutSizingVertical='FIXED'` at its height (maxHeight
  kept) inside the HUG wrapper; boxes stay identical and the inner scroller keeps working. How this works "Body" was a
  FILL + VERTICAL-scroll FRAME: set it HUG + overflow NONE; phone card 780 → 993 (y −90), tablet 780 → 881. The Overlay-
  arrow pattern held again: 18 desktop frames skipped (all 3.x, 6.x, 7–9 Review desktops except 6.11/6.13/6.14/6.12.2).
- (Overlay-arrow desktops, 32 frames, 2026-11-03, user-approved) **Re-attaching an Overlay endpoint to the backdrop
  works without re-routing**: create the backdrop at the Overlay's index (layoutMode + both sizing modes FIXED BEFORE
  `resize(frame)`, then x/y 0), check its box equals the Overlay's, set `c.connectorStart/End = { endpointNodeId: bd.id,
  magnet }` or `{ endpointNodeId: bd.id, position }` copied from the old endpoint, compare `absoluteBoundingBox` (±1)
  and throw if it moved (rolls the whole call back), THEN `ov.remove()`. 32 endpoints: all bboxes unchanged, exported
  SVG byte-identical for 31 (one differed with the same bbox and a clean audit). Endpoints on the card / inside it keep
  their ids through the reparent. Audit 82 connectors, 0 issues before and after.

**Review and agree, document-scroll version (2026-11-09, 24 frames 6.6/6.7, 7.12/7.13, 8.14/8.15, 9.5/9.6):** keep the
node `Agreement (scroll)` (id, name, FILL, VERTICAL scroll: the prototype audit and the "Scroll to the end" arrows
attach to it) but make it the transparent scroller (no fill/stroke/radius, padding 24, gap 0); move its texts into a new
HUG auto-layout `Agreement` (padding 16, gap 16, gray/50 fill, gray/200 stroke, the old radius); Body padding 0 + clip;
`Fade` and `Scroll down` are ABSOLUTE children of Body (siblings of the scroller, constraints STRETCH/MAX and
CENTER/MAX) so they don't scroll. Put the full document in both states: clone the missing paragraphs from the partner
frame (not-at-end gets the tail appended, at-end gets the head prepended; at-end keeps primaryAxisAlign MAX so it shows
the end). Watch for near-duplicate paragraphs: desktop 6.7/7.13/8.15/9.6 have a longer Eligibility text than 6.6
(dedupe by `characters` misses it; remove the clone). Move the `Scroll end trigger` to the content end
(`box.y + box.height + 24 − 48`). Gradient stops can't bind variables (fade is raw white). No round icon button exists
in SMART System; build it as a local frame with variables + `/shadow/md` + the heroicons-mini instance.

## 4c. Prototype audit (READ-ONLY; run after any modal / prototype work, before telling the user it's done)

`references/prototype-audit.js` → `prototypeAudit(page, { limit })`. Paste the function, then:
`const page = await figma.getNodeByIdAsync('867:9754'); await figma.setCurrentPageAsync(page); return await prototypeAudit(page, { limit: 25 });`
One call covers the whole page (624 screens, 82 connectors, 2026-11-04). If it ever times out, batch with
`{ section: /^6\./ }` (RegExp on the top-level section name). It only reads; it never changes the file.

What it returns (counts + the first `limit` items each):
- `fixedChildren`: modal screens with `numberOfFixedChildren > 0`, with the fixed layers (the LAST n children) and the
  modal kind. A backdrop among them broke the backdrop scroll on 6.2.2 (m).
- `legacyModal`: screens with an `Overlay`/`Modal` child but no `Modal & Background` (not converted, or not a modal, e.g. the side-menu "Menu open" frames).
- `modal`: per frame, every deviation as `Layer.prop exp X got Y`, plus `byCheck` (deviation → frame count; read this
  first). Kind = `exception` when `Modal & Background` contains `Agreement (scroll)` or `Viewer`, else `standard` (§4b).
  Also checks the backdrop box = frame, STRETCH/STRETCH, fill #000@75 %, background blur 5, no stray scrollers.
- `selfTest`: the two reference frames (4.12 desktop `959:25701` standard, 6.6 desktop `1170:9894` exception) must be
  `clean`. If not, the expectations are stale: re-read the references before trusting anything else.
- `reactions`: `broken` (destination missing, on another page, not a top-level frame, scroll-end trigger to another
  device), `empty` (a reaction with no action), `scrollEndTriggersOK` (the intended MOUSE_ENTER hotspots, count only).
- `connectors`: `detached` (free end, deleted node, other page, hidden layer) and `endpointNotInScreen`. Overlaps are
  still `auditArrows()` (§2); run it after `detached` is 0.

How to read it: 0 in `modal.framesWithIssues`, `reactions.broken`, `connectors.detached` and the expected
`fixedChildren` list is the bar. Report every finding to the user with frame name + node id + what's wrong; **fix
nothing from the audit on your own**: fixes go through the user first.
What it cannot see: real prototype behaviour (whether a scroll actually works when played), hotspot geometry of the
scroll-end triggers, whether an arrow/reaction points at the *right* screen, card widths, flow starting points.
Known state 2026-11-09: 177 standard + 35 exception, all clean with the full-height rule (exception = MB padding 16, Modal FILL, no maxHeight; Document viewer has no 3.9 desktop frame; phone "Tap to open full screen" badge pinned 36 above the Preview bottom, CENTER/MAX; tablet badges hidden, as code `md:hidden`). Earlier:  180 standard + 35 exception modals all clean; 24 exception (m)/(t) frames (3.3/3.7/3.8/3.9,
6.6/6.7, 7.12/7.13, 8.14/8.15, 9.5/9.6) have the backdrop fixed (fixed=2: Top Bar + Modal & Background), untested
whether that blocks the inner scroller; 1 empty ON_CLICK on 0.0 (m) Welcome "Ellipse 38" `1084:35152`. The original
reference frame `1545:94795` (and wrapper `1537:101776`) no longer exists; 4.12 `959:25701` has the identical structure.

## 5. Pitfalls already paid for

- `figma.currentPage = …` throws. Use `await figma.setCurrentPageAsync(page)` once per call.
- `node.depth` does not exist.
- Collect the node lists *after* removing nodes, or the loop hits deleted ids.
- `findAll` on the whole page is slow but fine. Cache screen bounding boxes once per call.
- **FILL children do not split equally like CSS `flex-1`/grid.** Figma shares the free space after each child's own content width, padding and stroke. For equal columns, give both children the same padding and stroke. An INSIDE stroke on one side makes it 2px wider; the fix is the same stroke, transparent, on the other side.
- Button instances may come out 44px tall. Set `layoutSizingVertical='FIXED'`, resize to 56, and set the label to Medium.
- **Mobile and tablet frames have a FIXED height.** Adding spacing inside (gap, padding) does not grow the frame; the footer overflows and is clipped. Grow the frame by the deficit (sum of hug heights + gaps − Content height). Leave viewport-clipped modal frames (812/1024 tall) as they are. Growing a frame can push its bottom into an arrow lane in the row gap: re-run the audit.
- Footer `paddingTop` inside a FILL footer with no slack has no visible effect until the frame grows (layout reads in the same call can also be stale; re-measure in a new call).
- **cloneArrow W offset with a `position` trigger:** the "Request Code" source has a BOTTOM-magnet trigger. With a `position` trigger the result once landed off by (−156, +144) from the requested W. Check the new route with `connectorSegments`; if it is off, rebuild once with W + (requested − actual). Keep the old connector until the new route checks out.
- The W offset also happens with a BOTTOM-magnet trigger (2026-10-26, 8.19 → 8.20 straight-down arrow: off by (−9178, +70)). The one-shot correction W + (requested − actual) fixed it. Always check `connectorSegments` after every cloneArrow.
- Modal buttons are often **renamed instances** ("OK", "Close"), not "General/Button". To scan labels, search TEXT nodes whose ancestor chain contains `Button/Primary`.
- **To move an arrow's trigger, reassign the endpoint on a copy of the existing connector, not on a clone of
  Request Code** (2026-11-09: it worked on all 3 "Scroll to the end" arrows 7.12/8.14/9.5 where cloneArrow had failed).
  Do `const c = old.clone(); old.parent.appendChild(c); c.connectorEnd = { endpointNodeId: btn.id, position }`. The
  copy keeps the editor's own route shape: the lane stays just outside the frame and the target entry is unchanged.
  Check `connectorSegments` + the screen-hit test. If it is clean, `old.remove()` and insert the copy at the old
  z-index; otherwise remove the copy, so the original is never touched. New ids: `1667:93343/93347/93351`.
- `connectorTextPosition` throws "not a supported API" even on read (`'connectorTextPosition' in c` is true), and a
  failed call is rolled back. Arrow labels can only be moved by hand in the editor.
- **cloneArrow from a small ABSOLUTE trigger inside a modal (the 48px "Scroll down" button) is unreliable** (2026-11-09).
  Exit `position {x:48, y:24}`, lane right of the desktop frame: 6.6 (`1636:93331`) landed 14px off in y after one
  correction; 7.12 / 8.14 / 9.5 never converged (3 linear corrections each: the lane collapsed onto the target x or
  overshot by 600–700px). The old arrows were kept. Next time: ask the user to drag the arrow start onto the button in
  the editor (the editor re-routes it), and don't spend more than one correction.
- Do not re-clone a clone through a temp frame with `tmp.x = W − srcW` when both share a parent: the route came out wildly wrong. Always clone from the Request Code source.
- **General/Button is a wrapper** (no Size property, no fill) around a nested `Button/Primary` / `Button/Secondary` instance (Size xs–xl). For another size: `wrapper.children[0].setProperties({Size:'md'})`, then set wrapper AND inner `layoutSizingHorizontal='HUG'` and wrapper `layoutSizingVertical='HUG'` (the Default Primary wrapper is FIXED 56 and keeps the md inner at 56). The Primary wrapper turns on a right arrow icon: set every `Right Icon#…`/`Left Icon#…` boolean to false. The visible radius and the glow live on the **inner** instance; the wrapper's radius (10) is invisible.
- **Removing a node that is a connector endpoint deletes the connector too** (2026-11-05: removing button 868:11113 silently removed arrow 1377:94234). Collect every connector id/endpoint you need BEFORE removing anything, and never touch a connector object after removing its endpoint (throws "node does not exist", the whole call rolls back). Before deleting buttons/frames, check that no arrow you must keep ends on them.
- Removing a button from a 2-button CTA in a fixed-height (m)/(t) frame: shrink the frame by 56 + gap (80 on Current Allocation), clamped to 812 / 1024; leave 812/1024 viewport (modal) frames as they are. Desktop needs nothing (CTA bottom-anchored).
- **Section 4 summary frames (2026-11-09):** the Dispute removal left `Content > Footer` (alMAX, grow) with
  `minHeight 302` (two-button size), so the single CTA sat 80 lower and the Powered-by row was clipped. Fix:
  `Footer.minHeight = 222` (one CTA + gap 24 + the 142 page footer, as 4.2 (m)/(t)) and frame h = max(812|1024,
  Leading Content + 404 (m) / + 500 (t)). Only touch frames whose Footer holds a CTA: 4.9.1 Payment Status has its own
  footer (min 142, no CTA). Skip the modal frames (4.5/4.6/4.12, 812/1024). The 4.2 (m) reference itself overflows 2px.
- **Batch arrow planner (2026-11-09, 20 arrows in 3 calls, all first or second candidate).** Collect every
  existing connector's segments once, then for each job try candidate W values in order:
  - Lane = source frame right + 48 / 80 / 112 …; approach = target top − 64 / 96 / 128 …; entry = target FRAME
    `position {x: w × 0.7 / 0.62 …, y: 0}`; trigger exit = right edge middle.
  - Each candidate gets cloneArrow plus one correction.
  - Accept the first candidate that lands within 16px of W, hits no screen except its own two, and runs along no
    existing segment (same axis, < 6px apart, > 10px shared). Then add its segments to the list, so later jobs avoid it.
  - Script template: the planner used in this run (JOBS + `plan()`); rebuild it from §1–2 helpers.
  - Two arrows from one button: exit at different y (`position {x:w, y:16}` / `{y:40}`) and give them different lanes
    and approach rows.
- **cloneArrow first-try offset is about (−156, +145…151)** for a `position` trigger (5 arrows, 2026-11-09). One
  correction W + (requested − actual) landed all 5 within 6px. Use one correction, then stop.
- Gap above a bottom CTA in (m)/(t)/desktop form frames is `16 + Spacer + 16`. For a 56 minimum give the Spacer `minHeight 24`; don't switch a non-growing Spacer to grow (it moves the CTA to the frame bottom).
- **Cross-page arrows (UK Flow page `1702:93400`, 2026-12-11, 30 arrows, 0 issues):** cloneArrow works from the US source
  `1361:67158` on another page: `src.clone()` then `appendChild` into a temp frame on the target page, with
  `srcW = [7312, 2408]` (the source is a straight drop, so `connectorSegments` returns [] for it and `deriveW` falls back to
  the endpoint values; take these numbers as is). First try lands at (−155, +151); one correction always converged.
  Planner kept in the run: lanes = column right + 48/80/112/144 (in-section) or a gap lane between top-level sections
  (cross-section, approach = target top − 64), reject on screen hit or same-axis overlap with any earlier segment.
- Several triggers in one row (5.0 Message / Expiration / Contact Us cells): give each exit a different `y` (6 / 19 / 32),
  or the exit horizontals overlap and every candidate is rejected.
- **General/Button only renders fill-based (heroicons-solid) icons**; an outline icon in its icon slot is invisible.
- **A FILL + grow Footer inside a HUG frame blocks the HUG**; set the Footer `layoutSizingVertical='HUG'`, then re-measure
  in a new call (layout reads in the same call are stale).
- `findOne` / `findAll` throw on LINE nodes: guard with `n.type === 'FRAME'` before calling them on children.
- A failed `insertChild` into an instance leaves the `createInstance()` result at the page root (12 stray "Flags" at 0,0
  found later). To change a flag inside an instance, `swapComponent` the inner placeholder-icon instance instead.
- `Modal/Header` is VERTICAL: put the X right with `counterAxisAlignItems = 'MAX'` on the instance.
- Component-property matching by suffix (`k.endsWith('Text')`) also hits the boolean `TH/Text` → "incompatible type".
  Normalise the key (`k.split('#')[0]` minus the arrow/space prefix) and compare exactly.
- Removing nodes from a `findAll` list where one contains another throws "node does not exist": skip `n.removed`.
- A multi-line text (bullets separated by `\n` in ONE text node) loses its other lines with a whole-text `setText`;
  rebuild the full string.
- Subsections placed under a sibling **before** that sibling grew end up overlapping it. After building, restack the
  child sections (y += h + 512), fit every section bottom-up, and run a sibling-overlap check at every level.
- Detached fields keep their inner instances' `CHANGE_TO / ON_HOVER` reactions to library variants on no page: the
  prototype audit counts them as fine (variant swap), not broken.
- **Cross-page `clone()` drops prototype reactions** (2026-12-11, US Review and agree 8.14 → UK page): the "Scroll end
  trigger" / "Scroll down" reactions were gone on the copy. Re-add them with `setReactionsAsync`, copying the source's
  reactions and replacing `destinationId` with the new at-end frame.
- **`upload_assets` with `nodeIds`: one failed POST (404) shifted the image→node mapping.** After uploading, read each
  target's `imageHash` and set the right hash explicitly (`{type:'IMAGE', scaleMode:'FILL', imageHash}`); hashes stay
  usable in the file once uploaded.
- A `use_figma` call can hit the 600 s MCP idle timeout and still apply (section created). Re-read the canvas before retrying.
- Text inside library button instances often has mixed `fontName`: load `getRangeAllFontNames(0, len)` before editing.
- Unstyled texts / raw fills in cloned frames: map `fontSize/style` → library text style and `r,g,b` → primitive
  variable (import gray/blue/red/base candidates once, index by rgb) and bind; 132 texts + 78 fills in one call, no misses.
- After re-binding text fills to a variable, a paint whose base colour was 0,0,0 can still render black (amber/red value
  texts in CoP 8.3.x). Bake it: `paint.color = variable.resolveForConsumer(node).value` (rgb only), then
  re-bind with `setBoundVariableForPaint`. Screenshot afterwards; 15 of 7509 paints needed it.
- Clip audit (2026-12-11, UK page): walk each screen frame and compare every visible node's absoluteBoundingBox with its
  nearest clipping ancestor. Skip: the page behind a modal, the dialog body's own scroller, "Waves Illustration" (decorative
  crop, same in MP), closed screens that scroll on the frame (ov VERTICAL, as MP 2.7). Typical real hit: footer/CTA cut by
  56–115 px when the frame was not grown after content changed. Script: scratchpad figma-uk/clipaudit.js pattern.
- **Variable-bound paints with opacity below 1 render at opacity 1 in INSTANCES** (UK chrome, 2026-12-11: white language
  pill, bright divider, white hamburger square, undimmed upcoming steps, white 5th header segment). The master renders
  right and the plugin API and `exportAsync` SVG even report 0.1 on the instance, but the editor and `get_screenshot`
  draw it opaque. `resetOverrides()` made it worse. Fix that worked: keep semi-transparent paints UNBOUND (plain
  white + opacity, as MP does) in the masters, then copy the master fills onto every instance node, walking instance and
  master **by child index** (override ids `I<inst>;<a>;<b>` do not map to master nodes for nested instances). Bind only
  opaque paints. Verify on real screens with `get_screenshot` (instances), never on the master alone.
- `get_screenshot` and the plugin's `exportAsync` can disagree on instances (see above). Trust `get_screenshot`: it is what
  the user sees in the editor.
- **A connector end cannot attach to an instance sublayer** ("Invalid endpointNodeId" for `I…;…` ids). Attach to the
  instance and set `position` to the sublayer's offset (link right edge, mid height) so the arrow starts on the trigger.
- Several arrows from one button: the exit y must differ by about 8 px or more (ey 46 and 53 rendered 5 px apart and
  failed the overlap check). The rendered exit y is not exactly button.y + ey.
- Connectors parented to the PAGE cannot be screenshotted on their own. For close-ups of section-level connectors,
  screenshot the parent section (about 0.5 scale) and crop with `sips -c H W --cropOffset Y X` (no PIL on this Mac).
- **cloneArrow offset when both ends share a nested section (2026-12-11, UK section 6 lanes):** a clone whose two endpoints
  sit inside the same section renders its waypoints relative to that common-ancestor section (plus ≈80 px in x), not the
  page: pass `W = W_wanted + ancestorAbs + (80, 0)` and parent the clone on the page. Common ancestor = page → plain W.
  A section parent for the clone (S6 / Sign) gave editor auto-routes or doubled offsets; avoid. Upward arrows (trigger below
  target): clone a page-level upward source (UK "Submit Code" 1745:142129, W 8891/102), not "Request Code".
- Moving frames/subsections that have (hidden) connectors: put the connectors whose BOTH ends move into a temp SECTION at
  page 0,0, shift it by Δ, append them back to their old parent/index — the route moves with them. One-end-moved
  connectors stay attached but keep a stale route: list them.

### UK FCA line and receipt edge (2026-12-11)
- The UK "Sandbox / Mobile Footer (UK)" instance holds the FCA text **absolute, 29px below the instance**. Where the local
  "Footer" frame is FILL with `primaryAxisAlignItems=MAX`, growing the screen frame just moves the footer down and the FCA stays
  clipped. Fix it on the local Footer frame, not the component: `paddingBottom += 43 - spare` (m 72, t 58), so the FCA ends 43 above the frame bottom.
  Where Footer is HUG, set frame height = FCA bottom + 43, and clear any stale `minHeight` on Footer/CTA first (a 294 / 184 min-height made the audit flag clipping).
- A boolean SUBTRACT takes the fill of the **top** layer (a new ellipse = #D9D9D9), not the base rectangle. Set `fills` after the operation, then `figma.flatten` it
  so the clip audit does not count the cutter ellipses that stick out.
- Page-colour "bites" (app `radial-gradient(circle_at_50%_100%,transparent_7px,…)`, tile 22.4×7, offset 3.8): a 7px rect minus 14px circles at x = 15 + 22.4k − 7, y 0.
- **Absolute children in instances: use CENTER, not STRETCH, and size them in the master.** The FCA line in Mobile Footer
  (UK) was STRETCH; the API and get_screenshot showed it centred, but Andrian's editor drew it as a narrow box left of
  centre. Width/x overrides on an absolute child are refused in instances ("relative-transform"; resize is ignored).
  Now: master text 343 wide, constraint CENTER (matches the app's 343 at 375; at 768 the app uses 384, so it wraps 1 word earlier).

### Hover tooltips and multi-line fields in modal frames (2026-12-11)
- App hover tooltip = SMART "Tooltip/Textfield" (Arrow position=Bottom, Left=true), Description = the app text, width 311 (m) / 343 (t/d).
  Add it as an ABSOLUTE child of the screen frame (not inside the modal, which clips), x = icon.x − 12, y = icon.y − height − 12; darken the hovered icon to gray-900.
- Long text in a Text Field [New] instance: set the text node textAutoResize HEIGHT + FILL, the wrappers to HUG, and padding 8/8 on the bordered "Input/Cell" (app textarea py-2).
- **UK m/t footer geometry (2026-12-11):** the app puts the English pill at doc height − 172. In Figma: frame height = app doc height at an 812/1024 viewport (usually 864/1076); Footer frame paddingBottom 56 → footer instance at h − 198, English pill at h − 174, FCA still visible. The CTA then lands within 2px of the app. Measure the app with measure.mjs at 812/1024. Don't use sweep screenshots taken at the Figma frame height: their content area is taller, so their CTA is lower. Ignore a doc height inflated by the absolute demo pill (5.0: doc 940 but English at 692 → use 864).
  - **Update (2026-12-11, section 3):** exact match = frame height = app doc height, Footer paddingBottom **58**, minHeight 280 → CTA at h − 280 and English text at CTA + 106, same as the app. The remaining few px below English come from the shared `Sandbox / Mobile Footer (UK)` component: app Terms row is 20 high (Figma 16) and the Powered-by row 20 (Figma 18), so Powered by/FCA sit 4–5px higher in Figma. That is a component fix (global), not a per-frame one. Ask before changing it.
- **Responsive prototype mode (Andrian views it, 2026-12-11):** Figma resizes each top-level frame to the browser window. A FILL CTA/Footer with paMAX and no minHeight collapses, and its buttons then overflow upward onto the content (8.6 bug). The structure to copy is the reference SD Versioning 3xOqsx6FVPNEAiSSpPCLJN 19484:94923.
  - Desktop: frame overflow HORIZONTAL; Trailing Side overflow VERTICAL with gap 56 (the gap sits here, and Container paddingBottom is 0); CTA FILL, paMAX, minHeight = its own content height.
  - m/t: Container overflow VERTICAL with clip; Footer FILL with minHeight = its content height.
  - Test by resizing a clone to 1728×800 / 375×667, then measure the gap between the content and the CTA.
- **Validation rows from a cloned screen (2026-12-11):** clone an existing error row and set each Text Field [New] with
  `setProperties({Error, Text, Write Text, BH, BH Text})`. For an empty field, use Text=Placeholder and Write = its placeholder, or ' ' when it has none; that keeps the (!) on the right.
  The UK phone field is a raw frame, not an instance. For its error state, copy the strokes of an error Input/Cell, the red-900 value fill (red-300 for a placeholder) and the Help text fill. Show Help text, then swap the trailing hidden Placeholder Icon to the (!) main component and copy its vector fills.
  Frames are FIXED and the Footer has a minHeight, so the content clips silently. Grow the frame by (Leading content + gap + Footer minHeight) − Content height. On d, grow by the Leading content's growth versus the source.
- **UK date picker:** use the component set `Date Picker (UK) – SEDatePicker` (`1828:156495`, in 🧩 Sandbox Components (UK)). Its variants are Dec 1978 (DOB default = 30 years before max) and Dec 2026 (incorporation: today 11 in blue-600, later days disabled).
  Place it as an ABSOLUTE child of the screen frame at the input x, input bottom + 8, and set the field to State=Focused. The app has no arrows and no calendar icon.
- **Disabled Country value (UK):** the app select has px 40 (`pl-10 pr-10`, truncate), so the visible text is 229 wide at 375. In Figma, the row frame around the flag and text has paddingRight 40 (set on all 90 on 2026-12-11). Keep it on clones.
- **Chips at page zoom:** nested sections start at 80/80 at every level, as in MP. Below ~40% zoom, Figma draws section chips at a fixed screen size, so they overlap anyway, in MP too. get_screenshot does not render chips, so it can't prove the overlap either way.
- **Check numbers before naming new frames (2026-12-11):** list every frame name in the section first. My first validation rows reused 5.4/5.5/5.8, which the VC modals and Summary already had, so I renumbered them to 5.6.x (Individual) and 5.7.x (Business). Measure button positions on the button frame, not its "Next" text (16 px apart).
- **Moving a Tooltip arrow (2026-12-11):** a detached Tooltip/Textfield keeps 3 arrow vectors (Bottom Left / Middle / Right), and only one is visible. Use `findOne(n => n.type === 'VECTOR' && n.visible)` and delete the hidden ones. The vector is rotated 180°, so its x is its right edge: `x = iconCentre − w/2 − tip.x − Bottom.x + w`. Check it on a zoomed render; the numbers alone passed while the wrong vector had moved.
- **CoP mobile tooltips:** the app tooltip is 311 wide at 375, opens at icon.x − 12 and runs off-screen (app bug). In Figma: x 32 (2rem margin each side, the app's max-width rule), arrow centred on the icon, and the hovered icon set to gray-900.
- **Bank Account Information m/t footer:** in the app the Next top sits 276 above the page end. Use Footer paddingBottom 54 and minHeight 276, not 72/294. The English pill is then +106 below Next (app +104) and the FCA line has 25 px spare.

### Closed / status screens on the UK page (2026-12-11)
- **Clone the UK 2.7 card, then edit the auto-layout** (Card > Header > Illustration / title / Info > Reason, Details > rows).
  Build a detail row by cloning the "Issued By" row; for a value with a badge, wrap the value text in a VERTICAL frame (gap 2)
  and add the SMART System `Badge` (Gray `e487f08a…`, Green `abd8ef06…`), then swap its icon to heroicons-mini
  information-circle `93fb58bb…` / check-circle `5095203d…` (the default badge icon is an ×).
  Icons: export the reference illustration with `exportAsync({format:'SVG_STRING'})` in the source file and rebuild it with
  `createNodeFromSvg` (24 box, `viewBox="12 12 24 24"`). It is the real glyph, not one picked from the library by name.
- **UK 2.7 containers clip (Contact, Client contact, Phone Number), but MP's don't.** A tooltip, hover chip or cursor taken from MP
  1.7.2–1.7.5 is cut off. Set `clipsContent=false` from the Value frame up to Contact, and keep Card clipping as MP does.
  Moving MP's phone "Value" row across pages works without switching pages: `getNodeByIdAsync(mpId).clone()`, then insert it into the UK frame.
- Cloning a UK CTA can bring a **disabled** General/Button (40 %, arrow). Set `State=Default` on the wrapper AND the inner
  Button/Primary, and set every `…Icon` boolean to false. The label text survives the variant change.
- Mobile copy tooltip: centre it above the icon (`x = copy.x + 9 − w/2`, `y = −35`), as the app does. MP (m) has it beside the icon.
- **The FCA text in "Sandbox / Mobile Footer (UK)" (1702:94609) is ABSOLUTE.** A clone keeps `layoutPositioning='ABSOLUTE'`, so in
  an auto-layout parent it adds no height and the parent hugs to the pill only. Set `layoutPositioning='AUTO'` (then FIXED width
  and `textAutoResize='HEIGHT'`), and re-measure the Card in a NEW call before growing the frames.
- **Comparing icons (2026-12-11):** never compare a 1x Figma screenshot with a 2x app screenshot; the glyph looks smaller and heavier. Compare like this:
  - Figma: export the icon at 4x with `node.exportAsync({format:'PNG',constraint:{type:'SCALE',value:4}})` and `figma.base64Encode`.
  - App: screenshot the `<img>`/`<svg>` box at deviceScaleFactor 4.
  - Compare the dark-pixel bbox and ink count of both.
  - Get the glyph position from `vector.absoluteRenderBounds` relative to the Modal.
- **Close X in SD modals:**
  - The app uses heroicons-mini/x-mark, 20px, filled gray-500. It sits at panel 26,26, or 26,22 in the "how to use" modals.
  - Learn More (0.1) is the exception: heroicons-outline/x-mark, 24px, stroke 1.5, gray-400, at (panel width − 40, 16).
  - The library Modal/Header (Type=Only X) cannot resize its nested X. Hide it and add an absolute "Close (x-mark)" instance to the Modal.

- **Card Created card (VCN/Final Screen/Card) is a remote instance whose gradient and radius live on the instance itself** (the inner "Card" frame has no fill). Put the drop shadow and radius overrides on the instance (UK app: `0 20 50 -12 rgba(0,0,0,.25)`, r12). The "Download Card Details" fill sits on the nested `Button/Primary` instance; override its fill (blue-600 variable) and radius there. Searching TEXT with a regex can miss it; walk from the card's parent "Card actions" frame. (2026-12-11)

## Mobile footer components (2026-12-12)
- UK: component set "Sandbox / Mobile Footer (UK)" 1885:162666, Breakpoint=Mobile 1702:93981 / Tablet 1885:162634 (FCA text 384 wide, like the app at 768). All (t) instances use Tablet. Footer = 144 (terms links text-xs/font-medium, Powered-by row 20 with logo at +1), FCA line at y 144.
- MP: "Sandbox / Mobile Footer" 878:25524, same fix, 144. MP Footer frames have bottom padding 0: when the instance grows, grow the frame + Footer min height by the same amount; on fixed 812/1024 frames use an instance bottom-padding override instead. Record Next y per frame before, diff after — some frames were already short.
- Library SD/Footer/Type=Mobile (3:4580) is an older 108-tall layout; not used for new frames.
- (t) frames cloned from (m) often keep the (m) height; the fill-height Footer then puts the spare space ABOVE Next. Check frame height = content height (never below 1024). Fixed on MP 8.x (t) 2026-12-12.
- Bordered cards: Figma draws the 1px stroke inside the padding, the app's border adds 2px. Set strokesIncludedInLayout = true on those cards.
- On the MP page `page.findAll` can fail with "Unknown error"; use findAllWithCriteria({types:['FRAME']}) and audit only connectors near the changed frames.

## UK minimal arrows, sections 0–4 (2026-12-12)
- **All 47 connectors on the UK page were hidden (`visible=false`)**, not deleted. Before drawing, list hidden ones: re-use
  (unhide) an existing one when it is the right trigger → target and `auditArrows` is clean; rebuild only the ones that fail.
  Leave the other hidden ones alone (they are the "too many" set).
- Rebuild loop that converged every time (5/5, one correction each, incl. both ends inside the same section): clone the US
  source `1361:67158` (srcW [7312, 2408]) onto the PAGE, `deriveW`, then `req += wanted − got`, max 3 tries, remove failed
  clones, and remove the old hidden connector only after the new one lands within 8 px.
- `get_screenshot` of a section shows connectors parented to that section (and some page-level ones crossing it) but NOT
  page-level arrows like Contact Us / Decline / Done / Bank. For the eye check, also dump frame boxes + `connectorSegments`
  and render an SVG schematic with playwright-core + system Chrome (scratchpad `arrows/render.mjs` pattern).

- "Country Dropdown" instances were FIXED 312 inside FILL cards (5px wider than fields) — always FILL.
- Desktop frames can have Content FIXED taller than the frame, hiding a pushed-down CTA; check layoutSizingVertical.
- exportAsync fails on hidden connectors: skip visible=false in audits. On the MP page, query per section/frame, not the whole page.
- App measuring: UK pages with the demo "Prototype" pill add max-lg:pb-32 to body — subtract it before comparing page heights.

## UK arrows — Andrian's style (read from his edits, 2026-12-12)
- Style = MP clone: ELBOWED, stroke 2, blue-400 (variable-bound), radius 24, arrowhead at the target only, label Inter Bold 48.
- **Fewer arrows:** he deleted the three small info-modal arrows from Choose Payment (Message / Expiration / Contact Us
  cells). Kept: happy path step to step, branch outcomes (revoked, expired, declined), Learn More, the side-menu
  Contact Us / Decline Payment. Draw an info/help modal only when he asks for it (he later asked for "How you can use your
  Virtual Card" and "Can't find sort code?").
- **Checkbox → state below:** he re-attached "Tick consent" to the checkbox's LEFT magnet: the line leaves left, drops
  56 px left of the checkbox (inside the frame's margin, clear of text), runs right just above the next frame and enters its
  top. Use `connectorEnd = {endpointNodeId: checkbox, magnet: 'LEFT'}`, W = (checkbox.x − 56, target.y − 178). The US source
  clone follows it on the first correction. Only where the column left of the checkbox is empty (on the right-aligned bank
  consents, exit right instead).
- **Cross-section horizontals run above the sections** (y ≈ −267 / −331, the free canvas above the top row) when the gap
  above the target frame is tight; he moved the "Instant Virtual Card" approach from y 199 (inside section 5) to −267.
  Same idea for row 6: horizontals in the free band between section 5's bottom (30127) and row-6 tops (32175).
- Entries: target frame top `position {x: 864, y: 0}` (desktop), second arrow into the same frame at x 1000–1100.
  Exits: `position` at the trigger's right edge, mid-height; several arrows from one button: exits ≥ 9 px apart.
- Lanes: 48 px right of the desktop column (in-section), or in the 1024 / 2048 gaps between subsections / sections.
  Parallel bundles 64 px apart, bands 96 px apart, ordered so they nest (top exit → innermost lane → highest band →
  farthest target); then they never cross.
- Known unavoidable crossing: anything leaving Bank Details 6.1 downward on the right must cross the CoP bundle that leaves
  6.3 Next; "Can't find sort code?" crosses it (7 crossings, 2026-12-12). A left route would run over the "Sort Code" label.
- `get_screenshot` of a section does not draw page-level connectors; check those with the SVG schematic (scratchpad
  `arrows/render.mjs`).


### Label boxes and one-arrow CoP (2026-12-12, UK fix)
- **Label box:** the connector's `exportAsync({format:'SVG_STRING'})` has `<rect … fill="#60A5FA" transform="translate(x[ y])">`. `translate` may hold only x (y = 0). Absolute box = rect + the tip-anchor offset (ox, oy) used by `connectorSegments`. The label sits at the path's **midpoint**, not on the longest segment. Check every box against frames, other labels and all lines, with an 8 px margin.
- **Vertical lane labels:** the lane must be at least half the label width plus 16 from the nearest frame edge, and from any other vertical line spanning that y. Narrow gaps (about 1344 px between UK columns) fit about 3 labelled lanes.
- **CoP:** one "Next (CoP result)" arrow from 6.3 Next to the first scenario column (6.3.6), on band y 31900. Help "Can't find sort code?" (6.1 → 6.4) must cross the 2 Next exit stubs (topologically unavoidable: 6.4 sits below 6.3, whose Next arrows go right and up). "Enter the details" now goes 6.0 → 6.1.
- **A connector label cannot be moved through the API.** `connectorTextPosition` and `connectorTextOffAxisOffset` exist on the node, but reading them throws "not a supported API". The label sits at the path midpoint. To move it, either change the route (lane or approach) or have Andrian drag the label along the line in the editor.

## Derived pages by cloning sections (2026-12-12, UK Virtual Card / UK FPS & VC simplified)
- `section.clone()` + `newPage.appendChild(c)` + same x/y: instances keep pointing at the UK page's local components
  (don't clone the 🧩 section). Connectors INSIDE the cloned section whose both ends are in it are remapped to the clone
  automatically; ends outside it still point at the old page.
- Map an old endpoint to its clone by the **name + type + occurrence-among-same-named-siblings** path from the top section,
  then check the bbox is identical. A plain child-index path fails (clone child order can differ).
- Collect every mapping BEFORE removing anything (hidden connectors, subsections), or the paths shift and the call rolls back.
- Page-level arrows: `o.clone()`, append to the new page, same x/y, set both ends to the mapped ids (keep position/magnet).
  Routes came out with identical bbox and (all but one) byte-identical SVG: no cloneArrow needed when nothing moves.
- Retargeting a copied arrow to a different frame on the same band (CoP result → single reference frame) keeps the
  route shape: only the last horizontal/vertical change. Check with connectorSegments + audit.
- Source sections have no NAVIGATE reactions (234 CHANGE_TO only), so nothing to re-wire after the cross-page move.
- **Set the label BEFORE measuring a cloned arrow (2026-12-12, simplified page, 5 of 17 arrows):** changing
  `c.text.characters` after deriveW re-routed some clones (lane jumped ~4800 px left, over frames); deriveW had
  reported the right W. Set the label right after attaching both ends, then deriveW + correction, then verify the
  final route (a V segment at the lane x and an H at the approach y, ±10) in the same call. Re-audit at the end.
- Label boxes: `<rect width height transform="translate(x[ y])">` in the connector SVG + the tip-anchor offset gives the
  absolute box; the audit can then check labels against frames and each other.

- Field-wide sweeps (e.g. every Phone Number prefix): find the `Label` TEXT by characters, walk up to `Text Field [New]`, then `findOne` the part by name; bind colours with `importVariableByKeyAsync` (keys of `gray/50`, `gray/300` etc. are readable from any bound node in the file). Pilot on the commented frame + screenshot, then sweep the rest in one call (2026-12-16). Return payloads over 64 KB abort the run, so dump trees as compact text lines.
- **Removing an element above a bottom-anchored CTA (2026-12-16):** UK/SD screens have the footer `FILL` with a `minHeight` equal to its old content height (m/t `Footer` 350/336, d `CTA (footer)` 168). Deleting a child does NOT shrink it: the gap moves above the CTA and shrinking the frame clips the FCA line. Lower `minHeight` by (child h + gap) AND shrink the fixed frame by the same amount; keep viewport frames (modals 812/916/1024) at their height (a HUG desktop modal frame must be pinned FIXED at 1024 first). Plugin reads right after a removal are stale (heights not reflowed): verify with `get_screenshot`, not with `node.height` in the same script.
- **Arrow rebuild after moving frames on the UK Versioning page failed twice (2026-12-16, 22957:47204):** cloneArrow from "Request Code" 22957:168797 (srcW [-11854,-12224]) gave routes with no lane (deriveW = target x), and cloning the old connector itself with its pre-move W diverged. Old connectors keep their stored route and stay attached, but enter from below. Record W before moving, and if both methods fail, leave the old arrow and ask Andrian to touch it in the editor.
- A use_figma script that throws is rolled back entirely (a batch of 8 fixes left no trace). Text nodes collected with findAllWithCriteria can vanish mid-script when an earlier step removes their instance (`get_fills: node does not exist`): re-query, or skip `!figma.getNodeById`, before touching them.
- The VCN/Sample Card (masked) is a remote library instance: children cannot be moved or added, so "remove amount + re-centre" or "EXP. blob / blob" needs a detach or a new library variant (ask first).
- **Hidden instance sublayers are invisible to the plugin by default** (`figma.skipInvisibleInstanceChildren === true` in use_figma): after you set `visible=false` on a layer inside an instance, it vanishes from `children`, `findAll` and `getNodeByIdAsync`. Set `figma.skipInvisibleInstanceChildren = false` at the top of the script before looking for (or un-hiding) it. Do not use `instance.resetOverrides()` to undo one layer: it also drops legit overrides (fills, size). Variable Inter fonts report `fontName` as mixed: load fonts with `getRangeAllFontNames`.
