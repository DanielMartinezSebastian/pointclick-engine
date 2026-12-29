import { expect, test } from "vitest";
import { useSceneStore, type ConditionContext, type GameScene } from "@pointclick-engine/engine-core";
import { planNpcPath } from "../sprite/npcPath";
import { stepNpcMotion } from "../sprite/npcMotion";

const context: ConditionContext = { flags: {}, inventory: [], placedItems: [], sceneId: "s", visitedSceneIds: [] };
const scene: GameScene = {
  ...useSceneStore.getState().scene,
  ground: { minX: -10, maxX: 10, minZ: -10, maxZ: 10, y: 0 },
  walls: [{ position: [0, 0, 0], halfSize: [1, 2, 3], rotationY: 0 }], interactions: [],
};
test("a character on another storey uses its own floor without being limited by the player's", () => {
  const ground = { minX: -10, maxX: 10, minZ: 30, maxZ: 50, y: 0,
    walkable: { outline: [[-9, 31], [9, 31], [9, 49], [-9, 49]] as [number, number][] } };
  const route = planNpcPath(scene, context, [-6, 1, 40], [6, 1, 40], 0, ground);
  expect(route.length).toBeGreaterThan(0);
  expect(route.at(-1)).toEqual([6, 1, 40]);
  expect(route.every(([, , z]) => z >= 31 && z <= 49)).toBe(true);
});
test("following and walking by script go around the wall at every step", () => {
  for (const radius of [0.08, 2.5]) {
    const path = planNpcPath(scene, context, [-6, 1, 0], [6, 1, 0], radius);
    expect(path.length).toBeGreaterThan(1);
    let position: [number, number, number] = [-6, 1, 0];
    for (const waypoint of path) {
      for (let frame = 0; frame < 1000; frame++) {
        const next = stepNpcMotion(position, waypoint, 0.1, 4, 0, "south");
        position = next.position;
        expect(Math.abs(position[0]) > 1 || Math.abs(position[2]) > 3).toBe(true);
        if (next.arrived) break;
      }
    }
    expect(Math.hypot(position[0] - 6, position[2])).toBeCloseTo(radius);
  }
});
test("conditional walls open when their condition changes", () => {
  const door = { ...scene, walls: [{ ...scene.walls[0], when: { flag: "closed" } }] };
  expect(planNpcPath(door, context, [-6, 1, 0], [6, 1, 0], 0)).toEqual([[6, 1, 0]]);
  expect(planNpcPath(door, { ...context, flags: { closed: true } }, [-6, 1, 0], [6, 1, 0], 0).length).toBeGreaterThan(1);
});
test("does not cross the holes of the walkable area or make up routes if it is cut off", () => {
  const polygon = { ...scene, walls: [], ground: { ...scene.ground, walkable: {
    outline: [[-9, -9], [9, -9], [9, 9], [-9, 9]] as [number, number][],
    holes: [[[-2, -3], [2, -3], [2, 3], [-2, 3]]] as [number, number][][],
  } } };
  expect(planNpcPath(polygon, context, [-6, 1, 0], [6, 1, 0], 0).length).toBeGreaterThan(1);
  const blocked = { ...scene, walls: [{ ...scene.walls[0], halfSize: [20, 2, 20] as [number, number, number] }] };
  expect(planNpcPath(blocked, context, [-6, 1, 0], [6, 1, 0], 0)).toEqual([]);
});
