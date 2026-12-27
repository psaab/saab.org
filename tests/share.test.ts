// The card a link shows in a message: its tags (lib/security.ts: shareTags) and its pictures
// (public/og, drawn by scripts/share-cards.mjs).
import { test } from "node:test";
import assert from "node:assert";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { CATALOG } from "../lib/catalog.js";
import { cardOf, preparePage } from "../lib/security.js";

const page = (title: string, desc = "") => `<!DOCTYPE html><html lang="en" data-theme="light"><head><title>${title}</title>${desc && `<meta name="description" content="${desc}"/>`}</head><body></body></html>`;

test("a page's card has its own title, description and picture", () => {
  const out = preparePage(page("Fraction &amp; \"more\" — saab.org", "Lowest &quot;terms&quot;"), "N", false, "en", "/test/fraction", "?p=1a.2-5&fbclid=x&utm_source=y&q=\"");
  const og = (p: string) => new RegExp(`<meta property="og:${p}" content="([^"]*)"/>`).exec(out)?.[1];
  assert.strictEqual(og("title"), "Fraction &amp; &quot;more&quot;");
  assert.strictEqual(og("description"), "Lowest &quot;terms&quot;");
  assert.strictEqual(og("image"), "https://tests.saab.org/og/fraction.jpg");
  assert.strictEqual(og("locale"), "en_US");
  assert.ok(out.includes('<meta name="twitter:card" content="summary_large_image"/>'));
  assert.strictEqual(og("url"), "https://tests.saab.org/test/fraction?p=1a.2-5&amp;q=&quot;"); // a shared link keeps its problems
  const fr = preparePage(page("À propos — saab.org"), "N", false, "fr", "/about");
  assert.ok(fr.includes('og:title" content="À propos"') && fr.includes('og:locale" content="fr_FR"') && fr.includes("/og/home.jpg") && !fr.includes("og:description"));
  assert.ok(!preparePage(page("Not found"), "N", false).includes("og:"));
});

test("every test has its picture, 1200×630 and small enough to fetch while a message is typed", () => {
  const want = ["home", ...CATALOG.map((e) => e.id)];
  for (const id of want) {
    const file = id === "home" ? cardOf("/") : cardOf(`/test/${id}`);
    assert.strictEqual(file, `/og/${id}.jpg`);
    assert.ok(existsSync(`public${file}`), `no public${file}: add a line to CARDS in scripts/share-cards.mjs and run it`);
    const jpg = readFileSync(`public${file}`), at = jpg.indexOf(Buffer.from([0xff, 0xc0])); // the frame header: height, width
    assert.deepStrictEqual([jpg.readUInt16BE(0), jpg.readUInt16BE(at + 7), jpg.readUInt16BE(at + 5)], [0xffd8, 1200, 630], file);
    assert.ok(jpg.length < 120_000, `${file} is ${jpg.length} bytes`);
  }
  assert.deepStrictEqual(readdirSync("public/og").sort(), want.map((id) => `${id}.jpg`).sort());
});
