// Canned banks as a spreadsheet (docs/CANNED.md, "From a spreadsheet"): one row per version of a
// problem (variant 0 = as written, 1, 2, … = variants), lists one per line inside a cell. Used by
// `npm run import-canned` and the Import / Export buttons in /admin/canned. Importing merges by
// id and never deletes: items in the bank but not in the sheet stay as they are.
import { checkEdit, gradeItem, validateBank, type CannedAnswer, type CannedBank, type CannedBody, type CannedItem } from "./canned";

export const COLUMNS = ["id", "variant", "status", "skill", "difficulty", "tags", "prompt", "answer_type", "answer", "unit", "tol", "exact",
  "choices", "correct", "why_wrong", "distractors", "hint", "steps", "solution", "image", "image_alt",
  "author", "created", "origin", "basis", "license", "attribution"] as const;
type Col = (typeof COLUMNS)[number];
type Row = Partial<Record<Col, string>>;

// ---------------------------------------------------------------- CSV text
/** RFC 4180 CSV (or tab-separated, detected from the header line): quoted cells may hold
 *  commas, quotes ("") and line breaks. A UTF-8 byte-order mark is ignored. */
export function parseCsv(text: string): string[][] {
  text = text.replace(/^\uFEFF/, "");
  const first = text.slice(0, text.search(/\r?\n|$/));
  const sep = first.includes("\t") && !first.includes(",") ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"' && cell === "") q = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== "")).map((r) => r.map(unguard));
}
// A cell a spreadsheet would run as a formula (=, +, @, a tab or return first, or "-" that isn't a
// plain number) is written with a leading ' (shown as text, not run); reading drops it again.
const FORMULA = /^([=+@\t\r]|-(?!\d+(\.\d+)?$|$))/;
const guard = (s: string) => (FORMULA.test(s) ? `'${s}` : s);
const unguard = (s: string) => (s.startsWith("'") && FORMULA.test(s.slice(1)) ? s.slice(1) : s);
const quote = (raw: string) => { const s = guard(raw); return /[",\r\n]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const toCsv = (rows: string[][]) => rows.map((r) => r.map(quote).join(",")).join("\r\n") + "\r\n";

// ---------------------------------------------------------------- bank → rows
const LETTER = (i: number) => String.fromCharCode(65 + i);
const lines = (l?: string[]) => (l ?? []).join("\n");
const num = (n?: number) => (n === undefined ? "" : String(n));
function answerCells(a: CannedAnswer | undefined, item?: CannedAnswer): Row {
  if (!a) return {};
  if ("number" in a) {
    // On a variant row a blank unit / tol means "the item's"; "-" means none.
    const base = item && "number" in item ? item : undefined;
    const cell = (v: string | number | undefined, b: string | number | undefined) => (base ? (v === b ? "" : v === undefined ? "-" : String(v)) : v === undefined ? "" : String(v));
    return { answer_type: "number", answer: String(a.number), unit: cell(a.unit, base?.unit), tol: cell(a.tol, base?.tol) };
  }
  if ("fraction" in a) {
    const base = item && "fraction" in item ? item : undefined;
    return { answer_type: "fraction", answer: a.fraction, exact: base && !!a.exact === !!base.exact ? "" : a.exact ? "yes" : base ? "no" : "" };
  }
  if ("text" in a) return { answer_type: "text", answer: lines(a.text) };
  if ("choices" in a) return { answer_type: "choices", choices: lines(a.choices), correct: (Array.isArray(a.correct) ? a.correct : [a.correct]).map(LETTER).join(", ") };
  return { answer_type: "fields", answer: a.fields.map((f) => `${f.label} = ${f.number}${f.tol !== undefined ? ` ± ${f.tol}` : ""}`).join("\n") };
}
function bodyCells(b: Partial<CannedBody>, item?: CannedItem): Row {
  return {
    prompt: b.prompt ?? "", ...answerCells(b.answer, item?.answer),
    why_wrong: (b.whyWrong ?? []).map((w, i) => (w ? `${LETTER(i)}: ${w}` : "")).filter(Boolean).join("\n"),
    distractors: lines(b.distractors), hint: b.hint ?? "", steps: lines(b.steps), solution: b.solution ?? "", image: b.image ?? "", image_alt: b.imageAlt ?? "",
  };
}
/** A bank as spreadsheet rows (header first). */
export function bankToRows(b: CannedBank): string[][] {
  const out: string[][] = [[...COLUMNS]];
  const put = (r: Row) => out.push(COLUMNS.map((c) => r[c] ?? ""));
  for (const it of b.items) {
    const p = it.provenance ?? ({} as CannedItem["provenance"]);
    put({ id: it.id, variant: "0", status: it.status, skill: it.skill, difficulty: num(it.difficulty), tags: (it.tags ?? []).join(", "), ...bodyCells(it),
      author: p.author, created: p.created, origin: p.origin, basis: p.basis, license: p.license, attribution: p.attribution ?? "" });
    (it.variants ?? []).forEach((v, i) => put({ id: it.id, variant: String(i + 1), ...bodyCells(v, it) }));
  }
  return out;
}

// ---------------------------------------------------------------- rows → items
const split = (s?: string) => (s ?? "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
const blank = (s?: string) => !(s ?? "").trim();
const DATEISH = /^\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}$|^[A-Za-z]{3}-\d{1,2}$|^\d{1,2}-[A-Za-z]{3}$/;

/** The answer a row gives (undefined: a variant row that keeps the item's). */
function rowAnswer(r: Row, item: CannedAnswer | undefined, err: (m: string) => void): CannedAnswer | undefined {
  const given = !blank(r.answer) || !blank(r.choices) || !blank(r.correct);
  if (!given) { if (!item) err("no answer (fill in answer, or choices and correct)"); return undefined; }
  const itemType = item && (Object.keys(item).find((k) => ["number", "fraction", "text", "choices", "fields"].includes(k)));
  let type = (r.answer_type ?? "").trim().toLowerCase() || itemType || "";
  const ans = (r.answer ?? "").trim();
  if (!type) type = !blank(r.choices) ? "choices" : /^-?(\d+ )?\d+\/\d+$/.test(ans) || DATEISH.test(ans) ? "fraction" : ans !== "" && Number.isFinite(Number(ans)) ? "number" : split(ans).every((l) => /=/.test(l)) && ans.includes("=") ? "fields" : "text";
  const keep = <T,>(cell: string | undefined, fromItem: T | undefined, parse: (s: string) => T | undefined): T | undefined =>
    blank(cell) ? fromItem : cell!.trim() === "-" ? undefined : parse(cell!.trim());
  switch (type) {
    case "number": {
      const n = Number(ans.replace(/,/g, ""));
      if (ans === "" || !Number.isFinite(n)) { err(`answer "${ans}" is not a number`); return undefined; }
      const base = item && "number" in item ? item : undefined;
      const tol = keep(r.tol, base?.tol, (s) => { const t = Number(s); if (!Number.isFinite(t)) err(`tol "${s}" is not a number`); return Number.isFinite(t) ? t : undefined; });
      const unit = keep(r.unit, base?.unit, (s) => s);
      return { number: n, ...(tol !== undefined ? { tol } : {}), ...(unit ? { unit } : {}) };
    }
    case "fraction": {
      if (!/^-?(\d+ )?\d+\/\d+$/.test(ans)) { err(`answer "${ans}" is not a fraction like 3/4 or 1 1/2${DATEISH.test(ans) ? " (the spreadsheet turned it into a date: format the column as plain text)" : ""}`); return undefined; }
      const base = item && "fraction" in item ? item : undefined;
      const e = (r.exact ?? "").trim().toLowerCase();
      const exact = e === "" ? !!base?.exact : ["yes", "y", "true", "1", "x"].includes(e);
      return { fraction: ans, ...(exact ? { exact: true } : {}) };
    }
    case "text": {
      const t = split(ans);
      if (!t.length) err("no answer");
      return { text: t };
    }
    case "fields": {
      const fields = split(ans).map((l) => {
        const m = l.match(/^(.*\S)\s*=\s*(-?[\d.,]+)(?:\s*(?:±|\+-|\+\/-)\s*([\d.]+))?$/);
        if (!m) { err(`answer line "${l}" should look like "label = 12" (or "label = 12 ± 0.5")`); return null; }
        return { label: m[1].trim(), number: Number(m[2].replace(/,/g, "")), ...(m[3] ? { tol: Number(m[3]) } : {}) };
      }).filter((f): f is NonNullable<typeof f> => !!f);
      return { fields };
    }
    case "choices": {
      const base = item && "choices" in item ? item : undefined;
      const choices = blank(r.choices) ? base?.choices ?? [] : split(r.choices);
      const right = (r.correct ?? "").split(/[,;\s]+/).filter(Boolean).map((c) => (/^[A-Za-z]$/.test(c) ? c.toUpperCase().charCodeAt(0) - 65 : /^\d+$/.test(c) ? +c - 1 : NaN));
      if (!right.length) { if (base) return { choices, correct: base.correct }; err("correct is empty: give the letter of the right choice (A, B, …), or several like \"A, C\""); return undefined; }
      if (right.some((i) => !Number.isInteger(i) || i < 0 || i >= choices.length)) err(`correct "${r.correct}" doesn't point at a choice (A to ${LETTER(Math.max(0, choices.length - 1))})`);
      return { choices, correct: right.length > 1 || /[,;]/.test(r.correct ?? "") ? right : right[0] };
    }
    default: err(`answer_type "${type}" is not one of number, fraction, text, choices, fields`); return undefined;
  }
}
function rowBody(r: Row, item: CannedItem | undefined, err: (m: string) => void): Partial<CannedBody> {
  const b: Partial<CannedBody> = {};
  const s = (c: Col) => (r[c] ?? "").trim();
  if (s("prompt")) b.prompt = s("prompt");
  const a = rowAnswer(r, item?.answer, err);
  if (a) b.answer = a;
  const choices = a && "choices" in a ? a.choices : item && "choices" in item.answer ? item.answer.choices : undefined;
  if (s("why_wrong")) {
    if (!choices) err("why_wrong is only for choices answers");
    else {
      const w: (string | null)[] = choices.map(() => null);
      for (const l of split(r.why_wrong)) {
        const m = l.match(/^([A-Za-z])\s*[:.)]\s*(.+)$/);
        if (!m || m[1].toUpperCase().charCodeAt(0) - 65 >= choices.length) err(`why_wrong line "${l.slice(0, 40)}" should start with a choice letter, like "B: …"`);
        else w[m[1].toUpperCase().charCodeAt(0) - 65] = m[2].trim();
      }
      b.whyWrong = w;
    }
  }
  if (s("distractors")) b.distractors = split(r.distractors);
  if (s("hint")) b.hint = s("hint");
  if (s("steps")) b.steps = split(r.steps);
  if (s("solution")) b.solution = s("solution");
  if (s("image")) b.image = s("image");
  if (s("image_alt")) b.imageAlt = s("image_alt");
  return b;
}

export interface ImportRow { row: number; id: string; variant: number; errors: string[]; advice: string[] }
export interface ImportReport {
  bank: CannedBank;                     // the bank after the merge
  added: string[]; changed: string[]; unchanged: string[];
  rows: ImportRow[];                    // per spreadsheet row (1 = the header): its errors and advice
  errors: string[];                     // messages that belong to no row (columns, the bank, deletions)
  ok: boolean;                          // no errors at all
  blocking: string[];                   // errors a save refuses (anything but errors in drafts)
}

/** Merge spreadsheet rows into a bank (null: a new bank). Items are matched by id; a sheet row
 *  replaces the whole item (with exactly the variants the sheet gives). Status left blank keeps
 *  the bank's, or "draft" for a new item. Runs the validator, the edit rules and the grading
 *  checks, and puts each message on its row. */
export function importRows(name: string, before: CannedBank | null, table: string[][], title?: string): ImportReport {
  const errors: string[] = [];
  const header = (table[0] ?? []).map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  const unknown = header.filter((h) => h && !COLUMNS.includes(h as Col));
  if (unknown.length) errors.push(`unknown columns: ${unknown.join(", ")} (the columns are ${COLUMNS.join(", ")})`);
  for (const need of ["id", "prompt"] as const) if (!header.includes(need)) errors.push(`no "${need}" column`);
  const rows: (ImportRow & { r: Row })[] = table.slice(1).map((cells, i) => {
    const r: Row = {};
    header.forEach((h, j) => { if (COLUMNS.includes(h as Col)) r[h as Col] = cells[j] ?? ""; });
    return { row: i + 2, id: (r.id ?? "").trim(), variant: blank(r.variant) ? 0 : Number(r.variant), errors: [] as string[], advice: [] as string[], r };
  });
  const byId = new Map<string, typeof rows>();
  for (const x of rows) {
    if (!x.id) { x.errors.push("no id"); continue; }
    if (!Number.isInteger(x.variant) || x.variant < 0) { x.errors.push(`variant "${x.r.variant}" must be 0 (as written) or 1, 2, …`); continue; }
    byId.set(x.id, [...(byId.get(x.id) ?? []), x]);
  }
  const items = new Map((before?.items ?? []).map((it) => [it.id, it]));
  const order = (before?.items ?? []).map((it) => it.id);
  const added: string[] = [], changed: string[] = [], unchanged: string[] = [];
  for (const [id, group] of byId) {
    group.sort((a, b) => a.variant - b.variant);
    const main = group.find((g) => g.variant === 0), old = items.get(id);
    if (!main) { group.forEach((g) => g.errors.push(`no row for ${id} itself (variant 0)`)); continue; }
    group.forEach((g, i) => { if (g.variant !== i) g.errors.push(i && group[i - 1].variant === g.variant ? `variant ${g.variant} is given twice` : `variants must be numbered 1, 2, 3, … without gaps`); });
    const err = (g: typeof main) => (m: string) => g.errors.push(m);
    const s = (c: Col) => (main.r[c] ?? "").trim();
    const body = rowBody(main.r, undefined, err(main));
    const status = (s("status") || old?.status || "draft").toLowerCase() as CannedItem["status"];
    const diff = s("difficulty");
    const it: CannedItem = {
      id, status, skill: s("skill") || old?.skill || "",
      ...(body as CannedBody), prompt: body.prompt ?? "", solution: body.solution ?? "", answer: body.answer ?? { number: NaN },
      ...(diff ? { difficulty: Number(diff) as 1 | 2 | 3 } : {}),
      ...(s("tags") ? { tags: s("tags").split(/\s*,\s*/).filter(Boolean) } : {}),
      provenance: {
        author: s("author") || old?.provenance.author || "", created: s("created") || old?.provenance.created || "",
        origin: (s("origin") || old?.provenance.origin || "") as CannedItem["provenance"]["origin"], basis: s("basis") || old?.provenance.basis || "",
        license: s("license") || old?.provenance.license || "", ...((s("attribution") || old?.provenance.attribution) ? { attribution: s("attribution") || old!.provenance.attribution } : {}),
      },
    };
    if (diff && !["1", "2", "3"].includes(diff)) main.errors.push(`difficulty "${diff}" must be 1, 2 or 3`);
    const variants = group.slice(1).map((g) => rowBody(g.r, it, err(g)));
    if (variants.length) it.variants = variants;
    // Key order as the editor and the pilot bank write it, so unchanged items compare equal.
    const ordered = Object.fromEntries(Object.entries(it).sort(([a], [b]) => keyRank(a) - keyRank(b))) as unknown as CannedItem;
    if (!old) { added.push(id); order.push(id); }
    else if (JSON.stringify(canon(old)) === JSON.stringify(canon(ordered))) { unchanged.push(id); continue; }
    else changed.push(id);
    items.set(id, ordered);
  }
  const bank: CannedBank = { bank: name, title: title ?? before?.title ?? name, items: order.map((id) => items.get(id)!) };
  // Messages to rows: "<bank>/<id>: …" → the item's row, "<bank>/<id> variant 2: …" → that row.
  const prefix = (m: string) => m.match(new RegExp(`^${name.replace(/-/g, "\\-")}/([a-z0-9-]+)(?: variant (\\d+))?(?:: | (?=was ))`, "i"));
  const rowOf = (m: string) => {
    const x = prefix(m);
    return x ? byId.get(x[1])?.find((g) => g.variant === Number(x[2] ?? 0)) ?? byId.get(x[1])?.[0] : undefined;
  };
  const strip = (m: string) => m.slice(prefix(m)?.[0].length ?? 0);
  const place = (m: string) => { const r = rowOf(m); if (r) r.errors.push(strip(m)); else errors.push(m); };
  const touched = new Set([...added, ...changed]);
  const v = validateBank(name, bank);
  v.errors.forEach(place);
  for (const w of v.warnings) rowOf(w)?.advice.push(strip(w));
  for (const e of checkEdit(before, bank)) place(e);
  for (const it of bank.items) if (touched.has(it.id)) { try { gradeItem(name, it).forEach(place); } catch (e) { place(`${name}/${it.id}: ${(e as Error).message}`); } }
  // A save refuses errors anywhere except in drafts (like the editor).
  const draft = new Set(bank.items.filter((it) => it.status === "draft").map((it) => it.id));
  const blocking = [...errors, ...rows.filter((r) => r.errors.length && !draft.has(r.id)).flatMap((r) => r.errors.map((e) => `row ${r.row} (${r.id || "no id"}${r.variant ? ` variant ${r.variant}` : ""}): ${e}`))];
  const ok = !errors.length && !rows.some((r) => r.errors.length);
  return { bank, added, changed, unchanged, rows: rows.map(({ r: _r, ...x }) => { void _r; return x; }), errors, ok, blocking };
}
const KEY_ORDER = ["id", "status", "skill", "difficulty", "tags", "prompt", "answer", "distractors", "whyWrong", "hint", "steps", "variants", "solution", "image", "imageAlt", "provenance"];
const keyRank = (k: string) => { const i = KEY_ORDER.indexOf(k); return i < 0 ? 99 : i; };
/** An item with its keys sorted at every level (to compare items regardless of key order). */
function canon(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(canon);
  if (x && typeof x === "object") return Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => [k, canon(v)]));
  return x;
}
