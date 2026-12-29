import { describe, it, expect } from "vitest";
import { cond, type ConditionContext, type SceneOverlay } from "@pointclick-engine/engine-core";
import { filterVisibleOverlays, overlayRenderOrder } from "../scene/visibleOverlays";

const ctx = (flags: Record<string, boolean> = {}): ConditionContext => ({
  flags,
  inventory: [],
  placedItems: [],
  sceneId: "s",
  visitedSceneIds: [],
});

const overlays: SceneOverlay[] = [
  { id: "always", image: "/a.png" },
  { id: "door-fixed", image: "/door.png", when: cond.flag("door.fixed") },
  { id: "door-broken", image: "/broken.png", when: cond.not(cond.flag("door.fixed")) },
];

describe("filterVisibleOverlays", () => {
  it("without overlays it returns an empty list", () => {
    expect(filterVisibleOverlays(undefined, ctx())).toEqual([]);
  });
  it("a layer without when is always seen", () => {
    expect(filterVisibleOverlays([overlays[0]!], ctx()).map((o) => o.id)).toEqual(["always"]);
  });
  it("worked out again with the state, keeping the order of the array", () => {
    expect(filterVisibleOverlays(overlays, ctx()).map((o) => o.id)).toEqual(["always", "door-broken"]);
    expect(filterVisibleOverlays(overlays, ctx({ "door.fixed": true })).map((o) => o.id)).toEqual([
      "always",
      "door-fixed",
    ]);
  });
});

describe("overlayRenderOrder", () => {
  it("paints the layers over the background (-100), in order and under the rest (0)", () => {
    const orders = [0, 1, 2, 50].map(overlayRenderOrder);
    expect(orders.every((o) => o > -100 && o < 0)).toBe(true);
    expect([...orders].sort((a, b) => a - b)).toEqual(orders);
  });
});
