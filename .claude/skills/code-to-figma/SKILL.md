---
name: code-to-figma
description: The contract between proto-engineer (code) and figma-designer (Figma) so Figma is drawn without mistakes — proto-engineer hands over a measured spec of every screen/state (tools/ui-qa/ui-spec-dump.mjs), figma-designer draws from those numbers with the Tailwind→Figma mapping and known traps below, then proves each value. Use whenever a code change has to be drawn in Figma, and before any Figma frame is called done.
---

# Code → Figma contract (Andrian 2026-12-23: "să se înțeleagă bine … să deseneze fără greșeli")

Code is the source of truth for values; Figma = layout + SMART System components. The designer never eyeballs a value
that the spec gives, and the engineer never hands over "it looks like the screenshot".

## 1. proto-engineer hands over (after any UI change that will be drawn)
1. Write `.claude/handoff/figma-spec/<topic>/spec.json` (format at the top of `tools/ui-qa/ui-spec-dump.mjs`):
   - every **state** the Figma flow needs: default, each hover/focus that Figma shows, each dialog, toast, after-action
     state (setup = the clicks that reach it; `hover` = the selector under the cursor; `clearStorage` for demo state);
   - every **element** the designer will touch: containers (card, column, tint, dialog panel, ribbon), every text,
     button, pill/badge, icon, tooltip (`#shell-tooltip`, `#shell-tooltip span`), lock/blur stand-ins.
2. Run `node tools/ui-qa/ui-spec-dump.mjs <spec.json> --out .claude/handoff/figma-spec/<topic>` → per state
   `<state>.md` (table already in Figma terms), `<state>.json`, `<state>.png`. Exit 1 = an element was not found: fix the selector.
3. Brief to the designer = the folder path + which Figma frame each state becomes + what changed vs the last drawing.
   Name classes that have no Figma twin (e.g. `blur-xs` stand-ins, arbitrary widths) in one line each.

## 2. figma-designer draws from it
- Open `<state>.md` + `<state>.png` for the state you draw. Every x/y/w/h, font, colour, fill, radius, padding, gap,
  stroke, shadow and blur comes from the table. Missing value → ask, or run the dump yourself with an extra item.
- Clone the closest real frame (never hand-build), then set the numbers. Positions are viewport px at the spec's
  viewport (1728 wide = the frame width), so frame-relative = same numbers.
- After drawing, read the Figma node values back with `use_figma` and write a **spec check table**
  (element · property · app · Figma · ok) in the report. Every row ok (±1 px) or named as an accepted difference.
  Then the `figma-detail-gate` crops. An agent's "matches" without this table is not accepted.

## 3. Mapping (Tailwind / CSS → Figma)
| code | Figma |
|---|---|
| `border` / `ring-inset` | stroke **INSIDE**, weight = px, colour + alpha |
| `ring-1 ring-x/5` (box-shadow 0 0 0 1px) | stroke **OUTSIDE** 1 px, alpha 5 % — never CENTER (clipped by parents) |
| any other `shadow-*` | drop shadows; Figma alpha = CSS alpha **÷ 2** (dump already halves; pixel-matched) |
| `blur-xs` (4 px) / `blur(N)` | layer blur ≈ **2.5 × N**, `clipsContent=false` on every parent so it isn't cut |
| `rounded-md` 6 · `rounded-lg` 8 · `rounded-full` | radius 6 · 8 · full (dialogs always 8) |
| `bg-gray-900/5` hover overlay | separate rect gray/900 at 5 %, under the content it tints |
| text `size/lh` + weight | text style of that role; split texts use auto-layout `itemSpacing`, never trailing spaces |
| `opacity-*` on text/icon | layer opacity, not a lighter colour |
| toast | gray-900, radius 10, shadow 0 10 25 @20 % (Figma 10 %) — not the library gray-950/r8 |
| "Updated" pill | blue-50 fill, blue-700 @10 % INSIDE stroke, rounded-full, 12/16 medium blue-700 |
| tooltip | SMART System `Tooltip/Textfield` (Arrow position as the app), gray-900, r8, p12, 14/20 gray-100 |
| modal / dialog | SMART System `Modal` (+ Header/Footer) adjusted to the app; close = 28 box, 20 icon; backdrop gray-900/75 |
| cursor in hover frames | the local "Cursor · pointer" vector (white hand, black outline) — copy it from 9764:20176 |

## 4. Traps that already cost a day (check every frame)
- **Variable-bound paints ignore a later `opacity` change** in render (solid black rings, solid blue pill borders):
  rebuild the paint → `setBoundVariableForPaint` → set opacity → assign; zoom a render to confirm.
- **Clones carry old styles**: sidebar ("Card Manager" vs "Cards Manager", missing "Your Account Information"
  instance), old toast, library-blue pills, old row spacing. Diff every clone against the spec, not against its source.
- **Copies of main components** inside clones → replace with instances.
- **Instance sublayer sizes can't be overridden** (e.g. a 24 icon in a System header): swap the component or accept and report.
- **Icon colour lives on the merged shape layer** of icon instances, not on the inner vectors.
- **get_screenshot renders at 1×** only: crops are upscaled; compare numbers (§2 table), not just pictures.
- **Moving frames breaks arrows**; growing a frame changes magnet points → tell the coordinator which frames changed height.
- **Never touch connectors** (Andrian draws them; the coordinator redraws its own) and no title texts above frames.
- Locked values are **skeleton bars** (Side by side) or blurred text (By field) exactly as the code renders — read the code.
