// Smoke de la linterna en la aventura (20.21): se coge de las cajas TODO de la mina, se enciende y
// se apaga desde el inventario, y la partida guarda su estado. Arranca con una partida preparada
// en la mina (no depende del recorrido por el pueblo).
// Uso: node e2e/smoke-flashlight-adventure.mjs [baseUrl]   (requiere el servidor de la demo)
// FLASHLIGHT_SHOTS=<carpeta> guarda capturas de David con la linterna en 4 direcciones, apagada y encendida.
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
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
});
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "es-ES" });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });

const save = () => page.evaluate((key) => {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(key) ?? "null"); } catch { /* sin partida */ }
  return { scene: s?.sceneId ?? null, inventory: (s?.inventory ?? []).filter(Boolean).map((x) => x.id), flags: s?.flags ?? {} };
}, SAVE_KEY);
const waitFor = async (predicate, timeoutMs = 20000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const s = await save();
    if (predicate(s)) return s;
    await page.waitForTimeout(200); // Sondeo del guardado automático.
  }
  return save();
};
const playerAt = () => page.getByTestId("adventure-player").getAttribute("data-player")
  .then((v) => v?.split(",").map(Number) ?? null, () => null);
// Punto de pantalla de un píxel del fondo de la mina con la cámara donde la deja David.
const mine = async ([bx, by]) => {
  await page.waitForTimeout(1200); // La cámara termina de asentarse.
  const p = (await playerAt()) ?? [0, 0, MINE_SPAWN_Z];
  const [ox, oy] = [clampTo(p[0], 0.8), clampTo((MINE_SPAWN_Z - p[2]) * Math.sin(0.24), 0.15)];
  return [640 + ((bx - 960) * UNIT - ox) * FOLLOW_PPU, 360 + ((by - 540) * UNIT + oy) * FOLLOW_PPU].map(Math.round);
};
const shot = (name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png` }).catch(() => {}) : Promise.resolve());
/** Diferencia media (0-255) entre dos capturas PNG en una región de la pantalla. */
async function regionDiff(a, b, region) {
  const [ra, rb] = await Promise.all([a, b].map((png) => sharp(png).extract(region).removeAlpha().raw().toBuffer()));
  let sum = 0;
  for (let i = 0; i < ra.length; i++) sum += Math.abs(ra[i] - rb[i]);
  return sum / ra.length;
}
/** Centro (x, px) de los píxeles que cumplen `test(r, g, b)` en una región de una captura PNG. */
async function centroidX(png, region, test) {
  const { data, info } = await sharp(png).extract(region).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let sum = 0, n = 0;
  for (let i = 0; i < info.width * info.height; i++) if (test(data[i * 3], data[i * 3 + 1], data[i * 3 + 2])) { sum += i % info.width; n++; }
  return n > 20 ? sum / n + region.left : null;
}
// Espera a que David se detenga (posición estable) tras un clic.
async function arrived(timeoutMs = 20000) {
  const start = Date.now();
  let previous = await playerAt(), since = Date.now();
  while (Date.now() - start < timeoutMs) {
    await page.waitForTimeout(200); // Muestrea la posición hasta que se estabiliza.
    const now = await playerAt();
    if (!(now && previous && now.every((v, i) => Math.abs(v - previous[i]) < 0.01))) since = Date.now();
    if (Date.now() - since >= 700) return now;
    previous = now;
  }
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
  await page.waitForTimeout(300); // Pausa deliberada sobre el mismo slot antes de soltar.
  await page.mouse.up();
};
const enter = async () => {
  await page.getByRole("button", { name: /CONTINUAR/ }).first().click();
  await page.waitForFunction(() => document.querySelector("canvas") && !document.querySelector('[aria-label="Cargando…"]'), null, { timeout: 40000 });
  await page.waitForTimeout(1500); // La escena siembra sus ítems.
};

try {
  // Partida preparada: en la mina, sin la linterna.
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
  await page.waitForTimeout(3000); // David camina hasta las cajas.
  await shot("00b-after-click");
  s = await waitFor((x) => x.inventory.includes("flashlight"));
  check("recoger la linterna de las cajas la mete en el inventario", s.inventory.includes("flashlight"), s.inventory.join());
  check("la linterna empieza apagada", !s.flags["flashlight.on"]);
  await page.waitForTimeout(2500); // La frase de la oscuridad se cierra sola (modo rápido).
  await shot("01-picked-off");

  // Los postes (20.20): David detrás del segundo poste de la derecha queda tapado; delante, no.
  // La cámara está en el tope del seguimiento en las tres posiciones, así que las capturas son comparables.
  await page.mouse.click(...await mine([1390, 640]));
  const behind = await arrived();
  const behindScreen = await mine([1390, 640]);
  const behindShot = await page.screenshot();
  await shot("06-behind-post");
  await page.mouse.click(...await mine([1300, 740]));
  await arrived();
  const sideShot = await page.screenshot();
  await page.mouse.click(...await mine([1390, 735]));
  const front = await arrived();
  const frontShot = await page.screenshot();
  await shot("06b-front-of-post");
  const torso = { left: behindScreen[0] - 14, top: behindScreen[1] - 70, width: 28, height: 50 };
  const hidden = await regionDiff(behindShot, sideShot, torso);
  const seen = await regionDiff(frontShot, sideShot, torso);
  check("detrás del poste cercano David queda tapado (píxeles)", behind && front && behind[2] < front[2] && hidden < 6 && seen > 12, `zdetrás=${behind?.[2]} zdelante=${front?.[2]} tapado=${hidden.toFixed(1)} visible=${seen.toFixed(1)}`);
  // Parallax (20.20): el tramo lejano (brillo violeta) se mueve menos que el fondo (el damero rosa).
  await page.mouse.click(...await mine([520, 800]));
  await arrived();
  await page.waitForTimeout(1500); // La cámara termina de asentarse.
  const leftShot = await page.screenshot();
  await shot("07-camera-left");
  await page.mouse.click(...await mine([1500, 780]));
  await arrived();
  await page.waitForTimeout(1500);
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
    await page.waitForTimeout(500); // Reposo: David se queda mirando hacia allí.
    await shot(`03-on-${name}`);
  }

  // Se apaga, y las cuatro direcciones sin luz.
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

  // La tecla F también la enciende y la apaga.
  await page.keyboard.press("f");
  await page.waitForTimeout(500);
  await shot("03b-speaking-on"); // Habla ("Luz. Mucho mejor.") con la linterna en la mano.
  s = await waitFor((x) => x.flags["flashlight.on"] === true, 8000);
  check("la tecla F enciende la linterna", s.flags["flashlight.on"] === true, JSON.stringify(s.flags));
  await page.keyboard.press("f");
  s = await waitFor((x) => x.flags["flashlight.on"] === false, 8000);
  check("la tecla F la apaga", s.flags["flashlight.on"] === false, JSON.stringify(s.flags));

  // Persistencia: se enciende, se recarga y sigue encendida.
  await dropOnOwnSlot(/Linterna/i);
  await waitFor((x) => x.flags["flashlight.on"] === true, 8000);
  await page.reload({ waitUntil: "networkidle" });
  await enter();
  s = await save();
  check("tras recargar, la linterna sigue encendida", s.flags["flashlight.on"] === true && s.inventory.includes("flashlight"), JSON.stringify(s.flags));
  await shot("05-reloaded-on");
  // La sombra de los postes con la linterna encendida: David junto al segundo poste de la derecha, mirando a él.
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
