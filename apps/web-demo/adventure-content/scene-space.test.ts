import { describe, expect, it } from "vitest";
import { sceneSpace, type GameVec3, type PointKind } from "@pointclick-engine/engine-core";
import { adventureScenes } from "./scenes";

// 21.00c: todo lo colocado en la aventura se puede escribir en píxeles del fondo y volver al mismo mundo.
const space = sceneSpace();
const placed = adventureScenes.flatMap((scene) => [
  ...(scene.lighting?.lights ?? []).map((l) => [`${scene.id} luz ${l.id}`, l.position, "point"] as const),
  ...(scene.npcs ?? []).map((n) => [`${scene.id} npc ${n.id}`, n.position, "body"] as const),
  [`${scene.id} inicio`, scene.playerSpawn, "body"] as const,
  ...(scene.initialItems ?? []).flatMap((e) => {
    const world = (e.item as { worldPosition?: GameVec3 }).worldPosition;
    return world ? [[`${scene.id} ítem ${e.item.id}`, world, "item"] as const] : [];
  }),
]) as (readonly [string, GameVec3, PointKind])[];

describe("espacio de autor en píxeles (21.00c)", () => {
  it("hay de todo para comprobar", () => {
    for (const kind of ["point", "body", "item"]) expect(placed.some((p) => p[2] === kind)).toBe(true);
  });
  // El contenido actual ya está redondeado a centésimas en mundo (no cae en un píxel exacto): de ahí el 0.01.
  // La exactitud píxel -> mundo -> píxel la comprueba el core (sceneSpace.test.ts).
  it.each(placed.map((p) => [p[0], p] as const))("%s: mundo -> píxeles -> mundo a menos de 0.01", (_, [, world, kind]) => {
    const back = space.toWorld(space.toPixels(world, kind), kind);
    back.forEach((v, i) => expect(Math.abs(v - world[i])).toBeLessThanOrEqual(0.0100001));
  });
  it("lo apoyado en el suelo no lleva fila; lo que cuelga o está subido, sí", () => {
    const room = adventureScenes.find((s) => s.id === "adv-room")!;
    expect(space.toPixels(room.playerSpawn, "body").floor).toBeUndefined();
    const lamp = room.lighting!.lights!.find((l) => l.id === "desk-lamp")!;
    expect(space.toPixels(lamp.position).floor).toBeDefined();
  });
});
