// The Problem every test produces. (Formerly also the home of hand-written
// generators; those were replaced by faithful ports in lib/tests/ and by the
// original template banks in data/banks/.)
import type { GraphSpec } from "./graph";
export interface Problem {
  prompt: string;
  html?: boolean;          // prompt/choices/solution are pre-sanitized HTML (imported banks) with \( \) math
  graph?: GraphSpec;
  image?: string;          // picture shown with the prompt (e.g. a DMV road sign), path under public/
  hint?: string;
  // A hint ladder: step 1 is a strategy or first step, later ones go further; the
  // full `solution` is always the last rung. Without it the ladder is [hint].
  steps?: string[];
  solution: string;
  choices?: string[];      // multiple choice (answerIndex is correct)
  answerIndex?: number;
  answerIndices?: number[]; // multiple choice, several correct (checkboxes)
  answer?: number;         // free numeric/fraction answer
  tolerance?: number;
  accept?: string[];       // free text answer: any of these (compared ignoring case/spaces)
  check?: (input: string) => boolean; // custom grader for free text (e.g. factorisations, lowest terms)
  fields?: { label: string; answer: number; tolerance?: number }[]; // several numeric inputs (x, y, z…)
  unit?: string;           // label shown after the answer box ("hours")
  placeholder?: string;
  answerLabel?: string;    // how to show the right answer (default: the number / first accepted)
  tries?: number;          // attempts allowed before the answer is revealed (default 1)
  onWrong?: (attempt: number) => { hint?: string; prefill?: string }; // help after the n-th wrong try
  // Partial credit for retries: a right answer after k wrong tries scores
  // (tries - k) / tries (the factor drill: one factor is handed over per wrong try).
  creditByTries?: boolean;
  // A match-pairs board (maths online puzzles): pair every left tile with a
  // right tile. match[i] is the index in `right` of left i's partner. Scored
  // as the fraction of pairs right; tiles whose text is identical are interchangeable.
  board?: { left: string[]; right: string[]; match: number[]; why?: string[] }; // why[i]: why left tile i goes with its partner
  // Place a point on a grid (components/PlotInput): right when within tol of target.
  plot?: { spec: GraphSpec; target: [number, number]; tol?: number };
  // Draw a line through two points (components/LineInput): right when slope m and intercept b match.
  line?: { spec: GraphSpec; m: number; b: number; tol?: number };
  // A worked example shown before this problem (review: after a "didn't know" miss).
  teach?: Problem;
  // Ask for an unscored estimate first (word problems with a number answer).
  estimate?: boolean;
  // Why each wrong choice is wrong (index = choice): shown after that choice is picked.
  whyWrong?: (string | undefined)[];
  /** A word list: "meaning" (its meanings are shown in the reader's language) or the code of the
   *  language asked for (the English word asked by is). lib/i18n.ts: translate. */
  gloss?: string;
  lookup?: string;         // an English word the feedback can look up in the site's dictionary (Webster 1913)
  // Learning record (lib/learning.ts). `skill` names what the problem
  // practices (a suite kind or a Grade 3 lesson; absent = the whole test).
  // `ref` and `origin` are set by the Runner / review page, never by tests.
  skill?: string;
  ref?: ItemRef;
  // Which template made it: source `src` of the kind, parameter set / slot `k`
  // (set by lib/suite.ts), so review can ask the same kind with new numbers.
  slot?: { src: number; k: number };
  // A canned problem's permanent id "<bank>/<item>#<variant>" (lib/canned.ts), so review and
  // the problem log find it even after items are added to its bank.
  cid?: string;
  // The stored version of an imported template it is, for the editor's "Edit this problem" (lib/edits.ts).
  at?: { bank: string; id: string; v: number };
  fresh?: boolean;         // a review variant: same kind of problem, new numbers
  origin?: { title: string; label: string }; // the test and skill, shown above review problems
  // On-screen symbol keys for typed answers (see components/SymbolBar.tsx);
  // default: inferred from the problem's answer type and placeholder.
  keys?: string[];
}
/** Where a problem came from: TESTS[t].gen(s, n, o.split(".")) [i]. */
export interface ItemRef { t: string; s: number; o: string; n: number; i: number; cid?: string }
