// Run with the demo server available: npm run smoke:depth -- http://localhost:3000
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { expect } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000";
const output = ".playwright-mcp/depth";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true,
  args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
function observe(page) {
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("response", (response) => { if (response.status() >= 400) errors.push(`HTTP ${response.status()}: ${response.url()}`); });
}
const settle = (page) => page.evaluate(() => new Promise((resolve) =>
  requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
const number = async (page, layer, attribute) => Number(await page.getByTestId(`projection-${layer}`).getAttribute(`data-${attribute}`));
async function setRange(page, id, value) {
  // Use the browser's native input setter so React receives a real input event.
  await page.locator(`#${id}`).evaluate((input, value) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, String(value));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
  await expect(page.locator(`#${id}`)).toHaveValue(String(value));
  await settle(page);
}

async function pixelDifference(page, a, b, region) {
  return page.evaluate(async ({ a, b, region }) => {
    const images = await Promise.all([a, b].map(async (png) => {
      const image = new Image(); image.src = `data:image/png;base64,${png}`; await image.decode(); return image;
    }));
    const canvas = document.createElement("canvas"); canvas.width = images[0].width; canvas.height = images[0].height;
    const context = canvas.getContext("2d");
    const pixels = images.map((image) => {
      context.clearRect(0, 0, canvas.width, canvas.height); context.drawImage(image, 0, 0);
      return context.getImageData(0, 0, canvas.width, canvas.height).data;
    });
    let changed = 0;
    for (let y = Math.floor(region[1] * canvas.height); y < region[3] * canvas.height; y++) {
      for (let x = Math.floor(region[0] * canvas.width); x < region[2] * canvas.width; x++) {
        const i = (y * canvas.width + x) * 4;
        if (Math.abs(pixels[0][i] - pixels[1][i]) + Math.abs(pixels[0][i + 1] - pixels[1][i + 1]) + Math.abs(pixels[0][i + 2] - pixels[1][i + 2]) > 50) changed++;
      }
    }
    return changed;
  }, { a: a.toString("base64"), b: b.toString("base64"), region });
}

try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1050 } });
  observe(page);
  await page.goto(`${base}/lab/depth`);
  const stage = page.getByTestId("depth-stage");
  await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 30000 });
  await expect.poll(async () => page.locator('[data-testid^="projection-"]').count()).toBe(7);
  const storageBefore = await page.evaluate(() => Object.entries(localStorage));
  await page.getByLabel("Seguir ratón o dedo").uncheck();
  await expect.poll(async () => Math.abs(Number(await stage.getAttribute("data-camera-x")))).toBeLessThan(0.01);
  const initialNear = await number(page, "desk", "x");
  const initialFar = await number(page, "outside", "x");
  await setRange(page, "camera-x", 1.6);
  await expect.poll(async () => Number(await stage.getAttribute("data-camera-x"))).toBeGreaterThan(1.59);
  const nearShift = Math.abs(await number(page, "desk", "x") - initialNear);
  const farShift = Math.abs(await number(page, "outside", "x") - initialFar);
  assert(nearShift > farShift * 2, `Parallax por profundidad: cerca=${nearShift}, lejos=${farShift}`);
  await stage.screenshot({ path: `${output}/parallax.png` });
  console.log("PASS siete planos y parallax: el primer plano se desplaza más que el exterior");

  await page.getByRole("button", { name: "Vista plana", exact: true }).click();
  await expect(stage).toHaveAttribute("data-depth", "0");
  await expect.poll(async () => Math.abs(Number(await stage.getAttribute("data-camera-x")))).toBeLessThan(0.01);
  const flatNear = await number(page, "desk", "x");
  const flatFar = await number(page, "outside", "x");
  await setRange(page, "camera-x", 1.6);
  await expect.poll(async () => Number(await stage.getAttribute("data-camera-x"))).toBeGreaterThan(1.59);
  const flatNearShift = await number(page, "desk", "x") - flatNear;
  const flatFarShift = await number(page, "outside", "x") - flatFar;
  assert(Math.abs(flatNearShift - flatFarShift) < 0.02, "El modo plano debe quitar el desplazamiento relativo");
  assert.equal(await number(page, "desk", "blur"), 0);
  console.log("PASS comparación plana sin parallax relativo ni desenfoque");

  await page.getByRole("button", { name: "Profundidad suave", exact: true }).click();
  await page.getByLabel("Seguir ratón o dedo").uncheck();
  await expect.poll(async () => Math.abs(Number(await stage.getAttribute("data-camera-x")))).toBeLessThan(0.01);
  await page.getByRole("button", { name: "Enfocar Escritorio", exact: true }).click();
  await expect.poll(async () => number(page, "desk", "blur")).toBeLessThan(0.15);
  assert(await number(page, "david", "blur") > 5, "Enfocar el escritorio debe desenfocar a David");
  await page.getByRole("button", { name: "Enfocar David", exact: true }).click();
  await expect.poll(async () => number(page, "david", "blur")).toBeLessThan(0.15);
  assert(await number(page, "desk", "blur") > 5, "Enfocar a David debe desenfocar el escritorio");
  await stage.screenshot({ path: `${output}/focus-david.png` });
  console.log("PASS foco por distancia con intercambio entre David y objetos cercanos");

  await setRange(page, "aperture", 0);
  await setRange(page, "actor-x", 0.82);
  await expect.poll(async () => number(page, "david", "x")).toBeGreaterThan(0.63);
  await expect.poll(async () => number(page, "desk", "blur")).toBeLessThan(0.05);
  const occluded = await stage.screenshot({ path: `${output}/occluded.png` });
  await page.getByLabel("Los objetos tapan a David").uncheck();
  await settle(page);
  const exposed = await stage.screenshot({ path: `${output}/without-occlusion.png` });
  const changed = await pixelDifference(page, occluded, exposed, [0.72, 0.48, 0.92, 0.85]);
  assert(changed > 150, `Los objetos deben ocultar parte de David en píxeles reales: ${changed}`);
  await page.getByLabel("Los objetos tapan a David").check();
  console.log("PASS oclusión de David por el escritorio (comparación de píxeles)");

  const baselineRatio = await number(page, "desk", "width") / await number(page, "outside", "width");
  await setRange(page, "camera-zoom", 1.5);
  await expect.poll(async () => Math.abs((await number(page, "desk", "width") / await number(page, "outside", "width")) - baselineRatio)).toBeLessThan(0.01);
  await setRange(page, "camera-zoom", 1);
  await setRange(page, "camera-dolly", -3);
  await expect.poll(async () => Number(await stage.getAttribute("data-camera-z"))).toBeLessThan(17.01);
  const dollyRatio = await number(page, "desk", "width") / await number(page, "outside", "width");
  assert(dollyRatio > baselineRatio * 1.2, "El dolly cambia las proporciones relativas; el zoom las conserva");
  console.log("PASS diferencia entre zoom y desplazamiento físico de cámara");

  await page.getByRole("button", { name: "Restablecer laboratorio" }).click();
  await page.getByLabel("Seguir ratón o dedo").uncheck();
  await page.getByLabel("Proyección", { exact: true }).selectOption("orthographic");
  await expect.poll(async () => Math.abs(Number(await stage.getAttribute("data-camera-x")))).toBeLessThan(0.01);
  const orthoNear = await number(page, "desk", "x");
  const orthoFar = await number(page, "outside", "x");
  await setRange(page, "camera-x", 1.6);
  await expect.poll(async () => Number(await stage.getAttribute("data-camera-x"))).toBeGreaterThan(1.59);
  assert(Math.abs(await number(page, "desk", "x") - orthoNear) > Math.abs(await number(page, "outside", "x") - orthoFar) * 2);
  await page.getByRole("button", { name: "Separar las capas", exact: true }).click();
  await expect.poll(async () => Number(await stage.getAttribute("data-camera-x"))).toBeGreaterThan(21);
  await page.screenshot({ path: `${output}/exploded.png` });
  await page.getByRole("button", { name: "Separar las capas", exact: true }).click();
  await page.getByRole("button", { name: "Enfocar Perchero", exact: true }).click();
  await page.getByLabel("Mostrar Perchero", { exact: true }).uncheck();
  await expect(page.getByTestId("projection-rack")).toHaveAttribute("data-visible", "false");
  await page.getByLabel("Mostrar Perchero", { exact: true }).check();
  for (const quality of ["low", "medium", "high"]) {
    await page.getByLabel("Calidad", { exact: true }).selectOption(quality);
    await settle(page);
    assert.equal(await page.locator("canvas").evaluate((canvas) => canvas.getContext("webgl2").isContextLost()), false);
  }
  assert.deepEqual(await page.evaluate(() => Object.entries(localStorage)), storageBefore);
  console.log("PASS ortográfica, vista de capas, visibilidad, calidad y guardados intactos");

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  observe(mobile);
  await mobile.goto(`${base}/lab/depth`);
  await expect(mobile.getByTestId("depth-stage")).toHaveAttribute("data-ready", "true", { timeout: 30000 });
  const bounds = await mobile.getByTestId("depth-stage").boundingBox();
  await mobile.touchscreen.tap(bounds.x + bounds.width * 0.1, bounds.y + bounds.height * 0.5);
  // Touch input can pan the composition; selecting a plane from the rail also works without hover.
  await mobile.getByRole("button", { name: "Enfocar Cama", exact: true }).click();
  await expect(mobile.getByTestId("depth-stage")).toHaveAttribute("data-focus", "19");
  await mobile.getByLabel("Seguir ratón o dedo").uncheck();
  await mobile.getByRole("button", { name: "Enfocar Exterior", exact: true }).click();
  await mobile.locator("main").evaluate((element) => { element.scrollTop = 0; });
  await expect.poll(async () => Math.abs(Number(await mobile.getByTestId("depth-stage").getAttribute("data-camera-x")))).toBeLessThan(0.01);
  const touchBounds = await mobile.getByTestId("depth-stage").boundingBox();
  await mobile.touchscreen.tap(touchBounds.x + touchBounds.width * 0.5, touchBounds.y + touchBounds.height * 0.65);
  await expect(mobile.getByTestId("depth-stage")).toHaveAttribute("data-focus", "17");
  assert(await mobile.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await mobile.locator("main").evaluate((element) => { element.scrollTop = 0; });
  await mobile.screenshot({ path: `${output}/mobile.png` });
  await mobile.emulateMedia({ reducedMotion: "reduce" });
  await expect(mobile.getByLabel("Recorrido automático")).toBeDisabled();
  await expect(mobile.getByRole("button", { name: "Travelling", exact: true })).toBeDisabled();
  console.log("PASS móvil, foco táctil, sin desbordamientos y movimiento reducido");

  const failed = await browser.newPage();
  await failed.route("**/assets/lab/depth/bed.svg", (route) => route.fulfill({ status: 404, body: "missing test asset" }));
  await failed.goto(`${base}/lab/depth`);
  await expect(failed.getByRole("alert").filter({ hasText: "No se ha podido abrir la escena" })).toBeVisible({ timeout: 30000 });
  await expect(failed.getByText("Preparando los planos…")).toHaveCount(0);
  console.log("PASS recurso ausente muestra un error en lugar de carga indefinida");
  assert.deepEqual(errors, [], "Sin errores en los casos normales");
  console.log("PASS sin errores de consola, de página ni HTTP en el laboratorio");
} finally {
  await browser.close();
}
