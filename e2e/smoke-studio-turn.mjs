// In a game of ours that is already made: what is new in the editor does not break its page, a piece and a model are turned with the mouse, and a model is seen in a painted room.
// Use: npm run smoke:studio-turn -- http://localhost:3000 (it needs the packages built: `npm run build:packages`)
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000", out = ".playwright-mcp/turn"; await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] }), errors = [], pass = (text) => console.log(`PASS  ${text}`);
try {
  const page = await browser.newPage({ locale: "es-ES", viewport: { width: 1600, height: 950 } }); page.setDefaultTimeout(20000); page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
  await page.goto(`${base}/demos/last-light?editor`, { timeout: 90000 }); await page.waitForFunction(() => { const seen = window.__editor?.observe(); return seen?.ok && seen.value.scene && !seen.value.saved.opening; }, null, { timeout: 90000 }); await page.waitForTimeout(2500);
  const ok = async (id, args) => { const answer = await page.evaluate(([id, args]) => window.__editor.run(id, args), [id, args]); assert(answer.ok, `${id}: ${JSON.stringify(answer.error)}`); await page.waitForTimeout(150); return answer.value; }, pick = async (give, file) => { const [chooser] = await Promise.all([page.waitForEvent("filechooser"), give()]); await chooser.setFiles(file); };
  const pull = async (one, dx) => { const box = await one.boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2; await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + 6, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(1200); };

  // A piece: its front goes where the mouse goes.
  await pick(() => page.keyboard.press("Control+o"), "e2e/fixtures/figure.glb"); const turner = page.getByTestId("studio-turner"), angle = () => page.evaluate(() => window.__studio.observe().value.pieces[0].angle); await turner.waitFor(); await page.waitForTimeout(1500); assert.equal(await angle(), 0);
  await pull(turner, 75); assert.equal(await angle(), 315); await page.keyboard.press("."); await page.waitForTimeout(800); assert.equal(await angle(), 300); await page.keyboard.press(","); await page.waitForTimeout(800); assert.equal(await angle(), 315); await page.screenshot({ path: `${out}/piece.png` }); await ok("edit.remove"); pass("a piece is turned by its handle, and with a key");

  // Something new, and something new to carry, under the mouse of a game that has its own words.
  const thing = await ok("things.add.hotspots", { name: "Zombi", at: [100, 110] }), item = await ok("items.new", { name: "Hueso" }); await ok("story.write", { path: thing.path, slot: "verbs/use", branches: [{ do: [{ giveItem: item.id }] }] }); await ok("room.edit", { on: false }); await ok("view.hands", { on: false });
  const roaming = async () => { for (let x = 300; x < 1290; x += 20) for (const y of [480, 560, 640]) await page.mouse.move(x, y); }; await roaming(); await page.getByText("Zombi", { exact: true }).first().waitFor({ state: "attached" }); await ok("play.act", { action: { do: "interact", verb: "use", on: thing.id } }); await page.getByRole("button", { name: "Hueso", exact: true }).first().waitFor({ state: "attached" }); await roaming(); assert(await page.evaluate(() => Boolean(window.__editor))); await ok("things.remove", { id: thing.path }); pass("what is made in the editor has its name in the game, that goes on");

  // A model, among what is painted.
  await pick(() => page.evaluate(() => void window.__editor.run("things.add.models", { at: [200, 160] })), "e2e/fixtures/figure.glb"); const knob = page.locator("[data-knob=turn]"); await knob.waitFor(); await page.waitForTimeout(1500); const { thing: path } = (await page.evaluate(() => window.__editor.observe())).value.work, turned = () => ok("content.get", { path: `${path}/rotation` });
  await pull(knob, 75); assert.deepEqual(await turned(), [0, 45, 0]); await page.keyboard.press("."); await page.waitForTimeout(400); assert.deepEqual(await turned(), [0, 60, 0]); await page.screenshot({ path: `${out}/model.png` });
  /** How much of its box changes when it is taken away: the rain changes a little by itself. */
  const box = await page.locator(`[data-thing="${path}"]`).locator("polygon, rect").first().boundingBox(), clip = { x: box.x + box.width / 4, y: box.y + box.height / 4, width: box.width / 2, height: box.height / 2 }, seen = async () => (await page.screenshot({ clip })).toString("base64"); await ok("things.none"); await page.mouse.move(700, 850); await page.waitForTimeout(300);
  const differ = (a, b) => page.evaluate(async (all) => { const [p, q] = await Promise.all(all.map(async (data) => { const one = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()), pen = new OffscreenCanvas(one.width, one.height).getContext("2d"); pen.drawImage(one, 0, 0); return pen.getImageData(0, 0, one.width, one.height).data; })); let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 60) n++; return n / (p.length / 4); }, [a, b]);
  const there = await seen(); await ok(`things.remove`, { id: path }); await page.waitForTimeout(600); const gone = await seen(), much = await differ(there, gone); assert(much > 0.2, `it is seen: ${much}`); pass("a model is seen in a painted room, and turned by its handle");
  assert.deepEqual(errors, []); pass("no errors on the page");
} finally { await browser.close(); if (errors.length) console.log(errors); }
