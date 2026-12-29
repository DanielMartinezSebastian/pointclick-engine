import { afterEach, describe, expect, it } from "vitest";
import type { SceneLighting, ScenePlane } from "@pointclick-engine/engine-core";

import { projectLight } from "../lighting/backgroundLights";
import { collectLights } from "../lighting/playerLight";
import { spriteTintAt } from "../lighting/spriteTint";
import { CAMERA_POSITION, WORLD_VIEW_HEIGHT } from "../scene/cameraConstants";
import { CAMERA_UP, planePointToWorld, sceneEmittedLights } from "../scene/cameraFollow";
import { advanceLivingTime, getLivingTime, MAX_LIVING_STEP_MS, resetLivingTime } from "../scene/livingClock";
import { createFlowMap } from "../scene/PlaneGlyphs";

const ctx = { flags: {}, inventory: [], placedItems: [], sceneId: "s", visitedSceneIds: [] };
const ground = { minX: -17, maxX: 17, minZ: -2, maxZ: 40, y: -2.5 };
const river: ScenePlane = {
  id: "river", depth: -0.5, baseZ: 1,
  living: {
    glyphs: { path: { points: [[0.4, 0.3], [0.6, 0.6]] }, speed: 0.05, spacing: 0.02 },
    emit: { count: 3, color: "#ff9040", intensity: 0.6, radius: 6 },
  },
};

describe("clock of the living layers", () => {
  afterEach(() => resetLivingTime());
  it("moves with the clock, stops without activity and does not jump more than 100 ms", () => {
    advanceLivingTime(1000, true);
    advanceLivingTime(1016, true);
    expect(getLivingTime()).toBe(16);
    advanceLivingTime(1500, false); // hidden tab or reduced motion
    expect(getLivingTime()).toBe(16);
    advanceLivingTime(5000, true); // back after a long pause
    expect(getLivingTime()).toBe(16 + MAX_LIVING_STEP_MS);
  });
});

describe("planePointToWorld", () => {
  const front = { cameraPosition: CAMERA_POSITION, cameraUp: CAMERA_UP, planeCenterX: 0 };
  it("a point of the plane, taken to the world, is projected back on that point of the background", () => {
    const p = planePointToWorld(river, [0.25, 0.3], ground, [0, 0]);
    const light = projectLight({ id: "l", kind: "point", position: p, color: "#fff", intensity: 1, radius: 1 }, front);
    const width = WORLD_VIEW_HEIGHT * 16 / 9;
    expect(light.x).toBeCloseTo((0.25 - 0.5) * width);
    expect(light.y).toBeCloseTo((0.5 - 0.3) * WORLD_VIEW_HEIGHT);
  });
  it("with rect, the point is in coordinates of the image placed in the frame", () => {
    const placed: ScenePlane = { ...river, rect: [0, -0.15, 1, 1] };
    const a = planePointToWorld(placed, [0.25, 0.45], ground, [0, 0]);
    const b = planePointToWorld(river, [0.25, 0.3], ground, [0, 0]);
    expect(a[0]).toBeCloseTo(b[0]);
    expect(a[1]).toBeCloseTo(b[1]);
    expect(a[2]).toBeCloseTo(b[2]);
  });
  it("falls at the depth of the plane (baseZ, or the back of the floor) and follows its parallax", () => {
    expect(planePointToWorld(river, [0.5, 0.5], ground, [0, 0])[2]).toBeCloseTo(1);
    expect(planePointToWorld({ id: "p", depth: 0 }, [0.5, 0.5], ground, [0, 0])[2]).toBeCloseTo(-2);
    const still = planePointToWorld(river, [0.5, 0.5], ground, [0, 0]);
    const moved = planePointToWorld(river, [0.5, 0.5], ground, [2, 0]);
    expect(moved[0] - still[0]).toBeCloseTo(1); // depth -0.5: half of what the camera moves
  });
});

describe("emitted lights in collectLights", () => {
  const lighting: SceneLighting = {
    ambient: { color: "#000000", intensity: 0 },
    lights: [1, 2, 3].map((i) => ({ id: `l${i}`, kind: "point" as const, position: [0, 0, 0] as [number, number, number], color: "#fff", intensity: 1, radius: 1 })),
  };
  const player = { id: "torch", kind: "point" as const, position: [0, 0, 0] as [number, number, number], color: "#fff", intensity: 1, radius: 1 };

  it("without living planes, collectLights is the usual one", () => {
    expect(sceneEmittedLights({ planes: [{ id: "p", depth: 0 }], ground }, ctx, 0, [0, 0])).toEqual([]);
    expect(collectLights(lighting, ctx, "high", null, 0, []).map((l) => l.id)).toEqual(["l1", "l2", "l3"]);
  });
  it("they go after the player's and before those of the scene, and count towards the limit", () => {
    const emitted = sceneEmittedLights({ planes: [river], ground }, ctx, 0, [0, 0]);
    expect(emitted.map((l) => l.id)).toEqual(["river:emit-0", "river:emit-1", "river:emit-2"]);
    expect(collectLights(lighting, ctx, "high", player, 0, emitted).map((l) => l.id)).toEqual([
      "torch", "river:emit-0", "river:emit-1", "river:emit-2", "l1", "l2", "l3",
    ]);
    // With more lights in the scene than places, the emitted ones keep theirs and those of the scene are cut.
    const crowded: SceneLighting = { ...lighting, lights: Array.from({ length: 8 }, (_, i) => ({ ...lighting.lights![0]!, id: `c${i}` })) };
    expect(collectLights(crowded, ctx, "low", player, 0, emitted).map((l) => l.id)).toEqual([
      "torch", "river:emit-0", "river:emit-1", "river:emit-2", "c0", "c1", "c2", "c3",
    ]);
  });
  it("a living plane hidden by its when does not emit", () => {
    const hidden = { ...river, when: { flag: "lava" } };
    expect(sceneEmittedLights({ planes: [hidden], ground }, ctx, 0, [0, 0])).toEqual([]);
    expect(sceneEmittedLights({ planes: [hidden], ground }, { ...ctx, flags: { lava: true } }, 0, [0, 0])).toHaveLength(3);
  });
  it("they tint a nearby sprite like any other light", () => {
    const scene = { ambient: { color: "#000000", intensity: 0 }, lights: [] };
    const emitted = sceneEmittedLights({ planes: [river], ground }, ctx, 0, [0, 0]);
    const near = emitted[0]!.position;
    const lit = spriteTintAt(scene, near, ctx, "high", null, 0, emitted)!;
    const dark = spriteTintAt(scene, near, ctx, "high", null, 0, [])!;
    expect(lit[0]).toBeGreaterThan(dark[0]);
  });
});

describe("createFlowMap", () => {
  it("without a route: one texel with the direction (v upwards) and strength 1", () => {
    const tex = createFlowMap({ speed: 1, direction: [0, 1] }); // downwards on the plane
    const data = tex.image.data as Uint8Array;
    expect(data[0]).toBe(127.5 | 0);
    expect(data[1]).toBe(0);
    expect(data[2]).toBe(255);
  });
  it("with a route: greatest strength in the channel, and none far from it", () => {
    const tex = createFlowMap({ speed: 1, path: { points: [[0, 0.5], [1, 0.5]], widths: [0.1, 0.1] } });
    const data = tex.image.data as Uint8Array;
    const size = tex.image.width;
    const at = (x: number, yTop: number) => data[((Math.floor((1 - yTop) * size)) * size + Math.floor(x * size)) * 4 + 2]!;
    expect(at(0.5, 0.5)).toBeGreaterThan(200);
    expect(at(0.5, 0.1)).toBe(0);
  });
});
