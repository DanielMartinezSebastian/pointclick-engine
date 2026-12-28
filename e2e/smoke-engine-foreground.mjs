import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { expect } from "@playwright/test";
import sharp from "sharp";
import { assertLayerVisibility } from "./foreground-visibility.mjs";

const base = process.argv[2] ?? "http://localhost:3000", output = ".playwright-mcp/engine-foreground";
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = "1";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
async function diff(a, b, region) {
  const { width, height } = await sharp(a).metadata();
  const [x, y, w, h] = region;
  const crop = { left: Math.floor(width * x), top: Math.floor(height * y), width: Math.floor(width * w), height: Math.floor(height * h) };
  const [pa, pb] = await Promise.all([a, b].map((image) => sharp(image).extract(crop).removeAlpha().raw().toBuffer()));
  let count = 0;
  for (let i = 0; i < pa.length; i += 3) if (Math.max(...[0, 1, 2].map((c) => Math.abs(pa[i + c] - pb[i + c]))) > 20) count++;
  return count;
}
const left = [0, .6, .2, .39], right = [.82, .89, .18, .1];
try {
  const panel = await sharp("apps/web-demo/public/assets/lab/foreground/engine/control-panel-back-v1.png").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.equal(panel.data[(Math.floor(panel.info.height * .3) * panel.info.width + Math.floor(panel.info.width * .6)) * 4 + 3], 0);
  for (const asset of ["control-panel-back-v1.png", "cable-coils-v1.png"]) assert((await sharp(`apps/web-demo/public/assets/lab/foreground/engine/${asset}`).metadata()).hasAlpha);
  const page = await browser.newPage({ viewport: { width: 1600, height: 1100 }, locale: "es-ES" });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  await page.goto(`${base}/lab/foreground?scene=adv-engine`);
  const stage = page.getByTestId("foreground-stage");
  await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  await expect(stage).toHaveAttribute("data-scene", "adv-engine");
  const occlusion = page.getByRole("checkbox", { name: "Oclusión de primer plano", exact: true });
  const grab = async (name) => { await page.waitForTimeout(500); return stage.screenshot({ path: `${output}/${name}.png` }); };
  let panelOn, panelOff;
  for (const [name, x, region, tag] of [["Tras el panel", -13.39, left, "panel"], ["Tras los cables", 13.92, right, "cables"]]) {
    await occlusion.check();
    await page.getByRole("button", { name, exact: true }).click();
    await expect.poll(async () => Math.abs(Number((await stage.getAttribute("data-player"))?.split(",")[0]) - x)).toBeLessThan(.1);
    const on = await grab(`${tag}-on`);
    await occlusion.uncheck();
    const off = await grab(`${tag}-off`);
    if (tag === "panel") { panelOn = on; panelOff = off; }
    const count = await diff(on, off, region);
    assert(count > 100, `${tag}: la estructura/cables deben ocultar a David (${count})`);
    console.log(`PASS ${tag}: oclusión de David (${count} píxeles)`);
  }
  await occlusion.check();
  await page.getByRole("button", { name: "Volver al centro", exact: true }).click();
  await expect.poll(async () => (await stage.getAttribute("data-player"))?.startsWith("0,")).toBe(true);
  const full = await grab("complete");
  await page.getByText("Datos de planos", { exact: true }).click();
  const getPlanes = async () => JSON.parse((await page.getByRole("textbox", { name: "Planos de primer plano", exact: true }).inputValue()).slice("planes: ".length, -1));
  const planes = await getPlanes();
  await assertLayerVisibility(panelOn, full, panelOff, planes.find((p) => p.id === "engine-control-panel-back").rect, panel);
  for (const [control, region, other] of [["Panel trasero", left, right], ["Cables", right, left]]) {
    const checkbox = page.getByRole("checkbox", { name: control, exact: true });
    await checkbox.uncheck();
    const hidden = await grab(`without-${control === "Cables" ? "cables" : "panel"}`);
    assert(await diff(full, hidden, region) > 1000);
    assert(await diff(full, hidden, other) < 20);
    assert(await diff(full, hidden, [.78, .65, .21, .22]) < 20, "trampilla HEAP intacta");
    assert(await diff(full, hidden, [.3, .25, .4, .45]) < 20, "consola central intacta");
    await checkbox.check();
  }
  console.log("PASS grupos independientes, consola y HEAP intactos");
  await page.getByRole("checkbox", { name: "Seguimiento y parallax", exact: true }).check();
  await page.getByRole("slider", { name: "Profundidad del primer plano", exact: true }).fill("0");
  assert((await getPlanes()).every((p) => p.depth > 0 && p.baseZ === undefined));
  await page.getByRole("checkbox", { name: "Seguimiento y parallax", exact: true }).uncheck();
  await page.screenshot({ path: `${output}/desktop.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.querySelector("main").scrollTo(0, 0));
  await page.screenshot({ path: `${output}/mobile.png` });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("PASS alfa real, parallax a cero, móvil y cero errores de consola/red");
} finally { await browser.close(); }
