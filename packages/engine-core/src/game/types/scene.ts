import type { Branch } from "../narrative/actions";
import type { SceneMusicConfig } from "./audio";
import type { SceneCameraConfig } from "./camera";
import type { GameSceneGround, GameSceneWall } from "./ground";
import type { GameSceneHotspot, GameSceneNpc } from "./hotspots";
import type { GameSceneInteractionFull, SceneInitialItem } from "./items";
import type { SceneLighting } from "./light";
import type { SceneModel } from "./models";
import type { ScenePlane, SceneOverlay } from "./planes";
import type { SceneSprite, ScenePixelArt, SceneDepthScale } from "./sprites";
import type { GameSceneTransition } from "./transitions";
import type { GameVec3 } from "./vectors";
import type { SceneWeather, SceneAtmosphere } from "./weather";

// Scene (full scene with all interactions)
export interface GameScene {
  id: string;
  label: string;
  background: string;
  playerSpawn: GameVec3;
  ground: GameSceneGround;
  walls: GameSceneWall[];
  /** @deprecated Before hotspots. Use `hotspots`, with `verbs.useItem` for what an item is dropped on. */
  interactions: GameSceneInteractionFull[];
  /** Declarative scene exit/transition zones. */
  transitions?: GameSceneTransition[];
  /** Music optional associated to this scene. */
  music?: SceneMusicConfig;
  /** Hotspots with narrative verbs. */
  hotspots?: GameSceneHotspot[];
  /** NPCs of the scene. `toRuntimeScene` also adds them to `hotspots`. */
  npcs?: GameSceneNpc[];
  /**
   * Items placed from the start, added once per scene on entering. Each one is only included if its `when` holds at that moment (without `when`,
   * always).
   */
  initialItems?: SceneInitialItem[];
  /**
   * Entrance branches: on every entrance to the scene, the script of the first one that holds runs. By then the scene already counts as visited: for
   * "only the first time" use a flag (`not(flag(...))`, and `setFlag` in the script), not `not(visited(...))`.
   */
  onEnter?: Branch[];
  /**
   * Layers of image with the same frame as the background, painted over it and under items, NPCs and player, in the order of the array. Only those
   * whose `when` holds are seen.
   */
  overlays?: SceneOverlay[];
  /** Light of the scene (ADR-0012). Without it, the scene is seen unlit. */
  lighting?: SceneLighting;
  /** Camera effects of the scene (ADR-0012). */
  camera?: SceneCameraConfig;
  /** Size of the characters by depth. Without it, the global scale of the renderer. */
  depthScale?: SceneDepthScale;
  /** Things with volume. Those that are `solid` or can be climbed are part of the floor: `toRuntimeScene` adds them to `ground.areas`. */
  models?: SceneModel[];
  /** Planes with depth, gaps and order by the feet (ADR-0015). */
  planes?: ScenePlane[];
  /**
   * Animated objects of the frame (the "objects" of a SCUMM-like game): animations by name that play by themselves or with `act.animate`, sorted with
   * the characters by `baseZ`.
   */
  sprites?: SceneSprite[];
  /**
   * Pixel art: characters and objects at the size of their image on the pixel grid of the game (`scale` = pixels of the background per pixel of the
   * game), without the foreshortening of the camera. Without it, at the usual scale by depth.
   */
  pixelArt?: ScenePixelArt;
  /**
   * Scenes that share a drawing (a room with two separate levels, for example): going from one to another in the same group does not lower the
   * curtain. Without it, every change of scene does.
   */
  curtainGroup?: string;
  /**
   * Which hotspot takes a click when several overlap. "nearest" (the default): the closest to the camera. "listOrder": the first of `hotspots`, like
   * the mouse lists of classic 2D adventures, whose boxes are coplanar and depth decides nothing.
   */
  hotspotPick?: "nearest" | "listOrder";
  /**
   * Atmosphere by group of planes (ADR-0016): fog, tint, exposure, saturation and night. For each group, the first entry whose `when` holds; without
   * any, the group looks as it is.
   */
  atmosphere?: SceneAtmosphere[];
  /**
   * Screen weather (ADR-0023): moving fog, rain, snow, ash, beams of light and lightning. The first entry whose `when` holds; without any, clear
   * skies.
   */
  weather?: SceneWeather[];
}
