import { existsSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { frameChoices, frameOf, MONITORS, SCENE, SIMPLE } from "./monitors";

it("cada monitor tiene su dibujo y la pantalla dentro de él", () => {
  for (const [id, { image, screen: [x, y, w, h] }] of Object.entries(MONITORS)) {
    expect([id, existsSync(path.join(process.cwd(), "public", image)), x > 0 && y > 0 && x + w < SCENE[0] && y + h < SCENE[1]]).toEqual([id, true, true]);
  }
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
