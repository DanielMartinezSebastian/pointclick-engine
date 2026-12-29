import { describe, expect, it } from "vitest";
import { exportDocument, parseDocument, type Shape } from "./geometry";
import { exportPlanes, importPlanes, mergePlanes, outlineShift, planeShift, rowToWorldZ, toPlanes, worldZToRow } from "./planes";

describe("planes of the editor", () => {
  const shape: Shape = { id: "room-door", kind: "polygon", points: [[.2, .2], [.4, .2], [.4, .8], [.2, .8]], plane: { depth: .6, baseRow: 825, image: "/assets/door.png" } };
  it("converts a row of the background to z without losing the block of planes on importing again", () => {
    const plane = toPlanes([shape])[0];
    expect(plane.baseZ).toBe(rowToWorldZ(825));
    expect(rowToWorldZ(worldZToRow(plane.baseZ!))).toBe(plane.baseZ);
    const text = exportPlanes([shape]);
    expect(exportPlanes(importPlanes(text))).toBe(text);
  });
  it("applies −depth by camera, and leaves the gap of a plane behind fixed", () => {
    expect(planeShift(.6, 2)).toBeCloseTo(-planeShift(-.6, 2));
    expect(outlineShift(shape, 2)).toBe(planeShift(.6, 2));
    expect(outlineShift({ ...shape, plane: { depth: -.6 } }, 2)).toBe(0);
  });
  it("keeps the plane data in JSON and does not change earlier formats", () => {
    const doc = { background: "bg-room.jpg", shapes: [shape] }, text = exportDocument(doc);
    expect(exportDocument(parseDocument(text))).toBe(text);
    const ordinary = { ...shape, plane: undefined };
    expect(JSON.parse(exportDocument({ ...doc, shapes: [ordinary] })).shapes[0]).not.toHaveProperty("plane");
  });
  it("merges without losing polylines, order or the original row", () => {
    const line: Shape = { id: "river", kind: "polyline", points: [[0, 0], [1, 1]], widths: [.1, .2] };
    expect(mergePlanes([shape, line], importPlanes(exportPlanes([shape])))).toEqual([shape, line]);
  });
  it("keeps planes without a mask, and focus/condition/living layer fields", () => {
    const value = [{ id: "vista", depth: -.4, image: "/assets/vista.png", focus: 2, when: { op: "flag", key: "open" }, living: { flow: { speed: .1 } } }];
    expect(toPlanes(importPlanes(JSON.stringify(value)))).toEqual(value);
  });
  it.each(["alert('no')", "planes: [] as never", '{"planes":[{"id":"bad","depth":-1}]}', '[{"id":"bad","depth":0,"mask":[[2,0],[0,0],[1,1]]}]'])
    ("rejects invalid code or data: %s", (text) => expect(() => importPlanes(text)).toThrow());
});
