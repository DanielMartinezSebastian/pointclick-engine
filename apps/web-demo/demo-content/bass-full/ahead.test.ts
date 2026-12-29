import { existsSync } from "node:fs";
import path from "node:path";
import { toRuntimeScene } from "@pointclick-engine/engine-core/advanced";
import { reachableSceneIds } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { expect, it } from "vitest";
import { bassAhead } from "./ahead";
import { BASS_FULL_CONTENT } from "./index";

it("sees the destinations that the separate routines launch", () => {
  const last = BASS_FULL_CONTENT.scenes.find((s) => s.id === "bass-s77")!;
  expect(reachableSceneIds(toRuntimeScene(last))).not.toContain("bass-s81");
  expect(bassAhead("bass-s77").scenes).toEqual(expect.arrayContaining(["bass-s81", "bass-s82", "bass-s85"]));
});

it("only loads rooms and files that exist, and few music tracks", () => {
  const ids = new Set(BASS_FULL_CONTENT.scenes.map((s) => s.id));
  const files = new Set<string>();
  for (const id of ids) {
    const { scenes, audio } = bassAhead(id);
    expect(scenes.filter((s) => !ids.has(s))).toEqual([]);
    for (const url of audio) files.add(url);
    expect(audio.filter((url) => url.includes("/music/")).length).toBeLessThanOrEqual(2);
  }
  expect([...files].filter((url) => !existsSync(path.join(process.cwd(), "public", url)))).toEqual([]);
});
