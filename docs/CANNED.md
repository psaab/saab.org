# Canned problems: how to add hand-written problems

A **canned problem** is a fixed problem written by hand, kept as data in
`data/canned/<bank>.json`. It is the third kind of content, next to the imported
templates (`data/banks/`, regenerated from the original Perl) and the generators
(`lib/tests/`). The code is in `lib/canned.ts`. The background is in
`docs/ADMIN_RESEARCH.md` §2.

## Add problems in four steps

1. **Write the items.** Append them to an existing bank in `data/canned/`, or start a new
   file whose `"bank"` equals its file name. Copy an item from
   `data/canned/word-problems.json` as a template. Start each new item with
   `"status": "draft"`.
2. **Check them.** Run `npm run admin` and open `/admin/canned`. It shows every item and
   variant in each way it can be asked, with the validator's errors and warnings. It reads
   the files fresh, so save and reload.
3. **Serve them.** A bank is used by a test as a source:
   `kind("Money", canned("word-problems", { skill: "Money" }))` (see
   `lib/tests/canned.ts`). For a new test, also add it to `lib/catalog.ts` and
   `lib/levels.ts`. Put a new kind at the **end** of a test's kind list.
4. **Publish them.** Set `"status": "live"`, then run `npm test`. It checks:
   - the right answer grades right in every mode, and every wrong choice grades wrong;
   - the math parses in MathJax;
   - the pictures exist;
   - no prompt repeats another canned or imported problem;
   - every live item is served by a test.

   Then commit and deploy.

## An item

```jsonc
{
  "id": "change-from-ten",        // permanent: lowercase letters, digits, dashes; never reuse or delete
  "status": "live",               // "draft" (only in /admin/canned) | "live" | "retired"
  "skill": "Money",               // the kind it belongs to; levels and review are per skill
  "prompt": "A notebook costs \\$3 … How much change does he get?",
  "answer": { "number": 2, "unit": "dollars" },
  "distractors": ["$8$ dollars", "$5$ dollars", "$4$ dollars"],   // lets it be asked as multiple choice too
  "steps": ["Find what he spends …", "Then take that away from \\$10."],   // or "hint": "…"
  "solution": "He spends $2 \\times 3 + 2 = 8$ dollars, so …",
  "variants": [ { "prompt": "…other numbers…", "answer": { "number": 9, "unit": "dollars" }, "distractors": […], "solution": "…" } ],
  "provenance": { "author": "…", "created": "2026-12-07", "origin": "original", "basis": "…", "license": "site" }
}
```

### Answer forms

| `answer` | Asked as | Notes |
|---|---|---|
| `{ "number": 55, "tol": 0, "unit": "marbles" }` | typed number; multiple choice with `distractors` | `tol` allows a margin |
| `{ "fraction": "1/2", "exact": true }` | typed fraction; multiple choice with `distractors` | `exact`: only lowest terms count; otherwise any equal value |
| `{ "text": ["dime", "a dime"] }` | typed words (case and spacing ignored); multiple choice with `distractors` | the first is shown as the answer |
| `{ "choices": ["$9$", "$36$", …], "correct": 0 }` | multiple choice (an array `correct` = select all) | add `"whyWrong": [null, "…", …]`, one per choice, `null` for the right one |
| `{ "fields": [{ "label": "Full box", "number": 8 }, …] }` | several typed numbers | |

The order of the choices is shuffled for each student; `whyWrong` follows its choice.

### Writing rules

- **Math is LaTeX in `$…$`.** Write money as `\$3`: in JSON that is `"\\$3"`. Use
  `\\frac{1}{2}`, `\\times` and so on. No HTML.
- **Pictures** go in `public/canned/<bank>/`, as SVG or PNG, with `"imageAlt"`.
- **Variants** are the same problem with other numbers. Review asks the problem as written
  first and a variant after that. A variant must keep the same kind of answer.
- **Provenance is required.** `origin` is `original`, `legacy-saab`, `public-domain` or
  `licensed`. `licensed` needs an `attribution`. Problems must be original or licensed:
  never copy from textbooks (e.g. Math in Focus), MATHCOUNTS or AoPS.

### Keeping links and review stable

- A share link means "this seed, these options". Adding an item to a kind changes which
  problems a seed gives, so add canned content in **its own kinds or tests**, appended.
- Each canned problem carries a permanent id, `cid` = `<bank>/<item>#<variant>`. Review
  queues and the problem log store it, so they still find the problem after the bank grows.
- **Never delete or reuse an id.** To withdraw an item, set `"status": "retired"`. It
  stops being served but still resolves for anyone who has it in review.
