import { act, otherwise, type DialogDictionary, type GamePlayerConfig, type GameSceneConfig, type GameVec2, type GameVerb, type GroundArea } from "@pointclick-engine/engine-core";

const box = (x0: number, z0: number, x1: number, z1: number): GameVec2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/** The painted floor is 0.2 above `ground.y`: that way the meshes of the set count from y = 0. */
const FLOOR_Y = -0.2;
export const DOCK = { x0: 2, x1: 9, z0: -5, z1: -0.5, height: 2.4 };
/** The stairs climb towards the back; the ramp, to the right. */
export const STAIRS = { x0: 4, x1: 6.4, z0: -0.5, z1: 2.7, steps: 8 };
export const RAMP = { x0: -2.6, x1: 2, z0: -4.6, z1: -2.4 };
/** A walkway from the dock to the other side of the gate: one can go over and under it. */
export const BRIDGE = { x0: -8.4, x1: DOCK.x0, z0: -1.9, z1: -0.7 };
export const GATE = { x: -4.2, z0: -5, z1: 5 };
export const LEVER = [-3.4, 1.1, -4.6] as const;
export const PLATE = { x: 7.4, z: -2.8, half: 0.8 };

const AREAS: GroundArea[] = [
  { id: "ramp", outline: box(RAMP.x0, RAMP.z0, RAMP.x1, RAMP.z1), height: { from: [RAMP.x0, 0], to: [RAMP.x1, 0], heights: [0, DOCK.height] } },
  { id: "stairs", outline: box(STAIRS.x0, STAIRS.z0, STAIRS.x1, STAIRS.z1), height: { from: [0, STAIRS.z1], to: [0, STAIRS.z0], heights: [0, DOCK.height] } },
  { id: "dock", outline: box(DOCK.x0, DOCK.z0, DOCK.x1, DOCK.z1), height: DOCK.height },
  { id: "bridge", outline: box(BRIDGE.x0, BRIDGE.z0, BRIDGE.x1, BRIDGE.z1), height: DOCK.height, bridge: true },
  { id: "gate", outline: box(GATE.x - 0.2, GATE.z0, GATE.x + 0.2, GATE.z1), blocked: true, when: { not: { flag: "gate.open" } } },
  { id: "plate", outline: box(PLATE.x - PLATE.half, PLATE.z - PLATE.half, PLATE.x + PLATE.half, PLATE.z + PLATE.half), onEnter: [
    { when: { not: { flag: "lamp.on" } }, do: [act.setFlag("lamp.on"), act.say("stage.plate")] },
  ] },
];

export const VERBS: GameVerb[] = [
  { id: "pull", label: "stage.verb.pull", fallback: [otherwise(act.say("stage.cant"))] },
  { id: "talk" },
  { id: "look" },
];

/** Both can be played; the one who is not waits where they were left. */
export const PLAYERS: GamePlayerConfig[] = [{ id: "walker" }, { id: "porter", position: [3, DOCK.height + 0.95, -4] }];

export const TEXTS: Record<string, DialogDictionary> = {
  es: {
    "stage.verb.pull": { phrases: ["Tirar"] },
    "stage.cant": { phrases: ["De eso no se puede tirar."] },
    "stage.lever.name": { phrases: ["Palanca"] },
    "stage.lever": { phrases: ["Una palanca. Seguro que mueve la verja."] },
    "stage.pull": { phrases: ["¡La verja se abre!"] },
    "stage.pulled": { phrases: ["Ya está abierta."] },
    "stage.walker": { phrases: ["Paseante"] },
    "stage.walker.hi": { phrases: ["Aquí te espero."] },
    "stage.porter": { phrases: ["Mozo"] },
    "stage.porter.dark": { phrases: ["Con esta oscuridad no bajo ni loco."] },
    "stage.porter.thanks": { phrases: ["¡Luz! Ya puedo bajar."] },
    "stage.porter.bye": { phrases: ["Se está mejor aquí abajo."] },
    "stage.plate": { phrases: ["Al pisar la placa se ha encendido una luz."] },
  },
  en: {
    "stage.verb.pull": { phrases: ["Pull"] },
    "stage.cant": { phrases: ["I can't pull that."] },
    "stage.lever.name": { phrases: ["Lever"] },
    "stage.lever": { phrases: ["A lever. It must move the gate."] },
    "stage.pull": { phrases: ["The gate is opening!"] },
    "stage.pulled": { phrases: ["It's already open."] },
    "stage.walker": { phrases: ["Walker"] },
    "stage.walker.hi": { phrases: ["I'll wait here."] },
    "stage.porter": { phrases: ["Porter"] },
    "stage.porter.dark": { phrases: ["I'm not going down in the dark."] },
    "stage.porter.thanks": { phrases: ["Light! Now I can go down."] },
    "stage.porter.bye": { phrases: ["It's nicer down here."] },
    "stage.plate": { phrases: ["Stepping on the plate turned a light on."] },
  },
};

/** A loading dock without a painted background: everything that is seen is meshes (`StageSet`). */
export const STAGE: GameSceneConfig = {
  id: "lab-stage-3d", label: "Muelle", background: "",
  playerSpawn: [0, 0.95, 3],
  ground: { minX: -9.6, maxX: 9.6, minZ: -6.5, maxZ: 6.5, y: FLOOR_Y, walkSpeed: [4.5, 4.5], walkable: { outline: box(-9, -5, 9, 5), clearance: [0.35, 0.35] }, areas: AREAS },
  walls: [], interactions: [],
  hotspots: [{
    id: "lever", label: "stage.lever.name", position: [LEVER[0], LEVER[1], LEVER[2]], halfSize: [0.5, 0.8, 0.4], approach: [LEVER[0], 0.95, LEVER[2] + 1], approachFacing: "north", defaultVerb: "pull",
    verbs: {
      pull: [{ when: { flag: "gate.open" }, do: [act.say("stage.pulled")] }, otherwise(act.setFlag("gate.open"), act.say("stage.pull"))],
      look: [otherwise(act.say("stage.lever"))],
    },
  }],
  npcs: [{ id: "walker", name: "stage.walker", characterId: "walker", position: [0, 0.95, 3], height: 2, verbs: { talk: [otherwise(act.say("stage.walker.hi", "walker"))] } }, {
    id: "porter", name: "stage.porter", characterId: "porter", position: [3, DOCK.height + 0.95, -4], facing: "south", moveSpeed: 3, height: 2, approach: [4.4, DOCK.height + 0.95, -4], approachFacing: "west",
    verbs: { talk: [
      { when: { not: { flag: "lamp.on" } }, do: [act.say("stage.porter.dark", "porter")] },
      { when: { not: { flag: "porter.down" } }, do: [act.setFlag("porter.down"), act.say("stage.porter.thanks", "porter"), act.npcWalkTo("porter", [6.5, 0.95, 3.6], { facing: "south" })] },
      otherwise(act.say("stage.porter.bye", "porter")),
    ] },
  }],
};
