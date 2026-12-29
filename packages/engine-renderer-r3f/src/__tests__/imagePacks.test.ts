import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Cache, TextureLoader } from "three";

const answer = (body: unknown) => ({ ok: body !== null, json: async () => body, arrayBuffer: async () => new TextEncoder().encode(String(body)).buffer });
const index = { packs: [{ url: "/p/1.bin", base: "/s/", files: ["a.png", "b.png"], sizes: [3, 2] }] };
let sources: string[], responses: Record<string, unknown>;

beforeEach(() => {
  vi.resetModules();
  Cache.clear();
  Cache.enabled = true;
  sources = [];
  responses = { "/p/index.json": index, "/p/1.bin": "aaabb" };
  vi.stubGlobal("fetch", vi.fn(async (url: string) => answer(responses[url] ?? null)));
  vi.stubGlobal("Image", class { onload?: () => void; set src(source: string) { sources.push(source); queueMicrotask(() => this.onload?.()); } });
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("takes each image out of its pack, which is downloaded once", async () => {
  const { loadImagePacks, unpackImage } = await import("../scene/imagePacks");
  void loadImagePacks("/p/index.json");
  // Asked for before the index arrives: they wait for it.
  await Promise.all([unpackImage("/s/a.png"), unpackImage("/s/b.png"), unpackImage("/s/b.png")]);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(sources.sort()).toEqual([`data:image/png;base64,${btoa("aaa")}`, `data:image/png;base64,${btoa("bb")}`]);
  expect(unpackImage("/s/otra.png")).toBeNull();
});

it.each([["the index", "/p/index.json"], ["the pack", "/p/1.bin"]])("if %s fails, the image is requested by itself", async (_, broken) => {
  responses[broken] = null;
  const { loadImagePacks, PackedTextureLoader } = await import("../scene/imagePacks");
  void loadImagePacks("/p/index.json");
  const alone = vi.spyOn(TextureLoader.prototype, "load").mockImplementation((_url, onLoad) => { onLoad?.({ image: "suelta" } as never); return {} as never; });
  const texture = await new PackedTextureLoader().loadAsync("/s/a.png");
  expect(alone.mock.calls.map(([url]) => url)).toEqual(["/s/a.png"]);
  expect(texture.image).toBe("suelta");
  expect(sources).toHaveLength(0);
});

it("an incomplete pack is not used", async () => {
  responses["/p/1.bin"] = "aa";
  const { registerImagePacks, unpackImage } = await import("../scene/imagePacks");
  registerImagePacks(index);
  await unpackImage("/s/a.png");
  expect(sources).toHaveLength(0);
});
