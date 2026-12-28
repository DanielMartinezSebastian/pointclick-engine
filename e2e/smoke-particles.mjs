import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";
import sharp from "sharp";

const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } }), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`${process.argv[2] ?? "http://localhost:3000"}/lab/relighting`);
  const stage = page.getByTestId("relighting-stage");
  await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  assert.equal(await page.getByRole("slider", { name: "Intensidad de linterna", exact: true }).inputValue(), "3");
  assert.equal(await page.getByRole("slider", { name: "Altura del rebote", exact: true }).inputValue(), "1.35");
  assert((await stage.getAttribute("data-lights")).includes("rig-light-3"));
  await mkdir(".playwright-mcp/particles", { recursive: true });
  await page.getByText("Opciones extendidas · Partículas", { exact: true }).click();
  await page.getByLabel("Partículas", { exact: true }).selectOption("fireflies");
  await expect(stage).toHaveAttribute("data-lights", /particle:rig-particles:0/);
  await stage.screenshot({ path: ".playwright-mcp/particles/preferred-fireflies.png" });
  await page.getByLabel("Partículas", { exact: true }).selectOption("none");
  await page.getByRole("button", { name: "Solo linterna", exact: true }).click();
  await page.getByRole("checkbox", { name: "Linterna encendida", exact: true }).uncheck();
  const slider = async (label, key) => { const el = page.getByRole("slider", { name: label, exact: true }); await el.focus(); await page.keyboard.press(key); };
  await page.getByLabel("Partículas", { exact: true }).selectOption("fireflies");
  await slider("Velocidad de partículas", "Home");
  await slider("Extensión del emisor", "Home");
  await slider("Alcance de partículas", "End");
  await slider("Luz emitida por partículas", "Home");
  await expect(stage).toHaveAttribute("data-lights", "");
  await mkdir(".playwright-mcp/particles", { recursive: true });
  async function capture(name) {
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const png = await stage.screenshot({ path: `.playwright-mcp/particles/${name}.png` });
    const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    return { data, info };
  }
  const off = await capture("emission-off");
  await slider("Luz emitida por partículas", "End");
  await expect(stage).toHaveAttribute("data-lights", /particle:rig-particles:0,particle:rig-particles:1/);
  const on = await capture("emission-on");
  let lit = 0;
  for (let i = 0; i < on.data.length; i += 3) if (on.data[i + 1] > off.data[i + 1] + 8) lit++;
  assert(lit > 500, `La emisión debe iluminar superficies reales, no solo el punto: ${lit} píxeles`);
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exportar ajuste", exact: true }).click();
  const recipe = JSON.parse(await readFile(await (await downloadEvent).path(), "utf8"));
  assert.equal(recipe.lighting.particles[0].kind, "fireflies");
  assert.equal(recipe.lighting.particles[0].light.intensity, 2);
  for (const kind of ["dust", "embers"]) {
    await page.getByLabel("Partículas", { exact: true }).selectOption(kind);
    await capture(kind);
  }
  await page.getByLabel("Partículas", { exact: true }).selectOption("none");
  await expect(stage).toHaveAttribute("data-lights", "");
  assert.deepEqual(errors, [], "Sin errores del shader ni de React");
  console.log("PASS ajuste del usuario, partículas, emisión real, presets y exportación", { lit });
} finally { await browser.close(); }
