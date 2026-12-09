// Every page gets a Content-Security-Policy with a fresh nonce: scripts run only from this site
// or, inline, with the nonce (Next.js puts it on its own scripts; app/layout.tsx on the theme
// script). No 'unsafe-inline' for scripts, so injected markup can't run code. Pages are already
// rendered per request (the theme cookie), so this costs nothing in caching. Static files
// (pictures, MathJax, the dictionary) get their headers from next.config.mjs instead.
import { NextResponse, type NextRequest } from "next/server";

export function middleware(req: NextRequest) {
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
  const dev = process.env.NODE_ENV === "development";
  // Only the remote problem editor (/cms) may talk to GitHub's API.
  const cms = /^\/cms(\/|$)/.test(req.nextUrl.pathname);
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'${dev ? " 'unsafe-eval'" : ""}`, // dev: React's dev build needs eval
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "worker-src 'self'",
    `connect-src 'self'${cms ? " https://api.github.com" : ""}`,
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", csp); // Next.js reads the nonce from here
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", csp);
  return res;
}

export const config = {
  matcher: [{ source: "/((?!_next/static|_next/image|mathjax/|banks/|canned/|dmv/|dict/|icon.svg|favicon.ico).*)" }],
};
