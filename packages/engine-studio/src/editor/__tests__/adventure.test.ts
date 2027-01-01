import { beforeEach, describe, expect, it } from "vitest";
import { sceneAuthoring, validateContent, type Condition, type GameScene } from "@pointclick-engine/engine-core";
import { createPlaythrough } from "@pointclick-engine/engine-core/testing";
import { withWork } from "@pointclick-engine/engine-core/advanced";
import { done, type Result } from "../../result";
import { createStage, type Stage } from "../../stage/stage";
import { adventureCommands, kitOf, missingTexts, type AdventureDesk } from "../adventureCommands";
import { runCommand } from "../command";
import { contentOf, issuesOf, readAt, type ContentTree } from "../content";
import { movedBy, outlined, thingsOf, under } from "../room";
import { conditionOf, slotsOf, testsOf } from "../story";
import { getWorkView, resetWorkView, setWorkView } from "../view";

const at = sceneAuthoring({ camera: { position: [0, 5.4, 25], tilt: -0.24, viewHeight: 19.28, frame: [320, 180] } });
const HALL = { id: "hall", label: "room.hall", background: "/hall.png", pixelArt: { frame: [320, 180], scale: [1, 1] }, playerSpawn: at.standAt(160, 150), ground: at.groundWalk([[10, 120], [310, 120], [310, 175], [10, 175]]), walls: [], hotspots: [{ id: "door", label: "name.door", ...at.boxOver(100, 40, 140, 120, 122), approach: at.standAt(120, 130), verbs: { look: [{ do: [{ say: "door.look" }] }] } }], lighting: { ambient: { color: "#203040", intensity: 0.4 }, lights: [{ id: "bulb", kind: "point", position: at.lightAt(200, 30, 140), color: "#ffaa00", intensity: 1, radius: 5 }] } };
const WRITTEN = { scenes: { hall: HALL }, items: {}, dialogues: {}, texts: { es: { "room.hall": "Vestíbulo", "name.door": "Puerta", "door.look": "Una puerta." }, en: { "room.hall": "Hall", "name.door": "Door", "door.look": "A door." } } } as unknown as ContentTree;
let stage: Stage, desk: Omit<AdventureDesk, "addThing">;
beforeEach(() => {
  resetWorkView();
  stage = createStage({ content: { written: () => WRITTEN, show: () => {} }, scene: () => ({ id: "hall", scene: HALL as unknown as GameScene }), sceneById: () => HALL as unknown as GameScene, onScene: () => () => {}, pose: () => {} }, { open: async () => ({ name: "", kind: "model", clips: [] }), draw: async () => [], colours: async () => [], files: () => [], read: async () => new Uint8Array(), close: () => {} });
  desk = { t: (word) => word, stage, sceneId: "hall", locale: "es", get view() { return getWorkView(); }, setView: setWorkView, written: WRITTEN, bring: async (_, url) => done(url ?? "/picked.png"), showPanel: () => {} };
});
const give = (id: string, args?: Record<string, unknown>) => runCommand(adventureCommands(desk), id, args), ok = async <T = { id: string; path: string }>(id: string, args?: Record<string, unknown>) => { const made = (await give(id, args)) as Result<T>; if (!made.ok) throw new Error(`${id}: ${made.error.message}`); return made.value; };
const spot = async (id: string) => (await ok<{ things: { id: string; at: number[]; box: number[]; points?: number[][] }[] }>("things.list")).things.find((one) => one.id === id)!;

describe("what a room has, in its pixels", () => {
  it("is where it was written, and goes where it is taken", async () => {
    expect((await spot("door")).box).toEqual([100, 40, 40, 80]); expect((await spot("spawn")).at).toEqual([160, 150]); expect((await spot("bulb")).at).toEqual([200, 30]);
    for (const id of ["door", "spawn", "bulb"]) { const before = (await spot(id)).at; await ok("things.move", { id, dx: 30, dy: -10 }); const after = (await spot(id)).at; expect(Math.abs(after[0]! - before[0]! - 30)).toBeLessThan(2); expect(Math.abs(after[1]! - before[1]! + 10)).toBeLessThan(2); }
    await stage.undo(); await stage.undo(); await stage.undo(); expect(stage.getState().edits).toEqual({});
  });
  it("is made as big as it is asked", async () => { await ok("things.size", { id: "door", box: [60, 50, 80, 60] }); expect((await spot("door")).box.map((n, i) => Math.abs(n - [60, 50, 80, 60][i]!) < 2)).toEqual([true, true, true, true]); expect((await give("things.size", { id: "floor", box: [0, 0, 9, 9] })).ok).toBe(false); });
  it("its floor has the corners that are drawn, and there is ground under them", async () => {
    await ok("room.floor", { points: [[20, 90], [300, 90], [300, 170], [20, 170]] }); expect((await spot("floor")).points).toEqual([[20, 90], [300, 90], [300, 170], [20, 170]]); const tree = stage.content()!, kit = kitOf(tree, "hall"), floor = thingsOf(tree, "hall", kit).find(({ kind }) => kind === "floor")!;
    stage.editAll(outlined(tree, "hall", floor, [[20, 80], ...floor.outline!.slice(1)], kit)); const { minZ, walkable } = readAt(stage.content(), "scenes/hall/ground") as GameScene["ground"]; expect(Math.min(...walkable!.outline.map(([, z]) => z))).toBeGreaterThan(minZ);
  });
  it("the smallest thing under the mouse is the one that is taken", () => { const things = thingsOf(WRITTEN, "hall", at); expect(under(things, [120, 80], [320, 180]).map(({ id }) => id)).toEqual(["door"]); expect(under(things, [200, 31], [320, 180])[0]!.id).toBe("bulb"); expect(under(things, [30, 150], [320, 180])[0]!.id).toBe("floor"); expect(under(things, [30, 10], [320, 180])).toEqual([]); });
  it("a drag is a single thing to undo", () => { const [door] = thingsOf(WRITTEN, "hall", at); for (let i = 1; i < 9; i++) stage.editAll(movedBy(WRITTEN, "hall", door!, i, 0, at), "drag 1"); void stage.undo(); expect(stage.getState().edits).toEqual({}); });
});

describe("a whole adventure, made by orders", () => {
  it("can be played to its end", async () => {
    await ok("room.new", { name: "Jardín", id: "garden" }); const key = await ok("items.new", { name: "Llave", id: "key" }); expect(key.path).toBe("items/key");
    const box = await ok("things.add.hotspots", { name: "Caja", at: [60, 110] }), guard = await ok("things.add.npcs", { name: "Guarda", id: "guard", at: [240, 150] }); expect(box.path).toBe("scenes/hall/hotspots/caja");
    await ok("story.write", { path: box.path, slot: "verbs/use", branches: [{ when: { not: { flag: "box.open" } }, do: [{ setFlag: "box.open" }, { giveItem: "key" }, { say: "box.found" }] }, { do: [{ say: "box.empty" }] }], texts: { "box.found": "¡Una llave!", "box.empty": "Vacía." } });
    await ok("story.write", { path: "scenes/hall/hotspots/door", slot: "withItem/use/key", branches: [{ do: [{ changeScene: "garden" }] }] });
    const talk = await ok("dialogue.new", { who: "guard", text: "¿Quién va?" }), line = await ok("dialogue.line", { id: talk.id, text: "Yo." }); await ok("dialogue.answer", { id: talk.id, node: line.id, text: "Adiós." }); await ok("dialogue.answer", { id: talk.id, node: line.id, text: "¿Y la llave?" }); const more = await ok("dialogue.line", { id: talk.id, after: line.id, choice: 1, text: "En la caja." }); expect(readAt(stage.content(), `dialogues/${talk.id}/nodes/${more.id}`)).toMatchObject({ speaker: "guard" });
    expect(readAt(stage.content(), "texts/en/box.found")).toBe("¡Una llave!"); expect(guard.id).toBe("guard");
    // Through the file that the game reads, as whoever plays gets it.
    const content = withWork(contentOf(WRITTEN), { version: 1, changes: stage.getState().edits, sprites: {} }); expect(validateContent(content).filter(({ severity }) => severity === "error")).toEqual([]);
    const game = createPlaythrough(content, { initialSceneId: "hall" }); try { await game.use("caja"); expect(game.state().inventory).toEqual(["key"]); await game.talk("guard"); expect(game.state().dialogueActive).toBe(true); await game.choose(0); await game.useItemOn("key", "door"); expect(game.state().sceneId).toBe("garden"); } finally { game.dispose(); }
  });
  it("what is new is taken away whole, and what was written waits", async () => {
    await ok("room.new", { id: "garden", go: false }); await ok("things.add.transitions", { to: "garden", id: "way" }); expect((await give("room.remove", { room: "garden" })).ok).toBe(false); await ok("things.remove", { id: "way" }); await ok("room.remove", { room: "garden" }); expect(Object.keys(stage.content()!.scenes)).toEqual(["hall"]); expect(Object.keys(stage.getState().edits).filter((path) => !path.startsWith("texts/") && !path.endsWith("transitions"))).toEqual([]);
    await ok("things.remove", { id: "door" }); expect(stage.getState().edits).toMatchObject({ "scenes/hall/hotspots/door/$hidden": true }); expect((await give("room.remove")).ok).toBe(false);
  });
  it("things without a name go by their place", async () => { const wall = await ok("things.add.walls", { at: [50, 150] }); await ok("things.duplicate", { id: wall.path }); expect((readAt(stage.content(), "scenes/hall/walls") as unknown[]).length).toBe(2); await ok("things.move", { id: "scenes/hall/walls/1", dx: 40 }); await ok("things.remove", { id: "scenes/hall/walls/0" }); expect((readAt(stage.content(), "scenes/hall/walls") as unknown[]).length).toBe(1); await ok("items.new", { id: "cup" }); await ok("things.add.initialItems", { item: "cup", at: [90, 150] }); expect(await ok("things.move", { id: "scenes/hall/initialItems/0", at: [120, 160] })).toBeUndefined(); expect((await spot("0")).at).toEqual([120, 160]); });
  it("a line is cut, and the rest are joined", async () => { const { id } = await ok("dialogue.new", { id: "chat", text: "Uno" }); const two = await ok("dialogue.line", { id, text: "Dos" }); await ok("dialogue.line", { id, text: "Tres" }); await ok("dialogue.cut", { id, node: two.id }); expect(readAt(stage.content(), "dialogues/chat/nodes")).toMatchObject([{ id: "1", next: "3" }, { id: "3" }]); await ok("dialogue.cut", { id, node: "1" }); expect(readAt(stage.content(), "dialogues/chat/start")).toBe("3"); expect((await give("dialogue.cut", { id, node: "3" })).ok).toBe(false); });
  it("says what is wrong", async () => { await ok("story.write", { path: "scenes/hall/hotspots/door", slot: "verbs/use", branches: [{ when: { flag: "never" }, do: [{ say: "nobody.wrote.this" }] }] }); const issues = [...issuesOf(WRITTEN, stage.getState().edits), ...missingTexts(stage.content()!)].map(({ code }) => code); expect(issues).toContain("flag-never-set"); expect(issues).toContain("missing-text"); expect((await give("things.add.transitions", { to: "nowhere" })).ok).toBe(false); expect((await give("things.move", { id: "ghost", dx: 1 })).ok).toBe(false); });
});

it("a condition is a list of things, and comes back the same", () => {
  for (const when of [undefined, { flag: "a" }, { not: { hasItem: "key" } }, { all: [{ flag: "a", equals: 3 }, { visited: "hall" }] }, { any: [{ flag: "a" }, { not: { flag: "b" } }] }] as (Condition | undefined)[]) expect(conditionOf(testsOf(when)!)).toEqual(when);
  expect(testsOf({ flag: "a", gte: 3 })).toBeNull(); expect(testsOf({ all: [{ any: [{ flag: "a" }] }] })).toBeNull(); expect(slotsOf(WRITTEN, "scenes/hall/hotspots/door").map(({ id, branches }) => [id, branches.length])).toEqual([["verbs/talk", 0], ["verbs/use", 0], ["verbs/look", 1]]);
});
