// Tests made of canned (hand-authored) problems: data/canned/*.json, lib/canned.ts.
// A new kind goes at the END of its test's kind list (older links keep their meaning).
import type { TestDef } from "./types";
import { suite, kind, mixedKind } from "../suite";
import { canned } from "../canned";

const WP = ["Two-step problems", "Money", "Fractions in stories"];
const wpKinds = WP.map((s) => kind(s, canned("word-problems", { skill: s })));

export const CANNED_TESTS: TestDef[] = [
  suite({
    id: "word-problems", title: "Word Problems: Everyday Math",
    intro: "Short everyday word problems: two steps, money, and fractions in stories. Each one has a hint and a worked solution.",
    kinds: [...wpKinds, mixedKind("All kinds mixed", wpKinds)],
    answers: ["original", "mc", "typed"], counts: [5, 10, 15, 20],
  }),
];
