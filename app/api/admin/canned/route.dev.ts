// Dev-only (a production build never compiles *.dev.ts): canned banks in data/canned/.
//   GET   every bank, read fresh, with its mtime
//   POST  { name, bank, mtime } saves one bank (the editor at /admin/canned). It refuses if the
//         file changed on disk since it was loaded (mtime), if a live or retired item would lose
//         its permanent id, or if a live/retired item has validator errors (drafts may be saved
//         half-written; npm test still fails on them). Writes atomically (temp file + rename).
//         Never runs git.
import { readdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { bankJson, checkEdit, validateBank, type CannedBank } from "@/lib/canned";

const DIR = "data/canned";
const NAME = /^[a-z0-9][a-z0-9-]*$/;

function local(req: Request): Response | null {
  if (process.env.NODE_ENV !== "development") return new Response("Not found", { status: 404 });
  // The Host header the browser sent (req.url can carry the bind address, e.g. 0.0.0.0); checking
  // it also stops DNS-rebinding pages from reaching the API.
  const hostport = req.headers.get("host") ?? "", host = hostport.replace(/:\d+$/, "");
  if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host) && process.env.ADMIN_ALLOW_HOST !== host) return new Response("Local only", { status: 403 });
  // Writes only from the admin page itself (no cross-site form posts).
  if (req.method === "POST") {
    const origin = req.headers.get("origin");
    if (!origin || new URL(origin).host !== hostport || !req.headers.get("content-type")?.startsWith("application/json")) return new Response("Forbidden", { status: 403 });
  }
  return null;
}

const mtimeOf = (f: string) => stat(f).then((s) => s.mtimeMs, () => null);

export async function GET(req: Request) {
  const no = local(req);
  if (no) return no;
  const files = (await readdir(DIR)).filter((f) => f.endsWith(".json")).sort();
  const banks = await Promise.all(files.map(async (f) => {
    const name = f.replace(/\.json$/, ""), path = `${DIR}/${f}`;
    const [text, mtime] = await Promise.all([readFile(path, "utf8"), mtimeOf(path)]);
    try { return { name, mtime, bank: JSON.parse(text) }; } catch (e) { return { name, mtime, error: `not valid JSON: ${(e as Error).message}` }; }
  }));
  return Response.json({ banks }, { headers: { "cache-control": "no-store" } });
}

export async function POST(req: Request) {
  const no = local(req);
  if (no) return no;
  let body: { name?: string; bank?: CannedBank; mtime?: number | null };
  try { body = await req.json(); } catch { return Response.json({ errors: ["not JSON"] }, { status: 400 }); }
  const { name, bank, mtime } = body;
  if (!name || !NAME.test(name) || !bank) return Response.json({ errors: ["a bank name (lowercase letters, digits, dashes) and a bank are required"] }, { status: 400 });
  const path = `${DIR}/${name}.json`;
  const now = await mtimeOf(path);
  if (now !== (mtime ?? null))
    return Response.json({ errors: [now === null ? `${name}.json no longer exists on disk` : mtime == null ? `${name}.json already exists` : `${name}.json changed on disk since you loaded it (another editor, git checkout?): reload to get it, then redo your change`], conflict: true }, { status: 409 });
  let before: CannedBank | null = null;
  if (now !== null) try { before = JSON.parse(await readFile(path, "utf8")); } catch { before = null; }
  // Drafts may be saved with errors; everything a student can get may not.
  const gate = validateBank(name, { ...bank, items: (bank.items ?? []).filter((it) => it?.status !== "draft") });
  const errors = [...checkEdit(before, bank), ...gate.errors];
  if (errors.length) return Response.json({ errors }, { status: 422 });
  const tmp = `${path}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, bankJson(bank));
  await rename(tmp, path);
  return Response.json({ ok: true, mtime: await mtimeOf(path), check: validateBank(name, bank) }, { headers: { "cache-control": "no-store" } });
}
