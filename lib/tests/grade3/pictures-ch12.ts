// Pictures and exact geometry for Grade 3 Chapter 12 (Angles, Lines and
// Two-Dimensional Figures). Figures on a grid have lattice vertices, so
// right angles, parallel sides and equal sides are decided exactly with
// integer arithmetic (and the picture is drawn from the same points).
import { ri, pick, type Rng } from "../../rng";
import { svgDoc, text, f1, INK, RED, BLUE, ORANGE, PALE, GRID } from "./svg";

export type Pt = [number, number];
const sub = (a: Pt, b: Pt): Pt => [a[0] - b[0], a[1] - b[1]];
export const dot = (a: Pt, b: Pt) => a[0] * b[0] + a[1] * b[1];
export const cross = (a: Pt, b: Pt) => a[0] * b[1] - a[1] * b[0];
export const len2 = (a: Pt) => dot(a, a);
export const sides = (p: Pt[]): Pt[] => p.map((q, i) => sub(p[(i + 1) % p.length], q));

// ---------------------------------------------------------------- exact facts
/** Convex, no three consecutive vertices in a line. */
export function convex(p: Pt[]) {
  const s = sides(p), c = s.map((v, i) => cross(v, s[(i + 1) % s.length]));
  return c.every((x) => x > 0) || c.every((x) => x < 0);
}
/** Each vertex's angle in a convex polygon: "right", "less" (than a right angle) or "greater". */
export function angleKinds(p: Pt[]) {
  return p.map((q, i) => {
    const d = dot(sub(p[(i + p.length - 1) % p.length], q), sub(p[(i + 1) % p.length], q));
    return d === 0 ? "right" : d > 0 ? "less" : "greater";
  });
}
/** Pairs of sides [i, j] (i < j) that are parallel / perpendicular. */
export function sidePairs(p: Pt[], kind: "parallel" | "perpendicular"): [number, number][] {
  const s = sides(p), out: [number, number][] = [];
  for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++)
    if (kind === "parallel" ? cross(s[i], s[j]) === 0 : dot(s[i], s[j]) === 0) out.push([i, j]);
  return out;
}
export type Quad = "square" | "rectangle" | "rhombus" | "parallelogram" | "trapezoid" | "none";
/** The most special name of a quadrilateral (a trapezoid has exactly one pair of parallel sides). */
export function classify(p: Pt[]): Quad {
  const s = sides(p), par = [cross(s[0], s[2]) === 0, cross(s[1], s[3]) === 0].filter(Boolean).length;
  const right = angleKinds(p).every((k) => k === "right"), eq = s.every((v) => len2(v) === len2(s[0]));
  if (right) return eq ? "square" : "rectangle";
  if (eq) return "rhombus";
  return par === 2 ? "parallelogram" : par === 1 ? "trapezoid" : "none";
}

// ---------------------------------------------------------------- lattice figures
const D4: ((p: Pt) => Pt)[] = [(p) => p, (p) => [-p[0], p[1]], (p) => [p[0], -p[1]], (p) => [-p[0], -p[1]], (p) => [p[1], p[0]], (p) => [-p[1], p[0]], (p) => [p[1], -p[0]], (p) => [-p[1], -p[0]]];
/** A random rotation/reflection, moved so the smallest coordinates are 0, starting at a random vertex. */
export function place(r: Rng, p: Pt[]): Pt[] {
  const t = pick(r, D4), q = p.map(t), mx = Math.min(...q.map((v) => v[0])), my = Math.min(...q.map((v) => v[1]));
  const s = q.map(([x, y]) => [x - mx, y - my] as Pt), k = ri(r, 0, s.length - 1);
  return [...s.slice(k), ...s.slice(0, k)];
}
export function quad(r: Rng, t: Quad): Pt[] {
  for (;;) {
    let p: Pt[];
    if (t === "square") {
      if (r() < 0.3) { const a = ri(r, 1, 3), b = ri(r, 1, 3); p = [[0, 0], [a, b], [a - b, a + b], [-b, a]]; }
      else { const s = ri(r, 2, 5); p = [[0, 0], [s, 0], [s, s], [0, s]]; }
    } else if (t === "rectangle") {
      if (r() < 0.25) { const a = ri(r, 1, 2), b = 1, m = ri(r, 2, 3); p = [[0, 0], [a, b], [a - m * b, b + m * a], [-m * b, m * a]]; }
      else { const w = ri(r, 2, 7), h = ri(r, 2, 5); p = [[0, 0], [w, 0], [w, h], [0, h]]; }
    } else if (t === "rhombus") {
      // (only rhombuses whose equal sides can be seen by symmetry on the grid)
      if (r() < 0.6) { const a = ri(r, 1, 4), b = ri(r, 1, 3); p = [[0, b], [a, 0], [2 * a, b], [a, 2 * b]]; }
      else { const a = ri(r, 1, 4), b = ri(r, 1, 4); p = [[0, 0], [a, b], [a + b, a + b], [b, a]]; }
    } else if (t === "parallelogram") {
      const w = ri(r, 3, 6), h = ri(r, 2, 4), s = pick(r, [-3, -2, -1, 1, 2, 3]); p = [[0, 0], [w, 0], [w + s, h], [s, h]];
    } else if (t === "trapezoid") {
      const w = ri(r, 4, 7), h = ri(r, 2, 4), x1 = ri(r, -1, w - 2), x2 = ri(r, x1 + 1, w + 1); p = [[0, 0], [w, 0], [x2, h], [x1, h]];
    } else {
      const k = ri(r, 0, 1);
      p = k ? (() => { const a = ri(r, 1, 3), b = ri(r, 1, 3), c = ri(r, 2, 4); return [[0, 0], [a, b], [0, b + c], [-a, b]] as Pt[]; })()
        : [[0, 0], [ri(r, 3, 6), ri(r, -1, 1)], [ri(r, 3, 7), ri(r, 3, 5)], [ri(r, -1, 1), ri(r, 2, 4)]];
    }
    if (!convex(p) || classify(p) !== t || sides(p).some((v) => len2(v) < 2)) continue;
    return place(r, p);
  }
}
const FIG = ["rectangle", "square", "rightTriangle", "triangle", "rightTrapezoid", "trapezoid", "parallelogram", "rhombus", "cutPentagon", "house", "hexagon", "otherQuad"] as const;
export type Fig = typeof FIG[number];
export const FIGS: readonly Fig[] = FIG;
/** A convex lattice figure of the given kind (3–6 sides). */
export function figure(r: Rng, t: Fig): Pt[] {
  for (;;) {
    const w = ri(r, 3, 7), h = ri(r, 2, 5);
    let p: Pt[];
    switch (t) {
      case "rectangle": case "square": case "rhombus": case "parallelogram": case "trapezoid": return quad(r, t);
      case "rightTriangle": p = [[0, 0], [w, 0], [0, h]]; break;
      case "triangle": p = [[0, 0], [w, 0], [ri(r, -1, w + 1), h]]; break;
      case "rightTrapezoid": p = [[0, 0], [w, 0], [ri(r, 1, w + 2), h], [0, h]]; break;
      case "cutPentagon": { const c1 = ri(r, 1, w - 1), c2 = ri(r, 1, h - 1); p = [[0, 0], [w, 0], [w, h - c2], [w - c1, h], [0, h]]; break; }
      case "house": { const W = 2 * ri(r, 1, 3); p = [[0, 0], [W, 0], [W, h], [W / 2, h + ri(r, 1, 3)], [0, h]]; break; }
      case "hexagon": { const c = ri(r, 1, Math.min(2, Math.floor((h - 1) / 2) || 1)); p = r() < 0.5 ? [[c, 0], [w - c, 0], [w, c], [w, h - c], [w - c, h], [c, h]] : [[0, 0], [w - c, 0], [w, c], [w, h], [c, h], [0, h - c]]; break; }
      case "otherQuad": return quad(r, "none");
    }
    if (convex(p) && sides(p).every((v) => len2(v) >= 2)) return place(r, p);
  }
}
const CELL = 26, M = 28;
/** A figure on a square grid, optionally with vertex letters. */
export function gridPic(p: Pt[], labels?: string[], fill = PALE): string {
  const W = Math.max(...p.map((v) => v[0])), H = Math.max(...p.map((v) => v[1]));
  const X = (x: number) => M + x * CELL, Y = (y: number) => M + (H - y) * CELL;
  let s = "";
  for (let x = -1; x <= W + 1; x++) s += `<line x1="${X(x)}" y1="${Y(H + 1)}" x2="${X(x)}" y2="${Y(-1)}" stroke="${GRID}" stroke-width="0.7" opacity="0.6"/>`;
  for (let y = -1; y <= H + 1; y++) s += `<line x1="${X(-1)}" y1="${Y(y)}" x2="${X(W + 1)}" y2="${Y(y)}" stroke="${GRID}" stroke-width="0.7" opacity="0.6"/>`;
  s += `<polygon points="${p.map(([x, y]) => `${X(x)},${Y(y)}`).join(" ")}" fill="${fill}" fill-opacity="0.85" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
  if (labels) {
    const cx = p.reduce((a, v) => a + v[0], 0) / p.length, cy = p.reduce((a, v) => a + v[1], 0) / p.length;
    p.forEach(([x, y], i) => {
      const dx = x - cx, dy = y - cy, n = Math.hypot(dx, dy) || 1;
      s += `<circle cx="${X(x)}" cy="${Y(y)}" r="3.5" fill="${INK}"/>` + text(X(x) + (15 * dx) / n, Y(y) - (15 * dy) / n + 5, labels[i], { size: 15, weight: "bold" });
    });
  }
  return svgDoc(X(W) + M, Y(0) + M, s);
}

// ---------------------------------------------------------------- free drawings
const arrow = (x: number, y: number, ang: number) => {
  const a1 = ang + 2.6, a2 = ang - 2.6, L = 11;
  return `<polygon points="${f1(x)},${f1(y)} ${f1(x + L * Math.cos(a1))},${f1(y + L * Math.sin(a1))} ${f1(x + L * Math.cos(a2))},${f1(y + L * Math.sin(a2))}" fill="${INK}"/>`;
};
/** Segments in abstract coordinates scaled to fit a w×h box (same scale on both axes). */
type Seg = { a: Pt; b: Pt; arrows?: boolean; thin?: boolean };
function fitSegs(segs: Seg[], w: number, h: number, extra = ""): string {
  const xs = segs.flatMap((s) => [s.a[0], s.b[0]]), ys = segs.flatMap((s) => [s.a[1], s.b[1]]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), m = 22;
  const k = Math.min((w - 2 * m) / Math.max(x1 - x0, 1e-9), (h - 2 * m) / Math.max(y1 - y0, 1e-9));
  const ox = (w - k * (x1 - x0)) / 2, oy = (h - k * (y1 - y0)) / 2;
  const P = (p: Pt): Pt => [ox + k * (p[0] - x0), h - oy - k * (p[1] - y0)];
  let s = "";
  for (const g of segs) {
    const [ax, ay] = P(g.a), [bx, by] = P(g.b);
    s += `<line x1="${f1(ax)}" y1="${f1(ay)}" x2="${f1(bx)}" y2="${f1(by)}" stroke="${g.thin ? RED : INK}" stroke-width="${g.thin ? 2 : 3}" stroke-linecap="round"/>`;
    if (g.arrows) { const ang = Math.atan2(by - ay, bx - ax); s += arrow(bx + 6 * Math.cos(ang), by + 6 * Math.sin(ang), ang) + arrow(ax - 6 * Math.cos(ang), ay - 6 * Math.sin(ang), ang + Math.PI); }
  }
  return svgDoc(w, h, s + extra);
}
const rad = (d: number) => (d * Math.PI) / 180;
const dir = (deg: number): Pt => [Math.cos(rad(deg)), Math.sin(rad(deg))];
const at = (p: Pt, v: Pt, t: number): Pt => [p[0] + v[0] * t, p[1] + v[1] * t];

/** Two lines: "perpendicular" (exactly 90°), "parallel" or "neither". */
export function linePairPic(r: Rng, kind: "perpendicular" | "parallel" | "neither"): string {
  const th = ri(r, 0, 11) * 15, u = dir(th), L1 = ri(r, 7, 10);
  const a: Pt = [0, 0], b = at(a, u, L1);
  let c: Pt, d: Pt;
  if (kind === "parallel") {
    const nrm: Pt = [-u[1], u[0]], off = ri(r, 2, 4) * pick(r, [-1, 1]), sh = ri(r, -2, 2), L2 = ri(r, 6, 10);
    c = at(at(a, nrm, off), u, sh); d = at(c, u, L2);
  } else {
    const ang = kind === "perpendicular" ? 90 : pick(r, [ri(r, 25, 60), ri(r, 120, 155)]), v = dir(th + ang);
    const meet = at(a, u, L1 * pick(r, [0, 0.25, 0.4, 0.5, 0.6, 0.75, 1])), L2 = ri(r, 5, 9);
    const t0 = kind === "neither" && r() < 0.4 ? ri(r, 1, 3) : -L2 * pick(r, [0, 0.3, 0.5, 0.7, 1]);
    c = at(meet, v, t0); d = at(c, v, L2);
  }
  return fitSegs([{ a, b, arrows: true }, { a: c, b: d, arrows: true }], 280, 200);
}

/** An angle of `deg` degrees with its arms starting at `rot` degrees, marked with an arc. */
export function anglePic(deg: number, rot: number, l1: number, l2: number): string {
  const u = dir(rot), v = dir(rot + deg), O: Pt = [0, 0], A = at(O, u, l1), B = at(O, v, l2);
  const arc: Seg[] = [];
  for (let i = 0; i < 12; i++) arc.push({ a: at(O, dir(rot + (deg * i) / 12), 1.1), b: at(O, dir(rot + (deg * (i + 1)) / 12), 1.1), thin: true });
  return fitSegs([{ a: O, b: A }, { a: O, b: B }, ...arc], 240, 200);
}

/** Point / line / line segment / curved path, with letters. */
export function pathPic(r: Rng, kind: "point" | "line" | "segment" | "curve", l1: string, l2: string, w = 240, h = 130): string {
  const th = rad(ri(r, -30, 30)), cx = w / 2, cy = h / 2, L = Math.min(72, w / 2 - 48);
  const ax = cx - L * Math.cos(th), ay = cy + L * Math.sin(th), bx = cx + L * Math.cos(th), by = cy - L * Math.sin(th);
  const dotAt = (x: number, y: number, l: string, dy = -12) => `<circle cx="${f1(x)}" cy="${f1(y)}" r="4.5" fill="${INK}"/>` + text(x, y + dy, l, { size: 15, weight: "bold" });
  let s = "";
  if (kind === "point") s = dotAt(cx + ri(r, -40, 40), cy + ri(r, -10, 15), l1);
  else if (kind === "curve") {
    const bend = pick(r, [-1, 1]) * ri(r, 30, 45);
    s = `<path d="M${f1(ax)} ${f1(ay)} Q${f1(cx)} ${f1(cy + bend * 2)} ${f1(bx)} ${f1(by)}" fill="none" stroke="${INK}" stroke-width="3"/>` + dotAt(ax, ay, l1) + dotAt(bx, by, l2);
  } else {
    const ext = kind === "line" ? 30 : 0, ex = ext * Math.cos(th), ey = ext * Math.sin(th);
    s = `<line x1="${f1(ax - ex)}" y1="${f1(ay + ey)}" x2="${f1(bx + ex)}" y2="${f1(by - ey)}" stroke="${INK}" stroke-width="3"/>`;
    if (kind === "line") { const ang = Math.atan2(-(by - ay), bx - ax); s += arrow(bx + ex + 6 * Math.cos(-ang), by - ey + 6 * Math.sin(-ang), -ang) + arrow(ax - ex - 6 * Math.cos(-ang), ay + ey - 6 * Math.sin(-ang), Math.PI - ang); }
    s += dotAt(ax, ay, l1) + dotAt(bx, by, l2);
  }
  return svgDoc(w, h, s);
}

/** A rectangle cut into m × n equal smaller rectangles. */
export function rectGridPic(m: number, n: number, w: number, h: number): string {
  const X = 20, Y = 20;
  let s = `<rect x="${X}" y="${Y}" width="${w}" height="${h}" fill="${PALE}" stroke="${INK}" stroke-width="3"/>`;
  for (let i = 1; i < m; i++) s += `<line x1="${f1(X + (w * i) / m)}" y1="${Y}" x2="${f1(X + (w * i) / m)}" y2="${Y + h}" stroke="${INK}" stroke-width="3"/>`;
  for (let j = 1; j < n; j++) s += `<line x1="${X}" y1="${f1(Y + (h * j) / n)}" x2="${X + w}" y2="${f1(Y + (h * j) / n)}" stroke="${INK}" stroke-width="3"/>`;
  return svgDoc(w + 2 * X, h + 2 * Y, s);
}

// ---------------------------------------------------------------- letters
export const LETTERS: Record<string, [Pt, Pt][]> = {
  E: [[[0, 0], [0, 4]], [[0, 4], [3, 4]], [[0, 2], [2, 2]], [[0, 0], [3, 0]]],
  F: [[[0, 0], [0, 4]], [[0, 4], [3, 4]], [[0, 2], [2, 2]]],
  H: [[[0, 0], [0, 4]], [[3, 0], [3, 4]], [[0, 2], [3, 2]]],
  I: [[[0, 0], [2, 0]], [[1, 0], [1, 4]], [[0, 4], [2, 4]]],
  L: [[[0, 0], [0, 4]], [[0, 0], [3, 0]]],
  T: [[[0, 4], [4, 4]], [[2, 0], [2, 4]]],
  Z: [[[0, 4], [3, 4]], [[3, 4], [0, 0]], [[0, 0], [3, 0]]],
  N: [[[0, 0], [0, 4]], [[0, 4], [3, 0]], [[3, 0], [3, 4]]],
  A: [[[0, 0], [2, 4]], [[2, 4], [4, 0]], [[1, 2], [3, 2]]],
  V: [[[0, 4], [2, 0]], [[2, 0], [4, 4]]],
  X: [[[0, 0], [4, 4]], [[0, 4], [4, 0]]],
  M: [[[0, 0], [0, 4]], [[0, 4], [2, 2]], [[2, 2], [4, 4]], [[4, 4], [4, 0]]],
  K: [[[0, 0], [0, 4]], [[0, 2], [2, 4]], [[0, 2], [2, 0]]],
};
/** Pairs of parallel / perpendicular segments in a letter. */
export function letterPairs(l: string) {
  const v = LETTERS[l].map(([a, b]) => sub(b, a));
  let par = 0, perp = 0;
  for (let i = 0; i < v.length; i++) for (let j = i + 1; j < v.length; j++) { if (cross(v[i], v[j]) === 0) par++; if (dot(v[i], v[j]) === 0) perp++; }
  return { par, perp };
}
/** Letters drawn from their segments, side by side. */
export function lettersPic(ls: string[], colour = BLUE): string {
  const U = 22, G = 34, X = 24, Y = 20;
  let s = "", x = X;
  for (const l of ls) {
    const w = Math.max(...LETTERS[l].flat().map((p) => p[0]));
    for (const [a, b] of LETTERS[l]) s += `<line x1="${x + a[0] * U}" y1="${Y + (4 - a[1]) * U}" x2="${x + b[0] * U}" y2="${Y + (4 - b[1]) * U}" stroke="${colour}" stroke-width="7" stroke-linecap="round"/>`;
    x += w * U + G;
  }
  return svgDoc(x - G + X, 4 * U + 2 * Y, s, x > 330);
}

// ---------------------------------------------------------------- polygons and non-polygons (12.3)
/** Do two segments cross (not just touch at a shared endpoint)? */
function crosses(a: Pt, b: Pt, c: Pt, d: Pt) {
  const o = (p: Pt, q: Pt, r: Pt) => Math.sign(cross(sub(q, p), sub(r, p)));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
}
export function simple(p: Pt[]) {
  const n = p.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    if (crosses(p[i], p[(i + 1) % n], p[j], p[(j + 1) % n])) return false;
  }
  return true;
}
/** A simple polygon with n sides (convex, or concave with one vertex pushed in), drawn in a 200×170 box. */
export function freePolygon(r: Rng, n: number, concave: boolean): Pt[] {
  for (;;) {
    const off = r() * 2 * Math.PI;
    const p: Pt[] = Array.from({ length: n }, (_, i) => {
      const a = off + ((i + (r() - 0.5) * 0.5) * 2 * Math.PI) / n, R = 62 + r() * 18;
      return [100 + R * Math.cos(a), 85 + R * Math.sin(a)];
    });
    if (concave) {
      // move one vertex to the inside of the line joining its neighbours
      const i = ri(r, 0, n - 1), a = p[(i + n - 1) % n], b = p[(i + 1) % n], mid: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const ch = sub(b, a), L = Math.sqrt(len2(ch)), nr: Pt = [-ch[1] / L, ch[0] / L], sgn = dot(nr, sub(p[i], mid)) > 0 ? -1 : 1, d = (L / 2) * (0.3 + 0.4 * r());
      p[i] = [mid[0] + sgn * nr[0] * d, mid[1] + sgn * nr[1] * d];
    }
    const s = sides(p);
    const ok = s.every((v, i) => {
      const w = s[(i + 1) % n], turn = Math.abs(Math.atan2(cross(v, w), dot(v, w)));
      return Math.sqrt(len2(v)) >= 26 && turn >= rad(28) && turn <= rad(152);
    });
    if (ok && convex(p) === !concave && simple(p) && p.every(([x, y]) => x > 12 && x < 188 && y > 10 && y < 160)) return p;
  }
}
const pts = (p: Pt[]) => p.map(([x, y]) => `${f1(x)},${f1(y)}`).join(" ");
export const FILLS = [BLUE, ORANGE, "#2e9e5b", "#9b5de5"];
export function polyPic(p: Pt[], fill = BLUE): string {
  return svgDoc(200, 170, `<polygon points="${pts(p)}" fill="${fill}" fill-opacity="0.3" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`);
}
export type NotPoly = "open" | "curved" | "crossing" | "round";
export function notPolygonPic(r: Rng, kind: NotPoly): string {
  const st = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`, fill = pick(r, FILLS);
  if (kind === "round") return svgDoc(200, 170, `<ellipse cx="100" cy="85" rx="${ri(r, 50, 80)}" ry="${ri(r, 40, 65)}" fill="${fill}" fill-opacity="0.3" ${st}/>`);
  if (kind === "crossing") {
    const w = ri(r, 55, 80), h = ri(r, 45, 65), q: Pt[] = r() < 0.5 ? [[100 - w, 85 - h], [100 + w, 85 + h], [100 + w, 85 - h], [100 - w, 85 + h]] : [[100 - w, 85 - h], [100 + w, 85 + h], [100 - w, 85 + h], [100 + w, 85 - h]];
    return svgDoc(200, 170, `<polygon points="${pts(q)}" fill="none" ${st}/>`);
  }
  const p = freePolygon(r, ri(r, 4, 6), false);
  if (kind === "open") {
    // leave out the longest side so the gap is easy to see
    const s = sides(p), k = s.reduce((bi, v, i) => (len2(v) > len2(s[bi]) ? i : bi), 0), q = [...p.slice(k + 1), ...p.slice(0, k + 1)];
    return svgDoc(200, 170, `<polyline points="${pts(q)}" fill="none" ${st}/>`);
  }
  const [a, b] = [p[0], p[1]], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, cx = 100, cy = 85, dx = mx - cx, dy = my - cy, n = Math.hypot(dx, dy) || 1;
  const c: Pt = [mx + (dx / n) * 60, my + (dy / n) * 60];
  return svgDoc(200, 170, `<path d="M${f1(a[0])} ${f1(a[1])} Q${f1(c[0])} ${f1(c[1])} ${f1(b[0])} ${f1(b[1])} L${p.slice(2).map(([x, y]) => `${f1(x)} ${f1(y)}`).join(" L")} Z" fill="${fill}" fill-opacity="0.3" ${st}/>`);
}
