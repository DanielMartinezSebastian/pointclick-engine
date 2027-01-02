// "Fuera de señal", from the title to the end, with what the camera does on the way, what is kept, and a phone.
// Use: npm run smoke:out-of-signal -- http://localhost:3000
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000", out = ".playwright-mcp/out-of-signal"; await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] }), errors = [], pass = (text) => console.log(`PASS  ${text}`);
async function visit(options) {
  const context = await browser.newContext({ locale: "es-ES", ...options }), page = await context.newPage(); page.setDefaultTimeout(40000); page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
  const open = async (button) => { await page.goto(`${base}/demos/out-of-signal`, { timeout: 90000 }); await page.getByRole("button", { name: button, exact: true }).click(); await page.waitForFunction(() => window.signal?.seen().share > 0, null, { timeout: 90000 }); };
  const seen = () => page.evaluate(() => window.signal.seen()), flag = (name) => page.waitForFunction((n) => window.signal.flags()[n], name), room = async (name) => { await page.waitForFunction((n) => window.signal.room() === n, name); await page.waitForTimeout(1500); }, shot = (name) => page.screenshot({ path: `${out}/${name}.png` }), said = page.getByTestId("said");
  /** Until nobody has anything else to say. */
  const quiet = async () => { for (let still = 0; still < 5;) { if (await said.count()) { still = 0; await page.keyboard.press(" "); } else still += 1; await page.waitForTimeout(260); } };
  /** Waits for it as whoever plays does: passing over what is said on the way. */
  const until = async (test, args, what) => { for (const end = Date.now() + 40000; Date.now() < end;) { if (await page.evaluate(test, args)) return; if (await said.count()) await page.keyboard.press(" "); await page.waitForTimeout(200); } throw new Error(`it does not happen: ${what}`); }, press = (id) => page.evaluate((each) => window.signal.use(each), id);
  const use = async (id, [kind, name]) => { await press(id); await until(([kind, name]) => (kind === "room" ? window.signal.room() === name : Boolean(window.signal.flags()[name])), [kind, name], `${id} → ${name}`); if (kind === "room") await page.waitForTimeout(1800); await quiet(); };
  const change = async (id, name) => { const before = await page.evaluate((n) => window.signal.flags()[n], name); await press(id); await until(([n, old]) => window.signal.flags()[n] !== old, [name, before], id); await page.waitForTimeout(400); await quiet(); };
  /** What is already being said is passed over before asking. */
  const hear = async (id, words) => { await quiet(); await press(id); await said.getByText(words).waitFor(); await quiet(); };
  return { page, open, seen, flag, room, shot, quiet, use, said, change, hear };
}
try {
  const { page, open, seen, shot, quiet, use, said, change, hear } = await visit({ viewport: { width: 1440, height: 810 } });
  await open("Empezar"); const far = (await seen()).size; await said.getByText("No recuerdo mi nombre.").waitFor(); assert((await seen()).size > far * 1.4, "the camera comes to her"); assert.match(await said.innerText(), /VOZ/); await shot("intro"); await quiet(); await page.waitForTimeout(3500); const rest = (await seen()).size; assert(Math.abs(rest - 21) < 1.5, `it goes back: ${rest}`); pass("it begins from afar, and comes closer to hear her");
  await page.mouse.move(700, 400); await page.mouse.wheel(0, -500); await page.waitForTimeout(2500); assert((await seen()).size > rest * 1.5); await page.mouse.wheel(0, 500); await page.waitForTimeout(2500); assert(Math.abs((await seen()).size - rest) < 1.5); pass("the wheel goes closer to look around, and back");
  await hear("key-box", "El pestillo es eléctrico."); assert(!(await page.evaluate(() => window.signal.flags().archiveKeyTaken))); const from = await page.evaluate(() => window.signal.at()), time = Date.now(); await page.locator("[data-hotspot=crank]").evaluate((button) => { button.click(); setTimeout(() => button.click(), 120); }); await page.waitForTimeout(2200); const pace = await page.evaluate(([x, , z]) => { const at = window.signal.at(); return Math.hypot(at[0] - x, at[2] - z); }, from) / ((Date.now() - time) / 1000); assert(pace > 0, `two clicks on a thing, and she runs there: ${pace}`); await use("crank", ["flag", "emergencyOn"]); await use("key-box", ["flag", "archiveKeyTaken"]); await page.getByRole("button", { name: "Llave del archivo" }).waitFor(); await use("archive-door", ["room", "archive"]); pass("the crank, the key and the door");

  for (const i of [0, 1, 2]) await change(`dial-${i}`, `dial.${i}`); await hear("check", "No coincide"); assert(!(await page.evaluate(() => window.signal.flags().archiveSolved)), "one turn of each is not enough"); assert((await seen()).close, "the cabinet is seen whole"); await shot("cabinet"); await change("dial-0", "dial.0"); await change("dial-2", "dial.2"); await use("check", ["flag", "archiveSolved"]); await use("cabinet", ["flag", "reelTaken"]); pass("the three drawings open the cabinet, and she remembers her name");
  await page.waitForTimeout(600); await page.reload(); await open("Continuar"); await page.waitForTimeout(1500); assert.equal(await page.evaluate(() => window.signal.room()), "archive"); assert.equal(await page.evaluate(() => window.signal.flags().reelTaken), true); await page.getByRole("button", { name: "Bobina", exact: true }).waitFor(); pass("it is kept, and goes on where it was");

  await use("control-door", ["room", "control"]); await shot("control"); await change("routing", "routing"); await hear("stop", "debe ir aquí"); assert(!(await page.evaluate(() => window.signal.flags().signalStopped)), "not without the reel"); await use("spindle", ["flag", "reelInserted"]); await use("stop", ["flag", "signalStopped"]); await page.waitForTimeout(3000); await quiet(); await shot("herself"); pass("the reel, LOCAL and DETENER, in any order");
  await use("to-archive", ["room", "archive"]); await use("to-lobby", ["room", "lobby"]); await use("exit", ["flag", "exitOpen"]); await page.getByText("03:17").waitFor(); await page.getByText("03:18").waitFor(); await page.getByRole("button", { name: "Volver al inicio" }).click(); await page.getByRole("button", { name: "Empezar" }).waitFor(); pass("she leaves, and the story ends");

  {
    const phone = await visit({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }); await phone.page.goto(`${base}/demos/out-of-signal`); await phone.page.waitForTimeout(1500); await phone.shot("phone-title"); await phone.open("Empezar"); await phone.said.getByText("No recuerdo mi nombre.").waitFor(); await phone.quiet(); await phone.page.waitForTimeout(3500); assert(Math.abs((await phone.seen()).size - 21) < 1.5); await phone.shot("phone"); await phone.page.getByRole("button", { name: "Pausa" }).tap(); await phone.page.getByText("Interferencia").waitFor(); await phone.page.waitForTimeout(300); await phone.shot("phone-menu"); assert.equal(await phone.page.evaluate(() => document.documentElement.scrollWidth), 390); pass("on a phone she measures the same, and the menu fits");
  }
  assert.deepEqual(errors, []); pass("no errors on the page");
} finally { await browser.close(); if (errors.length) console.log(errors); }
