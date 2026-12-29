import { describe, expect, it } from "vitest";
import { findPath, validateContent } from "@pointclick-engine/engine-core";
import { distanceToWalkableEdge, isInsideWalkable } from "@pointclick-engine/engine-core/advanced";
import { ADVENTURE_CONTENT } from "./index";
import { standAt, type BgPoint } from "./layout";

// Walkable area true to the drawing: in each scene, a click on something painted that is not floor (wall, furniture, rock, fence) takes David to the
// foot of it, never on top.
const PAINTED: Record<string, { from: BgPoint; target: BgPoint }[]> = {
  "adv-room": [
    { from: [960, 830], target: [200, 700] }, // escritorio
    { from: [960, 830], target: [1650, 800] }, // cama
    { from: [960, 830], target: [500, 600] }, // pared
  ],
  "adv-town": [
    { from: [976, 712], target: [900, 350] }, // houses at the back
    { from: [976, 712], target: [1530, 400] }, // garden of David's house
    { from: [1300, 800], target: [1870, 1000] }, // rocks and flowers on the right
  ],
  "adv-mine": [
    { from: [960, 930], target: [250, 650] }, // TODO crates
    { from: [960, 930], target: [1820, 650] }, // rock wall
    { from: [960, 930], target: [600, 450] }, // wall of the tunnel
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
    { from: [900, 770], target: [900, 500] }, // river
    { from: [900, 770], target: [100, 650] }, // rock on the left, next to the stairs
    { from: [900, 770], target: [1800, 650] }, // rock wall
  ],
};

const scenes = ADVENTURE_CONTENT.scenes;
const flat = ([x, , z]: number[]): [number, number] => [x!, z!];

describe("walkable area of the adventure", () => {
  it("every scene has one, and the validation does not warn about arrivals outside", () => {
    for (const scene of scenes) expect(scene.ground.walkable, scene.id).toBeDefined();
    const issues = validateContent(ADVENTURE_CONTENT).filter((i) => i.code.includes("walkable"));
    expect(issues).toEqual([]);
  });

  it("spawn and arrivals far from the edges (the collider fits)", () => {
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

  it("a click on the painting ends at its foot, inside the area", () => {
    for (const scene of scenes) {
      const walkable = scene.ground.walkable!;
      for (const { from, target } of PAINTED[scene.id] ?? []) {
        const start = standAt(...from);
        const goal = standAt(...target);
        expect(isInsideWalkable(flat(goal), walkable), `${scene.id} ${target} should be painting`).toBe(false);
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
