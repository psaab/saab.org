// Grading for every answer style a Problem can have. Kept out of the UI so
// it is unit-tested (tests/core.test.ts).
import type { Problem } from "./problem";
import { parseAnswer } from "./rng";

// pairs[i]: the right tile the student put with left tile i (boards). point: a placed point (plot).
// line: two points the learner placed (match-the-line).
export type Given = { input?: string; picked?: number | null; checked?: number[]; fields?: string[]; pairs?: (number | null)[]; point?: [number, number] | null;
  line?: [[number, number], [number, number]] | null };

/** Slope and y-intercept of the line through two points (null: vertical or missing). */
export function lineOf(l: Given["line"]): { m: number; b: number } | null {
  if (!l) return null;
  const [[x1, y1], [x2, y2]] = l;
  if (![x1, y1, x2, y2].every(Number.isFinite) || x1 === x2) return null;
  const m = (y2 - y1) / (x2 - x1);
  return { m, b: y1 - m * x1 };
}
const lineOk = (p: Problem, g: Given) => {
  const L = lineOf(g.line), tol = p.line!.tol ?? 1e-9;
  return !!L && Math.abs(L.m - p.line!.m) <= tol && Math.abs(L.b - p.line!.b) <= tol;
};
/** A line's equation: "y = 2x - 3", "y = -\frac{1}{2}x + 1", "y = 4" (tex) or with plain halves. */
export function lineText(m: number, b: number, tex = true): string {
  const r = (v: number) => Math.round(v * 1000) / 1000;
  m = r(m); b = r(b);
  const frac = (v: number) => {
    const a = Math.abs(v), half = Math.abs(a * 2 - Math.round(a * 2)) < 1e-9 && !Number.isInteger(a);
    return half ? (tex ? `\\frac{${Math.round(a * 2)}}{2}` : `${Math.round(a * 2)}/2`) : String(a);
  };
  const mx = m === 0 ? "" : `${m < 0 ? "-" : ""}${Math.abs(m) === 1 ? "" : frac(m)}x`;
  const bb = b === 0 ? "" : mx ? ` ${b < 0 ? "-" : "+"} ${frac(b)}` : `${b < 0 ? "-" : ""}${frac(b)}`;
  return `y = ${mx}${bb}` + (mx || bb ? "" : "0");
}
/** A nudge for a wrong line (never the answer). */
export function lineNudge(p: Problem, g: Given): string {
  if (!p.line || !g.line) return "";
  const [[x1], [x2]] = g.line;
  if (x1 === x2) return "Your two points make an up-and-down line: move one of them sideways.";
  const L = lineOf(g.line)!, tol = (p.line.tol ?? 0) + 1e-9;
  const mOk = Math.abs(L.m - p.line.m) <= tol, bOk = Math.abs(L.b - p.line.b) <= tol;
  const flipped = Math.abs(L.m + p.line.m) <= tol && p.line.m !== 0;
  if (mOk && !bOk) return "The slope is right; check where it crosses the y-axis.";
  if (bOk && !mOk) return flipped ? "It crosses the y-axis at the right place; check the direction: the slope has the wrong sign." : "It crosses the y-axis at the right place; check the slope.";
  if (flipped) return "Check the direction: the slope has the wrong sign.";
  return "";
}

/** A placed point is right when both coordinates are within tol of the target (snapped grids: exact). */
const onTarget = (p: Problem, g: Given) => {
  const t = p.plot!.target, tol = p.plot!.tol ?? 1e-9, q = g.point;
  return !!q && Number.isFinite(q[0]) && Number.isFinite(q[1]) && Math.abs(q[0] - t[0]) <= tol && Math.abs(q[1] - t[1]) <= tol;
};
const texNum = (v: number) => String(Math.round(v * 1000) / 1000);

// Canonical form for text answers: case, spaces, unicode minus, "*" and
// redundant leading "+" don't matter: "(X + 2)(x−3)" == "(x+2)(x-3)".
export const normText = (s: string) =>
  s.toLowerCase().replace(/−/g, "-").replace(/[×*·]/g, "").replace(/\s+/g, "").replace(/^\+/, "");

// An answer like 1/3 has no short decimal: then a decimal must be right to at
// least 3 places (0.333, not 0.33) unless the problem sets its own tolerance.
const terminating = (a: number) => Math.abs(a * 1000 - Math.round(a * 1000)) < 1e-6;
const near = (input: string, answer: number, tol?: number) => {
  const v = parseAnswer(input);
  if (v === null) return false;
  const dec = input.trim().match(/\.(\d+)\s*%?$/);
  if (tol === undefined && !terminating(answer) && dec && !input.includes("/"))
    return dec[1].length >= 3 && Math.abs(v - answer) < 5e-4 + 1e-12;
  return Math.abs(v - answer) <= (tol ?? 0.01) + 1e-9;
};

// Which board pairs are right (by tile content, so identical tiles are interchangeable).
export function boardMarks(p: Problem, g: Given): boolean[] {
  const b = p.board!;
  return b.left.map((_, i) => {
    const j = g.pairs?.[i];
    return j != null && j >= 0 && j < b.right.length && b.right[j].trim() === b.right[b.match[i]].trim();
  });
}

// Score in [0, 1]: fraction of board pairs right; for creditByTries, a right
// answer after `tries - 1` wrong tries scores (p.tries - wrong) / p.tries;
// otherwise 1 or 0. `tries` counts attempts including the graded one.
export function score(p: Problem, g: Given, tries = 1): number {
  if (p.board) { const m = boardMarks(p, g); return m.length ? m.filter(Boolean).length / m.length : 0; }
  if (!grade(p, g)) return 0;
  if (p.creditByTries && p.tries && p.tries > 1) return Math.max(0, p.tries - (tries - 1)) / p.tries;
  return 1;
}

// Scores as people read them: 7.5, 2.67, 10.
export const fmtScore = (x: number) => String(Math.round(x * 100) / 100);

/** How an accepted word answer is written in the page's language (set by lib/lang.ts; null in English). */
export const said: { in: ((answer: string) => string) | null } = { in: null };
// Letters only as typed on any keyboard: no case, no accents, no Arabic vowel marks, one form of alef and ya.
const foldText = (s: string) => normText(s).normalize("NFD").replace(/[\u0300-\u036f\u064b-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[.’'«»"]/g, "");
export function grade(p: Problem, g: Given): boolean {
  if (p.board) return boardMarks(p, g).every(Boolean);
  if (p.plot) return onTarget(p, g);
  if (p.line) return lineOk(p, g);
  if (p.answerIndices) {
    const a = [...(g.checked ?? [])].sort((x, y) => x - y), b = [...p.answerIndices].sort((x, y) => x - y);
    return a.length === b.length && a.every((v, i) => v === b[i]);
  }
  if (p.choices) return g.picked === p.answerIndex;
  if (p.fields) return p.fields.every((f, i) => near(g.fields?.[i] ?? "", f.answer, f.tolerance));
  const input = g.input ?? "";
  if (p.check) return p.check(input);
  if (p.accept?.some((a) => normText(a) === normText(input))) return true;
  // A word answer typed in the page's language: "pair" for "even", with or without its accents.
  if (said.in && p.accept?.some((a) => foldText(said.in!(a)) === foldText(input))) return true;
  return p.answer !== undefined && near(input, p.answer, p.tolerance);
}

const boardList = (b: NonNullable<Problem["board"]>, pairs: (number | null | undefined)[]) =>
  b.left.map((l, i) => `${l} ↔ ${pairs[i] == null ? "?" : b.right[pairs[i]!]}`).join("<br>");

export function rightAnswer(p: Problem): string {
  if (p.board) return boardList(p.board, p.board.match);
  if (p.plot) return `$(${texNum(p.plot.target[0])}, ${texNum(p.plot.target[1])})$`;
  if (p.line) return `$${lineText(p.line.m, p.line.b)}$`;
  if (p.answerIndices) return p.answerIndices.map((i) => p.choices![i]).join("; ");
  if (p.choices) return p.choices[p.answerIndex ?? 0];
  if (p.answerLabel) return p.answerLabel;
  if (p.fields) return p.fields.map((f) => `${f.label} = ${f.answer}`).join(", ");
  return p.accept?.[0] ?? `${p.answer}${p.unit ? " " + p.unit : ""}`;
}

export function givenAnswer(p: Problem, g: Given): string {
  if (p.board) return boardList(p.board, p.board.left.map((_, i) => g.pairs?.[i]));
  if (p.plot) return g.point ? `(${texNum(g.point[0])}, ${texNum(g.point[1])})`.replace(/-/g, "−") : "(nothing)"; // shown as plain text
  if (p.line) {
    if (!g.line) return "(nothing)";
    const L = lineOf(g.line);
    return (L ? lineText(L.m, L.b, false) : `x = ${texNum(g.line[0][0])}`).replace(/-/g, "−");
  }
  if (p.answerIndices) return (g.checked ?? []).map((i) => p.choices![i]).join("; ") || "(nothing)";
  if (p.choices) return g.picked == null ? "(nothing)" : p.choices[g.picked];
  if (p.fields) return p.fields.map((f, i) => `${f.label} = ${g.fields?.[i]?.trim() || "?"}`).join(", ");
  return g.input?.trim() || "(blank)";
}

// Has the student entered enough to be graded?
export function answered(p: Problem, g: Given): boolean {
  if (p.board) return p.board.left.every((_, i) => g.pairs?.[i] != null);
  if (p.plot) return !!g.point && Number.isFinite(g.point[0]) && Number.isFinite(g.point[1]);
  if (p.line) return !!g.line && g.line.flat().every(Number.isFinite) && (g.line[0][0] !== g.line[1][0] || g.line[0][1] !== g.line[1][1]);
  if (p.answerIndices) return (g.checked ?? []).length > 0;
  if (p.choices) return g.picked != null;
  if (p.fields) return p.fields.every((_, i) => (g.fields?.[i] ?? "").trim() !== "");
  return (g.input ?? "").trim() !== "";
}

// A "solution" that only restates the answer ("Correct: 5", "Correct answer: …", "word — meaning")
// adds nothing under "the answer is …": the Runner doesn't show it twice, and the content report
// flags it (nothing tells the student why).
const plainLow = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/\\[()[\]]/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
export function repeatsAnswer(solution: string | undefined, answer: string) {
  const s = plainLow(solution ?? "").replace(/[.\s]+$/, ""), a = plainLow(answer).replace(/[.\s]+$/, "");
  if (!s) return true;
  if (!a) return false;
  const rest = s.replace(/^(correct( answer)?|the (correct )?answer is|answer)\s*[:\-—]?\s*/, "");
  // "word — meaning": a short label (up to three words) before the answer. A longer lead-in
  // ("The two parts make the whole: …") is the reason, so it is shown.
  const lead = s.slice(0, s.length - a.length);
  return rest === a || (s.endsWith(a) && /[—:-]\s*$/.test(lead) && lead.replace(/[—:-]\s*$/, "").trim().split(/\s+/).length <= 3);
}
