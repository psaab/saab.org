// Canned problems from a spreadsheet (docs/CANNED.md, "From a spreadsheet").
//   npm run import-canned -- <sheet.csv | URL> <bank> [--title "Bank title"] [--write]
//   npm run import-canned -- --export <bank> [out.csv]
// Import merges the rows into data/canned/<bank>.json by id (never deletes an item) and prints a
// report per row: the validator, the edit rules (permanent ids and variants), grading in every
// answer mode, and MathJax. Without --write nothing is written. --write refuses errors in
// anything but drafts, like the editor in /admin/canned. A URL is fetched here, never by the
// site: a Google Sheet's "Publish to the web → CSV" link, or a sheet shared "anyone with the
// link" (its /edit link is turned into the CSV export link).
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { bankJson, type CannedBank } from "../lib/canned.js";
import { bankToRows, importRows, parseCsv, toCsv } from "../lib/canned-csv.js";
import { renderMath } from "../lib/mathrender.js";

const args = process.argv.slice(2);
const flag = (f: string) => { const i = args.indexOf(f); if (i < 0) return undefined; const v = args[i + 1]; args.splice(i, 2); return v; };
const usage = () => { console.error('usage: npm run import-canned -- <sheet.csv|URL> <bank> [--title "Title"] [--write]\n       npm run import-canned -- --export <bank> [out.csv]'); process.exit(2); };
const NAME = /^[a-z0-9][a-z0-9-]*$/;
const path = (b: string) => `data/canned/${b}.json`;

async function main() {
  const exp = flag("--export");
  if (exp !== undefined) {
    if (!NAME.test(exp) || !existsSync(path(exp))) { console.error(`no bank ${exp}`); process.exit(1); }
    const csv = "﻿" + toCsv(bankToRows(JSON.parse(readFileSync(path(exp), "utf8"))));
    if (args[0]) { writeFileSync(args[0], csv); console.error(`wrote ${args[0]}`); } else process.stdout.write(csv);
    return;
  }
  const write = args.includes("--write");
  if (write) args.splice(args.indexOf("--write"), 1);
  const title = flag("--title");
  const [src, name] = args;
  if (!src || !name) usage();
  if (!NAME.test(name)) { console.error("the bank name is lowercase letters, digits and dashes (it is the file name)"); process.exit(2); }

  let text: string;
  if (/^https?:\/\//.test(src)) {
    let url = src;
    const g = src.match(/^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)\/(?:edit|view)[^#]*(?:#gid=(\d+))?/);
    if (g) url = `https://docs.google.com/spreadsheets/d/${g[1]}/export?format=csv${g[2] ? `&gid=${g[2]}` : ""}`;
    const r = await fetch(url, { redirect: "follow" });
    if (!r.ok) { console.error(`fetching the sheet failed: HTTP ${r.status} (is it published, or shared "anyone with the link"?)`); process.exit(1); }
    text = await r.text();
    if (/^\s*<(!doctype|html)/i.test(text)) { console.error("that link returned a web page, not CSV (publish the sheet to the web as CSV, or share it \"anyone with the link\")"); process.exit(1); }
  } else text = readFileSync(src, "utf8");

  const before: CannedBank | null = existsSync(path(name)) ? JSON.parse(readFileSync(path(name), "utf8")) : null;
  if (!before && !title) console.error(`(a new bank: give it a title with --title "…"; using "${name}" for now)`);
  const rep = importRows(name, before, parseCsv(text), title);

  // MathJax: every formula in the items this import adds or changes.
  const MathJax = await require("mathjax").init({ loader: { load: ["input/tex"] }, tex: { packages: { "[-]": ["noundefined"] }, formatError: (_: unknown, err: Error) => { throw err; } } });
  const SPAN = /<span class="mj" data-display="([01])">([\s\S]*?)<\/span>/g;
  const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
  const touched = new Set([...rep.added, ...rep.changed]);
  for (const it of rep.bank.items) if (touched.has(it.id)) for (const [k, body] of [it, ...(it.variants ?? [])].entries()) {
    const a = body.answer ?? it.answer;
    const texts = [body.prompt, body.solution, body.hint, ...(body.steps ?? []), ...(body.distractors ?? []), ...((body.whyWrong ?? []).filter(Boolean) as string[]),
      ...(a && "choices" in a ? a.choices : []), ...(a && "fields" in a ? a.fields.map((f) => f.label) : [])];
    for (const s of texts) if (s) for (const m of renderMath(s).matchAll(SPAN)) {
      try { await MathJax.tex2mmlPromise(unesc(m[2]), { display: m[1] === "1" }); }
      catch (e) {
        const row = rep.rows.find((r) => r.id === it.id && r.variant === k);
        const msg = `MathJax: ${(e as Error).message} in ${unesc(m[2]).slice(0, 60)}`;
        if (row) row.errors.push(msg); else rep.errors.push(`${it.id}: ${msg}`);
        if (it.status !== "draft") rep.blocking.push(`row ${row?.row ?? "?"} (${it.id}): ${msg}`);
        rep.ok = false;
      }
    }
  }

  console.log(`${name}: ${rep.added.length} new, ${rep.changed.length} changed, ${rep.unchanged.length} unchanged; ${rep.bank.items.length} items in the bank after the import`);
  if (rep.added.length) console.log(`  new: ${rep.added.join(", ")}`);
  if (rep.changed.length) console.log(`  changed: ${rep.changed.join(", ")}`);
  for (const e of rep.errors) console.log(`✗ ${e}`);
  for (const r of rep.rows) {
    const where = `row ${r.row} ${r.id || "(no id)"}${r.variant ? ` variant ${r.variant}` : ""}`;
    for (const e of r.errors) console.log(`✗ ${where}: ${e}`);
    for (const a of r.advice) console.log(`⚠ ${where}: ${a}`);
  }
  if (rep.ok) console.log("✓ no errors");
  if (!write) { console.log(rep.added.length + rep.changed.length ? "(dry run: add --write to save)" : "(nothing to save)"); process.exit(rep.ok ? 0 : 1); }
  if (rep.blocking.length) { console.log(`not written: ${rep.blocking.length} errors outside drafts`); process.exit(1); }
  if (!rep.added.length && !rep.changed.length && before && (!title || title === before.title)) { console.log("nothing to write"); return; }
  const tmp = `${path(name)}.${process.pid}.tmp`;
  writeFileSync(tmp, bankJson(rep.bank));
  renameSync(tmp, path(name));
  console.log(`wrote ${path(name)}${rep.ok ? "" : " (with errors in drafts: npm test fails until they are fixed)"}. Check it at /admin/canned, then npm test.`);
}
main().catch((e) => { console.error(e); process.exit(1); });
