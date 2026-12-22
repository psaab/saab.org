// The playful look of the Elementary tests (lib/kid.ts): every test of the level is a quest,
// and the sticker book only ever gets better.
import test from "node:test";
import assert from "node:assert";
import { ELEMENTARY_IDS, KID_IDS, KID_LEVELS, questsOfLevel, levelOfQuest, ITEMS, QUESTS, TOYS, factOf, award, finishLine, mergeKid, parseKid, questOf, reaction, tierOf, waiting } from "../lib/kid.js";
import { CATALOG } from "../lib/catalog.js";

test("kid: every Grade 3 and Elementary test is a quest of its own, and nothing else is", () => {
  assert.deepEqual(QUESTS.map((q) => q.id).sort(), [...KID_IDS].sort());
  assert.deepEqual([...KID_LEVELS], ["grade3", "elementary"]);
  assert.deepEqual(questsOfLevel("elementary").map((q) => q.id), ELEMENTARY_IDS);
  assert.equal(questsOfLevel("grade3").length, 18);
  assert.deepEqual(questsOfLevel("middle"), []);
  assert.deepEqual([levelOfQuest("grade3-ch7"), levelOfQuest("primes")], ["grade3", "elementary"]);
  assert.equal(new Set(QUESTS.map((q) => q.name)).size, QUESTS.length, "no two quests share a place");
  assert.equal(new Set(QUESTS.map((q) => q.buddy)).size, QUESTS.length, "no two quests share a buddy");
  for (const q of QUESTS) {
    assert.ok(CATALOG.some((e) => e.id === q.id), q.id);
    assert.ok(ITEMS.includes(q.item) && q.one && q.many && q.one !== q.many, `${q.id}: something to collect`);
    assert.ok(q.story.length > 30 && q.story.length < 110, `${q.id}: a short story`);
    assert.ok(q.kind >= 0 && q.kind < 6 && q.hue >= 0 && q.hue < 360);
    assert.ok(q.hue < 36 || q.hue > 75, `${q.id}: yellow is too pale for white text`);
    assert.equal(questOf(q.id), q);
    // What it teaches: one idea in a few sentences, true things to know, and a toy.
    assert.ok(q.secret.length > 50 && q.secret.length < 230, `${q.id}: the secret is short (${q.secret.length})`);
    assert.ok(q.facts.length >= 2 && q.facts.every((f) => f.length > 15 && f.length < 110 && /[.!…]$/.test(f)), `${q.id}: facts`);
    assert.ok(TOYS.includes(q.toy), `${q.id}: a toy`);
    assert.notEqual(factOf(q, 1), factOf(q, 2), `${q.id}: a different fact the next time`);
  }
  assert.equal(questOf("lineq"), undefined);
  assert.equal(questOf("coordinate-plot"), undefined);
});

test("kid: stickers follow the score and never get worse", () => {
  assert.deepEqual([[0, 0], [0, 5], [3, 5], [7, 10], [8, 10], [9, 10], [10, 10]].map(([r, n]) => tierOf(r, n)), [0, 1, 1, 2, 2, 3, 3]);
  let s = parseKid(null);
  let r = award(s, "primes", 2, 100); s = r.store;
  assert.deepEqual([r.first, r.better, s.stickers.primes], [true, true, { tier: 2, when: 100, runs: 1 }]);
  r = award(s, "primes", 1, 200); s = r.store;
  assert.deepEqual([r.first, r.better, s.stickers.primes], [false, false, { tier: 2, when: 100, runs: 2 }]);
  r = award(s, "primes", 3, 300); s = r.store;
  assert.deepEqual([r.first, r.better, s.stickers.primes], [false, true, { tier: 3, when: 300, runs: 3 }]);
  assert.equal(award(s, "primes", 0, 400).store, s, "an unfinished quest wins nothing");
  assert.equal(award(s, "lineq", 3, 400).store, s, "only quests have stickers");
  // What is read back from storage is checked.
  assert.deepEqual(parseKid({ off: true, stickers: { primes: { tier: 3, when: 5, runs: 2 }, lineq: { tier: 3 }, shapes: { tier: 9 }, measurement: null } }),
    { off: true, stickers: { primes: { tier: 3, when: 5, runs: 2 } } });
  assert.deepEqual(parseKid("x"), { stickers: {} });
  const m = mergeKid({ off: true, stickers: { primes: { tier: 1, when: 1, runs: 4 } } }, { stickers: { primes: { tier: 3, when: 9, runs: 1 }, shapes: { tier: 2, when: 3, runs: 1 } } });
  assert.deepEqual(m, { off: true, stickers: { primes: { tier: 3, when: 9, runs: 4 }, shapes: { tier: 2, when: 3, runs: 1 } } });
});

test("kid: the buddy always has something to say, and never blames", () => {
  const q = questOf("reading-a-clock")!;
  for (let k = 0; k < 40; k++) for (const streak of [0, 1, 3, 4, 5]) {
    for (const s of [0, 0.5, 1]) { const t = reaction(s, k, streak, q); assert.ok(t.length > 5 && !/wrong|bad|fail/i.test(t), t); }
    assert.ok(waiting(k, streak, q, 10 - (k % 10)).length > 5);
  }
  assert.match(reaction(1, 2, 0, q), /bell/);
  assert.match(waiting(0, 0, q, 10), /bell/);
  assert.match(waiting(4, 0, q, 1), /Last one/);
  assert.match(finishLine(3, 10, q), /10 bells\s.*gold/);
  assert.match(finishLine(1, 1, q), /1 bell\sand/);
});

test("kid: imported HTML loses only the white space that would show as indents and gaps", async () => {
  const { tidyHtml } = await import("../lib/legacy.js");
  assert.equal(tidyHtml('How long? <br> Fill in the blank<br>The time line can help. <div><br><img src="a.gif" alt="figure"></div><br> <div> </div>'),
    'How long?<br>Fill in the blank<br>The time line can help. <div><img src="a.gif" alt="figure"></div>');
  assert.equal(tidyHtml("3 + 4 = ?\n  Two lines"), "3 + 4 = ?\n  Two lines", "plain text is left alone");
  assert.equal(tidyHtml("a<br><br>b"), "a<br><br>b", "a blank line that was meant stays");
});
