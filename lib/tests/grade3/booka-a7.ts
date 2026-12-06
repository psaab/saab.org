// Grade 3, Book A Chapter 7 — Multiplication: 2- and 3-digit numbers times a
// 1-digit number, without and with regrouping (column working in LaTeX),
// place value, mistakes to spot, estimating products and word problems; then
// a Challenge lesson (missing-digit multiplications checked by brute force,
// pairing to add many numbers, heads-and-legs problems, choosing factors).
// Original problems; numbers and contexts are generated.
import { pick, ri, shuffle, type Rng } from "../../rng";
import { generator } from "../../suite";
import type { Chapter } from "./types";
import { N, Nt, D, ask, choose, askFields, name, place, colMul, carries, mulSteps, noCarry, glued } from "./pictures-booka2";

const digits = (n: number) => String(n).split("").map(Number);
/** A number with `len` digits each satisfying ok(digit, place from the left). */
function num(r: Rng, len: number, ok: (d: number, i: number) => boolean): number {
  for (;;) {
    const ds = Array.from({ length: len }, (_, i) => ri(r, i ? 0 : 1, 9));
    if (ds.every((d, i) => ok(d, i))) return Number(ds.join(""));
  }
}
const regroups = (m: number, d: number) => { // does any place (before the last) regroup?
  let c = 0, any = false;
  for (const x of digits(m).reverse().slice(0, -1)) { const v = x * d + c; c = Math.floor(v / 10); if (c) any = true; }
  return any;
};
const work = (m: number, d: number) => `$$${colMul(String(m), String(d), String(m * d), carries(m, d))}$$`;
const colQ = (m: number, d: number) => `Multiply.$$${colMul(String(m), String(d))}$$`;

// ================================================================ A7.1 without regrouping
const colNoRegroup = generator(2, (r, k, mode) => {
  const d = ri(r, 2, 4), m = num(r, k ? 3 : 2, (x) => x * d < 10 && (x > 0 || r() < 0.3));
  return ask(r, mode, {
    prompt: colQ(m, d), hint: "Multiply the ones first, then the tens, then the hundreds.",
    solution: `${mulSteps(m, d).join(" ")}${work(m, d)}$${N(m)} \\times ${d} = ${N(m * d)}$. (Adding gives $${m} + ${d} = ${m + d}$.)`,
  }, m * d, [m + d, (m - (m % 10)) + (m % 10) * d, m * d + 10]);
});
const placeValue = generator(3, (r, k, mode) => {
  const d = ri(r, 2, 4);
  if (k === 0) {
    const m = num(r, 2, (x) => x * d < 10 && x > 0), t = m - (m % 10), o = m % 10;
    return ask(r, mode, {
      prompt: `Fill in the box.$$${d} \\times ${m} = ${d} \\times ${t} + ${d} \\times ${o} = \\square + ${d * o}$$`, hint: `${t} is ${t / 10} tens.`,
      solution: `$${d} \\times ${t}$ is $${d} \\times ${t / 10}$ tens $= ${d * t / 10}$ tens $= ${d * t}$. So $${d} \\times ${m} = ${d * t} + ${d * o} = ${d * m}$, and the box is $${d * t}$.`,
    }, d * t, [d * t / 10, d * m, t + d]);
  }
  if (k === 1) {
    const m = num(r, 3, (x) => x * d < 10 && x > 0), [h, t, o] = digits(m);
    return ask(r, mode, {
      prompt: `$${d} \\times ${m} = ${d} \\times ${h * 100} + ${d} \\times ${t * 10} + ${d} \\times ${o}$. What is $${d} \\times ${m}$?`, hint: "Multiply each part, then add.",
      solution: `$${d} \\times ${h * 100} = ${d * h * 100}$, $${d} \\times ${t * 10} = ${d * t * 10}$ and $${d} \\times ${o} = ${d * o}$. Add: $${d * h * 100} + ${d * t * 10} + ${d * o} = ${N(d * m)}$.`,
    }, d * m, [d * h + d * t + d * o, m + d, d * m + 100]);
  }
  const big = pick(r, [100, 200, 300, 110, 120, 210, 230, 310, 320, 400, 140, 240, 130, 220]), dd = big >= 300 ? 2 : big >= 200 ? pick(r, [2, 3, 4]) : ri(r, 2, 6);
  if (dd * big >= 1000) return ask(r, mode, { prompt: `$${dd} \\times ${big} = ?$`, solution: `$${big}$ is ${big / 10} tens. $${dd} \\times ${big / 10}$ tens $= ${dd * big / 10}$ tens $= ${N(dd * big)}$.` }, dd * big, [dd * big / 10, dd + big]);
  return ask(r, mode, {
    prompt: `$${dd} \\times ${big} = ?$`, hint: `Think of ${big} as ${big / 10} tens.`,
    solution: `$${big}$ is ${big / 10} tens. $${dd} \\times ${big / 10}$ tens $= ${dd * big / 10}$ tens $= ${N(dd * big)}$. (Forgetting the zero gives $${dd * big / 10}$.)`,
  }, dd * big, [dd * big / 10, dd + big, dd * big * 10]);
});
const W1: ((m: number, d: number, n: string) => [string, string])[] = [
  (m, d, n) => [`${n} buys ${d} boxes of crayons. Each box has ${m} crayons. How many crayons does ${n} buy?`, "crayons"],
  (m, d) => [`A library has ${d} shelves with ${m} books on each shelf. How many books are on the shelves?`, "books"],
  (m, d) => [`A bus carries ${m} people on each trip. It makes ${d} trips. How many people does it carry in all?`, "people"],
  (m, d, n) => [`${n} reads ${m} pages every week. How many pages does ${n} read in ${d} weeks?`, "pages"],
  (m, d) => [`A farm packs ${m} apples into each crate. How many apples are in ${d} crates?`, "apples"],
];
const word1 = generator(W1.length, (r, k, mode) => {
  const d = ri(r, 2, 4), m = num(r, ri(r, 2, 3), (x) => x * d < 10), [prompt, unit] = W1[k](m, d, name(r));
  return ask(r, mode, { prompt, hint: `${d} equal groups of ${m}.`, solution: `${d} groups of ${m}: $${d} \\times ${m} = ${N(m * d)}$ ${unit}. (Adding gives only $${m} + ${d} = ${m + d}$.)` }, m * d, [m + d, m * (d - 1), m * d + m]);
});

/** One missing digit (a box) in the number or the product; the generator checks the answer is the only digit that works. */
function oneBox(r: Rng, mode: import("../../suite").AnswerMode, m: number, d: number, inTop: boolean) {
  const p = m * d, ms = String(m), ps = String(p);
  const s = inTop ? ms : ps, i = ri(r, 0, s.length - 1), ans = +s[i];
  const masked = s.slice(0, i) + "?" + s.slice(i + 1);
  const works = (x: number) => {
    const t = Number(masked.replace("?", String(x)));
    if (i === 0 && x === 0) return false;
    return inTop ? t * d === p : m * d === t;
  };
  const sols = Array.from({ length: 10 }, (_, x) => x).filter(works);
  if (sols.length !== 1) return null;
  return ask(r, mode, {
    prompt: `What digit goes in the box?$$${colMul(inTop ? masked : ms, String(d), inTop ? ps : masked)}$$`,
    hint: inTop ? "Try digits in the box and multiply, or divide the product." : "Work out the multiplication.",
    solution: inTop ? `Try the digit: $${N(m)} \\times ${d} = ${N(p)}$ ✓. No other digit gives $${N(p)}$, so the box is $${ans}$.${work(m, d)}` : `${mulSteps(m, d).join(" ")}${work(m, d)}The box is $${ans}$.`,
  }, ans, [(ans + 1) % 10, (ans + 9) % 10, (ans + 2) % 10]);
}
const missing1 = generator(2, (r, k, mode) => {
  for (;;) {
    const d = ri(r, 2, 4), m = num(r, ri(r, 2, 3), (x) => x * d < 10);
    const p = oneBox(r, mode, m, d, k === 0);
    if (p) return p;
  }
});

// ================================================================ A7.2 with regrouping (2-digit)
const colRegroup2 = generator(3, (r, k, mode) => {
  let m: number, d: number;
  do {
    d = ri(r, 2, 9); m = ri(r, 12, 99);
    const [t, o] = digits(m), onesRe = o * d >= 10, c = Math.floor(o * d / 10), tensBig = t * d + c >= 10;
    if (k === 0 && onesRe && !tensBig) break;
    if (k === 1 && !onesRe && tensBig) break;
    if (k === 2 && onesRe && tensBig) break;
  } while (true);
  const wrong = [noCarry(m, d), m + d, glued(m, d), m * d + 10];
  return ask(r, mode, {
    prompt: colQ(m, d), hint: "Multiply the ones. If you get 10 or more, regroup the tens and add them after multiplying the tens.",
    solution: `${mulSteps(m, d).join(" ")}${work(m, d)}$${m} \\times ${d} = ${N(m * d)}$.${noCarry(m, d) !== m * d ? ` (Forgetting to add the regrouped tens gives $${N(noCarry(m, d))}$.)` : ""}`,
  }, m * d, wrong);
});
const regroupStep = generator(2, (r, k, mode) => {
  let a: number, b: number;
  do { a = ri(r, 3, 9); b = ri(r, 2, 9); } while (a * b < 10);
  const p = a * b;
  const [big, small] = k === 0 ? ["tens", "ones"] : ["hundreds", "tens"];
  return askFields(r, mode, {
    prompt: `$${a} \\times ${b}$ ${small} $= ${p}$ ${small}. Regroup: $${p}$ ${small} $= \\square$ ${big} $\\square$ ${small}.`, hint: `10 ${small} make 1 ${k ? "hundred" : "ten"}.`,
    solution: `$${p}$ ${small} is $${Math.floor(p / 10)}$ ${Math.floor(p / 10) === 1 ? "group" : "groups"} of ten ${small} and $${p % 10}$ more: $${Math.floor(p / 10)}$ ${place(Math.floor(p / 10), k + 1)} $${p % 10}$ ${place(p % 10, k)}. In column multiplication you write $${p % 10}$ and regroup $${Math.floor(p / 10)}$.`,
  }, [{ label: big, answer: Math.floor(p / 10) }, { label: small, answer: p % 10 }], ([x, y]) => `$${x}$ ${place(x, k + 1)} $${y}$ ${place(y, k)}`, [[p % 10, Math.floor(p / 10)], [p, 0], [Math.floor(p / 10) + 1, p % 10]]);
});
/** A worked multiplication with one classic mistake: find the right product, or name the mistake. */
const MISTAKES = [
  { key: "nocarry", say: "forgot to add the regrouped tens", f: (m: number, d: number) => noCarry(m, d) },
  { key: "before", say: "added the regrouped tens before multiplying the tens", f: (m: number, d: number) => { const [t, o] = digits(m); const c = Math.floor(o * d / 10); return (t + c) * d * 10 + (o * d) % 10; } },
  { key: "glued", say: "wrote both products without regrouping", f: (m: number, d: number) => glued(m, d) },
];
const spotError = generator(3, (r, k, mode) => {
  for (;;) {
    const d = ri(r, 3, 9), m = ri(r, 13, 98), [, o] = digits(m), mis = MISTAKES[k];
    if (o * d < 10) continue;
    const shown = mis.f(m, d), results = MISTAKES.map((x) => x.f(m, d));
    if (shown === m * d || new Set([...results, m * d]).size !== 4) continue;
    const who = name(r);
    const base = {
      prompt: `${who} worked out $${m} \\times ${d}$ like this. ${mode === "typed" ? "What is the correct product?" : "What mistake did " + who + " make?"}$$${colMul(String(m), String(d), String(shown))}$$`,
      hint: "Do the multiplication yourself, regrouping carefully, and compare.",
      solution: `${who} ${mis.say}. The right working: ${mulSteps(m, d).join(" ")}${work(m, d)}The correct product is $${N(m * d)}$, not $${N(shown)}$.`,
    };
    if (mode === "typed") return ask(r, mode, base, m * d, [shown]);
    return choose(r, base, `${who} ${mis.say}.`, [...MISTAKES.filter((x) => x !== mis).map((x) => `${who} ${x.say}.`), `${who} added instead of multiplying.`]);
  }
});
const W2: ((m: number, d: number, n: string) => [string, string])[] = [
  (m, d) => [`A box holds ${m} pencils. How many pencils are in ${d} boxes?`, "pencils"],
  (m, d, n) => [`${n} swims ${m} laps every week. How many laps does ${n} swim in ${d} weeks?`, "laps"],
  (m, d) => [`A theater has ${d} sections with ${m} seats in each. How many seats are there?`, "seats"],
  (m, d, n) => [`A comic book costs ${D(m)}. ${n} buys ${d} of them. How much does ${n} pay?`, "dollars"],
  (m, d) => [`Each bag holds ${m} oranges. How many oranges are in ${d} bags?`, "oranges"],
  (m, d) => [`A train has ${d} cars. Each car carries ${m} people. How many people can the train carry?`, "people"],
];
const word2 = generator(W2.length, (r, k, mode) => {
  const d = ri(r, 3, 9), m = ri(r, 14, 98), [prompt, unit] = W2[k](m, d, name(r));
  return ask(r, mode, {
    prompt, hint: `${d} equal groups of ${m}: multiply.`,
    solution: `$${m} \\times ${d}$:${work(m, d)}${unit === "dollars" ? `${D(m * d)}.` : `$${N(m * d)}$ ${unit}.`}${noCarry(m, d) !== m * d ? ` (Forgetting the regrouped tens gives $${N(noCarry(m, d))}$.)` : ""}`,
  }, m * d, [noCarry(m, d), m + d, m * (d - 1)], unit === "dollars" ? { fmt: D, label: D(m * d) } : {});
});

// ================================================================ A7.3 3-digit with regrouping
const colRegroup3 = generator(3, (r, k, mode) => {
  let m: number, d: number;
  for (;;) {
    d = ri(r, 2, 9);
    m = k === 2 ? ri(r, 1, 9) * 100 + ri(r, 1, 9) : ri(r, 102, 999); // k 2: a zero in the tens
    if (k === 0 && m * d >= 1000) continue;
    if (k === 1 && m * d < 1000) continue;
    if (regroups(m, d)) break;
  }
  return ask(r, mode, {
    prompt: colQ(m, d), hint: "Multiply ones, tens, then hundreds; add each regrouped number after multiplying the next place.",
    solution: `${mulSteps(m, d).join(" ")}${work(m, d)}$${N(m)} \\times ${d} = ${N(m * d)}$.${noCarry(m, d) !== m * d ? ` (Forgetting the regrouped digits gives $${N(noCarry(m, d))}$.)` : ""}`,
  }, m * d, [noCarry(m, d), m + d, m * d + 100, m * d - 10]);
});
const round = (x: number, to: number) => Math.round(x / to) * to;
const estimate = generator(2, (r, k, mode) => {
  const to = k === 0 ? 100 : 10, d = ri(r, 2, 9);
  let m: number;
  do m = k === 0 ? ri(r, 110, 990) : ri(r, 21, 98); while (m % to === 0 || m % to === to / 2);
  const rm = round(m, to), wrongDir = m % to < to / 2 ? rm + to : rm - to, est = rm * d;
  return ask(r, mode, {
    prompt: `Estimate $${m} \\times ${d}$ by rounding $${m}$ to the nearest ${to === 100 ? "hundred" : "ten"} first.`, hint: `Round ${m}, then multiply by ${d}.`,
    solution: `$${m}$ rounds to $${rm}$. $${rm} \\times ${d} = ${N(est)}$, so $${m} \\times ${d}$ is about $${N(est)}$. (The exact product is $${N(m * d)}$; an estimate uses the rounded number.)`,
  }, est, [m * d, wrongDir * d, rm + d]);
});
const reasonable = generator(3, (r, k) => {
  let d: number, m: number, claim: number;
  do {
    d = ri(r, 3, 9); m = ri(r, 120, 980);
    claim = k === 0 ? m * d : k === 1 ? noCarry(m, d) : m * d + pick(r, [1, -1]) * Math.max(1000, round(m * d, 1000));
  } while (claim <= 0 || (k > 0 && Math.abs(claim - m * d) < 300));
  const exact = m * d, rm = round(m, 100), est = rm * d, who = name(r);
  const yes = `Yes: it is close to the estimate $${N(est)}$.`;
  const small = `No: the estimate is $${N(est)}$, so $${N(claim)}$ is far too small.`, big = `No: the estimate is $${N(est)}$, so $${N(claim)}$ is far too big.`;
  const right = k === 0 ? yes : claim < exact ? small : big;
  return choose(r, {
    prompt: `${who} says $${m} \\times ${d} = ${N(claim)}$. Round $${m}$ to the nearest hundred to estimate. Is ${who}'s answer reasonable?`,
    hint: "Round, multiply, and compare with the answer.",
    solution: `$${m}$ rounds to $${rm}$, and $${rm} \\times ${d} = ${N(est)}$. ${k === 0 ? `$${N(claim)}$ is close to $${N(est)}$, so it is reasonable (it is in fact right).` : `$${N(claim)}$ is not close to $${N(est)}$, so it cannot be right. The exact product is $${N(exact)}$.`}`,
  }, right, [yes, small, big, `Yes: any answer with ${String(claim).length} digits is reasonable.`]);
});
const CH = [["skateboard", "helmets"], ["desk", "chairs"], ["bicycle", "tires"], ["tent", "sleeping bags"], ["guitar", "music books"], ["scooter", "lights"]];
const word3 = generator(3, (r, k, mode) => {
  const who = name(r);
  if (k === 0) {
    const m = ri(r, 105, 960), d = ri(r, 2, 9), thing = pick(r, [["sheets of paper", "packs"], ["beads", "jars"], ["stamps", "albums"], ["nails", "boxes"]]);
    return ask(r, mode, {
      prompt: `There are ${m} ${thing[0]} in each of ${d} ${thing[1]}. How many ${thing[0]} are there in all?`, hint: "Multiply.",
      solution: `$${m} \\times ${d}$:${work(m, d)}$${N(m * d)}$ ${thing[0]}.`,
    }, m * d, [noCarry(m, d), m + d, m * d + 100]);
  }
  if (k === 1) { // A costs e more than n of B (each b); cost of q of A
    const [a, bb] = pick(r, CH), b = ri(r, 12, 48), n = ri(r, 2, 4), e = ri(r, 15, 95), A = n * b + e, q = ri(r, 2, 6);
    return ask(r, mode, {
      prompt: `A ${a} costs ${D(e)} more than ${n} ${bb} together. Each of the ${bb} costs ${D(b)}. How much do ${q} ${a}s cost?`,
      hint: `First find the cost of one ${a}.`,
      solution: `${n} ${bb}: $${n} \\times ${b} = ${n * b}$. One ${a}: $${n * b} + ${e} = ${A}$ dollars. ${q} ${a}s: $${A} \\times ${q} = ${N(A * q)}$:${work(A, q)}They cost ${D(A * q)}. (${D(A)} is just one ${a}.)`,
    }, A * q, [A, (b + e) * q, n * b * q, A * q + e], { fmt: D, label: D(A * q) });
  }
  const m = ri(r, 24, 96), d = ri(r, 4, 9), g = ri(r, 10, m * d - 10), thing = pick(r, ["cards", "stickers", "balloons", "cookies"]);
  return ask(r, mode, {
    prompt: `${who} buys ${d} packs of ${thing} with ${m} ${thing} in each pack, then gives away ${g} ${thing}. How many ${thing} does ${who} have left?`, hint: "Multiply first, then subtract.",
    solution: `In all: $${m} \\times ${d} = ${N(m * d)}$. Left: $${N(m * d)} - ${g} = ${N(m * d - g)}$ ${thing}. (Stopping after the first step gives $${N(m * d)}$.)`,
  }, m * d - g, [m * d, m * d + g, m + d - g > 0 ? m * d - g + 10 : m * d - g - 10]);
});

// ================================================================ A7.4 challenge
const LET = ["A", "B", "C"];
/** A multiplication with 2–3 lettered digits; every assignment of digits is tried and only puzzles with exactly one solution are kept. */
const letters = generator(3, (r, k, mode) => {
  for (;;) {
    const d = ri(r, 3, 9), m = k === 0 ? ri(r, 12, 99) : ri(r, 102, 999), p = m * d, ms = String(m), ps = String(p);
    // choose positions: one or two in m, one or two in p
    const nTop = k === 2 ? 2 : 1, nProd = k === 0 ? 1 : k === 1 ? 2 : 1;
    const ti = shuffle(r, ms.split("").map((_, i) => i)).slice(0, nTop).sort(), pi = shuffle(r, ps.split("").map((_, i) => i)).slice(0, nProd).sort();
    const top = ms.split(""), prod = ps.split("");
    const holes: { s: "t" | "p"; i: number }[] = [...ti.map((i) => ({ s: "t" as const, i })), ...pi.map((i) => ({ s: "p" as const, i }))];
    holes.forEach((h, j) => { (h.s === "t" ? top : prod)[h.i] = LET[j]; });
    const ans = holes.map((h) => +(h.s === "t" ? ms : ps)[h.i]);
    let count = 0;
    const tryAll = (j: number, vals: number[]) => {
      if (count > 1) return;
      if (j === holes.length) {
        const t = top.map((c) => (LET.includes(c) ? String(vals[LET.indexOf(c)]) : c)).join(""), q = prod.map((c) => (LET.includes(c) ? String(vals[LET.indexOf(c)]) : c)).join("");
        if (t[0] !== "0" && q[0] !== "0" && Number(t) * d === Number(q)) count++;
        return;
      }
      for (let x = 0; x <= 9; x++) tryAll(j + 1, [...vals, x]);
    };
    tryAll(0, []);
    if (count !== 1) continue;
    const L = LET.slice(0, holes.length);
    return askFields(r, mode, {
      prompt: `Each letter stands for one missing digit (two letters may stand for the same digit). Find the missing digits.$$${colMul(top.join(""), String(d), prod.join(""))}$$`,
      hint: "Start with the ones place: which digit times the multiplier ends in the right digit? Then work left, remembering what was regrouped.",
      solution: `Work from the ones place, keeping track of what is regrouped. The only digits that work are ${L.map((l, j) => `$\\text{${l}} = ${ans[j]}$`).join(", ")}:${work(m, d)}Check: $${N(m)} \\times ${d} = ${N(p)}$, and trying every other digit for the letters does not give a true multiplication.`,
    }, L.map((l, j) => ({ label: l, answer: ans[j] })), (v) => v.map((x, j) => `$\\text{${L[j]}} = ${x}$`).join(", "),
    [ans.map((x) => (x + 1) % 10), ans.map((x, j) => (j === 0 ? (x + 9) % 10 : x)), ans.map((x, j) => (j === ans.length - 1 ? (x + 2) % 10 : x)), ans.map((x, j) => (j === 0 ? x : (x + 3) % 10))]);
  }
});
/** All the boxes hold the same digit; the generator tries all ten digits and keeps puzzles with one answer. */
const sameBox = generator(2, (r, k, mode) => {
  for (;;) {
    const d = ri(r, 2, 9), m = k === 0 ? ri(r, 12, 99) : ri(r, 102, 999), p = m * d, ms = String(m), ps = String(p);
    const x = pick(r, ms.split("").map(Number));
    if (!ps.includes(String(x))) continue;
    const tm = ms.split("").map((c) => (+c === x ? "?" : c)).join(""), tp = ps.split("").map((c) => (+c === x ? "?" : c)).join("");
    if (tp.split("").every((c) => c === "?")) continue;
    const sols = Array.from({ length: 10 }, (_, v) => v).filter((v) => {
      const a = tm.replace(/\?/g, String(v)), b = tp.replace(/\?/g, String(v));
      return a[0] !== "0" && b[0] !== "0" && Number(a) * d === Number(b);
    });
    if (sols.length !== 1) continue;
    const n = (tm + tp).split("").filter((c) => c === "?").length;
    return ask(r, mode, {
      prompt: `The same digit goes in ${n === 2 ? "both" : `all ${n}`} boxes. What is the digit?$$${colMul(tm, String(d), tp)}$$`,
      hint: "Try a digit in every box at once and check the multiplication. The ones place narrows it down fast.",
      solution: `Try each digit in every box. With $${x}$: $${N(m)} \\times ${d} = ${N(p)}$ ✓.${work(m, d)}Every other digit makes the multiplication false, so the digit is $${x}$.`,
    }, x, [(x + 1) % 10, (x + 9) % 10, (x + 5) % 10]);
  }
});
/** Add many numbers by pairing first and last (Gauss). */
const pairSum = generator(3, (r, k, mode) => {
  let terms: number[];
  if (k === 0) { const n = 2 * ri(r, 5, 15); terms = Array.from({ length: n }, (_, i) => i + 1); }
  else if (k === 1) { const a = ri(r, 3, 9), n = pick(r, [8, 10, 12]); terms = Array.from({ length: n }, (_, i) => a * (i + 1)); }
  else { const s = ri(r, 11, 40), n = 2 * ri(r, 4, 8); terms = Array.from({ length: n }, (_, i) => s + i); }
  const n = terms.length, first = terms[0], last = terms[n - 1], pair = first + last, total = (n / 2) * pair;
  const shown = n <= 8 ? terms.join(" + ") : `${terms.slice(0, 3).join(" + ")} + \\dots + ${terms.slice(-2).join(" + ")}`;
  return ask(r, mode, {
    prompt: `${k === 1 ? `Add the first ${n} multiples of ${terms[0]}. ` : ""}Find the sum by pairing the numbers.$$${shown}$$`,
    hint: "Pair the first number with the last, the second with the second-to-last, … Every pair has the same sum.",
    solution: `There are ${n} numbers. Pair them: $${first} + ${last} = ${pair}$, $${terms[1]} + ${terms[n - 2]} = ${pair}$, and so on. That makes $${n / 2}$ pairs, each adding up to $${pair}$: $${n / 2} \\times ${pair} = ${N(total)}$. (Using ${n} pairs instead of ${n / 2} gives $${N(n * pair)}$.)`,
  }, total, [n * pair, total - pair, (n / 2) * (pair - 1), total + first]);
});
const LEGS: [string, number, string, number][] = [["rabbits", 4, "chickens", 2], ["cows", 4, "ducks", 2], ["spiders", 8, "beetles", 6], ["tricycles", 3, "bicycles", 2], ["cars", 4, "motorbikes", 2], ["stools", 3, "chairs", 4], ["dogs", 4, "geese", 2]];
const legs = generator(LEGS.length, (r, k, mode) => {
  const [A, a, B, b] = LEGS[k], x = ri(r, 3, 25), y = ri(r, 3, 25), H = x + y, L = a * x + b * y;
  const isWheels = /cycle|car|bike/.test(A + B), part = isWheels ? "wheels" : "legs";
  const askA = r() < 0.5, ans = askA ? x : y, lo = Math.min(a, b), hi = Math.max(a, b), loName = a < b ? A : B, hiName = a < b ? B : A, nHi = a < b ? y : x;
  const where = /stools|chairs/.test(A) ? "in a classroom" : isWheels ? "in a parking lot" : "on a farm";
  return ask(r, mode, {
    prompt: `There are ${H} ${A} and ${B} ${where}. Together they have ${L} ${part}. How many ${askA ? A : B} are there?`,
    hint: `Pretend they are all ${loName}. How many ${part} would that be? Each of the ${hiName} adds ${hi - lo} more.`,
    solution: `If all ${H} were ${loName}: $${H} \\times ${lo} = ${H * lo}$ ${part}. There are $${L} - ${H * lo} = ${L - H * lo}$ ${part} more than that. Each of the ${hiName} has ${hi - lo} extra ${part}, so there are $${L - H * lo} \\div ${hi - lo} = ${nHi}$ ${hiName}, and $${H} - ${nHi} = ${H - nHi}$ ${loName}. Check: $${x} \\times ${a} + ${y} \\times ${b} = ${a * x} + ${b * y} = ${L}$ ✓. So there are ${ans} ${askA ? A : B}.`,
  }, ans, [askA ? y : x, Math.floor(L / Math.max(a, b)), L - H * lo, H - ans + 1]);
});
/** Pick one number from each bag so the product lands in a range; every pair is tried and the range admits exactly one. */
const bags = generator(2, (r, k, mode) => {
  for (;;) {
    const A = shuffle(r, Array.from({ length: 80 }, (_, i) => i + 19)).slice(0, 3).sort((x, y) => x - y), B = shuffle(r, [3, 4, 5, 6, 7, 8, 9]).slice(0, 3).sort((x, y) => x - y);
    const prods = A.flatMap((x) => B.map((y) => ({ x, y, p: x * y }))).sort((u, v) => u.p - v.p);
    let lo: number, hi: number, hit: typeof prods;
    const t = prods[ri(r, 1, prods.length - 2)];
    if (k === 0) {
      lo = Math.floor((prods[prods.indexOf(t) - 1].p + t.p) / 2) + 1; hi = Math.floor((prods[prods.indexOf(t) + 1].p + t.p) / 2) - 1;
      lo = Math.ceil(lo / 10) * 10; hi = Math.floor(hi / 10) * 10;
      hit = prods.filter((q) => q.p >= lo && q.p <= hi);
    } else {
      lo = t.p + ri(r, -9, 9); hi = 0;
      const dist = prods.map((q) => Math.abs(q.p - lo)), best = Math.min(...dist);
      hit = prods.filter((_, i) => dist[i] === best);
    }
    if (hit.length !== 1 || (k === 0 && hi - lo < 10)) continue;
    const h = hit[0], others = shuffle(r, prods.filter((q) => q !== h)).slice(0, 3);
    const pr = (q: { x: number; y: number }) => `$${q.x}$ and $${q.y}$`;
    const base = {
      prompt: `Bag A holds the numbers ${A.join(", ")}. Bag B holds ${B.join(", ")}. Take one number from each bag and multiply them. Which two numbers give a product ${k === 0 ? `between ${Nt(lo)} and ${Nt(hi)}` : `as close as possible to ${Nt(lo)}`}?`,
      hint: "Estimate each product by rounding the bag A number, then check the closest ones exactly.",
      solution: `Products: ${prods.map((q) => `$${q.x} \\times ${q.y} = ${N(q.p)}$`).join(", ")}. Only $${h.x} \\times ${h.y} = ${N(h.p)}$ ${k === 0 ? `is between $${N(lo)}$ and $${N(hi)}$` : `is the closest to $${N(lo)}$`}.`,
    };
    return choose(r, base, pr(h), others.map(pr));
  }
});

export const A7: Chapter = {
  n: 0, key: "a7", title: "Multiplication", question: "How do you multiply a 2- or 3-digit number by a 1-digit number?",
  lessons: [
    { id: "A7.1", title: "Multiplying Without Regrouping", objective: "Multiply 2- and 3-digit numbers by a 1-digit number in columns and by place value, without regrouping.", sources: [colNoRegroup, placeValue, word1, missing1] },
    { id: "A7.2", title: "Multiplying With Regrouping in Ones and Tens", objective: "Multiply 2-digit numbers by a 1-digit number, regrouping ones and tens; spot regrouping mistakes.", sources: [colRegroup2, regroupStep, spotError, word2] },
    { id: "A7.3", title: "Multiplying 3-Digit Numbers With Regrouping", objective: "Multiply 3-digit numbers by a 1-digit number with regrouping, estimate products and check that answers are reasonable; one- and two-step word problems.", sources: [colRegroup3, estimate, reasonable, word3] },
    { id: "A7.4", title: "Challenge", objective: "Missing-digit multiplications, adding many numbers by pairing, heads-and-legs problems and choosing factors for a target product.", sources: [letters, sameBox, pairSum, legs, bags] },
  ],
};
