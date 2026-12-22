// iPad check in real WebKit (Safari's engine, Playwright's build) with Playwright's iPad devices
// (mini, gen 7, Pro 11; portrait and landscape): per page, sideways overflow, the scratchpad
// toolbar on one row, text fields under 16px (Safari zooms into them), MathJax errors, page
// errors; and the scratchpad drawing with mouse, touch and pen, palm rejection after the pen,
// and the drawing kept when the pad is reopened. Screenshots go to <outdir>.
// WebKit needs system libraries most Linux boxes lack, so run it in Playwright's image:
//   mkdir -p /tmp/pw && (cd /tmp/pw && npm i playwright@1.65.2) && cp scripts/ipad-webkit.mjs /tmp/pw/
//   docker run --rm --network host --ipc=host -v /tmp/pw:/work -v /tmp/out:/out -w /work \
//     mcr.microsoft.com/playwright:v1.65.2-noble node ipad-webkit.mjs http://127.0.0.1:3100 /out
// Every result line should show overflow 0, toolsFit true/null, smallInputs 0, mjErr 0,
// unrendered 0, no errs, and every drawing check true.
import { webkit, devices } from "playwright";
import fs from "node:fs";
const base = process.argv[2], out = process.argv[3];
const DEVS = ["iPad Mini", "iPad (gen 7)", "iPad Pro 11"];
const PAGES = [["home", "/"], ["test", "/test/calculus", "scratch"], ["puzzle", "/test/moe-zeinsetzen", "scratch"], ["plot", "/test/coordinate-plot"], ["table", "/test/multiplication-table"], ["tools", "/tools"], ["worksheet", "/worksheet"], ["progress", "/progress"], ["cset", "/test/custom-set"], ["dmv", "/test/dmv", "scratch"], ["g3", "/test/grade3-2020a-1"]];
const browser = await webkit.launch();
console.log("webkit", browser.version());
const report = [];
for (const name of DEVS) for (const land of [false, true]) {
  const d = devices[name + (land ? " landscape" : "")];
  const ctx = await browser.newContext({ ...d });
  const page = await ctx.newPage();
  const errs = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => m.type() === "error" && errs.push(m.text()));
  const tag = `${name.replace(/\W+/g, "")}-${land ? "L" : "P"}`;
  for (const [pn, path, scratch] of PAGES) {
    errs.length = 0;
    await page.goto(base + path, { waitUntil: "networkidle" });
    const start = page.locator("button", { hasText: /^(Start|Let’s go)/ }).first();
    if (path.startsWith("/test/") && !["/test/custom-set"].includes(path) && await start.count()) {
      await start.click(); await page.waitForTimeout(1500);
      const skip = page.locator("button", { hasText: /Skip to the (test|quest)/ }); if (await skip.count()) { await skip.click(); await page.waitForTimeout(800); }
    }
    if (scratch) { await page.locator('button[aria-label="Scratchpad"]').click(); await page.waitForTimeout(600); }
    await page.waitForTimeout(800);
    // Math typesets after MathJax's files arrive: wait for it (up to 8 s) rather than a fixed time.
    await page.waitForFunction(() => [...document.querySelectorAll(".mj")].every((e) => e.querySelector("mjx-container")), null, { timeout: 8000 }).catch(() => {});
    const m = await page.evaluate(() => {
      const de = document.documentElement, t = document.querySelector(".scratchTools");
      const fit = t ? [...t.children].every((b) => b.getBoundingClientRect().right <= t.getBoundingClientRect().right + 0.5) : null;
      const small = [...document.querySelectorAll("input:not([type=checkbox]):not([type=radio]):not([type=file]),select,textarea")].filter((e) => e.offsetParent && parseFloat(getComputedStyle(e).fontSize) < 16).length;
      const bar = document.querySelector(".examBar")?.getBoundingClientRect().height ?? 0;
      const mjErr = document.querySelectorAll("mjx-merror, .mj-failed").length;
      const unrendered = [...document.querySelectorAll(".mj")].filter((e) => !e.querySelector("mjx-container")).length;
      return { overflow: de.scrollWidth - de.clientWidth, toolsFit: fit, smallInputs: small, barH: Math.round(bar), mjErr, unrendered, coarse: matchMedia("(pointer:coarse)").matches, hover: matchMedia("(hover:hover)").matches };
    });
    await page.screenshot({ path: `${out}/${tag}-${pn}.png` });
    report.push({ tag, pn, ...m, errs: [...errs] });
  }
  // The scratchpad, in WebKit
  await page.goto(base + "/test/calculus", { waitUntil: "networkidle" });
  await page.locator("button", { hasText: /^(Start|Let’s go)/ }).first().click(); await page.waitForTimeout(1200);
  await page.locator('button[aria-label="Scratchpad"]').click(); await page.waitForTimeout(500);
  const c = page.locator(".scratchStage canvas"); const b = await c.boundingBox();
  const ink = () => page.evaluate(() => { const c = document.querySelector(".scratchStage canvas"); const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; });
  const at = (fx, fy) => [b.x + b.width * fx, b.y + b.height * fy];
  const res = { tag };
  // real mouse pointer events
  await page.mouse.move(...at(.1, .1)); await page.mouse.down(); for (let k = 1; k <= 10; k++) await page.mouse.move(...at(.1 + .04 * k, .1 + .02 * k)); await page.mouse.up();
  res.mouseDraws = (await ink()) > 50;
  // touch and pen pointer events (WebKit-dispatched PointerEvents with real pointer types)
  const stroke = (type, id, pts, pressure = 0.5) => page.evaluate(([type, id, pts, pressure]) => {
    const c = document.querySelector(".scratchStage canvas"), r = c.getBoundingClientRect();
    const ev = (kind, [fx, fy]) => c.dispatchEvent(new PointerEvent(kind, { bubbles: true, cancelable: true, pointerId: id, pointerType: type, isPrimary: true, pressure, buttons: kind === "pointerup" ? 0 : 1, button: 0, clientX: r.left + r.width * fx, clientY: r.top + r.height * fy }));
    ev("pointerdown", pts[0]); for (const p of pts.slice(1)) ev("pointermove", p); ev("pointerup", pts[pts.length - 1]);
  }, [type, id, pts, pressure]);
  const line = (x0, y0, x1, y1, n = 12) => Array.from({ length: n }, (_, k) => [x0 + (x1 - x0) * k / (n - 1), y0 + (y1 - y0) * k / (n - 1)]);
  const before = await ink();
  await stroke("touch", 11, line(.1, .5, .5, .5)); res.touchDraws = (await ink()) > before;
  const b2 = await ink();
  await stroke("pen", 12, line(.1, .8, .9, .8), 0.9); res.penDraws = (await ink()) > b2;
  const b3 = await ink();
  await stroke("touch", 13, line(.6, .2, .6, .4, 5)); res.palmAfterPenIgnored = (await ink()) === b3;
  // closing and reopening keeps the drawing; the page did not scroll; the stage blocks gestures
  await page.locator('button[aria-label="Scratchpad"]').click(); await page.waitForTimeout(200);
  await page.locator('button[aria-label="Scratchpad"]').click(); await page.waitForTimeout(400);
  res.keptOnReopen = (await ink()) > b3 * 0.95;
  res.css = await page.evaluate(() => { const s = getComputedStyle(document.querySelector(".scratchStage")); const cv = getComputedStyle(document.querySelector(".scratchStage canvas")); return [s.touchAction, cv.touchAction, s.webkitUserSelect ?? s.userSelect, s.webkitTouchCallout ?? "n/a"].join(" "); });
  res.errs = errs.slice();
  await page.screenshot({ path: `${out}/${tag}-draw.png` });
  report.push(res);
  await ctx.close();
}
await browser.close();
fs.writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1));
for (const r of report) console.log(JSON.stringify(r));
