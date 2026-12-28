# Correcting the imported problems

The imported problems (MATHCOUNTS, calculus, high school, actuarial, elementary: `data/banks/`) are
never edited by hand. A correction is an entry in `data/edits/<suite>.json`, put on top of the
import whenever a bank is loaded (`lib/edits.ts`, `loadBank` in `lib/legacy.ts`), so a re-import
keeps it and removing the entry undoes it.

## In the editor

1. Open <https://tests.saab.org/cms> and sign in with a fine-grained GitHub token (only this
   repository; Contents and Pull requests, read and write). From then on the site shows **Edit this
   problem** under every imported problem, in that browser only, until you sign out.
2. Start new edits, or continue an open pull request. Pick the group of problems and search by any
   words, a number, or an id (`p553`).
3. Correct any text. A problem is stored in several versions with other numbers: **Same change in
   the other versions** repeats a correction there, and says which versions it couldn't. **Replace in
   every version** is a plain find and replace within the problem.
4. **Hide this problem** takes one with a hopeless answer key out of every test. (It moves the
   others along, so an old link or a stored review may show another problem. The 157 numbered
   MATHCOUNTS problems can't be hidden.)
5. A new English sentence needs its French, Spanish and Arabic; the page asks for them, and offers
   the old sentence's translation to start from. A change to numbers or formulas alone needs none.
6. **Commit.** Everything goes in one commit on a `cms/…` branch, with a pull request that CI checks.
   It reaches the site when the pull request is merged and deployed (`npm run deploy`).

Nothing can be committed while a formula can't be read by MathJax, a tag is unsafe or not closed,
two choices are the same, the right answer isn't graded right, or a translation is missing
(`lib/edits-check.ts`). `npm test` checks the same (`tests/edits.test.ts`).

## The file

`texts`: `bank`, `id`, `v` (version, from 0), `f` (`q` question, `a` right answer, `s` solution, `d0`,
`d1`, … wrong choices), `from` (the imported text) and `to`. `hidden`: `bank`, `id`, `why`. When a
re-import changes a text under a correction, the correction no longer applies and `npm test` names it.

A mistake the originals repeat in many problems still belongs in the importer (`PLAIN_FIX` in
`scripts/plainmath.py`, the fixes in `scripts/import-banks.py`).

## Checking the editor

`node scripts/cms-check.mjs <baseUrl> <outdir>` plays a whole session in headless Chrome against a
pretend GitHub (nothing leaves the machine). CI runs it.
Vocabulary, the driving test, maths online and generated problems are not editable there yet.
