// Block 2, rooms 0 and 2: repairing the transporter (JOEY_MISSION 4182, TRANS_MISSION 4183), its cycle (LOADER_START 4264, LOADER_LOGIC 4263), the
// lift (TOP_LIFT_LOGIC 4194/4195, TOP_BARREL_LOGIC 4170) and the way down (HOLE_ACTION 4176).
import { act, branch, cond, getWorldState, otherwise, type Action, type GameRuntime, type GameSceneNpc, type ScriptRun } from "@pointclick-engine/engine-core";
import { S0_HIGH, S0_LOW, S2 } from "../bass-opening/ids";
import { ALARM_ACTIVE, EYE_OPEN, JOEY_MISSION, LIFT_BARREL, LIFT_FAR, LIFT_MOVING, LIFT_NEAR, LIFT_RUN, LOADER_ALIVE, LOADER_PHASE, S3, SLIDE } from "./ids";
import { at, cycles, kit, line, say, shrug } from "./room";
import { framesOf } from "./machineVisuals";
import assets from "./machine.json";

const LIFT_SFX = "/assets/demos/bass-full/sfx/section-1-4-lift.wav"; // fx275 (bank 1, sample 4) with its loop unrolled.
export const liftSfx = (scene: string) => act.branch(branch(cond.inScene(scene), act.playSfx(LIFT_SFX)));
/** How long a clip of `machine.json` lasts, waiting by the clock (it works off-screen too). */
export const during = (sprite: string, name: string) => cycles(framesOf(sprite, name));

// ── Transportador ────────────────────────────────────────────────────────────────────────────────────────────────
/** The transporter (and Reich) go through doors and pit: they do not use Foster's walkable area. */
export const FREE_GROUND = { ...kit.groundBehind(600), minX: -60, maxX: 60, minZ: -80, maxZ: 80 };
const PX = kit.standAt(500, 600)[0] / 100 - kit.standAt(0, 600)[0] / 100;
const rowDepth = (y: number) => Math.abs(at(0, y + 8)[2] - at(0, y)[2]) / 8;
type Point = [number, number];
/** It follows the stretches the game's autoroute works out: `step` px per cycle across and one up or down. */
const route = (scene: string, id: string, step: number, [from, ...points]: Point[], facing?: "west" | "east"): Action[] =>
  points.map(([x, y], i) => {
    const [fromX, fromY] = points[i - 1] ?? from!;
    return act.npcWalkTo(id, at(x, y), { sceneId: scene, wait: true,
      speed: fromX === x ? 12.5 * rowDepth(Math.min(fromY, y)) : step * 12.5 * PX,
      ...(i === 0 ? { from: at(...from!) } : {}), ...(facing && i === points.length - 1 ? { facing } : {}) });
  });
const phase = (n: number) => act.setFlag(LOADER_PHASE, n);
/**
 * The stretches are those of the original AutoRoute over the grid of each room. Stages: 1 leaves the bay just repaired and 10, after leaving a
 * barrel; 2 goes to the loading point (floor 0); 3 loads the barrel; 4 comes back; 5 reaches the lift; 6-8 leaves the barrel and backs off; 9 moves
 * aside and sends the lift down. On floor 0 it uses the small megaset.
 */
export function loaderRoutine(n: number, floor: string = S0_LOW): Action[] {
  if (n === 1) return [...route(S2, "loader", 2, [[80, 112], [0, 112]]), phase(2)];
  if (n === 10) return [...route(S2, "loader", 2, [[96, 128], [96, 112], [0, 112]]), phase(2)];
  if (n === 2) return [...route(floor, "loader", 1, [[280, 144], [256, 144], [256, 160], [80, 160]], "west"), phase(3)];
  if (n === 3) return [act.branch(branch(cond.inScene(floor), act.animate("load_point", "active"))), during("loader_load", "play"), phase(4)];
  if (n === 4) return [...route(floor, "loader_full", 1, [[80, 160], [288, 160]]), phase(5)];
  // LIFT_WAIT 4167: if the alarm sounds on coming in, it waits aside for Hobbins to finish at the panel.
  if (n === 5) return [act.branch(
    branch(cond.flag(ALARM_ACTIVE), ...route(S2, "loader_full", 2, [[-16, 136], [24, 136], [24, 112], [88, 112]]),
      act.waitForFlag(ALARM_ACTIVE, false), ...route(S2, "loader_full", 2, [[88, 112], [88, 128], [120, 128]], "east")),
    otherwise(...route(S2, "loader_full", 2, [[-16, 136], [24, 136], [24, 128], [120, 128]], "east"))), phase(6)];
  if (n === 6) return [during("loader_unload", "seq1"), act.setFlag(LIFT_BARREL, "on"), phase(7)];
  if (n === 7) return [during("loader_unload", "seq2"), phase(8)];
  if (n === 8) return [during("loader_unload", "reverse"), phase(9)];
  if (n === 9) return [...route(S2, "loader", 2, [[112, 128], [96, 128]]), act.setFlag(LIFT_RUN), phase(10)];
  return [];
}
/** The lift goes down with the barrel, takes 70 cycles and comes back; while it is down, the pit stays open. */
export const LIFT_CYCLE: Action[] = [
  act.setFlag(LIFT_MOVING), liftSfx(S2), act.setFlag(LIFT_BARREL, "down"), act.setFlag(LIFT_NEAR, "down"), act.setFlag(LIFT_FAR, "down"),
  during("lift_near", "down"), act.setFlag(LIFT_NEAR, "gone"), act.setFlag(LIFT_BARREL, false),
  cycles(framesOf("lift_far", "down") - framesOf("lift_near", "down")), act.setFlag(LIFT_FAR, "gone"),
  cycles(70 - 17 - framesOf("lift_far", "down") + framesOf("lift_near", "down")), liftSfx(S2), cycles(17),
  act.setFlag(LIFT_MOVING, false), act.setFlag(LIFT_FAR, "up"), cycles(11), act.setFlag(LIFT_NEAR, "up"),
  during("lift_near", "up"), act.setFlag(LIFT_NEAR, false), act.setFlag(LIFT_FAR, false), act.setFlag(LIFT_RUN, false),
];

const loaderNpc = (id: "loader" | "loader_full", small: boolean, position: Point, phases: number[]): GameSceneNpc => {
  const character = `${small ? "sml_" : ""}${id}` as "loader" | "loader_full" | "sml_loader" | "sml_loader_full";
  const warn = [otherwise(...say(4168, 4169))]; // TRANS_ALIVE_ACTION 4180
  return { id, name: "t.4426", characterId: `machine-${character}`, position: at(...position), facing: "west",
    height: kit.spriteHeight(assets.actors[character].size[1]! * 6), navigationGround: FREE_GROUND, navigationPadding: 0,
    visibleWhen: cond.any(...phases.map((equals) => cond.flag(LOADER_PHASE, { equals }))),
    hasCollision: false, castShadow: false, receivesLight: false,
    verbs: { look: warn, use: warn, talk: warn }, useItemDefault: [otherwise(shrug())] };
};
export const CONVEYOR_LOADERS = [loaderNpc("loader", false, [80, 112], [1, 9, 10]), loaderNpc("loader_full", false, [-16, 136], [5])];
export const FACTORY_LOADERS = [loaderNpc("loader", true, [280, 144], [2]), loaderNpc("loader_full", true, [80, 160], [4])];

// ── Repair and way down ─────────────────────────────────────────────────────────────────────────────────────────
/** TRANS_MISSION and JOEY_MISSION: Foster takes their place, Joey asks them not to look and starts the transporter. */
export const REPAIR_LOADER: Action[] = [
  act.lockInput(true), act.setFlag(JOEY_MISSION, false), act.walkTo(at(80, 128), { through: true }), act.face("north"), act.npcWalkTo("joey", at(128, 112), { wait: true }),
  line("joey", 4429), line("joey", 4430), line("joey", 4431), line("player", 4432), line("joey", 4433),
  act.animate("joey", "jump", { wait: true }), act.setFlag(LOADER_ALIVE), phase(1), line("joey", 4434),
  act.npcWalkTo("joey", null), act.lockInput(false),
];
/** HOLE_ACTION: Foster jumps into the pit and falls in the furnace. There is no way back: the transporter stays upstairs. */
export const DESCEND: Action[] = [
  act.lockInput(true), act.setFlag("opening.staged"), act.setFlag(SLIDE, "top"), during("foster_slide", "play"), phase(0),
  act.setFlag(SLIDE, "bottom"), act.changeScene(S3, at(208, 160)), during("foster_slide2", "play"),
  act.setFlag(SLIDE, false), act.setFlag("opening.staged", false), act.lockInput(false), act.setFlag(EYE_OPEN),
];

export function installBassMachine(runtime: GameRuntime): () => void {
  const flags = () => getWorldState().flags;
  let loader: ScriptRun[] = [], lift: ScriptRun | undefined;
  const startLoader = () => {
    loader.forEach((run) => run.cancel());
    const n = Number(flags()[LOADER_PHASE] || 0);
    const script = loaderRoutine(n);
    loader = script.length ? [runtime.runScript(script, { lane: "bass.loader", interrupt: true })] : [];
    // The walkway shows the same floor: it repeats the walk there, without deciding the stage.
    if (n === 2 || n === 4) loader.push(runtime.runScript(loaderRoutine(n, S0_HIGH).slice(0, -1), { lane: "bass.loader.high", interrupt: true }));
  };
  const startLift = () => { lift?.cancel(); lift = flags()[LIFT_RUN] ? runtime.runScript(LIFT_CYCLE, { lane: "bass.lift", interrupt: true }) : undefined; };
  // A way down cut halfway leaves Foster standing; the stages of the transporter are repeated from their beginning.
  const resume = () => {
    if (flags()[SLIDE]) for (const name of [SLIDE, "opening.staged"]) runtime.executeCommand({ type: "state:setFlag", name, value: false });
    startLoader(); startLift();
  };
  const offs = [
    runtime.on("state:flagChanged", (event) => {
      if (event.name === LOADER_PHASE) startLoader();
      if (event.name === LIFT_RUN && event.value) startLift();
    }),
    runtime.on("game:loaded", (event) => { if (event.applied) resume(); }),
  ];
  resume();
  return () => { offs.forEach((off) => off()); loader.forEach((run) => run.cancel()); lift?.cancel(); };
}
