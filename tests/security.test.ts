// The security policy (lib/security.ts) is used by middleware.ts on Vercel and convex/http.ts on
// Convex; next.config.mjs repeats the plain headers. These must not drift apart.
import test from "node:test";
import assert from "node:assert";
import { pathToFileURL } from "node:url";
import { PICTURE_CSP, PICTURE_DIRS, SECURITY_HEADERS, darkCookie, exportedFiles, pageCsp, preparePage } from "../lib/security.js";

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
  assert.ok(darkCookie("a=1; saab-theme=dark") && darkCookie("saab-theme=dark; b=2"));
  assert.ok(!darkCookie("saab-theme=light") && !darkCookie("xsaab-theme=dark") && !darkCookie(null));
});

test("Convex: URL paths map to exported files", () => {
  assert.deepStrictEqual(exportedFiles("/"), ["/index.html"]);
  assert.deepStrictEqual(exportedFiles("/test/calculus"), ["/test/calculus.html", "/test/calculus/index.html"]);
  assert.deepStrictEqual(exportedFiles("/about/"), ["/about.html", "/about/index.html"]);
  assert.deepStrictEqual(exportedFiles("/test/calculus.txt"), ["/test/calculus.txt"]);
  assert.deepStrictEqual(exportedFiles("/banks/a/p1.gif"), ["/banks/a/p1.gif"]);
});
