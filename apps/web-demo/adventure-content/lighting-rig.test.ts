import { describe, expect, it } from "vitest";
import { adventureScenes } from "./scenes";
import { applyRig, initialRig, parseRig, rigJSON } from "./lighting-rig";
import { FLASHLIGHT_LIT } from "./flashlight";
import minePreset from "./lighting/mine.json";

const sceneWithConditions = () => adventureScenes.find((s) => s.lighting?.lights?.some((l) => l.when))!;

describe("ajuste de iluminación (rig)", () => {
  it.each(adventureScenes.map((s) => [s.id, s] as const))("ida y vuelta sin pérdidas en %s", (_, scene) => {
    const rig = initialRig(scene), text = rigJSON(scene.id, rig);
    expect(rigJSON(scene.id, parseRig(text, scene))).toBe(text);
    expect(applyRig(scene, parseRig(text, scene)).lighting).toEqual(JSON.parse(text).lighting);
  });
  it("acepta el ajuste v1 aprobado de la mina, exportado desde /lab/relighting", () => {
    const mine = adventureScenes.find((s) => s.id === "adv-mine")!;
    expect(parseRig(JSON.stringify(minePreset), mine).lighting.ambient).toEqual(minePreset.lighting.ambient);
    expect(() => parseRig(JSON.stringify(minePreset), adventureScenes[0])).toThrow("adv-mine");
  });
  it("migra los borradores antiguos y los bloques lighting sueltos", () => {
    const scene = adventureScenes[0], lighting = initialRig(scene).lighting;
    expect(parseRig(JSON.stringify({ lighting, depthScale: scene.depthScale }), scene).playerLight.id).toBe("torch");
    expect(parseRig(JSON.stringify(lighting), scene).lighting.ambient).toEqual(lighting.ambient);
  });
  it("un ajuste guardado no congela la escena: planos, sombras y paredes salen del contenido", () => {
    // Un borrador anterior a las sombras de la puerta: planos sin castShadow, sin paredes de sombra.
    const room = adventureScenes.find((s) => s.id === "adv-room")!, old = JSON.parse(rigJSON(room.id, initialRig(room)));
    for (const plane of old.planes) delete plane.castShadow;
    delete old.lighting.shadowWalls; delete old.contentLights;
    old.lighting.lights = old.lighting.lights.filter((l: { id: string }) => l.id !== "hallway-spill");
    const rig = parseRig(JSON.stringify(old), room);
    expect(rig.planes).toEqual(room.planes);
    expect(rig.lighting.shadowWalls).toEqual(room.lighting!.shadowWalls);
    // Sin la lista de luces conocidas no se sabe si la quitó el autor: no se añade.
    expect(rig.lighting.lights!.some((l) => l.id === "hallway-spill")).toBe(false);
    expect(rig.contentLights).toEqual(room.lighting!.lights!.map((l) => l.id));
  });
  it("las luces nuevas del código llegan a los ajustes guardados; las borradas por el autor, no", () => {
    const room = adventureScenes.find((s) => s.id === "adv-room")!, saved = JSON.parse(rigJSON(room.id, initialRig(room)));
    saved.contentLights = saved.contentLights.filter((id: string) => id !== "hallway-spill");
    saved.lighting.lights = saved.lighting.lights.filter((l: { id: string }) => !["hallway-spill", "monitor"].includes(l.id));
    const ids = parseRig(JSON.stringify(saved), room).lighting.lights!.map((l) => l.id);
    expect(ids).toContain("hallway-spill");
    expect(ids).not.toContain("monitor");
  });
  it("de la sombra de un plano solo se conserva si la hace y su opacidad", () => {
    const room = adventureScenes.find((s) => s.id === "adv-room")!, saved = JSON.parse(rigJSON(room.id, initialRig(room)));
    const frame = saved.planes.find((p: { id: string }) => p.id === "room-door-frame"), wall = saved.planes.find((p: { id: string }) => p.id === "room-wall");
    frame.castShadow = { lights: ["otra"], strength: 0.4 }; wall.castShadow = false;
    const planes = parseRig(JSON.stringify(saved), room).planes!;
    const authored = room.planes!.find((p) => p.id === "room-door-frame")!.castShadow as object;
    expect(planes.find((p) => p.id === "room-door-frame")!.castShadow).toEqual({ ...authored, strength: 0.4 });
    expect(planes.find((p) => p.id === "room-wall")!.castShadow).toBe(false);
  });
  it("conserva siempre las condiciones de la historia", () => {
    const scene = sceneWithConditions(), rig = JSON.parse(rigJSON(scene.id, initialRig(scene)));
    delete rig.playerLight.when;
    for (const light of rig.lighting.lights) light.when = { flag: "hacked" };
    const parsed = parseRig(JSON.stringify(rig), scene);
    expect(parsed.playerLight.when).toEqual(FLASHLIGHT_LIT);
    for (const light of parsed.lighting.lights ?? []) expect(light.when).toEqual(scene.lighting!.lights!.find((l) => l.id === light.id)!.when);
    for (const plane of parsed.planes ?? []) expect(plane.when).toEqual(scene.planes!.find((p) => p.id === plane.id)!.when);
  });
  it.each([
    ["texto", "no es json"], ["lista", "[]"], ["otra escena", JSON.stringify({ sceneId: "otra", lighting: { ambient: { color: "#fff", intensity: 1 } } })],
    ["sin ambiente", JSON.stringify({ lighting: { lights: [] } })], ["luces no lista", JSON.stringify({ lighting: { ambient: { color: "#fff", intensity: 1 }, lights: {} } })],
    ["luz nula", JSON.stringify({ lighting: { ambient: { color: "#fff", intensity: 1 }, lights: [null] } })],
    ["partícula nula", JSON.stringify({ lighting: { ambient: { color: "#fff", intensity: 1 }, particles: [null] } })],
    ["planos no lista", JSON.stringify({ lighting: { ambient: { color: "#fff", intensity: 1 } }, planes: {} })],
    ["linterna nula", JSON.stringify({ lighting: { ambient: { color: "#fff", intensity: 1 } }, playerLight: null })],
    ["superficie nula", JSON.stringify({ lighting: { ambient: { color: "#fff", intensity: 1 } }, characterSurface: null })],
    ["relieve fuera de rango", JSON.stringify({ lighting: { ambient: { color: "#fff", intensity: 1 } }, characterSurface: { normals: true, normalStrength: 9, rimLight: { strength: 1, width: 1 } } })],
    ["flare no booleano", JSON.stringify({ lighting: { ambient: { color: "#fff", intensity: 1 } }, playerLight: { ...initialRig(adventureScenes[0]).playerLight, flare: "sí" } })],
  ])("rechaza datos mal formados: %s", (_, text) => {
    expect(() => parseRig(text, adventureScenes[0])).toThrow(Error);
  });
});
