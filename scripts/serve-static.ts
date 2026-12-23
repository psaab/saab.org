// Serves the static export (out/ and out-banks/, from `npm run build`) the way production
// (Convex, convex/http.ts) does, through the same serveExport: for checking the real site locally
// and in CI. `npm run serve:static [-- port [host]]` (default 3100 on 0.0.0.0, so the headless
// Chrome container can reach it).
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { serveExport } from "../lib/static-serve.js";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".gif": "image/gif", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".woff": "font/woff",
};
const roots = [resolve("out"), resolve("out-banks")];
const port = Number(process.argv[2] ?? 3100), host = process.argv[3] ?? "0.0.0.0";

async function find(file: string) {
  for (const root of roots) {
    const p = resolve(join(root, file));
    if (!p.startsWith(root + sep)) return null;
    const s = await stat(p).catch(() => null);
    if (!s?.isFile()) continue;
    return {
      contentType: TYPES[extname(p).toLowerCase()] ?? "application/octet-stream",
      etag: `"${s.size.toString(36)}-${Math.floor(s.mtimeMs).toString(36)}"`,
      open: async () => new Response(await readFile(p)),
    };
  }
  return null;
}

createServer(async (req, res) => {
  try {
    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === "string") headers.set(k, v);
    const r = await serveExport(new Request(`http://${req.headers.host ?? "localhost"}${req.url}`, { method: req.method, headers }), find);
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(r.body ? Buffer.from(await r.arrayBuffer()) : undefined);
  } catch (e) {
    res.writeHead(500, { "Content-Type": "text/plain" }); res.end("Server error");
    console.error(e);
  }
}).listen(port, host, () => console.log(`static export on http://${host}:${port}`));
