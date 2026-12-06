# Audit: MATHCOUNTS, SAT, maths online (legacy source vs rewrite)

> Scratch tooling referenced below (`scratch/...`) was throwaway; the harnesses that matter now live in `scripts/legacy/` and are run by `scripts/import-banks.py`.

Read-only audit. Nothing in the repo was modified. Throwaway scripts and outputs were kept in
scratch/.

Short version:
- **MATHCOUNTS** is one bank of 553 parameterised Perl templates in `allmcp/anykind`. The eight
  "kind" directories are byte-identical subsets of it. Each template comes with an answer, four
  distractors and a worked solution. 31 templates need pre-rendered GIFs, and all of those GIFs exist.
  A small Perl harness runs **552/553 templates unchanged** and turns them into JSON.
- **The 157-problem bank** (`mathc_table.cgi`) is not a separate bank. All 157 problems are copies of
  `allmcp/anykind` templates, mostly `Problem N` = `p(N+258).cgi`.
- **SAT** has no bank anywhere in the tree. The code is a mc.cgi clone that globs `sat/{multiple,qcq,gridin}`,
  and `sat` is a dangling symlink into an empty directory. What survives is 5 diagrams in `satgif/`. Its kind
  menu (pointing at the allmcp banks) is commented out.
- **maths online**: 28 tests with **199 items in total** (114 MC questions / 411 options, plus 85
  pair, category or graph items). These are static data in JS calls and arrays. A generic Node sandbox
  extractor pulls 27 of the 28 to JSON with zero manual work (the 28th, `ablesen`, has no data; it is a
  random point generator).

---

## 1. MATHCOUNTS — `mc.cgi`

### Files
- `saab/mc.cgi` (2,473 lines, `$host='mathcounts'`). There is also `saab/family/mathcounts/mc.cgi` (a
  later variant with a different header but the same engine). `base_dir` for the mathcounts host is
  `/home/staff/elias/saab/family/mathcounts`.
- Bank: `$problemsdirectory='allmcp/<kind>'` (relative). `saab/allmcp/` and
  `saab/family/mathcounts/allmcp/` are near-identical: 9 files differ (minor edits), and the family copy
  also has `probability1/` and `anykind.zip`. `family/mathcounts/allmcp1/` is an older, smaller snapshot
  (485 anykind). `family/mathcounts/ALLPROBLEMS`, `algebraproblems`, `geometryproblems` and
  `mathcountsproblems` are earlier monolithic sources. They are not used by mc.cgi.
- Images: `$www/mcgif/<name>.gif` resolves to `saab/family/mathcounts/mcgif/` (372 files, 2.8 MB). There is
  also `saab/mcgif` with 200 files.

### Kinds: counts and sources (`sub WhichKindOfProblems`, mc.cgi:2416)

| Kind (menu value) | Directory | Configured cap | `pN.cgi` on disk | Identical to an anykind file |
|---|---|---|---|---|
| Any Kind (`anykind`) | allmcp/anykind | 553 | 553 (+`1_sample.cgi`, `p324.bak`) | — |
| Probability | allmcp/probability | 58 | 58 | 58/58 |
| Geometry | allmcp/geometry | 140 | 140 | 140/140 |
| Algebra | allmcp/algebra | 262 | **263** (p263 never reachable) | 263/263 |
| Counting | allmcp/counting | 87 | 87 | 87/87 |
| Sprint | allmcp/sprint | 264 | 264 | 264/264 |
| Target | allmcp/target | 127 | 127 | 127/127 |
| Team | allmcp/team | 123 | 123 | 123/123 |
| CountDown | allmcp/countdown | 32 | 32 | 32/32 |

So **one canonical bank of 553 templates is enough**. Kind membership is encoded inside each anykind file
and can be read mechanically:
- the topic is in the header comment: `#problem 173 $KG`. Counts: `$KA` algebra 263, `$KG` geometry 140,
  `$KP` probability 58, `$KC` counting 87.
- the round is the prefix variable in `$prob`. Counts: `$SP` Sprint 264, `$TA` Target 127, `$TE` Team 123,
  `$CD` Countdown 32. 8 files have no round tag.

The two counts per file add up to the per-kind directory sizes exactly.

Selection: the random method only (method1 and method3 are disabled by `$RestrictedOn=1`). The
"How many problems?" menu offers 10, 5, 10, 15, 20, 25, 30 (not 1–15 as TEST_MAP says). An optional
seed (`rand_seed`) gives every student the same parameters.

### Multiple-Choice vs Single-Answer
- Menu `multiplechoice`: `1` = Single Answer (the **default**, listed first), `0` = Multiple Choice.
  This sets `$gridin`.
- **MC** (`FinishProblem`, mc.cgi:669): the correct answer `$saa` goes into a random slot a–e, and
  `$sbb..$see` fill the rest. Grading is an exact letter match.
- **Single Answer**: the answer is `$saa` with whitespace stripped. The student input is normalised
  (`ReturnScore`): whitespace removed, then numeric coercion `1*x` unless the input contains a letter,
  `/`, `:`, `%` or `.`. After that it is an exact string compare. Fraction answers such as `8/59` must
  therefore be typed in lowest terms, exactly. In a 553-item run, 81 answers are not plain integers
  (fractions such as `289/648`, plus a few expressions such as `122 + n`).
- Solutions (`$solution_to_save`, prefixed "Here is one way of doing this problem:") are shown only
  after submission. 552/553 templates have one; a few are empty stubs.

### Template format (Perl, parameterised)
Every `pN.cgi` is a Perl fragment that is `require`d into mc.cgi's namespace. It uses helper subs from
mc.cgi (`AddNoise`, `AddNoiseFraction`, `SimplifyFraction`, `round`, `gcd`, `shuffle`, `fac`, `choose`,
`Primes`, `KSubsets`, `Permutations`, …). It sets `$prob` (HTML), `$saa` (answer), `$sbb..$see`
(distractors) and `$solution_to_save`, then calls `FinishProblem($prob)`. Statistics across the 553:
481 call `rand(`, 382 use `AddNoise()` (±1, ±2, ∓3), 48 use `AddNoiseFraction`, and the rest have
hand-written distractors. Templates are 16–100+ lines; 18,831 lines in total.

Sample (allmcp/anykind/p1.cgi, verbatim):
```perl
#problem 1 $KA
$n1=2*(int(rand(3))+2);
$n2= $n1+ 2 *( int(rand(4))+1)+1;
$prob=" $CD Find
<font color='blue' >
|$n1  - $n2 | + |$n2 - $n1 | </font>
";
$ans= 2*($n2-$n1);
...
$saa=$ans; $sbb=$saa+$noise; $scc=$saa+2*$noise; $sdd=$n2-$n1; $see=0;
FinishProblem($prob);
```

### Images
31 templates embed `<img src=$www/mcgif/...>`. Each contains a Mathematica block (`$mma_string`), but
every one of them forces `$mmaOn=0` locally. They therefore **always use the pre-rendered GIF** and
never shell out to Mathematica. Referenced names: p71, p71_1, p74, p77, p159, p166, p173_$n1, p191, p193,
p194, p215, p216, p223, p244, p248_$n1, p326_$n1, p424, p499, p510_$n1$u1, p521, p533_$n1, p537_$n2,
p538_$n1, p548_$n1, p549_$x, p550_$mult, p551_$n1, p552, p553_$n1. Parameterised names have one GIF per
parameter value; p510 has 25 variants, for example. **All static referenced GIFs exist** in
`family/mathcounts/mcgif/`. The GIFs are geometry diagrams: p71.gif is a quarter circle with an
inscribed circle and labelled points O, M, N, P, Q; p173_N.gif is a regular N-gon with extended sides
(324×200, GIF87a).

### Mechanical extraction: done
Harness: `scratch/mcx/harness.pl`. It needs
`mcx/mclib.pl`, which is mc.cgi lines 335–end, with `defined(@x)` patched to `(@x)` for Perl 5.40 and a
trailing `1;`. The harness overrides `FinishProblem`, `MakeImage` and `param`, `do`es each template
with a fixed `srand(seed)`, and captures question, answer, distractors, solution, round tag and topic tags.
- `perl harness.pl saab/allmcp/anykind 42` →
  `scratch/mcx/anykind_seed42.json`: **552 OK, 1 failure**
  (p187: `Can't call method "i"`, a Perl-5.40 parsing quirk in that template; this needs a one-line fix).
- Quality flags from that run: in p35, p136 and p155 the answer duplicates a distractor; in p61 the
  answer is empty for that seed. p155 also uses "None of the other choices" as a distractor.
- Sample output (p100, Sprint, geometry): "Let ABCD be a square such that AB=15 cm. Let M be the
  midpoint of AD and N the midpoint of AB. What is area of the quadrilateral MNCD. Give your answer to
  the nearest integer." Answer 141, distractors 142/143/138/144, with a worked solution.

Options for the rewrite:
1. Run the harness over K seeds per template and ship static JSON variants. With `$www` rewritten,
   copy the ~300 used GIFs (or only those for the 31 image problems).
2. Hand-port the templates to TS, using the JSON as the parity oracle.

The HTML in questions is light (`<font color=blue>`, `<sup>`, `<br>`, `<center>`). It should be cleaned
to text/KaTeX.

---

## 1b. The "157" bank — `saab/mathdrills/mathc_table.cgi`

- 6,079 lines, `$number=157`. All templates are inline subs `Problem1`…`Problem157` in the same
  Perl idiom: random params, `$saa..$see`, a `$help` worked solution, `$problem` text and
  `$problem_answer=$saa`. The "kind" comments are algebra 71, geometry 56 (several misspelled:
  `geometrty` and others), probability 30.
- UI: one problem at a time, starting from `first_p`. Text entry only (no MC). A correct answer advances
  to N+1 (and wraps after 157). A wrong answer shows the answer and solution and **repeats the same
  problem with new parameters**. State is kept in hidden fields plus a tmp file (`zzzz`-joined
  prob/sol/ans). No images (the only `<img>` is the gostats counter).
- **All 157 are duplicates of `allmcp/anykind` templates** (word-set Jaccard > 0.6, 157/157; script at
  `scratch/overlap.py`). The mapping is mostly `ProblemN → anykind
  p(N+258)` (Problem1→p259 … Problem157→p415). The full range is p93–p415 with 154 distinct targets,
  so a few map elsewhere or collide.
- Consequence: the rewrite's `SUITES["mathcounts-bank"]` (3 templates faking "Problem i of 157") can
  be replaced by an ordered list of 157 anykind IDs over the same extracted bank.

---

## 2. SAT — `saab/sat.cgi`

- `sat.cgi` (61,851 B, 2018) is a clone of mc.cgi. The problem source is `ChooseProblems()` (sat.cgi:2575):
  ```perl
  my @MULIPLEPROBLEMS=( <sat/multiple/p*.*>);
  my @QCQPROBLEMS=( <sat/qcq/p*.*>);
  my @GRIDINPROBLEMS=( <sat/gridin/p*.*>);
  ```
  It returns multiple1 + qcq + gridin + multiple2 file paths, and `GP` `require`s each path. A path
  matching `gridin` or `qcq` is forced to free-text mode. QCQ problems render through
  `FinishProblemQCQ`: Column A / Column B and 4 fixed choices ("The quantity in Column A is greater." …
  "The relationship cannot be determined from the information given.").
- Form: 1st math section multiple-choice count 25/20/15/10/5/2; quantitative comparison count
  15/10/5/2; grid-in count 10/8/5/2; last-section multiple-choice count 10/8/5/2; seed. This is the old
  (pre-2005) SAT I math format.
- **The bank does not exist.** `saab/sat` is a symlink to `family/sat/sat`, and `saab/family/sat/` is an empty
  directory (Oct 2016). `saab/sat1.cgi` is a dangling symlink to `family/sat/sat.cgi`. A `find -maxdepth 8`
  for `*qcq*`, `gridin*` and `sat*.tar/zip` found nothing. `$NUMBER_OF_QCQ=50` hints there were about 50 QCQ
  templates. The only remnants are `saab/family/mathcounts/satgif/` with 5 GIFs (p16, p23–p26; p16 is
  a quadrilateral ABCD with an inscribed circle centred at O).
- `WhichKindOfProblems` in sat.cgi maps `qcq`→`sat/qcq` and the other kinds→`allmcp/*` (with caps of
  geometry 141 and target 128). However, `print_kind_of_problems()` is **commented out** (sat.cgi:1041),
  and the problem list comes from the globs anyway. **The allmcp mapping is dead.** As shipped, sat.cgi serves 0
  problems (plus the live 403).
- Recommendation: there is no SAT content to port. Either keep SAT as an honestly labelled generator
  suite or serve a curated subset of the MATHCOUNTS bank. Do not claim "original SAT bank" parity.

---

## 3. maths online — `saab/moe/moe/tests/**`

33 HTML files = 28 tests + `index.html` + 4 `defs/info*.html` help pages. The shared engines are in
`defs/`: `definitionen_mc.js`, `definitionen_mf.js`, `definitionen_puzzle(.._ie).js` and
`definitionen_kategorien{1,2}(_ie).js`. Files are ISO-8859-1 with CRLF. Maths symbols use the **Adobe
Symbol font** (`<font face=symbol>Ç</font>` = ∩, `È` = ∪, `p` = π, `®` = →, `ò` = ∫, `&#188;` = …), so
extraction needs a Symbol→Unicode map.

### Data formats (4 kinds)
1. **MC single** ("uncover ?"): inline calls
   `frage_beginn_1|2(html); antwort_1|2(html,'RICHTIG'|'FALSCH') ×k; frage_ende();`. Exactly one
   RICHTIG per question. Options are 2–4 (usually 3).
2. **MC multi** (checkboxes): `frage_beginn_mf_1|2 / antwort_mf_1|2 / frage_ende_mf_1|2`, with several
   RICHTIG answers.
3. **Puzzle / match pairs** (drag tiles): `var n`, `texte_fixeFelder[n]` (left tiles),
   `texte_beweglicheFelder[n]` (right tiles), and `rf[]`, the identity permutation by default (left i ↔
   right i). Image tiles are allowed. The 3 "big" puzzles draw **random subsets from a pool**:
   - `erkennen`: 6 of 101. The pool is `fun1/loesungen_erkennen.js` `TXT[0..100]` (expressions such as
     `2 x^2 - 4 x`). The graph is `fun1/images/g{i}.gif` (165×120, red curve on dark-navy axes over −3..3).
   - `ablerkennen`: 4 of 51 pairs `diff1/images_fkt/f{i}.gif` ↔ `diff1/images_abl/a{i}.gif`
     (function graph ↔ derivative graph). **There are no formulas anywhere, only images.**
   - `termumformen`: 7 of 84. The pool is `var/termumformen.js` `TXT[]` pairs (`'(x - 2) (x + 2)','x2 - 4'`).
     The variable letter is randomised from a 57-entry `symbole_vorrat` (Latin and Greek letters).
4. **Association / categorize**: `texte_fixeFelder[2·nhalbe]` items, `texte_beweglicheFelder[2]`
   category labels, and `rf[i]` ∈ {0,1}, the correct category of item i.

Plus 1 **interactive** test (`zeich/ablesen.html` + `ablesen.js`). It has no item data. `naechste()` puts a
dot at a random half-integer point (x ∈ {−5…4.5}, y ∈ {−2.5…2.5}) on `koordsys.gif` (491×246),
and the student types x and y (a comma is accepted as the decimal point).

### Per-test inventory (extracted)

| # | File | Format | Items | Details | Images |
|---|---|---|---|---|---|
| 1 | mengen/duv.html | pairs | 6 | set expression ↔ Venn diagram | duv1–6.gif (Venn shading) |
| 2 | mengen/mengendefs.html | pairs | 7 | set-builder ↔ roster | – |
| 3 | zahlen/elementar.html | MC-multi | 8 | 43 options, 24 correct | – |
| 4 | zahlen/zahlenmengen.html | MC-multi | 7 | 40 options, 22 correct | – |
| 5 | zeich/ablesen.html | interactive | ∞ (random point) | read (x,y) | koordsys.gif, punkt.gif |
| 6 | var/herausheben.html | MC | 8 | 3 options each | – |
| 7 | var/binomischeFormeln.html | MC | 7 | 22 options | – |
| 8 | var/termumformen.html | pairs (random) | 7 of 84 pool | term ↔ equivalent term | – |
| 9 | var/zeinsetzen.html | pairs | 8 | terms equal after substitution | – |
| 10 | var/substituieren.html | MC | 7 | 22 options | – |
| 11 | var/polynome.html | pairs | 7 | term ↔ "is a n-th order polynomial" | – |
| 12 | var/kuerzen.html | MC | 8 | 22 options; fractions are HTML tables | – |
| 13 | gleich/aequivalenz.html | MC | 7 | 22 options | – |
| 14 | gleich/loesungsmenge.html | MC-multi | 6 | 39 options, 18 correct | – |
| 15 | gleich/definitionsmenge.html | MC | 7 | 22 options | – |
| 16 | fun1/erkennen.html | pairs (random) | 6 of 101 pool | graph ↔ expression | images/g0–g100.gif |
| 17 | fun1/grongr.html | MC (2 options) | 10 | function / not a function | grongr1–10.gif (curves, some fail the vertical-line test) |
| 18 | fun1/eigensch.html | MC-multi | 5 | 31 options, 16 correct | eigensch1–3.gif (function graphs) |
| 19 | grenz/arigeo.html | categorize | 8 | arithmetic / geometric | – |
| 20 | grenz/konvdiv.html | categorize | 8 | convergent / divergent (fractions in tables) | – |
| 21 | diff1/defabl.html | MC | 9 | 28 options | – |
| 22 | diff1/ablerkennen.html | pairs (random) | 4 of 51 pool | f graph ↔ f′ graph | images_fkt/f0–50, images_abl/a0–50 |
| 23 | diff1/poldiff.html | MC | 9 | 28 options | – |
| 24 | stet/stetigunstetig.html | categorize | 8 | continuous / discontinuous (sgn) | – |
| 25 | diff2/diffbar.html | categorize | 8 | differentiable / not (abs) | – |
| 26 | diff2/wdiffbar.html | categorize | 8 | differentiable / not (trig+abs) | – |
| 27 | int/bestisin.html | MC | 8 | 24 options; ∫ limits laid out in tables | – |
| 28 | int/besticos.html | MC | 8 | 24 options | – |

Total: 199 fixed or drawn items. Pools: 101 graph expressions, 51 f/f′ image pairs, 84 term pairs.

### Sample items (verbatim from extraction)
- herausheben: `4 c^2 + 12 x =` → [x] `4 (c^2 + 3 x)` | `4 (c^2 + 12 x)` | `4 c^2 (1 + 12 x)`
- elementar (multi): `4/3 is the same as` → `16/9` | **`16/12`** | `1.3` | `1.33` | **`1.333... (periodic)`** | **`1 + 1/3`**
- duv: `A ∩ ( B ∪ C )` ↔ `duv5.gif`
- mengendefs: `{x ∈ B | x < 7 und x > 4}` ↔ `{5, 6}`. The German "und/oder" were left untranslated in the
  English mirror.
- polynome: `x (x + 1) - 1 - x^2` ↔ `is a first order polynomial`
- arigeo: `3π^2, 6π^2, 12π^2, …` → geometric sequence
- diffbar: `x → |x^2 - 1|` → non-differentiable
- poldiff: `The derivative of the function x → (x^2 - 3)^2 is given by` → [x] `x → 4 x^3 - 12 x`
- grongr: `This curve is (the dot denotes a closed end) [grongr6.gif]` → [x] the graph of a function
- erkennen pool: `TXT[69] = '2 <I>x</I><SUP>2</SUP> - 4 <I>x</I>'` ↔ `images/g69.gif`

### Feasibility of mechanical extraction: high, and done
Script: `scratch/moe_extract.js`
(`node moe_extract.js <tests-root> <rel.html>...`). It runs each inline `<SCRIPT>` block in a Node `vm`
sandbox with the render functions stubbed to collectors (`frage_beginn*`, `antwort*`, `frage_ende*`,
`document.write`, `definiere_layers` …). It loads local data `.js` files (and snapshots `TXT` as the
pool before the page randomises it), then reads `texte_fixeFelder`, `texte_beweglicheFelder`, `rf` and
`reihenf`. Two gotchas were handled: Annex-B `<!--` comments, and `</SCRIPT>` inside string literals
(the block is grown until it compiles).
- Requested 3-test sample (herausheben, duv, arigeo): `scratch/moe_sample3.json`.
  0 errors; 8, 6 and 8 items.
- Then all 28: `scratch/moe_all.json` (138 KB) and a readable dump
  `scratch/moe_all.txt`. 27/28 produce items. The only errors are a
  harmless `auswerteButton_mf` reference in the page footer of the MC-multi tests.
- Output keeps both `text` (Symbol→Unicode, `^`/`_` for sup/sub, tags stripped) and `html` (Symbol
  fixed, raw markup) for MC items.

Known manual touch-ups (about 6 tests):
- **Table-built fractions and integral limits flatten** in text form: kuerzen shows
  `a x + 2 x^2x (a x + 2 y)` for a stacked fraction, bestisin shows `∫02π`, and konvdiv sequences lose
  structure. Convert these from the `html` field, or hand-write them as KaTeX (~30 strings).
- eigensch item 3 lost a `<` in "satisfies f (2) < f (0)" (raw `<` in the source).
- ablerkennen has 51 f/f′ pairs **only as GIFs**. They are simple polynomials (f0 = const 2 / a0 = 0;
  f7 is a parabola with its vertex at (1,−1) / a7 = 2x−2), so the formulas must be identified by hand
  or by curve-fitting to render them as SVG. Alternatively, keep the 102 GIFs.
- erkennen can drop its 101 GIFs entirely, because `TXT[i]` is the exact formula of `g{i}.gif`. Render
  with the existing FunctionGraph component.
- grongr (10) and eigensch (3) graphs are hand-drawn curves (non-functions, closed/open endpoints).
  Keep the GIFs or redraw them as SVG paths.
- duv needs the 6 Venn GIFs (or 6 SVG Venn diagrams, which are easy).

### Gap vs rewrite
`lib/moe.ts` has 28 one-liners (56 lines). Most are a single fixed question, unrelated to the original
items, and puzzles and associations are flattened to MC or numeric. `termumformen` still contains the
leftover "— wait, give 2a + 2b" text (lib/moe.ts:28). The extracted JSON can replace all 28 directly
and adds 3 random-pool generators that match the originals.
