import { describe, expect, it } from "vitest";
import { chargeOf, createTrail, MARKS, SPACING, strengthOf, walkTrail } from "./trail";

const walk = (fps: number, seconds: number, life = 5) => { const trail = createTrail(); for (let i = 0; i <= fps * seconds; i++) walkTrail(trail, (i / fps) * 3, 0, 1 / fps, life); return trail; };

describe("the trail", () => {
  it("leaves the same marks at any frame rate", () => {
    const slow = walk(30, 3), fast = walk(120, 3); expect(Math.abs(slow.marks.length - fast.marks.length)).toBeLessThanOrEqual(1); expect(slow.marks.length).toBeCloseTo(9 / SPACING, -1);
    slow.marks.slice(0, 15).forEach((mark, i) => { expect(mark.x).toBeCloseTo(fast.marks[i]!.x, 4); });
  });
  it("does not grow for ever, nor when she stands still", () => {
    expect(walk(60, 60, 30).marks.length).toBe(MARKS);
    const trail = walk(60, 2), { length } = trail.marks; walkTrail(trail, trail.at![0], 0, 0.016, 5); expect(trail.marks.length).toBeLessThanOrEqual(length);
    for (let i = 0; i < 600; i++) walkTrail(trail, trail.at![0], 0, 0.016, 5); expect(trail.marks).toEqual([]);
  });
  it("draws no line to another place, and does not catch up after a pause", () => {
    const trail = walk(60, 1); walkTrail(trail, 50, 0, 0.016, 5); expect(trail.marks).toEqual([]);
    const paused = walk(60, 1), { length } = paused.marks; walkTrail(paused, paused.at![0], 0, 600, 5); expect(paused.marks.length).toBe(length);
  });
  it("leaves none once she is herself", () => { expect(walk(60, 1, 0).marks).toEqual([]); });
  it("goes little by little", () => { const mark = { x: 0, z: 0, seed: 0 }; expect(strengthOf({ ...mark, age: 0 }, 5)).toBe(1); expect(strengthOf({ ...mark, age: 4 }, 5)).toBeGreaterThan(0); expect(strengthOf({ ...mark, age: 5 }, 5)).toBe(0); });
  it("a thing gives in when she is near, never beyond 1, and comes back", () => {
    let now = 0; for (let i = 0; i < 600; i++) now = chargeOf(now, 0, 4, 0.016); expect(now).toBe(1); now = chargeOf(now, 9, 4, 0.1); expect(now).toBeGreaterThan(0.9); for (let i = 0; i < 300; i++) now = chargeOf(now, 9, 4, 0.016); expect(now).toBe(0);
  });
});
