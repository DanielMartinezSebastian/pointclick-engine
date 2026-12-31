// The camera of the sprite lab: it is moved over the model, comes closer to the pointer, looks at what is clicked twice, and the canvas has any shape.
// Use: npm run smoke:pixel-camera -- http://localhost:3000
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000", errors = [], pass = (text) => console.log(`PASS  ${text}`);
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] }), page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
const slider = (name) => page.getByRole("slider", { name, exact: true }), read = async (name) => Number(await slider(name).inputValue()), settle = () => page.waitForTimeout(500);
const view = async () => ({ span: await read("Encuadre"), x: await read("Centro, a los lados"), y: await read("Altura del centro"), z: await read("Centro, al fondo") });
const drawn = () => page.getByLabel("Sprite a su resolución").evaluate((canvas) => { const { data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height); let n = 0; for (let i = 3; i < data.length; i += 4) if (data[i]) n++; return { width: canvas.width, height: canvas.height, n }; });
try {
  await page.goto(`${base}/lab/pixel-character`); await page.waitForFunction(() => document.querySelector("[data-cycle]"), null, { timeout: 60000 }); await page.getByRole("button", { name: "Pausar animación" }).click();
  await page.locator("summary", { hasText: /^Vista$/ }).click(); const viewer = page.getByRole("group", { name: "Rotar modelo original" }), start = await view();
  const at = async (x, y) => { const box = await viewer.locator("canvas").boundingBox(); return [box.x + box.width * x, box.y + box.height * y]; };
  await page.mouse.move(...await at(.5, .15)); for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -100); await settle();
  const close = await view(); assert(close.span < start.span * .6 && close.y > start.y + .2, JSON.stringify(close)); pass("the wheel comes closer to what is under the pointer");
  await page.keyboard.down("Shift"); await page.mouse.move(...await at(.5, .5)); await page.mouse.down(); await page.mouse.move(...await at(.7, .5), { steps: 4 }); await page.mouse.up(); await page.keyboard.up("Shift"); await settle();
  const moved = await view(); assert(moved.x < close.x - .15 && Math.abs(moved.span - close.span) < .01, JSON.stringify(moved)); pass("with Shift, the model is dragged");
  await page.mouse.dblclick(...await at(.7, .5)); await settle(); const centred = await view(); assert(Math.abs(centred.x) < .1, JSON.stringify(centred)); pass("two clicks take that place to the middle");
  await page.getByRole("combobox", { name: "Formato" }).selectOption("wide"); await settle(); const wide = await drawn(); assert.deepEqual([wide.width, wide.height], [96, 54]); assert(wide.n > 200, "the whole model is seen"); pass("a canvas of 16:9, with the model whole");
  await slider("Quitar por delante").fill("50"); await settle(); assert((await drawn()).n < wide.n * .9, "a part of it is gone"); pass("the front of the model is taken away");
  assert.deepEqual(errors, []); pass("no errors on the page");
} finally { await browser.close(); if (errors.length) console.log(errors); }
