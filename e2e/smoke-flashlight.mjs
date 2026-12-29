// A lab on its own. --bench measures ONLY this route, low/medium and desktop/phone.
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { expect } from "@playwright/test";
import sharp from "sharp";

const base = process.argv.find((arg) => /^https?:/.test(arg)) ?? "http://localhost:3000";
const bench = process.argv.includes("--bench");
const output = ".playwright-mcp/c012";
await mkdir(output, { recursive: true });
process.env.PW_TEST_SCREENSHOT_NO_FONTS_READY = "1";
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [], rows = [];
const stage = (page) => page.getByTestId("flashlight-stage");
const number = async (page, attr) => +(await stage(page).getAttribute(`data-${attr}`));
const opacity = (page) => page.locator('[data-source="beacon"]').evaluate((el) => +el.style.opacity);
async function settled(page) {
  let previous = "", count = 0;
  await expect.poll(async () => { const body = await stage(page).getAttribute("data-body"); count = body === previous ? count + 1 : 0; previous = body; return count; }, { intervals: [150], timeout: 15000 }).toBeGreaterThanOrEqual(3);
}
async function shot(page, name) { await stage(page).screenshot({ path: `${output}/${name}.png` }); }
async function delta(a, b, rect) {
  let first = sharp(a), second = sharp(b);
  if (rect) { first = first.extract(rect); second = second.extract(rect); }
  const x = await first.removeAlpha().raw().toBuffer(), y = await second.removeAlpha().raw().toBuffer();
  return x.reduce((sum, value, i) => sum + Math.abs(value - y[i]), 0) / x.length;
}
async function pattern(shadow, clear, off) {
  const a = await sharp(shadow).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const b = await sharp(clear).removeAlpha().raw().toBuffer(), c = await sharp(off).removeAlpha().raw().toBuffer();
  let blocked = 0, passing = 0;
  for (let y = 2; y < a.info.height - 2; y += 2) for (let x = 2; x < a.info.width - 2; x += 2) {
    const u = x / a.info.width, v = y / a.info.height;
    if (u > .55 && u < .73 && v > .39) continue; // Panel and character: only the receiving stage is measured here.
    const i = (y * a.info.width + x) * 3;
    const gain = (b[i] + b[i + 1] + b[i + 2] - c[i] - c[i + 1] - c[i + 2]) / 3;
    const lit = (a.data[i] + a.data[i + 1] + a.data[i + 2] - c[i] - c[i + 1] - c[i + 2]) / 3;
    if (gain > 8 && lit < 3) blocked++;
    if (gain > 8 && lit > 8 && Math.abs(gain - lit) < 3) passing++;
  }
  return { blocked, passing };
}
async function dustPixels(on, off) {
  const metadata = await sharp(on).metadata();
  const region = { left: Math.floor(metadata.width * .42), top: Math.floor(metadata.height * .20), width: Math.floor(metadata.width * .16), height: Math.floor(metadata.height * .45) };
  const a = await sharp(on).extract(region).removeAlpha().raw().toBuffer(), b = await sharp(off).extract(region).removeAlpha().raw().toBuffer();
  let changed = 0, energy = 0;
  for (let i = 0; i < a.length; i += 3) { const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])); if (d > 2) changed++; energy += d; }
  return { changed, energy };
}
async function dustTest(page) {
  await page.getByLabel("Calidad", { exact: true }).selectOption("medium");
  await page.getByRole("button", { name: "Iluminar el polvo", exact: true }).click(); await settled(page);
  await page.getByLabel("Velocidad del polvo", { exact: true }).focus(); await page.keyboard.press("Home");
  await expect(stage(page)).toHaveAttribute("data-dust-moving", "false");
  await expect.poll(() => number(page, "dust-count")).toBe(156);
  await page.getByLabel("Linterna encendida", { exact: true }).uncheck();
  await page.getByLabel("Luz del farol", { exact: true }).check(); await page.waitForTimeout(300);
  const lampDust = await stage(page).screenshot(); await shot(page, "dust-lantern");
  await page.getByLabel("Polvo bajo el farol", { exact: true }).uncheck();
  await expect.poll(() => number(page, "dust-count")).toBe(0);
  const lampClear = await stage(page).screenshot(), lamp = await dustPixels(lampDust, lampClear);
  assert(lamp.changed > 20, `polvo con farol ${JSON.stringify(lamp)}`);
  await page.getByLabel("Luz del farol", { exact: true }).uncheck();
  await page.getByLabel("Polvo bajo el farol", { exact: true }).check(); await page.waitForTimeout(300);
  await expect.poll(() => number(page, "dust-light")).toBe(0);
  const darkDust = await stage(page).screenshot();
  await page.getByLabel("Polvo bajo el farol", { exact: true }).uncheck(); await page.waitForTimeout(150);
  const darkClear = await stage(page).screenshot(), dark = await dustPixels(darkDust, darkClear);
  assert(dark.changed < 5, `polvo sin luz ${JSON.stringify(dark)}`);
  await page.getByLabel("Polvo bajo el farol", { exact: true }).check();
  await page.getByLabel("Linterna encendida", { exact: true }).check(); await page.waitForTimeout(300);
  await expect.poll(() => number(page, "dust-light")).toBeGreaterThan(.005);
  const torchDust = await stage(page).screenshot(); await shot(page, "dust-flashlight");
  await page.getByLabel("Polvo bajo el farol", { exact: true }).uncheck(); await page.waitForTimeout(150);
  const torchClear = await stage(page).screenshot(), torch = await dustPixels(torchDust, torchClear);
  assert(torch.changed > 20, `polvo con linterna ${JSON.stringify(torch)}`);
  console.log(`PASS polvo iluminado por farol/linterna y oscuro sin luces: ${lamp.changed}/${torch.changed}/${dark.changed} píxeles`);
  await page.getByLabel("Polvo bajo el farol", { exact: true }).check();
  await page.getByLabel("Velocidad del polvo", { exact: true }).focus(); await page.keyboard.press("End");
  await expect(stage(page)).toHaveAttribute("data-dust-moving", "true");
  const moving = await stage(page).screenshot(); await page.waitForTimeout(900);
  assert((await dustPixels(moving, await stage(page).screenshot())).changed > 10);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(stage(page)).toHaveAttribute("data-dust-moving", "false");
  const time = await number(page, "dust-time"); await page.waitForTimeout(400);
  assert.equal(await number(page, "dust-time"), time);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(() => number(page, "dust-time")).toBeGreaterThan(time);
  await page.getByLabel("Cantidad de polvo", { exact: true }).focus(); await page.keyboard.press("End");
  await page.getByLabel("Calidad", { exact: true }).selectOption("low"); await expect.poll(() => number(page, "dust-count")).toBe(96);
  await page.getByLabel("Calidad", { exact: true }).selectOption("high"); await expect.poll(() => number(page, "dust-count")).toBe(420);
  await page.getByLabel("Cantidad de polvo", { exact: true }).focus(); await page.keyboard.press("Home");
  await expect.poll(() => number(page, "dust-count")).toBe(0);
  const zeroAmount = await stage(page).screenshot();
  await page.getByLabel("Polvo bajo el farol", { exact: true }).uncheck();
  assert((await dustPixels(zeroAmount, await stage(page).screenshot())).changed < 5);
  console.log("PASS polvo flota, respeta movimiento reducido y presupuesto por calidad; desactivado sin partículas");
}
async function ready(page) {
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
  await page.goto(`${base}/lab/flashlight`, { waitUntil: "networkidle" });
  await expect(stage(page)).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  await settled(page);
}
async function measure(page) {
  return page.evaluate(async () => {
    const sample = (ms, collect) => new Promise((resolve) => {
      let start, previous; const deltas = [];
      const tick = (t) => {
        start ??= t; if (collect && previous !== undefined) deltas.push(t - previous); previous = t;
        if (t - start < ms) requestAnimationFrame(tick); else resolve({ deltas, elapsed: t - start });
      }; requestAnimationFrame(tick);
    });
    await sample(2000, false);
    const { deltas, elapsed } = await sample(5000, true), fps = deltas.map((d) => 1000 / d).sort((a, b) => a - b);
    const canvas = document.querySelector("canvas"), gl = canvas.getContext("webgl2"), ext = gl.getExtension("WEBGL_debug_renderer_info");
    return { meanFps: deltas.length * 1000 / elapsed, p5Fps: fps[Math.floor((fps.length - 1) * 0.05)], slowFrames: deltas.filter((d) => d > 50).length, frames: deltas.length, elapsedMs: elapsed, deltasMs: deltas, renderer: gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) };
  });
}
try {
  if (bench) {
    for (const profile of ["desktop", "mobile"]) {
      const mobile = profile === "mobile", context = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
      try {
        const page = await context.newPage(), cdp = await context.newCDPSession(page);
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: mobile ? 4 : 1 });
        await ready(page);
        for (const quality of ["low", "medium"]) {
          await page.getByLabel("Calidad", { exact: true }).selectOption(quality);
          await expect.poll(() => number(page, "samples")).toBe(quality === "low" ? 0 : 9);
          await expect.poll(() => number(page, "dust-count")).toBe(quality === "low" ? 62 : 156);
          await stage(page).scrollIntoViewIfNeeded();
          const metrics = await measure(page);
          assert(/swiftshader/i.test(metrics.renderer), metrics.renderer);
          rows.push({ profile, quality, cpuRate: mobile ? 4 : 1, route: "/lab/flashlight", viewport: page.viewportSize(), dustCount: await number(page, "dust-count"), ...metrics });
          console.log(`PASS bench ${profile} ${quality}: ${metrics.meanFps.toFixed(2)} fps, p5 ${metrics.p5Fps.toFixed(2)}, >50ms ${metrics.slowFrames}`);
          await shot(page, `bench-${profile}-${quality}`);
        }
      } finally { await context.close(); }
    }
    await mkdir("output/perf", { recursive: true });
    const name = `output/perf/flashlight-${new Date().toISOString().replace(/[:.]/g, "-")}`;
    await writeFile(`${name}.json`, JSON.stringify({ date: new Date().toISOString(), warmupMs: 2000, sampleMs: 5000, physicalMobile: false, rows }, null, 2));
    await writeFile(`${name}.md`, "| Perfil | Calidad | FPS media | FPS p5 | >50ms |\n|---|---|---:|---:|---:|\n" + rows.map((r) => `| ${r.profile} | ${r.quality} | ${r.meanFps.toFixed(2)} | ${r.p5Fps.toFixed(2)} | ${r.slowFrames} |`).join("\n") + "\n");
    console.log(`Resultados: ${name}.json y .md`);
  } else {
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
    try {
      await context.addInitScript(() => { localStorage.setItem("pointclick-save", "demo-sentinel"); localStorage.setItem("adventure:pointclick-save", "adventure-sentinel"); });
      const page = await context.newPage(); await ready(page);
      await page.getByLabel("Polvo bajo el farol", { exact: true }).uncheck();
      if (!process.argv.includes("--dust")) {
      for (const [direction, facing] of [["norte", "north"], ["oeste", "west"], ["sur", "south"], ["este", "east"]]) {
        await page.getByRole("button", { name: `Mirar al ${direction}`, exact: true }).click();
        await expect(stage(page)).toHaveAttribute("data-facing", facing); await settled(page);
        const hand = (await stage(page).getAttribute("data-hand")).split(",").map(Number), tip = (await stage(page).getAttribute("data-tip")).split(",").map(Number);
        const length = Math.hypot(...tip.map((v, i) => v - hand[i]));
        assert(length > 0.02 * await number(page, "scale") && length < 0.25 * await number(page, "scale"));
        assert(await number(page, "grip-error") < 0.00001);
        assert.equal(await number(page, "order") > await number(page, "actor-order"), facing !== "north");
        await shot(page, `direction-${facing}`);
      }
      console.log("PASS cuatro direcciones: origen en la punta, escala y orden respecto al sprite");
      await stage(page).focus();
      await page.keyboard.down("ArrowRight");
      const motion = await stage(page).evaluate(async (el) => {
        const samples = [], start = performance.now();
        while (performance.now() - start < 700) { await new Promise(requestAnimationFrame); samples.push({ frame: el.getAttribute("data-frame"), error: +el.getAttribute("data-grip-error") }); } return samples;
      });
      await page.keyboard.up("ArrowRight"); await settled(page);
      assert(new Set(motion.map((m) => m.frame)).size >= 2 && motion.every((m) => m.error < 0.00001));
      console.log("PASS agarre sin separación mientras cambian los frames al caminar");
      const main = page.getByRole("main"), box = await main.boundingBox();
      await page.mouse.move(box.x + box.width - 30, 250); await page.mouse.wheel(0, 650);
      await expect.poll(() => main.evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
      await page.getByRole("button", { name: "Al fondo", exact: true }).scrollIntoViewIfNeeded();
      console.log("PASS scroll real con rueda y acceso a los controles inferiores");
      await page.getByLabel("Destellos", { exact: true }).uncheck();
      await page.getByLabel("Rebote sobre David", { exact: true }).uncheck();
      await page.getByRole("button", { name: "Centro", exact: true }).click(); await settled(page);
      const lit = await stage(page).screenshot();
      await page.getByLabel("Linterna encendida", { exact: true }).uncheck();
      await page.waitForTimeout(350); const dark = await stage(page).screenshot();
      const image = await sharp(lit).metadata();
      const panelRect = { left: Math.floor(image.width * 0.576), top: Math.floor(image.height * 0.42), width: Math.floor(image.width * 0.010), height: Math.floor(image.height * 0.3) };
      const allDiff = await delta(lit, dark), panelDiff = await delta(lit, dark, panelRect);
      assert(allDiff > 0.3 && panelDiff < 0.5, `cono fondo=${allDiff}, cara trasera=${panelDiff}`);
      console.log(`PASS cono ilumina fondo sin alumbrar la cara frontal desde detrás: ${allDiff.toFixed(2)}/${panelDiff.toFixed(2)}`);
      await page.getByLabel("Linterna encendida", { exact: true }).check(); await page.waitForTimeout(250);
      const noBounce = await stage(page).screenshot();
      await page.getByLabel("Rebote sobre David", { exact: true }).check(); await page.waitForTimeout(250);
      const bounce = await stage(page).screenshot();
      const bodyRect = { left: Math.floor(image.width * 0.32), top: Math.floor(image.height * 0.55), width: Math.floor(image.width * 0.10), height: Math.floor(image.height * 0.22) };
      const bodyDiff = await delta(noBounce, bounce, bodyRect); assert(bodyDiff > 1, `rebote=${bodyDiff}`);
      console.log(`PASS rebote ilumina a David: diferencia ${bodyDiff.toFixed(2)}`);
      await page.getByRole("button", { name: "Sombras desde delante", exact: true }).click(); await settled(page);
      await page.waitForTimeout(300); const shadowed = await stage(page).screenshot();
      await shot(page, "cone-bars-shadowed");
      await page.getByLabel("Sombras de la linterna", { exact: true }).uncheck(); await page.waitForTimeout(250);
      const unshadowed = await stage(page).screenshot(); await shot(page, "cone-no-shadow");
      await page.getByLabel("Linterna encendida", { exact: true }).uncheck(); await page.waitForTimeout(250);
      const noLight = await stage(page).screenshot();
      const bars = await pattern(shadowed, unshadowed, noLight);
      assert(bars.blocked > 30 && bars.passing > 30, JSON.stringify(bars));
      const frontWood = { left: Math.floor(image.width * .61), top: Math.floor(image.height * .373), width: Math.floor(image.width * .04), height: Math.floor(image.height * .018) };
      const frontLit = await delta(shadowed, noLight, frontWood); assert(frontLit > 1, `cara frontal=${frontLit}`);
      await page.getByRole("button", { name: "Sombras desde detrás", exact: true }).click(); await settled(page); await page.waitForTimeout(250);
      const backShadowed = await stage(page).screenshot(); await shot(page, "cone-behind-panel");
      await page.getByLabel("Linterna encendida", { exact: true }).uncheck(); await page.waitForTimeout(250);
      const backOff = await stage(page).screenshot();
      const backWood = { left: Math.floor(image.width * .61), top: Math.floor(image.height * .829), width: Math.floor(image.width * .04), height: Math.floor(image.height * .015) };
      const backLit = await delta(backShadowed, backOff, backWood); assert(backLit < .5, `luz desde detrás=${backLit}`);
      console.log(`PASS sombras de barrotes: ${bars.blocked} muestras bloqueadas, ${bars.passing} iluminadas por huecos; panel delante/detrás=${frontLit.toFixed(2)}/${backLit.toFixed(2)}`);
      await page.getByRole("button", { name: "Centro", exact: true }).click(); await settled(page);
      await page.getByLabel("Linterna encendida", { exact: true }).check();
      await page.getByLabel("Destellos", { exact: true }).check();
      await expect.poll(() => opacity(page)).toBeGreaterThan(0.6);
      await shot(page, "flare-visible");
      await page.getByLabel("Mostrar oclusión", { exact: true }).check();
      await page.getByLabel("Baliza de prueba", { exact: true }).selectOption("post");
      const fade = await page.locator('[data-source="beacon"]').evaluate(async (el) => {
        const values = [], start = performance.now();
        while (performance.now() - start < 800) { await new Promise(requestAnimationFrame); values.push(+el.style.opacity); } return values;
      });
      await expect.poll(() => opacity(page)).toBeLessThan(0.03);
      assert(fade.some((x) => x > 0.02 && x < 0.6), `atenuación=${fade}`);
      await shot(page, "flare-occluded-panel");
      await page.getByLabel("Panel de primer plano", { exact: true }).uncheck();
      await expect.poll(() => opacity(page)).toBeGreaterThan(0.6);
      await page.getByLabel("Panel de primer plano", { exact: true }).check();
      await expect.poll(() => opacity(page)).toBeLessThan(0.03);
      await page.getByLabel("Baliza de prueba", { exact: true }).selectOption("hole");
      await expect.poll(() => opacity(page)).toBeGreaterThan(0.6);
      await shot(page, "flare-through-hole");
      console.log("PASS poste ocluye, hueco transmite y desaparición gradual del flare");
      await page.getByRole("button", { name: "Cubrir la baliza", exact: true }).click(); await settled(page);
      await expect.poll(() => number(page, "raw")).toBeLessThan(0.1);
      await expect.poll(() => opacity(page)).toBeLessThan(0.03);
      await shot(page, "flare-occluded-david");
      console.log("PASS la silueta alfa real de David ocluye la baliza");
      for (const [label, name] of [["Detrás del panel", "behind-plane"], ["Delante del panel", "front-plane"]]) {
        await page.getByRole("button", { name: label, exact: true }).click(); await settled(page); await shot(page, name);
      }
      const near = await number(page, "scale");
      await page.getByRole("button", { name: "Al fondo", exact: true }).click(); await settled(page);
      assert(await number(page, "scale") < near); console.log("PASS objeto escala con profundidad y posiciones delante/detrás del plano");
      await page.getByLabel("Calidad", { exact: true }).selectOption("low");
      await expect.poll(() => number(page, "samples")).toBe(0); await expect.poll(() => opacity(page)).toBe(0);
      await page.getByLabel("Calidad", { exact: true }).selectOption("high");
      await expect.poll(() => number(page, "samples")).toBe(17);
      assert.deepEqual(await page.evaluate(() => [localStorage.getItem("pointclick-save"), localStorage.getItem("adventure:pointclick-save")]), ["demo-sentinel", "adventure-sentinel"]);
      console.log("PASS calidad baja sin flare y alta con más muestras; partidas intactas");
      }
      await dustTest(page);
      assert.deepEqual(await page.evaluate(() => [localStorage.getItem("pointclick-save"), localStorage.getItem("adventure:pointclick-save")]), ["demo-sentinel", "adventure-sentinel"]);
    } finally { await context.close(); }
    const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    try {
      const page = await mobile.newPage(); await ready(page);
      const scroller = page.getByRole("main"), cdp = await mobile.newCDPSession(page);
      const before = await scroller.evaluate((el) => el.scrollTop);
      const touchBox = await stage(page).boundingBox(), touchX = touchBox.x + touchBox.width / 2, touchY = touchBox.y + touchBox.height - 20;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: touchX, y: touchY }] });
      for (let i = 1; i <= 8; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: touchX, y: touchY - i * 24 }] }); await page.waitForTimeout(20); }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(before + 100);
      console.log("PASS scroll táctil real dentro del laboratorio");
      await page.getByRole("button", { name: "Mirar al oeste", exact: true }).tap();
      await expect(stage(page)).toHaveAttribute("data-facing", "west"); await settled(page);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await stage(page).scrollIntoViewIfNeeded(); await shot(page, "mobile");
      console.log("PASS móvil táctil: controles y escena sin desbordamiento");
    } finally { await mobile.close(); }
  }
  assert.deepEqual(errors, [], errors.join("\n")); console.log("PASS cero errores de página, consola y recursos");
} finally { await browser.close(); }
