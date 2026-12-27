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
// A page in another language is a file of its own, rendered in that language when the site is
// built: out/_lang/fr/about.html for /fr/about (scripts/build-static.mjs, scripts/i18n-head.ts).
export const LANG_DIR = "_lang";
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

// The card a link shows in a message (iMessage, WhatsApp, Slack, …): the page's own title and
// description, which are in its language, and a picture without words: the test's
// (scripts/share-cards.mjs), or the site's. og:url (WhatsApp wants it) keeps the query: some apps
// open it instead of the address that was sent, and a shared test's problems are in "?p=…".
const LOCALES: Record<string, string> = { en: "en_US", fr: "fr_FR", es: "es_ES", ar: "ar_AR" };
export const cardOf = (path: string) => `/og/${/^\/test\/([\w-]+)$/.exec(path)?.[1] ?? "home"}.jpg`;
/** The query without what other sites add to a link to follow it around. */
const ownQuery = (query: string) => {
  const kept = query.replace(/^\?/, "").split("&").filter((q) => q && !/^(fbclid|gclid|utm_\w+)(=|$)/.test(q));
  return kept.length ? `?${kept.join("&")}` : "";
};
function shareTags(html: string, path: string, lang: string, query: string): string {
  // (Both are taken from the page as they are: already escaped for an attribute, except quotes.)
  const quoted = (s: string) => s.replace(/"/g, "&quot;");
  const title = quoted(/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? ""), desc = /<meta name="description" content="([^"]*)"/.exec(html)?.[1];
  if (!title) return "";
  const name = title.endsWith(SITE_SUFFIX) ? title.slice(0, -SITE_SUFFIX.length) : title;
  const og = (p: string, v: string) => `<meta property="og:${p}" content="${v}"/>`;
  return og("type", "website") + og("site_name", "saab.org") + og("url", attr(pageUrl(path, lang) + ownQuery(query))) + og("title", name) + (desc ? og("description", desc) : "") + og("locale", LOCALES[lang] ?? LOCALES.en!)
    + og("image", SITE_ORIGIN + cardOf(path)) + og("image:type", "image/jpeg") + og("image:width", "1200") + og("image:height", "630") + og("image:alt", name)
    + `<meta name="twitter:card" content="summary_large_image"/>`;
}

// `path`: the page's address without a language ("/test/fraction"), for a page that has one in
// every language; its links for search engines (headLinks) and its card (shareTags) are added.
export function preparePage(html: string, nonce: string, dark: boolean, lang = "en", path?: string, query = ""): string {
  let out = html.replace(/<script(?=[\s>])/g, `<script nonce="${nonce}"`);
  if (path !== undefined) {
    const l = /^(fr|es|ar)$/.test(lang) ? lang : "en", more = headLinks(path, l) + shareTags(html, path, l, query);
    out = out.replace("</head>", () => more + "</head>");
  }
  if (dark) out = out.replace(/(<html\b[^>]*?)\sdata-theme="light"/, '$1 data-theme="dark"');
  // (A page with no file of its own in the language: the English one, which puts itself in the
  // language once its phrase book has loaded.)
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
