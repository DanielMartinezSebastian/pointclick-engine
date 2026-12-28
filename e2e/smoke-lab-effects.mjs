// Smoke headless de /lab/effects: abre el laboratorio de efectos, prueba climas, el espacio de la luz y las luces del
// coche, y comprueba que cada cambio cambia la imagen y que no hay errores.
// Uso: node e2e/smoke-lab-effects.mjs [baseUrl]   (requiere el servidor de la demo en marcha)
// EFFECTS_SHOTS=<carpeta> guarda una captura por paso.
import { chromium } from "playwright";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3000";
const shots = process.env.EFFECTS_SHOTS;
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1500, height: 1100 } });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", (e) => errors.push(String(e)));
let failed = 0, passed = 0;
const check = (name, ok, detail = "") => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? "ok  " : "FAIL"}  ${name}${ok ? "" : `  — ${detail}`}`);
};
const stage = () => page.getByTestId("effects-stage");

/** Captura del escenario tras asentarse; con WebGL por software los fotogramas tardan. */
async function capture(name) {
  // Los controles hacen scroll del laboratorio: el escenario vuelve a la vista antes de capturarlo.
  await stage().scrollIntoViewIfNeeded();
  await page.waitForTimeout(2200);
  if (process.env.EFFECTS_DEBUG) console.log(`  ${name}: t=${await stage().getAttribute("data-time")} plano=${await stage().getAttribute("data-shot")}`);
  const clip = await stage().boundingBox();
  return page.screenshot({ clip, timeout: 120000, ...(shots ? { path: `${shots}/${name}.png` } : {}) });
}
/** Diferencia media por canal (0–255) entre dos capturas. */
async function difference(a, b) {
  const [x, y] = await Promise.all([a, b].map((png) => sharp(png).resize(320, 180).removeAlpha().raw().toBuffer()));
  let sum = 0;
  for (let i = 0; i < x.length; i++) sum += Math.abs(x[i] - y[i]);
  return sum / x.length;
}

try {
  await page.goto(`${base}/lab/effects`, { timeout: 240000 });
  await page.waitForSelector('[data-testid="effects-stage"][data-ready="yes"]', { timeout: 180000 });
  const clear = await capture("01-clear");
  check("abre en el pórtico, parado", (await stage().getAttribute("data-shot")) === "columns");

  await page.getByRole("button", { name: "Tormenta" }).click();
  const storm = await capture("02-storm");
  check("la tormenta cambia la imagen (lluvia, bruma y velo)", (await difference(clear, storm)) > 4, `diferencia ${(await difference(clear, storm)).toFixed(2)}`);

  await page.getByRole("button", { name: "Nieve" }).click();
  const snow = await capture("03-snow");
  check("la nieve no es la tormenta", (await difference(storm, snow)) > 2, `diferencia ${(await difference(storm, snow)).toFixed(2)}`);

  await page.getByRole("button", { name: "Despejado" }).click();
  await page.getByRole("button", { name: "Esquina" }).click();
  const world = await capture("04-corner-world");
  await page.getByLabel("Espacio de la luz").selectOption("frame");
  const frame = await capture("05-corner-frame");
  check("luz en la imagen y en el mundo se ven distintas en la esquina", (await difference(world, frame)) > 1.5, `diferencia ${(await difference(world, frame)).toFixed(2)}`);
  await page.getByLabel("Espacio de la luz").selectOption("world");

  await page.getByRole("checkbox", { name: "Faros", exact: true }).uncheck();
  const off = await capture("06-headlights-off");
  check("apagar los faros apaga su luz", (await difference(world, off)) > 1.5, `diferencia ${(await difference(world, off)).toFixed(2)}`);
  await page.getByRole("checkbox", { name: "Faros", exact: true }).check();

  await page.getByRole("button", { name: "Haces de luna" }).click();
  await capture("07-shafts");
  check("sin errores en consola", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("el smoke terminó sin excepción", false, String(e));
} finally {
  await browser.close();
}
console.log(`${passed}/${passed + failed} comprobaciones correctas`);
process.exit(failed ? 1 : 0);
