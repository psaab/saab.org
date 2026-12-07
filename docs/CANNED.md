# Canned problems: how to add hand-written problems

A **canned problem** is a fixed problem written by hand, kept as data in
`data/canned/<bank>.json`. It is the third kind of content, next to the imported
templates (`data/banks/`, regenerated from the original Perl) and the generators
(`lib/tests/`). The code is in `lib/canned.ts`. The background is in
`docs/ADMIN_RESEARCH.md` §2.

## Add problems in four steps

1. **Write the items.** Run `npm run admin` and open `/admin/canned`. Use **+ New item**
   (or **Duplicate as a new draft** on a similar item), fill in the form and watch the preview
   on the right: it shows the problem in every way it can be asked, the grading self-check, and
   the validator's errors and warnings for that item. **+ Variant** copies the item so you only
   change the numbers (and the wrong answers). **Save** writes `data/canned/<bank>.json` on
   your machine; nothing is committed. In the form, type LaTeX as you would anywhere: `\$3`,
   `\times`, with one backslash.

   You can also edit the JSON file by hand (copy an item from
   `data/canned/word-problems.json`) and reload the page. Start each new item with
   `"status": "draft"`.
2. **What a save refuses.** The editor refuses to save:
   - if the file changed on disk since the page loaded it (another editor, a `git checkout`);
   - if an item that has been live loses its id or a variant (review refers to them);
   - if a live or retired item has validator errors.

   Drafts may be saved half-finished, but `npm test` fails until they are fixed.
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

## From anywhere: the web editor

`https://saab-weld.vercel.app/cms` is the same editor without a local checkout. Sign in with a
GitHub [fine-grained token](https://github.com/settings/personal-access-tokens/new) limited to
the repository, with **Contents** and **Pull requests** read and write. Choose **Start new edits**
(or continue an open pull request from the editor), edit, and press **Commit**: each commit goes
to a `cms/…` branch, and the first one opens a pull request. CI checks it (`npm test`, and that
no live id or variant was removed); then merge it and deploy. Import / Export CSV work there too.
Pictures uploaded there are committed to the same pull request.

## From a spreadsheet

Many problems at once can come from a spreadsheet (Google Sheets, Excel, LibreOffice) saved
as CSV. The quickest start is to export a bank and copy its layout:
**Export CSV** on `/admin/canned`, or `npm run import-canned -- --export word-problems out.csv`.

**One row per version of a problem.** `variant` is blank or `0` for the problem as written, and
`1`, `2`, … for its variants, in rows with the same `id`. On a variant row, a blank cell means
"the same as the problem as written" (as in the editor). **Lists go one per line inside a cell**
(Alt+Enter / Ctrl+Enter in a spreadsheet): accepted answers, choices, wrong answers, steps.

| Column | What goes in it |
|---|---|
| `id` | permanent id: lowercase letters, digits, dashes |
| `variant` | blank or 0 = as written; 1, 2, … = variants |
| `status` | `draft`, `live` or `retired`; blank keeps the bank's, or `draft` for a new problem |
| `skill`, `difficulty`, `tags` | the kind it belongs to; 1–3; comma-separated |
| `prompt`, `hint`, `solution` | text with `$…$` math (money as `\$3`, one backslash) |
| `answer_type` | `number`, `fraction`, `text`, `choices` or `fields`; blank = worked out from the answer |
| `answer` | a number (`55`), a fraction (`3/4`, `1 1/2`), accepted words one per line, or for `fields` one `label = number` per line (`x = 3 ± 0.1`) |
| `unit`, `tol`, `exact` | for numbers: unit and margin; for fractions: `yes` = only lowest terms. On a variant row `-` means "none" |
| `choices`, `correct` | multiple choice: one choice per line; the right letter(s): `B`, or `A, C` for select-all |
| `why_wrong` | one line per wrong choice: `B: You added instead of multiplying.` |
| `distractors` | wrong answers so a typed problem can also be multiple choice, one per line |
| `steps` | a hint ladder, one step per line |
| `image`, `image_alt` | `/canned/<bank>/<file>.svg` and its description |
| `author`, `created`, `origin`, `basis`, `license`, `attribution` | provenance (problem rows only; required) |

**Importing.** Either:
- `/admin/canned` → **Import CSV** on a bank (or **or create it from a CSV** for a new bank): it
  shows what would be new or changed and every error by spreadsheet row; **Apply to the page**,
  check the problems, then **Save**;
- `npm run import-canned -- <file.csv> <bank> [--title "Title"]` for a dry-run report (it also
  parses every formula in MathJax), then the same with `--write` to save. The source can be a
  Google Sheet link: "File → Share → Publish to the web → CSV", or a sheet shared "anyone with
  the link". The script fetches it; the site never does.

Rules: problems are matched by `id`; a row **replaces** the whole problem, with exactly the
variants the sheet gives; problems not in the sheet stay as they are (an import never deletes).
The editor's rules hold: a problem that has been live keeps its id and its variants, and errors
are allowed only in drafts. Then run `npm test` as usual.

**Spreadsheet pitfalls.** Spreadsheets turn `1/2` into a date and drop leading zeros: format the
answer columns as plain text before typing (Google Sheets: Format → Number → Plain text; when
importing a CSV into Sheets, untick "Convert text to numbers, dates"). The import says so when
a fraction has become a date.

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
- **Pictures** go in `public/canned/<bank>/`, as SVG or PNG of at most 200 KB, with `"imageAlt"`.
  In either editor, **Upload a picture** next to the Picture field puts the file there (on
  `/cms`, as a commit to your pull request) and fills in the path; then describe it. SVGs must be
  plain drawings: no scripts, event handlers, embedded documents or links to other sites, and
  with `width` and `height` on the `<svg>` (an upload adds them from the `viewBox` if missing).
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
