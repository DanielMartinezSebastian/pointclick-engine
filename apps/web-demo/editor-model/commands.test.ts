import { describe, expect, it } from "vitest";
import { adventureScenes } from "../adventure-content/scenes";
import { add, duplicate, freeId, move, moveVertex, remove, reorder, setProperty, type Command } from "./commands";
import { canRedo, canUndo, createHistory, push, redo, seal, undo } from "./history";
import { docFromScene, entities, type SceneDoc } from "./sceneDoc";
import { EMPTY_SELECTION, pruneSelection, select } from "./selection";

/** Frozen: if a command mutated the input document, the test would throw. */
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
  ["moving a light", room, (d) => move(d, { kind: "light", id: "desk-lamp" }, [1, 2, 3])],
  ["moving an item", room, (d) => move(d, { kind: "item", id: d.items![0].id }, [0, -1.65, 5])],
  ["moving the start", room, (d) => move(d, { kind: "spawn", id: "spawn" }, [0, 0, 9])],
  ["moving a vertex", room, (d) => moveVertex(d, ["ground", "walkable", "outline"], 0, [1, 1])],
  ["changing a nested property", room, (d) => setProperty(d, { kind: "light", id: "desk-lamp" }, ["halo", "strength"], 0.3)],
  ["removing a property", room, (d) => setProperty(d, { kind: "light", id: "desk-lamp" }, ["profile"], undefined)],
  ["changing the background", room, (d) => setProperty(d, { kind: "background", id: "background" }, ["background"], "/otro.png")],
  ["adding a light", room, (d) => add(d, "light", { ...d.lighting!.lights![0], id: "nueva" })],
  ["adding particles where there is no list", room, (d) => add(d, "particles", { id: "polvo" })],
  ["adding a shadow wall to a scene without any", backlog, (d) => add(d, "shadow-wall", { id: "sw" })],
  ["duplicar un plano", room, (d) => duplicate(d, { kind: "plane", id: d.planes![2].id })],
  ["borrar un hotspot", room, (d) => remove(d, { kind: "hotspot", id: d.hotspots![0].id })],
  ["reordenar un plano", room, (d) => reorder(d, { kind: "plane", id: d.planes![0].id }, 5)],
];

describe("comandos (21.02)", () => {
  it.each(cases)("%s: applying and undoing is the identity, without mutating", (_, doc, make) => {
    const before = snapshot(doc);
    const command = make(doc);
    const applied = command.apply(doc);
    expect(snapshot(applied)).not.toBe(before);
    expect(command.revert(applied)).toEqual(doc);
    expect(snapshot(command.revert(applied))).toBe(before);
    expect(snapshot(doc)).toBe(before);
  });

  it("what is not touched is shared (it only copies the path)", () => {
    const out = move(room, { kind: "light", id: "desk-lamp" }, [1, 2, 3]).apply(room);
    expect(out.planes).toBe(room.planes);
    expect(out.lighting!.lights![1]).toBe(room.lighting!.lights![1]);
  });

  it("duplicating finds a free id and goes after the original", () => {
    const id = room.planes![2].id;
    const out = duplicate(room, { kind: "plane", id }).apply(room);
    expect(out.planes![3].id).toBe(freeId(room, "plane", id));
    expect(() => add(room, "plane", { id })).toThrow();
  });
});

describe("historial (21.02)", () => {
  const lamp = { kind: "light", id: "desk-lamp" } as const;

  it("a drag of 30 movements is one step", () => {
    let h = createHistory(room);
    for (let i = 1; i <= 30; i++) h = push(h, move(h.doc, lamp, [i, 0, 0]), { coalesce: "drag" });
    expect(h.past).toHaveLength(1);
    expect(h.doc.lighting!.lights!.find((l) => l.id === "desk-lamp")!.position).toEqual([30, 0, 0]);
    h = undo(h);
    expect(h.doc).toEqual(room);
    h = redo(h);
    expect(h.doc.lighting!.lights!.find((l) => l.id === "desk-lamp")!.position).toEqual([30, 0, 0]);
  });

  it("after letting go (seal) the next drag is another step; without a key, each command is one", () => {
    let h = push(createHistory(room), move(room, lamp, [1, 0, 0]), { coalesce: "drag" });
    h = seal(h);
    h = push(h, move(h.doc, lamp, [2, 0, 0]), { coalesce: "drag" });
    h = push(h, move(h.doc, lamp, [3, 0, 0]));
    h = push(h, move(h.doc, lamp, [4, 0, 0]));
    expect(h.past).toHaveLength(4);
  });

  it("undo and redo go through everything; a new command deletes the future", () => {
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

describe("selection", () => {
  it("one, several with Shift, and it is cleared if its entity disappears", () => {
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
