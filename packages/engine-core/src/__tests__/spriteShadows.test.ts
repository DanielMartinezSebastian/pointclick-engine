import { describe, expect, it } from "vitest";
import { lightAffects, lightContribution, lightGroupMask, lightTransmission, spriteShadowCasts, unlitGroupBit } from "../advanced";
import { validateContent, type GameSceneConfig, type SceneLight } from "../index";

const lamp = (over: Partial<SceneLight> = {}): SceneLight => ({ id: "l", kind: "point", position: [0, 4, 0], color: "#fff", intensity: 1, radius: 10, ...over });
const ambient = { color: "#ffffff", intensity: 0.3 };

describe("hardness of the light", () => {
  it("1 is the usual falloff; harder falls sooner, and the centre does not change", () => {
    const p: [number, number, number] = [3, 4, 0];
    expect(lightContribution(lamp({ hardness: 1 }), p)).toBeCloseTo(lightContribution(lamp(), p), 9);
    expect(lightContribution(lamp({ hardness: 3 }), p)).toBeLessThan(lightContribution(lamp(), p));
    expect(lightContribution(lamp({ hardness: 0.5 }), p)).toBeGreaterThan(lightContribution(lamp(), p));
    expect(lightContribution(lamp({ hardness: 4 }), [0, 4, 0])).toBe(1);
  });
});

describe("shadows of sprites (ADR-0020)", () => {
  it("the shadow goes away from the light, and a low light makes it longer", () => {
    const [cast] = spriteShadowCasts([lamp({ position: [-3, 4, 0] })], [0, 0, 0], 2, ambient);
    expect(cast!.direction[0]).toBeCloseTo(1, 6);
    const [low] = spriteShadowCasts([lamp({ position: [-3, 2.5, 0] })], [0, 0, 0], 2, ambient);
    expect(low!.length).toBeGreaterThan(cast!.length);
    expect(low!.length).toBeLessThanOrEqual(5);
  });

  it("more ambient, a lighter shadow; the lights of other groups and those far away cast none", () => {
    const light = lamp({ position: [-3, 4, 0] });
    const dark = spriteShadowCasts([light], [0, 0, 0], 2, { color: "#fff", intensity: 0.1 })[0]!;
    const bright = spriteShadowCasts([light], [0, 0, 0], 2, { color: "#fff", intensity: 0.9 })[0]!;
    expect(dark.opacity).toBeGreaterThan(bright.opacity);
    expect(spriteShadowCasts([lamp({ position: [-3, 4, 0], groups: ["exterior"] })], [0, 0, 0], 2, ambient)).toEqual([]);
    expect(spriteShadowCasts([lamp({ position: [-30, 4, 0] })], [0, 0, 0], 2, ambient)).toEqual([]);
  });

  it("only the maxLights that give the most", () => {
    const lights = [lamp({ id: "a", position: [-2, 4, 0] }), lamp({ id: "b", position: [2, 4, 0], intensity: 0.3 }), lamp({ id: "c", position: [0, 4, 2] })];
    expect(spriteShadowCasts(lights, [0, 0, 0], 2, ambient, { maxLights: 1 }).map((c) => c.lightId)).toHaveLength(1);
    expect(spriteShadowCasts(lights, [0, 0, 0], 2, ambient).map((c) => c.lightId)).not.toContain("b");
  });

  it("checks hardness and spriteShadows", () => {
    const scene = (lighting: object): GameSceneConfig => ({ id: "s", label: "s", background: "/b.png", playerSpawn: [0, 0, 1],
      ground: { minX: -5, maxX: 5, minZ: -5, maxZ: 5, y: 0 }, walls: [], interactions: [], lighting: { ambient, ...lighting } as GameSceneConfig["lighting"] });
    const codes = (s: GameSceneConfig) => validateContent({ scenes: [s], items: [] }).filter((i) => i.severity === "error").map((i) => i.where);
    expect(codes(scene({ lights: [lamp({ hardness: 2 })], spriteShadows: { strength: 0.5, maxLights: 2 } }))).toEqual([]);
    expect(codes(scene({ lights: [lamp({ hardness: 0 })] })).join()).toContain("hardness");
    expect(codes(scene({ spriteShadows: { strength: 2 } })).join()).toContain("spriteShadows");
  });
});

describe("what each light does (castShadows, affects)", () => {
  it("a light without shadows is neither covered by planes nor casts shadows of sprites", () => {
    const light = lamp({ position: [-3, 4, 0], castShadows: false });
    expect(spriteShadowCasts([light], [0, 0, 0], 2, ambient)).toEqual([]);
    const occluder = { z: 0, rect: [0, 0, 1, 1] as [number, number, number, number], strength: 1, softness: 0, alphaAt: () => 1 };
    const view = { centerX: 0, floorY: 0, farZ: -10, nearZ: 10, cameraY: 5, cameraZ: 25, tilt: -0.24 };
    expect(lightTransmission(light, [0, 0, 5], [occluder], view)).toBe(1);
  });

  it("affects: everything by default; a light that does not light characters does not cast their shadow either", () => {
    expect(lightAffects(lamp(), "characters")).toBe(true);
    expect(lightAffects(lamp({ affects: { scenery: false } }), "scenery")).toBe(false);
    expect(lightAffects(lamp({ affects: { scenery: false } }), "items")).toBe(true);
    const onlyScenery = lamp({ position: [-3, 4, 0], affects: { characters: false } });
    expect(spriteShadowCasts([onlyScenery], [0, 0, 0], 2, ambient)).toEqual([]);
    expect(spriteShadowCasts([onlyScenery], [0, 0, 0], 2, ambient, {}, "items")).toHaveLength(1);
  });

  it("checks castShadows and affects", () => {
    const scene = (light: SceneLight): GameSceneConfig => ({ id: "s", label: "s", background: "/b.png", playerSpawn: [0, 0, 1],
      ground: { minX: -5, maxX: 5, minZ: -5, maxZ: 5, y: 0 }, walls: [], interactions: [], lighting: { ambient, lights: [light] } });
    const errors = (l: SceneLight) => validateContent({ scenes: [scene(l)], items: [] }).filter((i) => i.severity === "error").map((i) => i.where).join();
    expect(errors(lamp({ castShadows: false, affects: { characters: false } }))).toBe("");
    expect(errors(lamp({ affects: { walls: true } as never }))).toContain("affects");
    expect(errors(lamp({ castShadows: "no" as never }))).toContain("castShadows");
  });
});

describe("pieces that take no light (receivesLight: false)", () => {
  it("the bit of a layer without light is in no light's mask", () => {
    const groups = ["exterior", "exterior-far", "mine-far"];
    const bit = unlitGroupBit(groups);
    const lights = [lamp(), lamp({ groups: ["background", "exterior"] }), lamp({ groups: ["exterior", "exterior-far", "mine-far"] })];
    for (const light of lights) expect(Math.floor(lightGroupMask(light, groups) / bit) % 2).toBe(0);
  });
  it("checks receivesLight in planes", () => {
    const scene = (planes: unknown[]): GameSceneConfig => ({ id: "s", label: "s", background: "/b.png", playerSpawn: [0, 0, 1],
      ground: { minX: -5, maxX: 5, minZ: -5, maxZ: 5, y: 0 }, walls: [], interactions: [], planes: planes as GameSceneConfig["planes"] });
    const errors = (planes: unknown[]) => validateContent({ scenes: [scene(planes)], items: [] }).filter((i) => i.severity === "error").map((i) => i.where).join();
    expect(errors([{ id: "p", image: "/p.png", depth: 0.1, receivesLight: false }])).toBe("");
    expect(errors([{ id: "p", image: "/p.png", depth: 0.1, receivesLight: "no" }])).toContain("receivesLight");
  });
});
