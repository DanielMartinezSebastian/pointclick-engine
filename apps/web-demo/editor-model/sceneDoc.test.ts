import { describe, expect, it } from "vitest";
import { adventureScenes } from "../adventure-content/scenes";
import { applyDoc, docFromScene, entities } from "./sceneDoc";

const room = adventureScenes.find((s) => s.id === "adv-room")!;

describe("scene document", () => {
  it.each(adventureScenes.map((s) => [s.id, s] as const))("%s: applyDoc(s, docFromScene(s)) es s", (_, scene) => {
    const doc = docFromScene(scene);
    expect(applyDoc(scene, doc)).toEqual(scene);
    // Without losses in JSON either (what will go to the layout file).
    expect(JSON.parse(JSON.stringify(applyDoc(scene, JSON.parse(JSON.stringify(doc)))))).toEqual(JSON.parse(JSON.stringify(scene)));
  });

  it("the document has no logic and shares no objects with the scene", () => {
    for (const scene of adventureScenes) {
      const text = JSON.stringify(docFromScene(scene));
      for (const key of ["when", "visibleWhen", "verbs", "useItem", "useItemDefault", "blocked", "dialogueId", "onEnter", "music"]) {
        expect(text).not.toContain(`"${key}"`);
      }
    }
    const doc = docFromScene(room);
    doc.playerSpawn[0] = 99;
    expect(room.playerSpawn[0]).not.toBe(99);
  });

  it("a condition changed in the document does not reach the scene", () => {
    const doc = docFromScene(room);
    const light = room.lighting!.lights!.find((l) => l.when)!;
    Object.assign(doc.lighting!.lights!.find((l) => l.id === light.id)!, { when: { flag: "hack" } });
    Object.assign(doc.walls[0], { when: { flag: "hack" } });
    const steady = doc.lighting!.lights!.find((l) => !room.lighting!.lights!.find((s) => s.id === l.id)!.when)!;
    Object.assign(steady, { when: { flag: "hack" } });
    const out = applyDoc(room, doc);
    expect(out.lighting!.lights!.find((l) => l.id === light.id)!.when).toEqual(light.when);
    expect(out.walls[0].when).toEqual(room.walls[0].when);
    expect(out.lighting!.lights!.find((l) => l.id === steady.id)!.when).toBeUndefined();
  });

  it("what can be placed does reach it, and a new entity comes in without logic", () => {
    const doc = docFromScene(room);
    const lamp = doc.lighting!.lights!.find((l) => l.id === "desk-lamp")!;
    lamp.position = [1, 2, 3];
    doc.lighting!.lights!.push({ ...lamp, id: "nueva", position: [0, 0, 0] });
    doc.items = [];
    const out = applyDoc(room, doc);
    expect(out.lighting!.lights!.find((l) => l.id === "desk-lamp")!.position).toEqual([1, 2, 3]);
    expect(out.lighting!.lights!.find((l) => l.id === "nueva")).not.toHaveProperty("when");
    expect(out.initialItems).toEqual([]);
    expect(out.onEnter).toBe(room.onEnter);
  });

  it("entities: a flat list with unique ids, existing parents and positions", () => {
    for (const scene of adventureScenes) {
      const list = entities(docFromScene(scene));
      const ids = new Set(list.map((e) => `${e.kind}:${e.id}`));
      expect(ids.size).toBe(list.length);
      const known = new Set(list.map((e) => e.id));
      for (const e of list) if (e.parent !== null) expect(known.has(e.parent)).toBe(true);
    }
    const list = entities(docFromScene(room));
    expect(list[0]).toMatchObject({ kind: "scene", id: "adv-room", parent: null });
    expect(list.find((e) => e.kind === "light" && e.id === "desk-lamp")!.position).toEqual(
      room.lighting!.lights!.find((l) => l.id === "desk-lamp")!.position,
    );
    expect(list.filter((e) => e.kind === "atmosphere")).toHaveLength(room.atmosphere!.length);
  });
});
