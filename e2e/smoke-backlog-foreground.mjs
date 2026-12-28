import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { chromium } from "playwright";
import { expect } from "@playwright/test";
import sharp from "sharp";
import { assertLayerVisibility } from "./foreground-visibility.mjs";

const base = process.argv[2] ?? "http://localhost:3000", output = ".playwright-mcp/backlog-foreground";
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = "1";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
async function diff(a, b, side) {
  const { width, height } = await sharp(a).metadata();
  const crop = { left: Math.floor(width * (side === "left" ? 0 : side === "right" ? .78 : .4)), top: Math.floor(height * .85), width: Math.floor(width * .2), height: Math.floor(height * .14) };
  const [pa, pb] = await Promise.all([a, b].map((image) => sharp(image).extract(crop).removeAlpha().raw().toBuffer()));
  let count = 0;
  for (let i = 0; i < pa.length; i += 3) if (Math.max(...[0, 1, 2].map((c) => Math.abs(pa[i + c] - pb[i + c]))) > 20) count++;
  return count;
}

try {
  const archive = await readFile("apps/web-demo/public/assets/lab/foreground/backlog/library-shelf-v1.png");
  assert.equal(createHash("sha256").update(archive).digest("hex"), "58ead479c240420d38015fe194aca32bde5083e95c0b638dbcbcac1609135f45");
  const rear = await sharp("apps/web-demo/public/assets/lab/foreground/backlog/library-shelf-back-v1.png").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (const [u, v] of [[.35, .2], [.6, .4], [.3, .62], [.5, .82]]) assert.equal(rear.data[(Math.floor(v * rear.info.height) * rear.info.width + Math.floor(u * rear.info.width)) * 4 + 3], 0);
  for (const asset of ["boxes-books-v1.png", "library-shelf-back-v1.png"]) {
    const file = `apps/web-demo/public/assets/lab/foreground/backlog/${asset}`;
    assert((await sharp(file).metadata()).hasAlpha);
    const { data } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(data[3], 0, `${asset}: esquina transparente`);
  }
  const page = await browser.newPage({ viewport: { width: 1600, height: 1100 }, locale: "es-ES" });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  await page.goto(`${base}/lab/foreground?scene=adv-backlog`);
  const stage = page.getByTestId("foreground-stage");
  await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  await expect(stage).toHaveAttribute("data-scene", "adv-backlog");
  const occlusion = page.getByRole("checkbox", { name: "Oclusión de primer plano", exact: true });
  let rightOn, rightOff;
  const grab = async (name) => { await page.waitForTimeout(500); return stage.screenshot({ path: `${output}/${name}.png` }); };
  for (const [side, name, x] of [["left", "Tras las cajas", -11.6], ["right", "Tras la estantería", 12.5]]) {
    await occlusion.check();
    await page.getByRole("button", { name, exact: true }).click();
    await expect.poll(async () => Math.abs(Number((await stage.getAttribute("data-player"))?.split(",")[0]) - x)).toBeLessThan(.1);
    const on = await grab(`${side}-on`);
    await occlusion.uncheck();
    const off = await grab(`${side}-off`);
    if (side === "right") { rightOn = on; rightOff = off; }
    const count = await diff(on, off, side);
    assert(count > 100, `${side}: los objetos deben ocultar a David (${count})`);
    console.log(`PASS ${side}: oclusión de David (${count} píxeles)`);
  }
  await occlusion.check();
  await page.getByRole("button", { name: "Volver al centro", exact: true }).click();
  await expect.poll(async () => (await stage.getAttribute("data-player"))?.startsWith("0,")).toBe(true);
  const full = await grab("complete");
  await page.getByText("Datos de planos", { exact: true }).click();
  const getPlanes = async () => JSON.parse((await page.getByRole("textbox", { name: "Planos de primer plano", exact: true }).inputValue()).slice("planes: ".length, -1));
  const shelf = (await getPlanes()).find((plane) => plane.id === "backlog-library-shelf");
  assert(shelf.rect[0] > .78 && shelf.rect[0] + shelf.rect[2] >= 1, "estantería desplazada al borde derecho");
  await assertLayerVisibility(rightOn, full, rightOff, shelf.rect, rear);
  for (const [side, control, other] of [["left", "Cajas y libros", "right"], ["right", "Estantería", "left"]]) {
    const checkbox = page.getByRole("checkbox", { name: control, exact: true });
    await checkbox.uncheck();
    const hidden = await grab(`without-${side}`);
    assert(await diff(full, hidden, side) > 1000);
    assert(await diff(full, hidden, other) < 20, "el otro grupo debe permanecer intacto");
    assert(await diff(full, hidden, "center") < 20, "el paso central debe permanecer intacto");
    await checkbox.check();
  }
  console.log("PASS grupos independientes y centro intacto; PNG con alfa transparente");
  await page.getByRole("checkbox", { name: "Seguimiento y parallax", exact: true }).check();
  await page.getByRole("slider", { name: "Profundidad del primer plano", exact: true }).fill("0");
  const planes = await getPlanes();
  assert(planes.length === 2 && planes.every((p) => p.depth > 0 && p.baseZ === undefined));
  await page.getByRole("checkbox", { name: "Seguimiento y parallax", exact: true }).uncheck();
  await page.screenshot({ path: `${output}/desktop.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => document.querySelector("main").scrollTo(0, 0));
  await page.screenshot({ path: `${output}/mobile.png` });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("PASS primer plano con parallax a cero, móvil y cero errores de consola/red");
} finally { await browser.close(); }
