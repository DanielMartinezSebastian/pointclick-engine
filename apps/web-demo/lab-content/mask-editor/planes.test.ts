import { describe, expect, it } from "vitest";
import { exportDocument, parseDocument, type Shape } from "./geometry";
import { exportPlanes, importPlanes, mergePlanes, outlineShift, planeShift, rowToWorldZ, toPlanes, worldZToRow } from "./planes";

describe("planos del editor", () => {
  const shape: Shape = { id: "room-door", kind: "polygon", points: [[.2, .2], [.4, .2], [.4, .8], [.2, .8]], plane: { depth: .6, baseRow: 825, image: "/assets/door.png" } };
  it("convierte fila de fondo a z sin perder el bloque de planos al reimportar", () => {
    const plane = toPlanes([shape])[0];
    expect(plane.baseZ).toBe(rowToWorldZ(825));
    expect(rowToWorldZ(worldZToRow(plane.baseZ!))).toBe(plane.baseZ);
    const text = exportPlanes([shape]);
    expect(exportPlanes(importPlanes(text))).toBe(text);
  });
  it("aplica −depth por cámara y deja fijo el hueco de un plano trasero", () => {
    expect(planeShift(.6, 2)).toBeCloseTo(-planeShift(-.6, 2));
    expect(outlineShift(shape, 2)).toBe(planeShift(.6, 2));
    expect(outlineShift({ ...shape, plane: { depth: -.6 } }, 2)).toBe(0);
  });
  it("conserva los datos de plano en JSON y no altera formatos anteriores", () => {
    const doc = { background: "bg-room.jpg", shapes: [shape] }, text = exportDocument(doc);
    expect(exportDocument(parseDocument(text))).toBe(text);
    const ordinary = { ...shape, plane: undefined };
    expect(JSON.parse(exportDocument({ ...doc, shapes: [ordinary] })).shapes[0]).not.toHaveProperty("plane");
  });
  it("fusiona sin perder polilíneas, orden ni la fila original equivalente", () => {
    const line: Shape = { id: "river", kind: "polyline", points: [[0, 0], [1, 1]], widths: [.1, .2] };
    expect(mergePlanes([shape, line], importPlanes(exportPlanes([shape])))).toEqual([shape, line]);
  });
  it("conserva planos sin máscara y campos de foco/condición/capa viva", () => {
    const value = [{ id: "vista", depth: -.4, image: "/assets/vista.png", focus: 2, when: { op: "flag", key: "open" }, living: { flow: { speed: .1 } } }];
    expect(toPlanes(importPlanes(JSON.stringify(value)))).toEqual(value);
  });
  it.each(["alert('no')", "planes: [] as never", '{"planes":[{"id":"bad","depth":-1}]}', '[{"id":"bad","depth":0,"mask":[[2,0],[0,0],[1,1]]}]'])
    ("rechaza código o datos inválidos: %s", (text) => expect(() => importPlanes(text)).toThrow());
});
