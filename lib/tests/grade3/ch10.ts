// Grade 3 Chapter 10 — Time ("How do you use a timeline to represent the
// start time, end time, and elapsed time of an activity?").
// Original problems written to each lesson's objective; numbers, names,
// contexts and pictures are generated (clocks: ../elementary/pictures.ts,
// timelines: pictures-ch10.ts).
//
// Conventions: clock times are plain text ("4:23", "4:23 p.m."), durations
// are plain text ("2 h 10 min"); arithmetic in solutions is LaTeX.
import { ri, pick, shuffle, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import { generator as gen0, type AnswerMode, type Source } from "../../suite";
import type { Chapter } from "./types";
import { imgChoice } from "./svg";
import { clockPicture } from "../elementary/pictures";
import { timelinePicture } from "./pictures-ch10";

// ---------------------------------------------------------------- helpers
type Ans = Partial<Problem>;
/** "at 4:05 p.m.." -> "at 4:05 p.m." (a time ending a sentence). */
const tidy = (s: string) => s.replace(/([ap])\.m\.\./g, "$1.m.");
function generator(size: number, make: (r: Rng, k: number, mode: AnswerMode) => Problem): Source {
  return gen0(size, (r, k, mode) => {
    const p = make(r, k, mode);
    return { ...p, prompt: tidy(p.prompt), solution: tidy(p.solution), ...(p.choices ? { choices: p.choices.map(tidy) } : {}) };
  });
}
const NAMES = ["Ava", "Ben", "Carmen", "Dev", "Ella", "Felix", "Grace", "Hugo", "Isla", "Jamal", "Kira", "Luis", "Mina", "Nate", "Olive", "Pablo", "Rin", "Sofia", "Tomas", "Yara"];
const pad = (m: number) => String(m).padStart(2, "0");
const next = (h: number) => (h % 12) + 1;
const prev = (h: number) => ((h + 10) % 12) + 1;
/** "4:23" (a clock face time, no a.m./p.m.). */
const clock = (h: number, m: number) => `${h}:${pad(m)}`;
const norm = (t: number) => ((t % 1440) + 1440) % 1440;
/** t = minutes after midnight (may run past midnight): "4:23 p.m.", "12:00 noon". */
export function fmt(t: number): string {
  const u = norm(t), H = Math.floor(u / 60);
  if (u === 720) return "12:00 noon";
  if (u === 0) return "12:00 midnight";
  return `${H % 12 || 12}:${pad(u % 60)} ${H < 12 ? "a.m." : "p.m."}`;
}
/** A duration: "2 h 10 min", "45 min", "3 h". */
export function dur(d: number): string {
  const h = Math.floor(d / 60), m = d % 60;
  return h && m ? `${h} h ${m} min` : h ? `${h} h` : `${m} min`;
}
const mins = (n: number) => (n === 1 ? "1 minute" : `${n} minutes`);

/** 3–5 distinct choices: the answer, then distractors in order of preference, shuffled. */
function choices(r: Rng, answer: string, distractors: string[], max = 4): Ans {
  const seen = new Set([answer]), list = [answer];
  for (const d of distractors) if (!seen.has(d) && list.length < max) { seen.add(d); list.push(d); }
  if (list.length < 3) throw new Error(`too few choices for ${answer}`);
  const c = shuffle(r, list);
  return { choices: c, answerIndex: c.indexOf(answer) };
}
const TIME_RE = /^(\d{1,2})\s*[:.]\s*(\d{2})\s*(?:([ap])\.?\s*m\.?|(noon|midnight))?$/;
/** A typed clock time "h:mm" (a.m./p.m. ignored). */
function clockAns(h: number, m: number): Ans {
  return {
    check: (s) => { const x = s.trim().toLowerCase().match(TIME_RE); return !!x && +x[1] === h && +x[2] === m; },
    answerLabel: clock(h, m), placeholder: "like 4:05",
  };
}
/** A typed time of day: "h:mm a.m./p.m."; the a.m./p.m. may be left out unless `need` (but must be right if given). */
function timeAns(t: number, need: boolean): Ans {
  const u = norm(t), H = Math.floor(u / 60), half = H < 12 ? "a" : "p";
  return {
    check: (s) => {
      const x = s.trim().toLowerCase().match(TIME_RE);
      if (!x || +x[1] !== (H % 12 || 12) || +x[2] !== u % 60) return false;
      const given = x[3] ?? (x[4] ? (x[4] === "noon" ? "p" : "a") : undefined);
      return given ? given === half : !need;
    },
    answerLabel: fmt(t), placeholder: "like 4:05 p.m.",
  };
}
/** A duration typed as hours and minutes, or chosen. */
/** Wrong durations are minutes, or strings for wrong forms like "1 h 75 min". */
function durAns(r: Rng, mode: AnswerMode, d: number, wrong: (number | string)[], mcOriginal = false): Ans {
  if (mode === "mc" || (mode === "original" && mcOriginal)) {
    const fill = [d + 60, d + 10, d - 10, d + 120];
    return choices(r, dur(d), [...wrong, ...fill].filter((x) => typeof x === "string" || (x > 0 && x !== d)).map((x) => (typeof x === "string" ? x : dur(x))));
  }
  return { fields: [{ label: "hours", answer: Math.floor(d / 60), tolerance: 0 }, { label: "minutes", answer: d % 60, tolerance: 0 }] };
}
/** A number answer (typed) or choices. */
function numAns(r: Rng, mode: AnswerMode, x: number, wrong: number[], unit: string, mcOriginal = false): Ans {
  if (mode === "mc" || (mode === "original" && mcOriginal)) {
    const f = (v: number) => `${v} ${unit}`;
    return choices(r, f(x), [...wrong, x + 10, x - 10, x + 60].filter((v) => v > 0 && v !== x).map(f));
  }
  return { answer: x, tolerance: 0, unit, placeholder: "a number" };
}
/** "Count by fives to 20, then 3 more makes 23." */
function countMinutes(m: number): string {
  const q = Math.floor(m / 5), e = m % 5;
  if (q === 0) return `Count ${m} small marks after the 12.`;
  if (e === 0) return `It points right at the ${q}, and counting by fives, $${q} \\times 5 = ${m}$.`;
  return `Count by fives to ${5 * q}, then count on ${e} more small mark${e > 1 ? "s" : ""} to ${m}.`;
}

// ================================================================ 10.1 Telling Time
/** Clock picture → "23 minutes past 4" / "12 minutes to 9". */
const pastTo = generator(2, (r, k, mode) => {
  const to = k % 2 === 1, h = ri(r, 1, 12), min = to ? ri(r, 31, 58) : ri(r, 2, 29), left = 60 - min, nh = next(h);
  const say = (n: number, w: string, hh: number) => `${mins(n)} ${w} ${hh}`;
  const ans = to ? say(left, "to", nh) : say(min, "past", h);
  const solution = to
    ? `The minute hand is at ${min} minutes. ${countMinutes(min)}\nFrom ${min} on to 60 is $60 - ${min} = ${left}$ minutes still to go.\nThe hour hand has passed ${h} and is getting close to ${nh}.\nSo the time is ${ans} (we also write ${clock(h, min)}).\n"To" counts the minutes still left before the NEXT hour, so it is not "${say(left, "to", h)}" and not "${say(left, "past", h)}".`
    : `The hour hand has passed ${h} but has not reached ${nh}, so the hour is ${h}.\nThe minute hand is at ${min} minutes. ${countMinutes(min)}\nSo the time is ${ans} (we also write ${clock(h, min)}).\n"Past" counts the minutes after the hour that has just gone by, so it is not "${say(min, "past", nh)}".`;
  const base = { image: clockPicture(h, min), solution, hint: to ? "The minute hand is past the 6, so use \"to\": how many minutes are left until the next hour?" : "Which hour has the hour hand just passed? Count the minutes from the 12." };
  if (mode === "typed") return {
    ...base, prompt: to ? "Write the time on the clock using \"to\":\n___ minutes to ___ o'clock." : "Write the time on the clock using \"past\":\n___ minutes past ___ o'clock.",
    fields: [{ label: to ? "minutes to" : "minutes past", answer: to ? left : min, tolerance: 0 }, { label: "the hour", answer: to ? nh : h, tolerance: 0 }],
  };
  return {
    ...base, prompt: `What time does the clock show?`,
    ...choices(r, ans, to ? [say(left, "past", h), say(left, "to", h), say(min, "to", nh)] : [say(min, "past", nh), say(min, "to", h), say(left, "past", h)]),
  };
});

/** Clock picture → "4:23". */
const readDigital = generator(2, (r, k, mode) => {
  const late = k % 2 === 1, h = ri(r, 1, 12), min = late ? ri(r, 33, 58) : ri(r, 3, 28), nh = next(h);
  const num = Math.floor(min / 5) || 12;
  const solution = `The minute hand is at ${min} minutes. ${countMinutes(min)}\nThe hour hand is between ${h} and ${nh}, so the hour is ${h}.${late ? ` (It is close to ${nh}, but it has not reached ${nh} yet.)` : ""}\nThe clock shows ${clock(h, min)}.${min >= 5 ? `\nThe minute hand pointing near the ${num} means ${min} minutes, not ${num} minutes.` : ""}`;
  const base = { prompt: "What time does the clock show? Write it the way a digital clock shows it (hour:minutes).", image: clockPicture(h, min), hint: "The short hand shows the hour, the long hand shows the minutes.", solution };
  if (mode === "typed") return { ...base, ...clockAns(h, min) };
  return { ...base, ...choices(r, clock(h, min), [clock(nh, min), clock(h, num), clock(num, (h * 5) % 60), clock(prev(h), min)]) };
});

const CONTEXTS = ["The school bus comes at", "Recess starts at", "The movie begins at", "Grandma calls at", "The bread is ready at", "Swim class ends at", "The library opens at", "The train leaves at", "Soccer practice starts at", "The pizza arrives at"];
/** "12 minutes to 9" → "8:48". */
const sayToDigital = generator(2, (r, k, mode) => {
  const to = k % 2 === 1, H = ri(r, 1, 12), n = ri(r, 2, 29), ctx = pick(r, CONTEXTS);
  const h = to ? prev(H) : H, m = to ? 60 - n : n;
  const phrase = `${mins(n)} ${to ? "to" : "past"} ${H}`;
  const solution = to
    ? `"${phrase}" means ${n} minutes BEFORE ${H}:00, so the hour is still ${h}.\nThe minutes: $60 - ${n} = ${m}$.\nSo the time is ${clock(h, m)}.\n(${clock(H, n)} would be ${phrase.replace(" to ", " past ")}, which is ${n} minutes AFTER ${H}:00.)`
    : `"${phrase}" means ${n} minutes AFTER ${H}:00.\nSo the time is ${clock(h, m)}.\n(${clock(prev(H), 60 - n)} would be ${phrase.replace(" past ", " to ")}, which is before ${H}:00.)`;
  const base = { prompt: `${ctx} ${phrase}. How does a digital clock show this time?`, hint: to ? `"To" means before the hour. What time is ${n} minutes before ${H}:00?` : `"Past" means after the hour.`, solution };
  if (mode === "typed") return { ...base, ...clockAns(h, m) };
  return { ...base, ...choices(r, clock(h, m), to ? [clock(H, n), clock(h, n), clock(H, m)] : [clock(prev(H), 60 - n), clock(next(H), n), clock(H, 60 - n)]) };
});

/** Which clock shows the time? (picture choices) */
const whichClock = generator(3, (r, k) => {
  const h = ri(r, 1, 12), nh = next(h);
  let min = k === 1 ? ri(r, 31, 58) : k === 2 ? ri(r, 2, 29) : ri(r, 1, 58);
  if (min === 30) min = 31;
  const label = k === 1 ? `${mins(60 - min)} to ${nh}` : k === 2 ? `${mins(min)} past ${h}` : clock(h, min);
  // hands swapped: hour hand where the minute hand should be, minute hand on the hour number
  const M = (h * 5) % 60, swapped = Math.abs(((min - M + 90) % 60) - 30) > 8 ? clockPicture(min / 5 - M / 60, M) : clockPicture(prev(h), min);
  const pic = (src: string) => imgChoice(src, "a clock");
  const ans = pic(clockPicture(h, min));
  return {
    html: true, prompt: `Which clock shows <b>${label}</b>?`,
    ...choices(r, ans, [pic(clockPicture(nh, min)), pic(clockPicture(h, 60 - min)), pic(swapped)]),
    hint: "Check the long minute hand first, then check that the short hour hand is between the right two numbers.",
    solution: `${label === clock(h, min) ? "" : `${label} is ${clock(h, min)}. `}The right clock has the long minute hand at ${min} minutes and the short hour hand between ${h} and ${nh}${min > 30 ? `, closer to ${nh}` : `, closer to ${h}`}.<br>A clock with the hour hand between ${nh} and ${next(nh)} shows ${clock(nh, min)}, one hour too late. A clock with the minute hand at ${60 - min} minutes mixes up "past" and "to".`,
  };
});

const ACTS: { act: string; am: boolean; lo: number; hi: number }[] = [
  { act: "eats breakfast", am: true, lo: 6, hi: 8 },
  { act: "walks to school", am: true, lo: 7, hi: 8 },
  { act: "has morning recess", am: true, lo: 9, hi: 10 },
  { act: "watches the sun rise", am: true, lo: 5, hi: 6 },
  { act: "feeds the cat before school", am: true, lo: 6, hi: 7 },
  { act: "eats dinner", am: false, lo: 5, hi: 7 },
  { act: "goes to bed", am: false, lo: 8, hi: 9 },
  { act: "plays soccer after school", am: false, lo: 3, hi: 5 },
  { act: "reads a bedtime story", am: false, lo: 7, hi: 8 },
  { act: "does homework after school", am: false, lo: 3, hi: 5 },
  { act: "watches the sun set", am: false, lo: 6, hi: 7 },
];
/** a.m. or p.m. from context. */
const amPm = generator(2, (r, k, mode) => {
  const name = pick(r, NAMES), a = pick(r, ACTS), h = ri(r, a.lo, a.hi), m = 5 * ri(r, 1, 11), t = clock(h, m);
  const right = a.am ? "a.m." : "p.m.", wrong = a.am ? "p.m." : "a.m.";
  const why = `a.m. times are from midnight to noon (night and morning); p.m. times are from noon to midnight (afternoon and evening). ${name} ${a.act} in the ${a.am ? "morning" : h >= 5 ? "evening" : "afternoon"}, so it is ${t} ${right}.`;
  if (mode === "typed") return {
    prompt: `${name} ${a.act} at ${t}. Is that ${t} a.m. or ${t} p.m.? Type a.m. or p.m.`,
    accept: a.am ? ["a.m.", "am", "a.m", "am."] : ["p.m.", "pm", "p.m", "pm."], placeholder: "a.m. or p.m.",
    hint: "Morning times are a.m.; afternoon and evening times are p.m.", solution: why,
  };
  if (k % 2 === 0) {
    const night = `${ri(r, 1, 2)}:${pad(m)} a.m.`;
    return {
      prompt: `${name} ${a.act}. Which time makes the most sense?`,
      ...choices(r, `${t} ${right}`, [`${t} ${wrong}`, night]),
      hint: "Morning times are a.m.; afternoon and evening times are p.m.",
      solution: `${why} ${night} is in the middle of the night, when ${name} is asleep.`,
    };
  }
  const others = shuffle(r, ACTS.filter((x) => x.am !== a.am)).slice(0, 3).map((x) => x.act);
  return {
    prompt: `It is ${t} ${right}. What is ${name} most likely doing?`,
    ...choices(r, `${name} ${a.act}.`, others.map((o) => `${name} ${o}.`)),
    hint: `Is ${t} ${right} in the morning, the afternoon or the evening?`,
    solution: `${t} ${right} is in the ${a.am ? "morning" : h >= 5 ? "evening" : "afternoon"}. a.m. means from midnight to noon; p.m. means from noon to midnight. So ${name} most likely ${a.act}. The other choices happen in the ${a.am ? "afternoon or evening (p.m.)" : "morning (a.m.)"}.`,
  };
});

// ================================================================ 10.2 Converting Hours and Minutes
/** 3 h 15 min = ? min */
const toMinutes = generator(3, (r, k, mode) => {
  const h = ri(r, 1, 5), m = k === 0 ? 0 : k === 1 ? 5 * ri(r, 1, 11) : ri(r, 1, 59), a = 60 * h + m;
  const given = dur(60 * h + m);
  return {
    prompt: `${given} = ___ min. How many minutes is that?`,
    hint: "1 hour is 60 minutes.",
    solution: `1 h = 60 min, so ${h} h = $${h} \\times 60 = ${60 * h}$ min.${m ? `\nThen add the ${m} min: $${60 * h} + ${m} = ${a}$ min.` : ""}\nSo ${given} = ${a} min. (Not ${100 * h + m} min: an hour has 60 minutes, not 100.)`,
    ...numAns(r, mode, a, [100 * h + m, m ? 60 * h : 30 * h, m ? 60 * (h + 1) + m : 10 * h], "min"),
  };
});

/** 130 min = ? h ? min */
const toHoursMinutes = generator(2, (r, k, mode) => {
  const h = ri(r, 1, 4), m = k === 0 ? 5 * ri(r, 1, 11) : ri(r, 1, 59), q = 60 * h + m;
  const sixties = Array.from({ length: h }, () => "60").join(" + ");
  const hundred = q >= 100 && q % 100 ? `${Math.floor(q / 100)} h ${q % 100} min` : -1; // 130 read as "1 h 30 min"
  return {
    prompt: `${q} min = ___ h ___ min. Write ${q} minutes in hours and minutes.`,
    hint: "Take away 60 minutes for every hour you can.",
    solution: `Every 60 minutes make 1 hour.\n$${q} = ${sixties} + ${m}$\nThat is ${h} group${h > 1 ? "s" : ""} of 60 minutes and ${m} minutes left over.\nSo ${q} min = ${dur(q)}.${q >= 100 ? `\n(It is not ${Math.floor(q / 100)} h ${q % 100} min: an hour is 60 minutes, not 100.)` : ""}`,
    ...durAns(r, mode, q, [hundred, q + 60, q - 60, m === 30 ? -1 : 60 * h + (60 - m)]),
  };
});

/** Which is longer? / which is the longest? */
const compareDur = generator(2, (r, k, mode) => {
  const name = pick(r, NAMES);
  if (k === 0) {
    const h = ri(r, 1, 3), m = 5 * ri(r, 1, 11), a = 60 * h + m, diff = 5 * pick(r, [-3, -2, -1, 1, 2, 3, 0]), b = a + (mode === "typed" && diff === 0 ? 10 : diff);
    const A = `${name} read for ${dur(a)}`, B = `then played outside for ${b} min`;
    if (mode === "typed") return {
      prompt: `${A}, ${B}. How many minutes longer is the longer activity?`,
      hint: `Write ${dur(a)} in minutes first.`,
      solution: `${dur(a)} = $${h} \\times 60 + ${m} = ${a}$ min.\nThe difference is $${Math.max(a, b)} - ${Math.min(a, b)} = ${Math.abs(a - b)}$ min.`,
      answer: Math.abs(a - b), tolerance: 0, unit: "min",
    };
    const ans = a > b ? `Reading (${dur(a)})` : a < b ? `Playing outside (${b} min)` : "They took the same time.";
    return {
      prompt: `${A}, ${B}. Which took longer?`,
      ...choices(r, ans, [`Reading (${dur(a)})`, `Playing outside (${b} min)`, "They took the same time."]),
      hint: `Write ${dur(a)} in minutes first.`,
      solution: `${dur(a)} = $${h} \\times 60 + ${m} = ${a}$ min, and playing took ${b} min.\n${a === b ? "They are the same." : `$${Math.max(a, b)} > ${Math.min(a, b)}$, so ${a > b ? "reading" : "playing outside"} took longer.`}${b > 100 ? `\n(Careful: ${b} min is not ${Math.floor(b / 100)} h ${b % 100} min, because 1 h = 60 min.)` : ""}`,
    };
  }
  // four durations, two written in minutes, two in hours and minutes
  const base = 5 * ri(r, 14, 30), offs = shuffle(r, [0, 5, 10, 15, 20, 25, 30, 35]).slice(0, 4).map((o) => base + o);
  const show = offs.map((d, i) => (i % 2 ? `${d} min` : dur(d)));
  const top = Math.max(...offs), ans = show[offs.indexOf(top)];
  if (mode === "typed") return {
    prompt: `${name}'s four videos last ${show.join(", ")}. How many minutes long is the longest one?`,
    hint: "Write every time in minutes.",
    solution: `In minutes: ${offs.map((d, i) => `${show[i]} = ${d} min`).join("; ")}.\nThe longest is ${top} min.`,
    answer: top, tolerance: 0, unit: "min",
  };
  return {
    prompt: `Which of these is the longest time?`,
    ...choices(r, ans, show, 5),
    hint: "Write every time in minutes.",
    solution: `In minutes: ${offs.map((d, i) => `${show[i]} = ${d} min`).join("; ")}.\nThe longest is ${ans}.`,
  };
});

const HOBBIES = ["practiced piano", "read", "swam", "worked in the garden", "built with blocks", "drew pictures", "rode a bike"];
/** Word problems with two durations (sum, difference, repeated). */
const durationWords = generator(3, (r, k, mode) => {
  const name = pick(r, NAMES), act = pick(r, HOBBIES);
  if (k === 0) {
    const a = 60 + 5 * ri(r, 1, 11), b = 5 * ri(r, 6, 11), t = a + b;
    return {
      prompt: `${name} ${act} for ${dur(a)} on Saturday and for ${b} min on Sunday. How long is that in all? Give hours and minutes.`,
      hint: "Add the minutes. If you get 60 or more, make another hour.",
      solution: `$${a % 60} + ${b} = ${(a % 60) + b}$ min${(a % 60) + b >= 60 ? ` = ${dur((a % 60) + b)}` : ""}.\nAdd the 1 h from Saturday: ${dur(a)} + ${b} min = ${dur(t)}.`,
      ...durAns(r, mode, t, [t - 60, t + 60, 60 + Math.abs((a % 60) - b)]),
    };
  }
  if (k === 1) {
    const a = 60 + 5 * ri(r, 1, 11), b = 5 * ri(r, 4, 11), d = a - b;
    return {
      prompt: `${name} ${act} for ${dur(a)} on Monday and for ${b} min on Tuesday. How many more minutes did ${name} spend on Monday?`,
      hint: `Write ${dur(a)} in minutes first.`,
      solution: `${dur(a)} = $60 + ${a - 60} = ${a}$ min.\n$${a} - ${b} = ${d}$ min more on Monday.`,
      ...numAns(r, mode, d, [Math.abs(100 + (a - 60) - b), Math.abs(a - 60 - b), a + b], "min"),
    };
  }
  // thinking cap: the same class several times
  const each = 5 * ri(r, 7, 11), times = ri(r, 2, 4), t = each * times;
  return {
    prompt: `${name}'s dance class lasts ${each} min. ${name} goes ${times} times a week. How long is that each week, in hours and minutes?`,
    hint: "Find the total minutes first, then make hours of 60 minutes.",
    solution: `$${times} \\times ${each} = ${t}$ min.\n$${t} = ${Array.from({ length: Math.floor(t / 60) }, () => "60").join(" + ")}${t % 60 ? ` + ${t % 60}` : ""}$, so it is ${dur(t)}.`,
    ...durAns(r, mode, t, [Math.floor(t / 100) * 60 + (t % 100), t - 60, t + 60]),
  };
});

// ================================================================ 10.3 Elapsed Time
const DOING = ["hiking", "baking bread", "watching a movie", "playing at the park", "doing a jigsaw puzzle", "practicing the violin", "building a sandcastle", "visiting the museum", "fishing at the lake", "painting a picture", "reading a book", "cleaning the garage"];
/**
 * Start and end (minutes after midnight). k 0: same half of the day, times on
 * the 5-minute marks; k 1: any minute; k 2: across noon or midnight.
 * The end is always in a later hour than the start, never on the hour.
 */
function span(r: Rng, k: number): [number, number] {
  const mm = () => (k === 1 ? ri(r, 1, 59) : 5 * ri(r, 1, 11));
  if (k === 2) {
    const base = pick(r, [10, 11, 22, 23]), H1 = ri(r, base < 20 ? 12 : 24, base + 2);
    return [base * 60 + mm(), H1 * 60 + mm()];
  }
  const base = pick(r, [6, 7, 8, 13, 14, 15, 16, 17]), H1 = base + ri(r, 1, 3);
  return [base * 60 + mm(), H1 * 60 + mm()];
}
/** Counting on from t0 to t1 in steps: to the next hour, whole hours, then minutes. */
function countOn(t0: number, t1: number): string {
  const nh = Math.ceil(t0 / 60) * 60, lh = Math.floor(t1 / 60) * 60;
  if (lh < nh) return `From ${fmt(t0)} to ${fmt(t1)} is ${t1 - t0} min.`;
  const a = nh - t0, b = (lh - nh) / 60, c = t1 - lh, parts: string[] = [];
  if (a) parts.push(`From ${fmt(t0)} to ${fmt(nh)} is ${a} min.`);
  if (b) parts.push(`From ${fmt(nh)} to ${fmt(lh)} is ${b} h.`);
  if (c) parts.push(`From ${fmt(lh)} to ${fmt(t1)} is ${c} min.`);
  const m = a + c, mm = m >= 60 ? ` = ${dur(m)}` : "";
  if (parts.length === 1) return parts[0];
  parts.push(`Put the parts together: ${b ? `${b} h and ` : ""}${a && c ? `$${a} + ${c} = ${m}$` : m} min${mm}.\nSo ${dur(t1 - t0)} passed.`);
  return parts.join("\n");
}
/** Adding a duration to a time: whole hours first, then minutes (count on to the next hour). */
function addOn(t0: number, d: number): string {
  const h = Math.floor(d / 60), m = d % 60, t = t0 + 60 * h, out: string[] = [];
  if (h) out.push(`Start at ${fmt(t0)} and count on ${h} h: ${fmt(t)}.`);
  else out.push(`Start at ${fmt(t0)}.`);
  if (m) {
    const toHour = 60 - (norm(t) % 60);
    out.push(m >= toHour && toHour < 60 ? `Count on ${m} min: ${toHour} min takes you to ${fmt(t + toHour)}, and ${m - toHour} min more makes ${fmt(t + m)}.` : `Count on ${m} min: ${fmt(t + m)}.`);
  }
  return out.join("\n");
}
/** Subtracting a duration from a time: count back whole hours, then minutes. */
function countBack(t1: number, d: number): string {
  const h = Math.floor(d / 60), m = d % 60, t = t1 - 60 * h, out: string[] = [];
  if (h) out.push(`Start at ${fmt(t1)} and count back ${h} h: ${fmt(t)}.`);
  else out.push(`Start at ${fmt(t1)}.`);
  if (m) {
    const back = norm(t) % 60;
    out.push(m > back && back > 0 ? `Count back ${m} min: ${back} min takes you back to ${fmt(t - back)}, and ${m - back} min more makes ${fmt(t - m)}.` : `Count back ${m} min: ${fmt(t - m)}.`);
  }
  return out.join("\n");
}
const marksFor = (t0: number, t1: number) => {
  const nh = Math.ceil(t0 / 60) * 60, lh = Math.floor(t1 / 60) * 60, out = [fmt(t0)];
  if (nh > t0 && nh < t1) out.push(fmt(nh));
  if (lh > nh && lh < t1) out.push(fmt(lh));
  out.push(fmt(t1));
  return out;
};
const crossing = (k: number) => (k === 2 ? "\nCareful: the time passes 12 o'clock, so a.m. changes to p.m. (or p.m. to a.m.)." : "");

/** Elapsed time from start and end. */
const elapsed = generator(3, (r, k, mode) => {
  const [t0, t1] = span(r, k), d = t1 - t0, name = pick(r, NAMES), act = pick(r, DOING);
  const h0 = Math.floor(norm(t0) / 60) % 12 || 12, h1 = Math.floor(norm(t1) / 60) % 12 || 12;
  const naive = k === 2 || h1 < 1 ? -1 : (h1 * 100 + (t1 % 60)) - (h0 * 100 + (t0 % 60)), bad = naive >= 100 && naive % 100 >= 60;
  const marks = marksFor(t0, t1);
  return {
    prompt: `${name} started ${act} at ${fmt(t0)} and finished at ${fmt(t1)}. How long did ${name} spend ${act}?`,
    image: timelinePicture(marks, [{ from: 0, to: marks.length - 1, label: "?" }]),
    hint: "Count on from the start time to the next hour, then whole hours, then the minutes left.",
    solution: `${countOn(t0, t1)}${crossing(k)}${bad ? `\n(Subtracting ${h1}${pad(t1 % 60)} − ${h0}${pad(t0 % 60)} like ordinary numbers gives ${Math.floor(naive / 100)} h ${naive % 100} min, which is wrong: an hour has 60 minutes, not 100.)` : ""}`,
    ...durAns(r, mode, d, [bad ? `${Math.floor(naive / 100)} h ${naive % 100} min` : -1, k === 2 ? 720 - d : -1, d - 60, d + 60, d % 60 === 30 ? -1 : Math.floor(d / 60) * 60 + (60 - (d % 60))]),
  };
});

/** End time from start and elapsed time. */
const endTime = generator(3, (r, k, mode) => {
  const [t0, t1] = span(r, k), d = t1 - t0, name = pick(r, NAMES), act = pick(r, DOING);
  const base = {
    prompt: `${name} started ${act} at ${fmt(t0)} and spent ${dur(d)} on it. At what time did ${name} finish?${k === 2 ? " (Write a.m. or p.m.)" : ""}`,
    image: timelinePicture([fmt(t0), "?"], [{ from: 0, to: 1, label: dur(d) }]),
    hint: "Count on the hours first, then the minutes.",
    solution: `${addOn(t0, d)}\n${name} finished at ${fmt(t1)}.${crossing(k)}`,
  };
  if (mode === "typed") return { ...base, ...timeAns(t1, k === 2) };
  return { ...base, ...choices(r, fmt(t1), [k === 2 ? fmt(t1 + 720) : fmt(t1 - 60), fmt(t1 + 60), fmt(t1 - 60), fmt(t0 - d), fmt(t1 + 10)]) };
});

/** Start time from end and elapsed time. */
const startTime = generator(3, (r, k, mode) => {
  const [t0, t1] = span(r, k), d = t1 - t0, name = pick(r, NAMES), act = pick(r, DOING);
  const base = {
    prompt: `${name} finished ${act} at ${fmt(t1)}. ${name} had spent ${dur(d)} on it. At what time did ${name} start?${k === 2 ? " (Write a.m. or p.m.)" : ""}`,
    image: timelinePicture(["?", fmt(t1)], [{ from: 0, to: 1, label: dur(d) }]),
    hint: "Count back from the end time: first the hours, then the minutes.",
    solution: `${countBack(t1, d)}\n${name} started at ${fmt(t0)}.${crossing(k)}\nCheck: ${fmt(t0)} + ${dur(d)} = ${fmt(t1)}.`,
  };
  if (mode === "typed") return { ...base, ...timeAns(t0, k === 2) };
  return { ...base, ...choices(r, fmt(t0), [k === 2 ? fmt(t0 + 720) : fmt(t0 + 60), fmt(t1 + d), fmt(t0 - 60), fmt(t0 + 60), fmt(t0 - 10)]) };
});

const PLACES = ["zoo", "beach", "science museum", "aquarium", "farm", "lake", "water park"];
const FAMILIES = ["Garcia", "Nguyen", "Okafor", "Smith", "Kowalski", "Haddad", "Larsen", "Tanaka"];
/** Two-step problems with a timeline (Put on your thinking cap!). */
const twoStep = generator(3, (r, k, mode) => {
  if (k === 0) { // forward: drive, then stay
    const t0 = 60 * ri(r, 7, 9) + 5 * ri(r, 1, 11), d1 = 5 * ri(r, 7, 23), d2 = 5 * ri(r, 13, 40), t1 = t0 + d1, t2 = t1 + d2;
    const fam = pick(r, FAMILIES), place = pick(r, PLACES);
    const base = {
      prompt: `The ${fam} family left home at ${fmt(t0)}. The drive to the ${place} took ${dur(d1)}. They stayed at the ${place} for ${dur(d2)}. At what time did they leave the ${place}? (Write a.m. or p.m.)`,
      image: timelinePicture([fmt(t0), "arrive", "?"], [{ from: 0, to: 1, label: dur(d1) }, { from: 1, to: 2, label: dur(d2) }]),
      hint: "First find when they got to the " + place + ". Then add the time they stayed.",
      solution: `Step 1: when did they arrive?\n${addOn(t0, d1)}\nStep 2: when did they leave?\n${addOn(t1, d2)}\nThey left the ${place} at ${fmt(t2)}.`,
    };
    if (mode === "typed") return { ...base, ...timeAns(t2, true) };
    return { ...base, ...choices(r, fmt(t2), [fmt(t1), fmt(t2 + 720), fmt(t2 - 60), fmt(t2 + 60)]) };
  }
  if (k === 1) { // backward: two train rides with a wait
    const t3 = 60 * ri(r, 13, 17) + 5 * ri(r, 1, 11), d1 = 5 * ri(r, 9, 20), w = 5 * ri(r, 2, 6), d2 = 5 * ri(r, 7, 15), tot = d1 + w + d2, t0 = t3 - tot;
    const name = pick(r, NAMES);
    const base = {
      prompt: `${name} took two trains to visit a cousin. The first train ride took ${dur(d1)}. Then ${name} waited ${w} min for the second train. The second ride took ${dur(d2)}. ${name} arrived at ${fmt(t3)}. At what time did ${name} leave on the first train? (Write a.m. or p.m.)`,
      image: timelinePicture(["?", "", "", fmt(t3)], [{ from: 0, to: 1, label: dur(d1) }, { from: 1, to: 2, label: `${w} min` }, { from: 2, to: 3, label: dur(d2) }]),
      hint: "Add up the three parts of the trip, then count back from the arrival time.",
      solution: `The whole trip took ${dur(d1)} + ${w} min + ${dur(d2)}: $${d1} + ${w} + ${d2} = ${tot}$ min = ${dur(tot)}.\n${countBack(t3, tot)}\n${name} left at ${fmt(t0)}.`,
    };
    if (mode === "typed") return { ...base, ...timeAns(t0, true) };
    return { ...base, ...choices(r, fmt(t0), [fmt(t3 - d1 - d2), fmt(t0 + 720), fmt(t0 + 60), fmt(t0 - 60)]) };
  }
  // two practice sessions: total time
  const name = pick(r, NAMES), act = pick(r, ["practiced the drums", "played chess", "worked on a model plane", "studied spelling words"]);
  const a1 = 60 * ri(r, 14, 15) + 5 * ri(r, 6, 11), b1 = a1 + 5 * ri(r, 7, 12), a2 = 60 * ri(r, 18, 19) + 5 * ri(r, 1, 10), b2 = a2 + 5 * ri(r, 7, 12);
  const d1 = b1 - a1, d2 = b2 - a2, t = d1 + d2;
  return {
    prompt: `${name} ${act} from ${fmt(a1)} to ${fmt(b1)}, and again from ${fmt(a2)} to ${fmt(b2)}. How long did ${name} spend in all? Give hours and minutes.`,
    hint: "Find each time separately, then add them. Don't count the break in between!",
    solution: `First time:\n${countOn(a1, b1)}\nSecond time:\n${countOn(a2, b2)}\nIn all: $${d1} + ${d2} = ${t}$ min${t >= 60 ? ` = ${dur(t)}` : ""}.\n(From ${fmt(a1)} to ${fmt(b2)} is ${dur(b2 - a1)}, but that counts the break too.)`,
    ...durAns(r, mode, t, [b2 - a1, t + 60, t - 60, t - 10]),
  };
});

export const CH10: Chapter = {
  n: 10, title: "Time",
  question: "How do you use a timeline to represent the start time, end time, and elapsed time of an activity?",
  lessons: [
    { id: "10.1", title: "Telling Time", objective: "Tell time to the nearest minute using past and to, write it as h:mm, and use a.m. and p.m.", sources: [pastTo, readDigital, sayToDigital, whichClock, amPm] },
    { id: "10.2", title: "Converting Hours and Minutes", objective: "Convert between hours and minutes and compare lengths of time.", sources: [toMinutes, toHoursMinutes, compareDur, durationWords] },
    { id: "10.3", title: "Elapsed Time", objective: "Find elapsed time, end time and start time with a timeline, across the hour and across noon or midnight.", sources: [elapsed, endTime, startTime, twoStep] },
  ],
};
