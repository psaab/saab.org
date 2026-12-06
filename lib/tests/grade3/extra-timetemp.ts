// Grade 3 supplementary topic — Time and Temperature (cf. Workbook 3B, 2018,
// Chapter 16 lessons 3, 4, 6 and 7): adding and subtracting hours and
// minutes (regrouping 60 minutes), reading thermometers in °F and °C,
// temperature changes, and real-world time and temperature problems.
// Original problems: numbers, names, contexts and pictures are generated.
import { pick, ri, shuffle, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import { generator, type AnswerMode } from "../../suite";
import { mc } from "../elementary/common";
import type { Chapter } from "./types";
import { ask, choose, name, names2, thermoPicture, type Thermo } from "./pictures-extra";

/** "2 h 45 min" (LaTeX body) from minutes. */
const hmB = (t: number) => {
  const h = Math.floor(t / 60), m = t % 60, out: string[] = [];
  if (h) out.push(`${h}\\ \\text{h}`);
  if (m || !h) out.push(`${m}\\ \\text{min}`);
  return out.join("\\ ");
};
const hm = (t: number) => `$${hmB(t)}$`;
/** A wrong "h, min" pair shown as is (e.g. 3 h 75 min — not regrouped). */
const hmRaw = (h: number, m: number) => `$${h}\\ \\text{h}\\ ${m}\\ \\text{min}$`;
const F_HM = ["h", "min", 60] as [string, string, number];
const deg = (u: "F" | "C") => (v: number) => `$${v}^\\circ\\text{${u}}$`;
const dF = deg("F"), dC = deg("C");

// ================================================================ T.1 Adding hours and minutes
const ACTS = ["reading", "soccer practice", "a piano lesson", "a bike ride", "baking cookies", "a movie", "homework", "a visit to the zoo", "swimming", "building a model", "a car trip", "painting"];

const addNo = generator(2, (r, k, mode) => {
  const h1 = ri(r, 1, 6), m1 = ri(r, 1, 10) * 5 - ri(r, 0, 1) * 2, h2 = k === 0 ? ri(r, 1, 4) : 0, m2 = ri(r, 1, Math.floor((59 - m1) / 5)) * 5;
  const a = h1 * 60 + m1, b = h2 * 60 + m2, s = a + b;
  return ask(r, mode, {
    prompt: `Add: ${hm(a)} $+$ ${hm(b)}`, hint: "Add the hours, then add the minutes.",
    solution: `Hours: $${h1} + ${h2} = ${h1 + h2}$. Minutes: $${m1} + ${m2} = ${m1 + m2}$. So ${hm(a)} $+$ ${hm(b)} $=$ ${hm(s)}.`,
  }, s, [s + 60, s - 10, s + 10, (h1 + h2) * 60 + Math.abs(m1 - m2)], hm, { fields: F_HM });
});

const addRegroup = generator(3, (r, k, mode) => {
  let a: number, b: number;
  if (k === 1) { a = ri(r, 7, 11) * 5; b = ri(r, Math.max(2, 13 - a / 5), 11) * 5; }
  else if (k === 2) { const m = ri(r, 1, 11) * 5; a = ri(r, 1, 5) * 60 + m; b = ri(r, 1, 4) * 60 + 60 - m; }
  else { do { a = ri(r, 1, 5) * 60 + ri(r, 25, 55); b = ri(r, 1, 4) * 60 + ri(r, 15, 55); } while ((a % 60) + (b % 60) <= 60); }
  const s = a + b, H = Math.floor(a / 60) + Math.floor(b / 60), M = (a % 60) + (b % 60);
  const wrong: (number | string)[] = [hmRaw(H, M), s + 60];
  if (M >= 100) wrong.push(hmRaw(H + 1, M - 100)); else wrong.push(s - 60 + (M >= 60 ? 40 : 0));
  wrong.push(s + 10);
  return ask(r, mode, {
    prompt: `Add: ${hm(a)} $+$ ${hm(b)}`, hint: "Add the minutes. $60$ minutes make $1$ hour — regroup them.",
    solution: `Hours: $${Math.floor(a / 60)} + ${Math.floor(b / 60)} = ${H}$. Minutes: $${a % 60} + ${b % 60} = ${M}$. Since $60\\ \\text{min} = 1\\ \\text{h}$, $${M}\\ \\text{min} = ${hmB(M)}$. So the total is ${hm(s)}. (Not ${hmRaw(H, M)} — the minutes must be regrouped, and an hour has $60$ minutes, not $100$.)`,
  }, s, wrong, hm, { fields: F_HM, step: 5 });
});

const addWord = generator(3, (r, k, mode) => {
  const who = name(r), [x, y] = shuffle(r, ACTS);
  const a = ri(r, 0, 2) * 60 + ri(r, 4, 11) * 5, b = ri(r, 0, 2) * 60 + ri(r, 3, 11) * 5;
  if (k === 1) {
    const d = ri(r, 2, 9) * 5, c = a + d, s = a + c;
    return ask(r, mode, {
      prompt: `${who} spends ${hm(a)} on ${x}. ${who} spends ${hm(d)} longer on ${y}. How long does ${who} spend on both?`,
      hint: "Step 1: how long is the second activity? Step 2: add both.",
      solution: `Step 1: ${hm(a)} $+$ ${hm(d)} $=$ ${hm(c)} on ${y}. Step 2: ${hm(a)} $+$ ${hm(c)} $=$ ${hm(s)}.`,
    }, s, [c, a + d, s + 60, s - 10], hm, { fields: F_HM, step: 5 });
  }
  const s = a + b;
  return ask(r, mode, {
    prompt: k === 0 ? `${who} spends ${hm(a)} on ${x} and ${hm(b)} on ${y}. How much time is that altogether?`
      : `A train ride takes ${hm(a)}. Then a bus ride takes ${hm(b)}. How long is the whole trip?`,
    hint: "Add the hours and the minutes; regroup $60$ minutes as $1$ hour.",
    solution: `${hm(a)} $+$ ${hm(b)}: minutes $${a % 60} + ${b % 60} = ${(a % 60) + (b % 60)}$${(a % 60) + (b % 60) >= 60 ? ` $= ${hmB((a % 60) + (b % 60))}$` : ""}. The total is ${hm(s)}.`,
  }, s, [Math.floor(a / 60) * 60 + Math.floor(b / 60) * 60 + ((a % 60) + (b % 60)) % 60, s + 60, s - 5], hm, { fields: F_HM, step: 5 });
});

// ================================================================ T.2 Subtracting hours and minutes
const subNo = generator(2, (r, k, mode) => {
  const h1 = ri(r, 3, 9), m1 = ri(r, 4, 11) * 5 + ri(r, 0, 4), h2 = k === 0 ? ri(r, 1, h1 - 1) : 0, m2 = ri(r, 1, Math.floor(m1 / 5) - 1) * 5;
  const a = h1 * 60 + m1, b = h2 * 60 + m2, d = a - b;
  return ask(r, mode, {
    prompt: `Subtract: ${hm(a)} $-$ ${hm(b)}`, hint: "Subtract the hours, then subtract the minutes.",
    solution: `Hours: $${h1} - ${h2} = ${h1 - h2}$. Minutes: $${m1} - ${m2} = ${m1 - m2}$. The answer is ${hm(d)}.`,
  }, d, [a + b, d + 60, d - 60, d + 10], hm, { fields: F_HM, step: 5 });
});

const subBorrow = generator(3, (r, k, mode) => {
  let a: number, b: number;
  if (k === 2) { a = ri(r, 2, 8) * 60; b = ri(r, 0, Math.floor(a / 60) - 1) * 60 + ri(r, 1, 11) * 5; }
  else do { a = ri(r, 3, 9) * 60 + ri(r, 0, 6) * 5; b = (k === 1 ? 0 : ri(r, 1, Math.floor(a / 60) - 2) * 60) + ri(r, 5, 11) * 5; } while (b % 60 <= a % 60);
  const d = a - b, ma = a % 60, mb = b % 60, ha = Math.floor(a / 60), hb = Math.floor(b / 60);
  const wrong: (number | string)[] = [hmRaw(ha - 1 - hb, ma + 100 - mb), (ha - hb) * 60 + (mb - ma) < 0 ? d + 60 : (ha - hb) * 60 + (mb - ma), d + 60, d - 5];
  return ask(r, mode, {
    prompt: `Subtract: ${hm(a)} $-$ ${hm(b)}`, hint: "Not enough minutes? Regroup $1$ hour as $60$ minutes.",
    solution: `You cannot take $${mb}$ min from $${ma}$ min, so regroup $1$ h as $60$ min: ${hm(a)} $=$ ${hmRaw(ha - 1, ma + 60)}. Minutes: $${ma + 60} - ${mb} = ${ma + 60 - mb}$. Hours: $${ha - 1} - ${hb} = ${ha - 1 - hb}$. The answer is ${hm(d)}. (Regrouping $100$ minutes instead of $60$ gives ${hmRaw(ha - 1 - hb, ma + 100 - mb)}, which is wrong.)`,
  }, d, wrong, hm, { fields: F_HM, step: 5 });
});

const subWord = generator(3, (r, k, mode) => {
  const [p, q] = names2(r), x = pick(r, ACTS);
  if (k === 0) {
    const a = ri(r, 1, 3) * 60 + ri(r, 0, 11) * 5, d = ri(r, 3, 11) * 5 + ri(r, 0, 1) * 60, b = a + d;
    return ask(r, mode, {
      prompt: `${p} spends ${hm(b)} on ${x}. ${q} spends ${hm(a)} on ${x}. How much longer does ${p} spend than ${q}?`,
      hint: "\"How much longer\" means find the difference: subtract.",
      solution: `${hm(b)} $-$ ${hm(a)} $=$ ${hm(d)}.`,
    }, d, [a + b, d + 60, d + 10], hm, { fields: F_HM, step: 5 });
  }
  if (k === 1) {
    const T = ri(r, 2, 4) * 60, u = ri(r, 1, Math.floor(T / 60) - 1) * 60 + ri(r, 1, 11) * 5, left = T - u;
    return ask(r, mode, {
      prompt: `A movie is ${hm(T)} long. ${p} has watched ${hm(u)} of it. How much of the movie is left?`,
      hint: `Write ${hm(T)} as hours and $60$ minutes, then subtract.`,
      solution: `${hm(T)} $=$ ${hmRaw(T / 60 - 1, 60)}. Subtract: ${hmRaw(T / 60 - 1, 60)} $-$ ${hm(u)} $=$ ${hm(left)}.`,
    }, left, [hmRaw(Math.floor(left / 60), 100 - (u % 60)), left + 60, T + u], hm, { fields: F_HM, step: 5 });
  }
  const a = ri(r, 2, 5) * 60 + ri(r, 0, 5) * 5, d = ri(r, 0, 1) * 60 + ri(r, 7, 11) * 5, b = a - d;
  return ask(r, mode, {
    prompt: `The drive to the lake takes ${hm(a)}. The drive home takes ${hm(d)} less because there is no traffic. How long does the drive home take?`,
    hint: "\"Less\" means the drive home is shorter: subtract.",
    solution: (a % 60 < d % 60 ? `There are not enough minutes, so regroup $1$ h as $60$ min: ${hm(a)} $=$ ${hmRaw(Math.floor(a / 60) - 1, (a % 60) + 60)}. ` : "") + `${hm(a)} $-$ ${hm(d)} $=$ ${hm(b)}. The drive home takes ${hm(b)}.`,
  }, b, [a + d, b + 60, b - 60 > 0 ? b - 60 : b + 10], hm, { fields: F_HM, step: 5 });
});

// ================================================================ T.3 Measuring temperature
const SCALES_F: Omit<Thermo, "value">[] = [
  { unit: "F", min: 40, max: 90, major: 10, minor: 2 }, { unit: "F", min: 10, max: 60, major: 10, minor: 2 }, { unit: "F", min: 30, max: 100, major: 10, minor: 5 }, { unit: "F", min: 60, max: 110, major: 10, minor: 2 },
];
const SCALES_C: Omit<Thermo, "value">[] = [{ unit: "C", min: 0, max: 30, major: 10, minor: 1 }, { unit: "C", min: 0, max: 50, major: 10, minor: 2 }, { unit: "C", min: 10, max: 40, major: 10, minor: 1 }];
const readThermo = (r: Rng, mode: AnswerMode, sc: Omit<Thermo, "value">, place: string) => {
  let v: number;
  do v = sc.min + sc.minor * ri(r, 1, (sc.max - sc.min) / sc.minor - 1); while (v % sc.major === 0);
  const f = deg(sc.unit), last = v - (v % sc.major), c = (v - last) / sc.minor;
  const by1 = sc.minor === 1 ? last + c * 2 : last + c; // reading every mark as 1 (or 2) degrees
  return ask(r, mode, {
    prompt: `What temperature does the thermometer ${place} show?`, image: thermoPicture([{ ...sc, value: v }]),
    hint: "First find how many degrees one small mark stands for: count the spaces between two numbers.",
    solution: `From $${last}$ to $${last + sc.major}$ there are $${sc.major / sc.minor}$ spaces, so each mark is $${sc.minor}$ degree${sc.minor > 1 ? "s" : ""}. The top of the red line is $${c}$ mark${c > 1 ? "s" : ""} above $${last}$: $${last} + ${c} \\times ${sc.minor} = ${v}$. The temperature is ${f(v)}.${sc.minor !== 1 ? ` (Counting each mark as $1$ degree gives ${f(by1)}.)` : ""}`,
  }, v, [by1, v + sc.minor, v - sc.minor, last + sc.major - c * sc.minor], f, { unit: `°${sc.unit}`, step: sc.minor });
};
const PLACES = ["outside the classroom", "in the garden", "on the porch", "at the bus stop", "in the greenhouse", "at the park", "by the window", "at the beach"];
const readF = generator(SCALES_F.length, (r, k, mode) => readThermo(r, mode, SCALES_F[k], pick(r, PLACES)));
const readC = generator(SCALES_C.length, (r, k, mode) => readThermo(r, mode, SCALES_C[k], pick(r, PLACES)));

const WORDS = ["hot", "warm", "cool", "cold"] as const;
const RANGE_F: Record<(typeof WORDS)[number], [number, number]> = { hot: [90, 104], warm: [70, 82], cool: [50, 60], cold: [10, 36] };
const RANGE_C: Record<(typeof WORDS)[number], [number, number]> = { hot: [32, 40], warm: [21, 27], cool: [10, 15], cold: [-5, 3] };
const describe = generator(4, (r, k) => {
  if (k <= 1) {
    const w = pick(r, WORDS), [lo, hi] = (k === 0 ? RANGE_F : RANGE_C)[w], v = ri(r, lo, hi), f = k === 0 ? dF : dC;
    const thing = { hot: "a day for the swimming pool", warm: "a nice day for a T-shirt", cool: "a day for a light jacket", cold: "a day for a coat, hat and gloves" }[w];
    return choose(r, {
      prompt: `The temperature is ${f(v)}. Which word describes it best?`,
      hint: k === 0 ? "Water freezes at $32^\\circ\\text{F}$ and room temperature is about $70^\\circ\\text{F}$." : "Water freezes at $0^\\circ\\text{C}$ and room temperature is about $21^\\circ\\text{C}$.",
      solution: `${f(v)} is ${w}: ${thing}. (${k === 0 ? "In °F: cold is below about $40^\\circ$, cool about $50^\\circ$–$60^\\circ$, warm about $70^\\circ$–$80^\\circ$, hot about $90^\\circ$ and up." : "In °C: cold is near $0^\\circ$, cool about $10^\\circ$–$15^\\circ$, warm about $20^\\circ$–$27^\\circ$, hot above $30^\\circ$."})`,
    }, w, WORDS.filter((x) => x !== w));
  }
  const F = k === 2, f = F ? dF : dC;
  const facts: [string, number, number[]][] = F
    ? [["Water freezes at", 32, [0, 12, 100]], ["Water boils at", 212, [100, 98, 320]], ["A comfortable room is about", 70, [32, 100, 20]], ["Your body temperature is about", 98, [70, 212, 37]]]
    : [["Water freezes at", 0, [32, 10, 100]], ["Water boils at", 100, [212, 50, 1000]], ["A comfortable room is about", 21, [70, 0, 40]], ["Your body temperature is about", 37, [98, 21, 100]]];
  const [stem, v, wr] = pick(r, facts);
  return choose(r, {
    prompt: `On the ${F ? "Fahrenheit (°F)" : "Celsius (°C)"} scale: ${stem.toLowerCase()} ___ .`,
    hint: F ? "On the Fahrenheit scale water freezes at $32^\\circ$ and boils at $212^\\circ$." : "On the Celsius scale water freezes at $0^\\circ$ and boils at $100^\\circ$.",
    solution: `${stem.replace("Your", "Our")} ${f(v)}. ${F ? "($0^\\circ\\text{F}$ is much colder than freezing — water freezes at $32^\\circ\\text{F}$.)" : "($0^\\circ\\text{C}$ is the freezing point of water; $32$ is the Fahrenheit number.)"}`,
  }, f(v), wr.map(f));
});

const change = generator(3, (r, k, mode) => {
  const F = r() < 0.6, f = F ? dF : dC, U = F ? "F" : "C";
  if (k === 0) {
    const sc: Omit<Thermo, "value"> = F ? { unit: "F", min: 30, max: 80, major: 10, minor: 2 } : { unit: "C", min: 0, max: 30, major: 10, minor: 1 };
    const a = sc.min + sc.minor * ri(r, 3, 12), d = sc.minor * ri(r, 3, 12), b = Math.min(a + d, sc.max - sc.minor), rise = b - a;
    return ask(r, mode, {
      prompt: `The thermometers show the temperature in the morning and in the afternoon. By how many degrees did the temperature rise?`,
      image: thermoPicture([{ ...sc, value: a, caption: "Morning" }, { ...sc, value: b, caption: "Afternoon" }]),
      hint: "Read both thermometers, then subtract.",
      solution: `Morning: ${f(a)}. Afternoon: ${f(b)}. Rise: $${b} - ${a} = ${rise}$ degrees.`,
    }, rise, [a + b, b, rise + sc.minor, rise - sc.minor], (v) => `$${v}^\\circ$`, { unit: "degrees", step: sc.minor });
  }
  const a = F ? ri(r, 35, 80) : ri(r, 5, 25), d = ri(r, 4, F ? 18 : 9), who = name(r);
  if (k === 1) return ask(r, mode, {
    prompt: `At 8 A.M. the temperature was ${f(a)}. By noon it had risen ${d} degrees. What was the temperature at noon?`,
    hint: "Risen means it went up: add.", solution: `$${a} + ${d} = ${a + d}$, so it was ${f(a + d)} at noon.`,
  }, a + d, [a - d, d, a + d + 10], f, { unit: `°${U}` });
  return ask(r, mode, {
    prompt: `The temperature was ${f(a + d)} when ${who} came home from school. After dark it had dropped ${d} degrees. What was the temperature after dark?`,
    hint: "Dropped means it went down: subtract.", solution: `$${a + d} - ${d} = ${a}$, so it was ${f(a)} after dark.`,
  }, a, [a + 2 * d, d, a - 10], f, { unit: `°${U}` });
});

// ================================================================ T.4 Real-world problems: time and temperature
/** Minutes after midnight -> "9:05 A.M." */
const clock = (t: number) => {
  const h24 = Math.floor(t / 60) % 24, m = t % 60, h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${String(m).padStart(2, "0")} ${h24 < 12 ? "A.M." : "P.M."}`;
};
/** Grade a typed time: "9:05", "9:05 pm", "9.05 P.M." … (A.M./P.M. optional but must match if given). */
const timeCheck = (t: number) => (input: string) => {
  const m = input.trim().toLowerCase().replace(/\s+/g, "").match(/^(\d{1,2})[:.](\d{2})(a\.?m\.?|p\.?m\.?)?$/);
  if (!m) return false;
  const h24 = Math.floor(t / 60) % 24, h = h24 % 12 === 0 ? 12 : h24 % 12;
  if (+m[1] !== h || +m[2] !== t % 60) return false;
  return !m[3] || (m[3][0] === "p") === h24 >= 12;
};
function askTime(r: Rng, mode: AnswerMode, base: { prompt: string; solution: string; hint?: string }, t: number, wrong: number[]): Problem {
  const dot = (x: string) => x.replace(/M\.\./g, "M.");
  base = { ...base, prompt: dot(base.prompt), solution: dot(base.solution) };
  if (mode === "typed" || mode === "original") return { ...base, check: timeCheck(t), answerLabel: clock(t), placeholder: "h:mm" };
  const seen = new Set<string>([clock(t)]), ds: string[] = [];
  for (const w of [...wrong, t + 10, t - 10, t + 60]) { const s = clock(w); if (!seen.has(s) && ds.length < 3) { seen.add(s); ds.push(s); } }
  return { ...base, ...mc(r, clock(t), ds) };
}

const fastSlow = generator(2, (r, k, mode) => {
  const pm = r() < 0.5, d = ri(r, 2, 6) * 5, shown = (pm ? 13 : 1) * 60 + ri(r, 0, 9) * 60 + ri(r, 0, 11) * 5 + d, fast = k === 0;
  const actual = fast ? shown - d : shown + d, what = pick(r, ["watch", "kitchen clock", "classroom clock", "alarm clock", "car clock"]), who = name(r);
  return askTime(r, mode, {
    prompt: `${who}'s ${what} is ${d} minutes ${fast ? "fast" : "slow"}. It shows ${clock(shown)}. What is the actual time?`,
    hint: fast ? "A fast clock is ahead of the real time: count back." : "A slow clock is behind the real time: count on.",
    solution: `The clock is ${d} minutes ${fast ? "ahead, so the real time is earlier" : "behind, so the real time is later"}. ${fast ? "Count back" : "Count on"} ${d} minutes from ${clock(shown)}: the actual time is ${clock(actual)}.`,
  }, actual, [fast ? shown + d : shown - d, shown]);
});

const timeTwo = generator(3, (r, k, mode) => {
  const who = name(r), [x, y] = shuffle(r, ACTS);
  if (k === 0) {
    const start = (r() < 0.5 ? 8 : 13) * 60 + ri(r, 0, 3) * 60 + ri(r, 0, 11) * 5, a = ri(r, 0, 1) * 60 + ri(r, 3, 11) * 5, b = ri(r, 2, 9) * 5, end = start + a + b;
    return askTime(r, mode, {
      prompt: `${who} starts ${x} at ${clock(start)}. It takes ${hm(a)}. Then ${who} takes a ${b}-minute break. At what time does the break end?`,
      hint: "Add the time for the activity, then the break.",
      solution: `${clock(start)} + ${hm(a)} → ${clock(start + a)}. Then + ${hm(b)} → ${clock(end)}.`,
    }, end, [start + a, end + 60, end - 10]);
  }
  if (k === 1) {
    const T = ri(r, 3, 4) * 60, a = ri(r, 0, 1) * 60 + ri(r, 4, 11) * 5, b = ri(r, 3, 9) * 5 + (T === 240 ? 60 : 0), left = T - a - b;
    return ask(r, mode, {
      prompt: `${who} has ${hm(T)} of free time on Saturday afternoon. ${who} spends ${hm(a)} on ${x} and ${hm(b)} on ${y}. How much free time is left?`,
      hint: "Find the time used first, then subtract it from the free time.",
      solution: `Used: ${hm(a)} $+$ ${hm(b)} $=$ ${hm(a + b)}. Left: ${hm(T)} $-$ ${hm(a + b)} $=$ ${hm(left)}.`,
    }, left, [a + b, left + 60, left + 40], hm, { fields: F_HM, step: 5 });
  }
  const run = ri(r, 3, 9) * 5, n = ri(r, 3, 5), rest = ri(r, 1, 3) * 5, t = n * run + (n - 1) * rest;
  return ask(r, mode, {
    prompt: `A coach plans ${n} practice games of ${run} minutes each, with a ${rest}-minute rest between games. How long does practice last from the start of the first game to the end of the last one?`,
    hint: `Count the rests carefully: ${n} games have only ${n - 1} rests between them.`,
    solution: `Games: $${n} \\times ${run} = ${n * run}$ min. Rests: $${n - 1} \\times ${rest} = ${(n - 1) * rest}$ min. Total: $${n * run} + ${(n - 1) * rest} = ${t}$ min $=$ ${hm(t)}.`,
  }, t, [n * run + n * rest, n * run, t + 60], hm, { fields: F_HM, step: 5 });
});

const tempTwo = generator(2, (r, k, mode) => {
  const F = r() < 0.6, f = F ? dF : dC, U = F ? "F" : "C", city = pick(r, ["Denver", "Chicago", "Boston", "a mountain town", "a desert town", "Seattle", "a farm", "the campsite"]);
  if (k === 0) {
    const a = F ? ri(r, 40, 70) : ri(r, 5, 20), up = ri(r, 5, F ? 20 : 10), down = ri(r, 3, up + 6), end = a + up - down;
    return ask(r, mode, {
      prompt: `In ${city} the temperature at 7 A.M. was ${f(a)}. It rose ${up} degrees by 2 P.M. Then it fell ${down} degrees by 9 P.M. What was the temperature at 9 P.M.?`,
      hint: "Step 1: add the rise. Step 2: subtract the fall.",
      solution: `Step 1: $${a} + ${up} = ${a + up}$, so ${f(a + up)} at 2 P.M. Step 2: $${a + up} - ${down} = ${end}$, so ${f(end)} at 9 P.M.`,
    }, end, [a + up + down, a + up, a - up + down], f, { unit: `°${U}`, allowNonPositive: true });
  }
  const a = F ? ri(r, 40, 60) : ri(r, 4, 14), step = ri(r, 2, F ? 4 : 2), startH = ri(r, 7, 9), n = ri(r, 3, 5), end = a + n * step;
  return ask(r, mode, {
    prompt: `At ${startH}:00 A.M. the temperature in ${city} was ${f(a)}. It went up ${step} degrees every hour. What was the temperature at ${startH + n > 12 ? startH + n - 12 : startH + n}:00 ${startH + n >= 12 ? "P.M." : "A.M."}?`,
    hint: "How many hours passed? Add the rise for each hour.",
    solution: `From ${startH}:00 to ${startH + n > 12 ? startH + n - 12 : startH + n}:00 is $${n}$ hours. The temperature rose $${n} \\times ${step} = ${n * step}$ degrees: $${a} + ${n * step} = ${end}$. It was ${f(end)}.`,
  }, end, [a + step, a + (n + 1) * step, a + (n - 1) * step], f, { unit: `°${U}` });
});

export const EX_TIMETEMP: Chapter = {
  n: 0, key: "time-temp", title: "Adding and Subtracting Time; Temperature",
  question: "How do you add and subtract hours and minutes, read a thermometer, and solve time and temperature problems?",
  lessons: [
    { id: "T.1", title: "Adding Hours and Minutes", objective: "Add hours and minutes, regrouping 60 minutes as 1 hour.", sources: [addNo, addRegroup, addWord] },
    { id: "T.2", title: "Subtracting Hours and Minutes", objective: "Subtract hours and minutes, regrouping 1 hour as 60 minutes.", sources: [subNo, subBorrow, subWord] },
    { id: "T.3", title: "Measuring Temperature", objective: "Read thermometers in °F and °C, describe temperatures, and find temperature changes.", sources: [readF, readC, describe, change] },
    { id: "T.4", title: "Real-World Problems: Time and Temperature", objective: "Solve problems with fast and slow clocks, elapsed time and temperature changes.", sources: [fastSlow, timeTwo, tempTwo] },
  ],
};
