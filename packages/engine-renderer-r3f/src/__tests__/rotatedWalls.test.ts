import { describe, expect, it } from "vitest";
import { Object3D, Vector3 } from "three";
import { findPath, type GameSceneWall } from "@pointclick-engine/engine-core";

// Un muro girado se pinta y choca con el giro de three (`rotation={[0, rotationY, 0]}` en
// SceneWalls). findPath debe verlo en el mismo sitio: antes lo reflejaba respecto a su eje.
const ANGLE = Math.PI / 4;
const wall: GameSceneWall = { position: [0, 0, 0], halfSize: [3, 1, 0.25], rotationY: ANGLE };
const bounds = { minX: -6, maxX: 6, minZ: -6, maxZ: 6 };

/** Coordenadas locales de three del punto (x, z) respecto al muro. */
function threeLocal(x: number, z: number) {
  const object = new Object3D();
  object.position.set(...wall.position);
  object.rotation.set(0, wall.rotationY, 0);
  object.updateMatrixWorld();
  return object.worldToLocal(new Vector3(x, 0, z));
}

describe("muros girados en findPath (mismo giro que three)", () => {
  it("el punto (1.5, -1.5) cae dentro del muro para three", () => {
    const local = threeLocal(1.5, -1.5);
    expect(Math.abs(local.x)).toBeLessThan(3);
    expect(Math.abs(local.z)).toBeLessThan(0.25);
  });

  it("un camino que cruza el muro de three por ese punto lo rodea", () => {
    const start = { x: 0.5, z: -2.5 };
    const goal = { x: 2.5, z: -0.5 };
    const route = findPath({ start, goal, bounds, walls: [wall], interactions: [] })!;
    // Con el giro reflejado, el muro estaba en la otra diagonal y el camino iba recto.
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

  it("la otra diagonal, donde findPath lo ponía antes, queda libre", () => {
    // Cruza la diagonal x = z por (1.5, 1.5), lejos del muro de three (z = -x).
    const route = findPath({ start: { x: 0.5, z: 2.5 }, goal: { x: 2.5, z: 0.5 }, bounds, walls: [wall], interactions: [] });
    expect(route).toEqual([{ x: 2.5, z: 0.5 }]);
  });
});
