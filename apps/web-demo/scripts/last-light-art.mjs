// The art of `/demos/last-light`, made by the lab `/lab/pixel-character`: painted backgrounds and 3D models go in, exact pixels come out. The same input always gives the
// same files. It drives the page as a person would, so it needs a server.
// Use: node apps/web-demo/scripts/last-light-art.mjs <url> <folder with the models> [backgrounds|props|robot...]
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";
import { unzipSync } from "three/examples/jsm/libs/fflate.module.js";

const [url = "http://localhost:3000", models = "C:/COMPARTIDO/lab-models/last-light", ...only] = process.argv.slice(2), wanted = (what) => !only.length || only.includes(what);
const RAW = "apps/web-demo/assets-src/generated/raw/last-light", OUT = "apps/web-demo/public/assets/demos/last-light"; mkdirSync(OUT, { recursive: true });
/** Which of the painted variants is used. */
const BACKGROUNDS = { pier: "v1", "engine-room": "v1", "lantern-room": "v1" };
/** `size` is the canvas: the drawing measures some six pixels less on its longest side. */
const PROPS = {
  crate: { model: "wooden_crate_01", size: 48, angle: 25, elevation: 20 }, barrel: { model: "wine_barrel_01", size: 48, angle: 0, elevation: 12 }, radio: { model: "vintage_radio_transceiver", size: 64, angle: 0, elevation: 12, light: 150, thin: true },
  oil: { model: "small_oil_can_01", size: 24, angle: 300, elevation: 10, light: 160, thin: true }, "oil-item": { model: "small_oil_can_01", size: 48, angle: 300, elevation: 10, light: 160 },
  stool: { model: "wooden_stool_01", size: 32, angle: 20, elevation: 15 }, lamp: { model: "hanging_industrial_lamp", size: 48, angle: 0, elevation: 0, light: 120, thin: true },
  ship: { model: "dutch_ship_medium", size: 96, angle: 180, elevation: 2, light: 170, thin: true }, "ship-east": { model: "dutch_ship_medium", size: 96, angle: 0, elevation: 2, light: 170, thin: true }, "ship-far": { model: "dutch_ship_medium", size: 32, angle: 180, elevation: 2, light: 120, thin: true }, "fuse-item": { model: "fuse", size: 48, angle: 35, elevation: 25 },
};
/** The flywheel in the painting of 1600 x 900, and the window by which the ship passes, in pixels of the game. */
const WHEEL = { x: 413, y: 505, radius: 112, frames: 4 }, GLASS = { left: 200, top: 16, bottom: 104 };
const WAYS = ["north", "south", "west", "east"];
/** What the robot does in the game, in which directions and with how many frames. */
const ROBOT = { idle: [WAYS, 8], walking: [WAYS, 8], running: [["west", "east"], 8], walkjump: [["west", "east"], 8], punch: [["north", "west"], 8], sitting: [["south"], 8], standing: [["south"], 8], wave: [["south", "east"], 8], yes: [["south"], 8], no: [["south"], 8], thumbsup: [["south"], 8], jump: [["south"], 8], dance: [["south"], 16] };
/** So that the robot measures 46 pixels, with room for its jumps. */
const ROBOT_VIEW = { size: 96, span: 5.4, targetY: 1.9, elevation: 12 };

/** A cartridge fuse, which nobody had modelled: glass between two brass caps. */
function fuse() {
  const n = 16, v = [], f = [], tube = (x0, x1, r, material) => { const at = v.length; for (const x of [x0, x1]) for (let i = 0; i < n; i++) v.push(`v ${x} ${Math.cos(i / n * Math.PI * 2) * r} ${Math.sin(i / n * Math.PI * 2) * r}`); f.push(`usemtl ${material}`); for (let i = 0; i < n; i++) { const j = (i + 1) % n; f.push(`f ${at + i + 1} ${at + n + i + 1} ${at + n + j + 1} ${at + j + 1}`); } f.push(`f ${Array.from({ length: n }, (_, i) => at + i + 1).join(" ")}`, `f ${Array.from({ length: n }, (_, i) => at + 2 * n - i).join(" ")}`); };
  tube(-1.5, -.8, .5, "brass"); tube(-.8, .8, .42, "glass"); tube(.8, 1.5, .5, "brass");
  return [{ name: "fuse.obj", mimeType: "text/plain", buffer: Buffer.from(`mtllib fuse.mtl\n${v.join("\n")}\n${f.join("\n")}\n`) }, { name: "fuse.mtl", mimeType: "text/plain", buffer: Buffer.from("newmtl brass\nKd 0.75 0.5 0.18\nnewmtl glass\nKd 0.62 0.85 0.86\n") }];
}
const walk = (folder) => readdirSync(folder).flatMap((name) => statSync(`${folder}/${name}`).isDirectory() ? walk(`${folder}/${name}`) : [`${folder}/${name}`]);

const browser = await chromium.launch({ args: ["--mute-audio"] }), page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, acceptDownloads: true }); page.on("pageerror", (e) => { throw e; });
const cycle = () => page.locator("[data-cycle]").getAttribute("data-cycle").then(Number), settled = async (act) => { const before = await cycle(); await act(); await page.waitForFunction((n) => Number(document.querySelector("[data-cycle]")?.getAttribute("data-cycle")) > n, before, { timeout: 60000 }); };
const choose = (label, value) => page.getByLabel(label, { exact: true }).selectOption(value), style = (name) => settled(() => page.getByRole("button", { name, exact: true }).click());
const slide = (label, value) => page.getByLabel(label, { exact: true }).evaluate((input, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, String(v)); input.dispatchEvent(new Event("input", { bubbles: true })); }, value);
const open = async (files) => { await settled(() => page.getByLabel("Archivos del modelo").setInputFiles(files)); await page.waitForTimeout(300); await page.locator("aside details").evaluateAll((all) => all.forEach((d) => { d.open = true; })); };
/** The painter works at 1672 x 941: a hair off 16:9, which would leave a row without a picture. */
const paintingOf = (id, variant) => sharp(`${RAW}/${id}/${variant}.png`).resize(1600, 900, { fit: "cover" }).png().toBuffer(), openPicture = (id, buffer) => open([{ name: `${id}.png`, mimeType: "image/png", buffer }]);
const save = async (button) => { const [file] = await Promise.all([page.waitForEvent("download", { timeout: 300000 }), page.getByRole("button", { name: button, exact: true }).click()]); await page.getByRole("button", { name: button, exact: true }).and(page.locator(":enabled")).waitFor(); return readFileSync(await file.path()); };
const start = async () => { await page.goto(`${url}/lab/pixel-character`); await page.waitForSelector("[data-cycle]", { timeout: 60000 }); };
const report = async (name, data) => { const { width, height } = await sharp(data).metadata(); writeFileSync(`${OUT}/${name}.png`, data); console.log(name, width, height, data.length); };

if (wanted("backgrounds")) for (const [id, variant] of Object.entries(BACKGROUNDS)) {
  const painted = await paintingOf(id, variant); await start(); await openPicture(id, painted);
  await settled(() => choose("Lienzo", "320")); await settled(() => page.getByRole("button", { name: "Paleta propia de 32 colores" }).click()); await page.waitForTimeout(800); const done = await save("Este fotograma"); await report(id, done);
  if (id === "engine-room") {
    // The flywheel of the generator, turned over the painting and drawn with the colours of the room. It has eight spokes: an eighth of a turn closes the loop.
    const { x, y, radius, frames } = WHEEL, side = radius * 2, mask = Buffer.from(`<svg width="${side}" height="${side}"><circle cx="${radius}" cy="${radius}" r="${radius}"/></svg>`), disc = await sharp(painted).extract({ left: x - radius, top: y - radius, width: side, height: side }).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
    const colours = await page.getByLabel("Colores HEX").inputValue(), left = Math.floor((x - radius) / 5) - 1, top = Math.floor((y - radius) / 5) - 1, wide = Math.ceil(side / 5) + 2;
    for (let i = 0; i < frames; i++) {
      const turned = await sharp(disc).rotate(i * 45 / frames, { background: "#0000" }).toBuffer({ resolveWithObject: true }), off = Math.round((turned.info.width - side) / 2);
      await openPicture(`wheel-${i}`, await sharp(painted).composite([{ input: await sharp(turned.data).extract({ left: off, top: off, width: side, height: side }).png().toBuffer(), left: x - radius, top: y - radius }]).png().toBuffer());
      await settled(() => choose("Lienzo", "320")); await page.getByLabel("Colores HEX").fill(colours); await settled(() => page.getByRole("button", { name: "Usar estos" }).click()); await page.waitForTimeout(600);
      await report(`wheel-${i}`, await sharp(await save("Este fotograma")).extract({ left, top, width: wide, height: wide }).png().toBuffer());
    }
    console.log("wheel at", left, top, wide);
  }
  if (id === "lantern-room") {
    // What is in front of the sea: everything but the glass, which is the cold part between the roof and the low wall.
    const { data, info } = await sharp(done).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let y = GLASS.top; y < GLASS.bottom; y++) for (let x = GLASS.left; x < info.width; x++) { const i = (y * info.width + x) * 4; if (data[i + 2] > data[i] + 6) data[i + 3] = 0; }
    await report("lantern-front", await sharp(data, { raw: info }).png().toBuffer());
  }
}
if (wanted("props")) for (const [id, { model, size, angle, elevation, light = 100, thin }] of Object.entries(PROPS)) {
  await start(); await open(model === "fuse" ? fuse() : walk(`${models}/${model}`)); await style("Aventura");
  await slide("Dirección", angle); await slide("Elevación", elevation); await settled(() => choose("Lienzo", String(size))); await slide("Luz principal", light); await slide("Lo que hay que cubrir para pintar", thin ? .2 : .5);
  await page.getByRole("button", { name: "Encuadrar", exact: true }).click(); await page.waitForTimeout(500); await settled(() => page.getByRole("button", { name: "Paleta propia de 16 colores" }).click()); await page.waitForTimeout(800); await report(id, await save("Este fotograma"));
}
if (wanted("robot")) {
  await start(); await settled(() => choose("Modelos de prueba", "robot")); await page.waitForTimeout(800); await page.locator("aside details").evaluateAll((all) => all.forEach((d) => { d.open = true; }));
  await choose("Direcciones", "4"); await page.waitForTimeout(500); await choose("Lienzo", String(ROBOT_VIEW.size)); await slide("Encuadre", ROBOT_VIEW.span); await slide("Altura del centro", ROBOT_VIEW.targetY); await slide("Elevación", ROBOT_VIEW.elevation); await slide("Líneas interiores", 30);
  await choose("Animación quieto", { label: "Idle" }); await choose("Animación andando", { label: "Walking" });
  const clips = page.locator("[class*=clipList]").first(), names = await page.getByLabel("Animación", { exact: true }).locator("option").allInnerTexts(); rmSync(`${OUT}/robot`, { recursive: true, force: true }); mkdirSync(`${OUT}/robot`, { recursive: true });
  // The same cut for everything: the feet have to fall in the same place in every clip, also between the two exports.
  const sheets = [], counts = [...new Set(Object.values(ROBOT).map(([, n]) => n))];
  for (const count of counts) {
    await settled(() => choose("Fotogramas", String(count)));
    for (const name of names) { const id = name.toLowerCase(), box = clips.getByLabel(name, { exact: true }), on = id === "idle" || id === "walking" || (ROBOT[id]?.[1] === count); if (on !== await box.isChecked() && await box.isEnabled()) await box.setChecked(on).catch(() => undefined); }
    const files = unzipSync(await save("Descargar el kit completo")); sheets.push({ count, files, json: JSON.parse(new TextDecoder().decode(files[Object.keys(files).find((n) => n.endsWith(".json"))])) });
  }
  const frames = sheets.flatMap(({ count, files, json }) => json.frames.filter((f) => ROBOT[f.clip]?.[1] === count && ROBOT[f.clip][0].includes(f.direction)).map((f) => ({ ...f, files, json })));
  const half = Math.max(...frames.map((f) => f.anchor.x)), up = Math.max(...frames.map((f) => f.anchor.y)), /** The soles: a foot that comes forward in a step may lose its last row, but nobody floats. */ down = 3, size = { width: Math.ceil(half) * 2, height: Math.ceil(up) + Math.ceil(down) };
  for (const f of frames) for (const [layer, suffix, empty] of [["final", "", "#0000"], ["normal", "_normal", "#8080ff"]]) {
    const cut = await sharp(Buffer.from(f.files[f.json.layers[layer]])).extract({ left: f.x, top: f.y, width: f.width, height: Math.min(f.height, Math.round(f.anchor.y) + down) }).png().toBuffer();
    await sharp({ create: { ...size, channels: 4, background: empty } }).composite([{ input: cut, left: Math.round(half - f.anchor.x), top: Math.round(up - f.anchor.y) }]).png({ compressionLevel: 9 }).toFile(`${OUT}/robot/${f.clip}-${f.direction}-${f.index}${suffix}.png`);
  }
  console.log("robot", size, "feet", Math.ceil(down), frames.length, "frames");
}
await browser.close();
