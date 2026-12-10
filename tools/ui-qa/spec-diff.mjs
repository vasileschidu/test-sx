#!/usr/bin/env node
/**
 * spec-diff.mjs — measure a rendered state against numbers taken from Figma.
 *
 *   node tools/ui-qa/spec-diff.mjs <spec.json> [--out <dir>]
 *
 * spec.json:
 * {
 *   "url": "http://localhost:8936/src/pages/smart-enroll/application.html?tab=connectors",
 *   "viewport": [1728, 1150], "theme": "light",
 *   "clearSession": true,
 *   "setup": "async (page) => { await page.getByRole('button', { name: 'Select' }).first().click(); }",
 *   "root": "[role=dialog]",                 // optional: last visible match scopes text lookups
 *   "items": [
 *     { "name": "Header title", "text": "Connect your Accounting Software", "nth": 0,
 *       "expect": { "fontSize": 18, "fontWeight": 500, "lineHeight": 24, "color": "#111827" } },
 *     { "name": "Next", "selector": "[data-sec-next]",
 *       "expect": { "width": 200, "height": 50, "fontWeight": 500, "bg": "#2563eb", "disabled": false } },
 *     { "name": "Provider gap", "selector": "label:nth-of-type(1)", "gapTo": "label:nth-of-type(3)", "expect": { "gap": 32 } }
 *   ]
 * }
 * expect keys: width height x y fontSize fontWeight lineHeight letterSpacing color bg borderColor radius
 *              paddingTop paddingRight paddingBottom paddingLeft gap (vertical gap to `gapTo`) disabled text naturalWidth
 * Numbers: ±1px tolerance (`tol` per item to override). Colours compared as hex (alpha ignored unless given as #rrggbbaa).
 * Exit 1 when any item differs; prints a table and writes <out>/spec-diff.json + a screenshot.
 */
import fs from "node:fs";
import path from "node:path";
import { launch } from "./browser.mjs";

const args = process.argv.slice(2);
if (!args[0]) { console.error("usage: spec-diff.mjs <spec.json> [--out dir]"); process.exit(2); }
const spec = JSON.parse(fs.readFileSync(args[0], "utf8"));
const outDir = args.includes("--out") ? args[args.indexOf("--out") + 1] : path.dirname(args[0]);
fs.mkdirSync(outDir, { recursive: true });

const browser = await launch();
const [w, h] = spec.viewport || [1728, 1150];
const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: spec.theme === "dark" ? "dark" : "light" });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const url = spec.url + (spec.theme === "dark" && !/theme=/.test(spec.url) ? (spec.url.includes("?") ? "&" : "?") + "theme=dark" : "");
await page.goto(url);
if (spec.clearSession !== false) { await page.evaluate(() => sessionStorage.clear()); await page.reload(); }
await page.waitForTimeout(spec.wait || 2000);
if (spec.setup) { const fn = eval(spec.setup); await fn(page); await page.waitForTimeout(600); }
await page.mouse.move(1, 1);
await page.waitForTimeout(200);

const measured = await page.evaluate(({ items, root }) => {
  const visible = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const scope = root ? [...document.querySelectorAll(root)].filter(visible).pop() || document : document;
  const find = (it) => {
    if (it.selector) return [...scope.querySelectorAll(it.selector)].filter(visible)[it.nth || 0] || null;
    const all = [...scope.querySelectorAll("*")].filter((e) => visible(e) && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && e.textContent.trim().replace(/\s+/g, " ").startsWith(it.text));
    return all[it.nth || 0] || null;
  };
  const hex = (c) => { const m = c && c.match(/rgba?\(([^)]+)\)/); if (!m) return c; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return "#" + p.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("") + (p.length > 3 && p[3] < 1 ? Math.round(p[3] * 255).toString(16).padStart(2, "0") : ""); };
  return items.map((it) => {
    const e = find(it);
    if (!e) return { name: it.name, missing: true };
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    const got = {
      width: r.width, height: r.height, x: r.x, y: r.y,
      fontSize: parseFloat(cs.fontSize), fontWeight: Number(cs.fontWeight), lineHeight: parseFloat(cs.lineHeight) || null,
      letterSpacing: parseFloat(cs.letterSpacing) || 0, color: hex(cs.color), bg: hex(cs.backgroundColor), borderColor: hex(cs.borderTopColor),
      radius: parseFloat(cs.borderTopLeftRadius), paddingTop: parseFloat(cs.paddingTop), paddingRight: parseFloat(cs.paddingRight),
      paddingBottom: parseFloat(cs.paddingBottom), paddingLeft: parseFloat(cs.paddingLeft),
      disabled: !!(e.disabled || e.getAttribute("aria-disabled") === "true"), text: e.textContent.trim().replace(/\s+/g, " "),
      naturalWidth: e.tagName === "IMG" ? e.naturalWidth : undefined,
    };
    if (it.gapTo) { const t = [...scope.querySelectorAll(it.gapTo)].filter(visible)[0]; got.gap = t ? t.getBoundingClientRect().top - r.bottom : null; }
    return { name: it.name, got };
  });
}, { items: spec.items, root: spec.root });

const rows = []; let fails = 0;
spec.items.forEach((it, i) => {
  const m = measured[i];
  if (m.missing) { rows.push([it.name, "-", "NOT FOUND", "", "FAIL"]); fails++; return; }
  for (const [k, want] of Object.entries(it.expect || {})) {
    const got = m.got[k]; const tol = it.tol ?? 1; let ok;
    if (typeof want === "number") ok = typeof got === "number" && Math.abs(got - want) <= tol;
    else if (typeof want === "string" && want.startsWith("#")) ok = String(got).toLowerCase().startsWith(want.toLowerCase());
    else ok = got === want;
    if (!ok) fails++;
    rows.push([it.name, k, JSON.stringify(want), JSON.stringify(typeof got === "number" ? Math.round(got * 10) / 10 : got), ok ? "ok" : "FAIL"]);
  }
});
const shot = path.join(outDir, "spec-diff-" + (spec.theme || "light") + "-" + w + ".png");
await page.screenshot({ path: shot });
fs.writeFileSync(path.join(outDir, "spec-diff.json"), JSON.stringify({ rows, errors, fails }, null, 1));
const width = [24, 14, 14, 14, 4];
console.log(["item", "prop", "figma", "app", ""].map((s, i) => s.padEnd(width[i])).join(" | "));
for (const r of rows) console.log(r.map((s, i) => String(s).slice(0, 40).padEnd(width[i])).join(" | "));
console.log(`\n${fails ? "FAIL" : "PASS"} — ${fails} difference(s); JS errors: ${errors.length}; screenshot ${shot}`);
await browser.close();
process.exit(fails || errors.length ? 1 : 0);
