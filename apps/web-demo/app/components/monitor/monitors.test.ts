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
  const ENGLISH = frameChoices("en").options.map(({ label }) => label);
  for (const lang of ["es", "fr", "de", "it", "pt", "sv"]) expect([lang, frameChoices(lang).options.filter(({ label }) => ENGLISH.includes(label)).length <= 1]).toEqual([lang, true]);
});
