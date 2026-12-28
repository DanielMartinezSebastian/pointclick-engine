// Prueba la oclusión real por píxeles, usando los planos nativos y el sprite de David.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { expect } from "@playwright/test";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3000";
const output = ".playwright-mcp/foreground";
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = "1";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
async function changedPixels(a, b, side) {
  const { width, height } = await sharp(a).metadata();
  const crop = { left: side === "left" ? 0 : Math.floor(width * 0.7), top: Math.floor(height * 0.78), width: Math.floor(width * 0.3), height: Math.floor(height * 0.22) };
  const pixels = await Promise.all([a, b].map((buffer) => sharp(buffer).extract(crop).removeAlpha().raw().toBuffer()));
  let count = 0;
  for (let i = 0; i < pixels[0].length; i += 3) if (Math.max(...[0, 1, 2].map((c) => Math.abs(pixels[0][i + c] - pixels[1][i + c]))) > 20) count++;
  return count;
}
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 }, locale: "es-ES" });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  await page.goto(`${base}/lab/foreground`);
  const stage = page.getByTestId("foreground-stage");
  await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  const saves = await page.evaluate(() => JSON.stringify(localStorage));
  const occlusion = page.getByRole("checkbox", { name: "Oclusión de primer plano" });
  const grab = async (name) => {
    // Espera de presentación: las posiciones ya se comprobaron mediante el estado del motor.
    await page.waitForTimeout(500);
    return stage.screenshot({ path: `${output}/${name}.png` });
  };
  await page.screenshot({ path: `${output}/desktop.png` });
  for (const [side, label, x] of [["left", "izquierda", -15], ["right", "derecha", 13.57]]) {
    for (const [spot, labelSpot, z] of [["back", "Más al fondo", 26.58], ["front", "Hacia la cámara", 30.34]]) {
      await occlusion.check();
      await page.getByRole("button", { name: `${labelSpot} · ${label}`, exact: true }).click();
      await expect.poll(async () => {
        const [px, pz] = (await stage.getAttribute("data-player") ?? "0,0").split(",").map(Number);
        return Math.abs(px - x) < 0.1 && Math.abs(pz - z) < 0.1;
      }, { timeout: 15000 }).toBe(true);
      const on = await grab(`${side}-${spot}-on`);
      await occlusion.uncheck();
      const off = await grab(`${side}-${spot}-off`);
      const changed = await changedPixels(on, off, side);
      assert(changed > 100, `${side} ${spot}: la roca debe tapar a David incluso cerca de la cámara (${changed} píxeles)`);
      console.log(`PASS ${side} ${spot}: ${changed} píxeles cambian al desactivar la oclusión`);
    }
  }
  await occlusion.check();
  await page.getByRole("button", { name: "Más al fondo · izquierda", exact: true }).click();
  await expect.poll(() => stage.getAttribute("data-player")).toBe("-15,26.58");
  const walkingBox = await stage.boundingBox();
  await page.mouse.click(walkingBox.x + walkingBox.width * 0.0625, walkingBox.y + walkingBox.height * 0.98);
  // El límite visible del viewport detiene los pies en z≈30.75, ya pasada la antigua línea.
  await expect.poll(async () => Number((await stage.getAttribute("data-player"))?.split(",")[1]), { timeout: 15000 }).toBeGreaterThan(30.5);
  let lastPosition, stable = 0;
  await expect.poll(async () => {
    const position = await stage.getAttribute("data-player");
    stable = position === lastPosition ? stable + 1 : 0;
    lastPosition = position;
    return stable;
  }, { timeout: 15000, intervals: [300] }).toBeGreaterThanOrEqual(2);
  const walkingOn = await grab("walk-camera-on");
  await occlusion.uncheck();
  const walkingOff = await grab("walk-camera-off");
  assert(await changedPixels(walkingOn, walkingOff, "left") > 100, "David debe seguir oculto tras caminar hacia la cámara");
  console.log("PASS las rocas siguen delante tras caminar hacia la cámara");
  await occlusion.check();
  await page.getByRole("button", { name: "Volver al centro" }).click();
  await expect.poll(() => stage.getAttribute("data-player")).toBe("0,19.82");
  const original = await grab("center");
  await page.getByRole("checkbox", { name: "Mostrar rocas" }).uncheck();
  const clean = await grab("clean-floor");
  for (const side of ["left", "right"]) assert(await changedPixels(original, clean, side) > 1000, `${side}: se descubre el suelo limpio`);
  console.log("PASS ambas esquinas descubren el suelo reconstruido");
  await page.getByRole("checkbox", { name: "Mostrar rocas" }).check();
  await page.getByRole("checkbox", { name: "Seguimiento y parallax" }).check();
  await page.getByRole("button", { name: "Más al fondo · izquierda", exact: true }).click();
  await expect.poll(async () => (await stage.getAttribute("data-player"))?.startsWith("-15,")).toBe(true);
  const following = await grab("parallax-left");
  await page.getByRole("checkbox", { name: "Seguimiento y parallax" }).uncheck();
  const fixed = await grab("fixed-left");
  assert(await changedPixels(following, fixed, "left") > 1000, "el seguimiento y el parallax deben mover la composición");
  console.log("PASS seguimiento y parallax cambian la composición");
  await page.getByRole("button", { name: "Volver al centro" }).click();
  await expect.poll(() => stage.getAttribute("data-player")).toBe("0,19.82");
  const box = await stage.boundingBox();
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.85);
  await expect.poll(async () => Number((await stage.getAttribute("data-player"))?.split(",")[0]), { timeout: 15000 }).toBeGreaterThan(1);
  assert.equal(await page.evaluate(() => JSON.stringify(localStorage)), saves);
  console.log("PASS clic para caminar y ninguna escritura de partidas");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Más al fondo · derecha", exact: true }).click();
  await expect.poll(async () => (await stage.getAttribute("data-player"))?.startsWith("13.57,")).toBe(true);
  await page.evaluate(() => document.querySelector("main").scrollTo(0, 0));
  await page.screenshot({ path: `${output}/mobile.png` });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  for (const button of await page.getByRole("complementary", { name: "Controles del primer plano" }).getByRole("button").all()) {
    assert((await button.boundingBox()).height >= 44, `Objetivo táctil: ${await button.innerText()}`);
  }
  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("PASS móvil sin desbordamiento horizontal; cero errores de consola/red");
} finally { await browser.close(); }
