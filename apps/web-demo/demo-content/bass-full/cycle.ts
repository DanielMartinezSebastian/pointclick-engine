// JOBS_S4 = 4258: ronda de Hobbins en el taller. Palanca KNOB_S4_LOGIC 4232, torno 4233 y láser LAZER_S4_LOGIC 4234.
// knob_flag/lazer_flag/cupb_flag del original son LATHE_ON, LASER_ON y CUPBOARD_OPEN; jobs_loop y place son locales.
import { act, branch, cond, getDialogueState, getInputLockState, getSceneState, getWorldState, type Action, type GameRuntime, type NpcFacing, type ScriptRun } from "@pointclick-engine/engine-core";
import { ALARM_PHASE, CUPBOARD_OPEN, JOBS_AWAY, LASER_ON, LATHE_ON, S4 } from "./ids";
import { move, pose } from "./alarm";

const LANE = "bass.jobsworth";
const CYCLE_MS = 80; // gameSpeed de sky.cpp
const SFX = "/assets/demos/bass-full/sfx";
const RATE = 10426; // banco 1, muestra 7 (fx276): 5278 bytes con bucle desde 2096.
// Orientación final: fnTurnTo de cada script getTo de sc4_floor con el modo de Hobbins.
const walk = (x: number, y: number, facing: NpcFacing) => move(S4, x, y, undefined, facing);
const knob = (pull: boolean): Action[] => [walk(168, 104, "north"), pose(S4, pull ? "jobs_pull_knob" : "jobs_push_knob"),
  pull ? act.branch(branch(cond.not(cond.flag(LATHE_ON)), act.animate("knob_s4-idle", "down", { wait: true }), act.setFlag(LATHE_ON)))
    : act.branch(branch(cond.all(cond.flag(LATHE_ON), cond.not(cond.flag(LASER_ON))), act.animate("knob_s4-down", "up", { wait: true }), act.setFlag(LATHE_ON, false)))];
const buttons = (on: boolean): Action[] => [walk(136, 104, "north"), pose(S4, "jobs_buttons"),
  on ? act.branch(branch(cond.not(cond.flag(LASER_ON)), act.animate("lazer_s4-fx", "start", { wait: true }), act.setFlag(LASER_ON)))
    : act.branch(branch(cond.flag(LASER_ON), act.setFlag(LASER_ON, false), act.animate("lazer_s4-fx", "stop", { wait: true })))];
const closeCupboard: Action[] = [walk(112, 104, "north"), pose(S4, "jobs_close"),
  act.branch(branch(cond.flag(CUPBOARD_OPEN), act.animate("cupboard_s4-open", "close", { wait: true }), act.setFlag(CUPBOARD_OPEN, false)))];

/** `random` sustituye a fnRandom (máscara de bits sobre 0..65535) en los tests. */
export function installBassWorkshop(runtime: GameRuntime, { random = Math.random }: { random?: () => number } = {}): () => void {
  const rnd = (mask: number) => Math.floor(random() * 65536) & mask;
  const flags = () => getWorldState().flags;
  let generation = 0, talking = false, talkScript: number | null = null, run: ScriptRun | undefined;
  const free = () => getSceneState().sceneId === S4 && !flags()[JOBS_AWAY] && !Number(flags()[ALARM_PHASE] ?? 0) && !talking;
  // No empieza otra tarea durante una conversación o una acción bloqueante de Foster (saludo, armario, palanca).
  const waiting = new Set<() => void>();
  const idle = () => !getDialogueState().activeDialogueId && !getInputLockState().inputLocked;
  const whenIdle = () => new Promise<void>((resolve) => {
    const check = () => { if (idle()) { waiting.delete(check); resolve(); } };
    waiting.add(check); check();
  });
  async function work(id: number) {
    const alive = () => id === generation && free();
    const go = async (script: Action[]) => {
      await whenIdle();
      if (!alive()) return false;
      run = runtime.runScript(script, { lane: LANE });
      return (await run.done) === "finished" && alive();
    };
    let atChuck = false;
    for (;;) {
      if (!await go([act.wait(CYCLE_MS)])) return;
      for (let loops = rnd(3) + 1; loops > 0; loops--) {
        if (flags()[CUPBOARD_OPEN]) { if (!await go(closeCupboard)) return; atChuck = false; }
        if (rnd(3) === 2) { if (!await go([walk(104, 112, "west"), pose(S4, "jobs_look_scrn")])) return; atChuck = false; }
        if (rnd(3) < 2) {
          if (!atChuck) { if (!await go([walk(192, 128, "east"), pose(S4, "jobs_chuck_look")])) return; atChuck = true; }
          if (rnd(7) === 2 && !await go([pose(S4, "jobs_scratch"), ...(rnd(1) === 0 ? [act.wait(5 * CYCLE_MS)] : [])])) return;
        }
      }
      const laser = Boolean(flags()[LASER_ON]);
      if (flags()[LATHE_ON]) {
        const r = rnd(3);
        if (r === 0 && !laser) { if (!await go(knob(false))) return; atChuck = false; }
        else if (r === 1) { if (!await go(buttons(!laser))) return; atChuck = false; }
      } else if (rnd(3) === 0) {
        if (!await go(knob(true))) return;
        atChuck = false;
        if (rnd(3) === 1 && !await go(buttons(true))) return;
      }
    }
  }
  const restart = () => {
    const id = ++generation;
    if (run) { run.cancel(); run = undefined; }
    if (free()) void work(id);
  };

  let sound: ScriptRun | undefined, soundGeneration = 0;
  const lathe = () => {
    const id = ++soundGeneration;
    sound?.cancel(); sound = undefined;
    const audible = () => id === soundGeneration && Boolean(flags()[LATHE_ON]) && getSceneState().sceneId === S4;
    const play = (file: string, bytes: number) => {
      if (!audible()) return;
      sound = runtime.runScript([act.playSfx(`${SFX}/${file}`), act.wait(bytes / RATE * 1000)], { lane: "bass.lathe.audio" });
      void sound.done.then((result) => { if (result === "finished") play("section-1-7-loop.wav", 5278 - 2096); });
    };
    play("section-1-7.wav", 5278);
  };

  // Hablar con Hobbins lo detiene en el acto (fnInteract cambia su script); la ronda vuelve tras la conversación.
  const offs = [
    runtime.on("hotspot:interacted", (event) => {
      if (event.hotspotId !== "jobsworth" || getSceneState().sceneId !== S4) return;
      talking = true; talkScript = null; restart();
    }),
    runtime.on("script:started", (event) => { if (talking && !event.lane && talkScript === null) talkScript = event.id; }),
    runtime.on("script:finished", (event) => {
      if (!event.lane && event.id === talkScript) { talking = false; talkScript = null; restart(); }
    }),
    runtime.on("dialogue:ended", () => waiting.forEach((check) => check())),
    runtime.on("input:lockChanged", () => waiting.forEach((check) => check())),
    runtime.on("state:flagChanged", (event) => {
      if (event.name === LATHE_ON) lathe();
      if (event.name === JOBS_AWAY || event.name === ALARM_PHASE) restart();
    }),
    runtime.on("scene:changed", () => { talking = false; restart(); lathe(); }),
    runtime.on("game:loaded", (event) => { if (event.applied) { talking = false; restart(); lathe(); } }),
  ];
  restart(); lathe();
  return () => { offs.forEach((off) => off()); waiting.clear(); generation++; soundGeneration++; run?.cancel(); sound?.cancel(); };
}
