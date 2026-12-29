import { existsSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { monitorStyle, forWindow, frameChoices, frameOf, MONITORS, SCENE, SIMPLE, type Monitor } from "./monitors";

it("cada monitor tiene su dibujo y la pantalla dentro de él", () => {
  for (const [id, monitor] of Object.entries(MONITORS as Record<string, Monitor>)) for (const { image, size = SCENE, screen: [x, y, w, h] } of [monitor, ...(monitor.wide ? [monitor.wide] : [])]) {
    expect([id, existsSync(path.join(process.cwd(), "public", image)), x > 0 && y > 0 && x + w < size[0] && y + h < size[1]]).toEqual([id, true, true]);
  }
});

it("los dos juegos llenan la pantalla de cada monitor, salvo un cinco por ciento", () => {
  const GAMES = [320 / (202 * 1.2), 320 / (192 * 1.2)];
  for (const [id, { screen: [, , w, h] }] of Object.entries(MONITORS)) for (const game of GAMES) expect([id, Math.min(w / h / game, game / (w / h)) > 0.945]).toEqual([id, true]);
});

it("en una ventana muy ancha entra el dibujo con más habitación, si lo hay", () => {
  const temple: Monitor = MONITORS["queen-temple-pixel"], plain: Monitor = MONITORS["day-pixel"];
  expect([forWindow(temple, 16 / 9).image === temple.image, forWindow(temple, 21 / 9).image === temple.wide!.image, forWindow(plain, 32 / 9) === plain]).toEqual([true, true, true]);
});

it("stepping back shows more of the room, down to the whole drawing", () => {
  const unit = (distance: number) => String((monitorStyle(MONITORS["day-pixel"], { distance }) as Record<string, string>)["--unit"]), [, , w, h] = MONITORS["day-pixel"].screen;
  expect(unit(0)).toBe(`min(100vw / ${w + 120}, 100dvh / ${h + 110})`);
  expect(unit(1)).toBe(`min(100vw / ${SCENE[0]}, 100dvh / ${SCENE[1]})`);
});

it("un marco guardado que ya no existe vuelve al sencillo", () => {
  expect([frameOf("night-pixel"), frameOf("otro"), frameOf(undefined)]).toEqual(["night-pixel", SIMPLE, SIMPLE]);
});

it("los marcos tienen nombre en todos los idiomas de los juegos", () => {
  for (const game of ["bass", "queen"] as const) {
    const ENGLISH = frameChoices("en", game).options.map(({ label }) => label);
    for (const lang of ["es", "fr", "de", "it", "pt", "sv"]) expect([lang, frameChoices(lang, game).options.filter(({ label }) => ENGLISH.includes(label)).length <= 1]).toEqual([lang, true]);
  }
});

it("cada juego ofrece los marcos generales y los suyos, y el elegido aunque sea del otro", () => {
  const ids = (...args: Parameters<typeof frameChoices>) => frameChoices(...args).options.map(({ id }) => id);
  expect(ids("es", "queen")).toContain("queen-temple-pixel");
  expect(ids("es", "queen")).not.toContain("bass-foundry-real");
  expect(ids("es", "queen", "bass-foundry-real")).toContain("bass-foundry-real");
});
