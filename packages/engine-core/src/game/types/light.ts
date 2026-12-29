import type { Condition } from "../narrative/conditions";
import type { GameVec3, GameVec2 } from "./vectors";

/** Hexadecimal colour: `#rgb` or `#rrggbb`. */
export type HexColor = string;

/**
 * Character of a light (ADR-0015). The formula of each profile is in `lightProfileAt`.
 * - `steady`: no variation (the default).
 * - `bulb`: almost steady, with brief, rare drops and a faint hum.
 * - `flame`: a fire, a candle or an oil lamp: intensity, radius and position sway; it warms as it drops.
 * - `led`: steady, with an optional, very subtle PWM flicker.
 * - `storm`: dark until lightning strikes; then it flashes with it and a glow is left that dies out. With the same `intervalSec` and `seed` as the
 *   `lightning` of the weather, both are the same storm.
 */
export type LightProfile = "steady" | "bulb" | "flame" | "led" | "storm";

/** Settings of a light profile. All optional; each profile has its defaults. */
export interface LightProfileParams {
  /** >= 0. How much the light varies (see `lightProfileAt`). */
  strength?: number;
  /** > 0. Multiplies the speed of the profile. 1 by default. */
  speed?: number;
  /** >= 0. Only `flame`: jitter of the position, in world units. 0.05 by default. */
  jitter?: number;
  /** Seed of the noise. By default, a hash of the `id` (two candles do not move in step); in `storm`, 1, that of the weather. */
  seed?: number;
  /** > 0. Only `storm`: average seconds between bursts of flashes, as in `WeatherLightning`. 9 by default. */
  intervalSec?: number;
  /** > 0. Only `storm`: seconds the glow takes to fade to about a third. 0.9 by default; `strength` says how much of the flash it is. */
  afterglowSec?: number;
}

/** Light of the scene in world coordinates. `evaluateLight` evaluates it. */
export interface SceneLight {
  id: string;
  /** `area`: an upright rectangle (facing the camera) that lights from its edges. */
  kind: "point" | "spot" | "area";
  position: GameVec3;
  color: HexColor;
  /** >= 0. What it gives at the centre of the light. */
  intensity: number;
  /** > 0. Distance at which it gives 0. */
  radius: number;
  /** Only `spot`: where it points (it does not have to be normalised). */
  direction?: GameVec3;
  /** Only `spot`: total angle of the cone in radians, in (0, π). π/3 by default. */
  angle?: number;
  /**
   * In [0, 1]. `spot`: fraction of half the angle that softens at the edge (0.25 by default). `area`: fraction of `radius` over which the light falls
   * off from the edge of the rectangle (1 by default; 0 is a hard edge).
   */
  softness?: number;
  /** Only `area` (required): width (x) and height (y) of the rectangle in the world, centred on `position`. */
  size?: [number, number];
  /**
   * > 0. How hard the falloff is: the usual soft one raised to `hardness`. 1 (the default) is the usual; above 1, the light gathers near the source
   * and falls sooner (more contrast); below 1, it fills more.
   */
  hardness?: number;
  /**
   * Whether planes with shadows cover it and it casts shadows of sprites. On by default; `false` for a fill light that should make none (ADR-0020).
   */
  castShadows?: boolean;
  /**
   * What it lights (ADR-0020), like the light masks of other engines: `scenery` the background and the planes, `characters` the player and the NPCs,
   * `items` the placed items. Whatever is missing, yes.
   */
  affects?: LightTargets;
  /** Character of the light; without it, `steady`. */
  profile?: LightProfile;
  profileParams?: LightProfileParams;
  /** Visible glow of the source; the renderer decides how to draw it and what covers it. */
  halo?: { strength: number; radius: number; omnidirectional?: boolean };
  /** Without `when`, always on. */
  when?: Condition;
  /**
   * Groups of planes it reaches (ADR-0016). Without it, the background, the planes without a group and the sprites. With it, only the planes of those
   * groups, and the background, the planes without a group and the sprites if it includes `"background"` (`lightReachesGroup`).
   */
  groups?: string[];
}

/** What a light lights (`SceneLight.affects`). Whatever is missing, yes. */
export interface LightTargets {
  scenery?: boolean;
  characters?: boolean;
  items?: boolean;
}

export type LightTarget = keyof LightTargets;

/** General light of the scene (the "darkness"). */
export interface SceneAmbientLight {
  color: HexColor;
  /** In [0, 1]: 0 is the dark background, 1 the background as it is. */
  intensity: number;
}

/** Layered light model of a scene (ADR-0012). */
/**
 * A wall of the scene that receives shadows (ADR-0017): without it, each pixel of the background is floor or back wall. Normalised coordinates of the
 * frame (origin at the top left).
 */
export interface ShadowWall {
  id: string;
  /** The area of the wall in the image. */
  mask: GameVec2[];
  /**
   * Its foot line, where it meets the floor: a polyline from left to right. The verticals of a painted wall are vertical in the image: the foot of a
   * pixel is the point of the line right below it.
   */
  base: GameVec2[];
}

/** Particles in a volume of the world. The lights share the budget of the scene. */
export interface SceneParticleEmitter {
  id: string;
  kind: "dust" | "embers" | "fireflies";
  position: GameVec3;
  /** Width, height and depth of the volume. */
  spread: GameVec3;
  /** Integer from 0 to 128. */
  count: number;
  color: HexColor;
  /** Visible diameter in world units. */
  size: number;
  speed: number;
  opacity: number;
  seed?: number;
  /** Up to two particles per emitter really light backgrounds and sprites. */
  light?: { count: number; intensity: number; radius: number; halo?: boolean };
}

/**
 * Shadows of the sprites (characters, NPCs and items with `castShadow`): each light that reaches them strongly casts their silhouette on the floor,
 * away from the light, and there is a contact shadow under the feet. `spriteShadowCasts` works it out.
 */
export interface SpriteShadowSettings {
  /** In [0, 1]: how dark the shadow of a light that dominates the ambient is. 0.75 by default. */
  strength?: number;
  /** > 0. Multiplies the length of the shadow. 1 by default. */
  length?: number;
  /** In [0, 1]: how much it fades towards the tip. 0.5 by default. */
  softness?: number;
  /** In [0, 1]: the contact shadow under the feet (0, none). 0.6 by default. */
  contact?: number;
  /** > 0. Multiplies the size of the contact shadow. 1 by default. */
  contactSize?: number;
  /** In [0, 1]: how softly the contact shadow fades away. 0 by default, a spot with a visible edge; 1 has none. */
  contactSoftness?: number;
  /** How many lights cast a shadow of each sprite (those that give the most), 1 to 3. 2 by default. */
  maxLights?: number;
}

export interface SceneLighting {
  /**
   * Where the falloff and the cone of the lights are worked out over the background and the planes (ADR-0022). `frame` (the default): on the plane of
   * the image, like a painted spotlight. `world`: in 3D, on the point of the world seen at each pixel (floor, `shadowWalls` and the upright surface
   * of the planes with `baseZ`); a lamp really lights the floor. It needs shadows on (medium or high quality and some plane with `castShadow`); if
   * not, `frame`.
   */
  space?: "frame" | "world";
  /** Shadows of characters, NPCs and items (`castShadow`) from the lights. Without it, none. */
  spriteShadows?: SpriteShadowSettings;
  particles?: SceneParticleEmitter[];
  ambient: SceneAmbientLight;
  /**
   * The walls that receive shadows, besides the floor and the back wall. From them the renderer bakes a map of the point of the world seen at each
   * pixel. Without them, nothing changes.
   */
  shadowWalls?: ShadowWall[];
  /** Painted dark version of the background. Without it, the renderer darkens the background with `ambient`. */
  dark?: string;
  /** Mask of what shines by itself and does not go out in the dark. */
  emissive?: string;
  lights?: SceneLight[];
}

/**
 * The light the player carries between scenes (it goes in the config of the runtime, not in the scene). It is placed at the player's position plus
 * `offset` and, if it is a `spot`, it points by `facingToDirection`. Its `when` decides whether it is on.
 */
export type PlayerLight = Omit<SceneLight, "position" | "direction"> & {
  offset?: GameVec3;
  /**
   * Where it comes from: `"body"` (the default), the body plus `offset`; `"held-tip"`, the tip of the object the player holds (the renderer publishes
   * it on every frame; without an object, the body).
   */
  from?: "body" | "held-tip";
  /**
   * Warm bounce close by: a point light next to the hand (or the body) while the player's is on, so that they are not left in the dark behind their
   * own beam. It counts towards the limit of lights by quality.
   */
  fill?: {
    color: HexColor; intensity: number; radius: number;
    /** Offset from the hand/body: right, up, forward, given the heading. */
    offset?: GameVec3;
  };
  /**
   * Tilt of the beam towards the floor, in radians. At 0 the beam is level and, facing the camera or away from it, it looks like a point light around
   * the player; with some tilt it falls ahead, on the floor, in those directions too.
   */
  pitch?: number;
  /**
   * Stretches the depth of the beam before it is projected on the screen (1 by default). With a tilted camera, a direction towards the back hardly
   * shows and the cone "jumps" at the end of a turn; with ~1 / sin(tilt) the turn draws a full arc and the cone points up when going up. The tilt
   * only applies facing the camera.
   */
  foreshorten?: number;
  /** Lens flare when the beam points at the camera. Only at medium or high quality. */
  flare?: boolean;
  /** Flicker in [0, 1]: how far the intensity can drop (deterministic noise, `flickerFactor`). */
  flicker?: number;
};
