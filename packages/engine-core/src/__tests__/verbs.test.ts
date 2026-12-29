import { afterEach, describe, expect, it } from "vitest";
import { act, createGameRuntime, DEFAULT_VERBS, getVerbState, otherwise, validateContent, type GameContent, type GameItemConfig, type GameSceneConfig, type GameVerb } from "../index";
import { getAvailableVerbs, getConditionContext, getDefaultVerb } from "../advanced";
import { createPlaythrough, type Playthrough } from "../testing";

const VERBS: GameVerb[] = [
  { id: "open", label: "verb.open", fallback: [otherwise(act.setFlag("said", "does not open"))] },
  { id: "give", fallback: [otherwise(act.setFlag("said", "does not want it"))] },
  { id: "use" },
  { id: "look" },
];
const item = (id: string, extra: Partial<GameItemConfig> = {}): GameItemConfig => ({ id, name: id, spriteUrl: "", interactionRules: {}, defaultRule: { outcome: "return" }, ...extra });
const SCENE: GameSceneConfig = {
  id: "room", label: "room", background: "", playerSpawn: [0, 0, 0], ground: { minX: -5, maxX: 5, minZ: -5, maxZ: 5, y: 0 }, walls: [], interactions: [],
  onEnter: [otherwise(act.giveItem("banana"), act.giveItem("rope"))],
  hotspots: [
    { id: "door", label: "door", position: [0, 0, 0], halfSize: [1, 1, 1], defaultVerb: "look", verbs: { open: [{ when: { flag: "locked" }, do: [act.setFlag("said", "closed")] }, otherwise(act.setFlag("said", "abierta"))], look: [otherwise(act.setFlag("said", "a door"))] } },
    { id: "gorilla", label: "gorilla", position: [2, 0, 0], halfSize: [1, 1, 1], withItem: { give: { banana: [otherwise(act.removeItem("banana"), act.setFlag("said", "yum"))], "*": [otherwise(act.setFlag("said", "growls"))] }, use: { rope: [otherwise(act.setFlag("said", "tied"))] } } },
    { id: "wall", label: "wall", position: [4, 0, 0], halfSize: [1, 1, 1] },
  ],
};
const CONTENT: GameContent = { scenes: [SCENE], items: [item("banana", { verbs: { look: [otherwise(act.setFlag("said", "madura"))] } }), item("rope", { use: [otherwise(act.setFlag("said", "nudo"))] })], verbs: VERBS };

let game: Playthrough;
const start = () => { game = createPlaythrough(CONTENT); const events: string[] = []; for (const type of ["hotspot:noAction", "item:noAction"] as const) game.runtime.on(type, (e) => events.push(e.reason)); return events; };
const said = () => game.state().flags.said;
afterEach(() => game?.dispose());

describe("verbs of the game", () => {
  it("any declared verb is done, and the order and the preferred one come from the content", async () => {
    start();
    await game.settle();
    const door = SCENE.hotspots![0]!;
    expect(getAvailableVerbs(door, getConditionContext())).toEqual(["look", "open"]);
    expect(getDefaultVerb({ ...door, defaultVerb: undefined }, getConditionContext())).toBe("open");
    await game.interact("open", "door");
    expect(said()).toBe("abierta");
  });

  it("give X to Y: the branch of the item, and that of any other", async () => {
    start();
    await game.settle();
    await game.interact("give", "gorilla", "rope");
    expect(said()).toBe("growls");
    await game.interact("give", "gorilla", "banana");
    expect([said(), game.state().inventory]).toEqual(["yum", ["rope"]]);
  });

  it("`use` with an item, `useItem` and `withItem.use` are the same", async () => {
    start();
    await game.settle();
    await game.useItemOn("rope", "gorilla");
    expect(said()).toBe("tied");
  });

  it("if nothing answers, the verb does; if it does not either, the event says so", async () => {
    const reasons = start();
    await game.settle();
    await game.interact("open", "wall");
    expect([said(), reasons]).toEqual(["does not open", ["fallback"]]);
    await game.interact("look", "wall");
    await game.interact("give", "wall", "gone");
    expect(reasons).toEqual(["fallback", "no-rule", "missing-item"]);
  });

  it("verbs on what is being carried", async () => {
    const reasons = start();
    await game.settle();
    await game.interactItem("look", "banana");
    expect(said()).toBe("madura");
    await game.interactItem("use", "rope");
    expect(said()).toBe("nudo");
    await game.interactItem("open", "rope");
    expect([said(), reasons]).toEqual(["does not open", ["fallback"]]);
  });

  it("the validation knows those of the game and their items", () => {
    expect(validateContent(CONTENT).filter((i) => i.severity === "error")).toEqual([]);
    const codes = validateContent({ ...CONTENT, verbs: undefined }).map((i) => `${i.code} ${i.where}`);
    expect(codes).toContain("unknown-verb scene:room > hotspot:door > verbs.open");
    expect(codes).toContain("unknown-verb scene:room > hotspot:gorilla > withItem.give");
  });

  it("without declaring any, the built-in ones, even if the previous game had others", () => {
    createGameRuntime({ verbs: VERBS }).dispose();
    const plain = createGameRuntime({});
    expect(getVerbState().verbs).toBe(DEFAULT_VERBS);
    plain.dispose();
  });

  it("the half-said order is let go whole", () => {
    getVerbState().select("give", "banana");
    expect([getVerbState().selected, getVerbState().itemId]).toEqual(["give", "banana"]);
    getVerbState().select(null, "banana");
    expect([getVerbState().selected, getVerbState().itemId]).toEqual([null, null]);
  });
});
