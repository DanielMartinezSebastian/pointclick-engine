// Bloque 2, salas 0 y 2: reparación del transportador (JOEY_MISSION 4182, TRANS_MISSION 4183), su ciclo (LOADER_START
// 4264, LOADER_LOGIC 4263), el ascensor (TOP_LIFT_LOGIC 4194/4195, TOP_BARREL_LOGIC 4170) y la bajada (HOLE_ACTION 4176).
import { act, branch, cond, getWorldState, otherwise, type Action, type GameRuntime, type GameSceneNpc, type ScriptRun } from "@pointclick-engine/engine-core";
import { S0_HIGH, S0_LOW, S2 } from "../bass-opening/ids";
import { ALARM_ACTIVE, EYE_OPEN, JOEY_MISSION, LIFT_BARREL, LIFT_FAR, LIFT_MOVING, LIFT_NEAR, LIFT_RUN, LOADER_ALIVE, LOADER_PHASE, S3, SLIDE } from "./ids";
import { at, cycles, kit, line, say, shrug } from "./room";
import { framesOf } from "./machineVisuals";
import assets from "./machine.json";

const LIFT_SFX = "/assets/demos/bass-full/sfx/section-1-4-lift.wav"; // fx275 (banco 1, muestra 4) con su bucle desenrollado.
export const liftSfx = (scene: string) => act.branch(branch(cond.inScene(scene), act.playSfx(LIFT_SFX)));
/** Lo que dura un clip de `machine.json`, en espera de reloj (sirve también fuera de pantalla). */
export const during = (sprite: string, name: string) => cycles(framesOf(sprite, name));

// ── Transportador ────────────────────────────────────────────────────────────────────────────────────────────────
/** El transportador (y Reich) cruzan puertas y foso: no usan la zona de paso de Foster. */
export const FREE_GROUND = { ...kit.groundBehind(600), minX: -60, maxX: 60, minZ: -80, maxZ: 80 };
const PX = kit.standAt(500, 600)[0] / 100 - kit.standAt(0, 600)[0] / 100;
const rowDepth = (y: number) => Math.abs(at(0, y + 8)[2] - at(0, y)[2]) / 8;
type Point = [number, number];
/** Recorre los tramos que calcula el autoroute del juego: `step` px por ciclo en horizontal y uno en vertical. */
const route = (scene: string, id: string, step: number, [from, ...points]: Point[], facing?: "west" | "east"): Action[] =>
  points.map(([x, y], i) => {
    const [fromX, fromY] = points[i - 1] ?? from!;
    return act.npcWalkTo(id, at(x, y), { sceneId: scene, wait: true,
      speed: fromX === x ? 12.5 * rowDepth(Math.min(fromY, y)) : step * 12.5 * PX,
      ...(i === 0 ? { from: at(...from!) } : {}), ...(facing && i === points.length - 1 ? { facing } : {}) });
  });
const phase = (n: number) => act.setFlag(LOADER_PHASE, n);
/**
 * Los tramos son los del AutoRoute original sobre la rejilla de cada sala. Etapas: 1 sale de la nave recién reparado y
 * 10, tras dejar un barril; 2 va al punto de carga (planta 0); 3 carga el barril; 4 vuelve; 5 llega al ascensor;
 * 6-8 deja el barril y retrocede; 9 se aparta y manda bajar el ascensor. En la planta 0 usa el megaset pequeño.
 */
export function loaderRoutine(n: number, floor: string = S0_LOW): Action[] {
  if (n === 1) return [...route(S2, "loader", 2, [[80, 112], [0, 112]]), phase(2)];
  if (n === 10) return [...route(S2, "loader", 2, [[96, 128], [96, 112], [0, 112]]), phase(2)];
  if (n === 2) return [...route(floor, "loader", 1, [[280, 144], [256, 144], [256, 160], [80, 160]], "west"), phase(3)];
  if (n === 3) return [act.branch(branch(cond.inScene(floor), act.animate("load_point", "active"))), during("loader_load", "play"), phase(4)];
  if (n === 4) return [...route(floor, "loader_full", 1, [[80, 160], [288, 160]]), phase(5)];
  // LIFT_WAIT 4167: si suena la alarma al entrar, espera apartado a que Hobbins termine en el cuadro.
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
/** El ascensor baja con el barril, tarda 70 ciclos y vuelve; mientras está abajo, el foso queda abierto. */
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

// ── Reparación y bajada ──────────────────────────────────────────────────────────────────────────────────────────
/** TRANS_MISSION y JOEY_MISSION: Foster se coloca, Joey le pide que no mire y arranca el transportador. */
export const REPAIR_LOADER: Action[] = [
  act.lockInput(true), act.setFlag(JOEY_MISSION, false), act.walkTo(at(80, 128), { through: true }), act.face("north"), act.npcWalkTo("joey", at(128, 112), { wait: true }),
  line("joey", 4429), line("joey", 4430), line("joey", 4431), line("player", 4432), line("joey", 4433),
  act.animate("joey", "jump", { wait: true }), act.setFlag(LOADER_ALIVE), phase(1), line("joey", 4434),
  act.npcWalkTo("joey", null), act.lockInput(false),
];
/** HOLE_ACTION: Foster salta al foso y cae en el horno. No hay vuelta: el transportador se queda arriba. */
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
    // La pasarela enseña la misma planta: repite allí el paseo, sin decidir la etapa.
    if (n === 2 || n === 4) loader.push(runtime.runScript(loaderRoutine(n, S0_HIGH).slice(0, -1), { lane: "bass.loader.high", interrupt: true }));
  };
  const startLift = () => { lift?.cancel(); lift = flags()[LIFT_RUN] ? runtime.runScript(LIFT_CYCLE, { lane: "bass.lift", interrupt: true }) : undefined; };
  // Una bajada a medias deja a Foster en pie; las etapas del transportador se repiten desde su inicio.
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
