// What a learner knows, kept only in this browser (no accounts):
//   - a spaced REVIEW QUEUE of problems missed in tests, each brought back
//     1, 3, 7, 16 and 35 days later until answered right at every step;
//   - a MASTERY LEVEL per skill (a suite kind or a Grade 3 lesson; the whole
//     test for tests without kinds) that goes up and down with results.
// Pure functions over a plain store, so they are unit-tested
// (tests/learning.test.ts); the browser storage wrapper is at the end.
// Rationale and sources: docs/UX_RESEARCH.md (P1–P3).
import type { ItemRef } from "./problem";

export const DAY = 86_400_000;
/** Days to the next review after a right answer at each step (Leitner ladder). */
export const STEPS = [1, 3, 7, 16, 35];
/** A session serves at most this many problems, and at most PER_SKILL of one skill. */
export const SESSION_MAX = 15, PER_SKILL = 3;
const MAX_ITEMS = 400;
/** A skill's level changes only when a run has at least this many of its problems. */
export const MIN_ITEMS = 2;

export const LEVELS = ["Not started", "Attempted", "Familiar", "Proficient", "Mastered"] as const;
export type Level = 0 | 1 | 2 | 3 | 4;

/** A missed problem waiting for review. step = index into STEPS of the next gap. */
export interface Item extends ItemRef { title: string; label: string; step: number; due: number; last: number }
/** A skill: test t, kind label ("" = the whole test), and options o that practise just it. */
export interface Skill { t: string; title: string; label: string; o: string; level: Level; seen: number; right: number; last: number; prof?: number }
/** days: local dates ("2026-12-06") with a review or mixed review done (the optional streak). */
export interface Store { v: 1; items: Item[]; skills: Skill[]; days?: string[] }
export const empty = (): Store => ({ v: 1, items: [], skills: [] });
export const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export const itemKey = (r: ItemRef) => `${r.t}|${r.s}|${r.o}|${r.n}|${r.i}`;
export const skillKey = (t: string, label: string) => `${t}|${label}`;
export const skillName = (s: { title: string; label: string }) => (s.label ? `${s.title} · ${s.label}` : s.title);

/** One answered problem. score 0..1 (partial credit counts; < 1 is a miss). */
export interface Outcome { ref: ItemRef; title: string; label: string; o: string; score: number }
/** "test": an ordinary test; "review": the review queue; "mixed": a mixed review. */
export type RunKind = "test" | "review" | "mixed";
export interface Change { t: string; title: string; label: string; from: Level; to: Level }
export interface RunResult { store: Store; changes: Change[]; queued: number; retired: number }

const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();
// A little slack so "tomorrow" is tomorrow even when the learner comes back a bit earlier in the day.
const dueIn = (now: number, days: number) => now + days * DAY - 4 * 3_600_000;

/** Record a finished run: update the review queue and skill levels. Pure. */
export function recordRun(store: Store, outcomes: Outcome[], kind: RunKind, now: number): RunResult {
  const items = new Map(store.items.map((it) => [itemKey(it), it]));
  const skills = new Map(store.skills.map((s) => [skillKey(s.t, s.label), { ...s }]));
  let queued = 0, retired = 0;

  // ---- review queue
  for (const o of outcomes) {
    const key = itemKey(o.ref), it = items.get(key), right = o.score >= 1;
    if (kind === "review" && it) {
      if (!right) { items.set(key, { ...it, step: 0, due: dueIn(now, STEPS[0]), last: now }); continue; }
      const next = it.step + 1;
      if (next >= STEPS.length) { items.delete(key); retired++; continue; }
      // Coming back late is not penalised: the next gap is at least twice the time that actually passed.
      const waited = (now - it.last) / DAY, gap = Math.min(60, Math.max(STEPS[next], Math.round(2 * waited)));
      items.set(key, { ...it, step: next, due: dueIn(now, gap), last: now });
    } else if (!right) {
      if (!it) queued++;
      items.set(key, { ...o.ref, title: o.title, label: o.label, step: 0, due: dueIn(now, STEPS[0]), last: now });
    }
  }

  // ---- skill levels
  const by = new Map<string, Outcome[]>();
  for (const o of outcomes) { const k = skillKey(o.ref.t, o.label); by.set(k, [...(by.get(k) ?? []), o]); }
  const mixedRun = kind !== "test" || by.size > 1;
  const changes: Change[] = [];
  for (const [k, os] of by) {
    const first = os[0], got = os.reduce((s, o) => s + o.score, 0);
    const old = skills.get(k);
    const s: Skill = old ?? { t: first.ref.t, title: first.title, label: first.label, o: first.o, level: 0, seen: 0, right: 0, last: now };
    s.seen += os.length; s.right += got; s.last = now; s.title = first.title;
    if (kind === "test") s.o = first.o; // the newest way to practise just this skill
    const from = s.level;
    let to: Level = from;
    if (os.length >= MIN_ITEMS) {
      const pct = got / os.length, all = os.every((o) => o.score >= 1), none = os.every((o) => o.score <= 0);
      if (!mixedRun) {
        // A test of this skill alone (Khan Academy's exercise rule).
        if (all) to = Math.max(from, 3) as Level;
        else if (pct >= 0.7) to = Math.max(from, 2) as Level;
        else to = from === 4 ? 2 : (Math.max(from, 1) as Level);
      } else if (all) {
        // In a mixed or review run: one level up; Mastered only from a
        // Proficient reached on an earlier day (retained, not just practised).
        to = from < 2 ? 2 : from === 2 ? 3 : from === 3 && s.prof !== undefined && !sameDay(s.prof, now) ? 4 : from;
      } else if (none) to = Math.max(1, from - 1) as Level;
      else if (from === 0) to = 1;
    } else if (from === 0) to = 1;
    if (to === 3 && from < 3) s.prof = now;
    s.level = to;
    skills.set(k, s);
    if (to !== from) changes.push({ t: s.t, title: s.title, label: s.label, from, to });
  }

  let list = [...items.values()];
  if (list.length > MAX_ITEMS) list = list.sort((a, b) => b.last - a.last).slice(0, MAX_ITEMS);
  // A review counts for the streak; starting more tests does not (docs/UX_RESEARCH.md P8).
  let days = store.days ?? [];
  if (kind !== "test" && outcomes.length && !days.includes(dayKey(now))) days = [...days, dayKey(now)].slice(-400);
  return { store: { v: 1, items: list, skills: [...skills.values()], ...(days.length ? { days } : {}) }, changes, queued, retired };
}

/** Problems due now, most overdue first (relative to their gap). */
export function dueItems(store: Store, now: number): Item[] {
  const late = (it: Item) => (now - it.due) / (STEPS[it.step] * DAY);
  return store.items.filter((it) => it.due <= now).sort((a, b) => late(b) - late(a));
}
/** "later today", "tomorrow", "in 3 days (1/9/2027)". */
export function dueLabel(t: number, now = Date.now()) {
  const days = Math.round((new Date(t).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / DAY);
  return days <= 0 ? "later today" : days === 1 ? "tomorrow" : `in ${days} days (${new Date(t).toLocaleDateString()})`;
}
/** When the next problem comes due (undefined: queue empty). */
export const nextDue = (store: Store) => store.items.length ? Math.min(...store.items.map((i) => i.due)) : undefined;

/** A review session: the most overdue first, at most `per` of one skill, interleaved across skills. */
export function pickSession(due: Item[], n: number, per = PER_SKILL): Item[] {
  const groups = new Map<string, Item[]>();
  for (const it of due) {
    const k = skillKey(it.t, it.label), g = groups.get(k) ?? [];
    if (g.length < per) { g.push(it); groups.set(k, g); }
  }
  const out: Item[] = [], gs = [...groups.values()];
  for (let r = 0; out.length < n && gs.some((g) => g.length > r); r++)
    for (const g of gs) if (g[r] && out.length < n) out.push(g[r]);
  return out;
}

/** Interleave lists round-robin so the same skill is not served twice in a row. */
export function interleave<T>(lists: T[][]): T[] {
  const out: T[] = [];
  for (let r = 0; lists.some((l) => l.length > r); r++) for (const l of lists) if (r < l.length) out.push(l[r]);
  return out;
}

/** Skills for a mixed review: those still to master first, then mastered ones (retention), then attempted. */
export function pickMixed(skills: Skill[], k: number, shuffleFn: <T>(xs: T[]) => T[]): Skill[] {
  const tier = (s: Skill) => (s.level === 2 || s.level === 3 ? 0 : s.level === 4 ? 1 : 2);
  return [0, 1, 2].flatMap((t) => shuffleFn(skills.filter((s) => s.level > 0 && tier(s) === t))).slice(0, k);
}

/** Consecutive days with a review, ending today (or yesterday, if today's is still to do). */
export function streak(store: Store, now: number): number {
  const days = new Set(store.days ?? []);
  let t = now, n = 0;
  if (!days.has(dayKey(t))) t -= DAY;
  while (days.has(dayKey(t))) { n++; t -= DAY; }
  return n;
}

/** Milestones: earned by levels going up, never by how much is done (P8). */
export interface Milestone { id: string; title: string; detail: string; earned: boolean }
export function milestones(skills: Skill[]): Milestone[] {
  const at = (l: number) => skills.filter((s) => s.level >= l).length;
  const byTest = new Map<string, Skill[]>();
  for (const s of skills) byTest.set(s.t, [...(byTest.get(s.t) ?? []), s]);
  const whole = [...byTest.values()].filter((ks) => ks.length >= 3 && ks.every((k) => k.level === 4));
  return [
    { id: "prof1", title: "First Proficient", detail: "Get every problem right in a test of one skill.", earned: at(3) >= 1 },
    { id: "mast1", title: "First Mastered", detail: "Then get it all right again in a later mixed review.", earned: at(4) >= 1 },
    { id: "mast5", title: "Five Mastered", detail: "Five skills Mastered.", earned: at(4) >= 5 },
    { id: "mast20", title: "Twenty Mastered", detail: "Twenty skills Mastered.", earned: at(4) >= 20 },
    { id: "topic", title: "Topic Mastered", detail: whole.length ? `All of ${whole[0][0].title}.` : "Every lesson of a topic (at least 3) Mastered.", earned: whole.length > 0 },
  ];
}

/** Merge two stores (backup restore): the most recently touched copy of each item and skill wins. */
export function mergeStores(a: Store, b: Store): Store {
  const items = new Map<string, Item>(), skills = new Map<string, Skill>();
  for (const it of [...a.items, ...b.items]) { const k = itemKey(it), o = items.get(k); if (!o || it.last > o.last) items.set(k, it); }
  for (const s of [...a.skills, ...b.skills]) { const k = skillKey(s.t, s.label), o = skills.get(k); if (!o || s.last > o.last) skills.set(k, s); }
  const days = [...new Set([...(a.days ?? []), ...(b.days ?? [])])].sort().slice(-400);
  return { v: 1, items: [...items.values()].slice(0, MAX_ITEMS), skills: [...skills.values()], ...(days.length ? { days } : {}) };
}

const isNum = (x: unknown) => typeof x === "number" && Number.isFinite(x);
const isStr = (x: unknown) => typeof x === "string";
/** A store from untrusted JSON (localStorage or a backup file); invalid entries are dropped. */
export function parseStore(x: unknown): Store {
  const r = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
  const items = (Array.isArray(r.items) ? r.items : []).filter((i): i is Item => {
    const o = i as Record<string, unknown>;
    return !!o && isStr(o.t) && isNum(o.s) && isStr(o.o) && isNum(o.n) && isNum(o.i) && isStr(o.title) && isStr(o.label)
      && isNum(o.step) && (o.step as number) >= 0 && (o.step as number) < STEPS.length && isNum(o.due) && isNum(o.last);
  });
  const skills = (Array.isArray(r.skills) ? r.skills : []).filter((s): s is Skill => {
    const o = s as Record<string, unknown>;
    return !!o && isStr(o.t) && isStr(o.title) && isStr(o.label) && isStr(o.o) && [0, 1, 2, 3, 4].includes(o.level as number)
      && isNum(o.seen) && isNum(o.right) && isNum(o.last);
  });
  const days = (Array.isArray(r.days) ? r.days : []).filter((d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)).slice(-400);
  return { v: 1, items, skills, ...(days.length ? { days } : {}) };
}

// ---------------------------------------------------------------- browser storage
const KEY = "saab-learning-v1";
export function loadLearning(): Store {
  try { return parseStore(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { return empty(); }
}
export function saveLearning(s: Store): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(s)); window.dispatchEvent(new Event("saab-learning")); return true; } catch { return false; }
}
export function clearLearning() { try { localStorage.removeItem(KEY); window.dispatchEvent(new Event("saab-learning")); } catch { /* storage blocked */ } }

// ---------------------------------------------------------------- preferences
/** Rewards (review streak, milestones) are opt-in (P8: optional, small, tied to learning). */
const PREFS = "saab-prefs-v1";
export function loadRewards(): boolean { try { return JSON.parse(localStorage.getItem(PREFS) || "{}").rewards === true; } catch { return false; } }
export function saveRewards(on: boolean) { try { localStorage.setItem(PREFS, JSON.stringify({ rewards: on })); } catch { /* storage blocked */ } }
