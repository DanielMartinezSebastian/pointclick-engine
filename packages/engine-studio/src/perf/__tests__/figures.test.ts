import { describe, expect, it } from "vitest";
import { costOf, figuresOf, percentile, type FrameSample } from "../figures";

const frame = (interval: number, more: Partial<FrameSample> = {}): FrameSample => ({ interval, cpu: 4, gpu: 2, calls: 30, triangles: 900, passes: 2, ...more });

describe("what is said of some frames", () => {
  it("nothing, if there are none", () => expect(figuresOf([])).toBeNull());
  it("the usual one and the worst ones", () => {
    const made = figuresOf([...Array.from({ length: 98 }, () => frame(10)), frame(50), frame(50)])!;
    expect(made).toMatchObject({ frames: 100, seconds: 1.08, fps: 92.6, low: 20, stutters: 2, calls: 30, triangles: 900, passes: 2, cpu: { usual: 4, high: 4 }, gpu: { usual: 2, high: 2 } });
    expect(made.load).toBe(0.24);
  });
  it("without the stopwatch of the card, that of the processor", () => { const made = figuresOf([frame(16, { gpu: null, cpu: 25 })])!; expect(made.gpu).toBeNull(); expect(made.load).toBe(1.5); });
  it("one that the card did not tell about does not count for it", () => expect(figuresOf([frame(16, { gpu: null }), frame(16, { gpu: 6 })])!.gpu).toEqual({ usual: 6, high: 6 }));
  it("a layer costs what is saved without it, and not less than nothing", () => {
    const at = (cpu: number, gpu: number | null) => ({ cpu: { usual: cpu, high: cpu }, gpu: gpu === null ? null : { usual: gpu, high: gpu } });
    expect(costOf(at(5, 8), at(4, 5.5))).toEqual({ cpu: 1, gpu: 2.5 }); expect(costOf(at(5, 8), at(5.2, 7.98))).toEqual({ cpu: 0, gpu: 0 }); expect(costOf(at(5, null), at(4, null))).toEqual({ cpu: 1, gpu: null });
  });
  it("percentile", () => { expect(percentile([3, 1, 2], 0.5)).toBe(2); expect(percentile([], 0.5)).toBe(0); expect(percentile([1, 2], 1)).toBe(2); });
});
