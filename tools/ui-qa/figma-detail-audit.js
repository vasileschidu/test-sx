// Figma DETAIL audit (2026-12-22) — run inside use_figma (paste the whole file as `code`, set AUDIT_ROOTS first). Complements figma-audit.js (library/token rules).
// Catches, by data, the defects Andrian found by eye on 2026-12-22 (Vendor Profile TCDM-5321):
//   S1  ring/border token pasted at 100 % (gray-900 stroke, opacity > 0.5) — app uses ring-gray-900/5
//   S2  CENTER/OUTSIDE stroke on a child of a clipping frame, touching its edge → corners cut
//   S3  (info) drop shadow alpha >= 0.05 on a small card → Figma draws ~2x darker than Chrome: pixel-compare with the app
//   C1  connector endpoint missing / hidden
//   (absoluteRenderBounds is null for EVERY connector, visible or not — arrows can only be checked on a screenshot crop)
//   C3  connector label box lying on a frame that is not one of its endpoints' frames
//   F1  frames overlapping siblings in the same section (stacked screens)
//   T1  auto-width text with leading/trailing spaces (Figma drops them → "·Next")
// Output: { findings: [{code, id, name, detail}], counts }. Zero findings ≠ done: still crop + zoom every changed element.
const ROOTS = typeof AUDIT_ROOTS !== "undefined" ? AUDIT_ROOTS : ["REPLACE_WITH_SECTION_ID"];

const findings = [];
const add = (code, n, detail) => findings.push({ code, id: n.id, name: (n.name || "").slice(0, 60), detail });
const visibleChain = (n) => { for (let p = n; p && p.type !== "PAGE"; p = p.parent) if (p.visible === false) return false; return true; };
const box = (n) => n.absoluteBoundingBox;
const inter = (a, b) => a && b && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const topFrame = (n) => { let f = null; for (let p = n; p && p.type !== "PAGE"; p = p.parent) if (p.type === "FRAME" && p.parent && p.parent.type === "SECTION") f = p; return f; };

for (const rid of ROOTS) {
  const root = await figma.getNodeByIdAsync(rid);
  if (!root) { findings.push({ code: "ROOT", id: rid, detail: "not found" }); continue; }
  const all = root.findAll(() => true);

  for (const n of all) {
    if (!visibleChain(n)) continue;
    // S1 / S2
    if ("strokes" in n && Array.isArray(n.strokes) && n.strokes.length && n.type !== "CONNECTOR" && n.type !== "TEXT" && n.type !== "VECTOR") {
      const dark = n.strokes.some((s) => s.visible !== false && s.type === "SOLID" && s.color.r < 0.12 && s.color.g < 0.14 && s.color.b < 0.2 && (s.opacity ?? 1) > 0.5);
      if (dark && (n.cornerRadius || 0) > 0) add("S1", n, "near-black stroke at " + Math.round((n.strokes[0].opacity ?? 1) * 100) + "% on a rounded box — app ring is /5?");
      const p = n.parent;
      if (n.strokeAlign !== "INSIDE" && p && p.clipsContent && box(n) && box(p)) {
        const a = box(n), b = box(p), w = n.strokeWeight || 1;
        const edge = a.x - b.x < w || a.y - b.y < w || b.x + b.width - (a.x + a.width) < w || b.y + b.height - (a.y + a.height) < w;
        if (edge) add("S2", n, n.strokeAlign + " " + w + "px stroke touching clipping parent '" + p.name + "' → cut corners; use INSIDE");
      }
    }
    // S3
    if ("effects" in n && Array.isArray(n.effects)) {
      const heavy = n.effects.filter((e) => e.visible !== false && e.type === "DROP_SHADOW" && (e.color.a ?? 0) >= 0.05 && e.radius >= 10);
      if (heavy.length && n.width < 600 && (n.cornerRadius || 0) > 0 && !/toast|modal|lock/i.test(n.name)) add("S3", n, "drop shadow a=" + heavy[0].color.a.toFixed(3) + " r=" + heavy[0].radius + " — pixel-compare with the app (Figma ~2x darker)");
    }
    // T1
    if (n.type === "TEXT" && !n.id.startsWith("I") && n.textAutoResize === "WIDTH_AND_HEIGHT" && /^\s|\s$/.test(n.characters) && n.characters.trim()) add("T1", n, "leading/trailing space in auto-width text: " + JSON.stringify(n.characters));
    // C1 / C2 / C3
    if (n.type === "CONNECTOR") {
      const ends = [];
      for (const [k, e] of [["start", n.connectorStart], ["end", n.connectorEnd]]) {
        if (!e || !e.endpointNodeId) { add("C1", n, k + " not attached"); continue; }
        const t = await figma.getNodeByIdAsync(e.endpointNodeId);
        if (!t) add("C1", n, k + " endpoint " + e.endpointNodeId + " missing");
        else { if (!visibleChain(t)) add("C1", n, k + " endpoint '" + t.name + "' is hidden"); ends.push(topFrame(t) || t); }
      }
      const lb = n.absoluteBoundingBox;
      if (lb && n.text && n.text.characters) {
        // label box ≈ connector midpoint; flag frames the whole connector box sits on that aren't its endpoints
        const sec = n.parent;
        const frames = sec.findAll((x) => x.type === "FRAME" && x.parent && x.parent.type === "SECTION");
        const mid = { x: lb.x + lb.width / 2 - 80, y: lb.y + lb.height / 2 - 20, width: 160, height: 40 };
        for (const f of frames) if (!ends.includes(f) && inter(mid, box(f))) add("C3", n, "label area over frame '" + f.name + "' (" + f.id + ")");
      }
    }
  }
  // F1
  const secs = [root, ...root.findAll((x) => x.type === "SECTION")];
  for (const s of secs) {
    const fr = s.children.filter((c) => c.type === "FRAME" && c.visible);
    for (let i = 0; i < fr.length; i++) for (let j = i + 1; j < fr.length; j++) if (inter(box(fr[i]), box(fr[j]))) add("F1", fr[i], "overlaps '" + fr[j].name + "' (" + fr[j].id + ") in section '" + s.name + "'");
  }
}
const counts = findings.reduce((m, f) => ((m[f.code] = (m[f.code] || 0) + 1), m), {});
return { counts, findings: findings.slice(0, 120), total: findings.length };
