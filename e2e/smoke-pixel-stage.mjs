// The window of pixel art rooms (`usePixelStage`), in both games: zooming with two fingers and with the wheel does not change the size of the canvas,
// does not put it out of place, and does not move what is between the fingers or under the pointer.
// Use: node e2e/smoke-pixel-stage.mjs [url]   (with the demo being served)
import { chromium } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:3000";
/** A pixel of the game. */
const SLACK = 1;
const PHONES = { vertical: { width: 390, height: 844 }, horizontal: { width: 844, height: 390 } };
const results = [];
const check = (name, ok, detail) => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  — ${detail}`}`); };

const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] });
const GAMES = {
  queen: {
    columns: 320, room: "[data-queen-room]", canvas: "[data-queen-room] canvas", fill: { "queen:view": { helped: true, fill: true } },
    async open(page) {
      await page.goto(`${BASE}/demos/queen?test`);
      await page.getByTestId("queen-new").click();
      await page.getByRole("button", { name: "Directamente al hotel" }).click();
      await page.waitForFunction(() => window.queen);
      await page.waitForTimeout(3500);
      await page.evaluate(() => window.queen.skip());
      await page.waitForFunction(() => !window.queen.busy());
    },
  },
  bass: {
    columns: 320, room: "[data-testid=bass-ref]", canvas: "[data-testid=bass-ref] canvas", fill: { "pointclick-bass:settings": { fillView: true } },
    async open(page) { await page.goto(`${BASE}/demos/bass-ref`); await page.waitForSelector("[data-testid=bass-status]", { state: "attached" }); },
  },
};

/** Writes down on every frame where the room is, and the changes of size of the canvas. */
const watch = (page, { room, canvas }) => page.evaluate(({ room, canvas }) => {
  const c = document.querySelector(canvas), r = document.querySelector(room);
  window.stage = { resized: 0, off: 0, frames: 0, rect: null };
  new MutationObserver(() => { window.stage.resized++; }).observe(c, { attributes: true, attributeFilter: ["width", "height"] });
  const tick = () => {
    const a = r.getBoundingClientRect(), b = c.getBoundingClientRect();
    window.stage.frames++; window.stage.rect = [a.x, a.y, a.width];
    if (Math.abs(a.width - b.width) > 1 || Math.abs(a.x - b.x) > 1) window.stage.off++;
    requestAnimationFrame(tick);
  };
  tick();
}, { room, canvas });
const seen = (page) => page.evaluate(() => window.stage);
/** The column and the row (in columns) of the room at a point of the screen. */
const under = ({ rect: [x, y, width] }, columns, point) => [((point.x - x) / width) * columns, ((point.y - y) / width) * columns];
const far = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));

for (const [name, game] of Object.entries(GAMES)) {
  for (const [way, viewport] of Object.entries(PHONES)) {
    const context = await browser.newContext({ locale: "es-ES", viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 3 }), page = await context.newPage();
    await game.open(page);
    await page.waitForTimeout(2500);
    await watch(page, game);
    const cdp = await context.newCDPSession(page), point = { x: Math.round(viewport.width / 2), y: Math.round(viewport.height * 0.35) };
    const fingers = (type, apart) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: point.x - apart, y: point.y, id: 0 }, { x: point.x + apart, y: point.y, id: 1 }] });
    await fingers("touchStart", 40);
    await fingers("touchMove", 42);
    await page.waitForTimeout(80);
    const before = await seen(page), start = under(before, game.columns, point);
    let most = 0;
    for (let i = 1; i <= 25; i++) { await fingers("touchMove", 42 + i * 3); await page.waitForTimeout(25); most = Math.max(most, far(start, under(await seen(page), game.columns, point))); }
    const after = await seen(page);
    await fingers("touchEnd", 0);
    await page.waitForTimeout(600);
    const end = await seen(page), label = `${name} ${way}`;
    check(`${label}: el pellizco acerca`, after.rect[2] > before.rect[2] * 1.4, `${before.rect[2]} → ${after.rect[2]}`);
    check(`${label}: el lienzo no cambia de tamaño`, end.resized === 0, `${end.resized} veces`);
    check(`${label}: el lienzo va siempre con la sala`, end.off === 0, `${end.off} de ${end.frames} fotogramas`);
    check(`${label}: lo que hay entre los dedos no se mueve`, most <= SLACK, `${most.toFixed(2)} píxeles del juego`);
    await context.close();
  }
  const context = await browser.newContext({ locale: "es-ES", viewport: { width: 1280, height: 800 } }), page = await context.newPage(), point = { x: 700, y: 380 };
  await page.addInitScript((entries) => { for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, JSON.stringify(value)); }, game.fill);
  await game.open(page);
  await page.waitForTimeout(2500);
  await watch(page, game);
  await page.mouse.move(point.x, point.y);
  await page.mouse.wheel(0, -40);
  await page.waitForTimeout(500);
  const before = await seen(page), start = under(before, game.columns, point);
  for (let i = 0; i < 4; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(60); }
  await page.waitForTimeout(500);
  const after = await seen(page), moved = far(start, under(after, game.columns, point));
  check(`${name} con la rueda: acerca`, after.rect[2] > before.rect[2] * 1.4, `${before.rect[2]} → ${after.rect[2]}`);
  check(`${name} con la rueda: lo que hay bajo el puntero no se mueve`, moved <= SLACK, `${moved.toFixed(2)} píxeles del juego`);
  check(`${name} con la rueda: el lienzo no cambia de tamaño`, after.resized === 0 && after.off === 0, `${after.resized} veces, ${after.off} descuadres`);
  await context.close();
}
await browser.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} comprobaciones correctas`);
process.exit(results.every(Boolean) ? 0 : 1);
