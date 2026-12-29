import { describe, it, expect } from "vitest";
import { resolveInitialSceneId } from "../hooks/useSceneRuntime";

const has = (...ids: string[]) => (id: string) => ids.includes(id);

describe("resolveInitialSceneId", () => {
  it("uses the stored id if it exists", () => {
    expect(
      resolveInitialSceneId({ savedId: "town", initialSceneId: "room", hasScene: has("town", "room") }),
    ).toBe("town");
  });
  it("falls back to the initial one if the stored one does not exist", () => {
    expect(
      resolveInitialSceneId({ savedId: "ghost", initialSceneId: "room", hasScene: has("room") }),
    ).toBe("room");
  });
  it("uses the initial one if there is none stored", () => {
    expect(
      resolveInitialSceneId({ savedId: null, initialSceneId: "room", hasScene: has("room") }),
    ).toBe("room");
  });
  it("uses the stored one if there is no initial one and it exists", () => {
    expect(
      resolveInitialSceneId({ savedId: "town", initialSceneId: undefined, hasScene: has("town") }),
    ).toBe("town");
  });
  it("returns null without a stored or an initial one", () => {
    expect(
      resolveInitialSceneId({ savedId: null, initialSceneId: undefined, hasScene: has("town") }),
    ).toBeNull();
  });
  it("returns null if neither the stored nor the initial one exist", () => {
    expect(
      resolveInitialSceneId({ savedId: "a", initialSceneId: "b", hasScene: has() }),
    ).toBeNull();
  });
});
