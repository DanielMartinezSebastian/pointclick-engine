import { describe, expect, it } from "vitest";
import { getSceneState, getWorldState } from "@pointclick-engine/engine-core";
import { getSceneAnimationState } from "@pointclick-engine/engine-core/advanced";
import { orphanedSpriteRequests, releaseHiddenSprites } from "../scene/spriteLogic";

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

it("un sprite que se muestra y se anima en el mismo paso conserva su animación", () => {
  const scene = getSceneState().scene;
  getSceneState().setScene("s", { ...scene, sprites: [{ id: "stairs", animation: "up", when: { flag: "climbing" }, animations: { up: { frames: [] } } }] });
  getWorldState().setFlag("climbing", true);
  getSceneAnimationState().play("stairs", "up");
  releaseHiddenSprites(new Set(["stairs"]));
  expect(getSceneAnimationState().requests.stairs!.done).toBe(false);
  getWorldState().setFlag("climbing", false);
  releaseHiddenSprites(new Set(["stairs"]));
  expect(getSceneAnimationState().requests.stairs!.done).toBe(true);
});
