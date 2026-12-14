// Requiere la demo arrancada. Uso: npm run smoke:lighting -- http://localhost:3000
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { expect } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000";
const artifacts = ".playwright-mcp/lighting";
await mkdir(artifacts, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const errors = [];
const observe = (page) => {
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(`HTTP ${response.status()}: ${response.url()}`);
  });
};
const settle = (page) => page.evaluate(() => new Promise((resolve) =>
  requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));

// Decodifica la captura en el navegador; mide píxeles reales, sin depender de un
// PNG esperado ni confundir un cambio de controles con un cambio de iluminación.
async function brightness(page, stage, name) {
  await settle(page);
  const png = await stage.screenshot({ path: `${artifacts}/${name}.png` });
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width; canvas.height = image.height;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let sum = 0;
    for (let i = 0; i < pixels.length; i += 4) sum += (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
    return sum / (pixels.length / 4);
  }, png.toString("base64"));
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  observe(page);
  await page.goto(`${base}/lab/lighting`);
  const stage = page.getByTestId("lighting-stage");
  await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 30000 });
  await expect(page.getByLabel("Fotogramas por segundo")).toHaveText(/\d+ fps/);
  const savedBefore = await page.evaluate(() => Object.entries(localStorage));
  await page.screenshot({ path: `${artifacts}/desktop.png` });

  await page.getByLabel("Lámpara fija").uncheck();
  await page.getByLabel("Linterna encendida").uncheck();
  await page.locator("#ambient").focus();
  await page.keyboard.press("Home");
  await expect(page.locator("#ambient")).toHaveValue("0");
  const dark = await brightness(page, stage, "dark");
  await page.getByLabel("Linterna encendida").check();
  const torch = await brightness(page, stage, "flashlight");
  assert(torch > dark + 1, `La linterna debe iluminar: oscuro=${dark}, linterna=${torch}`);
  await page.getByLabel("Lámpara fija").check();
  const lamp = await brightness(page, stage, "lamp");
  assert(lamp > torch + 1, "La lámpara fija debe añadir luz");
  await page.getByLabel("Comparar con el original").check();
  const original = await brightness(page, stage, "original");
  assert(original > lamp + 5, "El fondo original debe verse más claro");
  await page.getByLabel("Comparar con el original").uncheck();
  await page.getByLabel("Linterna encendida").uncheck();
  await page.getByLabel("Lámpara fija").uncheck();
  await page.locator("#ambient").focus();
  await page.keyboard.press("End");
  const ambient = await brightness(page, stage, "ambient");
  assert(ambient > dark + 10, "La luz ambiental debe iluminar el fondo");
  console.log("PASS luz ambiental, puntual, linterna y comparación (píxeles reales)");

  await page.getByRole("button", { name: "Restablecer prueba" }).click();
  for (const [key, facing] of [["w", "north"], ["a", "west"], ["s", "south"], ["d", "east"]]) {
    await stage.focus();
    await page.keyboard.down(key);
    await expect(stage).toHaveAttribute("data-facing", facing);
    await page.keyboard.up(key);
  }
  await stage.focus();
  const before = Number(await stage.getAttribute("data-x"));
  await page.keyboard.down("d");
  await page.waitForTimeout(500);
  await page.keyboard.up("d");
  await page.waitForTimeout(400);
  assert(Number(await stage.getAttribute("data-x")) > before + 0.3, "David debe desplazarse");
  await page.getByRole("button", { name: "Mirar al norte" }).click();
  await expect(stage).toHaveAttribute("data-facing", "north");
  await page.getByRole("button", { name: "Mirar al este" }).click();
  await expect(stage).toHaveAttribute("data-facing", "east");
  // Repetir la misma orden después de caminar debe volver a orientar la linterna.
  await stage.focus();
  await page.keyboard.down("w");
  await expect(stage).toHaveAttribute("data-facing", "north");
  await page.keyboard.up("w");
  await page.getByRole("button", { name: "Mirar al este" }).click();
  await expect(stage).toHaveAttribute("data-facing", "east");
  console.log("PASS movimiento y orientación en las cuatro direcciones");

  for (const scene of ["town", "backlog", "engine", "heap", "room"]) {
    await page.getByLabel("Escena", { exact: true }).selectOption(scene);
    await expect(stage).toHaveAttribute("data-ready", "true");
    await settle(page);
  }
  await page.getByRole("button", { name: "Restablecer prueba" }).click();
  await expect(stage).toHaveAttribute("data-x", "0.00");
  await expect(page.locator("#ambient")).toHaveValue("0.08");
  assert.deepEqual(await page.evaluate(() => Object.entries(localStorage)), savedBefore, "Sin cambios en partidas guardadas");
  console.log("PASS cinco fondos y restablecimiento");

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  observe(mobile);
  await mobile.goto(`${base}/lab/lighting`);
  const mobileStage = mobile.getByTestId("lighting-stage");
  await expect(mobileStage).toHaveAttribute("data-ready", "true", { timeout: 30000 });
  const bounds = await mobileStage.boundingBox();
  await mobile.touchscreen.tap(bounds.x + bounds.width * 0.75, bounds.y + bounds.height * 0.85);
  await expect.poll(async () => Number(await mobileStage.getAttribute("data-x"))).toBeGreaterThan(1);
  await mobile.getByRole("button", { name: "Mirar al oeste" }).click();
  await expect(mobileStage).toHaveAttribute("data-facing", "west");
  assert(await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "Sin desbordamiento horizontal");
  await mobile.locator("main").evaluate((element) => { element.scrollTop = 0; });
  await mobile.screenshot({ path: `${artifacts}/mobile.png` });
  console.log("PASS vista móvil y movimiento táctil");
  assert.deepEqual(errors, [], "Sin errores del navegador ni recursos que falten");
  console.log("PASS sin errores de consola, de página ni HTTP");
} finally {
  await browser.close();
}
