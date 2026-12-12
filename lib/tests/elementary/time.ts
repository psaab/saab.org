// Time drills: Add/Subtract Time (saab/addsubtime.cgi), Converting Time
// (saab/convertingtime.cgi) and Reading a Clock (saab/readtime.cgi).
// Same kinds, number ranges, distractor recipes, hints and solutions.
import { ri, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import type { TestDef } from "../types";
import { mc, byKind, hm } from "./common";
import { clockPicture } from "./pictures";

const T = (s: string) => `$${s}$`;

// ---------- addsubtime.cgi: five kinds; the live page served kinds 2, 4, 5 ----------
function addSubTime(r: Rng, ch: number): Problem {
  if (ch === 1) { // add, minutes stay under 60
    const h1 = ri(r, 1, 3), h2 = h1 + ri(r, 1, 3), m1 = ri(r, 1, 19), m2 = m1 + ri(r, 1, 19), H = h1 + h2, M = m1 + m2;
    return {
      prompt: `Find\n$$${hm(h1, m1)} + ${hm(h2, m2)}$$`,
      ...mc(r, T(hm(H, M)), [[H, m2 - m1], [h2 - h1, m2 - m1], [h2, M], [h1, M]].map(([a, b]) => T(hm(a, b)))),
      hint: "Add the hours and add the minutes to get the answer.",
      solution: `First add the hours and the minutes:\n$$${h1} \\text{ h } + ${h2} \\text{ h } = ${H} \\text{ h}$$and$$${m1} \\text{ min } + ${m2} \\text{ min } = ${M} \\text{ min}$$The answer is $${hm(H, M)}$.`,
    };
  }
  if (ch === 2) { // add, the minutes pass 60: carry an hour
    const h1 = ri(r, 1, 3), h2 = h1 + ri(r, 1, 3), m1 = ri(r, 10, 15), m2 = ri(r, 52, 59);
    const M1 = m1 + m2, H1 = h1 + h2, M = M1 - 60, H = H1 + 1;
    return {
      prompt: `Find:\n$$${hm(h1, m1)} + ${hm(h2, m2)}$$(The minutes in the final answer should be less than 60.)`,
      ...mc(r, T(hm(H, M)), [[H - 1, M1], [H, M1], [H + 1, M], [H + 2, M - 1]].map(([a, b]) => T(hm(a, b)))),
      hint: "Add the hours and add the minutes to get the answer. The minutes in the final answer should be less than 60.",
      solution: `First add the hours and the minutes:\n$$${h1} \\text{ h } + ${h2} \\text{ h } = ${H1} \\text{ h}$$and$$${m1} \\text{ min } + ${m2} \\text{ min } = ${M1} \\text{ min}$$Notice that$$${M1} \\text{ min} = 60 \\text{ min} + ${M} \\text{ min} = 1 \\text{ h} + ${M} \\text{ min}$$We add one hour to $${H1} \\text{ h}$ to get $${H} \\text{ h}$, and subtract $60 \\text{ min}$ from $${M1} \\text{ min}$: $${M1} \\text{ min} - 60 \\text{ min} = ${M} \\text{ min}$.\nThe answer is $${hm(H, M)}$.`,
    };
  }
  if (ch === 3) { // subtract, more minutes on top
    const h2 = ri(r, 1, 3), h1 = h2 + ri(r, 4, 8), m1 = ri(r, 30, 59), m2 = ri(r, 3, 20), H = h1 - h2, M = m1 - m2;
    return {
      prompt: `Find:\n$$${hm(h1, m1)} - ${hm(h2, m2)}$$`,
      ...mc(r, T(hm(H, M)), [[H - 1, m1 + m2], [H - 1, M], [H + 1, M], [H + 2, M - 1]].map(([a, b]) => T(hm(a, b)))),
      hint: "Subtract the hours and the minutes to get the answer.",
      solution: `First subtract the hours and the minutes:\n$$${h1} \\text{ h } - ${h2} \\text{ h } = ${H} \\text{ h}$$and$$${m1} \\text{ min } - ${m2} \\text{ min } = ${M} \\text{ min}$$The answer is $${hm(H, M)}$.`,
    };
  }
  if (ch === 4) { // subtract, same hours: the answer is minutes only
    const h = ri(r, 5, 9), m1 = 5 * ri(r, 6, 11), m2 = 5 * ri(r, 1, 3), M = m1 - m2;
    const mins = (m: number) => T(`${m} \\text{ min}`);
    return {
      prompt: `Find:\n$$${hm(h, m1)} - ${hm(h, m2)}$$`,
      ...mc(r, mins(M), [m1 + m2, M + 5 * ri(r, 1, 2), M - 5 * ri(r, 1, 2), M + ri(r, 3, 4)].map(mins)),
      hint: "Subtract the hours and the minutes to get the answer.",
      solution: `First subtract the hours and the minutes:\n$$${h} \\text{ h } - ${h} \\text{ h } = 0 \\text{ h}$$and$$${m1} \\text{ min } - ${m2} \\text{ min } = ${M} \\text{ min}$$The answer is $${M} \\text{ min}$.`,
    };
  }
  // ch 5: subtract with borrowing (fewer minutes on top)
  const h2 = ri(r, 1, 3), h1 = h2 + ri(r, 4, 8), m2 = 5 * ri(r, 6, 11), m1 = 5 * ri(r, 1, 4);
  const m1n = m1 + 60, h1n = h1 - 1, M = m1n - m2, H = h1n - h2;
  return {
    prompt: `Find:\n$$${hm(h1, m1)} - ${hm(h2, m2)}$$`,
    ...mc(r, T(hm(H, M)), [[H, M - 5], [H, M + 5], [H + 1, M], [H + 2, M - 5]].map(([a, b]) => T(hm(a, b)))),
    hint: "Subtract the hours and the minutes to get the answer.",
    solution: `Notice that $${m1} < ${m2}$.\nWe borrow one hour from $${h1} \\text{ h}$ and add it as $60$ minutes to $${m1} \\text{ min}$.\nThe hours become $${h1} - 1 = ${h1n} \\text{ h}$ and the minutes become $${m1} + 60 = ${m1n} \\text{ min}$.\nNow subtract the new hours and the new minutes:$$${h1n} \\text{ h } - ${h2} \\text{ h } = ${H} \\text{ h}$$and$$${m1n} \\text{ min } - ${m2} \\text{ min } = ${M} \\text{ min}$$The answer is $${hm(H, M)}$.`,
  };
}

// ---------- convertingtime.cgi ----------
function convertTime(r: Rng, ch: number): Problem {
  if (ch === 1) {
    const h = ri(r, 2, 5), m = ri(r, 1, 59), a = h * 60 + m, M = (v: number) => `$${v}$ min`;
    return {
      prompt: `Find the number of minutes in $${hm(h, m)}$.`,
      ...mc(r, M(a), [M((h - 1) * 60 + m), M(h * 60), M((h + 1) * 60 + m)]),
      hint: `How many minutes are in $${h}$ hours? Add those minutes to $${m}$.`,
      solution: `The number of minutes in $${h}$ hours is$$${h} \\times 60 = ${h * 60} \\text{ min}$$The answer is$$${h * 60} + ${m} = ${a} \\text{ min}$$`,
    };
  }
  const h = ri(r, 2, 6), m = ri(r, 10, 50), q = h * 60 + m;
  return {
    prompt: `How many hours and minutes are in $${q}$ minutes?`,
    ...mc(r, T(hm(h, m)), [T(hm(h - 1, m)), T(hm(h + ri(r, 1, 3), m)), T(hm(h - 1, m + ri(r, 1, 3)))]),
    hint: `Divide $${q}$ by $60$:$$${q} = 60 \\times \\text{quotient} + \\text{remainder}$$`,
    solution: `Divide $${q}$ by $60$ to see that$$${q} = 60 \\times ${h} + ${m}$$The answer is $${hm(h, m)}$.`,
  };
}

// ---------- readtime.cgi: the clock shows h:min ----------
function readClock(r: Rng, ch: number): Problem {
  const h = ri(r, 2, 9);
  const base = (min: number, extra = "") => ({
    prompt: "What is the time on the clock below?",
    image: clockPicture(h, min),
    hint: "Where is the minute hand and where is the hour hand?",
    solution: `The minute hand is at $${min}$ and the hour hand is between $${h}$ and $${h + 1}$.${extra}`,
  });
  if (ch === 1) {
    const min = ri(r, 10, 35), past = (m: number, hh: number) => T(`${m} \\text{ minutes past } ${hh}`);
    const ans = past(min, h);
    return { ...base(min, `\nThe answer is ${ans}.`), ...mc(r, ans, [past(min, h + 1), past(min, h + ri(r, 2, 3)), past(min + ri(r, 1, 3), h)]) };
  }
  if (ch === 2) {
    const min = ri(r, 10, 50), clock = (hh: number, m: number) => T(`${hh}{:}${m}`);
    const ans = clock(h, min);
    return { ...base(min, `\nThe answer is ${ans}.`), ...mc(r, ans, [clock(h - 1, min), clock(h + ri(r, 1, 3), min), clock(h - 1, min + ri(r, 1, 3))]) };
  }
  // ch 3: "minutes to" the next hour
  const min = ri(r, 45, 54), diff = 60 - min, to = (m: number, hh: number) => T(`${m} \\text{ minutes to } ${hh}`);
  const ans = to(diff, h + 1);
  // (the original drew the last distractor's minutes before computing 60 − min, so it was always 1–3)
  return { ...base(min, `\nSo $60 - ${min} = ${diff}$ minutes are left to $${h + 1}$.\nThe answer is ${ans}.`), ...mc(r, ans, [to(diff, h), to(min, h), to(diff + ri(r, 1, 3), h + 1)]) };
}

const ADD_SUB_KINDS = ["As the original: carrying, same hours, borrowing", "Adding (no carrying)", "Adding with carrying", "Subtracting (no borrowing)", "Subtracting, same hours", "Subtracting with borrowing"];
const CONVERT_KINDS = ["Both kinds", "Hours and minutes → minutes", "Minutes → hours and minutes"];
const CLOCK_KINDS = ["All three kinds", "Minutes past the hour", "As h:mm", "Minutes to the hour"];
export const ADD_SUB_TIME_TEST: TestDef = {
  id: "add-subtract-time", title: "Adding and Subtracting Time",
  intro: "Add and subtract hours and minutes, carrying and borrowing 60 minutes. Each problem has a hint and a worked solution.",
  options: [{ label: "Kind", choices: ADD_SUB_KINDS }],
  gen: byKind(ADD_SUB_KINDS, [2, 4, 5], addSubTime),
};
export const CONVERT_TIME_TEST: TestDef = {
  id: "converting-time", title: "Converting Time",
  intro: "Hours and minutes to minutes, and minutes to hours and minutes.",
  options: [{ label: "Kind", choices: CONVERT_KINDS }],
  gen: byKind(CONVERT_KINDS, [1, 2], convertTime),
};
export const READ_CLOCK_TEST: TestDef = {
  id: "reading-a-clock", title: "Reading a Clock",
  intro: "Read the time on an analog clock: minutes past, minutes to, or as h:mm.",
  options: [{ label: "Kind", choices: CLOCK_KINDS }],
  gen: byKind(CLOCK_KINDS, [1, 2, 3], readClock),
};
