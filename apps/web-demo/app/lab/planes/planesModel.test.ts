import { describe, expect, it } from "vitest";
import { validateContent } from "@pointclick-engine/engine-core";
import { pointInPolygon } from "@pointclick-engine/engine-core/advanced";
import { adventureScenes } from "../../../adventure-content";
import { buildPlanesScene, DOOR, labPlanes, PLANES_SETTINGS, SPOTS, WALL_Z } from "./planesModel";

const n = (x: number, y: number): [number, number] => [x / 1920, y / 1080];

describe("planes lab", () => {
  it("the scene is valid content, with or without planes and following", () => {
    for (const settings of [PLANES_SETTINGS, { ...PLANES_SETTINGS, planes: false, follow: false }]) {
      const issues = validateContent({ scenes: [buildPlanesScene(settings)], items: [] });
      expect(issues.filter((issue) => issue.severity === "error")).toEqual([]);
    }
  });

  it("the wall covers around the door, but not the gap; the corridor is only seen through the gap", () => {
    const [hall, wall] = labPlanes();
    const { opening: o } = DOOR;
    const inHole = n((o.x0 + o.x1) / 2, 400);
    expect(pointInPolygon(inHole, wall!.mask!)).toBe(false);
    expect(pointInPolygon(n(400, 400), wall!.mask!)).toBe(true);
    expect(pointInPolygon(inHole, hall!.mask!)).toBe(true);
    expect(pointInPolygon(n(400, 400), hall!.mask!)).toBe(false);
  });

  it("in front of the frame David treads before the line of the wall; behind, beyond it", () => {
    expect(SPOTS.front!.position[2]).toBeGreaterThan(WALL_Z);
    expect(SPOTS.behind!.position[2]).toBeLessThan(WALL_Z);
    for (const plane of labPlanes().filter((p) => p.baseZ !== undefined)) expect(plane.baseZ).toBe(WALL_Z);
  });

  it("does not change the room of the adventure", () => {
    const before = JSON.stringify(adventureScenes);
    const scene = buildPlanesScene(PLANES_SETTINGS);
    scene.walls[0]!.position[0] = 100;
    expect(JSON.stringify(adventureScenes)).toBe(before);
  });
});
