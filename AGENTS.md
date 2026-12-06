# AGENTS.md — working in this repo

Guidance for any coding agent (Muse, Codex, etc.) picking up work on the
saab.org replacement. Read this first; it will save you re-deriving the
archaeology that is already documented.

## What this is

A modern Next.js + TypeScript replacement for the legacy Perl/CGI site
saab.org (free online math tests, 1999–2026). Live at
https://saab-weld.vercel.app · repo `github.com/psaab/saab.org` (`main`).

## Read these before changing code

| Doc | What it tells you |
|---|---|
| [README.md](README.md) | User-facing overview, how to run |
| [TEST_MAP.md](TEST_MAP.md) | Every test on the original site (61 endpoints) + its legacy source file |
| [HISTORY.md](HISTORY.md) | How the site came to be: phases, decisions, detours |
| [DISSECTION.md](DISSECTION.md) | Deep parity spec: bank sizes, generation mechanics, selectors, graphics pipeline, known original defects |

## Layout

```
app/            Next.js App Router pages
  page.tsx        home: searchable test directory (data from lib/catalog.ts)
  test/[id]/      test runner pages (kind selectors wired here)
  tools/          fraction calculator, loan amortization
  worksheet/      printable worksheet generator
  progress/       local progress (localStorage)
components/
  Runner.tsx      setup → run → results → redo-missed flow; variants/counts props
  FunctionGraph   SVG function plots (replaces original Mathematica GIFs)
  MathText        KaTeX rendering of $...$ segments in prompts/solutions
  ThemeToggle     dark-mode toggle (writes the saab-theme cookie)
lib/
  generators.ts   seeded problem generators (MathDrills, suites) + make*Problem kind makers
  calculus.ts     the 13 calculus kinds incl. graph problems
  moe.ts          28 maths-online tests
  banks.ts        vocab/DMV problem builders over data/*.json
  catalog.ts      home directory metadata (NO bank data — keep it light)
  rng.ts          mulberry32 seeded RNG, fraction parse/format, gcd/lcm
  graph.ts        GraphSpec type shared by generators and FunctionGraph
  progress.ts     localStorage results (visible warning if save fails)
data/             imported banks (committed): dmv.json (607 Qs), vocab-*.json
scripts/import-data.py  re-imports banks from ./saab (see below)
tests/            generator invariant tests (node --test, compiled via tsconfig.test.json)
saab/             LEGACY Perl tree (39 GB) — git-ignored, read-only reference
```

## Commands

```bash
npm install
npm run dev            # http://localhost:3000
npm test               # 22 generator/bank tests (300+ seeds per suite)
npx tsc --noEmit       # typecheck — must be clean
npm run build          # production build — must pass
npm run start -- -p 3100
```

Verify browser behavior with the headless Chrome container on this box
(CDP at `127.0.0.1:9222`, container `headless-shell`): navigate via the
docker gateway `http://172.18.0.1:3100/...` (the app's host port), drive
setup → start → answer → check, and assert grading feedback. A reference
sweep lives in the session history; recreate it rather than trusting
HTTP 200s. Always inspect at least one screenshot for visual changes.

## Rules that matter here

- **Never commit** `saab/`, `*.token`, `.vercel/`, `node_modules/`, `.next/`.
  `.gitignore` already covers them — check `git status` before committing.
  `github-saab.token` (GitHub push) and `./vercel.token` (project-scoped
  Vercel token for project `saab`) live in the workspace root. Use them via
  env/`--token` without printing their contents. `chmod 600` them.
- **Legacy tree is reference only.** Port behavior from `./saab/<same path
  as the old URL>` (see TEST_MAP §8). Do not copy its defects: shared tmp
  files, answers in hidden fields/cookies, `eval()` on input, shell calls,
  plaintext passwords. DISSECTION.md lists them.
- **Generators are seeded.** Every problem comes from `mulberry32(seed)`;
  same seed must produce the same test (shareable/reproducible). New
  generators must return `Problem` (`prompt`, `solution`, optional
  `choices`+`answerIndex` or numeric `answer`+`tolerance`, optional
  `graph`, optional `hint`) and pass the invariant tests (no duplicate
  choices, finite answers, worked solution present).
- **Math is KaTeX, graphs are SVG.** Write math as `$...$` LaTeX inside
  prompt/solution strings; attach `graph: GraphSpec` for plotted problems.
  Do not reintroduce GIF/Mathematica assets or image-based math.
- **Kind selectors are parity, not decoration.** The original suites have
  exact kind lists (calculus 13, HSM 4, actuarial 5 exams, MATHCOUNTS 9,
  vocab blocks-of-30, DMV 10/20/30/40). Keep the `make*Problem(r, kind)`
  makers and Runner `variants` wiring when editing suites.
- **No accounts/server state.** Tests run fully client-side; custom vocab
  files are parsed in the browser (1 MB cap, never uploaded); progress is
  localStorage with a visible failure warning. Keep CSP/security headers
  in `next.config.mjs` intact (`frame-ancestors 'none'`, nosniff, etc.).
- **Dark mode is cookie-rendered.** `app/layout.tsx` reads the `saab-theme`
  cookie server-side; ThemeToggle writes it. Do not go back to a
  localStorage-only theme (React hydration strips script-set attributes
  from `<html>`; that bug is already fixed — keep it fixed).

## Deploy

```bash
git push origin main    # GitHub (credential helper with GH_TOKEN from github-saab.token)
VERCEL_TOKEN=$(cat vercel.token) npx vercel deploy --prod --yes   # project `saab`
```

Production alias: https://saab-weld.vercel.app. The repo also builds
cleanly for Vercel's GitHub import (root `./`, framework Next.js, no env
vars). Confirm `curl -o /dev/null -w '%{http_code}'` 200 on `/` and one
`/test/...` route after deploying.
