// A generic test framework for problem banks — the rewrite of the original
// site's one engine (mc.cgi, cloned as calculus.cgi, hsm.cgi, actuarial.cgi
// and forab.cgi): a test is a list of KINDS, each a list of SOURCES (one
// stored template with its parameter sets, or a ported generator), served
//   - at random: every source once (in a seeded order) before any repeats,
//     then every source's next parameter set, and so on; or
//   - in order: "Problems 11–20" of the kind, numbered, like forab.cgi's and
//     mathcounts' one-by-one modes;
// with the answer typed or chosen. A suite is configuration only:
//
//   suite({ id: "calculus", title: "Calculus", intro: "…",
//           kinds: [kind("Limits", bank("calculus/calc1part2")), …] })
//
// Every suite gets the same option groups, in this order (so shared links
// stay valid as groups are added at the end): kind (if more than one),
// answer mode (if more than one), which problems (if `inOrder`; first, for
// in-order-only sets).
import { mulberry32, shuffle, type Rng } from "./rng";
import type { Problem } from "./problem";
import type { OptionGroup, TestDef } from "./tests/types";
import { hiddenIn, loadBank, toProblem, type BankItem } from "./legacy";

// ---------------------------------------------------------------- sources
/** One problem source: `size` stored variants (or generator slots); make(r, k, mode) builds variant k. */
/** keepSlot: k picks a sub-kind (ported generators: new numbers come from r), so a variant keeps k;
 *  otherwise k is a stored parameter set (imported templates) and a variant takes another one. */
export interface Source { size: number; make: (r: Rng, k: number, mode: AnswerMode) => Problem; skill?: string; keepSlot?: boolean; id?: string; bank?: string }
/** "original": typed where the original template asked for a typed answer, else multiple choice. */
export type AnswerMode = "original" | "mc" | "typed";

/** A stored template from an imported bank. */
export function itemSource(item: BankItem, hint?: string, bankName?: string, why?: string): Source {
  return {
    size: item.v.length, id: item.id, ...(bankName ? { bank: bankName } : {}),
    make: (r, k, mode) => {
      const v = item.v[k], typed = mode === "typed" || (mode === "original" && !!v.g);
      const p = toProblem(r, { ...item, v: [v] }, typed ? "typed" : "mc");
      const q = { ...p, ...(why ? { solution: `${why}<br>${p.solution}` } : {}), ...(bankName ? { at: { bank: bankName, id: item.id, v: k } } : {}) };
      return hint ? { ...q, hint } : q;
    },
  };
}
/** A ported generator: `size` distinct slots (e.g. sub-kinds), make(r, k) for slot k. */
export const generator = (size: number, make: (r: Rng, k: number, mode: AnswerMode) => Problem): Source => ({ size, make, keepSlot: true });

/** What a kind serves: resolved lazily, so a test page loads only the banks it uses. */
export type Sources = () => Promise<Source[]>;

/** Templates of an imported bank: all, chosen ids (in that order) with optional hints, or a filter.
 *  `why`: a reason put before a template's solution, for the few whose original solution only
 *  states the answer (HTML with \(…\) math, written for this site). */
export function bank(name: string, o: { ids?: (string | number)[]; hints?: Record<string, string>; why?: Record<string, string>; filter?: (it: BankItem) => boolean } = {}): Sources {
  return async () => {
    const items = await loadBank(name);
    if (!o.ids) return items.filter((it) => !o.filter || o.filter(it)).map((it) => itemSource(it, o.hints?.[it.id], name, o.why?.[it.id]));
    const byId = new Map(items.map((i) => [i.id, i])), hidden = await hiddenIn(name);
    return o.ids.filter((raw) => !hidden.has(typeof raw === "number" ? `p${raw}` : raw)).map((raw) => {
      const id = typeof raw === "number" ? `p${raw}` : raw, it = byId.get(id);
      if (!it) throw new Error(`${name}/${id} is not in the imported bank`);
      return itemSource(it, o.hints?.[id], name, o.why?.[id]);
    });
  };
}
/** An ordered list of [bank, id] references stored under `key` in an index bank (forab's "Any Kind", "Test1"). */
export function refs(index: string, key: string, prefix = ""): Sources {
  return async () => {
    const list = ((await loadBank(index)) as unknown as Record<string, [string, string][]>)[key] ?? [];
    const banks = new Map<string, Map<string, BankItem>>();
    for (const b of new Set(list.map(([b]) => b))) banks.set(b, new Map((await loadBank(prefix + b)).map((i) => [i.id, i])));
    return list.flatMap(([b, id]) => { const it = banks.get(b)!.get(id); return it ? [itemSource(it, undefined, prefix + b)] : []; });
  };
}
/** Every source of several kinds, each tagged with its kind's label as the
 *  problems' skill; a source in more than one kind counts for the first. */
export function mixOf(kinds: Kind[]): Sources {
  return async () => {
    const seen = new Set<Source>(), out: Source[] = [];
    for (const k of kinds) for (const s of await k.sources()) {
      if (seen.has(s)) continue;
      seen.add(s); out.push({ ...s, skill: s.skill ?? k.label });
    }
    return out;
  };
}
const withSkill = (p: Problem, s: Source): Problem => (s.skill && !p.skill ? { ...p, skill: s.skill } : p);
const made = (s: Source, r: Rng, i: number, k: number, mode: AnswerMode): Problem => ({ ...withSkill(s.make(r, k, mode), s), slot: { src: i, k } });
/** Several source lists, one after the other. */
export const union = (...parts: Sources[]): Sources => async () => (await Promise.all(parts.map((p) => p()))).flat();
export const fixed = (srcs: Source[]): Sources => async () => srcs;
export const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// ---------------------------------------------------------------- serving
/** Random order: every source once before any repeats, then each source's next variant, … */
export function serveRandom(r: Rng, n: number, mode: AnswerMode, srcs: Source[]): Problem[] {
  if (!srcs.length) throw new Error("No problems of this kind.");
  const perms = srcs.map((s) => shuffle(r, Array.from({ length: s.size }, (_, i) => i)));
  const order: [number, number][] = [];
  for (let k = 0; k < Math.max(...srcs.map((s) => s.size)); k++)
    for (const i of shuffle(r, srcs.map((_, j) => j))) if (k < srcs[i].size) order.push([i, perms[i][k]]);
  return Array.from({ length: n }, (_, j) => { const [i, k] = order[j % order.length]; return made(srcs[i], r, i, k, mode); });
}
/** In order from `start` (0-based, wrapping), numbered "Problem i of N", each with a random parameter set. */
export function serveInOrder(r: Rng, n: number, mode: AnswerMode, srcs: Source[], start: number): Problem[] {
  if (!srcs.length) throw new Error("No problems of this kind.");
  return Array.from({ length: n }, (_, j) => {
    const i = (start + j) % srcs.length, s = srcs[i], p = made(s, r, i, Math.floor(r() * s.size), mode);
    const tag = `Problem ${i + 1} of ${srcs.length}.`;
    return { ...p, prompt: p.html ? `<b>${tag}</b> ${p.prompt}` : `${tag} ${p.prompt}` };
  });
}

// ---------------------------------------------------------------- suites
/** `mixed`: the kind spans several skills (its sources carry them, see mixOf), so its label is not one. */
export interface Kind { label: string; sources: Sources; note?: string; mixed?: boolean }
export const kind = (label: string, sources: Sources, note?: string): Kind => (note ? { label, sources, note } : { label, sources });
/** A kind made of other kinds, every problem tagged with the kind it came from. */
export const mixedKind = (label: string, kinds: Kind[], note?: string): Kind => ({ ...kind(label, mixOf(kinds), note), mixed: true });
/** The label of a suite's kind option group (lib/learning.ts finds a skill's kind by it). */
export const KIND_GROUP = "What kind of problems?";

const MODE_LABEL: Record<AnswerMode, string> = {
  original: "Mixed: some typed, some multiple choice", mc: "Multiple choice (A–E)", typed: "Typing the answer",
};
export interface SuiteConfig {
  id: string; title: string; intro?: string;
  kinds: Kind[];
  /** Answer modes offered, first = default. Default: multiple choice, typing. */
  answers?: AnswerMode[];
  /** Offer "Problems 1–10, 11–20, …" in order besides random. `size` = the largest kind (for the labels);
   *  `block` = problems per choice (1 = "Start at problem i"); `only` = no random choice. */
  inOrder?: { size: number; block?: number; only?: boolean };
  counts?: number[];
  scoreNote?: string;
  presets?: TestDef["presets"];
  orderChoice?: boolean;
}

/** A TestDef from a suite configuration. */
export function suite(c: SuiteConfig): TestDef {
  const answers = c.answers ?? ["mc", "typed"];
  const options: OptionGroup[] = [], slot: { kind?: number; answer?: number; which?: number } = {};
  if (c.kinds.length > 1) {
    slot.kind = options.length;
    const hasNotes = c.kinds.some((k) => k.note);
    options.push({ label: KIND_GROUP, choices: c.kinds.map((k) => k.label), ...(hasNotes ? { notes: c.kinds.map((k) => k.note) } : {}) });
  }
  const block = c.inOrder?.block ?? 10;
  const starts = c.inOrder ? range(0, Math.ceil(c.inOrder.size / block) - 1).map((b) => b * block) : [];
  const addAnswer = () => { if (answers.length > 1) { slot.answer = options.length; options.push({ label: "Answer by", choices: answers.map((a) => MODE_LABEL[a]) }); } };
  const addWhich = () => {
    if (!c.inOrder) return;
    slot.which = options.length;
    const label = (s: number) => block === 1 ? `Problem ${s + 1}` : `Problems ${s + 1}–${Math.min(s + block, c.inOrder!.size)} in order`;
    options.push({ label: block === 1 ? "Start at problem" : "Which problems?", choices: [...(c.inOrder.only ? [] : ["Random selection"]), ...starts.map(label)] });
  };
  // An in-order-only suite (one-by-one sets) asks where to start first.
  if (c.inOrder?.only) { addWhich(); addAnswer(); } else { addAnswer(); addWhich(); }
  return {
    id: c.id, title: c.title, intro: c.intro, counts: c.counts ?? [5, 10, 15, 20, 25, 30], options, ...(c.scoreNote ? { scoreNote: c.scoreNote } : {}), ...(c.presets ? { presets: c.presets } : {}), ...(c.orderChoice ? { orderChoice: true } : {}),
    variant: async (seed, opts, at, typed) => {
      const k = c.kinds[slot.kind !== undefined ? opts[slot.kind] ?? 0 : 0];
      // typed: recall the answer rather than recognise it among choices, where the suite offers typing
      // (a template that can't be typed still comes as multiple choice).
      const mode = typed && answers.includes("typed") ? "typed" : answers[slot.answer !== undefined ? opts[slot.answer] ?? 0 : 0];
      const s = (await k.sources())[at.src];
      if (!s) return null;
      const r = mulberry32(seed);
      const kk = s.keepSlot ? at.k : s.size > 1 ? (at.k + 1 + Math.floor(r() * (s.size - 1))) % s.size : -1;
      if (kk < 0) return null; // one stored version only: nothing new to ask
      const p = made(s, r, at.src, kk, mode);
      return k.mixed || c.kinds.length < 2 || p.skill ? p : { ...p, skill: k.label };
    },
    inspect: async () => ({
      kinds: c.kinds.map((k) => ({ label: k.label, mixed: !!k.mixed, ...(k.note ? { note: k.note } : {}),
        sources: async () => (await k.sources()).map((s) => ({ size: s.size, id: s.id, bank: s.bank, keepSlot: s.keepSlot, skill: s.skill })) })),
      answers,
      sample: async (ki, src, kk, mode, seed) => {
        const k = c.kinds[ki], s = k ? (await k.sources())[src] : undefined;
        if (!s || kk < 0 || kk >= s.size) return null;
        const p = made(s, mulberry32(seed), src, kk, mode as AnswerMode);
        return k.mixed || c.kinds.length < 2 || p.skill ? p : { ...p, skill: k.label };
      },
    }),
    gen: async (seed, n, opts) => {
      const k = c.kinds[slot.kind !== undefined ? opts[slot.kind] ?? 0 : 0];
      const mode = answers[slot.answer !== undefined ? opts[slot.answer] ?? 0 : 0];
      const srcs = await k.sources(), r = mulberry32(seed);
      const w = slot.which !== undefined ? opts[slot.which] ?? 0 : 0;
      const ordered = c.inOrder && (c.inOrder.only || w > 0);
      const ps = ordered ? serveInOrder(r, n, mode, srcs, starts[c.inOrder!.only ? w : w - 1] % srcs.length) : serveRandom(r, n, mode, srcs);
      // Each problem's skill: its source's kind (mixed kinds), else this kind.
      return k.mixed || c.kinds.length < 2 ? ps : ps.map((p) => (p.skill ? p : { ...p, skill: k.label }));
    },
  };
}
