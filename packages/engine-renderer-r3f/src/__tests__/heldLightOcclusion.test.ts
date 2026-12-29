import { describe, expect, it } from "vitest";
import { bodyHidesHeldLight } from "../lighting/playerLight";

describe("the flashlight in the hand and the player's body", () => {
  it("the body only covers its halo and its flare from behind; sideways or from the front the flashlight goes before it", () => {
    const pose = (facing: "north" | "south" | "west" | "east") => ({ hand: [0, 0, 0] as [number, number, number], tip: [0, 0, 0] as [number, number, number], facing });
    expect(bodyHidesHeldLight(pose("north"))).toBe(true);
    for (const facing of ["south", "west", "east"] as const) expect(bodyHidesHeldLight(pose(facing))).toBe(false);
    expect(bodyHidesHeldLight(null)).toBe(false);
  });
});
