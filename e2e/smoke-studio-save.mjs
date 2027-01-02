// The editor saves in the files of the project: what is done in it is in the game the next time, and nothing is lost on closing the page. Only with `next dev`: it writes. What was saved before is put back at the end.
// Use: npm run smoke:studio-save -- http://localhost:3000
import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";
import { everyPanel } from "./every-panel.mjs";

const base = process.argv[2] ?? "http://localhost:3000", errors = [], pass = (text) => console.log(`PASS  ${text}`), PLACES = ["apps/web-demo/studio/last-light", "apps/web-demo/public/assets/studio/last-light"], GAME = `${PLACES[1]}/game.json`;
const there = (file) => stat(file).then(() => true, () => false), safe = await mkdtemp(path.join(tmpdir(), "studio-save-")); for (const [i, place] of PLACES.entries()) if (await there(place)) await cp(place, `${safe}/${i}`, { recursive: true });
const browser = everyPanel(await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] }));
const visit = async (context, address) => { const page = await context.newPage(); page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { /* Two at once: it is asked for. */ if (m.type() === "error" && !m.text().includes("409")) errors.push(m.text().slice(0, 300)); }); await page.goto(`${base}/demos/last-light${address}`); return page; };
const ready = (page) => page.waitForFunction(() => { const seen = window.__editor?.observe(); return seen?.ok && seen.value.scene && !seen.value.saved.opening && !seen.value.busy.length; }, null, { timeout: 60000 });
const giver = (page) => async (id, args) => { const answer = await page.evaluate(([id, args]) => window.__editor.run(id, args), [id, args]); assert(answer.ok, `${id}: ${JSON.stringify(answer.error)}`); return answer.value; }, seen = async (page) => (await page.evaluate(() => window.__editor.observe())).value;
const AMBIENT = "scenes/engine-room/lighting/ambient/intensity";
try {
  assert((await fetch(`${base}/api/studio/last-light`)).ok, "this one needs `next dev`"); for (const place of PLACES) await rm(place, { recursive: true, force: true });
  const first = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "es-ES" }), page = await visit(first, "?editor=power"); await ready(page); const ok = giver(page); assert.deepEqual((await seen(page)).saved, { opening: false, project: true, dirty: false, recovered: false });
  await ok("file.import", { url: "/assets/lab/pixel-character/models/armchair.glb", id: "chair", x: 200, y: 190, height: 44 }); await ok("assets.change", { id: "chair", name: "Butaca", angle: 40 }); await ok("content.set", { path: AMBIENT, value: 0.9 }); assert((await seen(page)).saved.dirty); await page.waitForTimeout(1500); assert.equal(await there(GAME), false);
  // Closed without saving.
  await page.close(); const back = await visit(first, "?editor=power"); await ready(back); const again = giver(back), found = await seen(back); assert.deepEqual([found.saved.recovered, found.saved.dirty, found.pieces.length, found.pieces[0]?.angle, found.changes], [true, true, 1, 40, 1]); assert.match(await back.locator(".pce-studio-bar output").innerText(), /Recuperado/); pass("what was not saved is still there after closing the page");
  await back.keyboard.press("Control+s"); await back.locator(".pce-studio-bar output", { hasText: "Guardado en" }).waitFor(); assert.equal((await seen(back)).saved.dirty, false); const work = JSON.parse(await readFile(GAME, "utf8")), [sprite] = work.sprites["engine-room"]; assert.equal(work.changes[AMBIENT], 0.9); assert.equal((await fetch(base + sprite.animations.main.frames[0].image)).status, 200); assert(await there(`${PLACES[0]}/sources/chair/armchair.glb`)); pass("Ctrl+S writes the place, the pictures and the changes in the project");
  // Somebody who plays, and somebody who goes on in another browser.
  const player = await browser.newContext({ viewport: { width: 1280, height: 720 } }), game = await visit(player, "?debug=power&test"); await game.waitForFunction(() => window.lastLight, null, { timeout: 60000 }); await game.waitForTimeout(3000); assert.deepEqual(await game.evaluate(() => { const room = window.lastLight.getScenes()["engine-room"]; return [room.lighting.ambient.intensity, room.sprites.at(-1).id, room.sprites.at(-1).receivesLight]; }), [0.9, sprite.id, true]); await game.screenshot({ path: ".playwright-mcp/editor/saved.png" }); pass("the game has it, without the editor");
  const other = await visit(player, "?editor=power"); await ready(other); const theirs = await seen(other); assert.deepEqual([theirs.pieces.map(({ id, name, angle }) => [id, name, angle]), theirs.saved.dirty, theirs.changes], [[["chair", "Butaca", 40]], false, 1]); const steps = await giver(other)("history.list", { id: "chair" }); assert(steps.steps.length >= 2); pass("and in another browser one goes on with the piece, not with its picture");
  await giver(other)("edit.move", { id: "chair", dx: 20 }); await giver(other)("file.save"); await again("edit.move", { id: "chair", dx: -20 }); const clash = await back.evaluate(() => window.__editor.run("file.save")); assert.equal(clash.error.code, "conflict"); await again("file.discard"); assert.equal((await seen(back)).pieces[0].x, 220); pass("two at once do not step on each other");
  await again("edit.remove", { id: "chair" }); await again("content.reset"); await again("file.save"); assert.deepEqual(JSON.parse(await readFile(GAME, "utf8")), { version: 1, changes: {}, sprites: {} }); assert.equal(await there(`${PLACES[1]}/art`), false); pass("what is taken away is taken away from the project");
  assert.deepEqual(errors, []); pass("no errors on the page");
} finally {
  await browser.close(); for (const [i, place] of PLACES.entries()) { await rm(place, { recursive: true, force: true }); if (await there(`${safe}/${i}`)) await cp(`${safe}/${i}`, place, { recursive: true }); } await rm(safe, { recursive: true, force: true }); if (errors.length) console.log(errors);
}
