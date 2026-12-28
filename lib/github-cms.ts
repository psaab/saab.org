// The remote editor's GitHub side (app/cms): canned banks are read from the repository and
// saved as commits to a branch with a pull request, never to main. CI checks the pull request
// (npm test, including scripts/check-canned-edits.ts for permanent ids); merging and deploying
// stay with the owner. Runs in the browser with the editor's own token; the only server it
// talks to is api.github.com (the /cms CSP allows nothing else).
import { bankJson, checkImage, imageName, saveGate, type CannedBank } from "./canned";

export const REPO = process.env.NEXT_PUBLIC_CMS_REPO || "psaab/saab.org";
const API = "https://api.github.com";
const DIR = "data/canned";

export class GitHubError extends Error { constructor(public status: number, message: string) { super(message); } }

const utf8ToB64 = (s: string) => { let bin = ""; for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b); return btoa(bin); };
const b64ToUtf8 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

export class GitHub {
  constructor(private token: string) {}
  /** `raw`: the file itself, as text (GitHub sends no base64 of a file over 1 MB). */
  async req<T>(method: string, path: string, body?: unknown, raw = false): Promise<T> {
    const r = await fetch(`${API}${path}`, {
      method, cache: "no-store",
      headers: { authorization: `Bearer ${this.token}`, accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json", "x-github-api-version": "2022-11-28", ...(body ? { "content-type": "application/json" } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!r.ok) {
      const x = await r.json().catch(() => ({})) as { message?: string };
      const why = r.status === 401 ? "the token was refused (expired or mistyped?)"
        : r.status === 403 || r.status === 404 ? `the token can't ${method === "GET" ? "read" : "write"} ${REPO} (${x.message ?? r.status}): it needs Contents and Pull requests, read and write, on this repository`
        : x.message ?? `HTTP ${r.status}`;
      throw new GitHubError(r.status, `GitHub: ${why}`);
    }
    return r.status === 204 ? (undefined as T) : raw ? r.text() as Promise<T> : r.json() as Promise<T>;
  }
}

export interface Who { login: string; canPush: boolean; main: string }
export async function whoAmI(gh: GitHub): Promise<Who> {
  const [u, repo] = await Promise.all([gh.req<{ login: string }>("GET", "/user"), gh.req<{ default_branch: string; permissions?: { push?: boolean } }>("GET", `/repos/${REPO}`)]);
  return { login: u.login, canPush: !!repo.permissions?.push, main: repo.default_branch };
}

/** Work in progress from this editor: an open pull request from a cms/… branch, or such a branch
 *  without one yet (number 0; url = GitHub's page to open the pull request). */
export interface Session { number: number; title: string; branch: string; url: string; author: string }
export const compareUrl = (main: string, branch: string) => `https://github.com/${REPO}/compare/${main}...${branch}?expand=1`;
export async function openSessions(gh: GitHub, main: string): Promise<Session[]> {
  const [prs, refs] = await Promise.all([
    gh.req<{ number: number; title: string; html_url: string; user: { login: string }; head: { ref: string; repo: { full_name: string } | null } }[]>("GET", `/repos/${REPO}/pulls?state=open&per_page=50`),
    gh.req<{ ref: string }[]>("GET", `/repos/${REPO}/git/matching-refs/heads/cms/`).catch(() => []),
  ]);
  const open = prs.filter((p) => p.head.ref.startsWith("cms/") && p.head.repo?.full_name === REPO)
    .map((p) => ({ number: p.number, title: p.title, branch: p.head.ref, url: p.html_url, author: p.user.login }));
  const loose = refs.map((r) => r.ref.replace(/^refs\/heads\//, "")).filter((b) => !open.some((s) => s.branch === b))
    .map((b) => ({ number: 0, title: `Branch ${b} (no pull request yet)`, branch: b, url: compareUrl(main, b), author: b.replace(/^cms\/|-\d{12}$/g, "") }));
  return [...open, ...loose];
}

type File = { name: string; path: string; sha: string; type: string };
async function readBanks(gh: GitHub, ref: string): Promise<Map<string, { sha: string; bank?: CannedBank; error?: string }>> {
  const list = await gh.req<File[]>("GET", `/repos/${REPO}/contents/${DIR}?ref=${encodeURIComponent(ref)}`);
  const out = new Map<string, { sha: string; bank?: CannedBank; error?: string }>();
  await Promise.all(list.filter((f) => f.type === "file" && f.name.endsWith(".json")).map(async (f) => {
    const x = await gh.req<{ content: string; sha: string }>("GET", `/repos/${REPO}/contents/${f.path}?ref=${encodeURIComponent(ref)}`);
    const name = f.name.replace(/\.json$/, "");
    try { out.set(name, { sha: x.sha, bank: JSON.parse(b64ToUtf8(x.content)) }); } catch (e) { out.set(name, { sha: x.sha, error: `not valid JSON: ${(e as Error).message}` }); }
  }));
  return out;
}

/** Every bank on `ref` (a session's branch, or main), with main's version as the base for the
 *  permanent-id rules. version = the file's blob sha on `ref`. */
export async function loadBanks(gh: GitHub, ref: string, main: string) {
  const [here, onMain] = await Promise.all([readBanks(gh, ref), ref === main ? null : readBanks(gh, main)]);
  return [...here].sort(([a], [b]) => a.localeCompare(b)).map(([name, f]) => ({
    name, version: f.sha, bank: f.bank, error: f.error,
    base: onMain ? onMain.get(name)?.bank ?? null : f.bank,
  }));
}

/** What changed, for the commit message: "add a, b; change c; retire d". */
export function describe(before: CannedBank | undefined, after: CannedBank): string {
  const old = new Map((before?.items ?? []).map((it) => [it.id, it]));
  const add: string[] = [], change: string[] = [], retire: string[] = [];
  for (const it of after.items) {
    const was = old.get(it.id);
    if (!was) add.push(it.id);
    else if (JSON.stringify(was) !== JSON.stringify(it)) (it.status === "retired" && was.status !== "retired" ? retire : change).push(it.id);
  }
  const removed = [...old.keys()].filter((id) => !after.items.some((it) => it.id === id));
  const parts = [add.length && `add ${add.join(", ")}`, change.length && `change ${change.join(", ")}`, retire.length && `retire ${retire.join(", ")}`, removed.length && `remove drafts ${removed.join(", ")}`, before && before.title !== after.title && "retitle"].filter(Boolean);
  return parts.join("; ") || "no item changes";
}

/** A new cms/<login>-<time> branch from main's head. */
export async function startSession(gh: GitHub, who: Who): Promise<Session> {
  const head = await gh.req<{ object: { sha: string } }>("GET", `/repos/${REPO}/git/ref/heads/${who.main}`);
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  const branch = `cms/${who.login.toLowerCase().replace(/[^a-z0-9-]/g, "-")}-${stamp}`;
  await gh.req("POST", `/repos/${REPO}/git/refs`, { ref: `refs/heads/${branch}`, sha: head.object.sha });
  return { number: 0, title: `Branch ${branch}`, branch, url: compareUrl(who.main, branch), author: who.login };
}

/** After a commit: open the session's pull request if it has none. One that can't be opened (a
 *  token without Pull requests: write) leaves the work on the branch, with GitHub's page to open
 *  the pull request by hand. */
export async function ensurePr(gh: GitHub, who: Who, s: Session): Promise<{ session: Session; warning?: string }> {
  if (s.number) return { session: s };
  try {
    const pr = await gh.req<{ number: number; html_url: string; title: string }>("POST", `/repos/${REPO}/pulls`, {
      title: `Problem edits from the web editor (${who.login})`, head: s.branch, base: who.main,
      body: [
        `Edits to the hand-written problems (\`${DIR}/\`, pictures in \`public/canned/\`) or corrections to the imported ones (\`data/edits/\`, with their lines in \`data/i18n/\`), made in the web editor (\`/cms\`) by ${who.login}. Each save is a commit on this branch.`,
        "",
        "- CI runs `npm test`: the validator, grading in every answer mode, MathJax, duplicates, pictures, every live item served by a test, that no live id or variant was removed, that every correction still applies, and that every sentence has its French, Spanish and Arabic line.",
        "- To publish: merge, then deploy as usual (`npm run deploy`, to Convex).",
      ].join("\n"),
    });
    return { session: { ...s, number: pr.number, url: pr.html_url, title: pr.title } };
  } catch (e) {
    return { session: s, warning: `The pull request couldn't be opened (${(e as Error).message.replace(/^GitHub: /, "")}). Your commits are safe on ${s.branch}: open the pull request on GitHub (the link above), or give the token Pull requests: write.` };
  }
}

/** Commit one bank. Without a session, first makes a branch from main and opens a pull request.
 *  `sha` is the file's blob sha the editor loaded (null: a new bank); GitHub refuses the commit
 *  with 409 if the file changed since. */
export async function saveBank(gh: GitHub, who: Who, session: Session | null, o: { name: string; bank: CannedBank; sha: string | null; before?: CannedBank; base: CannedBank | null }):
  Promise<{ session: Session; commit: string; warning?: string } | { errors: string[]; conflict?: boolean }> {
  const errors = saveGate(o.name, o.base, o.bank);
  if (errors.length) return { errors };
  const s = session ?? await startSession(gh, who);
  const message = `${o.name}: ${describe(o.before, o.bank)}\n\nMade with the saab.org web editor (/cms).`;
  let commit: { commit: { html_url: string } };
  try {
    commit = await gh.req("PUT", `/repos/${REPO}/contents/${DIR}/${o.name}.json`, { message, content: utf8ToB64(bankJson(o.bank)), branch: s.branch, ...(o.sha ? { sha: o.sha } : {}) });
  } catch (e) {
    if (e instanceof GitHubError && (e.status === 409 || e.status === 422)) return { errors: [`${o.name}.json changed on GitHub since you loaded it (another editor, or a commit to the branch): load it again, then redo your change`], conflict: true };
    throw e;
  }
  const pr = await ensurePr(gh, who, s);
  return { session: pr.session, commit: commit.commit.html_url, ...(pr.warning ? { warning: pr.warning } : {}) };
}

const bytesToB64 = (bytes: Uint8Array) => { let bin = ""; for (const b of bytes) bin += String.fromCharCode(b); return btoa(bin); };

/** Commit a picture to public/canned/<bank>/ on the session's branch (making the branch and the
 *  pull request if needed). A taken name gets -2, -3, …; the same file again is reused. */
export async function uploadImage(gh: GitHub, who: Who, session: Session | null, o: { bank: string; name: string; bytes: Uint8Array }):
  Promise<{ session: Session; path: string; warning?: string } | { errors: string[] }> {
  const name = imageName(o.name);
  if (!name) return { errors: ["a picture must be .svg or .png"] };
  const errors = checkImage(name, o.bytes);
  if (errors.length) return { errors };
  const s = session ?? await startSession(gh, who);
  const data = bytesToB64(o.bytes);
  const [stem, ext] = [name.replace(/\.(svg|png)$/, ""), name.match(/\.(svg|png)$/)![1]];
  for (let n = 1; n < 100; n++) {
    const file = `${n === 1 ? stem : `${stem}-${n}`}.${ext}`, path = `public/canned/${o.bank}/${file}`;
    const existing = await gh.req<{ content: string }>("GET", `/repos/${REPO}/contents/${path}?ref=${encodeURIComponent(s.branch)}`).catch((e) => {
      if (e instanceof GitHubError && e.status === 404) return null;
      throw e;
    });
    if (existing && existing.content.replace(/\s/g, "") === data) return { session: s, path: `/canned/${o.bank}/${file}` };
    if (existing) continue;
    await gh.req("PUT", `/repos/${REPO}/contents/${path}`, { message: `${o.bank}: add picture ${file}\n\nMade with the saab.org web editor (/cms).`, content: data, branch: s.branch });
    const pr = await ensurePr(gh, who, s);
    return { session: pr.session, path: `/canned/${o.bank}/${file}`, ...(pr.warning ? { warning: pr.warning } : {}) };
  }
  return { errors: ["too many pictures with that name"] };
}

/** A picture as a data: URL from the branch, for previews of pictures not deployed yet. */
export async function imageFromBranch(gh: GitHub, ref: string, path: string): Promise<string | null> {
  const m = path.match(/^\/canned\/[a-z0-9-]+\/[\w.-]+\.(svg|png)$/);
  if (!m) return null;
  const x = await gh.req<{ content: string }>("GET", `/repos/${REPO}/contents/public${path}?ref=${encodeURIComponent(ref)}`).catch(() => null);
  return x ? `data:image/${m[1] === "svg" ? "svg+xml" : "png"};base64,${x.content.replace(/\s/g, "")}` : null;
}
