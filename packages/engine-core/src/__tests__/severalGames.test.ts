import { afterEach, describe, expect, it } from "vitest";

import { act, branch, cond, createGameRuntime, getGameRuntime, getRandomPhrase, getWorldState, otherwise, registerDictionary, useInventoryStateStore, useSceneStore, useWorldStateStore, type GameRuntime, type GameSceneConfig, type Script } from "../index";
import { bindGame, HeadlessClock, sharedGame } from "../advanced";

const turn = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };
const room = (id: string): GameSceneConfig => ({
  id, label: id, background: "", playerSpawn: [0, 0, 0], ground: { minX: -5, maxX: 5, minZ: -5, maxZ: 5, y: 0 }, walls: [], interactions: [],
  hotspots: [{ id: "door", label: "door", position: [0, 0, 0], halfSize: [1, 1, 1], verbs: { use: [branch(cond.flag("done"), act.setFlag("again")), otherwise(act.setFlag("done"))] } }],
});
const games: GameRuntime[] = [];
const game = (id: string, isolated = true) => {
  const clock = new HeadlessClock();
  const runtime = createGameRuntime({ isolated, clock, instantWalk: true, scenes: [room(id)], items: [{ id: "coin", name: `Coin of ${id}`, spriteUrl: "", interactionRules: {}, defaultRule: { outcome: "return" } }], dialogues: [{ id: "chat", start: "a", nodes: [{ id: "a", line: "hi", choices: [{ text: "yes", do: [act.setFlag("said", id)] }] }] }] });
  runtime.executeCommand({ type: "scene:set", sceneId: id });
  games.push(runtime);
  return { runtime, clock, flags: () => useWorldStateStore.in(runtime.scope).getState().flags, scene: () => useSceneStore.in(runtime.scope).getState().sceneId };
};
afterEach(() => { for (const runtime of games.splice(0)) runtime.dispose(); getWorldState().reset(); });

describe("several games on a page", () => {
  it("each has its scene, its flags and its inventory; the common one does not notice", async () => {
    const a = game("cellar"), b = game("attic");
    a.runtime.executeCommand({ type: "hotspot:interact", hotspotId: "door", verb: "use" });
    expect([a.scene(), b.scene()]).toEqual(["cellar", "attic"]);
    expect([a.flags(), b.flags()]).toEqual([{ done: true }, {}]);
    a.runtime.runScript([act.giveItem("coin")]);
    await turn();
    const names = (r: GameRuntime) => useInventoryStateStore.in(r.scope).getState().slots.flatMap((s) => (s ? [s.name] : []));
    expect([names(a.runtime), names(b.runtime)]).toEqual([["Coin of cellar"], []]);
    expect(Object.keys(b.runtime.getScenes())).toEqual(["attic"]);
    expect([getGameRuntime(), getWorldState().flags]).toEqual([null, {}]);
  });

  it("scripts at once, with interleaved waits, loops and handlers: each flag lands in its game", async () => {
    const a = game("cellar"), b = game("attic"), main = game("hall", false), all = [a, b, main];
    const script = (id: string): Script => [act.setFlag("start", id), act.wait(100), act.loop([act.addFlag("beats", 1), act.wait(50)], { while: cond.flag("beats", { lte: 4 }) }), act.setFlag("end", id)];
    all.forEach((g, i) => void g.runtime.runScript(script(["cellar", "attic", "hall"][i]!)));
    for (let ms = 0; ms < 600; ms += 10) { for (const g of all) g.clock.advance(10); await turn(); }
    expect(all.map((g) => g.flags())).toEqual(["cellar", "attic", "hall"].map((id) => ({ start: id, beats: 5, end: id })));
  });

  it("two conversations open at once do not mix", async () => {
    const a = game("cellar"), b = game("attic");
    for (const g of [a, b]) g.runtime.executeCommand({ type: "dialogue:start", dialogueId: "chat" });
    await turn();
    b.runtime.executeCommand({ type: "dialogue:choose", index: 0 });
    await turn();
    expect([a.flags().said, b.flags().said]).toEqual([undefined, "attic"]);
    a.runtime.executeCommand({ type: "dialogue:choose", index: 0 });
    await turn();
    expect([a.flags().said, b.flags().said]).toEqual(["cellar", "attic"]);
  });

  it("the texts: its own and, if missing, the common ones", () => {
    registerDictionary("en", { "both.one": { phrases: ["common"] }, "both.two": { phrases: ["common"] } });
    const a = game("cellar");
    a.runtime.inside(() => registerDictionary("en", { "both.two": { phrases: ["from the cellar"] } }));
    const read = (key: string) => getRandomPhrase(key, { locale: "en" });
    expect(a.runtime.inside(() => [read("both.one"), read("both.two")])).toEqual(["common", "from the cellar"]);
    expect(read("both.two")).toBe("common");
  });

  it("what is handed to a timer goes back to the game where it was created, and afterwards to the common one", async () => {
    const a = game("cellar");
    const mark = a.runtime.inside(() => bindGame(() => getWorldState().setFlag("late", true)));
    await Promise.resolve();
    mark();
    expect([a.flags().late, useWorldStateStore.in(sharedGame()).getState().flags.late]).toEqual([true, undefined]);
    a.runtime.dispose();
    expect(a.runtime.inside(() => getGameRuntime())).toBeNull();
  });
});
