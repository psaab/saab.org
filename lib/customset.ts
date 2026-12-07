// "Practice your own problem set" (components/special/CustomSet.tsx): a teacher's spreadsheet,
// in the canned format (docs/CANNED.md, "From a spreadsheet"), run entirely in the browser.
// Nothing is uploaded and nothing is recorded (like custom vocabulary). A set can be shared as a
// link whose #fragment holds the whole set, compressed: browsers never send the fragment to a
// server, so the set still never leaves the people who have the link.
import { cannedProblem, gradeItem, validateBank, type CannedBank, type CannedItem } from "./canned";
import { importRows, parseCsv } from "./canned-csv";
import { sampleIdx, type Rng } from "./rng";
import type { Problem } from "./problem";

export const MAX_FILE = 1024 * 1024, MAX_ITEMS = 300, MAX_LINK = 60_000;
const NAME = "your-set";

export interface CustomSet { title: string; items: CannedItem[] }
export interface Loaded { set: CustomSet; skipped: { where: string; why: string }[]; total: number }

/** A set from a spreadsheet (CSV, or tab-separated text pasted from a spreadsheet) or a canned
 *  bank's JSON. Problems with errors are skipped (with the reasons); retired ones too. */
export function loadSet(text: string, title = "Your problem set"): Loaded | { error: string } {
  const t = text.replace(/^﻿/, "").trim();
  if (!t) return { error: "The file is empty." };
  let bank: CannedBank, rowErrors = new Map<string, string[]>(), rowAt = new Map<string, string>();
  if (t.startsWith("{")) {
    let x: unknown;
    try { x = JSON.parse(t); } catch (e) { return { error: `That isn't valid JSON: ${(e as Error).message}` }; }
    const b = x as Partial<CannedBank>;
    if (!b || !Array.isArray(b.items)) return { error: "A JSON file must be a canned bank: { \"title\": …, \"items\": [ … ] }." };
    bank = { bank: NAME, title: typeof b.title === "string" && b.title.trim() ? b.title.trim().slice(0, 120) : title, items: b.items };
    const v = validateBank(NAME, bank);
    for (const e of v.errors) { const id = e.match(/^your-set\/([^\s:]+)/)?.[1]; if (id) rowErrors.set(id, [...(rowErrors.get(id) ?? []), e.replace(/^[^:]*: /, "")]); }
    for (const it of bank.items) if (it && typeof it === "object") { rowAt.set(it.id, `“${it.id}”`); try { for (const e of gradeItem(NAME, it)) rowErrors.set(it.id, [...(rowErrors.get(it.id) ?? []), e.replace(/^[^:]*: /, "")]); } catch { /* reported by the validator */ } }
  } else {
    const table = parseCsv(t);
    if (table.length < 2) return { error: "The spreadsheet needs a header row and at least one problem." };
    const rep = importRows(NAME, null, table, title);
    if (rep.errors.some((e) => /^no "(id|prompt)" column|unknown columns/.test(e)))
      return { error: `${rep.errors.join(" ")} Download the sample spreadsheet to see the columns.` };
    bank = rep.bank;
    for (const r of rep.rows) {
      if (!rowAt.has(r.id)) rowAt.set(r.id, `row ${r.row}`);
      if (r.errors.length) rowErrors.set(r.id || `#${r.row}`, [...(rowErrors.get(r.id || `#${r.row}`) ?? []), ...r.errors.map((e) => (r.variant ? `variant ${r.variant}: ${e}` : e))]);
      if (!r.id) rowAt.set(`#${r.row}`, `row ${r.row}`);
    }
  }
  // A teacher's own set: provenance and status are the canned bank's business, not theirs.
  const ignore = /provenance|no hint|status must be|no skill/;
  const skipped: Loaded["skipped"] = [];
  const items: CannedItem[] = [];
  for (const [id, errs] of rowErrors) {
    const real = errs.filter((e) => !ignore.test(e));
    if (real.length) skipped.push({ where: rowAt.get(id) ?? id, why: [...new Set(real)].join("; ") });
  }
  for (const it of bank.items) {
    if (!it || typeof it !== "object" || it.status === "retired") continue;
    if (skipped.some((s) => s.where === (rowAt.get(it.id) ?? it.id))) continue;
    items.push({ ...it, status: "live", skill: it.skill?.trim() || "Problems" });
  }
  if (!items.length) return { error: skipped.length ? `None of the problems can be used: ${skipped.slice(0, 3).map((s) => `${s.where}: ${s.why}`).join(" · ")}` : "No problems found." };
  return { set: { title: bank.title || title, items: items.slice(0, MAX_ITEMS) }, skipped, total: bank.items.length };
}

/** Options: order, how answers are asked, versions. */
export const SET_OPTIONS = [
  { label: "Order", choices: ["Shuffled", "As in the file"], default: 0 },
  { label: "Answers", choices: ["As written", "Multiple choice where possible", "Typed where possible"], default: 0 },
  { label: "Versions", choices: ["As written", "Mix in the other versions"], default: 0 },
];

/** n problems from the set (seeded: the same seed gives the same problems). */
export function setProblems(set: CustomSet, r: Rng, n: number, o: number[]): Problem[] {
  const items = set.items, k = Math.min(n, items.length);
  const pick = (o[0] ?? 0) === 1 ? items.slice(0, k) : sampleIdx(r, items.length, k).map((i) => items[i]);
  const mode = (["original", "mc", "typed"] as const)[o[1] ?? 0];
  return pick.map((it) => {
    const v = (o[2] ?? 0) === 1 ? Math.floor(r() * (1 + (it.variants?.length ?? 0))) : 0;
    const p = cannedProblem(NAME, it, v, mode, r);
    return { ...p, cid: undefined };
  });
}

// ---------------------------------------------------------------- share links
const b64 = (bytes: Uint8Array) => { let s = ""; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}
/** The set as a link fragment: "z" + deflated JSON (or "j" + plain JSON without CompressionStream). */
export async function encodeSet(set: CustomSet): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify({ v: 1, t: set.title, i: set.items.map(({ provenance: _p, status: _s, ...rest }) => { void _p; void _s; return rest; }) }));
  if (typeof CompressionStream !== "undefined") return "z" + b64(await pipe(json, new CompressionStream("deflate-raw")));
  return "j" + b64(json);
}
/** A set from a link. Everything is checked again: the link may come from anyone. */
export async function decodeSet(code: string): Promise<Loaded | { error: string }> {
  if (code.length > MAX_LINK * 2) return { error: "That link is too long." };
  let x: { v?: number; t?: unknown; i?: unknown };
  try {
    const bytes = unb64(code.slice(1));
    const json = code[0] === "z" ? await pipe(bytes, new DecompressionStream("deflate-raw")) : code[0] === "j" ? bytes : null;
    if (!json || json.length > MAX_FILE) return { error: "That link is damaged or too large." };
    x = JSON.parse(new TextDecoder().decode(json));
  } catch { return { error: "That link is damaged (was it cut off when it was copied?)." }; }
  if (!x || x.v !== 1 || !Array.isArray(x.i)) return { error: "That link isn't a problem set." };
  const items = (x.i as Record<string, unknown>[]).slice(0, MAX_ITEMS).map((it) => ({ ...it, status: "live", provenance: { author: "link", created: "-", origin: "original", basis: "-", license: "-" } }));
  return loadSet(JSON.stringify({ title: typeof x.t === "string" ? x.t.slice(0, 120) : "A shared problem set", items }), "A shared problem set");
}

/** A small sample spreadsheet with every answer form (original problems). */
export const SAMPLE_CSV = [
  "id,variant,skill,prompt,answer_type,answer,unit,choices,correct,why_wrong,distractors,hint,solution",
  `pencils,,Money,"A pencil costs \\$2. How much do $4$ pencils cost, in dollars?",number,8,dollars,,,,"$6$ dollars\n$2$ dollars\n$16$ dollars",Four pencils at \\$2 each.,$4 \\times 2 = 8$ dollars.`,
  `pencils,1,,"A pencil costs \\$3. How much do $5$ pencils cost, in dollars?",number,15,,,,,"$8$ dollars\n$3$ dollars\n$25$ dollars",,$5 \\times 3 = 15$ dollars.`,
  `half-pizza,,Fractions,A pizza has $8$ slices. Sam eats $4$ of them. What fraction of the pizza did he eat? Write it in lowest terms.,fraction,1/2,,,,,,$4$ out of $8$ slices.,$\\frac{4}{8} = \\frac{1}{2}$.`,
  `even-number,,Numbers,Which of these numbers are even?,choices,,,"$12$\n$7$\n$30$\n$15$","A, C",,,An even number ends in $0$ $2$ $4$ $6$ or $8$.,$12$ and $30$ are even.`,
  `biggest,,Numbers,Which is the largest?,choices,,,"$0.5$\n$0.45$\n$0.405$",A,"B: $0.45$ is $0.450$, less than $0.500$.\nC: $0.405$ is less than $0.5$.",,Write them all with three decimal places.,$0.5 = 0.500$ is the largest.`,
  `capital,,Words,What is the capital of France?,text,"Paris",,,,,,,It is Paris.`,
  `rectangle,,Measurement,"A rectangle is $6$ cm long and $4$ cm wide. Give its perimeter and its area.",fields,"Perimeter (cm) = 20\nArea (square cm) = 24",,,,,,Perimeter: add all four sides. Area: length times width.,"$2 \\times (6 + 4) = 20$ cm, and $6 \\times 4 = 24$ square cm."`,
].join("\r\n") + "\r\n";
