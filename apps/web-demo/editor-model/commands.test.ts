import { describe, expect, it } from "vitest";
import { adventureScenes } from "../adventure-content/scenes";
import { add, duplicate, freeId, move, moveVertex, remove, reorder, setProperty, type Command } from "./commands";
import { canRedo, canUndo, createHistory, push, redo, seal, undo } from "./history";
import { docFromScene, entities, type SceneDoc } from "./sceneDoc";
import { EMPTY_SELECTION, pruneSelection, select } from "./selection";

/** Congelado: si un comando mutara el documento de entrada, la prueba lanzaría. */
function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value)) deepFreeze(v);
  }
  return value;
}
const fresh = (id: string) => deepFreeze(docFromScene(adventureScenes.find((s) => s.id === id)!));
const room = fresh("adv-room");
const backlog = fresh("adv-backlog");
const snapshot = (doc: SceneDoc) => JSON.stringify(doc);

const cases: [string, SceneDoc, (doc: SceneDoc) => Command][] = [
  ["mover una luz", room, (d) => move(d, { kind: "light", id: "desk-lamp" }, [1, 2, 3])],
  ["mover un ítem", room, (d) => move(d, { kind: "item", id: d.items![0].id }, [0, -1.65, 5])],
  ["mover el inicio", room, (d) => move(d, { kind: "spawn", id: "spawn" }, [0, 0, 9])],
  ["mover un vértice", room, (d) => moveVertex(d, ["ground", "walkable", "outline"], 0, [1, 1])],
  ["cambiar una propiedad anidada", room, (d) => setProperty(d, { kind: "light", id: "desk-lamp" }, ["halo", "strength"], 0.3)],
  ["quitar una propiedad", room, (d) => setProperty(d, { kind: "light", id: "desk-lamp" }, ["profile"], undefined)],
  ["cambiar el fondo", room, (d) => setProperty(d, { kind: "background", id: "background" }, ["background"], "/otro.png")],
  ["añadir una luz", room, (d) => add(d, "light", { ...d.lighting!.lights![0], id: "nueva" })],
  ["añadir partículas donde no hay lista", room, (d) => add(d, "particles", { id: "polvo" })],
  ["añadir una pared de sombra a una escena sin ellas", backlog, (d) => add(d, "shadow-wall", { id: "sw" })],
  ["duplicar un plano", room, (d) => duplicate(d, { kind: "plane", id: d.planes![2].id })],
  ["borrar un hotspot", room, (d) => remove(d, { kind: "hotspot", id: d.hotspots![0].id })],
  ["reordenar un plano", room, (d) => reorder(d, { kind: "plane", id: d.planes![0].id }, 5)],
];

describe("comandos (21.02)", () => {
  it.each(cases)("%s: aplicar y revertir es la identidad, sin mutar", (_, doc, make) => {
    const before = snapshot(doc);
    const command = make(doc);
    const applied = command.apply(doc);
    expect(snapshot(applied)).not.toBe(before);
    expect(command.revert(applied)).toEqual(doc);
    expect(snapshot(command.revert(applied))).toBe(before);
    expect(snapshot(doc)).toBe(before);
  });

  it("lo que no se toca se comparte (copia solo la ruta)", () => {
    const out = move(room, { kind: "light", id: "desk-lamp" }, [1, 2, 3]).apply(room);
    expect(out.planes).toBe(room.planes);
    expect(out.lighting!.lights![1]).toBe(room.lighting!.lights![1]);
  });

  it("duplicar busca un id libre y queda detrás del original", () => {
    const id = room.planes![2].id;
    const out = duplicate(room, { kind: "plane", id }).apply(room);
    expect(out.planes![3].id).toBe(freeId(room, "plane", id));
    expect(() => add(room, "plane", { id })).toThrow();
  });
});

describe("historial (21.02)", () => {
  const lamp = { kind: "light", id: "desk-lamp" } as const;

  it("un arrastre de 30 movimientos es un paso", () => {
    let h = createHistory(room);
    for (let i = 1; i <= 30; i++) h = push(h, move(h.doc, lamp, [i, 0, 0]), { coalesce: "drag" });
    expect(h.past).toHaveLength(1);
    expect(h.doc.lighting!.lights!.find((l) => l.id === "desk-lamp")!.position).toEqual([30, 0, 0]);
    h = undo(h);
    expect(h.doc).toEqual(room);
    h = redo(h);
    expect(h.doc.lighting!.lights!.find((l) => l.id === "desk-lamp")!.position).toEqual([30, 0, 0]);
  });

  it("al soltar (seal) el siguiente arrastre es otro paso; sin clave, cada comando es un paso", () => {
    let h = push(createHistory(room), move(room, lamp, [1, 0, 0]), { coalesce: "drag" });
    h = seal(h);
    h = push(h, move(h.doc, lamp, [2, 0, 0]), { coalesce: "drag" });
    h = push(h, move(h.doc, lamp, [3, 0, 0]));
    h = push(h, move(h.doc, lamp, [4, 0, 0]));
    expect(h.past).toHaveLength(4);
  });

  it("deshacer y rehacer recorren todo; un comando nuevo borra el futuro", () => {
    let h = createHistory(room);
    h = push(h, remove(h.doc, { kind: "hotspot", id: room.hotspots![0].id }));
    h = push(h, add(h.doc, "particles", { id: "polvo" }));
    h = undo(undo(h));
    expect(h.doc).toEqual(room);
    expect([canUndo(h), canRedo(h)]).toEqual([false, true]);
    h = redo(h);
    h = push(h, move(h.doc, lamp, [0, 0, 0]));
    expect(canRedo(h)).toBe(false);
    expect(undo(h)).not.toBe(h);
  });
});

describe("selección (21.02)", () => {
  it("una, varias con Mayús, y se limpia si su entidad desaparece", () => {
    const hotspot = { kind: "hotspot", id: room.hotspots![0].id } as const;
    const lamp = { kind: "light", id: "desk-lamp" } as const;
    let s = select(EMPTY_SELECTION, lamp);
    s = select(s, hotspot, { additive: true });
    expect(s).toEqual({ keys: ["light:desk-lamp", `hotspot:${hotspot.id}`], active: `hotspot:${hotspot.id}` });
    const doc = remove(room, hotspot).apply(room);
    expect(pruneSelection(s, doc)).toEqual({ keys: ["light:desk-lamp"], active: "light:desk-lamp" });
    expect(pruneSelection(s, room)).toBe(s);
    expect(select(s, lamp, { additive: true }).keys).toEqual([`hotspot:${hotspot.id}`]);
    expect(entities(room).some((e) => e.kind === "hotspot" && e.id === hotspot.id)).toBe(true);
  });
});
