import { mulberry32, type Rng } from "../rng";
import type { Problem } from "../problem";
import type { TestDef } from "./types";
// n independent problems from a one-problem generator, seeded.
export const many = (one: (r: Rng, opts: number[]) => Problem) =>
  (seed: number, n: number, opts: number[]) => { const r = mulberry32(seed); return Array.from({ length: n }, () => one(r, opts)); };
// n problems, never repeating the same prompt within a test when avoidable.
export const distinct = (one: (r: Rng, opts: number[]) => Problem, tries = 40) =>
  (seed: number, n: number, opts: number[]) => {
    const r = mulberry32(seed), seen = new Set<string>(), out: Problem[] = [];
    while (out.length < n) {
      let p = one(r, opts);
      for (let k = 0; k < tries && seen.has(p.prompt); k++) p = one(r, opts);
      seen.add(p.prompt); out.push(p);
    }
    return out;
  };
export const def = (d: TestDef) => d;
