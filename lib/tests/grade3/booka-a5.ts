// Grade 3, Book A, Chapter A5 — Using Bar Models: Addition and Subtraction.
// Part-whole and comparison bar models, one- and two-step word problems,
// reading and choosing bar models, and a Challenge lesson (sum and
// difference, making two amounts equal, chains of comparisons).
// Original problems; numbers, names, contexts and bar-model pictures are generated.
import { pick, ri, shuffle, type Rng } from "../../rng";
import { generator } from "../../suite";
import type { Chapter } from "./types";
import { N, Nt, M, ask, choose, names, barModelPicture } from "./pictures-booka1";
import { imgChoice } from "./svg";

const ITEMS = ["stickers", "stamps", "beads", "marbles", "shells", "cards", "books", "buttons", "seeds", "coins"];
const item = (r: Rng) => pick(r, ITEMS);

// ================================================================ A5.1 Part-whole
const findWhole = generator(4, (r, k, mode) => {
  const [p, q, s] = names(r, 3), thing = item(r), three = k >= 2;
  const xs = three ? [ri(r, 120, 2500), ri(r, 120, 2500), ri(r, 120, 2500)] : [ri(r, 300, 4800), ri(r, 300, 4800)];
  const who = three ? [p, q, s] : [p, q], total = xs.reduce((a, b) => a + b, 0);
  return ask(r, mode, {
    prompt: `${who.map((w, i) => `${w} has ${M(xs[i])} ${thing}.`).join(" ")} How many ${thing} do they have altogether?`,
    image: barModelPicture({ rows: [{ name: "", parts: xs.map((x) => ({ v: x, label: Nt(x) })) }], below: "?" }),
    hint: "In a part-whole model, the whole is the parts added together.",
    solution: `The parts are ${xs.map(M).join(", ")}. Whole $= ${xs.map(N).join(" + ")} = ${N(total)}$ ${thing}.`,
  }, total, [three ? xs[0] + xs[1] : Math.abs(xs[0] - xs[1]), total + 100, total - 10, total + 1000]);
});
const findPart = generator(4, (r, k, mode) => {
  const [p] = names(r, 1), thing = item(r), total = ri(r, 1200, 9600), part = ri(r, 200, total - 200), other = total - part;
  const ctx = k % 2 === 0
    ? `A box has ${M(total)} ${thing}. ${M(part)} of them are red and the rest are blue. How many are blue?`
    : `${p} has ${M(total)} ${thing}: some are new and ${M(part)} are old. How many are new?`;
  const known = k < 2 ? 0 : 1;
  const parts = known === 0 ? [{ v: part, label: Nt(part) }, { v: other, label: "?" }] : [{ v: other, label: "?" }, { v: part, label: Nt(part) }];
  return ask(r, mode, {
    prompt: ctx, image: barModelPicture({ rows: [{ name: "", parts }], below: Nt(total) }),
    hint: "To find a missing part, subtract the known part from the whole.",
    solution: `Missing part = whole − known part: $${N(total)} - ${N(part)} = ${N(other)}$.`,
  }, other, [total + part <= 99999 ? total + part : other + 100, other + 100, other - 10]);
});
const threeParts = generator(4, (r, k, mode) => {
  const a = ri(r, 150, 2000), b = ri(r, 150, 2000), c = ri(r, 150, 2000), total = a + b + c, miss = k % 3;
  const vals = [a, b, c], ans = vals[miss];
  const lab = ["Monday", "Tuesday", "Wednesday"];
  const thing = pick(r, ["tickets", "cans", "flyers", "visitors"]);
  return ask(r, mode, {
    prompt: `${M(total)} ${thing} were counted over three days. ${lab.map((d, i) => (i === miss ? "" : `On ${d} there were ${M(vals[i])}.`)).filter(Boolean).join(" ")} How many ${thing} were there on ${lab[miss]}?`,
    image: barModelPicture({ rows: [{ name: "", parts: vals.map((v, i) => ({ v, label: i === miss ? "?" : Nt(v) })) }], below: Nt(total) }),
    hint: "Subtract both known parts from the whole.",
    solution: `$${N(total)} - ${N(vals[(miss + 1) % 3])} - ${N(vals[(miss + 2) % 3])} = ${N(ans)}$.`,
  }, ans, [total - vals[(miss + 1) % 3], ans + 100, total, ans + 10]);
});

// ================================================================ A5.2 Comparison
const howManyMore = generator(4, (r, k, mode) => {
  const [p, q] = names(r, 2), thing = item(r), a = ri(r, 800, 9000), b = ri(r, 300, a - 120), d = a - b, fewer = k % 2 === 1;
  return ask(r, mode, {
    prompt: fewer ? `${p} has ${M(a)} ${thing}. ${q} has ${M(b)} ${thing}. How many fewer ${thing} does ${q} have than ${p}?` : `${p} has ${M(a)} ${thing}. ${q} has ${M(b)} ${thing}. How many more ${thing} does ${p} have than ${q}?`,
    image: barModelPicture({ rows: [{ name: p, parts: [{ v: a, label: Nt(a) }] }, { name: q, parts: [{ v: b, label: Nt(b) }] }], diff: { a: 0, b: 1, label: "?" } }),
    hint: "In a comparison model, the difference is the longer bar minus the shorter bar.",
    solution: `Difference $= ${N(a)} - ${N(b)} = ${N(d)}$. ${fewer ? `${q} has ${M(d)} fewer.` : `${p} has ${M(d)} more.`} (Adding gives ${M(a + b)}, which is how many they have together, not the difference.)`,
  }, d, [a + b, d + 100, d - 10]);
});
const findBigger = generator(4, (r, k, mode) => {
  const [p, q] = names(r, 2), thing = item(r), b = ri(r, 300, 6000), d = ri(r, 100, 9800 - b > 3000 ? 3000 : 9800 - b), a = b + d;
  const textMore = k % 2 === 0 ? `${p} has ${M(d)} more ${thing} than ${q}` : `${q} has ${M(d)} fewer ${thing} than ${p}`;
  return ask(r, mode, {
    prompt: `${q} has ${M(b)} ${thing}. ${textMore}. How many ${thing} does ${p} have?`,
    image: barModelPicture({ rows: [{ name: p, parts: [{ v: a, label: "?" }] }, { name: q, parts: [{ v: b, label: Nt(b) }] }], diff: { a: 0, b: 1, label: Nt(d) } }),
    hint: `${p}'s bar is ${q}'s bar and ${M(d)} more.`,
    solution: `${p} has more, so add: $${N(b)} + ${N(d)} = ${N(a)}$.${k % 2 ? ` ("Fewer" is about ${q}; ${p} still has the longer bar.)` : ""}`,
  }, a, [Math.abs(b - d), a + 100, a - 10]);
});
const findSmaller = generator(4, (r, k, mode) => {
  const [p, q] = names(r, 2), thing = item(r), a = ri(r, 1500, 9500), d = ri(r, 100, a - 300), b = a - d;
  const textLess = k % 2 === 0 ? `${q} has ${M(d)} fewer ${thing} than ${p}` : `${p} has ${M(d)} more ${thing} than ${q}`;
  return ask(r, mode, {
    prompt: `${p} has ${M(a)} ${thing}. ${textLess}. How many ${thing} does ${q} have?`,
    image: barModelPicture({ rows: [{ name: p, parts: [{ v: a, label: Nt(a) }] }, { name: q, parts: [{ v: b, label: "?" }] }], diff: { a: 0, b: 1, label: Nt(d) } }),
    hint: `${q}'s bar is ${M(d)} shorter than ${p}'s.`,
    solution: `${q} has fewer, so subtract: $${N(a)} - ${N(d)} = ${N(b)}$.${k % 2 ? ` ("More" is about ${p}; ${q} has the shorter bar.)` : ""}`,
  }, b, [a + d <= 99999 ? a + d : b + 100, b + 100, b - 10]);
});

// ================================================================ A5.3 Two-step problems
const moreThenTotal = generator(4, (r, k, mode) => {
  const [p, q] = names(r, 2), thing = item(r), fewer = k % 2 === 1;
  const a = ri(r, 800, 4000), d = ri(r, 100, fewer ? a - 200 : 1500), b = fewer ? a - d : a + d;
  return ask(r, mode, {
    prompt: `${p} has ${M(a)} ${thing}. ${q} has ${M(d)} ${fewer ? "fewer" : "more"} ${thing} than ${p}. How many ${thing} do they have in all?`,
    image: barModelPicture({ rows: [{ name: p, parts: [{ v: a, label: Nt(a) }] }, { name: q, parts: [{ v: b }] }], diff: { a: 0, b: 1, label: Nt(d) }, side: "?" }),
    hint: `Step 1: find how many ${q} has. Step 2: add.`,
    solution: `Step 1: ${q} has $${N(a)} ${fewer ? "-" : "+"} ${N(d)} = ${N(b)}$. Step 2: in all, $${N(a)} + ${N(b)} = ${N(a + b)}$. (${M(b)} is only ${q}'s ${thing}.)`,
  }, a + b, [b, a + d, fewer ? a + a + d : a - d + a, a + b + 100].filter((x) => x > 0));
});
const totalThenCompare = generator(4, (r, k, mode) => {
  const [p, q] = names(r, 2), thing = item(r), total = ri(r, 2000, 9800), a = ri(r, 300, Math.floor(total / 2) - 100), b = total - a, d = b - a;
  return ask(r, mode, {
    prompt: `${p} and ${q} have ${M(total)} ${thing} in all. ${p} has ${M(a)} ${thing}. How many ${k % 2 ? "fewer" : "more"} ${thing} does ${k % 2 ? p : q} have than ${k % 2 ? q : p}?`,
    image: barModelPicture({ rows: [{ name: p, parts: [{ v: a, label: Nt(a) }] }, { name: q, parts: [{ v: a }, { v: d, label: "?" }] }], side: Nt(total) }),
    hint: `Step 1: find how many ${q} has. Step 2: compare.`,
    solution: `Step 1: ${q} has $${N(total)} - ${N(a)} = ${N(b)}$. Step 2: $${N(b)} - ${N(a)} = ${N(d)}$. (${M(b)} is ${q}'s ${thing}, not the difference.)`,
  }, d, [b, total - d, d + 100, d - 10].filter((x) => x > 0));
});
const changeTwice = generator(4, (r, k, mode) => {
  const [p] = names(r, 1), start = ri(r, 1500, 6000), x = ri(r, 200, 1200), y = ri(r, 200, 1200);
  const forms: [string, number, string][] = [
    [`A library had ${M(start)} books. It lent out ${M(x)} books and then bought ${M(y)} new books. How many books does it have now?`, start - x + y, `$${N(start)} - ${N(x)} = ${N(start - x)}$, then $${N(start - x)} + ${N(y)} = ${N(start - x + y)}$.`],
    [`${p} had ${M(start)} points. ${p} won ${M(x)} more points, then spent ${M(y)} points. How many points does ${p} have now?`, start + x - y, `$${N(start)} + ${N(x)} = ${N(start + x)}$, then $${N(start + x)} - ${N(y)} = ${N(start + x - y)}$.`],
    [`A farm had ${M(start)} eggs. It sold ${M(x)} eggs in the morning and ${M(y)} eggs in the afternoon. How many eggs were left?`, start - x - y, `$${N(start)} - ${N(x)} - ${N(y)} = ${N(start - x - y)}$ (or take away $${N(x)} + ${N(y)} = ${N(x + y)}$ at once).`],
    [`A shop had some boxes. It sold ${M(x)} boxes and had ${M(start)} boxes left. The next day ${M(y)} more boxes arrived. How many boxes did the shop have at first?`, start + x, `At first = sold + left: $${N(x)} + ${N(start)} = ${N(start + x)}$. (The ${M(y)} boxes arrived later; they are not part of "at first".)`],
  ];
  const [prompt, ans, solution] = forms[k];
  return ask(r, mode, { prompt, solution, hint: "Do one step at a time." },
    ans, [start - x - y, start + x + y, start - x + y, ans + 100].filter((v) => v > 0));
});

// ================================================================ A5.4 Reading bar models
const whichSentence = generator(4, (r, k) => {
  const [p, q] = names(r, 2), a = ri(r, 800, 6000), b = ri(r, 200, a - 150);
  if (k === 0) return choose(r, {
    prompt: "Which number sentence finds the missing number in this bar model?",
    image: barModelPicture({ rows: [{ name: "", parts: [{ v: a, label: Nt(a) }, { v: b, label: Nt(b) }] }], below: "?" }),
    solution: `The two parts make the whole: $${N(a)} + ${N(b)} = \\;?$`,
  }, `$${N(a)} + ${N(b)} = \\;?$`, [`$${N(a)} - ${N(b)} = \\;?$`, `$? + ${N(b)} = ${N(a)}$`, `$${N(a)} + \\;? = ${N(b)}$`]);
  if (k === 1) return choose(r, {
    prompt: "Which number sentence finds the missing part in this bar model?",
    image: barModelPicture({ rows: [{ name: "", parts: [{ v: b, label: Nt(b) }, { v: a - b, label: "?" }] }], below: Nt(a) }),
    solution: `Whole minus the known part: $${N(a)} - ${N(b)} = \\;?$`,
  }, `$${N(a)} - ${N(b)} = \\;?$`, [`$${N(a)} + ${N(b)} = \\;?$`, `$${N(b)} - ${N(a)} = \\;?$`, `$${N(a)} + \\;? = ${N(b)}$`]);
  if (k === 2) return choose(r, {
    prompt: "Which number sentence finds the difference shown by ? in this bar model?",
    image: barModelPicture({ rows: [{ name: p, parts: [{ v: a, label: Nt(a) }] }, { name: q, parts: [{ v: b, label: Nt(b) }] }], diff: { a: 0, b: 1, label: "?" } }),
    solution: `The difference is the longer bar minus the shorter bar: $${N(a)} - ${N(b)} = \\;?$`,
  }, `$${N(a)} - ${N(b)} = \\;?$`, [`$${N(a)} + ${N(b)} = \\;?$`, `$${N(b)} - ${N(a)} = \\;?$`, `$? - ${N(b)} = ${N(a)}$`]);
  return choose(r, {
    prompt: `Which number sentence finds ${q}'s amount in this bar model?`,
    image: barModelPicture({ rows: [{ name: p, parts: [{ v: a, label: Nt(a) }] }, { name: q, parts: [{ v: a - b, label: "?" }] }], diff: { a: 0, b: 1, label: Nt(b) } }),
    solution: `${q}'s bar is ${M(b)} shorter than ${p}'s: $${N(a)} - ${N(b)} = \\;?$`,
  }, `$${N(a)} - ${N(b)} = \\;?$`, [`$${N(a)} + ${N(b)} = \\;?$`, `$${N(b)} - ${N(a)} = \\;?$`, `$${N(a)} + \\;? = ${N(b)}$`]);
});
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const whichModel = generator(4, (r, k) => {
  const [p, q] = names(r, 2), thing = item(r), a = ri(r, 900, 6000), b = ri(r, 200, a - 300);
  const partWhole = (labA: string, labB: string, whole: string) => barModelPicture({ rows: [{ name: "", parts: [{ v: a, label: labA }, { v: b, label: labB }] }], below: whole });
  const compare = (labA: string, labB: string, diff: string) => barModelPicture({ rows: [{ name: p, parts: [{ v: a, label: labA }] }, { name: q, parts: [{ v: b, label: labB }] }], diff: { a: 0, b: 1, label: diff } });
  const stories: [string, string, string[]][] = [
    [`${p} has ${Nt(a)} ${thing} and ${q} has ${Nt(b)} ${thing}. How many do they have altogether?`, partWhole(Nt(a), Nt(b), "?"), [compare(Nt(a), Nt(b), "?"), partWhole(Nt(a), "?", Nt(b)), compare("?", Nt(b), Nt(a))]],
    [`${p} has ${Nt(a)} ${thing} and ${q} has ${Nt(b)} ${thing}. How many more ${thing} does ${p} have?`, compare(Nt(a), Nt(b), "?"), [partWhole(Nt(a), Nt(b), "?"), compare("?", Nt(b), Nt(a)), partWhole(Nt(a), "?", Nt(b))]],
    [`There are ${Nt(a + b)} ${thing}. ${Nt(a)} are in a box and the rest are in a bag. How many are in the bag?`, partWhole(Nt(a), "?", Nt(a + b)), [partWhole(Nt(a), Nt(a + b), "?"), compare(Nt(a + b), Nt(a), "?"), compare(Nt(a), "?", Nt(a + b))]],
    [`${q} has ${Nt(b)} ${thing}. ${p} has ${Nt(a - b)} more than ${q}. How many does ${p} have?`, compare("?", Nt(b), Nt(a - b)), [compare(Nt(a - b), Nt(b), "?"), partWhole(Nt(b), Nt(a - b), "?"), compare(Nt(b), "?", Nt(a - b))]],
  ];
  const [story, right, wrong] = stories[k];
  // Wrong models drawn with the same numbers in the wrong places / the wrong kind of model.
  const choicesAll = shuffle(r, [right, ...wrong.filter((w, i, xs) => w !== right && xs.indexOf(w) === i)]);
  const idx = choicesAll.indexOf(right);
  return {
    html: true,
    prompt: `${esc(story)} Which bar model matches the story?`,
    choices: choicesAll.map((c, i) => imgChoice(c, `bar model ${i + 1}`)),
    answerIndex: idx,
    solution: k === 0 ? "The two amounts are parts; the question asks for the whole, so the model shows both parts and ? under the whole bar."
      : k === 1 ? "“How many more” compares two amounts: two bars, and ? on the difference."
        : k === 2 ? "The whole is known and one part is known: ? is the other part."
          : `${esc(p)} has more than ${esc(q)}: ${esc(p)}'s bar is longer by \\(${N(a - b)}\\), and ? is ${esc(p)}'s whole bar.`,
  };
});

// ================================================================ A5.C Challenge
const sumDiff = generator(4, (r, k, mode) => {
  const [p, q] = names(r, 2), thing = item(r), small = ri(r, 150, 3000), d = 2 * ri(r, 20, 600) + (r() < 0.5 ? 0 : 1), big = small + d, T = small + big;
  const askBig = k % 2 === 1, ans = askBig ? big : small;
  return ask(r, mode, {
    prompt: `${p} and ${q} have ${M(T)} ${thing} altogether. ${p} has ${M(d)} more ${thing} than ${q}. How many ${thing} does ${askBig ? p : q} have?`,
    image: barModelPicture({ rows: [{ name: p, parts: [{ v: small }, { v: d, label: Nt(d), fill: "#ffd1b3" }] }, { name: q, parts: [{ v: small }] }], side: Nt(T) }),
    hint: `Take away the extra ${M(d)} first. Then the two bars are the same length.`,
    solution: `Without ${p}'s extra ${M(d)}: $${N(T)} - ${N(d)} = ${N(2 * small)}$. That is two equal bars, so ${q} has half: ${M(small)} (since $${N(small)} + ${N(small)} = ${N(2 * small)}$).${askBig ? ` ${p} has $${N(small)} + ${N(d)} = ${N(big)}$.` : ""} Check: $${N(small)} + ${N(big)} = ${N(T)}$.`,
  }, ans, [T - d, askBig ? small : big, Math.floor(T / 2), ans + d].filter((x) => x !== ans));
});
const makeEqual = generator(4, (r, k, mode) => {
  const [p, q] = names(r, 2), thing = item(r), g = ri(r, 40, 900), y = ri(r, 200, 3000), x = y + 2 * g;
  if (k < 2) return ask(r, mode, {
    prompt: `${p} gives ${M(g)} ${thing} to ${q}. Now they have the same number of ${thing}. ${q} had ${M(y)} ${thing} at first. How many ${thing} did ${p} have at first?`,
    hint: `After the gift, ${q} has ${M(y)} + ${M(g)}. ${p} has the same, and before giving had ${M(g)} more than that.`,
    solution: `Now ${q} has $${N(y)} + ${N(g)} = ${N(y + g)}$, and so does ${p}. Before giving, ${p} had $${N(y + g)} + ${N(g)} = ${N(x)}$. (${p} had $2 \\times ${N(g)} = ${N(2 * g)}$ more than ${q} at first.)`,
  }, x, [y + g, y + 3 * g, x - 2 * g === y ? y + 2 * g + 100 : y, x - g]);
  return ask(r, mode, {
    prompt: `${p} has ${M(x)} ${thing} and ${q} has ${M(y)} ${thing}. How many ${thing} must ${p} give to ${q} so that they both have the same number?`,
    image: barModelPicture({ rows: [{ name: p, parts: [{ v: y }, { v: g, label: "?" }, { v: g, label: "?" }] }, { name: q, parts: [{ v: y, label: Nt(y) }] }] }),
    hint: "Find the difference. Giving moves an amount from one bar to the other, so give half of the difference.",
    solution: `The difference is $${N(x)} - ${N(y)} = ${N(x - y)}$. If ${p} gives ${M(g)}, ${p} has $${N(x - g)}$ and ${q} has $${N(y + g)}$: the same. So ${p} gives half of ${M(x - y)}, which is ${M(g)}. (Giving all ${M(x - y)} would make ${q} have more.)`,
  }, g, [x - y, g + 10, Math.floor((x + y) / 2)]);
});
const chain = generator(4, (r, k, mode) => {
  const [p, q, s] = names(r, 3), thing = item(r);
  if (k < 2) {
    const a = ri(r, 150, 1500), m = ri(r, 50, 900), b = a + m, c = a + b, total = a + b + c;
    return ask(r, mode, {
      prompt: `Box A has ${M(a)} ${thing}. Box B has ${M(m)} more ${thing} than Box A. Box C has as many ${thing} as Boxes A and B together. How many ${thing} are in all three boxes?`,
      image: barModelPicture({ rows: [{ name: "A", parts: [{ v: a, label: Nt(a) }] }, { name: "B", parts: [{ v: a }, { v: m, label: Nt(m), fill: "#ffd1b3" }] }, { name: "C", parts: [{ v: a }, { v: b }] }], side: "?" }),
      hint: "Find B, then C, then add all three.",
      solution: `B: $${N(a)} + ${N(m)} = ${N(b)}$. C: $${N(a)} + ${N(b)} = ${N(c)}$. All three: $${N(a)} + ${N(b)} + ${N(c)} = ${N(total)}$. (C is the same as A and B together, so the total is just $2 \\times ${N(c)}$.)`,
    }, total, [c, a + b + m, total - a, total + 100]);
  }
  const x = ri(r, 1500, 4000), d1 = ri(r, 100, 900), d2 = ri(r, 100, 900), b = x - d1, c = b - d2, total = x + b + c;
  return ask(r, mode, {
    prompt: `${p} has ${M(d1)} more ${thing} than ${q}. ${s} has ${M(d2)} fewer ${thing} than ${q}. ${p} has ${M(x)} ${thing}. How many ${thing} do the three children have in all?`,
    image: barModelPicture({ rows: [{ name: p, parts: [{ v: b }, { v: d1, label: Nt(d1), fill: "#ffd1b3" }] }, { name: q, parts: [{ v: b }] }, { name: s, parts: [{ v: c }] }], diff: { a: 1, b: 2, label: Nt(d2) } }),
    hint: `Find ${q}'s number first (it is ${M(d1)} less than ${p}'s), then ${s}'s.`,
    solution: `${q}: $${N(x)} - ${N(d1)} = ${N(b)}$. ${s}: $${N(b)} - ${N(d2)} = ${N(c)}$. In all: $${N(x)} + ${N(b)} + ${N(c)} = ${N(total)}$.`,
  }, total, [x + (x + d1) + (x + d1 + d2) <= 99999 ? 3 * x + 2 * d1 + d2 : total + 100, x + b + (b + d2), total - x, total + 100].filter((v) => v !== total));
});
export const A5: Chapter = {
  n: 0, key: "a5", title: "Using Bar Models: Addition and Subtraction", question: "How can bar models help you solve addition and subtraction problems?",
  lessons: [
    { id: "A5.1", title: "Part-Whole Bar Models", objective: "Use part-whole bar models to find a whole or a missing part.", sources: [findWhole, findPart, threeParts] },
    { id: "A5.2", title: "Comparison Bar Models", objective: "Use comparison bar models to find a difference or a larger or smaller amount.", sources: [howManyMore, findBigger, findSmaller] },
    { id: "A5.3", title: "Two-Step Word Problems", objective: "Solve two-step problems with bar models.", sources: [moreThenTotal, totalThenCompare, changeTwice] },
    { id: "A5.4", title: "Reading Bar Models", objective: "Match stories, bar models and number sentences.", sources: [whichSentence, whichModel] },
    { id: "A5.C", title: "Challenge", objective: "Reason with sums and differences, making amounts equal, and chains of comparisons.", sources: [sumDiff, makeEqual, chain] },
  ],
};
