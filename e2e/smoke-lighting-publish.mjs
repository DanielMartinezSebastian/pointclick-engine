// Applying settings of the tuner to the adventure: they reach a game open in another tab without moving it from its place, and removing them brings
// back those in the code. Use: node e2e/smoke-lighting-publish.mjs [base]
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { expect } from "@playwright/test";
import { smokeUrl } from "./smoke-timing.mjs";

const base = process.argv[2] ?? "http://localhost:3000";
const KEY = "pointclick.lighting.published.v1.adv-room";
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
const observe = (page) => {
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
};
async function range(page, label, value) {
  await page.getByRole("slider", { name: label, exact: true }).evaluate((input, value) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, String(value));
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}
const game = async (page) => {
  const status = page.getByTestId("adventure-player"), scene = await page.getByTestId("adventure-status").getAttribute("data-scene");
  const ambient = await status.getAttribute("data-ambient"), player = await status.getAttribute("data-player");
  return { scene, ambient: ambient ? Number(ambient) : undefined, player: player?.split(",").map((n) => Math.round(Number(n) * 100) / 100) };
};
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 }, reducedMotion: "reduce" });
  const tuner = await context.newPage(); observe(tuner);
  await tuner.goto(`${base}/lab/scene-tuner`);
  await expect(tuner.getByTestId("tuner-stage")).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  await expect(tuner.getByTestId("tuner-published")).toContainText("ajuste del código");
  const authored = JSON.parse(await tuner.getByLabel("JSON de iluminación", { exact: true }).inputValue()).lighting.ambient.intensity;
  await range(tuner, "Intensidad ambiental", .77);
  await tuner.getByRole("button", { name: "Aplicar a la aventura", exact: true }).click();
  await expect(tuner.getByTestId("tuner-published")).toContainText("ajuste aplicado");
  const stored = JSON.parse(await tuner.evaluate((key) => localStorage.getItem(key), KEY));
  assert.equal(stored.lighting.ambient.intensity, .77);
  assert.ok(stored.playerLight.when, "la linterna publicada conserva su condición narrativa");
  console.log("PASS el afinador publica el ajuste completo, con las condiciones de la historia");

  const play = await context.newPage(); observe(play);
  await play.goto(smokeUrl(`${base}/adventure`), { waitUntil: "load" });
  await play.getByRole("button", { name: /EMPEZAR|CONTINUAR/ }).first().click();
  await expect(play.getByTestId("adventure-status")).toHaveAttribute("data-scene", "adv-room", { timeout: 60000 });
  await expect.poll(async () => (await game(play))?.ambient, { timeout: 20000 }).toBe(.77);
  console.log("PASS la aventura arranca con el ajuste aplicado");

  await play.waitForTimeout(1500); // Lets the entrance to the scene end before setting the position.
  const before = await game(play);
  await range(tuner, "Intensidad ambiental", .33);
  await tuner.getByRole("button", { name: "Aplicar a la aventura", exact: true }).click();
  await expect.poll(async () => (await game(play))?.ambient, { timeout: 20000 }).toBe(.33);
  const after = await game(play);
  assert.equal(after.scene, before.scene); assert.deepEqual(after.player, before.player);
  console.log("PASS un nuevo ajuste llega a la partida abierta en otra pestaña sin mover a David");

  await tuner.getByRole("button", { name: "Retirar ajuste aplicado", exact: true }).click();
  await expect(tuner.getByTestId("tuner-published")).toContainText("ajuste del código");
  await expect.poll(async () => (await game(play))?.ambient, { timeout: 20000 }).toBe(authored);
  assert.equal(await tuner.evaluate((key) => localStorage.getItem(key), KEY), null);
  console.log("PASS retirar el ajuste devuelve la aventura al del código");

  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("PASS sin errores de consola ni de página");
} finally { await browser.close(); }
