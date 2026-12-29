// Queen in the browser: games saved before the slots of the engine, the order being put together (verbs and two things) and the journal.
// Use: node e2e/smoke-queen.mjs [base]
import { readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:3000", SHOTS = "output/smoke-queen", KEY = "pointclick-queen:v1:";
const JUNGLE = JSON.parse(readFileSync("apps/web-demo/demo-content/queen/jungle.json", "utf8"));
await mkdir(SHOTS, { recursive: true });
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] });
let failed = 0, total = 0;
const check = (name, ok, detail = "") => { total++; if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`); };
try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "en-GB" }), page = await context.newPage(), errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  // As the previous version saved them: the card loose, next to the saved game.
  await page.addInitScript(([key, saved]) => {
    if (localStorage.getItem(`${key}auto`)) return;
    // And the settings, each with its key.
    localStorage.setItem("queen:lang", "es"); localStorage.setItem("queen:view", JSON.stringify({ helped: true, subtitles: true, textSpeed: 0.8 })); localStorage.setItem("queen:audio-settings", JSON.stringify({ masterMuted: false, musicMuted: true, musicVolume: 0.35, sfxVolume: 0.25, voiceVolume: 0.5 }));
    const old = (name) => JSON.stringify({ version: 1, saved, name, place: "Jungle", savedAt: 1700000000000, playedMs: 125000 });
    localStorage.setItem(`${key}auto`, old("")); localStorage.setItem(`${key}slot-2`, old("La cascada")); localStorage.setItem(`${key}slot-11`, "{roto");
  }, [KEY, JUNGLE]);
  await page.goto(`${BASE}/demos/queen?test`);
  const resume = page.getByTestId("queen-continue");
  await resume.waitFor({ timeout: 20000 });
  check("la partida automática de antes se ofrece, con su sitio y su tiempo", /Selva.*2/.test(await resume.innerText()), (await resume.innerText()).replace(/\n/g, " "));
  await page.getByRole("button", { name: "Cargar", exact: false }).first().click();
  await page.waitForTimeout(400);
  check("las ranuras de antes se leen", (await page.locator("main").innerText()).includes("La cascada"));
  await page.keyboard.press("Escape");
  await resume.click();
  await page.waitForFunction(() => window.queen && !window.queen.busy() && window.queen.view().room, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  const room = () => page.evaluate(() => window.queen.world.room());
  check("y sigue donde estaba", (await room()) === new Map(JUNGLE).get("q.room"), `sala ${await room()}`);

  // What had been set is still there: the chosen language (with the browser in another), what was muted and the volumes.
  const kept = await page.evaluate(() => JSON.parse(localStorage.getItem("queen:view")));
  check("los ajustes de antes se conservan", kept.language === "es" && kept.textSpeed === 0.8 && kept.audio.musicMuted === true && kept.audio.musicVolume === 0.35 && kept.audio.sfxVolume === 0.25 && kept.audio.voiceVolume === 0.5, JSON.stringify(kept));

  // The neighbouring rooms are loaded ahead: there is no wait on reaching them.
  const early = await page.evaluate(() => ({ rooms: window.queen.nearby(), seen: performance.getEntriesByType("resource").map((r) => r.name) }));
  check("las salas de al lado se descargan de fondo", early.rooms.length > 0 && early.rooms.every((n) => early.seen.some((url) => url.includes(`/r${n}/back`))), `vecinas ${early.rooms}`);

  // The order: a verb and, with "give", two things.
  const verb = (name) => page.getByRole("button", { name, exact: true }), pressed = (name) => verb(name).getAttribute("aria-pressed");
  const order = () => page.locator("canvas, svg, [aria-label]").evaluateAll((all) => all.map((e) => e.getAttribute("aria-label")).filter(Boolean).join(" | "));
  await verb("Abrir").click();
  check("un verbo se queda elegido", (await pressed("Abrir")) === "true");
  await page.keyboard.press("l");
  check("con el teclado se cambia", (await pressed("Abrir")) === "false" && (await pressed("Mirar")) === "true");
  await verb("Mirar").click();
  check("y pulsándolo otra vez se suelta", (await pressed("Mirar")) === "false");
  const items = page.getByTestId("queen-items").getByRole("button"), count = await items.count();
  check("lleva cosas encima", count > 1, `${count}`);
  await verb("Usar").click();
  let two = -1;
  for (let i = 0; i < count && two < 0; i++) {
    if ((await pressed("Usar")) !== "true") { await page.waitForFunction(() => !window.queen.busy(), null, { timeout: 15000 }); await verb("Usar").click(); }
    await items.nth(i).click();
    if ((await items.nth(i).getAttribute("aria-pressed")) === "true") two = i;
  }
  check("«usar X con…» espera la segunda", two >= 0 && (await pressed("Usar")) === "true", (await order()).slice(0, 160));
  await page.screenshot({ path: `${SHOTS}/orden.png` });
  await items.nth((two + 1) % count).click();
  await page.waitForTimeout(200);
  check("y con ella se hace y se suelta", (await pressed("Usar")) === "false");
  await page.waitForFunction(() => !window.queen.busy(), null, { timeout: 20000 });

  // The journal writes and reads in the engine's format.
  await page.keyboard.press("j");
  await page.getByTestId("queen-journal").waitFor();
  await page.getByTestId("journal-4").click();
  await page.getByRole("button", { name: /guardar|escribir/i }).first().click();
  await page.locator("input:not([type=range])").first().fill("Prueba");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(500);
  const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(`${key}slot-4`) ?? "null"), KEY);
  check("el diario guarda en las ranuras del motor", stored?.info?.name === "Prueba" && Array.isArray(stored?.snapshot), JSON.stringify(stored?.info));
  await page.reload();
  await resume.waitFor();
  await page.getByRole("button", { name: "Cargar", exact: false }).first().click();
  await page.waitForTimeout(400);
  const list = await page.locator("main").innerText();
  check("al volver están la nueva y la de antes", list.includes("Prueba") && list.includes("La cascada"));
  await page.getByTestId("slot-4").click();
  await page.locator("form button[type=submit]").click();
  await page.waitForFunction(() => window.queen && !window.queen.busy() && window.queen.view().room, null, { timeout: 30000 });
  check("y la nueva se carga", (await room()) === new Map(JUNGLE).get("q.room"));
  await page.screenshot({ path: `${SHOTS}/cargada.png` });
  check("sin errores", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (error) { check("terminó sin excepción", false, error.message.slice(0, 400)); } finally { await browser.close(); }
console.log(`\n${total - failed}/${total} comprobaciones correctas`);
process.exit(failed ? 1 : 0);
