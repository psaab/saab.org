// Pictures for Grade 3 Chapter 7 (Fractions): fraction bars, circles and
// grids (equal or unequal parts), number lines, sets of objects, groups and
// bar models. All parametric SVG on white (see svg.ts).
import { svgDoc, text, f1, INK, RED, YELLOW, BLUE, GREEN, ORANGE, PALE, GRID } from "./svg";

export const SHADE = BLUE;
const sw = 2;

/** A fraction drawn in the picture: numerator over a bar over denominator. */
export function svgFrac(x: number, y: number, n: number | string, d: number | string, size = 14) {
  const w = Math.max(String(n).length, String(d).length) * size * 0.62 + 4;
  return text(x, y - 3, String(n), { size }) +
    `<line x1="${f1(x - w / 2)}" y1="${f1(y + 1)}" x2="${f1(x + w / 2)}" y2="${f1(y + 1)}" stroke="${INK}" stroke-width="1.4"/>` +
    text(x, y + size + 1, String(d), { size });
}

// ---------------------------------------------------------------- wholes
/** Cut points (fractions of the length, 0…1) for `d` parts: equal, or clearly unequal. */
export function cuts(d: number, widths?: number[]): number[] {
  const w = widths ?? Array.from({ length: d }, () => 1), t = w.reduce((a, b) => a + b, 0);
  const out = [0];
  for (const x of w) out.push(out[out.length - 1] + x / t);
  return out;
}
/** A bar cut at `c` (0…1), parts in `shaded` coloured. */
export function bar(x: number, y: number, W: number, H: number, c: number[], shaded: Set<number>, fill = SHADE) {
  let s = "";
  for (let i = 0; i + 1 < c.length; i++)
    s += `<rect x="${f1(x + c[i] * W)}" y="${f1(y)}" width="${f1((c[i + 1] - c[i]) * W)}" height="${H}" fill="${shaded.has(i) ? fill : "#fff"}" stroke="${INK}" stroke-width="${sw}"/>`;
  return s;
}
/** A circle cut into sectors at `c` (0…1 of a turn, from 12 o'clock). */
export function circle(cx: number, cy: number, R: number, c: number[], shaded: Set<number>, fill = SHADE) {
  const n = c.length - 1;
  if (n === 1) return `<circle cx="${cx}" cy="${cy}" r="${R}" fill="${shaded.has(0) ? fill : "#fff"}" stroke="${INK}" stroke-width="${sw}"/>`;
  const p = (t: number) => `${f1(cx + R * Math.sin(2 * Math.PI * t))} ${f1(cy - R * Math.cos(2 * Math.PI * t))}`;
  let s = "";
  for (let i = 0; i < n; i++)
    s += `<path d="M${cx} ${cy} L${p(c[i])} A${R} ${R} 0 ${c[i + 1] - c[i] > 0.5 ? 1 : 0} 1 ${p(c[i + 1])} Z" fill="${shaded.has(i) ? fill : "#fff"}" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  return s;
}
/** A rows × cols grid of equal rectangles; cell i = row-major. */
export function grid(x: number, y: number, W: number, H: number, rows: number, cols: number, shaded: Set<number>, fill = SHADE) {
  let s = "";
  for (let i = 0; i < rows * cols; i++) {
    const rr = Math.floor(i / cols), cc = i % cols;
    s += `<rect x="${f1(x + (cc * W) / cols)}" y="${f1(y + (rr * H) / rows)}" width="${f1(W / cols)}" height="${f1(H / rows)}" fill="${shaded.has(i) ? fill : "#fff"}" stroke="${INK}" stroke-width="${sw}"/>`;
  }
  return s;
}
export const GRIDS: Record<number, [number, number]> = { 4: [2, 2], 6: [2, 3], 8: [2, 4], 9: [3, 3], 10: [2, 5], 12: [3, 4] };
export type ShapeKind = "bar" | "circle" | "grid";

/** One whole cut into d parts (equal unless `widths`), the parts in `shaded` coloured. */
export function wholePic(kind: ShapeKind, d: number, shaded: Set<number>, widths?: number[]): string {
  if (kind === "circle") return svgDoc(170, 170, circle(85, 85, 75, cuts(d, widths), shaded));
  if (kind === "grid") { const [r, c] = GRIDS[d]; return svgDoc(c * 50 + 20, r * 50 + 20, grid(10, 10, c * 50, r * 50, r, c, shaded)); }
  return svgDoc(320, 70, bar(10, 10, 300, 50, cuts(d, widths), shaded));
}
/** `w` wholes, each cut into d equal parts, all shaded. */
export function wholesPic(kind: "bar" | "circle", w: number, d: number): string {
  const all = new Set(Array.from({ length: d }, (_, i) => i));
  if (kind === "circle") return svgDoc(w * 100 + 10, 110, Array.from({ length: w }, (_, i) => circle(55 + 100 * i, 55, 45, cuts(d), all)).join(""), w > 3);
  return svgDoc(320, w * 44 + 10, Array.from({ length: w }, (_, i) => bar(10, 10 + 44 * i, 300, 34, cuts(d), all)).join(""));
}
/** Two bars of the same length, labelled on the left (equivalence, comparing). */
type Lab = [number | string, number | string];
export function twoBars(d1: number, a: number, d2: number, b: number, lab1?: Lab, lab2?: Lab, fill2 = ORANGE): string {
  const X = lab1 ? 50 : 10, W = 280, set = (n: number) => new Set(Array.from({ length: n }, (_, i) => i));
  let s = bar(X, 12, W, 38, cuts(d1), set(a)) + bar(X, 66, W, 38, cuts(d2), set(b), fill2);
  if (lab1) s += svgFrac(24, 30, ...lab1);
  if (lab2) s += svgFrac(24, 84, ...lab2);
  return svgDoc(X + W + 10, 116, s);
}
/** Two circles side by side, each cut into equal parts with the first parts shaded. */
export function twoCircles(d1: number, a: number, d2: number, b: number): string {
  const set = (n: number) => new Set(Array.from({ length: n }, (_, i) => i));
  return svgDoc(250, 150, circle(65, 62, 55, cuts(d1), set(a)) + circle(185, 62, 55, cuts(d2), set(b), ORANGE) + text(65, 142, "A", { weight: "bold" }) + text(185, 142, "B", { weight: "bold" }));
}

// ---------------------------------------------------------------- number lines
export interface NL { d: number; wholes: number; dot?: number; letters?: [number, string][]; labelAll?: boolean }
const L0 = 30, LW = 300;
function lineBody(o: NL, y: number) {
  const { d, wholes } = o, X = (k: number) => L0 + (LW * k) / (d * wholes);
  let s = `<line x1="${L0 - 6}" y1="${y}" x2="${L0 + LW + 6}" y2="${y}" stroke="${INK}" stroke-width="2"/>`;
  for (let k = 0; k <= d * wholes; k++) {
    const whole = k % d === 0, h = whole ? 10 : 7;
    s += `<line x1="${f1(X(k))}" y1="${y - h}" x2="${f1(X(k))}" y2="${y + h}" stroke="${INK}" stroke-width="2"/>`;
    if (whole) s += text(X(k), y + 28, String(k / d), { size: 16 });
    else if (o.labelAll) s += svgFrac(X(k), y + 22, k, d, 11);
  }
  if (o.dot !== undefined) s += `<circle cx="${f1(X(o.dot))}" cy="${y}" r="6" fill="${RED}" stroke="${INK}"/>`;
  for (const [k, l] of o.letters ?? []) s += `<circle cx="${f1(X(k))}" cy="${y}" r="5" fill="${RED}"/>` + text(X(k), y - 16, l, { size: 15, weight: "bold" });
  return s;
}
export const numberLine = (o: NL) => svgDoc(L0 * 2 + LW, 82, lineBody(o, 34));
/** Two number lines from 0 to 1 (d1 and d2 parts), every point labelled; a dot at mark/d1 on the top line. */
export function twoLines(d1: number, d2: number, mark?: number): string {
  const top = lineBody({ d: d1, wholes: 1, labelAll: true, dot: mark }, 26), bot = lineBody({ d: d2, wholes: 1, labelAll: true }, 100);
  const guide = mark === undefined ? "" : `<line x1="${f1(L0 + (LW * mark) / d1)}" y1="26" x2="${f1(L0 + (LW * mark) / d1)}" y2="100" stroke="${RED}" stroke-width="1.5" stroke-dasharray="4 3"/>`;
  return svgDoc(L0 * 2 + LW, 150, guide + top + bot);
}

// ---------------------------------------------------------------- sets of objects
export type Obj = "circle" | "square" | "triangle" | "star";
export const COLOURS: [string, string][] = [["red", RED], ["blue", BLUE], ["yellow", YELLOW], ["green", GREEN]];
export function obj(shape: Obj, cx: number, cy: number, r: number, fill: string) {
  const st = `fill="${fill}" stroke="${INK}" stroke-width="1.5"`;
  if (shape === "circle") return `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" ${st}/>`;
  if (shape === "square") return `<rect x="${f1(cx - r * 0.88)}" y="${f1(cy - r * 0.88)}" width="${f1(r * 1.76)}" height="${f1(r * 1.76)}" ${st}/>`;
  const pts = (shape === "triangle" ? [0, 1, 2].map((i) => [i * 120, r * 1.1]) : Array.from({ length: 10 }, (_, i) => [i * 36, i % 2 ? r * 0.45 : r * 1.1]))
    .map(([a, rr]) => `${f1(cx + rr * Math.sin((a * Math.PI) / 180))},${f1(cy + 2 - rr * Math.cos((a * Math.PI) / 180))}`).join(" ");
  return `<polygon points="${pts}" ${st} stroke-linejoin="round"/>`;
}
/** A set of objects in rows of at most `cols`. */
export function setPic(items: { shape: Obj; fill: string }[], cols = 6): string {
  const C = Math.min(cols, items.length), rows = Math.ceil(items.length / C), S = 44;
  return svgDoc(C * S + 16, rows * S + 16, items.map((it, i) => obj(it.shape, 8 + S * (i % C) + S / 2, 8 + S * Math.floor(i / C) + S / 2, 16, it.fill)).join(""));
}
/** `g` equal groups of `per` objects, each group in a box; the first `shaded` groups coloured. */
export function groupsPic(g: number, per: number, shaded: number, shape: Obj): string {
  const pc = Math.min(per, per > 4 ? Math.ceil(per / 2) : per), pr = Math.ceil(per / pc), S = 30, bw = pc * S + 12, bh = pr * S + 12;
  const gc = g > 4 ? Math.ceil(g / 2) : g, gr = Math.ceil(g / gc);
  let s = "";
  for (let i = 0; i < g; i++) {
    const bx = 8 + (i % gc) * (bw + 10), by = 8 + Math.floor(i / gc) * (bh + 10);
    s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="8" fill="${PALE}" stroke="${GRID}" stroke-width="1.5"/>`;
    for (let j = 0; j < per; j++) s += obj(shape, bx + 6 + S * (j % pc) + S / 2, by + 6 + S * Math.floor(j / pc) + S / 2, 11, i < shaded ? RED : "#fff");
  }
  return svgDoc(gc * (bw + 10) + 6, gr * (bh + 10) + 6, s, gc * (bw + 10) > 330);
}

// ---------------------------------------------------------------- bar models
const brace = (x1: number, x2: number, y: number, up: boolean) => {
  const h = up ? -8 : 8, m = (x1 + x2) / 2;
  return `<path d="M${f1(x1)} ${y} q0 ${h} 8 ${h} H${f1(m - 6)} q6 0 6 ${h} q0 ${-h} 6 ${-h} H${f1(x2 - 8)} q8 0 8 ${-h}" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
};
/** A bar of d equal units for a whole of `total`; the first n units shaded with "?" under them (or the known part). */
export function barModel(d: number, n: number, top: string, bottom: string): string {
  const X = 20, W = 300, y = 40, H = 36, shaded = new Set(Array.from({ length: n }, (_, i) => i));
  return svgDoc(X * 2 + W, 128, brace(X, X + W, y - 4, true) + text(X + W / 2, y - 22, top, { size: 15, weight: "bold" }) +
    bar(X, y, W, H, cuts(d), shaded, ORANGE) + brace(X, X + (W * n) / d, y + H + 4, false) + text(X + (W * n) / d / 2, y + H + 36, bottom, { size: 15, weight: "bold" }));
}
