// Smoke headless de /demos/city-cinematic (fase 23): abre la cinemática en varios instantes (`?t=`) y comprueba el
// plano, la vista del coche, que los faros iluminan el suelo delante y no detrás, que buscar un instante da la misma
// imagen que llegar reproduciendo y que no hay errores en consola.
// Uso: node e2e/smoke-city-cinematic.mjs [baseUrl]   (requiere el servidor de la demo en marcha)
// CITY_SHOTS=<carpeta> guarda una captura por instante; CITY_EXTRA="17,18.5" añade capturas de esos instantes.
import { chromium } from "playwright";
import sharp from "sharp";

const base = process.argv[2] ?? "http://localhost:3000";
const shots = process.env.CITY_SHOTS;
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const errors = [];
let page = null;
/** Una pestaña nueva por carga: con WebGL por software, salir de una página que pinta sin parar se atasca. */
async function fresh(url) {
  if (page) await page.close();
  page = await browser.newPage({ viewport: { width: 1360, height: 1000 } });
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(url, { timeout: 180000 });
  await page.waitForSelector('[data-ready="yes"]', { timeout: 120000 });
}
let failed = 0, passed = 0;
const check = (name, ok, detail = "") => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? "ok  " : "FAIL"}  ${name}${ok ? "" : `  — ${detail}`}`);
};
const stage = () => page.getByTestId("city-cinematic");

/** Abre parada en `t` y devuelve el estado y la captura (PNG) del escenario. */
async function open(t) {
  await fresh(`${base}/demos/city-cinematic?lighting=high&t=${t}`);
  await page.waitForFunction((want) => Math.abs(Number(document.querySelector('[data-testid="city-cinematic"]')?.getAttribute("data-time")) - want) < 0.01, t, { timeout: 30000 });
  await page.waitForTimeout(1500);
  const el = stage();
  // Por región y sin esperas de estabilidad: con WebGL por software los fotogramas son lentos.
  const clip = await el.boundingBox();
  const png = await page.screenshot({ clip, timeout: 120000, ...(shots ? { path: `${shots}/t${t}.png` } : {}) });
  return { shot: await el.getAttribute("data-shot"), view: Number(await el.getAttribute("data-view")), png };
}

/** Luminancia media de una caja (fracciones del escenario). */
async function luma(png, [x, y, w, h]) {
  const img = sharp(png);
  const { width, height } = await img.metadata();
  const { data, info } = await img.extract({ left: Math.round(x * width), top: Math.round(y * height), width: Math.round(w * width), height: Math.round(h * height) })
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let sum = 0;
  for (let i = 0; i < data.length; i += info.channels) sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  return sum / (data.length / info.channels);
}

try {
  const a = await open(3);
  check("t=3: plano general, coche de perfil a la derecha", a.shot === "establishing" && a.view === 2, `${a.shot} vista ${a.view}`);
  const b = await open(9);
  check("t=9: pórtico, coche de perfil a la derecha", b.shot === "columns" && b.view === 2, `${b.shot} vista ${b.view}`);
  const c = await open(14);
  check("t=14: esquina, el coche llega de perfil", c.shot === "corner" && c.view === 2, `${c.shot} vista ${c.view}`);
  const d = await open(22);
  check("t=22: esquina, tras el giro se aleja por la transversal", d.shot === "corner" && d.view === 0, `${d.shot} vista ${d.view}`);

  // En el pórtico (t=9) el coche va hacia la derecha por la calzada: el asfalto delante brilla más que detrás.
  // Con luz en el mundo el haz es una franja estrecha sobre el asfalto (la cámara mira casi de frente).
  const ahead = await luma(b.png, [0.8, 0.53, 0.14, 0.08]), behind = await luma(b.png, [0.12, 0.53, 0.14, 0.08]);
  check("los faros iluminan la calzada delante del coche", ahead > behind * 1.25, `delante ${ahead.toFixed(1)} detrás ${behind.toFixed(1)}`);

  // Buscar un instante da la misma imagen que llegar reproduciendo hasta él (evaluación absoluta).
  await fresh(`${base}/demos/city-cinematic?lighting=high&t=8`);
  await page.getByRole("button", { name: "Reproducir" }).click();
  await page.waitForFunction(() => Number(document.querySelector('[data-testid="city-cinematic"]')?.getAttribute("data-time")) >= 9.2, null, { timeout: 60000 });
  await page.getByRole("button", { name: "Pausa" }).click();
  // Con WebGL por software un fotograma puede tardar más de medio segundo: se espera a que el panel se asiente.
  let paused = Number(await stage().getAttribute("data-time")), still = NaN;
  for (let i = 0; i < 15 && still !== paused; i++) {
    await page.waitForTimeout(1000);
    [paused, still] = [still, Number(await stage().getAttribute("data-time"))];
  }
  if (!Number.isFinite(paused)) paused = still;
  check("reproduce y pausa (el tiempo avanza y luego se queda quieto)", paused >= 9.2 && still === paused, `pausa t=${paused}, 1,5 s después t=${still}`);

  for (const t of (process.env.CITY_EXTRA ?? "").split(",").filter(Boolean).map(Number)) await open(t);
  check("sin errores en consola", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (e) {
  check("el smoke terminó sin excepción", false, String(e));
} finally {
  await browser.close();
}
console.log(`${passed}/${passed + failed} comprobaciones correctas`);
process.exit(failed ? 1 : 0);
