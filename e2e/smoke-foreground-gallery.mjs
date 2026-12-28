import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { expect } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000", output = ".playwright-mcp/foreground-gallery";
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = "1";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const entries = [
  ["mine", "Mina", "/assets/lab/foreground/mine/original-v2.png"],
  ["adv-room", "Habitación", "bg-room.jpg"], ["adv-town", "Pueblo", "bg-town.jpg"],
  ["adv-backlog", "Backlog", "bg-backlog.jpg"], ["adv-engine", "Sala de máquinas", "bg-engine.jpg"],
  ["adv-heap", "Heap", "bg-heap.jpg"], ["hallway", "Pasillo", "/assets/lab/foreground/hallway/original-v1.png"],
];
const errors = [], hashes = new Set();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, locale: "es-ES" });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  const stage = page.getByTestId("foreground-stage");
  const ready = async (id) => {
    await expect(stage).toHaveAttribute("data-scene", id);
    await expect(stage).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  };
  await page.goto(`${base}/lab/foreground`);
  await ready("mine");
  await expect(page.getByRole("combobox", { name: "Escenario", exact: true }).locator("option")).toHaveCount(entries.length);
  for (const [id, label, background] of entries) {
    await page.getByRole("combobox", { name: "Escenario", exact: true }).selectOption(id);
    await ready(id);
    await expect(stage).toHaveAttribute("data-mode", id === "hallway" ? "background" : "walk");
    if (!["mine", "adv-town", "adv-backlog", "adv-engine", "adv-heap"].includes(id)) await expect(page.getByRole("checkbox", { name: "Oclusión de primer plano" })).toHaveCount(0);
    const png = await stage.screenshot({ path: `${output}/${id}.png` });
    hashes.add(createHash("sha256").update(png).digest("hex"));
    if (id !== "hallway") {
      await page.getByRole("checkbox", { name: "Ver solo el fondo", exact: true }).check();
      await ready(id);
      await expect(stage).toHaveAttribute("data-mode", "background");
    }
    await expect.poll(() => page.getByRole("img", { name: `Fondo de ${label}`, exact: true }).evaluate((img) => img.complete && img.naturalWidth > 1000)).toBe(true);
    await page.getByRole("link", { name: `Dibujar máscaras de ${label} ↗`, exact: true }).click();
    await expect(page.getByTestId("mask-stage")).toHaveAttribute("data-ready", "true", { timeout: 30000 });
    await expect(page.getByTestId("mask-stage").locator("svg")).toHaveAttribute("viewBox", id === "mine" || id === "hallway" ? "0 0 1672 941" : "0 0 1920 1080");
    await expect(page.getByLabel("Fondo", { exact: true })).toHaveValue(background);
    const expectedUrl = background.startsWith("/") ? background : `/assets/adventure/background/${background}`;
    await expect(page.getByTestId("mask-stage").locator(`image[href="${expectedUrl}"]`)).toHaveCount(1);
    if (id === "hallway") {
      await page.getByRole("button", { name: "Nuevo polígono", exact: true }).click();
      const box = await page.getByTestId("mask-stage").boundingBox();
      for (const [x, y] of [[.1, .6], [.3, .6], [.3, .9]]) await page.mouse.click(box.x + x * box.width, box.y + y * box.height);
      await page.keyboard.press("Enter");
      const exported = await page.getByLabel("JSON exportado", { exact: true }).inputValue();
      assert.equal(JSON.parse(exported).background, background);
      assert.equal(JSON.parse(exported).shapes[0].points.length, 3);
      await page.reload();
      await expect(page.getByTestId("mask-stage")).toHaveAttribute("data-ready", "true");
      assert.equal(JSON.parse(await page.getByLabel("JSON exportado", { exact: true }).inputValue()).shapes[0].points.length, 3);
      await page.screenshot({ path: `${output}/hallway-masks.png` });
    } else assert.equal(JSON.parse(await page.getByLabel("JSON exportado", { exact: true }).inputValue()).shapes.length, 0);
    await page.getByRole("link", { name: "← Escenarios", exact: true }).click();
    await ready(id);
    console.log(`PASS ${label}: fondo, editor seleccionado y regreso al mismo escenario`);
  }
  assert.equal(hashes.size, entries.length, "cada opción debe mostrar un fondo diferente");
  await expect(page.getByRole("button", { name: "Siguiente →", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "← Anterior", exact: true }).click(); await ready("adv-heap");
  await page.getByRole("button", { name: "Siguiente →", exact: true }).click(); await ready("hallway");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("combobox", { name: "Escenario", exact: true }).selectOption("adv-room"); await ready("adv-room");
  await page.screenshot({ path: `${output}/mobile.png` });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  for (const button of await page.getByRole("navigation", { name: "Explorar escenarios" }).getByRole("button").all()) assert((await button.boundingBox()).height >= 44);
  await page.goto(`${base}/lab/foreground?scene=does-not-exist`); await ready("mine");
  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("PASS siete fondos diferentes, navegación, borrador aislado recuperable, móvil y fallback; cero errores");
} finally { await browser.close(); }
