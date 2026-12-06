# saab.org — Online Tests (modern replacement)

**Live: https://saab-weld.vercel.app**

Free online tests and math drills, rebuilt from the original Perl/CGI site
(1999–2026, Elias Saab) as a modern Next.js + TypeScript app. Same problem
quality — randomised parameters, clean answers, hints and worked solutions —
with none of the legacy risks: no shared server temp files, no answers in
hidden fields/cookies, no shell calls, no server file uploads.

## Run

```bash
npm install
npm run dev    # http://localhost:3000
# or production:
npm run build && npm run start
```

## What's here

- **MathDrills** — factoring, distance/speed/time, percent, prime factorization,
  LCM/GCD, work completion, linear equations, fraction drills, roots
- **Timed** — Fraction Attack & ArithmAttack (2 minutes, as many as you can)
- **Suites** — High School Math, Calculus (13 topics), Actuarial (SOA Exam
  P/FM/MFE/MLC/C, 5-choice), MATHCOUNTS, California DMV (607 imported questions)
- **Vocabulary** — SAT (3,457 words), TOEFL, French, Spanish, German lists
  imported from the original site, plus upload-your-own-list parsed **in the
  browser only** (1 MB cap, never uploaded)
- **Youngsters** — fruit addition, addition & multiplication table quizzes
- **Tools** — fraction calculator, loan amortization; printable worksheets
- **Progress** — scores and missed-problem redo stored only in `localStorage`

Tests are reproducible: every run has a seed, and missed problems can be
redone immediately with worked solutions.

## For coding agents

Start with [AGENTS.md](AGENTS.md) — repo layout, commands, invariants,
deploy, and the security rules for the legacy tree and tokens. The parity
spec is [DISSECTION.md](DISSECTION.md); every original test and its source
file is mapped in [TEST_MAP.md](TEST_MAP.md); and [HISTORY.md](HISTORY.md)
records how the site was created.

## Layout

| Path | What |
|---|---|
| [lib/generators.ts](lib/generators.ts) | Problem generators ported from the Perl CGIs |
| [lib/banks.ts](lib/banks.ts) | Vocab/DMV banks (data in [data/](data)) |
| [lib/rng.ts](lib/rng.ts) | Seeded RNG, fraction parsing/formatting |
| [components/Runner.tsx](components/Runner.tsx) | Test runner (setup → run → results → redo missed) |
| [scripts/import-data.py](scripts/import-data.py) | Re-import banks from the legacy `./saab` tree |
| [tests/](tests) | Generator invariant tests (`npm test`) |
| [TEST_MAP.md](TEST_MAP.md) | Map of every test on the original site + its source file |

## Legacy code

The original Perl sources live on the server under `./saab/` (same path names
as the old URLs; see TEST_MAP.md §8). That 39 GB tree is intentionally
**git-ignored** — this repo is the clean replacement. `github-saab.token` is
also ignored and must never be committed (rotate it if it was ever shared;
prefer `chmod 600`).

## Verify

```bash
npm test         # 22 generator tests, 300 seeds per suite
npm run build    # production build + typecheck
```
