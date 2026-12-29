import { describe, expect, it } from "vitest";
import { sceneSpace, type GameVec3, type PointKind } from "@pointclick-engine/engine-core";
import { adventureScenes } from "./scenes";

// Everything placed in the adventure can be written in pixels of the background and go back to the same world.
const space = sceneSpace();
const placed = adventureScenes.flatMap((scene) => [
  ...(scene.lighting?.lights ?? []).map((l) => [`${scene.id} luz ${l.id}`, l.position, "point"] as const),
  ...(scene.npcs ?? []).map((n) => [`${scene.id} npc ${n.id}`, n.position, "body"] as const),
  [`${scene.id} inicio`, scene.playerSpawn, "body"] as const,
  ...(scene.initialItems ?? []).flatMap((e) => {
    const world = (e.item as { worldPosition?: GameVec3 }).worldPosition;
    return world ? [[`${scene.id} item ${e.item.id}`, world, "item"] as const] : [];
  }),
]) as (readonly [string, GameVec3, PointKind])[];

describe("authoring space in pixels", () => {
  it("there is a bit of everything to check", () => {
    for (const kind of ["point", "body", "item"]) expect(placed.some((p) => p[2] === kind)).toBe(true);
  });
  // The current content is already rounded to hundredths in the world (it does not fall on an exact pixel): hence the 0.01. The core checks that
  // pixel -> world -> pixel is exact (sceneSpace.test.ts).
  it.each(placed.map((p) => [p[0], p] as const))("%s: world -> pixels -> world within 0.01", (_, [, world, kind]) => {
    const back = space.toWorld(space.toPixels(world, kind), kind);
    back.forEach((v, i) => expect(Math.abs(v - world[i])).toBeLessThanOrEqual(0.0100001));
  });
  it("what rests on the floor has no row; what hangs or is on top of something does", () => {
    const room = adventureScenes.find((s) => s.id === "adv-room")!;
    expect(space.toPixels(room.playerSpawn, "body").floor).toBeUndefined();
    const lamp = room.lighting!.lights!.find((l) => l.id === "desk-lamp")!;
    expect(space.toPixels(lamp.position).floor).toBeDefined();
  });
});
