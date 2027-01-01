import type { Condition } from "../narrative/conditions";
import type { HexColor } from "./light";
import type { GameVec2, GameVec3 } from "./vectors";

/** Plain volumes, to lay out a scene before its models are made, and for its floor and its walls. A `ramp` and some `stairs` rise towards the back (-z). */
export type SceneShape = "box" | "cylinder" | "ramp" | "stairs";

/** Something with volume in a scene: a GLB, or a plain shape. Its origin is the middle of its foot. */
export interface SceneModel {
  id: string;
  /** Address of a GLB. Without it, `shape`. */
  src?: string;
  /** `box` by default. */
  shape?: SceneShape;
  /** What it measures before `scale`: width, height and depth. Of a GLB, what it came with: the one who places it writes it down, so that its box is known without opening it. `[1, 1, 1]` by default. */
  size?: GameVec3;
  /** Only for shapes. */
  color?: HexColor;
  /** The middle of its foot, in the world. The feet of whoever walks are at `ground.y + 0.2`. */
  position: GameVec3;
  /** Degrees around x, y and z. */
  rotation?: GameVec3;
  scale?: number | GameVec3;
  /** Nobody walks through it: `true`, what it takes of the floor; or its own outline in (x, z), as the model came, before it is turned or scaled. */
  solid?: boolean | GameVec2[];
  /** One can walk on top: a box is a platform; a ramp and some stairs, the way up. It goes before `solid`. */
  climb?: boolean;
  /** Both by default, if the viewport has `shadows`. */
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** Name of the animation of the GLB that it plays all the time. */
  animation?: string;
  /** It is only there while it holds. */
  when?: Condition;
}
