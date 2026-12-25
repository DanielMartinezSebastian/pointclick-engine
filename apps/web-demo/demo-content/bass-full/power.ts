// Bloque 3b: pantallas 5 (Skorl, 8210-8214) y 18 (planta motriz, 8273-8307), con Gordon (GORDON_SPEECH 8457), su viaje al
// vestíbulo (STEAM_FRIGHT 8277) y la ayuda de Joey con los botones (JOEY_BUTTON_MISSION 8300).
import { act, branch, cond, dialogue, getSceneState, getWorldState, otherwise, type Action, type Branch, type Condition, type GameRuntime, type GameSceneConfig, type GameSceneNpc, type NpcFacing, type ScriptRun } from "@pointclick-engine/engine-core";
import { OPENING_DEATH } from "../bass-opening";
import { WALKWAY_MUSIC } from "../bass-opening/music";
import { BASS_HOVER } from "../bass-ref";
import { BULB, BULB_OUT, FOSTER_DEATH, GORDON_AWAKE, GORDON_BACK, GORDON_GONE, GORDON_TRIP, JOEY_MISSION, JOEY_PUSH, JOEY_UP, LEFT_NUT, LIFT_DEAD, LIFT_POWER, MOTOR_OFF, POWER_DOOR, POWER_OFF, PUTTY, PUTTY_IN, RIGHT_NUT, S18, S5, S6, S9, SHADES, SPANNER, STEAM } from "./ids";
import { FREE_GROUND } from "./machine";
import { actorFeet, actorHeight, POWER_SPRITES, powerFrames } from "./powerVisuals";
import { at, cycles, importedRoom, kit, line, player, say, shrug, type Box } from "./room";
import { ask, both, go, height, joey, joeyIn, pending } from "./walkway";

const SFX = "/assets/demos/bass-full/sfx";
/** Punto al que volver tras una muerte: la interfaz guarda la partida justo antes. */
export const BASS_CHECKPOINT = "bass.checkpoint";
const no = (flag: string) => cond.not(cond.flag(flag));
const is = (flag: string, equals: string | number) => cond.flag(flag, { equals });
const locked = (...script: Action[]): Action[] => [act.lockInput(true), ...script, act.lockInput(false)];

/** Personaje fijo: caja de ratón del compact, en píxeles de pantalla, respecto a sus pies. */
const PX = kit.standAt(5, 0)[0] - kit.standAt(0, 0)[0];
const clickBox = ([x0, y0, x1, y1]: Box, [fx, fy]: [number, number]): NonNullable<GameSceneNpc["clickBox"]> => ({
  halfSize: [(x1 - x0) / 2 * PX, kit.spriteHeight((y1 - y0) * 6) / 2, 0.05],
  offset: [((x0 + x1) / 2 - fx) * PX, kit.spriteHeight((fy - (y0 + y1) / 2) * 6) - 0.95, 0],
});
export const seated = (id: string, actor: Parameters<typeof actorFeet>[0], characterId: string, name: number, box: Box, approach: [number, number, NpcFacing]): GameSceneNpc => ({
  id, characterId, name: `t.${name}`, position: at(...actorFeet(actor)), height: actorHeight(actor), facing: "south", clickBox: clickBox(box, actorFeet(actor)),
  approach: at(approach[0], approach[1]), approachFacing: approach[2], hasCollision: false, castShadow: false, receivesLight: false,
});
export const talkVerbs = (...branches: Branch[]) => ({ look: branches, use: branches, talk: branches });

// ── Skorl: GUARD_SPEECH 8458 ─────────────────────────────────────────────────────────────────────────────────────
type Speaker = Parameters<typeof line>[0] | "skorl" | "gordon" | "gordon_walker";
const lines = (speaker: Speaker, ...ids: number[]) => ids.map((id) => act.say(`t.${id}`, speaker));
const skorl = (...ids: number[]) => lines("skorl", ...ids);
const worried = (id: number): Action[] => [act.animate("skorl", "worried"), ...skorl(id), act.animate("skorl", "rest")];
const asked = (name: string) => cond.flag(`skorl.${name}`);
const note = (name: string, value?: number) => act.setFlag(`skorl.${name}`, value);
/** `guard_stat`: 1, Foster ha hecho de ventrílocuo; 2 y siguientes, Skorl está estresado. */
const stress = (n: number) => is("skorl.stat", n);
const SKORL_END = [act.branch(branch(cond.all(asked("until"), asked("leave")), note("later")))];
export const SKORL_FIRST = dialogue.define("bass.skorl-first", "root", dialogue.node("root", {
  do: [line("player", 8444), ...skorl(8445, 8446), ...joey(8498), ...skorl(8505)],
  choices: [
    ask(8506, { do: [...worried(8508), line("player", 8513), line("player", 8514), ...skorl(8515), line("player", 8516), ...skorl(8517, 8518), note("stat", 1)] }),
    ask(8507, { do: [...skorl(8509, 8510), line("player", 8511), ...skorl(8512), ...joey(8519), ...worried(8520), note("stat", 2)] }),
  ],
}));
export const SKORL_TALK = dialogue.define("bass.skorl", "root", dialogue.node("root", { choices: [
  ask(8447, { next: "root", when: cond.not(asked("until")), do: [...skorl(8449, 8450), note("until"), act.setFlag("knows.linc")] }),
  ask(8448, { next: "root", when: cond.not(asked("leave")), do: [...skorl(8451, 8452), act.branch(branch(stress(1), ...skorl(8530))), note("leave")] }),
  ask(8815, { do: [...skorl(8816), act.branch(branch(stress(2), note("stat", 3)), branch(stress(3), note("stat", 4)))] }),
] }));
export const SKORL_LATER = dialogue.define("bass.skorl-later", "root",
  dialogue.node("root", { choices: [
    ask(8817, { next: "root", when: cond.not(asked("job")), do: [...skorl(8818, 8881, 8882), note("job")] }),
    ask(8527, { next: "root", when: cond.not(asked("security")), do: [...skorl(8663), line("player", 8664), ...skorl(8665, 8885),
      act.branch(branch(no("knows.hobart"), line("player", 8597), ...skorl(8599), act.setFlag("knows.hobart"))), note("security")] }),
    ask(8457, { next: "linc", when: cond.all(cond.flag("knows.linc"), cond.not(asked("linc"))), do: [...skorl(8484), note("linc")] }),
    ask(8883, { do: [...skorl(8884), act.branch(branch(stress(2), ...skorl(8528)), branch(stress(3), ...skorl(8529)))] }),
  ] }),
  dialogue.node("linc", { choices: [
    ask(8521, { next: "root", do: skorl(8523, 8524, 9114) }),
    ask(8522, { next: "root", do: [...skorl(8525), line("player", 8526)] }),
  ] }));
const SKORL_VERBS = talkVerbs(
  branch(cond.not(asked("met")), note("met"), act.startDialogue(SKORL_FIRST.id)),
  branch(asked("later"), act.startDialogue(SKORL_LATER.id)),
  otherwise(act.startDialogue(SKORL_TALK.id), ...SKORL_END),
);

// ── Gordon ───────────────────────────────────────────────────────────────────────────────────────────────────────
const gordon = (...ids: number[]) => lines("gordon", ...ids);
const gord = (name: string) => cond.flag(`gordon.${name}`);
const WHO = [...gordon(8534), act.branch(branch(cond.flag("knows.auditor"), line("player", 8536)), otherwise(line("player", 8535))),
  ...joey(8796, 8797), line("player", 8798), ...joey(8799), line("player", 8800), line("player", 8801), ...joey(8802), act.setFlag("gordon.met")];
export const GORDON_FIRST = dialogue.define("bass.gordon-first", "root", dialogue.node("root", {
  do: [line("player", 8544), ...gordon(8949, 8950)],
  choices: [
    ask(8545, { do: [...gordon(8546, 8547), line("player", 8548), ...gordon(8549), ...WHO] }),
    ask(8550, { when: cond.flag(LIFT_DEAD), do: [...gordon(93, 94), line("player", 8537), ...gordon(8538, 8539), ...WHO] }),
    ask(8551, { do: [...gordon(93, 8565), ...WHO] }),
  ],
}));
export const GORDON_TALK = dialogue.define("bass.gordon", "root", dialogue.node("root", { choices: [
  ask(8567, { next: "root", when: cond.not(gord("noise")), do: [...gordon(8568, 8569), line("player", 8570), ...gordon(8943), act.setFlag("gordon.noise", 1)] }),
  ask(8571, { when: is("gordon.noise", 1), do: [...gordon(93, 94, 8572, 8573), line("player", 8576), ...gordon(8577), line("player", 8579), ...gordon(8578),
    act.setFlag("knows.hobart"), act.setFlag("gordon.noise", 2)] }),
  ask(8628, { when: is("gordon.noise", 2), do: [...gordon(8629), act.setFlag("gordon.noise", 3)] }),
  ask(8874, { next: "root", when: cond.not(gord("overmann")), do: [...gordon(8875), act.setFlag("gordon.overmann", 1)] }),
  ask(9365, { when: is("gordon.overmann", 1), do: [...gordon(9366), act.setFlag("gordon.overmann", 2)] }),
  ask(8678, { when: cond.not(gord("way")), do: [...gordon(93, 8679), line("player", 8681), ...gordon(8684), line("player", 8685), ...gordon(8687, 8688), line("player", 8946), ...gordon(8947), act.setFlag("gordon.way")] }),
  ask(8976),
] }));
export const GORDON_WALK_TALK = dialogue.define("bass.gordon-walking", "root", dialogue.node("root", { choices: [
  ask(9360, { when: cond.not(gord("off")), do: [...lines("gordon_walker", 8654), act.setFlag("gordon.off")] }),
  ask(8625),
] }));
/** GORDON_SSS 8296 y MONITOR_ALERT 8278: despierta, habla y vuelve a dormirse. */
const wakeGordon = [act.animate("gordon-asleep", "wake", { wait: true }), act.setFlag(GORDON_AWAKE)];
const talkToGordon = (...script: Action[]) => otherwise(cycles(5), ...wakeGordon, ...script, act.setFlag(GORDON_AWAKE, false));
/** `tamper_flag` = 42: ha tocado el panel con Gordon delante. */
const TAMPER: Action[] = locked(player("high_push"), ...wakeGordon, player("high_unpush"), act.face("east"), act.branch(
  branch(cond.not(gord("touched")), ...gordon(8904, 8905), act.setFlag("gordon.touched", 1)),
  branch(is("gordon.touched", 1), ...gordon(8939), act.setFlag("gordon.touched", 2)),
  branch(is("gordon.touched", 2), ...gordon(8940, 8941), act.setFlag("gordon.touched", 3)),
  otherwise(...gordon(8942)),
), act.setFlag(GORDON_AWAKE, false));
const WATCHED = branch(no(GORDON_GONE), ...TAMPER);
const SEATED = cond.any(no(GORDON_TRIP), is(GORDON_TRIP, "home"));
const gordonSeat = (id: string, when: Condition): GameSceneNpc => ({
  ...seated(id, "gordon", id === "gordon" ? "gordon-awake" : id, 4, [132, 108, 152, 140], [104, 144, "east"]), visibleWhen: cond.all(SEATED, when),
  verbs: talkVerbs(branch(cond.any(gord("met"), cond.flag(GORDON_BACK)), ...talkToGordon(act.startDialogue(GORDON_TALK.id)).do), talkToGordon(act.startDialogue(GORDON_FIRST.id), act.startDialogue(GORDON_TALK.id))),
  useItem: { [SPANNER]: [talkToGordon(line("player", 8886), ...gordon(91), line("player", 92), ...gordon(93, 94, 95, 96), line("player", 97), ...gordon(98))] },
  useItemDefault: [talkToGordon(line("player", 8783), ...gordon(8915))],
});

/** Etapas del viaje con su sala; "alert" lo mueve FRIGHT y "lobby" espera a Foster (`$screen` = 9). */
type Point = [number, number];
interface Leg { scene: string; from: Point; path: Point[]; facing?: NpcFacing; next: string }
const TRIP: Record<string, Leg> = {
  out18: { scene: S18, from: [136, 144], path: [[296, 152]], next: "out5" },
  out5: { scene: S5, from: [40, 96], path: [[96, 136], [344, 144]], next: "out6" },
  out6: { scene: S6, from: [-8, 144], path: [[32, 144], [240, 96]], next: "out9" },
  out9: { scene: S9, from: [24, 168], path: [[96, 176], [120, 168]], facing: "north", next: "lobby" },
  back9: { scene: S9, from: [120, 168], path: [[24, 176]], next: "back6" },
  back6: { scene: S6, from: [240, 104], path: [[200, 128], [-24, 128]], next: "back5" },
  back5: { scene: S5, from: [328, 128], path: [[232, 136], [40, 96]], next: "back18" },
  back18: { scene: S18, from: [296, 144], path: [[232, 160], [136, 152]], next: "home" },
};
const gordonMove = ({ scene, path, from, facing }: Leg, resume: boolean): Action[] => (resume ? path.slice(-1) : path).map((point, i, all) =>
  act.npcWalkTo("gordon_walker", at(...point), { sceneId: scene, speed: 4.2, wait: true, ...(i === 0 && !resume ? { from: at(...from) } : {}), ...(facing && i === all.length - 1 ? { facing } : {}) }));
/** El tramo de una etapa; al retomarlo tras una charla o una partida, va directo a su final. */
export const gordonRoutine = (stage: string, resume = false): Action[] => {
  const leg = TRIP[stage];
  if (!leg) return [];
  return [...gordonMove(leg, resume), ...(stage === "out18" ? [act.setFlag(GORDON_GONE)] : []), ...(leg.next === "home" ? [act.setFlag(GORDON_BACK)] : []), act.setFlag(GORDON_TRIP, leg.next)];
};
/** STEAM_FRIGHT: el vapor revienta y Gordon sale a buscar a Hobbins. Foster espera a que se vaya. */
const FRIGHT: Action[] = [
  act.lockInput(true), act.setFlag(GORDON_AWAKE, false), cycles(15), act.setFlag(GORDON_TRIP, "alert"), cycles(powerFrames("steam_alert", "play") + 10),
  act.npcWalkTo("gordon_walker", at(136, 144), { sceneId: S18, from: at(136, 144), facing: "east" }), act.setFlag(GORDON_TRIP, "fright"),
  ...[8902, 8903, 8948].flatMap((id) => [act.animate("gordon_walker", "irate"), ...lines("gordon_walker", id)]), act.animate("gordon_walker", "rest", { wait: true }), act.setFlag(GORDON_TRIP, "out18"),
  act.waitForFlag(GORDON_GONE), act.lockInput(false),
];
const LOBBY_CATCH: Action[] = locked(cycles(20), ...lines("gordon_walker", 9367), act.say("t.9368", "son"), ...lines("gordon_walker", 9369), act.say("t.9370", "son"),
  ...lines("gordon_walker", 9371), act.say("t.9372", "son"), act.say("t.9373", "son"), act.setFlag(GORDON_TRIP, "back9"));
export const gordonWalker = (scene: string): GameSceneNpc => {
  const talk = otherwise(act.startDialogue(GORDON_WALK_TALK.id));
  const stages = Object.entries(TRIP).filter(([, leg]) => leg.scene === scene).map(([stage]) => stage);
  return {
    id: "gordon_walker", characterId: "gordon-walker", name: "t.4", position: at(...(scene === S9 ? [120, 168] as Point : [136, 144] as Point)), facing: scene === S9 ? "north" : "east", height: actorHeight("gordon_walk"),
    navigationGround: FREE_GROUND, navigationPadding: 0, hasCollision: false, castShadow: false, receivesLight: false,
    visibleWhen: cond.any(...[...stages, ...(scene === S18 ? ["fright"] : []), ...(scene === S9 ? ["lobby"] : [])].map((stage) => is(GORDON_TRIP, stage))),
    verbs: talkVerbs(talk), useItemDefault: [otherwise(line("player", 8783), ...lines("gordon_walker", 8782))],
  };
};

// ── Botones de vapor ─────────────────────────────────────────────────────────────────────────────────────────────
/** Pulsar un botón ya suelto: el primero baja la presión un momento; el segundo, a la vez, la revienta. */
const press = (...held: Action[]): Action[] => [
  act.branch(branch(no(STEAM), act.setFlag(STEAM, "low")), branch(is(STEAM, "low"), act.setFlag(STEAM, "burst"))), ...held,
  act.branch(branch(is(STEAM, "low"), act.setFlag(STEAM, false))),
];
const release = [cycles(12), player("unpush")];
const skull = (nut: string, loose: Action[], blocked: Action[]) => ({
  look: [otherwise(...say(8906))],
  use: [branch(cond.flag(nut), ...locked(player("push"), ...loose)), otherwise(...locked(player("push"), player("unpush"), ...blocked))],
});
const loosen = (nut: string) => ({ [SPANNER]: [branch(cond.flag(nut), ...say(8215)), otherwise(...locked(player("spanner"), act.setFlag(nut), ...say(8378)))] });
/** El derecho, pulsado por Foster, nunca llega a reventar: solo con el izquierdo o con Joey. */
const RIGHT_PRESS = [act.branch(branch(no(STEAM), act.setFlag(STEAM, "low"))), ...release, act.branch(branch(is(STEAM, "low"), act.setFlag(STEAM, false)))];

const pushing = (name: "push" | "unpush") => [act.setFlag(JOEY_PUSH, name), cycles(powerFrames("joey_push", name))];
const JOEY_BUTTON: Action[] = [
  act.npcWalkTo("joey", at(256, 144), { sceneId: S18, wait: true, facing: "north" }), ...pushing("push"),
  act.branch(branch(cond.flag(RIGHT_NUT), ...press(cycles(40)), ...pushing("unpush"), act.setFlag(JOEY_PUSH, false)),
    otherwise(cycles(5), ...pushing("unpush"), act.setFlag(JOEY_PUSH, false), ...joey(8956))),
  act.setFlag(JOEY_MISSION, false), act.npcWalkTo("joey", null, { sceneId: S18 }),
];

// ── Panel, interruptor y armario eléctrico ───────────────────────────────────────────────────────────────────────
const BLOWN = cond.flag(POWER_DOOR);
/** POWER_PANEL_LOGIC: con masilla y corriente, el casquillo revienta la puerta del armario. */
const EXPLODE: Action[] = [act.setFlag(POWER_DOOR, "blast"), act.playSfx(`${SFX}/section-2-10.wav`), cycles(powerFrames("power_door", "blast")), act.setFlag(POWER_DOOR, "open")];
/** Poner la masilla con la corriente dada. */
const BLOWOFF: Action[] = [
  act.emit(BASS_CHECKPOINT), act.lockInput(true), player("high_push"), act.setFlag("opening.staged"), act.setFlag(FOSTER_DEATH, "blowoff"),
  cycles(powerFrames("blowoff", "play") + 10), act.emit(OPENING_DEATH, { reason: "blowoff" }),
];
const reach = (...script: Action[]) => locked(player("high_push"), ...script, player("high_unpush"));
const DARK = cond.flag(POWER_OFF);
const SOCKET_LOOK = [
  branch(cond.flag(PUTTY_IN), ...say(8911, 8912)), branch(cond.flag(BULB_OUT), ...say(8234)), branch(DARK, ...say(8217)), otherwise(...say(8397)),
];
const SOCKET_USE = [
  WATCHED, branch(cond.flag(PUTTY_IN), ...reach(act.setFlag(PUTTY_IN, false), act.giveItem(PUTTY))),
  branch(no(BULB_OUT), ...reach(act.setFlag(BULB_OUT), act.giveItem(BULB))), otherwise(...reach(), shrug()),
];
const EMPTY = cond.all(cond.flag(BULB_OUT), no(PUTTY_IN));
const SOCKET_ITEMS = {
  [PUTTY]: [WATCHED, branch(cond.all(EMPTY, no(POWER_OFF)), ...BLOWOFF), branch(EMPTY, ...reach(act.removeItem(PUTTY), act.setFlag(PUTTY_IN))), otherwise(...reach(), shrug())],
  [BULB]: [WATCHED, branch(EMPTY, ...reach(act.removeItem(BULB), act.setFlag(BULB_OUT, false))), otherwise(...reach(), shrug())],
};
const flip = (...script: Action[]) => locked(player("push"), ...script, player("unpush"));
const LEVER_LOOK = [otherwise(...say(8398))];

// ── Salas ────────────────────────────────────────────────────────────────────────────────────────────────────────
const s5 = importedRoom("s5", S5), s18 = importedRoom("s18", S18);
// El casquillo cambia de nombre con lo que lleva puesto (fnChangeName 137 y 8393).
(BASS_HOVER[S18] ??= []).push(
  { box: [57, 84, 65, 92], label: "t.137", hotspotId: "socket", flag: PUTTY_IN, notFlag: POWER_DOOR },
  { box: [57, 84, 65, 92], label: "t.8393", hotspotId: "socket", flag: BULB_OUT, notFlag: POWER_DOOR },
);
const SKORL_SCENE: GameSceneConfig = {
  ...s5.base, id: S5, label: "bass.full.skorl", music: WALKWAY_MUSIC, playerSpawn: at(232, 128), depthScale: height(56), sprites: [],
  npcs: [joeyIn(s5.ground, [280, 152]), gordonWalker(S5), {
    ...seated("skorl", "skorl", "skorl", 28710, [192, 40, 224, 88], [176, 96, "east"]), verbs: SKORL_VERBS,
    useItem: { [SHADES]: [otherwise(line("player", 8751), ...skorl(8752, 8753, 8754), ...joey(8785, 8812, 8813), line("player", 8814), ...joey(8926))] },
    useItemDefault: [otherwise(line("player", 8749), ...skorl(8750, 8804))],
  }],
  hotspots: [ // s5_mouse
    s5.hot("right_exit_s5", { ...both(go(S6, [0, 144], [32, 144])), exit: "right" }),
    s5.hot("left_exit_s5", { ...both(go(S18, [296, 144], [232, 144])), exit: "left" }),
    s5.hot("security_exit", { ...both([otherwise(pending("exit"))]), exit: "right" }),
  ],
};
const POWER_SCENE: GameSceneConfig = {
  ...s18.base, id: S18, label: "bass.full.power", music: WALKWAY_MUSIC, playerSpawn: at(232, 144), depthScale: height(56), sprites: POWER_SPRITES,
  npcs: [{ ...joeyIn(s18.ground, [264, 152], "s18"), visibleWhen: cond.all(cond.flag(JOEY_UP), no(JOEY_PUSH)) },
    gordonSeat("gordon-asleep", no(GORDON_AWAKE)), gordonSeat("gordon", cond.flag(GORDON_AWAKE)), gordonWalker(S18)],
  hotspots: [ // s18_mouse
    s18.hot("right_exit_s18", { ...both(go(S5, [40, 96], [96, 128])), exit: "right" }),
    { ...s18.hot("socket", { when: { notFlag: POWER_DOOR }, look: SOCKET_LOOK, use: SOCKET_USE }), useItem: SOCKET_ITEMS, useItemDefault: [WATCHED, otherwise(...reach(), shrug())] },
    { ...s18.hot("power_switch", {
      look: [branch(DARK, ...say(8396)), otherwise(...say(8395))],
      use: [WATCHED, branch(DARK, ...reach(act.setFlag(POWER_OFF, false)), act.branch(branch(cond.all(cond.flag(PUTTY_IN), cond.not(BLOWN)), ...EXPLODE))), otherwise(...reach(act.setFlag(POWER_OFF)))],
    }), useItemDefault: [WATCHED, otherwise(shrug())] },
    s18.hot("power_chair", { look: [otherwise(...say(8909))], use: [otherwise(...say(8237))] }),
    { ...s18.hot("left_skull", skull(LEFT_NUT, [...press(...release), act.branch(branch(is(STEAM, "burst"), act.waitForFlag(GORDON_GONE)))], [act.branch(branch(cond.not(is(JOEY_MISSION, "button")), ...say(8907)))])), useItem: loosen(LEFT_NUT) },
    { ...s18.hot("right_skull", skull(RIGHT_NUT, RIGHT_PRESS, say(8907))), useItem: loosen(RIGHT_NUT) },
    s18.hot("power_door", { when: { notFlag: POWER_DOOR }, look: [otherwise(...say(8399))], use: [otherwise(...say(8399))] }),
    s18.hot("left_lever", { when: { flag: POWER_DOOR }, look: LEVER_LOOK,
      use: [branch(cond.flag(MOTOR_OFF), ...flip(act.setFlag(MOTOR_OFF, false))), otherwise(...flip(act.setFlag(MOTOR_OFF)))] }),
    s18.hot("right_lever", { when: { flag: POWER_DOOR }, look: LEVER_LOOK,
      use: [branch(cond.flag(LIFT_POWER), ...flip(act.setFlag(LIFT_POWER, false))), otherwise(...flip(act.setFlag(LIFT_POWER)))] }),
  ],
};
export const POWER_SCENES = [SKORL_SCENE, POWER_SCENE];
export const POWER_DIALOGUES = [SKORL_FIRST, SKORL_TALK, SKORL_LATER, GORDON_FIRST, GORDON_TALK, GORDON_WALK_TALK];

export function installBassPower(runtime: GameRuntime): () => void {
  const flags = () => getWorldState().flags;
  const scene = () => getSceneState().sceneId;
  const set = (name: string, value: string | boolean) => runtime.executeCommand({ type: "state:setFlag", name, value });
  let trip: ScriptRun | undefined, button: ScriptRun | undefined, sound: ScriptRun | undefined, soundId = 0, talkScript: number | null = null;
  const travel = (resume = false) => {
    trip?.cancel(); trip = undefined;
    const stage = String(flags()[GORDON_TRIP] || "");
    const script = stage === "lobby" && scene() === S9 ? LOBBY_CATCH : gordonRoutine(stage, resume);
    if (script.length) trip = runtime.runScript(script, { lane: "bass.gordon", interrupt: true });
  };
  // STEAM_LOGIC 8279: el escape suena siempre en la sala, más fuerte cuanta más presión (380, 381 y 383).
  const steam = () => {
    const id = ++soundId;
    sound?.cancel(); sound = undefined;
    const play = () => {
      if (id !== soundId || scene() !== S18) return;
      const level = flags()[STEAM];
      runtime.executeCommand({ type: "audio:playSfx", soundUrl: `${SFX}/section-2-11-steam.wav`, volume: (level === "burst" ? 127 : level ? 63 : 20) / 127 });
      sound = runtime.runScript([act.wait(1305)], { lane: "bass.steam.audio" });
      void sound.done.then((result) => { if (result === "finished") play(); });
    };
    play();
  };
  const press = () => {
    if (flags()[JOEY_MISSION] !== "button") return;
    const [x, , z] = getSceneState().playerPosition, [bx, , bz] = at(256, 144);
    const blocked = Math.abs(x - bx) < 20 * PX && Math.abs(z - bz) < Math.abs(at(0, 160)[2] - at(0, 144)[2]);
    button = runtime.runScript(blocked ? [...joey(8624), act.setFlag(JOEY_MISSION, false)] : JOEY_BUTTON, { lane: "bass.joey.button", interrupt: true });
  };
  /** Al salir de la sala o restaurar a medias: Joey suelta el botón y Gordon, si ya había empezado a irse, se va. */
  const settle = (restored: boolean) => {
    if (scene() !== S18 || restored) {
      button?.cancel(); button = undefined;
      if (flags()[JOEY_MISSION] === "button") set(JOEY_MISSION, false);
      if (flags()[JOEY_PUSH]) set(JOEY_PUSH, false);
      if (flags()[STEAM] === "low") set(STEAM, false);
    }
    if (restored) {
      for (const name of [GORDON_AWAKE, FOSTER_DEATH]) if (flags()[name]) set(name, false);
      if (flags()[POWER_DOOR] === "blast") set(POWER_DOOR, "open");
      if (flags()[STEAM] === "burst" && !flags()[GORDON_GONE]) { set(GORDON_GONE, true); set(GORDON_TRIP, "out5"); }
    }
  };
  const offs = [
    runtime.on("scene:changed", () => { settle(false); steam(); if (scene() === S9 && flags()[GORDON_TRIP] === "lobby") travel(); }),
    runtime.on("game:loaded", (event) => { if (event.applied) { settle(true); travel(); steam(); } }),
    // Hablar con Gordon lo detiene (fnInteract); al terminar sigue su camino.
    runtime.on("hotspot:interacted", (event) => { if (event.hotspotId === "gordon_walker") { trip?.cancel(); talkScript = -1; } }),
    runtime.on("script:started", (event) => { if (talkScript === -1 && !event.lane) talkScript = event.id; }),
    runtime.on("script:finished", (event) => { if (talkScript !== null && event.id === talkScript) { talkScript = null; travel(true); } }),
    runtime.on("state:flagChanged", (event) => {
      if (event.name === GORDON_TRIP) travel();
      if (event.name === JOEY_MISSION) press();
      if (event.name === STEAM) {
        steam();
        if (event.value === "burst" && !flags()[GORDON_GONE]) runtime.runScript(FRIGHT, { lane: "bass.gordon.fright", interrupt: true });
      }
    }),
  ];
  settle(true); travel(); steam();
  return () => { offs.forEach((off) => off()); soundId++; for (const run of [trip, button, sound]) run?.cancel(); };
}
