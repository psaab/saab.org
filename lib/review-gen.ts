// Problems for review sessions, rebuilt from the tests themselves: every
// test is deterministic in (seed, count, options), so a problem is stored as
// a reference (lib/learning.ts Item) and regenerated here. Kept apart from
// lib/learning.ts because it needs the whole test registry.
import type { Problem } from "./problem";
import type { TestDef } from "./tests/types";
import { mulberry32, shuffle } from "./rng";
import { interleave, pickMixed, type Item, type Skill } from "./learning";

const opts = (o: string) => (o ? o.split(".").map(Number) : []);

/** The stored problems, regenerated (in the given order). Ones that no longer exist are left out. */
export async function reviewProblems(items: Item[], tests: Record<string, TestDef>): Promise<Problem[]> {
  const runs = new Map<string, Promise<Problem[] | null>>();
  const out: Problem[] = [];
  for (const it of items) {
    const t = tests[it.t];
    if (!t || t.timed) continue;
    const k = `${it.t}|${it.s}|${it.o}|${it.n}`;
    if (!runs.has(k)) runs.set(k, Promise.resolve().then(() => t.gen(it.s, it.n, opts(it.o))).catch(() => null));
    const p = (await runs.get(k))?.[it.i];
    if (!p) continue;
    out.push({ ...p, skill: it.label || undefined, ref: { t: it.t, s: it.s, o: it.o, n: it.n, i: it.i }, origin: { title: it.title, label: it.label } });
  }
  return out;
}

/** A mixed review: `per` fresh problems from each of several practised skills, interleaved. */
export async function mixedProblems(skills: Skill[], seed: number, n: number, tests: Record<string, TestDef>, per = 2): Promise<Problem[]> {
  const r = mulberry32(seed);
  const usable = skills.filter((s) => tests[s.t] && !tests[s.t].timed);
  const chosen = pickMixed(usable, Math.ceil(n / per), (xs) => shuffle(r, xs));
  const lists = await Promise.all(chosen.map(async (s, j) => {
    const t = tests[s.t], sd = (seed + 7919 * (j + 1)) % 1_000_000_007 || 1, m = per * 4;
    try {
      const ps = await t.gen(sd, m, opts(s.o));
      // A mixed kind serves several skills; keep this one's problems.
      const mine = ps.map((p, i) => ({ p, i })).filter(({ p }) => (p.skill ?? "") === s.label || !s.label);
      return mine.slice(0, per).map(({ p, i }) => ({ ...p, skill: s.label || undefined, ref: { t: s.t, s: sd, o: s.o, n: m, i }, origin: { title: s.title, label: s.label } }));
    } catch { return []; }
  }));
  return interleave(lists).slice(0, n);
}
