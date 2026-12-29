import { describe, expect, it } from "vitest";
import { denormalize, exportDocument, insertVertex, nearestEdge, normalize, parseDocument, pointInPolygon, snapPoint, type Shape } from "./geometry";

describe("normalised geometry of the editor", () => {
  const square: Shape = { id: "hueco", kind: "polygon", points: [[.1, .1], [.9, .1], [.9, .9], [.1, .9]] };
  it("converts coordinates, limits them to the background and snaps to pixels", () => {
    expect(normalize([960, 270], 1920, 1080)).toEqual([.5, .25]);
    expect(denormalize([.5, .25], 1920, 1080)).toEqual([960, 270]);
    expect(normalize([-10, 3000], 1920, 1080)).toEqual([0, 1]);
    expect(() => normalize([1, 1], 0, 0)).toThrow();
    expect(snapPoint([.12345, .54321], 100, 100)).toEqual([.12, .54]);
  });
  it("inserts on the closing edge without mutating the polygon", () => {
    const inserted = insertVertex(square, [.09, .5], 1920, 1080);
    expect(inserted.index).toBe(4);
    expect(inserted.shape.points[4][0]).toBeCloseTo(.1);
    expect(inserted.shape.points[4][1]).toBeCloseTo(.5);
    expect(square.points).toHaveLength(4);
  });
  it("measures distances with the proportions of the background and interpolates widths", () => {
    const line: Shape = { id: "río", kind: "polyline", points: [[0, 0], [1, 0], [1, 1]], widths: [.1, .3, .5] };
    const result = insertVertex(line, [.5, .01], 1920, 1080);
    expect(result.index).toBe(1);
    expect(result.shape.widths?.[1]).toBeCloseTo(.2);
    expect(nearestEdge([[0, 0], [0, 0]], [.1, .1], false).distance).toBeCloseTo(Math.hypot(.1, .1));
    expect(nearestEdge([], [.5, .5], true).index).toBe(-1);
  });
  it("tells inside, edge, outside and concave polygons", () => {
    expect(pointInPolygon([.5, .5], square.points)).toBe(true);
    expect(pointInPolygon([.1, .5], square.points)).toBe(true);
    expect(pointInPolygon([0, .5], square.points)).toBe(false);
    expect(pointInPolygon([.5, .5], [])).toBe(false);
    const concave: [number, number][] = [[0, 0], [1, 0], [.5, .5], [1, 1], [0, 1]];
    expect(pointInPolygon([.9, .5], concave)).toBe(false);
    expect(pointInPolygon([.2, .5], concave)).toBe(true);
  });
  it("redondea a cuatro decimales y preserva el intercambio JSON", () => {
    const document = { background: "bg-heap.jpg", shapes: [{ ...square, points: [[.123456, .987654] as [number, number]] }] };
    const text = exportDocument(document);
    expect(parseDocument(text).shapes[0].points).toEqual([[.1235, .9877]]);
    expect(exportDocument(parseDocument(text))).toBe(text);
  });
  it.each([
    "no es json", "null", '{}', '{"background":"x","shapes":[{}]}',
    '{"background":"x","shapes":[{"id":"a","kind":"polygon","points":[[1.1,0]]}]}',
    '{"background":"x","shapes":[{"id":"a","kind":"polyline","points":[[0,0]],"widths":[]}]}',
    '{"background":"x","shapes":[{"id":"a","kind":"otro","points":[]}]}',
    '{"background":"x","shapes":[{"id":"a","kind":"polygon","points":[]},{"id":"a","kind":"polygon","points":[]}]}',
  ])("rejects invalid documents: %s", (text) => { expect(() => parseDocument(text)).toThrow(); });
});
