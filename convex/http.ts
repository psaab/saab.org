// Serves the static export (npm run build:static; stored by @convex-dev/static-hosting) with the
// protections the Next.js server gives on Vercel, from the same definitions (lib/security.ts):
// - pages: a Content-Security-Policy with a fresh nonce, put on every <script> as the page is
//   served; only /cms may connect to GitHub's API, and it sends no Referer;
// - the dark theme is rendered from the saab-theme cookie (data-theme on <html>), as on Vercel;
// - pictures (/canned, /banks, /dmv) get a policy that allows no scripts at all, and a sandbox;
// - everything gets nosniff, X-Frame-Options, a referrer policy and a permissions policy.
// /test/calculus is test/calculus.html; unknown paths get 404.html with status 404.
// /banks/... is stored in its own instance (bankPictures; see convex.config.ts).
import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { components } from "./_generated/api";
import {
  PICTURE_CSP, PICTURE_DIRS, SECURITY_HEADERS, darkCookie, exportedFiles, isCms, newNonce, pageCsp, preparePage,
} from "../lib/security";

const PICTURES = new RegExp(`^/(${PICTURE_DIRS.join("|")})/`);

function plain(status: number, text: string): Response {
  return new Response(text, { status, headers: { ...SECURITY_HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
}

const serve = httpAction(async (ctx, request) => {
  let path: string;
  try { path = decodeURIComponent(new URL(request.url).pathname); } catch { return plain(400, "Bad Request"); }
  if (path.includes("\0") || path.split("/").includes("..")) return plain(400, "Bad Request");

  const store = path.startsWith("/banks/") ? components.bankPictures : components.staticHosting;
  const lookup = (file: string) => ctx.runQuery(store.lib.resolveAssetForHttp, { path: file, spaFallback: false });
  let file = "", asset = null, status = 200;
  for (const f of exportedFiles(path)) {
    asset = await lookup(f);
    if (asset?.storageUrl) { file = f; break; }
  }
  if (!asset?.storageUrl) {
    asset = await ctx.runQuery(components.staticHosting.lib.resolveAssetForHttp, { path: "/404.html", spaFallback: false });
    if (!asset?.storageUrl) return plain(404, "Not Found");
    file = "/404.html"; status = 404;
  }
  const html = asset.contentType.startsWith("text/html");
  const headers: Record<string, string> = { ...SECURITY_HEADERS, "Content-Type": asset.contentType };

  if (!html) {
    if (PICTURES.test(file)) headers["Content-Security-Policy"] = PICTURE_CSP;
    headers["Cache-Control"] = file.startsWith("/_next/static/")
      ? "public, max-age=31536000, immutable" // content-hashed names
      : "public, max-age=0, must-revalidate";
    if (asset.etag) {
      headers.ETag = asset.etag;
      const inm = request.headers.get("If-None-Match");
      if (inm?.split(",").some((t) => t.trim().replace(/^W\//, "") === asset.etag)) {
        return new Response(null, { status: 304, headers });
      }
    }
  }
  const stored = await fetch(asset.storageUrl);
  if (!stored.ok || !stored.body) return plain(502, "Storage error");
  if (!html) return new Response(stored.body, { status, headers });

  // A page: a fresh nonce and the theme from the cookie, so never cached.
  const nonce = newNonce();
  headers["Content-Security-Policy"] = pageCsp(nonce, path);
  headers["Cache-Control"] = "private, no-store";
  headers.Vary = "Cookie";
  if (isCms(path)) headers["Referrer-Policy"] = "no-referrer";
  return new Response(preparePage(await stored.text(), nonce, darkCookie(request.headers.get("Cookie"))), { status, headers });
});

const http = httpRouter();
http.route({ pathPrefix: "/", method: "GET", handler: serve });
export default http;
