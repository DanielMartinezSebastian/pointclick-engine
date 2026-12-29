import { describe, expect, test } from "vitest";
import type { ConditionContext, GameSceneNpc } from "@pointclick-engine/engine-core";
import { DAVE_CHARACTER_DEFINITION, DEFAULT_CHARACTER_SIZE, type CharacterDefinition } from "../sprite/character";
import { selectNpcAnimation } from "../sprite/npcAnimation";
import { DEPTH_FAR_Z, DEPTH_NEAR_Z, sceneSpriteScale, spriteScaleAtDepth } from "../sprite/depthScale";
import { filterVisibleNpcs, resolveSpeakingNpcId } from "../scene/visibleNpcs";

const npc = (id: string, extra: Partial<GameSceneNpc> = {}): GameSceneNpc => ({
  id,
  name: `npc.${id}`,
  characterId: "c",
  position: [0, 0, 0],
  ...extra,
});
const ctx = (flags: ConditionContext["flags"] = {}): ConditionContext => ({
  flags,
  inventory: [],
  placedItems: [],
  sceneId: "s",
  visitedSceneIds: [],
});

describe("selectNpcAnimation", () => {
  const c = DAVE_CHARACTER_DEFINITION;
  test("without facing: a single frame of the idle clip", () => {
    const a = selectNpcAnimation(c, undefined, false, 1, 28);
    expect(a.frames).toEqual(c.clips.idle.frames.slice(0, 1));
  });
  test("facing picks the first frame of the clip of that direction", () => {
    expect(selectNpcAnimation(c, "south", false, 1, 28).frames).toEqual(c.clips.south.frames.slice(0, 1));
  });
  test("facing west keeps the clip mirrored", () => {
    expect(selectNpcAnimation(c, "west", false, 1, 28).flipX).toBe(true);
    expect(selectNpcAnimation(c, "east", false, 1, 28).flipX).toBeUndefined();
  });
  test("talking only uses frames of the speaking clip", () => {
    const a = selectNpcAnimation(c, "south", true, 3, 28);
    expect(a.frames.length).toBeGreaterThan(1);
    expect(a.frames.every((f) => c.speaking!.frames.includes(f))).toBe(true);
  });
  test("talking without a speaking clip uses frames of idle", () => {
    const noSpeak: CharacterDefinition = { ...c, speaking: undefined };
    const a = selectNpcAnimation(noSpeak, undefined, true, 0, 28);
    expect(a.frames.every((f) => c.clips.idle.frames.includes(f))).toBe(true);
  });
  test.each(["north", "south", "west", "east"] as const)("talking towards %s uses its clip and mirroring", (direction) => {
    const clip = { frames: ["direction-1", "direction-2"], fps: 12, mirror: true };
    const a = selectNpcAnimation({ ...c, speakingByDirection: { [direction]: clip } }, direction, true, 3, 28);
    expect(a.frames.every((f) => clip.frames.includes(f))).toBe(true);
    expect(a.flipX).toBe(true);
  });
  test("a direction without a clip uses speaking", () => {
    const a = selectNpcAnimation({ ...c, speakingByDirection: { north: c.clips.north } }, "south", true, 3, 28);
    expect(a.frames.every((f) => c.speaking!.frames.includes(f))).toBe(true);
  });
});

describe("visibility", () => {
  test("filterVisibleNpcs applies visibleWhen", () => {
    const list = [npc("a"), npc("b", { visibleWhen: { flag: "on" } })];
    expect(filterVisibleNpcs(list, ctx()).map((n) => n.id)).toEqual(["a"]);
    expect(filterVisibleNpcs(list, ctx({ on: true })).map((n) => n.id)).toEqual(["a", "b"]);
    expect(filterVisibleNpcs(undefined, ctx())).toEqual([]);
  });
  test("resolveSpeakingNpcId", () => {
    const list = [npc("a")];
    expect(resolveSpeakingNpcId(list, "a", true)).toBe("a");
    expect(resolveSpeakingNpcId(list, "a", false)).toBeNull();
    expect(resolveSpeakingNpcId(list, undefined, true)).toBeNull();
    expect(resolveSpeakingNpcId(list, "player", true)).toBeNull();
    expect(resolveSpeakingNpcId(list, "ghost", true)).toBeNull();
    expect(resolveSpeakingNpcId([], "a", true)).toBeNull();
  });
});

describe("spriteScaleAtDepth", () => {
  test("ends and clamp", () => {
    expect(spriteScaleAtDepth(DEPTH_FAR_Z)).toBeCloseTo(DEFAULT_CHARACTER_SIZE[0]);
    expect(spriteScaleAtDepth(DEPTH_NEAR_Z)).toBeCloseTo(DEFAULT_CHARACTER_SIZE[1]);
    expect(spriteScaleAtDepth(100)).toBeCloseTo(DEFAULT_CHARACTER_SIZE[1]);
    expect(spriteScaleAtDepth(-100, [1, 2])).toBeCloseTo(1);
  });
});

describe("sceneSpriteScale", () => {
  const depthScale = { far: { z: 0, height: 4 }, near: { z: 10, height: 8 } };
  test("without depthScale it is spriteScaleAtDepth", () => {
    expect(sceneSpriteScale(undefined, 3)).toBe(spriteScaleAtDepth(3));
    expect(sceneSpriteScale(undefined, -4, [1, 2])).toBe(spriteScaleAtDepth(-4, [1, 2]));
  });
  test("with depthScale it is half the height (the plane is 2 tall)", () => {
    expect(sceneSpriteScale(depthScale, 0)).toBeCloseTo(2);
    expect(sceneSpriteScale(depthScale, 5)).toBeCloseTo(3);
    expect(sceneSpriteScale(depthScale, 15)).toBeCloseTo(5);
  });
  test("a character of another size is scaled by size[1] / DEFAULT_CHARACTER_SIZE[1]", () => {
    const half: [number, number] = [0.7, DEFAULT_CHARACTER_SIZE[1] / 2];
    expect(sceneSpriteScale(depthScale, 10, half)).toBeCloseTo(2);
  });
});
