// Smoke de la linterna en la aventura (20.21): se coge de las cajas TODO de la mina, se enciende y
// se apaga desde el inventario, y la partida guarda su estado. Arranca con una partida preparada
// en la mina (no depende del recorrido por el pueblo).
// Uso: node e2e/smoke-flashlight-adventure.mjs [baseUrl]   (requiere el servidor de la demo)
// FLASHLIGHT_SHOTS=<carpeta> guarda capturas de David con la linterna en 4 direcciones, apagada y encendida.
import { chromium } from "playwright";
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
  check("sin errores de consola", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("el smoke no se corta", false, String(e).slice(0, 300));
} finally {
  await browser.close();
}
const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} comprobaciones`);
process.exit(failed.length ? 1 : 0);
