import {
  act,
  otherwise,
  type GameSceneConfig,
  type GameVec2,
  type GameVec3,
  type LivingLayer,
  type ScenePlane,
  type ShadowView,
  type ShadowWall,
} from "@pointclick-engine/engine-core";
import {
  compileShadowWalls,
  frameToWallReceiver,
  lightTransmission,
  pointInPolygon,
  worldToFrame,
} from "@pointclick-engine/engine-core/advanced";
import { adventureScenes } from "../../../adventure-content";
import { boxOver, floorBlock, floorZ, groundBehind, lightAt, standAt } from "../../../adventure-content/layout";

/** Puerta de la habitación en píxeles del fondo (1920×1080). */
export const DOOR = {
  /** Hueco interior: lo que se ve del pasillo. */
  opening: { x0: 870, y0: 180, x1: 1095, y1: 645 },
  /** Marco exterior pintado en el fondo. */
  frame: { x0: 845, y0: 150, x1: 1120, y1: 648 },
};
/** Fila del fondo donde el suelo toca la pared: la línea de suelo de los planos del muro. */
export const WALL_ROW = 665;
export const WALL_Z = floorZ(WALL_ROW);
/** Cartel magenta del pasillo (píxeles del fondo): el smoke lo sigue por color. */
export const SIGN = { x0: 950, y0: 285, x1: 1015, y1: 315 };
export const SIGN_COLOR = "#ff00ff";
/** Marca cian en el dintel del marco (píxeles del fondo): el smoke sigue con ella el plano delantero. */
export const FRAME_MARK = { x0: 962, y0: 154, x1: 1002, y1: 176 };
export const FRAME_MARK_COLOR = "#00ffff";
/** Marca amarilla en el suelo del pasillo, junto al umbral (píxeles del fondo): con mapa de profundidad, no se despega. */
export const FLOOR_MARK = { x0: 965, y0: 615, x1: 995, y1: 635 };
export const FLOOR_MARK_COLOR = "#ffff00";

const n = (x: number, y: number): GameVec2 => [x / 1920, y / 1080];
const rect = (r: { x0: number; y0: number; x1: number; y1: number }): GameVec2[] => [
  n(r.x0, r.y0), n(r.x1, r.y0), n(r.x1, r.y1), n(r.x0, r.y1),
];

/** Pasillo provisional (el arte llega en la 20.07): colores planos con margen para el parallax. */
function corridorSvg(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
<rect x="700" y="100" width="560" height="620" fill="#2b3a4c"/>
<polygon points="700,100 1260,100 1060,330 900,330" fill="#3c4e63"/>
<polygon points="700,720 1260,720 1060,470 900,470" fill="#6b5640"/>
<polygon points="700,100 900,330 900,470 700,720" fill="#32455a"/>
<polygon points="1260,100 1060,330 1060,470 1260,720" fill="#32455a"/>
<rect x="900" y="330" width="160" height="140" fill="#d8c287"/>
<rect x="${SIGN.x0}" y="${SIGN.y0}" width="${SIGN.x1 - SIGN.x0}" height="${SIGN.y1 - SIGN.y0}" fill="${SIGN_COLOR}"/>
<rect x="${FLOOR_MARK.x0}" y="${FLOOR_MARK.y0}" width="${FLOOR_MARK.x1 - FLOOR_MARK.x0}" height="${FLOOR_MARK.y1 - FLOOR_MARK.y0}" fill="${FLOOR_MARK_COLOR}"/>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Mapa de profundidad del pasillo (20.15): el suelo en degradado, negro en el umbral (fila 660,
 * se queda con el fondo) y blanco al fondo (fila 470); paredes, techo y fondo en blanco.
 */
function corridorDepthSvg(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
<defs><linearGradient id="floor" gradientUnits="userSpaceOnUse" x1="0" y1="660" x2="0" y2="470">
<stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>
<rect width="1920" height="1080" fill="#fff"/>
<polygon points="600,1080 1360,1080 1060,470 900,470" fill="url(#floor)"/>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Marco provisional de la puerta: un anillo de madera algo mayor que el pintado. */
function frameSvg(): string {
  const { frame: f, opening: o } = DOOR;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
<path fill-rule="evenodd" fill="#6e3f2a" d="M${f.x0 - 6} ${f.y0 - 6}H${f.x1 + 6}V${f.y1}H${f.x0 - 6}Z M${o.x0} ${o.y0}H${o.x1}V${f.y1}H${o.x0}Z"/>
<path fill-rule="evenodd" fill="#8a5538" d="M${f.x0 + 4} ${f.y0 + 4}H${f.x1 - 4}V${f.y1}H${f.x0 + 4}Z M${o.x0 - 6} ${o.y0 - 6}H${o.x1 + 6}V${f.y1}H${o.x0 - 6}Z"/>
<rect x="${FRAME_MARK.x0}" y="${FRAME_MARK.y0}" width="${FRAME_MARK.x1 - FRAME_MARK.x0}" height="${FRAME_MARK.y1 - FRAME_MARK.y0}" fill="${FRAME_MARK_COLOR}"/>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export const PLANES_SETTINGS = {
  follow: true, planes: true, living: true, depthMap: false, followX: 1.6, followY: 0.8,
  // Atmósfera del pasillo como grupo "exterior" (20.17, ADR-0016).
  fog: false, fogDensity: 0.7, fogColor: "#c8d2e0", night: 0, exteriorLight: false,
  // Sombra proyectada por un poste con hueco (20.19, ADR-0017) y la x de su luz (px del fondo).
  shadowPost: false, castShadow: true, lightX: 1290,
  // Un túnel con dos paredes laterales (20.22): el poste proyecta su sombra también sobre ellas.
  sideWalls: false, wallReceivers: true,
};
export type PlanesSettings = typeof PLANES_SETTINGS;

/** Fila del fondo del pasillo (más allá de donde puede pisar David): la profundidad del plano vivo. */
export const HALL_ROW = 560;
/** El río del pasillo (píxeles del fondo): de la luz del fondo hacia la puerta, ensanchándose. */
const RIVER = [
  { x: 980, y: 470, w: 18 }, { x: 968, y: 540, w: 34 }, { x: 992, y: 600, w: 52 }, { x: 980, y: 660, w: 70 },
];

/** La capa viva del pasillo: el suelo fluye por el río, lo recorren glifos y emite tres luces. */
export const HALL_LIVING: LivingLayer = (() => {
  const path = { points: RIVER.map((p) => n(p.x, p.y)), widths: RIVER.map((p) => p.w / 1080) };
  return {
    flow: { speed: 1.2, path, pulse: 0.25 },
    glyphs: { path, speed: 0.05, spacing: 0.012, size: 0.03, color: "#ffcf5a" },
    emit: { count: 3, color: "#ff9a3c", intensity: 1.4, radius: 15 },
  };
})();

/** El poste con hueco (px del fondo): su caja, su ventana y su línea de suelo. */
export const POST = { x0: 1250, y0: 380, x1: 1330, y1: 800, hole: { y0: 0.35, y1: 0.55 }, baseRow: 800 };
/** La luz del poste: en la fila 470 de pantalla, con los pies en la 880 (delante del poste). */
export const POST_LIGHT = { by: 470, baseBy: 880 };

/** Poste de madera con una ventana transparente en medio. */
function postSvg(): string {
  const w = POST.x1 - POST.x0;
  const h = POST.y1 - POST.y0;
  const [h0, h1] = [POST.hole.y0 * h, POST.hole.y1 * h];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<path fill-rule="evenodd" fill="#7a4a2a" d="M0 0H${w}V${h}H0Z M${w * 0.2} ${h0}H${w * 0.8}V${h1}H${w * 0.2}Z"/>
<path fill="#9b6236" d="M${w * 0.08} 0H${w * 0.2}V${h}H${w * 0.08}Z"/>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** El poste como plano con línea de suelo; con `castShadow`, hace sombra (ADR-0017). */
export function postPlane(castShadow: boolean): ScenePlane {
  return {
    id: "post", image: postSvg(), rect: [POST.x0 / 1920, POST.y0 / 1080, (POST.x1 - POST.x0) / 1920, (POST.y1 - POST.y0) / 1080],
    depth: 0, baseZ: floorZ(POST.baseRow), ...(castShadow ? { castShadow: { softness: 0.01, strength: 0.9 } } : {}),
  };
}

/**
 * Dónde caen en el suelo (encuadre normalizado) la luz que pasa por el centro del hueco del poste y
 * la sombra de un punto macizo del poste, con la luz en `lightX`: lo que mira el smoke.
 */
export function postShadowMarks(lightX: number, view: ShadowView): { hole: GameVec2; solid: GameVec2 } {
  const light = lightAt(lightX, POST_LIGHT.by, POST_LIGHT.baseBy);
  const z = floorZ(POST.baseRow);
  const cx = (POST.x0 + POST.x1) / 2;
  const onFloor = (rowOnPost: number): GameVec2 => {
    const p = lightAt(cx, rowOnPost, POST.baseRow);
    const t = (light[1] - view.floorY) / (light[1] - p[1]);
    return worldToFrame([light[0] + (p[0] - light[0]) * t, view.floorY, light[2] + (z - light[2]) * t], view);
  };
  const holeRow = POST.y0 + ((POST.hole.y0 + POST.hole.y1) / 2) * (POST.y1 - POST.y0);
  const solidRow = POST.y0 + 0.75 * (POST.y1 - POST.y0);
  return { hole: onFloor(holeRow), solid: onFloor(solidRow) };
}

/** El túnel del laboratorio (px del fondo): la pared del fondo entre x0 y x1, de la fila `topRow` a `backRow` (el pie). */
export const TUNNEL = { backRow: 470, backX0: 700, backX1: 1220, topRow: 170 };
const WALL_PROBE_ROW = 400;

/** Túnel provisional en colores planos: suelo, techo, fondo y dos paredes laterales (que reciben sombra). */
export function tunnelSvg(): string {
  const { backRow: b, backX0: x0, backX1: x1, topRow: t } = TUNNEL;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080">
<rect width="1920" height="1080" fill="#22272f"/>
<polygon points="0,1080 1920,1080 ${x1},${b} ${x0},${b}" fill="#7a6a56"/>
<polygon points="0,0 1920,0 ${x1},${t} ${x0},${t}" fill="#2e3642"/>
<polygon points="0,0 ${x0},${t} ${x0},${b} 0,1080" fill="#d9c9a6"/>
<polygon points="1920,0 ${x1},${t} ${x1},${b} 1920,1080" fill="#d9c9a6"/>
<rect x="${x0}" y="${t}" width="${x1 - x0}" height="${b - t}" fill="#3d4757"/>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** Las dos paredes laterales del túnel como receptoras de sombra: su zona en la imagen y su línea de pie. */
export function tunnelWalls(): ShadowWall[] {
  const { backRow: b, backX0: x0, backX1: x1, topRow: t } = TUNNEL;
  return [
    { id: "left", mask: [n(0, 0), n(x0, t), n(x0, b), n(0, 1080)], base: [n(0, 1080), n(x0, b)] },
    { id: "right", mask: [n(1920, 0), n(x1, t), n(x1, b), n(1920, 1080)], base: [n(x1, b), n(1920, 1080)] },
  ];
}

/**
 * Dos puntos de la pared derecha del túnel (encuadre normalizado, en la fila de la sonda): uno dentro
 * de la sombra del poste con la luz en `lightX` y otro bien iluminado. `null` si la sombra no cae en la pared.
 */
export function wallShadowMarks(lightX: number, view: ShadowView): { shadow: GameVec2; lit: GameVec2 } | null {
  const [wall] = compileShadowWalls(tunnelWalls().filter((w) => w.id === "right"));
  const lamp = { id: "post-lamp", position: lightAt(lightX, POST_LIGHT.by, POST_LIGHT.baseBy) };
  const occluder = {
    id: "post", z: floorZ(POST.baseRow), rect: [POST.x0 / 1920, POST.y0 / 1080, (POST.x1 - POST.x0) / 1920, (POST.y1 - POST.y0) / 1080] as const,
    alphaAt: ([u, v]: GameVec2) => (u > 0.2 && u < 0.8 && v > 0.35 && v < 0.55 ? 0 : 1), strength: 0.9, softness: 0,
  };
  const row = WALL_PROBE_ROW / 1080;
  const shaded: number[] = [];
  const lit: number[] = [];
  for (let x = TUNNEL.backX1 + 120; x < 1900; x += 5) {
    const frame: GameVec2 = [x / 1920, row];
    if (!pointInPolygon(frame, wall!.mask)) continue;
    const t = lightTransmission(lamp, frameToWallReceiver(frame, wall!, view), [occluder], view);
    (t < 0.4 ? shaded : t > 0.99 ? lit : []).push(x);
  }
  if (!shaded.length || !lit.length) return null;
  const middle = shaded[Math.floor(shaded.length / 2)]!;
  // El iluminado, junto a la sombra (no lejos: la luz decae con la distancia): a 30 px de su borde.
  const edges = [Math.min(...shaded) - 30, Math.max(...shaded) + 30];
  const away = lit.reduce((best, x) => (Math.min(...edges.map((e) => Math.abs(x - e))) < Math.min(...edges.map((e) => Math.abs(best - e))) ? x : best), lit[0]!);
  return { shadow: n(middle, WALL_PROBE_ROW), lit: n(away, WALL_PROBE_ROW) };
}

/** Planos del laboratorio: el pasillo detrás del hueco, el muro y el marco delante. */
/** Si el laboratorio usa la atmósfera del grupo "exterior" (niebla, noche o la farola de fuera). */
export const usesAtmosphere = (s: PlanesSettings) => s.fog || s.night > 0 || s.exteriorLight;

/** La farola de fuera: una luz solo del grupo "exterior", junto al fondo del pasillo. */
export const EXTERIOR_LAMP = { bx: 1000, by: 420, baseBy: 560 };

export function labPlanes(living = false, depthMap = false, exterior = false): ScenePlane[] {
  const { frame: f, opening: o } = DOOR;
  return [
    // Detrás: se ve por el hueco de la puerta (la máscara es el hueco y no se mueve). Vivo, a la
    // profundidad del fondo del pasillo, para que su luz llegue a David desde ahí.
    {
      id: "hall", image: corridorSvg(), mask: rect(o), depth: -0.6,
      ...(depthMap ? { depthMap: corridorDepthSvg() } : {}),
      ...(exterior ? { group: "exterior" } : {}),
      ...(living ? { living: HALL_LIVING, baseZ: floorZ(HALL_ROW) } : {}),
    },
    // El muro (el propio fondo) con una muesca en la puerta: tapa a David cuando cruza el umbral.
    {
      id: "wall", depth: 0, baseZ: WALL_Z,
      mask: [n(0, 0), n(1920, 0), n(1920, WALL_ROW - 20), n(f.x1, WALL_ROW - 20), n(f.x1, f.y0),
        n(f.x0, f.y0), n(f.x0, WALL_ROW - 20), n(0, WALL_ROW - 20)],
    },
    // El marco, un poco por delante del muro.
    { id: "frame", image: frameSvg(), mask: rect({ x0: f.x0 - 8, y0: f.y0 - 8, x1: f.x1 + 8, y1: f.y1 }), depth: 0.1, baseZ: WALL_Z },
  ];
}

/** Puntos a los que el laboratorio lleva a David. */
export const SPOTS: Record<string, { label: string; position: GameVec3 }> = {
  // Junto a la jamba izquierda: medio cuerpo queda sobre el marco y el muro.
  front: { label: "Delante del marco", position: standAt(DOOR.opening.x0 + 40, 700) },
  behind: { label: "Detrás del marco", position: standAt(DOOR.opening.x0 + 40, 625) },
  left: { label: "A la izquierda", position: standAt(560, 960) },
  right: { label: "A la derecha", position: standAt(1400, 990) },
  postBehind: { label: "Tras el poste", position: standAt(1290, 700) },
  postFront: { label: "Delante del poste", position: standAt(1290, 900) },
};

/** La habitación de la aventura con la puerta abierta en planos. Sin guiones ni salidas. */
export function buildPlanesScene(settings: PlanesSettings): GameSceneConfig {
  const room = adventureScenes.find((scene) => scene.id === "adv-room")!;
  const { opening: o } = DOOR;
  const tunnel = settings.sideWalls;
  return {
    id: "lab-planes",
    label: room.label,
    background: tunnel ? tunnelSvg() : room.background,
    depthScale: room.depthScale,
    playerSpawn: standAt(960, 830),
    // El suelo sigue un poco por detrás del muro, por el hueco de la puerta (o hasta el fondo del túnel).
    ground: groundBehind(tunnel ? TUNNEL.backRow : 600),
    walls: tunnel ? [] : [
      ...structuredClone(room.walls),
      floorBlock(0, 560, o.x0 - 8, WALL_ROW - 2), // muro a la izquierda de la puerta
      floorBlock(o.x1 + 8, 560, 1920, WALL_ROW - 2), // muro a la derecha
    ],
    interactions: [],
    planes: [
      ...(settings.planes && !tunnel ? labPlanes(settings.living, settings.depthMap, usesAtmosphere(settings)) : []),
      ...(settings.shadowPost || tunnel ? [postPlane(settings.castShadow)] : []),
    ],
    // La luz del río y la farola solo se ven con `lighting`: un ambiente que deja la habitación legible.
    lighting: settings.shadowPost || tunnel || (settings.planes && (settings.living || usesAtmosphere(settings))) ? {
      ambient: { color: "#c9d3e8", intensity: settings.shadowPost || tunnel ? 0.3 : 0.55 },
      ...(tunnel && settings.wallReceivers ? { shadowWalls: tunnelWalls() } : {}),
      lights: [
        ...(settings.planes && settings.exteriorLight ? [{
          id: "exterior-lamp", kind: "point" as const, position: lightAt(EXTERIOR_LAMP.bx, EXTERIOR_LAMP.by, EXTERIOR_LAMP.baseBy),
          color: "#ffd38a", intensity: 1.4, radius: 6, groups: ["exterior"],
        }] : []),
        ...(settings.shadowPost || tunnel ? [{
          id: "post-lamp", kind: "point" as const, position: lightAt(settings.lightX, POST_LIGHT.by, POST_LIGHT.baseBy),
          color: "#ffe2b0", intensity: 1.3, radius: 22,
        }] : []),
      ],
    } : undefined,
    atmosphere: settings.planes && usesAtmosphere(settings) ? [{
      group: "exterior",
      ...(settings.fog ? { fog: { color: settings.fogColor, density: settings.fogDensity } } : {}),
      night: settings.night,
    }] : undefined,
    hotspots: settings.planes && !tunnel ? [{
      id: "hall-sign",
      label: "lab.planes.sign",
      plane: "hall",
      ...boxOver(SIGN.x0, SIGN.y0, SIGN.x1, SIGN.y1, 640),
      // Dos verbos: el clic abre el menú (el smoke lo usa para saber que el clic acertó).
      verbs: { look: [otherwise(act.say("lab.planes.sign.look"))], use: [otherwise(act.say("lab.planes.sign.use"))] },
    }] : [],
    camera: settings.follow ? { follow: { x: settings.followX, y: settings.followY, smoothing: 0.25 } } : undefined,
  };
}
