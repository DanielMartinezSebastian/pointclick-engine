// Whether an adventure can be finished, asked in the editor: it is played by itself, apart from the game that is running; it says where one is left without a way out, and takes the game to any of the steps.
// Use: npm run smoke:studio-ending -- http://localhost:3000 (it needs the packages built: `npm run build:packages`)
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { everyPanel } from "./every-panel.mjs";

const base = process.argv[2] ?? "http://localhost:3000", out = ".playwright-mcp/ending"; await mkdir(out, { recursive: true });
const browser = everyPanel(await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] })), errors = [], pass = (text) => console.log(`PASS  ${text}`);
try {
  const context = await browser.newContext({ viewport: { width: 1600, height: 950 }, locale: "es-ES" });
  const visit = async (address) => { const page = await context.newPage(); page.setDefaultTimeout(20000); page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); }); await page.goto(`${base}${address}`, { timeout: 90000 }); await page.waitForFunction(() => { const seen = window.__editor?.observe(); return seen?.ok && seen.value.scene && !seen.value.saved.opening; }, null, { timeout: 90000 }); await page.waitForTimeout(1500); return page; };
  const tools = (page) => ({ ok: async (id, args) => { const answer = await page.evaluate(([id, args]) => window.__editor.run(id, args), [id, args]); assert(answer.ok, `${id}: ${JSON.stringify(answer.error)}`); return answer.value; }, seen: async () => (await page.evaluate(() => window.__editor.observe())).value, part: page.getByTestId("ending") });

  const page = await visit("/editor?test"), { ok, seen, part } = tools(page);
  const room = (await seen()).scene, { id: key } = await ok("items.new", { name: "Llave" }), make = async (name, at) => (await ok("things.add.hotspots", { name, at })).path, tell = (path, slot, list, texts) => ok("story.write", { path, slot, branches: list, texts });
  const box = await make("Caja", [120, 250]), drain = await make("Desagüe", [320, 300]), door = await make("Puerta", [520, 200]); await ok("room.new", { name: "El jardín", id: "garden", go: false });
  await tell(box, "verbs/use", [{ when: { not: { flag: "box.open" } }, do: [{ giveItem: key }, { setFlag: "box.open" }] }, { do: [{ say: "box.empty" }] }], { "box.empty": "Está vacía." }); await tell(drain, `withItem/use/${key}`, [{ do: [{ removeItem: key }] }]); await tell(door, `withItem/use/${key}`, [{ do: [{ changeScene: "garden" }] }]);
  await ok("windows.check", { on: true }); await part.waitFor(); await part.getByLabel("Se acaba cuando").selectOption({ label: "Se llega a: El jardín" }); await part.getByRole("button", { name: "Jugarla hasta el final" }).click();
  await part.getByText("Sí, se puede terminar. Pasos: 2").waitFor(); assert.equal((await seen()).scene, room); assert(!(await ok("play.can")).some(({ action }) => JSON.stringify(action).includes(`"${key}"`)), "the game that is running has not noticed"); await part.getByText("Sin salida (1)").waitFor(); await part.getByText("Usar: Llave → Desagüe").first().waitFor(); await page.screenshot({ path: `${out}/dead-end.png` }); pass("it plays by itself to the end, and says where the key can be lost for ever");

  await part.getByText("El camino más corto (2)").click(); await part.locator(".pce-studio-way button").first().click(); await page.waitForTimeout(600); assert((await ok("play.can")).some(({ action }) => JSON.stringify(action).includes(`"${key}"`)), "it has the key now"); await part.locator(".pce-studio-way button").nth(1).click(); await page.waitForFunction(() => window.__editor.observe().value.scene === "garden"); await page.screenshot({ path: `${out}/there.png` }); pass("a step is pressed, and the game goes to that moment");

  // It is put right, and asked again: this time, by order.
  await ok("things.remove", { id: drain }); await part.getByText("Has cambiado cosas desde entonces").waitFor(); const again = await ok("game.explore"); assert.equal(again.finishable, true); assert.deepEqual(again.deadEnds, []); assert.equal(again.path.length, 2); await part.getByText("siempre puede llegar al final").waitFor();
  await ok("things.remove", { id: door }); assert.equal((await ok("game.explore")).finishable, false); await part.getByText("No hay manera de llegar al final.").waitFor(); assert.deepEqual((await ok("game.explore", { end: null })).finishable, null); await page.close(); pass("what is changed is looked at again, and it says so when there is no way");

  for (const [address, name] of [["/demos/last-light?editor", "last-light"]]) {
    const other = await visit(address), its = tools(other), before = (await its.seen()).scene, { end } = await its.ok("game.ends"); assert.equal(end, "emit:last-light.end"); const found = await its.ok("game.explore"); assert.equal(found.finishable, true); assert.equal(found.complete, true); assert.deepEqual([found.deadEnds, found.broken, found.unseen], [[], [], { scenes: [], items: [] }]); assert.equal((await its.seen()).scene, before);
    await its.part.scrollIntoViewIfNeeded(); await other.screenshot({ path: `${out}/${name}.png` }); await its.ok("game.step", { step: found.path.length - 3 }); await other.waitForTimeout(1500); await other.screenshot({ path: `${out}/${name}-there.png` }); console.log(`      ${name}: ${found.path.length} steps, ${found.states} moments`); await other.close();
  } pass("a whole game of ours is played too, and its end is known without being told");
  assert.deepEqual(errors, []); pass("no errors on the page");
} finally { await browser.close(); if (errors.length) console.log(errors); }
