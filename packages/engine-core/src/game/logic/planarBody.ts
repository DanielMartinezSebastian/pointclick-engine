/**
 * Un cuerpo que anda por un suelo y choca con cajas, sin motor de física: lo que necesita una aventura de fondos pintados.
 * El giro de las cajas es solo en vertical, como el de los muros. Todo puro salvo `stepPlanarBody`, que mueve el cuerpo.
 */
export type PlanarPoint = { x: number; y: number; z: number };

/** Una caja sólida: centro, medias medidas y giro vertical (el eje x local va hacia (cos r, -sin r) en x, z). */
export type PlanarSolid = PlanarPoint & { halfX: number; halfY: number; halfZ: number; rotationY: number };

export type PlanarBody = {
  position: PlanarPoint;
  velocity: PlanarPoint;
  /** Medias medidas de su caja y altura del centro de esta respecto a `position`. */
  halfX: number;
  halfY: number;
  halfZ: number;
  offsetY: number;
};

export type PlanarStep = {
  /** Segundos. */
  dt: number;
  /** Altura de `position` cuando descansa en el suelo, en ese punto. `y` es la que tiene ahora: donde hay dos pisos, dice en cuál está. */
  restY: (x: number, z: number, y: number) => number;
  gravity?: number;
  damping?: number;
};

/** Lo que sale de una caja por el camino más corto. */
export type PlanarOverlap = { nx: number; nz: number; depth: number };

/** Rozar no es chocar. */
const SKIN = 1e-4;
/** Una caja que solo asoma esto por encima de los pies no frena. */
const STEP_HEIGHT = 0.1;
/** Bajando una cuesta, los pies no se despegan si el suelo queda a menos de esto. */
const STICK = 0.6;
/** A esto del suelo ya lo pisa: la posición que se guarda va redondeada. */
const FOOTING = 0.05;
/** Lo más que avanza de una vez: más, y podría atravesar un muro fino. */
const MAX_ADVANCE = 0.1;

/** Cuánto se solapan en planta, y hacia dónde sale el cuerpo; `null` si no se tocan o no están a la misma altura. */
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
 * Un paso: cae hasta el suelo, avanza y resbala por lo que le corta el paso. A quien ya está dentro de una caja (un guion
 * lo ha puesto ahí, o se ha cerrado una puerta) no se le expulsa: puede salir, no entrar más.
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
      // Dos pasadas bastan para una esquina; si aún así no cabe (una cuña), se queda donde estaba.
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
