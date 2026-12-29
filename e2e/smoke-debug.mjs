// The hidden menu of BASS and Queen (`?debug`): it does not come out unless asked for, jumps to another room, copies the report and leaves the
// player's saved games alone.
// Use: node e2e/smoke-debug.mjs [url] [all]   (`all` opens every room)
import { chromium, devices } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:3000", ALL = process.argv[3] === "all";
const GAMES = [
  { path: "/demos/bass", first: "18", next: "3", at: [150, 150], save: null },
  { path: "/demos/queen", first: "73", next: "30", at: [217, 130], save: "pointclick-queen:v1:slot-auto" },
];
let passed = 0, failed = 0;
const check = (name, ok, detail = "") => { if (ok) passed++; else failed++; console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`); };
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] });
for (const { path, first, next, at, save } of GAMES) for (const phone of [false, true]) {
  const name = `${path}${phone ? " móvil" : ""}`, context = await browser.newContext({ ...(phone ? devices["Pixel 7"] : { viewport: { width: 1280, height: 800 } }), locale: "es-ES", permissions: ["clipboard-read", "clipboard-write"] }), page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const menu = page.getByTestId("debug-menu"), tab = menu.getByRole("button", { name: /^DEBUG/ }), room = async (id) => { await tab.filter({ hasText: new RegExp(`· ${id} ·`) }).waitFor({ timeout: 20000 }); await page.waitForTimeout(700); };
  await page.goto(BASE + path); await page.waitForTimeout(1200);
  check(`${name}: sin pedirlo no sale`, (await menu.count()) === 0);
  await page.goto(`${BASE}${path}?debug=${first},${at}`); await room(first);
  const [x, y] = (await tab.innerText()).split("·").at(-1).split(",").map(Number);
  check(`${name}: la dirección abre la sala en su sitio`, Math.abs(x - at[0]) <= 3 && Math.abs(y - at[1]) <= 3, `${x}, ${y}`);
  await tab.click();
  const box = await menu.boundingBox(), view = page.viewportSize();
  check(`${name}: el panel cabe`, box.x >= 0 && box.x + box.width <= view.width && box.y + box.height <= view.height);
  await menu.locator("select").selectOption(next); await room(next);
  check(`${name}: salta a otra sala`, true);
  await menu.getByRole("button", { name: "Copiar informe" }).click(); await page.waitForTimeout(200);
  const report = await page.evaluate(() => navigator.clipboard.readText());
  check(`${name}: el informe dice la sala y lleva un enlace para volver`, report.includes(`sala ${next} `) && report.includes(`?debug=${next},`) && !report.includes("partida:"), report.split("\n")[0]);
  await menu.getByRole("button", { name: "Copiar con la partida" }).click(); await page.waitForTimeout(200);
  check(`${name}: y, si se pide, la partida`, (await page.evaluate(() => navigator.clipboard.readText())).includes("partida: "));
  if (save) check(`${name}: la partida automática no se toca`, (await page.evaluate((key) => localStorage.getItem(key), save)) === null);
  if (ALL && !phone) {
    const ids = await menu.locator("select option").evaluateAll((all) => all.map((o) => o.value).filter(Boolean)), bad = [];
    for (const id of ids) { const before = errors.length; await menu.locator("select").selectOption(id).catch(() => undefined); await page.waitForTimeout(1300); const now = (await tab.innerText()).split("·")[1]?.trim(); if (now !== id || errors.length > before) bad.push(`${id}→${now}${errors.slice(before).join(" ").slice(0, 80)}`); }
    check(`${name}: se abren las ${ids.length} salas`, bad.length === 0, bad.join(" | "));
  }
  check(`${name}: sin errores`, errors.length === 0, errors.slice(0, 3).join(" | "));
  await page.screenshot({ path: `output/debug${path.replaceAll("/", "-")}${phone ? "-movil" : ""}.png` });
  await context.close();
}
await browser.close();
console.log(`${passed}/${passed + failed} comprobaciones correctas`);
process.exit(failed ? 1 : 0);
