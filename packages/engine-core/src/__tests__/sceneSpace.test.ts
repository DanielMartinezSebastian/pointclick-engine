import { describe, expect, it } from "vitest";
import { sceneSpace } from "../game/logic/sceneSpace";

describe("sceneSpace (21.00c)", () => {
  const space = sceneSpace();
  it("rect normalizado <-> píxeles", () => {
    expect(space.rectToPixels([0.25, 0.5, 0.1, 0.2])).toEqual([480, 540, 192, 216]);
    expect(space.pixelsToRect([480, 540, 192, 216])).toEqual([0.25, 0.5, 0.1, 0.2]);
  });
  it("fila del suelo <-> z", () => {
    expect(space.floorRow(space.floorZ(830))).toBeCloseTo(830, 0);
  });
  it("una luz colgada conserva su píxel y su fila", () => {
    const world = space.toWorld({ px: [470, 410], floor: 700 });
    expect(space.toPixels(world)).toEqual({ px: [470, 410], floor: 700 });
  });
  it("un cuerpo de pie en el suelo no necesita fila", () => {
    expect(space.toPixels(space.toWorld({ px: [960, 830] }, "body"), "body")).toEqual({ px: [960, 830] });
  });
});
