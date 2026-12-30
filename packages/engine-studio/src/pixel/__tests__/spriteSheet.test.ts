import { describe, expect, it } from "vitest";
import { removeBackground, type Bitmap } from "../picture";
import { cutsOf, detectSheet, goesOn, slice, type Box } from "../spriteSheet";

const blank = (width: number, height: number): Bitmap => ({ width, height, data: new Uint8ClampedArray(width * height * 4) });
const fill = (b: Bitmap, box: Box, colour = [200, 60, 40, 255]) => { for (let y = box.y; y < box.y + box.height; y++) for (let x = box.x; x < box.x + box.width; x++) b.data.set(colour, (y * b.width + x) * 4); };
/** A figure of 14 x 24 with a leg that moves, in cells of 32 x 32. `lengths`: how many frames each row has. */
function walkers(lengths: number[], columns = Math.max(...lengths)): Bitmap {
  const b = blank(columns * 32, lengths.length * 32);
  lengths.forEach((n, r) => { for (let c = 0; c < n; c++) { fill(b, { x: c * 32 + 9, y: r * 32 + 5, width: 14, height: 20 }); fill(b, { x: c * 32 + 9 + (c % 3) * 4, y: r * 32 + 25, width: 5, height: 4 }); } }); return b;
}

describe("telling a sprite sheet", () => {
  it("finds the columns and the rows", () => {
    expect(detectSheet(walkers([8]))).toEqual({ sheet: "grid", columns: 8, rows: 1 });
    expect(detectSheet(walkers([6, 6, 6, 6]))).toEqual({ sheet: "grid", columns: 6, rows: 4 });
    expect(detectSheet(walkers([4, 7, 2]))).toEqual({ sheet: "grid", columns: 7, rows: 3 });
  });
  it("a single drawing is not one, nor are different things together", () => {
    expect(detectSheet(walkers([1])).sheet).toBe("none"); expect(detectSheet(blank(64, 64)).sheet).toBe("none");
    const still = blank(200, 100); fill(still, { x: 4, y: 10, width: 90, height: 80 }); fill(still, { x: 110, y: 70, width: 12, height: 20 }); fill(still, { x: 150, y: 30, width: 6, height: 60 }); expect(detectSheet(still).sheet).toBe("none");
    const photo = blank(320, 180); fill(photo, { x: 0, y: 0, width: 320, height: 180 }); expect(detectSheet(photo).sheet).toBe("none");
  });
  it("drawings placed by eye are cut one by one, without the specks", () => {
    const b = blank(211, 90); [[3, 4, 20, 34], [31, 6, 26, 32], [70, 2, 18, 36], [101, 5, 22, 33], [5, 50, 21, 33], [40, 52, 24, 31]].forEach(([x, y, width, height]) => fill(b, { x: x!, y: y!, width: width!, height: height! })); fill(b, { x: 180, y: 20, width: 3, height: 3 });
    const found = detectSheet(b); expect(found.sheet).toBe("pieces"); const cuts = cutsOf(b, found); expect(cuts.map((r) => r.length)).toEqual([4, 2]); expect(cuts[0]![1]).toEqual({ x: 31, y: 6, width: 26, height: 32 });
  });
  it("puts up with a margin, a gap and a sword that crosses into the next cell", () => {
    const b = blank(8 * 16, 7 * 16); [[0, 6], [1, 6], [2, 6], [3, 6], [4, 3]].forEach(([r, n]) => { for (let c = 0; c < n!; c++) if (r !== 2 || c !== 4) fill(b, { x: 18 + c * 16, y: 17 + r! * 16, width: 11, height: 14 }); }); fill(b, { x: 29, y: 70, width: 5, height: 2 });
    const found = detectSheet(b); expect(found).toEqual({ sheet: "grid", columns: 8, rows: 7 }); expect(cutsOf(b, found).map((r) => r.length)).toEqual([6, 6, 5, 6, 3]);
  });
  it("something that falls apart is still an animation", () => {
    const b = blank(9 * 32, 32); for (let c = 0; c < 9; c++) for (let k = 0; k < (c < 4 ? 1 : 5); k++) fill(b, c < 4 ? { x: c * 32 + 8, y: 6, width: 16, height: 24 } : { x: c * 32 + 4 + k * 5 % 22, y: 4 + k * 7 % 24, width: 10 - c, height: 10 - c });
    expect(detectSheet(b)).toEqual({ sheet: "grid", columns: 9, rows: 1 });
  });
  it("works on a plain background once it is removed", () => {
    const b = walkers([5, 5]); for (let i = 0; i < b.data.length; i += 4) if (!b.data[i + 3]) b.data.set([255, 0, 255, 255], i);
    expect(detectSheet(b).sheet).toBe("none"); expect(detectSheet(removeBackground(b, 12))).toEqual({ sheet: "grid", columns: 5, rows: 2 });
  });
});

describe("cutting it", () => {
  it("the empty cells at the end of a row are not frames", () => { expect(cutsOf(walkers([4, 7, 2]), { sheet: "grid", columns: 7, rows: 3 }).map((r) => r.length)).toEqual([4, 7, 2]); });
  it("in a grid nobody moves from where they were in their cell", () => {
    const b = walkers([3]), [row] = slice(b, cutsOf(b, { sheet: "grid", columns: 3, rows: 1 })); expect(row).toHaveLength(3);
    row!.forEach((f, i) => { expect([f.width, f.height]).toEqual([32, 32]); for (let y = 0; y < 32; y++) expect(f.data.slice(y * 128, y * 128 + 128)).toEqual(b.data.slice((y * 96 + i * 32) * 4, (y * 96 + i * 32) * 4 + 128)); });
  });
  it("loose drawings share their feet", () => {
    const b = blank(60, 40); fill(b, { x: 2, y: 2, width: 10, height: 30 }); fill(b, { x: 30, y: 12, width: 20, height: 20 }); const [[tall, wide]] = slice(b, [[{ x: 2, y: 2, width: 10, height: 30 }, { x: 30, y: 12, width: 20, height: 20 }]]) as [[Bitmap, Bitmap]];
    const alpha = (f: Bitmap, x: number, y: number) => f.data[(y * f.width + x) * 4 + 3]; expect([tall.width, tall.height]).toEqual([20, 30]); expect([alpha(tall, 10, 29), alpha(tall, 1, 29), alpha(wide, 1, 29), alpha(wide, 1, 5)]).toEqual([255, 0, 255, 0]);
  });
  it("a last row that is not full goes on with the others; rows of any length do not", () => {
    const rows = (lengths: number[]) => goesOn(cutsOf(walkers(lengths), { sheet: "grid", columns: Math.max(...lengths), rows: lengths.length })); expect([rows([5, 5, 2]), rows([5, 3, 5]), rows([5, 5]), rows([5])]).toEqual([true, false, false, false]);
  });
});
