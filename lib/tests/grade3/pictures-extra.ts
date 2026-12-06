// Pictures and shared helpers for the supplementary Grade 3 topics
// (extra-*.ts: money, metric length, customary units, time and temperature,
// congruence and symmetry). All pictures are parametric SVG on white: coins
// and bills, a tape measure, an inch ruler, a measuring cup, thermometers and
// figures on a square grid. The value shown is always drawn exactly.
import { pick, shuffle, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import type { AnswerMode } from "../../suite";
import { mc } from "../elementary/common";
import { svgDoc, text, f1, INK, RED, YELLOW, BLUE, GREEN, ORANGE, PALE, GRID } from "./svg";

// ================================================================ shared helpers
/** A whole number in LaTeX with a thousands comma: 2350 -> 2{,}350. */
export const N = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "{,}");
/** The same in plain text: 2,350. */
export const Nt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
export const NAMES = ["Maya", "Leo", "Ava", "Noah", "Zoe", "Omar", "Lily", "Ben", "Ivy", "Sam", "Ana", "Kai", "Ella", "Raj", "Mia", "Theo", "Rosa", "Finn", "Nora", "Eli"];
export const name = (r: Rng) => pick(r, NAMES);
export const names2 = (r: Rng) => { const [a, b] = shuffle(r, NAMES); return [a, b] as const; };

export type Base = { prompt: string; solution: string; hint?: string; image?: string; html?: boolean };
export interface AskOpts {
  unit?: string;
  /** Two boxes: [big label, small label, small units per big] (m/cm 100, h/min 60, lb/oz 16 …). */
  fields?: [string, string, number];
  /** What "original" mode does (default typed). */
  orig?: "typed" | "mc";
  /** Step for filler distractors. */
  step?: number;
  /** The typed answer is ans / scale (money: cents typed as dollars). */
  scale?: number;
  placeholder?: string;
  /** Allow 0 / negative distractors. */
  allowNonPositive?: boolean;
  /** Allow non-whole distractors (half inches, half cups). */
  allowFrac?: boolean;
}
/** A numeric question: typed (one box, or two boxes) or multiple choice whose distractors are the given mistakes. */
export function ask(r: Rng, mode: AnswerMode, base: Base, ans: number, wrong: (number | string)[], fmt: (v: number) => string, o: AskOpts = {}): Problem {
  const typed = mode === "typed" || (mode === "original" && (o.orig ?? "typed") === "typed");
  if (typed) {
    if (o.fields) {
      const [a, b, per] = o.fields;
      return { ...base, fields: [{ label: a, answer: Math.floor(ans / per) }, { label: b, answer: ans % per }], answerLabel: fmt(ans) };
    }
    const s = o.scale ?? 1;
    return { ...base, answer: ans / s, tolerance: s > 1 ? 0.001 : undefined, unit: o.unit, placeholder: o.placeholder, answerLabel: fmt(ans) };
  }
  const right = fmt(ans), seen = new Set([right]), ds: string[] = [];
  const step = o.step ?? (ans >= 1000 ? 100 : ans >= 100 ? 10 : 1);
  for (const w of [...wrong, ans + step, ans - step, ans + 2 * step, ans + 3 * step]) {
    if (ds.length >= 3) break;
    if (typeof w === "number" && ((!o.allowFrac && !Number.isInteger(w)) || (!o.allowNonPositive && w <= 0))) continue;
    const s = typeof w === "string" ? w : fmt(w);
    if (!seen.has(s)) { seen.add(s); ds.push(s); }
  }
  return { ...base, ...mc(r, right, ds) };
}
/** Multiple choice among fixed strings (comparisons, units, pictures): the same in every mode. */
export const choose = (r: Rng, base: Base, right: string, wrong: string[]): Problem => ({ ...base, ...mc(r, right, wrong.slice(0, 4)) });

// ================================================================ money
const BILL = "#cfe8c4", BILL_INK = "#2f6b3a", SILVER = "#d9dde3", COPPER = "#d98d5a";
const COIN: Record<number, { r: number; fill: string; name: string }> = {
  25: { r: 21, fill: SILVER, name: "quarter" }, 10: { r: 15, fill: SILVER, name: "dime" },
  5: { r: 18, fill: SILVER, name: "nickel" }, 1: { r: 16, fill: COPPER, name: "penny" },
};
export const coinName = (c: number) => COIN[c].name;
/** Bills (values ≥ 100 cents) on the first row(s), coins below, largest first. */
export function moneyPicture(items: number[]): string {
  const bills = items.filter((v) => v >= 100).sort((a, b) => b - a), coins = items.filter((v) => v < 100).sort((a, b) => b - a);
  const W = 420, bw = 92, bh = 46;
  let b = "", y = 12;
  bills.forEach((v, i) => {
    const col = i % 4, row = Math.floor(i / 4), x = 14 + col * (bw + 8), yy = y + row * (bh + 8);
    b += `<rect x="${x}" y="${yy}" width="${bw}" height="${bh}" rx="4" fill="${BILL}" stroke="${BILL_INK}" stroke-width="2"/>`;
    b += `<rect x="${x + 5}" y="${yy + 5}" width="${bw - 10}" height="${bh - 10}" rx="3" fill="none" stroke="${BILL_INK}" stroke-width="0.8"/>`;
    b += text(x + 8, yy + 16, `$${v / 100}`, { size: 10, fill: BILL_INK, weight: "700", anchor: "start" });
    b += text(x + bw - 8, yy + bh - 8, `$${v / 100}`, { size: 10, fill: BILL_INK, weight: "700", anchor: "end" });
    b += text(x + bw / 2, yy + bh / 2 + 7, `$${v / 100}`, { size: 19, fill: BILL_INK, weight: "800" });
  });
  if (bills.length) y += Math.ceil(bills.length / 4) * (bh + 8) + 4;
  let x = 14, rowH = 0, maxX = bills.length ? 14 + Math.min(4, bills.length) * (bw + 8) : 0;
  for (const v of coins) {
    const c = COIN[v], d = 2 * c.r;
    if (x + d > W - 10) { x = 14; y += rowH + 6; rowH = 0; }
    b += `<circle cx="${x + c.r}" cy="${y + c.r}" r="${c.r}" fill="${c.fill}" stroke="${INK}" stroke-width="1.6"/>`;
    b += `<circle cx="${x + c.r}" cy="${y + c.r}" r="${c.r - 3}" fill="none" stroke="${INK}" stroke-width="0.6"/>`;
    b += text(x + c.r, y + c.r + 4.5, `${v}¢`, { size: v === 10 ? 11 : 13, weight: "700" });
    x += d + 6; rowH = Math.max(rowH, d); maxX = Math.max(maxX, x);
  }
  if (coins.length) y += rowH + 12; else y += 4;
  return svgDoc(Math.max(140, maxX + 8), Math.max(y, 60), b, true);
}

// ================================================================ metric tape measure
/** A rope above a tape measure in centimeters (0 … max, labels every `lab` cm). */
export function tapePicture(len: number, max: number, color = ORANGE): string {
  const W = 420, x0 = 22, x1 = 398, px = (cm: number) => x0 + ((x1 - x0) * cm) / max, lab = max <= 200 ? 20 : 50;
  let b = `<line x1="${f1(px(0))}" y1="38" x2="${f1(px(len))}" y2="38" stroke="${color}" stroke-width="10" stroke-linecap="butt"/>`;
  b += `<line x1="${f1(px(0))}" y1="26" x2="${f1(px(0))}" y2="58" stroke="${INK}" stroke-width="1" stroke-dasharray="3 3"/><line x1="${f1(px(len))}" y1="26" x2="${f1(px(len))}" y2="58" stroke="${INK}" stroke-width="1" stroke-dasharray="3 3"/>`;
  b += `<rect x="${x0 - 8}" y="58" width="${x1 - x0 + 16}" height="44" fill="${YELLOW}" stroke="${INK}" stroke-width="1.6"/>`;
  for (let c = 0; c <= max; c += 10) {
    const big = c % lab === 0, x = px(c);
    b += `<line x1="${f1(x)}" y1="58" x2="${f1(x)}" y2="${big ? 74 : 67}" stroke="${INK}" stroke-width="${c % 100 === 0 ? 2.2 : 1.2}"/>`;
    if (big) b += text(x, 88, String(c), { size: 11.5 });
  }
  for (let c = 5; c < max; c += 10) b += `<line x1="${f1(px(c))}" y1="58" x2="${f1(px(c))}" y2="63" stroke="${INK}" stroke-width="0.8"/>`;
  for (let m = 1; m * 100 <= max; m++) b += text(px(m * 100), 118, `${m} m`, { size: 13, weight: "700", fill: RED });
  b += text(x1 + 4, 98, "cm", { size: 10, anchor: "end" });
  return svgDoc(W, 128, b, true);
}

// ================================================================ inch ruler
/** An object (a bar from `start` to `end` inches) above a ruler 0 … max in, with half- and quarter-inch marks. */
export function inchRuler(o: { max: number; start: number; end: number; color?: string; thing?: "pencil" | "ribbon" }): string {
  const W = 420, x0 = 24, ppi = (W - 48) / o.max, px = (v: number) => x0 + v * ppi;
  const xs = px(o.start), xe = px(o.end), col = o.color ?? GREEN;
  let b = "";
  if (o.thing === "pencil") {
    const tip = Math.min(18, (xe - xs) / 4);
    b += `<rect x="${f1(xs)}" y="22" width="${f1(xe - xs - tip)}" height="18" fill="${col}" stroke="${INK}" stroke-width="1.5"/>`;
    b += `<rect x="${f1(xs)}" y="22" width="8" height="18" fill="#f2a0a0" stroke="${INK}" stroke-width="1.5"/>`;
    b += `<polygon points="${f1(xe - tip)},22 ${f1(xe)},31 ${f1(xe - tip)},40" fill="#f3d9a8" stroke="${INK}" stroke-width="1.5"/>`;
  } else b += `<rect x="${f1(xs)}" y="24" width="${f1(xe - xs)}" height="14" rx="2" fill="${col}" stroke="${INK}" stroke-width="1.5"/>`;
  b += `<line x1="${f1(xs)}" y1="16" x2="${f1(xs)}" y2="56" stroke="${INK}" stroke-width="1" stroke-dasharray="3 3"/><line x1="${f1(xe)}" y1="16" x2="${f1(xe)}" y2="56" stroke="${INK}" stroke-width="1" stroke-dasharray="3 3"/>`;
  b += `<rect x="${x0 - 10}" y="56" width="${f1(o.max * ppi + 20)}" height="52" fill="#f6e7b4" stroke="${INK}" stroke-width="1.6"/>`;
  for (let q = 0; q <= o.max * 4; q++) {
    const x = px(q / 4), len = q % 4 === 0 ? 20 : q % 2 === 0 ? 13 : 8;
    b += `<line x1="${f1(x)}" y1="56" x2="${f1(x)}" y2="${56 + len}" stroke="${INK}" stroke-width="${q % 4 === 0 ? 1.8 : 1}"/>`;
    if (q % 4 === 0) b += text(x, 94, String(q / 4), { size: 14, weight: "600" });
  }
  b += text(px(0.5), 104, "inches", { size: 10 });
  return svgDoc(W, 116, b, true);
}

// ================================================================ measuring cup
/** A measuring cup marked in cups (and half cups), filled to `level` cups. */
export function cupPicture(max: number, level: number): string {
  const W = 220, H = 280, top = 30, bot = 250, x0 = 50, x1 = 150, py = (c: number) => bot - ((bot - top - 14) * c) / max;
  let b = `<path d="M${x1} 70 C${x1 + 52} 70 ${x1 + 52} 190 ${x1} 190" fill="none" stroke="${INK}" stroke-width="7"/>`;
  b += `<rect x="${x0}" y="${f1(py(level))}" width="${x1 - x0}" height="${f1(bot - py(level))}" fill="#9cc7f0"/>`;
  b += `<path d="M${x0} ${top} L${x0} ${bot} L${x1} ${bot} L${x1} ${top}" fill="none" stroke="${INK}" stroke-width="3"/>`;
  b += `<path d="M${x0 - 6} ${top} L${x0} ${top + 8}" stroke="${INK}" stroke-width="3"/>`;
  for (let h = 1; h <= 2 * max; h++) {
    const y = py(h / 2), whole = h % 2 === 0;
    b += `<line x1="${x0}" y1="${f1(y)}" x2="${x0 + (whole ? 30 : 18)}" y2="${f1(y)}" stroke="${INK}" stroke-width="${whole ? 2.2 : 1.4}"/>`;
    if (whole) b += text(x0 + 36, y + 5, `${h / 2} c`, { size: 14, anchor: "start", weight: "700" });
    else b += text(x0 + 22, y + 5, "½", { size: 13, anchor: "start" });
  }
  b += text(W / 2, H - 8, "cups", { size: 13 });
  return svgDoc(W, H, b);
}

// ================================================================ thermometers
export interface Thermo { unit: "F" | "C"; min: number; max: number; major: number; minor: number; value: number; caption?: string }
/** One or two thermometers side by side, each with its scale and a red column at its value. */
export function thermoPicture(ts: Thermo[]): string {
  const cw = 150, W = cw * ts.length + 10, H = 320, top = 44, bot = 262;
  let b = "";
  ts.forEach((t, i) => {
    const cx = 10 + i * cw + 60, py = (v: number) => bot - ((bot - top) * (v - t.min)) / (t.max - t.min);
    b += text(cx, 22, `°${t.unit}`, { size: 16, weight: "700" });
    b += `<rect x="${cx - 9}" y="${top - 10}" width="18" height="${bot - top + 22}" rx="9" fill="#fff" stroke="${INK}" stroke-width="2"/>`;
    b += `<circle cx="${cx}" cy="${bot + 22}" r="16" fill="${RED}" stroke="${INK}" stroke-width="2"/>`;
    b += `<rect x="${cx - 4.5}" y="${f1(py(t.value))}" width="9" height="${f1(bot + 10 - py(t.value))}" fill="${RED}"/>`;
    for (let v = t.min; v <= t.max; v += t.minor) {
      const y = py(v), major = v % t.major === 0, mid = !major && (2 * v) % t.major === 0;
      b += `<line x1="${cx + 9}" y1="${f1(y)}" x2="${cx + (major ? 24 : mid ? 20 : 15)}" y2="${f1(y)}" stroke="${INK}" stroke-width="${major ? 1.8 : 1}"/>`;
      if (major) b += text(cx + 28, y + 4.5, String(v), { size: 13, anchor: "start" });
    }
    if (t.caption) b += text(cx + 10, H - 4, t.caption, { size: 13, weight: "600" });
  });
  return svgDoc(W, H, b, ts.length > 1);
}

// ================================================================ grid figures
export type Cell = [number, number];
export interface Fig { cells: Cell[]; dx?: number; dy?: number; color?: string; label?: string }
/** Figures made of grid squares on a cols × rows grid, with an optional dashed line (grid units). */
export function gridPicture(o: { cols: number; rows: number; cell: number; figs: Fig[]; line?: [number, number, number, number]; wide?: boolean }): string {
  const m = 6, W = o.cols * o.cell + 2 * m, lab = o.figs.some((f) => f.label) ? 20 : 0, H = o.rows * o.cell + 2 * m + lab;
  const X = (x: number) => m + x * o.cell, Y = (y: number) => m + lab + y * o.cell;
  let b = "";
  for (let i = 0; i <= o.cols; i++) b += `<line x1="${X(i)}" y1="${Y(0)}" x2="${X(i)}" y2="${Y(o.rows)}" stroke="${GRID}" stroke-width="0.8"/>`;
  for (let j = 0; j <= o.rows; j++) b += `<line x1="${X(0)}" y1="${Y(j)}" x2="${X(o.cols)}" y2="${Y(j)}" stroke="${GRID}" stroke-width="0.8"/>`;
  for (const f of o.figs) {
    const dx = f.dx ?? 0, dy = f.dy ?? 0, has = new Set(f.cells.map(([x, y]) => `${x},${y}`));
    for (const [x, y] of f.cells) b += `<rect x="${X(x + dx)}" y="${Y(y + dy)}" width="${o.cell}" height="${o.cell}" fill="${f.color ?? BLUE}" fill-opacity="0.75"/>`;
    for (const [x, y] of f.cells) {
      const e = (nx: number, ny: number, x1: number, y1: number, x2: number, y2: number) => has.has(`${nx},${ny}`) ? "" :
        `<line x1="${X(x1 + dx)}" y1="${Y(y1 + dy)}" x2="${X(x2 + dx)}" y2="${Y(y2 + dy)}" stroke="${INK}" stroke-width="2.2" stroke-linecap="square"/>`;
      b += e(x, y - 1, x, y, x + 1, y) + e(x, y + 1, x, y + 1, x + 1, y + 1) + e(x - 1, y, x, y, x, y + 1) + e(x + 1, y, x + 1, y, x + 1, y + 1);
    }
    if (f.label) {
      const xs = f.cells.map(([x]) => x);
      b += text(X(dx + (Math.min(...xs) + Math.max(...xs) + 1) / 2), 16, f.label, { size: 14, weight: "700" });
    }
  }
  if (o.line) {
    const [x1, y1, x2, y2] = o.line;
    b += `<line x1="${f1(X(x1))}" y1="${f1(Y(y1))}" x2="${f1(X(x2))}" y2="${f1(Y(y2))}" stroke="${RED}" stroke-width="2.6" stroke-dasharray="7 5"/>`;
  }
  return svgDoc(W, H, b, o.wide);
}
export const FIG_COLORS = [BLUE, GREEN, ORANGE, "#8e5cc7", "#d4497a"];
export { PALE, YELLOW, GREEN, ORANGE, BLUE, RED };
