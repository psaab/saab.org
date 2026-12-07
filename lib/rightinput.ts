// The input a student who knows the answer would give (tests, the content report, the admin browser).
import type { Problem } from "./problem";
import { rightAnswer } from "./grade";
import { plainText } from "./legacy";

export function rightInput(p: Problem) {
  if (p.board) return { pairs: p.board.match };
  if (p.plot) return { point: p.plot.target };
  if (p.line) return { line: [[0, p.line.b], [2, p.line.b + 2 * p.line.m]] as [[number, number], [number, number]] };
  if (p.answerIndices) return { checked: p.answerIndices };
  if (p.choices) return { picked: p.answerIndex };
  if (p.fields) return { fields: p.fields.map((f) => String(f.answer)) };
  if (p.accept?.length) return { input: p.accept[0] };
  const label = plainText(rightAnswer(p));
  return { input: p.answer !== undefined && !p.check ? String(p.answer) : label };
}
