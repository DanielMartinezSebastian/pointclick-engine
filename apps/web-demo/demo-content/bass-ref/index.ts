import {
  act,
  branch,
  cond,
  dialogue,
  otherwise,
  sceneAuthoring,
  type Action,
  type Condition,
  type GameContent,
  type GameItemConfig,
  type GameRuleConfig,
  type GameSceneConfig,
  type GameSceneHotspot,
  type GameSceneNpc,
  type NpcFacing,
  type ScenePlane,
  type SceneSprite,
} from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA } from "@pointclick-engine/engine-core/advanced";

import actors from "./actors.json";
import layers from "./layers.json";
import texts from "./texts.json";

// A local reference with two rooms of Beneath a Steel Sky (freeware, (C) Revolution Software Ltd) put on the engine as in the original, to validate
// it with a SCUMM-like game: objects and exits with the mouse boxes of their compacts, the Spanish texts of the game, Trevor and Billy Anchor with
// their animations and conversations, and the mechanics of their scripts (the magazine for the ticket, the globe, the anchor Joey cuts while Billy is
// on the phone).
//
// Coordinates are written in native pixels of the game (320x192); `n()` takes them to the 1600x1152 background (x5, x6: the pixel of 320x200 on a 4:3
// screen).

const ASSETS = "/assets/demos/bass-ref";
// Banco 3: fx_open_door (263 → 6), fx_25_weld (278 → 15), fx_anchor_fall (289 → 22).
const sfx = (sample: number) => act.playSfx(`${ASSETS}/sfx/section-3-${sample}.wav`);
// The entrance scripts of rooms 24 and 25 choose song 2 of music bank 3.
const MUSIC = { trackUrl: `${ASSETS}/sfx/section-3-music-2.ogg`, persistAcrossScenes: true, fadeMs: 0 };
const FRAME = layers.frame as [number, number];
const [SX, SY] = layers.scale as [number, number];
/** Pixel art in the engine: characters and objects at the size of their image, on the game's grid. */
const PIXEL_ART = { frame: FRAME, scale: [SX, SY] as [number, number] };
// The floor measures the same as the view: with a frame narrower than 16:9 the camera would otherwise follow Foster sideways (SceneCameraControllers
// only leaves it still when the view covers the whole floor).
const HALF_VIEW = (DEFAULT_SCENE_CAMERA.viewHeight * FRAME[0]) / FRAME[1] / 2;
const { groundWalk, standAt, depthScaleRows, boxOver, floorZ, floorZone } = sceneAuthoring({
  camera: { ...DEFAULT_SCENE_CAMERA, frame: FRAME },
  groundHalfWidth: HALF_VIEW,
});

type P = [number, number];
type Box = [number, number, number, number];
const n = ([x, y]: P): P => [Math.round(x * SX), Math.round(y * SY)];
/**
 * Area for the feet taken from the game's walking grid (layers.json). Each cell is the left edge of Foster's footprint (3 blocks, from column +8 to
 * +24): the middle of their feet is 16 pixels to the right.
 */
const gameWalk = (room: keyof typeof layers.rooms) =>
  groundWalk(layers.rooms[room].walk.outline.map(([x, y]): P => n([Math.min(319, x + 16), y])));
const at = (x: number, y: number) => standAt(...n([x, y]));
const box = ([x0, y0, x1, y1]: Box, baseY: number) => {
  const [a, b] = n([x0, y0]), [c, d] = n([x1, y1]);
  return boxOver(a, b, c, d, n([0, baseY])[1]);
};

/** Text of the game by number (texts.json): rule key `t.<n>`. */
const t = (id: number) => `t.${id}`;
const foster = (id: number): Action => act.say(t(id));
const trevorSays = (id: number): Action => act.say(t(id), "trevor");
const billySays = (id: number): Action => act.say(t(id), "billy");

// ── Cursor ────────────────────────────────────────────────────────────────────────────────────────────────────
/** Zone of the screen (native pixels) the cursor recognises: name of a hotspot or exit arrow. */
export interface BassHover {
  box: Box;
  /** Key of the name (like `label`). */
  label?: string;
  /** Hotspot (or NPC) it points at, to use the object in the hand on it. */
  hotspotId?: string;
  exit?: "left" | "right" | "up" | "down";
  /** Without `when`, always; with it, only if it holds (the same flags as the hotspot). */
  flag?: string;
  notFlag?: string;
  when?: Condition;
}
/** By scene, in order of priority (the first that contains the pointer wins). */
export const BASS_HOVER: Record<string, BassHover[]> = {};
/** What Foster says on looking at each object of the inventory (right click on it). */
export const BASS_ITEM_LOOK: Record<string, string> = {};
/** Objects that are used on clicking them in the bar, without taking them in the hand. */
export const BASS_ITEM_USE = new Set<string>();
const hover = (sceneId: string, entry: BassHover) => (BASS_HOVER[sceneId] ??= []).push(entry);

/**
 * A hotspot with its mouse box in the game (compact: xcood + mouseRelX, size mouseSize) and, at once, its name under the cursor. `approach`: where
 * Foster goes before acting. With an object in the hand that is no use, they shrug (every script of the game starts like that).
 */
/** Stopping point: [x, y] or [x, y, facing on arrival] (that of `fnTurnTo` in its `getTo` script). */
type Approach = P | [number, number, NpcFacing];
const approachOf = ([x, y, facing]: Approach) => ({ approach: at(x, y), ...(facing ? { approachFacing: facing } : {}) });
const hot = (sceneId: string, id: string, cursorText: number, area: Box, baseY: number, approach: Approach, rest: Partial<GameSceneHotspot> & { when?: { flag?: string; notFlag?: string } } = {}): GameSceneHotspot => {
  const { when, ...hotspot } = rest;
  hover(sceneId, { box: area, label: t(cursorText), hotspotId: id, ...when });
  return {
    id,
    label: t(cursorText),
    ...box(area, baseY),
    ...approachOf(approach),
    useItemDefault: [otherwise(act.animate("player", "shrug", { wait: true }))],
    ...(when ? { visibleWhen: cond.all(...[when.flag ? cond.flag(when.flag) : null, when.notFlag ? cond.not(cond.flag(when.notFlag)) : null].filter((c) => c !== null)) } : {}),
    ...hotspot,
  };
};
/**
 * Entrance to each room (scripts of anchor_exit_23 and travel_exit_23): Foster appears at the door (rs_foster_23_25: 160,304; rs_foster_23_24:
 * 160,296) and walks to point 0 of the room's table (240,304 and 240,296).
 */
const ENTRY: Record<string, { spawn: P; walkIn: P }> = {
  "bass-anchor": { spawn: [32, 176], walkIn: [112, 176] },
  "bass-travelco": { spawn: [32, 168], walkIn: [112, 168] },
};
/** Exit: the game's door with its name ("Salir") and its arrow; Foster goes to it and changes room. */
/**
 * Walking through (keyboard or joystick): the strip of the edge where the game lets them out (its walking grid leaves the floor open up to the edge).
 * Going into it changes room just like clicking the door.
 */
const edge = (id: string, [x0, y0, x1, y1]: Box, to: string) => {
  const [a, b] = n([x0, y0]), [c, d] = n([x1, y1]);
  const { spawn, walkIn } = ENTRY[to]!;
  return { id, kind: "collision" as const, targetSceneId: to, ...floorZone(a, b, c, d), spawnPosition: at(...spawn), targetPosition: at(...walkIn) };
};
const exit = (sceneId: string, id: string, area: Box, approach: Approach, to: string): GameSceneHotspot => {
  hover(sceneId, { box: area, label: t(28673), hotspotId: id, exit: "left" });
  const { spawn, walkIn } = ENTRY[to]!;
  const go = [otherwise(act.changeScene(to, at(...spawn)), act.walkTo(at(...walkIn)))];
  return { id, label: t(28673), ...box(area, area[3]), ...approachOf(approach), verbs: { look: go, use: go } };
};

// ── Scene ─────────────────────────────────────────────────────────────────────────────────────────────────────
/** Foster is 56 native pixels tall; with `pixelArt` the engine paints them at the size of their image anyway. */
const FOSTER_PX = actors.actors.foster.size[1] * SY;
const flat = (top: number, bottom: number) => depthScaleRows({ by: n([0, top])[1], px: FOSTER_PX }, { by: n([0, bottom])[1], px: FOSTER_PX });

/**
 * Mask layers of the game (LAYER_1 + GRID_1): the original paints their tiles again over the sprite, from the row of its feet upwards, so they cover
 * Foster when their feet are above the lower edge.
 */
const masks = (room: keyof typeof layers.rooms): ScenePlane[] =>
  layers.rooms[room].masks.map(({ id, file, box: [x0, y0, x1, y1], baseY }) => ({
    id,
    image: `${ASSETS}/${file}`,
    rect: [(x0 * SX) / FRAME[0], (y0 * SY) / FRAME[1], ((x1 - x0) * SX) / FRAME[0], ((y1 - y0) * SY) / FRAME[1]],
    depth: 0,
    baseZ: floorZ(baseY * SY),
    receivesLight: false,
  }));

type SpriteFrames = { image: string; rect: number[] }[];
const frames = (list: SpriteFrames) => list.map(({ image, rect: [x, y, w, h] }) => ({
  image: `${ASSETS}/${image}`,
  rect: [x! / 320, y! / 192, w! / 320, h! / 192] as [number, number, number, number],
}));
const FPS = actors.fps;

/** An NPC of the game: feet in their place (actors.json), mouse box of the compact, and what they do on being talked to. */
const npc = (sceneId: string, id: string, cursorText: number, area: Box, approach: Approach, rest: Partial<GameSceneNpc>, hoverWhen: { notFlag?: string } = {}): GameSceneNpc => {
  const feet = (actors.actors as Record<string, { feet: number[] }>)[id]!.feet as P;
  const position = at(...feet);
  const click = box(area, feet[1]);
  hover(sceneId, { box: area, label: t(cursorText), hotspotId: id, ...hoverWhen });
  return {
    id,
    name: t(cursorText),
    characterId: id,
    position,
    ...approachOf(approach),
    clickBox: { halfSize: click.halfSize, offset: [click.position[0] - position[0], click.position[1] - position[1], 0] },
    ...rest,
  };
};

export const BASS_START = "bass-anchor";
const TRAVELCO = "bass-travelco";
export const MAGAZINE = "magazine";
export const TICKET = "ticket";
export const ANCHOR = "anchor";

// ── Joey ──────────────────────────────────────────────────────────────────────────────────────────────────────
/** Where Joey stands to weld the anchor: the game's laser (lazer_25) comes out of there towards the statue. */
// statue_25 in s25_floor_table: Joey goes to (336, 312) of the game and turns right.
const JOEY_WELD: P = [208, 184];
/** Joey, the welding robot: he goes with Foster in every room (slower than them, as in the game). */
const joey = (): GameSceneNpc => ({
  id: "joey",
  name: "bass.joey",
  characterId: "joey",
  position: at(150, 180),
  follow: { distance: 2.6, speed: 4.5 },
  clickBox: { halfSize: [0.85, 1.3, 0.1], offset: [0, 0.35, 0] },
  verbs: { talk: [otherwise(act.startDialogue("joey-talk"))] },
  useItem: Object.fromEntries([[MAGAZINE, 481], [ANCHOR, 539], [TICKET, 482]].map(([itemId, id]) => [itemId, [otherwise(foster(219), act.say(t(Number(id)), "joey"))]])),
});

// ── Anchor (screen 25) ────────────────────────────────────────────────────────────────────────────────────────
const BILLY_AWAY = "billy.away";
const ANCHOR_CUT = "anchor.cut";
/** Joey's mission, shared by the statue and his conversation. */
const weldAnchor = (): Action[] => [
  act.npcWalkTo("joey", at(...JOEY_WELD), { wait: true }),
  act.animate("lazer", "on"), act.animate("spark", "on"),
  // spark_25 fires the effect again every two cycles of the game (160 ms).
  ...Array.from({ length: 15 }, () => [sfx(15), act.wait(160)]).flat(),
  act.animate("lazer", "off"), act.animate("spark", "off"),
  act.animate("hook", "cut", { wait: true }), sfx(22), act.setFlag(ANCHOR_CUT),
  act.npcWalkTo("joey", null),
];

const anchorSprites: SceneSprite[] = [
  // The statue's anchor: still and, when Joey cuts it, it falls (hook_seq).
  { id: "hook", animation: "still", when: cond.not(cond.hasItem(ANCHOR)), baseZ: floorZ(177 * SY),
    animations: { still: { frames: frames(actors.sprites.hook.still) }, cut: { frames: frames(actors.sprites.hook.cut), fps: FPS } } },
  // Joey's welding: laser and sparks, off until he cuts.
  { id: "lazer", animation: "off", baseZ: floorZ(177 * SY), animations: { off: { frames: [] }, on: { frames: frames(actors.sprites.lazer.on), fps: FPS, loop: true } } },
  { id: "spark", animation: "off", baseZ: floorZ(177 * SY), animations: { off: { frames: [] }, on: { frames: frames(actors.sprites.spark.on), fps: FPS, loop: true } } },
];

const anchor: GameSceneConfig = {
  id: BASS_START,
  label: "bass.scene.anchor",
  background: `${ASSETS}/anchor.png`,
  music: MUSIC,
  playerSpawn: at(150, 175),
  ground: gameWalk("anchor"),
  depthScale: flat(140, 191),
  pixelArt: PIXEL_ART,
  walls: [],
  interactions: [],
  planes: masks("anchor"),
  sprites: anchorSprites,
  // The grid opens the edge on rows 170-188 and, further down, cuts the floor in front of the door (x < 80): walking left along any row leads to one
  // of the two strips.
  transitions: [edge("anchor-edge", [0, 166, 14, 190], TRAVELCO), edge("anchor-edge-low", [0, 186, 86, 191], TRAVELCO),
    // Further up the floor starts in front of the door frame (x ~104): they go out there too.
    edge("anchor-edge-door", [0, 150, 118, 168], TRAVELCO)],
  onEnter: [branch(cond.not(cond.flag("bass.intro")), act.setFlag("bass.intro"), act.giveItem(MAGAZINE), act.say("bass.intro"))],
  hotspots: [
    exit(BASS_START, "anchor-exit", [57, 108, 75, 173], [32, 184, "east"], TRAVELCO),
    // The anchor, once cut: it is picked up from the floor (get_anchor_seq). In front of the statue (closer to the camera) so that the click reaches
    // it and not the statue.
    hot(BASS_START, "hook", 191, [224, 150, 252, 180], 186, [224, 184, "east"], {
      when: { flag: ANCHOR_CUT, notFlag: "anchor.taken" },
      verbs: {
        look: [otherwise(foster(12776))],
        use: [otherwise(
          act.animate("player", "get_anchor", { wait: true }), act.giveItem(ANCHOR), act.setFlag("anchor.taken"),
          // Billy comes back from his call (anchor_return_seq).
          act.setFlag(BILLY_AWAY, false), act.animate("billy", "back", { wait: true }),
        )],
      },
    }),
    hot(BASS_START, "statue", 12775, [235, 102, 296, 177], 177, [232, 160, "south"], {
      verbs: {
        look: [branch(cond.hasItem(ANCHOR), foster(12552)), otherwise(foster(12776))],
        use: [
          branch(cond.hasItem(ANCHOR), act.animate("player", "shrug", { wait: true })),
          branch(cond.flag(ANCHOR_CUT), foster(12552)),
          // With Billy away, Joey goes to the statue, welds the anchor and it falls (scripts of statue_25 and lazer_25); then he goes back to Foster.
          branch(cond.flag(BILLY_AWAY),
            ...weldAnchor()),
          // With Billy there, Joey does not even try (the game: "¡Eh! Aleja tu ROBOT de mi ESTATUA!").
          branch(cond.not(cond.flag(BILLY_AWAY)), foster(12777), billySays(12977)),
          otherwise(foster(12777)),
        ],
      },
    }),
    hot(BASS_START, "sales-chart", 12778, [145, 49, 218, 84], 146, [184, 152, "north"], {
      verbs: { look: [otherwise(foster(12780), foster(12781))], use: [otherwise(act.animate("player", "shrug", { wait: true }))] },
    }),
  ],
  npcs: [
    npc(BASS_START, "billy", 4, [146, 97, 172, 120], [168, 160, "north"], {
      visibleWhen: cond.not(cond.flag(BILLY_AWAY)),
      verbs: { talk: [otherwise(act.startDialogue("billy-talk"))] },
      useItem: {
        [ANCHOR]: [otherwise(foster(12550), billySays(12554))],
      },
      useItemDefault: [otherwise(foster(12364), billySays(12554))],
    }, { notFlag: BILLY_AWAY }),
    joey(),
  ],
};

// ── Travelco (screen 24) ──────────────────────────────────────────────────────────────────────────────────────
const TICKET_OUT = "ticket.out";

const travelcoSprites: SceneSprite[] = [
  // In front of its mask (which paints the globe still): otherwise the mask would cover the spin.
  { id: "globe", animation: "hidden", baseZ: floorZ(192 * SY) + 0.01, animations: { hidden: { frames: [] }, spin: { frames: frames(actors.sprites.globe.spin), fps: FPS, next: "hidden" } } },
  // ticket_seq: the ticket comes out of the counter's printer (7 frames, when Trevor gives it) and stays there, whole, until it is taken. On coming
  // back to the room it is already printed.
  { id: "ticket", animation: "still", when: cond.all(cond.flag(TICKET_OUT), cond.not(cond.flag("ticket.taken"))),
    animations: {
      print: { frames: frames(actors.sprites.ticket.still), fps: FPS, loop: false, next: "still" },
      still: { frames: frames(actors.sprites.ticket.still).slice(-1) },
    } },
];

const travelco: GameSceneConfig = {
  id: TRAVELCO,
  label: "bass.scene.travelco",
  background: `${ASSETS}/travelco.png`,
  music: MUSIC,
  playerSpawn: at(96, 172),
  ground: gameWalk("travelco"),
  depthScale: flat(140, 191),
  pixelArt: PIXEL_ART,
  walls: [],
  interactions: [],
  planes: masks("travelco"),
  sprites: travelcoSprites,
  transitions: [edge("travelco-edge", [0, 158, 14, 182], BASS_START), edge("travelco-edge-low", [0, 178, 86, 191], BASS_START),
    edge("travelco-edge-door", [0, 140, 118, 160], BASS_START)],
  hotspots: [
    exit(TRAVELCO, "travelco-exit", [47, 111, 68, 172], [32, 176, "south"], BASS_START),
    // On the printer: the compact moves to the position of ticket_seq (352, 254) when it is printed.
    hot(TRAVELCO, "ticket", 189, [224, 118, 232, 127], 160, [208, 152, "east"], {
      when: { flag: TICKET_OUT, notFlag: "ticket.taken" },
      verbs: {
        look: [otherwise(act.say("bass.ticket.look"))],
        use: [otherwise(act.animate("player", "get_ticket", { wait: true }), act.giveItem(TICKET), act.setFlag("ticket.taken"))],
      },
    }),
    hot(TRAVELCO, "london-poster", 12741, [79, 30, 109, 90], 150, [136, 152, "west"], { verbs: { look: [otherwise(foster(12765))] } }),
    hot(TRAVELCO, "new-york-poster", 12741, [34, 30, 72, 109], 150, [104, 168, "west"], { verbs: { look: [otherwise(foster(12766))] } }),
    hot(TRAVELCO, "mural", 12767, [116, 23, 255, 102], 141, [184, 152, "north"], { verbs: { look: [otherwise(foster(12768))] } }),
    hot(TRAVELCO, "pigeon-holes", 12772, [118, 96, 163, 139], 141, [144, 152, "north"], {
      verbs: { look: [otherwise(foster(12773))], use: [otherwise(foster(12774))] },
    }),
    hot(TRAVELCO, "globe", 12769, [146, 139, 183, 176], 190, [168, 184, "south"], {
      verbs: {
        look: [otherwise(foster(12770), foster(12771))],
        use: [otherwise(act.animate("globe", "spin"), act.animate("player", "push_globe", { wait: true }))],
      },
    }),
  ],
  npcs: [
    npc(TRAVELCO, "trevor", 4, [239, 103, 265, 126], [200, 144, "east"], {
      verbs: { talk: [branch(cond.flag("trevor.met"), act.startDialogue("trevor-talk")), otherwise(act.startDialogue("trevor-first"))] },
      useItem: {
        // TREVOR_SPEECH with the magazine: the ticket for the T.E. Lawrence collector's edition.
        [MAGAZINE]: [otherwise(
          act.say(t(13127)), trevorSays(13126), trevorSays(13085), trevorSays(13086),
          act.animate("player", "give_mag", { wait: true }), act.removeItem(MAGAZINE), act.setFlag(TICKET_OUT), act.animate("ticket", "print"), act.setFlag("trevor.met"),
        )],
        [TICKET]: [otherwise(trevorSays(13176))],
        [ANCHOR]: [otherwise(foster(12550), trevorSays(13129))],
      },
      useItemDefault: [otherwise(foster(12364), trevorSays(12829))],
    }),
    joey(),
  ],
};

// ── Conversaciones (TREVOR_SPEECH 0x313d y ANCHOR_SPEECH 0x313c) ──────────────────────────────────────────────
const say = (speaker: "player" | "trevor" | "billy" | "joey", id: number) => (speaker === "player" ? foster(id) : act.say(t(id), speaker));
const lines = (...list: [("player" | "trevor" | "billy" | "joey"), number][]) => list.map(([s, id]) => say(s, id));
/** An option of the chooser: as in the game (fnSpeakMeDir with THE_CHOSEN_ONE), Foster says it before the answer. */
const ask = (id: number, options: Parameters<typeof dialogue.choice>[1] = {}) =>
  dialogue.choice(t(id), { ...options, do: [foster(id), ...(options.do ?? [])] });

const dialogues = [
  // JOEY_BELLEVUE 0x313b: questions of these two rooms, and analysis of the three objects available.
  dialogue.define("joey-talk", "root", dialogue.node("root", { choices: [
    ask(12978, { when: cond.inScene(TRAVELCO), do: lines(["joey", 12944], ["player", 13161], ["joey", 13162], ["player", 13163], ["joey", 13164]) }),
    ask(12973, { when: cond.all(cond.inScene(BASS_START), cond.not(cond.flag(ANCHOR_CUT)), cond.not(cond.flag(BILLY_AWAY))),
      do: [...lines(["joey", 12974], ["player", 12979], ["joey", 12980], ["billy", 12977], ["joey", 13050])] }),
    ask(12995, { when: cond.all(cond.inScene(BASS_START), cond.flag(BILLY_AWAY), cond.not(cond.flag(ANCHOR_CUT))),
      do: [foster(12997), ...weldAnchor()] }),
    ask(13072),
  ] })),
  // First time with Trevor: the tours, and the tour menu.
  dialogue.define(
    "trevor-first",
    "intro",
    dialogue.node("intro", { do: [...lines(["trevor", 12553], ["player", 12478], ["trevor", 12477], ["trevor", 12479], ["trevor", 12480], ["trevor", 12481]), act.setFlag("trevor.met")], next: "tours" }),
    dialogue.node("tours", {
      choices: [
        ask(12497, { do: lines(["trevor", 12500], ["trevor", 12501]), next: "clothes" }),
        ask(12498, { do: lines(["trevor", 12509], ["trevor", 12510]) }),
        ask(12499, { do: lines(["trevor", 12511], ["player", 12512], ["trevor", 12513], ["trevor", 12514], ["player", 12515], ["trevor", 12516], ["player", 13175]) }),
        ask(13039),
      ],
    }),
    dialogue.node("clothes", {
      choices: [
        ask(12502, { do: lines(["trevor", 12504], ["player", 12505], ["trevor", 12506]) }),
        ask(12503, { do: lines(["trevor", 12507], ["trevor", 12508], ["player", 13023], ["trevor", 13021], ["trevor", 13022], ["player", 12518]) }),
      ],
    }),
  ),
  // The following ones: Trevor's menu.
  dialogue.define(
    "trevor-talk",
    "root",
    dialogue.node("root", {
      choices: [
        ask(13026, { when: cond.not(cond.flag(TICKET_OUT)), do: lines(["trevor", 12689]), next: "root" }),
        ask(13012, { once: true, do: lines(["trevor", 12690]), next: "root" }),
        ask(13034, { when: cond.not(cond.flag(TICKET_OUT)), do: lines(["trevor", 13015]), next: "root" }),
        ask(13027),
      ],
    }),
  ),
  // Billy Anchor: lift insurance, his name, the special policies (which get him out of the room) and Overmann.
  dialogue.define(
    "billy-talk",
    "root",
    dialogue.node("root", {
      choices: [
        ask(12395, { once: true, do: lines(["billy", 12396], ["player", 12397], ["billy", 12398], ["billy", 12399]), next: "elevator" }),
        ask(12442, { once: true, do: lines(["billy", 12444], ["billy", 12443], ["player", 12445], ["billy", 12446], ["billy", 12447]), next: "root" }),
        ask(12409, { do: lines(["billy", 12410]), next: "sent" }),
        ask(12598, { once: true, do: lines(["billy", 12851], ["billy", 12852], ["player", 12864], ["billy", 12854], ["player", 12864], ["billy", 12853], ["player", 12855], ["billy", 12856], ["billy", 12857], ["player", 12858], ["billy", 12859], ["billy", 12862]), next: "root" }),
        ask(12943),
      ],
    }),
    dialogue.node("elevator", {
      choices: [
        ask(12401, { do: lines(["billy", 12402], ["billy", 12403], ["billy", 12404], ["player", 12405], ["player", 12406], ["billy", 12407], ["billy", 12408]), next: "root" }),
        ask(12385, { next: "root" }),
      ],
    }),
    dialogue.node("sent", {
      choices: [
        ask(12411, { do: lines(["billy", 12413], ["billy", 12414], ["player", 12415], ["billy", 12416], ["billy", 12424]), next: "root" }),
        // Doctor Burke: Billy goes to make a call (anchor_leave_seq) and leaves the statue unguarded.
        ask(12412, {
          do: [...lines(["billy", 12417], ["billy", 12418], ["player", 12419], ["billy", 12420], ["billy", 12421], ["player", 12422], ["billy", 12423]),
            act.animate("billy", "leave", { wait: true }), act.setFlag(BILLY_AWAY)],
        }),
        ask(12814, { next: "root" }),
      ],
    }),
  ),
];

const item = (id: string, cursorText: number): GameItemConfig => ({
  id, name: t(cursorText), spriteUrl: `${ASSETS}/menu/${id}.png`, interactionRules: {}, defaultRule: { outcome: "return" },
});
const items: GameItemConfig[] = [item(MAGAZINE, 75), item(TICKET, 189), item(ANCHOR, 191)];

export const BASS_CONTENT: GameContent = { scenes: [anchor, travelco], items, dialogues };

const r = (key: string, text: string): GameRuleConfig => ({ key, phrases: [text] });

export const BASS_RULES: GameRuleConfig[] = [
  ...Object.entries(texts as Record<string, string>).map(([id, text]) => r(t(Number(id)), text)),
  r("bass.scene.anchor", "Seguros Anchor"),
  r("bass.scene.travelco", "Travelco"),
  r("bass.joey", "Joey"),
  r(t(75), "Revista"),
  r("bass.ticket.look", "«Tours Travelco - un adulto.»"),
  r("bass.intro", "Llevas la revista de T.E. Lawrence en el bolsillo. Trevor, en Travelco, daría cualquier cosa por ella."),
];
