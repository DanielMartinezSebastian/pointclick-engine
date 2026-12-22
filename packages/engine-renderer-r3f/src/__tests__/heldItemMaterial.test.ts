import { describe, expect, it } from "vitest";
import { Color, DataTexture, Matrix3, MeshBasicMaterial, ShaderLib, type WebGLRenderer } from "three";
import { createHeldFingerMaterial, updateHeldItemTint } from "../sprite/heldItemMaterial";
import { ensureSpriteVolume, setSpriteNormalFrame, updateSpriteVolume } from "../lighting/spriteVolume";

describe("held item lighting", () => {
  it("preserves darkness and the computed tint across repeated draw passes", () => {
    const material = new MeshBasicMaterial(), darkness = new Color(0, 0, 0), tint = new Color(0.1, 0.2, 0.3);
    updateHeldItemTint(material, darkness, true);
    expect(material.color.toArray()).toEqual([0, 0, 0]);
    updateHeldItemTint(material, tint, false);
    const once = material.color.toArray();
    updateHeldItemTint(material, tint, false);
    expect(material.color.toArray()).toEqual(once);
    expect(material.color.g).toBeCloseTo(0.144);
    expect(tint.toArray()).toEqual([0.1, 0.2, 0.3]);
    updateHeldItemTint(material, tint, true);
    expect(material.color.toArray()).toEqual(tint.toArray());
    material.dispose();
  });
  it("lights the finger cutout with the same normal shader and live uniforms as David", () => {
    const actor = new MeshBasicMaterial(), texture = new DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1);
    actor.map = texture; setSpriteNormalFrame(actor, texture, 1.4);
    const fingers = createHeldFingerMaterial();
    fingers.sync(actor, [0.2, 0.3, 0.4, 0.5]);
    const shader = { uniforms: {}, vertexShader: ShaderLib.basic.vertexShader, fragmentShader: ShaderLib.basic.fragmentShader } as Parameters<MeshBasicMaterial["onBeforeCompile"]>[0];
    fingers.material.onBeforeCompile(shader, {} as WebGLRenderer);
    const uniforms = ensureSpriteVolume(actor);
    expect(shader.uniforms.uVolumeAmbient).toBe(uniforms.uVolumeAmbient);
    expect(shader.uniforms.uVolumeNormal.value).toBe(texture);
    expect(shader.fragmentShader).toContain("diffuseColor.rgb * volumeLight");
    expect(shader.fragmentShader).toContain("vMapUv.x < uHeldFingerBox.x");
    expect(shader.uniforms.uHeldFingerBox.value.toArray()).toEqual([0.2, 0.5, 0.4, 0.7]);
    updateSpriteVolume(actor, new Matrix3(), { ambient: { color: "#ffffff", intensity: 0 }, lights: [] });
    expect(shader.uniforms.uVolumeAmbient.value.toArray()).toEqual([0, 0, 0]);
    updateSpriteVolume(actor, new Matrix3(), { ambient: { color: "#ffffff", intensity: 0.5 }, lights: [] });
    expect(shader.uniforms.uVolumeAmbient.value.toArray()).toEqual([0.5, 0.5, 0.5]);
    expect(fingers.material.map).toBe(actor.map);
    actor.dispose(); fingers.material.dispose(); texture.dispose();
  });
});
