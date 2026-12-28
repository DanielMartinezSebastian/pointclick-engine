// Con el teclado: empujando desde cerca hacia cada puerta se cruza, sin tener que atinar con el paso del marco.
import { expect, it } from "vitest";
import { type GameSceneHotspot, type GameVec2 } from "@pointclick-engine/engine-core";
import { clampToWalkable, findWalkedInto, isInsideWalkable, stepInsideWalkable } from "@pointclick-engine/engine-core/advanced";
import { BASS_FULL_CONTENT } from "./index";
import { at } from "./room";

const DIRECTIONS = { west: [-1, 0], east: [1, 0], north: [0, -1], south: [0, 1] } as const;
/** Media anchura, en unidades de mundo, a partir de la cual una puerta está de frente. */
const FRONTAL = 0.88;
/** Hacia dónde empujaría quien juega. */
const wayOut = (exit: GameSceneHotspot, floorX: number, footX: number): keyof typeof DIRECTIONS => {
  if (typeof exit.walkInto === "object" && exit.walkInto.facing) return exit.walkInto.facing;
  const shift = (exit.approach ?? exit.position)[0] - exit.position[0];
  if (Math.abs(shift) > 0.6) return shift > 0 ? "east" : "west";
  return exit.halfSize[0] > FRONTAL ? "north" : footX > floorX ? "east" : "west";
};

/** Cuántas veces se cruza una puerta empujando hacia ella desde cerca, con el joystick torcido `tilt` grados respecto a su dirección. */
function push(tilt: number) {
  let tries = 0, crossed = 0;
  for (const { ground, hotspots } of BASS_FULL_CONTENT.scenes) {
    const { walkable } = ground, exits = hotspots?.filter((h) => h.walkInto) ?? [];
    if (!walkable || !exits.length) continue;
    const area = { minX: ground.minX + 1.55, maxX: ground.maxX - 1.55, minZ: ground.minZ + 1.55, maxZ: at(0, 184)[2], walkable };
    const xs = walkable.outline.map(([x]) => x), floorX = (Math.min(...xs) + Math.max(...xs)) / 2;
    for (const exit of exits) {
      const mouth = (typeof exit.walkInto === "object" && exit.walkInto.at) || exit.position;
      const [x, z] = clampToWalkable([mouth[0], mouth[2]], walkable, 0.2), [dx, dz] = DIRECTIONS[wayOut(exit, floorX, x)];
      const angle = (tilt * Math.PI) / 180, jx = dx * Math.cos(angle) - dz * Math.sin(angle), jz = dz * Math.cos(angle) + dx * Math.sin(angle);
      for (const back of [2, 5]) for (const side of [-4, -2, 0, 2, 4]) {
        let here: GameVec2 = dx ? [x - dx * back, z + side * 0.9] : [x + side * 0.35, z - dz * back * 2];
        if (!isInsideWalkable(here, walkable)) continue;
        tries++;
        // Poco más de tres segundos empujando, a la velocidad del motor.
        for (let frame = 0; frame < 200; frame++) {
          if (findWalkedInto(exits, [here[0], 0, here[1]], { x: jx, z: jz }, area)) { crossed++; break; }
          const step = stepInsideWalkable(here, [(jx * 7) / 60, (jz * 21) / 60], walkable);
          here = [Math.max(area.minX, Math.min(area.maxX, here[0] + step[0])), Math.max(area.minZ, Math.min(area.maxZ, here[1] + step[1]))];
        }
      }
    }
  }
  return { tries, rate: crossed / tries };
}

it("empujando hacia la puerta se cruza", () => {
  const { tries, rate } = push(0);
  expect(tries).toBeGreaterThan(800);
  expect(rate).toBeGreaterThan(0.96);
}, 60_000);

it("también con el pulgar torcido en un joystick", () => {
  // Con 35 grados hacia el lado contrario a la pared, a veces de verdad se aleja de la puerta.
  for (const [tilt, least] of [[-20, 0.95], [20, 0.93], [-35, 0.9], [35, 0.86]] as const) expect(push(tilt).rate, `${tilt} grados`).toBeGreaterThan(least);
}, 240_000);
