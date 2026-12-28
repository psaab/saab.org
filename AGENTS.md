# AGENTS.md — working in this repo

Guidance for any coding agent (Muse, Codex, etc.) picking up work on the
saab.org replacement. Read this first; it will save you re-deriving the
archaeology that is already documented.

## What this is

A modern Next.js + TypeScript replacement for the legacy Perl/CGI site
saab.org (free online math tests, 1999–2026). Live at
https://tests.saab.org (Convex, a static export: see "Deploy (Convex)") · repo `github.com/psaab/saab.org` (`main`).

## Read these before changing code

| Doc | What it tells you |
|---|---|
| [README.md](README.md) | User-facing overview, how to run |
| [TEST_MAP.md](TEST_MAP.md) | Every test on the original site (61 endpoints) + its legacy source file |
| [HISTORY.md](HISTORY.md) | How the site came to be: phases, decisions, detours |
| [DISSECTION.md](DISSECTION.md) | Deep parity spec: bank sizes, generation mechanics, selectors, graphics pipeline, known original defects |
| [docs/AUDIT.md](docs/AUDIT.md) | Audit of every original CGI vs this rewrite, and what was done about each finding |
| [docs/GRADE3_PLAN.md](docs/GRADE3_PLAN.md) | The Grade 3 track: chapters, lessons, objectives, how to use it, quality gates |
| [docs/UX_RESEARCH.md](docs/UX_RESEARCH.md) | UX research (two merged passes): what shipped (A1–A8, layout pass), the open roadmap (P0-n/P1-n/P2-n), decisions owed, what not to do |
| [docs/I18N.md](docs/I18N.md) | The site in French, Spanish and Arabic: the phrase books, the Grade 3 glossary, how to keep them complete |
| [docs/EDITS.md](docs/EDITS.md) | Correcting the imported problems in the web editor (`/cms`): how, what is stored, what is checked |
| [docs/PLAY.md](docs/PLAY.md) | Daily practice at `/play` (a trial; Grade 3 and Elementary tracks): how a session is chosen, how to add a track, what it reuses, how to check it, how to turn it off or remove it |

## Layout

```
app/            Next.js App Router pages
  page.tsx        home: searchable test directory (data from lib/catalog.ts)
  test/[id]/      page.tsx (server, static params from the catalog) → TestClient.tsx
  tools/          fraction calculator with steps, loan amortization (logic in lib/tools.ts)
  worksheet/      worksheet generator (online-scored or printable)
  progress/       local progress (localStorage): results, skill levels, backup/restore, opt-in streak/milestones
    report/       printable / shareable report (lib/report.ts; the share link's data is in the #fragment)
  about/          About saab.org and Elias Saab
  admin/          local admin browser (*.dev.tsx, dev only; see "Local admin")
  review/         spaced review queue and mixed review (lib/learning.ts, lib/review-gen.ts)
  play/           daily practice (Grade 3 and Elementary tracks): one button, the site picks the problems (docs/PLAY.md; switch in lib/features.ts)
components/
  Runner.tsx      setup → run → results → try again; option groups, retries, timed mode (timer can be
                  turned off), exam mode (answers at the end, flag / jump), endless practice
  WorkedExample   unscored worked + completion example before a run (default on for new Grade 3 / elementary skills)
  PrintView       print any seeded test (student / teacher key, Version B) and Present mode
  PlotInput       place-the-point answers (Problem.plot): click/drag, arrow keys, x/y boxes
  AnswerPicture   number line / fraction bars for a wrong numeric answer
  DictLookup      look a vocabulary word up in the Webster 1913 dictionary (lib/dictionary.ts), on request
  ConfidenceSetting  the opt-in review experiment (lib/confidence.ts) and its local measure
  special/MathcountsLadder  School → State ladder card from topic levels (site thresholds, not official)
  FunctionGraph   SVG function plots / marked points
  MathText        LaTeX via MathJax 4 → SVG (lib/mathrender.ts): $…$, \(…\), \[…\]; \$ = literal dollar.
                  Fira (sans-serif) math font; wide formulas line-break to fit; inline \frac is
                  set full size inside [data-bigfrac] (answer choices, prompts)
  PairBoard       maths-online puzzle board (drag or click-to-pair, scored per pair)
  Scratchpad      drawing pad beside the problem (finger, Apple Pencil with pressure and palm
                  rejection, mouse); one stroke at a time, only new segments drawn; the drawing is
                  kept per problem (closing the pad or rotating the tablet keeps it)
  special/        CustomVocab (in-browser upload, dictionary lookup), TableQuiz (fill-in tables),
                  CustomSet (your own problem set: a spreadsheet in the canned CSV format, read in the
                  browser, never recorded; share links carry the set in the #fragment, lib/customset.ts)
  ThemeToggle     dark-mode toggle (writes the saab-theme cookie)
lib/
  problem.ts      the Problem type every test returns
  registry.ts     id → TestDef, collected from lib/tests/*
  tests/          TestDefs by area: drills/ (MathDrills ports), timed, youngsters,
                  suites (original banks), banks (vocab, DMV), moe (maths online),
                  elementary/ (the one-topic elementary drills),
                  grade3/ (Grade 3 chapters: generators + SVG pictures; index.ts builds the suites)
  suite.ts        the generic bank-test framework: kinds of sources, random or in-order serving, answer modes
  legacy.ts       Problems from data/banks/* (original templates, pre-run offline)
  banks.ts        vocabulary / DMV problem builders over data/*.json (lazy-loaded)
  grade.ts        grading for every answer style, score() for partial credit; poly.ts parses typed polynomials
  catalog.ts      home directory metadata (NO bank data — keep it light)
  levels.ts       how the home page groups the catalog: level (Grade 3, Elementary, Middle & high
                  school, College & exams, Vocabulary, driving & your own) → subject. A new test must be
                  added here too (tests/levels.test.ts fails otherwise)
  rng.ts          mulberry32 seeded RNG, sampling without repeats, fraction helpers
  learning.ts     review queue (1/3/7/16/35-day ladder) + per-skill mastery levels; pure, localStorage wrapper at the end
  problemlog.ts   the problem log (last 500 answered problems, as references) behind Progress → Problem log
  confidence.ts   opt-in "sure / guessing" + error-tag experiment for reviews, with its local measure
  retry.ts        "only the missed ones, new numbers" after a run (same rules as review variants)
  review-gen.ts   regenerates review problems from (test, seed, options, count, index) refs — needs the registry
  keys.ts         on-screen symbol keys for typed answers (by answer TYPE, never value)
data/
  banks/          original template output: <suite>/<kind>.json, mathcounts*.json, moe.json
  edits/          corrections to the imported problems, from the web editor (docs/EDITS.md)
  dmv.json, vocab-*.json
public/banks/     pictures referenced by bank problems (copied from the legacy tree)
public/dict/      the original's lookup dictionary (Webster 1913) by first letter
public/og/        the picture a link to each test shows in a message (scripts/share-cards.mjs)
public/mathjax/   MathJax, copied from node_modules at build time (git-ignored)
scripts/
  import-banks.py runs the original Perl templates (scripts/legacy/*-harness.pl) and the
                  maths-online data scripts (moe-extract.js); sanitizes; MathJax-checks
  plainmath.py    used by import-banks.py: math the originals typed as text ("Pi R^2/2", x<sup>2</sup>,
                  ∫, <math>) -> LaTeX
  import-data.py  vocabulary and DMV
  copy-mathjax.mjs  self-hosts MathJax into public/mathjax (runs before dev/build/start)
docs/AUDIT.md     audit of every original CGI (details in docs/audit/)
tests/            node --test (compiled via tsconfig.test.json)
saab/             LEGACY Perl tree (39 GB) — git-ignored, read-only reference
```

## Commands

```bash
npm install
npm run dev            # http://localhost:3000 (127.0.0.1 only; `npm run dev:lan` to test on a
                       # tablet or phone on your network: it has no admin API)
npm test               # every test × option × seeds, every bank variant graded
npx tsc --noEmit       # typecheck — must be clean
npm run build          # the static export (what is deployed) into out/ — must pass
npm run serve:static   # serve out/ on :3100 exactly as production does (for the browser sweep)
python3 scripts/import-banks.py [bank]   # regenerate data/banks from ./saab (bank: calculus, hsm, …)
python3 scripts/import-data.py [vocab|dmv|dict]  # regenerate vocabulary, DMV, dictionary (DMV corrections: DMV_FIXES;
                                         # explanations: data/dmv-why.json, one per question, same order;
                                         # vocabulary corrections: scripts/vocab-fixes.json; explanations:
                                         # data/vocab-why-<list>.json, one per row, same order)
                                         # (needs wfrench/wspanish/wngerman word lists: DICT_DIR)
```

Verify browser behavior with the headless Chrome container on this box
(CDP at `127.0.0.1:9222`, container `headless-shell`): navigate via the
docker gateway `http://172.18.0.1:3100/...` (the app's host port), drive
setup → start → answer → check, and assert grading feedback:
`node scripts/browser-sweep.mjs http://172.18.0.1:3100 <ids,comma> <outdir>`
reports MathJax errors (or math left untypeset), broken images, failed
requests and console errors per test, and saves
screenshots. Don't trust HTTP 200s; inspect at least one screenshot.

## Rules that matter here

- **Every change ships in all four languages.** English, French, Spanish and Arabic are one
  product: a feature, a new test, a new page or a reworded sentence is not done until its text
  is in the French, Spanish and Arabic phrase books too (see "Other languages" below). Do it in
  the same change, never as a follow-up: `npm run i18n` lists what is missing, `npm test` (in
  CI and before `npm run deploy`) fails while anything is, and
  `LOCALE=fr|es|ar node scripts/i18n-check.mjs …` shows a page with an English sentence left in
  it. New interface text goes through `t()`; never show a string that bypasses it.
- **Never commit** `saab/`, `*.token`, `.vercel/`, `node_modules/`, `.next/`.
  `.gitignore` already covers them — check `git status` before committing.
  `github-saab.token` (GitHub push), `convex.token` (Convex production deploy key) and
  `convex-dev.token` (development deployment) live in the workspace root. Use them via
  env/`--token` without printing their contents. `chmod 600` them.
- **Legacy tree is reference only.** Port behavior from `./saab/<same path
  as the old URL>` (see TEST_MAP §8). Do not copy its defects: shared tmp
  files, answers in hidden fields/cookies, `eval()` on input, shell calls,
  plaintext passwords. DISSECTION.md lists them.
- **Content comes from the originals.** Suites are not hand-written:
  `python3 scripts/import-banks.py [bank]` re-runs the legacy templates
  (needs ./saab and /usr/bin/perl) and rewrites `data/banks/` and
  `public/banks/`. Fix content problems in the importer (sanitizer, markup
  conversion, drop lists) or, for a single problem, as a correction in
  `data/edits/` (`/cms`, docs/EDITS.md), not by editing the JSON. It prints templates it
  dropped (broken in the original, or math MathJax can't parse).
- **Everything is seeded.** Every test's `gen(seed, n, opts)` must be
  deterministic (same link = same problems) and must not repeat a question
  within a test while the bank has others (`sampleIdx`). New tests return
  `Problem` (see lib/problem.ts) and are covered by `npm test`, which grades
  the right answer for every option combination and many seeds.
  Links: the address bar stays clean (`/test/<id>`); "Copy link" makes one
  short parameter, `?p=<seed base 36>[.<options>][-<count>]` with defaults
  left out (lib/sharelink.ts). Old `?seed=&o=&n=` links still work.
- **Math is LaTeX, rendered by MathJax 4** (TeX → SVG, like the original's
  MathJax 2). Write real LaTeX for math — `\frac`, `\int`, `\sqrt`,
  exponents (doubled backslashes inside TS strings) — never `3/4` or `x^2`
  as plain text in prompts or solutions (typed-answer formats like "7/4"
  are the exception). Hand-written problems
  use `$…$` (write currency as `\\$`); imported banks are sanitized HTML
  with `\(…\)` math (`Problem.html`). MathJax is self-hosted:
  `scripts/copy-mathjax.mjs` copies it from node_modules into
  `public/mathjax/` (git-ignored) before dev/build/start — no CDN, the CSP
  stays `'self'`. `npm test` parses every test's formulas with MathJax.
  Math that the originals typed as text is converted on import by
  `scripts/plainmath.py` (`mathify`; MATHCOUNTS "full", engine banks "symbols", maths online
  "moe"); fix a wrong conversion there. `tests/plainmath.test.ts` fails when a power, root,
  integral, π or Greek letter reaches any test as plain text.
  New graphs are SVG (FunctionGraph); the original pre-rendered pictures
  are only used for imported problems.
- **Bank-backed tests are configuration.** A test over imported templates
  is `suite({ id, title, kinds: [kind(label, bank(...))], answers, inOrder })`
  from lib/suite.ts — the original's one engine (mc.cgi and its clones
  calculus/hsm/actuarial/forab.cgi). Sources: `bank(name, {ids, hints,
  filter})`, `refs(index, key)` for ordered reference lists, `union`, and
  `generator(size, make)` for ported generators. Don't hand-roll serving:
  `serveRandom` never repeats a template until the kind is used up, and
  `serveInOrder` gives "Problems 11–20". New option groups go at the end
  (the Runner fills missing values of older links with defaults).
- **Optional TestDef fields:** `passMark` (pass/fail tests: PASS banner, "N more to pass"),
  `presets` (named setups such as the DMV exam simulator; their counts are valid in links),
  `scoreNote` (shown beside scores), `credit` (whose work the problems are, on the setup card and
  results; maths online uses it, see data/PROVENANCE.md). A preset may set `kind` and `minutes` (an exam time limit).
  `Problem.whyWrong[i]` explains wrong choice i after it is picked; `Problem.plot` asks to place a point. `?topic=<kind name or slug>` opens a suite with that kind chosen.
- **Kind selectors are parity, not decoration.** The original suites have
  exact kind lists (calculus 13, HSM 4, actuarial 5 exams, MATHCOUNTS 9, forab 14,
  vocab blocks-of-30, DMV 10/20/30/40). They are `options` on the TestDefs.
- **No accounts/server state.** Tests run fully client-side; custom vocab
  files are parsed in the browser (1 MB cap, never uploaded); progress is
  localStorage with a visible failure warning. Keep the security headers intact. The policy is in `lib/security.ts`:
  pages get a CSP with a per-request script nonce (no `'unsafe-inline'` for scripts), and every
  file gets nosniff, `X-Frame-Options`, the referrer policy, and for the picture folders
  (`/canned`, `/banks`, `/dmv`, also served on their own on this origin) a no-script sandbox CSP.
  In production `serveExport` (lib/static-serve.ts, run by convex/http.ts) applies it and puts
  the nonce on every script of the exported page, so a new inline script needs nothing more;
  under `next dev` middleware.ts and next.config.mjs apply it.
- **Text from other people is untrusted.** Custom sets and custom vocabulary come from anyone
  with a link or a file. MathJax runs with `ui/safe` (no links, styles, classes or ids in
  formulas; the html extension is never autoloaded); custom-set problems are each validated on
  their own, with a length cap; never render their text as HTML, and keep regexes over it
  linear (no `\s*…\s*$` pairs).
- **Dark mode is cookie-rendered.** `app/layout.tsx` reads the `saab-theme`
  cookie server-side; ThemeToggle writes it. Do not go back to a
  localStorage-only theme (React hydration strips script-set attributes
  from `<html>`; that bug is already fixed — keep it fixed).

## Tablets (iPad)

The site is checked at iPad sizes in both orientations (744×1133 mini to 1366×1024 Pro), with
touch emulation: the scratchpad stays beside the problem down to 741px (only phones stack it),
fills the screen height, and its toolbar fits one row; the exam bar never wraps. Hover styles are
all inside `@media (hover:hover)` (on a tablet they would stick after a tap); on touch screens
every text field is at least 16px (Safari zooms the page into smaller ones) and the cross-out
buttons are 44px. Keep these rules when adding styles, and check in Safari's engine with
`scripts/ipad-webkit.mjs` (WebKit in Playwright's Docker image; how to run it is at its top).

## Bank pictures (SVG redraws)

The elementary bank's most used pictures are drawn again as SVG when a problem is built
(`lib/bankpics.ts`, called from `toProblem` in `lib/legacy.ts`), in place of the original GIFs in
`public/banks/img/forabgif`: rulers, time lines, labelled rectangles and the unit-square shapes.
The first three are drawn from the numbers in the file name; the unit-square shapes from
`data/bankpics.json`, which `python3 scripts/bank-pictures.py` (needs Pillow) reads out of the
GIFs. A picture with no redraw keeps its GIF. `tests/bankpics.test.ts` checks every redraw against
the problems that use it (the ruler's arrow must give the answer, the squares the area and
perimeter, the time line the problem's two times): that check is how a wrong answer key in the
original was found (`ENGINE_SKIP` in `scripts/import-banks.py`). The imported data is unchanged
by this; a redraw is only what is shown.

## Other languages

The whole site, except `/admin` and `/cms`, is also in French, Spanish and Arabic (docs/I18N.md).
Tests are not translated: `translate()` (lib/i18n.ts) looks up what is drawn, sentence by
sentence, in the phrase books `data/i18n/<lang>/<book>.json` (`core` on every page; `grade3`,
`drills`, `hsm`, `mathcounts`, `calculus`, `actuarial`, `other` when a test of that book is
used), where a key is the English sentence with every number and formula as a slot (`⟦1⟧`). So:

- **Links inside the site use `components/Link.tsx`**, not `next/link`: every translated page has
  an address per language (`/fr/test/fraction`; docs/I18N.md, "A language's own address") and that
  link keeps the visitor in theirs. Read the page's own path with `splitLang(…).path`
  (`lib/i18n.ts`), since `usePathname()` and `location.pathname` include the language.
- **Done means translated.** Before calling any feature or update finished: `npm run i18n`
  prints 0 missing for every book in every language, `npm test` passes, and the pages you
  touched pass `scripts/i18n-check.mjs` in fr, es and ar (Arabic also for layout: it is right
  to left). A new language-dependent behaviour (a typed word answer, a date, a plural) needs
  all four languages thought through, not only a translated label.
- **Changing English text that is shown changes a key.** Run `npm run i18n`, translate
  `data/i18n/missing/<lang>.<book>.json` into the three languages' books, and commit them with
  the change. `npm test` fails while a sentence has no line. This holds for generators, imported
  banks (after `npm run import`) and the interface alike.
- Interface text goes through `useT()`: `t("literal")` (the extractor reads the literals; lines
  that reach `t()` through a variable go in `data/i18n/ui-extra.json`). Never concatenate
  translated pieces into a sentence: give the whole sentence a key.
- Generators stay English and seeded. Never branch a generator or a grader on the language.
- A Grade 3 generator's names and nouns are slots (`⟦n1⟧`, `⟦t1⟧`) filled from a glossary, so a
  new name or thing in a word list goes in `data/i18n/terms.json` and gets a glossary line per
  language, not a line per sentence. Build a sentence so the drawn word is a noun on its own
  ("3 kites", "a kite"), not half of a compound.
- A vocabulary list's words stay as they are; its meanings (SAT, TOEFL), the English word a
  language list asks by and the note on each word are in the list's own book (`vocab-sat` …:
  `@d:`, `@c:`, `@w:`), found through `Problem.gloss`. A new or corrected row in
  `data/vocab-*.json` or `data/vocab-why-*.json` needs its lines there, in all three languages.
- Arabic is right to left with the digits 0–9; formulas and sums stay left to right
  (`keepSums`). Check changes with `LOCALE=ar node scripts/i18n-check.mjs …` (every page) and
  `LOCALE=ar node scripts/kid-check.mjs …` (the quests).

## Playful look of the Grade 3 and Elementary tests

Every test of the Elementary level is shown as a quest: a place, a buddy, something to collect
for each right answer, and a sticker for the sticker book on the home page (`docs/KID.md`). It is
presentation only: `lib/kid.ts` (quests, stickers, the buddy's lines), `components/kid/Kid.tsx`,
`app/kid.css`, used by `Runner`, `WorkedExample`, `TableQuiz` and the home page when `useKid`
gives a quest. `KID_TESTS` in `lib/features.ts` turns it off for the site. A test added to the
Elementary level needs a quest in `QUESTS` (`tests/kid.test.ts` fails without one). After a
change, play the tests with `node scripts/kid-check.mjs <baseUrl> <outdir>` and look at the
screenshots.

## Link previews (iMessage, WhatsApp, Slack)

A link to the site shows a card: `shareTags` (lib/security.ts) adds Open Graph tags to every page as
it is served, with the page's own title and description (so they are in its language) and a
picture. The pictures are `public/og/<test id>.jpg` and `home.jpg` for the other pages, drawn by
`node scripts/share-cards.mjs <baseUrl> [ids]` from the site's fonts and MathJax. They have no
sentences in them, so one serves every language. **A new test needs a line in `CARDS` there**
(`tests/share.test.ts` fails without its picture). `og:url` keeps the query, because an app that
opens it would otherwise lose the problems of a shared link (`?p=…`). WhatsApp wants that tag, a JPEG
and its `Content-Length` (lib/static-serve.ts), and remembers a link it has seen without a card.

## Math speech (MathJax 4 + speech rule engine)

`components/MathText.tsx` enables speech/braille labels and overrides
`startup.adaptor.createWorker` to start the speech worker from
`/mathjax/sre/boot.js` (written by `scripts/copy-mathjax.mjs`) instead of a
`blob:` URL, which the CSP blocks. Keep it that way: never add `blob:` to the CSP.
If MathJax is upgraded, check the worker still starts: every `mjx-container`
should get `data-semantic-speech` (and `has-speech`) within a second.

## Learning record (review queue, mastery)

- A problem is remembered as a reference, `Problem.ref = {t, s, o, n, i}`: test, seed, options,
  count, index. Review regenerates it with `TESTS[t].gen(s, n, o)[i]`. So **changing a generator
  changes stored review problems**. That is acceptable, because the skill stays the same, but
  never make `gen` depend on anything except `(seed, n, opts)`.
- `Problem.skill` names what a problem practises. `suite()` sets it to the kind label.
  `mixedKind()` (Grade 3 "All lessons mixed", calculus/HSM "Any kind (all topics mixed)")
  tags each problem with the kind it came from. Problems without it count for the whole test.
- The Runner records only untimed runs from the test page (`track="test"`) and the review
  page (`"review"` / `"mixed"`). It never records redo runs or custom vocabulary.
- If a new mixed kind is added to an existing suite, append it to the kind list, so older links
  keep their meaning.
- Review variants: at step 0 review asks the identical problem; from step 1 the same template with
  new numbers. Suites stamp `Problem.slot = {src, k}` and provide `TestDef.variant(seed, opts, slot)`
  (another parameter set for imported templates, new numbers for ported generators); other tests
  use the same position of a new seed. Mark fact-recall tests `recall: true` (vocabulary, DMV,
  maths-online) so they keep asking the same item.
- An exam date (/review) squeezes remaining review gaps to fit before it (`scheduleDue`, `refit`); steps never change.
- Levels (lib/learning.ts): a one-skill test needs ≥4 of its problems (`MIN_TEST`) to set a level;
  Mastered = 3 right review answers on ≥2 days while Proficient (`MASTER_RIGHT`, `MASTER_DAYS`).

## Workspace skills (`.agents/skills/`)

Load these on-demand runbooks for recurring multi-step workflows:

| Skill | Use when |
|---|---|
| [curriculum-chapter](.agents/skills/curriculum-chapter/SKILL.md) | Adding, editing, or regrouping Grade 3 (or future grade) chapters, lessons, or SVG diagrams |
| [math-content-qa](.agents/skills/math-content-qa/SKILL.md) | Auditing sampled prompts, answers, distractors, LaTeX hygiene, and SVG diagrams |
| [legacy-bank-import](.agents/skills/legacy-bank-import/SKILL.md) | Fixing imported Perl/JS bank content or re-importing vocabulary, DMV, or dictionary data |
| [browser-verify](.agents/skills/browser-verify/SKILL.md) | Running headless Chrome sweeps, dark-mode reload checks, and screenshot inspection |

## Canned problems (hand-written, as data)

Fixed, hand-authored problems live in `data/canned/<bank>.json` (`lib/canned.ts`; how to write
them: `docs/CANNED.md`). A test uses a bank as a suite source:
`kind("Money", canned("word-problems", { skill: "Money" }))` (`lib/tests/canned.ts`). Items have
permanent ids (never reuse or delete; retire with `"status": "retired"`) and required provenance
(original or licensed only). `npm test` (`tests/canned.test.ts`) checks:
- the validator passes;
- grading is right in every answer mode;
- the math parses in MathJax, the pictures exist, and no prompt is duplicated;
- every live item is served by a test.

Canned problems carry `cid` = `<bank>/<item>#<variant>`, which the review queue
and the problem log use instead of positions. Write and preview them at `/admin/canned`.

## Local admin (dev only)

`npm run content-report` (about 1½ minutes) walks every test, kind, template and stored variant
(each answer mode) plus samples of every generator, and writes `.cache/content-report.json`
(git-ignored): inventory counts and quality flags (right answer doesn't grade, MathJax errors,
missing solutions or pictures, duplicate prompts within a bank, throws), and per test `noWhy`: problems
whose solution only restates the answer, so a wrong answer isn't told why (should be 0: DMV and
vocabulary explanations are in `data/dmv-why.json` and `data/vocab-why-*.json`, one per row). The maths online explanations are hand-written in
`data/moe-why.json` (one per item and per puzzle pair, shown under each wrongly paired row; `npm test`
checks they are all there); an imported template
whose original solution only states the answer gets a reason via `bank(name, { why })`.
`npm run admin` (`next dev` on 127.0.0.1) then serves:

- `/admin`: every test by level and subject, with what it is made of and its flag count;
- `/admin/t/<id>`: options, kinds, every source (template / generator slot), every variant with
  its answer, accepted forms, hints, solution and a grading self-check, plus samples of `gen()`
  for any options and seed (deep links `?kind=&src=&k=` and `?seed=&o=`);
- `/admin/qa`: the flags, filterable, each linked to its problem;
- `/admin/canned`: canned banks read fresh from disk, with drafts and validator output, and an
  editor (form or JSON, live preview) that saves a bank through `POST /api/admin/canned`:
  localhost/same-origin only, atomic write, refused on an mtime conflict, on a lost live id or
  variant (`checkEdit`), or on errors in live items. It never runs git. **Import CSV** / **Export
  CSV** there, or `npm run import-canned -- <csv|URL> <bank> [--write]` (`lib/canned-csv.ts`):
  one row per version, merged by id, never deletes, errors reported by row (docs/CANNED.md).

It is kept out of production by file name: admin pages are `*.dev.tsx` and the API is
`route.dev.ts`, and `next.config.mjs` only adds those extensions under `next dev`. A
production build never compiles them, so `/admin` is a 404 on the live site. The report API also
answers only to localhost. The admin API exists only when the dev server was started by
`npm run dev` / `npm run admin` (they listen on 127.0.0.1 and set `SAAB_ADMIN=1`; Host and
Origin headers can be forged by anything that isn't a browser, so `npm run dev:lan` has none). `next dev` builds into `.next-dev`, so it never clobbers a production
build in `.next`. Suites describe themselves for the browser via `TestDef.inspect()`, which
`suite()` provides. Keep admin styles in `app/admin/admin.css`, not in `globals.css`.

## Remote problem editor (`/cms`)

It has two sides: **Imported problems** (corrections kept in `data/edits/`, with their phrase-book
lines, one commit for all: `components/admin/ImportedBanks.tsx`, `lib/edits.ts`,
`lib/edits-check.ts`, `lib/github-edits.ts`, docs/EDITS.md; `scripts/cms-check.mjs` plays a session)
and **Hand-written problems**, the rest of this section.

`/cms` is the same canned-problem editor on the live site (`components/admin/CannedBanks.tsx`
and `CannedEditor.tsx`, shared with `/admin/canned`), with GitHub as its backend
(`lib/github-cms.ts`). An editor signs in with a fine-grained token (only this repository;
Contents and Pull requests, read and write) that stays in their browser. Every save commits one
bank to a `cms/<login>-<time>` branch; the first opens a pull request, and later sessions can
continue an open one. Commits are refused with a conflict if the file changed on GitHub since it
was loaded (blob sha), and the same save rules as the local admin apply (`saveGate` in
lib/canned.ts, against `main`). Nothing reaches the site until the owner merges and deploys.
Only `/cms` may connect to `https://api.github.com` (path-scoped CSP in lib/security.ts, plus
`Referrer-Policy: no-referrer`, set by serveExport and next.config.mjs); never widen the site-wide policy. The token
is kept in `sessionStorage` only (this tab), never on the device. Pictures uploaded there are
committed to the same branch; a new skill still needs a kind in `lib/tests/canned.ts`.

**Pictures in both editors.** "Upload a picture" by a problem's Picture field takes an SVG or PNG
of at most 200 KB. `checkImage` (lib/canned.ts, `svgProblem`) checks SVGs against an allowlist,
never a list of bad patterns (namespace prefixes, character references and UTF-16 got round
that): UTF-8, drawing elements only, no namespace prefixes but the editors' own (Inkscape,
Sodipodi), no DOCTYPE, CDATA or processing instructions, no `&#…`, links only to `#id` (or an
embedded data: picture), no event handlers, styles without @rules, escapes or outside `url()`.
Files in `public/canned/` are also served on their own, on this origin (with a no-script CSP), and SVGs without `width`/`height` (they show at size 0 in
the picture frame; on upload the editors add them from the `viewBox`). It runs in the browser, in the dev upload route
(`app/api/admin/canned/image/route.dev.ts`, into `public/canned/<bank>/`) and before a `/cms`
commit, and `npm test` runs it on every file in `public/canned/`. A taken name gets `-2`, `-3`, …;
nothing is overwritten. Every writer saves banks with `bankJson`, which puts keys in one
canonical order.

## CI

`.github/workflows/ci.yml` runs on pushes to `main`, pull requests and by hand, with three jobs:
- **check** (required): `npm ci`, typecheck, `npm test`, the canned permanent-id rules against
  the pull request's base or the previous push (`scripts/check-canned-edits.ts`), `npm run build` (the static export, within the upload limit);
- **browser**: the production build in headless Chrome, sweeping every test plus home and dark
  mode (`scripts/browser-sweep.mjs`; `CDP=host:port` picks the Chrome). Screenshots are
  uploaded when it fails;
- **content** (informational, never fails the run): `npm run content-report`, with totals and
  flag counts in the run summary and the report as an artifact (copy it to `.cache/` to browse it
  in `/admin/qa`).

`npm test` includes one completeness test per phrase book, so a pull request that adds English
text without its French, Spanish and Arabic lines fails **check**.

CI only checks; deploys stay manual (below). Changing `.github/workflows/` needs a token with the
workflow permission (the workspace token has it). Check a run with
`gh run list -R psaab/saab.org -L 3`.

## Deploy (Convex)

The site is hosted on Convex (`convex/`, `@convex-dev/static-hosting`) at **https://tests.saab.org**
(a custom domain on the production deployment, https://proper-mosquito-620.convex.site). It used
to be on Vercel (https://saab-weld.vercel.app, no longer deployed).

```bash
git push origin main    # GitHub (credential helper with GH_TOKEN from github-saab.token)
CONVEX_DEPLOY_KEY=$(cat convex.token) npm run deploy   # tests, build, functions, then both uploads
```

`npm run deploy` runs `npm test` (so nothing untranslated goes out), `npm run build`, `npx convex deploy`, and two uploads:
`npx @convex-dev/static-hosting upload --dist out --no-spa --prod` and the same for `out-banks`
with `--component bankPictures`. Deploy keys come from the Convex dashboard (deployment →
Settings → Deploy keys): `convex.token` is production, `convex-dev.token` the development
deployment (https://peaceful-octopus-860.convex.site; run the steps by hand without `--prod`,
with `CONVEX_DEPLOY_KEY=$(cat convex-dev.token)`, to try something there first). A picture upload
can fail with a passing 500 from Convex storage: rerun that upload. After deploying, run the
browser sweep against https://tests.saab.org (it takes the live URL like any other).

How the site is served:
- `npm run build` (`scripts/build-static.mjs`) is a static export: `STATIC_EXPORT=1`, Next.js
  `output: "export"` into `out/`, with middleware.ts set aside for the build (a static export
  can't have it; it is always put back) and app/layout.tsx not reading the request. It exports the
  site once per language (English, then fr, es, ar with `BUILD_LANG`): a language's pages are
  kept as `out/_lang/<lang>/….html` and served at `/<lang>/…`, already in the language
  (docs/I18N.md, "Served in the language"). `scripts/i18n-head.ts` then translates their titles
  and descriptions and writes the sitemap; the build fails when one has no line in the core
  phrase book, or when a page's scripts differ between languages. What a page shows before a test
  starts must render the same on the server and in the browser, from the core book alone.
- There is no Next.js server. `convex/http.ts` serves every file through `serveExport`
  (`lib/static-serve.ts`); the component's own routes are not mounted, as they send no security
  headers. Pages get the CSP with a fresh nonce, put on every `<script>` as the page is served,
  and `data-theme` from the `saab-theme` cookie; everything gets the picture sandbox, nosniff and
  the other headers (`lib/security.ts`). `npm run serve:static` (`scripts/serve-static.ts`) serves
  `out/` locally through the same `serveExport`, so local checks and CI test what production does.
- `npm run dev` / `npm run admin` still run `next dev`, where middleware.ts and the headers in
  next.config.mjs apply the same policy (`tests/security.test.ts` checks the copies agree).
  Change the policy in lib/security.ts, never in only one place.
- One upload holds at most 1,800 files, so the imported problems' pictures (`/banks`, about 1,500)
  go to their own component instance, `bankPictures` (`out-banks/`). CI fails if either side passes
  the limit.
- Convex serves each file through a function, so files arrive slower than from a CDN (about
  0.2–0.4 s each, uncached): the first MathJax load takes longer.
