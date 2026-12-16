---
name: sd-visual-review
description: Andrian's eye, written down. Visual checklist every SD verifier (sd-qa, ui-qa-figma, sd-figma before reporting) must apply to Figma frames and app screens — built from the defects he caught by eye that agents missed. Use for any "is it like the app / like MP?" check and before reporting Figma work as done.
---

# SD visual review (Andrian's eye)

Numbers alone miss things. Every check here is done by **looking at a full-frame screenshot**, next to its twin
(the app at the same width, or the MP frame), at a zoom where text is readable. A finding needs a screenshot path.

## How to look

1. **Whole frame, top to bottom.** No crops for the first pass. Then zoom on: header, first content block, the
   CTA area, the footer, and the bottom edge.
2. **Real screens, not masters.** A component master can look right while its instances render wrong.
3. **Every breakpoint the change touched** (m 375 / t 768 / d 1728), not only the one that was fixed.
4. **After any bulk fix** (many frames changed at once): look at 3 untouched-looking frames per breakpoint too,
   because bulk fixes break neighbours.
5. **Page zoom pass.** Look at each section at page zoom: labels readable, no chip over chip, no huge empty
   areas, rows aligned, same rhythm as the MP page.
6. **Move the mouse away before measuring colours; hover changes them.** After a scripted click (e.g. an empty
   submit), move the pointer off the control (`page.mouse.move(0,0)`) before reading colours. Decline Payment
   read as red-500 only because the button was still hovered; it is red-600 in every state.

## Checklist (each item was a real miss on 2026-12-11)

**Edges and backgrounds**
- Every frame's bottom: the page background reaches the edge. No dark canvas strip, and no grey strip under the
  side menu.
- Desktop side menu, content column and modal backdrop all run to the frame bottom.
- No content cut at the bottom: the footer and the **FCA line** are fully visible, with about 43 px spare.

**Chrome (on every frame)**
- Mobile header: "N of 5" matches the step. Exactly N blue segments; the rest are dim (none white). The
  hamburger icon is visible, not a blank square.
- Side menu: current step ●, done steps ✓, upcoming steps dimmed.
- Language pill: flag + "English" + chevron on a dark/transparent pill. It is never a white box.
- Contact / Decline divider: subtle (white/10), never a bright thick line.
- Footer: English / Terms • Privacy / Powered by / FCA are all **centred** at every width.

**Icons and images**
- Every icon is the real glyph the app shows: same shape, same style (solid vs outline), same colour.
- A plain rectangle or blob where an icon should be counts as a FAIL. Example: the "Check your phone" icon was a blue block.
- Prefer the twin's icon (MP or US frame) over picking one from the library by name.

- The flag in the language pill is UK on EVERY UK frame, including closed screens (Declined, Revoked).
- "Check your phone" uses the **outline** phone, like the app.

**Vertical rhythm (m/t)**
- Render the app at the frame's viewport height, not fullPage. The CTA stack and the footer must sit at the same y as
  in the app; the app pushes them toward the bottom. On (m)/(t) the app's FCA line hangs below the viewport. In Figma
  it sits inside the frame, with the frame grown by that amount.

**Form states**
- Disabled field icons/flags stay full colour (no 50% opacity, no white "overlay" wash on the flag).
- Error: red border, (!) icon on the **right**, normal placeholder in light red (or empty if the app has none),
  and the message **below** the field in red. The message is never inside the field.
- Long messages must not wrap inside an input.
- A disabled field keeps its content legible. The UK flag in Country stays full colour.
  - Exception (Andrian 2026-12-16): in the UK **phone prefix** the flag is at 50 % and the chevron is gray-300, with no grey box (see sd-design-rules).

**Layout vs app**
- Gaps match the app: e.g. 56 above the CTA, 36 above "Finish and Close".
- Cards are the same height as in the app.
- Nothing sits 20+ px lower or higher than in the app.
- Text wraps at the same words as in the app, or the difference is explained.

**Viewport**
- Compare (t) at 768×1024 full-page; (d) at frame height.

**Organisation (Figma page)**
- Andrian's layout logic is in the `figma-section-logic` memory:
  - one numbered section per step;
  - labelled subsections in the order screen → dialog → validations;
  - compact m/t/d rows, 256 apart;
  - scenarios side by side (Individual | Business). No separate lanes or sections for a variant.
- Labels: no chip covers another chip, and every label is readable at page zoom.
- No leftover notes, scenario widgets, demo pills or "Lorem" layers.
- Shared sections (Choose Payment Method, Sign) use the blue fill.

## Report

The report has one row per frame, with the columns frame (node id), breakpoint, PASS/FAIL, what is wrong, and
screenshot path. A FAIL without a screenshot does not count. Name anything not looked at under "Not verified".

## Grow this list

Each time Andrian spots something the agents missed, add it here the same day, in one line, under the right
heading. The goal is that the agents catch it next time without him.
- Disabled field WITH a value (e.g. Country): value text Inter Medium (500), gray-500, like the app. Placeholder stays Regular (Andrian 2026-12-11).
