import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { expect } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000";
// The screenshot of the river only has WebGL; it does not depend on the document's fonts.
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = "1";
const output = ".playwright-mcp/magma";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
function observe(page) {
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
}
const pixels = (page, region) => page.locator("canvas").evaluate((canvas, region) => {
  const gl = canvas.getContext("webgl2");
  const x = Math.floor(region[0] * canvas.width), y = Math.floor((1 - region[3]) * canvas.height);
  const w = Math.floor((region[2] - region[0]) * canvas.width), h = Math.floor((region[3] - region[1]) * canvas.height);
  const data = new Uint8Array(w * h * 4); gl.readPixels(x, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, data);
  // Even sampling: it avoids sending millions of numbers through the protocol.
  const stride = Math.max(4, Math.ceil(data.length / 20000 / 4) * 4), sample = [];
  for (let i = 0; i < data.length; i += stride) sample.push(data[i], data[i + 1], data[i + 2], data[i + 3]);
  return sample;
}, region);
const difference = (a, b) => a.reduce((sum, p, i) => sum + Math.abs(p - b[i]), 0) / a.length;
const settle = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } }); observe(page);
  await page.goto(`${base}/lab/magma`);
  const stage = page.getByTestId("magma-stage");
  await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  const first = await pixels(page, [.13, .35, .7, .58]);
  await stage.screenshot({ path: `${output}/river-a.png` });
  await page.waitForTimeout(1000);
  const second = await pixels(page, [.13, .35, .7, .58]);
  await stage.screenshot({ path: `${output}/river-b.png` });
  assert(difference(first, second) > .3, "El río cambia píxeles entre instantes");
  console.log("PASS flujo y glifos cambian píxeles reales del río");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(stage).toHaveAttribute("data-reduced", "true"); await settle(page);
  const still = await pixels(page, [0, 0, 1, 1]);
  await page.waitForTimeout(500);
  assert.equal(difference(still, await pixels(page, [0, 0, 1, 1])), 0);
  await stage.screenshot({ path: `${output}/reduced-motion.png` });
  console.log("PASS movimiento reducido congela todos los píxeles");
  await page.getByRole("button", { name: "Lejos del río" }).click(); await settle(page);
  const farLight = Number(await stage.getAttribute("data-light"));
  const far = await pixels(page, [.886, .425, .914, .565]);
  await stage.screenshot({ path: `${output}/david-far.png` });
  await page.getByRole("button", { name: "Cerca del río" }).click(); await settle(page);
  const near = await pixels(page, [.186, .425, .214, .565]);
  await stage.screenshot({ path: `${output}/david-near.png` });
  const luminance = (p) => p.reduce((sum, v, i) => sum + (i % 4 < 3 ? v : 0), 0) / (p.length / 4 * 3);
  assert(Number(await stage.getAttribute("data-light")) > farLight + .1);
  assert(luminance(near) > luminance(far) + 10, "David se aclara en píxeles al acercarse");
  await page.getByLabel("Mostrar máscara y polilínea").check();
  await expect(page.getByLabel("Máscara y cauce")).toBeVisible();
  console.log("PASS David recibe luz real del cauce y las guías se pueden mostrar");
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" }); observe(mobile);
  await mobile.goto(`${base}/lab/magma`);
  await expect(mobile.getByTestId("magma-stage")).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  await mobile.getByRole("button", { name: "Cerca del río" }).tap();
  await expect(mobile.getByLabel("Posición de David")).toHaveValue("0.2");
  assert(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await mobile.locator("main").evaluate((m) => { m.scrollTop = 0; });
  await mobile.screenshot({ path: `${output}/mobile.png` });
  console.log("PASS móvil 390×844, controles táctiles y sin desbordamiento");
  assert.deepEqual(errors, []);
  console.log("PASS sin errores de consola, página ni HTTP");
} finally { await browser.close(); }
