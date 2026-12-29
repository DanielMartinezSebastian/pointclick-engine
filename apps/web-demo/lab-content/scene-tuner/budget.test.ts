import { describe, expect, it } from "vitest";
import type { SceneLight } from "@pointclick-engine/engine-core";
import { lightStates, moveInList } from "./model";

const light = (id: string, when?: SceneLight["when"]): SceneLight => ({ id, kind: "point", position: [0, 0, 0], color: "#fff", intensity: 1, radius: 1, when });

describe("limit of lights of the tuner", () => {
  it("tells those painted, those the story has switched off and those that do not fit", () => {
    const lights = [light("a"), light("b", { flag: "x" }), light("c")];
    expect(lightStates(lights, ["torch", "a"], (l) => !l.when)).toEqual({ a: "drawn", b: "story", c: "budget" });
  });
  it("raises and lowers priority without leaving the list", () => {
    const list = [light("a"), light("b"), light("c")];
    expect(moveInList(list, "c", -1).map((l) => l.id)).toEqual(["a", "c", "b"]);
    expect(moveInList(list, "a", -1)).toBe(list);
    expect(moveInList(list, "c", 1)).toBe(list);
  });
});
