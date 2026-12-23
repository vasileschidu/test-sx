#!/usr/bin/env node
/**
 * ui-spec-dump.mjs — the code → Figma contract. proto-engineer writes it, figma-designer draws from it.
 *
 *   node tools/ui-qa/ui-spec-dump.mjs <spec.json> [--out <dir>]
 *
 * Measures every listed element of the running app in every listed state and writes, per state,
 *   <out>/<state>.json  (raw numbers)  and  <out>/<state>.md  (one table, values already translated to Figma).
 *
 * spec.json:
 * {
 *   "url": "http://localhost:8899/src/pages/dashboard/vendor-profile.html",
 *   "viewport": [1728, 1024], "theme": "light",
 *   "clearStorage": ["sx_vp_page_v1"],          // localStorage keys to remove before the first load
 *   "frameOrigin": "body",                       // optional: x/y are reported relative to this element (default viewport)
 *   "states": [
 *     { "name": "locked" },
 *     { "name": "hover-lock", "hover": "[data-vp-gd-access]" },
 *     { "name": "enable-dialog", "setup": "async (page) => { await page.locator('[data-vp-gd-access]:visible').first().click(); }" }
 *   ],
 *   "items": [
 *     { "name": "Lock circle", "selector": "[data-vp-gd-access] > span[aria-hidden]" },
 *     { "name": "Tooltip", "selector": "[role=tooltip]" },
 *     { "name": "Updated pill", "text": "Updated", "nth": 1 }
 *   ]
 * }
 * Each state starts from a fresh load (+ clearStorage), then runs `setup`, then hovers `hover` (if given).
 *
 * Figma translation (see .claude/skills/code-to-figma/SKILL.md):
 *   border            → stroke INSIDE, its width + colour/alpha
 *   ring-N (box-shadow 0 0 0 N) → stroke OUTSIDE (inset ring → INSIDE), colour/alpha
 *   other box-shadows → drop shadows; Figma alpha = CSS alpha ÷ 2 (Figma renders ~2× darker; pixel-matched 2026-12-22)
 *   filter blur(Npx)  → layer blur ≈ 2.5 × N
 *   colours           → #rrggbb + alpha % (oklab/oklch converted in the browser)
 */
import fs from "node:fs";
import path from "node:path";
import { launch } from "./browser.mjs";

const args = process.argv.slice(2);
if (!args[0]) { console.error("usage: ui-spec-dump.mjs <spec.json> [--out dir]"); process.exit(2); }
const spec = JSON.parse(fs.readFileSync(args[0], "utf8"));
const outDir = args.includes("--out") ? args[args.indexOf("--out") + 1] : path.dirname(args[0]);
fs.mkdirSync(outDir, { recursive: true });

const browser = await launch();
const [w, h] = spec.viewport || [1728, 1024];
const states = spec.states && spec.states.length ? spec.states : [{ name: "default" }];
let missingTotal = 0;

for (const st of states) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: spec.theme === "dark" ? "dark" : "light" });
  const page = await ctx.newPage();
  await page.goto(spec.url, { waitUntil: "networkidle" });
  if (spec.clearStorage) {
    await page.evaluate((keys) => { keys.forEach((k) => localStorage.removeItem(k)); sessionStorage.clear(); }, spec.clearStorage);
    await page.reload({ waitUntil: "networkidle" });
  }
  await page.waitForTimeout(spec.wait || 800);
  if (st.setup) { const fn = eval(st.setup); await fn(page); await page.waitForTimeout(700); }
  if (st.hover) { await page.locator(st.hover).filter({ visible: true }).first().hover(); await page.mouse.move((await page.locator(st.hover).filter({ visible: true }).first().boundingBox()).x + 5, (await page.locator(st.hover).filter({ visible: true }).first().boundingBox()).y + 5, { steps: 3 }); await page.waitForTimeout(st.wait || 1500); }
  else await page.mouse.move(1, 1);

  const rows = await page.evaluate(({ items, origin }) => {
    // Exact colour maths (a canvas round-trip loses the RGB of low-alpha colours such as gray-900/5).
    const lin2srgb = (v) => { const a = Math.abs(v); const s = a <= 0.0031308 ? 12.92 * a : 1.055 * Math.pow(a, 1 / 2.4) - 0.055; return Math.max(0, Math.min(1, Math.sign(v) * s)); };
    const oklab2rgb = (L, A, B) => {
      const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
      return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map((v) => Math.round(lin2srgb(v) * 255));
    };
    const rgba = (c) => {
      if (!c || c === "transparent") return null;
      const m = c.match(/^(rgba?|oklab|oklch)\(([^)]*)\)/i);
      if (!m) return c;
      const [main, alphaPart] = m[2].split("/");
      const p = main.trim().split(/[\s,]+/).map((v) => (v.endsWith("%") ? parseFloat(v) / 100 : parseFloat(v)));
      let a = alphaPart !== undefined ? parseFloat(alphaPart) * (alphaPart.includes("%") ? 0.01 : 1) : m[1] === "rgba" && p.length > 3 ? p[3] : 1;
      let rgb;
      if (/^rgb/i.test(m[1])) rgb = p.slice(0, 3).map(Math.round);
      else if (/oklab/i.test(m[1])) rgb = oklab2rgb(p[0], p[1], p[2]);
      else { const h = (p[2] * Math.PI) / 180; rgb = oklab2rgb(p[0], p[1] * Math.cos(h), p[1] * Math.sin(h)); }
      if (!a) return null;
      return "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("") + (a < 1 ? " " + Math.round(a * 1000) / 10 + "%" : "");
    };
    // split a computed box-shadow list on top-level commas
    const shadows = (s) => {
      if (!s || s === "none") return [];
      const parts = []; let depth = 0, cur = "";
      for (const ch of s) { if (ch === "(") depth++; if (ch === ")") depth--; if (ch === "," && !depth) { parts.push(cur.trim()); cur = ""; } else cur += ch; }
      if (cur.trim()) parts.push(cur.trim());
      return parts.map((p) => {
        const inset = /\binset\b/.test(p);
        const colorM = p.match(/(rgba?\([^)]*\)|oklab\([^)]*\)|oklch\([^)]*\)|#[0-9a-f]{3,8})/i);
        const nums = p.replace(colorM ? colorM[0] : "", "").replace("inset", "").trim().split(/\s+/).map(parseFloat);
        const [x = 0, y = 0, blur = 0, spread = 0] = nums;
        return { inset, x, y, blur, spread, color: rgba(colorM && colorM[0]) };
      }).filter((s) => s.color);
    };
    const halve = (c) => c.replace(/ (\d+)%$/, (_, p) => " " + (Math.round(p / 2 * 10) / 10) + "%").replace(/^(#[0-9a-f]{6})$/, "$1 50%");
    const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const find = (it) => {
      if (it.selector) return [...document.querySelectorAll(it.selector)].filter(vis)[it.nth || 0] || null;
      const all = [...document.querySelectorAll("*")].filter((e) => vis(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim() === it.text));
      return all[it.nth || 0] || null;
    };
    const o = origin ? (document.querySelector(origin) || document.body).getBoundingClientRect() : { x: 0, y: 0 };
    const round = (v) => Math.round(v * 10) / 10;
    return items.map((it) => {
      const e = find(it);
      if (!e) return { name: it.name, missing: true };
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      const bw = parseFloat(cs.borderTopWidth) || 0;
      const sh = shadows(cs.boxShadow);
      const rings = sh.filter((s) => !s.x && !s.y && !s.blur && s.spread > 0);
      const drops = sh.filter((s) => !rings.includes(s));
      const blurM = cs.filter.match(/blur\(([\d.]+)px\)/);
      const directText = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ").trim();
      return {
        name: it.name,
        box: [round(r.x - o.x), round(r.y - o.y), round(r.width), round(r.height)],
        text: directText || null,
        font: directText ? `${parseFloat(cs.fontSize)}/${parseFloat(cs.lineHeight) || "normal"} w${cs.fontWeight}${parseFloat(cs.letterSpacing) ? " ls" + cs.letterSpacing : ""}` : null,
        color: directText || e.tagName === "svg" ? rgba(cs.color) : null,
        fill: rgba(cs.backgroundColor),
        radius: cs.borderRadius === "0px" ? null : parseFloat(cs.borderTopLeftRadius) >= Math.min(r.width, r.height) / 2 ? "full" : cs.borderRadius,
        padding: [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map(parseFloat).join(" "),
        gap: cs.display.includes("flex") || cs.display.includes("grid") ? `${cs.rowGap} / ${cs.columnGap}` : null,
        opacity: cs.opacity !== "1" ? cs.opacity : null,
        strokes: [
          ...(bw ? [`${bw}px INSIDE ${rgba(cs.borderTopColor)}`] : []),
          ...rings.map((s) => `${s.spread}px ${s.inset ? "INSIDE" : "OUTSIDE"} ${s.color}`),
        ],
        figmaShadows: drops.map((s) => `${s.inset ? "inner " : ""}${s.x} ${s.y} blur ${s.blur} spread ${s.spread} ${halve(s.color)}`),
        cssShadows: drops.map((s) => `${s.x} ${s.y} ${s.blur} ${s.spread} ${s.color}`),
        layerBlur: blurM ? round(parseFloat(blurM[1]) * 2.5) : null,
      };
    });
  }, { items: spec.items, origin: spec.frameOrigin || null });

  const missing = rows.filter((r) => r.missing).length; missingTotal += missing;
  fs.writeFileSync(path.join(outDir, st.name + ".json"), JSON.stringify({ state: st, viewport: [w, h], theme: spec.theme || "light", rows }, null, 1));
  const cell = (v) => (v == null || (Array.isArray(v) && !v.length) ? "" : Array.isArray(v) ? v.join("; ") : String(v)).replace(/\|/g, "\\|");
  const md = [
    `# ${st.name} — ${spec.url} @ ${w}×${h} ${spec.theme || "light"}`,
    "",
    "| element | x y w h | text | font size/lh weight | text colour | fill | radius | padding t r b l | gap row/col | strokes (Figma) | shadows (Figma, alpha already ÷2) | layer blur | opacity |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...rows.map((r) => r.missing ? `| ${r.name} | NOT FOUND |||||||||||| ` :
      `| ${r.name} | ${r.box.join(" ")} | ${cell(r.text)} | ${cell(r.font)} | ${cell(r.color)} | ${cell(r.fill)} | ${cell(r.radius)} | ${r.padding} | ${cell(r.gap)} | ${cell(r.strokes)} | ${cell(r.figmaShadows)} | ${cell(r.layerBlur)} | ${cell(r.opacity)} |`),
  ].join("\n");
  fs.writeFileSync(path.join(outDir, st.name + ".md"), md + "\n");
  await page.screenshot({ path: path.join(outDir, st.name + ".png") });
  console.log(`${st.name}: ${rows.length - missing}/${rows.length} measured → ${path.join(outDir, st.name + ".md")}`);
  await ctx.close();
}
await browser.close();
process.exit(missingTotal ? 1 : 0);
