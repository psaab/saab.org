// Grade 3 supplementary topic — Customary Length, Weight and Capacity
// (cf. Workbook 3B, 2018, Chapter 15): inches, feet, yards and miles
// (1 ft = 12 in, 1 yd = 3 ft); ounces and pounds (1 lb = 16 oz); cups, pints,
// quarts and gallons (2 c = 1 pt, 2 pt = 1 qt, 4 qt = 1 gal). Measuring with
// a ruler and a measuring cup, choosing units, converting, comparing and
// word problems. Original problems: numbers, contexts and pictures are generated.
import { pick, ri, shuffle } from "../../rng";
import { generator } from "../../suite";
import type { Chapter } from "./types";
import { ask, choose, name, names2, inchRuler, cupPicture, GREEN, BLUE, ORANGE, RED } from "./pictures-extra";

const half = (v: number) => (Number.isInteger(v) ? `${v}` : Math.floor(v) ? `${Math.floor(v)}\\tfrac{1}{2}` : "\\tfrac{1}{2}");
const u = (unit: string) => (v: number) => `$${half(v)}\\ \\text{${unit}}$`;
const inch = u("in."), ft = u("ft"), yd = u("yd"), oz = u("oz"), lb = u("lb"), cup = u("c"), pt = u("pt"), qt = u("qt"), gal = u("gal");
const pair = (big: string, small: string, per: number) => (v: number) => {
  const a = Math.floor(v / per), b = v % per;
  return `$${[a ? `${a}\\ \\text{${big}}` : "", b || !a ? `${b}\\ \\text{${small}}` : ""].filter(Boolean).join("\\ ")}$`;
};
const ftin = pair("ft", "in.", 12), lboz = pair("lb", "oz", 16);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

// ================================================================ C.1 Length
const ruler = generator(4, (r, k, mode) => {
  const max = pick(r, [6, 8]), thing = pick(r, ["pencil", "ribbon"] as const), col = pick(r, [GREEN, BLUE, ORANGE, RED]);
  const what = thing === "pencil" ? pick(r, ["pencil", "colored pencil"]) : pick(r, ["ribbon", "piece of yarn", "strip of tape", "shoelace"]);
  if (k === 2) { // does not start at 0
    const s = ri(r, 1, 2), L = ri(r, 2, max - s), e = s + L;
    return ask(r, mode, {
      prompt: `How long is the ${what}, in inches?`, image: inchRuler({ max, start: s, end: e, color: col, thing }),
      hint: "The left end is not at $0$. Count the inches from the left end to the right end.",
      solution: `The ${what} starts at $${s}$ and ends at $${e}$. Its length is $${e} - ${s} = ${L}$ inches — not $${e}$, because it does not start at $0$.`,
    }, L, [e, L + 1, L - 1, s], inch, { unit: "in." });
  }
  if (k === 3) { // nearest half inch
    const whole = ri(r, 1, max - 2), e = whole + 0.5;
    return ask(r, mode, {
      prompt: `Measure the ${what} to the nearest half inch.`, image: inchRuler({ max, start: 0, end: e, color: col, thing }),
      hint: "The longer marks between the numbers are the half inches.",
      solution: `The ${what} ends at the half-inch mark between $${whole}$ and $${whole + 1}$. So it is ${inch(e)} long.`,
    }, e, [whole, whole + 1, e + 1, e - 1].map((x) => x), inch, { unit: "in.", step: 1, allowFrac: true });
  }
  const e0 = ri(r, 2, max - 1), q = k === 0 ? 0 : pick(r, [0.25, 0.75]), e = e0 + q, near = Math.round(e);
  return ask(r, mode, {
    prompt: k === 0 ? `How long is the ${what}, in inches?` : `Measure the ${what} to the nearest inch.`,
    image: inchRuler({ max, start: 0, end: e, color: col, thing }),
    hint: k === 0 ? "The left end is at $0$. Read the number at the right end." : "Is the end closer to the inch mark before it or after it?",
    solution: k === 0 ? `The ${what} starts at $0$ and ends at $${e}$, so it is ${inch(e)} long.`
      : `The end is between $${e0}$ and $${e0 + 1}$ inches, ${q < 0.5 ? `closer to $${e0}$` : `closer to $${e0 + 1}$`}. To the nearest inch the ${what} is ${inch(near)} long.`,
  }, near, k === 0 ? [e + 1, e - 1, e + 2] : [q < 0.5 ? e0 + 1 : e0, near + 1, near - 1], inch, { unit: "in." });
});

const LEN_UNITS = {
  in: ["a stamp", "a crayon", "a cell phone", "a toothbrush", "a key", "a spoon", "a playing card"],
  ft: ["a desk", "a bed", "a couch", "a bookshelf", "a kitchen table", "a door"],
  yd: ["a football field", "a hallway", "a swimming pool", "a running track", "a parking lot"],
  mi: ["the trip to another town", "a long hiking trail", "a car ride to the beach", "a road across the state", "a marathon"],
} as const;
const LEN_NAME = { in: "inches", ft: "feet", yd: "yards", mi: "miles" };
const lenUnit = generator(4, (r, k) => {
  const who = name(r), key = (["in", "ft", "yd", "mi"] as const)[k], thing = pick(r, LEN_UNITS[key]);
  return choose(r, {
    prompt: pick(r, [`Which unit is best for measuring the length of ${thing}?`, `${who} wants to measure ${thing}. Which unit should ${who} use?`]),
    hint: "Inches for small things, feet for furniture, yards for rooms and fields, miles for long trips.",
    solution: `${cap(thing)} is best measured in ${LEN_NAME[key]}. ${k === 0 ? "It is small, shorter than a ruler." : k === 1 ? "It is longer than a ruler but not as big as a field." : k === 2 ? "It is big, like a field or a long room — a yard is about one big step." : "It is a long way — a mile takes about $20$ minutes to walk."}`,
  }, LEN_NAME[key], Object.values(LEN_NAME).filter((x) => x !== LEN_NAME[key]));
});

const lenConvert = generator(5, (r, k, mode) => {
  if (k === 0) { const a = ri(r, 2, 9); return ask(r, mode, { prompt: `${ft(a)} = ___ in.`, hint: "$1\\ \\text{ft} = 12\\ \\text{in.}$", solution: `Each foot is $12$ inches: $${a} \\times 12 = ${a * 12}$. So ${ft(a)} = ${inch(a * 12)}. (A foot is $12$ inches, not $10$.)` }, a * 12, [a * 10, a * 3, a + 12, a * 12 + 12], inch, { unit: "in." }); }
  if (k === 1) { const a = ri(r, 2, 10); return ask(r, mode, { prompt: `${yd(a)} = ___ ft`, hint: "$1\\ \\text{yd} = 3\\ \\text{ft}$", solution: `Each yard is $3$ feet: $${a} \\times 3 = ${a * 3}$. So ${yd(a)} = ${ft(a * 3)}.` }, a * 3, [a * 12, a + 3, a * 36, a * 2], ft, { unit: "ft" }); }
  if (k === 2) { const a = ri(r, 1, 4); return ask(r, mode, { prompt: `${yd(a)} = ___ in.`, hint: "$1\\ \\text{yd} = 3\\ \\text{ft}$ and $1\\ \\text{ft} = 12\\ \\text{in.}$", solution: `${yd(a)} = $${a} \\times 3 = ${a * 3}$ ft, and $${a * 3} \\times 12 = ${a * 36}$ in. (One yard is $36$ inches.)` }, a * 36, [a * 3, a * 12, a * 30, a * 36 + 12], inch, { unit: "in." }); }
  const a = ri(r, 1, 6), b = ri(r, 1, 11), v = a * 12 + b, who = name(r);
  if (k === 3) return ask(r, mode, {
    prompt: pick(r, [`${ftin(v)} = ___ in.`, `${who} is building a shelf that is ${ftin(v)} long. How many inches long is it?`]),
    hint: "Change the feet to inches, then add the extra inches.",
    solution: `$${a}\\ \\text{ft} = ${a} \\times 12 = ${a * 12}$ in. Then $${a * 12} + ${b} = ${v}$. So ${ftin(v)} = ${inch(v)}. (Using $1$ ft = $10$ in. gives $${a * 10 + b}$, which is wrong.)`,
  }, v, [a * 10 + b, a + b, Number(`${a}${b}`) === v ? v + 12 : Number(`${a}${b}`), v + 12], inch, { unit: "in." });
  return ask(r, mode, {
    prompt: pick(r, [`Write ${inch(v)} in feet and inches.`, `${who}'s jump was ${inch(v)} long. Write this in feet and inches.`]),
    hint: "How many groups of $12$ inches are there? The rest are inches.",
    solution: `$${v} = ${a} \\times 12 + ${b}$, because $${a} \\times 12 = ${a * 12}$ and $${v} - ${a * 12} = ${b}$. So ${inch(v)} = ${ftin(v)}.`,
  }, v, [Math.floor(v / 10) * 12 + (v % 10), v + 12, v - 12, a * 12 + ((b + 2) % 12)], ftin, { fields: ["ft", "in.", 12] });
});

const lenProblems = generator(4, (r, k, mode) => {
  const who = name(r);
  if (k === 0) {
    const a = ri(r, 2, 6), x = a * 12, y = x + pick(r, [-6, -4, -2, 2, 4, 6, 8]);
    const [p, q] = shuffle(r, [ft(a), inch(y)]), longer = y > x ? inch(y) : ft(a);
    return choose(r, {
      prompt: `Which is longer: ${p} or ${q}?`, hint: "Change feet to inches ($1$ ft = $12$ in.), then compare.",
      solution: `${ft(a)} = $${a} \\times 12 = ${x}$ in. Compare $${x}$ in. with $${y}$ in.: ${longer} is longer.`,
    }, longer, [y > x ? ft(a) : inch(y), "They are the same length."]);
  }
  if (k === 1) {
    const a = ri(r, 3, 7), c = ri(r, 7, 11 + 12), left = a * 12 - c;
    return ask(r, mode, {
      prompt: `${who} has a rope ${ft(a)} long and cuts off ${inch(c)}. How many inches of rope are left?`,
      hint: "Change the feet to inches first.",
      solution: `${ft(a)} = $${a * 12}$ in. Left: $${a * 12} - ${c} = ${left}$ in.`,
    }, left, [a * 10 - c, a * 12 + c, left + 12], inch, { unit: "in." });
  }
  if (k === 2) {
    const piece = pick(r, [3, 4, 6, 9, 12, 18]), a = pick(r, [3, 6].filter((x) => (x * 12) % piece === 0)), n = (a * 12) / piece;
    return ask(r, mode, {
      prompt: `A board is ${ft(a)} long. ${who} cuts it into pieces that are ${inch(piece)} long. How many pieces are there?`,
      hint: "Change the feet to inches, then divide.",
      solution: `${ft(a)} = $${a * 12}$ in. $${a * 12} \\div ${piece} = ${n}$ pieces.`,
    }, n, [Number.isInteger((a * 10) / piece) ? (a * 10) / piece : n + 2, n - 1, n + 1, a * piece], (v) => `$${v}$`, { unit: "pieces" });
  }
  const [p, q] = names2(r), a = ri(r, 2, 5), b = ri(r, 1, 11), d = ri(r, 4, 10), A = a * 12 + b, B = A + d, T = A + B;
  return ask(r, mode, {
    prompt: `${p} threw a paper airplane ${ftin(A)}. ${q} threw one ${inch(d)} farther. How far did the two airplanes fly altogether? Give the answer in feet and inches.`,
    hint: "Find how far the second one flew, then add. $12$ in. make $1$ ft.",
    solution: `${q}: ${ftin(A)} + ${inch(d)} = ${ftin(B)}. Altogether: $${A} + ${B} = ${T}$ in., and $${T}$ in. = ${ftin(T)} because $${Math.floor(T / 12)} \\times 12 = ${12 * Math.floor(T / 12)}$.`,
  }, T, [B, Math.floor(T / 10) * 12 + (T % 10), T + 12, T - 12], ftin, { fields: ["ft", "in.", 12] });
});

// ================================================================ C.2 Weight
const WEIGHTS: [string, number, "oz" | "lb"][] = [
  ["a slice of bread", 1, "oz"], ["a strawberry", 1, "oz"], ["a slice of cheese", 1, "oz"], ["an apple", 6, "oz"], ["a baseball", 5, "oz"], ["a banana", 4, "oz"], ["a letter", 1, "oz"],
  ["a bag of potatoes", 10, "lb"], ["a bicycle", 30, "lb"], ["a watermelon", 15, "lb"], ["a puppy", 8, "lb"], ["a bowling ball", 12, "lb"], ["a big dog", 60, "lb"], ["a third grader", 60, "lb"],
  ["a can of soup", 10, "oz"], ["a loaf of bread", 1, "lb"],
];
const weightUnit = generator(WEIGHTS.length, (r, k) => {
  const [thing, v, un] = WEIGHTS[k];
  if (r() < 0.5) {
    const right = un === "oz" ? "ounces" : "pounds";
    return choose(r, {
      prompt: `Which unit would you use to weigh ${thing}?`, hint: "Ounces for light things, pounds for heavier things. Inches and cups do not measure weight.",
      solution: `${cap(thing)} is ${un === "oz" ? "light, so use ounces" : "fairly heavy, so use pounds"}. (Inches measure length and cups measure capacity.)`,
    }, right, [right === "ounces" ? "pounds" : "ounces", "inches", "cups"]);
  }
  const other = un === "oz" ? "lb" : "oz", f = (n: number, x: string) => `$${n}\\ \\text{${x}}$`;
  return choose(r, {
    prompt: `About how much does ${thing} weigh?`, hint: "A slice of bread weighs about $1$ ounce. A loaf of bread weighs about $1$ pound.",
    solution: `${cap(thing)} weighs about ${f(v, un)}. ${f(v, other)} would be ${other === "lb" ? "much too heavy" : "much too light"}${v * 10 < 1000 ? `, and ${f(v * 10, un)} is ten times too much` : ""}.`,
  }, f(v, un), [f(v, other), f(v * 10, un), f(v * 10, other)]);
});

const weightConvert = generator(4, (r, k, mode) => {
  const who = name(r);
  if (k === 0) { const a = ri(r, 2, 6); return ask(r, mode, { prompt: pick(r, [`${lb(a)} = ___ oz`, `A bag of oranges weighs ${lb(a)}. How many ounces is that?`]), hint: "$1\\ \\text{lb} = 16\\ \\text{oz}$", solution: `Each pound is $16$ ounces: $${a} \\times 16 = ${a * 16}$. So ${lb(a)} = ${oz(a * 16)}.` }, a * 16, [a * 10, a * 12, a + 16, a * 16 + 16], oz, { unit: "oz" }); }
  const a = ri(r, 1, 5), b = ri(r, 1, 15), v = a * 16 + b;
  if (k === 1) return ask(r, mode, {
    prompt: pick(r, [`${lboz(v)} = ___ oz`, `${who}'s puppy weighed ${lboz(v)} at birth. How many ounces is that?`]),
    hint: "Change the pounds to ounces, then add the extra ounces.",
    solution: `$${a}\\ \\text{lb} = ${a} \\times 16 = ${a * 16}$ oz. Then $${a * 16} + ${b} = ${v}$ oz.`,
  }, v, [a * 10 + b, a * 12 + b, a + b, v + 16], oz, { unit: "oz" });
  if (k === 2) return ask(r, mode, {
    prompt: `Write ${oz(v)} in pounds and ounces.`, hint: "How many groups of $16$ ounces are there?",
    solution: `$${a} \\times 16 = ${a * 16}$ and $${v} - ${a * 16} = ${b}$. So ${oz(v)} = ${lboz(v)}.`,
  }, v, [Math.floor(v / 10) * 16 + (v % 10), v + 16, v - 16 > 0 ? v - 16 : v + 32], lboz, { fields: ["lb", "oz", 16] });
  const c = a * 16 + pick(r, [-4, -2, 2, 4, 6]);
  const [p, q] = shuffle(r, [lb(a), oz(c)]), heavier = c > a * 16 ? oz(c) : lb(a);
  return choose(r, {
    prompt: `Which is heavier: ${p} or ${q}?`, hint: "Change pounds to ounces ($1$ lb = $16$ oz), then compare.",
    solution: `${lb(a)} = $${a * 16}$ oz. Compare $${a * 16}$ oz with $${c}$ oz: ${heavier} is heavier.`,
  }, heavier, [c > a * 16 ? lb(a) : oz(c), "They weigh the same."]);
});

const weightProblems = generator(3, (r, k, mode) => {
  const who = name(r);
  if (k === 0) {
    const n = ri(r, 3, 6), each = ri(r, 4, 9), t = n * each, fruit = pick(r, ["apples", "pears", "oranges", "potatoes", "onions", "peaches"]);
    return ask(r, mode, {
      prompt: `${who} buys ${n} ${fruit}. Each one weighs ${oz(each)}. How much do they weigh altogether? Give the answer in pounds and ounces.`,
      hint: "Find the total in ounces, then make pounds from groups of $16$ ounces.",
      solution: `$${n} \\times ${each} = ${t}$ oz. ${t >= 16 ? `$${t} = ${Math.floor(t / 16)} \\times 16 + ${t % 16}$, so that is ${lboz(t)}.` : `That is ${lboz(t)}.`}`,
    }, t, [Math.floor(t / 10) * 16 + (t % 10), t + 16, t - 4], lboz, { fields: ["lb", "oz", 16] });
  }
  if (k === 1) {
    const a = ri(r, 2, 4), used = ri(r, 5, 12 + 16 * (a - 2)), left = a * 16 - used, food = pick(r, ["flour", "rice", "sugar", "bird seed", "cheese", "pasta"]);
    return ask(r, mode, {
      prompt: `A bag holds ${lb(a)} of ${food}. ${who} uses ${oz(used)}. How many ounces of ${food} are left?`,
      hint: "Change the pounds to ounces first.",
      solution: `${lb(a)} = $${a} \\times 16 = ${a * 16}$ oz. Left: $${a * 16} - ${used} = ${left}$ oz.`,
    }, left, [a * 10 - used > 0 ? a * 10 - used : left + 10, a * 16 + used, left + 16], oz, { unit: "oz" });
  }
  const [p, q] = shuffle(r, ["dog", "cat", "rabbit", "goat", "lamb", "turkey"]), a = ri(r, 20, 60), d = ri(r, 5, a - 8), b = a - d, t = a + b;
  return ask(r, mode, {
    prompt: `${who}'s ${p} weighs ${lb(a)}. The ${q} weighs ${lb(d)} less than the ${p}. How much do the two animals weigh altogether?`,
    hint: "Find the lighter animal's weight first, then add.",
    solution: `The ${q}: $${a} - ${d} = ${b}$ lb. Together: $${a} + ${b} = ${t}$ lb. (${lb(b)} is only the ${q}.)`,
  }, t, [b, a + d, a + a + d, t + 10], lb, { unit: "lb" });
});

// ================================================================ C.3 Capacity
const readCup = generator(3, (r, k, mode) => {
  const max = 4, level = k === 1 ? ri(r, 0, 3) + 0.5 : ri(r, 1, 3), drink = pick(r, ["water", "milk", "juice", "broth", "lemonade", "apple cider"]);
  if (k === 2) return ask(r, mode, {
    prompt: `${name(r)} needs ${cup(4)} of ${drink} for a recipe. How many more cups must go into the measuring cup?`,
    image: cupPicture(max, level), hint: "Read the level first, then count up to $4$ cups.",
    solution: `The ${drink} is at ${cup(level)}. $4 - ${level} = ${4 - level}$, so ${cup(4 - level)} more.`,
  }, 4 - level, [level, 4 + level, 5 - level], cup, { unit: "cups" });
  return ask(r, mode, {
    prompt: `How much ${drink} is in the measuring cup?`, image: cupPicture(max, level),
    hint: "The long marks are whole cups; the short marks are half cups.",
    solution: `The top of the ${drink} is at the ${Number.isInteger(level) ? `$${level}$-cup mark` : `half-cup mark between $${Math.floor(level)}$ and $${Math.ceil(level)}$`}, so there is ${cup(level)}.`,
  }, level, [level + 0.5, level - 0.5, level + 1, level * 2].filter((x) => x > 0 && x !== level).map((x) => x), cup, { unit: "cups", step: 1, allowFrac: true });
});

// mc distractors may be halves (2½ c): ask() filters non-integers, so pass strings.
const CONV: [string, string, number, (v: number) => string, (v: number) => string][] = [
  ["gal", "qt", 4, gal, qt], ["qt", "pt", 2, qt, pt], ["pt", "c", 2, pt, cup], ["qt", "c", 4, qt, cup], ["gal", "pt", 8, gal, pt],
];
const capConvert = generator(CONV.length, (r, k, mode) => {
  const [big, small, per, fb, fs] = CONV[k], a = ri(r, 2, k === 4 ? 4 : 8), v = a * per;
  const chain = k === 3 ? `$1$ qt = $2$ pt and $1$ pt = $2$ c, so $1$ qt = $4$ c.` : k === 4 ? `$1$ gal = $4$ qt and $1$ qt = $2$ pt, so $1$ gal = $8$ pt.` : `$1\\ \\text{${big}} = ${per}\\ \\text{${small}}$.`;
  const wrongPer = [2, 4, 8, 16].filter((x) => x !== per);
  const what = pick(r, ["a pot of soup", "a jug of water", "a cooler of lemonade", "a bowl of punch", "a pitcher of milk", "a can of paint"]);
  return ask(r, mode, {
    prompt: pick(r, [`${fb(a)} = ___ ${small}`, `${cap(what)} holds ${fb(a)}. How many ${({ qt: "quarts", pt: "pints", c: "cups" } as Record<string, string>)[small]} is that?`]),
    hint: "$2$ cups = $1$ pint, $2$ pints = $1$ quart, $4$ quarts = $1$ gallon.",
    solution: `${chain} So ${fb(a)} = $${a} \\times ${per} = ${v}$ ${small}.`,
  }, v, [...wrongPer.map((x) => a * x), a + per], fs, { unit: small });
});

const CAPS: [string, "c" | "pt" | "qt" | "gal"][] = [
  ["a mug of hot cocoa", "c"], ["a glass of milk", "c"], ["a baby's bottle", "c"], ["a bowl of cereal", "c"],
  ["a small carton of cream", "pt"], ["a jar of jam", "pt"], ["a tub of ice cream", "pt"],
  ["a big carton of orange juice", "qt"], ["a pitcher of lemonade", "qt"], ["a pot for soup", "qt"],
  ["a bathtub", "gal"], ["a fish tank", "gal"], ["a car's gas tank", "gal"], ["a swimming pool", "gal"], ["a big bucket for washing a car", "gal"],
  ["a teacup", "c"], ["a watering can", "gal"], ["a thermos", "qt"], ["a bottle of salad dressing", "pt"], ["a cooking pot for pasta", "gal"],
];
const CAP_NAME = { c: "cups", pt: "pints", qt: "quarts", gal: "gallons" };
const capUnit = generator(CAPS.length, (r, k) => {
  const [thing, un] = CAPS[k], right = CAP_NAME[un];
  return choose(r, {
    prompt: pick(r, [`Which unit is best for measuring how much ${thing} holds?`, `What is the best unit to measure the capacity of ${thing}?`]),
    hint: "From smallest to largest: cup, pint, quart, gallon.",
    solution: `${cap(thing)} holds ${un === "c" ? "a small amount, so use cups" : un === "gal" ? "a lot of liquid, so use gallons" : un === "pt" ? "a little more than a cup — pints fit best" : "about as much as a big carton — quarts fit best"}.`,
  }, right, Object.values(CAP_NAME).filter((x) => x !== right));
});

const capProblems = generator(4, (r, k, mode) => {
  const who = name(r);
  if (k === 0) {
    const g = ri(r, 1, 3), q = 4 * g + pick(r, [-2, -1, 1, 2, 3]);
    const [p, s] = shuffle(r, [gal(g), qt(q)]), more = q > 4 * g ? qt(q) : gal(g);
    return choose(r, {
      prompt: `Which is more: ${p} or ${s}?`, hint: "$1$ gallon = $4$ quarts. Change gallons to quarts.",
      solution: `${gal(g)} = $${g} \\times 4 = ${4 * g}$ qt. Compare $${4 * g}$ qt with $${q}$ qt: ${more} is more.`,
    }, more, [q > 4 * g ? gal(g) : qt(q), "They are the same amount."]);
  }
  if (k === 1) {
    const need = ri(r, 2, 5), has = ri(r, 1, 2 * need - 1), more = 2 * need - has, drink = pick(r, ["milk", "juice", "broth", "cream", "water"]);
    return ask(r, mode, {
      prompt: `A recipe needs ${pt(need)} of ${drink}. ${who} has ${cup(has)}. How many more cups of ${drink} does ${who} need?`,
      hint: "$1$ pint = $2$ cups. Change pints to cups first.",
      solution: `${pt(need)} = $${need} \\times 2 = ${2 * need}$ c. More needed: $${2 * need} - ${has} = ${more}$, so ${cup(more)}.`,
    }, more, [need - has > 0 ? need - has : more + 2, 4 * need - has, more + 1], cup, { unit: "cups" });
  }
  if (k === 2) {
    const a = ri(r, 1, 3), b = ri(r, 1, 5), t = 4 * a + 2 * b;
    return ask(r, mode, {
      prompt: `${who} makes fruit punch with ${qt(a)} of juice and ${pt(b)} of sparkling water. How many cups of punch is that?`,
      hint: "Change both to cups: $1$ qt = $4$ c and $1$ pt = $2$ c.",
      solution: `${qt(a)} = $${a} \\times 4 = ${4 * a}$ c. ${pt(b)} = $${b} \\times 2 = ${2 * b}$ c. Together $${4 * a} + ${2 * b} = ${t}$ cups.`,
    }, t, [a + b, 2 * a + 2 * b, 4 * a + 4 * b, t + 2], cup, { unit: "cups" });
  }
  // thinking cap: fill a gallon with a pint jar
  const g = ri(r, 1, 3), used = ri(r, 1, 4 * g - 1), leftPt = 2 * (4 * g - used);
  return ask(r, mode, {
    prompt: `A fish tank holds ${gal(g)}. It already has ${qt(used)} of water. ${who} fills it the rest of the way with a pint jar. How many full pint jars does ${who} pour in?`,
    hint: "How many quarts are still missing? Then change quarts to pints.",
    solution: `${gal(g)} = $${4 * g}$ qt. Missing: $${4 * g} - ${used} = ${4 * g - used}$ qt. Each quart is $2$ pints: $${4 * g - used} \\times 2 = ${leftPt}$ pint jars.`,
  }, leftPt, [4 * g - used, 8 * g, leftPt + 2, 4 * (4 * g - used)], (v) => `$${v}$`, { unit: "jars" });
});

export const EX_CUSTOMARY: Chapter = {
  n: 0, key: "customary", title: "Customary Length, Weight and Capacity",
  question: "How do you measure and convert lengths, weights and capacities in inches, feet, yards, ounces, pounds, cups, pints, quarts and gallons?",
  lessons: [
    { id: "C.1", title: "Measuring Length", objective: "Measure with an inch ruler, choose in., ft, yd or mi, convert (1 ft = 12 in., 1 yd = 3 ft) and solve length problems.", sources: [ruler, lenUnit, lenConvert, lenProblems] },
    { id: "C.2", title: "Measuring Weight", objective: "Choose ounces or pounds, estimate weights, convert (1 lb = 16 oz) and solve weight problems.", sources: [weightUnit, weightConvert, weightProblems] },
    { id: "C.3", title: "Measuring Capacity", objective: "Read a measuring cup, choose c, pt, qt or gal, convert (2 c = 1 pt, 2 pt = 1 qt, 4 qt = 1 gal) and solve capacity problems.", sources: [readCup, capConvert, capUnit, capProblems] },
  ],
};
