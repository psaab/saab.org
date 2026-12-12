// The SVG redraws of the elementary bank's pictures (lib/bankpics.ts) must show what the
// original GIFs showed. Each one is checked against the problems that use it: the picture has to
// give the problem's own answer.
import test from "node:test";
import assert from "node:assert";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { rectangle, redraw, redrawPictures, rulerAt, squares, timeLine } from "../lib/bankpics.js";
import { plainText, toProblem, type BankItem } from "../lib/legacy.js";
import { mulberry32 } from "../lib/rng.js";

const DIR = "data/banks/elementary";
const banks = Object.fromEntries(readdirSync(DIR).filter((f) => f !== "forabindex.json").map((f) => [f.replace(/\.json$/, ""), JSON.parse(readFileSync(`${DIR}/${f}`, "utf8")) as BankItem[]]));
const pictures = (h: string) => [...h.matchAll(/\/banks\/img\/forabgif\/([\w.-]+\.gif)/g)].map((m) => m[1]);
/** "\(2 \frac {3} {8} \) inches", "4", "5 1/2" as a number. */
function value(a: string): number {
  const t = plainText(a).replace(/\\[()]/g, " ").replace(/inch(es)?/g, "").replace(/\s+/g, " ").trim();
  const m = /^(\d+)?\s*(?:\\frac\s*\{(\d+)\}\s*\{(\d+)\})?$/.exec(t);
  assert.ok(m && (m[1] || m[2]), `not a number: ${a}`);
  return +(m![1] ?? 0) + (m![2] ? +m![2] / +m![3] : 0);
}
const all = Object.entries(banks).flatMap(([bank, items]) => items.flatMap((it) => it.v.map((v) => ({ bank, id: it.id, v }))));

test("bank pictures: the ruler's arrow gives the answer of every ruler problem", () => {
  let n = 0;
  for (const { id, v } of all) {
    const at = pictures(v.q).map(rulerAt).find((x) => x !== null);
    if (at === undefined || at === null) continue;
    const step = /nearest inch/.test(v.q) ? 1 : /nearest half inch/.test(v.q) ? 0.5 : /nearest quarter inch/.test(v.q) ? 0.25 : 0;
    assert.equal(value(v.a), step ? Math.round(at / step) * step : at, `${id}: arrow at ${at}, answer ${v.a}`);
    n++;
  }
  assert.ok(n >= 30, `${n} ruler problems`);
});

test("bank pictures: a time line shows the two times its problem names", () => {
  let n = 0;
  for (const { id, v } of all) for (const name of pictures(v.q)) {
    const t = timeLine(name);
    if (!t) continue;
    const text = plainText(v.q).replace(/\\text\{\s*h\s*\}/g, ":").replace(/\s+/g, " ");
    const clock = (s: string) => s.replace(/ [AP]\.M\.$/, "");
    assert.ok(t.to > t.from && t.to - t.from < 13, `${id} ${name}: ${t.from} to ${t.to}`);
    // The word problems give the times; the "7 h 20 min − 2 h 30 min" ones give two lengths of time.
    if (/[AP]\.M\./.test(text)) for (const l of t.labels) assert.ok(text.includes(clock(l)), `${id} ${name}: ${l} is in "${text.slice(0, 90)}"`);
    if (/Noon|Midnight/.test(t.twelve)) assert.ok(text.includes(t.labels[0]) && text.includes(t.labels[1]), `${id} ${name}: A.M. and P.M. as in the problem`);
    n++;
  }
  assert.ok(n >= 50, `${n} time lines`);
});

test("bank pictures: unit squares and rectangles give the area or perimeter asked for", () => {
  const perimeter = (rows: string[]) => {
    const on = (r: number, c: number) => rows[r]?.[c] === "1";
    let p = 0;
    rows.forEach((row, r) => [...row].forEach((_, c) => { if (on(r, c)) p += [[0, 1], [1, 0], [0, -1], [-1, 0]].filter(([dr, dc]) => !on(r + dr, c + dc)).length; }));
    return p;
  };
  let sq = 0, rect = 0;
  for (const { id, v } of all) {
    const name = pictures(v.q)[0], want = Number(plainText(v.a).replace(/\\[()]|\s/g, ""));
    if (!name || !Number.isFinite(want)) continue;
    const s = squares(name), r = rectangle(name);
    if (s && /small colored squares/.test(v.q)) {
      const rows = s.cells;
      assert.ok(rows.every((x) => x.length === rows[0].length && /^[01]+$/.test(x)));
      assert.equal(/area/.test(v.q) ? rows.join("").split("1").length - 1 : perimeter(rows), want, `${id} ${name}`);
      sq++;
    }
    if (r && /perimeter of the rectangle/.test(v.q)) { assert.equal(2 * (r.w + r.h), want, `${id} ${name}`); rect++; }
    if (r && /walks around the edges/.test(v.q)) { assert.equal(want % (2 * (r.w + r.h)), 0, `${id} ${name}`); rect++; }
  }
  assert.ok(sq >= 30 && rect >= 12, `${sq} square pictures, ${rect} rectangles`);
});

test("bank pictures: every redraw is a well-formed SVG, and other pictures keep their GIF", () => {
  const names = new Set(all.flatMap(({ v }) => [v.q, v.s, v.a, ...v.d].flatMap(pictures)));
  let drawn = 0;
  for (const name of names) {
    const r = redraw(name);
    if (!r) { assert.ok(existsSync(`public/banks/img/forabgif/${name}`), `${name}: the GIF is there`); continue; }
    drawn++;
    const svg = decodeURIComponent(r.src.replace(/^data:image\/svg\+xml,/, ""));
    assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"[^>]* width="\d+" height="\d+"[\s\S]*<\/svg>$/, name);
    assert.ok(!/NaN|undefined|Infinity/.test(svg), `${name}: a bad number`);
    assert.equal((svg.match(/<(?!\/)[a-z]+/g) ?? []).length, (svg.match(/\/>|<\/[a-z]+>/g) ?? []).length, `${name}: tags balance`);
    assert.ok(r.alt.length > 10 && !/"|</.test(r.alt));
  }
  assert.ok(drawn >= 130, `${drawn} of ${names.size} pictures redrawn`);
  // In a problem: the picture's tag points at the redraw, formulas and other markup untouched.
  const item = banks.measurement.find((it) => it.id === "p12")!, p = toProblem(mulberry32(3), item, "mc");
  assert.match(p.prompt, /<img src="data:image\/svg\+xml,[^"]+" alt="A ruler[^"]+">/);
  assert.ok(!p.prompt.includes("forabgif"));
  assert.equal(redrawPictures('a <img src="/banks/img/forabgif/OnePolygon_5.gif" alt="figure"> b'), 'a <img src="/banks/img/forabgif/OnePolygon_5.gif" alt="figure"> b');
  assert.equal(redrawPictures("no pictures \\(x\\)"), "no pictures \\(x\\)");
});
