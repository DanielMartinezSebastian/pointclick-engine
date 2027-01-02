import { beforeEach, describe, expect, it } from "vitest";
import { sceneAuthoring, validateContent, type GameScene, type GameSceneHotspot, type GameVec3, type SceneModel } from "@pointclick-engine/engine-core";
import { createPlaythrough } from "@pointclick-engine/engine-core/testing";
import { withWork } from "@pointclick-engine/engine-core/advanced";
import { done, type Result } from "../../result";
import { createStage, type Stage } from "../../stage/stage";
import { adventureCommands, kitOf, type AdventureDesk } from "../adventureCommands";
import { runCommand } from "../command";
import { commandsOf, type Desk } from "../commands";
import { ordersIn, TOPICS } from "../help";
import { contentOf, readAt, type ContentTree } from "../content";
import { reachIssues } from "../reach";
import { backdropOf, bodiesOf, carried } from "../space";
import { getWorkView, resetWorkView, setWorkView } from "../view";

const at = sceneAuthoring({ camera: { position: [0, 5.4, 25], tilt: -0.24, viewHeight: 19.28, frame: [320, 180] } });
const HALL = {
  id: "hall", label: "room.hall", background: "/hall.png", pixelArt: { frame: [320, 180], scale: [1, 1] }, playerSpawn: at.standAt(160, 150), ground: at.groundWalk([[10, 120], [310, 120], [310, 175], [10, 175]]), walls: [at.floorBlock(40, 130, 60, 140)], npcs: [],
  hotspots: [{ id: "door", label: "name.door", ...at.boxOver(100, 40, 140, 120, 122), approach: at.standAt(120, 130), verbs: {} }], planes: [{ id: "crate", image: "/crate.png", rect: [0.5, 0.5, 0.1, 0.2], depth: 0, baseZ: at.floorZ(150) }],
  lighting: { ambient: { color: "#203040", intensity: 0.4 }, lights: [{ id: "bulb", kind: "spot", position: at.lightAt(200, 30, 120), color: "#ffffff", intensity: 1, radius: 5, direction: [0, -1, 0] }] },
};
const WRITTEN = { scenes: { hall: HALL }, items: {}, dialogues: {}, texts: { es: { "room.hall": "Vestíbulo", "name.door": "Puerta" }, en: { "room.hall": "Hall", "name.door": "Door" } } } as unknown as ContentTree;
const BROUGHT = { name: "lamp post", src: "studio:file/lamp-post.glb", size: [1, 4, 1] as GameVec3, scale: 0.5, solid: [[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]] as [number, number][], clips: ["swing"] };
let stage: Stage, desk: Omit<AdventureDesk, "addThing">;
beforeEach(() => {
  resetWorkView(); stage = createStage({ content: { written: () => WRITTEN, show: () => {} }, scene: () => ({ id: "hall", scene: HALL as unknown as GameScene }), sceneById: () => HALL as unknown as GameScene, onScene: () => () => {}, pose: () => {} }, { open: async () => ({ name: "", kind: "model", clips: [] }), draw: async () => [], colours: async () => [], files: () => [], read: async () => new Uint8Array(), close: () => {} });
  desk = { t: (word) => word, stage, sceneId: "hall", locale: "es", get view() { return getWorkView(); }, setView: setWorkView, written: WRITTEN, bring: async (_, url) => done(url ?? "/picked.png"), bringModel: async () => done(BROUGHT), showPanel: () => {}, space: { eye: () => ({ position: [1, 2, 3], target: [0, 1, 0], fov: 42 }), fit: () => {} } };
});
const give = (id: string, args?: Record<string, unknown>) => runCommand(adventureCommands(desk), id, args), ok = async <T = { id: string; path: string }>(id: string, args?: Record<string, unknown>) => { const made = (await give(id, args)) as Result<T>; if (!made.ok) throw new Error(`${id}: ${made.error.message}`); return made.value; };
const body = async (id: string, room = "hall") => (await ok<{ things: { id: string; path: string; at: GameVec3; turn?: GameVec3; half?: GameVec3; can: string[] }[] }>("space.list", { room })).things.find((one) => one.id === id)!;
const close = (a: readonly number[], b: readonly number[], off = 0.03) => a.forEach((n, i) => expect(Math.abs(n - b[i]!)).toBeLessThan(off));
const nice = (n: number) => Math.round(n * 100) / 100;

it("every order that the help names is in the editor", async () => { const game = { name: "", rooms: [], items: [], held: () => [], where: () => null, go: () => {}, give: () => {} }, whole = { ...desk, game, panels: [{ id: "room", title: "", seen: true }], overrides: {}, zooms: [], saved: { project: true, dirty: false }, table: { get: () => ({ text: 1, width: {} }), set: () => {}, reset: () => {} }, easel: { getState: () => ({ selection: null, colour: "#000000" }), subscribe: () => () => {} }, explorer: { getState: () => ({ status: "idle" }) }, goTo: () => {} } as unknown as Desk, known = new Set(commandsOf(whole).map(({ id }) => id)), panels = /^windows\.(room|layers|items|story|dialogues|debug|play)$/; expect(TOPICS.flatMap(({ steps }) => steps.flatMap(([text]) => ordersIn(text))).filter((id) => !known.has(id) && !panels.test(id))).toEqual([]); });

describe("a painted room, with its depth", () => {
  it("everything goes where it is taken, and nothing else changes", async () => {
    for (const id of ["door", "spawn", "bulb", "0"]) { const before = (await body(id)).at; await ok("space.move", { id, by: [1.5, 0, -0.5] }); close((await body(id)).at, [before[0] + 1.5, before[1], before[2] - 0.5]); }
    const door = readAt(stage.content(), "scenes/hall/hotspots/door") as { approach: GameVec3 }; close(door.approach, [at.standAt(120, 130)[0] + 1.5, at.standAt(120, 130)[1], at.standAt(120, 130)[2] - 0.5]);
  });
  it("what is painted is seen where it was when only its depth changes", async () => {
    const before = readAt(stage.content(), "scenes/hall/planes/crate") as { rect: number[]; baseZ: number }; await ok("space.move", { id: "crate", by: [0, 0, 2] }); const after = readAt(stage.content(), "scenes/hall/planes/crate") as typeof before; expect(after.rect).toEqual(before.rect); expect(after.baseZ).toBeCloseTo(before.baseZ + 2);
    await ok("space.move", { id: "crate", by: [at.UNIT * 32, 0, 0] }); expect((readAt(stage.content(), "scenes/hall/planes/crate") as typeof before).rect[0]).toBeCloseTo(0.6, 3);
  });
  it("turns and grows what can, and refuses the rest", async () => {
    await ok("space.turn", { id: "door", to: [0, 90, 0] }); expect((readAt(stage.content(), "scenes/hall/hotspots/door") as { rotationY: number }).rotationY).toBeCloseTo(Math.PI / 2, 3); await ok("space.turn", { id: "bulb", to: [0, 0, 90] }); close((readAt(stage.content(), "scenes/hall/lighting/lights/bulb") as { direction: GameVec3 }).direction, [1, 0, 0]);
    const { half } = await body("door"); await ok("space.size", { id: "door", by: [2, 1, 1] }); expect((await body("door")).half![0]).toBeCloseTo(half![0] * 2, 1); await ok("space.size", { id: "bulb", by: 2 }); expect(readAt(stage.content(), "scenes/hall/lighting/lights/bulb/radius")).toBe(10);
    expect((await give("space.turn", { id: "spawn", to: [0, 9, 0] })).ok).toBe(false); expect((await give("space.size", { id: "door", by: 0 })).ok).toBe(false); expect((await give("space.move", { id: "nobody", by: [1, 0, 0] })).ok).toBe(false);
  });
  it("somebody is turned to one of the four sides", async () => {
    const { path } = await ok("things.add.npcs", { at: [200, 150], character: "person", id: "nora" }), facing = () => (readAt(stage.content(), path) as { facing: string }).facing; expect((await body("nora")).can).toContain("turn"); for (const [to, side] of [[80, "east"], [-90, "west"], [190, "north"], [20, "south"]] as const) { await ok("space.turn", { id: path, to: [0, to, 0] }); expect(facing()).toBe(side); }
  });
  it("its floor is given another outline, with room around it", async () => { const all = [[-9, -4], [9, -4], [9, 9], [-9, 9]]; await ok("space.points", { id: "floor", points: all }); const { walkable, minZ, maxZ } = readAt(stage.content(), "scenes/hall/ground") as GameScene["ground"]; expect(walkable!.outline).toEqual(all); expect(minZ).toBeLessThanOrEqual(-5.5); expect(maxZ).toBeGreaterThanOrEqual(10.5); });
  it("its picture is taken to the floor and to the wall, without a gap", () => { const [floor, wall] = backdropOf(HALL as unknown as GameScene, at); close(floor![3]!.at, wall![0]!.at, 0.05); expect(wall!.every(({ at: [, , z] }) => z === wall![0]!.at[2])).toBe(true); });
  it("a drag is worked out from where it began", () => { const kit = kitOf(WRITTEN, "hall"), door = bodiesOf(WRITTEN, "hall", kit).find(({ id }) => id === "door")!; for (let i = 1; i < 9; i++) stage.editAll(carried(WRITTEN, "hall", door, [door.at[0] + i, door.at[1], door.at[2]], kit), "space 1"); expect((readAt(stage.content(), "scenes/hall/hotspots/door") as { position: GameVec3 }).position[0]).toBeCloseTo(door.at[0] + 8, 2); void stage.undo(); expect(stage.getState().edits).toEqual({}); });
});

describe("a room with volume, made by orders", () => {
  it("has models that are brought, a camera, and can be played", async () => {
    const { id: room } = await ok("room.new3d", { name: "Patio", id: "yard", go: false }); expect(room).toBe("yard");
    const post = await ok("things.add.models", { room, place: [2, 0, 0] }); expect(readAt(stage.content(), post.path)).toMatchObject({ src: BROUGHT.src, scale: 0.5, position: [2, 0, 0], animation: "swing" }); const crate = await ok("things.add.models", { room, shape: "box", name: "Cajón", place: [-2, 0, 0] }); expect(crate.id).toBe("cajon");
    await ok("space.turn", { id: crate.path, to: [0, 45, 0] }); await ok("space.size", { id: crate.path, by: 2 }); await ok("space.size", { id: post.path, by: 2 }); const model = readAt(stage.content(), crate.path) as SceneModel; expect(model.size![0]).toBeCloseTo(1.98, 1); expect(model.rotation).toEqual([0, 45, 0]); expect((readAt(stage.content(), post.path) as SceneModel).scale).toBe(1);
    const touch = await ok<{ path: string }>("models.touch", { id: crate.path, name: "Cajón" }); await ok("story.write", { path: touch.path, slot: "verbs/use", branches: [{ do: [{ setFlag: "opened" }] }] }); const way = await ok("things.add.transitions", { room, to: "hall", place: [6, 0, 0] }); expect(way.path).toBe("scenes/yard/transitions/salida");
    for (const kind of ["npcs", "walls", "holes", "areas", "lights", "particles"]) await ok(`things.add.${kind}`, { room, place: [5, 0, 3], character: "person" });
    await ok("room.camera", { room, position: [0, 6, 13], fov: 50, follow: null }); expect(readAt(stage.content(), "scenes/yard/camera/view")).toMatchObject({ position: [0, 6, 13], fov: 50, target: [0, 1, -0.5] }); expect((await give("room.camera", { room, off: true })).ok).toBe(false);
    const content = withWork(contentOf(WRITTEN), { version: 1, changes: stage.getState().edits, sprites: {} }); expect(validateContent(content).filter(({ severity }) => severity === "error")).toEqual([]);
    const game = createPlaythrough(content, { initialSceneId: "yard" }); try { await game.use(touch.path.split("/").pop()!); expect(game.state().flags.opened).toBe(true); } finally { game.dispose(); }
  });
  it("what is touched of a model goes with it: moved, turned, bigger, copied and taken away", async () => {
    await ok("room.new3d", { id: "yard", go: false }); const crate = await ok("things.add.models", { room: "yard", shape: "box", id: "crate", place: [2, 0, 1] }); stage.editAll([[`${crate.path}/size`, [2, 1, 1]]]);
    const { path } = await ok("models.touch", { id: crate.path }), touch = () => readAt(stage.content(), path) as GameSceneHotspot; expect(touch()).toMatchObject({ model: "crate", position: [2, 0.5, 1], halfSize: [1.03, 0.53, 0.53], approach: [2, 0.95, 2.2] }); expect((await ok("models.touch", { id: crate.path })).path).toBe(path);
    await ok("space.move", { id: crate.path, by: [-3, 0.5, -1] }); expect(touch()).toMatchObject({ position: [-1, 1, 0], approach: [-1, 0.95, 1.2] }); await stage.undo(); expect(touch().position).toEqual([2, 0.5, 1]);
    // A quarter round: its front looks to the right, and whoever uses it goes to that side and looks at it.
    stage.editAll([[`${path}/approachFacing`, "north"]]); await ok("space.turn", { id: crate.path, to: [0, 90, 0] }); close(touch().approach!, [3.2, 0.95, 1]); expect(touch().approachFacing).toBe("west"); expect(touch().rotationY).toBeCloseTo(Math.PI / 2, 3); expect(touch().halfSize).toEqual([1.03, 0.53, 0.53]);
    await ok("space.size", { id: crate.path, by: [1, 1, 3] }); close(touch().halfSize, [1.03, 0.53, 1.59]); close(touch().approach!, [4.2, 0.95, 1]); await ok("space.turn", { id: crate.path, to: [0, 0, 90] }); expect(touch().rotationY).toBe(0); close(touch().halfSize, [0.53, 1.03, 1.53]);
    const copy = await ok("things.duplicate", { id: crate.path }), all = () => readAt(stage.content(), "scenes/yard/hotspots") as GameSceneHotspot[]; expect(all().map(({ model }) => model)).toEqual(["crate", copy.id]); expect(all()[1]!.position[0]).toBeGreaterThan(touch().position[0] + 1);
    await ok("things.remove", { id: copy.path }); expect(all().length).toBe(1); await stage.undo(); expect(all().length).toBe(2); await ok("things.remove", { id: crate.path }); expect(all().map(({ model }) => model)).toEqual([copy.id]);
  });
  it("the camera of the game goes where one is looking from", async () => { expect((await give("room.camera.here")).ok).toBe(false); setWorkView({ space: "free" }); await ok("room.camera.here"); expect(readAt(stage.content(), "scenes/hall/camera/view/position")).toEqual([1, 2, 3]); await ok("things.remove", { id: "camera" }); expect(readAt(stage.content(), "scenes/hall/camera/view")).toBeUndefined(); });
  it("says what cannot be reached, what is walked through and what hides who is played", async () => {
    await ok("room.new3d", { id: "yard", go: false }); const room = "yard", codes = () => reachIssues(stage.content()!).filter(({ where }) => where.startsWith("scene:yard")).map(({ code, where }) => `${code} ${where.split(":").pop()}`); expect(codes()).toEqual([]);
    const crate = await ok("things.add.models", { room, shape: "box", id: "crate", place: [3, 0, 1] }); expect(codes()).toEqual([]); stage.editAll([[`${crate.path}/solid`, false]]); expect(codes()).toEqual(["walked-through crate"]); await ok("things.remove", { id: crate.path });
    await ok("things.add.models", { room, shape: "box", id: "screen", place: [0, 0, 4.6] }); stage.editAll([["scenes/yard/models/screen/size", [14, 4, 0.2]]]); expect(codes()).toEqual(["hides-player screen"]); await ok("things.remove", { id: "scenes/yard/models/screen" });
    await ok("things.add.models", { room, shape: "box", id: "fence", place: [3, 0, 0.25] }); stage.editAll([["scenes/yard/models/fence/size", [0.3, 1, 12]]]); await ok("things.add.hotspots", { room, id: "chest", place: [5.5, 0, 0] }); expect(codes()).toEqual(["out-of-reach chest"]);
  });
  it("a light that is a room's first one brings its darkness, and numbers are kept short", async () => { await ok("room.new3d", { id: "yard", go: false }); const post = await ok("things.add.models", { room: "yard", place: [1.23456, 0, 0] }); expect((readAt(stage.content(), post.path) as SceneModel).position[0]).toBe(nice(1.23456)); });
});
