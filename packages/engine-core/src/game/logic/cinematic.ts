import type { GameVec2, GameVec3, SceneLight } from "../types";

// Cinematics (ADR-0022): an actor follows a route and several shots show it, each with its scene. Everything is worked out from the time in seconds:
// going to t = 14 is the same as playing from 0, at any frame rate, and there is no state to build up. Pure: the renderer paints what
// `evaluateCinematic` returns.

/** A stretch of the route on the floor (x, z): straight, or an arc from `fromAngle` to `toAngle` (radians; 0 = +x, π/2 = +z). */
export type CinematicSegment =
  | { kind: "line"; from: GameVec2; to: GameVec2 }
  | { kind: "arc"; center: GameVec2; radius: number; fromAngle: number; toAngle: number };

/** The actor's way at constant speed from `start` seconds; at the end it stands still there. */
export interface CinematicRoute {
  segments: CinematicSegment[];
  /** > 0, units per second. */
  speed: number;
  /** The second when it sets off (before, it stands at the beginning). 0 by default. */
  start?: number;
  /** Height of the actor above the floor of the cinematic's world. 0 by default. */
  y?: number;
}

/**
 * How the world of the cinematic goes into the scene of a shot: `scene = anchor + scale · Ry(yaw) · (p − origin)` (Ry as in Three: x' = x cos + z
 * sin, z' = −x sin + z cos). That is how the same route is seen from different shots.
 */
export interface CinematicShotSpace {
  scale: number;
  yaw: number;
  origin: GameVec3;
  anchor: GameVec3;
}

/** A shot: from `start` to `end` seconds the scene `sceneId` is seen. */
export interface CinematicShot {
  id: string;
  sceneId: string;
  start: number;
  end: number;
  space: CinematicShotSpace;
}

/**
 * A light that travels with the actor: `offset` along its axes (forward, up, to the right) and `aim` (optional, only `spot`), the direction along
 * them. Its distances (`radius`, `halo.radius`) are in units of the cinematic's world and scale with the shot.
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
  /** In order and without gaps: every instant falls in one. */
  shots: CinematicShot[];
  lights?: CinematicActorLight[];
}

/** The actor at an instant, in the scene of the shot. */
export interface CinematicActorPose {
  /** The actor's feet in the scene. */
  position: GameVec3;
  /** Where it faces, on the floor of the scene (x, z), a unit vector. */
  heading: GameVec2;
  /** One of eight views: 0 from behind (towards −z), 1 from behind to the right, 2 to the right… 4 from the front, 6 to the left. */
  view: number;
  /** Distance covered on the route (units of the cinematic's world). */
  distance: number;
  /** Whether it is moving at this instant. */
  moving: boolean;
}

export interface CinematicFrame {
  /** The time that was evaluated, limited to [0, duration]. */
  time: number;
  shot: CinematicShot;
  actor: CinematicActorPose;
  lights: SceneLight[];
}

/** Length of a stretch. Pure. */
export function segmentLength(segment: CinematicSegment): number {
  if (segment.kind === "line") return Math.hypot(segment.to[0] - segment.from[0], segment.to[1] - segment.from[1]);
  return Math.abs(segment.toAngle - segment.fromAngle) * segment.radius;
}

/** Length of the route. Pure. */
export function routeLength(route: Pick<CinematicRoute, "segments">): number {
  return route.segments.reduce((sum, s) => sum + segmentLength(s), 0);
}

/** Point and direction (a unit vector) of the route at `distance` from the start, limited to [0, length]. Throws without stretches. Pure. */
export function sampleRoute(route: Pick<CinematicRoute, "segments">, distance: number): { point: GameVec2; tangent: GameVec2 } {
  if (!route.segments.length) throw new Error("The route needs at least one stretch");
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

/** Distance covered in `time` seconds. Pure. */
export function routeDistanceAt(route: CinematicRoute, time: number): number {
  return Math.min(routeLength(route), Math.max(0, time - (route.start ?? 0)) * route.speed);
}

/** The shot at `time` (the first that contains it; outside all of them, the last one that started, or the first). Pure. */
export function shotAt(shots: readonly CinematicShot[], time: number): CinematicShot {
  if (!shots.length) throw new Error("The cinematic needs at least one shot");
  const inside = shots.find((s) => time >= s.start && time < s.end);
  if (inside) return inside;
  const started = shots.filter((s) => time >= s.start);
  return started[started.length - 1] ?? shots[0]!;
}

/** A point of the cinematic's world in the scene of the shot. Pure. */
export function toShotSpace(space: CinematicShotSpace, [x, y, z]: GameVec3): GameVec3 {
  const dx = x - space.origin[0], dz = z - space.origin[2], c = Math.cos(space.yaw), s = Math.sin(space.yaw);
  return [
    space.anchor[0] + space.scale * (dx * c + dz * s),
    space.anchor[1] + space.scale * (y - space.origin[1]),
    space.anchor[2] + space.scale * (-dx * s + dz * c),
  ];
}

/** A direction (without scale or translation) in the scene of the shot. Pure. */
export function directionToShotSpace(space: CinematicShotSpace, [x, y, z]: GameVec3): GameVec3 {
  const c = Math.cos(space.yaw), s = Math.sin(space.yaw);
  return [x * c + z * s, y, -x * s + z * c];
}

/** The view, out of eight, of a direction on the floor of the scene (see `CinematicActorPose.view`). Pure. */
export function viewIndex8(heading: GameVec2): number {
  const angle = Math.atan2(heading[0], -heading[1]);
  return ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
}

/** The actor's lights in the scene, with the actor at `feet` facing `heading` (in the cinematic's world). Pure. */
export function actorLights(lights: readonly CinematicActorLight[], feet: GameVec3, heading: GameVec2, space: CinematicShotSpace): SceneLight[] {
  const [fx, fz] = heading;
  // Axes of the actor in the world: forward (fx, 0, fz), up (0, 1, 0), right (−fz, 0, fx) (Y up, as in Three).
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

/** Everything that is seen at `time` seconds (limited to [0, duration]). Deterministic and stateless. Pure. */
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

