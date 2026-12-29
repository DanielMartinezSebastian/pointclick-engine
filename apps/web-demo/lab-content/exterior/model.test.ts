import { expect, it } from "vitest";
import { adventureScenes } from "../../adventure-content/scenes";
import { buildScene, exportJSON, exportTypeScript, groupsOf, initialDraft, newLight, parseDraft, withPreset } from "./model";
import { exteriorCatalog } from "./catalog";

const room = adventureScenes.find((s) => s.id === "adv-room")!;
it("offers a layered corridor without real scenes, and keeps the original if there is no art", () => {
  expect(exteriorCatalog(adventureScenes, true).map((s) => s.id)).toContain("adv-room");
  const layers = exteriorCatalog([], true)[0]; expect(groupsOf(layers)).toEqual(["exterior", "exterior-far"]);
  expect(layers.planes?.filter((p) => p.group?.startsWith("exterior")).map((p) => p.depth)).toEqual([-.9, -.65, -.35]);
  const provisional = exteriorCatalog([], false)[0]; expect(groupsOf(provisional)).toEqual(["exterior"]);
  expect(provisional.planes?.find((p) => p.id === "hall")?.image).toMatch(/^data:image\/svg/);
});
it("finds outside views and loads the daytime entry without switching narrative conditions on", () => {
  expect(adventureScenes.filter((s) => groupsOf(s).length).map((s) => s.id)).toEqual(expect.arrayContaining(["adv-room", "adv-town", "adv-engine"]));
  expect(initialDraft(room).atmosphere).toEqual(room.atmosphere?.filter((a) => !a.when));
  expect(groupsOf(room)).toEqual(["exterior", "exterior-far"]);
});
it("applies a preset only to the chosen group without mutating the original", () => {
  const before = structuredClone(room), draft = initialDraft(room), updated = withPreset(draft, "exterior-far", "night");
  expect(updated.atmosphere[0]).toEqual(draft.atmosphere[0]); expect(updated.atmosphere[1].night).toBe(1);
  const scene = buildScene(room, updated, { removeWhite: false, nightImage: "" });
  expect(scene.planes).toEqual(room.planes); expect(scene.lighting).toEqual(room.lighting);
  expect(scene.onEnter).toBeUndefined(); expect(scene.transitions).toEqual([]); expect(room).toEqual(before);
});
it("keeps indoor and mixed lights when editing sources that are only outside", () => {
  const source = structuredClone(room), base = { id: "mixed", kind: "point" as const, position: [0, 3, 0] as [number, number, number], color: "#fff", intensity: 1, radius: 5 };
  source.lighting!.lights = [...(source.lighting!.lights ?? []), { ...base, groups: ["background", "exterior"] }, { ...base, id: "outside", groups: ["exterior"] }];
  const draft = initialDraft(source); expect(draft.lights.map((l) => l.id)).toEqual(["outside"]);
  draft.lights[0].intensity = 3;
  const scene = buildScene(source, draft, { removeWhite: true, nightImage: "/lab/night.png" });
  expect(scene.lighting?.lights?.find((l) => l.id === "mixed")).toEqual(source.lighting?.lights?.find((l) => l.id === "mixed"));
  expect(scene.lighting?.ambient).toEqual(source.lighting?.ambient);
  expect(scene.planes?.filter((p) => !p.group?.startsWith("exterior"))).toEqual(source.planes?.filter((p) => !p.group?.startsWith("exterior")));
  expect(scene.planes?.find((p) => p.id.endsWith("-sky"))?.nightImage).toBe("/lab/night.png");
  expect(source.planes?.some((p) => p.nightImage)).toBe(false);
});
it("exchanges atmosphere and lights without losing precision or including the indoor ones", () => {
  const draft = withPreset(initialDraft(room), "exterior", "storm");
  draft.lights.push(newLight(room, draft, "exterior")); draft.lights[0].position[0] = 1.23456789;
  const text = exportJSON(draft); expect(parseDraft(text, groupsOf(room))).toEqual(draft);
  expect(exportJSON(parseDraft(text, groupsOf(room)))).toBe(text);
  expect(newLight(room, draft, "exterior").id).not.toBe(draft.lights[0].id);
  expect(exportTypeScript(draft)).toContain("atmosphere:"); expect(exportTypeScript(draft, room)).toContain("lighting:");
  const sceneLights = room.lighting?.lights ?? [];
  for (const light of sceneLights) expect(exportTypeScript(draft, room)).toContain(light.id);
});
it("rejects foreign groups, conditions, inverted fog, invalid colours and lights", () => {
  const draft = initialDraft(room), groups = groupsOf(room);
  for (const patch of [{ group: "background" }, { night: 1.1 }, { exposure: 0 }, { saturation: -1 }, { fog: { color: "#fff", density: 1, near: 1, far: .5 } }, { tint: { color: "red", strength: .5 } }, { when: { type: "always" } }]) {
    expect(() => parseDraft(exportJSON({ ...draft, atmosphere: [{ ...draft.atmosphere[0], ...patch }, draft.atmosphere[1]] } as typeof draft), groups)).toThrow();
  }
  const light = newLight(room, draft, "exterior");
  for (const patch of [{ groups: ["background"] }, { radius: 0 }, { intensity: -1 }, { profile: "unknown" }, { profileParams: { speed: -1 } }]) {
    expect(() => parseDraft(exportJSON({ ...draft, lights: [{ ...light, ...patch }] } as typeof draft), groups)).toThrow();
  }
  expect(() => parseDraft("null", groups)).toThrow(); expect(() => parseDraft("alert(1)", groups)).toThrow();
  const reserved = room.lighting?.lights?.[0]?.id;
  if (reserved) expect(() => parseDraft(exportJSON({ ...draft, lights: [{ ...light, id: reserved }] }), groups, room)).toThrow("reservado");
});
