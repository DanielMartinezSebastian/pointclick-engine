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
  // De un lado al otro (este <-> oeste) el giro pasa por delante, de cara a la cámara, y no por
  // detrás: el camino no cruza el norte (±pi). Hacia arriba el giro es el corto, por el arco.
  const half = Math.PI / 2 + 1e-3;
  if (Math.abs(current) <= half && Math.abs(target) <= half) delta = target - current;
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
  const { offset = [0, 0, 0], flicker, from: _from, fill: _fill, pitch = 0, foreshorten = 1, flare: _flare, ...rest } = light;
  // La inclinación hacia el suelo solo de frente a la cámara: de espaldas, o de lado, taparía el rumbo.
  const down = pitch * Math.max(0, Math.cos(angle));
  return {
    ...rest,
    position: [body[0] + offset[0], body[1] + offset[1], body[2] + offset[2]],
    direction: [Math.cos(down) * Math.sin(angle), -Math.sin(down), foreshorten * Math.cos(down) * Math.cos(angle)],
    intensity: light.intensity * flickerFactor(flicker, timeMs),
  };
}

/** Angulo inicial de la linterna: mirando al sur (hacia la camara), como el sprite en reposo. */
export const INITIAL_PLAYER_LIGHT_ANGLE = directionAngle(facingToDirection("south"));

/**
 * Rebote ligado a la mano, con un offset opcional que gira junto con la linterna. `scale` es la del personaje en su
 * profundidad (`radiusDepthFactor`): el offset se escribe para la fila cercana y encoge con David al alejarse. El
 * radio no se escala aquí: lo hace la proyección del fondo, como el de cualquier luz.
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

// La luz del jugador de este frame (la calcula el runtime del jugador y la leen el fondo y los
// tintes). Una sola por viewport; `null` si esta apagada o no hay.
// `fill`, su rebote cálido (`PlayerLight.fill`, 20.21), si lo tiene y está encendida. `all`, las dos juntas, en un array estable mientras no
// cambien (la caché de `lightsForFrame` compara por identidad).
const active = scoped(() => ({ light: null as SceneLight | null, fill: null as SceneLight | null, all: [] as readonly SceneLight[] }));

export function setActivePlayerLight(light: SceneLight | null, fill: SceneLight | null = null): void {
  const now = active.get();
  if (light === now.light && fill === now.fill) return;
  active.set({ light, fill, all: [...(light ? [light] : []), ...(fill ? [fill] : [])] });
}

export function getActivePlayerLight(): SceneLight | null {
  return active.get().light;
}

/** La luz del jugador y su rebote, en ese orden (lista vacía si está apagada). */
export function getActivePlayerLights(): readonly SceneLight[] {
  return active.get().all;
}

// Donde el jugador lleva el objeto en la mano este frame (`HeldItem`, 20.21): la mano y la punta,
// en el mundo. `null` sin objeto en la mano.
export interface HeldItemPose {
  hand: GameVec3;
  tip: GameVec3;
  /** Hacia dónde mira el jugador con el objeto. */
  facing?: NpcFacing;
}
/**
 * Si el cuerpo del jugador tapa su propia luz en la mano: solo cuando el objeto va detrás de él (mirando al
 * fondo). De lado o de frente se pinta delante del cuerpo, y taparla recortaba su halo con la silueta.
 */
export function bodyHidesHeldLight(pose: HeldItemPose | null): boolean {
  return pose?.facing === "north";
}
// El ángulo con que apunta la luz del jugador este frame (rad; 0 = hacia la cámara): lo usa el destello.
const playerLightAngle = scoped(() => INITIAL_PLAYER_LIGHT_ANGLE);
export function setPlayerLightAngle(angle: number): void {
  playerLightAngle.set(angle);
}
export function getPlayerLightAngle(): number {
  return playerLightAngle.get();
}
/**
 * Cuánto de la luz que lleva el jugador llega a su propio sprite: entera de frente y de lado, y
 * ninguna cuando apunta hacia el fondo, donde el foco queda tras su espalda y su brazo.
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
 * Las luces que cuentan para el fondo y los tintes: la del jugador primero (si esta encendida),
 * luego las que emiten los planos vivos (`emitted`, ya en mundo; ver `sceneEmittedLights`) y luego
 * las de la escena encendidas, recortadas al nivel de calidad y con su perfil aplicado en `timeMs`
 * (`applyLightProfile`; una luz sin perfil sale tal cual). Pura.
 */
export function collectLights(
  lighting: SceneLighting,
  ctx: ConditionContext,
  quality: LightingQuality,
  /** La del jugador, o la del jugador y su rebote (`getActivePlayerLights`). */
  playerLight: SceneLight | null | readonly SceneLight[],
  timeMs = 0,
  emitted: readonly SceneLight[] = [],
): SceneLight[] {
  const scene = selectActiveLights(lighting.lights, ctx);
  const player = playerLight === null ? [] : Array.isArray(playerLight) ? playerLight : [playerLight as SceneLight];
  const all = [...player, ...emitted, ...scene];
  return selectLightsForQuality(all, quality).map((light) => applyLightProfile(light, timeMs));
}

/** Reloj de los perfiles de luz: el del runtime (`GameRuntime.getClock()`), o `systemClock` sin runtime. */
export function lightingClock(): ClockPort {
  return getGameRuntime()?.getClock() ?? systemClock;
}
