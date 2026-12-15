// Smoke headless de /adventure: recorre el camino principal de la aventura, de la intro a los
// créditos, y comprueba la partida guardada (flags e inventario) tras cada puzzle.
// Uso: node e2e/smoke-adventure.mjs [baseUrl] [captura.png]   (requiere el servidor de la demo en marcha)
// ADVENTURE_SHOTS=<carpeta> guarda además una captura por hito.
// ADVENTURE_QS=?lighting=medium fuerza calidad media; sin la variable usa la calidad automática.
// PowerShell: $env:ADVENTURE_QS="?lighting=medium"; node e2e/smoke-adventure.mjs
// Bash: ADVENTURE_QS='?lighting=medium' node e2e/smoke-adventure.mjs
// Sale con código 1 si alguna comprobación falla.
import { chromium } from "playwright";
import { smokeUrl, reportDuration } from "./smoke-timing.mjs";
import sharp from "sharp";

const BASE = process.argv[2] ?? "http://localhost:3000";
// La habitación sigue a David con la cámara (20.07, `camera.follow` x 0.8, y 0.3): la vista se
// acerca a 18.38 unidades de alto y se desplaza hasta esos topes, así que sus clics se recalculan
// con la posición de David (`room`). Réplica de `followTarget` y `followViewHeight` del core.
const UNIT = 19.28 / 1080;
const FOLLOW_PPU = 720 / Math.min(19.28 - 0.6, (19.28 * 16 / 9 - 1.6) / (16 / 9));
const ROOM_SPAWN_Z = 15.31; // standAt(960, 830)
const clampTo = (n, limit) => Math.max(-limit, Math.min(limit, n));
const roomOffset = (p) => [clampTo(p[0], 0.8), clampTo((ROOM_SPAWN_Z - p[2]) * Math.sin(0.24), 0.3)];
const roomScreen = (bx, by, [ox, oy]) => [640 + ((bx - 960) * UNIT - ox) * FOLLOW_PPU, 360 + ((by - 540) * UNIT + oy) * FOLLOW_PPU];
const screenRect = (x0, y0, x1, y1) => {
  // David a la izquierda y al fondo: la cámara en su tope (x −0.8, y +0.3).
  const [a, b] = roomScreen(x0, y0, [-0.8, 0.3]);
  const [c, d] = roomScreen(x1, y1, [-0.8, 0.3]);
  return { left: Math.round(a), top: Math.round(b), width: Math.round(c - a), height: Math.round(d - b) };
};
// Franja de la jamba izquierda pegada al hueco: ahí asomaría David si se pintara encima.
const DOOR_JAMB = screenRect(848, 380, 863, 470);
const DOOR_HOLE = screenRect(880, 380, 940, 470); // dentro del hueco, donde está David
const ROOM_WALL_Z = 2.92; // floorZ(665): la línea de suelo del muro
// Escenas con seguimiento de cámara (20.16-20.18): topes y z del punto de aparición (el reposo
// de la cámara). Réplica de followTarget y followViewHeight del core.
const FOLLOW = {
  "adv-town": { x: 0.6, y: 0.15, spawnZ: 21.7 }, // standAt(760, 915)
  "adv-engine": { x: 0.6, y: 0.15, spawnZ: 20.57 }, // standAt(960, 900)
};
const followPpu = (f) => 720 / Math.min(19.28 - 2 * f.y, (19.28 * 16 / 9 - 2 * f.x) / (16 / 9));
const followOffset = (f, p) => [clampTo(p[0], f.x), clampTo((f.spawnZ - p[2]) * Math.sin(0.24), f.y)];
/** Punto de pantalla del píxel (bx, by) del fondo con la cámara desplazada `offset`. */
const followScreen = (f, bx, by, [ox, oy]) => [640 + ((bx - 960) * UNIT - ox) * followPpu(f), 360 + ((by - 540) * UNIT + oy) * followPpu(f)];
/**
 * Un `POS` (pantalla sin seguimiento: fondo × 2/3) en la escena actual: si sigue a David, con la
 * cámara donde él la deja (ya quieto).
 */
const followed = async ([sx, sy]) => {
  const f = FOLLOW[await sceneAt()];
  if (!f) return [sx, sy];
  await page.waitForTimeout(1200); // La cámara termina de asentarse (suavizado de 0.4 s).
  const p = (await playerAt()) ?? [0, 0, f.spawnZ];
  return followScreen(f, sx * 1.5, sy * 1.5, followOffset(f, p)).map(Math.round);
};
/** Región de pantalla de un rectángulo del fondo con la cámara desplazada `offset`. */
const followRect = (f, offset, x0, y0, x1, y1) => {
  const [a, b] = followScreen(f, x0, y0, offset);
  const [c, d] = followScreen(f, x1, y1, offset);
  return { left: Math.round(a), top: Math.round(b), width: Math.round(c - a), height: Math.round(d - b) };
};
/** Diferencia media (0-255) entre dos capturas PNG en una región de la pantalla. */
async function regionDiff(a, b, region) {
  const [ra, rb] = await Promise.all([a, b].map((png) => sharp(png).extract(region).removeAlpha().raw().toBuffer()));
  let sum = 0;
  for (let i = 0; i < ra.length; i++) sum += Math.abs(ra[i] - rb[i]);
  return sum / ra.length;
}
const SHOTS = process.env.ADVENTURE_SHOTS ?? "";
// Coordenadas para viewport 1280x720: píxel del fondo (1920x1080) × 2/3, ver `screenOf` en
// adventure-content/layout.ts. Las zonas de salida y los objetos están en scenes.ts en píxeles.
// Los de la habitación, con cámara que sigue a David, se clican a través de `room`.
const POS = {
  backpack: [82, 640],
  // adv-room
  duckBeak: [480, 587], computer: [187, 303], bed: [1100, 420], roomDoorstep: [657, 480], roomBottom: [860, 690],
  roomDoor: [657, 280],
  // adv-town
  mug: [693, 533], glitch: [833, 410], mineDoor: [288, 262], mineDoorstep: [207, 390],
  stairs: [1183, 413], townSouth: [200, 687], // delante de los escalones de la casa (bg 300, 1030)
  // adv-backlog
  beans: [547, 580], bucket: [840, 580], helix: [343, 310], archDoorstep: [200, 547],
  // adv-engine
  console: [700, 297], intercom: [1148, 278], engineEast: [947, 540],
  // adv-heap
  leak: [1083, 293], heapWest: [213, 453],
};
// adv-mine, en px del fondo (se clican con `mine`, la cámara sigue a David).
const MINE_POS = { back: [960, 600], south: [960, 1050] };

const checks = [];
const check = async (name, ok, detail = "") => {
  if (!ok) detail = `${detail}${detail ? " | " : ""}${await where()}`;
  checks.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
};

const browser = await chromium.launch({
  headless: true,
  args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
});
// El smoke corre en español.
const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "es-ES" });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
page.on("response", (r) => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url().slice(0, 120)}`); });

const SAVE_KEY = "adventure:pointclick-save";
const DEMO_SAVE_KEY = "pointclick-save"; // la partida de `/`: la aventura no debe tocarla
const state = () => page.evaluate((saveKey) => {
  let save = null;
  try { save = JSON.parse(localStorage.getItem(saveKey) ?? "null"); } catch { /* sin partida */ }
  return {
    scene: save?.sceneId ?? null,
    inventory: (save?.inventory ?? []).filter(Boolean).map((s) => s.id),
    flags: save?.flags ?? {},
    placed: (save?.placedItems ?? []).map((i) => `${i.itemId}@${i.sceneId}`),
    keys: Object.keys(localStorage),
  };
}, SAVE_KEY);
const waitFor = async (predicate, timeoutMs) => {
  timeoutMs = Math.max(20000, timeoutMs ?? 20000);
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const s = await state();
    if (predicate(s)) return s;
    await page.waitForTimeout(200); // Intervalo de sondeo, no espera de una animación.
  }
  return state();
};
// Espera a que el bocadillo lleve un rato cerrado (los guiones encadenan varios `say`).
const waitForSpeechOff = async (timeoutMs = 60000) => {
  const start = Date.now();
  let calm = 0;
  while (Date.now() - start < timeoutMs && calm < 6) {
    const speech = await page.locator('[data-testid="adventure-status"]').getAttribute("data-speech").catch(() => "on");
    calm = speech === "off" ? calm + 1 : 0;
    await page.waitForTimeout(200); // Sondeo de cierre sostenido entre frases encadenadas.
  }
};
const quiet = waitForSpeechOff;
const playerAt = () => page.getByTestId("adventure-player").getAttribute("data-player")
  .then((v) => v ? v.split(",").map(Number) : null, () => null);
/** Punto de pantalla de un `POS` de la habitación con la cámara donde la deja David (ya quieto). */
const room = async ([sx, sy]) => {
  await page.waitForTimeout(1200); // La cámara termina de asentarse (suavizado de 0.4 s).
  const p = (await playerAt()) ?? [0, 0, ROOM_SPAWN_Z];
  return roomScreen(sx * 1.5, sy * 1.5, roomOffset(p)).map(Math.round);
};
// La mina (20.13) también sigue a David (x 0.8, y 0.15) y se ve con el mismo acercamiento. Sus
// puntos van en px del fondo.
const MINE_SPAWN_Z = 22.82; // ARRIVE.mineEntry: standAt(960, 930)
const mine = async ([bx, by]) => {
  await page.waitForTimeout(1200); // La cámara termina de asentarse (suavizado de 0.35 s).
  const p = (await playerAt()) ?? [0, 0, MINE_SPAWN_Z];
  return roomScreen(bx, by, [clampTo(p[0], 0.8), clampTo((MINE_SPAWN_Z - p[2]) * Math.sin(0.24), 0.15)]).map(Math.round);
};
const sceneAt = () => page.getByTestId("adventure-status").getAttribute("data-scene").catch(() => null);
const waitForScene = (id, timeoutMs = 20000) => waitFor((s) => s.scene === id, timeoutMs);
const waitForArrival = async (timeoutMs = 20000) => {
  const start = Date.now(), scene = await sceneAt();
  let previous = await playerAt(), stableSince = Date.now();
  while (Date.now() - start < timeoutMs) {
    await page.waitForTimeout(200); // Muestrea la posición hasta que se estabiliza.
    if (await sceneAt() !== scene) return;
    const position = await playerAt();
    const stable = position && previous && position.every((v, i) => Math.abs(v - previous[i]) < .005);
    if (!stable) stableSince = Date.now();
    if (stable && Date.now() - stableSince >= 600) return;
    previous = position;
  }
  throw new Error(`David no se ha detenido en ${timeoutMs} ms: ${await where()}`);
};
const waitForMenu = (timeoutMs = 20000) => page.getByRole("menuitem").first().waitFor({ state: "visible", timeout: timeoutMs });
const shot = (name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png` }).catch(() => {}) : Promise.resolve());
const has = (s, ...ids) => ids.every((id) => s.inventory.includes(id));
const lacks = (s, ...ids) => ids.every((id) => !s.inventory.includes(id));
const flagsSet = (s, ...names) => names.every((n) => s.flags[n] === true);

// ADVENTURE_QS=?debug habilita el panel del servidor; los fallos siempre leen la posición del DOM.
const QS = process.env.ADVENTURE_QS ?? "";
const where = async () => `scene=${await sceneAt()} player=${(await playerAt())?.join(",") ?? "no disponible"} speech=${await page.getByTestId("adventure-status").getAttribute("data-speech").catch(() => "no disponible")}`;
const enterGame = async (clickLabel = /EMPEZAR|CONTINUAR/) => {
  await page.goto(smokeUrl(`${BASE}/adventure${QS}`), { waitUntil: "networkidle" });
  await page.getByRole("button", { name: clickLabel }).first().click();
  return page
    .waitForFunction(() => document.querySelector("canvas") && !document.querySelector('[aria-label="Cargando…"]'), null, { timeout: 40000 })
    .then(() => true, () => false);
};
// Clic en un hotspot con varios verbos: abre el menú y elige uno.
const verb = async (target, name) => {
  await page.mouse.click(...target);
  await waitForMenu();
  const items = await page.getByRole("menuitem").allTextContents();
  await page.getByRole("menuitem", { name }).click();
  return items;
};
// Abre la mochila y arrastra el ítem cuyo slot contiene `label` hasta `target`.
const dragFromInventory = async (label, target) => {
  await page.mouse.click(...POS.backpack);
  await page.getByRole("button", { name: label }).first().waitFor({ state: "visible", timeout: 20000 });
  const box = await page.getByRole("button", { name: label }).first().boundingBox();
  if (!box) return false;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(target[0], target[1], { steps: 25 });
  await page.waitForTimeout(300); // Pausa deliberada con el puntero sobre la diana antes de soltar.
  await page.mouse.up();
  return true;
};
// Arrastra el ítem del slot `from` y lo suelta sobre el slot `to` (combinar).
const dragSlotOntoSlot = async (from, to, shotName = "") => {
  await page.mouse.click(...POS.backpack);
  await page.getByRole("button", { name: from }).first().waitFor({ state: "visible", timeout: 20000 });
  await page.getByRole("button", { name: to }).first().waitFor({ state: "visible", timeout: 20000 });
  const a = await page.getByRole("button", { name: from }).first().boundingBox();
  const b = await page.getByRole("button", { name: to }).first().boundingBox();
  if (!a || !b) return false;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 20 });
  await page.waitForTimeout(300); // Pausa deliberada sobre el slot destino durante el arrastre.
  if (shotName) await shot(shotName);
  await page.mouse.up();
  return true;
};
// Camina hasta `spot` con un clic en el suelo y empuja con la tecla `key` (las transiciones son zonas).
const walkThrough = async (spot, key, timeoutMs = 20000) => {
  const before = await sceneAt();
  await page.mouse.click(...spot);
  await waitForArrival(timeoutMs);
  if (QS) console.log("  walk: en el umbral", await where());
  // Si el propio paseo ya ha cruzado la zona (venía de dentro de ella), no hay nada que empujar.
  if (await sceneAt() !== before) return;
  await page.keyboard.down(key);
  try {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (await sceneAt() !== before) break;
      // Una salida bloqueada responde con una frase: seguir empujando no la abre.
      if (await page.getByTestId("adventure-status").getAttribute("data-speech") === "on") break;
      await page.waitForTimeout(200); // Sondeo mientras la tecla permanece pulsada.
    }
  } finally { await page.keyboard.up(key); }
  if (QS) console.log("  walk: tras empujar", await where());
};
const waitForOptions = (timeoutMs) => page.waitForSelector('[role="listbox"]', { timeout: timeoutMs }).then(() => true, () => false);

try {
  // 0. Intro y arranque.
  await page.goto(smokeUrl(`${BASE}/adventure`), { waitUntil: "networkidle" });
  await page.evaluate((key) => localStorage.setItem(key, "sentinel-demo-save"), DEMO_SAVE_KEY);
  await check("la intro muestra el título en español", await page.getByRole("heading", { name: /No es un bug, es una feature/ }).count() === 1);
  await check("la partida nueva pasa la pantalla de carga", await enterGame());
  let s = await waitFor((x) => x.scene === "adv-room", 20000);
  await check("arranca en la habitación sin inventario", s.scene === "adv-room" && s.inventory.length === 0, `scene=${s.scene}`);
  await check("el suelo de la habitación está sembrado con el pico", s.placed.includes("duck-beak@adv-room"), s.placed.join());
  s = await waitFor((x) => x.flags["intro.done"] === true, 15000);
  await check("la intro del Programador marca intro.done", flagsSet(s, "intro.done"), JSON.stringify(s.flags));
  await shot("01-room-intro");
  await quiet();
  await shot("01b-room-clean");

  // 0b. Un clic en el suelo pegado al borde inferior mueve a David (18.14: ese suelo queda por
  // delante del plano de la cámara y el rayo de three no lo tocaba).
  const before = await playerAt();
  await page.mouse.click(...await room(POS.roomBottom));
  await waitForArrival();
  const after = await playerAt();
  await check("un clic en el suelo junto al borde inferior mueve a David hasta allí",
    before && after && after[2] > 26.9 && after[2] - before[2] > 3,
    `z ${before?.[2]} -> ${after?.[2]}`);

  // 1. Habitación: pico, puerta bloqueada, ordenador, cama, punto y coma.
  await waitForSpeechOff();
  await page.mouse.click(...await room(POS.duckBeak));
  s = await waitFor((x) => has(x, "duck-beak"), 15000);
  await check("recoger el pico del suelo lo mete en el inventario", has(s, "duck-beak"), s.inventory.join());
  await quiet();
  // Sin reparar, el hueco está cerrado (un muro con `when`): la puerta pintada es un hotspot que
  // responde con su frase (20.07).
  const verbsDoor = await verb(await room(POS.roomDoor), /Mirar/);
  const doorSpeech = await page.getByTestId("adventure-status").getAttribute("data-speech");
  s = await state();
  await check("la puerta no lleva a ninguna parte sin reparar el ordenador",
    s.scene === "adv-room" && !s.flags["door.fixed"] && verbsDoor.length > 0 && doorSpeech === "on", `scene=${s.scene} verbos=${verbsDoor.join()}`);
  await shot("02-door-blocked");
  await quiet();
  const verbsComputer = await verb(await room(POS.computer), /Mirar/);
  await check("clic en el ordenador abre el menú de verbos (traducido)", verbsComputer.join() === "Usar,Mirar", verbsComputer.join());
  s = await waitFor((x) => flagsSet(x, "log.read"), 8000);
  await check("mirar el ordenador lee el log (flag log.read)", flagsSet(s, "log.read"), JSON.stringify(s.flags));
  await quiet();
  await page.mouse.click(...await room(POS.bed));
  s = await waitFor((x) => has(x, "semicolon"), 10000);
  await check("mirar la cama da el punto y coma", has(s, "semicolon") && flagsSet(s, "semicolon.found"), s.inventory.join());
  await quiet();
  await dragFromInventory(/Punto y coma/i, await room(POS.computer));
  s = await waitFor((x) => flagsSet(x, "door.fixed"), 10000);
  await check("el punto y coma sobre el ordenador repara la puerta", flagsSet(s, "door.fixed") && lacks(s, "semicolon"), `${JSON.stringify(s.flags)} inv=${s.inventory.join()}`);
  await check("la partida conserva solo el pico", s.inventory.join() === "duck-beak", s.inventory.join());
  await quiet();
  // La puerta reparada se abre al pasillo (20.07): al cruzar el umbral, la jamba tapa a David.
  // Referencia y prueba con la cámara en el mismo tope del seguimiento (x −0.8, y +0.3).
  await page.mouse.click(...await room([400, 507]));
  await waitForArrival();
  const jambRef = await page.screenshot();
  await page.mouse.click(...await room([600, 427]));
  await waitForArrival();
  const behind = await playerAt();
  const jambShot = await page.screenshot();
  await shot("02b-door-jamb");
  const jamb = await regionDiff(jambShot, jambRef, DOOR_JAMB);
  const hole = await regionDiff(jambShot, jambRef, DOOR_HOLE);
  await check("al cruzar el umbral, la jamba tapa a David (píxeles)",
    behind && behind[2] < ROOM_WALL_Z && jamb < 4 && hole > 12,
    `z=${behind?.[2]} jamba=${jamb.toFixed(1)} hueco=${hole.toFixed(1)}`);
  await walkThrough(await room(POS.roomDoorstep), "w");
  s = await waitForScene("adv-town");
  await check("la puerta reparada lleva al pueblo", s.scene === "adv-town", `scene=${s.scene}`);
  await shot("03-town");
  await waitForArrival();
  // Las vallas del pueblo son planos con su línea de suelo (20.12): detrás de la de la derecha,
  // la valla tapa las piernas de David y el torso, por encima, se ve.
  // El pueblo sigue a David (20.18): la referencia se toma con la cámara en el mismo sitio, con
  // David en la misma fila pero a la izquierda de la valla (el tope x de la cámara es el mismo).
  await page.mouse.click(...await followed([1100, 620])); // bg (1650, 930)
  await waitForArrival();
  await page.waitForTimeout(1500); // La cámara termina de asentarse.
  const fenceShot = await page.screenshot();
  const fenceOffset = followOffset(FOLLOW["adv-town"], await playerAt());
  await shot("03b-town-fence");
  await page.mouse.click(...await followed([933, 620])); // bg (1400, 930)
  await waitForArrival();
  await page.waitForTimeout(1500);
  const fenceRef = await page.screenshot();
  const refOffset = followOffset(FOLLOW["adv-town"], await playerAt());
  const sameCamera = Math.hypot(fenceOffset[0] - refOffset[0], fenceOffset[1] - refOffset[1]) < 0.02;
  const legs = await regionDiff(fenceShot, fenceRef, followRect(FOLLOW["adv-town"], fenceOffset, 1610, 875, 1670, 915));
  const torso = await regionDiff(fenceShot, fenceRef, followRect(FOLLOW["adv-town"], fenceOffset, 1620, 720, 1680, 800));
  // Margen de 6 (antes 4, con cámara fija): entre la captura y la referencia la cámara puede
  // diferir unas centésimas (David para en filas casi iguales) y los bordes de la valla lo notan.
  await check("detrás de la valla del pueblo, la valla tapa a David (píxeles)", sameCamera && legs < 6 && torso > 12,
    `piernas=${legs.toFixed(1)} torso=${torso.toFixed(1)} cámara ${fenceOffset} / ${refOffset} ${await where()}`);

  // 2. Pueblo: el glitch en bucle y el pico de pato.
  await page.mouse.click(...await followed(POS.mug));
  s = await waitFor((x) => has(x, "empty-mug"), 15000);
  await check("recoger la taza del pueblo", has(s, "empty-mug"), s.inventory.join());
  await quiet();
  await dragFromInventory(/Pico/i, await followed(POS.glitch));
  s = await waitFor((x) => flagsSet(x, "hint.postit"), 10000);
  await check("el pico sobre el glitch suelta la pista del pósit", flagsSet(s, "hint.postit") && has(s, "duck-beak"), JSON.stringify(s.flags));
  await shot("04-glitch-duck");
  await quiet();

  // 3. Pergamino del ordenador y puerta de la mina.
  await walkThrough(await followed(POS.townSouth), "s");
  s = await waitForScene("adv-room");
  await check("el sur del pueblo lleva a la habitación", s.scene === "adv-room", `scene=${s.scene}`);
  await waitForArrival();
  await verb(await room(POS.computer), /Mirar/);
  s = await waitFor((x) => has(x, "sticky-note"), 10000);
  await check("mirar el ordenador tras la pista da el pósit", has(s, "sticky-note") && flagsSet(s, "note.given"), s.inventory.join());
  await quiet();
  await walkThrough(await room(POS.roomDoorstep), "w");
  await waitForScene("adv-town");
  await waitForArrival();
  await walkThrough(await followed(POS.mineDoorstep), "w");
  s = await state();
  await check("la mina cerrada no deja pasar (muestra su frase)", s.scene === "adv-town" && !s.flags["backlog.open"], `scene=${s.scene}`);
  await quiet();
  await dragFromInventory(/Pósit/i, await followed(POS.mineDoor));
  s = await waitFor((x) => flagsSet(x, "backlog.open"), 10000);
  await check("el pósit sobre la puerta abre la mina sin gastarse", flagsSet(s, "backlog.open") && has(s, "sticky-note"), `${JSON.stringify(s.flags)} inv=${s.inventory.join()}`);
  await shot("05-mine-open");
  await quiet();
  await walkThrough(await followed(POS.mineDoorstep), "w");
  s = await waitForScene("adv-mine");
  await check("la mina abierta lleva al túnel de la mina", s.scene === "adv-mine", `scene=${s.scene} ${await where()}`);
  await waitForArrival();
  await shot("05b-mine");
  // Al fondo del túnel, el brillo violeta lleva al backlog.
  await walkThrough(await mine(MINE_POS.back), "w");
  s = await waitForScene("adv-backlog");
  await check("el fondo de la mina lleva al backlog", s.scene === "adv-backlog", `scene=${s.scene} ${await where()}`);
  await shot("06-backlog");
  await waitForArrival();

  // 4. Backlog: café, cubo, Helix y los punteros.
  await page.mouse.click(...POS.beans);
  s = await waitFor((x) => has(x, "coffee-beans"), 15000);
  await check("recoger el saco de café", has(s, "coffee-beans"), s.inventory.join());
  await quiet();
  await page.mouse.click(...POS.bucket);
  s = await waitFor((x) => has(x, "bucket"), 15000);
  await check("recoger el cubo", has(s, "bucket"), s.inventory.join());
  await quiet();
  const verbsHelix = await verb(POS.helix, /Hablar/);
  await check("clic en HERO_01 ofrece hablar y mirar", verbsHelix.join() === "Hablar,Mirar", verbsHelix.join());
  await check("la conversación con HERO_01 muestra opciones", await waitForOptions(30000));
  await shot("07-helix-dialogue");
  await page.getByRole("option", { name: /por qué no vuelves/ }).click();
  s = await waitFor((x) => has(x, "null-pointer"), 10000);
  await check("HERO_01 entrega el puntero nulo", has(s, "null-pointer"), s.inventory.join());
  await check("tras entregarlo vuelven las opciones", await waitForOptions(30000));
  const optionsLeft = await page.locator('[role="option"]').allTextContents();
  await check("la opción del puntero ya no se ofrece (once)", optionsLeft.length === 2 && !optionsLeft.some((o) => /por qué no vuelves/.test(o)), optionsLeft.join(" | "));
  await page.getByRole("option", { name: /Suerte/ }).click();
  await quiet();
  await shot("08-backpack-before-combine");
  await check("se puede arrastrar un ítem sobre otro slot", await dragSlotOntoSlot(/Puntero nulo/i, /Pósit/i, "09-backpack-combining"));
  s = await waitFor((x) => has(x, "valid-pointer"), 10000);
  await check("puntero nulo + pósit da el puntero válido", has(s, "valid-pointer") && lacks(s, "null-pointer", "sticky-note"), s.inventory.join());
  await quiet();
  await dragFromInventory(/Puntero válido/i, POS.helix);
  s = await waitFor((x) => flagsSet(x, "helix.home"), 10000);
  await check("devolver el puntero válido a HERO_01 da el break", flagsSet(s, "helix.home") && has(s, "break") && lacks(s, "valid-pointer"), `${JSON.stringify(s.flags)} inv=${s.inventory.join()}`);
  await quiet();
  await shot("10-helix-gone");
  await walkThrough(POS.archDoorstep, "a");
  s = await waitForScene("adv-mine");
  await check("la escalera del backlog vuelve a la mina", s.scene === "adv-mine", `scene=${s.scene}`);
  await waitForArrival();
  await walkThrough(await mine(MINE_POS.south), "s");
  s = await waitForScene("adv-town");
  await check("la boca de la mina vuelve al pueblo", s.scene === "adv-town", `scene=${s.scene}`);
  await waitForArrival();

  // 5. Pueblo: el break libera al glitch; café.
  await walkThrough(await followed(POS.stairs), "w");
  s = await state();
  await check("el portón WIP no deja pasar mientras el glitch está en bucle", s.scene === "adv-town" && !s.flags["glitch.fixed"], `scene=${s.scene}`);
  await shot("11-stairs-blocked");
  await quiet();
  await dragFromInventory(/break/i, await followed(POS.glitch));
  s = await waitFor((x) => flagsSet(x, "glitch.fixed"), 10000);
  await check("el break libera al glitch", flagsSet(s, "glitch.fixed") && lacks(s, "break"), `${JSON.stringify(s.flags)} inv=${s.inventory.join()}`);
  await quiet();
  await check("combinar la taza con el saco", await dragSlotOntoSlot(/Taza/i, /Saco/i));
  s = await waitFor((x) => has(x, "coffee"), 10000);
  await check("taza + saco da el café frío", has(s, "coffee") && lacks(s, "empty-mug", "coffee-beans"), s.inventory.join());
  await quiet();
  await walkThrough(await followed(POS.stairs), "w");
  s = await waitForScene("adv-engine");
  await check("el portón, ya libre, lleva a la sala de máquinas", s.scene === "adv-engine", `scene=${s.scene}`);
  await shot("12-engine");
  await waitForArrival();

  // 6. Sala de máquinas: consola, interfono, heap.
  await verb(await followed(POS.console), /Usar/);
  await quiet();
  s = await state();
  await check("la consola con dos errores no cambia el estado", !flagsSet(s, "game.finished", "programmer.awake"), JSON.stringify(s.flags));
  await dragFromInventory(/Café/i, await followed(POS.intercom));
  s = await waitFor((x) => flagsSet(x, "programmer.awake"), 10000);
  await check("el café por el interfono despierta al Programador", flagsSet(s, "programmer.awake") && lacks(s, "coffee"), `${JSON.stringify(s.flags)} inv=${s.inventory.join()}`);
  await shot("13-programmer-awake");
  await quiet();
  await walkThrough(await followed(POS.engineEast), "d");
  s = await waitForScene("adv-heap");
  await check("la trampilla HEAP lleva al heap", s.scene === "adv-heap", `scene=${s.scene}`);
  await shot("14-heap");
  await waitForArrival();
  await dragFromInventory(/Cubo/i, POS.leak);
  s = await waitFor((x) => flagsSet(x, "leak.fixed"), 10000);
  await check("el cubo bajo la fuga la resuelve", flagsSet(s, "leak.fixed") && lacks(s, "bucket"), `${JSON.stringify(s.flags)} inv=${s.inventory.join()}`);
  await quiet();
  await shot("14b-heap-bucket");
  await walkThrough(POS.heapWest, "a");
  s = await waitForScene("adv-engine");
  await check("la escalera del heap vuelve a la sala de máquinas", s.scene === "adv-engine", `scene=${s.scene}`);
  await waitForArrival();
  await shot("14c-engine-ok");

  // 7. Final: compila y créditos.
  await verb(await followed(POS.console), /Usar/);
  s = await waitFor((x) => flagsSet(x, "game.finished"), 15000);
  await check("la consola con los dos errores resueltos compila (game.finished)", flagsSet(s, "game.finished"), JSON.stringify(s.flags));
  const credits = page.getByTestId("adventure-credits");
  await check("tras el último bocadillo salen los créditos", await credits.waitFor({ timeout: 60000 }).then(() => true, () => false));
  const creditsText = (await credits.textContent().catch(() => "")) ?? "";
  await check("los créditos explican el origen del arte", /image_gen/.test(creditsText) && /assets-src\/generated/.test(creditsText) && !/Jeremy Gooch|DeMoNiCaTeD|CC0/.test(creditsText), creditsText.slice(0, 160));
  await shot("15-credits");

  // 8. Claves de localStorage: la aventura solo escribe las suyas, con prefijo.
  s = await state();
  const ownKeys = s.keys.filter((k) => k !== DEMO_SAVE_KEY);
  await check("la aventura solo escribe claves con prefijo adventure:", ownKeys.length > 0 && ownKeys.every((k) => k.startsWith("adventure:")), ownKeys.join());
  const demoSave = await page.evaluate((k) => localStorage.getItem(k), DEMO_SAVE_KEY);
  await check("la partida de `/` (pointclick-save) queda intacta", demoSave === "sentinel-demo-save", String(demoSave));
  await check("las claves antiguas y de ajustes de `/` no aparecen", !s.keys.some((k) => ["i18n-locale", "audio-settings", "inventory-slots", "current-scene-id", "door-states", "placed-items-state"].includes(k)), s.keys.join());

  // 9. Seguir explorando, recargar con la partida guardada y nueva partida.
  await page.getByRole("button", { name: /Seguir explorando/ }).click();
  await check("«seguir explorando» cierra los créditos", (await credits.count()) === 0);
  await check("tras recargar, la intro ofrece continuar y se vuelve a entrar", await enterGame(/CONTINUAR/));
  s = await waitFor((x) => x.scene === "adv-engine", 20000);
  await check("la partida guardada se restaura (escena, flags e inventario)", s.scene === "adv-engine" && flagsSet(s, "game.finished", "leak.fixed", "programmer.awake") && s.inventory.join() === "duck-beak", `scene=${s.scene} inv=${s.inventory.join()}`);
  await waitForArrival();
  await page.mouse.click(...POS.backpack);
  await page.getByRole("button", { name: /Nueva partida/ }).first().waitFor({ state: "visible", timeout: 20000 });
  await page.getByRole("button", { name: /Nueva partida/ }).first().click();
  await page.getByRole("heading", { name: /Nueva partida/ }).waitFor({ state: "visible", timeout: 20000 });
  await Promise.all([
    page.waitForEvent("load", { timeout: 15000 }).catch(() => {}),
    page.getByRole("button", { name: /Nueva partida/ }).first().click(),
  ]);
  await page.getByRole("button", { name: /EMPEZAR/ }).first().waitFor({ state: "visible", timeout: 20000 });
  const afterReset = await page.evaluate(([own, demo]) => ({ own: localStorage.getItem(own), demo: localStorage.getItem(demo) }), [SAVE_KEY, DEMO_SAVE_KEY]);
  await check("nueva partida borra la partida de la aventura", afterReset.own === null, String(afterReset.own).slice(0, 60));
  await check("nueva partida no toca la partida de `/`", afterReset.demo === "sentinel-demo-save", String(afterReset.demo));
  await check("tras la nueva partida se vuelve a empezar de cero", await enterGame(/EMPEZAR/));
  s = await waitFor((x) => x.scene === "adv-room" && x.placed.includes("duck-beak@adv-room"), 20000);
  await check("la partida nueva arranca en la habitación sin inventario", s.scene === "adv-room" && s.inventory.length === 0 && !s.flags["door.fixed"], `scene=${s.scene} inv=${s.inventory.join()}`);

  // 10. Inglés: mismo mecanismo de idioma, con su propia clave.
  await page.goto(smokeUrl(`${BASE}/adventure`), { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "English" }).click();
  await check("el selector de la intro cambia a inglés", await page.getByRole("heading", { name: /It's not a bug, it's a feature/ }).count() === 1);
  const locale = await page.evaluate(() => ({ own: localStorage.getItem("adventure:i18n-locale"), demo: localStorage.getItem("i18n-locale") }));
  await check("el idioma se guarda con la clave de la aventura", locale.own === "en" && locale.demo === null, JSON.stringify(locale));

  await check("sin errores de página ni de consola", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (error) {
  await check("el smoke terminó sin excepción", false, String(error).slice(0, 300));
} finally {
  if (process.argv[3]) await page.screenshot({ path: process.argv[3] }).catch(() => {});
  await browser.close();
  reportDuration();
}

const failed = checks.filter((c) => !c.ok);
console.log(`\n${checks.length - failed.length}/${checks.length} comprobaciones correctas`);
process.exit(failed.length === 0 ? 0 : 1);
