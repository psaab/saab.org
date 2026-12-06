# Legacy Bank & Importer Reference

## Problem banks (`scripts/import-banks.py`)

| CLI arg | Legacy source under `./saab/` | Harness | Output |
|---|---|---|---|
| `calculus` | `calculus/calc{1,2,3}/part*` | `scripts/legacy/engine-harness.pl` | `data/banks/calculus/*.json` |
| `hsm` | `hsm/{algebra,geometry,trig,calcready}` | `scripts/legacy/engine-harness.pl` | `data/banks/hsm/*.json` |
| `actuarial` | `actuarial/{examp,examfm,exammfe,examm,examc}` | `scripts/legacy/engine-harness.pl` | `data/banks/actuarial/*.json` |
| `elementary` | `forab/allforabtest/*` + `forab/mylibforab.cgi` | `scripts/legacy/engine-harness.pl` | `data/banks/elementary/*.json` + `forabindex.json` + `forabextra.json` |
| `mathcounts` | `allmcp/anykind/` | `scripts/legacy/mc-harness.pl` | `data/banks/mathcounts.json` |
| `mathcounts157` | `mathdrills/mathc_table.cgi` | `scripts/legacy/mc157-harness.pl` | `data/banks/mathcounts157.json` |
| `moe` | `moe/moe/tests/**` | `scripts/legacy/moe-extract.js` | `data/banks/moe.json` |

- Referenced images are copied automatically into `public/banks/` (only referenced files, never the full legacy GIF library).
- MathJax validation runs automatically via `scripts/legacy/check-math.cjs` (also runnable standalone with `--dry-run`: `node scripts/legacy/check-math.cjs --dry-run data/banks/calculus/calc1part1.json`).

## Vocabulary, DMV & dictionary (`scripts/import-data.py`)

| Source under `./saab/` | Output | Notes |
|---|---|---|
| `words/satshuffled.all`, `words/tofelshuffled.all` | `data/vocab-*.json` | `cp1252` encoded; exact duplicates removed |
| `words/{french,spanish,german}.all` | `data/vocab-*.json` | Accents restored via Debian `wfrench`/`wspanish`/`wngerman` (`DICT_DIR`) |
| `TheTest` + `caimages/*` | `data/dmv.json` + `public/dmv/` | Splits glued line 177; drops 7 questions missing source sign images |
| `ALLWORDSNEW` (Webster 1913) | `public/dict/<letter>.json` | Client-side lookup dictionary for `custom-vocab` |

When vocab row counts change, update `VOCAB_ROWS` in `lib/tests/banks.ts` and descriptions in `lib/catalog.ts`.
