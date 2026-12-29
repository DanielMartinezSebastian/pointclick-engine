// The template as whoever starts gets it: a game is created with the packed packages, its tests pass, it is built, and it is played in the browser to
// the end. Use: npm run smoke:create (it needs the network to install the dependencies).
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "playwright";

const root = process.cwd(), dir = mkdtempSync(path.join(tmpdir(), "pointclick-create-")), game = path.join(dir, "My Game");
const run = (command, cwd = game) => execSync(command, { cwd, stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" });
let server, browser;
try {
  run(`npm pack -w packages/engine-core -w packages/engine-renderer-r3f -w packages/engine-ui -w packages/create-pointclick-game --pack-destination "${dir}"`, root);
  const packs = readdirSync(dir).filter((f) => f.endsWith(".tgz")), pack = (name) => path.join(dir, packs.find((f) => f.includes(name)));
  // The template, taken out of its package: if a file is missing on publishing it, it shows here.
  writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "x", private: true }));
  run(`npm i --no-audit --no-fund "${pack("create-pointclick-game")}"`, dir);
  run('node node_modules/create-pointclick-game/index.mjs "My Game"', dir);
  const manifest = JSON.parse(readFileSync(path.join(game, "package.json"), "utf8"));
  assert.equal(manifest.name, "my-game");
  assert.ok(existsSync(path.join(game, ".gitignore")));
  const local = Object.fromEntries(["engine-core", "engine-renderer-r3f", "engine-ui"].map((name) => [`@pointclick-engine/${name}`, `file:${pack(name).replaceAll("\\", "/")}`]));
  writeFileSync(path.join(game, "package.json"), JSON.stringify({ ...manifest, dependencies: { ...manifest.dependencies, ...local }, overrides: { "@pointclick-engine/engine-core": local["@pointclick-engine/engine-core"] } }));
  run("npm i --no-audit --no-fund");
  assert.ok(!existsSync(path.join(game, "node_modules/@react-three/rapier")), "no instala la física pesada");
  run("npm test");
  console.log("pruebas de la plantilla: se termina sin pantalla");
  run("npm run build");
  const dist = path.join(game, "dist"), js = readdirSync(path.join(dist, "assets")).filter((f) => f.endsWith(".js"));
  console.log(`compilada: ${Math.round(js.reduce((n, f) => n + readFileSync(path.join(dist, "assets", f)).length, 0) / 1024)} KB de JavaScript sin comprimir`);

  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };
  server = http.createServer((request, response) => {
    const file = path.join(dist, request.url === "/" ? "index.html" : decodeURIComponent(request.url));
    if (!existsSync(file)) { response.writeHead(404).end(); return; }
    response.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  await new Promise((resolve) => server.listen(0, resolve));
  browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => { if (r.status() >= 400 && !r.url().endsWith("favicon.ico")) errors.push(`${r.status()} ${r.url()}`); });
  const shots = process.env.SHOTS, shot = async (name) => { if (shots) await page.screenshot({ path: path.join(root, shots, `${name}.png`) }); };
  await page.addInitScript(() => {
    window.pad = { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    navigator.getGamepads = () => [window.pad];
  });
  const pad = async (n) => { for (const on of [true, false]) { await page.evaluate(([i, v]) => { window.pad.buttons[i].pressed = v; }, [n, on]); await page.waitForTimeout(90); } };
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForTimeout(500);
  await shot("title");
  // With a gamepad: to the settings, bigger text with the D-pad, and back.
  await pad(13);
  await pad(0);
  const size = page.getByRole("button", { name: "Large" });
  for (let i = 0; i < 9 && !(await size.evaluate((e) => e === document.activeElement)); i++) await pad(13);
  await pad(0);
  assert.equal(await size.getAttribute("aria-pressed"), "true", "la letra se elige con el mando");
  await shot("settings");
  await pad(1);
  assert.equal(await size.count(), 0, "B cierra los ajustes");
  await page.getByRole("button", { name: "New game" }).click();
  const thing = (name) => page.getByRole("button", { name, exact: true }), said = page.locator("[aria-live]");
  const hears = (text) => page.waitForFunction((t) => document.querySelector("[aria-live]")?.textContent?.includes(t), text, { timeout: 15000 });
  const quiet = () => page.waitForFunction(() => document.querySelector("[aria-live]")?.textContent === "" && !document.querySelector("[data-hotspot]")?.disabled, null, { timeout: 20000 });
  // Only with the keyboard: focus, Enter and the verb menu.
  const act = async (name, verb) => { await thing(name).focus(); await page.keyboard.press("Enter"); if (verb) await page.getByRole("menuitem", { name: verb }).click(); };
  await thing("Door").waitFor({ state: "attached", timeout: 20000 });
  await page.waitForFunction(() => document.querySelector("[data-curtain]")?.style.opacity === "0", null, { timeout: 15000 });
  await page.keyboard.down("h");
  await page.waitForTimeout(400);
  await shot("hall");
  await page.keyboard.up("h");
  await act("Crate", "Use");
  await hears("key");
  await quiet();
  // Leaving and going on: the game has saved itself.
  await page.getByRole("button", { name: "Menu" }).click();
  await page.waitForTimeout(300);
  await shot("menu");
  await pad(9);
  assert.equal(await page.getByRole("button", { name: "Quit to title" }).count(), 0, "Start cierra el menú");
  await pad(9);
  await page.getByRole("button", { name: "Quit to title" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Continue" }).click();
  await thing("Door").waitFor({ state: "attached" });
  await page.waitForFunction(() => document.querySelector("[data-curtain]")?.style.opacity === "0", null, { timeout: 15000 });
  await page.getByRole("button", { name: "Key" }).click();
  await act("Door");
  await hears("turns");
  await quiet();
  await shot("open");
  await act("Door", "Use");
  await thing("Fountain").waitFor({ state: "attached", timeout: 15000 });
  await page.waitForTimeout(1500);
  await shot("garden");
  await act("Fountain");
  await hears("the end");
  assert.ok(await said.count());
  assert.deepEqual(errors, []);
  console.log("jugada hasta el final en el navegador, solo con teclado y menús, y retomada tras cerrar");
} finally {
  await browser?.close();
  server?.close();
  rmSync(dir, { recursive: true, force: true });
}
