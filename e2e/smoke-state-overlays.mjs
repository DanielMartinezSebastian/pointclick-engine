// Visual states without going through dialogues; each case uses a game of its own.
import { chromium } from "playwright";
import fs from "node:fs/promises";
import sharp from "sharp";
const base = process.argv[2] ?? "http://localhost:3000";
const output = "output/state-overlays";
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
async function open(sceneId, flags, reducedMotion = "no-preference") {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "es-ES", reducedMotion });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(sceneId + ": " + m.text() + " " + JSON.stringify(m.location())); });
  page.on("response", (r) => { if (r.status() >= 400) errors.push(r.status() + " " + r.url()); });
  await page.addInitScript(({ sceneId, flags }) => {
    localStorage.setItem("adventure:pointclick-save", JSON.stringify({
      version: 1, sceneId, flags: { "intro.done": true, ...flags }, inventory: Array(12).fill(null),
      placedItems: [], seededSceneIds: ["adv-room", "adv-town", "adv-backlog", "adv-engine", "adv-heap"], visitedSceneIds: [sceneId],
    }));
  }, { sceneId, flags });
  await page.goto(base + "/adventure", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /CONTINUAR/ }).first().click();
  await page.waitForFunction((id) => document.querySelector('[data-testid="adventure-status"]')?.getAttribute("data-scene") === id, sceneId);
  await page.waitForTimeout(1800);
  return { page, context };
}
async function diff(a, b) {
  const aa = await sharp(a).removeAlpha().raw().toBuffer();
  const bb = await sharp(b).removeAlpha().raw().toBuffer();
  let count = 0;
  for (let i = 0; i < aa.length; i += 3) if (Math.abs(aa[i] - bb[i]) + Math.abs(aa[i + 1] - bb[i + 1]) + Math.abs(aa[i + 2] - bb[i + 2]) > 4) count++;
  return count;
}
try {
  for (const [scene, flags, name] of [
    ["adv-room", { "semicolon.found": true, "door.fixed": true }, "room-picked"],
    ["adv-town", { "backlog.open": true, "glitch.fixed": true }, "town-open"],
    ["adv-heap", { "leak.fixed": true }, "heap-bucket"],
  ]) {
    const { page, context } = await open(scene, flags);
    await page.screenshot({ path: output + "/" + name + ".png" });
    console.log("PASS estado cargado", name);
    await context.close();
  }
  for (const reduced of [false, true]) {
    const { page, context } = await open("adv-heap", {}, reduced ? "reduce" : "no-preference");
    const clip = { x: 990, y: 280, width: 65, height: 150 };
    const first = await page.screenshot({ clip, path: output + "/drip-first-" + reduced + ".png" });
    let changes = 0;
    for (let n = 0; n < 4; n++) {
      await page.waitForTimeout(85);
      changes += await diff(first, await page.screenshot({ clip, path: output + "/drip-last-" + reduced + ".png" }));
    }
    if (reduced ? changes !== 0 : changes === 0) throw new Error("Goteo: reduce=" + reduced + ", pixels cambiados=" + changes);
    await page.screenshot({ path: output + "/heap-" + (reduced ? "reduced" : "animated") + ".png" });
    console.log("PASS goteo", reduced ? "quieto con movimiento reducido" : "animado", changes);
    await context.close();
  }
  const { page, context } = await open("adv-engine", {});
  const clip = { x: 550, y: 255, width: 175, height: 60 };
  const a = await page.screenshot({ clip });
  await page.waitForTimeout(1100);
  const changed = await diff(a, await page.screenshot({ clip }));
  if (!changed) throw new Error("El monitor no cambia de intensidad");
  await page.screenshot({ path: output + "/engine-pulse.png" });
  console.log("PASS pulso del monitor", changed);
  await context.close();
  if (errors.length) throw new Error(errors.join("\n"));
  console.log("PASS sin errores de pagina, consola o assets");
} finally {
  await browser.close();
}
