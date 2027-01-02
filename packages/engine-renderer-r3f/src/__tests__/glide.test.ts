import { describe, expect, it } from "vitest";
import { createGlide, type Glide } from "../adapters/glide";

/** A finger that goes at that many px/ms, and lifts. */
const flick = (glide: Glide, speed: number, from = 0) => { for (let i = 0; i <= 8; i++) glide.moved(i ? speed * 10 : 0, 0, from + i * 10); return glide.released(from + 84); };
const run = (glide: Glide, ms = 16) => { let far = 0, time = 0; for (;;) { const step = glide.step(ms); if (!step) return { far, time }; far += step[0]; time += ms; } };

describe("a drag with momentum", () => {
  it("goes on, slows down and stops", () => { const glide = createGlide(); expect(flick(glide, 1)).toBe(true); const a = glide.step(16)![0], b = glide.step(16)![0]; expect(b).toBeLessThan(a); expect(a).toBeCloseTo(16, -1); const { far, time } = run(glide); expect(far).toBeGreaterThan(200); expect(time).toBeLessThan(2500); });
  it("goes further the faster the gesture was", () => { const slow = createGlide(), fast = createGlide(); flick(slow, 0.5); flick(fast, 2); expect(run(fast).far).toBeGreaterThan(run(slow).far * 3.5); });
  it("is the same at any frame rate", () => { const a = createGlide(), b = createGlide(); flick(a, 1); flick(b, 1); expect(run(a, 8).far).toBeCloseTo(run(b, 33).far, -1); });
  it("leaves nothing if the finger goes slowly, or stops before lifting", () => { const glide = createGlide(); expect(flick(glide, 0.05)).toBe(false); for (let i = 0; i < 9; i++) glide.moved(20, 0, 1000 + i * 10); expect(glide.released(1200)).toBe(false); expect(glide.step(16)).toBeNull(); });
  it("several in a row add up, but only the same way", () => {
    const once = createGlide(); flick(once, 1); const { far } = run(once), twice = createGlide(); flick(twice, 1); twice.step(50); expect(twice.caught()).toBe(true); flick(twice, 1, 300); expect(run(twice).far).toBeGreaterThan(far * 1.5);
    const back = createGlide(); flick(back, 1); back.step(50); back.caught(); flick(back, -1, 300); expect(run(back).far).toBeCloseTo(-far, -1);
  });
  it("stops when touched, and never goes off without end", () => { const glide = createGlide(); flick(glide, 1); glide.step(16); expect(glide.caught()).toBe(true); expect(glide.step(16)).toBeNull(); flick(glide, 90); expect(Math.abs(glide.step(16)![0])).toBeLessThan(80); });
  it("once it is almost still, a touch is a touch", () => { const glide = createGlide(); flick(glide, 0.4); glide.step(300); expect(glide.caught()).toBe(false); });
});
