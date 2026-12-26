import { describe, expect, it } from "vitest";
import { findPath } from "../game/logic/pathfinding/findPath";
import {
  clampToWalkable,
  isStraightWalk, distanceToWalkableEdge, isInsideWalkable, walkableEdges } from "../game/logic/walkable";
import { validateContent } from "../game/narrative/validateContent";
import type { GameSceneConfig } from "../game/runtime/types";
import type { GameSceneWalkable } from "../game/types";

// Una L: el brazo de abajo (z 0..4) a lo ancho y el de la izquierda (x 0..4) hacia el fondo.
const L: GameSceneWalkable = { outline: [[0, 0], [10, 0], [10, 4], [4, 4], [4, 10], [0, 10]] };
const bounds = { minX: -2, maxX: 12, minZ: -2, maxZ: 12 };

describe("zona transitable (20.12)", () => {
  it("dentro, fuera y agujeros", () => {
    expect(isInsideWalkable([2, 8], L)).toBe(true);
    expect(isInsideWalkable([8, 8], L)).toBe(false);
    const withHole = { ...L, holes: [[[1, 1], [3, 1], [3, 3], [1, 3]]] as GameSceneWalkable["holes"] };
    expect(isInsideWalkable([2, 2], withHole)).toBe(false);
    expect(walkableEdges(withHole)).toHaveLength(10);
  });

  it("un punto fuera se lleva al borde más cercano, con margen", () => {
    const [x, z] = clampToWalkable([8, 6], L, 0.5);
    expect(isInsideWalkable([x, z], L)).toBe(true);
    expect(distanceToWalkableEdge([x, z], L)).toBeGreaterThanOrEqual(0.49);
    expect(Math.hypot(x - 8, z - 3.5)).toBeLessThan(0.01);
    expect(clampToWalkable([2, 2], L, 0.5)).toEqual([2, 2]);
  });

  it("findPath rodea el hueco de la L y no corta por fuera", () => {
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

  it("un clic sobre lo pintado (fuera de la zona) termina al pie del borde", () => {
    const route = findPath({ start: { x: 2, z: 2 }, goal: { x: 8, z: 9 }, bounds, walls: [], interactions: [], walkable: L })!;
    const end = route.at(-1)!;
    expect(isInsideWalkable([end.x, end.z], L)).toBe(true);
    expect(distanceToWalkableEdge([end.x, end.z], L)).toBeLessThan(1);
  });

  it("sin zona, nada cambia", () => {
    const route = findPath({ start: { x: 8, z: 2 }, goal: { x: 8, z: 9 }, bounds, walls: [], interactions: [] });
    expect(route).toEqual([{ x: 8, z: 9 }]);
  });

  it("validateContent avisa de una aparición fuera de la zona y rechaza contornos rotos", () => {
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
  it("un paseo pegado a un borde a escalones va recto", () => {
    expect(isStraightWalk([1, 0], [7, 0], steps)).toBe(true);
  });
  it("si hay que salir de la zona, no", () => {
    const corner = { outline: [[0, 0], [2, 0], [2, 4], [6, 4], [6, 0], [8, 0], [8, 6], [0, 6]] as [number, number][] };
    expect(isStraightWalk([1, 1], [7, 1], corner)).toBe(false);
    expect(isStraightWalk([1, 5], [7, 5], corner)).toBe(true);
  });
});
