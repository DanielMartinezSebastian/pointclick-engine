// Mist Post, the second template: created with the packed packages and played to the end in the browser, on a computer in English and on a phone held
// upright in Spanish. Use: npm run smoke:mist-post (it needs the network). With `SHOTS=folder`, it leaves captures. With an address, it plays that one.
import assert from "node:assert/strict";
import path from "node:path";
import { chromium } from "playwright";
import { createdGame } from "./created-game.mjs";

const game = process.argv[2] ? { url: process.argv[2], close: () => {} } : await createdGame("--template mist-post");
const browser = await chromium.launch({ args: ["--mute-audio", "--use-angle=d3d11", "--enable-gpu"] });

async function play(name, options, language) {
  const context = await browser.newContext(options), page = await context.newPage(), errors = [], T = (en, es) => (language === "es" ? es : en);
  page.setDefaultTimeout(30000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => { if (r.status() >= 400 && !r.url().endsWith("favicon.ico")) errors.push(`${r.status()} ${r.url()}`); });
  let shots = 0;
  const shot = async (what) => { if (process.env.SHOTS) await page.screenshot({ path: path.join(process.env.SHOTS, `${name}-${String(shots++).padStart(2, "0")}-${what}.png`) }); };
  const button = (label) => page.getByRole("button", { name: label, exact: true });
  const thing = (label) => page.locator("[data-hotspot]").and(button(label)), item = (label) => page.locator(".inventory").and(page.locator("ul")).getByRole("button", { name: label, exact: true });
  const hears = (text) => page.waitForFunction((t) => document.querySelector("[aria-live]")?.textContent?.includes(t), text);
  const quiet = () => page.waitForFunction(() => document.querySelector("[aria-live]")?.textContent === "" && !document.querySelector("[data-hotspot]")?.disabled);
  // With the eight verbs, the verb goes first; without them, it is asked for afterwards.
  const act = async (label, verb) => {
    if (verb && language === "es") { await page.getByRole("toolbar").getByRole("button", { name: verb }).click(); return act(label); }
    await thing(label).focus(); await page.keyboard.press("Enter"); if (verb) await page.getByRole("menuitem", { name: verb }).click();
  };
  const useOn = async (what, on, says) => { await item(what).click(); await act(on); await hears(says); await shot(says.slice(0, 8).replace(/\W/g, "")); await quiet(); };
  const go = async (door, there) => { await act(door); await thing(there).waitFor({ state: "attached" }); await page.waitForFunction(() => document.querySelector("[data-curtain]")?.style.opacity === "0"); };
  const answer = async (text) => { await page.getByText(text).last().click(); };
  const USE = T("Use", "Usar"), TALK = T("Talk", "Hablar"), DRAIN = T("Drain", "Rejilla"), WORKSHOP = T("Workshop", "Taller"), LANTERN = T("Signal lantern", "Linterna de señales");

  await page.goto(game.url);
  if (language === "es") {
    // On the phone, with the eight verbs.
    await button("Ajustes").click();
    await button("Ocho, siempre a la vista").click();
    await page.keyboard.press("Escape");
  }
  await button(T("New game", "Partida nueva")).click();
  await hears(T("First day", "Primer día"));
  // The first line is for whoever can see the room.
  const said = Date.now();
  await page.waitForFunction(() => document.querySelector("[data-curtain]")?.style.opacity === "0");
  assert.ok(Date.now() - said < 800, `the curtain opens ${Date.now() - said} ms after the first line`);
  await page.waitForTimeout(500);
  await shot("start");
  await quiet();
  await act(T("Hook", "Gancho"), T("Use", "Coger"));
  await hears(T("rule number one", "Primera regla"));
  await quiet();
  await go(WORKSHOP, "Miro");
  await act(T("Workbench", "Banco de trabajo"), USE);
  await hears(T("belongs to Miro", "Es de Miro"));
  await quiet();
  await act("Miro", TALK);
  await answer(T("Why is the signal", "¿Por qué está apagada"));
  await answer(T("Where is the key", "¿Dónde está la llave"));
  await shot("miro");
  await answer(T("How can I get", "¿Cómo la saco"));
  await answer(T("I will leave you", "Te dejo trabajar"));
  await quiet();
  await act(T("Workbench", "Banco de trabajo"), USE);
  await hears(T("Thank you, Miro", "Gracias, Miro"));
  await quiet();
  // An item on another: a pair that makes no sense, and the one that does.
  await item(T("Letter", "Carta")).click();
  await item(T("Magnet", "Imán")).click();
  await hears(T("do not go together", "no pegan"));
  await quiet();
  await item(T("Cord", "Cordel")).click();
  await item(T("Magnet", "Imán")).click();
  await hears(T("double knot", "Doble nudo"));
  await quiet();
  // Leaving and going on: the game has saved itself.
  await page.reload();
  await button(T("Continue", "Continuar")).click();
  await thing(T("Courtyard", "Patio")).waitFor({ state: "attached" });
  await quiet();
  await go(T("Courtyard", "Patio"), DRAIN);
  await useOn(T("Magnet on a cord", "Imán con cordel"), DRAIN, T("Got it", "La tengo"));
  await go(WORKSHOP, "Miro");
  await useOn(T("Key", "Llave"), T("Locker", "Armario"), T("It fits", "Encaja"));
  await act(T("Locker", "Armario"), USE);
  await hears(T("oil can", "aceitera"));
  await quiet();
  await go(T("Terrace", "Terraza"), "Sila");
  await act("Sila", TALK);
  await hears(T("Quiet evening", "Tarde tranquila"));
  await shot("sila");
  await answer(T("I will be back", "Ahora vuelvo"));
  await quiet();
  await useOn(T("Oil can", "Aceitera"), LANTERN, T("no longer squeaks", "Ya no chirría"));
  await useOn(T("Crank", "Manivela"), LANTERN, T("Good evening", "Buenas noches"));
  await item(T("Letter", "Carta")).click();
  await act(T("Dispatch box", "Buzón de despacho"));
  await hears(T("They have answered", "Han contestado"));
  await shot("answer");
  await button("OK").waitFor();
  await shot("end");
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`PASS ${name}: played to the end, and taken up again after closing it`);
}

try {
  await play("computer", { viewport: { width: 1280, height: 720 }, locale: "en-GB" }, "en");
  await play("phone", { viewport: { width: 390, height: 844 }, locale: "es-ES", hasTouch: true, isMobile: true }, "es");
} finally {
  await browser.close();
  await game.close();
}
