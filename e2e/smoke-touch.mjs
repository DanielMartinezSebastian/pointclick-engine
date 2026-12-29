// With the fingers: taps that land next to the thing, long presses that tremble. In the default viewport, without setting anything up, and in a game
// with zones of its own (Queen). Use: node e2e/smoke-touch.mjs [base]
import { readFileSync } from "node:fs";
import { chromium, devices } from "playwright";

const BASE = process.argv[2] ?? "http://localhost:3000";
/** How far the finger strays from the edge of the thing, and how much it trembles while pressing (CSS px). */
const BESIDE = 11, SHAKE = 8;
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] });
let failed = 0, total = 0;
const check = (name, ok, detail = "") => { total++; if (!ok) failed++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`); };
/** A phone page with one finger: `tap` and `hold`, with real touch events. */
async function phone(name) {
  const context = await browser.newContext({ ...devices[name], locale: "es-ES" }), page = await context.newPage(), cdp = await context.newCDPSession(page);
  const touch = (type, x, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y, id: 1 }] });
  return {
    context, page,
    tap: async (x, y) => { await touch("touchStart", x, y); await page.waitForTimeout(80); await touch("touchEnd"); },
    /** `during` looks at what has happened with the finger still down. */
    hold: async (x, y, during) => { await touch("touchStart", x, y); for (let i = 0; i < 9; i++) { await page.waitForTimeout(70); await touch("touchMove", x + Math.sin(i) * SHAKE, y + Math.cos(i * 2) * SHAKE); } const seen = await during(); await touch("touchEnd"); return seen; },
  };
}
try {
  // The minimal example: the sign measures 118x275 px of the background.
  const { context, page, tap } = await phone("Pixel 7 landscape"), status = () => page.getByTestId("minimal-status").textContent();
  await page.goto(`${BASE}/example-minimal?test=fast`);
  await page.waitForFunction(() => document.querySelector("[data-curtain]")?.style.opacity === "0", null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  const { height, width } = page.viewportSize(), px = height / 1080, left = width / 2 + (1118 - 960) * px, middle = 430 * px;
  await tap(left - 60, middle);
  await page.waitForTimeout(700);
  check("tocar lejos del cartel no es tocarlo", /sin ver/.test(await status()), await status());
  await tap(left - BESIDE, middle);
  await page.waitForFunction(() => /cartel: visto/.test(document.querySelector("[data-testid=minimal-status]")?.textContent ?? ""), null, { timeout: 8000 }).catch(() => {});
  check("tocar al lado, sí, sin configurar nada", /cartel: visto/.test(await status()), await status());
  await context.close();

  for (const device of ["Pixel 7", "iPad Mini landscape"]) {
    const { context: other, page: queen, hold } = await phone(device);
    // A clock rounded to 50 ms: Safari's rounds, and the long press must not depend on it.
    await queen.addInitScript(() => { const now = performance.now.bind(performance); performance.now = () => Math.ceil(now() / 50) * 50; });
    await queen.addInitScript((saved) => localStorage.setItem("pointclick-queen:v1:auto", JSON.stringify({ version: 1, saved, name: "", place: "Jungle", savedAt: 1, playedMs: 1 })), JSON.parse(readFileSync("apps/web-demo/demo-content/queen/jungle.json", "utf8")));
    await queen.goto(`${BASE}/demos/queen?test`);
    await queen.getByTestId("queen-continue").click();
    const free = () => queen.waitForFunction(() => window.queen?.free(), null, { timeout: 30000 });
    await free();
    await queen.waitForTimeout(1500);
    // A point next to something that can be touched, with nothing underneath.
    const target = await queen.evaluate(() => {
      const d = window.queen, box = document.querySelector("[data-testid=queen-room]").getBoundingClientRect(), [columns, rows] = d.view().room.size, kx = box.width / columns, ky = box.height / rows;
      const order = d.do; window.did = [];
      d.do = (...a) => { window.did.push(a); return order.apply(d, a); };
      // What is forgiven depends on its size: halfway through that margin.
      const beside = (length) => Math.min(24, (72 - length) / 2) / 2, all = d.touchable(); window.sizes = all.map(([n, x0, y0, x1, y1]) => [n, Math.round((x1 - x0) * kx), Math.round((y1 - y0) * ky)]);
      for (const o of all) {
       const [n, x0, y0, x1, y1] = [o[0], o[1] * kx, o[2] * ky, o[3] * kx, o[4] * ky], dx = beside(x1 - x0), dy = beside(y1 - y0);
       for (const [x, y] of [...(dx > 2 ? [[x0 - dx, (y0 + y1) / 2], [x1 + dx, (y0 + y1) / 2]] : []), ...(dy > 2 ? [[(x0 + x1) / 2, y0 - dy], [(x0 + x1) / 2, y1 + dy]] : [])]) {
        const at = [box.left + x, box.top + y];
        if (!d.under(x / kx, y / ky) && document.elementFromPoint(...at)?.dataset.testid === "queen-room") return { n, verb: d.defaultVerb(n), at };
       }
      }
      // Everything is big: at the middle of the first one, as the tremble counts too.
      const [n, x0, y0, x1, y1] = all.find(([m, a, t, b, u]) => { const at = [box.left + ((a + b) / 2) * kx, box.top + ((t + u) / 2) * ky]; return d.under((a + b) / 2, (t + u) / 2) === m && document.elementFromPoint(...at)?.dataset.testid === "queen-room"; }) ?? [];
      return n ? { n, verb: d.defaultVerb(n), at: [box.left + ((x0 + x1) / 2) * kx, box.top + ((y0 + y1) / 2) * ky] } : null;
    });
    if (!target) { check(`${device}: hay algo pequeño que tocar`, false, JSON.stringify(await queen.evaluate(() => window.sizes))); continue; }
    const did = await hold(...target.at, () => queen.evaluate(() => window.did));
    check(`${device}: mantener el dedo, temblando, es el botón derecho`, did.length === 1 && did[0][0] === target.verb, JSON.stringify(did));
    await other.close();
  }
} catch (error) { check("terminó sin excepción", false, error.message.slice(0, 300)); } finally { await browser.close(); }
console.log(`\n${total - failed}/${total} comprobaciones correctas`);
process.exit(failed ? 1 : 0);
