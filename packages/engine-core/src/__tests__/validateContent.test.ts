import { afterEach, describe, expect, it, vi } from "vitest";
import { validateContent, type ContentIssue, type GameContent } from "../game/narrative/validateContent";
import { createGameRuntime } from "../game/runtime/createGameRuntime";
import type { GameItemConfig, GameSceneConfig } from "../game/runtime/types";
import type { DialogueDefinition } from "../game/narrative/dialogueTypes";
import type { Action, Branch } from "../game/narrative/actions";
import type { Condition } from "../game/narrative/conditions";

const rule = { outcome: "return" as const };
const item = (id: string, extra: Partial<GameItemConfig> = {}): GameItemConfig => ({
  id,
  name: id,
  spriteUrl: "",
  interactionRules: {},
  defaultRule: rule,
  ...extra,
});
const scene = (id: string, extra: Partial<GameSceneConfig> = {}): GameSceneConfig => ({
  id,
  label: id,
  background: "",
  playerSpawn: [0, 0, 0],
  ground: {} as GameSceneConfig["ground"],
  walls: [],
  interactions: [],
  ...extra,
});
const hotspot = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  label: id,
  position: [0, 0, 0] as [number, number, number],
  halfSize: [1, 1, 1] as [number, number, number],
  ...extra,
});
const dlg = (id: string, start: string, nodes: DialogueDefinition["nodes"]): DialogueDefinition => ({
  id,
  start,
  nodes,
});
const drop = (id: string) => ({
  id,
  kind: "drop-target" as const,
  position: [0, 0, 0] as [number, number, number],
  halfSize: [1, 1, 1] as [number, number, number],
  dialogKeys: { hit: "a", miss: "b" },
  label: id,
});
const run = (a: Action[]): Branch[] => [{ do: a }];

const find = (issues: ContentIssue[], code: string) => issues.filter((i) => i.code === code);
const codes = (c: GameContent) => validateContent(c).map((i) => i.code);

/** Complete, consistent content: it gives no issue at all. */
function validContent(): GameContent {
  return {
    scenes: [
      scene("town", {
        interactions: [drop("slot")],
        hotspots: [
          hotspot("well", {
            visibleWhen: { not: { flag: "wellBroken" } },
            verbs: { look: run([{ say: "k.well" }]), use: [{ when: { hasItem: "key" }, do: [{ setFlag: "wellBroken" }, { changeScene: "cave" }] }] },
            useItem: { key: run([{ removeItem: "key" }, { giveItem: "coin" }]) },
            useItemDefault: run([{ call: "nope" }]),
          }),
        ],
        npcs: [{ id: "guard", name: "k.guard", characterId: "c", position: [0, 0, 0], dialogueId: "chat" }],
        initialItems: [{ item: { id: "p1", itemId: "key", interactionId: "slot", name: "", spriteUrl: "", worldPosition: [0, 0, 0], canPickup: true }, when: { flag: "wellBroken" } }],
        onEnter: [{ when: { not: { visited: "cave" } }, do: [{ setFlag: "intro" }, { startDialogue: "chat" }] }],
        transitions: [{ id: "t1", kind: "collision", targetSceneId: "cave", position: [0, 0, 0], halfSize: [1, 1, 1], when: { flag: "intro" }, blocked: [{ say: "k.no" }] }],
      }),
      scene("cave", { transitions: [{ id: "back", kind: "collision", targetSceneId: "town", position: [0, 0, 0], halfSize: [1, 1, 1] }] }),
    ],
    items: [item("key", { combine: { coin: run([{ giveItem: "key" }]) } }), item("coin")],
    dialogues: [
      dlg("chat", "a", [
        { id: "a", line: "k.hi", choices: [{ text: "k.c1", next: "b", when: { flag: "intro" } }, { text: "k.c2" }] },
        { id: "b", line: "k.b", do: [{ setFlag: "wellBroken" }], next: "c" },
        { id: "c", line: "k.bye" },
      ]),
    ],
    dialogKeys: new Set(["k.well", "k.guard", "k.no", "k.hi", "k.c1", "k.c2", "k.b", "k.bye", "well", "guard", "town", "cave"]),
    handlers: new Set(["nope"]),
  };
}

describe("validateContent", () => {
  it("valid content gives no issues", () => {
    expect(validateContent(validContent())).toEqual([]);
  });

  it("is pure: it does not mutate the content", () => {
    const c = validContent();
    const before = JSON.stringify([c.scenes, c.items, c.dialogues]);
    validateContent(c);
    expect(JSON.stringify([c.scenes, c.items, c.dialogues])).toBe(before);
  });

  it("empty content gives no issues", () => {
    expect(validateContent({ scenes: [], items: [] })).toEqual([]);
  });

  describe("duplicates", () => {
    it("duplicate-id: scenes, items, dialogues", () => {
      const c = { scenes: [scene("a"), scene("a")], items: [item("i"), item("i")], dialogues: [dlg("d", "n", [{ id: "n", line: "x" }]), dlg("d", "n", [{ id: "n", line: "x" }])] };
      expect(find(validateContent(c), "duplicate-id")).toHaveLength(3);
    });
    it("duplicate-id: hotspot and NPC share the space of ids", () => {
      const s = scene("a", { hotspots: [hotspot("x")], npcs: [{ id: "x", name: "n", characterId: "c", position: [0, 0, 0] }] });
      expect(find(validateContent({ scenes: [s], items: [] }), "duplicate-id")).toHaveLength(1);
    });
    it("duplicate-id: exits and interactions", () => {
      const t = { id: "t", kind: "collision" as const, targetSceneId: "a", position: [0, 0, 0] as [number, number, number], halfSize: [1, 1, 1] as [number, number, number] };
      const s = scene("a", { transitions: [t, t], interactions: [drop("i"), drop("i")] });
      expect(find(validateContent({ scenes: [s], items: [] }), "duplicate-id")).toHaveLength(2);
    });
    it("duplicate-id: nodes of a dialogue", () => {
      const c = { scenes: [], items: [], dialogues: [dlg("d", "n", [{ id: "n", line: "x" }, { id: "n", line: "y" }])] };
      expect(codes(c)).toContain("duplicate-id");
    });
  });

  describe("broken references", () => {
    const withAction = (a: Action): GameContent => ({
      scenes: [scene("a", { hotspots: [hotspot("h", { verbs: { look: run([a]) } })] })],
      items: [item("i")],
    });
    it("unknown-item: giveItem and removeItem", () => {
      expect(find(validateContent(withAction({ giveItem: "ghost" })), "unknown-item")).toHaveLength(1);
      expect(find(validateContent(withAction({ removeItem: "ghost" })), "unknown-item")).toHaveLength(1);
    });
    it("unknown-item: placeItem", () => {
      const a: Action = { placeItem: { id: "p", itemId: "ghost", interactionId: "", name: "", spriteUrl: "", worldPosition: [0, 0, 0], canPickup: true } };
      expect(codes(withAction(a))).toContain("unknown-item");
    });
    it("unknown-scene: changeScene", () => {
      const issues = validateContent(withAction({ changeScene: "nowhere" }));
      expect(find(issues, "unknown-scene")).toHaveLength(1);
      expect(find(issues, "unknown-scene")[0].severity).toBe("error");
    });
    it("unknown-dialogue: startDialogue", () => {
      expect(codes(withAction({ startDialogue: "ghost" }))).toContain("unknown-dialogue");
    });
    it("unknown-dialogue: dialogueId of an NPC", () => {
      const s = scene("a", { npcs: [{ id: "n", name: "n", characterId: "c", position: [0, 0, 0], dialogueId: "ghost" }] });
      const issue = find(validateContent({ scenes: [s], items: [] }), "unknown-dialogue")[0];
      expect(issue.where).toBe("scene:a > npc:n > dialogueId");
    });
    it("placeItem: the interactionId of the item is a free label and is not checked", () => {
      const a: Action = { placeItem: { id: "p", itemId: "i", interactionId: "ghost", name: "", spriteUrl: "", worldPosition: [0, 0, 0], canPickup: true } };
      expect(codes(withAction(a))).not.toContain("unknown-interaction");
    });
    it("unknown-interaction: condition itemPlaced.at", () => {
      const c: Condition = { itemPlaced: "i", inScene: "a", at: "ghost" };
      const content: GameContent = { scenes: [scene("a", { hotspots: [hotspot("h", { visibleWhen: c })] })], items: [item("i")] };
      expect(codes(content)).toContain("unknown-interaction");
    });
    it("unknown-interaction: requiresInteractionId of an exit", () => {
      const t = { id: "t", kind: "item-interaction" as const, requiresItemId: "i", requiresInteractionId: "ghost", targetSceneId: "a", position: [0, 0, 0] as [number, number, number], halfSize: [1, 1, 1] as [number, number, number] };
      expect(codes({ scenes: [scene("a", { transitions: [t] })], items: [item("i")] })).toContain("unknown-interaction");
    });
    it("initialItems: the interactionId of the item is a free label and is not checked", () => {
      const s = scene("a", { initialItems: [{ item: { id: "p", itemId: "i", interactionId: "ghost", name: "", spriteUrl: "", worldPosition: [0, 0, 0], canPickup: true } }] });
      expect(codes({ scenes: [s], items: [item("i")] })).not.toContain("unknown-interaction");
    });
    it("references in conditions: hasItem, inScene, visited, nested", () => {
      const c: Condition = { all: [{ hasItem: "ghost" }, { any: [{ not: { inScene: "ghost" } }, { visited: "ghost" }] }] };
      const content: GameContent = { scenes: [scene("a", { hotspots: [hotspot("h", { visibleWhen: c })] })], items: [] };
      const issues = validateContent(content);
      expect(find(issues, "unknown-item")).toHaveLength(1);
      expect(find(issues, "unknown-scene")).toHaveLength(2);
    });
    it("unknown-item: keys of useItem and combine, acceptsItemIds, requiresItemId", () => {
      const t = { id: "t", kind: "item-consume" as const, requiresItemId: "g4", targetSceneId: "a", position: [0, 0, 0] as [number, number, number], halfSize: [1, 1, 1] as [number, number, number] };
      const s = scene("a", {
        hotspots: [hotspot("h", { useItem: { g1: run([]) } })],
        interactions: [{ ...drop("d"), acceptsItemIds: ["g3"] }],
        transitions: [t],
      });
      const issues = validateContent({ scenes: [s], items: [item("i", { combine: { g2: run([]) } })] });
      expect(find(issues, "unknown-item")).toHaveLength(4);
    });
    it("unknown-scene: targetSceneId of an exit", () => {
      const t = { id: "t", kind: "collision" as const, targetSceneId: "ghost", position: [0, 0, 0] as [number, number, number], halfSize: [1, 1, 1] as [number, number, number] };
      expect(find(validateContent({ scenes: [scene("a", { transitions: [t] })], items: [] }), "unknown-scene")[0].where).toBe("scene:a > transition:t > targetSceneId");
    });
    it("goes through when/blocked of exits, onEnter and combine", () => {
      const t = { id: "t", kind: "collision" as const, targetSceneId: "a", position: [0, 0, 0] as [number, number, number], halfSize: [1, 1, 1] as [number, number, number], when: { hasItem: "g1" }, blocked: [{ giveItem: "g2" }] };
      const s = scene("a", { transitions: [t], onEnter: run([{ giveItem: "g3" }]) });
      const issues = validateContent({ scenes: [s], items: [item("i", { combine: { i: run([{ giveItem: "g4" }]) } })] });
      expect(find(issues, "unknown-item")).toHaveLength(4);
    });
  });

  describe("unknown shape", () => {
    it("unknown-verb", () => {
      const s = scene("a", { hotspots: [hotspot("h", { verbs: { shout: run([]) } })] });
      expect(codes({ scenes: [s], items: [] })).toContain("unknown-verb");
    });
    it("unknown-action", () => {
      const s = scene("a", { hotspots: [hotspot("h", { verbs: { look: [{ do: [{ explode: 1 }] }] } })] });
      const issue = find(validateContent({ scenes: [s], items: [] }), "unknown-action")[0];
      expect(issue.where).toBe("scene:a > hotspot:h > verbs.look[0].do[0]");
    });
    it("unknown-condition", () => {
      const s = scene("a", { hotspots: [hotspot("h", { visibleWhen: { wat: 1 } })] });
      expect(codes({ scenes: [s], items: [] })).toContain("unknown-condition");
    });
    it("unknown-branch", () => {
      const s = scene("a", { hotspots: [hotspot("h", { verbs: { look: [null] } })] });
      expect(codes({ scenes: [s], items: [] })).toContain("unknown-branch");
    });
  });

  describe("layers (overlays)", () => {
    it("checks regions, frames and pulses before the renderer mounts", () => {
      const bad = scene("a", { overlays: [{
        id: "bad", image: "/o.png", rect: [0.9, 0, 0.2, 1],
        animation: { frames: [""], fps: 0 }, pulse: { min: 0.8, max: 0.2, periodMs: -1 },
      }] });
      expect(codes({ scenes: [bad], items: [] })).toEqual(expect.arrayContaining([
        "invalid-overlay-rect", "invalid-overlay-animation", "invalid-overlay-pulse",
      ]));
      const good = scene("a", { overlays: [{
        id: "good", image: "/still.png", rect: [0.5, 0.5, 0.5, 0.5],
        animation: { frames: ["/a.png", "/b.png"], fps: 8 },
        pulse: { min: 0.02, max: 0.1, periodMs: 2600 },
      }] });
      expect(validateContent({ scenes: [good], items: [] }).filter((i) => i.severity === "error")).toEqual([]);
    });
    it("valid layers give no issues", () => {
      const s = scene("a", { overlays: [{ id: "o1", image: "/o1.png" }, { id: "o2", image: "/o2.png", when: { not: { visited: "a" } } }] });
      expect(validateContent({ scenes: [s], items: [] })).toEqual([]);
    });
    it("duplicate-id: two layers with the same id", () => {
      const s = scene("a", { overlays: [{ id: "o", image: "/a.png" }, { id: "o", image: "/b.png" }] });
      const issue = find(validateContent({ scenes: [s], items: [] }), "duplicate-id");
      expect(issue).toHaveLength(1);
      expect(issue[0].where).toBe("scene:a");
    });
    it("empty-overlay-image: empty image", () => {
      const s = scene("a", { overlays: [{ id: "o", image: " " }] });
      const issue = find(validateContent({ scenes: [s], items: [] }), "empty-overlay-image")[0];
      expect(issue.severity).toBe("error");
      expect(issue.where).toBe("scene:a > overlay:o > image");
    });
    it("unknown-condition in when", () => {
      const s = scene("a", { overlays: [{ id: "o", image: "/o.png", when: { wat: 1 } as unknown as Condition }] });
      expect(codes({ scenes: [s], items: [] })).toContain("unknown-condition");
    });
  });

  describe("light (lighting and playerLight)", () => {
    const light = (id: string, extra: Record<string, unknown> = {}) => ({
      id,
      kind: "point" as const,
      position: [0, 0, 0] as [number, number, number],
      color: "#ffcc88",
      intensity: 1,
      radius: 5,
      ...extra,
    });
    const lit = (lights: unknown[], ambient: unknown = { color: "#101020", intensity: 0.2 }) =>
      scene("a", { lighting: { ambient, lights } as GameSceneConfig["lighting"] });
    const issuesOf = (s: GameSceneConfig) => validateContent({ scenes: [s], items: [] });
    const errorsOf = (issues: ContentIssue[]) => issues.filter((i) => i.severity === "error");

    it("a valid light, with spot and when, gives no errors", () => {
      const s = lit([light("l1"), light("l2", { kind: "spot", direction: [0, 0, -1], angle: 1, softness: 0.3, when: { flag: "x" } })]);
      expect(errorsOf(issuesOf(s))).toEqual([]);
    });
    it("duplicate-id: two lights with the same id", () => {
      const issue = find(issuesOf(lit([light("l"), light("l")])), "duplicate-id");
      expect(issue).toHaveLength(1);
      expect(issue[0].where).toBe("scene:a > lighting");
    });
    it("invalid-light: intensity < 0, radius <= 0, angle outside (0, π)", () => {
      const wheres = find(
        issuesOf(lit([light("a", { intensity: -1 }), light("b", { radius: 0 }), light("c", { kind: "spot", direction: [1, 0, 0], angle: Math.PI })])),
        "invalid-light",
      ).map((i) => i.where);
      expect(wheres).toEqual([
        "scene:a > lighting > light:a > intensity",
        "scene:a > lighting > light:b > radius",
        "scene:a > lighting > light:c > angle",
      ]);
    });
    it("invalid-light: a spot of the scene without direction", () => {
      expect(find(issuesOf(lit([light("s", { kind: "spot" })])), "invalid-light")[0].where).toBe("scene:a > lighting > light:s > direction");
    });
    it("invalid-light: ambient.intensity outside [0, 1]; invalid-color", () => {
      const issues = issuesOf(lit([light("l", { color: "orange" })], { color: "#zzz", intensity: 2 }));
      expect(find(issues, "invalid-light").map((i) => i.where)).toEqual(["scene:a > lighting > ambient.intensity"]);
      expect(find(issues, "invalid-color").map((i) => i.where)).toEqual([
        "scene:a > lighting > ambient.color",
        "scene:a > lighting > light:l > color",
      ]);
    });
    it("unknown-condition in when", () => {
      expect(codes({ scenes: [lit([light("l", { when: { wat: 1 } })])], items: [] })).toContain("unknown-condition");
    });
    it("profiles and area light: valid without issues; wrong profile, params and size", () => {
      const withLights = (lights: unknown[]) =>
        validateContent({
          scenes: [scene("a", { lighting: { ambient: { color: "#000", intensity: 0.2 }, lights } as GameSceneConfig["lighting"] })],
          items: [],
        });
      const base = { color: "#fff", intensity: 1, radius: 3, position: [0, 0, 0] };
      expect(withLights([
        { ...base, id: "c", kind: "point", profile: "flame", profileParams: { strength: 0.3, speed: 1.5, jitter: 0.1, seed: 7 } },
        { ...base, id: "p", kind: "area", size: [2, 1], profile: "led" },
      ])).toEqual([]);
      const wheres = find(withLights([
        { ...base, id: "x", kind: "point", profile: "neon", profileParams: { strength: -1, speed: 0, jitter: -2, seed: "a" } },
        { ...base, id: "y", kind: "area" },
        { ...base, id: "z", kind: "area", size: [2, 0] },
      ]), "invalid-light").map((i) => i.where);
      expect(wheres).toEqual([
        "scene:a > lighting > light:x > profile",
        "scene:a > lighting > light:x > profileParams.strength",
        "scene:a > lighting > light:x > profileParams.jitter",
        "scene:a > lighting > light:x > profileParams.speed",
        "scene:a > lighting > light:x > profileParams.seed",
        "scene:a > lighting > light:y > size",
        "scene:a > lighting > light:z > size",
      ]);
    });
    it("playerLight is checked the same way (without position or direction)", () => {
      const ok = { id: "torch", kind: "spot" as const, color: "#fff", intensity: 1, radius: 6, angle: 0.8, when: { hasItem: "i" } };
      expect(errorsOf(validateContent({ scenes: [], items: [item("i")], playerLight: ok }))).toEqual([]);
      const bad = find(validateContent({ scenes: [], items: [], playerLight: { ...ok, radius: -1, when: undefined } }), "invalid-light");
      expect(bad.map((i) => i.where)).toEqual(["playerLight > radius"]);
      const flicker = find(validateContent({ scenes: [], items: [], playerLight: { ...ok, flicker: 1.5, when: undefined } }), "invalid-light");
      expect(flicker.map((i) => i.where)).toEqual(["playerLight > flicker"]);
    });
  });

  describe("camera (camera.effects and act.focus)", () => {
    const withEffects = (effects: unknown) =>
      validateContent({ scenes: [scene("a", { camera: { effects } as GameSceneConfig["camera"] })], items: [] });
    it("valid effects give no issues", () => {
      expect(withEffects({ vignette: 0.4, grain: 0.1, chromaticAberration: 1, focus: { mode: "layers", background: 4, sprites: 0 } })).toEqual([]);
    });
    it("invalid-camera-effect: ranges of vignette, grain and aberration, and negative radii", () => {
      const wheres = find(withEffects({ vignette: 1.5, grain: -0.1, focus: { mode: "depth", sprites: -2 } }), "invalid-camera-effect").map((i) => i.where);
      expect(wheres).toEqual([
        "scene:a > camera.effects > vignette",
        "scene:a > camera.effects > grain",
        "scene:a > camera.effects > focus.mode",
        "scene:a > camera.effects > focus.sprites",
      ]);
    });
    it("invalid-focus: negative radii or ms in act.focus", () => {
      const s = scene("a", { hotspots: [hotspot("h", { verbs: { look: run([{ focus: { background: -1 }, ms: -5 }]) } })] });
      const issue = find(validateContent({ scenes: [s], items: [] }), "invalid-focus")[0];
      expect(issue.message).toContain("background, ms");
      const ok = scene("a", { hotspots: [hotspot("h", { verbs: { look: run([{ focus: { sprites: 3 }, ms: 200 }]) } })] });
      expect(codes({ scenes: [ok], items: [] })).not.toContain("invalid-focus");
    });
  });

  describe("planes and camera.follow", () => {
    const tri: [number, number][] = [[0, 0], [1, 0], [0.5, 1]];
    it("valid planes and existing references give no issues", () => {
      const s = scene("a", {
        planes: [{ id: "frame", depth: 0.1, baseZ: 3, mask: tri }, { id: "hall", depth: -0.5, image: "/hall.png", when: { flag: "f" } }],
        hotspots: [hotspot("sign", { plane: "hall" })],
        camera: { follow: { x: 1, y: 0.5, smoothing: 0.3 } },
      });
      expect(validateContent({ scenes: [s], items: [] }).filter((i) => i.severity === "error")).toEqual([]);
    });
    it("repeated ids, wrong depth, mask, image and follow; planes that do not exist", () => {
      const s = scene("a", {
        planes: [
          { id: "p", depth: -1, mask: [[0, 0], [1, 0]] },
          { id: "p", depth: 0, image: " ", mask: [[0, 0], [2, 0], [0, 1]], baseZ: "x" as unknown as number },
        ],
        hotspots: [hotspot("h", { plane: "ghost" })],
        camera: { follow: { x: -1, smoothing: Number.NaN } },
      });
      const issues = validateContent({ scenes: [s], items: [] });
      expect(find(issues, "duplicate-id").map((i) => i.where)).toEqual(["scene:a > planes"]);
      expect(find(issues, "invalid-plane").map((i) => i.where)).toEqual([
        "scene:a > planes > plane:p > depth",
        "scene:a > planes > plane:p > baseZ",
        "scene:a > planes > plane:p > image",
      ]);
      expect(find(issues, "invalid-plane-mask").map((i) => i.where)).toEqual([
        "scene:a > planes > plane:p > mask",
        "scene:a > planes > plane:p > mask",
      ]);
      expect(find(issues, "unknown-plane").map((i) => i.where)).toEqual(["scene:a > hotspot:h > plane"]);
      expect(find(issues, "invalid-camera-follow").map((i) => i.where)).toEqual([
        "scene:a > camera.follow > x",
        "scene:a > camera.follow > smoothing",
      ]);
    });
  });

  describe("planes with rect, dark and emissive", () => {
    const withPlanes = (planes: unknown[]) =>
      validateContent({ scenes: [scene("a", { planes } as Partial<GameSceneConfig>)], items: [] });
    it("valid without issues", () => {
      expect(withPlanes([{ id: "vista", image: "/v.jpg", emissive: "/ve.jpg", dark: "/vd.jpg", rect: [0, -0.15, 1, 1], depth: -0.35 }])).toEqual([]);
    });
    it("invalid-plane: malformed rect, dark/emissive without image or empty", () => {
      const wheres = find(withPlanes([
        { id: "a", image: "/a.png", rect: [0, 0, 0, 1], depth: 0 },
        { id: "b", dark: "/b.png", depth: 0 },
        { id: "c", image: "/c.png", emissive: " ", depth: 0 },
      ]), "invalid-plane").map((i) => i.where);
      expect(wheres).toEqual([
        "scene:a > planes > plane:a > rect",
        "scene:a > planes > plane:b",
        "scene:a > planes > plane:c > emissive",
      ]);
    });
    it("depthMap: valid with image; without image or empty, invalid-plane", () => {
      expect(withPlanes([{ id: "pasillo", image: "/p.jpg", depthMap: "/p-depth.png", depth: -0.5 }])).toEqual([]);
      const wheres = find(withPlanes([
        { id: "d", depthMap: "/d.png", depth: -0.5 },
        { id: "e", image: "/e.png", depthMap: "", depth: -0.5 },
      ]), "invalid-plane").map((i) => i.where);
      expect(wheres).toEqual(["scene:a > planes > plane:d", "scene:a > planes > plane:e > depthMap"]);
    });
  });

  describe("living planes", () => {
    const path = { points: [[0.1, 0.5], [0.9, 0.5]] as [number, number][], widths: [0.02, 0.05] };
    const withLiving = (living: unknown) =>
      validateContent({ scenes: [scene("a", { planes: [{ id: "river", depth: -0.4, living } as never] })], items: [] });
    it("a valid living layer gives no issues", () => {
      expect(withLiving({
        flow: { speed: 1, path, pulse: 0.2 },
        glyphs: { path, speed: 0.05, spacing: 0.03, size: 0.02, color: "#ffc940", charset: "01", seed: 2 },
        emit: { count: 3, color: "#ff9040", intensity: 0.4, radius: 5, profile: "flame" },
      })).toEqual([]);
    });
    it("invalid-living: routes, parameters and emit without a route", () => {
      const wheres = find(withLiving({
        flow: { speed: "x", direction: [1], path: { points: [[0, 0]] }, pulse: -1 },
        glyphs: { path: { points: [[0, 0], [2, 0]] }, speed: 1, spacing: 0, size: -1, color: "rojo", charset: "" },
      }), "invalid-living").map((i) => i.where.replace("scene:a > planes > plane:river > living > ", ""));
      expect(wheres).toEqual([
        "flow.speed", "flow.direction", "flow.path", "flow.pulse",
        "glyphs.path", "glyphs.spacing", "glyphs.size", "glyphs.color", "glyphs.charset",
      ]);
      const emit = find(withLiving({ emit: { count: 9, color: "#fff", intensity: -1, radius: 0, profile: "neon" } }), "invalid-living")
        .map((i) => i.where.replace("scene:a > planes > plane:river > living > ", ""));
      expect(emit).toEqual(["emit.count", "emit.intensity", "emit.radius", "emit.profile", "emit"]);
    });
  });

  describe("depthScale", () => {
    const withDepth = (depthScale: unknown) =>
      validateContent({ scenes: [scene("a", { depthScale } as Partial<GameSceneConfig>)], items: [] });
    it("a valid scale gives no issues", () => {
      expect(withDepth({ far: { z: -4, height: 4 }, near: { z: 8, height: 7 }, maxHeight: 10 })).toEqual([]);
    });
    it("invalid-depth-scale: heights <= 0, far.z >= near.z and maxHeight <= 0", () => {
      const wheres = find(withDepth({ far: { z: 8, height: 0 }, near: { z: 2, height: -1 }, maxHeight: 0 }), "invalid-depth-scale").map((i) => i.where);
      expect(wheres).toEqual([
        "scene:a > depthScale > far.height",
        "scene:a > depthScale > near.height",
        "scene:a > depthScale",
        "scene:a > depthScale > maxHeight",
      ]);
    });
    it("invalid-depth-scale: a z that is not a number", () => {
      const wheres = find(withDepth({ far: { height: 2 }, near: { z: 1, height: 3 } }), "invalid-depth-scale").map((i) => i.where);
      expect(wheres).toEqual(["scene:a > depthScale > far.z"]);
    });
  });

  describe("dialogues", () => {
    it("unknown-dialogue-start", () => {
      const c = { scenes: [], items: [], dialogues: [dlg("d", "ghost", [{ id: "n", line: "x" }])] };
      expect(codes(c)).toContain("unknown-dialogue-start");
    });
    it("unknown-dialogue-node: next of a node and of a choice", () => {
      const d = dlg("d", "n", [{ id: "n", line: "x", next: "g1", choices: [{ text: "t", next: "g2" }] }]);
      const issues = validateContent({ scenes: [], items: [], dialogues: [d] });
      expect(find(issues, "unknown-dialogue-node").map((i) => i.where)).toEqual([
        "dialogue:d > node:n > next",
        "dialogue:d > node:n > choices[0].next",
      ]);
    });
    it("dialogue-dead-end: an empty node", () => {
      const d = dlg("d", "n", [{ id: "n", line: "x", next: "m" }, { id: "m" }]);
      expect(find(validateContent({ scenes: [], items: [], dialogues: [d] }), "dialogue-dead-end")[0].severity).toBe("error");
    });
    it("a last node with a line is not a dead-end", () => {
      const d = dlg("d", "n", [{ id: "n", line: "x" }]);
      expect(codes({ scenes: [], items: [], dialogues: [d] })).not.toContain("dialogue-dead-end");
    });
    it("unreachable-dialogue-node (warning)", () => {
      const d = dlg("d", "n", [{ id: "n", line: "x" }, { id: "orphan", line: "y" }]);
      const issue = find(validateContent({ scenes: [], items: [], dialogues: [d] }), "unreachable-dialogue-node")[0];
      expect(issue).toMatchObject({ severity: "warning", where: "dialogue:d > node:orphan" });
    });
    it("goes through when/do of the choices", () => {
      const d = dlg("d", "n", [{ id: "n", choices: [{ text: "t", when: { hasItem: "g1" }, do: [{ giveItem: "g2" }] }] }]);
      expect(find(validateContent({ scenes: [], items: [], dialogues: [d] }), "unknown-item")).toHaveLength(2);
    });
  });

  describe("warnings", () => {
    it("unreachable-scene", () => {
      const issues = validateContent({ scenes: [scene("a"), scene("b")], items: [] });
      expect(find(issues, "unreachable-scene")).toEqual([expect.objectContaining({ severity: "warning", where: "scene:b" })]);
    });
    it("a scene only reachable through a dialogue is not reported", () => {
      const d = dlg("d", "n", [{ id: "n", do: [{ changeScene: "b" }] }]);
      expect(codes({ scenes: [scene("a"), scene("b")], items: [], dialogues: [d] })).not.toContain("unreachable-scene");
    });
    it("a single scene is not reported", () => {
      expect(codes({ scenes: [scene("a")], items: [] })).not.toContain("unreachable-scene");
    });
    it("unused-item", () => {
      const issues = validateContent({ scenes: [scene("a")], items: [item("lonely")] });
      expect(find(issues, "unused-item")).toEqual([expect.objectContaining({ severity: "warning", where: "item:lonely" })]);
    });
    it("an item given by a script is not an unused-item", () => {
      const s = scene("a", { onEnter: run([{ giveItem: "i" }]) });
      expect(codes({ scenes: [s], items: [item("i")] })).not.toContain("unused-item");
    });
    it("flag-never-set", () => {
      const s = scene("a", { hotspots: [hotspot("h", { visibleWhen: { flag: "x" } })] });
      expect(find(validateContent({ scenes: [s], items: [] }), "flag-never-set")).toEqual([expect.objectContaining({ severity: "warning" })]);
      // A flag set by the host or a tool is not reported.
      expect(find(validateContent({ scenes: [s], items: [], externalFlags: new Set(["x"]) }), "flag-never-set")).toEqual([]);
    });
    it("flag-never-read", () => {
      const s = scene("a", { onEnter: run([{ setFlag: "x" }]) });
      expect(find(validateContent({ scenes: [s], items: [] }), "flag-never-read")).toEqual([expect.objectContaining({ severity: "warning" })]);
    });
    it("a flag that is set and read is not reported", () => {
      const s = scene("a", { onEnter: [{ when: { flag: "x" }, do: [{ setFlag: "x" }] }] });
      const c = codes({ scenes: [s], items: [] });
      expect(c).not.toContain("flag-never-set");
      expect(c).not.toContain("flag-never-read");
    });
    it("unknown-dialog-key only if dialogKeys is given", () => {
      const s = scene("a", { onEnter: run([{ say: "k.missing" }]) });
      expect(codes({ scenes: [s], items: [] })).not.toContain("unknown-dialog-key");
      const issues = validateContent({ scenes: [s], items: [], dialogKeys: new Set(["a"]) });
      expect(find(issues, "unknown-dialog-key")[0]).toMatchObject({ severity: "warning", where: "scene:a > onEnter[0].do[0].say" });
    });
    it("unknown-dialog-key in line and text of dialogues, label of hotspots", () => {
      const d = dlg("d", "n", [{ id: "n", line: "k.l", choices: [{ text: "k.t" }] }]);
      const s = scene("a", { hotspots: [hotspot("h", { label: "k.label" })] });
      const issues = validateContent({ scenes: [s], items: [], dialogues: [d], dialogKeys: new Set() });
      expect(find(issues, "unknown-dialog-key")).toHaveLength(3);
    });
    it("unknown-handler only if handlers is given", () => {
      const s = scene("a", { onEnter: run([{ call: "mystery" }]) });
      expect(codes({ scenes: [s], items: [] })).not.toContain("unknown-handler");
      const issues = validateContent({ scenes: [s], items: [], handlers: new Set(["other"]) });
      expect(find(issues, "unknown-handler")).toEqual([expect.objectContaining({ severity: "warning" })]);
    });
  });

  it("where tells how to find the data", () => {
    const s = scene("town", { hotspots: [hotspot("well", { verbs: { use: [{ do: [{ say: "x" }, { setFlag: "a" }, { giveItem: "ghost" }] }] } })] });
    expect(find(validateContent({ scenes: [s], items: [] }), "unknown-item")[0].where).toBe("scene:town > hotspot:well > verbs.use[0].do[2].giveItem");
  });
});

describe("createGameRuntime validate", () => {
  afterEach(() => vi.restoreAllMocks());
  const broken = (): GameSceneConfig => scene("vsc", { onEnter: run([{ giveItem: "ghost" }, { changeScene: "ghost" }]) });

  it("by default it does not validate outside development (NODE_ENV=test)", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    createGameRuntime({ scenes: [broken()] }).dispose();
    expect(warn).not.toHaveBeenCalled();
  });

  it("validate: true warns with a single grouped console.warn", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    createGameRuntime({ scenes: [broken()], validate: true }).dispose();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain("unknown-item");
    expect(String(warn.mock.calls[0][0])).toContain("unknown-scene");
  });

  it("validate: 'throw' throws if there are errors", () => {
    expect(() => createGameRuntime({ scenes: [broken()], validate: "throw" })).toThrow(/unknown-item/);
  });

  it("validate: 'throw' does not throw without errors", () => {
    const rt = createGameRuntime({ scenes: [scene("ok")], validate: "throw" });
    rt.dispose();
  });

  it("validate: false does not validate", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    createGameRuntime({ scenes: [broken()], validate: false }).dispose();
    expect(warn).not.toHaveBeenCalled();
  });

  it("in development it validates by default", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubEnv("NODE_ENV", "development");
    try {
      createGameRuntime({ scenes: [broken()] }).dispose();
    } finally {
      vi.unstubAllEnvs();
    }
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
