// Grade 3 Book A (2020): the new question types pass every check, and every
// chapter is assembled from real lessons.
import test from "node:test";
import assert from "node:assert";
import { checkChapter } from "./grade3-helpers.js";
import { BOOK_A_2020, NEW_2020A } from "../lib/tests/grade3/book2020a.js";

test("2020 Book A: new question types (patterns, 11s and 12s)", async () => { await checkChapter(NEW_2020A); });
test("2020 Book A: six chapters, every lesson has question types", () => {
  assert.deepEqual(BOOK_A_2020.map((c) => c.n), [1, 2, 3, 4, 5, 6]);
  for (const c of BOOK_A_2020) for (const l of c.lessons) assert.ok(l.sources.length >= 2, `${l.id}`);
});
