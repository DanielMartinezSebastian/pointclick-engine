import { act, cond, otherwise, type Action, type Branch, type Condition, type GameContent, type GameItemConfig, type GameSceneConfig, type GameSceneHotspot, type GameVec3, type SceneModel } from "@pointclick-engine/engine-core";
import { SIGNAL_CAMERA, type SignalRoom } from "../../app/components/signal/room";
import type { CloseUp } from "../../app/components/signal/SignalPass";
import { VERA, VESTIBULE, VESTIBULE_ROOM } from "../../lab-content/signal/scene";
import { TEXTS } from "./texts";
import { ARCHIVE_PANEL, COUNTER_HEIGHT, VERA_HEIGHT } from "../../app/components/signal/dimensions";

// Out of signal. Three rooms, three puzzles, two things to carry. The story is in `docs/design/fuera-de-senal/guion.md`, with two changes: the dials do not begin one turn away
// from the answer, and the plate of the control room gives a clue, not the steps.

export const FIRST_ROOM = "lobby", THE_END = "the-end", CLOSE = "close-up";
export type Mark = "chair" | "eye" | "door";
/** What each dial shows when it is turned, where they begin, and what the strip of the viewer says. */
const NEXT: Record<Mark, Mark> = { chair: "eye", eye: "door", door: "chair" }, BEGIN: readonly Mark[] = ["eye", "chair", "chair"];
export const STRIP: readonly Mark[] = ["chair", "eye", "door"];
export const dialFlag = (i: number) => `dial.${i}`;

const is = (flag: string, equals?: string): Condition => cond.flag(flag, equals === undefined ? {} : { equals }), not = cond.not, when = (condition: Condition, ...script: Action[]): Branch => ({ when: condition, do: script });
const feet = (x: number, z: number): GameVec3 => [x, 0.95, z], closer = (what: string) => act.emit(CLOSE, what);
/** Once in the whole game. */
const once = (flag: string, ...script: Action[]): Branch => when(not(is(flag)), act.setFlag(flag), ...script);
const thing = (id: string, position: GameVec3, halfSize: GameVec3, approach: GameVec3, use: Branch[], more: Partial<GameSceneHotspot> = {}): GameSceneHotspot => ({ id, label: id, position, halfSize, approach, approachFacing: "north", verbs: { use }, ...more });
const door = (id: string, position: GameVec3, approach: GameVec3, use: Branch[]) => thing(id, position, [1.5, 2.6, 0.5], approach, use, { walkInto: true });
const go = (room: string, to: GameVec3) => act.changeScene(room, to, { transition: "fade", ms: 450 });
const item = (id: string): GameItemConfig => ({ id, name: id, spriteUrl: `/assets/demos/out-of-signal/${id}.svg`, interactionRules: {}, defaultRule: { outcome: "return" }, verbs: { look: [otherwise(act.say(`${id}.look`))] } });
const box = (id: string, size: GameVec3, position: GameVec3, color: `#${string}`, more: Partial<SceneModel> = {}): SceneModel => ({ id, shape: "box", size, position, color, solid: true, ...more });

/** Where one arrives, in front of the door one came through. */
const ARRIVE = { lobby: feet(11.6, -10.6), archive: feet(-8.4, -5.6), archiveBack: feet(8.2, -4.6), control: feet(-8.2, -5.6) };

// ── The lobby ──
const powered = is("emergencyOn");
const LOBBY: GameSceneConfig = {
  ...VESTIBULE, id: "lobby", label: "lobby",
  // Until the crank is turned there is only the night, and the television.
  lighting: { ...VESTIBULE.lighting!, lights: VESTIBULE.lighting!.lights!.map((light) => (/lamp/.test(light.id) ? { ...light, when: powered } : light.id === "screen" ? { ...light, when: not(is("signalStopped")) } : light)) },
  onEnter: [once("begun",
    ...BEGIN.map((mark, i) => act.setFlag(dialFlag(i), mark)), act.setFlag("routing", "return"),
    act.lockInput(true), act.lookAt("exit", { zoom: 0.68, ms: 0 }), act.wait(1500), act.lookAt("player", { zoom: 1.7, ms: 3200 }), act.say("intro.name"), act.wait(500), act.say("intro.cut"), act.wait(300),
    act.lookAt("intercom", { zoom: 2, ms: 900 }), act.say("intro.echo", "intercom"), act.lookAt("player", { zoom: 1.5, ms: 900 }), act.say("intro.nobody"), act.lookBack({ ms: 1600 }), act.lockInput(false))],
  hotspots: [
    thing("crank", [-11.9, 4, -13.6], [1, 1.5, 0.6], feet(-11.2, -12.2), [when(powered, act.say("crank.after")), otherwise(act.say("crank.before"), act.animate("player", "use", { wait: true }), act.setFlag("emergencyOn"), act.wait(700), act.say("crank.memory"))]),
    thing("key-box", [-9.2, 3.9, -13.6], [0.8, 1.1, 0.6], feet(-8.5, -12.2), [when(not(powered), act.say("box.shut")), when(is("archiveKeyTaken"), act.say("box.empty")), otherwise(act.animate("player", "take", { wait: true }), act.setFlag("archiveKeyTaken"), act.giveItem("key"), act.say("box.key"))]),
    thing("intercom", [-8.9, COUNTER_HEIGHT + 0.55, -6.3], [0.7, 0.6, 0.6], feet(-8.2, -4.4), [otherwise(act.say("intercom.static", "intercom"))], { visibleWhen: not(is("signalStopped")) }),
    thing("television", [-5.1, 6.8, -11.9], [1.9, 1.5, 0.8], feet(-1.9, -8.2), [when(is("signalStopped"), act.say("tv.off")), otherwise(act.lookAt("television", { zoom: 2, ms: 900 }), act.say("tv.lobby"))]),
    door("archive-door", [13, 2.6, -13.7], feet(12.4, -12.3), [when(is("archiveUnlocked"), go("archive", ARRIVE.archive)), when(cond.hasItem("key"), act.animate("player", "use", { wait: true }), act.removeItem("key"), act.setFlag("archiveUnlocked"), act.say("archive.open"), go("archive", ARRIVE.archive)), otherwise(act.say("archive.shut"))]),
    thing("exit", [1.5, 2.8, -13.8], [3.7, 2.8, 0.5], feet(1, -12.2), [when(is("signalStopped"), act.lockInput(true), act.say("exit.now"), act.setFlag("exitOpen"), act.lookAt("exit", { zoom: 0.68, ms: 5200, wait: false }), act.wait(700), act.walkTo(feet(0.5, -15.5), { through: true, straight: true }), act.wait(1700), act.emit(THE_END)), otherwise(act.say("exit.shut"))], { walkInto: true }),
  ],
};

// ── The archive ──
const solved = is("archiveSolved"), right = cond.all(...STRIP.map((mark, i) => is(dialFlag(i), mark)));
const ROOM_LIGHT = { ambient: { color: "#ffffff" as const, intensity: 0.02 } }, FLOOR = (walkable: [number, number][]) => ({ minX: -11, maxX: 11, minZ: -9, maxZ: 8, y: -0.2, walkSpeed: [3, 3] as [number, number], runSpeed: [7.8, 7.8] as [number, number], momentum: { start: 0.28, stop: 0.5 }, walkable: { outline: walkable, clearance: [0.5, 0.5] as [number, number] } });
const SIZE = { far: { z: -14, height: VERA_HEIGHT }, near: { z: 20, height: VERA_HEIGHT } }, INSIDE: [number, number][] = [[-10.5, -8.4], [10.5, -8.4], [10.5, 5], [-10.5, 5]];
const ARCHIVE: GameSceneConfig = {
  id: "archive", label: "archive", background: "", playerSpawn: ARRIVE.archive, ground: FLOOR(INSIDE), walls: [], depthScale: SIZE, camera: SIGNAL_CAMERA,
  models: [
    box("desk", [6.2, 1.7, 1.9], [-0.6, 0, -6.6], "#4a4a4a"), box("desk-top", [6.6, 0.2, 2.2], [-0.6, 1.7, -6.5], "#8c8c8c", { solid: false }),
    box("cans-a", [1, 0.25, 1], [-3.3, 1.9, -6.5], "#a0a0a0", { shape: "cylinder", solid: false }), box("cans-b", [0.95, 0.25, 0.95], [-3.25, 2.15, -6.5], "#777777", { shape: "cylinder", solid: false }), box("cans-c", [1, 0.25, 1], [2.1, 1.9, -6.5], "#8a8a8a", { shape: "cylinder", solid: false }),
    box("cabinet-left", [0.25, 6, 1.9], [3.95, 0, -7.9], "#555555", { solid: false }), box("cabinet-right", [0.25, 6, 1.9], [7.65, 0, -7.9], "#555555", { solid: false }), box("cabinet-back", [3.9, 6, 0.3], [5.8, 0, -8.7], "#3a3a3a", { solid: false }),
    box("cabinet-body", [3.9, 6.1, 1.9], [5.8, 0, -7.9], "#555555", { castShadow: false, color: "#111111", scale: [1, 0.01, 1] }), box("cabinet-top", [3.5, 3.5, 1.7], [5.8, 2.6, -7.9], "#505050", { solid: false }), box("cabinet-roof", [4.1, 0.2, 2], [5.8, 6.1, -7.9], "#8a8a8a", { solid: false }),
    box("shelf", [3.4, 7.4, 1.1], [-5.9, 0, -8.35], "#2c2c2c"),
  ],
  lighting: { ...ROOM_LIGHT, lights: [
    // The viewer, behind her: the light comes out of the table towards whoever looks.
    { id: "table", kind: "spot", position: [-0.6, 8.4, -13.5], direction: [0.2, -5.4, 11], angle: 1.15, softness: 0.5, color: "#ffffff", intensity: 1.5, radius: 46 },
    { id: "glow", kind: "point", position: [-0.6, 3.4, -5], color: "#ffffff", intensity: 0.55, radius: 7, castShadows: false },
    { id: "panel", kind: "point", position: [5.8, 4.8, -5.6], color: "#ffffff", intensity: 0.3, radius: 4.6, castShadows: false },
    { id: "found", kind: "point", position: [5.5, 2.2, -5.4], color: "#ffffff", intensity: 1, radius: 4, castShadows: false, when: cond.all(solved, not(is("reelTaken"))) },
    { id: "way-in", kind: "spot", position: [-9, 6.4, -7.4], direction: [0, -1, 0.1], angle: 1, softness: 0.8, color: "#ffffff", intensity: 0.6, radius: 8, castShadows: false },
    { id: "way-on", kind: "spot", position: [9.4, 6.4, -7.4], direction: [0, -1, 0.1], angle: 1, softness: 0.8, color: "#ffffff", intensity: 0.9, radius: 8, castShadows: false, when: solved },
  ] },
  onEnter: [once("seen.archive", act.say("archive.dust"), act.say("archive.chairs"))],
  hotspots: [
    thing("viewer", [-0.6, 3, -6.5], [2.9, 1.1, 0.8], feet(-4.4, -4.8), [
      when(cond.all(is("reelTaken"), not(is("seen.fourth"))), act.setFlag("seen.fourth"), act.lookAt("viewer", { zoom: 2, ms: 900 }), act.say("viewer.fourth")),
      once("seen.viewer", act.lookAt("viewer", { zoom: 2, ms: 900 }), act.say("viewer.arrow")), otherwise(act.lookAt("viewer", { zoom: 2, ms: 900 }), act.say("viewer.order")),
    ], { approachFacing: "east" }),
    ...STRIP.map((_, i) => thing(dialFlag(i).replace(".", "-"), [4.7 + i * 1.1, ARCHIVE_PANEL.dialHit, -7], [0.5, 0.6, 0.35], feet(2.9, -5.2), [
      when(solved, act.say("dial.done")), ...(Object.entries(NEXT) as [Mark, Mark][]).map(([from, to]) => when(is(dialFlag(i), from), closer("cabinet"), act.setFlag(dialFlag(i), to), act.branch(once("seen.dials", act.say("dial.same"))))),
    ], { approachFacing: "east" })),
    thing("check", [5.8, ARCHIVE_PANEL.check, -7], [0.9, 0.25, 0.35], feet(2.9, -5.2), [when(solved, act.say("dial.done")), when(right, closer("cabinet"), act.setFlag("archiveSolved"), act.wait(900), act.say("check.right")), otherwise(closer("cabinet"), act.say("check.wrong"))], { approachFacing: "east" }),
    thing("cabinet", [5.8, 1.3, -7.2], [1.8, 1.25, 0.6], feet(2.9, -5.2), [
      when(not(solved), closer("cabinet"), act.say("cabinet.shut")),
      when(not(is("reelTaken")), act.animate("player", "take", { wait: true }), act.giveItem("reel"), act.setFlag("reelTaken"), act.lookAt("player", { zoom: 2, ms: 1600 }), act.say("cabinet.name"), act.say("cabinet.closed-it")), otherwise(act.say("cabinet.empty")),
    ], { approachFacing: "east" }),
    thing("shelves", [-5.9, 3.7, -7.8], [1.7, 3.6, 0.6], feet(-5.6, -6.3), [otherwise(act.say("shelves.look"))]),
    thing("old-screen", [-1.9, 7.3, -7.6], [1.4, 1.1, 0.7], feet(-4.4, -4.8), [when(is("signalStopped"), act.say("tv.off")), otherwise(act.say("screen.look"))]),
    door("to-lobby", [-9.1, 2.6, -8.8], feet(-9, -7.4), [otherwise(go("lobby", ARRIVE.lobby))]),
    door("control-door", [9.4, 2.6, -8.8], feet(9.3, -7.4), [when(solved, go("control", ARRIVE.control)), otherwise(act.say("control.shut"))]),
  ],
};

// ── The control room ──
const stopped = is("signalStopped"), inserted = is("reelInserted"), returning = is("routing", "return");
const CONTROL: GameSceneConfig = {
  id: "control", label: "control", background: "", playerSpawn: ARRIVE.control, ground: FLOOR(INSIDE), walls: [], depthScale: SIZE, camera: SIGNAL_CAMERA,
  models: [
    box("bench", [4.8, 1.9, 1.9], [-4.9, 0, -7.2], "#4a4a4a"), box("bench-top", [5.1, 0.2, 2.1], [-4.9, 1.9, -7.15], "#8c8c8c", { solid: false }), box("recorder", [4, 3, 1.1], [-4.9, 2.1, -7.4], "#707070", { solid: false }),
    box("post", [0.8, 1.9, 0.8], [0.5, 0, -6.6], "#5c5c5c"), box("post-foot", [1.7, 0.2, 1.4], [0.5, 0, -6.6], "#8a8a8a", { solid: false }), box("post-board", [2.9, 2, 0.5], [0.5, 2.9, -6.6], "#666666", { solid: false }), box("post-button", [1.4, 1, 0.55], [0.5, 1.85, -6.5], "#777777", { solid: false }),
    box("rack", [7.2, 1.4, 1.8], [6.7, 0, -7.9], "#333333"),
  ],
  lighting: { ...ROOM_LIGHT, lights: [
    // The wall of screens lights the room from the right; when it goes out, only the lamp is left.
    { id: "screens", kind: "spot", position: [13, 9, -14], direction: [-9.5, -6.6, 11], angle: 1.1, softness: 0.5, color: "#ffffff", intensity: 1.5, radius: 46, when: not(stopped) },
    { id: "after", kind: "spot", position: [-9, 10, -14], direction: [7, -7, 11], angle: 1, softness: 0.4, color: "#ffffff", intensity: 1.2, radius: 46, when: stopped },
    { id: "lamp", kind: "spot", position: [-4.9, 7.6, -5.9], direction: [0, -1, -0.15], angle: 1.35, softness: 0.8, color: "#ffffff", intensity: 1.3, radius: 10, castShadows: false },
    { id: "board", kind: "point", position: [0.5, 4.4, -4.6], color: "#ffffff", intensity: 0.4, radius: 5, castShadows: false },
    { id: "wall-glow", kind: "point", position: [6.6, 4, -5], color: "#ffffff", intensity: 0.5, radius: 7, castShadows: false, when: not(stopped) },
  ] },
  onEnter: [once("seen.control", act.lookAt("spindle", { zoom: 1.7, ms: 1600 }), act.say("control.spins"))],
  hotspots: [
    thing("spindle", [-4.9, 3.6, -6.7], [2, 1.5, 0.6], feet(-1.5, -5), [
      when(stopped, act.say("spindle.quiet")),
      when(cond.hasItem("reel"), act.animate("player", "use", { wait: true }), act.removeItem("reel"), act.setFlag("reelInserted"), act.lookAt("spindle", { zoom: 2, ms: 1200 }), act.say("tape.key", "tape"), act.say("tape.closed", "tape"), act.say("tape.turn", "tape"), act.lookAt("player", { zoom: 2.2, ms: 700 }), act.animate("player", "no"), act.say("tape.no")),
      when(inserted, act.lookAt("spindle", { zoom: 2, ms: 900 }), act.say("tape.key", "tape"), act.say("tape.closed", "tape"), act.say("tape.turn", "tape")), otherwise(act.say("spindle.missing")),
    ], { approachFacing: "west" }),
    thing("plate", [0.5, 5.4, -6.5], [1.5, 0.45, 0.4], feet(2.7, -5), [otherwise(closer("board"), act.say("plate.look"))], { approachFacing: "west" }),
    thing("routing", [0.5, 3.9, -6.3], [1.45, 0.95, 0.4], feet(2.7, -5), [when(stopped, act.say("routing.stuck")), when(returning, closer("board"), act.setFlag("routing", "local"), act.say("routing.local")), otherwise(closer("board"), act.setFlag("routing", "return"), act.say("routing.return"))], { approachFacing: "west" }),
    thing("stop", [0.5, 2.35, -6.2], [0.7, 0.5, 0.4], feet(2.7, -5), [
      when(stopped, act.say("spindle.quiet")), when(not(inserted), act.say("spindle.missing")), when(returning, closer("board"), act.setFlag("braking"), act.wait(900), act.setFlag("braking", false), act.say("stop.again")),
      otherwise(act.lockInput(true), closer("board"), act.wait(500), act.setFlag("signalStopped"), act.wait(1200), act.say("stop.silence"), act.lookAt("player", { zoom: 2.3, ms: 2200 }), act.say("stop.shift"), act.lookAt("wall", { zoom: 1.5, ms: 1600 }), act.wait(900), act.say("stop.waiting"), act.lockInput(false)),
    ], { approachFacing: "west" }),
    thing("wall", [6.6, 4.7, -7.6], [3.4, 3.2, 0.7], feet(5.6, -5.4), [when(stopped, act.lookAt("wall", { zoom: 1.5, ms: 900 }), act.say("wall.chair")), otherwise(act.lookAt("wall", { zoom: 1.5, ms: 900 }), act.say("wall.her"), act.say("wall.here"))]),
    door("to-archive", [-9.1, 2.6, -8.8], feet(-9, -7.4), [otherwise(go("archive", ARRIVE.archiveBack))]),
  ],
};

export const CONTENT: GameContent = { scenes: [LOBBY, ARCHIVE, CONTROL], items: [item("key"), item("reel")], dialogues: [], characters: [{ ...VERA, actions: { use: { clip: "use", seconds: 1.3 }, take: { clip: "take", seconds: 0.83 }, no: { clip: "no", seconds: 2.5 } } }], dialogKeys: new Set(Object.keys(TEXTS)) };

/** How each room is seen, and what gives in when she goes by. */
export const ROOMS: Record<string, SignalRoom> = {
  lobby: VESTIBULE_ROOM,
  archive: { picture: { width: 24.6, height: 16.4 }, size: 27, receptors: [
    { id: "shelf", near: [-5.9, -6.2, 4.4], min: [-7.8, 0.4, -9], max: [-4, 7.6, -7.4] }, { id: "screen", near: [-3, -5, 5], min: [-3.5, 6, -9], max: [-0.3, 8.7, -6.3] }, { id: "desk", near: [-0.6, -4.6, 4], min: [-4, 0, -7.8], max: [2.9, 2, -5.2] },
  ], safe: [{ min: [-3.8, 1.85, -8], max: [2.6, 4.6, -5] }, { min: [3.6, 0, -9], max: [8, 6.4, -6] }] },
  control: { picture: { width: 24.6, height: 16.4 }, size: 27, receptors: [
    { id: "wall", near: [6, -5, 6], min: [2.9, 1.3, -9], max: [10.6, 8.6, -6.4] }, { id: "recorder", near: [-4.9, -5, 4], min: [-7.5, 0, -8.5], max: [-2.3, 2.1, -6] },
  ], safe: [{ min: [-1.2, 1.7, -7.5], max: [2.2, 6, -5.5] }, { min: [-7.2, 2.2, -8.5], max: [-2.6, 5.4, -6] }] },
};
export const CLOSE_UPS: Record<string, CloseUp> = { cabinet: { at: [5.4, 3.1, -7], span: [5.2, 6.6] }, board: { at: [0.9, 3.2, -6.4], span: [4.6, 5.4] } };
