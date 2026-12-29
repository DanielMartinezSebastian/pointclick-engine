/**
 * A body that walks on a floor and bumps into boxes, without a physics engine: what an adventure with painted backgrounds needs. Boxes only turn
 * around the vertical, like walls. All pure except `stepPlanarBody`, which moves the body.
 */
export type PlanarPoint = { x: number; y: number; z: number };

/** A solid box: centre, half sizes and vertical turn (the local x axis goes to (cos r, -sin r) in x, z). */
export type PlanarSolid = PlanarPoint & { halfX: number; halfY: number; halfZ: number; rotationY: number };

export type PlanarBody = {
  position: PlanarPoint;
  velocity: PlanarPoint;
  /** Half sizes of its box, and height of its centre relative to `position`. */
  halfX: number;
  halfY: number;
  halfZ: number;
  offsetY: number;
};

export type PlanarStep = {
  /** Segundos. */
  dt: number;
  /**
   * Height of `position` when it rests on the floor, at that point. `y` is the one it has now: where there are two storeys, it says which one it is
   * on.
   */
  restY: (x: number, z: number, y: number) => number;
  gravity?: number;
  damping?: number;
};

/** The way out of a box that is shortest. */
export type PlanarOverlap = { nx: number; nz: number; depth: number };

/** Brushing is not bumping. */
const SKIN = 1e-4;
/** A box that only sticks out this much above the feet does not stop them. */
const STEP_HEIGHT = 0.1;
/** Going down a slope, the feet do not leave the floor if it is closer than this. */
const STICK = 0.6;
/** This close to the floor, it is on it: the position that is stored is rounded. */
const FOOTING = 0.05;
/** The furthest it goes at once: more, and it could go through a thin wall. */
const MAX_ADVANCE = 0.1;

/** How much they overlap on the plan, and which way the body gets out; `null` if they do not touch or are not at the same height. */
export function planarOverlap(body: PlanarBody, solid: PlanarSolid): PlanarOverlap | null {
  const centerY = body.position.y + body.offsetY;
  if (centerY - body.halfY + STEP_HEIGHT >= solid.y + solid.halfY || centerY + body.halfY <= solid.y - solid.halfY) return null;
  const dx = body.position.x - solid.x, dz = body.position.z - solid.z;
  const cos = Math.cos(solid.rotationY), sin = Math.sin(solid.rotationY);
  let best: PlanarOverlap | null = null;
  for (const [ax, az] of [[1, 0], [0, 1], [cos, -sin], [sin, cos]] as const) {
    const reach = body.halfX * Math.abs(ax) + body.halfZ * Math.abs(az)
      + solid.halfX * Math.abs(ax * cos - az * sin) + solid.halfZ * Math.abs(ax * sin + az * cos);
    const along = dx * ax + dz * az, depth = reach - Math.abs(along);
    if (depth <= SKIN) return null;
    const side = along < 0 ? -1 : 1;
    if (!best || depth < best.depth - 1e-9) best = { nx: ax * side, nz: az * side, depth };
  }
  return best;
}

/**
 * One step: it falls to the floor, moves on and slides along whatever is in the way. Someone already inside a box (a script put them there, or a door
 * has closed) is not thrown out: they can leave, not go further in.
 */
export function stepPlanarBody(body: PlanarBody, solids: readonly PlanarSolid[], { dt, restY, gravity = 0, damping = 0 }: PlanarStep): void {
  const { position, velocity } = body, brake = 1 / (1 + dt * damping);
  velocity.x *= brake;
  velocity.z *= brake;
  velocity.y = (velocity.y - gravity * dt) * brake;

  const grounded = position.y <= restY(position.x, position.z, position.y) + FOOTING;
  let moveX = velocity.x * dt, moveZ = velocity.z * dt;
  if (moveX !== 0 || moveZ !== 0) {
    const free: PlanarSolid[] = [];
    for (const solid of solids) {
      const inside = planarOverlap(body, solid);
      if (!inside) { free.push(solid); continue; }
      const into = moveX * inside.nx + moveZ * inside.nz;
      if (into < 0) { moveX -= into * inside.nx; moveZ -= into * inside.nz; }
    }
    const parts = Math.max(1, Math.ceil(Math.hypot(moveX, moveZ) / MAX_ADVANCE));
    for (let part = 0; part < parts; part++) {
      const { x, z } = position;
      position.x += moveX / parts;
      position.z += moveZ / parts;
      // Two passes are enough for a corner; if it still does not fit (a wedge), it stays where it was.
      for (let pass = 0; pass < 3; pass++) for (const solid of free) {
        const hit = planarOverlap(body, solid);
        if (hit) { position.x += hit.nx * hit.depth; position.z += hit.nz * hit.depth; }
      }
      if (free.some((solid) => (planarOverlap(body, solid)?.depth ?? 0) > SKIN * 10)) { position.x = x; position.z = z; break; }
    }
  }

  position.y += velocity.y * dt;
  const rest = restY(position.x, position.z, position.y);
  if (position.y <= rest || (grounded && position.y - rest < STICK)) { position.y = rest; velocity.y = Math.max(0, velocity.y); }
}
