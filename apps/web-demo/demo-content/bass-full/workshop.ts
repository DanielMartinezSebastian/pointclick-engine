import { act, branch, cond, otherwise, type Action, type Branch, type GameSceneConfig } from "@pointclick-engine/engine-core";
import { S2 } from "../bass-opening";
import { BASS_HOVER } from "../bass-ref";
import { companionJoey, JOEY_PARK_ZONES } from "./joey";
import { CUPBOARD_OPEN, JOBS_AWAY, LASER_ON, LATHE_ON, S4, SANDWICH, SPANNER } from "./ids";
import { JOBS_GREETING, JOBS_ITEM_REPLIES, JOBS_PRESENT, JOBS_ROBOT_REMARK, JOBS_TALK, jobsLines } from "./jobsworth";
import { WORKSHOP_SPRITES } from "./visuals";
import { sectorMusic } from "../bass-opening/music";
import { at, importedRoom, kit, player, say, shrug } from "./room";

export const workshopAt = at;
const { ground, base, hot } = importedRoom("s4", S4);
// rs_foster_4_2 y getTo(0), guiones 4225/4157.
const goBack: Action[] = [act.changeScene(S2, workshopAt(296, 120)), act.walkTo(workshopAt(224, 120), { through: true })];
const scold = jobsLines(["jobsworth", 4322], ["jobsworth", 4323]);
/** La puerta se mueve cuando la mano de Foster llega a ella (aviso dentro de su secuencia, a los diez fotogramas). */
const REACH = 800;
const closeCupboard: Action[] = [act.animate("player", "fost_close_cup"), act.wait(REACH), act.animate("cupboard_s4-open", "close", { wait: true }), act.setFlag(CUPBOARD_OPEN, false)];
const openCupboard: Action[] = [act.animate("player", "fost_open_cup"), act.wait(REACH), act.animate("cupboard_s4-idle", "open", { wait: true }), act.setFlag(CUPBOARD_OPEN)];
const take = (item: string): Branch[] => [
  branch(JOBS_PRESENT, act.lockInput(true), player("foster_g_d"), ...scold, player("foster_g_up"), act.lockInput(false)),
  otherwise(act.lockInput(true), player("foster_g_d"), act.giveItem(item), act.setFlag(`${item}.taken`), player("foster_g_up"), act.lockInput(false)),
];
// Name changes to Hobbins after he introduces himself (JOBS_SPEECH fnChangeName).
(BASS_HOVER[S4] ??= []).push(
  { box: [176, 64, 208, 120], label: "t.4", hotspotId: "jobsworth", notFlag: "jobs.named" },
  { box: [176, 64, 208, 120], label: "t.2", hotspotId: "jobsworth", flag: "jobs.named" },
);

export const WORKSHOP_SCENE: GameSceneConfig = {
  ...base, id: S4, label: "bass.full.workshop", music: sectorMusic({ first: 3 }),
  playerSpawn: workshopAt(48, 120),
  depthScale: kit.depthScaleRows({ by: 96 * 6, px: 56 * 6 }, { by: 168 * 6, px: 56 * 6 }),
  sprites: WORKSHOP_SPRITES,
  onEnter: [
    branch(cond.all(cond.not(cond.flag("jobs.met")), JOBS_PRESENT, cond.flag("joey.back")),
      act.lockInput(true), act.walkTo(workshopAt(152, 120), { through: true }), ...JOBS_GREETING, ...JOBS_ROBOT_REMARK, act.setFlag("jobs.robotRemarked"), act.lockInput(false)),
    branch(cond.all(cond.not(cond.flag("jobs.met")), JOBS_PRESENT),
      act.lockInput(true), act.walkTo(workshopAt(152, 120), { through: true }), ...JOBS_GREETING, act.lockInput(false)),
  ],
  npcs: [{
    id: "jobsworth", name: "t.4", characterId: "workshop-jobsworth", position: workshopAt(192, 120), facing: "west",
    height: kit.spriteHeight(56 * 6), navigationGround: ground, navigationPadding: 0,
    visibleWhen: JOBS_PRESENT, hasCollision: false, castShadow: false, receivesLight: false,
    approach: workshopAt(152, 136), approachFacing: "east",
    verbs: { look: [otherwise(act.startDialogue(JOBS_TALK.id))], use: [otherwise(act.startDialogue(JOBS_TALK.id))], talk: [otherwise(act.startDialogue(JOBS_TALK.id))] },
    useItem: Object.fromEntries(Object.entries(JOBS_ITEM_REPLIES).map(([id, actions]) => [id, [otherwise(...actions)]])),
    useItemDefault: [otherwise(shrug())],
  }, { ...companionJoey(ground, JOEY_PARK_ZONES.s4), position: workshopAt(112, 128) }],
  hotspots: [
    // Orden de sc4_mouse(_open): entre cajas solapadas gana la primera; Hobbins y Joey van delante de todas.
    hot("postcard", { look: [otherwise(...say(4240))], use: [otherwise(...say(4513))] }),
    hot("notice4", { look: [otherwise(...say(4239))], use: [otherwise(...say(4512))] }),
    hot("lazer_s4", { when: { flag: LASER_ON }, look: [otherwise(...say(4215))], use: [otherwise(shrug())] }),
    hot("chuck_s4", { look: [otherwise(...say(4208))], use: [otherwise(...say(4514))] }),
    hot("monitors_s4", { area: [94, 64, 116, 78], look: [otherwise(...say(4210))], use: [otherwise(...say(4525))] }),
    hot("tv_screens_s4", { area: [160, 54, 170, 61], look: [otherwise(...say(4184))], use: [otherwise(...say(4511))] }),
    hot("sc4_left_exit", { look: [otherwise(...goBack)], use: [otherwise(...goBack)], exit: "left" }),
    hot("sarnie_s4", { when: { flag: CUPBOARD_OPEN, notFlag: "sandwich.taken" }, look: [otherwise(...say(4204, 4205))], use: take(SANDWICH) }),
    hot("spanner_s4", { when: { flag: CUPBOARD_OPEN, notFlag: "spanner.taken" }, look: [otherwise(...say(4203))], use: take(SPANNER) }),
    // Punto de «usar» (guion 4240): a la izquierda, para que se vea lo que hay dentro.
    hot("cupboard_s4", { approach: [112, 104, "north"], look: [otherwise(...say(4202))], use: [
      branch(cond.flag(CUPBOARD_OPEN), act.lockInput(true), ...closeCupboard, act.lockInput(false)),
      branch(JOBS_PRESENT, act.lockInput(true), act.animate("player", "fost_cant_open"), act.wait(REACH), act.animate("cupboard_s4-idle", "open", { wait: true }), ...scold,
        act.animate("cupboard_s4-idle", "close"), player("fost_must_close"), act.lockInput(false)),
      otherwise(act.lockInput(true), ...openCupboard, act.lockInput(false)),
    ] }),
    hot("knob_s4", { look: [otherwise(...say(4209))], use: [
      branch(cond.flag(LASER_ON), player("fost_knob_locked"), ...say(4556)),
      branch(cond.flag(LATHE_ON), act.lockInput(true), act.animate("knob_s4-down", "up"), player("fost_push_knob"), act.setFlag(LATHE_ON, false), act.lockInput(false)),
      otherwise(act.lockInput(true), act.animate("knob_s4-idle", "down"), player("fost_pull_knob"), act.setFlag(LATHE_ON), act.lockInput(false)),
    ] }),
    hot("buttons_s4", { approach: [144, 104, "north"], look: [otherwise(...say(4217))], use: [otherwise(player("fost_but_seq"), ...say(4536))] }),
  ],
};

export const WORKSHOP_ITEMS = [SPANNER, SANDWICH].map((id) => ({
  id, name: id === SPANNER ? "t.8" : "t.28676", spriteUrl: `/assets/demos/bass-ref/menu/${id}.png`,
  interactionRules: {}, defaultRule: { outcome: "return" as const },
}));
export { JOBS_AWAY };
