---
name: curriculum-chapter
description: >-
  Use this skill when adding, editing, or reorganizing Grade 3 (or future grade)
  curriculum chapters, lessons, question types, or parametric SVG diagrams in
  lib/tests/grade3/.
---

# Curriculum Chapter Authoring

Use this workflow when creating a new curriculum chapter, adding a question type to an existing lesson, or regrouping chapters for a new textbook edition.

## Core Invariants

1. **Original problems only**: Align to lesson objectives and definitions, but generate all numbers, names, contexts, and SVG diagrams fresh—never copy textbook wording or art.
2. **All three answer modes**: Every `Source` (`generator(size, make)`) must support `"original"`, `"mc"`, and `"typed"`.
   - `"mc"`: 3–5 distinct choices with misconception-based distractors explained in `solution`.
   - `"typed"`: numeric/text/fields answer where natural; fall back to MC only when typing is awkward (e.g. choosing among pictures).
3. **Math & currency**: Write real LaTeX (`\frac`, `\times`, `\div`, `\square`, `4{,}562`). Escape currency as `\$` (works both in plain text and inside `$…$` / `\(…\)`).
4. **SVG pictures**: Build with `svgDoc` / `text` / `imgChoice` from `lib/tests/grade3/svg.ts`. Always draw on a white `#fff` canvas so diagrams stay legible in dark mode; pass `wide = true` (`id="widepic"`) for wide diagrams.
5. **Preserve shared links**: Never reorder or delete existing `id`s or `OptionGroup` indices in `lib/tests/grade3/index.ts`. Append new parts/kinds at the end so `?seed=&o=&n=` URLs keep working.

## Procedure

### Adding a new chapter or question type

1. Review [checklist.md](./references/checklist.md) and [chapter-skeleton.ts](./examples/chapter-skeleton.ts).
2. Add or edit the chapter module in `lib/tests/grade3/` (and its parametric SVG module if it draws pictures).
   - Give every lesson a concise one-sentence `objective`—the setup UI displays it automatically when the lesson is chosen.
   - For clue or missing-digit puzzles, verify uniqueness by brute force (see `solveColumn` in `lib/tests/grade3/pictures-booka1.ts`).
3. Wire new chapters into:
   - `lib/tests/grade3/index.ts` (append to the right `Part`, using `Set` deduplication if question types are shared across editions).
   - `lib/catalog.ts` (include `category: "Grade 3"` and the appropriate `group`).
   - `docs/GRADE3_PLAN.md` (update counts, lesson table, and objectives).
4. Add or update the chapter's unit test in `tests/grade3-*.test.ts`:
   - Call `await checkChapter(CH)` (runs 120 seeds × 3 modes, checks determinism, MathJax parsing, distinct choices, right/wrong grading, SVG validity, and ≥20 distinct prompts).
   - Add domain assertions that verify generated SVGs match their answers (shaded counts, ruler marks, angles, grid areas, etc.; see `tests/grade3-ch07.test.ts` and `tests/grade3-ch12.test.ts`).

### Regrouping chapters for an edition (like `book2020a.ts`)

1. Reuse existing `Lesson` / `Source` objects with `from(...)` and `Set` deduplication so Year Review counts shared question types once.
2. Keep older edition test IDs intact under their own `Part` and catalog `group`.
3. Add a test verifying only the *new* question types via `checkChapter` plus structural assertions on every regrouped chapter (`tests/grade3-2020a.test.ts`).

## Validation (Required)

1. Regenerate lazy metadata (failing to run this breaks `tests/grade3-meta.test.ts`):
   ```bash
   npm run grade3-meta
   ```
2. Run typecheck, tests, and production build:
   ```bash
   npm run typecheck && npm test && npm run build
   ```
3. Visually verify at least one rendered question + worked solution in headless Chrome (activate the `browser-verify` skill) and run a pedagogical spot-check (activate `math-content-qa`).
