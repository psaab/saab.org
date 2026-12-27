// How the site's static export (npm run build) is served: by convex/http.ts in production
// (files in Convex storage) and by scripts/serve-static.ts locally and in CI (files in out/ and
// out-banks/). One function, so what CI tests is what production does. The policy itself is in
// lib/security.ts.
import {
  LANG_DIR, PICTURE_CSP, PICTURE_DIRS, SECURITY_HEADERS, darkCookie, exportedFiles, isCms, newNonce, pageCsp, preparePage,
} from "./security.js";
import { isTranslatedPath, langCookie, pageLang, splitLang } from "./i18n.js";

export interface StoredFile {
  contentType: string;
  etag?: string; // quoted, e.g. "\"abc\""
  open(): Promise<Response>; // the file's bytes (a failed response for a storage error)
}
// Looks a file of the export up by its path ("/test/calculus.html"); null if there is none.
export type FindFile = (file: string) => Promise<StoredFile | null>;

const PICTURES = new RegExp(`^/(${PICTURE_DIRS.join("|")})/`);

function plain(status: number, text: string): Response {
  return new Response(text, { status, headers: { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
}

export async function serveExport(request: Request, find: FindFile): Promise<Response> {
  if (request.method !== "GET" && request.method !== "HEAD") return plain(405, "Method Not Allowed");
  let path: string;
  try { path = decodeURIComponent(new URL(request.url).pathname); } catch { return plain(400, "Bad Request"); }
  if (path.includes("\0") || path.includes("\\") || path.split("/").includes("..")) return plain(400, "Bad Request");
  // "/fr/…" is the same file as "/…", served in French (lib/i18n.ts: splitLang). A page that has
  // no translation has no such address.
  // (The router asks for the home page's data as "/fr.txt": it is "/index.txt".)
  path = path.replace(/^\/(fr|es|ar)\.txt$/, "/$1/index.txt");
  const at = splitLang(path), fixed = at.lang && isTranslatedPath(at.path) ? at.lang : null;
  if (at.lang && !fixed) return new Response(null, { status: 308, headers: { ...SECURITY_HEADERS, Location: at.path } });
  path = at.path;

  const byName = path.startsWith(`/${LANG_DIR}/`); // (those files are served at /fr/…, never by name)
  const cookie = request.headers.get("Cookie");
  const lang = fixed ?? pageLang(path, langCookie(cookie));
  // A page in another language is its own file (rendered in the language when the site was
  // built); the English one stands in where there is none.
  const inLang = (files: string[]) => lang === "en" ? files : [...files.filter((f) => f.endsWith(".html")).map((f) => `/${LANG_DIR}/${lang}${f}`), ...files];

  let file = "", stored: StoredFile | null = null, status = 200;
  for (const f of byName ? [] : inLang(exportedFiles(path))) {
    stored = await find(f);
    if (stored) { file = f; break; }
  }
  if (!stored) {
    for (const f of inLang(["/404.html"])) {
      stored = await find(f);
      if (stored) { file = f; break; }
    }
    if (!stored) return plain(404, "Not Found");
    status = 404;
  }
  const html = stored.contentType.startsWith("text/html");
  const headers: Record<string, string> = { ...SECURITY_HEADERS, "Content-Type": stored.contentType };

  if (!html) {
    if (PICTURES.test(file)) headers["Content-Security-Policy"] = PICTURE_CSP;
    headers["Cache-Control"] = file.startsWith("/_next/static/")
      ? "public, max-age=31536000, immutable" // content-hashed names
      : "public, max-age=0, must-revalidate";
    if (stored.etag) {
      headers.ETag = stored.etag;
      const inm = request.headers.get("If-None-Match");
      if (status === 200 && inm?.split(",").some((t) => t.trim().replace(/^W\//, "") === stored.etag)) {
        return new Response(null, { status: 304, headers });
      }
    }
  }
  const body = await stored.open();
  if (!body.ok || !body.body) return plain(502, "Storage error");
  // (The size of a file sent as it is: WhatsApp wants to know a link's picture is small.)
  const size = body.headers.get("Content-Length");
  if (!html && size && !body.headers.get("Content-Encoding") && /^\/og\//.test(file)) headers["Content-Length"] = size;
  if (!html) return new Response(request.method === "HEAD" ? null : body.body, { status, headers });

  // A page: a fresh nonce and the theme from the cookie, so never cached.
  const nonce = newNonce();
  headers["Content-Security-Policy"] = pageCsp(nonce, path);
  headers["Cache-Control"] = "private, no-store";
  headers.Vary = "Cookie";
  if (isCms(path)) headers["Referrer-Policy"] = "no-referrer";
  // (The address search engines are given has no trailing slash and no ".html".)
  const bare = path.replace(/(?:\/index)?\.html$/, "").replace(/\/+$/, "") || "/";
  const page = preparePage(await body.text(), nonce, darkCookie(cookie), lang,
    status === 200 && isTranslatedPath(bare) ? bare : undefined, new URL(request.url).search);
  return new Response(request.method === "HEAD" ? null : page, { status, headers });
}
