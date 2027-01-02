import type { Branch } from "../narrative/actions";
import type { Condition } from "../narrative/conditions";
import type { PlaneMask } from "./planes";
import type { GameVec3, GameVec2 } from "./vectors";

// Scene geometry
export interface GameSceneGround {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
  /**
   * Walkable area true to the drawing, optional: a polygon in (x, z) of the world, inside the rectangle, with optional holes. The player's feet do
   * not leave it: `findPath` respects it and the renderer makes its edges solid. Without it, the whole rectangle.
   */
  walkable?: GameSceneWalkable;
  /** Parts of the floor with something of their own: closed at times, with a script when trodden, or higher. */
  areas?: GroundArea[];
  /**
   * The player's units per second in x and in z. `[7, 21]` by default: with the fixed, tilted camera the background looks squashed, and there is more
   * to walk in z. With a camera of your own, the natural thing is the same in both.
   */
  walkSpeed?: GameVec2;
  /** The same, when they run: with Shift held, or to where the floor is clicked twice. Without it, nobody runs. */
  runSpeed?: GameVec2;
  /**
   * They get going and stop little by little, in so many seconds from still to walking and back (running takes longer, as it is faster), and slow down in time to stop where
   * they were sent. Whoever is made of a model leans as they do. Without it, they go at full speed from the first step.
   */
  momentum?: { start: number; stop: number };
}

/** An area of the floor (ADR-0025). Each property is independent; areas can overlap. */
export interface GroundArea {
  id: string;
  /** Outline in (x, z) of the world. */
  outline: GameVec2[];
  /** It only exists while this holds. */
  when?: Condition;
  /** It cannot be trodden: routes go around it, and whoever walks with the keyboard stops at its edge. */
  blocked?: boolean;
  /** How much it rises (or sinks) from `ground.y`: a platform, a pit or a slope. If they overlap, the last one wins. */
  height?: number | GroundSlope;
  /**
   * A bridge: it is another storey, and one can still go underneath. It is climbed wherever its edge is level with the floor (a ramp, a platform) or
   * with another bridge.
   */
  bridge?: boolean;
  /** The bridge (its `id`) where this area is: a trap or a fence up there does not count for whoever goes underneath. */
  on?: string;
  /** Script on walking in. It cuts whatever was being done; appearing inside does not count. */
  onEnter?: Branch[];
}

/** A slope or a staircase: it rises from `heights[0]` at `from` to `heights[1]` at `to`. */
export interface GroundSlope {
  from: GameVec2;
  to: GameVec2;
  heights: [number, number];
}

/** Options of `ScenePlane.castShadow` (ADR-0017). */
export interface ScenePlaneShadow {
  lights?: string[];
  softness?: number;
  strength?: number;
  /**
   * Silhouette of the shadow (>= 3 points in [0, 1], coordinates of the frame): it replaces the alpha of the image or the mask of the plane. For
   * pieces whose image has more than what blocks the light (a painted frame with the door leaf and a bit of wall).
   */
  silhouette?: PlaneMask;
}

/** Walkable polygon in (x, z) of the world: outline and holes (furniture, loose rocks). */
export interface GameSceneWalkable {
  outline: GameVec2[];
  holes?: GameVec2[][];
  /**
   * How far from the edge the player stays when walking with the keyboard or the joystick, in x and in z. By default, half their width
   * (`WALKABLE_CLEARANCE`). Lower it if the drawn floor already allows for it or has narrow passages.
   */
  clearance?: GameVec2;
}

/**
 * An opening (door/window) in a wall.
 * Position and halfSize are relative to the wall's local coordinate space
 * (wall center = origin, axes aligned with wall before rotation).
 */
export interface GameSceneWallOpening {
  /** Unique identifier for this opening. */
  id: string;
  /** Center of the opening relative to the wall's local center. */
  position: GameVec3;
  /** Half-dimensions of the opening (width/2, height/2, depth/2). */
  halfSize: GameVec3;
}

export interface GameSceneWall {
  position: GameVec3;
  halfSize: GameVec3;
  rotationY: number;

  /**
   * The wall only exists (for physics and routes) while it holds; without `when`, always. For gaps that open with the state: the door of the room,
   * closed until it is repaired (`activeWalls`).
   */
  when?: Condition;

  /**
   * Array of openings (doors/windows) in this wall.
   * Empty array or undefined = solid wall (backward compatible).
   */
  openings?: GameSceneWallOpening[];

  /**
   * URL to the wall's texture image.
   * Should point to /public/assets/wall-textures/* or similar.
   * Undefined = no texture (backward compatible).
   */
  textureUrl?: string;

  /**
   * World-space offset applied to the texture plane position.
   * Used for fine-grained alignment with the background image.
   * Defaults to [0, 0, 0].
   */
  texturePosition?: GameVec3;
}
