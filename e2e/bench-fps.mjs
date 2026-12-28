// Medición secuencial de cadencia del navegador; no equivale a fps de GPU ni a un móvil físico.
import { chromium } from "playwright";
import { expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import os from "node:os";

const base = process.argv[2] ?? "http://localhost:3000";
const routes = [
  { path: "/", label: "/" },
  { path: "/adventure", label: "/adventure (adv-room)", sceneId: "adv-room" },
  ...["lighting", "planes", "magma", "depth", "flashlight"].map((id) => ({ path: `/lab/${id}`, label: `/lab/${id}` })),
  { path: "/adventure", label: "/adventure (adv-heap sin cubo)", sceneId: "adv-heap", flags: { "leak.fixed": false } },
  { path: "/adventure", label: "/adventure (adv-heap con cubo)", sceneId: "adv-heap", flags: { "leak.fixed": true } },
  { path: "/adventure", label: "/adventure (adv-engine)", sceneId: "adv-engine" },
];
const profiles = [
  { name: "desktop", viewport: { width: 1280, height: 720 }, cpu: 1, mobile: false },
  { name: "mobile", viewport: { width: 390, height: 844 }, cpu: 4, mobile: true },
];
const softwareArgs = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const git = (...args) => execFileSync("git", args, { encoding: "utf8", windowsHide: true }).trim();
const report = {
  date: new Date().toISOString(), base, commit: git("rev-parse", "HEAD"), dirty: !!git("status", "--porcelain"),
  machine: { os: `${os.type()} ${os.release()} ${os.arch()}`, cpu: os.cpus()[0]?.model, logicalCpus: os.cpus().length, ramGiB: +(os.totalmem() / 2 ** 30).toFixed(1), node: process.version },
  warmupMs: 2000, sampleMs: 5000, probes: [], rows: [],
};
const renderer = (page) => page.evaluate(() => {
  const canvas = document.querySelector("canvas") ?? document.createElement("canvas");
  const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
  if (!gl) throw new Error("WebGL no disponible");
  const ext = gl.getExtension("WEBGL_debug_renderer_info");
  return { vendor: gl.getParameter(ext?.UNMASKED_VENDOR_WEBGL ?? gl.VENDOR), renderer: gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) };
});
async function probe(args) {
  const browser = await chromium.launch({ headless: true, args: ["--mute-audio", ...args] });
  try { const page = await browser.newPage(); return { ...await renderer(page), chrome: browser.version() }; }
  finally { await browser.close(); }
}
async function prepare(page, scenario, level = "default") {
  const route = scenario.path;
  const suffix = scenario.sceneId ? `?lighting=${level}` : "";
  console.log(`Preparando ${scenario.label}${suffix}`);
  await page.goto(`${base}${route}${suffix}`, { waitUntil: "networkidle", timeout: 60000 });
  if (route === "/") {
    // Empieza y salta la escritura; repite si el primer clic llegó antes de hidratar.
    await expect.poll(async () => {
      if (await page.getByRole("button", { name: /continu/i }).isVisible()) return true;
      await page.getByAltText("David", { exact: true }).locator("../..").click({ position: { x: 10, y: 200 } });
      return false;
    }, { timeout: 60000, intervals: [500] }).toBe(true);
    await page.getByRole("button", { name: /continu/i }).click({ timeout: 30000 });
  } else if (route === "/adventure") {
    await expect.poll(async () => {
      if (await page.locator("canvas").count()) return true;
      const start = page.getByRole("button", { name: /EMPEZAR|START|CONTINUAR|CONTINUE/ });
      if (await start.isVisible()) await start.click();
      return false;
    }, { timeout: 60000, intervals: [500] }).toBe(true);
  }
  if (route.startsWith("/lab/")) {
    const id = route.split("/").at(-1);
    await expect(page.getByTestId(`${id}-stage`)).toHaveAttribute("data-ready", "true", { timeout: 60000 });
  } else {
    await page.locator("canvas").waitFor({ timeout: 60000 });
    await expect(page.locator('[aria-label="Cargando…"]')).toHaveCount(0, { timeout: 60000 });
    if (route === "/adventure") {
      await expect(page.getByTestId("adventure-status")).toHaveAttribute("data-scene", scenario.sceneId);
      await expect(page.getByTestId("adventure-status")).toHaveAttribute("data-speech", "off", { timeout: 60000 });
      if (scenario.flags) await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("adventure:pointclick-save"))?.flags?.["leak.fixed"])).toBe(scenario.flags["leak.fixed"]);
    }
  }
  if (route === "/lab/lighting") {
    await page.getByLabel("Lámpara fija", { exact: true }).check();
    await page.getByLabel("Linterna encendida", { exact: true }).check();
    await page.getByLabel("Carácter de la linterna", { exact: true }).selectOption("flame");
    // Centra el escenario: los controles quedan fuera de la ventana móvil durante la medida.
  }
  // El loader del personaje puede terminar antes que las texturas de fondo y planos.
  await page.waitForLoadState("networkidle", { timeout: 60000 });
  await page.locator("canvas").scrollIntoViewIfNeeded();
}
async function measure(page) {
  return page.evaluate(async () => {
    const until = (ms) => new Promise((resolve) => {
      let start;
      const tick = (t) => { start ??= t; if (t - start >= ms) resolve(); else requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    await until(2000);
    return new Promise((resolve) => {
      let start, previous; const deltas = [];
      const tick = (t) => {
        start ??= t;
        if (previous !== undefined) deltas.push(t - previous);
        previous = t;
        if (t - start < 5000) { requestAnimationFrame(tick); return; }
        const sortedFps = deltas.map((dt) => 1000 / dt).sort((a, b) => a - b);
        const slowFrames = deltas.filter((dt) => dt > 50).length;
        resolve({ meanFps: +(deltas.length * 1000 / (t - start)).toFixed(2), p5Fps: +sortedFps[Math.floor((sortedFps.length - 1) * .05)].toFixed(2), slowFrames, slowPercent: +(slowFrames * 100 / deltas.length).toFixed(2), frames: deltas.length, elapsedMs: +(t - start).toFixed(2), deltasMs: deltas });
      };
      requestAnimationFrame(tick);
    });
  });
}

const native = await probe([]);
const physical = !/swiftshader|llvmpipe|software|basic render/i.test(native.renderer);
report.probes.push({ mode: "native", ...native, physical });
const software = await probe(softwareArgs);
report.probes.push({ mode: "software", ...software, physical: false });
if (!/swiftshader/i.test(software.renderer)) throw new Error(`No se confirmó SwiftShader: ${software.renderer}`);
console.log(`Renderer nativo: ${native.renderer}; GPU física: ${physical ? "sí" : "no"}`);
console.log(`Renderer forzado: ${software.renderer}`);
const modes = [{ name: "software", args: softwareArgs }, ...(physical ? [{ name: "native", args: [] }] : [])];
await mkdir("output/perf", { recursive: true });
for (const mode of modes) {
  const browser = await chromium.launch({ headless: true, args: ["--mute-audio", ...mode.args, "--autoplay-policy=no-user-gesture-required"] });
  try {
    for (const profile of profiles) for (const scenario of routes) {
      const context = await browser.newContext({ viewport: profile.viewport, isMobile: profile.mobile, hasTouch: profile.mobile, deviceScaleFactor: 1, locale: "es-ES", reducedMotion: "no-preference" });
      try {
        if (scenario.sceneId) await context.addInitScript(({ sceneId, flags }) => {
          localStorage.setItem("adventure:pointclick-save", JSON.stringify({
            version: 1, sceneId, flags: { "intro.done": true, ...flags },
            inventory: Array(9).fill(null), placedItems: [],
            // La habitación conserva la siembra inicial del pico, como tras su intro normal.
            seededSceneIds: sceneId === "adv-room" ? [] : ["adv-room", "adv-town", "adv-backlog", "adv-engine", "adv-heap"],
            visitedSceneIds: [sceneId],
          }));
        }, { sceneId: scenario.sceneId, flags: scenario.flags ?? {} });
        const page = await context.newPage();
        const errors = []; page.on("pageerror", (e) => errors.push(e.message));
        page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()}: ${r.url()}`); });
        page.on("requestfailed", (r) => { if (!r.failure()?.errorText?.includes("ERR_ABORTED")) errors.push(`${r.failure()?.errorText}: ${r.url()}`); });
        const cdp = await context.newCDPSession(page);
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: profile.cpu });
        if (!scenario.sceneId) await prepare(page, scenario);
        const quality = page.getByLabel("Calidad", { exact: true });
        const qualities = scenario.sceneId || await quality.count() ? ["low", "medium", "high"] : ["default"];
        for (const level of qualities) {
          if (scenario.sceneId) await prepare(page, scenario, level);
          else if (level !== "default") { await quality.selectOption(level); await page.locator("canvas").scrollIntoViewIfNeeded(); }
          const actualRenderer = await renderer(page);
          const metrics = await measure(page);
          if (errors.length) throw new Error(`${scenario.label}: ${errors.join("; ")}`);
          const row = { mode: mode.name, profile: profile.name, route: scenario.label, quality: level, cpuRate: profile.cpu, viewport: profile.viewport,
            url: page.url(), sceneId: scenario.sceneId ?? null, flags: scenario.flags ?? {},
            canvas: await page.locator("canvas").boundingBox(), reducedMotion: "no-preference", renderer: actualRenderer, ...metrics };
          report.rows.push(row);
          console.log(`${mode.name} ${profile.name} ${scenario.label} ${level}: ${metrics.meanFps} fps, p5 ${metrics.p5Fps}, >50 ms ${metrics.slowFrames}`);
        }
      } finally { await context.close(); }
    }
  } finally { await browser.close(); }
}
const table = report.rows.map(({ mode, profile, route, quality, meanFps, p5Fps, slowFrames, slowPercent }) => ({ mode, profile, route, quality, meanFps, p5Fps, slowFrames, slowPercent }));
console.table(table);
const markdown = ["| Renderer | Perfil | Ruta | Calidad | FPS media | FPS p5 | >50 ms | % >50 ms |", "|---|---|---|---|---:|---:|---:|---:|", ...table.map((r) => `| ${Object.values(r).join(" | ")} |`)].join("\n");
const name = `output/perf/${report.date.replace(/[:.]/g, "-")}`;
await writeFile(`${name}.json`, JSON.stringify(report, null, 2));
await writeFile(`${name}.md`, markdown + "\n");
console.log(`Resultados: ${name}.json y ${name}.md`);
