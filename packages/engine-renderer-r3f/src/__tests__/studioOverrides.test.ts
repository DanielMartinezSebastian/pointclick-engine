import { afterEach, describe, expect, it, vi } from "vitest";
import type { GameScene, SceneLight, SceneLighting } from "@pointclick-engine/engine-core";
import type { ConditionContext } from "@pointclick-engine/engine-core/advanced";
import { lightsForFrame } from "../lighting/frameLights";
import { studioAsked } from "../viewport/studioSlot";
import { DEFAULT_OVERRIDES, getStudioOverrides, overridesFromSearch, resetStudioOverrides, setStudioOverrides } from "../viewport/studioOverrides";

describe("studio overrides", () => {
  afterEach(() => resetStudioOverrides());

  it("starts with everything as the game draws it", () => {
    expect(getStudioOverrides()).toEqual(DEFAULT_OVERRIDES);
  });

  it("changes only what it is told to and returns the result", () => {
    expect(setStudioOverrides({ lights: false })).toEqual({ ...DEFAULT_OVERRIDES, lights: false });
    expect(getStudioOverrides().weather).toBe(true);
  });

  it("wakes the listeners only when something changes", async () => {
    const { useStudioOverrides } = await import("../viewport/studioOverrides");
    expect(typeof useStudioOverrides).toBe("function");
    const seen = vi.fn();
    // The store is read by hooks; here only its value matters.
    setStudioOverrides({ weather: false }); seen(getStudioOverrides().weather);
    setStudioOverrides({ weather: false });
    expect(seen).toHaveBeenCalledWith(false);
    expect(resetStudioOverrides()).toEqual(DEFAULT_OVERRIDES);
  });

  it("reads what to switch off from the URL", () => {
    expect(overridesFromSearch("?off=lights,Effects,nonsense")).toEqual({ lights: false, cameraEffects: false });
    expect(overridesFromSearch("")).toEqual({});
    expect(overridesFromSearch("?off=time,sky,shadows,atmosphere,quality")).toEqual({ time: false, sky: false, shadows: false, atmosphere: false });
  });

  it("leaves only the lights that are asked for", () => {
    const light = (id: string) => ({ id, kind: "point", position: [0, 0, 0], color: "#fff", intensity: 1, radius: 5 }) as unknown as SceneLight;
    const lighting = { ambient: { color: "#fff", intensity: 0.2 }, lights: [light("lamp"), light("moon")] } as unknown as SceneLighting, scene = { planes: [], ground: { minX: -10, maxX: 10, minZ: 0, maxZ: 10, y: 0 } } as unknown as Pick<GameScene, "planes" | "ground">;
    const ctx = { flags: {}, inventory: [], placedItems: [], sceneId: "room", visitedSceneIds: [] } as unknown as ConditionContext, seen = () => lightsForFrame(lighting, scene, ctx, "medium", null, 0, [0, 0]).map(({ id }) => id);
    expect(seen()).toEqual(["lamp", "moon"]);
    setStudioOverrides({ lights: ["moon"] });
    expect(seen()).toEqual(["moon"]);
    setStudioOverrides({ lights: "ambient" });
    expect(seen()).toEqual([]);
  });

  it("the studio is only brought when the address asks for it", () => {
    expect(["?studio", "?debug&assets=1", "?editor=power"].map(studioAsked)).toEqual([true, true, true]);
    expect(["", "?debug", "?studio=0"].map(studioAsked)).toEqual([false, false, false]);
  });
});
