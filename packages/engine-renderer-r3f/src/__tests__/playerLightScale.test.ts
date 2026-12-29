import { describe, expect, it } from "vitest";
import type { PlayerLight } from "@pointclick-engine/engine-core";
import { radiusDepthFactor } from "../lighting/backgroundLights";
import { playerFillToSceneLight } from "../lighting/playerLight";

const torch = { id: "torch", kind: "spot", color: "#fff", intensity: 1, radius: 10, fill: { color: "#fff", intensity: 0.5, radius: 4, offset: [0, 2, 2] } } as PlayerLight;
const depth = { far: { z: 0, height: 4 }, near: { z: 20, height: 8 } };

describe("what travels with the player goes at their scale (radiusDepthFactor)", () => {
  it("the bounce is as far from the hand as the character measures: half, when far away", () => {
    const near = playerFillToSceneLight(torch, [0, 0, 20], null, 0, radiusDepthFactor(20, depth))!;
    const far = playerFillToSceneLight(torch, [0, 0, 0], null, 0, radiusDepthFactor(0, depth))!;
    expect(near.position[1]).toBeCloseTo(2, 6);
    expect(far.position[1]).toBeCloseTo(1, 6);
    expect(far.radius).toBe(near.radius);
  });
});
