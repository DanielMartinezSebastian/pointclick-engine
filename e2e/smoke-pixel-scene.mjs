// The scenes of the pixel lab: drawings are placed on a set, go behind what stands in front, and the scene is played, saved and opened again.
// Use: node e2e/smoke-pixel-scene.mjs [url]
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { unzipSync } from "three/examples/jsm/libs/fflate.module.js";

const [base = "http://127.0.0.1:3000"] = process.argv.slice(2), output = ".playwright-mcp/pixel-scene"; await mkdir(output, { recursive: true });
const errors = [], browser = await chromium.launch({ args: ["--mute-audio"] }), page = await browser.newPage({ viewport: { width: 1500, height: 1100 }, acceptDownloads: true });
const listen = (p) => { p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); }); p.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); }); }; listen(page);
const pass = (text) => console.log(`PASS  ${text}`), field = (label, p = page) => p.getByLabel(label, { exact: true }), status = page.getByRole("status", { name: "Estado del laboratorio" });
const canvas = field("Escenario compuesto"), press = (name) => page.getByRole("button", { name, exact: true }).click();
/** The scene as its canvas holds it, pixel by pixel. */
const picture = async (p = page) => { const { width, height, data } = await field("Escenario compuesto", p).evaluate((c) => ({ width: c.width, height: c.height, data: [...c.getContext("2d").getImageData(0, 0, c.width, c.height).data] })); return { width, height, data, at: (x, y) => data.slice((y * width + x) * 4, (y * width + x) * 4 + 3).join() }; };
const differ = (a, b) => { let n = 0; for (let i = 0; i < a.data.length; i += 4) if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) n++; return n; };
const still = async (p = page) => { let before = await picture(p); for (let i = 0; i < 40; i++) { await p.waitForTimeout(400); const now = await picture(p); if (!differ(before, now)) return now; before = now; } throw new Error("the scene does not settle"); };
const point = async (x, y) => { const box = await canvas.boundingBox(), { width, height } = await canvas.evaluate((c) => ({ width: c.width, height: c.height })); return [box.x + (x + .5) * box.width / width, box.y + (y + .5) * box.height / height]; };
const place = async () => [Number(await field("X en la escena").inputValue()), Number(await field("Y en la escena").inputValue())], put = async (x, y) => { await field("X en la escena").fill(String(x)); await field("Y en la escena").fill(String(y)); };
const chooseSet = async (id) => { await field("Escenario").selectOption(id); await status.filter({ hasText: "Arrastra el dibujo" }).waitFor(); await page.waitForTimeout(900); };

try {
  await page.goto(`${base}/lab/pixel-character`); await page.waitForFunction(() => document.querySelector("[data-cycle]"), null, { timeout: 60000 }); await page.locator("[data-tab=scene]").click(); if (await page.getByRole("button", { name: "Pausar animación" }).count()) await page.getByRole("button", { name: "Pausar animación" }).click();
  const seen = new Set(); for (const id of ["dock", "street", "night", "crypt", "reference", "room"]) { await chooseSet(id); const now = await still(); assert.deepEqual([now.width, now.height], [320, 180]); const colours = new Set(); for (let i = 0; i < now.data.length; i += 4) colours.add(now.data.slice(i, i + 3).join()); assert(colours.size > 6 && colours.size <= 24 + 17, `${id}: ${colours.size} colours`); seen.add([...colours].sort().join()); }
  assert.equal(seen.size, 6); pass("six sets, each one with its few colours");
  const tall = Number(await field("Alto del dibujo en la escena").inputValue()); assert(Math.abs(tall - 62) < 6, `the figure measures ${tall}`); pass(`the figure takes the size of a person there: ${tall} px`);

  // Dragged, and moved with the keys: whole pixels.
  await put(120, 150); await still(); let [px, py] = await point(120, 130), [qx, qy] = await point(150, 122); await page.mouse.move(px, py); await page.mouse.down(); await page.mouse.move((px + qx) / 2, (py + qy) / 2); await page.mouse.move(qx, qy); await page.mouse.up(); assert.deepEqual(await place(), [150, 142]);
  await page.keyboard.press("ArrowLeft"); await page.keyboard.press("Shift+ArrowDown"); assert.deepEqual(await place(), [149, 150]); pass("it is dragged and moved with the arrows, by whole pixels");

  // The column of the room stands around the row 129: behind it the figure is covered; in front, it covers the column.
  const column = 216; await put(60, 176); const empty = await still(); await put(column, 112); const behind = await still(); await put(column, 168); const ahead = await still(), rows = (p) => { let n = 0; for (let y = 70; y < 105; y++) for (let x = column - 3; x <= column + 3; x++) if (p.at(x, y) !== empty.at(x, y)) n++; return n; };
  await put(column, 112); await still(); const under = rows(behind); await put(column, 146); const front = rows(await still()); assert(under < 12, `${under} pixels of the column are covered from behind`); assert(front > 120, `${front} pixels in front of the column`); assert(differ(ahead, behind) > 500); pass("it goes behind the column, and in front of it");

  // Two things more: one is left where it is and another one takes the table.
  await put(110, 158); await press("Dejarlo en la escena"); await field("Modelos de prueba").selectOption("chest"); await status.filter({ hasText: /Modelo cargado/ }).waitFor({ timeout: 60000 }); await page.waitForTimeout(1500); await field("Alto del dibujo en la escena").fill("30"); await page.waitForTimeout(1800);
  assert(Math.abs(Number(await field("Alto del dibujo en la escena").inputValue()) - 30) <= 2); await press("Con su cámara y su luz"); await page.waitForTimeout(1200); await press("Con sus colores"); await page.waitForTimeout(1500); assert.equal(await field("Elevación").inputValue(), "24"); assert(Math.abs(Number(await field("Alto del dibujo en la escena").inputValue()) - 30) <= 5);
  await put(170, 164); await press("Dejarlo en la escena"); await press("Quitar Cofre del tesoro, en la mesa"); const cast = page.locator("[class*=cast] li"); assert.equal(await cast.count(), 1 + 1); pass("a chest beside the figure, with the light, the camera and the colours of the room");

  // Saved: the pictures that its code asks for, and the scene as it is seen.
  const shown = await still(), [file] = await Promise.all([page.waitForEvent("download"), press("Descargar la escena")]), zip = await readFile(await file.path()), files = unzipSync(zip), names = Object.keys(files); await writeFile(`${output}/${file.suggestedFilename()}`, zip); const code = new TextDecoder().decode(files["habitacion.ts"]);
  for (const [, name] of code.matchAll(/\$\{ROOT\}\/([\w/-]+\.png)/g)) assert(files[name], `the code asks for ${name}`); assert(names.filter((n) => n.startsWith("front-")).length >= 2, names.join()); assert(names.some((n) => n.startsWith("pieces/cofre")), names.join());
  const { data: preview, info } = await sharp(Buffer.from(files["preview.png"])).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); assert.deepEqual([info.width, info.height], [320, 180]); let apart = 0; for (let i = 0; i < preview.length; i++) if (preview[i] !== shown.data[i]) apart++; assert(apart < 4 * 1200, `${apart / 4} pixels of the preview are different`); pass(`the scene in a ZIP: ${names.length} files, with everything its code asks for`);

  // Played: someone walks where they are told.
  await press("Jugar la escena"); const played = page.getByTestId("played-scene"); await played.locator("canvas").waitFor({ timeout: 30000 }); await page.waitForTimeout(3500); const where = () => played.getAttribute("data-player"), start = await where(), box = await played.boundingBox();
  await page.mouse.click(box.x + box.width * .2, box.y + box.height * .9); await page.waitForTimeout(3500); const end = await where(); assert.notEqual(start, end, "nobody walks"); assert(Number(end.split(",")[0]) < -3, end); await played.screenshot({ path: `${output}/played.png` }); pass("played in the engine: a click, and someone walks there");
  await press("Colocar"); await canvas.waitFor(); await page.waitForTimeout(800);

  // Opened again, in another visit.
  const second = await browser.newPage({ viewport: { width: 1500, height: 1100 } }); listen(second); await second.goto(`${base}/lab/pixel-character`); await second.waitForFunction(() => document.querySelector("[data-cycle]"), null, { timeout: 60000 }); await second.locator("[data-tab=scene]").click();
  await field("Archivos del modelo", second).setInputFiles([{ name: "room.zip", mimeType: "application/zip", buffer: zip }]); await second.getByRole("status", { name: "Estado del laboratorio" }).filter({ hasText: "Escena abierta" }).waitFor({ timeout: 30000 }); await second.waitForTimeout(1200); if (await second.getByRole("button", { name: "Pausar animación" }).count()) await second.getByRole("button", { name: "Pausar animación" }).click();
  const again = await still(second); let moved = 0; for (let i = 0; i < preview.length; i += 4) if ([0, 1, 2].some((c) => preview[i + c] !== again.data[i + c])) moved++; assert(moved < 1200, `${moved} pixels are different on opening it again`); await second.close(); pass("the ZIP opens again as it was");

  // A picture as the background: pixel art that fits is left at its size and with its colours.
  const art = Buffer.alloc(256 * 144 * 3); for (let y = 0; y < 144; y++) for (let x = 0; x < 256; x++) art.set(y < 80 ? [60, 90, (x >> 4) % 2 ? 150 : 160] : [(x + y) % 7 ? 120 : 100, 90, 60], (y * 256 + x) * 3);
  await field("Archivos del escenario").setInputFiles([{ name: "field.png", mimeType: "image/png", buffer: await sharp(art, { raw: { width: 256, height: 144, channels: 3 } }).png().toBuffer() }]); await status.filter({ hasText: "Fondo abierto" }).waitFor({ timeout: 30000 }); await page.waitForTimeout(1500);
  const takeOut = page.locator("[class*=cast]").getByRole("button", { name: /^Quitar / }); assert((await cast.count()) > 0); assert(Number(await (async () => { await cast.last().getByRole("button").first().click(); return field("Y en la escena").inputValue(); })()) < 144, "what was in the scene is out of the new one"); while (await takeOut.count()) await takeOut.first().click(); const plain = await still(); assert.deepEqual([plain.width, plain.height], [256, 144]); let wrong = []; for (let p = 0; p < 256 * 144; p++) if ([0, 1, 2].some((c) => Math.abs(plain.data[p * 4 + c] - art[p * 3 + c]) > 3)) wrong.push([p % 256, p >> 8, plain.data.slice(p * 4, p * 4 + 3).join("."), art.subarray(p * 3, p * 3 + 3).join(".")].join(" ")); assert.equal(wrong.length, 0, `${wrong.length} pixels of the background changed: ${wrong.slice(0, 6).join(" | ")}`); pass("a background in pixel art comes in as it is");

  // On a phone: it fits, and a finger drags what is under it.
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }), small = await phone.newPage(); listen(small); await small.goto(`${base}/lab/pixel-character`); await small.waitForFunction(() => document.querySelector("[data-cycle]"), null, { timeout: 60000 }); await field("Escenario", small).selectOption("crypt"); await field("Escenario compuesto", small).waitFor(); await small.waitForTimeout(3500);
  assert(await small.evaluate(() => { const e = document.querySelector("main"); return e.scrollWidth <= e.clientWidth + 1; })); await field("Escenario compuesto", small).scrollIntoViewIfNeeded(); const x0 = Number(await field("X en la escena", small).inputValue()), y0 = Number(await field("Y en la escena", small).inputValue()), r = await field("Escenario compuesto", small).boundingBox(), k = r.width / 320, touch = await phone.newCDPSession(small), finger = (type, x, y) => touch.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  const fx = r.x + x0 * k, fy = r.y + (y0 - 30) * k; await finger("touchStart", fx, fy); for (let i = 1; i <= 6; i++) await finger("touchMove", fx + i * 8 * k, fy + i * k); await finger("touchEnd"); await small.waitForTimeout(500); assert(Math.abs(Number(await field("X en la escena", small).inputValue()) - x0 - 48) <= 1, `from ${x0} to ${await field("X en la escena", small).inputValue()}`); await small.screenshot({ path: `${output}/phone.png` }); pass("it fits on a phone, and a finger drags the drawing");
  assert.deepEqual(errors, []); pass("no errors on the page");
} catch (error) { await page.screenshot({ path: `${output}/failure.png` }); console.log("FAIL", error.message, errors.slice(0, 5)); process.exitCode = 1; } finally { await browser.close(); }
