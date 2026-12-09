// Dev-only (a production build never compiles *.dev.ts): serves .cache/content-report.json,
// written by `npm run content-report`, to the local admin browser.
import { readFile, stat } from "node:fs/promises";
import { localOnly } from "@/lib/admin-guard";

export async function GET(req: Request) {
  const refused = localOnly(req); // dev server on 127.0.0.1 only, this machine's Host names
  if (refused) return refused;
  try {
    const [body, st] = await Promise.all([readFile(".cache/content-report.json", "utf8"), stat(".cache/content-report.json")]);
    return new Response(body, { headers: { "content-type": "application/json", "x-report-mtime": String(st.mtimeMs), "cache-control": "no-store" } });
  } catch {
    return Response.json({ missing: true }, { status: 404 });
  }
}
