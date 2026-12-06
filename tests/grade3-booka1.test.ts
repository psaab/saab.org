import test from "node:test";
import { checkChapter } from "./grade3-helpers.js";
import { A1 } from "../lib/tests/grade3/booka-a1.js";
import { A2 } from "../lib/tests/grade3/booka-a2.js";
import { A3 } from "../lib/tests/grade3/booka-a3.js";
import { A4 } from "../lib/tests/grade3/booka-a4.js";
import { A5 } from "../lib/tests/grade3/booka-a5.js";

test("book A chapter 1: numbers to 10,000", async () => { await checkChapter(A1); });
test("book A chapter 2: mental math and estimation", async () => { await checkChapter(A2); });
test("book A chapter 3: addition up to 10,000", async () => { await checkChapter(A3); });
test("book A chapter 4: subtraction up to 10,000", async () => { await checkChapter(A4); });
test("book A chapter 5: bar models", async () => { await checkChapter(A5); });
