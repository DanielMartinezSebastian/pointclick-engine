import type { GameVec3, NpcFacing } from "@pointclick-engine/engine-core";

/** Paso de un NPC; limita las pausas largas y conserva la orientación en reposo. */
export function stepNpcMotion(
  position: GameVec3, target: GameVec3, delta: number, speed: number,
  stopAt: number, facing: NpcFacing,
): { position: GameVec3; moving: boolean; facing: NpcFacing; arrived: boolean } {
  const dx = target[0] - position[0], dz = target[2] - position[2];
  const distance = Math.hypot(dx, dz);
  const step = Math.min(Math.max(0, distance - stopAt), Math.max(0, speed) * Math.max(0, Math.min(delta, 0.1)));
  const moving = step > 0;
  return {
    position: moving ? [position[0] + dx / distance * step, position[1] + (target[1] - position[1]) / distance * step, position[2] + dz / distance * step] : position,
    moving,
    facing: moving ? (Math.abs(dx) >= Math.abs(dz) ? (dx < 0 ? "west" : "east") : dz < 0 ? "north" : "south") : facing,
    arrived: distance - step <= stopAt + 1e-8,
  };
}
