// UI QA — edge check: corners, borders and inner hairlines of every card, Figma frame vs app, zoomed.
// Catches what whole-frame comparisons miss (Andrian 2026-12-22: a ribbon fill poking out of a rounded card corner,
// a card border missing next to a footer). Crops each corner / hairline end from both images at the same page
// coordinates, finds the best alignment (±shift px), and flags crops whose pixels still differ.
//
//   node tools/ui-qa/edge-check.mjs --figma <frame.png> --url "<app url>" [--eval "<js>"] [--out <dir>]
//     --figma    PNG of the Figma frame at 1× (get_screenshot with maxDimension = frame height, then curl).
//     --url      app page (relative to SX_BASE or absolute). Viewport width = the Figma PNG width.
//     --eval     JS run in the page before the shot, e.g. to set the demo state (localStorage…); the page is
//                then reloaded once (add --no-reload to skip).
//     --app      use an existing app PNG instead of --url.
//     --height   viewport height (default = the Figma PNG height, so full-height shells lay out like the frame).
//     --root     CSS selector to limit the scan (default body).
//     --tol      colour tolerance per channel (default 10; gray-200 vs white = 26).
//     --min      flag threshold, share of differing pixels in a crop (default 0.02).
//     --shift    max alignment search in px (default 3). A best shift ≥ 2 is reported: the edge is off by that much.
//     --zoom     zoom factor of the crops in sheet.png / report.html (default 6).
// Output in --out (default tools/ui-qa/out/edge): app.png, report.html (all crops), sheet.png (flagged crops:
// Figma | app | diff per row, readable by agents with the Read tool), summary.json. Exit code 1 when anything is flagged.
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";
import { launch, settle, arg, flag, BASE } from "./browser.mjs";

const OUT = arg("out", "tools/ui-qa/out/edge");
const MIN = Number(arg("min", "0.02"));
const SHIFT = Number(arg("shift", "3"));
const ZOOM = Number(arg("zoom", "6"));
const C = 28; // crop size (px at 1×)
fs.mkdirSync(OUT, { recursive: true });

const figmaPath = arg("figma");
if (!figmaPath) {
  console.log("usage: --figma <frame.png> (--url <page> [--eval <js>] | --app <png>) [--out dir]");
  process.exit(2);
}
const fig = PNG.sync.read(fs.readFileSync(figmaPath));

// ---- 1. App screenshot + boxes from the DOM (same width as the Figma frame) ----
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: fig.width, height: Number(arg("height", String(fig.height))) }, deviceScaleFactor: 1, reducedMotion: "reduce" });
const page = await ctx.newPage();
const url = arg("url");
if (!url && !arg("app")) { console.log("need --url or --app"); process.exit(2); }
if (url) {
  await page.goto(/^https?:/.test(url) ? url : `${BASE}/${url.replace(/^\//, "")}`);
  await settle(page, 1500);
  if (arg("eval")) {
    await page.evaluate(arg("eval"));
    if (!flag("no-reload")) { await page.reload(); }
    await settle(page, 1500);
  }
  await page.addStyleTag({ content: "*{caret-color:transparent!important;animation:none!important;transition:none!important}" });
  await page.waitForTimeout(300);
}
const appPath = arg("app") || path.join(OUT, "app.png");
if (!arg("app")) await page.screenshot({ path: appPath, fullPage: true });
const app = PNG.sync.read(fs.readFileSync(appPath));

// Boxes: visible elements with a radius and something that draws an edge (border, bg, shadow); plus inner hairlines
// (a border-top/bottom inside a box spanning most of its width: ribbons, footers, dividers).
const targets = url
  ? await page.evaluate(({ root }) => {
      const out = [];
      const sx = window.scrollX, sy = window.scrollY;
      const scope = document.querySelector(root) || document.body;
      const visible = (el, r) => r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden" && el.closest("[hidden],[aria-hidden='true'] *") === null;
      const label = (el) => {
        const t = (el.getAttribute("aria-label") || el.querySelector("h1,h2,h3,h4,p,span")?.textContent || el.textContent || "").trim().replace(/\s+/g, " ");
        return (el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + " “" + t.slice(0, 40) + "”");
      };
      const boxes = [];
      for (const el of scope.querySelectorAll("*")) {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        if (!visible(el, r) || r.width < 120 || r.height < 36) continue;
        const rad = parseFloat(cs.borderTopLeftRadius) || 0;
        const bw = parseFloat(cs.borderTopWidth) || 0;
        const ring = cs.boxShadow && cs.boxShadow !== "none";
        const bg = cs.backgroundColor && !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor);
        if (rad >= 4 && (bw > 0 || ring || bg)) boxes.push({ el, r, rad });
      }
      // drop near-duplicates (same rect as an ancestor within 2 px)
      const keep = boxes.filter((b, i) => !boxes.some((o, j) => j < i && Math.abs(o.r.x - b.r.x) < 2 && Math.abs(o.r.y - b.r.y) < 2 && Math.abs(o.r.width - b.r.width) < 2 && Math.abs(o.r.height - b.r.height) < 2));
      for (const b of keep.slice(0, 80)) {
        const x = b.r.x + sx, y = b.r.y + sy, w = b.r.width, h = b.r.height, name = label(b.el);
        out.push({ kind: "corner", name, pos: "TL", x, y });
        out.push({ kind: "corner", name, pos: "TR", x: x + w, y });
        out.push({ kind: "corner", name, pos: "BL", x, y: y + h });
        out.push({ kind: "corner", name, pos: "BR", x: x + w, y: y + h });
        // inner hairlines spanning ≥ 80 % of the box width
        for (const c of b.el.querySelectorAll("*")) {
          const cr = c.getBoundingClientRect();
          if (!visible(c, cr) || cr.width < w * 0.8) continue;
          const cs = getComputedStyle(c);
          for (const side of ["Top", "Bottom"]) {
            const bw = parseFloat(cs["border" + side + "Width"]) || 0;
            if (bw <= 0 || cs["border" + side + "Style"] === "none") continue;
            const ly = (side === "Top" ? cr.top : cr.bottom) + sy;
            if (Math.abs(ly - y) < 3 || Math.abs(ly - (y + h)) < 3) continue; // the box's own edge
            out.push({ kind: "hairline", name, pos: side + "-L", x: cr.left + sx, y: ly });
            out.push({ kind: "hairline", name, pos: side + "-R", x: cr.right + sx, y: ly });
          }
        }
      }
      return out;
    }, { root: arg("root", "body") })
  : [];
await browser.close();
if (!targets.length) console.log("! no boxes found (use --url so the DOM can be read)");

// ---- 2. Crop + align + diff ----
function crop(img, x0, y0) {
  const out = new PNG({ width: C, height: C });
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    const sx = x0 + x, sy = y0 + y, o = (y * C + x) * 4;
    if (sx < 0 || sy < 0 || sx >= img.width || sy >= img.height) { out.data[o] = out.data[o + 1] = out.data[o + 2] = 255; out.data[o + 3] = 255; continue; }
    const i = (sy * img.width + sx) * 4;
    out.data[o] = img.data[i]; out.data[o + 1] = img.data[i + 1]; out.data[o + 2] = img.data[i + 2]; out.data[o + 3] = 255;
  }
  return out;
}
// Own diff (pixelmatch ignores light-gray borders: gray-200 on white is below its threshold). A pixel differs when
// its max channel delta > TOL and no pixel within 1 px in the other image is within TOL (anti-aliasing tolerance).
const TOL = Number(arg("tol", "10"));
function px(img, x, y) { const i = (y * C + x) * 4; return [img.data[i], img.data[i + 1], img.data[i + 2]]; }
const close = (p, q) => Math.max(Math.abs(p[0] - q[0]), Math.abs(p[1] - q[1]), Math.abs(p[2] - q[2])) <= TOL;
function diffCount(f, a, out) {
  let n = 0;
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    const pf = px(f, x, y), pa = px(a, x, y);
    let ok = close(pf, pa);
    if (!ok) {
      let m1 = false, m2 = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= C || yy >= C) continue;
        if (close(pf, px(a, xx, yy))) m1 = true;
        if (close(pa, px(f, xx, yy))) m2 = true;
      }
      ok = m1 && m2;
    }
    if (!ok) n++;
    if (out) { const o = (y * C + x) * 4; const g = 255 - Math.round((255 - pa[0]) * 0.25); out.data[o] = ok ? g : 239; out.data[o + 1] = ok ? g : 68; out.data[o + 2] = ok ? g : 68; out.data[o + 3] = 255; }
  }
  return n;
}
const results = [];
const seen = new Set();
for (const t of targets) {
  const cx = Math.round(t.x - C / 2), cy = Math.round(t.y - C / 2);
  const key = cx + "," + cy;
  if (seen.has(key)) continue;
  seen.add(key);
  const a = crop(app, cx, cy);
  let best = null;
  for (let dy = -SHIFT; dy <= SHIFT; dy++) for (let dx = -SHIFT; dx <= SHIFT; dx++) {
    const f = crop(fig, cx + dx, cy + dy);
    const n = diffCount(f, a, null);
    if (!best || n < best.n || (n === best.n && Math.abs(dx) + Math.abs(dy) < Math.abs(best.dx) + Math.abs(best.dy))) best = { n, dx, dy, f };
  }
  const diff = new PNG({ width: C, height: C });
  diffCount(best.f, a, diff);
  const share = best.n / (C * C);
  const off = Math.max(Math.abs(best.dx), Math.abs(best.dy));
  results.push({ ...t, x: Math.round(t.x), y: Math.round(t.y), share: +share.toFixed(3), shift: [best.dx, best.dy], flagged: share > MIN || off >= 2, f: best.f, a, diff });
}
results.sort((p, q) => q.share - p.share);
const flagged = results.filter((r) => r.flagged);

// ---- 3. Output: sheet.png (flagged, zoomed), report.html (all), summary.json ----
function blit(dst, src, ox, oy, z) {
  for (let y = 0; y < src.height * z; y++) for (let x = 0; x < src.width * z; x++) {
    const s = ((Math.floor(y / z) * src.width) + Math.floor(x / z)) * 4, d = ((oy + y) * dst.width + ox + x) * 4;
    dst.data[d] = src.data[s]; dst.data[d + 1] = src.data[s + 1]; dst.data[d + 2] = src.data[s + 2]; dst.data[d + 3] = 255;
  }
}
const rows = flagged.slice(0, 24), cell = C * ZOOM, gap = 8;
if (rows.length) {
  const sheet = new PNG({ width: 3 * cell + 4 * gap, height: rows.length * (cell + gap) + gap });
  sheet.data.fill(200);
  rows.forEach((r, i) => {
    const y = gap + i * (cell + gap);
    blit(sheet, r.f, gap, y, ZOOM); blit(sheet, r.a, 2 * gap + cell, y, ZOOM); blit(sheet, r.diff, 3 * gap + 2 * cell, y, ZOOM);
  });
  fs.writeFileSync(path.join(OUT, "sheet.png"), PNG.sync.write(sheet));
}
const imgs = path.join(OUT, "crops"); fs.mkdirSync(imgs, { recursive: true });
const html = results.map((r, i) => {
  for (const [k, im] of [["f", r.f], ["a", r.a], ["d", r.diff]]) fs.writeFileSync(path.join(imgs, `${i}-${k}.png`), PNG.sync.write(im));
  return `<tr class="${r.flagged ? "bad" : ""}"><td>${i}</td><td>${r.kind} ${r.pos}<br><small>${r.name.replace(/</g, "&lt;")}<br>x ${r.x} y ${r.y} · diff ${(r.share * 100).toFixed(1)} % · shift ${r.shift}</small></td>` +
    ["f", "a", "d"].map((k) => `<td><img src="crops/${i}-${k}.png" width="${cell}" height="${cell}"></td>`).join("") + "</tr>";
}).join("");
fs.writeFileSync(path.join(OUT, "report.html"), `<!doctype html><meta charset="utf-8"><style>body{font:13px system-ui}img{image-rendering:pixelated;border:1px solid #ccc}tr.bad td:first-child{background:#fecaca}td{padding:4px;vertical-align:top}</style><h1>Edge check: Figma | app | diff</h1><table>${html}</table>`);
fs.writeFileSync(path.join(OUT, "summary.json"), JSON.stringify({
  figma: figmaPath, figmaSize: [fig.width, fig.height], appSize: [app.width, app.height], crops: results.length,
  flagged: flagged.map(({ f, a, diff, ...r }) => r),
}, null, 2));

// ---- 4. Console ----
if (fig.height !== app.height) console.log(`! heights differ: Figma ${fig.height} vs app ${app.height} — crops below the first difference may be shifted`);
console.log(`edge-check: ${results.length} crops, ${flagged.length} flagged (diff > ${MIN * 100} % or shift ≥ 2 px)`);
flagged.slice(0, 24).forEach((r, i) => console.log(`  ${String(i).padStart(2)} ${r.kind.padEnd(8)} ${r.pos.padEnd(9)} x ${r.x} y ${r.y}  diff ${(r.share * 100).toFixed(1)} %  shift ${r.shift}  ${r.name}`));
if (flagged.length) console.log(`→ ${path.join(OUT, "sheet.png")} (rows = flagged crops in this order: Figma | app | diff), report.html for all`);
process.exit(flagged.length ? 1 : 0);
