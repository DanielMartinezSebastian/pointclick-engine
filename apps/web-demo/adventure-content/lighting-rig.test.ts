import { describe, expect, it } from "vitest";
import { adventureScenes } from "./scenes";
import { applyRig, initialRig, parseRig, rigJSON } from "./lighting-rig";
import { FLASHLIGHT_LIT } from "./flashlight";
import minePreset from "./lighting/mine.json";

const sceneWithConditions = () => adventureScenes.find((s) => s.lighting?.lights?.some((l) => l.when))!;

describe("lighting settings (rig)", () => {
  it.each(adventureScenes.map((s) => [s.id, s] as const))("there and back without losses in %s", (_, scene) => {
    const rig = initialRig(scene), text = rigJSON(scene.id, rig);
    expect(rigJSON(scene.id, parseRig(text, scene))).toBe(text);
    expect(applyRig(scene, parseRig(text, scene)).lighting).toEqual(JSON.parse(text).lighting);
  });
  it("accepts the approved v1 settings of the mine, exported from /lab/relighting", () => {
    const mine = adventureScenes.find((s) => s.id === "adv-mine")!;
    expect(parseRig(JSON.stringify(minePreset), mine).lighting.ambient).toEqual(minePreset.lighting.ambient);
    expect(() => parseRig(JSON.stringify(minePreset), adventureScenes[0])).toThrow("adv-mine");
  });
  it("migrates old drafts and loose lighting blocks", () => {
    const scene = adventureScenes[0], lighting = initialRig(scene).lighting;
    expect(parseRig(JSON.stringify({ lighting, depthScale: scene.depthScale }), scene).playerLight.id).toBe("torch");
    expect(parseRig(JSON.stringify(lighting), scene).lighting.ambient).toEqual(lighting.ambient);
  });
  it("stored settings do not freeze the scene: planes, shadows and walls come from the content", () => {
    // A draft older than the shadows of the door: planes without castShadow, no shadow walls.
    const room = adventureScenes.find((s) => s.id === "adv-room")!, old = JSON.parse(rigJSON(room.id, initialRig(room)));
    for (const plane of old.planes) delete plane.castShadow;
    delete old.lighting.shadowWalls; delete old.contentLights;
    old.lighting.lights = old.lighting.lights.filter((l: { id: string }) => l.id !== "hallway-spill");
    const rig = parseRig(JSON.stringify(old), room);
    expect(rig.planes).toEqual(room.planes);
    expect(rig.lighting.shadowWalls).toEqual(room.lighting!.shadowWalls);
    // Without the list of known lights, there is no telling whether the author removed it: it is not added.
    expect(rig.lighting.lights!.some((l) => l.id === "hallway-spill")).toBe(false);
    expect(rig.contentLights).toEqual(room.lighting!.lights!.map((l) => l.id));
  });
  it("new lights in the code reach the stored settings; those the author deleted do not", () => {
    const room = adventureScenes.find((s) => s.id === "adv-room")!, saved = JSON.parse(rigJSON(room.id, initialRig(room)));
    saved.contentLights = saved.contentLights.filter((id: string) => id !== "hallway-spill");
    saved.lighting.lights = saved.lighting.lights.filter((l: { id: string }) => !["hallway-spill", "monitor"].includes(l.id));
    const ids = parseRig(JSON.stringify(saved), room).lighting.lights!.map((l) => l.id);
    expect(ids).toContain("hallway-spill");
    expect(ids).not.toContain("monitor");
  });
  it("of the shadow of a plane, only whether it casts one and its opacity are kept", () => {
    const room = adventureScenes.find((s) => s.id === "adv-room")!, saved = JSON.parse(rigJSON(room.id, initialRig(room)));
    const frame = saved.planes.find((p: { id: string }) => p.id === "room-door-frame"), wall = saved.planes.find((p: { id: string }) => p.id === "room-wall");
    frame.castShadow = { lights: ["otra"], strength: 0.4 }; wall.castShadow = false;
    const planes = parseRig(JSON.stringify(saved), room).planes!;
    const authored = room.planes!.find((p) => p.id === "room-door-frame")!.castShadow as object;
    expect(planes.find((p) => p.id === "room-door-frame")!.castShadow).toEqual({ ...authored, strength: 0.4 });
    expect(planes.find((p) => p.id === "room-wall")!.castShadow).toBe(false);
  });
  it("always keeps the conditions of the story", () => {
    const scene = sceneWithConditions(), rig = JSON.parse(rigJSON(scene.id, initialRig(scene)));
    delete rig.playerLight.when;
    for (const light of rig.lighting.lights) light.when = { flag: "hacked" };
    const parsed = parseRig(JSON.stringify(rig), scene);
    expect(parsed.playerLight.when).toEqual(FLASHLIGHT_LIT);
    for (const light of parsed.lighting.lights ?? []) expect(light.when).toEqual(scene.lighting!.lights!.find((l) => l.id === light.id)!.when);
    for (const plane of parsed.planes ?? []) expect(plane.when).toEqual(scene.planes!.find((p) => p.id === plane.id)!.when);
  });
  it.each([
    ["texto", "no es json"], ["lista", "[]"], ["another scene", JSON.stringify({ sceneId: "otra", lighting: { ambient: { color: "#fff", intensity: 1 } } })],
    ["no ambient", JSON.stringify({ lighting: { lights: [] } })], ["lights not a list", JSON.stringify({ lighting: { ambient: { color: "#fff", intensity: 1 }, lights: {} } })],
    ["null light", JSON.stringify({ lighting: { ambient: { color: "#fff", intensity: 1 }, lights: [null] } })],
    ["null particle", JSON.stringify({ lighting: { ambient: { color: "#fff", intensity: 1 }, particles: [null] } })],
    ["planes not a list", JSON.stringify({ lighting: { ambient: { color: "#fff", intensity: 1 } }, planes: {} })],
    ["linterna nula", JSON.stringify({ lighting: { ambient: { color: "#fff", intensity: 1 } }, playerLight: null })],
    ["superficie nula", JSON.stringify({ lighting: { ambient: { color: "#fff", intensity: 1 } }, characterSurface: null })],
    ["relief out of range", JSON.stringify({ lighting: { ambient: { color: "#fff", intensity: 1 } }, characterSurface: { normals: true, normalStrength: 9, rimLight: { strength: 1, width: 1 } } })],
    ["flare no booleano", JSON.stringify({ lighting: { ambient: { color: "#fff", intensity: 1 } }, playerLight: { ...initialRig(adventureScenes[0]).playerLight, flare: "sí" } })],
  ])("rejects malformed data: %s", (_, text) => {
    expect(() => parseRig(text, adventureScenes[0])).toThrow(Error);
  });
});
