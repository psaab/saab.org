---
name: math-content-qa
description: >-
  Use this skill to audit generated math problems, solutions, distractors, and
  SVG diagrams for pedagogical accuracy, clarity, grammar, and visual defects
  beyond what automated unit tests catch.
---

# Math Content & Visual QA

Automated tests (`npm test`) verify determinism, MathJax parsing, and that the keyed answer grades right—they do **not** catch ambiguous prompts, weak distractors, plain-text math leaks, grammar bugs, or overlapping SVG labels. Use this skill when reviewing new or modified chapters, drills, or bank imports.

## Steps

1. **Sample generated problems** across seeds and answer modes using the bundled sampler:
   ```bash
   node .agents/skills/math-content-qa/scripts/sample-problems.mjs <test-id> [count=8] [seed=42] [opts=0.0]
   ```
   Example:
   ```bash
   node .agents/skills/math-content-qa/scripts/sample-problems.mjs grade3-2020a-4 10 17 3.1
   ```
   Pass `--svg-dir /tmp/qa-svgs` to also extract embedded `data:image/svg+xml` diagrams to `.svg` files for inspection.

2. **Audit every sampled problem against the rubric**:
   - **Mathematical correctness**: Independently recompute the answer from the prompt (do not trust the generator's own formula).
   - **Unambiguous wording**: Ensure rounding rules, units, and exact-form requirements (e.g. lowest terms, mixed numbers) are stated clearly in the prompt.
   - **Distractor quality (MC mode)**: Check that distractors reflect plausible misconceptions, have no duplicates, and don't leak the answer by always bracketing it symmetrically or standing out in format/length.
   - **LaTeX hygiene**: Flag any plain-text fractions (`3/4`), exponents (`x^2`), or raw `*` multiplication outside `$…$` / `\(…\)` in prompts, hints, or solutions (typed-answer format examples like `"e.g. 3/4"` are the only exception).
   - **Currency & prose**: Confirm currency uses `\$` (never accidentally parsed as math) and check singular/plural agreement (`1 hour` vs `2 hours`) and punctuation (no double periods `..`).
   - **Hint & solution usefulness**: Hints should nudge without giving away the answer; solutions should show the steps and explain common mistakes.

3. **Visually inspect diagrams** (if the test emits `image` or `graph`):
   - Run the `browser-verify` skill on the target test ID(s) and open the saved `-q.png` and `-a.png` screenshots with `read_file`.
   - Check for clipped `viewBox` edges, overlapping text labels, tiny unreadable fonts, or dark-mode contrast issues.

4. **Report or fix**:
   - List each defect with `test-id`, `seed`, `opts`, and exact source file/line.
   - For imported banks (`data/banks/*.json`), fix via the `legacy-bank-import` skill—never edit the JSON by hand.
   - Re-run `npm test` after fixes.
