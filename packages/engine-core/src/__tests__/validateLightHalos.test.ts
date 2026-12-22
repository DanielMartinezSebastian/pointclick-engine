import { describe, expect, it } from "vitest";
import { validateContent } from "../game/narrative/validateContent";
import type { GameSceneConfig, PlayerLight, SceneLight } from "../index";

const light: SceneLight = { id: "lamp", kind: "point", position: [0, 1, 2], color: "#ffffff", intensity: 1, radius: 5 };
const scene: GameSceneConfig = { id: "rig", label: "rig", background: "/background.png", playerSpawn: [0, 0, 1],
  ground: { minX: -10, maxX: 10, minZ: -10, maxZ: 10, y: -2.5 }, walls: [], interactions: [],
  lighting: { ambient: { color: "#ffffff", intensity: 0.1 }, lights: [light] } };
const invalid = (l: SceneLight, playerLight?: PlayerLight) => validateContent({ scenes: [{ ...scene, lighting: { ...scene.lighting!, lights: [l] } }], items: [], playerLight }).filter((issue) => issue.code === "invalid-light");
describe("halo and fill authoring", () => {
  it("accepts optional source halos and facing-relative fill offsets", () => {
    expect(invalid({ ...light, halo: { strength: 0.2, radius: 1, omnidirectional: true } }, {
      id: "torch", kind: "spot", color: "#ffffff", radius: 8, intensity: 1,
      fill: { color: "#ffffff", radius: 4, intensity: 0.3, offset: [0, 0.5, 0.8] },
    })).toEqual([]);
  });
  it("rejects invalid halo radii/intensity and non-finite offsets", () => {
    for (const halo of [{ strength: -1, radius: 1 }, { strength: 1, radius: 0 }, { strength: NaN, radius: 1 }]) expect(invalid({ ...light, halo })).not.toEqual([]);
    const issues = invalid(light, { id: "torch", kind: "spot", color: "#ffffff", radius: 8, intensity: 1,
      fill: { color: "#ffffff", radius: 4, intensity: 0.3, offset: [0, NaN, 0] } });
    expect(issues.some((issue) => issue.where.includes("fill.offset"))).toBe(true);
  });
  it("validates portable particle volumes and limits emitting motes", () => {
    const emitter = { id: "bugs", kind: "fireflies" as const, count: 32, color: "#d8ff8a", position: [0, 2, 4] as [number, number, number],
      spread: [8, 4, 8] as [number, number, number], size: 0.1, speed: 0.5, opacity: 0.8, light: { count: 2, intensity: 0.4, radius: 5 } };
    const issues = (p: typeof emitter) => validateContent({ scenes: [{ ...scene, lighting: { ...scene.lighting!, particles: [p] } }], items: [] }).filter((issue) => issue.code === "invalid-light");
    expect(issues(emitter)).toEqual([]);
    expect(issues({ ...emitter, count: 129 })).not.toEqual([]);
    expect(issues({ ...emitter, light: { ...emitter.light, count: 3 } })).not.toEqual([]);
    expect(issues({ ...emitter, spread: [1, 0, 1] })).not.toEqual([]);
  });
});
