import type { GameVec2, ScenePlane } from "@pointclick-engine/engine-core";
import { describe, expect, it } from "vitest";
import { areaOf, precipitationLook, precipitationRenderOrder, splashPlaces } from "../lighting/precipitation";
import { planeRenderOrder } from "../scene/cameraFollow";

const planes: ScenePlane[] = [{ id: "sky", depth: -0.9 }, { id: "rocks", depth: -0.6 }, { id: "room", depth: 0 }, { id: "chair", depth: 0, baseZ: 3 }, { id: "post", depth: 0.4 }, { id: "chain", depth: 0.8 }];
const order = (id: string) => planeRenderOrder(planes.find((p) => p.id === id)!, planes.findIndex((p) => p.id === id)), at = (layer: { depth: number; baseZ?: number }, index = 0) => precipitationRenderOrder(layer, index, planes);

describe("rain among the planes", () => {
  it("behind, it falls between those that are further and those that are closer", () => {
    expect(at({ depth: -0.8 })).toBeGreaterThan(order("sky")); expect(at({ depth: -0.8 })).toBeLessThan(order("rocks"));
    expect(at({ depth: -0.3 })).toBeGreaterThan(order("rocks")); expect(at({ depth: -0.3 })).toBeLessThan(order("room"));
  });
  it("over the room and under the characters; or among them, by its line of the floor", () => {
    expect(at({ depth: 0 })).toBeGreaterThan(order("room")); expect(at({ depth: 0 })).toBeLessThan(-50);
    expect(at({ depth: 0, baseZ: 3 })).toBeGreaterThan(order("chair")); expect(at({ depth: 0, baseZ: 3 })).toBeLessThan(3);
  });
  it("in front of everybody, and behind what is closest to the camera", () => {
    expect(at({ depth: 0.2 })).toBeGreaterThan(1000); expect(at({ depth: 0.2 })).toBeLessThan(order("post"));
    expect(at({ depth: 0.5 })).toBeGreaterThan(order("post")); expect(at({ depth: 0.5 })).toBeLessThan(order("chain"));
  });
  it("several at the same place keep their order, and the further, the thinner", () => {
    expect(at({ depth: -0.8 }, 1)).toBeGreaterThan(at({ depth: -0.8 })); expect(at({ depth: -0.8 }, 1)).toBeLessThan(order("rocks"));
    expect([1, 0, -0.5, -1].map(precipitationLook)).toEqual([0, 0.35, 0.675, 1]);
  });
});

describe("where drops land", () => {
  const L: GameVec2[] = [[0, 0], [1, 0], [1, 0.4], [0.4, 0.4], [0.4, 1], [0, 1]];
  it("always inside the area, always the same ones, from back to front", () => {
    const places = splashPlaces(L, 200); expect(places).toHaveLength(200); expect(places.every(([x, y]) => x >= 0 && y >= 0 && x <= 1 && y <= 1 && (x <= 0.4 || y <= 0.4))).toBe(true);
    expect(splashPlaces(L, 200)).toEqual(places); expect(places.every(([, y], i) => i === 0 || y >= places[i - 1]![1])).toBe(true); expect(areaOf(L)).toBeCloseTo(0.64);
  });
  it("an area without a surface gets none", () => { expect(splashPlaces([[0, 0], [1, 1]], 5)).toEqual([]); expect(splashPlaces([[0, 0], [1, 1], [0.5, 0.5]], 5)).toEqual([]); });
});
