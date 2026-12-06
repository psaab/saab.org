// Grade 3 supplementary topic — Money (cf. Workbook 3B, 2018, Chapter 10):
// dollars and cents notation, adding and subtracting money with and without
// regrouping, making change, and one- and two-step word problems.
// Original problems: amounts, names, items and pictures are generated.
//
// Money in LaTeX: always inside \( … \) (the $…$ delimiter cannot hold \$),
// cents as 45\text{¢}.
import { pick, ri, shuffle, type Rng } from "../../rng";
import { generator } from "../../suite";
import type { Chapter } from "./types";
import { ask, choose, name, names2, moneyPicture, coinName } from "./pictures-extra";

const D = (c: number) => (c % 100 === 0 && c >= 100 && c % 1 === 0 ? `\\$${c / 100}` : `\\$${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`);
/** \$3.45 always with cents. */
const Dc = (c: number) => `\\$${Math.floor(c / 100)}.${String(c % 100).padStart(2, "0")}`;
const m$ = (c: number) => `\\(${Dc(c)}\\)`;
const C = (c: number) => `${c}\\text{¢}`;
const c$ = (c: number) => `\\(${C(c)}\\)`;
const disp = (s: string) => `\\[${s}\\]`;
const MONEY = { scale: 100, placeholder: "$0.00" } as const;
const SHE = ["Maya", "Ava", "Zoe", "Lily", "Ivy", "Ana", "Ella", "Mia", "Rosa", "Nora"];
const pron = (n: string) => (SHE.includes(n) ? "she" : "he");
const cents = (r: Rng, lo: number, hi: number) => ri(r, lo, hi);

const ITEMS = ["notebook", "box of crayons", "water bottle", "kite", "puzzle", "comic book", "baseball cap", "lunch box", "jump rope", "toy car", "paint set", "flashlight", "sticker book", "yo-yo", "bag of marbles", "beach ball"];
const plural = (x: string) => (x.includes(" of ") ? x.replace(/^\w+/, (w) => (w === "box" ? "boxes" : w + "s")) : x.endsWith("box") ? x + "es" : x + "s");
const two = (r: Rng) => { const [a, b] = shuffle(r, ITEMS); return [a, b] as const; };

// ================================================================ M.1 Dollars and cents
const countMoney = generator(4, (r, k, mode) => {
  const items: number[] = [];
  const nb = k === 0 ? 0 : ri(r, 1, 3);
  for (let i = 0; i < nb; i++) items.push(pick(r, k === 2 ? [1000, 500, 100] : [500, 100, 100]));
  const pool = k === 3 ? [25, 10, 5, 5, 1, 1] : k === 2 ? [25, 10] : [25, 10, 5, 1];
  const nc = ri(r, k === 0 ? 4 : 3, k === 0 ? 8 : 6);
  for (let i = 0; i < nc; i++) items.push(pick(r, pool));
  if (!items.some((v) => v < 100)) items.push(25);
  const bills = items.filter((v) => v >= 100).sort((a, b) => b - a), coins = items.filter((v) => v < 100).sort((a, b) => b - a);
  const bt = bills.reduce((s, v) => s + v, 0), ct = coins.reduce((s, v) => s + v, 0), total = bt + ct, nick = coins.filter((v) => v === 5).length;
  const who = name(r);
  const sol = (bills.length > 1 ? `Count the bills first: ${disp(bills.map(D).join(" + ") + ` = ${D(bt)}`)}` : bills.length ? `There is one ${m$(bt)} bill. ` : "")
    + `Count on the coins, biggest first: ${disp(coins.map(C).join(" + ") + ` = ${C(ct)}`)}`
    + (ct >= 100 ? `$${ct}$¢ is ${m$(ct)} because $100$¢ make $1$ dollar. ` : "")
    + (bills.length ? `Together: \\(${D(bt)} + ${C(ct)} = ${Dc(total)}\\).` : `So there is ${c$(total)} = ${m$(total)}.`)
    + (nick ? ` (A nickel is $5$¢ and a dime is $10$¢ — the nickel is the bigger coin but worth less.)` : "");
  return ask(r, mode, {
    prompt: pick(r, [`How much money is shown?`, `${who} has these bills and coins. How much money does ${pron(who)} have?`, `${who} empties a piggy bank and finds this money. How much is it altogether?`]) + " Write the amount in dollars and cents.",
    image: moneyPicture(items), hint: "Count the bills, then count on the coins from the biggest to the smallest. $100$¢ = \\(\\$1\\).", solution: sol,
  }, total, [ct, total + 5 * nick, total - 10, total + 10, bt + coins.length], m$, { ...MONEY, step: 5 });
});

const notation = generator(4, (r, k, mode) => {
  const d = ri(r, 1, 19), cc = pick(r, [ri(r, 1, 9), ri(r, 11, 99), ri(r, 1, 9) * 10]), v = d * 100 + cc;
  const pad = String(cc).padStart(2, "0");
  if (k === 0) return ask(r, mode, {
    prompt: `Write ${c$(v)} in dollars and cents.`,
    hint: "$100$¢ = \\(\\$1\\). The last two digits are the cents.",
    solution: `$100$¢ = \\(\\$1\\), so ${c$(v)} = ${c$(d * 100)} + ${c$(cc)} = $${d}$ dollars $${cc}$ cents = ${m$(v)}. The cents always take two places after the dot${cc < 10 ? `, so $${cc}$ cents is written $.${pad}$` : ""}.`,
  }, v, [cc < 10 ? d * 100 + cc * 10 : v * 10, v * 100, cc, d * 1000 + cc], m$, { ...MONEY, step: 100 });
  if (k === 1) return ask(r, mode, {
    prompt: `How many cents is ${m$(v)}?`,
    hint: "Each dollar is $100$ cents.",
    solution: `${m$(v)} is $${d}$ dollar${d > 1 ? "s" : ""} and $${cc}$ cents. $${d}$ dollar${d > 1 ? "s" : ""} = $${d} \\times 100 = ${d * 100}$ cents, and $${d * 100} + ${cc} = ${v}$. So ${m$(v)} = ${c$(v)}.`,
  }, v, [d * 10 + cc, Number(`${d}${cc}`), d * 1000 + cc, v + 90], c$, { unit: "¢" });
  if (k === 2) return ask(r, mode, {
    prompt: `Write $${d}$ dollars and $${cc}$ cents with a dollar sign and a decimal point.`,
    hint: "Dollars go before the dot; the cents always fill two places after it.",
    solution: `$${d}$ dollars and $${cc}$ cents is ${m$(v)}.${cc < 10 ? ` $${cc}$ cents is $0${cc}$ in the two cents places, not $${cc}0$ (that would be $${cc * 10}$ cents).` : ""}`,
  }, v, [cc < 10 ? d * 100 + cc * 10 : d * 100 + (cc % 10) * 10 + Math.floor(cc / 10), d * 1000 + cc, v + 100, cc * 100 + d], m$, { ...MONEY, step: 100 });
  const f = (x: number) => `$${Math.floor(x / 100)}$ dollars $${x % 100}$ cents`;
  return ask(r, mode, {
    prompt: `${m$(v)} = ___ dollars ___ cents`,
    hint: "The number before the dot is dollars; the two digits after it are cents.",
    solution: `In ${m$(v)} the $${d}$ before the dot is the dollars and the $${pad}$ after the dot is the cents: ${f(v)}.`,
  }, v, [cc < 10 ? d * 100 + cc * 10 : d * 100 + Math.floor(cc / 10), d, Math.min(99, cc + 10) === cc ? d * 100 + cc - 1 : d * 100 + Math.min(99, cc + 10), (d + 1) * 100 + cc], f, { fields: ["dollars", "cents", 100] });
});

const compareMoney = generator(3, (r, k) => {
  if (k === 2) {
    const d = ri(r, 1, 9), cc = pick(r, [ri(r, 1, 9), 10 * ri(r, 1, 9), ri(r, 11, 99)]), v = d * 100 + cc;
    const wrong = [cc < 10 ? d * 100 + 10 * cc : d * 10 + (cc % 10), d * 1000 + cc, v + 100, cc * 100 + d].filter((w) => w !== v);
    return choose(r, {
      prompt: `Which amount is the same as ${m$(v)}?`, hint: "Change the dollars to cents: $1$ dollar = $100$¢.",
      solution: `${m$(v)} = $${d}$ dollar${d > 1 ? "s" : ""} and $${cc}$ cent${cc > 1 ? "s" : ""} = $${d * 100}$¢ + $${cc}$¢ = ${c$(v)}.`,
    }, c$(v), [...new Set(wrong)].map(c$));
  }
  const d = ri(r, 2, 9), a = ri(r, 1, 9), b = ri(r, 0, 9);
  let vals = [d * 100 + 10 * a + b, d * 100 + 10 * b + a, d * 100 + a, (d - 1) * 100 + 90 + ri(r, 0, 9), d * 100 + 10 * a + ((b + 3) % 10), d * 100 + 10 * ((a + 4) % 10) + b];
  vals = shuffle(r, [...new Set(vals)]).slice(0, 4);
  const shows = vals.map((v) => (r() < 0.5 ? m$(v) : c$(v)));
  const best = k === 0 ? Math.max(...vals) : Math.min(...vals), i = vals.indexOf(best);
  return choose(r, {
    prompt: `Which amount is the ${k === 0 ? "greatest" : "least"}: ${shows.slice(0, -1).join(", ")} or ${shows[shows.length - 1]}?`, hint: "Write every amount in cents first, then compare.",
    solution: `Write them all in cents: ${vals.map((v, j) => (shows[j] === c$(v) ? c$(v) : `${shows[j]} = ${c$(v)}`)).join(", ")}. The ${k === 0 ? "greatest" : "least"} is ${c$(best)}${shows[i] === c$(best) ? "" : `, which is ${shows[i]}`}. (Careful with zeros: ${m$(d * 100 + a)} is ${c$(d * 100 + a)}, not ${c$(d * 100 + 10 * a)}.)`,
  }, shows[i], shows.filter((_, j) => j !== i));
});

// ================================================================ M.2 Adding money
const addPlain = generator(3, (r, k, mode) => {
  let a: number, b: number;
  do { a = ri(r, k === 2 ? 10 : 1, k === 2 ? 49 : 9) * 100 + cents(r, 5, 60); b = (k === 1 ? 0 : ri(r, k === 2 ? 10 : 1, k === 2 ? 39 : 8) * 100) + cents(r, 5, 39); } while ((a % 100) + (b % 100) >= 100);
  const s = a + b;
  const bShow = k === 1 ? C(b) : Dc(b);
  return ask(r, mode, {
    prompt: `Add: \\(${Dc(a)} + ${bShow}\\)`, hint: "Add the dollars, then add the cents.",
    solution: k === 1
      ? `${c$(b)} has no dollars. Add the cents: $${a % 100} + ${b} = ${(a % 100) + b}$. ${disp(`${Dc(a)} + ${C(b)} = ${Dc(s)}`)}`
      : `Add the dollars: $${Math.floor(a / 100)} + ${Math.floor(b / 100)} = ${Math.floor(s / 100)}$. Add the cents: $${a % 100} + ${b % 100} = ${s % 100}$. ${disp(`${Dc(a)} + ${Dc(b)} = ${Dc(s)}`)}`,
  }, s, k === 1 ? [a + b * 100, s + 100, s - 10] : [s + 100, s - 10, s + 10, s - 100], m$, MONEY);
});

const addRegroup = generator(3, (r, k, mode) => {
  let a: number, b: number;
  if (k === 1) { a = ri(r, 1, 8) * 100 + pick(r, [95, 90, 99, 85, 98]); b = ri(r, 1, 6) * 100 + cents(r, 15, 85); }
  else do { a = ri(r, 1, 30) * 100 + cents(r, 35, 95); b = ri(r, 1, 20) * 100 + cents(r, 25, 95); } while ((a % 100) + (b % 100) < 105);
  const s = a + b, ca = a % 100, cb = b % 100, cs = ca + cb;
  if (k === 2) {
    const c = ri(r, 1, 5) * 100 + cents(r, 15, 85), t = s + c, c3 = cs + (c % 100);
    return ask(r, mode, {
      prompt: `Add: \\(${Dc(a)} + ${Dc(b)} + ${Dc(c)}\\)`, hint: "Add the cents first. Every $100$ cents make one more dollar.",
      solution: `Cents: $${ca} + ${cb} + ${c % 100} = ${c3}$¢ = \\(\\$${Math.floor(c3 / 100)}\\) and $${c3 % 100}$¢. Dollars: $${Math.floor(a / 100)} + ${Math.floor(b / 100)} + ${Math.floor(c / 100)} = ${Math.floor((a + b + c) / 100) - Math.floor(c3 / 100)}$, plus the $${Math.floor(c3 / 100)}$ from the cents. ${disp(`${Dc(a)} + ${Dc(b)} + ${Dc(c)} = ${Dc(t)}`)}`,
    }, t, [t - 100 * Math.floor(c3 / 100), t + 100, t - 10], m$, MONEY);
  }
  if (k === 1) {
    const up = 100 - ca;
    return ask(r, mode, {
      prompt: `Add: \\(${Dc(a)} + ${Dc(b)}\\)\nTip: ${m$(a)} is close to a whole dollar.`,
      hint: `Make a whole dollar: ${m$(a)} needs ${c$(up)} more to make ${m$(a + up)}.`,
      solution: `Take ${c$(up)} from ${m$(b)} to make ${m$(a)} into ${m$(a + up)}: ${disp(`${Dc(a)} + ${Dc(b)} = ${D(a + up)} + ${Dc(b - up)} = ${Dc(s)}`)}`,
    }, s, [s - 100, s + 100, s - 2 * up, s + 10], m$, MONEY);
  }
  return ask(r, mode, {
    prompt: `Add: \\(${Dc(a)} + ${Dc(b)}\\)`, hint: "Add the cents. If you get $100$ cents or more, regroup $100$¢ as \\(\\$1\\).",
    solution: `Add the cents: $${ca} + ${cb} = ${cs}$¢. That is more than $100$¢, so regroup: $${cs}$¢ = \\(\\$1\\) and $${cs - 100}$¢. Add the dollars: $${Math.floor(a / 100)} + ${Math.floor(b / 100)} + 1 = ${Math.floor(s / 100)}$. ${disp(`${Dc(a)} + ${Dc(b)} = ${Dc(s)}`)}(Forgetting to regroup gives ${m$(s - 100)} — the extra dollar is missing.)`,
  }, s, [s - 100, s + 100, s - 10, s + 1], m$, MONEY);
});

const addWord = generator(3, (r, k, mode) => {
  const who = name(r), [x, y] = two(r), z = pick(r, ITEMS.filter((i) => i !== x && i !== y));
  const a = ri(r, 1, 12) * 100 + cents(r, 5, 95), b = ri(r, 1, 9) * 100 + cents(r, 5, 95), c = k === 2 ? ri(r, 1, 5) * 100 + cents(r, 5, 95) : 0, s = a + b + c;
  const parts = k === 2 ? [a, b, c] : [a, b];
  const prompt = k === 0 ? `${who} buys a ${x} for ${m$(a)} and a ${y} for ${m$(b)}. How much does ${pron(who)} spend in all?`
    : k === 1 ? `A ${x} costs ${m$(a)}. A ${y} costs ${m$(b)} more than the ${x}. How much does the ${y} cost?`
    : `${who} buys a ${x} for ${m$(a)}, a ${y} for ${m$(b)} and a ${z} for ${m$(c)}. What is the total cost?`;
  return ask(r, mode, {
    prompt, hint: k === 1 ? "\"More than\" means the second bar is longer: add." : "Find the total: add the amounts.",
    solution: `Draw a bar model: ${k === 1 ? `the ${y}'s bar is the ${x}'s bar (${m$(a)}) and ${m$(b)} more.` : "the parts are the prices, and the whole is the total."} ${disp(parts.map(Dc).join(" + ") + ` = ${Dc(s)}`)}${k === 1 ? `The ${y} costs` : `${who} spends`} ${m$(s)}.`,
  }, s, [Math.abs(a - b), s - 100, s + 100, s - 10], m$, MONEY);
});

// ================================================================ M.3 Subtracting money
const subPlain = generator(3, (r, k, mode) => {
  let a: number, b: number;
  do { a = ri(r, 3, 49) * 100 + cents(r, 20, 99); b = (k === 1 ? 0 : ri(r, 1, Math.floor(a / 100) - 1) * 100) + cents(r, 1, 80); } while ((b % 100) > (a % 100));
  const d = a - b, bShow = k === 1 ? C(b) : Dc(b);
  if (k === 2) {
    const who = name(r), it = pick(r, ITEMS);
    return ask(r, mode, {
      prompt: `${who} has ${m$(a)}. ${pron(who) === "she" ? "She" : "He"} buys a ${it} for ${m$(b)}. How much money does ${pron(who)} have left?`,
      hint: "\"Left\" means take away: subtract.", solution: `The whole is ${m$(a)}; one part is ${m$(b)}. Subtract dollars and cents: ${disp(`${Dc(a)} - ${Dc(b)} = ${Dc(d)}`)}`,
    }, d, [a + b, d + 100, d - 10], m$, MONEY);
  }
  return ask(r, mode, {
    prompt: `Subtract: \\(${Dc(a)} - ${bShow}\\)`, hint: "Subtract the dollars, then subtract the cents.",
    solution: `Dollars: $${Math.floor(a / 100)} - ${Math.floor(b / 100)} = ${Math.floor(d / 100)}$. Cents: $${a % 100} - ${b % 100} = ${d % 100}$. ${disp(`${Dc(a)} - ${bShow} = ${Dc(d)}`)}`,
  }, d, k === 1 ? [a - b * 100, d + 10, d - 100] : [d + 100, d - 100, d + 10], m$, MONEY);
});

const subRegroup = generator(3, (r, k, mode) => {
  let a: number, b: number;
  do { a = ri(r, 3, 40) * 100 + cents(r, 0, 60); b = (k === 1 ? 0 : ri(r, 1, Math.floor(a / 100) - 1) * 100) + cents(r, 15, 95); } while ((b % 100) <= (a % 100) || a - b < 50);
  const d = a - b, ca = a % 100, cb = b % 100, bShow = k === 1 ? C(b) : Dc(b);
  const swap = (Math.floor(a / 100) - Math.floor(b / 100)) * 100 + (cb - ca); // smaller-from-larger mistake
  if (k === 2) {
    const [p, q] = names2(r);
    return ask(r, mode, {
      prompt: `${p} has ${m$(a)}. ${q} has ${m$(b)}. How much more money does ${p} have than ${q}?`, hint: "\"How much more\" means compare: subtract.",
      solution: `Draw two bars and find the difference. There are not enough cents to take $${cb}$¢ from $${ca}$¢, so regroup \\(\\$1\\) as $100$¢: ${m$(a)} = $${Math.floor(a / 100) - 1}$ dollars $${ca + 100}$ cents. ${disp(`${Dc(a)} - ${Dc(b)} = ${Dc(d)}`)}`,
    }, d, [swap, d + 100, a + b], m$, MONEY);
  }
  return ask(r, mode, {
    prompt: `Subtract: \\(${Dc(a)} - ${bShow}\\)`, hint: "Not enough cents? Regroup \\(\\$1\\) as $100$¢.",
    solution: `You cannot take $${cb}$¢ from $${ca}$¢, so regroup \\(\\$1\\) as $100$¢: ${m$(a)} = $${Math.floor(a / 100) - 1}$ dollars and $${ca + 100}$ cents. Cents: $${ca + 100} - ${cb} = ${d % 100}$. Dollars: $${Math.floor(a / 100) - 1} - ${Math.floor(b / 100)} = ${Math.floor(d / 100)}$. ${disp(`${Dc(a)} - ${bShow} = ${Dc(d)}`)}(Taking the smaller cents from the larger, $${cb} - ${ca}$, gives the wrong answer ${m$(swap)}.)`,
  }, d, [swap, d + 100, d - 100, d + 10], m$, MONEY);
});

const subFromWhole = generator(3, (r, k, mode) => {
  const W = [500, 1000, 2000][k], b = ri(r, 1, W / 100 - 1) * 100 + cents(r, 5, 95), d = W - b;
  const digit = (W - 100 - Math.floor(b / 100) * 100 + 100) + ((10 - Math.floor((b % 100) / 10)) % 10) * 10 + ((10 - (b % 10)) % 10); // "0 − 5 = 5" style mistakes
  return ask(r, mode, {
    prompt: `Subtract: \\(${D(W)} - ${Dc(b)}\\)`, hint: `Write ${m$(W)} as ${m$(W)} = $${W / 100 - 1}$ dollars and $100$ cents.`,
    solution: `\\(${D(W)} = ${Dc(W)}\\). Regroup one dollar: $${W / 100 - 1}$ dollars and $100$ cents. Cents: $100 - ${b % 100} = ${100 - (b % 100)}$. Dollars: $${W / 100 - 1} - ${Math.floor(b / 100)} = ${Math.floor(d / 100)}$. ${disp(`${D(W)} - ${Dc(b)} = ${Dc(d)}`)}Check: \\(${Dc(d)} + ${Dc(b)} = ${D(W)}\\). (Forgetting the regrouped dollar gives ${m$(d + 100)}.)`,
  }, d, [d + 100, digit, d + 10, d - 10], m$, MONEY);
});

// ================================================================ M.4 Making change
const change = generator(3, (r, k, mode) => {
  const paid = [500, 1000, 2000][k], price = ri(r, Math.max(2, paid / 100 - 7), paid / 100) * 100 + pick(r, [5, 15, 25, 35, 45, 55, 65, 75, 85, 95, 10, 40, 60]) - 100, ch = paid - price;
  const who = name(r), it = pick(r, ITEMS);
  return ask(r, mode, {
    prompt: `A ${it} costs ${m$(price)}. ${who} pays with a ${D(paid)} bill. How much change should ${pron(who)} get?`,
    image: moneyPicture([paid]), hint: "Change = money given − price. Or count up from the price.",
    solution: `Count up from the price: ${m$(price)} → ${m$(Math.ceil(price / 100) * 100)} is ${c$(Math.ceil(price / 100) * 100 - price)}, then ${m$(Math.ceil(price / 100) * 100)} → ${m$(paid)} is ${m$(paid - Math.ceil(price / 100) * 100)}. ${disp(`${D(paid)} - ${Dc(price)} = ${Dc(ch)}`)}`,
  }, ch, [ch + 100, ch - 100, paid + price, ch + 10], m$, MONEY);
});

const greedy = (c: number) => {
  const out: string[] = [], d = Math.floor(c / 100);
  if (d) out.push(`${d} one-dollar bill${d > 1 ? "s" : ""}`);
  let rest = c % 100;
  for (const v of [25, 10, 5, 1]) { const n = Math.floor(rest / v); rest -= n * v; if (n) out.push(`${n} ${v === 1 ? (n > 1 ? "pennies" : "penny") : coinName(v) + (n > 1 ? "s" : "")}`); }
  return out.join(", ");
};
const changeCoins = generator(3, (r, k) => {
  const paid = [100, 500, 1000][k], ch = ri(r, 8, k === 0 ? 95 : 190), price = paid - ch, who = name(r), it = pick(r, ["A pencil", "An eraser", "An apple", "A bag of chips", "A pack of gum", "A postcard", "A bookmark", "A granola bar", "A bottle of water", "A ruler"]);
  const wrong = [ch + 10, ch - 5, ch + 25, ch - 10, ch + 1, ch + 100].filter((w) => w > 0 && w < paid && w !== ch).slice(0, 4);
  return choose(r, {
    prompt: `${it} costs ${m$(price)}. ${who} pays with ${paid === 100 ? "a one-dollar bill" : `a ${D(paid)} bill`}. Which is the correct change?`,
    hint: "Find the change first (money given − price), then check which set of coins and bills adds up to it.",
    solution: `Change: ${disp(`${D(paid)} - ${Dc(price)} = ${Dc(ch)}`)}Count up from the price to check: start at ${m$(price)} and add ${greedy(ch)} — you reach ${m$(paid)}. That is ${c$(ch)} = ${m$(ch)}.`,
  }, greedy(ch), wrong.map(greedy));
});

const needMore = generator(3, (r, k, mode) => {
  const who = name(r), [x, y] = two(r);
  const a = ri(r, 2, 9) * 100 + cents(r, 5, 95), b = ri(r, 2, 9) * 100 + cents(r, 5, 95), cost = k === 0 ? a : a + b;
  const has = cost - ri(r, 30, Math.min(450, cost - 100));
  const need = cost - has;
  const prompt = k === 0 ? `${who} has ${m$(has)}. ${pron(who) === "she" ? "She" : "He"} wants a ${x} that costs ${m$(a)}. How much more money does ${pron(who)} need?`
    : k === 1 ? `${who} has ${m$(has)} and wants to buy a ${x} for ${m$(a)} and a ${y} for ${m$(b)}. How much more money does ${pron(who)} need?`
    : `A ${x} costs ${m$(a)} and a ${y} costs ${m$(b)}. ${who} has saved ${m$(has)}. How much more must ${pron(who)} save to buy both?`;
  return ask(r, mode, {
    prompt, hint: k === 0 ? "How much more = price − money you have." : "Find the total cost first, then subtract the money saved.",
    solution: (k === 0 ? "" : `Step 1, the total cost: ${disp(`${Dc(a)} + ${Dc(b)} = ${Dc(cost)}`)}Step 2, the money still needed: `) + disp(`${Dc(cost)} - ${Dc(has)} = ${Dc(need)}`),
  }, need, [cost + has, need + 100, k === 0 ? need - 10 : Math.abs(a - has), need - 100], m$, MONEY);
});

// ================================================================ M.5 Real-world problems
const oneStep = generator(4, (r, k, mode) => {
  const [p, q] = names2(r), a = ri(r, 10, 60) * 100 + cents(r, 5, 95), b = ri(r, 2, 9) * 100 + cents(r, 5, 95);
  if (k === 0) return ask(r, mode, {
    prompt: `${p} has ${m$(a)}. ${q} has ${m$(b)} more than ${p}. How much money does ${q} have?`, hint: "Draw two bars: the second bar is longer.",
    solution: `${q}'s bar is ${p}'s bar plus ${m$(b)}: ${disp(`${Dc(a)} + ${Dc(b)} = ${Dc(a + b)}`)}`,
  }, a + b, [a - b, a + b + 100, a + b - 10], m$, MONEY);
  if (k === 1) return ask(r, mode, {
    prompt: `${p} spends ${m$(a)} at a store. That is ${m$(b)} less than ${q} spends. How much does ${q} spend?`, hint: `${p} spends less, so ${q} spends more.`,
    solution: `${p}'s amount is the shorter bar; ${q}'s bar is ${m$(b)} longer. So add (do not subtract just because you see "less"): ${disp(`${Dc(a)} + ${Dc(b)} = ${Dc(a + b)}`)}`,
  }, a + b, [a - b, a + b - 100, a + b + 10], m$, MONEY);
  if (k === 2) {
    const c = a + b;
    return ask(r, mode, {
      prompt: `${p} has ${m$(c)} in a savings jar. ${q} has ${m$(b)} less. How much does ${q} have?`, hint: "\"Less\" here means the second bar is shorter: subtract.",
      solution: `${q}'s bar is ${m$(b)} shorter: ${disp(`${Dc(c)} - ${Dc(b)} = ${Dc(a)}`)}`,
    }, a, [c + b, a + 100, a - 100], m$, MONEY);
  }
  const it = pick(r, ITEMS), c = a + b;
  return ask(r, mode, {
    prompt: `A ${it} costs ${m$(c)} at one shop and ${m$(a)} at another. How much cheaper is it at the second shop?`, hint: "Compare the prices: subtract.",
    solution: `The difference between the bars: ${disp(`${Dc(c)} - ${Dc(a)} = ${Dc(b)}`)}`,
  }, b, [a + c, b + 100, b - 10], m$, MONEY);
});

const twoStep = generator(4, (r, k, mode) => {
  const who = name(r), [x, y] = two(r), He = pron(who) === "she" ? "She" : "He";
  if (k === 0) {
    const a = ri(r, 2, 8) * 100 + cents(r, 5, 95), b = ri(r, 2, 8) * 100 + cents(r, 5, 95), s = a + b, ch = 2000 - s;
    return ask(r, mode, {
      prompt: `${who} buys a ${x} for ${m$(a)} and a ${y} for ${m$(b)}. ${He} pays with a \\$20 bill. How much change does ${pron(who)} get?`,
      hint: "Step 1: find the total cost. Step 2: subtract it from \\(\\$20\\).",
      solution: `Step 1, the total cost: ${disp(`${Dc(a)} + ${Dc(b)} = ${Dc(s)}`)}Step 2, the change: ${disp(`\\$20 - ${Dc(s)} = ${Dc(ch)}`)}`,
    }, ch, [s, 2000 - a, ch + 100, ch - 10], m$, MONEY);
  }
  if (k === 1) {
    const a = ri(r, 8, 25) * 100 + cents(r, 5, 95), b = ri(r, 1, 6) * 100 + cents(r, 5, 95), t = a - b, s = a + t;
    return ask(r, mode, {
      prompt: `${who} saved ${m$(a)} in March. In April ${pron(who)} saved ${m$(b)} less than in March. How much did ${pron(who)} save in the two months altogether?`,
      hint: "First find April's savings, then add both months.",
      solution: `Step 1, April: ${disp(`${Dc(a)} - ${Dc(b)} = ${Dc(t)}`)}Step 2, both months: ${disp(`${Dc(a)} + ${Dc(t)} = ${Dc(s)}`)}(${m$(t)} is only April's amount.)`,
    }, s, [t, a + a + b, s + 100, s - 10], m$, MONEY);
  }
  if (k === 2) {
    const paid = pick(r, [1000, 2000]), ch = ri(r, 1, 4) * 100 + cents(r, 5, 95), total = paid - ch, a = ri(r, 1, Math.floor(total / 100) - 1) * 100 + cents(r, 5, 95);
    const b = total - a;
    return ask(r, mode, {
      prompt: `${who} buys a ${x} and a ${y}. ${He} gives the cashier ${m$(paid)} and gets ${m$(ch)} change. The ${x} costs ${m$(a)}. How much does the ${y} cost?`,
      hint: "First find how much the two things cost together.",
      solution: `Step 1, both things together: ${disp(`${D(paid)} - ${Dc(ch)} = ${Dc(total)}`)}Step 2, the ${y}: ${disp(`${Dc(total)} - ${Dc(a)} = ${Dc(b)}`)}`,
    }, b, [total, paid - a, b + 100, b - 10], m$, MONEY);
  }
  const n = ri(r, 2, 4), p = ri(r, 1, 4) * 100 + pick(r, [5, 10, 15, 20, 25, 30, 40, 45, 50, 60, 75]), t = n * p, ch = 2000 - t;
  return ask(r, mode, {
    prompt: `${who} buys ${n} ${plural(x)} that cost ${m$(p)} each. ${He} pays with a \\$20 bill. How much change does ${pron(who)} get?`,
    hint: `Step 1: find the cost of ${n} of them (add ${m$(p)} ${n} times). Step 2: subtract from \\(\\$20\\).`,
    solution: `Step 1: ${disp(Array(n).fill(Dc(p)).join(" + ") + ` = ${Dc(t)}`)}Step 2: ${disp(`\\$20 - ${Dc(t)} = ${Dc(ch)}`)}`,
  }, ch, [t, 2000 - p, ch + 100, ch - 10], m$, MONEY);
});

const thinkingCap = generator(3, (r, k, mode) => {
  const [p, q] = names2(r), [x, y] = two(r);
  if (k === 0) {
    const cheap = ri(r, 1, 6) * 100 + 5 * ri(r, 1, 19), diff = ri(r, 1, 4) * 100 + 5 * ri(r, 1, 19), dear = cheap + diff, T = cheap + dear, askDear = r() < 0.5;
    const ans = askDear ? dear : cheap;
    return ask(r, mode, {
      prompt: `A ${x} and a ${y} cost ${m$(T)} altogether. The ${y} costs ${m$(diff)} more than the ${x}. How much does the ${askDear ? y : x} cost?`,
      hint: "Draw two bars. Take away the extra part, then the two bars are equal.",
      solution: `Bar model: the ${x} is one unit, the ${y} is one unit and ${m$(diff)} more. Take away the extra: ${disp(`${Dc(T)} - ${Dc(diff)} = ${Dc(T - diff)}`)}That is two equal units, so one unit is \\(${Dc(T - diff)} \\div 2 = ${Dc(cheap)}\\) — the ${x}. The ${y} is \\(${Dc(cheap)} + ${Dc(diff)} = ${Dc(dear)}\\). So the ${askDear ? y : x} costs ${m$(ans)}.`,
    }, ans, [askDear ? cheap : dear, T - diff, T / 2, T / 2 + diff], m$, MONEY);
  }
  if (k === 1) {
    const half = ri(r, 3, 15) * 100 + 5 * ri(r, 0, 19), give = ri(r, 1, 3) * 100 + 5 * ri(r, 1, 19), T = 2 * half, first = half + give;
    return ask(r, mode, {
      prompt: `${p} and ${q} have ${m$(T)} altogether. After ${p} gives ${q} ${m$(give)}, they have the same amount of money. How much did ${p} have at first?`,
      hint: "At the end each has half of the total. Then go back one step.",
      solution: `The total does not change. At the end they share it equally: \\(${Dc(T)} \\div 2 = ${Dc(half)}\\) each. Before giving away ${m$(give)}, ${p} had ${m$(give)} more: ${disp(`${Dc(half)} + ${Dc(give)} = ${Dc(first)}`)}`,
    }, first, [half, half - give, T - give, first + give], m$, MONEY);
  }
  const n = ri(r, 4, 10), qn = ri(r, 1, n - 1), V = 25 * qn + 10 * (n - qn), who = name(r);
  return ask(r, mode, {
    prompt: `${who} has ${n} coins. They are all quarters and dimes. Together they make ${V >= 100 ? m$(V) : c$(V)}. How many quarters does ${who} have?`,
    hint: "Guess and check: try a number of quarters, make the rest dimes, and add up.",
    solution: `Try numbers of quarters. With $${qn}$ quarter${qn > 1 ? "s" : ""} and $${n - qn}$ dime${n - qn > 1 ? "s" : ""}: $${qn} \\times 25 = ${25 * qn}$¢ and $${n - qn} \\times 10 = ${10 * (n - qn)}$¢, together $${V}$¢ = ${m$(V)}. ✓ Each quarter traded for a dime changes the total by $15$¢, so no other guess works. ${who} has $${qn}$ quarters.`,
  }, qn, [n - qn, qn + 1, qn - 1, n], (v) => `$${v}$`, { unit: "quarters" });
});

export const EX_MONEY: Chapter = {
  n: 0, key: "money", title: "Money",
  question: "How do you read, add and subtract amounts of money and make change?",
  lessons: [
    { id: "M.1", title: "Dollars and Cents", objective: "Count bills and coins; write amounts as \\$3.45 or 345¢ and compare them.", sources: [countMoney, notation, compareMoney] },
    { id: "M.2", title: "Adding Money", objective: "Add money with and without regrouping 100 cents as a dollar.", sources: [addPlain, addRegroup, addWord] },
    { id: "M.3", title: "Subtracting Money", objective: "Subtract money with and without regrouping a dollar as 100 cents.", sources: [subPlain, subRegroup, subFromWhole] },
    { id: "M.4", title: "Making Change", objective: "Find the change from a bill by subtracting or counting up, and choose the coins and bills.", sources: [change, changeCoins, needMore] },
    { id: "M.5", title: "Real-World Problems: Money", objective: "Solve one- and two-step money word problems with bar models.", sources: [oneStep, twoStep, thinkingCap] },
  ],
};
