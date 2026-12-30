// The drawings of the view from the window of the lighthouse (`lookout` in `demo-content/last-light`), made by the lab `/lab/pixel-character` like the rest of the game: the sea stacks of a scanned
// bay, seen from two sides, with their relief, and the robot from behind. The same input always gives the same files.
// Use: node apps/web-demo/scripts/last-light-lookout.mjs <url> <folder with the models> [stacks|coast|robot]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import sharp from "sharp";
import { unzipSync } from "three/examples/jsm/libs/fflate.module.js";
import { inWater } from "./last-light-water.mjs";

const [url = "http://localhost:3000", models = "C:/COMPARTIDO/lab-models/last-light", ...only] = process.argv.slice(2), wanted = (what) => !only.length || only.includes(what);
const ART = "apps/web-demo/public/assets/demos/last-light", OUT = `${ART}/lookout`; mkdirSync(OUT, { recursive: true });
const TURNS = 8, MOONLIT = { crest: [128, 156, 164], under: [72, 101, 116] }, /** The dark of that sea. */ NIGHT = [20, 48, 66];
/**
 * Each view of the bay: which way it is seen and how big. `from`-`to` are the columns that are kept and `floor` the row where the sea comes up to, in parts of the drawing; `keep` and `haze`, how
 * much of its colours is left and how much of the night gets in: they are almost only a shape, what is further a little paler, and `LookoutLight` brings out their cracks.
 */
const VIEWS = {
  far: { angle: 0, canvas: 320, from: .1, to: 1, floor: .56, keep: .2, haze: .9, height: 1 },
  spires: { angle: 300, canvas: 352, from: .12, to: .74, floor: .56, keep: .14, haze: .85, height: 1.6, /** The reef goes on beyond the drawing: over its last columns it goes down into the water. */ ends: 40 },
};
/** What the night leaves of the red, the green and the blue of the coast. */
const COAST = [.3, .42, .55];
const ROBOT = { canvas: 96, elevation: 6, /** Down to his waist. */ rows: .62, keep: .36, haze: .4 };

const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] }), page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, acceptDownloads: true }); page.on("pageerror", (e) => { throw e; });
const cycle = () => page.locator("[data-cycle]").getAttribute("data-cycle").then(Number), settled = async (act) => { const before = await cycle(); await act(); await page.waitForFunction((n) => Number(document.querySelector("[data-cycle]")?.getAttribute("data-cycle")) > n, before, { timeout: 90000 }); };
const choose = (label, value) => page.getByLabel(label, { exact: true }).selectOption(value), press = (name) => page.getByRole("button", { name, exact: true }).click();
const slide = (label, value) => page.getByRole("slider", { name: label, exact: true }).evaluate((input, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, String(v)); input.dispatchEvent(new Event("input", { bubbles: true })); }, value);
const unfold = () => page.locator("aside details").evaluateAll((all) => all.forEach((d) => { d.open = true; }));
const start = async () => { await page.goto(`${url}/lab/pixel-character`); await page.waitForSelector("[data-cycle]", { timeout: 60000 }); };
const raw = async (data) => { const { data: p, info } = await sharp(data).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { p, w: info.width, h: info.height }; }, pack = ({ p, w, h }) => sharp(p, { raw: { width: w, height: h, channels: 4 } }).png({ compressionLevel: 9 }).toBuffer();
const report = async (name, image) => { const data = await pack(image); writeFileSync(`${OUT}/${name}.png`, data); console.log(name, image.w, image.h, data.length); };
/** The drawing that is open and which way each of its pixels looks, cut to the same box. */
async function withRelief() {
  const button = page.getByRole("button", { name: "Descargar el kit completo", exact: true }), [file] = await Promise.all([page.waitForEvent("download", { timeout: 300000 }), button.click()]); await button.and(page.locator(":enabled")).waitFor();
  const files = unzipSync(readFileSync(await file.path())), json = JSON.parse(new TextDecoder().decode(files[Object.keys(files).find((n) => n.endsWith(".json"))])), [f] = json.frames;
  const [drawing, relief] = await Promise.all(["final", "normal"].map(async (layer) => raw(await sharp(Buffer.from(files[json.layers[layer]])).extract({ left: f.x, top: f.y, width: f.width, height: f.height }).png().toBuffer())));
  return { drawing, relief };
}
const cut = async (image, left, top, width, height) => raw(await sharp(await pack(image)).extract({ left, top, width, height }).png().toBuffer());
const inTheNight = ({ p }, keep, haze) => { for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) p[i + k] = Math.round((p[i + k] * (1 - haze) + NIGHT[k] * haze * 1.6) * keep); };
/** Loose crumbs that the scan left in the air. */
function onlyTheBiggest(image, least = 60) {
  const { p, w, h } = image, seen = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (seen[i] || !p[i * 4 + 3]) continue; const piece = [i]; seen[i] = 1;
    for (const at of piece) for (const next of [at % w ? at - 1 : -1, (at + 1) % w ? at + 1 : -1, at - w, at + w]) if (next >= 0 && next < w * h && !seen[next] && p[next * 4 + 3]) { seen[next] = 1; piece.push(next); }
    if (piece.length < least) for (const at of piece) p.fill(0, at * 4, at * 4 + 4);
  }
  return image;
}

if (wanted("stacks")) {
  await start(); await page.getByLabel("Archivos del modelo").setInputFiles(`${models}/stacks/stacks.glb`); await page.getByText(/triángulos/).first().waitFor({ timeout: 60000 }); await page.waitForTimeout(12000); await unfold();
  await press("Aventura"); await page.waitForTimeout(4000); await choose("Contorno", "none"); await choose("Fotogramas", "1"); await slide("Elevación", 3); await slide("Relleno", 75);
  for (const [name, { angle, canvas, from, to, floor, keep, haze, height, ends = 0 }] of Object.entries(VIEWS)) {
    await choose("Lienzo", String(canvas)); await slide("Dirección", angle); await page.waitForTimeout(5000); await press("Encuadrar"); await page.waitForTimeout(3000);
    const { drawing, relief } = await withRelief(), left = Math.round(drawing.w * from), width = Math.round(drawing.w * (to - from)), rows = Math.round(drawing.h * floor), side = 8;
    const stones = await cut(drawing, left, 0, width, rows), looks = await cut(relief, left, 0, width, rows); 
    for (let x = width - ends; x < width; x++) for (let y = 0; y < rows - 3 - (width - x) * .32 - 1.6 * Math.sin(x * .9) - 1.2 * Math.sin(x * .37); y++) stones.p.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 4);
    inTheNight(onlyTheBiggest(stones), keep, haze);
    for (let i = 0; i < TURNS; i++) await report(`${name}-${i}`, inWater(stones, { side, line: rows - 3, height, turn: i / TURNS, ...MOONLIT }));
    // Its relief, as wide as the drawing with its water, and only where there is stone.
    const wide = { p: Buffer.alloc((width + side * 2) * rows * 4), w: width + side * 2, h: rows };
    for (let y = 0; y < rows; y++) for (let x = 0; x < width; x++) { const i = (y * width + x) * 4; if (stones.p[i + 3]) looks.p.copy(wide.p, (y * wide.w + x + side) * 4, i, i + 4); }
    await report(`${name}-normal`, wide);
  }
}
// The rocks of the coast (`last-light-coast.mjs`), darker: they are the closest, and from here there is no lamp over them.
if (wanted("coast")) for (const name of ["reef", "headland"]) {
  const looks = await raw(readFileSync(`${ART}/coast/${name}-normal.png`)); writeFileSync(`${OUT}/${name}-normal.png`, readFileSync(`${ART}/coast/${name}-normal.png`));
  for (let i = 0; i < TURNS; i++) {
    const rock = await raw(readFileSync(`${ART}/coast/${name}-${i}.png`)); if (rock.w !== looks.w) throw new Error(name);
    // The foam, which is pale, stays as it is.
    for (let k = 0; k < Math.min(rock.p.length, looks.p.length); k += 4) if (looks.p[k + 3] && Math.max(rock.p[k], rock.p[k + 1], rock.p[k + 2]) < 96) COAST.forEach((left, c) => { rock.p[k + c] = Math.round(rock.p[k + c] * left); });
    await report(`${name}-${i}`, rock);
  }
}
if (wanted("robot")) {
  const seen = new Map(); for (const n of ["idle-north-0", "idle-west-0"]) { const { p } = await raw(readFileSync(`${ART}/robot/${n}.png`)); for (let i = 0; i < p.length; i += 4) if (p[i + 3]) { const c = "#" + p.subarray(i, i + 3).toString("hex"); seen.set(c, (seen.get(c) ?? 0) + 1); } }
  await start(); await settled(() => choose("Modelos de prueba", "robot")); await page.waitForTimeout(1200); await unfold(); await choose("Contorno", "none");
  await page.getByLabel("Colores HEX").fill([...seen].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([c]) => c).join(" ")); await settled(() => press("Usar estos"));
  await choose("Fotogramas", "1"); await settled(() => choose("Lienzo", String(ROBOT.canvas))); await slide("Dirección", 180); await slide("Elevación", ROBOT.elevation); await slide("Luz principal", 200); await press("Encuadrar"); await page.waitForTimeout(1500);
  const { drawing, relief } = await withRelief(), rows = Math.round(drawing.h * ROBOT.rows), back = await cut(drawing, 0, 0, drawing.w, rows); inTheNight(back, ROBOT.keep, ROBOT.haze);
  await report("robot", back); await report("robot-normal", await cut(relief, 0, 0, relief.w, rows));
}
await browser.close();
