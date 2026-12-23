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
// The title and description: the build leaves each page's translations on its <html> tag
// (scripts/i18n-head.ts: data-title-fr="…", data-desc-fr="…"). The ones for `lang` go into <title>
// and the description tag, the English title stays in data-title-en for the page's own script
// (lib/lang.ts), and the rest are dropped.
export const HEAD_LANGS = ["fr", "es", "ar"] as const;
export const SITE_ORIGIN = "https://tests.saab.org";
/** Where a page is, in a language: "/about" in French is https://tests.saab.org/fr/about. */
export const pageUrl = (path: string, lang: string) => SITE_ORIGIN + encodeURI(lang === "en" ? path : `/${lang}${path === "/" ? "" : path}`);
// For search engines: which address this page is, and where it is in the other languages.
const headLinks = (path: string, lang: string) => `<link rel="canonical" href="${pageUrl(path, lang)}"/>`
  + ["en", ...HEAD_LANGS].map((l) => `<link rel="alternate" hreflang="${l}" href="${pageUrl(path, l)}"/>`).join("")
  + `<link rel="alternate" hreflang="x-default" href="${pageUrl(path, "en")}"/>`;
export const SITE_SUFFIX = " — saab.org";
/** Text made safe inside a double-quoted attribute, and inside <title>. */
export const attr = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const unescapeHtml = (s: string) => s.replace(/&(lt|gt|quot|#x27|#39|amp);/g, (_, e: string) => ({ lt: "<", gt: ">", quot: '"', "#x27": "'", "#39": "'", amp: "&" })[e]!);
const HEAD_ATTR = /\sdata-(title|desc)-(fr|es|ar)="([^"]*)"/g;

// `path`: the page's address without a language ("/test/fraction"), for a page that has one in
// every language; its links for search engines are added (headLinks).
export function preparePage(html: string, nonce: string, dark: boolean, lang = "en", path?: string): string {
  let out = html.replace(/<script(?=[\s>])/g, `<script nonce="${nonce}"`);
  if (path !== undefined) out = out.replace("</head>", () => headLinks(path, /^(fr|es|ar)$/.test(lang) ? lang : "en") + "</head>");
  if (dark) out = out.replace(/(<html\b[^>]*?)\sdata-theme="light"/, '$1 data-theme="dark"');
  const other = /^(fr|es|ar)$/.test(lang);
  if (other) out = out.replace(/(<html\b[^>]*?)\slang="en"/, `$1 lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}"`);
  const tag = /<html\b[^>]*>/.exec(out)?.[0];
  if (!tag || !tag.includes(" data-title-")) return out;
  let title: string | undefined, desc: string | undefined, titleEn: string | undefined;
  for (const m of tag.matchAll(HEAD_ATTR)) if (other && m[2] === lang) { if (m[1] === "title") title = m[3]; else desc = m[3]; }
  if (title !== undefined) out = out.replace(/<title>([^<]*)<\/title>/, (_, en: string) => { titleEn = en; return `<title>${title}</title>`; });
  if (desc !== undefined) out = out.replace(/(<meta name="description" content=")[^"]*"/, (_, a: string) => `${a}${desc}"`);
  const keep = titleEn === undefined ? "" : ` data-title-en="${titleEn.replace(/"/g, "&quot;")}"`;
  return out.replace(tag, () => tag.replace(HEAD_ATTR, "").replace(/>$/, `${keep}>`));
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
