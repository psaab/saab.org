# The playful look of the Grade 3 and Elementary tests

Every test of the Grade 3 and Elementary levels (18 and 24 of them, `lib/levels.ts`; the levels are
listed in `KID_LEVELS`, `lib/kid.ts`) is shown as a small quest, not
as a plain test page. The problems, the grading, the levels and the review queue are exactly the
same: this is a layer of presentation.

## What a child sees

- **A place and a buddy.** "Reading a Clock" is The Clock Tower with Tick the owl; "Long
  Division" is The Pirate Share-Out with Captain Whiskers. The buddy says one line of story on
  the first screen. Each quest has its own colour.
- **Something to collect.** Every right answer collects one thing (a bell, a gem, a slice of
  pizza). A trail above the problem has one place per problem and fills as the run goes. A timed
  drill shows a counter.
- **A buddy that reacts.** It cheers a right answer (with confetti), counts a streak from three
  in a row, and after a miss says something kind before the worked solution. It never says
  "wrong".
- **The idea, told as a secret.** Under the story the buddy tells its "secret": the one idea
  the test is about, in a child's words ("The short hand points to the hour. The long hand
  shows the minutes: each number it passes is 5 more minutes."). After a miss the secret comes
  back above the worked solution.
- **A toy to play with the idea.** Below the start button is a small hands-on toy with no
  score: a clock to wind, a pizza to cut and colour, coins to share out among friends, a ruler
  with an arrow to slide, blocks of hundreds, tens and ones, a square builder, a number sorter
  that shows a number's factors (a prime makes only one long row), counters to add, and a shape
  maker. Each says in numbers what its picture shows, and asks one question to try ("Can you
  colour one half in three different ways?").
- **Something true to take away.** The finish tells one "Did you know?" fact about the topic,
  a different one the next time.
- **A finish with a prize.** Stars and a sticker: gold from 90% right, silver from 70%, bronze
  for finishing. A sticker only ever gets better. A run ended before half the problems, or a
  retry of misses, wins none.
- **A sticker book** on the home page, one for each of the two levels, with a place for every quest. The
  list of tests there shows each quest's name and sticker.
- **Fewer grown-up controls.** The first screen keeps the kind and the number of problems and a
  big "Let's go!"; the worked-example and estimate switches, endless practice, the share links
  and print are under "More settings (for grown-ups)". Cross-out buttons and the keyboard hint
  are hidden while a problem is open.

The two fill-in tables (addition, multiplication) collect one thing per right box; the sticker
there is gold for a table right at the first check, silver at the second, bronze after that.

## Where it lives

| File | What |
|---|---|
| `lib/kid.ts` | The quests (`QUESTS`: place, story, collectable, buddy, hue), sticker steps (`tierOf`), the sticker store, what the buddy says |
| `components/kid/Toys.tsx` | The nine toys (`ToyBox`), one per kind in `TOYS` |
| `components/kid/Kid.tsx` | The drawings and pieces: `ItemIcon`, `Buddy`, `KidHero`, `KidTrail`, `Confetti`, `KidFinish`, `StickerBadge`, `StickerBook`, and `useKid` |
| `app/kid.css` | All of its styles, under `.kd` or a `.kd*` class |
| `components/Runner.tsx`, `components/WorkedExample.tsx`, `components/special/TableQuiz.tsx` | Show those pieces when `useKid` gives a quest |
| `app/page.tsx` | The sticker book and the quest names in the Elementary list |
| `tests/kid.test.ts`, `scripts/kid-check.mjs` | Checks (below) |

The buddies are the pets of `/play` (`components/play/Pet.tsx`); the collectables are SVG drawn
in `ItemIcon`. No emoji and no image files, so it looks the same on every device.

Stickers are kept in `localStorage` under `saab-kid-v1` (`{ off?, stickers: { <test id>: { tier,
when, runs } } }`). The Progress page's backup, restore and "delete everything" include it.

## Adding a test to one of these levels

Add its quest to `QUESTS` in `lib/kid.ts`, and what it teaches to `LEARN` there (the secret, two
or more facts, and which toy). Those lines are statements of mathematics: check that each is true.
`tests/kid.test.ts` fails until every test of the two levels
has one, with a place and a buddy no other quest uses. A hue between 36 and 75 (yellow) is
refused: white text on it cannot be read.

## Turning it off

- **On one device:** "More settings (for grown-ups)" → "Use the plain look on this device" on
  any Elementary test. "Switch to the playful look" on the same page brings it back.
- **For the site:** set `KID_TESTS = false` in `lib/features.ts` and deploy. The Elementary
  tests then look like every other level's. Stickers already won stay in the browser.
- **For good:** delete `lib/kid.ts`, `components/kid/`, `app/kid.css` and the lines that use
  them (search for `quest` and `useKid`).

## Checking it

`npm test` checks the quest data and the sticker rules. `scripts/kid-check.mjs` plays every
Elementary test in headless Chrome, with one miss, and checks each step: the first screen, the
worked example, the trail and the buddy on every problem, confetti only for a right answer, the
finish, the saved sticker, the sticker book, and the switch to the plain look and back. It
saves a screenshot of every step.

`scripts/kid-webkit.mjs` opens every quest in WebKit (Safari's engine) at iPad and iPhone sizes, answers a
problem, plays one quest to its sticker, and checks for sideways overflow, text fields Safari
would zoom into, and page errors. It runs in Playwright's Docker image; the command is at the
top of the file.

```
npm test && npm run build && npm run serve:static
node scripts/kid-check.mjs http://172.18.0.1:3100 /tmp/kid          # tablet size
PHONE=1 node scripts/kid-check.mjs http://172.18.0.1:3100 /tmp/kid-phone
DARK=1 ONLY=primes,shapes node scripts/kid-check.mjs http://172.18.0.1:3100 /tmp/kid-dark
```

## Grade 3

The Grade 3 quests use the same pieces, with four toys of their own (`components/kid/Toys.tsx`):
the piggy bank (coins that add up to dollars and cents), the measuring jug (milliliters and
liters), the meter stick (centimeters and meters) and the pet survey (a bar graph to change).
`LEVEL=grade3 node scripts/kid-check.mjs <base> <outdir>` plays all 18 of them (add `LOCALE=fr`,
`es` or `ar` for another language: docs/I18N.md).
