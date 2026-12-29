import { describe, expect, it } from "vitest";
import { validateContent } from "@pointclick-engine/engine-core";
import { adventureItems, adventureScenes } from "../../../adventure-content";
import {
  BACKGROUNDS, buildLabScene, DEFAULT_SETTINGS, LAMP_AREA_SIZE, LAMP_KINDS, LIGHT_PROFILES, playerLightSettings,
} from "./lightingModel";

describe("lighting scenes with real content", () => {
  it("keeps the visual data and leaves out the scripts and exits of the adventure", () => {
    for (const { id } of BACKGROUNDS) {
      const source = adventureScenes.find((scene) => scene.id === `adv-${id}`)!;
      const lab = buildLabScene(id, DEFAULT_SETTINGS);
      expect(lab.background).toBe(source.background);
      expect(lab.ground).toEqual(source.ground);
      expect(lab.walls).toEqual(source.walls);
      expect(lab.onEnter).toBeUndefined();
      expect(lab.transitions).toBeUndefined();
      expect(lab.hotspots).toBeUndefined();
      expect(lab.npcs?.every((npc) => !npc.dialogueId && !npc.useItem)).toBe(true);
      expect(lab.initialItems?.every(({ item }) => item.sceneId === lab.id && item.canPickup === false) ?? true).toBe(true);
    }
  });

  it("editing a lab copy does not change the content of the adventure", () => {
    const before = JSON.stringify(adventureScenes);
    const lab = buildLabScene("room", DEFAULT_SETTINGS);
    lab.ground.minX = 0;
    lab.walls[0].position[0] = 100;
    lab.initialItems![0].item.worldPosition[0] = 100;
    lab.overlays![0].image = "/otro.png";
    expect(JSON.stringify(adventureScenes)).toBe(before);
  });

  it("the scenes and the flashlight respect the contract of the core", () => {
    const issues = validateContent({
      scenes: BACKGROUNDS.map(({ id }) => buildLabScene(id, DEFAULT_SETTINGS)),
      items: adventureItems,
      playerLight: playerLightSettings(DEFAULT_SETTINGS),
    });
    expect(issues.filter((issue) => issue.severity === "error")).toEqual([]);
  });

  it("each kind and character of the lamp and the flashlight is valid content", () => {
    for (const lampKind of LAMP_KINDS.map((k) => k.id)) {
      for (const profile of LIGHT_PROFILES.map((p) => p.id)) {
        const settings = { ...DEFAULT_SETTINGS, lampKind, lampProfile: profile, flashlightKind: "point" as const, flashlightProfile: profile };
        const issues = validateContent({
          scenes: [buildLabScene("room", settings)], items: adventureItems, playerLight: playerLightSettings(settings),
        });
        expect(issues.filter((issue) => issue.severity === "error")).toEqual([]);
        const lamp = buildLabScene("room", settings).lighting!.lights![0]!;
        expect(lamp.kind).toBe(lampKind);
        expect(lamp.profile).toBe(profile);
        if (lampKind === "area") expect(lamp.size).toEqual(LAMP_AREA_SIZE);
      }
    }
  });
});
