import { afterEach, describe, expect, it } from "vitest";
import { act, branch, cond, dialogue, otherwise } from "../index";
import type { GameSceneConfig } from "../game/runtime/types";
import type { GameSceneHotspot } from "../game/types";
import type { GameContent } from "../game/narrative/validateContent";
import { createAgent, explore, replay, type Agent, type AgentAction } from "../testing";

const thing = (id: string, more: Partial<GameSceneHotspot>): GameSceneHotspot => ({ id, label: id, position: [0, 0, 0], halfSize: [1, 1, 1], ...more });
const room = (id: string, hotspots: GameSceneHotspot[]): GameSceneConfig => ({ id, label: `room.${id}`, background: "", playerSpawn: [0, 0, 0], ground: { minX: -5, maxX: 5, minZ: 0, maxZ: 5, y: 0 }, walls: [], hotspots });
const item = (id: string) => ({ id, name: `item.${id}`, spriteUrl: "", interactionRules: {}, defaultRule: { outcome: "return" as const } });
/** A cell with a key in the straw, a door and, perhaps, a drain that swallows the key for ever. */
const cell = (drain = false): GameContent => ({
  scenes: [
    room("cell", [
      thing("straw", { verbs: { look: [otherwise(act.say("straw.look"))], use: [branch(cond.not(cond.flag("found")), act.setFlag("found"), act.giveItem("key"))] } }),
      thing("door", { verbs: { look: [otherwise(act.say("door.look"))], use: [branch(cond.flag("open"), act.changeScene("yard"))] }, withItem: { use: { key: [otherwise(act.removeItem("key"), act.setFlag("open"))], "*": [otherwise(act.say("door.no"))] } } }),
      ...(drain ? [thing("drain", { withItem: { use: { key: [otherwise(act.removeItem("key"), act.say("drain.gone"))] } } })] : []),
    ]),
    room("yard", [thing("guard", { verbs: { talk: [otherwise(act.startDialogue("guard"))] } })]),
    room("attic", []),
  ],
  items: [item("key"), item("spoon")],
  dialogues: [dialogue.define("guard", "halt", dialogue.node("halt", { speaker: "guard", line: "guard.halt", choices: [dialogue.choice("say.nothing"), dialogue.choice("say.please", { next: "ok" })] }), dialogue.node("ok", { speaker: "guard", line: "guard.ok", do: [act.emit("the-end")] }))],
});
const TEXTS = { "straw.look": "Something shines.", "say.please": "Please?", "room.cell": "The cell", "item.key": "Key", door: "Door" };
const use = (on: string, item?: string): AgentAction => ({ do: "interact", verb: "use", on, ...(item ? { item } : {}) });

let agent: Agent | null = null;
afterEach(() => { agent?.dispose(); agent = null; });

describe("playing without knowing the solution", () => {
  it("sees the room, and what can be done", async () => {
    agent = await createAgent(cell(), { texts: TEXTS });
    expect(agent.observe()).toEqual({ scene: { id: "cell", name: "The cell" }, things: [{ id: "straw", name: "straw", kind: "thing", verbs: ["use", "look"] }, { id: "door", name: "Door", kind: "thing", verbs: ["look"] }], items: [], exits: [], inventory: [], conversation: null });
    expect(agent.legalActions().map(({ text }) => text)).toEqual(["use: straw", "look: straw", "look: Door"]);
  });
  it("tells what happened, and nothing that is not seen", async () => {
    agent = await createAgent(cell(true), { texts: TEXTS });
    expect(await agent.act({ do: "interact", verb: "look", on: "straw" })).toMatchObject({ ok: true, value: { said: [{ text: "Something shines." }], gained: [] } });
    expect(await agent.act(use("straw"))).toMatchObject({ ok: true, value: { gained: ["key"], now: { inventory: [{ id: "key", name: "Key" }] } } });
    // The key can be tried on everything, also where it is no use.
    expect(agent.legalActions().filter(({ action }) => "item" in action).map(({ text }) => text)).toEqual(["use Key on straw", "use Key on Door", "use Key on drain"]);
    expect(agent.observe().flags).toBeUndefined();
    expect(await agent.act(use("straw", "key"))).toMatchObject({ ok: true, value: { nothing: true, lost: [] } });
  });
  it("an order that cannot be done says what can", async () => {
    agent = await createAgent(cell());
    expect(await agent.act(use("window"))).toMatchObject({ ok: false, error: { code: "not-now", hint: expect.stringContaining("straw") } });
    expect(await agent.act({ do: "fly" } as unknown as AgentAction)).toMatchObject({ ok: false, error: { code: "no-such-action" } });
  });
  it("in a conversation there are only answers", async () => {
    agent = await createAgent(cell(), { texts: TEXTS, initialSceneId: "yard" });
    await agent.act({ do: "interact", verb: "talk", on: "guard" });
    expect(agent.observe().conversation).toMatchObject({ line: "guard.halt", answers: [{ answer: 0 }, { answer: 1, text: "Please?" }] });
    expect(agent.legalActions().map(({ action }) => action.do)).toEqual(["choose", "choose"]);
    expect(await agent.act({ do: "choose", answer: 1 })).toMatchObject({ ok: true, value: { events: ["the-end"] } });
  });
  it("the same seed is the same game", async () => {
    const dice: GameContent = { scenes: [room("table", [thing("dice", { verbs: { use: [otherwise(act.setRandom("dice", 999))] } })])], items: [] };
    const roll = async (seed: number) => { agent?.dispose(); agent = await createAgent(dice, { seed, inside: true }); await agent.act(use("dice")); return agent.observe().flags!.dice; };
    expect(await roll(7)).toBe(await roll(7));
    expect(await roll(7)).not.toBe(await roll(8));
  });
});

describe("whether it can be finished", () => {
  const finished = ({ events }: { events: string[] }) => events.includes("the-end");
  it("finds the end by itself, and the way there can be played again", async () => {
    const found = await explore(cell(), { finished });
    expect(found).toMatchObject({ finishable: true, complete: true, deadEnds: [], broken: [], unseen: { scenes: ["attic"], items: ["spoon"] } });
    expect(found.path).toEqual([use("straw"), use("door", "key"), use("door"), { do: "interact", verb: "talk", on: "guard" }, { do: "choose", answer: 1 }]);
    agent = await createAgent(cell());
    const again = await replay(agent, found.path!);
    expect(again.ok && again.value.some(finished)).toBe(true);
  });
  it("tells where one is left without a way out", async () => {
    const found = await explore(cell(true), { finished });
    expect(found.finishable).toBe(true);
    expect(found.deadEnds.map(({ path }) => path.at(-1))).toEqual([use("drain", "key")]);
  });
  it("says that it cannot be finished only when it has seen everything", async () => {
    expect(await explore(cell(), { finished: () => false })).toMatchObject({ finishable: false, complete: true, path: null });
    expect(await explore(cell(), { finished: () => false, maxStates: 2 })).toMatchObject({ finishable: "unknown", complete: false });
  });
});
