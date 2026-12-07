// The problem log (lib/problemlog.ts) and exam-date spacing (lib/learning.ts scheduleDue/refit).
import test from "node:test";
import assert from "node:assert";
import { parseLog, mergeLogs, LOG_MAX, type LogEntry } from "../lib/problemlog.js";
import { DAY, STEPS, empty, recordRun, refit, scheduleDue, endOfDay, type Outcome } from "../lib/learning.js";

const e = (i: number, when: number, ok = false): LogEntry => ({ ref: { t: "fraction", s: 7, o: "", n: 10, i }, ok, score: ok ? 1 : 0, when, title: "Fractions", label: "" });

test("problem log: parse drops junk, merge dedups by problem+time, newest first, capped", () => {
  assert.deepEqual(parseLog([e(0, 1), { ref: { t: 1 } }, null, "x", { ...e(1, 2), ok: "yes" }]), [e(0, 1)]);
  assert.deepEqual(parseLog({}), []);
  const m = mergeLogs([e(0, 10), e(1, 30)], [e(0, 10), e(0, 20)]);
  assert.deepEqual(m.map((x) => [x.ref.i, x.when]), [[1, 30], [0, 20], [0, 10]]);
  const big = Array.from({ length: LOG_MAX + 40 }, (_, i) => e(i % 10, i));
  assert.equal(mergeLogs(big, []).length, LOG_MAX);
  assert.equal(mergeLogs(big, [])[0].when, LOG_MAX + 39);
});

const out = (i: number, score: number): Outcome => ({ ref: { t: "fraction", s: 1, o: "", n: 10, i }, title: "Fractions", label: "", o: "", score });

test("exam date: nothing is scheduled after the deadline; far deadlines change nothing", () => {
  const now = new Date(2027, 0, 10, 15).getTime();
  for (const daysLeft of [0.03, 0.5, 1, 2, 5, 10, 30]) {
    const deadline = now + daysLeft * DAY;
    for (let step = 0; step < STEPS.length; step++) {
      for (const gap of [STEPS[step], 2 * STEPS[step]]) {
        const due = scheduleDue(now, gap, step, deadline);
        assert.ok(due <= deadline, `step ${step} gap ${gap} with ${daysLeft} days left: after the deadline`);
        assert.ok(due > now, "never in the past");
      }
    }
  }
  // 200 days away: the whole ladder (62 days) fits, so the normal gap is kept.
  assert.equal(scheduleDue(now, 3, 1, now + 200 * DAY), scheduleDue(now, 3, 1));
  // 10 days left, ladder from step 1 needs 61 days: squeezed in proportion, still increasing.
  const d1 = scheduleDue(now, 3, 1, now + 10 * DAY), d2 = scheduleDue(now, 7, 2, now + 10 * DAY);
  assert.ok(d1 < scheduleDue(now, 3, 1) && d1 > now);
  assert.ok(d2 > d1 - DAY);
});

test("exam date: recordRun fits the queue; refit pulls late items in and clearing restores the ladder; steps never change", () => {
  const now = new Date(2027, 0, 10, 15).getTime(), deadline = endOfDay("2027-01-12")!;
  assert.ok(deadline > now && new Date(deadline).getDate() === 12);
  // A plain run, then the date is set: refit pulls everything before the deadline.
  let s = recordRun(empty(), [out(0, 0), out(1, 0)], "test", now).store;
  s = { ...s, items: s.items.map((it, j) => ({ ...it, step: j + 2, due: now + 20 * DAY, last: now })) };
  const steps = s.items.map((it) => it.step);
  const fit = refit(s, deadline, now);
  assert.ok(fit.items.every((it) => it.due <= deadline));
  assert.deepEqual(fit.items.map((it) => it.step), steps);
  // Cleared: back to last + the step's gap (never sooner than before).
  const back = refit(fit, undefined, now);
  back.items.forEach((it) => assert.ok(Math.abs(it.due - (it.last + STEPS[it.step] * DAY - 4 * 3_600_000)) < 1000));
  assert.deepEqual(back.items.map((it) => it.step), steps);
  // With a deadline, recordRun never schedules past it (miss, then right answers in review).
  let r = recordRun(empty(), [out(5, 0)], "test", now, { deadline }).store;
  assert.ok(r.items.every((it) => it.due <= deadline));
  r = recordRun(r, [out(5, 1)], "review", r.items[0].due, { deadline }).store;
  assert.ok(r.items.every((it) => it.due <= deadline && it.step === 1));
  // Passed deadline: ignored.
  assert.equal(scheduleDue(now, 3, 1, now - DAY), scheduleDue(now, 3, 1));
});
