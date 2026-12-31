// The editor of a game (`?editor`) from outside a browser: it opens one nobody sees, and gives it the orders. For `pointclick edit` and `pointclick mcp`.
import { writeFileSync } from "node:fs";

/** The address with the editor asked for. */
export function editorAddress(address) {
  const url = new URL(address); if (!url.searchParams.has("editor")) url.searchParams.set("editor", ""); return url.href;
}

/** Opens the game. `show`: with its window, to look at what is done. */
export async function openEditor(address, { show = false, size = [1600, 950] } = {}) {
  let chromium; try { ({ chromium } = await import("playwright")); } catch { throw Object.assign(new Error("It needs a browser to open the game."), { code: "no-browser", hint: "npm install playwright && npx playwright install chromium" }); }
  const browser = await chromium.launch({ headless: !show, args: ["--mute-audio", "--enable-gpu"] });
  try {
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } }), wrong = []; page.on("pageerror", (error) => wrong.push(error.message)); page.on("console", (message) => { if (message.type() === "error") wrong.push(message.text()); });
    await page.goto(editorAddress(address)); await page.waitForFunction(() => window.__editor?.observe().ok && window.__editor.observe().value.scene && !window.__editor.observe().value.saved?.opening, null, { timeout: 60_000 }).catch(() => { throw Object.assign(new Error(`There is no editor at ${address}.`), { code: "no-editor", hint: "The game has to give `studio` to its viewport (`useStudioFromUrl`) and allow `?editor`." }); });
    // The curtain of the first room, and the first frames.
    await page.waitForTimeout(1500);
    const call = (name, ...args) => page.evaluate(([name, args]) => window.__editor[name](...args), [name, args]);
    return { observe: () => call("observe"), commands: (menu) => call("commands", menu), run: (id, args) => call("run", id, args), batch: (orders) => page.evaluate((orders) => window.__editor.batch?.(orders) ?? { ok: false, error: { code: "no-batch", message: "This editor takes its orders one by one.", hint: "Give each of them with `run`." } }, orders), snapshot: () => call("snapshot"), compare: (args) => call("compare", args), errors: () => wrong.splice(0), close: () => browser.close() };
  } catch (error) { await browser.close(); throw error; }
}

/** `edit.duplicate { "id": "chair" }`: an order and what it takes. A string says what is wrong. */
export function orderOf(line) {
  const [, id, rest] = /^\s*([\w.-]+)\s*(.*)$/s.exec(line) ?? []; if (!id) return "An order is its name and, if it needs something, a JSON object: content.set { \"path\": \"…\", \"value\": 1 }";
  if (!rest.trim()) return { id, args: {} };
  try { const args = JSON.parse(rest); return typeof args === "object" && args !== null && !Array.isArray(args) ? { id, args } : "What an order takes is an object: { … }."; } catch (error) { return `What goes after "${id}" is not JSON: ${error.message}`; }
}
/** Does an order. Besides those of the editor: `observe`, `commands`, `batch { orders }` and `snapshot`, that leaves its picture in a file if it is told where. */
export async function give(editor, { id, args }) {
  if (id === "observe") return editor.observe(); if (id === "commands") return editor.commands(args.menu); if (id === "compare") return editor.compare(args); if (id === "batch") return editor.batch(args.orders);
  if (id === "snapshot") { const seen = await editor.snapshot(); if (!seen.ok || !args.file) return seen; const { png, ...where } = seen.value; writeFileSync(args.file, Buffer.from(png.split(",")[1], "base64")); return { ok: true, value: { file: args.file, ...where } }; }
  return editor.run(id, args);
}
