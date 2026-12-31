// An agent on the page: `?agent` gives it `window.__pointclick`, and with it The Last Light is played to the end, from its walkthrough. Without it, there is nothing.
// Use: npm run smoke:agent -- http://localhost:3000
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:3000", WALK = JSON.parse(readFileSync("apps/web-demo/demo-content/last-light/walkthrough.json", "utf8"));
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] }), errors = [], pass = (text) => console.log(`PASS  ${text}`);
const start = async (query) => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, locale: "es-ES" });
  page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 300)); });
  await page.goto(`${base}/demos/last-light?debug=awake${query}`); await page.getByTestId("last-light-status").waitFor({ state: "attached" }); await page.waitForTimeout(3000); return page;
};
try {
  const plain = await start(""); assert.equal(await plain.evaluate(() => typeof window.__pointclick), "undefined"); pass("whoever plays has nothing of it");
  assert((await plain.locator("[data-hotspot]").count()) > 0); pass("each thing has its button, for whoever plays without a mouse"); await plain.close();

  const page = await start("&agent&seed=7"); await page.waitForFunction(() => window.__pointclick);
  const ask = (name, ...args) => page.evaluate(([name, args]) => window.__pointclick[name](...args), [name, args]);
  const seen = await ask("observe"); assert(seen.ok && seen.value.things.length > 0 && !("flags" in seen.value), JSON.stringify(seen)); pass(`it looks: ${seen.value.scene.name}, ${seen.value.things.map(({ name }) => name).join(", ")}`);
  const wrong = await ask("act", { do: "interact", verb: "use", on: "moon" }); assert(!wrong.ok && wrong.error.code === "not-now" && wrong.error.hint); pass("what cannot be done says what can");
  let said = 0; const events = [];
  for (const [i, action] of WALK.entries()) { const done = await ask("act", action); assert(done.ok, `step ${i + 1} ${JSON.stringify(action)}: ${JSON.stringify(done.error)}`); said += done.value.said.length; events.push(...done.value.events); }
  assert(said > 15, `${said} lines`); pass(`it plays to the end: ${WALK.length} orders, ${said} lines`);
  assert(events.length > 0); pass("it is told about the end"); await page.close();
  assert.deepEqual(errors, []); pass("no errors on the page");
} finally { await browser.close(); if (errors.length) console.log(errors); }
