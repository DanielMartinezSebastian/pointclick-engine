import { beforeEach, expect, it } from "vitest";
import { sceneAuthoring, validateContent, type GameCharacter, type GameScene, type GameSceneNpc } from "@pointclick-engine/engine-core";
import { withWork } from "@pointclick-engine/engine-core/advanced";
import { done, type Result } from "../../result";
import { createStage, type Stage } from "../../stage/stage";
import { adventureCommands, type AdventureDesk } from "../adventureCommands";
import { clipsFor, gesturesOf, type Brought } from "../cast";
import { runCommand } from "../command";
import { contentOf, readAt, type ContentTree } from "../content";
import { getWorkView, resetWorkView, setWorkView } from "../view";

const at = sceneAuthoring({ camera: { position: [0, 5.4, 25], tilt: -0.24, viewHeight: 19.28, frame: [320, 180] } });
const HALL = { id: "hall", label: "room.hall", background: "/hall.png", playerSpawn: at.standAt(160, 150), ground: at.groundWalk([[10, 120], [310, 120], [310, 175], [10, 175]]), walls: [], models: [{ id: "robot", src: "/robot.glb", position: [3, 0, 1], rotation: [0, 180, 0], size: [1, 2, 1], solid: true }] };
const WRITTEN = { scenes: { hall: HALL }, items: {}, dialogues: {}, characters: {}, texts: { es: { "room.hall": "Vestíbulo" }, en: { "room.hall": "Hall" } } } as unknown as ContentTree;
const ROBOT: Brought = { name: "Robot Expressive", src: "studio:file/robot.glb", clips: [{ name: "Robot_Idle", seconds: 2 }, { name: "Robot_Walking", seconds: 1 }, { name: "Robot_WalkJump", seconds: 1 }, { name: "Robot_Wave", seconds: 1.5 }], pace: 0.8, turn: 90 };
let stage: Stage, desk: Omit<AdventureDesk, "addThing">, brought: Brought, asked: unknown[];
beforeEach(() => {
  resetWorkView(); brought = ROBOT; asked = []; stage = createStage({ content: { written: () => WRITTEN, show: () => {} }, scene: () => ({ id: "hall", scene: HALL as unknown as GameScene }), sceneById: () => HALL as unknown as GameScene, onScene: () => () => {}, pose: () => {} }, { open: async () => ({ name: "", kind: "model", clips: [] }), draw: async () => [], colours: async () => [], files: () => [], read: async () => new Uint8Array(), close: () => {} });
  desk = { t: (word) => word, stage, sceneId: "hall", locale: "es", get view() { return getWorkView(); }, setView: setWorkView, written: WRITTEN, bring: async () => null, bringCharacter: async (...args) => { asked.push(args); return done(brought); }, showPanel: () => {} };
});
const give = (id: string, args?: Record<string, unknown>) => runCommand(adventureCommands(desk), id, args), ok = async <T = { id: string; path: string }>(id: string, args?: Record<string, unknown>) => { const made = (await give(id, args)) as Result<T>; if (!made.ok) throw new Error(`${id}: ${made.error.message}`); return made.value; };
const one = (id: string) => readAt(stage.content(), `characters/${id}`) as GameCharacter;

it("knows which clip is for what by its name, whoever made it", () => {
  expect(clipsFor(ROBOT.clips.map(({ name }) => name))).toEqual({ idle: "Robot_Idle", walk: "Robot_Walking" });
  expect(clipsFor(["Survey", "Walk", "Run"])).toEqual({ idle: "Survey", walk: "Walk" });
  expect(clipsFor(["Armature|TalkingLoop", "Armature|StandingIdle|BaseLayer", "Armature|RunFast"])).toEqual({ idle: "Armature|StandingIdle|BaseLayer", walk: "Armature|RunFast", talk: "Armature|TalkingLoop" });
  expect(clipsFor(["Sidewalk", "Take 001"])).toEqual({});
});
it("somebody is brought, is played, and is put in a room, as one thing to undo", async () => {
  const made = await ok("characters.new", { name: "Lata", lead: true, room: "hall" }); expect(made.id).toBe("lata");
  expect(one("lata")).toEqual({ id: "lata", src: ROBOT.src, clips: { idle: "Robot_Idle", walk: "Robot_Walking" }, turn: 90, pace: 0.8, actions: {}, lead: true });
  const [npc] = readAt(stage.content(), "scenes/hall/npcs") as GameSceneNpc[]; expect(npc).toMatchObject({ characterId: "lata", id: "lata" }); expect(readAt(stage.content(), `texts/es/${npc!.name}`)).toBe("Lata");
  const content = withWork(contentOf(WRITTEN), { version: 1, changes: stage.getState().edits, sprites: {} }); expect(content.characters).toEqual([one("lata")]); expect(validateContent(content).filter(({ severity }) => severity === "error")).toEqual([]);
  await stage.undo(); expect(stage.getState().edits).toEqual({});
});
it("the first light of a painted room makes it a little dark", async () => { await ok("things.add.lights", { at: [60, 60] }); expect(readAt(stage.content(), "scenes/hall/lighting")).toMatchObject({ ambient: { intensity: 0.6 }, lights: [{ id: "luz" }], particles: [] }); await ok("things.add.particles", { at: [60, 60] }); expect((readAt(stage.content(), "scenes/hall/lighting/particles") as unknown[]).length).toBe(1); });
it("only one is played", async () => {
  await ok("characters.new", { id: "a", lead: true }); await ok("characters.new", { id: "b" }); await ok("characters.lead", { id: "b" }); expect([one("a").lead, one("b").lead]).toEqual([false, true]); await ok("characters.lead", { id: "b", on: false }); expect(one("b").lead).toBe(false);
});
it("what each movement is for is changed, and more of them come from other files", async () => {
  await ok("characters.new", { id: "a" }); await ok("characters.clip", { id: "a", moment: "idle", clip: "Robot_Wave" }); await ok("characters.clip", { id: "a", moment: "talk", clip: "Robot_Wave" }); await ok("characters.clip", { id: "a", moment: "talk", clip: null }); expect(one("a").clips).toEqual({ walk: "Robot_Walking", idle: "Robot_Wave" });
  expect(await ok("characters.gesture", { id: "a", clip: "Robot_Wave", seconds: 1.5 })).toEqual({ name: "robot-wave" }); brought = { ...ROBOT, src: "studio:file/robot-2.glb", clips: [...ROBOT.clips, { name: "Talking", seconds: 3 }] }; await ok("characters.more", { id: "a" }); expect(asked.at(-1)).toEqual([undefined, ROBOT.src]);
  expect(one("a")).toMatchObject({ src: "studio:file/robot-2.glb", clips: { walk: "Robot_Walking", idle: "Robot_Wave", talk: "Talking" }, actions: { "robot-wave": { clip: "Robot_Wave", seconds: 1.5 } } });
  await ok("characters.place", { id: "a" }); expect(gesturesOf(stage.content()!, "a")).toEqual(["robot-wave"]); expect(gesturesOf(stage.content()!, "player")).toEqual([]); await ok("characters.gesture", { id: "a", name: "robot-wave", remove: true }); expect(one("a").actions).toEqual({});
});
it("what happened when a model was touched happens with who it becomes", async () => {
  const touch = await ok("models.touch", { id: "scenes/hall/models/robot", name: "Chatarra" }); await ok("story.write", { path: touch.path, slot: "verbs/look", branches: [{ do: [{ setFlag: "seen" }] }] }); const { path } = await ok("models.person", { id: "scenes/hall/models/robot" }), npc = readAt(stage.content(), path) as GameSceneNpc;
  expect(npc.verbs).toEqual({ look: [{ do: [{ setFlag: "seen" }] }] }); expect(readAt(stage.content(), `texts/es/${npc.name}`)).toBe("Chatarra"); expect(readAt(stage.content(), "scenes/hall/hotspots")).toEqual([]);
});
it("a model of a room becomes somebody, where it was and looking the same way", async () => {
  const { path } = await ok("models.person", { id: "scenes/hall/models/robot" }); expect(asked).toEqual([["/robot.glb"]]);
  // It was turned half round, and its face is a quarter to one side.
  expect(readAt(stage.content(), path)).toMatchObject({ characterId: "robot", position: [3, 0.95, 1], facing: "east" }); expect((readAt(stage.content(), "scenes/hall/models") as unknown[]).length).toBe(0);
  const gone = await give("characters.remove", { id: "robot" }); expect(!gone.ok && gone.error.code).toBe("in-use"); await ok("things.remove", { id: path }); await ok("characters.remove", { id: "robot" }); expect(one("robot")).toBeUndefined();
});
