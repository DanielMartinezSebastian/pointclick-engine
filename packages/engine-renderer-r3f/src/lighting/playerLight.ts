import {
  applyLightProfile,
  facingToDirection,
  flickerFactor,
  getGameRuntime,
  selectActiveLights,
  systemClock,
  type ClockPort,
  type ConditionContext,
  type GameVec3,
  type NpcFacing,
  type PlayerLight,
  type SceneLight,
  type SceneLighting,
} from "@pointclick-engine/engine-core";

import { selectLightsForQuality, type LightingQuality } from "./backgroundLights";

/** Lo que tarda la linterna en girar hacia una nueva direccion (~95 % del giro). */
export const TURN_DURATION_MS = 150;

/** Direccion del sprite segun su clip: en reposo conserva la ultima. */
export function facingFromAction(action: NpcFacing | "idle", last: NpcFacing): NpcFacing {
  return action === "idle" ? last : action;
}

/** Angulo en el plano del suelo (radianes, 0 = +z, π/2 = +x) de una direccion de mundo. */
export function directionAngle(direction: GameVec3): number {
  return Math.atan2(direction[0], direction[2]);
}

/**
 * Gira `current` hacia `target` por el camino corto, con suavizado exponencial: tras
 * `TURN_DURATION_MS` ha recorrido el 95 % del giro. Pura.
 */
export function turnToward(current: number, target: number, dtMs: number, durationMs = TURN_DURATION_MS): number {
  let delta = (target - current) % (2 * Math.PI);
  if (delta > Math.PI) delta -= 2 * Math.PI;
  if (delta < -Math.PI) delta += 2 * Math.PI;
  const k = durationMs > 0 ? 1 - Math.exp((-3 * Math.max(0, dtMs)) / durationMs) : 1;
  return current + delta * k;
}

/**
 * La luz del jugador como luz de escena: en `body` (centro del cuerpo) + `offset`, apuntando con
 * el angulo `angle` en el plano del suelo, y con la intensidad del parpadeo en `timeMs`.
 */
export function playerLightToSceneLight(
  light: PlayerLight,
  body: GameVec3,
  angle: number,
  timeMs: number,
): SceneLight {
  const { offset = [0, 0, 0], flicker, ...rest } = light;
  return {
    ...rest,
    position: [body[0] + offset[0], body[1] + offset[1], body[2] + offset[2]],
    direction: [Math.sin(angle), 0, Math.cos(angle)],
    intensity: light.intensity * flickerFactor(flicker, timeMs),
  };
}

/** Angulo inicial de la linterna: mirando al sur (hacia la camara), como el sprite en reposo. */
export const INITIAL_PLAYER_LIGHT_ANGLE = directionAngle(facingToDirection("south"));

// La luz del jugador de este frame (la calcula el runtime del jugador y la leen el fondo y los
// tintes). Una sola por viewport; `null` si esta apagada o no hay.
let activePlayerLight: SceneLight | null = null;

export function setActivePlayerLight(light: SceneLight | null): void {
  activePlayerLight = light;
}

export function getActivePlayerLight(): SceneLight | null {
  return activePlayerLight;
}

/**
 * Las luces que cuentan para el fondo y los tintes: la del jugador primero (si esta encendida),
 * luego las que emiten los planos vivos (`emitted`, ya en mundo; ver `sceneEmittedLights`) y luego
 * las de la escena encendidas, recortadas al nivel de calidad y con su perfil aplicado en `timeMs`
 * (`applyLightProfile`; una luz sin perfil sale tal cual). Pura.
 */
export function collectLights(
  lighting: SceneLighting,
  ctx: ConditionContext,
  quality: LightingQuality,
  playerLight: SceneLight | null,
  timeMs = 0,
  emitted: readonly SceneLight[] = [],
): SceneLight[] {
  const scene = selectActiveLights(lighting.lights, ctx);
  const all = [...(playerLight ? [playerLight] : []), ...emitted, ...scene];
  return selectLightsForQuality(all, quality).map((light) => applyLightProfile(light, timeMs));
}

/** Reloj de los perfiles de luz: el del runtime (`GameRuntime.getClock()`), o `systemClock` sin runtime. */
export function lightingClock(): ClockPort {
  return getGameRuntime()?.getClock() ?? systemClock;
}
