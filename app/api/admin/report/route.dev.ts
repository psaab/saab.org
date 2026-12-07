// Dev-only (a production build never compiles *.dev.ts): serves .cache/content-report.json,
// written by `npm run content-report`, to the local admin browser.
import { readFile, stat } from "node:fs/promises";

export async function GET(req: Request) {
  if (process.env.NODE_ENV !== "development") return new Response("Not found", { status: 404 });
  // The Host header the browser sent (req.url can carry the bind address); checking it also
  // stops DNS-rebinding pages from reaching the API.
  const host = (req.headers.get("host") ?? "").replace(/:\d+$/, "");
  if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host) && process.env.ADMIN_ALLOW_HOST !== host)
    return new Response("Local only", { status: 403 });
  try {
    const [body, st] = await Promise.all([readFile(".cache/content-report.json", "utf8"), stat(".cache/content-report.json")]);
    return new Response(body, { headers: { "content-type": "application/json", "x-report-mtime": String(st.mtimeMs), "cache-control": "no-store" } });
  } catch {
    return Response.json({ missing: true }, { status: 404 });
  }
}
