import { describe, expect, it } from "vitest";
import { findPath } from "../game/logic/pathfinding/findPath";
import {
  clampToWalkable,
  isStraightWalk, distanceToWalkableEdge, isInsideWalkable, walkableEdges } from "../game/logic/walkable";
import { validateContent } from "../game/narrative/validateContent";
import type { GameSceneConfig } from "../game/runtime/types";
import type { GameSceneWalkable } from "../game/types";

// An L: the lower arm (z 0..4) across and the left one (x 0..4) towards the back.
const L: GameSceneWalkable = { outline: [[0, 0], [10, 0], [10, 4], [4, 4], [4, 10], [0, 10]] };
const bounds = { minX: -2, maxX: 12, minZ: -2, maxZ: 12 };

describe("walkable area", () => {
  it("inside, outside and holes", () => {
    expect(isInsideWalkable([2, 8], L)).toBe(true);
    expect(isInsideWalkable([8, 8], L)).toBe(false);
    const withHole = { ...L, holes: [[[1, 1], [3, 1], [3, 3], [1, 3]]] as GameSceneWalkable["holes"] };
    expect(isInsideWalkable([2, 2], withHole)).toBe(false);
    expect(walkableEdges(withHole)).toHaveLength(10);
  });

  it("a point outside is taken to the closest edge, with a margin", () => {
    const [x, z] = clampToWalkable([8, 6], L, 0.5);
    expect(isInsideWalkable([x, z], L)).toBe(true);
    expect(distanceToWalkableEdge([x, z], L)).toBeGreaterThanOrEqual(0.49);
    expect(Math.hypot(x - 8, z - 3.5)).toBeLessThan(0.01);
    expect(clampToWalkable([2, 2], L, 0.5)).toEqual([2, 2]);
  });

  it("findPath goes round the gap of the L and does not cut outside", () => {
    const route = findPath({ start: { x: 8, z: 2 }, goal: { x: 2, z: 8 }, bounds, walls: [], interactions: [], walkable: L })!;
    expect(route.at(-1)).toEqual({ x: 2, z: 8 });
    const points = [{ x: 8, z: 2 }, ...route];
    for (let i = 1; i < points.length; i++) {
      for (let t = 0; t <= 1; t += 0.05) {
        const x = points[i - 1]!.x + (points[i]!.x - points[i - 1]!.x) * t;
        const z = points[i - 1]!.z + (points[i]!.z - points[i - 1]!.z) * t;
        expect(isInsideWalkable([x, z], L)).toBe(true);
      }
    }
  });

  it("a click on the painting (outside the area) ends at the foot of the edge", () => {
    const route = findPath({ start: { x: 2, z: 2 }, goal: { x: 8, z: 9 }, bounds, walls: [], interactions: [], walkable: L })!;
    const end = route.at(-1)!;
    expect(isInsideWalkable([end.x, end.z], L)).toBe(true);
    expect(distanceToWalkableEdge([end.x, end.z], L)).toBeLessThan(1);
  });

  it("without an area, nothing changes", () => {
    const route = findPath({ start: { x: 8, z: 2 }, goal: { x: 8, z: 9 }, bounds, walls: [], interactions: [] });
    expect(route).toEqual([{ x: 8, z: 9 }]);
  });

  it("validateContent warns about a spawn outside the area and rejects broken outlines", () => {
    const scene = (walkable: GameSceneWalkable): GameSceneConfig => ({
      id: "a", label: "a", background: "", playerSpawn: [8, 0, 8],
      ground: { minX: -2, maxX: 12, minZ: -2, maxZ: 12, y: 0, walkable }, walls: [], interactions: [],
    });
    expect(validateContent({ scenes: [scene(L)], items: [] }).some((i) => i.code === "spawn-outside-walkable")).toBe(true);
    expect(validateContent({ scenes: [scene({ outline: [[0, 0], [1, 1]] })], items: [] }).some((i) => i.code === "invalid-walkable")).toBe(true);
  });
});

describe("isStraightWalk", () => {
  const steps = { outline: [[0, 0], [4, 0], [4, 0.2], [8, 0.2], [8, 6], [0, 6]] as [number, number][] };
  it("a walk along a stepped edge goes straight", () => {
    expect(isStraightWalk([1, 0], [7, 0], steps)).toBe(true);
  });
  it("if it has to leave the area, it does not", () => {
    const corner = { outline: [[0, 0], [2, 0], [2, 4], [6, 4], [6, 0], [8, 0], [8, 6], [0, 6]] as [number, number][] };
    expect(isStraightWalk([1, 1], [7, 1], corner)).toBe(false);
    expect(isStraightWalk([1, 5], [7, 5], corner)).toBe(true);
  });
});

it("a click off the floor beside a closed area that reaches beyond it still lands on the floor", () => {
  const pier: GameSceneWalkable = { outline: [[0, 0], [20, 0], [20, 4], [0, 4]], holes: [[[8, -2], [14, -2], [14, 6], [8, 6]]] };
  for (const [x, z] of [[10, 9], [12.5, 9], [11, -5]] as const) { const at = clampToWalkable([x, z], pier, 0.05); expect(isInsideWalkable(at, pier)).toBe(true); }
});
