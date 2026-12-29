import {
  getGameRuntime,
  type ClockPort,
  type ConditionContext,
  type GameVec3,
  type NpcFacing,
  type PlayerLight,
  type SceneLight,
  type SceneLighting,
} from "@pointclick-engine/engine-core";
import { scoped,
  applyLightProfile,
  facingToDirection,
  flickerFactor,
  selectActiveLights,
  systemClock,
} from "@pointclick-engine/engine-core/advanced";

import { selectLightsForQuality, type LightingQuality } from "./backgroundLights";

/** How long the flashlight takes to turn to a new direction (~95% of the turn). */
export const TURN_DURATION_MS = 150;

/** Direction of the sprite by its clip: at rest it keeps the last one. */
export function facingFromAction(action: NpcFacing | "idle", last: NpcFacing): NpcFacing {
  return action === "idle" ? last : action;
}

/** Angle on the plane of the floor (radians, 0 = +z, π/2 = +x) of a world direction. */
export function directionAngle(direction: GameVec3): number {
  return Math.atan2(direction[0], direction[2]);
}

/** Turns `current` towards `target` the short way, with exponential smoothing: after `TURN_DURATION_MS` it has done 95% of the turn. Pure. */
export function turnToward(current: number, target: number, dtMs: number, durationMs = TURN_DURATION_MS): number {
  let delta = (target - current) % (2 * Math.PI);
  if (delta > Math.PI) delta -= 2 * Math.PI;
  if (delta < -Math.PI) delta += 2 * Math.PI;
  // From one side to the other (east <-> west) the turn goes past the front, facing the camera, and not past the back: the way does not cross the
  // north (±pi). Upwards the turn is the short one, along the arc.
  const half = Math.PI / 2 + 1e-3;
  if (Math.abs(current) <= half && Math.abs(target) <= half) delta = target - current;
  const k = durationMs > 0 ? 1 - Math.exp((-3 * Math.max(0, dtMs)) / durationMs) : 1;
  return current + delta * k;
}

/**
 * The player's light as a light of the scene: at `body` (the middle of the body) + `offset`, pointing with the angle `angle` on the plane of the
 * floor, and with the intensity of the flicker at `timeMs`.
 */
export function playerLightToSceneLight(
  light: PlayerLight,
  body: GameVec3,
  angle: number,
  timeMs: number,
): SceneLight {
  const { offset = [0, 0, 0], flicker, from: _from, fill: _fill, pitch = 0, foreshorten = 1, flare: _flare, ...rest } = light;
  // The tilt towards the floor only facing the camera: from behind, or sideways, it would hide the heading.
  const down = pitch * Math.max(0, Math.cos(angle));
  return {
    ...rest,
    position: [body[0] + offset[0], body[1] + offset[1], body[2] + offset[2]],
    direction: [Math.cos(down) * Math.sin(angle), -Math.sin(down), foreshorten * Math.cos(down) * Math.cos(angle)],
    intensity: light.intensity * flickerFactor(flicker, timeMs),
  };
}

/** Starting angle of the flashlight: facing south (towards the camera), like the sprite at rest. */
export const INITIAL_PLAYER_LIGHT_ANGLE = directionAngle(facingToDirection("south"));

/**
 * Bounce tied to the hand, with an optional offset that turns with the flashlight. `scale` is that of the character at its depth
 * (`radiusDepthFactor`): the offset is written for the near row and shrinks with the player as they move away. The radius is not scaled here: the
 * projection of the background does it, as for any light.
 */
export function playerFillToSceneLight(light: PlayerLight, body: GameVec3, pose: HeldItemPose | null, angle: number, scale = 1): SceneLight | null {
  if (!light.fill) return null;
  const origin = pose?.hand ?? body;
  const [right, up, forward] = (light.fill.offset ?? [0, 0, 0]).map((v) => v * scale);
  return {
    id: `${light.id}:fill`, kind: "point", color: light.fill.color,
    intensity: light.intensity > 0 ? light.fill.intensity * Math.min(1, light.intensity) : 0,
    radius: light.fill.radius,
    position: [origin[0] + right * Math.cos(angle) + forward * Math.sin(angle), origin[1] + up,
      origin[2] - right * Math.sin(angle) + forward * Math.cos(angle)],
  };
}

// The player's light of this frame (the player's runtime works it out, and the background and the tints read it). Only one per viewport; `null` if it
// is off or there is none. `fill`, its warm bounce (`PlayerLight.fill`), if it has one and it is on. `all`, both together, in an array that is stable
// while they do not change (the cache of `lightsForFrame` compares by identity).
const active = scoped(() => ({ light: null as SceneLight | null, fill: null as SceneLight | null, all: [] as readonly SceneLight[] }));

export function setActivePlayerLight(light: SceneLight | null, fill: SceneLight | null = null): void {
  const now = active.get();
  if (light === now.light && fill === now.fill) return;
  active.set({ light, fill, all: [...(light ? [light] : []), ...(fill ? [fill] : [])] });
}

export function getActivePlayerLight(): SceneLight | null {
  return active.get().light;
}

/** The player's light and its bounce, in that order (an empty list if it is off). */
export function getActivePlayerLights(): readonly SceneLight[] {
  return active.get().all;
}

// Where the player holds the object on this frame (`HeldItem`): the hand and the tip, in the world. `null` without an object in the hand.
export interface HeldItemPose {
  hand: GameVec3;
  tip: GameVec3;
  /** Which way the player with the object is looking. */
  facing?: NpcFacing;
}
/**
 * Whether the player's body covers the light in their own hand: only when the object goes behind it (looking away). Sideways or from the front it is
 * painted before the body, and covering it clipped its halo with the silhouette.
 */
export function bodyHidesHeldLight(pose: HeldItemPose | null): boolean {
  return pose?.facing === "north";
}
// The angle the player's light points at on this frame (rad; 0 = towards the camera): the flare uses it.
const playerLightAngle = scoped(() => INITIAL_PLAYER_LIGHT_ANGLE);
export function setPlayerLightAngle(angle: number): void {
  playerLightAngle.set(angle);
}
export function getPlayerLightAngle(): number {
  return playerLightAngle.get();
}
/**
 * How much of the light the player carries reaches their own sprite: all of it from the front and sideways, and none when it points away, as the beam
 * is behind their back and their arm.
 */
export function ownLightFactor(angle: number): number {
  const t = Math.min(1, Math.max(0, (Math.cos(angle) + 0.9) / 0.7));
  return t * t * (3 - 2 * t);
}
const heldItemPose = scoped<HeldItemPose | null>(() => null);
export function setHeldItemPose(pose: HeldItemPose | null): void {
  heldItemPose.set(pose);
}
export function getHeldItemPose(): HeldItemPose | null {
  return heldItemPose.get();
}

/**
 * The lights that count for the background and the tints: the player's first (if it is on), then those the living planes emit (`emitted`, already in
 * the world; see `sceneEmittedLights`) and then those of the scene that are on, cut to the quality level and with their profile applied at `timeMs`
 * (`applyLightProfile`; a light without a profile comes out as it is). Pure.
 */
export function collectLights(
  lighting: SceneLighting,
  ctx: ConditionContext,
  quality: LightingQuality,
  /** The player's, or the player's and its bounce (`getActivePlayerLights`). */
  playerLight: SceneLight | null | readonly SceneLight[],
  timeMs = 0,
  emitted: readonly SceneLight[] = [],
): SceneLight[] {
  const scene = selectActiveLights(lighting.lights, ctx);
  const player = playerLight === null ? [] : Array.isArray(playerLight) ? playerLight : [playerLight as SceneLight];
  const all = [...player, ...emitted, ...scene];
  return selectLightsForQuality(all, quality).map((light) => applyLightProfile(light, timeMs));
}

/** Clock of the light profiles: that of the runtime (`GameRuntime.getClock()`), or `systemClock` without a runtime. */
export function lightingClock(): ClockPort {
  return getGameRuntime()?.getClock() ?? systemClock;
}
