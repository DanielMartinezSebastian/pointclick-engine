import { afterEach, describe, it, expect } from "vitest";
import { getActivePlayerLights, getHeldItemPose, ownLightFactor, playerLightToSceneLight, setActivePlayerLight, setHeldItemPose } from "../lighting/playerLight";
import { frameFacing, heldItemGrip, heldItemLocal } from "../sprite/HeldItem";
import { DataUtils } from "three";
import { type ShadowView } from "@pointclick-engine/engine-core";
import { compileShadowWalls, frameToReceiver, frameToWallReceiver } from "@pointclick-engine/engine-core/advanced";
import { bakeReceiverMap, RECEIVER_MAP_SIZE } from "../lighting/planeShadows";
import { lensFlareStrength } from "../lighting/LensFlare";
import { type SceneLight } from "@pointclick-engine/engine-core";
import { evaluateLight } from "@pointclick-engine/engine-core/advanced";
import { shadowCount } from "../lighting/planeShadows";
import {
  createLightUniformData,
  LIGHT_KIND_AREA,
  MAX_SHADER_LIGHTS,
  packLightUniforms,
  projectLight,
  QUALITY_LIGHT_COUNT,
  radiusDepthFactor,
  selectLightsForQuality,
  type BackgroundView,
} from "../lighting/backgroundLights";
import { spriteTintAt } from "../lighting/spriteTint";

const light = (id: string, extra: Partial<SceneLight> = {}): SceneLight => ({
  id,
  kind: "point",
  position: [0, 0, 8],
  color: "#ffffff",
  intensity: 1,
  radius: 4,
  ...extra,
});
// A camera looking straight ahead (up = +y), at (0, 5, 25); the plane of the background centred on x = 2.
const front: BackgroundView = { cameraPosition: [0, 5, 25], cameraUp: [0, 1, 0], planeCenterX: 2 };
const ctx = { flags: {}, inventory: [], placedItems: [], sceneId: "s", visitedSceneIds: [] };

describe("selectLightsForQuality", () => {
  const eight = Array.from({ length: 14 }, (_, i) => light(`l${i}`));
  it("low 8, medium 10, high 12 (the first ones, in order): 6 of the scene fit with the flashlight", () => {
    expect(selectLightsForQuality(eight, "low").map((l) => l.id)).toEqual(["l0", "l1", "l2", "l3", "l4", "l5", "l6", "l7"]);
    expect(selectLightsForQuality(eight, "medium")).toHaveLength(10);
    expect(selectLightsForQuality(eight, "high")).toHaveLength(MAX_SHADER_LIGHTS);
    expect(QUALITY_LIGHT_COUNT).toEqual({ low: 8, medium: 10, high: 12 });
  });
});

describe("projectLight", () => {
  it("x from the centre of the plane; y as the height relative to the camera", () => {
    const p = projectLight(light("a", { position: [5, 1, 8] }), front);
    expect(p.x).toBe(3);
    expect(p.y).toBe(-4);
    expect(p.direction).toBeNull();
  });
  it("the radius scales with the depth like the sprites", () => {
    expect(radiusDepthFactor(8)).toBeCloseTo(1);
    expect(radiusDepthFactor(-16)).toBeCloseTo(1.4 / 2.94);
    expect(projectLight(light("a", { position: [0, 0, -16] }), front).radius).toBeCloseTo(4 * (1.4 / 2.94));
  });
  it("with depthScale the radius follows the height of the character relative to near (and is extrapolated)", () => {
    const depthScale = { far: { z: 0, height: 4 }, near: { z: 10, height: 8 } };
    expect(radiusDepthFactor(10, depthScale)).toBeCloseTo(1);
    expect(radiusDepthFactor(0, depthScale)).toBeCloseTo(0.5);
    expect(radiusDepthFactor(15, depthScale)).toBeCloseTo(1.25);
    const view = { ...front, depthScale };
    expect(projectLight(light("a", { position: [0, 0, 5] }), view).radius).toBeCloseTo(4 * 0.75);
  });
  it("a spot projects its direction on the plane; straight at the camera it is painted as a point light", () => {
    const right = projectLight(light("s", { kind: "spot", direction: [2, 0, 0] }), front);
    expect(right.direction).toEqual([1, 0]);
    const tilted: BackgroundView = { ...front, cameraUp: [0, Math.cos(0.24), -Math.sin(0.24)] };
    const back = projectLight(light("s", { kind: "spot", direction: [0, 0, -1] }), tilted);
    expect(back.direction).toEqual([0, 1]); // towards the back of the scene = upwards on the screen
    expect(projectLight(light("s", { kind: "spot", direction: [0, 0, 1] }), front).direction).toBeNull();
  });
});

describe("packLightUniforms", () => {
  it("writes position, colour, parameters and direction; it only counts the valid ones", () => {
    const data = createLightUniformData();
    const projected = [
      projectLight(light("a", { position: [5, 1, 8], color: "#ff0000", intensity: 0.5 }), front),
      projectLight(light("off", { intensity: 0 }), front),
      projectLight(light("s", { kind: "spot", direction: [1, 0, 0], angle: 1, softness: 0.4 }), front),
    ];
    packLightUniforms(projected, data);
    expect(data.count).toBe(2);
    expect([...data.positions.slice(0, 2)]).toEqual([3, -4]);
    expect([...data.colors.slice(0, 3)]).toEqual([1, 0, 0]);
    expect([...data.params.slice(0, 4)]).toEqual([0.5, 4, Math.fround(Math.PI / 6), 0.25].map(Math.fround));
    expect([...data.directions.slice(0, 3)]).toEqual([0, 0, 0]);
    expect([...data.params.slice(4, 8)].map((n) => Number(n.toFixed(4)))).toEqual([1, 4, 0.5, 0.4]);
    expect([...data.directions.slice(3, 6)]).toEqual([1, 0, 1]);
  });
  it("an area light passes its half size on the plane and kind 2; its default softness is 1", () => {
    const tilted: BackgroundView = { ...front, cameraUp: [0, Math.cos(0.24), Math.sin(0.24)] };
    const p = projectLight(light("panel", { kind: "area", size: [4, 2] }), tilted);
    expect(p.halfSize![0]).toBeCloseTo(2);
    expect(p.halfSize![1]).toBeCloseTo(Math.cos(0.24));
    expect(p.direction).toBeNull();
    const data = packLightUniforms([p], createLightUniformData());
    expect(data.directions[2]).toBe(LIGHT_KIND_AREA);
    expect(data.directions[0]).toBeCloseTo(2);
    expect(data.params[3]).toBe(1);
    expect(projectLight(light("a"), front).halfSize).toBeNull();
  });
  it("each light carries the mask of the groups it reaches (ADR-0016); indoors by default", () => {
    expect(Array.from(createLightUniformData().groups).every((v) => v === 1)).toBe(true);
    const groups = ["exterior", "far"];
    const data = packLightUniforms(
      [projectLight(light("dentro"), front), projectLight(light("farola", { groups: ["exterior"] }), front),
        projectLight(light("ambas", { groups: ["background", "far"] }), front)],
      createLightUniformData(),
      groups,
    );
    expect(Array.from(data.groups.slice(0, 3))).toEqual([1, 2, 5]);
  });
  it("keeps the world position and the id of each packed light (shadows, ADR-0017)", () => {
    const data = packLightUniforms([projectLight(light("a"), front), projectLight(light("b"), front)], createLightUniformData());
    expect(data.ids).toEqual(["a", "b"]);
    expect(Array.from(data.world.slice(0, 3))).toEqual([...light("a").position]);
  });
  it("no shadows at low quality; with them, the planes with castShadow and baseZ", () => {
    const planes = [
      { id: "p", depth: 0, baseZ: 3, castShadow: true as const, image: "/p.png" },
      { id: "q", depth: 0, castShadow: true as const, image: "/q.png" },
      { id: "r", depth: 0, baseZ: 3, image: "/r.png" },
    ];
    expect(shadowCount(planes, "low")).toBe(0);
    expect(shadowCount(planes, "medium")).toBe(1);
    expect(shadowCount(undefined, "high")).toBe(0);
  });
  it("does not go beyond MAX_SHADER_LIGHTS, and reuses the arrays", () => {
    const data = createLightUniformData();
    const before = data.positions;
    packLightUniforms(Array.from({ length: 12 }, (_, i) => projectLight(light(`l${i}`), front)), data);
    expect(data.count).toBe(MAX_SHADER_LIGHTS);
    expect(data.positions).toBe(before);
  });
});

describe("spriteTintAt", () => {
  const lighting = { ambient: { color: "#ffffff", intensity: 0.2 }, lights: [light("lamp", { when: { flag: "lamp" } })] };
  it("without lighting it does not tint", () => {
    expect(spriteTintAt(undefined, [0, 0, 8], ctx, "medium")).toBeNull();
  });
  it("is evaluateLight at the feet: colour times intensity, with the lights that are on", () => {
    expect(spriteTintAt(lighting, [0, 0, 8], ctx, "medium")).toEqual([0.2, 0.2, 0.2]);
    const on = spriteTintAt(lighting, [1, 0, 8], { ...ctx, flags: { lamp: true } }, "medium")!;
    const ref = evaluateLight(lighting.lights, [1, 0, 8], lighting.ambient);
    expect(on[0]).toBeCloseTo(ref.color[0] * ref.intensity);
    expect(on[0]).toBeGreaterThan(0.2);
  });
  it("applies the profile at the given instant: a flame tints differently at two instants", () => {
    const flame = { ambient: { color: "#000000", intensity: 0 }, lights: [light("candle", { profile: "flame", position: [0, 0, 8] })] };
    const tints = [0, 500, 1000, 1500, 2000].map((t) => spriteTintAt(flame, [1.5, 0, 8], ctx, "medium", null, t)![0]);
    expect(new Set(tints.map((v) => v.toFixed(4))).size).toBeGreaterThan(1);
    // Without a profile, the instant does not matter.
    expect(spriteTintAt(lighting, [1, 0, 8], { ...ctx, flags: { lamp: true } }, "medium", null, 123))
      .toEqual(spriteTintAt(lighting, [1, 0, 8], { ...ctx, flags: { lamp: true } }, "medium", null, 9999));
  });
});

describe("the player's light with an object in the hand", () => {
  afterEach(() => {
    setActivePlayerLight(null);
    setHeldItemPose(null);
  });
  it("the warm fill is a second light of the player, stable between frames", () => {
    const main = light("torch", { kind: "spot" });
    const fill = { id: "torch:fill", kind: "point" as const, position: [0, 0, 8] as [number, number, number], color: "#ffe3bd", intensity: 0.5, radius: 5 };
    setActivePlayerLight(main, fill);
    const lights = getActivePlayerLights();
    expect(lights.map((l) => l.id)).toEqual(["torch", "torch:fill"]);
    setActivePlayerLight(main, fill);
    expect(getActivePlayerLights()).toBe(lights);
    setActivePlayerLight(null);
    expect(getActivePlayerLights()).toHaveLength(0);
  });
  it("the pose of the hand is published and cleared", () => {
    setHeldItemPose({ hand: [1, 2, 3], tip: [4, 5, 6] });
    expect(getHeldItemPose()?.tip).toEqual([4, 5, 6]);
    setHeldItemPose(null);
    expect(getHeldItemPose()).toBeNull();
  });
  it("heldItemGrip: the left hand except to the north; without an anchor, null", () => {
    const hand = { box: [10, 20, 30, 60], visible: true };
    const config = { canvas: 1, pixelScale: 1, views: {} as never, anchors: { "f.png": { width: 100, height: 200, left: hand, right: null } } };
    expect(heldItemGrip(config, "f.png", "east")?.uv).toEqual([0.2, 0.2]);
    expect(heldItemGrip(config, "f.png", "north")).toBeNull();
    expect(heldItemGrip(config, "nothing.png", "east")).toBeNull();
    expect(heldItemLocal([0.5, 0.5], 0.4)).toEqual([0, 0, 0]);
  });
});

describe("lens flare and tilted beam", () => {
  it("the flare only comes out facing the camera, and not at low quality", () => {
    expect(lensFlareStrength("low", 1.5, 1)).toBe(0);
    expect(lensFlareStrength("high", 1, 0.5)).toBe(0);
    expect(lensFlareStrength("high", 1, 1)).toBeCloseTo(1);
    expect(lensFlareStrength("medium", 1, 1)).toBeCloseTo(0.7);
  });
  it("pitch tilts the beam towards the floor without changing its heading", () => {
    const flat = playerLightToSceneLight({ id: "t", kind: "spot", color: "#fff", intensity: 1, radius: 5 }, [0, 0, 0], 0, 0);
    const down = playerLightToSceneLight({ id: "t", kind: "spot", color: "#fff", intensity: 1, radius: 5, pitch: 0.4 }, [0, 0, 0], 0, 0);
    expect(flat.direction).toEqual([0, -0, 1]);
    expect(down.direction![1]).toBeLessThan(0);
    expect(down.direction![0]).toBeCloseTo(0);
  });
});

describe("the object in the hand when talking", () => {
  it("the still pose, talking and getting angry look to the front; walking, by the current direction", () => {
    expect(frameFacing("david_idle.png")).toBe("south");
    expect(frameFacing("david_speaking_0003.png")).toBe("south");
    expect(frameFacing("david_angry_0001.png")).toBe("south");
    expect(frameFacing("david-walk-south-speaking_0002.png")).toBe("south");
    expect(frameFacing("david-walk-west_0004.png")).toBeNull();
  });
});

describe("the flashlight does not light the player's back", () => {
  it("it arrives whole from the front and sideways, and not at all towards the back", () => {
    expect(ownLightFactor(0)).toBe(1);
    expect(ownLightFactor(Math.PI / 2)).toBe(1);
    expect(ownLightFactor(Math.PI)).toBe(0);
    const mid = ownLightFactor((3 * Math.PI) / 4);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });
});

describe("baked receiver map", () => {
  const view: ShadowView = { cameraY: 5.4, cameraZ: 25, tilt: -0.24, width: 34.28, height: 19.28, centerX: 0, floorY: -2.3, farZ: 2, nearZ: 40 };
  const texel = (data: Uint16Array, w: number, h: number, i: number, j: number) => {
    const o = ((h - 1 - j) * w + i) * 4;
    return [0, 1, 2].map((k) => DataUtils.fromHalfFloat(data[o + k]!));
  };
  it("without walls it is the usual floor (frameToReceiver), and with a wall, its points", () => {
    const w = 8, h = 6;
    const plain = bakeReceiverMap([], view, w, h);
    const walls = compileShadowWalls([{ id: "r", mask: [[0.5, 0], [1, 0], [1, 1], [0.5, 0.7]], base: [[0.5, 0.7], [1, 1]] }]);
    const baked = bakeReceiverMap(walls, view, w, h);
    for (const [i, j] of [[1, 1], [2, 4], [6, 4]]) {
      const frame: [number, number] = [(i! + 0.5) / w, (j! + 0.5) / h];
      const expected = i! < 4 ? frameToReceiver(frame, view) : frameToWallReceiver(frame, walls[0]!, view);
      texel(baked, w, h, i!, j!).forEach((v, k) => expect(v).toBeCloseTo(expected[k]!, 1));
      texel(plain, w, h, i!, j!).forEach((v, k) => expect(v).toBeCloseTo(frameToReceiver(frame, view)[k]!, 1));
    }
  });
  it("baking the whole map with walls does not take long", () => {
    const walls = compileShadowWalls([
      { id: "l", mask: [[0, 0], [0.36, 0.16], [0.36, 0.44], [0, 1]], base: [[0, 1], [0.36, 0.44]] },
      { id: "r", mask: [[1, 0], [0.64, 0.16], [0.64, 0.44], [1, 1]], base: [[0.64, 0.44], [1, 1]] },
    ]);
    const start = performance.now();
    const data = bakeReceiverMap(walls, view);
    const ms = performance.now() - start;
    console.info("baking the receiver map:", ms.toFixed(1), "ms,", (data.byteLength / 1024).toFixed(0), "KB");
    expect(data.length).toBe(RECEIVER_MAP_SIZE[0] * RECEIVER_MAP_SIZE[1] * 4);
    expect(ms).toBeLessThan(250);
  });
});
