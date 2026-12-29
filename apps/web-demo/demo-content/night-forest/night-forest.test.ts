import { describe, expect, it } from "vitest";
import { validateContent } from "@pointclick-engine/engine-core";
import { lanternItem } from "./held";
import { FOREST_PLAYER_LIGHT, FOREST_SCENE } from "./index";

describe("bosque nocturno (fase 24)", () => {
  it("the content validates without errors", () => {
    const issues = validateContent({ scenes: [FOREST_SCENE], items: [lanternItem], playerLight: FOREST_PLAYER_LIGHT });
    expect(issues.filter((i) => i.severity === "error")).toEqual([]);
  });
  it("the layers go from far to near, and all of them have their image", () => {
    const planes = FOREST_SCENE.planes ?? [];
    expect(planes.length).toBe(17);
    const depths = planes.map((p) => p.depth);
    expect(depths).toEqual([...depths].sort((a, b) => a - b)); // the objects are at depth 0, with `main`
    for (const p of planes) expect(p.image).toMatch(/^\/assets\/demos\/night-forest\//);
  });
});
