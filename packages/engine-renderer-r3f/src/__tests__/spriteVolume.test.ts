import { describe, expect, it } from "vitest";
import { DataTexture, Matrix3, Matrix4, MeshBasicMaterial, ShaderLib, Texture, Vector3, type WebGLRenderer } from "three";
import type { SceneLight } from "@pointclick-engine/engine-core";
import { MAX_SHADER_LIGHTS } from "../lighting/backgroundLights";
import { ensureSpriteVolume, setSpriteNormalFrame, spriteVolumeBasis, updateSpriteVolume } from "../lighting/spriteVolume";
import { ensureSpriteBlur } from "../lighting/spriteBlur";
import { toSpriteAnimation, validateSpriteSurface, type CharacterDefinition } from "../sprite/character";
import { buildSpeakingAnimation } from "../sprite/speakingAnimation";
import { selectNpcAnimation } from "../sprite/npcAnimation";
import { haloConeVisibility } from "../lighting/SpriteLightHalo";

const clip = { frames: ["a", "b", "c"], normalFrames: ["na", "nb", "nc"], fps: 8, normalStrength: 0.8, mirror: true, foot: 3 };
const character: CharacterDefinition = { id: "normal", clips: { idle: clip, north: clip, south: clip, east: clip, west: clip }, speaking: clip };
const light: SceneLight = { id: "test", kind: "point", position: [-2, 1, 3], radius: 8, color: "#ffffff", intensity: 1 };

describe("surface frame registration", () => {
  it("keeps normals and mirror in resolved clips and rejects missing frames", () => {
    expect(toSpriteAnimation(clip)).toMatchObject({ normalFrames: clip.normalFrames, normalStrength: 0.8, flipX: true, foot: 3 });
    expect(() => validateSpriteSurface({ ...clip, normalFrames: ["na"] })).toThrow(/one non-empty URL/);
    expect(() => validateSpriteSurface({ ...clip, normalFrames: ["na", "", "nc"] })).toThrow();
    for (const normalStrength of [-1, 3, NaN, Infinity]) expect(() => validateSpriteSurface({ ...clip, normalStrength })).toThrow(/finite/);
  });
  it("speaking reorders normals with the same indices as the color frames", () => {
    for (const seed of [0, 3, 11]) {
      const animation = buildSpeakingAnimation(seed, 28, clip.frames, toSpriteAnimation(clip));
      expect(animation.normalFrames).toEqual(animation.frames.map((url) => clip.normalFrames[clip.frames.indexOf(url)]));
      expect(animation.flipX).toBe(true);
      expect(animation.normalStrength).toBe(0.8);
    }
  });
  it("NPC stills trim both sequences; speech and idle fallback preserve their maps", () => {
    expect(selectNpcAnimation(character, "west", false, 1, 28).normalFrames).toEqual(["na"]);
    for (const c of [character, { ...character, speaking: undefined }]) {
      const animation = selectNpcAnimation(c, "west", true, 3, 28);
      expect(animation.normalFrames).toEqual(animation.frames.map((url) => clip.normalFrames[clip.frames.indexOf(url)]));
    }
  });
});

describe("world-space volume lighting", () => {
  it("keeps rim opt-in, follows alpha frames and scales width by native canvas", () => {
    const material = new MeshBasicMaterial();
    const a = new DataTexture(new Uint8Array(93 * 255 * 4), 93, 255);
    const b = new DataTexture(new Uint8Array(278 * 764 * 4), 278, 764);
    material.map = a;
    setSpriteNormalFrame(material, new Texture());
    const u = ensureSpriteVolume(material);
    expect(u.uVolumeRim.value.x).toBe(0);
    setSpriteNormalFrame(material, new Texture(), 1, { strength: 0.8, width: 2 });
    expect(u.uVolumeAlpha.value).toBe(a);
    expect(u.uVolumeRim.value.y).toBeCloseTo(2 / 256 * 255 / 93);
    expect(u.uVolumeRim.value.z).toBe(2 / 256);
    material.map = b;
    setSpriteNormalFrame(material, new Texture(), 1, { strength: 0.8, width: 2 });
    expect(u.uVolumeAlpha.value).toBe(b);
    expect(u.uVolumeRim.value.y).toBeCloseTo(2 / 256 * 764 / 278);
    expect(toSpriteAnimation({ ...clip, rimLight: { strength: 1 } }).rimLight).toEqual({ strength: 1 });
    expect(buildSpeakingAnimation(0, 20, clip.frames, { rimLight: { strength: 1 } }).rimLight).toEqual({ strength: 1 });
    expect(() => validateSpriteSurface({ ...clip, rimLight: { strength: -1 } })).toThrow(/rimLight/);
    expect(() => validateSpriteSurface({ ...clip, rimLight: { strength: 1, width: 0 } })).toThrow(/rimLight/);
    material.dispose(); a.dispose(); b.dispose();
  });
  it("only shows a spot source when its cone faces the camera", () => {
    expect(haloConeVisibility(light, new Vector3(0, 0, 1))).toBe(1);
    expect(haloConeVisibility({ ...light, kind: "spot", direction: [0, 0, 1] }, new Vector3(0, 0, 1))).toBe(1);
    expect(haloConeVisibility({ ...light, kind: "spot", direction: [0, 0, -1] }, new Vector3(0, 0, 1))).toBe(0);
  });
  it("reflects tangent X exactly once and preserves rotation without screen scale", () => {
    const world = new Matrix4().makeRotationZ(Math.PI / 2).scale(new Vector3(-3, 5, 1));
    const basis = spriteVolumeBasis(world);
    const right = new Vector3(1, 0, 0).applyMatrix3(basis);
    expect(right.x).toBeCloseTo(0);
    expect(right.y).toBeCloseTo(-1);
    expect(new Vector3(0, 1, 0).applyMatrix3(basis).x).toBeCloseTo(-1);
    expect(new Vector3(0, 0, 1).applyMatrix3(basis).z).toBeCloseTo(1);
  });
  it("packs world lights with shadow/self transmission and caps them at the shader limit", () => {
    const material = new MeshBasicMaterial();
    setSpriteNormalFrame(material, new Texture());
    const u = ensureSpriteVolume(material);
    updateSpriteVolume(material, new Matrix3(), { ambient: { color: "#ffffff", intensity: 0.2 }, lights: Array(MAX_SHADER_LIGHTS + 4).fill(light) }, () => 0.25);
    expect(u.uVolumeCount.value).toBe(MAX_SHADER_LIGHTS);
    expect(u.uVolumePositions.value[0].toArray()).toEqual([-2, 1, 3]);
    expect(u.uVolumeParams.value[0].x).toBe(0.25);
    expect(u.uVolumeAmbient.value.r).toBe(0.2);
    material.dispose();
  });
  it("disables volume when the current frame has no map, restoring legacy tint", () => {
    const material = new MeshBasicMaterial();
    expect(updateSpriteVolume(material, new Matrix3(), null)).toBe(false);
    setSpriteNormalFrame(material, new Texture());
    updateSpriteVolume(material, new Matrix3(), { ambient: { color: "#ffffff", intensity: 1 }, lights: [] });
    const u = ensureSpriteVolume(material);
    expect(u.uVolumeOn.value).toBe(1);
    setSpriteNormalFrame(material, null);
    expect(u.uVolumeOn.value).toBe(0);
    expect(updateSpriteVolume(material, new Matrix3(), null)).toBe(false);
    setSpriteNormalFrame(material, new Texture());
    expect(updateSpriteVolume(material, new Matrix3(), null)).toBe(true);
    expect(u.uVolumeOn.value).toBe(0);
    material.dispose();
  });
  it("preserves spot, area and zero-radius semantics", () => {
    const material = new MeshBasicMaterial();
    setSpriteNormalFrame(material, new Texture());
    updateSpriteVolume(material, new Matrix3(), { ambient: { color: "#ffffff", intensity: 0 }, lights: [
      { ...light, kind: "spot" },
      { ...light, kind: "spot", direction: [0, 0, -2] },
      { ...light, kind: "area", size: [4, 2], softness: 0 },
      { ...light, radius: 0 },
    ] });
    const u = ensureSpriteVolume(material);
    expect(Array.from(u.uVolumeKinds.value).slice(0, 4)).toEqual([0, 1, 2, 0]);
    expect(u.uVolumeDirections.value[1].z).toBe(-1);
    expect(u.uVolumeAreas.value[2].toArray()).toEqual([2, 1]);
    expect(u.uVolumeParams.value[2].w).toBe(0);
    expect(u.uVolumeParams.value[3].x).toBe(0);
    material.dispose();
  });
});

describe("shader patch composition", () => {
  for (const blurFirst of [true, false]) it(`keeps blur and volume when blurFirst=${blurFirst}`, () => {
    const material = new MeshBasicMaterial();
    if (blurFirst) ensureSpriteBlur(material);
    ensureSpriteVolume(material);
    if (!blurFirst) ensureSpriteBlur(material);
    const key = material.customProgramCacheKey();
    const shader = { ...ShaderLib.basic, uniforms: {} };
    material.onBeforeCompile(shader, {} as WebGLRenderer);
    expect(shader.fragmentShader).toContain("diffuseColor.rgb * volumeLight(volumeRim) + volumeRim");
    expect(shader.fragmentShader).toContain("uSpriteBlur.x");
    expect(shader.vertexShader).toContain("modelMatrix * vec4(position, 1.0)");
    expect(shader.uniforms).toHaveProperty("uVolumeNormal");
    expect(shader.uniforms).toHaveProperty("uSpriteBlur");
    expect(key).toContain("sprite-volume-v2");
    expect(key).toContain("pointclick-sprite-blur");
    ensureSpriteVolume(material); ensureSpriteBlur(material);
    expect(material.customProgramCacheKey()).toBe(key);
    material.dispose();
    // Three lets a disposed material be uploaded again: do not duplicate GLSL declarations.
    ensureSpriteVolume(material); ensureSpriteBlur(material);
    expect(material.customProgramCacheKey()).toBe(key);
  });
});
