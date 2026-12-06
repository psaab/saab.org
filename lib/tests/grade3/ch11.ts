// Grade 3 Chapter 11 — Graphs and Line Plots ("How can you organize data?").
// Original problems written to each lesson's objective; data, names,
// contexts and pictures are generated (pictures-ch11.ts).
import { ri, pick, shuffle, sampleIdx, type Rng } from "../../rng";
import type { Problem } from "../../problem";
import { generator, type AnswerMode } from "../../suite";
import type { Chapter } from "./types";
import { imgChoice } from "./svg";
import { pictureGraph, barGraph, rulerPicture, linePlot, mixPlain, SYMBOL_CHAR, SYMBOL_NAME, type Sym, type Thing } from "./pictures-ch11";

// ---------------------------------------------------------------- helpers
type Ans = Partial<Problem>;
const NAMES = ["Ava", "Ben", "Carmen", "Dev", "Ella", "Felix", "Grace", "Hugo", "Isla", "Jamal", "Kira", "Luis", "Mina", "Nate", "Olive", "Pablo", "Rin", "Sofia", "Tomas", "Yara"];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const SYMS: Sym[] = ["circle", "star", "square"];

/** 3–5 distinct choices: the answer, then distractors in order of preference, shuffled. */
function choices(r: Rng, answer: string, distractors: string[], max = 4): Ans {
  const seen = new Set([answer]), list = [answer];
  for (const d of distractors) if (!seen.has(d) && list.length < max) { seen.add(d); list.push(d); }
  if (list.length < 3) throw new Error(`too few choices for ${answer}`);
  const c = shuffle(r, list);
  return { choices: c, answerIndex: c.indexOf(answer) };
}
/** 2.75 -> "2\frac{3}{4}" (LaTeX, quarters only). */
export function mixTex(x: number): string {
  const w = Math.floor(x + 1e-9), q = Math.round((x - w) * 4), f = ["", "\\frac{1}{4}", "\\frac{1}{2}", "\\frac{3}{4}"][q];
  return w === 0 && q ? f : `${w}${f}`;
}
/** A number answer: typed (fractions like "2 1/2" accepted) or chosen; `show` formats a value for the choices. */
function numAns(r: Rng, mode: AnswerMode, x: number, wrong: number[], o: { unit?: string; show?: (v: number) => string; mcOriginal?: boolean; step?: number } = {}): Ans {
  const show = o.show ?? ((v: number) => String(v)), step = o.step ?? 1;
  if (mode === "mc" || (mode === "original" && o.mcOriginal)) {
    // a whole-number answer gets whole-number distractors (no "2.5 votes")
    const ok = [...wrong, x + step, x - step, x + 2 * step, x + 3 * step, x + 1, x + 2].filter((v) => v > 0 && Math.abs(v - x) > 1e-9 && (!Number.isInteger(x) || Number.isInteger(v)));
    return choices(r, show(x), ok.map(show));
  }
  const frac = !Number.isInteger(x);
  return { answer: x, tolerance: frac ? 0.001 : 0, unit: o.unit, answerLabel: o.show ? show(x) : undefined, placeholder: frac ? "like 2 1/2" : "a number" };
}
const money = (v: number) => `\\$${v}`;
const T$ = (x: number) => `$${mixTex(x)}$`;

// ---------------------------------------------------------------- data contexts
interface Ctx {
  title: string; cats: string[]; ordered?: boolean; unit: string; what: string;
  q: (c: string) => string; // "did Apple get", "were collected on Monday"
  price?: { item: string; made: (c: string) => string };
}
const CTX: Ctx[] = [
  { title: "Favorite Fruit", cats: ["Apple", "Banana", "Grape", "Mango", "Pear", "Peach"], unit: "votes", what: "fruit", q: (c) => `did ${c} get` },
  { title: "Books Read in May", cats: ["Ava", "Ben", "Kira", "Luis", "Mina", "Omar"], unit: "books", what: "child", q: (c) => `did ${c} read` },
  { title: "Cans Collected", cats: DAYS, ordered: true, unit: "cans", what: "day", q: (c) => `were collected on ${c}` },
  { title: "Favorite Sport", cats: ["Soccer", "Swimming", "Tennis", "Biking", "Hockey"], unit: "votes", what: "sport", q: (c) => `did ${c} get` },
  { title: "Stickers Collected", cats: ["Dev", "Ella", "Hugo", "Isla", "Rin", "Yara"], unit: "stickers", what: "child", q: (c) => `did ${c} collect` },
  { title: "Tickets Sold", cats: DAYS, ordered: true, unit: "tickets", what: "day", q: (c) => `were sold on ${c}`, price: { item: "ticket", made: (c) => `from tickets sold on ${c}` } },
  { title: "Cookie Boxes Sold", cats: ["Class A", "Class B", "Class C", "Class D", "Class E"], ordered: true, unit: "boxes", what: "class", q: (c) => `did ${c} sell`, price: { item: "box of cookies", made: (c) => `by ${c}` } },
  { title: "Cups of Lemonade Sold", cats: DAYS, ordered: true, unit: "cups", what: "day", q: (c) => `were sold on ${c}`, price: { item: "cup of lemonade", made: (c) => `from cups sold on ${c}` } },
];
const short = (c: string) => (DAYS.includes(c) ? c.slice(0, 3) : c);
/** n categories of a context (days keep their order). */
function catsOf(r: Rng, ctx: Ctx, n: number): string[] {
  if (ctx.ordered) { const s = ri(r, 0, ctx.cats.length - n); return ctx.cats.slice(s, s + n); }
  return shuffle(r, ctx.cats).slice(0, n);
}
/** n different counts 1..max (in symbols or grid spaces); with `halves`, some get an extra half. */
function counts(r: Rng, n: number, halves: boolean, max = 8): number[] {
  return sampleIdx(r, max, n).map((i) => i + 1 + (halves && r() < 0.35 ? 0.5 : 0));
}
interface Data { ctx: Ctx; cats: string[]; counts: number[]; values: number[]; scale: number }
function data(r: Rng, scale: number, o: { halves?: boolean; n?: number; ctx?: Ctx; max?: number } = {}): Data {
  const ctx = o.ctx ?? pick(r, CTX), n = o.n ?? ri(r, 4, 5), cats = catsOf(r, ctx, n);
  const c = counts(r, n, !!o.halves && scale !== 5, o.max);
  return { ctx, cats, counts: c, values: c.map((x) => x * scale), scale };
}
const pg = (d: Data, sym: Sym, unknown?: number) => pictureGraph({ title: d.ctx.title, cats: d.cats, counts: d.counts, scale: d.scale, sym, unit: d.ctx.unit, unknown });
const bg = (d: Data, horizontal: boolean, small = false, values = d.values) =>
  barGraph({ title: d.ctx.title, cats: d.cats.map(short), values, scale: d.scale, valueLabel: `Number of ${d.ctx.unit}`, horizontal, small });
const bars = (d: Data) => d.cats.map((c, i) => `${c}: ${d.values[i]}`).join(", ");
/** How a row of symbols is read: "3½ ★ → 3 × 10 + 5 = 35". */
function readRow(d: Data, i: number, ch: string): string {
  const c = d.counts[i], w = Math.floor(c), half = c > w, s = d.scale;
  return `${d.cats[i]} has ${w}${half ? " and a half" : ""} ${ch}. ${w} whole ${ch} stand for $${w} \\times ${s} = ${w * s}$.${half ? ` Half a ${ch} stands for half of ${s}, which is ${s / 2}. So ${d.cats[i]} has $${w * s} + ${s / 2} = ${d.values[i]}$.` : ""}`;
}

// ================================================================ 11.1 Picture graphs with scales
/** Read one row of a picture graph. */
const pgRead = generator(3, (r, k, mode) => {
  const s = [2, 5, 10][k], d = data(r, s, { halves: true }), sym = pick(r, SYMS), i = ri(r, 0, d.cats.length - 1), ch = SYMBOL_CHAR[sym];
  if (s !== 5 && d.counts[i] % 1 === 0 && r() < 0.5) { d.counts[i] += 0.5; d.values[i] = d.counts[i] * s; }
  const c = d.counts[i], v = d.values[i];
  return {
    prompt: `Look at the picture graph. How many ${d.ctx.unit} ${d.ctx.q(d.cats[i])}?`,
    image: pg(d, sym), hint: `Check the key: each ${ch} stands for ${s}, not 1.`,
    solution: `Each ${ch} stands for ${s} ${d.ctx.unit}.\n${readRow(d, i, ch)}\nThe answer is ${v}.${c % 1 ? "" : ` (${Math.ceil(c)} is the number of ${SYMBOL_NAME[sym]}s, not the number of ${d.ctx.unit}.)`}`,
    ...numAns(r, mode, v, [Math.ceil(c), Math.ceil(c) * s, v + s, v - s], { step: s / 2 }),
  };
});

/** How many symbols to draw for a value. */
const pgDraw = generator(3, (r, k, mode) => {
  const s = [2, 5, 10][k], ctx = pick(r, CTX), name = pick(r, NAMES), sym = pick(r, SYMS), ch = SYMBOL_CHAR[sym];
  const c = ri(r, 2, 9) + (s !== 5 && r() < 0.5 ? 0.5 : 0), v = c * s, w = Math.floor(c);
  const show = (x: number) => `$${mixTex(x)}$`;
  const other = s === 10 ? v / 5 : s === 2 ? -1 : v / 10;
  return {
    prompt: `${name} is making a picture graph of ${ctx.title.toLowerCase().replace(" may", " May")}. Each ${ch} stands for ${s} ${ctx.unit}. How many ${ch} should ${name} draw for ${v} ${ctx.unit}?`,
    hint: `Count by ${s}s. Half a ${ch} shows half of ${s}.`,
    solution: `Count by ${s}s: ${Array.from({ length: w }, (_, j) => (j + 1) * s).join(", ")}. That is ${w} ${ch} for ${w * s} ${ctx.unit}.${c % 1 ? `\n${v} is ${s / 2} more than ${w * s}, and ${s / 2} is half of ${s}, so draw half a ${ch} more.` : ""}\n${name} should draw ${mixPlain(c)} ${ch}. ($${v} \\div ${s} = ${mixTex(c)}$; drawing ${v} ${ch} would forget the key.)`,
    ...numAns(r, mode, c, [v, Math.ceil(c + 0.01), Number.isInteger(other) ? other : c + 1, c - 1], { show, step: 0.5 }),
  };
});

/** More / fewer / in all from a picture graph. */
const pgCompare = generator(3, (r, k, mode) => {
  const s = pick(r, [2, 5, 10]), d = data(r, s, { halves: true }), sym = pick(r, SYMS), ch = SYMBOL_CHAR[sym];
  const [i, j] = sampleIdx(r, d.cats.length, 2), [a, b] = d.values[i] > d.values[j] ? [i, j] : [j, i];
  const reads = (xs: number[]) => xs.map((x) => readRow(d, x, ch)).join("\n");
  const image = pg(d, sym), hint = `First find each number with the key: each ${ch} = ${s}.`;
  if (k === 0) {
    const ans = d.values[a] - d.values[b];
    return {
      prompt: `Look at the picture graph. How many more ${d.ctx.unit} ${d.ctx.q(d.cats[a])} than ${d.cats[b]}?`, image, hint,
      solution: `${reads([a, b])}\n$${d.values[a]} - ${d.values[b]} = ${ans}$ more.\n(Or: ${d.cats[a]} has ${mixPlain(d.counts[a] - d.counts[b])} more ${ch}, and $${mixTex(d.counts[a] - d.counts[b])} \\times ${s} = ${ans}$.)`,
      ...numAns(r, mode, ans, [d.counts[a] - d.counts[b], d.values[a] + d.values[b], ans + s, ans - s], { step: s }),
    };
  }
  if (k === 1) {
    const ans = d.values[a] + d.values[b];
    return {
      prompt: `Look at the picture graph. How many ${d.ctx.unit} ${d.ctx.q(`${d.cats[b]} and ${d.cats[a]}`)} together?`, image, hint,
      solution: `${reads([b, a])}\n$${d.values[b]} + ${d.values[a]} = ${ans}$.`,
      ...numAns(r, mode, ans, [d.counts[a] + d.counts[b], d.values[a] - d.values[b], ans + s, ans - s], { step: s }),
    };
  }
  const ans = d.values.reduce((x, y) => x + y, 0), syms = d.counts.reduce((x, y) => x + y, 0);
  return {
    prompt: `Look at the picture graph. How many ${d.ctx.unit} are shown in all?`, image, hint: `Count all the ${ch} first, then use the key.`,
    solution: `There are ${mixPlain(syms)} ${ch} in all (${d.counts.map(mixPlain).join(" + ")}).\nEach ${ch} stands for ${s}, so the total is $${mixTex(syms)} \\times ${s} = ${ans}$.\n(Or add the rows: ${d.values.join(" + ")} = ${ans}.)`,
    ...numAns(r, mode, ans, [syms, ans + s, ans - s, ans + 2 * s], { step: s }),
  };
});

/** Put on your thinking cap: the missing row. */
const pgMissing = generator(2, (r, k, mode) => {
  const s = pick(r, [2, 5, 10]), d = data(r, s, { halves: true }), sym = pick(r, SYMS), ch = SYMBOL_CHAR[sym], n = d.cats.length;
  const i = ri(r, 0, n - 1), c = d.counts[i], v = d.values[i], show = (x: number) => `$${mixTex(x)}$`;
  if (k === 0) {
    const total = d.values.reduce((x, y) => x + y, 0), rest = total - v;
    return {
      prompt: `In all, ${total} ${d.ctx.unit} are shown in this picture graph, but the row for ${d.cats[i]} is not drawn yet. How many ${ch} should be drawn for ${d.cats[i]}?`,
      image: pg(d, sym, i), hint: "Find the total of the rows you can see. What is missing to make the whole total?",
      solution: `The other rows show ${d.values.filter((_, x) => x !== i).join(" + ")} = ${rest} ${d.ctx.unit}.\n${d.cats[i]} has $${total} - ${rest} = ${v}$ ${d.ctx.unit}.\nEach ${ch} stands for ${s}: $${v} \\div ${s} = ${mixTex(c)}$, so draw ${mixPlain(c)} ${ch}.`,
      ...numAns(r, mode, c, [v, c + 1, c - 0.5, c + 0.5], { show, step: 0.5 }),
    };
  }
  const j = pick(r, Array.from({ length: n }, (_, x) => x).filter((x) => x !== i)), diff = Math.abs(v - d.values[j]), more = v > d.values[j];
  return {
    prompt: `${d.cats[i]} has ${diff} ${more ? "more" : "fewer"} ${d.ctx.unit} than ${d.cats[j]}, but its row is not drawn yet. How many ${ch} should be drawn for ${d.cats[i]}?`,
    image: pg(d, sym, i), hint: `First find the number for ${d.cats[j]} with the key.`,
    solution: `${readRow(d, j, ch)}\n${d.cats[i]} has $${d.values[j]} ${more ? "+" : "-"} ${diff} = ${v}$ ${d.ctx.unit}.\n$${v} \\div ${s} = ${mixTex(c)}$, so draw ${mixPlain(c)} ${ch}.`,
    ...numAns(r, mode, c, [v, more ? d.counts[j] - diff / s : d.counts[j] + diff / s, c + 1, c - 0.5, c + 0.5], { show, step: 0.5 }),
  };
});

// ================================================================ 11.2 Bar graphs with scales
/** Read a bar that ends halfway between grid lines. */
const barBetween = generator(4, (r, k, mode) => {
  const s = k % 2 ? 10 : 2, hor = k >= 2, d = data(r, s, { halves: true }), i = ri(r, 0, d.cats.length - 1);
  if (d.counts[i] % 1 === 0) { d.counts[i] += 0.5; d.values[i] = d.counts[i] * s; }
  const v = d.values[i], lo = v - s / 2, hi = v + s / 2, spaces = Math.floor(d.counts[i]);
  return {
    prompt: `Look at the bar graph. How many ${d.ctx.unit} ${d.ctx.q(d.cats[i])}?`,
    image: bg(d, hor), hint: `The grid lines go up by ${s}. Where does the bar end?`,
    solution: `The grid lines are ${s} apart. The bar for ${short(d.cats[i])} ends halfway between ${lo} and ${hi}.\nHalfway between ${lo} and ${hi} is ${v} (half of ${s} is ${s / 2}, and $${lo} + ${s / 2} = ${v}$).\nThe answer is ${v}.${spaces > 2 ? ` (Counting the grid spaces gives ${spaces}½, but each space stands for ${s}, not 1.)` : ""}`,
    ...numAns(r, mode, v, [lo, hi, spaces, v + s], { step: s }),
  };
});

/** Which bar graph shows the table? (picture choices) */
const barMatch = generator(3, (r, k) => {
  const s = [2, 5, 10][k], d = data(r, s, { halves: k !== 1, n: 4, max: 7 }), hor = r() < 0.4, n = d.cats.length;
  const [a, b] = sampleIdx(r, n, 2), [up, dn] = sampleIdx(r, n, 2);
  const swap = [...d.values]; [swap[a], swap[b]] = [swap[b], swap[a]];
  const high = d.values.map((v, i) => (i === up ? v + s : v));
  const low = d.values.map((v, i) => (i === dn ? (v > s ? v - s : v + 2 * s) : v));
  const pic = (vals: number[]) => imgChoice(bg(d, hor, true, vals), "a bar graph");
  return {
    html: true,
    prompt: `${pick(r, NAMES)} made this table of <b>${d.ctx.title.toLowerCase().replace(" may", " May")}</b>:<br>${bars(d)}.<br>Which bar graph shows the same data?`,
    ...choices(r, pic(d.values), [pic(swap), pic(high), pic(low)]),
    hint: `Check every bar. The grid lines go up by ${s}.`,
    solution: `In the right graph the bars end at ${d.values.join(", ")} for ${d.cats.map(short).join(", ")}. A bar that ends halfway between two grid lines shows the number halfway between them.<br>The other graphs each have a mistake: ${short(d.cats[a])} and ${short(d.cats[b])} swapped, ${short(d.cats[up])} one grid line too high, or ${short(d.cats[dn])} drawn the wrong length.`,
  };
});

/** Where does the bar end? (between which grid lines) */
const barWhere = generator(2, (r, k, mode) => {
  const s = k ? 10 : 5, q = ri(r, 1, 8), v = q * s + ri(r, 1, s - 1), lo = q * s, hi = lo + s, ctx = pick(r, CTX), c = pick(r, ctx.cats), name = pick(r, NAMES);
  const closer = v - lo < hi - v ? lo : v - lo > hi - v ? hi : "neither (it is exactly halfway)";
  const intro = `${name} is drawing a bar graph of ${ctx.title.toLowerCase().replace(" may", " May")} with a scale of ${s}: the grid lines are at 0, ${s}, ${2 * s}, ${3 * s}, and so on. ${c} has ${v} ${ctx.unit}.`;
  const solution = `$${lo} < ${v} < ${hi}$, so the bar for ${c} ends between the ${lo} line and the ${hi} line${typeof closer === "number" ? `, closer to ${closer}` : ", exactly halfway"}.\n(${q} and ${q + 1} count grid lines, but the lines are labelled ${lo} and ${hi}.)`;
  if (mode === "typed") return { prompt: `${intro} The bar will end between two grid lines. What number is on the lower of the two lines?`, hint: `Count by ${s}s until you pass ${v}.`, solution, answer: lo, tolerance: 0, placeholder: "a number" };
  const btw = (x: number, y: number) => `between ${x} and ${y}`;
  return {
    prompt: `${intro} Where will the bar for ${c} end?`, hint: `Count by ${s}s until you pass ${v}.`, solution,
    ...choices(r, btw(lo, hi), [btw(q, q + 1), btw(hi, hi + s), lo > s ? btw(lo - s, lo) : `exactly on the ${lo} line`]),
  };
});

/** From a picture graph to a bar graph. */
const pgToBar = generator(3, (r, k, mode) => {
  const sp = [2, 5, 10][k], sb = pick(r, [2, 5, 10].filter((x) => x !== sp)), d = data(r, sp, { halves: true }), sym = pick(r, SYMS), ch = SYMBOL_CHAR[sym];
  const i = ri(r, 0, d.cats.length - 1), v = d.values[i], name = pick(r, NAMES);
  return {
    prompt: `${name} is turning this picture graph into a bar graph with a scale of ${sb}. At what number should the bar for ${d.cats[i]} end?`,
    image: pg(d, sym), hint: "The bar shows the same number as the row of the picture graph.",
    solution: `${readRow(d, i, ch)}\nThe bar must show the same number, ${v}. The scale of ${sb} only tells how far apart the grid lines are; it does not change the number.${d.counts[i] * sb !== v ? ` (${mixPlain(d.counts[i])} × ${sb} = ${d.counts[i] * sb} would use the wrong key.)` : ""}`,
    ...numAns(r, mode, v, [d.counts[i] * sb, Math.ceil(d.counts[i]), v + sp, v - sp], { step: sp }),
  };
});

// ================================================================ 11.3 Reading and interpreting bar graphs
function barData(r: Rng, o: { ctx?: Ctx } = {}) {
  const s = pick(r, [2, 5, 10]), d = data(r, s, { halves: true, ctx: o.ctx }), hor = r() < 0.5;
  return { d, s, hor, image: bg(d, hor) };
}
/** Most / least. */
const barMost = generator(2, (r, k) => {
  const { d, s, image } = barData(r), most = k === 0, v = most ? Math.max(...d.values) : Math.min(...d.values), i = d.values.indexOf(v);
  return {
    prompt: `Look at the bar graph. Which ${d.ctx.what} had the ${most ? "most" : "fewest"} ${d.ctx.unit}?`, image,
    ...choices(r, d.cats[i], d.cats, 5),
    hint: `Look for the ${most ? "longest" : "shortest"} bar.`,
    solution: `The ${most ? "longest" : "shortest"} bar is ${d.cats[i]}'s. It ends at ${v} (the grid lines go up by ${s}).\nThe bars show ${bars(d)}, and ${v} is the ${most ? "greatest" : "least"}.`,
  };
});

/** How many more / fewer. */
const barDiff = generator(2, (r, k, mode) => {
  const { d, s, image } = barData(r), [x, y] = sampleIdx(r, d.cats.length, 2), [a, b] = d.values[x] > d.values[y] ? [x, y] : [y, x];
  const ans = d.values[a] - d.values[b], va = d.values[a], vb = d.values[b];
  const prompt = k === 0 ? `Look at the bar graph. How many more ${d.ctx.unit} ${d.ctx.q(d.cats[a])} than ${d.cats[b]}?` : `Look at the bar graph. How many fewer ${d.ctx.unit} ${d.ctx.q(d.cats[b])} than ${d.cats[a]}?`;
  return {
    prompt, image, hint: `Read both bars (grid lines go up by ${s}), then subtract.`,
    solution: `${short(d.cats[a])}: ${va}. ${short(d.cats[b])}: ${vb}.\n$${va} - ${vb} = ${ans}$.\nSo ${d.cats[b]} has ${ans} fewer than ${d.cats[a]} (and ${d.cats[a]} has ${ans} more).`,
    ...numAns(r, mode, ans, [va + vb, d.counts[a] - d.counts[b], ans + s, ans - s], { step: s }),
  };
});

/** Totals. */
const barTotal = generator(2, (r, k, mode) => {
  const { d, s, image } = barData(r);
  if (k === 0) {
    const ans = d.values.reduce((x, y) => x + y, 0);
    return {
      prompt: `Look at the bar graph. How many ${d.ctx.unit} are shown in all?`, image, hint: "Read every bar, then add.",
      solution: `The bars show ${bars(d)}.\n$${d.values.join(" + ")} = ${ans}$.`,
      ...numAns(r, mode, ans, [ans - d.values[0], ans + s, ans - s, d.counts.reduce((x, y) => x + y, 0)], { step: s }),
    };
  }
  const [a, b] = sampleIdx(r, d.cats.length, 2).sort((x, y) => x - y), ans = d.values[a] + d.values[b];
  return {
    prompt: `Look at the bar graph. How many ${d.ctx.unit} ${d.ctx.q(`${d.cats[a]} and ${d.cats[b]}`)} altogether?`, image, hint: "Read both bars, then add.",
    solution: `${short(d.cats[a])}: ${d.values[a]}. ${short(d.cats[b])}: ${d.values[b]}.\n$${d.values[a]} + ${d.values[b]} = ${ans}$.`,
    ...numAns(r, mode, ans, [Math.abs(d.values[a] - d.values[b]), ans + s, ans - s, d.counts[a] + d.counts[b]], { step: s }),
  };
});

/** Two steps: money. */
const barMoney = generator(2, (r, k, mode) => {
  const ctx = pick(r, CTX.filter((c) => c.price)), { d, image } = barData(r, { ctx }), price = ri(r, 2, 5), P = ctx.price!;
  const [x, y] = sampleIdx(r, d.cats.length, 2), [a, b] = d.values[x] > d.values[y] ? [x, y] : [y, x], va = d.values[a], vb = d.values[b];
  if (k === 0) {
    const ans = va * price;
    return {
      prompt: `Each ${P.item} costs \\$${price}. Look at the bar graph. How much money was made ${P.made(d.cats[a])}?`, image,
      hint: `First read the bar, then multiply by \\$${price}.`,
      solution: `The bar shows ${va} ${ctx.unit} for ${d.cats[a]}.\nEach costs \\$${price}: $${va} \\times ${price} = ${ans}$.\nSo \\$${ans} was made.`,
      ...numAns(r, mode, ans, [va, va + price, ans + price * d.scale, ans - price * d.scale], { show: money, step: price }),
    };
  }
  const ans = (va - vb) * price;
  return {
    prompt: `Each ${P.item} costs \\$${price}. Look at the bar graph. How much more money was made ${P.made(d.cats[a])} than ${P.made(d.cats[b])}?`, image,
    hint: "Find how many more were sold first. Then find the money.",
    solution: `${short(d.cats[a])}: ${va}. ${short(d.cats[b])}: ${vb}. That is $${va} - ${vb} = ${va - vb}$ more.\n$${va - vb} \\times ${price} = ${ans}$, so \\$${ans} more was made.\n(Or: $${va} \\times ${price} = ${va * price}$ and $${vb} \\times ${price} = ${vb * price}$; $${va * price} - ${vb * price} = ${ans}$.)`,
    ...numAns(r, mode, ans, [va - vb, (va + vb) * price, ans + price, ans - price], { show: money, step: price }),
  };
});

/** Put on your thinking cap. */
const barThink = generator(2, (r, k, mode) => {
  const { d, s, image } = barData(r);
  if (k === 0) {
    const goal = Math.ceil((d.values.reduce((x, y) => x + y, 0) + 5) / 10) * 10 + 10 * ri(r, 0, 3), total = d.values.reduce((x, y) => x + y, 0), ans = goal - total;
    return {
      prompt: `The goal was ${goal} ${d.ctx.unit} in all. Look at the bar graph. How many more ${d.ctx.unit} are needed to reach the goal?`, image,
      hint: "Find the total shown on the graph first.",
      solution: `The bars show ${bars(d)}.\nTotal: $${d.values.join(" + ")} = ${total}$.\nStill needed: $${goal} - ${total} = ${ans}$.`,
      ...numAns(r, mode, ans, [total, ans + s, ans - s, goal - Math.max(...d.values)], { step: s }),
    };
  }
  const idx = d.values.map((_, i) => i).sort((x, y) => d.values[x] - d.values[y]), [lo1, lo2] = idx, top = idx[idx.length - 1];
  const sum = d.values[lo1] + d.values[lo2], ans = Math.abs(d.values[top] - sum), more = d.values[top] >= sum;
  const ask = more ? `How many more ${d.ctx.unit} ${d.ctx.q(d.cats[top])} than ${d.cats[lo1]} and ${d.cats[lo2]} together?` : `How many fewer ${d.ctx.unit} ${d.ctx.q(d.cats[top])} than ${d.cats[lo1]} and ${d.cats[lo2]} together?`;
  return {
    prompt: `Look at the bar graph. ${ask}`, image, hint: "Two steps: add the two smaller bars, then compare with the longest bar.",
    solution: `${short(d.cats[lo1])} and ${short(d.cats[lo2])} together: $${d.values[lo1]} + ${d.values[lo2]} = ${sum}$.\n${short(d.cats[top])}: ${d.values[top]}.\n${more ? `$${d.values[top]} - ${sum} = ${ans}$` : `$${sum} - ${d.values[top]} = ${ans}$`}.`,
    ...numAns(r, mode, ans, [d.values[top] - d.values[lo1], sum, ans + s, ans - s], { step: s }),
  };
});

// ================================================================ 11.4 Line plots
const THINGS: Thing[] = ["pencil", "crayon", "ribbon", "line segment", "straw"];
/** Measure with a ruler to the nearest ½ or ¼ inch (k ≥ 2: the object does not start at 0). */
const measure = generator(4, (r, k, mode) => {
  const parts = k % 2 ? 4 : 2, unit = 1 / parts, start = k >= 2 ? ri(r, 1, 2) : 0, thing = pick(r, THINGS);
  const T = unit * ri(r, Math.ceil(1.25 / unit), Math.floor((5.75 - start) / unit));
  const off = (parts === 2 ? 0.07 + 0.09 * r() : 0.035 + 0.05 * r()) * (r() < 0.5 ? -1 : 1), L = T + off, end = start + L;
  const near = start + T, other = near + (off > 0 ? unit : -unit), [a, b] = off > 0 ? [near, other] : [other, near];
  const word = parts === 2 ? "half" : "quarter", show = (x: number) => `$${mixTex(x)}$ in.`;
  return {
    prompt: `Measure the ${thing} to the nearest ${word} inch. How long is it?`,
    image: rulerPicture({ start, len: L, parts, thing }),
    hint: start ? "Look where the " + thing + " starts. Is it at 0?" : `Which ${word}-inch mark is the end closest to?`,
    solution: `The ${thing} ${start ? `starts at ${start}, not at 0. Its end` : "starts at 0. Its end"} is between $${mixTex(a)}$ and $${mixTex(b)}$, closer to $${mixTex(near)}$.${start ? `\nSubtract the start: $${mixTex(near)} - ${start} = ${mixTex(T)}$.` : ""}\nTo the nearest ${word} inch, the ${thing} is $${mixTex(T)}$ in. long.${start ? `\n(${T$(near)} in. is where the end is, not how long the ${thing} is.)` : `\n(Rounding to ${T$(other)} in. would pick the mark that is farther away.)`}`,
    ...numAns(r, mode, T, start ? [near, other - start, Math.round(L), T + unit] : [other, Math.round(L), T + (off > 0 ? -unit : unit) * 2, T + 1], { show, unit: "in.", step: unit }),
  };
});

const OBJ = [{ noun: "ribbons", title: "Lengths of Ribbons" }, { noun: "leaves", title: "Lengths of Leaves" }, { noun: "seashells", title: "Lengths of Seashells" }, { noun: "twigs", title: "Lengths of Twigs" }, { noun: "feathers", title: "Lengths of Feathers" }, { noun: "earthworms", title: "Lengths of Earthworms" }, { noun: "crayons", title: "Lengths of Crayons" }];
interface Plot { lo: number; step: number; counts: number[]; noun: string; title: string }
/** Line plot data with a single most common length; the first and last ticks are used. */
function plotData(r: Rng, step?: number): Plot {
  const st = step ?? pick(r, [0.25, 0.5]), n = ri(r, 5, 7), lo = st === 0.25 ? ri(r, 1, 4) : ri(r, 1, 3), o = pick(r, OBJ);
  const c = Array.from({ length: n }, () => ri(r, 0, 4));
  c[0] = Math.max(1, c[0]); c[n - 1] = Math.max(1, c[n - 1]);
  const top = ri(r, 1, n - 2); c[top] = Math.max(...c) + 1;
  return { lo, step: st, counts: c, noun: o.noun, title: o.title };
}
const at = (p: Plot, i: number) => p.lo + i * p.step;
const lp = (p: Plot, counts = p.counts) => linePlot({ lo: p.lo, step: p.step, counts, title: p.title });

/** Read a line plot. */
const plotRead = generator(3, (r, k, mode) => {
  const p = plotData(r), n = p.counts.length, image = lp(p), total = p.counts.reduce((x, y) => x + y, 0);
  if (k === 0) {
    const i = ri(r, 0, n - 1), ans = p.counts[i];
    return {
      prompt: `${p.title}: each X is one of the ${p.noun}. How many ${p.noun} are ${T$(at(p, i))} inches long?`, image,
      hint: `Find ${T$(at(p, i))} on the number line and count the X's above it.`,
      solution: `Above ${T$(at(p, i))} there ${ans === 1 ? "is 1 X" : `are ${ans} X's`}, so ${ans} of the ${p.noun} ${ans === 1 ? "is" : "are"} ${T$(at(p, i))} inches long.`,
      ...numAns(r, mode, ans, [i > 0 ? p.counts[i - 1] : ans + 2, i < n - 1 ? p.counts[i + 1] : ans + 3, ans + 1]),
    };
  }
  if (k === 1) {
    const i = ri(r, 1, n - 3), ans = p.counts.slice(i + 1).reduce((x, y) => x + y, 0), withEq = ans + p.counts[i];
    return {
      prompt: `${p.title}: each X is one of the ${p.noun}. How many ${p.noun} are longer than ${T$(at(p, i))} inches?`, image,
      hint: `Count only the X's to the RIGHT of ${T$(at(p, i))}.`,
      solution: `Longer than ${T$(at(p, i))} means the X's to the right of it: ${p.counts.slice(i + 1).join(" + ")} = ${ans}.\n(The ${p.counts[i]} X's at ${T$(at(p, i))} are not longer, they are exactly ${T$(at(p, i))} inches.)`,
      ...numAns(r, mode, ans, [withEq, total - ans, ans - 1]),
    };
  }
  return {
    prompt: `${p.title}: each X is one of the ${p.noun}. How many ${p.noun} were measured in all?`, image,
    hint: "Each X is one measurement. Count every X.",
    solution: `Count the X's above every mark: ${p.counts.join(" + ")} = ${total}.`,
    ...numAns(r, mode, total, [p.counts.filter((x) => x > 0).length, total - 1, total + 1, n]),
  };
});

/** Longest − shortest, most common length. */
const plotSpread = generator(2, (r, k, mode) => {
  const p = plotData(r), n = p.counts.length, image = lp(p), show = (x: number) => `${T$(x)} in.`;
  if (k === 0) {
    const first = p.counts.findIndex((c) => c > 0), last = n - 1 - [...p.counts].reverse().findIndex((c) => c > 0);
    const ans = at(p, last) - at(p, first);
    return {
      prompt: `${p.title}: how much longer is the longest of the ${p.noun} than the shortest?`, image,
      hint: "The shortest is the X farthest to the left; the longest is the X farthest to the right.",
      solution: `Shortest: ${T$(at(p, first))} in. Longest: ${T$(at(p, last))} in.\n$${mixTex(at(p, last))} - ${mixTex(at(p, first))} = ${mixTex(ans)}$ in.`,
      ...numAns(r, mode, ans, [ans + p.step, ans - p.step, last - first, at(p, last) + at(p, first)], { show, unit: "in.", step: p.step }),
    };
  }
  const top = p.counts.indexOf(Math.max(...p.counts)), ans = at(p, top), others = p.counts.map((_, i) => at(p, i)).filter((x) => x !== ans);
  return {
    prompt: `${p.title}: which length is the most common?`, image,
    hint: "Find the tallest stack of X's.",
    solution: `The tallest stack has ${p.counts[top]} X's, above ${T$(ans)}. So ${T$(ans)} in. is the most common length.`,
    ...numAns(r, mode, ans, [p.counts[top] <= 9 ? p.counts[top] : ans + 1, ...shuffle(r, others)], { show, unit: "in.", step: p.step, mcOriginal: true }),
  };
});

/** Which line plot shows the data? (picture choices) */
const plotMatch = generator(2, (r, k) => {
  const p = plotData(r, k ? 0.25 : 0.5), n = p.counts.length;
  const vals = shuffle(r, p.counts.flatMap((c, i) => Array.from({ length: c }, () => at(p, i))));
  const move = [...p.counts], from = p.counts.findIndex((c) => c > 0), to = from + 1; move[from]--; move[to]++;
  const [a, b] = (() => { for (let t = 0; t < 40; t++) { const [x, y] = sampleIdx(r, n, 2); if (p.counts[x] !== p.counts[y]) return [x, y]; } return [0, n - 1]; })();
  const swap = [...p.counts]; [swap[a], swap[b]] = [swap[b], swap[a]];
  const miss = [...p.counts], m = p.counts.indexOf(Math.max(...p.counts)); miss[m]--;
  const pic = (c: number[]) => imgChoice(lp(p, c), "a line plot");
  return {
    html: true,
    prompt: `${pick(r, NAMES)} measured some ${p.noun} (in inches):<br>${vals.map((v) => `\\(${mixTex(v)}\\)`).join(", ")}<br>Which line plot shows these lengths?`,
    ...choices(r, pic(p.counts), [pic(move), pic(swap), pic(miss)]),
    hint: "Count how many times each length appears in the list. Then check the X's above each mark.",
    solution: `Count each length in the list: ${p.counts.map((c, i) => `\\(${mixTex(at(p, i))}\\) appears ${c} time${c === 1 ? "" : "s"}`).join("; ")}. There are ${vals.length} lengths, so the right line plot has ${vals.length} X's.`,
  };
});

/** Put on your thinking cap: end to end. */
const plotThink = generator(2, (r, k, mode) => {
  const p = plotData(r), n = p.counts.length, image = lp(p), show = (x: number) => `${T$(x)} in.`;
  if (k === 0) {
    const cand = p.counts.map((c, i) => i).filter((i) => p.counts[i] >= 2 && at(p, i) % 1 !== 0), i = cand.length ? pick(r, cand) : p.counts.indexOf(Math.max(...p.counts));
    const c = p.counts[i], len = at(p, i), ans = c * len;
    return {
      prompt: `${p.title}: all the ${p.noun} that are ${T$(len)} inches long are laid end to end in a row. How long is the row?`, image,
      hint: `How many are ${T$(len)} inches long? Add ${T$(len)} that many times.`,
      solution: `There are ${c} X's above ${T$(len)}.\n$${Array.from({ length: c }, () => mixTex(len)).join(" + ")} = ${mixTex(ans)}$ in.${len % 1 ? `\n(Add the wholes: $${c} \\times ${Math.floor(len)} = ${c * Math.floor(len)}$. Add the parts: ${c} × ${T$(len % 1)} = ${T$(c * (len % 1))}.)` : ""}`,
      ...numAns(r, mode, ans, [c, ans + len, ans - len, c * Math.floor(len)], { show, unit: "in.", step: p.step }),
    };
  }
  const i = ri(r, 0, n - 3), j = ri(r, i + 1, n - 1), ans = p.counts.slice(i, j + 1).reduce((x, y) => x + y, 0);
  const inner = j - i > 1 ? p.counts.slice(i + 1, j).reduce((x, y) => x + y, 0) : -1;
  return {
    prompt: `${p.title}: how many of the ${p.noun} are at least ${T$(at(p, i))} inches but no more than ${T$(at(p, j))} inches long?`, image,
    hint: `Count the X's from ${T$(at(p, i))} to ${T$(at(p, j))}, including both ends.`,
    solution: `Count the X's above ${p.counts.slice(i, j + 1).map((_, x) => T$(at(p, i + x))).join(", ")}: ${p.counts.slice(i, j + 1).join(" + ")} = ${ans}.\n"At least" and "no more than" include both end marks.`,
    ...numAns(r, mode, ans, [inner, ans - p.counts[i], ans + 1]),
  };
});

export const CH11: Chapter = {
  n: 11, title: "Graphs and Line Plots", question: "How can you organize data?",
  lessons: [
    { id: "11.1", title: "Making Picture Graphs with Scales", objective: "Read and make picture graphs whose symbols stand for 2, 5 or 10, including half symbols.", sources: [pgRead, pgDraw, pgCompare, pgMissing] },
    { id: "11.2", title: "Making Bar Graphs with Scales", objective: "Make and read bar graphs with scales of 2, 5 or 10 from tables and picture graphs.", sources: [barBetween, barMatch, barWhere, pgToBar] },
    { id: "11.3", title: "Reading and Interpreting Bar Graphs", objective: "Answer one- and two-step questions from horizontal and vertical bar graphs.", sources: [barMost, barDiff, barTotal, barMoney, barThink] },
    { id: "11.4", title: "Line Plots and Estimation", objective: "Measure lengths to the nearest half or quarter inch and show and read the data on a line plot.", sources: [measure, plotRead, plotSpread, plotMatch, plotThink] },
  ],
};
