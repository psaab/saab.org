# Dissection of the original saab.org tests

Deep source analysis (8 parallel dissectors over the Perl tree in `./saab`,
plus the mechanics/gaps synthesis). This is the parity spec the modern
implementation is built against.

## How the original works (all batch suites)

One shared engine (`calculus.cgi` / `hsm.cgi` / `actuarial.cgi` / `mc.cgi` /
`vocab*.cgi` / `dmv.cgi` are clones):

1. Setup form: **kind selector** + selection method (random / blocks / range).
2. Each problem is a parameterized Perl template (`pN.cgi` files loaded with
   `require`), re-rolled on every request: `myrand`, `ChooseFromList`,
   `ChooseElementsFromList` for parameters; hand-authored near-miss formulas
   or `AddNoise` (±1, ±2, ∓3) for distractors.
3. Answers are **5-choice A–E** radio buttons (correct answer shuffled into a
   random slot). Free-text entry (`$gridin=1`) is used by 368 HSM template
   slots — and leaks into later problems because nothing resets it (see
   docs/audit/engine.md §6.1).
4. State lives in ~14 hidden form fields + per-user server files
   (predictable `tmp/` names with IP+PID); scoring is exact letter match,
   with anti-resubmit by overwriting the answer file with a sentinel.
5. Worked solutions (`Here is one way of doing this problem: …`) are stored
   during generation and revealed **only after submission**, alongside
   Do-Old / Do-Missed / Do-Choice (subset) redo buttons.

One-at-a-time drills (MathDrills) differ: procedural generators with
cookie-held scores (`factor_score`, `percent_score`, …), textual answers,
hints that reveal part of the answer, and sequential template cycling.

## Bank sizes (files on disk)

| System | Bank | Notes |
|---|---|---|
| Calculus | 2,536 UI problems (calc1 357, calc2 1,057, calc3 752, +allparts) | 13 kinds; ~7% also need graph GIFs (see below) |
| Actuarial | P 199, FM 298, MFE 367, MLC 435, C 450 templates | Configured caps are lower (199–433); surplus files unreachable |
| HSM | algebra/geometry/trig/calcready banks under `hsm/` | Same engine |
| MATHCOUNTS | `allmcp/*` banks + `mathc_table.cgi` 157 sequential templates | Kinds incl. Sprint/Target/Team/CountDown |
| SAT | as shipped, `sat.cgi` globs missing dirs → serves 0 problems | Banks exist under `allmcp/` (dead mapping) — original SAT is broken |
| Vocabulary | SAT 3,457 · TOEFL 872 · FR/ES/DE 2,256 each (`words/*.all`) | 3 selection methods: blocks of 30, random, range |
| DMV | 607 questions (`TheTest`, `q xxx correct xxx wrong xxx wrong`) | 3-choice A–C, counts 10/20/30/40 |
| maths-online | 28 fixed JS tests | MC-single “uncover ?”, MC-multi checkboxes, drag-tile puzzles/association, 1 interactive coordinate reader (101 graph GIFs in erkennen, 51+51 in ablerkennen) |

## Graphics audit

- **Per-problem generated graphs:** `MakeImage()` writes a Mathematica
  notebook per request and shells out to `/usr/local/bin/math`, embedding
  the exported GIF (`<img>`). Every reachable call is guarded by
  `$mmaOn=0`, so in practice the pre-rendered GIF below is always used.
- **Pre-rendered GIF library:** 904 files in `calculusgif/`, 1,349 in
  `actuarialgif/` (named `<kind>_p<N>.gif`, some parameterized, some shared);
  14,691 GIFs and ~29k JPG/PNG across the whole tree.
- Score counters as digit GIFs; fruit photos (50×50) in fruit addition;
  maths-online header art and drag tiles in JS.
- **Modern replacement:** problems imported from the original banks keep
  their pre-rendered pictures (only the ~1,100 referenced files, copied to
  `public/banks/`); new graphs are client-side SVG
  ([FunctionGraph](components/FunctionGraph.tsx)); math is LaTeX rendered by MathJax 4
  (the original used MathJax 2.7.2). Measured image use: 17% of calculus
  prompts (not 7%), 39% of HSM slots, ~0% of actuarial.

## How the replacement uses this

The batch suites are no longer re-implemented: `scripts/import-banks.py`
runs every reachable template of every kind offline (several seeds each)
and ships the results as `data/banks/`. See [docs/AUDIT.md](docs/AUDIT.md).

## Selectors implemented in the replacement

Calculus: all **13 kinds**; High School: Algebra/Geometry/Trigonometry/
Calculus Prep; Actuarial: Exam P/FM/MFE/MLC/C; MATHCOUNTS: 9 kinds;
Vocabulary: random or **Words a–b blocks of 30** (method 1) with counts
10–50; DMV: 10/20/30/40. Everywhere: problem counts, seed (same seed =
same test), missed-problem redo with worked solutions, local progress.

## Known original defects (documented, not reproduced)

SAT serving zero problems as shipped; `calc2allparts` broken by a typo'd
variable; DMV first-correct off-by-one (`$NPD` starts at −1); `fc.cgi`
dead (`mylib.cgi` missing from live `@INC`); plaintext section passwords
in source (gate disabled); `eval()` on student input in `sdv.cgi`;
answers in cookies/URLs. The replacement keeps the pedagogy and drops
all of these.
