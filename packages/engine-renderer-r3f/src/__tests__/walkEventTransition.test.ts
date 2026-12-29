import { describe, expect, test } from "vitest";
import { decideWalkEvent } from "../hooks/walkEventTransition";

const END: [number, number, number] = [3, 0, 4];
const base = { reached: false, endPosition: END, abortedByCore: false } as const;

describe("decideWalkEvent", () => {
  test("without a walk it emits nothing (moving by hand)", () => {
    expect(decideWalkEvent({ ...base, tracked: null, current: null })).toEqual({ event: null, tracked: null });
  });

  test("when a walk starts it only tracks it", () => {
    expect(decideWalkEvent({ ...base, tracked: null, current: "A" })).toEqual({ event: null, tracked: "A" });
  });

  test("halfway through a walk it emits nothing", () => {
    expect(decideWalkEvent({ ...base, tracked: "A", current: "A" })).toEqual({ event: null, tracked: "A" });
  });

  test("arrival: walkCompleted with the final position, and it stops tracking", () => {
    const r = decideWalkEvent({ ...base, tracked: "A", current: "A", reached: true });
    expect(r).toEqual({ event: { type: "player:walkCompleted", position: END }, tracked: null });
  });

  test("after arriving it does not emit again (it is no longer tracked)", () => {
    expect(decideWalkEvent({ ...base, tracked: null, current: null, reached: true }).event).toBeNull();
  });

  test("interrupted by the player's input (the default)", () => {
    const r = decideWalkEvent({ ...base, tracked: "A", current: null });
    expect(r).toEqual({ event: { type: "player:walkAborted", reason: "user-input" }, tracked: null });
  });

  test("interrupted by a collision", () => {
    const r = decideWalkEvent({ ...base, tracked: "A", current: null, interruption: "collision" });
    expect(r.event).toEqual({ type: "player:walkAborted", reason: "collision" });
  });

  test("player:stop (the core has already emitted walkAborted): it does not duplicate", () => {
    const r = decideWalkEvent({ ...base, tracked: "A", current: null, abortedByCore: true });
    expect(r).toEqual({ event: null, tracked: null });
  });

  test("another route: walkAborted of the old one, and the new one is tracked", () => {
    const r = decideWalkEvent({ ...base, tracked: "A", current: "B" });
    expect(r).toEqual({ event: { type: "player:walkAborted", reason: "user-input" }, tracked: "B" });
  });

  test("after the change, walkCompleted is emitted when the new one arrives", () => {
    const first = decideWalkEvent({ ...base, tracked: "A", current: "B" });
    const done = decideWalkEvent({ ...base, tracked: first.tracked, current: "B", reached: true });
    expect(done.event).toEqual({ type: "player:walkCompleted", position: END });
  });

  test("a change the core has already told: it does not duplicate, and tracks the new one", () => {
    const r = decideWalkEvent({ ...base, tracked: "A", current: "B", abortedByCore: true });
    expect(r).toEqual({ event: null, tracked: "B" });
  });
});
