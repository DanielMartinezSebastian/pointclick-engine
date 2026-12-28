import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { expect } from "@playwright/test";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3000", output = ".playwright-mcp/heap-foreground";
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = "1";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
async function diff(a, b, side) {
  const { width, height } = await sharp(a).metadata();
  const crop = { left: Math.floor(width * (side === "left" ? 0 : side === "right" ? .76 : .4)), top: Math.floor(height * .76), width: Math.floor(width * .24), height: Math.floor(height * .23) };
  const [pa, pb] = await Promise.all([a, b].map((image) => sharp(image).extract(crop).removeAlpha().raw().toBuffer()));
  let count = 0;
  for (let i = 0; i < pa.length; i += 3) if (Math.max(...[0, 1, 2].map((c) => Math.abs(pa[i + c] - pb[i + c]))) > 20) count++;
  return count;
}
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 1100 }, locale: "es-ES" });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  await page.goto(`${base}/lab/foreground?scene=adv-heap`);
  const stage = page.getByTestId("foreground-stage");
  await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  await expect(stage).toHaveAttribute("data-scene", "adv-heap");
  const saves = await page.evaluate(() => JSON.stringify(localStorage));
  const occlusion = page.getByRole("checkbox", { name: "Oclusión de primer plano", exact: true });
  const grab = async (name) => { await page.waitForTimeout(500); return stage.screenshot({ path: `${output}/${name}.png` }); };
  for (const [side, label, x] of [["left", "izquierda", -14.1], ["right", "derecha", 14.1]]) {
    for (const [spot, labelSpot, z] of [["back", "Más al fondo", 26.58], ["front", "Hacia la cámara", 30.34]]) {
      await occlusion.check();
      await page.getByRole("button", { name: `${labelSpot} · ${label}`, exact: true }).click();
      await expect.poll(async () => {
        const [px, pz] = (await stage.getAttribute("data-player") ?? "0,0").split(",").map(Number);
        return Math.abs(px - x) < .1 && Math.abs(pz - z) < .1;
      }).toBe(true);
      const on = await grab(`${side}-${spot}-on`);
      await occlusion.uncheck();
      const off = await grab(`${side}-${spot}-off`);
      const count = await diff(on, off, side);
      assert(count > 100, `${side} ${spot}: las rocas deben permanecer delante de David (${count})`);
      console.log(`PASS ${side} ${spot}: oclusión de David (${count} píxeles)`);
    }
  }
  await occlusion.check();
  await page.getByRole("button", { name: "Más al fondo · izquierda", exact: true }).click();
  await expect.poll(() => stage.getAttribute("data-player")).toBe("-14.1,26.58");
  const box = await stage.boundingBox();
  await page.mouse.click(box.x + box.width * 170 / 1920, box.y + box.height * .98);
  await expect.poll(async () => Number((await stage.getAttribute("data-player"))?.split(",")[1]), { timeout: 15000 }).toBeGreaterThan(30.5);
  let last, stable = 0;
  await expect.poll(async () => {
    const position = await stage.getAttribute("data-player"); stable = position === last ? stable + 1 : 0; last = position; return stable;
  }, { intervals: [300] }).toBeGreaterThanOrEqual(2);
  const walked = await grab("walk-camera-on");
  await occlusion.uncheck();
  assert(await diff(walked, await grab("walk-camera-off"), "left") > 100);
  console.log("PASS las rocas siguen delante al caminar hasta el borde de la cámara");
  await occlusion.check();
  await page.getByRole("button", { name: "Volver al centro", exact: true }).click();
  await expect.poll(() => stage.getAttribute("data-player")).toBe("0,19.82");
  const full = await grab("complete");
  for (const [side, label, other] of [["left", "Rocas de la izquierda", "right"], ["right", "Rocas de la derecha", "left"]]) {
    const checkbox = page.getByRole("checkbox", { name: label, exact: true });
    await checkbox.uncheck(); const hidden = await grab(`without-${side}`);
    assert(await diff(full, hidden, side) > 1000);
    assert(await diff(full, hidden, other) < 20);
    assert(await diff(full, hidden, "center") < 20);
    await checkbox.check();
  }
  await page.getByRole("checkbox", { name: "Mostrar rocas", exact: true }).uncheck();
  await grab("clean-floor");
  await page.getByRole("checkbox", { name: "Mostrar rocas", exact: true }).check();
  console.log("PASS rocas independientes y centro intacto; suelo limpio bajo ambos grupos");
  await page.getByRole("checkbox", { name: "Seguimiento y parallax", exact: true }).check();
  await page.getByRole("button", { name: "Más al fondo · izquierda", exact: true }).click();
  await expect.poll(async () => (await stage.getAttribute("data-player"))?.startsWith("-14.1,")).toBe(true);
  const follow = await grab("parallax-left");
  await page.getByRole("checkbox", { name: "Seguimiento y parallax", exact: true }).uncheck();
  assert(await diff(follow, await grab("fixed-left"), "left") > 1000);
  await page.getByText("Datos de planos", { exact: true }).click();
  const getPlanes = async () => JSON.parse((await page.getByRole("textbox", { name: "Planos de primer plano", exact: true }).inputValue()).slice("planes: ".length, -1));
  await page.getByRole("checkbox", { name: "Seguimiento y parallax", exact: true }).check();
  await page.getByRole("slider", { name: "Profundidad del primer plano", exact: true }).fill("0");
  const planes = await getPlanes(), foreground = planes.filter((p) => !p.id.endsWith("-floor"));
  assert(planes.length === 4 && foreground.length === 2 && foreground.every((p) => p.depth > 0 && p.baseZ === undefined && p.mask.length > 3));
  await page.getByRole("checkbox", { name: "Seguimiento y parallax", exact: true }).uncheck();
  await page.getByRole("button", { name: "Volver al centro", exact: true }).click();
  await page.screenshot({ path: `${output}/desktop.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.querySelector("main").scrollTo(0, 0));
  await page.screenshot({ path: `${output}/mobile.png` });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.equal(await page.evaluate(() => JSON.stringify(localStorage)), saves);
  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("PASS parallax, profundidad cero, móvil, partidas intactas y cero errores de consola/red");
} finally { await browser.close(); }
