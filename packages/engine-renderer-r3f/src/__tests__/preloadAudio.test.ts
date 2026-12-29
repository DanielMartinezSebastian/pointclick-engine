import { afterEach, beforeEach, expect, it, vi } from "vitest";

let asked: string[], release: (() => void)[];

beforeEach(() => {
  vi.resetModules();
  asked = [];
  release = [];
  vi.stubGlobal("window", {});
  vi.spyOn(URL, "createObjectURL").mockImplementation(() => `blob:${asked.length}`);
  vi.stubGlobal("fetch", vi.fn((url: string) => new Promise((resolve) => {
    asked.push(url);
    release.push(() => resolve({ ok: !url.includes("rota"), blob: async () => new Blob(["x"]) }));
  })));
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

it("downloads two at a time, in order, and then the copy is played", async () => {
  const { audioSource, preloadAudio } = await import("../audio/preloadAudio");
  const done = preloadAudio(["/a.ogg", "/b.ogg", "/c.ogg", "/a.ogg"]);
  expect(asked).toEqual(["/a.ogg", "/b.ogg"]);
  expect(audioSource("/a.ogg")).toBe("/a.ogg");
  release[0]!();
  await settle();
  expect(audioSource("/a.ogg")).toMatch(/^blob:/);
  expect(asked).toEqual(["/a.ogg", "/b.ogg", "/c.ogg"]);
  release.forEach((free) => free());
  await done;
  await preloadAudio(["/a.ogg"]);
  expect(asked).toHaveLength(3);
});

it("once aborted no more are started, and what fails is played from its path and can be asked for again", async () => {
  const { audioSource, preloadAudio } = await import("../audio/preloadAudio");
  const stop = new AbortController(), done = preloadAudio(["/rota.ogg", "/b.ogg", "/c.ogg"], stop.signal);
  stop.abort();
  release.forEach((free) => free());
  await done;
  expect(asked).toEqual(["/rota.ogg", "/b.ogg"]);
  expect(audioSource("/rota.ogg")).toBe("/rota.ogg");
  void preloadAudio(["/rota.ogg"]);
  expect(asked).toHaveLength(3);
});
