import { expect, it, vi } from "vitest";
import { Texture, TextureLoader } from "three";

import { loadCharacterTextures, useCharacterTextures } from "../sprite/characterTextures";

it("la misma lista de rutas da siempre la misma lista de texturas", async () => {
  vi.spyOn(TextureLoader.prototype, "loadAsync").mockImplementation(async () => new Texture());
  const urls = ["/walk-1.png", "/walk-2.png"];
  expect(() => useCharacterTextures(urls)).toThrow(); // suspende: aún no están
  await loadCharacterTextures(urls);
  // Si cambiara en cada pintado, el sprite volvería a su primer fotograma mientras anda.
  expect(useCharacterTextures(urls)).toBe(useCharacterTextures(urls));
  expect(useCharacterTextures(urls)).toHaveLength(2);
});

it("un fotograma que falta no impide usar los demás", async () => {
  vi.spyOn(TextureLoader.prototype, "loadAsync").mockImplementation(async (url) => { if (url.includes("falta")) throw new Error("404"); return new Texture(); });
  const warned = vi.spyOn(console, "error").mockImplementation(() => undefined);
  const urls = ["/bien.png", "/falta.png"];
  await loadCharacterTextures(urls);
  expect(useCharacterTextures(urls)).toHaveLength(2);
  expect(warned).toHaveBeenCalledTimes(1);
});
