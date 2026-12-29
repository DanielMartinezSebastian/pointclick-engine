// Room 3, the furnace: lower lift (4196-4201), Joey's arrival (FLY_LOGIC 4202), LINC's camera (4205/4206), the slot (SLOT_MISSION 4211 and
// CORNER_MISSION 4213), Reich (SHADES_LOGIC 4212) and the way out (script 40).
import { act, branch, cond, dialogue, getSceneState, getWorldState, otherwise, type Action, type DialogueChoice, type GameRuntime, type GameSceneConfig, type ScriptRun } from "@pointclick-engine/engine-core";
import { BODY, BOLT, CARD, EYE_OPEN, FURNACE_DOOR, FURNACE_SCENE, JOEY_FURNACE, JOEY_MISSION, JOEY_STAGE, JOEY_UP, JOBS_AWAY, LOW_LIFT, REICH, REICH_MUSIC, REICH_SHOT, S3, SHADES } from "./ids";
import { companionJoey, JOEY_ANALYSIS, JOEY_PARK_ZONES } from "./joey";
import { during, FREE_GROUND, liftSfx } from "./machine";
import { framesOf, FURNACE_SPRITES } from "./machineVisuals";
import { CLIMB_UP } from "./sky";
import { sectorMusic } from "../bass-opening/music";
import { at, cycles, importedRoom, kit, line, player, say } from "./room";

const LASER_SFX = "/assets/demos/bass-opening/sfx/section-1-12.wav"; // fx288
const joey = (...ids: number[]) => ids.map((id) => line("joey", id));
const stage = (equals: number) => cond.flag(JOEY_STAGE, { equals });
const asked = (name: string) => cond.flag(`furnace.asked.${name}`);
const ask = (id: number, options: Omit<DialogueChoice, "text"> = {}) =>
  dialogue.choice(`t.${id}`, { next: "root", ...options, do: [line("player", id), ...(options.do ?? [])] });
const once = (id: number, name: string, extra: Action[], when = cond.not(asked(name))) =>
  ask(id, { when, do: [...extra, act.setFlag(`furnace.asked.${name}`)] });

// ── Joey's conversations in the furnace (JOEY_RECYCLE, joey_text 4 and 6) ────────────────────────────────────────
export const JOEY_FURNACE_TALK = dialogue.define("bass.joey-furnace", "root", dialogue.node("root", { choices: [
  ask(4488, { when: cond.all(cond.flag("furnace.seenEye"), asked("down")), do: [...joey(4489, 4490), act.setFlag("furnace.seenEye", false)] }),
  once(4383, "scrap", [...joey(4384), line("player", 4385), line("player", 4386)]),
  ask(4381, { when: cond.flag("furnace.seenLock"), do: [...joey(4382), act.setFlag(JOEY_MISSION, "slot")], next: undefined }),
  once(4387, "down", [...joey(4390, 4391), line("player", 4392)]),
  once(4491, "fly", joey(4492)),
  ask(4555, { next: undefined }),
] }));
const goodbye = (count: number) => cond.flag("furnace.goodbyes", { equals: count });
export const JOEY_AFTER_TALK = dialogue.define("bass.joey-after", "root", dialogue.node("root", { choices: [
  once(4389, "angel", joey(4500)),
  once(4329, "potato", [...joey(4271, 4273, 4274), line("player", 4292)]),
  once(4504, "find", joey(4505, 4506, 4507)),
  ask(4501, { next: undefined, do: [act.branch(
    branch(goodbye(4), ...joey(4534)),
    ...([[3, 4533], [2, 4532], [1, 4531]] as const).map(([n, text]) => branch(goodbye(n), ...joey(text), act.setFlag("furnace.goodbyes", n + 1))),
    otherwise(...joey(4530), act.setFlag("furnace.goodbyes", 1)),
  )] }),
] }));
const recover: Action[] = [act.setFlag(JOEY_STAGE, 6), act.npcWalkTo("joey", null)];
const WAKE_JOEY: Action[] = [
  line("player", 4419), ...joey(4494), line("player", 4495), ...joey(4496, 4497), line("player", 4498), line("player", 4499), ...recover,
];

// ── The slot, Reich and LINC ─────────────────────────────────────────────────────────────────────────────────────
const reichWalk = (x: number, y: number, from?: [number, number]) =>
  act.npcWalkTo("reich", at(x, y), { sceneId: S3, speed: 4.2, wait: true, facing: "west", ...(from ? { from: at(...from) } : {}) });
/** NEW_EYE_BALL and EYE_BOLT_LOGIC: the camera fires and the bolt crosses the room. */
const shoot = (n: 1 | 2, pause: number): Action[] => [
  cycles(5), act.animate("eye_ball", "shoot"), cycles(pause - 5), act.playSfx(LASER_SFX), act.setFlag(BOLT, n), during("eye_bolt", `bolt${n}`), act.setFlag(BOLT, false),
];
const JOEY_WORK = 62; // joey_door_seq
export const FORCE_SLOT: Action[] = [
  act.lockInput(true), act.setFlag(JOEY_MISSION, false), act.setFlag(FURNACE_SCENE), act.walkTo(at(232, 152), { through: true }), act.face("east"),
  act.npcWalkTo("joey", at(240, 144), { wait: true }), act.animate("joey", "slot"),
  // FURNACE_DOOR_LOGIC: the door gives way after 27 cycles, and Reich appears when it has opened.
  cycles(27), liftSfx(S3), act.setFlag(FURNACE_DOOR, "opening"), during("furnace_door", "open"), act.setFlag(FURNACE_DOOR, "open"),
  act.setFlag(REICH), cycles(10), reichWalk(272, 152, [296, 152]), cycles(Math.max(0, JOEY_WORK - 27 - framesOf("furnace_door", "open") - 16)),
  line("reich", 4420), line("reich", 4421), act.walkTo(at(72, 184), { through: true }), act.face("east"),
  line("player", 4422), act.setFlag(REICH_MUSIC), line("player", 4477),
  reichWalk(232, 168), ...shoot(1, 11), act.setFlag(REICH, false), act.setFlag(REICH_SHOT, 1), during("reich_shot", "shot1"), cycles(5),
  act.setFlag(REICH), act.setFlag(REICH_SHOT, false), reichWalk(216, 168, [248, 168]), line("reich", 4478),
  ...shoot(2, 6), act.setFlag(REICH, false), act.setFlag(REICH_SHOT, 2), during("reich_shot", "shot2"), act.setFlag(BODY), act.setFlag(REICH_SHOT, false),
  line("player", 4403), line("player", 4404), line("player", 4405),
  act.setFlag(JOEY_STAGE, 5), act.setFlag(FURNACE_SCENE, false), act.lockInput(false),
];

// ── Room ─────────────────────────────────────────────────────────────────────────────────────────────────────────
const { ground, base, hot } = importedRoom("s3", S3);
const DOOR_OPEN = cond.flag(FURNACE_DOOR);
const LEAVE = branch(DOOR_OPEN, ...CLIMB_UP);
const talkToJoey = [
  branch(stage(5), ...WAKE_JOEY),
  branch(stage(6), act.startDialogue(JOEY_AFTER_TALK.id)),
  otherwise(act.startDialogue(JOEY_FURNACE_TALK.id), act.branch(branch(cond.flag(JOEY_MISSION, { equals: "slot" }), ...FORCE_SLOT))),
];
const companion = companionJoey(ground, JOEY_PARK_ZONES.s3);
export const FURNACE_SCENE_CONFIG: GameSceneConfig = {
  ...base, id: S3, label: "bass.full.furnace", music: sectorMusic({ silent: cond.flag(JOEY_UP), shot: cond.flag(REICH_MUSIC), hobbins: cond.flag(JOBS_AWAY) }), playerSpawn: at(208, 160),
  depthScale: kit.depthScaleRows({ by: 120 * 6, px: 56 * 6 }, { by: 188 * 6, px: 56 * 6 }),
  sprites: FURNACE_SPRITES,
  npcs: [{
    ...companion, position: at(216, 136), visibleWhen: cond.all(cond.flag(JOEY_FURNACE, { equals: "here" }), cond.not(cond.flag(JOEY_UP))),
    verbs: { look: talkToJoey, use: talkToJoey, talk: talkToJoey },
    // With the anti-stress circuit blown, he apologises first (text 4212) and then analyses.
    useItem: Object.fromEntries(Object.entries(JOEY_ANALYSIS).map(([id, [ask0, ...reply]]) => [id, [
      branch(stage(5), ask0!, ...joey(4212), ...recover, ...reply), otherwise(ask0!, ...reply),
    ]])),
  }, {
    id: "reich", name: "t.16", characterId: "machine-reich", position: at(296, 152), facing: "west", height: kit.spriteHeight(56 * 6),
    navigationGround: FREE_GROUND, navigationPadding: 0, visibleWhen: cond.flag(REICH), hasCollision: false, castShadow: false, receivesLight: false,
  }],
  hotspots: [
    // Order of s3_mouse; Joey goes before everyone.
    { ...hot("furnace_door", { exit: "right", approach: [256, 152, "east"],
      look: [LEAVE, otherwise(...say(4173))],
      use: [LEAVE, otherwise(act.walkTo(at(264, 152), { through: true }), act.face("east"), player("try_door"), act.face("south"), player("shrug"))] }) },
    hot("slot", {
      look: [otherwise(act.setFlag("furnace.seenLock"), ...say(4226))],
      use: [branch(cond.any(stage(5), stage(6)), ...say(4522)), otherwise(act.setFlag("furnace.seenLock"), ...say(4237, 4238))] }),
    hot("smoulder", { when: { flag: BODY },
      look: [otherwise(...say(4227))],
      use: [branch(cond.flag("furnace.searched"), ...say(4281)), otherwise(act.lockInput(true), player("search"), ...say(4228, 4229, 4230),
        act.giveItem(CARD), act.giveItem(SHADES), act.setFlag("furnace.searched"), act.lockInput(false))] }),
    hot("eye_ball", {
      look: [branch(cond.any(stage(5), stage(6)), ...say(4174, 4201), act.setFlag("furnace.seenEye")), otherwise(...say(4223, 4224), act.setFlag("furnace.seenEye"))],
      use: [otherwise(...say(4520), act.setFlag("furnace.seenEye"))] }),
    hot("furnace", { look: [otherwise(...say(4225))], use: [otherwise(...say(4519))] }),
  ],
};

// ── Machinery of the room ────────────────────────────────────────────────────────────────────────────────────────
const lift = (value: string) => act.setFlag(LOW_LIFT, value);
/** LOW_LIFT_LOGIC 4196-4198 and LOW_BARREL_LOGIC 4200: it goes up empty, takes 300 cycles and comes down with a barrel for the furnace. */
const LOW_LIFT_LOOP: Action[] = [
  lift("up"), liftSfx(S3), cycles(framesOf("low_lift_3", "up")), lift("gone"), cycles(300),
  lift("down"), liftSfx(S3), cycles(6), lift("down-near"), cycles(framesOf("low_lift", "down") + 4),
  lift("unload"), act.branch(branch(cond.not(cond.flag(JOEY_FURNACE)), act.setFlag(JOEY_FURNACE, "flying"))),
  during("low_barrel", "in"), lift("land"), cycles(27),
];
/** FLY_LOGIC: Joey arrives with the first barrel, jumps off the lift and follows Foster again. */
const JOEY_ARRIVES: Action[] = [
  during("joey_fly", "play"), act.npcWalkTo("joey", at(216, 136), { sceneId: S3, wait: true, facing: "south" }),
  act.setFlag(JOEY_STAGE, 4), act.setFlag(JOEY_FURNACE, "here"), cycles(5), act.npcWalkTo("joey", null, { sceneId: S3 }),
];

export function installBassFurnace(runtime: GameRuntime, { random = Math.random }: { random?: () => number } = {}): () => void {
  const flags = () => getWorldState().flags;
  const here = () => getSceneState().sceneId === S3;
  const set = (name: string, value: string | number | boolean) => runtime.executeCommand({ type: "state:setFlag", name, value });
  let generation = 0, runs: ScriptRun[] = [];
  const loop = async (lane: string, id: number, next: () => Action[]) => {
    while (id === generation && here()) {
      const run = runtime.runScript(next(), { lane });
      runs = [...runs.filter((r) => r !== run).slice(-4), run];
      if (await run.done !== "finished") return;
    }
  };
  const arrive = () => { if (here() && flags()[JOEY_FURNACE] === "flying") runs.push(runtime.runScript(JOEY_ARRIVES, { lane: "bass.joey.fly", interrupt: true })); };
  const restart = () => {
    const id = ++generation;
    runs.forEach((run) => run.cancel()); runs = [];
    if (!here()) return;
    let first = true;
    void loop("bass.furnace.lift", id, () => { const script = first ? [lift("rest"), cycles(15), ...LOW_LIFT_LOOP] : LOW_LIFT_LOOP; first = false; return script; });
    // EYE_BALL_LOGIC: it blinks every 1-128 cycles; during Reich's scene it only fires.
    void loop("bass.eye", id, () => [cycles((Math.floor(random() * 65536) & 127) + 1),
      act.branch(branch(cond.all(cond.flag(EYE_OPEN), cond.not(cond.flag(FURNACE_SCENE)), cond.inScene(S3)), act.animate("eye_ball", "blink")))]);
    arrive();
  };
  // A game saved halfway through the scene: the slot is intact again, and Joey can be asked once more.
  const undo = () => {
    if (!flags()[FURNACE_SCENE]) return;
    for (const name of [FURNACE_SCENE, FURNACE_DOOR, REICH, REICH_MUSIC, REICH_SHOT, BOLT, BODY]) set(name, false);
    set(JOEY_STAGE, 4);
  };
  const offs = [
    // The scene of the slot does not change room: if there is a change while it is on, it is a restored game.
    runtime.on("scene:changed", () => { undo(); restart(); }),
    runtime.on("state:flagChanged", (event) => { if (event.name === JOEY_FURNACE) arrive(); }),
    runtime.on("game:loaded", (event) => { if (event.applied) { undo(); restart(); } }),
  ];
  undo(); restart();
  return () => { offs.forEach((off) => off()); generation++; runs.forEach((run) => run.cancel()); };
}
