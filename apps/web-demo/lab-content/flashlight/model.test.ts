import { describe, expect, it } from "vitest";
import { facingToDirection } from "@pointclick-engine/engine-core/advanced";
import { aperture, coverage, fadeVisibility, flareStrength, frameVisibility, ghosts, handPose, textureAlpha, transmission } from "./model";
import { DEPTH, SPOTS } from "./scene";

describe("flashlight and optical visibility", () => {
  it.each(["north", "south", "west", "east"] as const)("the tip comes out of the hand and points %s", (facing) => {
    const pose = handPose(SPOTS.center, facing, DEPTH);
    expect(pose.axis).toEqual(facingToDirection(facing));
    for (let i = 0; i < 3; i++) expect(pose.tip[i] - pose.hand[i]).toBeCloseTo(pose.axis[i] * pose.scale * 0.55);
    expect(pose.order > SPOTS.center[2]).toBe(facing !== "north");
  });
  it("scales the object and the offset with the depth", () => {
    const near = handPose(SPOTS.front, "east", DEPTH), far = handPose(SPOTS.far, "east", DEPTH);
    expect(near.scale).toBeGreaterThan(far.scale);
    expect((near.tip[0] - near.hand[0]) / (far.tip[0] - far.hand[0])).toBeCloseTo(near.scale / far.scale);
  });
  it("an alpha gap lets light through and an opaque silhouette blocks it, with UV inverted in y", () => {
    const rgba = new Uint8Array(16); rgba[3] = 255; rgba[15] = 128;
    expect(textureAlpha(rgba, 2, 2, 0.1, 0.9)).toBe(1);
    expect(textureAlpha(rgba, 2, 2, 0.9, 0.9)).toBe(0);
    expect(textureAlpha(rgba, 2, 2, 0.9, 0.1)).toBeCloseTo(128 / 255);
    expect(textureAlpha(rgba, 2, 2, -0.1, 1)).toBe(0);
    expect(transmission([0, 0])).toBe(1); expect(transmission([0, 1])).toBe(0);
    expect(transmission([0.5, 0.5])).toBe(0.25);
  });
  it("averages the disc, not only the centre; the change over time is gradual and does not depend on the fps", () => {
    expect(coverage([0, 0, 1, 1])).toBe(0.5);
    const half = fadeVisibility(1, 0, 0.05);
    expect(half).toBeGreaterThan(0); expect(half).toBeLessThan(1);
    expect(fadeVisibility(half, 0, 0.05)).toBeCloseTo(fadeVisibility(1, 0, 0.1));
    expect(fadeVisibility(0.5, 1, 0)).toBe(0.5);
  });
  it("low neither samples nor draws a flare; a cone away from the camera does not either", () => {
    expect(aperture("low")).toHaveLength(0);
    expect(aperture("medium")).toHaveLength(9);
    expect(flareStrength("low", true, 1)).toBe(0);
    expect(flareStrength("medium", false, 1)).toBe(0);
    expect(flareStrength("high", true, 1, -1)).toBe(0);
    expect(flareStrength("high", true, 1)).toBeGreaterThan(flareStrength("medium", true, 1));
  });
  it("draws no sources outside the frame or the frustum, and places ghosts on the optical axis", () => {
    expect(frameVisibility([0.5, 0.5], 0)).toBe(1);
    expect(frameVisibility([-0.1, 0.5], 0)).toBe(0);
    expect(frameVisibility([0.5, 0.5], 2)).toBe(0);
    expect(ghosts([0.2, 0.3])[0]).toEqual([0.2, 0.3]);
    expect(ghosts([0.2, 0.3])[3][0]).toBeGreaterThan(0.5);
  });
});
