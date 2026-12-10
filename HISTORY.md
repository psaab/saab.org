# How this website came to be

A short history of the saab.org replacement, for anyone (human or model)
wondering why the repo looks the way it does. Written December 2026,
covering the work that produced this codebase.

## 1. Mining the old site (headless Chrome)

The project started with a request to map every test on
`http://saab.org`. The box already ran a headless Chrome container
(`headless-shell`, CDP on `127.0.0.1:9222`), so a small pure-stdlib
Python CDP client crawled the rendered site breadth-first: **254 pages**,
from which **61 test endpoints** were catalogued — the batch suites
(DMV, vocab, HSM, calculus, actuarial, MATHCOUNTS), the MathDrills,
and 28 "maths online" interactive tests, plus a 144-product paid
catalog. That produced [TEST_MAP.md](TEST_MAP.md), the first durable
artifact, and immediately surfaced rot: `sat.saab.org` returned 403,
and `fc.cgi` died with a Perl error.

## 2. Finding the source

The owner then pointed out that the code for all of it was already on
the box under `./saab` — **~141k files, 39 GB** — with the same path
names as the live URLs. Every one of the 61 mapped tests was verified
to have a same-path source file, which turned the job from "imitate a
website" into "port a codebase" (TEST_MAP §8). The same pass found the
root cause of the broken `fc.cgi`: it requires `mylib.cgi`, present
locally but missing from the live server's Perl `@INC`.

Reading that Perl clarified what the replacement had to fix. The old
site is a 1999-era CGI family with shared global temp files
(`tmp/AllQuestions` truncated and re-read across users), right answers
in hidden fields and cookies, `system("rm -f $file")` on interpolated
input, `eval()` on student answers in `sdv.cgi`, and plaintext teacher
passwords in source. Pedagogically excellent, operationally unsafe —
hence: keep the problems, replace everything else.

## 3. Decisions (asked, not assumed)

Three product decisions were put to the owner with a structured
question tool and answered before scaffolding:

- **Scope:** core suites first, full parity as a later phase (chosen
  over one-shot full parity and math-drills-only).
- **Stack:** Next.js + TypeScript (over SvelteKit and FastAPI+HTMX).
- **Accounts:** none — anonymous with local progress (over
  server accounts).

A GitHub token in `./github-saab.token` made the empty public repo
`github.com/psaab/saab.org` the home of the new code; the legacy tree
and every token file were git-ignored from the first commit.

## 4. First build, then full parity

Phase one ported the core as **seeded generators** (mulberry32: same
seed = same test, so tests are shareable and testable), imported the
original banks as committed JSON (607 DMV questions from `TheTest`;
SAT 3,457 / TOEFL 872 / French-Spanish-German 2,256 word lists from
`words/*.all` via [scripts/import-data.py](scripts/import-data.py)),
and replaced the server file-upload vocab tests with in-browser
parsing (1 MB cap, nothing uploaded).

The owner then asked for **full parity**, which added the 28
maths-online tests, SAT Math, the 157-problem MATHCOUNTS bank
(original Problem 1/2 templates preserved), and the
upload-and-translate vocab variant.

## 5. Theme, twice, and a real dark-mode bug

The first theme (cream, serif, green) was rejected. A second question
round picked **clean academic** (white / navy `#14213d` / amber
`#f2a007`) with a new searchable-directory layout, and then a dark mode
was requested. Dark mode shipped with a subtle bug the owner caught:
the theme was applied by an inline script + `localStorage`, but React
hydration stripped `data-theme` from `<html>` on full page loads, so
the choice evaporated. Reproduced in headless Chrome, root-caused,
and fixed by rendering the theme server-side from a `saab-theme`
cookie (verified: survives navigation and reload; Vercel serves
`data-theme="dark"` with the cookie present).

Copy was also reworked at the owner's direction: no Perl/legacy
framing anywhere a learner looks — the site presents itself simply as
a place to **learn math**, with the browser title "Saab.org — Learn
Math: Free Math Tests, Drills & Practice Problems".

## 6. Deployment detour

"Push to Vercel" took three attempts: no CLI installed and a stale
login; then a key that authenticated but was a **limited token** (403
on project creation); the owner first chose the GitHub-import route,
then supplied `./vercel.token`, which turned out to be scoped to an
existing project named `saab` — enough to link (`.vercel/project.json`)
and deploy. Production is https://saab-weld.vercel.app. Both tokens
remain uncommitted (`*.token` gitignore) and should be `chmod 600`.

## 7. The dissection (why calculus now has graphs)

The owner's sharpest feedback was that the calculus tests were
ported by name only — the original `calculus.cgi` shows graphs, and
ours didn't. That triggered a full dissection before any more code:
**eight parallel agents** read the legacy sources area by area
(calculus, HSM/SAT, actuarial, MATHCOUNTS, MathDrills, vocab/DMV,
maths-online, cross-cutting mechanics) plus a first-hand graphics
audit. The result is [DISSECTION.md](DISSECTION.md).

Headline findings: calculus alone is **2,536 parameterized `pN.cgi`
templates** in 13 kinds; graphics come from a Mathematica pipeline
(`MakeImage()` shells out to `/usr/local/bin/math` per problem) plus
904 pre-rendered GIFs; every batch suite shares one engine (kind
selector → re-rolled parameters → 5-choice A–E → worked solution
after submission). It also documented original defects now left
behind: SAT serving zero problems as shipped, a DMV scoring
off-by-one, the broken `calc2allparts` kind, dead upload paths.

The implementation that followed: a client-side **SVG function
plotter** replacing Mathematica/GIFs (read $f(a)$ off a curve,
identify trig graphs, limits at jumps, area under a curve), the
original **kind selectors** restored everywhere (calculus 13, HSM 4,
actuarial 5, MATHCOUNTS 9, vocab blocks-of-30, DMV 10–40), and KaTeX
math throughout (the original used MathJax).

## 8. Verification discipline

Every phase was verified the same way, in this session, against the
real interfaces: seeded-generator unit tests (grown 17 → 22; the
calculus test runs all 13 kinds × 200 seeds and asserts graph
coverage), `tsc --noEmit`, production build, and a 55-route
headless-Chrome sweep over every test in the home directory (start →
answer → grade), with screenshots inspected for visual changes and
the dark-mode persistence pair (toggle → full navigation → reload)
checked explicitly. The sweep twice caught duplicate-choice generator
bugs that reading alone had missed; both were fixed at the generator
and re-verified.

## 9. The audit, and shipping the original problems

A follow-up review found the rewrite had kept the original's names but not
its content: one template per calculus/HSM/actuarial kind where the
original had 47–923, a "157-problem" MATHCOUNTS set made of 3 templates, a
factoring drill that asked for "the larger root", maths-online tests with one
made-up question each — plus real bugs (currency `$` parsed as math, timed
tests saving 0 correct, unrepeatable seeds, a browser freeze on the last
TOEFL block, a 544 KB bundle on every test page).

Four parallel read-only audits went through every CGI family
([docs/AUDIT.md](docs/AUDIT.md), details in [docs/audit/](docs/audit/)).
Their key discovery: every template in the shared engine and in MATHCOUNTS
runs unmodified on modern Perl with a small harness (stub CGI.pm, rewrite
`Switch` blocks, never call `system`). So instead of hand-porting ~5,700
templates, `scripts/import-banks.py` now runs them offline with fixed seeds,
sanitizes the HTML, converts MathJax-2 markup for KaTeX, validates every
formula with KaTeX, and ships per-kind JSON loaded only when a test starts.
The maths-online pages' data scripts are executed in a Node sandbox the same
way. The never-linked 2021–23 elementary series came along for free.

The MathDrills, timed attacks, youngsters' drills, worksheet and tools were
re-ported faithfully from the audit (typed factorisations checked by
polynomial expansion, 2–4-variable systems, lowest-terms fractions,
fill-in tables, step-by-step fraction calculator). The Runner gained option
groups, multi-answer and multi-field questions, retries with hints, typed
answers, shareable `?seed=&o=&n=` links and keyboard control.

Math rendering went back to MathJax (version 4, self-hosted, TeX → SVG)
after a period on KaTeX: the original pages were written for MathJax 2, so
`eqnarray`, `align` and the other environments render natively again, and
ten actuarial templates that KaTeX rejected are back. Every formula a test
can show is parsed by MathJax in `npm test`.

A cleanup pass then took on what remained. The importer repairs the
templates' own markup — function names and English typed straight into
math (`sin x`, `x = 3 and y = 4`, now `\sin x` and `\text{ and }`), `->`
for arrows, TeX left outside math, `tabular` layout tables, reversed
delimiters and typos — with general rules and a commented per-template
patch table, so every template is served except 8 empty placeholders, and
imports are reproducible (Perl's hash order is pinned). The vocabulary
lists got their accents back from the Debian word lists, uploaded word
lists are looked up in the original's Webster dictionary again, the
maths-online puzzles became real drag-or-click boards scored per pair
(partial credit also restores the factor drill's per-factor scoring), and
the sixteen orphaned elementary one-topic drills became tests of their own.

## Moving to Convex (December 2026)

The site moved from Vercel to Convex, at https://tests.saab.org. Convex serves files, not a
Next.js server, so the site became a static export, and a small Convex HTTP function serves it.
Convex's hosting component sends no security headers, so that function does what middleware
did on Vercel: a fresh CSP nonce on every page's scripts, the theme from the cookie, the
picture sandbox. The same code serves the export locally and in CI (`npm run serve:static`), so
what is tested is what runs. Convex takes at most 1,800 files per upload, so the 1,483 imported
problem pictures went into a second instance.

## Where things stand

The site now serves the original problems: about 5,700 templates across
the suites plus every maths-online item, with the original drills ported
faithfully. Remaining gaps are listed at the end of
[docs/AUDIT.md](docs/AUDIT.md).
