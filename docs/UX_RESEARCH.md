# UX research: what to improve next

*December 2026. P1–P8 are implemented; see "Status" below. The
judgment-level suggestions remain proposals.*

## Status: P5–P8 implemented

**P5. Math speech for screen readers.** MathJax 4 now adds a spoken
`aria-label` and an `aria-braillelabel` to every formula. For example, ¾
reads as "three fourths, math", and a limit reads as "lim over t right
arrow 0 of the fraction with numerator …".
- **How it fits the CSP.** MathJax starts its speech engine from a `blob:`
  worker, which the CSP blocks. `components/MathText.tsx` replaces the
  adaptor's `createWorker` with one that loads `/mathjax/sre/boot.js`, a
  two-line file that `scripts/copy-mathjax.mjs` writes. `worker-src` falls
  back to `script-src 'self'`, so **the CSP is unchanged**. This was option
  (a) of P5.
- **Not enabled:** the hidden assistive MathML, the context menu and the
  keyboard explorer. Formulas sit inside answer buttons, so they stay out
  of the tab order.
- **Cost:**
  - The speech engine (about 1 MB) and the English rules load once, on the
    first page with math.
  - `public/mathjax` grows to 18 MB on disk, mostly unused locales, which
    are fetched only on demand.
  - Typesetting time is unchanged in the browser check (about 0.5 s for a
    calculus page).
- **Still to do:** testing with real NVDA and VoiceOver.

**P6. Progress report** (`/progress/report`, `lib/report.ts`)
- **What it shows:** sessions, accuracy, skills by topic with their
  levels, problems due, and the 15 most recent sessions.
- **Print.** "Print or save as PDF" uses a print stylesheet.
- **Share.** "Copy a link" puts the report *in the URL fragment*
  (base64url JSON), which browsers never send to a server. A shared link
  is a snapshot.
  - Links from anyone are validated field by field, and broken ones show
    an error.
  - React escapes every string, so a crafted link can't inject markup.
- **Backup** was renamed in P3 (download and restore, with levels and the
  queue).

**P7. Worked solutions stay central.**
- Solutions still show after every answer. They are deliberately not
  collapsed: the evidence favours studying worked solutions, and testing
  alone is weak for math.
- **"Try a similar problem."** After a miss, this button inserts a fresh
  problem of the same skill (new numbers, the same lesson or topic) as the
  next problem. It counts like any other problem and is recorded with its
  own reference, so a miss joins the review queue.
- **Hints:** "Show hint" now says it doesn't change your score
  (judgment 7).

**P8. Rewards: opt-in and tied to learning.** One checkbox on
`/progress`, off by default.
- **Review streak:** consecutive days with a *review or mixed review*.
  Starting tests doesn't count, so the streak can't be farmed with easy
  repeats.
- **Milestones** are earned only by level-ups: First Proficient, First
  Mastered, Five and Twenty Mastered, and Topic Mastered (every lesson of a
  topic, at least 3).
- Newly earned milestones and the streak appear on the results screen.
- No leaderboards and no points.

## Status: P1–P4 implemented

A second, narrower round of research fixed the parameters. Choices that
are our own are marked as such.

**P1. Review queue** (`lib/learning.ts`, `/review`)
- Every problem missed in an untimed test is queued.
- **Ladder: 1 → 3 → 7 → 16 → 35 days.** A right answer at the last step
  retires the problem; a miss goes back to step 1. This follows the classic
  Leitner system and Anki's default reset after a lapse
  ([Leitner](https://en.wikipedia.org/wiki/Leitner_system),
  [Anki deck options](https://docs.ankiweb.net/deck-options.html)). The
  gaps are our choice. They roughly follow Cepeda et al. 2008, which put the
  best gap at about 20–40% of the retention interval for a one-week horizon,
  shrinking for longer ones ([PubMed](https://pubmed.ncbi.nlm.nih.gov/19076480/)).
- **Coming back late is not penalised.** The next gap is at least twice
  the time that actually passed, capped at 60 days. Anki adds lateness to
  the next interval in the same way
  ([Anki FAQ](https://docs.ankiweb.net/faqs/what-spaced-repetition-algorithm)).
- **Sessions:**
  - at most 15 problems, and at most 3 of one skill;
  - the most overdue first, measured relative to its gap;
  - interleaved across skills.

  The caps are our choice. Interleaving follows Rohrer's RCT. Extra problems
  of one skill in the same session ("overlearning") gave no retention
  benefit ([Rohrer & Taylor](https://digitalcommons.usf.edu/psy_facpub/1770/)).
- **Where it shows up:** a home-page strip, a due-count badge in the
  navigation, and a note on the results screen ("N missed problems come back
  tomorrow").

**P2. Mixed review**
- `/review?mode=mixed` serves 2 fresh problems from each of several
  practised skills, interleaved:
  - skills still to master come first;
  - then mastered ones, as a retention check;
  - optionally limited to one category.
- This mirrors Khan Academy's Mastery Challenges: 6 questions, 2 per
  skill; both right moves a skill up, both wrong moves it down
  ([Khan help](https://support.khanacademy.org/hc/en-us/articles/360037494231-What-are-Mastery-Challenges)).
- **Calculus and HSM** gained "Any kind (all topics mixed)", appended at
  the end of the kind list so old links keep their meaning.
- **Grade 3** "All lessons mixed" now tags every problem with its lesson.

**P3. Mastery levels.** One level per skill (a suite kind, a Grade 3
lesson, or the whole test). Khan Academy's rules, adapted
([Khan help](https://support.khanacademy.org/hc/en-us/articles/115002552631)):

| Situation | New level |
|---|---|
| Test of one skill, all right | Proficient |
| Test of one skill, 70–99% | Familiar |
| Test of one skill, below 70% | Attempted (Mastered drops to Familiar) |
| Mixed or review run, all of a skill right | one level up |
| Mixed or review run, all of a skill missed | one level down |

- **Mastered** needs all right in a mixed or review run, on a later day
  than the skill became Proficient.
- A level changes only when the run had at least 2 problems of that skill.
- Levels never decay with time; due problems are shown separately instead.
  The agent found no verified case of Khan or IXL lowering levels over time.
- **Where levels show up:**
  - per-skill segments on home cards, replacing the permanent "✓ ≥80%";
  - level changes on the results screen;
  - a "Your levels" panel with Practise links on each test's setup page;
  - a Skills section on `/progress`.
- **Backups:** "Back up" downloads results plus the review queue and
  levels, and "Restore" merges them.

**P4. Phone keypads** (`lib/keys.ts`, `components/SymbolBar.tsx`)
- **Why it's needed.** On iOS, no numeric keypad has minus, `/`, space or
  `:` ([WebKit bug 193825](https://bugs.webkit.org/show_bug.cgi?id=193825),
  [MDN inputmode](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inputmode)).
  `inputmode="tel"` isn't a fix: it adds `+ * #` but still no `/` or `-`
  ([CSS-Tricks](https://css-tricks.com/everything-you-ever-wanted-to-know-about-inputmode/)).
- **The fix.** Touch screens (`any-pointer: coarse`) get a row of 44 px
  symbol keys under typed answers (Apple HIG; WCAG 2.5.8 asks for 24 px).
  - Pressing a key inserts at the caret without taking focus, so the phone
    keyboard stays up.
  - Keys depend only on the answer *type*, never its value, so the keypad
    can't give anything away:
    - numeric answers get `− / space .`, plus `:` for times;
    - text answers get the symbols their placeholder's example uses;
    - a minus always goes with a fraction bar.
- **Decimal commas.** A lone decimal comma, as some locales' decimal keys
  type it, is now read as a decimal point: "2,5" was graded as 25. Commas
  still group thousands ("1,000").
- **Not done.** A full on-screen keypad for Grade 3 with
  `inputmode="none"` (the Khan/Zearn pattern) and MathLive remain options.
  Khan's own users report that template keypads cause their own entry
  problems ([Khan community](https://support.khanacademy.org/hc/hy/community/posts/360075600672-Space-Bar)).

---

This note compares saab.org's rewrite (https://saab-weld.vercel.app) with
what learning-science research and the leading practice sites suggest. Each
recommendation is labelled with how strong its support is:

- **Evidence**: a claim checked against the primary source by three
  independent adversarial reviewers, of whom at least two had to fail to
  refute it. Every claim below passed 3-0 unless noted.
- **Code**: a fact read directly from this repository.
- **Judgment**: a design opinion with no verified source behind it. Treat it
  as a proposal.

Scope of the research: about 100 research agents searched and fetched
sources, then put each claim to the three-reviewer vote above. Verified
claims came out on spacing, interleaving, testing, feedback, gamification,
Khan Academy's mastery model, MathJax accessibility and mobile math input.
**No claim survived** about the specific UX of IXL, DeltaMath, Desmos,
Zearn, Prodigy, Brilliant, Mathigon, Quizlet, SplashLearn or Math
Playground. None survived about test anxiety, the order of hints and worked
examples, or catalog navigation. Anything said on those topics below is
judgment.

---

## Where the site stands

**Strengths to keep:**
- Seeded, shareable, reproducible tests.
- Instant grading, plus a hint and a worked solution on every problem.
- Review of missed problems.
- Partial credit.
- Keyboard play (A–E, Enter).
- No login and no tracking.
- Self-hosted MathJax under a strict CSP.
- Dark mode.

**In progress, uncommitted in the working tree when this note was written:**
- a distraction-free focus mode while a test is running;
- a hide-timer toggle;
- striking out answer choices;
- a drawing scratchpad (`components/Scratchpad.tsx`).

These match common exam-tool features, and this note does not repeat them.

**Gaps, in summary.** The site is good at running one test. It does
almost nothing about what happens across tests:
- **Review happens straight away.** "Redo missed" runs at the end of the
  test you just took, while the solution is still on screen. Nothing brings
  an item back on a later day.
- **Practice is one topic at a time.** Every Grade 3 topic test mixes the
  lessons of a single topic, and no test mixes problems from several
  topics.
- **"Mastered" never expires.** On the home page and on `/progress`, a test
  counts as mastered once your best score is at least 80%, and it stays that
  way forever (`app/page.tsx`, `app/progress/page.tsx`).
- **Progress has no per-problem detail.** `lib/progress.ts` stores one row
  per run (suite, score, seed, options). It doesn't record which problems,
  or which lessons, were missed.

---

## Recommendations, prioritized

### P1. A "Review due" queue: missed problems come back on a later day
**Evidence (high confidence).**
- Spacing retrieval out beats doing it all at once: g = 0.74 across 29
  studies ([Latimier, Peyre & Ramus 2021, *Educ. Psych. Review*](https://link.springer.com/10.1007/s10648-020-09572-8)).
- For math specifically the effect is smaller but robust: g = 0.28 overall,
  and g = 0.24 in course settings ([Murray, Horner & Göbel 2025](https://eprints.whiterose.ac.uk/id/eprint/229807)).
- Simple fixed intervals are fine. The evidence doesn't single out an
  optimal schedule, so a complex scheduler isn't justified.

**What to build:**
1. **Store each missed problem.** When a run is saved, also save one small
   record per missed problem in localStorage:
   - test id, option string, seed, and the problem's index (or its
     source/template id, since problems are deterministic per seed);
   - plus `due = now + 1 day`.
   Problems answered correctly after a review get `due` pushed out (for
   example 1 → 3 → 7 days). Missed ones reset to 1 day.
2. **Show a Review card.** Put it on the home page above the catalog and on
   `/progress`, reading "Review · 12 problems due". It starts a run built
   from those records.
3. **Generate the review run.** It needs a small generator that rebuilds
   problems by (test, opts, seed, index). The `lib/suite.ts` sources already
   regenerate a template deterministically, so `Source.make(r, k, mode)`
   with the stored `k` is the natural hook.
4. **Keep "Redo missed" as it is.** It is immediate error correction. The
   queue is the spaced part.

### P2. Mixed review across topics
**Evidence (medium: one strong RCT).**
- In a cluster RCT with 787 Grade 7 students, interleaved practice beat
  blocked practice on a delayed test, 62% vs 38% (an improvement index of
  +31). The study meets What Works Clearinghouse standards without
  reservations ([Rohrer et al. 2020, WWC review](https://ies.ed.gov/ncee/wwc/Study/88770)).
- Caveats: it is a single study, and the test was written by the authors.

**What to build:**
- **A Grade 3 mixed-review test.** Draw problems from *the topics the
  student has already practised*, taken from progress, or from topics the
  student ticks.
- **Other suites.** MATHCOUNTS and the elementary (forab) suite already have
  an "Any kind" option. Label it as the recommended choice for review, and
  add the same option to calculus and HSM, whose kinds are currently one
  topic each. Append that option at the end of the kind list, so the
  original kind lists keep their parity and old links keep their meaning
  (see AGENTS.md).
- **Cost.** The earlier `grade3-review` suite was removed in 13b8011 as
  clutter. A mixed review fed by progress data is a different feature: it
  doesn't add catalog clutter, and it needs little new code (`suite()` with
  `union` over the chosen topics).

### P3. Mastery levels that can go up and down
**Evidence (medium: from Khan Academy's own help documentation).**
Khan Academy's current model has five levels ([Khan Academy help](https://support.khanacademy.org/hc/en-us/articles/5548760867853)):

| Level | How it is earned |
|---|---|
| Attempted | under 70% on an exercise |
| Familiar | 70–99% |
| Proficient | 100% |
| Mastered | Proficient, plus correct answers on a *later mixed* assessment |

Misses move a skill *down*: Mastered drops to Proficient, and Proficient
drops to Familiar.

**What to build:**
- **Compute a level per lesson.** For Grade 3 this means per `Lesson`, with
  a fallback per test kind elsewhere. It is computed client-side from the
  per-problem records in P1.
- **Earning "Mastered".** It comes only from review-queue or mixed-review
  runs (P1/P2), so mastery means *retained*.
- **Replace the ✓ ≥80% badge.** The current badge is a best-ever score,
  which never decays and overstates what the student knows now.
- **On the topic page,** show the per-lesson levels as a row of small
  segments. That tells the student which lesson to pick next.

### P4. Typed answers on phones: fix the keyboard
**Code + Evidence (medium).**
- **The bug.** `components/Runner.tsx` sets `inputMode="decimal"` on
  ordinary typed answers and on the multi-field form, yet the placeholder
  invites `3/4` and `1 1/2`. Per [MDN](https://developer.mozilla.org/docs/Web/HTML/Reference/Global_attributes/inputmode),
  decimal and numeric keypads lack `/`, `^` and space, and devices "may or
  may not show a minus key" (iOS doesn't).
- **The result.** On an iPhone, a student can't type a negative number or a
  fraction without switching keyboards, and the decimal pad often has no
  switch at all.

**What to build:**
- **Choose `inputMode` per problem.** Add a `Problem.keypad` hint
  (`"digits" | "signed" | "fraction" | "expression"`).
  - Use `numeric` only when answers are non-negative integers. Most Grade 3
    problems qualify, and the big digit pad is best for children.
  - Use `text` otherwise.
- **A small symbol bar under the input on touch devices.** Buttons for
  `−  /  ^  (  )  space` insert at the cursor. It costs a few lines, has no
  dependency and works under the CSP.
- **Optional, later: [MathLive](https://github.com/arnog/mathlive)'s
  `<math-field>`** (MIT licence, with a mobile virtual keyboard) for
  calculus and polynomial answers.
  - Costs: it outputs LaTeX or MathJSON, which would need converting into
    the `lib/grade.ts` / `lib/poly.ts` input formats, and its fonts would
    need self-hosting.
  - Its screen-reader claims are the vendor's own (verified 2-1).
  - Measure whether it beats the symbol bar before adopting it.

### P5. Turn math speech back on for screen readers
**Code + Evidence (high).**
- **What the code does.** `components/MathText.tsx` turns off MathJax 4's
  speech, braille, enrichment, explorer and menu, and relies on hidden
  assistive MathML. The reason: the speech engine runs in a `blob:` Web
  Worker, which the CSP blocks. `scripts/copy-mathjax.mjs` also leaves the
  speech engine (`sre`) out.
- **Why it matters.** MathJax's docs say v4 generates speech for every
  expression and exposes it as `aria-label` / `aria-braillelabel`, so screen
  readers can read math whatever their MathML support. They also say the
  hidden-MathML approach used earlier sometimes made screen readers skip
  math when reading a whole page ([MathJax 4 accessibility](https://docs.mathjax.org/en/v4.1/basic/accessibility.html),
  [what's new in 4.0: explorer](https://docs.mathjax.org/en/v4.0/upgrading/whats-new-4.0/explorer.html)).

**What to build (pick one, then test with NVDA and VoiceOver):**
- **(a) Run the worker from a file.** Self-host the SRE worker as a file
  under `/mathjax/sre/` and configure MathJax to load it from that URL
  instead of a blob. Add `worker-src 'self'` to the CSP, which keeps
  `'self'`-only semantics.
- **(b) Precompute speech at build time.** Generate the strings in
  `import-banks.py` or a node script and emit them as `aria-label`. This
  works for imported banks only. Generated problems would still need (a).

Measure the added page weight and typesetting time. The SRE locale files
are large, so load them lazily on first use.

### P6. A summary page for parents and teachers (no accounts)
**Evidence (medium, indirect).**
- In a randomized trial with 2,850 seventh graders, ASSISTments (timely
  feedback and hints, plus organized teacher reports) raised end-of-year
  standardized math scores by about +9 percentile points (WWC)
  ([Roschelle et al. 2016, *AERA Open*](https://doaj.org/article/dc037532ddfe4002a568a5f14411e4f1)).
- The trial tested the whole package, so the report's own contribution
  isn't isolated.

**What to build:** a printable "Progress report" view of `/progress`, with
a print stylesheet. It would show:
- each topic with its lesson mastery levels (P3);
- the problems currently due (P1);
- recent sessions;
- the date range covered.

Two ways to share it without a server:
- **Print or PDF**, through the browser.
- **A compact share link**: the summary encoded in the URL fragment, which
  is never sent to the server.

The existing Export/Import JSON already covers moving progress between
devices. Label it "Back up / restore" so parents find it.

### P7. Keep worked solutions central, and don't oversell testing
**Evidence (medium).**
- For math, the advantage of self-testing over restudying is weak:
  g = 0.18, with a 95% CI that crosses zero
  ([Murray et al. 2025](https://eprints.whiterose.ac.uk/id/eprint/229807)).
- That means "inconclusive for math", not "doesn't work".

**Implication:** the current design is right to show the worked solution
after every answer, right or wrong. Don't hide solutions behind a score, and
don't drop them to make tests faster. Small judgment-level improvements:
- After a wrong answer, show the hint first and offer the full solution
  below it, collapsed into a "Show full solution" disclosure, for problems
  that have both.
- Make "Try a similar problem" a one-click action after a miss. It would
  generate the same source with a new seed.

### P8. Rewards, if any: optional, small, and tied to learning
**Evidence (medium).**
- Gamification's effects are small: intrinsic motivation g = 0.257,
  perceived competence g = 0.277 ([Li, Hew & Du 2024](https://link.springer.com/article/10.1007/s11423-023-10337-7)).
- Cognitive outcomes g = .49, which was the only effect that held in the
  rigorous studies ([Sailer & Homner 2020](https://link.springer.com/article/10.1007/s10648-019-09498-w)).
- A qualitative study of Duolingo found users "farming" points by repeating
  easy lessons. Its authors recommend gamification that is optional,
  weighted by difficulty, and aimed at learning rather than behaviour
  ([Hadi Mogavi et al. 2022](https://arxiv.org/pdf/2203.16175)).

**What to build:**
- **Make any streak opt-in.** It would count "days with a review done" from
  P1, not "tests started".
- **Tie badges to level-ups**, such as the first time a lesson reaches
  Mastered. Never award them for volume.
- **Skip leaderboards.** There are no accounts, and the evidence gives no
  reason to add them.

---

## Judgment-level suggestions (no verified evidence)

These come from reading the code and from general UX practice. They are
cheap, but unvalidated.

1. **Make the start of a session clearer.** On the home page, put a
   "Continue" row above the categories: the last test, review due (P1), and
   the next suggested lesson (P3). It replaces the current 3-chip "Recent"
   strip.
2. **Add a grade or level filter.** About 90 tests run from Grade 3 to
   actuarial exams. The category tabs mix subjects and levels, so a "Level"
   facet (Elementary, Middle, High school, College, Professional) would
   shorten the search for a parent.
3. **Guard "Finish now".** It sits next to "Check answer" and ends the run
   immediately. Ask for confirmation when more than one problem is
   unanswered, or move it into the exit menu.
4. **Break down results by lesson.** For multi-lesson tests, add "3/4 Equal
   parts · 1/3 Comparing fractions …" under the score ring, linking each
   lesson to its practice. The problem's source already knows its lesson.
5. **Make timed mode optional where it isn't the point.** Untimed is already
   the default outside the timed drills. In the timed drills, the hide-timer
   toggle in progress is the right direction. Consider also a "practice,
   untimed" variant of each timed drill. No anxiety research was verified
   in this round, so this rests on judgment.
6. **Children's affordances on Grade 3 pages.** Use larger tap targets for
   choices, keep `numeric` keypads (P4), and consider read-aloud of the
   prompt with the browser's built-in `speechSynthesis`. That works under
   the CSP, needs no network, and is separate from MathJax speech (P5).
7. **Explain "Hint".** Hints are free and not recorded. Either say so ("Hints
   don't affect your score"), or record hint use and show it in results.
   Being transparent matters more than which of the two is chosen.

---

## Suggested order of work

| # | Item | Size | Depends on |
|---|---|---|---|
| 1 | P4 keypad / symbol bar | S | – |
| 2 | Per-problem miss records in `lib/progress.ts` (schema v2, migrate v1) | S | – |
| 3 | P1 Review-due queue and home card | M | 2 |
| 4 | P2 mixed review from practised topics | S–M | 2 |
| 5 | P3 lesson mastery levels (+ results breakdown, judgment 4) | M | 2, 3 |
| 6 | P6 printable report, relabel backup/restore | S | 5 |
| 7 | P5 MathJax speech under the CSP | M | – (independent; needs AT testing) |
| 8 | P8 optional streak / level-up badges | S | 3, 5 |

Each step should keep the existing quality gates:
- `npm test` covers every option combination and many seeds, so the review
  generator needs a determinism test like `checkChapter`.
- A browser sweep on the touched tests.
- No change to the CSP beyond `worker-src 'self'` (P5a).

## Open questions

- Can MathJax 4's speech worker run from a self-hosted file under the CSP?
  What does it cost in bytes and typesetting latency?
- What review intervals and mastery thresholds suit a no-account site,
  where people clear storage and switch devices?
- On phones, does a symbol bar beat MathLive for completion and error
  rates? This is worth a small A/B test on the calculus and HSM typed modes.
- What do IXL, DeltaMath, Zearn, Brilliant and SplashLearn actually do about
  hint sequencing, timed-mode framing and anxiety? This round found no
  verifiable answers, so it needs a focused follow-up, for example a
  hands-on review of each product's flows.

## Sources

- Latimier, Peyre & Ramus (2021). A meta-analytic review of the benefit of spacing out retrieval practice episodes on retention. *Educational Psychology Review*. https://link.springer.com/10.1007/s10648-020-09572-8
- Murray, Horner & Göbel (2025). Spacing, testing and interleaving in mathematics learning: a meta-analysis. https://eprints.whiterose.ac.uk/id/eprint/229807
- Rohrer, Dedrick, Hartwig & Cheung (2020). A randomized controlled trial of interleaved mathematics practice. WWC review: https://ies.ed.gov/ncee/wwc/Study/88770
- Khan Academy Help Center: mastery levels. https://support.khanacademy.org/hc/en-us/articles/5548760867853
- Roschelle, Feng, Murphy & Mason (2016). Online mathematics homework increases student achievement. *AERA Open*. https://doaj.org/article/dc037532ddfe4002a568a5f14411e4f1
- MathJax 4.1 docs: accessibility. https://docs.mathjax.org/en/v4.1/basic/accessibility.html
- MathJax 4.0 docs: the explorer. https://docs.mathjax.org/en/v4.0/upgrading/whats-new-4.0/explorer.html
- MDN: `inputmode`. https://developer.mozilla.org/docs/Web/HTML/Reference/Global_attributes/inputmode
- MathLive. https://github.com/arnog/mathlive
- Li, Hew & Du (2024). Gamification and intrinsic motivation: a meta-analysis. *ETR&D*. https://link.springer.com/article/10.1007/s11423-023-10337-7
- Sailer & Homner (2020). The gamification of learning: a meta-analysis. *Educational Psychology Review*. https://link.springer.com/article/10.1007/s10648-019-09498-w
- Hadi Mogavi et al. (2022). When gamification spoils your learning: a qualitative case study of gamification misuse in a language-learning app. ACM L@S. https://arxiv.org/pdf/2203.16175
