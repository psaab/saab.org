// Canned problems: fixed, hand-authored problems kept as data in data/canned/<bank>.json
// (docs/ADMIN_RESEARCH.md §2). The third kind of content besides imported templates
// (lib/legacy.ts) and generators (lib/tests/*). A bank plugs into a suite as a source:
//
//   kind("Two-step problems", canned("word-problems", { skill: "Two-step problems" }))
//
// Each live item is one source; its hand-written `variants` (other numbers) are the
// source's other parameter sets, so review from step 1 asks another variant.
// Rules that keep links and review stable (validateBank enforces them; tests/canned.test.ts
// runs it on every bank):
//   - ids are permanent: never reuse or delete one; retire with status "retired";
//   - once a bank is live, only append items, and only in kinds/tests of its own;
//   - every item says where it came from (provenance): content must be original or licensed.
// Math is LaTeX in $…$ (currency \$), like the Grade 3 generators — never HTML.
import { mulberry32, shuffle, type Rng } from "./rng";
import type { Problem } from "./problem";
import type { AnswerMode, Source, Sources } from "./suite";
import { lowestTermsCheck } from "./tests/timed";
import { grade } from "./grade";
import { rightInput } from "./rightinput";
import { texFrac } from "./tools";

// ---------------------------------------------------------------- the format
export type CannedAnswer =
  | { number: number; tol?: number; unit?: string }              // a typed number
  | { fraction: string; exact?: boolean }                        // "3/4", "1 1/2"; exact: lowest terms required
  | { text: string[] }                                           // typed words: any of these (case/spacing ignored)
  | { choices: string[]; correct: number | number[] }            // multiple choice (an array: select all)
  | { fields: { label: string; number: number; tol?: number }[] }; // several numbers (x = …, y = …)

/** The parts of an item a variant may change. */
export interface CannedBody {
  prompt: string;
  answer: CannedAnswer;
  distractors?: string[];       // wrong answers, so a typed item can also be asked as multiple choice
  whyWrong?: (string | null)[]; // for `choices` answers: why each wrong choice is wrong (null for the right one)
  hint?: string;
  steps?: string[];             // a hint ladder; the solution is always the last step
  solution: string;
  image?: string;               // a picture under public/ (e.g. /canned/<bank>/<id>.svg)
  imageAlt?: string;
}
export interface CannedItem extends CannedBody {
  id: string;                   // permanent, lowercase letters, digits and dashes
  status: "draft" | "live" | "retired";
  skill: string;                // the kind (skill) it practices
  variants?: Partial<CannedBody>[];
  tags?: string[];
  difficulty?: 1 | 2 | 3;
  provenance: { author: string; created: string; origin: "original" | "legacy-saab" | "public-domain" | "licensed"; basis: string; license: string; attribution?: string };
}
export interface CannedBank { bank: string; title: string; items: CannedItem[] }

// ---------------------------------------------------------------- loading
// Every bank is its own lazy chunk. Tests and scripts register disk loaders (Node can't
// import JSON without attributes), like registerBank in lib/legacy.ts.
const LOADERS: Record<string, () => Promise<{ default: unknown }>> = {};
export function registerCanned(name: string, load: () => Promise<{ default: unknown }>) { LOADERS[name] = load; cache.delete(name); }
const cache = new Map<string, Promise<CannedBank>>();
export function loadCanned(name: string): Promise<CannedBank> {
  if (!cache.has(name)) {
    const load = LOADERS[name] ?? (/^[a-z0-9][a-z0-9-]*$/.test(name) ? () => import(`../data/canned/${name}.json`) : undefined);
    if (!load) return Promise.reject(new Error(`unknown canned bank ${name}`));
    cache.set(name, load().then((m) => m.default as CannedBank));
  }
  return cache.get(name)!;
}
/** Items served to students: live ones (drafts too while previewing in the local admin). */
const served = (it: CannedItem, drafts: boolean) => it.status === "live" || (drafts && it.status === "draft");

// ---------------------------------------------------------------- building problems
const bodyAt = (it: CannedItem, k: number): CannedBody => (k === 0 ? it : { ...it, ...it.variants![k - 1] });
const fracValue = (s: string) => {
  const m = s.trim().match(/^(-?)(?:(\d+) )?(\d+)\/(\d+)$/);
  if (!m) return null;
  const v = (+(m[2] ?? 0)) + +m[3] / +m[4];
  return { value: m[1] ? -v : v, n: (m[1] ? -1 : 1) * ((+(m[2] ?? 0)) * +m[4] + +m[3]), d: +m[4] };
};
/** The answer as students see it ($…$ LaTeX). */
export function answerText(a: CannedAnswer): string {
  if ("number" in a) return `$${a.number}$${a.unit ? ` ${a.unit}` : ""}`;
  if ("fraction" in a) { const f = fracValue(a.fraction); return f ? `$${texFrac(f.n, f.d)}$` : a.fraction; }
  if ("text" in a) return a.text[0];
  if ("choices" in a) return Array.isArray(a.correct) ? a.correct.map((i) => a.choices[i]).join("; ") : a.choices[a.correct];
  return a.fields.map((f) => `${f.label} = $${f.number}$`).join(", ");
}
/** Can the item be asked as multiple choice / typed? */
export const canChoose = (b: CannedBody) => "choices" in b.answer || (b.distractors?.length ?? 0) >= 2;
export const canType = (b: CannedBody) => !("choices" in b.answer);

/** Variant k of an item as a Problem, in an answer mode ("original": as written). */
export function cannedProblem(bank: string, it: CannedItem, k: number, mode: AnswerMode, r: Rng): Problem {
  const b = bodyAt(it, k), a = b.answer;
  const asChoice = "choices" in a || (mode === "mc" && canChoose(b));
  const base: Problem = {
    prompt: b.prompt, solution: b.solution, skill: it.skill, cid: `${bank}/${it.id}#${k}`,
    ...(b.hint ? { hint: b.hint } : {}), ...(b.steps?.length ? { steps: b.steps } : {}),
    ...(b.image ? { image: b.image } : {}),
  };
  if (asChoice) {
    // Choices in a seeded order; whyWrong follows them.
    const list = "choices" in a ? a.choices.map((c, i) => ({ c, i, why: b.whyWrong?.[i] ?? undefined }))
      : [{ c: answerText(a), i: 0, why: undefined }, ...b.distractors!.map((c, j) => ({ c, i: j + 1, why: undefined }))];
    const order = shuffle(r, list);
    const right = "choices" in a ? (Array.isArray(a.correct) ? a.correct : [a.correct]) : [0];
    const at = right.map((i) => order.findIndex((x) => x.i === i));
    const whyWrong = order.some((x) => x.why) ? order.map((x) => x.why ?? undefined) : undefined;
    return { ...base, choices: order.map((x) => x.c), ...("choices" in a && Array.isArray(a.correct) ? { answerIndices: at } : { answerIndex: at[0] }), ...(whyWrong ? { whyWrong } : {}) };
  }
  if ("number" in a) return { ...base, answer: a.number, ...(a.tol ? { tolerance: a.tol } : {}), ...(a.unit ? { unit: a.unit } : {}) };
  if ("fraction" in a) {
    const f = fracValue(a.fraction)!;
    return { ...base, answer: f.value, answerLabel: answerText(a), placeholder: "a fraction like 3/4", accept: [a.fraction.trim()],
      ...(a.exact ? { check: lowestTermsCheck({ n: f.n, d: f.d }) } : { tolerance: 1e-9 }) };
  }
  if ("text" in a) return { ...base, accept: a.text, answerLabel: a.text[0] };
  return { ...base, fields: a.fields.map((f) => ({ label: f.label, answer: f.number, ...(f.tol ? { tolerance: f.tol } : {}) })) };
}

/** A canned bank as suite sources: every live item (optionally of one skill) is a source. */
export function canned(name: string, o: { skill?: string; ids?: string[]; drafts?: boolean } = {}): Sources {
  return async () => {
    const bank = await loadCanned(name);
    const items = bank.items.filter((it) => served(it, !!o.drafts) && (!o.skill || it.skill === o.skill) && (!o.ids || o.ids.includes(it.id)));
    return items.map((it): Source => ({
      size: 1 + (it.variants?.length ?? 0), id: it.id, bank: `canned/${name}`, skill: it.skill,
      make: (r, k, mode) => cannedProblem(name, it, k, mode, r),
    }));
  };
}

/** A canned problem by its id "<bank>/<item>#<variant>" (review, the problem log): links
 *  survive items being added to a bank, unlike positions. Retired items still resolve. */
export async function cannedById(cid: string, mode: AnswerMode, r: Rng): Promise<Problem | null> {
  const m = cid.match(/^([a-z0-9-]+)\/([a-z0-9-]+)#(\d+)$/);
  if (!m) return null;
  const bank = await loadCanned(m[1]).catch(() => null);
  const it = bank?.items.find((x) => x.id === m[2]);
  if (!it || +m[3] > (it.variants?.length ?? 0)) return null;
  return cannedProblem(m[1], it, +m[3], mode, r);
}

// ---------------------------------------------------------------- validation
const ID = /^[a-z0-9][a-z0-9-]*$/;
/** Text outside $…$ math: what LaTeX hygiene checks look at. */
const outsideMath = (s: string) => s.replace(/\\\$/g, "").replace(/\$[^$]*\$/g, " ");

/** Everything that can be checked from the JSON alone. Errors fail `npm test`; warnings are advice.
 *  (Grading in every answer mode, MathJax, pictures on disk and duplicate prompts across
 *  banks are checked in tests/canned.test.ts, which can see the rest of the site.) */
export function validateBank(name: string, x: unknown): { errors: string[]; warnings: string[] } {
  const errors: string[] = [], warnings: string[] = [];
  const b = x as CannedBank;
  if (!b || typeof b !== "object" || !Array.isArray(b.items)) return { errors: [`${name}: not a bank ({ bank, title, items: [] })`], warnings };
  if (b.bank !== name) errors.push(`${name}: "bank" is "${b.bank}"; it must equal the file name`);
  if (!b.title?.trim()) errors.push(`${name}: no title`);
  const seen = new Set<string>();
  for (const [n, it] of b.items.entries()) {
    const at = `${name}/${it?.id ?? `#${n}`}`;
    if (!it || typeof it !== "object") { errors.push(`${at}: not an item`); continue; }
    if (!ID.test(it.id ?? "")) errors.push(`${at}: id must be lowercase letters, digits and dashes`);
    if (seen.has(it.id)) errors.push(`${at}: the id is used twice`);
    seen.add(it.id);
    if (!["draft", "live", "retired"].includes(it.status)) errors.push(`${at}: status must be draft, live or retired`);
    if (!it.skill?.trim()) errors.push(`${at}: no skill`);
    const p = it.provenance;
    if (!p?.author || !p.created || !p.basis || !p.license || !["original", "legacy-saab", "public-domain", "licensed"].includes(p.origin))
      errors.push(`${at}: provenance needs author, created, origin (original / legacy-saab / public-domain / licensed), basis and license`);
    else if (p.origin === "licensed" && !p.attribution) errors.push(`${at}: licensed content needs an attribution`);
    const bodies: [string, Partial<CannedBody>][] = [["", it], ...(it.variants ?? []).map((v, i) => [` variant ${i + 1}`, { ...it, ...v }] as [string, Partial<CannedBody>])];
    const kindOf = (a?: CannedAnswer) => (a ? Object.keys(a).find((k) => ["number", "fraction", "text", "choices", "fields"].includes(k)) : undefined);
    for (const [v, body] of bodies) {
      const where = at + v, a = body.answer;
      if (!body.prompt?.trim()) errors.push(`${where}: no prompt`);
      if (!body.solution?.trim()) errors.push(`${where}: no solution`);
      const k = kindOf(a);
      if (!a || !k) { errors.push(`${where}: answer must be one of number, fraction, text, choices, fields`); continue; }
      if (v && k !== kindOf(it.answer)) errors.push(`${where}: a variant must keep the item's kind of answer (${kindOf(it.answer)})`);
      if ("number" in a && !Number.isFinite(a.number)) errors.push(`${where}: answer.number is not a number`);
      if ("fraction" in a && !fracValue(a.fraction)) errors.push(`${where}: answer.fraction must look like "3/4" or "1 1/2"`);
      if ("text" in a && (!Array.isArray(a.text) || !a.text.length || a.text.some((t) => !t.trim()))) errors.push(`${where}: answer.text must be a non-empty list`);
      if ("fields" in a && (!Array.isArray(a.fields) || !a.fields.length || a.fields.some((f) => !f.label || !Number.isFinite(f.number)))) errors.push(`${where}: answer.fields need a label and a number each`);
      if ("choices" in a) {
        const cs = a.choices ?? [], right = Array.isArray(a.correct) ? a.correct : [a.correct];
        if (cs.length < 2 || cs.length > 6) errors.push(`${where}: 2 to 6 choices`);
        if (new Set(cs.map((c) => c.trim().toLowerCase())).size !== cs.length) errors.push(`${where}: two choices are the same`);
        if (!right.length || right.some((i) => !Number.isInteger(i) || i < 0 || i >= cs.length)) errors.push(`${where}: correct must point at a choice`);
        if (body.whyWrong && (body.whyWrong.length !== cs.length || right.some((i) => body.whyWrong![i]))) errors.push(`${where}: whyWrong needs one entry per choice, null for the right one`);
        if (body.distractors?.length) warnings.push(`${where}: distractors are ignored for a choices answer`);
      } else {
        const ds = body.distractors ?? [];
        if (ds.length === 1) errors.push(`${where}: give at least 2 distractors, or none`);
        if (ds.some((d) => d.trim() === answerText(a).trim())) errors.push(`${where}: a distractor equals the answer`);
        if (new Set(ds.map((d) => d.trim())).size !== ds.length) errors.push(`${where}: two distractors are the same`);
        if (body.whyWrong) errors.push(`${where}: whyWrong is only for choices answers`);
        if (v && ds.length && JSON.stringify(ds) === JSON.stringify(it.distractors ?? []) && JSON.stringify(a) !== JSON.stringify(it.answer))
          warnings.push(`${where}: it has its own answer but the item's wrong answers (fit them to its numbers)`);
      }
      if (body.image && !/^\/canned\/[a-z0-9-]+\/[\w.-]+\.(svg|png)$/.test(body.image)) errors.push(`${where}: image must be /canned/<bank>/<file>.svg or .png`);
      if (body.image && !body.imageAlt) warnings.push(`${where}: a picture needs imageAlt`);
      for (const s of [body.prompt, body.solution, body.hint, ...(body.steps ?? [])]) {
        if (!s) continue;
        if (/<[a-z][^>]*>/i.test(s)) errors.push(`${where}: HTML in text (write math as $…$ and plain words)`);
        if (((s.replace(/\\\$/g, "").match(/\$/g)?.length ?? 0) % 2)) errors.push(`${where}: an unmatched $ (write money as \\$)`);
        if (/\\\\[a-z$]/i.test(s)) warnings.push(`${where}: a doubled backslash ("${s.match(/\\\\[a-z$]+/i)?.[0]}"): write \\$ and \\times with one backslash (two only inside a JSON file)`);
        const out = outsideMath(s);
        if (/\b\d+\/\d+\b/.test(out) || /[a-z0-9]\^[\d{]/i.test(out)) warnings.push(`${where}: math outside $…$ ("${out.match(/\S*(\d+\/\d+|\^)\S*/)?.[0]}")`);
      }
    }
    if (!it.hint && !it.steps?.length) warnings.push(`${at}: no hint`);
  }
  return { errors, warnings };
}

/** Review from step 1: another hand-written variant of the same item (null if it has none). */
export async function cannedVariant(cid: string, step: number, mode: AnswerMode, r: Rng): Promise<Problem | null> {
  const m = cid.match(/^([a-z0-9-]+)\/([a-z0-9-]+)#(\d+)$/);
  if (!m) return null;
  const bank = await loadCanned(m[1]).catch(() => null), it = bank?.items.find((x) => x.id === m[2]);
  const size = 1 + (it?.variants?.length ?? 0);
  if (!it || size < 2) return null;
  return cannedProblem(m[1], it, (+m[3] + step) % size, mode, r);
}

// ---------------------------------------------------------------- editing (the local admin)
// Every writer (the editors, the CSV import) puts keys in this order, so files diff cleanly.
const ITEM_KEYS = ["id", "status", "skill", "difficulty", "tags", "prompt", "answer", "distractors", "whyWrong", "hint", "steps", "variants", "solution", "image", "imageAlt", "provenance"];
const ANSWER_KEYS = ["number", "fraction", "text", "choices", "fields", "correct", "exact", "tol", "unit"];
const PROV_KEYS = ["author", "created", "origin", "basis", "license", "attribution"];
function ordered<T extends object>(o: T, keys: string[]): T {
  const rank = (k: string) => { const i = keys.indexOf(k); return i < 0 ? keys.length : i; };
  return Object.fromEntries(Object.entries(o).sort(([a], [b]) => rank(a) - rank(b))) as T;
}
const orderAnswer = (a?: CannedAnswer) => (a && typeof a === "object" ? ordered("fields" in a && Array.isArray(a.fields) ? { ...a, fields: a.fields.map((f) => ordered(f, ["label", "number", "tol"])) } : a, ANSWER_KEYS) : a);
const orderBody = <T extends Partial<CannedBody>>(b: T): T => ordered({ ...b, ...(b.answer ? { answer: orderAnswer(b.answer) } : {}) }, ITEM_KEYS);
/** A bank with its keys in the canonical order. */
export function orderBank(b: CannedBank): CannedBank {
  return ordered({ ...b, items: b.items.map((it) => (it && typeof it === "object" ? orderBody({
    ...it, ...(it.variants ? { variants: it.variants.map(orderBody) } : {}), ...(it.provenance ? { provenance: ordered(it.provenance, PROV_KEYS) } : {}),
  }) : it)) }, ["bank", "title", "items"]);
}
/** The file as every writer writes it: canonical key order, 2-space indent, final newline. */
export const bankJson = (b: CannedBank) => JSON.stringify(orderBank(b), null, 2) + "\n";

/** Rules for replacing a bank on disk with an edited one, on top of validateBank: ids are
 *  permanent once an item has been live, so an edit may not drop or rename one (retire it
 *  instead). Drafts were never served and may be deleted. Returns errors (empty: allowed). */
export function checkEdit(before: CannedBank | null, after: CannedBank): string[] {
  const errors: string[] = [];
  if (!before) return errors;
  const ids = new Set(after.items.map((it) => it?.id));
  for (const it of before.items) {
    if (it.status === "draft" || ids.has(it.id)) continue;
    errors.push(`${before.bank}/${it.id} was ${it.status}: its id is permanent, so it can't be deleted or renamed (set "status": "retired" instead)`);
  }
  for (const it of after.items) {
    const was = before.items.find((x) => x.id === it.id);
    if (was && was.status !== "draft" && it.status === "draft") errors.push(`${before.bank}/${it.id} was ${was.status}: it can't go back to draft (retire it)`);
    // Review stores "<item>#<variant>": a served item's variants may be edited and appended to, not removed.
    if (was && was.status !== "draft" && (it.variants?.length ?? 0) < (was.variants?.length ?? 0)) errors.push(`${before.bank}/${it.id} was ${was.status}: its variants can be changed or added to, not removed (review refers to them by number)`);
  }
  return errors;
}

/** What a save refuses (the local admin's API and the remote editor): lost permanent ids or
 *  variants against `before` (what students can already have), and errors in anything but
 *  drafts (drafts may be saved half-written; npm test still fails on them). */
export function saveGate(name: string, before: CannedBank | null, after: CannedBank): string[] {
  const gate = validateBank(name, { ...after, items: (after.items ?? []).filter((it) => it?.status !== "draft") });
  return [...checkEdit(before, after), ...gate.errors];
}

/** A new draft, ready to fill in. */
export function newItem(id: string, skill: string, today: string): CannedItem {
  return { id, status: "draft", skill, prompt: "", answer: { number: 0 }, hint: "", solution: "",
    provenance: { author: "saab.org", created: today, origin: "original", basis: "", license: "site" } };
}

/** Drop what an editor leaves empty: blank optional strings, blank lines in lists, empty lists. */
export function tidyItem(it: CannedItem): CannedItem {
  // In a variant a blank prompt or solution means "the item's"; the item keeps its own (required).
  const body = <T extends Partial<CannedBody>>(b: T, variant: boolean): T => {
    const o: Record<string, unknown> = { ...b };
    for (const k of ["hint", "image", "imageAlt", ...(variant ? ["prompt", "solution"] : [])]) if (typeof o[k] === "string" && !(o[k] as string).trim()) delete o[k];
    for (const k of ["steps", "distractors"] as const) if (Array.isArray(o[k])) { const l = (o[k] as string[]).map((x) => x.trim()).filter(Boolean); if (l.length) o[k] = l; else delete o[k]; }
    if (o.answer && typeof o.answer === "object" && "text" in (o.answer as object)) o.answer = { text: (o.answer as { text: string[] }).text.map((x) => x.trim()).filter(Boolean) };
    return o as T;
  };
  const out = body(it, false);
  if (out.tags) { const t = out.tags.map((x) => x.trim()).filter(Boolean); if (t.length) out.tags = t; else delete out.tags; }
  if (out.variants) { if (out.variants.length) out.variants = out.variants.map((v) => body(v, true)); else delete out.variants; }
  return out;
}

/** Grading checks for one item, every version in every answer mode it can be asked in: the
 *  right answer grades right and (single-answer) wrong choices grade wrong. Messages are
 *  "<bank>/<id>[ variant k]: …", like validateBank's. */
export function gradeItem(bank: string, it: CannedItem): string[] {
  const out: string[] = [];
  for (let k = 0; k <= (it.variants?.length ?? 0); k++) {
    const at = `${bank}/${it.id}${k ? ` variant ${k}` : ""}`;
    const body = bodyAt(it, k);
    const modes: AnswerMode[] = ["original", ...(canChoose(body) ? ["mc" as const] : []), ...(canType(body) ? ["typed" as const] : [])];
    for (const mode of modes) {
      let p: Problem;
      try { p = cannedProblem(bank, it, k, mode, mulberry32(1)); } catch (e) { out.push(`${at}: can't be built (${(e as Error).message})`); continue; }
      const how = mode === "original" ? "" : mode === "mc" ? " as multiple choice" : " typed";
      try { if (!grade(p, rightInput(p))) out.push(`${at}: the right answer doesn't grade right${how}`); } catch (e) { out.push(`${at}: grading fails${how} (${(e as Error).message})`); }
      if (p.choices && !p.answerIndices) p.choices.forEach((c, i) => { try { if (i !== p.answerIndex && grade(p, { picked: i })) out.push(`${at}: the wrong choice "${c}" grades right${how}`); } catch { /* reported above */ } });
    }
  }
  return [...new Set(out)];
}

// ---------------------------------------------------------------- pictures
export const IMAGE_MAX = 200 * 1024;
/** A safe file name for a picture: lowercase letters, digits, dashes, then .svg or .png. */
export function imageName(file: string): string | null {
  const m = file.toLowerCase().match(/^(.*?)\.(svg|png)$/);
  if (!m) return null;
  const stem = m[1].normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return `${stem || "picture"}.${m[2]}`;
}
// An uploaded SVG is also served on its own at /canned/…, on this origin, so it is checked
// against an allowlist (never a list of bad things to look for, which namespaces, entities and
// encodings get round): drawing elements only, no namespace prefixes but editors' own, no
// DOCTYPE, CDATA or processing instructions, no character references, links only to "#id" (and
// embedded data: pictures), no event handlers, and styles without @rules, escapes or outside url().
const SVG_NS = "http://www.w3.org/2000/svg", XLINK_NS = "http://www.w3.org/1999/xlink";
const EDITOR_NS: Record<string, string> = {
  inkscape: "http://www.inkscape.org/namespaces/inkscape", sodipodi: "http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd",
  rdf: "http://www.w3.org/1999/02/22-rdf-syntax-ns#", cc: "http://creativecommons.org/ns#", dc: "http://purl.org/dc/elements/1.1/",
};
const SVG_ELEMENTS = new Set(("svg g defs symbol use path rect circle ellipse line polyline polygon text tspan title desc metadata " +
  "linearGradient radialGradient stop pattern clipPath mask marker image style filter feBlend feColorMatrix feComponentTransfer " +
  "feComposite feDropShadow feFlood feFuncA feFuncB feFuncG feFuncR feGaussianBlur feMerge feMergeNode feMorphology feOffset").split(" "));
const NAMED_ENTITY = /&(?!(amp|lt|gt|quot|apos);)/;
function cssProblem(css: string): string | null {
  if (/[@\\]/.test(css)) return "a style @rule or escape";
  if (/url\(\s*(?!["']?#)/i.test(css)) return "a style url() that isn't #id";
  if (/expression\s*\(|behavior|binding/i.test(css)) return "a scripted style";
  return null;
}
export function svgProblem(t: string): string | null {
  if (/^\uFEFF/.test(t) || t.includes("\0")) return "a byte-order mark or NUL bytes";
  let i = 0, rootSeen = false;
  const stack: string[] = [];
  const xmlDecl = t.match(/^\s*<\?xml(\s+[a-z]+\s*=\s*("[^"<>]*"|'[^'<>]*'))*\s*\?>/);
  if (xmlDecl) i = xmlDecl[0].length;
  while (i < t.length) {
    const lt = t.indexOf("<", i);
    const text = t.slice(i, lt < 0 ? t.length : lt);
    if (NAMED_ENTITY.test(text)) return "a character reference (&#…) or entity";
    if (stack[stack.length - 1] === "style") { const c = cssProblem(text); if (c) return c; }
    if (lt < 0) break;
    if (t.startsWith("<!--", lt)) { const e = t.indexOf("-->", lt + 4); if (e < 0) return "an unclosed comment"; i = e + 3; continue; }
    if (t[lt + 1] === "!" || t[lt + 1] === "?") return "a DOCTYPE, CDATA section or processing instruction";
    const close = t[lt + 1] === "/";
    const nm = t.slice(lt + (close ? 2 : 1)).match(/^([A-Za-z][\w.-]*(?::[A-Za-z][\w.-]*)?)/);
    if (!nm) return "a malformed tag";
    const tag = nm[1];
    let k = lt + (close ? 2 : 1) + tag.length;
    const prefix = tag.includes(":") ? tag.split(":")[0] : null;
    if (prefix ? !EDITOR_NS[prefix] : !SVG_ELEMENTS.has(tag)) return `a <${tag}> element`;
    if (close) {
      const m = t.slice(k).match(/^\s*>/); if (!m) return "a malformed tag";
      if (stack.pop() !== tag) return "tags that don't match";
      i = k + m[0].length; continue;
    }
    const attrs = new Map<string, string>();
    for (;;) {
      const m = t.slice(k).match(/^\s+([A-Za-z_][\w.-]*(?::[A-Za-z_][\w.-]*)?)\s*=\s*("([^"]*)"|'([^']*)')/);
      if (!m) break;
      const an = m[1], val = m[3] ?? m[4] ?? "";
      if (attrs.has(an)) return "a repeated attribute";
      attrs.set(an, val); k += m[0].length;
    }
    const end = t.slice(k).match(/^\s*(\/?)>/);
    if (!end) return "a malformed tag or an unquoted attribute";
    k += end[0].length;
    if (!rootSeen) { if (tag !== "svg") return "something before <svg>"; rootSeen = true; }
    else if (!stack.length) return "something after </svg>";
    for (const [an, val] of attrs) {
      if (/^on/i.test(an)) return "an event handler (on…=)";
      if (NAMED_ENTITY.test(val)) return "a character reference (&#…) or entity";
      if (/j\s*a\s*v\s*a\s*s\s*c\s*r\s*i\s*p\s*t\s*:/i.test(val)) return "a javascript: link";
      if (an === "xmlns") { if (val !== SVG_NS) return "a namespace other than SVG"; continue; }
      if (an.startsWith("xmlns:")) {
        const px = an.slice(6);
        if (!(px === "xlink" ? val === XLINK_NS : EDITOR_NS[px] === val)) return `a namespace declaration (${an})`;
        continue;
      }
      const ap = an.includes(":") ? an.split(":")[0] : null;
      if (ap && !EDITOR_NS[ap] && an !== "xlink:href" && an !== "xml:space" && an !== "xml:lang") return `the attribute ${an}`;
      if (an === "href" || an === "xlink:href") {
        const ok = /^#[\w.-]+$/.test(val) || (tag === "image" && /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=\s]+$/.test(val));
        if (!ok) return "a link or reference that isn't #id (or an embedded picture)";
      }
      if (an === "style" || /url\(/i.test(val)) { const c = cssProblem(val); if (c) return c; }
    }
    if (!end[1]) stack.push(tag);
    i = k;
  }
  if (!rootSeen) return "no <svg> element";
  if (stack.length) return "an unclosed element";
  return null;
}

/** Is this picture fit to serve from the site? SVG or PNG, at most 200 KB. An SVG may not carry
 *  scripts, event handlers, embedded documents or outside references: <img> wouldn't run them,
 *  but the file is also served on its own at /canned/…, on this origin. Returns the errors. */
export function checkImage(name: string, bytes: Uint8Array): string[] {
  const errors: string[] = [];
  const ext = name.toLowerCase().match(/\.(svg|png)$/)?.[1];
  if (!ext) return [`${name}: a picture must be .svg or .png`];
  if (bytes.length > IMAGE_MAX) errors.push(`${name}: ${Math.round(bytes.length / 1024)} KB; the limit is ${IMAGE_MAX / 1024} KB`);
  if (!bytes.length) errors.push(`${name}: the file is empty`);
  if (ext === "png") {
    const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    if (!sig.every((b, i) => bytes[i] === b)) errors.push(`${name}: not a PNG file`);
  } else {
    let t = "";
    try { t = new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { errors.push(`${name}: the SVG must be saved as UTF-8 text`); }
    if (t && !/<svg[\s>]/i.test(t)) errors.push(`${name}: not an SVG file`);
    else if (t) { const why = svgProblem(t); if (why) errors.push(`${name}: the SVG contains ${why}; pictures must be plain drawings`); }
    const root = t.match(/<svg\b[^>]*>/i)?.[0] ?? "";
    if (root && !(/\swidth\s*=/.test(root) && /\sheight\s*=/.test(root))) errors.push(`${name}: the <svg> needs width and height (without them it shows at size 0)`);
  }
  return [...new Set(errors)];
}

/** An SVG with a viewBox but no width/height gets them from the viewBox, so it shows at its
 *  drawing size (the editors do this on upload; drawing tools often leave them out). */
export function sizeSvg(bytes: Uint8Array): Uint8Array {
  const t = new TextDecoder().decode(bytes);
  const root = t.match(/<svg\b[^>]*>/i)?.[0];
  if (!root || (/\swidth\s*=/.test(root) && /\sheight\s*=/.test(root))) return bytes;
  const vb = root.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*["']/i);
  if (!vb) return bytes;
  const add = `${/\swidth\s*=/.test(root) ? "" : ` width="${vb[1]}"`}${/\sheight\s*=/.test(root) ? "" : ` height="${vb[2]}"`}`;
  return new TextEncoder().encode(t.replace(root, root.replace(/^<svg\b/i, `<svg${add}`)));
}
