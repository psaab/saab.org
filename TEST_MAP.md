# saab.org — Test Map

Mined 2026-12-05 with the headless Chrome container on this box
(`headless-shell`, `chromedp/headless-shell:latest`, Chrome 158.0.8127.37,
CDP at `127.0.0.1:9222`), rendering `http://saab.org/` → `http://www.saab.org/`
in a real browser and BFS-crawling every same-site link.

- Pages rendered: **254** (`www.saab.org` 242, `mathcounts.saab.org` 1,
  `sat.saab.org` 1, `elias.georges.saab.org` 2, `saab.smugmug.com` 8)
- Raw crawl data: `saab_crawl.json` (url, title, body text, all links per page)
- Machine-readable index: `tests.json`

Status key: `OK` = page rendered with test UI · `BROKEN` = server error ·
`BLOCKED` = 403 · `PAID` = external paid product · `TOOL` = calculator/tool, not a scored test

---

## 1. Main test suites (linked from the homepage)

| Test | Endpoint | Variants / options | Status |
|---|---|---|---|
| California Written Driving Test | [dmv.cgi](http://www.saab.org/dmv.cgi) | 10 / 20 / 30 / 40 questions | OK |
| SAT Vocabulary (3457 words) | [vocab.cgi](http://www.saab.org/vocab.cgi) | Word ranges 1–3450 in blocks of 30; or 10–50 random problems | OK |
| English→English vocab test | [vocab_up.cgi?variable=words/satshuffled.all](http://www.saab.org/vocab_up.cgi?variable=words/satshuffled.all) | Blocks of 30 words | OK |
| English→French vocab test | [vocab_up.cgi?variable=words/french.all](http://www.saab.org/vocab_up.cgi?variable=words/french.all) | Blocks of 30 words | OK |
| English→Spanish vocab test | [vocab_up.cgi?variable=words/spanish.all](http://www.saab.org/vocab_up.cgi?variable=words/spanish.all) | Blocks of 30 words | OK |
| English→German vocab test | [vocab_up.cgi?variable=words/german.all](http://www.saab.org/vocab_up.cgi?variable=words/german.all) | Blocks of 30 words | OK |
| TOEFL vocab test | [vocab_up.cgi?variable=words/tofelshuffled.all](http://www.saab.org/vocab_up.cgi?variable=words/tofelshuffled.all) | Blocks of 30 words | OK |
| Upload own vocab list | [fupvocab.html](http://www.saab.org/fupvocab.html) → `fup.cgi` | Upload list, then practice it | OK |
| Upload + auto-translate vocab list | [fupvocab2.html](http://www.saab.org/fupvocab2.html) → `fup2.cgi` | "We will translate most of it" | OK |
| High School / Middle School Math | [hsm.cgi](http://www.saab.org/hsm.cgi) | Algebra, Geometry, Trigonometry, Calculus Prep; 1–30 problems | OK |
| Calculus | [calculus.cgi](http://www.saab.org/calculus.cgi) | 13 topics (see §2); 1–30 problems | OK |
| Actuarial (SOA/CAS) | [actuarial.cgi](http://www.saab.org/actuarial.cgi) via [actuarial.html](http://www.saab.org/actuarial.html) | Exam P, FM, MFE, MLC, C; 1–30 problems | OK |
| MATHCOUNTS | [mc.cgi](http://mathcounts.saab.org/mc.cgi) | Any, Probability, Geometry, Algebra, Counting, Sprint, Target, Team, CountDown; Multiple-Choice or Single-Answer; 1–15 problems | OK |
| MATHCOUNTS one-by-one | [mathc_table.cgi](http://www.saab.org/mathdrills/mathc_table.cgi) | 157 problems, selectable start | OK |
| SAT Math practice | [sat.cgi](http://sat.saab.org/sat.cgi) | — (subdomain) | BLOCKED (403) |

## 2. Calculus topics — [calculus.cgi](http://www.saab.org/calculus.cgi)

Calculus I (Review of functions) · Calculus I (Limits and Continuity) ·
Calculus I (Derivatives I) · Calculus I (Derivatives II) ·
Calculus I (Derivatives III) · Calculus II Part 1 · Calculus II Part 2 ·
Calculus II Part 3 · Calculus III (Vectors, Lines, Planes and Sphere) ·
Calculus III (Vector Functions) · Calculus III (Partial Derivatives) ·
Calculus III (Multiple Integrals) · Calculus III (Vector Calculus)

## 3. MathDrills — index [md.cgi](http://www.saab.org/mathdrills/md.cgi)

| Drill | Endpoint | Notes | Status |
|---|---|---|---|
| Factoring Polynomials | [factor.cgi](http://www.saab.org/mathdrills/factor.cgi) | Levelled, e.g. monic degree-2 | OK |
| Distance / speed / time | [sdv.cgi](http://www.saab.org/mathdrills/sdv.cgi) | Word problems with hint | OK |
| Percentage word problems | [percent.cgi](http://www.saab.org/mathdrills/percent.cgi) | Word problems | OK |
| Prime Factorization | [primef.cgi](http://www.saab.org/mathdrills/primef.cgi) | Enter factorisation | OK |
| LCM and GCD | [lcmgcd.cgi](http://www.saab.org/mathdrills/lcmgcd.cgi) | — | OK |
| Work Completion | [workcompletion.cgi](http://www.saab.org/mathdrills/workcompletion.cgi) | Combined-work problems | OK |
| Roots of Polynomials | [act.html](http://www.saab.org/mathdrills/act.html) | Static page | OK |
| Linear Equations | [lineq.cgi](http://www.saab.org/mathdrills/lineq.cgi) | Systems of equations | OK |
| Fraction Drills | [fraction.cgi](http://www.saab.org/mathdrills/fraction.cgi) | Levelled multiplication etc. | OK |
| Fraction Attack | [fraction_a.html](http://www.saab.org/mathdrills/fraction_a.html) | Add/Sub/Mul/Div/Random, max-number choice | OK |
| Fraction Attack (MathJax) | [fraction_aMathjax.html](http://www.saab.org/fraction_aMathjax.html) | Same test, MathJax rendering | OK |
| ArithmAttack | [attack.html](http://www.saab.org/mathdrills/attack.html) | Timed 2 min, numbers 0–1000 | OK |
| ArithmAttack (original) | [orig_aatack.html](http://www.saab.org/mathdrills/orig_aatack.html) | Timed 60 s, numbers 0–12 | OK |
| Worksheet Generator | [worksheet.cgi](http://www.saab.org/worksheet.cgi) | Printable/web worksheets by digit count | OK (generator) |
| Fruit Addition (youngsters) | [fruitaddition.cgi](http://www.saab.org/fruitaddition.cgi) | Levelled picture addition | OK |
| Addition Table (youngsters) | [additiontable.cgi](http://www.saab.org/additiontable.cgi) | Resizable table | OK |
| Multiplication Table (youngsters) | [multiplicationtable.cgi](http://www.saab.org/multiplicationtable.cgi) | Resizable table | OK |
| Fraction Calculator | [fc1.cgi](http://www.saab.org/fc1.cgi) | Mixed-number calculator | TOOL |
| Fraction Calculator (old) | [fc.cgi](http://www.saab.org/fc.cgi) | `Can't locate mylib.cgi` Perl error | BROKEN |
| Loan Amortization Schedule | [amortization.cgi](http://www.saab.org/amortization.cgi) | Loan/rate/term calculator | TOOL |

## 4. maths online mirror — 28 interactive tests

Mirror of Univ. of Vienna "maths online" at [/moe/moe/](http://www.saab.org/moe/moe/),
table of contents: [tests.html](http://www.saab.org/moe/moe/tests.html).
Test types named on each page: MC = multiple choice (one answer),
MC-multi = multiple choice (several answers), Puzzle, Interactive, Assoc = association of categories.

| # | Test | Type | Endpoint |
|---|---|---|---|
| 1 | Intersection and union | Puzzle | [tests/mengen/duv.html](http://www.saab.org/moe/moe/tests/mengen/duv.html) |
| 2 | Definitions of sets | Puzzle | [tests/mengen/mengendefs.html](http://www.saab.org/moe/moe/tests/mengen/mengendefs.html) |
| 3 | Elementary properties of numbers | MC-multi | [tests/zahlen/elementar.html](http://www.saab.org/moe/moe/tests/zahlen/elementar.html) |
| 4 | Number sets | MC-multi | [tests/zahlen/zahlenmengen.html](http://www.saab.org/moe/moe/tests/zahlen/zahlenmengen.html) |
| 5 | Reading off coordinates | Interactive | [tests/zeich/ablesen.html](http://www.saab.org/moe/moe/tests/zeich/ablesen.html) |
| 6 | Pulling common factors out | MC | [tests/var/herausheben.html](http://www.saab.org/moe/moe/tests/var/herausheben.html) |
| 7 | Binomial formulae | MC | [tests/var/binomischeFormeln.html](http://www.saab.org/moe/moe/tests/var/binomischeFormeln.html) |
| 8 | The big puzzle on term manipulation | Puzzle | [tests/var/termumformen.html](http://www.saab.org/moe/moe/tests/var/termumformen.html) |
| 9 | Substituting numbers in terms | Puzzle | [tests/var/zeinsetzen.html](http://www.saab.org/moe/moe/tests/var/zeinsetzen.html) |
| 10 | Substituting terms in terms | MC | [tests/var/substituieren.html](http://www.saab.org/moe/moe/tests/var/substituieren.html) |
| 11 | Polynomials and their order | Puzzle | [tests/var/polynome.html](http://www.saab.org/moe/moe/tests/var/polynome.html) |
| 12 | Simplifying quotients | MC | [tests/var/kuerzen.html](http://www.saab.org/moe/moe/tests/var/kuerzen.html) |
| 13 | Equivalence of equations | MC | [tests/gleich/aequivalenz.html](http://www.saab.org/moe/moe/tests/gleich/aequivalenz.html) |
| 14 | Set of solutions | MC-multi | [tests/gleich/loesungsmenge.html](http://www.saab.org/moe/moe/tests/gleich/loesungsmenge.html) |
| 15 | Definition set | MC | [tests/gleich/definitionsmenge.html](http://www.saab.org/moe/moe/tests/gleich/definitionsmenge.html) |
| 16 | The big function graph puzzle | Puzzle | [tests/fun1/erkennen.html](http://www.saab.org/moe/moe/tests/fun1/erkennen.html) |
| 17 | Graph or not graph | MC | [tests/fun1/grongr.html](http://www.saab.org/moe/moe/tests/fun1/grongr.html) |
| 18 | Properties of functions | MC-multi | [tests/fun1/eigensch.html](http://www.saab.org/moe/moe/tests/fun1/eigensch.html) |
| 19 | Arithmetic or geometric? | Assoc | [tests/grenz/arigeo.html](http://www.saab.org/moe/moe/tests/grenz/arigeo.html) |
| 20 | Sequences — convergent or divergent? | Assoc | [tests/grenz/konvdiv.html](http://www.saab.org/moe/moe/tests/grenz/konvdiv.html) |
| 21 | Definition of the derivative | MC | [tests/diff1/defabl.html](http://www.saab.org/moe/moe/tests/diff1/defabl.html) |
| 22 | The big derivative puzzle | Puzzle | [tests/diff1/ablerkennen.html](http://www.saab.org/moe/moe/tests/diff1/ablerkennen.html) |
| 23 | Differentiating polynomials | MC | [tests/diff1/poldiff.html](http://www.saab.org/moe/moe/tests/diff1/poldiff.html) |
| 24 | Continuous or discontinuous? | Assoc | [tests/stet/stetigunstetig.html](http://www.saab.org/moe/moe/tests/stet/stetigunstetig.html) |
| 25 | Functions with abs. value — differentiable? | Assoc | [tests/diff2/diffbar.html](http://www.saab.org/moe/moe/tests/diff2/diffbar.html) |
| 26 | Trig functions with abs. value — differentiable? | Assoc | [tests/diff2/wdiffbar.html](http://www.saab.org/moe/moe/tests/diff2/wdiffbar.html) |
| 27 | Definite integrals — sine | MC | [tests/int/bestisin.html](http://www.saab.org/moe/moe/tests/int/bestisin.html) |
| 28 | Definite integrals — cosine | MC | [tests/int/besticos.html](http://www.saab.org/moe/moe/tests/int/besticos.html) |

All 28 rendered OK in the crawl.

## 5. Paid test-prep catalog (external, not free tests)

[secrets.html](http://www.saab.org/secrets.html) — "Buy Morrison Media LLC
Preparation Tests" — **144** named products linking off-site, e.g.:
ABIM, ABCTE, ACE Personal Trainer, Accuplacer, ACT, AP, ASVAB, CBEST, CDL,
CLEP, COMPASS, CPA, DAT, EMT, GED, GMAT, GRE, IELTS, LSAT, MCAT, NAPLEX,
NCLEX, PCAT, PLAB, PMP, Praxis I/II, PSAT/NMSQT, SAT, SAT II, SSAT, TOEFL,
TOEIC, USMLE, plus state tests (AEPA, CAHSEE, FCAT, MCAS, Regents, TAKS, …).
Full list in `tests.json` under `paid_catalog`.

## 6. Reference material (not tests)

- [Actuarial Information](http://www.saab.org/actuary/) — past SOA exam PDFs,
  tables and syllabi under `/actuary/info/`, `/actuary/exam2/`, `/actuary/exam3/`
- [maths online Gallery](http://www.saab.org/moe/moe/galerie.html) — 24 interactive
  learning units (applets) by topic; [Online tools](http://www.saab.org/moe/moe/onlinewerkzeuge.html) — 60+ external tools
- External test site linked from MathDrills: `mathonline.missouri.edu`
  (University of Missouri Math Tests)

## 7. Broken / unreachable found while mining

| URL | Finding |
|---|---|
| [fc.cgi](http://www.saab.org/fc.cgi) | Perl software error: `Can't locate mylib.cgi in @INC` |
| [sat.saab.org/sat.cgi](http://sat.saab.org/sat.cgi) | 403 Forbidden (htaccess) |
| `http://www.saab.org/orig_aatack.html` | 404 (correct copy is under `/mathdrills/`) |
| `http://www.saab.org/moe/mo/index.html` | 404 (correct path `/moe/moe/`) |

## 8. Source code — `./saab/` (same path names)

Confirmed: the live URL path maps 1:1 to a file under
[saab/](/home/ps/git/saab.org/saab) — **61/61 mapped tests present**
(29 Perl CGI, 32 HTML/JS). Tree: ~141k files, 39 GB (includes photos,
videos, backups and `.bak`/`.OLD` CGI variants not listed here).

| Live URL | Source file |
|---|---|
| `www.saab.org/dmv.cgi` | [saab/dmv.cgi](/home/ps/git/saab.org/saab/dmv.cgi) (30 KB Perl) |
| `www.saab.org/vocab.cgi`, `vocab_up.cgi` | [saab/vocab.cgi](/home/ps/git/saab.org/saab/vocab.cgi), [saab/vocab_up.cgi](/home/ps/git/saab.org/saab/vocab_up.cgi) + lists in [saab/words/](/home/ps/git/saab.org/saab/words) (`satshuffled.all`, `french.all`, `spanish.all`, `german.all`, `tofelshuffled.all`) |
| `www.saab.org/hsm.cgi` / `calculus.cgi` / `actuarial.cgi` | [saab/hsm.cgi](/home/ps/git/saab.org/saab/hsm.cgi), [saab/calculus.cgi](/home/ps/git/saab.org/saab/calculus.cgi), [saab/actuarial.cgi](/home/ps/git/saab.org/saab/actuarial.cgi) |
| `mathcounts.saab.org/mc.cgi` | [saab/mc.cgi](/home/ps/git/saab.org/saab/mc.cgi); problem bank in [saab/family/mathcounts/](/home/ps/git/saab.org/saab/family/mathcounts) (`ALLPROBLEMS`, `algebraproblems`, `geometryproblems`, …) |
| `sat.saab.org/sat.cgi` (403 live) | [saab/sat.cgi](/home/ps/git/saab.org/saab/sat.cgi) (62 KB — code exists, web server blocks it) |
| `www.saab.org/mathdrills/*.cgi` | [saab/mathdrills/](/home/ps/git/saab.org/saab/mathdrills) (`factor.cgi`, `sdv.cgi`, `percent.cgi`, `primef.cgi`, `lcmgcd.cgi`, `workcompletion.cgi`, `lineq.cgi`, `fraction.cgi`, `fraction_a.cgi`, `mathc_table.cgi`, `attack.html`, …) |
| `www.saab.org/moe/moe/tests/**` (28 tests) | [saab/moe/moe/tests/](/home/ps/git/saab.org/saab/moe/moe/tests) (33 HTML files incl. puzzle extras) |
| Upload tests | [saab/fupvocab.html](/home/ps/git/saab.org/saab/fupvocab.html) → [saab/fup.cgi](/home/ps/git/saab.org/saab/fup.cgi); [saab/fupvocab2.html](/home/ps/git/saab.org/saab/fupvocab2.html) → [saab/fup2.cgi](/home/ps/git/saab.org/saab/fup2.cgi) |

Root cause found for the broken test: [saab/fc.cgi](/home/ps/git/saab.org/saab/fc.cgi:12)
does `require "mylib.cgi"` — [saab/mylib.cgi](/home/ps/git/saab.org/saab/mylib.cgi)
exists locally (64 KB) but is missing from the live server's Perl `@INC`,
hence the live software error. Every test in `tests.json` now carries
`local_path`, `local_size_bytes` and `kind` (`perl-cgi` / `html-js`).

## Totals

| Category | Count |
|---|---|
| Free test suites on homepage (§1, excl. uploads/tools) | 13 endpoints, 50+ selectable variants |
| MathDrills drills (§3) | 17 tests + 2 tools + 1 broken |
| maths online interactive tests (§4) | 28 |
| Paid external prep products (§5) | 144 |
