import { describe, expect, it } from "vitest";
import { bodyHidesHeldLight } from "../lighting/playerLight";

describe("la linterna en la mano y el cuerpo del jugador", () => {
  it("el cuerpo solo tapa su halo y su destello de espaldas; de lado o de frente la linterna va delante", () => {
    const pose = (facing: "north" | "south" | "west" | "east") => ({ hand: [0, 0, 0] as [number, number, number], tip: [0, 0, 0] as [number, number, number], facing });
    expect(bodyHidesHeldLight(pose("north"))).toBe(true);
    for (const facing of ["south", "west", "east"] as const) expect(bodyHidesHeldLight(pose(facing))).toBe(false);
    expect(bodyHidesHeldLight(null)).toBe(false);
  });
});
