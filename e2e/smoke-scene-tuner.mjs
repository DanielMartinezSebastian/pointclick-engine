import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { expect } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000", output = ".playwright-mcp/scene-tuner";
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = "1";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
function observe(page) {
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
}
const json = (page) => page.getByLabel("JSON de iluminación", { exact: true }).inputValue();
const data = async (page) => JSON.parse(await json(page)).lighting;
async function range(page, label, value) {
  await page.getByRole("slider", { name: label, exact: true }).evaluate((input, value) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, String(value));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}
const settle = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
async function mean(page, png) {
  return page.evaluate(async (data) => {
    const image = new Image(); image.src = `data:image/png;base64,${data}`; await image.decode();
    const canvas = document.createElement("canvas"); canvas.width = image.width; canvas.height = image.height;
    const ctx = canvas.getContext("2d"); ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let total = 0, count = 0;
    for (let i = 0; i < pixels.length; i += 16) { total += pixels[i] * .2126 + pixels[i + 1] * .7152 + pixels[i + 2] * .0722; count++; }
    return total / count;
  }, png.toString("base64"));
}
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, reducedMotion: "reduce" }); observe(page);
  await page.goto(`${base}/lab/scene-tuner`);
  const stage = page.getByTestId("tuner-stage");
  await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  await expect(page.getByLabel("Escena", { exact: true }).locator("option")).toHaveCount(6);
  const gameKeys = await page.evaluate(() => Object.entries(localStorage).filter(([k]) => !k.startsWith("pointclick.scene-tuner.")));
  // La escena trae sus propias luces (20.04): las cuentas son relativas a ellas.
  const sceneLights = (await data(page)).lights?.length ?? 0;
  await page.getByRole("button", { name: "Añadir luz", exact: true }).click();
  await page.getByLabel("Perfil de luz", { exact: true }).selectOption("flame");
  const before = (await data(page)).lights.at(-1).position;
  const marker = page.getByTestId("light-light-1"), bounds = await marker.boundingBox(), box = await stage.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2); await page.mouse.down();
  await page.mouse.move(box.x + box.width * .35, box.y + box.height * .45, { steps: 6 }); await page.mouse.up();
  await expect.poll(async () => (await data(page)).lights.at(-1).position[0]).not.toBe(before[0]);
  assert.equal((await data(page)).lights.at(-1).profile, "flame");
  const exported = await json(page);
  await expect(page.getByLabel("TypeScript de iluminación", { exact: true })).toHaveValue(/\/\/ Fondo:/);
  await page.getByLabel("JSON para importar", { exact: true }).fill(exported);
  await page.getByRole("button", { name: "Importar iluminación JSON", exact: true }).click();
  assert.equal(await json(page), exported);
  await page.reload(); await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  assert.equal(await json(page), exported);
  console.log("PASS luz flame añadida, arrastrada y exportada/importada sin cambios; borrador recuperado");

  await page.getByLabel("Mostrar marcadores y líneas de escala").uncheck();
  await range(page, "Intensidad ambiental", .05); await range(page, "Radio", 24); await range(page, "Intensidad de la luz", 0); await settle(page);
  const off = await stage.screenshot({ path: `${output}/light-off.png` });
  await range(page, "Intensidad de la luz", 3); await settle(page);
  const on = await stage.screenshot({ path: `${output}/light-on.png` });
  const delta = await mean(page, on) - await mean(page, off);
  assert(delta > 5, `La luz debe aclarar píxeles reales, diferencia=${delta}`);
  console.log(`PASS la luz aumenta la luminancia real del fondo (${delta.toFixed(2)})`);
  await page.getByLabel("Mostrar marcadores y líneas de escala").check();
  await page.getByRole("button", { name: "Duplicar luz", exact: true }).click();
  assert.equal((await data(page)).lights.length, sceneLights + 2);
  await page.getByLabel("Tipo de luz", { exact: true }).selectOption("area");
  await expect(page.getByLabel("Ancho del área", { exact: true })).toBeVisible();
  await page.getByLabel("Tipo de luz", { exact: true }).selectOption("spot");
  await expect(page.getByRole("slider", { name: "Apertura en grados", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Eliminar luz", exact: true }).click();
  assert.equal((await data(page)).lights.length, sceneLights + 1);
  for (const id of ["adv-town", "adv-backlog", "adv-engine", "adv-heap", "adv-room"]) {
    await page.getByLabel("Escena", { exact: true }).selectOption(id);
    await expect(page.getByLabel("Escena", { exact: true })).toHaveValue(id);
    await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  }
  assert.deepEqual(await page.evaluate(() => Object.entries(localStorage).filter(([k]) => !k.startsWith("pointclick.scene-tuner."))), gameKeys);
  await page.locator("main").evaluate((m) => { m.scrollTop = 0; }); await page.screenshot({ path: `${output}/desktop.png` });
  console.log("PASS duplicar, borrar, foco/área, cinco escenas reales y guardados del juego intactos");
  await stage.scrollIntoViewIfNeeded();
  const floor = await stage.boundingBox(), previousZ = Number(await stage.getAttribute("data-z"));
  await page.mouse.click(floor.x + floor.width * .6, floor.y + floor.height * .88);
  await expect.poll(async () => Number(await stage.getAttribute("data-z")), { timeout: 20000 }).toBeGreaterThan(previousZ + .5);
  assert.deepEqual(await page.evaluate(() => Object.entries(localStorage).filter(([k]) => !k.startsWith("pointclick.scene-tuner."))), gameKeys);
  console.log("PASS David camina sobre el fondo real sin escribir guardados del juego");
  await page.close();

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" }); observe(mobile);
  await mobile.goto(`${base}/lab/scene-tuner`);
  await expect(mobile.getByTestId("tuner-stage")).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  await mobile.getByRole("button", { name: "Añadir luz", exact: true }).tap();
  await expect(mobile.getByTestId("light-light-1")).toBeVisible();
  assert(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await mobile.locator("main").evaluate((m) => { m.scrollTop = 0; }); await mobile.screenshot({ path: `${output}/mobile.png` });
  console.log("PASS móvil 390×844 y controles táctiles sin desbordamientos");
  assert.deepEqual(errors, []); console.log("PASS sin errores de consola, página ni HTTP");
  await mobile.close();
  // El fallo deliberado de recurso se observa aparte de los casos normales.
  const failed = await browser.newPage();
  await failed.route("**/assets/adventure/background/bg-room.jpg", (route) => route.fulfill({ status: 404, body: "missing test asset" }));
  await failed.goto(`${base}/lab/scene-tuner`);
  await expect(failed.getByText(/No se ha podido abrir la escena:/)).toBeVisible({ timeout: 60000 });
  await expect(failed.getByText("Preparando la escena…", { exact: true })).toHaveCount(0);
  console.log("PASS recurso ausente muestra un error en lugar de una carga indefinida");
} finally { await browser.close(); }
