// Shared helpers and pictures for Grade 3 Book A (chapters A1–A5): number
// formatting, typed / multiple-choice answers with misconception
// distractors, column layouts in LaTeX, base-ten blocks, rounding number
// lines and bar models. Pictures are parametric SVG on white (see svg.ts).
import { pick, shuffle, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import type { AnswerMode } from "../../suite";
import { mc } from "../elementary/common";
import { svgDoc, text, f1, INK, YELLOW, BLUE, GREEN, ORANGE, PALE, GRID, RED } from "./svg";

// ---------------------------------------------------------------- numbers
/** A whole number in LaTeX with a thousands comma: 4562 -> 4{,}562. */
export const N = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "{,}");
/** The same in plain text: 4,562. */
export const Nt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
/** $4{,}562$ */
export const M = (n: number) => `$${N(n)}$`;
/** Dollars: \$1{,}250 (inside $…$ math). */
export const D = (n: number) => `\\$${N(n)}`;
export const digits = (n: number) => String(n).split("").map(Number);
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const PLACES = ["ones", "tens", "hundreds", "thousands"] as const;
export const PLACE_VALUE = [1, 10, 100, 1000];

const ONES = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const under100 = (n: number) => n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "");
/** 4062 -> "four thousand, sixty-two" (US style, no "and"). */
export function words(n: number): string {
  if (n === 0) return "zero";
  const th = Math.floor(n / 1000), h = Math.floor((n % 1000) / 100), rest = n % 100, out: string[] = [];
  if (th) out.push(`${under100(th)} thousand`);
  const low: string[] = [];
  if (h) low.push(`${ONES[h]} hundred`);
  if (rest) low.push(under100(rest));
  if (low.length) out.push(low.join(" "));
  return out.join(", ");
}

// ---------------------------------------------------------------- names
const NAMES = ["Maya", "Leo", "Ava", "Noah", "Zoe", "Omar", "Lily", "Ben", "Ivy", "Sam", "Ana", "Kai", "Ella", "Raj", "Mia", "Theo", "Rosa", "Finn", "Nina", "Jack", "Priya", "Luis", "Hana", "Eli"];
export const name = (r: Rng) => pick(r, NAMES);
export const names = (r: Rng, k: number) => shuffle(r, NAMES).slice(0, k);

// ---------------------------------------------------------------- answers
export type Base = { prompt: string; solution: string; hint?: string; image?: string };
/** A whole-number question: typed (accepts 4562 and 4,562) or multiple choice from misconception distractors.
 *  `orig` = the format in "original" mode (default typed). */
export function ask(r: Rng, mode: AnswerMode, base: Base, ans: number, wrong: number[], o: { orig?: "typed" | "mc"; unit?: string; fmt?: (v: number) => string } = {}): Problem {
  const fmt = o.fmt ?? M;
  const typed = mode === "typed" || (mode === "original" && (o.orig ?? "typed") === "typed");
  if (typed) return { ...base, answer: ans, unit: o.unit, answerLabel: fmt(ans) + (o.unit ? ` ${o.unit}` : "") };
  const step = ans >= 1000 ? 100 : ans >= 100 ? 10 : 1;
  const seen = new Set([ans]), ds: number[] = [];
  for (const w of [...wrong, ans + step, ans - step, ans + 2 * step, ans + 10 * step]) {
    if (ds.length >= 3) break;
    if (!Number.isInteger(w) || w < 0 || seen.has(w)) continue;
    seen.add(w); ds.push(w);
  }
  const u = o.unit ? ` ${o.unit}` : "";
  return { ...base, ...mc(r, fmt(ans) + u, ds.map((d) => fmt(d) + u)) };
}
/** Multiple choice among fixed strings (the same in every mode). Keeps at most 4 distractors. */
export function choose(r: Rng, base: Base, right: string, wrong: string[]): Problem {
  const seen = new Set([right]), ds: string[] = [];
  for (const w of wrong) if (!seen.has(w) && ds.length < 4) { seen.add(w); ds.push(w); }
  return { ...base, ...mc(r, right, ds) };
}
/** Several typed digits / numbers (missing-digit puzzles); in "mc" mode the combinations become choices. */
export function askFields(r: Rng, mode: AnswerMode, base: Base, fields: { label: string; answer: number }[], wrongCombos: number[][]): Problem {
  if (mode !== "mc") return { ...base, fields, answerLabel: fields.map((f) => `${f.label} = ${f.answer}`).join(", ") };
  const show = (vals: number[]) => fields.map((f, i) => `${f.label} = ${vals[i]}`).join("; ");
  const right = show(fields.map((f) => f.answer)), seen = new Set([right]), ds: string[] = [];
  const more = [...wrongCombos];
  for (let j = 0; j < 12; j++) more.push(fields.map((f, i) => (f.answer + (i === j % fields.length ? 1 + (j % 3) : 0)) % 10));
  for (const c of more) { const s = show(c); if (!seen.has(s) && ds.length < 3) { seen.add(s); ds.push(s); } }
  return { ...base, ...mc(r, right, ds) };
}

// ---------------------------------------------------------------- column layouts
/** A cell of a column layout: a digit, a letter (an unknown digit), "?…" (an unknown shown as a box) or "" (blank). */
export type Cell = number | string;
const cellTex = (c: Cell) => typeof c === "string" && c.startsWith("?") ? "\\square" : c === "" ? "" : String(c);
/** Column addition/subtraction in LaTeX ($$…$$, one digit per column):
 *  rows[0] on top, rows[1] with the sign, then a line and the answer row (blank cells = unknown). */
export function columnTex(top: Cell[], bottom: Cell[], result: Cell[] | null, op: "+" | "-"): string {
  const w = Math.max(top.length, bottom.length, result?.length ?? 0);
  const pad = (c: Cell[]) => [...Array(w - c.length).fill(""), ...c].map(cellTex).join(" & ");
  const res = result ? pad(result) : Array(w).fill("").join(" & ");
  return `$$\\begin{array}{c${"c".repeat(w)}} & ${pad(top)} \\\\ ${op === "+" ? "+" : "-"} & ${pad(bottom)} \\\\ \\hline & ${res} \\end{array}$$`;
}
/** Every way to fill the unknowns (letters / "?…" boxes) so that top op bottom = result, with no leading
 *  zeros; with `distinct`, different unknowns are different digits (letter puzzles). */
export function solveColumn(top: Cell[], bottom: Cell[], result: Cell[], op: "+" | "-", distinct = false): Record<string, number>[] {
  const syms = [...new Set([...top, ...bottom, ...result].filter((c): c is string => typeof c === "string" && c !== ""))];
  const out: Record<string, number>[] = [], val: Record<string, number> = {};
  const num = (row: Cell[]) => { let v = 0; for (const c of row) v = v * 10 + (typeof c === "number" ? c : val[c]); return v; };
  const leadOk = (row: Cell[]) => row.length < 2 || (typeof row[0] === "number" ? row[0] : val[row[0]]) !== 0;
  const go = (i: number) => {
    if (i === syms.length) {
      if (!leadOk(top) || !leadOk(bottom) || !leadOk(result)) return;
      if (op === "+" ? num(top) + num(bottom) === num(result) : num(top) - num(bottom) === num(result)) out.push({ ...val });
      return;
    }
    for (let d = 0; d <= 9; d++) {
      if (distinct && syms.slice(0, i).some((s) => val[s] === d)) continue;
      val[syms[i]] = d; go(i + 1);
    }
  };
  go(0);
  return out;
}
/** Column layout of two whole numbers (answer row empty). */
export const columnOf = (a: number, b: number, op: "+" | "-") => columnTex(digits(a), digits(b), null, op);

// ---------------------------------------------------------------- base-ten blocks
const CUBE = "#7fb2ff", FLAT = "#ffd84d", ROD = "#8fd19e", UNIT = "#f6a46b";
function cube(x: number, y: number, s: number) {
  const d = s * 0.35;
  let g = `<path d="M${f1(x)} ${f1(y + d)} L${f1(x + d)} ${f1(y)} L${f1(x + s + d)} ${f1(y)} L${f1(x + s)} ${f1(y + d)} Z" fill="#b9d4ff" stroke="${INK}" stroke-width="1.2"/>`;
  g += `<path d="M${f1(x + s)} ${f1(y + d)} L${f1(x + s + d)} ${f1(y)} L${f1(x + s + d)} ${f1(y + s)} L${f1(x + s)} ${f1(y + s + d)} Z" fill="#5f93e0" stroke="${INK}" stroke-width="1.2"/>`;
  g += `<rect x="${f1(x)}" y="${f1(y + d)}" width="${s}" height="${s}" fill="${CUBE}" stroke="${INK}" stroke-width="1.2"/>`;
  for (let i = 1; i < 10; i++) g += `<line x1="${f1(x + (i * s) / 10)}" y1="${f1(y + d)}" x2="${f1(x + (i * s) / 10)}" y2="${f1(y + d + s)}" stroke="${INK}" stroke-width="0.3"/><line x1="${f1(x)}" y1="${f1(y + d + (i * s) / 10)}" x2="${f1(x + s)}" y2="${f1(y + d + (i * s) / 10)}" stroke="${INK}" stroke-width="0.3"/>`;
  return g;
}
function flat(x: number, y: number, s: number) {
  let g = `<rect x="${f1(x)}" y="${f1(y)}" width="${s}" height="${s}" fill="${FLAT}" stroke="${INK}" stroke-width="1.2"/>`;
  for (let i = 1; i < 10; i++) g += `<line x1="${f1(x + (i * s) / 10)}" y1="${f1(y)}" x2="${f1(x + (i * s) / 10)}" y2="${f1(y + s)}" stroke="${INK}" stroke-width="0.4"/><line x1="${f1(x)}" y1="${f1(y + (i * s) / 10)}" x2="${f1(x + s)}" y2="${f1(y + (i * s) / 10)}" stroke="${INK}" stroke-width="0.4"/>`;
  return g;
}
function rod(x: number, y: number, s: number, w: number) {
  const u = s / 10;
  let g = `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${s}" fill="${ROD}" stroke="${INK}" stroke-width="1"/>`;
  for (let i = 1; i < 10; i++) g += `<line x1="${f1(x)}" y1="${f1(y + i * u)}" x2="${f1(x + w)}" y2="${f1(y + i * u)}" stroke="${INK}" stroke-width="0.4"/>`;
  return g;
}
const unit = (x: number, y: number, u: number) => `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(u)}" height="${f1(u)}" fill="${UNIT}" stroke="${INK}" stroke-width="1"/>`;
/** Base-ten blocks for th thousands, h hundreds, t tens and o ones (each 0–9; t up to 14 for regrouping). */
export function baseTenPicture(th: number, h: number, t: number, o: number): string {
  const S = 40, U = 6, top = 14, CW = S + S * 0.35 + 6;
  let b = "", x = 12;
  if (th) { for (let i = 0; i < th; i++) b += cube(x + (i % 3) * CW, top + Math.floor(i / 3) * (S + 20), S); x += Math.min(th, 3) * CW + 8; }
  if (h) { for (let i = 0; i < h; i++) b += flat(x + (i % 3) * (S + 6), top + 14 + Math.floor(i / 3) * (S + 6), S); x += Math.min(h, 3) * (S + 6) + 8; }
  if (t) { for (let i = 0; i < t; i++) b += rod(x + (i % 5) * (U + 5), top + 14 + Math.floor(i / 5) * (S + 8), S, U); x += Math.min(t, 5) * (U + 5) + 10; }
  if (o) { for (let i = 0; i < o; i++) b += unit(x + (i % 3) * (U + 4), top + 14 + Math.floor(i / 3) * (U + 4), U); x += Math.min(o, 3) * (U + 4); }
  const rows = Math.max(Math.ceil(th / 3), Math.ceil(h / 3), Math.ceil(t / 5), 1);
  const H = top + 14 + rows * (S + 20) + 30, W = Math.min(420, Math.max(300, Math.ceil(x) + 12));
  const ky = H - 20;
  b += cube(12, ky - 8, 12) + text(34, ky + 6, "= 1,000", { size: 12, anchor: "start" });
  b += flat(100, ky - 6, 13) + text(118, ky + 6, "= 100", { size: 12, anchor: "start" });
  b += rod(176, ky - 9, 18, 4) + text(186, ky + 6, "= 10", { size: 12, anchor: "start" });
  b += unit(232, ky, 6) + text(244, ky + 6, "= 1", { size: 12, anchor: "start" });
  return svgDoc(W, H, b, true);
}

// ---------------------------------------------------------------- number lines
/** A number line from lo to hi with `ticks` intervals, a dot at v (labelled), ends and middle labelled. */
export function numberLinePicture(lo: number, hi: number, ticks: number, v: number | null, o: { labelAll?: boolean; mark?: number[] } = {}): string {
  const W = 420, X0 = 30, X1 = 390, Y = 70, pos = (x: number) => X0 + ((x - lo) / (hi - lo)) * (X1 - X0);
  let b = `<line x1="${X0 - 14}" y1="${Y}" x2="${X1 + 14}" y2="${Y}" stroke="${INK}" stroke-width="2"/>`;
  b += `<path d="M${X0 - 18} ${Y} l8 -5 v10 Z M${X1 + 18} ${Y} l-8 -5 v10 Z" fill="${INK}"/>`;
  const mid = (lo + hi) / 2;
  for (let i = 0; i <= ticks; i++) {
    const x = lo + ((hi - lo) * i) / ticks, big = i === 0 || i === ticks || x === mid;
    b += `<line x1="${f1(pos(x))}" y1="${Y - (big ? 10 : 6)}" x2="${f1(pos(x))}" y2="${Y + (big ? 10 : 6)}" stroke="${INK}" stroke-width="${big ? 2 : 1.2}"/>`;
    if (big || o.labelAll) b += text(pos(x), Y + 28, Nt(x), { size: big ? 14 : 11, weight: big ? "600" : undefined });
  }
  for (const m of o.mark ?? []) b += `<circle cx="${f1(pos(m))}" cy="${Y}" r="5" fill="${BLUE}"/>`;
  if (v !== null) {
    b += `<circle cx="${f1(pos(v))}" cy="${Y}" r="6" fill="${RED}" stroke="${INK}" stroke-width="1"/>`;
    b += `<path d="M${f1(pos(v))} ${Y - 14} l-6 -10 h12 Z" fill="${RED}"/>` + text(pos(v), Y - 30, Nt(v), { size: 15, weight: "700", fill: RED });
  }
  return svgDoc(W, 110, b, true);
}

// ---------------------------------------------------------------- bar models
export interface BarPart { v: number; label?: string; fill?: string }
export interface BarRow { name: string; parts: BarPart[] }
/** A bar model: rows of bars (lengths to scale, short parts widened a little so labels fit), each part
 *  labelled with a brace above; `diff` = a dashed box on the shorter of rows [a, b] with a label;
 *  `below` = a brace under row 0 for its whole; `side` = a brace on the right spanning every row. */
export function barModelPicture(o: { rows: BarRow[]; diff?: { a: number; b: number; label: string }; below?: string; side?: string }): string {
  const W = 420, X = 76, BW = o.side ? 236 : 300, rowH = 30, pitch = 66, top = 34;
  const max = Math.max(...o.rows.map((r) => sum(r.parts.map((p) => p.v))));
  const fills = [YELLOW, "#bfe3c9", "#cfe0ff", "#ffd1b3"];
  const w = (v: number) => Math.max(38, (BW * v) / max);
  const widths = o.rows.map((r) => r.parts.map((p) => w(p.v)));
  const scale = BW / Math.max(...widths.map((ws) => sum(ws)));
  let b = "";
  const ends: number[] = [];
  o.rows.forEach((row, i) => {
    const y = top + i * pitch;
    b += text(X - 8, y + 20, row.name, { size: 13, anchor: "end", weight: "600" });
    let x = X;
    row.parts.forEach((p, j) => {
      const pw = widths[i][j] * scale;
      b += `<rect x="${f1(x)}" y="${y}" width="${f1(pw)}" height="${rowH}" fill="${p.fill ?? fills[(i + j) % fills.length]}" stroke="${INK}" stroke-width="2"/>`;
      if (p.label) b += brace(x + 2, x + pw - 2, y - 3, true) + text(x + pw / 2, y - 16, p.label, { size: 13, weight: p.label === "?" ? "700" : undefined });
      x += pw;
    });
    ends.push(x);
  });
  if (o.diff) {
    const { a, b: bb, label } = o.diff, short = ends[a] < ends[bb] ? a : bb, long = short === a ? bb : a;
    const y = top + short * pitch;
    b += `<rect x="${f1(ends[short])}" y="${y}" width="${f1(ends[long] - ends[short])}" height="${rowH}" fill="none" stroke="${INK}" stroke-width="1.5" stroke-dasharray="5 4"/>`;
    b += brace(ends[short] + 2, ends[long] - 2, y + rowH + 3, false) + text((ends[short] + ends[long]) / 2, y + rowH + 26, label, { size: 13, weight: "700", fill: label === "?" ? INK : RED });
  }
  if (o.below) b += brace(X + 2, ends[0] - 2, top + rowH + 3, false) + text((X + ends[0]) / 2, top + rowH + 26, o.below, { size: 14, weight: "700" });
  const last = top + (o.rows.length - 1) * pitch + rowH;
  if (o.side) {
    const xs = Math.max(...ends) + 8;
    b += vbrace(xs, top, last) + text(xs + 20, (top + last) / 2 + 5, o.side, { size: 14, anchor: "start", weight: "700" });
  }
  const H = last + (o.below || o.diff ? 40 : 14);
  return svgDoc(W, H, b, true);
}
function brace(xa: number, xb: number, y: number, up: boolean): string {
  const d = up ? -6 : 6, m = (xa + xb) / 2, r = Math.min(8, (xb - xa) / 4);
  return `<path d="M${f1(xa)} ${f1(y)} Q${f1(xa)} ${f1(y + d)} ${f1(xa + r)} ${f1(y + d)} L${f1(m - 5)} ${f1(y + d)} Q${f1(m)} ${f1(y + d)} ${f1(m)} ${f1(y + 2 * d)} Q${f1(m)} ${f1(y + d)} ${f1(m + 5)} ${f1(y + d)} L${f1(xb - r)} ${f1(y + d)} Q${f1(xb)} ${f1(y + d)} ${f1(xb)} ${f1(y)}" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
}
function vbrace(x: number, ya: number, yb: number): string {
  const m = (ya + yb) / 2;
  return `<path d="M${f1(x)} ${f1(ya)} Q${f1(x + 7)} ${f1(ya)} ${f1(x + 7)} ${f1(ya + 8)} L${f1(x + 7)} ${f1(m - 6)} Q${f1(x + 7)} ${f1(m)} ${f1(x + 14)} ${f1(m)} Q${f1(x + 7)} ${f1(m)} ${f1(x + 7)} ${f1(m + 6)} L${f1(x + 7)} ${f1(yb - 8)} Q${f1(x + 7)} ${f1(yb)} ${f1(x)} ${f1(yb)}" fill="none" stroke="${INK}" stroke-width="1.5"/>`;
}
export { PALE, GRID, GREEN, ORANGE };
