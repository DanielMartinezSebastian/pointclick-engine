import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { expect } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000", output = ".playwright-mcp/scene-tuner";
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = "1";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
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
  // The scene brings its own lights: the counts are relative to them.
  const sceneLights = (await data(page)).lights?.length ?? 0;
  // 3D view: the projected background, the planes and a marker per light, that follows the draft.
  const view3d = page.getByTestId("tuner-3d");
  await expect(view3d).toHaveAttribute("data-lights", String(sceneLights));
  await page.waitForTimeout(1500); // Textures of the background loaded in the second canvas.
  const lit3d = await mean(page, await view3d.screenshot({ path: `${output}/view-3d.png` }));
  assert(lit3d > 25, `la vista 3D pinta el escenario (${lit3d.toFixed(1)})`);
  await page.getByLabel("Vista 3D del escenario").uncheck(); await expect(view3d).toHaveCount(0);
  await page.getByLabel("Vista 3D del escenario").check(); await expect(view3d).toHaveCount(1);
  console.log(`PASS vista 3D del escenario (${lit3d.toFixed(1)}) y su interruptor`);
  if (sceneLights > 0) {
    // Arrows of the selected light: the middle of the gizmo moves it on the plane of the view.
    await view3d.scrollIntoViewIfNeeded();
    await expect.poll(() => view3d.getAttribute("data-selected-screen"), { timeout: 10000 }).toMatch(/^-?\d+,-?\d+$/);
    const [sx, sy] = (await view3d.getAttribute("data-selected-screen")).split(",").map(Number), frame = await view3d.boundingBox();
    const start = (await data(page)).lights[0].position;
    await page.mouse.move(frame.x + sx, frame.y + sy); await page.mouse.down();
    await page.mouse.move(frame.x + sx + 90, frame.y + sy + 40, { steps: 10 }); await page.mouse.up();
    await expect.poll(async () => (await data(page)).lights[0].position.some((v, i) => Math.abs(v - start[i]) > .3), { timeout: 5000 }).toBe(true);
    const moved = (await data(page)).lights[0].position;
    assert(moved.every((v) => Number.isInteger(Math.round(v * 100)) && Math.abs(v * 100 - Math.round(v * 100)) < 1e-6), "al soltar, la posición queda redondeada");
    console.log(`PASS flechas 3D: ${start.join(",")} -> ${moved.join(",")}`);
    await page.getByRole("button", { name: "Cargar iluminación de la escena", exact: true }).click();
  }
  // Particles: placed like the lights, by dragging their marker (it keeps z) or with the 3D arrows.
  await page.getByRole("button", { name: "Añadir partículas", exact: true }).click();
  const emitter = async () => (await data(page)).particles.at(-1);
  const e0 = await emitter(), emitterMark = page.getByTestId(`emitter-${e0.id}`);
  await expect(page.getByTestId(`emitter-panel-${e0.id}`)).toHaveAttribute("open", "");
  await stage.scrollIntoViewIfNeeded();
  const eb = await emitterMark.boundingBox(), sb = await stage.boundingBox();
  await page.mouse.move(eb.x + eb.width / 2, eb.y + eb.height / 2); await page.mouse.down();
  await page.mouse.move(sb.x + sb.width * .3, sb.y + sb.height * .4, { steps: 6 }); await page.mouse.up();
  await expect.poll(async () => (await emitter()).position[0]).not.toBe(e0.position[0]);
  const e1 = await emitter();
  assert.equal(e1.position[2], e0.position[2], "arrastrar en la vista del juego conserva la profundidad");
  await view3d.scrollIntoViewIfNeeded();
  await expect.poll(() => view3d.getAttribute("data-selected-screen"), { timeout: 10000 }).toMatch(/^-?\d+,-?\d+$/);
  const [ex, ey] = (await view3d.getAttribute("data-selected-screen")).split(",").map(Number), vb = await view3d.boundingBox();
  await page.mouse.move(vb.x + ex, vb.y + ey); await page.mouse.down();
  await page.mouse.move(vb.x + ex - 80, vb.y + ey + 30, { steps: 10 }); await page.mouse.up();
  await expect.poll(async () => (await emitter()).position.some((v, i) => Math.abs(v - e1.position[i]) > .3), { timeout: 5000 }).toBe(true);
  console.log(`PASS partículas: marcador ${e0.position.join(",")} -> ${e1.position.join(",")}; flechas 3D -> ${(await emitter()).position.join(",")}`);
  await page.getByRole("button", { name: "Eliminar emisor", exact: true }).last().click();
  await page.getByRole("button", { name: "Añadir luz", exact: true }).click();
  await expect(view3d).toHaveAttribute("data-lights", String(sceneLights + 1));
  // Limit of lights: at low quality (8 places) the flashlight takes 2; with 3 lights of the room and 4 new ones, the last one is left out, and
  // raising its priority paints it again.
  const list = page.locator('[aria-label="Luces de la escena"] button'), pick = (id) => list.filter({ hasText: id }).click();
  await expect(page.getByLabel("Encendida en la vista previa")).not.toBeChecked();
  await page.getByLabel("Calidad", { exact: true }).selectOption("low");
  await page.getByLabel("Encendida en la vista previa").check();
  await expect(list.last()).toHaveAttribute("data-state", "drawn", { timeout: 10000 });
  await expect(page.getByTestId("tuner-budget")).toContainText("la linterna y su rebote ocupan 2 plazas");
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Añadir luz", exact: true }).click();
  await expect(list.last()).toHaveAttribute("data-state", "budget", { timeout: 10000 });
  for (let i = 0; i < sceneLights + 3; i++) await page.getByRole("button", { name: "Subir prioridad", exact: true }).click();
  await expect(list.first()).toHaveAttribute("data-state", "drawn", { timeout: 10000 });
  assert.equal((await data(page)).lights[0].id, "light-4");
  for (const id of ["light-4", "light-3", "light-2"]) { await pick(id); await page.getByRole("button", { name: "Eliminar luz", exact: true }).click(); }
  await pick("light-1");
  await page.getByLabel("Encendida en la vista previa").uncheck();
  await page.getByLabel("Calidad", { exact: true }).selectOption("medium");
  assert.equal((await data(page)).lights.at(-1).id, "light-1");
  console.log("PASS límite de luces: estado de cada luz, linterna y prioridad");
  await page.getByLabel("Perfil de luz", { exact: true }).selectOption("flame");
  const before = (await data(page)).lights.at(-1).position;
  await stage.scrollIntoViewIfNeeded();
  const marker = page.getByTestId("light-light-1"), bounds = await marker.boundingBox(), box = await stage.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2); await page.mouse.down();
  await page.mouse.move(box.x + box.width * .35, box.y + box.height * .45, { steps: 6 }); await page.mouse.up();
  await expect.poll(async () => (await data(page)).lights.at(-1).position[0]).not.toBe(before[0]);
  assert.equal((await data(page)).lights.at(-1).profile, "flame");
  const exported = await json(page);
  await expect(page.getByLabel("TypeScript de iluminación", { exact: true })).toHaveValue(/\/\/ Fondo:/);
  await page.getByLabel("JSON para importar", { exact: true }).fill(exported);
  await page.getByRole("button", { name: "Importar ajuste JSON", exact: true }).click();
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
  console.log("PASS duplicar, borrar, foco/área, seis escenas reales y guardados del juego intactos");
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
  // The deliberate failure of an asset is watched apart from the normal cases.
  const failed = await browser.newPage();
  await failed.route("**/assets/adventure/background/bg-room.jpg", (route) => route.fulfill({ status: 404, body: "missing test asset" }));
  await failed.goto(`${base}/lab/scene-tuner`);
  await expect(failed.getByText(/No se ha podido abrir la escena:/)).toBeVisible({ timeout: 60000 });
  await expect(failed.getByText("Preparando la escena…", { exact: true })).toHaveCount(0);
  console.log("PASS recurso ausente muestra un error en lugar de una carga indefinida");
} finally { await browser.close(); }
