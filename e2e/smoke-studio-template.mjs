// A game that has just been created opens its editor, and what is done in it is saved in its files and is in what is built. It is not downloaded by whoever plays.
// Use: npm run smoke:studio-template (it needs the network to install the dependencies).
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { createdGame } from "./created-game.mjs";

const game = await createdGame(process.argv.slice(2).join(" ")), errors = [], pass = (text) => console.log(`PASS  ${text}`); let browser;
try {
  const url = await game.develop(); browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] }); const context = await browser.newContext({ viewport: { width: 1500, height: 850 }, locale: "en-GB" }), page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/favicon|504/.test(m.text() + m.location().url)) errors.push(m.text().slice(0, 300)); });
  const open = async () => { await page.goto(`${url}?editor`); await page.waitForFunction(() => { const seen = window.__editor?.observe(); return seen?.ok && seen.value.scene && !seen.value.saved.opening; }, null, { timeout: 120000 }); await page.waitForTimeout(1000); }; await open();
  const ok = async (id, args) => { const answer = await page.evaluate(([id, args]) => window.__editor.run(id, args), [id, args]); assert(answer.ok, `${id}: ${JSON.stringify(answer.error)}`); return answer.value; }, seen = () => page.evaluate(() => window.__editor.observe().value);
  assert.equal((await seen()).saved.project, true); assert.equal(await page.getByRole("menubar").count(), 1); if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, "template-editor.png") }); pass("a game that has just been created opens its editor, that can write in its files");
  const room = (await seen()).scene, lamp = await ok("things.add.hotspots", { name: "Lamp", id: "lamp", at: [120, 120] }); await ok("story.write", { path: lamp.path, slot: "verbs/look", branches: [{ do: [{ say: "lamp.look" }] }], texts: { "lamp.look": "It is out." } }); await ok("room.new", { name: "Attic", id: "attic", go: false }); await page.keyboard.press("Control+s"); await page.waitForFunction(() => !window.__editor.observe().value.saved.dirty, null, { timeout: 15000 });
  const file = path.join(game.folder, "public/studio/game.json"), work = JSON.parse(readFileSync(file, "utf8")); assert.equal(work.changes[`scenes/${room}/hotspots/lamp`].id, "lamp"); assert(work.changes["scenes/attic"]); assert(existsSync(path.join(game.folder, "studio/studio.json"))); pass("Ctrl+S writes it in the project");
  await context.clearCookies(); await page.evaluate(() => indexedDB.deleteDatabase("pce-studio")); await open(); assert.equal((await ok("content.get", { path: `scenes/${room}/hotspots/lamp/id` })), "lamp"); assert.equal((await seen()).saved.dirty, false); pass("and it goes on from there another day");
  execSync("npm run build", { cwd: game.folder, stdio: ["ignore", "ignore", "inherit"] }); const player = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "en-GB" })).newPage(); player.on("pageerror", (e) => errors.push(e.message)); await player.goto(`${game.url}?editor`); if (process.env.SHOTS) { await player.waitForTimeout(2500); await player.screenshot({ path: path.join(process.env.SHOTS, "template-built.png") }); } await player.getByRole("button", { name: "New game" }).click(); await player.getByRole("button", { name: "Lamp", exact: true }).waitFor({ state: "attached", timeout: 20000 }); assert.equal(await player.getByRole("menubar").count(), 0); pass("what is built has what was made, and no editor even if it is asked for");
  assert.deepEqual(errors, []); pass("no errors on the page");
} finally { await browser?.close(); await game.close(); if (errors.length) console.log(errors); }
