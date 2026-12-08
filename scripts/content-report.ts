// Inventory and content-QA report for the local admin browser (docs/ADMIN_RESEARCH.md, phase 0).
//   npm run content-report   → .cache/content-report.json (git-ignored), read by /admin (dev only)
// Walks every test: for suites every kind → source → stored variant (each answer mode the suite
// offers); for other tests samples of gen() over option combinations and seeds. Flags:
//   grade     the right answer doesn't grade right
//   mathjax   a formula MathJax can't parse
//   solution  no solution
// and counts per test (noWhy) the problems whose solution only restates the answer, so a wrong
// answer is told the right one but not why (puzzle boards excepted: they mark every pair).
//   image     a picture that isn't in public/
//   dup       the same prompt in more than one template (within or across banks)
//   error     a template or generator that throws
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import "../tests/helpers.js";
import { rightInput } from "../tests/helpers.js";
import { TESTS } from "../lib/registry.js";
import { CATALOG } from "../lib/catalog.js";
import { LEVELS } from "../lib/levels.js";
import { grade, rightAnswer, repeatsAnswer } from "../lib/grade.js";
import { plainText, registerBank } from "../lib/legacy.js";
import { VOCAB_META, DMV_SOURCE } from "../lib/banks.js";
import { renderMath, renderHtmlMath } from "../lib/mathrender.js";
import type { Problem } from "../lib/problem.js";

const json = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const fsLoad = (f: string) => async () => ({ default: json(f) });
for (const [id, f] of Object.entries({ "vocab-sat": "satshuffled", "vocab-toefl": "tofelshuffled", "vocab-french": "french", "vocab-spanish": "spanish", "vocab-german": "german" }))
  VOCAB_META[id].load = fsLoad(`data/vocab-${f}.json`);
DMV_SOURCE.load = fsLoad("data/dmv.json");
DMV_SOURCE.why = fsLoad("data/dmv-why.json");
for (const b of ["mathcounts", "mathcounts157", "moe"]) registerBank(b, fsLoad(`data/banks/${b}.json`), true);
registerBank("moe-why", fsLoad("data/moe-why.json"), true);
for (const s of ["calculus", "actuarial", "hsm", "elementary"])
  for (const f of readdirSync(`data/banks/${s}`)) registerBank(`${s}/${f.replace(/\.json$/, "")}`, fsLoad(`data/banks/${s}/${f}`), true);

export interface Flag { t: string; type: "grade" | "mathjax" | "solution" | "image" | "dup" | "error"; msg: string; kind?: number; src?: number; k?: number; id?: string; bank?: string; seed?: number; opts?: number[]; i?: number; prompt?: string }
interface KindRow { label: string; mixed: boolean; sources: number; variants: number; banks: string[] }
interface TestRow { id: string; title: string; level?: string; group?: string; category?: string; desc?: string; kind: "suite" | "generated"; options: { label: string; choices: number }[]; counts?: number[]; timed?: number; recall?: boolean; presets?: string[]; kinds: KindRow[]; templates: number; variants: number; distinct: number; checked: number; flags: number; noWhy?: number }

const SPAN = /<span class="mj" data-display="([01])">([\s\S]*?)<\/span>/g;
const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const IMG = /<img[^>]*\ssrc="([^"]+)"/g;

async function main() {
  const MathJax = await require("mathjax").init({
    loader: { load: ["input/tex"] },
    tex: { packages: { "[-]": ["noundefined"] }, formatError: (_: unknown, err: Error) => { throw err; } },
  });
  const texSeen = new Map<string, string | null>();
  const flags: Flag[] = [];
  const prompts = new Map<string, Set<string>>(); // prompt text → "bank/id" of the templates that ask it
  const where = new Map<string, { t: string; kind: number; src: number; id?: string; bank?: string }>();
  const levelOf = new Map<string, { level: string; group: string }>();
  for (const l of LEVELS) for (const g of l.groups) for (const id of g.ids) levelOf.set(id, { level: l.name, group: g.name });
  const cat = new Map(CATALOG.map((c) => [c.id, c]));

  /** Check one problem; returns the flags (without location). */
  async function check(p: Problem): Promise<Omit<Flag, "t">[]> {
    const out: Omit<Flag, "t">[] = [];
    const prompt = plainText(p.prompt).slice(0, 120);
    // The right answer in any of the forms a student who knows it would type.
    const label = plainText(rightAnswer(p));
    const tries = [rightInput(p), ...(p.answer !== undefined ? [{ input: String(p.answer) }] : []), ...label.split(/\s*=\s*/).map((x) => ({ input: x })), { input: label.replace(/[${}]/g, "").replace(/\\times/g, "×").replace(/\\cdot/g, "*").trim() }];
    try { if (!tries.some((g) => grade(p, g))) out.push({ type: "grade", msg: `the right answer (${plainText(rightAnswer(p)).slice(0, 60)}) doesn't grade right`, prompt }); }
    catch (e) { out.push({ type: "grade", msg: `grading throws: ${(e as Error).message}`, prompt }); }
    const sol = plainText(p.solution ?? "").trim();
    if (!sol) out.push({ type: "solution", msg: "no solution", prompt });
    if (!p.board && repeatsAnswer(p.solution, rightAnswer(p))) noWhy++;
    for (const s of [p.prompt, p.solution, p.hint, p.answerLabel, ...(p.steps ?? []), ...(p.choices ?? []), ...(p.fields ?? []).map((f) => f.label), ...(p.board?.why ?? [])]) {
      if (!s) continue;
      for (const m of (p.html ? renderHtmlMath(s) : renderMath(s)).matchAll(SPAN)) {
        const key = m[1] + unesc(m[2]);
        if (!texSeen.has(key)) {
          try { await MathJax.tex2mmlPromise(unesc(m[2]), { display: m[1] === "1" }); texSeen.set(key, null); }
          catch (e) { texSeen.set(key, (e as Error).message); }
        }
        const err = texSeen.get(key);
        if (err) out.push({ type: "mathjax", msg: `${err} in ${unesc(m[2]).slice(0, 80)}`, prompt });
      }
      for (const m of s.matchAll(IMG)) if (m[1].startsWith("/") && !m[1].startsWith("//") && !existsSync(`public${m[1].split("?")[0]}`)) out.push({ type: "image", msg: `missing ${m[1]}`, prompt });
    }
    if (p.image && !p.image.startsWith("data:") && !existsSync(`public${p.image}`)) out.push({ type: "image", msg: `missing ${p.image}`, prompt });
    return out;
  }

  let noWhy = 0;
  const rows: TestRow[] = [];
  for (const t of Object.values(TESTS)) {
    const c = cat.get(t.id), lv = levelOf.get(t.id);
    const row: TestRow = { id: t.id, title: t.title, level: lv?.level, group: lv?.group, category: c?.category, desc: c?.desc, kind: "generated",
      options: (t.options ?? []).map((g) => ({ label: g.label, choices: g.choices.length })), counts: t.counts, timed: t.timed, recall: t.recall,
      presets: t.presets?.map((q) => q.label), kinds: [], templates: 0, variants: 0, distinct: 0, checked: 0, flags: 0 };
    const before = flags.length, noWhyBefore = noWhy;
    const add = (f: Omit<Flag, "t">, loc: Partial<Flag>) => { if (flags.length - before < 300) flags.push({ t: t.id, ...loc, ...f }); };
    const insp = await t.inspect?.().catch(() => null);
    if (insp) {
      row.kind = "suite";
      for (const [ki, k] of insp.kinds.entries()) {
        const srcs = await k.sources().catch(() => []);
        row.kinds.push({ label: k.label, mixed: k.mixed, sources: srcs.length, variants: srcs.reduce((s, x) => s + x.size, 0), banks: [...new Set(srcs.map((s) => s.bank).filter((b): b is string => !!b))] });
        if (k.mixed) continue; // its sources are other kinds' sources, checked there
        row.templates += srcs.length; row.variants += srcs.reduce((s, x) => s + x.size, 0);
        for (const [si, s] of srcs.entries()) {
          // Generators: a few seeds per slot. Stored templates: every parameter set, each answer mode.
          const seeds = s.keepSlot ? [1, 2, 3] : [1];
          for (let kk = 0; kk < s.size; kk++) for (const mode of insp.answers) for (const seed of seeds) {
            const loc = { kind: ki, src: si, k: kk, id: s.id, bank: s.bank, seed };
            let p: Problem | null = null;
            try { p = await insp.sample(ki, si, kk, mode, seed); } catch (e) { add({ type: "error", msg: `${mode}: ${(e as Error).message}` }, loc); continue; }
            if (!p) continue;
            row.checked++;
            for (const f of await check(p)) add({ ...f, msg: `${mode}: ${f.msg}` }, loc);
            if (mode === insp.answers[0] && seed === 1 && !s.keepSlot) {
              const key = (s.bank ?? t.id) + "|" + plainText(p.prompt).replace(/\s+/g, " ").trim().toLowerCase();
              // Within one bank: the original suites share template files across banks on purpose.
              const who = `${s.bank ?? t.id}/${s.id ?? si}`;
              if (!prompts.has(key)) prompts.set(key, new Set());
              if (!prompts.get(key)!.has(who)) { prompts.get(key)!.add(who); where.set(`${key}|${who}`, { t: t.id, kind: ki, src: si, id: s.id, bank: s.bank }); }
            }
          }
        }
      }
    }
    // Every test (suites too): samples of gen() over option combinations, for distinctness and checks.
    const combos: number[][] = [[]];
    for (const g of t.options ?? []) combos.splice(0, combos.length, ...combos.flatMap((cb) => g.choices.slice(0, 8).map((_, i) => [...cb, i])));
    const seen = new Set<string>(), n = t.timed ? 20 : Math.max(...(t.counts ?? [10]));
    for (const o of combos.slice(0, insp ? 6 : 30)) for (const seed of insp ? [1, 2] : [1, 2, 3, 4, 5]) {
      let ps: Problem[] = [];
      try { ps = await t.gen(seed, n, o); } catch (e) { add({ type: "error", msg: `gen(${seed}, ${n}, [${o}]): ${(e as Error).message}` }, { seed, opts: o }); continue; }
      for (const [i, p] of ps.entries()) {
        seen.add(plainText(p.prompt));
        if (!insp) { row.checked++; for (const f of await check(p)) add(f, { seed, opts: o, i }); }
      }
    }
    row.distinct = seen.size;
    row.flags = flags.length - before;
    row.noWhy = noWhy - noWhyBefore;
    rows.push(row);
    process.stderr.write(`${t.id}: ${row.checked} checked, ${row.flags} flags\n`);
  }
  // The same prompt in several templates.
  for (const [key, who] of prompts) if (who.size > 1) {
    const list = [...who];
    const first = where.get(`${key}|${list[0]}`)!;
    flags.push({ t: first.t, type: "dup", msg: `the same prompt in ${list.join(", ")}`, kind: first.kind, src: first.src, id: first.id, bank: first.bank, prompt: key.split("|").slice(1).join("|").slice(0, 120) });
  }
  const report = {
    generated: new Date().toISOString(),
    totals: {
      tests: rows.length, catalog: CATALOG.length, suites: rows.filter((r) => r.kind === "suite").length,
      templates: rows.reduce((s, r) => s + r.templates, 0), variants: rows.reduce((s, r) => s + r.variants, 0),
      checked: rows.reduce((s, r) => s + r.checked, 0), noWhy: rows.reduce((s, r) => s + (r.noWhy ?? 0), 0), formulas: texSeen.size,
      flags: Object.fromEntries(["grade", "mathjax", "solution", "image", "dup", "error"].map((k) => [k, flags.filter((f) => f.type === k).length])),
    },
    tests: rows, flags,
  };
  mkdirSync(".cache", { recursive: true });
  writeFileSync(".cache/content-report.json", JSON.stringify(report));
  console.log(JSON.stringify(report.totals));
}
main().catch((e) => { console.error(e); process.exit(1); });
