# UX research for saab.org

*December 2026. Two independent research passes, merged:*

- **Pass A** — this repo's deep-research workflow (fan-out search, three-vote
  adversarial verification of each claim) plus follow-up research on review
  scheduling and mobile math input. Its eight recommendations, **A1–A8**,
  are implemented; evidence and implementation notes are in **Appendix A**.
- **Pass B** — another model's five-area synthesis: (A) Khan / IXL /
  Brilliant / Desmos, (B) peer drill and test sites, (C) interaction design,
  (D) a first-person headless-Chrome audit of this site, (E) learning
  science. Its open roadmap uses **P0-n / P1-n / P2-n** (§1–§6 below).
  Where it audited the site, later fixes are marked *Status (Dec 2026)*.

Read §0 first: what is done, and where the two passes disagree.

## 0) Where things stand

**Implemented (Pass A, A1–A8):** spaced review queue (1/3/7/16/35 days),
mixed review and "Any kind (all topics mixed)", Khan-style skill levels that
rise and fall, phone symbol keys by answer type, MathJax speech and braille
labels under the CSP, printable/shareable progress report, "Try a similar
problem", opt-in review streak and level-up milestones.

**Implemented (layout and polish pass, commit 2799168 and after):**
- Home page rebuilt around "What are you studying?" level tiles
  (`lib/levels.ts`) with compact lists by subject, replacing 92 equal cards
  under the original site's category names; phone nav fits.
- From a headless-Chrome sweep of every test at 390 px and 1280 px
  (setup, question, feedback) and a screenshot review of all 92:
  - math in the Fira (sans-serif) font to match the text; wide display
    formulas line-break instead of overflowing; fractions in answer choices
    and prompts at full size;
  - small legacy GIF figures enlarged, wide number-line strips kept legible
    (they scroll on phones), navy graph tiles lightened in the light theme;
  - feedback no longer repeats the answer ("Correct: X"), image answers
    point to the green choice, double periods after "in." removed;
  - plain "Your answer" placeholder, symbol keys only where an answer type
    needs them, "A–C" keyboard hints that match the choices, square
    checkboxes for select-all, two-line titles in the phone exam bar;
  - importer typo fixes ("minutes form 2:30", "right angles", German
    "oder"/"und" in the maths-online set definitions);
  - the audit's F1 (silent Check), F12 and F13 (below).

**Where the passes disagreed — resolved (all adopted, Dec 2026):**

| Topic | Pass A (was) | Now (Pass B's recommendation, implemented) |
|---|---|---|
| What review re-serves | the identical missed problem at every step | step 0 (next day): the identical problem; from step 1: the same template with new numbers (`TestDef.variant`, `Problem.slot`), labelled "same kind of problem, new numbers". Fact recall (vocabulary, DMV, maths-online items: `TestDef.recall`) still asks the same item |
| Minimum items before a level moves | 2 per skill per run | a test of one skill sets the level only with ≥4 of its problems (`MIN_TEST`); mixed/review runs move a skill with ≥2 (`MIN_MIXED`), up to Proficient at most |
| Mastered | all right in a mixed run on a later day | while Proficient, 3 right answers in reviews or mixed reviews on ≥2 days (`MASTER_RIGHT`, `MASTER_DAYS`); a miss there restarts the count; progress shown as "2 more right in reviews for Mastered" |
| A weak single-skill test | Mastered dropped to Familiar | one level down at most |
| Streak | opt-in, strict | opt-in; every 7 days in a row earns a freeze (max 1) that covers one missed day |
| Worksheets in the top nav | removed to fit phones | restored; five links fit a 360 px phone |

Pass B's P0-5 also proposed a second, fresh same-skill probe before an item
advances; not adopted (the variant from step 1 already tests the skill
rather than the remembered answer).

Both passes agree on what **not** to do (§5): no leaderboards or XP, no
live losable score, no accounts or paywalls, no video library, keys by
answer type only, keep MathJax for speech, keep immediate worked solutions
as the default.

---

## 1) Executive summary (top 5 moves)

saab.org's core loop is already stronger than most free peers: 2 clicks from home to first problem, <0.4 s to prompt locally, focus-mode runner with instant worked solutions, honest spaced review, no account/paywall (Area D "Works well"). The five moves below are ordered by *harm removed + learning gained per line of code*. Together they answer one sentence: **stop tricking learners, teach before testing, test the skill (not the remembered answer), offer a real exam mode, and end every run with one prescribed next step.**

**1. Fix the trust-breakers (dead buttons, destructive exits, silent data loss).** Tapping **Check answer** with an empty input does *nothing* (F1); **Finish now** sits next to Check on every screen and one tap saves a 0% partial run (F2); Exit/refresh discard all answers with no resume (F2); worksheet submit locks a sheet with 6/10 blank and never warns (F4). Add inline status nudges, move/confirm Finish, don't save (or label) partial runs, persist in-progress runs, warn on blanks. Pair with the typed-answer twin fix: **live rendered echo + "cannot read it" ≠ "wrong value"** (C2) so a formatting slip never costs a try. *Why first:* a stuck child's first tap currently looks broken; every other improvement is invisible behind that.

**2. Make review test the skill, not memory of the answer — and make "Mastered" mean something.** Review currently re-serves the *identical* (seed, numbers, choices) item at all five ladder steps, so learners can pass by remembering "B / 7/4" (Area E). Keep step 0 (1 day) identical for error correction; from step ≥1 serve an **isomorphic variant** (new seed, same template, new numbers, labelled "same kind, new numbers"), plus a fresh same-skill second probe before advancing (Khan spiral / Brilliant luck-vs-slip). Raise `MIN_ITEMS` 2→4 and require **Mastered = ≥3 correct variants on ≥2 days**, with legible copy ("2 more right, on another day"). This exploits saab.org's unique asset — seeded generators — and needs only `Problem.template`.

**3. Teach before testing: step-ladder hints + generated worked example + revise-on-first-wrong.** saab.org cold-starts every test with zero teaching, one all-or-nothing hint string, and (except factor drill) one-shot locking that reveals the answer. Adopt the convergent Khan/IXL/Brilliant trio: (a) `Problem.hint?: string` → `steps?: string[]` (Hint 1 = strategy/first step only … last = existing `solution`, so old generators keep working), record deepest hint used; (b) one **unscored worked example at run start** generated from the same `gen(seed)` (IXL "Learn with an example" — near-zero content cost because `gen()` exists), gated by level and faded to a completion problem (`Problem.fields[]` already supports it); (c) generalise `tries/onWrong` so **first wrong = revise with a step hint, second wrong = reveal** (Brilliant revise loop).

**4. Add a real Exam mode (the #1 peer-expectation gap).** Every exam-adjacent peer (Bluebook SAT, SOA sample, DMV simulator) offers two flows — practice (instant feedback) *and* exam (deferred feedback, skip/flag/jump). saab.org offers only the first: no skip, flag, back, or navigator. Add a **Practice vs Exam toggle** on setup: Exam = no per-question feedback, **flag/skip/question-navigator grid** (answered/unanswered/flagged), optional time budget, review-before-submit. Pair with **pass-mark framing** (DMV/actuarial: "36 questions — need 30 to pass", running "need X more", PASS/FAIL banner) — a generic "Well done 72%" ring actively misleads DMV users for whom 72% is a fail.

**5. End every run with meaning + one prescribed next action — and make any test printable.** Replace the neutral New/Same/Redo buttons with the peer results stack: headline → pass/diagnostic meaning → **by-skill % table** (`Problem.skill` already exists) → every-question review → **one prescribed next step** ("Weakest: Integration by parts (40%) — Practise 10"; PrepScholar proves learners pay $397 for exactly this). On setup+results add **Print (Student) / Print with key (Teacher) + Version B (new numbers) + spacing** for *any* seeded test, not just arithmetic worksheets (Math-Drills/Kuta convention) — saab.org's seeded reproducibility is ideal for it and teachers are the largest worksheet-peer audience.

Everything else (mobile sticky Check, contrast, graph manipulation, diagnostics, MATHCOUNTS ladder, exam-date spacing) is prioritised in §4. §5 is equally important: it lists the popular patterns the evidence says **not** to copy (IXL punitive live score, XP/Leagues, structured editor everywhere, Desmos no-progress model, FSRS complexity).

---

## 2) What the best sites do (named patterns + source URLs)

### 2.1 Mastery, session grain, and spiral review (Khan Academy)

- **Discrete mastery levels, moved between activities.** Attempted <70% on an exercise, Familiar 70–99%, Proficient 100%, Mastered = already Proficient + correct on a mixed-skill assessment; misses on mixed assessments move levels *down one step* (Mastered→Proficient, Proficient→Familiar). Source: [How do Khan Academy's Mastery levels work](https://support.khanacademy.org/hc/en-us/articles/5548760867853--How-do-Khan-Academy-s-Mastery-levels-work). Course/Unit Mastery % (updated 2026) = % of skills currently at Proficient-or-Mastered, *not* points: [What are Course and Unit Mastery](https://support.khanacademy.org/hc/en-us/articles/115002552631-What-are-Course-and-Unit-Mastery). *Transfer:* saab.org already copies the thresholds; its later-day rule for Mastered is stricter/better for retention — keep. Consider softening the two-level drop on one weak single-skill test to Khan's one-step drop so one bad day doesn't erase two levels (Area A).
- **Tiny session grain.** Courses > Units > Lessons; practice exercises are only 4–7 questions, quizzes ≥5, unit tests ≥9, Course Challenge 30. Source: [What types of content can I assign](https://support.khanacademy.org/hc/en-us/articles/18564282990861-What-types-of-content-can-I-assign-to-my-students). *Why it works:* 100% = Proficient stays attainable and level-up feedback is frequent. saab.org defaults to 10 (offers 5–30) — make 5 the named "Mastery practice" default for single-kind runs.
- **Scarce, gated spiral (Mastery Challenges).** Unlocks only when ≥3 skills Familiar + ≥1 Proficient + >12 h since last challenge; exactly 6 questions (3 skills × 2, interleaved); both right = level up, both wrong = level down, split = no change; max 1 per 12 h. Sources: [What are Mastery Challenges](https://support.khanacademy.org/hc/en-us/articles/360037494231-What-are-Mastery-Challenges) — contradicted by [Mastery Challenges in course Mastery](https://support.khanacademy.org/hc/en-us/articles/360037127892-What-are-Mastery-Challenges-in-course-Mastery) ("not available in the reimagined experience"); treat the *mechanic* as transferable, availability as unresolved (§6). *Transfer:* frame mixed review with scarcity ("Your next mixed review unlocks tomorrow — it can move 3 skills up or down") via existing `nextDue()/dueLabel()` instead of an always-available link.
- **Step-ladder hints + non-answer tutor.** Exercise hints reveal *one solution step per click*, final hint gives the answer, beside a related worked example/video (secondary summary: [How to use Khan Academy](https://acemyhomework.com/blog/how-to-use-khan-academy) — Khan's help centre does not document hint scoring; see §6). Khanmigo is context-aware and deliberately does *not* give answers — prompts, guiding questions, step reasoning: [Working through content](https://www.khanacademy.org/khan-for-educators/k4e-us-demo/xb78db74671c953a7:get-to-know-khan-academy/xb78db74671c953a7:explore-the-student-experience/v/working-through-content). *Transfer:* `steps?: string[]` (Move 3).
- **Dosage caveat.** "30+ min/week associated with ~20% greater MAP gains" is correlational, not causal: [Khan Academy efficacy results, Nov 2024](https://blog.khanacademy.org/khan-academy-efficacy-results-november-2024/) (Area E).

### 2.2 Continuous adaptive score, worked example first, diagnostic (IXL)

- **SmartScore 0–100 (explicitly *not* a percentage).** Computed from correctness, difficulty, recency, consistency; 0–70 large gains/low penalties, 80 = proficiency goal, 90–100 "Challenge Zone" with rigorous questions, +1–2 gains and larger drops; correct → harder next, wrong → step-by-step walkthrough + easier next; always recoverable. Sources: [IXL SmartScore: the key to mastery-based learning](https://blog.ixl.com/2020/11/11/ixl-smartscore-the-key-to-mastery-based-learning/), [SmartScore Guide (PDF)](https://www.ixl.com/materials/SmartScore_Guide.pdf). *Anti-pattern evidence:* parents/reviewers consistently call Challenge-Zone drops after one typo stressful/repetitive (10+ questions to recover): [Common Sense Media review of IXL](https://www.commonsensemedia.org/website-reviews/ixl); IXL's own reassurance post (ribbons from 70, gold medal at 100): [How IXL helps kids bounce back from mistakes](https://blog.ixl.com/2021/04/20/how-ixl-helps-kids-bounce-back-from-mistakes/). *Transfer selectively:* show "progress to next level" visibility; never show a live score that goes down mid-run (§5).
- **"Learn with an example" before practice; no hint ladder.** One full sample problem walked through step-by-step sits at the *top* of every skill before starting; after a wrong answer IXL immediately gives correct answer + step-by-step explanation of *that* problem (no retry on same item); stuck learners get prerequisite-skill recommendations + lessons/videos. Sources: [IXL's instructional resources](https://blog.ixl.com/2021/10/21/ixls-instructional-resources-tools-to-empower-independent-learning/), [Helping students get themselves unstuck](https://blog.ixl.com/2020/07/23/helping-students-get-themselves-unstuck/). *Transfer:* generated unscored example (Move 3) + "Practise [prerequisite] first" links.
- **Diagnostic → Action Plan → Recommendations Wall.** Real-Time/Flex Diagnostic pinpoints an overall grade-level number (500 = ready for grade-5 skills) + per-strand levels in ~45 min, then lists exact next skills. Sources: [Common questions about the IXL Real-Time Diagnostic](https://blog.ixl.com/2021/01/28/common-questions-about-the-ixl-real-time-diagnostic/), [What is IXL's Diagnostic Action Plan](https://blog.ixl.com/2021/08/17/what-is-ixls-diagnostic-action-plan/). *Transfer (scaled):* 6–10-question "Find your level" sampler seeding initial levels instead of all-Not-started.

### 2.3 Problem-first manipulatives, revise-not-wrong, skill graph (Brilliant)

- **Inside the problem.** Move a point, drag a tangent and watch slope, rearrange pieces — visual model *before* formal notation, one manageable idea at a time, often a question *before* the procedure; interactives "respond while reasoning is still fresh, giving a chance to revise rather than simply marking the attempt wrong"; feedback answers Where am I going / How am I doing / What next (citing Hattie & Timperley, Freeman, Rohrer). Sources: [How Brilliant teaches math](https://brilliant.org/resources/choosing-brilliant/how-brilliant-teaches-math/), [How do I use interactives](https://brilliant.org/help/features/how-do-i-use-interactives-on-brilliant/) (structured math keyboard: fraction/root boxes, blue active field, green+check, Start-over).
- **Assessment as skill-graph probing.** Skill check per concept; unit checks interleave the unit *plus* prerequisites; reviews revisit misses *and* ask learners to explain problems they got right; adaptive selection tests same skill in a different problem (luck vs slip), tests a prerequisite, adds questions "not simply harder" but to narrow the gap; first diagnostic skill chosen near the *midpoint* of the prerequisite graph (Reach/Balance/Importance/Breadth). Sources: [Brilliant Assessments](https://brilliant.org/assessments/), [What are Learning Paths](https://brilliant.org/help/features/what-are-learning-paths/). *Transfer:* two-probe review (same item + fresh same-skill item via existing `addSimilar`) + ordered "builds on" links used for recommendations, not gating.
- **Forgiving streak; aggressive leagues (copy the former, not the latter).** Streak extends with just 3 problems OR one finished concept/day; **Streak Charges** (max 2, earned, never expire) auto-protect a missed day; XP resets weekly into **Leagues** (30 learners × 10 levels). Sources: [What is a streak](https://brilliant.org/help/features/what-is-a-streak/), [What is a streak charge](https://brilliant.org/help/features/what-is-a-streak-charge/), [What is XP](https://brilliant.org/help/features/what-is-xp/), [Features index](https://brilliant.org/help/features/). *Transfer:* 1 earned freeze for saab.org's unforgiving streak; leagues explicitly rejected (§5).

### 2.4 Interpretive (not evaluative) feedback; delayed feedback (Desmos)

- **"Attach meaning to student thinking"** (2021 design code): interpret rather than evaluate ("Here's how we're understanding your answer. What do you think now?") — sketch controls a parachutist's path, parabola shown passing/missing slaloms, paint ratio mixed as colours; create a need before the tool; many interesting ways to be right/wrong: [Desmos guide to building great digital math (2021)](https://blog.desmos.com/articles/desmos-guide-to-building-great-digital-math-2021/). 2016 code: informal before formal (estimate→calculate, sketch→graph, verbal rule→algebraic rule), connect representations, *delay* feedback for reflection: [Desmos guide (2016)](https://blog.desmos.com/articles/the-desmos-guide-to-building-great-digital-math/).
- **Why delay can beat immediacy (graph tasks).** Immediate graph feedback induced mindless trial-and-error in a parabola task; submit-then-see forced visualisation/strategy (cites Simmons & Cope 1993): [Why we're suspicious of immediate feedback](https://blog.mrmeyer.com/2017/desmos-design-why-were-suspicious-of-immediate-feedback/). Pomegraphit: feedback says "your graph and your checkboxes disagree" and the learner reconciles: [Pomegraphit](https://blog.mrmeyer.com/2017/pomegraphit-how-desmos-designs-activities/). Movable points/sliders drive expressions live: Desmos User Guide via [LibreTexts PDF](https://math.libretexts.org/@api/deki/pages/238759/pdf/8.3%253A%2bDesmos%2bUser%2bGuide..pdf).
- **Audio Trace (graph accessibility gold standard).** Alt+T, H to hear graph, pitch = y, stereo pan = x, static = negative, pops = intersections, arrows move trace point with spoken coordinates: [Audio Trace](https://help.desmos.com/hc/en-us/articles/37064105800333-Audio-Trace); JAWS/NVDA/VoiceOver/TalkBack/ChromeVox support: [Perkins — Exploring Desmos](https://www.perkins.org/resource/exploring-math-demos-getting-started/). *Transfer:* keep immediate evaluative feedback for drills (saab.org's genre; Khan/IXL/Brilliant all do), add *interpretive* visuals (plot the learner's typed function against the target) + estimate-first steps; borrow Audio-Trace's keyboard trace + descriptions, not full sonification first (§4, §5).
- **GeoGebra / Perseus Interactive Graph** (drag lines/points/sliders; gradable graph state): [What is GeoGebra](https://www.techlearning.com/news/what-is-geogebra-and-how-can-teachers-use-it-to-teach-math), [Perseus InteractiveGraphWidgetOptions](https://khan.github.io/perseus/api-docs/types/_khanacademy_perseus-core.PerseusInteractiveGraphWidgetOptions.html).

### 2.5 Print-first worksheet conventions (Math-Drills, Math-Aids, Kuta)

- **Math-Drills — preview, Student vs Teacher, Versions A–J.** 70,000+ free worksheets since 2005; answer keys so "students are able to self-assess"; large-print/uncluttered for special-ed/adult learners: [math-drills.com](https://math-drills.com/). Per-sheet page (e.g. [multiplication_0201_001](https://math-drills.com/multiplication2/multiplication_0201_001.php)): preview images *before* download, Print/Open/Download × Full Version (questions+key) vs Student Version (questions only), fillable PDF, Other Versions A–J (same skill, new numbers). *Transfer:* preview-before-commit, Student/Teacher print for any seeded test, named "Version B: same topics, new numbers" instead of opaque seed numbers.
- **Math-Aids — configure-then-generate with visible taxonomy.** Homepage exposes the full topic tree (90+ topics; Algebra 1 > …, Calculus > …); flow = pick topic → set exact ranges/options (+ custom instruction line) → fresh PDF with synchronised answer page: [math-aids.com](https://www.math-aids.com/) (summary: [Best math worksheet generators](https://brainator.com/blog/best-math-worksheet-generators)). *Transfer:* browsable topic tree / kind deep-links from home (saab.org hides 13 calculus kinds / 18 Grade-3 topics inside setup), granular controls, custom print title.
- **Kuta Software — the teacher standard (paid desktop).** 1-click regenerate; Multiple-Version Printing (scramble choices / scramble questions / new questions); Answer Format at print (answer sheet / odds-only / in-context / none); Easy Spacing (room to show work vs save paper); Presentation Mode (1–4 questions projected, jump, reveal); every question toggles free-response ↔ multiple-choice (2–5 near-miss choices): [Kuta features](https://www.kutasoftware.com/features.html). *Transfer (cheap because `gen()` exists):* print spacing toggle, answer-placement choice, Version maker, MC↔typed toggle, Present mode (big-type one problem + Reveal).

### 2.6 Adaptive endless play + unlock ladder (Alcumus, MATHCOUNTS Trainer)

- **AoPS Alcumus — PLAY with a focus, topic map, problem log.** "100% free … adaptive … questions optimized to abilities" (AoPS account required): [alcumus](https://artofproblemsolving.com/alcumus), [Alcumus help](https://artofproblemsolving.com/alcumus/help), [Alcumus wiki](https://artofproblemsolving.com/wiki/index.php/Alcumus) (Focus Topic, pass/master, XP/quests, recent-problem log — click any to see solution again; "Perseverance" = correct on *second* attempt, proving the 2-try flow); settings incl. Problem Difficulty + Advance Only on Mastery: [Codeforces thread](https://codeforces.me/topic/119506/en1). Logged-in screens not hands-on verified (§6). *Transfer:* zero-setup **"Just practise (endless)"** beside Start, level-chipped topic map at setup top, personal problem log (revisit *any* past problem+solution, not just current-run misses), difficulty control. *Do not copy:* secret/-XP achievements + account wall (§5).
- **MATHCOUNTS Trainer — unlock ladder.** "Start at School round and advance by unlocking Chapter, State, and National rounds"; thousands of past problems with full solutions, free: [mathcounts_trainer](https://artofproblemsolving.com/mathcounts_trainer), [AoPS resources](https://artofproblemsolving.com/resources); iOS guest-only, full experience on web account: [AppRecs copy](https://apprecs.com/ios/1023961880/mathcounts-trainer). *Transfer:* optional Ladder mode unlocked by *local* mastery (no account needed) + round-faithful presets (Sprint = timed set, Target = timed pairs), single PLAY CTA.

### 2.7 Exam fidelity: tools, navigator, diagnostic results (Bluebook SAT, PrepScholar, SOA)

- **College Board Bluebook + My Practice.** Hideable timer (alert at 5 min left), draggable Desmos calculator ("can be dragged so it does not cover the question"), reference sheet, Highlights & Notes, **Mark for Review**, **Option Eliminator** strikethrough (undo), **question menu to jump**, line reader, zoom: [Bluebook tools](https://bluebook.collegeboard.org/students/tools), [What's Bluebook](https://blog.collegeboard.org/whats-bluebook), [Bluebook guide 2026](https://www.panoprep.com/blog/college-board-bluebook-guide-2026-download-practice-tests-features/), [Digital SAT prep: Bluebook tools](https://northsidetutoring.com/news/digital-sat-prep-bluebook-tools). Paper PDF (nonadaptive) alternative: [Practice tests](https://satsuite.collegeboard.org/practice/practice-tests). Results: score instantly in Bluebook, detail in My Practice (section scores, every question+explanation, Score Details by domain/skill × difficulty, downloadable report, Tailored Practice): [SAT Suite Practice Quick Start (PDF)](https://satsuite.collegeboard.org/media/pdf/sat-suite-practice-quick-start-guide.pdf). **Student Question Bank:** filter by assessment/test/domain/skill/difficulty to "design your own practice": [Student Question Bank](https://satsuite.collegeboard.org/practice/student-question-bank). App not run hands-on (§6). *Transfer:* Exam toggle + navigator + by-skill results (Move 4/5); saab.org already matches Bluebook on eliminator/scratchpad/hide-timer(timed) — keep.
- **PrepScholar — diagnostic→plan (paid $397).** 60-question diagnostic across 45 Digital SAT skills → adaptive weekly plan; imports 8 official Bluebook tests for skill-by-skill breakdown; 4,700+ questions with step-by-step explanations: [PrepScholar SAT prep](https://www.prepscholar.com/sat-test-prep/). *Transfer:* prove "tell me what to do next" is worth paying for — give it free from existing skill levels (Move 5).
- **SOA sample exams — professional-exam conventions.** Free Online Sample P & FM "resembling computer-based testing", questions coded to learning objectives for a balanced-yet-randomised set, grouped by topic in sample (real exam fully randomised) *with explicit disclaimer* that sample difficulty "may not be representative"; numbered Sample Questions+Solutions PDFs; error reporting requires a *screenshot* because randomised questions have no stable number: [SOA Exam P online sample](https://www.soa.org/education/exam-req/syllabus-study-materials/edu-exam-p-online-sample). *Transfer:* exam-simulation presets (official length+time, topic-weighted, grouped-vs-randomised), calibration disclaimer next to %, printable question+solutions set, **stable problem reference** ("Test #seed Qn" + Copy reference) — saab.org's seeds already solve SOA's screenshot problem invisibly; surface them.

### 2.8 Pass/fail framing and the no-signup promise (DMV)

- **Official (CA) vs commercial leader.** Official: numbered fixed sample tests, *all* questions on one long form, many languages, handbook PDFs, no account, no per-question teaching: [CA DMV sample knowledge tests](https://www.dmv.ca.gov/portal/driver-education-and-safety/educational-materials/sample-driver-license-dl-knowledge-tests/). Commercial: state-first entry, "5-min quizzes — No signup required", staged path Essentials → topic tests → Marathons (whole bank) → **Exam Simulator** (46 random, real pass score), Diagnostic Quick Check, **Challenge Bank** ("automatically retests every question you get wrong until you nail it"), Passing Probability meter: [driving-tests.org California](https://driving-tests.org/california/); free clones converge (520+ Q, 46/test, 83% to pass, instant scoring): [freedmvtest.com California](https://freedmvtest.com/california/). Pass figures vary by clone/state/year — confirm current official CA values before implementing (§6). *Transfer:* per-test `passMark` reusable for actuarial, named Exam Simulator preset, "Retest your N misses" language, handbook-topic links, Marathon/endless. *Anti-pattern saab.org already beats — say so:* mid-test Premium/email gate before results; home/setup never states "No account — progress stays in your browser".

### 2.9 Interaction-design patterns (Area C, C0–C22)

- **Value-equivalence parsing beats string matching (C1) — saab.org already exemplary.** `parseAnswer()` accepts `3`, `3/4`, `1 1/2`, `2.5`, `x = 5`, `$12`, `25%`, thousands/decimal commas; `polyEqual` grades `(X + 2)(x-3)` equal regardless of order/spacing/case; `normText()` ignores case/spaces/unicode minus. Contrast Khan's simplified-fraction/rounding-place strictness, which confuses learners typing repeating decimals: [Entering repeating decimals](https://support.khanacademy.org/hc/en-us/community/posts/214201547-entering-repeating-decimals-answers). Tighten only where form *is* the skill ("in lowest terms") and say so; fix: default tolerance 0.01 accepts 0.33 for 1/3 — use 0/exact rational for exact-fraction skills.
- **"Cannot read it" ≠ "wrong value", with live rendered echo (C2 — P0).** WeBWorK added MathQuill so students stop failing on syntax (parentheses, fraction scope), not math; sidebar templates for fractions/abs/roots/exponents: [MathQuill helps students write math](https://openlab.citytech.cuny.edu/webwork/2019/08/15/mathquill-helps-students-write-math/). Linear text is ambiguous (`1/2x`, `1 1/2` vs `11/2`); echo via existing `MathText` + parse-state help *without* consuming a try needs no new editor.
- **Fraction boxes for complex, slash for simple (C3).** MathQuill: `/` creates two focused boxes (numerator over denominator): [Math input with MathQuill](https://de.wordpress.org/plugins/math-input-with-mathquill/); Khan stack: [math-input README](https://cdn.jsdelivr.net/npm/math-input@3.0.0/README.md). Keep slash+echo for Grade-3/simple drills; reserve structured entry for algebraic fractions (see C6).
- **Keypads configured by answer *type*, never by *value* (C4) — saab.org already follows Khan's core idea.** `@khanacademy/math-input` (Perseus): per-type keypad configs, multi-page/swipeable, touch-and-drag, draggable cursor with detached handle: [math-input README](https://cdn.jsdelivr.net/npm/math-input@3.0.0/README.md) (npm page itself returned 403; README via jsDelivr — §6). `lib/keys.ts` is the privacy-correct variant (keys depend only on kind/placeholder, "so the keyboard gives nothing away"; insert-at-caret without stealing focus). Gaps: audit placeholders so expression problems reliably get `^ ( )` + letters; consider a "symbols" toggle for mouse users with motor difficulties.
- **Never rely on numeric keypads for minus (C5).** "iPhone doesn't have a minus sign in either numeric or decimal": [Building a NumberField (React Spectrum)](https://reactspectrum.blob.core.windows.net/reactspectrum/f5e8394b819f338223c65ae85004ca274312c023/docs/blog/building-a-numberfield-part-1.html); minus missing on iOS+Android with `inputMode=decimal`: [Carbon issue #21379](https://github.com/carbon-design-system/carbon/issues/21379). saab.org's `type=text` + `inputMode` + SymbolBar `- / space . :` is the right pattern — keep; regression-check every decimal input that can be negative/fractional has the bar; never switch to `type=number`.
- **Structured editors: MathLive is the modern default — later, narrowly (C6).** "Choose MathLive for most new web apps … virtual keyboard, speech support, Compute Engine"; MathQuill only for legacy: [MathQuill vs MathLive](https://techsive.com/mathquill-vs-mathlive-interactive-mathematical-equation-editors-for-web-applications/). Not a wholesale replacement: 90%+ of saab.org answers are numeric/short text where input+SymbolBar+echo is faster, lighter, CSP-friendly, test-covered. Pilot in *one* future derivative/integral family only (§5 for the blanket version).
- **Direct-manipulation graphs (C7/C8).** Desmos movable points/sliders; GeoGebra dragging; Perseus gradable graph state (URLs in §2.4). Brilliant: drag a tangent, watch slope; revise while reasoning is fresh (§2.3). `FunctionGraph.tsx` is display-only today. Highest value without embedding Desmos: place-the-point, match-the-line (two draggable points → m/b), trace readout (x, f(x)) — each *with* keyboard/numeric equivalent; static problems remain the accessible/printable fallback. Build *one* reusable slider/trace component (hint/explore layer first), never per-test bespoke widgets.
- **Embedded calculator expectation (C9).** Bluebook Desmos + eliminator (§2.7). Do *not* embed full Desmos by default (weight, CSP, trivialises graph-reading items); optional lightweight calculator/scratchpad on non-graph tests; on graph tests keep it off *by design and say why* ("read the graph — no calculator needed").
- **Drag must have a non-drag alternative; PairBoard is the exemplar (C10/C11).** WCAG 2.2 SC 2.5.7 Dragging Movements (AA): single-pointer alternative required: [WCAG 2.2 update](https://accessibility.psu.edu/guidelines/wcag2update/), [SC 2.5.7 explained](https://www.websiteaccessibilitysolutions.com/articles/wcag-2-5-7-success-criteria/); "simplest approach is select, then place"; matching-question fallback: [Drag-and-drop on touch screens](https://tryscormcraft.com/blog/drag-and-drop-on-touch-screens/); Space-to-pick-up/drop keyboard pattern: [Keyboard navigation & captions](https://www.pvitech.com/elearning-keyboard-navigation-captions/). `PairBoard.tsx` already does drag *and* click-to-pair (buttons, `aria-pressed`, live status, unpair, per-pair partial credit) — keep as template; fix `.unpair` hit area (≥24 px, ideally 44 px) and sticky tray for 8+-pair boards on phones.
- **Timed drills: optional, brief, hideable, never the only route (C12/C13).** Evidence is genuinely mixed — present both: Maki et al. found timing did *not* cause math anxiety in 113 4th/5th-graders on short tasks: [Do timed tasks really worsen math anxiety (EdWeek)](https://www.edweek.org/teaching-learning/do-timed-tasks-really-worsen-math-anxiety/2024/08); Boaler "Fluency Without Fear" reports timed-testing onset as anxiety onset for ~⅓ of students: [Math anxiety & timed tests](https://funwithlearning.net/articles/math-anxiety-timed-tests); Dockterman: fixed quotas ignore individual differences, anxiety eats working memory: [Dockterman node](https://scholar.harvard.edu/ddockterman/node/301126); "Timing one fact is not timing a page", brief 1–5 min activities: [Timed times-tables without stress](https://app.masteryarcade.com/blog/timed-times-tables-practice-without-stress). saab.org is already on the safe side (only ArithmAttack 60/120 s timed, hideable timer, timed excluded from mastery, one-at-a-time instant-advance) — keep; add "Same problems, no timer" twin link, report accuracy *and* pace vs own history, never gate mastery on timed score.
- **Accessible math: MathJax+speech is the mature path; KaTeX alone is silent (C14/C15).** MathJax "best compatibility with screenreaders": [CUNY/MyOpenMath guide](https://guides.cuny.edu/c.php?g=1006487&p=7293297); speech via speech-rule-engine: [MathJax a11y extensions](https://mathjax.github.io/MathJax-a11y/docs/); KaTeX/Temml "generate no spoken text" vs MathJax: [Editor comparison](https://fxeditor.codecogs.com/compare). MathCAT (MathML → speech/braille/navigation; NVDA/Orca): [MathCAT](https://daisy.github.io/MathCAT/); NVDA reads MathJax-hidden MathML via MathCAT: [WebAIM thread](https://Webaim.org/discussion/mail_thread?thread=10726&id=48824). saab.org's MathJax 4 (`enableEnrichment/Speech/Braille`, CSP-safe SRE worker) is the right choice — keep; consider Explorer *only* in prompt/solution prose (not inside choice buttons); run the 3×3 AT matrix before claiming conformance (§6).
- **Graph accessibility (C16).** Desmos Audio Trace (§2.4). Proportionate saab.org version: generated descriptions (family, intercepts, marked point, increasing/decreasing, ranges) replacing generic `aria-label="Graph of a function"`, visually-hidden (x, f(x)) data table, arrow-key trace with live coordinate readout. Imported-bank `alt="Picture for this question"` fails this standard.
- **Contrast & targets (C17/C18).** AA: 4.5:1 text, 3:1 large/non-text incl. input boundaries: [Color contrast (EqualWeb)](https://www.equalweb.com/academy/learn/lessons/color-contrast.html); SC 2.5.8 floor 24 px: [WCAG 2.2 update](https://accessibility.psu.edu/guidelines/wcag2update/); Apple 44 pt / Material 48 dp: [Touch target size](https://webspecification.com/spec/accessibility/touch-target-size/). Measured saab.org text passes (muted 4.60:1 marginal; see §3 for computed table); `--line`/`--line-strong` borders/gridlines (1.27:1 / 1.55:1) fail 3:1 where they convey information. Strong: SymbolBar 44×44, choices 54 px, tiles ~50 px. Weak: `.elimBtn` 32×32 (passes AA, fails HIG; faint without hover), `.unpair`, scratch tools — enlarge hit areas, not glyphs.
- **Mobile thumb-zone & keyboard ergonomics (C19–C22).** Hoober (1,333 observations): 49% one-handed, ~75% thumb-driven: [Mobile retention & behavioral UX](https://visualmodo.com/mobile-retention-behavioral-ux/); critical actions at bottom: [Mobile app UX best practices](https://www.forasoft.com/blog/article/mobile-app-ux-design-best-practices); Khan touch-and-drag + detached cursor: [math-input README](https://cdn.jsdelivr.net/npm/math-input@3.0.0/README.md); Khan short sets (4/7) with immediate feedback + step hints: [AI tutoring quality K-12](https://edtechdev.github.io/aied/articles/ai-tutoring-quality-k12-methodologies-2026/). saab.org's status bar sticky-top is right; the repetitive verbs (Check/Next) must become **sticky-bottom on small/coarse viewports** so they never hide under SymbolBar + OS keyboard. Choice UX (full-row, A–E keys, eliminator) and feedback/retry specificity already match best practice — polish discoverability (pointer-aware titles, long-press to strike, per-field "which is wrong" without giving the value on first retry).

### 2.10 Learning-science evidence base (Area E)

- **Retrieval + spacing: strong general, weaker math-specific — say so honestly.** Only practice testing + distributed practice rated "high utility" (Dunlosky et al. 2013): [PSPI article](https://www.psychologicalscience.org/journals/pspi/1529100612453266/). Spaced vs massed retrieval g=0.74 (Latimier et al. 2021): [ERIC EJ1310148](https://eric.ed.gov/?id=EJ1310148). *But* preregistered math-only meta-analysis (Murray/Horner/Göbel 2025): spacing g=0.28, testing-vs-restudy g=0.18 (CI crossing zero): [PsycNET record](https://psycnet.apa.org/record/2026-46990-001), [White Rose eprint](https://eprints.whiterose.ac.uk/id/eprint/229807). Implication: keep spacing as backbone; never market quizzing alone as proven for math; pair retrieval with worked solutions + varied problems (already done).
- **Spacing schedule: gap grows with horizon; expanding ≈ uniform.** Optimal gap ~20–40% of a 1-week interval falling to ~5–10% of 1 year (Cepeda et al. 2008, n>1350): [PubMed 19076480](https://pubmed.ncbi.nlm.nih.gov/19076480/); expanding vs uniform not significantly different (Latimier 2021 secondary summary) — do not invest in FSRS/complex scheduler (§5). Features: optional exam-date compressing the ladder; auto-schedule a ~7-day Proficient check (the coded path to Mastered).
- **Interleaving.** Brunmair & Richter 2019 (59 studies): overall g=0.42, mathematics g=0.34: [PubMed 31556629](https://pubmed.ncbi.nlm.nih.gov/31556629/); Rohrer et al. 2020 cluster-RCT (787 grade-7, WWC "meets standards without reservations"): interleaved 62.17% vs blocked 37.60% delayed: [WWC Study 88770](https://ies.ed.gov/ncee/wwc/Study/88770). Caveats: interleaving *impairs* in-session scores while doubling delayed scores (Taylor & Rohrer 2010): [DOI 10.1002/acp.1598](https://doi.org/10.1002/acp.1598); similarity moderator favours mixing *confusable* types. Apply: prefer confusable same-suite mixes; expectation-setting copy ("Mixed practice feels harder … that is expected"); keep blocked practice for first acquisition; label Practise → Mixed → Mastered.
- **Worked examples (largest missing instructional mode).** IES Recommendation 2 (Moderate): "Interleave worked example solutions with problem-solving … reduce as expertise grows" (Pashler et al. 2007): [Practice Guide 20072004 (PDF)](https://ies.ed.gov/ncee/wwc/Docs/PracticeGuide/20072004.pdf) — same guide favours short-answer over recognition for quizzing. Math meta-analysis g=0.48 favouring worked examples (Barbieri et al. 2023, 55 studies): [ERIC EJ1364058](https://eric.ed.gov/?id=EJ1364058). Expertise-reversal (guidance helps novices, harms experts): [Worked-example effect](https://en.wikipedia.org/wiki/Worked-example_effect). Apply: level-gated example → completion → independent (Move 3); hand-written generators first; imported-bank prose solutions cannot be auto-faded reliably (§6).
- **Self-explanation: pilot, not blanket.** Prompted self-explanation g=0.55 (Bisra et al. 2018, 64 reports): [ERIC EJ1186664](https://eric.ed.gov/?id=EJ1186664) — *conflict to disclose:* secondary summaries report Barbieri 2023 found self-explanation prompts in *math* worked examples did not help/possibly hurt; full-text moderator unverifiable here, do not quote a math-specific number (§6). Anonymous site can't grade free text; pilot one ungraded MC ("Why can we do this step?") inside example mode only.
- **Feedback timing & content.** Elaborated (what/how/why, error-specific) beats verification; immediate suits novices/procedural, delay can suit transfer (Shute 2008): [Shute 2008 (PDF)](https://myweb.fsu.edu/vshute/pdf/shute%202008_b.pdf). Immediate *and* delayed beat none, reduce MC-lure intrusions (Butler & Roediger 2008): [PubMed 18491500](https://pubmed.ncbi.nlm.nih.gov/18491500/); delayed (end-of-test) > immediate for MC final performance, answer-until-correct = standard, not superior (Butler/Karpicke/Roediger 2007): [ERIC EJ783077](https://eric.ed.gov/?id=EJ783077). Apply: keep immediate elaborated default; optional Exam mode (answers at end) for Proficient+/actuarial/MATHCOUNTS, never default, never Grade 3; fix error-specificity (`onWrong(given, attempt)`, `whyWrong[]` per known-error distractor — today 1 of 57 generator files uses `onWrong/tries`).
- **Typed beats recognition as scaffold fades.** Re-serve originally-MC review items in typed mode where the suite supports it (harder generative retrieval; defeats letter-memory); keep MC in first practice for Attempted skills. No new grader needed.
- **Mastery thresholds are conventions — make them reliable + legible.** Cognitive Tutor/BKT: practise until P(learned)>0.95 modelling guess+slip (Corbett & Anderson 1995; 0.95 operationalisation: [Eagle et al. EDM 2018 (PDF)](http://www.cs.cmu.edu/~bmclaren/pubs/EagleEtAl-PredictingIndividualizedLearnerModels-EDM2018.pdf)) — 0.95 is a convention, not a derived optimum. With `MIN_ITEMS=2`, guessing alone gives 2/2 at p=4% (5-choice) / 11% (3-choice DMV). Fix: MIN_ITEMS→4, Mastered ≥3 variants/≥2 days, optional BKT-lite `pKnow`, legible thresholds (Move 2; optimum unresolved, §6).
- **Right-level teaching; limits of client-only adaptivity.** Mindspark RCT (Muralidharan et al. 2019, AER): personalised-level +0.37σ math in 4.5 months: [DOI 10.1257/aer.20171112](https://doi.org/10.1257/aer.20171112). Full IRT/CAT impossible client-only with no response corpus — say so. Possible: `Problem.difficulty?: 1–3` from generator parameters, between-run stepping ("Next: Level 3 — you scored 9/10 at Level 2"; only 4 drills expose Level today), 4-item placement sampler. Wilson et al. 2019 "85% rule" is gradient/perceptual theory, *not* classroom evidence — cite only as heuristic ~70–85% success band, flagged: [Nature Communications](https://www.nature.com/articles/s41467-019-12552-4) (§6).
- **Field packages work.** ASSISTments RCT (Roschelle et al. 2016; 2,850 grade-7, 43 schools): timely feedback+hints+teacher reports ≈ +0.18 SD / +9 percentile: [ERIC EJ1194398](https://eric.ed.gov/?id=EJ1194398) — whole-package effect (reports+training included); supports expanding hint coverage (32/57 generator files have `hint:`) + keeping the shareable progress report, not any single UI element.
- **Error-focused review.** Label same-session Redo honestly ("check you understood the solution" — retention test is tomorrow's variant; redo already excluded from records). Optional error self-tag (Didn't know / Slip / Guessed) is a *design proposal, not trialled* — label as judgment; better: infer from chosen near-miss distractor (`whyWrong`). Hypercorrection (high-confidence errors more likely corrected): [Butterfield & Metcalfe 2006 (PDF)](http://www.columbia.edu/cu/psychology/metcalfe/PDFs/Butterfield_Metcalfe_2006.pdf) — general-knowledge items, *not* math procedures; extrapolation warning (§6).
- **Gamification restraint is evidence-aligned.** Small average effects (docs/UX_RESEARCH.md: Sailer & Homner 2020; Li/Hew/Du 2024 intrinsic-motivation g=0.257); 16-week longitudinal: leaderboard+badges ended *lower* in motivation/satisfaction/final exam (Hanus & Fox 2015): [ResearchGate](https://www.researchgate.net/publication/265644737_Assessing_the_effects_of_gamification_in_the_classroom_A_longitudinal_study_on_intrinsic_motivation_social_comparison_satisfaction_effort_and_academic_performance); expected tangible/task-contingent rewards undermine intrinsic motivation (Deci/Koestner/Ryan 1999, 128 experiments); Duolingo users farmed points on easy lessons (Mogavi et al. 2022): [arXiv 2203.16175](https://arxiv.org/pdf/2203.16175). Keep no points/XP/leaderboards; replace consecutive-day streak punishment with forgiving weekly rhythm + freeze.

### 2.11 Cross-cutting peer conventions (Area B synthesis)

- **Two question flows, always.** Practice (one-at-a-time, instant feedback, 2nd try, hint: Alcumus/DMV/saab.org) *and* exam (batch, skip/flag/jump, feedback at end: Bluebook/SOA/DMV simulator/official DMV form). saab.org offers only the first.
- **Results stack.** Headline score → pass/diagnostic meaning → by-topic breakdown → every-question review with explanations → prescribed next step (My Practice, PrepScholar, Passing Probability). saab.org has headline + misses + neutral buttons; no meaning, breakdown, or prescription.
- **Print as primary, not side feature.** Student/teacher split, versions, spacing, preview (Math-Drills/Math-Aids/Kuta; Bluebook paper PDFs; SOA PDFs). saab.org prints only arithmetic worksheets + progress report despite seeded reproducibility being ideal for print.
- **No-account = 1-click start; accounts only to persist/sync/compete.** Math-Drills/Math-Aids PDFs, DMV clones, SOA sample, official DMV start instantly; accounts gate persistence/leaderboards (Alcumus, Trainer web, My Practice, PrepScholar) and are marketed as a cost. saab.org's local progress matches expectation but must *visibly* solve cross-device loss fear: promote Backup/Restore + share-report onto results/home first-run, and state "No account — progress stays in your browser" on home/setup (currently never stated).

---

## 3) Audit findings for our site (from the self-audit)

> **Method & caveat (Area D).** Headless Chrome CDP vs local build `http://172.18.0.1:3100` (1280×900 + 390×844 touch-emulated). Scripts: `/tmp/ux-audit.mjs`, `/tmp/ux-supp.mjs`; 40 screenshots + `log.json` in `/tmp/saab-ux-shots/`. **The build changed mid-audit at 15:07** (uncommitted redesign rebuilt: `app/page.tsx`, `app/globals.css`, `components/NavLinks.tsx`, `components/Runner.tsx`, `lib/levels.ts`; BUILD_ID `d6Yr4ePgBLTwnF5A_FBFu`). Screenshots 01–21 = old build (card-grid home, category tabs); 23+/S* = current build (level-tile home). Friction below re-verified on the current build unless tagged `[old, fixed]`. Production `https://saab-weld.vercel.app` was **not** re-walked and presumably still serves the pre-redesign home until deploy — re-walk after deploy to confirm F5/F6 in production (§6). Already fixed in the current build (do not spend design effort): catalog-jargon tabs (Suites/MathDrills/maths online) → audience level tiles; cryptic `Quiz #788387217` → "Same problems for someone else? Copy link / New problems".
>
> **Main walk.** Fresh `/progress` empty state → `/test/lcmgcd` (Level + count 5/10/15/20/30, default 10) → Start (393 ms to prompt, MathJax wait 372 ms, header disappears into exam focus bar) → Q1 LCM(30,150) correct → Q2 GCD(36,18) via hint `<details>` ("Show hint (it doesn't change your score)") → Q3 LCM(50,300) answered 10299 wrong ("Not quite — the answer is 300" + worked solution, input disabled, [Next / Try a similar / Finish now]) → Finish now at 3/5 → Results 67% ring "2 of 3 correct. Answered 3 of 5" + learned box (1 missed problem returns tomorrow, then 3/7/16/35 days) → Redo 1 missed ("Perfect score 1 of 1", learned box absent, *UI never says redo isn't recorded*) → `/progress` KPI 38%, "LCM and GCD Attempted — Whole test 2/3" → home Continue chip "LCM and GCD 67%" + Review strip "1 waiting; the next comes back tomorrow" with **no action**. Screens index (all under `/tmp/saab-ux-shots/`): home old 01 / current S1, search 02+S3, college S2, progress-empty 03, LCM setup 04, Q1 05, correct 06, hint 07, wrong 08, results 09, redo 10, progress-data S4, home-returning 12, calculus setup 13, calculus 14a/14b, graph 14+S5, cross-out 15, vocab 16/17/18, worksheet 19/20/21/22, dark 23/24/S6, mobile 26–31 + S8/S9.

### HIGH

- **F1 — Silent dead Check button.** Clicking **Check answer** with an empty input (and again on vocab-sat with nothing picked) does *nothing*: no feedback node, no `[role=status]` message; the button appears broken (log: `lcmgcd-empty-check feedback=null,status=null`). Root: `Runner.tsx check()` returns when `!answered()` with no message except for board problems. First thing a stuck child taps does nothing. → §4 P0-1.
  - *Status (Dec 2026): fixed — Check with nothing entered now says "Pick an answer first." / "Type your answer first."*
- **F2 — Destructive exits, no confirmation, no resume.** *(Fixed by P0-2.)* CDP dialog listener captured `dialogs=[]` for all. **Finish now** sits next to Check on *every* question/feedback screen; one tap ends the test and *saves* the partial run (1 wrong + Finish = saved 0% run; Continue chip then reads "LCM and GCD 0%" in red). Exam-bar **← Exit** navigates home instantly, discarding all answers unsaved. Refresh mid-run returns to setup (seed restores the same *problems*, not progress). No resume anywhere. → §4 P0-2.
- **F3 — Legacy graph GIFs.** Calculus "points of intersection of two cubics" ships `/banks/img/calculusgif/calc1_part1_11_1.gif` at 500 px, `alt="figure"`; choices start below the fold, Check off-screen at 900 px. Dark mode: same-seed `calc1diff_p93.gif` is a solid white 444 px box glaring on a near-black card with tiny raster labels. No enlarge/zoom, no data description. `FunctionGraph` SVG exists for new tests but the ~17% image-bearing calculus bank still ships 1999 GIFs. → §4 P0-9 / P1.
- **F4 — Worksheet submit accepts blanks, locks, never scrolls.** *(Fixed by P0-3.)* Online Addition sheet #250888: filled 3 right + 1 wrong, left 6/10 *blank*; "Submit your work" accepted with no "N unanswered" guard and locked ("A worksheet is scored once"); blanks marked wrong — indistinguishable from attempted errors. Score renders *below* the grid; the full setup card still occupies the top ~700 px after submit; no scroll-into-view to sheet or score in online *or* print mode (print sheet also starts below the fold). → §4 P0-3.

### MED

- **F5 — Home level model.** Every first visit defaults to **Grade 3** selected; choice persists via localStorage only *after* a manual switch — a calculus student first lands on a third-grade list, and on a shared classroom device the previous child's level sticks. Desktop rows truncate every description to one line with ellipsis, so sub-topics are uncomparable without opening each test. Mobile: tiles lose blurbs (name+count only), header is 98 px two-row, Review card + Continue + 5 tiles push the first real test link well below one full screen (`aboveFoldTests=1` = just the Continue chip; scrollH 2262). Search is instant/cross-level (`/` shortcut) — keep. → §4 P1.
  - *Status (Dec 2026): open. The level picker itself shipped (commit 2799168); the first-visit default and mobile above-the-fold points stand.*
- **F6 — Worksheet findability regressed.** `NavLinks.tsx` drops Worksheet; top nav = Tests/Tools/Review/Progress; `/worksheet` highlights "Tools"; reachable only via Tools-page lede sentence, footer, or home TOOLS group. Headline teacher feature went from 1 tap to a hunt. → §4 P1 (S).
  - *Status (Dec 2026): fixed — Worksheets is back in the top nav; five links fit a 360 px phone.*
- **F7 — One-shot locking; silent test-lengthening.** *(Fixed by P0-7.)* A wrong typed answer immediately disables input and reveals the answer; no second attempt in the generic flow (only specific `tries/onWrong` tests). "Try a similar problem" instantly inserts a fresh same-skill item (good) but *silently* grows the denominator 5→6 ("2 / 6") with no explanation. → §4 P0-7 (revise loop), copy fix (S).
  - *Status (Dec 2026): open.*
- **F8 — Score semantics inflate.** *(Fixed by P0-2/P0-5.)* Early finish grades only answered work ("2 of 3 … Answered 3 of 5" → 67% ring + Continue chip %), so quitting after the easy ones inflates the headline a parent sees. Redo-missed "Perfect score" looks identical to a real run; nothing states it is not saved / does not change level or clear tomorrow's review item. → §4 P0-2/P0-5.
- **F9 — Review payoff invisible today.** After a miss, home/review say it "comes back tomorrow": Review nav has no badge (due=0), home Review strip renders with no CTA, Progress "0 Due for review" is still a blue link to an empty queue. The spaced system is well explained in the results learned box, but a first-day user has nothing to act on; mixed-review entry is silently absent until 2 skills practised. → §4 P1 (scarcity framing + same-day understanding-check labelling).
- **F10 — Setup decision load before the first question.** Calculus = 4 option groups (14-kind select; MC/Typing; 23-option "Which problems? Random/1–10/…/211–220"; count 5–30). Vocab-SAT opens with a 117-option select. No sample question, difficulty/time estimate anywhere in setup. Parity power is front-loaded on first-timers instead of behind progressive disclosure ("Start 10 mixed" + collapsed "Customise"). → §4 P1.
- **F11 — Mobile runner chrome.** Exam bar wraps to 87 px over two rows, title truncates to "LCM and …", Scratchpad takes bar space; eliminate "×" buttons are **32×32 px** (under 44 px) with meaning unexplained without a tooltip ("×" conventionally = close/delete); setup chips 39 px tall. Positives measured: zero horizontal overflow at 390 px on home/setup/runner/worksheet/progress; input font 17.6 px (runner) / 17.28 px (worksheet) so no iOS focus-zoom; `inputmode=decimal`; choices 54–58 px; Check 44 px; symbol keys 44×44 — but SymbolBar shows `- / space .` even for integer-only LCM answers. → §4 P0-8/P0-10.
  - *Status (Dec 2026): partly fixed — the title wraps to two lines, Scratchpad is an icon with a 40 px target, and integer-only answers (LCM/GCD, Grade 3, elementary) no longer show `- / space .`. The 32 px eliminators remain.*

### LOW

- **F12 — Untailored typed-answer placeholder.** Integer-only LCM/GCD shows "e.g. 42, 3/4, 1 1/2, 2.5" — renders as ambiguous "11/2" and suggests fractions/decimals are expected; exact-format tests state rules as a wall of prompt text — format correctness is discovered by failing. → §4 P0-4 (echo fixes the discovery-by-failing half).
  - *Status (Dec 2026): fixed — the default placeholder is "Your answer"; format rules stay with the tests that set their own.*
- **F13 — Feedback transition residue.** After Next, the fresh calculus Q2 briefly renders pale pink/green tints at the *previous* question's correct/wrong positions (`.choice` background transition .14 s, `globals.css:538`, on reused nodes). With 350 ms settle classes are clean — a split-second artifact, *not* a stored answer leak — but it looks pre-marked. Key choices by problem index / kill transition on advance. Related: autoFocus on "Next problem" scrolls a tall question so the prompt leaves the viewport in feedback state. → §4 P0 (S).
  - *Status (Dec 2026): fixed — choices are re-created for each problem.*
- **F14 — Thin vocab feedback.** Wrong pick on "concede" → "Not quite — the answer is admit; yield" + solution repeats verbatim. No example sentence, pronunciation, mnemonic; distractors unexplained; "Try a similar" = next random word. Contrast calculus full working. → §4 P1/P2 (content; `whyWrong` pattern applies).
- **F15 — Dark-mode details.** Cookie theme persists across navigation/reload with no flash; MathJax ink adapts; toggle is text-labelled Dark/Light. BUT header hidden in exam focus mode means theme can't be changed mid-test; exam progress track near-invisible in dark; legacy white GIF box (F3). → §4 P1 (S).
- **F16 — Progress comprehensibility.** Empty state clean ("No tests taken yet" + Browse tests) but "Restore a backup" is co-primary for a user with no backup concept. With data, 5 KPIs wrap leaving an orphan "Sessions" row; level rules compressed into one dense sentence; skill-row label "Whole test" opaque. Honest local-only copy good; streak/milestones opt-*in* — commendable. → §4 P1/P2 copy.
  - *Status (Dec 2026): open.*

### Code-inspected baseline gaps (Areas A/C/E — not reachable by clicking)

- `lib/problem.ts`: `Problem` has only `hint?: string` (one) + `solution: string` (one block); `tries/onWrong` used almost only by factor drill; **no** `difficulty`, `steps[]`, distractor-feedback, `template`, or prerequisite field. `onWrong` receives only attempt count, not the learner's answer, so it cannot diagnose sign/unit/magnitude errors.
- **No worked example before a test, no within-test adaptation:** Runner setup is options+count only; `gen(seed,n,opts)` generates the whole run upfront (seeded-random), preventing within-run adaptivity — between-run stepping is the cheap version.
- **Exact-item review:** `lib/review-gen.ts` regenerates the exact stored `(seed,n,opts,index)` at every ladder step (see Move 2). Correct items are never queued (only misses queue).
- **Mastery reliability:** `MIN_ITEMS=2`; 2/2 in mixed raises a level. Guessing alone: p=4% (5-choice) / 11% (3-choice DMV).
- **Coverage:** only 32/57 generator files contain `hint:`; exactly 1/57 uses `onWrong`/`tries` (`drills/factor.ts`); only 4 drills expose Level 1–5 options; default MC-first (`[mc,typed]`) though review would benefit from typed re-serving.
- **Peer-expectation gaps (Area B, 93 catalog tests):** NO skip/flag/back/navigator, NO exam mode, NO pass mark, NO by-topic % on results, NO printable version of a normal test, kinds hidden inside setup (not browsable from home). Strength to say louder: fully client-side, no accounts, localStorage + backup/restore + `#fragment` share report.
- **Contrast (computed, WCAG luminance, Area C C17):** muted `#697284` on `#faf9f6` = 4.60:1, on white 4.84:1 (PASS marginal); ink-soft 8.75:1 PASS; primary `#2452d6`/white 6.46:1 PASS; amber 4.84:1 PASS marginal; good/bad tints 5.07:1/5.41:1 PASS; graph curve 5.51:1 PASS; dark muted 6.06:1 PASS. **Fail:** `--line #e7e4dc` on white 1.27:1 and `--line-strong #d4cfc4` 1.55:1 — far below 3:1 where border/gridline conveys information (resting input borders, `FunctionGraph` 0.5 px gridlines). Muted small text (`.small`, `.kbdHint`, `.origin`) at 4.6:1 has no headroom on `--surface2`. Right/wrong never by colour alone (text + marks + pills) — keep.
- **Unverified-by-design (Area D):** review session itself (items future-dated to tomorrow; `dueItems=0` all session), timed flow, PairBoard, Grade-3 picture lessons, TableQuiz, CustomVocab upload, actual printed pagination, MathJax speech timing (`aria-labels [null,null]` at capture instant — artifact vs defect unresolved), real-device iOS keyboard occlusion — see §6.

### Works well — keep (observed)

Zero-friction start (2 clicks, <0.4 s, no account/paywall); focus exam mode (progress + n/N + "x right" pill, autofocus, Enter-to-check/continue, A–E keys, `aria-pressed` choices, labelled cross-out, opt-in scratchpad); feedback is text+colour, MC shows picked-wrong vs right simultaneously; stigma-free hint copy ("it doesn't change your score"), opens in place; plain-language spaced-review results box + Yours/Correct pills + 1-click Redo missed; similar-problem insertion; instant search + Continue chip + persisted level; seeded share links; seeded worksheet number, separate-page answer-key checkbox, Name/Score/Date print header; console clean (1 transient `ERR_CONNECTION_REFUSED` during the 15:07 rebuild); MathJax no errors (typeset waits 0–372 ms). PairBoard click-to-pair + partial credit and lenient value-equivalence grading are best-in-class templates (Areas C C1/C10) — replicate their specificity elsewhere (e.g. multi-field "which field is wrong").

---

## 4) Recommendations prioritised P0 / P1 / P2

*Effort key: **S** = copy/CSS/single-component (hours); **M** = new field + Runner/results logic + tests (days); **L** = new mode/component family or catalog-wide metadata (week+). Every item fits no-account / seeded / CSP constraints unless flagged. IDs cross-reference §2/§3.*

### P0 — Fix harm, false failure, and false mastery first

> **Status (Dec 2026): all ten P0 items are implemented.** Specifics, and where the build differs from the text below:
> - **P0-1:** Check with nothing entered names what is missing and focuses the box.
> - **P0-2:** "Finish now" became **End test** in the top bar, with a confirmation when problems are unanswered; **Exit** confirms mid-run. A run that ends with fewer than half answered is saved as *partial* ("unfinished" on the home page, "partial: answered N of M" in Progress) and leaves levels alone (its misses still go to review). Runs are saved after every answer and offered as **Resume / Discard** on the test's page (14 days; `lib/runstate.ts`).
> - **P0-3:** Submit with blanks lists them (Keep working / Submit anyway); blanks are marked grey and counted separately; the sheet and the score scroll into view; the settings collapse to a one-line summary; the worksheet address bar stays clean.
> - **P0-4:** a live "Reads as …" preview for fractions, mixed numbers and powers (`lib/answerecho.ts`). Input that isn't a number at all is format help, not a try. An answer with no short decimal (1/3) needs a decimal right to 3 places (0.33 fails, 0.333 passes) unless the problem sets its own tolerance.
> - **P0-5:** variants from review step 1 (done earlier), now asked **typed** where the suite offers typing. "Redo missed now" says it checks understanding and isn't saved; review still brings the problems back. The extra second probe was not adopted (§0).
> - **P0-6:** `Problem.steps` hint ladder. Old single hints become [hint, worked solution]. **Decision:** a right answer after opening the worked solution counts as a miss for levels and review; the score shown is unchanged, and the button says so.
> - **P0-7:** typed answers get one more try with a nudge that never contains the answer: the sign, the decimal point, "close", or which field is right. The first hint opens automatically. Right on the second try scores ½. Adding a similar problem says the test grew. The factor drill keeps its own retry rules. `whyWrong[]` per distractor is still open.
> - **P0-8:** on phones, Check/Next sit in a sticky bottom bar; tap targets are 44 px on touch; there is no "right-click" wording on touch; `enterKeyHint` is go/next; Enter moves between fields; focus scrolls the input into view; a held Enter submits once. Real-device testing is still owed (§6).
> - **P0-9:** a `--field-border` token at 3.7:1 for inputs, selects and graph gridlines. Original-site figures are a white card in both themes, capped at 380 px, with alt text from the prompt, and enlarge on click or Enter.
> - **P0-10:** choices are re-created for each problem; Next takes focus without scrolling.

**P0-1. Check-with-no-answer must answer back (F1).**
*Change:* In `Runner.tsx check()`, when `!answered()` show an inline `[role=status]` nudge ("Type an answer — or use the hint") + focus/shake the empty input, for typed, choice, and board problems alike. Optionally render Check as disabled-looking until answered (but keep it focusable/clickable so the nudge can explain *why*).
*Rationale:* Audit F1 — silent no-op reads as "broken" to a stuck child; board problems already message, proving the pattern.
*Effort:* S. *Verify:* Empty-Check on typed + MC + multi-field shows the status text, announces via `role=status`, records no attempt; browser-sweep the three input kinds.

**P0-2. No more destructive one-tap exits or saved 0% runs (F2, F8).**
*Change:* Move **Finish now** away from Check/Next (e.g. exam-bar utility row); confirm when unanswered remain ("Finish with 2 unanswered? Those count as not attempted."); do not save runs under 50% answered *or* label them "Partial — 2 of 10 answered" in Progress/Continue (never a red "0%" chip for an abandoned single question); headline % always paired with "answered N of M". Confirm/guarding for exam-bar **Exit** mid-run. Persist in-progress run state (seed + index + answers) to localStorage so refresh/Exit offers **Resume**.
*Rationale:* Audit F2/F8 — one tap currently saves noise as signal and discards real work with no recovery; partial-run inflation misleads parents.
*Effort:* M (S for move+confirm+label; M for resume persistence + Store migration). *Verify:* Finish after 1/10 → partial label, no level change; refresh mid-run → Resume restores index+answers; Exit mid-run prompts once, not on setup screens.

**P0-3. Worksheet: warn on blanks, scroll to the point, collapse setup (F4).**
*Change:* On "Submit your work" with blanks, warn listing the blank numbers ("6 unanswered: 3, 5, 6, 8, 9, 10 — Submit anyway?") *before* the one-shot lock; distinguish blank from attempted-wrong in marking/copy; `scrollIntoView` the sheet on generate and the score on submit; collapse the setup card once a sheet exists (online + print modes).
*Rationale:* Audit F4 — irreversible lock + off-screen result punishes accidental submission; Math-Drills/Kuta treat the sheet itself as the product (§2.5).
*Effort:* S–M. *Verify:* Submit with blanks intercepts and names them; after generate/submit the sheet/score is in viewport at 390 px and 1280 px; answer-key page break checked in real print preview (currently unverified, §6).

**P0-4. Rendered echo + "unreadable" ≠ "wrong" (C2, F12).**
*Change:* Under every typed input, live (non-blocking) echo of the parsed interpretation via `MathText` (`1 1/2` → mixed number; `(x+2)(x-3)` → typeset form). If non-empty input is unparsable, show format help ("I could not read that — try like `3/4`") **without** consuming a try or recording a miss. Tailor placeholders per answer kind (integer tests: "e.g. 42", not fractions). Tighten exact-fraction skills to tolerance 0 / exact rational compare (0.33 must not pass for 1/3) and prompt "as a fraction" — keep value-equivalence everywhere else (C1).
*Rationale:* WeBWorK/MathQuill + Khan repeating-decimal confusion (§2.9 C1/C2); Kilpatrick-style false negatives teach "the computer is unfair", not math. Lowest-cost version needs no new editor.
*Effort:* M (parse-state surfacing in `grade()`/Runner + echo component; placeholder audit S). *Verify:* Unit probes — `1 1/2` vs `11/2` echo differs; garbage input → help, try count unchanged; `-0 1/2` sign edge (flagged unverified in §6) covered by a new test; `npm test` green.

**P0-5. Isomorphic-variant review + reliable, legible mastery (Move 2).**
*Change:* Add `Problem.template?` (from suite `Source.make`; for imported banks, template id in `data/banks`). Review ladder: step 0 (1 d) = identical item; steps ≥1 = fresh same-template variant (new seed/numbers) labelled "same kind, new numbers"; require same item **+ one fresh same-skill probe** (reuse `addSimilar`) before advancing a step. Re-serve originally-MC review items in **typed** mode where supported. Raise `MIN_ITEMS` 2→4; **Mastered = ≥3 correct variants on ≥2 days** (store last-correct-day + variant count per Skill; Store version bump); show "n more to go" + progress-to-next-level on the existing Your-levels panel. Relabel same-session Redo missed "Redo now — check you understood the solution" and state it does not clear tomorrow's item (F8).
*Rationale:* Area E biggest gap + Khan fresh-item spiral + Brilliant luck-vs-slip two-probe (§2.1/§2.3/§2.10); 2/2-by-guessing at 4–11% makes current levels unreliable. Highest learning value per LOC; exploits seeded generators.
*Effort:* M–L (template plumbing M; risky wide-parameter templates need per-suite difficulty spot-checks, §6). *Verify:* Seeded reproducibility unchanged (`npm test`); simulate memory-only learner (knows answer "B") — must *fail* step ≥1 variant; simulate guesser — cannot reach Proficient/Mastered on 2 items; level copy matches stored counts.

**P0-6. Step-ladder hints with hint-depth honesty (Move 3a).**
*Change:* `Problem.hint?: string` → optional `steps?: string[]`: Hint 1 = strategy/first step only, Hint 2 = next step, last = full `solution` (existing string becomes final step, so all old generators keep working). Record deepest hint used in `Outcome`. **Designer must decide explicitly** whether a fully-hinted correct counts as clean evidence for Proficient in `recordRun` — keep "doesn't change your score" display honesty, but do not let a read-the-answer correct silently equal an unhinted correct in the mastery model. Expand hint coverage from 32/57 files as generators are touched (ASSISTments package evidence, §2.10).
*Rationale:* Khan one-step-per-click + Khanmigo no-answer tutoring (§2.1); Shute elaborated-feedback review (§2.10). Highest-value structural change touching `problem.ts` + Runner + `learning.ts`.
*Effort:* M. *Verify:* Old single-hint generators render identically (solution as final step); hint-depth stored per outcome; rule for hinted-correct documented in UI copy + unit-tested both ways before shipping the threshold change (§6: Khan's own rule undocumented — saab.org must choose its own).

**P0-7. First wrong = revise, second wrong = reveal (Move 3c, F7).**
*Change:* Generalise `tries/onWrong` (today factor-only) across typed answers: first wrong attempt → step hint + editable input (answer *not* revealed); second failure → answer + solution. Change `onWrong` signature to `onWrong(given, attempt)` so feedback can diagnose sign/unit/magnitude errors; add optional per-choice `whyWrong[]` where generators build known-error distractors (sign error, forgot +C). For multi-field, indicate *which* field is wrong without giving its value on first retry (PairBoard specificity as template). State denominator growth on similar-insert ("Added — now 6 problems", F7).
*Rationale:* Brilliant revise loop (§2.3) + Alcumus 2-try/Perseverance (§2.6) + Shute error-specific feedback (§2.10); note answer-until-correct ≈ standard feedback, not superior (Butler 2007) — so cap at one hint-led retry with existing `creditByTries` partial credit, don't loop forever.
*Effort:* M. *Verify:* Intermediate `retryMsg`/prefill never leaks the answer beyond the intended hint; factor drill behaviour unchanged; board per-pair marks unchanged.

**P0-8. Mobile: sticky-bottom primary action + 44 px hit areas (C19, C18/C10, F11).**
*Change:* On coarse/small viewports, **Check answer** (answering) / **Next problem** (feedback) sticky-bottom above SymbolBar/keyboard safe-area; Finish stays secondary. Enlarge hit areas to 44 px on coarse pointers for `.elimBtn` (32→44), `.unpair`, scratch tools (padding/min-size, glyph unchanged); raise eliminator touch opacity + pointer-aware title/aria (no "right-click" copy on touch; consider long-press to strike). Add `enterKeyHint` ("go"/"next"). Ensure focus scrolls input above keyboard + SymbolBar; prefer MathJax line-breaking/scale-down before nested horizontal scroll on ≤600 px. Tailor SymbolBar keys per answer kind (no `- / .` theatre on integer-only items — audit placeholders, C4).
*Rationale:* Thumb-zone field research + WCAG/HIG target guidance (§2.9 C18–C20); repetitive Check→Next ×20 is where reach tax compounds.
*Effort:* M (sticky bar + safe-area) + S (hit areas/copy). *Verify:* Real-device iOS Safari/Android pass (emulation insufficient, §6): Check reachable with keyboard open on longest prompt; tapping SymbolBar never dismisses keyboard; held-Enter never double-submits (timed mode, C13).

**P0-9. Contrast where lines mean something + figure-card for legacy GIFs (C17, F3).**
*Change:* Darken resting input/select borders (`.fields`, TableQuiz) and any border/gridline that itself conveys information to ≥3:1 (or add a secondary cue); `FunctionGraph` axes/grid to 3:1 when reading values is required (plus C16 table, P1); audit muted-on-`surface2/surface3` and dark-mode gridlines/focus rings before adding muted microcopy. For bank GIFs: deliberate white "figure card" in both themes (framed, not accidental slab in dark), height cap + tap-to-enlarge dialog, alt generated from bank metadata (never bare `alt="figure"` / "Picture for this question" for graph-dependent items).
*Rationale:* Computed failures 1.27:1/1.55:1 (§3); F3 choices below fold + dark-mode glare. Medium-term: re-render top-frequency graphs as `FunctionGraph` SVG (P2).
*Effort:* S (tokens/figure card) – M (enlarge dialog + alt pass). *Verify:* Recompute all token pairs (incl. dark) ≥ thresholds; calculus graph item: prompt + first choice + Check reachable without hunting at 900 px and 390 px; enlarge works by keyboard.

**P0-10. Kill the pre-marked-answer flash (F13).**
*Change:* Key choice nodes by problem index (or suppress `.choice` background transition on advance); after feedback, don't let autoFocus on Next scroll the prompt out of view on tall items (focus without scroll / scroll prompt into view).
*Rationale:* Audit F13 — split-second tint reads as "answer already marked"; trust cost out of proportion to fix size.
*Effort:* S. *Verify:* Rapid Next through MC run — fresh items render untinted at 0 ms (screenshot/CDP class check, as in audit supplement).

### P1 — Teach first, exam properly, diagnose, print

> **Status (Dec 2026): the P1 items are implemented, with the scope noted here.** Where the build differs from the text below:
> - **P1-1** `components/WorkedExample.tsx`: "Start with a worked example (not scored)" on setup. Two problems from another seed: the first worked step by step (`steps[]`, then the solution), the second a completion problem (steps shown, the learner gives the answer). Nothing is recorded. **Default on only for Grade 3 / elementary skills at Not started or Attempted**; offered but off elsewhere, because imported-bank solutions are prose, not steps (the feasibility audit in §6 still stands). No self-explanation pilot.
> - **P1-2** Setup "Show answers: After each problem / At the end (exam)", never offered on Grade 3 / elementary or timed tests. Exam: no feedback or hints, Next / Previous / "Flag to check later", a Problems grid (answered / not answered / flagged), Submit with "N unanswered, N flagged". Unanswered problems count as wrong; levels and the review queue are recorded once, at submit. Exam runs are not resumable. No time budget.
> - **P1-3** `TestDef.passMark` / `presets` / `scoreNote`. DMV: "Exam simulator" (36 questions, answers at the end), PASS / NOT YET banner, "N more to pass" in practice, "Retest your N misses". Sources disagree on the CA test (36 questions / 30 to pass vs 46 / 38, 80–83%), so the setup note says 83% = 30 of 36 and to check dmv.ca.gov. Actuarial: a "not calibrated to the SOA exams" note beside scores (no simulation preset, no topic weighting). Every results item has "Copy reference" (the problem set's link + problem number). Not done: handbook-topic links for DMV items.
> - **P1-4** Results: PASS banner where relevant → one **Next step** (weakest skill → practice it; Level ≥90% → next level; <50% → step back with an example; else the missed ones with new numbers) → **Try again?** (Same problems · Only the missed ones, new numbers (`lib/retry.ts`) · New problems) → by-skill table when the run mixed skills → what the next level takes for each skill practiced → every problem (open in exam mode, collapsed otherwise). "Saved in this browser only — back up or share a report" on results and "No account" on setup.
> - **P1-5** `components/PrintView.tsx`, from setup and results of any seeded test: Student (no answers anywhere in the page) / Teacher (key on its own page or under each problem), room to work / compact, own title and instruction line, "Version B (new numbers)", the set's link printed on the sheet; **Present** mode (big type, Reveal, arrow keys). Not done: answer-key "odds only", print preview check on paper.
> - **P1-6** Setup: options collapse to a "Set to …" line with **Customise** when there are several; "about N minutes"; "See a sample problem"; **Just practice (no end)** (stop with End test; fewer than 4 answers = partial). `?topic=<kind>` opens a test with that kind chosen. Home: the level of the most recent run is the default, two-line descriptions, a scrolling level-chip row on phones. Not done: topic chips on the home page, multi-select kinds.
> - **P1-7** Home review strip always has an action ("See what's coming" lists upcoming reviews by day) or hides; "0 due" is plain text; mixed review says it unlocks after 2 practiced topics, how many skills it can move, and that it feels harder by design; mixed picks prefer other kinds of the same test (up to two-thirds); "Reviewed N of the last 7 days" beside the streak. Not done: an auto-scheduled 7-day Proficient check.
> - **P1-8** Only the between-run stepping (tests with a Level / Degree option, see P1-4). **Not done:** `Problem.difficulty` tags across generators, the placement sampler, prerequisite links — they need per-generator content work.
> - **P1-9** `describeGraph()` (lib/graph.ts): every `FunctionGraph` gets a generated description (curve, axes, intercepts, rising/falling, marked point) and a hidden table of values. The marked-point description gives the coordinates the picture shows. Not done: the 3×3 screen-reader matrix (needs people with NVDA/JAWS/VoiceOver), descriptions for imported GIF figures.
> - **P1-10** Timed drills have "Timer: N seconds / No timer" (the same problems, untimed; untimed runs count toward levels). Results give accuracy and pace separately and compare with your own earlier timed runs only. The ≤15 s state was already colour-only.

**P1-1. Level-gated worked-example → completion → independent (Move 3b).**
*Change:* For skills at Not started/Attempted, setup defaults "Show an example first" ON: (i) unscored generated problem (extra `gen(seed)` item) with solution revealed step-by-step (reuse `steps[]`), (ii) completion problem (new numbers, final step blank via `fields[]`), (iii) normal items. Familiar+ skips (i)–(ii) (expertise-reversal). Start with hand-written Grade-3/drills; imported-bank prose solutions flagged, not force-faded (feasibility audit needed, §6). Optional pilot inside example mode only: one ungraded MC self-explanation prompt ("Why can we do this step?" / "Which comes next?") — A/B-able, not site-wide (conflicting math moderator, §6).
*Rationale:* IXL "Learn with an example" (§2.2) + IES/Barbieri g=0.48 (§2.10); near-zero content cost because `gen()` exists — saab.org's equivalent of Khan's video library (which it cannot and should not build, §5).
*Effort:* M (example slot + gating) + ongoing (steps authoring per generator). *Verify:* Example unscored (no Skill/queue mutation); gated off at Familiar+; completion grades only the blank step.

**P1-2. Exam mode with flag/skip/navigator (Move 4).**
*Change:* Setup toggle **Practice / Exam**. Exam: no per-question feedback, skip allowed, **Mark for Review** flag, **navigator grid** (answered/unanswered/flagged) to jump, optional time budget, review-before-submit screen ("3 unanswered, 2 flagged"). Results then reveal every question with explanations. Default stays Practice (immediate); Exam never default, never Grade-3-default (delayed-feedback child evidence unverified, §6). Timed-drill hygiene (C13): suppress hint/similar in timed (verify), grade-or-label the half-typed item at time-up, report "answered N".
*Rationale:* Bluebook/SOA/DMV-simulator universal expectation (§2.7/§2.8); Butler delayed-feedback MC advantage (§2.10); unlocks SAT/actuarial/DMV credibility (Area B priority #1).
*Effort:* L (Runner state machine variant + navigator + submit gate + tests). *Verify:* Full keyboard operability (flag/jump/submit without pointer); levels/queue recorded exactly once at submit; Practice mode byte-identical behaviour (seeded tests).

**P1-3. Pass-mark framing + exam-simulation presets + stable refs (DMV/actuarial).**
*Change:* Per-test optional `passMark`: setup shows "36 questions — need 30 to pass", running "need X more", results **PASS/FAIL banner** (reusable DMV + actuarial). Named presets: DMV **Exam Simulator** (real length) separate from short drills + Marathon/endless; actuarial simulation (official length+time, topic-weighted balanced sampling, grouped-vs-randomised order choice) **with calibration disclaimer** next to % (practice score ≠ pass prediction). Surface stable problem reference on feedback/missed items ("Test #seed Qn" + Copy reference) for error reports/tutor sharing. Link missed DMV items to handbook topic; rename review in DMV results ("Retest your N misses" = Challenge Bank language).
*Rationale:* §2.7/§2.8; SOA screenshot workaround proves the stable-ref need; generic % actively misleads pass/fail audiences.
*Effort:* M (passMark M/S once Exam mode exists; presets M). *Verify:* Pass figures confirmed against current official CA handbook *before* coding values (§6); disclaimer present wherever a simulated % appears; copied ref reproduces the exact item from seed.

**P1-4. Results: by-skill table + every-question review + one prescribed next action (Move 5).**
*Change:* Results stack: headline (+ pass meaning where `passMark`) → **by-skill % table** (`Problem.skill` exists; × difficulty once P1-8 lands) → review **every** question (not only misses) with explanations → **one** prescribed next action ("Weakest: X (40%) — Practise 10" / "3 skills ready to level up in Mixed review") above the neutral New/Same/Redo row. Show monotonic **progress-to-next-level** ("2 more clean runs to Proficient" from existing seen/right) — points earned, never lost mid-run; levels move down only on the results screen, as now. Soften any two-level single-test drop to one step (Khan pattern, §2.1). Promote Backup/Restore + share-report onto results/home first-run; state "No account — progress stays in your browser" on home/setup (§2.11).
*Rationale:* My Practice/PrepScholar (§2.7); IXL visibility without IXL punishment (§2.2); data already exists (Area B: cheapest credibility win after Exam/print).
*Effort:* M. *Verify:* Table totals = headline totals on mixed runs; prescription always points at a real weakest skill with items available; screen-reader order (status announcement doesn't yank past solutions, C21).

**P1-5. Print any test: Student / Teacher + Version B + spacing (+ Present mode).**
*Change:* On setup + results for *any* seeded test: **Print (Student — questions only) / Print with key (Teacher)**, answer placement (key sheet / in-context / odds-only where sensible), spacing toggle (Compact / Room-to-work), custom title/instructions line, Version maker (New numbers / Shuffled — relabel "New number" → "Version B: same topics, new numbers" with preview of p.1 before printing), universal MC↔typed toggle where the suite supports it, downloadable question+solutions set (actuarial). Add **Present mode** (big-type 1 problem + Reveal solution, jump) for projection/tutoring. Restore **Worksheet** to top nav (F6, S — do immediately, don't wait for print work).
*Rationale:* Math-Drills/Math-Aids/Kuta (§2.5) — teachers are the largest worksheet-peer audience; seeded reproducibility makes this cheap (Area B priority #2).
*Effort:* M–L (print stylesheet + version plumbing M; Present mode S–M reusing Runner). *Verify:* Real print-preview pagination + separate-page key break (unverified today, §6); Student print leaks no answers (incl. in DOM/print CSS); Version B = same kinds/options, different seed, reproducible from its printed ref.

**P1-6. Setup progressive disclosure + browsable kinds + endless Play (F10, F5).**
*Change:* One-tap smart default ("Start 10 mixed" / named **Mastery practice 5** for single-kind) with options collapsed behind **Customise** (kind select, MC/Typing, problem-range, count stay — just deferred). Show in setup: sample question preview, difficulty/time estimate. Kind **deep-links / topic chips** from home ("Calculus > Integration" lands pre-set) + multi-select kinds to mix + level chips at the top of the kind picker (topic-map pattern). Add **"Just practise (endless)"** beside Start (Alcumus PLAY; stop anytime, results on Finish). Home: default to Continue/most-recent level instead of Grade 3 (remember per-activity; shared-device note); allow 2-line test descriptions; compress mobile header/tiles so ≥2 real test links clear the fold.
*Rationale:* §2.5/§2.6 + Khan grain (§2.1) + audit F5/F10 — parity power front-loaded on first-timers; kinds invisible until a test is opened.
*Effort:* M. *Verify:* First-timer reaches Q1 in ≤2 taps with no select touched; deep-link presets survive share-link copy; endless Finish records like a normal run (partial rules P0-2 apply).

**P1-7. Review framing: scarcity, interleaving honesty, forgiving rhythm (F9).**
*Change:* Mixed review uses Khan-style unlock/scarcity copy ("unlocks tomorrow — can move 3 skills up or down") via `nextDue()/dueLabel()`; home Review strip always carries an action (even if "See what's coming tomorrow" preview) or hides; "0 Due" never renders as a live link to an empty queue. Prefer **confusable same-suite kinds** in mixed picks (category scope default) over unrelated mixes; expectation copy on mixed setup/results ("feels harder, scores lower — expected; that's what makes it stick"); label Practise → Mixed → Mastered in UI. Auto-schedule a ~7-day Proficient mixed check (due badge). Replace consecutive-day streak fragility with **weekly rhythm** ("Reviewed 3 of last 7 days") + **1 earned freeze** (Brilliant Charge pattern); milestones stay level-up-only, opt-in.
*Rationale:* §2.1/§2.3/§2.10 (interleaving similarity moderator + in-session dip; loss-punishment is the demotivating part).
*Effort:* M (pick logic + Store freeze) + S (copy). *Verify:* Day-1 user always has exactly one sensible Review action or an honest "tomorrow" preview; missed day consumes freeze before resetting rhythm.

**P1-8. Difficulty tags + between-run stepping + placement sampler.**
*Change:* `Problem.difficulty?: 1–3` emitted deterministically from generator parameters (number size, steps); mixed/review sequences standard-before-hard; `/progress` reports accuracy by difficulty; between-run stepping on results ("Next: Level 3 — 9/10 at Level 2" / "Step back to Level 1 with examples"), defaulting Level from stored skill level (today only 4 drills expose Level). Optional 4–10-item **placement sampler** per big suite (Grade 3, HSM, calculus) seeding initial levels (reuse `pickMixed`) — removes the all-Not-started cold start. Prerequisite links: after 2–3 misses on a kind, "Practise [prerequisite] first" (Grade-3/calculus orderings first; recommendation only, never gating).
*Rationale:* Mindspark right-level evidence + IXL Diagnostic scaled down (§2.2/§2.10); honest limit: no IRT/CAT client-only (§5). Target ~70–85% practice success as *heuristic only* (Wilson caveat, §6).
*Effort:* M–L (tags L across generators; stepping/sampler M). *Verify:* Difficulty monotonic vs audited item samples per suite; sampler seeds only skills it touched; within-run generation untouched (batch `gen(seed,n,opts)` preserved).

**P1-9. Graph & image accessibility + AT matrix (C16/C15/C14).**
*Change:* Replace generic `aria-label="Graph of a function"` with generated descriptions (family, intercepts, marked-point coordinates, increasing/decreasing, axis ranges) + visually-hidden (x, f(x)) sampled table so graph-reading is answerable non-visually where the skill allows; prioritise descriptions for graph-dependent bank images (or equivalent text problem). Trial MathJax Explorer **only** in prompt/solution prose (keep out of choice buttons/tab order). Execute the **3×3 AT matrix** (NVDA+MathCAT/Chrome, JAWS/Chrome, VoiceOver/Safari) × (fraction prompt, math choice buttons, feedback solution); fix double-reading/silence; ensure `role=status` feedback doesn't re-announce whole SVG subtrees. Resolve the `[null,null]` aria-label timing finding (artifact vs defect).
*Rationale:* §2.4/§2.9 C14–C16 — presence of aria-labels proves nothing about announced experience.
*Effort:* M (descriptions/tables) + S (matrix execution; human AT time, not code). *Verify:* Matrix pass/fail recorded per cell before any WCAG claim; multi-select announces "select every correct answer" + checked state (C21).

**P1-10. Timed-drill kindness (C12).**
*Change:* Timed setup explicitly offers **"Same problems, no timer"** twin; soften ≤15 s urgent state (colour only, no flashing; respect `prefers-reduced-motion` — already global); results report accuracy *and* pace separately vs the learner's own history, never a normative rate; one-tap missed review from timed results (already lists misses — surface it).
*Rationale:* Mixed anxiety evidence honestly presented (§2.9); current safe design (hideable timer, mastery-excluded) preserved.
*Effort:* S. *Verify:* Timed runs still excluded from mastery tracking; untimed twin generates the identical item sequence for the same seed.

### P2 — Manipulatives, ladders, and polish (after P0/P1 prove out)

> **Status (Dec 2026): the P2 items are implemented with the scope noted here.**
> *Follow-up (Dec 2026), the earlier "not done" parts:*
> - **Match-the-line:** a "Draw the line" kind in Coordinate Plane (`components/LineInput.tsx`). Two points can be placed by click, drag, Tab plus arrow keys, or four number boxes. Nudges cover slope vs intercept vs direction.
> - **Typed function vs target:** a wrong typed polynomial (factor drill) is drawn against the answer, and the label says where they cross the axes (`components/FunctionCompare.tsx`).
> - **Estimate first:** an optional, unscored "about how big?" for number answers, compared with the answer after checking.
> - **Wrong choices explained:** numeric multiple-choice distractors are named by the slip they look like (sign, power of ten, upside down, one away: `choiceWhy`). In the confidence experiment, such a pick is pre-tagged "Slip".
> - **Vocabulary memory aid:** Latin/Greek word parts by spelling (`lib/wordparts.ts`). Ambiguous parts were removed, and every match in the SAT and TOEFL lists was checked by hand; known false matches are excluded.
> - **Actuarial:** an Exam FM simulation (30 problems, 2½ hours, the SOA format since Oct 2022). Exam simulations can be grouped (bank order keeps related templates together) or shuffled. MFE, MLC and C were retired in 2018, so they have no simulation.
> - **"Didn't know"** misses get a worked example of the same kind before the problem in the next review.
> - **Still not done: DMV "why it's wrong".** 579 questions would need explanations checked against the current California Driver Handbook. Unverified road-rule explanations could teach wrong rules.
> - **P2-1** `FunctionGraph` traces every curve (pointer, tap, or Left/Right with Shift for bigger steps; readout plus a polite live region) and has optional a/b sliders ("Play with the graph" under a solution). A bare grid has no trace, because pointer coordinates would give the answer away. Graded **place-the-point** (`Problem.plot`, `components/PlotInput.tsx`): click/tap, drag, arrow-key nudge, and x/y number boxes kept in sync (WCAG 2.5.7), with the nudges "check the order", "x is right; check y" and "check the sign". It is used by a new original test, **Coordinate Plane: Plot Points** (plot a point, point on a line, reflect a point). Interpretive feedback for wrong numeric answers: a number line, or fraction bars (`components/AnswerPicture.tsx`). Not done: match-the-line (two points), plotting a typed function against the target, the estimate-first step.
> - **P2-2** **Problem log** (Progress → Problem log, `lib/problemlog.ts`): the last 500 problems answered in tests and reviews, rebuilt from their references with the solution; filter to "missed only" or by test; included in the backup. MATHCOUNTS: **Sprint round** (30 problems, 40 minutes) and **Target round** (8 problems, 24 minutes, where the competition gives 6 minutes per pair) presets, using exam mode with a time limit that submits at 0. A **ladder** card (School → Chapter → State → National) from your four topic levels. The rung names are the competition's; the thresholds are this site's (official ones are login-gated, §6), and the card says so. Actuarial: an **Exam P simulation** preset (30 problems, 3 hours). Not done: grouped-vs-random order (the bank has no topic tags within an exam), other exams' simulation lengths.
> - **P2-3** Exam date on /review: the rest of each problem's ladder is squeezed to fit before the date; nothing is scheduled after it; setting it pulls later reviews in; clearing it restores each problem's normal gap from its last answer. Steps are never changed (`scheduleDue`, `refit`).
> - **P2-4** Vocabulary: a wrong pick says whose meaning it was ("“rear; encourage” is what “foster” means"): `Problem.whyWrong`, the per-choice pattern P0-7 asked for. English words can be looked up in the site's Webster 1913 dictionary, loaded on request; its entries often carry an example ("as, …"). The vocab solution no longer repeats the banner. Progress: "Browse tests" is the only primary action when empty, no orphan KPI, level rules as a list, "All of this test" instead of "Whole test". Dark mode: the theme button is in the test bar (the site header is hidden there), and the dark progress track is visible. Not done: mnemonics (the banks have none); `whyWrong` for DMV and the math banks (it needs content per distractor).
> - **P2-5** MathLive spike (0.111.4, checked in a scratch folder; not added to the site). **No-go for now**:
>   - **Size:** about 230 KB gzipped JavaScript, plus about 300 KB of KaTeX fonts and 240 KB of sounds. That is roughly as large as the biggest chunk the site serves today, and it would be needed for a few typed answers.
>   - **CSP:** it runs under `'self'` if the fonts and sounds are self-hosted: no `eval` or `new Function`. Its one `blob:` use is the optional cloud read-aloud, which would stay off. It uses `adoptedStyleSheets` and `innerHTML`, which the current CSP allows.
>   - **Equivalence:** answers can be exported as ASCII math, which maps onto the `poly.ts` input format, so the grading equivalence is feasible.
>   - **Screen readers:** untested; it needs people with NVDA, JAWS or VoiceOver.
>   - **Why not now:** the site has no typed expression family where slash input plus the echo falls short. Revisit if such a family is added.
> - **P2-6** An opt-in experiment, labelled as one and off by default (/review → "Experiment: ask how sure I am"). In reviews it asks "Sure / Guessing" before checking, and after a miss "Didn't know / Slip / Guessed". A confident miss is called out and comes first in the next review. A slip goes one step back on the ladder instead of to the start. Levels never depend on these answers. The local measure on /review shows, for each tag, how often the next review of that problem was right, so the experiment can be judged before it is kept. Not done: sending "didn't know" through the worked example, and inferring the error from the chosen distractor (it needs `whyWrong` in the math banks).

**P2-1. One reusable trace/slider graph (hint layer first, graded second).**
*Change:* Single component on `FunctionGraph`/`lib/graph.ts` (already parameterised a,b): hover/tap/keyboard trace with (x, f(x)) readout (+ aria-live coordinates — 80% of Audio Trace value without WebAudio); optional a/b sliders in hint/solution so worked solutions can be played with. Only then, graded variants: place-the-point (click/arrow-nudge to (x,f(x))) and match-the-line (two draggable points → m/b tolerance) — each with keyboard + numeric-field equivalents; static items remain the printable/accessible fallback. Interpretive feedback where pictures exist: plot typed function vs target, fraction as filled bar, estimate on number line *before* the Correct/Not-quite banner; unscored estimate-first step ("About how big?") on word problems.
*Rationale:* Desmos/Brilliant (§2.3/§2.4, C7/C8) — manipulation tests the concept, static reading only decoding; one component prevents the per-test scope explosion.
*Effort:* L. *Verify:* Every pointer interaction completable by keyboard alone (WCAG 2.5.7); printed fallback identical skill; no CSP/Desmos embed required.

**P2-2. MATHCOUNTS ladder + actuarial order choice + problem log.**
*Change:* Optional School→Chapter→State→National ladder unlocked by local mastery + Sprint/Target presets + single PLAY CTA (§2.6); SOA grouped-vs-randomised order choice in simulation presets (P1-3 extension); personal **problem log** (revisit any past problem + solution, Alcumus pattern) from Progress.
*Rationale:* Audience-faithful progression without accounts; log closes the "only current-run misses" gap.
*Effort:* M each. *Verify:* Unlock thresholds verified against official help before copying numbers (login-gated today, §6); log refs reproduce items from seeds after Store migration.

**P2-3. Exam-date-aware spacing.**
*Change:* Optional local "exam/test date" on `/review` compressing the 1/3/7/16/35 ladder to fit before the date (Cepeda gap-scales-with-horizon, §2.10). No FSRS (§5).
*Rationale:* Horizon awareness without scheduler complexity; expanding≈uniform means schedule *shape* investment is wasted, deadline *fit* is not.
*Effort:* M. *Verify:* No item scheduled after the exam date; clearing the date restores default ladder without losing steps.

**P2-4. Content-depth polish (F14, F16, F15).**
*Change:* Vocab: example sentence + distractor `whyWrong` + mnemonic where the bank supports it (feedback must stop repeating the banner verbatim). Progress copy: demote "Restore a backup" for no-data users, un-orphan the KPI row, expand level rules into scannable lines, rename "Whole test". Dark: theme toggle reachable in exam focus mode; visible dark progress track.
*Rationale:* Audit LOWs — cheap comprehensibility wins once structural work lands.
*Effort:* S–M (vocab M = content). *Verify:* Vocab wrong-answer screen teaches something the banner didn't; empty-state primary action is Browse tests alone.

**P2-5. Structured-editor spike (only if expression input grows).**
*Change:* Pilot **MathLive** in *one* future derivative/integral family; verify bundle size, CSP (`self`), keyboard/screen-reader behaviour, and LaTeX→`poly.ts` equivalence mapping before any wider adoption. Fraction-box entry only for algebraic fractions (C3); slash+echo remains default.
*Rationale:* C6 (§2.9) — structured entry wins for radicals/exponents/nested fractions, loses on speed/weight for the numeric majority.
*Effort:* M (spike) / L (adoption — requires new evidence). *Verify:* Spike report with go/no-go on the four checks above; seeded tests + print fallback unaffected.

**P2-6. Optional confidence / error-tag experiments (judgment, not evidence — label as such).**
*Change (review only):* Optional Sure/Guessing toggle; flag high-confidence misses "You were sure — study this solution", prioritise in due ordering (today purely overdue-ratio). One-tap error tag (Didn't know / Slip / Guessed): slips retire sooner, didn't-know routes via example-first. Prefer inferring error from chosen distractor (`whyWrong`, P0-7) over asking.
*Rationale:* Hypercorrection extrapolated from verbal items (§6) — ship only as a measured experiment with an off switch.
*Effort:* M. *Verify:* Pre-registered local metric (variant-pass rate for tagged vs untagged) before keeping; never gate levels on self-report alone.

---

## 5) Things explicitly NOT to do (with reasons)

1. **Do not copy IXL's live, losable SmartScore or open-ended "grind until the score" sessions.** One typo in the Challenge Zone costs 10+ questions to recover; parents/reviewers call it stressful/repetitive (§2.2). If a live meter ever ships, it must be monotonic within a run (earned, never lost); levels move down only on the results screen. Keep fixed-length sessions for closure and the current "N right" pill.
2. **Do not add XP, Leagues, leaderboards, avatar economies, or volume badges.** Impossible without accounts — and contradicted by evidence: leaderboard+badges ended *lower* on motivation/final exam (Hanus & Fox 2015); expected task-contingent rewards undermine intrinsic motivation (Deci et al. 1999); users farm easy repeats (Mogavi/Duolingo) (§2.10). Keep A8: opt-in, milestones for level-ups only, informational competence feedback (progress-to-next-level, items retired). Copy Brilliant's *forgiveness* (freeze/tiny bar), never its *competition*. Same verdict for Alcumus secret/-XP achievements (§2.6).
3. **Do not build a Khan-style video/article library.** saab.org has no teaching-content pipeline; *generated* worked examples from `gen()` are its equivalent (P1-1) at near-zero marginal cost. A video library would be the largest possible spend for the least differentiated asset.
4. **Do not replace typed input wholesale with MathQuill/MathLive, and do not embed Desmos/GeoGebra by default.** 90%+ of answers are numeric/short text where input + SymbolBar + echo (P0-4) is faster, lighter, CSP-friendly, and test-covered; embeds add weight/CSP risk and trivialise graph-reading items (§2.9 C6/C9). Structured entry only as a single-family spike (P2-5); calculator off *by design with stated reason* on graph tests.
5. **Do not adopt Desmos's no-mastery/no-streak progress model.** Its absence of scores is a classroom-discussion stance, not transferable to a solo test site (§2.4). Borrow Desmos *feedback style* (interpretive visuals, estimate-first, keyboard trace), not its progress model. Symmetrically, do not make delayed feedback the default — immediate elaborated feedback stays default; delay lives only in optional Exam mode for older/exam-prep suites (Shute/Butler, §2.10; child delayed-feedback evidence unverified, §6).
6. **Do not invest in FSRS/complex schedulers, full IRT/CAT, or within-run adaptivity theatre.** Expanding ≈ uniform intervals (Latimier); IRT/CAT needs a response corpus a client-only anonymous site cannot have — say so rather than faking precision (§2.10). Between-run stepping + difficulty tags (P1-8) is the honest version. Do not present BKT 0.95, Khan 70%/100%, or the Wilson "85% rule" as derived optima — they are conventions/heuristics (§6).
7. **Do not market quizzing/spacing as "proven for math" without the math-specific caveat.** Math-only testing effect g=0.18 (CI crossing zero) vs general g=0.74 (§2.10); Khan dosage gains are correlational. Claims on-site must pair retrieval with worked solutions/varied problems and avoid causal promises.
8. **Do not migrate MathJax → KaTeX for speed without an equivalent speech layer.** KaTeX/Temml generate no spoken text; MathJax+MathML/MathCAT is the mature accessible path (§2.9 C14). Do not enable MathJax Explorer inside choice buttons (tab-order pollution) — prose only (P1-9). Do not clone full Audio-Trace sonification before descriptions+tables+trace (diminishing returns ordering).
9. **Do not switch to `type=number`, rely on `inputmode` for minus, or key SymbolBar off the answer value.** Spinner/locale/step traps; iOS/Android omit minus (§2.9 C5); keys-by-value would leak the answer — `lib/keys.ts` keys-by-type is a correctness property, not a style choice.
10. **Do not gate progression on timed scores, add normative speed targets ("should do X/minute"), or make timed the only fluency route.** Mixed anxiety evidence + working-memory cost (§2.9 C12). Timed stays optional, brief, hideable, self-referenced, mastery-excluded (P1-10).
11. **Do not add accounts, paywalls, or email gates before results to "match" Alcumus/PrepScholar/DMV clones.** Free peers market *against* those gates ("No signup required"); saab.org already wins here (§2.8/§2.11). Solve the real cost (cross-device loss fear) with visible Backup/Restore + share-report, not identity.
12. **Do not build bespoke Brilliant-style widgets per concept/test.** One reusable trace/slider component (P2-1) or nothing; per-test interactives are a scope explosion that breaks seeded grading, print fallback, and accessibility parity.
13. **Do not ship drag-only interactions, colour-only meaning, or 24 px-as-target design.** WCAG 2.5.7 requires the tap alternative PairBoard already models; right/wrong already pairs colour+text — keep both. 24 px is a legal floor; design to 44–48 px (§2.9 C10/C17/C18).
14. **Do not force-fade imported-bank prose solutions or blanket self-explanation prompts.** Auto-fading HTML prose is unreliable (content audit first, §6); math self-explanation moderator may be null/negative (Barbieri conflict) — pilot inside example mode only (P1-1).
15. **Do not re-do A1–A8 or re-litigate fixed audit items.** Spaced queue, mixed review, Khan levels, immediate solutions, similar/redo, opt-in rewards exist; category-tabs and cryptic seed copy are already fixed in the current build (§3). Effort there is waste; the gaps are §4.

---

## 6) Open questions / unresolved

*No recommendation above depends on these being resolved in a particular direction; where a choice is forced, §4 flags it as an explicit designer decision. Grouped by source report; nothing here was papered over in §2–§4.*

**From Area A (Khan/IXL/Brilliant/Desmos):**
- Khan hint scoring is undocumented in the help centre (does hint use block Proficient?) — only secondary/community claims. saab.org must choose its own hint-depth rule (P0-6 decision point).
- IXL SmartScore exact formula and any time-decay/spaced resurfacing of mastered skills are proprietary; zone behaviour rests on IXL's own blog + Guide PDF, not independent audit.
- Brilliant publishes no SRS intervals or adaptive weights beyond the qualitative skill-graph description; Koji tutor (2026) not hands-on verifiable without account/paywall.
- No logged-in hands-on walkthrough of Khan/IXL/Brilliant/Desmos Classroom (paywalls/accounts); claims rest on primary help/blog/design-code pages + flagged secondary/community sources. Khan badge/streak-wipe claim is a community post — weaker source, flagged in §2.1 synthesis.
- Khan Mastery Challenges availability contradicts itself across two current help articles — mechanic transferable, product availability unresolved.

**From Area B (peer drill/test sites):**
- Alcumus / MATHCOUNTS Trainer in-app details (2 attempts, give-up, quest timers, unlock thresholds) from help/wiki/app-store copy, not operation — verify thresholds before copying numbers (P2-2).
- Bluebook app and SOA sample engine not run — tools/results from official descriptive pages + Quick Start PDF.
- Math-Aids per-generator controls (ranges, instruction line) from homepage + secondary comparisons — spot-check one generator before spec (P1-5/P1-6).
- No screenshots/headless captures in Area B — layout/hierarchy claims are text-described features only.
- DMV pass marks vary by clone/state/year (CA 83% / 36–46 Q seen) — confirm current official CA Class C length + pass score from dmv.ca.gov handbook before implementing `passMark` values (P1-3 gate).

**From Area C (interaction design):**
- No device verification (grant was reads + web only): sticky-bottom Check, iOS keyboard/SymbolBar overlap, PairBoard long-board scrolling, held-Enter double-submit are code-inferred. Run `scripts/browser-sweep.mjs` + manual iOS Safari/Android pass (P0-8 verify).
- No live AT testing: NVDA+MathCAT/JAWS/VoiceOver announcement inside choice buttons, PairBoard tiles, `role=status` feedback unverified; Explorer on/off needs the P1-9 matrix.
- Khan math-input npm page 403 — features via jsDelivr README mirror + snippets; Perseus Interactive Graph SR-tree internals via snippets/docs links, not source — needed before copying its graph-a11y model (P2-1).
- Contrast audit partial: muted-on-surface2/3, dark gridlines on forced-white media stage, focus-ring on tinted feedback, choice-image legibility still need exhaustive pairs (P0-9).
- `parseAnswer` `-0 1/2` sign edge inferred by reading, not executed — unit probe required (P0-4); eliminator/unpair pixel sizes from CSS padding, not browser-measured.
- MathLive/MathQuill + Desmos/GeoGebra not prototyped vs CSP/bundle/determinism/print — P2-5 spike, not adoption. Desmos Classroom authoring/licensing cost not evaluated.

**From Area D (self-audit):**
- Review session unexercisable (items due tomorrow by design; `dueItems=0` all session) — `/review` due-flow, mixed review, streak/milestone earning unaudited as a user. Re-walk with time-travelled/fixtured due items before shipping P0-5/P1-7.
- Timed flow, PairBoard, Grade-3 picture lessons, TableQuiz, CustomVocab upload: catalog/setup spot coverage only.
- Printed worksheet pagination/answer-key break unverified (on-screen print mode only) — P0-3/P1-5 print-preview gate.
- MathJax speech `aria-labels [null,null]` at capture instant — timing artifact vs defect unresolved (P1-9); no screen-reader pass performed.
- Mobile evidence emulated (CDP 390×844) — real iOS keyboard occlusion + finger accuracy on 32 px eliminators unverified (P0-8 real-device gate).
- Production parity: audit used local :3100 build that changed mid-walk to an uncommitted redesign; production presumably still pre-redesign — re-walk after deploy (F5/F6).

**From Area E (learning science):**
- Barbieri et al. 2023 self-explanation moderator in math worked examples: secondary sources conflict (overall g=0.48 verified; sub-effect reported negative in some summaries); full-text PDF not text-extractable on host (no pdftotext/pypdf); PubMed pages hit cookie walls (effect sizes cross-checked via PsycNET/ERIC/publisher snippets). Verify before quoting any sub-effect; §2.10 quotes none. Rohrer WWC + Khan help *were* fetched in full.
- No verifiable optimal numeric mastery threshold for an anonymous mixed-age multi-subject site: BKT 0.95 / Khan 70%/100% are conventions; recommended ≥4-items / 2-day rule (P0-5) is a reasoned reliability floor, not a trialled optimum.
- Hypercorrection/confidence evidence is general-knowledge verbal items, not math procedures — transfer extrapolated (P2-6 labelled judgment).
- Wilson 85% rule is gradient/perceptual theory, not classroom math — any success band is heuristic (P1-8).
- Faded-example feasibility for imported banks (`Problem.html` prose) untested — content audit of `data/banks` solution formats before promising coverage (P1-1).
- Isomorphic-variant difficulty equivalence assumed, not proven: wide-parameter templates may yield much easier/harder variants; `npm test` grades correctness, not difficulty — per-suite spot-checks required (P0-5).
- Delayed-feedback effects in children/Grade 3 specifically unverified (adult/older-student labs) — hence Exam mode restricted from Grade-3 defaults (P1-2).

**Designer decisions explicitly owed (not resolvable by more desk research):**
1. Hint-depth rule: does a fully-hinted correct count toward Proficient? (P0-6) 2. Partial-run policy: discard vs label below 50% answered? (P0-2) 3. Single-test level-drop: confirm one-step softening? (P1-4) 4. BKT-lite `pKnow`: adopt internally or keep pure count thresholds? (§2.10; only if legibility survives) 5. Explorer-in-prose: ship or not, pending AT matrix? (P1-9)

---

*Suggested build order inside §4 (dependency-respecting): P0-1/P0-3/P0-10 (S trust fixes) → P0-2/P0-4/P0-8/P0-9 → localStorage Store bump bundling P0-5 (`template`, variant counts) + P0-6 (hint depth) → P0-7 → P1-1 → P1-2 → P1-3/P1-4 → P1-5 (restore Worksheet nav immediately, independent) → P1-6/P1-7 → P1-8/P1-9/P1-10 → P2 in listed order. Key files for implementers: `lib/problem.ts`, `lib/learning.ts`, `lib/review-gen.ts`, `lib/grade.ts`, `lib/keys.ts`, `lib/graph.ts`, `components/Runner.tsx`, `components/PairBoard.tsx`, `components/FunctionGraph.tsx`, `components/SymbolBar.tsx`, `app/globals.css`, `docs/UX_RESEARCH.md` (A1–A8 history).*


---

# Appendix A — Pass A: evidence, parameters and implementation notes

*Items were numbered P1–P8 when written; renamed A1–A8 here so they don't
collide with Pass B's P0-n / P1-n / P2-n.*

### Status: A5–A8 implemented

**A5. Math speech for screen readers.** MathJax 4 now adds a spoken
`aria-label` and an `aria-braillelabel` to every formula. For example, ¾
reads as "three fourths, math", and a limit reads as "lim over t right
arrow 0 of the fraction with numerator …".
- **How it fits the CSP.** MathJax starts its speech engine from a `blob:`
  worker, which the CSP blocks. `components/MathText.tsx` replaces the
  adaptor's `createWorker` with one that loads `/mathjax/sre/boot.js`, a
  two-line file that `scripts/copy-mathjax.mjs` writes. `worker-src` falls
  back to `script-src 'self'`, so **the CSP is unchanged**. This was option
  (a) of A5.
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

**A6. Progress report** (`/progress/report`, `lib/report.ts`)
- **What it shows:** sessions, accuracy, skills by topic with their
  levels, problems due, and the 15 most recent sessions.
- **Print.** "Print or save as PDF" uses a print stylesheet.
- **Share.** "Copy a link" puts the report *in the URL fragment*
  (base64url JSON), which browsers never send to a server. A shared link
  is a snapshot.
  - Links from anyone are validated field by field, and broken ones show
    an error.
  - React escapes every string, so a crafted link can't inject markup.
- **Backup** was renamed in A3 (download and restore, with levels and the
  queue).

**A7. Worked solutions stay central.**
- Solutions still show after every answer. They are deliberately not
  collapsed: the evidence favours studying worked solutions, and testing
  alone is weak for math.
- **"Try a similar problem."** After a miss, this button inserts a fresh
  problem of the same skill (new numbers, the same lesson or topic) as the
  next problem. It counts like any other problem and is recorded with its
  own reference, so a miss joins the review queue.
- **Hints:** "Show hint" now says it doesn't change your score
  (judgment 7).

**A8. Rewards: opt-in and tied to learning.** One checkbox on
`/progress`, off by default.
- **Review streak:** consecutive days with a *review or mixed review*.
  Starting tests doesn't count, so the streak can't be farmed with easy
  repeats.
- **Milestones** are earned only by level-ups: First Proficient, First
  Mastered, Five and Twenty Mastered, and Topic Mastered (every lesson of a
  topic, at least 3).
- Newly earned milestones and the streak appear on the results screen.
- No leaderboards and no points.

### Status: A1–A4 implemented

A second, narrower round of research fixed the parameters. Choices that
are our own are marked as such.

**A1. Review queue** (`lib/learning.ts`, `/review`)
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

**A2. Mixed review**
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

**A3. Mastery levels.** One level per skill (a suite kind, a Grade 3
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

**A4. Phone keypads** (`lib/keys.ts`, `components/SymbolBar.tsx`)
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

### Where the site stands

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

### Recommendations, prioritized

#### A1. A "Review due" queue: missed problems come back on a later day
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

#### A2. Mixed review across topics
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

#### A3. Mastery levels that can go up and down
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
  per-problem records in A1.
- **Earning "Mastered".** It comes only from review-queue or mixed-review
  runs (A1/A2), so mastery means *retained*.
- **Replace the ✓ ≥80% badge.** The current badge is a best-ever score,
  which never decays and overstates what the student knows now.
- **On the topic page,** show the per-lesson levels as a row of small
  segments. That tells the student which lesson to pick next.

#### A4. Typed answers on phones: fix the keyboard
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

#### A5. Turn math speech back on for screen readers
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

#### A6. A summary page for parents and teachers (no accounts)
**Evidence (medium, indirect).**
- In a randomized trial with 2,850 seventh graders, ASSISTments (timely
  feedback and hints, plus organized teacher reports) raised end-of-year
  standardized math scores by about +9 percentile points (WWC)
  ([Roschelle et al. 2016, *AERA Open*](https://doaj.org/article/dc037532ddfe4002a568a5f14411e4f1)).
- The trial tested the whole package, so the report's own contribution
  isn't isolated.

**What to build:** a printable "Progress report" view of `/progress`, with
a print stylesheet. It would show:
- each topic with its lesson mastery levels (A3);
- the problems currently due (A1);
- recent sessions;
- the date range covered.

Two ways to share it without a server:
- **Print or PDF**, through the browser.
- **A compact share link**: the summary encoded in the URL fragment, which
  is never sent to the server.

The existing Export/Import JSON already covers moving progress between
devices. Label it "Back up / restore" so parents find it.

#### A7. Keep worked solutions central, and don't oversell testing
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

#### A8. Rewards, if any: optional, small, and tied to learning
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
  A1, not "tests started".
- **Tie badges to level-ups**, such as the first time a lesson reaches
  Mastered. Never award them for volume.
- **Skip leaderboards.** There are no accounts, and the evidence gives no
  reason to add them.

---

### Judgment-level suggestions (no verified evidence)

These come from reading the code and from general UX practice. They are
cheap, but unvalidated.

1. **Make the start of a session clearer.** On the home page, put a
   "Continue" row above the categories: the last test, review due (A1), and
   the next suggested lesson (A3). It replaces the current 3-chip "Recent"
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
   choices, keep `numeric` keypads (A4), and consider read-aloud of the
   prompt with the browser's built-in `speechSynthesis`. That works under
   the CSP, needs no network, and is separate from MathJax speech (A5).
7. **Explain "Hint".** Hints are free and not recorded. Either say so ("Hints
   don't affect your score"), or record hint use and show it in results.
   Being transparent matters more than which of the two is chosen.

---

### Suggested order of work

| # | Item | Size | Depends on |
|---|---|---|---|
| 1 | A4 keypad / symbol bar | S | – |
| 2 | Per-problem miss records in `lib/progress.ts` (schema v2, migrate v1) | S | – |
| 3 | A1 Review-due queue and home card | M | 2 |
| 4 | A2 mixed review from practised topics | S–M | 2 |
| 5 | A3 lesson mastery levels (+ results breakdown, judgment 4) | M | 2, 3 |
| 6 | A6 printable report, relabel backup/restore | S | 5 |
| 7 | A5 MathJax speech under the CSP | M | – (independent; needs AT testing) |
| 8 | A8 optional streak / level-up badges | S | 3, 5 |

Each step should keep the existing quality gates:
- `npm test` covers every option combination and many seeds, so the review
  generator needs a determinism test like `checkChapter`.
- A browser sweep on the touched tests.
- No change to the CSP beyond `worker-src 'self'` (P5a).

### Open questions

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

### Sources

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
