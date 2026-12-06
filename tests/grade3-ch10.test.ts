import test from "node:test";
import assert from "node:assert";
import { checkChapter } from "./grade3-helpers.js";
import { CH10, fmt, dur } from "../lib/tests/grade3/ch10.js";

test("chapter 10", async () => { await checkChapter(CH10); });

test("chapter 10 time formatting", () => {
  assert.equal(fmt(16 * 60 + 23), "4:23 p.m.");
  assert.equal(fmt(9 * 60 + 5), "9:05 a.m.");
  assert.equal(fmt(720), "12:00 noon");
  assert.equal(fmt(24 * 60 + 15), "12:15 a.m.");
  assert.equal(dur(130), "2 h 10 min");
  assert.equal(dur(45), "45 min");
  assert.equal(dur(180), "3 h");
});
