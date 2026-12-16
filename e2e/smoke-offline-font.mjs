// El servidor local está disponible; toda salida de red a otros hosts se bloquea.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { expect } from "@playwright/test";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3000";
const output = ".playwright-mcp/offline-font";
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = "1";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
const external = [], errors = [], fonts = [];
const isExternal = (url) => /^https?:/.test(url) && !["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);
// Primer bocadillo del Programador, sobre la franja superior de la habitación.
// Busca su mayor región clara (el papel crema del bocadillo) y cuenta tinta oscura dentro de ella.
async function bubbleInk(page) {
  const png = await page.screenshot({ clip: { x: 650, y: 0, width: 600, height: 240 } });
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height, channels } = info, seen = new Uint8Array(width * height), queue = new Int32Array(width * height);
  const white = (n) => { const i = n * channels; return Math.min(data[i], data[i + 1], data[i + 2]) > 190 && Math.max(data[i], data[i + 1], data[i + 2]) - Math.min(data[i], data[i + 1], data[i + 2]) < 40; };
  let best;
  for (let n = 0; n < seen.length; n++) {
    if (seen[n] || !white(n)) continue;
    let head = 0, tail = 1, x0 = width, x1 = 0, y0 = height, y1 = 0; queue[0] = n; seen[n] = 1;
    while (head < tail) {
      const p = queue[head++], x = p % width, y = Math.floor(p / width);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const q of [x > 0 ? p - 1 : -1, x < width - 1 ? p + 1 : -1, y > 0 ? p - width : -1, y < height - 1 ? p + width : -1]) {
        if (q >= 0 && !seen[q] && white(q)) { seen[q] = 1; queue[tail++] = q; }
      }
    }
    if (!best || tail > best.size) best = { x0, x1, y0, y1, size: tail };
  }
  if (!best || best.size < 500) return 0;
  let ink = 0;
  for (let y = best.y0 + 3; y < best.y1 - 2; y++) for (let x = best.x0 + 3; x < best.x1 - 2; x++) {
    const i = (y * width + x) * channels;
    if (Math.max(data[i], data[i + 1], data[i + 2]) < 100) ink++;
  }
  return ink;
}
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "es-ES", serviceWorkers: "block" });
  context.on("request", (r) => { if (isExternal(r.url())) external.push(r.url()); });
  await context.route("**/*", (route) => isExternal(route.request().url()) ? route.abort("blockedbyclient") : route.continue());
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => {
    if (r.url().includes("/fonts/") && /\.(ttf|woff)(?:\?|$)/.test(r.url())) fonts.push({ url: r.url(), status: r.status() });
    if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`);
  });
  await page.goto(`${base}/adventure`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "EMPEZAR", exact: true }).click();
  const status = page.getByTestId("adventure-status");
  await expect(status).toHaveAttribute("data-scene", "adv-room", { timeout: 60000 });
  await expect(status).toHaveAttribute("data-speech", "on", { timeout: 60000 });
  await expect.poll(() => bubbleInk(page), { timeout: 20000, intervals: [300] }).toBeGreaterThan(150);
  await page.screenshot({ path: `${output}/after-writing.png` });
  console.log("PASS el bocadillo 3D escribe con la red externa bloqueada");
  await expect(status).toHaveAttribute("data-speech", "off", { timeout: 60000 });
  await page.screenshot({ path: `${output}/after-closed.png` });
  console.log("PASS la intro termina y data-speech vuelve a off sin descartar manualmente");
  assert(fonts.some((f) => f.url.endsWith("/fonts/NotoSans-Regular.ttf") && f.status === 200), JSON.stringify(fonts));
  assert.deepEqual(external, [], `Peticiones externas: ${external.join(", ")}`);
  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("PASS fuente local servida, cero peticiones externas y cero errores");
} catch (error) {
  console.error("Peticiones externas observadas:", external);
  console.error("Errores observados:", errors);
  throw error;
} finally { await browser.close(); }
