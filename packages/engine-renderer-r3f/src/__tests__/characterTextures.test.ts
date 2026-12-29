import { expect, it, vi } from "vitest";
import { Texture, TextureLoader } from "three";

import { loadCharacterTextures, useCharacterTextures } from "../sprite/characterTextures";

it("the same list of paths always gives the same list of textures", async () => {
  vi.spyOn(TextureLoader.prototype, "loadAsync").mockImplementation(async () => new Texture());
  const urls = ["/walk-1.png", "/walk-2.png"];
  expect(() => useCharacterTextures(urls)).toThrow(); // it suspends: they are not there yet
  await loadCharacterTextures(urls);
  // If it changed on each render, the sprite would go back to its first frame while walking.
  expect(useCharacterTextures(urls)).toBe(useCharacterTextures(urls));
  expect(useCharacterTextures(urls)).toHaveLength(2);
});

it("a missing frame does not keep the others from being used", async () => {
  vi.spyOn(TextureLoader.prototype, "loadAsync").mockImplementation(async (url) => { if (url.includes("falta")) throw new Error("404"); return new Texture(); });
  const warned = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const urls = ["/bien.png", "/falta.png"];
  await loadCharacterTextures(urls);
  expect(useCharacterTextures(urls)).toHaveLength(2);
  expect(warned).toHaveBeenCalledTimes(1);
});
