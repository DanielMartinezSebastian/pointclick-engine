import { describe, expect, it } from "vitest";
import { faceToward, parkAllowed, pickParkSpot, shouldRepark, type FollowPark } from "../game/logic/followPark";

// joey_list_s4: allowed 96..192 × 104..168 except for the gap 96..176 × 128..144 (the last box wins).
const park: FollowPark = { spread: [32, 16], zones: [{ rect: [96, 104, 192, 168], allow: true }, { rect: [96, 128, 176, 144], allow: false }] };
const fixed = (...values: number[]) => () => values.shift() ?? 0.5;

describe("followPark", () => {
  it("the last zone that contains the point decides; outside all of them it is not allowed", () => {
    expect(parkAllowed(park.zones, 100, 110)).toBe(true);
    expect(parkAllowed(park.zones, 100, 130)).toBe(false);
    expect(parkAllowed(park.zones, 180, 130)).toBe(true);
    expect(parkAllowed(park.zones, 50, 110)).toBe(false);
    expect(parkAllowed(undefined, 50, 110)).toBe(true);
  });
  it("picks around the player and, if it falls in a forbidden zone, around the NPC itself", () => {
    expect(pickParkSpot([150, 0, 120], [180, 0, 150], park, fixed(0.75, 0.25))).toEqual([166, 0, 112]);
    // Next to the player it falls in the gap; around itself, allowed.
    expect(pickParkSpot([150, 0, 136], [180, 0, 150], park, fixed(0.5, 0.5, 0.5, 0.5))).toEqual([180, 0, 150]);
    expect(pickParkSpot([150, 0, 136], [120, 0, 136], park, fixed(0.5, 0.5, 0.5, 0.5))).toBeNull();
  });
  it("reconsiders if the player moved and, standing still, one time in four", () => {
    expect(shouldRepark([1, 0, 1], null, () => 0.9)).toBe(true);
    expect(shouldRepark([1, 0, 1], [0, 0, 1], () => 0.9)).toBe(true);
    expect(shouldRepark([1, 0, 1], [1, 0, 1], () => 0.9)).toBe(false);
    expect(shouldRepark([1, 0, 1], [1, 0, 1], () => 0.1)).toBe(true);
  });
  it("turns towards the player along the dominant axis", () => {
    expect(faceToward([0, 0, 0], [-3, 0, 1], "south")).toBe("west");
    expect(faceToward([0, 0, 0], [1, 0, -3], "south")).toBe("north");
    expect(faceToward([0, 0, 0], [0, 0, 0], "east")).toBe("east");
  });
});
