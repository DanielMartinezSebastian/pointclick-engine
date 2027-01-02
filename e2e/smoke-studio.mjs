// The studio over "The Last Light": it is only downloaded when it is asked for; a model and a picture are opened in the room, with the pixels of the game, and moved, turned, hidden and taken away.
// Use: npm run smoke:studio -- http://localhost:3000
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { everyPanel } from "./every-panel.mjs";

const base = process.argv[2] ?? "http://localhost:3000", out = ".playwright-mcp/studio", LAB = "apps/web-demo/public/assets/lab/pixel-character"; await mkdir(out, { recursive: true });
const browser = everyPanel(await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] })), errors = [], pass = (text) => console.log(`PASS  ${text}`);
const start = async (query) => {
  const page = await browser.newPage({ viewport: { width: 1860, height: 720 }, locale: "es-ES" }); let scripts = 0;
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
  const bodies = []; page.on("response", (r) => { if (r.request().resourceType() === "script") { scripts++; bodies.push(r.text().catch(() => "")); } });
  await page.goto(`${base}/demos/last-light?debug=power${query}`); await page.getByTestId("last-light-status").waitFor({ state: "attached" }); await page.waitForTimeout(4000);
  return { page, scripts: () => scripts, brought: async () => (await Promise.all(bodies)).some((text) => text.includes("pce-studio-window")) };
};
try {
  const plain = await start(""); assert.equal(await plain.brought(), false, "whoever plays does not download it"); assert.equal(await plain.page.locator(".pce-studio").count(), 0); await plain.page.close(); pass("whoever plays does not download the studio");

  const { page, brought } = await start("&editor&test"), scene = page.locator("[data-studio-panel=scene]"), piece = page.locator("[data-studio-panel=piece]"); await scene.waitFor(); assert.equal(await brought(), true);
  // The debug menu of the game is one more window.
  const debug = page.locator("[data-studio-panel=debug]"); assert.equal(await page.getByTestId("debug-menu").count(), 0); const show = async (id) => { await page.evaluate((id) => window.__editor.run(`windows.${id}`, { on: true }), id); await page.waitForTimeout(150); }, bar = page.locator(".pce-studio-bar output"); await show("debug"); assert.match(await debug.getByTestId("debug-where").innerText(), /engine-room · [0-9]+, [0-9]+/);
  await debug.getByLabel("Suelo por donde se anda").check(); await debug.getByLabel("Suelo por donde se anda").uncheck(); await debug.getByLabel("Objeto").selectOption({ index: 1 }); await debug.getByRole("button", { name: "Dar objeto" }).click(); await debug.getByRole("button", { name: "Ya lo llevas" }).waitFor();
  await debug.getByRole("button", { name: "Siguiente →" }).click(); await page.waitForFunction(() => !/engine-room/.test(document.querySelector("[data-testid=debug-where]").textContent)); await debug.getByLabel("Momento").selectOption("power"); await page.waitForFunction(() => /engine-room/.test(document.querySelector("[data-testid=debug-where]")?.textContent ?? ""), null, { timeout: 30000 }); await page.waitForTimeout(3000);
  pass("the debug menu is a panel of the editor: moments, rooms, items and floor");
  const idle = async () => { await page.waitForTimeout(300); await page.waitForFunction(() => !/…$/m.test(document.querySelector("[data-studio-panel=scene] ul")?.innerText ?? ""), null, { timeout: 60000 }); await page.waitForTimeout(400); };
  const open = async (file) => { const before = await scene.locator("li").count(); await page.getByLabel("Archivos de la pieza").setInputFiles(`${LAB}/${file}`); await scene.locator("li").nth(before).waitFor({ timeout: 60000 }); await idle(); await show("piece"); };
  /** How much of the picture changes, between the windows. */
  const middle = { x: 590, y: 150, width: 680, height: 550 }, shot = () => page.screenshot({ clip: middle }), differs = async (a, b) => page.evaluate(async ([one, two]) => {
    const read = async (data) => { const image = new Image(); image.src = `data:image/png;base64,${data}`; await image.decode(); const c = document.createElement("canvas"); c.width = image.width; c.height = image.height; const g = c.getContext("2d"); g.drawImage(image, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
    const [p, q] = await Promise.all([read(one), read(two)]); let n = 0; for (let i = 0; i < p.length; i += 4) if (Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]) > 40) n++; return n;
  }, [a.toString("base64"), b.toString("base64")]);
  await show("view"); await page.getByLabel("Tiempo en marcha").uncheck(); await page.waitForTimeout(400);

  const empty = await shot(); await open("RobotExpressive.glb"); const stood = await shot(); assert((await differs(empty, stood)) > 6000, "the model is seen in the room"); pass("a model is opened in the room");
  const column = async () => Number(await piece.getByLabel("Columna").inputValue()), from = await column();
  /** The middle of the piece, in the window. */
  const grip = () => page.evaluate(async () => { const { value: { pieces: [at], width } } = await window.__studio.snapshot(), box = document.querySelector("canvas").getBoundingClientRect(), k = box.width / width; return [box.left + (at.x + at.width / 2) * k, box.top + (at.y + at.height / 2) * k, k]; }), [gx, gy, pixel] = await grip();
  await page.mouse.move(gx, gy); await page.mouse.down(); await page.mouse.move(gx - 60, gy + 30, { steps: 5 }); await page.mouse.move(gx - 200, gy + 30, { steps: 5 }); await page.mouse.up(); await idle();
  const moved = await column(); assert(Math.abs(from - moved - 200 / pixel) <= 2, `200 px of the window are ${200 / pixel} of the game, and it moved ${from - moved}`); pass("it is dragged with the mouse, and goes under it");
  const before = await shot(); await piece.getByLabel("Giro").fill("90"); await idle(); assert((await differs(before, await shot())) > 1500); 
  // With the middle button it turns both ways, and goes on where it is.
  const spot = await page.evaluate(() => { const { x, y, angle, settings } = window.__studio.save().value.pieces[0]; return { x, y, angle, elevation: settings.elevation }; }), hands = await grip();
  await page.mouse.move(hands[0], hands[1]); await page.mouse.down({ button: "middle" }); await page.mouse.move(hands[0] + 100, hands[1] - 40, { steps: 10 }); await page.mouse.up({ button: "middle" }); await idle(); const round = await page.evaluate(() => { const { x, y, angle, settings } = window.__studio.save().value.pieces[0]; return { x, y, angle, elevation: settings.elevation }; });
  assert.deepEqual(round, { x: spot.x, y: spot.y, angle: (spot.angle + 300) % 360, elevation: spot.elevation - 16 }); pass("it is turned, and with the middle button, freely");
  await piece.getByLabel("Movimiento").selectOption({ index: 7 }); await idle(); const step = await shot(); await page.waitForTimeout(330); assert((await differs(step, await shot())) > 200, "it moves"); await piece.getByLabel("Movimiento").selectOption(""); await idle(); pass("its animation is played");
  await page.screenshot({ path: `${out}/model.png` });
  await open("sheets/" + (await import("node:fs")).readdirSync(`${LAB}/sheets`).find((name) => name.endsWith(".png"))); assert.equal(await scene.locator("li").count(), 2); await page.screenshot({ path: `${out}/picture.png` }); pass("a picture is opened too");
  await scene.getByRole("button", { name: /^Quitar/ }).last().click(); await scene.getByRole("button", { name: /^Ocultar/ }).click(); await page.waitForTimeout(700); assert((await differs(empty, await shot())) < 400, "nothing is left"); pass("hidden and taken away, the room is as it was");
  await page.getByLabel("Archivos de la pieza").setInputFiles({ name: "broken.glb", mimeType: "model/gltf-binary", buffer: Buffer.from("nothing") }); await page.waitForFunction(() => document.querySelector(".pce-studio-bar output").textContent.includes("broken.glb")); assert.match(await bar.innerText(), /no se puede leer/); assert.equal(await scene.locator("li").count(), 1); pass("a broken file is told about, and leaves nothing behind");
  // Without a mouse: what an agent does. Everything it gets is JSON.
  const api = (name, ...args) => page.evaluate(([name, args]) => window.__studio[name](...args), [name, args]), ok = async (...order) => { const answer = await api(...order); assert(answer.ok, `${order[0]}: ${JSON.stringify(answer.error)}`); return answer.value; };
  await scene.getByRole("button", { name: /^Quitar/ }).click(); assert.deepEqual((await ok("observe")).pieces, []);
  await ok("open", { url: "/assets/lab/pixel-character/models/armchair.glb", id: "chair", x: 200, y: 190, height: 44 }); const seen = await ok("observe"); assert.equal(seen.scene, "engine-room"); assert.deepEqual([seen.columns, seen.rows], [384, 216]);
  // Without shadows: the one it casts reaches further or less according to how the bulb flickers when time stops.
  await ok("view", { shadows: false }); await page.waitForTimeout(300); const one = await ok("snapshot"), box = one.pieces[0]; assert.equal(one.pieces.length, 1); assert(Math.abs(box.height - 44) <= 4, `44 pixels tall, and it has ${box.height}`); assert.equal((await ok("snapshot")).png, one.png, "with time stopped, two pictures are the same");
  assert.deepEqual(await ok("compare"), { pixels: 0, share: 0, box: null }); assert(one.things.some(({ id }) => id === "fusebox"), "the things that can be touched"); assert(one.floor.outline.length > 2);
  await ok("change", "chair", { x: 210 }); const change = await ok("compare"); assert(change.pixels > 50 && change.box.x >= box.x - 1 && change.box.x + change.box.width <= box.x + box.width + 11, `what changes is where the chair is: ${JSON.stringify(change)}`); const two = await ok("snapshot"); assert.equal(two.pieces[0].x - box.x, 10, "ten pixels of the room are ten of the picture"); assert.notEqual(two.png, one.png);
  assert.equal((await api("change", "table", { x: 1 })).error.code, "no-such-piece"); assert.equal((await api("open", { url: "/nothing.glb" })).error.code, "not-found"); pass("an agent opens, places, looks and compares, with orders and answers");
  // Undoing, the light of the room, and seeing it from close.
  await ok("undo"); assert.equal((await ok("observe")).pieces[0].x, 200); await page.keyboard.press("Control+Shift+z"); await page.waitForFunction(() => window.__studio.observe().value.pieces[0].x === 210); await scene.getByRole("button", { name: /^Quitar/ }).click(); await scene.getByRole("button", { name: "Deshacer" }).click(); await scene.locator("li").waitFor(); await idle(); assert.equal((await ok("snapshot")).png, two.png, "it comes back as it was"); pass("what is done is undone, also taking a piece away");
  // It is lit by the room, as it is at each moment: without power, the bulb goes out for it too. With a light of its own, nothing happens to it.
  assert.equal((await ok("observe")).pieces[0].lit, true, "the lights of the room light what is opened"); const power = async (on) => { await page.evaluate((value) => window.lastLight.executeCommand({ type: "state:setFlag", name: "power", value }), on); await page.waitForTimeout(900); };
  /** How much the light of its middle changes when the power goes, out of 765. */
  const dimmed = async () => { const read = async () => { const { png, pieces: [at] } = await ok("snapshot"); return page.evaluate(async ([png, { x, y, width, height }]) => { const image = new Image(); image.src = png; await image.decode(); const c = document.createElement("canvas"); c.width = image.width; c.height = image.height; const g = c.getContext("2d"); g.drawImage(image, 0, 0); const { data } = g.getImageData(x + Math.floor(width * 0.4), y + Math.floor(height * 0.4), Math.ceil(width * 0.2), Math.ceil(height * 0.2)); let sum = 0; for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2]; return sum / (data.length / 4); }, [png, at]); }; const on = await read(); await power(false); const off = await read(); await power(true); return Math.round(on - off); };
  const alive = await dimmed(); await ok("change", "chair", { lit: false }); await idle(); const fixed = await dimmed(); await ok("change", "chair", { lit: true }); await idle(); assert(alive > 15 && Math.abs(fixed) < alive / 3, `with the lights, ${alive}; with its own, ${fixed}`); pass(`the lights of the room light it as they change: ${alive}, and ${fixed} with a light of its own`);
  const lit = await ok("light", "chair"), { tint } = lit.settings; assert(tint.some((n) => n !== 1), "the room lights it"); await idle(); assert((await ok("compare")).pixels > 50); await ok("light", "chair", false); await ok("change", "chair", { lit: true }); await idle(); pass(`the light of the room tints it: ${tint.join(", ")}`);
  await show("view"); const zoom = page.getByRole("combobox", { name: "Zoom" }); await zoom.focus(); await page.waitForTimeout(200); await zoom.selectOption("12"); await page.getByRole("checkbox", { name: "Cuadrícula de píxeles" }).check(); await page.waitForTimeout(400);
  const wide = await page.locator("canvas").first().evaluate((canvas) => canvas.getBoundingClientRect().width / canvas.width); assert(Math.abs(wide - 12) < 0.01, `each pixel takes twelve, and it takes ${wide}`); await page.screenshot({ path: `${out}/zoom.png` });
  await zoom.selectOption("0"); await page.getByRole("checkbox", { name: "Cuadrícula de píxeles" }).uncheck(); assert.equal((await ok("snapshot")).png, two.png, "the game is as it was"); pass("whole pixels, twelve times bigger, with their grid");
  // The ZIP: what goes to the game, and going on another day.
  const [file] = await Promise.all([page.waitForEvent("download"), scene.getByRole("button", { name: /^Descargar/ }).click()]), saved = `${out}/studio.zip`; await file.saveAs(saved); const session = await ok("save");
  await page.evaluate(() => window.__editor.run("file.discard")); await page.reload(); await scene.waitFor(); await page.waitForTimeout(4000); assert.equal(await scene.locator("li").count(), 0); await ok("view", { time: false }); await page.getByLabel("Archivos de la pieza").setInputFiles(saved); await scene.locator("li").waitFor({ timeout: 60000 }); await idle();
  assert.deepEqual(await ok("save"), session); assert.deepEqual((await ok("snapshot")).pieces, two.pieces); pass("the ZIP is downloaded, and from it one goes on where it was left");
  assert.deepEqual(errors.filter((text) => !/404/.test(text)), []); pass("no errors on the page");
} catch (error) { console.log(`FAIL ${error.message}\n`, errors); process.exitCode = 1; } finally { await browser.close(); }
