// Menus of BASS: start, real pause, six saved games, settings and touch controls. It needs the server running.
// Use: node e2e/smoke-bass-menu.mjs [http://localhost:3000]
import assert from "node:assert/strict";
import { chromium, devices } from "playwright";

const url = `${process.argv[2] ?? "http://localhost:3000"}/demos/bass`;
const PREFIX = "pointclick-bass:v1:slot-";
const browser = await chromium.launch({ args: ["--mute-audio", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });

async function open(options) {
  const context = await browser.newContext({ locale: "es-ES", ...options }), page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const status = page.getByTestId("bass-status"), player = page.getByTestId("bass-player");
  const button = (name) => page.getByRole("button", { name, exact: true });
  const flags = async () => JSON.parse(await player.getAttribute("data-flags"));
  const native = async (x, y) => { const b = await page.getByTestId("bass-ref").boundingBox(); return [b.x + x * b.width / 320, b.y + y * b.height / 192]; };
  const click = async (x, y, b = "right") => page.mouse.click(...await native(x, y), { button: b });
  const quiet = async () => await status.getAttribute("data-locked") === "false" && await status.getAttribute("data-speech") === "off" && await player.getAttribute("data-walking") === "false" && await status.getAttribute("data-animating") === "false";
  const settle = async (skip) => {
    for (let i = 0; i < 600; i++) {
      if (await status.getAttribute("data-speech") === "on") await skip();
      if (await quiet()) { await page.waitForTimeout(600); if (await quiet()) return; }
      await page.waitForTimeout(150);
    }
    throw new Error("la partida no se asienta");
  };
  const start = async () => {
    await button("Nueva partida").click();
    await page.getByTestId("cutscene").waitFor();
    await page.getByTestId("skip-hint").getByRole("img", { name: /saltar la introducción/ }).waitFor();
    await page.keyboard.press("Escape");
    await status.waitFor({ state: "attached", timeout: 60000 });
  };
  /** Everything that moves in the game, to check that nothing changes while paused. */
  const world = () => player.evaluate((el) => JSON.stringify({ ...el.dataset }));
  return { context, page, errors, status, player, button, flags, native, click, settle, start, world };
}

try {
  // ── Escritorio ──
  const { page, errors, status, player, button, click, settle, start, world } = await open({ viewport: { width: 1280, height: 860 } });
  const skip = () => click(160, 30, "left");
  const slot = (n) => page.getByTestId(`slot-${n}`);
  const stored = () => page.evaluate((p) => Object.fromEntries(Object.entries(localStorage).filter(([k]) => k.startsWith(p))), PREFIX);
  await page.goto(url, { timeout: 60000 });
  await button("Nueva partida").waitFor();
  assert.equal(await page.getByRole("button", { name: /^Continuar/ }).count(), 0, "sin partidas no hay Continuar");
  assert.ok(await button("Cargar partida").isDisabled());

  await button("Opciones").click();
  await page.getByRole("slider", { name: "Música" }).fill("25");
  await button("Grande").click();
  await button("Listo").click();
  await button("Créditos").click();
  assert.equal(await page.getByRole("link", { name: /GitHub/ }).getAttribute("href"), "https://github.com/DanielMartinezSebastian/pointclick-engine");
  await button("Ver créditos originales").click();
  for (const name of ["Dave Gibbons", "Tony Warriner", "Copyright 1994 Revolution Software Limited"]) assert.ok(await page.getByText(name).count() > 0, name);
  await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
  console.log("inicio, opciones y créditos");

  // A pause halfway through the first scene: the conversation and its scripts stay where they were.
  await start();
  await page.waitForFunction(() => document.querySelector('[data-testid="bass-status"]')?.dataset.speech === "on", null, { timeout: 180000 });
  await page.keyboard.press("Escape");
  await page.getByRole("dialog", { name: "Pausa" }).waitFor();
  const frozen = await world(), line = await status.getAttribute("data-speech-key");
  await page.waitForTimeout(6000);
  assert.equal(await world(), frozen, "en pausa no cambia nada");
  assert.equal(await status.getAttribute("data-speech-key"), line);
  await button("Guardar partida").click();
  assert.ok(await button("Guardar en 01").isDisabled(), "a mitad de escena no se guarda");
  await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
  await page.waitForFunction((k) => document.querySelector('[data-testid="bass-status"]')?.dataset.speechKey !== k, line, { timeout: 20000 });
  await settle(skip);
  console.log("pausa real y reanudación");

  // A pause halfway through a walk.
  await click(200, 78, "left"); await page.waitForTimeout(700);
  await button("Pausa").click();
  const walking = await player.getAttribute("data-player");
  await page.waitForTimeout(2000);
  assert.equal(await player.getAttribute("data-player"), walking, "Foster no anda en pausa");
  await button("Reanudar").click();
  await settle(skip);

  // Saving, with a name that contains movement keys; overwriting asks for permission and can be cancelled.
  const saveAs = async (n, name) => { await slot(n).click(); await page.getByLabel("Nombre de la partida").fill(""); await page.getByLabel("Nombre de la partida").pressSequentially(name); await button(`Guardar en 0${n + 1}`).click(); };
  await page.keyboard.press("p");
  await button("Guardar partida").click();
  await saveAs(1, "Pasada añeja");
  await page.getByText("Partida 02 guardada.").waitFor();
  const first = (await stored())[`${PREFIX}1`], parsed = JSON.parse(first);
  assert.equal(parsed.info.name, "Pasada añeja");
  assert.match(parsed.info.thumbnail, /^data:image\/jpeg/);
  assert.ok(first.length < 60000, `una partida ocupa ${first.length}`);
  await saveAs(1, "Otra"); await page.getByRole("dialog", { name: /Sobrescribir/ }).waitFor();
  await page.keyboard.press("Escape");
  assert.equal((await stored())[`${PREFIX}1`], first, "cancelar conserva la partida");
  // No room: it warns and keeps what there was.
  await page.evaluate(() => { window.__setItem = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new DOMException("lleno", "QuotaExceededError"); }; });
  await button("Guardar en 02").click(); await button("Sobrescribir").click();
  await page.getByText(/No se ha podido guardar/).waitFor();
  await page.evaluate(() => { Storage.prototype.setItem = window.__setItem; });
  assert.equal((await stored())[`${PREFIX}1`], first, "un fallo conserva la partida");
  await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
  console.log(`guardado (${Math.round(first.length / 1024)} KB), sobrescritura y falta de sitio`);

  // Another position in another slot, with "Save and go back".
  const place = await player.getAttribute("data-player");
  await click(100, 78, "left"); await settle(skip);
  const second = await player.getAttribute("data-player");
  assert.notEqual(second, place);
  await page.keyboard.press("Escape"); await button("Menú principal").click();
  await page.getByRole("dialog", { name: /menú principal/ }).waitFor();
  await page.keyboard.press("Escape"); // it cancels the notice, not the pause
  assert.ok(await button("Reanudar").isVisible());
  await button("Menú principal").click(); await button("Guardar y volver").click();
  await page.keyboard.press("Escape"); // leaving the slots does not leave the game
  assert.ok(await button("Reanudar").isVisible());
  await button("Menú principal").click(); await button("Guardar y volver").click();
  await saveAs(2, "Segunda");
  await page.getByRole("button", { name: /^Continuar/ }).waitFor();
  // A single element lit, the one Enter would press, and without the browser's outline.
  const chosen = () => page.evaluate(() => [document.activeElement.textContent, getComputedStyle(document.activeElement).outlineStyle]);
  assert.match((await chosen())[0], /^Continuar/, "empieza elegido Continuar");
  await button("Opciones").hover();
  assert.deepEqual(await chosen(), ["Opciones", "none"], "el ratón enciende lo que señala");

  // After reloading the page: continue opens the last one; load, the other; the settings are the chosen ones.
  await page.evaluate((p) => { localStorage.setItem(`${p}4`, "{roto"); localStorage.setItem(`${p}5`, JSON.stringify({ info: {}, snapshot: { version: 99 } })); }, PREFIX);
  await page.reload();
  await page.getByRole("button", { name: /^Continuar/ }).click();
  await status.waitFor({ state: "attached" }); await settle(skip);
  const near = async (expected, message) => { const [a, b] = [await player.getAttribute("data-player"), expected].map((p) => p.split(",").map(Number)); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) < 3, `${message}: ${a} y ${b}`); };
  await near(second, "continuar vuelve a la última partida");
  const alone = await player.evaluate((el) => JSON.parse(el.dataset.scripts).toSorted().join());
  await page.keyboard.press("Escape"); await button("Cargar partida").click();
  assert.deepEqual(await Promise.all([0, 1, 2, 4, 5].map((n) => slot(n).getAttribute("data-status"))), ["empty", "saved", "saved", "corrupt", "incompatible"]);
  await slot(4).click(); assert.ok(await button("Cargar la 05").isDisabled());
  await slot(1).click(); await button("Cargar la 02").click();
  if (await page.getByRole("dialog", { name: /Cargar otra/ }).count()) await button("Cargar").last().click();
  await page.waitForTimeout(1000); await status.waitFor({ state: "attached" }); await settle(skip);
  await near(place, "cargar la otra partida");
  assert.equal(await player.evaluate((el) => JSON.parse(el.dataset.scripts).toSorted().join()), alone, "cargar no duplica rutinas");
  await page.keyboard.press("Escape"); await button("Opciones").click();
  assert.equal(await page.getByRole("slider", { name: "Música" }).inputValue(), "25");
  assert.equal(await button("Grande").getAttribute("aria-pressed"), "true");
  await button("Restablecer").click();
  assert.equal(await page.getByRole("slider", { name: "Música" }).inputValue(), "60");
  console.log("continuar, cargar tras recargar, partidas ilegibles y ajustes");

  // Desktop: frame outside the game, proportions, no black bar, a single cursor all over the page, and H to remove what is ours.
  await button("Listo").click(); await button("Reanudar").click();
  const box = (id) => page.getByTestId(id).boundingBox();
  const chrome = page.getByTestId("bass-chrome"), pageCursor = page.getByTestId("page-cursor");
  const gameCursor = () => page.locator('[data-game-cursor] [data-testid="bass-cursor"]').count();
  const session = () => player.evaluate((el) => JSON.stringify([el.dataset.player, el.dataset.flags, el.dataset.inventory]));
  for (const [width, height] of [[1366, 768], [1920, 1080], [3440, 1440], [900, 520], [1280, 860]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(500);
    const game = await box("bass-ref"), frame = await box("bass-chrome");
    assert.ok(Math.abs(game.width / game.height - 1600 / 1152) < 0.01, `${width}x${height}: proporción ${game.width / game.height}`);
    const seen = await page.evaluate(() => { const r = document.querySelector('[data-game-cursor]').parentElement.getBoundingClientRect(); return r.bottom; });
    assert.ok(Math.abs(seen - game.y - game.height) < 1.5, `${width}x${height}: sin banda negra bajo la sala`);
    assert.ok(frame.x >= 0 && frame.y >= 0 && frame.x + frame.width <= width && frame.y + frame.height <= height, `${width}x${height}: el marco cabe`);
    const buttons = await chrome.getByRole("button").evaluateAll((all) => all.map((b) => { const r = b.getBoundingClientRect(); return [r.left, r.right, r.top]; }));
    assert.equal(buttons.length, 6);
    for (const [i, [left, right, top]] of buttons.entries()) assert.ok(left >= frame.x && right <= frame.x + frame.width && top >= game.y + game.height && (!i || left >= buttons[i - 1][1]), `${width}x${height}: botón ${i}`);
    console.log(`  ${width}x${height}: juego ${Math.round(game.width)}x${Math.round(game.height)}`);
  }
  const framed = await box("bass-ref");
  await page.mouse.move(framed.x + 300, framed.y + 300); await page.waitForTimeout(150);
  assert.deepEqual([await pageCursor.isVisible(), await gameCursor()], [false, 1], "sobre la escena, el del juego");
  await page.mouse.move(framed.x + 60, framed.y + framed.height + 60); await page.waitForTimeout(150);
  assert.deepEqual([await pageCursor.isVisible(), await gameCursor()], [true, 0], "sobre la barra, el de la página");
  assert.equal(await button("Pausa").evaluate((el) => getComputedStyle(el).cursor), "none");
  const kept = await session();
  await page.keyboard.press("h"); await page.waitForTimeout(400);
  assert.equal(await chrome.count(), 0);
  assert.ok((await box("bass-ref")).width > framed.width, "sin marco, el juego crece");
  assert.equal(await session(), kept, "ocultar no toca la partida");
  await page.keyboard.press("Escape"); await button("Guardar partida").click();
  await page.getByLabel("Nombre de la partida").pressSequentially("h"); // typing is not the shortcut
  await page.keyboard.press("Escape"); await button("Reanudar").click();
  assert.equal(await chrome.count(), 0);
  await click(150, 78, "left"); await settle(skip); // the pointer is still aligned after the space changes
  assert.ok(Math.abs(Number((await player.getAttribute("data-player")).split(",")[0]) - 150) < 2, `clic sin marco: ${await player.getAttribute("data-player")}`); // the walkway limits the row
  await page.keyboard.press("h"); await chrome.waitFor();
  await button("Ocultar la interfaz (H la recupera)").click(); await page.waitForTimeout(200);
  assert.equal(await chrome.count(), 0);
  await page.keyboard.press("h"); await chrome.waitFor();
  // Filling the window: it covers everything, can be dragged without clicking, and the pointer is still aligned.
  await button("Llenar la ventana: la cámara sigue a Foster y se arrastra con el ratón").click(); await page.waitForTimeout(800);
  const seen = () => page.evaluate(() => { const r = document.querySelector("[data-game-cursor]").parentElement.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); });
  assert.deepEqual(await seen(), [0, 0, 1280, 860]);
  assert.equal(await session(), await session());
  const still = await session(), origin = await box("bass-ref"), events = await player.getAttribute("data-events");
  await page.mouse.move(700, 400); await page.mouse.down(); await page.mouse.move(760, 400, { steps: 4 }); await page.mouse.move(620, 400, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(150);
  assert.ok((await box("bass-ref")).x !== origin.x || origin.width - 1280 < 2, "arrastrar mueve la vista");
  await page.waitForTimeout(600);
  assert.equal(await session(), still, "arrastrar no anda ni usa nada");
  assert.equal(await player.getAttribute("data-events"), events);
  // Three seconds after dragging, the camera goes back to Foster by itself: it is clicked once it has stopped.
  await page.waitForTimeout(3500);
  for (let last = -1, now; (now = (await box("bass-ref")).x) !== last; last = now) await page.waitForTimeout(300);
  await click(110, 78, "left"); await settle(skip);
  assert.ok(Math.abs(Number((await player.getAttribute("data-player")).split(",")[0]) - 110) < 2, "clic llenando la ventana");
  await page.keyboard.press("h"); await page.waitForTimeout(200);
  assert.equal(await page.getByTestId("bass-floating").count(), 0);
  assert.deepEqual(await seen(), [0, 0, 1280, 860], "H no cambia el encuadre");
  await page.keyboard.press("h"); await button("Ver la sala entera").click(); await chrome.waitFor();
  console.log("marco, tamaños, cursor único, modo sin interfaz y llenar la ventana");

  // Death: trying again goes back to the room with control.
  await click(56, 73);
  await button("Reintentar").waitFor({ timeout: 40000 });
  await button("Reintentar").click();
  await status.waitFor({ state: "attached" }); await settle(skip);
  assert.equal(await status.getAttribute("data-scene"), "bass-s0-high");
  await page.keyboard.press("Escape"); await button("Menú principal").click(); await button("Volver sin guardar").click();
  await button("Nueva partida").waitFor();
  assert.deepEqual(errors, []);
  console.log("muerte, reintento y vuelta sin guardar");

  // ── Phone, upright and lying down ──
  for (const device of ["Pixel 7", "Pixel 7 landscape"]) {
    const m = await open({ ...devices[device] });
    await m.page.goto(url); await m.start();
    const tap = async (x, y) => m.page.touchscreen.tap(...await m.native(x, y));
    const view = m.page.viewportSize(), touchSkip = () => m.page.touchscreen.tap(view.width / 2, view.height / 2);
    await m.settle(touchSkip);
    for (const name of ["Objetos", "Explorar: tocar solo para ver nombres", "Silenciar el sonido", "Pausa"]) { const b = await m.button(name).boundingBox(); assert.ok(b.width >= 44 && b.height >= 44 && b.x >= 0 && b.x + b.width <= view.width, name); }
    // Help: it comes out on getting control, does not get in the way of the touches, goes away on doing what it says, and does not come back.
    const help = (id) => m.page.locator(`[data-testid="bass-help"][data-help="${id}"]`);
    const seen = async () => JSON.parse(await m.page.evaluate(() => localStorage.getItem("pointclick-bass:help") ?? "[]"));
    await help("touch").waitFor({ timeout: 10000 });
    assert.equal(await m.page.getByTestId("bass-help").getByRole("img").count(), 1, "con la letra del juego");
    const [ax, ay] = (await m.player.getAttribute("data-player")).split(",").map(Number);
    await tap(ax + 30, ay + 8); // away from the stairs, which are watched
    await help("touch").waitFor({ state: "detached" }); await m.settle(touchSkip);
    assert.ok((await seen()).includes("touch"));
    await help("use").waitFor({ timeout: 10000 }); await m.page.getByRole("button", { name: "Cerrar la ayuda" }).tap();
    assert.equal(await m.page.getByTestId("bass-help").count(), 0, "el siguiente no asoma de golpe");
    await m.button("Objetos").tap(); await help("bag").waitFor(); await m.button("Objetos").tap(); await help("bag").waitFor({ state: "detached" });
    await m.button("Pausa").tap(); await m.button("Cómo se juega").tap(); await m.button("Repetir avisos").tap();
    await help("touch").waitFor({ timeout: 10000 }); await m.page.getByRole("button", { name: "Cerrar la ayuda" }).tap();
    // The magnifier points without acting.
    const explore = m.button("Explorar: tocar solo para ver nombres");
    await explore.tap(); await m.page.getByRole("img", { name: "Toca para ver nombres" }).waitFor();
    const before = await m.player.getAttribute("data-events"), feet = (await m.player.getAttribute("data-player")).split(",").map(Number);
    await tap(feet[0] + 20, feet[1] - 20); await m.page.waitForTimeout(800);
    assert.equal(await m.player.getAttribute("data-events"), before, "la lupa no actúa");
    await explore.tap();
    // The controls go at the bottom left without treading on the joystick.
    const stick = await m.page.locator(".pce-controls-stick").boundingBox();
    for (const name of ["Objetos", "Explorar: tocar solo para ver nombres", "Silenciar el sonido", "Pausa"]) {
      const b = await m.button(name).boundingBox();
      assert.ok(b.y > view.height / 2 && b.x + b.width < Math.min(stick.x, view.width / 2), `${name} lejos del joystick`);
    }
    // Pinch: it zooms in without looking, using or walking, and the general view is still within reach.
    const cdp = await m.context.newCDPSession(m.page), mx = view.width / 2, my = view.height / 3;
    const pinch = async (from, to) => {
      const at = (d) => [{ x: mx - d, y: my, id: 1 }, { x: mx + d, y: my, id: 2 }];
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at(from)[0]] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(from) });
      for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(from + ((to - from) * i) / 8) });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await m.page.waitForTimeout(700);
    };
    const wide = async () => (await m.page.getByTestId("bass-ref").boundingBox()).width;
    const quietEvents = await m.player.getAttribute("data-events"), w0 = await wide();
    await pinch(40, 100); const w1 = await wide();
    assert.ok(w1 > w0 * 1.5, `acerca: ${w0} → ${w1}`);
    await pinch(120, 15); await pinch(120, 15);
    assert.ok(await wide() <= Math.max(view.width, view.height * 1600 / 1152) + 2 && await wide() < w1, "aleja hasta la sala entera");
    assert.equal(await m.player.getAttribute("data-events"), quietEvents, "pellizcar no actúa");
    await pinch(40, 70);
    // Pause with a finger: nothing reaches the game under the menu.
    await m.button("Pausa").tap(); await m.page.getByRole("dialog", { name: "Pausa" }).waitFor();
    const still = await m.world();
    await m.page.touchscreen.tap(8, view.height / 2); await m.page.waitForTimeout(1500);
    assert.equal(await m.world(), still);
    for (const name of ["Opciones", "Guardar partida"]) {
      await m.button(name).tap(); await m.page.waitForTimeout(150);
      const wide = await m.page.evaluate(() => [...document.querySelectorAll('[role="dialog"]')].at(-1).firstElementChild.getBoundingClientRect().right - innerWidth);
      assert.ok(wide <= 0, `${name} se sale ${wide} px`);
      if (name === "Opciones") await m.button("Listo").tap(); else { await m.button("Guardar en 01").tap(); await m.page.getByText("Partida 01 guardada.").waitFor(); await m.button("Volver").last().tap(); }
    }
    // Turning the phone while paused paints the stopped frame again.
    await m.page.setViewportSize({ width: view.height, height: view.width }); await m.page.waitForTimeout(500);
    await m.button("Reanudar").tap(); await m.settle(touchSkip);
    assert.equal(await m.player.getAttribute("data-walking"), "false", "cerrar el menú no mueve a Foster");
    assert.deepEqual(m.errors, []);
    await m.context.close();
    console.log(`${device}: controles, lupa, pausa y guardado`);
  }
} finally { await browser.close(); }
