import { describe, expect, it } from "vitest";
import { Euler, Vector3 } from "three";
import type { ScenePlane } from "@pointclick-engine/engine-core";

import { CAMERA_POSITION, CAMERA_ROTATION } from "../scene/cameraConstants";
import {
  actorRenderOrder,
  CAMERA_UP,
  planeRenderOrder,
  planeWorldOffset,
  viewToWorld,
  worldToView,
} from "../scene/cameraFollow";

const planes: ScenePlane[] = [
  { id: "hall", depth: -0.5 },
  { id: "frame", depth: 0.2, baseZ: 3 },
  { id: "fg", depth: 0.4 },
];

describe("view and world", () => {
  it("CAMERA_UP is the up of the fixed camera", () => {
    const up = new Vector3(0, 1, 0).applyEuler(new Euler(...CAMERA_ROTATION));
    expect(CAMERA_UP[1]).toBeCloseTo(up.y);
    expect(CAMERA_UP[2]).toBeCloseTo(up.z);
  });
  it("viewToWorld and worldToView undo each other on the plane of the view", () => {
    const world = viewToWorld([1.5, -0.8]);
    const p: [number, number, number] = [CAMERA_POSITION[0] + world[0], CAMERA_POSITION[1] + world[1], CAMERA_POSITION[2] + world[2]];
    const [x, y] = worldToView(p, 0);
    expect(x).toBeCloseTo(1.5);
    expect(y).toBeCloseTo(-0.8);
  });
});

describe("planeWorldOffset (whatever is in a plane follows its image)", () => {
  it("without a plane, or with one that does not exist, it does not move", () => {
    expect(planeWorldOffset(planes, undefined, [2, 1])).toEqual([0, 0, 0]);
    expect(planeWorldOffset(planes, "ghost", [2, 1])).toEqual([0, 0, 0]);
  });
  it("it is the offset of the plane taken to the world", () => {
    const [x, y, z] = planeWorldOffset(planes, "hall", [2, 1]);
    // depth -0.5: it shifts +0.5 * camera relative to the background.
    expect(x).toBeCloseTo(1);
    expect(y).toBeCloseTo(0.5 * CAMERA_UP[1]);
    expect(z).toBeCloseTo(0.5 * CAMERA_UP[2]);
    expect(planeWorldOffset(planes, "fg", [2, 0])[0]).toBeCloseTo(-0.8);
  });
});

describe("painting order by the feet", () => {
  const scene = { planes };
  it("without planes with baseZ, actors keep their usual order (0)", () => {
    expect(actorRenderOrder({ planes: [{ id: "bg", depth: -0.5 }] }, 5)).toBe(0);
    expect(actorRenderOrder({}, 5)).toBe(0);
  });
  it("the frame (baseZ 3) is painted after an actor behind and before one in front", () => {
    const frame = planeRenderOrder(planes[1]!, 1);
    expect(actorRenderOrder(scene, 2)).toBeLessThan(frame);
    expect(actorRenderOrder(scene, 3)).toBeGreaterThan(frame);
    expect(actorRenderOrder(scene, 10)).toBeGreaterThan(frame);
  });
  it("behind without baseZ goes right above the background and below the layers; in front, above every actor", () => {
    const hall = planeRenderOrder(planes[0]!, 0);
    expect(hall).toBeGreaterThan(-100);
    expect(hall).toBeLessThan(-99);
    expect(hall).toBeLessThan(actorRenderOrder(scene, -40));
    expect(planeRenderOrder(planes[2]!, 2)).toBeGreaterThan(actorRenderOrder(scene, 1000));
  });
});
