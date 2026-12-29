import { describe, expect, it } from "vitest";
import { findPath, type GameVec3 } from "@pointclick-engine/engine-core";
import { followViewHeight, isInsideWalkable, planeParallaxShift } from "@pointclick-engine/engine-core/advanced";
import { adventureScenes } from "./scenes";

const town = adventureScenes.find((scene) => scene.id === "adv-town")!;
const follow = town.camera!.follow!;
const planes = town.planes!;
const floor = ([x, , z]: number[]): [number, number] => [x!, z!];
/** Where David arrives in the square: the house, the mine and the gate (the exits of the other scenes). */
const arrivals = adventureScenes.flatMap((s) => s.transitions ?? [])
  .filter((t) => t.targetSceneId === "adv-town").map((t) => t.spawnPosition!);

describe("plaza v6 recorrible", () => {
  it("connects the house, mine, gate and glitch without going through the crate", () => {
    expect(arrivals).toHaveLength(3);
    const glitch = town.npcs!.find((n) => n.id === "glitch")!.position;
    const destinations: GameVec3[] = [...arrivals, [glitch[0], arrivals[0]![1], glitch[2]]];
    for (const start of destinations) for (const end of destinations) {
      expect(isInsideWalkable(floor(end), town.ground.walkable!)).toBe(true);
      const route = findPath({ start: { x: start[0], z: start[2] }, goal: { x: end[0], z: end[2] },
        bounds: town.ground, walls: town.walls, interactions: [], walkable: town.ground.walkable });
      expect(route, `${start} → ${end}`).not.toBeNull();
      expect(Math.hypot(route!.at(-1)!.x - end[0], route!.at(-1)!.z - end[2])).toBeLessThan(.5);
    }
  });
  it("shows around half the square, and keeps the movement of sky, mountains and floor apart", () => {
    const visible = followViewHeight(19.28, 16 / 9, 16 / 9, follow);
    expect(visible / 19.28).toBeGreaterThan(.45);
    expect(visible / 19.28).toBeLessThan(.55);
    const shifts = planes.slice(0, 4).map((plane) => planeParallaxShift(plane.depth, [follow.x!, 0])[0]);
    expect(shifts[0]).toBeGreaterThan(shifts[1]!);
    expect(shifts[1]).toBeGreaterThan(shifts[2]!);
    expect(shifts[2]).toBeGreaterThan(shifts[3]!);
    expect(shifts[3]).toBe(0);
    for (const plane of planes.slice(0, 3)) {
      const [x, , width] = plane.rect!;
      const margin = Math.abs(plane.depth * follow.x!) / (19.28 * 16 / 9);
      expect(x + margin, plane.id).toBeLessThan(0);
      expect(x + width - margin, plane.id).toBeGreaterThan(1);
      const [, y, , height] = plane.rect!;
      const verticalMargin = Math.abs(plane.depth * follow.y!) / 19.28;
      // Only the sky fills the upper part: mountains/pines have alpha over their silhouette.
      if (plane.id === "town-sky") expect(y + verticalMargin, plane.id).toBeLessThan(0);
      expect(y + height - verticalMargin, plane.id).toBeGreaterThan(430 / 941);
    }
  });
  it("open states have a darkness of their own, and the exits match the new layout", () => {
    for (const id of ["mine-open", "gate-open"]) {
      const plane = planes.find((p) => p.id === id)!;
      expect(plane.dark).toBeTruthy();
      expect(plane.emissive).toBeTruthy();
    }
    const transitions = town.transitions!;
    const house = transitions.find((t) => t.id === "town-to-room")!;
    const engine = transitions.find((t) => t.id === "town-to-engine")!;
    expect(house.position[0]).toBeGreaterThan(0);
    expect(engine.position[0]).toBeLessThan(0);
  });
});
