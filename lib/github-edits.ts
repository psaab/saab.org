// The remote editor's GitHub side for corrections to the imported problems (lib/edits.ts): the
// edit files and the phrase-book lines they need are committed together, on the same cms/… branch
// and pull request as the rest of the editor's work (lib/github-cms.ts).
import { GitHub, GitHubError, REPO, ensurePr, startSession, type Session, type Who } from "./github-cms";
import { SUITES, editsJson, type EditFile } from "./edits";
import { EDIT_LANGS, bookWith, type Books, type EditLang } from "./edits-check";
import type { Dict } from "./i18n";

const read = (gh: GitHub, path: string, ref: string) => gh.req<string>("GET", `/repos/${REPO}/contents/${path}?ref=${encodeURIComponent(ref)}`, undefined, true);
const editPath = (suite: string) => `data/edits/${suite}.json`, bookPath = (lang: EditLang, book: string) => `data/i18n/${lang}/${book}.json`;

/** Every edit file on `ref`, as text (to notice another editor's commit) and parsed. */
export async function loadEditFiles(gh: GitHub, ref: string): Promise<Record<string, { text: string; file: EditFile }>> {
  return Object.fromEntries(await Promise.all(Object.keys(SUITES).map(async (s) => {
    const text = await read(gh, editPath(s), ref);
    return [s, { text, file: JSON.parse(text) as EditFile }] as const;
  })));
}

/** What a suite's sentences are looked up in, per language: its own book and "core". */
export async function loadBooks(gh: GitHub, ref: string, book: string): Promise<Books> {
  return Object.fromEntries(await Promise.all(EDIT_LANGS.map(async (l) => {
    const [own, core] = await Promise.all([book, ...(book === "core" ? [] : ["core"])].map(async (b) => JSON.parse(await read(gh, bookPath(l, b), ref)) as Dict));
    return [l, { ...core, ...own }] as const;
  }))) as Books;
}

export interface EditCommit {
  files: { suite: string; before: string; file: EditFile }[];              // `before`: the text that was loaded
  lines: { lang: EditLang; book: string; add: Record<string, string> }[];
  message: string;
}
/** One commit with all of it, on the session's branch (made first if there is none). */
export async function saveEdits(gh: GitHub, who: Who, session: Session | null, c: EditCommit):
  Promise<{ session: Session; commit: string; warning?: string } | { errors: string[]; conflict?: boolean }> {
  const s = session ?? await startSession(gh, who), repo = `/repos/${REPO}`;
  const head = (await gh.req<{ object: { sha: string } }>("GET", `${repo}/git/ref/heads/${s.branch}`)).object.sha;
  const conflict = (what: string) => ({ errors: [`${what} changed on GitHub since you loaded it (another editor, or a commit to the branch): load it again, then redo your change`], conflict: true });
  const tree: { path: string; mode: string; type: string; content: string }[] = [];
  const put = (path: string, content: string) => tree.push({ path, mode: "100644", type: "blob", content });
  for (const f of c.files) {
    if (await read(gh, editPath(f.suite), head) !== f.before) return conflict(editPath(f.suite));
    put(editPath(f.suite), editsJson(f.file));
  }
  // (Lines are added to the book as it is on the branch now: others' lines are never lost.)
  for (const l of c.lines) if (Object.keys(l.add).length) put(bookPath(l.lang, l.book), bookWith(await read(gh, bookPath(l.lang, l.book), head), l.add));
  const base = await gh.req<{ tree: { sha: string } }>("GET", `${repo}/git/commits/${head}`);
  const made = await gh.req<{ sha: string }>("POST", `${repo}/git/trees`, { base_tree: base.tree.sha, tree });
  const commit = await gh.req<{ sha: string; html_url: string }>("POST", `${repo}/git/commits`, { message: `${c.message}\n\nMade with the saab.org web editor (/cms).`, tree: made.sha, parents: [head] });
  try {
    await gh.req("PATCH", `${repo}/git/refs/heads/${s.branch}`, { sha: commit.sha, force: false });
  } catch (e) {
    if (e instanceof GitHubError && (e.status === 409 || e.status === 422)) return conflict(`The branch ${s.branch}`);
    throw e;
  }
  const pr = await ensurePr(gh, who, s);
  return { session: pr.session, commit: commit.html_url, ...(pr.warning ? { warning: pr.warning } : {}) };
}

/** The commit's first line: "Correct mathcounts p553 (6 versions); hide hsm/algebra p12". */
export function describeEdits(before: EditFile, after: EditFile): string {
  const key = (e: object) => JSON.stringify(e), was = new Set([...before.texts, ...before.hidden].map(key)), is = new Set([...after.texts, ...after.hidden].map(key));
  const by = new Map<string, Set<number>>();
  for (const e of [...after.texts.filter((x) => !was.has(key(x))), ...before.texts.filter((x) => !is.has(key(x)))]) by.set(`${e.bank} ${e.id}`, (by.get(`${e.bank} ${e.id}`) ?? new Set()).add(e.v));
  const hid = after.hidden.filter((x) => !was.has(key(x))).map((h) => `${h.bank} ${h.id}`), shown = before.hidden.filter((x) => !after.hidden.some((h) => h.bank === x.bank && h.id === x.id)).map((h) => `${h.bank} ${h.id}`);
  const some = (l: string[]) => (l.length > 4 ? `${l.slice(0, 4).join(", ")} and ${l.length - 4} more` : l.join(", "));
  return [by.size && `correct ${some([...by].map(([k, v]) => `${k}${v.size > 1 ? ` (${v.size} versions)` : ""}`))}`, hid.length && `hide ${some(hid)}`, shown.length && `show ${some(shown)} again`].filter(Boolean).join("; ") || "no changes";
}
