import { expect, it } from "vitest";
import type { SpritePose } from "@pointclick-engine/engine-core";

import { posedAway, poseGone, poseShown } from "../scene/poseRelay";

const pose: SpritePose = { image: "/joe.png", rect: [0, 0, 1, 1] };

it("the usual drawing stays in sight until that of the scene is drawn", () => {
  expect(posedAway("joe", { joe: pose })).toBe(false);
  poseShown("joe");
  expect(posedAway("joe", { joe: pose })).toBe(true);
  expect(posedAway("joe", {}), "on letting go it waits for the other to be removed").toBe(true);
  poseGone("joe");
  expect(posedAway("joe", {})).toBe(false);
});

it("hiding without putting another waits for nobody", () => {
  expect(posedAway("ana", { ana: null })).toBe(true);
});
