// The body of the web never scrolls, because of the games: each page of reading has to do it by itself, and a new one forgets easily. This drags a finger over them, on a
// phone held both ways, and gets to the end of the list of demos.
// Use: node e2e/smoke-scroll.mjs [url]
import assert from "node:assert/strict";
import { chromium, devices } from "playwright";

const base = process.argv[2] ?? "http://localhost:3000", PAGES = ["/demos", "/docs", "/docs/reference", "/lab", "/lab/effects", "/lab/pixel-character", "/beneath-a-steel-sky"], STEPS = 12;
const browser = await chromium.launch({ args: ["--mute-audio"] }); let failed = 0;
async function drag(page, cdp, from, part) {
  const { width, height } = page.viewportSize(), touch = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y === null ? [] : [{ x: width / 2, y }] });
  await touch("touchStart", height * from); for (let i = 1; i <= STEPS; i++) { await touch("touchMove", height * (from - part * i / STEPS)); await page.waitForTimeout(16); } await touch("touchEnd", null); await page.waitForTimeout(500);
}
const top = (page) => page.evaluate(() => Math.max(scrollY, ...[...document.querySelectorAll("*")].map((e) => e.scrollTop)));

for (const name of ["Pixel 7", "Pixel 7 landscape"]) for (const url of PAGES) {
  const context = await browser.newContext({ ...devices[name] }), page = await context.newPage(), cdp = await context.newCDPSession(page);
  try {
    await page.goto(base + url); await page.waitForLoadState("load"); await page.waitForTimeout(1200); await drag(page, cdp, .8, .6); const moved = await top(page); assert(moved > 40, `it does not move: ${moved}`);
    if (url === "/demos") { const last = page.locator("li").last(); for (let i = 0; i < 12 && !(await last.evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight)); i++) await drag(page, cdp, .85, .7); assert(await last.evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight), "the last demo cannot be reached"); }
    console.log(`PASS  ${name}: ${url}`);
  } catch (error) { failed++; console.log(`FAIL  ${name}: ${url}: ${error.message}`); } finally { await context.close(); }
}
await browser.close(); process.exit(failed ? 1 : 0);
