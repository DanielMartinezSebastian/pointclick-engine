import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { act, branch, cond, createGameRuntime, getInventoryState, getSceneState, getWorldState, otherwise, useSpeechStore, type GameEvent, type GameEventType, type GameRuntime, type GameSceneConfig, type GameSceneHotspot } from "../index";
import { getAvailableVerbs, getConditionContext, getDefaultVerb, toRuntimeScene } from "../advanced";
import { HeadlessClock } from "../ports/headlessClock";
import { flush, makeItem, makeScene, resetStores } from "./sequencerHarness";

const box = {
  position: [2, 0, 2] as [number, number, number],
  halfSize: [0.5, 0.5, 0.5] as [number, number, number],
};
const hs = (id: string, extra: Partial<GameSceneHotspot> = {}): GameSceneHotspot => ({
  id,
  label: `hs.${id}`,
  ...box,
  ...extra,
});

let rt: GameRuntime;
let events: GameEvent[];

function start(
  hotspots: GameSceneHotspot[],
  opts: { blocked?: boolean; record?: GameEventType[] } = {},
) {
  const scenes: GameSceneConfig[] = [
    makeScene("hs-a", { hotspots }),
    makeScene("hs-blocked", {
      hotspots,
      interactions: [
        { id: "blocker", position: [0, 0, 0], halfSize: [20, 1, 20], hasCollision: true },
      ] as unknown as GameSceneConfig["interactions"],
    }),
  ];
  rt = createGameRuntime({
    scenes,
    items: [makeItem("hs-key"), makeItem("hs-coin")],
    clock: new HeadlessClock(),
    instantWalk: true,
  });
  rt.executeCommand({ type: "scene:set", sceneId: opts.blocked ? "hs-blocked" : "hs-a" });
  events = [];
  const types: GameEventType[] = opts.record ?? [
    "hotspot:interacted",
    "hotspot:noAction",
    "custom",
    "player:walkCompleted",
    "player:walkAborted",
  ];
  for (const t of types) rt.on(t, (e) => events.push(e as GameEvent));
}

const interact = async (
  hotspotId: string,
  verb: "look" | "use" | "talk" | "useItem",
  itemId?: string,
) => {
  rt.executeCommand({ type: "hotspot:interact", hotspotId, verb, ...(itemId ? { itemId } : {}) });
  await flush();
};
const customNames = () =>
  events.filter((e) => e.type === "custom").map((e) => (e as { name: string }).name);
const ofType = (t: string) => events.filter((e) => e.type === t);
const giveInv = (id: string) =>
  getInventoryState().addItem({ id, name: id, spriteUrl: `/${id}.png` });

beforeEach(resetStores);
afterEach(() => {
  rt?.dispose();
  resetStores();
  vi.restoreAllMocks();
});

describe("hotspot:interact by verb", () => {
  it("look runs its script and emits interacted", async () => {
    start([hs("door", { verbs: { look: [otherwise(act.emit("looked"))] } })]);
    await interact("door", "look");
    expect(customNames()).toEqual(["looked"]);
    expect(ofType("hotspot:interacted")).toEqual([
      { type: "hotspot:interacted", hotspotId: "door", verb: "look" },
    ]);
  });

  it("use runs its script", async () => {
    start([hs("lever", { verbs: { use: [otherwise(act.setFlag("pulled"))] } })]);
    await interact("lever", "use");
    expect(getWorldState().flags.pulled).toBe(true);
  });

  it("talk runs its script", async () => {
    start([hs("npc", { verbs: { talk: [otherwise(act.emit("talked"))] } })]);
    await interact("npc", "talk");
    expect(customNames()).toEqual(["talked"]);
  });

  it("a say of the script shows the line", async () => {
    start([hs("sign", { verbs: { look: [otherwise(act.say("sign.text"))] } })]);
    await interact("sign", "look");
    expect(useSpeechStore.getState().visible).toBe(true);
    expect(useSpeechStore.getState().key).toBe("sign.text");
    rt.executeCommand({ type: "dialog:dismiss" });
    await flush();
  });

  it("the script only runs the verb asked for", async () => {
    start([
      hs("x", {
        verbs: { look: [otherwise(act.emit("look"))], use: [otherwise(act.emit("use"))] },
      }),
    ]);
    await interact("x", "use");
    expect(customNames()).toEqual(["use"]);
  });
});

describe("branches", () => {
  const h = hs("chest", {
    verbs: {
      look: [branch(cond.flag("opened"), act.emit("open")), otherwise(act.emit("closed"))],
    },
  });

  it("picks the conditional branch or otherwise", async () => {
    start([h]);
    await interact("chest", "look");
    getWorldState().setFlag("opened", true);
    await interact("chest", "look");
    expect(customNames()).toEqual(["closed", "open"]);
  });

  it("the script sets a flag that changes the branch of the next interaction", async () => {
    start([
      hs("bell", {
        verbs: {
          use: [
            branch(cond.flag("rung"), act.emit("again")),
            otherwise(act.setFlag("rung"), act.emit("first")),
          ],
        },
      }),
    ]);
    await interact("bell", "use");
    await interact("bell", "use");
    expect(customNames()).toEqual(["first", "again"]);
  });

  it("without a branch that holds it emits noAction no-rule and runs no script", async () => {
    start([hs("gate", { verbs: { look: [branch(cond.flag("never"), act.emit("x"))] } })], {
      record: ["hotspot:interacted", "hotspot:noAction", "script:started"],
    });
    await interact("gate", "look");
    expect(events).toEqual([
      { type: "hotspot:noAction", hotspotId: "gate", verb: "look", reason: "no-rule" },
    ]);
  });

  it("undefined verb -> no-rule", async () => {
    start([hs("g", { verbs: { look: [otherwise()] } })]);
    await interact("g", "talk");
    expect(ofType("hotspot:noAction")).toMatchObject([{ reason: "no-rule", verb: "talk" }]);
  });

  it("a branch with an empty script counts as one that holds", async () => {
    start([hs("g", { verbs: { look: [otherwise()] } })]);
    await interact("g", "look");
    expect(ofType("hotspot:interacted")).toHaveLength(1);
    expect(ofType("hotspot:noAction")).toHaveLength(0);
  });
});

describe("visibleWhen and noAction", () => {
  it("not-found if the hotspot does not exist", async () => {
    start([hs("a")]);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await interact("nope", "look");
    expect(ofType("hotspot:noAction")).toEqual([
      { type: "hotspot:noAction", hotspotId: "nope", verb: "look", reason: "not-found" },
    ]);
  });

  it("not-found in a scene without hotspots", async () => {
    start([]);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await interact("a", "look");
    expect(ofType("hotspot:noAction")).toMatchObject([{ reason: "not-found" }]);
  });

  it("hidden if visibleWhen does not hold; visible when it does", async () => {
    start([
      hs("secret", {
        visibleWhen: cond.flag("found"),
        verbs: { look: [otherwise(act.emit("seen"))] },
      }),
    ]);
    await interact("secret", "look");
    expect(ofType("hotspot:noAction")).toMatchObject([{ reason: "hidden" }]);
    expect(customNames()).toEqual([]);
    getWorldState().setFlag("found", true);
    await interact("secret", "look");
    expect(customNames()).toEqual(["seen"]);
  });

  it("missing-item for useItem without itemId or with the item missing", async () => {
    start([hs("lock", { useItemDefault: [otherwise(act.emit("x"))] })]);
    await interact("lock", "useItem", "hs-key");
    await interact("lock", "useItem");
    expect(ofType("hotspot:noAction")).toMatchObject([
      { reason: "missing-item", itemId: "hs-key" },
      { reason: "missing-item" },
    ]);
    expect(customNames()).toEqual([]);
  });
});

describe("useItem", () => {
  const lock = hs("lock", {
    useItem: {
      "hs-key": [
        otherwise(act.emit("keyed"), act.removeItem("hs-key"), act.setFlag("unlocked")),
      ],
    },
    useItemDefault: [otherwise(act.emit("nope"))],
  });

  it("uses the item's own rule and the script consumes the item", async () => {
    start([lock]);
    giveInv("hs-key");
    await interact("lock", "useItem", "hs-key");
    expect(customNames()).toEqual(["keyed"]);
    expect(getWorldState().flags.unlocked).toBe(true);
    expect(getInventoryState().slots.every((s) => s === null)).toBe(true);
    expect(ofType("hotspot:interacted")).toEqual([
      { type: "hotspot:interacted", hotspotId: "lock", verb: "useItem", itemId: "hs-key" },
    ]);
  });

  it("falls back to useItemDefault without a rule of its own, and the item is not consumed by itself", async () => {
    start([lock]);
    giveInv("hs-coin");
    await interact("lock", "useItem", "hs-coin");
    expect(customNames()).toEqual(["nope"]);
    expect(getInventoryState().slots.some((s) => s?.id === "hs-coin")).toBe(true);
  });

  it("without a rule or a default -> no-rule", async () => {
    start([hs("lock", { useItem: { "hs-key": [otherwise()] } })]);
    giveInv("hs-coin");
    await interact("lock", "useItem", "hs-coin");
    expect(ofType("hotspot:noAction")).toMatchObject([{ reason: "no-rule", itemId: "hs-coin" }]);
  });
});

describe("approach", () => {
  it("walks to the point before acting", async () => {
    start([hs("d", { approach: [3, 0, 3], verbs: { look: [otherwise(act.emit("acted"))] } })], {
      record: ["custom", "player:walkCompleted"],
    });
    await interact("d", "look");
    expect(events.map((e) => e.type)).toEqual(["player:walkCompleted", "custom"]);
    expect(getSceneState().playerPosition).toEqual([3, 0, 3]);
  });

  it("without approach it acts from where it is", async () => {
    start([hs("d", { verbs: { look: [otherwise(act.emit("acted"))] } })], {
      record: ["custom", "player:walkCompleted"],
    });
    await interact("d", "look");
    expect(events.map((e) => e.type)).toEqual(["custom"]);
  });

  it("if the walk is aborted the script goes on", async () => {
    start([hs("d", { approach: [3, 0, 3], verbs: { look: [otherwise(act.emit("acted"))] } })], {
      blocked: true,
    });
    await interact("d", "look");
    expect(ofType("player:walkAborted")).toHaveLength(1);
    expect(customNames()).toEqual(["acted"]);
  });
});

describe("getDefaultVerb / getAvailableVerbs", () => {
  const all = hs("a", {
    verbs: { look: [otherwise()], use: [otherwise()], talk: [otherwise()] },
  });
  const ctx = () => getConditionContext();

  it("prefers talk, then use, then look", () => {
    start([]);
    expect(getDefaultVerb(all, ctx())).toBe("talk");
    expect(
      getDefaultVerb(hs("b", { verbs: { look: [otherwise()], use: [otherwise()] } }), ctx()),
    ).toBe("use");
    expect(getDefaultVerb(hs("c", { verbs: { look: [otherwise()] } }), ctx())).toBe("look");
  });

  it("returns null without verbs that apply", () => {
    start([]);
    expect(getDefaultVerb(hs("n"), ctx())).toBeNull();
    expect(
      getDefaultVerb(hs("n", { verbs: { talk: [branch(cond.flag("z"), act.emit("q"))] } }), ctx()),
    ).toBeNull();
  });

  it("only counts verbs with a branch that holds in that context", () => {
    start([]);
    const h = hs("m", {
      verbs: { talk: [branch(cond.flag("met"), act.emit("hi"))], look: [otherwise()] },
    });
    expect(getAvailableVerbs(h, ctx())).toEqual(["look"]);
    expect(getDefaultVerb(h, ctx())).toBe("look");
    getWorldState().setFlag("met", true);
    expect(getAvailableVerbs(h, ctx())).toEqual(["talk", "look"]);
    expect(getDefaultVerb(h, ctx())).toBe("talk");
  });

  it("getAvailableVerbs follows the order talk, use, look", () => {
    start([]);
    expect(getAvailableVerbs(all, ctx())).toEqual(["talk", "use", "look"]);
  });
});

describe("scenes", () => {
  it("toRuntimeScene keeps hotspots", () => {
    const hotspots = [hs("a")];
    expect(toRuntimeScene(makeScene("s", { hotspots })).hotspots).toBe(hotspots);
  });

  it("the active scene has them; a scene without hotspots does not change", () => {
    start([hs("a")]);
    expect(getSceneState().scene.hotspots?.map((h) => h.id)).toEqual(["a"]);
    expect(toRuntimeScene(makeScene("plain")).hotspots).toBeUndefined();
  });
});
