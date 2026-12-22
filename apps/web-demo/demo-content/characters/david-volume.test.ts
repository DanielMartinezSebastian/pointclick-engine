import { describe, expect, it } from "vitest";
import manifest from "../../public/assets/sprites/david-normals/manifest.json";
import { DAVID } from "./david";
import { DAVID_WITH_NORMALS } from "./david-volume";

describe("David generated surface maps", () => {
  it("maps every clip to the manifest without changing frame order, mirror or timing", () => {
    const records = new Map(manifest.frames.map((frame) => [frame.color, frame.normal]));
    const names = ["idle", "north", "south", "west", "east"] as const;
    const clips = names.map((name) => [DAVID.clips[name], DAVID_WITH_NORMALS.clips[name]] as const);
    clips.push([DAVID.speaking!, DAVID_WITH_NORMALS.speaking!]);
    const used = new Set<string>();
    for (const [original, generated] of clips) {
      expect(generated.frames).toEqual(original.frames);
      expect(generated.fps).toBe(original.fps);
      expect(generated.loop).toBe(original.loop);
      expect(generated.mirror).toBe(original.mirror);
      expect(generated.normalFrames).toEqual(original.frames.map((frame) => records.get(frame)));
      expect(generated.normalFrames!.every(Boolean)).toBe(true);
      expect(original.normalFrames).toBeUndefined();
      generated.frames.forEach((frame) => used.add(frame));
    }
    expect(used.size).toBe(35);
    expect(records.size).toBe(used.size);
  });
  it("reuses lateral normals when mirroring and keeps native canvas scales", () => {
    expect(DAVID_WITH_NORMALS.clips.west.normalFrames).toEqual(DAVID_WITH_NORMALS.clips.east.normalFrames);
    expect(DAVID_WITH_NORMALS.clips.west.mirror).toBe(true);
    expect(DAVID_WITH_NORMALS.clips.east.mirror).toBeUndefined();
    expect(manifest.frames.find((frame) => frame.color.endsWith("david_idle.png"))).toMatchObject({ width: 93, height: 255 });
    expect(manifest.frames.find((frame) => frame.color.endsWith("david-walk-north_0001.png"))).toMatchObject({ width: 278, height: 764 });
  });
});
