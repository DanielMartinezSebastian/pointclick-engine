// The sprite lab as an application: its bar, its panels, painting on what a model draws, undoing it, and the same by orders.
// Use: npm run smoke:pixel-paint -- http://localhost:3000
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { chromium } from "@playwright/test";

const sharp = createRequire(path.resolve("apps/web-demo/package.json"))("sharp"), base = process.argv[2] ?? "http://localhost:3000", errors = [], pass = (text) => console.log(`PASS  ${text}`);
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] }), page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
try {
  await page.goto(`${base}/lab/pixel-character`); await page.waitForFunction(() => document.querySelector("[data-cycle]"), null, { timeout: 60000 });
  const ok = async (id, args) => { const answer = await page.evaluate(([id, args]) => window.__editor.run(id, args), [id, args]); assert(answer.ok, `${id}: ${JSON.stringify(answer.error)}`); await page.waitForTimeout(350); return answer.value; }, colours = async () => Object.values((await ok("draw.read")).legend);
  assert.deepEqual(await page.getByRole("menubar").locator("> li > button").allInnerTexts(), ["Archivo", "Edición", "Herramientas", "Estilos", "Vista", "Exportar", "Ventanas"]); assert.equal(await page.evaluate(() => document.querySelector("main").scrollHeight <= innerHeight), true); pass("a bar, its panels, and everything on one screen");
  await ok("file.sample.robot"); await page.waitForFunction(() => /animaci/.test(document.querySelector("[role=status][aria-label='Estado del laboratorio']").textContent)); await page.keyboard.press("b"); await page.getByRole("button", { name: "Reproducir animación" }).waitFor();
  const stroke = async (y) => { const box = await page.getByLabel("Sprite a su resolución").boundingBox(); await page.mouse.move(box.x + box.width * 0.42, box.y + box.height * y); await page.mouse.down(); await page.mouse.move(box.x + box.width * 0.58, box.y + box.height * y, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(400); };
  await page.getByLabel("Color para pintar").fill("#ff2fa0"); await stroke(0.5); assert((await colours()).includes("#ff2fa0")); await page.getByLabel("Color para pintar").fill("#2fffa0"); await stroke(0.6); await page.keyboard.press("Control+z"); await page.waitForTimeout(400); let now = await colours(); assert(now.includes("#ff2fa0") && !now.includes("#2fffa0"), "one stroke at a time"); await page.keyboard.press("Control+Shift+Z"); await page.waitForTimeout(400); assert((await colours()).includes("#2fffa0")); pass("it is painted over the model, and undone stroke by stroke");
  // Seen some other way it waits, and comes back.
  const { settings } = await ok("draw.get"); await ok("draw.set", { angle: 90 }); assert(!(await colours()).includes("#ff2fa0")); await ok("draw.set", { angle: settings.angle }); assert((await colours()).includes("#ff2fa0")); pass("what is painted belongs to the way it is seen");
  await page.waitForTimeout(800); const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Este fotograma", exact: true }).click()]), { data } = await sharp(await readFile(await file.path())).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); let pink = 0; for (let i = 0; i < data.length; i += 4) if (data[i] === 255 && data[i + 1] === 47 && data[i + 2] === 160) pink++; assert(pink > 8, `${pink} pixels`); pass("and it is in what is saved");
  await ok("edit.unpaint-all"); await ok("draw.paint", { rows: ["ZZZ"], legend: { Z: "#123456" }, at: [40, 40] }); assert((await colours()).includes("#123456")); const wrong = await page.evaluate(() => window.__editor.run("draw.set", { shadeBands: 99 })); assert.equal(wrong.error.code, "bad-value"); pass("whoever gives orders by name paints too");
  await ok("windows.all"); assert.equal(await page.locator(".pce-dock").count(), 0); await ok("windows.all"); assert.equal(await page.locator(".pce-dock").count(), 2);
  assert.deepEqual(errors, []); pass("no errors on the page");
} finally { await browser.close(); if (errors.length) console.log(errors); }
