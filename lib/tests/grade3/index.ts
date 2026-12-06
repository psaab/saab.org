// Grade 3: 18 third-grade math topics — each a suite of the generic framework
// (lib/suite.ts) with a topic test (all lessons mixed) and single-lesson
// practice. See docs/GRADE3_PLAN.md.
import type { TestDef } from "../types";
import { suite, kind, mixedKind, fixed } from "../../suite";
import type { Chapter } from "./types";
import { BOOK_A_2020 } from "./book2020a";
import { A8 } from "./booka-a8";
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

const [CH1, CH2, CH3, CH4, CH5, CH6] = BOOK_A_2020;

interface Topic { id: string; title: string; chapter: Chapter }
const GRADE3_TOPICS: Topic[] = [
  { id: "grade3-2020a-1", title: "Numbers to 10,000", chapter: CH1 },
  { id: "grade3-2020a-2", title: "Addition Within 10,000", chapter: CH2 },
  { id: "grade3-2020a-3", title: "Subtraction Within 10,000", chapter: CH3 },
  { id: "grade3-2020a-4", title: "Multiplication Tables (6–9, 11, and 12)", chapter: CH4 },
  { id: "grade3-2020a-5", title: "Multiplication", chapter: CH5 },
  { id: "grade3-a8", title: "Division", chapter: A8 },
  { id: "grade3-2020a-6", title: "Word Problems and Bar Models", chapter: CH6 },
  { id: "grade3-ch7", title: "Fractions", chapter: CH07 },
  { id: "grade3-money", title: "Money", chapter: EX_MONEY },
  { id: "grade3-ch10", title: "Time", chapter: CH10 },
  { id: "grade3-time-temp", title: "Adding and Subtracting Time; Temperature", chapter: EX_TIMETEMP },
  { id: "grade3-ch8", title: "Mass and Liquid Volume", chapter: CH08 },
  { id: "grade3-length", title: "Metric Length and Measurement", chapter: EX_LENGTH },
  { id: "grade3-customary", title: "Customary Length, Weight, and Capacity", chapter: EX_CUSTOMARY },
  { id: "grade3-ch9", title: "Area and Perimeter", chapter: CH09 },
  { id: "grade3-ch11", title: "Graphs and Line Plots", chapter: CH11 },
  { id: "grade3-ch12", title: "Angles, Lines, and Shapes", chapter: CH12 },
  { id: "grade3-shapes", title: "Congruent Figures and Symmetry", chapter: EX_SHAPES },
];

const ANSWERS = ["original", "mc", "typed"] as const;

export const GRADE3_TESTS: TestDef[] = GRADE3_TOPICS.map(({ id, title, chapter }) => suite({
  id,
  title: `Grade 3 · ${title}`,
  intro: `${chapter.question} Practise all lessons mixed together, or focus on one lesson at a time. Every problem has fresh numbers, a hint, and a worked solution.`,
  // Every problem knows its lesson (the skill whose level it counts for), also in the mixed kind.
  kinds: ((lessons) => [mixedKind("All lessons mixed", lessons), ...lessons])(
    chapter.lessons.map((l) => kind(l.title, fixed(l.sources), `Objective: ${l.objective}`))),
  answers: [...ANSWERS],
  counts: [5, 10, 15, 20, 25],
}));
