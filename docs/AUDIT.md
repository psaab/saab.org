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
| Calculus | 1,175 templates in 13 kinds | 1 template per kind | 1,161 templates, run from the originals |
| High School | 1,833 slots (924 unique) in 4 kinds | 1 per kind | 1,801 templates (typed-answer ones included) |
| Actuarial | 1,633 templates, 5 exams | 1 per exam | 1,589 templates |
| MATHCOUNTS | 553 templates, by topic and round | 4 toy generators (one nonsensical) | 551 templates, MC or typed answers |
| MATHCOUNTS 157 | 157 one-by-one problems | 3 templates labelled "Problem i of 157" | all 157, in order |
| maths online | 199 items + 3 random pools (101 graphs, 84 term pairs, 51 f/f′ pairs) | 28 one-liners | every item and pool; puzzles as matching, associations as sorting |
| Elementary series (2021–23) | ~380 templates, 7,579 pictures — never on the home page | absent | 379 templates in 11 topics |
| MathDrills | 11 drills with levels, modes, textual answers | different questions (e.g. "larger root" for factoring) | faithful ports incl. typed factorisations, systems of 2–4 variables, lowest terms |
| SAT Math | `sat.cgi` serves 0 problems (its bank directory is an empty symlink) | 4-template generator | removed — there is no original bank to port |

Problems from the original banks are produced by running the original
Perl templates offline ([scripts/import-banks.py](../scripts/import-banks.py)
with the harnesses in [scripts/legacy/](../scripts/legacy/)), several
parameter sets per template, then sanitizing the HTML and converting the
MathJax-2 markup for KaTeX. Every variant's math is checked with KaTeX at
import time; 56 of 5,694 templates (1%) have math broken in the original
and are left out (the import prints them).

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

**Not reproduced on purpose:** answers in cookies, server temp files,
Mathematica shell-outs, Java applets, the "trig identities" pop-up buttons.

## Known gaps (not done)

- French/Spanish/German lists had their accents stripped in 2002
  (`gruen`, `pequeno`); restoring them needs a dictionary pass.
- The upload-and-look-up vocab mode used a 167,906-entry dictionary
  (`ALLWORDSNEW`, Webster 1913); the rewrite looks words up in the built-in
  lists only.
- maths-online puzzles are asked one tile at a time rather than as a
  drag-and-drop board; `ablerkennen` (f ↔ f′) is still the original GIFs.
- The orphaned elementary one-topic pages (area & perimeter, reading a clock,
  …) are covered by the Elementary suite's topics rather than separate pages.
- Factor drill scoring is per problem, not per factor (would need partial
  credit in the Runner).
