import { describe, it, expect, vi } from "vitest";
import { decideLeaveScene, resolveUsedTransition } from "../hooks/transitionRules";

const t = { transitionId: "t1", fromSceneId: "a", targetSceneId: "b" };

describe("decideLeaveScene", () => {
  it("allows leaving without a rule", () => {
    expect(decideLeaveScene(undefined, t)).toEqual({ allowed: true });
  });
  it("allows leaving if the rule returns true", () => {
    expect(decideLeaveScene(() => true, t)).toEqual({ allowed: true });
  });
  it("blocks with a text and a key", () => {
    expect(decideLeaveScene(() => ({ text: "no", dialogKey: "k" }), t)).toEqual({
      allowed: false,
      text: "no",
      dialogKey: "k",
    });
  });
  it("blocks without a key", () => {
    expect(decideLeaveScene(() => ({ text: "no" }), t)).toEqual({
      allowed: false,
      text: "no",
      dialogKey: undefined,
    });
  });
  it("passes the exit to the rule", () => {
    const rule = vi.fn(() => true as const);
    decideLeaveScene(rule, t);
    expect(rule).toHaveBeenCalledWith(t);
  });
});

describe("resolveUsedTransition", () => {
  const scene = {
    transitions: [
      { id: "x", spawnPosition: [1, 0, 2], targetPosition: [3, 0, 4] },
      { id: "y" },
    ],
  } as never;
  it("returns the spawn and where to walk", () => {
    expect(resolveUsedTransition(scene, "x")).toEqual({
      spawnPosition: [1, 0, 2],
      walkTarget: [3, 0, 4],
    });
  });
  it("an exit without optional data", () => {
    expect(resolveUsedTransition(scene, "y")).toEqual({
      spawnPosition: undefined,
      walkTarget: undefined,
    });
  });
  it("a missing exit, or a scene without exits", () => {
    expect(resolveUsedTransition(scene, "z").walkTarget).toBeUndefined();
    expect(resolveUsedTransition({} as never, "x").spawnPosition).toBeUndefined();
  });
});
