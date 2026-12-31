import { Matrix4 } from "three";
import type { GameVec3 } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA } from "@pointclick-engine/engine-core/advanced";

const { position: [CX, CY, CZ], tilt } = DEFAULT_SCENE_CAMERA, COS = Math.cos(tilt), SIN = Math.sin(tilt);
/** The feet are drawn a little over the floor (`sceneAuthoring`). */
const FEET = 0.2;

/** Where a drawing of the background would be if it stood in the room. */
export interface StandingPlace { /** From the unit square of its mesh to the world. */ matrix: Matrix4; feet: GameVec3 }

/**
 * A drawing is painted flat, on the plane of the background, but light has to find it standing on its spot: upright, with its foot at `baseZ`. Without `baseZ`, on the floor under its bottom edge.
 * `rect` is that of the drawing in the background, which measures `width` × `height` in the world. `centreX`: the middle of the background, that of its floor. Pure.
 */
export function standingPlace(rect: readonly [number, number, number, number], width: number, height: number, groundY: number, baseZ?: number, flip = false, centreX = CX, target: StandingPlace = { matrix: new Matrix4(), feet: [0, 0, 0] }): StandingPlace {
  const [x, y, w, h] = rect, viewY = (at: number) => (0.5 - at) * height, z = baseZ ?? CZ + (viewY(y + h) - (groundY + FEET - CY) * COS) / SIN, worldY = (at: number) => CY + (viewY(at) - (z - CZ) * SIN) / COS, across = (x + w / 2 - 0.5) * width + centreX;
  target.matrix.makeScale((flip ? -w : w) * width, (h * height) / COS, 1).setPosition(across, worldY(y + h / 2), z);
  target.feet = [across, worldY(y + h), z];
  return target;
}
