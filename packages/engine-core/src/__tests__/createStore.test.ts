import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { setStoreHook } from "../advanced";
import { useSceneStore } from "../index";

afterEach(() => setStoreHook(null));

describe("stores without React", () => {
  it("they can be read and subscribed to without a renderer", () => {
    expect(useSceneStore.getState()).toBeDefined();
    expect(typeof useSceneStore.subscribe).toBe("function");
  });

  it("as hooks, they delegate to the one the renderer registers; without it, they say so", () => {
    expect(() => useSceneStore((s) => s.sceneId)).toThrow(/setStoreHook/);
    setStoreHook((store, selector) => selector(store.getState()));
    expect(useSceneStore((s) => s.sceneId)).toBe(useSceneStore.getState().sceneId);
  });

  it("nothing in the core imports React or the zustand entry that loads it", () => {
    const root = fileURLToPath(new URL("..", import.meta.url));
    const files = readdirSync(root, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && !f.includes("__tests__"));
    const bad = files.filter((f) => /from "(react|zustand|zustand\/react[^"]*)"/.test(readFileSync(join(root, f), "utf8")));
    expect(bad).toEqual([]);
  });
});
