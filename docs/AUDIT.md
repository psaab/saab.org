# Audit of the original saab.org CGIs (December 2026)

A deep, read-only audit of every test on the legacy Perl site (`./saab`,
git-ignored) against this rewrite, done before the content port that
replaced the rewrite's placeholder generators. The four detailed reports
are in [docs/audit/](audit/); this page is the summary and the record of
what was done about each finding.

| Report | Scope |
|---|---|
| [audit/engine.md](audit/engine.md) | `calculus.cgi`, `hsm.cgi`, `actuarial.cgi` and `mylibmath2300Jax.cgi`: kinds, caps, template contract, markup, defects |
| [audit/mc-moe.md](audit/mc-moe.md) | MATHCOUNTS (`mc.cgi`, `mathc_table.cgi`), SAT (`sat.cgi`), the 28 maths-online tests |
| [audit/drills.md](audit/drills.md) | Every MathDrill, timed attack, worksheet, youngsters' drill, fraction calculator, amortization |
| [audit/inventory.md](audit/inventory.md) | Vocabulary, DMV, uploads, data quality, and every test-like CGI not in TEST_MAP |

## Headline: the rewrite had kept the names, not the content

| Suite | Original | Rewrite before this work | Now |
|---|---|---|---|
| Calculus | 1,175 templates in 13 kinds | 1 template per kind | 1,172 templates, run from the originals |
| High School | 1,833 slots (924 unique) in 4 kinds | 1 per kind | 1,805 templates (typed-answer ones included) |
| Actuarial | 1,633 templates, 5 exams | 1 per exam | 1,628 templates |
| MATHCOUNTS | 553 templates, by topic and round | 4 toy generators (one nonsensical) | 551 templates, MC or typed answers |
| MATHCOUNTS 157 | 157 one-by-one problems | 3 templates labelled "Problem i of 157" | all 157, in order |
| maths online | 199 items + 3 random pools (101 graphs, 84 term pairs, 51 f/f′ pairs) | 28 one-liners | every item and pool; puzzles as drag-or-click boards scored per pair, associations as sorting |
| Elementary series (2021–23) | ~380 templates, 7,579 pictures — never on the home page | absent | 381 templates in 11 topics, plus 16 one-topic drills (category Elementary) |
| MathDrills | 11 drills with levels, modes, textual answers | different questions (e.g. "larger root" for factoring) | faithful ports incl. typed factorisations, systems of 2–4 variables, lowest terms |
| SAT Math | `sat.cgi` serves 0 problems (its bank directory is an empty symlink) | 4-template generator | removed — there is no original bank to port |

Problems from the original banks are produced by running the original
Perl templates offline ([scripts/import-banks.py](../scripts/import-banks.py)
with the harnesses in [scripts/legacy/](../scripts/legacy/)), several
parameter sets per template, then sanitizing the HTML and fixing the few
MathJax-2 constructs MathJax 4 rejects. Math is rendered with MathJax 4,
as the original used MathJax 2. Every variant's math is checked with
MathJax at import time. Every template is served except 8 that are empty
or placeholders in the original (the import prints them); the original's
own markup defects (typos such as `\theat`, reversed delimiters, TeX outside
math, unbraced `\text`, `->` for arrows, function names and English set as
italic variables) are repaired by general rules or a per-template patch
table (`ENGINE_PATCH`) in the importer, each with a comment.

## Defects found in the original, and what happened to them

**Security (all fixed by construction — nothing runs on a server now):**
remote code execution through `eval()` of student answers (sdv, percent,
workcompletion, act); shell injection and arbitrary file writes through
hidden form fields fed to `open()`/`system("rm -f …")` (vocab, vocab_up,
dmv, worksheet); arbitrary file reads (fruitaddition); stored XSS via
uploads; reflected XSS everywhere; answers in hidden fields and cookies
(forgeable scores); one shared temp file for all DMV users.

**Content (fixed in the import or the ports):**
- Empty / blank-key / placeholder templates (`examm/p42`, `examc/p251–252`,
  `calc1part4/p77`, `calc3part4/p62`, `hsm p261`, `calc1part1/p25`): dropped.
- Duplicate choices and answers repeated as distractors: de-duplicated;
  variants left with fewer than 3 choices are dropped.
- `AddNoise` distractors (answer ±1, ±2 …) gave the answer away (it was the
  middle value most of the time). Where all distractors are such noise they
  are re-drawn so the answer's position is uniform; hand-written distractors
  are kept. (Actuarial is still middle-heavy because most of its distractors
  are hand-calculated, deliberately.)
- `$gridin` leaked between HSM problems, turning MC questions into text boxes
  expecting `\(c\)`: each template now runs isolated; true typed-answer
  templates are offered as typed questions.
- MATHCOUNTS `p187` typo, Perl-5.40 incompatibilities (`defined(@x)`,
  `Switch.pm`, missing `CGI.pm`): handled in the harnesses.
- DMV: a glued line in `TheTest` (one question lost), 22 duplicated
  questions, 40 sign questions showing raw `<img>` markup (7 with lost
  pictures): split, de-duplicated, pictures shipped, unanswerable ones dropped.
- Vocabulary: SAT/TOEFL lists are cp1252 (9 garbled words), ~240 duplicate
  rows per language list, 4 choices instead of the original 5, a 2-word final
  TOEFL block that froze the browser: all fixed.
- Drills: fraction.cgi crashed on a zero result, Fraction Attack could never
  mark 0 right, singular linear systems, negative subtraction results,
  "+ -3", "1x" terms: fixed in the ports.

**The elementary one-topic pages** (inventory §2.3, orphans that ran only
by direct URL) are each a test now, in lib/tests/elementary/. Drills that
served bank templates use the same subsets and hints (area & perimeter,
measurement, place value, multiples & factors, primes, shapes,
parallel/perpendicular); the two templates the import drops (geometry
p21–22, multfact p23) are ported. Drills that generated inline (add/subtract
time, converting time, reading a clock, equivalent and comparing fractions,
fractions of a picture, mixed/whole/number-line fractions, long division)
are ported with their kinds, ranges, distractors, hints and solutions; their
Mathematica GIFs are redrawn as SVG. `timeaddition.cgi` turned out to be a
copy of `fractionmixed.cgi`; "Elapsed time on a number line" serves the
number-line templates of the time bank (p9, p18–27, p29–32) instead. Fixed
on the way: readtime's "minutes to" distractor (always 1–3 minutes),
`n/n` mixed-number distractors, the long-division solution that boxed the
divisor, duplicate letters in the perpendicular-segments lists.

**Not reproduced on purpose:** answers in cookies, server temp files,
Mathematica shell-outs, Java applets, the "trig identities" pop-up buttons.

## Closed since the audit

- Accents in the French/Spanish/German lists (stripped in 2002: `gruen`,
  `pequeno`) are restored by `scripts/import-data.py` from the Debian word
  lists, only where exactly one accented spelling exists (about 1,000 words).
- Uploaded word lists are looked up in the original's 167,190-word
  dictionary (`ALLWORDSNEW`, Webster 1913, `public/dict/`), not just the
  built-in lists.
- maths-online puzzles are real boards (drag or click-to-pair, scored per
  pair); the factor drill is scored per factor (partial credit).
- The orphaned elementary one-topic pages are tests of their own.
- Math is MathJax 4 again; function names and English inside the templates'
  math are typeset as operators and text by the importer.
- Math the originals typed as text (`Pi R^2/2`, `sqrt(3)`, `x<sup>2</sup>`,
  integrals built from nested tags, `<math>`), mostly in MATHCOUNTS, maths
  online and the actuarial exams, is LaTeX now (`scripts/plainmath.py`).

## Known gaps (not done)

- `ablerkennen` (f ↔ f′) is still the original GIFs: the page's data script
  only builds `<IMG SRC="images_fkt/f{i}.gif">` / `images_abl/a{i}.gif` tags
  (no formulas anywhere), so redrawing them as SVG would mean identifying 51
  curves by hand. `erkennen` also shows its original graph GIFs, although
  its formulas are known.
- The tiny "fraction pie viewer" and the long addition/subtraction tables
  (inventory §2.4) are not ported.
