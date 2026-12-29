import { describe, expect, it } from "vitest";
import { getSceneState, getWorldState } from "@pointclick-engine/engine-core";
import { getSceneAnimationState } from "@pointclick-engine/engine-core/advanced";
import { orphanedSpriteRequests, releaseHiddenSprites } from "../scene/spriteLogic";

describe("orphanedSpriteRequests", () => {
  const requests = {
    "knob-idle": { seq: 3, done: false }, // hidden by `when`
    laser: { seq: 4, done: false }, // of the previous room
    cupboard: { seq: 5, done: false }, // visible: the renderer finishes it
    door: { seq: 1, done: true },
    player: { seq: 6, done: false }, // not a scene sprite
  };
  it("takes as finished only the pending requests of known sprites that are not drawn", () => {
    expect(orphanedSpriteRequests(requests, new Set(["knob-idle", "laser", "cupboard", "door"]), new Set(["cupboard"])))
      .toEqual([["knob-idle", 3], ["laser", 4]]);
  });
  it("without hidden sprites it touches nothing", () => {
    expect(orphanedSpriteRequests(requests, new Set(["cupboard"]), new Set(["cupboard"]))).toEqual([]);
  });
});

it("a sprite that is shown and animated in the same step keeps its animation", () => {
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
