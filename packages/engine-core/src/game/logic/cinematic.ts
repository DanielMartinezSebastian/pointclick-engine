import type { GameVec2, GameVec3, SceneLight } from "../types";

// Cinemáticas (ADR-0022): un actor recorre una ruta y varios planos lo enseñan, cada uno con su escena. Todo se
// evalúa en absoluto a partir del tiempo en segundos: ir a t = 14 da lo mismo que reproducir desde 0, a cualquier
// tasa de fotogramas, y no hay estado que acumular. Puro: el renderer pinta lo que devuelve `evaluateCinematic`.

/** Un tramo de la ruta en el suelo (x, z): recto, o un arco de `fromAngle` a `toAngle` (radianes; 0 = +x, π/2 = +z). */
export type CinematicSegment =
  | { kind: "line"; from: GameVec2; to: GameVec2 }
  | { kind: "arc"; center: GameVec2; radius: number; fromAngle: number; toAngle: number };

/** El recorrido del actor a velocidad constante desde `start` segundos; al acabar se queda quieto en el final. */
export interface CinematicRoute {
  segments: CinematicSegment[];
  /** > 0, unidades por segundo. */
  speed: number;
  /** Segundo en que arranca (antes, quieto en el inicio). Por defecto 0. */
  start?: number;
  /** Altura del actor sobre el suelo del mundo de la cinemática. Por defecto 0. */
  y?: number;
}

/**
 * Cómo se lleva el mundo de la cinemática a la escena de un plano: `escena = anchor + scale · Ry(yaw) · (p − origin)`
 * (Ry como Three: x' = x cos + z sin, z' = −x sin + z cos). Así una misma ruta se ve desde planos distintos.
 */
export interface CinematicShotSpace {
  scale: number;
  yaw: number;
  origin: GameVec3;
  anchor: GameVec3;
}

/** Un plano: de `start` a `end` segundos se ve la escena `sceneId`. */
export interface CinematicShot {
  id: string;
  sceneId: string;
  start: number;
  end: number;
  space: CinematicShotSpace;
}

/**
 * Una luz que viaja con el actor: `offset` en sus ejes (adelante, arriba, a la derecha) y `aim` (opcional, solo
 * `spot`) la dirección en esos ejes. Sus distancias (`radius`, `halo.radius`) van en unidades del mundo de la
 * cinemática y se escalan con el plano.
 */
export interface CinematicActorLight extends Omit<SceneLight, "position" | "direction"> {
  offset: GameVec3;
  aim?: GameVec3;
}

export interface CinematicSequence {
  id: string;
  /** > 0, segundos. */
  duration: number;
  route: CinematicRoute;
  /** Ordenados y sin huecos: cada instante cae en uno. */
  shots: CinematicShot[];
  lights?: CinematicActorLight[];
}

/** El actor en un instante, en la escena del plano. */
export interface CinematicActorPose {
  /** Pies del actor en la escena. */
  position: GameVec3;
  /** Hacia dónde mira, en el suelo de la escena (x, z), unitario. */
  heading: GameVec2;
  /** Una de ocho vistas: 0 de espaldas (hacia −z), 1 de espaldas a la derecha, 2 a la derecha… 4 de frente, 6 a la izquierda. */
  view: number;
  /** Distancia recorrida en la ruta (unidades del mundo de la cinemática). */
  distance: number;
  /** Si avanza en este instante. */
  moving: boolean;
}

export interface CinematicFrame {
  /** El tiempo evaluado, limitado a [0, duration]. */
  time: number;
  shot: CinematicShot;
  actor: CinematicActorPose;
  lights: SceneLight[];
}

/** Longitud de un tramo. Pura. */
export function segmentLength(segment: CinematicSegment): number {
  if (segment.kind === "line") return Math.hypot(segment.to[0] - segment.from[0], segment.to[1] - segment.from[1]);
  return Math.abs(segment.toAngle - segment.fromAngle) * segment.radius;
}

/** Longitud de la ruta. Pura. */
export function routeLength(route: Pick<CinematicRoute, "segments">): number {
  return route.segments.reduce((sum, s) => sum + segmentLength(s), 0);
}

/** Punto y dirección (unitaria) de la ruta a `distance` del inicio, limitada a [0, longitud]. Lanza sin tramos. Pura. */
export function sampleRoute(route: Pick<CinematicRoute, "segments">, distance: number): { point: GameVec2; tangent: GameVec2 } {
  if (!route.segments.length) throw new Error("La ruta necesita al menos un tramo");
  let remaining = Math.min(routeLength(route), Math.max(0, distance));
  for (let i = 0; i < route.segments.length; i++) {
    const segment = route.segments[i]!;
    const size = segmentLength(segment);
    if (remaining > size && i < route.segments.length - 1) {
      remaining -= size;
      continue;
    }
    const t = size > 0 ? Math.min(1, remaining / size) : 0;
    if (segment.kind === "line") {
      const [ax, az] = segment.from;
      const [bx, bz] = segment.to;
      return { point: [ax + (bx - ax) * t, az + (bz - az) * t], tangent: size > 0 ? [(bx - ax) / size, (bz - az) / size] : [1, 0] };
    }
    const angle = segment.fromAngle + (segment.toAngle - segment.fromAngle) * t;
    const turn = Math.sign(segment.toAngle - segment.fromAngle) || 1;
    return {
      point: [segment.center[0] + segment.radius * Math.cos(angle), segment.center[1] + segment.radius * Math.sin(angle)],
      tangent: [-Math.sin(angle) * turn, Math.cos(angle) * turn],
    };
  }
  throw new Error("inalcanzable");
}

/** Distancia recorrida en `time` segundos. Pura. */
export function routeDistanceAt(route: CinematicRoute, time: number): number {
  return Math.min(routeLength(route), Math.max(0, time - (route.start ?? 0)) * route.speed);
}

/** El plano de `time` (el primero que lo contiene; fuera de todos, el último que ya empezó o el primero). Pura. */
export function shotAt(shots: readonly CinematicShot[], time: number): CinematicShot {
  if (!shots.length) throw new Error("La cinemática necesita al menos un plano");
  const inside = shots.find((s) => time >= s.start && time < s.end);
  if (inside) return inside;
  const started = shots.filter((s) => time >= s.start);
  return started[started.length - 1] ?? shots[0]!;
}

/** Un punto del mundo de la cinemática en la escena del plano. Pura. */
export function toShotSpace(space: CinematicShotSpace, [x, y, z]: GameVec3): GameVec3 {
  const dx = x - space.origin[0], dz = z - space.origin[2], c = Math.cos(space.yaw), s = Math.sin(space.yaw);
  return [
    space.anchor[0] + space.scale * (dx * c + dz * s),
    space.anchor[1] + space.scale * (y - space.origin[1]),
    space.anchor[2] + space.scale * (-dx * s + dz * c),
  ];
}

/** Una dirección (sin escala ni traslación) en la escena del plano. Pura. */
export function directionToShotSpace(space: CinematicShotSpace, [x, y, z]: GameVec3): GameVec3 {
  const c = Math.cos(space.yaw), s = Math.sin(space.yaw);
  return [x * c + z * s, y, -x * s + z * c];
}

/** La vista de ocho de una dirección en el suelo de la escena (ver `CinematicActorPose.view`). Pura. */
export function viewIndex8(heading: GameVec2): number {
  const angle = Math.atan2(heading[0], -heading[1]);
  return ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
}

/** Las luces del actor en la escena, con el actor en `feet` mirando a `heading` (en el mundo de la cinemática). Pura. */
export function actorLights(lights: readonly CinematicActorLight[], feet: GameVec3, heading: GameVec2, space: CinematicShotSpace): SceneLight[] {
  const [fx, fz] = heading;
  // Ejes del actor en el mundo: adelante (fx, 0, fz), arriba (0, 1, 0), derecha (−fz, 0, fx) (Y arriba, como Three).
  const local = ([a, u, r]: GameVec3): GameVec3 => [a * fx - r * fz, u, a * fz + r * fx];
  return lights.map(({ offset, aim, ...light }) => {
    const [ox, oy, oz] = local(offset);
    const scene: SceneLight = {
      ...light,
      position: toShotSpace(space, [feet[0] + ox, feet[1] + oy, feet[2] + oz]),
      radius: light.radius * space.scale,
      ...(light.halo ? { halo: { ...light.halo, radius: light.halo.radius * space.scale } } : {}),
      ...(light.size ? { size: [light.size[0] * space.scale, light.size[1] * space.scale] as [number, number] } : {}),
    };
    if (light.kind === "spot") scene.direction = directionToShotSpace(space, local(aim ?? [1, 0, 0]));
    return scene;
  });
}

/** Todo lo que se ve en `time` segundos (limitado a [0, duration]). Determinista y sin estado. Pura. */
export function evaluateCinematic(sequence: CinematicSequence, time: number): CinematicFrame {
  const t = Math.min(sequence.duration, Math.max(0, Number.isFinite(time) ? time : 0));
  const shot = shotAt(sequence.shots, t);
  const distance = routeDistanceAt(sequence.route, t);
  const { point, tangent } = sampleRoute(sequence.route, distance);
  const feet: GameVec3 = [point[0], sequence.route.y ?? 0, point[1]];
  const sceneHeading = directionToShotSpace(shot.space, [tangent[0], 0, tangent[1]]);
  const start = sequence.route.start ?? 0;
  return {
    time: t,
    shot,
    actor: {
      position: toShotSpace(shot.space, feet),
      heading: [sceneHeading[0], sceneHeading[2]],
      view: viewIndex8([sceneHeading[0], sceneHeading[2]]),
      distance,
      moving: t >= start && distance < routeLength(sequence.route),
    },
    lights: actorLights(sequence.lights ?? [], feet, tangent, shot.space),
  };
}

