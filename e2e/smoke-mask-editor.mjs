import assert from "node:assert/strict";
import { mkdir, readFile, readdir } from "node:fs/promises";
import { chromium } from "playwright";
import { expect } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000", output = ".playwright-mcp/mask-editor";
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = "1";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--mute-audio"] });
const errors = [];
function observe(page) {
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
}
const exported = (page) => page.getByLabel("JSON exportado", { exact: true }).inputValue();
const document = async (page) => JSON.parse(await exported(page));
async function clickPoint(page, x, y) {
  const bounds = await page.getByTestId("mask-stage").boundingBox();
  await page.mouse.click(bounds.x + x * bounds.width, bounds.y + y * bounds.height);
}
const ready = (page) => expect(page.getByTestId("mask-stage")).toHaveAttribute("data-ready", "true", { timeout: 60000 });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 }, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage(); observe(page);
  await page.goto(`${base}/lab/mask-editor`); await ready(page);
  const backgrounds = (await readdir("apps/web-demo/public/assets/adventure/background")).filter((name) => /\.jpg$/i.test(name));
  await expect(page.getByLabel("Fondo", { exact: true }).locator("option")).toHaveCount(backgrounds.length);
  await page.getByRole("button", { name: "Nuevo polígono", exact: true }).click();
  for (const [x, y] of [[.15, .2], [.65, .2], [.65, .65], [.15, .65]]) await clickPoint(page, x, y);
  await clickPoint(page, .15, .2);
  await page.getByLabel("Nombre de la forma").fill("heap-window");
  assert.equal((await document(page)).shapes[0].points.length, 4);
  await page.getByRole("button", { name: "Nueva polilínea", exact: true }).click();
  for (const [x, y] of [[.25, .75], [.45, .8]]) await clickPoint(page, x, y);
  await page.reload(); await ready(page);
  await page.getByRole("button", { name: /cauce-1/ }).click();
  await clickPoint(page, .75, .7);
  await page.keyboard.press("Enter");
  await page.getByLabel("Nombre de la forma").fill("heap-stream");
  await page.getByRole("slider", { name: "Ancho del vértice", exact: true }).evaluate((input) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "0.09");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  const wheelBox = await page.getByTestId("mask-stage").boundingBox();
  await page.mouse.move(wheelBox.x + wheelBox.width * .5, wheelBox.y + wheelBox.height * .5);
  await page.mouse.wheel(0, 100);
  await expect.poll(async () => (await document(page)).shapes[1].widths[2]).toBe(.085);
  await page.mouse.wheel(0, -100);
  await expect.poll(async () => (await document(page)).shapes[1].widths[2]).toBe(.09);
  const initial = await exported(page), json = JSON.parse(initial);
  assert.deepEqual(json.shapes.map((s) => s.kind), ["polygon", "polyline"]);
  assert.deepEqual(json.shapes.map((s) => s.points.length), [4, 3]);
  assert.equal(json.shapes[1].widths[2], .09);
  await page.getByRole("button", { name: "Copiar JSON", exact: true }).click();
  // Windows puede convertir LF a CRLF al pasar por el portapapeles.
  assert.deepEqual(JSON.parse(await page.evaluate(() => navigator.clipboard.readText())), json);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Descargar JSON", exact: true }).click()]);
  await download.saveAs(`${output}/exported.json`);
  assert.equal(await readFile(`${output}/exported.json`, "utf8"), initial);
  await page.reload(); await ready(page);
  assert.equal(await exported(page), initial);
  await page.getByLabel("Fondo", { exact: true }).selectOption("bg-room.jpg"); await ready(page);
  assert.deepEqual((await document(page)).shapes, []);
  await page.getByLabel("JSON para importar").fill(initial);
  await page.getByRole("button", { name: "Importar JSON", exact: true }).click(); await ready(page);
  await expect(page.getByLabel("Fondo", { exact: true })).toHaveValue("bg-heap.jpg");
  await expect.poll(() => exported(page)).toBe(initial);
  await page.getByLabel("Archivo JSON").setInputFiles(`${output}/exported.json`);
  await expect.poll(() => exported(page)).toBe(initial);
  console.log("PASS polígono de cuatro puntos y polilínea de tres; copiar, descargar, recargar e importar texto/archivo conservan el JSON");

  await page.getByRole("button", { name: /heap-window/ }).click();
  await clickPoint(page, .4, .2);
  assert.equal((await document(page)).shapes[0].points.length, 5);
  const handle = page.getByTestId("vertex-0-1"), b = await handle.boundingBox();
  const bounds = await page.getByTestId("mask-stage").boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width * .42, bounds.y + bounds.height * .28, { steps: 4 }); await page.mouse.up();
  assert(Math.abs((await document(page)).shapes[0].points[1][1] - .28) < .002);
  await page.keyboard.press("Delete");
  assert.equal((await document(page)).shapes[0].points.length, 4);
  const beforeView = await exported(page);
  await page.mouse.move(bounds.x + bounds.width * .5, bounds.y + bounds.height * .5); await page.mouse.wheel(0, -400);
  await expect.poll(async () => Number(await page.getByTestId("mask-stage").getAttribute("data-zoom"))).toBeGreaterThan(1.2);
  await page.keyboard.down("Space"); await page.mouse.down(); await page.mouse.move(bounds.x + bounds.width * .55, bounds.y + bounds.height * .55); await page.mouse.up(); await page.keyboard.up("Space");
  await expect.poll(async () => Math.abs(Number(await page.getByTestId("mask-stage").getAttribute("data-pan-x")))).toBeGreaterThan(1);
  assert.equal(await exported(page), beforeView);
  await page.getByRole("button", { name: "Ajustar vista", exact: true }).click();
  await page.getByLabel("Vista previa del recorte").check();
  await page.getByTestId("mask-stage").screenshot({ path: `${output}/cutout.png` });
  console.log("PASS insertar, arrastrar, borrar, zoom y desplazamiento sin alterar coordenadas; vista previa del recorte");

  await page.getByLabel("JSON para importar").fill('{"background":"bg-heap.jpg","shapes":[{"id":"bad","kind":"polygon","points":[[2,0]]}]}');
  await page.getByRole("button", { name: "Importar JSON", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Coordenadas fuera de 0–1" })).toBeVisible();
  assert.equal(await exported(page), beforeView);
  await page.getByRole("button", { name: "Cargar ejemplo del heap", exact: true }).click();
  await expect.poll(async () => (await document(page)).shapes[0]?.id).toBe("heap-vista");
  await page.locator("main").evaluate((m) => { m.scrollTop = 0; });
  await page.screenshot({ path: `${output}/heap-example.png` });
  console.log("PASS validación sin pérdida de formas y ejemplo exportado del heap");

  await page.getByRole("button", { name: /heap-vista/ }).click();
  await page.getByLabel("Exportar como plano", { exact: true }).check();
  await page.getByLabel("Profundidad", { exact: true }).fill("0.6");
  await page.getByLabel("Fila base", { exact: false }).fill("825");
  const planeExport = await page.getByLabel("TypeScript de planos", { exact: true }).inputValue();
  assert(planeExport.includes('"baseZ"'));
  await page.getByLabel("Planos para importar", { exact: true }).fill(planeExport);
  await page.getByRole("button", { name: "Importar planos", exact: true }).click();
  assert.equal(await page.getByLabel("TypeScript de planos", { exact: true }).inputValue(), planeExport);
  await page.reload(); await ready(page);
  assert.equal(await page.getByLabel("TypeScript de planos", { exact: true }).inputValue(), planeExport);
  await page.getByLabel("Cámara horizontal", { exact: true }).evaluate((input) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "1");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect.poll(async () => Number(await page.locator("g[data-plane-shift]").first().getAttribute("data-plane-shift"))).toBeLessThan(-30);
  await expect(page.getByTestId("base-line-0")).toBeVisible();
  assert.equal(await page.getByLabel("TypeScript de planos", { exact: true }).inputValue(), planeExport);
  await page.getByLabel("Vista previa del recorte").check();
  await page.getByTestId("mask-stage").screenshot({ path: `${output}/planes.png` });
  await page.getByLabel("Profundidad", { exact: true }).fill("-0.4");
  await expect(page.locator("g[data-plane-shift]").first()).toHaveAttribute("data-plane-shift", "0.000");
  console.log("PASS plano exportado/importado y recuperado sin cambios; baseZ y parallax delantero/trasero");

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); observe(mobile);
  await mobile.goto(`${base}/lab/mask-editor`); await ready(mobile);
  await mobile.getByRole("button", { name: "Nuevo polígono", exact: true }).tap();
  const mb = await mobile.getByTestId("mask-stage").boundingBox();
  for (const [x, y] of [[.2, .2], [.8, .2], [.8, .8], [.2, .8]]) await mobile.touchscreen.tap(mb.x + mb.width * x, mb.y + mb.height * y);
  await mobile.getByRole("button", { name: "Terminar forma", exact: true }).tap();
  assert.equal((await document(mobile)).shapes[0].points.length, 4);
  assert(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await mobile.locator("main").evaluate((m) => { m.scrollTop = 0; }); await mobile.screenshot({ path: `${output}/mobile.png` });
  console.log("PASS móvil 390×844, dibujo táctil y sin desbordamientos");

  const restricted = await browser.newPage(); observe(restricted);
  await restricted.addInitScript(() => { Storage.prototype.getItem = Storage.prototype.setItem = () => { throw new Error("storage disabled for test"); }; });
  await restricted.goto(`${base}/lab/mask-editor`); await ready(restricted);
  await restricted.getByRole("button", { name: "Nuevo polígono", exact: true }).click();
  await expect(restricted.getByTestId("editor-status")).toContainText("No se pudo guardar");
  assert.equal((await document(restricted)).shapes.length, 1);
  console.log("PASS almacenamiento bloqueado permite continuar y exportar");
  assert.deepEqual(errors, []); console.log("PASS sin errores de consola, página ni HTTP");
} finally { await browser.close(); }
