// Plaza v6: assets alineados, parallax, luz, oclusión y accesos con cámara cercana.
import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import sharp from "sharp";
import { chromium } from "playwright";
import { TOWN_FOLLOW, townBg, townPosition } from "./town-v6-layout.mjs";

const base = process.argv.find((arg) => /^https?:/.test(arg)) ?? "http://localhost:3000";
const out = ".playwright-mcp/town-v6";
await mkdir(out, { recursive: true });
const assets = "apps/web-demo/public/assets/adventure/background/town-v6";
const [original, near] = await Promise.all(["base", "near"].map((name) => sharp(`${assets}/${name}.png`).ensureAlpha().raw().toBuffer()));
const pixel = (data, x, y) => [...data.subarray((y * 1672 + x) * 4, (y * 1672 + x) * 4 + 4)];
assert.equal(pixel(near, 800, 30)[3], 0, "cielo transparente");
assert.equal(pixel(near, 50, 30)[3], 255, "damero opaco");
for (const [x, y] of [[350, 280], [1250, 100], [800, 300]]) assert.deepEqual(pixel(near, x, y), pixel(original, x, y), "arquitectura original intacta");
console.log("PASS alfa de cielo, damero protegido y píxeles originales en arquitectura");

const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [];
async function open(position, flags = {}, viewport = { width: 1280, height: 720 }, waypoints = [], inventory = []) {
  const context = await browser.newContext({ viewport, locale: "es-ES", reducedMotion: "reduce", isMobile: viewport.width < 900, hasTouch: viewport.width < 900 });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`); });
  await context.addInitScript(({ position, flags, inventory }) => {
    localStorage.setItem("pointclick-save", "other-demo-sentinel");
    localStorage.setItem("adventure:pointclick-save", JSON.stringify({ version: 1, sceneId: "adv-town", playerPosition: position,
      inventory: [...inventory, ...Array(10 - inventory.length).fill(null)], placedItems: [], seededSceneIds: [], visitedSceneIds: ["adv-room", "adv-town"], flags: { "intro.done": true, "door.fixed": true, ...flags } }));
  }, { position: townPosition(...position), flags, inventory });
  await page.goto(`${base}/adventure?test=fast&lighting=medium`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /CONTINUAR/ }).first().click();
  await page.getByTestId("adventure-status").waitFor({ state: "attached", timeout: 60000 });
  await page.waitForFunction(() => document.querySelector("canvas") && !document.querySelector('[aria-label="Cargando…"]'), null, { timeout: 60000 });
  await page.waitForTimeout(3000);
  // La hidratación de la aventura restaura escena/flags, pero no playerPosition.
  // Se llega a cada punto con controles reales desde el spawn, sin teletransporte.
  const player = async () => (await page.getByTestId("adventure-player").getAttribute("data-player")).split(",").map(Number);
  for (const point of [...waypoints, position]) {
  const desired = townPosition(...point);
  for (const axis of [0, 2]) for (let step = 0; step < 12; step++) {
    await page.waitForTimeout(1700);
    const current = await player();
    if (Math.abs(desired[axis] - current[axis]) < .3) break;
    const goal = [...current]; goal[axis] = desired[axis];
    const box = await page.locator("canvas").boundingBox(), aspect = box.width / box.height;
    const height = Math.min(19.28 - 2 * TOWN_FOLLOW.y, (19.28 * 16 / 9 - 2 * TOWN_FOLLOW.x) / aspect);
    const ppu = box.height / height, clamp = (v, max) => Math.max(-max, Math.min(max, v));
    const ox = clamp(current[0], TOWN_FOLLOW.x), oy = clamp((TOWN_FOLLOW.spawnZ - current[2]) * Math.sin(.24), TOWN_FOLLOW.y);
    // Los clics intersectan el plano y=-2.5, no la parte superior del colisionador (-2.3).
    const viewY = (-2.5 - 5.4) * Math.cos(-.24) + (goal[2] - 25) * Math.sin(-.24);
    const x = box.width / 2 + (goal[0] - ox) * ppu, y = box.height / 2 - (viewY - oy) * ppu;
    // x≥160 evita la mochila de la esquina, también cuando el destino aún queda fuera de cámara.
    await page.mouse.click(box.x + Math.max(160, Math.min(box.width - 100, x)), box.y + Math.max(90, Math.min(box.height - 30, y)));
    let previous = await player(), stable = 0;
    for (let n = 0; n < 100 && stable < 4; n++) {
      await page.waitForTimeout(150);
      const next = await player();
      stable = next.every((v, i) => Math.abs(v - previous[i]) < .005) ? stable + 1 : 0;
      previous = next;
    }
    if (step === 11) {
      await page.screenshot({ path: `${out}/navigation-failure.png` });
      throw new Error(`No llega a ${position}; posición ${await player()}`);
    }
  }
  }
  await page.waitForTimeout(1800);
  return { page, context };
}
const scene = (p) => p.getByTestId("adventure-status").getAttribute("data-scene");
async function push(page, key, target) {
  await page.locator("canvas").focus();
  await page.keyboard.down(key);
  try {
    await page.waitForFunction((id) => document.querySelector('[data-testid="adventure-status"]')?.dataset.scene === id, target, { timeout: 15000 });
  } finally { await page.keyboard.up(key); }
  assert.equal(await scene(page), target);
  assert.equal(await page.evaluate(() => localStorage.getItem("pointclick-save")), "other-demo-sentinel");
}
try {
  if (process.argv.includes("--mine-interaction")) {
    const { page, context } = await open([350, 435], { "hint.postit": true, "note.given": true }, { width: 1280, height: 720 }, [], [
      { id: "sticky-note", name: "item.sticky-note", spriteUrl: "/assets/adventure/items/sticky-note.png", quantity: 1 },
    ]);
    const minePoint = async () => {
      const p = (await page.getByTestId("adventure-player").getAttribute("data-player")).split(",").map(Number);
      const [bx, by] = townBg(350, 295), clamp = (v, max) => Math.max(-max, Math.min(max, v));
      const ppu = 720 / Math.min(19.28 - 2 * TOWN_FOLLOW.y, (19.28 * 16 / 9 - 2 * TOWN_FOLLOW.x) / (16 / 9));
      return [640 + ((bx - 960) * 19.28 / 1080 - clamp(p[0], TOWN_FOLLOW.x)) * ppu,
        360 + ((by - 540) * 19.28 / 1080 + clamp((TOWN_FOLLOW.spawnZ - p[2]) * Math.sin(.24), TOWN_FOLLOW.y)) * ppu];
    };
    await page.mouse.move(...await minePoint()); await page.waitForTimeout(500);
    console.log("mine target", await minePoint(), "cursor", await page.locator("canvas").evaluate((c) => c.style.cursor));
    await page.mouse.click(...await minePoint());
    await page.getByRole("menuitem", { name: /Mirar/ }).click({ timeout: 5000 });
    await page.waitForTimeout(2500);
    await page.getByRole("button", { name: "Abrir mochila", exact: true }).click();
    const slot = page.getByRole("button", { name: /Slot.*Pósit/ });
    const box = await slot.boundingBox(); assert(box);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down();
    await page.mouse.move(...await minePoint(), { steps: 25 });
    await page.waitForTimeout(400); await page.mouse.up();
    try { await page.waitForFunction(() => JSON.parse(localStorage.getItem("adventure:pointclick-save"))?.flags["backlog.open"] === true, null, { timeout: 20000 }); }
    finally { await page.screenshot({ path: `${out}/mine-interaction-result.png` }); console.log("mine save", await page.evaluate(() => localStorage.getItem("adventure:pointclick-save"))); }
    assert.deepEqual(errors, []); await context.close();
    console.log("PASS interacción de la mina: menú y pósit real abren la puerta");
  } else if (process.argv.includes("--occlusion")) {
    const captures = [];
    for (const [name, position, waypoints] of [
      ["crate-behind", [510, 520], [[700, 650], [700, 520]]],
      ["crate-front", [510, 650], []], ["house-roof", [1300, 445], []],
    ]) {
      const { page, context } = await open(position, {}, { width: 1280, height: 720 }, waypoints);
      const player = (await page.getByTestId("adventure-player").getAttribute("data-player")).split(",").map(Number);
      await page.screenshot({ path: `${out}/${name}.png` }); captures.push({ name, player });
      await context.close();
    }
    const sample = async ({ name, player }, bounds) => {
      const clamp = (v, max) => Math.max(-max, Math.min(max, v));
      const ox = clamp(player[0], TOWN_FOLLOW.x), oy = clamp((TOWN_FOLLOW.spawnZ - player[2]) * Math.sin(.24), TOWN_FOLLOW.y);
      const ppu = 720 / Math.min(19.28 - 2 * TOWN_FOLLOW.y, (19.28 * 16 / 9 - 2 * TOWN_FOLLOW.x) / (16 / 9));
      const [bx, by] = townBg(bounds[0], bounds[1]);
      return sharp(`${out}/${name}.png`).extract({ left: Math.round(640 + ((bx - 960) * 19.28 / 1080 - ox) * ppu),
        top: Math.round(360 + ((by - 540) * 19.28 / 1080 + oy) * ppu),
        width: Math.round(bounds[2] * 1920 / 1672 * 19.28 / 1080 * ppu), height: Math.round(bounds[3] * 1080 / 941 * 19.28 / 1080 * ppu) }).removeAlpha().raw().toBuffer();
    };
    const diff = async (bounds) => {
      const [a, b] = await Promise.all(captures.slice(0, 2).map((shot) => sample(shot, bounds)));
      return a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
    };
    const legs = await diff([500, 500, 19, 15]), head = await diff([500, 405, 20, 15]);
    assert(legs < 10 && head > 10, `oclusión de la caja: piernas=${legs}, cabeza=${head}`);
    assert.deepEqual(errors, []);
    console.log(`PASS caja tapa las piernas y deja ver la cabeza: ${legs.toFixed(2)}/${head.toFixed(2)}; tejado capturado`);
  } else {
  for (const [name, position, flags] of [
    ["center", [850, 620], {}], ["left-locked", [350, 435], {}],
    ["left-open", [350, 435], { "backlog.open": true, "glitch.fixed": true }],
    ["right-house", [1230, 485], {}], ["left-night", [350, 435], { "exterior.night": true }],
    ["left-fog", [350, 435], { "exterior.fog": true }],
  ]) {
    const { page, context } = await open(position, flags);
    await page.screenshot({ path: `${out}/${name}.png` });
    assert.equal(await scene(page), "adv-town");
    console.log(`PASS captura ${name}: recorrido real hasta ${position}`);
    await context.close();
  }
  const difference = async (a, b, rect) => {
    const images = await Promise.all([a, b].map((name) => sharp(`${out}/${name}.png`).extract(rect).removeAlpha().raw().toBuffer()));
    return images[0].reduce((sum, v, i) => sum + Math.abs(v - images[1][i]), 0) / images[0].length;
  };
  const skyRect = { left: 940, top: 20, width: 100, height: 65 };
  const night = await difference("left-locked", "left-night", skyRect);
  const fog = await difference("left-locked", "left-fog", skyRect);
  assert(night > 1 && fog > 1, `cielo reacciona a noche/niebla: ${night}/${fog}`);
  console.log(`PASS extremos de cámara y atmósfera de cielo reutilizado: noche=${night.toFixed(2)}, niebla=${fog.toFixed(2)}`);
  for (const [position, flags, key, target] of [
    [[350, 435], { "backlog.open": true }, "w", "adv-mine"],
    [[300, 610], { "glitch.fixed": true }, "a", "adv-engine"],
    [[1200, 485], {}, "w", "adv-room"],
  ]) {
    const { page, context } = await open(position, flags);
    await push(page, key, target); await context.close();
    console.log(`PASS acceso de la plaza a ${target} con movimiento real`);
  }
  const { page, context } = await open([850, 620], {}, { width: 844, height: 390 });
  await page.screenshot({ path: `${out}/mobile-landscape.png` });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await context.close();
  assert.deepEqual(errors, []);
  console.log("PASS móvil horizontal sin desbordes, assets sin 404 y sin errores de consola/página");
  await readFile(`${assets}/manifest.json`); // El paquete publicado incluye su procedencia y dimensiones reales.
  }
} finally { await browser.close(); }
