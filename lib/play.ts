// Daily practice (/play, docs/PLAY.md): one button, and the site picks the problems.
// This file is the pure part: the tracks (ordered lists of lessons), what a session is made
// of, how a finished session is recorded, the starting quiz, stars and pets. It adds no
// scoring of its own:
//   - levels and the review queue are lib/learning.ts's (recordRun), so progress made here
//     shows on the Progress page and the other way round;
//   - a star is a level drawn differently: Familiar 1, Proficient 2, Mastered 3;
//   - a pet hatches when a lesson is Mastered. Nothing is earned by doing more.
// A TRACK is configuration over tests that already exist: a lesson is a test plus the options
// that practise just one of its skills. Grade 3 comes from its lesson metadata; other tracks
// are listed by hand below (tests/play.test.ts checks every one against the registry).
// Unit-tested in tests/play.test.ts; the browser storage wrapper is at the end.
import META from "./tests/grade3/meta.json";
import type { ItemRef } from "./problem";
import { MASTER_RIGHT, dayKey, dueItems, pickSession, recordRun, skillKey, type Change, type Item, type Level, type Outcome, type Skill, type Store } from "./learning";

// ---------------------------------------------------------------- tracks and lessons
/** One lesson: test t, the skill label its problems carry ("" = the whole test), and the options
 *  o that practise just it. name: what the child sees. at: its place in the track's order. */
export interface Lesson { track: string; t: string; title: string; topic: string; label: string; name: string; o: string; objective: string; challenge: boolean; key: string; at: number; n: number }
/** A topic: one test and its lessons, in order (n = a lesson's place in it). */
export interface Topic { t: string; title: string; name: string; lessons: Lesson[] }
/** A group of topics on the skill map. `c` is the world's colour. */
export interface World { name: string; c: string; topics: string[] }
/** One step of the starting quiz: a topic, asked through two of its lessons (the middle one and
 *  the last one, Challenge left out; a one-lesson topic is asked twice). Both right: the topic's
 *  lessons start at Familiar. A miss or "I don't know yet" ends that world's strand. */
export interface Probe { world: number; topic: Topic; lessons: [Lesson, Lesson] }
export interface Track { id: string; name: string; blurb: string; topics: Topic[]; lessons: Lesson[]; worlds: World[]; probes: Probe[]; tips: Record<string, string> }

interface TopicDef { t: string; title: string; name: string; lessons: { label: string; name?: string; o: string; objective?: string; challenge?: boolean }[] }
function makeTrack(id: string, name: string, blurb: string, defs: TopicDef[], worlds: World[], tips: Record<string, string>): Track {
  // Topics in the order of the worlds, so the map and the practice order agree.
  const order = worlds.flatMap((w) => w.topics);
  const topics = [...defs].sort((a, b) => order.indexOf(a.t) - order.indexOf(b.t)).map((d): Topic => ({
    t: d.t, title: d.title, name: d.name,
    lessons: d.lessons.map((l, n): Lesson => ({ track: id, t: d.t, title: d.title, topic: d.name, label: l.label, name: l.name ?? (l.label || d.name), o: l.o, objective: l.objective ?? "", challenge: !!l.challenge, key: skillKey(d.t, l.label), at: 0, n })),
  }));
  const lessons = topics.flatMap((t) => t.lessons).map((l, at) => Object.assign(l, { at }));
  const probes = worlds.flatMap((w, world) => w.topics.map((tid): Probe => {
    const topic = topics.find((t) => t.t === tid)!, ls = topic.lessons.filter((l) => !l.challenge);
    return { world, topic, lessons: [ls[Math.floor((ls.length - 1) / 2)], ls[ls.length - 1]] };
  }));
  return { id, name, blurb, topics, lessons, worlds, probes, tips };
}

// ---- Grade 3: every lesson of the Grade 3 suites (kind 0 is "All lessons mixed").
interface Meta { id: string; title: string; options?: { label: string; choices: string[]; notes?: (string | null)[] }[] }
const GRADE3 = makeTrack("grade3", "Grade 3", "A full year of third-grade math, lesson by lesson",
  (META as Meta[]).map((m) => {
    const g = m.options?.[0];
    return { t: m.id, title: m.title, name: m.title.replace(/^Grade 3 · /, ""),
      lessons: (g?.choices ?? []).slice(1).map((label, i) => ({ label, o: `${i + 1}.0`, objective: (g?.notes?.[i + 1] ?? "").replace(/^Objective: /, ""), challenge: label === "Challenge" })) };
  }), [
    { name: "Numbers to 10,000", c: "#22a55b", topics: ["grade3-2020a-1"] },
    { name: "Adding and subtracting", c: "#4f6fe8", topics: ["grade3-2020a-2", "grade3-2020a-3"] },
    { name: "Multiplying and dividing", c: "#e0a008", topics: ["grade3-2020a-4", "grade3-2020a-5", "grade3-a8"] },
    { name: "Word problems", c: "#ea7a1f", topics: ["grade3-2020a-6"] },
    { name: "Fractions", c: "#e0559a", topics: ["grade3-ch7"] },
    { name: "Money and time", c: "#12a3b8", topics: ["grade3-money", "grade3-ch10", "grade3-time-temp"] },
    { name: "Measuring", c: "#8a63e6", topics: ["grade3-ch8", "grade3-length", "grade3-customary"] },
    { name: "Shapes and graphs", c: "#d6583f", topics: ["grade3-ch9", "grade3-ch11", "grade3-ch12", "grade3-shapes"] },
  ], {
    "grade3-2020a-1": "Read big numbers aloud from signs, receipts and page counts, then ask which digit is in the hundreds place and what it is worth.",
    "grade3-2020a-2": "Before adding on paper, ask for a rough answer first: 398 + 205 is about 400 + 200. It catches most slips.",
    "grade3-2020a-3": "Check a subtraction by adding back: if 402 − 158 = 244, then 244 + 158 should be 402.",
    "grade3-2020a-4": "Two or three facts at a time, not the whole table. Double, then double again: 8 × 6 is double 4 × 6.",
    "grade3-2020a-5": "Split the bigger number: 4 × 23 is 4 × 20 and 4 × 3. Say both parts aloud before adding them.",
    "grade3-a8": "Share real things: 17 crackers among 3 plates. How many each, and how many are left over?",
    "grade3-2020a-6": "Draw a bar for each amount before any arithmetic. Ask what the question wants: the total, the gap, or one share.",
    "grade3-ch7": "Cut a sandwich into equal parts. The bottom number is how many equal parts; the top is how many you take.",
    "grade3-money": "Let them pay with coins and count the change back up from the price to what was handed over.",
    "grade3-ch10": "Ask the time from a clock with hands twice a day, and how many minutes until the next hour.",
    "grade3-time-temp": "Plan something together: it starts at 3:40 and takes 35 minutes. When does it end?",
    "grade3-ch8": "Read the labels in the kitchen: which holds more, 750 mL or 1 L? Which is heavier, 400 g or 1 kg?",
    "grade3-length": "Measure a table in centimeters, then say it in meters and centimeters.",
    "grade3-customary": "Use a ruler and a measuring cup: how many inches in a foot, how many cups in a pint?",
    "grade3-ch9": "Count floor tiles: the tiles inside a rectangle are its area; the tile edges around the outside are its perimeter.",
    "grade3-ch11": "Tally something for a week (weather, pets on the street) and draw a bar graph where one square stands for 2.",
    "grade3-ch12": "Go on a corner hunt: find right angles and pairs of parallel lines in a room.",
    "grade3-shapes": "Fold paper shapes in half to test for a line of symmetry.",
  });

// ---- Elementary: the one-topic elementary tests. A test without kinds is one lesson, whose
// problems carry no skill label; a test with kinds gives one lesson per kind (its mixed kind
// left out), in the order the skills build on each other.
const one = (t: string, title: string, name: string, objective: string, o = "0"): TopicDef => ({ t, title, name, lessons: [{ label: "", o, objective }] });
const ELEMENTARY = makeTrack("elementary", "Elementary", "Place value, division, fractions, time, measuring, shapes, factors and primes", [
  one("place-value", "Place Value", "Place value", "Digits and their places, numbers in words, comparing and rounding."),
  { t: "word-problems", title: "Word Problems: Everyday Math", name: "Word problems", lessons: [
    { label: "Two-step problems", o: "0.0", objective: "Stories that take two steps to solve." },
    { label: "Money", o: "1.0", objective: "Coins, prices and change." },
    { label: "Fractions in stories", o: "2.0", objective: "Fractions of things shared, eaten and left over." },
  ] },
  { t: "long-division", title: "Long Division", name: "Long division", lessons: [
    { label: "Quotient (dividing by 2–9)", name: "Long division: the quotient", o: "1", objective: "Divide a three- or four-digit number by a one-digit number." },
    { label: "Remainder (dividing by 2–9)", name: "Long division: the remainder", o: "2", objective: "Find what is left over after dividing by a one-digit number." },
    { label: "Remainder (dividing by 5–12)", name: "Dividing by bigger numbers", o: "3", objective: "Find the remainder when dividing by numbers up to 12." },
  ] },
  one("fractions-of-a-picture", "Fractions of a Picture", "Fractions of a picture", "What fraction of a pie, a rectangle or a group of shapes is colored."),
  one("equivalent-fractions", "Equivalent Fractions", "Equivalent fractions", "Find the missing number that makes two fractions equal."),
  one("compare-fractions", "Comparing Fractions", "Comparing fractions", "Decide which of two fractions is greater, using a common denominator.", ""),
  { t: "mixed-whole-fractions", title: "Mixed, Whole and Number-Line Fractions", name: "Mixed numbers", lessons: [
    { label: "Mixed numbers (disks)", name: "Mixed numbers", o: "1", objective: "Read a mixed number from a picture of disks." },
    { label: "Whole numbers as fractions (disks)", name: "Whole numbers as fractions", o: "2", objective: "Write a whole number as a fraction." },
    { label: "Points on a number line", name: "Fractions on a number line", o: "3", objective: "Read a fraction or mixed number from a point on the number line." },
  ] },
  { t: "reading-a-clock", title: "Reading a Clock", name: "Reading a clock", lessons: [
    { label: "Minutes past the hour", o: "1", objective: "Read a clock as minutes past the hour." },
    { label: "As h:mm", name: "Clock times as h:mm", o: "2", objective: "Read a clock and write the time as h:mm." },
    { label: "Minutes to the hour", o: "3", objective: "Read a clock as minutes to the next hour." },
  ] },
  { t: "converting-time", title: "Converting Time", name: "Converting time", lessons: [
    { label: "Hours and minutes → minutes", name: "Hours to minutes", o: "1", objective: "Change hours and minutes into minutes." },
    { label: "Minutes → hours and minutes", name: "Minutes to hours", o: "2", objective: "Change minutes into hours and minutes." },
  ] },
  { t: "add-subtract-time", title: "Adding and Subtracting Time", name: "Adding and subtracting time", lessons: [
    { label: "Adding (no carrying)", name: "Adding time", o: "1", objective: "Add hours and minutes." },
    { label: "Adding with carrying", name: "Adding time, carrying an hour", o: "2", objective: "Add hours and minutes when the minutes pass 60." },
    { label: "Subtracting (no borrowing)", name: "Subtracting time", o: "3", objective: "Subtract hours and minutes." },
    { label: "Subtracting, same hours", name: "Subtracting time within the hour", o: "4", objective: "Subtract times in the same hour." },
    { label: "Subtracting with borrowing", name: "Subtracting time, borrowing an hour", o: "5", objective: "Subtract hours and minutes when an hour must be traded for 60 minutes." },
  ] },
  one("time-number-line", "Elapsed Time on a Number Line", "Elapsed time", "How much time has passed, across the hour, noon and midnight."),
  { t: "measurement", title: "Measurement", name: "Measuring", lessons: [
    { label: "Rulers and metric units", name: "Reading a ruler", o: "0.0", objective: "Read a ruler to the nearest half, quarter or eighth of an inch." },
    { label: "Metric units only (kg, L, km, m)", name: "Metric units", o: "1.0", objective: "Change between kilograms and grams, liters and milliliters, kilometers and meters." },
  ] },
  { t: "shapes", title: "Shapes: Polygons and Congruence", name: "Shapes", lessons: [
    { label: "Polygons", o: "1.0", objective: "Name polygons by their sides." },
    { label: "Regular polygons", o: "2.0", objective: "Tell regular polygons from the rest." },
    { label: "Congruent shapes", o: "3.0", objective: "Find shapes with the same size and shape." },
  ] },
  one("parallel-perpendicular", "Angles, Parallel and Perpendicular Lines", "Angles and lines", "Right angles, parallel lines and perpendicular lines."),
  one("area-perimeter", "Area and Perimeter", "Area and perimeter", "Count unit squares for area and edges for perimeter."),
  one("multiples-factors", "Multiples and Factors", "Multiples and factors", "Multiples, factors and common factors."),
  one("primes", "Prime Numbers", "Prime numbers", "Primes, composites and prime factors."),
], [
  { name: "Numbers", c: "#22a55b", topics: ["place-value"] },
  { name: "Word problems", c: "#ea7a1f", topics: ["word-problems"] },
  { name: "Division", c: "#e0a008", topics: ["long-division"] },
  { name: "Fractions", c: "#e0559a", topics: ["fractions-of-a-picture", "equivalent-fractions", "compare-fractions", "mixed-whole-fractions"] },
  { name: "Time", c: "#12a3b8", topics: ["reading-a-clock", "converting-time", "add-subtract-time", "time-number-line"] },
  { name: "Measuring", c: "#4f6fe8", topics: ["measurement"] },
  { name: "Shapes", c: "#d6583f", topics: ["shapes", "parallel-perpendicular", "area-perimeter"] },
  { name: "Factors and primes", c: "#8a63e6", topics: ["multiples-factors", "primes"] },
], {
  "place-value": "Read big numbers aloud from signs and receipts, then ask what one of the digits is worth.",
  "word-problems": "Ask for the story back in their own words before any arithmetic: what do we know, and what is the question?",
  "long-division": "Share real things in equal groups first, then write the same sharing as a long division, one digit at a time.",
  "fractions-of-a-picture": "Cut a sandwich or fold paper into equal parts. The bottom number is how many equal parts; the top is how many you take.",
  "equivalent-fractions": "Fold a paper strip in half, then in half again: one half is the same as two quarters.",
  "compare-fractions": "Use two equal strips of paper folded into different numbers of parts, and lay them side by side.",
  "mixed-whole-fractions": "Count pizza slices: 5 quarter slices make one whole pizza and one quarter more.",
  "reading-a-clock": "Ask the time from a clock with hands twice a day, and how many minutes until the next hour.",
  "converting-time": "A film lasts 95 minutes. How many hours and minutes is that?",
  "add-subtract-time": "Plan something together: it starts at 3:40 and takes 35 minutes. When does it end?",
  "measurement": "Measure things around the house with a ruler, and read the weights and volumes on food labels.",
  "time-number-line": "Work out how long something lasted: it starts at 11:15 and ends at 3:55. Jump to the next hour first.",
  "shapes": "Count the sides of signs and tiles and name the shapes: triangle, quadrilateral, pentagon, hexagon, octagon.",
  "parallel-perpendicular": "Go on a corner hunt: find right angles and pairs of parallel lines in a room.",
  "area-perimeter": "Count floor tiles: the tiles inside a shape are its area; the tile edges around the outside are its perimeter.",
  "multiples-factors": "Arrange 12 coins in every rectangle you can. Each rectangle's sides are a pair of factors.",
  "primes": "Try to arrange 7, then 9, coins in a rectangle with more than one row. A prime number only makes a single line.",
});

export const TRACKS: Track[] = [GRADE3, ELEMENTARY];
export const DEFAULT_TRACK = GRADE3.id;
export const trackOf = (id: string): Track => TRACKS.find((t) => t.id === id) ?? GRADE3;
const BY_KEY = new Map(TRACKS.flatMap((tr) => tr.lessons.map((l) => [l.key, l] as const)));
const IN_TRACK = new Map(TRACKS.flatMap((tr) => tr.topics.map((t) => [t.t, tr] as const)));
/** The lesson with this skill key ("test|label"), in any track. */
export const lessonByKey = (key: string) => BY_KEY.get(key);
export const lessonOf = (t: string, label: string) => BY_KEY.get(skillKey(t, label));
/** Is test t part of this track (or, without one, of any track)? */
export const inTrack = (t: string, track?: Track) => (track ? IN_TRACK.get(t) === track : IN_TRACK.has(t));
export const topicOf = (track: Track, t: string) => track.topics.find((x) => x.t === t);

// ---------------------------------------------------------------- levels, stars, locks
export type Levels = Map<string, Skill>;
/** The levels of every lesson in a track (or, without one, in every track), by skill key. */
export const levelsOf = (store: Store, track?: Track): Levels => new Map(store.skills.filter((s) => inTrack(s.t, track)).map((s) => [skillKey(s.t, s.label), s]));
export const levelOf = (lv: Levels, l: Lesson): Level => lv.get(l.key)?.level ?? 0;
/** Stars are levels drawn differently: Familiar 1, Proficient 2, Mastered 3. */
export const stars = (level: number) => Math.max(0, Math.min(3, level - 1));
export const totalStars = (track: Track, lv: Levels) => track.lessons.reduce((n, l) => n + stars(levelOf(lv, l)), 0);
/** How far a Proficient lesson's egg is toward hatching: right review answers so far, of MASTER_RIGHT. */
export const eggProgress = (s: Skill | undefined) => Math.min(MASTER_RIGHT, s?.level === 3 ? s.proofs?.length ?? 0 : 0);

/** The lesson before this one in its topic (undefined for a topic's first lesson). */
export const before = (l: Lesson) => (l.n > 0 ? topicOf(trackOf(l.track), l.t)?.lessons[l.n - 1] : undefined);
/** A lesson can be opened from the map once it has been started, when it is the first of its
 *  topic, or when the lesson before it has a star. Grown-ups can unlock everything. */
export function isOpen(l: Lesson, lv: Levels, unlockAll = false): boolean {
  if (unlockAll || levelOf(lv, l) > 0) return true;
  const prev = before(l);
  return !prev || levelOf(lv, prev) >= 2;
}

// ---------------------------------------------------------------- what a session is made of
/** new: a lesson being learned (enough problems to set its level); grow: a Familiar lesson, two
 *  problems to confirm it; proof: one problem of a Proficient lesson, toward Mastered. */
export type SlotKind = "new" | "grow" | "proof";
export interface Slot { kind: SlotKind; lesson: Lesson; count: number }
export interface Plan { slots: Slot[]; review: Item[] }
export const TARGETS = [6, 10, 15] as const;
/** Problems of a new lesson: at least MIN_TEST (lib/learning.ts) so the run can set its level. */
export const NEW_MIN = 4, NEW_MAX = 6;

// Most per session of: due review problems, Familiar lessons to confirm, Proficient lessons to
// prove, new lessons. A lesson needs 3 right proofs to be Mastered, so a session proves about
// three times as many lessons as it starts: otherwise Proficient lessons pile up unmastered.
const caps = (target: number) => (target <= 6 ? { r: 2, g: 1, p: 2, n: 1 } : target <= 10 ? { r: 3, g: 2, p: 4, n: 2 } : { r: 3, g: 3, p: 6, n: 3 });

/** The lessons "new" slots are drawn from, in order: not yet Familiar, Challenge lessons left
 *  out (they stay optional, on the map). `focus`: a topic to take first (what the class is doing). */
export function nextLessons(track: Track, lv: Levels, focus = ""): Lesson[] {
  const todo = track.lessons.filter((l) => !l.challenge && levelOf(lv, l) < 2);
  return focus ? [...todo.filter((l) => l.t === focus), ...todo.filter((l) => l.t !== focus)] : todo;
}

/** Today's session, by priority: one new lesson, missed problems that are due, Familiar lessons
 *  to confirm, Proficient lessons to prove, then more new lessons while there is room. About
 *  `target` problems. Pure: the same store and time give the same plan. */
export function planSession(track: Track, store: Store, now: number, o: { target?: number; focus?: string } = {}): Plan {
  const target = o.target ?? 10, cap = caps(target), lv = levelsOf(store, track), today = dayKey(now);
  const fresh = nextLessons(track, lv, o.focus);
  const last = (l: Lesson) => lv.get(l.key)?.last ?? 0;
  // Familiar: the ones earned by practising first, then those the starting quiz placed there.
  const fam = track.lessons.filter((l) => levelOf(lv, l) === 2)
    .sort((a, b) => Number(!(lv.get(a.key)?.seen)) - Number(!(lv.get(b.key)?.seen)) || last(a) - last(b) || a.at - b.at);
  // Proficient: those with no right review answer yet today first (Mastered needs two days),
  // then the ones closest to Mastered.
  const proofs = (l: Lesson) => lv.get(l.key)?.proofs ?? [];
  const provedToday = (l: Lesson) => Number(proofs(l).includes(today));
  const prof = track.lessons.filter((l) => levelOf(lv, l) === 3).sort((a, b) => provedToday(a) - provedToday(b) || proofs(b).length - proofs(a).length || last(a) - last(b) || a.at - b.at);

  const slots: Slot[] = [];
  let room = target, news = 0;
  const addNew = () => { slots.push({ kind: "new", lesson: fresh[news++], count: NEW_MIN }); room -= NEW_MIN; };
  if (fresh.length) addNew();
  const due = dueItems(store, now).filter((it) => inTrack(it.t, track));
  const review = pickSession(due, Math.max(0, Math.min(cap.r, room)), 2);
  room -= review.length;
  for (const l of fam.slice(0, cap.g)) if (room >= 2) { slots.push({ kind: "grow", lesson: l, count: 2 }); room -= 2; }
  for (const l of prof.slice(0, cap.p)) if (room >= 1) { slots.push({ kind: "proof", lesson: l, count: 1 }); room -= 1; }
  while (room >= NEW_MIN && news < cap.n && news < fresh.length) addNew();
  // Room left over: one more problem for each new lesson, then more lessons to prove or confirm.
  const mine = slots.filter((s) => s.kind === "new");
  for (let i = 0; room > 0 && mine.length && mine.some((s) => s.count < NEW_MAX); i = (i + 1) % mine.length)
    if (mine[i].count < NEW_MAX) { mine[i].count++; room--; }
  const used = new Set(slots.map((s) => s.lesson.key));
  for (const l of prof) if (room >= 1 && !used.has(l.key)) { slots.push({ kind: "proof", lesson: l, count: 1 }); used.add(l.key); room--; }
  for (const l of fam) if (room >= 2 && !used.has(l.key)) { slots.push({ kind: "grow", lesson: l, count: 2 }); used.add(l.key); room -= 2; }
  // Everything is learned: keep the Mastered lessons fresh, the longest unseen first.
  if (!fresh.length) {
    const kept = track.lessons.filter((l) => levelOf(lv, l) === 4 && !used.has(l.key)).sort((a, b) => last(a) - last(b) || a.at - b.at);
    for (const l of kept) if (room >= 1) { slots.push({ kind: "proof", lesson: l, count: 1 }); room--; }
  }
  return { slots, review };
}
/** A session of one lesson, chosen on the map. */
export const lessonPlan = (l: Lesson, count = 5): Plan => ({ slots: [{ kind: "new", lesson: l, count }], review: [] });
export const planSize = (p: Plan) => p.review.length + p.slots.reduce((n, s) => n + s.count, 0);

// ---------------------------------------------------------------- recording a session
/** review: a due problem from the review queue. Problems brought back inside the session
 *  ("again, new numbers") are practice only and are never recorded. */
export type Group = SlotKind | "review";
export interface Answered { ref: ItemRef; title: string; label: string; o: string; score: number; group: Group }
export interface Recorded { store: Store; changes: Change[]; queued: number; retired: number }

/** Record a finished session with the site's own rules (lib/learning.ts recordRun): each new
 *  lesson as a test of that lesson, lessons being confirmed or proved as a mixed review, due
 *  problems as a review. `partial` (stopped early): the review queue only, no level changes. */
export function recordSession(store: Store, answers: Answered[], now: number, o: { partial?: boolean; deadline?: number } = {}): Recorded {
  const out = (a: Answered): Outcome => ({ ref: a.ref, title: a.title, label: a.label, o: a.o, score: a.score });
  const all: Change[] = [];
  let queued = 0, retired = 0, cur = store;
  const run = (as: Answered[], kind: "test" | "mixed" | "review") => {
    if (!as.length) return;
    const r = recordRun(cur, as.map(out), kind, now, { levels: !o.partial, deadline: o.deadline });
    cur = r.store; queued += r.queued; retired += r.retired; all.push(...r.changes);
  };
  const news = new Map<string, Answered[]>();
  for (const a of answers) if (a.group === "new") { const k = skillKey(a.ref.t, a.label); news.set(k, [...(news.get(k) ?? []), a]); }
  for (const as of news.values()) run(as, "test");
  run(answers.filter((a) => a.group === "grow" || a.group === "proof"), "mixed");
  run(answers.filter((a) => a.group === "review"), "review");
  // A skill touched by two of the runs: one change, from where it started to where it ended.
  const merged = new Map<string, Change>();
  for (const c of all) { const k = skillKey(c.t, c.label), m = merged.get(k); merged.set(k, m ? { ...m, to: c.to } : c); }
  return { store: cur, changes: [...merged.values()].filter((c) => c.from !== c.to), queued, retired };
}

// ---------------------------------------------------------------- the starting quiz
/** After probe i: the next probe to ask (undefined: the quiz is over). passed: both answers right. */
export function nextProbe(track: Track, i: number, passed: boolean): number | undefined {
  const ps = track.probes, j = passed ? i + 1 : ps.findIndex((p, k) => k > i && p.world !== ps[i].world);
  return j >= 0 && j < ps.length ? j : undefined;
}
/** Start the lessons of the topics the quiz passed at Familiar. Never lowers a level; practice
 *  then confirms each one (two problems) before it can be Proficient. */
export function applyPlacement(store: Store, track: Track, passed: string[], now: number): Store {
  const skills = new Map(store.skills.map((s) => [skillKey(s.t, s.label), s]));
  for (const id of passed) for (const l of topicOf(track, id)?.lessons ?? []) {
    if (l.challenge) continue;
    const old = skills.get(l.key);
    if (old && old.level >= 2) continue;
    skills.set(l.key, { ...(old ?? { t: l.t, title: l.title, label: l.label, o: l.o, seen: 0, right: 0 }), level: 2, last: now });
  }
  return { ...store, skills: [...skills.values()] };
}

// ---------------------------------------------------------------- pets and the practice record
/** A pet: hatched when lesson k was Mastered, and kept from then on. kind and hue pick its drawing. */
export interface Pet { k: string; when: number; name: string; kind: number; hue: number }
export const PET_KINDS = 6;
export const PET_NAMES = ["Biscuit", "Clover", "Pip", "Waddles", "Mango", "Hoot", "Pebble", "Sunny", "Maple", "Ziggy", "Olive", "Peanut", "Comet", "Daisy", "Finn", "Juno", "Kiwi", "Luna", "Moss", "Nori", "Otto", "Poppy", "Quill", "Rolo", "Sage", "Toby", "Uma", "Violet", "Wren", "Yoshi", "Zuzu", "Acorn", "Bean", "Coco", "Dot", "Echo", "Fig", "Gus", "Honey", "Iggy"];
/** n: problems answered; first: right on the first try; ms: time spent; runs: sessions finished. */
export interface DayStat { n: number; first: number; ms: number; runs: number }
export interface Prefs { pets: boolean; unlock: boolean; aloud: boolean; target: number; focus: string }
/** track: the track being practised. placed: per track, when its starting quiz was done
 *  (1: skipped; absent: not yet). buddy: the pet shown as the child's buddy. */
export interface PlayStore { v: 1; name: string; track: string; placed: Record<string, number>; off: boolean; buddy: string; pets: Pet[]; days: Record<string, DayStat>; prefs: Prefs }
export const DEFAULT_PREFS: Prefs = { pets: true, unlock: false, aloud: false, target: 10, focus: "" };
export const emptyPlay = (): PlayStore => ({ v: 1, name: "", track: DEFAULT_TRACK, placed: {}, off: false, buddy: "", pets: [], days: {}, prefs: { ...DEFAULT_PREFS } });

function hash(s: string): number { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
/** The pet a lesson hatches: always the same one for the same lesson. */
export function petFor(key: string, when: number, taken: string[] = []): Pet {
  const h = hash(key), free = PET_NAMES.filter((n) => !taken.includes(n));
  return { k: key, when, kind: h % PET_KINDS, hue: (h >>> 8) % 360, name: (free.length ? free : PET_NAMES)[(h >>> 4) % (free.length || PET_NAMES.length)] };
}
/** Hatch a pet for every Mastered lesson, of any track, that has none yet (also ones mastered on
 *  the site's own review pages). Pets are never taken away, whatever happens to the level later. */
export function syncPets(play: PlayStore, store: Store, now: number): { play: PlayStore; hatched: Pet[] } {
  const have = new Set(play.pets.map((p) => p.k)), lv = levelsOf(store), hatched: Pet[] = [];
  for (const l of TRACKS.flatMap((t) => t.lessons)) {
    if (have.has(l.key) || (lv.get(l.key)?.level ?? 0) < 4) continue;
    hatched.push(petFor(l.key, now, [...play.pets, ...hatched].map((p) => p.name)));
  }
  return hatched.length ? { play: { ...play, pets: [...play.pets, ...hatched] }, hatched } : { play, hatched };
}
export function addDay(play: PlayStore, now: number, add: { n: number; first: number; ms: number }): PlayStore {
  const k = dayKey(now), d = play.days[k] ?? { n: 0, first: 0, ms: 0, runs: 0 };
  const days = { ...play.days, [k]: { n: d.n + add.n, first: d.first + add.first, ms: d.ms + Math.max(0, add.ms), runs: d.runs + 1 } };
  // Keep about a year.
  const keys = Object.keys(days).sort();
  for (const old of keys.slice(0, Math.max(0, keys.length - 400))) delete days[old];
  return { ...play, days };
}
/** The last `n` calendar days, oldest first, each with its record (or none). */
export function lastDays(play: PlayStore, now: number, n: number): { day: string; date: Date; stat?: DayStat }[] {
  const d = new Date(now);
  return Array.from({ length: n }, (_, i) => {
    const date = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (n - 1 - i)), day = dayKey(date.getTime());
    return { day, date, stat: play.days[day] };
  });
}

const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
/** A play store from untrusted JSON (localStorage or a backup file); invalid parts are dropped. */
export function parsePlay(x: unknown): PlayStore {
  const r = (x && typeof x === "object" ? x : {}) as Record<string, unknown>, out = emptyPlay();
  if (typeof r.name === "string") out.name = r.name.slice(0, 24);
  if (typeof r.track === "string" && TRACKS.some((t) => t.id === r.track)) out.track = r.track;
  // Before there were tracks, `placed` was one number: Grade 3's.
  if (isNum(r.placed)) { if (r.placed) out.placed[GRADE3.id] = r.placed; }
  else if (r.placed && typeof r.placed === "object") for (const t of TRACKS) { const v = (r.placed as Record<string, unknown>)[t.id]; if (isNum(v) && v) out.placed[t.id] = v; }
  out.off = r.off === true;
  out.pets = (Array.isArray(r.pets) ? r.pets : []).filter((p): p is Pet => {
    const o = p as Record<string, unknown>;
    return !!o && typeof o.k === "string" && BY_KEY.has(o.k) && isNum(o.when) && typeof o.name === "string" && isNum(o.kind) && isNum(o.hue);
  }).map((p) => ({ k: p.k, when: p.when, name: p.name.slice(0, 24), kind: Math.abs(Math.floor(p.kind)) % PET_KINDS, hue: Math.abs(Math.floor(p.hue)) % 360 }))
    .filter((p, i, a) => a.findIndex((q) => q.k === p.k) === i);
  if (typeof r.buddy === "string" && out.pets.some((p) => p.k === r.buddy)) out.buddy = r.buddy;
  const days = r.days && typeof r.days === "object" ? r.days as Record<string, unknown> : {};
  for (const [k, v] of Object.entries(days)) {
    const d = v as Record<string, unknown>;
    if (/^\d{4}-\d{2}-\d{2}$/.test(k) && d && isNum(d.n) && isNum(d.first) && isNum(d.ms) && isNum(d.runs)) out.days[k] = { n: d.n, first: d.first, ms: d.ms, runs: d.runs };
  }
  const p = (r.prefs && typeof r.prefs === "object" ? r.prefs : {}) as Record<string, unknown>;
  out.prefs = {
    pets: p.pets !== false, unlock: p.unlock === true, aloud: p.aloud === true,
    target: (TARGETS as readonly number[]).includes(p.target as number) ? p.target as number : DEFAULT_PREFS.target,
    focus: typeof p.focus === "string" && inTrack(p.focus) ? p.focus : "",
  };
  return out;
}
/** Two play stores as one (restoring a backup): every pet, the busier record of each day, this browser's settings. */
export function mergePlay(a: PlayStore, b: PlayStore): PlayStore {
  const pets = [...a.pets, ...b.pets.filter((p) => !a.pets.some((q) => q.k === p.k))];
  const days = { ...b.days };
  for (const [k, d] of Object.entries(a.days)) if (!days[k] || d.n >= days[k].n) days[k] = d;
  return { ...a, name: a.name || b.name, placed: { ...b.placed, ...a.placed }, buddy: a.buddy || b.buddy, pets, days };
}

// ---------------------------------------------------------------- browser storage
const KEY = "saab-play-v1";
export function loadPlay(): PlayStore { try { return parsePlay(JSON.parse(localStorage.getItem(KEY) || "{}")); } catch { return emptyPlay(); } }
export function savePlay(p: PlayStore): boolean { try { localStorage.setItem(KEY, JSON.stringify(p)); return true; } catch { return false; } }
export function clearPlay() { try { localStorage.removeItem(KEY); } catch { /* storage blocked */ } }
