// "The Last Light": a robot falls asleep, a lighthouse goes dark, and a ship is coming. Three rooms of 320 x 180, everything as data.
//
// Pier: jump the gap, get the oil, open the door -> engine room: the only fuse left is the one of the radio -> lantern room: light it.
import { act, branch, cond, dialogue, otherwise, sceneAuthoring, type Action, type Branch, type Condition, type GameContent, type GameItemConfig, type GameSceneConfig, type GameSceneHotspot, type ScenePlane, type SceneSpriteAnimation } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA } from "@pointclick-engine/engine-core/advanced";
import { ROOT } from "./robot";
import type { TextKey } from "./texts";

export const FRAME: [number, number] = [320, 180];
export const kit = sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame: FRAME }, groundHalfWidth: (DEFAULT_SCENE_CAMERA.viewHeight * FRAME[0]) / FRAME[1] / 2 });
/** The feet on a pixel. */
export const at = (x: number, y: number) => kit.standAt(x, y);

export const PIER = "pier", ENGINE_ROOM = "engine-room", LANTERN_ROOM = "lantern-room", START = PIER;
/** Sounds and the end go to the page as events. */
export const SOUND = "last-light.sound", END = "last-light.end";
export type Sound = "horn" | "clank" | "creak" | "jump" | "click" | "cough" | "motor" | "zap" | "static" | "success" | "blink";
export const CAPTAIN = "captain", SHIP = "ship";

const say = (key: TextKey, speaker?: string) => act.say(key, speaker), sound = (name: Sound) => act.emit(SOUND, name), robot = (clip: string) => act.animate("player", clip, { wait: true }), pose = (name: string) => act.setFlag("robot.pose", name);
/** Nobody interrupts what goes in between. */
const scripted = (...actions: Action[]): Action[] => [act.lockInput(true), ...actions, act.lockInput(false)];

// ── What is drawn over the background ──
/** From pixels to the fraction of the frame that a sprite asks for. */
const rect = (x: number, y: number, w: number, h: number): [number, number, number, number] => [x / FRAME[0], y / FRAME[1], w / FRAME[0], h / FRAME[1]];
const image = (name: string) => `${ROOT}/${name}.png`;
/** A piece of furniture, lit like the room. With `foot`, the row where it stands, whoever walks behind is covered by it. */
const thing = (id: string, name: string, x: number, y: number, [w, h]: [number, number], foot: number, when?: Condition): ScenePlane => ({ id, image: image(name), rect: rect(x, y, w, h), depth: 0, baseZ: kit.floorZ(foot), ...(when ? { when } : {}) });
/** A ship that rides the waves: a row up and down. */
const afloat = (name: string, x: number, y: number, w: number, h: number): SceneSpriteAnimation => ({ fps: 1.5, loop: true, frames: [0, 1, 1, 0].map((down) => ({ image: image(name), rect: rect(x, y + down, w, h) })) });

type Spot = { id: string; name: TextKey; box: [number, number, number, number]; foot: number; stand: [number, number]; facing: "north" | "south" | "west" | "east"; use: Branch[]; when?: GameSceneHotspot["visibleWhen"] };
const spot = ({ id, name, box, foot, stand, facing, use, when }: Spot): GameSceneHotspot =>
  ({ id, label: name, ...kit.boxOver(...box, foot), approach: at(...stand), approachExact: true, approachFacing: facing, verbs: { use }, ...(when ? { visibleWhen: when } : {}) });
/** The floor that can be trodden, with its edges where they are drawn. */
const floor = (outline: [number, number][], holes: [number, number][][] = []) => { const ground = kit.groundWalk(outline, holes); return { ...ground, walkable: { ...ground.walkable, clearance: [0.05, 0.05] as [number, number] } }; };
const area = (x0: number, y0: number, x1: number, y1: number) => kit.walkArea([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]).outline;
const pixelArt = { frame: FRAME, scale: [1, 1] as [number, number], walkSpeed: 62 };
const base = { walls: [], interactions: [], pixelArt, hotspotPick: "listOrder" as const };

// ── The pier ──
const DECK = 131, WEST_EDGE = 122, EAST_EDGE = 200, RUN_UP = 60;
/** He takes a run, jumps, and lands on the other side. */
const jump = (east: boolean): Action[] => [
  act.walkTo(at(east ? WEST_EDGE - RUN_UP : EAST_EDGE + RUN_UP, DECK), { through: true }), act.face(east ? "east" : "west"), act.wait(250), pose("running"),
  act.walkTo(at(east ? WEST_EDGE : EAST_EDGE, DECK), { straight: true, through: true, pace: 2 }), sound("jump"), act.animate("player", east ? "jump-east" : "jump-west"),
  act.walkTo(at(east ? EAST_EDGE : WEST_EDGE, DECK), { straight: true, through: true, pace: 1.6 }), act.setFlag("pier.east", east), pose("standing"),
];
const pier: GameSceneConfig = {
  ...base, id: PIER, label: "scene.pier", background: image("pier"), playerSpawn: at(34, 133),
  ground: { ...floor([[4, 125], [312, 125], [312, 138], [4, 138]]), areas: [
    { id: "gap", outline: area(128, 120, 194, 142), blocked: true },
    // Each side on its own: a click on the other one leaves him at the edge instead of nowhere.
    { id: "east", outline: area(192, 120, 316, 142), blocked: true, when: cond.not(cond.flag("pier.east")) }, { id: "west", outline: area(0, 120, 130, 142), blocked: true, when: cond.flag("pier.east") },
  ] },
  lighting: { ambient: { color: "#c3d4f2", intensity: 0.92 }, spriteShadows: { strength: 0.5, contact: 0.6 }, lights: [{ id: "moon", kind: "point", position: kit.lightAt(50, 24, 150), color: "#bcd2ff", intensity: 0.55, radius: 34, affects: { scenery: false } }] },
  weather: [{ precipitation: { kind: "rain", intensity: 0.3 }, wind: -0.35, lightning: { strength: 0.04, intervalSec: 16 } }],
  sprites: [{ id: "boat", animation: "afloat", animations: { afloat: afloat("ship-far", 206, 68, 25, 23) } }],
  planes: [
    thing("crate", "crate", 13, 103, [42, 28], 131), thing("barrel", "barrel", 224, 87, [32, 42], 129),
    thing("oil", "oil", 214, 117, [9, 17], 134, cond.all(cond.flag("oil.fallen"), cond.not(cond.flag("oil.taken")))),
  ],
  onEnter: [branch(cond.not(cond.flag("awake")), ...scripted(
    pose("sitting"), act.wait(1400), say("pier.zzz"), sound("horn"), act.wait(1300), say("pier.wake"), pose("standing"), robot("stand-up"), act.face("east"), act.wait(300), say("pier.ship"), act.face("south"), robot("no"), say("pier.dark"), robot("hop"), say("pier.go"), act.setFlag("awake"),
  ))],
  hotspots: [
    spot({ id: "barrel", name: "name.barrel", box: [222, 86, 258, 131], foot: 129, stand: [268, 131], facing: "west", when: cond.flag("pier.east"), use: [
      branch(cond.flag("oil.taken"), say("pier.dent")),
      otherwise(...scripted(say("pier.barrel"), robot("punch-west"), sound("clank"), act.wait(200), robot("punch-west"), sound("clank"), act.setFlag("oil.fallen"), act.wait(500), act.walkTo(at(219, 136)), act.setFlag("oil.taken"), act.giveItem("oil"), sound("click"), robot("thumbs-up"), say("pier.oil"))),
    ] }),
    spot({ id: "door", name: "name.door", box: [262, 52, 304, 121], foot: 122, stand: [283, 126], facing: "north", when: cond.flag("pier.east"), use: [
      branch(cond.hasItem("oil"), ...scripted(say("pier.oiled"), act.removeItem("oil"), sound("click"), robot("yes"), act.face("north"), robot("punch-north"), sound("creak"), act.changeScene(ENGINE_ROOM, at(24, 146), { transition: "fade", ms: 500 }))),
      otherwise(...scripted(robot("punch-north"), sound("clank"), act.wait(150), robot("punch-north"), sound("clank"), act.face("south"), robot("no"), say("pier.rusty"))),
    ] }),
    spot({ id: "gap-east", name: "name.gap", box: [128, 100, 194, 146], foot: 138, stand: [WEST_EDGE, DECK], facing: "east", when: cond.not(cond.flag("pier.east")), use: [
      branch(cond.not(cond.flag("jumped")), ...scripted(say("pier.gap"), ...jump(true), act.setFlag("jumped"), act.face("south"), robot("thumbs-up"), say("pier.jumped"))), otherwise(...scripted(...jump(true))),
    ] }),
    spot({ id: "gap-west", name: "name.gap", box: [128, 100, 194, 146], foot: 138, stand: [EAST_EDGE, DECK], facing: "west", when: cond.flag("pier.east"), use: [otherwise(...scripted(...jump(false)))] }),
    spot({ id: "crate", name: "name.crate", box: [12, 102, 56, 132], foot: 131, stand: [64, 131], facing: "west", when: cond.not(cond.flag("pier.east")), use: [otherwise(say("pier.crate"))] }),
    // From wherever he is: it is only looking.
    { id: "boat", label: "name.boat", ...kit.boxOver(202, 64, 234, 92, 122), verbs: { use: [otherwise(act.face("north"), say("pier.boat"))] } },
  ],
};

// ── The engine room ──
const WHEEL: SceneSpriteAnimation = { fps: 14, loop: true, frames: [0, 1, 2, 3].map((i) => ({ image: image(`wheel-${i}`), rect: rect(59, 77, 47, 47) })) };
const TURN: SceneSpriteAnimation = { fps: 7, loop: false, frames: [0, 1, 2, 3, 0].map((i) => ({ image: image(`wheel-${i}`), rect: rect(59, 77, 47, 47) })) };
const engineRoom: GameSceneConfig = {
  ...base, id: ENGINE_ROOM, label: "scene.engine-room", background: image("engine-room"), playerSpawn: at(24, 146),
  ground: floor([[14, 143], [300, 143], [312, 152], [312, 176], [8, 176], [8, 150]]),
  lighting: { ambient: { color: "#a9c0dc", intensity: 0.78 }, spriteShadows: { strength: 0.6, contact: 0.6 }, lights: [
    { id: "moonlight", kind: "point", position: kit.lightAt(18, 100, 150), color: "#a9c8ff", intensity: 0.7, radius: 13, affects: { scenery: false }, when: cond.not(cond.flag("power")) },
    { id: "bulb", kind: "point", position: kit.lightAt(161, 66, 160), color: "#ffc987", intensity: 0.95, radius: 17, profile: "bulb", halo: { strength: 0.6, radius: 2.2 }, when: cond.flag("power") },
  ] },
  sprites: [
    { id: "wheel", animation: "turn", animations: { turn: TURN }, when: cond.all(cond.flag("wheel.turns"), cond.not(cond.flag("power"))) },
    { id: "wheel-on", animation: "spin", animations: { spin: WHEEL }, when: cond.flag("power") },
  ],
  planes: [thing("lamp", "lamp", 151, 24, [20, 43], 139), thing("radio", "radio", 196, 58, [58, 49], 139), thing("stool", "stool", 252, 130, [26, 26], 156)],
  onEnter: [branch(cond.not(cond.flag("room.seen")), ...scripted(act.setFlag("room.seen"), act.walkTo(at(60, 154)), act.face("south"), say("room.enter"), act.wait(200), sound("static"), act.wait(700), act.face("east"), say("radio.call", CAPTAIN)))],
  hotspots: [
    spot({ id: "stool", name: "name.stool", box: [250, 128, 280, 157], foot: 156, stand: [244, 156], facing: "east", use: [otherwise(say("room.stool"))] }),
    spot({ id: "generator", name: "name.generator", box: [58, 58, 162, 138], foot: 139, stand: [118, 145], facing: "north", use: [
      branch(cond.flag("power"), act.face("south"), say("room.running")),
      branch(cond.flag("fused"), ...scripted(robot("punch-north"), sound("clank"), act.setFlag("wheel.turns"), sound("cough"), act.wait(900), act.setFlag("wheel.turns", false), act.face("south"), say("room.cough"), act.face("north"), robot("punch-north"), sound("clank"), act.wait(120), robot("punch-north"), sound("clank"),
        act.setFlag("power"), sound("motor"), act.wait(700), act.face("south"), robot("hop"), say("room.purr"))),
      otherwise(...scripted(robot("punch-north"), sound("clank"), act.setFlag("wheel.turns"), act.wait(700), act.setFlag("wheel.turns", false), act.face("south"), robot("no"), say("room.dead"))),
    ] }),
    spot({ id: "fusebox", name: "name.fusebox", box: [166, 60, 202, 100], foot: 140, stand: [182, 145], facing: "north", use: [
      branch(cond.flag("fused"), say("room.fused")),
      branch(cond.hasItem("fuse"), ...scripted(robot("punch-north"), act.removeItem("fuse"), act.setFlag("fused"), sound("zap"), act.wait(300), act.face("south"), robot("thumbs-up"), say("room.fits"))),
      otherwise(...scripted(act.wait(300), act.setFlag("fuse.needed"), act.face("south"), robot("no"), say("room.fuse"))),
    ] }),
    spot({ id: "radio", name: "name.radio", box: [194, 62, 256, 138], foot: 140, stand: [222, 146], facing: "north", use: [branch(cond.flag("radio.off"), act.face("south"), say("room.silent")), branch(cond.all(cond.flag("radio.met"), cond.flag("fuse.needed")), sound("static"), act.startDialogue("captain.only")), branch(cond.flag("radio.met"), sound("static"), act.startDialogue("captain.again")), otherwise(sound("static"), act.startDialogue("captain.call"))] }),
    spot({ id: "stairs", name: "name.stairs", box: [262, 8, 320, 144], foot: 143, stand: [292, 147], facing: "north", use: [
      branch(cond.flag("power"), ...scripted(act.changeScene(LANTERN_ROOM, at(92, 152), { transition: "fade", ms: 500 }))), otherwise(act.face("south"), say("room.stairs")),
    ] }),
    spot({ id: "outside", name: "name.outside", box: [2, 36, 54, 142], foot: 143, stand: [24, 146], facing: "south", use: [otherwise(say("room.outside"))] }),
  ],
};
/** One conversation that can begin at three points. */
const CAPTAIN_NODES = [
  dialogue.node("call", { speaker: CAPTAIN, line: "radio.call", choices: [dialogue.choice("say.here", { next: "why" }), dialogue.choice("say.robot", { next: "why" })] }),
  dialogue.node("why", { speaker: CAPTAIN, line: "radio.why", do: [act.setFlag("radio.met")], choices: [dialogue.choice("say.asleep", { next: "asleep" }), dialogue.choice("say.missing", { when: cond.flag("fuse.needed"), next: "missing" }), dialogue.choice("say.working", { next: "stay" })] }),
  dialogue.node("asleep", { speaker: CAPTAIN, line: "radio.asleep", next: "stay" }),
  dialogue.node("missing", { speaker: CAPTAIN, line: "radio.missing", next: "only" }),
  dialogue.node("stay", { speaker: CAPTAIN, line: "radio.stay" }),
  dialogue.node("again", { speaker: CAPTAIN, line: "radio.again" }),
  dialogue.node("only", { speaker: "player", line: "radio.only", next: "goodbye" }),
  dialogue.node("goodbye", { speaker: CAPTAIN, line: "radio.goodbye", choices: [dialogue.choice("say.see", { next: "do-it" }), dialogue.choice("say.look", { next: "stay" })] }),
  dialogue.node("do-it", { speaker: CAPTAIN, line: "radio.do-it", next: "take" }),
  dialogue.node("take", { do: [act.wait(500), robot("punch-north"), act.setFlag("radio.off"), sound("click"), act.giveItem("fuse"), act.wait(900)] }),
];
/** What can be reached from a point. */
function from(start: string): typeof CAPTAIN_NODES {
  const seen = new Set([start]);
  for (const id of seen) { const node = CAPTAIN_NODES.find((n) => n.id === id)!; for (const next of [node.next, ...(node.choices ?? []).map((c) => c.next)]) if (next) seen.add(next); }
  return CAPTAIN_NODES.filter(({ id }) => seen.has(id));
}
const captain = ["call", "again", "only"].map((start) => dialogue.define(`captain.${start}`, start, ...from(start)));

// ── The lantern room ──
const SHIP_SIZE: [number, number] = [86, 86], EAST_SIZE: [number, number] = [86, 83], SHIP_AT: [number, number] = [232, 14], AWAY = 34;
const leaving: SceneSpriteAnimation = { fps: 5, loop: false, frames: Array.from({ length: AWAY }, (_, i) => ({ image: image("ship-east"), rect: rect(SHIP_AT[0] + i * 3, SHIP_AT[1] + 3 + (i % 4 > 1 ? 1 : 0), ...EAST_SIZE) })) };
const lit = cond.flag("lens");
const lanternRoom: GameSceneConfig = {
  ...base, id: LANTERN_ROOM, label: "scene.lantern-room", background: image("lantern-room"), playerSpawn: at(92, 152),
  ground: floor([[82, 146], [312, 146], [312, 176], [8, 176], [8, 158], [80, 158]]),
  lighting: { ambient: { color: "#b3c4e2", intensity: 0.8 }, spriteShadows: { strength: 0.65, contact: 0.6 }, lights: [
    { id: "moon", kind: "point", position: kit.lightAt(30, 28, 160), color: "#bcd2ff", intensity: 0.6, radius: 22, affects: { scenery: false }, when: cond.not(lit) },
    { id: "lens", kind: "point", position: kit.lightAt(161, 78, 150), color: "#ffe2a0", intensity: 0.6, radius: 20, halo: { strength: 0.3, radius: 3 }, when: lit },
    { id: "flicker", kind: "point", position: kit.lightAt(161, 78, 150), color: "#ffcf80", intensity: 0.6, radius: 10, when: cond.all(cond.flag("lens.trying"), cond.not(lit)) },
  ] },
  sprites: [
    { id: "ship", animation: "afloat", animations: { afloat: afloat("ship", ...SHIP_AT, ...SHIP_SIZE) }, when: cond.not(cond.flag("ship.saved")) },
    { id: "ship-east", animation: "afloat", animations: { afloat: afloat("ship-east", SHIP_AT[0], SHIP_AT[1] + 3, ...EAST_SIZE), leaving }, when: cond.all(cond.flag("ship.saved"), cond.not(cond.flag("ship.gone"))) },
  ],
  // The bars and everything on this side of the glass, over the ship.
  planes: [thing("front", "lantern-front", 0, 0, FRAME, 142)],
  onEnter: [branch(cond.not(cond.flag("top.seen")), ...scripted(act.setFlag("top.seen"), act.walkTo(at(112, 156)), act.face("north"), act.wait(300), say("top.enter")))],
  hotspots: [
    spot({ id: "lever", name: "name.lever", box: [206, 82, 242, 142], foot: 143, stand: [224, 149], facing: "north", when: cond.not(lit), use: [otherwise(...scripted(
      robot("punch-north"), sound("click"), act.setFlag("lens.trying"), sound("cough"), act.wait(500), act.setFlag("lens.trying", false), act.wait(250), act.setFlag("lens.trying"), act.wait(180), act.setFlag("lens.trying", false), act.face("south"), say("top.come-on"),
      act.face("north"), robot("punch-north"), sound("clank"), act.setFlag("lens.trying"), act.wait(300), act.setFlag("lens.trying", false), say("top.now"), robot("punch-north"), sound("clank"), act.wait(150), sound("zap"), act.setFlag("lens"), sound("success"), act.wait(900),
      act.face("south"), robot("hop"), say("top.light"), act.walkTo(at(262, 158)), act.face("north"), act.wait(1200), act.setFlag("ship.saved"), say("top.turns"), sound("horn"), act.wait(1500), act.setFlag("ship.signals"), sound("blink"), act.wait(1600), say("top.signals"), act.wait(1600), act.setFlag("ship.signals", false), say("top.thanks"),
      act.animate("ship-east", "leaving"), act.face("east"), robot("wave-east"), robot("wave-east"), sound("horn"), act.wait(1800), act.setFlag("ship.gone"), act.walkTo(at(200, 160)), act.face("south"), say("top.awake"), sound("success"), robot("dance"), robot("dance"), robot("sit-down"), pose("sitting"), act.wait(900), act.emit(END),
    ))] }),
    spot({ id: "lens", name: "name.lens", box: [120, 8, 202, 142], foot: 142, stand: [161, 149], facing: "north", use: [otherwise(say("top.lens"))] }),
    spot({ id: "hatch", name: "name.hatch", box: [10, 104, 78, 152], foot: 153, stand: [84, 156], facing: "west", use: [otherwise(act.face("south"), say("top.hatch"))] }),
    { id: "window", label: "name.window", ...kit.boxOver(204, 18, 318, 96, 132), visibleWhen: cond.not(lit), verbs: { use: [otherwise(act.face("north"), say("top.ship"))] } },
  ],
};

const item = (id: string): GameItemConfig => ({ id, name: `name.${id}`, spriteUrl: image(`${id}-item`), interactionRules: {}, defaultRule: { outcome: "return" } });
export const LAST_LIGHT: GameContent = { scenes: [pier, engineRoom, lanternRoom], items: [item("oil"), item("fuse")], dialogues: captain };
/** Where the voice that is not the robot's comes from, in pixels. */
export const VOICES: Record<string, [number, number]> = { [CAPTAIN]: [236, 58] };
/** The middle of the lens, from which the beam comes out. */
export const LENS: [number, number] = [161, 76];
