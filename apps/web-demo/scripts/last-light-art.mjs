// The art of `/demos/last-light`, made by the lab `/lab/pixel-character`: painted backgrounds and 3D models go in, exact pixels come out. The same input always gives the
// same files. It drives the page as a person would, so it needs a server.
// Use: node apps/web-demo/scripts/last-light-art.mjs <url> <folder with the models> [layers|lever|rocks|props|barrel|fuse-box|ship|robot...]
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";
import { inWater, mist } from "./last-light-water.mjs";
import { LEANS, LEVER_BOX, LIPS, withClips, withLever, withoutLever } from "./last-light-parts.mjs";
import { RIM, turned } from "./last-light-wheel.mjs";
import { unzipSync } from "three/examples/jsm/libs/fflate.module.js";

const [url = "http://localhost:3000", models = "C:/COMPARTIDO/lab-models/last-light", ...only] = process.argv.slice(2), wanted = (what) => !only.length || only.includes(what);
const RAW = "apps/web-demo/assets-src/generated/raw/last-light", OUT = "apps/web-demo/public/assets/demos/last-light"; mkdirSync(`${OUT}/ship`, { recursive: true });
/** Which of the painted variants is used. */
const BACKGROUNDS = { pier: "v1", "engine-room": "v1", "lantern-room": "v1" };
/** `size` is the canvas: the drawing measures some six pixels less on its longest side. */
const PROPS = {
  crate: { model: "wooden_crate_01", size: 48, angle: 25, elevation: 20 }, barrel: { model: "wine_barrel_01", size: 48, angle: 0, elevation: 12 }, radio: { model: "vintage_radio_transceiver", size: 64, angle: 0, elevation: 12, light: 150, thin: true },
  oil: { model: "small_oil_can_01", size: 24, angle: 300, elevation: 10, light: 160, thin: true }, "oil-item": { model: "small_oil_can_01", size: 48, angle: 300, elevation: 10, light: 160 },
  stool: { model: "wooden_stool_01", size: 32, angle: 20, elevation: 15 }, lamp: { model: "hanging_industrial_lamp", size: 48, angle: 0, elevation: 0, light: 120, thin: true },
  "fuse-item": { model: "fuse", size: 48, angle: 35, elevation: 25 },
};
/**
 * The ship: it rides the waves heading for the rocks, turns, and rides them on its way out. `canvas` fits it seen from the side; the water comes up to `line` rows from its keel, and
 * she goes `bob` rows down in it. Each strip has
 * its frames side by side, all of them cut the same.
 */
const SHIPS = { near: { canvas: 128, drowned: 0, line: 6, bob: 2, height: 1.6, side: 9 }, far: { canvas: 48, drowned: 0, line: 3, bob: 1, height: 1, side: 4 } }, WEST = 315, EAST = 225, TURN_STEPS = 9, SWAY = { frames: 8, amount: 10 };
/** From one spoke of the flywheel to the next. */
const WHEEL_FRAMES = 6;
const WAYS = ["north", "south", "west", "east"];
/** What the robot does in the game, in which directions and with how many frames. */
const ROBOT = { idle: [WAYS, 8], walking: [WAYS, 8], running: [["west", "east"], 8], walkjump: [["west", "east"], 8], punch: [["north", "west"], 8], sitting: [["south"], 8], standing: [["south"], 8], wave: [["south", "east"], 8], yes: [["south"], 8], no: [["south"], 8], thumbsup: [["south"], 8], jump: [["south"], 8], dance: [["south"], 16] };
/** So that the robot measures 46 pixels, with room for its jumps. */
const ROBOT_VIEW = { size: 96, span: 5.2, targetY: 1.9, elevation: 12 };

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
const slide = (label, value) => page.getByRole("slider", { name: label, exact: true }).evaluate((input, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, String(v)); input.dispatchEvent(new Event("input", { bubbles: true })); }, value);
const open = async (files) => { await settled(() => page.getByLabel("Archivos del modelo").setInputFiles(files)); await page.waitForTimeout(300); await page.locator("aside details").evaluateAll((all) => all.forEach((d) => { d.open = true; })); };
/** The painter works at 1672 x 941: a hair off 16:9, which would leave a row without a picture. */
const paintingOf = (id, variant) => sharp(`${RAW}/${id}/${variant}.png`).resize(1600, 900, { fit: "cover" }).png().toBuffer(), openPicture = (id, buffer) => open([{ name: `${id}.png`, mimeType: "image/png", buffer }]);
const save = async (button) => { const [file] = await Promise.all([page.waitForEvent("download", { timeout: 300000 }), page.getByRole("button", { name: button, exact: true }).click()]); await page.getByRole("button", { name: button, exact: true }).and(page.locator(":enabled")).waitFor(); return readFileSync(await file.path()); };
const start = async () => { await page.goto(`${url}/lab/pixel-character`); await page.waitForSelector("[data-cycle]", { timeout: 60000 }); };
const report = async (name, data) => { const { width, height } = await sharp(data).metadata(); writeFileSync(`${OUT}/${name}.png`, data); console.log(name, width, height, data.length); };

// ── The layers ──
/** The lab as a function: an opaque painting comes back with `w` x `h` exact pixels, in its own colours or in those given. It returns the picture and its palette. */
async function draw(name, painting, w, h, palette) {
  await start(); await openPicture(name, painting);
  for (const [label, off] of [["Quitar el fondo", false]]) { const box = page.getByLabel(label); if (await box.isChecked() !== off) await settled(() => box.setChecked(off)); }
  if (await page.getByLabel("Hoja de sprites", { exact: true }).inputValue() !== "none") await settled(() => choose("Hoja de sprites", "none"));
  if (await page.getByLabel("Lienzo").inputValue() !== String(Math.max(w, h))) await settled(() => choose("Lienzo", String(Math.max(w, h)))); await choose("Contorno", "none");
  if (typeof palette === "number") await settled(() => page.getByRole("button", { name: `Paleta propia de ${palette} colores` }).click());
  else { await page.getByLabel("Colores HEX").fill(palette); await settled(() => page.getByRole("button", { name: "Usar estos" }).click()); }
  await page.waitForTimeout(700); const data = await save("Este fotograma"), made = await sharp(data).metadata(); if (made.width !== w || made.height !== h) throw new Error(`${name}: ${made.width} x ${made.height}, and not ${w} x ${h}`);
  return { data, colours: await page.getByLabel("Colores HEX").inputValue() };
}
const raw = async (data) => { const { data: p, info } = await sharp(data).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { p, w: info.width, h: info.height }; }, pack = ({ p, w, h }) => sharp(p, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
/** Takes the magenta away, and the ring where it mixes with the drawing. */
async function cutOut(data) {
  const image = await raw(data), { p, w, h } = image, out = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) if (Math.min(p[i * 4], p[i * 4 + 2]) - p[i * 4 + 1] > 34) out[i] = 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (out[i] || (x && out[i - 1] === 1) || (x < w - 1 && out[i + 1] === 1) || (y && out[i - w] === 1) || (y < h - 1 && out[i + w] === 1)) p[i * 4 + 3] = 0; }
  return pack(image);
}
/** A drawing with holes: it goes through the lab over the dark of the night, so that its edges have no other colour, and gets its holes back, one pixel or none. */
async function drawCut(name, cut, w, h, palette, dark = "#0b1a26") {
  const { data, colours } = await draw(name, await sharp(cut).flatten({ background: dark }).png().toBuffer(), w, h, palette), image = await raw(data), alpha = await sharp(cut).ensureAlpha().extractChannel(3).resize(w, h, { kernel: "cubic", fit: "fill" }).raw().toBuffer();
  for (let i = 0; i < w * h; i++) if (alpha[i] < 128) image.p.fill(0, i * 4, i * 4 + 4);
  return { data: await pack(image), colours };
}
/** The separate drawings of a sheet on magenta, from left to right or from top to bottom. */
async function pieces(id, down = false) {
  const cut = await cutOut(await sharp(`${RAW}/${id}/v1.png`).png().toBuffer()), { p, w, h } = await raw(cut), line = down ? h : w, across = down ? w : h, busy = Array.from({ length: line }, (_, a) => { for (let b = 0; b < across; b++) if (p[((down ? a * w + b : b * w + a)) * 4 + 3]) return true; return false; }), found = []; let begin = -1;
  for (let a = 0; a <= line; a++) { const now = a < line && busy[a]; if (now && begin < 0) begin = a; if (!now && begin >= 0) { if (a - begin > line * .02) found.push([begin, a]); begin = -1; } }
  return Promise.all(found.map(async ([a, b]) => { const part = await sharp(cut).extract(down ? { left: 0, top: a, width: w, height: b - a } : { left: a, top: 0, width: b - a, height: h }).png().toBuffer(), { data, info } = await sharp(part).trim({ background: "#0000", threshold: 1 }).png().toBuffer({ resolveWithObject: true }); return { data, width: info.width, height: info.height }; }));
}
/** Pieces placed on an empty sheet, in pixels of the game; the sheet is drawn four times larger. */
async function compose(w, h, list) {
  const k = 4, parts = []; for (const { piece, x, y, width, flip } of list) { const height = Math.round(width * piece.height / piece.width); let image = sharp(piece.data); if (flip) image = image.flop(); const full = await image.resize(Math.round(width * k), height * k).png().toBuffer(), left = Math.round(x * k), top = Math.round(y * k), l = Math.max(0, -left), t = Math.max(0, -top), cw = Math.min(Math.round(width * k) - l, w * k - Math.max(0, left)), ch = Math.min(height * k - t, h * k - Math.max(0, top)); parts.push({ input: await sharp(full).extract({ left: l, top: t, width: cw, height: ch }).png().toBuffer(), left: Math.max(0, left), top: Math.max(0, top) }); }
  return sharp({ create: { width: w * k, height: h * k, channels: 4, background: "#0000" } }).composite(parts).png().toBuffer();
}

/** The colours of some of the drawings already made, from the most used to the least. */
async function coloursOf(names) {
  const seen = new Map(); for (const name of names) { const { p } = await raw(readFileSync(`${OUT}/${name}.png`)); for (let i = 0; i < p.length; i += 4) if (p[i + 3]) { const c = "#" + p.subarray(i, i + 3).toString("hex"); seen.set(c, (seen.get(c) ?? 0) + 1); } }
  return [...seen].sort((a, b) => b[1] - a[1]).map(([c]) => c);
}
/** The palette of the game: that of its three rooms. The robot and the props are drawn with it, and without a line around them, so that they belong there. */
async function gameStyle() {
  // Of colours that can hardly be told apart, one is enough: the lab takes 64 at most.
  const all = await coloursOf(["pier", "engine-room", "lantern-room"]), rgb = (c) => c.match(/[0-9a-f]{2}/g).map((h) => parseInt(h, 16)); let chosen = []; for (let apart = 6; ; apart += 2) { chosen = []; for (const c of all) if (chosen.every((o) => Math.hypot(...rgb(o).map((v, k) => v - rgb(c)[k])) > apart)) chosen.push(c); if (chosen.length <= 64) break; }
  await page.getByLabel("Colores HEX").fill(chosen.join(" ")); await settled(() => page.getByRole("button", { name: "Usar estos" }).click()); await choose("Contorno", "none"); await page.waitForTimeout(500);
}

/** The lantern room without its lever, and the lever apart in each of its positions: only the pixels in which it is another picture. */
async function lanternRoom() {
  const [w, h] = [352, 198], fit = (image) => sharp(image).resize(1600, 900, { fit: "cover" }).png().toBuffer(), base = await withoutLever(await paintingOf("lantern-room", BACKGROUNDS["lantern-room"]), await cutOut(await fit(`${RAW}/lantern-front/v1.png`)));
  const over = ({ painting, holes }) => sharp(painting).ensureAlpha().composite([{ input: holes, blend: "dest-in" }]).png().toBuffer(), { data, colours } = await drawCut("lantern-room", await over(base), w, h, 32), still = await raw(data); await report("lantern-room", data);
  const k = w / 1600, box = { left: Math.floor(LEVER_BOX.x0 * k), top: Math.floor(LEVER_BOX.y0 * k), width: Math.ceil((LEVER_BOX.x1 - LEVER_BOX.x0) * k), height: Math.ceil((LEVER_BOX.y1 - LEVER_BOX.y0) * k) }; mkdirSync(`${OUT}/lever`, { recursive: true });
  for (const [i, lean] of LEANS.entries()) {
    const image = await raw((await drawCut("lantern-room", await over(await withLever(base, lean)), w, h, colours)).data); for (let p = 0; p < image.p.length; p += 4) if (!image.p[p + 3] || (still.p[p + 3] && [0, 1, 2].every((c) => image.p[p + c] === still.p[p + c]))) image.p.fill(0, p, p + 4);
    await report(`lever/${i}`, await sharp(await pack(image)).extract(box).png().toBuffer());
  }
  console.log("lever at", box);
}
if (wanted("lever") || wanted("layers")) await lanternRoom();
if (wanted("layers")) {
  // Night: the sky as it is above the horizon, and the same dark going on below it; the sea on its own, still, and its waves apart.
  const far = await sharp(`${RAW}/pier-far/v1.png`).resize(1600, 900, { fit: "cover" }).png().toBuffer(), night = await raw(far), HORIZON = Math.round(night.h * .4885), row = (y) => { const c = [0, 1, 2].map((k) => { const all = Array.from({ length: 160 }, (_, i) => night.p[(y * night.w + i * 10) * 4 + k]).sort((a, b) => a - b); return all[80]; }); return c; };
  const sky = { ...night, p: Buffer.from(night.p) }, low = row(HORIZON - 20); for (let y = HORIZON - 6; y < night.h; y++) for (let x = 0; x < night.w; x++) for (let k = 0; k < 3; k++) sky.p[(y * night.w + x) * 4 + k] = low[k];
  const { data: skyDone } = await draw("sky", await pack(sky), 448, 252, 16); await report("sky", skyDone);
  const sea = { ...night, p: Buffer.from(night.p) }, waves = { ...night, p: Buffer.from(night.p) };
  for (let y = 0; y < night.h; y++) { const c = row(Math.max(y, HORIZON + 8)); for (let x = 0; x < night.w; x++) { const i = (y * night.w + x) * 4, wave = y > HORIZON + 8 && night.p[i + 1] - c[1] > 22; for (let k = 0; k < 3; k++) sea.p[i + k] = c[k]; if (!wave) waves.p[i + 3] = 0; } }
  const seaDone = await draw("sea", await pack(sea), 448, 252, 8), top = Math.round(252 * .4885); await report("sea", await sharp(seaDone.data).extract({ left: 0, top, width: 448, height: 252 - top }).png().toBuffer());
  // Mirrored, the strip of waves joins its own edge and can go round for ever.
  const wavesDone = await drawCut("waves", await pack(waves), 448, 252, 8, "#12404e"), strip = await sharp(wavesDone.data).extract({ left: 0, top, width: 448, height: 252 - top }).png().toBuffer(); await report("waves", await sharp({ create: { width: 896, height: 252 - top, channels: 4, background: "#0000" } }).composite([{ input: strip, left: 0, top: 0 }, { input: await sharp(strip).flop().png().toBuffer(), left: 448, top: 0 }]).png().toBuffer());

  // Clouds: two belts, the one far away smaller and paler. Nothing crosses the edge, so they go round too.
  const clouds = await pieces("clouds", true), belt = async (name, h, list) => { const w = 896, whole = await compose(w, h, list), halves = []; let colours = 16; for (const left of [0, w / 2]) { const made = await drawCut(`${name}-${left}`, await sharp(whole).extract({ left: left * 4, top: 0, width: w * 2, height: h * 4 }).png().toBuffer(), w / 2, h, colours, "#16323f"); colours = made.colours; halves.push({ input: made.data, left, top: 0 }); } await report(name, await sharp({ create: { width: w, height: h, channels: 4, background: "#0000" } }).composite(halves).png().toBuffer()); };
  const c = (i) => clouds[i % clouds.length]; console.log("clouds", clouds.length);
  await belt("clouds-far", 60, [{ piece: c(0), x: 20, y: 14, width: 190 }, { piece: c(3), x: 250, y: 4, width: 170, flip: true }, { piece: c(1), x: 470, y: 18, width: 200 }, { piece: c(4), x: 700, y: 6, width: 170 }]);
  await belt("clouds-near", 100, [{ piece: c(2), x: 10, y: 10, width: 330 }, { piece: c(1), x: 380, y: 30, width: 260, flip: true }, { piece: c(4), x: 660, y: 6, width: 220 }]);
  // What stands before the sky. Its holes come from an edit of the same painting, in which nothing else has moved.
  for (const [id, w, h] of [["pier", 384, 216], ["engine-room", 384, 216]]) {
    const edit = `${RAW}/${id.replace("-room", "")}-front/v1.png`, holes = await cutOut(await sharp(edit).resize(1600, 900, { fit: "cover" }).png().toBuffer()), painting = await paintingOf(id, BACKGROUNDS[id]);
    const over = async (image) => sharp(image).ensureAlpha().composite([{ input: holes, blend: "dest-in" }]).png().toBuffer();
    if (id !== "engine-room") { await report(id, (await drawCut(id, await over(painting), w, h, 32)).data); continue; }
    // The flywheel: every frame is the whole room with the wheel turned, in the same colours, and only what is inside the rim is kept.
    const { data, colours } = await drawCut(id, await over(await turned(painting, 0)), w, h, 32); await report(id, data);
    const k = w / 1600, box = { left: Math.floor((RIM.x - RIM.rx) * k) - 1, top: Math.floor((RIM.y - RIM.ry) * k) - 1, width: Math.ceil(RIM.rx * 2 * k) + 3, height: Math.ceil(RIM.ry * 2 * k) + 3 };
    for (let i = 0; i < WHEEL_FRAMES; i++) { const image = await raw(await sharp((await draw(`wheel-${i}`, await turned(painting, i / WHEEL_FRAMES), w, h, colours)).data).extract(box).png().toBuffer()); for (let y = 0; y < image.h; y++) for (let x = 0; x < image.w; x++) if (((x + box.left + .5) / k - RIM.x) ** 2 / (RIM.rx + 2) ** 2 + ((y + box.top + .5) / k - RIM.y) ** 2 / (RIM.ry + 2) ** 2 > 1) image.p.fill(0, (y * image.w + x) * 4, (y * image.w + x) * 4 + 4); await report(`wheel-${i}`, await pack(image)); }
    console.log("wheel at", box);
  }

  // Close to the camera.
  const pier = await pieces("near-pier"), inside = await pieces("near-inside"); console.log("near", pier.length, inside.length);
  // Darker than they were painted: they frame the picture, they do not ask to be looked at.
  const near = async (name, list) => { const made = await drawCut(name, await sharp(await compose(448, 252, list)).modulate({ brightness: .36 }).png().toBuffer(), 448, 252, 16, "#060d14"); await report(name, made.data); };
  await near("near-pier", [{ piece: pier[0], x: 96, y: 190, width: 66 }, { piece: pier[1], x: 306, y: 196, width: 140 }, { piece: pier[3], x: 214, y: 196, width: 52 }]);
  await near("near-engine", [{ piece: inside[0], x: 392, y: -10, width: 62 }, { piece: inside[1], x: 88, y: -52, width: 38 }, { piece: inside[2], x: 214, y: 196, width: 84 }]);
  await near("near-lantern", [{ piece: inside[3], x: 34, y: 176, width: 96 }]);
}
/** The crests of the sea and their shadow. */
const seaColours = async () => { const all = (await coloursOf(["waves"])).map((c) => c.match(/[0-9a-f]{2}/g).map((h) => parseInt(h, 16))), crest = all[0]; return { crest, under: all.find((c) => c[1] < crest[1] - 14) ?? crest.map((v) => Math.round(v * .72)) }; };
const TURNS = 8;
/** Rocks with the sea at their feet: darker than the sky behind them, and with the water going up and down over them. */
if (wanted("rocks")) {
  const sea = await seaColours(), found = await pieces("sea-rocks"), tone = (hex) => hex.match(/[0-9a-f]{2}/g).map((v) => parseInt(v, 16));
  await report("mist-far", await pack(mist(896, 36, { thick: .3, colour: tone("#2c5a6b") }))); await report("mist-near", await pack(mist(896, 40, { thick: .34, colour: tone("#4a7a8a"), seed: .31 }))); await report("mist-pier", await pack(mist(896, 58, { thick: .34, colour: tone("#5b8c9a"), seed: .62 }))); mkdirSync(`${OUT}/rocks`, { recursive: true });
  for (const [n, width, side] of [[0, 84, 8], [1, 62, 6], [2, 46, 5]]) {
    const piece = found[n % found.length], h = Math.ceil(width * piece.height / piece.width) + 1, { data } = await drawCut(`rocks-${n}`, await compose(128, 72, [{ piece, x: 1, y: 71 - h, width }]), 128, 72, 8, "#0a1620"), rock = await raw(await sharp(data).trim({ background: "#0000", threshold: 1 }).png().toBuffer());
    // The painted foam was a ruled line: what is left of it is rock, as dark as the rest.
    const dark = [8, 18, 28]; for (let i = 0; i < rock.p.length; i += 4) if (rock.p[i + 3]) { const foam = rock.p[i] > 110, c = [0, 1, 2].map((k) => foam ? dark[k] : rock.p[i + k] * .62); rock.p.set(c, i); }
    for (let i = 0; i < TURNS; i++) await report(`rocks/${n}-${i}`, await pack(inWater(rock, { side, line: rock.h - 6, height: 1.4, turn: i / TURNS, ...sea })));
  }
}
/** What the light of a room leaves of each channel. A plane gets it from the engine, and a drawing that moves does not: it carries it painted. The colour of its ambient light by its strength, taken to the scale of the pictures. */
const PIER_LIGHT = [0.865, 0.9, 0.948], BOX_LIGHT = [0.79, 0.836, 0.88], dimmed = async (data, light) => { const image = await raw(data); for (let i = 0; i < image.p.length; i += 4) for (let k = 0; k < 3; k++) image.p[i + k] = Math.round(image.p[i + k] * light[k]); return pack(image); };
/** The barrel leans away from the blow, comes back and trembles. Its rows slide and its columns rise, whole pixels at a time: turned, its edges would blur. */
const HIT = [[5, 3, 1], [4, 2, 2], [1, 0, 3], [-2, 0, 3], [-1, 0, 3], [1, 0, 3], [0, 0, 3]];
if (wanted("barrel")) {
  const barrel = await raw(readFileSync(`${OUT}/barrel.png`)), M = 8; mkdirSync(`${OUT}/barrel`, { recursive: true });
  const leaning = (lean, rise, moved) => { const W = barrel.w + M * 2, H = barrel.h + 4, p = Buffer.alloc(W * H * 4); for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) { const x0 = X - M + moved, y = Y - 4 + Math.round(rise * Math.min(1, Math.max(0, x0 / barrel.w))), x = x0 + Math.round(lean * (barrel.h - 1 - y) / barrel.h), i = (y * barrel.w + x) * 4; if (x < 0 || y < 0 || x >= barrel.w || y >= barrel.h || !barrel.p[i + 3]) continue; p.set([0, 1, 2].map((k) => Math.round(barrel.p[i + k] * PIER_LIGHT[k])).concat(255), (Y * W + X) * 4); } return { p, w: W, h: H }; };
  await report("barrel/still", await pack(leaning(0, 0, 0))); for (const [i, [lean, rise, moved]] of HIT.entries()) await report(`barrel/hit-${i}`, await pack(leaning(lean, rise, moved)));
}
/** The fuse box from close by, in the colours of its room. The fuse goes under the lips of its two clips, which are cut out of the picture. */
if (wanted("fuse-box")) {
  const { data } = await draw("fuse-box", await withClips(await paintingOf("fuse-box", "v1")), 320, 180, 32); await report("fuse-box", data);
  const [l, t, r, b] = [Math.min(...LIPS.map((o) => o[0])), Math.min(...LIPS.map((o) => o[1])), Math.max(...LIPS.map((o) => o[2])), Math.max(...LIPS.map((o) => o[3]))], lips = await raw(await sharp(data).extract({ left: l, top: t, width: r - l, height: b - t }).png().toBuffer());
  for (let y = 0; y < lips.h; y++) for (let x = 0; x < lips.w; x++) if (!LIPS.some(([x0, y0, x1, y1]) => x + l >= x0 && x + l < x1 && y + t >= y0 && y + t < y1)) lips.p.fill(0, (y * lips.w + x) * 4, (y * lips.w + x) * 4 + 4);
  await report("fuse-clips", await dimmed(await pack(lips), BOX_LIGHT)); console.log("clips at", l, t);
  // The fuse, drawn row by row: brass caps with their light on top, glass with a glint, and its wire inside.
  const W0 = 56, H0 = 18, CAP = 13, shades = (list) => list.map((c) => c.match(/[0-9a-f]{2}/g).map((v) => parseInt(v, 16))), brass = shades(["#4a3420", "#7d5a2e", "#a97c40", "#d9b066", "#f0d39a"]), glass = shades(["#2c474d", "#5d8287", "#86abad", "#b4d0cf", "#e9f5f0"]), big = Buffer.alloc(W0 * H0 * 4);
  const ROWS = [1, 2, 3, 4, 3, 3, 2, 2, 2, 2, 2, 1, 1, 1, 1, 0, 0, 0], PANE = [0, 1, 2, 4, 3, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 0];
  for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) {
    const cap = x < CAP || x >= W0 - CAP, edge = Math.min(x, W0 - 1 - x); if (!cap && (y < 1 || y > H0 - 2)) continue; if (edge === 0 && (y === 0 || y === H0 - 1)) continue;
    let c = cap ? brass[edge === 0 ? Math.max(0, ROWS[y] - 1) : edge === CAP - 1 ? Math.max(0, ROWS[y] - 2) : edge === CAP - 3 ? Math.max(0, ROWS[y] - 1) : ROWS[y]] : glass[PANE[y - 1]];
    if (!cap && y === 9 + Math.round(Math.sin(x / 4.2))) c = brass[1]; if (!cap && y === 4 && (x < CAP + 3 || (x > CAP + 17 && x < CAP + 20))) c = glass[2]; big.set([...c, 255], (y * W0 + x) * 4);
  }
  await report("fuse-close", await dimmed(await pack({ p: big, w: W0, h: H0 }), BOX_LIGHT));
  // In the room, from far away: two caps and the glass.
  const small = [["#5d4a2c", "#b98a4a", "#8a6636"], ["#4d6f73", "#a9cfd0", "#6f9a9d"]].map((c) => c.map((h) => h.match(/[0-9a-f]{2}/g).map((v) => parseInt(v, 16)))), W = 11, H = 4, p = Buffer.alloc(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) p.set([...small[x < 3 || x > 7 ? 0 : 1][[2, 1, 2, 0][y]], 255], (y * W + x) * 4); await report("fuse-in", await pack({ p, w: W, h: H }));
}
if (wanted("props")) for (const [id, { model, size, angle, elevation, light = 100, thin }] of Object.entries(PROPS)) {
  await start(); await open(model === "fuse" ? fuse() : walk(`${models}/${model}`)); await style("Aventura");
  await slide("Dirección", angle); await slide("Elevación", elevation); await settled(() => choose("Lienzo", String(size))); await slide("Luz principal", light); await slide("Lo que hay que cubrir para pintar", thin ? .2 : .5);
  await page.getByRole("button", { name: "Encuadrar", exact: true }).click(); await page.waitForTimeout(500); await gameStyle(); await page.waitForTimeout(800); await report(id, await save("Este fotograma"));
}
/** A model without the pieces of a material: the ship comes on its own disc of water. */
function without(file, material) {
  const data = readFileSync(file), length = data.readUInt32LE(12), json = JSON.parse(data.subarray(20, 20 + length)), gone = json.materials.findIndex(({ name }) => name === material), empty = new Set();
  json.meshes.forEach((mesh, i) => { mesh.primitives = mesh.primitives.filter((p) => p.material !== gone); if (!mesh.primitives.length) { empty.add(i); mesh.primitives = [json.meshes.find((m) => m.primitives.length && m !== mesh).primitives[0]]; } }); for (const node of json.nodes) if (empty.has(node.mesh)) delete node.mesh;
  let text = Buffer.from(JSON.stringify(json)); text = Buffer.concat([text, Buffer.alloc((4 - text.length % 4) % 4, 32)]); const rest = data.subarray(20 + length), head = Buffer.alloc(20); data.copy(head, 0, 0, 20); head.writeUInt32LE(20 + text.length + rest.length, 8); head.writeUInt32LE(text.length, 12); return Buffer.concat([head, text, rest]);
}
if (wanted("ship")) {
  await start(); await open([{ name: "ship.glb", mimeType: "model/gltf-binary", buffer: without(`${models}/pirate_ship/pirate_ship.glb`, "Mat_Water") }]); await style("Aventura"); await gameStyle(); await choose("Recorte", "none"); await slide("Elevación", 3); await slide("Luz principal", 190); await slide("Relleno", 70); await slide("Lo que hay que cubrir para pintar", .3);
  const sea = await seaColours();
  for (const [name, { canvas, drowned, line, bob, height, side }] of Object.entries(SHIPS)) {
    await choose("Movimiento añadido", "none"); await choose("Fotogramas", "1"); await slide("Dirección", 0); await settled(() => choose("Lienzo", String(canvas))); await page.getByRole("button", { name: "Encuadrar", exact: true }).click(); await page.waitForTimeout(500);
    const strips = {}, sheet = async (angle) => { await settled(() => slide("Dirección", angle)); await page.waitForTimeout(500); return save("Hoja PNG"); };
    await choose("Movimiento añadido", "sway"); await choose("Fotogramas", String(SWAY.frames)); await slide("Cantidad", SWAY.amount); await page.waitForTimeout(500); strips.west = await sheet(WEST); if (name === "near") strips.east = await sheet(EAST);
    if (name === "near") { await choose("Movimiento añadido", "none"); await choose("Fotogramas", "1"); const turns = []; for (let i = 0; i < TURN_STEPS; i++) turns.push({ input: await sheet(Math.round(WEST + (EAST - WEST) * (i + 1) / (TURN_STEPS + 1))), left: i * canvas, top: 0 }); strips.turn = await sharp({ create: { width: canvas * TURN_STEPS, height: canvas, channels: 4, background: "#0000" } }).composite(turns).png().toBuffer(); }
    // The same box for all of them, so that the hull stays where it is while it turns.
    let l = canvas, t = canvas, rgt = 0, b = 0; for (const data of Object.values(strips)) { const { p, w, h } = await raw(data); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (p[(y * w + x) * 4 + 3]) { l = Math.min(l, x % canvas); rgt = Math.max(rgt, x % canvas + 1); t = Math.min(t, y); b = Math.max(b, y + 1); } }
    const half = Math.max(canvas / 2 - l, rgt - canvas / 2), box = { left: canvas / 2 - half, top: t, width: half * 2, height: b - t - drowned };
    for (const [way, data] of Object.entries(strips)) { const { width } = await sharp(data).metadata(); for (let i = 0; i < width / canvas; i++) {
      // She goes down and comes up with the swell, behind the water.
      const turn = i / SWAY.frames, hull = await raw(await sharp(data).extract({ ...box, left: i * canvas + box.left }).png().toBuffer()); await report(`ship/${name}-${way}-${i}`, await pack(inWater(hull, { side, down: Math.round(bob * (1 - Math.cos(turn * Math.PI * 2)) / 2), line: hull.h - line, height, turn, ...sea })));
    } }
    console.log("ship", name, box.width + side * 2, box.height);
  }
}
if (wanted("robot")) {
  await start(); await settled(() => choose("Modelos de prueba", "robot")); await page.waitForTimeout(800); await page.locator("aside details").evaluateAll((all) => all.forEach((d) => { d.open = true; }));
  await choose("Direcciones", "4"); await page.waitForTimeout(500); await choose("Lienzo", String(ROBOT_VIEW.size)); await slide("Encuadre", ROBOT_VIEW.span); await slide("Altura del centro", ROBOT_VIEW.targetY); await slide("Elevación", ROBOT_VIEW.elevation); await slide("Líneas interiores", 20); await gameStyle();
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
