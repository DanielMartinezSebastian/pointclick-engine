import type { Condition } from "../narrative/conditions";
import type { HexColor } from "./light";
import type { PlaneMask } from "./planes";

/** Animated screen fog: banks of haze that drift with the wind (not `SceneFog`, which goes by distance). */
export interface WeatherMist {
  color: HexColor;
  /** In [0, 1]: greatest opacity of the haze. */
  density: number;
  /** > 0. Size of the banks: the higher, the bigger. 1 by default. */
  scale?: number;
  /** In [0, 1]: how high up the screen it reaches (0.3 is a blanket near the floor). 1 by default. */
  height?: number;
}

/**
 * Precipitation: `rain` (fast strokes), `snow` (flakes that sway) or `ash` (grey specks that fall slowly). The wind (`SceneWeatherEntry.wind`) slants
 * it.
 */
export interface WeatherPrecipitation {
  kind: "rain" | "snow" | "ash";
  /** In [0, 1]: how much of it falls. */
  intensity: number;
  /** > 0. Multiplies the speed of the fall. 1 by default. */
  speed?: number;
  /** Colour of the precipitation. By default, that of each kind. */
  color?: HexColor;
  /**
   * Curtains among the planes of the scene, instead of a single one over everything: some behind the characters, others in front of them and behind
   * what is closest to the camera. Without it, it falls over the whole picture.
   */
  layers?: PrecipitationLayer[];
  /** Where it lands: areas in which the drops are seen to hit. */
  splashes?: PrecipitationSplash[];
}

/** A curtain of rain, snow or ash at a distance (`WeatherPrecipitation.layers`). */
export interface PrecipitationLayer {
  /**
   * Like that of a plane (`ScenePlane.depth`): below 0 it falls behind what is closer than that, with thinner and slower drops; at 0, over the room
   * and behind the characters; above 0, in front of them and behind the planes that are closer. It moves with the camera like the planes do.
   */
  depth: number;
  /** World z of a line of the floor: it falls among the characters, in front of those further back. */
  baseZ?: number;
  /** >= 0. Multiplies `intensity` in this curtain. 1 by default. */
  amount?: number;
}

/** An area where drops land (`WeatherPrecipitation.splashes`). */
export interface PrecipitationSplash {
  /** Outline (>= 3 points) in the frame of the background, normalised, with the origin at the top left. */
  area: PlaneMask;
  /** `splash`: on hard ground, drops that jump. `ripple`: on water, rings that open. `splash` by default. */
  kind?: "splash" | "ripple";
  /** >= 0. Multiplies `intensity` in this area. 1 by default. */
  amount?: number;
  /** In [0, 1]: how visible they are. 0.6 by default. */
  strength?: number;
  /**
   * In [0, 1]: what is left of a drop at the top of the area, which is the furthest away, of what it is at the bottom: smaller, fewer and fainter. 1 by
   * default, all the same.
   */
  far?: number;
  /** By default, that of the precipitation. */
  color?: HexColor;
  /** Distance of the ground they fall on, like that of a plane: they move with it. 0 by default, the room. */
  depth?: number;
  /** World z of a line of the floor: they are painted over whoever is further back. Without it, under every character. */
  baseZ?: number;
}

/** Beams of light that cross the screen diagonally (sun through clouds, street lamps in the haze). */
export interface WeatherShafts {
  color: HexColor;
  /** In [0, 1]: how visible they are. */
  strength: number;
  /** Tilt in degrees from the vertical (-60 to 60). 25 by default. */
  angle?: number;
}

/** Lightning: flashes, deterministic with the live clock. A light with the profile `storm` lights the room with them. */
export interface WeatherLightning {
  color?: HexColor;
  /** In [0, 1]: how much it brightens the screen at its peak. */
  strength: number;
  /** > 0. Average seconds between bursts of flashes. 9 by default. */
  intervalSec?: number;
  seed?: number;
  /**
   * How far away it flashes, below 0, like the depth of a plane: only what is that far or further lights up, and what is closer is seen against it.
   * Indoors, it comes in by the windows. Without it, the whole screen flashes.
   */
  depth?: number;
}

/** The stars of a night sky. Each one is a pixel of the game, and some of them twinkle. */
export interface WeatherStars {
  /** In [0, 1]: how many. */
  amount: number;
  /** `#dfe9ff` by default. */
  color?: HexColor;
  /** How far away, below 0, like the depth of a plane: whatever is closer covers them. -0.94 by default. */
  depth?: number;
  /** In (0, 1]: how much of the picture they take, from the top; towards the end there are fewer. 0.5 by default. */
  height?: number;
  /** Now and then one falls, deterministic with the live clock. `intervalSec`: average seconds between two, 25 by default. */
  shooting?: { intervalSec?: number; seed?: number };
}

/** The moon: a disc brighter than anything else in the night, with its seas, and the damp air around it. In flat steps, with a pattern between them. */
export interface WeatherMoon {
  /** The middle of its disc, from 0 to 1 across and down the background. */
  at: [number, number];
  /** In heights of the background. */
  radius: number;
  /** How far away, below 0, like the depth of a plane: whatever is closer, a cloud or the frame of a window, goes before it. -0.94 by default. */
  depth?: number;
  /** `#ffffff` by default, a warm white. It tints the disc and its light. */
  color?: HexColor;
  /** How far its light reaches in the air from its edge, in heights of the background; 0, nothing. 0.48 by default. */
  glow?: number;
}

/** One setting of the weather of a scene (ADR-0023). */
export interface SceneWeather {
  /** Without `when`, always. When the entry changes, the renderer blends them over some 1.5 s. */
  when?: Condition;
  mist?: WeatherMist;
  precipitation?: WeatherPrecipitation;
  shafts?: WeatherShafts;
  lightning?: WeatherLightning;
  stars?: WeatherStars;
  moon?: WeatherMoon;
  /** In [-1, 1]: pushes haze and precipitation (positive, to the right). 0 by default. */
  wind?: number;
  /** Global veil of the weather (a leaden sky): `color` over the whole screen with opacity `strength` in [0, 1]. */
  gloom?: { color: HexColor; strength: number };
}

/** Fog by distance of a group (ADR-0016). See `fogAmount`. */
export interface SceneFog {
  color: HexColor;
  /** In [0, 1]: how much whatever is at `far` or beyond is mixed with `color`. */
  density: number;
  /** Distance (`-depth`) where the fog begins. 0 by default, the plane of the background. */
  near?: number;
  /** Distance (`-depth`) where the fog reaches `density`. 1 by default. */
  far?: number;
}

/** Atmosphere of a group of planes (`ScenePlane.group`), ADR-0016. */
export interface SceneAtmosphere {
  group: string;
  /** Without `when`, always. When the entry changes, the renderer blends them over some 1 s. */
  when?: Condition;
  fog?: SceneFog;
  /** Tint: `strength` in [0, 1] mixes in the colour multiplied by `color`. */
  tint?: { color: HexColor; strength: number };
  /** Multiplies the colour (> 0). 1 by default. */
  exposure?: number;
  /** 0 is grey, 1 the colour as it is (>= 0). 1 by default. */
  saturation?: number;
  /** In [0, 1]: mix with `nightImage` (or, without it, darker and colder). What is emissive keeps shining. */
  night?: number;
}
