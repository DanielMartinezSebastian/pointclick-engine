import type { Condition } from "../narrative/conditions";

/** A frame of a scene sprite: its image and where it goes in the frame of the background (normalised). */
export interface SceneSpriteFrame {
  image: string;
  /** Its normals, a picture of the same size: with `receivesLight`, each light reaches the side that looks at it. */
  normal?: string;
  /** [x, y, width, height] normalised to the frame of the background, like `ScenePlane.rect`. */
  rect: [number, number, number, number];
}

/** Animation of a scene sprite. */
export interface SceneSpriteAnimation {
  frames: SceneSpriteFrame[];
  /** Frames per second. 12 by default. */
  fps?: number;
  /** Repeats at the end. false by default. */
  loop?: boolean;
  /** At the end (without `loop`) it goes on to this animation; without it, it stays on its last frame. */
  next?: string;
}

/**
 * Scene sprite: an animated object of the frame (a spinning globe, some sparks, a banknote on a counter). It starts with `animation`;
 * `act.animate(id, name)` changes it.
 */
export interface SceneSprite {
  id: string;
  animations: Record<string, SceneSpriteAnimation>;
  /** First animation. */
  animation: string;
  /** World z of its feet: it is painted in order with the characters (like `ScenePlane.baseZ`). Without it, right over the background. */
  baseZ?: number;
  /**
   * A distance, like that of a plane (`ScenePlane.depth`): it shifts with the camera like the planes of that depth, and is painted right after them. For a
   * ship on the horizon. Without it, it stays with the background.
   */
  depth?: number;
  /**
   * The lights of the scene light it, like a character standing at `baseZ`: those that move, flicker or are switched on too. Its pictures have to come without light. Off by default: what is painted
   * already has its own.
   */
  receivesLight?: boolean;
  /** With `receivesLight` and normals: the lights behind it draw its edge. `strength`, 0 to 1 or more; `width`, in pixels of a drawing 256 high (1.5). */
  rimLight?: { strength: number; width?: number };
  /** Its shadow on the floor, if the scene has `lighting.spriteShadows`. */
  castShadow?: boolean;
  /** Without `when`, always visible. */
  when?: Condition;
}

/**
 * Pixel art (see `GameScene.pixelArt`). The textures of characters and sprites come at the resolution of the background (one texel = one pixel of the
 * background); the original game had pixels of `scale` pixels of the background.
 */
export interface ScenePixelArt {
  /** Size of the background in pixels, [width, height] ([1600, 1152], for example). */
  frame: [number, number];
  /** Pixels of the background per pixel of the game, [x, y] ([5, 6] for 320x192 in 1600x1152, for example). */
  scale: [number, number];
  /**
   * Characters shrink with `depthScale`: at the size of their image at `near`, and in proportion elsewhere. Without it they are always seen at their
   * size (the game brings other drawings for far away).
   */
  depthScaled?: boolean;
  /**
   * The player's pace on the way somewhere, in pixels of the game per second and at full size (with `depthScaled`, less the smaller they are).
   * Without it they walk at world speed, which looks slower up and down: the floor is in perspective.
   */
  walkSpeed?: number;
  /** How the player's colours change with the floor they tread: shadows and spotlights painted on the background. */
  playerTones?: SceneToneMap;
}

/** Tones of a room by cells, in pixels of the game (see `toneAt`). */
export interface SceneToneMap {
  /** Size of a cell, [width, height]. */
  cell: [number, number];
  /** Cells per row. */
  columns: number;
  /** One letter per cell, row by row: the index of its tone in base 36 (0-9, a-z). */
  map: string;
  /** What is added to each channel, from -255 to 255: [-40, -40, -40] darkens. */
  tones: [number, number, number][];
}

/** World height of the sprite of a default-sized character with its feet at `z`. */
export interface DepthScalePoint {
  z: number;
  /** > 0. */
  height: number;
}

/**
 * Size of the characters by depth, for this scene. The height is linear in `z` between `far` and `near` (or in stretches, with `steps`), extrapolated
 * outside and limited to [0.5, `maxHeight`]. `characterHeightAt` evaluates it.
 */
export interface DepthScaleZone {
  /** Rectangle of floor in the world: [smallest x, smallest z, largest x, largest z]. */
  area: [number, number, number, number];
  far: DepthScalePoint;
  near: DepthScalePoint;
}

export interface SceneDepthScale {
  far: DepthScalePoint;
  near: DepthScalePoint;
  /** Points in between, from `far` to `near`: a room with rocks or stairs does not shrink evenly all over the floor. */
  steps?: DepthScalePoint[];
  /**
   * Pieces of floor with a scale of their own, as in the games that keep it by zones: at the same height of the screen there may be a staircase far
   * away and a path close by. The first that contains the feet counts; outside all of them, the rest does.
   */
  zones?: DepthScaleZone[];
  /** Limit of height. By default, `DEFAULT_MAX_CHARACTER_HEIGHT`. */
  maxHeight?: number;
}
