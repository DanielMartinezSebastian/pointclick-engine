import type { SceneLighting } from "@pointclick-engine/engine-core";
import { getConditionContext } from "@pointclick-engine/engine-core/advanced";
import { describe, expect, it } from "vitest";
import { tinted } from "../../pixel/pixels";
import { roomLightAt } from "../roomLight";

const ROOM: SceneLighting = { ambient: { color: "#ffffff", intensity: 0.25 }, lights: [
  { id: "lamp", kind: "point", position: [0, 0, 0], color: "#ff0000", intensity: 0.5, radius: 5 },
  { id: "bolt", kind: "point", position: [0, 0, 0], color: "#0000ff", intensity: 5, radius: 50, profile: "storm" },
  { id: "off", kind: "point", position: [0, 0, 0], color: "#00ff00", intensity: 5, radius: 50, when: { flag: "power" } },
] };

describe("the light of a room on a piece", () => {
  it("is what reaches the place, without lightning and without what is switched off", () => {
    const context = { ...getConditionContext(), flags: {} };
    expect(roomLightAt(ROOM, [0, 0, 0], context)).toEqual([0.75, 0.25, 0.25]); expect(roomLightAt(ROOM, [20, 0, 0], context)).toEqual([0.25, 0.25, 0.25]); expect(roomLightAt(undefined, [0, 0, 0], context)).toBeNull();
  });
  it("lights the drawing as the engine does, and leaves what is empty alone", () => {
    const data = new Uint8ClampedArray([255, 255, 255, 255, 200, 200, 200, 0]); tinted(data, [1, 0.25, 0]); expect([...data]).toEqual([255, 137, 0, 255, 200, 200, 200, 0]);
  });
});
