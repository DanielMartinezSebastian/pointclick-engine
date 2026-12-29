import { describe, expect, it } from "vitest";
import { validateContent } from "@pointclick-engine/engine-core";
import { CITY_SCENES } from "../../demo-content/city-cinematic";
import { DEFAULT_SETTINGS, WEATHER_PRESETS, sceneKey, sceneWith, weatherFor, type EffectsSettings } from "./model";

const preset = (id: keyof typeof WEATHER_PRESETS): EffectsSettings => ({ ...DEFAULT_SETTINGS, ...WEATHER_PRESETS[id].settings });

describe("effects lab", () => {
  it("clear mounts no weather; each preset mounts its own", () => {
    expect(weatherFor(preset("clear"))).toBeUndefined();
    expect(weatherFor(preset("storm"))![0]!.lightning?.strength).toBeGreaterThan(0);
    expect(weatherFor(preset("snow"))![0]!.precipitation?.kind).toBe("snow");
    expect(weatherFor(preset("shafts"))![0]!.shafts?.strength).toBeGreaterThan(0);
  });

  it("every scene with any preset and any light space is valid for the core", () => {
    for (const id of Object.keys(WEATHER_PRESETS) as (keyof typeof WEATHER_PRESETS)[]) {
      for (const space of ["frame", "world"] as const) {
        const scenes = CITY_SCENES.map((s) => sceneWith(s, { ...preset(id), space }));
        const errors = validateContent({ scenes, items: [] }).filter((i) => i.severity === "error");
        expect(errors.map((e) => `${id}/${space} ${e.where}: ${e.message}`)).toEqual([]);
      }
    }
  });

  it("does not touch the original scene, and the key ignores the settings of the car", () => {
    const base = CITY_SCENES[0]!;
    const before = JSON.stringify(base);
    sceneWith(base, preset("storm"));
    expect(JSON.stringify(base)).toBe(before);
    expect(sceneKey({ ...DEFAULT_SETTINGS, headlights: false })).toBe(sceneKey(DEFAULT_SETTINGS));
    expect(sceneKey({ ...DEFAULT_SETTINGS, space: "frame" })).not.toBe(sceneKey(DEFAULT_SETTINGS));
  });
});
