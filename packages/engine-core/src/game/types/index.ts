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
   * Zona transitable fiel al dibujo (20.12), opcional: polígono en (x, z) de mundo, dentro del
   * rectángulo, con agujeros opcionales. Los pies del jugador no salen de ella: `findPath` la
   * respeta y el renderer pone colisión en sus bordes. Sin ella, todo el rectángulo.
   */
  walkable?: GameSceneWalkable;
  /** Partes del suelo con algo suyo: cerradas a ratos, con un guion al pisarlas, o más altas. */
  areas?: GroundArea[];
  /**
   * Unidades por segundo del jugador en x y en z. Por defecto `[7, 21]`: con la cámara fija, inclinada, el fondo se ve
   * aplastado y en z hay que andar más. Con una cámara propia, lo natural es la misma en los dos.
   */
  walkSpeed?: GameVec2;
}

/** Una zona del suelo (ADR-0025). Cada propiedad es independiente; pueden solaparse. */
export interface GroundArea {
  id: string;
  /** Contorno en (x, z) de mundo. */
  outline: GameVec2[];
  /** Solo existe mientras se cumple. */
  when?: Condition;
  /** No se puede pisar: las rutas la rodean y quien va con teclado se para en su borde. */
  blocked?: boolean;
  /** Lo que sube (o baja) sobre `ground.y`: una tarima, un foso o una cuesta. Si se solapan, manda la última. */
  height?: number | GroundSlope;
  /**
   * Un puente: es otro piso, y por debajo se sigue pasando. Se sube por donde su borde queda a la altura del suelo (una
   * rampa, una tarima) o de otro puente.
   */
  bridge?: boolean;
  /** El puente (su `id`) en el que está esta zona: una trampa o una valla ahí arriba no cuentan para quien pasa por debajo. */
  on?: string;
  /** Guion al entrar andando. Corta lo que se estuviera haciendo; aparecer dentro no cuenta. */
  onEnter?: Branch[];
}

/** Una cuesta o una escalera: sube de `heights[0]` en `from` a `heights[1]` en `to`. */
export interface GroundSlope {
  from: GameVec2;
  to: GameVec2;
  heights: [number, number];
}

/** Opciones de `ScenePlane.castShadow` (ADR-0017). */
export interface ScenePlaneShadow {
  lights?: string[];
  softness?: number;
  strength?: number;
  /**
   * Silueta de la sombra (>= 3 puntos en [0, 1], coordenadas del encuadre): sustituye al alfa de
   * la imagen o de la máscara del plano. Para piezas cuya imagen trae más de lo que tapa (un marco
   * pintado con la hoja de la puerta y un trozo de pared).
   */
  silhouette?: PlaneMask;
}

/** Polígono transitable en (x, z) de mundo: contorno y agujeros (muebles, rocas sueltas). */
export interface GameSceneWalkable {
  outline: GameVec2[];
  holes?: GameVec2[][];
  /**
   * Lo que se separa del borde el jugador al andar con teclado o joystick, en x y en z. Por defecto, su media anchura
   * (`WALKABLE_CLEARANCE`). Bájalo si el suelo trazado ya cuenta con ella o tiene pasos estrechos.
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
   * El muro solo existe (física y caminos) mientras se cumple; sin `when`, siempre. Para huecos
   * que se abren con el estado: la puerta de la habitación, cerrada hasta repararla (`activeWalls`).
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
  /** Plano de la escena (`ScenePlane.id`) al que pertenece: se desplaza con su parallax. */
  plane?: string;
  /** Proyecta sombra con las luces si la escena tiene `lighting.spriteShadows`. Por defecto no. */
  castShadow?: boolean;
  /** `false`: solo le llega el ambiente, ninguna luz (ADR-0020). Por defecto sí. */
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
  /** Override del SFX por defecto al hacer drop en esta interacción concreta. */
  dropSoundUrl?: string;
};

export type ItemDefinition = {
  id: string;
  name: string;
  spriteUrl: string;
  descriptionDialogKey?: string;
  interactionRules: Record<string, ItemInteractionRule>;
  defaultRule: ItemInteractionRule;
  /** Override del SFX por defecto al recoger este ítem. */
  pickupSoundUrl?: string;
  /** Override del SFX por defecto al soltar este ítem. */
  dropSoundUrl?: string;
  /** Ramas condicionales para combinar este ítem con otro por id. */
  combine?: Record<string, Branch[]>;
  /** Ramas al usar el ítem desde el inventario (`inventory:use`): encender una linterna, leer una nota. */
  use?: Branch[];
  /** Otros verbos sobre el ítem en el inventario (`inventory:interact`): mirarlo, abrirlo. */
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
  /** Override del SFX por defecto al disparar esta transición. */
  triggerSoundUrl?: string;
  /**
   * Condicion para que la transicion ocurra (todos los tipos). Sin ella, siempre ocurre.
   * Si no se cumple no hay cambio de escena y, si existe, corre `blocked`.
   */
  when?: Condition;
  /** Guion que corre al intentar la transicion sin cumplir `when`. */
  blocked?: Script;
  /** Plano de la escena (`ScenePlane.id`) al que pertenece la zona: se desplaza con su parallax. */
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
/** Un verbo: los de fábrica o los que declare el juego (`GameRuntimeConfig.verbs`). */
export type Verb = BuiltInVerb | (string & {});

/** Un verbo del juego. El orden de la lista es el de preferencia y el del menú. */
export interface GameVerb {
  id: Verb;
  /** Clave de i18n de su nombre. Por defecto, `engine.verb.<id>`. */
  label?: string;
  /** Lo que pasa si aquello a lo que se aplica no dice nada («No puedo abrir eso»). Sin ello, `hotspot:noAction`. */
  fallback?: Branch[];
}

/** Ramas por ítem de un verbo con dos cosas («dar X a Y»); `"*"`, cualquier otro ítem. */
export type ItemBranches = Record<string, Branch[]>;

/** Cómo se cruza un hotspot andando (`GameSceneHotspot.walkInto`). */
export interface HotspotWalkInto {
  /** Verbo que corre. Por defecto, `use`. */
  verb?: Verb;
  /** El umbral. Por defecto valen dos sitios: `approach` y el pie del hotspot, a todo su ancho. Fuera del suelo, cuenta el punto pisable más cercano. */
  at?: GameVec3;
  /** Lo lejos que puede quedar el umbral, a cada lado en x y en z. Por defecto, `WALK_INTO_REACH`. */
  reach?: GameVec2;
  /** Hacia dónde hay que andar. Por defecto, hacia la puerta y fuera del suelo. */
  facing?: NpcFacing;
}

export interface GameSceneHotspot {
  id: string;
  /** Clave de i18n. */
  label: string;
  position: GameVec3;
  halfSize: GameVec3;
  rotationY?: number;
  visibleWhen?: Condition;
  hasCollision?: boolean;
  /** Punto al que camina el jugador antes de actuar. Sin el, actua desde donde esta. */
  approach?: GameVec3;
  /** Hacia dónde se gira el jugador al llegar a `approach` (`act.face`). Sin ella, mira hacia donde andaba. */
  approachFacing?: NpcFacing;
  /** Se para justo en `approach`, aunque quede pegado al borde del suelo o fuera de él; sin ello se aparta del borde. */
  approachExact?: boolean;
  /**
   * Se usa también al cruzarlo andando con teclado o joystick (puertas, salidas): corre el mismo verbo que un clic.
   * `true` toma `approach` como umbral y se cruza al empujar hacia la puerta desde el borde del suelo.
   */
  walkInto?: boolean | HotspotWalkInto;
  verbs?: Partial<Record<Verb, Branch[]>>;
  /** El verbo de un clic, si tiene algo que hacer; por defecto, el primero de la lista del juego que lo tenga. */
  defaultVerb?: Verb;
  /** Verbos con un ítem: `{ give: { banana: [...], "*": [...] } }`. */
  withItem?: Partial<Record<Verb, ItemBranches>>;
  /** Ramas por itemId al usar un item del inventario sobre el hotspot: lo mismo que `withItem.use`. */
  useItem?: Record<string, Branch[]>;
  /** Ramas para un item sin regla propia en `useItem`. */
  useItemDefault?: Branch[];
  /** Plano de la escena (`ScenePlane.id`) al que pertenece: su caja sigue a la imagen del plano. */
  plane?: string;
}

/** Hacia donde mira un NPC en reposo. */
export type NpcFacing = "north" | "south" | "west" | "east";

/** Personaje de la escena con el que se puede hablar. Se proyecta a hotspot (`npcToHotspot`). */
export interface GameSceneNpc {
  id: string;
  /** Clave de i18n. */
  name: string;
  /** Id de un personaje registrado en el viewport (prop `characters`). */
  characterId: string;
  position: GameVec3;
  facing?: NpcFacing;
  /** Altura fija del lienzo del personaje en mundo; independiente de la escala del jugador. */
  height?: number;
  /** Suelo propio para caminar por guion (p. ej. otra planta del mismo fondo). */
  navigationGround?: GameSceneGround;
  /** Separación del borde al planificar la ruta; por defecto la del jugador (0.7). */
  navigationPadding?: number;
  /** Velocidad de un NPC que camina por guion sin ser acompañante. */
  moveSpeed?: number;
  visibleWhen?: Condition;
  /** Si no se cumple, el NPC sigue ahí (se le puede hablar) pero su sprite no se pinta: lo hace un sprite de escena. */
  drawnWhen?: Condition;
  /** Si no se cumple, el NPC se ve pero no se puede pulsar: el clic llega a lo que tenga detrás. */
  clickableWhen?: Condition;
  hasCollision?: boolean;
  approach?: GameVec3;
  /** Hacia dónde se gira el jugador al llegar a `approach`, como en un hotspot. */
  approachFacing?: NpcFacing;
  /**
   * Caja clicable del NPC: semi-extensiones y desplazamiento de su centro respecto a `position`.
   * Por defecto cubre un sprite del tamano por defecto, de los pies a la cabeza.
   */
  clickBox?: { halfSize: GameVec3; offset?: GameVec3 };
  /** Atajo: hablar inicia este diálogo. Equivale a `verbs.talk = [{ do: [{ startDialogue }] }]`. */
  dialogueId?: string;
  /** Proyecta sombra si la escena tiene `lighting.spriteShadows`. Por defecto sí; `false` para quitarla. */
  castShadow?: boolean;
  /** `false`: solo le llega el ambiente, ninguna luz (ADR-0020). Por defecto sí. */
  receivesLight?: boolean;
  /** Verbos e ítems, igual que un hotspot. `verbs.talk` explícito gana sobre `dialogueId`. */
  verbs?: Partial<Record<Verb, Branch[]>>;
  defaultVerb?: Verb;
  withItem?: Partial<Record<Verb, ItemBranches>>;
  useItem?: Record<string, Branch[]>;
  /** Ramas para un item sin regla propia en `useItem`, igual que en un hotspot. */
  useItemDefault?: Branch[];
  /**
   * Acompañante: sigue al jugador (empieza a su lado al entrar en la escena) y anda con sus clips por dirección
   * cuando se aleja más de `distance` (unidades de mundo; por defecto 2,5). `act.npcWalkTo` lo manda a otro sitio.
   * Su `position` solo cuenta si el jugador no está. Con `park`, en lugar de seguirlo a `distance` se coloca en
   * un sitio al azar cerca de él (dentro de `park.zones`) y, al llegar, se gira hacia el jugador.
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
  /** Hotspots con verbos narrativos. */
  hotspots?: GameSceneHotspot[];
  /** NPCs de la escena. `toRuntimeScene` los proyecta además a `hotspots`. */
  npcs?: GameSceneNpc[];
  /**
   * Items colocados iniciales, sembrados una vez por escena al entrar. Cada item
   * se incluye solo si su `when` se cumple en ese momento (sin `when`, siempre).
   */
  initialItems?: SceneInitialItem[];
  /**
   * Ramas de entrada: en cada entrada a la escena corre el guion de la primera que se cumple.
   * Al evaluarse, la escena ya cuenta como visitada: para "solo la primera vez" usa un flag
   * (`not(flag(...))` y `setFlag` en el guion), no `not(visited(...))`.
   */
  onEnter?: Branch[];
  /**
   * Capas de imagen del mismo encuadre que el fondo, pintadas encima de el y debajo de
   * items, NPCs y jugador, en el orden del array. Solo se ven las que cumplen `when`.
   */
  overlays?: SceneOverlay[];
  /** Luz de la escena (ADR-0012). Sin ella, la escena se ve sin iluminar, como siempre. */
  lighting?: SceneLighting;
  /** Efectos de camara de la escena (ADR-0012). */
  camera?: SceneCameraConfig;
  /** Escala de los personajes por profundidad. Sin ella, la escala global del renderer. */
  depthScale?: SceneDepthScale;
  /** Planos con profundidad, huecos y orden por los pies (ADR-0015). */
  planes?: ScenePlane[];
  /**
   * Objetos animados del encuadre (los "objetos" de un juego tipo SCUMM): animaciones por nombre que se
   * reproducen solas o con `act.animate`, ordenados con los personajes por `baseZ`.
   */
  sprites?: SceneSprite[];
  /**
   * Arte de píxel: personajes y objetos a su tamaño de imagen sobre la rejilla de píxeles del juego
   * (`scale` = píxeles del fondo por píxel del juego), sin el escorzo de la cámara. Sin él, a la escala
   * por profundidad de siempre.
   */
  pixelArt?: ScenePixelArt;
  /**
   * Escenas del mismo dibujo (una sala con dos niveles separados, por ejemplo): pasar de una a otra con el mismo grupo
   * no baja la cortina de fundido. Sin él, cada cambio de escena la baja.
   */
  curtainGroup?: string;
  /**
   * Qué hotspot recibe un clic cuando varios se solapan. "nearest" (por defecto): el más cercano a la cámara.
   * "listOrder": el primero de `hotspots`, como las listas de ratón de las aventuras clásicas en 2D, donde las cajas
   * son coplanares y la profundidad no decide nada.
   */
  hotspotPick?: "nearest" | "listOrder";
  /**
   * Atmosfera por grupo de planos (ADR-0016): niebla, tinte, exposicion, saturacion y noche.
   * Por grupo vale la primera entrada cuyo `when` se cumple; sin ninguna, el grupo se ve tal cual.
   */
  atmosphere?: SceneAtmosphere[];
  /**
   * Clima de pantalla (ADR-0023): niebla en movimiento, lluvia, nieve, ceniza, haces de luz y
   * relámpagos. Vale la primera entrada cuyo `when` se cumple; sin ninguna, cielo despejado.
   */
  weather?: SceneWeather[];
}

/** Niebla animada de pantalla: bancos de bruma que derivan con el viento (no es `SceneFog`, que es por distancia). */
export interface WeatherMist {
  color: HexColor;
  /** En [0, 1]: opacidad máxima de la bruma. */
  density: number;
  /** > 0. Tamaño de los bancos: mayor, bancos más grandes. Por defecto 1. */
  scale?: number;
  /** En [0, 1]: hasta qué altura de la pantalla sube (0.3 es un manto a ras de suelo). Por defecto 1. */
  height?: number;
}

/**
 * Precipitación: `rain` (trazos rápidos), `snow` (copos que se mecen) o `ash` (motas grises que
 * caen lentas). El viento (`SceneWeatherEntry.wind`) la inclina.
 */
export interface WeatherPrecipitation {
  kind: "rain" | "snow" | "ash";
  /** En [0, 1]: cuánta cae. */
  intensity: number;
  /** > 0. Multiplica la velocidad de caída. Por defecto 1. */
  speed?: number;
  /** Color de la precipitación. Por defecto, el de cada tipo. */
  color?: HexColor;
}

/** Haces de luz que atraviesan la pantalla en diagonal (sol entre nubes, farolas con bruma). */
export interface WeatherShafts {
  color: HexColor;
  /** En [0, 1]: lo visibles que son. */
  strength: number;
  /** Inclinación en grados desde la vertical (-60 a 60). Por defecto 25. */
  angle?: number;
}

/** Relámpagos: destellos de pantalla completa, deterministas con el reloj vivo. */
export interface WeatherLightning {
  color?: HexColor;
  /** En [0, 1]: cuánto aclara la pantalla en el pico. */
  strength: number;
  /** > 0. Segundos medios entre tormentas de destellos. Por defecto 9. */
  intervalSec?: number;
  seed?: number;
}

/** Una configuración de clima de una escena (ADR-0023). */
export interface SceneWeather {
  /** Sin `when`, siempre. Al cambiar de entrada, el renderer funde en torno a 1.5 s. */
  when?: Condition;
  mist?: WeatherMist;
  precipitation?: WeatherPrecipitation;
  shafts?: WeatherShafts;
  lightning?: WeatherLightning;
  /** En [-1, 1]: empuja bruma y precipitación (positivo, a la derecha). Por defecto 0. */
  wind?: number;
  /** Velo global del clima (cielo plomizo): `color` sobre toda la pantalla con opacidad `strength` en [0, 1]. */
  gloom?: { color: HexColor; strength: number };
}

/** Niebla por distancia de un grupo (ADR-0016). Ver `fogAmount`. */
export interface SceneFog {
  color: HexColor;
  /** En [0, 1]: cuanto se mezcla con `color` lo que esta en `far` o mas lejos. */
  density: number;
  /** Distancia (`-depth`) donde empieza la niebla. Por defecto 0, el plano del fondo. */
  near?: number;
  /** Distancia (`-depth`) donde la niebla llega a `density`. Por defecto 1. */
  far?: number;
}

/** Atmosfera de un grupo de planos (`ScenePlane.group`), ADR-0016. */
export interface SceneAtmosphere {
  group: string;
  /** Sin `when`, siempre. Al cambiar de entrada, el renderer funde en torno a 1 s. */
  when?: Condition;
  fog?: SceneFog;
  /** Tinte: `strength` en [0, 1] mezcla el color multiplicado por `color`. */
  tint?: { color: HexColor; strength: number };
  /** Multiplica el color (> 0). Por defecto 1. */
  exposure?: number;
  /** 0 es gris, 1 el color tal cual (>= 0). Por defecto 1. */
  saturation?: number;
  /** En [0, 1]: mezcla con `nightImage` (o, sin ella, oscurece y enfria). Lo emisivo sigue brillando. */
  night?: number;
}

/** Color en hexadecimal: `#rgb` o `#rrggbb`. */
export type HexColor = string;

/**
 * Caracter de una luz (ADR-0015). La formula de cada perfil esta en `lightProfileAt`.
 * - `steady`: sin variacion (por defecto).
 * - `bulb`: bombilla: casi estable, con caidas breves y raras y un zumbido leve.
 * - `flame`: fuego, vela o candil: vaivén de intensidad, radio y posicion; se calienta al bajar.
 * - `led`: estable, con un parpadeo de PWM muy sutil opcional.
 */
export type LightProfile = "steady" | "bulb" | "flame" | "led";

/** Ajustes de un perfil de luz. Todos opcionales; cada perfil tiene sus valores por defecto. */
export interface LightProfileParams {
  /** >= 0. Cuanto varia la luz (ver `lightProfileAt`). */
  strength?: number;
  /** > 0. Multiplica la velocidad del perfil. Por defecto 1. */
  speed?: number;
  /** >= 0. Solo `flame`: temblor de posicion, en unidades de mundo. Por defecto 0.05. */
  jitter?: number;
  /** Semilla del ruido. Por defecto, un hash del `id` (dos velas no van sincronizadas). */
  seed?: number;
}

/** Luz de escena en coordenadas de mundo. La evalua `evaluateLight`. */
export interface SceneLight {
  id: string;
  /** `area`: un rectangulo vertical (de cara a la camara) que ilumina desde sus bordes. */
  kind: "point" | "spot" | "area";
  position: GameVec3;
  color: HexColor;
  /** >= 0. Aporte en el centro de la luz. */
  intensity: number;
  /** > 0. Distancia a la que el aporte cae a 0. */
  radius: number;
  /** Solo `spot`: hacia donde apunta (no hace falta normalizar). */
  direction?: GameVec3;
  /** Solo `spot`: apertura total del cono en radianes, en (0, π). Por defecto π/3. */
  angle?: number;
  /**
   * En [0, 1]. `spot`: fraccion del semiangulo que se difumina en el borde (por defecto 0.25).
   * `area`: fraccion de `radius` en la que la luz cae desde el borde del rectangulo (por defecto 1;
   * 0 es un borde duro).
   */
  softness?: number;
  /** Solo `area` (obligatorio): ancho (x) y alto (y) del rectangulo en mundo, centrado en `position`. */
  size?: [number, number];
  /**
   * > 0. Dureza de la caída: la caída suave de siempre elevada a `hardness`. 1 (por defecto) es la de siempre;
   * más de 1, la luz se concentra cerca de la fuente y cae antes (más contraste); menos de 1, llena más.
   */
  hardness?: number;
  /**
   * Si la tapan los planos con sombra y si proyecta sombras de sprites. Por defecto sí; `false` para una luz de
   * relleno que no debe hacer sombras (ADR-0020).
   */
  castShadows?: boolean;
  /**
   * A qué ilumina (ADR-0020), como la máscara de luces de otros motores: `scenery` el fondo y los planos,
   * `characters` al jugador y los NPCs, `items` los ítems colocados. Lo que falte, sí.
   */
  affects?: LightTargets;
  /** Caracter de la luz; sin el, `steady`. */
  profile?: LightProfile;
  profileParams?: LightProfileParams;
  /** Resplandor visible de la fuente; el renderer decide cómo dibujarlo y ocluirlo. */
  halo?: { strength: number; radius: number; omnidirectional?: boolean };
  /** Sin `when`, siempre encendida. */
  when?: Condition;
  /**
   * Grupos de planos a los que llega (ADR-0016). Sin ella, el fondo, los planos sin grupo y los
   * sprites (lo de siempre). Con ella, solo los planos de esos grupos, y el fondo, los planos sin
   * grupo y los sprites si incluye `"background"` (`lightReachesGroup`).
   */
  groups?: string[];
}

/** A qué ilumina una luz (`SceneLight.affects`). Lo que falte, sí. */
export interface LightTargets {
  scenery?: boolean;
  characters?: boolean;
  items?: boolean;
}
export type LightTarget = keyof LightTargets;

/** Luz general de la escena (la "oscuridad"). */
export interface SceneAmbientLight {
  color: HexColor;
  /** En [0, 1]: 0 es el fondo oscuro, 1 el fondo tal cual. */
  intensity: number;
}

/** Modelo de luz por capas de una escena (ADR-0012). */
/**
 * Una pared de la escena que recibe sombras (20.22, ADR-0017): sin ella cada píxel del fondo es suelo o
 * la pared del fondo. Coordenadas normalizadas del encuadre (origen arriba a la izquierda).
 */
export interface ShadowWall {
  id: string;
  /** La zona de la pared en la imagen. */
  mask: GameVec2[];
  /**
   * Su línea de pie, donde toca el suelo: una polilínea de izquierda a derecha. Las verticales de una
   * pared pintada son verticales en la imagen: el pie de un píxel es el punto de la línea justo debajo.
   */
  base: GameVec2[];
}

/** Partículas en un volumen de mundo. Las luces comparten el presupuesto de la escena. */
export interface SceneParticleEmitter {
  id: string;
  kind: "dust" | "embers" | "fireflies";
  position: GameVec3;
  /** Anchura, altura y profundidad del volumen. */
  spread: GameVec3;
  /** Entero de 0 a 128. */
  count: number;
  color: HexColor;
  /** Diámetro visible en unidades de mundo. */
  size: number;
  speed: number;
  opacity: number;
  seed?: number;
  /** Hasta dos partículas por emisor iluminan realmente fondos y sprites. */
  light?: { count: number; intensity: number; radius: number; halo?: boolean };
}

/**
 * Sombras de los sprites (personajes, NPCs e ítems con `castShadow`): cada luz que les llega con fuerza
 * proyecta su silueta en el suelo, lejos de la luz, y bajo los pies hay una sombra de contacto. La calcula
 * `spriteShadowCasts`.
 */
export interface SpriteShadowSettings {
  /** En [0, 1]: lo oscura que es la sombra de una luz que domina sobre el ambiente. Por defecto 0.75. */
  strength?: number;
  /** > 0. Multiplica la longitud de la sombra. Por defecto 1. */
  length?: number;
  /** En [0, 1]: cuánto se desvanece hacia la punta. Por defecto 0.5. */
  softness?: number;
  /** En [0, 1]: la sombra de contacto bajo los pies (0, sin ella). Por defecto 0.6. */
  contact?: number;
  /** Cuántas luces proyectan sombra por sprite (las que más aportan), 1 a 3. Por defecto 2. */
  maxLights?: number;
}

export interface SceneLighting {
  /**
   * Dónde se calculan la caída y el cono de las luces sobre el fondo y los planos (ADR-0022). `frame` (por
   * defecto): en el plano de la imagen, como un foco pintado. `world`: en 3D, sobre el punto del mundo que se ve en
   * cada píxel (suelo, `shadowWalls` y la superficie vertical de los planos con `baseZ`); un faro alumbra el suelo
   * de verdad. Necesita las sombras activas (calidad media o alta y algún plano con `castShadow`); si no, `frame`.
   */
  space?: "frame" | "world";
  /** Sombras de personajes, NPCs e ítems (`castShadow`) según las luces. Sin ella, no hay. */
  spriteShadows?: SpriteShadowSettings;
  particles?: SceneParticleEmitter[];
  ambient: SceneAmbientLight;
  /**
   * Las paredes que reciben sombras, además del suelo y la pared del fondo (20.22). El renderer
   * hornea con ellas un mapa del punto del mundo que se ve en cada píxel. Sin ellas, no cambia nada.
   */
  shadowWalls?: ShadowWall[];
  /** Version oscura pintada del fondo. Sin ella, el renderer oscurece el fondo con `ambient`. */
  dark?: string;
  /** Mascara de lo que brilla por si solo y no se apaga con la oscuridad. */
  emissive?: string;
  lights?: SceneLight[];
}

/** Radios de desenfoque en px a 1080p para el foco por capas. */
/** Radios de desenfoque del foco por capas, en px a 1080p (0 = nitido). */
export interface FocusRadii {
  /** El fondo y las capas `overlays` de fondo. */
  background?: number;
  /** Las capas `overlays` con `layer: "foreground"`. */
  foreground?: number;
  /** Jugador, NPCs e items colocados. */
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
 * Seguimiento de camara (ADR-0015): la camara se desplaza suavemente hacia el jugador, como mucho
 * `x` unidades en horizontal y `y` en vertical (en el plano de la vista). Sin el, camara fija.
 */
export interface SceneCameraFollow {
  /** >= 0. Desplazamiento horizontal maximo, en unidades de mundo. Por defecto 0. */
  x?: number;
  /** >= 0. Desplazamiento vertical maximo, en unidades de mundo. Por defecto 0. */
  y?: number;
  /** >= 0. Constante de tiempo del suavizado, en segundos (0 = sin suavizado). Por defecto 0.35. */
  smoothing?: number;
}

export interface SceneCameraConfig {
  effects?: SceneCameraEffects;
  follow?: SceneCameraFollow;
}

/** Polígono normalizado al encuadre del fondo (origen arriba a la izquierda), en orden. */
export type PlaneMask = GameVec2[];

/** Ruta normalizada al encuadre del plano, con un ancho opcional por punto (mismas unidades). */
export interface Polyline {
  points: GameVec2[];
  /** Ancho del cauce en cada punto (>= 0), tantos como `points`. Por defecto 0. */
  widths?: number[];
}

/** Textura que fluye (ADR-0015, punto 4): a lo largo de `path` o en `direction`. */
export interface LivingFlow {
  /** Velocidad del flujo (ciclos de desplazamiento por segundo, aprox.). */
  speed: number;
  /** Dirección en el plano (x a la derecha, y hacia abajo) cuando no hay `path`. */
  direction?: GameVec2;
  /** Cauce: la textura fluye a lo largo de él, solo dentro de su ancho. */
  path?: Polyline;
  /** >= 0. Latido del brillo del cauce (0 = sin latido). */
  pulse?: number;
}

/** Corriente de caracteres que recorre una ruta (las letras hexadecimales del río). */
export interface LivingGlyphs {
  path: Polyline;
  /** Caracteres que se usan. Por defecto, hexadecimal ("0123456789ABCDEF"). */
  charset?: string;
  /** Velocidad a lo largo de la ruta, en unidades normalizadas por segundo. */
  speed: number;
  /** > 0. Separación entre caracteres a lo largo de la ruta (unidades normalizadas). */
  spacing: number;
  /** > 0. Alto de un carácter (fracción del alto del plano). Por defecto crece hacia abajo (perspectiva). */
  size?: number;
  /** Color de los caracteres. Por defecto "#ffc940". */
  color?: HexColor;
  /** Semilla del carril y del carácter de cada glifo. Por defecto 0. */
  seed?: number;
}

/** Luces que acompañan a una capa viva y recorren su ruta. */
export interface LivingEmit {
  /** Número de luces (1-8). */
  count: number;
  color: HexColor;
  intensity: number;
  radius: number;
  profile?: LightProfile;
  /** Por donde van: la ruta de `glyphs` (o la de `flow`). */
  along?: "path";
}

/** Capa viva: un plano que se mueve y puede emitir luz. Ver `planeEmittedLights`. */
export interface LivingLayer {
  flow?: LivingFlow;
  glyphs?: LivingGlyphs;
  emit?: LivingEmit;
}

/** Un fotograma de un sprite de escena: su imagen y dónde va en el encuadre del fondo (normalizado). */
export interface SceneSpriteFrame {
  image: string;
  /** [x, y, ancho, alto] normalizados al encuadre del fondo, como `ScenePlane.rect`. */
  rect: [number, number, number, number];
}

/** Animación de un sprite de escena. */
export interface SceneSpriteAnimation {
  frames: SceneSpriteFrame[];
  /** Fotogramas por segundo. Por defecto 12. */
  fps?: number;
  /** Repite al acabar. Por defecto false. */
  loop?: boolean;
  /** Al acabar (sin `loop`), pasa a esta animación; sin ella, se queda en su último fotograma. */
  next?: string;
}

/**
 * Sprite de escena: un objeto animado del encuadre (un globo que gira, unas chispas, un billete sobre un
 * mostrador). Arranca en `animation`; `act.animate(id, nombre)` le cambia la animación.
 */
export interface SceneSprite {
  id: string;
  animations: Record<string, SceneSpriteAnimation>;
  /** Animación inicial. */
  animation: string;
  /** z de mundo de sus pies: se pinta en orden con los personajes (como `ScenePlane.baseZ`). Sin ella, encima del fondo. */
  baseZ?: number;
  /** Sin `when`, siempre visible. */
  when?: Condition;
}

/**
 * Arte de píxel (ver `GameScene.pixelArt`). Las texturas de personajes y sprites van a la resolución del fondo
 * (un texel = un píxel del fondo); el juego original tenía píxeles de `scale` píxeles del fondo.
 */
export interface ScenePixelArt {
  /** Tamaño del fondo en píxeles, [ancho, alto] (p. ej. [1600, 1152]). */
  frame: [number, number];
  /** Píxeles del fondo por píxel del juego, [x, y] (p. ej. [5, 6] para 320x192 en 1600x1152). */
  scale: [number, number];
  /**
   * Los personajes encogen con `depthScale`: a su tamaño de imagen en `near` y en proporción en el resto. Sin ella se ven
   * siempre a su tamaño (el juego trae dibujos distintos para lejos).
   */
  depthScaled?: boolean;
  /**
   * Paso del jugador al ir a un sitio, en píxeles del juego por segundo y a tamaño completo (con `depthScaled`, menos cuanto
   * más pequeño). Sin él anda a velocidad de mundo, que en vertical se ve más lenta: el suelo está en perspectiva.
   */
  walkSpeed?: number;
  /** Cómo cambian los colores del jugador según el suelo que pisa: sombras y focos pintados en el fondo. */
  playerTones?: SceneToneMap;
}

/** Tonos por casillas de una sala, en píxeles del juego (ver `toneAt`). */
export interface SceneToneMap {
  /** Tamaño de una casilla, [ancho, alto]. */
  cell: [number, number];
  /** Casillas por fila. */
  columns: number;
  /** Una letra por casilla, fila a fila: el índice de su tono en base 36 (0-9, a-z). */
  map: string;
  /** Lo que se suma a cada canal, de -255 a 255: [-40, -40, -40] oscurece. */
  tones: [number, number, number][];
}

/**
 * Plano de escena (ADR-0015, punto 3): una imagen del encuadre del fondo, o un recorte del propio
 * fondo, a una profundidad que fija su parallax y su foco. Ver `planeParallaxShift` y
 * `planeOccludes`.
 */
export interface ScenePlane {
  id: string;
  /** Imagen del encuadre del fondo (PNG con transparencia). Sin ella, el plano es el propio fondo. */
  image?: string;
  /**
   * Donde va `image` en el encuadre: [x, y, ancho, alto] normalizados, origen arriba a la
   * izquierda (como `SceneOverlay.rect`; puede salirse del encuadre para dejar margen al parallax).
   * Las rutas de `living` van en coordenadas de la imagen. Sin el, la imagen ocupa el encuadre.
   */
  rect?: [number, number, number, number];
  /** Version oscura de `image` (con luz en la escena, como `SceneLighting.dark`). */
  dark?: string;
  /** Mascara de lo que brilla por si solo en `image` (como `SceneLighting.emissive`). */
  emissive?: string;
  /**
   * Mapa de profundidad de `image` (20.15), en grises y del mismo encuadre: negro = profundidad 0
   * (se queda con el fondo) y blanco = el `depth` del plano. Cada pixel se desplaza con el
   * seguimiento de camara segun su gris (parallax por pixel): el suelo del umbral queda pegado y el
   * fondo se mueve. `dark` y `emissive` siguen el mismo desplazamiento. Sin el, el plano entero se
   * desplaza `depth`.
   */
  depthMap?: string;
  /**
   * Grupo del plano (ADR-0016, p. ej. `"exterior"`): la atmosfera (`SceneAtmosphere`) y las luces
   * con `groups` se aplican por grupo. Sin el, el plano es interior, como el fondo.
   */
  group?: string;
  /** Variante de noche de `image`, del mismo encuadre: la atmosfera la mezcla segun `night`. */
  nightImage?: string;
  /**
   * Sombra proyectada (ADR-0017): el plano, con el alfa de su imagen o de su recorte, es un
   * oclusor vertical en su linea de suelo (`baseZ`, obligatorio). Tapa la luz de las luces de la
   * escena y de la del jugador al suelo del fondo, a los planos de detras y a los sprites.
   * `lights`: solo esas luces (por `id`); `softness`: suavidad del borde en UV de la pieza
   * (por defecto 0.01); `strength`: cuanto tapa lo opaco, en [0, 1] (por defecto 0.85).
   */
  castShadow?: boolean | ScenePlaneShadow;
  /**
   * Recorte (>= 3 puntos en [0, 1]). En un plano delante (`depth` >= 0) es su silueta y se mueve
   * con el; en uno detras (`depth` < 0) es el hueco del fondo por el que se ve, y no se mueve.
   */
  mask?: PlaneMask;
  /**
   * 0 es el plano del fondo; > 0 delante (se desplaza mas que el fondo); < 0 detras (menos), > -1.
   * Respecto al fondo, el plano se desplaza `-depth` veces lo que se mueve la camara.
   */
  depth: number;
  /**
   * Linea de suelo (z de mundo). Con ella el plano se pinta delante del jugador, de los NPCs y de
   * los items cuyos pies esten detras (z < `baseZ`), y detras de los demas.
   */
  baseZ?: number;
  /** Correccion artistica del foco automatico, en px a 1080p (se suma). */
  focus?: number;
  /** Capa viva: flujo, glifos y luz emitida (ADR-0015, punto 4). */
  living?: LivingLayer;
  /**
   * `false`: no le llega ninguna luz de la escena ni la del jugador, solo el ambiente (ADR-0020). Para una pieza
   * de primer plano que una luz de detrás no debe alumbrar (la librería delante de David y su linterna).
   */
  receivesLight?: boolean;
  /** Sin `when`, siempre visible. */
  when?: Condition;
}

/** Altura en mundo del sprite de un personaje de tamano por defecto con los pies en `z`. */
export interface DepthScalePoint {
  z: number;
  /** > 0. */
  height: number;
}

/**
 * Escala de los personajes segun la profundidad, propia de la escena. La altura es lineal en `z`
 * entre `far` y `near` (o por tramos, con `steps`), se extrapola fuera y se limita a [0.5, `maxHeight`]. La evalua
 * `characterHeightAt`.
 */
export interface DepthScaleZone {
  /** Rectángulo de suelo en el mundo: [x mínima, z mínima, x máxima, z máxima]. */
  area: [number, number, number, number];
  far: DepthScalePoint;
  near: DepthScalePoint;
}
export interface SceneDepthScale {
  far: DepthScalePoint;
  near: DepthScalePoint;
  /** Puntos intermedios, de `far` a `near`: una sala con rocas o escaleras no encoge por igual en todo el suelo. */
  steps?: DepthScalePoint[];
  /**
   * Trozos de suelo con su propia escala, como en los juegos que la guardan por zonas: a la misma altura de la pantalla
   * puede haber una escalera al fondo y un camino cerca. Vale la primera que contiene los pies; fuera de todas, lo demás.
   */
  zones?: DepthScaleZone[];
  /** Tope de altura. Por defecto, `DEFAULT_MAX_CHARACTER_HEIGHT`. */
  maxHeight?: number;
}

/**
 * Luz que lleva el jugador entre escenas (va en la configuracion del runtime, no en la escena).
 * Se coloca en la posicion del jugador mas `offset` y, si es `spot`, apunta segun
 * `facingToDirection`. Su `when` decide si esta encendida.
 */
export type PlayerLight = Omit<SceneLight, "position" | "direction"> & {
  offset?: GameVec3;
  /**
   * De dónde sale: `"body"` (por defecto), el cuerpo más `offset`; `"held-tip"`, la punta del
   * objeto que el jugador lleva en la mano (el renderer la publica cada frame; sin objeto, el cuerpo).
   */
  from?: "body" | "held-tip";
  /**
   * Rebote cálido cercano (20.21): una luz puntual junto a la mano (o el cuerpo) mientras la del
   * jugador está encendida, para que el jugador no quede a oscuras detrás de su propio foco. Cuenta
   * en el límite de luces por calidad.
   */
  fill?: {
    color: HexColor; intensity: number; radius: number;
    /** Desplazamiento desde la mano/cuerpo: derecha, arriba, delante según el rumbo. */
    offset?: GameVec3;
  };
  /**
   * Inclinación del haz hacia el suelo, en radianes (20.21). Con 0 el foco es horizontal y, mirando
   * de frente o de espaldas a la cámara, se pinta como una luz puntual alrededor del jugador; con
   * una inclinación el haz cae por delante, sobre el suelo, también en esas direcciones.
   */
  pitch?: number;
  /**
   * Alarga la componente de profundidad del haz antes de proyectarlo a la pantalla (20.21, por
   * defecto 1). Con cámara inclinada, una dirección hacia el fondo apenas se ve en pantalla y el
   * cono "salta" al final del giro; con ~1 / sen(inclinación) el giro describe un arco completo y
   * hacia arriba el cono apunta arriba. La inclinación solo se aplica de frente a la cámara.
   */
  foreshorten?: number;
  /** Destello de lente (20.21) cuando el foco apunta a la cámara. Solo en calidad media o alta. */
  flare?: boolean;
  /** Parpadeo en [0, 1]: cuanto puede bajar la intensidad (ruido determinista, `flickerFactor`). */
  flicker?: number;
};

/** Capa de escena: imagen a pantalla completa (normalmente un PNG transparente) sobre el fondo. */
export interface SceneOverlay {
  id: string;
  image: string;
  /** Region del fondo, normalizada y con origen arriba a la izquierda; sin ella, pantalla completa. */
  rect?: [number, number, number, number];
  /** Secuencia ambiental en bucle. image es el fallback estatico (movimiento reducido). */
  animation?: { frames: string[]; fps: number };
  /** Pulso suave de opacidad, sin cambiar el estado del juego. */
  pulse?: { min: number; max: number; periodMs: number };
  /**
   * Para el foco por capas (`camera.effects.focus`): una capa de fondo (por defecto) se desenfoca
   * con el radio `background`; una de primer plano, con `foreground`. No cambia el orden de pintado.
   */
  layer?: "background" | "foreground";
  /** Sin `when`, siempre visible. Se recalcula al cambiar el estado. */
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
  /** Default false para SFX, true implícito para música. */
  loop?: boolean;
  category: SoundCategory;
}

/** Pista que sustituye a la de la escena mientras se cumple `when`. */
export interface SceneMusicVariant {
  when: Condition;
  /** `null`: silencio. */
  trackUrl: string | null;
  /** Con `false`, suena una vez y queda en silencio. Default true. */
  loop?: boolean;
}

export interface SceneMusicConfig {
  trackUrl: string;
  /** Con `false`, suena una vez y queda en silencio. Default true. */
  loop?: boolean;
  /** Otras pistas según el estado: suena la primera cuyo `when` se cumple; sin ninguna, `trackUrl`. */
  variants?: SceneMusicVariant[];
  /** Si true, no se reinicia al cambiar de escena hasta entrar a otra con música distinta. */
  persistAcrossScenes?: boolean;
  /** 0..1, default 1. */
  volume?: number;
  /** Crossfade en ms al entrar/salir. Default 800. */
  fadeMs?: number;
}

export interface AudioSettings {
  masterMuted: boolean;
  musicMuted: boolean;
  sfxMuted: boolean;
  /** 0..1 cada uno. */
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  /** Voces: sin estos valores, a volumen completo. */
  voiceMuted?: boolean;
  voiceVolume?: number;
  /** Track actualmente sonando (para restaurar tras unmute / reload). */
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
