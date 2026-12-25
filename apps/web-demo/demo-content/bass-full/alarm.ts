// TOP_LIFT_ACTION 4166 y JOBS_ALARMED 4257. Guiones de NPC en su propia cola.
import { act, branch, cond, getWorldState, otherwise, type Action, type GameRuntime, type NpcFacing, type ScriptRun } from "@pointclick-engine/engine-core";
import { S2 } from "../bass-opening";
import { ALARM_ACTIVE, ALARM_PHASE, ALARM_READY, CUPBOARD_OPEN, JOBS_AWAY, S4 } from "./ids";
import { workshopAt as at } from "./workshop";
import assets from "./actors.json";

const line = (speaker: "jobsworth" | "player" | "joey", id: number) => act.say(`t.${id}`, speaker);
export const move = (sceneId: string, x: number, y: number, from?: [number, number], facing?: NpcFacing): Action => act.npcWalkTo("jobsworth", at(x, y), {
  sceneId, speed: 4.2, wait: true, ...(from ? { from: at(...from) } : {}), ...(facing ? { facing } : {}),
});
export const pose = (sceneId: string, animation: keyof typeof assets.actors.jobsworth.clips) => act.animate("jobsworth", animation, {
  sceneId, durationMs: assets.actors.jobsworth.clips[animation].length * 1000 / assets.fps, wait: true,
});
export const ALARM_LIFT_USE: Action[] = [
  act.lockInput(true), act.setFlag(ALARM_READY, false), act.setFlag(ALARM_ACTIVE),
  act.setFlag(ALARM_PHASE, 1), act.waitForFlag(ALARM_READY),
  act.face("west"), act.branch(
    branch(cond.flag("jobs.met"), line("player", 4137), line("jobsworth", 4138), line("jobsworth", 4139)),
    otherwise(line("jobsworth", 4133), line("player", 4134), line("jobsworth", 4135), line("jobsworth", 4411), line("jobsworth", 4136),
      act.branch(branch(cond.flag("joey.greeted"), line("joey", 4408), line("joey", 4409), line("joey", 4410))), act.setFlag("jobs.met")),
  ),
  act.setFlag(ALARM_PHASE, 3), act.walkTo(at(168, 136), { through: true }), act.lockInput(false),
];

export function alarmRoutine(phase: number): Action[] {
  if (phase === 1) return [
    act.branch(branch(cond.not(cond.flag(JOBS_AWAY)), move(S4, 48, 128), act.setFlag(JOBS_AWAY), move(S2, 120, 128, [296, 120])),
      otherwise(move(S2, 120, 128))),
    act.setFlag(ALARM_READY), act.setFlag(ALARM_PHASE, 2),
  ];
  if (phase === 3) return [
    move(S2, 88, 96), act.wait(800), pose(S2, "jobs_key_seq"), act.wait(400),
    pose(S2, "jobs_key_seq"), act.wait(400), act.setFlag(ALARM_ACTIVE, false),
    move(S2, 200, 104), act.wait(3200), act.setFlag(ALARM_PHASE, 4),
  ];
  if (phase === 4) return [
    move(S2, 296, 112), act.setFlag(JOBS_AWAY, false),
    move(S4, 112, 104, [48, 120], "north"), act.setFlag(ALARM_PHASE, 5),
  ];
  if (phase === 5) return [
    act.branch(branch(cond.flag(CUPBOARD_OPEN), pose(S4, "jobs_close"), act.setFlag(CUPBOARD_OPEN, false))),
    move(S4, 192, 120), act.setFlag(ALARM_READY, false), act.setFlag(ALARM_PHASE, 0),
  ];
  return [];
}

/** También se usa con HeadlessClock. No contiene temporizadores de UI. */
export function installBassAlarm(runtime: GameRuntime): () => void {
  let running: ScriptRun | undefined;
  let phaseRunning = -1;
  let restoredEncounter = false;
  let audio: ScriptRun | undefined;
  let audioGeneration = 0;
  const startAudio = () => {
    const generation = ++audioGeneration;
    audio?.cancel();
    const repeat = () => {
      if (generation !== audioGeneration || !getWorldState().flags[ALARM_ACTIVE]) return;
      audio = runtime.runScript([
        act.branch(branch(cond.inScene(S2), act.playSfx("/assets/demos/bass-full/sfx/section-1-8.wav"))),
        act.wait(5254 / 10426 * 1000), // Longitud del PCM original, banco 1, muestra 8 (fx273).
      ], { lane: "bass.alarm.audio" });
      void audio.done.then((result) => { if (result === "finished") repeat(); });
    };
    repeat();
  };
  const start = (phase: number) => {
    if (phaseRunning === phase) return;
    phaseRunning = phase;
    running?.cancel(); running = undefined;
    const script = alarmRoutine(phase);
    if (script.length) running = runtime.runScript(script, { lane: "bass.jobsworth", interrupt: true });
  };
  const offFlag = runtime.on("state:flagChanged", (event) => {
    if (event.name === ALARM_ACTIVE) { startAudio(); return; }
    if (event.name !== ALARM_PHASE) return;
    const phase = Number(event.value ?? 0);
    if (phase === 2 && restoredEncounter) {
      restoredEncounter = false;
      runtime.executeCommand({ type: "state:setFlag", name: ALARM_PHASE, value: 3 });
    } else start(phase);
  });
  const offScene = runtime.on("scene:changed", () => {
    const phase = Number(getWorldState().flags[ALARM_PHASE] ?? 0);
    // Restaurar durante el encuentro retoma la reparación; no deja a Foster esperando una charla perdida.
    if (phase === 1) restoredEncounter = true;
    if (phase === 2) { restoredEncounter = false; runtime.executeCommand({ type: "state:setFlag", name: ALARM_PHASE, value: 3 }); }
    else if (phaseRunning !== phase) start(phase);
  });
  const offLoad = runtime.on("game:loaded", (event) => {
    if (event.applied) { phaseRunning = -1; start(Number(getWorldState().flags[ALARM_PHASE] ?? 0)); startAudio(); }
  });
  return () => { offFlag(); offScene(); offLoad(); running?.cancel(); audioGeneration++; audio?.cancel(); };
}
