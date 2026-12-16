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
  it("renderer de software: low", () => {
    expect(autoLightingQuality({ renderer: "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)" })).toBe("low");
    expect(autoLightingQuality({ renderer: "llvmpipe (LLVM 15.0.7, 256 bits)" })).toBe("low");
    expect(autoLightingQuality({ renderer: "Microsoft Basic Render Driver" })).toBe("low");
  });
  it("táctil con poca memoria: low; táctil con memoria o escritorio: medium", () => {
    expect(autoLightingQuality({ renderer: "Adreno (TM) 610", coarsePointer: true, deviceMemory: 3 })).toBe("low");
    expect(autoLightingQuality({ renderer: "Apple GPU", coarsePointer: true, deviceMemory: 8 })).toBe("medium");
    expect(autoLightingQuality({ renderer: "Apple GPU", coarsePointer: true })).toBe("medium");
    expect(autoLightingQuality({ renderer: "NVIDIA GeForce RTX 4070", deviceMemory: 2 })).toBe("medium");
  });
  it("?lighting= la fuerza, si es válida", () => {
    expect(autoLightingQuality({ renderer: "SwiftShader", override: "medium" })).toBe("medium");
    expect(autoLightingQuality({ renderer: "NVIDIA", override: "HIGH" })).toBe("high");
    expect(autoLightingQuality({ renderer: "SwiftShader", override: "ultra" })).toBe("low");
  });
});

describe("lightingDefines: variantes del shader", () => {
  it("una capa sin extras no compila ninguno (y empieza sin luces)", () => {
    expect(lightingDefines({})).toEqual({ LIGHT_COUNT: "0" });
  });
  it("cada extra solo con su textura; lo de 'del encuadre' solo si hay textura", () => {
    expect(lightingDefines({ dark: tex(), emissive: tex(), darkFromFrame: true })).toEqual({
      LIGHT_COUNT: "0", HAS_DARK: "", DARK_FROM_FRAME: "", HAS_EMISSIVE: "",
    });
    expect(lightingDefines({ darkFromFrame: true, emissiveFromFrame: true })).toEqual({ LIGHT_COUNT: "0" });
    expect(lightingDefines({ mask: tex(), flow: tex(), blur: true })).toEqual({ LIGHT_COUNT: "0", HAS_MASK: "", HAS_FLOW: "", USE_BLUR: "" });
    // Mapa de profundidad de un plano (20.15): solo con su textura.
    expect(lightingDefines({ depthMap: tex() })).toEqual({ LIGHT_COUNT: "0", HAS_DEPTH_MAP: "" });
    expect(lightingDefines({ depthMap: null })).toEqual({ LIGHT_COUNT: "0" });
    // Atmósfera de un grupo (ADR-0016); la noche solo con atmósfera y su textura.
    expect(lightingDefines({ atmosphere: true, night: tex() })).toEqual({ LIGHT_COUNT: "0", HAS_ATMOSPHERE: "", HAS_NIGHT_IMAGE: "" });
    expect(lightingDefines({ atmosphere: true })).toEqual({ LIGHT_COUNT: "0", HAS_ATMOSPHERE: "" });
    expect(lightingDefines({ night: tex() })).toEqual({ LIGHT_COUNT: "0" });
    // Sombras de los planos (ADR-0017): tantos oclusores como haya, hasta 4; sin ellos, nada.
    expect(lightingDefines({ shadows: 2 })).toEqual({ LIGHT_COUNT: "0", HAS_SHADOWS: "", OCCLUDER_COUNT: "2" });
    expect(lightingDefines({ shadows: 9 })).toEqual({ LIGHT_COUNT: "0", HAS_SHADOWS: "", OCCLUDER_COUNT: "4" });
    expect(lightingDefines({ shadows: 0 })).toEqual({ LIGHT_COUNT: "0" });
  });
  it("syncLightCount: la variante sigue al número de luces y solo recompila al cambiar", () => {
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

describe("planeBounds: geometría ajustada a la máscara", () => {
  const hole: ScenePlane = { id: "hall", depth: -0.6, mask: [[0.45, 0.17], [0.57, 0.17], [0.57, 0.6], [0.45, 0.6]] };
  it("sin máscara ni rect: todo el encuadre", () => {
    expect(planeBounds({ id: "p", depth: 0 })).toEqual({ frame: [0, 0, 1, 1], uv: [0, 0, 1, 1] });
  });
  it("con máscara: su caja, con las UV de la imagen (v hacia arriba)", () => {
    const b = planeBounds(hole);
    expect(b.frame.map((n) => +n.toFixed(4))).toEqual([0.45, 0.17, 0.12, 0.43]);
    expect(b.uv.map((n) => +n.toFixed(4))).toEqual([0.45, 0.4, 0.57, 0.83]);
  });
  it("con rect: la caja recortada al rect y las UV de la imagen colocada", () => {
    const b = planeBounds({ ...hole, rect: [0, -0.15, 1, 1] });
    expect(b.frame.map((n) => +n.toFixed(4))).toEqual([0.45, 0.17, 0.12, 0.43]);
    expect(b.uv.map((n) => +n.toFixed(4))).toEqual([0.45, 0.25, 0.57, 0.68]);
  });
  it("el margen agranda la caja (un plano de delante mueve su recorte)", () => {
    const b = planeBounds(hole, [0.02, 0.01]);
    expect(b.frame.map((n) => +n.toFixed(4))).toEqual([0.43, 0.16, 0.16, 0.45]);
  });
});

describe("lightsForFrame: una lista por frame", () => {
  afterEach(() => resetFrameLights());
  const lighting: SceneLighting = {
    ambient: { color: "#000", intensity: 0 },
    lights: [{ id: "l", kind: "point", position: [0, 0, 0], color: "#fff", intensity: 1, radius: 2, profile: "flame" }],
  };
  const scene = { ground: { minX: -17, maxX: 17, minZ: 0, maxZ: 40, y: -2.5 } };
  const ctx = { flags: {}, inventory: [], placedItems: [], sceneId: "s", visitedSceneIds: [] };
  it("mismos datos: la misma lista; otro instante: otra", () => {
    const a = lightsForFrame(lighting, scene, ctx, "medium", null, 100, [0, 0]);
    expect(lightsForFrame(lighting, scene, ctx, "medium", null, 100, [0, 0])).toBe(a);
    const b = lightsForFrame(lighting, scene, ctx, "medium", null, 200, [0, 0]);
    expect(b).not.toBe(a);
    expect(b[0]!.intensity).not.toBe(a[0]!.intensity);
  });
  it("cambia con el estado (flags) y con la calidad", () => {
    const a = lightsForFrame(lighting, scene, ctx, "medium", null, 0, [0, 0]);
    expect(lightsForFrame(lighting, scene, { ...ctx, flags: { x: true } }, "medium", null, 0, [0, 0])).not.toBe(a);
    expect(lightsForFrame(lighting, scene, ctx, "low", null, 0, [0, 0])).not.toBe(a);
  });
});
