// Todas las salidas de BASS se pueden cruzar con teclado o joystick, y ninguna se cruza sin querer al llegar a una sala.
import { expect, it } from "vitest";
import { type GameSceneConfig, type GameVec3 } from "@pointclick-engine/engine-core";
import { findWalkedInto, isInsideWalkable } from "@pointclick-engine/engine-core/advanced";
import { GRID_CLEARANCE } from "../bass-opening/ids";
import { BASS_FULL_CONTENT } from "./index";
import { at } from "./room";

const BODY = GRID_CLEARANCE;
/** Por dónde deja ir el renderer (`computePlayableBounds`): el rectángulo menos 1,55 y sin las filas de más abajo, que no se ven. */
const areaOf = ({ minX, maxX, minZ, walkable }: GameSceneConfig["ground"]) => ({ minX: minX + 1.55, maxX: maxX - 1.55, minZ: minZ + 1.55, maxZ: at(0, 184)[2], walkable });
const STEP: [number, number] = [0.25, 0.5];
const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => ({ x: x!, z: z! }));

/** Sitios a los que llega andando: el suelo menos el ancho del cuerpo, sin saltar de una zona a otra. */
function reachable(scene: GameSceneConfig): GameVec3[][] {
  const { walkable, minX, maxX, minZ, maxZ } = areaOf(scene.ground), zs = walkable!.outline.map(([, z]) => z), xs = walkable!.outline.map(([x]) => x);
  const fits = (x: number, z: number) => x >= minX && x <= maxX && z >= minZ && z <= maxZ && [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => isInsideWalkable([x + a * BODY[0], z + b * BODY[1]], walkable!)));
  const cells = new Set<string>(), key = (i: number, j: number) => `${i},${j}`;
  for (let i = 0; minX + i * STEP[0] <= Math.max(...xs); i++) for (let j = 0; minZ + j * STEP[1] <= Math.max(...zs); j++) if (fits(minX + i * STEP[0], minZ + j * STEP[1])) cells.add(key(i, j));
  const areas: GameVec3[][] = [];
  while (cells.size) {
    const queue = [[...cells][0]!], area: GameVec3[] = [];
    cells.delete(queue[0]!);
    for (let k = queue.pop(); k; k = queue.pop()) {
      const [i, j] = k.split(",").map(Number) as [number, number]; area.push([minX + i * STEP[0], 0, minZ + j * STEP[1]]);
      for (const n of [key(i + 1, j), key(i - 1, j), key(i, j + 1), key(i, j - 1)]) if (cells.delete(n)) queue.push(n);
    }
    areas.push(area);
  }
  return areas.sort((a, b) => b.length - a.length);
}

it("se llega andando al umbral de cada salida y se cruza", () => {
  const stuck: string[] = [];
  for (const scene of BASS_FULL_CONTENT.scenes) {
    const exits = scene.hotspots?.filter((h) => h.walkInto) ?? [];
    if (!exits.length) continue;
    const [area = []] = reachable(scene);
    for (const exit of exits) if (!area.some((p) => DIRECTIONS.some((d) => findWalkedInto([exit], p, d, areaOf(scene.ground))))) stuck.push(`${scene.id}/${exit.id}`);
  }
  expect(stuck).toEqual([]);
}, 60_000);
