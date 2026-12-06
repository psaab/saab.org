// Minimal skeleton for a new curriculum chapter + its unit test.
import { ri, type Rng } from "../../rng";
import { generator, type AnswerMode } from "../../suite";
import type { Chapter } from "./types";
import { ask, M, N } from "./pictures-booka1";

const exampleType = generator(4, (r: Rng, k: number, mode: AnswerMode) => {
  const a = ri(r, 12, 89), b = ri(r, 11, 79), ans = a + b;
  const prompt = k % 2 === 0
    ? `Find the sum: $${N(a)} + ${N(b)}$.`
    : `What is ${M(b)} more than ${M(a)}?`;
  return ask(r, mode, {
    prompt,
    hint: "Add the tens, then add the ones.",
    solution: `$${N(a)} + ${N(b)} = ${N(ans)}$.`,
  }, ans, [ans - 10, ans + 10, Math.abs(a - b), ans + 1], { orig: "typed" });
});

export const CH_EXAMPLE: Chapter = {
  n: 1,
  key: "example-1",
  title: "Example Chapter",
  question: "How do you solve example problems?",
  lessons: [
    {
      id: "1.1",
      title: "Example Lesson",
      objective: "Add two 2-digit numbers using place value.",
      sources: [exampleType /*, secondType */],
    },
  ],
};

// Companion test file: tests/grade3-example.test.ts
// import test from "node:test";
// import { checkChapter } from "./grade3-helpers.js";
// import { CH_EXAMPLE } from "../lib/tests/grade3/example.js";
// test("example chapter", async () => { await checkChapter(CH_EXAMPLE); });
