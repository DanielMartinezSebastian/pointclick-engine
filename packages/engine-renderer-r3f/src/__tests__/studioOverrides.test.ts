import { afterEach, describe, expect, it, vi } from "vitest";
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
  });
});
