// Shared test helpers (not a test file: node --test only runs *.test.js).
import type { Problem } from "../lib/problem.js";
import { rightAnswer } from "../lib/grade.js";
import { plainText } from "../lib/legacy.js";
import { setGrade3Loader } from "../lib/tests/grade3/lazy.js";

// The registry loads the Grade 3 generators with import(), which CommonJS
// tests can't resolve without an extension: hand it require() instead.
setGrade3Loader(async () => require("../lib/tests/grade3/index.js"));

// The input that a student who knows the answer would give.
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
