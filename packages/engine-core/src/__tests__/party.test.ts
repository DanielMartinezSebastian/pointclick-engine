import { afterEach, expect, it } from "vitest";
import { act, ACTIVE_PLAYER_FLAG, getPartyState, getSceneState, otherwise, validateContent, type GameContent, type GameItemConfig, type GameSceneConfig, type GameVec3 } from "../index";
import { npcMotionKey, useNpcMotionStore } from "../advanced";
import { createPlaythrough, type Playthrough } from "../testing";

const item = (id: string): GameItemConfig => ({ id, name: id, spriteUrl: "", interactionRules: {}, defaultRule: { outcome: "return" } });
const scene = (id: string, extra: Partial<GameSceneConfig> = {}): GameSceneConfig => ({ id, label: id, background: "", playerSpawn: [0, 0, 0], ground: { minX: -9, maxX: 9, minZ: -9, maxZ: 9, y: 0 }, walls: [], interactions: [], ...extra });
const npc = (id: string, position: GameVec3) => ({ id, name: id, characterId: id, position, verbs: { look: [otherwise(act.setFlag("seen", id))] } });
const CONTENT: GameContent = {
  scenes: [
    scene("hall", { npcs: [npc("ana", [1, 0, 1]), npc("bob", [2, 0, 2])], onEnter: [otherwise(act.addFlag("hall.in"))], onLeave: [{ when: { flag: "lamp" }, do: [act.setFlag("lamp", false), act.addFlag("hall.out")] }] }),
    scene("cellar", { npcs: [npc("bob", [4, 0, 4])] }),
  ],
  items: [item("key"), item("rope")], players: [{ id: "ana" }, { id: "bob", sceneId: "cellar", position: [3, 0, 3], items: ["rope"] }],
};
let game: Playthrough;
afterEach(() => game?.dispose());
const run = async (...script: Parameters<Playthrough["runtime"]["runScript"]>[0]) => { game.runtime.runScript(script); await game.settle(); };

it("each character has their place and their things, and goes back to them", async () => {
  game = createPlaythrough(CONTENT);
  await run(act.giveItem("key"), act.placePlayer([5, 0, 5]), act.playAs("bob"));
  expect([game.state().sceneId, game.state().inventory, getSceneState().playerPosition]).toEqual(["cellar", ["rope"], [3, 0, 3]]);
  expect(game.state().flags[ACTIVE_PLAYER_FLAG]).toBe("bob");
  await run(act.placePlayer([-1, 0, 0]), act.playAs("ana"));
  expect([game.state().sceneId, game.state().inventory, getSceneState().playerPosition]).toEqual(["hall", ["key"], [5, 0, 5]]);
  expect(getPartyState().members).toMatchObject({ bob: { sceneId: "cellar", position: [-1, 0, 0] } });
});

it("whoever is being played is not an NPC, and the other one is, where they were left", async () => {
  game = createPlaythrough(CONTENT);
  await game.look("ana");
  expect(game.state().flags.seen).toBeUndefined();
  await game.look("bob");
  expect(game.state().flags.seen).toBe("bob");
  await run(act.placePlayer([6, 0, 6]), act.playAs("bob"));
  expect(useNpcMotionStore.getState().actors[npcMotionKey("hall", "ana")]?.position).toEqual([6, 0, 6]);
  await game.look("bob");
  await run(act.changeScene("hall"));
  await game.look("ana");
  expect(game.state().flags.seen).toBe("ana");
});

it("if a script moved them while they were an NPC, they are picked up wherever they are", async () => {
  game = createPlaythrough({ ...CONTENT, players: [{ id: "ana" }, { id: "bob", sceneId: "hall", position: [2, 0, 2] }] });
  await run(act.npcWalkTo("bob", [7, 0, 7], { sceneId: "hall", wait: true }), act.playAs("bob"));
  const [x, , z] = getSceneState().playerPosition;
  expect(Math.hypot(x - 7, z - 7)).toBeLessThan(0.5);
});

it("it is saved and brought back, and a new game starts with the first one", async () => {
  game = createPlaythrough(CONTENT);
  await run(act.giveItem("key"), act.playAs("bob"));
  const snapshot = game.save();
  game.dispose();
  game = createPlaythrough(CONTENT, { snapshot });
  await run(act.playAs("ana"));
  expect([game.state().sceneId, game.state().inventory]).toEqual(["hall", ["key"]]);
  game.dispose();
  game = createPlaythrough(CONTENT);
  expect(getPartyState()).toMatchObject({ active: "ana", members: {} });
});

it("leaving a scene runs its `onLeave`, but loading does not", async () => {
  game = createPlaythrough(CONTENT);
  await run(act.setFlag("lamp"), act.changeScene("cellar"));
  expect(game.state().flags).toMatchObject({ lamp: false, "hall.out": 1 });
  await run(act.changeScene("hall"), act.changeScene("cellar"));
  expect(game.state().flags["hall.out"]).toBe(1);
  await run(act.changeScene("hall"), act.setFlag("lamp"));
  const snapshot = game.save();
  await run(act.setFlag("other"));
  game.dispose();
  game = createPlaythrough(CONTENT, { snapshot });
  await game.settle();
  expect(game.state().flags).toMatchObject({ lamp: true, "hall.out": 1 });
});

it("it is validated", () => {
  expect(validateContent(CONTENT).filter(({ severity }) => severity === "error")).toEqual([]);
  const codes = validateContent({ ...CONTENT, players: [{ id: "x", sceneId: "nope", items: ["nope"] }, { id: "x" }], scenes: [scene("a", { onLeave: [otherwise(act.playAs("ghost"))] })] }).map(({ code }) => code);
  expect(codes).toEqual(expect.arrayContaining(["unknown-player", "unknown-scene", "unknown-item", "duplicate-id"]));
});
