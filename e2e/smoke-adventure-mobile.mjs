// A real touch run (CDP), with separate games for the dialogue and the ending.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { smokeUrl, reportDuration } from "./smoke-timing.mjs";
import { expect } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000";
const output = ".playwright-mcp/adventure-mobile";
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = "1";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
const save = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("adventure:pointclick-save") ?? "null"));
const player = (page) => page.getByTestId("adventure-player").getAttribute("data-player").then((v) => v?.split(",").map(Number));
async function quiet(page) {
  await expect(page.getByTestId("adventure-status")).toHaveAttribute("data-speech", "off", { timeout: 60000 });
  // The second line of the intro may start after closing the first.
  await expect.poll(async () => { await page.waitForTimeout(300); return page.getByTestId("adventure-status").getAttribute("data-speech"); }, { timeout: 60000 }).toBe("off");
}
async function settled(page) {
  let previous, stable = 0;
  await expect.poll(async () => {
    const now = await player(page);
    stable = now && previous && now.every((n, i) => Math.abs(n - previous[i]) < .005) ? stable + 1 : 0;
    previous = now; return stable;
  }, { timeout: 30000, intervals: [200] }).toBeGreaterThanOrEqual(4);
}
/**
 * Point of the screen of a pixel of the background with the real camera (`__advBgToScreen`, test mode). The game takes the whole screen and the
 * camera follows David: held upright only a strip of the background is seen, so if the point is outside, David walks towards it and it is measured
 * again.
 */
async function point(page, [x, y]) {
  const { width: W, height: H } = page.viewportSize();
  for (let i = 0; i < 10; i++) {
    const [sx, sy] = await page.evaluate(([x, y]) => window.__advBgToScreen(x, y), [x, y]);
    // Inside the view and away from the corners of the backpack and the fixed joystick. An object that peeps in at the edge (less than 80 px) is
    // touched by its visible part, as the player would.
    const cx = Math.min(W - 30, Math.max(30, sx));
    const underUi = sy > H - 160 && (cx < 160 || cx > W - 160);
    if (Math.abs(cx - sx) < 80 && sy > 60 && sy < H - 12 && !underUi) return [cx, sy];
    // He walks that way along the low strip of the floor (further up there are walls with hotspots); if the point is below the view, lower down, away
    // from the backpack and the fixed joystick.
    const below = sy > H - 12;
    const ty = below ? H * .88 : H * .8;
    const margin = below ? 170 : W * .2;
    await page.touchscreen.tap(Math.min(W - margin, Math.max(margin, sx)), ty);
    if (await page.getByRole("menuitem").count()) await page.keyboard.press("Escape");
    await settled(page);
  }
  throw new Error(`El punto del fondo ${x},${y} no entra en la vista`);
}
const tap = async (page, p) => page.touchscreen.tap(...await point(page, p));
async function targets(locator) {
  for (const element of await locator.all()) {
    if (!await element.isVisible()) continue;
    await element.scrollIntoViewIfNeeded();
    const b = await element.boundingBox();
    assert(b.width >= 44 && b.height >= 44, `Objetivo menor de 44 px: ${await element.textContent()} ${JSON.stringify(b)}`);
    const viewport = element.page().viewportSize();
    assert(b.x >= -1 && b.y >= -1 && b.x + b.width <= viewport.width + 1 && b.y + b.height <= viewport.height + 1, `Objetivo fuera de pantalla: ${JSON.stringify(b)}`);
  }
}
async function ready(page) {
  await page.locator("canvas").waitFor({ timeout: 60000 });
  await expect(page.locator('[aria-label="Cargando…"]')).toHaveCount(0, { timeout: 60000 });
}
async function enter(page) {
  await page.goto(smokeUrl(`${base}/adventure`), { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /EMPEZAR|CONTINUAR/ }).tap();
  await ready(page);
}
async function fixture(page, sceneId, flags) {
  await page.evaluate(({ sceneId, flags }) => {
    localStorage.setItem("adventure:pointclick-save", JSON.stringify({ version: 1, sceneId, flags: { "intro.done": true, ...flags }, inventory: Array(9).fill(null), placedItems: [], seededSceneIds: ["adv-room", "adv-town", "adv-backlog", "adv-engine", "adv-heap"], visitedSceneIds: [sceneId] }));
  }, { sceneId, flags });
  await enter(page);
  await expect(page.getByTestId("adventure-status")).toHaveAttribute("data-scene", sceneId);
}
async function touchDrag(page, from, to, hold = false) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const send = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 }] });
    await send("touchStart", ...from);
    for (let i = 1; i <= 20; i++) await send("touchMove", from[0] + (to[0] - from[0]) * i / 20, from[1] + (to[1] - from[1]) * i / 20);
    if (hold) await page.waitForTimeout(650); // Holding the joystick to one side is the gesture being tested.
    else await page.waitForTimeout(300); // A deliberate pause before dropping the item on the target.
    await send("touchEnd", ...to);
  } finally { await cdp.detach(); }
}
try {
  for (const [name, width, height] of [["portrait", 390, 844], ["landscape", 844, 390]]) {
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, locale: "es-ES" });
    try {
      const page = await context.newPage();
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
      page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
      await page.goto(smokeUrl(`${base}/adventure`), { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "English", exact: true }).tap();
      await expect(page.getByRole("button", { name: "START", exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Español", exact: true }).tap();
      await targets(page.locator("main button"));
      await page.screenshot({ path: `${output}/${name}-after-intro.png` });
      await page.getByRole("button", { name: "EMPEZAR", exact: true }).tap(); await ready(page);
      await page.screenshot({ path: `${output}/${name}-after-speech.png` });
      await quiet(page);
      // The game takes the whole screen either way it is held (the camera follows David).
      const b = await page.getByTestId("adventure-stage").boundingBox();
      assert(Math.abs(b.width - width) < 1 && Math.abs(b.height - height) < 1, JSON.stringify(b));
      const initial = await player(page);
      await tap(page, [1200, 1000]);
      await expect.poll(async () => Math.abs((await player(page))[0] - initial[0]), { timeout: 20000 }).toBeGreaterThan(.3);
      await settled(page);
      const still = await player(page); await page.waitForTimeout(900); // A window to notice trembling at rest.
      assert((await player(page)).every((n, i) => Math.abs(n - still[i]) < .01), "Temblor de posición tras el paseo");
      const joystick = page.locator(".pce-controls-stick"); await expect(joystick).toBeVisible();
      await targets(joystick);
      const jb = await joystick.boundingBox(), center = [jb.x + jb.width / 2, jb.y + jb.height / 2];
      const beforeStick = await player(page);
      await touchDrag(page, center, [center[0] - 25, center[1]], true);
      await expect.poll(async () => Math.abs((await player(page))[0] - beforeStick[0]), { timeout: 15000 }).toBeGreaterThan(.1);
      await settled(page);
      // Floating joystick: a long press on the game brings it up under the finger, and it moves David.
      const beforeFloat = await player(page);
      {
        const cdp = await page.context().newCDPSession(page);
        const send = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y, id: 1 }] });
        const [fx, fy] = [width * .45, height * .5];
        await send("touchStart", fx, fy);
        await page.waitForTimeout(550); // Longer than the long press (350 ms).
        await expect(page.getByTestId("floating-joystick")).toHaveCount(1);
        for (let i = 1; i <= 5; i++) await send("touchMove", fx - 12 * i, fy);
        await page.waitForTimeout(900); // Holding the stick to one side is the gesture being tested.
        await send("touchEnd", 0, 0);
        await cdp.detach();
      }
      await expect(page.getByTestId("floating-joystick")).toHaveCount(0);
      await expect.poll(async () => beforeFloat[0] - (await player(page))[0], { timeout: 15000 }).toBeGreaterThan(.3);
      await settled(page);
      // David is still on the screen after moving (the camera follows him).
      const feet = await player(page);
      const [px, py] = await page.evaluate((p) => window.__advWorldToScreen(p[0], p[1], p[2]), feet);
      assert(px > 0 && px < width && py > 0 && py < height, `David fuera de pantalla: ${px},${py}`);
      await tap(page, [720, 880]);
      await expect.poll(async () => (await save(page)).inventory.filter(Boolean).map((s) => s.id), { timeout: 30000 }).toContain("duck-beak");
      await quiet(page);
      console.log(`PASS ${name}: paseo, reposo, joystick fijo y flotante, David en pantalla y recogida del pico`);
      await tap(page, [1650, 630]);
      await expect.poll(async () => (await save(page)).inventory.filter(Boolean).map((s) => s.id), { timeout: 30000 }).toContain("semicolon");
      await quiet(page);
      // Before opening the backpack, the computer in sight (held upright, David has to get closer).
      await point(page, [280, 455]);
      await page.getByRole("button", { name: "Abrir mochila", exact: true }).tap();
      const slot = page.getByRole("button", { name: /Slot.*Punto y coma/i }); await expect(slot).toBeVisible();
      // The panel scrolls to reach every control and slot lying down.
      await slot.scrollIntoViewIfNeeded();
      await targets(page.getByRole("button", { name: /Slot/ }));
      await slot.scrollIntoViewIfNeeded();
      await page.screenshot({ path: `${output}/${name}-after-inventory.png` });
      const sb = await slot.boundingBox();
      await touchDrag(page, [sb.x + sb.width / 2, sb.y + sb.height / 2], await point(page, [280, 455]));
      await expect.poll(async () => (await save(page)).flags["door.fixed"], { timeout: 30000 }).toBe(true);
      await quiet(page);
      await expect(page.getByRole("button", { name: "Abrir mochila", exact: true })).toBeVisible();
      console.log(`PASS ${name}: arrastrar el punto y coma repara la puerta y cierra la mochila`);
      await tap(page, [280, 455]); await expect(page.getByRole("menuitem").first()).toBeVisible({ timeout: 30000 });
      await targets(page.getByRole("menuitem"));
      await page.screenshot({ path: `${output}/${name}-after-menu.png` });
      await page.getByRole("menuitem", { name: "Mirar", exact: true }).tap(); await quiet(page);
      console.log(`PASS ${name}: idioma, escena completa, paseo, reposo sin temblor, joystick, pico, mochila y arrastre táctil, menú ≥44px`);

      await fixture(page, "adv-backlog", {});
      await tap(page, [515, 465]);
      await page.getByRole("menuitem", { name: "Hablar", exact: true }).tap();
      const option = page.getByRole("option", { name: /por qué no vuelves/ });
      await expect(option).toBeVisible({ timeout: 60000 }); await targets(page.getByRole("option"));
      await page.screenshot({ path: `${output}/${name}-after-dialogue.png` });
      await option.tap();
      await expect.poll(async () => (await save(page)).inventory.filter(Boolean).map((s) => s.id), { timeout: 30000 }).toContain("null-pointer");
      console.log(`PASS ${name}: opción de diálogo táctil entrega el puntero nulo`);

      await fixture(page, "adv-engine", { "programmer.awake": true, "leak.fixed": true });
      await tap(page, [1050, 445]);
      await page.getByRole("menuitem", { name: "Usar", exact: true }).tap();
      const credits = page.getByTestId("adventure-credits"); await expect(credits).toBeVisible({ timeout: 90000 });
      await page.screenshot({ path: `${output}/${name}-after-credits.png` });
      const back = credits.getByRole("button", { name: /Seguir explorando/i });
      await back.scrollIntoViewIfNeeded(); await targets(credits.getByRole("button"));
      await back.tap(); await expect(credits).toHaveCount(0);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      console.log(`PASS ${name}: créditos accesibles, cierre táctil y sin desbordamiento horizontal`);
    } finally { await context.close(); }
  }
  assert.deepEqual(errors, []); console.log("PASS sin errores de página, consola ni recursos");
} finally {
  await browser.close();
  reportDuration();
}
