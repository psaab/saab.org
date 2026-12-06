// Pictures for Chapter 9 (area and perimeter): figures on square grids
// (whole squares and diagonal half squares), and labelled rectangles /
// polygons. The figure data (cells, halves) is also what the questions
// count, so a picture always adds up to its answer.
import { svgDoc, text, f1, INK, BLUE, GRID, PALE } from "./svg";
import { ri, pick, type Rng } from "../../rng";

export interface Half { x: number; y: number; c: number } // right-angle corner: 0 TL, 1 TR, 2 BR, 3 BL
export interface Fig { cells: [number, number][]; halves: Half[] }
const key = (x: number, y: number) => `${x},${y}`;
export const area = (f: Fig) => f.cells.length + f.halves.length / 2;
/** Perimeter (unit edges) of the whole-square part of a figure. */
export function perimeter(cells: [number, number][]): number {
  const s = new Set(cells.map(([x, y]) => key(x, y)));
  let p = 0;
  for (const [x, y] of cells) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!s.has(key(x + dx, y + dy))) p++;
  return p;
}
export const bbox = (cells: [number, number][]) => ({ w: Math.max(...cells.map((c) => c[0])) + 1, h: Math.max(...cells.map((c) => c[1])) + 1 });
function hasHole(cells: [number, number][], w: number, h: number): boolean {
  const s = new Set(cells.map(([x, y]) => key(x, y))), seen = new Set<string>(), st: [number, number][] = [[-1, -1]];
  while (st.length) {
    const [x, y] = st.pop()!, k = key(x, y);
    if (x < -1 || y < -1 || x > w || y > h || seen.has(k) || s.has(k)) continue;
    seen.add(k);
    st.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return (w + 2) * (h + 2) - seen.size !== cells.length;
}
/** A connected figure of n unit squares without holes, inside w × h, moved to the top-left corner. */
export function polyomino(r: Rng, w: number, h: number, n: number): [number, number][] {
  for (let t = 0; t < 200; t++) {
    const s = new Set<string>(), cells: [number, number][] = [];
    const add = (x: number, y: number) => { s.add(key(x, y)); cells.push([x, y]); };
    add(ri(r, 0, w - 1), ri(r, 0, h - 1));
    for (let g = 0; cells.length < n && g < 500; g++) {
      const [x, y] = pick(r, cells), [dx, dy] = pick(r, [[1, 0], [-1, 0], [0, 1], [0, -1]]);
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < w && ny < h && !s.has(key(nx, ny))) add(nx, ny);
    }
    if (cells.length < n || hasHole(cells, w, h)) continue;
    const mx = Math.min(...cells.map((c) => c[0])), my = Math.min(...cells.map((c) => c[1]));
    return cells.map(([x, y]) => [x - mx, y - my] as [number, number]).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  }
  const cells: [number, number][] = [];
  for (let i = 0; i < n; i++) cells.push([i % w, Math.floor(i / w)]);
  return cells;
}
/** Add `count` half squares in empty cells next to the figure (a leg of each triangle against a whole square);
 *  w × h is the figure's box (halves may sit one square outside it: normalize afterwards). */
export function addHalves(r: Rng, cells: [number, number][], count: number, w: number, h: number): Half[] {
  const s = new Set(cells.map(([x, y]) => key(x, y))), used = new Set<string>(), out: Half[] = [];
  // the two legs of corner c: neighbours across them
  const legs = [[[0, -1], [-1, 0]], [[0, -1], [1, 0]], [[0, 1], [1, 0]], [[0, 1], [-1, 0]]];
  const cand: Half[] = [];
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
    if (s.has(key(x, y))) continue;
    for (let c = 0; c < 4; c++) {
      const n = legs[c].filter(([dx, dy]) => s.has(key(x + dx, y + dy))).length;
      if (n === 2 || (n === 1 && r() < 0.4)) cand.push({ x, y, c });
    }
  }
  for (let t = 0; t < 400 && out.length < count && cand.length; t++) {
    const c = pick(r, cand);
    if (used.has(key(c.x, c.y))) continue;
    used.add(key(c.x, c.y)); out.push(c);
  }
  return out;
}

export interface Placed { fig: Fig; dx: number; dy: number; label?: string; color?: string }
const FILL = "#8ec5ff";
/** Figures on one grid of W × H squares. `outline`: bold boundary (for perimeter). `legend`: a line under the grid. */
export function gridPicture(figs: Placed[], W: number, H: number, o: { outline?: boolean; legend?: string; cell?: number; marks?: boolean } = {}): string {
  const s = o.cell ?? Math.min(34, Math.floor(380 / W), Math.floor((o.legend ? 250 : 280) / H)), X = 10, Y = 10;
  const gw = W * s, gh = H * s;
  let b = "";
  for (const p of figs) {
    const col = p.color ?? FILL;
    for (const [x, y] of p.fig.cells) b += `<rect x="${X + (x + p.dx) * s}" y="${Y + (y + p.dy) * s}" width="${s}" height="${s}" fill="${col}"/>`;
    for (const t of p.fig.halves) {
      const x = X + (t.x + p.dx) * s, y = Y + (t.y + p.dy) * s;
      const cs = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
      const pts = [cs[t.c], cs[(t.c + 1) % 4], cs[(t.c + 3) % 4]].map((q) => q.join(",")).join(" ");
      b += `<polygon points="${pts}" fill="${col}"/>`;
    }
  }
  for (let i = 0; i <= W; i++) b += `<line x1="${X + i * s}" y1="${Y}" x2="${X + i * s}" y2="${Y + gh}" stroke="${GRID}" stroke-width="1"/>`;
  for (let j = 0; j <= H; j++) b += `<line x1="${X}" y1="${Y + j * s}" x2="${X + gw}" y2="${Y + j * s}" stroke="${GRID}" stroke-width="1"/>`;
  for (const p of figs) {
    // the half squares' diagonals, and the outline of the whole squares
    for (const t of p.fig.halves) {
      const x = X + (t.x + p.dx) * s, y = Y + (t.y + p.dy) * s, cs = [[x, y], [x + s, y], [x + s, y + s], [x, y + s]];
      const [a, c] = [cs[(t.c + 1) % 4], cs[(t.c + 3) % 4]];
      b += `<polygon points="${cs[t.c].join(",")} ${a.join(",")} ${c.join(",")}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`;
    }
    const set = new Set(p.fig.cells.map(([x, y]) => key(x, y)));
    for (const [x, y] of p.fig.cells) {
      const x0 = X + (x + p.dx) * s, y0 = Y + (y + p.dy) * s;
      const sides: [number, number, number, number, number, number][] = [[0, -1, x0, y0, x0 + s, y0], [0, 1, x0, y0 + s, x0 + s, y0 + s], [-1, 0, x0, y0, x0, y0 + s], [1, 0, x0 + s, y0, x0 + s, y0 + s]];
      for (const [dx, dy, a, bb, c, d] of sides) if (!set.has(key(x + dx, y + dy)))
        b += `<line x1="${a}" y1="${bb}" x2="${c}" y2="${d}" stroke="${INK}" stroke-width="${o.outline ? 3 : 1.6}" stroke-linecap="round"/>`;
    }
    if (p.label) {
      const ys = [...p.fig.cells.map((c) => c[1]), ...p.fig.halves.map((t) => t.y)], xs = [...p.fig.cells.map((c) => c[0]), ...p.fig.halves.map((t) => t.x)];
      const top = Math.min(...ys), cx = (Math.min(...xs) + Math.max(...xs) + 1) / 2;
      b += text(X + (cx + p.dx) * s, Y + (top + p.dy) * s - 6, p.label, { size: 16, weight: "700", fill: BLUE });
    }
  }
  if (o.legend) b += text(X + gw / 2, Y + gh + 20, o.legend, { size: 13 });
  return svgDoc(gw + 2 * X, gh + 2 * Y + (o.legend ? 22 : 0), b, gw + 2 * X > 300);
}

/** A polygon (unit coordinates, y down) drawn to scale with labels on chosen edges (edge i: point i -> i+1). */
export function shapePicture(pts: [number, number][], labels: (string | null)[], o: { maxW?: number; maxH?: number; fill?: string; grid?: boolean; ticks?: boolean } = {}): string {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs), minY = Math.min(...ys), w = Math.max(...xs) - minX, h = Math.max(...ys) - minY;
  const maxW = o.maxW ?? 250, maxH = o.maxH ?? 170, s = Math.min(maxW / w, maxH / h);
  const PADX = 70, PADY = 30, W = w * s + 2 * PADX, H = h * s + 2 * PADY;
  const P = pts.map(([x, y]) => [PADX + (x - minX) * s, PADY + (y - minY) * s]);
  let A = 0;
  for (let i = 0; i < P.length; i++) { const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length]; A += x1 * y2 - x2 * y1; }
  const sg = A > 0 ? 1 : -1;
  let b = `<polygon points="${P.map((p) => p.map(f1).join(",")).join(" ")}" fill="${o.fill ?? PALE}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>`;
  labels.forEach((lab, i) => {
    if (!lab) return;
    const [x1, y1] = P[i], [x2, y2] = P[(i + 1) % P.length], L = Math.hypot(x2 - x1, y2 - y1);
    const nx = (sg * (y2 - y1)) / L, ny = (-sg * (x2 - x1)) / L, mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const anchor = nx > 0.35 ? "start" : nx < -0.35 ? "end" : "middle";
    b += text(mx + nx * 9, my + ny * 13 + 5, lab, { size: 14, anchor, weight: "600" });
  });
  return svgDoc(Math.round(W), Math.round(H), b, W > 300);
}

/** Move a figure so its squares and half squares start at (0, 0); returns it with its size. */
export function normalize(f: Fig): { fig: Fig; w: number; h: number } {
  const xs = [...f.cells.map((c) => c[0]), ...f.halves.map((t) => t.x)], ys = [...f.cells.map((c) => c[1]), ...f.halves.map((t) => t.y)];
  const mx = Math.min(...xs), my = Math.min(...ys);
  return {
    fig: { cells: f.cells.map(([x, y]) => [x - mx, y - my] as [number, number]), halves: f.halves.map((t) => ({ ...t, x: t.x - mx, y: t.y - my })) },
    w: Math.max(...xs) - mx + 1, h: Math.max(...ys) - my + 1,
  };
}
