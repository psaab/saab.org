# Where the content comes from

Every problem, word list and picture this site serves, with its source and what is known
about the right to use it. Hand-written (canned) problems record their own provenance per
item (`docs/CANNED.md`); this file covers everything else. Recorded 7 Dec 2026 from the
legacy tree (`./saab`, git-ignored) and the import scripts.

**Status words:** *own work*: written for saab.org or this rewrite. *Third party*: someone
else's work, shown with credit. *Not verified*: the source of the wording is not known, and
nobody has checked it against published material.

## Summary

| Content | Where it is | Size | Source | Status |
|---|---|---|---|---|
| Suites: Elementary (forab), High School, Calculus | `data/banks/{elementary,hsm,calculus}/` | 400 + 1,805 + 1,172 templates | Elias Saab's Perl templates | Own work |
| MATHCOUNTS-style problems | `data/banks/mathcounts*.json`, `public/banks/mathcounts/` | 551 + 157 templates, 66 pictures | Elias Saab's Perl templates (`saab/allmcp/`, `mathc_table.cgi`) | Own work; **wording not verified** (see below) |
| Actuarial exams P, FM, MFE, MLC, C | `data/banks/actuarial/`, pictures in `public/banks/img/` | 1,628 templates | Elias Saab's Perl templates (`saab/actuarial/`) | Own work; **wording not verified** (see below) |
| maths online (28 tests) | `data/banks/moe.json`, `public/banks/moe/` | 28 tests: 199 items + 3 random pools; 222 pictures | Mirror of *maths online*, University of Vienna (Franz Embacher, Petra Oberhuemer), at `saab/moe/moe/` | **Third party**, credited; no licence found (see below) |
| California written driving test | `data/dmv.json`, `public/dmv/` | 579 questions, 32 sign pictures | `saab/TheTest`, `saab/caimages/` | Own work for the questions; **sign pictures not verified** |
| Vocabulary: SAT, TOEFL, French, Spanish, German | `data/vocab-*.json` | 3,456 / 872 / 2,012 / 2,016 / 2,019 words | `saab/words/*.all` | Own work; **definitions not verified** |
| Lookup dictionary | `public/dict/` | 26 files, 167,906 entries | `saab/ALLWORDSNEW`: Webster's Revised Unabridged Dictionary (1913) | Public domain |
| MathDrills, timed drills, youngsters, elementary drills | `lib/tests/drills*`, `timed.ts`, `youngsters.ts`, `elementary/` | generators | Ports of the original CGIs, or new | Own work |
| Grade 3 track | `lib/tests/grade3/` (generators and SVG pictures) | 18 topics | Written for this rewrite. Follows the order of Math in Focus chapters; no text, numbers or pictures are copied | Own work |
| Explanations for maths online items and a few imported templates | `data/moe-why.json`, `WHY` in `lib/tests/suites.ts` | 154 items, 1 template | Written for this site | Own work |
| Canned problems | `data/canned/*.json`, `public/canned/` | 13 items, all `original` | Written in the editors | Own work (per-item `provenance`) |

## The legacy banks (Elias Saab)

The suites, MATHCOUNTS, actuarial, DMV and vocabulary content was written by
Elias Saab, PhD, for saab.org between 1999 and 2026. The site is his, and the
rewrite runs his templates unchanged: `scripts/import-banks.py` and `scripts/import-data.py`
regenerate everything from `./saab`. Fix content in those scripts, never in the JSON.

The importers change only presentation:
- they sanitize HTML and convert markup to LaTeX;
- they drop templates that are broken or that MathJax can't parse;
- they restore accents in the French, Spanish and German lists. This uses the Debian word lists
  `wfrench`, `wspanish` and `wngerman` as a lookup only; nothing from those lists is shipped.

### What still needs checking

- **MATHCOUNTS.** These are numeric templates in the style of MATHCOUNTS rounds (Sprint, Target,
  Team, Countdown). Some read like adaptations of published competition problems: for example,
  `allmcp/algebra/p100.cgi` multiplies a repunit by 1999. MATHCOUNTS problems are copyrighted by
  the MATHCOUNTS Foundation. No item has been compared with the published handbooks or
  competitions. The test name uses the MATHCOUNTS name descriptively; the site isn't affiliated
  with the Foundation.
- **Actuarial.** These are parameterized problems for SOA/CAS exams P, FM, MFE, MLC and C. SOA
  sample questions and past exams are copyrighted by the Society of Actuaries. No item has been
  compared with them. The original site also linked past SOA exam PDFs under `/actuary/`; this
  site does **not** serve them. The "Copyright (C) 2002-2003 Craig Peacock" lines in
  `saab/actuarial/*/p.p` belong to a helper script, not to problem content, and nothing from it
  is shipped.
- **DMV.** Questions follow the California Driver Handbook. The 32 sign pictures in
  `public/dmv/` come from `saab/caimages/`; whether they were drawn for the site or taken from
  the handbook is not known. The test points to dmv.ca.gov for the real rules but does not say it
  is unofficial; it should.
- **Vocabulary definitions.** The source of the SAT and TOEFL word lists and their definitions
  is not recorded.

## maths online (University of Vienna)

*maths online* is a project of the University of Vienna (since March 1998). Its content and
teaching design are by Franz Embacher (Institute for Theoretical Physics) and Petra
Oberhuemer (`saab/moe/moe/autorInnen.html`). saab.org kept a full copy at `/moe/moe/`, as the
project's Italian (Messina) and Macau mirrors did. `scripts/legacy/moe-extract.js` (run by `import-banks.py`) extracts the 28
interactive tests' items, pools and pictures from that copy. The rewrite redraws the puzzles
and graphs, but the items and pictures are theirs.

No licence or copyright notice was found in the mirrored pages, and no record of permission
for the mirror was found in the legacy tree.

**Credit** (7 Dec 2026): every maths online test names the project, its authors and the
University of Vienna on its setup card and results, with a link to
<https://www.univie.ac.at/future.media/moe/> (`credit` in `lib/tests/moe.ts`). The About page
credits them as well.

**To do:** confirm permission with the authors, or remove the tests.

## Rules for new content

- New problems are **original** or properly licensed. Never copy from textbooks (e.g. Math in
  Focus), MATHCOUNTS, AoPS or SOA material. Canned items record `provenance`, and the validator
  requires it (`origin: "licensed"` needs an `attribution`).
- When an importer gains a new source, add a row to the summary above, giving the source, size,
  status and what is unknown.
- Pictures follow the same rules as the problems that use them.
