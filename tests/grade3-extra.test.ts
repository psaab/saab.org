// Supplementary Grade 3 topics (Workbook 3B, 2018): every lesson, every question type, every answer mode.
import { test } from "node:test";
import { checkChapter } from "./grade3-helpers.js";
import { EX_MONEY } from "../lib/tests/grade3/extra-money.js";
import { EX_LENGTH } from "../lib/tests/grade3/extra-length.js";
import { EX_CUSTOMARY } from "../lib/tests/grade3/extra-customary.js";
import { EX_TIMETEMP } from "../lib/tests/grade3/extra-timetemp.js";
import { EX_SHAPES } from "../lib/tests/grade3/extra-shapes.js";

test("grade 3 extra: money", async () => { await checkChapter(EX_MONEY); });
test("grade 3 extra: metric length", async () => { await checkChapter(EX_LENGTH); });
test("grade 3 extra: customary units", async () => { await checkChapter(EX_CUSTOMARY); });
test("grade 3 extra: time and temperature", async () => { await checkChapter(EX_TIMETEMP); });
test("grade 3 extra: congruence and symmetry", async () => { await checkChapter(EX_SHAPES); });
