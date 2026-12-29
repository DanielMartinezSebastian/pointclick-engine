// Conversations are passed with space, as with a click, in any game; and in BASS the pointer of the doors points with its tip.
// Use: node e2e/smoke-talk.mjs [url]
import { chromium } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:3000";
let passed = 0, failed = 0;
const check = (name, ok, detail = "") => { if (ok) passed++; else failed++; console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`); };
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] });
const open = async (path) => { const page = await browser.newPage({ viewport: { width: 1280, height: 860 }, locale: "es-ES" }); page.errors = []; page.on("pageerror", (e) => page.errors.push(e.message)); await page.route("**/bass-ref/mouse/**", (route) => route.abort()); await page.goto(BASE + path); return page; };

{
  const page = await open("/demos/bass?debug=12,150,130"), status = page.getByTestId("bass-status"), options = page.locator("img[role=button]"), said = () => status.evaluate((e) => (e.dataset.speech === "on" ? e.dataset.speechKey : ""));
  await status.waitFor({ state: "attached", timeout: 60000 }); await page.waitForTimeout(3500);
  const room = await page.getByTestId("bass-ref").boundingBox(), at = (x, y) => [room.x + ((x + 0.5) * room.width) / 320, room.y + ((y + 0.5) * room.height) / 192];
  // The arrow of the exit: its tip, the first column of the drawing, at the place it points at.
  await page.mouse.move(...at(56, 90)); await page.mouse.move(...at(52, 90)); await page.waitForTimeout(300);
  const cursor = page.getByTestId("bass-cursor"), box = await cursor.boundingBox(), [px, py] = at(52, 90), cell = room.width / 320;
  check("BASS: la flecha de la puerta apunta con la punta", Math.abs(box.x - px) <= cell && Math.abs(box.y + 5 * (room.height / 192) - py) <= room.height / 192, `${Math.round(box.x - px)}, ${Math.round(box.y - py)}`);
  check("BASS: el puntero no depende de la red", await cursor.evaluate((img) => img.complete && img.naturalWidth > 0));

  // Joey wanders about: he is looked for wherever he is.
  for (let i = 0; i < 12 && !(await options.count()); i++) {
    const where = await page.getByTestId("bass-player").evaluate((e) => JSON.parse(e.dataset.npcs).joey);
    if (where) { const spot = at(where[0] / 0.0837 + 160, (where[2] - 12.12) / 0.4225 + 140 - 4); await page.mouse.move(...spot); await page.mouse.click(...spot, { button: "right" }); }
    await page.waitForTimeout(900);
  }
  check("BASS: Joey ofrece qué decir", (await options.count()) > 0);
  await page.waitForTimeout(400); await page.keyboard.press("e");
  const lines = [], from = Date.now(); let last = Date.now();
  // Without space, each phrase lasts several seconds. It ends when the answers come back or nobody is speaking any more.
  while (Date.now() - from < 15000 && Date.now() - last < 1500 && (lines.length === 0 || !(await options.count()))) { const now = await said(); if (now) { last = Date.now(); if (lines.at(-1)?.key !== now) lines.push({ key: now, ms: 0, at: last }); lines.at(-1).ms = last - lines.at(-1).at; await page.keyboard.press("Space"); } await page.waitForTimeout(100); }
  check("BASS: el espacio pasa las frases", lines.length >= 1 && lines.every(({ ms }) => ms < 700), lines.map(({ key, ms }) => `${key} ${ms} ms`).join(", "));
  check("BASS: sin errores", page.errors.length === 0, page.errors.join(" | "));
  await page.close();
}
{
  const page = await open("/demos/queen?test&debug=73"), status = page.getByTestId("queen-status"), speech = () => status.getAttribute("data-speech");
  await page.waitForFunction(() => window.queen && !window.queen.busy(), null, { timeout: 60000 }); await page.waitForTimeout(1500);
  await page.evaluate(() => { const q = window.queen, n = q.world.objectsOf(73).find((o) => q.world.visible(o)); void q.do("look", n); });
  await page.waitForFunction(() => document.querySelector("[data-testid=queen-status]").dataset.speech === "on", null, { timeout: 15000 });
  await page.keyboard.press("Space"); await page.waitForTimeout(250);
  check("Queen: el espacio pasa la frase", (await speech()) === "off" || (await page.evaluate(() => !window.queen.busy())));
  check("Queen: sin errores", page.errors.length === 0, page.errors.join(" | "));
  await page.close();
}
await browser.close();
console.log(`${passed}/${passed + failed} comprobaciones correctas`);
process.exit(failed ? 1 : 0);
