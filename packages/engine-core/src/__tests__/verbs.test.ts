import { afterEach, describe, expect, it } from "vitest";
import { act, createGameRuntime, DEFAULT_VERBS, getVerbState, otherwise, validateContent, type GameContent, type GameItemConfig, type GameSceneConfig, type GameVerb } from "../index";
import { getAvailableVerbs, getConditionContext, getDefaultVerb } from "../advanced";
import { createPlaythrough, type Playthrough } from "../testing";

const VERBS: GameVerb[] = [
  { id: "open", label: "verb.open", fallback: [otherwise(act.setFlag("said", "no se abre"))] },
  { id: "give", fallback: [otherwise(act.setFlag("said", "no lo quiere"))] },
  { id: "use" },
  { id: "look" },
];
const item = (id: string, extra: Partial<GameItemConfig> = {}): GameItemConfig => ({ id, name: id, spriteUrl: "", interactionRules: {}, defaultRule: { outcome: "return" }, ...extra });
const SCENE: GameSceneConfig = {
  id: "room", label: "room", background: "", playerSpawn: [0, 0, 0], ground: { minX: -5, maxX: 5, minZ: -5, maxZ: 5, y: 0 }, walls: [], interactions: [],
  onEnter: [otherwise(act.giveItem("banana"), act.giveItem("rope"))],
  hotspots: [
    { id: "door", label: "door", position: [0, 0, 0], halfSize: [1, 1, 1], defaultVerb: "look", verbs: { open: [{ when: { flag: "locked" }, do: [act.setFlag("said", "cerrada")] }, otherwise(act.setFlag("said", "abierta"))], look: [otherwise(act.setFlag("said", "una puerta"))] } },
    { id: "gorilla", label: "gorilla", position: [2, 0, 0], halfSize: [1, 1, 1], withItem: { give: { banana: [otherwise(act.removeItem("banana"), act.setFlag("said", "ñam"))], "*": [otherwise(act.setFlag("said", "gruñe"))] }, use: { rope: [otherwise(act.setFlag("said", "atado"))] } } },
    { id: "wall", label: "wall", position: [4, 0, 0], halfSize: [1, 1, 1] },
  ],
};
const CONTENT: GameContent = { scenes: [SCENE], items: [item("banana", { verbs: { look: [otherwise(act.setFlag("said", "madura"))] } }), item("rope", { use: [otherwise(act.setFlag("said", "nudo"))] })], verbs: VERBS };

let game: Playthrough;
const start = () => { game = createPlaythrough(CONTENT); const events: string[] = []; for (const type of ["hotspot:noAction", "item:noAction"] as const) game.runtime.on(type, (e) => events.push(e.reason)); return events; };
const said = () => game.state().flags.said;
afterEach(() => game?.dispose());

describe("verbos del juego", () => {
  it("cualquier verbo declarado se hace, y el orden y el preferido salen del contenido", async () => {
    start();
    await game.settle();
    const door = SCENE.hotspots![0]!;
    expect(getAvailableVerbs(door, getConditionContext())).toEqual(["look", "open"]);
    expect(getDefaultVerb({ ...door, defaultVerb: undefined }, getConditionContext())).toBe("open");
    await game.interact("open", "door");
    expect(said()).toBe("abierta");
  });

  it("dar X a Y: la rama del ítem, y la de cualquier otro", async () => {
    start();
    await game.settle();
    await game.interact("give", "gorilla", "rope");
    expect(said()).toBe("gruñe");
    await game.interact("give", "gorilla", "banana");
    expect([said(), game.state().inventory]).toEqual(["ñam", ["rope"]]);
  });

  it("`use` con ítem, `useItem` y `withItem.use` son lo mismo", async () => {
    start();
    await game.settle();
    await game.useItemOn("rope", "gorilla");
    expect(said()).toBe("atado");
  });

  it("si nada responde, contesta el verbo; si tampoco él, lo dice el evento", async () => {
    const reasons = start();
    await game.settle();
    await game.interact("open", "wall");
    expect([said(), reasons]).toEqual(["no se abre", ["fallback"]]);
    await game.interact("look", "wall");
    await game.interact("give", "wall", "gone");
    expect(reasons).toEqual(["fallback", "no-rule", "missing-item"]);
  });

  it("verbos sobre lo que se lleva encima", async () => {
    const reasons = start();
    await game.settle();
    await game.interactItem("look", "banana");
    expect(said()).toBe("madura");
    await game.interactItem("use", "rope");
    expect(said()).toBe("nudo");
    await game.interactItem("open", "rope");
    expect([said(), reasons]).toEqual(["no se abre", ["fallback"]]);
  });

  it("la validación conoce los del juego y sus ítems", () => {
    expect(validateContent(CONTENT).filter((i) => i.severity === "error")).toEqual([]);
    const codes = validateContent({ ...CONTENT, verbs: undefined }).map((i) => `${i.code} ${i.where}`);
    expect(codes).toContain("unknown-verb scene:room > hotspot:door > verbs.open");
    expect(codes).toContain("unknown-verb scene:room > hotspot:gorilla > withItem.give");
  });

  it("sin declarar ninguno, los de fábrica, aunque el juego anterior tuviera otros", () => {
    createGameRuntime({ verbs: VERBS }).dispose();
    const plain = createGameRuntime({});
    expect(getVerbState().verbs).toBe(DEFAULT_VERBS);
    plain.dispose();
  });

  it("la orden a medio decir se suelta entera", () => {
    getVerbState().select("give", "banana");
    expect([getVerbState().selected, getVerbState().itemId]).toEqual(["give", "banana"]);
    getVerbState().select(null, "banana");
    expect([getVerbState().selected, getVerbState().itemId]).toEqual([null, null]);
  });
});
