// Imported banks: vocabulary lists and the California DMV test.
import { mulberry32 } from "../rng";
import { VOCAB_META, VOCAB_LANG, VOCAB_CODE, loadVocab, vocabTest, loadDmv, dmvTest } from "../banks";
import type { TestDef } from "./types";

// Block choices are computed from the list size at import time (see
// scripts/import-data.py); kept static so the setup card renders without
// downloading the list.
export const VOCAB_ROWS: Record<string, number> = { "vocab-sat": 3456, "vocab-toefl": 872, "vocab-french": 2003, "vocab-spanish": 2002, "vocab-german": 2015 };
const BLOCK = 30;
const blocks = (n: number) => ["Random words from the whole list", ...Array.from({ length: Math.ceil(n / BLOCK) }, (_, i) => `Words ${i * BLOCK + 1} to ${Math.min((i + 1) * BLOCK, n)}`)];

export const BANK_TESTS: TestDef[] = [
  ...Object.entries(VOCAB_META).map(([id, m]): TestDef => ({
    id, title: m.title, counts: [10, 20, 30, 40, 50], recall: true,
    intro: "Pick the meaning of each word. Practice the whole list at random, or learn it 30 words at a time.",
    options: [{ label: "Which words?", choices: blocks(VOCAB_ROWS[id]) }],
    gen: async (seed, n, [b]) => {
      const rows = await loadVocab(id), r = mulberry32(seed);
      const pick = b === 0 ? rows : rows.slice((b - 1) * BLOCK, b * BLOCK);
      // (gloss: what another language shows in the reader's own words, lib/i18n.ts.)
      const gloss = VOCAB_LANG[id] ? VOCAB_CODE[VOCAB_LANG[id]!] : "meaning";
      return vocabTest(r, pick, b === 0 ? n : Math.min(n, pick.length), VOCAB_LANG[id], rows).map((p) => ({ ...p, gloss }));
    },
  })),
  { id: "dmv", title: "California Written Driving Test", counts: [10, 20, 30, 40], recall: true,
    passMark: { pct: 0.83, note: "83% passes: 30 right out of 36 on the usual adult written test. The length and pass mark depend on the applicant — check dmv.ca.gov." },
    presets: [{ label: "Exam simulator", desc: "36 questions, answers shown at the end, 30 right to pass", n: 36, exam: true }],
    intro: "Practice questions like those on the California DMV written test, including road signs. This is not the DMV's own test; the explanations follow the current California Driver Handbook. No question repeats within a test.",
    gen: async (seed, n) => dmvTest(mulberry32(seed), await loadDmv(), n) },
];
