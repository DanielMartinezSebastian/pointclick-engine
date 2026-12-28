import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { expect } from "@playwright/test";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3000", output = ".playwright-mcp/placeholders";
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = "1";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
const floorZ = (row) => Math.round((25 + ((540 - row) * 19.28 / 1080 - (-2.3 - 5.4) * Math.cos(.24)) / -Math.sin(.24)) * 100) / 100;

async function translucentPixels(on, actor, empty, rect) {
  const [a, b, c] = await Promise.all([on, actor, empty].map((image) => sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true })));
  let visible = 0, tinted = 0;
  for (let y = 0; y < a.info.height; y++) for (let x = 0; x < a.info.width; x++) {
    const u = (x / a.info.width - rect[0]) / rect[2], v = (y / a.info.height - rect[1]) / rect[3];
    if (u < .12 || u > .61 || v < .24 || v > .68) continue;
    const i = (y * a.info.width + x) * a.info.channels;
    const difference = (first, second) => Math.max(...[0, 1, 2].map((channel) => Math.abs(first.data[i + channel] - second.data[i + channel])));
    if (difference(b, c) > 40) {
      if (difference(a, c) > 15) visible++;
      if (difference(a, b) > 8) tinted++;
    }
  }
  assert(visible > 40, `David debe verse a través de la cara (${visible})`);
  assert(tinted > 40, `la cara translúcida debe teñir a David (${tinted})`);
  return { visible, tinted };
}
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1100 }, locale: "es-ES" });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  const stage = page.getByTestId("foreground-stage");
  const position = async () => (await stage.getAttribute("data-player") ?? "0,0").split(",").map(Number);
  const grounded = async () => {
    let stable = 0;
    await expect.poll(async () => {
      stable = Math.abs(Number(await stage.getAttribute("data-player-y")) + 1.35) < .08 ? stable + 1 : 0;
      return stable;
    }, { timeout: 15000, intervals: [250] }).toBeGreaterThanOrEqual(3);
  };
  const grab = async (name) => { await page.waitForTimeout(500); return stage.screenshot({ path: `${output}/${name}.png` }); };
  // Tres cajas distintas: dos SVG compartidos con suelo limpio, huella y orden propios.
  for (const test of [
    { scene: "adv-town", tag: "town", button: "Detrás del placeholder", center: "Volver al inicio", toggle: "Mostrar objetos", id: "town-placeholder", row: 600, x: -6.43, wallBack: 625, wallFront: 715, escape: "d", escapeX: -2.3 },
    { scene: "mine", tag: "mine-grey", button: "Detrás del placeholder", center: "Volver al centro", toggle: "Ver cajas transparentes", id: "mine-placeholder", row: 610, x: -6.69, wallBack: 635, wallFront: 710, escape: "d", escapeX: -2.3 },
    { scene: "mine", tag: "mine-cyan", button: "Detrás de la caja cian", center: "Volver al centro", toggle: "Ver cajas transparentes", id: "mine-collision-box", row: 725, x: 10.18, wallBack: 735, wallFront: 795, escape: "a", escapeX: 5.8 },
  ]) {
    await page.goto(`${base}/lab/foreground?scene=${test.scene}`);
    await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 60000 });
    const teleport = async () => {
      await page.getByRole("button", { name: test.button, exact: true }).click();
      await expect.poll(async () => { const [x, z] = await position(); return Math.abs(x - test.x) < .1 && Math.abs(z - floorZ(test.row)) < .1; }).toBe(true);
      await grounded();
    };
    await teleport();
    const on = await grab(`${test.tag}-behind-on`);
    const toggle = page.getByRole("checkbox", { name: test.toggle, exact: true });
    await toggle.uncheck();
    const actor = await grab(`${test.tag}-behind-hidden`);
    await page.getByRole("button", { name: test.center, exact: true }).click();
    await expect.poll(async () => Math.abs((await position())[0] - test.x) > 1).toBe(true);
    await grounded();
    const empty = await grab(`${test.tag}-empty`);
    await toggle.check();
    await page.getByText("Datos de planos", { exact: true }).click();
    const planes = JSON.parse((await page.getByRole("textbox", { name: "Planos de primer plano", exact: true }).inputValue()).slice("planes: ".length, -1));
    const box = planes.find((p) => p.id === test.id);
    const counts = await translucentPixels(on, actor, empty, box.rect);
    console.log(`PASS ${test.tag}: David visible (${counts.visible} píxeles) y teñido (${counts.tinted}) por la cara transparente`);

    await teleport();
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.down("s");
    try {
      await expect.poll(async () => (await position())[1], { timeout: 10000 }).toBeGreaterThan(floorZ(test.row) + .2);
      let previous, stable = 0;
      await expect.poll(async () => {
        const z = (await position())[1]; stable = previous !== undefined && Math.abs(z - previous) < .03 ? stable + 1 : 0; previous = z; return stable;
      }, { timeout: 10000, intervals: [250] }).toBeGreaterThanOrEqual(3);
    } finally { await page.keyboard.up("s"); }
    const stopped = await position();
    assert(stopped[1] < floorZ(test.wallBack) - .05, `${test.tag}: el personaje no debe atravesar la huella (${stopped})`);
    await grab(`${test.tag}-collision`);
    // Rodear el costado y alcanzar el frente: el collider no encierra al personaje.
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.down(test.escape);
    try { await expect.poll(async () => { const x = (await position())[0]; return test.escape === "d" ? x > test.escapeX : x < test.escapeX; }, { timeout: 10000 }).toBe(true); }
    finally { await page.keyboard.up(test.escape); }
    await page.keyboard.down("s");
    try { await expect.poll(async () => (await position())[1], { timeout: 10000 }).toBeGreaterThan(floorZ(test.wallFront) + 1.5); }
    finally { await page.keyboard.up("s"); }
    await grab(`${test.tag}-around-front`);
    console.log(`PASS ${test.tag}: colisión real por detrás y recorrido libre alrededor hasta el frente`);
  }
  await page.goto(`${base}/lab/foreground?scene=mine`);
  await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  for (const [label, expected, opening] of [["Viga del fondo", 90, 160], ["Viga intermedia", 188, 330], ["Volver al centro", 393, 700]]) {
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect.poll(async () => Math.abs(Number(await stage.getAttribute("data-player-height")) - expected)).toBeLessThan(2);
    await grounded();
    const height = Number(await stage.getAttribute("data-player-height"));
    // Aberturas aproximadas trazadas sobre los marcos pintados, en el diseño de 1080 px.
    assert(height / opening > .5 && height / opening < .65);
    await grab(`scale-${label.replaceAll(" ", "-")}`);
    console.log(`PASS ${label}: David ${height.toFixed(1)} px, ${(height / opening * 100).toFixed(0)} % del hueco de referencia`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.querySelector("main").scrollTo(0, 0));
  await page.screenshot({ path: `${output}/mobile.png` });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("PASS escala por vigas, móvil y cero errores de consola/red");
} finally { await browser.close(); }
