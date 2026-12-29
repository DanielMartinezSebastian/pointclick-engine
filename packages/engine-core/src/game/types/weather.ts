import type { Condition } from "../narrative/conditions";
import type { HexColor } from "./light";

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
}

/** Beams of light that cross the screen diagonally (sun through clouds, street lamps in the haze). */
export interface WeatherShafts {
  color: HexColor;
  /** In [0, 1]: how visible they are. */
  strength: number;
  /** Tilt in degrees from the vertical (-60 to 60). 25 by default. */
  angle?: number;
}

/** Lightning: full-screen flashes, deterministic with the live clock. */
export interface WeatherLightning {
  color?: HexColor;
  /** In [0, 1]: how much it brightens the screen at its peak. */
  strength: number;
  /** > 0. Average seconds between bursts of flashes. 9 by default. */
  intervalSec?: number;
  seed?: number;
}

/** One setting of the weather of a scene (ADR-0023). */
export interface SceneWeather {
  /** Without `when`, always. When the entry changes, the renderer blends them over some 1.5 s. */
  when?: Condition;
  mist?: WeatherMist;
  precipitation?: WeatherPrecipitation;
  shafts?: WeatherShafts;
  lightning?: WeatherLightning;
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
