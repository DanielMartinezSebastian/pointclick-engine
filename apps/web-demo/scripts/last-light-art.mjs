// The art of `/demos/last-light`, made by the lab `/lab/pixel-character`: painted backgrounds and 3D models go in, exact pixels come out. The same input always gives the
// same files. It drives the page as a person would, so it needs a server.
// Use: node apps/web-demo/scripts/last-light-art.mjs <url> <folder with the models> [layers|lever|rocks|props|painted|barrel|can|doorway|doors|lens|fuse-box|ship|lighthouse|radio|coast|optic|robot...]
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";
import { coast } from "./last-light-coast.mjs";
import { cage, optic } from "./last-light-optic.mjs";
import { inWater, mist } from "./last-light-water.mjs";
import { LEANS, LEVER_BOX, LIPS, SWINGS, swung, withClips, withLever } from "./last-light-parts.mjs";
import { RIM, turned } from "./last-light-wheel.mjs";
import { unzipSync } from "three/examples/jsm/libs/fflate.module.js";

const [url = "http://localhost:3000", models = "C:/COMPARTIDO/lab-models/last-light", ...only] = process.argv.slice(2), wanted = (what) => !only.length || only.includes(what);
const RAW = "apps/web-demo/assets-src/generated/raw/last-light", OUT = "apps/web-demo/public/assets/demos/last-light"; mkdirSync(`${OUT}/ship`, { recursive: true });
/** Which of the painted variants is used. */
const BACKGROUNDS = { pier: "v3", "engine-room": "v3", "lantern-room": "v3" };
/** Of a later edit, only the piece that was asked for, in parts of the picture: the rest stays as it was. */
const EDITED = { "engine-room": [{ x: .795, y: 0, w: .205, h: .83 }], "lantern-room": [{ from: "lantern-room-hatch/v2", x: 0, y: .585, w: .27, h: .33 }] };
/** What the edits go over, if it is not the first painting: in this one, the great lens has given way to the pedestal of a lamp that turns. */
const BASE = { "lantern-room": "lantern-room-open/v1" };
/** `size` is the canvas: the drawing measures some six pixels less on its longest side. */
const PROPS = {
  crate: { model: "wooden_crate_01", size: 48, angle: 25, elevation: 20 }, barrel: { model: "wine_barrel_01", size: 48, angle: 0, elevation: 12 },
  oil: { model: "small_oil_can_01", size: 24, angle: 300, elevation: 10, light: 160, thin: true }, "oil-item": { model: "small_oil_can_01", size: 48, angle: 300, elevation: 10, light: 160 },
  lamp: { model: "hanging_industrial_lamp", size: 48, angle: 0, elevation: 0, light: 120, thin: true },
  "fuse-item": { model: "fuse", size: 48, angle: 35, elevation: 25 },
};
/**
 * The ship: it rides the waves heading for the rocks, turns, and rides them on its way out. `canvas` fits it seen from the side; the water comes up to `line` rows from its keel, and
 * she goes `bob` rows down in it. `night`: how much of her colours is left out there, and how much of the haze gets in. Each strip has
 * its frames side by side, all of them cut the same.
 */
const SHIPS = { near: { canvas: 128, drowned: 0, line: 6, bob: 2, height: 1.6, side: 9, night: [.5, .07] }, far: { canvas: 48, drowned: 0, line: 3, bob: 1, height: 1, side: 4, night: [.60, .30] } }, WEST = 315, EAST = 225, TURN_STEPS = 9, SWAY = { frames: 8, amount: 10 };
/** From one spoke of the flywheel to the next. */
const WHEEL_FRAMES = 6;
const WAYS = ["north", "south", "west", "east"];
/** What the robot does in the game, in which directions and with how many frames. */
const ROBOT = { idle: [WAYS, 8], walking: [WAYS, 8], running: [["west", "east"], 8], walkjump: [["west", "east"], 8], punch: [["north", "west"], 8], sitting: [["south"], 8], standing: [["south"], 8], wave: [["south", "east"], 8], yes: [["south"], 8], no: [["south"], 8], thumbsup: [["south"], 8], jump: [["south"], 8], dance: [["south"], 16] };
/** So that the robot measures 46 pixels, with room for its jumps. */
/** Rows under his feet that his body takes on the ground. */
const LYING_FOOT = 12;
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
const fitted = (file) => sharp(file).resize(1600, 900, { fit: "cover" }).png().toBuffer();
async function paintingOf(id, variant) {
  const edits = variant === "v3" && EDITED[id]; if (!edits) return fitted(`${RAW}/${id}/${variant}.png`);
  const parts = await Promise.all(edits.map(async ({ from = `${id}/${variant}`, x, y, w, h }) => { const box = { left: Math.round(x * 1600), top: Math.round(y * 900), width: Math.round(w * 1600), height: Math.round(h * 900) }; return { input: await sharp(await fitted(`${RAW}/${from}.png`)).extract(box).png().toBuffer(), left: box.left, top: box.top }; }));
  return sharp(await fitted(`${RAW}/${BASE[id] ?? `${id}/v1`}.png`)).composite(parts).png().toBuffer();
}
const openPicture = (id, buffer) => open([{ name: `${id}.png`, mimeType: "image/png", buffer }]);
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
async function gameStyle(/** Colours of its own that a drawing needs, and the rooms do not have. */ own = []) {
  // Of colours that can hardly be told apart, one is enough: the lab takes 64 at most.
  const all = await coloursOf(["pier", "engine-room", "lantern-room"]), rgb = (c) => c.match(/[0-9a-f]{2}/g).map((h) => parseInt(h, 16)); let chosen = []; for (let apart = 6; ; apart += 2) { chosen = []; for (const c of all) if (chosen.every((o) => Math.hypot(...rgb(o).map((v, k) => v - rgb(c)[k])) > apart)) chosen.push(c); if (chosen.length + own.length <= 64) break; } chosen.push(...own);
  await page.getByLabel("Colores HEX").fill(chosen.join(" ")); await settled(() => page.getByRole("button", { name: "Usar estos" }).click()); await choose("Contorno", "none"); await page.waitForTimeout(500);
}

/** The relief of a painting, from its own tones: what is paler stands out. For the light to have something to hold on to; it does not have to be true. */
function reliefOf({ p, w, h }, strength = 3.2) {
  const tone = (x, y) => { const i = (Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4; return (p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11) / 255; }, out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = [(tone(x - 1, y) - tone(x + 1, y)) * strength, (tone(x, y + 1) - tone(x, y - 1)) * strength, 1], long = Math.hypot(...n); out.set([...n.map((v) => Math.round((v / long * .5 + .5) * 255)), 255], (y * w + x) * 4); }
  return { p: out, w, h };
}
/** Takes away what is left alone in a hole, of a few pixels. */
function withoutCrumbs(image, most = 12) {
  const { p, w, h } = image, seen = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || !p[i * 4 + 3]) continue; const piece = [i]; seen[i] = 1;
    for (const at of piece) for (const next of [at % w ? at - 1 : -1, (at + 1) % w ? at + 1 : -1, at - w, at + w]) if (next >= 0 && next < w * h && !seen[next] && p[next * 4 + 3]) { seen[next] = 1; piece.push(next); }
    if (piece.length <= most) for (const at of piece) p.fill(0, at * 4, at * 4 + 4);
  }
  return image;
}
/** The lantern room without the handle of its telegraph, and the handle apart in each of its positions: only the pixels in which it is another picture. */
async function lanternRoom() {
  const [w, h] = [352, 198], painting = await paintingOf("lantern-room", BACKGROUNDS["lantern-room"]), cut = await raw(await cutOut(await fitted(`${RAW}/lantern-front-open/v1.png`))), seen = await raw(painting);
  // Around the dial, what is glass is told by its colour: the holes were cut when something else stood there.
  for (let y = 410; y < 528; y++) for (let x = 990; x < 1225; x++) { const i = (y * cut.w + x) * 4, [red, green, blue] = seen.p.subarray(i, i + 3), sea = blue > red + 18 && blue > green + 4 && green < 130; cut.p[i + 3] = sea ? 0 : 255; }
  const base = { painting, holes: await pack(cut) }, handle = await cutOut(await sharp(`${RAW}/telegraph-handle/v1.png`).resize(760, 760).png().toBuffer());
  const over = ({ painting: picture, holes }) => sharp(picture).ensureAlpha().composite([{ input: holes, blend: "dest-in" }]).png().toBuffer(), { data, colours } = await drawCut("lantern-room", await over(base), w, h, 32), still = withoutCrumbs(await raw(data)); await report("lantern-room", await pack(still)); await report("lantern-room-normal", await pack(reliefOf(still)));
  const k = w / 1600, box = { left: Math.floor(LEVER_BOX.x0 * k), top: Math.floor(LEVER_BOX.y0 * k), width: Math.ceil((LEVER_BOX.x1 - LEVER_BOX.x0) * k), height: Math.ceil((LEVER_BOX.y1 - LEVER_BOX.y0) * k) }; mkdirSync(`${OUT}/lever`, { recursive: true });
  for (const [i, lean] of LEANS.entries()) {
    const image = await raw((await drawCut("lantern-room", await over(await withLever(base, handle, lean)), w, h, colours)).data); for (let p = 0; p < image.p.length; p += 4) if (!image.p[p + 3] || (still.p[p + 3] && [0, 1, 2].every((c) => image.p[p + c] === still.p[p + c]))) image.p.fill(0, p, p + 4);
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
  await near("near-lantern", [{ piece: inside[3], x: 322, y: 190, width: 92, flip: true }]);
}
/** The crests of the sea and their shadow. */
/** The two tones of the moon on the sea, as they are seen in its path (`Moonlight`). */
const seaColours = () => ({ crest: [128, 156, 164], under: [72, 101, 116] });
const TURNS = 8;
/** Rocks with the sea at their feet: darker than the sky behind them, and with the water going up and down over them. */
if (wanted("rocks")) {
  const sea = seaColours(), found = await pieces("sea-rocks"), tone = (hex) => hex.match(/[0-9a-f]{2}/g).map((v) => parseInt(v, 16));
  await report("mist-far", await pack(mist(896, 36, { thick: .3, colour: tone("#2c5a6b") }))); await report("mist-near", await pack(mist(896, 40, { thick: .34, colour: tone("#4a7a8a"), seed: .31 }))); await report("mist-pier", await pack(mist(896, 58, { thick: .34, colour: tone("#5b8c9a"), seed: .62 }))); mkdirSync(`${OUT}/rocks`, { recursive: true });
  for (const [n, width, side] of [[0, 84, 8], [1, 62, 6], [2, 46, 5]]) {
    const piece = found[n % found.length], h = Math.ceil(width * piece.height / piece.width) + 1, { data } = await drawCut(`rocks-${n}`, await compose(128, 72, [{ piece, x: 1, y: 71 - h, width }]), 128, 72, 8, "#0a1620"), rock = await raw(await sharp(data).trim({ background: "#0000", threshold: 1 }).png().toBuffer());
    // The painted foam was a ruled line: what is left of it is rock, as dark as the rest.
    const dark = [8, 18, 28]; for (let i = 0; i < rock.p.length; i += 4) if (rock.p[i + 3]) { const foam = rock.p[i] > 110, c = [0, 1, 2].map((k) => foam ? dark[k] : rock.p[i + k] * .62); rock.p.set(c, i); }
    for (let i = 0; i < TURNS; i++) await report(`rocks/${n}-${i}`, await pack(inWater(rock, { side, line: rock.h - 6, height: 1.4, turn: i / TURNS, ...sea })));
  }
}
/** The engine room is painted with the night coming in by its door, on the wall and on the floor. This is what covers that light when it is shut: the same stones, without it. */
if (wanted("shut") || wanted("layers")) {
  const room = await raw(readFileSync(`${OUT}/engine-room.png`)), p = Buffer.alloc(room.p.length), LIT = [[0, 20, 150, 95], [0, 150, 100, 182], [285, 104, 324, 127]];
  for (const [x0, y0, x1, y1] of LIT) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const i = (y * room.w + x) * 4, [r, g, b, a] = room.p.subarray(i, i + 4); if (!a || b < r + 20 || g < 135) continue;
    p.set([...(g > 155 ? [101, 115, 111] : [88, 108, 107]), 255], i);
  }
  await report("engine-room-shut", await pack({ p, w: room.w, h: room.h }));
}
/** The moon of the sky, with a clean edge: a pixel is moon or it is night, and never something dark in between. In pixels of the sky. The rooms have the night without it (`night.png`): there the moon is drawn by `MoonGlow`. */
const DISC = { x: 71.5, y: 33, radius: 27.4 };
if (wanted("moon") || wanted("layers")) {
  const sky = await raw(readFileSync(`${OUT}/sky.png`)), centre = (Math.floor(DISC.y) * sky.w + Math.floor(DISC.x)) * 4, pale = [...sky.p.subarray(centre, centre + 3)], night = [...sky.p.subarray(0, 3)];
  for (let y = 0; y < 80; y++) for (let x = 0; x < 120; x++) {
    const i = (y * sky.w + x) * 4, far = Math.hypot(x + 0.5 - DISC.x, y + 0.5 - DISC.y);
    if (far < DISC.radius) sky.p.set(pale, i); else if (far < DISC.radius + 5 && sky.p[i] > 10) sky.p.set(night, i);
  }
  await report("sky", await pack(sky));
  for (let y = 0; y < 90; y++) for (let x = 0; x < 160; x++) sky.p.set(night, (y * sky.w + x) * 4); await report("night", await pack(sky));
}
/** The two that close the corners of the title, close to the camera: larger, darker and out of the water. */
if (wanted("title-rocks")) {
  const found = await pieces("sea-rocks"); mkdirSync(`${OUT}/title`, { recursive: true });
  for (const [n, piece, width] of [[0, found[1], 270], [1, found[0], 230]]) {
    const h = Math.ceil(width * piece.height / piece.width) + 1, { data } = await drawCut(`title-rock-${n}`, await compose(320, 180, [{ piece, x: 1, y: 179 - h, width }]), 320, 180, 8, "#0a1620"), rock = await raw(await sharp(data).trim({ background: "#0000", threshold: 1 }).png().toBuffer());
    for (let i = 0; i < rock.p.length; i += 4) if (rock.p[i + 3]) { const foam = rock.p[i] > 110, c = [0, 1, 2].map((k) => (foam ? [8, 18, 28][k] : rock.p[i + k]) * (foam ? .8 : .5)); rock.p.set(c, i); }
    await report(`title/rock-${n}`, await pack(rock));
  }
}
/** What the light of a room leaves of each channel. A plane gets it from the engine, and a drawing that moves does not: it carries it painted. The colour of its ambient light by its strength, taken to the scale of the pictures. */
const PIER_LIGHT = [0.715, 0.752, 0.812], BOX_LIGHT = [0.515, 0.55, 0.598], dimmed = async (data, light) => { const image = await raw(data); for (let i = 0; i < image.p.length; i += 4) for (let k = 0; k < 3; k++) image.p[i + k] = Math.round(image.p[i + k] * light[k]); return pack(image); };
/** Where a painting ends, some of its pixels come out almost black: they take the colour of whoever is next to them, so that nothing has an outline. */
async function withoutSpecks(data) {
  const image = await raw(data), was = Buffer.from(image.p), at = (x, y) => (x < 0 || y < 0 || x >= image.w || y >= image.h ? -1 : (y * image.w + x) * 4), dark = (i) => was[i] + was[i + 1] + was[i + 2] < 120;
  for (let y = 0; y < image.h; y++) for (let x = 0; x < image.w; x++) {
    const i = at(x, y), around = [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dy]) => at(x + dx, y + dy)); if (!was[i + 3] || !dark(i) || !around.slice(0, 4).some((n) => n < 0 || !was[n + 3])) continue;
    const next = around.find((n) => n >= 0 && was[n + 3] && !dark(n)); if (next !== undefined) was.copy(image.p, i, next, next + 4);
  }
  return pack(image);
}
/** Furniture painted for its room, in the colours of that room: [width of the canvas, its height, width of the thing, room]. */
const PAINTED = { stool: [32, 32, 27, "engine-room"], bell: [32, 32, 16, "lantern-room"] };
if (wanted("painted")) for (const [id, [w, h, width, room]] of Object.entries(PAINTED)) {
  const [piece] = await pieces(id), tall = Math.round(width * piece.height / piece.width), own = (await coloursOf([room])).slice(0, 60).join(" ");
  const { data } = await drawCut(id, await compose(w, h, [{ piece, x: (w - width) / 2, y: h - 1 - tall, width }]), w, h, own, "#241a1a"); await report(id, await sharp(await withoutSpecks(data)).trim({ background: "#0000", threshold: 1 }).png().toBuffer());
}
/**
 * The front of the railing of the hatch, that whoever comes up walks behind: it is made of the pixels of its back, so that it is the same piece. The handrail is born on the post that
 * the painting has at the left, on the front edge, and that post is also the one in the middle and the one at the end. In pixels of the room.
 */
const RAIL = { left: 17, top: 137, width: 60, height: 29, from: [22, 131], post: { x: 15, y: 147, width: 5, height: 16 }, posts: [44, 71] };
if (wanted("hatch-rail") || wanted("layers")) {
  const room = await raw(readFileSync(`${OUT}/lantern-room.png`)), { left, top, width, height, from: [fx, fy], post, posts } = RAIL, p = Buffer.alloc(width * height * 4);
  const put = (x, y, sx, sy) => { if (x >= left && x < left + width && y >= top && y < top + height) room.p.copy(p, ((y - top) * width + x - left) * 4, (sy * room.w + sx) * 4, (sy * room.w + sx) * 4 + 4); };
  const end = posts.at(-1) + post.width;
  // The handrail, four rows, round at its end; and the posts, from under it to the front edge.
  for (const at of posts) for (let y = top + 3; y < top + height; y++) for (let k = 0; k < post.width; k++) put(at + k, y, post.x + k, post.y + ((y - top) % post.height));
  for (let row = 0; row < 4; row++) for (let x = left; x < end - [2, 1, 0, 0][row]; x++) put(x, top + row, fx + ((x - left) % 22), fy + row);
  // Each post stands on a foot of the same metal as the edge.
  for (const at of posts) for (let k = -1; k <= post.width; k++) put(at + k, top + height - 1, 30, 167);
  await report("hatch-rail", await pack({ p, w: width, h: height }));
}
/** The barrel leans away from the blow, comes back and trembles. Its rows slide and its columns rise, whole pixels at a time: turned, its edges would blur. */
const HIT = [[5, 3, 1], [4, 2, 2], [1, 0, 3], [-2, 0, 3], [-1, 0, 3], [1, 0, 3], [0, 0, 3]];
if (wanted("barrel")) {
  const barrel = await raw(readFileSync(`${OUT}/barrel.png`)), M = 8; mkdirSync(`${OUT}/barrel`, { recursive: true });
  const leaning = (lean, rise, moved) => { const W = barrel.w + M * 2, H = barrel.h + 4, p = Buffer.alloc(W * H * 4); for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) { const x0 = X - M + moved, y = Y - 4 + Math.round(rise * Math.min(1, Math.max(0, x0 / barrel.w))), x = x0 + Math.round(lean * (barrel.h - 1 - y) / barrel.h), i = (y * barrel.w + x) * 4; if (x < 0 || y < 0 || x >= barrel.w || y >= barrel.h || !barrel.p[i + 3]) continue; p.set([0, 1, 2].map((k) => Math.round(barrel.p[i + k] * PIER_LIGHT[k])).concat(255), (Y * W + X) * 4); } return { p, w: W, h: H }; };
  await report("barrel/still", await pack(leaning(0, 0, 0))); for (const [i, [lean, rise, moved]] of HIT.entries()) await report(`barrel/hit-${i}`, await pack(leaning(lean, rise, moved)));
}
/** How he comes and goes: up out of the hatch, up the spiral stairs, and through the iron door, that opens. All of it from drawings already made. */
if (wanted("doors")) {
  // Up out of the hatch: he rises behind its front edge, at the row 165 of the room, and climbs its treads to the right, to where he will be standing. [x, y] of his feet.
  const OUT_AT = [86, 150], EDGE = 165, WAY = [[36, 212], [37, 200], [38, 188], [40, 176], [42, 168], [46, 160], [50, 160], [54, 156], [58, 156], [62, 152], [66, 152], [70, 149], [74, 149], [78, 148], [82, 149], [86, 150]], CW = 176, CH = 92;
  for (const [i, [x, y]] of WAY.entries()) for (const [suffix, empty] of [["", "#0000"], ["_normal", "#8080ff"]]) {
    const file = `${OUT}/robot/walking-east-${i % 8}${suffix}.png`, { width: w, height: h } = await sharp(file).metadata(), top = CH - (EDGE - y) - (h - 3), shown = Math.min(h, CH - top), base = sharp({ create: { width: CW, height: CH, channels: 4, background: empty } });
    await (shown > 0 ? base.composite([{ input: await sharp(file).extract({ left: 0, top: 0, width: w, height: shown }).png().toBuffer(), left: CW / 2 + x - OUT_AT[0] - w / 2, top }]) : base).png({ compressionLevel: 9 }).toFile(`${OUT}/robot/climbout-east-${i}${suffix}.png`);
  }
  // And down again, to sleep: the same way back, looking where he goes.
  for (const [i, [x, y]] of [...WAY].reverse().entries()) for (const [suffix, empty] of [["", "#0000"], ["_normal", "#8080ff"]]) {
    const file = `${OUT}/robot/walking-west-${i % 8}${suffix}.png`, { width: w, height: h } = await sharp(file).metadata(), top = CH - (EDGE - y) - (h - 3), shown = Math.min(h, CH - top), base = sharp({ create: { width: CW, height: CH, channels: 4, background: empty } });
    await (shown > 0 ? base.composite([{ input: await sharp(file).extract({ left: 0, top: 0, width: w, height: shown }).png().toBuffer(), left: CW / 2 + x - OUT_AT[0] - w / 2, top }]) : base).png({ compressionLevel: 9 }).toFile(`${OUT}/robot/climbdown-west-${i}${suffix}.png`);
  }
  // The leap over the gap: off the ground from its very first drawing, along a quick arc, and at the end he bends his legs. [drawing of the model's jump, how high].
  const LEAP = [[3, 4], [3, 9], [4, 12], [4, 14], [4, 13], [4, 10], [5, 6], [5, 2], [1, 0], [1, 0], [0, 0]];
  for (const way of ["west", "east"]) for (const [i, [from, up]] of LEAP.entries()) for (const [suffix, empty] of [["", "#0000"], ["_normal", "#8080ff"]]) {
    const file = `${OUT}/robot/walkjump-${way}-${from}${suffix}.png`, { width: w, height: h } = await sharp(file).metadata();
    await sharp({ create: { width: w, height: h + 18, channels: 4, background: empty } }).composite([{ input: file, left: 0, top: 18 - up }]).png({ compressionLevel: 9 }).toFile(`${OUT}/robot/leap-${way}-${i}${suffix}.png`);
  }
  // Up the spiral stairs: a tread at a time, to the right and up, in a canvas with room for all of it and his feet still on its lower edge at the start.
  const TREADS = [[0, 0], [9, 9], [17, 21], [23, 33], [28, 45]], UP = 16; for (let i = 0; i < UP; i++) for (const [suffix, empty] of [["", "#0000"], ["_normal", "#8080ff"]]) {
    const file = `${OUT}/robot/walking-east-${i % 8}${suffix}.png`, { width: w, height: h } = await sharp(file).metadata(), W = w + 60, H = h + 48, at = i / (UP - 1) * (TREADS.length - 1), n = Math.min(TREADS.length - 2, Math.floor(at)), t = at - n, [x0, y0] = TREADS[n], [x1, y1] = TREADS[n + 1];
    // The leg goes up first, and the body follows.
    const dx = Math.round(x0 + (x1 - x0) * t), dy = Math.round(y0 + (y1 - y0) * Math.min(1, t * 1.8)); await sharp({ create: { width: W, height: H, channels: 4, background: empty } }).composite([{ input: file, left: (W - w) / 2 + dx, top: H - h - dy }]).png({ compressionLevel: 9 }).toFile(`${OUT}/robot/climbup-east-${i}${suffix}.png`);
  }
  // Through it, the engine room as it is from the doorstep: its window, with the moon coming in, the table and the floor, almost in the dark.
  const IN = { left: 812, top: 118, width: 392, height: 784 }, looked = await sharp(await sharp(await paintingOf("engine-room", BACKGROUNDS["engine-room"])).extract({ ...IN, height: Math.min(IN.height, 900 - IN.top) }).png().toBuffer()).resize(384, 768, { fit: "fill" }).modulate({ brightness: .46, saturation: .8 })
    .composite([{ input: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="384" height="768"><path d="M262 214L396 214L262 640L60 640Z" fill="#9cc7dc" opacity=".20"/><path d="M296 214L364 214L214 640L110 640Z" fill="#bfe0ee" opacity=".22"/><ellipse cx="160" cy="642" rx="104" ry="24" fill="#a9d3e4" opacity=".34"/><circle cx="329" cy="190" r="74" fill="#9cc7dc" opacity=".30"/></svg>') }]).png().toBuffer();
  const inside = await raw((await draw("inside", looked, 48, 96, 16)).data), within = (x, y) => [...inside.p.subarray((Math.min(95, Math.max(0, y - 52)) * 48 + Math.min(47, Math.max(0, x - 315))) * 4, (Math.min(95, Math.max(0, y - 52)) * 48 + Math.min(47, Math.max(0, x - 315))) * 4 + 3)];
  // The iron door swings inwards on the hinges of its right side: the leaf gets narrower, darker and, at its free edge, shorter.
  const pier = await raw(readFileSync(`${OUT}/pier.png`)), box = { left: 312, top: 58, width: 56, height: 90 }, seen = new Set(), queue = [[340, 100]], colour = (h) => h.match(/[0-9a-f]{2}/g).map((v) => parseInt(v, 16)), HINGE = 361, LEAF = 44, MIDDLE = 104; mkdirSync(`${OUT}/door`, { recursive: true });
  while (queue.length) { const [x, y] = queue.pop(), key = y * 1000 + x; if (seen.has(key) || x < box.left || y < box.top || x >= box.left + box.width || y > 145) continue; const i = (y * pier.w + x) * 4; if (.3 * pier.p[i] + .59 * pier.p[i + 1] + .11 * pier.p[i + 2] > 104) continue; seen.add(key); queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
  for (const [n, turn] of [18, 38, 57, 72, 82].entries()) {
    const c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180), open = Buffer.alloc(box.width * box.height * 4);
    for (const key of seen) {
      const x = key % 1000, y = Math.floor(key / 1000), rim = [[1, 0], [-1, 0], [0, -1]].some(([u, v]) => !seen.has((y + v) * 1000 + x + u)), u = (HINGE - x) / (LEAF * c), sx = Math.round(HINGE - u * LEAF), sy = Math.round(MIDDLE + (y - MIDDLE) / (1 - .13 * s * Math.min(1, Math.max(0, u)))), from = (sy * pier.w + sx) * 4;
      const leaf = u <= 1 && (x > HINGE || (seen.has(sy * 1000 + sx) && sx > box.left + 5)), edge = u > 1 && u <= 1 + 2 / (LEAF * c) && Math.abs(y - MIDDLE) < 41;
      const tone = x > HINGE ? [...pier.p.subarray((y * pier.w + x) * 4, (y * pier.w + x) * 4 + 3)] : leaf ? [...pier.p.subarray(from, from + 3)].map((v) => Math.round(v * (.5 + .5 * c))) : rim ? colour("#120d10") : edge ? colour("#1c1213") : within(x, y); open.set([...tone, 255], ((y - box.top) * box.width + x - box.left) * 4);
    }
    await report(`door/${n + 1}`, await pack({ p: open, w: box.width, h: box.height }));
  }
}
/** The brass of the great lens, apart from its glass: the lamp burns behind it. The glass is blue and the frame is not. */
/** What is seen through the door of the engine room: the pier that goes away, without its sky or its sea, that are those of the scene. */
if (wanted("doorway")) {
  const w = 96, h = 128, cut = await cutOut(await sharp(`${RAW}/doorway/v1.png`).resize(w * 8, h * 8, { fit: "cover", position: "south" }).png().toBuffer());
  // In the colours of the pier itself: it is the same wood.
  await report("doorway", (await drawCut("doorway", await sharp(cut).modulate({ saturation: .62, brightness: .92 }).png().toBuffer(), w, h, (await coloursOf(["pier"])).slice(0, 40).join(" "), "#160f12")).data);
}
/** The oil can falls off the barrel, turns in the air, hits the deck twice and rocks until it stands. [x, y] of its middle in the room, and how much it has turned. */
const FALL = [[284, 110, 0], [282, 102, -35], [279, 97, -80], [276, 96, -130], [273, 100, -185], [271, 110, -235], [269, 124, -290], [268, 141, -335], [267, 156, -382], [266, 150, -430], [265, 146, -480], [264, 147, -530], [263, 153, -590], [262, 157, -632], [262, 154, -672], [262, 153, -700], [262, 153, -737], [262, 153, -708], [262, 153, -726], [262, 153, -717], [262, 153, -720]];
if (wanted("can")) {
  const { model, angle, elevation, light } = PROPS.oil, SIDE = 23, /** Its height as it leaves the barrel and as it lands: that of the can on the deck, which is drawn with thicker lines. */ TALL = [16.2, 17.4], SMALLEST = TALL[0]; await start(); await open(walk(`${models}/${model}`)); await style("Aventura"); await slide("Dirección", angle); await slide("Elevación", elevation); await settled(() => choose("Lienzo", "448")); await slide("Luz principal", light); await page.getByRole("button", { name: "Encuadrar", exact: true }).click(); await page.waitForTimeout(500); await gameStyle(); await page.waitForTimeout(1500);
  // Drawn large once, turned, and taken to its size: its colours are those of the can that stays on the deck.
  const large = await save("Este fotograma"), { width, height } = await sharp(large).metadata(), room = Math.ceil(height * SIDE / SMALLEST), padded = await sharp({ create: { width: room, height: room, channels: 4, background: "#0000" } }).composite([{ input: large, left: (room - width) >> 1, top: (room - height) >> 1 }]).png().toBuffer();
  const colours = (await coloursOf(["oil"])).map((c) => c.match(/[0-9a-f]{2}/g).map((v) => parseInt(v, 16))); mkdirSync(`${OUT}/can`, { recursive: true });
  for (const [i, [, , turn]] of FALL.entries()) {
    const big = await sharp(padded).rotate(turn, { background: "#0000" }).png().toBuffer(), side = (await sharp(big).metadata()).width, seen = Math.round(room * SMALLEST / (TALL[0] + (TALL[1] - TALL[0]) * Math.min(1, i / 13))), off = (side - seen) >> 1, small = await raw(await sharp(await sharp(big).extract({ left: off, top: off, width: seen, height: seen }).png().toBuffer()).resize(SIDE, SIDE, { kernel: "cubic" }).png().toBuffer());
    for (let p = 0; p < small.p.length; p += 4) { if (small.p[p + 3] < 112) { small.p.fill(0, p, p + 4); continue; } const near = colours.reduce((best, c) => { const d = Math.hypot(...c.map((v, k) => v - small.p[p + k])); return d < best.d ? { d, c } : best; }, { d: Infinity }).c; small.p.set([...near, 255], p); }
    // The last one is the can that stays there, in its place.
    await report(`can/${i}`, await dimmed(i < FALL.length - 1 ? await pack(small) : await sharp({ create: { width: SIDE, height: SIDE, channels: 4, background: "#0000" } }).composite([{ input: `${OUT}/oil.png`, left: 7, top: 4 }]).png().toBuffer(), PIER_LIGHT));
  }
  console.log("can at", JSON.stringify(FALL.map(([x, y]) => [x - 11, y - 11])));
}
/** An edit of a picture may come a little lighter: with the tone of the first one, measured on a piece where nothing has changed. */
async function toned(edit, first, piece) {
  const mean = async (image) => { const { channels } = await sharp(await sharp(image).removeAlpha().extract(piece).png().toBuffer()).stats(); return channels.map((c) => c.mean); }, [now, wanted] = [await mean(edit), await mean(first)], ratio = wanted.map((v, k) => v / now[k]); console.log("tone", ratio.map((v) => v.toFixed(3)).join(" "));
  return sharp(edit).removeAlpha().linear(ratio, [0, 0, 0]).png().toBuffer();
}
/** The fuse box from close by, in the colours of its room. The fuse goes under the lips of its two clips, which are cut out of the picture. */
if (wanted("fuse-box")) {
  const painted = await withClips(await paintingOf("fuse-box", "v1")), edit = await paintingOf("fuse-box-closed", "v1"), LID = { left: 374, top: 16, width: 772, height: 792 },
    // Only the wall needs its tone: on the flat iron of the door it would leave it between two colours, in speckles.
    shut = await sharp(await toned(edit, painted, { left: 20, top: 230, width: 330, height: 640 })).composite([{ input: await sharp(edit).extract(LID).png().toBuffer(), left: LID.left, top: LID.top }]).png().toBuffer(), { data, colours } = await draw("fuse-box", painted, 320, 180, 32), still = await raw(data); await report("fuse-box", data); mkdirSync(`${OUT}/box`, { recursive: true });
  /** Only what is not as in another picture. */
  const apart = async (image, other) => { const one = await raw(image); for (let p = 0; p < one.p.length; p += 4) if ([0, 1, 2].every((k) => one.p[p + k] === other.p[p + k])) one.p.fill(0, p, p + 4); return pack(one); };
  for (const [i, picture] of [shut, ...await Promise.all(SWINGS.map((angle) => swung(painted, shut, angle)))].entries()) await report(`box/${i}`, await apart((await draw(`box-${i}`, picture, 320, 180, colours)).data, still));
  // The same box in the room, closed: a piece of its painting, where it was cut from.
  const hall = await sharp(`${RAW}/engine-room/v1.png`).png().toBuffer(), piece = { left: Math.round(1672 * .5), top: Math.round(941 * .27), width: Math.round(1672 * .16), height: Math.round(941 * .3) }, k = piece.width / 900, inner = { left: 138, top: 232, width: 680, height: 690 },
    // Down to the foot of the box, and where the open door left its shadow: the cable and its own shadow stay as they were.
    SHUT = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="680" height="690"><path d="M0 0H680V690H440V566H0Z"/></svg>');
  const before = await sharp(await sharp(hall).extract(piece).png().toBuffer()).resize(900, 947, { fit: "fill" }).png().toBuffer(), after = await sharp(`${RAW}/fuse-box-closed/room.png`).resize(900, 947, { fit: "fill" }).png().toBuffer(), patch = await sharp(await sharp(await toned(after, before, { left: 330, top: 30, width: 400, height: 190 })).extract(inner).ensureAlpha().composite([{ input: SHUT, blend: "dest-in" }]).png().toBuffer()).resize(Math.round(inner.width * k), Math.round(inner.height * k)).png().toBuffer(), fit = (image) => sharp(image).resize(1600, 900, { fit: "cover" }).png().toBuffer(), own = (await coloursOf(["engine-room"])).slice(0, 48).join(" ");
  const asIs = await raw((await draw("room-open", await fit(hall), 384, 216, own)).data), closed = (await draw("room-closed", await fit(await sharp(hall).composite([{ input: patch, left: Math.round(piece.left + inner.left * k), top: Math.round(piece.top + inner.top * k) }]).png().toBuffer()), 384, 216, own)).data;
  await report("box/room", await sharp(await apart(closed, asIs)).extract({ left: 196, top: 68, width: 54, height: 58 }).png().toBuffer());
  const [l, t, r, b] = [Math.min(...LIPS.map((o) => o[0])), Math.min(...LIPS.map((o) => o[1])), Math.max(...LIPS.map((o) => o[2])), Math.max(...LIPS.map((o) => o[3]))], lips = await raw(await sharp(data).extract({ left: l, top: t, width: r - l, height: b - t }).png().toBuffer());
  for (let y = 0; y < lips.h; y++) for (let x = 0; x < lips.w; x++) if (!LIPS.some(([x0, y0, x1, y1]) => x + l >= x0 && x + l < x1 && y + t >= y0 && y + t < y1)) lips.p.fill(0, (y * lips.w + x) * 4, (y * lips.w + x) * 4 + 4);
  await report("clips-lit", await pack(lips)); await report("fuse-clips", await dimmed(await pack(lips), BOX_LIGHT)); console.log("clips at", l, t);
  // The fuse, drawn row by row: brass caps with their light on top, glass with a glint, and its wire inside.
  const W0 = 56, H0 = 18, CAP = 13, shades = (list) => list.map((c) => c.match(/[0-9a-f]{2}/g).map((v) => parseInt(v, 16))), brass = shades(["#4a3420", "#7d5a2e", "#a97c40", "#d9b066", "#f0d39a"]), glass = shades(["#2c474d", "#5d8287", "#86abad", "#b4d0cf", "#e9f5f0"]), big = Buffer.alloc(W0 * H0 * 4);
  const ROWS = [1, 2, 3, 4, 3, 3, 2, 2, 2, 2, 2, 1, 1, 1, 1, 0, 0, 0], PANE = [0, 1, 2, 4, 3, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 0];
  for (let y = 0; y < H0; y++) for (let x = 0; x < W0; x++) {
    const cap = x < CAP || x >= W0 - CAP, edge = Math.min(x, W0 - 1 - x); if (!cap && (y < 1 || y > H0 - 2)) continue; if (edge === 0 && (y === 0 || y === H0 - 1)) continue;
    let c = cap ? brass[edge === 0 ? Math.max(0, ROWS[y] - 1) : edge === CAP - 1 ? Math.max(0, ROWS[y] - 2) : edge === CAP - 3 ? Math.max(0, ROWS[y] - 1) : ROWS[y]] : glass[PANE[y - 1]];
    if (!cap && y === 9 + Math.round(Math.sin(x / 4.2))) c = brass[1]; if (!cap && y === 4 && (x < CAP + 3 || (x > CAP + 17 && x < CAP + 20))) c = glass[2]; big.set([...c, 255], (y * W0 + x) * 4);
  }
  await report("fuse-lit", await pack({ p: big, w: W0, h: H0 })); await report("fuse-close", await dimmed(await pack({ p: big, w: W0, h: H0 }), BOX_LIGHT));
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
  const sea = seaColours();
  for (const [name, { canvas, drowned, line, bob, height, side, night: [keep, haze] }] of Object.entries(SHIPS)) {
    await choose("Movimiento añadido", "none"); await choose("Fotogramas", "1"); await slide("Dirección", 0); await settled(() => choose("Lienzo", String(canvas))); await page.getByRole("button", { name: "Encuadrar", exact: true }).click(); await page.waitForTimeout(500);
    const strips = {}, sheet = async (angle) => { await settled(() => slide("Dirección", angle)); await page.waitForTimeout(500); return save("Hoja PNG"); };
    await choose("Movimiento añadido", "sway"); await choose("Fotogramas", String(SWAY.frames)); await slide("Cantidad", SWAY.amount); await page.waitForTimeout(500); strips.west = await sheet(WEST); if (name === "near") strips.east = await sheet(EAST);
    if (name === "near") { await choose("Movimiento añadido", "none"); await choose("Fotogramas", "1"); const turns = []; for (let i = 0; i < TURN_STEPS; i++) turns.push({ input: await sheet(Math.round(WEST + (EAST - WEST) * (i + 1) / (TURN_STEPS + 1))), left: i * canvas, top: 0 }); strips.turn = await sharp({ create: { width: canvas * TURN_STEPS, height: canvas, channels: 4, background: "#0000" } }).composite(turns).png().toBuffer(); }
    // The same box for all of them, so that the hull stays where it is while it turns.
    let l = canvas, t = canvas, rgt = 0, b = 0; for (const data of Object.values(strips)) { const { p, w, h } = await raw(data); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (p[(y * w + x) * 4 + 3]) { l = Math.min(l, x % canvas); rgt = Math.max(rgt, x % canvas + 1); t = Math.min(t, y); b = Math.max(b, y + 1); } }
    const half = Math.max(canvas / 2 - l, rgt - canvas / 2), box = { left: canvas / 2 - half, top: t, width: half * 2, height: b - t - drowned };
    for (const [way, data] of Object.entries(strips)) { const { width } = await sharp(data).metadata(); for (let i = 0; i < width / canvas; i++) {
      // She goes down and comes up with the swell, behind the water.
      const turn = i / SWAY.frames, hull = await raw(await sharp(data).extract({ ...box, left: i * canvas + box.left }).png().toBuffer()); for (let p = 0; p < hull.p.length; p += 4) for (let k = 0; k < 3; k++) hull.p[p + k] = Math.round((hull.p[p + k] * (1 - haze) + [27, 56, 74][k] * haze) * keep); await report(`ship/${name}-${way}-${i}`, await pack(inWater(hull, { side, down: Math.round(bob * (1 - Math.cos(turn * Math.PI * 2)) / 2), line: hull.h - line, height, turn, ...sea })));
    } }
    console.log("ship", name, box.width + side * 2, box.height);
  }
}
/**
 * The lighthouse on its rock, for the end: without the disc of water it comes on, cut where the sea comes up to, and as dark as the night leaves it, but for its windows.
 * `sunk`: the part of the drawing that is under the water.
 */
const LIGHTHOUSE = { canvas: 192, angle: 20, elevation: 6, sunk: .1, night: [.7, .1], /** Its rock is in the shade of the night, as blue as the sea around it. */ rock: [.42, .5], side: 9 };
if (wanted("lighthouse")) {
  const { canvas, angle, elevation, sunk, night, rock, side } = LIGHTHOUSE;
  await start(); await open([{ name: "lighthouse.glb", mimeType: "model/gltf-binary", buffer: without(`${models}/lighthouse/lighthouse.glb`, "Ocean_Water") }]); await style("Aventura"); await gameStyle(["#2a3a1e", "#3d4f26", "#566a32"]); await choose("Recorte", "none");
  await choose("Fotogramas", "1"); await slide("Dirección", angle); await slide("Elevación", elevation); await slide("Luz principal", 200); await slide("Relleno", 60); await slide("Lo que hay que cubrir para pintar", .4); await settled(() => choose("Lienzo", String(canvas)));
  await page.getByRole("button", { name: "Encuadrar", exact: true }).click(); await page.waitForTimeout(1500);
  const whole = await raw(await sharp(await save("Este fotograma")).trim({ background: "#0000", threshold: 1 }).png().toBuffer()), h = Math.round(whole.h * (1 - sunk)), cut = await raw(await sharp(await pack(whole)).extract({ left: 0, top: 0, width: whole.w, height: h }).png().toBuffer());
  for (let i = 0; i < cut.p.length; i += 4) { const down = Math.min(1, Math.max(0, (Math.floor(i / 4 / cut.w) / cut.h - .52) / .2)), [keep, haze] = night.map((v, k) => v + (rock[k] - v) * down), [r, g] = cut.p.subarray(i, i + 3), lit = r > 200 && g > 185; if (lit) cut.p.set([255, 217, 138], i); else for (let k = 0; k < 3; k++) cut.p[i + k] = Math.round((cut.p[i + k] * (1 - haze) + [27, 56, 74][k] * haze) * keep); }
  mkdirSync(`${OUT}/lighthouse`, { recursive: true });
  for (let i = 0; i < TURNS; i++) await report(`lighthouse/${i}`, await pack(inWater(cut, { side, line: cut.h - 5, height: 1.6, turn: i / TURNS, ...seaColours() })));
}
/** What the lab gives for what is open: the drawing, and which way each of its pixels looks. Both cut to the same box. */
async function withRelief() {
  const files = unzipSync(await save("Descargar el kit completo")), json = JSON.parse(new TextDecoder().decode(files[Object.keys(files).find((n) => n.endsWith(".json"))])), [f] = json.frames;
  const [drawing, relief] = await Promise.all(["final", "normal"].map(async (layer) => raw(await sharp(Buffer.from(files[json.layers[layer]])).extract({ left: f.x, top: f.y, width: f.width, height: f.height }).png().toBuffer())));
  for (let i = 3; i < relief.p.length; i += 4) if (!drawing.p[i]) relief.p[i] = 0;
  return { drawing, relief };
}
/**
 * The coast that is seen from the lantern room: stones of a scan, piled up into a headland with its stacks, and a reef. Each one has its relief, for the beam to go over it.
 * `width` is that of the canvas. The night leaves `keep` of their colours: what gives them light is the beam.
 */
const COASTS = {
  headland: { canvas: 192, places: [
    { stone: 3, x: -5.4, z: -1.2, tall: 4.6, wide: 1.15, turn: 200, sunk: .06 }, { stone: 3, x: -2.6, z: -.6, tall: 3.3, wide: .85, turn: 40, sunk: .05 }, { stone: 2, x: -4.4, z: 1, tall: 1.9, wide: 1.5, turn: 80, sunk: .12 }, { stone: 0, x: -1.9, z: .9, tall: 1.2, wide: 1.5, turn: 130, sunk: .2 },
    { stone: 3, x: .7, z: -.3, tall: 2.9, wide: .5, turn: 110, sunk: .05 }, { stone: 1, x: 1.7, z: .5, tall: .9, wide: 1.7, turn: 20, sunk: .2 }, { stone: 3, x: 3.1, z: 0, tall: 1.7, wide: .55, turn: 290, sunk: .08 }, { stone: 0, x: 4.3, z: .3, tall: .5, wide: 1.8, turn: 210, sunk: .25 },
  ] },
  reef: { canvas: 128, places: [
    { stone: 1, x: -3.2, z: 0, tall: .8, wide: 1.9, turn: 160, sunk: .2 }, { stone: 3, x: -1.2, z: -.4, tall: 2.2, wide: .6, turn: 250, sunk: .05 }, { stone: 2, x: .1, z: .2, tall: 1.3, wide: 1.2, turn: 300, sunk: .15 }, { stone: 3, x: 1.5, z: -.2, tall: 1.5, wide: .8, turn: 20, sunk: .08 }, { stone: 0, x: 3, z: .2, tall: .5, wide: 1.9, turn: 60, sunk: .25 },
  ] },
};
/**
 * The radio, as big as the table lets it be and seen from where the table is: from the front, and hardly from above. The glass of its dial, the palest thing in `dial`, and its two
 * pilot lights are taken out into a drawing of their own, that shines, and what is left behind is how they look when it is out.
 */
const RADIO = { canvas: 96, span: 3.4, angle: 90, elevation: 4, /** From where to where, in parts of the drawing. */ dial: [.36, .3, .63, .75], /** The cloth of its loudspeaker: the holes in it are too small to be drawn one by one, and are put in a row. */ cloth: [.01, .33, .35, .77], glass: "#a3a898", red: "#c03020", green: "#3fae48", metal: "#0d0f12 #1a1e20 #282e2e #39413e #4d5650 #646c60 #7f8574" };
if (wanted("radio")) {
  const { canvas, span, angle, elevation, dial: box, cloth, glass, red, green, metal } = RADIO, of = (hex) => hex.match(/[0-9a-f]{2}/g).map((v) => parseInt(v, 16));
  await start(); await open([{ name: "radio.glb", mimeType: "model/gltf-binary", buffer: readFileSync(`${models}/radio-mic/radio.glb`) }]); await style("Aventura"); await choose("Contorno", "none"); await page.getByLabel("Colores HEX").fill([metal, glass, red, green].join(" ")); await settled(() => page.getByRole("button", { name: "Usar estos" }).click());
  await choose("Recorte", "none"); await choose("Fotogramas", "1"); await settled(() => choose("Lienzo", String(canvas))); await slide("Dirección", angle); await page.getByRole("button", { name: "Encuadrar", exact: true }).click(); await page.waitForTimeout(600); await slide("Encuadre", span); await slide("Elevación", elevation); await slide("Luz principal", 45); await slide("Relleno", 85); await page.waitForTimeout(1200);
  const whole = await raw(await sharp(await save("Hoja PNG")).trim({ background: "#0000", threshold: 1 }).png().toBuffer()), glow = { ...whole, p: Buffer.alloc(whole.p.length) }, is = (i, hex) => of(hex).every((v, k) => whole.p[i + k] === v), inside = (at) => { const x = (at % whole.w) / whole.w, y = Math.floor(at / whole.w) / whole.h; return x > box[0] && y > box[1] && x < box[2] && y < box[3]; };
  const dial = []; for (let i = 0; i < whole.p.length; i += 4) if (whole.p[i + 3] && is(i, glass) && inside(i / 4)) dial.push(i / 4);
  const rows = dial.map((at) => Math.floor(at / whole.w)), columns = dial.map((at) => at % whole.w), low = Math.max(...rows), middle = (Math.min(...columns) + Math.max(...columns)) / 2, half = Math.max(1, Math.max(...columns) - middle);
  for (let i = 0; i < whole.p.length; i += 4) {
    if (!whole.p[i + 3]) continue; const x = (i / 4) % whole.w, y = Math.floor(i / 4 / whole.w), lit = is(i, red) ? [255, 40, 16] : is(i, green) ? [70, 232, 96] : is(i, glass) && inside(i / 4) ? null : undefined; if (lit === undefined) continue;
    // Hotter close to its bulb, under the needle.
    const far = Math.hypot((x - middle) / half, (low - y) / 7); glow.p.set([...(lit ?? (far < .55 ? [255, 116, 20] : far < 1 ? [244, 66, 6] : [176, 36, 2])), 255], i); whole.p.set([...(lit ? [44, 30, 28] : [46, 38, 30]), 255], i);
  }
  for (let y = Math.round(cloth[1] * whole.h); y < cloth[3] * whole.h; y++) for (let x = Math.round(cloth[0] * whole.w); x < cloth[2] * whole.w; x++) { const i = (y * whole.w + x) * 4; if (is(i, "#4d5650") || is(i, "#39413e")) whole.p.set([...of(x % 2 && y % 2 ? "#1a1e20" : "#4d5650"), 255], i); }
  await report("radio", await pack(whole)); await report("radio-glow", await pack(glow));
}
if (wanted("coast")) {
  mkdirSync(`${OUT}/coast`, { recursive: true }); const scan = readFileSync(`${models}/rocks/rocks.glb`), KEEP = .36, HAZE_IN = .62, SIDE = 7;
  for (const [name, { canvas, places }] of Object.entries(COASTS)) {
    await start(); await open([{ name: `${name}.glb`, mimeType: "model/gltf-binary", buffer: coast(scan, places) }]); await style("Aventura"); await gameStyle(); await choose("Fotogramas", "1"); await slide("Dirección", 0); await slide("Elevación", 4); await slide("Luz principal", 190); await slide("Relleno", 70);
    await settled(() => choose("Lienzo", String(canvas))); await page.getByRole("button", { name: "Encuadrar", exact: true }).click(); await page.waitForTimeout(1200);
    const { drawing, relief } = await withRelief(); for (let i = 0; i < drawing.p.length; i += 4) for (let k = 0; k < 3; k++) drawing.p[i + k] = Math.round((drawing.p[i + k] * (1 - HAZE_IN) + [27, 56, 74][k] * HAZE_IN) * KEEP);
    for (let i = 0; i < TURNS; i++) await report(`coast/${name}-${i}`, await pack(inWater(drawing, { side: SIDE, line: drawing.h - 4, height: 1.4, turn: i / TURNS, ...seaColours() })));
    await report(`coast/${name}-normal`, await sharp({ create: { width: relief.w + SIDE * 2, height: relief.h, channels: 4, background: "#0000" } }).composite([{ input: await pack(relief), left: SIDE, top: 0 }]).png().toBuffer());
  }
}
/**
 * The lamp that turns, in `OPTIC.turns` positions (0 looks to the right, and a quarter of a turn, at whoever looks), and its cage in two halves. All in the same square, so
 * that they fit each other.
 */
const OPTIC = { canvas: 128, turns: 48, span: 3.75, middle: 1.34, elevation: 4 };
if (wanted("optic")) {
  mkdirSync(`${OUT}/optic`, { recursive: true }); const { canvas, turns, span, middle, elevation } = OPTIC;
  const ready = async (files) => { await start(); await open(files); await style("Aventura"); await gameStyle(); await choose("Recorte", "none"); await choose("Fotogramas", "1"); await settled(() => choose("Lienzo", String(canvas))); await slide("Encuadre", span); await slide("Altura del centro", middle); await slide("Elevación", elevation); await slide("Luz principal", 190); await slide("Relleno", 70); await settled(() => slide("Dirección", 180)); await page.waitForTimeout(800); };
  // Modelled in Blender (assets-src/blender/last-light-optic.blend), with the same box as the cage; without that file, the one made by code.
  const BLENDER = new URL("../assets-src/blender/last-light-optic.glb", import.meta.url);
  await ready(existsSync(BLENDER) ? [{ name: "optic.glb", mimeType: "model/gltf-binary", buffer: readFileSync(BLENDER) }] : optic()); for (let i = 0; i < turns; i++) { await settled(() => slide("Dirección", Math.round((270 - (i / turns) * 360 + 360) % 360))); await page.waitForTimeout(150); await report(`optic/${i}`, await save("Hoja PNG")); }
  for (const [name, side] of [["cage-back", -1], ["cage-front", 1]]) { await ready(cage(side)); await report(`optic/${name}`, await save("Hoja PNG")); }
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
/** He falls backwards, and played the other way round he gets up. Seen from the front his head, that comes off, stays behind him; on the ground his pieces shake a little; and the last drawing is the first one of his rest. */
const FALL_FRAMES = 16, SHAKES = [[0, 0, 1], [1, 0, 0], [0, 1, 0], [0, 0, 0], [1, 0, 1], [0, 1, 0]];
if (wanted("robot") || wanted("lying")) {
  await start(); await settled(() => choose("Modelos de prueba", "robot")); await page.waitForTimeout(800); await page.locator("aside details").evaluateAll((all) => all.forEach((d) => { d.open = true; }));
  await choose("Direcciones", "4"); await page.waitForTimeout(500); await choose("Lienzo", String(ROBOT_VIEW.size)); await slide("Encuadre", ROBOT_VIEW.span); await slide("Altura del centro", ROBOT_VIEW.targetY); await slide("Elevación", ROBOT_VIEW.elevation); await slide("Líneas interiores", 20); await gameStyle();
  await choose("Animación quieto", { label: "Idle" }); await choose("Animación andando", { label: "Walking" }); await settled(() => choose("Fotogramas", String(FALL_FRAMES)));
  const clips = page.locator("[class*=clipList]").first(); for (const name of await page.getByLabel("Animación", { exact: true }).locator("option").allInnerTexts()) { const box = clips.getByLabel(name, { exact: true }), on = ["Idle", "Walking", "Death"].includes(name); if (on !== await box.isChecked() && await box.isEnabled()) await box.setChecked(on).catch(() => undefined); }
  const files = unzipSync(await save("Descargar el kit completo")), json = JSON.parse(new TextDecoder().decode(files[Object.keys(files).find((n) => n.endsWith(".json"))])), frames = json.frames.filter((f) => f.clip === "death" && f.direction === "south");
  const rest = await sharp(`${OUT}/robot/idle-south-0.png`).metadata(), half = Math.ceil(Math.max(rest.width / 2, ...frames.flatMap((f) => [f.anchor.x, f.width - f.anchor.x]))), up = Math.ceil(Math.max(rest.height - 3, ...frames.map((f) => f.anchor.y))), down = LYING_FOOT + 3; console.log("lying", frames.length, { half, up }, "below the feet", Math.max(...frames.map((f) => f.height - f.anchor.y)));
  for (const f of frames) for (const [layer, suffix, empty] of [["final", "", "#0000"], ["normal", "_normal", "#8080ff"]]) {
    const cut = await sharp(Buffer.from(files[json.layers[layer]])).extract({ left: f.x, top: f.y, width: f.width, height: Math.min(f.height, Math.round(f.anchor.y) + down) }).png().toBuffer(), put = (parts) => sharp({ create: { width: half * 2, height: up + down, channels: 4, background: empty } }).composite(parts).png({ compressionLevel: 9 });
    const whole = await put([{ input: cut, left: Math.round(half - f.anchor.x), top: Math.round(up - f.anchor.y) }]).toBuffer(); writeFileSync(`${OUT}/robot/lying-south-${FALL_FRAMES - 1 - f.index}${suffix}.png`, whole);
    if (f.index === 0) { await put([{ input: `${OUT}/robot/idle-south-0${suffix}.png`, left: half - rest.width / 2, top: up + 3 - rest.height }]).toFile(`${OUT}/robot/lying-south-${FALL_FRAMES}${suffix}.png`); }
    // Head, body and legs, each a pixel up at its own moment.
    if (f.index === FALL_FRAMES - 1) { const { info, data } = await sharp(whole).trim({ background: empty, threshold: 1 }).raw().toBuffer({ resolveWithObject: true }), left = -info.trimOffsetLeft, third = Math.ceil(info.width / 3); void data;
      for (const [n, ups] of SHAKES.entries()) await put(await Promise.all(ups.map(async (y, k) => { const x = left + k * third, width = Math.min(third, half * 2 - x); return { input: await sharp(whole).extract({ left: x, top: y, width, height: up + down - y }).png().toBuffer(), left: x, top: 0 }; }))).toFile(`${OUT}/robot/shaking-south-${n}${suffix}.png`); }
  }
}
await browser.close();
