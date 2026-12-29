import { afterEach, describe, expect, it } from "vitest";
import { DataTexture } from "three";
import type { SceneLighting, ScenePlane } from "@pointclick-engine/engine-core";

import { autoLightingQuality } from "../lighting/autoQuality";
import { lightsForFrame, resetFrameLights } from "../lighting/frameLights";
import { createLightUniformData } from "../lighting/backgroundLights";
import {
  createLightingMaterial,
  createSharedLightingUniforms,
  lightingDefines,
  syncLightCount,
} from "../lighting/lightingMaterial";
import { planeBounds } from "../scene/ScenePlanes";

const tex = () => new DataTexture(new Uint8Array(4), 1, 1);

describe("autoLightingQuality (20.11)", () => {
  it("software renderer: low", () => {
    expect(autoLightingQuality({ renderer: "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)" })).toBe("low");
    expect(autoLightingQuality({ renderer: "llvmpipe (LLVM 15.0.7, 256 bits)" })).toBe("low");
    expect(autoLightingQuality({ renderer: "Microsoft Basic Render Driver" })).toBe("low");
  });
  it("touch with little memory: low; touch with memory, or a desktop: medium", () => {
    expect(autoLightingQuality({ renderer: "Adreno (TM) 610", coarsePointer: true, deviceMemory: 3 })).toBe("low");
    expect(autoLightingQuality({ renderer: "Apple GPU", coarsePointer: true, deviceMemory: 8 })).toBe("medium");
    expect(autoLightingQuality({ renderer: "Apple GPU", coarsePointer: true })).toBe("medium");
    expect(autoLightingQuality({ renderer: "NVIDIA GeForce RTX 4070", deviceMemory: 2 })).toBe("medium");
  });
  it("?lighting= forces it, if it is valid", () => {
    expect(autoLightingQuality({ renderer: "SwiftShader", override: "medium" })).toBe("medium");
    expect(autoLightingQuality({ renderer: "NVIDIA", override: "HIGH" })).toBe("high");
    expect(autoLightingQuality({ renderer: "SwiftShader", override: "ultra" })).toBe("low");
  });
});

describe("lightingDefines: variants of the shader", () => {
  it("a layer without extras compiles none (and starts without lights)", () => {
    expect(lightingDefines({})).toEqual({ LIGHT_COUNT: "0" });
  });
  it("each extra only with its texture; those 'from the frame' only if there is a texture", () => {
    expect(lightingDefines({ dark: tex(), emissive: tex(), darkFromFrame: true })).toEqual({
      LIGHT_COUNT: "0", HAS_DARK: "", DARK_FROM_FRAME: "", HAS_EMISSIVE: "",
    });
    expect(lightingDefines({ darkFromFrame: true, emissiveFromFrame: true })).toEqual({ LIGHT_COUNT: "0" });
    expect(lightingDefines({ mask: tex(), flow: tex(), blur: true })).toEqual({ LIGHT_COUNT: "0", HAS_MASK: "", HAS_FLOW: "", USE_BLUR: "" });
    // Depth map of a plane: only with its texture.
    expect(lightingDefines({ depthMap: tex() })).toEqual({ LIGHT_COUNT: "0", HAS_DEPTH_MAP: "" });
    expect(lightingDefines({ depthMap: null })).toEqual({ LIGHT_COUNT: "0" });
    // Atmosphere of a group (ADR-0016); night only with an atmosphere and its texture.
    expect(lightingDefines({ atmosphere: true, night: tex() })).toEqual({ LIGHT_COUNT: "0", HAS_ATMOSPHERE: "", HAS_NIGHT_IMAGE: "" });
    expect(lightingDefines({ atmosphere: true })).toEqual({ LIGHT_COUNT: "0", HAS_ATMOSPHERE: "" });
    expect(lightingDefines({ night: tex() })).toEqual({ LIGHT_COUNT: "0" });
    // Shadows of the planes (ADR-0017): as many occluders as there are, up to 4; without them, nothing.
    expect(lightingDefines({ shadows: 2 })).toEqual({ LIGHT_COUNT: "0", HAS_SHADOWS: "", OCCLUDER_COUNT: "2" });
    expect(lightingDefines({ shadows: 9 })).toEqual({ LIGHT_COUNT: "0", HAS_SHADOWS: "", OCCLUDER_COUNT: "4" });
    expect(lightingDefines({ shadows: 0 })).toEqual({ LIGHT_COUNT: "0" });
  });
  it("syncLightCount: the variant follows the number of lights and only compiles when it changes", () => {
    const shared = createSharedLightingUniforms(createLightUniformData());
    const material = createLightingMaterial(shared, { lit: tex() });
    const version = material.version;
    shared.uLightCount.value = 3;
    syncLightCount(material);
    expect(material.defines.LIGHT_COUNT).toBe("3");
    expect(material.version).toBe(version + 1);
    syncLightCount(material);
    expect(material.version).toBe(version + 1);
  });
});

describe("planeBounds: geometry fitted to the mask", () => {
  const hole: ScenePlane = { id: "hall", depth: -0.6, mask: [[0.45, 0.17], [0.57, 0.17], [0.57, 0.6], [0.45, 0.6]] };
  it("without a mask or rect: the whole frame", () => {
    expect(planeBounds({ id: "p", depth: 0 })).toEqual({ frame: [0, 0, 1, 1], uv: [0, 0, 1, 1] });
  });
  it("with a mask: its box, with the UV of the image (v upwards)", () => {
    const b = planeBounds(hole);
    expect(b.frame.map((n) => +n.toFixed(4))).toEqual([0.45, 0.17, 0.12, 0.43]);
    expect(b.uv.map((n) => +n.toFixed(4))).toEqual([0.45, 0.4, 0.57, 0.83]);
  });
  it("with rect: the box cut to the rect, and the UV of the placed image", () => {
    const b = planeBounds({ ...hole, rect: [0, -0.15, 1, 1] });
    expect(b.frame.map((n) => +n.toFixed(4))).toEqual([0.45, 0.17, 0.12, 0.43]);
    expect(b.uv.map((n) => +n.toFixed(4))).toEqual([0.45, 0.25, 0.57, 0.68]);
  });
  it("the margin makes the box bigger (a plane in front moves its cut-out)", () => {
    const b = planeBounds(hole, [0.02, 0.01]);
    expect(b.frame.map((n) => +n.toFixed(4))).toEqual([0.43, 0.16, 0.16, 0.45]);
  });
});

describe("lightsForFrame: one list per frame", () => {
  afterEach(() => resetFrameLights());
  const lighting: SceneLighting = {
    ambient: { color: "#000", intensity: 0 },
    lights: [{ id: "l", kind: "point", position: [0, 0, 0], color: "#fff", intensity: 1, radius: 2, profile: "flame" }],
  };
  const scene = { ground: { minX: -17, maxX: 17, minZ: 0, maxZ: 40, y: -2.5 } };
  const ctx = { flags: {}, inventory: [], placedItems: [], sceneId: "s", visitedSceneIds: [] };
  it("same data: the same list; another instant: another", () => {
    const a = lightsForFrame(lighting, scene, ctx, "medium", null, 100, [0, 0]);
    expect(lightsForFrame(lighting, scene, ctx, "medium", null, 100, [0, 0])).toBe(a);
    const b = lightsForFrame(lighting, scene, ctx, "medium", null, 200, [0, 0]);
    expect(b).not.toBe(a);
    expect(b[0]!.intensity).not.toBe(a[0]!.intensity);
  });
  it("changes with the state (flags) and with the quality", () => {
    const a = lightsForFrame(lighting, scene, ctx, "medium", null, 0, [0, 0]);
    expect(lightsForFrame(lighting, scene, { ...ctx, flags: { x: true } }, "medium", null, 0, [0, 0])).not.toBe(a);
    expect(lightsForFrame(lighting, scene, ctx, "low", null, 0, [0, 0])).not.toBe(a);
  });
});
