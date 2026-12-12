// Shared helpers for the elementary one-topic drills ("For Annabelle",
// saab/*.cgi, 2021–23).
import { mulberry32, shuffle, type Rng } from "../../rng";
import type { Problem } from "../../problem";

// Multiple choice from the right answer and the original's distractor
// recipe. A distractor equal to the answer or to another distractor (the
// recipes sometimes collide) is left out rather than shown twice.
export function mc(r: Rng, answer: string, distractors: string[], shuffled = true): Pick<Problem, "choices" | "answerIndex"> {
  const seen = new Set([answer]), list = [answer];
  for (const d of distractors) if (!seen.has(d)) { seen.add(d); list.push(d); }
  const choices = shuffled ? shuffle(r, list) : list;
  return { choices, answerIndex: choices.indexOf(answer) };
}

// n problems from a one-problem generator, seeded, never showing the same
// question (prompt + picture) twice in a test while others can be made.
export function unique(one: (r: Rng, opts: number[], i: number) => Problem, tries = 60) {
  return (seed: number, n: number, opts: number[]): Problem[] => {
    const r = mulberry32(seed), seen = new Set<string>(), out: Problem[] = [];
    const key = (p: Problem) => p.prompt + "\u0000" + (p.image ?? "");
    for (let i = 0; i < n; i++) {
      let p = one(r, opts, i);
      for (let k = 0; k < tries && seen.has(key(p)); k++) p = one(r, opts, i);
      seen.add(key(p)); out.push(p);
    }
    return out;
  };
}

// "Kind" option: index 0 mixes the given kinds, index k > 0 is kind k.
export const kindOf = (r: Rng, opt: number, mix: number[]) => (opt > 0 ? opt : mix[Math.floor(r() * mix.length)]);

// A drill whose "Kind" option lists its skills after a mixed first choice: every problem carries
// the kind it came from as its skill, so each kind has its own level (lib/learning.ts) and can be
// a lesson of the daily practice (lib/play.ts). The numbers drawn are the same as without it.
export const byKind = (labels: string[], mix: number[], one: (r: Rng, kind: number) => Problem) =>
  unique((r, [k]) => { const kind = kindOf(r, k, mix); return { ...one(r, kind), skill: labels[kind] }; });

// "4 h 25 min" in LaTeX.
export const hm = (h: number, m: number) => `${h} \\text{ h } ${m} \\text{ min}`;
