// The review queue, skill levels (lib/learning.ts), review regeneration
// (lib/review-gen.ts), skill tagging in suites, and the symbol keys (lib/keys.ts).
import test from "node:test";
import assert from "node:assert";
import { readFileSync, readdirSync } from "node:fs";
import "./helpers.js";
import { registerBank } from "../lib/legacy.js";
import { DMV_SOURCE } from "../lib/banks.js";
import { pickMixed, rhythm, streak, streakInfo, toMastered, milestones, dayKey, type Skill, DAY, STEPS, MIN_TEST, empty, recordRun, dueItems, pickSession, parseStore, mergeStores, itemKey, type Outcome, type Store } from "../lib/learning.js";
import { reviewProblems, mixedProblems } from "../lib/review-gen.js";
import { TESTS } from "../lib/registry.js";
import { KIND_GROUP } from "../lib/suite.js";
import { answerKeys, NUMERIC_KEYS } from "../lib/keys.js";
import { parseAnswer } from "../lib/rng.js";
import { makeReport, encodeReport, decodeReport } from "../lib/report.js";
import type { Problem } from "../lib/problem.js";

const fsLoad = (f: string) => async () => ({ default: JSON.parse(readFileSync(f, "utf8")) });
registerBank("moe", fsLoad("data/banks/moe.json"), true);
registerBank("moe-why", fsLoad("data/moe-why.json"), true);
for (const s of ["calculus", "hsm"])
  for (const f of readdirSync(`data/banks/${s}`)) registerBank(`${s}/${f.replace(/\.json$/, "")}`, fsLoad(`data/banks/${s}/${f}`), true);

DMV_SOURCE.load = fsLoad("data/dmv.json");
DMV_SOURCE.why = fsLoad("data/dmv-why.json");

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

test("levels: a test of one skill (Khan's exercise rule), at least 4 problems, one level down at most", () => {
  const lvl = (scores: number[], from?: Store) => recordRun(from ?? empty(), scores.map((s) => out(s, "A")), "test", T0).store;
  assert.equal(lvl([1, 1, 1, 1]).skills[0].level, 3, "all right: Proficient");
  assert.equal(lvl([1, 1, 1, 0]).skills[0].level, 2, "75%: Familiar");
  assert.equal(lvl([1, 0, 0, 0]).skills[0].level, 1, "25%: Attempted");
  assert.equal(lvl([1, 1, 1]).skills[0].level, 1, `fewer than ${MIN_TEST} problems: only Attempted`);
  const at = (level: 0 | 1 | 2 | 3 | 4): Store => { const st = lvl([1, 1, 1, 1]); return { ...st, skills: [{ ...st.skills[0], level }] }; };
  assert.equal(lvl([1, 1, 1, 0], at(4)).skills[0].level, 4, "Familiar-range score keeps Mastered");
  assert.equal(lvl([0, 0, 0, 1], at(4)).skills[0].level, 3, "below 70%: Mastered drops one level, to Proficient");
  assert.equal(lvl([0, 0, 0, 1], at(3)).skills[0].level, 2, "below 70%: Proficient to Familiar");
  assert.equal(lvl([0, 0, 0, 1], at(2)).skills[0].level, 2, "Familiar stays");
});

test("levels: Mastered takes 3 right answers in reviews on at least 2 days; a miss starts the count again", () => {
  const prof = recordRun(empty(), [1, 1, 1, 1].map((x) => out(x, "A")), "test", T0).store;
  assert.equal(prof.skills[0].level, 3);
  assert.match(toMastered(prof.skills[0]), /3 more right/);
  const rev = (st: Store, now: number, scores: number[]) => recordRun(st, scores.map((x) => out(x, "A")), "review", now);
  let st = rev(prof, T0 + 3_600_000, [1, 1, 1]).store;
  assert.equal(st.skills[0].level, 3, "3 right but all on one day: not yet");
  assert.match(toMastered(st.skills[0]), /another day/);
  const later = rev(st, T0 + DAY, [1]);
  assert.equal(later.store.skills[0].level, 4, "one more right on another day: Mastered");
  assert.deepEqual(later.changes.map((c) => [c.from, c.to]), [[3, 4]]);
  st = rev(prof, T0 + DAY, [1, 1]).store;
  st = rev(st, T0 + 2 * DAY, [0]).store;
  assert.equal(st.skills[0].level, 3);
  assert.deepEqual(st.skills[0].proofs, [], "a miss in review starts the count again");
  // a mixed run moves other skills up at most to Proficient, and all-missed down one
  const mixed = recordRun(empty(), [out(1, "B"), out(1, "B"), out(1, "C"), out(1, "C")], "mixed", T0);
  assert.deepEqual(mixed.store.skills.map((k) => k.level), [2, 2]);
  const down = recordRun(later.store, [out(0, "A"), out(0, "A")], "mixed", T0 + 3 * DAY).store;
  assert.equal(down.skills[0].level, 3, "all missed in a mixed review: one level down");
});

test("variants: review asks the same template with new numbers from step 1; recall tests ask the same item", async () => {
  const cases = ["calculus", "grade3-ch7", "grade3-2020a-4", "hsm", "lcmgcd", "dmv", "moe-poldiff"];
  let fresh = 0, total = 0;
  for (const t of cases) {
    const def = TESTS[t], opts = (def.options ?? []).map(() => 0).join(".");
    const ps = await def.gen(77, 10, opts ? opts.split(".").map(Number) : []);
    for (const i of [0, 3, 6]) {
      const base = { t, s: 77, o: opts, n: 10, i, title: def.title, label: ps[i].skill ?? "", due: 0, last: 0 };
      const [same] = await reviewProblems([{ ...base, step: 0 }], TESTS);
      assert.equal(same.prompt, ps[i].prompt, `${t}: step 0 is the identical problem`);
      const [v] = await reviewProblems([{ ...base, step: 2 }], TESTS);
      assert.equal(itemKey(v.ref!), itemKey(base), "a variant still updates the missed item");
      assert.equal(v.skill ?? "", base.label, `${t}: same skill`);
      if (def.recall) assert.equal(v.prompt, ps[i].prompt, `${t}: recall tests ask the same item`);
      else { total++; if (v.fresh) { fresh++; assert.notEqual(v.prompt, ps[i].prompt); } }
      assert.deepEqual((await reviewProblems([{ ...base, step: 2 }], TESTS))[0].prompt, v.prompt, "deterministic");
    }
  }
  assert.ok(fresh >= total * 0.8, `most non-recall review items get new numbers (${fresh}/${total})`);
});

test("streak: a freeze is earned every 7 days in a row (at most 1) and covers one missed day", () => {
  const D = (i: number) => dayKey(T0 + i * DAY);
  const st = (ds: number[]): Store => ({ ...empty(), days: ds.map(D) });
  assert.deepEqual(streakInfo(st([0, 1, 2]), T0 + 2 * DAY), { days: 3, freezes: 0 });
  assert.equal(streakInfo(st([0, 1, 2, 4]), T0 + 4 * DAY).days, 1, "no freeze yet: a missed day resets");
  const week = [0, 1, 2, 3, 4, 5, 6];
  assert.deepEqual(streakInfo(st(week), T0 + 6 * DAY), { days: 7, freezes: 1 });
  assert.deepEqual(streakInfo(st([...week, 8]), T0 + 8 * DAY), { days: 8, freezes: 0 }, "day 7 missed: the freeze covers it");
  assert.equal(streakInfo(st([...week, 9]), T0 + 9 * DAY).days, 1, "two missed days: one freeze isn't enough");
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

test("share links: one short parameter, defaults left out, old links still read", async () => {
  const { encodeRun, decodeRun } = await import("../lib/sharelink.js");
  const d = { o: [0, 0], n: 10 };
  assert.equal(encodeRun(111946857, [0, 0], 10, d), "1uneqx");
  assert.equal(encodeRun(111946857, [2, 0], 15, d), "1uneqx.2.0-15");
  assert.equal(encodeRun(111946857, [0, 0], undefined, d), "1uneqx", "timed tests carry no count");
  const q = (s: string) => decodeRun(new URLSearchParams(s));
  assert.deepEqual(q("p=1uneqx"), { seed: 111946857 });
  assert.deepEqual(q("p=1uneqx.2.0-15"), { seed: 111946857, o: [2, 0], n: 15 });
  assert.deepEqual(q("seed=111946857&o=0.1&n=10"), { seed: 111946857, o: [0, 1], n: 10 }, "old links");
  assert.deepEqual(q("o=3.0"), { o: [3, 0] }, "practice links: options only");
  assert.deepEqual(q("p=<script>"), {}, "malformed: ignored");
});

test("typed answers: live echo, unreadable input is format help, first-try nudges never give the answer", async () => {
  const { echoTex, unreadable, diagnose } = await import("../lib/answerecho.js");
  assert.equal(echoTex("1 1/2"), "1\\tfrac{1}{2}");
  assert.equal(echoTex("11/2"), "\\tfrac{11}{2}");
  assert.notEqual(echoTex("1 1/2"), echoTex("11/2"), "a mixed number and an improper fraction read differently");
  assert.equal(echoTex("-0 1/2"), "-0\\tfrac{1}{2}", "the sign of -0 1/2 is shown");
  assert.equal(echoTex("42"), null, "plain numbers need no echo");
  assert.equal(echoTex("x^2 - 3x"), "x^{2} - 3x");
  const num = { prompt: "", solution: "", answer: 0.75 };
  assert.match(unreadable(num, { input: "three quarters" })!, /couldn't read/);
  assert.equal(unreadable(num, { input: "3/4" }), null);
  assert.equal(unreadable({ ...num, check: () => true }, { input: "anything" }), null, "text answers are never 'unreadable'");
  const f = { prompt: "", solution: "", fields: [{ label: "x", answer: 2 }, { label: "y", answer: 5 }] };
  assert.match(unreadable(f, { fields: ["2", "?"] })!, /value of y/);
  assert.equal(diagnose(num, { input: "-0.75" }), "Check the sign.");
  assert.equal(diagnose(num, { input: "7.5" }), "Check the place value or the decimal point.");
  assert.equal(diagnose({ ...num, answer: 120 }, { input: "118" }), "Close — check your arithmetic.");
  assert.equal(diagnose(f, { fields: ["2", "4"] }), "x is right; check y.");
  for (const g of ["-0.75", "7.5", "0.7"]) assert.ok(!diagnose(num, { input: g }).includes("0.75"), "never the answer");
});

test("exact fractions: 0.33 is not 1/3 (3 decimal places needed), terminating answers keep the usual tolerance", async () => {
  const { grade } = await import("../lib/grade.js");
  const third = { prompt: "", solution: "", answer: 1 / 3 };
  assert.ok(grade(third, { input: "1/3" }));
  assert.ok(!grade(third, { input: "0.33" }));
  assert.ok(grade(third, { input: "0.333" }));
  assert.ok(grade(third, { input: String(1 / 3) }));
  assert.ok(grade({ prompt: "", solution: "", answer: 0.75 }, { input: "0.75" }));
  assert.ok(grade({ prompt: "", solution: "", answer: 2.5 }, { input: "2.505" }), "terminating answers: tolerance 0.01 as before");
  assert.ok(grade({ ...third, tolerance: 0.01 }, { input: "0.33" }), "a problem's own tolerance wins");
});

test("a run ended early records the review queue but leaves levels alone", () => {
  const r = recordRun(empty(), [out(0, "Q"), out(1, "Q"), out(1, "Q"), out(1, "Q")], "test", T0, { levels: false });
  assert.equal(r.queued, 1);
  assert.equal(r.store.skills.length, 0);
  assert.equal(r.changes.length, 0);
});

test("mixed picks prefer other kinds of the same test (easy to confuse), then fill from other tests", () => {
  const sk = (t: string, label: string, level: 0 | 1 | 2 | 3 | 4 = 2): Skill => ({ t, title: t, label, o: "", level, seen: 4, right: 3, last: T0 });
  const skills = [sk("calculus", "Limits"), sk("grade3-ch7", "Halves"), sk("calculus", "Derivatives"), sk("hsm", "Sets"), sk("calculus", "Integrals"), sk("grade3-ch7", "Thirds")];
  const id = <T,>(xs: T[]) => xs; // no shuffle: the first listed skill leads
  const six = pickMixed(skills, 6, id).map((s) => s.label);
  assert.deepEqual(six.slice(0, 3), ["Limits", "Derivatives", "Integrals"], "same-test kinds come right after the first");
  assert.equal(six.length, 6, "then the other tests fill the session");
  const three = pickMixed(skills, 3, id);
  assert.deepEqual(three.map((s) => s.t), ["calculus", "calculus", "grade3-ch7"], "at most two thirds from one test");
  assert.deepEqual(pickMixed([sk("a", "x", 0)], 3, id), [], "not-started skills are never picked");
});

test("rhythm: days with a review among the last 7, today included", () => {
  const D = (i: number) => dayKey(T0 + i * DAY);
  const st = (ds: number[]): Store => ({ ...empty(), days: ds.map(D) });
  assert.deepEqual(rhythm(st([0, 2, 4, 6]), T0 + 6 * DAY), { days: 4, of: 7 });
  assert.deepEqual(rhythm(st([0, 1]), T0 + 9 * DAY), { days: 0, of: 7 }, "older days drop out");
  assert.deepEqual(rhythm(empty(), T0), { days: 0, of: 7 });
});

test("retry: missed problems come back with new numbers (same kind); recall tests ask the same item", async () => {
  const { freshMissed } = await import("../lib/retry.js");
  for (const t of ["calculus", "grade3-2020a-1", "fraction"]) {
    const def = TESTS[t]; if (!def) continue;
    const ps = (await def.gen(4242, 6, [])).map((p, i) => ({ ...p, ref: { t, s: 4242, o: "", n: 6, i } }));
    const { problems, fresh } = await freshMissed(ps.slice(0, 3), TESTS, 99);
    assert.equal(problems.length, 3);
    assert.ok(fresh >= 1, `${t}: at least one new version`);
    problems.forEach((q, i) => {
      if (!q.fresh) return;
      assert.notEqual(q.prompt, ps[i].prompt, `${t}: new numbers`);
      assert.equal(q.skill ?? "", ps[i].skill ?? "", `${t}: same skill`);
      assert.equal(!!q.choices, !!ps[i].choices, `${t}: same answer mode`);
    });
  }
  const dmv = TESTS.dmv;
  if (dmv) {
    const ps = (await dmv.gen(5, 3, [])).map((p, i) => ({ ...p, ref: { t: "dmv", s: 5, o: "", n: 3, i } }));
    const { problems, fresh } = await freshMissed(ps, TESTS, 7);
    assert.equal(fresh, 0);
    assert.deepEqual(problems.map((q) => q.prompt), ps.map((q) => q.prompt));
  }
});

test("confidence experiment: slips go one step back; confident misses come first; the measure", async () => {
  const { metric, sureMisses } = await import("../lib/confidence.js");
  const ref = { t: "grade3-ch7", s: 1, o: "", n: 10, i: 0 }, ref2 = { ...ref, i: 1 };
  let st = recordRun(empty(), [{ ref, title: "T", label: "", o: "", score: 0 }, { ref: ref2, title: "T", label: "", o: "", score: 0 }], "test", 0).store;
  st = recordRun(st, [{ ref, title: "T", label: "", o: "", score: 1 }, { ref: ref2, title: "T", label: "", o: "", score: 1 }], "review", DAY).store;
  st = recordRun(st, [{ ref, title: "T", label: "", o: "", score: 1 }, { ref: ref2, title: "T", label: "", o: "", score: 1 }], "review", 5 * DAY).store;
  const r = recordRun(st, [{ ref, title: "T", label: "", o: "", score: 0, slip: true }, { ref: ref2, title: "T", label: "", o: "", score: 0 }], "review", 13 * DAY).store;
  const step = (x: typeof ref) => r.items.find((it) => itemKey(it) === itemKey(x))!.step;
  assert.equal(step(ref), 1, "a slip: one step back");
  assert.equal(step(ref2), 0, "a miss: back to the start");
  const k = itemKey(ref), k2 = itemKey(ref2);
  const recs = [{ k, when: 1, ok: false, sure: true }, { k, when: 2, ok: true }, { k: k2, when: 1, ok: false, why: "slip" as const }, { k: k2, when: 2, ok: false }];
  assert.deepEqual([...sureMisses([{ k, when: 1, ok: false, sure: true }])], [k]);
  assert.deepEqual([...sureMisses(recs)], [], "answered right since");
  const m = Object.fromEntries(metric(recs).map((x) => [x.group, x]));
  assert.deepEqual([m.sureMiss.n, m.sureMiss.right, m.slip.n, m.slip.right], [1, 1, 1, 0]);
  const due = r.items.map((it) => ({ ...it, due: 0 }));
  assert.equal(itemKey(pickSession(due, 2, 3, new Set([k2]))[0]), k2, "confident misses first");
});

test("choiceWhy: numeric distractors named by the slip they look like; never for the right choice", async () => {
  const { choiceWhy, choiceNumber } = await import("../lib/answerecho.js");
  assert.equal(choiceNumber("$-\\frac{3}{4}$"), -0.75);
  assert.equal(choiceNumber("\\(12\\)"), 12);
  assert.equal(choiceNumber("All reals except $x = 3$"), null);
  const p = { prompt: "", solution: "", choices: ["$36$", "$-36$", "$360$", "$35$", "$\\frac{1}{36}$", "$50$"], answerIndex: 0 };
  assert.equal(choiceWhy(p, 0), null);
  assert.match(choiceWhy(p, 1)!.text, /sign/); assert.ok(choiceWhy(p, 1)!.slip);
  assert.match(choiceWhy(p, 2)!.text, /power of ten/);
  assert.match(choiceWhy(p, 3)!.text, /one away/);
  assert.match(choiceWhy(p, 4)!.text, /upside down/); assert.equal(choiceWhy(p, 4)!.slip, false);
  assert.equal(choiceWhy(p, 5), null, "no reason guessed");
  assert.equal(choiceWhy({ ...p, whyWrong: [undefined, undefined, undefined, undefined, undefined, "Because."] }, 5)!.text, "Because.");
});

test("word parts: matches by spelling, with known false matches left out", async () => {
  const { wordParts } = await import("../lib/wordparts.js");
  assert.deepEqual(wordParts("benevolent").map((w) => w.part), ["bene-"]);
  assert.deepEqual(wordParts("somnambulist").map((w) => w.part), ["-somn-", "-ambul-"]);
  for (const w of ["antiquated", "embellish", "vivacious", "maverick", "pedant", "cat"]) assert.deepEqual(wordParts(w), [], w);
});

test("didn't know: the latest miss tagged so gets a worked example first", async () => {
  const { didntKnow } = await import("../lib/confidence.js");
  assert.deepEqual([...didntKnow([{ k: "a", when: 1, ok: false, why: "know" }, { k: "b", when: 1, ok: false, why: "know" }, { k: "b", when: 2, ok: true }])], ["a"]);
});
