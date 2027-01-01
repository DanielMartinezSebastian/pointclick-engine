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
  // A sprite sheet on magenta: two rows of figures with a hole, and the second one shorter. Each row is an animation.
  const cell = (c, r) => `<g transform="translate(${c * 200} ${r * 200})"><rect x="60" y="30" width="80" height="150" fill="${r ? "#2060c0" : "#e0b040"}"/><rect x="80" y="60" width="40" height="40" fill="#ff00ff"/><rect x="${60 + c * 15}" y="180" width="20" height="14" fill="#203040"/></g>`;
  const sheetOf = await (await drawn(`<rect width="1000" height="400" fill="#ff00ff"/>${[0, 1, 2, 3, 4].map((c) => cell(c, 0)).join("")}${[0, 1, 2].map((c) => cell(c, 1)).join("")}`, [1000, 400])).png().toBuffer();
  await give2([{ name: "hero.png", mimeType: "image/png", buffer: sheetOf }], /2 filas y 8 fotogramas/); const moves = page.getByLabel("Animación", { exact: true }); assert.deepEqual(await moves.locator("option").allInnerTexts(), ["Fila 1", "Fila 2", "Todas las filas"]);
  assert.equal(await page.getByLabel("Columnas").inputValue(), "5"); await settled(() => moves.selectOption({ label: "Fila 1" })); let rowFilm = await exact((await download("Hoja PNG")).data, 17); const one1 = rowFilm.width / 5; assert(Number.isInteger(one1)); assert.equal(rowFilm.at(one1 >> 1, Math.round(rowFilm.height * .3))[3], 0, "the magenta inside the figure is still there");
  await settled(() => moves.selectOption({ label: "Fila 2" })); rowFilm = await exact((await download("Hoja PNG")).data, 17); assert.equal(rowFilm.width / one1, 3); pass("a sprite sheet: each row is an animation, with its own frames and without its magenta");
  await page.getByText(/^Movimientos:/).click(); await page.getByLabel("Fila 1", { exact: true }).check(); await page.waitForTimeout(500); const both = unzipSync((await download("Descargar el kit completo")).data), listed = JSON.parse(new TextDecoder().decode(both["hero.json"])).frames; assert.deepEqual([listed.length, listed.filter((f) => f.clip === "fila-1").length], [8, 5]);
  const heroCode = new TextDecoder().decode(both["hero.ts"]); assert(/"fila-1": .*length: 5/.test(heroCode) && /"fila-2": .*length: 3/.test(heroCode)); assert(both["frames/fila-1-front_0005.png"] && both["frames/fila-2-front_0003_normal.png"] && !both["frames/fila-2-front_0004.png"]); pass("its kit holds both rows, and the code that plays them");
  await settled(() => page.getByLabel("Columnas").fill("10")); assert.match(await status.innerText(), /Cortada/); await settled(() => choose("Hoja de sprites", "none")); assert.match(await status.innerText(), /se usa entera/); await settled(() => page.getByRole("button", { name: "Detectar los cortes" }).click()); assert.match(await status.innerText(), /2 filas y 8/); pass("the cuts can be changed by hand, undone and found again");
  // The four ways of walking of a character, enlarged by five and by six, as they are found around. Each way has its colour.
  const WAY = { south: [220, 50, 40], west: [40, 90, 220], east: [40, 190, 80], north: [230, 190, 40] }, walkers = Buffer.alloc(4 * 20 * 5 * 4 * 24 * 6 * 4), wideOf = 4 * 20 * 5;
  for (let y = 0; y < 4 * 24 * 6; y++) for (let x = 0; x < wideOf; x++) { const px = Math.floor(x / 5), py = Math.floor(y / 6), c = px % 20, r = py % 24, i = Math.floor(px / 20), row = Math.floor(py / 24), leg = r > 18 && Math.abs(c - 7 - i * 2) > 2, body = c > 4 && c < 15 && r > 3 && r < 22 && !leg; if (body) walkers.set([...((r === 7 && c % 3 === 0) || (r + c) % 7 === 0 ? [30, 30, 30] : Object.values(WAY)[row]), 255], (y * wideOf + x) * 4); }
  await give2([{ name: "walker.png", mimeType: "image/png", buffer: await sharp(walkers, { raw: { width: wideOf, height: 4 * 24 * 6, channels: 4 } }).png().toBuffer() }], /4 filas y 16 fotogramas/); assert(await page.getByText(/estaba ampliada × 5/).count()); assert.equal(await page.getByLabel("Lienzo").inputValue(), "24");
  await choose("Kit para el motor", "character"); await choose("Fotograma quieto", { value: "1" }); await page.waitForTimeout(400); const hero = unzipSync((await download("Descargar el kit completo")).data), moves4 = JSON.parse(new TextDecoder().decode(hero["walker.json"])).frames; assert.equal(moves4.length, 20);
  for (const [way, colour] of Object.entries(WAY)) { const f = await pixels(hero[`frames/walk-${way}_0001.png`]), c = f.at(f.width >> 1, f.height >> 1), found = [c, f.at((f.width >> 1) + 1, f.height >> 1)].some((p) => colour.every((v, k) => Math.abs(v - p[k]) < 30)); assert(found, `${way}: ${[...c]}`); assert.deepEqual(hero[`frames/rest-${way}_0001.png`], hero[`frames/walk-${way}_0002.png`]); }
  assert(/all\("walk", 4\)/.test(new TextDecoder().decode(hero["walker.ts"]))); pass("a walking character of four rows, enlarged, comes out at its size and as a character of the engine");
  // The sheets that come with the lab, cut by the lab itself: rows and frames.
  for (const [id, rows, total] of [["knight", 5, 50], ["ninja", 4, 40], ["dino", 4, 40], ["shepherd", 3, 15], ["cat", 3, 12], ["hero", 5, 26], ["ghost", 3, 19], ["fire", 1, 20], ["explosion", 5, 39]]) {
    await choose("Hojas de sprites de prueba", id); await status.filter({ hasText: "Hoja de sprites" }).filter({ hasText: `${total} fotogramas` }).waitFor({ timeout: 30000 }); await page.waitForTimeout(1200); assert.match(await status.innerText(), rows > 1 ? new RegExp(`: ${rows} filas y ${total} fotogramas`) : new RegExp(`: ${total} fotogramas`), id); assert((await checks()).every(([, ok]) => ok === "true"), `${id}: ${JSON.stringify(await checks())}`);
  }
  await settled(() => choose("Hojas de sprites de prueba", "knight")); for (let i = 0; i < 40 && (await moves.evaluate((s) => s.selectedOptions[0].textContent)) !== "Correr"; i++) await page.waitForTimeout(200); assert.equal(await moves.evaluate((s) => s.selectedOptions[0].textContent), "Correr"); pass("nine sprite sheets: drawn, pixel art and effects");
  const cutting = page.getByRole("img", { name: /^Hoja cortada/ }).first(); await cutting.scrollIntoViewIfNeeded(); const cuts = await cutting.boundingBox(); await page.mouse.click(cuts.x + cuts.width * 0.35, cuts.y + cuts.height * 0.7); await page.waitForTimeout(1200); assert.equal(await moves.evaluate((s) => s.selectedOptions[0].textContent), "Atacar"); assert.equal(await page.getByRole("slider", { name: "Fotograma", exact: true }).inputValue(), "3"); assert.equal(await page.getByRole("button", { name: "Reproducir animación" }).count(), 1); pass("a sprite of the sheet is pressed, and it is the one that is seen, still");
  // Small pixel art is not resampled: the picture that comes out is the one that went in.
  const tiny = Buffer.alloc(4 * 17 * 20 * 4); for (let i = 0; i < 4; i++) for (let y = 1; y < 19; y++) for (let x = 2; x < 15; x++) if ((x + y + i) % 5) tiny.set([[230, 60, 40], [40, 200, 90], [30, 40, 160]][(x * 3 + y + i) % 3].concat(255), (y * 68 + i * 17 + x) * 4);
  await give2([{ name: "tiny.png", mimeType: "image/png", buffer: await sharp(tiny, { raw: { width: 68, height: 20, channels: 4 } }).png().toBuffer() }], /4 fotogramas/); await choose("Paleta", "render"); await page.waitForTimeout(700); const tinyOut = await exact((await download("Hoja PNG")).data, 4), tinyWide = tinyOut.width / 4;
  assert.deepEqual([tinyWide, tinyOut.height], [13, 18]); for (let i = 0; i < 4; i++) for (let y = 0; y < 18; y++) for (let x = 0; x < 13; x++) { const a = tinyOut.at(i * 13 + x, y), k = ((y + 1) * 68 + i * 17 + x + 2) * 4, enclosed = tiny[k + 3] === 0; if (!enclosed) assert(Math.max(...[0, 1, 2].map((c) => Math.abs(a[c] - tiny[k + c]))) <= 2, `${i} ${x} ${y}: ${[...a]} ${[...tiny.subarray(k, k + 4)]}`); } pass("small pixel art comes out pixel for pixel");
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
