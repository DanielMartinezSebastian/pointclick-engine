import { describe, expect, it } from "vitest";
import { gaitAfter } from "../sprite/player/gait";

const momentum = { start: 0.25, stop: 0.35 }, walk = 2;
/** Goes that far, and tells how long it took, how fast it arrived and how fast it got to go. */
const travel = (far: number, want: number, fps = 60) => { let now = 0, gone = 0, time = 0, top = 0; const delta = 1 / fps; while (gone < far - 0.01 && time < 60) { now = gaitAfter({ now, want, walk, left: far - gone, momentum, delta }); gone += now * delta; time += delta; top = Math.max(top, now); } return { time, now, top, gone }; };

describe("getting going and stopping", () => {
  it("takes its time to walk, and more to run", () => { const until = (want: number) => { let now = 0, time = 0; while (now < want) { now = gaitAfter({ now, want, walk, momentum, delta: 1 / 60 }); time += 1 / 60; } return time; }; expect(until(2)).toBeCloseTo(0.25, 1); expect(until(5)).toBeCloseTo(0.625, 1); });
  it("arrives almost still, without going past, at any frame rate", () => { for (const fps of [20, 30, 60, 144]) { const { now, top, gone } = travel(6, 5, fps); expect(top).toBeCloseTo(5, 1); expect(now).toBeLessThan(walk * 0.6); expect(gone).toBeLessThan(6.1); } });
  it("a couple of steps do not get to be a run", () => { expect(travel(0.8, 5).top).toBeLessThan(3); });
  it("with nowhere to go, it slows down and stops", () => { let now = 5; for (let i = 0; i < 90; i++) now = gaitAfter({ now, want: 0, walk, momentum, delta: 1 / 60 }); expect(now).toBe(0); });
});
