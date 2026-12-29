// Core types for point-and-click game engine
// Framework-agnostic definitions

// Vector types
export type GameVec3 = [x: number, y: number, z: number];
export type GameVec2 = [x: number, y: number];

import type { Branch, Script } from "../narrative/actions";
import type { Condition } from "../narrative/conditions";
import type { FollowPark } from "../logic/followPark";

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

export interface GameSceneInteraction {
  position: GameVec3;
  halfSize: GameVec3;
  rotationY?: number;
  hasCollision?: boolean;
}

// Items
export type PlacedSceneItem = {
  id: string;
  itemId: string;
  interactionId: string;
  name: string;
  spriteUrl: string;
  worldPosition: GameVec3;
  canPickup: boolean;
  hasCollision?: boolean;
  collisionHalfSize?: GameVec3;
  pickupSuccessDialogKey?: string;
  pickupBlockedDialogKey?: string;
  sceneId?: string; // Tracks which scene this item belongs to for multi-scene management
  /** Plane of the scene (`ScenePlane.id`) it belongs to: it shifts with its parallax. */
  plane?: string;
  /** It casts a shadow from the lights if the scene has `lighting.spriteShadows`. Off by default. */
  castShadow?: boolean;
  /** `false`: only the ambient reaches it, no light does (ADR-0020). On by default. */
  receivesLight?: boolean;
};

export type ItemInteractionRule = {
  outcome: "place" | "consume" | "return";
  hitDialogKey?: DialogKey;
  missDialogKey?: DialogKey;
  placeCanPickup?: boolean;
  placeHasCollision?: boolean;
  placeCollisionHalfSize?: GameVec3;
  pickupSuccessDialogKey?: DialogKey;
  pickupBlockedDialogKey?: DialogKey;
  /** Overrides the default sound when dropping on this very interaction. */
  dropSoundUrl?: string;
};

export type ItemDefinition = {
  id: string;
  name: string;
  spriteUrl: string;
  descriptionDialogKey?: string;
  interactionRules: Record<string, ItemInteractionRule>;
  defaultRule: ItemInteractionRule;
  /** Overrides the default sound when picking this item up. */
  pickupSoundUrl?: string;
  /** Overrides the default sound when dropping this item. */
  dropSoundUrl?: string;
  /** Conditional branches to combine this item with another one, by id. */
  combine?: Record<string, Branch[]>;
  /** Branches for using the item from the inventory (`inventory:use`): switching a flashlight on, reading a note. */
  use?: Branch[];
  /** Other verbs on the item in the inventory (`inventory:interact`): looking at it, opening it. */
  verbs?: Partial<Record<Verb, Branch[]>>;
};

// Inventory state
export type InventoryStackState = {
  id: string;
  name: string;
  spriteUrl: string;
  quantity: number;
};

export type InventorySlotsState = Array<InventoryStackState | null>;

// Dialog key (simple string alias)
export type DialogKey = string;

// Scene interaction dialog keys
export interface GameSceneInteractionDialogKeys {
  hit: DialogKey;
  miss: DialogKey;
}

// Scene interaction hint dialog keys
export interface GameSceneInteractionHintDialogKeys {
  empty: DialogKey;
  occupied: DialogKey;
}

// Enhanced Scene Interaction (with editor fields)
export interface GameSceneInteractionFull extends GameSceneInteraction {
  id: string;
  kind: "drop-target";
  hasCollision?: boolean;
  acceptsItemIds?: string[];
  dialogKeys: GameSceneInteractionDialogKeys;
  hintDialogKeys?: GameSceneInteractionHintDialogKeys;
  label: string;
}

// Scene Transitions
export interface BaseSceneTransition {
  id: string;
  targetSceneId: string;
  position: GameVec3;
  halfSize: GameVec3;
  rotationY?: number;
  /** Optional spawn position in target scene. If omitted, uses scene's playerSpawn. */
  spawnPosition?: GameVec3;
  /** Optional walk target position after spawning. If omitted, no walk animation. */
  targetPosition?: GameVec3;
  preTransitionDialogKey?: DialogKey;
  postTransitionDialogKey?: DialogKey;
  /** Overrides the default sound of this exit. */
  triggerSoundUrl?: string;
  /**
   * Condition for the exit to work (every type). Without it, it always does. If it does not hold there is no change of scene and `blocked` runs, if
   * there is one.
   */
  when?: Condition;
  /** Script that runs on trying the exit when `when` does not hold. */
  blocked?: Script;
  /** Plane of the scene (`ScenePlane.id`) the zone belongs to: it shifts with its parallax. */
  plane?: string;
}

export interface GameSceneTransitionOnCollision extends BaseSceneTransition {
  kind: "collision";
}

export interface GameSceneTransitionOnItemDrop extends BaseSceneTransition {
  kind: "item-drop";
  requiresItemId?: string;
  consumeItem?: boolean;
  hintDialogKeys?: { empty?: DialogKey; occupied?: DialogKey };
}

export interface GameSceneTransitionOnItemConsume extends BaseSceneTransition {
  kind: "item-consume";
  requiresItemId: string;
  preConsumptionDialogKey?: DialogKey;
}

export interface GameSceneTransitionOnItemInteraction extends BaseSceneTransition {
  kind: "item-interaction";
  requiresItemId: string;
  requiresInteractionId?: string;
}

export type GameSceneTransition =
  | GameSceneTransitionOnCollision
  | GameSceneTransitionOnItemDrop
  | GameSceneTransitionOnItemConsume
  | GameSceneTransitionOnItemInteraction;

export interface TransitionState {
  /** Source scene recorded when the transition was last triggered. */
  lastVisitedSceneId?: string;
  /** For item-drop transitions: item currently occupying the zone. */
  itemIdOccupying?: string;
  /** Whether this transition can be triggered. Default true. */
  isAvailable: boolean;
}

// Player walking state (for path-based movement)
export interface PlayerWalkingState {
  /** Target position to walk towards. */
  targetPosition: GameVec3;
  /** Path points to follow (calculated via pathfinding). */
  pathPoints: GameVec3[];
  /** Walk progress: 0 = start, 1 = complete. */
  progress: number;
  /** Whether walk is currently active. */
  isActive: boolean;
}

// Hotspots (verbos narrativos; ver narrative/hotspots.ts)
export type BuiltInVerb = "look" | "use" | "talk";
/** A verb: the built-in ones or those the game declares (`GameRuntimeConfig.verbs`). */
export type Verb = BuiltInVerb | (string & {});

/** A verb of the game. The order of the list is that of preference and that of the menu. */
export interface GameVerb {
  id: Verb;
  /** i18n key of its name. By default, `engine.verb.<id>`. */
  label?: string;
  /** What happens if the thing it is applied to says nothing ("I can't open that"). Without it, `hotspot:noAction`. */
  fallback?: Branch[];
}

/** Branches by item of a verb with two things ("give X to Y"); `"*"`, any other item. */
export type ItemBranches = Record<string, Branch[]>;

/** How a hotspot is walked through (`GameSceneHotspot.walkInto`). */
export interface HotspotWalkInto {
  /** Verb that runs. `use` by default. */
  verb?: Verb;
  /**
   * The threshold. By default two places count: `approach` and the foot of the hotspot, all along its width. Off the floor, the closest point that
   * can be trodden counts.
   */
  at?: GameVec3;
  /** How far away the threshold can be, to each side in x and in z. By default, `WALK_INTO_REACH`. */
  reach?: GameVec2;
  /** Which way to walk. By default, towards the door and off the floor. */
  facing?: NpcFacing;
}

export interface GameSceneHotspot {
  id: string;
  /** i18n key. */
  label: string;
  position: GameVec3;
  halfSize: GameVec3;
  rotationY?: number;
  visibleWhen?: Condition;
  hasCollision?: boolean;
  /** Point the player walks to before acting. Without it, they act from where they are. */
  approach?: GameVec3;
  /** Which way the player turns on reaching `approach` (`act.face`). Without it, they keep looking where they were walking. */
  approachFacing?: NpcFacing;
  /** They stop right at `approach`, even if it is next to the edge of the floor or outside it; without this they keep away from the edge. */
  approachExact?: boolean;
  /**
   * It is also used by walking through it with the keyboard or the joystick (doors, exits): the same verb as a click runs. `true` takes `approach` as
   * the threshold, and it is crossed by pushing towards the door from the edge of the floor.
   */
  walkInto?: boolean | HotspotWalkInto;
  verbs?: Partial<Record<Verb, Branch[]>>;
  /** The verb of a click, if it has something to do; by default, the first in the game's list that does. */
  defaultVerb?: Verb;
  /** Verbs with an item: `{ give: { banana: [...], "*": [...] } }`. */
  withItem?: Partial<Record<Verb, ItemBranches>>;
  /** Branches by itemId for using an item of the inventory on the hotspot: the same as `withItem.use`. */
  useItem?: Record<string, Branch[]>;
  /** Branches for an item without a rule of its own in `useItem`. */
  useItemDefault?: Branch[];
  /** Plane of the scene (`ScenePlane.id`) it belongs to: its box follows the image of the plane. */
  plane?: string;
}

/** Which way an NPC looks at rest. */
export type NpcFacing = "north" | "south" | "west" | "east";

/** A character of the scene the player can talk to. It becomes a hotspot (`npcToHotspot`). */
export interface GameSceneNpc {
  id: string;
  /** i18n key. */
  name: string;
  /** Id of a character registered in the viewport (prop `characters`). */
  characterId: string;
  position: GameVec3;
  facing?: NpcFacing;
  /** Fixed world height of the character's canvas, whatever the player's scale. */
  height?: number;
  /** A floor of its own for scripted walks (another storey of the same background, for example). */
  navigationGround?: GameSceneGround;
  /** Distance from the edge when planning the route; that of the player by default (0.7). */
  navigationPadding?: number;
  /** Speed of an NPC that walks by script without being a companion. */
  moveSpeed?: number;
  visibleWhen?: Condition;
  /** If it does not hold, the NPC is still there (one can talk to it) but its sprite is not painted: a scene sprite does that. */
  drawnWhen?: Condition;
  /** If it does not hold, the NPC can be seen but not clicked: the click reaches whatever is behind. */
  clickableWhen?: Condition;
  hasCollision?: boolean;
  approach?: GameVec3;
  /** Which way the player turns on reaching `approach`, as in a hotspot. */
  approachFacing?: NpcFacing;
  /** Click box of the NPC: half extents, and offset of its centre from `position`. By default it covers a default-sized sprite, from head to toe. */
  clickBox?: { halfSize: GameVec3; offset?: GameVec3 };
  /** Shortcut: talking starts this dialogue. The same as `verbs.talk = [{ do: [{ startDialogue }] }]`. */
  dialogueId?: string;
  /** It casts a shadow if the scene has `lighting.spriteShadows`. On by default; `false` takes it away. */
  castShadow?: boolean;
  /** `false`: only the ambient reaches it, no light does (ADR-0020). On by default. */
  receivesLight?: boolean;
  /** Verbs and items, as in a hotspot. An explicit `verbs.talk` comes before `dialogueId`. */
  verbs?: Partial<Record<Verb, Branch[]>>;
  defaultVerb?: Verb;
  withItem?: Partial<Record<Verb, ItemBranches>>;
  useItem?: Record<string, Branch[]>;
  /** Branches for an item without a rule of its own in `useItem`, as in a hotspot. */
  useItemDefault?: Branch[];
  /**
   * A companion: it follows the player (it starts at their side on entering the scene) and walks with its clips by direction when it is further away
   * than `distance` (world units; 2.5 by default). `act.npcWalkTo` sends it elsewhere. Its `position` only counts if there is no player. With `park`,
   * instead of following at `distance` it picks a random spot near them (inside `park.zones`) and, on arrival, turns towards the player.
   */
  follow?: { distance?: number; speed?: number; park?: FollowPark };
}

// Scene (full scene with all interactions)
export interface GameScene {
  id: string;
  label: string;
  background: string;
  playerSpawn: GameVec3;
  ground: GameSceneGround;
  walls: GameSceneWall[];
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

/** Hexadecimal colour: `#rgb` or `#rrggbb`. */
export type HexColor = string;

/**
 * Character of a light (ADR-0015). The formula of each profile is in `lightProfileAt`.
 * - `steady`: no variation (the default).
 * - `bulb`: almost steady, with brief, rare drops and a faint hum.
 * - `flame`: a fire, a candle or an oil lamp: intensity, radius and position sway; it warms as it drops.
 * - `led`: steady, with an optional, very subtle PWM flicker.
 */
export type LightProfile = "steady" | "bulb" | "flame" | "led";

/** Settings of a light profile. All optional; each profile has its defaults. */
export interface LightProfileParams {
  /** >= 0. How much the light varies (see `lightProfileAt`). */
  strength?: number;
  /** > 0. Multiplies the speed of the profile. 1 by default. */
  speed?: number;
  /** >= 0. Only `flame`: jitter of the position, in world units. 0.05 by default. */
  jitter?: number;
  /** Seed of the noise. By default, a hash of the `id` (two candles do not move in step). */
  seed?: number;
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

/** Blur radii in px at 1080p for the layered focus. */
/** Blur radii of the layered focus, in px at 1080p (0 = sharp). */
export interface FocusRadii {
  /** The background and the background `overlays`. */
  background?: number;
  /** The `overlays` with `layer: "foreground"`. */
  foreground?: number;
  /** Player, NPCs and placed items. */
  sprites?: number;
}

export interface SceneCameraFocusLayers extends FocusRadii {
  mode: "layers";
}

export interface SceneCameraEffects {
  vignette?: number;
  grain?: number;
  chromaticAberration?: number;
  focus?: SceneCameraFocusLayers;
}

/**
 * Camera following (ADR-0015): the camera moves smoothly towards the player, at most `x` units across and `y` up or down (on the plane of the view).
 * Without it, a fixed camera.
 */
export interface SceneCameraFollow {
  /** >= 0. Furthest it moves across, in world units. 0 by default. */
  x?: number;
  /** >= 0. Furthest it moves up or down, in world units. 0 by default. */
  y?: number;
  /** >= 0. Time constant of the smoothing, in seconds (0 = none). 0.35 by default. */
  smoothing?: number;
}

export interface SceneCameraConfig {
  effects?: SceneCameraEffects;
  follow?: SceneCameraFollow;
}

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

/** A frame of a scene sprite: its image and where it goes in the frame of the background (normalised). */
export interface SceneSpriteFrame {
  image: string;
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

export interface SceneInitialItem {
  item: PlacedSceneItem;
  when?: Condition;
}

// Editor/Debug modes
export type WallToolMode = "manual" | "points";
export type DebugEditorMode = "walls" | "ground" | "items" | "targets";

// ---------------------------------------------------------------------------
// Audio
// ---------------------------------------------------------------------------

export type SoundCategory = "music" | "sfx" | "ui" | "ambient" | "voice";

export interface SoundDefinition {
  id: string;
  url: string;
  /** 0..1, default 1. */
  volume?: number;
  /** false by default for effects, true for music. */
  loop?: boolean;
  category: SoundCategory;
}

/** Track that replaces the one of the scene while `when` holds. */
export interface SceneMusicVariant {
  when: Condition;
  /** `null`: silencio. */
  trackUrl: string | null;
  /** With `false`, it plays once and goes silent. true by default. */
  loop?: boolean;
}

export interface SceneMusicConfig {
  trackUrl: string;
  /** With `false`, it plays once and goes silent. true by default. */
  loop?: boolean;
  /** Other tracks by state: the first whose `when` holds plays; without any, `trackUrl`. */
  variants?: SceneMusicVariant[];
  /** If true, it does not start again on changing scene until one with other music is entered. */
  persistAcrossScenes?: boolean;
  /** 0..1, default 1. */
  volume?: number;
  /** Crossfade in ms on entering/leaving. 800 by default. */
  fadeMs?: number;
}

export interface AudioSettings {
  masterMuted: boolean;
  musicMuted: boolean;
  sfxMuted: boolean;
  /** 0..1 each. */
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  /** Voices: without these values, at full volume. */
  voiceMuted?: boolean;
  voiceVolume?: number;
  /** Track playing now (to bring it back after unmuting / reloading). */
  currentMusicTrackUrl?: string;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterMuted: false,
  musicMuted: false,
  sfxMuted: false,
  masterVolume: 0.8,
  musicVolume: 0.6,
  sfxVolume: 0.8,
};

// Runtime events
export type RuntimeMoveEvent = {
  type: "onMove";
  position: GameVec3;
  action: "idle" | "north" | "south" | "west" | "east";
};

export type RuntimeCollideEvent = {
  type: "onCollide";
  reason: "boundary" | "stuck" | "pathblocked";
  position: GameVec3;
};

export type RuntimeDropEvent = {
  type: "onDrop";
  outcome:
    | "place"
    | "consume"
    | "return"
    | "rule-miss"
    | "unknown-item"
    | "on-player"
    | "pickup-blocked"
    | "pickup-success"
    | "item-interact";
  itemId: string;
  interactionId?: string;
};

export type RuntimeDialogEvent = {
  type: "onDialog";
  text: string;
  dialogKey?: string;
  source: "boundary" | "inventory" | "debug";
};

export type RuntimeEvent =
  | RuntimeMoveEvent
  | RuntimeCollideEvent
  | RuntimeDropEvent
  | RuntimeDialogEvent;

export type RuntimeEventHandler = (event: RuntimeEvent) => void;

// ---------------------------------------------------------------------------
// i18n / Localization
// ---------------------------------------------------------------------------

/**
 * BCP-47 language tag (e.g. "es", "en", "es-MX", "pt-BR").
 * Intentionally a plain string — not a union — so consumers can register
 * any locale without modifying engine types.
 */
export type Locale = string;

/** A single dialog entry: one or more phrases. If >1, the translator picks one at random. */
export interface DialogEntry {
  phrases: string[];
}

/** Map of dialog key → entry, for a single locale. */
export type DialogDictionary = Record<DialogKey, DialogEntry>;

/** Map of locale → dictionary. Used by `registerDictionaries`. */
export type LocaleDictionaries = Record<Locale, DialogDictionary>;

/** Engine-wide i18n configuration. */
export interface I18nConfig {
  /** Locale used at boot when no detection / persistence applies. */
  defaultLocale: Locale;
  /** Locale consulted when a key is missing in the active locale. */
  fallbackLocale: Locale;
  /** Whitelist of locales the user may switch to. */
  availableLocales: Locale[];
}

/** Reactive state held by `i18nStore`. */
export interface I18nState {
  locale: Locale;
  availableLocales: Locale[];
  fallbackLocale: Locale;
}

/** Conservative defaults. Hosts should override via `createI18nStore` / `resetI18nStore`. */
export const DEFAULT_I18N_CONFIG: I18nConfig = {
  defaultLocale: "en",
  fallbackLocale: "en",
  availableLocales: ["en"],
};
