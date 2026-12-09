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
| California written driving test | `data/dmv.json`, `public/dmv/` | 579 questions, 33 sign pictures | `saab/TheTest`, `saab/caimages/`; 21 questions corrected by the importer; `divided-highway.svg` drawn for this site | Own work for the questions; **sign pictures not verified** |
| DMV explanations | `data/dmv-why.json` | 579 | Written for this site from the current California Driver Handbook (dmv.ca.gov), in our own words | Own work |
| Vocabulary: SAT, TOEFL, French, Spanish, German | `data/vocab-*.json` | 3,456 / 872 / 2,003 / 2,002 / 2,015 rows | `saab/words/*.all`; 659 rows corrected by the importer (`scripts/vocab-fixes.json`) | Own work; **definitions not verified** |
| Vocabulary explanations | `data/vocab-why-*.json` | one per row: 10,348 | Written for this site: word origins (only where certain) and an example sentence; for the language lists also gender, cognates and false friends | Own work; **not reviewed by a person** |
| Lookup dictionary | `public/dict/` | 26 files, 167,906 entries | `saab/ALLWORDSNEW`: Webster's Revised Unabridged Dictionary (1913) | Public domain |
| MathDrills, timed drills, youngsters, elementary drills | `lib/tests/drills*`, `timed.ts`, `youngsters.ts`, `elementary/` | generators | Ports of the original CGIs, or new | Own work |
| Grade 3 track | `lib/tests/grade3/` (generators and SVG pictures) | 18 topics | Written for this rewrite. Follows the order of Math in Focus chapters; no text, numbers or pictures are copied | Own work |
| Explanations for maths online items, puzzle pairs and a few imported templates | `data/moe-why.json`, `WHY` in `lib/tests/suites.ts` | 154 items, 264 puzzle pairs, 1 template | Written for this site | Own work |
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
- **DMV.** Questions follow the California Driver Handbook. The 32 original sign pictures in
  `public/dmv/` come from `saab/caimages/`; whether they were drawn for the site or taken from
  the handbook is not known. The test now says it is not the DMV's own test.

  On 8 Dec 2026 every question was checked against the current handbook (dmv.ca.gov) while
  writing its explanation. `DMV_FIXES` in `scripts/import-data.py` corrects 21 questions without
  changing the bank's size or order:
  - 11 marked answers were wrong or inverted (shoulder driving, half a lane for motorcycles,
    open containers, turnouts, merging, speed limits, high beams, missed exits);
  - figures that changed: the SR 1 threshold (now more than \$1,000), the three-second rule,
    the 300-foot rule behind emergency vehicles, stopping distance at 55 mph, first-DUI penalties,
    and lane splitting (legal since 2016);
  - garbled or cut-off text, a pavement-marking question with no picture, and a sign question
    that showed DO NOT PASS for "divided highway" (now `public/dmv/divided-highway.svg`).

  Still worth a human check: figures that are not in the current handbook but were left because
  they are reasonable (a 10–12 second gap to pass at 55 mph, 4-second merge gap, 5–6 seconds on
  wet roads, "first 10 to 15 minutes" of rain, one drink per hour, 0.02 BAC doubles crash risk),
  "no one has the right-of-way", and the failure-to-appear suspension, which a 2022 law (AB 2746)
  may end in 2027.
- **Vocabulary definitions.** The source of the SAT and TOEFL word lists and their definitions
  is not recorded. Writing the explanations turned up 659 errors, all corrected by the importer
  (`scripts/vocab-fixes.json`, keyed by the row as imported):
  - SAT (112) and TOEFL (23): typos ("sneer" for "sheer", "symphony" for "sympathy", "to thrust"
    for "to trust") and meanings that belong to another word (depreciate/deprecate,
    statue/statute, obvious/oblivious, heretic/hectic), fixed by changing the word;
  - French (244), Spanish (157), German (123): accents, umlauts and ß the automatic restoration
    missed (French "a" for "à" throughout), wrong genders and articles, misspellings, words from
    the wrong language, wrong parts of speech, and wrong translations ("the contract" as "el
    contacto", "to transfer" as "traduire"); and four misspelt English words in all three.
  Corrections made 27 rows exact copies of earlier ones (French 9, Spanish 14, German 4, e.g.
  "to eavesdropp" fixed into an existing "to eavesdrop"); the importer drops the later copy.
  Still worth a human check: the corrections and explanations were written by AI agents and have
  not been reviewed by a person; translations that are right but unusual were left (with the
  usual word named in the explanation).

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

The puzzles' task lines (`TASK` in `lib/tests/moe.ts`) restate the original pages' instructions,
including the sets of "Definitions of sets", which the extraction had lost.

**To do:** confirm permission with the authors, or remove the tests.

## Rules for new content

- New problems are **original** or properly licensed. Never copy from textbooks (e.g. Math in
  Focus), MATHCOUNTS, AoPS or SOA material. Canned items record `provenance`, and the validator
  requires it (`origin: "licensed"` needs an `attribution`).
- When an importer gains a new source, add a row to the summary above, giving the source, size,
  status and what is unknown.
- Pictures follow the same rules as the problems that use them.
