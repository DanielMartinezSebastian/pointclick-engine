import { act, branch, cond, otherwise, DEFAULT_SCENE_CAMERA, sceneAuthoring, type Action, type Branch, type Condition, type GameSceneConfig, type GameSceneHotspot } from "@pointclick-engine/engine-core";
import { S2 } from "../bass-opening";
import { BASS_HOVER } from "../bass-ref";
import { companionJoey, JOEY_PARK_ZONES } from "./joey";
import { CUPBOARD_OPEN, JOBS_AWAY, LASER_ON, LATHE_ON, S4, SANDWICH, SPANNER } from "./ids";
import { JOBS_GREETING, JOBS_ITEM_REPLIES, JOBS_PRESENT, JOBS_ROBOT_REMARK, JOBS_TALK, jobsLines } from "./jobsworth";
import { WORKSHOP_SPRITES } from "./visuals";
import rooms from "./rooms.json";

const r = rooms.rooms.s4;
const FRAME: [number, number] = [1600, 1152];
const kit = sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame: FRAME }, groundHalfWidth: DEFAULT_SCENE_CAMERA.viewHeight * FRAME[0] / FRAME[1] / 2 });
export const workshopAt = (x: number, y: number) => kit.standAt(x * 5, y * 6);
const ground = kit.groundWalk(r.walk.outline.map(([x, y]): [number, number] => [x! * 5, y! * 6]));
const say = (...ids: number[]): Action[] => ids.map((id) => act.say(`t.${id}`));
const animate = (target: string, name: string) => act.animate(target, name, { wait: true });
const player = (name: string) => animate("player", name);
const shrug = () => player("shrug");
type Box = [number, number, number, number];
type HoverWhen = { flag?: string; notFlag?: string };
interface Behaviour { look: Branch[]; use: Branch[]; when?: HoverWhen; area?: Box; baseY?: number; exit?: "left" }
const hot = (id: string, behaviour: Behaviour): GameSceneHotspot => {
  const obj = r.objects.find((o) => o.id === id);
  if (!obj) throw new Error(`Objeto no importado: ${id}`);
  const area = behaviour.area ?? obj.box as Box;
  const [x0, y0, x1, y1] = area;
  const approach = "approach" in obj ? obj.approach : undefined;
  const [ax, ay, facing] = approach ?? [];
  const { when } = behaviour;
  (BASS_HOVER[S4] ??= []).push({ box: area, label: `t.${obj.name}`, hotspotId: id, ...when, ...(behaviour.exit ? { exit: behaviour.exit } : {}) });
  return {
    id, label: `t.${obj.name}`, ...kit.boxOver(x0 * 5, y0 * 6, x1 * 5, y1 * 6, (behaviour.baseY ?? y1) * 6),
    ...(ax !== undefined && ay !== undefined ? { approach: workshopAt(Number(ax), Number(ay)), ...(facing ? { approachFacing: facing as "north" | "south" | "west" | "east" } : {}) } : {}),
    verbs: { look: behaviour.look, use: behaviour.use }, useItemDefault: [otherwise(shrug())],
    ...(when ? { visibleWhen: cond.all(...[when.flag ? cond.flag(when.flag) : null, when.notFlag ? cond.not(cond.flag(when.notFlag)) : null].filter((c): c is Condition => c !== null)) } : {}),
  };
};
// rs_foster_4_2 y getTo(0), guiones 4225/4157.
const goBack: Action[] = [act.changeScene(S2, workshopAt(296, 120)), act.walkTo(workshopAt(224, 120))];
const scold = jobsLines(["jobsworth", 4322], ["jobsworth", 4323]);
const closeCupboard: Action[] = [act.animate("cupboard_s4-open", "close"), player("fost_close_cup"), act.setFlag(CUPBOARD_OPEN, false)];
const openCupboard: Action[] = [act.animate("cupboard_s4-idle", "open"), player("fost_open_cup"), act.setFlag(CUPBOARD_OPEN)];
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
  id: S4, label: "bass.full.workshop", background: r.background,
  playerSpawn: workshopAt(48, 120), ground,
  pixelArt: { frame: FRAME, scale: [5, 6] },
  depthScale: kit.depthScaleRows({ by: 96 * 6, px: 56 * 6 }, { by: 168 * 6, px: 56 * 6 }),
  walls: [], interactions: [], sprites: WORKSHOP_SPRITES,
  planes: r.masks.map(({ id, file, box: [x0, y0, x1, y1], baseY }) => ({ id, image: file,
    rect: [x0! / 320, y0! / 192, (x1! - x0!) / 320, (y1! - y0!) / 192], depth: 0, baseZ: kit.floorZ(baseY! * 6), receivesLight: false })),
  onEnter: [
    branch(cond.all(cond.not(cond.flag("jobs.met")), JOBS_PRESENT, cond.flag("joey.back")),
      act.lockInput(true), act.walkTo(workshopAt(152, 120)), ...JOBS_GREETING, ...JOBS_ROBOT_REMARK, act.setFlag("jobs.robotRemarked"), act.lockInput(false)),
    branch(cond.all(cond.not(cond.flag("jobs.met")), JOBS_PRESENT),
      act.lockInput(true), act.walkTo(workshopAt(152, 120)), ...JOBS_GREETING, act.lockInput(false)),
  ],
  npcs: [{ ...companionJoey(ground, JOEY_PARK_ZONES.s4), position: workshopAt(112, 128) }, {
    id: "jobsworth", name: "t.4", characterId: "workshop-jobsworth", position: workshopAt(192, 120), facing: "west",
    height: kit.spriteHeight(56 * 6), navigationGround: ground, navigationPadding: 0,
    visibleWhen: JOBS_PRESENT, hasCollision: false, castShadow: false, receivesLight: false,
    approach: workshopAt(152, 136), approachFacing: "east",
    verbs: { look: [otherwise(act.startDialogue(JOBS_TALK.id))], use: [otherwise(act.startDialogue(JOBS_TALK.id))], talk: [otherwise(act.startDialogue(JOBS_TALK.id))] },
    useItem: Object.fromEntries(Object.entries(JOBS_ITEM_REPLIES).map(([id, actions]) => [id, [otherwise(...actions)]])),
    useItemDefault: [otherwise(shrug())],
  }],
  hotspots: [
    hot("sc4_left_exit", { look: [otherwise(...goBack)], use: [otherwise(...goBack)], exit: "left" }),
    // sc4_mouse_open comprueba los objetos antes de la puerta que queda detrás de ellos.
    hot("spanner_s4", { baseY: 100, when: { flag: CUPBOARD_OPEN, notFlag: "spanner.taken" }, look: [otherwise(...say(4203))], use: take(SPANNER) }),
    hot("sarnie_s4", { baseY: 100, when: { flag: CUPBOARD_OPEN, notFlag: "sandwich.taken" }, look: [otherwise(...say(4204, 4205))], use: take(SANDWICH) }),
    hot("cupboard_s4", { look: [otherwise(...say(4202))], use: [
      branch(cond.flag(CUPBOARD_OPEN), act.lockInput(true), ...closeCupboard, act.lockInput(false)),
      branch(JOBS_PRESENT, act.lockInput(true), act.animate("cupboard_s4-idle", "open"), player("fost_cant_open"), ...scold,
        act.animate("cupboard_s4-idle", "close"), player("fost_must_close"), act.lockInput(false)),
      otherwise(act.lockInput(true), ...openCupboard, act.lockInput(false)),
    ] }),
    hot("knob_s4", { look: [otherwise(...say(4209))], use: [
      branch(cond.flag(LASER_ON), player("fost_knob_locked"), ...say(4556)),
      branch(cond.flag(LATHE_ON), act.lockInput(true), act.animate("knob_s4-down", "up"), player("fost_push_knob"), act.setFlag(LATHE_ON, false), act.lockInput(false)),
      otherwise(act.lockInput(true), act.animate("knob_s4-idle", "down"), player("fost_pull_knob"), act.setFlag(LATHE_ON), act.lockInput(false)),
    ] }),
    hot("chuck_s4", { look: [otherwise(...say(4208))], use: [otherwise(...say(4514))] }),
    hot("buttons_s4", { look: [otherwise(...say(4217))], use: [otherwise(player("fost_but_seq"), ...say(4536))] }),
    hot("postcard", { look: [otherwise(...say(4240))], use: [otherwise(...say(4513))] }),
    hot("notice4", { look: [otherwise(...say(4239))], use: [otherwise(...say(4512))] }),
    hot("monitors_s4", { area: [94, 64, 116, 78], look: [otherwise(...say(4210))], use: [otherwise(...say(4525))] }),
    hot("tv_screens_s4", { area: [160, 54, 170, 61], look: [otherwise(...say(4184))], use: [otherwise(...say(4511))] }),
    hot("lazer_s4", { when: { flag: LASER_ON }, look: [otherwise(...say(4215))], use: [otherwise(shrug())] }),
  ],
};

export const WORKSHOP_ITEMS = [SPANNER, SANDWICH].map((id) => ({
  id, name: id === SPANNER ? "t.8" : "t.28676", spriteUrl: `/assets/demos/bass-ref/menu/${id}.png`,
  interactionRules: {}, defaultRule: { outcome: "return" as const },
}));
export { JOBS_AWAY };
