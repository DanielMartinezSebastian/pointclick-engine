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

/** Une cada entidad del documento con la lógica de la de la escena con el mismo id. Las nuevas no tienen lógica. */
function joinById<D extends { id: string }, S extends { id: string }>(docs: D[], source: S[] | undefined): S[] {
  const byId = new Map((source ?? []).map((s) => [s.id, s]));
  // Lo que traiga el documento de lógica se descarta: solo vale la de la escena.
  return docs.map((d) => ({ ...placed(d), ...logicOf(byId.get(d.id)) }) as unknown as S);
}

/** Igual, para lo que se identifica por posición (`wall-0`, `atmosphere-2`). */
function joinByIndex<D extends { id: string }, S extends object>(prefix: string, docs: D[], source: S[] | undefined): S[] {
  const byId = new Map((source ?? []).map((s, i) => [indexId(prefix, i), s]));
  return docs.map((d) => ({ ...placed(withoutId(d)), ...logicOf(byId.get(d.id)) }) as unknown as S);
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

/**
 * La escena con lo colocable de `doc` y la lógica de `config` (condiciones, guiones, diálogos, `onEnter`,
 * música). Una condición cambiada en el documento no llega a la escena. `applyDoc(s, docFromScene(s))` es `s`.
 */
export function applyDoc(config: GameSceneConfig, doc: SceneDoc): GameSceneConfig {
  const itemWhen = new Map((config.initialItems ?? []).map((e) => [e.item.id, e]));
  const lighting = doc.lighting && { ...clone(doc.lighting), lights: doc.lighting.lights && joinById(doc.lighting.lights, config.lighting?.lights) };
  if (lighting && !doc.lighting!.lights) delete lighting.lights;
  return dropUndefined({
    ...config,
    id: doc.id,
    label: doc.label,
    background: doc.background,
    playerSpawn: clone(doc.playerSpawn),
    ground: clone(doc.ground),
    walls: joinByIndex("wall", doc.walls, config.walls),
    interactions: clone(doc.interactions),
    transitions: doc.transitions && joinById(doc.transitions, config.transitions),
    hotspots: doc.hotspots && joinById(doc.hotspots, config.hotspots),
    npcs: doc.npcs && joinById(doc.npcs, config.npcs),
    initialItems: doc.items?.map((item) => {
      const when = itemWhen.get(item.id)?.when;
      return when === undefined ? { item: clone(item) } : { item: clone(item), when };
    }),
    overlays: doc.overlays && joinById(doc.overlays, config.overlays),
    lighting,
    camera: clone(doc.camera),
    depthScale: clone(doc.depthScale),
    planes: doc.planes && joinById(doc.planes, config.planes),
    atmosphere: doc.atmosphere && joinByIndex("atmosphere", doc.atmosphere, config.atmosphere),
  });
}

/** Quita las claves de primer nivel sin valor: un campo opcional ausente sigue ausente. */
function dropUndefined<T extends object>(value: T): T {
  for (const key of Object.keys(value)) if ((value as Record<string, unknown>)[key] === undefined) delete (value as Record<string, unknown>)[key];
  return value;
}

/** Tipo de cada elemento de la jerarquía. */
export type EntityKind =
  | "scene" | "background" | "spawn" | "ground" | "wall" | "interaction" | "transition" | "hotspot" | "npc"
  | "item" | "overlay" | "light" | "particles" | "shadow-wall" | "camera" | "depth-scale" | "plane" | "atmosphere";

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

