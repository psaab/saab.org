// The home page's level/subject layout covers the catalog exactly once.
import test from "node:test";
import assert from "node:assert";
import { CATALOG } from "../lib/catalog.js";
import { LEVELS } from "../lib/levels.js";

test("every catalog entry is in exactly one level and subject group", () => {
  const placed = LEVELS.flatMap((l) => l.groups.flatMap((g) => g.ids));
  assert.equal(new Set(placed).size, placed.length, "no test placed twice");
  assert.deepEqual([...placed].sort(), CATALOG.map((e) => e.id).sort());
});
