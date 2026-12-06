# Audit: MathDrills, timed attacks, youngsters' drills and tools (legacy Perl vs Next.js rewrite)

Read-only audit. Nothing in the repo was modified.
Legacy root: `saab`; drills live in `saab/mathdrills/`.
Rewrite files: `lib/generators.ts` (SUITES), `components/Runner.tsx` (grading), `lib/rng.ts` (`parseAnswer`, `fracStr`),
`app/test/[id]/page.tsx` (TableQuiz), `app/tools/page.tsx`, `app/worksheet/page.tsx`.

---

## 0. Cross-cutting findings

### 0.1 Common harness used by sdv / percent / workcompletion / act / primef / lcmgcd
These scripts all use the same CGI harness (`percent.cgi` and `sdv.cgi` lines 25-295 differ only in layout):

- **Problems are served in a fixed rotation, not at random.** `$counter` is kept in hidden `oldcounter`, so `$select=$counter`
  goes 1,2,…,N,1,… (`sdv.cgi:297-318`, N=10; `percent.cgi:295-316`, N=12; `workcompletion.cgi` N=7; `act.cgi:254-274`, N=10;
  `lcmgcd.cgi` N=2, which alternates LCM and GCD; `primef.cgi:299` forces `$select=1`). Each template's parameters are random.
- **The correct answer lives in a cookie** (`oldanswer`, or `prime_oldanswer` / `lcmgcd_oldanswer`). The problem text round-trips through hidden `oldproblem`.
- **Grading** is `abs(answer - eval($student_ans)) < 1e-6` (`sdv.cgi:130`, `percent.cgi:129`, `workcompletion.cgi:113`, `act.cgi:105`).
  Because of the `eval`, "m/n" fraction answers work. The answer must contain a digit (`$test_empty = /\d/`), and whitespace is stripped.
  lcmgcd uses a plain numeric compare (`abs(a-b)<1e-5`). primef compares strings.
- **After every answer the page shows feedback:** "Old Problem: … Your answer was: … You are right./You are not right. The answer is: X".
  The score line reads "You did N problems right out of M problems. Your score is P percent". sdv and percent also append
  "with hints"/"without hints". The next problem is generated either way, because the student does not retry.
- **Hints:**
  - sdv, percent, workcompletion and primef have a "Hint For New Problem" button that reveals `$help` in the right cell.
  - sdv and percent also have a "Without Hints" button. It resets the score and changes the label to "New Problem (Without Hint)".
    In that mode the hint text is "You chose to not have hints. To reactivate the hints, Press Restart Scoring".
  - act.cgi shows its hint in a separate frame: `sdv_help.cgi?<encoded hint>`. The tokens PLUS/BREAK/OVER/EQUAL/SUP become `+ <br> / = ^` (`sdv_help.cgi:7-19`).
- **Units:** sdv prints a unit label after the input box (`$unit`: "hours", "miles", "miles per hour").
  Every sdv prompt ends "Do not label your answer, it is already labeled for you."
- **Scoring state** lives in cookies `*_score` / `*_try`. Pressing "Restart Scoring" zeroes them.
  `NP` (tries) is incremented whenever a new problem is generated, including the first page view.

### 0.2 Defects shared by many originals (do NOT copy)
| Defect | Where |
|---|---|
| **Remote code execution:** `eval($student_ans)` runs arbitrary Perl. The only filter is "contains a digit", so `system(q(id));1` gets through. | sdv.cgi:130, percent.cgi:129, workcompletion.cgi:113, act.cgi:105 |
| **Shell injection / arbitrary file write.** Hidden `oldfilename` and `oldfilename_problems` go straight into 2-arg `open(">>$f")`, `open(">$f")` and `open("$f")`, and into `system("rm -f $save_file_problems")`. | worksheet.cgi:1040-1053, 1063, 1071, 1080, 1110-1123 |
| **Arbitrary file read (path traversal).** `open(data,"<".param('oldfilename'))`. | fruitaddition.cgi:244-245, additiontable.cgi:175 (dead code there) |
| **Reflected XSS.** Hidden `oldproblem`, the student's answer, fc1 inputs, table cells and the `sdv_help.cgi` query string are echoed without escaping. | all drills; fc1.cgi:155-164; additiontable.cgi:366; sdv_help.cgi:28 |
| **Answers visible client-side.** fraction.cgi puts `rightans`/`mixed`/`old_gcd` in hidden fields and **grades against those client-supplied values**. factor.cgi puts `oldRightFactors` and `oldpoly` in hidden fields. The other drills keep the answer in a cookie. | fraction.cgi:321-330; factor.cgi:623-644 |
| **Shared cookie names cause cross-drill interference.** sdv/percent/workcompletion/act all use `oldanswer`, so two tabs corrupt each other. sdv writes `percent_score`/`percent_try`, so sdv and percent share one score. fraction.cgi uses generic `score`/`try`. | sdv.cgi:91,151,320; percent.cgi |
| **Temp files are never cleaned up** (one per problem for fruit addition) and their names embed the client IP. | fruitaddition.cgi:210-235, worksheet.cgi:1017-1056 |
| **Unbounded size from a hidden field.** Table size `oldlevel` and amortization `years` have no upper limit (DoS). | additiontable.cgi:35, amortization.cgi:45 |
| **Dead or unreachable code:** sdv Problems 11/12 are referenced but don't exist; workcompletion Problems 8-10 are unreachable (N=7); `Level` buttons are commented out in sdv, act and workcompletion. | |

### 0.3 Rewrite-wide gaps
- **Free answers are graded by numeric value only, with tolerance.**
  - `Runner.tsx:42`: `|v-answer| <= tolerance` (default 0.01). `parseAnswer` (`lib/rng.ts`) accepts only `n`, `n/d`, `w n/d` and decimals.
  - So there are no textual answers (factorisations, "2^2 3 5^2"), no lowest-terms or mixed-number requirement, and no multi-field answers (x, y, z, u).
- **No levels or options for any MathDrills suite.** `Runner` only accepts `variants` for calculus/hsm/actuarial/mathcounts/vocab.
- **No "without hints" mode, no per-drill restart-scoring, no hint reveal of partial answers.**
- **Mixed-number sign bug in the tools page:** `parseAnswer` (`lib/rng.ts`) handles `"-1 1/2"` correctly as -1.5,
  but the fraction calculator's own parser (`app/tools/page.tsx:84-85`) turns `"-1 1/2"` into `(-1*2+1)/2 = -1/2`, which is wrong (see §16).

---

## 1. md.cgi — MathDrills index (`saab/mathdrills/md.cgi`)
- The page is static HTML from `$mathematics_tests_drills` (md.cgi:307-395). Links, in this order:
  1. Factoring Polynomials → `mathdrills/factor.cgi`
  2. Problems on distance, speed and time → `sdv.cgi`
  3. Percentage Word Problems → `percent.cgi`
  4. Prime Factorization Problems → `primef.cgi`
  5. LCM and GCD Problems → `lcmgcd.cgi`
  6. Work Completion Problems → `workcompletion.cgi`
  7. Roots of Polynomials Problems → `act.html`
  8. Linear Equations → `lineq.cgi`
  9. MATHCOUNTS Drills (external `mathcounts.saab.org/mc.cgi`)
  10. Fraction Attack → `fraction_a.html`
  11. **Fraction Calculator → `fc.cgi`** (the broken one, not `fc1.cgi`)
  12. Fraction Drills → `fraction.cgi`
  13. ArithmAttack → `attack.html`
  14. Online Math Worksheet Generator (New) → `worksheet.cgi`
  15. Addition For Youngsters (New) → `fruitaddition.cgi`
  16. Addition Table For Youngsters (New) → `additiontable.cgi`
  17. Multiplication Table For Youngsters (New) → `multiplicationtable.cgi`
  18. Then: Missouri math tests, actuarial.html, sat.cgi, mathc_table.cgi, moe mirror, actuary, Loan Amortization Schedule → `amortization.cgi`.
- Header: "Welcome To The Math Drills Homepage (100% Free) Copyright 1999-2006 Elias Saab, Tested by Daniel E. Saab".
- Defects: it links to broken `fc.cgi`. `orig_aatack.html` and `fraction_aMathjax.html` are not linked from here; they are reached from attack.html and fraction_a.cgi.
- Rewrite: `lib/catalog.ts:12-31` lists factor…fruit/tables. It has **no entry for the 60 s original ArithmAttack (orig_aatack) or for the MathJax Fraction Attack**.

---

## 2. factor.cgi — Factoring Polynomials (`saab/mathdrills/factor.cgi`, 2015 version)

### Options (buttons at factor.cgi:653-670)
- **Monic Polynomials / General Polynomials.** Default is Monic, with `$kind='Monic Polynomials'`.
- **Degree 2, 3, 4, 5.** Default is 2. `olddegree` holds "Degree n", which is reversed and multiplied by 1.
- **Level 1-5.** The coefficient bound is `level = 3*L+2`, i.e. **L1=5, L2=8, L3=11, L4=14, L5=17** (factor.cgi:79-85). Default `level=5`, `lev=1`.
- "Restart Scoring".

### Generation (FindCoefProblem, factor.cgi:195-230)
- **Variable:** random from `x y z u v s t w` (factor.cgi:487-488).
- **Monic:** n factors `(x + b_i)`, with `b_i ∈ ±[1..level]`. There is no zero, and repeats are allowed.
- **General:** n factors `(a_i x + b_i)`, with `a_i, b_i ∈ ±[1..level]`, each pair divided by gcd(|a|,|b|) so every factor is primitive.
  If both are negative, only `a` is flipped positive (`if AA*BB>0 && AA<0 then A=-A`). So `(-2x-3)` becomes `(2x-3)`: a different factor, not a sign normalisation.
- **Display:** the expanded polynomial, with `<sup>` exponents and coefficient ±1 elided (`expand`, factor.cgi:249-316).

### Prompt wording (factor.cgi:529-545)
```
Level $lev, $kind, Degree $n
Write your  answer in the form (a$var + b) (c$var +d) .... (e$var +f)
New Problem, Factor:
$poly
```

### Answer format and grading
- **Parsing** (`FindFactorsAnswer`, 359-403): the answer is lower-cased, whitespace removed, and split at every `)`.
  `(..)^k` repeats a factor k times; only a single-digit k is supported. Each factor may be written `(Ax+B)` or `(B+Ax)` (`FindCoefFactor`, 405-461).
- **Comparison** (149): the student's factors are re-expanded and compared **as a string** with the original expanded polynomial (`$poly_answer eq $old_poly`).
  - So factor order does not matter, and any product that expands identically is accepted (e.g. `(-x+2)(-x+3)` for x²-5x+6).
  - A leading constant like `2(x+1)` is not parseable. Using a different variable letter fails.
- **Hints and partial credit** (160-181): on a wrong answer `NA` (attempts) is incremented. While `NA < n`, the input is **pre-filled with the
  first NA correct factors** (`default_value .= RightFactors[NA-1]`), and the message is "You are not right. I am giving you a hint (…)".
  - Bug: the message always prints `RightFactors[0]`.
  - When `NA` reaches n, a new problem is shown with "Wrong … The answer is: (…)(…)".
- **Scoring:** `NF += n` per problem (factors offered). On a correct answer `NFD += n - NA` (factors minus hints used).
  The message reads "You did X factors right out of Y factors. Your score is P percent".

### Original defects
- The answer is exposed in hidden `oldRightFactors`.
- `expand` uses `@C[$0]` (`$0` is the script name) at line 311 and works only by accident.
- General-mode sign normalisation is wrong (above).
- Single-digit exponent only.
- Score cookies `factor_score`/`factor_try`.

### Rewrite (`lib/generators.ts:27-32`) vs original
- The rewrite asks **"give the larger root"** as a number. It is not a factoring drill at all: no textual factorisation, no degree 3-5,
  no General (non-monic) mode, no levels, no variable choice, no factor-reveal hints, no factor-based scoring.
- Math and wording bugs:
  - `ri(-9,9) || 3` gives a/b in ±9, so the root range differs from L1 (±5).
  - When `s = 0` it prints `x^2 + 0x - 9`.
  - When `p = 0` it is impossible (a,b ≠ 0), fine.
  - The prompt "Factor … — give the larger root" mixes two tasks.
- **Port:** implement a textual factor-answer parser plus polynomial-equality check (expand both sides; compare coefficient arrays,
  not strings), Monic/General × Degree 2-5 × Level 1-5, factor-reveal hint flow and factor scoring.

---

## 3. sdv.cgi — Distance, speed, time (`saab/mathdrills/sdv.cgi`)

### Options
Restart Scoring, Without Hints, Hint For New Problem. Level is fixed (`$level=5`, buttons commented out at 234-237), so `levs=25` and `levt=15`.

### Templates, in rotation (each prompt also ends "Do not label your answer, it is already labeled for you.")
| # | Lines | Params | Wording (verbatim) | Answer | Unit | Hint |
|---|---|---|---|---|---|---|
| 1 | 354 | speed=25..49, time=2..16 | "A car is traveling from city X to city Y at constant speed of $speed miles per hours. The distance between these two cities is $distance miles. How long did it take the car to go from city X to city Y?" | time | hours | "To find the time you divide the distance by the speed." |
| 2 | 374 | same | "A car is traveling from city X to city Y at constant speed of $speed miles per hours. It took the car $time hours to make the trip. What is the distance between these two cities?" | distance | miles | "To find the distance you multiply the time by the speed." |
| 3 | 395 | same | "A car is traveling from city X to city Y at constant speed. The distance between the two cities is $distance miles. It took the car $time hours to make the trip. What is the speed of the car?" | speed | miles per hour | "To find the speed you divide the distance by the time." |
| 4 | 416 | s1=8..12, more=2..4, time=2..16 | "Two cyclists start at the same time and travel in opposite directions. One travels at $more miles per hours faster than the other. In $time hours, they are $distance miles apart. What is the speed of the slowest cyclist?" (d=t(2s1+more)) | s1 | mph | "Put x the speed of the slowest cyclist and x + $more the speed of the fastest cyclist. Now the sum of their speeds times $time should be equal to $distance. Write the appropriate equation and solve for x." |
| 5 | 439 | s1=7..11, s2=s1+1..4, time=2..16 | "Two cyclists start at the same time from two cities X and Y and travel towards each other at speeds $speed1 and $speed2 miles per hours respectively. The distance between the two cities is $distance miles. At what distance from city X do they meet?" | t·s1 | miles | "Put x the distance from city X to where they meet. The distance from that point to city Y is $distance-x. The time it took each one of them to meet is the same. Equate the two times by dividing each distance by the corresponding speed of each cyclist. Then solve for x." |
| 6 | 467 | s1=8..12, rest=2..5, s2=2..3, m=1..2; total=m(s1+s2)+rest | "One cyclist travels from city A to city B at a constant speed of $speed1 miles per hour. She rests $time1 hours in city B, then she goes back to city A walking at $speed2 miles per hour. It took her $time hours from start to finish. What is the distance between the two cities?" | m·s1·s2 | miles | "Put x the distance between the two cities. The time to go plus the time to come back plus the time to rest which is $time1 is equal to $time. The time to go is x divided by $speed1. The time to come back is x divided by $speed2. Write the appropriate equation and solve for x." |
| 7 | 498 | still=110..149, wind=10..24, t=2..5 | "A plane flies $dist1 miles with the wind and $dist2 miles against the wind during the same time. Suppose that the speed of the wind was $speedwind miles per hour. Find the speed of the plane when the speed of the wind is zero." | still | mph | "Put x the speed of the plane when the speed of the wind was zero. Then x + w and x - w will be its speeds with and against the wind. The time traveling with the wind is obtained by dividing $dist1 by x + w and the traveling against the wind is obtained by $dist2 by x - w. These two times are equal. Write the appropriate equation and solve for x." |
| 8 | 533 | s1=25..30, mult=2..4, s2=mult·s1, t2=3..6, t1=mult·t2 | "Two cars, one averaging $speed2 mph and one averaging $speed1 mph, start from city A to go to a city B. The slower car arrived $diff hours after the other car to city B. Find the distance between city A and city B." | t1·s1 | miles | "Put x the distance between the two cities. Then x divided by $speed1 must exceed by $diff the quantity x divided by $speed2. …" |
| 9 | 565 | s1=3000·(1..3), s2=s1+1000·(1..2), t=10·(2..6) min | "Two space rockets are launched. The first one with speed of $speed1 mph was launched. The second one with speed of $speed2 mph was launched $time minutes later. Find the distance when they will be at equal distance from earth." | round(s1·s2/(s2-s1)·t/60) | miles | "… Be careful to change $time minutes to a fraction of an hour." |
| 10 | 603 | s1=10,12,14; s2=s1+1..2; rest2=5/10; rest1=2·rest2; dist2=int(s2/(diff+1)); loop until d≥s2 | "Two cyclists travel from city A to city B and start at the same time. The speed of the first cyclist is $speed2 mph and the speed of the second cyclist is $speed1 mph. After $dist2 miles the first cyclist returns to city A, rest $rest2 minutes and starts going back to city B. The two cyclists arrives at the same time in city B. Knowing that the second cyclist took a $rest1 minute rest, what is the distance between city A and city B. Round your answer to the nearest 10th of a mile." | x=s1(120·d2+(r2-r1)s2)/(60(s2-s1)), rounded to 0.1 | miles | Gives both time expressions: "2·d2 / s2 + r2/60 + x/s2" and "r1/60 + x/s1". |

### Original defects
- **Problem 9:** the answer is rounded to an integer, but the prompt never says to round. With the 1e-6 tolerance, exact answers like 4500.0 work, but non-integers are graded against the rounded value.
- **Problem 10:** answers are graded to 1e-6 against the value rounded to 0.1.
- Typos: "miles per hours", "the slowest cyclist", "arrives".
- The `eval` RCE.

### Rewrite (`generators.ts:33-38`)
- Only 3 templates: car-time (close to #1), "train" distance and "cyclist" speed. The last two are new wording, not the originals.
- Speeds are picked from a fixed list, and time is 2..12 instead of 2..16.
- **Missing templates 4-10**, the units label, the "Without Hints" mode and the rotation order.

---

## 4. percent.cgi — Percentage word problems (`saab/mathdrills/percent.cgi`)

Same harness as sdv (hints, without-hints, restart). There is no unit label; the input is size 15. All 12 templates rotate in order:

| # | Line | Params | Wording (verbatim, condensed whitespace) | Answer |
|---|---|---|---|---|
| 1 | 351 | sale=$300/600/900, pct=10/20/30 | "A television is on sale for $tt. If the sale price is $percent % less than the regular price. What was the regular price? Give your answer to the nearest one hundredth." | round(sale/(1-p),2) |
| 2 | 377 | regular=$300.00–$499.99, pct=10..19 | "The regular price of a television in a store is $tt. The Sunday paper has an ad saying that this store is having a sale on this television. The ad says that this television will be sold $percent % less than the regular price. What is the sale price? Give your answer to the nearest one hundredth of a dollar." | round(reg(1-p),2) |
| 3 | 404 | total=40k..100k step 20k, part1=20k..50k (<total), r1=5.00–5.99%, r2=2.50–2.99% | "Patricia Smith received $tt1 profit from the sale of her house. She invested part of that amount at $percent1 % and the rest at $percent2 %. She earned a total interest of $tt during the first year. How much did she invest at $percent1 %?" | part1 |
| 4 | 447 | t=20k..50k, p1=2.50–2.99, p3=4.00–4.79, p2=5.00–5.99 with p2>p3>p1 | "Suppose that $tt is invested at $percent1 % for a year. How much more money should have been invested at $percent2 % to produce a yearly yield of $percent3 %? Give your answer to the nearest one hundredth of a dollar." | round((p3-p1)t/(p2-p3),2) |
| 5 | 485 | t=20k..50k, r=5.00–7.99, n=2..5 | "Brenda Dixon invested $tt in a bank at $percent1 % for $n years. The interest was compounded yearly. Find the amount of money she will have in the bank at the end of $n years. Give your answer to the nearest one hunderdth of a dollar." | round(t(1+r)^n,2) |
| 6 | 517 | t=20000..34999, r, n=2..5 | "Al Dixon invested an amount of money in a bank at $percent1 % for $n years. The interest was compounded yearly. At the end of of $n years, Al Dixon had $tt1 in the bank. Find the orginal amount invested $n years ago. Give your answer to the nearest dollar." | round(t1/(1+r)^n,0) |
| 7 | 552 | t=200k..340k step 10k, r=5.00–7.99 | "Daniel Saab invested $tt in a bank at x % for one year. At the end of that year, Daniel had $tt1 in the bank. Find x. If you find that the answer is .05 or 5 %, then give your answer as 5 do not put the % sign with it." | r (2 dp) |
| 8 | 589 | t=20000..34999, r, n=2..5 | "J.J. invested $tt in a bank at x % for $n years. The interest was compounded yearly. At the end of $n years, J.J had $tt1 in the bank. Find x. If you find that the answer is .05467 or 5.467 %, then give your answer as 5.47 do not put the % sign with it." | r (2 dp) |
| 9 | 625 | n=3..6 brands, prices $2.12–$3.11, pct=7..11 | "A bookstore sells $n brands of notebooks for $p1, $p2, … and $pn respectively. The bookstore would like to raise the price of each brand by the same amount so that there is a $percent % increase in the average price per notebook of the $n brands. How much should be added to the price of each brand to achieve this result. Round your answer to the nearest one hundredth." | round(pct·Σp/(100n),2) |
| 10 | 670 | bonus=$1,000–$2,800 step 200, n=2..6, r=4..8%, start 1980..1988 | "Starting in $date0, Pat Smith was receiving a $a1 bonus from her employer each January 1. Pat was putting the money in an account that pays an annual yields of $percent % compounded yearly. How much money did she have in the bank on January 1,$date after deposting her bonus for that year. Round your answer to the nearest one hundredth of a dollar." | Σ_{i=0..n} a(1+r)^i |
| 11 | 722 | n=2..5, start 1970..1978, otherwise same as 10 | Same as #10 with "Paula Anderson"/"Paula" | same |
| 12 | 775 | bonus a, extra=$100–$400 | "Starting in $date0, Amy Jo was receiving a $a1 bonus from her employer each January 1. Her employer told her that her bonus would be increased by $extra1 each year. Amy Jo was putting the money in an account that pays an annual yields of $percent % compounded yearly. How much money did she have in the bank on January 1,$date after deposting her bonus for that year. Round your answer to the nearest one hundredth of a dollar." | a+n·extra + Σ_{i=1..n}(a+(n-i)extra)(1+r)^i |

- Hints (verbatim in source) set up each equation.
  - #3: "Put x the the part invested at r1 %. The amount invested at r2 % will be T-x. … p1 x + p2 (T - x) = I. Solve it for x. It is advisable to multiply the two sides by 10000 first."
  - #10-12: show the year-by-year accumulation and "This last quantity is equal to: a(1- per^(n+1))/(1-per) Why?".

### Original defects
- #7 hint prints "$t - $t1 = $int", which is reversed (should be t1 - t).
- `putcomma` breaks for values under $1000 or at least $1,000,000, and for non-integers (`$4,0.5`).
- Typos: "approoriate eqaution", "hunderdth", "orginal", "deposting".
- `eval` means `"1,234"` evaluates to 234 (comma operator), so comma-formatted answers are silently wrong. The RCE also applies.

### Rewrite (`generators.ts:39-47`)
- 3 templates. Only "television on sale" corresponds to an original (#1), and its numbers are chosen so the result is exact,
  whereas the original needs rounding to cents (e.g. $300 at 30% off gives 428.57).
- "What is p% of N" and "percent increase" are inventions.
- **Missing #2-#12** (investment mixture, yield, compound interest forward/back, find rate, notebooks, bonus annuities).

---

## 5. primef.cgi — Prime factorization (`saab/mathdrills/primef.cgi`)

### Levels 1-5 (`GenNumber`, 361-408)
| Level | Primes |
|---|---|
| L1 | {2,3,5} |
| L2 | {2,3,5,7} |
| L3 | {2,3,5,7,11} |
| L4 | {2,...,13} |
| L5 | {2,...,17} |

- Each exponent is in 0..2 (`k=3`). The last prime's exponent is forced to be at least 1.
- For L3 and above, primes after the first three are included with 50% probability.
- Defect: at L3+ the number can be **1** (first three exponents 0 and later primes skipped), giving an empty answer.
- At L5 numbers reach about 2.6×10¹¹.

### Prompt (419-426), verbatim
```
Find the prime factorization of: N.
Enter the prime factorization below separated by a blank space.
To enter the prime factorization of 300=2^2 3 5^2, you can enter it in any order 3 2^2  5^2.
```

### Grading
- `clean()` (346-359) splits on whitespace and sorts numerically. `"2^2"` sorts as 2, so any order is accepted.
- The result is string-compared with the canonical form (`p^e` for e≥2, `p` for e=1).
- Rejected: `2 2 3`, `2*3`, `2^1`, `×`.

### Hint, score and other notes
- Hint: "Part of your answer is: <last prime-power>".
- Score: per problem, cookies `prime_*`.
- Page title is wrongly "Word Problems Drills".

### Rewrite (`generators.ts:48-52`)
- The rewrite is **multiple choice**, not typed. Numbers are a·b·k with primes up to 11.
- Distractors are often nonsense or non-prime: `${a} × ${n/a+1}`, `${n} × 1`, `${a+1} × ${b}`. So the correct answer is the only all-prime option, and the question is trivially guessable.
- It uses `×` notation instead of the original `p^e` with blanks.
- No levels, no hint.

---

## 6. lcmgcd.cgi — LCM and GCD (`saab/mathdrills/lcmgcd.cgi`)
- Levels 1-5 use the same prime sets as primef. `GenNumber` at 344-383 forces `exponent[0]≥1`, so **both numbers are always even**.
  `GenNumber1` (392-431) is unused.
- Problems alternate: odd turns are LCM, even turns are GCD (N=2).
- Wording (443, 479):
  - "Find the lowest common multiple of: A and B ."
  - "Find the greatest common divisor of: A and B ."
- Hint: "The prime factorization of A is: … The prime factorization of B is: …".
- Grading: numeric `abs < 1e-5` with no eval. Cookies `lcmgcd_*`.
- Rewrite (`generators.ts:53-57`):
  - a, b are random in 3..60, and LCM vs GCD is a coin flip.
  - No levels.
  - The hint is a generic formula instead of the two factorizations.
  - The GCD solution text "Common divisors of a and b: the greatest is g" explains nothing.

---

## 7. workcompletion.cgi — Work completion (`saab/mathdrills/workcompletion.cgi`)

7 templates in rotation (N=7; templates 8-10 are sdv copies and unreachable). "You can give the answer as a fraction m/n." Graded by eval to 1e-6, so a decimal like 2.857 is **wrong** and the fraction must be typed.

| # | Line | Params | Wording (verbatim) | Answer |
|---|---|---|---|---|
| 1 | 304 | t1,t2=2..8 | "The first painter can finish a paint job in $t1 hours. The second painter can finish the same job in $t2 hours. How long would it take them to finish the job if they are working together." | t1t2/(t1+t2) |
| 2 | 348 | t1=2..8, t=2..6, t<t1 | "Two gardners can finish a plowing job in $t hours. The first gardner, working alone, can finish the same job in $t1 hours. How long would it take the the second gardner to finish the same job alone." | t·t1/(t1-t) |
| 3 | 380 | t1,t2,t3=2..8 | "Three workers are to accomplish a job. The first worker can finish the job in $t1 hours. The second worker can finish the job in $t2 hours. The third worker can finish the job in $t3 hours. How long would it take the three workers to finish the job if they work together?" | t1t2t3/(t1t2+t2t3+t1t3) |
| 4 | 413 | t1,t2=2..8, t=2..5, t<t1,t2, den>0 | "Three workers are to accomplish a job. The first worker can finish the job in $t1 hours. The second worker can finish the job in $t2 hours. The third worker can finish the job in x hours. The three workers can finish the job in $t hours if they work together. Find x." | t·t1·t2/(t1t2-t·t2-t1·t) |
| 5 | 455 | t1,t2=2..8, t=2..5 < both | "A pool has two inlet pipes. The first inlet can fill the pool in $t1 hours, the other can fill it in $t2 hours. If the first pipe is open for $t hours and then the second is open. How long will take for the pool to be filled after the second pipe is open." | (1-t/t1)/(1/t1+1/t2) |
| 6 | 501 | t1=2..6, t2=2..11 > t1 | "A pond has an inlet to fill it up and an outlet to drain it. The inlet can fill it in $t1 hours and the the outlet can drain it in $t2 hours. Suppose the pond was empty and the person in charge of filling it up opened the inlet but forget to close the outlet. How long will take for the pond to get filled?" | 1/(1/t1-1/t2) |
| 7 | 541 | t1=2..6, t=2..4 < t1, t2 > t1 | "… After $t hours, he realized that the outlet is still open. At that time, he closed the outlet. How long did it take for the pond to get filled after the outlet was closed?" | t1(1-t(1/t1-1/t2)) |

- Hints are `<pre>` ASCII fraction layouts (e.g. "1/x = 1/t1 + 1/t2 + 1/t3").
- Original defects:
  - #5 hint uses the names u and v the opposite way from the code.
  - #7 hint says "still have to be filled by the outlet"; it should say inlet.
  - Typos: "gardner", "approoriate eqaution".
- Rewrite (`generators.ts:58-61`):
  - Only template #1, and it is restricted to `b = a·k` with a=2..9.
  - Graded at 0.01 tolerance; the original needs an exact fraction.
  - **Missing #2-#7.**

---

## 8. act.html / act.cgi — Roots of polynomials (`saab/mathdrills/act.html`, `act.cgi`)
- `act.html` is a frameset: `act.cgi` at 75% width, plus the hint frame `sdv_help.cgi` (which has a stray `";` and HTML after `</frameset>`).
- 10 templates rotate in order (`act.cgi:254-274`). Variable: random from x y z u v s t w.
- Roots r1, r2 ∈ ±[1..5]; a ∈ 1..5. Answer graded by eval to 1e-6, so fractions are accepted.

| # | Line | Display (verbatim structure) | Ask | Answer | Hint (verbatim after token decode) |
|---|---|---|---|---|---|
| 1 | 335 | "If one root of a x^2 + b x + c = 0 is r1, what is the other root?" (b literally "b"; a and c numeric, c=a·r1·r2) | other root | r2 | "Remember that the product of the two roots of a x^2 + b x + c = 0 is c / a ." |
| 2 | 360 | "If the roots of a x^2 + b x +c=0 are r1 and r2, what is a?" (a, b letters; c numeric) | a | a | product hint |
| 3 | 383 | "If the roots of [a] x^2 + b x + c=0 are r1 and r2, what is c?" | c | a·r1·r2 | product hint |
| 4 | 407 | "If one of the roots of [a] x^2 [±b] x + c=0 is r1, what is the other root?" (b=a·m, m=1..5) | other root | -m-r1 | "…the sum of the two roots … is - b / a ." |
| 5 | 434 | "If the two roots of [a] x^2 + b x + c=0 are r1 and r2 what is b?" | b | a·m | sum hint |
| 6 | 463 | "If the two roots of a x^2 [±b] x + c=0 are r1 and r2 what is a?" | a | a | sum hint |
| 7 | 492 | "If one of the roots of [a] x^2 [b] x [m] c=0 is r1 what is c? You can give the answer as a fraction a/b." (a,b ∈ ±1..5, m=1..5) | c | -(a r1² + b r1)/m | "Replace x by r1 and solve for c." |
| 8 | 540 | "If one of the roots of [a] x^2 +b x [c]=0 is r1 what is b? You can give the answer as a fraction m/n." | b | -(a r1²+c)/r1 | "Replace x by r1 and solve for b." |
| 9 | 579 | "If one of the roots of a x^2 [b] x [c]=0 is r1 what is a? You can give the answer as a fraction m/n." | a | -(b r1 + c)/r1² | "Replace x by r1 and solve for a." |
| 10 | 621 | "The value of <poly degree 3 or 4, coeffs ±1..3, one coefficient replaced by b> at x=v is P. Find b." (v ∈ ±1..3) | b | the hidden coefficient | "Replace x by v ou to get a function of b. Solve this function of b = P for b." |

- Score: "You did N problems right out of M problems" (cookies `act_score`/`act_try`). No levels; the Level buttons are commented out.
- Original defects:
  - #7: `if (rand()<.5){$mult=-$mult}` runs *before* `$mult` is assigned (lines 502-503), so m is never negative.
  - #10 hint typo "ou".
  - #10 `findcoef` uses global `@B`, and the display of the leading coefficient is quirky.
  - `eval` RCE.
  - XSS in sdv_help.cgi.
- Rewrite (`generators.ts:71-74`):
  - The single template is "Find the larger root of x² + (s)x + (p) = 0", which is **not any of the 10 originals**.
  - Prints `(0)x` when a = -b.
  - Missing all Vieta (sum/product) templates, the substitution templates, the polynomial-value template, the fraction answers and the hint frame.

---

## 9. lineq.cgi — Linear equations (`saab/mathdrills/lineq.cgi`)

### Options
- **"2 Variables" / "3 Variables" / "4 Variables"**, using variables x, y, z, u. Default is 2.
- **Level 1-5.** The coefficient bound is `lev = 4L+2`: 6, 10, 14, 18, 22. Default is 6.
- Restart Scoring.

### Generation (`GenCoef`, 378-447)
- Coefficients are in ±[0..lev-1]; a zero is re-rolled to 1..lev with 50% probability.
- The matrix is regenerated until its determinant ≠ 0, using Math::MatrixReal.
- **Integer roots** in ±[0..lev-1]. The right-hand side is the matrix times the roots.

### Display (`GenAllEquations`, 338-372)
- One equation per line, like ` + 3 x - y + 2 z = 7`.
- The first term keeps a leading "+", and a zero coefficient leaves a blank.

### Answer, grading and score
- Answer: separate inputs `x=`, `y=`, `z=`, `u=`.
- Grading: each value is compared numerically (`!=`) with the roots stored in cookies `oldx..oldu`. Everything must match.
- Feedback: "You are right" / "That is not right". It shows "The old problem was", "Your answer was: x= ..; y= ..;" and "The right answer is: x= ..; y= ..;".
- Score: per system (`lineq_*`).
- Original defects:
  - Only `ans_x` is checked for a digit.
  - Blank fields compare as 0, so a blank y is "right" when y=0.

### Rewrite (`generators.ts:62-65`)
- Always 2 variables, and **asks only for x**.
- **No determinant check:** with a,b,c,d ∈ [-5..6] the system can be singular, e.g. 2x+3y, 4x+6y. Then x isn't unique, yet one value is graded.
- Formatting bug: it prints `3x + -2y`.
- No 3/4-variable systems, no levels, no full-solution entry.

---

## 10. fraction.cgi — Fraction drills (`saab/mathdrills/fraction.cgi`, 2021 MathJax version; requires `../mylibmath2300Jax.cgi`)

### Options
- **Addition / Subtraction / Multiplication / Division** buttons. The default with no operation is Multiplication.
- **Level 1-5:** numerators and denominators are random in 1..nn, with **nn = 5, 10, 15, 30, 100** (64-70). Improper fractions are allowed.
- Restart Scoring. Changing the operation or level also resets the score ("Restore", line 38-42).

### Generation and display
- **Subtraction** swaps the operands so the result is ≥ 0 (103-109).
- **MathJax display:** `\frac{n1}{d1} op \frac{n2}{d2}` (124-132). A fraction with n=d is shown as `1`, and d=1 is shown as an integer.
- Title: "A Multiplication/A Subtraction/A Division/An Addition Fraction Drills".

### Instructions (verbatim, 311-316)
"Write your answer in lowest terms as a/b. To get credit you must write your answer in mixed number form if needed as c a/b."

### Grading (149-215)
The comparison is an exact string match:
- If the reduced result is mixed (whole>0 and remainder>0), the answer **must** be `c a/b` (internal spaces collapsed by `cleanwhite`).
- Else if gcd>1, it must be the reduced `a/b`.
- Else it must be the unreduced form, which is already reduced.
- An integer result must be the bare integer.

Wrong answers get: "You are not right or did not simplify or did not write your answer in mixed form." The feedback shows "Old Problem", "Your answer was" (TeX), "The simplified answer is", "The mixed number answer is" (when >1) and "The answer with no simpification is".

Score: "You did S problem(s) right out of T. Your score is P percent".

### Original defects
- **Subtraction of equal fractions gives `findgcd(0,d)`, which divides by zero and crashes the page** (`findgcd` 219-233).
- Grading trusts hidden `rightans`/`mixed`/`test_m` sent back by the client.
- `@oldgcd` is used instead of `$oldgcd` (170).
- `$test_empty = 1*$student_ans`, so an answer of "0" is treated as empty.
- Generic cookie names `score`/`try`.

### Rewrite (`generators.ts:66-70`)
- **Random operation each problem** instead of user choice, and numbers 1..9 / 2..9 with no levels.
- **Subtraction can be negative**, which the original never asks.
- It accepts any numerically equal answer: unreduced, improper or decimal (tolerance 0.001).
  This contradicts its own desc "in lowest terms", and the original requirement of lowest terms plus mixed form.
- No simplified / mixed / unsimplified answer breakdown.

---

## 11. Fraction Attack (`mathdrills/fraction_a.html` → `fraction_a.cgi`; MathJax variant `saab/fraction_aMathjax.html`)
`fraction_a.html` auto-submits to `fraction_a.cgi`, which wraps a pure JavaScript game (fraction_a.cgi:43-507).

### Options
- **Operation:** Add / Subtract / Multiply / Divide / Random operator.
- **"Choose highest number":** 5, 10, 15, 20, 30, 40, 50, 100. The default is 10 (listed twice). The label says "Choose numbers from 0 to 100".
- Buttons: Go, Check Answer, Stop.

### Gameplay
- Numerators and denominators are random in 1..H. The fractions are swapped so the first is ≥ the second, so subtraction is never negative (132-149).
- **Display:** a text box like `3/4 + 5/6` (÷ is shown as chr 247, × as "x").
- **NOT timed.** `t=121` is declared but there is no countDown/setTimeout. The counter is Correct/Incorrect.
  "Stop" shows the alert "Out of Z tries, you got C right and I wrong. Your score is P percent." (only when there were more than 1 tries).
- **Grading (`CleanAnswer`, 312-349):**
  - The student's `a/b` or `w a/b` is reduced by gcd and compared with the reduced answer, so **unreduced and improper answers are accepted** and so is the mixed form.
  - An integer answer has denominator 1.
- A wrong answer triggers the alert "Sorry: <q> = <w n/d=N/D>". A new problem follows immediately either way.

### MathJax variant (`saab/fraction_aMathjax.html`)
- hiNum options are 5, 6, 7, 8, 9, 15, 20 (default **7**).
- Rerolls until **neither fraction is a whole number** (`while(n1 == d1*parseInt(n1/d1) || …)`).
- Shows the TeX expression and inline feedback: "Bravo, you are right: …" / "Sorry, you made a mistake: …" followed by the worked chain
  (unsimplified NUM/DEN = reduced = whole + fraction).
- One check per problem ("You have done this problem before, click Generate New Problem."). New problems come from a manual "Generate New Problem" button.
- "Detailed Solution" opens `fchelp.cgi?num1=..&den1=..&num2=..&den2=..&w1=&w2=&Add=Add`.
- A date/time stamp is shown.

### Original defects
- Equal fractions under subtraction: `gcd(0,d)` returns 0, so `n_ans = 0/0 = NaN`, and **no answer can ever be right**.
- `swap()` is a no-op (pass by value).
- MathJax: with "Random operator", `Operation` is never set, so the solution link is wrong or stale.
- Label "0 to 100" is wrong (the range starts at 1).

### Rewrite (`generators.ts:77`)
- Reuses `SUITES.fraction.gen`, so the numbers are 1..9 and negative subtraction is possible.
- **Adds a 120 s timer that the original doesn't have.**
- No operation selector, no max-number selector, no Stop/result summary format, no worked feedback, no solution link.

---

## 12. ArithmAttack (`mathdrills/attack.html`) and original (`mathdrills/orig_aatack.html`)

| | attack.html | orig_aatack.html |
|---|---|---|
| Time | **120 s** (`t=121`, countdown via setTimeout) | **60 s** (`t=61`) |
| Range | "Choose highest number": 5, 10, 15, 20, 30, 40, 50, 100, 200, 300, 1000 (default **30**). Operands are 1..H (`floor(rand*H)+1`) even though the label says "0 to 1000". | "Choose high number" 1..12 (default 12) **and** "Choose low number" 0..11 (default 0). Operands are L..H, swapped if L>H. |
| Operations | Add / Subtract / Multiply / Divide / Random operator (listbox size 5) | same |
| Heading | "How many computer-generated arithmetic problems can you answer in 2 minutes?" | "… in 60 seconds?" |
| End alert | "Time's up! Out of Z tries, you got C right and I wrong. Your score is P percent." | Same, without the percent |

### Shared rules
- **Subtraction** swaps operands so the result is never negative.
- **Multiplication:** both operands are up to H.
- **Division:** shown as `A·B / B` with the integer quotient A. If B=0, A and B are swapped.
- **Input:** digits only (`isNum` alerts "Please enter only numbers."). Leading zeros and spaces are trimmed.
- **Grading:** `parseInt(answer) == rightAns`. A wrong answer alerts "Sorry: q = ans". Either way the next problem follows.
- **Stop** clears without showing a score.
- **Original defects:** if Stop or the timeout comes with 0 tries, the score is NaN. "0 to N" labels are misleading.

### Rewrite (`generators.ts:78-84`)
- A single 120 s mode with a **random operation and a random range {12, 100, 1000} on every problem**.
- × is capped at 12 for the second operand. ÷ is limited to 2..12 × 2..12.
- **Subtraction can be negative** (`a − b` with b ≤ hi).
- No operation, high or low selectors. No 60 s original mode. No end-of-time summary alert format.

---

## 13. worksheet.cgi — Worksheet generator (`saab/worksheet.cgi` + `saab/mylibworksheet.cgi`)

### Options (`print_kind_of_problems`, worksheet.cgi:1357-1402; `method2`, 495-529)
- "Select The Number of digits in the first number. For Division, this number will be a multiple of the second number": 1-4, default **2**.
- "Select The Number of digits in the second number": 1-4, default **2**.
- "Select What Kind Of Test": Addition / Substraction / Multiplication / Division (one operation per sheet).
- "How Many Problems?": 10 (default), 5, 10, 15, 20.
- Two buttons:
  - **"Generate Worksheet To Be Done Online"** puts a text box under each problem and a "Submit Your Work" button.
  - **"Generate A Worksheet For Printing"** puts an answer bar under each problem, the line "Name:___ Score___ Date___" and a "Generate The Solutions" button.
- Hidden/URL-only options: `rand_seed` (`srand`, 107-109) and `multiplechoice=0`, which gives a 5-choice a-e mode with distractors ans+1, +2, -3, +3 (`AddNoise`, 1258-1271).
  The UI for both is commented out (1338-1355).

### Generation
- `myrand(lo,hi) = int(rand(hi-lo))+lo`, so an L-digit operand is in [10^(L-1), 10^L-1].
- **Subtraction:** the larger first (also swaps digit counts).
- **Multiplication:** the larger first.
- **Division:** `n1 = myrand(1,5) * n2 * myrand(1, len(n2)+2)`. The quotient is (1..4)×(1..len+1). **The first-digit setting is ignored for division.**

### Layout and grading
- Problems are vertical (stacked) in a 5-column grid (`PrintWorkSheet`, 1457-1494).
- Grading: online answers are whitespace-stripped and string or numerically compared with the saved answers.
  The message is "You did X problems right out of N problems Your score is P percent".
- The solution page shows every problem with the correct answer under the bar and the student's answer in red.
- Re-submitting the same sheet is refused: "You are not allowed to submit a given test more than once."

### Original defects
- **Critical:** user-controlled file paths in `open`, plus `system("rm -f $param")`. This is shell injection (RCE) and arbitrary file write (§0.2).
- Answers are stored in server temp files.
- Spelling: "Substraction", "multuplication".
- Title "MU Math Evaluation Web Site".

### Rewrite (`app/worksheet/page.tsx`)
- First-number digits 1-3 only. **No second-number digit setting.**
- **Mixed random operation per problem** (+, −, ×), and **no division**.
- × caps the second operand at 12. **Negative subtraction is possible.**
- Problems 10/20/30.
- Horizontal `a op b = ____` layout instead of vertical.
- No online answering or scoring, and no Name/Score/Date header.
- The answer key is always rendered and is not `noprint`, so **it prints with the worksheet**.
- No seed or reproducibility, and no multiple-choice mode.

---

## 14. fruitaddition.cgi — Fruit addition (`saab/fruitaddition.cgi`)

### Levels and generation
- **Levels 1-5:** `nn = 4, 6, 8, 9, 10` (`DetermineLevel`, 500-514).
- Addends come from `myrand(1, nn)`, i.e. **1..nn-1**:

  | Level | Addend range |
  |---|---|
  | L1 | 1..3 |
  | L2 | 1..5 |
  | L3 | 1..7 |
  | L4 | 1..8 |
  | L5 | 1..9 |

- **Display** (`MakeProblem`, 84-165): a random fruit image from `fruitpictures/fruit/*`.
  - Row 1 is the number n1 followed by n1 pictures, then "+", then row 3 is n2 followed by n2 pictures.
  - The answer box is labelled **"How many $fruitname?"**. The name comes from the image filename and is pluralised, with special cases "peaches" and "cherries".
  - The header reads "New Problem (Level L)", with Level 1-5 buttons.

### Feedback and progression
- **Right:** "You are right a + b =s", "You did R right out of N. Your score is P%".
- **Wrong:** "You did not get this one. a + b =s and not X".
- **Non-numeric input:** "Please Enter a Number" (not counted).
- **Rewards:**
  - **One smiley face per correct answer**, drawn from `fruitpictures/smiley/*` ("You have now N smiley faces").
  - **Applause** sound on right, a random "right song" on every 5th right, and a random "wrong song" on wrong (`<embed autostart>`).
- **Auto level-up:** every 10 right answers (`number_right % 10 == 0 && lev < 5`), `lev++` and `nn++`.
  This is a bug: it should jump to the next level's nn, but L1 goes 4→5 instead of 6.

### Original defects
- Path-traversal read via `oldfilename`, and one temp file per problem that is never deleted.
- `</from>` typo and `ENCTYPE='text/xml'`.
- Smiley array overflow once right answers exceed the number of images.
- Heading: "The Online Fruit Addition Test … Dedicated to My Grandson Elias Georges Saab".

### Rewrite (`generators.ts:122-125`)
- Emoji fruit, both addends 1..9, no levels and no auto level-up.
- Prompt "How many pieces of fruit in all? (a + b)" instead of "How many apples?".
- No smileys or sounds.
- The page has no Level 1-5 buttons. It goes through the generic Runner (fixed problem count, worked solution).

---

## 15. additiontable.cgi / multiplicationtable.cgi (`saab/`)
- **Sizes:** buttons 3..9 (default **3**). The table runs 0..n × 0..n with "+" or "x" in the corner.
- **Every cell is a blank text input.** The student fills the **whole table** and presses "Push here to check your answer".
- **Checking (`CheckAnswers`, additiontable.cgi:336-403):**
  - Correct cells turn blue and are filled in. Wrong cells turn red and keep the student's value.
  - Message: "The right answers have blue borders. The wrong answers have red borders. Make your corrections" plus a re-check button or "Start Over".
  - **All correct:** "Excellent, you got it right. You are entitled to a song and some smiley faces", then (n+1) smileys and a random right song. Otherwise a wrong song plays.
- **Original defects:**
  - In the addition table, an empty cell (0,0) counts as correct, because `'' == 0`.
    The multiplication table adds a `/\d/` guard; the addition table lacks it.
  - The size from hidden `oldlevel` is unbounded.
  - The cell value is echoed unescaped (XSS).
  - Dead temp-file code is copied from fruitaddition.
- **Rewrite (`app/test/[id]/page.tsx:65-77`, `TableQuiz`):**
  - **The full table is displayed with all answers visible.** The student clicks a cell to replace it with "?" and answer one problem. That makes it a lookup, not a test.
  - Sizes 3/5/8/10/12 (the original is 3-9).
  - No whole-table fill-in, no right/wrong colouring, no corrections pass, no completion reward.

---

## 16. fc1.cgi / fc.cgi / mylib.cgi — Fraction calculator (`saab/fc1.cgi`, `saab/fc.cgi`, `saab/mylib.cgi`)

### Inputs
- Two mixed numbers: `w1 num1/den1` and `w2 num2/den2`.
- Defaults are **5 2/3** and **1 1/3** (fc1.cgi:42-47).
- Buttons: Add, Subtract, Divide, Multiply.

### Validation (49-65)
- Numerators and denominators must be > 0, and wholes ≥ 0.
- **A fractional part may not be a whole number** (`num` cannot be a multiple of `den`).
- Otherwise: "Make sure that you enter only positive numbers and that no fraction is equal to an integer. Thank you."

### Output: a step-by-step worked solution in stacked-fraction HTML (`NewFrac`, mylib.cgi:1413)
- **Add/Subtract (`CaseAdd` 229-289, `CaseSubtract` 293-401):**
  1. "Consider the entered expression …"
  2. "This can be simplified to obtain: …" (each fraction reduced by its gcd)
  3. "Take L the LCM of d1 and d2 as a common denominator to obtain …", or "Notice that d is as a common denominator" when d1=d2.
  4. Wholes and numerators are combined, and the result is reduced and converted to a mixed number (`SA`).
  - Subtract handles negative results as "− ( … )" (`SA1`).
- **Multiply (403-492):** convert to improper fractions, reduce each, **cross-cancel**, then "Multiply the numerators and denominators. After simplification (if needed) …", ending in a mixed result.
- **Divide (514-612):** improper, reduce, "Multiply the the first fraction by the second reversed", cross-cancel numerators and denominators, then the mixed result.

### fc.cgi
- Identical to fc1 except that it lacks `use File::Basename; use lib dirname(__FILE__);`.
- So `require "mylib.cgi"` fails on Perl ≥ 5.26 (no "." in @INC). That is the live error.

### Original defects
- XSS: `value='$fnum1'` and the other inputs are echoed unescaped.
- Decimals pass validation and give nonsense.
- `$gcd2 > 1 & $den1 != $den2` uses a bitwise `&`.
- Dead `$strzero`.
- `onclick="Solvee(...)"` refers to an undefined function.

### Rewrite (`app/tools/page.tsx:81-92`)
- Free-text `"1 1/2"` inputs with + − × ÷. The result is **only an improper reduced fraction**: no mixed form and no steps.
- **The steps are the whole point of the original** ("detailed solutions", and fraction_aMathjax links `fchelp.cgi` for them).
- **Bug:** `parse` maps `"-1 1/2"` to `[-1*2+1, 2] = -1/2`, but it should be -3/2.
- **Bug:** zero denominators and ÷0 are not rejected (`d=0` gives "n/0" or NaN).
- A negative denominator after ÷ by a negative is not normalised.

---

## 17. amortization.cgi — Loan amortization (`saab/amortization.cgi`)
- **Form:** "Enter the amount of the loan:", "Enter the year interest rate (5 or say 7.5%):", "How many years:" (select 1..50), and "Get The Schedule".
- **Output header:** "This is the amortization schedule for a N-year loan of $L at annual nominal rate of i% compounded monthly." plus today's date.
- **Table:** one row **per month** with columns `End Of Month | Payment | Interest | Principal | Outstanding Balance`, then "Total Interest Paid = $X".
- **Math (`PrintTableRow`, 73-106):**
  - `i = rate/1200`, `v = 1/(1+i)`.
  - `P = round(L / a_N, 2)`, where `a_N = Σ v^j` (`AnnuityImmediate`, mylibmath2300.cgi:3322). So a 0% rate works and gives a_N = N.
  - Interest part: `round(P(1-v^(N-k+1)),2)`. Principal = P − interest.
  - Balance: `P·a_(N-k)`. Total interest is the sum of the rounded interest parts.
- **Original defects:**
  - O(N²) annuity sums.
  - `years` is unbounded from the URL.
  - The amount is echoed (via `PutCommas`) without validation.
- **Rewrite (`app/tools/page.tsx:90-104`):**
  - **Yearly summary only** (Year, "Paid that year", Balance, rounded to dollars).
  - No monthly rows, no interest/principal split, no total interest, no payment amount and no descriptive header.
  - **0% rate gives division by zero and NaN** (`(amt*r)/(1-(1+r)^-n)` with r=0). The original handles 0%.

---

## 18. Priority list for porting
1. **Grading engine:** add text-answer graders: factorisation equality, prime-power list, exact-fraction with lowest-terms and mixed-form rules, and multi-field (x,y,z,u). Do **not** port `eval`; parse fractions safely.
2. **factor:** full Monic/General × Degree 2-5 × Level 1-5, with the factor-reveal hint flow and factor scoring.
3. **sdv (10), percent (12), workcompletion (7), act (10):** port all templates with their verbatim wording, units, hints, "Without Hints" mode and in-order rotation (or a random choice, but cover all templates).
4. **lineq:** 2/3/4 variables, levels, non-singular matrix, integer solution, full-vector answer.
5. **fraction:** operation and level selection, exact-form grading, three-way answer display. Guard the zero result.
6. **Attacks:**
   - Fraction Attack: untimed, with op and max selectors, plus the MathJax variant rules (no whole-number fractions, worked feedback).
   - ArithmAttack: 120 s with op and max selectors, operands 1..H, non-negative subtraction.
   - orig ArithmAttack: 60 s, low/high 0..12.
7. **Worksheet:** separate digit counts for both operands, single operation per sheet including division (multiple of the divisor), vertical layout, 5-20 problems, online-scored vs printable modes, optional seed, answer key on a separate printable page.
8. **Youngsters:**
   - Fruit addition: levels with the correct per-level ranges, auto level-up every 10, smileys and sound.
   - Tables: blank whole-table fill-in with blue/red checking and a corrections loop, sizes 3-9.
9. **Tools:**
   - Fraction calculator: mixed-number inputs, step-by-step solution, mixed output. Fix the negative-mixed parse and zero denominators.
   - Amortization: monthly table, interest/principal split, total interest, 0% handling.
