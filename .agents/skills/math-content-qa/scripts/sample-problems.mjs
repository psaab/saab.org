#!/usr/bin/env node
// Dump N seeded problems for any test ID so an agent or reviewer can audit
// wording, math correctness, distractors, LaTeX hygiene, and SVG diagrams.
//
// Usage:
//   node .agents/skills/math-content-qa/scripts/sample-problems.mjs <test-id> [count=8] [seed=42] [opts=0.0] [--svg-dir /tmp/svgs]
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const rawArgs = process.argv.slice(2);
let svgDir = null;
const pos = [];
for (let i = 0; i < rawArgs.length; i++) {
  if (rawArgs[i] === "--svg-dir") { svgDir = rawArgs[++i]; continue; }
  pos.push(rawArgs[i]);
}
const [testId, countArg = "8", seedArg = "42", optsArg = ""] = pos;
if (!testId) {
  console.error("Usage: sample-problems.mjs <test-id> [count=8] [seed=42] [opts=0.0] [--svg-dir dir]");
  process.exit(2);
}

const root = join(dirname(new URL(import.meta.url).pathname), "..", "..", "..", "..");
const buildDir = join(root, ".test-build");
if (!existsSync(join(buildDir, "lib", "registry.js"))) {
  execSync("npx tsc -p tsconfig.test.json", { cwd: root, stdio: "inherit" });
}

const require = createRequire(import.meta.url);
// Register disk bank loaders and Grade 3 loader (mirrors tests/core.test.ts + tests/helpers.ts).
const { registerBank } = require(join(buildDir, "lib", "legacy.js"));
const { VOCAB_META, DMV_SOURCE } = require(join(buildDir, "lib", "banks.js"));
const { rightAnswer } = require(join(buildDir, "lib", "grade.js"));
require(join(buildDir, "tests", "helpers.js"));

const fsLoad = (rel) => async () => ({ default: JSON.parse(readFileSync(join(root, rel), "utf8")) });
for (const [id, f] of Object.entries({ "vocab-sat": "satshuffled", "vocab-toefl": "tofelshuffled", "vocab-french": "french", "vocab-spanish": "spanish", "vocab-german": "german" }))
  VOCAB_META[id].load = fsLoad(`data/vocab-${f}.json`);
DMV_SOURCE.load = fsLoad("data/dmv.json");
for (const b of ["mathcounts", "mathcounts157", "moe"]) registerBank(b, fsLoad(`data/banks/${b}.json`), true);
for (const s of ["calculus", "actuarial", "hsm", "elementary"])
  for (const f of readdirSync(join(root, "data", "banks", s)))
    registerBank(`${s}/${f.replace(/\.json$/, "")}`, fsLoad(`data/banks/${s}/${f}`), true);

const { TESTS } = require(join(buildDir, "lib", "registry.js"));
const def = TESTS[testId];
if (!def) {
  console.error(`Unknown test id "${testId}". Available: ${Object.keys(TESTS).slice(0, 20).join(", ")} ...`);
  process.exit(1);
}

const count = Math.max(1, Number(countArg) || 8);
const seed = Number(seedArg) || 42;
const opts = optsArg ? optsArg.split(".").map(Number) : (def.options ?? []).map((g) => g.default ?? 0);
const problems = await def.gen(seed, count, opts);

if (svgDir) mkdirSync(svgDir, { recursive: true });
console.log(`=== ${def.id}: ${def.title} | seed=${seed} | opts=${opts.join(".") || "(none)"} | n=${problems.length} ===`);
if (def.options?.length) {
  console.log("Selected options:", def.options.map((g, i) => `${g.label}=${g.choices[opts[i] ?? 0]}`).join(" | "));
}

const summarizeHtml = (s) => s.replace(/<img\s+src="data:image\/svg\+xml,([^"]+)"[^>]*>/g, (_, enc) => {
  const vb = decodeURIComponent(enc).match(/viewBox="([^"]+)"/)?.[1] ?? "?";
  return `[SVG viewBox="${vb}"]`;
});

problems.forEach((p, idx) => {
  console.log(`\n--- #${idx + 1} ${p.html ? "[html]" : "[tex]"} ---`);
  console.log("PROMPT:  ", summarizeHtml(p.prompt));
  if (p.choices) console.log("CHOICES: ", p.choices.map((c, i) => `${String.fromCharCode(65 + i)}${i === p.answerIndex || p.answerIndices?.includes(i) ? "*" : ""}: ${summarizeHtml(c)}`).join(" | "));
  console.log("ANSWER:  ", summarizeHtml(rightAnswer(p)));
  if (p.hint) console.log("HINT:    ", p.hint);
  console.log("SOLUTION:", p.solution);
  if (p.image) {
    if (p.image.startsWith("data:image/svg+xml,")) {
      const svg = decodeURIComponent(p.image.slice("data:image/svg+xml,".length));
      const vb = svg.match(/viewBox="([^"]+)"/)?.[1] ?? "?";
      let note = `inline SVG (viewBox="${vb}", ${svg.length} chars)`;
      if (svgDir) {
        const outFile = join(svgDir, `${testId}-s${seed}-p${idx + 1}.svg`);
        writeFileSync(outFile, svg);
        note += ` -> ${outFile}`;
      }
      console.log("IMAGE:   ", note);
    } else {
      console.log("IMAGE:   ", p.image);
    }
  }
  if (p.graph) console.log("GRAPH:   ", JSON.stringify(p.graph));
  if (p.board) console.log("BOARD:   ", `${p.board.left.length} pairs`);
});
