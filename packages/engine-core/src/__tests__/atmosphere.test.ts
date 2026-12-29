import { describe, expect, it } from "vitest";
import {
  activeAtmospheres,
  applyAtmosphere,
  atmosphereState,
  blendAtmosphere,
  fogAmount,
  groupBit,
  lightGroupMask,
  lightReachesGroup,
  NEUTRAL_ATMOSPHERE,
  NIGHT_FALLBACK,
  planeGroups,
} from "../game/logic/atmosphere";
import { evaluateLight } from "../game/logic/lighting";
import { validateContent } from "../game/narrative/validateContent";
import type { GameSceneConfig } from "../game/runtime/types";
import type { SceneLight } from "../game/types";

const ctx = { flags: {}, inventory: [], placedItems: [], sceneId: "s", visitedSceneIds: [] };

describe("fogAmount (fog by distance)", () => {
  it("none at the background or in front; linear up to density at far", () => {
    const fog = { density: 0.8 };
    expect(fogAmount(0, fog)).toBe(0);
    expect(fogAmount(0.3, fog)).toBe(0);
    expect(fogAmount(-0.5, fog)).toBeCloseTo(0.4);
    expect(fogAmount(-1, fog)).toBeCloseTo(0.8);
    expect(fogAmount(-0.5, undefined)).toBe(0);
  });
  it("near and far bound the ramp", () => {
    const fog = { density: 1, near: 0.2, far: 0.6 };
    expect(fogAmount(-0.1, fog)).toBe(0);
    expect(fogAmount(-0.4, fog)).toBeCloseTo(0.5);
    expect(fogAmount(-0.9, fog)).toBe(1);
  });
});

describe("atmosphere by group", () => {
  it("for each group, the first entry whose when holds", () => {
    const entries = [
      { group: "exterior", when: { flag: "night" }, night: 1 },
      { group: "exterior", night: 0.2 },
      { group: "far", fog: { color: "#888", density: 0.5 } },
    ];
    expect(activeAtmospheres(entries, ctx).exterior!.night).toBe(0.2);
    expect(activeAtmospheres(entries, { ...ctx, flags: { night: true } }).exterior!.night).toBe(1);
    expect(Object.keys(activeAtmospheres(entries, ctx))).toEqual(["exterior", "far"]);
  });
  it("neutral without an entry; a blend goes from one state to another", () => {
    expect(atmosphereState(undefined)).toBe(NEUTRAL_ATMOSPHERE);
    const night = atmosphereState({ group: "g", night: 1, exposure: 0.5 });
    const half = blendAtmosphere(NEUTRAL_ATMOSPHERE, night, 0.5);
    expect(half.night).toBeCloseTo(0.5);
    expect(half.exposure).toBeCloseTo(0.75);
    expect(blendAtmosphere(NEUTRAL_ATMOSPHERE, night, 2)).toEqual(night);
  });
  it("applyAtmosphere: neutral changes nothing; fog goes towards its colour by depth", () => {
    const c: [number, number, number] = [0.2, 0.4, 0.6];
    expect(applyAtmosphere(c, NEUTRAL_ATMOSPHERE, -0.8)).toEqual(c);
    const foggy = atmosphereState({ group: "g", fog: { color: "#ffffff", density: 1 } });
    const near = applyAtmosphere(c, foggy, -0.2);
    const far = applyAtmosphere(c, foggy, -0.9);
    expect(far[0]).toBeGreaterThan(near[0]);
    expect(far[0]).toBeCloseTo(0.2 + 0.8 * 0.9);
  });
  it("night darkens (without nightImage) and what is emissive stays the same", () => {
    const state = atmosphereState({ group: "g", night: 1 });
    const c: [number, number, number] = [1, 1, 1];
    applyAtmosphere(c, state, 0).forEach((v, i) => expect(v).toBeCloseTo(NIGHT_FALLBACK[i]!));
    expect(applyAtmosphere(c, state, 0, { emissive: 1 })).toEqual(c);
    expect(applyAtmosphere(c, state, 0, { night: [0, 0, 0.5] })).toEqual([0, 0, 0.5]);
  });
  it("tint, exposure and saturation", () => {
    const gray = applyAtmosphere([1, 0, 0], atmosphereState({ group: "g", saturation: 0 }), 0);
    expect(gray[0]).toBeCloseTo(gray[1]);
    expect(applyAtmosphere([0.5, 0.5, 0.5], atmosphereState({ group: "g", exposure: 2 }), 0)).toEqual([1, 1, 1]);
    expect(applyAtmosphere([1, 1, 1], atmosphereState({ group: "g", tint: { color: "#ff0000", strength: 1 } }), 0)).toEqual([1, 0, 0]);
  });
});

describe("lights by group", () => {
  const light = (groups?: string[]): SceneLight => ({ id: "l", kind: "point", position: [0, 0, 0], color: "#fff", intensity: 1, radius: 5, ...(groups ? { groups } : {}) });
  it("without groups, only indoors; with groups, those groups", () => {
    expect(lightReachesGroup(light(), undefined)).toBe(true);
    expect(lightReachesGroup(light(), "exterior")).toBe(false);
    expect(lightReachesGroup(light(["exterior"]), "exterior")).toBe(true);
    expect(lightReachesGroup(light(["exterior"]), undefined)).toBe(false);
    expect(lightReachesGroup(light(["exterior", "background"]), undefined)).toBe(true);
  });
  it("group bits and the mask of each light", () => {
    const groups = planeGroups([{ group: "exterior" }, {}, { group: "far" }, { group: "exterior" }]);
    expect(groups).toEqual(["exterior", "far"]);
    expect(groupBit(undefined, groups)).toBe(1);
    expect(groupBit("far", groups)).toBe(4);
    expect(lightGroupMask(light(), groups)).toBe(1);
    expect(lightGroupMask(light(["exterior"]), groups)).toBe(2);
    expect(lightGroupMask(light(["background", "far"]), groups)).toBe(5);
  });
  it("evaluateLight (a point of the world) is indoors: it ignores the lights that are only outside", () => {
    const ambient = { color: "#000", intensity: 0 };
    expect(evaluateLight([light(["exterior"])], [0, 0, 0], ambient).intensity).toBe(0);
    expect(evaluateLight([light()], [0, 0, 0], ambient).intensity).toBe(1);
  });
});

describe("atmosphere validation", () => {
  const scene = (extra: Partial<GameSceneConfig>): GameSceneConfig => ({
    id: "a", label: "a", background: "", playerSpawn: [0, 0, 0],
    ground: { minX: -1, maxX: 1, minZ: -1, maxZ: 1, y: 0 }, walls: [], interactions: [], ...extra,
  });
  const issues = (extra: Partial<GameSceneConfig>) => validateContent({ scenes: [scene(extra)], items: [] });
  it("valid, without issues", () => {
    expect(issues({
      planes: [{ id: "cielo", image: "/c.jpg", nightImage: "/cn.jpg", group: "exterior", depth: -0.8 }],
      atmosphere: [{ group: "exterior", fog: { color: "#9ab", density: 0.4 }, tint: { color: "#fc9", strength: 0.3 }, exposure: 0.9, saturation: 0.8, night: 0.5 }],
      lighting: { ambient: { color: "#fff", intensity: 0.5 }, lights: [{ id: "farola", kind: "point", position: [0, 0, 0], color: "#fd8", intensity: 1, radius: 4, groups: ["exterior"] }] },
    })).toEqual([]);
  });
  it("errors and warnings", () => {
    const codes = issues({
      planes: [{ id: "p", nightImage: "/n.jpg", group: "exterior", depth: -0.5 }],
      atmosphere: [
        { group: "exterior", fog: { color: "rojo", density: 2, near: 0.5, far: 0.2 }, exposure: 0, night: 3 },
        { group: "nadie" },
      ],
      lighting: { ambient: { color: "#fff", intensity: 0.5 }, lights: [{ id: "l", kind: "point", position: [0, 0, 0], color: "#fff", intensity: 1, radius: 4, groups: [] }] },
    }).map((i) => `${i.code}:${i.where.split(" > ").slice(-1)[0]}`);
    expect(codes).toEqual(expect.arrayContaining([
      "invalid-plane:plane:p",
      "invalid-atmosphere:fog.color",
      "invalid-atmosphere:fog.density",
      "invalid-atmosphere:fog",
      "invalid-atmosphere:exposure",
      "invalid-atmosphere:night",
      "unknown-atmosphere-group:group",
      "invalid-light:groups",
    ]));
  });
});
