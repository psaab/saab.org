---
name: browser-verify
description: >-
  Use this skill to verify UI changes, MathJax typesetting, SVG diagrams,
  dark-mode cookie persistence, and end-to-end grading in the local headless
  Chrome container (CDP at 127.0.0.1:9222).
---

# Headless Chrome Browser Verification

Never trust HTTP 200s or unit tests alone for visual/UI changes—drive the real built app in headless Chrome and inspect at least one screenshot.

## Steps

1. **Build the static export** that is deployed (also copies self-hosted MathJax into `public/mathjax/`):
   ```bash
   npm run build
   ```
2. **Run the sweep helper** [verify-sweep.sh](./scripts/verify-sweep.sh):
   ```bash
   bash .agents/skills/browser-verify/scripts/verify-sweep.sh <ids-or-presets> <outdir> [--home] [--dark]
   ```
   - Presets: `all`, `grade3`, `suites`, `drills`, `timed`, `vocab`, `elementary`, `youngsters`, `moe` (comma-combinable with specific test IDs).
   - Example:
     ```bash
     bash .agents/skills/browser-verify/scripts/verify-sweep.sh grade3-2020a-1,calculus,moe-duv /tmp/saab-shots --home --dark
     ```
   - The helper verifies CDP on `127.0.0.1:9222`, serves `out/` on a free port through `scripts/serve-static.ts` (the same code as production, `lib/static-serve.ts`), navigates headless Chrome via the Docker gateway `http://172.18.0.1:<port>`, checks MathJax typesetting (`mathErr === 0`, `solMathErr === 0`), broken images, console/network errors, grading feedback, and dark-mode reload persistence, and stops the server on exit.
   - Exits **non-zero** if any check fails.
3. **Inspect screenshots visually**:
   - Open at least one question (`<id>-q.png`) and answer (`<id>-a.png`) screenshot (plus `home.png` / `dark-progress.png` when `--home`/`--dark` were used) using `read_file`.
   - Confirm: no clipped formulas or horizontal overflow, no overlapping SVG labels, legible dark-mode contrast, and clean layout.

## Troubleshooting

- **CDP unreachable (`127.0.0.1:9222`)**: confirm the `headless-shell` container is running; if it is unavailable, report the block instead of faking browser checks.
- **Connection refused from Chrome to `172.18.0.1:3100`**: ensure the server binds to `0.0.0.0` (`npm run serve:static` does by default), not `127.0.0.1`.
- **Untypeset math (`.mj:not([data-done])`)**: confirm `public/mathjax/tex-svg.js` exists (`node scripts/copy-mathjax.mjs`) and check the CSP in `lib/security.ts`. To check the live site, pass `https://tests.saab.org` to `scripts/browser-sweep.mjs` directly.
