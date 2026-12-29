import { describe, it, expect } from "vitest";
import {
  PLAYER_BOUND_MARGIN,
  computePlayableBounds,
  maxVisibleGroundZ,
  resolvePlayerResetPosition,
  resolvePlayerResetReason,
} from "../hooks/playerPlacement";

describe("resolvePlayerResetReason", () => {
  it("first reset: first mounting", () => {
    expect(resolvePlayerResetReason(null, "a", 0)).toBe("initial-mount");
  });
  it("another scene: change of scene; another respawnSignal in the same one: respawn", () => {
    expect(resolvePlayerResetReason({ sceneId: "a", respawnSignal: 0 }, "b", 0)).toBe("scene-change");
    expect(resolvePlayerResetReason({ sceneId: "a", respawnSignal: 0 }, "a", 1)).toBe("respawn");
  });
  it("the effect runs again without changes (Suspense hides and shows the runtime): it does not place them again", () => {
    // The first bubble suspends (drei's <Text> loads the font) and, when the tree showed again, the effect ran once more and sent the player back to
    // the spawn.
    expect(resolvePlayerResetReason({ sceneId: "a", respawnSignal: 0 }, "a", 0)).toBeNull();
  });
});

describe("resolvePlayerResetPosition", () => {
  const spawn: [number, number, number] = [0, -1.1, 13.44];

  it("on changing scene it uses where setScene left them (spawnPosition of the exit)", () => {
    expect(resolvePlayerResetPosition("scene-change", spawn, [-9, -1.1, 18])).toEqual([-9, -1.1, 18]);
  });
  it("on changing scene without a position it uses the playerSpawn", () => {
    expect(resolvePlayerResetPosition("scene-change", spawn, null)).toEqual(spawn);
  });
  it("respawn and first mounting use the playerSpawn", () => {
    expect(resolvePlayerResetPosition("respawn", spawn, [-9, -1.1, 18])).toEqual(spawn);
    expect(resolvePlayerResetPosition("initial-mount", spawn, [-9, -1.1, 18])).toEqual([-9, -1.1, 18]);
    expect(resolvePlayerResetPosition("initial-mount", spawn, null)).toEqual(spawn);
  });
});

describe("computePlayableBounds", () => {
  it("lets them go beyond z = 23.8 when the floor and the view allow it", () => {
    const bounds = computePlayableBounds({ minX: -12, maxX: 17, minZ: -3.5, maxZ: 26, y: -3.25 });
    expect(bounds.maxZ).toBeCloseTo(26 - PLAYER_BOUND_MARGIN);
    expect(bounds.maxZ).toBeGreaterThan(23.8);
  });
  it("with a floor that leaves the view it stops at the lower edge", () => {
    const bounds = computePlayableBounds({ minX: -17, maxX: 16.8, minZ: -7.6, maxZ: 69.7, y: -2.05 });
    expect(bounds.maxZ).toBeCloseTo(maxVisibleGroundZ(-2.05));
    expect(bounds.maxZ).toBeGreaterThan(30);
    expect(bounds.maxZ).toBeLessThan(69.7 - PLAYER_BOUND_MARGIN);
  });
  it("applies the margin in x and at the back", () => {
    const bounds = computePlayableBounds({ minX: -5, maxX: 5, minZ: -5, maxZ: 5, y: 0 });
    expect(bounds).toEqual({ minX: -3.45, maxX: 3.45, minZ: -3.45, maxZ: 3.45 });
  });
});
