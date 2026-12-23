// Every page gets a Content-Security-Policy with a fresh nonce (lib/security.ts): scripts run
// only from this site or, inline, with the nonce (Next.js puts it on its own scripts;
// app/layout.tsx on the theme script). Pages are already rendered per request (the theme
// cookie), so this costs nothing in caching. Static files (pictures, MathJax, the dictionary) get
// their headers from next.config.mjs instead. On Convex, convex/http.ts does this job.
import { NextResponse, type NextRequest } from "next/server";
import { newNonce, pageCsp } from "@/lib/security";
import { isTranslatedPath, splitLang } from "@/lib/i18n";

export function middleware(req: NextRequest) {
  const nonce = newNonce();
  const csp = pageCsp(nonce, req.nextUrl.pathname, process.env.NODE_ENV === "development");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp); // Next.js reads the nonce from here
  // "/fr/about" is "/about" in French (lib/i18n.ts: splitLang); the page reads the address itself.
  const at = splitLang(req.nextUrl.pathname);
  const to = at.lang && isTranslatedPath(at.path) ? Object.assign(req.nextUrl.clone(), { pathname: at.path }) : null;
  const res = to ? NextResponse.rewrite(to, { request: { headers } }) : NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", csp);
  return res;
}

export const config = {
  matcher: [{ source: "/((?!_next/static|_next/image|mathjax/|banks/|canned/|dmv/|dict/|icon.svg|favicon.ico).*)" }],
};
