// Prueba funcional sin capturas. Requiere npm run dev; no compara con el original.
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { readFileSync } from "node:fs";
import { DEFAULT_SCENE_CAMERA, sceneProjection } from "../packages/engine-core/dist/game/logic/sceneProjection.js";

const full = process.env.BASS_FULL === "1";
const fullTexts = JSON.parse(readFileSync(new URL("../apps/web-demo/demo-content/bass-full/texts.json", import.meta.url), "utf8"));
const projection = sceneProjection({ ...DEFAULT_SCENE_CAMERA, frame: [1600, 1152] });

const browser = await chromium.launch({ headless: true, args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`); });
// Músicas que el navegador reproduce de verdad, en orden: "1-2" es la pista 2 del banco 1.
await page.addInitScript(() => {
  window.__music = [];
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    const track = this.src.match(/section-(\d)-music-(\d)/);
    if (track) window.__music.push({ track: `${track[1]}-${track[2]}`, loop: this.loop, el: this });
    return play.call(this);
  };
});
const music = () => page.evaluate(() => window.__music.map(({ track, loop }) => track + (loop ? "" : " una vez")));
const sounding = () => page.evaluate(() => window.__music.filter(({ el }) => !el.paused && !el.ended).map(({ track }) => track));
const status = page.getByTestId("bass-status");
const player = page.getByTestId("bass-player");
const scene = () => status.getAttribute("data-scene");
const position = () => player.getAttribute("data-player");
const quiet = async () => await player.getAttribute("data-walking") === "false"
  && await status.getAttribute("data-speech") === "off"
  && await status.getAttribute("data-locked") === "false"
  && await status.getAttribute("data-animating") === "false";
async function click(x, y, button = "right") {
  const b = await page.getByTestId("bass-ref").boundingBox();
  await page.mouse.click(b.x + x * b.width / 320, b.y + y * b.height / 192, { button });
}
async function pick(slot) {
  const b = await page.getByTestId("bass-ref").boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + 0.5 * b.height / 192);
  await page.waitForTimeout(150);
  await click(40 + slot * 24, 12, "left");
}
async function settle(timeout = 120000) {
  const started = Date.now();
  for (let i = 0; Date.now() - started < timeout; i++) {
    if (await status.getAttribute("data-speech") === "on") await click(160, 30, "left");
    if (i > 8 && await quiet()) {
      await page.waitForTimeout(500);
      if (await quiet()) return;
    }
    await page.waitForTimeout(150);
  }
  throw new Error(`No termina el paseo: ${await scene()} ${await position()} npc=${await status.getAttribute("data-npc-walks")} positions=${await player.getAttribute("data-npcs")} walking=${await player.getAttribute("data-walking")} speech=${await status.getAttribute("data-speech")} locked=${await status.getAttribute("data-locked")} animating=${await status.getAttribute("data-animating")} requests=${await player.getAttribute("data-requests")} scripts=${await player.getAttribute("data-scripts")} events=${await player.getAttribute("data-events")}`);
}
// Joey se recoloca de vez en cuando cerca de Foster (lógica 44): si el clic llega cuando ya se ha ido, se repite.
async function clickJoey() {
  for (let attempt = 0; attempt < 6; attempt++) {
    const { joey } = JSON.parse(await player.getAttribute("data-npcs"));
    assert.ok(joey, "Joey debe estar activo");
    const before = JSON.parse(await player.getAttribute("data-events"));
    const [x, y] = projection.worldToPixel([joey[0], joey[1] - 0.95, joey[2]]);
    await click(x / 5, y / 6 - 12);
    await page.waitForTimeout(300);
    const after = JSON.parse(await player.getAttribute("data-events"));
    const fresh = before.length ? after.slice(after.lastIndexOf(before.at(-1)) + 1) : after;
    if (fresh.some((event) => event.includes('"hotspotId":"joey"'))) return;
  }
  throw new Error("No se acierta a Joey en seis clics");
}
// Pies de Hobbins en píxeles nativos. Su posición guiada por el reloj se conserva entre salas; `data-npcs` se vacía
// al cambiar de sala hasta que se mueve. Sin ninguna de las dos sigue en su posición inicial (192, 120).
async function jobsFeet() {
  const motion = JSON.parse(await player.getAttribute("data-npc-motion"))['["bass-s4","jobsworth"]'];
  const at = motion?.position ?? JSON.parse(await player.getAttribute("data-npcs")).jobsworth;
  if (!at) return [192, 120];
  const [x, y] = projection.worldToPixel([at[0], at[1] - 0.95, at[2]]);
  return [x / 5, y / 6];
}
// Hobbins hace su ronda: se hace clic donde está ahora.
async function clickJobsworth() {
  const [x, y] = await jobsFeet();
  await click(x, y - 28);
}
// Los personajes van primero en la lista de ratón: un jugador espera a que no tapen el objeto antes de pulsarlo.
// Devuelve false si en `timeout` no se ha despejado (Joey solo se recoloca de vez en cuando).
async function clickClear(x, y, { button = "right", timeout = 60000 } = {}) {
  const deadline = Date.now() + timeout;
  do {
    const boxes = [];
    if (await scene() === "bass-s4" && !JSON.parse(await player.getAttribute("data-flags"))["jobs.away"]) boxes.push([...await jobsFeet(), 16, 60]);
    const { joey } = JSON.parse(await player.getAttribute("data-npcs"));
    if (joey) { const [px, py] = projection.worldToPixel([joey[0], joey[1] - 0.95, joey[2]]); boxes.push([px / 5, py / 6, 13, 28]); }
    if (boxes.every(([px, py, half, height]) => Math.abs(px - x) > half || y < py - height || y > py + 4)) {
      const before = JSON.parse(await player.getAttribute("data-events"));
      await click(x, y, button); await page.waitForTimeout(250);
      const after = JSON.parse(await player.getAttribute("data-events"));
      const fresh = before.length ? after.slice(after.lastIndexOf(before.at(-1)) + 1) : after;
      const goodbye = fresh.some((e) => e.includes('"hotspotId":"jobsworth"')) ? 4312 : fresh.some((e) => e.includes('"hotspotId":"joey"')) ? 4555 : null;
      if (goodbye === null) return true;
      // Un personaje se ha cruzado justo al pulsar: despedirse y volver a intentarlo.
      await waitChoices(); await choose(goodbye, true);
    }
    await page.waitForTimeout(200);
  } while (Date.now() < deadline);
  return false;
}
async function waitChoices() {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (await page.locator('img[role="button"]').count() > 0) return;
    if (await status.getAttribute("data-speech") === "on") await click(160, 110, "left");
    await page.waitForTimeout(150);
  }
  throw new Error("No aparecen las opciones de Joey");
}
async function choose(id, last = false) {
  await page.getByRole("button", { name: fullTexts[id], exact: true }).click();
  if (last) await settle(); else await waitChoices();
}
try {
  await page.goto(`${process.argv[2] ?? "http://localhost:3000"}/demos/${full ? "bass" : "bass-opening"}`, { timeout: 60000 });
  // Ejecuta todos los pasos y decodifica el audio real, acelerando solo esta introducción.
  const skipIntro = process.env.BASS_OPENING_SKIP_INTRO === "1";
  await page.evaluate(() => {
    const timeout = window.setTimeout, interval = window.setInterval;
    const play = HTMLMediaElement.prototype.play;
    window.__introVoicesEnded = 0;
    window.setTimeout = (fn, ms, ...args) => timeout(fn, ms > 100 ? ms / 20 : ms, ...args);
    window.setInterval = (fn, ms, ...args) => interval(fn, ms / 20, ...args);
    HTMLMediaElement.prototype.play = function () {
      this.playbackRate = 16;
      this.addEventListener("ended", () => window.__introVoicesEnded++, { once: true });
      return play.call(this);
    };
    window.__restoreIntroClock = () => {
      window.setTimeout = timeout;
      window.setInterval = interval;
      HTMLMediaElement.prototype.play = play;
    };
  });
  await page.getByRole("button", { name: "Empezar", exact: true }).click();
  await page.getByTestId("cutscene").waitFor();
  if (skipIntro) await page.keyboard.press("Escape");
  await status.waitFor({ state: "attached", timeout: 180000 });
  const voicesEnded = await page.evaluate(() => { window.__restoreIntroClock(); return window.__introVoicesEnded; });
  if (!skipIntro) assert.ok(voicesEnded > 70, `Solo terminaron ${voicesEnded} voces`);
  console.log(skipIntro ? "introducción saltada" : `introducción completa: ${voicesEnded} voces decodificadas`);
  await page.waitForFunction(() => document.querySelector('[data-testid="bass-status"]')?.dataset.locked === "true");
  await pick(0); // La placa no se puede seleccionar mientras el guion inicial tiene el control.
  const recordLines = () => page.evaluate(() => {
    window.__guardLines ??= [];
    const element = document.querySelector('[data-testid="bass-status"]');
    const record = () => {
      const { speech, speechKey: key, speaker } = element.dataset;
      if (speech === "on" && key && window.__guardLines.at(-1)?.key !== key) window.__guardLines.push({ key, speaker, playerCharacter: element.dataset.character });
    };
    new MutationObserver(record).observe(element, { attributes: true });
    record();
  });
  await recordLines();
  await settle();
  assert.equal(await page.locator('img[src*="joey-board-held"]').count(), 0);
  assert.equal(await page.locator('img[src$="/mouse/normal.png"]').count(), 1);
  const introduction = await page.evaluate(() => window.__guardLines);
  assert.deepEqual(introduction.slice(0, 14).map((l) => l.key), Array.from({ length: 14 }, (_, i) => `t.${4296 + i}`));
  assert.equal(introduction[0].speaker, "jobsworth");
  assert.equal(introduction[1].speaker, "guard");
  assert.equal(introduction[0].playerCharacter, "opening-crouched");
  console.log("conversación inicial: 14 líneas del vigilante y Jobsworth");
  console.log("inicio", await scene(), await position());
  assert.equal(await scene(), "bass-s0-high");
  assert.ok(Number((await position()).split(",")[1]) > 60 && Number((await position()).split(",")[1]) < 100, "Foster cayó por debajo del suelo durante la conversación");
  assert.equal(await status.getAttribute("data-character"), "opening-foster");
  assert.ok(Math.abs(Number(await player.getAttribute("data-height")) - 56) < 0.1);
  await click(24, 70);
  await settle();
  console.log("barra", await scene(), await position());
  await pick(1);
  await click(280, 60, "left");
  await settle();
  console.log("cornisa", await scene(), await position());
  assert.equal(await scene(), "bass-s1");
  const escapeLines = await page.evaluate(() => window.__guardLines.map((l) => l.key));
  for (const id of [4310, 4311, 4278, 4279, 4178]) assert.ok(escapeLines.includes(`t.${id}`), `Falta línea de persecución ${id}`);
  console.log("persecución: aviso, búsqueda en la cornisa y huida de Foster");
  // La puerta quedó cerrada: el primer clic la abre y el segundo la cruza.
  await click(66, 75);
  await settle();
  assert.equal(await scene(), "bass-s1");
  await click(66, 75);
  await settle();
  console.log("regreso", await scene(), await position());
  assert.equal(await scene(), "bass-s0-high");
  await click(56, 73);
  await settle();
  console.log("escalera", await scene(), await position());
  assert.equal(await scene(), "bass-s0-low");
  assert.equal(await status.getAttribute("data-character"), "opening-mini");
  assert.ok(Math.abs(Number(await player.getAttribute("data-height")) - 28) < 0.1);
  const [lowX, lowY] = (await position()).split(",").map(Number);
  // La gravedad asienta el cuerpo hasta dos píxeles por debajo del centro inicial.
  assert.ok(Math.abs(lowX - 64) < 1 && Math.abs(lowY - 174.8) < 3, `La aparición inferior se desplazó: ${lowX},${lowY}`);
  if (process.env.BASS_OPENING_SHOT) await page.screenshot({ path: process.env.BASS_OPENING_SHOT });
  await click(72, 176);
  await settle();
  assert.equal(await scene(), "bass-s0-high");
  assert.equal(await status.getAttribute("data-character"), "opening-foster");
  await click(56, 73);
  await settle();
  assert.equal(await scene(), "bass-s0-low");
  await click(269, 130);
  await settle();
  console.log("nave", await scene(), await position());
  assert.equal(await scene(), "bass-s2");
  await pick(0);
  await click(192, 166, "left");
  if (full) {
    await settle();
    assert.equal(await scene(), "bass-s2");
    assert.equal(await page.getByRole("button", { name: "Reiniciar", exact: true }).count(), 0);
    await clickJoey(); await settle();
    const welcome = await page.evaluate(() => window.__guardLines.filter((l) => [4345, 4346, 4438, 4336].includes(Number(l.key.slice(2)))));
    assert.deepEqual(welcome.map((l) => l.key), ["t.4345", "t.4346", "t.4438", "t.4336"]);
    await clickJoey(); await waitChoices();
    await choose(4557); await choose(4368); await choose(4370);
    await choose(4357); await choose(4363); await choose(4348);
    await choose(4464); await choose(4463); await choose(4555, true);
    assert.equal(await status.getAttribute("data-locked"), "false");
    console.log("Joey: bienvenida, humor, posición, herramientas y hogar; selector con textos del bloque nuevo");
    const before = JSON.parse(await player.getAttribute("data-npcs")).joey;
    await click(48, 144, "left"); await settle();
    await page.waitForTimeout(2000);
    const after = JSON.parse(await player.getAttribute("data-npcs")).joey;
    assert.ok(Math.hypot(after[0] - before[0], after[2] - before[2]) > 1, "Joey no ha seguido a Foster");
    // Lógica 44: a ±32 px en x y ±16 px en y de Foster, o cerca de sí mismo si ese sitio está prohibido.
    const [fx, fy] = (await position()).split(",").map(Number);
    const [jx, jy] = projection.worldToPixel([after[0], after[1] - 0.95, after[2]]);
    console.log(`Joey junto a Foster: dx=${(jx / 5 - fx).toFixed(0)} dy=${(jy / 6 - fy).toFixed(0)} px`);
    await clickJoey(); await waitChoices(); await choose(4555, true);
    console.log("Joey: seguimiento y conversación después de caminar");
    await click(265, 85); await settle();
    assert.equal(await scene(), "bass-s4");
    assert.equal(await status.getAttribute("data-character"), "workshop-foster");
    assert.ok(Math.abs(Number(await player.getAttribute("data-height")) - 56) < 0.1);
    const jobsGreeting = await page.evaluate(() => window.__guardLines.filter((l) => [4097, 4098, 4099, 4267, 4268, 4442, 4469, 4470, 4471].includes(Number(l.key.slice(2)))));
    assert.deepEqual(jobsGreeting.map((l) => l.key), ["t.4097", "t.4098", "t.4099", "t.4267", "t.4268", "t.4442", "t.4469", "t.4470", "t.4471"]);
    await clickJobsworth(); await waitChoices();
    for (const id of [4314, 4232, 102, 4316, 4164, 4270, 4324, 4334, 4251, 4255, 4103, 4140, 4128]) await choose(id);
    await choose(4312, true);
    console.log("taller: bienvenida, Consejo, salida, guardias y conversaciones con Hobbins");
    await clickClear(135, 85); await settle();
    const reprimand = await page.evaluate(() => window.__guardLines.filter((l) => [4322, 4323].includes(Number(l.key.slice(2)))));
    assert.deepEqual(reprimand.map((l) => l.key), ["t.4322", "t.4323"]);
    await clickClear(176, 57); await settle();
    await clickClear(132, 65); await settle();
    await clickClear(67, 87); await settle();
    assert.equal(await scene(), "bass-s2");
    await click(265, 85); await settle();
    assert.equal(await scene(), "bass-s4");
    const greetings = await page.evaluate(() => window.__guardLines.filter((l) => l.key === "t.4097").length);
    assert.equal(greetings, 1, "La bienvenida del taller se ha repetido");
    await clickClear(176, 57); await settle();
    assert.equal(await status.getAttribute("data-locked"), "false");
    console.log("taller: armario vigilado, palanca, botones y regreso sin repetir la bienvenida");
    // Como en el original, la ventana es corta: se coge lo que da tiempo y, si falta algo, se provoca otra alarma.
    const flagsNow = async () => JSON.parse(await player.getAttribute("data-flags"));
    const owned = async () => JSON.parse(await player.getAttribute("data-inventory"));
    let alarms = 0;
    while (!((await owned()).includes("spanner") && (await owned()).includes("sandwich"))) {
      assert.ok(++alarms <= 6, "No se han podido recoger la llave y el bocadillo en seis alarmas");
      await click(67, 87); await settle();
      assert.equal(await scene(), "bass-s2");
      await clickClear(140, 122); await settle();
      assert.equal((await flagsNow())["jobs.away"], true);
      assert.equal(await status.getAttribute("data-locked"), "false");
      await click(265, 85); await settle();
      assert.equal(await scene(), "bass-s4");
      if (!(await flagsNow())["workshop.cupboardOpen"]) { await clickClear(135, 85, { timeout: 4000 }); await settle(); }
      if (!(await owned()).includes("spanner")) { await clickClear(129, 90, { timeout: 4000 }); await settle(); }
      if (!(await owned()).includes("sandwich")) { await clickClear(126, 85, { timeout: 4000 }); await settle(); }
      await page.waitForFunction(() => JSON.parse(document.querySelector('[data-testid="bass-player"]').dataset.flags)["alarm.phase"] === 0, null, { timeout: 60000 });
      assert.equal(await status.getAttribute("data-locked"), "false");
    }
    const flags = JSON.parse(await player.getAttribute("data-flags"));
    assert.equal(flags["jobs.away"], false);
    assert.equal(flags["alarm.active"], false);
    assert.equal(flags["workshop.cupboardOpen"], false);
    console.log(`alarma (${alarms}): Hobbins sale, Foster recoge llave y bocadillo, el NPC vuelve y cierra el armario`);
    // JOBS_S4: la ronda es aleatoria; en un minuto recorre puestos y hace al menos una tarea.
    const seen = new Set(), spots = new Set(), states = new Set();
    for (let t = 0; t < 60000 && (seen.size < 2 || spots.size < 3); t += 250) {
      const motion = JSON.parse(await player.getAttribute("data-npc-motion"))['["bass-s4","jobsworth"]'];
      if (motion?.animation) seen.add(motion.animation.name);
      if (motion) spots.add(motion.position.map((n) => n.toFixed(1)).join(","));
      const now = await flagsNow();
      states.add(`torno=${Boolean(now["workshop.latheOn"])},láser=${Boolean(now["workshop.laserOn"])}`);
      await page.waitForTimeout(250);
    }
    assert.ok(seen.size >= 1 && spots.size >= 2, `Hobbins no hace su ronda: ${[...seen]} / ${spots.size} posiciones`);
    assert.equal(await status.getAttribute("data-locked"), "false");
    console.log(`ronda de Hobbins: ${[...seen].join(", ")}; ${[...states].join(" | ")}`);
    // ── Bloque 2: reparar el transportador, bajar por el foso y salir del horno ──
    const shot = async (name) => { if (process.env.SHOTS) await page.getByTestId("bass-ref").screenshot({ path: `${process.env.SHOTS}/${name}.png` }); };
    const flagIs = (name, value, timeout) => page.waitForFunction(([n, v]) => JSON.parse(document.querySelector('[data-testid="bass-player"]').dataset.flags)[n] === v, [name, value], { timeout });
    const spoken = (...ids) => page.evaluate((keys) => keys.every((key) => window.__guardLines.some((l) => l.key === key)), ids.map((id) => `t.${id}`));
    await clickClear(67, 87); await settle();
    assert.ok(await clickClear(88, 75, { button: "left" })); await settle();
    assert.equal((await flagsNow())["loader.seen"], true, "Foster no ha mirado el transportador");
    await click(265, 85); await settle();
    await clickJobsworth(); await waitChoices(); await choose(4572); await choose(4312, true);
    await clickClear(67, 87); await settle();
    await clickJoey(); await waitChoices(); await choose(4375, true);
    assert.ok(await spoken(4577, 4578, 4433, 4434), "Joey no ha reparado el transportador");
    assert.equal((await flagsNow())["loader.alive"], true);
    await shot("loader-alive");
    await flagIs("loader.phase", 5, 90000); await page.waitForTimeout(4500); await shot("loader-full");
    await click(215, 150, "left"); // cerca del foso, para llegar mientras el ascensor está abajo
    for (let tries = 0; await scene() === "bass-s2"; tries++) {
      assert.ok(tries < 3, "No se ha podido saltar al foso en tres ciclos");
      await flagIs("lift.moving", true, 120000);
      while (await scene() === "bass-s2" && (await flagsNow())["lift.moving"]) { await clickClear(158, 131, { timeout: 500 }); await page.waitForTimeout(700); }
      await page.waitForTimeout(1500);
    }
    await page.waitForTimeout(700); await shot("landing");
    await settle();
    assert.equal(await scene(), "bass-s3");
    assert.equal(await status.getAttribute("data-character"), "furnace-foster");
    console.log("transportador: Joey lo arranca, sube un barril y Foster baja por el foso al horno");
    await click(259, 104); await settle();
    assert.ok(await spoken(4237, 4238), "La ranura no responde");
    await flagIs("furnace.joey", "flying", 60000); await page.waitForTimeout(6000); await shot("joey-flying");
    await flagIs("furnace.joey", "here", 60000); await page.waitForTimeout(3000); await shot("furnace");
    await clickJoey(); await waitChoices();
    await page.getByRole("button", { name: fullTexts[4381], exact: true }).click();
    for (let t = 0; t < 100 && (await flagsNow())["furnace.reich"] !== true; t++) {
      if (await status.getAttribute("data-speech") === "on") await click(160, 30, "left");
      await page.waitForTimeout(300);
    } await page.waitForTimeout(800); await shot("reich");
    await settle();
    assert.ok(await spoken(4420, 4422, 4478, 4405), "La escena de Reich no se ha completado");
    await shot("body");
    await click(270, 154); await settle();
    const inventory = await player.getAttribute("data-inventory");
    assert.deepEqual(["card", "shades"].filter((id) => !JSON.parse(inventory).includes(id)), []);
    await clickJoey(); await settle();
    assert.ok(await spoken(4419, 4499), "Joey no se ha despertado");
    console.log("horno: Joey fuerza la ranura, LINC mata a Reich y Foster se lleva su tarjeta y sus gafas");
    // ── Bloque 3: la pasarela ──
    const useItem = async (id, x, y) => {
      await pick(JSON.parse(await player.getAttribute("data-inventory")).filter(Boolean).indexOf(id));
      await clickClear(x, y, { button: "left" }); // con un objeto en la mano, el botón derecho lo guarda
    };
    const useCard = (x, y) => useItem("card", x, y);
    await click(278, 115);
    await flagIs("walkway.stairs", "up2", 30000); await page.waitForTimeout(900); await shot("stairs-up");
    await flagIs("walkway.joeyClimb", "fly2", 30000); await page.waitForTimeout(2500); await shot("stairs-joey");
    await settle();
    assert.equal(await scene(), "bass-s6");
    assert.ok(await spoken(511, 512), "Foster no comenta la altura al salir");
    await shot("walkway");
    await clickJoey(); await waitChoices(); await choose(8531, true);
    // ── Bloque 3b: Skorl, planta motriz y vestíbulo ──
    await clickClear(2, 100); await settle();
    assert.equal(await scene(), "bass-s5");
    await shot("skorl");
    await click(208, 60); await waitChoices(); await choose(8507, true);
    await clickClear(55, 60); await settle();
    assert.equal(await scene(), "bass-s18");
    await shot("power");
    await clickClear(61, 88); await settle();
    assert.ok(await spoken(8904, 8905), "Gordon no defiende el panel");
    await click(142, 124); await waitChoices(); await choose(8545); await choose(8976, true);
    await useItem("spanner", 203, 113); await settle();
    await useItem("spanner", 253, 113); await settle();
    // Foster se coloca junto a su botón y lo pulsa en cuanto Joey ha llegado al suyo.
    await clickClear(203, 113); await settle();
    for (let attempt = 0; attempt < 4 && !(await flagsNow())["power.gordonGone"]; attempt++) {
      await clickJoey(); await waitChoices();
      await page.getByRole("button", { name: fullTexts[attempt ? 8927 : 8920], exact: true }).click();
      await flagIs("power.steam", "low", 40000);
      await click(203, 113); await page.waitForTimeout(2500); if (!attempt) await shot("steam");
      await settle();
    }
    assert.equal((await flagsNow())["power.steam"], "burst");
    assert.ok(await spoken(8902, 8903, 8948), "Gordon no se alarma con el vapor");
    await clickClear(61, 88); await settle();
    assert.ok(JSON.parse(await player.getAttribute("data-inventory")).includes("bulb"), "La bombilla no se puede coger");
    await shot("bulb");
    await clickClear(281, 120); await settle();
    assert.equal(await scene(), "bass-s5");
    await clickClear(312, 140); await settle();
    await clickClear(223, 60); await settle();
    assert.equal(await scene(), "bass-s9");
    await flagIs("power.gordonTrip", "lobby", 60000).catch(() => {});
    for (let t = 0; t < 100 && !await spoken(9373); t++) { if (await status.getAttribute("data-speech") === "on") { await shot("lobby-gordon"); await click(160, 30, "left"); } await page.waitForTimeout(300); }
    await settle();
    assert.ok(await spoken(9367, 9373), "Gordon no pregunta por Hobbins");
    await click(158, 102); await settle();
    await shot("lobby");
    await useCard(258, 142); await waitChoices(); await choose(9041, true);
    await useCard(258, 142); await settle();
    assert.ok(await spoken(9101, 9051), "Norville no revisa la tarjeta sucia");
    await useCard(258, 142); await flagIs("death.scene", "scandie", 30000); await page.waitForTimeout(1500); await shot("scandie");
    for (let t = 0; t < 100 && await page.getByRole("button", { name: "Reintentar", exact: true }).count() === 0; t++) {
      if (await status.count() && await status.getAttribute("data-speech") === "on") await click(160, 30, "left");
      await page.waitForTimeout(300);
    }
    await page.getByRole("button", { name: "Reintentar", exact: true }).click();
    await status.waitFor({ state: "attached" }); await recordLines(); await settle();
    assert.deepEqual([await scene(), (await flagsNow())["lobby.cardPassed"], (await flagsNow())["death.scene"] ?? false], ["bass-s9", true, false]);
    await shot("lobby-retry");
    await click(55, 135); await settle();
    assert.equal(await scene(), "bass-s6");
    console.log("planta motriz y vestíbulo: vapor con Joey, Gordon va a por Hobbins, el escáner mata a Foster y se retoma la partida");
    await clickClear(313, 140); await settle();
    assert.equal(await scene(), "bass-s7");
    await shot("lift");
    await useCard(148, 69); await settle();
    assert.ok(await spoken(8387, 8388), "La tarjeta no se prueba en el ascensor");
    await clickClear(177, 110, { button: "left" }); await settle();
    assert.ok(await spoken(8224, 8225), "El terminal no responde");
    await clickClear(312, 140); await settle();
    assert.equal(await scene(), "bass-s8");
    await shot("wreck");
    await click(176, 146); await waitChoices(); await choose(8827); await choose(9117, true);
    await click(150, 188); await settle();
    assert.equal(await scene(), "bass-s7");
    await clickClear(3, 100); await settle();
    assert.equal(await scene(), "bass-s6");
    assert.deepEqual(await sounding(), ["2-3"]);
    await clickClear(85, 105); await settle();
    assert.equal(await scene(), "bass-s3");
    assert.ok(await spoken(8841, 8857), "Joey no se despide al bajar Foster");
    assert.deepEqual(await sounding(), []);
    await shot("furnace-again");
    const heard = (await music()).filter((track, i, all) => track !== all[i - 1]);
    console.log(`pasarela: Joey sube volando, ascensor, helicóptero y vuelta al horno; música ${heard.join(" → ")}`);
    assert.deepEqual(heard.slice(-3), ["1-2", "1-4 una vez", "2-3"]);
    assert.ok(heard.includes("1-3"), "No ha sonado la música del taller");
    assert.deepEqual(errors, []);
  } else {
  await page.getByRole("button", { name: "Reiniciar", exact: true }).waitFor({ timeout: 25000 });
  console.log("final: Joey reactivado");
  await page.getByRole("button", { name: "Reiniciar", exact: true }).click();
  await page.getByRole("button", { name: "Empezar", exact: true }).click();
  await page.getByTestId("cutscene").waitFor();
  await page.keyboard.press("Escape");
  await status.waitFor({ state: "attached" });
  await settle();
  assert.equal(await scene(), "bass-s0-high");
  console.log("reinicio: pasarela y guion inicial");
  await click(56, 73);
  await page.getByRole("button", { name: "Reintentar", exact: true }).waitFor({ timeout: 30000 });
  console.log("desenlace alternativo: el vigilante dispara al bajar antes de escapar");
  await page.getByRole("button", { name: "Reintentar", exact: true }).click();
  await page.getByRole("button", { name: "Empezar", exact: true }).waitFor();
  assert.deepEqual(errors, []);
  }
} finally { await browser.close(); }
