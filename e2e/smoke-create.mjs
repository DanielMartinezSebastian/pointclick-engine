// The template as whoever starts gets it: a game is created with the packed packages, its tests pass, it is built, and it is played in the browser to
// the end. Use: npm run smoke:create (it needs the network to install the dependencies).
import assert from "node:assert/strict";
import path from "node:path";
import { chromium } from "playwright";
import { createdGame } from "./created-game.mjs";

const root = process.cwd(), game = await createdGame();
let browser;
try {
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
  await page.goto(game.url);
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
  await game.close();
}
