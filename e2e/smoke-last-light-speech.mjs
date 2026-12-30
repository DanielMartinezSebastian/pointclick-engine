// What is said in "The Last Light" waits for the camera to get to whoever says it, and from then on it stays with them: it does not slide over the picture. On every frame.
import { chromium, devices } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000", only = process.argv[3];
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] });
const SCREENS = { upright: devices["Pixel 7"], wide: devices["Pixel 7 landscape"], desktop: { viewport: { width: 1280, height: 800 } }, panoramic: { viewport: { width: 1720, height: 720 } } };
/** From where each part is played, what sets it off and what is said last. */
const PARTS = [["", null, "Aguanta"], ["hall", null, "Golondrina"], ["lantern", "lever", "volver a dormir"], ["light", "window", "El mar entero"]];

const watch = () => {
  window.lines = [];
  // It moves if it is more than a pixel and a half away from where it was a quarter of a second ago.
  let past = [], since = 0;
  const tick = () => {
    requestAnimationFrame(tick);
    const room = document.querySelector("[data-testid=last-light]"), text = document.querySelector("[class*=speech]"), status = document.querySelector("[data-testid=last-light-status]");
    if (!room || !status || !window.lastLightFeet) return;
    const { left, top, width } = room.getBoundingClientRect(), k = width / 320, captain = text?.dataset.other !== undefined;
    const [x, y] = captain ? window.lastLightOnScreen([264, 94]) : status.dataset.scene === "lookout" ? window.lastLightOnScreen([142, 168], 0.2) : window.lastLightFeet(), from = [left + x * k, top + y * k], now = performance.now();
    past.push({ at: from, now }); while (past[0].now < now - 250) past.shift();
    if (Math.hypot(from[0] - past[0].at[0], from[1] - past[0].at[1]) > 1.5 * k) since = now;
    if (!text || getComputedStyle(text).visibility !== "visible" || !text.textContent) return;
    const box = text.getBoundingClientRect(), off = [(box.left + box.right) / 2 - from[0], box.bottom - from[1]], last = window.lines.at(-1);
    if (last?.text === text.textContent) last.drift = Math.max(last.drift, Math.hypot(off[0] - last.off[0], off[1] - last.off[1]) / k);
    else window.lines.push({ text: text.textContent, off, drift: 0, rested: now - since + 250, inside: from[0] > 0 && from[0] < innerWidth });
  };
  requestAnimationFrame(tick);
};

// `node e2e/smoke-last-light-speech.mjs <url> <screen> <part>` plays only that.
let failed = 0;
for (const [name, device] of Object.entries(SCREENS)) {
  if (only && only !== name) continue;
  const wrong = []; let count = 0;
  for (const [moment, hotspot, last] of PARTS) {
    if (process.argv[4] && process.argv[4] !== moment) continue;
    const context = await browser.newContext({ ...device, locale: "es-ES" }), page = await context.newPage();
    page.on("pageerror", (e) => wrong.push(e.message));
    await page.addInitScript(() => { localStorage.setItem("last-light.monitor", "1"); });
    await page.goto(`${base}/demos/last-light?test${moment ? `&debug=${moment}` : ""}`);
    if (!moment) { await page.waitForLoadState("networkidle"); await page.getByRole("button", { name: "Empezar", exact: true }).click(); }
    await page.getByTestId("last-light-status").waitFor({ state: "attached" });
    await page.evaluate(watch);
    if (hotspot) { await page.waitForTimeout(3500); await page.evaluate((id) => { window.lines.length = 0; void window.lastLight.executeCommand({ type: "hotspot:interact", hotspotId: id, verb: "use" }); }, hotspot); }
    await page.waitForFunction((text) => window.lines.some((line) => line.text.includes(text)), last, { timeout: 90000, polling: 200 }).catch(() => wrong.push(`${moment || "opening"}: "${last}" is never said`));
    await page.waitForTimeout(900);
    for (const { text, drift, rested, inside } of await page.evaluate(() => window.lines)) {
      count++;
      if (drift > 1.5) wrong.push(`"${text}" slides ${drift.toFixed(1)} pixels of the game`);
      if (rested < 251) wrong.push(`"${text}" comes out ${Math.round(rested)} ms after the camera stops`);
      if (!inside) wrong.push(`"${text}": whoever says it is out of the picture`);
    }
    await context.close();
  }
  failed += wrong.length ? 1 : 0;
  console.log(`${wrong.length ? "FAIL" : "PASS"} ${name}: ${count} lines${wrong.map((w) => `\n     ${w}`).join("")}`);
}
await browser.close();
process.exit(failed ? 1 : 0);
