// Grading for every answer style a Problem can have. Kept out of the UI so
// it is unit-tested (tests/core.test.ts).
import type { Problem } from "./problem";
import { parseAnswer } from "./rng";

export type Given = { input?: string; picked?: number | null; checked?: number[]; fields?: string[] };

// Canonical form for text answers: case, spaces, unicode minus, "*" and
// redundant leading "+" don't matter: "(X + 2)(x−3)" == "(x+2)(x-3)".
export const normText = (s: string) =>
  s.toLowerCase().replace(/−/g, "-").replace(/[×*·]/g, "").replace(/\s+/g, "").replace(/^\+/, "");

const near = (input: string, answer: number, tol = 0.01) => {
  const v = parseAnswer(input);
  return v !== null && Math.abs(v - answer) <= tol + 1e-9;
};

export function grade(p: Problem, g: Given): boolean {
  if (p.answerIndices) {
    const a = [...(g.checked ?? [])].sort((x, y) => x - y), b = [...p.answerIndices].sort((x, y) => x - y);
    return a.length === b.length && a.every((v, i) => v === b[i]);
  }
  if (p.choices) return g.picked === p.answerIndex;
  if (p.fields) return p.fields.every((f, i) => near(g.fields?.[i] ?? "", f.answer, f.tolerance ?? 0.01));
  const input = g.input ?? "";
  if (p.check) return p.check(input);
  if (p.accept?.some((a) => normText(a) === normText(input))) return true;
  return p.answer !== undefined && near(input, p.answer, p.tolerance ?? 0.01);
}

export function rightAnswer(p: Problem): string {
  if (p.answerIndices) return p.answerIndices.map((i) => p.choices![i]).join("; ");
  if (p.choices) return p.choices[p.answerIndex ?? 0];
  if (p.answerLabel) return p.answerLabel;
  if (p.fields) return p.fields.map((f) => `${f.label} = ${f.answer}`).join(", ");
  return p.accept?.[0] ?? `${p.answer}${p.unit ? " " + p.unit : ""}`;
}

export function givenAnswer(p: Problem, g: Given): string {
  if (p.answerIndices) return (g.checked ?? []).map((i) => p.choices![i]).join("; ") || "(nothing)";
  if (p.choices) return g.picked == null ? "(nothing)" : p.choices[g.picked];
  if (p.fields) return p.fields.map((f, i) => `${f.label} = ${g.fields?.[i]?.trim() || "?"}`).join(", ");
  return g.input?.trim() || "(blank)";
}

// Has the student entered enough to be graded?
export function answered(p: Problem, g: Given): boolean {
  if (p.answerIndices) return (g.checked ?? []).length > 0;
  if (p.choices) return g.picked != null;
  if (p.fields) return p.fields.every((_, i) => (g.fields?.[i] ?? "").trim() !== "");
  return (g.input ?? "").trim() !== "";
}
