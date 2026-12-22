// The site's security policy, in one place for both hosts: middleware.ts (Next.js on Vercel)
// and convex/http.ts (the static export on Convex). next.config.mjs repeats the plain headers
// (it can't import TypeScript); tests/security.test.ts checks the copies agree.

// Every response.
export const SECURITY_HEADERS: Record<string, string> = {
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

// Pictures are also served on their own, on this origin: an SVG opened directly must never run
// anything, so they get a policy that allows no scripts at all, and a sandbox.
export const PICTURE_DIRS = ["canned", "banks", "dmv"];
export const PICTURE_CSP = "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox";

// Only the remote problem editor may talk to GitHub's API (and it sends no Referer).
export const isCms = (path: string) => /^\/cms(\/|$|\.)/.test(path);

// Pages: scripts only from this site or, inline, with this request's nonce. No 'unsafe-inline'
// for scripts, so injected markup can't run code. `dev`: React's dev build needs eval.
export function pageCsp(nonce: string, path: string, dev = false): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "worker-src 'self'",
    `connect-src 'self'${isCms(path) ? " https://api.github.com" : ""}`,
    "object-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

export function newNonce(): string {
  return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
}

// Convex serves a static export, so it marks the page's scripts itself. The HTML is our own
// build, and Next.js escapes "<" inside its inline data, so "<script" only appears as a real tag.
// `lang`: the language the saab-lang cookie asks for (lib/i18n.ts), so the page arrives with its
// lang and direction; the phrase book itself is loaded by the page.
export function preparePage(html: string, nonce: string, dark: boolean, lang = "en"): string {
  let out = html.replace(/<script(?=[\s>])/g, `<script nonce="${nonce}"`);
  if (dark) out = out.replace(/(<html\b[^>]*?)\sdata-theme="light"/, '$1 data-theme="dark"');
  if (/^(fr|es|ar)$/.test(lang)) out = out.replace(/(<html\b[^>]*?)\slang="en"/, `$1 lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}"`);
  return out;
}

export const darkCookie = (cookie: string | null) => /(?:^|;\s*)saab-theme=dark(?:;|$)/.test(cookie ?? "");

// The exported file for a URL path, in the order a static host tries them
// (/test/calculus is test/calculus.html).
export function exportedFiles(path: string): string[] {
  if (path === "/" || path === "") return ["/index.html"];
  const p = path.endsWith("/") ? path.slice(0, -1) : path;
  const last = p.slice(p.lastIndexOf("/") + 1);
  return last.includes(".") ? [p] : [`${p}.html`, `${p}/index.html`];
}
