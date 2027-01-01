import type { Branch } from "../narrative/actions";
import type { Condition } from "../narrative/conditions";
import type { FollowPark } from "../logic/followPark";
import type { GameSceneGround } from "./ground";
import type { GameVec3, GameVec2 } from "./vectors";

// Hotspots (narrative verbs; see narrative/hotspots.ts)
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
  /**
   * Which drawing the pointer has over it, by the name the game gives it (`"exit"`, `"talk"`): `usePointedHotspot` hands it over. In a list, the first one
   * whose `when` holds: a door that is still shut had better not look like a way out.
   */
  cursor?: string | readonly { name: string; when?: Condition }[];
  /** Plane of the scene (`ScenePlane.id`) it belongs to: its box follows the image of the plane. */
  plane?: string;
  /** Model of the scene (`SceneModel.id`) it is part of: the editor moves, turns, resizes, copies and removes them together. */
  model?: string;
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
