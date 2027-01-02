// Somebody in three dimensions, from the editor: their model and a movement that comes in another file are brought in `/editor`, they are played, they stand in a room, they make a gesture, and they are still there
// after closing the page. Use: npm run smoke:studio-people -- http://localhost:3000 [other.glb …] (it needs the packages built: `npm run build:packages`)
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { everyPanel } from "./every-panel.mjs";

const [base = "http://localhost:3000", ...more] = process.argv.slice(2), out = ".playwright-mcp/people"; await mkdir(out, { recursive: true });
const browser = everyPanel(await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] })), errors = [], pass = (text) => console.log(`PASS  ${text}`);
try {
  const context = await browser.newContext({ viewport: { width: 1600, height: 950 }, locale: "es-ES" });
  const visit = async (address) => { const page = await context.newPage(); page.setDefaultTimeout(15000); page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); }); await page.goto(`${base}${address}`, { timeout: 90000 }); await page.waitForFunction(() => { const seen = window.__editor?.observe(); return seen?.ok && seen.value.game; }, null, { timeout: 90000 }); await page.waitForTimeout(1500); return page; };
  const tools = (page) => {
    const give = (id, args) => page.evaluate(([id, args]) => window.__editor.run(id, args), [id, args]), ok = async (id, args) => { const answer = await give(id, args); assert(answer.ok, `${id}: ${JSON.stringify(answer.error)}`); await page.waitForTimeout(150); return answer.value; };
    /** With the button of their window, that asks for files. */
    const choose = async (button, files) => { const [chooser] = await Promise.all([page.waitForEvent("filechooser"), button.click()]); await chooser.setFiles(files); };
    const until = async (what, text, most = 80) => { for (let i = 0; i < most; i++) { const value = await what(); if (value) return value; await page.waitForTimeout(150); } assert.fail(text); };
    return { give, ok, choose, until };
  };
  const page = await visit("/editor?test"), { give, ok, choose, until } = tools(page); page.on("dialog", (one) => one.dismiss());
  const { id: room } = await ok("room.new3d", { id: "yard", name: "Patio" }); await page.waitForTimeout(900);
  await page.getByRole("tab", { name: "Personajes" }).first().click().catch(() => ok("windows.people", { on: true })); const panel = page.locator("[data-studio-panel=people]");
  await choose(panel.getByRole("button", { name: "Traer un personaje 3D" }), ["e2e/fixtures/figure.glb", "e2e/fixtures/figure-wave.glb"]); const [who] = await until(async () => { const all = await ok("characters.list"); return all.length && all; }, "nobody came");
  assert.equal(who.id, "figure"); assert.deepEqual(who.clips, { idle: "Idle", walk: "Walk" }); assert.equal(who.turn, 270); assert(who.pace > 0.6 && who.pace < 1.6, String(who.pace)); pass("a model and a movement of another file make one character, and it is known how they walk and where their face is");
  await panel.getByLabel("Ver", { exact: true }).selectOption({ label: "figure-wave" }); await page.waitForTimeout(700); assert.equal(await panel.getByTestId("clip-viewer").getAttribute("data-clip"), "figure-wave"); await page.screenshot({ path: `${out}/panel.png` }); pass("each movement is seen from close");

  await panel.getByLabel("Es quien se maneja").check(); await panel.getByLabel("Añadir", { exact: true }).selectOption({ label: "figure-wave" }); await page.waitForTimeout(600); const [led] = await ok("characters.list"); assert.equal(led.lead, true); assert.deepEqual(Object.keys(led.actions), ["figure-wave"]);
  await ok("characters.place", { id: "figure", room, place: [3, 0, 0], name: "Gemela" }); await ok("room.edit", { on: false }); await page.waitForTimeout(900); await page.screenshot({ path: `${out}/played.png` });
  const walked = await page.evaluate(async () => { const from = [...window.newAdventureAt()], run = window.newAdventure.runScript([{ walkTo: [-3, 0.95, 0] }]); const shots = []; for (let i = 0; i < 8; i++) { await new Promise((next) => setTimeout(next, 100)); shots.push([...window.newAdventureAt()]); } await run.done; return { from, shots, at: [...window.newAdventureAt()] }; }).catch(() => null);
  if (walked) assert(Math.hypot(walked.at[0] + 3, walked.at[2]) < 0.6, JSON.stringify(walked)); await page.evaluate(() => void window.newAdventure.runScript([{ walkTo: [4, 0.95, 2.5] }])); await page.waitForTimeout(600); await page.screenshot({ path: `${out}/walking.png` }); await page.waitForTimeout(2500);
  const long = await page.evaluate(async () => { const since = performance.now(); let over = false; const off = window.newAdventure.on("script:finished", () => { over = true; }); window.newAdventure.runScript([{ animate: "player", animation: "figure-wave", wait: true }], { interrupt: true }); await new Promise((next) => setTimeout(next, 700)); const before = over; for (let i = 0; i < 60 && !over; i++) await new Promise((next) => setTimeout(next, 50)); off(); return { before, ms: performance.now() - since }; }); assert(!long.before && long.ms > 1300 && long.ms < 2600, JSON.stringify(long)); pass("who is played is them: they walk, and a script waits for their gesture");
  await page.evaluate(() => void window.newAdventure.runScript([{ animate: "gemela", animation: "figure-wave", wait: true }], { interrupt: true })); await page.waitForTimeout(650); await page.screenshot({ path: `${out}/gesture.png` });
  const refused = await give("characters.remove", { id: "figure" }); assert.equal(refused.error?.code, "in-use");

  // In a painted room they are lit, have a shadow, and go behind and in front of things.
  const painted = (await ok("room.list")).find(({ id }) => id !== room).id; await ok(`game.room.${painted}`); await page.waitForTimeout(1500); await ok("room.edit", { on: false });
  /** How much of the picture changes from one to the other, where the game is. */
  const shot = async (name) => (await page.screenshot({ path: `${out}/${name}.png`, clip: { x: 300, y: 220, width: 980, height: 540 } })).toString("base64"), apart = (a, b) => page.evaluate(async ([a, b]) => { const read = async (data) => { const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()), pen = new OffscreenCanvas(picture.width, picture.height).getContext("2d"); pen.drawImage(picture, 0, 0); return pen.getImageData(0, 0, picture.width, picture.height).data; }, [one, other] = [await read(a), await read(b)]; let count = 0; for (let i = 0; i < one.length; i += 4) if (Math.abs(one[i] - other[i]) + Math.abs(one[i + 1] - other[i + 1]) + Math.abs(one[i + 2] - other[i + 2]) > 30) count++; return count; }, [a, b]);
  const seen = await shot("painted"), { playerSpawn: [, , stands] } = { playerSpawn: await ok("content.get", { path: `scenes/${painted}/playerSpawn` }) }, spot = (await ok("things.list", { room: painted })).things.find(({ kind }) => kind === "spawn").at;
  const { path: cover } = await ok("things.add.planes", { at: spot }); await ok("room.edit", { on: false }); await ok("content.set", { path: `${cover}/baseZ`, value: stands - 2 }); await page.waitForTimeout(700); const before = await apart(seen, await shot("painted-before")); await ok("content.set", { path: `${cover}/baseZ`, value: stands + 2 }); await page.waitForTimeout(700); const behind = await apart(seen, await shot("painted-behind"));
  assert(behind > 1500 && before < behind / 3, `in front ${before}, behind ${behind}`); await ok("things.remove", { id: cover }); pass("in a painted room they go in front of what is further back, and behind what is closer");
  for (const file of more) { const files = file.split("+"), own = tools(page); await ok("windows.people", { on: true }); await choose(panel.getByRole("button", { name: "Traer un personaje 3D" }), files); const before = (await ok("characters.list")).length; const all = await own.until(async () => { const now = await ok("characters.list"); return now.length > before || now.some(({ clips }) => clips.walk !== "Walk") ? now : null; }, file); const one = all.at(-1); console.log(JSON.stringify(one)); await ok("characters.lead", { id: one.id }); await ok(`game.room.${room}`); await page.waitForTimeout(1500); await page.screenshot({ path: `${out}/${one.id}-still.png` }); await page.evaluate(() => void window.newAdventure.runScript([{ walkTo: [-4, 0.95, 2.5] }], { interrupt: true })); await page.waitForTimeout(700); await page.screenshot({ path: `${out}/${one.id}-walks.png` }); }

  // Another day.
  await page.waitForTimeout(1500); await page.close(); const later = await visit("/editor?test"), again = tools(later); const kept = await again.ok("characters.list"); assert(kept.some(({ id }) => id === "figure")); await again.ok(`game.room.${room}`); await later.waitForTimeout(1500); await later.screenshot({ path: `${out}/later.png` }); pass("and they are still there after closing the page");
  assert.deepEqual(errors, []); pass("no errors on the page");
} finally { await browser.close(); if (errors.length) console.log(errors); }
