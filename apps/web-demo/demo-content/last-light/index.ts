// "The Last Light": a robot falls asleep, a lighthouse goes dark, and a ship is coming. Three rooms, everything as data. What is seen is 320 x 180; the rooms are somewhat
// bigger, and the camera goes with the robot over them, with the sky, the clouds, the sea and what is close by each at its own pace.
//
// Pier: jump the gap, get the oil, open the door -> engine room: the only fuse left is the one of the radio -> lantern room: light it.
import { act, branch, cond, dialogue, otherwise, sceneAuthoring, type Action, type Branch, type Condition, type GameContent, type GameItemConfig, type GameSceneConfig, type GameSceneHotspot, type SceneOverlay, type ScenePlane, type SceneSpriteAnimation } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA } from "@pointclick-engine/engine-core/advanced";
import { ROOT } from "./robot";
import type { TextKey } from "./texts";

/** What is seen at once. */
export const FRAME: [number, number] = [320, 180];
/**
 * A room of `width` x `height`. Places are written as in the painting reduced to 320 x 180, which is how it is measured with the eye, and come out in the pixels of the
 * room; the sizes of the drawings are always their own.
 */
function room(width: number, height: number) {
  const scale = width / FRAME[0], kit = sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame: [width, height] }, groundHalfWidth: (DEFAULT_SCENE_CAMERA.viewHeight * width) / height / 2 }), of = (n: number) => n * scale;
  /** From pixels of the room to the fraction of it that a drawing asks for. */
  const rect = (x: number, y: number, w: number, h: number): [number, number, number, number] => [x / width, y / height, w / width, h / height];
  return {
    kit, scale, rect, size: [width, height] as [number, number],
    /** The feet on a point. */
    at: (x: number, y: number) => kit.standAt(of(x), of(y)),
    light: (x: number, y: number, foot: number) => kit.lightAt(of(x), of(y), of(foot)),
    /** Where a drawing of `w` x `h` goes so that the middle of its base is on a point. */
    on: (x: number, y: number, [w, h]: [number, number]) => rect(Math.round(of(x) - w / 2), Math.round(of(y)) - h, w, h),
    spot: ({ id, name, box: [x0, y0, x1, y1], foot, stand, facing, use, when }: Spot): GameSceneHotspot =>
      ({ id, label: name, ...kit.boxOver(of(x0), of(y0), of(x1), of(y1), of(foot)), approach: kit.standAt(of(stand[0]), of(stand[1])), approachExact: true, approachFacing: facing, verbs: { use }, ...(when ? { visibleWhen: when } : {}) }),
    /** The floor that can be trodden, with its edges where they are drawn. */
    floor: (outline: [number, number][]) => { const ground = kit.groundWalk(outline.map(([x, y]) => [of(x), of(y)])); return { ...ground, walkable: { ...ground.walkable, clearance: [0.05, 0.05] as [number, number] } }; },
    area: (x0: number, y0: number, x1: number, y1: number) => kit.walkArea([[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [of(x!), of(y!)])).outline,
    base: {
      walls: [], interactions: [], hotspotPick: "listOrder" as const, pixelArt: { frame: [width, height] as [number, number], scale: [1, 1] as [number, number], walkSpeed: 62 * scale },
      /** The camera goes as far as there is room. */
      camera: { follow: { x: ((width - FRAME[0]) / 2) * kit.UNIT, y: ((height - FRAME[1]) / 2) * kit.UNIT, smoothing: 0.5 } },
    },
  };
}
export type Room = ReturnType<typeof room>;

export const PIER = "pier", ENGINE_ROOM = "engine-room", LANTERN_ROOM = "lantern-room", START = PIER;
/** Sounds and the end go to the page as events. */
export const SOUND = "last-light.sound", END = "last-light.end";
export type Sound = "horn" | "clank" | "creak" | "jump" | "click" | "cough" | "motor" | "zap" | "static" | "success" | "blink";
export const CAPTAIN = "captain";

const say = (key: TextKey, speaker?: string) => act.say(key, speaker), sound = (name: Sound) => act.emit(SOUND, name), robot = (clip: string) => act.animate("player", clip, { wait: true }), pose = (name: string) => act.setFlag("robot.pose", name);
/** Nobody interrupts what goes in between. */
const scripted = (...actions: Action[]): Action[] => [act.lockInput(true), ...actions, act.lockInput(false)];

const image = (name: string) => `${ROOT}/${name}.png`;
type Spot = { id: string; name: TextKey; box: [number, number, number, number]; foot: number; stand: [number, number]; facing: "north" | "south" | "west" | "east"; use: Branch[]; when?: GameSceneHotspot["visibleWhen"] };

// ── What is drawn ──
/** What the script measured (`scripts/last-light-art.mjs`). */
const WHEEL: [number, number, number, number] = [73, 86, 53, 69], ROCKS: [[number, number], [number, number], [number, number]] = [[80, 47], [58, 29], [43, 22]];
const OUTSIDE = "outside", NIGHT: [number, number] = [448, 252], SEA: [number, number] = [448, 129], LONG = 896;
/** A piece of furniture, lit like the room: whoever walks behind the row where it stands is covered by it. */
const thing = ({ on, kit, scale }: Room, id: string, name: string, x: number, y: number, size: [number, number], foot = y, when?: Condition): ScenePlane => ({ id, image: image(name), rect: on(x, y, size), depth: 0, baseZ: kit.floorZ(foot * scale), ...(when ? { when } : {}) });
/**
 * The night, from far to near: the sky with its moon at `moon`, two belts of clouds that go by, and the sea from the row `horizon` down. In pixels of the room.
 */
const night = ({ rect }: Room, moon: [number, number], horizon: number, clouds: [number, number]): ScenePlane[] => {
  const far = (id: string, depth: number, place: [number, number, number, number], drift?: number): ScenePlane => ({ id, image: image(id), rect: rect(...place), depth, group: OUTSIDE, receivesLight: false, ...(drift ? { drift: [drift, 0] } : {}) });
  return [
    far("sky", -0.94, [moon[0] - 71, moon[1] - 32, ...NIGHT]), far("clouds-far", -0.88, [-60, clouds[0], LONG, 60], -0.0035), far("clouds-near", -0.78, [-60, clouds[1], LONG, 100], -0.009),
    far("sea", -0.7, [-48, horizon, ...SEA]), far("waves", -0.62, [-60, horizon, LONG, SEA[1]], 0.005),
  ];
};
/** Close to the camera: it goes by faster than the room, and no lamp reaches it. */
const near = ({ rect, size: [w, h] }: Room, name: string, depth: number): ScenePlane => ({ id: name, image: image(name), rect: rect((w - NIGHT[0]) / 2, (h - NIGHT[1]) / 2, ...NIGHT), depth, receivesLight: false });
/** The room itself, with its holes. */
const front = (name: string): ScenePlane => ({ id: "room", image: image(name), depth: 0 });
/** A ship that rides the waves: it leans with them, and goes a row up and down. `strip` is one of those the script draws. */
const afloat = ({ on }: Room, strip: string, x: number, y: number, size: [number, number]): SceneSpriteAnimation => ({ fps: 4, loop: true, frames: [0, 0, 1, 1, 1, 1, 0, 0].map((down, i) => { const [fx, fy, fw, fh] = on(x, y, size); return { image: image(`ship/${strip}-${i}`), rect: [fx, fy + down * (fh / size[1]), fw, fh] }; }) });
/** A hint of shadow under him, without an edge. */
const SHADOWS = { strength: 0.2, softness: 1, contact: 0.3, contactSize: 0.62, contactSoftness: 1 };
/** The mist belongs outside: indoors, only what is seen through the glass has it. */
const HAZE = { group: OUTSIDE, fog: { color: "#27475a", density: 0.3, near: 0.55, far: 1 } };

// ── The pier ──
const quay = room(384, 216), { at } = quay, HALL_DOOR = room(384, 216).at(24, 146), TOP_STAIRS = room(352, 198).at(92, 152);
/** Where the planks are whole under both feet: they splinter some way before the gap. */
const DECK = 131, WEST_EDGE = 112, EAST_EDGE = 213, RUN_UP = 54;
/** He takes a run, jumps, and lands on the other side. */
const jump = (east: boolean): Action[] => [
  act.walkTo(at(east ? WEST_EDGE - RUN_UP : EAST_EDGE + RUN_UP, DECK), { through: true }), act.face(east ? "east" : "west"), act.wait(250), pose("running"),
  act.walkTo(at(east ? WEST_EDGE : EAST_EDGE, DECK), { straight: true, through: true, pace: 2 }), sound("jump"), act.animate("player", east ? "jump-east" : "jump-west"),
  act.walkTo(at(east ? EAST_EDGE : WEST_EDGE, DECK), { straight: true, through: true, pace: 2 }), act.setFlag("pier.east", east), pose("standing"),
];
const pier: GameSceneConfig = {
  ...quay.base, id: PIER, label: "scene.pier", background: image("sky"), playerSpawn: at(34, 133),
  ground: { ...quay.floor([[8, 125], [308, 125], [308, 135], [8, 135]]), areas: [
    { id: "gap", outline: quay.area(WEST_EDGE + 2, 118, EAST_EDGE - 2, 142), blocked: true },
    // Each side on its own: a click on the other one leaves him at the edge instead of nowhere.
    { id: "east", outline: quay.area(EAST_EDGE - 2, 118, 316, 142), blocked: true, when: cond.not(cond.flag("pier.east")) }, { id: "west", outline: quay.area(0, 118, WEST_EDGE + 2, 142), blocked: true, when: cond.flag("pier.east") },
  ] },
  lighting: { ambient: { color: "#c3d4f2", intensity: 0.92 }, spriteShadows: SHADOWS, lights: [{ id: "moon", kind: "point", position: quay.light(50, 24, 150), color: "#bcd2ff", intensity: 0.55, radius: 34, affects: { scenery: false } }] },
  atmosphere: [HAZE],
  weather: [{ mist: { color: "#9dbccb", density: 0.13, scale: 1.5, height: 0.45 }, precipitation: { kind: "rain", intensity: 0.3 }, wind: -0.35, lightning: { strength: 0.04, intervalSec: 16 } }],
  sprites: [{ id: "boat", animation: "afloat", depth: -0.64, animations: { afloat: afloat(quay, "far-west", 203, 93, [30, 28]) } }],
  planes: [
    ...night(quay, [62, 34], 105, [22, 48]),
    { id: "rocks-0", image: image("rocks-0"), rect: quay.on(152, 98, ROCKS[0]), depth: -0.62, group: OUTSIDE, receivesLight: false }, { id: "rocks-1", image: image("rocks-1"), rect: quay.on(100, 95, ROCKS[1]), depth: -0.62, group: OUTSIDE, receivesLight: false },
    front("pier"), near(quay, "near-pier", 0.5),
    thing(quay, "crate", "crate", 34, 131, [40, 26]), thing(quay, "barrel", "barrel", 240, 129, [30, 40]),
    thing(quay, "oil", "oil", 218, 134, [7, 15], 134, cond.all(cond.flag("oil.fallen"), cond.not(cond.flag("oil.taken")))),
  ],
  onEnter: [branch(cond.not(cond.flag("awake")), ...scripted(
    pose("sitting"), act.wait(1400), say("pier.zzz"), sound("horn"), act.wait(1300), say("pier.wake"), pose("standing"), robot("stand-up"), act.face("east"), act.wait(300), say("pier.ship"), act.face("south"), robot("no"), say("pier.dark"), robot("hop"), say("pier.go"), act.setFlag("awake"),
  ))],
  hotspots: [
    quay.spot({ id: "barrel", name: "name.barrel", box: [222, 86, 258, 131], foot: 129, stand: [268, 131], facing: "west", when: cond.flag("pier.east"), use: [
      branch(cond.flag("oil.taken"), say("pier.dent")),
      otherwise(...scripted(say("pier.barrel"), robot("punch-west"), sound("clank"), act.wait(200), robot("punch-west"), sound("clank"), act.setFlag("oil.fallen"), act.wait(500), act.walkTo(at(222, 134)), act.setFlag("oil.taken"), act.giveItem("oil"), sound("click"), robot("thumbs-up"), say("pier.oil"))),
    ] }),
    quay.spot({ id: "door", name: "name.door", box: [262, 52, 304, 121], foot: 122, stand: [283, 126], facing: "north", when: cond.flag("pier.east"), use: [
      branch(cond.hasItem("oil"), ...scripted(say("pier.oiled"), act.removeItem("oil"), sound("click"), robot("yes"), act.face("north"), robot("punch-north"), sound("creak"), act.changeScene(ENGINE_ROOM, HALL_DOOR, { transition: "fade", ms: 500 }))),
      otherwise(...scripted(robot("punch-north"), sound("clank"), act.wait(150), robot("punch-north"), sound("clank"), act.face("south"), robot("no"), say("pier.rusty"))),
    ] }),
    quay.spot({ id: "gap-east", name: "name.gap", box: [124, 100, 202, 146], foot: 138, stand: [WEST_EDGE, DECK], facing: "east", when: cond.not(cond.flag("pier.east")), use: [
      branch(cond.not(cond.flag("jumped")), ...scripted(say("pier.gap"), ...jump(true), act.setFlag("jumped"), act.face("south"), robot("thumbs-up"), say("pier.jumped"))), otherwise(...scripted(...jump(true))),
    ] }),
    quay.spot({ id: "gap-west", name: "name.gap", box: [124, 100, 202, 146], foot: 138, stand: [EAST_EDGE, DECK], facing: "west", when: cond.flag("pier.east"), use: [otherwise(...scripted(...jump(false)))] }),
    quay.spot({ id: "crate", name: "name.crate", box: [12, 102, 56, 132], foot: 131, stand: [64, 131], facing: "west", when: cond.not(cond.flag("pier.east")), use: [otherwise(say("pier.crate"))] }),
    // From wherever he is: it is only looking.
    { id: "boat", label: "name.boat", ...quay.kit.boxOver(188 * quay.scale, 64 * quay.scale, 220 * quay.scale, 94 * quay.scale, 122 * quay.scale), verbs: { use: [otherwise(act.face("north"), say("pier.boat"))] } },
  ],
};

// ── The engine room ──
const hall = room(384, 216);
/** The flywheel inside its rim, in pixels of the room. While it is still, one of its frames is the painting itself. */
const TURNING = [0, 1, 2, 3, 4, 5].map((i) => image(`wheel-${i}`));
const wheel = (id: string, fps: number, when: Condition): SceneOverlay => ({ id, image: TURNING[0]!, rect: hall.rect(...WHEEL), animation: { frames: TURNING, fps }, when });
const engineRoom: GameSceneConfig = {
  ...hall.base, id: ENGINE_ROOM, label: "scene.engine-room", background: image("sky"), playerSpawn: hall.at(24, 146),
  ground: hall.floor([[14, 143], [300, 143], [312, 152], [312, 176], [8, 176], [8, 150]]),
  lighting: { ambient: { color: "#a9c0dc", intensity: 0.78 }, spriteShadows: SHADOWS, lights: [
    { id: "moonlight", kind: "point", position: hall.light(18, 100, 150), color: "#a9c8ff", intensity: 0.7, radius: 13, affects: { scenery: false }, when: cond.not(cond.flag("power")) },
    { id: "bulb", kind: "point", position: hall.light(161, 60, 160), color: "#ffc987", intensity: 0.95, radius: 17, profile: "bulb", halo: { strength: 0.6, radius: 2.2 }, when: cond.flag("power") },
  ] },
  atmosphere: [HAZE],
  overlays: [wheel("wheel-coughs", 9, cond.all(cond.flag("wheel.turns"), cond.not(cond.flag("power")))), wheel("wheel-turns", 15, cond.flag("power"))],
  planes: [
    // One sky for the door and another one for the window, with its moon.
    ...night(hall, [130, 60], 127, [50, 70]).filter(({ id }) => id !== "clouds-near"), { ...night(hall, [262, 64], 0, [0, 0])[0]!, id: "window" }, { ...night(hall, [0, 0], 0, [52, 0])[1]!, id: "window-clouds", rect: hall.rect(230, 62, LONG, 60) },
    front("engine-room"), near(hall, "near-engine", 0.42),
    thing(hall, "lamp", "lamp", 161, 60, [18, 41], 139), thing(hall, "radio", "radio", 225, 106, [56, 47], 139), thing(hall, "stool", "stool", 265, 156, [24, 24]),
  ],
  onEnter: [branch(cond.not(cond.flag("room.seen")), ...scripted(act.setFlag("room.seen"), act.walkTo(hall.at(60, 154)), act.face("south"), say("room.enter"), act.wait(200), sound("static"), act.wait(700), act.face("east"), say("radio.call", CAPTAIN)))],
  hotspots: [
    hall.spot({ id: "stool", name: "name.stool", box: [250, 128, 280, 157], foot: 156, stand: [244, 156], facing: "east", use: [otherwise(say("room.stool"))] }),
    hall.spot({ id: "generator", name: "name.generator", box: [58, 58, 162, 138], foot: 139, stand: [118, 145], facing: "north", use: [
      branch(cond.flag("power"), act.face("south"), say("room.running")),
      branch(cond.flag("fused"), ...scripted(robot("punch-north"), sound("clank"), act.setFlag("wheel.turns"), sound("cough"), act.wait(900), act.setFlag("wheel.turns", false), act.face("south"), say("room.cough"), act.face("north"), robot("punch-north"), sound("clank"), act.wait(120), robot("punch-north"), sound("clank"),
        act.setFlag("power"), sound("motor"), act.wait(700), act.face("south"), robot("hop"), say("room.purr"))),
      otherwise(...scripted(robot("punch-north"), sound("clank"), act.setFlag("wheel.turns"), act.wait(700), act.setFlag("wheel.turns", false), act.face("south"), robot("no"), say("room.dead"))),
    ] }),
    hall.spot({ id: "fusebox", name: "name.fusebox", box: [166, 60, 202, 100], foot: 140, stand: [182, 145], facing: "north", use: [
      branch(cond.flag("fused"), say("room.fused")),
      branch(cond.hasItem("fuse"), ...scripted(robot("punch-north"), act.removeItem("fuse"), act.setFlag("fused"), sound("zap"), act.wait(300), act.face("south"), robot("thumbs-up"), say("room.fits"))),
      otherwise(...scripted(act.wait(300), act.setFlag("fuse.needed"), act.face("south"), robot("no"), say("room.fuse"))),
    ] }),
    hall.spot({ id: "radio", name: "name.radio", box: [194, 62, 256, 138], foot: 140, stand: [222, 146], facing: "north", use: [branch(cond.flag("radio.off"), act.face("south"), say("room.silent")), branch(cond.all(cond.flag("radio.met"), cond.flag("fuse.needed")), sound("static"), act.startDialogue("captain.only")), branch(cond.flag("radio.met"), sound("static"), act.startDialogue("captain.again")), otherwise(sound("static"), act.startDialogue("captain.call"))] }),
    hall.spot({ id: "stairs", name: "name.stairs", box: [262, 8, 320, 144], foot: 143, stand: [292, 147], facing: "north", use: [
      branch(cond.flag("power"), ...scripted(act.changeScene(LANTERN_ROOM, TOP_STAIRS, { transition: "fade", ms: 500 }))), otherwise(act.face("south"), say("room.stairs")),
    ] }),
    hall.spot({ id: "outside", name: "name.outside", box: [2, 36, 54, 142], foot: 143, stand: [24, 146], facing: "south", use: [otherwise(say("room.outside"))] }),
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
const top = room(352, 198), SHIP: [number, number] = [86, 81], SHIP_AT: [number, number] = [272, 100], SHIP_DEPTH = -0.5, TURN = 9, AWAY = 44;
const eastwards = afloat(top, "near-east", ...SHIP_AT, SHIP);
/** On seeing the light she comes about, and then goes out to sea. */
const turning: SceneSpriteAnimation = { fps: 2.5, loop: false, next: "east", frames: Array.from({ length: TURN }, (_, i) => ({ image: image(`ship/near-turn-${i}`), rect: top.on(...SHIP_AT, SHIP) })) };
const leaving: SceneSpriteAnimation = { fps: 5, loop: false, frames: Array.from({ length: AWAY }, (_, i) => { const { image: drawn, rect: [x, y, w, h] } = eastwards.frames[i % eastwards.frames.length]!; return { image: drawn, rect: [x + (i * 3) / top.size[0], y, w, h] }; }) };
const lit = cond.flag("lens");
const lanternRoom: GameSceneConfig = {
  ...top.base, id: LANTERN_ROOM, label: "scene.lantern-room", background: image("sky"), playerSpawn: top.at(92, 152),
  ground: top.floor([[82, 146], [312, 146], [312, 176], [8, 176], [8, 158], [80, 158]]),
  lighting: { ambient: { color: "#b3c4e2", intensity: 0.8 }, spriteShadows: SHADOWS, lights: [
    { id: "moon", kind: "point", position: top.light(30, 28, 160), color: "#bcd2ff", intensity: 0.6, radius: 22, affects: { scenery: false }, when: cond.not(lit) },
    { id: "lens", kind: "point", position: top.light(161, 78, 150), color: "#ffe2a0", intensity: 0.6, radius: 20, halo: { strength: 0.3, radius: 3 }, when: lit },
    { id: "flicker", kind: "point", position: top.light(161, 78, 150), color: "#ffcf80", intensity: 0.6, radius: 10, when: cond.all(cond.flag("lens.trying"), cond.not(lit)) },
  ] },
  atmosphere: [HAZE],
  sprites: [
    { id: "ship", animation: "afloat", depth: SHIP_DEPTH, animations: { afloat: afloat(top, "near-west", ...SHIP_AT, SHIP), turning, east: eastwards, leaving }, when: cond.not(cond.flag("ship.gone")) },
  ],
  planes: [
    ...night(top, [36, 32], 85, [14, 26]), { id: "rocks", image: image("rocks-0"), rect: top.on(30, 101, ROCKS[0]), depth: -0.62, group: OUTSIDE, receivesLight: false }, { id: "rocks-small", image: image("rocks-2"), rect: top.on(96, 98, ROCKS[2]), depth: -0.62, group: OUTSIDE, receivesLight: false },
    front("lantern-room"), near(top, "near-lantern", 0.45),
  ],
  onEnter: [branch(cond.not(cond.flag("top.seen")), ...scripted(act.setFlag("top.seen"), act.walkTo(top.at(112, 156)), act.face("north"), act.wait(300), say("top.enter")))],
  hotspots: [
    top.spot({ id: "lever", name: "name.lever", box: [206, 82, 242, 142], foot: 143, stand: [224, 149], facing: "north", when: cond.not(lit), use: [otherwise(...scripted(
      robot("punch-north"), sound("click"), act.setFlag("lens.trying"), sound("cough"), act.wait(500), act.setFlag("lens.trying", false), act.wait(250), act.setFlag("lens.trying"), act.wait(180), act.setFlag("lens.trying", false), act.face("south"), say("top.come-on"),
      act.face("north"), robot("punch-north"), sound("clank"), act.setFlag("lens.trying"), act.wait(300), act.setFlag("lens.trying", false), say("top.now"), robot("punch-north"), sound("clank"), act.wait(150), sound("zap"), act.setFlag("lens"), sound("success"), act.wait(900),
      act.face("south"), robot("hop"), say("top.light"), act.walkTo(top.at(262, 158)), act.face("north"), act.wait(1200), act.animate("ship", "turning"), say("top.turns"), sound("horn"), act.wait(1500), act.setFlag("ship.signals"), sound("blink"), act.wait(1600), say("top.signals"), act.wait(1600), act.setFlag("ship.signals", false), say("top.thanks"),
      act.animate("ship", "leaving"), act.face("east"), robot("wave-east"), robot("wave-east"), sound("horn"), act.wait(1800), act.setFlag("ship.gone"), act.walkTo(top.at(200, 160)), act.face("south"), say("top.awake"), sound("success"), robot("dance"), robot("dance"), robot("sit-down"), pose("sitting"), act.wait(900), act.emit(END),
    ))] }),
    top.spot({ id: "lens", name: "name.lens", box: [120, 8, 202, 142], foot: 142, stand: [161, 149], facing: "north", use: [otherwise(say("top.lens"))] }),
    top.spot({ id: "hatch", name: "name.hatch", box: [10, 104, 78, 152], foot: 153, stand: [84, 156], facing: "west", use: [otherwise(act.face("south"), say("top.hatch"))] }),
    { id: "window", label: "name.window", ...top.kit.boxOver(204 * top.scale, 18 * top.scale, 318 * top.scale, 96 * top.scale, 132 * top.scale), visibleWhen: cond.not(lit), verbs: { use: [otherwise(act.face("north"), say("top.ship"))] } },
  ],
};

const item = (id: string): GameItemConfig => ({ id, name: `name.${id}`, spriteUrl: image(`${id}-item`), interactionRules: {}, defaultRule: { outcome: "return" } });
export const LAST_LIGHT: GameContent = { scenes: [pier, engineRoom, lanternRoom], items: [item("oil"), item("fuse")], dialogues: captain };
export const ROOMS: Record<string, Room> = { [PIER]: quay, [ENGINE_ROOM]: hall, [LANTERN_ROOM]: top };
/** Where the voice that is not the robot's comes from, in pixels of its room. */
export const VOICES: Record<string, [number, number]> = { [CAPTAIN]: [283, 72] };
/** The middle of the lens, from which the beam comes out, and the lamp of the ship when she says thank you. */
export const LENS: [number, number] = [177, 84], SIGNAL: { at: [number, number]; depth: number } = { at: [272, 84], depth: SHIP_DEPTH };
