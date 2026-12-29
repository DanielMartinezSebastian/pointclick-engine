// The 3D and pictures to pixels lab: opens models and pictures of several kinds, draws them, and looks inside the files it saves. What counts is the PNG on disk, not the screen.
// Use: node e2e/smoke-pixel-character.mjs [url] [model of yours...]
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { unzipSync, zipSync } from "three/examples/jsm/libs/fflate.module.js";

const [base = "http://127.0.0.1:3000", ...own] = process.argv.slice(2), output = ".playwright-mcp/pixel-character"; await mkdir(output, { recursive: true });
const errors = [], browser = await chromium.launch({ args: ["--mute-audio"] }), page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); }); page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
const pass = (text) => console.log(`PASS  ${text}`), status = page.getByRole("status", { name: "Estado del laboratorio" }), choose = (label, value) => page.getByLabel(label, { exact: true }).selectOption(value);
const cycles = () => page.locator("[data-cycle]").getAttribute("data-cycle").then(Number), settled = async (act) => { const before = await cycles(); await act(); await page.waitForFunction((n) => Number(document.querySelector("[data-cycle]")?.getAttribute("data-cycle")) > n, before, { timeout: 60000 }); };
const checks = () => page.locator("[data-cycle] li").evaluateAll((all) => all.map((li) => [li.textContent, li.dataset.ok]));
const download = async (name) => { const [file] = await Promise.all([page.waitForEvent("download", { timeout: 180000 }), page.getByRole("button", { name, exact: true }).click()]); const data = await readFile(await file.path()); await writeFile(`${output}/${file.suggestedFilename()}`, data); return { name: file.suggestedFilename(), data }; };
const pixels = async (data) => { const { data: p, info } = await sharp(Buffer.from(data)).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { p, width: info.width, height: info.height, at: (x, y) => p.subarray((y * info.width + x) * 4, (y * info.width + x) * 4 + 4) }; };
/** Alpha all or nothing, few colours, and something on every edge. */
async function exact(data, colours) {
  const image = await pixels(data), seen = new Set(); let left = image.width, right = -1, top = image.height, bottom = -1;
  for (let y = 0; y < image.height; y++) for (let x = 0; x < image.width; x++) { const c = image.at(x, y); assert(c[3] === 0 || c[3] === 255, "half transparent pixel"); if (!c[3]) continue; seen.add(c.toString("hex")); left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
  assert(seen.size <= colours, `${seen.size} colours, ${colours} at most`); return { ...image, box: [left, top, right - left + 1, bottom - top + 1] };
}
const openSample = async (id) => { await settled(() => choose("Modelos de prueba", id)); await page.waitForFunction(() => /Modelo cargado|animaci/.test(document.querySelector("[role=status]").textContent)); };

try {
  await page.goto(`${base}/lab/pixel-character`); await page.waitForFunction(() => document.querySelector("[data-cycle]"), null, { timeout: 60000 });
  assert((await checks()).every(([, ok]) => ok === "true"), JSON.stringify(await checks())); pass("the figure of the lab comes out with exact pixels and nothing to spare");

  // A frame on its own: the drawing touches the four edges.
  const single = await download("Este fotograma"), one = await exact(single.data, 17); assert.deepEqual(one.box, [0, 0, one.width, one.height]); pass(`a frame is cut to its own pixels: ${one.width} × ${one.height}`);

  // Every sample opens and stays inside the canvas.
  for (const id of ["fox", "skull", "chest", "armchair", "clock", "lantern", "city", "horse", "bust", "rat", "duck", "robot"]) { await openSample(id); assert((await checks()).every(([, ok]) => ok === "true"), `${id}: ${JSON.stringify(await checks())}`); }
  pass("twelve models: characters, furniture, statues, a skull and a street");

  // A character, whole: four directions, two movements, and the maps for the light of the engine.
  await choose("Direcciones", "4"); await choose("Fotogramas", "6"); await page.waitForTimeout(600); const kit = await download("Descargar el kit completo"), files = unzipSync(kit.data), names = Object.keys(files), text = (name) => new TextDecoder().decode(files[name]);
  const json = JSON.parse(text(names.find((n) => n.endsWith(".json")))), code = text(names.find((n) => n.endsWith(".ts"))); assert.equal(json.frames.length, 2 * 4 * 6); assert.equal(names.filter((n) => /^frames\/.*_\d{4}\.png$/.test(n)).length, 48); assert.equal(names.filter((n) => /_normal\.png$/.test(n)).length, 48);
  const sheet = await exact(files[json.layers.final], json.palette.length + 1); assert.deepEqual([sheet.width, sheet.height], [json.width, json.height]);
  for (const layer of ["albedo", "normal", "emissive", "depth", "material"]) { const map = await pixels(files[json.layers[layer]]); assert.deepEqual([map.width, map.height], [sheet.width, sheet.height], layer); }
  const normal = await pixels(files[json.layers.normal]); let bent = 0; for (let y = 0; y < sheet.height; y++) for (let x = 0; x < sheet.width; x++) { const n = normal.at(x, y); if (!sheet.at(x, y)[3]) assert.deepEqual([...n], [128, 128, 255, 255]); else { const l = Math.hypot(n[0] / 127.5 - 1, n[1] / 127.5 - 1, n[2] / 127.5 - 1); assert(Math.abs(l - 1) < .06, `normal of length ${l}`); if (Math.abs(n[0] - 128) > 30) bent++; } } assert(bent > 500);
  const cells = new Set(json.frames.map((f) => `${f.width}x${f.height}`)); assert.equal(cells.size, 1, "every frame of a character has the same size"); assert(json.frames.every((f) => f.anchor.x === f.width / 2)); pass(`the kit of a character: 48 frames of ${[...cells]} with their normals, and six matching sheets`);
  for (const [, clip, count] of code.matchAll(/all\("([^"]+)", (\d+)\)/g)) for (const d of ["north", "south", "west", "east"]) for (let i = 1; i <= count; i++) assert(files[`frames/${clip}-${d}_${String(i).padStart(4, "0")}.png`], `the code asks for ${clip}-${d} ${i}`);
  assert.notDeepEqual(files["frames/walking-south_0001.png"], files["frames/walking-east_0001.png"]); pass("the code of the kit only asks for files that are in it");

  // Enlarged: squares of 4 x 4, and it can be undone.
  await choose("Direcciones", "1"); await choose("Aumento", "4"); await page.waitForTimeout(600); const big = await pixels((await download("Hoja PNG")).data); assert(big.width % 4 === 0 && big.height % 4 === 0);
  for (let y = 0; y < big.height; y++) for (let x = 0; x < big.width; x++) assert(big.at(x, y).equals(big.at(x - x % 4, y - y % 4)), `the pixel of ${x}, ${y} is not square`); await choose("Aumento", "1"); pass("enlarged by four, every pixel is a square");
  const gif = await download("GIF animado"), film = await sharp(gif.data, { animated: true }).metadata(); assert.equal(film.pages, 6); pass("the animated GIF opens with its six frames");

  // The drawing in the engine: moving the lamp changes the light.
  await page.getByRole("button", { name: "En el motor" }).click(); const engine = page.getByRole("img", { name: /iluminado por el motor/ }); await engine.locator("canvas").waitFor(); await page.waitForTimeout(3000);
  const box = await engine.boundingBox(), lamp = async (x) => { await page.mouse.move(box.x + box.width * x, box.y + box.height * .4); await page.waitForTimeout(900); return pixels(await engine.screenshot()); }, a = await lamp(.05), c = await lamp(.95);
  const half = (image, side) => { let sum = 0; for (let y = 0; y < image.height; y += 2) for (let x = Math.floor(image.width * (side ? .5 : .3)); x < image.width * (side ? .7 : .5); x += 2) sum += image.at(x, y)[0]; return sum; };
  assert(half(a, 0) / half(a, 1) > half(c, 0) / half(c, 1) * 1.05, "the light of the engine does not follow the lamp"); await engine.screenshot({ path: `${output}/engine.png` }); await page.getByRole("button", { name: "Modelo", exact: true }).click(); pass("the engine lights the exported drawing from where the lamp is");

  // Formats: a loose OBJ, one in a ZIP with its material, and an STL written here.
  const cube = "v 0 0 0\nv 1 0 0\nv 1 2 0\nv 0 2 0\nv 0 0 1\nv 1 0 1\nv 1 2 1\nv 0 2 1\nusemtl red\nf 1 4 3 2\nf 5 6 7 8\nf 1 5 8 4\nf 2 3 7 6\nf 4 8 7 3\nf 1 2 6 5\n", input = page.getByLabel("Archivos del modelo");
  const give = async (list) => { await settled(() => input.setInputFiles(list)); assert.match(await status.innerText(), /Modelo cargado/); };
  await give([{ name: "cube.obj", mimeType: "text/plain", buffer: Buffer.from(cube) }]);
  await give([{ name: "cube.zip", mimeType: "application/zip", buffer: Buffer.from(zipSync({ "model/cube.obj": new TextEncoder().encode(`mtllib cube.mtl\n${cube}`), "model/cube.mtl": new TextEncoder().encode("newmtl red\nKd 0.9 0.1 0.1\n") })) }]);
  await give([{ name: "wedge.stl", mimeType: "model/stl", buffer: Buffer.from("solid w\nfacet normal 0 -1 0\nouter loop\nvertex 0 0 0\nvertex 1 0 0\nvertex 0 0 1\nendloop\nendfacet\nfacet normal 1 1 1\nouter loop\nvertex 1 0 0\nvertex 0 1 0\nvertex 0 0 1\nendloop\nendfacet\nendsolid") }]); pass("OBJ, a ZIP with its material, and STL");
  for (const path of own) { const before = Date.now(); await give([path]); await page.screenshot({ path: `${output}/${path.split(/[\\/]/).pop()}.png` }); pass(`${path.split(/[\\/]/).pop()}: ${await page.locator("[class*=source]").first().innerText()}, ${((Date.now() - before) / 1000).toFixed(1)} s`); }

  // Pictures. A product on white loses its background; what it encloses stays.
  const drawn = async (svg, size) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size[0]}" height="${size[1]}">${svg}</svg>`)), give2 = async (list, said) => { await settled(() => input.setInputFiles(list)); assert.match(await status.innerText(), said); };
  const ring = '<rect width="600" height="400" fill="#fafafa"/><circle cx="300" cy="200" r="120" fill="none" stroke="#c03028" stroke-width="60"/>', photo = await (await drawn(ring, [600, 400])).jpeg({ quality: 88 }).toBuffer();
  await page.getByRole("button", { name: "Aventura", exact: true }).click(); await give2([{ name: "ring.jpg", mimeType: "image/jpeg", buffer: photo }], /fondo liso/);
  const cut = await exact((await download("Este fotograma")).data, 17); assert.deepEqual(cut.box, [0, 0, cut.width, cut.height]); assert.equal(cut.at(0, 0)[3], 0); assert.equal(cut.at(cut.width >> 1, cut.height >> 1)[3], 255); assert((await checks()).every(([, ok]) => ok === "true"));
  await settled(() => page.getByLabel("Quitar el fondo").uncheck()); const kept = await exact((await download("Este fotograma")).data, 17); assert.deepEqual([kept.width, kept.height], [96, 64]); assert(kept.at(0, 0)[0] > 235 && kept.at(0, 0)[3] === 255, `the white background came out as ${[...kept.at(0, 0)]}`); pass("a picture on white: its background goes, and comes back with its colour");
  const flat = unzipSync((await download("Descargar el kit completo")).data), about = JSON.parse(new TextDecoder().decode(flat["ring.json"])); assert.equal(about.frames.length, 1); assert(flat["ring-normal.png"] && flat["ring.ts"] && flat["frames/static-front_0001_normal.png"]); pass("its kit has its normals and its code");

  // Several pictures are the frames of an animation, and so is a GIF: the square walks to the right.
  const frames = await Promise.all([0, 1, 2].map(async (i) => ({ name: `walk-${i + 9}.png`, mimeType: "image/png", buffer: await (await drawn(`<rect x="${i * 60}" y="20" width="60" height="60" fill="#2060c0"/>`, [180, 100])).png().toBuffer() })));
  const starts = async () => { await choose("Contorno", "none"); await page.waitForTimeout(700); const film = await exact((await download("Hoja PNG")).data, 17), wide = film.width / 3; return [0, 1, 2].map((i) => { for (let x = 0; x < wide; x++) if (film.at(i * wide + x, film.height >> 1)[3]) return x / wide; return 1; }); };
  await page.getByText("Línea", { exact: true }).click(); await give2([frames[2], frames[0], frames[1]], /3 fotogramas/); let from = await starts(); assert(from[0] < .05 && Math.abs(from[1] - 1 / 3) < .06 && Math.abs(from[2] - 2 / 3) < .06, from.join()); const saved = await download("GIF animado");
  await give2([{ name: "walk.gif", mimeType: "image/gif", buffer: saved.data }], /3 fotogramas/); from = await starts(); assert(from[0] < .05 && Math.abs(from[2] - 2 / 3) < .06, from.join()); pass("three pictures, or a GIF, are an animation in order");
  await page.evaluate(async () => { const c = document.createElement("canvas"); c.width = 50; c.height = 80; c.getContext("2d").fillRect(5, 5, 40, 70); const blob = await new Promise((r) => c.toBlob(r)), data = new DataTransfer(); data.items.add(new File([blob], "image.png", { type: "image/png" })); window.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data })); });
  await page.waitForFunction(() => /50 × 80 px/.test(document.body.innerText)); pass("a picture can be pasted");

  // What cannot be opened says why, and leaves what there was.
  await input.setInputFiles([{ name: "photo.png", mimeType: "image/png", buffer: Buffer.from("nothing") }]); await page.waitForFunction(() => /no se puede leer/.test(document.querySelector("[role=status]").textContent));
  await input.setInputFiles([{ name: "broken.glb", mimeType: "model/gltf-binary", buffer: Buffer.from("not a model at all, really") }]); await page.waitForFunction(() => !/photo.png|Abriendo/.test(document.querySelector("[role=status]").textContent)); assert((await checks()).length === 4); pass("a file that is no good says why, and nothing is lost");

  // Styles change the drawing and nothing else.
  await page.getByRole("button", { name: "Explorador", exact: true }).click(); await page.waitForTimeout(1500); const looks = new Set();
  for (const style of ["Aventura", "Compacto", "VGA de los noventa", "Línea suave", "PICO-8", "Game Boy", "Commodore 64", "Tinta y puntos", "Ámbar grabado", "Piedra tallada"]) { await settled(() => page.getByRole("button", { name: style, exact: true }).click()); await page.waitForTimeout(200); assert((await checks()).every(([, ok]) => ok === "true"), `${style}: ${JSON.stringify(await checks())}`); looks.add(await page.getByLabel("Tira de fotogramas").evaluate((c) => c.toDataURL())); } assert.equal(looks.size, 10); pass("ten styles, ten different drawings, all exact");

  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(800); assert(await page.evaluate(() => { const e = document.querySelector("main"); return e.scrollWidth <= e.clientWidth + 1; })); await page.screenshot({ path: `${output}/phone.png` }); pass("it fits on a phone");
  assert.deepEqual(errors, []); pass("no errors on the page");
} catch (error) { await page.screenshot({ path: `${output}/failure.png` }); console.log("FAIL", error.message, errors.slice(0, 5)); process.exitCode = 1; } finally { await browser.close(); }
