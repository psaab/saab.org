// Dev-only: every canned bank, read fresh from data/canned/ (so a saved edit shows on reload).
import { readdir, readFile } from "node:fs/promises";

export async function GET(req: Request) {
  if (process.env.NODE_ENV !== "development") return new Response("Not found", { status: 404 });
  const host = new URL(req.url).hostname;
  if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host) && process.env.ADMIN_ALLOW_HOST !== host) return new Response("Local only", { status: 403 });
  const files = (await readdir("data/canned")).filter((f) => f.endsWith(".json")).sort();
  const banks = await Promise.all(files.map(async (f) => {
    const name = f.replace(/\.json$/, ""), text = await readFile(`data/canned/${f}`, "utf8");
    try { return { name, bank: JSON.parse(text) }; } catch (e) { return { name, error: `not valid JSON: ${(e as Error).message}` }; }
  }));
  return Response.json({ banks }, { headers: { "cache-control": "no-store" } });
}
