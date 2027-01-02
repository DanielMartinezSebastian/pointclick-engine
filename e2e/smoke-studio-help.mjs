// The help of both editors: any order is found by its name, each way of doing something names orders that are there, and the guide on the web has its section.
// Use: npm run smoke:studio-help -- http://localhost:3000. With SHOTS=1 it makes the pictures of the guide again.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000", out = ".playwright-mcp/help"; await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] }), errors = [], pass = (text) => console.log(`PASS  ${text}`);
try {
  const visit = async (address, locale) => { const page = await browser.newPage({ locale, viewport: { width: 1600, height: 950 } }); page.setDefaultTimeout(20000); page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); }); await page.goto(`${base}${address}`, { timeout: 90000 }); await page.waitForFunction(() => window.__editor?.observe().ok && window.__editor.observe().value.scene && !window.__editor.observe().value.saved?.opening, null, { timeout: 90000 }); await page.waitForTimeout(2500); return page; };
  /** Every topic, open: nothing in it can be the name of an order that is not there. */
  const whole = async (page) => { const help = page.locator("[data-studio-panel=help]"); await help.waitFor(); const made = await help.evaluate((node) => { node.querySelectorAll("details").forEach((one) => { one.open = true; }); return { topics: node.querySelectorAll("[data-topic]").length, orders: node.querySelectorAll(".pce-studio-order").length, lost: [...node.querySelectorAll("li > i")].map((one) => one.textContent) }; }); assert.deepEqual(made.lost, []); assert(made.topics > 5 && made.orders > 10, JSON.stringify(made)); return help; };

  const page = await visit("/demos/last-light?editor", "es-ES"); await page.keyboard.press("F1"); const help = await whole(page); await page.screenshot({ path: `${out}/help.png` });
  await help.getByLabel("Qué quieres hacer").fill("girar modelo"); await help.getByText("Girar, colocar y encajar").waitFor(); assert.equal(await help.getByText("Escribir una conversación").count(), 0); await help.getByLabel("Qué quieres hacer").fill("guardar"); await help.getByRole("button", { name: /Nueva sala/ }).count(); pass("the help opens with a key, finds a way of doing something, and every order in it is there");
  await help.locator("header").first().waitFor(); await page.locator("[data-studio-window=loose-help]").getByRole("button", { name: /^Cerrar/ }).click();
  await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press("Control+k"); const palette = page.getByTestId("palette"); await palette.waitFor(); await page.keyboard.type("linterna"); await page.screenshot({ path: `${out}/palette.png` }); await page.keyboard.press("Enter"); await page.waitForFunction(() => window.__editor.observe().value.scene === "lantern-room"); assert.equal(await palette.count(), 0); pass("a room is found by its name, and gone to");
  await page.getByTestId("studio-rooms").locator("[data-room=engine-room]").click(); await page.waitForFunction(() => window.__editor.observe().value.scene === "engine-room"); await page.keyboard.press("Escape"); await page.close(); pass("and from the list of the bar");

  const lab = await visit("/lab/pixel-character", "es-ES"); await lab.keyboard.press("F1"); await whole(lab); await lab.screenshot({ path: `${out}/lab.png` }); await lab.evaluate(() => document.activeElement?.blur()); await lab.keyboard.press("Control+k"); await lab.keyboard.type("solo el sprite"); await lab.keyboard.press("Enter"); await lab.waitForTimeout(300); assert((await lab.evaluate(() => window.__editor.commands().value.find(({ id }) => id === "view.sprite"))).on); await lab.close(); pass("the sprite lab has them too");

  const docs = await browser.newPage({ viewport: { width: 1300, height: 900 } }); for (const [slug, title] of [["editor", "Using the editor"], ["editor-rooms", "Rooms and light"], ["editor-drawing", "Sprites and pixels"], ["editor-story", "Story and checks"]]) { await docs.goto(`${base}/docs/${slug}`); await docs.getByRole("heading", { level: 1, name: title }).waitFor(); } assert.equal(await docs.locator("#guide strong", { hasText: "The editor" }).count(), 1); await docs.goto(`${base}/docs/editor`); await docs.screenshot({ path: `${out}/docs.png` }); pass("the guide has its section");

  if (process.env.SHOTS) {
    const { default: sharp } = await import("sharp"), to = "apps/web-demo/public/assets/site/docs", take = async (on, name) => { await sharp(await on.screenshot()).resize(1400).webp({ quality: 82 }).toFile(`${to}/${name}.webp`); }, en = await visit("/demos/last-light?editor", "en-GB"), run = (id, args) => en.evaluate(([id, args]) => window.__editor.run(id, args), [id, args]);
    await run("help.open"); await en.locator("[data-topic=fit] summary").click(); await en.waitForTimeout(500); await take(en, "editor"); await en.locator("[data-studio-window=loose-help]").getByRole("button", { name: /^Close/ }).click();
    const [chooser] = await Promise.all([en.waitForEvent("filechooser"), en.keyboard.press("Control+o")]); await chooser.setFiles(process.env.SHOTS); await en.getByTestId("studio-turner").waitFor({ timeout: 60000 }); await en.waitForTimeout(2500); await run("edit.turn", { by: -40 }); await run("view.preview", { on: true }); await en.waitForTimeout(3000); await take(en, "editor-fit"); await run("view.preview", { on: false }); await run("draw.open", { path: "scenes/pier/sprites/barrel" }); await en.waitForTimeout(3000); await take(en, "editor-drawing"); await en.close(); pass("its pictures");
  }
  assert.deepEqual(errors, []); pass("no errors on the page");
} finally { await browser.close(); if (errors.length) console.log(errors); }
