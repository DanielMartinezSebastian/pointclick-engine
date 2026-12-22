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
 * Lo que no se coloca: condiciones, guiones y diálogos (21.01, ADR-0018). Siempre sale de la escena escrita
 * en código, como `withContent` en `adventure-content/lighting-rig.ts`; el documento no lo lleva.
 */
const LOGIC_KEYS = ["when", "visibleWhen", "verbs", "useItem", "useItemDefault", "blocked", "dialogueId"] as const;
type LogicKey = (typeof LOGIC_KEYS)[number];
/** Distributiva: en una unión (las salidas) cada variante conserva sus campos. */
type Placed<T> = T extends unknown ? Omit<T, LogicKey> : never;

/** Paredes y entradas de atmósfera no tienen id propio: en el documento llevan el de su posición en la escena. */
export type DocWall = Placed<GameSceneWall> & { id: string };
export type DocAtmosphere = Placed<SceneAtmosphere> & { id: string };

export interface DocLighting extends Omit<SceneLighting, "lights"> {
  lights?: Placed<SceneLight>[];
}

/** La parte colocable de una escena: lo que el editor cambia y lo que irá al JSON de colocación (21.03). */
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
  /** Los `initialItems` sin su condición. */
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

/** La parte colocable de `config`, sin lógica. Pura: no comparte objetos con `config`. */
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
    interactions: clone(config.interactions),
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

/** Campos de lógica de cada tipo de entidad. */
type LogicOf<T> = Partial<Pick<T, Extract<keyof T, LogicKey>>>;

/**
 * La lógica de una escena (21.03, ADR-0018), por id de entidad: lo que se escribe en TS junto a su JSON de
 * colocación. Paredes y atmósfera, por posición (`wall-0`, `atmosphere-2`), como en el documento.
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

/** Las entidades con lógica, por id; las que no tienen ninguna no aparecen. */
function logicById<T extends object>(list: T[] | undefined, idOf: (e: T, i: number) => string): Record<string, Record<string, unknown>> | undefined {
  const out: Record<string, Record<string, unknown>> = {};
  list?.forEach((e, i) => {
    const logic = logicOf(e);
    if (Object.keys(logic).length) out[idOf(e, i)] = logic;
  });
  return Object.keys(out).length ? out : undefined;
}
const byOwnId = (e: { id: string }) => e.id;

/** La lógica de `config` (lo que `docFromScene` deja fuera). */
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

/** Cada entidad del documento con su lógica. Lo que traiga el documento de lógica se descarta: solo vale `logic`. */
function join<D extends { id: string }, S>(docs: D[], logic: Record<string, object> | undefined, keepId = true): S[] {
  return docs.map((d) => ({ ...placed(keepId ? d : withoutId(d)), ...logic?.[d.id] }) as unknown as S);
}

/**
 * La escena: lo colocable de `doc` y la lógica de `logic` (condiciones, guiones, diálogos, `onEnter`, música).
 * Una condición cambiada en el documento no llega a la escena.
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

/** Lo mismo con la lógica de una escena entera. `applyDoc(s, docFromScene(s))` es `s`. */
export const applyDoc = (config: GameSceneConfig, doc: SceneDoc): GameSceneConfig => sceneFromLayout(logicFromScene(config), doc);

/** Un aviso de la unión de la lógica con el JSON de colocación. */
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

/** Lógica escrita para una entidad que no está en el JSON (se perdería sin avisar: un id cambiado en el editor). */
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

/** Quita las claves de primer nivel sin valor: un campo opcional ausente sigue ausente. */
function dropUndefined<T extends object>(value: T): T {
  for (const key of Object.keys(value)) if ((value as Record<string, unknown>)[key] === undefined) delete (value as Record<string, unknown>)[key];
  return value;
}

/** Tipo de cada elemento de la jerarquía. */
export type EntityKind =
  | "scene" | "background" | "spawn" | "ground" | "wall" | "interaction" | "transition" | "hotspot" | "npc"
  | "item" | "overlay" | "light" | "particles" | "shadow-wall" | "camera" | "depth-scale" | "plane" | "atmosphere"
  | "lighting" | "player-light" | "character-surface";

/** De toda la aventura, no de la escena (layout/game.json): la linterna y la superficie de David. */
export const GLOBAL_KINDS: ReadonlySet<EntityKind> = new Set(["player-light", "character-surface"]);

/** Un elemento de la jerarquía del editor. */
export interface DocEntity {
  kind: EntityKind;
  id: string;
  /** Para mostrar: la clave de i18n (`label`, `name`) si la tiene, si no el id. */
  name: string;
  /** Id del padre: la escena, o el plano al que pertenece (`plane`). */
  parent: string | null;
  /** Posición en mundo, si la tiene. */
  position?: GameVec3;
}

/** Lista plana del documento para la jerarquía, en orden estable. */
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

/** La lógica escrita en `scenes.ts` para una entidad (condiciones, verbos, guiones), si tiene. */
export function logicFor(logic: SceneLogic | undefined, kind: EntityKind, id: string): Record<string, unknown> | undefined {
  const collection = LOGIC_COLLECTION[kind];
  return collection ? (logic?.[collection] as Record<string, Record<string, unknown>> | undefined)?.[id] : undefined;
}
