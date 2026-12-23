import { describe, expect, it } from "vitest";
import { validateContent } from "@pointclick-engine/engine-core";
import { lanternItem } from "./held";
import { FOREST_PLAYER_LIGHT, FOREST_SCENE } from "./index";

describe("bosque nocturno (fase 24)", () => {
  it("el contenido valida sin errores", () => {
    const issues = validateContent({ scenes: [FOREST_SCENE], items: [lanternItem], playerLight: FOREST_PLAYER_LIGHT });
    expect(issues.filter((i) => i.severity === "error")).toEqual([]);
  });
  it("las capas van de lejos a cerca y todas llevan su imagen", () => {
    const planes = FOREST_SCENE.planes ?? [];
    expect(planes.length).toBe(17);
    const depths = planes.map((p) => p.depth);
    expect(depths).toEqual([...depths].sort((a, b) => a - b)); // los objetos van a profundidad 0, con `main`
    for (const p of planes) expect(p.image).toMatch(/^\/assets\/demos\/night-forest\//);
  });
});
