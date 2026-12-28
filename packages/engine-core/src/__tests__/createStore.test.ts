import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { setStoreHook } from "../advanced";
import { useSceneStore } from "../index";

afterEach(() => setStoreHook(null));

describe("stores sin React", () => {
  it("se leen y se suscriben sin ningún renderer", () => {
    expect(useSceneStore.getState()).toBeDefined();
    expect(typeof useSceneStore.subscribe).toBe("function");
  });

  it("como hook, delegan en el que registra el renderer; sin él, avisan", () => {
    expect(() => useSceneStore((s) => s.sceneId)).toThrow(/setStoreHook/);
    setStoreHook((store, selector) => selector(store.getState()));
    expect(useSceneStore((s) => s.sceneId)).toBe(useSceneStore.getState().sceneId);
  });

  it("nada del core importa React ni la entrada de zustand que lo carga", () => {
    const root = fileURLToPath(new URL("..", import.meta.url));
    const files = readdirSync(root, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && !f.includes("__tests__"));
    const bad = files.filter((f) => /from "(react|zustand|zustand\/react[^"]*)"/.test(readFileSync(join(root, f), "utf8")));
    expect(bad).toEqual([]);
  });
});
