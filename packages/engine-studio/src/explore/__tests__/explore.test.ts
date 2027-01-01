import { expect, it, vi } from "vitest";
import { act, cond, otherwise, type GameContent, type GameSceneHotspot } from "@pointclick-engine/engine-core";
import type { ContentTree } from "../../editor/content";
import { askedFor, callsOf, endFor, endsOf, guessedEnd } from "../../editor/exploreCommands";
import { createExplorer } from "../explorer";
import { look, type Asked } from "../look";
import type { Told } from "../worker";

const thing = (id: string, more: Partial<GameSceneHotspot>): GameSceneHotspot => ({ id, label: `name.${id}`, position: [0, 0, 0], halfSize: [1, 1, 1], ...more }), room = (id: string, hotspots: GameSceneHotspot[]) => ({ id, label: `room.${id}`, background: "/a.png", playerSpawn: [0, 0.95, 0], ground: { minX: -5, maxX: 5, minZ: -5, maxZ: 5, y: -0.2 }, walls: [], hotspots });
const KEY = { id: "key", name: "name.key", spriteUrl: "/key.png", interactionRules: {}, defaultRule: { outcome: "return" } };
/** A key under a mat, a drain where it can be lost, and a door. */
const tree = (drain = false): ContentTree => ({
  scenes: { cell: room("cell", [thing("mat", { verbs: { use: [{ when: cond.not(cond.flag("looked")), do: [act.giveItem("key"), act.setFlag("looked")] }, otherwise(act.say("empty"))] } }), thing("door", { withItem: { use: { key: [otherwise(act.changeScene("yard"))] } } }), ...(drain ? [thing("drain", { withItem: { use: { key: [otherwise(act.removeItem("key"), act.call("splash"))] } } })] : [])]), yard: room("yard", [thing("gate", { verbs: { use: [otherwise(act.emit("the-end"))] } })]) },
  items: { key: KEY }, dialogues: {}, texts: { es: { "name.key": "Llave", "name.mat": "Felpudo", "name.door": "Puerta", "name.gate": "Verja", "room.cell": "Celda", "room.yard": "Patio" } },
}) as unknown as ContentTree;
const asked = (drain = false, end: string | null = "emit:the-end") => askedFor(tree(drain), end, null, "es");

it("knows what can be the end, and guesses it by its name", () => {
  expect(endsOf(tree())).toEqual({ emit: ["the-end"], flag: ["looked"], scene: ["yard"], item: ["key"] }); expect(endsOf(tree(), "yard").scene).toEqual(["cell"]); expect(callsOf(tree(true))).toEqual(["splash"]);
  expect(guessedEnd(tree())).toBe("emit:the-end"); expect(endFor(tree(), undefined)).toBe("emit:the-end"); expect(endFor(tree(), null)).toBeNull(); expect(endFor(tree(), "scene:yard")).toBe("scene:yard"); expect(endFor(tree(), "scene:gone")).toBe("emit:the-end");
});
it("tells the way there with the names of things, and each step is a moment to go to", async () => {
  const seen = vi.fn(), found = await look(asked(), seen); expect(found).toMatchObject({ finishable: true, complete: true, deadEnds: [], broken: [], unseen: { scenes: [], items: [] } }); expect(seen).toHaveBeenCalled();
  expect(found.path!.map(({ room, on, item }) => [room, on, item])).toEqual([["Celda", "Felpudo", undefined], ["Celda", "Puerta", "Llave"], ["Patio", "Verja", undefined]]); expect(found.path![1]!.after).toMatchObject({ sceneId: "yard", flags: { looked: true } });
});
it("says where one is left without a way out, though the game calls code of its own", async () => { const { finishable, deadEnds } = await look(asked(true)); expect(finishable).toBe(true); expect(deadEnds.map((way) => way.at(-1)!.action)).toEqual([{ do: "interact", verb: "use", on: "drain", item: "key" }]); });
it("walks over the floor, where something happens", async () => {
  const game = tree() as unknown as { scenes: Record<string, { ground: object }> }; game.scenes.yard!.ground = { ...game.scenes.yard!.ground, areas: [{ id: "trap", outline: [[-1, -1], [1, -1], [1, 1]], when: { flag: "looked" }, onEnter: [{ when: { not: { flag: "fallen" } }, do: [{ setFlag: "fallen" }] }] }] };
  const found = await look(askedFor(game as unknown as ContentTree, "flag:fallen", null, "es")); expect(found.path!.at(-1)).toMatchObject({ action: { do: "tread", area: "trap" }, room: "Patio", area: "trap" }); expect(found.complete).toBe(true);
});
it("any kind of end, or none", async () => {
  expect((await look(asked(false, "item:key"))).path!.length).toBe(1); expect((await look(asked(false, "scene:yard"))).path!.length).toBe(2); expect((await look(asked(false, "flag:looked"))).path!.length).toBe(1); expect(await look(asked(false, null))).toMatchObject({ finishable: null, complete: true, path: null, deadEnds: [] });
  expect((await look({ ...asked(), from: "yard" })).path!.length).toBe(1); await expect(look({ ...asked(), content: { scenes: [], items: [] } as unknown as GameContent })).rejects.toThrow();
});
it("is sent apart, one at a time, and remembers what was chosen", async () => {
  type Spoken = { postMessage: (asked: Asked) => void; terminate: () => void; onmessage: ((event: MessageEvent<Told>) => void) | null; onerror: null }; const all: (Spoken & { over: boolean })[] = [], kept = vi.fn();
  const explorer = createExplorer(() => { const one = { over: false, postMessage: () => {}, terminate() { one.over = true; }, onmessage: null, onerror: null } as Spoken & { over: boolean }; all.push(one); return one as never; }, { read: () => ({ end: "flag:x", from: null }), write: kept }), tell = (at: number, data: Told) => all[at]!.onmessage!({ data } as MessageEvent<Told>);
  expect(explorer.getState().end).toBe("flag:x"); explorer.choose({ end: null }); expect(kept).toHaveBeenCalledWith({ end: null, from: null });
  const first = explorer.search(asked(), {}), second = explorer.search(asked(), {}); expect(await first).toMatchObject({ ok: false, error: { code: "stopped" } }); expect(all[0]!.over).toBe(true); tell(1, { states: 7 }); expect(explorer.getState()).toMatchObject({ status: "searching", states: 7 });
  tell(1, { found: await look(asked()) }); expect((await second).ok).toBe(true); expect(explorer.getState()).toMatchObject({ status: "done", found: { finishable: true } }); const third = explorer.search(asked(), {}); tell(2, { wrong: "broken" }); expect(await third).toMatchObject({ ok: false }); expect(explorer.getState().status).toBe("failed");
});
