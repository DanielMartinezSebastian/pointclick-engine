import { describe, expect, it } from "vitest";
import { validateContent } from "@pointclick-engine/engine-core";
import { ADVENTURE_CONTENT } from "../adventure-content";
import { loadLayout } from "../adventure-content/scene-layouts";
import { ADVENTURE_LAYOUT_LOGIC } from "../adventure-content/scenes";
import { add, batch, duplicate, move, remove } from "./commands";
import { createHistory, push, seal, undo } from "./history";
import { editablePolygons, handlePixel, moveByPixels, placements, polygonPixel, polygonPoint } from "./placement";
import { logicFor, sceneFromLayout } from "./sceneDoc";
import { newEntity, TEMPLATES } from "./templates";

const room = loadLayout("adv-room");
const logic = ADVENTURE_LAYOUT_LOGIC.find((l) => l.id === "adv-room")!;
const context = { itemIds: ["duck-beak"], sceneIds: ["adv-room", "adv-town"], characterIds: ["glitch"] };

describe("crear desde plantillas (21.15)", () => {
  it.each(TEMPLATES.map((t) => [t.id] as const))("%s: id libre y la escena sigue sin errores", (templateId) => {
    const { ref, entity } = newEntity(room, templateId, context);
    const doc = add(room, ref.kind, entity).apply(room);
    expect(newEntity(doc, templateId, context).ref.id).not.toBe(ref.id);
    const scenes = ADVENTURE_CONTENT.scenes.map((s) => (s.id === "adv-room" ? sceneFromLayout(logic, doc) : s));
    expect(validateContent({ ...ADVENTURE_CONTENT, scenes }).filter((i) => i.severity === "error")).toEqual([]);
  });
});

describe("lotes y selección múltiple (21.10)", () => {
  it("borrar dos de la misma lista en un paso; deshacer los devuelve", () => {
    const [a, b] = room.lighting!.lights!;
    const command = batch(room, "Borrar 2", "delete", [
      (d) => remove(d, { kind: "light", id: a!.id }),
      (d) => remove(d, { kind: "light", id: b!.id }),
    ]);
    const out = command.apply(room);
    expect(out.lighting!.lights!.map((l) => l.id)).not.toContain(a!.id);
    expect(out.lighting!.lights!.map((l) => l.id)).not.toContain(b!.id);
    expect(command.revert(out)).toEqual(room);
  });

  it("un arrastre de varios es un paso y mueve a todos lo mismo en pantalla", () => {
    const list = placements(room).filter((p) => p.ref.kind === "light").slice(0, 2);
    let h = createHistory(room);
    for (let i = 1; i <= 5; i++) {
      const moves = moveByPixels(list, [i * 10, 0]);
      h = push(h, batch(h.doc, "Mover 2", "drag", moves.map(({ placement, position }) => (d) => move(d, placement.ref, position))), { coalesce: "drag" });
    }
    expect(h.past).toHaveLength(1);
    const moved = placements(h.doc).filter((p) => p.ref.kind === "light").slice(0, 2);
    moved.forEach((p, i) => expect(handlePixel(p)[0] - handlePixel(list[i]!)[0]).toBeCloseTo(50, 0));
    expect(undo(seal(h)).doc).toEqual(room);
  });

  it("duplicar varios deja copias con id nuevo detrás de cada original", () => {
    const ids = room.planes!.slice(0, 2).map((p) => p.id);
    const out = batch(room, "Duplicar", "dup", ids.map((id) => (d) => duplicate(d, { kind: "plane", id }))).apply(room);
    expect(out.planes).toHaveLength(room.planes!.length + 2);
  });
});

describe("polígonos (21.11) y lógica", () => {
  it("la zona transitable y las máscaras se editan; píxel y punto van y vuelven", () => {
    const ground = editablePolygons(room, "ground:ground");
    expect(ground[0]!.path).toEqual(["ground", "walkable", "outline"]);
    const p = ground[0]!.points[3]!;
    const back = polygonPoint(ground[0]!, polygonPixel(ground[0]!, p));
    expect(back[0]).toBeCloseTo(p[0], 1);
    expect(back[1]).toBeCloseTo(p[1], 1);
    const frame = editablePolygons(room, "plane:room-door-frame");
    expect(frame.map((x) => x.key)).toEqual(["mask", "silhouette"]);
    expect(polygonPoint(frame[0]!, [2000, -5])).toEqual([1, 0]);
    expect(editablePolygons(room, "shadow-wall:room-back-wall").map((x) => x.closed)).toEqual([true, false]);
  });

  it("logicFor dice qué tiene lógica en scenes.ts (no se borra desde el editor)", () => {
    expect(logicFor(logic, "hotspot", "computer")).toHaveProperty("verbs");
    expect(logicFor(logic, "light", "desk-lamp")).toBeUndefined();
    expect(logicFor(logic, "wall", "wall-0")).toHaveProperty("when");
  });
});
