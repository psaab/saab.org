"use client";
// Interpretive feedback for a wrong typed polynomial (P2-1): the learner's
// expression and the answer drawn on one small graph, plus a sentence on where
// they differ. Only for answers in one variable that lib/poly.ts can expand
// (today: the factor drill). If the two are the same polynomial written another
// way, it says so instead (e.g. expanded when the question asks for factors).
import type { Problem } from "@/lib/problem";
import type { Given } from "@/lib/grade";
import { expand, parseExpr, polyEqual, type Poly } from "@/lib/poly";
import { useT } from "@/lib/lang";

const W = 360, H = 220, PAD = 28;

/** The expression text a problem's answer is written in (answerLabel / accept[0]), without TeX. */
const answerText = (p: Problem) => (p.answerLabel ?? p.accept?.[0] ?? "")
  .replace(/\$/g, "").replace(/\\left|\\right/g, "").replace(/\\cdot|\\times/g, "*").replace(/\{|\}/g, (c) => (c === "{" ? "(" : ")"));

function toPoly(s: string): Poly | null {
  const n = parseExpr(s);
  if (!n) return null;
  try { return expand(n); } catch { return null; }
}
/** The variables a polynomial uses. */
const vars = (p: Poly) => new Set([...p.keys()].flatMap((k) => (k ? k.split("*").map((f) => f.split("^")[0]) : [])));
function evalAt(p: Poly, x: number): number {
  let s = 0;
  for (const [k, c] of p) s += c * (k ? k.split("*").reduce((m, f) => { const [, e] = f.split("^"); return m * x ** (e ? +e : 1); }, 1) : 1);
  return s;
}
/** Real roots in [-12, 12] by sign changes on a fine grid (enough for drill polynomials). */
function roots(p: Poly): number[] {
  const out: number[] = [];
  let px = -12, pv = evalAt(p, px);
  for (let x = -12 + 0.01; x <= 12; x += 0.01) {
    const v = evalAt(p, x);
    if (Math.abs(v) < 1e-9 || pv * v < 0) {
      const r = Math.round((Math.abs(v) < 1e-9 ? x : (px + x) / 2) * 100) / 100;
      if (!out.some((q) => Math.abs(q - r) < 0.05)) out.push(r);
    }
    px = x; pv = v;
  }
  // Double roots touch without crossing: catch local minima of |p| that reach ~0.
  for (let x = -12; x <= 12; x += 0.01) {
    const a = Math.abs(evalAt(p, x - 0.01)), b = Math.abs(evalAt(p, x)), c = Math.abs(evalAt(p, x + 0.01));
    if (b <= a && b <= c && b < 1e-3 * Math.max(1, Math.abs(evalAt(p, 0)))) { const r = Math.round(x * 100) / 100; if (!out.some((q) => Math.abs(q - r) < 0.05)) out.push(r); }
  }
  return out.sort((a, b) => a - b);
}
const fmt = (v: number) => String(Math.round(v * 100) / 100).replace(/^-/, "−");

export default function FunctionCompare({ p, given }: { p: Problem; given: Given }) {
  const { t } = useT();
  const list = (xs: number[]) => (xs.length ? xs.map(fmt).join(", ") : t("nowhere"));
  if (p.choices || p.fields || p.board || p.plot || p.line || p.answer !== undefined) return null;
  const mine = toPoly(given.input ?? ""), right = toPoly(answerText(p));
  if (!mine || !right || !mine.size || !right.size) return null;
  const vs = new Set([...vars(mine), ...vars(right)]);
  if (vs.size !== 1) return null;
  const v = [...vs][0];
  if (polyEqual(mine, right)) return (
    <p className="fnSame">{t("Your answer is the same polynomial as the answer, written another way — check the form the question asks for.")}</p>
  );

  const rm = roots(mine), rr = roots(right);
  const all = [...rm, ...rr, 0];
  let x0 = Math.min(...all) - 1.5, x1 = Math.max(...all) + 1.5;
  if (x1 - x0 < 6) { const c = (x0 + x1) / 2; x0 = c - 3; x1 = c + 3; }
  const N = 160, xs = Array.from({ length: N + 1 }, (_, i) => x0 + ((x1 - x0) * i) / N);
  const ya = xs.map((x) => evalAt(right, x)), yb = xs.map((x) => evalAt(mine, x));
  // y range from the answer's curve (with room), so a wild learner curve is clipped rather than flattening it.
  let y0 = Math.min(...ya, 0), y1 = Math.max(...ya, 0);
  const span = Math.max(1, y1 - y0); y0 -= span * 0.15; y1 += span * 0.15;
  const sx = (x: number) => PAD + ((x - x0) / (x1 - x0)) * (W - 2 * PAD), sy = (y: number) => H - PAD - ((y - y0) / (y1 - y0)) * (H - 2 * PAD);
  const path = (ys: number[]) => ys.map((y, i) => `${i ? "L" : "M"}${sx(xs[i]).toFixed(1)},${sy(Math.max(y0 - span, Math.min(y1 + span, y))).toFixed(1)}`).join("");

  const c0 = right.get("") ?? 0, c1 = mine.get("") ?? 0;
  const parts: string[] = [];
  const sameRoots = rm.length === rr.length && rm.every((r, i) => Math.abs(r - rr[i]) < 0.05);
  if (!sameRoots) parts.push(t("The answer crosses the {v}-axis at {answer}; yours at {yours}.", { v, answer: list(rr), yours: list(rm) }));
  if (Math.abs(c0 - c1) > 1e-9) parts.push(sameRoots ? t("Same crossings, but they cross the vertical axis at different places: yours at {yours}, the answer at {answer}.", { yours: fmt(c1), answer: fmt(c0) })
    : t("They cross the vertical axis at different places: yours at {yours}, the answer at {answer}.", { yours: fmt(c1), answer: fmt(c0) }));
  if (!parts.length) parts.push(t("They cross the axes at the same places but are not the same curve: compare the leading coefficient."));
  const summary = parts.join(" ");

  const cid = "fnc" + Math.round(Math.abs(c0 * 997 + c1 * 31 + rr.length));
  return (
    <figure className="fnCompare">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${t("Graphs of your answer and the answer.")} ${summary}`}>
        <defs><clipPath id={cid}><rect x={PAD} y={PAD / 2} width={W - 2 * PAD} height={H - 1.5 * PAD} /></clipPath></defs>
        {y0 < 0 && y1 > 0 && <line x1={PAD} x2={W - PAD} y1={sy(0)} y2={sy(0)} stroke="var(--ink-soft)" strokeWidth="1" />}
        {x0 < 0 && x1 > 0 && <line y1={PAD / 2} y2={H - PAD} x1={sx(0)} x2={sx(0)} stroke="var(--ink-soft)" strokeWidth="1" />}
        {[Math.ceil(x0), Math.floor(x1)].map((t) => <text key={t} x={sx(t)} y={H - 8} fontSize="11" textAnchor="middle" fill="var(--muted)">{fmt(t)}</text>)}
        <g clipPath={`url(#${cid})`}>
          <path d={path(ya)} fill="none" stroke="var(--good)" strokeWidth="2.5" />
          <path d={path(yb)} fill="none" stroke="var(--bad)" strokeWidth="2.5" strokeDasharray="6 4" />
        </g>
      </svg>
      <figcaption className="small">
        <span className="fnKey"><i className="fnAns" /> {t("the answer")}</span> <span className="fnKey"><i className="fnYours" /> {t("yours")}</span>
        <span className="muted"> {summary}</span>
      </figcaption>
    </figure>
  );
}
