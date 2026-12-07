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
/** A test of one skill sets its level only with at least MIN_TEST of its problems; in a
 *  mixed or review run a skill moves with at least MIN_MIXED of its problems. */
export const MIN_TEST = 4, MIN_MIXED = 2;
/** Mastered: while Proficient, MASTER_RIGHT right answers in reviews / mixed reviews, on at least MASTER_DAYS days. */
export const MASTER_RIGHT = 3, MASTER_DAYS = 2;

export const LEVELS = ["Not started", "Attempted", "Familiar", "Proficient", "Mastered"] as const;
export type Level = 0 | 1 | 2 | 3 | 4;

/** A missed problem waiting for review. step = index into STEPS of the next gap. */
export interface Item extends ItemRef { title: string; label: string; step: number; due: number; last: number }
/** A skill: test t, kind label ("" = the whole test), and options o that practice just it. */
/** proofs: days ("2026-12-06") of right answers in reviews while Proficient (toward Mastered). */
export interface Skill { t: string; title: string; label: string; o: string; level: Level; seen: number; right: number; last: number; prof?: number; proofs?: string[] }
/** days: local dates ("2026-12-06") with a review or mixed review done (the optional streak). */
export interface Store { v: 1; items: Item[]; skills: Skill[]; days?: string[] }
export const empty = (): Store => ({ v: 1, items: [], skills: [] });
export const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

export const itemKey = (r: ItemRef) => `${r.t}|${r.s}|${r.o}|${r.n}|${r.i}`;
export const skillKey = (t: string, label: string) => `${t}|${label}`;
export const skillName = (s: { title: string; label: string }) => (s.label ? `${s.title} · ${s.label}` : s.title);

/** One answered problem. score 0..1 (partial credit counts; < 1 is a miss). */
/** slip: the learner tagged a review miss as a slip (lib/confidence.ts): one step back, not to the start. */
export interface Outcome { ref: ItemRef; title: string; label: string; o: string; score: number; slip?: boolean }
/** "test": an ordinary test; "review": the review queue; "mixed": a mixed review. */
export type RunKind = "test" | "review" | "mixed";
export interface Change { t: string; title: string; label: string; from: Level; to: Level }
export interface RunResult { store: Store; changes: Change[]; queued: number; retired: number }

// A little slack so "tomorrow" is tomorrow even when the learner comes back a bit earlier in the day.
const dueIn = (now: number, days: number) => now + days * DAY - 4 * 3_600_000;
const HOUR = 3_600_000;

/** When an item at ladder index `step` comes back, given the gap it would normally get (days).
 *  With an exam date (`deadline`, ms, in the future) the rest of the ladder is squeezed so it
 *  fits before the exam (Cepeda: the best gap scales with the time left), and nothing is ever
 *  scheduled after it: the last review lands at least an hour before the deadline. Pure. */
export function scheduleDue(now: number, gapDays: number, step: number, deadline?: number): number {
  const normal = dueIn(now, gapDays);
  if (!deadline || deadline <= now) return normal;
  const left = (deadline - now) / DAY;
  const rest = STEPS.slice(Math.max(0, step)).reduce((a, b) => a + b, 0) || gapDays;
  let due = normal;
  if (rest > left) {
    const g = gapDays * (left / rest);
    due = Math.min(normal, now + g * DAY - (g >= 1 ? 4 * HOUR : 0));
  }
  due = Math.min(due, deadline - HOUR);
  return Math.max(due, now + Math.min(HOUR, (deadline - now) / 2));
}

/** Re-fit the queue to an exam date. Set (deadline in the future): items due after it are pulled
 *  in, as if just scheduled now. Cleared (no deadline): each item goes back to the plain ladder,
 *  its last answer + the gap of its step (never sooner than it already was). Steps never change. */
export function refit(store: Store, deadline: number | undefined, now: number): Store {
  const items = store.items.map((it) => {
    if (deadline && deadline > now) return it.due > deadline - HOUR ? { ...it, due: scheduleDue(now, STEPS[it.step], it.step, deadline) } : it;
    return { ...it, due: Math.max(it.due, dueIn(it.last, STEPS[it.step])) };
  });
  return { ...store, items };
}

/** Record a finished run: update the review queue and skill levels. Pure. */
/** levels: false records only the review queue (a run ended early says little about the skill).
 *  deadline: an exam date (ms, see loadExamDate) the review ladder is fitted before. */
export function recordRun(store: Store, outcomes: Outcome[], kind: RunKind, now: number, { levels = true, deadline }: { levels?: boolean; deadline?: number } = {}): RunResult {
  const items = new Map(store.items.map((it) => [itemKey(it), it]));
  const skills = new Map(store.skills.map((s) => [skillKey(s.t, s.label), { ...s }]));
  let queued = 0, retired = 0;

  // ---- review queue
  for (const o of outcomes) {
    const key = itemKey(o.ref), it = items.get(key), right = o.score >= 1;
    if (kind === "review" && it) {
      if (!right) {
        const step = o.slip ? Math.max(0, it.step - 1) : 0;
        items.set(key, { ...it, step, due: scheduleDue(now, STEPS[step], step, deadline), last: now }); continue;
      }
      const next = it.step + 1;
      if (next >= STEPS.length) { items.delete(key); retired++; continue; }
      // Coming back late is not penalised: the next gap is at least twice the time that actually passed.
      const waited = (now - it.last) / DAY, gap = Math.min(60, Math.max(STEPS[next], Math.round(2 * waited)));
      items.set(key, { ...it, step: next, due: scheduleDue(now, gap, next, deadline), last: now });
    } else if (!right) {
      if (!it) queued++;
      items.set(key, { ...o.ref, title: o.title, label: o.label, step: 0, due: scheduleDue(now, STEPS[0], 0, deadline), last: now });
    }
  }

  // ---- skill levels
  const by = new Map<string, Outcome[]>();
  for (const o of outcomes) { const k = skillKey(o.ref.t, o.label); by.set(k, [...(by.get(k) ?? []), o]); }
  const mixedRun = kind !== "test" || by.size > 1;
  const changes: Change[] = [];
  for (const [k, os] of levels ? by : []) {
    const first = os[0], got = os.reduce((s, o) => s + o.score, 0);
    const old = skills.get(k);
    const s: Skill = old ?? { t: first.ref.t, title: first.title, label: first.label, o: first.o, level: 0, seen: 0, right: 0, last: now };
    s.seen += os.length; s.right += got; s.last = now; s.title = first.title;
    if (kind === "test") s.o = first.o; // the newest way to practice just this skill
    const from = s.level;
    let to: Level = from;
    const pct = got / os.length, all = os.every((o) => o.score >= 1), none = os.every((o) => o.score <= 0);
    if (!mixedRun && os.length >= MIN_TEST) {
      // A test of this skill alone (Khan Academy's exercise rule); a weak
      // result costs one level, never two.
      if (all) to = Math.max(from, 3) as Level;
      else if (pct >= 0.7) to = Math.max(from, 2) as Level;
      else to = from >= 3 ? ((from - 1) as Level) : (Math.max(from, 1) as Level);
    } else if (mixedRun && os.length >= MIN_MIXED) {
      // Mixed or review run: up one level, at most to Proficient (Mastered is
      // earned below); everything missed: down one.
      if (all && from < 3) to = (from < 2 ? 2 : 3) as Level;
      else if (none) to = Math.max(1, from - 1) as Level;
      else if (from === 0) to = 1;
    } else if (from === 0) to = 1;
    // Toward Mastered: right answers in reviews and mixed reviews while
    // Proficient, on more than one day; any miss there starts the count again.
    if (mixedRun && to === 3 && from === 3) {
      if (os.some((o) => o.score < 1)) s.proofs = [];
      else {
        s.proofs = [...(s.proofs ?? []), ...os.map(() => dayKey(now))];
        if (s.proofs.length >= MASTER_RIGHT && new Set(s.proofs).size >= MASTER_DAYS) to = 4;
      }
    }
    if (to !== 3) delete s.proofs;
    if (to === 3 && from < 3) { s.prof = now; s.proofs = []; }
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
export function pickSession(due: Item[], n: number, per = PER_SKILL, first?: Set<string>): Item[] {
  // Items in `first` (confident misses, lib/confidence.ts) are taken before the rest.
  if (first?.size) due = [...due.filter((it) => first.has(itemKey(it))), ...due.filter((it) => !first.has(itemKey(it)))];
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

/** Skills for a mixed review: those still to master first, then mastered ones (retention), then attempted.
 *  Interleaving helps most between kinds that are easy to confuse, so after the first skill the
 *  pick prefers other kinds of the same test (up to two thirds of the session, at least 2 skills),
 *  then fills up from other tests. */
export function pickMixed(skills: Skill[], k: number, shuffleFn: <T>(xs: T[]) => T[]): Skill[] {
  const tier = (s: Skill) => (s.level === 2 || s.level === 3 ? 0 : s.level === 4 ? 1 : 2);
  const ordered = [0, 1, 2].flatMap((t) => shuffleFn(skills.filter((s) => s.level > 0 && tier(s) === t)));
  if (!ordered.length) return [];
  const first = ordered[0], cap = Math.max(2, Math.ceil((k * 2) / 3));
  const same = ordered.slice(1).filter((s) => s.t === first.t).slice(0, cap - 1);
  const picked = [first, ...same];
  return [...picked, ...ordered.filter((s) => !picked.includes(s))].slice(0, k);
}

/** A weekly rhythm (gentler than a streak): of the last 7 days, including today, how many had a review. */
export function rhythm(store: Store, now: number): { days: number; of: number } {
  const done = new Set(store.days ?? []), d = new Date(now);
  let n = 0;
  for (let i = 0; i < 7; i++) if (done.has(dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - i).getTime()))) n++;
  return { days: n, of: 7 };
}

/** What a Proficient skill still needs for Mastered, in words ("" otherwise). */
export function toMastered(s: Skill): string {
  if (s.level !== 3) return "";
  const got = s.proofs ?? [], need = Math.max(0, MASTER_RIGHT - got.length), days = new Set(got).size;
  if (need > 0) return `${need} more right in reviews${days < MASTER_DAYS && got.length + need >= MASTER_RIGHT ? ", on more than one day" : ""} for Mastered`;
  return "1 more right in a review, on another day, for Mastered";
}

/** The review streak: days in a row with a review, ending today (or yesterday, if today's is
 *  still to do). Every 7 days in a row earns a freeze (at most 1 kept), which covers one missed
 *  day by itself — Brilliant's streak charge, so one busy day doesn't wipe out weeks. */
export function streakInfo(store: Store, now: number): { days: number; freezes: number } {
  const done = new Set(store.days ?? []);
  if (!done.size) return { days: 0, freezes: 0 };
  const today = dayKey(now), first = [...done].sort()[0];
  const [y, m, d] = first.split("-").map(Number);
  let n = 0, f = 0;
  for (let i = 0; ; i++) {
    const k = dayKey(new Date(y, m - 1, d + i).getTime()); // calendar days, safe across DST
    if (k > today) break;
    if (done.has(k)) { n++; if (n % 7 === 0) f = Math.min(1, f + 1); }
    else if (k === today) continue; // today's review is still to do
    else if (n > 0 && f > 0) f--;   // a freeze covers the missed day
    else n = 0;
  }
  return { days: n, freezes: f };
}
export const streak = (store: Store, now: number) => streakInfo(store, now).days;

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
      && isNum(o.step) && (o.step as number) >= 0 && (o.step as number) < STEPS.length && isNum(o.due) && isNum(o.last)
      && (o.cid === undefined || (isStr(o.cid) && /^[a-z0-9-]+\/[a-z0-9-]+#\d+$/.test(o.cid as string)));
  });
  const skills = (Array.isArray(r.skills) ? r.skills : []).filter((s): s is Skill => {
    const o = s as Record<string, unknown>;
    return !!o && isStr(o.t) && isStr(o.title) && isStr(o.label) && isStr(o.o) && [0, 1, 2, 3, 4].includes(o.level as number)
      && isNum(o.seen) && isNum(o.right) && isNum(o.last)
      && (o.proofs === undefined || (Array.isArray(o.proofs) && o.proofs.length <= 50 && o.proofs.every((d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d))));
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

// ---------------------------------------------------------------- exam date (P2-3)
/** An optional exam / test date, kept in this browser: reviews are fitted before it. */
const EXAM = "saab-exam-date";
/** End of a local day "2027-01-15" in ms (23:59:59.999), or undefined if malformed. */
export function endOfDay(day: string): number | undefined {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!m) return undefined;
  const t = new Date(+m[1], +m[2] - 1, +m[3] + 1).getTime() - 1;
  return Number.isFinite(t) ? t : undefined;
}
/** The stored exam day ("2027-01-15"), or "" (none). */
export function loadExamDay(): string { try { return localStorage.getItem(EXAM) ?? ""; } catch { return ""; } }
/** The exam date as a deadline (ms, end of that day) while it is still ahead; undefined otherwise. */
export function loadExamDate(now = Date.now()): number | undefined {
  const t = endOfDay(loadExamDay());
  return t !== undefined && t > now ? t : undefined;
}
/** Set ("2027-01-15") or clear ("") the exam date, and re-fit the review queue to it. */
export function saveExamDate(day: string, now = Date.now()): boolean {
  try {
    if (day && endOfDay(day) !== undefined) localStorage.setItem(EXAM, day); else localStorage.removeItem(EXAM);
    return saveLearning(refit(loadLearning(), loadExamDate(now), now));
  } catch { return false; }
}
