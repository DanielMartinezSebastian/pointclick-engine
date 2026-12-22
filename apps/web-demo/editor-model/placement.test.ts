import { describe, expect, it } from "vitest";
import { sceneSpace } from "@pointclick-engine/engine-core";
import { loadLayout } from "../adventure-content/scene-layouts";
import { ADVENTURE_LAYOUT_LOGIC } from "../adventure-content/scenes";
import { dragTo, flagsOf, handlePixel, placements, previewScene, withoutHidden } from "./placement";

const room = loadLayout("adv-room");
const logic = ADVENTURE_LAYOUT_LOGIC.find((l) => l.id === "adv-room")!;
const space = sceneSpace();
const near = (a: number[], b: number[], tolerance = 0.6) => a.forEach((v, i) => expect(Math.abs(v - b[i]!)).toBeLessThan(tolerance));

describe("colocar en la vista de juego (21.08)", () => {
  it("lista todo lo que tiene posición, con la ruta que cambia", () => {
    const list = placements(room);
    expect(list.map((p) => p.key)).toEqual(expect.arrayContaining(["spawn:spawn", "light:desk-lamp", "hotspot:computer", "npc:programmer", "item:duck-beak-floor", "transition:room-to-town", "wall:wall-0"]));
    expect(list.find((p) => p.key === "item:duck-beak-floor")!.path).toEqual(["items", 0, "worldPosition"]);
  });

  it("soltar el tirador donde está deja la posición igual", () => {
    for (const p of placements(room)) near(dragTo(p, handlePixel(p)), p.position, 0.02);
  });

  it("los cuerpos y los ítems van por el suelo; las luces conservan su profundidad", () => {
    const list = placements(room);
    const spawn = list.find((p) => p.key === "spawn:spawn")!;
    const moved = dragTo(spawn, [400, 950]);
    expect(moved[1]).toBe(spawn.position[1]);
    near(space.toPixels(moved, "body").px, [400, 950]);
    const lamp = list.find((p) => p.key === "light:desk-lamp")!;
    expect(dragTo(lamp, [100, 100])[2]).toBe(lamp.position[2]);
    const exit = list.find((p) => p.key === "transition:room-to-town")!;
    const slid = dragTo(exit, [985, 900]);
    expect(slid[1]).toBe(exit.position[1]);
    expect(slid[2]).toBeGreaterThan(exit.position[2]);
  });

  it("lo oculto no llega a la vista previa, y la cámara queda quieta", () => {
    const hidden = new Set(["light:desk-lamp", "plane:room-wall"]);
    const scene = previewScene(room, logic, hidden);
    expect(scene.lighting!.lights!.some((l) => l.id === "desk-lamp")).toBe(false);
    expect(scene.planes!.some((p) => p.id === "room-wall")).toBe(false);
    expect(scene.camera?.follow).toBeUndefined();
    expect(scene.lighting!.lights!.find((l) => l.id === "hallway-lamp")!.when).toEqual({ flag: "door.fixed" });
    expect(withoutHidden(room, new Set())).toBe(room);
  });

  it("las flags de la escena para ver sus estados", () => {
    expect(flagsOf(logic)).toEqual(expect.arrayContaining(["door.fixed", "semicolon.found", "exterior.night"]));
  });
});
