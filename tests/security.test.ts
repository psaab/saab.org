// The security policy (lib/security.ts) is used by middleware.ts on Vercel and convex/http.ts on
// Convex; next.config.mjs repeats the plain headers. These must not drift apart.
import test from "node:test";
import assert from "node:assert";
import { pathToFileURL } from "node:url";
import { PICTURE_CSP, PICTURE_DIRS, SECURITY_HEADERS, darkCookie, attr, exportedFiles, pageCsp, preparePage, unescapeHtml } from "../lib/security.js";

test("next.config.mjs sends the same headers as lib/security.ts", async () => {
  const cfg = (await import(pathToFileURL("next.config.mjs").href)).default;
  const rules: { source: string; headers: { key: string; value: string }[] }[] = await cfg.headers();
  const all = rules.find((r) => r.source === "/:path*")!;
  assert.deepStrictEqual(Object.fromEntries(all.headers.map((h) => [h.key, h.value])), SECURITY_HEADERS);
  for (const d of PICTURE_DIRS) {
    const r = rules.find((x) => x.source === `/${d}/:path*`);
    assert.strictEqual(r?.headers.find((h) => h.key === "Content-Security-Policy")?.value, PICTURE_CSP, d);
  }
  assert.ok(rules.some((r) => r.source === "/cms" && r.headers.some((h) => h.key === "Referrer-Policy" && h.value === "no-referrer")));
});

test("page policy: nonce scripts only; GitHub only from /cms", () => {
  const p = pageCsp("abc", "/test/calculus");
  assert.match(p, /script-src 'self' 'nonce-abc'(;|$)/);
  assert.doesNotMatch(p, /unsafe-inline'[^;]*;?\s*$|script-src[^;]*unsafe-inline/);
  assert.doesNotMatch(p, /api\.github\.com/);
  assert.match(pageCsp("abc", "/cms"), /connect-src 'self' https:\/\/api\.github\.com/);
  assert.doesNotMatch(pageCsp("abc", "/cmsx"), /api\.github\.com/);
  assert.match(pageCsp("abc", "/", true), /'unsafe-eval'/);
});

test("Convex: every script in an exported page gets the nonce; the theme follows the cookie", () => {
  const html = '<!DOCTYPE html><html lang="en" data-theme="light"><head><script>a()</script><script src="/x.js" async=""></script></head>'
    + '<body><script>self.__next_f.push([1,"\\u003cscript\\u003e"])</script><noscript>x</noscript></body></html>';
  const out = preparePage(html, "N1", false);
  assert.strictEqual(out.match(/<script/g)!.length, 3);
  assert.strictEqual(out.match(/<script nonce="N1"/g)!.length, 3);
  assert.ok(out.includes('data-theme="light"') && out.includes("<noscript>"));
  assert.ok(preparePage(html, "N1", true).includes('<html lang="en" data-theme="dark">'));
  assert.ok(preparePage(html, "N1", false, "ar").includes('<html lang="ar" dir="rtl" data-theme="light">'));
  assert.ok(preparePage(html, "N1", true, "fr").includes('<html lang="fr" dir="ltr" data-theme="dark">'));
  assert.ok(preparePage(html, "N1", false, "xx").includes('<html lang="en" data-theme="light">'));
  assert.ok(darkCookie("a=1; saab-theme=dark") && darkCookie("saab-theme=dark; b=2"));
  assert.ok(!darkCookie("saab-theme=light") && !darkCookie("xsaab-theme=dark") && !darkCookie(null));
});

test("Convex: the title and description are served in the cookie's language", () => {
  const html = '<!DOCTYPE html><html data-title-fr="Fractions &amp; Cie — saab.org" data-desc-fr="Les &quot;fractions&quot;." data-title-ar="كسور — saab.org" data-desc-ar="الكسور." lang="en" data-theme="light">'
    + '<head><title>Fractions &amp; Co — saab.org</title><meta name="description" content="About fractions."/></head><body></body></html>';
  const en = preparePage(html, "N", false);
  assert.ok(en.includes('<html lang="en" data-theme="light">') && en.includes("<title>Fractions &amp; Co — saab.org</title>") && en.includes('content="About fractions."'));
  const fr = preparePage(html, "N", false, "fr");
  assert.ok(fr.includes('<html lang="fr" dir="ltr" data-theme="light" data-title-en="Fractions &amp; Co — saab.org">'));
  assert.ok(fr.includes("<title>Fractions &amp; Cie — saab.org</title>") && fr.includes('<meta name="description" content="Les &quot;fractions&quot;."/>'));
  const ar = preparePage(html, "N", true, "ar");
  assert.ok(ar.includes("<title>كسور — saab.org</title>") && ar.includes('content="الكسور."') && !ar.includes("data-title-fr") && !ar.includes("data-desc-"));
  // (No Spanish on this page: it stays English, with nothing left over.)
  const es = preparePage(html, "N", false, "es");
  assert.ok(es.includes('<html lang="es" dir="ltr" data-theme="light">') && es.includes("<title>Fractions &amp; Co — saab.org</title>"));
  assert.strictEqual(attr('a & "b" <c>'), "a &amp; &quot;b&quot; &lt;c&gt;");
  assert.strictEqual(unescapeHtml("a &amp; &quot;b&quot; &#x27;c&#x27; &lt;d&gt;"), "a & \"b\" 'c' <d>");
});

test("Convex: a page says which address it is and where it is in the other languages", () => {
  const html = '<!DOCTYPE html><html lang="en" data-theme="light"><head><title>T</title></head><body></body></html>';
  assert.ok(!preparePage(html, "N", false, "fr").includes("canonical"));
  const en = preparePage(html, "N", false, "en", "/test/fraction"), ar = preparePage(html, "N", false, "ar", "/");
  assert.ok(en.includes('<link rel="canonical" href="https://tests.saab.org/test/fraction"/>'));
  assert.ok(en.includes('<link rel="alternate" hreflang="fr" href="https://tests.saab.org/fr/test/fraction"/>'));
  assert.ok(en.includes('<link rel="alternate" hreflang="x-default" href="https://tests.saab.org/test/fraction"/></head>'));
  assert.ok(ar.includes('<link rel="canonical" href="https://tests.saab.org/ar"/>') && ar.includes('hreflang="en" href="https://tests.saab.org/"/>'));
  assert.strictEqual(en.match(/hreflang=/g)!.length, 5);
});

test("a language's own address: /fr/… is the same page in French", async () => {
  const { splitLang, langPath } = await import("../lib/i18n.js");
  assert.deepStrictEqual(splitLang("/fr/test/fraction"), { lang: "fr", path: "/test/fraction" });
  assert.deepStrictEqual(splitLang("/ar"), { lang: "ar", path: "/" });
  assert.deepStrictEqual(splitLang("/es/"), { lang: "es", path: "/" });
  for (const p of ["/", "/french", "/en/about", "/test/fr", "/arx"]) assert.deepStrictEqual(splitLang(p), { lang: null, path: p });
  assert.strictEqual(langPath("fr", "/"), "/fr");
  assert.strictEqual(langPath("fr", "/?level=grade3#stickers"), "/fr?level=grade3#stickers");
  assert.strictEqual(langPath("es", "/fr/test/fraction?o=2"), "/es/test/fraction?o=2");
  assert.strictEqual(langPath("en", "/ar/about"), "/about");
  assert.strictEqual(langPath("ar", "/cms"), "/cms");

  const { serveExport } = await import("../lib/static-serve.js");
  const page = '<!DOCTYPE html><html data-title-fr="À propos" lang="en" data-theme="light"><head><title>About</title></head><body></body></html>';
  const asked: string[] = [];
  const find = async (f: string) => { asked.push(f); return f === "/about.html" || f === "/cms.html" || f === "/index.html" ? { contentType: "text/html; charset=utf-8", open: async () => new Response(page) } : null; };
  const get = (path: string, cookie = "") => serveExport(new Request(`https://x${path}`, { headers: cookie ? { Cookie: cookie } : {} }), find);
  const fr = await get("/fr/about"), frText = await fr.text();
  assert.strictEqual(fr.status, 200);
  assert.ok(asked.includes("/about.html") && !asked.some((f) => f.startsWith("/fr")));
  assert.ok(frText.includes('<html lang="fr" dir="ltr"') && frText.includes("<title>À propos</title>") && frText.includes('rel="canonical" href="https://tests.saab.org/fr/about"'));
  // The address wins over the cookie; without one, the cookie decides, and the page names its own address.
  assert.ok((await (await get("/fr/about", "saab-lang=ar")).text()).includes('<html lang="fr"'));
  assert.ok((await (await get("/about", "saab-lang=fr")).text()).includes('rel="canonical" href="https://tests.saab.org/fr/about"'));
  assert.ok((await (await get("/about")).text()).includes('rel="canonical" href="https://tests.saab.org/about"'));
  assert.ok((await (await get("/es")).text()).includes('rel="canonical" href="https://tests.saab.org/es"'));
  asked.length = 0; await get("/fr.txt"); assert.deepStrictEqual(asked.slice(0, 1), ["/index.txt"]);
  // A page with no translation has no such address; a missing page names none.
  const cms = await get("/fr/cms");
  assert.strictEqual(cms.status, 308); assert.strictEqual(cms.headers.get("Location"), "/cms");
  assert.ok(!(await (await get("/cms")).text()).includes("canonical"));
});

test("links inside the site keep the visitor's language: components/Link.tsx, not next/link", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const bad: string[] = [];
  const walk = (dir: string) => {
    for (const f of readdirSync(dir, { withFileTypes: true })) {
      const p = `${dir}/${f.name}`;
      if (f.isDirectory()) { if (p !== "app/admin") walk(p); }
      else if (/\.tsx?$/.test(f.name) && p !== "components/Link.tsx" && /from "next\/link"/.test(readFileSync(p, "utf8"))) bad.push(p);
    }
  };
  walk("app"); walk("components");
  assert.deepStrictEqual(bad, []);
});

test("Convex: URL paths map to exported files", () => {
  assert.deepStrictEqual(exportedFiles("/"), ["/index.html"]);
  assert.deepStrictEqual(exportedFiles("/test/calculus"), ["/test/calculus.html", "/test/calculus/index.html"]);
  assert.deepStrictEqual(exportedFiles("/about/"), ["/about.html", "/about/index.html"]);
  assert.deepStrictEqual(exportedFiles("/test/calculus.txt"), ["/test/calculus.txt"]);
  assert.deepStrictEqual(exportedFiles("/banks/a/p1.gif"), ["/banks/a/p1.gif"]);
});

test("serveExport (Convex and serve:static): status, headers, nonce, 304, no escaping the export", async () => {
  const { serveExport } = await import("../lib/static-serve.js");
  const files: Record<string, [string, string]> = {
    "/index.html": ["text/html; charset=utf-8", '<html lang="en" data-theme="light"><script>x()</script></html>'],
    "/test/calculus.html": ["text/html; charset=utf-8", "<p>calc</p><script src=\"/a.js\"></script>"],
    "/404.html": ["text/html; charset=utf-8", "<p>not here</p>"],
    "/banks/a.gif": ["image/gif", "GIF89a"],
    "/_next/static/chunks/a-1b2c3d.js": ["application/javascript", "1"],
    "/cms.html": ["text/html; charset=utf-8", "<p>cms</p>"],
  };
  const find = async (f: string) => files[f] ? { contentType: files[f][0], etag: `"e${f.length}"`, open: async () => new Response(files[f][1]) } : null;
  const get = (path: string, h: Record<string, string> = {}) => serveExport(new Request(`https://x${path}`, { headers: h }), find);

  const home = await get("/", { Cookie: "saab-theme=dark" });
  const nonce = home.headers.get("Content-Security-Policy")!.match(/'nonce-([^']+)'/)![1];
  const body = await home.text();
  assert.ok(body.includes(`<script nonce="${nonce}">`) && body.includes('data-theme="dark"'));
  assert.strictEqual(home.headers.get("Cache-Control"), "private, no-store");
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) assert.strictEqual(home.headers.get(k), v);
  assert.notStrictEqual(nonce, (await get("/")).headers.get("Content-Security-Policy")!.match(/'nonce-([^']+)'/)![1]);

  assert.match(await (await get("/test/calculus")).text(), /calc/);
  const miss = await get("/nope");
  assert.strictEqual(miss.status, 404); assert.match(await miss.text(), /not here/);
  assert.ok(miss.headers.get("Content-Security-Policy")?.includes("'nonce-"));

  const pic = await get("/banks/a.gif");
  assert.strictEqual(pic.headers.get("Content-Security-Policy"), PICTURE_CSP);
  assert.strictEqual(pic.headers.get("Content-Type"), "image/gif");
  assert.strictEqual((await get("/banks/a.gif", { "If-None-Match": pic.headers.get("ETag")! })).status, 304);
  assert.match((await get("/_next/static/chunks/a-1b2c3d.js")).headers.get("Cache-Control")!, /immutable/);

  const cms = await get("/cms");
  assert.strictEqual(cms.headers.get("Referrer-Policy"), "no-referrer");
  assert.match(cms.headers.get("Content-Security-Policy")!, /api\.github\.com/);

  // Paths out of the export: the URL parser folds "..", the rest is refused; never a lookup outside.
  const asked: string[] = [];
  const spy = async (f: string) => { asked.push(f); return find(f); };
  for (const bad of ["/%2e%2e/etc/passwd", "/a/../../x", "/%00", "/%E0%A4%A", "/a%5c..%5cb", "/a/%2e%2e%2f%2e%2e%2fx"]) {
    const r = await serveExport(new Request(`https://x${bad}`), spy);
    assert.ok(r.status === 400 || r.status === 404, `${bad}: ${r.status}`);
  }
  assert.ok(asked.every((f) => !f.split("/").includes("..") && !f.includes("\\") && !f.includes("\0")), asked.join(" "));
});
