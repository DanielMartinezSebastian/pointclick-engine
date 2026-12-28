import { describe, expect, it } from "vitest";
import { findPath, validateContent } from "@pointclick-engine/engine-core";
import { distanceToWalkableEdge, isInsideWalkable } from "@pointclick-engine/engine-core/advanced";
import { ADVENTURE_CONTENT } from "./index";
import { standAt, type BgPoint } from "./layout";

// Zona transitable fiel al dibujo (20.12): en cada escena, un clic sobre algo pintado que no es
// suelo (pared, mueble, roca, valla) lleva a David al pie de eso, nunca encima.
const PAINTED: Record<string, { from: BgPoint; target: BgPoint }[]> = {
  "adv-room": [
    { from: [960, 830], target: [200, 700] }, // escritorio
    { from: [960, 830], target: [1650, 800] }, // cama
    { from: [960, 830], target: [500, 600] }, // pared
  ],
  "adv-town": [
    { from: [976, 712], target: [900, 350] }, // casas del fondo
    { from: [976, 712], target: [1530, 400] }, // jardín de la casa de David
    { from: [1300, 800], target: [1870, 1000] }, // rocas y flores de la derecha
  ],
  "adv-mine": [
    { from: [960, 930], target: [250, 650] }, // cajas TODO
    { from: [960, 930], target: [1820, 650] }, // pared de roca
    { from: [960, 930], target: [600, 450] }, // pared del túnel
  ],
  "adv-backlog": [
    { from: [960, 860], target: [500, 700] }, // pedestal
    { from: [960, 860], target: [1750, 650] }, // cajas
    { from: [960, 860], target: [100, 650] }, // escalera
  ],
  "adv-engine": [
    { from: [960, 900], target: [960, 650] }, // consola
    { from: [960, 900], target: [300, 600] }, // pared
  ],
  "adv-heap": [
    { from: [900, 770], target: [900, 500] }, // río
    { from: [900, 770], target: [100, 650] }, // roca de la izquierda, junto a la escalera
    { from: [900, 770], target: [1800, 650] }, // pared de roca
  ],
};

const scenes = ADVENTURE_CONTENT.scenes;
const flat = ([x, , z]: number[]): [number, number] => [x!, z!];

describe("zona transitable de la aventura (20.12)", () => {
  it("todas las escenas la tienen y la validación no avisa de llegadas fuera", () => {
    for (const scene of scenes) expect(scene.ground.walkable, scene.id).toBeDefined();
    const issues = validateContent(ADVENTURE_CONTENT).filter((i) => i.code.includes("walkable"));
    expect(issues).toEqual([]);
  });

  it("aparición y llegadas lejos de los bordes (el colisionador cabe)", () => {
    for (const scene of scenes) {
      const walkable = scene.ground.walkable!;
      const points = [scene.playerSpawn, ...scenes.flatMap((s) => (s.transitions ?? [])
        .filter((t) => t.targetSceneId === scene.id && t.spawnPosition).map((t) => t.spawnPosition!))];
      for (const p of points) {
        expect(isInsideWalkable(flat(p), walkable), `${scene.id} ${p}`).toBe(true);
        expect(distanceToWalkableEdge(flat(p), walkable), `${scene.id} ${p}`).toBeGreaterThan(0.6);
      }
    }
  });

  it("un clic sobre lo pintado termina al pie, dentro de la zona", () => {
    for (const scene of scenes) {
      const walkable = scene.ground.walkable!;
      for (const { from, target } of PAINTED[scene.id] ?? []) {
        const start = standAt(...from);
        const goal = standAt(...target);
        expect(isInsideWalkable(flat(goal), walkable), `${scene.id} ${target} debería ser pintado`).toBe(false);
        const route = findPath({
          start: { x: start[0], z: start[2] }, goal: { x: goal[0], z: goal[2] },
          bounds: scene.ground, walls: scene.walls, interactions: [], walkable,
        });
        const end = route!.at(-1)!;
        expect(isInsideWalkable([end.x, end.z], walkable), `${scene.id} ${target}`).toBe(true);
        expect(distanceToWalkableEdge([end.x, end.z], walkable), `${scene.id} ${target}`).toBeLessThan(1.5);
      }
    }
  });
});
