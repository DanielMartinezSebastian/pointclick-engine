import type { ClockPort } from "../../ports/clock";
import type { GameSceneConfig } from "../runtime/types";
import type { GameVec3, NpcFacing } from "../types";
import { toRuntimeScene } from "../runtime/registry";
import { getConditionContext } from "./conditions";
import { planNpcPath, throughTo } from "../logic/npcPath";
import { npcMotionKey, useNpcMotionStore } from "../state/npcMotionStore";
import { getSceneState } from "../state/sceneStore";

interface Operation { done: Promise<void>; cancel: () => void }
export interface NpcMotionController {
  /** `facing`: which way to look on arrival (also if already there); a cancelled walk does not apply it. */
  walk(sceneId: string, id: string, target: GameVec3, from?: GameVec3, speed?: number, facing?: NpcFacing): Operation;
  animate(sceneId: string, id: string, name: string, durationMs: number): Operation;
  reset(): void;
  release(sceneId: string, id: string): void;
  dispose(): void;
}
/** With a tilted camera, a step in z looks quite a bit shorter than one in x: they look where they are heading on the screen. */
const DEPTH_WEIGHT = 0.35;
const direction = (from: GameVec3, to: GameVec3, fallback: NpcFacing): NpcFacing => {
  const dx = to[0] - from[0], dz = to[2] - from[2];
  if (Math.hypot(dx, dz) < 1e-8) return fallback;
  return Math.abs(dx) >= Math.abs(dz) * DEPTH_WEIGHT ? dx > 0 ? "east" : "west" : dz > 0 ? "south" : "north";
};

/** It uses the same pathfinding as companions; the renderer only draws the result. */
export function createNpcMotionController(clock: ClockPort, getScene: (id: string) => GameSceneConfig | undefined): NpcMotionController {
  const operations = new Map<string, () => void>();
  let seq = 0, disposed = false;
  useNpcMotionStore.getState().reset();
  const actor = (sceneId: string, id: string) => {
    const npc = getScene(sceneId)?.npcs?.find((npc) => npc.id === id);
    const state = useNpcMotionStore.getState().actors[npcMotionKey(sceneId, id)];
    return state ?? (npc ? { position: npc.position, facing: npc.facing ?? "south", moving: false } : undefined);
  };
  function operation(sceneId: string, id: string, run: (schedule: (fn: () => void, ms: number) => void, finish: () => void) => void): Operation {
    const key = npcMotionKey(sceneId, id);
    operations.get(key)?.();
    if (disposed) return { done: Promise.resolve(), cancel: () => {} };
    let resolve!: () => void, settled = false, off = () => {};
    const done = new Promise<void>((r) => { resolve = r; });
    const finish = () => {
      if (settled) return;
      settled = true; off();
      if (operations.get(key) === finish) operations.delete(key);
      const current = actor(sceneId, id);
      if (current) useNpcMotionStore.getState().setActor(sceneId, id, { ...current, moving: false, animation: undefined });
      resolve();
    };
    operations.set(key, finish);
    const schedule = (fn: () => void, ms: number) => { off = clock.setTimeout(() => { if (!settled) fn(); }, ms); };
    run(schedule, finish);
    return { done, cancel: finish };
  }
  const reset = () => {
    for (const cancel of [...operations.values()]) cancel();
    useNpcMotionStore.getState().reset();
  };
  return {
    walk(sceneId, id, target, from, speed, arrivalFacing) {
      return operation(sceneId, id, (schedule, close) => {
        const scene = getScene(sceneId), initial = actor(sceneId, id);
        if (!scene || !initial) return close();
        const finish = () => {
          const current = actor(sceneId, id);
          if (arrivalFacing && current) useNpcMotionStore.getState().setActor(sceneId, id, { ...current, facing: arrivalFacing });
          close();
        };
        const npc = scene.npcs!.find((npc) => npc.id === id)!;
        const start = from ?? initial.position;
        const path = throughTo(planNpcPath(toRuntimeScene(scene), { ...getConditionContext(), sceneId }, start, target, 0, npc.navigationGround ?? scene.ground, npc.navigationPadding), start, target);
        const points = [start, ...path];
        const lengths = path.map((point, i) => Math.hypot(point[0] - points[i]![0], point[2] - points[i]![2]));
        const total = lengths.reduce((a, b) => a + b, 0);
        const velocity = speed ?? npc.moveSpeed ?? 4;
        if (!Number.isFinite(velocity) || velocity <= 0 || !path.length) return finish();
        const started = clock.now();
        let facing = initial.facing;
        const tick = () => {
          let distance = Math.min(total, (clock.now() - started) * velocity / 1000);
          let index = 0;
          while (index < lengths.length - 1 && distance >= lengths[index]!) distance -= lengths[index++]!;
          const a = points[index]!, b = points[index + 1]!;
          const t = lengths[index]! > 0 ? Math.min(1, distance / lengths[index]!) : 1;
          facing = direction(a, b, facing);
          const position: GameVec3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
          const moving = clock.now() - started + 1e-6 < total / velocity * 1000;
          useNpcMotionStore.getState().setActor(sceneId, id, { position, facing, moving });
          if (getSceneState().sceneId === sceneId) getSceneState().setNpcPosition(id, position);
          if (!moving) finish();
          else schedule(tick, Math.max(0.001, Math.min(40, total / velocity * 1000 - (clock.now() - started))));
        };
        tick();
      });
    },
    animate(sceneId, id, name, durationMs) {
      return operation(sceneId, id, (schedule, finish) => {
        const current = actor(sceneId, id);
        if (!current) return finish();
        useNpcMotionStore.getState().setActor(sceneId, id, { ...current, moving: false, animation: { name, seq: ++seq } });
        schedule(finish, Math.max(0, Number.isFinite(durationMs) ? durationMs : 0));
      });
    },
    reset,
    release(sceneId, id) {
      operations.get(npcMotionKey(sceneId, id))?.();
      useNpcMotionStore.getState().removeActor(sceneId, id);
    },
    dispose() { disposed = true; reset(); },
  };
}
