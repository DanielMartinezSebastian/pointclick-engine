// Bloque 3: pasarela del nivel industrial. Pantallas 6 (escaleras, guiones 40 y 41), 7 (ascensor y terminal de LINC) y
// 8 (restos del helicóptero), con la llegada de Joey volando (JOEY_FLY_TO_6 8195) y su conversación (JOEY_FACTORY 8464).
import { act, branch, cond, dialogue, getWorldState, otherwise, type Action, type DialogueChoice, type GameRuntime, type GameSceneConfig, type ScriptRun } from "@pointclick-engine/engine-core";
import { WALKWAY_MUSIC } from "../bass-opening/music";
import { MINI_HEIGHT } from "../bass-opening/visuals";
import { CARD, CLIMBING, JOEY_CLIMB, JOEY_MISSION, JOEY_UP, LIFT_DEAD, LIFT_POWER, POWER_DOOR, S18, S3, S5, S6, S7, S8, S9, STAIRS, STEAM } from "./ids";
import { companionJoey, JOEY_ANALYSIS, JOEY_PARK_ZONES } from "./joey";
import { at, cycles, importedRoom, kit, line, player, say, shrug } from "./room";
import { STAIRS_SPRITES, stairFrames, WALKWAY_SPRITES } from "./walkwayVisuals";

/** Una zona que aún no está montada: la interfaz avisa sin cortar la partida. */
export const BASS_PENDING = "bass.pending";
export const pending = (what: "exit" | "terminal") => act.emit(BASS_PENDING, { what });
export const joey = (...ids: number[]) => ids.map((id) => line("joey", id));

// ── Escaleras del horno ──────────────────────────────────────────────────────────────────────────────────────────
const climb = (step: "up1" | "up2" | "down1" | "down2") => [act.setFlag(STAIRS, step), cycles(stairFrames("stairs_foster", step)), act.setFlag(STAIRS, false)];
/** Guion 40: Foster sube del horno. La primera vez espera a Joey, que llega volando detrás. */
export const CLIMB_UP: Action[] = [
  act.lockInput(true), act.setFlag("opening.staged"), act.changeScene(S6, at(88, 112)), act.setFlag(CLIMBING), cycles(5), ...climb("up1"),
  act.branch(branch(cond.not(cond.flag(JOEY_UP)), act.setFlag(JOEY_CLIMB, "start"))),
  cycles(30), ...climb("up2"), act.setFlag("opening.staged", false),
  act.branch(branch(cond.flag(JOEY_CLIMB), act.walkTo(at(104, 120)), act.face("north"), cycles(50), act.face("south"),
    act.waitForFlag(JOEY_UP), line("player", 511), line("player", 512))),
  act.setFlag(CLIMBING, false), act.lockInput(false),
];
const JOEY_FLIES: Action[] = (["fly1", "fly2", "fly3"] as const).flatMap((step) => [
  act.setFlag(JOEY_CLIMB, step), cycles(stairFrames("stairs_joey", step)),
  ...(step === "fly1" ? [act.setFlag(JOEY_CLIMB, "between"), cycles(30)] : []),
]).concat(
  // Aparece donde aterriza (rs_joey_to_6) y desde ahí vuelve a seguir a Foster.
  act.npcWalkTo("joey", at(80, 128), { sceneId: S6, from: at(80, 128), facing: "east", wait: true }),
  act.setFlag(JOEY_UP), act.setFlag(JOEY_CLIMB, false), act.npcWalkTo("joey", null, { sceneId: S6 }),
);
/** Guion 41: vuelta al horno. Joey se queda arriba. */
const CLIMB_DOWN: Action[] = [
  act.lockInput(true), act.setFlag(CLIMBING), act.setFlag("opening.staged"), ...climb("down1"), cycles(30), ...climb("down2"),
  act.branch(branch(cond.not(cond.flag("walkway.joeyWaits")), ...joey(8841, 8857), act.setFlag("walkway.joeyWaits"))),
  act.setFlag(CLIMBING, false), act.changeScene(S3, at(296, 152)), act.setFlag("opening.staged", false),
  act.walkTo(at(272, 152)), act.lockInput(false),
];

// ── Conversaciones ───────────────────────────────────────────────────────────────────────────────────────────────
type AskOptions = Omit<DialogueChoice, "text">;
export const ask = (id: number, options: AskOptions = {}) => dialogue.choice(`t.${id}`, { ...options, do: [line("player", id), ...(options.do ?? [])] });
/** En la planta motriz, mientras el vapor no haya reventado, Joey puede pulsar uno de los dos botones. */
const BUTTON = cond.all(cond.inScene(S18), cond.not(cond.flag(STEAM, { equals: "burst" })));
/** JOEY_FACTORY: cada pregunta cierra la conversación. */
export const JOEY_WALKWAY_TALK = dialogue.define("bass.joey-walkway", "root", dialogue.node("root", { choices: [
  ask(8531, { when: cond.all(cond.any(cond.inScene(S5), cond.inScene(S6)), cond.not(cond.flag("walkway.railAsked"))),
    do: [...joey(8532), act.face("north"), line("player", 9116), ...joey(8533), act.setFlag("walkway.railAsked")] }),
  ask(8770, { when: cond.all(cond.flag(LIFT_DEAD), cond.not(cond.flag("walkway.liftAsked"))), do: [...joey(8771, 8772), act.setFlag("walkway.liftAsked")] }),
  ask(8920, { when: cond.all(BUTTON, cond.not(cond.flag("walkway.buttonAsked"))), do: [act.setFlag("walkway.buttonAsked"), act.setFlag(JOEY_MISSION, "button")] }),
  ask(8927, { when: cond.all(BUTTON, cond.flag("walkway.buttonAsked")), do: [act.setFlag(JOEY_MISSION, "button")] }),
  ask(8921, { when: cond.all(cond.inScene(S18), cond.not(cond.flag(POWER_DOOR)), cond.not(cond.flag("walkway.panelAsked"))),
    do: [...joey(8922), line("player", 8923), ...joey(8924), act.setFlag("walkway.panelAsked")] }),
  ask(9115),
] }));

type Line = ["player" | "wreck_guard", number];
const lines = (...list: Line[]) => list.map(([speaker, id]) => act.say(`t.${id}`, speaker));
const guard = (...ids: number[]) => lines(...ids.map((id): Line => ["wreck_guard", id]));
const topic = (name: string) => cond.flag(`wreck.${name}`);
const askGuard = (id: number, when: AskOptions["when"], ...script: Action[]) => ask(id, { when, next: "root", do: script });
/** WRECK_SPEECH 8460. */
export const WRECK_TALK = dialogue.define("bass.wreck-guard", "root", dialogue.node("root", { choices: [
  askGuard(8827, cond.not(topic("crash")), ...guard(8828, 8829), line("player", 8830), ...guard(8832, 8833), act.setFlag("wreck.crash")),
  askGuard(8928, cond.all(topic("crash"), cond.not(topic("way"))), ...guard(8426, 8468, 8501), act.branch(
    branch(cond.flag(LIFT_DEAD), ...lines(["player", 8929], ["wreck_guard", 8930], ["player", 8933], ["wreck_guard", 8934], ["player", 9491]), ...guard(9492, 8262, 9493)),
    otherwise(...lines(["player", 8931], ["wreck_guard", 8932])),
  ), act.setFlag("wreck.way")),
  askGuard(9118, cond.not(topic("look")), ...guard(9119, 9120), line("player", 8900), ...guard(8901, 8401, 8271), act.setFlag("wreck.look")),
  askGuard(8831, cond.all(topic("crash"), cond.not(topic("cause"))), ...guard(8840, 8842, 8843),
    act.branch(branch(cond.not(cond.flag("knows.hobart")), line("player", 9123), ...guard(9124), act.setFlag("knows.hobart"))), act.setFlag("wreck.cause")),
  ask(9117),
] }));

// ── Salas ────────────────────────────────────────────────────────────────────────────────────────────────────────
const s6 = importedRoom("s6", S6), s7 = importedRoom("s7", S7), s8 = importedRoom("s8", S8);
export const height = (px: number) => kit.depthScaleRows({ by: 100 * 6, px: px * 6 }, { by: 191 * 6, px: px * 6 });
export const go = (scene: string, from: [number, number], to: [number, number]) => [otherwise(act.changeScene(scene, at(...from)), act.walkTo(at(...to)))];
export const both = (branches: ReturnType<typeof go>) => ({ look: branches, use: branches });
const UNBUILT = both([otherwise(pending("exit"))]);
const talk = [otherwise(act.startDialogue(JOEY_WALKWAY_TALK.id))];
export const joeyIn = (ground: typeof s6.ground, position: [number, number], zones: "walkway" | "s18" = "walkway") => ({
  ...companionJoey(ground, JOEY_PARK_ZONES[zones]), position: at(...position), visibleWhen: cond.flag(JOEY_UP),
  verbs: { look: talk, use: talk, talk },
  useItem: Object.fromEntries(Object.entries(JOEY_ANALYSIS).map(([id, script]) => [id, [otherwise(...script, ...(id === CARD ? joey(443) : []))]])),
});

const STAIRS_SCENE: GameSceneConfig = {
  ...s6.base, id: S6, label: "bass.full.stairs", music: WALKWAY_MUSIC, playerSpawn: at(88, 112), depthScale: height(56), sprites: STAIRS_SPRITES,
  npcs: [joeyIn(s6.ground, [80, 128])],
  hotspots: [ // s6_mouse
    s6.hot("stairs6", { look: [otherwise(...say(8757))], use: [otherwise(...CLIMB_DOWN)] }),
    s6.hot("left_exit_s6", { ...both(go(S5, [320, 132], [232, 128])), exit: "left" }),
    s6.hot("right_exit_s6", { ...both(go(S7, [0, 152], [32, 152])), exit: "right" }),
    s6.hot("security_exit_s6", { ...both(go(S9, [24, 168], [96, 176])), exit: "left" }),
  ],
};
const scan = player("card_slot");
const deadLift = act.setFlag(LIFT_DEAD);
const LIFT_SCENE: GameSceneConfig = {
  ...s7.base, id: S7, label: "bass.full.lift", music: WALKWAY_MUSIC, playerSpawn: at(32, 152), depthScale: height(56), sprites: WALKWAY_SPRITES,
  npcs: [joeyIn(s7.ground, [24, 152])],
  hotspots: [ // s7_mouse
    s7.hot("left_exit_s7", { ...both(go(S6, [320, 128], [288, 128])), exit: "left" }),
    s7.hot("right_exit_s7", { ...both(go(S8, [164, 191], [164, 188])), approach: [312, 152], exit: "right" }),
    s7.hot("factory_entry", { ...UNBUILT, exit: "right" }), // pantalla 12
    { ...s7.hot("s7_card_slot", { look: [otherwise(...say(122))], use: [otherwise(scan, ...say(28716))] }),
      useItem: { [CARD]: [branch(cond.flag(LIFT_POWER), scan, pending("exit")), otherwise(scan, ...say(8387, 8388), deadLift)] }, useItemDefault: [otherwise(scan, shrug())] },
    s7.hot("lift_notice", { look: [otherwise(...say(8220, 8221, 8222), deadLift)], use: [otherwise(...say(8781))] }),
    s7.hot("lift_s7", { approach: [128, 112, "north"], look: [otherwise(...say(8780))], use: [otherwise(...say(9019))] }),
    { ...s7.hot("linc_s7", { look: [otherwise(...say(8224, 8225))], use: [otherwise(player("use_linc"), ...say(28716))] }),
      useItem: { [CARD]: [otherwise(player("use_linc"), pending("terminal"))] } },
    s7.hot("cable_7", { look: [otherwise(...say(8223), act.setFlag("cable.seen"))], use: [otherwise(...say(8765), act.setFlag("cable.seen"))] }),
  ],
};
const talkToGuard = [otherwise(act.startDialogue(WRECK_TALK.id))];
const WRECK_SCENE: GameSceneConfig = {
  ...s8.base, id: S8, label: "bass.full.wreck", music: WALKWAY_MUSIC, playerSpawn: at(164, 188), depthScale: height(MINI_HEIGHT), sprites: [],
  npcs: [{
    id: "wreck_guard", name: "t.28710", characterId: "wreck_guard", position: at(176, 160), facing: "south", height: kit.spriteHeight(28 * 6),
    approach: at(176, 180), approachFacing: "north", hasCollision: false, castShadow: false, receivesLight: false,
    verbs: { look: talkToGuard, use: talkToGuard, talk: talkToGuard },
    useItemDefault: [otherwise(...lines(["player", 8845], ["wreck_guard", 8846], ["wreck_guard", 8888]))],
  }],
  hotspots: [ // s8_mouse
    s8.hot("down_exit_s8", { ...both(go(S7, [312, 136], [280, 136])), approach: [144, 190, "south"], exit: "left" }),
    s8.hot("copter", { look: [otherwise(act.face("north"), ...say(8228, 8229))], use: [otherwise(act.face("north"), shrug())] }),
  ],
};
export const WALKWAY_SCENES = [STAIRS_SCENE, LIFT_SCENE, WRECK_SCENE];
export const WALKWAY_DIALOGUES = [JOEY_WALKWAY_TALK, WRECK_TALK];

export function installBassWalkway(runtime: GameRuntime): () => void {
  const flags = () => getWorldState().flags;
  const set = (name: string, value: boolean) => runtime.executeCommand({ type: "state:setFlag", name, value });
  let flight: ScriptRun | undefined;
  // La subida y la bajada no cambian de sala mientras duran: si hay un cambio con una en curso, es una partida restaurada.
  const undo = () => {
    if (!flags()[CLIMBING]) return;
    if (flags()[JOEY_CLIMB]) set(JOEY_UP, true);
    for (const name of [STAIRS, JOEY_CLIMB, "opening.staged", CLIMBING]) set(name, false);
  };
  const offs = [
    runtime.on("scene:changed", undo),
    runtime.on("game:loaded", (event) => { if (event.applied) undo(); }),
    runtime.on("state:flagChanged", (event) => {
      if (event.name === JOEY_CLIMB && event.value === "start") flight = runtime.runScript(JOEY_FLIES, { lane: "bass.joey.fly", interrupt: true });
    }),
  ];
  undo();
  return () => { offs.forEach((off) => off()); flight?.cancel(); };
}
