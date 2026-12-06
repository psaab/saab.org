// Grade 3: one test per chapter — the whole chapter or any single lesson —
// and a year review. Book A (chapters 1–9), Book B (chapters 7–12) and the
// Workbook's extra topics; each test is a suite of the generic framework
// (lib/suite.ts) over the chapters' generators. See docs/GRADE3_PLAN.md.
import type { TestDef } from "../types";
import { suite, kind, fixed } from "../../suite";
import type { Chapter } from "./types";
import { A1 } from "./booka-a1";
import { A2 } from "./booka-a2";
import { A3 } from "./booka-a3";
import { A4 } from "./booka-a4";
import { A5 } from "./booka-a5";
import { A6 } from "./booka-a6";
import { A7 } from "./booka-a7";
import { A8 } from "./booka-a8";
import { A9 } from "./booka-a9";
import { CH07 } from "./ch07";
import { CH08 } from "./ch08";
import { CH09 } from "./ch09";
import { CH10 } from "./ch10";
import { CH11 } from "./ch11";
import { CH12 } from "./ch12";
import { EX_MONEY } from "./extra-money";
import { EX_LENGTH } from "./extra-length";
import { EX_CUSTOMARY } from "./extra-customary";
import { EX_TIMETEMP } from "./extra-timetemp";
import { EX_SHAPES } from "./extra-shapes";
import { BOOK_A_2020 } from "./book2020a";

export interface Part { name: string; chapters: Chapter[]; id: (ch: Chapter) => string; label: (ch: Chapter) => string }
/** Book A, 2020 edition (chapters 1–6), mostly the question types below regrouped. */
export const BOOK_A: Part = {
  name: "Book A", chapters: BOOK_A_2020,
  id: (ch) => `grade3-${ch.key}`, label: (ch) => `Book A, Chapter ${ch.n}`,
};
/** Book A of the 2015/2018 editions (chapters 1–9, incl. long division). Ids kept from before. */
export const BOOK_A_OLD: Part = {
  name: "Book A, 2015/2018 edition", chapters: [A1, A2, A3, A4, A5, A6, A7, A8, A9],
  id: (ch) => `grade3-${ch.key}`, label: (ch) => `Book A (2015/2018 ed.), Chapter ${ch.key!.slice(1)}`,
};
export const BOOK_B: Part = {
  name: "Book B", chapters: [CH07, CH08, CH09, CH10, CH11, CH12],
  id: (ch) => `grade3-ch${ch.n}`, label: (ch) => `Book B, Chapter ${ch.n}`,
};
export const WORKBOOK: Part = {
  name: "More topics", chapters: [EX_MONEY, EX_LENGTH, EX_CUSTOMARY, EX_TIMETEMP, EX_SHAPES],
  id: (ch) => `grade3-${ch.key}`, label: () => "Topic",
};
export const GRADE3_PARTS = [BOOK_A, BOOK_B, WORKBOOK, BOOK_A_OLD];

const all = (ch: Chapter) => [...new Set(ch.lessons.flatMap((l) => l.sources))];
// Editions share question types: count each once in reviews.
const allOf = (chs: Chapter[]) => [...new Set(chs.flatMap(all))];
const ANSWERS = ["original", "mc", "typed"] as const;

const chapterTest = (part: Part, ch: Chapter): TestDef => suite({
  id: part.id(ch), title: `Grade 3 · ${part.label(ch)}: ${ch.title}`,
  intro: `${ch.question} Take the chapter test (every lesson mixed, each kind of question once before any repeats) or practise one lesson. Every problem has fresh numbers, a hint and a worked solution.`,
  kinds: [kind("Chapter test — all lessons", fixed(all(ch))),
    ...ch.lessons.map((l) => kind(`Lesson ${l.id}: ${l.title}`, fixed(l.sources), `Objective: ${l.objective}`))],
  answers: [...ANSWERS], counts: [5, 10, 15, 20, 25],
});

export const GRADE3_TESTS: TestDef[] = [
  ...GRADE3_PARTS.flatMap((p) => p.chapters.map((ch) => chapterTest(p, ch))),
  suite({
    id: "grade3-review", title: "Grade 3 · Year Review",
    intro: "A cumulative review of third grade: the whole year, one book, or any chapter. Every kind of question comes up once before any repeats.",
    kinds: [
      kind("The whole year", fixed(allOf(GRADE3_PARTS.flatMap((p) => p.chapters)))),
      ...GRADE3_PARTS.map((p) => kind(p === WORKBOOK ? "More topics (money, length, customary units, time and temperature, symmetry)"
        : `${p.name} (chapters ${p === BOOK_A ? "1–6" : p === BOOK_B ? "7–12" : "1–9"})`, fixed(allOf(p.chapters)))),
      ...GRADE3_PARTS.flatMap((p) => p.chapters.map((ch) => kind(`${p === WORKBOOK ? ch.title : `${p.label(ch)}: ${ch.title}`}`, fixed(all(ch))))),
    ],
    answers: [...ANSWERS], counts: [10, 20, 30, 40],
  }),
];
