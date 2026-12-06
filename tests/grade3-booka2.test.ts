import test from "node:test";
import { checkChapter } from "./grade3-helpers.js";
import { A6 } from "../lib/tests/grade3/booka-a6.js";
import { A7 } from "../lib/tests/grade3/booka-a7.js";
import { A8 } from "../lib/tests/grade3/booka-a8.js";
import { A9 } from "../lib/tests/grade3/booka-a9.js";

test("Book A chapter 6", async () => { await checkChapter(A6); });
test("Book A chapter 7", async () => { await checkChapter(A7); });
test("Book A chapter 8", async () => { await checkChapter(A8); });
test("Book A chapter 9", async () => { await checkChapter(A9); });
