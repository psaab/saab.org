// Grade 3 Chapter 7 (Fractions): the generic chapter checks, plus checks that
// the pictures match the numbers in the questions.
import test from "node:test";
import assert from "node:assert";
import { checkChapter } from "./grade3-helpers.js";
import { CH07 } from "../lib/tests/grade3/ch07.js";
import { mulberry32 } from "../lib/rng.js";

test("chapter 7", async () => { await checkChapter(CH07); });

const svg = (uri: string) => decodeURIComponent(uri.replace(/^data:image\/svg\+xml,/, ""));
const lesson = (id: string) => CH07.lessons.find((l) => l.id === id)!;
const SHADE = 'fill="#2f5fd0"';
const count = (s: string, needle: string) => s.split(needle).length - 1;

test("chapter 7: shaded parts in the pictures match the answers", () => {
  const src = lesson("7.2").sources[0];
  for (let seed = 1; seed <= 200; seed++) for (const k of [0, 1, 2]) {
    const p = src.make(mulberry32(seed), k, "typed"), s = svg(p.image!);
    const parts = count(s, "<rect") - 1 + count(s, "<path"), shaded = count(s, SHADE);
    const [n, d] = p.answerLabel!.split("/").map(Number);
    assert.equal(d, parts, `seed ${seed}: ${parts} parts for ${p.answerLabel}`);
    assert.equal(/NOT/.test(p.prompt) ? d - shaded : shaded, n, `seed ${seed}: shaded parts`);
  }
});

test("chapter 7: sets of objects match the answers", () => {
  const src = lesson("7.3").sources[0];
  for (let seed = 1; seed <= 200; seed++) {
    const p = src.make(mulberry32(seed), 0, "typed"), s = svg(p.image!);
    const colour = p.prompt.match(/are (\w+)\?/)![1];
    const hex: Record<string, string> = { red: "#e0301e", blue: "#2f5fd0", yellow: "#ffd84d", green: "#2e9e5b" };
    const [n, d] = p.answerLabel!.split("/").map(Number);
    assert.equal(count(s, `fill="${hex[colour]}"`), n, `seed ${seed}`);
    assert.equal(count(s, "<circle") + count(s, "<polygon") + count(s, "<rect") - 1, d, `seed ${seed}`);
  }
});
