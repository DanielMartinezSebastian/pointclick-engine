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
  it("sin overlays devuelve una lista vacia", () => {
    expect(filterVisibleOverlays(undefined, ctx())).toEqual([]);
  });
  it("una capa sin when siempre se ve", () => {
    expect(filterVisibleOverlays([overlays[0]!], ctx()).map((o) => o.id)).toEqual(["always"]);
  });
  it("se recalcula con el estado y conserva el orden del array", () => {
    expect(filterVisibleOverlays(overlays, ctx()).map((o) => o.id)).toEqual(["always", "door-broken"]);
    expect(filterVisibleOverlays(overlays, ctx({ "door.fixed": true })).map((o) => o.id)).toEqual([
      "always",
      "door-fixed",
    ]);
  });
});

describe("overlayRenderOrder", () => {
  it("pinta las capas encima del fondo (-100), en orden y debajo del resto (0)", () => {
    const orders = [0, 1, 2, 50].map(overlayRenderOrder);
    expect(orders.every((o) => o > -100 && o < 0)).toBe(true);
    expect([...orders].sort((a, b) => a - b)).toEqual(orders);
  });
});
