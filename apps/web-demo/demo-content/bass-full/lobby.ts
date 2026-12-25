// Pantalla 9, vestíbulo de Seguridad: Norville (LOB_DAD_SPEECH 8461), Sam (LOB_SON_SPEECH 8462) y el escáner del ascensor
// (guion 55), que mata a Foster si insiste con la tarjeta de Reich sin haberla arreglado en LINC.
import { act, branch, cond, dialogue, otherwise, type Action, type GameSceneConfig } from "@pointclick-engine/engine-core";
import { OPENING_DEATH } from "../bass-opening";
import { WALKWAY_MUSIC } from "../bass-opening/music";
import { BASS_HOVER } from "../bass-ref";
import { CARD, CARD_PASSED, FOSTER_DEATH, LIFT_DEAD, S6, S9, SANDWICH, SCANNING } from "./ids";
import { BASS_CHECKPOINT, gordonWalker, seated, talkVerbs } from "./power";
import { LOBBY_SPRITES, powerFrames } from "./powerVisuals";
import { at, cycles, importedRoom, line, player, say, shrug } from "./room";
import { ask, both, go, height, pending } from "./walkway";

type DadPose = "to_foster" | "to_son" | "with_gun" | "look_card" | "gun_away" | "draw_gun";
/** Cada línea lleva su animación: a Foster, a su compañero, con la pistola o mirando la tarjeta. */
const dad = (pose: DadPose, ...ids: number[]): Action[] => ids.flatMap((id) => [act.animate("dad", pose), act.say(`t.${id}`, "dad"), act.animate("dad", "rest")]);
const son = (pose: "to_foster" | "to_dad", ...ids: number[]): Action[] => ids.flatMap((id) => [act.animate("son", pose), act.say(`t.${id}`, "son"), act.animate("son", "rest")]);
const me = (...ids: number[]) => ids.map((id) => line("player", id));
const not = (name: string) => cond.not(cond.flag(`lobby.${name}`));
const note = (name: string) => act.setFlag(`lobby.${name}`);

export const DAD_TALK = dialogue.define("bass.lobby-dad", "root", dialogue.node("root", { choices: [
  ask(9026, { when: not("levelAsked"), do: [...dad("to_foster", 9009, 9052, 8632), note("levelAsked")] }),
  ask(8989, { when: cond.all(cond.flag(LIFT_DEAD), not("liftAsked")), do: [...dad("to_foster", 8986), ...me(8990), ...dad("to_foster", 8991), ...me(8992), ...dad("to_foster", 8986),
    ...dad("to_son", 8999), ...son("to_dad", 9000), ...dad("to_son", 9001), note("liftAsked")] }),
  ask(9055),
] }));
const DAD_FIRST: Action[] = [
  ...dad("to_foster", 8986), ...me(8998), ...dad("to_foster", 8986), ...me(9004, 9003), act.branch(branch(cond.flag(LIFT_DEAD), ...me(9005))),
  act.branch(branch(cond.flag("knows.reich"), ...me(9007))),
  ...dad("to_foster", 9025, 9011), ...me(8987), ...dad("to_foster", 8986), ...me(8988), ...dad("to_foster", 8986), ...dad("to_son", 8993), ...son("to_dad", 8994),
  ...dad("to_son", 8995), ...son("to_dad", 8996), ...dad("to_foster", 8616, 9012), note("dadMet"), note("named"),
];
const DAD_SECOND: Action[] = [
  ...dad("to_foster", 8986), ...me(9024), ...dad("to_foster", 8700, 9025), ...dad("draw_gun", 8701), ...me(8984), ...dad("look_card", 8467), note("dadWarned"),
];
export const SON_TALK = dialogue.define("bass.lobby-son", "root", dialogue.node("root", { choices: [
  ask(9027, { when: cond.all(cond.flag(LIFT_DEAD), not("sonLift")), do: [...son("to_foster", 9028, 9057), ...me(9059), ...son("to_foster", 9060), note("sonLift")] }),
  ask(9062, { when: not("sonOvermann"), do: [...son("to_foster", 9063), note("sonOvermann")] }),
  ask(9069, { when: not("sonJoin"), do: [...son("to_foster", 9070, 9071), ...me(9072), ...son("to_foster", 9073, 8233), note("sonJoin")] }),
  ask(9104),
] }));
const SON_FIRST: Action[] = [
  ...son("to_foster", 8986), ...me(8997), ...son("to_foster", 9013, 9014, 9015), ...dad("to_son", 8747), ...son("to_dad", 8748), ...me(8773), ...son("to_foster", 8774),
  note("sonMet"), note("named"),
];

// ── El escáner ───────────────────────────────────────────────────────────────────────────────────────────────────
const CARD_IS_FINE = [...dad("look_card", 9040)];
/** Norville pide explicaciones por la tarjeta: con la excusa de los cereales, la primera vez se la devuelve sin mirarla. */
export const CARD_TALK = dialogue.define("bass.lobby-card", "root", dialogue.node("root", { choices: [
  ask(9039, { do: [...CARD_IS_FINE, ...me(9046), ...dad("to_foster", 9051), act.setFlag(CARD_PASSED)] }),
  ask(9041, { do: [...dad("to_foster", 9042), ...me(9043, 9044), ...dad("to_foster", 9045), ...me(9046), ...dad("to_foster", 9047, 9048, 9049, 9050), note("dirtyCard")] }),
] }));
const scan: Action[] = [
  player("card_in"), act.setFlag(SCANNING), act.playSfx("/assets/demos/bass-full/sfx/section-2-12-scanner.wav"), cycles(powerFrames("scanner", "scan")), act.setFlag(SCANNING, false),
];
const toDad = [act.walkTo(at(176, 168)), act.face("north")];
const DIE: Action[] = [
  act.setFlag("opening.staged"), act.setFlag(FOSTER_DEATH, "scandie"), cycles(powerFrames("scandie", "play") + 7), ...son("to_dad", 8776), ...dad("to_son", 8777), cycles(10),
  act.emit(OPENING_DEATH, { reason: "scandie" }),
];
const USE_CARD = [
  branch(cond.flag(CARD_PASSED), act.emit(BASS_CHECKPOINT), act.lockInput(true), ...scan, ...DIE),
  branch(cond.flag("lobby.dirtyCard"), act.lockInput(true), ...scan, ...dad("with_gun", 9102), ...toDad, act.lockInput(false),
    ...dad("to_foster", 9101), ...me(9099), ...dad("to_foster", 9100), ...me(8242), ...CARD_IS_FINE, ...dad("to_foster", 9051), act.setFlag(CARD_PASSED)),
  otherwise(act.lockInput(true), ...scan, ...dad("draw_gun", 9029), ...dad("gun_away", 9030), ...toDad, act.lockInput(false), act.startDialogue(CARD_TALK.id)),
];

// ── Sala ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const { base, hot } = importedRoom("s9", S9);
const DAD_BOX = [142, 94, 174, 110] as const, SON_BOX = [95, 104, 127, 120] as const;
// Se presentan sin querer al hablar entre ellos (fnChangeName 199 y 167).
for (const [id, box, name] of [["dad", DAD_BOX, 199], ["son", SON_BOX, 167]] as const) (BASS_HOVER[S9] ??= []).push(
  { box: [...box], label: "t.4", hotspotId: id, notFlag: "lobby.named" }, { box: [...box], label: `t.${name}`, hotspotId: id, flag: "lobby.named" });
export const LOBBY_SCENE: GameSceneConfig = {
  ...base, id: S9, label: "bass.full.lobby", music: WALKWAY_MUSIC, playerSpawn: at(96, 176), depthScale: height(56), sprites: LOBBY_SPRITES,
  npcs: [gordonWalker(S9), { ...seated("dad", "dad", "dad", 4, [...DAD_BOX], [176, 168, "north"]),
    verbs: talkVerbs(branch(not("dadMet"), ...DAD_FIRST), branch(not("dadWarned"), ...DAD_SECOND), otherwise(act.startDialogue(DAD_TALK.id))),
    useItem: { [SANDWICH]: [otherwise(...me(9068), ...dad("to_foster", 9074), ...dad("draw_gun", 9075), ...dad("gun_away", 9076))] },
    useItemDefault: [otherwise(...me(9066), ...dad("to_foster", 9067))],
  }, { ...seated("son", "son", "son", 4, [...SON_BOX], [120, 168, "north"]),
    verbs: talkVerbs(branch(not("sonMet"), ...SON_FIRST), otherwise(act.startDialogue(SON_TALK.id))),
    useItem: { [SANDWICH]: [otherwise(...son("to_foster", 9035), ...me(9036), ...son("to_foster", 9037, 9038))] },
    useItemDefault: [otherwise(...me(9034), ...son("to_foster", 8238))],
  }],
  hotspots: [ // s9_mouse
    hot("left_exit_s9", { ...both(go(S6, [240, 104], [200, 128])), exit: "left" }),
    hot("lobby_door", { look: [otherwise(...say(9018))], use: [otherwise(...say(9019))] }),
    hot("scanner", { look: [otherwise(...say(9016))], use: [otherwise(...say(9017))] }),
    { ...hot("lobby_slot", { approach: [240, 168, "east"], look: [otherwise(...say(122))], use: [otherwise(player("card_in"), shrug())] }),
      useItem: { [CARD]: USE_CARD }, useItemDefault: [otherwise(player("card_in"), shrug())] },
    { ...hot("linc_s9", { approach: [72, 188, "west"], look: [otherwise(...say(8231))], use: [otherwise(...say(8231))] }), useItem: { [CARD]: [otherwise(pending("terminal"))] } },
  ],
};
export const LOBBY_DIALOGUES = [DAD_TALK, SON_TALK, CARD_TALK];
