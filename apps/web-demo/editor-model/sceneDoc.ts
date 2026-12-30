import type {
  GameSceneConfig,
  GameSceneGround,
  GameSceneHotspot,
  GameSceneInteractionFull,
  GameSceneNpc,
  GameSceneTransition,
  GameSceneWall,
  GameVec3,
  PlacedSceneItem,
  SceneAtmosphere,
  SceneCameraConfig,
  SceneDepthScale,
  SceneInitialItem,
  SceneLight,
  SceneLighting,
  SceneOverlay,
  ScenePlane,
} from "@pointclick-engine/engine-core";

/**
 * What is not placed: conditions, scripts and dialogues (ADR-0018). It always comes from the scene written in code, like `withContent` in
 * `adventure-content/lighting-rig.ts`; the document does not carry it.
 */
const LOGIC_KEYS = ["when", "visibleWhen", "verbs", "useItem", "useItemDefault", "blocked", "dialogueId"] as const;
type LogicKey = (typeof LOGIC_KEYS)[number];
/** Distributive: in a union (the exits) each variant keeps its fields. */
type Placed<T> = T extends unknown ? Omit<T, LogicKey> : never;

/** Walls and atmosphere entries have no id of their own: in the document they carry that of their position in the scene. */
export type DocWall = Placed<GameSceneWall> & { id: string };
export type DocAtmosphere = Placed<SceneAtmosphere> & { id: string };

export interface DocLighting extends Omit<SceneLighting, "lights"> {
  lights?: Placed<SceneLight>[];
}

/** The part of a scene that can be placed: what the editor changes, and what will go to the layout JSON. */
export interface SceneDoc {
  id: string;
  label: string;
  background: string;
  playerSpawn: GameVec3;
  ground: GameSceneGround;
  walls: DocWall[];
  interactions: GameSceneInteractionFull[];
  transitions?: Placed<GameSceneTransition>[];
  hotspots?: Placed<GameSceneHotspot>[];
  npcs?: Placed<GameSceneNpc>[];
  /** The `initialItems` without their condition. */
  items?: PlacedSceneItem[];
  overlays?: Placed<SceneOverlay>[];
  lighting?: DocLighting;
  camera?: SceneCameraConfig;
  depthScale?: SceneDepthScale;
  planes?: Placed<ScenePlane>[];
  atmosphere?: DocAtmosphere[];
}

const clone = <T>(value: T): T => structuredClone(value);

function placed<T extends object>(entity: T): Placed<T> {
  const out = { ...entity } as Record<string, unknown>;
  for (const key of LOGIC_KEYS) delete out[key];
  return clone(out) as Placed<T>;
}

function logicOf(entity: object | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!entity) return out;
  for (const key of LOGIC_KEYS) if (key in entity) out[key] = (entity as Record<string, unknown>)[key];
  return out;
}

const indexId = (prefix: string, i: number) => `${prefix}-${i}`;
const withIndexId = <T extends object>(prefix: string) => (entity: T, i: number) => ({ id: indexId(prefix, i), ...placed(entity) });
function withoutId<T extends { id: string }>(entity: T): Omit<T, "id"> {
  const out = { ...entity } as Partial<T>;
  delete out.id;
  return out as Omit<T, "id">;
}

const maybe = <T, U>(value: T[] | undefined, map: (v: T, i: number) => U): U[] | undefined => value?.map(map);

/** The part of `config` that can be placed, without logic. Pure: it shares no objects with `config`. */
export function docFromScene(config: GameSceneConfig): SceneDoc {
  const lighting = config.lighting && { ...clone(config.lighting), lights: maybe(config.lighting.lights, placed) };
  if (lighting && !config.lighting!.lights) delete lighting.lights;
  return dropUndefined({
    id: config.id,
    label: config.label,
    background: config.background,
    playerSpawn: clone(config.playerSpawn),
    ground: clone(config.ground),
    walls: config.walls.map(withIndexId<GameSceneWall>("wall")),
    interactions: clone(config.interactions ?? []),
    transitions: maybe(config.transitions, placed),
    hotspots: maybe(config.hotspots, placed),
    npcs: maybe(config.npcs, placed),
    items: maybe(config.initialItems, (e) => clone(e.item)),
    overlays: maybe(config.overlays, placed),
    lighting,
    camera: clone(config.camera),
    depthScale: clone(config.depthScale),
    planes: maybe(config.planes, placed),
    atmosphere: maybe(config.atmosphere, withIndexId<SceneAtmosphere>("atmosphere")),
  });
}

/** Logic fields of each type of entity. */
type LogicOf<T> = Partial<Pick<T, Extract<keyof T, LogicKey>>>;

/**
 * The logic of a scene (ADR-0018), by entity id: what is written in TS next to its layout JSON. Walls and atmosphere, by position (`wall-0`,
 * `atmosphere-2`), as in the document.
 */
export interface SceneLogic {
  id: string;
  onEnter?: GameSceneConfig["onEnter"];
  music?: GameSceneConfig["music"];
  walls?: Record<string, LogicOf<GameSceneWall>>;
  transitions?: Record<string, LogicOf<GameSceneTransition>>;
  hotspots?: Record<string, LogicOf<GameSceneHotspot>>;
  npcs?: Record<string, LogicOf<GameSceneNpc>>;
  items?: Record<string, LogicOf<SceneInitialItem>>;
  overlays?: Record<string, LogicOf<SceneOverlay>>;
  lights?: Record<string, LogicOf<SceneLight>>;
  planes?: Record<string, LogicOf<ScenePlane>>;
  atmosphere?: Record<string, LogicOf<SceneAtmosphere>>;
}
type LogicCollection = Exclude<keyof SceneLogic, "id" | "onEnter" | "music">;

/** The entities with logic, by id; those without any do not appear. */
function logicById<T extends object>(list: T[] | undefined, idOf: (e: T, i: number) => string): Record<string, Record<string, unknown>> | undefined {
  const out: Record<string, Record<string, unknown>> = {};
  list?.forEach((e, i) => {
    const logic = logicOf(e);
    if (Object.keys(logic).length) out[idOf(e, i)] = logic;
  });
  return Object.keys(out).length ? out : undefined;
}
const byOwnId = (e: { id: string }) => e.id;

/** The logic of `config` (what `docFromScene` leaves out). */
export function logicFromScene(config: GameSceneConfig): SceneLogic {
  return dropUndefined({
    id: config.id,
    onEnter: config.onEnter,
    music: config.music,
    walls: logicById(config.walls, (_, i) => indexId("wall", i)),
    transitions: logicById(config.transitions, byOwnId),
    hotspots: logicById(config.hotspots, byOwnId),
    npcs: logicById(config.npcs, byOwnId),
    items: logicById(config.initialItems, (e) => e.item.id),
    overlays: logicById(config.overlays, byOwnId),
    lights: logicById(config.lighting?.lights, byOwnId),
    planes: logicById(config.planes, byOwnId),
    atmosphere: logicById(config.atmosphere, (_, i) => indexId("atmosphere", i)),
  }) as SceneLogic;
}

/** Each entity of the document with its logic. Any logic the document brings is dropped: only `logic` counts. */
function join<D extends { id: string }, S>(docs: D[], logic: Record<string, object> | undefined, keepId = true): S[] {
  return docs.map((d) => ({ ...placed(keepId ? d : withoutId(d)), ...logic?.[d.id] }) as unknown as S);
}

/**
 * The scene: what `doc` places and the logic of `logic` (conditions, scripts, dialogues, `onEnter`, music). A condition changed in the document does
 * not reach the scene.
 */
export function sceneFromLayout(logic: SceneLogic, doc: SceneDoc): GameSceneConfig {
  if (logic.id !== doc.id) throw new Error(`La lógica de ${logic.id} no es la de ${doc.id}`);
  const lighting = doc.lighting && { ...clone(doc.lighting), lights: doc.lighting.lights && join<Placed<SceneLight>, SceneLight>(doc.lighting.lights, logic.lights) };
  if (lighting && !doc.lighting!.lights) delete lighting.lights;
  return dropUndefined({
    id: doc.id,
    label: doc.label,
    background: doc.background,
    playerSpawn: clone(doc.playerSpawn),
    ground: clone(doc.ground),
    walls: join<DocWall, GameSceneWall>(doc.walls, logic.walls, false),
    interactions: clone(doc.interactions),
    transitions: doc.transitions && join<Placed<GameSceneTransition>, GameSceneTransition>(doc.transitions, logic.transitions),
    hotspots: doc.hotspots && join<Placed<GameSceneHotspot>, GameSceneHotspot>(doc.hotspots, logic.hotspots),
    npcs: doc.npcs && join<Placed<GameSceneNpc>, GameSceneNpc>(doc.npcs, logic.npcs),
    initialItems: doc.items?.map((item) => ({ item: clone(item), ...logic.items?.[item.id] })),
    overlays: doc.overlays && join<Placed<SceneOverlay>, SceneOverlay>(doc.overlays, logic.overlays),
    lighting,
    camera: clone(doc.camera),
    depthScale: clone(doc.depthScale),
    planes: doc.planes && join<Placed<ScenePlane>, ScenePlane>(doc.planes, logic.planes),
    atmosphere: doc.atmosphere && join<DocAtmosphere, SceneAtmosphere>(doc.atmosphere, logic.atmosphere, false),
    onEnter: logic.onEnter,
    music: logic.music,
  });
}

/** The same with the logic of a whole scene. `applyDoc(s, docFromScene(s))` is `s`. */
export const applyDoc = (config: GameSceneConfig, doc: SceneDoc): GameSceneConfig => sceneFromLayout(logicFromScene(config), doc);

/** A warning about joining the logic with the layout JSON. */
export interface LayoutIssue {
  code: "layout-orphan-logic";
  sceneId: string;
  message: string;
}

const DOC_LISTS: Record<LogicCollection, (doc: SceneDoc) => { id: string }[] | undefined> = {
  walls: (d) => d.walls, transitions: (d) => d.transitions, hotspots: (d) => d.hotspots, npcs: (d) => d.npcs,
  items: (d) => d.items, overlays: (d) => d.overlays, lights: (d) => d.lighting?.lights, planes: (d) => d.planes,
  atmosphere: (d) => d.atmosphere,
};

/** Logic written for an entity that is not in the JSON (it would be lost without a warning: an id changed in the editor). */
export function validateLayout(logic: SceneLogic, doc: SceneDoc): LayoutIssue[] {
  const issues: LayoutIssue[] = [];
  for (const collection of Object.keys(DOC_LISTS) as LogicCollection[]) {
    const ids = new Set((DOC_LISTS[collection](doc) ?? []).map((e) => e.id));
    for (const id of Object.keys(logic[collection] ?? {})) {
      if (!ids.has(id)) issues.push({ code: "layout-orphan-logic", sceneId: doc.id, message: `${collection}.${id} tiene lógica en TS y no está en el JSON de ${doc.id}` });
    }
  }
  return issues;
}

/** Removes the first-level keys without a value: a missing optional field is still missing. */
function dropUndefined<T extends object>(value: T): T {
  for (const key of Object.keys(value)) if ((value as Record<string, unknown>)[key] === undefined) delete (value as Record<string, unknown>)[key];
  return value;
}

/** Type of each element of the hierarchy. */
export type EntityKind =
  | "scene" | "background" | "spawn" | "ground" | "wall" | "interaction" | "transition" | "hotspot" | "npc"
  | "item" | "overlay" | "light" | "particles" | "shadow-wall" | "camera" | "depth-scale" | "plane" | "atmosphere"
  | "lighting" | "player-light" | "character-surface";

/** Of the whole adventure, not of the scene (layout/game.json): the flashlight and David's surface. */
export const GLOBAL_KINDS: ReadonlySet<EntityKind> = new Set(["player-light", "character-surface"]);

/** An element of the editor's hierarchy. */
export interface DocEntity {
  kind: EntityKind;
  id: string;
  /** To show: the i18n key (`label`, `name`) if it has one; if not, the id. */
  name: string;
  /** Id of the parent: the scene, or the plane it belongs to (`plane`). */
  parent: string | null;
  /** World position, if it has one. */
  position?: GameVec3;
}

/** A flat list of the document for the hierarchy, in a stable order. */
export function entities(doc: SceneDoc): DocEntity[] {
  const root = doc.id;
  const out: DocEntity[] = [{ kind: "scene", id: root, name: doc.label, parent: null }];
  const add = (kind: EntityKind, id: string, extra: { name?: string; plane?: string; position?: GameVec3 } = {}) =>
    out.push({ kind, id, name: extra.name ?? id, parent: extra.plane ?? root, ...(extra.position ? { position: extra.position } : {}) });

  add("background", "background");
  if (doc.lighting) add("lighting", "lighting");
  add("spawn", "spawn", { position: doc.playerSpawn });
  add("ground", "ground");
  for (const w of doc.walls) add("wall", w.id, { position: w.position });
  for (const plane of doc.planes ?? []) add("plane", plane.id);
  for (const i of doc.interactions) add("interaction", i.id, { name: i.label, position: i.position });
  for (const t of doc.transitions ?? []) add("transition", t.id, { plane: t.plane, position: t.position });
  for (const h of doc.hotspots ?? []) add("hotspot", h.id, { name: h.label, plane: h.plane, position: h.position });
  for (const n of doc.npcs ?? []) add("npc", n.id, { name: n.name, position: n.position });
  for (const item of doc.items ?? []) add("item", item.id, { name: item.name, plane: item.plane, position: item.worldPosition });
  for (const o of doc.overlays ?? []) add("overlay", o.id);
  for (const l of doc.lighting?.lights ?? []) add("light", l.id, { position: l.position });
  for (const p of doc.lighting?.particles ?? []) add("particles", p.id, { position: p.position });
  for (const s of doc.lighting?.shadowWalls ?? []) add("shadow-wall", s.id);
  if (doc.camera) add("camera", "camera");
  if (doc.depthScale) add("depth-scale", "depth-scale");
  for (const a of doc.atmosphere ?? []) add("atmosphere", a.id, { name: a.group });
  return out;
}


const LOGIC_COLLECTION: Partial<Record<EntityKind, LogicCollection>> = {
  wall: "walls", transition: "transitions", hotspot: "hotspots", npc: "npcs", item: "items", overlay: "overlays",
  light: "lights", plane: "planes", atmosphere: "atmosphere",
};

/** The logic written in `scenes.ts` for an entity (conditions, verbs, scripts), if it has any. */
export function logicFor(logic: SceneLogic | undefined, kind: EntityKind, id: string): Record<string, unknown> | undefined {
  const collection = LOGIC_COLLECTION[kind];
  return collection ? (logic?.[collection] as Record<string, Record<string, unknown>> | undefined)?.[id] : undefined;
}
