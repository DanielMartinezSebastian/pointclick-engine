// "The Last Light", played from the first line to the last with real clicks: the jump, the oil, the radio, the fuse, the lamp and the end. Then, on a phone and in English.
// Use: node e2e/smoke-last-light.mjs [url]
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium, devices } from "playwright";

const base = process.argv[2] ?? "http://localhost:3000", output = ".playwright-mcp/last-light", errors = []; await mkdir(output, { recursive: true });
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] }), pass = (text) => console.log(`PASS  ${text}`); let page, shots = 0;
const watch = (p) => { p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); }); p.on("response", (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); }); };
const status = () => page.getByTestId("last-light-status").evaluate((e) => ({ ...e.dataset, flags: JSON.parse(e.dataset.flags) })), shot = (name) => page.screenshot({ path: `${output}/${String(shots++).padStart(2, "0")}-${name}.png` });
/** Reads everything until the robot is free again, or there is something to answer. */
async function read(limit = 90000) {
  const said = [], until = Date.now() + limit; let quiet = 0;
  while (Date.now() < until) {
    const now = await status(), speech = await page.locator("[class*=speech]").allInnerTexts(); if (speech[0] && said.at(-1) !== speech[0]) said.push(speech[0]);
    if (await page.getByRole("option").count()) return said;
    // The text waits for the camera.
    if (now.speech === "on" && !speech[0]) { await page.waitForTimeout(60); continue; }
    if (now.speech === "on") { await page.waitForTimeout(250); await page.keyboard.press("Space"); quiet = 0; } else if (now.locked !== "true") { if (++quiet > 5) return said; } else quiet = 0;
    await page.waitForTimeout(120);
  }
  throw new Error(`it does not end: ${JSON.stringify(await status())}`);
}
/** Places are those of the paintings, at 320 x 180; the rooms are bigger, and the camera moves over them. */
const SCALE = { pier: 1.2, "engine-room": 1.2, "lantern-room": 1.1, "fuse-box": 1, lookout: 1.4 }, spotOf = async (x, y) => { const r = await page.getByTestId("last-light").boundingBox(), k = SCALE[(await status()).scene], [left, top] = await page.evaluate(() => window.lastLightCorner()); return [r.x + Math.min(318, Math.max(2, x * k - left)) / 320 * r.width, r.y + Math.min(178, Math.max(2, y * k - top)) / 180 * r.height]; };
const touch = async (x, y) => { await page.mouse.click(...await spotOf(x, y)); await page.waitForTimeout(500); };
/** Uses something, and waits for him to get there and finish. */
async function use(x, y) { await touch(x, y); for (let i = 0; i < 80; i++) { const s = await status(); if (s.speech === "on" || s.locked === "true" || s.walking !== "true") break; await page.waitForTimeout(120); } await page.waitForTimeout(300); return read(); }
/** The page is drawn before it listens. */
const begin = async (name) => { await page.waitForLoadState("networkidle"); await page.getByRole("button", { name }).click(); await page.getByTestId("last-light-status").waitFor({ state: "attached" }); };
const answer = async (text) => { await page.getByRole("option", { name: text }).click(); await page.waitForTimeout(300); return read(); };

try {
  page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: "es-ES" }); watch(page); await page.addInitScript(() => localStorage.setItem("last-light.monitor", "1")); await page.goto(`${base}/demos/last-light?test`); await begin("Empezar"); await page.waitForTimeout(1500);
  const waking = await read(); assert(waking.some((l) => /sirena/.test(l)) && waking.some((l) => /Ya voy/.test(l)), waking.join(" | ")); await shot("awake"); pass("he wakes up with the horn of the ship");
  assert.match((await use(34, 118)).join(), /siesta/); await use(160, 124); assert.equal((await status()).flags["pier.east"], true); await shot("jumped"); pass("he takes a run and jumps the gap");
  assert.match((await use(283, 90)).join(), /Oxidada/); assert.equal((await status()).scene, "pier"); assert.match((await use(244, 104)).join(), /aceitera/); assert.equal(await page.locator("[class*=bag] li").count(), 1); await shot("oil"); pass("the door is rusted shut, and the barrel hides an oil can");
  // The name goes with the mouse, the pointer says what is done there, and what he carries has something to say.
  const over = async (x, y) => { await page.mouse.move(...await spotOf(x, y)); await page.waitForTimeout(400); return [(await page.locator(".pce-pointer-label").allInnerTexts())[0], await page.getByTestId("last-light-cursor").getAttribute("data-state")]; };
  assert.deepEqual(await over(283, 90), ["Puerta del faro", "use"]); assert.deepEqual(await over(244, 104), ["Barril", "use"]); assert.deepEqual(await over(150, 60), [undefined, null]);
  await page.getByRole("button", { name: "Aceitera" }).click(); await page.waitForTimeout(400); assert.match((await read()).join(), /bisagras/); pass("the pointer, and a hint of what he carries");
  await use(160, 124); assert.equal((await status()).flags["pier.east"], false); await use(160, 124); assert.equal((await status()).flags["pier.east"], true); pass("he can jump back, and over again");
  await use(283, 90); await page.waitForTimeout(1500); await read(); assert.equal((await status()).scene, "engine-room"); assert.equal(await page.locator("[class*=bag] li").count(), 0); await shot("engine-room"); await page.mouse.move(...await spotOf(292, 90)); await page.waitForTimeout(400); assert.equal(await page.getByTestId("last-light-cursor").getAttribute("data-state"), "use", "the stairs do not say that one can go up yet"); pass("with oil, the door opens");
  assert.match((await use(292, 90)).join(), /corriente/); assert.match((await use(110, 110)).join(), /no arranca/); await use(222, 90); await answer(/oigo/); assert.match((await answer(/Estoy en ello/)).join(), /Date prisa|cortes/); pass("the captain answers on the radio");
  /** From the room to the fuse box, seen from close by, and back. */
  const inScene = (id) => page.waitForFunction((id) => document.querySelector("[data-testid=last-light-status]").dataset.scene === id, id, { timeout: 15000, polling: 100 }), lookCloser = async () => { await touch(184, 80); await inScene("fuse-box"); await page.waitForTimeout(700); return read(); }, stepBack = async () => { await touch(20, 160); await inScene("engine-room"); await page.waitForTimeout(700); await read(); };
  assert.match((await lookCloser()).join(), /Cerrado/); await shot("box-closed"); assert.match((await use(150, 77)).join(), /Falta el fusible/); await shot("fuse-box"); assert.match((await use(153, 77)).join(), /Falta/); await stepBack(); pass("the fuse box is seen from close by: it opens, and it is empty"); await use(222, 90); await shot("radio"); assert.match((await answer(/me verá/)).join(), /mirando/); assert.equal((await status()).flags["radio.off"], true); assert.equal(await page.locator("[class*=bag] li").count(), 1); pass("the only fuse left is the one of the radio");
  assert.match((await lookCloser()).join(), /Aquí va/); assert.match((await use(153, 77)).join(), /Encaja/); await inScene("engine-room"); await page.waitForTimeout(900); await read(); assert.equal((await status()).flags.fused, true); assert.match((await lookCloser()).join(), /en su sitio/); await shot("fuse-placed"); await stepBack(); pass("the fuse goes between its clips, and stays there"); assert.match((await use(110, 110)).join(), /Ronronea/); await page.mouse.move(...await spotOf(292, 90)); await page.waitForTimeout(400); assert.equal(await page.getByTestId("last-light-cursor").getAttribute("data-state"), "go-right"); await shot("power"); pass("the generator starts, after a few blows");
  await use(292, 90); await page.waitForTimeout(1500); await read(); assert.equal((await status()).scene, "lantern-room");
  /** Up to the window, what he says there, and back to the lamp. */
  const lookOut = async (picture) => { await touch(270, 60); await inScene("lookout"); await page.locator("[class*=speech]").waitFor({ timeout: 15000 }); const said = await read(); if (picture) await shot(picture); await page.waitForTimeout(1800); await touch(150, 30); await inScene("lantern-room"); await page.waitForTimeout(900); return said.join(); };
  assert.match(await lookOut("lookout"), /Golondrina/); pass("from the window, the whole sea is seen, and he comes back"); assert.match((await use(290, 172)).join(), /remiendos/); assert.match((await use(94, 42)).join(), /niebla/); await shot("lantern-room");
  await touch(224, 110); await page.waitForFunction(() => JSON.parse(document.querySelector("[data-testid=last-light-status]").dataset.flags).lens, null, { timeout: 60000, polling: 300 }).catch(async () => { await read(); }); await page.waitForTimeout(700); await shot("light");
  const ending = await read(120000); assert(ending.some((l) => /gracias/.test(l)), ending.join(" | ")); assert(ending.some((l) => /volver a dormir/.test(l)), ending.join(" | ")); assert.equal((await status()).flags["story.done"], true); assert.equal(await page.getByText("Fin", { exact: true }).count(), 0); pass("the light, the ship that turns, and the thank you");
  assert.match(await lookOut("lookout-lit"), /El mar entero/); assert.match(await lookOut(), /Allá va/); assert.match((await use(161, 90)).join(), /todos despiertos/); await shot("after"); pass("he stays for as long as he likes, looking at the sea");
  await touch(40, 130); await page.getByTestId("last-light-ending").waitFor({ timeout: 30000 }); assert.equal(await page.getByTestId("last-light-title-robot").count(), 0); await page.getByTestId("last-light-credit").filter({ hasText: "Daniel Martínez Sebastián" }).waitFor({ timeout: 30000 }); assert.equal(await page.getByText("Fin", { exact: true }).isVisible(), false); await page.getByTestId("last-light-credit").filter({ hasText: "Point & Click Game Engine" }).waitFor({ timeout: 30000 }); await page.getByText("Fin", { exact: true }).waitFor({ timeout: 30000 }); await page.waitForTimeout(1600); await shot("end"); assert.equal(await page.locator("[class*=night]").count(), 0); pass("he goes down to sleep, it gets dark, and it ends with its lighthouse lit, who made it, and the menu");
  assert.equal(await page.getByRole("link", { name: "Daniel Martínez Sebastián" }).getAttribute("href"), "https://www.martinezsebastian.com/sobre-mi"); assert.equal(await page.locator("[class*=titleCopy] button").count(), 1); await page.getByRole("button", { name: "Volver a jugar" }).click(); await page.waitForTimeout(1500); assert.equal((await status()).scene, "pier"); pass("it can be played again"); await page.close();

  // What stands on the deck is not walked through: he goes round it.
  page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: "es-ES" }); watch(page); await page.goto(`${base}/demos/last-light?test&debug=awake`); await page.getByTestId("last-light-status").waitFor({ state: "attached" }); await page.waitForTimeout(3000);
  await page.getByTestId("debug-menu").filter({ hasText: /\d+, \d+/ }).waitFor({ timeout: 20000 }); const trodden = async () => (await page.getByTestId("debug-menu").innerText()).match(/· (\d+), (\d+)/).slice(1).map((n) => n / 1.2), rows = []; await page.keyboard.down("ArrowLeft"); for (let i = 0; i < 24; i++) { await page.waitForTimeout(100); rows.push(await trodden()); } await page.keyboard.up("ArrowLeft");
  assert(rows.every(([x, y]) => x > 58 || y > 131 || y < 125.5), JSON.stringify(rows)); pass("he goes round the crate"); await page.close();

  const phone = await browser.newContext({ ...devices["Pixel 7"], locale: "en-GB" }); page = await phone.newPage(); watch(page); await page.goto(`${base}/demos/last-light?test`); await begin("Start"); await page.waitForTimeout(2500); assert((await read()).some((l) => /coming/.test(l)));
  const spot = await spotOf(66, 131); assert(spot[0] > 0 && spot[0] < page.viewportSize().width); await page.touchscreen.tap(...spot); await page.waitForTimeout(2500); await shot("phone");
  const tap = async (x, y) => page.touchscreen.tap(...await spotOf(x, y)), inside = async (what) => { const b = await what.boundingBox(), v = page.viewportSize(); return b.x >= 0 && b.y >= 0 && b.x + b.width <= v.width + 1 && b.y + b.height <= v.height + 1; };
  // The room fills the screen, and the stick on the right walks.
  { const room = await page.getByTestId("last-light").boundingBox(), v = page.viewportSize(); assert(room.x <= 1 && room.y <= 1 && room.x + room.width >= v.width - 1 && room.y + room.height >= v.height - 1, JSON.stringify(room)); }
  const steps = async () => Number((await status()).at), stick = page.getByRole("group", { name: "Walk" }), from = await steps(), circle = await stick.boundingBox(), [cx, cy] = [circle.x + circle.width / 2, circle.y + circle.height / 2];
  const finger = (type, x) => stick.dispatchEvent(type, { pointerId: 7, pointerType: "touch", isPrimary: true, bubbles: true, clientX: x, clientY: cy }); await stick.evaluate((e) => { e.setPointerCapture = () => undefined; });
  await finger("pointerdown", cx); await finger("pointermove", cx + 34); await page.waitForTimeout(900); await finger("pointerup", cx + 34); await page.waitForTimeout(400); const walked = await steps(); assert(walked > from + 0.05, `${from} -> ${walked}`); await page.waitForTimeout(400); assert.equal(await steps(), walked); pass("with the stick on the screen");
  await page.waitForTimeout(1200); await tap(140, 124); await page.locator("[class*=speech]").waitFor(); await page.waitForTimeout(500); assert(await inside(page.locator("[class*=speech]"))); await shot("phone-speech"); await read(); assert.equal((await status()).flags["pier.east"], true); pass("with a finger, the jump");
  await page.evaluate(() => { void window.lastLight.runScript([{ setFlag: "room.seen" }, { changeScene: "engine-room" }, { wait: 1500 }, { startDialogue: "captain.call" }], { lane: "test" }); }); await page.getByRole("option").first().waitFor(); await page.waitForTimeout(900);
  for (const one of await page.getByRole("option").all()) assert(await inside(one)); assert(await inside(page.locator("[class*=speech]"))); await shot("phone-radio"); await page.getByRole("option").first().tap(); await page.waitForTimeout(500); await page.getByRole("option").last().tap(); await read();
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await page.getByRole("button", { name: "Show what can be touched" }).tap(); await page.waitForTimeout(300); assert(await page.getByText("Fuse box").count()); await shot("phone-names");
  await page.getByRole("button", { name: "Options" }).tap(); await page.getByRole("button", { name: "Leave to the title" }).tap(); await page.getByRole("button", { name: "Start" }).waitFor(); pass("on a phone and in English");
  assert.deepEqual(errors, []); pass("no errors on the page");
} catch (error) { await shot("failure"); console.log("FAIL", error.message, errors.slice(0, 5)); process.exitCode = 1; } finally { await browser.close(); }
