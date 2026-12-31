// Every line of "The Last Light" can be read on any screen: whole, inside the window, and not under a button or an answer.
import { mkdir } from "node:fs/promises";
import { chromium, devices } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000", only = process.argv[3], out = ".playwright-mcp/last-light-text";
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] });
const window_ = (width, height) => ({ viewport: { width, height } });
const SCREENS = { upright: devices["Pixel 7"], small: { ...devices["Pixel 7"], viewport: { width: 360, height: 640 } }, wide: devices["Pixel 7 landscape"], tablet: devices["iPad Mini"], desktop: window_(1280, 800), panoramic: window_(1720, 720), ultrawide: window_(2560, 1080), low: window_(1366, 600) };
/** The longest things that are said in each room, from its ends and its middle (as in the paintings), and what is seen from close by. */
const LINES = [
  ["pier", [[20, 131], [80, 131], [283, 126]], ["pier.dark", "pier.jumped"]],
  ["engine-room", [[24, 146], [182, 145], [285, 150]], ["room.dead", "room.purr"]],
  ["lantern-room", [[84, 156], [161, 149], [262, 158]], ["top.free", "top.light"]],
  ["lookout", [[160, 170]], ["look.stacks", "look.moon"]],
  ["fuse-box", [[160, 170]], ["box.shut", "box.here", "room.fuse", "room.fits", "room.fused", "hint.fuse"]],
];
const DIALOGUES = ["captain.call", "captain.only"];

/** Inside the page: what is wrong with the line that is seen now. */
const judge = () => {
  const text = document.querySelector("[class*=speech] span");
  if (!text || getComputedStyle(text).visibility === "hidden") return ["there is no line"];
  const range = document.createRange();
  range.selectNodeContents(text);
  const boxes = [...range.getClientRects()], bad = [];
  const top = Math.min(...boxes.map((b) => b.top)), bottom = Math.max(...boxes.map((b) => b.bottom)), left = Math.min(...boxes.map((b) => b.left)), right = Math.max(...boxes.map((b) => b.right));
  if (top < 0) bad.push(`${Math.round(-top)} px above`);
  if (bottom > innerHeight) bad.push(`${Math.round(bottom - innerHeight)} px below`);
  if (left < 0 || right > innerWidth) bad.push("off the sides");
  for (const other of document.querySelectorAll("main button, main nav a, .pce-controls-stick")) {
    // Those of the keyboard, over each thing, are not seen while somebody speaks.
    if (other.closest("[data-hotspot-buttons]")) continue;
    const b = other.getBoundingClientRect();
    if (b.width && boxes.some((a) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1)) bad.push(`under "${other.getAttribute("aria-label") ?? other.textContent}"`);
  }
  return bad;
};

let failed = 0;
for (const [name, device] of Object.entries(SCREENS)) {
  if (only && only !== name) continue;
  const context = await browser.newContext({ ...device, locale: "es-ES" }), page = await context.newPage(), wrong = [];
  page.on("pageerror", (e) => wrong.push(`error: ${e.message}`));
  await page.goto(`${base}/demos/last-light?test&debug=fuse`);
  await page.getByTestId("last-light-status").waitFor({ state: "attached" });
  await page.waitForTimeout(3000);
  const check = async (what) => {
    const bad = await page.evaluate(judge);
    if (!bad.length) return;
    wrong.push(`${what}: ${bad.join(", ")}`);
    await page.screenshot({ path: `${out}/${name}-${what.replace(/[^\w.]+/g, "-")}.png` });
  };
  const run = (script) => page.evaluate((script) => { window.lastLight.executeCommand({ type: "script:cancelAll" }); window.lastLight.executeCommand({ type: "dialog:dismiss" }); void window.lastLight.runScript(script, { lane: "test" }); }, script);
  for (const [room, places, keys] of LINES) {
    // Nothing of what happens on the way in.
    await run([...["room.seen", "top.seen", "awake"].map((setFlag) => ({ setFlag })), { changeScene: room }]);
    await page.waitForTimeout(2500);
    for (const place of places) {
      const position = await page.evaluate(([room, place]) => window.lastLightRooms[room].at(...place), [room, place]);
      for (const key of keys) {
        await run([{ placePlayer: position }, { wait: 1400 }, { say: key }]);
        await page.locator("[class*=speech]").waitFor({ timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(250);
        await check(`${room} ${place} ${key}`);
      }
    }
    if (room !== "engine-room") continue;
    const beside = await page.evaluate(() => window.lastLightRooms["engine-room"].at(222, 146));
    for (const id of DIALOGUES) {
      await run([{ placePlayer: beside }, { wait: 1000 }, { startDialogue: id }]);
      for (let step = 0; step < 12; step++) {
        await page.waitForTimeout(700);
        if (await page.locator("[class*=speech]:visible").count()) await check(`${id} ${step}`);
        const answers = page.getByRole("option");
        if (await answers.count()) await answers.first().click();
        else if (step > 8) break;
      }
      await page.waitForTimeout(400);
    }
  }
  failed += wrong.length ? 1 : 0;
  console.log(`${wrong.length ? "FAIL" : "PASS"} ${name}${wrong.map((w) => `\n     ${w}`).join("")}`);
  await context.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
