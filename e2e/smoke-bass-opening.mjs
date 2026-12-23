// Prueba funcional sin capturas. Requiere npm run dev; no compara con el original.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({ headless: true, args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`); });
const status = page.getByTestId("bass-status");
const player = page.getByTestId("bass-player");
const scene = () => status.getAttribute("data-scene");
const position = () => player.getAttribute("data-player");
const quiet = async () => await player.getAttribute("data-walking") === "false"
  && await status.getAttribute("data-speech") === "off"
  && await status.getAttribute("data-locked") === "false"
  && await status.getAttribute("data-animating") === "false";
async function click(x, y, button = "right") {
  const b = await page.getByTestId("bass-ref").boundingBox();
  await page.mouse.click(b.x + x * b.width / 320, b.y + y * b.height / 192, { button });
}
async function pick(slot) {
  const b = await page.getByTestId("bass-ref").boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + 0.5 * b.height / 192);
  await page.waitForTimeout(150);
  await click(40 + slot * 24, 12, "left");
}
async function settle() {
  for (let i = 0; i < 160; i++) {
    if (await status.getAttribute("data-speech") === "on") await click(160, 30, "left");
    if (i > 8 && await quiet()) {
      await page.waitForTimeout(500);
      if (await quiet()) return;
    }
    await page.waitForTimeout(150);
  }
  throw new Error(`No termina el paseo: ${await scene()} ${await position()}`);
}
try {
  await page.goto(`${process.argv[2] ?? "http://localhost:3000"}/demos/bass-opening`, { timeout: 60000 });
  // Ejecuta todos los pasos y decodifica el audio real, acelerando solo esta introducción.
  const skipIntro = process.env.BASS_OPENING_SKIP_INTRO === "1";
  await page.evaluate(() => {
    const timeout = window.setTimeout, interval = window.setInterval;
    const play = HTMLMediaElement.prototype.play;
    window.__introVoicesEnded = 0;
    window.setTimeout = (fn, ms, ...args) => timeout(fn, ms > 100 ? ms / 20 : ms, ...args);
    window.setInterval = (fn, ms, ...args) => interval(fn, ms / 20, ...args);
    HTMLMediaElement.prototype.play = function () {
      this.playbackRate = 16;
      this.addEventListener("ended", () => window.__introVoicesEnded++, { once: true });
      return play.call(this);
    };
    window.__restoreIntroClock = () => {
      window.setTimeout = timeout;
      window.setInterval = interval;
      HTMLMediaElement.prototype.play = play;
    };
  });
  await page.getByRole("button", { name: "Empezar", exact: true }).click();
  await page.getByTestId("cutscene").waitFor();
  if (skipIntro) await page.keyboard.press("Escape");
  await status.waitFor({ state: "attached", timeout: 180000 });
  const voicesEnded = await page.evaluate(() => { window.__restoreIntroClock(); return window.__introVoicesEnded; });
  if (!skipIntro) assert.ok(voicesEnded > 70, `Solo terminaron ${voicesEnded} voces`);
  console.log(skipIntro ? "introducción saltada" : `introducción completa: ${voicesEnded} voces decodificadas`);
  await settle();
  console.log("inicio", await scene(), await position());
  assert.equal(await scene(), "bass-s0-high");
  assert.equal(await status.getAttribute("data-character"), "opening-foster");
  assert.ok(Math.abs(Number(await player.getAttribute("data-height")) - 56) < 0.1);
  await click(24, 70);
  await settle();
  console.log("barra", await scene(), await position());
  await pick(1);
  await click(280, 60, "left");
  await settle();
  console.log("cornisa", await scene(), await position());
  assert.equal(await scene(), "bass-s1");
  await click(66, 75);
  await settle();
  console.log("regreso", await scene(), await position());
  assert.equal(await scene(), "bass-s0-high");
  await click(56, 73);
  await settle();
  console.log("escalera", await scene(), await position());
  assert.equal(await scene(), "bass-s0-low");
  assert.equal(await status.getAttribute("data-character"), "opening-mini");
  assert.ok(Math.abs(Number(await player.getAttribute("data-height")) - 28) < 0.1);
  const [lowX, lowY] = (await position()).split(",").map(Number);
  // La gravedad asienta el cuerpo hasta dos píxeles por debajo del centro inicial.
  assert.ok(Math.abs(lowX - 64) < 1 && Math.abs(lowY - 174.8) < 3, `La aparición inferior se desplazó: ${lowX},${lowY}`);
  if (process.env.BASS_OPENING_SHOT) await page.screenshot({ path: process.env.BASS_OPENING_SHOT });
  await click(72, 176);
  await settle();
  assert.equal(await scene(), "bass-s0-high");
  assert.equal(await status.getAttribute("data-character"), "opening-foster");
  await click(56, 73);
  await settle();
  assert.equal(await scene(), "bass-s0-low");
  await click(269, 130);
  await settle();
  console.log("nave", await scene(), await position());
  assert.equal(await scene(), "bass-s2");
  await pick(0);
  await click(192, 166, "left");
  await page.getByRole("button", { name: "Reiniciar", exact: true }).waitFor({ timeout: 25000 });
  console.log("final: Joey reactivado");
  await page.getByRole("button", { name: "Reiniciar", exact: true }).click();
  await page.getByRole("button", { name: "Empezar", exact: true }).click();
  await page.getByTestId("cutscene").waitFor();
  await page.keyboard.press("Escape");
  await status.waitFor({ state: "attached" });
  await settle();
  assert.equal(await scene(), "bass-s0-high");
  console.log("reinicio: pasarela y guion inicial");
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
