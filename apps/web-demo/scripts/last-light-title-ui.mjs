// The frames of the title menu of The Last Light, drawn by the lab `/lab/pixel-character` from the painted pieces of `raw/last-light-title-ui`: each one goes through the lab with the
// palette of the game, at a few dozen pixels, and comes out four times larger in exact squares.
// Use: node apps/web-demo/scripts/last-light-title-ui.mjs [url] [switch|topbar]   (`switch`: only the switch, the cross and the pointer, that need no server; `topbar`: only the buttons that are over the game, neither)
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";

const [url = "http://localhost:3000", only] = process.argv.slice(2);
const RAW = "apps/web-demo/assets-src/generated/raw/last-light-title-ui", ROOM = "apps/web-demo/public/assets/demos/last-light", OUT = `${ROOM}/ui`, K = 4;
mkdirSync(OUT, { recursive: true });
/** The brass, cream and rust of the style block, so that the frames are not left with only the dark of the rooms. */
const STYLE = ["#0f1d2e", "#1d3a4c", "#2f5f6b", "#8f9a94", "#c9c2a5", "#3b2a2c", "#7a4634", "#b98a4a", "#d9b56a", "#f1e4bd", "#e0a64a", "#5a3a22", "#16293a", "#a8765a"];

/** The painted switches do not share a plate. This one is the button, shorter, with the knob of the slider at one end or at the other; lit, it is the chosen button. */
async function switches() {
  const native = async (name) => { const { width, height } = await sharp(`${OUT}/${name}.png`).metadata(); return sharp(`${OUT}/${name}.png`).resize(width / K, height / K, { kernel: "nearest" }).png().toBuffer(); }, [W, H, END] = [46, 22, 23], knob = await native("slider-thumb");
  for (const [state, plate, x] of [["off", "button-normal", 3], ["on", "button-selected", W - 19]]) {
    const whole = await native(plate), end = async (left) => ({ input: await sharp(whole).extract({ left, top: 0, width: END, height: H }).png().toBuffer(), left: left ? END : 0, top: 0 });
    const made = await sharp({ create: { width: W, height: H, channels: 4, background: "#0000" } }).composite([await end(0), await end(128 - END), { input: knob, left: x, top: 3 }]).png().toBuffer(); await sharp(made).resize(W * K, H * K, { kernel: "nearest" }).png({ compressionLevel: 9 }).toFile(`${OUT}/toggle-${state}.png`);
  }
  // The cross that closes a panel: two strokes of brass.
  const N = 12, p = Buffer.alloc(N * N * 4), put = (x, y, c) => { if (x >= 0 && y >= 0 && x < N && y < N) p.set([...c.match(/[0-9a-f]{2}/g).map((h) => parseInt(h, 16)), 255], (y * N + x) * 4); };
  for (const [c, down] of [["7a4634", 1], ["d9b56a", 0]]) for (let i = 1; i < N - 2; i++) for (const x of [i, N - 2 - i]) { put(x, i + down, c); put(x + 1, i + down, c); }
  await sharp(p, { raw: { width: N, height: N, channels: 4 } }).resize(N * K, N * K, { kernel: "nearest" }).png({ compressionLevel: 9 }).toFile(`${OUT}/cancel.png`);
}
/** The pointers: a sheet of brass with a dark edge, with its tip at the top left; a hand, for what is used; and a lit arrow for where one goes, that looks that way. */
const ARROW = ["X        ", "XX       ", "XaX      ", "XaaX     ", "XaaaX    ", "XaaaaX   ", "XaaaaaX  ", "XaaaaaaX ", "XaaabXXXX", "XabXbX   ", "XbX XbX  ", "XX  XbX  ", "     X   "];
const HAND = ["    XX       ", "   XaaX      ", "   XaaX      ", "   XaaX      ", "   XaaXXX    ", "   XaaXaaXXX ", " XXXaaXaaXaaX", "XaaXaaaaaaaaX", "XaaaaaaaaaaaX", " XaaaaaaaaaaX", "  XaaaaaaaabX", "  XaaaaaaabX ", "   XaaaaabbX ", "   XbbbbbbbX ", "   XXXXXXXXX "];
const WAY = ["      X      ", "     XaX     ", "    XaaaX    ", "   XaaaaaX   ", "  XaaaaaaaX  ", " XaaaaaaaaaX ", "XXXXXaaaXXXXX", "    XaaaX    ", "    XaaaX    ", "    XbabX    ", "    XbbbX    ", "    XXXXX    ", "             "];
async function pointers() {
  const LIT = { X: "0b1a26", a: "ffc857", b: "c4702c" }, turned = (rows) => rows[0].split("").map((_, x) => rows.map((row) => row[x]).reverse().join(""));
  const [up, right, down, left] = [WAY, turned(WAY), turned(turned(WAY)), turned(turned(turned(WAY)))];
  for (const [name, rows, colours] of [["arrow", ARROW, LIT], ["hand", HAND, LIT], ["go-up", up, LIT], ["go-right", right, LIT], ["go-down", down, LIT], ["go-left", left, LIT]]) {
    const w = rows[0].length, h = rows.length, p = Buffer.alloc(w * h * 4); rows.forEach((row, y) => [...row].forEach((c, x) => { if (colours[c]) p.set([...colours[c].match(/../g).map((v) => parseInt(v, 16)), 255], (y * w + x) * 4); }));
    await sharp(p, { raw: { width: w, height: h, channels: 4 } }).resize(w * 3, h * 3, { kernel: "nearest" }).png({ compressionLevel: 9 }).toFile(`${OUT}/${name}.png`);
  }
}
/** The small buttons over the game: 20 x 20 pixels, dim and lit, each one in the nearest colour of the style block (the lab has no canvas that small). */
async function bar() {
  const N = 20, colours = STYLE.map((c) => c.match(/[0-9a-f]{2}/g).map((h) => parseInt(h, 16))), raws = "apps/web-demo/assets-src/generated/raw/last-light-topbar";
  for (const id of ["names", "menu", "sound", "muted", "full", "window"]) for (const state of ["rest", "lit"]) {
    const { data: p, info } = await sharp(`${raws}/${id}-${state}/v1.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < p.length; i += 4) if (Math.min(p[i], p[i + 2]) - p[i + 1] > 34) p.fill(0, i, i + 4);
    const small = await sharp(await sharp(p, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer().then((d) => sharp(d).trim({ background: "#0000", threshold: 1 }).png().toBuffer())).resize(N, N, { fit: "fill", kernel: "mitchell" }).raw().toBuffer();
    for (let i = 0; i < small.length; i += 4) { if (small[i + 3] < 150) { small.fill(0, i, i + 4); continue; } const near = colours.map((c) => [Math.hypot(...c.map((v, k) => v - small[i + k])), c]).sort((m, n) => m[0] - n[0])[0][1]; small.set([...near, 255], i); }
    await sharp(small, { raw: { width: N, height: N, channels: 4 } }).resize(N * 2, N * 2, { kernel: "nearest" }).png({ compressionLevel: 9 }).toFile(`${OUT}/bar-${id}-${state}.png`);
  }
}
if (only === "topbar") { await bar(); process.exit(0); }
if (only === "switch") { await switches(); await pointers(); process.exit(0); }

const browser = await chromium.launch({ args: ["--mute-audio"] }), page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, acceptDownloads: true }); page.on("pageerror", (e) => { throw e; });
const cycle = () => page.locator("[data-cycle]").getAttribute("data-cycle").then(Number), settled = async (act) => { const before = await cycle(); await act(); await page.waitForFunction((n) => Number(document.querySelector("[data-cycle]")?.getAttribute("data-cycle")) > n, before, { timeout: 60000 }); };
const choose = (label, value) => page.getByLabel(label, { exact: true }).selectOption(value);
const save = async (button) => { const [file] = await Promise.all([page.waitForEvent("download", { timeout: 300000 }), page.getByRole("button", { name: button, exact: true }).click()]); await page.getByRole("button", { name: button, exact: true }).and(page.locator(":enabled")).waitFor(); return readFileSync(await file.path()); };
const start = async () => { await page.goto(`${url}/lab/pixel-character`); await page.waitForSelector("[data-cycle]", { timeout: 60000 }); };
const open = async (files) => { await settled(() => page.getByLabel("Archivos del modelo").setInputFiles(files)); await page.waitForTimeout(300); await page.locator("aside details").evaluateAll((all) => all.forEach((d) => { d.open = true; })); };
const raw = async (data) => { const { data: p, info } = await sharp(data).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { p, w: info.width, h: info.height }; }, pack = ({ p, w, h }) => sharp(p, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();

/** Takes the magenta away, and the ring where it mixes with the drawing. */
async function cutOut(data) {
  const image = await raw(data), { p, w, h } = image, out = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) if (Math.min(p[i * 4], p[i * 4 + 2]) - p[i * 4 + 1] > 34) out[i] = 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (out[i] || (x && out[i - 1] === 1) || (x < w - 1 && out[i + 1] === 1) || (y && out[i - w] === 1) || (y < h - 1 && out[i + w] === 1)) p[i * 4 + 3] = 0; }
  return pack(image);
}
const trim = (cut) => sharp(cut).trim({ background: "#0000", threshold: 1 }).png().toBuffer();
/** The separate drawings of a sheet on magenta, from top to bottom. */
async function stacked(id) {
  const cut = await cutOut(readFileSync(`${RAW}/${id}/v1.png`)), { p, w, h } = await raw(cut), busy = Array.from({ length: h }, (_, y) => { for (let x = 0; x < w; x++) if (p[(y * w + x) * 4 + 3]) return true; return false; }), found = []; let begin = -1;
  for (let y = 0; y <= h; y++) { const now = y < h && busy[y]; if (now && begin < 0) begin = y; if (!now && begin >= 0) { if (y - begin > h * .03) found.push([begin, y]); begin = -1; } }
  return Promise.all(found.map(([a, b]) => sharp(cut).extract({ left: 0, top: a, width: w, height: b - a }).png().toBuffer().then(trim)));
}
const one = async (id) => trim(await cutOut(readFileSync(`${RAW}/${id}/v1.png`)));

/** The lab as a function: a piece comes back with `w` x `h` exact pixels in the palette given, and with its holes. */
async function draw(name, cut, w, h, palette) {
  const flat = await sharp(cut).resize(w * 12, h * 12, { fit: "fill" }).png().toBuffer(), dark = await sharp(flat).flatten({ background: "#0b1a26" }).png().toBuffer();
  await start(); await open([{ name: `${name}.png`, mimeType: "image/png", buffer: dark }]);
  const cutout = page.getByLabel("Quitar el fondo"); if (await cutout.isChecked()) await settled(() => cutout.setChecked(false));
  if (await page.getByLabel("Hoja de sprites", { exact: true }).inputValue() !== "none") await settled(() => choose("Hoja de sprites", "none"));
  if (await page.getByLabel("Lienzo").inputValue() !== String(Math.max(w, h))) await settled(() => choose("Lienzo", String(Math.max(w, h)))); await choose("Contorno", "none");
  await page.getByLabel("Colores HEX").fill(palette.join(" ")); await settled(() => page.getByRole("button", { name: "Usar estos" }).click());
  await page.waitForTimeout(700);
  const data = await save("Este fotograma"), made = await sharp(data).metadata(); if (made.width !== w || made.height !== h) throw new Error(`${name}: ${made.width} x ${made.height}, and not ${w} x ${h}`);
  const image = await raw(data), alpha = await sharp(flat).ensureAlpha().extractChannel(3).resize(w, h, { kernel: "cubic", fit: "fill" }).raw().toBuffer();
  for (let i = 0; i < w * h; i++) if (alpha[i] < 128) image.p.fill(0, i * 4, i * 4 + 4);
  return pack(image);
}
const report = async (name, native) => { const { width, height } = await sharp(native).metadata(); await sharp(native).resize(width * K, height * K, { kernel: "nearest" }).png({ compressionLevel: 9 }).toFile(`${OUT}/${name}.png`); console.log(name, `${width}x${height}`, "→", `${width * K}x${height * K}`); };

// The palette: that of the rooms, plus the style block.
const seen = new Map(); for (const name of ["pier", "engine-room", "lantern-room"]) { const { p } = await raw(readFileSync(`${ROOM}/${name}.png`)); for (let i = 0; i < p.length; i += 4) if (p[i + 3]) { const c = "#" + p.subarray(i, i + 3).toString("hex"); seen.set(c, (seen.get(c) ?? 0) + 1); } }
const rgb = (c) => c.match(/[0-9a-f]{2}/g).map((h) => parseInt(h, 16)); let palette = [];
for (let apart = 8; ; apart += 2) { palette = [...STYLE]; for (const [c] of [...seen].sort((a, b) => b[1] - a[1])) if (palette.every((o) => Math.hypot(...rgb(o).map((v, k) => v - rgb(c)[k])) > apart)) palette.push(c); if (palette.length <= 60) break; }
console.log("palette", palette.length);

// One shape for the three states of the button: 128 x 22 pixels.
const BUTTON = [128, 22], states = { normal: await one("button-normal"), selected: (await stacked("button-focus")).at(-1), pressed: (await stacked("button-pressed")).at(-1) };
for (const [state, cut] of Object.entries(states)) await report(`button-${state}`, await draw(`button-${state}`, cut, ...BUTTON, palette));
await report("panel", await draw("panel", await one("panel"), 72, 128, palette));
await report("slider-thumb", await draw("slider-thumb", await one("slider-thumb"), 16, 16, palette));
await switches(); await pointers(); await bar();
for (const lang of ["es", "en"]) await report(`lettering-${lang}`, await draw(`lettering-${lang}`, await one(`lettering-${lang}`), 160, 54, palette));
await browser.close();
