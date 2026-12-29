import { describe, expect, it } from "vitest";
import { Euler, Vector3 } from "three";
import type { ScenePlane } from "@pointclick-engine/engine-core";

import { CAMERA_POSITION, CAMERA_ROTATION } from "../scene/cameraConstants";
import {
  actorRenderOrder,
  CAMERA_UP,
  pixelStep,
  planeRenderOrder,
  planeWorldOffset,
  spriteRenderOrder,
  toPixels,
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

describe("pixel art", () => {
  const step = pixelStep({ frame: [384, 216], scale: [1, 1] }, 21.6);
  it("a pixel of the game, in units of the world", () => {
    expect(step![0]).toBeCloseTo(0.1);
    expect(pixelStep({ frame: [1600, 1200], scale: [5, 6] }, 12)).toEqual([0.05, 0.06]);
    expect(pixelStep(undefined, 12)).toBeNull();
  });
  it("nothing moves by halves; without pixel art, as it is", () => {
    const [x, y] = toPixels([0.26, -0.04], step);
    expect(x).toBeCloseTo(0.3);
    expect(y).toBeCloseTo(0);
    expect(toPixels([0.26, -0.04], null)).toEqual([0.26, -0.04]);
  });
});

describe("order of a scene sprite", () => {
  const layers: ScenePlane[] = [{ id: "sky", depth: -0.9 }, { id: "sea", depth: -0.7 }, { id: "rocks", depth: -0.5 }, { id: "room", depth: 0 }, { id: "chair", depth: 0, baseZ: 3 }];
  const order = (id: string) => planeRenderOrder(layers.find((p) => p.id === id)!, layers.findIndex((p) => p.id === id));
  it("with a depth, it goes between the planes that are further and those that are closer", () => {
    const ship = spriteRenderOrder({ id: "ship", depth: -0.6 }, 0, layers);
    expect(ship).toBeGreaterThan(order("sea"));
    expect(ship).toBeLessThan(order("rocks"));
    expect(spriteRenderOrder({ id: "star", depth: -0.95 }, 0, layers)).toBeLessThan(order("sky"));
  });
  it("without one, or with a floor line, like a plane", () => {
    expect(spriteRenderOrder({ id: "cat", baseZ: 4 }, 2, layers)).toBe(planeRenderOrder({ id: "cat", depth: 0, baseZ: 4 }, 2));
    expect(spriteRenderOrder({ id: "clock" }, 2, layers)).toBe(planeRenderOrder({ id: "clock", depth: 0 }, 2));
  });
});
