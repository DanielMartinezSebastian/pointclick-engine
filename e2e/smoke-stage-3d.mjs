// The scene with volume of /lab/stage-3d: climbing by the stairs and the ramp, the closed gate, the plate and the optional physics.
// Use: node e2e/smoke-stage-3d.mjs [base]
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:3000", SHOTS = "output/stage-3d";
await mkdir(SHOTS, { recursive: true });
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] });
let failed = 0, total = 0;
const check = (name, ok, detail = "") => { total++; if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`); };
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: "es-ES" }), errors = [], scripts = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.url().endsWith(".js")) scripts.push(r); });
  // A pretend gamepad: `window.pad.buttons[n]` and `window.pad.axes`.
  await page.addInitScript(() => {
    window.pad = { connected: true, mapping: "standard", axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    navigator.getGamepads = () => [window.pad];
  });
  await page.goto(`${BASE}/lab/stage-3d`);
  await page.waitForFunction(() => window.stage?.at() && document.querySelector("[data-curtain]")?.style.opacity === "0", null, { timeout: 30000 });
  const at = () => page.evaluate(() => window.stage.at()), flags = () => page.evaluate(() => window.stage.flags());
  const run = (script) => page.evaluate((s) => window.stage.run(s).done, script);
  const near = ([x, y, z], [a, b, c], e = 0.15) => Math.abs(x - a) < e && Math.abs(y - b) < e && Math.abs(z - c) < e;
  /** Presses a key until it holds, and says whether it did. */
  const hold = async (key, until, ms = 6000) => {
    await page.keyboard.down(key);
    let done = false;
    for (const end = Date.now() + ms; !done && Date.now() < end;) { await page.waitForTimeout(40); done = until(await at()); }
    await page.keyboard.up(key);
    return done;
  };
  const shot = (name) => page.screenshot({ path: `${SHOTS}/${name}.png` });

  await page.waitForTimeout(800);
  check("aparece en el suelo", near(await at(), [0, 0.95, 3]), String(await at()));
  await shot("1-inicio");

  const canvas = await page.evaluate(() => { const r = document.querySelector("canvas").getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; });
  await page.mouse.click(canvas[0] + canvas[2] * 0.73, canvas[1] + canvas[3] * 0.24);
  await page.waitForTimeout(3500);
  check("un clic arriba lo lleva por la escalera o la rampa", (await at())[1] > 3.2, String(await at()));
  await run([{ walkTo: [0, 0.95, 3] }, { walkTo: [5.2, 0.95, -2] }]);
  await page.waitForTimeout(300);
  check("un guion sube la escalera", near(await at(), [5.2, 3.35, -2]), String(await at()));
  await shot("2-escalera");
  const heights = [];
  check("con el teclado la baja sin despegarse", await hold("ArrowDown", ([, y, z]) => { heights.push([z, y]); return z > 3; }), String(await at()));
  const ramp = heights.filter(([z]) => z > 0.2 && z < 2.2), off = Math.max(0, ...ramp.map(([z, y]) => Math.abs(y - 0.95 - (2.4 * (2.7 - z)) / 3.2)));
  check("sus pies siguen los peldaños", ramp.length > 3 && off < 0.16, `${ramp.length} muestras, desvío ${off.toFixed(3)}`);

  await run([{ walkTo: [3, 0.95, 2] }]);
  await hold("ArrowUp", ([, , z]) => z < -1, 2000);
  check("no se sube al muelle por el borde", (await at())[1] < 1.1, String(await at()));
  await run([{ walkTo: [-3.4, 0.95, -3.5] }]);
  await hold("ArrowRight", ([x]) => x > 3, 4000);
  check("la rampa lleva arriba", (await at())[1] > 3.2, String(await at()));

  await run([{ walkTo: [-3.4, 0.95, 0] }]);
  await hold("ArrowLeft", ([x]) => x < -5, 1500);
  check("la verja cerrada no deja pasar", (await at())[0] > -4.3, String(await at()));
  // The walkway: over the closed gate, and under it.
  await run([{ walkTo: [-7, 3.35, -1.3] }]);
  check("la pasarela pasa por encima de la verja cerrada", near(await at(), [-7, 3.35, -1.3]), String(await at()));
  await page.waitForTimeout(900);
  await shot("2b-pasarela");
  await hold("ArrowDown", ([, , z]) => z > 0, 1200);
  check("andando no se cae de ella", (await at())[1] > 3.2, String(await at()));
  await run([{ walkTo: [-3.3, 0.95, 1.5] }]);
  check("y se vuelve al suelo por donde se subió", near(await at(), [-3.3, 0.95, 1.5]), String(await at()));
  check("por debajo se pasa andando", await hold("ArrowUp", ([, , z]) => z < -2.2, 4000) && (await at())[1] < 1.1, String(await at()));
  // The lever, with a click: its own verb («tirar») is the first of the menu.
  const lever = canvas;
  await run([{ walkTo: [-2, 0.95, 0] }]);
  await page.waitForTimeout(1500);
  let menu = false;
  for (let fy = 0.2; fy < 0.6 && !menu; fy += 0.03) for (let fx = 0.2; fx < 0.55 && !menu; fx += 0.025) {
    await page.mouse.click(lever[0] + lever[2] * fx, lever[1] + lever[3] * fy);
    menu = await page.getByRole("menu").isVisible();
  }
  check("la palanca abre el menú con el verbo del juego", menu && (await page.getByRole("menuitem").allTextContents()).join() === "Tirar,Mirar", (await page.getByRole("menuitem").allTextContents()).join());
  await shot("3-verbos");
  if (menu) await page.getByRole("menuitem", { name: "Tirar" }).click();
  await page.waitForFunction(() => window.stage.flags()["gate.open"], null, { timeout: 8000 }).catch(() => {});
  check("tirar de la palanca abre la verja", (await flags())["gate.open"] === true);
  await page.waitForTimeout(600);
  await shot("4-bocadillo");
  await page.waitForTimeout(4500);
  await run([{ walkTo: [-6.5, 0.95, 0] }]);
  check("y ahora se pasa", (await at())[0] < -6, String(await at()));

  await run([{ walkTo: [5, 0.95, -3] }]);
  await hold("ArrowRight", ([x]) => x > 7, 3000);
  await page.waitForTimeout(500);
  check("pisar la placa enciende la luz", (await flags())["lamp.on"] === true, String(await at()));
  await shot("5-placa");

  await page.waitForTimeout(5500);
  await page.evaluate(() => window.stage.verb("talk", "porter"));
  await page.waitForFunction(() => window.stage.npc("porter")?.[2] > 3.5, null, { timeout: 15000 }).catch(() => {});
  const porter = await page.evaluate(() => window.stage.npc("porter"));
  check("el mozo, también de mallas, baja la escalera", near(porter ?? [0, 0, 0], [6.5, 0.95, 3.6]), String(porter));
  await shot("5b-mozo");

  // Two characters, and without a mouse.
  await page.waitForTimeout(3500);
  await page.getByRole("button", { name: "Manejar al mozo" }).click();
  await page.waitForTimeout(700);
  check("se pasa a manejar al mozo, donde estaba", near(await at(), [6.5, 0.95, 3.6], 0.2), String(await at()));
  check("y el otro espera donde se quedó", near(await page.evaluate(() => window.stage.npc("walker")) ?? [0, 0, 0], [4.4, 3.35, -4], 0.3), String(await page.evaluate(() => window.stage.npc("walker"))));
  await page.getByText("Qué se puede tocar").click();
  await page.waitForTimeout(300);
  await shot("5c-nombres");
  await page.getByText("Qué se puede tocar").click();
  await page.getByRole("button", { name: "Manejar al paseante" }).click();
  await page.waitForTimeout(500);
  await run([{ walkTo: [-2, 0.95, 0] }]);
  await page.locator("header a").last().focus();
  await page.keyboard.press("Tab");
  check("con Tab se llega a las cosas de la escena", (await page.evaluate(() => document.activeElement?.textContent)) === "Palanca", await page.evaluate(() => document.activeElement?.textContent));
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => /palanca/i.test(document.querySelector("[aria-live]")?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
  check("con Intro se usa, y lo que dice lo lee un lector de pantalla", /verja/.test(await page.locator("[data-hotspot-buttons] [aria-live]").textContent() ?? ""), await page.locator("[data-hotspot-buttons] [aria-live]").textContent());
  await page.waitForTimeout(4500);

  const button = async (n) => { for (const on of [true, false]) { await page.evaluate(([i, v]) => { window.pad.buttons[i].pressed = v; }, [n, on]); await page.waitForTimeout(90); } };
  const focused = () => page.evaluate(() => document.activeElement?.textContent);
  await run([{ walkTo: [0, 0.95, 3] }]);
  await page.evaluate(() => { document.activeElement?.blur(); window.pad.axes = [-1, 0, 0, 0]; });
  await page.waitForTimeout(700);
  await page.evaluate(() => { window.pad.axes = [0, 0, 0, 0]; });
  await page.waitForTimeout(200);
  const [padX] = await at();
  await page.waitForTimeout(300);
  check("la palanca del mando anda, y al soltarla se para", padX < -1 && Math.abs((await at())[0] - padX) < 0.05, String(await at()));
  await page.getByText("Letra grande").click();
  await run([{ walkTo: [-2, 0.95, 0] }]);
  await page.waitForTimeout(1200);
  for (const way of [14, 15, 12, 13, 14, 12]) if ((await focused()) !== "Palanca") await button(way);
  check("la cruceta llega a la palanca", (await focused()) === "Palanca", await focused());
  await button(0);
  check("A abre sus verbos", await page.getByRole("menu").isVisible(), "");
  await shot("5d-letra-grande");
  await button(13);
  await button(0);
  await page.waitForFunction(() => /verja/.test(document.querySelector("[data-hotspot-buttons] [aria-live]")?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
  check("y elige el segundo sin echar a andar", /verja/.test(await page.locator("[data-hotspot-buttons] [aria-live]").textContent() ?? ""), String(await at()));
  await page.waitForTimeout(600);
  await shot("5e-bocadillo-grande");
  await button(0);
  await button(0);
  check("A pasa la frase", await page.waitForFunction(() => document.querySelector("[data-hotspot-buttons] [aria-live]")?.textContent === "", null, { timeout: 1500 }).then(() => true, () => false));
  await page.getByText("Letra grande").click();

  const rapier = async () => (await Promise.all(scripts.map((r) => r.text().catch(() => "")))).some((t) => t.includes("RigidBodySet"));
  check("sin barriles no se descarga Rapier", !(await rapier()));
  await page.getByText("Ver las zonas").click();
  await page.waitForTimeout(400);
  await shot("6-zonas");
  await page.getByText("Ver las zonas").click();
  await page.getByText("Barriles con peso").click();
  await page.waitForTimeout(4000);
  check("con barriles, sí", await rapier());
  await run([{ walkTo: [0.2, 0.95, 3] }]);
  await hold("ArrowUp", ([, , z]) => z < -1.5, 3000);
  await shot("7-barriles");
  await run([{ walkTo: [5.2, 0.95, -2] }]);
  await page.waitForTimeout(600);
  check("con Rapier también se sube", (await at())[1] > 3.1, String(await at()));
  await page.getByText("Personaje en 3D").click();
  await page.waitForTimeout(700);
  await shot("8-sprite");
  check("sin errores", errors.length === 0, errors.slice(0, 3).join(" | "));
} catch (error) { check("terminó sin excepción", false, error.message.slice(0, 300)); } finally { await browser.close(); }
console.log(`\n${total - failed}/${total} comprobaciones correctas`);
process.exit(failed ? 1 : 0);
