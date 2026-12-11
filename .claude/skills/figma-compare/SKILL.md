---
name: figma-compare
description: What to do when Andrian sends a Figma link or a screenshot with no (or almost no) text — compare that frame with the prototype and fix the differences directly, then verify and report. Use for any bare figma.com/design link, Figma node, or screenshot of a screen / modal / component in SMART Enroll, SX, Hub, Consumer Portal (SD has its own sd-* skills).
---

# Figma link / screenshot → compare and fix

A bare link or screenshot from Andrian means **"make ours match this"**. Don't answer with "what should I do with it?"
or an options list (2026-12-02: "Păi nu vezi și singur?"). Ask only when Figma contradicts itself — then say what you
picked and why, and keep going.

## 1. Read the frame (few Figma calls)
- Parse fileKey + node id (`28511-32735` → `28511:32735`). `create_session` once per task.
- `get_screenshot` (≤ 1000-1400 px) + `get_metadata`. If metadata is huge it's a section: list its screen frames
  (frames whose parent is a section) with a script, don't read it whole.
- Frame names like "Old", "v1", "Edge case" don't mean "ignore": if he sent it, that's the target.
- Screenshot without a link: find the screen in code by its text (`grep -rn "<title text>" src/`).

## 2. Find what we have
- Same viewport as the frame (usually 1728 or 1440), same state (use `?tab=`, `?status=`, demo params, or the module's
  JS API to open a modal). Screenshot ours next to Figma.
- Compare **content first** (titles, copy, labels, order, buttons per state, icons, assets, table columns), then layout.
  Styling of shared components (OBModal, buttons, X, backdrop, 8px radius) comes from the components skill, not Figma.

## 3. Fix
- Small (≤ 1 file, a few spots): fix it yourself. Bigger or a whole section (≥ ~10 frames): split read-only audits per
  area to `sonnet` agents, then one `proto-engineer` for the fixes per file (usage-budget skill).
- **Icons / logos drawn in Figma are assets, not "similar Heroicons":** `get_design_context` on the icon node, `curl` its
  SVG into `src/assets/<product>/`, and if the tile has a gradient/colour put it inside the SVG (no raw hex in classes).
  Reference with `width`/`height` and a `?v=` tag. Remove the old inline glyph only after grepping EVERY call site.
- Text in Figma differs from wiki/ticket → Figma wins; note it in the wiki flow page.
- Every state + dark mode; bump `?v=` on changed scripts; update wiki flow page + components skill.

## 4. Independent verification (mandatory)
- Numbers, not eyes: the verifier runs the `figma-measure` skill (`tools/ui-qa/spec-diff.mjs`) on every frame — every
  text, box, image, gap and button state of the frame — and returns its table. PASS = 0 FAIL.
- After the fix, launch a verifier agent that was NOT told what changed: it screenshots every Figma frame of the area
  and the app in the same state and returns MATCH/DIFFERS per frame (text, icons, logos, images, order, states, dark,
  375). FAIL → fix → verify again. Never report "matches" without it.
- Scope = the whole flow the frame belongs to (all steps/modals), not just the one frame.

## 5. Report short (Romanian)
- Report (3–6 lines): what changed (file:line), what you checked, what's TODO(confirm). Don't commit or push until he says "push";
  then commit per ticket and post the Jira comment on the ticket the change belongs to (check it with getJiraIssue).
