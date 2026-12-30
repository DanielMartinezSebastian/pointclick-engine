// The studio over "The Last Light": it is only downloaded when it is asked for; a model and a picture are opened in the room, with the pixels of the game, and moved, turned, hidden and taken away.
// Use: npm run smoke:studio -- http://localhost:3000
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000", out = ".playwright-mcp/studio", LAB = "apps/web-demo/public/assets/lab/pixel-character"; await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] }), errors = [], pass = (text) => console.log(`PASS  ${text}`);
const start = async (query) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: "es-ES" }); let scripts = 0;
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
  const bodies = []; page.on("response", (r) => { if (r.request().resourceType() === "script") { scripts++; bodies.push(r.text().catch(() => "")); } });
  await page.goto(`${base}/demos/last-light?debug=power${query}`); await page.getByTestId("last-light-status").waitFor({ state: "attached" }); await page.waitForTimeout(4000);
  return { page, scripts: () => scripts, brought: async () => (await Promise.all(bodies)).some((text) => text.includes("pce-studio-window")) };
};
try {
  const plain = await start(""); assert.equal(await plain.brought(), false, "whoever plays does not download it"); assert.equal(await plain.page.locator(".pce-studio").count(), 0); await plain.page.close(); pass("whoever plays does not download the studio");

  const { page, brought } = await start("&studio"), scene = page.locator("[data-studio-window=scene]"), piece = page.locator("[data-studio-window=piece]"); await scene.waitFor(); assert.equal(await brought(), true);
  const idle = async () => { await page.waitForTimeout(300); await page.waitForFunction(() => !/…$/m.test(document.querySelector("[data-studio-window=scene] ul")?.innerText ?? ""), null, { timeout: 60000 }); await page.waitForTimeout(400); };
  const open = async (file) => { const before = await scene.locator("li").count(); await page.getByLabel("Archivos de la pieza").setInputFiles(`${LAB}/${file}`); await scene.locator("li").nth(before).waitFor({ timeout: 60000 }); await idle(); };
  /** How much of the picture changes, between the windows. */
  const middle = { x: 300, y: 80, width: 680, height: 620 }, shot = () => page.screenshot({ clip: middle }), differs = async (a, b) => page.evaluate(async ([one, two]) => {
    const read = async (data) => { const image = new Image(); image.src = `data:image/png;base64,${data}`; await image.decode(); const c = document.createElement("canvas"); c.width = image.width; c.height = image.height; const g = c.getContext("2d"); g.drawImage(image, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    const [p, q] = await Promise.all([read(one), read(two)]); let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 40) n++; return n;
  }, [a.toString("base64"), b.toString("base64")]);
  await page.getByRole("button", { name: "Abrir Vista de trabajo" }).click(); await page.getByLabel("Tiempo en marcha").uncheck(); await page.getByRole("button", { name: "Plegar Vista de trabajo" }).click(); await page.waitForTimeout(400);

  const empty = await shot(); await open("RobotExpressive.glb"); const stood = await shot(); assert((await differs(empty, stood)) > 6000, "the model is seen in the room"); pass("a model is opened in the room");
  const column = async () => Number(await piece.getByLabel("Columna").inputValue()), from = await column();
  await page.mouse.move(760, 560); await page.mouse.down(); await page.mouse.move(700, 590, { steps: 5 }); await page.mouse.move(560, 590, { steps: 5 }); await page.mouse.up(); await idle();
  const moved = await column(); assert(from - moved > 35 && from - moved < 65, `200 px of the window are some 50 of the game, and it moved ${from - moved}`); pass("it is dragged with the mouse, and goes under it");
  const before = await shot(); await piece.getByLabel("Giro").fill("90"); await idle(); assert((await differs(before, await shot())) > 1500); pass("it is turned");
  await piece.getByLabel("Movimiento").selectOption({ index: 7 }); await idle(); const step = await shot(); await page.waitForTimeout(330); assert((await differs(step, await shot())) > 200, "it moves"); await piece.getByLabel("Movimiento").selectOption(""); await idle(); pass("its animation is played");
  await page.screenshot({ path: `${out}/model.png` });
  await open("sheets/" + (await import("node:fs")).readdirSync(`${LAB}/sheets`).find((name) => name.endsWith(".png"))); assert.equal(await scene.locator("li").count(), 2); await page.screenshot({ path: `${out}/picture.png` }); pass("a picture is opened too");
  await scene.getByRole("button", { name: /^Quitar/ }).last().click(); await scene.getByRole("button", { name: /^Ocultar/ }).click(); await page.waitForTimeout(700); assert((await differs(empty, await shot())) < 400, "nothing is left"); pass("hidden and taken away, the room is as it was");
  await page.getByLabel("Archivos de la pieza").setInputFiles({ name: "broken.glb", mimeType: "model/gltf-binary", buffer: Buffer.from("nothing") }); await scene.getByRole("alert").waitFor(); assert.equal(await scene.locator("li").count(), 1); pass("a broken file is told about, and leaves nothing behind");
  assert.deepEqual(errors, []); pass("no errors on the page");
} catch (error) { console.log(`FAIL ${error.message}\n`, errors); process.exitCode = 1; } finally { await browser.close(); }
