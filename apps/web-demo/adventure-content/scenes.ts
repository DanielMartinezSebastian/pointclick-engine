// Scenes of the adventure "No es un bug, es una feature".
//
// What is placed (background, floor, walls, planes, lights, hotspots, exits, NPCs, items…) is in layout/<id>.json, in the world and in the format of
// the scene editor (ADR-0018); it was placed in pixels of the 1920×1080 background and checked with screenshots. Here goes the logic of each scene,
// by id: conditions, verbs, scripts and dialogues (`SceneLogic`). See docs/authoring/01-scenes-and-hotspots.md. Each exit leaves the player next to
// the door they come in by (`spawnPosition`).
//
// adv-room (first) <-> adv-town <-> adv-mine <-> adv-backlog
//                      ^
//                      +-> adv-engine <-> adv-heap
import { act, branch, cond, otherwise, type GameSceneConfig, type GameSceneNpc } from "@pointclick-engine/engine-core";

import { adventureItems } from "./items";
import { loadLayout } from "./scene-layouts";
import { sceneFromLayout, type SceneLogic } from "../editor-model/sceneDoc";
import { applyAdventureLighting } from "./lighting";
import { GLITCH_DIALOGUE_ID, GLITCH_FREE_DIALOGUE_ID, HELIX_DIALOGUE_ID } from "./dialogues";

export const ADVENTURE_INITIAL_SCENE_ID = "adv-room";

/**
 * `GameSceneNpc` has no `useItemDefault` (only hotspots do): to give an answer of its own to any item without a rule, `useItem` is filled in with a
 * branch for each remaining item.
 */
const npcItemRules = (
  rules: NonNullable<GameSceneNpc["useItem"]>,
  fallbackKey: string,
): NonNullable<GameSceneNpc["useItem"]> => ({
  ...Object.fromEntries(
    adventureItems
      .filter((item) => !(item.id in rules))
      .map((item) => [item.id, [otherwise(act.say(fallbackKey))]]),
  ),
  ...rules,
});

// Night and fog outside, ready for the owner to try them (/lab/exterior): the story does not set these flags. Each scene with an outside has, for
// each group, an entry for night, one for fog and the daytime one (without a condition), in that order.
const EXTERIOR_NIGHT = cond.flag("exterior.night");
const EXTERIOR_FOG = cond.flag("exterior.fog");
/** The conditions of that atmosphere: night and fog of each of the `groups` groups, by position. */
const exteriorAtmosphereLogic = (groups: number): NonNullable<SceneLogic["atmosphere"]> => Object.fromEntries([
  ...Array.from({ length: groups }, (_, i) => [`atmosphere-${i}`, { when: EXTERIOR_NIGHT }]),
  ...Array.from({ length: groups }, (_, i) => [`atmosphere-${groups + i}`, { when: EXTERIOR_FOG }]),
]);

// ---------------------------------------------------------------------------------------------
// adv-room: tutorial. The painted door has no exit until it is repaired (puzzle 1); then it opens onto a corridor: the frame and the wall are planes
// with a gap and a floor line, the corridor is seen through the gap with parallax, and David crosses it covered by the jambs.
// ---------------------------------------------------------------------------------------------
const DOOR_OPEN = cond.flag("door.fixed");
// The layout of the room is in layout/adv-room.json (ADR-0018); here, only its logic. What is in the JSON (see
// docs/authoring/01-scenes-and-hotspots.md):
// - Window of the desk: the outside in layers (sky, mountains and horizon, groups "exterior" and "exterior-far") behind the glass, with the frame on
//   top.
// - Repaired door: the corridor with a depth map seen through the gap, the window of the corridor with the same outside, the wall and the frame with
//   a floor line, which cast shadows from the lights of the corridor (the frame, with its U-shaped silhouette), and the back wall that receives
//   shadows (`shadowWalls`).
// - Walkable area true to the drawing: it goes around the desk and the bed, and in through the gap of the door.
const ROOM_LOGIC: SceneLogic = {
  id: "adv-room",
  music: {
    trackUrl: "/assets/audio/music/personal-room-loop.mp3",
    persistAcrossScenes: false,
    volume: 0.55,
    fadeMs: 1000,
  },
  // Only the first time: the flag, not `visited`.
  onEnter: [
    branch(
      cond.not(cond.flag("intro.done")),
      act.setFlag("intro.done"),
      act.say("intro.1", "programmer"),
      act.say("intro.2", "programmer"),
    ),
  ],
  // The gap of the door, closed until it is repaired.
  walls: { "wall-0": { when: cond.not(DOOR_OPEN) } },
  overlays: { "bed-empty": { when: cond.flag("semicolon.found") } },
  // The lamp of the corridor, and the light that comes in through the open door.
  lights: { "hallway-lamp": { when: DOOR_OPEN }, "hallway-spill": { when: DOOR_OPEN } },
  // What is seen, and what covers, through the door only exists once it is repaired.
  planes: Object.fromEntries(
    ["hallway-window-sky", "hallway-window-mountains", "hallway-window-skyline", "room-hallway", "room-wall", "room-door-frame"]
      .map((id) => [id, { when: DOOR_OPEN }]),
  ),
  atmosphere: exteriorAtmosphereLogic(2),
  hotspots: {
    // The player goes to the corner of the desk before acting (`approach`, in the JSON).
    computer: {
      verbs: {
        // Three states: reading the log; giving the sticky note (after the glitch's hint); filler.
        look: [
          branch(cond.not(cond.flag("log.read")), act.setFlag("log.read"), act.say("computer.log")),
          branch(
            cond.all(cond.flag("hint.postit"), cond.not(cond.flag("note.given"))),
            act.setFlag("note.given"),
            act.giveItem("sticky-note"),
            act.say("computer.note"),
          ),
          otherwise(act.say("computer.idle")),
        ],
        use: [otherwise(act.say("computer.use"))],
      },
      useItem: {
        semicolon: [
          branch(cond.flag("door.fixed"), act.say("computer.alreadyFixed")),
          otherwise(
            act.removeItem("semicolon"),
            act.setFlag("door.fixed"),
            act.say("computer.fixed"),
          ),
        ],
      },
      useItemDefault: [otherwise(act.say("computer.nothing"))],
    },
    bed: {
      verbs: {
        look: [
          branch(cond.flag("semicolon.found"), act.say("bed.empty")),
          otherwise(
            act.setFlag("semicolon.found"),
            act.giveItem("semicolon"),
            act.say("bed.look"),
          ),
        ],
      },
      useItemDefault: [otherwise(act.say("bed.nothing"))],
    },
    // The painted door, while it is not repaired: the notice the blocked exit used to give (now the wall of the gap does not let them reach it).
    "room-door": {
      visibleWhen: cond.not(DOOR_OPEN),
      verbs: {
        look: [otherwise(act.say("door.blocked"))],
        use: [otherwise(act.say("door.blocked"))],
      },
      useItemDefault: [otherwise(act.say("door.blocked"))],
    },
  },
  transitions: {
    // At the far end of the corridor: it is only reached with the door repaired (before that, the wall of the gap closes it); the `blocked` stays for
    // whoever fires the exit by its id.
    "room-to-town": { when: DOOR_OPEN, blocked: [act.say("door.blocked")] },
  },
};

// ---------------------------------------------------------------------------------------------
// adv-town: the hub. The looping glitch blocks the way to the engine (puzzles 2, 3 and 5). Square (layout/adv-town.json): house at the top right,
// mine at the top left and WIP gate on the left; sky, mountains and horizon in layers with room for the camera following.
// ---------------------------------------------------------------------------------------------
const TOWN_LOGIC: SceneLogic = {
  id: "adv-town",
  music: { trackUrl: "/assets/audio/music/town-loop.mp3", volume: 0.6, fadeMs: 800 },
  // The cyan light of the gate, open once the glitch is freed.
  lights: { "engine-door-glow": { when: cond.flag("glitch.fixed") } },
  // The mine and the gate open, with a darkness and an emissive layer of their own.
  planes: { "mine-open": { when: cond.flag("backlog.open") }, "gate-open": { when: cond.flag("glitch.fixed") } },
  atmosphere: exteriorAtmosphereLogic(2),
  hotspots: {
    "mine-door": {
      verbs: {
        look: [
          branch(cond.flag("backlog.open"), act.say("mine.open")),
          otherwise(act.say("mine.locked")),
        ],
        use: [
          branch(cond.flag("backlog.open"), act.say("mine.open")),
          otherwise(act.say("mine.locked")),
        ],
      },
      useItem: {
        // The sticky note is not spent: the mine stays open by a flag.
        "sticky-note": [
          branch(cond.flag("backlog.open"), act.say("mine.already")),
          otherwise(act.setFlag("backlog.open"), act.say("mine.unlock")),
        ],
      },
      useItemDefault: [otherwise(act.say("mine.nothing"))],
    },
  },
  npcs: {
    // The glitch in a loop, going round the circle of footprints. It is hidden once freed; `glitch-free` shows up instead, to one side (the `speaker`
    // has to be the id of the visible NPC).
    glitch: {
      visibleWhen: cond.not(cond.flag("glitch.fixed")),
      dialogueId: GLITCH_DIALOGUE_ID,
      verbs: { look: [otherwise(act.say("glitch.look"))] },
      useItem: npcItemRules({
        // Rubber duck debugging: explaining the problem to it lets the hint out.
        "duck-beak": [
          branch(cond.flag("hint.postit"), act.say("glitch.duck.again", "glitch")),
          otherwise(
            act.setFlag("hint.postit"),
            act.say("glitch.duck.david"),
            act.say("glitch.duck.reveal", "glitch"),
          ),
        ],
        // It leaves the loop. The change of state goes AFTER the `say`: on setting `glitch.fixed` the glitch is hidden, and the phrase would come out
        // over David. If the script is cancelled during the `say`, nothing has changed and the player can repeat it.
        break: [
          otherwise(
            act.say("glitch.freed", "glitch"),
            act.removeItem("break"),
            act.setFlag("glitch.fixed"),
          ),
        ],
      }, "glitch.nothing"),
    },
    "glitch-free": { visibleWhen: cond.flag("glitch.fixed"), dialogueId: GLITCH_FREE_DIALOGUE_ID },
  },
  transitions: {
    "town-to-mine": { when: cond.flag("backlog.open"), blocked: [act.say("mine.locked")] },
    "town-to-engine": {
      when: cond.flag("glitch.fixed"),
      blocked: [act.say("glitch.welcome", "glitch"), act.say("glitch.blocked.david")],
    },
  },
};

// ---------------------------------------------------------------------------------------------
// adv-mine: the tunnel between the town and the backlog. No puzzles: it is walked through. Put together from pieces over an empty background
// (assets-src/generated/mine-layers.mjs): posts and objects are planes at depth 0 that are painted by their feet (`baseZ`) and cover David when he is
// behind; posts and crates cast the shadow of the flashlight and the lamp (ADR-0017) on the rock walls (`shadowWalls`); the rocks at the bottom
// always cover David. In half darkness: the flashlight, which waits on the TODO crates, is the main light. The light is that of lighting/mine.json,
// reviewed by the owner.
// ---------------------------------------------------------------------------------------------
const MINE_LOGIC: SceneLogic = {
  id: "adv-mine",
  music: { trackUrl: "/assets/audio/music/dungeon-loop.mp3", volume: 0.45, fadeMs: 1200 },
  hotspots: {
    "mine-crates": { verbs: { look: [otherwise(act.say("mine.crates"))], use: [otherwise(act.say("mine.crates.use"))] } },
  },
};

// ---------------------------------------------------------------------------------------------
// adv-backlog: the imported hero and the material nobody looks at (puzzle 4).
// ---------------------------------------------------------------------------------------------
const BACKLOG_LOGIC: SceneLogic = {
  id: "adv-backlog",
  music: { trackUrl: "/assets/audio/music/dungeon-loop.mp3", volume: 0.5, fadeMs: 1200 },
  npcs: {
    // The id `helix` stays (dialogues, saved games); the character is the imported hero, standing on the pedestal `imported_asset_FINAL_v3`.
    helix: {
      visibleWhen: cond.not(cond.flag("helix.home")),
      dialogueId: HELIX_DIALOGUE_ID,
      verbs: { look: [otherwise(act.say("helix.look"))] },
      useItem: npcItemRules({
        // Giving them their pointer back: they give the `break` and leave. The `break` is handed over before the phrase; the flag that hides them
        // goes AFTER it (otherwise the phrase would come out over David).
        "valid-pointer": [
          otherwise(
            act.removeItem("valid-pointer"),
            act.giveItem("break"),
            act.say("helix.home", "helix"),
            act.setFlag("helix.home"),
          ),
        ],
      }, "helix.nothing"),
    },
  },
};

// ---------------------------------------------------------------------------------------------
// adv-engine: the engine room. Build console and intercom (puzzles 6 and 8). The door to the town is seen in layers, with the camera following.
// ---------------------------------------------------------------------------------------------
/** With both errors solved, the screen of the console goes from red to green. */
const ENGINE_OK = cond.all(cond.flag("programmer.awake"), cond.flag("leak.fixed"));
const ENGINE_LOGIC: SceneLogic = {
  id: "adv-engine",
  overlays: { "engine-ok": { when: ENGINE_OK } },
  // The screen of the console: red with the errors, green when it compiles. Only one at a time.
  lights: { "console-errors": { when: cond.not(ENGINE_OK) }, "console-ok": { when: ENGINE_OK } },
  atmosphere: exteriorAtmosphereLogic(2),
  hotspots: {
    console: {
      verbs: {
        look: [otherwise(act.say("console.look"))],
        use: [
          // Already compiled (this branch reads `game.finished`).
          branch(cond.flag("game.finished"), act.say("console.done")),
          // Both errors solved: it compiles. The flag goes first; the `call`, last, so that the credits come out after the last bubble.
          branch(
            ENGINE_OK,
            act.setFlag("game.finished"),
            act.say("console.compiling"),
            act.say("console.ok"),
            act.say("ending.programmer", "programmer"),
            act.call("credits"),
          ),
          branch(cond.flag("programmer.awake"), act.say("console.fail.heap")),
          branch(cond.flag("leak.fixed"), act.say("console.fail.sleep")),
          // No error solved: it lists them. It does not change the state (it can be repeated without effect).
          otherwise(act.say("console.fail")),
        ],
      },
      useItemDefault: [otherwise(act.say("console.nothing"))],
    },
    intercom: {
      verbs: {
        look: [otherwise(act.say("intercom.look"))],
        use: [
          branch(cond.flag("programmer.awake"), act.say("intercom.already")),
          otherwise(act.say("intercom.use")),
        ],
      },
      useItem: {
        coffee: [
          branch(cond.flag("programmer.awake"), act.say("intercom.already")),
          otherwise(
            act.removeItem("coffee"),
            act.setFlag("programmer.awake"),
            act.say("intercom.coffee", "programmer"),
          ),
        ],
      },
      useItemDefault: [otherwise(act.say("intercom.nothing"))],
    },
  },
};

// ---------------------------------------------------------------------------------------------
// adv-heap: the memory leak (puzzle 7). The river of magma is seen through the opening of the cave (ADR-0015): the cave is a plane with a transparent
// opening and, behind it, the view of the river is a living plane (flow, glyphs and lights) with parallax.
// ---------------------------------------------------------------------------------------------
const LEAK_FIXED = cond.flag("leak.fixed");
const HEAP_LOGIC: SceneLogic = {
  id: "adv-heap",
  // The animated drip and the dry leak, until the bucket is put down.
  overlays: { "leak-flow": { when: cond.not(LEAK_FIXED) } },
  planes: { "leak-dry": { when: cond.not(LEAK_FIXED) }, "heap-bucket": { when: LEAK_FIXED } },
  atmosphere: exteriorAtmosphereLogic(1),
  hotspots: {
    leak: {
      verbs: {
        look: [otherwise(act.say("leak.look"))],
        use: [
          branch(LEAK_FIXED, act.say("leak.already")),
          otherwise(act.say("leak.use")),
        ],
      },
      useItem: {
        bucket: [
          branch(LEAK_FIXED, act.say("leak.already")),
          otherwise(
            act.removeItem("bucket"),
            act.setFlag("leak.fixed"),
            act.say("leak.bucket.david"),
            act.say("leak.bucket.programmer", "programmer"),
          ),
        ],
      },
      useItemDefault: [otherwise(act.say("leak.nothing"))],
    },
  },
};

/** The logic of each scene; its layout, in `layout/<id>.json`. `validateLayout` checks that they match. */
export const ADVENTURE_LAYOUT_LOGIC: readonly SceneLogic[] = [ROOM_LOGIC, TOWN_LOGIC, MINE_LOGIC, BACKLOG_LOGIC, ENGINE_LOGIC, HEAP_LOGIC];

export const adventureScenes: GameSceneConfig[] = ADVENTURE_LAYOUT_LOGIC
  .map((logic) => sceneFromLayout(logic, loadLayout(logic.id)))
  .map(applyAdventureLighting);
