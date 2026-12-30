import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium, devices, expect } from "@playwright/test";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3000", out = ".playwright-mcp/last-light-menu";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, locale: "es-ES" });
  const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(`${base}/demos/last-light?test`);
  const robot = page.getByTestId("last-light-title-robot");
  await expect(robot).toHaveAttribute("data-gesture", "Idle");
  await expect(robot).toHaveAttribute("data-renderer", "webgl");
  await expect(robot).toHaveAttribute("data-ready", "true");
  const graphics = await robot.evaluateHandle((canvas) => canvas.getContext("webgl2"));
  assert(await graphics.evaluate((gl) => gl && !gl.isContextLost()), "El robot debe usar el modelo 3D real");
  const robotBox = await robot.boundingBox(), startBox = await page.getByRole("button", { name: "Empezar", exact: true }).boundingBox();
  assert(robotBox.height > 700 && robotBox.x < startBox.x, "Robot grande junto al menú");
  assert(startBox.x + startBox.width < 1320, "El menú debe dejar espacio a su derecha");
  const sea = page.getByTestId("last-light-title-sea");
  await expect(sea).toBeVisible();
  await expect.poll(() => sea.evaluate((canvas) => canvas.getContext("2d").getImageData(0, 0, 1, 1).data[3])).toBe(255);
  const water = await sea.evaluate((canvas) => canvas.toDataURL());
  await expect.poll(() => sea.evaluate((canvas) => canvas.toDataURL())).not.toBe(water);
  await expect(robot).toHaveAttribute("data-gesture", "Wave", { timeout: 10000 });
  await page.screenshot({ path: `${out}/desktop-wave.png` });
  await page.getByRole("button", { name: "Opciones", exact: true }).click();
  const options = page.getByRole("dialog", { name: "Opciones", exact: true });
  await expect(options).toBeVisible(); await expect(robot).toHaveAttribute("data-frame", "0");
  await options.getByRole("group", { name: "Marco", exact: true }).getByRole("button", { name: "Marco: Estudio · realista", exact: true }).click();
  await expect(page.getByTestId("monitor")).toBeVisible();
  await options.getByRole("slider", { name: "Alejarse", exact: true }).fill("35");
  await options.getByRole("slider", { name: "Intensidad", exact: true }).fill("25");
  await page.keyboard.press("Escape"); await expect(options).toHaveCount(0);
  await page.screenshot({ path: `${out}/monitor-title.png` });
  await page.reload(); await expect(page.getByTestId("monitor")).toBeVisible();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("last-light:settings")).presentation.view.toFixed(2)), "-0.30");
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("last-light:settings")).presentation.screen), "monitor");
  await page.getByRole("button", { name: "Créditos", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Créditos", exact: true })).toContainText("Tomás Laulhé");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Cómo se juega", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Cómo se juega", exact: true })).toContainText("caminar");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Empezar", exact: true }).click();
  // Reload created a new title renderer; all title canvases must disappear when play begins.
  await expect(page.getByTestId("last-light-title-robot")).toHaveCount(0);
  await page.getByTestId("last-light-status").waitFor({ state: "attached" });
  await page.getByRole("button", { name: "Opciones", exact: true }).click();
  assert(await page.evaluate(() => window.lastLight.isPaused()), "Las opciones deben pausar la partida");
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => window.lastLight.isPaused()), false);

  // The door is tested from a real existing story point, after the room's first entry.
  await page.goto(`${base}/demos/last-light?test&debug=fuse`);
  await page.getByTestId("last-light-status").waitFor({ state: "attached" });
  const status = () => page.getByTestId("last-light-status").evaluate((el) => ({ ...el.dataset, flags: JSON.parse(el.dataset.flags) }));
  await expect.poll(async () => (await status()).locked).not.toBe("true");
  async function clickAt(x, y) {
    const r = await page.getByTestId("last-light").boundingBox(), corner = await page.evaluate(() => window.lastLightCorner());
    const k = (await status()).scene === "pier" ? 1.2 : 1.2;
    await page.mouse.click(r.x + (x * k - corner[0]) / 320 * r.width, r.y + (y * k - corner[1]) / 180 * r.height);
  }
  await expect.poll(async () => (await status()).scene).toBe("engine-room"); await page.waitForTimeout(1200);
  await clickAt(24, 90);
  await expect.poll(async () => (await status()).flags.door, { timeout: 15000 }).toBe(0);
  await page.screenshot({ path: `${out}/door-closed.png` });
  await expect.poll(async () => (await status()).locked).not.toBe("true");
  await clickAt(24, 90);
  await expect.poll(async () => (await status()).flags.door, { timeout: 15000 }).toBe(5);
  await expect.poll(async () => (await status()).locked).not.toBe("true");
  await page.screenshot({ path: `${out}/door-open.png` });
  await clickAt(24, 144);
  await expect.poll(async () => (await status()).scene, { timeout: 15000 }).toBe("pier");
  assert.equal((await status()).flags["pier.east"], true);
  await expect.poll(async () => (await status()).locked).not.toBe("true");
  await clickAt(283, 90);
  await expect.poll(async () => (await status()).scene, { timeout: 15000 }).toBe("engine-room");
  assert.equal((await status()).flags["radio.off"], true, "Salir no debe reiniciar el puzle");
  // Somebody new: an old monitor from side to side, and after the first scene it is shown whole, with how to get to it.
  const first = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: "es-ES" }); first.on("pageerror", (e) => errors.push(e.message)); await first.goto(`${base}/demos/last-light?test`);
  await expect(first.getByTestId("screen-effect")).toBeAttached(); const wide = async () => Math.round((await first.locator("[class*=display]").first().boundingBox()).width); assert.equal(await wide(), 1440);
  await first.waitForLoadState("networkidle"); await first.getByRole("button", { name: "Empezar", exact: true }).click(); await first.getByTestId("last-light-status").waitFor({ state: "attached" });
  await expect.poll(async () => { await first.keyboard.press("Space"); return first.getByText("Gira la rueda").count(); }, { timeout: 60000 }).toBe(1);
  await expect.poll(wide, { timeout: 6000 }).toBeLessThan(1000); await first.screenshot({ path: `${out}/lesson.png` }); await expect.poll(wide, { timeout: 15000 }).toBe(1440); await expect(first.getByText("Gira la rueda")).toHaveCount(0, { timeout: 6000 }); await first.close();
  const phone = await browser.newContext({ ...devices["Pixel 7"], locale: "en-GB", reducedMotion: "reduce" });
  const mobile = await phone.newPage(); mobile.on("pageerror", (e) => errors.push(e.message));
  await mobile.goto(`${base}/demos/last-light`);
  await expect(mobile.getByTestId("last-light-title-robot")).toHaveAttribute("data-frame", "0");
  await expect(mobile.getByTestId("last-light-title-sea")).toBeVisible();
  await expect(mobile.getByRole("button", { name: "Start", exact: true })).toBeVisible();
  assert(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await mobile.getByRole("button", { name: "Options", exact: true }).click();
  await expect(mobile.getByRole("dialog", { name: "Options", exact: true })).toBeVisible();
  await mobile.keyboard.press("Escape");
  await mobile.screenshot({ path: `${out}/phone.png` });
  const meta = JSON.parse(await readFile("apps/web-demo/public/assets/demos/last-light/title/robot.json", "utf8"));
  assert.deepEqual(meta.moves.map((move) => move.name), ["Idle", "Wave", "ThumbsUp", "Yes"]);
  const leftEdges = [];
  for (let i = 0; i < 6; i++) {
    const { data, info } = await sharp(`apps/web-demo/public/assets/demos/last-light/door-inside/${i}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height], [70, 144]);
    assert(data.some((value, index) => index % 4 === 3 && value === 255));
    let left = info.width;
    for (let p = 3; p < data.length; p += 4) {
      assert(data[p] === 0 || data[p] === 255, "Alfa binario en todos los estados de la puerta");
      if (data[p]) left = Math.min(left, ((p - 3) / 4) % info.width);
    }
    leftEdges.push(left);
  }
  assert(leftEdges[5] < leftEdges[0], "La hoja abierta debe sobresalir delante de la jamba izquierda");
  assert.deepEqual(errors, []);
  console.log("PASS Last Light: robot con gestos, menú lateral, opciones, pausa, marcos persistentes, móvil, puerta abre/cierra y salida con regreso sin perder el puzle");
} finally { await browser.close(); }
