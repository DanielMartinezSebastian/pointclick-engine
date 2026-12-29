// Two games on a page (/lab/several-games): each with its state, its conversation, its pause, and the keyboard for the last one touched.
// Use: node e2e/smoke-several-games.mjs [base]
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:3000", SHOTS = "output/several-games";
await mkdir(SHOTS, { recursive: true });
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] });
let failed = 0, total = 0;
const check = (name, ok, detail = "") => { total++; if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`); };
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 760 }, locale: "es-ES" }), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`${BASE}/lab/several-games`);
  await page.waitForFunction(() => { const all = [...document.querySelectorAll("[data-curtain]")]; return all.length === 2 && all.every((e) => e.style.opacity === "0"); }, null, { timeout: 40000 });
  await page.waitForTimeout(1000);
  const games = [page.getByRole("region", { name: "El pueblo" }), page.getByRole("region", { name: "La mazmorra" })];
  const panels = async () => Promise.all(["El pueblo", "La mazmorra"].map((name) => page.getByTestId(`panel-${name}`).innerText().then((t) => t.replace(/\s+/g, " "))));
  const uses = async () => (await panels()).map((t) => Number(/Usos: (\d+)/.exec(t)[1])), xs = async () => (await panels()).map((t) => Number(/x: (-?[\d.]+)/.exec(t)[1]));
  const said = () => Promise.all(games.map((g) => g.locator("[data-hotspot-buttons] [aria-live]").textContent()));
  const canvas = async (i) => games[i].locator("canvas").first().boundingBox();
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
  await shot("1-inicio");

  // Walking in one does not move the other.
  const before = await xs(), left = await canvas(0);
  await page.mouse.click(left.x + left.width * 0.8, left.y + left.height * 0.9);
  await page.waitForTimeout(2500);
  const after = await xs();
  check("un clic en uno mueve solo al suyo", after[0] > before[0] + 1 && after[1] === before[1], `${before} → ${after}`);

  // The same thing, with the same flags, in both.
  await games[0].getByRole("button", { name: "Carteles" }).focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelectorAll("[data-hotspot-buttons] [aria-live]")[0].textContent !== "", null, { timeout: 8000 }).catch(() => {});
  const lines = await said();
  check("habla uno y el otro calla", lines[0] !== "" && lines[1] === "", JSON.stringify(lines));
  check("las marcas no se comparten", (await uses()).join() === "1,0", (await uses()).join());

  // Two conversations open at once.
  await games[1].getByRole("button", { name: "Luz" }).focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelectorAll("[role=listbox]").length === 2, null, { timeout: 15000 }).catch(() => {});
  const lists = await page.getByRole("listbox").count();
  check("las dos conversaciones están abiertas a la vez", lists === 2, String(lists));
  const boxes = await Promise.all(games.map(async (g) => [await g.getByRole("listbox").boundingBox(), await g.locator("canvas").first().boundingBox()]));
  check("cada lista de respuestas, dentro de su juego", boxes.every(([list, game]) => list && list.x >= game.x && list.x + list.width <= game.x + game.width && list.y + list.height <= game.y + game.height));
  await shot("2-dos-conversaciones");
  await games[1].getByRole("option", { name: /Quién eres/ }).click();
  await page.waitForFunction(() => /mazmorra/.test(document.querySelectorAll("[data-hotspot-buttons] [aria-live]")[1].textContent), null, { timeout: 8000 }).catch(() => {});
  const answers = await said();
  check("responder en una no toca la otra", /mazmorra/.test(answers[1]) && !/mazmorra|pueblo\./.test(answers[0]) && (await games[0].getByRole("listbox").count()) === 1, JSON.stringify(answers));
  await games[0].getByRole("option", { name: /Hasta luego/ }).click();
  await page.waitForTimeout(5000);

  // The keyboard belongs to the last one touched.
  const right = await canvas(1);
  await page.mouse.click(right.x + right.width * 0.5, right.y + right.height * 0.92);
  await page.waitForTimeout(1800);
  const start = await xs();
  await page.keyboard.down("ArrowRight");
  await page.waitForTimeout(600);
  await page.keyboard.up("ArrowRight");
  await page.waitForTimeout(300);
  const end = await xs();
  check("las flechas mueven solo al último tocado", end[1] > start[1] + 0.5 && Math.abs(end[0] - start[0]) < 0.05, `${start} → ${end}`);

  // Stopping one lets the other go on.
  await games[0].getByRole("button", { name: "Parar" }).click();
  check("se para uno", (await games[0].getByRole("button", { name: "Seguir" }).count()) === 1 && (await games[1].getByRole("button", { name: "Parar" }).count()) === 1);
  const still = await xs();
  await page.mouse.click(right.x + right.width * 0.4, right.y + right.height * 0.92);
  await page.waitForTimeout(1800);
  const moved = await xs();
  check("y el otro sigue", moved[0] === still[0] && Math.abs(moved[1] - still[1]) > 0.5, `${still} → ${moved}`);
  await games[0].getByRole("button", { name: "Seguir" }).click();
  const shared = await page.evaluate(() => window.games.map((g) => Object.keys(g.getScenes()).join()));
  check("cada uno conoce solo sus escenas", shared.join("|") === "town|dungeon", shared.join("|"));
  await shot("3-fin");
  check("sin errores", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (error) { check("terminó sin excepción", false, error.message.slice(0, 300)); } finally { await browser.close(); }
console.log(`\n${total - failed}/${total} comprobaciones correctas`);
process.exit(failed ? 1 : 0);
