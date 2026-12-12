// The problems of a /play session, built from the tests themselves (kept apart from
// lib/play.ts because it needs the whole test registry, like lib/review-gen.ts).
// Everything is seeded: the same plan and seed give the same problems.
import type { Problem } from "./problem";
import type { TestDef } from "./tests/types";
import { interleave } from "./learning";
import { reviewProblems } from "./review-gen";
import { lessonOf, type Group, type Lesson, type Plan, type Probe } from "./play";

/** again: a missed problem brought back later in the same session with new numbers (not recorded).
 *  title, label, o: how it is recorded (label "" = the whole test). name: what the child sees. */
export interface PlayProblem { p: Problem; group: Group | "again"; title: string; label: string; name: string; o: string }

const sub = (seed: number, j: number) => (seed + 7919 * (j + 1)) % 2_147_483_647 || 1;
const opts = (o: string) => (o ? o.split(".").map(Number) : []);

async function lessonProblems(l: Lesson, seed: number, n: number, tests: Record<string, TestDef>): Promise<Problem[]> {
  const t = tests[l.t];
  if (!t) return [];
  try {
    const ps = await t.gen(seed, n, opts(l.o));
    return ps.map((p, i) => ({ ...p, skill: p.skill ?? (l.label || undefined), origin: { title: l.title, label: l.label }, ref: { t: l.t, s: seed, o: l.o, n, i, ...(p.cid ? { cid: p.cid } : {}) } }));
  } catch { return []; }
}

/** A session's problems in the order they are asked: a warm-up from what is already known, then
 *  each new lesson as a block, with the review, confirm and prove problems between the blocks. */
export async function buildSession(plan: Plan, seed: number, tests: Record<string, TestDef>): Promise<PlayProblem[]> {
  const made = await Promise.all(plan.slots.map(async (s, j) =>
    (await lessonProblems(s.lesson, sub(seed, j), s.count, tests)).map((p): PlayProblem => ({ p, group: s.kind, title: s.lesson.title, label: s.lesson.label, name: s.lesson.name, o: s.lesson.o }))));
  const review = (await reviewProblems(plan.review, tests)).map((p): PlayProblem => ({ p, group: "review", title: p.origin?.title ?? "", label: p.origin?.label ?? "", name: lessonOf(p.ref?.t ?? "", p.origin?.label ?? "")?.name ?? (p.origin?.label || p.origin?.title || ""), o: p.ref?.o ?? "" }));
  const blocks = made.filter((_, j) => plan.slots[j].kind === "new");
  const extras = interleave([review, ...made.filter((_, j) => plan.slots[j].kind !== "new")]);
  if (!blocks.length) return extras;
  const out: PlayProblem[] = [];
  if (extras.length > 1) out.push(extras.shift()!);
  blocks.forEach((b, i) => {
    out.push(...b);
    out.push(...extras.splice(0, Math.ceil(extras.length / (blocks.length - i))));
  });
  return out;
}

// What makes two problems the same question: the words, the picture, the choices and the answer.
// (Many Grade 3 prompts are the same sentence about a different picture.)
const same = (p: Problem) => JSON.stringify([p.prompt, p.image ?? "", p.choices ?? [], p.answer ?? "", p.answerLabel ?? "", (p.fields ?? []).map((f) => f.answer)]);

/** The same kind of problem as a missed one, with new numbers (null: it has no other version).
 *  It carries no reference, so it is practice only: never recorded. */
export async function againProblem(q: PlayProblem, seed: number, tests: Record<string, TestDef>): Promise<PlayProblem | null> {
  const p = q.p, ref = p.ref, t = ref ? tests[ref.t] : undefined;
  if (!ref || !t || t.recall || t.timed || (t.variant && !p.slot)) return null;
  for (let a = 0; a < 4; a++) {
    const sd = (seed + 7919 * a) % 2_147_483_647 || 1;
    // A suite's own template with other numbers; a plain generator: the same place in a new set
    // (as lib/retry.ts does), kept only if it practises the same skill.
    const v = t.variant ? await t.variant(sd, opts(ref.o), p.slot!, !p.choices).catch(() => null)
      : await Promise.resolve().then(() => t.gen(sd, ref.n, opts(ref.o))).then((ps) => ps[ref.i] ?? null, () => null);
    if (v && !t.variant && (v.skill ?? "") !== (p.skill ?? "")) continue;
    if (v && same(v) !== same(p)) return { ...q, group: "again", p: { ...v, skill: v.skill ?? p.skill, origin: p.origin, fresh: true, ref: undefined } };
  }
  return null;
}

/** The two questions of one starting-quiz step: one from each of the topic's two probe lessons. */
export async function probeProblems(pr: Probe, seed: number, tests: Record<string, TestDef>): Promise<PlayProblem[]> {
  const out: PlayProblem[] = [];
  for (const [j, l] of pr.lessons.entries()) {
    const p = (await lessonProblems(l, sub(seed, j), 1, tests))[0];
    if (p) out.push({ p, group: "new", title: l.title, label: l.label, name: l.name, o: l.o });
  }
  return out;
}
