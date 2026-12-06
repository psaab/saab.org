// Grade 3 (Book B) lesson tests — see docs/GRADE3_PLAN.md.
// Each chapter module (ch07.ts … ch12.ts) exports a Chapter; index.ts turns
// them into suites of the generic framework (lib/suite.ts).
//
// The problems are ORIGINAL, written to each lesson's objective (numbers,
// contexts and pictures are generated); nothing is copied from any textbook.
import type { Source } from "../../suite";

export interface Lesson {
  id: string;            // "7.1"
  title: string;         // "Understanding Unit Fractions"
  objective: string;     // one sentence, shown nowhere yet but used by the plan/tests
  // One source per question type (sub-skill). Source.size = how many genuinely
  // different variants that type has before it repeats in kind (≥ 4 is fine,
  // numbers vary on every call anyway). make(r, k, mode):
  //   mode "mc"     -> must return choices/answerIndex (3–5 choices, no duplicates)
  //   mode "typed"  -> a typed answer (answer/tolerance, accept, check or fields)
  //                    when the question has a short typeable answer; otherwise
  //                    multiple choice is fine
  //   mode "original" -> whichever format suits the question best
  sources: Source[];
}
export interface Chapter {
  n: number;             // chapter number in the 2020 student book (7–12); 0 for supplementary topics
  key?: string;          // supplementary topics (from the 2018 Workbook 3B): test id grade3-<key>
  title: string; question: string; lessons: Lesson[];
}
