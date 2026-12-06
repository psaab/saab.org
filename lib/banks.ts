// Question banks imported from the legacy site (scripts/import-data.py):
// vocab word lists from saab/words/*.all, DMV questions from saab/TheTest (607 Qs).
import { Rng, ri, shuffle } from "./rng";
import type { Problem } from "./generators";
import sat from "../data/vocab-satshuffled.json";
import toefl from "../data/vocab-tofelshuffled.json";
import french from "../data/vocab-french.json";
import spanish from "../data/vocab-spanish.json";
import german from "../data/vocab-german.json";
import dmvData from "../data/dmv.json";

export const VOCAB_LISTS: Record<string, { title: string; rows: string[][] }> = {
  "vocab-sat": { title: "SAT Vocabulary (3,457 words)", rows: sat as string[][] },
  "vocab-toefl": { title: "TOEFL Vocabulary", rows: toefl as string[][] },
  "vocab-french": { title: "English → French Vocabulary", rows: french as string[][] },
  "vocab-spanish": { title: "English → Spanish Vocabulary", rows: spanish as string[][] },
  "vocab-german": { title: "English → German Vocabulary", rows: german as string[][] },
};
export function vocabProblem(r: Rng, rows: string[][], custom = false): Problem {
  const i = ri(r, 0, rows.length - 1), [word, def] = rows[i];
  const wrong = new Set<string>();
  while (wrong.size < 3) { const d = rows[ri(r, 0, rows.length - 1)][1]; if (d !== def) wrong.add(d); }
  const all = shuffle(r, [def, ...wrong]);
  return { prompt: `What does “${word}” mean?`, choices: all, answerIndex: all.indexOf(def),
    solution: `“${word}” — ${def}.${custom ? "" : " (From the original saab.org word list.)"}` };
}
interface DmvQ { q: string; correct: string; wrong: string[] }
export function dmvProblem(r: Rng): Problem {
  const item = (dmvData as DmvQ[])[ri(r, 0, dmvData.length - 1)];
  const all = shuffle(r, [item.correct, ...item.wrong.slice(0, 3)]);
  return { prompt: item.q, choices: all, answerIndex: all.indexOf(item.correct),
    solution: `Correct answer: ${item.correct}` };
}
export const DMV_COUNT = (dmvData as DmvQ[]).length;
