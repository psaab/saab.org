// Checks every Grade 3 chapter module must pass (used by tests/grade3-*.test.ts).
import assert from "node:assert";
import { mulberry32 } from "../lib/rng.js";
import { grade } from "../lib/grade.js";
import { renderMath, renderHtmlMath } from "../lib/mathrender.js";
import type { Chapter } from "../lib/tests/grade3/types.js";
import type { Problem } from "../lib/problem.js";
import type { AnswerMode } from "../lib/suite.js";
import { rightInput } from "./helpers.js";

let mj: Promise<{ tex2svgPromise(t: string, o: { display: boolean }): Promise<unknown> }> | null = null;
const mathjax = () => (mj ??= require("mathjax").init({
  loader: { load: ["input/tex", "output/svg"] },
  tex: { packages: { "[-]": ["noundefined"] }, formatError: (_: unknown, err: Error) => { throw err; } },
}));
const SPAN = /<span class="mj" data-display="([01])">([\s\S]*?)<\/span>/g;
const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const seenTex = new Map<string, string | null>();

/** A wrong input of the right shape (must NOT be graded right). */
function wrongInput(p: Problem) {
  if (p.answerIndices) return { checked: [] as number[] };
  if (p.choices) return { picked: (p.answerIndex! + 1) % p.choices.length };
  if (p.fields) return { fields: p.fields.map(() => "987654") };
  return { input: "987654" };
}

/** Every lesson's every source, every mode, many seeds: valid, gradable, deterministic, valid LaTeX and SVG. */
export async function checkChapter(ch: Chapter, seeds = 120) {
  const MJ = await mathjax();
  assert.ok(ch.lessons.length >= 2, `chapter ${ch.n}: lessons`);
  for (const l of ch.lessons) {
    assert.ok(l.sources.length >= 2, `${l.id}: at least two question types`);
    for (const [si, s] of l.sources.entries()) for (const mode of ["original", "mc", "typed"] as AnswerMode[]) {
      const prompts = new Set<string>();
      for (let seed = 1; seed <= seeds; seed++) {
        const k = seed % s.size;
        const p = s.make(mulberry32(seed), k, mode), again = s.make(mulberry32(seed), k, mode);
        const where = `${l.id} type ${si} ${mode} seed ${seed}`;
        assert.deepEqual(JSON.stringify(p, (_k, v) => typeof v === "function" ? String(v) : v), JSON.stringify(again, (_k, v) => typeof v === "function" ? String(v) : v), `${where}: not deterministic`);
        assert.ok(p.prompt && p.solution, `${where}: empty prompt/solution`);
        assert.ok(!/undefined|NaN|\[object/.test(p.prompt + p.solution + (p.choices ?? []).join()), `${where}: ${p.prompt}`);
        if (mode === "mc") assert.ok(p.choices && p.choices.length >= 3 && p.choices.length <= 5, `${where}: mc needs 3–5 choices`);
        if (p.choices) assert.equal(new Set(p.choices).size, p.choices.length, `${where}: duplicate choices ${p.choices}`);
        assert.ok(grade(p, rightInput(p)), `${where}: right answer graded wrong: ${p.prompt.slice(0, 120)}`);
        assert.ok(!grade(p, wrongInput(p)), `${where}: wrong answer graded right: ${p.prompt.slice(0, 120)}`);
        if (p.image) assert.ok(p.image.startsWith("data:image/svg+xml,") && decodeURIComponent(p.image).includes("</svg>"), `${where}: image`);
        prompts.add(p.prompt + (p.image ?? ""));
        for (const t of [p.prompt, p.solution, p.hint, p.answerLabel, ...(p.choices ?? []), ...(p.fields ?? []).map((f) => f.label)]) {
          if (!t) continue;
          for (const m of (p.html ? renderHtmlMath(t) : renderMath(t)).matchAll(SPAN)) {
            const tex = unesc(m[2]), key = m[1] + tex;
            if (!seenTex.has(key)) {
              try { await MJ.tex2svgPromise(tex, { display: m[1] === "1" }); seenTex.set(key, null); }
              catch (e) { seenTex.set(key, (e as Error).message); }
            }
            assert.equal(seenTex.get(key), null, `${where}: bad LaTeX ${tex}: ${seenTex.get(key)}`);
          }
        }
      }
      assert.ok(prompts.size >= Math.min(20, seeds / 3), `${l.id} type ${si} ${mode}: only ${prompts.size} different questions in ${seeds} seeds`);
    }
  }
}
