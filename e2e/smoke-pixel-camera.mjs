// The camera of the sprite lab: it is moved over the model, comes closer to the pointer, looks at what is clicked twice, and the canvas has any shape.
// Use: npm run smoke:pixel-camera -- http://localhost:3000
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { chromium } from "@playwright/test";

const load = createRequire(path.resolve("apps/web-demo/package.json")), sharp = load("sharp"), { unzipSync, strFromU8 } = await import("three/examples/jsm/libs/fflate.module.js");

const base = process.argv[2] ?? "http://localhost:3000", errors = [], pass = (text) => console.log(`PASS  ${text}`);
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] }), page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
const slider = (name) => page.getByRole("slider", { name, exact: true }), read = async (name) => Number(await slider(name).inputValue()), settle = () => page.waitForTimeout(500);
const view = async () => ({ span: await read("Encuadre"), x: await read("Centro, a los lados"), y: await read("Altura del centro"), z: await read("Centro, al fondo") });
const drawn = () => page.getByLabel("Sprite a su resolución").evaluate((canvas) => { const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height); let n = 0; for (let i = 3; i < data.length; i += 4) if (data[i]) n++; return { width: canvas.width, height: canvas.height, n }; });
try {
  await page.goto(`${base}/lab/pixel-character`); await page.waitForFunction(() => document.querySelector("[data-cycle]"), null, { timeout: 60000 }); await page.getByRole("button", { name: "Pausar animación" }).click();
  await page.locator("summary", { hasText: /^Vista$/ }).click(); const viewer = page.getByRole("group", { name: "Rotar modelo original" }), start = await view();
  const at = async (x, y) => { const box = await viewer.locator("canvas").boundingBox(); return [box.x + box.width * x, box.y + box.height * y]; };
  await page.mouse.move(...await at(.5, .15)); for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -100); await settle();
  const close = await view(); assert(close.span < start.span * .6 && close.y > start.y + .2, JSON.stringify(close)); pass("the wheel comes closer to what is under the pointer");
  await page.keyboard.down("Shift"); await page.mouse.move(...await at(.5, .5)); await page.mouse.down(); await page.mouse.move(...await at(.7, .5), { steps: 4 }); await page.mouse.up(); await page.keyboard.up("Shift"); await settle();
  const moved = await view(); assert(moved.x < close.x - .15 && Math.abs(moved.span - close.span) < .01, JSON.stringify(moved)); pass("with Shift, the model is dragged");
  await page.mouse.dblclick(...await at(.7, .5)); await settle(); const centred = await view(); assert(Math.abs(centred.x) < .1, JSON.stringify(centred)); pass("two clicks take that place to the middle");
  await page.getByRole("combobox", { name: "Formato" }).selectOption("wide"); await settle(); const wide = await drawn(); assert.deepEqual([wide.width, wide.height], [96, 54]); assert(wide.n > 200, "the whole model is seen"); pass("a canvas of 16:9, with the model whole");
  await slider("Quitar por delante").fill("50"); await settle(); assert((await drawn()).n < wide.n * .9, "a part of it is gone"); pass("the front of the model is taken away");
  // A block of a city: as big as its file says, in its pieces, with its views and in sections.
  await page.getByRole("combobox", { name: "Modelos de prueba" }).selectOption("city"); await page.waitForFunction(() => /Modelo cargado/.test(document.querySelector("[role=status][aria-label='Estado del laboratorio']").textContent), null, { timeout: 60000 }); await settle();
  await page.getByRole("combobox", { name: "Movimiento añadido" }).selectOption("none"); await settle(); await page.getByRole("combobox", { name: "Formato" }).selectOption("square"); await settle(); const usual = await drawn();
  await page.locator("summary", { hasText: /^Tamaño y origen$/ }).click(); await page.getByRole("combobox", { name: "Tamaño del modelo" }).selectOption("own"); await page.getByRole("spinbutton", { name: "Alto, en unidades" }).fill("40"); await page.keyboard.press("Enter"); await settle();
  const big = await drawn(); assert((await read("Encuadre")) > 40, "forty units need a wide view"); assert(Math.abs(big.n - usual.n) < usual.n * .08, `as big as it is, it is drawn the same: ${usual.n} and ${big.n}`); pass("a model as big as it is");
  const zip = async (name) => { const [file] = await Promise.all([page.waitForEvent("download", { timeout: 120000 }), page.getByRole("button", { name, exact: true }).click()]); await settle(); return unzipSync(new Uint8Array(await readFile(await file.path()))); };
  await page.locator("summary", { hasText: /^Vistas y secciones$/ }).click(); await page.getByRole("button", { name: "Guardar esta vista" }).click(); await slider("Encuadre").fill("20"); await settle(); await page.getByRole("button", { name: "Guardar esta vista" }).click();
  const kept = await zip("Dibujarlas todas"), told = JSON.parse(strFromU8(kept["views.json"])); assert.equal(told.views.length, 2); assert(told.views.every(({ file }) => kept[file]?.length > 100)); await page.getByRole("button", { name: "Ir a Vista 1" }).click(); await settle(); assert.equal((await drawn()).n, big.n); pass("two views are kept, drawn at once and gone back to");
  // Two sections side by side are the same picture as one twice as wide.
  await page.getByRole("combobox", { name: "Tamaño del modelo" }).selectOption("fit"); await settle(); await page.locator("summary", { hasText: /^Trama$/ }).click(); await page.getByRole("checkbox", { name: "Mezclar colores con una trama" }).check();
  // The map of the shadows follows what is seen: without them, only the drawing is compared.
  await page.locator("summary", { hasText: /^Luz$/ }).click(); await page.getByRole("checkbox", { name: "Se hace sombra a sí mismo" }).uncheck();
  const aim = async (span) => { for (const [name, value] of [["Encuadre", span], ["Centro, a los lados", 0], ["Altura del centro", 1], ["Centro, al fondo", 0]]) await slider(name).fill(String(value)); await settle(); };
  await aim(1.5); const pair = await zip("Dibujar las secciones"), about = JSON.parse(strFromU8(pair["sections.json"])); assert.deepEqual([about.columns, about.rows, about.width, about.height, about.sections.length], [2, 1, 192, 96, 2]);
  await page.getByRole("combobox", { name: "Formato" }).selectOption("own"); await page.getByRole("spinbutton", { name: "Ancho", exact: true }).fill("192"); await page.keyboard.press("Enter"); await page.getByRole("spinbutton", { name: "Alto", exact: true }).fill("96"); await page.keyboard.press("Enter"); await page.getByRole("spinbutton", { name: "Columnas de secciones" }).fill("1"); await page.keyboard.press("Enter"); await aim(3);
  const one = await zip("Dibujar las secciones"), raw = (data) => sharp(Buffer.from(data)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), a = await raw(pair[about.whole]), b = await raw(one[about.whole]); assert.deepEqual([a.info.width, a.info.height], [b.info.width, b.info.height]);
  let wrong = 0, seam = 0; for (let i = 0; i < a.data.length; i += 4) if (a.data.readUInt32LE(i) !== b.data.readUInt32LE(i)) { wrong++; const x = (i / 4) % 192; if (x > 91 && x < 100) seam++; } assert(wrong < 192 * 96 * .01 && seam <= 8, `${wrong} pixels differ, ${seam} by the seam`); pass(`two sections fit together: ${wrong} of ${192 * 96} pixels differ from a single picture`);
  await page.getByRole("combobox", { name: "Modelos de prueba" }).selectOption("robot"); await page.waitForFunction(() => /animaci/.test(document.querySelector("[role=status][aria-label='Estado del laboratorio']").textContent), null, { timeout: 60000 }); await settle(); await page.getByRole("button", { name: "Pausar animación" }).click(); await settle();
  await page.locator("summary", { hasText: /^Piezas del modelo$/ }).click(); const parts = page.getByRole("list", { name: "Piezas del modelo" }), many = await parts.locator("li").count(), whole = await drawn(); assert(many > 1);
  await parts.getByRole("button", { name: /^Solo/ }).first().click(); await settle(); assert((await drawn()).n < whole.n * .8, "only one of its pieces"); await page.getByRole("button", { name: "Verlas todas" }).click(); await settle(); assert.equal((await drawn()).n, whole.n); pass(`its pieces are hidden and shown: ${many}`);
  assert.deepEqual(errors, []); pass("no errors on the page");
} finally { await browser.close(); if (errors.length) console.log(errors); }
