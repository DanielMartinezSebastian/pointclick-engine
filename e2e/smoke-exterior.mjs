// Only the exterior lab; it neither goes through nor changes games of the adventure.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import { expect } from "@playwright/test";
import sharp from "sharp";

const base = process.argv.find((arg) => /^https?:/.test(arg)) ?? "http://localhost:3000";
const output = ".playwright-mcp/c013";
await mkdir(output, { recursive: true });
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = "1";
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [], stage = (p) => p.getByTestId("exterior-stage");
function observe(page) {
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
}
const data = async (p) => JSON.parse(await p.getByLabel("JSON de exterior", { exact: true }).inputValue());
async function slider(page, label, value) {
  await page.getByRole("slider", { name: label, exact: true }).evaluate((input, value) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, String(value)); input.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}
async function ready(page) { await expect(stage(page)).toHaveAttribute("data-ready", "true", { timeout: 60000 }); }
// Native blends last ~1 s. They are measured once settled, not while changing.
async function settle(page) { await page.waitForTimeout(1700); }
async function difference(a, b, rect) {
  const { width, height } = await sharp(a).metadata();
  const box = { left: Math.floor(rect[0] * width), top: Math.floor(rect[1] * height), width: Math.floor(rect[2] * width), height: Math.floor(rect[3] * height) };
  const x = await sharp(a).extract(box).removeAlpha().raw().toBuffer(), y = await sharp(b).extract(box).removeAlpha().raw().toBuffer();
  let sum = 0; for (let i = 0; i < x.length; i++) sum += Math.abs(x[i] - y[i]); return sum / x.length;
}
const capture = async (p, name) => stage(p).screenshot({ path: `${output}/${name}.png` });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1100 }, reducedMotion: "reduce" });
  await context.addInitScript(() => { localStorage.setItem("pointclick-save", "demo-sentinel"); localStorage.setItem("adventure:pointclick-save", "adventure-sentinel"); });
  const page = await context.newPage(); observe(page);
  await page.goto(`${base}/lab/exterior`); await ready(page);
  assert(await page.getByLabel("Escena", { exact: true }).locator("option").count() >= 2);
  console.log("PASS escenas exteriores reales descubiertas y runtime aislado listo");

  if (!process.argv.includes("--editor-only")) {
  for (const id of ["adv-room", "adv-town"]) {
    await page.getByLabel("Escena", { exact: true }).selectOption(id); await ready(page);
    await page.getByLabel("Grupo exterior", { exact: true }).selectOption("exterior");
    await page.getByRole("button", { name: "Atardecer", exact: true }).click();
    await slider(page, "Densidad de niebla", 0); await slider(page, "Fuerza del tinte", 0); await slider(page, "Exposición", 1); await slider(page, "Saturación", 1); await settle(page);
    const clear = await capture(page, `${id}-clear`);
    await slider(page, "Densidad de niebla", 1); await settle(page); const fog = await capture(page, `${id}-fog`);
    const outside = id === "adv-room" ? [.039, .135, .068, .18] : [.317, .012, .016, .05]; // the sky between two houses
    const inside = [.72, .58, .12, .10];
    const fogOutside = await difference(clear, fog, outside), fogInside = await difference(clear, fog, inside);
    assert(fogOutside > 1 && fogInside < 1, `${id}: niebla exterior/interior=${fogOutside}/${fogInside}`);
    await slider(page, "Densidad de niebla", 0); await slider(page, "Noche", 1); await settle(page); const night = await capture(page, `${id}-night-fallback`);
    const nightOutside = await difference(clear, night, outside), nightInside = await difference(clear, night, inside);
    assert(nightOutside > 1 && nightInside < 1, `${id}: noche exterior/interior=${nightOutside}/${nightInside}`);
    console.log(`PASS ${id}: niebla ${fogOutside.toFixed(2)}/${fogInside.toFixed(2)}, noche ${nightOutside.toFixed(2)}/${nightInside.toFixed(2)} (exterior/interior)`);
    for (const [key, name] of [["sunset", "Atardecer"], ["night", "Noche"], ["morning", "Niebla matinal"], ["storm", "Tormenta"]]) {
      await page.getByRole("button", { name, exact: true }).click(); await settle(page); await capture(page, `${id}-${key}`);
    }
  }
  console.log("PASS cuatro presets capturados en habitación y pueblo");
  }

  await page.getByLabel("Escena", { exact: true }).selectOption("adv-town"); await ready(page);
  const before = await data(page);
  await page.getByLabel("Grupo exterior", { exact: true }).selectOption("exterior-far");
  await slider(page, "Densidad de niebla", .43);
  assert.deepEqual((await data(page)).atmosphere.find((a) => a.group === "exterior"), before.atmosphere.find((a) => a.group === "exterior"));
  await page.getByLabel("Calidad", { exact: true }).selectOption("high");
  await page.getByRole("button", { name: "Añadir luz exterior", exact: true }).click();
  await page.getByLabel("Perfil de luz", { exact: true }).selectOption("flame");
  await slider(page, "Luz X", -3.2); await slider(page, "Luz Y", 8); await slider(page, "Luz Z", 2.4);
  const added = (await data(page)).lighting.lights.at(-1);
  assert.deepEqual(added.groups, ["exterior-far"]); assert.deepEqual(added.position, [-3.2, 8, 2.4]); assert.equal(added.profile, "flame");
  await page.getByRole("button", { name: "Eliminar luz exterior", exact: true }).click();
  assert.equal((await data(page)).lighting.lights.length, before.lighting.lights.length);
  console.log("PASS grupo independiente y luz exterior añadida, movida, perfilada y eliminada");

  await page.getByText("Exportar, importar y recuperar", { exact: true }).click();
  const exported = await page.getByLabel("JSON de exterior", { exact: true }).inputValue();
  await expect(page.getByLabel("TypeScript de exterior", { exact: true })).toHaveValue(/atmosphere:/);
  await page.getByLabel("JSON para importar", { exact: true }).fill(exported);
  await page.getByRole("button", { name: "Importar exterior JSON", exact: true }).click();
  assert.equal(await page.getByLabel("JSON de exterior", { exact: true }).inputValue(), exported);
  await page.reload(); await expect(page.getByLabel("Escena", { exact: true })).toHaveValue("adv-town"); await ready(page);
  assert.equal(await page.getByLabel("JSON de exterior", { exact: true }).inputValue(), exported);
  await expect(page.getByTestId("exterior-status")).toHaveText("Borrador recuperado");
  await page.getByText("Exportar, importar y recuperar", { exact: true }).click();
  await page.getByLabel("JSON para importar", { exact: true }).fill('{"atmosphere":[]}');
  await page.getByRole("button", { name: "Importar exterior JSON", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Falta"); assert.equal(await page.getByLabel("JSON de exterior", { exact: true }).inputValue(), exported);
  console.log("PASS intercambio JSON/TypeScript, borrador recuperado y rechazo de importación inválida sin perder datos");

  await slider(page, "Recorrido de cámara", -1);
  await expect.poll(async () => +(await stage(page).getAttribute("data-camera-x")), { timeout: 15000 }).toBeLessThan(-.5);
  const left = await capture(page, "camera-left");
  await slider(page, "Recorrido de cámara", 1);
  await expect.poll(async () => +(await stage(page).getAttribute("data-camera-x")), { timeout: 15000 }).toBeGreaterThan(.5);
  assert(await difference(left, await capture(page, "camera-right"), [.1, .1, .8, .8]) > 1);
  console.log("PASS recorrido completo del seguimiento nativo y cambio de píxeles por parallax");
  await slider(page, "Recorrido de cámara", 0);
  const nightOptions = await page.getByLabel("Cielo nocturno", { exact: true }).locator("option").evaluateAll((els) => els.map((el) => el.value));
  if (nightOptions.length > 1) {
    await page.getByLabel("Cielo nocturno", { exact: true }).selectOption(nightOptions.at(-1));
    await page.getByLabel("Grupo exterior", { exact: true }).selectOption("exterior");
    await page.getByRole("button", { name: "Noche", exact: true }).click(); await settle(page); await capture(page, "night-art-preview");
    console.log("PASS cielo nocturno Q-039 previsualizado sin publicar el asset");
  }
  await page.getByLabel("Escena", { exact: true }).selectOption("adv-engine"); await ready(page); await settle(page); await capture(page, "engine");
  assert.deepEqual(await page.evaluate(() => [localStorage.getItem("pointclick-save"), localStorage.getItem("adventure:pointclick-save")]), ["demo-sentinel", "adventure-sentinel"]);
  console.log("PASS sala de máquinas cargada y partidas del juego intactas");
  const invalidAsset = await page.request.get(`${base}/lab/exterior/assets?image=../../CLAUDE.md`); assert.equal(invalidAsset.status(), 400);
  await context.close();

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const phone = await mobile.newPage(); observe(phone); await phone.goto(`${base}/lab/exterior`); await ready(phone);
  const main = phone.getByRole("main"), box = await stage(phone).boundingBox(), cdp = await mobile.newCDPSession(phone);
  const x = box.x + box.width / 2, y = Math.min(780, box.y + box.height - 15), scroll = await main.evaluate((m) => m.scrollTop);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  for (let i = 1; i <= 8; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - 22 * i }] }); await phone.waitForTimeout(20); }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect.poll(() => main.evaluate((m) => m.scrollTop)).toBeGreaterThan(scroll + 80);
  await phone.getByRole("button", { name: "Tormenta", exact: true }).tap();
  assert(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await stage(phone).scrollIntoViewIfNeeded(); await phone.screenshot({ path: `${output}/mobile.png` });
  await mobile.close(); console.log("PASS móvil táctil: controles, scroll sobre canvas y cero desbordes");
  assert.deepEqual(errors, [], errors.join("\n")); console.log("PASS cero errores de página, consola y recursos");
} finally { if (errors.length) console.error(errors.join("\n")); await browser.close(); }
