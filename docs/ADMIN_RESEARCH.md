# Admin interface for canned problems: research and recommendation

Question from the site owner: *"How can we add more canned problems to the system
via some sort of admin interface that shows us everything?"*

Research date: 2026-12-06 (status updated 2026-12-07). Counts below were computed from the working tree
(`data/banks/`, the compiled registry) with read-only scripts; nothing in the
app was changed.

## Status (7 Dec 2026): every phase is built

The research below is kept as written on 6 Dec 2026. This section records what was built from
it, where the build differs from the plan, and what is still open.

| Phase | Built | Where it differs from the plan | Commit |
|---|---|---|---|
| **0. Inventory and QA report** | `npm run content-report` → `.cache/content-report.json`; `TestDef.inspect()` from `suite()`; `id`/`bank` on sources | A TypeScript script (`scripts/content-report.ts`), not `.mjs`. Last run: 91 tests, 7,953 templates and generator slots, 31,722 stored variants, 103,261 problems checked, 128,166 formulas; 0 grading, MathJax, solution, picture or error flags; 139 duplicate prompts within a bank | `3e63248` |
| **1. Read-only browser** | `/admin`, `/admin/t/<id>` (kinds → sources → variants, samples of `gen()`, deep links), `/admin/qa`, dev-only (`*.dev.tsx`, `pageExtensions`); `npm run admin` | One page per test instead of nested kind/source routes; `next dev` builds into `.next-dev` | `3e63248` |
| **2. Canned format** | `lib/canned.ts` (`canned()` source, `validateBank`, `cannedById`, `cannedVariant`); `cid` in review and the problem log; pilot bank `data/canned/word-problems.json` (12 live original items + 1 draft) as the test "Word Problems: Everyday Math"; `tests/canned.test.ts`; `docs/CANNED.md` | 2–6 choices (not 3–5). "Skill label valid" became "every live item is served by some test". Pictures: SVG/PNG ≤ 200 KB, checked by `checkImage` in `npm test` | `c216b7a` |
| **3. Editor** | `/admin/canned`: form or JSON editing of items and variants, live preview in every answer mode, validator messages, new/duplicate/delete-draft, new banks; saves through `POST /api/admin/canned` (dev-only, localhost and same-origin, atomic write, mtime conflict, permanent-id rules in `checkEdit`/`saveGate`; drafts may be saved with errors). Picture upload (added later) into `public/canned/<bank>/` | Picture upload came after the editor; SVG/PNG ≤ 200 KB, SVGs without scripts or outside references (`checkImage`), never overwrites | `6886a51` (upload: see below) |
| **4. CSV / Sheets import** | `lib/canned-csv.ts` (one row per version, lists one per line in a cell, merge by id, never deletes, errors by row, exact export round-trip); `npm run import-canned -- <csv or Google Sheet URL> <bank> [--write]` (dry run by default, MathJax checked); Import / Export CSV on `/admin/canned` | TypeScript instead of Python, so it shares the validator, grading and MathJax checks; lists one per line instead of `\|`-separated (math uses `\|`) | `42d965a` |
| **5. CI** | `.github/workflows/ci.yml`: typecheck, `npm test`, permanent-id check against the PR base or previous push (`scripts/check-canned-edits.ts`), build (required); headless-Chrome sweep of every test on the production build; content report as an informational job with a run summary and artifact | The browser sweep and content report were added; its first run found the missing `/favicon.ico` (fixed) | `4a59470`, `371f849`, `9c8e914` |
| **6. Remote editing** | `/cms` on the live site: the same editor (`components/admin/CannedBanks.tsx`, `CannedEditor.tsx`) with a GitHub backend (`lib/github-cms.ts`). Fine-grained token sign-in kept in the browser; each save commits one bank to a `cms/<login>-<time>` branch; the first opens a pull request; open PRs and PR-less `cms/` branches can be continued; blob-sha conflicts; picture upload as commits to the same branch, previewed from the branch before deploy; CSP widened for `/cms` only (`connect-src https://api.github.com`, `no-referrer`) | **Not Sveltia.** By then the local editor existed, with the exact preview and the permanent-id rules, which a generic CMS can't express (variable answer forms, select-all) without changing the file format. Tested end to end on production (PR #1, closed unmerged) | `9c8e914`, `b379ba7` |
| **Teacher self-serve** | "Practice Your Own Problem Set" (`/test/custom-set`, `components/special/CustomSet.tsx`, `lib/customset.ts`): a spreadsheet in the canned CSV format, pasted rows or a bank's JSON, read in the browser; bad rows skipped with reasons; never recorded; a sample spreadsheet; "Share this set" puts the set, deflated, in a link's `#fragment` | | `5b5d10e` |

**Still open** (none of them blocks adding problems):

- **`data/PROVENANCE.md`** is written; its open items are permission for maths online (now credited) and checking MATHCOUNTS, actuarial and DMV content against published material.
- **The 139 duplicate prompts** within imported banks are reported in `/admin/qa` but not cleaned
  up (that belongs in the importer's drop list).
- **Content version in share links** (§2.4, item 4): deliberately not done. Canned kinds are
  append-only, and review uses `cid`s.
- Only one canned bank exists, the pilot. A new skill still needs a kind in
  `lib/tests/canned.ts` (a code change); the editors warn when a live item's skill isn't served.

## Executive summary

- **"Everything" is large and mostly not hand-authored.** 93 catalog entries / 90
  registered tests. Content: **5,711 imported templates with 22,035 stored
  parameter sets** (calculus, HSM, actuarial, elementary, MATHCOUNTS), 28
  maths-online tests (418 items), 579 DMV questions, 10,375 vocabulary rows,
  and **345 Grade 3 question-type generators** (1,211 sub-kind slots) plus 32 other
  generator-based tests (drills, timed, elementary, youngsters, coordinates). All 1,475 bank images referenced from the JSON exist in
  `public/banks/`.
- **Today there is no way to add a hand-written problem without writing TypeScript.**
  Banks are regenerated from the legacy Perl, so editing them by hand is not allowed.
  Grade 3 and the drills are code. A **fourth content type is missing: fixed,
  authored items stored as data.**
- **Recommendation: keep content in git, and make the admin interface a local
  dev-only tool.** That means:
  1. a `canned(bank)` source in `lib/suite.ts` reading `data/canned/<bank>.json`, with
     a validator wired into `npm test`;
  2. a **dev-only** `/admin` route (compiled only under `next dev`) that browses every
     test → kind → source → variant with seed controls, answer keys and QA flags;
  3. a dev-only editor that writes the JSON via a dev-only API route. The owner
     reviews the diff and commits.
- **Answers are already public.** The bank JSON is dynamically imported into client
  chunks. For example, the MATHCOUNTS text is in `.next/static/chunks/604.*.js`
  (1.9 MB). An admin browser therefore adds no new leak, but a public, indexable
  answer key is still a bad idea. Keep it out of the production build.
- **Skip a hosted backend** (Supabase, Upstash/Neon, Edge Config). It breaks the
  "no accounts, no server state" rule, determinism and the CSP, and gains nothing
  for a single-owner site.
- **A git-based CMS** (Sveltia/Decap, Keystatic) is a reasonable **phase-later**
  option if non-developers need to edit from a browser. Any of them needs an OAuth
  helper or Node API routes, a CSP exception on its route, and CI to run `npm test`
  on its commits.
- **The biggest technical risk is reference stability, not the UI.** Adding or
  removing an item in a kind changes which problems existing share links and stored
  review references (`{t,s,o,n,i}`) point to. Put canned items in their own
  (appended) kinds or tests, and give every canned item a stable `cid` that review
  can resolve directly (see §2.4).
- **MVP effort:** about 1 day for the inventory and QA report, about 2–3 days for
  the read-only browser, and about 2–3 days for the canned format, validator and
  pilot bank. The editor takes about 3 more days. The CSV import is about 1 day.

---

## 1. Inventory: what "everything" is today

### 1.1 Tests by module (registry, `lib/registry.ts`)

| Module (`lib/tests/…`) | Tests | Kind of content | Where content lives |
|---|---:|---|---|
| `suites.ts` | 6 | Imported template banks via `suite()` | `data/banks/{calculus,hsm,actuarial,elementary}/*.json`, `mathcounts*.json` |
| `grade3/*` (lazy) | 18 | Original generators, one `Source` per question type | TS in `lib/tests/grade3/*.ts`, SVG pictures in `pictures-*.ts`; setup metadata in `meta.json` (`npm run grade3-meta`) |
| `elementary/*` | 16 | Ported generators + bank subsets (`banked.ts`) | TS + `data/banks/elementary/*` |
| `drills.ts` / `drills/*` | 11 | Ported MathDrills generators | TS |
| `timed.ts` | 3 | Generators (timed) | TS |
| `moe.ts` | 28 | maths online items (recall) | `data/banks/moe.json` |
| `banks.ts` | 6 | Vocabulary ×5, DMV (recall) | `data/vocab-*.json`, `data/dmv.json` |
| `youngsters.ts` | 1 | Generator (fruit pictures) | TS |
| `coordinates.ts` | 1 | Generator (plot points) | TS |
| **Total registry** | **90** | | + 3 special pages (custom-vocab, addition/multiplication tables) = **93 catalog entries** |

Content therefore comes in three forms today:

| Form | Example | Stored as | Edited by |
|---|---|---|---|
| **Imported template** (fixed text, 4–6 stored parameter sets `v[]`) | `calculus/calc1part2#p1` | JSON, sanitized HTML + `\( \)` math | `scripts/import-banks.py` only (never by hand) |
| **Generator** (code; new numbers per seed) | Grade 3 `ch07` lessons, `factor`, `sdv` | TS functions returning `Problem` | Developer |
| **Fixed list item** | DMV, vocab, moe | JSON rows | `scripts/import-data.py` / importer |

### 1.2 Imported template banks (`data/banks/`, 21 MB JSON + 11 MB pictures)

| Bank | Templates | Parameter sets | Typed in original | Templates with pictures |
|---|---:|---:|---:|---:|
| mathcounts | 551 | 2,764 | 0 | 31 |
| mathcounts157 | 157 | 774 | 0 | 0 |
| calculus (13 kinds) | 1,172 | 4,295 | 0 | 193 |
| hsm/algebra | 615 | 2,206 | 175 | 160 |
| hsm/calcready | 909 | 3,245 | 185 | 356 |
| hsm/geometry | 142 | 483 | 0 | 124 |
| hsm/trig | 139 | 498 | 0 | 80 |
| actuarial (5 exams: P 199, FM 220, MFE 357, MLC 432, C 420) | 1,628 | 6,258 | 0 | 28 |
| elementary (12 topic banks + forabextra) | 398 | 1,512 | 194 | 93 |
| elementary/forabindex | — | 668 refs | — | — |
| **Total** | **5,711** | **22,035** | 554 | 1,065 |

Calculus by kind: calc1part1–5 = 67/62/47/97/48; calc2part1–3 = 220/166/108;
calc3part1–5 = 63/50/81/79/84 templates.

Other banks:

| Bank | Size |
|---|---|
| `moe.json` | 28 tests, 418 items/pairs (formats: mc-single 11, match-pairs 7, categorize 5, mc-multi 4, coords 1 — `ablesen` is generated) |
| `dmv.json` | 579 questions `{q, correct, wrong[]}` |
| vocab SAT / TOEFL / French / Spanish / German | 3,456 / 872 / 2,012 / 2,016 / 2,019 rows `[word, meaning]` |

QA signals already visible in the data:

- **Missing solutions:** only 4 parameter sets (all MATHCOUNTS).
- **Typed-only sets:** 2,044 parameter sets have fewer than 2 distractors, so they
  can only be typed. They are concentrated in hsm/algebra, hsm/calcready and
  elementary.
- **Duplicate templates:** 91 extra copies within a bank have an identical
  first-variant prompt (hsm/calcready 18, hsm/algebra 17, elementary/geometry 12,
  calc3part3 9, calc3part5 8, …). These are worth a QA view.
- **Overlap between banks:** 876 prompt groups span banks, mostly by design:
  `mathcounts` ⊃ `mathcounts157`, and forab "Any kind"/"Test1" copies.

### 1.3 Generators

| Area | Units | Sub-kinds / slots |
|---|---|---|
| Grade 3 (18 topics) | 78 lessons, **345 question-type sources** | 1,211 slots (`Source.size` sum) |
| Elementary drills | 16 tests, 1–6 kinds | n/a |
| MathDrills / timed / youngsters / coordinates | 16 tests | n/a |

Sampling 20 seeds at the default options shows how much variety each generator
has: Grade 3 tests give 242–498 distinct problems out of 500, and `primef` only
17 out of 200. That is the kind of figure an admin view should surface.

The reproducible scripts are in
`/tmp/claude-1000/s/866413473982/scratchpad/admin-research/` (`banks.py`,
`inv.cjs`, `g3.cjs`, output in `tests.json`). They are not part of the repo.

### 1.4 What is not inspectable today

`suite()` closes over its `kinds[].sources`, so from a `TestDef` you can see the
option labels but not the list of sources, template ids or sizes. A browser
needs a small, additive introspection hook (§4.2).

---

## 2. What "canned problems" should mean here

### 2.1 Three content kinds; canned is the missing one

| | Canned (new) | Template (existing banks) | Generator (existing TS) |
|---|---|---|---|
| Authored by | Owner/teacher in JSON or the editor | Legacy Perl, imported | Developer |
| Numbers | Fixed (optionally a few hand-written variants) | 4–6 stored parameter sets | New per seed |
| Review step ≥ 1 | Next hand-written variant, else the same item (`recall`) | Another parameter set | New numbers |
| Math syntax | `$…$` LaTeX (like Grade 3), not HTML | Sanitized HTML + `\( \)` | `$…$` |
| Best for | Word problems, conceptual MC, contest-style items, "explain why" | — | Arithmetic practice |

### 2.2 Proposed schema: `data/canned/<bank>.json`

The schema maps onto `Problem` (lib/problem.ts) and is declarative only. JSON
cannot hold functions such as `check` or `onWrong`, so answers use named answer
forms.

```jsonc
{
  "bank": "g3-word-problems",           // = file name; referenced as canned("g3-word-problems")
  "title": "Grade 3 word problems (extra)",
  "items": [
    {
      "id": "wp-0001",                  // stable forever; never reused
      "status": "live",                 // "draft" | "live" | "retired"
      "skill": "Two-Step Problems",     // must match a kind/lesson label of the test it is used in
      "prompt": "Mia has $3$ bags of $24$ marbles. She gives away $17$. How many are left?",
      "answer": { "number": 55, "tol": 0, "unit": "marbles" },
      //  or { "choices": ["…","…","…"], "correct": 0 }          (→ choices/answerIndex, shuffled seeded)
      //  or { "choices": [...], "correct": [0,2] }              (→ answerIndices)
      //  or { "text": ["acute", "an acute angle"] }             (→ accept)
      //  or { "fraction": "3/4", "exact": false }               (→ named checker, like ch07 fracAns)
      //  or { "fields": [{ "label": "$x$", "number": 2 }, ...] }
      "distractors": ["89", "72", "41"],// optional: lets a typed item also run as MC (mode "mc")
      "hint": "First find how many marbles there are in all.",
      "steps": ["$3 \\times 24 = 72$"],
      "solution": "$3 \\times 24 = 72$, and $72 - 17 = 55$.",
      "whyWrong": [null, "You subtracted before multiplying.", null],
      "image": "/canned/g3-word-problems/wp-0001.svg",   // under public/; SVG or PNG
      "variants": [                     // optional hand-written number changes → Source.size = 1 + n
        { "prompt": "… $4$ bags of $15$ … gives away $22$ …", "answer": { "number": 38 }, "solution": "…" }
      ],
      "difficulty": 2,
      "tags": ["multi-step"],
      "provenance": {                   // required
        "author": "ps", "created": "2026-12-06",
        "origin": "original",           // "original" | "legacy-saab" | "public-domain" | "licensed"
        "basis": "Written to objective 6.3; not copied from any textbook",
        "license": "site"               // or e.g. "CC-BY-4.0" with attribution
      }
    }
  ]
}
```

Source adapter (about 80 lines in `lib/canned.ts`; `lib/suite.ts` just re-exports
it):

```ts
// canned(name, { skill?, tags?, ids? }): Sources — like bank(), lazily imported
export function canned(name: string, o: { ids?: string[]; filter?: (it: CannedItem) => boolean } = {}): Sources
// per live item: { size: 1 + variants.length, make(r, k, mode) → Problem with skill, cid }
```

- **Loader:** register in `lib/legacy.ts`-style `LOADERS` with
  `import(\`../data/canned/${name}.json\`)`, so every bank is its own lazy chunk,
  like the existing suite banks.
- **Answer modes:** `mc` uses `choices`, or `answer` + `distractors`. `typed` uses
  `number`, `text`, `fraction` or `fields`. `original` uses whatever the item
  defines first. This matches how Grade 3 `numAns`/`fracAns` behave.
- **Where it plugs in:** new suites or kinds, e.g.
  `kind("Extra word problems", canned("g3-word-problems"))`, or
  `union(fixed(lesson.sources), canned(...))` inside a Grade 3 lesson.

### 2.3 Validation rules (run in `npm test`, the editor and the CSV import)

| Rule | How it is checked |
|---|---|
| Schema and types | A hand-written TS validator in `lib/canned.ts` (no new dependency; zod would be an extra package) |
| Unique `id` within the bank; ids never reused | Validator; keep a `retired` tombstone instead of deleting |
| No duplicate prompt | Normalize (strip tags/whitespace/case/numbers in `$…$` optional) and compare against all canned banks and all imported banks (§1.2 shows 91 existing dups) |
| Skill label valid | `skill` ∈ the kind/lesson labels of every test that uses the bank (reuse `tests/levels.test.ts`-style lookups) |
| Math parses | Same path as `tests/core.test.ts` ("every test's math is valid LaTeX for MathJax"): `renderMath` → MathJax `tex2mmlPromise` with `noundefined` |
| LaTeX hygiene | Heuristics from `.agents/skills/math-content-qa`: flag `3/4`, `x^2`, `*` outside math; currency must be `\$` |
| Keyed answer grades right | Build the `Problem` in every answer mode, then `grade(p, rightInput(p))` (`tests/helpers.ts`) is true; every wrong choice grades false |
| Choices sane | 3–5 choices, distinct after `normText`, `correct` in range, distractors ≠ answer |
| Solution present | Non-empty `solution`; `hint` recommended (warning) |
| Images | File exists under `public/`, SVG/PNG, under ~200 KB, has alt text (`imageAlt`) |
| Provenance | `provenance.origin`, `basis`, `license` present; `origin: "licensed"` requires an attribution string |
| Determinism | `gen(seed)` twice gives deep-equal output (already covered by the generic test loop once the test is registered) |

### 2.4 Determinism and share-link / review stability

How things work today:

- `serveRandom` shuffles **source indices**, so the problem set for a seed depends
  on the length and order of the source list.
- Review stores `{t, s, o, n, i}` and regenerates `TESTS[t].gen(s, n, o)[i]`
  (`lib/review-gen.ts`).

Consequences for canned content:

| Change | Effect on existing links / review items |
|---|---|
| Append an item to a kind | Every seed of that kind gets a different set; stored review refs silently point at different problems |
| Fix a typo in an item | Fine (same position, same skill) |
| Delete/reorder items | Same as append, and worse |
| Add a new kind at the **end** of a suite | Safe (the existing rule in AGENTS.md) |
| Add a new test | Safe |

Recommendations:

1. Put canned content in **its own kinds or tests**, appended. Don't mix it into
   an existing imported kind.
2. Stamp each canned problem with `Problem.cid = "<bank>/<id>#<k>"`. Store `cid`
   (optional) in the learning `Item`, and let review try `cannedById(cid)` before
   the positional ref. This makes review robust to appends. It is a small, additive
   change to `lib/learning.ts` and `lib/review-gen.ts`.
3. Treat a canned bank as **append-only once live**. Retire items with
   `status: "retired"`: the validator keeps the id reserved and the source skips
   the item. Accept that "same link = same problems" holds per content version for
   canned kinds, and say so in AGENTS.md.
4. Optionally, if exact link permanence matters, add a `.v<n>` content-version
   segment to the share parameter (`lib/sharelink.ts`). This is probably not worth
   it initially.

---

## 3. Admin interface options

### 3a. Local-only admin (dev-only route plus a dev-only write API)

- **Setup:** `/admin` pages and `/api/admin/*` route handlers exist only when
  running `next dev`.
- **What it does:** it browses everything, renders problems with the real Runner
  and MathText components, and writes `data/canned/*.json`.
- **Commits:** the owner commits with git.

How to keep it out of production:

- Name the files `page.dev.tsx` / `route.dev.ts`.
- In `next.config.mjs`, set
  `pageExtensions: process.env.NODE_ENV === "development" ? ["dev.tsx","dev.ts","tsx","ts"] : ["tsx","ts"]`.
  The production build then never compiles them, so no bundle, no route and no
  answer-key page.
- Belt and braces:
  - the API handler returns 404 unless `NODE_ENV === "development"`;
  - it checks that `Origin`/`Host` are `localhost`/`127.0.0.1` (CSRF from other
    tabs);
  - run `next dev -H 127.0.0.1` so the dev server is not reachable from the LAN
    (the docker gateway sweep uses `next start`, which is unaffected).

| Pro | Con |
|---|---|
| Zero new infra, accounts, secrets or CSP changes (same origin) | Only for someone who can run the repo locally |
| Full domain validation in the loop (MathJax, `grade()`, dup check) before save | Writing JSON from a route means file locking and formatting care (write the whole file, stable key order, 2-space indent) |
| Preview is the real renderer, so WYSIWYG is exact | Commit is still manual (could add a "git diff" panel; leave `git commit` to the human) |
| Fits AGENTS.md: content in git, `npm test` gate, no server state | |

### 3b. Git-based CMS editing JSON in the GitHub repo

| CMS | Status (late 2026) | Next 15 App Router | Auth | CSP / infra cost | Fit |
|---|---|---|---|---|---|
| **Decap CMS** (ex-Netlify CMS) | Maintained by independent maintainers. 3.17.0 (Oct 2026) promoted "Decap Turbo" (hosted auth, roles) out of preview; the markdown widget is deprecated for a Plate editor | Framework-agnostic: a static `public/admin/index.html` + JS bundle | GitHub backend needs an OAuth server: Netlify, Decap Turbo (hosted), or a self-run external OAuth client | Self-host the bundle (the default loads from unpkg; CSP is `'self'`). `/admin` needs `connect-src https://api.github.com` (+ OAuth host) and `img-src` for avatars. Scope these headers to `/admin/:path*` in `next.config.mjs` | Good for flat JSON lists. Custom preview templates can render problems, but MathJax preview needs work |
| **Sveltia CMS** (Decap drop-in) | Active, single lead maintainer, fast releases. Public beta; 1.0 targeted late 2025, so check | Same static model | GitHub/GitLab/Gitea; own OAuth helper `sveltia-cms-auth` (Cloudflare Worker) **or a personal access token** (no OAuth server) | Says no `unsafe-eval`/`unsafe-inline` needed in `script-src`. Same `connect-src` additions | Best git-CMS fit if one is wanted. **No custom preview templates or widgets**, so it can't preview the real problem render |
| **Keystatic** (Thinkmill) | Active. App Router install documented | Adds `app/keystatic/*` and `app/api/keystatic/[...params]/route.ts` (Node server code) | GitHub App (`KEYSTATIC_GITHUB_CLIENT_ID/SECRET`, `KEYSTATIC_SECRET`); anyone with repo write access | Turns a static site into one with server routes and secrets on Vercel; CSP for `/keystatic` | Typed schema in TS (nice). Entries are usually one file per entry, so a canned item would be `data/canned/<bank>/<id>.json` (fine and diff-friendly). **Local mode works in dev with no auth**, which overlaps with 3a |
| **TinaCMS** | Active. TinaCloud free tier is 2 users; Team $24/project/mo | Supported | TinaCloud, or self-host (needs Node GraphQL endpoint + Redis/Mongo index + Auth.js/Clerk + GitHub PAT) | Heaviest: GraphQL backend, database index, client SDK | Over-engineered for JSON problem lists |
| **Outstatic** | Maintained, small | App Router | GitHub OAuth app | Server routes | Markdown/MDX blog-oriented; **poor fit** for structured problems |

Common weakness of every CMS here: validation runs after commit, unless you write
custom widgets. So it must be paired with a **GitHub Action running `npm test`
(and `tsc`, `build`)** on every push/PR. The CMS should commit to a branch or PR
(Decap "editorial workflow"; Keystatic branches), never straight to `main`, because
Vercel deploys `main`.

### 3c. Hosted backend (Supabase / Upstash Redis / Neon Postgres / Edge Config)

- Vercel's own KV and Postgres are sunset; new stores come through the Marketplace
  (Upstash, Neon).
- Edge Config is meant for small flags, not a 20 MB content corpus.

What it would cost architecturally:

| Cost | Detail |
|---|---|
| Breaks "no accounts/server state" | Needs admin auth (Supabase Auth / Auth.js), row-level security, secrets on Vercel |
| Breaks determinism | Content changes outside git, so share links and review refs change with no diff, no `npm test`, no review |
| CSP | `connect-src` to the DB/API host on the public site, or server routes / ISR, which means losing static pages |
| Tests | `npm test` can no longer see all content unless it snapshots the DB |
| Ops | Backups, migrations, quotas, a vendor bill |

**Verdict: no.** The only future case for it is per-teacher private sets shared
across devices, and even that has a no-server alternative (below).

### 3d. Spreadsheet / CSV import (teachers)

- **Format:** a Google Sheet (or `.csv`/`.xlsx`) with columns `id, status, skill,
  prompt, answer_type, answer, choices (| separated), correct, hint, solution,
  image, difficulty, author, origin, basis`.
- **Import:** a script `scripts/import-canned.py <sheet.csv|published-CSV-URL> <bank>`.
  It converts rows to `data/canned/<bank>.json` (merging by `id`, append-only),
  runs the same validator (through `node` for MathJax and `grade`), and prints a
  per-row error report.
- **Pros:** teachers already use sheets; bulk entry; review happens in the sheet.
- **Cons:** LaTeX in cells is error-prone, which is why the validator output must
  be good. Images have to be handled separately. The fetch happens offline (script),
  never from the app, so the CSP is untouched.
- **No-server variant for teachers:** "Practice your own problem set", which works
  like `custom-vocab`. It loads a CSV/JSON in the browser and runs it with the
  Runner. Nothing is uploaded, nothing is stored server-side, and it is not
  recorded in review (as custom vocab isn't). This gives teachers a private quiz
  without any admin rights.

### Comparison

| | 3a dev-only admin | 3b git CMS | 3c hosted DB | 3d CSV import |
|---|---|---|---|---|
| New infra/secrets | none | OAuth helper or GitHub App | DB + auth | none |
| CSP change on public site | none | `/admin` scope only | yes | none |
| Validation before save | yes (in-loop) | no (CI after) | custom | yes (script) |
| Exact preview | yes | partial/none | custom | no (use 3a/4) |
| Non-developer editors | no | yes | yes | yes (via sheet) |
| Fits AGENTS.md rules | fully | mostly | no | fully |
| Effort | 5–6 days total | 2–4 days + CI | 2+ weeks | ~1 day |

---

## 4. A read-only "show everything" browser

### 4.1 Pages (all dev-only, `*.dev.tsx`)

| Route | Shows |
|---|---|
| `/admin` | Totals (§1 tables, live), per-level and per-module counts, QA flag counts, links |
| `/admin/t/[id]` | Test: option groups, kinds with source counts and sizes, `recall`/`timed`/presets, the catalog entry and level/group, **distinctness** (unique problems over 20 seeds) |
| `/admin/t/[id]/k/[kind]` | Every source of the kind: template id, first prompt (rendered), number of variants, picture thumbnails, flags |
| `/admin/t/[id]/k/[kind]/s/[src]` | One source: every stored variant (templates) or N samples (generators) with seed and mode controls (mc/typed/original); answer key, distractors, hint ladder, solution, `whyWrong`; "open in test" link (`?p=` share link); "grade check" result |
| `/admin/qa` | Content-QA report: MathJax errors, duplicate prompts (within and across banks), missing or placeholder solutions, typed-only variants, missing images, oversized images, LaTeX-hygiene hits, low-variety generators, canned validation errors |
| `/admin/canned` | (Built in phase 3, all banks on one page) list and edit canned items, with live preview and validator output; Save writes JSON |

### 4.2 Supporting code

- **`TestDef.inspect?()`** (additive, set by `suite()`). It returns
  `{ kinds: { label, mixed, sources: () => Promise<{ size, id?, bank?, keepSlot }[]> }[] }`.
  `itemSource`/`bank()` would record `id`/`bank` on the `Source` object. This touches
  nothing at runtime for students. For non-suite tests the browser falls back to
  sampling `gen()`.
- **`scripts/content-report.mjs`:**
  - Compiles via `tsconfig.test.json` (like `npm test`) and walks the registry.
    It reuses the MathJax check from `tests/core.test.ts` and `rightInput`/`grade`.
  - Writes `.cache/content-report.json` (git-ignored). The `/admin/qa` page reads
    that file, since MathJax-checking 22k variants is too slow per page view.
  - It also works headless in CI as a non-blocking report.

### 4.3 Public, hidden or dev-only?

| Choice | Assessment |
|---|---|
| Public | No. It is a ready-made, indexable answer key for every test, which is bad for students and for SEO. |
| Hidden in production (unlinked URL, `noindex`, env flag) | The data is already in client chunks, so it isn't secret. But an obscure URL is not access control, and it adds bundle and route surface. Not recommended. |
| **Dev-only (excluded from the production build)** | **Recommended.** Zero production footprint, no CSP or auth questions. If a hosted read-only view is ever wanted, deploy a separate Vercel **preview** with Vercel Deployment Protection, never on the `saab` production alias. |

---

## 5. Recommendation and phased plan

| Phase | Deliverable | Files | Effort |
|---|---|---|---|
| **0. Inventory & QA report** ✓ | Machine-readable inventory + QA flags (§1, §4.2) | `scripts/content-report.mjs`; `inspect()` in `lib/suite.ts`; `id`/`bank` on `Source` in `bank()`/`itemSource` | 0.5–1 day |
| **1. Read-only browser (MVP)** ✓ | `/admin`, `/admin/t/…`, `/admin/qa`, dev-only | `app/admin/**/page.dev.tsx`, `components/admin/ProblemCard.tsx` (reuses `MathText`, `FunctionGraph`, Runner answer rendering), `next.config.mjs` `pageExtensions` switch | 2–3 days |
| **2. Canned content format** ✓ | `canned()` source, validator, `cid`, one pilot bank wired as a new appended kind or test, tests | `lib/canned.ts`, `data/canned/<pilot>.json`, `public/canned/<pilot>/`, `tests/canned.test.ts`, small edits to `lib/legacy.ts` (loader), `lib/review-gen.ts` + `lib/learning.ts` (`cid`), `lib/catalog.ts` + `lib/levels.ts` (if a new test), `lib/tests/grade3/meta.json` regen (if a Grade 3 kind), AGENTS.md section | 2–3 days |
| **3. Dev-only editor** ✓ | Form editor with live preview + validator; Save writes JSON (stable formatting, append-only ids); image upload into `public/canned/<bank>/` | `app/admin/canned/[bank]/page.dev.tsx`, `app/api/admin/canned/route.dev.ts` | ~3 days |
| **4. CSV/Sheets import** ✓ (in TypeScript) | Bulk authoring for teachers | `scripts/import-canned.py` (+ node validator call) | ~1 day |
| **5. CI** ✓ | GitHub Action: `npm ci && npx tsc --noEmit && npm test && npm run build` on PRs/pushes | `.github/workflows/ci.yml` | 0.5 day |
| **6. (Optional) remote editing** ✓ (`/cms`, not Sveltia) | Sveltia CMS (PAT sign-in, or `sveltia-cms-auth` worker) at `/admin-cms`, committing to a branch; CSP scoped to that path; relies on Phase 5 CI | `public/admin-cms/index.html`, `config.yml`, `next.config.mjs` headers | 1–2 days |
| **(Optional) Teacher self-serve** ✓ | "Practice your own problem set" (in-browser CSV/JSON, like custom-vocab) | `components/special/CustomSet.tsx`, catalog entry | 1–2 days |

Suggested order: 0 → 1 → 2 → 5 → 3 → 4. All of it is built (see Status at the top); the order
used was 0 → 1 → 2 → 3 → 4 → 5 → self-serve → 6.

### Risks and mitigations

| Risk | Mitigation |
|---|---|
| **Answer leakage** via an admin page in production | `*.dev.tsx` + `pageExtensions` switch, so nothing is compiled into the prod build. API returns 404 outside dev and checks localhost Origin. Note that bank answers already ship in client chunks; this is a cheat-sheet concern, not a secrecy one |
| **CSP regressions** | 3a/3d need no CSP change. A CMS gets path-scoped headers only (`/admin-cms/:path*`); never widen the global policy, never add `blob:` (MathJax speech worker rule) |
| **Bundle size** | Each canned bank is its own lazy JSON chunk, like the suite banks. Admin code never ships. Keep `catalog.ts` free of content (existing rule) |
| **Share links / review drift** | Canned content goes in appended kinds or new tests; append-only ids; `cid` resolution in review; document it in AGENTS.md |
| **Content correctness** | Validator in `npm test`; the `math-content-qa` skill rubric for human review; `status: "draft"` items never served in production (filter in `canned()` unless the dev flag is on) |
| **Copyright** | Grade 3 follows Math in Focus chapter structure, and those books are copyrighted. Canned items must be **original** (new wording, numbers, contexts and pictures), like the existing Grade 3 generators ("nothing is copied from any textbook"). Make `provenance` required, with `origin` + `basis`, and reject `origin: "licensed"` without attribution. Don't paste textbook, MATHCOUNTS or AoPS problems. Also record provenance for existing imported banks (legacy saab.org, maths online/University of Vienna, CA DMV) in a `data/PROVENANCE.md` |
| **Editor writes clobbering git work** | Write the whole file atomically (tmp + rename). Refuse to save if the file changed on disk since load (mtime/hash). Never run git from the API |
| **Duplicate content** | The dup check runs across canned and imported banks (91 in-bank duplicates already exist; the report surfaces them for cleanup via the importer drop list) |

---

## Sources

- Decap CMS blog (3.17.0, Decap Turbo, Plate editor, Oct 2026): https://decapcms.org/blog/
- Decap CMS about and maintenance model: https://decapcms.org/about/
- Decap GitHub backend (needs an auth server; Decap Turbo): https://decapcms.org/docs/github-backend/
- Decap CMS repo: https://github.com/decaporg/decap-cms/
- Sveltia CMS README (beta status, Decap compatibility, auth, CSP notes): https://unpkg.com/@sveltia/cms@0.98.0/README.md , https://github.com/sveltia/sveltia-cms
- Keystatic GitHub mode: https://keystatic.com/docs/github-mode
- Keystatic Next.js installation (App Router, API route, Node required): https://keystatic.com/docs/installation-next-js
- TinaCMS pricing: https://tina.io/pricing
- TinaCMS self-hosted on Next.js: https://tina.io/docs/self-hosted/existing-site , FAQ https://tina.io/docs/faq
- Outstatic: https://outstatic.com/ , https://github.com/avitorio/outstatic (via https://blog.logrocket.com/9-best-git-based-cms-platforms)
- Vercel storage (KV/Postgres sunset → Marketplace): https://vercel.com/blog/vercel-storage , https://vercel.com/docs/marketplace-storage
- Neon transition for Vercel Postgres: https://neon.tech/docs/guides/vercel-postgres-transition-guide
- Upstash on Vercel Marketplace: https://vercel.com/changelog/upstash-joins-the-vercel-marketplace
- Repo files read: AGENTS.md, lib/problem.ts, lib/suite.ts, lib/legacy.ts, lib/review-gen.ts, lib/registry.ts, lib/catalog.ts, lib/levels.ts, lib/tests/{suites,banks,moe}.ts, lib/tests/grade3/{index,types,lazy,ch07}.ts, lib/tests/elementary/banked.ts, scripts/import-banks.py, tests/{helpers,core.test}.ts, next.config.mjs, .agents/skills/math-content-qa/SKILL.md
