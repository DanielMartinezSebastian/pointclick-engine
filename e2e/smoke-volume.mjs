// Requiere servidor: node e2e/smoke-volume.mjs [http://127.0.0.1:3000]
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { expect } from "@playwright/test";
import sharp from "sharp";

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const artifacts = ".playwright-mcp/volume";
await mkdir(artifacts, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(`${base}/lab/volume`);
  const stage = page.getByTestId("volume-stage");
  await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  const saved = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
  const settle = () => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
  async function pixels(name) {
    await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 30000 });
    await settle();
    const png = await stage.screenshot({ path: `${artifacts}/${name}.png` });
    const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height, channels: info.channels };
  }
  function sample(p, x, y, radius = 3) {
    let sum = 0, count = 0;
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      const i = ((Math.round(y) + dy) * p.width + Math.round(x) + dx) * p.channels;
      sum += (p.data[i] + p.data[i + 1] + p.data[i + 2]) / 3; count++;
    }
    return sum / count;
  }
  function sides(p, right = true) {
    const zoom = Math.min(85, (p.width - 2) / 6, (p.height - 2) / 5);
    const cx = p.width / 2 + (right ? 1 : -1) * 1.45 * zoom, cy = p.height / 2;
    return [sample(p, cx - 0.4 * zoom, cy), sample(p, cx + 0.4 * zoom, cy)];
  }
  await pixels("david-left");
  await page.getByRole("button", { name: "Derecha", exact: true }).click();
  await pixels("david-right");
  // Ejercitar las secuencias reales y la sustitución del antiguo proxy.
  for (const pose of ["north", "south", "east", "west", "speaking"]) {
    await page.getByLabel("Animación", { exact: true }).selectOption(pose);
    await expect(stage).toHaveAttribute("data-pose", pose);
    const image = await pixels(`david-${pose}`);
    let visible = 0;
    for (let y = 4; y < image.height - 4; y++) for (let x = 4; x < image.width - 4; x++) {
      const i = (y * image.width + x) * image.channels;
      if (Math.max(image.data[i], image.data[i + 1], image.data[i + 2]) > 60) visible++;
    }
    assert(visible > 500, `${pose} debe renderizar figuras, no una captura vacía: ${visible}`);
  }
  await page.getByLabel("Pausar animación").check();
  const pausedA = await pixels("david-paused");
  await settle();
  const pausedB = await pixels("david-paused-again");
  assert(pausedA.data.equals(pausedB.data), "Pausar conserva el frame de color y su normal");
  await page.getByLabel("Comparar con proxy inicial").check();
  await expect(stage).toHaveAttribute("data-source", "proxy");
  await pixels("david-proxy");
  await page.getByRole("button", { name: "Restablecer", exact: true }).click();
  await expect(stage).toHaveAttribute("data-source", "spritefusion");
  await page.getByLabel("Esfera de calibración").check();
  await page.getByRole("button", { name: "Izquierda", exact: true }).click();
  const left = sides(await pixels("sphere-left"));
  await page.getByRole("button", { name: "Derecha", exact: true }).click();
  const rightImage = await pixels("sphere-right"), right = sides(rightImage);
  assert(left[0] > left[1] + 20, `Luz izquierda debe modelar izquierda: ${left}`);
  assert(right[1] > right[0] + 20, `Luz derecha debe modelar derecha: ${right}`);
  const plane = sides(rightImage, false);
  assert(right[1] - right[0] > Math.abs(plane[1] - plane[0]) + 15, `El relieve debe superar el gradiente de distancia: ${right}, plano=${plane}`);
  await page.getByLabel("Reflejar personaje").check();
  const mirrored = sides(await pixels("sphere-mirror"));
  assert(Math.abs(mirrored[0] - right[0]) < 3 && Math.abs(mirrored[1] - right[1]) < 3, `El espejo no invierte el lado físico iluminado: ${mirrored}, ${right}`);
  for (const kind of ["spot", "area"]) {
    await page.getByLabel("Tipo de luz").selectOption(kind);
    const values = sides(await pixels(`sphere-${kind}`));
    assert(values[1] > values[0] + 10, `${kind} debe iluminar el lado derecho: ${values}`);
  }
  await page.getByLabel("Luz encendida").uncheck();
  const off = sides(await pixels("sphere-off"));
  assert(Math.abs(off[0] - off[1]) < 2, `Ambiente no debe depender de la normal: ${off}`);
  await page.getByRole("slider", { name: "Luz ambiental", exact: true }).focus(); await page.keyboard.press("Home");
  const dark = sides(await pixels("sphere-dark"));
  assert(dark.every((v) => v < 1), `Sin ambiente ni fuente, el objeto queda oscuro: ${dark}`);
  await page.getByLabel("Luz encendida").check();
  await page.getByLabel("Tipo de luz").selectOption("point");
  await page.getByRole("button", { name: "Frente", exact: true }).click();
  await page.getByRole("slider", { name: "Distancia frontal", exact: true }).focus(); await page.keyboard.press("Home");
  const back = sides(await pixels("sphere-back"));
  assert(back.every((v) => v < 1), `Una fuente detrás no ilumina la superficie frontal: ${back}`);
  await page.keyboard.press("End");
  const front = sides(await pixels("sphere-front"));
  assert(front.every((v) => v > 30), `Una fuente delante sí ilumina la superficie: ${front}`);
  await page.getByRole("button", { name: "Restablecer", exact: true }).click();
  await page.getByRole("slider", { name: "Luz ambiental", exact: true }).focus(); await page.keyboard.press("Home");
  await page.getByLabel("Ribete de contraluz", { exact: true }).uncheck();
  await page.getByRole("button", { name: "Detrás", exact: true }).click();
  const hidden = await pixels("backlight-occluded");
  const zoom = Math.min(85, (hidden.width - 2) / 6, (hidden.height - 2) / 5);
  const actorX = hidden.width / 2 + 1.45 * zoom, sourceY = hidden.height / 2 - 0.95 * zoom;
  const coveredCore = sample(hidden, actorX, sourceY);
  assert(coveredCore < 3, `El cuerpo debe ocultar el núcleo de la fuente: ${coveredCore}`);
  const glow = sample(hidden, actorX + 0.65 * zoom, sourceY, 1);
  await page.getByLabel("Halo detrás del personaje", { exact: true }).uncheck();
  const noHalo = await pixels("backlight-no-halo");
  const background = sample(noHalo, actorX + 0.65 * zoom, sourceY, 1);
  assert(glow > background + 10, `El halo debe pasar por los píxeles transparentes: ${glow} > ${background}`);
  await page.getByLabel("Ribete de contraluz", { exact: true }).check();
  const rim = await pixels("backlight-rim");
  let rimPixels = 0;
  for (let y = Math.max(4, Math.floor(hidden.height / 2 - 2.05 * zoom)); y < Math.min(hidden.height - 4, hidden.height / 2 + 2.05 * zoom); y++) {
    for (let x = Math.floor(actorX - 0.75 * zoom); x < actorX + 0.75 * zoom; x++) {
      const i = (y * rim.width + x) * rim.channels;
      if (rim.data[i] - noHalo.data[i] > 15) rimPixels++;
    }
  }
  assert(rimPixels > 30, `El contraluz debe dibujar el contorno: ${rimPixels} píxeles`);
  await page.getByLabel("Halo detrás del personaje", { exact: true }).check();
  await page.getByRole("button", { name: "Asomar por un lado", exact: true }).click();
  const peek = await pixels("backlight-peek");
  const visibleCore = sample(peek, actorX + 0.8 * zoom, sourceY, 1);
  assert(visibleCore > coveredCore + 80, `La fuente debe reaparecer al asomar: ${visibleCore} > ${coveredCore}`);
  await page.getByRole("button", { name: "Restablecer", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await pixels("mobile");
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Sin desbordamiento horizontal en móvil");
  assert.equal(await page.evaluate(() => JSON.stringify(Object.entries(localStorage))), saved, "No escribe partidas");
  assert.deepEqual(errors, [], "Sin errores de recursos, página o shader");
  console.log("PASS volumen por píxel, point/spot/area, reflejo, apagado, móvil y ausencia de errores");
  console.log(JSON.stringify({ left, right, plane, mirrored, off, dark, coveredCore, visibleCore, glow, background, rimPixels }));
} finally { await browser.close(); }
