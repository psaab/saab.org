# Audit: saab.org shared batch engine (calculus.cgi / hsm.cgi / actuarial.cgi)

> Scratch tooling referenced below (`scratch/...`) was throwaway; the harnesses that matter now live in `scripts/legacy/` and are run by `scripts/import-banks.py`.

Read-only audit of `saab`. Nothing in the repo was modified.
All tooling lives in `scratch/`:

| File | Purpose |
|---|---|
| `harness.pl` | Offline template runner (library + stubs + `FinishProblem` capture). Human or `--json` output, `--seeds N`, `--noreset` |
| `stublib/CGI.pm`, `stublib/CGI/Carp.pm`, `stublib/Switch.pm` | Drop-in stand-ins that let the **unmodified** engine scripts run end-to-end on perl 5.40 |
| `run/` | Sandbox cwd for the end-to-end runs; problem dirs are symlinked in read-only, and `tmp*` dirs are real so writes stay here |
| `sweep.jsonl` | 23,205 records: every reachable template (4,641) × 5 seeds |
| `sweep_noreset.jsonl` | 4,641 records: every template run in ascending order **without** resetting state between templates, as the real engine does |
| `analyze.pl`, `perfile.pl`, `scan.pl` | Analysis scripts. Outputs: `analysis.txt`, `perfile.txt` |

---

## 0. Headline findings

1. **All 4,641 reachable templates run offline on system perl 5.40.1.** Over 23,205 seeded runs: 0 errors, 0 timeouts, 0 `system()` calls, and every run reached `FinishProblem`. Two missing modules have to be substituted: CGI.pm and Switch.pm (§4). The three engine scripts also run end to end (form, test page, then submit and score) with the stub libs.
2. **Unique content is smaller than the slot counts.** Calculus has 1,175 reachable slots and 1,172 unique files. Actuarial has 1,633 slots and 1,608 unique files. **HSM has 1,833 slots but only 924 unique files**: `hsm/algebra/p1–629` is byte-identical to `hsm/calcready/p1–629`, and 273 of `calcready/p630–923` are copies of geometry/trig files.
3. **DISSECTION.md is wrong that "gridin is disabled everywhere".** In HSM, 368 template slots set `$gridin=1` (algebra 179, calcready 189), and those are free-response text boxes. `$gridin` is a process-global that is never reset between templates. A template that doesn't set it inherits free-response mode from the previous one: 12 algebra and 281 calcready templates are at risk. A real `hsm.cgi` run (calcready, 30 problems, seed 7) produced 11 text boxes. Nine of them were leaks, including MC templates whose expected typed answer is literally `\(c\)` (§6).
4. **Pictures.** Counted at runtime, a GIF appears in the prompt for 196 of 1,175 calculus templates (16.7%, not ~7%). The figures are 4 of 1,633 for actuarial (plus 24 solution-only) and 716 of 1,833 for HSM slots, with 18 more whose choices are images. No live Mathematica runs: all 423 `MakeImage()` calls are behind `$mmaOn=0`. All referenced GIFs exist except 2 cases (§3).
5. **Markup.** It is MathJax 2.7.2 TeX with `\( \)` / `\[ \]`. However, 1,038 of 1,175 calculus templates (and 444 actuarial) put `\begin{eqnarray*}` **outside** any delimiter, which relies on MathJax `processEnvironments`. KaTeX does not support `eqnarray*` at all. In addition, `&amp` without a semicolon is used as the alignment `&` in 2,460 templates, and `&#32` is used as a newline in every solution (§5).

---

## 1. Reachability: kinds, directories, caps, selection

### 1.1 Shared mechanics (all three scripts are near-clones)

* `WhichKindOfProblems()` (calculus.cgi:1785, hsm.cgi:1781, actuarial.cgi:1772) maps `param('kindofproblems')` to `$problemsdirectory`, `$tempdir` and `$NUMBER_OF_PROBLEMS`. `oldKIND` overrides it on later posts. With no parameter, `KIND='anykind'`, which only affects the landing form.
* `DefineGlobalVariables()` holds the caps (`$NUMBER_OF_*`), `$TurnHelpOn=1`, `$LASTPROBLEM=30`, `$gridin=0` (not set in hsm.cgi) and `srand(param('rand_seed'))` (calculus.cgi:2058).
* `@ProblemsToChooseFrom=(1..$NUMBER_OF_PROBLEMS)` (calculus.cgi:72/76). The `@CouponProblems` reassignment inside WhichKindOfProblems is a no-op, because it runs before `@CouponProblems` is filled.
* Template loading is `sub GP { require "$problemsdirectory/p$select.cgi" }` (calculus.cgi:620; hsm.cgi:648; actuarial.cgi:619). Because it is `require`, each template compiles and runs once per process. Each run gets fresh random parameters because every request is a new CGI process.
* `Display()` (calculus.cgi:632) runs `foreach (@NPnumbers){ $PROBLEM_NUMBER=$_; $prn++; GP($_) }`. It then saves `join('jjj',@right_ans)` to `$save_file` and saves the rendered answer-key HTML (`@problem_to_save`) to `$save_file_problems`.

**Selection methods (DetermineSelection, calculus.cgi:1667):**

* **Method 2, random.** This is the only one in the UI. `method2()` offers a popup of 1–30, with 30 listed first and preselected. `SelectRandomly()` (1642) shuffles 1..N, takes the first NP (10 if 0), and **sorts them ascending**, so problems are always shown in template-number order. It is chosen when `first_p` is absent or `problemchoice=~/random/`.
* **Method 3, range `first_p..second_p`.** The UI is hidden in all three scripts: calculus has `$SpecifyProblems=1` with the guard `==0`, and actuarial/hsm have `0` with the guard `==1`. It is still reachable by crafted parameters. There is no bounds check, so going past the cap makes `require` die (fatalsToBrowser).
* **Method 1, `first_method=k` gives problems 10k-9..10k.** `method1()` is never called, but the parameter is honoured. There is no bounds check.
* Redo flows (`DoOldProblems`, `DoMissedProblems`) re-run the same pN with new random parameters.

### 1.2 Kinds exposed in each UI, with caps and files on disk

`files` = count of `pN.cgi` on disk (max N). Every cap is fully populated: no gaps in 1..cap for any kind.

| Script | Kind value (label) | Directory | Cap (reachable) | pN files on disk | Unreachable pN |
|---|---|---|---|---|---|
| calculus | calc1part1 (Review of functions) | calculus/calc1/part1 | 68 | 101 (max 1000) | p69–p100, p1000 |
| calculus | calc1part2 (Limits & Continuity) | calculus/calc1/part2 | 62 | 63 | p63 |
| calculus | calc1part3 (Derivatives I) | calculus/calc1/part3 | 47 | 47 | – |
| calculus | calc1part4 (Derivatives II) | calculus/calc1/part4 | 98 | 98 | – |
| calculus | calc1part5 (Derivatives III) | calculus/calc1/part5 | 48 | 48 | – |
| calculus | calc2part1 | calculus/calc2/part1 | 220 | 220 | – |
| calculus | calc2part2 | calculus/calc2/part2 | 166 | 166 | – |
| calculus | calc2part3 | calculus/calc2/part3 | 108 | 168 | **p109–p168 (60)** |
| calculus | calc3part1 (Vectors, Lines, Planes) | calculus/calc3/part1 | 63 | 63 | – |
| calculus | calc3part2 (Vector Functions) | calculus/calc3/part2 | 50 | 51 | p200 (dispatcher) |
| calculus | calc3part3 (Partial Derivatives) | calculus/calc3/part3 | 81 | 81 | – |
| calculus | calc3part4 (Multiple Integrals) | calculus/calc3/part4 | 80 | 81 | p100 |
| calculus | calc3part5 (Vector Calculus) | calculus/calc3/part5 | 84 | 87 | p100,p101,p103 |
| actuarial | examp (Exam P) | actuarial/examp | 199 | 199 | – |
| actuarial | examfm (Exam FM) | actuarial/examfm | 220 | 298 | **p221–p298 (78)** |
| actuarial | exammfe (Exam MFE) | actuarial/exammfe | 357 | 367 (max 400) | p358–366, p400 |
| actuarial | examm (label "Exam MLC") | actuarial/examm | 433 | 435 (max 500) | p434, p500 |
| actuarial | examc (Exam C) | actuarial/examc | 424 | 450 (max 500) | p425–p449, p500 |
| hsm | algebra | hsm/algebra | 629 | 656 (max 777) | p630–651, 668, 670, 698, 699, 777 |
| hsm | geometry | hsm/geometry | 142 | 142 | – |
| hsm | trig | hsm/trig | 139 | 160 (max 812) | p140–159, p812 |
| hsm | calcready (Calculus Prep) | hsm/calcready | 923 | 932 (max 931) | p924–p931 |

Totals of reachable template slots: calculus 1,175, actuarial 1,633, hsm 1,833. Unique files: 1,172, 1,608 and 924.

**Caps differ by script.** calculus.cgi has examp=230, examm=481, exammfe=366, examc=224 (lines ~1993–2000), against actuarial.cgi's 199/433/357/424. With calculus.cgi, a crafted `kindofproblems=examp` therefore picks p200–p230, which do not exist, and dies.

**Hidden kinds that are still param-reachable** in every script: `calc1diff`(350), `calc3final`(300), `calc3allparts`(357), `extras`(300), `calc2allparts`, and in calculus/actuarial the `allmu/*` MATHCOUNTS kinds. `calc2allparts` uses the misspelled `$NUMBER_OF_CALC2ALLPART2`, which is undefined, so N=0 and the result is `require ".../p.cgi"` and a crash (calculus.cgi:1933). actuarial.cgi and hsm.cgi map `calc2part3` to `$NUMBER_OF_CALC2PART2` (actuarial.cgi:~1915), but that kind isn't in their UIs.

**Engine differences:**
* hsm.cgi has no ad.pl. It reads `param('multiplechoice')` into `$gridin` (hsm.cgi:109/111), but the selector is commented out.
* hsm.cgi only shows the review/answer key if the score is above 30% (hsm.cgi:1139).
* actuarial.cgi and calculus.cgi always show the key and use `RepeatProblems()` or inline buttons.

---

## 2. How a template produces output

### 2.1 Template anatomy

Calculus and actuarial templates (100% of 2,808 reachable) are machine-generated from a `pN.tex` source. That source is LaTeX with `None/Ntwo…` placeholders and `MLZZa..e` choice blocks; the `.tex` files sit next to each `.cgi` (2008 era) and the `.cgi` files are canonical (2017+). Each template has the same skeleton:

```perl
sub DefineEXPRML{ $mla=<<END; ... END  $mlb=... $mle=... }   # TeX choice strings (redefined by every template)
$solution_to_save='';
($saa,$sbb,$scc,$see,$sdd)=(1,1,1,1,1);
until (AreAllDistinct(...)==1 /AreAllDistinctStrings(...)==1) {     # re-roll until 5 distinct choices
   $none=myrand(3,10); ...  DefineEXPRML(); ($saa,$sbb,$scc,$see,$sdd)=($mla,$mlb,$mlc,$mld,$mle);
}
$str_ml =<<END;  ...prompt with \\( \\) ...  END
$str_help=<<END; ...worked solution...      END
$prob="$str_ml $br2 ";
if ($TurnHelpOn==1){ $solution_to_save=" $OneWay $str_help "; $solution_to_save=~ s/\n/ &#32 /g; }
FinishProblem($prob);
$DisplayABCDE=1;
1;
```

HSM templates are hand-written. Only 224 of 1,833 slots use `$str_ml`; the rest build `$prob` directly. They usually begin `$solution_to_save='';$SAA='';$DisplayABCDE=1;` and often set `$gridin=0|1`, `$mmaOn`, `$MMMM` and `$redsaa`.

### 2.2 Globals contract (the inputs `FinishProblem` reads)

| Global | Meaning |
|---|---|
| `$prob` (arg 0 of `FinishProblem`) | Prompt HTML, usually `"$str_ml <br/><br/>"` |
| `$saa` | **Always the correct answer.** For gridin, this is the expected typed string, or `$SAA` if non-empty |
| `$sbb $scc $sdd $see` | The 4 distractors |
| `$solution_to_save` | Worked solution: `$OneWay` ("Here is one way of doing this problem:") + `$str_help`, with newlines turned into ` &#32 ` |
| `$prn` | 1-based position in the test (set by `Display`) |
| `$gridin` | 0 = MC radios, 1 = free-text box |
| `$DisplayABCDE` | 1 = choices printed beside radios. 0 = blank radios, with choices embedded in `$prob` (e.g. labelled graphs); the correct letter comes from `$MMMM` (0..4) |
| `$TurnHelpOn` | 1 in all three scripts, so the solution is stored |
| `$fn`, `$space` (`&#160;`), `$br2`, `$OneWay`, `$redsaa` | Formatting helpers |

### 2.3 `FinishProblem` / `FinishProblem2` (mylibmath2300Jax.cgi:5125 / :5182)

* **`FinishProblem($prob)`**
  * If `$gridin==0`: `my $tn=int(rand(5))+1`, then put `$saa` in slot `$tn` and fill the remaining slots with `sbb,scc,sdd,see` **in order**. It sets `$right_ans[$prn]` to the letter a–e and sets `@sabcde=($sa..$se)`.
  * Otherwise: `$saa=$SAA` if `$SAA` is non-empty, then `$saa=~s/\s+//g`, `$right_ans[$prn]=$saa`. In this branch it clears `@abcde`, a misspelling, so a stale `@sabcde` is passed on.
  * In both cases it then calls `FinishProblem2($prn,$prob,@sabcde)`.
* **`FinishProblem2`**
  * If `$gridin==0`:
    * When `$DisplayABCDE==0`, the letter comes from `$MMMM` and the choice texts are blanked.
    * It builds `$problem[$prn]`: `"$prn. $prob"`, a 5-row table of `<input type=radio name=PROBLEMNUMBER$prn value=a..e>`, and a pre-checked `value='Unanswered'` radio.
    * It builds `$problem_to_save[$prn]` with the right letter in red, `"The right answer is X"`, the marker `zzzz` (later replaced with "Your answer was …"), and `$solution_to_save`. Newlines become `&#32`.
  * If gridin: it emits `"Enter your answer in this box $DOLLAR <input type=text name=PROBLEMNUMBER$prn>"`.
* **Scoring** (`ReturnScore`, calculus.cgi:1119):
  * It strips whitespace and treats empty input as "Unanswered".
  * Purely numeric input is normalised with `1*$x`.
  * If both the student and key contain `)`, it compares `ExpandPolyAnswer()` expansions (factoring answers).
  * Otherwise it requires an exact `eq` match.
  * Anti-resubmit overwrites the key file with `ShuffledjjjShuffled`, as verified end to end.

### 2.4 Distractor helpers, with usage counts across reachable slots

* **`AddNoiseSaaNew($h,$k1,$k2)` — 2,049 slots.** Distractors are `saa ± h·myrand(k1,k2)`, re-rolled until all 5 are distinct. Half the time it applies `SmallestOrLargestABCDE()`.
* **`AddNoise` — 559 slots.** In the library (2411) **and** in each engine (calculus.cgi:1178), and the library copy wins because it is loaded at runtime. `int(rand(1))+1` is **always 1**, so the choices are always `{a, a±1, a±2, a∓3, a±3}`. The correct answer can be deduced from the pattern every time.
* **`AddNoiseFractionML` (195), `AddNoiseFractionJax` (10) and `AddNoiseFraction` (1).** Numerator ±1, ±2 over the same denominator, so the correct answer is the median.
* **`AddNoiseSaaDec` (78), `AddNoiseProbability` (57) and `AddNoiseSaa` (32).** Relative or decimal noise.
* **Answer-position bias, measured over all numeric-choice runs.** In actuarial the correct value is the median of the 5 choices 42.6% of the time (random would be 20%) and an extreme only 14.8% (random 40%). Calculus is 34.9% / 14.8%. HSM is 16.2% / 3.1%.
* **Other helpers.**
  * `myrand(a,b)` returns a..b-1 (exclusive top).
  * `ChooseFromList(@l)` shuffles and returns the first item.
  * `AreAllDistinct` compares numerically with a 1e-7 tolerance.
  * `AreAllDistinctStrings` compares with `cmp`.
  * `rounds(x,n)` formats to fixed decimals.
  * `PutCommasABCDE` adds thousands separators.
  * The library also holds actuarial engines: life tables (`DefineLifeTable` 7106), `BlackScholes*`, binomial trees, `BDT` and `ZCDF`.
* **Duplicate subs.** `AddNoise`, `AddNoiseFraction`, `DefineToday` and `gcd` are defined in both the engine and the library (the library wins). `FractionProblem`, `MakeRowLaTeX`, `myrandList`, `NewPutCommasABCDE` and `SampleVariance` are each defined twice inside the library, and the later definition wins.

---

## 3. Pictures vs pure text

### 3.1 Image helpers

* `MakeImageGif($f)` produces `<img src="$www/$GIF_DIR/$f">`. `$GIF_DIR` is `calculusgif`, `actuarialgif` or `mugif`.
* `MakeImageGifCalculus` points at `calculusgif`, `MakeImageGifActuarial` at `actuarialgif`, and `MakeImageGifforab` at `forabgif`.
* `MakeImage()` (3381) writes a `.nb` file and runs `system("sh -c '/usr/local/bin/math < … '")`. All 423 template calls are guarded by `$mmaOn=0`, so they always fall back to a pre-rendered GIF. The harness recorded **zero** `system()` calls.

### 3.2 Counts per template file, measured at runtime (5 seeds)

* **prompt img**: a GIF in the prompt.
* **choice img**: the choices themselves are images.
* **solution-only img**: a GIF in the worked solution only.
* **text**: the prompt has no image.

| Kind | N | prompt img | choice img | solution-only img | text |
|---|---|---|---|---|---|
| calc1part1 | 68 | 31 | 0 | 0 | 37 |
| calc1part2 | 62 | 0 | 0 | 0 | 62 |
| calc1part3 | 47 | 2 | 0 | 0 | 45 |
| calc1part4 | 98 | 24 | 0 | 0 | 74 |
| calc1part5 | 48 | 19 | 0 | 0 | 29 |
| calc2part1 | 220 | 0 | 0 | 0 | 220 |
| calc2part2 | 166 | 26 | 0 | 0 | 140 |
| calc2part3 | 108 | 22 | 0 | 0 | 86 |
| calc3part1 | 63 | 0 | 0 | 0 | 63 |
| calc3part2 | 50 | 4 | 0 | 0 | 46 |
| calc3part3 | 81 | 12 | 0 | 0 | 69 |
| calc3part4 | 80 | 26 | 0 | 1 | 54 |
| calc3part5 | 84 | 29 | 0 | 0 | 55 |
| **calculus total** | **1175** | **195 (16.6%)** | 0 | 1 | **980** |
| examp | 199 | 0 | 0 | 11 | 199 |
| examfm | 220 | 0 | 0 | 0 | 220 |
| exammfe | 357 | 0 | 0 | 5 | 357 |
| examm | 433 | 0 | 0 | 8 | 433 |
| examc | 424 | 4 | 0 | 0 | 420 |
| **actuarial total** | **1633** | **4** | 0 | 24 | **1629** |
| algebra | 629 | 158 | 9 | 13 | 471 |
| geometry | 142 | 124 | 0 | 1 | 18 |
| trig | 139 | 80 | 0 | 0 | 59 |
| calcready | 923 | 354 | 9 | 14 | 569 |
| **hsm total (slots)** | **1833** | **716** | 18 | 28 | **1117** |

A static grep that counts any uncommented `MakeImage*(` call gives an upper bound: calculus 303, actuarial 53, hsm 756. The difference is mostly conditional or unused `$image` variables.

**Images are referenced from four directories:** calculusgif, mugif, forabgif and actuarialgif. Over the sweep, 1,085 distinct image paths were referenced, and all exist on disk except:
* `actuarial/examp/p106.cgi` builds `actuarial_p136_${a}_${b}.gif` from a parameter list, but the `6_12` combination was never rendered (`6_11` exists).
* `calculus/calc3/part4/p62.cgi:233` has `$gifFile1="calculus_p7_$none.gif` with the closing quote on a later line, so the `src` contains a newline and `&#32` padding and is broken for every seed.

HSM extras that don't port:
* 6 templates embed a Java `<applet>`: `hsm/trig/p17`, `hsm/trig/p20`, and copies such as `calcready/p667`.
* 305 templates have `<input type=button onClick="winTrig('trigidentities.cgi')">` helper pop-ups.

---

## 4. Offline execution on /usr/bin/perl 5.40.1

### 4.1 What breaks and what must be stubbed

| Issue | Where | Fix used |
|---|---|---|
| `CGI.pm` not installed (removed from core in 5.22) | engines `use CGI qw(:standard)`, `CGI::Carp` | Harness sets `$INC{'CGI.pm'}` and defines `param/header/remote_host/remote_addr/...`. `stublib/CGI.pm` parses `QUERY_STRING` for real engine runs. (Alternatively, `apt install libcgi-pm-perl`) |
| **`Switch.pm` not installed** (removed from core in 5.14; it is a source filter) | library :8326, :8614, :8931, :9087 (`switch($n){case 1 {...}}`), plus 18 template slots: hsm/algebra & calcready p206–210 and p607–610, using `case ([1..89])` range cases | Harness rewrites `switch/case` to `{ my $__swN=EXPR; if(...){} }` before `eval`. `stublib/Switch.pm` does the same as a `Filter::Util::Call` filter. (Alternatively, `libswitch-perl`) |
| `system()` to Mathematica in `MakeImage` | lib :3390 | Guarded by `$mmaOn=0` in every template; harness also overrides `CORE::GLOBAL::system` (0 calls seen) |
| `ad.pl` / `read_ad` opens `/home/staff/elias/saab/ad1.html` | ad.pl, lib :11168 | Fails silently and is harmless |
| File writes (`OpenFile`, `save_parameters`, `save_problems`, score files) | engines only, not templates | Harness never calls them. For real engine runs, cwd is `scratchpad/run` with real `tmp*` dirs |
| `use Math::BigInt ':constant'` inside `PowerRemainder` | lib :2853 | Lexically scoped; harmless |
| Barewords (`(Shuffled,Shuffled)`, `(Sun,Mon,…)`), `@_[0]` slices, `$hh` loop globals, redefinition of `DefineEXPRML` per template | everywhere | Fine without `strict`/`warnings`; the harness evals under `no strict; no warnings` |
| `require` caching | engine `GP` | Harness uses string-`eval` of the file contents each time (equivalent to `do`), so the same template can be re-run with new seeds |

No `defined(@array)`, `$[`, `$*` or other fatal-on-5.40 constructs exist in the engines, the library or any reachable template. All three engines pass `perl -c` with the stub CGI.

### 4.2 Harness code path (`harness.pl`)

1. In a `BEGIN` block, stub `CGI.pm` and `CGI::Carp`, and override `CORE::GLOBAL::system`. Define `param`, `header`, `remote_host` and the like in `main`.
2. `chdir` to the scratchpad so that any relative write lands there.
3. `load_perl()` reads a file, applies `unswitch()`, and evals `"package main; no strict; #line 1 \"$file\"\n$src"`. It is used for `ad.pl`, `admollc.pl` and `mylibmath2300Jax.cgi` (4 switch blocks rewritten).
4. Set the engine globals: `NewVariables()`, `$DisplayABCDE=1`, `$TurnHelpOn=1`, `$gridin=0`, `$mmaOn=1`, `$www`, and `$GIF_DIR` per suite.
5. Wrap `FinishProblem` to capture `$_[0]` (the prompt), `$saa..$see`, `$SAA`, `$gridin`, `$DisplayABCDE` and `$MMMM`. It then calls the original and captures `$right_ans[$prn]`, `@sabcde` and `$solution_to_save`.
6. For each `dir:from-to` and each seed:
   * Reset the per-problem globals; skip this with `--noreset` to emulate the engine.
   * Set `$prn=1`, `$NP=1`, `$PROBLEM_NUMBER=N` and `srand(seed*7919+N)`.
   * Eval the template under a 10-second `alarm`.
   * Emit a JSON line or a text block.

Example invocation: `perl harness.pl actuarial/examp:1 calculus/calc1/part3:5 hsm/algebra:10`. Real output:

```
actuarial/examp/p1.cgi seed=1 ok=1 FinishProblem=1
PROMPT: Let \(A \), \(B \) and \(C \) be three events such that \(P(B\cap C)=0, P(A)=0.35, P(B)=0.3 P(C)=0.2 \) ...
  a* 0.675   b. 0.780   c. 0.745   d. 0.850   e. 0.829
SOLUTION: ... \[\begin{align*} P(A\cup B \cup C) &amp = P(A) + ... = 0.675\\ \end{align*} \]
calculus/calc1/part3/p5.cgi  s(t)=(t^5-1)/(t^5+1), s'(t)  -> e* \( \frac {10 t^{4}}{(t^{5 } +1)^2} \)   (verified correct)
hsm/algebra/p10.cgi  V=abh solve for a  -> d* \(\frac{V}{bh}\), prompt embeds mugif/geom_help_28.gif
```

### 4.3 Results

* **Full sweep: 4,641 reachable templates × 5 seeds = 23,205 runs in about 7 seconds.** The run gave 0 Perl errors and 0 timeouts, `FinishProblem` was reached 23,205 times, and there were 0 `system()` calls. The first pass had 12 failures (hsm algebra/calcready p607–610, because of Switch range cases). These were fixed by extending the translator.
* **End-to-end runs of the unmodified engines** (cwd `scratchpad/run`, `perl -I scratchpad/stublib <repo>/saab/X.cgi`):
  * `calculus.cgi`, `QUERY_STRING=kindofproblems=calc1part3&problemchoice=random&popupnumber=3&rand_seed=42`: problems 3, 14 and 35 were picked, and the key file contained `jjjajjjdjjjd`. A follow-up submit with `PROBLEMNUMBER1..3=a,b,d` scored 67% and the key was overwritten with `ShuffledjjjShuffled`.
  * `actuarial.cgi`, examm, 30 problems: 30 MC problems with no errors.
  * `hsm.cgi`, calcready, 30 problems, seed 7: 19 MC and **11 free-text** problems (see §6.1).
* **Determinism.** Same perl, same seed, same output, so pre-generating N variants per template into static JSON is straightforward.

---

## 5. Math markup and what KaTeX conversion needs

All three engines load MathJax 2.7.2 `TeX-AMS_HTML-full` with `tex2jax {processEscapes:true}` and the defaults `processEnvironments:true`, `\( \)` and `\[ \]`. `$…$` is not a delimiter, and only 14 templates contain `$`-math-like text.

Measured over the sweep (number of templates containing each item, seed 1):

* **Delimiters:** `\(` appears in 4,503 of 4,641 templates and `\[` in 4,169.
* **Environments:** `align*` 1,420 · **`eqnarray*` 1,364** · `array` 524 · `aligned` 64 · `tabular` 30 · `center` 25 · `description` 13.
* **Bare environments outside any `\( \)`/`\[ \]`:** calculus 1,038/1,175, actuarial 444/1,633, hsm 72/1,833. These are mostly `eqnarray*` (1,283) and `array` (247), and they only render because of MathJax's `processEnvironments`.
* **Macros:** `\frac` 3,198 · `\left/\right` 1,930 · `\boxed`+`\color` 1,585 (red boxed answer in solutions) · `\text` 701 · `\sqrt` 685 · `\int` 616 · `\dfrac` 269 · `\hline` 264. There are also `\bf` 56, `\it` 29, `\over` 5, `\stackrel`, `\choose`, `\hspace` and `\phantom`. KaTeX supports all of these. None of the MathJax-only `\require`, `\enclose`, `\bbox`, `\class`, `\newcommand`, `\cases`, `\pmatrix` or `\longdiv` appear, although hsm.cgi loads the longdiv extension.
* **HTML entities:**
  * `&#32` (no semicolon) in 3,835 templates: the engine's newline replacement in solutions.
  * **`&amp` with no semicolon, used as the TeX alignment `&` inside math, in 2,460 templates.** In eqnarray it appears as `&amp = &amp` 2,746 times.
  * `&#160;` 184, `&Phi;` 37, `&#946;` 26, `&lt;` 18, `&#8804;`/`&#8805;`, `&#947;`, `&euro;`.
* **HTML tags:**
  * `<br/>` and `<font color=…>` are in nearly every template. `<center>` 1,498, `<img>` 968, `<li>` 720 (actuarial, without `<ul>`), `<table>` 226, `<a href>` 197 (e.g. `all_life_table.xml` pop-ups, `/examc_table.pdf`), `<input type=button>` 305, `<applet>` 6.
  * **Inline MathML `<math xmlns=…>`** in 80 templates: examc 36, trig 17, calcready 18, examp 6, calc1part3 2, geometry 1.
* **Raw `<` followed by a letter inside math** (e.g. `0<x<1`, `<Vega(t_2)`), which an HTML parser would treat as a tag: 22 templates (11 actuarial, 9 calculus, 2 hsm). 18 templates use the `&lt;` escape correctly.

**Conversion recipe** for KaTeX-compatible text in the rewrite's `html: true` + `\( \)` model:

1. Replace `\s*&#32\s*` with a newline. Then HTML-entity-decode **before** extracting math: `&amp`→`&`, `&lt;`, `&#160;`→space, `&Phi;`→`\Phi` inside math or Φ outside.
2. Extract math spans *before* any HTML parsing (because of the bare `<` issue), and escape `<`/`>` inside math as `\lt`/`\gt`, or write them with spaces.
3. Wrap bare `\begin{env}…\end{env}` in display math.
4. Rewrite `eqnarray*` as `align*` (or `aligned` inside `\[ \]`), turning `X &=& Y` into `X &= Y` and keeping `\\`.
5. Hand-fix or drop text-mode `tabular`, `center` and `description`, which hold image layout and lists.
6. Strip `<font>`/`<center>`. Keep `<br>`, `<table>` and `<img>` (rewriting the GIF paths under `public/`). Wrap orphan `<li>` in `<ul>`.
7. Drop the `<applet>` and `winTrig` buttons.
8. Convert the 80 MathML templates by hand or with a MathML-to-TeX step, or render them as native MathML.
9. `\boxed{\color{red}{…}}` works as is.

---

## 6. Defects found

Each was confirmed by running the template.

### 6.1 Engine and state bugs

* **`$gridin` leak in hsm.**
  * 368 slots set `$gridin=1`. Nothing resets it per problem, and 232 algebra / 501 calcready templates never assign it.
  * At risk (number above the first gridin=1 template, p327): 12 algebra and **281 calcready** templates.
  * The `--noreset` ascending run reproduced 8 leaks in each kind (p511, 514, 516, 521, 522, 524, 525, 526).
  * In the real `hsm.cgi` run, p638 (gridin=1) leaked into p656–p882. MC problems became text boxes whose expected answers include `\(c\)`, `\(b\)`, `\(14\)` and `\(8\)`, which cannot reasonably be typed. The key file was `…jjj5292jjj-0.87jjj8jjj\(c\)jjj\(b\)jjj\(14\)jjj\(b\)jjj26jjj\(8\)jjj38`.
* **`calc2allparts`** uses the undefined `$NUMBER_OF_CALC2ALLPART2` (calculus.cgi:1933, hsm.cgi:1876, actuarial.cgi:1920), so N=0 and the run crashes.
* **No bounds checks for methods 1 and 3.** calculus.cgi's actuarial caps (230/481/366/224) exceed the files on disk.
* **`AddNoise` noise is always ±1** (`int(rand(1))+1`), so 559 slots have a deducible answer. The answer-position bias is in §2.4.

### 6.2 Template content defects

| Template | Defect |
|---|---|
| `actuarial/examm/p42.cgi` | **Empty problem**: `$str_ml` and `$str_help` are empty and all choices are blank (266-byte file). Reachable |
| `actuarial/examc/p251.cgi` (and p252) | **Correct answer blank**: a second empty `$mlha=<<END\nEND` (line 39) overwrites the real one |
| `actuarial/examc/p354, p355` | Empty choice |
| `calculus/calc1/part5/p46.cgi` | `$mlc` heredoc is empty, so choice c is blank |
| `hsm/algebra/p138` (= calcready/p138) | `$sdd` assigned twice; `$see` never set, so choice e is blank |
| `calculus/calc1/part4/p77.cgi` | Solution is literally `\(mysol`: an unfinished placeholder with an unclosed delimiter. The prompt also has stray `\\` |
| `calculus/calc3/part4/p62.cgi:233` | Broken `<img src>` (newline in filename), every seed |
| `actuarial/examp/p106.cgi` | Missing GIF `actuarial_p136_6_12.gif` for one parameter pair |
| `hsm/algebra/p261` (= calcready/p261), `calculus/calc1/part1/p25` | Prompt truncated ("The height of the cylinder is" followed by the image). Choices a and b are identical (`π(36h−h³)`) on every seed |
| **Always-duplicate choices** (every seed) | examfm/p47 (b=d=e), examp/p94 (b=c=d), calc2part2/p27 (d=e), hsm algebra & calcready p107, 261, 301, 339, 340, 476, 491; calcready p711; trig/p61 |
| **Sometimes-duplicate choices** | 52 more files, e.g. calc2part1 p3, p4, p6, p11, p43, p77, p130; examc p27, p355, p391, p396; exammfe p93, p94, p101, p105, p308; examp p11, p15, p58, p77, p85; trig p12–15, p77; geometry p11, 36, 75, 76, 82. Full list in `perfile.txt` |
| **Correct answer text equals a distractor** (ambiguous scoring) | examp/p15, calc2part1 p4, p11, p77; calc2part2/p123; calc2part3/p76; calc3part5/p80; algebra/calcready p305; calcready/p665; geometry/p82; trig/p15 (20 of 21,035 MC runs) |
| **Unbalanced `\(`/`\)`** | examc p116, 117, 152–154, 157–159, 176, 246, 332; examfm p84, 90; exammfe p79, 103, 278, 283; examp p162; calc1part4 p77; calc3part4 p31, 35, 56; calc3part5 p29; geometry p142 |
| **Non-parameterised** (identical prompt across 5 seeds) | 102 files, e.g. exammfe 13, examm 10, examc 10, calcready 19 |
| Typos, rendering only | `\(sec(x)\)` (no `\sec`), "spehere", "expressiom", "conlcude" in calculus/calc1 |

Spot checks of correctness: examp/p1, examp/p94 (0.532), examfm/p47 (3,993), calc1part3/p3 (1/64) and calc1part3/p5 (10t⁴/(t⁵+1)²) were all recomputed by hand and are correct. Apart from the blank-answer cases above, no wrong keys were found, but the answers were not verified systematically.

### 6.3 Clutter (not reachable)

The reachable directories also hold `.tex` sources (one per pN in calculus/actuarial), `pp.tex`, `.bak`, `.cgi~`, `Old.cgi`, `_.cgi` and `*_stuff_replaces` siblings. For example, hsm/algebra has 654 `.cgi.bak` and 503 `.cgi~` files, and examm has 480 `.tex.bak` and 433 `pp.tex`. Sibling directories `examcmuorg`, `examcold`, `exampp`, `exammfemuorg`, `calcreadyold`, `newcalcready` and `PossibleFutureProblems` are never referenced by the engines.

---

## 7. Recommendation for replacing lib/generators.ts and lib/calculus.ts

1. Use `harness.pl --json --seeds K` (K≈20–50) to pre-generate static variant banks per kind. Sizes would be roughly 1,175 + 1,608 + 924 unique templates × K. Dedupe HSM by file hash: calcready = algebra ∪ (geometry/trig copies) ∪ 21 originals.
2. Post-process with the §5 recipe into `Problem{html:true, prompt, choices, answerIndex, solution, image}`. For gridin templates, emit `accept: [saa]` from the record's `gridin` flag, and reset `$gridin` per template so the leak isn't reproduced.
3. Drop or quarantine the §6.2 defect list and any record whose 5 normalised choices are not distinct. Re-shuffle the choices client-side to remove the median/extreme bias and the AddNoise pattern.
4. Copy only the referenced GIFs: 1,085 distinct paths from calculusgif, mugif, forabgif and actuarialgif.
