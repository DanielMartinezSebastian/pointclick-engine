import { describe, expect, it } from "vitest";
import { type ShadowOccluder, type ShadowView } from "@pointclick-engine/engine-core";
import { castShadowOptions, compileShadowWalls, lightTransmission, pointInPolygon, receiverAt } from "@pointclick-engine/engine-core/advanced";
import { adventureScenes } from "./scenes";
import { UNIT } from "./layout";

// La puerta de la habitación (con la puerta arreglada): el muro y el marco tapan las luces del pasillo
// salvo por el hueco. Las mismas fórmulas que el shader (`lightTransmission`, `receiverAt`).
const room = adventureScenes.find((s) => s.id === "adv-room")!;
const view: ShadowView = { cameraY: 5.4, cameraZ: 25, tilt: -0.24, width: 1920 * UNIT, height: 1080 * UNIT, centerX: 0,
  floorY: room.ground!.y + 0.2, farZ: room.ground!.minZ + 1.55, nearZ: room.ground!.maxZ };
const walls = compileShadowWalls(room.lighting!.shadowWalls);
const occluders: ShadowOccluder[] = (room.planes ?? []).flatMap((plane) => {
  const options = castShadowOptions(plane), shape = options?.silhouette ?? plane.mask;
  if (!options || !shape || plane.image && !options.silhouette) return [];
  return [{ id: plane.id, z: plane.baseZ!, rect: [0, 0, 1, 1] as const, alphaAt: (uv: [number, number]) => (pointInPolygon(uv, shape) ? 1 : 0),
    strength: options.strength, softness: 0, ...(options.lights ? { lights: options.lights } : {}) }];
});
const spill = room.lighting!.lights!.find((l) => l.id === "hallway-spill")!;
const at = (px: number, py: number) => receiverAt([px / 1920, py / 1080], walls, view);

describe("sombras de la puerta de la habitación", () => {
  it("el muro y el marco proyectan sombra, dentro del límite de oclusores", () => {
    expect(occluders.map((o) => o.id)).toEqual(["room-wall", "room-door-frame"]);
    expect((room.planes ?? []).filter((p) => castShadowOptions(p)).length).toBeLessThanOrEqual(4);
  });
  it("la luz del pasillo entra por el hueco y no atraviesa la pared", () => {
    expect(lightTransmission(spill, at(985, 760), occluders, view)).toBe(1); // suelo delante del hueco
    expect(lightTransmission(spill, at(700, 400), occluders, view)).toBeLessThan(0.2); // pared a la izquierda
    expect(lightTransmission(spill, at(1300, 400), occluders, view)).toBeLessThan(0.2); // pared a la derecha
  });
  it("el marco recorta el haz: su jamba tapa lo que el hueco dejaría pasar", () => {
    const withoutFrame = occluders.filter((o) => o.id !== "room-door-frame");
    const floor = [...Array(40)].flatMap((_, i) => [700, 800, 900, 1000].map((row) => at(500 + i * 25, row)));
    const jambShadow = floor.filter((r) =>
      lightTransmission(spill, r, withoutFrame, view) > 0.5 && lightTransmission(spill, r, occluders, view) < 0.5);
    expect(jambShadow.length).toBeGreaterThan(0);
  });
  it("las luces de la habitación no se tapan con el muro (estarían delante)", () => {
    const desk = room.lighting!.lights!.find((l) => l.id === "desk-lamp")!;
    expect(lightTransmission(desk, at(700, 400), occluders, view)).toBe(1);
  });
});
