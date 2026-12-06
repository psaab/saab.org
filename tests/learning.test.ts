// The review queue, skill levels (lib/learning.ts), review regeneration
// (lib/review-gen.ts), skill tagging in suites, and the symbol keys (lib/keys.ts).
import test from "node:test";
import assert from "node:assert";
import { readFileSync, readdirSync } from "node:fs";
import "./helpers.js";
import { registerBank } from "../lib/legacy.js";
import { DMV_SOURCE } from "../lib/banks.js";
import { streak, milestones, dayKey, type Skill, DAY, STEPS, MIN_ITEMS, empty, recordRun, dueItems, pickSession, parseStore, mergeStores, itemKey, type Outcome, type Store } from "../lib/learning.js";
import { reviewProblems, mixedProblems } from "../lib/review-gen.js";
import { TESTS } from "../lib/registry.js";
import { KIND_GROUP } from "../lib/suite.js";
import { answerKeys, NUMERIC_KEYS } from "../lib/keys.js";
import { parseAnswer } from "../lib/rng.js";
import { makeReport, encodeReport, decodeReport } from "../lib/report.js";
import type { Problem } from "../lib/problem.js";

const fsLoad = (f: string) => async () => ({ default: JSON.parse(readFileSync(f, "utf8")) });
for (const s of ["calculus", "hsm"])
  for (const f of readdirSync(`data/banks/${s}`)) registerBank(`${s}/${f.replace(/\.json$/, "")}`, fsLoad(`data/banks/${s}/${f}`), true);

DMV_SOURCE.load = fsLoad("data/dmv.json");

const T0 = new Date(2026, 0, 5, 10).getTime();
let n = 0;
const out = (score: number, label = "A", t = "x"): Outcome => ({ ref: { t, s: 1, o: "0", n: 10, i: n++ }, title: "X", label, o: "0", score });

test("a missed problem is queued for tomorrow; right answers climb the ladder; the last step retires it", () => {
  let r = recordRun(empty(), [out(0), out(1)], "test", T0);
  assert.equal(r.queued, 1);
  assert.equal(r.store.items.length, 1);
  const it = r.store.items[0];
  assert.equal(dueItems(r.store, T0 + 12 * 3_600_000).length, 0, "not due the same day");
  assert.equal(dueItems(r.store, T0 + DAY).length, 1, "due the next day");
  let now = T0, store: Store = r.store;
  const o = { ...out(1), ref: { t: it.t, s: it.s, o: it.o, n: it.n, i: it.i } };
  for (let step = 1; step < STEPS.length; step++) {
    now = store.items[0].due + 1000;
    r = recordRun(store, [o], "review", now);
    store = r.store;
    assert.equal(store.items[0].step, step);
    assert.ok(store.items[0].due - now >= STEPS[step] * DAY - 5 * 3_600_000, `gap at step ${step}`);
  }
  r = recordRun(store, [o], "review", store.items[0].due + 1000);
  assert.equal(r.retired, 1);
  assert.equal(r.store.items.length, 0);
});

test("a miss in review goes back to step 0; coming back late lengthens the next gap", () => {
  const first = recordRun(empty(), [out(0)], "test", T0).store, it = first.items[0];
  const o = (score: number): Outcome => ({ ref: { t: it.t, s: it.s, o: it.o, n: it.n, i: it.i }, title: "X", label: "A", o: "0", score });
  const late = recordRun(first, [o(1)], "review", T0 + 20 * DAY).store.items[0];
  assert.equal(late.step, 1);
  assert.ok(late.due - (T0 + 20 * DAY) >= 39 * DAY, "twice the 20 days that passed");
  const missed = recordRun({ ...first, items: [{ ...it, step: 3 }] }, [o(0)], "review", T0 + DAY).store.items[0];
  assert.equal(missed.step, 0);
  // Partial credit counts as a miss.
  assert.equal(recordRun(empty(), [out(0.5)], "test", T0).queued, 1);
});

test("levels: a test of one skill (Khan's exercise rule)", () => {
  const lvl = (scores: number[], from?: Store) => recordRun(from ?? empty(), scores.map((s) => out(s, "A")), "test", T0).store;
  assert.equal(lvl([1, 1, 1]).skills[0].level, 3, "all right: Proficient");
  assert.equal(lvl([1, 1, 1, 0]).skills[0].level, 2, "75%: Familiar");
  assert.equal(lvl([1, 0, 0]).skills[0].level, 1, "33%: Attempted");
  assert.equal(lvl([1]).skills[0].level, 1, `fewer than ${MIN_ITEMS} problems: only Attempted`);
  const mastered: Store = { ...lvl([1, 1]), skills: [{ ...lvl([1, 1]).skills[0], level: 4 }] };
  assert.equal(lvl([1, 1, 1, 0], mastered).skills[0].level, 4, "Familiar-range score keeps Mastered");
  assert.equal(lvl([0, 0, 1], mastered).skills[0].level, 2, "below 70% drops Mastered to Familiar");
});

test("levels: Mastered only in a mixed or review run, on a later day than Proficient", () => {
  const prof = recordRun(empty(), [out(1, "A"), out(1, "A")], "test", T0);
  assert.equal(prof.store.skills[0].level, 3);
  const mix = (store: Store, now: number, a: number[], kind: "test" | "mixed" = "test") =>
    recordRun(store, [...a.map((s) => out(s, "A")), out(1, "B"), out(1, "B")], kind, now);
  assert.equal(mix(prof.store, T0 + 3_600_000, [1, 1]).store.skills.find((s) => s.label === "A")!.level, 3, "same day: still Proficient");
  const later = mix(prof.store, T0 + DAY, [1, 1]);
  assert.equal(later.store.skills.find((s) => s.label === "A")!.level, 4, "a later day, all right: Mastered");
  assert.deepEqual(later.changes.map((c) => [c.label, c.from, c.to]), [["A", 3, 4], ["B", 0, 2]]);
  assert.equal(mix(later.store, T0 + 2 * DAY, [0, 0], "mixed").store.skills.find((s) => s.label === "A")!.level, 3, "all missed: one level down");
  assert.equal(mix(later.store, T0 + 2 * DAY, [1, 0], "mixed").store.skills.find((s) => s.label === "A")!.level, 4, "mixed result: unchanged");
});

test("a review session takes the most overdue first, at most 3 per skill, interleaved", () => {
  const items = ["A", "A", "A", "A", "B", "C"].map((label, i) => ({ t: "x", s: 1, o: "", n: 10, i, title: "X", label, step: 0, due: T0 - i * 1000, last: T0 - DAY }));
  const s = pickSession(dueItems({ v: 1, items, skills: [] }, T0), 10);
  assert.equal(s.length, 5);
  assert.deepEqual(s.slice(0, 3).map((x) => x.label).sort(), ["A", "B", "C"], "one of each skill before any second");
  assert.equal(s.filter((x) => x.label === "A").length, 3);
});

test("stores from untrusted JSON keep only valid entries; merging keeps the newest copy", () => {
  const good = recordRun(empty(), [out(0, "A"), out(1, "A")], "test", T0).store;
  const parsed = parseStore(JSON.parse(JSON.stringify({ ...good, items: [...good.items, { t: 1 }, null], skills: [...good.skills, { level: 9 }] })));
  assert.deepEqual(parsed, good);
  assert.deepEqual(parseStore("nonsense"), empty());
  const newer = { ...good, items: good.items.map((i) => ({ ...i, step: 2, last: i.last + 1 })) };
  assert.equal(mergeStores(good, newer).items[0].step, 2);
  assert.equal(mergeStores(good, newer).items.length, good.items.length);
});

test("suites tag every problem with its skill: Grade 3 lessons in the mixed kind, calculus topics in Any kind", async () => {
  const g3 = TESTS["grade3-ch7"], kinds = g3.options!.find((g) => g.label === KIND_GROUP)!;
  for (let seed = 1; seed <= 5; seed++) {
    const ps = await g3.gen(seed, 15, [0, 0]);
    for (const p of ps) assert.ok(p.skill && kinds.choices.slice(1).includes(p.skill), `lesson for ${p.prompt.slice(0, 40)}`);
    const one = await g3.gen(seed, 5, [2, 0]);
    for (const p of one) assert.equal(p.skill, kinds.choices[2]);
  }
  for (const id of ["calculus", "hsm"]) {
    const t = TESTS[id], k = t.options![0];
    assert.equal(k.label, KIND_GROUP);
    assert.equal(k.choices.at(-1), "Any kind (all topics mixed)", "added last, so old links keep their kind");
    const ps = await t.gen(3, 20, [k.choices.length - 1, 0, 0]);
    const topics = new Set(ps.map((p) => p.skill));
    assert.ok(topics.size >= 4, `${id}: mixed topics`);
    for (const s of topics) assert.ok(k.choices.slice(0, -1).includes(s!));
  }
});

test("review problems regenerate exactly as they were missed, across kinds of tests", async () => {
  const cases: [string, number[]][] = [["calculus", [1, 1, 0]], ["grade3-ch7", [0, 0]], ["grade3-2020a-4", [3, 1]], ["fraction", []], ["dmv", [0]]];
  for (const [t, o] of cases) {
    assert.ok(TESTS[t], t);
    const opts = o.slice(0, TESTS[t].options?.length ?? 0);
    const ps: Problem[] = await TESTS[t].gen(77, 10, opts);
    const items = [2, 7].map((i) => ({ t, s: 77, o: opts.join("."), n: 10, i, title: TESTS[t].title, label: ps[i].skill ?? "", step: 0, due: 0, last: 0 }));
    const again = await reviewProblems(items, TESTS);
    assert.equal(again.length, 2, t);
    again.forEach((p, j) => {
      assert.equal(p.prompt, ps[items[j].i].prompt, `${t} problem ${items[j].i}`);
      assert.equal(itemKey(p.ref!), itemKey(items[j]));
      assert.equal(p.origin?.title, TESTS[t].title);
    });
  }
  assert.equal((await reviewProblems([{ t: "no-such-test", s: 1, o: "", n: 5, i: 0, title: "", label: "", step: 0, due: 0, last: 0 }], TESTS)).length, 0);
});

test("mixed review: two problems per skill, interleaved, each regenerable from its reference", async () => {
  const k = TESTS["grade3-ch7"].options![0].choices;
  const skills: Skill[] = [1, 2, 3].map((c): Skill => ({ t: "grade3-ch7", title: "Fractions", label: k[c], o: `${c}.0`, level: 2, seen: 3, right: 3, last: T0 }))
    .concat([{ t: "calculus", title: "Calculus", label: "Calculus I (Limits and Continuity)", o: "1.0.0", level: 3 as const, seen: 2, right: 2, last: T0 }]);
  const ps = await mixedProblems(skills, 42, 8, TESTS);
  assert.equal(ps.length, 8);
  for (let i = 1; i < ps.length; i++) assert.notEqual(ps[i].skill, ps[i - 1].skill, "no skill twice in a row");
  for (const p of ps) {
    const back = (await TESTS[p.ref!.t].gen(p.ref!.s, p.ref!.n, p.ref!.o.split(".").map(Number)))[p.ref!.i];
    assert.equal(back.prompt, p.prompt);
  }
  assert.deepEqual((await mixedProblems(skills, 42, 8, TESTS)).map((p) => p.prompt), ps.map((p) => p.prompt), "deterministic");
});

test("symbol keys depend on the kind of answer, never its value", () => {
  const num = (answer: number, placeholder?: string): Problem => ({ prompt: "", solution: "", answer, placeholder });
  assert.deepEqual(answerKeys(num(3)), NUMERIC_KEYS);
  assert.deepEqual(answerKeys(num(3), true), [], "young learners: whole numbers");
  assert.deepEqual(answerKeys(num(3.5, "$0.00"), true), ["."]);
  assert.deepEqual(answerKeys(num(1.2, "$0.00"), true), answerKeys(num(4, "$0.00"), true), "still never the value");
  assert.deepEqual(answerKeys(num(-0.75)), NUMERIC_KEYS);
  assert.ok(answerKeys(num(245, "h:mm")).includes(":"));
  assert.deepEqual(answerKeys({ prompt: "", solution: "", choices: ["a"], answerIndex: 0 }), []);
  assert.deepEqual(answerKeys({ prompt: "", solution: "", accept: ["hexagon"], placeholder: "a name, like hexagon" }), []);
  assert.deepEqual(answerKeys({ prompt: "", solution: "", check: () => true, placeholder: "e.g. (x + 2)(x - 3)" }).sort(), ["(", ")", "+", "-"].sort());
  assert.deepEqual(answerKeys({ prompt: "", solution: "", check: () => true, placeholder: "e.g. 2^2 3 5^2" }), ["^", " "]);
  assert.deepEqual(answerKeys({ prompt: "", solution: "", check: () => true, placeholder: "a/b" }), ["-", "/"]);
});

test("a decimal comma from a phone keypad is read as a decimal point; thousands still group", () => {
  assert.equal(parseAnswer("2,5"), 2.5);
  assert.equal(parseAnswer("-0,75"), -0.75);
  assert.equal(parseAnswer("1,000"), 1000);
  assert.equal(parseAnswer("1,234,567"), 1234567);
  assert.equal(parseAnswer("3/4"), 0.75);
});

test("streak: days with a review (not tests), ending today or yesterday; kept through parse and merge", () => {
  let st = recordRun(empty(), [out(0)], "test", T0).store;
  assert.equal(st.days, undefined, "a test is not a review day");
  for (const d of [0, 1, 2]) st = recordRun(st, [out(1)], "review", T0 + d * DAY).store;
  assert.equal(streak(st, T0 + 2 * DAY), 3);
  assert.equal(streak(st, T0 + 3 * DAY), 3, "today's review still to do");
  assert.equal(streak(st, T0 + 4 * DAY), 0, "a day missed");
  assert.deepEqual(parseStore(JSON.parse(JSON.stringify({ ...st, days: [...st.days!, "nope"] }))).days, st.days);
  assert.equal(mergeStores(st, { ...empty(), days: [dayKey(T0 - DAY)] }).days!.length, 4);
});

test("milestones come from levels, not volume", () => {
  const sk = (label: string, level: 0 | 1 | 2 | 3 | 4, t = "x"): Skill => ({ t, title: "X", label, o: "", level, seen: 100, right: 100, last: T0 });
  const earned = (ks: Skill[]) => milestones(ks).filter((m) => m.earned).map((m) => m.id);
  assert.deepEqual(earned([sk("a", 1), sk("b", 2)]), [], "lots of practice, no level-up");
  assert.deepEqual(earned([sk("a", 3)]), ["prof1"]);
  assert.deepEqual(earned([sk("a", 4), sk("b", 4), sk("c", 4)]), ["prof1", "mast1", "topic"]);
});

test("a progress report round-trips through its link, and damaged or hostile links are refused", () => {
  const st = recordRun(empty(), [out(0, "Fractions · ½"), out(1, "Fractions · ½")], "test", T0).store;
  const results = [{ suite: "x", title: "Grade 3 · Fractions — ½ & <b>", total: 2, correct: 1, when: T0, seed: 1, kind: "All lessons mixed" }];
  const r = makeReport(results, st, T0 + DAY);
  assert.equal(r.due, 1);
  const code = encodeReport(r);
  assert.match(code, /^[A-Za-z0-9_-]+$/, "URL-safe");
  assert.deepEqual(decodeReport(code), r);
  assert.equal(decodeReport("not-base64!!"), null);
  assert.equal(decodeReport(encodeReport({ ...r, v: 2 } as unknown as typeof r)), null);
  const hostile = decodeReport(encodeReport({ ...r, skills: [...r.skills, { test: 1, skill: "x", level: 9 }] } as unknown as typeof r));
  assert.equal(hostile?.skills.length, r.skills.length, "invalid entries dropped");
});
