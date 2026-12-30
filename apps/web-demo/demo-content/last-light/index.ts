// "The Last Light": a robot falls asleep, a lighthouse goes dark, and a ship is coming. Three rooms and a close-up, everything as data. What is seen is 320 x 180; the rooms are somewhat
// bigger, and the camera goes with the robot over them, with the sky, the clouds, the sea and what is close by each at its own pace.
//
// Pier: jump the gap, get the oil, open the door -> engine room: the only fuse left is the one of the radio -> lantern room: light it.
import { act, branch, cond, dialogue, otherwise, sceneAuthoring, type Action, type Branch, type Condition, type GameContent, type GameItemConfig, type GameSceneConfig, type GameSceneHotspot, type SceneLight, type SceneOverlay, type ScenePlane, type PrecipitationSplash, type SceneSprite, type SceneSpriteAnimation, type SceneWeather, type WeatherMoon } from "@pointclick-engine/engine-core";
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
    spot: ({ id, name, box: [x0, y0, x1, y1], foot, stand, facing, use, go, open, when }: Spot): GameSceneHotspot =>
      ({ id, label: name, ...(go ? { cursor: [{ name: `go-${go}`, ...(open ? { when: open } : {}) }] } : {}), ...kit.boxOver(of(x0), of(y0), of(x1), of(y1), of(foot)), approach: kit.standAt(of(stand[0]), of(stand[1])), approachExact: true, approachFacing: facing, verbs: { use }, ...(when ? { visibleWhen: when } : {}) }),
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

export const PIER = "pier", ENGINE_ROOM = "engine-room", LANTERN_ROOM = "lantern-room", FUSE_BOX = "fuse-box", LOOKOUT = "lookout", START = PIER;
/** Sounds and the end go to the page as events. */
export const SOUND = "last-light.sound", END = "last-light.end";
export type Sound = "horn" | "clank" | "creak" | "jump" | "click" | "cough" | "motor" | "zap" | "static" | "success" | "blink" | "rattle" | "bell";
export const CAPTAIN = "captain";

const say = (key: TextKey, speaker?: string) => act.say(key, speaker), sound = (name: Sound) => act.emit(SOUND, name), robot = (clip: string) => act.animate("player", clip, { wait: true }), pose = (name: string) => act.setFlag("robot.pose", name);
/** A blow, and what happens when it lands: the arm is at its longest half way through. */
const punch = (way: "north" | "west", ...lands: Action[]): Action[] => [act.animate("player", `punch-${way}`), act.wait(330), ...lands, act.wait(380)];
/** To another room through black, where `meanwhile` happens: he is already looking where he goes when he is seen. */
const into = (room: string, spot: [number, number, number], ...meanwhile: Action[]): Action[] => [act.cover("fade", 500), act.changeScene(room, spot), ...meanwhile, act.uncover()];
/** Nobody interrupts what goes in between. */
const scripted = (...actions: Action[]): Action[] => [act.lockInput(true), ...actions, act.lockInput(false)];

const image = (name: string) => `${ROOT}/${name}.png`;
type Spot = { id: string; name: TextKey; box: [number, number, number, number]; foot: number; stand: [number, number]; facing: "north" | "south" | "west" | "east"; use: Branch[]; /** One goes somewhere by it, that way; if not, it is used. */ go?: "up" | "right" | "down" | "left"; /** Until then it does not look like a way anywhere: that would give the story away. */ open?: Condition; when?: GameSceneHotspot["visibleWhen"] };

// ── What is drawn ──
/** What the script measured (`scripts/last-light-art.mjs`). */
const WHEEL: [number, number, number, number] = [73, 86, 53, 69], ROCKS: [[number, number], [number, number], [number, number]] = [[96, 47], [70, 29], [53, 22]];
const OUTSIDE = "outside", NIGHT: [number, number] = [448, 252], SEA: [number, number] = [448, 129], LONG = 896;
/** A piece of furniture, lit like the room: whoever walks behind the row where it stands is covered by it. */
const thing = ({ on, kit, scale }: Room, id: string, name: string, x: number, y: number, size: [number, number], foot = y, when?: Condition): ScenePlane => ({ id, image: image(name), rect: on(x, y, size), depth: 0, baseZ: kit.floorZ(foot * scale), ...(when ? { when } : {}) });
/**
 * The night, from far to near: the sky with its moon at `moon`, two belts of clouds that go by, and the sea from the row `horizon` down. In pixels of the room.
 */
const night = ({ rect }: Room, moon: [number, number], horizon: number, clouds: [number, number]): ScenePlane[] => {
  const far = (id: string, depth: number, place: [number, number, number, number], drift?: number): ScenePlane => ({ id, image: image(id === "sky" ? "night" : id), rect: rect(...place), depth, group: OUTSIDE, receivesLight: false, ...(drift ? { drift: [drift, 0] } : {}) });
  return [
    far("sky", -0.94, [moon[0] - 71, moon[1] - 32, ...NIGHT]), far("clouds-far", -0.88, [-60, clouds[0], LONG, 60], -0.0035), far("clouds-near", -0.78, [-60, clouds[1], LONG, 100], -0.009),
    far("sea", -0.7, [-48, horizon, ...SEA]), far("waves", -0.68, [-60, horizon, LONG, SEA[1]], 0.005),
    // Two banks of mist: behind the small rocks, and between them and the large ones.
    far("mist-far", -0.67, [-60, horizon - 22, LONG, 36], -0.004), far("mist-near", -0.62, [-40, horizon - 20, LONG, 40], 0.007),
  ];
};
/** Close to the camera: it goes by faster than the room, and no lamp reaches it. */
const near = ({ rect, size: [w, h] }: Room, name: string, depth: number): ScenePlane => ({ id: name, image: image(name), rect: rect((w - NIGHT[0]) / 2, (h - NIGHT[1]) / 2, ...NIGHT), depth, receivesLight: false });
/** The room itself, with its holes. */
const front = (name: string): ScenePlane => ({ id: "room", image: image(name), depth: 0 });
/** Rocks at `x`, `y`, before the waves of the open sea, and with their own breaking at their feet. They go with the swell of the ship, but not at its same pace. */
const rocks = ({ on }: Room, id: string, n: 0 | 1 | 2, x: number, y: number, fps: number): SceneSprite => ({ id, animation: "breaking", depth: n ? -0.65 : -0.59, animations: { breaking: { fps, loop: true, frames: Array.from({ length: 8 }, (_, i) => ({ image: image(`rocks/${n}-${i}`), rect: on(x, y, ROCKS[n]) })) } } });
/** A ship that rides the waves: she leans with them, and goes down and up behind the water. `strip` is one of those the script draws. */
const afloat = ({ on }: Room, strip: string, x: number, y: number, size: [number, number]): SceneSpriteAnimation => ({ fps: 4, loop: true, frames: Array.from({ length: 8 }, (_, i) => ({ image: image(`ship/${strip}-${i}`), rect: on(x, y, size) })) });
/** A hint of shadow under him, without an edge. */
const SHADOWS = { strength: 0.2, softness: 1, contact: 0.3, contactSize: 0.62, contactSoftness: 1 };
/** Between the clouds, a few stars; and, if one is patient, one that falls. */
const STARS = { amount: 0.34, height: 0.52, color: "#cfe0f2", shooting: { intervalSec: 38, seed: 3 } };
/** The moon of a room, in its pixels. Its light reaches the same everywhere. */
const moonAt = ({ size: [w, h] }: Room, x: number, y: number, radius = 27.4): WeatherMoon => ({ at: [x / w, y / h], radius: radius / h, glow: 104 / h });
/** Now and then there is lightning behind the ship and the rocks. In the rooms, a light with the same storm comes in with it. */
export const BOLTS = { intervalSec: 13, seed: 4 }, LIGHTNING = { color: "#b9d4f2", strength: 0.42, depth: -0.71, ...BOLTS };
/** `left`: how much of the flash stays, dying out. */
const bolt = (position: SceneLight["position"], intensity: number, radius: number, left: number): SceneLight => ({ id: "bolt", kind: "point", position, color: "#c3daf7", intensity, radius, hardness: 0.7, profile: "storm", profileParams: { ...BOLTS, strength: left, afterglowSec: 1.1 } });
/** The storm, seen from indoors: it only falls out there, behind the walls and the glass. */
const storm = (moon: WeatherMoon): SceneWeather[] => [{ stars: STARS, moon, lightning: LIGHTNING, precipitation: { kind: "rain", intensity: 0.22, layers: [{ depth: -0.75, amount: 0.8 }, { depth: -0.3, amount: 0.6 }] }, wind: -0.35 }];
/** The mist belongs outside: indoors, only what is seen through the glass has it. */
const HAZE = { group: OUTSIDE, fog: { color: "#27475a", density: 0.3, near: 0.55, far: 1 } };

// ── The pier ──
const quay = room(384, 216), { at } = quay, /** On the very threshold; and at the top of the hatch, from where he comes up. */ HALL_DOOR = room(384, 216).at(21, 140), TOP_STAIRS = room(352, 198).kit.standAt(86, 150);
const DOOR_OPEN = cond.flag("door", { equals: 5 });
/** Lubricating the hinges is permanent, even after the door has been closed again. */
const DOOR_OILED = cond.any(cond.flag("door.oiled"), cond.flag("door", { gte: 1 }));
const swingDoor = (open: boolean): Action[] => [sound("creak"), ...[...(open ? [1, 2, 3, 4, 5] : [4, 3, 2, 1, 0])].flatMap((step) => [act.setFlag("door", step), act.wait(100)]), sound("click")];
/** Whoever comes in by a door takes a couple of steps from its threshold; the first time, the room has its own way of doing it. */
const arrival = (to: ReturnType<typeof at>, facing: "south" | "east"): Branch => branch(cond.flag("arriving"), ...scripted(act.setFlag("arriving", false), act.wait(200), act.walkTo(to, { straight: true, through: true, pace: 0.8 }), act.face(facing)));
const enterDoor = (): Action[] => [act.walkTo(at(283, 119), { straight: true, through: true, pace: .7 }), act.setFlag("arriving"), ...into(ENGINE_ROOM, HALL_DOOR, act.face("east"))];
/** The last place on each side with planks under both feet, on the row where he jumps. */
const DECK = 131, WEST_EDGE = 127, EAST_EDGE = 184, RUN_UP = 46;
/** He takes a run, leaps from the last whole plank, and lands on the other side, where he bends his legs for a moment. The camera does not let go of him. */
const jump = (east: boolean): Action[] => [
  act.lookAt("player", { ms: 500, wait: false }),
  act.walkTo(at(east ? WEST_EDGE - RUN_UP : EAST_EDGE + RUN_UP, DECK), { through: true }), act.face(east ? "east" : "west"), act.wait(250), pose("running"),
  act.walkTo(at(east ? WEST_EDGE : EAST_EDGE, DECK), { straight: true, through: true, pace: 2 }), sound("jump"), act.animate("player", east ? "jump-east" : "jump-west"),
  act.walkTo(at(east ? EAST_EDGE : WEST_EDGE, DECK), { straight: true, through: true, pace: 2 }), act.setFlag("pier.east", east), act.wait(330), pose("standing"), act.lookBack({ wait: false }),
];
/** Each blow leaves it a little further to the left, after a shake. */
const BARREL_AT: [number, number] = [244, 129], PUSH = 3, barrel: SceneSprite = (() => {
  const place = (pushed: number) => { const [x, ...rest] = quay.on(...BARREL_AT, [46, 44]); return [x - pushed * PUSH / quay.size[0], ...rest] as [number, number, number, number]; };
  const still = (pushed: number): SceneSpriteAnimation => ({ loop: true, frames: [{ image: image("barrel/still"), rect: place(pushed) }] }), hit = (pushed: number): SceneSpriteAnimation => ({ fps: 13, next: `pushed-${pushed + 1}`, frames: Array.from({ length: 7 }, (_, i) => ({ image: image(`barrel/hit-${i}`), rect: place(pushed) })) });
  return { id: "barrel", animation: "pushed-0", baseZ: quay.kit.floorZ(BARREL_AT[1] * quay.scale), animations: { "pushed-0": still(0), "hit-1": hit(0), "pushed-1": still(1), "hit-2": hit(1), "pushed-2": still(2) } };
})();
/** The oil can that comes off it: where its drawings go, from the script. */
const FALL: [number, number][] = [[273, 99], [271, 91], [268, 86], [265, 85], [262, 89], [260, 99], [258, 113], [257, 130], [256, 145], [255, 139], [254, 135], [253, 136], [252, 142], [251, 146], [251, 143], [251, 142], [251, 142], [251, 142], [251, 142], [251, 142], [251, 142]];
const can: SceneSprite = { id: "can", animation: "hidden", baseZ: quay.kit.floorZ(134 * quay.scale), animations: { hidden: { frames: [] }, fall: { fps: 16, frames: FALL.map(([x, y], i) => ({ image: image(`can/${i}`), rect: quay.rect(x, y, 23, 23) })) } }, when: cond.not(cond.flag("oil.fallen")) };
/** A piece of the picture, in pixels of the room, for the drops. */
const patch = (...points: [number, number][]): [number, number][] => points.map(([x, y]) => [x / quay.size[0], y / quay.size[1]]);
/** Where the rain hits: the planks, what is on them, and the water before and under the deck, always behind the mist that lies on it. */
const LANDS: PrecipitationSplash[] = [
  { area: patch([0, 147], [166, 147], [150, 156], [156, 165], [0, 165]), amount: 0.75, strength: 0.42, far: 0.7 }, { area: patch([262, 147], [384, 147], [384, 165], [270, 165], [258, 156]), amount: 0.75, strength: 0.42, far: 0.7 },
  // On the crate and the lid of the barrel, over them.
  { area: patch([26, 133], [52, 135], [62, 138], [36, 141], [22, 139]), amount: 1, strength: 0.42, baseZ: quay.kit.floorZ(131.2 * quay.scale) }, { area: patch([279, 114], [287, 112], [300, 112], [305, 114], [296, 117], [285, 117]), amount: 1.2, strength: 0.42, baseZ: quay.kit.floorZ(129.2 * quay.scale) },
  { kind: "ripple", area: patch([0, 128], [384, 128], [384, 150], [0, 150]), depth: -0.64, amount: 0.7, strength: 0.3, far: 0.12, color: "#5f9aa8" }, { kind: "ripple", area: patch([-20, 160], [404, 160], [404, 216], [-20, 216]), depth: -0.32, amount: 0.5, strength: 0.34, far: 0.45, color: "#7fb4c0" },
];
const pier: GameSceneConfig = {
  ...quay.base, id: PIER, label: "scene.pier", background: image("night"), playerSpawn: at(80, 134.8),
  ground: { ...quay.floor([[8, 122.6], [136, 122.6], [136, 125], [308, 125], [308, 135], [8, 135]]), areas: [
    { id: "gap", outline: quay.area(WEST_EDGE + 2, 118, EAST_EDGE - 2, 142), blocked: true },
    // The planks closest to the camera are the shortest ones.
    { id: "splinters", outline: quay.area(EAST_EDGE - 4, 132.4, 200, 142), blocked: true },
    // What stands on the deck: there is room to go behind the crate, and not behind the barrel, which ends up a little further to the left.
    { id: "crate", outline: quay.area(0, 124.6, 60, 131.6), blocked: true }, { id: "barrel", outline: quay.area(210, 118, 270, 130.5), blocked: true },
    // Each side on its own: a click on the other one leaves him at the edge instead of nowhere.
    { id: "east", outline: quay.area(EAST_EDGE - 2, 118, 316, 142), blocked: true, when: cond.not(cond.flag("pier.east")) }, { id: "west", outline: quay.area(0, 118, WEST_EDGE + 2, 142), blocked: true, when: cond.flag("pier.east") },
  ] },
  lighting: { ambient: { color: "#a9bde0", intensity: 0.7 }, spriteShadows: SHADOWS, lights: [
    { id: "night", kind: "point", position: quay.light(50, 24, 150), color: "#bcd2ff", intensity: 0.3, radius: 34, affects: { scenery: false } },
    // The moon is behind him, on the left: it draws his edge, less and less the closer he is to the lighthouse, while no cloud covers it.
    ...[1, 2, 3].map((n): SceneLight => ({ id: `moon-${n}`, kind: "point", position: quay.light(40, 10, 112), color: "#b9d2f2", intensity: 0.3, radius: 36, affects: { scenery: false }, when: cond.flag("moon", { gte: n }) })),
    // And a little of it on his body, on what looks that way.
    ...[2, 3].map((n): SceneLight => ({ id: `moon-side-${n}`, kind: "point", position: quay.light(-12, 78, 137), color: "#c4d8f4", intensity: 0.26, radius: 21, castShadows: false, affects: { scenery: false }, when: cond.flag("moon", { gte: n }) })),
  ] },
  overlays: [1, 2, 3, 4, 5].map((n) => ({ id: `door-${n}`, image: image(`door/${n}`), rect: quay.rect(312, 58, 56, 90), when: cond.flag("door", { equals: n }) })),
  atmosphere: [{ ...HAZE, exposure: 0.8, saturation: 0.82 }],
  weather: [{ stars: STARS, moon: moonAt(quay, 62, 34), mist: { color: "#7f9fb2", density: 0.12, scale: 1.5, height: 0.45 }, precipitation: { kind: "rain", intensity: 0.2, layers: [{ depth: -0.8, amount: 0.7 }, { depth: -0.4, amount: 0.5 }, { depth: 0.25, amount: 0.5 }], splashes: LANDS }, wind: -0.35, lightning: { strength: 0.04, intervalSec: 16 } }],
  sprites: [
    rocks(quay, "rocks", 0, 152, 98, 4), rocks(quay, "rocks-small", 1, 100, 95, 3),
    { id: "boat", animation: "afloat", depth: -0.61, animations: { afloat: afloat(quay, "far-west", 203, 94, [38, 29]) } },
    barrel, can,
  ],
  planes: [
    ...night(quay, [62, 34], 105, [22, 48]),
    // Under the deck and behind its posts, close to the water: it goes by faster than the mist of the rocks.
    { id: "mist-pier", image: image("mist-pier"), rect: quay.rect(-60, 152, LONG, 58), depth: -0.3, group: OUTSIDE, receivesLight: false, drift: [-0.01, 0] },
    front("pier"), near(quay, "near-pier", 0.5),
    thing(quay, "crate", "crate", 34, 131, [40, 26]),
    thing(quay, "oil", "oil", 218, 134, [7, 15], 134, cond.all(cond.flag("oil.fallen"), cond.not(cond.flag("oil.taken")))),
  ],
  onEnter: [branch(cond.not(cond.flag("awake")), ...scripted(
    // First, the ship: she sounds her horn, and it takes us to him, in pieces on the planks. The next one makes them rattle, and then they find each other.
    act.lookAt("boat", { ms: 0, zoom: 1.9 }), act.face("south"), pose("asleep"), act.wait(1900), sound("horn"), act.wait(1300), act.lookAt("player", { ms: 2000 }), act.wait(500), say("pier.zzz"), sound("horn"), act.wait(900), pose("shaking"), ...[0, 1, 2, 3].flatMap(() => [sound("rattle"), act.wait(260)]), pose("asleep"), act.wait(500), say("pier.wake"), pose("shaking"), sound("rattle"), act.wait(420),
    pose("standing"), robot("wake-up"), act.wait(350), act.face("east"), act.wait(250), act.lookAt("boat", { ms: 900 }), act.wait(900), act.lookAt("player", { ms: 900 }), say("pier.ship"), act.face("south"), robot("no"), say("pier.dark"), robot("hop"), say("pier.go"), act.setFlag("awake"),
  )), arrival(at(283, 128), "south")],
  hotspots: [
    quay.spot({ id: "barrel", name: "name.barrel", box: [224, 86, 262, 131], foot: 129, stand: [271, 131], facing: "west", when: cond.flag("pier.east"), use: [
      branch(cond.flag("oil.taken"), say("pier.dent")),
      otherwise(...scripted(say("pier.barrel"), ...punch("west", sound("clank"), act.animate("barrel", "hit-1")), act.wait(150), ...punch("west", sound("clank"), act.animate("barrel", "hit-2"), act.animate("can", "fall")),
        // It hits the deck half a second later, and again.
        act.wait(120), sound("clank"), act.wait(310), sound("click"), act.wait(560), act.setFlag("oil.fallen"), act.wait(250), act.walkTo(at(222, 134)), act.setFlag("oil.taken"), act.giveItem("oil"), sound("click"), robot("thumbs-up"), say("pier.oil"))),
    ] }),
    quay.spot({ id: "door", go: "up", open: DOOR_OILED, name: "name.door", box: [262, 52, 304, 121], foot: 122, stand: [283, 126], facing: "north", when: cond.flag("pier.east"), use: [
      branch(DOOR_OPEN, ...scripted(...enterDoor())),
      branch(DOOR_OILED, ...scripted(act.setFlag("door.oiled"), ...swingDoor(true), ...enterDoor())),
      branch(cond.hasItem("oil"), ...scripted(say("pier.oiled"), act.removeItem("oil"), act.setFlag("door.oiled"), sound("click"), robot("yes"), act.face("north"), ...punch("north"), ...swingDoor(true), act.wait(200), ...enterDoor())),
      otherwise(...scripted(...punch("north", sound("clank")), act.wait(150), ...punch("north", sound("clank")), act.face("south"), robot("no"), say("pier.rusty"))),
    ] }),
    quay.spot({ id: "gap-east", go: "right", name: "name.gap", box: [124, 100, 202, 146], foot: 138, stand: [WEST_EDGE - RUN_UP, DECK], facing: "east", when: cond.not(cond.flag("pier.east")), use: [
      branch(cond.not(cond.flag("jumped")), ...scripted(say("pier.gap"), ...jump(true), act.setFlag("jumped"), act.face("south"), robot("thumbs-up"), say("pier.jumped"))), otherwise(...scripted(...jump(true))),
    ] }),
    quay.spot({ id: "gap-west", go: "left", name: "name.gap", box: [124, 100, 202, 146], foot: 138, stand: [EAST_EDGE + RUN_UP, DECK], facing: "west", when: cond.flag("pier.east"), use: [otherwise(...scripted(...jump(false)))] }),
    quay.spot({ id: "crate", name: "name.crate", box: [12, 102, 56, 132], foot: 131, stand: [64, 131], facing: "west", when: cond.not(cond.flag("pier.east")), use: [otherwise(say("pier.crate"))] }),
    // From wherever he is: it is only looking.
    { id: "boat", label: "name.boat", ...quay.kit.boxOver(188 * quay.scale, 64 * quay.scale, 220 * quay.scale, 94 * quay.scale, 122 * quay.scale), verbs: { use: [otherwise(act.face("north"), say("pier.boat"))] } },
  ],
};

// ── The engine room ──
const hall = room(384, 216), detail = room(...FRAME);
/** Before the fuse box, in the room; and he himself, out of sight, while it is seen from close by. */
const AT_THE_BOX = hall.at(182, 145), BESIDE = detail.at(160, 170);
/** The flywheel inside its rim, in pixels of the room. While it is still, one of its frames is the painting itself. */
const TURNING = [0, 1, 2, 3, 4, 5].map((i) => image(`wheel-${i}`));
const wheel = (id: string, fps: number, when: Condition): SceneOverlay => ({ id, image: TURNING[0]!, rect: hall.rect(...WHEEL), animation: { frames: TURNING, fps }, when });
/** The fuse in its place, as small as it is seen from the room. */
const FUSE_IN: [number, number, number, number] = [209, 98, 11, 4];
/** A moon, where its light falls and the clouds that go by it. `window`: the hole it comes in by; without one, it is out in the open. In pixels of the room. */
export type Moon = { window?: { at: [number, number]; radius: number }; /** How bright it is, 1 by default. */ shine?: number; /** Out in the open: the drawing it falls on, the rows of it that are lit, and what stands on it: from which column to which, down to a row. */ deck?: { image: string; rows: [number, number]; posts: { columns: [number, number][]; foot: number } }; floor: [number, number]; moon: { at: [number, number]; radius: number; depth: number }; clouds: { image: string; at: [number, number]; depth: number; drift: number }[] };
const MOON = { shine: 1.3, window: { at: [274, 74], radius: 20 }, floor: [206, 180], moon: { at: [275, 68], radius: 17, depth: -0.94 }, clouds: [{ image: image("clouds-far"), at: [230, 62], depth: -0.88, drift: -0.0035 }] } satisfies Moon;
export const MOONS: Record<string, Moon> = {
  [ENGINE_ROOM]: MOON,
  [PIER]: { deck: { image: image("pier"), rows: [145, 167], posts: { columns: [[9, 23], [131, 145], [244, 257], [373, 384]], foot: 149 } }, floor: [150, 160], moon: { at: [62, 34], radius: 27, depth: -0.94 }, clouds: [{ image: image("clouds-far"), at: [-60, 22], depth: -0.88, drift: -0.0035 }, { image: image("clouds-near"), at: [-60, 48], depth: -0.78, drift: -0.009 }] },
};
const MOON_FROM = hall.light(MOON.window.at[0] / hall.scale, MOON.window.at[1] / hall.scale, 139), MOON_TO = hall.at(MOON.floor[0] / hall.scale, MOON.floor[1] / hall.scale);
/** The door of the fuse box swings through `box`, from 0 to 5. */
const BOX_OPEN = cond.flag("box", { equals: 5 });
/** Before the first tread of the spiral stairs, in pixels of the room. */
const STAIRS: [number, number] = [320, 172];
/** The radio on the table, with its microphone. Its dial glows like a small flame until its fuse is taken out. */
const RADIO: [number, number, [number, number]] = [225, 106, [74, 30]], RADIO_ON = cond.not(cond.flag("radio.off"));
const engineRoom: GameSceneConfig = {
  ...hall.base, id: ENGINE_ROOM, label: "scene.engine-room", background: image("night"), playerSpawn: hall.at(24, 146),
  ground: hall.floor([[14, 143], [300, 143], [312, 152], [312, 176], [8, 176], [8, 150]]),
  lighting: { ambient: { color: "#8199bd", intensity: 0.15 }, spriteShadows: SHADOWS, lights: [
    // What the night gives through the open door, less and less towards the other side. With it shut, the only light is that of the window.
    { id: "doorlight", kind: "point", position: hall.light(24, 84, 156), color: "#9db9e2", intensity: 0.42, radius: 48, hardness: 0.5, castShadows: false, when: cond.all(cond.flag("door", { gte: 1 }), cond.not(cond.flag("power"))) },
    { id: "powered", kind: "point", position: hall.light(161, 90, 176), color: "#b4c0d2", intensity: 0.34, radius: 80, hardness: 0.4, castShadows: false, when: cond.flag("power") },
    // Through the round window, like the moon.
    bolt(hall.light(MOON.window.at[0] / hall.scale - 6, MOON.window.at[1] / hall.scale + 10, 156), 1.2, 34, 0.3),
    { id: "moonlight", kind: "point", position: hall.light(18, 100, 150), color: "#a9c8ff", intensity: 0.75, radius: 13, affects: { scenery: false }, when: cond.all(cond.flag("door", { gte: 1 }), cond.not(cond.flag("power"))) },
    { id: "radio", kind: "point", position: hall.light(225, 94, 143), color: "#ff7a22", intensity: 0.26, radius: 6, profile: "flame", castShadows: false, halo: { strength: 0.12, radius: 0.9 }, when: RADIO_ON },
    // It comes from behind him: it only draws his edge (`rimLight`), and sends his shadow forwards.
    ...[1, 2, 3].map((n): SceneLight => ({ id: `moon-${n}`, kind: "spot", position: MOON_FROM, direction: [0, 1, 2].map((k) => MOON_TO[k]! - MOON_FROM[k]!) as [number, number, number], angle: 0.62, softness: 0.5, color: "#bcd8f5", intensity: 0.5, radius: 30, affects: { scenery: false }, when: cond.all(cond.flag("moon", { gte: n }), cond.not(cond.flag("power"))) })),
    // With the bulb, the whole room comes back.
    { id: "warmth", kind: "point", position: hall.light(161, 74, 160), color: "#ffcf9a", intensity: 0.42, radius: 34, hardness: 0.6, castShadows: false, when: cond.flag("power") },
    { id: "bulb", kind: "point", position: hall.light(161, 60, 160), color: "#ffc987", intensity: 0.95, radius: 17, profile: "bulb", halo: { strength: 0.6, radius: 2.2 }, when: cond.flag("power") },
  ] },
  // What is seen through its door is out in the moonlight.
  atmosphere: [{ ...HAZE, exposure: 3.4, tint: { color: "#8fc3dd", strength: 0.12 }, fog: { color: "#6fa9c2", density: 0.6, near: 0.4, far: 0.95 } }], weather: storm(/* Through a small window, it is smaller. */ moonAt(hall, 275, 68, 17.4)),
  overlays: [
    { id: "without-door-light", image: image("engine-room-shut"), rect: hall.rect(0, 0, 384, 216), when: cond.not(cond.flag("door", { gte: 1 })) },
    ...[0, 1, 2, 3, 4, 5].map((step): SceneOverlay => ({ id: `inside-door-${step}`, image: image(`door-inside/${step}`), rect: hall.rect(0, 35, 70, 144), when: step ? cond.flag("door", { equals: step }) : cond.not(cond.flag("door", { gte: 1 })) })),
    { id: "box-shut", image: image("box/room"), rect: hall.rect(196, 68, 54, 58), when: cond.not(BOX_OPEN) }, { id: "fuse-in", image: image("fuse-in"), rect: hall.rect(...FUSE_IN), when: cond.flag("fused") }, wheel("wheel-coughs", 9, cond.all(cond.flag("wheel.turns"), cond.not(cond.flag("power")))), wheel("wheel-turns", 15, cond.flag("power"))],
  // It shines by itself: the light of the room does not touch it.
  sprites: [{ id: "radio-glow", animation: "on", baseZ: hall.kit.floorZ(139.5 * hall.scale), animations: { on: { loop: true, frames: [{ image: image("radio-glow"), rect: hall.on(...RADIO) }] } }, when: RADIO_ON }],
  planes: [
    // One sky for the door and another one for the window, with its moon.
    ...night(hall, [130, 60], 127, [74, 34]).filter(({ id }) => !id.startsWith("mist")), { ...night(hall, [262, 64], 0, [0, 0])[0]!, id: "window" }, { ...night(hall, [0, 0], 0, [52, 0])[1]!, id: "window-clouds", rect: hall.rect(230, 62, LONG, 60) },
    // What is left of the pier out there, with the mist that comes up to the door before and behind it.
    { id: "mist-door", image: image("mist-near"), rect: hall.rect(-60, 92, LONG, 40), depth: -0.5, group: OUTSIDE, receivesLight: false, drift: [0.006, 0] }, { id: "doorway", image: image("doorway"), rect: hall.rect(-33, 44, 96, 128), depth: -0.16, group: OUTSIDE },
    { id: "mist-step", image: image("mist-near"), rect: hall.rect(-60, 128, LONG, 40), depth: -0.14, group: OUTSIDE, receivesLight: false, drift: [-0.008, 0] },
    front("engine-room"),
    near(hall, "near-engine", 0.42),
    thing(hall, "lamp", "lamp", 161, 60, [18, 41], 139), thing(hall, "radio", "radio", ...RADIO, 139), thing(hall, "stool", "stool", 265, 156, [26, 26]),
  ],
  onEnter: [branch(cond.not(cond.flag("room.seen")), ...scripted(act.setFlag("room.seen"), act.setFlag("arriving", false), act.wait(250), act.walkTo(hall.at(22, 147), { straight: true, through: true, pace: 0.8 }), act.walkTo(hall.at(60, 154)), act.face("south"), say("room.enter"), act.wait(200), sound("static"), act.wait(700), act.face("east"), act.lookAt("radio", { ms: 900 }), say("radio.call", CAPTAIN))), arrival(hall.at(50, 145), "east")],
  hotspots: [
    hall.spot({ id: "stool", name: "name.stool", box: [250, 128, 280, 157], foot: 156, stand: [244, 156], facing: "east", use: [otherwise(say("room.stool"))] }),
    hall.spot({ id: "generator", name: "name.generator", box: [58, 58, 162, 138], foot: 139, stand: [118, 145], facing: "north", use: [
      branch(cond.flag("power"), act.face("south"), say("room.running")),
      branch(cond.flag("fused"), ...scripted(...punch("north", sound("clank"), act.setFlag("wheel.turns"), sound("cough")), act.wait(520), act.setFlag("wheel.turns", false), act.face("south"), say("room.cough"), act.face("north"), ...punch("north", sound("clank")), act.wait(120), ...punch("north", sound("clank"), act.setFlag("power"), sound("motor")), act.lookAt([0.5, 0.45], { ms: 600 }), act.wait(900), act.lookAt("player", { ms: 600 }),
        act.face("south"), robot("hop"), say("room.purr"))),
      otherwise(...scripted(...punch("north", sound("clank"), act.setFlag("wheel.turns")), act.wait(320), act.setFlag("wheel.turns", false), act.face("south"), robot("no"), say("room.dead"))),
    ] }),
    hall.spot({ id: "fusebox", name: "name.fusebox", box: [166, 60, 202, 100], foot: 140, stand: [182, 145], facing: "north", use: [
      otherwise(...scripted(act.wait(200), act.changeScene(FUSE_BOX, BESIDE, { transition: "fade", ms: 280 }))),
    ] }),
    hall.spot({ id: "radio", name: "name.radio", box: [194, 62, 256, 138], foot: 140, stand: [222, 146], facing: "north", use: [branch(cond.flag("radio.off"), act.face("south"), say("room.silent")), branch(cond.all(cond.flag("radio.met"), cond.flag("fuse.needed")), sound("static"), act.startDialogue("captain.only")), branch(cond.flag("radio.met"), sound("static"), act.startDialogue("captain.again")), otherwise(sound("static"), act.startDialogue("captain.call"))] }),
    hall.spot({ id: "stairs", go: "right", open: cond.flag("power"), name: "name.stairs", box: [262, 8, 320, 144], foot: 143, stand: [262, 148], facing: "east", use: [
      branch(cond.flag("power"), ...scripted(act.walkTo(hall.kit.standAt(...STAIRS), { straight: true, through: true, pace: 0.8 }), act.animate("player", "climb-up"), act.wait(1000), ...into(LANTERN_ROOM, TOP_STAIRS, act.face("east"), pose("below")))), otherwise(act.face("south"), say("room.stairs")),
    ] }),
    hall.spot({ id: "inside-door", name: "name.close-door", box: [2, 36, 54, 132], foot: 143, stand: [58, 151], facing: "west", when: DOOR_OPEN, use: [otherwise(...scripted(act.setFlag("door.oiled"), ...swingDoor(false)))] }),
    hall.spot({ id: "inside-door-closed", name: "name.open-door", box: [2, 36, 54, 132], foot: 143, stand: [58, 151], facing: "west", when: cond.not(DOOR_OPEN), use: [otherwise(...scripted(act.setFlag("door.oiled"), ...swingDoor(true)))] }),
    hall.spot({ id: "outside", go: "left", name: "name.outside", box: [7, 134, 48, 153], foot: 143, stand: [24, 146], facing: "north", when: DOOR_OPEN, use: [otherwise(...scripted(
      act.walkTo(HALL_DOOR, { straight: true, through: true, pace: .7 }), act.setFlag("pier.east"), pose("standing"), act.setFlag("arriving"), ...into(PIER, at(283, 119), act.face("south")),
    ))] }),
  ],
};

// ── The fuse box, from close by ──
/** Where the fuse goes, between its two clips, and its size. */
const CLIPS: [number, number] = [153, 81], FUSE: [number, number] = [56, 18];
const fuseAt = (up: number, aside = 0): SceneSpriteAnimation["frames"][number] => ({ image: image("fuse-close"), rect: detail.rect(CLIPS[0] - FUSE[0] / 2 + aside, CLIPS[1] - FUSE[1] / 2 - up, ...FUSE) });
const back = (...more: Action[]): Action[] => [act.changeScene(ENGINE_ROOM, AT_THE_BOX, { transition: "fade", ms: 280 }), ...more];
/** Something that is used from where one looks: nobody walks to it. */
const seen = (id: string, name: TextKey, [x0, y0, x1, y1]: Spot["box"], use: Branch[], when?: Condition): GameSceneHotspot => ({ id, label: name, ...detail.kit.boxOver(x0, y0, x1, y1, 170), verbs: { use }, ...(when ? { visibleWhen: when } : {}) });
/** The latch, the creak, and the door out of the way. */
const openBox: Action[] = [sound("click"), act.wait(220), sound("creak"), ...[1, 2, 3, 4, 5].flatMap((n) => [act.setFlag("box", n), act.wait(n === 1 ? 170 : 95)]), act.wait(250)];
const fuseBox: GameSceneConfig = {
  ...detail.base, camera: undefined, id: FUSE_BOX, label: "scene.fuse-box", background: image("fuse-box"), playerSpawn: BESIDE,
  ground: detail.floor([[20, 160], [300, 160], [300, 178], [20, 178]]),
  lighting: { ambient: { color: "#93a9c8", intensity: 0.4 }, lights: [
    // The bulb of the room.
    { id: "bulb", kind: "point", position: detail.light(60, 10, 170), color: "#ffdcae", intensity: 0.62, radius: 60, hardness: 0.5, castShadows: false, when: cond.flag("power") },
    { id: "spark", kind: "point", position: detail.light(...CLIPS, 170), color: "#d8f0ff", intensity: 1.6, radius: 9, when: cond.flag("fuse.spark") }] },
  overlays: [0, 1, 2, 3, 4].map((n) => ({ id: `box-${n}`, image: image(`box/${n}`), rect: detail.rect(0, 0, 320, 180), when: n ? cond.flag("box", { equals: n }) : cond.not(cond.any(...[1, 2, 3, 4, 5].map((k) => cond.flag("box", { equals: k })))) })).concat([
    // In its place it is part of the room, and takes its light.
    { id: "fuse-placed", image: image("fuse-lit"), rect: fuseAt(0).rect, when: cond.flag("fused") }, { id: "clips-over", image: image("clips-lit"), rect: detail.rect(126, 71, 53, 20), when: cond.flag("fused") },
  ]),
  sprites: [
    { id: "fuse", animation: "out", animations: { out: { frames: [] }, in: { fps: 14, next: "placed", frames: [fuseAt(46, 6), fuseAt(34, 5), fuseAt(24, 3), fuseAt(15, 2), fuseAt(8, 1), fuseAt(3), fuseAt(-2), fuseAt(-1), fuseAt(0)] }, placed: { loop: true, frames: [fuseAt(0)] } }, when: cond.not(cond.flag("fused")) },
    // The front of the clips, that holds it.
    { id: "clips", animation: "still", animations: { still: { loop: true, frames: [{ image: image("fuse-clips"), rect: detail.rect(126, 71, 53, 20) }] } }, when: cond.all(BOX_OPEN, cond.not(cond.flag("fused"))) },
  ],
  onEnter: [
    branch(cond.flag("fused"), act.wait(300), say("room.fused")), branch(cond.not(BOX_OPEN), act.wait(300), say("box.shut")), branch(cond.hasItem("fuse"), act.wait(300), say("box.here")),
    otherwise(act.wait(300), act.setFlag("fuse.needed"), say("room.fuse")),
  ],
  hotspots: [
    seen("latch", "name.latch", [74, 4, 228, 160], [branch(cond.hasItem("fuse"), ...scripted(...openBox, say("box.here"))), otherwise(...scripted(...openBox, act.setFlag("fuse.needed"), say("room.fuse")))], cond.not(BOX_OPEN)),
    seen("clips", "name.clips", [108, 38, 198, 128], [
      branch(cond.flag("fused"), say("room.fused")),
      branch(cond.hasItem("fuse"), ...scripted(act.removeItem("fuse"), act.animate("fuse", "in", { wait: true }), sound("click"), act.wait(120), act.setFlag("fused"), sound("zap"), act.setFlag("fuse.spark"), act.wait(90), act.setFlag("fuse.spark", false), act.wait(90), act.setFlag("fuse.spark"), act.wait(60), act.setFlag("fuse.spark", false), act.wait(500), say("room.fits"),
        ...back(act.wait(400), act.face("south"), robot("thumbs-up")))),
      otherwise(say("room.fuse")),
    ], BOX_OPEN),
    { ...seen("back", "name.back", [0, 0, 320, 180], [otherwise(...scripted(...back()))]), cursor: "go-down" },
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
const view = room(448, 252), top = room(352, 198), SHIP: [number, number] = [104, 85], SHIP_AT: [number, number] = [272, 102], SHIP_DEPTH = -0.5, TURN = 9, /** Until the last of her stern is out of the picture. */ AWAY = 46;
/** The coast out there, from its corner, in pixels of the room: a headland with its stacks, and a reef behind the lamp. They have their relief in `-normal`, for the beam. */
const FAR_OFF = -0.59;
export const COAST = [{ name: "headland", at: [-6, 57], size: [163, 54], depth: FAR_OFF }, { name: "reef", at: [168, 84], size: [101, 25], depth: FAR_OFF }] as const satisfies readonly { name: string; at: [number, number]; size: [number, number]; depth: number }[];
const stones: SceneSprite[] = COAST.map(({ name, at: [x, y], size: [w, h], depth }) => ({ id: name, animation: "breaking", depth, animations: { breaking: { fps: 4, loop: true, frames: Array.from({ length: 8 }, (_, i) => ({ image: image(`coast/${name}-${i}`), rect: top.rect(x, y, w, h) })) } } }));
/** The lamp: an optic that turns, inside a brass cage in two halves, one behind it and one before. The three drawings have the same square. */
export const CAGE_AT: { at: [number, number]; size: [number, number] } = { at: [112, 16], size: [128, 128] }, OPTIC_TURNS = 48;
const cageRect = top.rect(...CAGE_AT.at, ...CAGE_AT.size), cageZ = top.kit.floorZ(154);
/** The optic, looking at one of its `OPTIC_TURNS` places: 0 is to the right, and a quarter of them, to whoever looks. */
export const opticAt = (turn: number) => ({ image: image(`optic/${turn}`), rect: cageRect, baseZ: cageZ + 0.01 });
const optic: SceneSprite = { id: "optic", animation: "still", baseZ: cageZ + 0.01, animations: { still: { loop: true, frames: [opticAt(OPTIC_TURNS / 4)] }, turning: { frames: Array.from({ length: OPTIC_TURNS }, (_, i) => opticAt(i)) } } };
const eastwards = afloat(top, "near-east", ...SHIP_AT, SHIP);
/** On seeing the light she comes about, and then goes out to sea. */
const turning: SceneSpriteAnimation = { fps: 2.5, loop: false, next: "east", frames: Array.from({ length: TURN }, (_, i) => ({ image: image(`ship/near-turn-${i}`), rect: top.on(...SHIP_AT, SHIP) })) };
const leaving: SceneSpriteAnimation = { fps: 7, loop: false, frames: Array.from({ length: AWAY }, (_, i) => { const { image: drawn, rect: [x, y, w, h] } = eastwards.frames[i % eastwards.frames.length]!; return { image: drawn, rect: [x + (i * 3) / top.size[0], y, w, h] }; }) };
const lit = cond.flag("lens");
/** The handle of the telegraph goes from one side of its dial to the other in five positions. It is rung, and it stays or it springs back. */
const LEVER: [number, number, number, number] = [224, 91, 43, 32], leaning = (n: number) => cond.flag("lever", { equals: n }), lean = (...positions: number[]): Action[] => positions.flatMap((n) => [act.setFlag("lever", n), act.wait(45)]);
const PULL = lean(1, 2, 3, 4), RELEASE = lean(3, 1, 0);
const lever: SceneOverlay[] = [0, 1, 2, 3, 4].map((n) => ({ id: `lever-${n}`, image: image(`lever/${n}`), rect: top.rect(...LEVER), when: n ? leaning(n) : cond.not(cond.any(...[1, 2, 3, 4].map(leaning))) }));
/** Where he stands to look out. */
const WINDOW_AT: [number, number] = [276, 149], AT_THE_WINDOW = top.at(...WINDOW_AT);
const lanternRoom: GameSceneConfig = {
  overlays: lever,
  ...top.base, id: LANTERN_ROOM, label: "scene.lantern-room", background: image("night"), playerSpawn: top.at(92, 152),
  ground: top.floor([[82, 146], [312, 146], [312, 176], [8, 176], [8, 158], [80, 158]]),
  lighting: { ambient: { color: "#94a9d0", intensity: 0.42 }, spriteShadows: SHADOWS, lights: [
    bolt(top.light(250, 40, 146), 0.42, 40, 0.16),
    { id: "moon", kind: "point", position: top.light(30, 28, 160), color: "#bcd2ff", intensity: 0.72, radius: 24, affects: { scenery: false }, when: cond.not(lit) },
    { id: "moon-wall", kind: "point", position: top.light(34, 60, 146), color: "#a9c6f5", intensity: 0.26, radius: 15, castShadows: false, affects: { characters: false }, when: cond.not(lit) },
    { id: "lens", kind: "point", position: top.light(161, 78, 142), color: "#ffe2a0", intensity: 0.4, radius: 20, halo: { strength: 0.3, radius: 3 }, when: lit },
    // A beam that goes by him: from behind, only on his edge; from the side, on what looks that way.
    ...[1, 2, 3].map((n): SceneLight => ({ id: `beam-${n}`, kind: "point", position: top.light(161, 84, 142), color: "#ffe2a4", intensity: 0.3, radius: 24, affects: { scenery: false }, when: cond.flag("beam", { gte: n }) })),
    { id: "flicker", kind: "point", position: top.light(161, 78, 150), color: "#ffcf80", intensity: 0.6, radius: 10, when: cond.all(cond.flag("lens.trying"), cond.not(lit)) },
  ] },
  atmosphere: [HAZE], weather: storm(moonAt(top, 36, 32)),
  sprites: [
    ...stones, optic,
    { id: "ship", animation: "afloat", depth: SHIP_DEPTH, animations: { afloat: afloat(top, "near-west", ...SHIP_AT, SHIP), turning, east: eastwards, leaving }, when: cond.not(cond.flag("ship.gone")) },
  ],
  planes: [
    ...night(top, [36, 32], 85, [14, 26]),
    front("lantern-room"), { id: "cage-back", image: image("optic/cage-back"), rect: cageRect, depth: 0, baseZ: cageZ }, { id: "cage-front", image: image("optic/cage-front"), rect: cageRect, depth: 0, baseZ: cageZ + 0.02 }, near(top, "near-lantern", 0.45),
    // The front of the railing goes before whoever comes up.
    { id: "hatch-rail", image: image("hatch-rail"), rect: top.rect(17, 137, 60, 29), depth: 0, baseZ: top.kit.floorZ(166) }, thing(top, "bell", "bell", 93.6, 54.5, [16, 28], 138),
  ],
  onEnter: [branch(cond.not(cond.flag("top.seen")), ...scripted(act.setFlag("top.seen"), pose("below"), act.wait(250), pose("standing"), robot("climb-out"), act.walkTo(top.at(122, 151), { through: true }), act.face("north"), act.lookAt("lens", { ms: 1000 }), act.wait(700), act.lookAt("player"), say("top.enter")))],
  hotspots: [
    top.spot({ id: "lever", name: "name.lever", box: [206, 82, 242, 142], foot: 143, stand: [243, 148], facing: "west", when: cond.not(lit), use: [otherwise(...scripted(
      ...punch("west", ...PULL, sound("click"), act.setFlag("lens.trying"), sound("cough")), act.wait(200), act.setFlag("lens.trying", false), act.wait(250), act.setFlag("lens.trying"), act.wait(420), act.setFlag("lens.trying", false), ...RELEASE, sound("clank"), act.face("south"), say("top.come-on"),
      act.face("west"), ...punch("west", ...PULL, sound("clank"), act.setFlag("lens.trying")), act.wait(520), act.setFlag("lens.trying", false), ...RELEASE, say("top.now"), ...punch("west", ...PULL, sound("clank")), act.wait(100), sound("zap"), act.setFlag("lens"), sound("success"), act.lookAt("lens", { ms: 700 }), act.wait(1600), act.lookAt("player"),
      act.face("south"), robot("hop"), say("top.light"), act.walkTo(top.at(262, 158)), act.face("north"), act.lookAt("ship", { ms: 1100 }), act.wait(400), act.animate("ship", "turning"), act.wait(1500), act.lookAt("player", { ms: 900 }), say("top.turns"), act.lookAt("ship", { ms: 900 }), sound("horn"), act.wait(1300), act.setFlag("ship.signals"), sound("blink"), act.wait(2200), act.lookAt("player", { ms: 900 }), say("top.signals"), act.wait(900), act.setFlag("ship.signals", false), say("top.thanks"),
      act.setFlag("ship.leaving"), act.animate("ship", "leaving"), act.lookAt("player", { wait: false }), act.face("east"), robot("wave-east"), robot("wave-east"), sound("horn"), act.wait(900), robot("wave-east"), act.wait(2600), act.setFlag("ship.gone"), act.walkTo(top.at(200, 160)), act.face("south"), say("top.awake"), sound("success"), robot("dance"), robot("dance"), act.setFlag("story.done"), say("top.free"),
    ))] }),
    top.spot({ id: "lens", name: "name.lens", box: [120, 8, 202, 142], foot: 142, stand: [161, 149], facing: "north", use: [branch(lit, act.face("south"), say("top.shines")), otherwise(say("top.lens"))] }),
    top.spot({ id: "hatch", name: "name.hatch", box: [10, 104, 78, 152], foot: 153, stand: [84, 156], facing: "west", when: cond.not(cond.flag("story.done")), use: [otherwise(act.face("south"), say("top.hatch"))] }),
    // He is down from the first step: if his drawing changed halfway, the way down would begin again.
    // Down to sleep: the page fades to black, and the title comes back with its lighthouse lit.
    top.spot({ id: "bed", go: "down", name: "name.bed", box: [10, 104, 78, 152], foot: 153, stand: [84, 156], facing: "west", when: cond.flag("story.done"), use: [otherwise(...scripted(
      act.face("south"), say("top.sleep"), act.walkTo(TOP_STAIRS, { straight: true, through: true, pace: 0.8 }), act.face("west"), pose("below"), act.animate("player", "climb-down"), act.wait(900), act.emit(END), act.wait(4600),
    ))] }),
    top.spot({ id: "bell", name: "name.bell", box: [85, 28, 103, 55], foot: 139, stand: [97, 149], facing: "north", use: [otherwise(...scripted(...punch("north", sound("bell"))), act.face("south"), say("top.bell"))] }),
    // The one that is close to the camera.
    top.spot({ id: "telescope", name: "name.telescope", box: [250, 149, 320, 180], foot: 178, stand: [240, 160], facing: "east", use: [
      branch(cond.flag("story.done"), act.wait(500), say("top.far")), otherwise(act.wait(500), say("top.near")),
    ] }),
    // Up to the glass, and out there.
    top.spot({ id: "window", go: "up", name: "name.window", box: [204, 18, 318, 96], foot: 132, stand: [WINDOW_AT[0], WINDOW_AT[1]], facing: "north", use: [otherwise(...scripted(act.face("north"), act.wait(250), act.changeScene(LOOKOUT, view.at(160, 170), { transition: "fade", ms: 320 })))] }),
  ],
};

// ── The night, from the window ──
/** What the light of this place has to know (`LookoutLight`): the rocks from near to far, with how wide the beam is where they are, the moon and the horizon. In pixels of the room. */
export const VIEW = {
  size: view.size, moon: [306, 74] as [number, number], horizon: 123,
  stones: [
    { name: "lookout/reef", at: [96, 172], size: [101, 25], depth: -0.24, wide: 70 }, { name: "lookout/headland", at: [300, 112], size: [163, 54], depth: -0.4, wide: 60 },
    { name: "lookout/spires", at: [28, 106], size: [199,40], depth: -0.52, wide: 44 }, { name: "lookout/far", at: [118, 98], size: [303,30], depth: -0.66, wide: 28 },
  ] as { name: string; at: [number, number]; size: [number, number]; depth: number; wide: number }[],
};
/** The top of his head, seen from behind: where he speaks from. */
export const AT_THE_GLASS: { at: [number, number]; depth: number } = { at: [142, 168], depth: 0.2 };
/** Something that is looked at from there: nobody walks to it. */
const out = (id: string, name: TextKey, [x0, y0, x1, y1]: Spot["box"], use: Branch[], when?: Condition): GameSceneHotspot => ({ id, label: name, ...view.kit.boxOver(x0, y0, x1, y1, 240), verbs: { use }, ...(when ? { visibleWhen: when } : {}) });
const SHIP_IN_SIGHT = cond.not(cond.flag("ship.gone"));
const lookout: GameSceneConfig = {
  ...view.base, id: LOOKOUT, label: "scene.lookout", background: image("night"), playerSpawn: view.at(160, 170), ground: view.floor([[20, 160], [300, 160], [300, 178], [20, 178]]),
  atmosphere: [{ ...HAZE, exposure: 0.82, saturation: 0.9, fog: { color: "#173646", density: 0.16, near: 0.55, far: 1 } }], weather: [{ stars: STARS, moon: moonAt(view, ...VIEW.moon, 23), lightning: LIGHTNING, precipitation: { kind: "rain", intensity: 0.12, layers: [{ depth: -0.75, amount: 0.6 }, { depth: 0.1, amount: 0.4 }] }, wind: -0.35 }],
  sprites: [
    ...VIEW.stones.map(({ name, at: [x, y], size: [w, h], depth }): SceneSprite => ({ id: name.split("/")[1]!, animation: "breaking", depth, animations: { breaking: { fps: 4, loop: true, frames: Array.from({ length: 8 }, (_, i) => ({ image: image(`${name}-${i}`), rect: view.rect(x, y, w, h) })) } } })),
    { id: "ship", animation: "afloat", depth: -0.58, animations: { afloat: { fps: 4, loop: true, frames: Array.from({ length: 8 }, (_, i) => ({ image: image(`ship/far-west-${i}`), rect: view.rect(250, 104, 38, 29) })) } }, when: SHIP_IN_SIGHT },
  ],
  planes: [
    ...([["night", -0.94, 0, 0, NIGHT, 0], ["clouds-far", -0.88, -60, 30, [LONG, 60], -0.0035], ["clouds-near", -0.78, -60, 62, [LONG, 100], -0.009], ["sea", -0.7, 0, VIEW.horizon, SEA, 0], ["waves", -0.68, -60, VIEW.horizon, [LONG, SEA[1]], 0.005],
      // The mist lies on the sea in banks, one before each row of rocks.
      ["mist-far", -0.64, -60, 104, [LONG, 36], -0.004], ["mist-near", -0.46, -200, 122, [LONG, 40], 0.006], ["mist-far", -0.3, -80, 156, [LONG, 36], -0.008], ["mist-near", -0.12, -260, 186, [LONG, 40], 0.011]] as [string, number, number, number, [number, number], number][])
      .map(([name, depth, x, y, size, drift], i): ScenePlane => ({ id: `${name}-${i}`, image: image(name), rect: view.rect(x, y, ...size), depth, group: OUTSIDE, receivesLight: false, ...(drift ? { drift: [drift, 0] } : {}) })),
    // And he, from behind, looking at it.
    { id: "looking", image: image("lookout/robot"), rect: view.rect(112, 170, 60, 54), depth: 0.2, receivesLight: false },
  ],
  // The camera goes along the coast while he looks.
  onEnter: [
    [cond.all(cond.flag("story.done"), cond.flag("view.seen")), "top.view-more", false], [cond.flag("story.done"), "top.view", true], [cond.flag("lens"), "top.view", true], [undefined, "top.ship", null],
  ].map(([when, key, seen]): Branch => ({ ...(when ? { when: when as Condition } : {}), do: [act.lookAt([0.3, 0.5], { ms: 0 }), act.wait(900), act.lookAt([0.7, 0.5], { ms: 5200 }), act.wait(700), act.lookAt([AT_THE_GLASS.at[0] / view.size[0], 0.5], { ms: 1900 }), say(key as TextKey), ...(seen === null ? [] : [act.setFlag("view.seen", seen as boolean)]), act.wait(600)] })),
  hotspots: [
    out("ship", "name.boat", [246, 98, 292, 134], [otherwise(say("top.ship"))], SHIP_IN_SIGHT), out("moon", "name.moon", [276, 44, 336, 104], [otherwise(say("look.moon"))]),
    out("stacks", "name.stacks", [28, 100, 215, 146], [otherwise(say("look.stacks"))]), out("headland", "name.rocks", [300, 112, 440, 168], [otherwise(say("look.rocks"))]),
    { ...out("back", "name.back", [0, 0, 448, 252], [otherwise(...scripted(act.changeScene(LANTERN_ROOM, AT_THE_WINDOW, { transition: "fade", ms: 320 }), act.face("north")))]), cursor: "go-down" },
  ],
};

/** What he says of something he carries: a hint that goes with how far the story is. */
export const hintOf = (id: string): Action[] => (id === "oil"
  ? [act.branch(branch(cond.flag("pier.east"), say("hint.oil")), otherwise(say("hint.oil.far")))]
  : [act.branch(branch(cond.all(cond.inScene(FUSE_BOX), BOX_OPEN), say("hint.fuse.here")), branch(cond.inScene(FUSE_BOX), say("hint.fuse.open")), otherwise(say("hint.fuse")))]);
const item = (id: string): GameItemConfig => ({ id, name: `name.${id}`, spriteUrl: image(`${id}-item`), interactionRules: {}, defaultRule: { outcome: "return" } });
export const LAST_LIGHT: GameContent = { scenes: [pier, engineRoom, fuseBox, lanternRoom, lookout], items: [item("oil"), item("fuse")], dialogues: captain };
export const ROOMS: Record<string, Room> = { [PIER]: quay, [ENGINE_ROOM]: hall, [FUSE_BOX]: detail, [LANTERN_ROOM]: top, [LOOKOUT]: view };
/** Seen from close by, he is not in the picture: what he says is read at the bottom. */
export const CLOSE_UPS: Record<string, [number, number]> = { [FUSE_BOX]: [160, 172], [LOOKOUT]: [160, 168] };
/** Where the voice that is not the robot's comes from, in pixels of its room. */
export const VOICES: Record<string, [number, number]> = { /** Over the radio. */ [CAPTAIN]: [264, 94] };
/** The middle of the lens, from which the beam comes out, and the lamp of the ship when she says thank you. */
export const LENS: [number, number] = [176, 87], SIGNAL: { at: [number, number]; depth: number } = { at: [272, 84], depth: SHIP_DEPTH };
