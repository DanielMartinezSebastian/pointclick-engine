import { expect, it } from "vitest";
import type { SpritePose } from "@pointclick-engine/engine-core";

import { posedAway, poseGone, poseShown } from "../scene/poseRelay";

const pose: SpritePose = { image: "/joe.png", rect: [0, 0, 1, 1] };

it("el dibujo de siempre sigue a la vista hasta que el de la escena está dibujado", () => {
  expect(posedAway("joe", { joe: pose })).toBe(false);
  poseShown("joe");
  expect(posedAway("joe", { joe: pose })).toBe(true);
  expect(posedAway("joe", {}), "al soltarlo espera a que el otro se haya quitado").toBe(true);
  poseGone("joe");
  expect(posedAway("joe", {})).toBe(false);
});

it("esconder sin poner otro no espera a nadie", () => {
  expect(posedAway("ana", { ana: null })).toBe(true);
});
