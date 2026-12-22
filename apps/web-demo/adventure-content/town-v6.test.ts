import { describe, expect, it } from "vitest";
import { findPath, followViewHeight, isInsideWalkable, planeParallaxShift } from "@pointclick-engine/engine-core";
import { adventureScenes } from "./scenes";
import { TOWN_ARRIVE, TOWN_FOLLOW, TOWN_PLANES, townAt } from "./town-v6";

const town = adventureScenes.find((scene) => scene.id === "adv-town")!;
const floor = ([x, , z]: number[]): [number, number] => [x!, z!];

describe("plaza v6 recorrible", () => {
  it("conecta la casa, mina, portón y glitch sin atravesar la caja", () => {
    const destinations = [...Object.values(TOWN_ARRIVE), townAt(1100, 605)];
    for (const start of destinations) for (const end of destinations) {
      expect(isInsideWalkable(floor(end), town.ground.walkable!)).toBe(true);
      const route = findPath({ start: { x: start[0], z: start[2] }, goal: { x: end[0], z: end[2] },
        bounds: town.ground, walls: town.walls, interactions: [], walkable: town.ground.walkable });
      expect(route, `${start} → ${end}`).not.toBeNull();
      expect(Math.hypot(route!.at(-1)!.x - end[0], route!.at(-1)!.z - end[2])).toBeLessThan(.5);
    }
  });
  it("muestra alrededor de media plaza y separa el movimiento de cielo, montañas y suelo", () => {
    const visible = followViewHeight(19.28, 16 / 9, 16 / 9, TOWN_FOLLOW);
    expect(visible / 19.28).toBeGreaterThan(.45);
    expect(visible / 19.28).toBeLessThan(.55);
    const shifts = TOWN_PLANES.slice(0, 4).map((plane) => planeParallaxShift(plane.depth, [TOWN_FOLLOW.x, 0])[0]);
    expect(shifts[0]).toBeGreaterThan(shifts[1]!);
    expect(shifts[1]).toBeGreaterThan(shifts[2]!);
    expect(shifts[2]).toBeGreaterThan(shifts[3]!);
    expect(shifts[3]).toBe(0);
    for (const plane of TOWN_PLANES.slice(0, 3)) {
      const [x, , width] = plane.rect!;
      const margin = Math.abs(plane.depth * TOWN_FOLLOW.x) / (19.28 * 16 / 9);
      expect(x + margin, plane.id).toBeLessThan(0);
      expect(x + width - margin, plane.id).toBeGreaterThan(1);
      const [, y, , height] = plane.rect!;
      const verticalMargin = Math.abs(plane.depth * TOWN_FOLLOW.y) / 19.28;
      // Solo el cielo rellena la parte de arriba: montañas/pinos tienen alfa sobre su silueta.
      if (plane.id === "town-sky") expect(y + verticalMargin, plane.id).toBeLessThan(0);
      expect(y + height - verticalMargin, plane.id).toBeGreaterThan(430 / 941);
    }
  });
  it("los estados abiertos llevan oscuridad propia y las salidas coinciden con la nueva distribución", () => {
    for (const id of ["mine-open", "gate-open"]) {
      const plane = TOWN_PLANES.find((p) => p.id === id)!;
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
