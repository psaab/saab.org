// Grade 3, Book A Chapter 9 — Using Bar Models: Multiplication and Division.
// Equal-units bar models (find the total, one unit, or how many units),
// choosing the bar model for a story, comparison bar models ("times as
// many"), and one- and two-step word problems mixing the four operations;
// then a Challenge lesson (ages, giving some away to make "twice as many",
// three people, costs with "more than", working backward). Original problems;
// numbers, contexts and bar-model pictures are generated.
import { pick, ri, shuffle } from "../../rng";
import { generator } from "../../suite";
import type { Chapter } from "./types";
import { N, D, ask, name, names, barModel, unitsBar, compareDiff, type Bar } from "./pictures-booka2";
import { imgChoice } from "./svg";

const times = (m: number) => (m === 2 ? "twice" : `${m} times`);
const units = (n: number, label?: string, fill?: string) => Array.from({ length: n }, () => ({ w: 1, label, fill }));

// ================================================================ A9.1 equal units
const EQ: ((v: number, n: number, who: string) => { story: string; bar: string; unit: string; thing: string })[] = [
  (v, n, w) => ({ story: `${w} has ${n} bags of marbles with ${v} marbles in each bag.`, bar: "marbles", unit: `${v}`, thing: "marbles" }),
  (v, n, w) => ({ story: `${w} saves ${D(v)} every week for ${n} weeks.`, bar: "savings", unit: `$${v}`, thing: "dollars" }),
  (v, n) => ({ story: `A rope is cut into ${n} equal pieces, each ${v} m long.`, bar: "rope", unit: `${v} m`, thing: "meters" }),
  (v, n) => ({ story: `There are ${n} boxes with ${v} oranges in each box.`, bar: "oranges", unit: `${v}`, thing: "oranges" }),
  (v, n, w) => ({ story: `${w} reads ${v} pages a day for ${n} days.`, bar: "pages", unit: `${v}`, thing: "pages" }),
];
const barTotal = generator(EQ.length, (r, k, mode) => {
  const n = ri(r, 3, 8), v = ri(r, 6, 95), c = EQ[k](v, n, name(r)), T = n * v;
  return ask(r, mode, {
    prompt: `${c.story} How many ${c.thing} is that in all? Use the bar model.`, image: unitsBar(c.bar, n, c.unit, "?"),
    hint: `${n} equal units of ${v}: multiply.`,
    solution: `The bar has ${n} equal units of ${v}. $${n} \\times ${v} = ${N(T)}$, so it is ${N(T).replace("{,}", ",")} ${c.thing}. (Adding $${n} + ${v} = ${n + v}$ does not find the total of the units.)`,
  }, T, [n + v, T - v, T + v]);
});
const barUnit = generator(EQ.length, (r, k, mode) => {
  const n = ri(r, 3, 8), v = ri(r, 6, 95), c = EQ[k](v, n, name(r)), T = n * v;
  const story = [
    `${N(T)} marbles are put equally into ${n} bags.`, `${name(r)} saved ${D(T)} in ${n} weeks, the same amount each week.`,
    `A rope ${N(T)} m long is cut into ${n} equal pieces.`, `${N(T)} oranges are packed equally into ${n} boxes.`, `${name(r)} reads ${N(T)} pages in ${n} days, the same number each day.`,
  ][k].replace(/\{,\}/g, ",");
  const q = ["How many marbles are in each bag?", "How much was saved each week?", "How long is each piece?", "How many oranges are in each box?", "How many pages are read each day?"][k];
  const total = k === 1 ? `$${T}` : k === 2 ? `${T} m` : `${T}`;
  return ask(r, mode, {
    prompt: `${story} ${q}`, image: unitsBar(c.bar, n, "?", total),
    hint: `The whole is shared into ${n} equal units: divide.`,
    solution: `${n} units $= ${N(T)}$, so 1 unit $= ${N(T)} \\div ${n} = ${v}$. Check: $${n} \\times ${v} = ${N(T)}$ ✓. (Subtracting $${N(T)} - ${n}$ gives $${N(T - n)}$, which is wrong.)`,
  }, v, [T - n, v + 1, T * n > 9999 ? v * 2 : T * n]);
});
const howManyUnits = generator(3, (r, k, mode) => {
  const v = ri(r, 3, 12), n = ri(r, 4, 12), T = n * v;
  const P = [
    [`A ribbon ${T} cm long is cut into pieces ${v} cm long. How many pieces are there?`, "ribbon", `${T} cm`, `${v} cm`, "pieces"],
    [`${name(r)} has ${D(T)}. A toy costs ${D(v)}. How many toys can be bought?`, "money", `$${T}`, `$${v}`, "toys"],
    [`${T} students line up in rows of ${v}. How many rows are there?`, "students", `${T}`, `${v}`, "rows"],
  ][k];
  const bars: Bar[] = [{ name: P[1], segs: [{ w: 1, label: P[3] }, { w: 1, label: P[3] }, { w: n - 2, label: "…", dashed: true }], brace: P[2] }];
  return ask(r, mode, {
    prompt: P[0], image: barModel(bars), hint: `How many units of ${v} make ${T}?`,
    solution: `Each unit is ${v}. The number of units is $${T} \\div ${v} = ${n}$ ${P[4]}. Check: $${n} \\times ${v} = ${T}$ ✓.`,
  }, n, [T - v, n + 1, T + v]);
});
/** Which bar model matches the story (picture choices). */
const pickModel = generator(2, (r, k) => {
  const n = ri(r, 3, 6), v = ri(r, 5, 40), T = n * v, who = name(r);
  const story = k === 0 ? `${who} buys ${n} packs of stickers. Each pack has ${v} stickers. How many stickers does ${who} buy?` : `${who} shares ${T} stickers equally among ${n} friends. How many stickers does each friend get?`;
  const right = k === 0 ? unitsBar("stickers", n, `${v}`, "?") : unitsBar("stickers", n, "?", `${T}`);
  const wrongs = [
    barModel([{ name: "stickers", segs: [{ w: n, label: `${n}` }, { w: Math.max(2, Math.min(8, Math.round(v / 6))), label: `${v}` }], brace: "?" }]),
    k === 0 ? unitsBar("stickers", n, "?", `${v}`) : unitsBar("stickers", n, `${T}`, "?"),
    barModel([{ name: who, segs: units(1, `${v}`) }, { name: "friend", segs: units(n, undefined, "#bfe3c9"), brace: "?" }]),
  ];
  const alt = ["Bar model A", "Bar model B", "Bar model C", "Bar model D"];
  const all = shuffle(r, [right, ...wrongs]);
  const choices = all.map((src, i) => imgChoice(src, alt[i]));
  return {
    html: true, prompt: `${story.replace(/&/g, "&amp;")} Which bar model shows this story?`, choices, answerIndex: all.indexOf(right),
    hint: k === 0 ? "Equal units, one for each pack; the total is unknown." : "The whole is known; it is cut into equal units, one for each friend.",
    solution: k === 0
      ? `The right model has ${n} equal units, each labelled ${v}, and the total marked ?. Then \\(${n} \\times ${v} = ${T}\\) stickers. A model with two unequal parts ${n} and ${v} would mean adding, which is wrong.`
      : `The right model has the whole, ${T}, cut into ${n} equal units, each marked ?. Then \\(${T} \\div ${n} = ${v}\\) stickers each. A model with units of ${T} would make the total far too big.`,
  };
});

// ================================================================ A9.2 comparison: times as many
const PAIRS: [string, string][] = [["shells", "beach"], ["stamps", "album"], ["cards", "collection"], ["beads", "jar"], ["stickers", "book"]];
const timesMore = generator(3, (r, k, mode) => {
  const [a, b] = names(r, 2), m = ri(r, 2, 6), v = ri(r, 7, 60), [what] = pick(r, PAIRS), B = m * v;
  const q = ["How many does " + b + " have?", "How many do they have altogether?", `How many more does ${b} have than ${a}?`][k];
  const ans = [B, B + v, B - v][k];
  const img = k === 2 ? compareDiff(a, b, m, `${v}`, "?") : barModel([
    { name: a, segs: units(1, `${v}`) },
    { name: b, segs: units(m, `${v}`, "#bfe3c9"), brace: k === 0 ? "?" : undefined },
  ], k === 1 ? { total: "?" } : {});
  return ask(r, mode, {
    prompt: `${a} has ${v} ${what}. ${b} has ${times(m)} as many ${what} as ${a}. ${q}`, image: img,
    hint: `${a} is 1 unit; ${b} is ${m} units.`,
    solution: `1 unit $= ${v}$. ${b}: $${m} \\times ${v} = ${B}$.${k === 1 ? ` Altogether: $${B} + ${v} = ${B + v}$ (or ${m + 1} units: $${m + 1} \\times ${v} = ${B + v}$).` : k === 2 ? ` ${b} has ${m - 1} more units: $${m - 1} \\times ${v} = ${B - v}$ more.` : ""} (Adding $${v} + ${m} = ${v + m}$ is not "${times(m)} as many".)`,
  }, ans, [v + m, B, B + v, B - v, ans + v].filter((x) => x !== ans));
});
const findSmaller = generator(2, (r, k, mode) => {
  const [a, b] = names(r, 2), m = ri(r, k ? 3 : 2, 8), v = ri(r, 6, 40), B = m * v, what = pick(r, ["books", "points", "coins", "marbles", "flowers"]);
  const q = k === 0 ? `How many ${what} does ${a} have?` : `How many fewer ${what} does ${a} have than ${b}?`;
  return ask(r, mode, {
    prompt: `${b} has ${B} ${what}. That is ${times(m)} as many as ${a} has. ${q}`,
    image: k === 0 ? barModel([{ name: a, segs: units(1, "?") }, { name: b, segs: units(m, undefined, "#bfe3c9"), brace: `${B}` }]) : compareDiff(a, b, m, undefined, "?", undefined),
    hint: `${b}'s ${B} is ${m} units. Find 1 unit.`,
    solution: `${m} units $= ${B}$, so 1 unit $= ${B} \\div ${m} = ${v}$: ${a} has ${v}.${k === 1 ? ` ${a} has ${m - 1} fewer units: $${m - 1} \\times ${v} = ${B - v}$ (or $${B} - ${v} = ${B - v}$).` : ""} (Multiplying $${B} \\times ${m}$ makes ${a} bigger, but ${a} has fewer.)`,
  }, k === 0 ? v : B - v, k === 0 ? [B * m, B - m, v + 1] : [v, B - m, B]);
});
const howManyTimes = generator(2, (r, k, mode) => {
  const [a, b] = names(r, 2), m = ri(r, 2, 9), v = ri(r, 4, 25), B = m * v, what = k === 0 ? "kg" : "cm";
  const prompt = k === 0 ? `A dog has a mass of ${B} kg. A cat has a mass of ${v} kg. How many times as heavy as the cat is the dog?` : `${a}'s ribbon is ${B} cm long. ${b}'s ribbon is ${v} cm long. How many times as long as ${b}'s ribbon is ${a}'s?`;
  return ask(r, mode, {
    prompt, hint: "How many of the smaller one fit into the bigger one?",
    image: barModel([{ name: k === 0 ? "cat" : b, segs: units(1, `${v} ${what}`) }, { name: k === 0 ? "dog" : a, segs: [{ w: m, label: `${B} ${what}`, fill: "#bfe3c9" }] }]),
    solution: `$${B} \\div ${v} = ${m}$, so it is ${m} times as ${k === 0 ? "heavy" : "long"}. Check: $${m} \\times ${v} = ${B}$ ✓. (Subtracting gives $${B - v}$ ${what}, which tells "how much more", not "how many times".)`,
  }, m, [B - v, m + 1, m - 1]);
});

// ================================================================ A9.3 two-step problems
const sumUnits = generator(2, (r, k, mode) => {
  const [a, b] = names(r, 2), m = ri(r, 2, 6), v = ri(r, 6, 45), T = (m + 1) * v, what = pick(r, ["stickers", "cards", "marbles", "stamps"]);
  const askBig = k === 0;
  return ask(r, mode, {
    prompt: `${a} and ${b} have ${T} ${what} altogether. ${a} has ${times(m)} as many as ${b}. How many ${what} does ${askBig ? a : b} have?`,
    image: barModel([{ name: a, segs: units(m) }, { name: b, segs: units(1, undefined, "#bfe3c9") }], { total: `${T}` }),
    hint: `${a} is ${m} units and ${b} is 1 unit, so there are ${m + 1} units in all.`,
    solution: `${m} units + 1 unit = ${m + 1} units $= ${T}$. 1 unit $= ${T} \\div ${m + 1} = ${v}$, so ${b} has ${v}${askBig ? ` and ${a} has $${m} \\times ${v} = ${m * v}$` : ""}. Check: $${m * v} + ${v} = ${T}$ ✓. (Dividing by ${m} instead of ${m + 1} forgets ${b}'s unit.)`,
  }, askBig ? m * v : v, askBig ? [Math.floor(T / m) * (m - 1) || T - v + 1, v, T - v + m] : [m * v, Math.floor(T / m), v + m]);
});
const diffUnits = generator(2, (r, k, mode) => {
  const [a, b] = names(r, 2), m = ri(r, 3, 6), v = ri(r, 6, 40), Dd = (m - 1) * v, what = pick(r, ["points", "books", "shells", "coins"]);
  return ask(r, mode, {
    prompt: `${a} has ${times(m)} as many ${what} as ${b}. ${a} has ${Dd} more ${what} than ${b}. How many ${what} does ${k === 0 ? b : a} have?`,
    image: compareDiff(b, a, m, undefined, `${Dd}`),
    hint: `The difference is ${m - 1} units.`,
    solution: `${a} is ${m} units, ${b} is 1 unit; the difference is ${m - 1} unit${m > 2 ? "s" : ""} $= ${Dd}$. 1 unit $= ${Dd} \\div ${m - 1} = ${v}$, so ${b} has ${v}${k === 1 ? ` and ${a} has $${m} \\times ${v} = ${m * v}$` : ""}. (Dividing ${Dd} by ${m} gives the wrong unit.)`,
  }, k === 0 ? v : m * v, k === 0 ? [Dd, Math.floor(Dd / m) === v ? v + 1 : Math.floor(Dd / m), Dd * m] : [Dd + v + 1, Dd, m * Dd]);
});
const twoStep = generator(4, (r, k, mode) => {
  const who = name(r);
  if (k === 0) {
    const n = ri(r, 3, 9), v = ri(r, 8, 30), g = ri(r, 5, n * v - 5);
    return ask(r, mode, {
      prompt: `${who} buys ${n} packs of balloons with ${v} balloons in each pack. ${who} gives away ${g} balloons. How many balloons are left?`, hint: "Multiply, then subtract.",
      image: barModel([{ name: "balloons", segs: [...units(n, `${v}`)], brace: `${n} × ${v}` }]),
      solution: `Bought: $${n} \\times ${v} = ${n * v}$. Left: $${n * v} - ${g} = ${n * v - g}$ balloons. (Stopping at $${n * v}$ forgets the ones given away.)`,
    }, n * v - g, [n * v, n * v + g, n + v - g > 0 ? n + v - g : n * v - g + 10]);
  }
  if (k === 1) {
    const d = ri(r, 3, 8), q = ri(r, 6, 25), T = d * q, a = ri(r, 10, T - 10), b = T - a;
    return ask(r, mode, {
      prompt: `${who} has ${a} beads and buys ${b} more. ${who} uses them all to make ${d} necklaces with the same number of beads. How many beads are on each necklace?`, hint: "Add, then divide.",
      solution: `Beads in all: $${a} + ${b} = ${T}$. Each necklace: $${T} \\div ${d} = ${q}$ beads. (Dividing only ${b} or only ${a} forgets the other part.)`,
    }, q, [T, Math.floor(b / d), q + 1]);
  }
  if (k === 2) {
    const n = ri(r, 2, 6), c = ri(r, 7, 45), P = Math.ceil((n * c + 1) / 50) * 50 + pick(r, [0, 50]);
    return ask(r, mode, {
      prompt: `${who} buys ${n} T-shirts at ${D(c)} each and pays with ${D(P)}. How much change does ${who} get?`, hint: "Find the cost first.",
      solution: `Cost: $${n} \\times ${c} = ${n * c}$ dollars. Change: $${P} - ${n * c} = ${P - n * c}$ dollars, so ${D(P - n * c)}. (Subtracting just one T-shirt gives ${D(P - c)}.)`,
    }, P - n * c, [P - c, n * c, P - n - c], { fmt: D, label: D(P - n * c) });
  }
  const n = ri(r, 3, 6), c = ri(r, 2, 9), M = c * ri(r, 3, 9), items = (M / c) * n;
  return ask(r, mode, {
    prompt: `${n} pencils cost ${D(c)}. ${who} has ${D(M)}. How many pencils can ${who} buy?`, hint: `How many lots of ${D(c)} are in ${D(M)}?`,
    solution: `${D(M)} buys $${M} \\div ${c} = ${M / c}$ lots of ${n} pencils. $${M / c} \\times ${n} = ${items}$ pencils. (${M / c} is the number of lots, not pencils.)`,
  }, items, [M / c, M * n, M + n]);
});

// ================================================================ A9.4 challenge
/** Parent m times as old as child now; total in t years. */
const ages = generator(2, (r, k, mode) => {
  const c = ri(r, 4, 11), m = ri(r, 3, 7), t = ri(r, 3, 15), P = m * c, T = P + c + 2 * t, [kid] = names(r, 1), adult = pick(r, ["Mr. Lee", "Mrs. Diaz", "Mr. Brown", "Ms. Patel", "Mrs. Cole"]);
  // brute force: only one child age works
  const fits = Array.from({ length: 30 }, (_, i) => i + 1).filter((x) => m * x + x + 2 * t === T);
  if (fits.length !== 1) throw new Error("ages not unique");
  const ans = k === 0 ? P : c;
  return ask(r, mode, {
    prompt: `${adult} is ${m} times as old as ${kid} is now. In ${t} years, their ages will add up to ${T}. How old is ${k === 0 ? adult : kid} now?`,
    image: barModel([{ name: adult, segs: [...units(m), { w: 1.2, label: `${t}`, dashed: true }] }, { name: kid, segs: [{ w: 1, fill: "#bfe3c9" }, { w: 1.2, label: `${t}`, dashed: true }] }], { total: `${T}` }),
    hint: `In ${t} years each of them is ${t} years older: take 2 × ${t} away from the total first.`,
    solution: `In ${t} years both are ${t} years older, so the total grows by $2 \\times ${t} = ${2 * t}$. Now their ages add up to $${T} - ${2 * t} = ${T - 2 * t}$. That is $${m} + 1 = ${m + 1}$ units, so 1 unit $= ${T - 2 * t} \\div ${m + 1} = ${c}$: ${kid} is ${c} and ${adult} is $${m} \\times ${c} = ${P}$. Check: $(${P} + ${t}) + (${c} + ${t}) = ${T}$ ✓. (Taking away only ${t} once is a common slip.)`,
  }, ans, k === 0 ? [P + t, Math.floor((T - t) / (m + 1)) * m, c] : [c + t, P, Math.floor((T - t) / (m + 1))]);
});
/** A gives some to B so that A has m times as many (or the same number). */
const giveAway = generator(3, (r, k, mode) => {
  for (;;) {
    const [a, b] = names(r, 2), m = k === 2 ? 1 : k + 2, u = ri(r, 8, 30), T = (m + 1) * u, bStart = ri(r, 3, u - 3), g = u - bStart, aStart = T - bStart;
    if (g <= 0 || aStart <= bStart) continue;
    let count = 0; for (let x = 1; x <= aStart; x++) if (aStart - x === m * (bStart + x)) count++;
    if (count !== 1) continue;
    const what = pick(r, ["stickers", "marbles", "cards", "beads"]);
    const after = m === 1 ? "the same number of" : `${times(m)} as many`;
    return ask(r, mode, {
      prompt: `${a} had ${aStart} ${what} and ${b} had ${bStart}. ${a} gives some ${what} to ${b}. Now ${a} has ${after} ${what} as ${b}. How many ${what} did ${a} give to ${b}?`,
      image: barModel([{ name: `${a} after`, segs: units(m) }, { name: `${b} after`, segs: units(1, undefined, "#bfe3c9") }], { total: `${T}` }),
      hint: "Giving does not change the total. Draw the bars for after the gift.",
      solution: `The total stays $${aStart} + ${bStart} = ${T}$. After the gift there are ${m + 1} equal units (${a}: ${m}, ${b}: 1), so 1 unit $= ${T} \\div ${m + 1} = ${u}$: ${b} ends with ${u}. ${b} started with ${bStart}, so ${a} gave $${u} - ${bStart} = ${g}$. Check: ${a} has $${aStart} - ${g} = ${aStart - g}$${m > 1 ? ` $= ${m} \\times ${u}$` : ""} ✓.`,
    }, g, [u, aStart - bStart, Math.floor((aStart - bStart) / 2), m * u]);
  }
});
const BARF = ["#ffd84d", "#bfe3c9", "#bcd3f5"];
/** Three people: A is m times C; B is C plus e (or half of C plus e); total T. */
const three = generator(2, (r, k, mode) => {
  const [A, B, C] = names(r, 3), m = ri(r, 2, 4), e = ri(r, 3, 12), half = k === 1;
  const c = half ? 2 * ri(r, 4, 15) : ri(r, 6, 25), a = m * c, b = (half ? c / 2 : c) + e, T = a + b + c, what = pick(r, ["tickets", "cookies", "raffle tickets", "cupcakes"]);
  const who = pick(r, [0, 1, 2]), ans = [a, b, c][who], nm = [A, B, C][who];
  const U = half ? 2 : 1, totalUnits = m * U + 1 + U; // in half-units when half
  const img = barModel([
    { name: A, segs: units(m * U) },
    { name: B, segs: [{ w: 1, fill: BARF[1] }, { w: 0.8, label: `${e}`, dashed: true }] },
    { name: C, segs: units(U, undefined, BARF[2]) },
  ], { total: `${T}` });
  return ask(r, mode, {
    prompt: `${A}, ${B} and ${C} sold ${T} ${what} in all. ${A} sold ${times(m)} as many as ${C}. ${B} sold ${e} more than ${half ? "half of what" : ""} ${C}${half ? " sold" : " did"}. How many ${what} did ${nm} sell?`.replace(/ {2}/g, " "),
    image: img, hint: `Take away ${B}'s extra ${e}; what is left is equal units.`,
    solution: `${half ? `Let 1 unit be half of ${C}'s: ${C} is 2 units, ${A} is $${m} \\times 2 = ${2 * m}$ units, ${B} is 1 unit and ${e} more.` : `${C} is 1 unit, ${A} is ${m} units, ${B} is 1 unit and ${e} more.`} Take away ${e}: $${T} - ${e} = ${T - e}$ is ${totalUnits} units, so 1 unit $= ${T - e} \\div ${totalUnits} = ${half ? c / 2 : c}$. ${C}: $${c}$, ${A}: $${a}$, ${B}: $${b}$. Check: $${a} + ${b} + ${c} = ${T}$ ✓. ${nm} sold ${ans}.`,
  }, ans, [a, b, c, Math.floor(T / 3), ans + e].filter((x) => x !== ans));
});
/** Pens and rulers: e more pens than rulers, a ruler costs m times a pen, total paid. */
const costs = generator(2, (r, k, mode) => {
  const p = ri(r, 1, 4), m = ri(r, 2, 4), x = ri(r, 4, 15), e = ri(r, 2, 8), pens = x + e, T = pens * p + x * m * p, who = name(r);
  // brute force: only one number of rulers works
  const fits = Array.from({ length: 60 }, (_, i) => i).filter((y) => (y + e) * p + y * m * p === T);
  if (fits.length !== 1) throw new Error("costs not unique");
  return ask(r, mode, {
    prompt: `${who} pays ${D(T)} for some pens and rulers. ${who} buys ${e} more pens than rulers. A pen costs ${D(p)}, and a ruler costs ${m} times as much as a pen. How many ${k === 0 ? "pens" : "rulers"} does ${who} buy?`,
    hint: `Pay for the ${e} extra pens first. Then each ruler comes with one pen: a "set".`,
    solution: `A ruler costs $${m} \\times ${p} = ${m * p}$ dollars. The ${e} extra pens cost $${e} \\times ${p} = ${e * p}$ dollars; $${T} - ${e * p} = ${T - e * p}$ dollars is left for sets of 1 pen and 1 ruler, each $${p} + ${m * p} = ${p + m * p}$ dollars. $${T - e * p} \\div ${p + m * p} = ${x}$ sets, so ${x} rulers and $${x} + ${e} = ${pens}$ pens. Check: $${pens} \\times ${p} + ${x} \\times ${m * p} = ${T}$ ✓.`,
  }, k === 0 ? pens : x, k === 0 ? [x, pens + e, Math.floor(T / (p + m * p))] : [pens, x + e, Math.floor(T / (p + m * p))]);
});
/** Work backward. */
const backward = generator(3, (r, k, mode) => {
  if (k === 0) {
    const w = ri(r, 5, 30), b = ri(r, 3, 9), s = ri(r, 4, 12), start = w + b * s, what = pick(r, ["peaches", "apples", "plums", "pears"]);
    return ask(r, mode, {
      prompt: `A fruit seller throws away ${w} bruised ${what}. The rest are packed equally into ${b} bags of ${s}. How many ${what} did the seller have at first?`,
      image: barModel([{ name: "at first", segs: [...units(b, `${s}`), { w: Math.max(1, Math.min(3, w / s)), label: `${w}`, dashed: true }], brace: "?" }]),
      hint: "Work backward: find how many were packed, then add back the ones thrown away.",
      solution: `Packed: $${b} \\times ${s} = ${b * s}$. Add back the ${w} thrown away: $${b * s} + ${w} = ${start}$ ${what}. (Subtracting ${w} instead of adding goes the wrong way: $${b * s - w}$.)`,
    }, start, [b * s, b * s - w, b + s + w]);
  }
  if (k === 1) {
    const d = ri(r, 3, 9), val = ri(r, 4, 25), d2 = ri(r, 2, 6), num = d * val;
    return ask(r, mode, {
      prompt: `A number is divided by $${d}$. The answer is the same as $${val * d2} \\div ${d2}$. What is the number?`,
      hint: "Work out the right-hand division first, then undo the division by multiplying.",
      solution: `$${val * d2} \\div ${d2} = ${val}$. So the number divided by $${d}$ is $${val}$, and the number is $${val} \\times ${d} = ${num}$. Check: $${num} \\div ${d} = ${val}$ ✓.`,
    }, num, [val, val + d, val * d2]);
  }
  const m = ri(r, 3, 5), x = ri(r, 6, 40), Dd = (m - 1) * x;
  return ask(r, mode, {
    prompt: `When $${Dd}$ is subtracted from $${m}$ times a number, the result is the number itself. What is the number?`,
    image: compareDiff("number", `${m} times`, m, undefined, `${Dd}`),
    hint: `${m} units minus ${Dd} leaves 1 unit, so ${Dd} is ${m - 1} unit${m > 2 ? "s" : ""}.`,
    solution: `Draw the number as 1 unit; ${m} times it is ${m} units. Taking ${Dd} away leaves 1 unit, so ${Dd} is ${m - 1} unit${m > 2 ? "s" : ""}: 1 unit $= ${Dd} \\div ${m - 1} = ${x}$. Check: $${m} \\times ${x} - ${Dd} = ${m * x - Dd} = ${x}$ ✓.`,
  }, x, [Dd, Math.floor(Dd / m) === x ? x + 1 : Math.floor(Dd / m), Dd + x]);
});

export const A9: Chapter = {
  n: 0, key: "a9", title: "Using Bar Models: Multiplication and Division", question: "How can bar models help you solve multiplication and division problems?",
  lessons: [
    { id: "A9.1", title: "Equal Units: Multiplying and Dividing", objective: "Use equal-unit bar models to find a total, one unit, or the number of units, and choose the bar model for a story.", sources: [barTotal, barUnit, howManyUnits, pickModel] },
    { id: "A9.2", title: "Comparing: Times as Many", objective: "Use comparison bar models for \"times as many\": find the larger amount, the total, the difference, the smaller amount, and how many times.", sources: [timesMore, findSmaller, howManyTimes] },
    { id: "A9.3", title: "Two-Step Word Problems", objective: "Solve two-step problems with bar models, mixing the four operations (totals and differences of units, change, rates).", sources: [sumUnits, diffUnits, twoStep] },
    { id: "A9.4", title: "Challenge", objective: "Multi-step bar-model problems: ages in the future, giving to make \"times as many\", three people, costs with \"more than\", and working backward.", sources: [ages, giveAway, three, costs, backward] },
  ],
};
