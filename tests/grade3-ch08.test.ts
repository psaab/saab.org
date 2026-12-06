import test from "node:test";
import assert from "node:assert";
import { checkChapter } from "./grade3-helpers.js";
import { CH08 } from "../lib/tests/grade3/ch08.js";
import { mulberry32 } from "../lib/rng.js";

test("chapter 8", async () => { await checkChapter(CH08); });

// The dial pointer / beaker level is drawn at the answer: the reading
// questions' answers are multiples of the small mark and never a label.
test("chapter 8 readings land on a small mark", () => {
  const [dial] = CH08.lessons[0].sources, [beaker] = CH08.lessons[1].sources;
  for (let seed = 1; seed <= 200; seed++) {
    for (const s of [dial, beaker]) {
      const p = s.make(mulberry32(seed), seed % s.size, "typed");
      const v = p.fields ? p.fields[0].answer * 1000 + p.fields[1].answer : p.answer!;
      assert.ok(v > 0 && v % 5 === 0, `${seed}: ${v}`);
    }
  }
});
