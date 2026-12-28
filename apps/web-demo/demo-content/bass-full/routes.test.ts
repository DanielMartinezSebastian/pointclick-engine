// Las rutas a las salidas van derechas: pocas esquinas y sin rodeos para ahorrarse profundidad.
import { expect, it } from "vitest";
import { findPath } from "@pointclick-engine/engine-core";
import { isInsideWalkable } from "@pointclick-engine/engine-core/advanced";
import { BASS_FULL_CONTENT } from "./index";

it("a cada salida se va casi en línea recta", () => {
  let routes = 0, legs = 0;
  const winding: string[] = [];
  for (const { id, ground, hotspots } of BASS_FULL_CONTENT.scenes) {
    const { walkable } = ground;
    if (!walkable) continue;
    const xs = walkable.outline.map(([x]) => x), zs = walkable.outline.map(([, z]) => z);
    for (const { id: exit, approach } of hotspots?.filter((h) => h.walkInto && h.approach) ?? []) for (let i = 1; i < 6; i++) for (let j = 1; j < 6; j++) {
      const start = { x: Math.min(...xs) + ((Math.max(...xs) - Math.min(...xs)) * i) / 6, z: Math.min(...zs) + ((Math.max(...zs) - Math.min(...zs)) * j) / 6 };
      if (!isInsideWalkable([start.x, start.z], walkable)) continue;
      const route = findPath({ start, goal: { x: approach![0], z: approach![2] }, bounds: ground, walls: [], interactions: [], walkable });
      if (!route) continue;
      routes++; legs += route.length;
      if (route.length > 7) winding.push(`${id}/${exit}: ${route.length}`);
    }
  }
  expect(routes).toBeGreaterThan(300);
  expect(legs / routes).toBeLessThan(2);
  expect(winding).toEqual([]);
}, 60_000);
