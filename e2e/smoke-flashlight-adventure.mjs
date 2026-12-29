// Smoke test of the flashlight in the adventure: it is taken from the TODO crates in the mine, goes on and off from the inventory, and the game saves
// its state. It starts with a game prepared in the mine (it does not depend on the way through the town).
// Use: node e2e/smoke-flashlight-adventure.mjs [baseUrl]   (it needs the demo's server)
// FLASHLIGHT_SHOTS=<folder> stores screenshots of David with the flashlight in 4 directions, off and on.
import { chromium } from "playwright";
import sharp from "sharp";
import { smokeUrl } from "./smoke-timing.mjs";

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.env.FLASHLIGHT_SHOTS ?? "";
const SAVE_KEY = "adventure:pointclick-save";
const UNIT = 19.28 / 1080;
const FOLLOW_PPU = 720 / Math.min(19.28 - 0.3, (19.28 * 16 / 9 - 1.6) / (16 / 9));
const MINE_SPAWN_Z = 22.82; // ARRIVE.mineEntry: standAt(960, 930)
const clampTo = (v, m) => Math.max(-m, Math.min(m, v));

const checks = [];
const check = (name, ok, detail = "") => {
  checks.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
};

const browser = await chromium.launch({
  headless: true,
  args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "es-ES" });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });

const save = () => page.evaluate((key) => {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(key) ?? "null"); } catch { /* no saved game */ }
  return { scene: s?.sceneId ?? null, inventory: (s?.inventory ?? []).filter(Boolean).map((x) => x.id), flags: s?.flags ?? {} };
}, SAVE_KEY);
const waitFor = async (predicate, timeoutMs = 20000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const s = await save();
    if (predicate(s)) return s;
    await page.waitForTimeout(200); // Polling the automatic save.
  }
  return save();
};
const playerAt = () => page.getByTestId("adventure-player").getAttribute("data-player")
  .then((v) => v?.split(",").map(Number) ?? null, () => null);
// Point of the screen of a pixel of the mine's background, with the camera where David leaves it.
const mine = async ([bx, by]) => {
  await page.waitForTimeout(1200); // The camera settles.
  const p = (await playerAt()) ?? [0, 0, MINE_SPAWN_Z];
  const [ox, oy] = [clampTo(p[0], 0.8), clampTo((MINE_SPAWN_Z - p[2]) * Math.sin(0.24), 0.15)];
  return [640 + ((bx - 960) * UNIT - ox) * FOLLOW_PPU, 360 + ((by - 540) * UNIT + oy) * FOLLOW_PPU].map(Math.round);
};
const shot = (name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png` }).catch(() => {}) : Promise.resolve());
/** Average difference (0-255) between two PNG screenshots in a region of the screen. */
async function regionDiff(a, b, region) {
  const [ra, rb] = await Promise.all([a, b].map((png) => sharp(png).extract(region).removeAlpha().raw().toBuffer()));
  let sum = 0;
  for (let i = 0; i < ra.length; i++) sum += Math.abs(ra[i] - rb[i]);
  return sum / ra.length;
}
/** Centre (x, px) of the pixels that pass `test(r, g, b)` in a region of a PNG screenshot. */
async function centroidX(png, region, test) {
  const { data, info } = await sharp(png).extract(region).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let sum = 0, n = 0;
  for (let i = 0; i < info.width * info.height; i++) if (test(data[i * 3], data[i * 3 + 1], data[i * 3 + 2])) { sum += i % info.width; n++; }
  return n > 20 ? sum / n + region.left : null;
}
// Waits for David to stop (a stable position) after a click.
async function arrived(timeoutMs = 20000) {
  const start = Date.now();
  const from = await playerAt();
  let previous = from, since = Date.now(), moved = false;
  while (Date.now() - start < timeoutMs) {
    await page.waitForTimeout(200); // Samples the position until it settles.
    const now = await playerAt();
    if (!moved && now && from && now.some((v, i) => Math.abs(v - from[i]) > 0.05)) moved = true;
    if (!(now && previous && now.every((v, i) => Math.abs(v - previous[i]) < 0.01))) since = Date.now();
    // With software rendering the walk takes a while to start: if he has not moved yet, wait up to 3 s.
    if (Date.now() - since >= 1500 && (moved || Date.now() - start > 3000)) return now;
    previous = now;
  }
  return playerAt();
}
// z of the floor on row `by` of the background (the same as floorZ in adventure-content/layout.ts).
const floorZ = (by) => 25 + ((((1080 / 2 - by) * UNIT)) - (-2.3 - 5.4) * Math.cos(-0.24)) / Math.sin(-0.24);
/** Clicks a point of the background (px 1920x1080) and waits for David to reach it (or to stay still: it is out of reach). */
async function walkTo(bx, by, tolerance = 0.8) {
  await page.mouse.click(...await mine([bx, by]));
  const goal = [(bx - 960) * UNIT, floorZ(by)];
  const start = Date.now();
  let previous = await playerAt(), since = Date.now();
  while (Date.now() - start < 40000) {
    await page.waitForTimeout(250); // With software rendering the walk is slow: the position is sampled.
    const now = await playerAt();
    if (Math.hypot(now[0] - goal[0], now[2] - goal[1]) < tolerance) break;
    if (!now.every((v, i) => Math.abs(v - previous[i]) < 0.01)) since = Date.now();
    if (Date.now() - since > 9000) break;
    previous = now;
  }
  await page.waitForTimeout(1200); // The camera and the sprite settle.
  return playerAt();
}
const hold = async (key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); };
const dropOnOwnSlot = async (label) => {
  await page.mouse.click(82, 640);
  const button = page.getByRole("button", { name: label }).first();
  await button.waitFor({ state: "visible", timeout: 20000 });
  const box = await button.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 6 });
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
  await page.waitForTimeout(300); // A deliberate pause over the same slot before dropping.
  await page.mouse.up();
};
const enter = async () => {
  await page.getByRole("button", { name: /CONTINUAR/ }).first().click();
  await page.waitForFunction(() => document.querySelector("canvas") && !document.querySelector('[aria-label="Cargando…"]'), null, { timeout: 40000 });
  await page.waitForTimeout(1500); // The scene adds its own items.
};

try {
  // A prepared game: in the mine, without the flashlight.
  await page.goto(smokeUrl(`${BASE}/adventure?lighting=medium`), { waitUntil: "networkidle" });
  await page.evaluate((key) => localStorage.setItem(key, JSON.stringify({
    version: 1, sceneId: "adv-mine", inventory: Array(9).fill(null), placedItems: [], seededSceneIds: [],
    flags: { "intro.done": true, "backlog.open": true }, visitedSceneIds: ["adv-room", "adv-town", "adv-mine"],
  })), SAVE_KEY);
  await page.goto(smokeUrl(`${BASE}/adventure?lighting=medium`), { waitUntil: "networkidle" });
  await enter();
  await shot("00-mine-start");

  let s = await save();
  check("la partida preparada arranca en la mina sin linterna", s.scene === "adv-mine" && !s.inventory.includes("flashlight"), `${s.scene} ${s.inventory}`);

  await page.mouse.click(...await mine([282, 480]));
  await page.waitForTimeout(3000); // David walks to the crates.
  await shot("00b-after-click");
  s = await waitFor((x) => x.inventory.includes("flashlight"));
  check("recoger la linterna de las cajas la mete en el inventario", s.inventory.includes("flashlight"), s.inventory.join());
  check("la linterna empieza apagada", !s.flags["flashlight.on"]);
  await page.waitForTimeout(2500); // The phrase about the dark closes by itself (fast mode).
  await shot("01-picked-off");

  // The posts: David is covered behind the second post on the right; in front, he is not. A click on the image of a piece leads to its foot, so
  // "behind the post" is reached by walking: a click on the floor next to it, and steps with the key. The camera is at the limit of the following in
  // all three positions, so the screenshots can be compared.
  await walkTo(1280, 640);
  let behind = await playerAt();
  for (let step = 0; step < 8 && behind[0] < 7.5; step++) {
    await hold("d", 300);
    await page.waitForTimeout(1200);
    behind = await playerAt();
  }
  const behindBx = behind[0] / UNIT + 960;
  const behindShot = await page.screenshot();
  await shot("06-behind-post");
  const side = await walkTo(1200, 650);
  const sideShot = await page.screenshot();
  await shot("06b-front-of-post");
  // Covered: where David was behind the post, the screenshot is the same as with David to one side (the post is seen). Visible: where David is to one
  // side, with no post in front, he is seen.
  const [torsoX] = await mine([behindBx, 640]);
  const [sideX] = await mine([side[0] / UNIT + 960, 650]);
  const hidden = await regionDiff(behindShot, sideShot, { left: torsoX - 14, top: 300, width: 28, height: 110 });
  const seen = await regionDiff(behindShot, sideShot, { left: sideX - 14, top: 300, width: 28, height: 110 });
  // The light of the lamp flickers between screenshots: "covered" is measured against "visible", not against zero.
  check("detrás del poste cercano David queda tapado (píxeles)", behind[2] < floorZ(689) - 3 && hidden < 10 && seen > hidden * 1.5 + 4, `zdetrás=${behind[2]} zpie=${floorZ(689).toFixed(1)} tapado=${hidden.toFixed(1)} visible=${seen.toFixed(1)}`);
  // Parallax: the far stretch (violet glow) moves less than the background (the pink checkerboard).
  await walkTo(520, 800);
  const leftShot = await page.screenshot();
  await shot("07-camera-left");
  await walkTo(1300, 740);
  const rightShot = await page.screenshot();
  await shot("07b-camera-right");
  const violet = (r, g, b) => b > 140 && r > 90 && g < 90 && b > g * 1.8;
  const pink = (r, g, b) => r > 200 && b > 90 && g < 70;
  const glowRegion = { left: 430, top: 250, width: 400, height: 150 }, checkerRegion = { left: 880, top: 170, width: 260, height: 200 };
  const [glowL, glowR, checkL, checkR] = await Promise.all([
    centroidX(leftShot, glowRegion, violet), centroidX(rightShot, glowRegion, violet),
    centroidX(leftShot, checkerRegion, pink), centroidX(rightShot, checkerRegion, pink),
  ]);
  const glowShift = glowL !== null && glowR !== null ? Math.abs(glowR - glowL) : NaN;
  const checkShift = checkL !== null && checkR !== null ? Math.abs(checkR - checkL) : NaN;
  check("el tramo lejano se mueve menos que el fondo con la cámara (parallax)", glowShift < checkShift && checkShift > 20, `brillo ${glowShift.toFixed(1)} px, damero ${checkShift.toFixed(1)} px`);
  await page.mouse.click(...await mine([960, 900]));
  await arrived();

  await dropOnOwnSlot(/Linterna/i);
  s = await waitFor((x) => x.flags["flashlight.on"] === true, 8000);
  check("«usar» desde el inventario la enciende (flag guardado)", s.flags["flashlight.on"] === true, JSON.stringify(s.flags));
  await page.waitForTimeout(2500);
  await shot("02-on-south");

  // Cuatro direcciones, encendida.
  for (const [key, name] of [["d", "east"], ["a", "west"], ["w", "north"], ["s", "south"]]) {
    await hold(key, 350);
    await page.waitForTimeout(500); // At rest: David stays looking that way.
    await shot(`03-on-${name}`);
  }

  // It goes off, and the four directions without light.
  await dropOnOwnSlot(/Linterna/i);
  s = await waitFor((x) => x.flags["flashlight.on"] === false, 8000);
  check("«usar» otra vez la apaga", s.flags["flashlight.on"] === false, JSON.stringify(s.flags));
  await page.waitForTimeout(2500);
  for (const [key, name] of [["d", "east"], ["a", "west"], ["w", "north"], ["s", "south"]]) {
    await hold(key, 350);
    await page.waitForTimeout(500);
    await shot(`04-off-${name}`);
  }
  check("la linterna sigue en el inventario tras apagarla", (await save()).inventory.includes("flashlight"));

  // The F key switches it on and off too.
  await page.keyboard.press("f");
  await page.waitForTimeout(500);
  await shot("03b-speaking-on"); // He speaks ("Luz. Mucho mejor.") with the flashlight in his hand.
  s = await waitFor((x) => x.flags["flashlight.on"] === true, 8000);
  check("la tecla F enciende la linterna", s.flags["flashlight.on"] === true, JSON.stringify(s.flags));
  await page.keyboard.press("f");
  s = await waitFor((x) => x.flags["flashlight.on"] === false, 8000);
  check("la tecla F la apaga", s.flags["flashlight.on"] === false, JSON.stringify(s.flags));

  // Persistence: it goes on, the page is reloaded, and it is still on.
  await dropOnOwnSlot(/Linterna/i);
  await waitFor((x) => x.flags["flashlight.on"] === true, 8000);
  await page.reload({ waitUntil: "networkidle" });
  await enter();
  s = await save();
  check("tras recargar, la linterna sigue encendida", s.flags["flashlight.on"] === true && s.inventory.includes("flashlight"), JSON.stringify(s.flags));
  await shot("05-reloaded-on");
  // The shadow of the posts with the flashlight on: David next to the second post on the right, looking at it.
  await page.mouse.click(...await mine([1250, 700]));
  await arrived();
  await hold("d", 300);
  await page.waitForTimeout(800);
  await shot("08-post-shadow-on");
  check("sin errores de consola", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("el smoke no se corta", false, String(e).slice(0, 300));
} finally {
  await browser.close();
}
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} comprobaciones`);
process.exit(failed.length ? 1 : 0);
