// "Missed problems with new numbers" after a run: the same kind of problem as a
// missed one, with new numbers. Same rules as review variants (lib/review-gen.ts):
// a suite's template with another parameter set (TestDef.variant), otherwise the same
// position of a new problem set; fact recall (vocabulary, road rules) asks the same item.
import type { Problem } from "./problem";
import type { TestDef } from "./tests/types";

const opts = (o: string) => (o ? o.split(".").map(Number) : []);

/** A new version of p (null when there is none: then ask p itself). */
export async function freshVersion(p: Problem, tests: Record<string, TestDef>, seed: number): Promise<Problem | null> {
  const ref = p.ref, t = ref ? tests[ref.t] : undefined;
  if (!ref || !t || t.recall || t.timed) return null;
  try {
    const v = t.variant ? (p.slot ? await t.variant(seed, opts(ref.o), p.slot, !p.choices) : null)
      : (await t.gen(seed, ref.n, opts(ref.o)))[ref.i] ?? null;
    if (!v || v.prompt === p.prompt) return null;
    return { ...v, skill: v.skill ?? p.skill, origin: p.origin, fresh: true, ref: undefined };
  } catch { return null; }
}

/** Fresh versions of every missed problem, in order; `fresh` = how many really are new. */
export async function freshMissed(ps: Problem[], tests: Record<string, TestDef>, seed: number): Promise<{ problems: Problem[]; fresh: number }> {
  const out: Problem[] = [];
  let fresh = 0;
  for (let i = 0; i < ps.length; i++) {
    const v = await freshVersion(ps[i], tests, (seed + 7919 * (i + 1)) % 2_147_483_647 || 1);
    if (v) fresh++;
    out.push(v ?? ps[i]);
  }
  return { problems: out, fresh };
}
