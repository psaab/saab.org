// Grade 3 daily practice (lib/play.ts, lib/play-gen.ts): the lesson list, what a session is
// made of, recording with the site's own level rules, the starting quiz, pets.
import test from "node:test";
import assert from "node:assert";
import "./helpers.js";
import { TESTS } from "../lib/registry.js";
import { DAY, MIN_TEST, empty, recordRun, skillKey, type Store } from "../lib/learning.js";
import { rightInput } from "../lib/rightinput.js";
import { grade } from "../lib/grade.js";
import { KIND_GROUP } from "../lib/suite.js";
import { readFileSync, readdirSync } from "node:fs";
import { registerBank } from "../lib/legacy.js";
import { NEW_MAX, NEW_MIN, TARGETS, TRACKS, addDay, applyPlacement, emptyPlay, inTrack, isOpen, lastDays, lessonByKey, lessonPlan, levelsOf, mergePlay, nextProbe, parsePlay, petFor, planSession, planSize, recordSession, stars, syncPets, totalStars, trackOf,
  type Answered, type Plan } from "../lib/play.js";
import { againProblem, buildSession, probeProblems, type PlayProblem } from "../lib/play-gen.js";

for (const f of readdirSync("data/banks/elementary"))
  registerBank(`elementary/${f.replace(/\.json$/, "")}`, async () => ({ default: JSON.parse(readFileSync(`data/banks/elementary/${f}`, "utf8")) }), true);

const G3 = trackOf("grade3"), EL = trackOf("elementary");
const { lessons: LESSONS, topics: TOPICS, worlds: WORLDS, probes: PROBES } = G3;
const T0 = new Date(2026, 11, 14, 16).getTime();
const answersOf = (ps: PlayProblem[], score: (q: PlayProblem, i: number) => number): Answered[] =>
  ps.filter((q) => q.group !== "again").map((q, i) => ({ ref: q.p.ref!, title: q.title, label: q.label, o: q.o, score: score(q, i), group: q.group as Answered["group"] }));

test("play: every lesson of every track is a skill of a real test, in one world, with a tip", async () => {
  assert.deepEqual(TRACKS.map((t) => [t.id, t.topics.length, t.lessons.length]), [["grade3", 18, 78], ["elementary", 17, 33]]);
  const all = TRACKS.flatMap((t) => t.lessons);
  assert.equal(new Set(all.map((l) => l.key)).size, all.length, "a lesson is in one track only");
  for (const tr of TRACKS) {
    assert.deepEqual(tr.lessons.map((l) => l.at), tr.lessons.map((_, i) => i));
    // The map (worlds, then topics) and the practice order are the same order.
    assert.deepEqual(tr.worlds.flatMap((w) => w.topics), tr.topics.map((t) => t.t));
    assert.deepEqual(tr.topics.flatMap((t) => t.lessons), tr.lessons);
    for (const t of tr.topics) assert.ok(tr.tips[t.t]?.length > 20, `tip for ${t.t}`);
    for (const p of tr.probes) for (const l of p.lessons) assert.ok(l && !l.challenge && l.t === p.topic.t);
    for (const l of tr.lessons) {
      const def = TESTS[l.t], o = l.o ? l.o.split(".").map(Number) : [], groups = def.options ?? [], kinds = groups.find((g) => g.label === KIND_GROUP);
      assert.ok(def && !def.timed && !def.recall, `${l.t}: an untimed test with new numbers each time`);
      assert.equal(def.title, l.title);
      assert.equal(lessonByKey(l.key), l);
      assert.ok(inTrack(l.t, tr) && l.name);
      // Its options choose this skill (a test without kinds is one lesson with no label), answered the test's first way.
      assert.equal(o.length, groups.length);
      o.forEach((v, i) => assert.ok(v >= 0 && v < groups[i].choices.length, `${l.t}: option ${i}`));
      if (kinds) { assert.equal(kinds.choices[o[0]], l.label, `${l.t} kind ${o[0]}`); assert.equal(o[o.length - 1], 0); }
      else if (l.label) assert.equal(groups[0].choices[o[0]], l.label, `${l.t} kind ${o[0]}`);
      // And its problems are recorded under exactly this lesson.
      const ps = await def.gen(3, 6, o);
      for (const p of ps) assert.equal(p.skill ?? "", l.label, `${l.t} ${l.label}: skill of its problems`);
      // A missed problem can come back as the same kind with other numbers (a hand-written
      // problem with a single version cannot, so not every one of them has to).
      let again = 0;
      for (const [i, p] of ps.entries()) {
        const q: PlayProblem = { p: { ...p, ref: { t: l.t, s: 3, o: l.o, n: 6, i } }, group: "new", title: l.title, label: l.label, name: l.name, o: l.o };
        const v = await againProblem(q, 12345, TESTS);
        if (v) { again++; assert.ok((v.p.skill ?? "") === l.label && !v.p.ref, `${l.t} ${l.label}: the other version is the same skill, unrecorded`); }
      }
      assert.ok(again >= 3, `${l.t} ${l.label}: ${again} of 6 problems have another version`);
    }
  }
  for (const l of LESSONS) assert.equal(l.o, `${l.n + 1}.0`);
});

test("play: a first session is new lessons only, sized to the target", () => {
  const sizes = TARGETS.map((target) => planSession(G3, empty(), T0, { target }));
  assert.deepEqual(sizes.map((p) => p.slots.map((s) => [s.kind, s.lesson.at, s.count])), [
    [["new", 0, 6]], [["new", 0, 5], ["new", 1, 5]], [["new", 0, 5], ["new", 1, 5], ["new", 2, 5]],
  ]);
  for (const p of sizes) for (const s of p.slots) assert.ok(s.count >= Math.max(NEW_MIN, MIN_TEST) && s.count <= NEW_MAX);
  // The class's current topic comes first.
  assert.equal(planSession(G3, empty(), T0, { focus: "grade3-ch7" }).slots[0].lesson.t, "grade3-ch7");
  assert.deepEqual(planSession(G3, empty(), T0), planSession(G3, empty(), T0));
});

test("play: a session's problems are seeded, tagged with their lesson, and regenerate from their references", async () => {
  const plan = planSession(G3, empty(), T0), ps = await buildSession(plan, 4242, TESTS);
  assert.equal(ps.length, planSize(plan));
  assert.deepEqual(ps.map((q) => q.p.prompt), (await buildSession(plan, 4242, TESTS)).map((q) => q.p.prompt));
  for (const q of ps) {
    const r = q.p.ref!;
    assert.equal(q.p.skill, q.label);
    assert.equal((await TESTS[r.t].gen(r.s, r.n, r.o.split(".").map(Number)))[r.i].prompt, q.p.prompt);
    assert.ok(grade(q.p, rightInput(q.p)));
  }
  // A missed problem comes back as the same kind with new numbers, and is not recorded.
  const v = await againProblem(ps[0], 99, TESTS);
  assert.ok(v && v.group === "again" && !v.p.ref && v.label === ps[0].label && v.p.fresh);
  assert.notEqual(JSON.stringify([v.p.prompt, v.p.image, v.p.choices, v.p.answer]), JSON.stringify([ps[0].p.prompt, ps[0].p.image, ps[0].p.choices, ps[0].p.answer]));
  let fresh = 0;
  for (const q of ps) if (await againProblem(q, 5, TESTS)) fresh++;
  assert.equal(fresh, ps.length, "every problem of the first lessons has another version");
});

test("play: recording uses the site's level rules", async () => {
  const plan = planSession(G3, empty(), T0), ps = await buildSession(plan, 7, TESTS);
  const [a, b] = plan.slots.map((s) => s.lesson);
  // All right in one lesson, one miss in the other: Proficient and Familiar; the miss is queued.
  let missed = false;
  const rec = recordSession(empty(), answersOf(ps, (q) => (q.label === b.label && !missed ? ((missed = true), 0) : 1)), T0);
  const lv = levelsOf(rec.store);
  assert.equal(lv.get(a.key)?.level, 3);
  assert.equal(lv.get(b.key)?.level, 2);
  assert.equal(lv.get(a.key)?.o, a.o);
  assert.equal(rec.queued, 1);
  assert.deepEqual(rec.changes.map((c) => [c.label, c.from, c.to]).sort(), [[a.label, 0, 3], [b.label, 0, 2]].sort());
  assert.equal(totalStars(G3, lv), 3);
  // Half credit (right on the second try) is not "all right".
  const half = recordSession(empty(), answersOf(ps, (_q, i) => (i === 0 ? 0.5 : 1)), T0);
  assert.equal(levelsOf(half.store).get(ps[0].p.ref!.t + "|" + ps[0].label)?.level, 2);
  // Stopped early: the review queue only.
  const part = recordSession(empty(), answersOf(ps.slice(0, 2), () => 0), T0, { partial: true });
  assert.equal(part.changes.length, 0);
  assert.equal(part.store.items.length, 2);
  assert.equal(part.store.skills.every((s) => s.level === 0), true);
  // The same answers through recordRun directly give the same level (no second scoring system).
  const direct = recordRun(empty(), answersOf(ps, () => 1).filter((x) => x.label === a.label), "test", T0);
  assert.equal(direct.store.skills[0].level, lv.get(a.key)?.level);
});

test("play: the next day proves yesterday's lessons, confirms Familiar ones and brings back the miss", async () => {
  const p1 = planSession(G3, empty(), T0), ps1 = await buildSession(p1, 7, TESTS);
  const [a, b] = p1.slots.map((s) => s.lesson);
  let missed = false;
  const day1 = recordSession(empty(), answersOf(ps1, (q) => (q.label === b.label && !missed ? ((missed = true), 0) : 1)), T0).store;
  const p2 = planSession(G3, day1, T0 + DAY);
  assert.equal(p2.review.length, 1);
  assert.deepEqual(p2.slots.map((s) => [s.kind, s.lesson.at]), [["new", 2], ["grow", b.at], ["proof", a.at]]);
  assert.equal(new Set(p2.slots.map((s) => s.lesson.key)).size, p2.slots.length);
  const ps2 = await buildSession(p2, 8, TESTS);
  assert.equal(ps2.length, planSize(p2));
  assert.equal(ps2.filter((q) => q.group === "review").length, 1);
  const day2 = recordSession(day1, answersOf(ps2, () => 1), T0 + DAY);
  assert.equal(levelsOf(day2.store).get(b.key)?.level, 3, "two right confirm a Familiar lesson");
  assert.equal(levelsOf(day2.store).get(a.key)?.proofs?.length, 1);
  assert.equal(day2.store.items[0].step, 1, "the reviewed miss moved up the ladder");
});

test("play: a learner who gets everything right masters every lesson, and each one hatches a pet", async () => {
  let store: Store = empty(), play = emptyPlay();
  const core = LESSONS.filter((l) => !l.challenge);
  let days = 0;
  for (; days < 140 && core.some((l) => (levelsOf(store).get(l.key)?.level ?? 0) < 4); days++) {
    const now = T0 + days * DAY, plan = planSession(G3, store, now);
    const size = planSize(plan);
    assert.ok(size >= 4 && size <= 11, `day ${days}: ${size} problems`);
    assert.equal(new Set(plan.slots.map((s) => s.lesson.key)).size, plan.slots.length, `day ${days}: a lesson twice`);
    assert.ok(!plan.slots.some((s) => s.kind === "new" && s.lesson.challenge));
    // Outcomes only (the generators are covered above): every planned problem answered right.
    const answers: Answered[] = plan.slots.flatMap((s, j) => Array.from({ length: s.count }, (_, i) => ({ ref: { t: s.lesson.t, s: 1000 * days + j, o: s.lesson.o, n: s.count, i }, title: s.lesson.title, label: s.lesson.label, o: s.lesson.o, score: 1, group: s.kind })));
    store = recordSession(store, answers, now).store;
    play = syncPets(addDay(play, now, { n: size, first: size, ms: 300_000 }), store, now).play;
  }
  assert.ok(days < 100, `took ${days} days`);
  assert.equal(play.pets.length, core.length);
  assert.equal(new Set(play.pets.map((p) => p.k)).size, core.length);
  assert.equal(totalStars(G3, levelsOf(store)), core.length * 3);
  // Everything learned: sessions keep the Mastered lessons fresh.
  const keep = planSession(G3, store, T0 + 200 * DAY);
  assert.ok(planSize(keep) >= 6 && keep.slots.every((s) => s.kind === "proof"));
});

test("play: a learner who misses everything stays on the lesson and never loses a pet", async () => {
  let store: Store = empty();
  for (let d = 0; d < 5; d++) {
    const now = T0 + d * DAY, plan = planSession(G3, store, now);
    assert.equal(plan.slots[0].lesson.at, 0, "still the first lesson");
    const answers: Answered[] = plan.slots.flatMap((s, j) => Array.from({ length: s.count }, (_, i) => ({ ref: { t: s.lesson.t, s: 50 * d + j, o: s.lesson.o, n: s.count, i }, title: s.lesson.title, label: s.lesson.label, o: s.lesson.o, score: 0, group: s.kind })));
    store = recordSession(store, answers, now).store;
  }
  assert.equal(levelsOf(store).get(LESSONS[0].key)?.level, 1);
  // A pet stays when its lesson's level drops later.
  const l = LESSONS[0], mastered: Store = { ...empty(), skills: [{ t: l.t, title: l.title, label: l.label, o: l.o, level: 4, seen: 9, right: 9, last: T0 }] };
  const one = syncPets(emptyPlay(), mastered, T0);
  assert.equal(one.hatched.length, 1);
  assert.deepEqual(one.hatched[0], petFor(l.key, T0));
  const dropped = syncPets(one.play, { ...mastered, skills: [{ ...mastered.skills[0], level: 2 }] }, T0 + DAY);
  assert.equal(dropped.play.pets.length, 1);
  assert.equal(dropped.hatched.length, 0);
});

test("play: the starting quiz walks each world until its first miss, and only raises levels", async () => {
  assert.equal(nextProbe(G3, 0, true), 1);
  const w1 = PROBES.findIndex((p) => p.world === 1);
  assert.equal(nextProbe(G3, w1, false), PROBES.findIndex((p) => p.world === 2), "a miss skips the rest of the world");
  assert.equal(nextProbe(G3, PROBES.length - 1, true), undefined);
  assert.equal(nextProbe(G3, PROBES.findIndex((p) => p.world === WORLDS.length - 1), false), undefined);
  for (const pr of PROBES) {
    const qs = await probeProblems(pr, 31, TESTS);
    assert.equal(qs.length, 2);
    assert.deepEqual(qs.map((q) => q.label), pr.lessons.map((l) => l.label));
  }
  const t = TOPICS[0], first = t.lessons[0];
  const before: Store = { ...empty(), skills: [{ t: first.t, title: first.title, label: first.label, o: first.o, level: 4, seen: 9, right: 9, last: T0 }] };
  const placed = applyPlacement(before, G3, [t.t], T0 + DAY), lv = levelsOf(placed);
  assert.equal(lv.get(first.key)?.level, 4, "never lowered");
  for (const l of t.lessons) assert.equal(lv.get(l.key)?.level ?? 0, l === first ? 4 : l.challenge ? 0 : 2);
  // Practice then confirms the placed lessons and moves on to the first topic that was not passed.
  const plan = planSession(G3, applyPlacement(empty(), G3, [t.t], T0), T0);
  assert.equal(plan.slots[0].kind, "new");
  assert.equal(plan.slots[0].lesson.t, TOPICS[1].t);
  assert.ok(plan.slots.some((s) => s.kind === "grow" && s.lesson.t === t.t));
});

test("play: locks, stars and the practice record", () => {
  const lv = levelsOf(empty()), t = TOPICS[0];
  assert.equal(isOpen(t.lessons[0], lv), true);
  assert.equal(isOpen(t.lessons[1], lv), false);
  assert.equal(isOpen(t.lessons[1], lv, true), true);
  const one = levelsOf({ ...empty(), skills: [{ t: t.t, title: t.title, label: t.lessons[0].label, o: "1.0", level: 2, seen: 4, right: 3, last: T0 }] });
  assert.equal(isOpen(t.lessons[1], one), true);
  assert.deepEqual([0, 1, 2, 3, 4].map(stars), [0, 0, 1, 2, 3]);
  assert.equal(skillKey(t.t, t.lessons[0].label), t.lessons[0].key);
  assert.deepEqual(lessonPlan(t.lessons[2]).slots.map((s) => [s.kind, s.count]), [["new", 5]]);

  let play = addDay(emptyPlay(), T0, { n: 10, first: 8, ms: 600_000 });
  play = addDay(play, T0, { n: 5, first: 5, ms: 200_000 });
  const week = lastDays(play, T0 + DAY, 7);
  assert.equal(week.length, 7);
  assert.deepEqual(week[5].stat, { n: 15, first: 13, ms: 800_000, runs: 2 });
  assert.equal(week[6].stat, undefined);
  // Storage is untrusted: bad parts are dropped, good ones kept.
  const pet = petFor(t.lessons[0].key, T0);
  const parsed = parsePlay(JSON.parse(JSON.stringify({ ...play, name: "x".repeat(99), pets: [pet, pet, { k: "nope|x", when: 1, name: "a", kind: 0, hue: 0 }, 7], buddy: pet.k, prefs: { target: 99, focus: "calculus", aloud: true }, days: { ...play.days, junk: { n: "a" } } })));
  assert.equal(parsed.name.length, 24);
  assert.deepEqual(parsed.pets, [pet]);
  assert.equal(parsed.buddy, pet.k);
  assert.deepEqual(parsed.prefs, { pets: true, unlock: false, aloud: true, target: 10, focus: "" });
  assert.deepEqual(Object.keys(parsed.days), Object.keys(play.days));
  assert.deepEqual(parsePlay(null), emptyPlay());
  assert.equal(mergePlay(emptyPlay(), parsed).pets.length, 1);
  assert.equal(mergePlay(parsed, parsed).pets.length, 1);
});

test("play: the Elementary track plays, records and masters like Grade 3", async () => {
  const plan = planSession(EL, empty(), T0);
  assert.deepEqual(plan.slots.map((s) => [s.kind, s.lesson.name, s.count]), [["new", "Place value", 5], ["new", "Two-step problems", 5]]);
  const ps = await buildSession(plan, 77, TESTS);
  assert.equal(ps.length, 10);
  for (const q of ps) {
    assert.ok(grade(q.p, rightInput(q.p)), q.p.prompt.slice(0, 60));
    assert.ok(q.name && q.label === (q.p.skill ?? ""));
    assert.ok(await againProblem(q, 5, TESTS), `another version of: ${q.p.prompt.slice(0, 50)}`);
  }
  // A test without kinds is recorded as the whole test (label ""), exactly as its own page records it.
  const rec = recordSession(empty(), answersOf(ps, () => 1), T0);
  assert.deepEqual(rec.store.skills.map((k) => [k.t, k.label, k.level, k.o]), [["place-value", "", 3, "0"], ["word-problems", "Two-step problems", 3, "0.0"]]);
  assert.equal(levelsOf(rec.store, G3).size, 0, "nothing leaks into the other track");
  assert.equal(planSession(G3, rec.store, T0).slots[0].lesson.at, 0);
  // Every probe can be asked (a one-lesson topic is asked twice, with different problems).
  for (const pr of EL.probes) {
    const qs = await probeProblems(pr, 31, TESTS);
    assert.equal(qs.length, 2);
    if (pr.lessons[0] === pr.lessons[1]) assert.notEqual(qs[0].p.prompt + qs[0].p.image, qs[1].p.prompt + qs[1].p.image);
  }
  // A learner who gets everything right masters all of it; each lesson hatches a pet.
  let store: Store = empty(), play = emptyPlay(), days = 0;
  for (; days < 60 && EL.lessons.some((l) => (levelsOf(store).get(l.key)?.level ?? 0) < 4); days++) {
    const now = T0 + days * DAY, p = planSession(EL, store, now);
    assert.ok(planSize(p) >= 3 && planSize(p) <= 11, `day ${days}: ${planSize(p)}`);
    const answers: Answered[] = p.slots.flatMap((s, j) => Array.from({ length: s.count }, (_, i) => ({ ref: { t: s.lesson.t, s: 1000 * days + j, o: s.lesson.o, n: s.count, i }, title: s.lesson.title, label: s.lesson.label, o: s.lesson.o, score: 1, group: s.kind })));
    store = recordSession(store, answers, now).store;
    play = syncPets(play, store, now).play;
  }
  assert.ok(days < 50, `took ${days} days`);
  assert.equal(play.pets.length, EL.lessons.length);
  assert.equal(planSize(planSession(EL, store, T0 + 90 * DAY)), 10);
});

test("play: an older saved record (before tracks) still loads", () => {
  const old = parsePlay({ v: 1, name: "Mia", placed: 1765000000000, pets: [], days: {}, prefs: { focus: "grade3-ch7" } });
  assert.deepEqual(old.placed, { grade3: 1765000000000 });
  assert.equal(old.track, "grade3");
  assert.equal(old.prefs.focus, "grade3-ch7");
  assert.equal(parsePlay({ track: "nope", placed: { elementary: 5, junk: 9 } }).track, "grade3");
  assert.deepEqual(parsePlay({ track: "elementary", placed: { elementary: 5, junk: 9 } }).placed, { elementary: 5 });
});
