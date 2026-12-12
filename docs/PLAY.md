# Daily practice (`/play`)

A child presses one button and the site picks about ten problems. It was modelled on the
MathWizard Pets app (one-button sessions, a starting quiz, hint before answer, missed problems
coming back, a pet collection) and built on the tests that were already here: first the Grade 3
track, then an Elementary track (see "Tracks"). The owner
chose the "stars and pets" direction on 11 December 2026, as a trial: see "Turning it off" below.

It deliberately departs from docs/UX_RESEARCH.md §5.2 in one way: there are pets. They are tied
to the one reward that section allows (level-ups): a pet hatches when a lesson is Mastered and
for no other reason. There are no coins, no shop, no streak to lose, and pets are never taken away.

## What it adds, and what it reuses

| | |
|---|---|
| Problems | The Grade 3 suites' own generators (`TESTS[t].gen`), seeded as everywhere else. Nothing new is written. |
| Levels | `lib/learning.ts` `recordRun`, unchanged. A star is a level drawn differently: Familiar 1, Proficient 2, Mastered 3. Progress made in `/play` shows on the Progress page and in the ordinary tests, and the other way round. |
| Review | The same queue (1, 3, 7, 16, 35 days). Due Grade 3 problems are part of each session. |
| New | Choosing the session (`planSession`), the starting quiz, a missed problem returning in the same session, the number pad, read aloud, the skill map, pets, the grown-ups page. |

## Tracks

A track is an ordered list of lessons over tests that already exist; a lesson is a test plus the
options that practise just one of its skills. Tracks are configuration in `lib/play.ts`
(`makeTrack`): topics (one test each), the worlds that group them on the map, and a tip per topic.
The child picks the track on the home page (`/play?track=<id>` opens one); levels, pets and the
starting quiz are kept per lesson or per track, so switching loses nothing.

| Track | Lessons | From |
|---|---|---|
| Grade 3 | 78 | every lesson of the 18 Grade 3 suites (`lib/tests/grade3/meta.json`) |
| Elementary | 33 | Place Value; Word Problems (3); Long Division (3); Fractions of a Picture, Equivalent Fractions, Comparing Fractions, Mixed and Whole Fractions (3); Reading a Clock (3), Converting Time (2), Adding and Subtracting Time (5), Elapsed Time; Measurement (2); Shapes (3), Angles and Lines, Area and Perimeter; Multiples and Factors, Prime Numbers |

To add a test to a track it must be untimed and give new numbers for the same kind of problem:
a suite does through `variant`; a plain generator is asked for the same place in a new set. A
test without kinds is one lesson whose problems carry no skill label, exactly as its own page
records it. A hand-written drill whose "Kind" option lists different skills tags each problem
with its kind (`byKind` in `lib/tests/elementary/common.ts`), so each kind is a lesson with its
own level. `tests/play.test.ts` checks every lesson against the registry (options, skill labels,
new-number versions); `scripts/play-check.mjs` plays every one.

Every Elementary lesson has a hint for a first miss. The ones the original drills lacked were
written for this site in `lib/tests/elementary/banked.ts`. The imported problems' English is
corrected in the importer (`ELEMENTARY_WORDING` in `scripts/import-banks.py`), and their most
used pictures (rulers, time lines, unit-square shapes, labelled rectangles) are redrawn as SVG by
`lib/bankpics.ts`; see AGENTS.md "Bank pictures".

Still outside the Elementary track: Fruit Addition and Fraction Attack (no hints), the timed
ArithmAttack, the two fill-in tables, and the big mixed Elementary suite.

## A session (`lib/play.ts` `planSession`)

About 10 problems (6 or 15 by setting), filled in this order:

1. **One new lesson**: the first lesson not yet Familiar, 4 to 6 problems. Recorded as a test of
   that lesson, so the usual rule sets its level (70% Familiar, all right Proficient).
2. **Review**: up to 3 due problems from the review queue.
3. **Confirm**: up to 2 Familiar lessons, 2 problems each (both right: Proficient).
4. **Prove**: up to 4 Proficient lessons, 1 problem each. Three right, on two days, is Mastered.
5. A second new lesson if there is still room for 4 problems.

"Challenge" lessons are never chosen automatically; they are on the map. A grown-up can name the
topic the class is on, and its lessons are taken first.

In a session a first miss gets a hint and a second try (half credit, as in the Runner); a second
miss shows the answer and the worked solution, and the same kind of problem comes back three
questions later with new numbers (at most three per session). Those returns are practice only:
they are never recorded. A session stopped with fewer than half its problems answered changes
the review queue but no level.

## The starting quiz

Each world of the track is a strand of topics. A topic is asked through two of its lessons (the middle
one and the last; a one-lesson topic is asked twice). Both right: the topic's lessons start at Familiar, and the strand goes on. A
miss or "I don't know yet" ends the strand. It never lowers a level, and practice still confirms
each placed lesson with two problems before it can be Proficient.

## Files

```
lib/features.ts          PLAY: the switch
lib/play.ts              tracks (lessons, worlds, tips), planSession, recordSession, the quiz, pets, storage (pure; tests/play.test.ts)
lib/play-gen.ts          the session's problems, built from the registry
components/play/         PlayApp (home, map, pets, grown-ups, results), Session (+ Quiz), ProblemCard, Pet (SVG drawings)
app/play/                page.tsx, play.css (everything scoped under .play, classes named pl*)
scripts/play-check.mjs   headless-Chrome check: plays sessions, the quiz and every lesson, and compares what was saved
```

It touches existing files in three places only: the home page's Grade 3 panel links to it
(`app/page.tsx`, on the Grade 3 and Elementary levels), the Progress page's backup, restore and "Clear progress" include its record
(`app/progress/page.tsx`), and this document is listed in AGENTS.md.

Storage: levels and the review queue are in `saab-learning-v1` like every other test. Its own
key, `saab-play-v1`, holds only the child's name, pets, the days practised and the settings.
Each new lesson's problems are also saved as a result of that lesson's test (the same seed gives
the same problems there), and the rest as a "Mixed review" result.

## Checking it

```bash
npm test                       # tests/play.test.ts among the rest
npm run build && npm run serve:static &
node scripts/play-check.mjs http://172.18.0.1:3100 /tmp/play-shots   # QUICK=1 skips the every-lesson pass
```

## Turning it off

From least to most:

1. **On one device**: Grown-ups → "Turn daily practice off on this device". The home page stops
   offering it there. Nothing is erased.
2. **For everyone**: set `PLAY = false` in `lib/features.ts` and deploy. The home page link goes
   and `/play` says it is not available. No saved progress is affected: the levels it set are
   ordinary levels.
3. **Remove the code**: revert the commit that added it, or delete `lib/play.ts`,
   `lib/play-gen.ts`, `lib/features.ts`, `components/play/`, `app/play/`, `tests/play.test.ts`,
   `scripts/play-check.mjs` and this file, and take the marked lines out of `app/page.tsx` and
   `app/progress/page.tsx`. A leftover `saab-play-v1` key in a browser is harmless.

## Not done

- Problems are not tagged easy / core / stretch, so sessions do not get harder within a lesson.
- One try-at-home tip per topic (18), not per lesson.
- A session closed mid-way (tab closed, not the Stop button) is not saved.
- The timed speed round is only a link to ArithmAttack from the multiplication-table lessons.
