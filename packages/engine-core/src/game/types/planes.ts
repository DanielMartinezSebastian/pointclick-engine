import type { Condition } from "../narrative/conditions";
import type { ScenePlaneShadow } from "./ground";
import type { HexColor, LightProfile } from "./light";
import type { GameVec2 } from "./vectors";

/** Polygon normalised to the frame of the background (origin at the top left), in order. */
export type PlaneMask = GameVec2[];

/** Route normalised to the frame of the plane, with an optional width per point (same units). */
export interface Polyline {
  points: GameVec2[];
  /** Width of the channel at each point (>= 0), as many as `points`. 0 by default. */
  widths?: number[];
}

/** Texture that flows (ADR-0015, point 4): along `path` or in `direction`. */
export interface LivingFlow {
  /** Speed of the flow (cycles per second, roughly). */
  speed: number;
  /** Direction on the plane (x to the right, y downwards) when there is no `path`. */
  direction?: GameVec2;
  /** Channel: the texture flows along it, only within its width. */
  path?: Polyline;
  /** >= 0. Beat of the channel's brightness (0 = none). */
  pulse?: number;
}

/** Stream of characters that runs along a route (the hexadecimal letters of the river). */
export interface LivingGlyphs {
  path: Polyline;
  /** Characters in use. Hexadecimal by default ("0123456789ABCDEF"). */
  charset?: string;
  /** Speed along the route, in normalised units per second. */
  speed: number;
  /** > 0. Distance between characters along the route (normalised units). */
  spacing: number;
  /** > 0. Height of a character (a fraction of the height of the plane). By default it grows downwards (perspective). */
  size?: number;
  /** Colour of the characters. "#ffc940" by default. */
  color?: HexColor;
  /** Seed of the lane and the character of each glyph. 0 by default. */
  seed?: number;
}

/** Lights that go with a living layer and along its route. */
export interface LivingEmit {
  /** Number of lights (1-8). */
  count: number;
  color: HexColor;
  intensity: number;
  radius: number;
  profile?: LightProfile;
  /** Where they go: the route of `glyphs` (or that of `flow`). */
  along?: "path";
}

/** Living layer: a plane that moves and can emit light. See `planeEmittedLights`. */
export interface LivingLayer {
  flow?: LivingFlow;
  glyphs?: LivingGlyphs;
  emit?: LivingEmit;
}

/**
 * Plane of a scene (ADR-0015, point 3): an image of the frame of the background, or a cut-out of the background itself, at a depth that sets its
 * parallax and its focus. See `planeParallaxShift` and `planeOccludes`.
 */
export interface ScenePlane {
  id: string;
  /** Image of the frame of the background (a transparent PNG). Without it, the plane is the background itself. */
  image?: string;
  /**
   * Where `image` goes in the frame: [x, y, width, height] normalised, origin at the top left (like `SceneOverlay.rect`; it can go beyond the frame
   * to leave room for the parallax). The routes of `living` are in coordinates of the image. Without it, the image fills the frame.
   */
  rect?: [number, number, number, number];
  /** Dark version of `image` (when the scene has light, like `SceneLighting.dark`). */
  dark?: string;
  /** Mask of what shines by itself in `image` (like `SceneLighting.emissive`). */
  emissive?: string;
  /**
   * Depth map of `image`, in greys and with the same frame: black = depth 0 (it stays with the background) and white = the `depth` of the plane. Each
   * pixel shifts with the camera by its grey (parallax per pixel): the floor of the threshold stays put and the far end moves. `dark` and `emissive`
   * shift with it. Without it, the whole plane shifts by `depth`.
   */
  depthMap?: string;
  /**
   * Group of the plane (ADR-0016, `"exterior"` for example): the atmosphere (`SceneAtmosphere`) and the lights with `groups` apply by group. Without
   * it, the plane is indoors, like the background.
   */
  group?: string;
  /** Night version of `image`, with the same frame: the atmosphere mixes it in by `night`. */
  nightImage?: string;
  /**
   * Cast shadow (ADR-0017): the plane, with the alpha of its image or its cut-out, is an upright occluder on its floor line (`baseZ`, required). It
   * keeps the lights of the scene and the player's from the floor, from the planes behind and from the sprites. `lights`: only those lights (by
   * `id`); `softness`: how soft the edge is, in UV of the piece (0.01 by default); `strength`: how much the opaque part covers, in [0, 1] (0.85 by
   * default).
   */
  castShadow?: boolean | ScenePlaneShadow;
  /**
   * Cut-out (>= 3 points in [0, 1]). On a plane in front (`depth` >= 0) it is its silhouette and moves with it; on one behind (`depth` < 0) it is the
   * gap in the background through which it is seen, and does not move.
   */
  mask?: PlaneMask;
  /**
   * 0 is the plane of the background; > 0 in front (it shifts more than the background); < 0 behind (less), > -1. Relative to the background, the
   * plane shifts `-depth` times what the camera moves.
   */
  depth: number;
  /**
   * Floor line (world z). With it the plane is painted in front of the player, the NPCs and the items whose feet are behind (z < `baseZ`), and behind
   * the others.
   */
  baseZ?: number;
  /** Artistic correction of the automatic focus, in px at 1080p (it is added). */
  focus?: number;
  /**
   * It goes by on its own, across and down, in widths and heights of its image per second: clouds, a sea, banks of haze. What leaves on one side comes
   * back on the other, so the image has to join its own edge. It stops with reduced motion.
   */
  drift?: GameVec2;
  /** Living layer: flow, glyphs and emitted light (ADR-0015, point 4). */
  living?: LivingLayer;
  /**
   * `false`: no light reaches it, neither the scene's nor the player's, only the ambient (ADR-0020). For a piece in the foreground that a light
   * behind it should not light (the bookcase in front of the player and their flashlight).
   */
  receivesLight?: boolean;
  /** Without `when`, always visible. */
  when?: Condition;
}

/** Layer of a scene: a full-screen image (usually a transparent PNG) over the background. */
export interface SceneOverlay {
  id: string;
  image: string;
  /** Region of the background, normalised and with its origin at the top left; without it, the full screen. */
  rect?: [number, number, number, number];
  /** Looped ambient sequence. image is the still fallback (reduced motion). */
  animation?: { frames: string[]; fps: number };
  /** A gentle pulse of opacity, without changing the state of the game. */
  pulse?: { min: number; max: number; periodMs: number };
  /**
   * For the layered focus (`camera.effects.focus`): a background layer (the default) blurs with the radius `background`; one in the foreground, with
   * `foreground`. It does not change the order of painting.
   */
  layer?: "background" | "foreground";
  /** Without `when`, always visible. Worked out again when the state changes. */
  when?: Condition;
}
