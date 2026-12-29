// Headless smoke test of /example-minimal: a game that only imports from the packages.
// Use: node e2e/smoke-minimal.mjs [baseUrl]   (it needs the demo's server running)
// SMOKE_PATH changes the path of the page (/example-minimal by default); it is for trying the same example served from a project outside the
// monorepo.
import { chromium } from "playwright";
import { fastMode, smokeUrl, waitForSpeechOff, reportDuration } from "./smoke-timing.mjs";

const BASE = process.argv[2] ?? "http://localhost:3000";
const PAGE_PATH = process.env.SMOKE_PATH ?? "/example-minimal";
const TROPHY = [789, 540]; // 1280x720 viewport, scene minimal-a
const NOTICE = [770, 340]; // hotspot `notice` (the sign on the wall), same viewport
const checks = [];
const check = (name, ok, detail = "") => {
  checks.push(Boolean(ok));
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
};

const browser = await chromium.launch({
  headless: true,
  args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url().slice(0, 120)}`); });

const status = async () => (await page.textContent('[data-testid="minimal-status"]')) ?? "";
const waitForStatus = async (pattern, timeoutMs) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (pattern.test(await status())) return true;
    await page.waitForTimeout(500);
  }
  return false;
};

try {
  await page.goto(smokeUrl(`${BASE}${PAGE_PATH}`), { waitUntil: "networkidle" });
  await page.waitForSelector("canvas", { timeout: 30000 });
  check("arranca en la escena inicial con el ítem sembrado", await waitForStatus(/escena: minimal-a \| inventario: 0 \| en escena: 1/, 20000), await status());
  await page.waitForTimeout(4000);

  check("el hotspot empieza sin ver", /cartel: sin ver/.test(await status()), await status());
  await page.mouse.click(...NOTICE);
  check("mirar el hotspot (un solo verbo, sin menú) ejecuta su guion", await waitForStatus(/cartel: visto/, 8000), await status());
  check("el hotspot con un solo verbo no abre menú", (await page.getByRole("menu").count()) === 0);
  await (fastMode ? waitForSpeechOff(page, "minimal-status") : page.waitForTimeout(9000)); // the bubble of the hotspot closes by itself

  await page.mouse.click(...TROPHY);
  check("recoger el ítem con un click lo mete en el inventario", await waitForStatus(/inventario: 1 \| en escena: 0/, 15000), await status());
  await (fastMode ? waitForSpeechOff(page, "minimal-status") : page.waitForTimeout(9000)); // the bubble of picking up closes by itself

  await page.keyboard.down("w");
  const changed = await waitForStatus(/escena: minimal-b/, 20000);
  await page.keyboard.up("w");
  check("caminar hasta la zona de transición cambia de escena", changed, await status());
  check("el inventario se conserva al cambiar de escena", /inventario: 1/.test(await status()), await status());

  check("sin errores de página ni de consola", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (error) {
  check("el smoke terminó sin excepción", false, String(error).slice(0, 300));
} finally {
  if (process.argv[3]) await page.screenshot({ path: process.argv[3] }).catch(() => {});
  await browser.close();
  reportDuration();
}

const failed = checks.filter((ok) => !ok).length;
console.log(`\n${checks.length - failed}/${checks.length} comprobaciones correctas`);
process.exit(failed === 0 ? 0 : 1);
