# saab.org — Online Tests (modern replacement)

*saab.org is the brainchild of **Elias Saab, PhD** (Professor Emeritus and
former Chair of Mathematics, University of Missouri). He wrote the tests for
his children, then for their high-school and college coursework, and later
for his grandchildren. The problem banks, templates, worked solutions and
drills here are his; this rewrite modernises how they are delivered. See
the site's About page (`app/about/page.tsx`).*

**Live: https://tests.saab.org**

Free online tests and math drills, rebuilt from the original Perl/CGI site
(1999–2026, Elias Saab) as a modern Next.js + TypeScript app. The problems
*are* the originals: about 5,700 of the site's Perl problem templates are
run offline and shipped as banks, and the MathDrills are faithful ports —
with none of the legacy risks: no server code at all, no answers in hidden
fields/cookies, no shell calls, no uploads.

## Run

```bash
npm install
npm run dev    # http://localhost:3000 (this machine only; npm run dev:lan for a tablet on your network)
# or production:
npm run build && npm run serve:static   # the static export, served as in production (:3100)
```

## What's here

- **Grade 3** — 18 third-grade math topics (original problems, generated with
  pictures): numbers to 10,000, addition, subtraction, multiplication tables &
  multi-digit multiplication, division, bar-model word problems, fractions,
  money, time & temperature, mass, volume, metric & customary measurement, area
  & perimeter, graphs & line plots, angles & shapes, and symmetry — 347 question
  types. See [docs/GRADE3_PLAN.md](docs/GRADE3_PLAN.md).
- **Suites** (from the original template banks, multiple choice or typed answers):
  Elementary School Math (11 topics, ~380 templates), High School (Algebra,
  Geometry, Trigonometry, Calculus Prep, ~1,800), Calculus (13 topics,
  ~1,160), MATHCOUNTS (551, by topic or round) and the 157 one-by-one set,
  Actuarial (Exam P/FM/MFE/MLC/C, ~1,590), California DMV (579 questions,
  with road signs)
- **MathDrills** — factoring (typed factorisations, degree 2–5), distance/speed/
  time, percent, prime factorization, LCM/GCD, work completion, linear systems
  (2–4 variables), fractions (lowest terms), Fraction Attack, roots, probability, number bases
- **Timed** — ArithmAttack (2 min) and the original 60 s attack
- **Vocabulary** — SAT (3,456 words), TOEFL (872), French, Spanish, German;
  random or 30 words at a time; your own list, parsed **in the browser only**
- **maths online** — the 28 University of Vienna tests with all their items
- **Your own problem set** — write problems in a spreadsheet (sample provided) and practise
  them with hints, solutions, multiple choice or typed answers and printing; read **in the
  browser only**, never recorded; share a set as a link that carries it in its #fragment
- **Youngsters** — fruit addition, fill-in addition & multiplication tables
- **Tools** — fraction calculator with steps, loan amortization; worksheets
- **Progress** — per-test scores and one-click retakes, stored only in `localStorage`
- **Review** — missed problems come back after 1, 3, 7, 16 and 35 days; a mixed review interleaves the skills
  you have practised; every topic or lesson has a mastery level (Attempted → Familiar → Proficient → Mastered)
  that also goes down with misses. Backups (download/restore) include all of it. See [docs/UX_RESEARCH.md](docs/UX_RESEARCH.md)
- **Phone keypads** — symbol keys (− / space : ^ …) under typed answers on touch screens
- **Screen readers** — every formula has a spoken and braille label (MathJax speech, self-hosted)
- **Progress report** — print it or share it as a link (the data travels in the link's #fragment)
- **Try a similar problem** after a miss; an optional review streak and level-up milestones

Tests are reproducible: every run has a test number (seed) in the URL, so
the same link gives the same problems; missed problems can be redone with
worked solutions. See [docs/AUDIT.md](docs/AUDIT.md) for the audit of the
original CGIs that drove this.

## For coding agents

Start with [AGENTS.md](AGENTS.md) — repo layout, commands, invariants,
deploy, and the security rules for the legacy tree and tokens. The parity
spec is [DISSECTION.md](DISSECTION.md); every original test and its source
file is mapped in [TEST_MAP.md](TEST_MAP.md); and [HISTORY.md](HISTORY.md)
records how the site was created.

## Layout

| Path | What |
|---|---|
| [lib/tests/](lib/tests) | Every runnable test (`TestDef`), by area; [lib/registry.ts](lib/registry.ts) collects them |
| [lib/legacy.ts](lib/legacy.ts) | Problems from the original template banks in [data/banks/](data/banks) |
| [lib/banks.ts](lib/banks.ts) | Vocabulary / DMV banks (data in [data/](data)) |
| [lib/grade.ts](lib/grade.ts), [lib/poly.ts](lib/poly.ts) | Grading: numbers, fractions, multi-field, typed factorisations |
| [components/Runner.tsx](components/Runner.tsx) | Test runner (setup → run → results → redo missed) |
| [scripts/import-banks.py](scripts/import-banks.py) | Runs the original Perl templates offline → `data/banks/` (needs `./saab`) |
| [scripts/import-data.py](scripts/import-data.py) | Re-imports vocabulary and DMV from `./saab` |
| [tests/](tests) | `npm test`: every test × option × many seeds, every bank variant |
| [docs/AUDIT.md](docs/AUDIT.md) | Audit of every original CGI, and what was done about each finding |

## Legacy code

The original Perl sources live on the server under `./saab/` (same path names
as the old URLs; see TEST_MAP.md §8). That 39 GB tree is intentionally
**git-ignored** — this repo is the clean replacement. `github-saab.token` is
also ignored and must never be committed (rotate it if it was ever shared;
prefer `chmod 600`).

## Verify

```bash
npm test         # 100+ tests: every test, option and bank variant is graded
npm run typecheck
npm run build    # the static export that is deployed (to Convex: npm run deploy)
```
