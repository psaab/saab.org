// Problems for review sessions, rebuilt from the tests themselves: every
// test is deterministic in (seed, count, options), so a problem is stored as
// a reference (lib/learning.ts Item) and regenerated here. Kept apart from
// lib/learning.ts because it needs the whole test registry.
import type { Problem } from "./problem";
import type { TestDef } from "./tests/types";
import { mulberry32, shuffle } from "./rng";
import { interleave, pickMixed, type Item, type Skill } from "./learning";
import { cannedById, cannedVariant } from "./canned";

const opts = (o: string) => (o ? o.split(".").map(Number) : []);

/** A seed for an item's variant at its current step: the same review session asks the same variant. */
const variantSeed = (it: Item) => (((it.s % 2_147_483_647) * 31 + it.i * 104_729 + (it.step + 1) * 15_485_863) % 2_147_483_647) || 1;

/** The stored problems, regenerated (in the given order). Ones that no longer exist are left out.
 *  Step 0 (the next day) asks the identical problem, to correct the error. From step 1 on it asks
 *  the same template with new numbers, so remembering "it was B" or "7/4" doesn't pass review —
 *  except for fact recall (vocabulary, road rules, fixed quiz items), which asks the same item. */
export async function reviewProblems(items: Item[], tests: Record<string, TestDef>): Promise<Problem[]> {
  const runs = new Map<string, Promise<Problem[] | null>>();
  const run = (t: TestDef, s: number, n: number, o: string) => {
    const k = `${t.id}|${s}|${o}|${n}`;
    if (!runs.has(k)) runs.set(k, Promise.resolve().then(() => t.gen(s, n, opts(o))).catch(() => null));
    return runs.get(k)!;
  };
  const out: Problem[] = [];
  for (const it of items) {
    const t = tests[it.t];
    if (!t || t.timed) continue;
    let p = (await run(t, it.s, it.n, it.o))?.[it.i];
    // A canned problem is found by its permanent id: positions shift when items are added to a bank.
    if (it.cid && p?.cid !== it.cid) p = (await cannedById(it.cid, p?.choices ? "mc" : "original", mulberry32(it.s)).catch(() => null)) ?? undefined;
    if (!p) continue;
    if (it.cid && it.step >= 1 && !t.recall) {
      const v = await cannedVariant(it.cid, it.step, p.choices ? "mc" : "typed", mulberry32(variantSeed(it))).catch(() => null);
      if (v) p = { ...v, fresh: true };
    } else if (it.step >= 1 && !t.recall) {
      const sd = variantSeed(it);
      const v = t.variant ? (p.slot ? await t.variant(sd, opts(it.o), p.slot, true).catch(() => null) : null)
        : (await run(t, sd, it.n, it.o))?.[it.i] ?? null; // tests without templates: the same position of a new set
      if (v && v.prompt !== p.prompt) p = { ...v, fresh: true };
    }
    out.push({ ...p, skill: it.label || undefined, ref: { t: it.t, s: it.s, o: it.o, n: it.n, i: it.i, ...(it.cid ? { cid: it.cid } : {}) }, origin: { title: it.title, label: it.label } });
  }
  return out;
}

/** A mixed review: `per` fresh problems from each of several practiced skills, interleaved. */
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
