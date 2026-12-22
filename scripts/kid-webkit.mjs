// The playful look of the Elementary tests (docs/KID.md) in real WebKit, Safari's engine, at
// iPad sizes: every quest's first screen and first problem (answered, to see the buddy react),
// one quest played to its finish and sticker, and the sticker book. Per screen it checks for
// sideways overflow, text fields under 16px (Safari zooms into them), MathJax errors and page
// errors. Screenshots go to <outdir>. scripts/kid-check.mjs is the thorough check (right
// answers, every step); this one is about the engine and the screen sizes.
// Run it in Playwright's image, like scripts/ipad-webkit.mjs:
//   mkdir -p /tmp/pw && (cd /tmp/pw && npm i playwright@1.65.2) && cp scripts/kid-webkit.mjs /tmp/pw/
//   docker run --rm --network host --ipc=host -v /tmp/pw:/work -v /tmp/out:/out -w /work \
//     mcr.microsoft.com/playwright:v1.65.2-noble node kid-webkit.mjs http://127.0.0.1:3100 /out
import { webkit, devices } from "playwright";

const [base, out] = process.argv.slice(2);
const IDS = ["fruit-addition", "addition-table", "multiplication-table", "arithmattack", "arithmattack-original", "place-value", "long-division", "multiples-factors", "primes",
  "fractions-of-a-picture", "equivalent-fractions", "compare-fractions", "mixed-whole-fractions", "fraction-attack", "reading-a-clock", "converting-time", "add-subtract-time",
  "time-number-line", "measurement", "area-perimeter", "shapes", "parallel-perpendicular", "word-problems", "elementary"];
const browser = await webkit.launch();
console.log("webkit", browser.version());
const problems = [];
for (const [name, ids] of [["iPad Mini", IDS], ["iPad Pro 11 landscape", IDS.filter((_, i) => i % 4 === 0)], ["iPhone 13", IDS.filter((_, i) => i % 4 === 1)]]) {
  const ctx = await browser.newContext({ ...devices[name] }), page = await ctx.newPage(), tag = name.replace(/\W+/g, "");
  let where = "";
  const bad = (m) => problems.push(`${tag} ${where}: ${m}`);
  page.on("pageerror", (e) => bad(e.message)); // (a prefetch cut short by leaving the page is not an error)
  page.on("console", (m) => m.type() === "error" && !/Failed to fetch RSC payload|due to access control checks/.test(m.text()) && bad(m.text()));
  page.on("dialog", (d) => d.accept());
  const look = async (shot) => {
    await page.waitForFunction(() => [...document.querySelectorAll("main .mj")].every((e) => e.querySelector("mjx-container")), null, { timeout: 8000 }).catch(() => bad("math not typeset"));
    const m = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      small: [...document.querySelectorAll("main input:not([type=checkbox]):not([type=radio]),main select")].filter((e) => e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 16).length,
      mjErr: document.querySelectorAll("mjx-merror, .mj-failed").length,
      broken: [...document.querySelectorAll("main img")].filter((im) => im.complete && !im.naturalWidth).length,
    }));
    if (m.overflow > 1) bad(`sideways overflow ${m.overflow}px (${shot})`);
    if (m.small) bad(`${m.small} text fields under 16px (${shot})`);
    if (m.mjErr) bad(`MathJax error (${shot})`);
    if (m.broken) bad(`broken picture (${shot})`);
    await page.screenshot({ path: `${out}/${tag}-${shot}.png`, fullPage: true });
  };
  const need = async (sel, what) => { if (!(await page.locator(sel).count())) bad(`missing: ${what}`); };
  await page.goto(base + "/", { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  const through = ids.find((id) => !id.endsWith("-table"));
  for (const id of ids) {
    where = id;
    await page.goto(`${base}/test/${id}?p=abc-5`, { waitUntil: "networkidle" });
    await page.waitForSelector(".kdHero", { timeout: 8000 }).catch(() => {});
    await need(".kdHero .plPet", "the buddy on the first screen");
    await need(".kdHero .kdSecret", "the buddy's secret");
    // The toy answers a tap.
    const read = page.locator(".kdToy .kdToyRead"), before = await read.textContent().catch(() => null);
    await page.locator(".kdToy button[data-more]:not(:disabled)").first().click().catch(() => bad("the toy has nothing to tap"));
    if (before === null || (await read.textContent()) === before) bad("the toy did not answer a tap");
    await look(`${id}-1`);
    if (id.endsWith("-table")) continue;
    await page.locator(".startBtn").click();
    await page.waitForSelector(".examShell, .exampleCard", { timeout: 8000 }).catch(() => {});
    const skip = page.locator("button", { hasText: "Skip to the quest" });
    if (await skip.count()) { await need(".exampleCard .kdBuddy", "the buddy on the worked example"); await skip.click(); }
    await page.waitForSelector(".examShell.kd .kdRunTop", { timeout: 8000 }).catch(() => {});
    await need(".kdRunTop .kdTrail", "the trail"); await need(".kdRunTop .kdBubble", "the buddy's word");
    // Play the first quest of each device to the end (any answers); the others answer one problem.
    for (let i = 0; i < (id === through ? 120 : 1); i++) {
      if (await page.locator(".kdFinish").count()) break;
      if (await page.locator(".feedback").count()) { await page.locator(".runnerActions button.primary").click(); await page.waitForTimeout(250); continue; }
      const choice = page.locator(".choices .choice").first();
      if (await choice.count()) await choice.click();
      else for (const box of await page.locator(".answerRow input, .fields input").all()) await box.fill("7");
      const go = page.locator(".runnerActions button.primary");
      if (await go.count()) await go.click();
      await page.waitForTimeout(350);
      if (i === 0) await look(`${id}-2`);
    }
    if (id === through) {
      await page.waitForSelector(".kdFinish", { timeout: 8000 }).catch(() => {});
      await need(".kdFinish .kdSticker", "the finish and its sticker");
      await look(`${id}-3-finish`);
    }
  }
  where = "home";
  await page.goto(`${base}/?level=elementary`, { waitUntil: "networkidle" });
  await page.waitForSelector(".kdBook", { timeout: 8000 }).catch(() => {});
  if ((await page.locator(".kdBook .kdBookSlot").count()) !== IDS.length) bad("the sticker book has a place for every quest");
  if ((await page.locator(".kdBook .kdSticker:not(.t0)").count()) < 1) bad("the sticker won is in the book");
  await look("home");
  console.log(`${name}: ${ids.length} quests`);
  await ctx.close();
}
await browser.close();
for (const p of [...new Set(problems)]) console.log(p);
console.log(problems.length ? `${new Set(problems).size} problems` : "no problems");
process.exit(problems.length ? 1 : 0);
