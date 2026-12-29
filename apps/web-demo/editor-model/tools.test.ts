import { describe, expect, it } from "vitest";
import { validateContent } from "@pointclick-engine/engine-core";
import { ADVENTURE_CONTENT } from "../adventure-content";
import { loadLayout } from "../adventure-content/scene-layouts";
import { ADVENTURE_LAYOUT_LOGIC } from "../adventure-content/scenes";
import { add, batch, duplicate, move, remove } from "./commands";
import { createHistory, push, seal, undo } from "./history";
import { editablePolygons, editHandles, encodePolygon, handlePixel, moveByPixels, placements, polygonPixel, polygonPoint } from "./placement";
import { logicFor, sceneFromLayout } from "./sceneDoc";
import { newEntity, TEMPLATES } from "./templates";

const room = loadLayout("adv-room");
const logic = ADVENTURE_LAYOUT_LOGIC.find((l) => l.id === "adv-room")!;
const context = { itemIds: ["duck-beak"], sceneIds: ["adv-room", "adv-town"], characterIds: ["glitch"] };

describe("creating from templates", () => {
  it.each(TEMPLATES.map((t) => [t.id] as const))("%s: a free id, and the scene still has no errors", (templateId) => {
    const { ref, entity } = newEntity(room, templateId, context);
    const doc = add(room, ref.kind, entity).apply(room);
    expect(newEntity(doc, templateId, context).ref.id).not.toBe(ref.id);
    const scenes = ADVENTURE_CONTENT.scenes.map((s) => (s.id === "adv-room" ? sceneFromLayout(logic, doc) : s));
    expect(validateContent({ ...ADVENTURE_CONTENT, scenes }).filter((i) => i.severity === "error")).toEqual([]);
  });
});

describe("batches and multiple selection", () => {
  it("deleting two of the same list in one step; undoing brings them back", () => {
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

  it("a drag of several is one step, and moves all of them the same on the screen", () => {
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

  it("duplicating several leaves copies with a new id after each original", () => {
    const ids = room.planes!.slice(0, 2).map((p) => p.id);
    const out = batch(room, "Duplicar", "dup", ids.map((id) => (d) => duplicate(d, { kind: "plane", id }))).apply(room);
    expect(out.planes).toHaveLength(room.planes!.length + 2);
  });
});

describe("polygons and logic", () => {
  it("the walkable area and the masks can be edited; pixel and point go there and back", () => {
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

  it("logicFor says what has logic in scenes.ts (it is not deleted from the editor)", () => {
    expect(logicFor(logic, "hotspot", "computer")).toHaveProperty("verbs");
    expect(logicFor(logic, "light", "desk-lamp")).toBeUndefined();
    expect(logicFor(logic, "wall", "wall-0")).toHaveProperty("when");
  });
});

describe("editing handles", () => {
  const near = (a: number, b: number, d = 0.06) => expect(Math.abs(a - b)).toBeLessThan(d);
  const at = (doc: typeof room, key: string, id: string) => editHandles(doc, key).find((h) => h.id === id)!;

  it("dropping a handle where it is leaves the value the same", () => {
    for (const key of ["hotspot:computer", "transition:room-to-town", "wall:wall-0", "light:desk-lamp", "overlay:bed-empty"]) {
      for (const handle of editHandles(room, key)) {
        const { path, value } = handle.apply(handle.pixel);
        const current = path.reduce<unknown>((o, k) => (o as Record<string | number, unknown>)[k], room);
        if (typeof value === "number") near(value, current as number);
        else if (Array.isArray(value)) (value as number[]).forEach((v, i) => near(v, (current as number[])[i]!, 0.02));
      }
    }
  });

  it("the height of a floor box grows without leaving the floor", () => {
    const handle = at(room, "transition:room-to-town", "size-y");
    const { value } = handle.apply([handle.pixel[0], handle.pixel[1] - 100]) as { value: { position: number[]; halfSize: number[] } };
    const t = room.transitions![0]!;
    near(value.position[1] - value.halfSize[1], t.position[1] - t.halfSize[1], 0.02);
    expect(value.halfSize[1]).toBeGreaterThan(t.halfSize[1]);
  });

  it("the radius of a light and the approach of a hotspot", () => {
    const radius = at(room, "light:desk-lamp", "radius");
    expect(radius.apply([radius.pixel[0] + 100, radius.pixel[1]]).value).toBeGreaterThan(room.lighting!.lights![0]!.radius);
    expect(at(room, "hotspot:computer", "approach").apply([700, 900]).path).toEqual(["hotspots", 0, "approach"]);
  });
});

describe("living routes and scale by depth", () => {
  const heap = loadLayout("adv-heap");

  it("the channel and the route of glyphs of the river are edited in coordinates of their image, and keep one width per point", () => {
    const routes = editablePolygons(heap, "plane:heap-vista").filter((p) => p.key.startsWith("living-"));
    expect(routes.map((r) => r.key)).toEqual(["living-flow", "living-glyphs"]);
    const flow = routes[0]!;
    const p = flow.points[2]!;
    const back = polygonPoint(flow, polygonPixel(flow, p));
    expect(back[0]).toBeCloseTo(p[0], 3);
    expect(back[1]).toBeCloseTo(p[1], 3);
    const inserted = flow.points.slice();
    inserted.splice(3, 0, [0.5, 0.5]);
    const { path, value } = encodePolygon(flow, inserted, { insert: 3 });
    expect(path).toEqual(["planes", 0, "living", "flow", "path"]);
    const route = value as { points: number[][]; widths: number[] };
    expect(route.widths).toHaveLength(route.points.length);
  });

  it("the far and near rows of the scale are dragged along the floor", () => {
    const handles = editHandles(room, "depth-scale:depth-scale");
    expect(handles.map((h) => h.id)).toEqual(["depth-far", "depth-near"]);
    const far = handles[0]!;
    expect(far.apply(far.pixel).value).toBeCloseTo(room.depthScale!.far.z, 1);
    expect(far.apply([far.pixel[0], far.pixel[1] + 50]).value).toBeGreaterThan(room.depthScale!.far.z);
  });
});
