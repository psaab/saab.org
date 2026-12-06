# Curriculum Chapter Checklist

## Before writing code
- [ ] Confirm lesson objectives and curriculum definitions (e.g. Grade 3 trapezoid = *exactly one* pair of parallel sides).
- [ ] Check existing helpers in `lib/tests/grade3/svg.ts`, `pictures-booka1.ts`, `pictures-booka2.ts`, and `pictures-extra.ts` before adding duplicates.

## Generator quality
- [ ] Pure and deterministic in `(r, k, mode)`—no `Math.random()`, no `Date.now()`.
- [ ] Every lesson has `>= 2` question types (`sources`); every source has `size >= 2` (typically 3–6) and produces `>= 20` distinct questions across 120 seeds.
- [ ] Distractors model real student misconceptions (off-by-one regrouping, swapped numerator/denominator, wrong place value, wrong operation) rather than random offsets.
- [ ] Worked `solution` explains *why* the answer is right and addresses the main misconception.
- [ ] Singular/plural wording checked for `1` vs `n` (e.g. `1 slice` vs `3 slices`).
- [ ] No plain-text fractions (`3/4`) or exponents (`x^2`) in prompts/solutions; use LaTeX (`$\frac{3}{4}$`, `$x^2$`).
- [ ] Currency uses `\$` (never unescaped `$`).

## SVG pictures
- [ ] Drawn via `svgDoc(w, h, body, wide?)` on `#fff` background using palette constants from `svg.ts`.
- [ ] Adequate padding around labels so text never clips at the `viewBox` edges.
- [ ] Picture-choice questions use `html: true`, `\(…\)` math, and `imgChoice(src, alt)`.
- [ ] Unit test asserts picture geometry/counts match the graded answer.

## Wiring & metadata
- [ ] Exported from chapter file and added to `lib/tests/grade3/index.ts`.
- [ ] Added to `lib/catalog.ts` with matching `id`, `category`, and `group`.
- [ ] `npm run grade3-meta` re-run so `lib/tests/grade3/meta.json` matches `index.ts`.
- [ ] `docs/GRADE3_PLAN.md` updated with chapter table and totals.
