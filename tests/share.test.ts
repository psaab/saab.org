// The card a link shows in a message: its tags (lib/security.ts: shareTags) and its pictures
// (public/og, drawn by scripts/share-cards.mjs).
import { test } from "node:test";
import assert from "node:assert";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { CATALOG } from "../lib/catalog.js";
import { cardOf, preparePage } from "../lib/security.js";

const page = (title: string, desc = "") => `<!DOCTYPE html><html lang="en" data-theme="light"><head><title>${title}</title>${desc && `<meta name="description" content="${desc}"/>`}</head><body></body></html>`;

test("a page's card has its own title, description and picture", () => {
  const out = preparePage(page("Fraction &amp; \"more\" — saab.org", "Lowest &quot;terms&quot;"), "N", false, "en", "/test/fraction");
  const og = (p: string) => new RegExp(`<meta property="og:${p}" content="([^"]*)"/>`).exec(out)?.[1];
  assert.strictEqual(og("title"), "Fraction &amp; &quot;more&quot;");
  assert.strictEqual(og("description"), "Lowest &quot;terms&quot;");
  assert.strictEqual(og("image"), "https://tests.saab.org/og/fraction.png");
  assert.strictEqual(og("locale"), "en_US");
  assert.ok(out.includes('<meta name="twitter:card" content="summary_large_image"/>'));
  assert.ok(!out.includes("og:url")); // it would lose the problems of a shared link
  const fr = preparePage(page("À propos — saab.org"), "N", false, "fr", "/about");
  assert.ok(fr.includes('og:title" content="À propos"') && fr.includes('og:locale" content="fr_FR"') && fr.includes("/og/home.png") && !fr.includes("og:description"));
  assert.ok(!preparePage(page("Not found"), "N", false).includes("og:"));
});

test("every test has its picture, 1200×630 and small enough to fetch while a message is typed", () => {
  const want = ["home", ...CATALOG.map((e) => e.id)];
  for (const id of want) {
    const file = id === "home" ? cardOf("/") : cardOf(`/test/${id}`);
    assert.strictEqual(file, `/og/${id}.png`);
    assert.ok(existsSync(`public${file}`), `no public${file}: add a line to CARDS in scripts/share-cards.mjs and run it`);
    const png = readFileSync(`public${file}`);
    assert.deepStrictEqual([png.toString("latin1", 1, 4), png.readUInt32BE(16), png.readUInt32BE(20)], ["PNG", 1200, 630], file);
    assert.ok(png.length < 120_000, `${file} is ${png.length} bytes`);
  }
  assert.deepStrictEqual(readdirSync("public/og").sort(), want.map((id) => `${id}.png`).sort());
});
