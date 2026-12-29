import { type GameVec3, type SceneLight } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA, lightContribution } from "@pointclick-engine/engine-core/advanced";
import type { Quality } from "./model";
import { fixedSource } from "./scene";

export type DustEmitter = { id: string; lightId: string; center: GameVec3; halfSize: GameVec3; seed: number };
export type DustSeed = { position: GameVec3; phase: number; size: number };
export const DUST_CAPACITY = 420;
const lantern = fixedSource("lantern");
export const DUST_EMITTERS: DustEmitter[] = [{ id: "mine-lantern", lightId: "beacon", center: [lantern[0], lantern[1] - 3.05, lantern[2] - 0.1], halfSize: [1.4, 3, 1.3], seed: 5512 }];
export function dustCount(quality: Quality, amount: number, emitters = 1) {
  return Math.floor(({ low: 96, medium: 240, high: 420 }[quality]) * Math.max(0, Math.min(1, amount)) / Math.max(1, emitters));
}
export function dustSeeds(count: number, seed: number): DustSeed[] {
  let state = seed >>> 0;
  const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
  return Array.from({ length: count }, () => ({ position: [random(), random(), random()], phase: random(), size: random() }));
}
const fract = (n: number) => n - Math.floor(n);
const smooth = (n: number) => { const t = Math.max(0, Math.min(1, n)); return t * t * (3 - 2 * t); };
export function dustAt(seed: DustSeed, time: number, emitter: DustEmitter) {
  const phase = seed.phase * Math.PI * 2;
  const fall = fract(seed.position[1] - time * (0.012 + seed.phase * 0.008));
  const x = (seed.position[0] * 2 - 1) * 0.72 + Math.sin(time * 0.17 + phase) * 0.18 + Math.sin(time * 0.071 + phase * 1.37) * 0.08;
  const z = (seed.position[2] * 2 - 1) * 0.78 + Math.sin(time * 0.11 + phase * 1.7) * 0.18;
  return { position: [emitter.center[0] + x * emitter.halfSize[0], emitter.center[1] + (fall * 2 - 1) * emitter.halfSize[1], emitter.center[2] + z * emitter.halfSize[2]] as GameVec3,
    life: smooth(fall / 0.1) * smooth((1 - fall) / 0.1), diameter: 0.025 + seed.size * 0.05 };
}
export function advanceDust(time: number, dt: number, speed: number, enabled: boolean, reduced: boolean) {
  return enabled && !reduced ? time + Math.max(0, dt) * Math.max(0, speed) : time;
}
export function dustIllumination(point: GameVec3, lamp: SceneLight | null, torch: SceneLight | null) {
  return Math.min(1, (lamp ? lightContribution(lamp, point) : 0) + (torch ? lightContribution(torch, point) : 0));
}
/** Undoes the projection of the horizontal axis of the native spot (tilted camera, `DEFAULT_SCENE_CAMERA.tilt`). */
export function dustTorchAxis(x: number, y: number): GameVec3 {
  const z = y / Math.sin(DEFAULT_SCENE_CAMERA.tilt), length = Math.hypot(x, z);
  return length > 0 ? [x / length, 0, z / length] : [0, 0, 1];
}
export const DUST_MOTION_GLSL = `
vec4 dustMotion(vec3 seed,float phaseSeed,float time,vec3 origin,vec3 halfSize){
  float phase=phaseSeed*6.28318530718;
  float fall=fract(seed.y-time*(0.012+phaseSeed*0.008));
  float x=(seed.x*2.0-1.0)*0.72+sin(time*0.17+phase)*0.18+sin(time*0.071+phase*1.37)*0.08;
  float z=(seed.z*2.0-1.0)*0.78+sin(time*0.11+phase*1.7)*0.18;
  float life=smoothstep(0.0,0.1,fall)*smoothstep(0.0,0.1,1.0-fall);
  return vec4(origin+vec3(x,fall*2.0-1.0,z)*halfSize,life);
}
`;
