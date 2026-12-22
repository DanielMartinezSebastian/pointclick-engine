import { describe, expect, it } from "vitest";
import { sceneAuthoring } from "../game/logic/sceneAuthoring";
import { sceneProjection } from "../game/logic/sceneProjection";

describe("sceneAuthoring (21.00b)", () => {
  const kit = sceneAuthoring(), p = sceneProjection();
  it("convenciones de la Y: pies, centro del cuerpo e ítems", () => {
    expect([kit.GROUND_Y, kit.FEET_Y, kit.BODY_Y, kit.ITEM_Y]).toEqual([-2.5, -2.5 + 0.2, -2.5 + 1.15, -2.5 + 0.85]);
    const [x, y, z] = kit.standAt(960, 830);
    expect([x, y]).toEqual([0, kit.BODY_Y]);
    expect(p.floorRow(z, kit.FEET_Y)).toBeCloseTo(830, 0);
  });
  it("lo que se pinta en un píxel vuelve a ese píxel", () => {
    const light = kit.lightAt(470, 410, 700), pixel = p.worldToPixel(light);
    expect(pixel[0]).toBeCloseTo(470, 0); expect(pixel[1]).toBeCloseTo(410, 0);
    const npc = kit.standOn(1300, 600, 800);
    expect(p.worldToPixel([npc[0], npc[1] - 0.95, npc[2]])[1]).toBeCloseTo(600, 0);
  });
  it("la zona transitable conserva el polígono en el suelo y el suelo llega a su fila más alta", () => {
    const ground = kit.groundWalk([[100, 900], [1800, 900], [1800, 700], [100, 700]]);
    expect(ground.walkable.outline).toHaveLength(4);
    expect(ground.minZ).toBeCloseTo(kit.floorZ(700) - 1.55, 1);
  });
  it("otro suelo desplaza todas las alturas", () => {
    const high = sceneAuthoring({ groundY: 0 });
    expect(high.standAt(960, 830)[1]).toBeCloseTo(1.15, 9);
    expect(high.floorBlock(100, 800, 200, 900).position[1]).toBe(2);
  });
});
