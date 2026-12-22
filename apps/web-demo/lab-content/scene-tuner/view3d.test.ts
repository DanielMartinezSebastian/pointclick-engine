import { describe, expect, it } from "vitest";
import { adventureScenes } from "../../adventure-content/scenes";
import { worldToPixel } from "./model";
import { backdropQuads, backZ, FEET_Y, frontZ, planeCard, planeZ } from "./view3d";

describe("vista 3D del afinador", () => {
  it.each(adventureScenes.map((s) => [s.id, s] as const))("el fondo proyectado vuelve a su píxel en %s", (_, scene) => {
    const back = backZ(scene), { floor, wall } = backdropQuads(back);
    for (const v of [...floor, ...wall]) {
      const [px, py] = worldToPixel(v.position);
      expect(px / 1920).toBeCloseTo(v.uv[0], 3); expect(1 - py / 1080).toBeCloseTo(v.uv[1], 3);
    }
    floor.forEach((v) => expect(v.position[1]).toBeCloseTo(FEET_Y, 3));
    wall.forEach((v) => expect(v.position[2]).toBe(back));
    expect(back).toBeLessThan(frontZ());
  });
  it("los planos quedan en su línea de suelo y se ven donde están pintados", () => {
    const planes = adventureScenes.flatMap((s) => (s.planes ?? []).map((p) => [s, p] as const));
    expect(planes.length).toBeGreaterThan(0);
    for (const [scene, plane] of planes) {
      const z = planeZ(plane, backZ(scene), frontZ());
      if (plane.baseZ !== undefined) expect(z).toBe(plane.baseZ);
      for (const v of planeCard(plane, z)) expect(v.position[2]).toBe(z);
    }
  });
});
