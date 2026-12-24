import { describe, expect, it } from "vitest";
import { orphanedSpriteRequests } from "../scene/spriteLogic";

describe("orphanedSpriteRequests", () => {
  const requests = {
    "knob-idle": { seq: 3, done: false }, // oculto por `when`
    laser: { seq: 4, done: false }, // de la sala anterior
    cupboard: { seq: 5, done: false }, // visible: lo termina el renderer
    door: { seq: 1, done: true },
    player: { seq: 6, done: false }, // no es un sprite de escena
  };
  it("da por terminadas solo las peticiones pendientes de sprites conocidos que no se dibujan", () => {
    expect(orphanedSpriteRequests(requests, new Set(["knob-idle", "laser", "cupboard", "door"]), new Set(["cupboard"])))
      .toEqual([["knob-idle", 3], ["laser", 4]]);
  });
  it("sin sprites ocultos no toca nada", () => {
    expect(orphanedSpriteRequests(requests, new Set(["cupboard"]), new Set(["cupboard"]))).toEqual([]);
  });
});
