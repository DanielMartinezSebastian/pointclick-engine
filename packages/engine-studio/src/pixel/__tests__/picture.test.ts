import { describe, expect, it } from "vitest";
import { contentBox, crop, enlargedBy, reducedBy, hasPlainBackground, hasVividBackground, isOpaque, relief, removeBackground, type Bitmap } from "../picture";
import { DEFAULTS, STYLES, forPicture, withStyle } from "../settings";

const paint = (width: number, height: number, pixel: (x: number, y: number) => readonly number[]): Bitmap => { const data = new Uint8ClampedArray(width * height * 4); for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(pixel(x, y), (y * width + x) * 4); return { width, height, data }; };
const WHITE = [250, 250, 250, 255], RED = [200, 40, 40, 255], alpha = (b: Bitmap, x: number, y: number) => b.data[(y * b.width + x) * 4 + 3];
/** A red ring, with the colour of the background inside too. */
const ring = paint(40, 30, (x, y) => { const d = Math.hypot(x - 20, y - 15); return d < 11 && d > 5 ? RED : WHITE; });

describe("the background of a picture", () => {
  it("is only taken for plain if it is the same all around", () => {
    expect(hasPlainBackground(ring)).toBe(true);
    expect(hasPlainBackground(paint(40, 30, (x) => [x * 6, 100, 100, 255]))).toBe(false);
    expect(hasPlainBackground(paint(8, 8, () => [0, 0, 0, 0]))).toBe(false);
  });
  it("goes from the edges in, and stays where the drawing encloses it", () => {
    const cut = removeBackground(ring, 12); expect(alpha(cut, 0, 0)).toBe(0); expect(alpha(cut, 20, 7)).toBe(255); expect(alpha(cut, 20, 15)).toBe(255); expect(alpha(ring, 0, 0)).toBe(255); expect(isOpaque(cut)).toBe(false);
  });
  it("a colour made to be cut out goes from the inside too", () => {
    const magenta = paint(40, 30, (x, y) => { const d = Math.hypot(x - 20, y - 15); return d < 11 && d > 5 ? [40, 90, 40, 255] : [255, 0, 255, 255]; });
    expect([hasVividBackground(magenta), hasVividBackground(ring)]).toEqual([true, false]); expect(alpha(removeBackground(magenta, 12), 20, 15)).toBe(255); expect(alpha(removeBackground(magenta, 12, true), 20, 15)).toBe(0); expect(alpha(removeBackground(magenta, 12, true), 20, 7)).toBe(255);
  });
  it("the more tolerance, the more goes", () => {
    const fade = paint(30, 30, (x, y) => { const v = 250 - Math.max(0, 14 - Math.max(Math.abs(x - 15), Math.abs(y - 15))) * 12; return [v, v, v, 255]; }), left = (t: number) => removeBackground(fade, t).data.filter((v, i) => i % 4 === 3 && v > 0).length;
    expect(left(5)).toBeGreaterThan(left(30)); expect(left(30)).toBeGreaterThan(left(60));
  });
  it("what is left is cut to its box", () => {
    const cut = removeBackground(ring, 12), box = contentBox([cut]), out = crop(cut, box); expect(box.width).toBeLessThan(22); expect([out.width, out.height]).toEqual([box.width, box.height]); expect(contentBox([out])).toEqual({ x: 0, y: 0, width: box.width, height: box.height });
    expect(contentBox([paint(5, 4, () => [0, 0, 0, 0])])).toEqual({ x: 0, y: 0, width: 5, height: 4 });
  });
});

describe("pixel art that has been enlarged", () => {
  const small = paint(24, 20, (x, y) => ((x * 7 + y * 5) % 3 ? [x * 9, 200 - y * 8, (x * y) % 200, 255] : [0, 0, 0, 0])), large = (across: number, down: number, noise = 0) => paint(24 * across, 20 * down, (x, y) => { const i = (Math.floor(y / down) * 24 + Math.floor(x / across)) * 4; return [0, 1, 2, 3].map((c) => small.data[i + c]! + (c < 3 ? ((x * 13 + y * 7) % 3) * noise : 0)); });
  it("goes back to its size, exactly", () => { for (const [a, d] of [[4, 4], [3, 3], [5, 6]] as [number, number][]) { expect(enlargedBy(large(a, d))).toEqual([a, d]); expect(reducedBy(large(a, d), [a, d])).toEqual(small); } });
  it("a little noise does not hide it", () => { expect(enlargedBy(large(4, 4, 3))).toEqual([4, 4]); });
  it("nothing else is taken for it", () => {
    expect(enlargedBy(small)).toEqual([1, 1]); expect(enlargedBy(ring)).toEqual([1, 1]);
    expect(enlargedBy(paint(180, 120, (x, y) => (x >= 60 && x < 120 && y >= 40 && y < 80 ? RED : WHITE)))).toEqual([1, 1]);
  });
});

describe("relief", () => {
  const disc = paint(60, 60, (x, y) => Math.hypot(x - 30, y - 30) < 24 ? RED : [0, 0, 0, 0]), at = (b: Bitmap, x: number, y: number) => [0, 1, 2].map((c) => b.data[(y * 60 + x) * 4 + c]! / 127.5 - 1);
  it("a silhouette swells: each side faces its own way, and the middle faces the viewer", () => {
    const n = relief(disc, 50); expect(at(n, 10, 30)[0]).toBeLessThan(-.2); expect(at(n, 50, 30)[0]).toBeGreaterThan(.2); expect(at(n, 30, 10)[1]).toBeGreaterThan(.2); expect(at(n, 30, 50)[1]).toBeLessThan(-.2); expect(at(n, 30, 30)[2]).toBeGreaterThan(.98);
    for (let i = 0; i < 60; i++) expect(Math.hypot(...at(n, i, 30))).toBeCloseTo(1, 1);
  });
  it("without any, it is flat", () => { const n = relief(disc, 0); expect([...n.data.slice(0, 4)]).toEqual([128, 128, 255, 255]); expect(new Set(n.data).size).toBe(2); });
});

it("no style lights a picture again, or puts a line around a whole one", () => {
  for (const style of STYLES) {
    const styled = withStyle(DEFAULTS, style.settings), whole = forPicture(styled, true), cut = forPicture(styled, false);
    expect([whole.shading, whole.ditherMode, whole.innerLines, whole.outline], style.id).toEqual(["flat", "color", 0, "none"]); expect(cut.outline).toBe(styled.outline); expect(whole.palette).toBe(styled.palette);
  }
});
