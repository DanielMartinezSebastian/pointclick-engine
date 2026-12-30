// The camera of "The Last Light" shows what matters on any screen: the ship first, him when he wakes up, and the whole of his leap.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium, devices } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000", out = ".playwright-mcp/last-light-camera";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] });
const SCREENS = { upright: devices["Pixel 7"], wide: devices["Pixel 7 landscape"], panoramic: { viewport: { width: 1720, height: 720 } }, desktop: { viewport: { width: 1280, height: 800 } } };

/** On every frame, inside the page: where the ship and he are on the screen (0 to 1 across it; the whole of them has to fit), and what is going on. */
const watch = () => {
  window.seen = [];
  const tick = () => {
    requestAnimationFrame(tick);
    const room = document.querySelector("[data-testid=last-light]"), status = document.querySelector("[data-testid=last-light-status]");
    if (!room || !status) return;
    const { left, width } = room.getBoundingClientRect(), across = ([x]) => (left + (x / 320) * width) / innerWidth;
    window.seen.push({ ship: across(window.lastLightOnScreen([243.6, 95], -0.61)), robot: across(window.lastLightFeet()), now: performance.now(), said: document.querySelector("[class*=speech]")?.textContent ?? "", flags: JSON.parse(status.dataset.flags), walking: status.dataset.walking });
  };
  requestAnimationFrame(tick);
};
const inside = (x, margin = 0.04) => x > margin && x < 1 - margin;

let failed = 0;
try {
  for (const [name, device] of Object.entries(SCREENS)) {
    const context = await browser.newContext({ ...device, locale: "es-ES" }), page = await context.newPage(), errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => { localStorage.setItem("last-light.monitor", "1"); });
    try {
      await page.goto(`${base}/demos/last-light?test`);
      await page.waitForLoadState("networkidle");
      await page.getByRole("button", { name: "Empezar", exact: true }).click();
      await page.getByTestId("last-light-status").waitFor({ state: "attached" });
      await page.evaluate(watch);
      await page.waitForTimeout(1600);
      await page.screenshot({ path: `${out}/${name}-1-ship.png` });
      const line = async (text) => { await page.locator("[class*=speech]").filter({ hasText: text }).waitFor({ timeout: 25000 }); };
      await line("Zzz");
      await page.screenshot({ path: `${out}/${name}-2-asleep.png` });
      await line("Un barco");
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${out}/${name}-3-sees-her.png` });
      await page.waitForFunction(() => JSON.parse(document.querySelector("[data-testid=last-light-status]").dataset.flags).awake, null, { timeout: 30000 });
      const opening = await page.evaluate(() => window.seen.splice(0)), steady = opening.filter(({ now }) => now > opening[0].now + 500);
      assert(steady.length > 100, "the page tells where things are");
      const first = steady.filter(({ now }) => now < opening[0].now + 1500);
      assert(first.every(({ ship }) => inside(ship)), `it begins with the ship: ${first.map(({ ship }) => ship.toFixed(2)).slice(0, 5)}`);
      const speaking = steady.filter(({ said }) => said);
      assert(speaking.every(({ robot }) => inside(robot)), "he is in the picture whenever he speaks");
      // Over a tenth of a second: a frame that comes late is not a jump.
      const steps = steady.flatMap(({ robot, now }, i) => { const next = steady.slice(i).find((one) => one.now >= now + 100); return next ? [(1000 * Math.abs(next.robot - robot)) / (next.now - now)] : []; });
      assert(Math.max(...steps) < 5, `no jumps (${Math.max(...steps).toFixed(1)} screens a second)`);
      // Once he is awake: the leap, from far.
      await page.waitForTimeout(1200);
      await page.evaluate(() => { window.seen.length = 0; void window.lastLight.executeCommand({ type: "hotspot:interact", hotspotId: "gap-east", verb: "use" }); });
      await page.waitForFunction(() => window.seen.some(({ flags }) => flags["robot.pose"] === "running"), null, { timeout: 30000 });
      await page.waitForTimeout(650);
      await page.screenshot({ path: `${out}/${name}-4-leap.png` });
      await page.waitForFunction(() => window.seen.at(-1).flags.jumped, null, { timeout: 30000 });
      const running = (await page.evaluate(() => window.seen)).filter(({ flags }) => flags["robot.pose"] === "running");
      assert(running.length > 20 && running.every(({ robot }) => inside(robot, 0.1)), `he does not leave the picture as he leaps: ${Math.min(...running.map(({ robot }) => robot)).toFixed(2)} to ${Math.max(...running.map(({ robot }) => robot)).toFixed(2)}`);
      assert.deepEqual(errors, []);
      console.log(`PASS ${name}`);
    } catch (error) {
      failed++;
      console.log(`FAIL ${name}: ${error.message}`);
      await page.screenshot({ path: `${out}/${name}-fail.png` }).catch(() => {});
    }
    await context.close();
  }
} finally { await browser.close(); }
process.exit(failed ? 1 : 0);
