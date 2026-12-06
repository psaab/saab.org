// Shared helpers and pictures for Grade 3 Book A, chapters 6–9
// (booka-a6.ts … booka-a9.ts): number formatting, the typed / multiple
// choice answer builders, column multiplication in LaTeX, and parametric
// SVG pictures (dot arrays, equal groups, number-line jumps, odd/even rows,
// bar models). Everything is generated; nothing is copied from a textbook.
import { pick, shuffle, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import type { AnswerMode } from "../../suite";
import { mc } from "../elementary/common";
import { svgDoc, text, f1, INK, RED, YELLOW, BLUE, GREEN, ORANGE, PALE, GRID } from "./svg";

// ---------------------------------------------------------------- numbers
/** A whole number in LaTeX with a thousands comma: 1236 -> 1{,}236. */
export const N = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "{,}");
/** The same in plain text: 1,236. */
export const Nt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
/** A number as inline math. */
export const M = (n: number) => `$${N(n)}$`;
/** Dollars in text (currency stays outside math): \$1,236. */
export const D = (n: number) => `\\$${Nt(n)}`;
export const plural = (n: number, one: string, many = one + "s") => (n === 1 ? one : many);

export const NAMES = ["Maya", "Leo", "Ava", "Noah", "Zoe", "Omar", "Lily", "Ben", "Ivy", "Sam", "Ana", "Kai", "Ella", "Raj", "Mia", "Theo", "Rosa", "Finn", "Nina", "Jack", "Hana", "Luis"];
export const name = (r: Rng) => pick(r, NAMES);
export const names = (r: Rng, k: number) => shuffle(r, NAMES).slice(0, k);

// ---------------------------------------------------------------- answers
export type Base = { prompt: string; solution: string; hint?: string; image?: string; html?: boolean };
export interface AskOpts { unit?: string; orig?: "typed" | "mc"; step?: number; fmt?: (v: number) => string; label?: string }
/** A numeric question: typed (one box) or multiple choice from misconception distractors (then near misses). */
export function ask(r: Rng, mode: AnswerMode, base: Base, ans: number, wrong: number[], o: AskOpts = {}): Problem {
  const fmt = o.fmt ?? M;
  const typed = mode === "typed" || (mode === "original" && (o.orig ?? "typed") === "typed");
  if (typed) return { ...base, answer: ans, tolerance: 0, unit: o.unit, answerLabel: o.label ?? fmt(ans) };
  const right = fmt(ans), seen = new Set([right]), ds: string[] = [];
  const step = o.step ?? (ans >= 1000 ? 100 : ans >= 100 ? 10 : 1);
  for (const w of [...wrong, ans + step, ans - step, ans + 2 * step, ans + 3 * step, ans + 4 * step]) {
    if (ds.length >= 3) break;
    if (!Number.isInteger(w) || w < 0) continue;
    const s = fmt(w);
    if (!seen.has(s)) { seen.add(s); ds.push(s); }
  }
  return { ...base, ...mc(r, right, ds) };
}
/** Multiple choice among fixed strings (2–4 wrong ones; duplicates dropped). */
export function choose(r: Rng, base: Base, right: string, wrong: string[]): Problem {
  const ws = [...new Set(wrong.filter((w) => w !== right))].slice(0, 4);
  return { ...base, ...mc(r, right, ws) };
}
/** Several numbers at once: typed in labelled boxes, or multiple choice among whole answers. */
export function askFields(r: Rng, mode: AnswerMode, base: Base, fields: { label: string; answer: number }[], fmt: (vals: number[]) => string, wrong: number[][], orig: "typed" | "mc" = "typed"): Problem {
  const right = fmt(fields.map((f) => f.answer));
  const typed = mode === "typed" || (mode === "original" && orig === "typed");
  if (typed) return { ...base, fields: fields.map((f) => ({ ...f, tolerance: 0 })), answerLabel: right };
  const seen = new Set([right]), ds: string[] = [];
  for (const w of wrong) {
    if (ds.length >= 3) break;
    if (w.some((x) => !Number.isInteger(x) || x < 0)) continue;
    const s = fmt(w);
    if (!seen.has(s)) { seen.add(s); ds.push(s); }
  }
  return { ...base, ...mc(r, right, ds) };
}
/** Quotient and remainder: two boxes, or choices like "12 R 3". */
export function askQR(r: Rng, mode: AnswerMode, base: Base, q: number, rem: number, wrong: [number, number][], labels: [string, string] = ["quotient", "remainder"]): Problem {
  const fmt = ([a, b]: number[]) => `$${N(a)}\\text{ R }${b}$`;
  const extra: [number, number][] = [[q + 1, rem], [q, rem + 1], [q - 1, rem], [q + 2, rem]];
  return askFields(r, mode, base, [{ label: labels[0], answer: q }, { label: labels[1], answer: rem }], fmt, [...wrong, ...extra]);
}

// ---------------------------------------------------------------- column working
/** One digit cell: a digit, a lettered box (A–F) or "?" for an empty box. */
const cell = (c: string) => (/[A-F]/.test(c) ? `\\boxed{\\text{${c}}}` : c === "?" ? "\\square" : c === " " ? "" : c);
/**
 * Column multiplication as a LaTeX array (no $$): the number, "× multiplier",
 * a rule, then the product if given. `carry` (same width as the number, spaces
 * for none) is shown small above it. Cells may be letters (boxed unknowns).
 */
export function colMul(top: string, mul: string, prod?: string, carry?: string): string {
  const W = Math.max(top.length, mul.length + 1, prod?.length ?? 0) + 1;
  const row = (s: string, op = "") => {
    const cells = Array(W).fill("");
    if (op) cells[0] = op;
    s.split("").forEach((c, i) => { cells[W - s.length + i] = cell(c); });
    return cells.join(" & ");
  };
  const rows: string[] = [];
  if (carry && carry.trim()) {
    const cells = Array(W).fill("");
    carry.split("").forEach((c, i) => { if (c !== " ") cells[W - carry.length + i] = `{\\scriptsize\\color{${RED}}${c}}`; });
    rows.push(cells.join(" & "));
  }
  rows.push(row(top), row(mul, "\\times"), "\\hline " + (prod ? row(prod) : Array(W).fill("").join(" & ")));
  return `\\begin{array}{${"c".repeat(W)}}${rows.join(" \\\\ ")}\\end{array}`;
}
/** The carry digits of top × d (string aligned with top: the carry written above each digit). */
export function carries(top: number, d: number): string {
  const ds = String(top).split("").map(Number), out = Array(ds.length).fill(" ");
  let c = 0;
  for (let i = ds.length - 1; i >= 0; i--) {
    const v = ds[i] * d + c; c = Math.floor(v / 10);
    if (i > 0 && c > 0) out[i - 1] = String(c);
  }
  return out.join("");
}
const PLACE = ["ones", "tens", "hundreds", "thousands"];
/** "1 ten", "3 tens", "1 one". */
export const place = (n: number, i: number) => (n === 1 ? ["one", "ten", "hundred", "thousand"][i] : PLACE[i]);
/** Step-by-step words for top × d in columns (multiply each place, regroup). */
export function mulSteps(top: number, d: number): string[] {
  const ds = String(top).split("").map(Number).reverse(), steps: string[] = [];
  let c = 0;
  ds.forEach((x, i) => {
    const v = x * d + c, last = i === ds.length - 1;
    let s = `Multiply the ${PLACE[i]}: $${x} \\times ${d} = ${x * d}$${c ? `, add the regrouped $${c}$: $${x * d} + ${c} = ${v}$` : ""}.`;
    if (!last && v >= 10) s += ` That is $${v}$ ${PLACE[i]} $= ${Math.floor(v / 10)}$ ${place(Math.floor(v / 10), i + 1)} $${v % 10}$ ${place(v % 10, i)}: write $${v % 10}$ and regroup $${Math.floor(v / 10)}$.`;
    else if (!last) s += ` Write $${v}$.`;
    else s += ` Write $${v}$.`;
    steps.push(s);
    c = Math.floor(v / 10);
  });
  return steps;
}
/** "Forgot to add the regrouped digit": each place's ones digit only, the last place written whole. */
export function noCarry(top: number, d: number): number {
  const ds = String(top).split("").map(Number);
  return Number(ds.map((x, i) => (i === 0 ? String(x * d) : String((x * d) % 10))).join(""));
}
/** "Wrote every partial product whole, no regrouping": 48 × 3 -> 12|24 = 1224. */
export const glued = (top: number, d: number) => Number(String(top).split("").map((x) => String(+x * d)).join(""));

// ================================================================ pictures
const DOTS = [RED, BLUE, GREEN, ORANGE, "#8e44ad", "#c0392b"];
export const dotColor = (r: Rng) => pick(r, DOTS);

/** An R × C array of dots; `hole` (rows r0…r0+h−1, cols c0…c0+w−1) is left empty (drawn as a faint dashed box). */
export function dotArray(R: number, C: number, color: string, hole?: { r0: number; c0: number; h: number; w: number }): string {
  const s = 28, pad = 18, W = C * s + 2 * pad, H = R * s + 2 * pad;
  let b = "";
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
    if (hole && i >= hole.r0 && i < hole.r0 + hole.h && j >= hole.c0 && j < hole.c0 + hole.w) continue;
    b += `<circle cx="${pad + s * j + s / 2}" cy="${pad + s * i + s / 2}" r="9" fill="${color}" stroke="${INK}" stroke-width="1"/>`;
  }
  if (hole) b += `<rect x="${pad + s * hole.c0 + 3}" y="${pad + s * hole.r0 + 3}" width="${s * hole.w - 6}" height="${s * hole.h - 6}" fill="none" stroke="${GRID}" stroke-width="1.5" stroke-dasharray="4 4" rx="4"/>`;
  return svgDoc(W, H, b);
}

/** Equal groups: g rings of `each` dots (5 rings a row), plus `left` loose dots underneath. */
export function groupsPic(g: number, each: number, color: string, left = 0): string {
  const per = Math.min(5, g), rows = Math.ceil(g / 5), cw = 78, W = Math.max(per * cw + 20, left ? left * 22 + 120 : 0), H = rows * cw + 20 + (left ? 56 : 0);
  let b = "";
  for (let i = 0; i < g; i++) {
    const cx = 10 + cw * (i % 5) + cw / 2, cy = 10 + cw * Math.floor(i / 5) + cw / 2;
    b += `<circle cx="${cx}" cy="${cy}" r="35" fill="${PALE}" stroke="${INK}" stroke-width="2"/>`;
    const cols = each <= 4 ? 2 : 3, rws = Math.ceil(each / cols);
    for (let k = 0; k < each; k++) {
      const rr = Math.floor(k / cols), cc = k % cols, inRow = Math.min(cols, each - rr * cols);
      b += `<circle cx="${f1(cx + (cc - (inRow - 1) / 2) * 15)}" cy="${f1(cy + (rr - (rws - 1) / 2) * 15)}" r="6" fill="${color}" stroke="${INK}" stroke-width="0.8"/>`;
    }
  }
  if (left) {
    const y = 10 + rows * cw + 26;
    b += text(10, y + 5, "left over:", { size: 14, anchor: "start" });
    for (let k = 0; k < left; k++) b += `<circle cx="${92 + k * 22}" cy="${y}" r="7" fill="${color}" stroke="${INK}" stroke-width="0.8"/>`;
  }
  return svgDoc(W, H, b);
}

/** Skip counting on a number line: n jumps of `step` from 0 (labels at 0 and step; the landing marked "?" or labelled). */
export function jumpsLine(step: number, n: number, showEnd = false): string {
  const W = 400, X0 = 24, X1 = 376, ticks = n + 1, u = (X1 - X0) / ticks, y = 96;
  let b = `<line x1="${X0 - 8}" y1="${y}" x2="${X1 + 10}" y2="${y}" stroke="${INK}" stroke-width="2"/><path d="M${X1 + 10} ${y - 5} L${X1 + 18} ${y} L${X1 + 10} ${y + 5}Z" fill="${INK}"/>`;
  for (let k = 0; k <= ticks; k++) {
    const x = X0 + k * u;
    b += `<line x1="${f1(x)}" y1="${y - 7}" x2="${f1(x)}" y2="${y + 7}" stroke="${INK}" stroke-width="2"/>`;
    if (k === 0) b += text(x, y + 26, "0", { size: 14 });
    if (k === 1) b += text(x, y + 26, String(step), { size: 14 });
    if (k === n && n > 1) b += text(x, y + 26, showEnd ? String(step * n) : "?", { size: 15, weight: "700", fill: showEnd ? INK : RED });
  }
  for (let k = 0; k < n; k++) {
    const xa = X0 + k * u, xb = xa + u, h = Math.min(46, u * 0.8);
    b += `<path d="M${f1(xa)} ${y - 4} Q${f1((xa + xb) / 2)} ${f1(y - 4 - h * 1.3)} ${f1(xb)} ${y - 4}" fill="none" stroke="${BLUE}" stroke-width="2"/>`;
    b += `<path d="M${f1(xb - 6)} ${y - 11} L${f1(xb)} ${y - 4} L${f1(xb - 8)} ${y - 3}" fill="none" stroke="${BLUE}" stroke-width="2"/>`;
    if (u >= 26) b += text((xa + xb) / 2, y - 10 - h * 0.7, `+${step}`, { size: u >= 34 ? 12 : 10, fill: BLUE });
  }
  return svgDoc(W, 140, b);
}

/** n counters in two rows (top row gets the extra one), for odd and even. */
export function twoRows(n: number, color: string): string {
  const cols = Math.ceil(n / 2), s = 24, W = cols * s + 30, H = 2 * s + 30;
  let b = "";
  for (let k = 0; k < n; k++) {
    const row = k < cols ? 0 : 1, col = row ? k - cols : k;
    b += `<circle cx="${15 + s * col + s / 2}" cy="${15 + s * row + s / 2}" r="9" fill="${color}" stroke="${INK}" stroke-width="1"/>`;
  }
  return svgDoc(Math.max(W, 80), H, b);
}

/** n counters scattered on a grid (rows of up to 10, some gaps closed up), for counting. */
export function counters(n: number, color: string): string {
  const per = 10, rows = Math.ceil(n / per), s = 26, W = per * s + 20, H = rows * s + 20;
  let b = "";
  for (let k = 0; k < n; k++) b += `<circle cx="${10 + s * (k % per) + s / 2}" cy="${10 + s * Math.floor(k / per) + s / 2}" r="9" fill="${color}" stroke="${INK}" stroke-width="1"/>`;
  return svgDoc(W, H, b);
}

// ---------------------------------------------------------------- bar models
/** A piece of a bar: `w` units long, an optional label inside, a colour, dashed outline for "unknown/extra". */
export interface Seg { w: number; label?: string; fill?: string; dashed?: boolean }
/** One bar: a name on the left, its pieces, an optional brace label over (first bar) or under (others) it. */
export interface Bar { name: string; segs: Seg[]; brace?: string; braceTo?: number }
export const BAR_FILLS = [YELLOW, "#bfe3c9", "#bcd3f5", "#f7c6c0"];
/**
 * Bar models drawn to scale (units the same length in every bar). `total` puts
 * a brace on the right spanning every bar (the "in all" label). At most 4 bars.
 */
export function barModel(bars: Bar[], o: { total?: string } = {}): string {
  const X = 92, BW = o.total ? 240 : 290, maxU = Math.max(...bars.map((b) => b.segs.reduce((s, g) => s + g.w, 0)));
  const u = BW / maxU, pitch = 76, H0 = 34;
  let b = "", y = 36;
  const W = o.total ? 420 : 400;
  bars.forEach((bar, i) => {
    b += text(X - 8, y + 20, bar.name, { size: 13, anchor: "end", weight: "600" });
    let x = X;
    for (const s of bar.segs) {
      const w = s.w * u;
      b += `<rect x="${f1(x)}" y="${y}" width="${f1(w)}" height="${H0 - 4}" fill="${s.dashed ? "#fff" : s.fill ?? BAR_FILLS[i % 4]}" stroke="${INK}" stroke-width="${s.dashed ? 1.5 : 2}"${s.dashed ? ' stroke-dasharray="5 4"' : ""}/>`;
      const tw = (s.label?.length ?? 0) * 7.5 + 6, last = s === bar.segs[bar.segs.length - 1];
      if (s.label && (tw <= w || !last)) b += text(x + w / 2, y + 20, s.label, { size: w < 34 ? 11 : 13, weight: "600" });
      else if (s.label) b += text(x + w + 6, y + 20, s.label, { size: 13, weight: "600", anchor: "start" }); // too narrow: label beside the bar
      x += w;
    }
    if (bar.brace) {
      const end = X + (bar.braceTo ?? bar.segs.reduce((s, g) => s + g.w, 0)) * u, up = i === 0;
      b += brace(X, end, up ? y - 3 : y + H0, up);
      b += text((X + end) / 2, up ? y - 19 : y + H0 + 26, bar.brace, { size: 13, weight: "700", fill: bar.brace.includes("?") ? RED : INK });
    }
    y += pitch;
  });
  if (o.total) {
    const xr = X + maxU * u + 8, ya = 36, yb = 36 + pitch * (bars.length - 1) + H0 - 4;
    b += vbrace(xr, ya, yb) + text(xr + 18, (ya + yb) / 2 + 5, o.total, { size: 13, weight: "700", anchor: "start", fill: o.total.includes("?") ? RED : INK });
  }
  const lastBrace = bars.length > 1 && !!bars[bars.length - 1].brace;
  return svgDoc(W, Math.min(320, 36 + pitch * (bars.length - 1) + H0 + (lastBrace ? 40 : 14)), b, true);
}
function brace(xa: number, xb: number, y: number, up: boolean): string {
  const d = up ? -7 : 7, m = (xa + xb) / 2, r = Math.min(8, (xb - xa) / 4);
  return `<path d="M${f1(xa)} ${y} Q${f1(xa)} ${y + d} ${f1(xa + r)} ${y + d} L${f1(m - 5)} ${y + d} Q${f1(m)} ${y + d} ${f1(m)} ${y + 2 * d} Q${f1(m)} ${y + d} ${f1(m + 5)} ${y + d} L${f1(xb - r)} ${y + d} Q${f1(xb)} ${y + d} ${f1(xb)} ${y}" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
}
function vbrace(x: number, ya: number, yb: number): string {
  const m = (ya + yb) / 2;
  return `<path d="M${x} ${ya} Q${x + 7} ${ya} ${x + 7} ${ya + 8} L${x + 7} ${f1(m - 5)} Q${x + 7} ${f1(m)} ${x + 14} ${f1(m)} Q${x + 7} ${f1(m)} ${x + 7} ${f1(m + 5)} L${x + 7} ${yb - 8} Q${x + 7} ${yb} ${x} ${yb}" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
}
/** n equal units in one bar, each labelled `unit`, the brace labelled `total`. */
export const unitsBar = (nm: string, n: number, unit: string, total: string) =>
  barModel([{ name: nm, segs: Array.from({ length: n }, () => ({ w: 1, label: unit })), brace: total }]);
/** Comparison with a difference: bar A one unit, bar B m units, the brace under B covering units 2…m. */
export function compareDiff(a: string, b: string, m: number, unit: string | undefined, diff: string, aLabel?: string): string {
  const X = 92, u = 290 / m, H0 = 34;
  let s = "";
  const y1 = 36, y2 = 112;
  s += text(X - 8, y1 + 20, a, { size: 13, anchor: "end", weight: "600" }) + text(X - 8, y2 + 20, b, { size: 13, anchor: "end", weight: "600" });
  s += `<rect x="${X}" y="${y1}" width="${f1(u)}" height="${H0 - 4}" fill="${YELLOW}" stroke="${INK}" stroke-width="2"/>`;
  if (unit) s += text(X + u / 2, y1 + 20, unit, { size: 13, weight: "600" });
  if (aLabel) s += brace(X, X + u, y1 - 3, true) + text(X + u / 2, y1 - 19, aLabel, { size: 13, weight: "700" });
  for (let i = 0; i < m; i++) {
    s += `<rect x="${f1(X + i * u)}" y="${y2}" width="${f1(u)}" height="${H0 - 4}" fill="${i ? "#bfe3c9" : "#e9f6ec"}" stroke="${INK}" stroke-width="2"/>`;
    if (unit) s += text(X + i * u + u / 2, y2 + 20, unit, { size: u < 34 ? 11 : 13, weight: "600" });
  }
  s += `<line x1="${f1(X + u)}" y1="${y1 + H0 - 4}" x2="${f1(X + u)}" y2="${y2}" stroke="${GRID}" stroke-width="1.5" stroke-dasharray="4 4"/>`;
  s += brace(X + u, X + m * u, y2 + H0, false) + text(X + u + ((m - 1) * u) / 2, y2 + H0 + 26, diff, { size: 13, weight: "700", fill: diff.includes("?") ? RED : INK });
  return svgDoc(400, 196, s, true);
}
