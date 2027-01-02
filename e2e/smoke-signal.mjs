// The lab of "Fuera de señal": she walks and leaves a trail that goes away, she measures what was asked for on any screen, and a drag moves the view without making her walk.
// Use: npm run smoke:signal -- http://localhost:3000
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000", out = ".playwright-mcp/signal"; await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] }), errors = [], pass = (text) => console.log(`PASS  ${text}`);
async function visit(options) {
  const page = await (await browser.newContext({ locale: "es-ES", ...options })).newPage(); page.setDefaultTimeout(20000); page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
  await page.goto(`${base}/lab/signal`, { timeout: 90000 }); await page.waitForFunction(() => window.signal?.seen().share > 0, null, { timeout: 90000 }); await page.waitForTimeout(2500);
  const at = () => page.evaluate(() => window.signal.at()), seen = () => page.evaluate(() => window.signal.seen()), spot = async (x, y) => { const box = await page.locator("canvas").boundingBox(); return [box.x + box.width * x, box.y + box.height * y]; };
  return { page, at, seen, spot, far: (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]), pick: (name) => page.getByRole("button", { name, exact: true }).click() };
}
try {
  {
    const { page, at, seen, spot, far, pick } = await visit({ viewport: { width: 1500, height: 850 } }), start = await at(), middle = await spot(0.8, 0.76);
    await page.mouse.click(...middle); await page.waitForTimeout(1900); const walked = far(start, await at()); assert(walked > 2, "she walks"); const walking = (await seen()).marks; assert(walking > 5, `marks: ${walking}`); await page.screenshot({ path: `${out}/trail.png` });
    await page.waitForFunction(() => window.signal.seen().marks === 0, null, { timeout: 20000 }); pass("she leaves a trail, and it goes away when she stops");
    const from = await at(), other = await spot(0.3, 0.76); await page.mouse.dblclick(...other); await page.waitForTimeout(1600); const ran = far(from, await at()); assert(ran > walked * 1.35, `${ran} running, ${walked} walking`); await page.screenshot({ path: `${out}/run.png` });
    await page.waitForTimeout(3500); const rest = await at(); await page.keyboard.down("ArrowRight"); await page.waitForTimeout(800); const slow = far(rest, await at()); await page.keyboard.down("Shift"); const mid = await at(); await page.waitForTimeout(800); const fast = far(mid, await at()); await page.keyboard.up("Shift"); await page.keyboard.up("ArrowRight"); await page.waitForTimeout(60); const let_go = await at(); await page.waitForTimeout(1200); const coast = far(let_go, await at()); assert(coast > 0.3 && coast < 3.6, `a few steps to stop: ${coast}`); assert(fast > slow * 1.5, `${fast} with Shift, ${slow} without`); pass("two clicks, or Shift, and she runs");
    await page.waitForTimeout(600); const before = await at(); await page.mouse.move(...middle); await page.mouse.down(); await page.mouse.move(middle[0] - 200, middle[1] - 60, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(600); assert(far(before, await at()) < 0.05); pass("a drag moves the view, and not her");
    await pick("Vera"); await page.mouse.click(...(await spot(0.3, 0.76))); await page.waitForTimeout(1900); assert(far(before, await at()) > 1); assert.equal((await seen()).marks, 0); pass("once she is herself, she leaves none");
    await pick("Como al principio"); await page.waitForTimeout(1500); const there = (await seen()).share; for (const screen of ["Móvil vertical", "Escritorio"]) { await pick(screen); await page.waitForFunction((was) => Math.abs(window.signal.seen().share - was) < 0.3, there, { timeout: 6000 }).catch(() => {}); assert(Math.abs((await seen()).share - there) < 0.3, `${screen}: ${(await seen()).share}, and it was ${there}`); } pass("she measures the same on a phone and on a desk");
    await page.getByRole("slider", { name: "Vera en la pantalla" }).fill("42"); await page.waitForTimeout(2500); assert(Math.abs((await seen()).share / there - 2) < 0.1); pass("her size is the one that is asked for");
  }
  {
    const { page, at, seen, spot, far } = await visit({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }), start = await at(); assert.equal(await page.locator("aside").count(), 0, "the controls are put away on a phone");
    await page.touchscreen.tap(...(await spot(0.75, 0.8))); await page.waitForTimeout(1700); assert(far(start, await at()) > 1); assert.equal((await seen()).pixel, 7, "whole pixels"); await page.screenshot({ path: `${out}/phone.png` });
    const touch = await page.context().newCDPSession(page), finger = (type, x, y) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] }), middleOf = () => page.evaluate(() => window.signal.view()), stood = await at();
    await page.waitForTimeout(3000); const begun = (await middleOf())[0]; await finger("touchStart", 320, 300); for (let i = 1; i <= 6; i++) { await finger("touchMove", 320 - i * 22, 300); await page.waitForTimeout(12); } await finger("touchEnd"); const held = begun + (132 * 17.6) / 800; await page.waitForTimeout(900); const gone = (await middleOf())[0]; assert(gone - held > 0.4, `it goes on: ${gone - held}`); await page.waitForTimeout(900); assert(Math.abs((await middleOf())[0] - gone) < 0.35, "and stops"); assert(far(stood, await at()) < 2); pass("a flick goes on by itself, and slows down");
    await page.getByRole("button", { name: "Mandos" }).click(); await page.waitForTimeout(600); await page.screenshot({ path: `${out}/phone-controls.png` }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390); pass("on a phone, a tap is a step, and the controls come up from below");
  }
  assert.deepEqual(errors, []); pass("no errors on the page");
} finally { await browser.close(); if (errors.length) console.log(errors); }
