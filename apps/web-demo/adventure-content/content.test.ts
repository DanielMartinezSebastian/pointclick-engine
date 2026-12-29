import { describe, expect, it } from "vitest";

import {
  ADVENTURE_CHARACTERS,
  ADVENTURE_CONTENT,
  ADVENTURE_DIALOG_KEYS,
  ADVENTURE_EN,
  ADVENTURE_ES,
  ADVENTURE_INITIAL_SCENE_ID,
} from "./index";

/** Every string of the content (it goes through the data recursively). */
function collectStrings(value: unknown, out: Set<string>): void {
  if (typeof value === "string") out.add(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => collectStrings(v, out));
}

describe("texts of the adventure", () => {
  it("es and en have exactly the same keys", () => {
    expect(Object.keys(ADVENTURE_EN).sort()).toEqual(Object.keys(ADVENTURE_ES).sort());
    expect(ADVENTURE_DIALOG_KEYS.size).toBe(Object.keys(ADVENTURE_ES).length);
  });

  it("no phrase is empty", () => {
    for (const dictionary of [ADVENTURE_ES, ADVENTURE_EN]) {
      for (const [key, entry] of Object.entries(dictionary)) {
        expect(entry.phrases.length, key).toBeGreaterThan(0);
        for (const phrase of entry.phrases) expect(phrase.trim(), key).not.toBe("");
      }
    }
  });

  it("every text key is used in the content (no orphan texts)", () => {
    const used = new Set<string>();
    collectStrings(ADVENTURE_CONTENT.scenes, used);
    collectStrings(ADVENTURE_CONTENT.items, used);
    collectStrings(ADVENTURE_CONTENT.dialogues, used);
    const orphans = [...ADVENTURE_DIALOG_KEYS].filter((key) => !used.has(key));
    expect(orphans).toEqual([]);
  });
});

describe("content of the adventure", () => {
  it("the initial scene is the first one, and exists", () => {
    expect(ADVENTURE_CONTENT.scenes.some((s) => s.id === ADVENTURE_INITIAL_SCENE_ID)).toBe(true);
    expect(ADVENTURE_CONTENT.scenes[0]?.id).toBe(ADVENTURE_INITIAL_SCENE_ID);
  });

  it("the 6 settings (the mine included) and the 11 items (the flashlight included) of the design are there", () => {
    expect(ADVENTURE_CONTENT.scenes.map((s) => s.id)).toEqual([
      "adv-room",
      "adv-town",
      "adv-mine",
      "adv-backlog",
      "adv-engine",
      "adv-heap",
    ]);
    expect(ADVENTURE_CONTENT.items.map((i) => i.id).sort()).toEqual(
      [
        "break",
        "bucket",
        "coffee",
        "coffee-beans",
        "duck-beak",
        "empty-mug",
        "flashlight",
        "null-pointer",
        "semicolon",
        "sticky-note",
        "valid-pointer",
      ].sort(),
    );
  });

  it("every NPC with a sprite has a registered character; the Programmer is only a voice", () => {
    const needed = new Set<string>();
    for (const scene of ADVENTURE_CONTENT.scenes) {
      for (const npc of scene.npcs ?? []) needed.add(npc.characterId);
    }
    expect([...needed].sort()).toEqual(["glitch", "imported", "programmer"]);
    expect(Object.keys(ADVENTURE_CHARACTERS).sort()).toEqual(["glitch", "imported"]);
  });

  it("the only call is credits", () => {
    const calls = new Set<string>();
    const walk = (value: unknown): void => {
      if (Array.isArray(value)) value.forEach(walk);
      else if (value && typeof value === "object") {
        const record = value as Record<string, unknown>;
        if (typeof record.call === "string") calls.add(record.call);
        Object.values(record).forEach(walk);
      }
    };
    walk(ADVENTURE_CONTENT.scenes);
    walk(ADVENTURE_CONTENT.items);
    walk(ADVENTURE_CONTENT.dialogues);
    expect([...calls]).toEqual(["credits"]);
  });
});
