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
}
