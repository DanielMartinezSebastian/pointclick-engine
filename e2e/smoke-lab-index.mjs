import assert from "node:assert/strict";
import { readdir, mkdir } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";

const root = new URL("../apps/web-demo/app/lab/", import.meta.url);
async function pages(dir = root, prefix = "") {
  const found = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) found.push(...await pages(new URL(`${entry.name}/`, dir), `${prefix}${entry.name}/`));
    else if (entry.name === "page.tsx" && prefix) found.push(`/lab/${prefix.slice(0, -1)}`);
  }
  return found;
}
const browser = await chromium.launch({ headless: true, args: ["--mute-audio"] });
const base = process.argv[2] ?? "http://localhost:3000";
try {
  const errors = [], page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  await page.goto(`${base}/lab`);
  await expect(page.getByRole("heading", { name: "Laboratorios_", exact: true })).toBeVisible().catch(async () => {
    await expect(page.locator("h1")).toHaveText("Laboratorios_");
  });
  const cards = page.locator("[data-lab]");
  assert.deepEqual((await cards.evaluateAll((els) => els.map((el) => el.getAttribute("href")))).sort(), (await pages()).sort());
  await page.evaluate(async () => { await Promise.all([...document.images].map((image) => image.decode())); });
  assert(await page.locator("img").evaluateAll((els) => els.every((el) => el.naturalWidth > 0)));
  await mkdir(".playwright-mcp/lab-index", { recursive: true });
  await page.screenshot({ path: ".playwright-mcp/lab-index/desktop.png", fullPage: true });
  await page.getByRole("button", { name: "Iluminación", exact: true }).click();
  await expect(cards).toHaveCount(4);
  await page.getByRole("button", { name: "Herramientas", exact: true }).click();
  await expect(cards).toHaveCount(3);
  await page.getByRole("button", { name: "Efectos", exact: true }).click();
  await expect(cards).toHaveCount(2);
  await page.getByRole("button", { name: "Todos", exact: true }).click();
  await expect(cards).toHaveCount(15);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("link", { name: /Explorar los 15 labs/ }).click();
  await expect(page.getByRole("heading", { name: "Todos los bancos de pruebas" })).toBeInViewport();
  await expect.poll(() => page.getByRole("main").evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
  await cards.last().scrollIntoViewIfNeeded();
  await expect(cards.last()).toBeInViewport();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.getByRole("main").evaluate((el) => { el.scrollTop = 0; });
  await expect.poll(() => page.getByRole("main").evaluate((el) => el.scrollTop)).toBe(0);
  await page.screenshot({ path: ".playwright-mcp/lab-index/mobile.png", fullPage: true });
  assert.deepEqual(errors, []);
  console.log("PASS índice: todos los labs, miniaturas, filtros, scroll y móvil");
} finally { await browser.close(); }
