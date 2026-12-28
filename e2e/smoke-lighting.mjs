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
  args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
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
async function pixelStats(page, stage, name, region = [0, 0, 1, 1]) {
  await settle(page);
  const png = await stage.screenshot({ path: `${artifacts}/${name}.png` });
  return page.evaluate(async ({ data, region }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.width; canvas.height = image.height;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let sum = 0, edges = 0, count = 0;
    const luminance = (x, y) => {
      const i = (y * canvas.width + x) * 4;
      return (pixels[i] + pixels[i + 1] + pixels[i + 2]) / 3;
    };
    for (let y = Math.floor(region[1] * canvas.height); y < Math.min(canvas.height - 1, region[3] * canvas.height); y++) {
      for (let x = Math.floor(region[0] * canvas.width); x < Math.min(canvas.width - 1, region[2] * canvas.width); x++) {
        const value = luminance(x, y);
        sum += value;
        edges += Math.abs(value - luminance(x + 1, y)) + Math.abs(value - luminance(x, y + 1));
        count++;
      }
    }
    return { brightness: sum / count, sharpness: edges / count };
  }, { data: png.toString("base64"), region });
}
const brightness = async (...args) => (await pixelStats(...args)).brightness;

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

  // Perfiles (ADR-0015): una llama cambia los píxeles de un instante a otro; una luz estable no.
  await page.getByRole("button", { name: "Restablecer prueba" }).click();
  await page.getByLabel("Linterna encendida").uncheck();
  await page.locator("#ambient").focus();
  await page.keyboard.press("Home");
  const lampRegion = [0.04, 0.15, 0.45, 0.8];
  const brightnessRange = async (name) => {
    const values = [];
    for (let i = 0; i < 6; i++) {
      values.push(await brightness(page, stage, `${name}-${i}`, lampRegion));
      await page.waitForTimeout(170);
    }
    return Math.max(...values) - Math.min(...values);
  };
  await page.getByLabel("Carácter de la lámpara").selectOption("steady");
  const steadyRange = await brightnessRange("lamp-steady");
  await page.getByLabel("Carácter de la lámpara").selectOption("flame");
  const flameRange = await brightnessRange("lamp-flame");
  assert(flameRange > 0.5 && flameRange > steadyRange * 3 + 0.2,
    `La llama debe cambiar entre instantes: llama=${flameRange.toFixed(2)}, estable=${steadyRange.toFixed(2)}`);
  await page.getByLabel("Carácter de la lámpara").selectOption("steady");
  await page.getByLabel("Lámpara fija").uncheck();
  const lampOff = await brightness(page, stage, "lamp-off", lampRegion);
  await page.getByLabel("Lámpara fija").check();
  await page.getByLabel("Tipo de lámpara").selectOption("area");
  const areaLamp = await brightness(page, stage, "lamp-area", lampRegion);
  assert(areaLamp > lampOff + 1, `La lámpara de área debe iluminar: apagada=${lampOff}, área=${areaLamp}`);
  console.log(`PASS perfil de llama (rango ${flameRange.toFixed(2)} frente a ${steadyRange.toFixed(2)}) y luz de área`);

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
  await page.getByRole("button", { name: "Paso al norte" }).click();
  await expect(stage).toHaveAttribute("data-facing", "north");
  await page.getByRole("button", { name: "Paso al este" }).click();
  await expect(stage).toHaveAttribute("data-facing", "east");
  // Repetir la misma orden después de caminar debe volver a orientar la linterna.
  await stage.focus();
  await page.keyboard.down("w");
  await expect(stage).toHaveAttribute("data-facing", "north");
  await page.keyboard.up("w");
  await page.getByRole("button", { name: "Paso al este" }).click();
  await expect(stage).toHaveAttribute("data-facing", "east");
  console.log("PASS movimiento y orientación en las cuatro direcciones");

  await page.getByRole("button", { name: "Restablecer prueba" }).click();
  await page.locator("#ambient").focus();
  await page.keyboard.press("End");
  await page.getByLabel("Lámpara fija").uncheck();
  await page.getByLabel("Linterna encendida").uncheck();
  await page.getByRole("button", { name: "Todo nítido" }).click();
  await expect(stage).toHaveAttribute("data-focus-background", "0.00");
  const backgroundRegion = [0.02, 0.05, 0.36, 0.55];
  const spriteRegion = [0.46, 0.48, 0.54, 0.79];
  // El overlay de la habitación es la cama vacía (bed-empty); la puerta pasó a plano en la 20.07.
  const overlayRegion = [0.75, 0.42, 0.94, 0.58];
  const sharpBackground = await pixelStats(page, stage, "sharp-background", backgroundRegion);
  const sharpSprites = await pixelStats(page, stage, "sharp-sprites", spriteRegion);
  const sharpOverlay = await pixelStats(page, stage, "sharp-overlay", overlayRegion);
  const positionBeforeFocus = await stage.getAttribute("data-x");
  await page.locator("#focus-duration").focus();
  await page.keyboard.press("End");
  await page.getByRole("button", { name: "Enfocar a David" }).click();
  await expect.poll(async () => Number(await stage.getAttribute("data-focus-background"))).toBeGreaterThan(0);
  assert(Number(await stage.getAttribute("data-focus-background")) < 14, "El enfoque debe pasar por radios intermedios");
  await expect(stage).toHaveAttribute("data-focus-background", "14.00", { timeout: 10000 });
  await expect(stage).toHaveAttribute("data-focus-sprites", "0.00");
  const blurredBackground = await pixelStats(page, stage, "focus-david", backgroundRegion);
  assert(blurredBackground.sharpness < sharpBackground.sharpness * 0.9, "El enfoque a David desenfoca el fondo (píxeles)");
  await page.locator("#focus-duration").focus();
  await page.keyboard.press("Home");
  await page.getByRole("button", { name: "Enfocar el fondo" }).click();
  await expect(stage).toHaveAttribute("data-focus-sprites", "10.00", { timeout: 10000 });
  await expect(stage).toHaveAttribute("data-focus-background", "0.00");
  const blurredSprites = await pixelStats(page, stage, "focus-background", spriteRegion);
  assert(blurredSprites.sharpness < sharpSprites.sharpness * 0.95, "El enfoque al fondo desenfoca los personajes (píxeles)");
  await page.getByRole("button", { name: "Todo nítido" }).click();
  await expect(stage).toHaveAttribute("data-focus-sprites", "0.00");
  await page.locator("#focus-foreground").focus();
  await page.keyboard.press("End");
  await expect(stage).toHaveAttribute("data-focus-foreground", "24.00");
  const blurredOverlay = await pixelStats(page, stage, "focus-overlay", overlayRegion);
  assert(blurredOverlay.sharpness < sharpOverlay.sharpness * 0.9, "El radio propio desenfoca los overlays (píxeles)");
  assert.equal(await stage.getAttribute("data-x"), positionBeforeFocus, "El foco no reinicia ni desplaza a David");
  await page.getByLabel("Comparar con el original").check();
  await expect(stage).toHaveAttribute("data-focus-foreground", "0.00");
  await page.getByLabel("Comparar con el original").uncheck();
  await expect(stage).toHaveAttribute("data-focus-foreground", "24.00");
  await page.getByLabel("Mostrar capas de la aventura").uncheck();
  await expect(stage).toHaveAttribute("data-overlays", "0");
  await page.getByLabel("Mostrar capas de la aventura").check();
  await expect.poll(async () => Number(await stage.getAttribute("data-overlays"))).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Todo nítido" }).click();
  for (const quality of ["low", "medium", "high"]) {
    await page.getByLabel("Calidad", { exact: true }).selectOption(quality);
    await settle(page);
    assert.equal(await page.locator("canvas").evaluate((canvas) => canvas.getContext("webgl2").isContextLost()), false);
  }
  console.log("PASS enfoque independiente de fondo, overlays y sprites; calidad y posición conservada");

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
  await mobile.touchscreen.tap(bounds.x + bounds.width * 0.65, bounds.y + bounds.height * 0.87);
  await expect.poll(async () => Number(await mobileStage.getAttribute("data-x"))).toBeGreaterThan(1);
  await mobile.getByRole("button", { name: "Paso al oeste" }).click();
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
