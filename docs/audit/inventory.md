# saab.org legacy audit: Vocabulary/DMV, unmapped tests, defects

Read-only audit of `saab` against the rewrite (`lib/banks.ts`,
`app/test/[id]/page.tsx`, `data/*.json`). Nothing under the repo was modified.

---

## 1. Vocabulary & DMV

### 1.1 How the original works

**vocab.cgi** (36 KB, homepage "SAT Vocabulary") and **vocab_up.cgi** (38 KB, used for
SAT/FR/ES/DE/TOEFL and uploaded lists) are the same engine.

- **Word file.** `vocab.cgi` hard-codes `/home/staff/elias/sat/satshuffled.all` (line ~83).
  `vocab_up.cgi` takes the path from `param('variable')` or `param('oldfilein')`. Lines are
  split on `/\t+/` into `word`/`definition`.
- **Distractors** (`MakeNewFile`, vocab.cgi ~1531). Every request re-rolls 4 distractor
  *indices* per word. They must differ from each other and from the word's own index. They are
  checked by index, not text, so a duplicate row can show the correct text twice, and a word
  with two senses can show its other sense as a "wrong" answer. Uses `rand($i-1)`, so the last
  2 words of a file are never used as distractors. Distractors always come from the **whole list**,
  even in block mode.
- **Answer choices.** There are **5 choices (a–e)** plus a pre-checked "Not Done" radio. The correct
  answer lands in a uniformly random slot (`int(rand(5))+1`).
- **Selection methods:**
  1. **Blocks of 30.** The menu shows `floor(N/30)` blocks, so a trailing partial block is
     unreachable (SAT words 3451–3457, TOEFL 871–872).
  2. **Random.** Counts are 10/20/30/40/50. The indices are Fisher–Yates shuffled and the first N
     are taken, so **there are no repeats within a test**. They are then *sorted ascending*. Bug: the
     first option is `<OPTION VALUE='50'> 30` (the label says 30 but it gives 50).
  3. **From–to range.** The range is capped at 50 words (vocab_up allows a gap of 130, then resets
     it to 49).
- **After submit.** There are two submit modes: "show missed words" and "show all words". There
  are also redo buttons: **DoMissedProblems** (repeat missed words), **DoOldProblems** (same words
  again) and a disabled DoChoiceProblems (hand-picked subset). An optional name + student number
  is echoed in the results.
- **Anti-resubmit.** The answer file is overwritten with `Sh:Sh` ("Answers Shuffled").
- **Score.** `ReturnScore` starts `$NPD=-1`, and an extra empty array slot compensates. The
  result is correct but fragile.
- **vocab_up extras.** It needs more than 10 words, hides the random method for small lists and
  hides block mode for lists under 30 words.

**Upload flow.** `fupvocab.html` and `fupvocab2.html` are auto-submit stubs that post to `fup.cgi`
and `fup2.cgi`. Those only render a form; the real handlers are **fupvocab.cgi** and **fupvocab1.cgi**.

- **`fupvocab.cgi`.** Saves the raw upload to `tmp/vocablist.<perm>.<remote_host>.<ppid>.<perm>`
  (maxdata 300 KB, although the page says "<10K"). The validator `SeeIfFileIsTainted` is
  **commented out**. It then links to `vocab_up.cgi?variable=<that path>`.
- **`fupvocab1.cgi` ("we will translate most of it").** This is **not a foreign-language
  translation**. It trims, sorts and dedups the uploaded words, then looks each one up
  case-sensitively in **`saab/ALLWORDSNEW`**. That file is a 12 MB, **167,906-entry** Webster-1913-style
  English dictionary (`word<TAB>definition`). Unknown words are silently dropped. It writes
  `<file>.out` and also offers a download link to the defined list.

**dmv.cgi** (30 KB) reads `TheTest` (or `param('oldfilein')`). Lines have the form
`question xxx correct xxx wrong xxx wrong`.

- **3 choices (a–c)**, with the correct answer in a random slot.
- Only the random method is exposed (10/20/30/40). It is shuffled without replacement and then
  sorted ascending, so **there are no repeats** and questions appear in file order.
- `myhost` in the question text is rewritten to `http://saab.org` so that `<img>` tags resolve
  to `saab/caimages/`.
- Every request also writes a **single global** `tmp/AllQuestions` file and runs
  `system("cp tmp/AllQuestions tmp/AllQuestions1")`. That file is shared by all users and races
  between them.
- Variants exist but are not linked: `dmvc.cgi`, `dmvtest.cgi`, `dmvtestChoice.cgi`, `mydmvtest.cgi`,
  `dmvcold.cgi`.

### 1.2 Rewrite gaps (lib/banks.ts, app/test/[id]/page.tsx)

| # | Issue | Evidence |
|---|---|---|
| G1 | **Hang (infinite loop)** in `vocabProblem` | `while (wrong.size < 3)` draws distractors only from `rows`. The TOEFL list has 872 = 29×30 + 2 rows, so the rewrite's last block **"Words 871 to 872" has 2 rows (only 1 other definition)** and the loop never ends. The same happens for any custom list with fewer than 4 distinct definitions (the guard only checks ≥10 lines). |
| G2 | **Questions repeat within a test** | `ri()` draws with replacement for both DMV and vocab. The chance of at least one repeat is DMV 20 Qs → 27%, 40 Qs → 73%; SAT 50 → 30%; TOEFL 50 → 76%. In a 30-word block with n=30 the probability is 100%, and only about 19 distinct words appear. The original never repeats. |
| G3 | **4 choices instead of 5** for vocab | The original has a–e. DMV keeps 3, which matches. |
| G4 | **Block mode distractors come from the 30-word block only** | The original draws from the whole list. Block quizzes therefore reuse the same 29 definitions as distractors, so they are easier and guessable by elimination. |
| G5 | **40 DMV questions show raw HTML** | Prompts contain `<br /><img src="myhost/caimages/13.png" alt=sign />`. `MathText` HTML-escapes it, so the user sees literal markup and no sign. Example: "This yellow sign means:" cannot be answered. Fix: copy `saab/caimages/*` into `public/`, store `image` as a field, and render `<img>`. |
| G6 | **7 DMV sign images are missing even in the source** | 39 distinct image refs; missing: `21.jpg, 22.jpg, 25.jpeg, 27.png, 28.png, 29.png, 30.png`. Drop those questions or source the signs again. |
| G7 | **Custom-list parser truncates definitions at commas** | `l.split(/\t|,| {2,}/)` then takes `p[1]`. `petulant → "touchy, peevish"` becomes `"touchy"`. That affects **107 SAT / 59 TOEFL** definitions if users upload the site's own `.all` files (accepted by `accept=".all"`), and it truncates the very example shown on the original upload page ("deviation from what is common, normal or right"). Split on the first TAB only, with comma as a fallback when there is no tab. |
| G8 | **"Look up definitions" uses the 3,457-word SAT list** | The original used the 167,906-word `ALLWORDSNEW` dictionary. A lookup subset could be shipped (e.g., the most common 20–30k headwords, ~2–3 MB) or fetched lazily. |
| G9 | **Missing features** | Range method (from/to); "show all words" vs "missed only" review; the original kept the sorted order. The redo-missed button exists in Runner. |
| G10 | **Duplicate-sense distractors** | The rewrite dedups by *text* (good), but a word with two senses can still offer its other sense as a "wrong" answer: SAT 21 words, TOEFL 36, FR 47, ES 52, DE 55 (e.g. `clairvoyant`: "fortuneteller" / "having foresight"; `quite`: "completely" / "somewhat or rather"). Fix: exclude every definition of the same headword. |

### 1.3 Data quality: data/*.json vs sources

**Encoding.** `satshuffled.all` and `tofelshuffled.all` are **Latin-1**, not UTF-8.
`import-data.py` opens them as UTF-8 with `errors="replace"`, producing **U+FFFD**:

- SAT (8 rows, 10 chars): `risqu�`, `prot�g�`, `d�collet�`, `soup�on`, `clich�`, `pass�`, `�clat`, `naivet�`
- TOEFL (1): `unsophisticated → na�ve`
- Fix: decode those two files as `latin-1`/`cp1252`.

**Accents stripped at source.** FR/ES/DE are pure ASCII. Diacritics were removed in 2002 and cannot
be recovered: `le the` (thé), `intenter un proces a`, `pequeno`, `gruen`, `schoen`, `viel Glueck`.
These are wrong spellings for learners. Worth a lookup-table or dictionary repair pass.

**Duplicates.**

| List | Rows | Exact dup rows | Headwords with >1 distinct def | Repeated definitions | word == translation |
|---|---|---|---|---|---|
| SAT | 3,457 | 1 | 21 | 60 (e.g. "harmful" ×4) | 0 |
| TOEFL | 872 | 0 | 36 | 15 | 0 |
| French | 2,256 | **244** | 47 | 262 (`propre` ×5) | 29 (`correct→correct`) |
| Spanish | 2,256 | **240** | 52 | 256 | 13 |
| German | 2,256 | **237** | 55 | 242 | 10 (`mild→mild`) |

- About 10.6% of each language list is exact duplicate rows (e.g. German `to eat → essen` ×4).
- The 2,256-row count shown in the catalog is therefore about 2,012 unique pairs.
- No HTML entities, no HTML tags, no `$`, no empty definitions, no CRs.
- 25 SAT definitions look truncated (e.g. `covetous → "avaricious; eagerly desirous of"`).

**DMV (`data/dmv.json`, 607 items).**

- **Merged line.** `TheTest` line 177 is missing a newline. Item #177 ("You are driving on the freeway
  behind a large truck") has 5 "wrong" answers, one of which is
  `"Closer behind the truck than for a passenger vehicle.What should drivers do in case of a brake failure?"`.
  The brake-failure question is lost, and the rewrite shows 4 choices (`wrong.slice(0,3)`) including
  that garbage. The real count is 608 questions.
- **Repeated questions.** 22 question texts appear twice. 19 of those pairs have differently-worded
  correct answers (e.g. seat belt: "And failure to do so may result in a traffic ticket." vs
  "Whenever you are driving or riding in a motor vehicle"). There are no outright contradictions.
- **Image questions.** 40 questions with `<img>` (see G5/G6).
- Curly quotes and dashes are valid UTF-8. `$1,000` etc. never pair up, so KaTeX is not triggered
  (checked: no string has two `$`).

---

## 2. Inventory of tests and learning tools

- `saab/*.cgi|*.html` at maxdepth 1: **382 files**. The majority are `.bak`/`OLD`/dated copies, ad
  snippets, homepage variants (~30 `index*.html`), libraries (`mylib*.cgi`, 10 versions of the
  600 KB `GenerateProblems*.cgi`), rent-application forms, TV-link pages, etc.
- `saab/mathdrills/` has 80 more.

### 2.1 What was actually live (saab/index.html)

The homepage links:

- dmv, vocab, vocab_up ×5, fupvocab, fupvocab2
- hsm, calculus, actuarial.html, mathcounts.saab.org/mc.cgi
- mathdrills/{factor, sdv, percent, primef, lcmgcd, workcompletion, act.html, lineq, attack.html, fraction_a.html}
- fraction_aMathjax.html, worksheet, fruitaddition, additiontable, multiplicationtable
- fc1 (tool), amortization (tool), secrets.html (paid), /mathdrills

`md.cgi` additionally links:

- `fc.cgi` (broken), `moe/moe`, `sudoku.html` (a links page), `mathdrills/fraction.cgi`, `mathc_table.cgi`
- dead SAT-English links (`family/sat/satenglish.cgi`, `sat.saab.org/satenglish4t.cgi`, `satenglishk.cgi`).
  **`saab/family/sat/` is empty.**

All of these are already in TEST_MAP. None of the pages below are linked from the homepage or md.cgi,
and none appear in `saab_crawl.json`; they are orphans that ran only by direct URL.

### 2.2 Already mapped (no action)

All of §1–§4 of TEST_MAP. The rewrite covers them, apart from tools.

### 2.3 Not in TEST_MAP and worth porting: the "For Annabelle" elementary series (2021–2023)

These are working one-at-a-time drills written for a grandchild, and they are the newest code on the
site.

- **Shared template.** `mylibmath2300Jax.cgi` with MathJax.
- **Questions.** Either a 4–5-choice MC or a grid-in text answer, with a Hint toggle, a worked
  "Solution" shown for the previous problem, and a running score in cookies (`score`, `try`).
- **Templates** are rolled per request from `saab/forab/allforabtest/<topic>/pN.cgi`, or generated inline.
- **Graphics** are pre-rendered Mathematica GIFs in **`saab/forabgif/` (7,579 GIFs)**: number_line_time
  1,120, clockgraph 708, SpecialAreasPerimeters 3×685, polygon 672, Abacus 625, fraction_pie/rectangle/triangle
  209 each, mixed_pies 140, ReadRuler 192, etc.
- **Template bank sizes:** anykind 386, test1 282, multiplication 146, fractions 100, division 99,
  geometry 82, measurement 70, time 69, multfact 54, placevalue 45, modelling 25, Money 14, graphs 8.
- All referenced pN.cgi files were verified present.

| Drill | Source (size) | What it does | Porting note |
|---|---|---|---|
| Area & Perimeter | `saab/areaperimeter.cgi` (13.0 KB) | Cycles 28 geometry templates (`geometry/p7–20, p27–40`): count unit squares, perimeter of rectangles/L-, T-, U-shapes and stair shapes, half squares, square-vs-triangle equal perimeter; per-template hints | SVG grid-shape generator; hints map 1:1 |
| Add/Subtract Time | `saab/addsubtime.cgi` (19.8 KB) | 5 kinds of "h min ± h min" with borrow/carry, 5 choices, step solution | Pure arithmetic; easy port |
| Converting Time | `saab/convertingtime.cgi` (11.0 KB) | h+min → minutes and minutes → h+min, 4 choices | Trivial port |
| Reading a Clock | `saab/readtime.cgi` (12.8 KB) | 3 kinds: read analog clock (708 `clockgraph_HxM.gif`) | SVG clock face |
| Time on a number line | `saab/timeaddition.cgi` (9.6 KB) | Elapsed time on number lines (`number_line_time*` GIFs) | SVG number line |
| Equivalent Fractions | `saab/equivalentfraction.cgi` (11.7 KB), `saab/cmpf.cgi` (8.1 KB) | Missing numerator/denominator with bar-model GIFs (`equiv_fraction_*`); cmpf compares fractions | SVG bars |
| Fractions of a picture | `saab/fractionforab.cgi` (11.7 KB) | Shaded pie, rectangle or polygon → fraction | SVG shapes |
| Mixed / whole / number-line fractions | `saab/fractionmixed.cgi` (7.8 KB), `saab/fractionwhole.cgi` (7.4 KB), `saab/fractionnumberline.cgi` (7.8 KB) | Read a mixed number, a whole number or a number-line point from pie or line pictures | SVG pies/lines; distractor recipe uses whole±1 and num±1 |
| Long Division | `saab/longdivision.cgi` (11.7 KB), `saab/ndivision.cgi` (11.4 KB) | division/p52–53, p37 | Generator plus steps |
| Measurement | `saab/measurement.cgi` (11.6 KB), `saab/measurementkg.cgi` (11.0 KB) | measurement/p9–30 (ruler reading, units, kg/g) | Ruler SVG |
| Place Value / Multiples & Factors / Primes | `saab/placevalue.cgi` (11.9 KB), `saab/multfact.cgi` (11.9 KB), `saab/prime.cgi` (11.9 KB) | placevalue/p1–19 (Abacus GIFs), multfact/p1–22, prime subset of multfact | Abacus SVG; factor/prime generators |
| Shapes | `saab/polygon.cgi`, `saab/regularpolygon.cgi`, `saab/congruent.cgi` (~10.7 KB each) | Name polygons, regular polygons, congruent shapes (geometry p17, 23–26) | SVG polygons |
| Parallel / Perpendicular | `saab/parperp.cgi` (8.7 KB) | geometry p1–6, 21–22 | SVG lines |
| Mixed daily practice | `saab/today.cgi` (14.2 KB), `saab/todayl.cgi` (18.7 KB, "For Lallous", algebra 13–18), `saab/todaycalc.cgi` (17.4 KB) | Rotating mixes from the banks above | Make a "mixed review" mode rather than port |
| forab engine | `saab/forab/forab.cgi` (51.8 KB) | MATHCOUNTS-engine clone; only "Multiplication" kind exposed (146 templates); anykind 386/test1 282 banks behind it | Same batch engine as mc.cgi; reuse rewrite Runner |

### 2.4 Other unmapped items: worth a look

| Item | Source | Notes |
|---|---|---|
| Probability word problems | `saab/mathdrills/probability.cgi` (30 KB, 2001) | 12 MATHCOUNTS-style probability templates with help text (e.g. "select n numbers 1..m, P(product even)"). **Good port candidate.** |
| Number-base conversion drill | `saab/mathdrills/base.cgi` (13 KB) | Convert between bases; cookie score. Easy port. |
| Word problems drills | `saab/prob1.cgi` (28 KB, 10 templates), `saab/mathc_algebra.cgi` / `mathc_geometry.cgi` / `mathc_probability.cgi` (~23 KB each) | Older (2002) MATHCOUNTS-style single drills; partly superseded by mc.cgi |
| Fraction Test | `saab/fraction_l.html` (17.5 KB, 2022) | Variant of Fraction Attack ("For Lallous"); merge as an option |
| Fraction pie viewer | `saab/drawpie.html` (1.2 KB) | Enter a fraction ≤ 1 to see a pie; tiny SVG tool |
| Long addition / subtraction tables | `saab/addtable.html` (9.3 KB), `saab/subtable.html` (9.4 KB), `table1–8.html` | Show column addition with a carry row (via `?n1=` URL). Useful "show work" companion for the worksheet generator. |
| Long division / multiplication calculators | `saab/testlongd.html`, `saab/testmult.html` | **Adapted from dadsworksheets.com.** Do not port as is (third-party). |
| MU Math 10 / mmpt | `saab/math10test.cgi` (88 KB), `saab/mmpt.cgi` (95 KB), `saab/muml.cgi`, `saab/math1500.cgi`, `saab/teachingmath2300.cgi` | Univ. of Missouri course tests (2002–2009), same engine family; course-specific, low value |
| Old vocab | `saab/enggerm.cgi`, `saab/engspan.cgi`, `saab/vocabfrench*.cgi`, `saab/mathdrills/vocab*.cgi` | Superseded by vocab_up.cgi |
| Mathematica tools | `saab/mmaplot*.cgi`, `saab/mmaevaluate.cgi` | Shell out to `/usr/local/bin/math`; not portable |

**Not tests (skip):** addwithcarry.html and computecarry.html (JS scratch, "Try it" buttons only),
souplongadd.html (opens calculatorsoup.com), maketable.html, sqrt/sub/SphereVolume.html (one-line
calculators), bsarea.*/minor.* (MU degree forms), rent*.cgi, bouquettv.cgi, sudoku.html (external
links), postdoc.*, qr.html.

---

## 3. Security and quality defects in the original (do not copy)

1. **Remote command execution via 2-arg `open`.**
   - `vocab.cgi:1214/1278`, `vocab_up.cgi:1262/1326`, `dmv.cgi:1008/1072` do
     `open(COUNT, "$save_file")`.
   - `$save_file` comes straight from the hidden fields `oldfilename` / `oldfilename_problems`.
   - A value like `x;id|` runs a shell command.
2. **Shell injection.** `system("rm -f $save_file_problems")` (`vocab.cgi:1287`,
   `vocab_up.cgi:1335`, `dmv.cgi:1081`) uses the same user-controlled parameter.
3. **Arbitrary file write/truncate.**
   - `OpenFile` does `open(out, ">>$param")`.
   - `save_parameters` does `open(COUNT, ">$param")`.
   - Any path writable by the web user can be clobbered.
4. **Arbitrary file read.** `vocab_up.cgi?variable=` and `oldfilein`, and `dmv.cgi?oldfilein=`, load
   any file and display its lines as "words"/questions.
5. **Unvalidated uploads served from the web root.**
   - `fupvocab*.cgi` writes raw uploads (up to 300 KB) to `tmp/` under names built from
     `remote_host` (reverse DNS, attacker-influenced).
   - The validator is commented out.
   - Contents are rendered unescaped by vocab_up, giving **stored XSS**. The `.out` file is
     directly downloadable.
6. **Reflected XSS.** The name and student number fields, and every `old*` hidden field, are
   echoed without escaping.
7. **Answers on the client.**
   - Annabelle drills put the correct answer in `<input type=hidden name='size' value=$saa>`.
   - Scores live in plain cookies (`score`, `try`, `factor_score`, `base_score`...), so they can be forged.
8. **Shared global state.** `dmv.cgi` writes one `tmp/AllQuestions` file for all users; concurrent
   requests race.
9. **Predictable temp names.** IP + PID + shuffled 1–6 digits; files are never cleaned up except
   via the injectable `rm`.
10. **Off-by-one scoring.** `$NPD=-1` is compensated by an empty slot.
11. **UI bugs.**
    - "30" option posts 50.
    - Last partial vocab block unreachable.
    - Last 2 words never used as distractors.
    - Index-based distractor dedup shows duplicate or alternate-sense answers.
12. **Hard-coded hosts and paths.** `/home/staff/elias/...`, `myhost` → `http://192.168.1.84`;
    `fc.cgi` requires a `mylib.cgi` that is missing from `@INC`.
13. **Ads and affiliate links everywhere.** Random Google/Yahoo ad blocks, 1shoppingcart, dpbolvw,
    kqzyfj, gostats/nedstat counters, and an FB-like iframe.
14. **Third-party content.**
    - `testlongd.html`/`testmult.html` are copied from dadsworksheets.com.
    - `moe/` mirrors maths-online (Univ. Vienna).
    - `ALLWORDSNEW` appears to be Webster 1913 (public domain).

## Quick fix list for the rewrite

1. Sample questions without replacement (shuffle and slice), capping n at the pool size.
2. Guard `vocabProblem` against pools with fewer than 4 distinct definitions: draw distractors from
   the full list, and exclude all definitions of the same headword.
3. Use 5 choices for vocab.
4. Fix the encoding in `import-data.py`: decode sat/toefl as cp1252.
5. Dedup exact rows in FR/ES/DE and update the catalog counts.
6. Split `TheTest` line 177 into its two questions.
7. Copy `caimages/` and add an `image` field; drop or fix the 7 questions whose images are missing.
8. Custom parser: split on the first TAB only.
