import { describe, expect, it } from "vitest";
import { buildScene, DEFAULTS, exportRig, initialLights, rigCharacter, rigPlayerLight, sourceScene } from "./model";
import { flashlightPlayerLight } from "../../../adventure-content/flashlight";

describe("integrated lighting rig", () => {
  it("copies adventure art/geometry and makes all authored casters available to edited lights", () => {
    const before = structuredClone(sourceScene("mine"));
    const scene = buildScene("mine", DEFAULTS, initialLights("mine"));
    expect(scene.lighting!.dark).toBe(before.lighting!.dark);
    expect(scene.lighting!.shadowWalls).toEqual(before.lighting!.shadowWalls);
    expect(scene.ground).toEqual(before.ground); expect(scene.walls).toEqual(before.walls);
    expect(scene.planes!.filter((plane) => plane.castShadow).every((plane) => typeof plane.castShadow === "object" && plane.castShadow.lights === undefined)).toBe(true);
    expect(sourceScene("mine")).toEqual(before);
    expect(buildScene("mine", { ...DEFAULTS, shadows: false }, []).planes!.every((plane) => !plane.castShadow)).toBe(true);
  });
  it("exports puzzle conditions and disables halos in the transferable data", () => {
    const lights = initialLights("engine");
    lights[0].enabled = false;
    const output = exportRig("engine", { ...DEFAULTS, halos: false }, lights);
    expect(output.playerLight.when).toEqual(flashlightPlayerLight.when);
    expect(output.playerLight.fill!.offset).toEqual([0, DEFAULTS.fillHeight, DEFAULTS.fillForward]);
    expect(output.lighting.lights.map((light) => light.id)).not.toContain(lights[0].id);
    expect(output.lighting.lights.every((light) => light.halo === undefined)).toBe(true);
    expect(output.lighting.lights.find((light) => light.when)?.when).toEqual(lights.find((light) => light.enabled && light.when)?.when);
  });
  it("keeps normal maps registered while tuning rim and normal strength", () => {
    const character = rigCharacter(DEFAULTS);
    expect(character.clips.west.normalFrames!.length).toBe(character.clips.west.frames.length);
    expect(character.clips.west.mirror).toBe(true);
    expect(character.clips.west.rimLight?.strength).toBe(DEFAULTS.rim);
    expect(rigCharacter({ ...DEFAULTS, normals: false }).clips.idle.normalFrames).toBeUndefined();
    expect(rigPlayerLight({ ...DEFAULTS, torch: false }).fill!.intensity).toBe(0);
  });
  it("starts from the reviewed mine lights and exports portable particle emitters", () => {
    expect(initialLights("mine").map((l) => l.id)).toEqual(["mine-lantern", "tunnel-glow", "rig-light-2", "rig-light-3"]);
    expect(DEFAULTS).toMatchObject({ torchIntensity: 3, torchColor: "#deddce", fill: 0.7, fillHeight: 1.35, fillForward: 2 });
    const rig = exportRig("mine", { ...DEFAULTS, particles: "fireflies" }, initialLights("mine"));
    expect(rig.lighting.particles![0]).toMatchObject({ kind: "fireflies", count: 32, light: { count: 2, intensity: 0.35 } });
    expect(exportRig("mine", DEFAULTS, []).lighting.particles).toEqual([]);
  });
});
