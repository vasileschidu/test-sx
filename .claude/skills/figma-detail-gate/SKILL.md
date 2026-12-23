---
name: figma-detail-gate
description: Mandatory gate before telling Andrian that any Figma change is done or looks like the app — run the figma-audit script, crop and zoom every changed element, compare pixels with the app, and report only with evidence. Use after every Figma edit (mine or an agent's): frames, dialogs, strokes, shadows, text, arrows/connectors, notes, layout of sections.
---

# Figma detail gate

Built from 2026-12-22 (Vendor Profile TCDM-5321). That day Andrian found every one of these defects himself, after I had said "done":
- cards with a black 100% border, where the app has `ring-gray-900/5`;
- a 5% ring drawn INSIDE, so it vanished on white;
- a selected plan card whose corners were cut by a clipping parent;
- shadows twice as dark as in the app;
- a ribbon breaking the card corner;
- arrows that did not render;
- a note hidden under a section title;
- screens left one row too low;
- "·Next" after a split text lost its space.

Every time, I had reported before looking at it closely.

## Rule
Nothing is "done", "fixed" or "like the app" until all 5 steps below are done **for every element touched**. If a step is impossible (for example, how the editor routes an arrow), say so in the report. Never imply it was checked.

## Steps
1. **Audit by data.** Run `tools/ui-qa/figma-detail-audit.js` in `use_figma`: paste the file and set `const AUDIT_ROOTS = ["<section ids>"]` at the top. Fix or explain every S1, S2, T1, C1, C3 and F1 finding. S3 (shadow) is information only: it means go to step 3.
2. **Crop and zoom.** Take `get_screenshot` of each changed node and crop it with `sips`, at least 3–4× on the detail. That means:
   - all 4 corners of every card;
   - borders and hairlines;
   - the text join after any split;
   - each arrow's whole path and its label.

   Look at each crop with Read. A whole-frame 1× view does not count.
3. **Compare with the app.** Render the same state on :8899 (playwright via `tools/ui-qa/browser.mjs`) and compare:
   - pixels at the same spot: edge, shadow below the card, text colour;
   - computed CSS (`getComputedStyle`) for box-shadow, ring and border.

   Copying the CSS numbers is not enough, because Figma renders shadows about 2× darker.
4. **Check the code → Figma mapping:**
   - `ring-*` = stroke OUTSIDE;
   - `border` / `ring-inset` = stroke INSIDE;
   - a stroke on a child of a clipping frame must be INSIDE;
   - `/5` means opacity 0.05 on the stroke paint;
   - in a split text, the spacing is `itemSpacing`, never spaces at the ends of a text layer.
5. **Check arrows** in Andrian's model (clone his connector; start on the clicked control, end on the target frame). `absoluteRenderBounds` is null for every connector, so only the screenshot crop proves an arrow exists. An arrow is done only if you can see it in the crop, with its label clear of every frame.

## Report
- Use 3–6 lines in Romanian: what changed, the evidence (crop paths and the pixel or CSS numbers), and what could NOT be checked.
- When an agent did the work, run this gate myself before replying. An agent's "PASS" is not evidence.
- If Andrian finds a defect this gate missed, add a check for it here or in the audit script in the same turn.

Related memory: figma-agent-steer-frame-by-frame, figma-flow-layout-r3-model, quality-via-agents.
