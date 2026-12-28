import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { expect } from "@playwright/test";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3000";
const artifacts = ".playwright-mcp/relighting";
await mkdir(artifacts, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("response", (response) => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  await page.goto(`${base}/lab/relighting`);
  const stage = page.getByTestId("relighting-stage");
  await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  await expect(stage).toHaveAttribute("data-tip", /\[/, { timeout: 30000 });
  const storage = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
  const main = page.getByRole("main");
  await page.getByLabel("Colocar con clic en el suelo", { exact: true }).scrollIntoViewIfNeeded();
  assert(await main.evaluate((element) => element.scrollTop) > 200, "El último control debe ser accesible por scroll");
  await main.evaluate((element) => { element.scrollTop = 0; });
  await page.mouse.move(1320, 600); await page.mouse.wheel(0, 700);
  await expect.poll(() => main.evaluate((element) => element.scrollTop)).toBeGreaterThan(100);
  await main.evaluate((element) => { element.scrollTop = 0; });
  async function capture(name) {
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
    const png = await stage.screenshot({ path: `${artifacts}/${name}.png` });
    const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height, channels: info.channels };
  }
  function brightness(image, rect) {
    let sum = 0, count = 0;
    for (let y = Math.max(0, Math.ceil(rect[1] * image.height)); y < Math.min(image.height, rect[3] * image.height); y++) {
      for (let x = Math.max(0, Math.ceil(rect[0] * image.width)); x < Math.min(image.width, rect[2] * image.width); x++) {
        const i = (y * image.width + x) * image.channels;
        sum += (image.data[i] + image.data[i + 1] + image.data[i + 2]) / 3; count++;
      }
    }
    return sum / count;
  }
  const actorRect = async () => {
    const [x0, y0, x1, y1] = JSON.parse(await stage.getAttribute("data-actor"));
    return [x0 + (x1 - x0) * 0.1, y0 + (y1 - y0) * 0.1, x1 - (x1 - x0) * 0.1, y1 - (y1 - y0) * 0.1];
  };
  await capture("combined");
  console.log("Initial", await stage.getAttribute("data-lights"), "occluders", await stage.getAttribute("data-occluders"));
  await page.getByRole("button", { name: "Solo linterna", exact: true }).click();
  await page.getByRole("slider", { name: "Luz ambiental", exact: true }).focus(); await page.keyboard.press("Home");
  await page.getByRole("slider", { name: "Rebote sobre David", exact: true }).focus(); await page.keyboard.press("Home");
  const rect = await actorRect();
  const noFill = brightness(await capture("no-fill"), rect);
  await page.getByRole("slider", { name: "Rebote sobre David", exact: true }).focus();
  for (let i = 0; i < 7; i++) await page.keyboard.press("ArrowRight");
  const fill = brightness(await capture("with-fill"), rect);
  assert(fill > noFill + 1, `El rebote debe iluminar a David: ${fill} > ${noFill}`);
  for (const facing of ["north", "east", "west", "south"]) {
    await page.getByRole("button", { name: `Mirar al ${facing}`, exact: true }).click();
    await expect(stage).toHaveAttribute("data-facing", facing, { timeout: 15000 });
    await capture(facing);
  }
  for (const [direction, key] of [["north", "w"], ["east", "d"], ["south", "s"], ["west", "a"]]) {
    const initial = JSON.parse(await stage.getAttribute("data-motion"))[direction];
    await stage.focus(); await page.keyboard.down(key);
    try {
      await expect.poll(async () => JSON.parse(await stage.getAttribute("data-motion"))[direction], { timeout: 20000 }).toBeGreaterThan(initial + 3);
      await capture(`moving-${direction}`);
    } finally { await page.keyboard.up(key); }
  }
  const motion = JSON.parse(await stage.getAttribute("data-motion"));
  assert.equal(motion.wrongSide, 0, `El emisor debe seguir en el lado correcto del sprite durante movimiento: ${JSON.stringify(motion)}`);
  assert.equal(motion.renderWrongSide, 0, "La fuente y el sprite deben seguir sincronizados en el momento real del dibujo, después de física");
  await page.getByLabel("Linterna encendida", { exact: true }).uncheck();
  await expect(stage).toHaveAttribute("data-lights", "");
  const off = brightness(await capture("torch-off"), await actorRect());
  assert(off < fill - 1, `Apagar la linterna debe apagar también el rebote: ${off} < ${fill}`);
  await page.getByRole("button", { name: "Añadir luz", exact: true }).click();
  await expect(stage).toHaveAttribute("data-lights", /rig-light-1/);
  await page.getByRole("button", { name: "Delante de David", exact: true }).click();
  const sceneLight = brightness(await capture("added-light"), await actorRect());
  assert(sceneLight > off + 1, `La luz añadida debe iluminar a David: ${sceneLight} > ${off}`);
  await page.getByRole("button", { name: "Detrás de David", exact: true }).click();
  await capture("scene-backlight");
  await page.getByRole("button", { name: "Asomar por un lado", exact: true }).click();
  await capture("scene-peek");
  for (const kind of ["spot", "area"]) {
    await page.getByLabel("Tipo de luz", { exact: true }).selectOption(kind);
    if (kind === "spot") await page.getByRole("button", { name: "Apuntar a David", exact: true }).click();
    await capture(`scene-${kind}`);
  }
  const before = await stage.getAttribute("data-position");
  await page.getByLabel("Sombras de los planos", { exact: true }).uncheck();
  await expect(stage).toHaveAttribute("data-occluders", "0");
  await capture("no-shadows");
  await page.getByLabel("Sombras de los planos", { exact: true }).check();
  await expect.poll(() => stage.getAttribute("data-occluders")).toBe("4");
  assert.equal(await stage.getAttribute("data-position"), before, "Editar sombras conserva la posición del jugador");
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar ajuste", exact: true }).click();
  const download = await downloadEvent;
  const recipe = JSON.parse(await readFile(await download.path(), "utf8"));
  assert.equal(recipe.sceneId, "adv-mine");
  assert(recipe.lighting.lights.some((light) => light.id === "rig-light-1" && light.kind === "area"));
  assert(recipe.playerLight.fill.offset.length === 3 && recipe.playerLight.when, "La receta conserva el offset y la condición de aventura");
  await page.getByLabel("Calidad", { exact: true }).selectOption("low");
  await expect(stage).toHaveAttribute("data-occluders", "0");
  assert((await stage.getAttribute("data-lights")).split(",").length <= 2);
  await page.getByLabel("Escenario", { exact: true }).selectOption("engine");
  await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 30000 });
  await capture("engine");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByLabel("Colocar con clic en el suelo", { exact: true }).scrollIntoViewIfNeeded();
  await expect(page.getByLabel("Colocar con clic en el suelo", { exact: true })).toBeInViewport();
  assert(await main.evaluate((element) => element.scrollTop) > 200, "Scroll accesible en móvil");
  await capture("mobile");
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Sin desbordamiento horizontal");
  assert.deepEqual(errors, [], "Sin errores de página, shader o recursos");
  assert.equal(await page.evaluate(() => JSON.stringify(Object.entries(localStorage))), storage);
  console.log("PASS rebote, movimiento sincronizado, luces, sombras, exportación, calidad, scroll y móvil", { noFill, fill, off, sceneLight, motion });
} finally { await browser.close(); }
