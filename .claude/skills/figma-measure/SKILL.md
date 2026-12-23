---
name: figma-measure
description: Measure a screen against Figma numbers instead of eyeballing — sizes, gaps, padding, font size/weight/line-height, colours, button states, images — with tools/ui-qa/spec-diff.mjs. Mandatory for every Figma verification (figma-compare step 4) and for any "is it like Figma?" check, before reporting to Andrian.
---

# Figma measure (no eyeballing)

Why: 2026-12-02 screenshots "looked the same" while ERP Step 1 differed in 10 measurable ways (16 vs 32px gaps,
semibold vs medium, 40 vs 44px logo, gray-700 vs gray-600, 44 vs 50px button, disabled style not from SMART System).

## Steps
1. **Spec from Figma** — `get_design_context` on the frame's parts (header, body blocks, footer, each repeated item once).
   For EVERY visible element write an item: text elements → fontSize, fontWeight, lineHeight, color (+ letterSpacing
   when tracking is set); boxes/buttons/tiles → width, height, bg, radius, padding*, borderColor; images/icons → width,
   height, naturalWidth > 0; spacing → `gapTo` the next block (vertical gap). Buttons → also the state shown (`disabled`).
   Take numbers from the generated classes (`text-[18px]`, `leading-[24px]`, `font-medium`=500, `p-[16px]`, `gap-[32px]`,
   `h-[50px]`, `#4b5563`…). Skip nothing because "it's probably the same".
2. **Write `spec.json`** (format in the header of `tools/ui-qa/spec-diff.mjs`): url, viewport = Figma frame width, setup
   (Playwright steps that open the state), root (dialog selector), items.
3. **Run** `node tools/ui-qa/spec-diff.mjs <spec.json> --out <scratchpad dir>` — light; then `"theme": "dark"` (only
   checks that nothing breaks: colours differ by design) and 375 (layout sanity).
4. **Buttons and controls come from the SMART System library** (Figma `PdvEp0MAIlof6O8MYaXCcy`), all states: default,
   hover, focus, disabled. Measure hover/disabled by adding a setup step (`page.hover`, or the state Figma shows).
5. Report the table. **PASS only when every row is ok.** A remaining difference = say it, with Figma vs app numbers,
   and why (decision / shared component). Never "matches" without this table.

## Tips
- Tolerance ±1px (`tol` per item). Colours as hex; Tailwind gray-600 = #4b5563, gray-700 = #374151, blue-800 = #1e40af.
- Text items match the element whose own text starts with `text`; use `nth` for duplicates, `selector` when ambiguous.
- Keep specs in the scratchpad per screen (`spec-<frameid>.json`) so a re-check after fixes is one command.

## Edges and corners (2026-12-22)
Whole-frame crops miss 1–2 px edge defects (ribbon fill poking out of a rounded card, card border cut next to a footer).
After the spec table, run `node tools/ui-qa/edge-check.mjs --figma <frame 1× png> --url <page> [--eval "<state js>"] --out <dir>`:
it crops every card corner and inner hairline from the Figma PNG and from the app at the same coordinates (±3 px alignment),
flags differing crops (light-gray borders included) and writes `sheet.png` (Figma | app | diff, zoomed). Fix or explain every flag.
