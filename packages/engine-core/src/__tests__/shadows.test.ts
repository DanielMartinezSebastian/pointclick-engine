import { describe, expect, it } from "vitest";
import { evaluateLight } from "../game/logic/lighting";
import {
  averageTransmission,
  castShadowOptions,
  frameToPlaneUv,
  compileShadowWalls,
  frameToReceiver,
  frameToWallReceiver,
  receiverAt,
  wallBaseRow,
  lightTransmission,
  MAX_SHADOW_OCCLUDERS,
  occluderCrossing,
  shadowCasters,
  worldToFrame,
  type ShadowOccluder,
  type ShadowView,
} from "../game/logic/shadows";
import { validateContent } from "../game/narrative/validateContent";
import type { GameSceneConfig } from "../game/runtime/types";
import type { GameVec3, SceneLight } from "../game/types";

// The camera of the adventure: orthographic at (0, 5.4, 25), tilted -0.24, 19.28 tall.
const view: ShadowView = { cameraY: 5.4, cameraZ: 25, tilt: -0.24, width: 34.28, height: 19.28, centerX: 0, floorY: -2.3, farZ: 2, nearZ: 40 };
const light = (position: GameVec3, id = "l"): SceneLight => ({ id, kind: "point", position, color: "#fff", intensity: 1, radius: 30 });

// An opaque post with a transparent window in the middle (u 0.4-0.6, v 0.4-0.6), at z 10.
const POST_Z = 10;
const postRect = (): [number, number, number, number] => {
  const top = worldToFrame([-1, 4, POST_Z], view);
  const bottom = worldToFrame([1, -2.3, POST_Z], view);
  return [top[0], top[1], bottom[0] - top[0], bottom[1] - top[1]];
};
const post = (extra: Partial<ShadowOccluder> = {}): ShadowOccluder => ({
  id: "post", z: POST_Z, rect: postRect(), strength: 1, softness: 0,
  alphaAt: ([u, v]) => (u > 0.4 && u < 0.6 && v > 0.4 && v < 0.6 ? 0 : 1), ...extra,
});

describe("geometry of the shadow (ADR-0017)", () => {
  it("frameToReceiver and worldToFrame undo each other on the floor", () => {
    const p: GameVec3 = [3, -2.3, 12];
    const back = frameToReceiver(worldToFrame(p, view), view);
    back.forEach((v, i) => expect(v).toBeCloseTo(p[i]!, 4));
  });
  it("above the far end of the floor, the receiver is the back wall", () => {
    expect(frameToReceiver([0.5, 0.05], view)[2]).toBe(view.farZ);
  });
  it("the ray only crosses the plane between the light and the receiver", () => {
    expect(occluderCrossing([0, 2, 20], [0, -2.3, 5], 10)).not.toBeNull();
    expect(occluderCrossing([0, 2, 20], [0, -2.3, 15], 10)).toBeNull();
    frameToPlaneUv([0.5, 0.5], [0.4, 0.4, 0.2, 0.2])!.forEach((v) => expect(v).toBeCloseTo(0.5));
    expect(frameToPlaneUv([0.1, 0.5], [0.4, 0.4, 0.2, 0.2])).toBeNull();
  });
});

describe("lightTransmission", () => {
  const lamp = light([0, 1, 20]);
  it("behind the post the light does not arrive; in front, it does", () => {
    expect(lightTransmission(lamp, [0, -2.3, 4], [post()], view)).toBe(0);
    expect(lightTransmission(lamp, [0, -2.3, 14], [post()], view)).toBe(1);
    expect(lightTransmission(lamp, [9, -2.3, 4], [post()], view)).toBe(1); // outside the piece
  });
  it("the light goes through the gap in the piece", () => {
    // The ray from the lamp to the receiver, in line with the middle of the window of the post.
    const center = frameToReceiver([postRect()[0] + postRect()[2] / 2, postRect()[1] + postRect()[3] / 2], { ...view, farZ: POST_Z, nearZ: POST_Z });
    const behind: GameVec3 = [lamp.position[0] + (center[0] - lamp.position[0]) * 2, lamp.position[1] + (center[1] - lamp.position[1]) * 2, lamp.position[2] + (center[2] - lamp.position[2]) * 2];
    expect(lightTransmission(lamp, behind, [post()], view)).toBe(1);
  });
  it("strength, lights and softness", () => {
    expect(lightTransmission(lamp, [0, -2.3, 4], [post({ strength: 0.6 })], view)).toBeCloseTo(0.4);
    expect(lightTransmission(lamp, [0, -2.3, 4], [post({ lights: ["otra"] })], view)).toBe(1);
    const soft = post({ softness: 0.2, alphaAt: ([u]) => (u < 0.5 ? 1 : 0) });
    const edge = lightTransmission(light([0, 1, 20]), frameToReceiver(worldToFrame([0, -2.3, 4], view), view), [soft], view);
    expect(edge).toBeGreaterThanOrEqual(0);
    expect(edge).toBeLessThanOrEqual(1);
  });
  it("partial shadow of a sprite, and evaluateLight with transmission", () => {
    const body: GameVec3[] = [[0, -2.3, 4], [9, -2.3, 4]];
    expect(averageTransmission(lamp, body, [post()], view)).toBeCloseTo(0.5);
    const ambient = { color: "#000", intensity: 0 };
    expect(evaluateLight([lamp], [0, -2, 14], ambient, () => 0).intensity).toBe(0);
    expect(evaluateLight([lamp], [0, -2, 14], ambient).intensity).toBeGreaterThan(0);
  });
});

describe("castShadow in the data", () => {
  it("default options, only with baseZ, and MAX_SHADOW_OCCLUDERS at most", () => {
    expect(castShadowOptions({ castShadow: true, baseZ: 3 })).toEqual({ strength: 0.85, softness: 0.01 });
    expect(castShadowOptions({ castShadow: true })).toBeNull();
    expect(castShadowOptions({ castShadow: { strength: 2, lights: ["a"] }, baseZ: 3 })).toEqual({ strength: 1, softness: 0.01, lights: ["a"] });
    const many = Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, depth: 0, baseZ: 3, castShadow: true as const, mask: [[0, 0], [1, 0], [1, 1]] as [number, number][] }));
    expect(shadowCasters(many)).toHaveLength(MAX_SHADOW_OCCLUDERS);
  });
  it("validation", () => {
    const scene = (planes: unknown[]): GameSceneConfig => ({
      id: "a", label: "a", background: "", playerSpawn: [0, 0, 0], ground: { minX: -1, maxX: 1, minZ: -1, maxZ: 1, y: 0 },
      walls: [], interactions: [], planes: planes as never,
    });
    const codes = (planes: unknown[]) => validateContent({ scenes: [scene(planes)], items: [] }).map((i) => `${i.code}:${i.where.split(" > ").slice(-1)[0]}`);
    expect(codes([{ id: "ok", image: "/p.png", baseZ: 3, depth: 0, castShadow: { strength: 0.7 } }])).toEqual([]);
    expect(codes([{ id: "c", image: "/p.png", depth: -0.5, drift: [0.1] as never }])).toContain("invalid-plane:drift");
    expect(codes([{ id: "c", image: "/p.png", depth: -0.5, drift: [0.1, 0] }])).not.toContain("invalid-plane:drift");
    expect(codes([{ id: "a", image: "/p.png", depth: 0, castShadow: true }])).toContain("invalid-plane:castShadow");
    expect(codes([{ id: "b", image: "/p.png", baseZ: 3, depth: 0, castShadow: { strength: 3 } }])).toContain("invalid-plane:castShadow.strength");
    const many = Array.from({ length: 5 }, (_, i) => ({ id: `p${i}`, image: "/p.png", baseZ: 3, depth: 0, castShadow: true }));
    expect(codes(many)).toContain("too-many-shadow-casters:planes");
    // Silhouette: it replaces the alpha of the image; it is enough without image or mask, and has to be a polygon in [0, 1].
    const u = [[0.2, 0.9], [0.2, 0.1], [0.8, 0.1], [0.8, 0.9], [0.7, 0.9], [0.7, 0.2], [0.3, 0.2], [0.3, 0.9]];
    expect(codes([{ id: "s", baseZ: 3, depth: 0, castShadow: { silhouette: u } }])).toEqual([]);
    expect(codes([{ id: "s", baseZ: 3, depth: 0, castShadow: { silhouette: [[0, 0], [2, 0]] } }])).toContain("invalid-plane:castShadow.silhouette");
    expect(codes([{ id: "s", baseZ: 3, depth: 0, castShadow: {} }])).toContain("invalid-plane:castShadow");
  });
  it("castShadowOptions keeps the silhouette", () => {
    const silhouette: [number, number][] = [[0, 0], [1, 0], [1, 1]];
    expect(castShadowOptions({ castShadow: { silhouette }, baseZ: 3 })).toEqual({ strength: 0.85, softness: 0.01, silhouette });
  });
});

describe("receiving walls", () => {
  const near = (a: readonly number[], b: readonly number[], digits = 6) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i]!, digits));
  // A wall on the right: its foot goes up diagonally towards the back; the mask is the trapezium above it.
  const [wall] = compileShadowWalls([{
    id: "right",
    mask: [[0.6, 0.1], [1, 0.05], [1, 0.9], [0.6, 0.5]],
    base: [[1, 0.9], [0.6, 0.5]], // out of order on purpose
  }]);

  it("the foot line is sorted by x and interpolated; beyond its ends it is flat", () => {
    expect(wall!.base[0]).toEqual([0.6, 0.5]);
    expect(wallBaseRow(wall!.base, 0.8)).toBeCloseTo(0.7);
    expect(wallBaseRow(wall!.base, 0.2)).toBeCloseTo(0.5);
    expect(wallBaseRow(wall!.base, 1.2)).toBeCloseTo(0.9);
    expect(wallBaseRow([], 0.5)).toBe(1);
  });

  it("a pixel of the wall is a point straight above its foot: the same x and z as the foot, and back to the same pixel", () => {
    const frame: [number, number] = [0.8, 0.3]; // above the foot (row 0.7)
    const foot = frameToReceiver([0.8, 0.7], view);
    const point = frameToWallReceiver(frame, wall!, view);
    near([point[0], point[2]], [foot[0], foot[2]]);
    expect(point[1]).toBeGreaterThan(foot[1]);
    near(worldToFrame(point, view), frame);
  });

  it("below the foot it is floor; without a wall, the usual floor", () => {
    const below: [number, number] = [0.8, 0.85];
    near(frameToWallReceiver(below, wall!, view), frameToReceiver(below, view));
    near(receiverAt([0.3, 0.3], [wall!], view), frameToReceiver([0.3, 0.3], view)); // outside the mask
    near(receiverAt([0.8, 0.3], [wall!], view), frameToWallReceiver([0.8, 0.3], wall!, view));
    near(receiverAt([0.8, 0.3], [], view), frameToReceiver([0.8, 0.3], view));
  });

  it("the back wall is a wall with a level foot line on the row of farZ", () => {
    const farRow = worldToFrame([0, view.floorY, view.farZ], view)[1];
    const [back] = compileShadowWalls([{ id: "back", mask: [[0, 0], [1, 0], [1, farRow], [0, farRow]], base: [[0, farRow], [1, farRow]] }]);
    for (const frame of [[0.2, 0.1], [0.7, farRow - 0.05]] as [number, number][]) {
      near(frameToWallReceiver(frame, back!, view), frameToReceiver(frame, view));
    }
  });

  it("validateContent warns about a degenerate polygon and a foot outside the mask, and rejects a malformed one", () => {
    const scene = (shadowWalls: unknown): GameSceneConfig => ({
      ...({ id: "s", label: "s", background: "/b.png", playerSpawn: [0, 0, 0], ground: { minX: -1, maxX: 1, minZ: 0, maxZ: 10, y: 0 }, walls: [], interactions: [] } as unknown as GameSceneConfig),
      lighting: { ambient: { color: "#fff", intensity: 0.3 }, shadowWalls: shadowWalls as never },
    });
    const run = (walls: unknown) => validateContent({ scenes: [scene(walls)] }).filter((i) => /shadow-wall/.test(i.code));
    expect(run([{ id: "ok", mask: [[0, 0], [1, 0], [1, 1]], base: [[0, 1], [1, 1]] }])).toEqual([]);
    expect(run([{ id: "flat", mask: [[0, 0], [0.5, 0], [1, 0]], base: [[0, 0], [1, 0]] }]).map((i) => i.code)).toContain("degenerate-shadow-wall");
    expect(run([{ id: "off", mask: [[0, 0], [0.2, 0], [0.2, 1]], base: [[0.5, 1], [0.9, 1]] }]).map((i) => i.code)).toContain("shadow-wall-base-outside");
    expect(run([{ id: "bad", mask: [[0, 0]], base: [[0, 0]] }]).map((i) => i.code)).toContain("invalid-shadow-wall");
  });
});
