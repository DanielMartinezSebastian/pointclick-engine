import { describe, expect, it } from "vitest";
import { Object3D, Vector3 } from "three";
import { findPath, type GameSceneWall } from "@pointclick-engine/engine-core";

// A turned wall is painted and collides with three's turn (`rotation={[0, rotationY, 0]}` in SceneWalls). findPath has to see it in the same place:
// it used to mirror it around its axis.
const ANGLE = Math.PI / 4;
const wall: GameSceneWall = { position: [0, 0, 0], halfSize: [3, 1, 0.25], rotationY: ANGLE };
const bounds = { minX: -6, maxX: 6, minZ: -6, maxZ: 6 };

/** Local coordinates, as in three, of the point (x, z) relative to the wall. */
function threeLocal(x: number, z: number) {
  const object = new Object3D();
  object.position.set(...wall.position);
  object.rotation.set(0, wall.rotationY, 0);
  object.updateMatrixWorld();
  return object.worldToLocal(new Vector3(x, 0, z));
}

describe("turned walls in findPath (the same turn as three)", () => {
  it("the point (1.5, -1.5) falls inside the wall for three", () => {
    const local = threeLocal(1.5, -1.5);
    expect(Math.abs(local.x)).toBeLessThan(3);
    expect(Math.abs(local.z)).toBeLessThan(0.25);
  });

  it("a route that crosses three's wall at that point goes around it", () => {
    const start = { x: 0.5, z: -2.5 };
    const goal = { x: 2.5, z: -0.5 };
    const route = findPath({ start, goal, bounds, walls: [wall], interactions: [] })!;
    // With the turn mirrored, the wall was on the other diagonal and the route went straight.
    expect(route.length).toBeGreaterThan(1);
    const points = [start, ...route];
    for (let i = 1; i < points.length; i++) {
      for (let t = 0; t <= 1; t += 0.05) {
        const x = points[i - 1]!.x + (points[i]!.x - points[i - 1]!.x) * t;
        const z = points[i - 1]!.z + (points[i]!.z - points[i - 1]!.z) * t;
        const local = threeLocal(x, z);
        expect(Math.abs(local.x) <= 3 && Math.abs(local.z) <= 0.25, `(${x.toFixed(2)}, ${z.toFixed(2)})`).toBe(false);
      }
    }
  });

  it("the other diagonal, where findPath used to put it, is free", () => {
    // It crosses the diagonal x = z at (1.5, 1.5), far from three's wall (z = -x).
    const route = findPath({ start: { x: 0.5, z: 2.5 }, goal: { x: 2.5, z: 0.5 }, bounds, walls: [wall], interactions: [] });
    expect(route).toEqual([{ x: 2.5, z: 0.5 }]);
  });
});
