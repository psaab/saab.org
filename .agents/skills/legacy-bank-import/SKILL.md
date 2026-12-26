---
name: legacy-bank-import
description: >-
  Use this skill when repairing content, LaTeX, HTML, or image issues in
  imported problem banks (calculus, HSM, actuarial, MATHCOUNTS, elementary,
  maths-online, vocabulary, DMV) or re-running the legacy Perl/Node importers.
---

# Legacy Bank & Data Import

Never hand-edit generated files in `data/banks/*.json`, `data/vocab-*.json`, `data/dmv.json`, or `public/dict/*.json`. All fixes belong in the importers so regeneration stays reproducible.

## Prerequisites

- `./saab/` (read-only 39 GB legacy tree, git-ignored) and `/usr/bin/perl`.
- For `scripts/import-data.py`: Debian word lists (`wfrench`, `wspanish`, `wngerman`) in `/usr/share/dict` or `DICT_DIR` to restore French/Spanish/German accents.
- See [bank-map.md](./references/bank-map.md) for the exact suite → `./saab/` → harness → output file mapping.

## Workflow: Repairing a Bank Problem

1. **Locate the broken template** in `data/banks/` (note suite, kind, and `id` like `p42`) and inspect the original source under `./saab/` (read-only).
2. **Choose the right fix layer** in `scripts/import-banks.py`:
   - **General markup/LaTeX bug** (affects many templates): fix in `Clean` (HTML tag whitelist) or `fix_math` (TeX normalization).
   - **Math typed as text** ("Pi R^2/2", `x<sup>2</sup>`, `<math>`): fix the lexer or the formula builder in `scripts/plainmath.py`; an unbalanced bracket in one MATHCOUNTS template goes in its `PLAIN_FIX`. A changed formula changes phrase-book keys: run `npm run i18n` after re-importing.
   - **Single-template typo/unbalanced delimiter**: add a commented entry to `ENGINE_PATCH` explaining what was broken in the original template.
   - **Unusable/empty original template**: add to `ENGINE_DROP` with a comment.
   - **Perl 5.40 / harness issue**: fix in `scripts/legacy/engine-harness.pl`, `mc-harness.pl`, `mc157-harness.pl`, or `moe-extract.js`. Keep Perl hash-order pinning intact for reproducible output.
3. **Never import legacy defects**: do not reproduce `eval()`, `system()` calls, hidden answers, `$gridin` leaks between templates, or raw `<script>`/`onClick` attributes.
4. **Re-import just the affected bank**:
   ```bash
   python3 scripts/import-banks.py <bank>
   # <bank>: calculus | hsm | actuarial | mathcounts | mathcounts157 | elementary | moe
   ```
   Or for vocabulary / DMV / Webster dictionary:
   ```bash
   DICT_DIR=/path/to/dict python3 scripts/import-data.py
   ```
5. **Inspect the importer output**:
   - Check the `MathJax check` lines printed by `scripts/legacy/check-math.cjs` (which drops variants MathJax 4 cannot parse). Confirm your fix did not increase dropped variants/templates.
   - Check `git diff --stat data/ public/banks/` to confirm changes are scoped to the expected bank(s).

## Validation (Required)

1. Run `npm test` (validates every stored variant in both MC and typed modes, checks every referenced `public/` image exists on disk, and parses formulas with MathJax 4).
2. Run `npm run typecheck && npm run build`.
3. Visually verify the repaired problem in headless Chrome (activate `browser-verify`).
