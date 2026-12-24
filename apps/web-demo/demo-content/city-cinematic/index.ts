import type {
  CinematicActorLight,
  CinematicSequence,
  CinematicShotSpace,
  GameSceneConfig,
  GameVec3,
  SceneLight,
  ShadowWall,
} from "@pointclick-engine/engine-core";
import { toShotSpace } from "@pointclick-engine/engine-core";

import plates from "./plates.json";
import car from "./car.json";

// Cinemática urbana en 2.5D (fase 23). Las láminas salen del blockout de Codex con la cámara del motor
// (`assets-src/generated/city-cinematic-plates.mjs`): cada plano es una escena normal, con su fondo, su máscara
// emisiva, sus paredes receptoras y las columnas y farolas como planos con sombra. El coche es un sprite de ocho
// vistas que recorre la ruta en metros de la ciudad; `evaluateCinematic` lo lleva a la escena de cada plano.

type PlateData = {
  id: string;
  space: CinematicShotSpace;
  ground: { minX: number; maxX: number; minZ: number; maxZ: number; y: number };
  shadowWalls: ShadowWall[];
  occluders: { id: string; baseZ: number }[];
  far: { id: string }[];
  layers: { id: string; baseZ: number }[];
};

const ASSETS = "/assets/demos/city-cinematic";
/** Planos entre la cámara y la calzada: el coche y las farolas siempre quedan detrás. */
const FRONT = ["front-columns", "street-south"];
export const CITY_CAR = car;

/** Celda del atlas del coche: columna y fila (0 = las dieciséis direcciones, 1 = el giro). */
export type CarFrame = { column: number; row: number };

/**
 * El fotograma del coche para su dirección en la escena (x, z). Entre el perfil derecho y la trasera (alejándose
 * hacia la derecha: el giro de la esquina) usa los siete pasos del giro, de 15° en 15°; fuera de ese cuarto, la más
 * cercana de las dieciséis direcciones (cada 22,5°, desde la de espaldas girando a la derecha). Pura.
 */
export function carFrame(heading: readonly [number, number]): CarFrame {
  // 0° de espaldas (hacia −z), 90° perfil derecho (+x).
  const degrees = (Math.atan2(heading[0], -heading[1]) * 180) / Math.PI;
  if (degrees >= -car.turnStep / 2 && degrees <= 90 + car.turnStep / 2) {
    const step = Math.round((90 - Math.min(90, Math.max(0, degrees))) / car.turnStep);
    return { column: Math.min(car.turnFrames - 1, step), row: 1 };
  }
  const step = 360 / car.columns;
  return { column: ((Math.round(degrees / step) % car.columns) + car.columns) % car.columns, row: 0 };
}

/**
 * Luces fijas de la calle, en metros de la ciudad: farolas, los escaparates del pórtico (su luz sale hacia la acera y
 * las columnas la recortan), el neón del hotel (que parpadea) y el verde del semáforo. `radius` y `halo` en metros;
 * `shots`: los planos donde se ven (sin él, todos).
 */
type StreetLight = Omit<SceneLight, "position"> & { at: GameVec3; shots?: string[] };
const STREET_LIGHTS: StreetLight[] = [
  ...[-30, -6, 14].map((x): StreetLight => ({
    id: `lamp-${x}`, kind: "point", at: [x, 3.9, -4.45], color: "#ffb866", intensity: 0.9, radius: 7.5,
    halo: { strength: 0.22, radius: 0.5, omnidirectional: true }, profile: "steady",
    ...(x === 14 ? {} : { shots: ["city-wide", "city-columns"] }),
  })),
  ...[-19, -9, 0].map((x): StreetLight => ({
    id: `shop-${x}`, kind: "point", at: [x, 1.7, -16.6], color: "#ffa64d", intensity: 0.75, radius: 9, hardness: 0.8,
    shots: ["city-wide", "city-columns"],
  })),
  {
    id: "neon-hotel", kind: "point", at: [29.7, 5.3, -6.1], color: "#ff4d8d", intensity: 1, radius: 7,
    profile: "bulb", profileParams: { strength: 0.9, speed: 1.4 }, halo: { strength: 0.35, radius: 1.2, omnidirectional: true },
    shots: ["city-corner"],
  },
  {
    id: "traffic-green", kind: "point", at: [17.3, 3.2, -4.3], color: "#38ff8c", intensity: 0.45, radius: 2.6,
    halo: { strength: 0.3, radius: 0.35, omnidirectional: true }, castShadows: false, shots: ["city-corner", "city-wide"],
  },
];

/** Noche: un ambiente frío y bajo; las ventanas brillan solas (máscara emisiva) y no iluminan. */
const AMBIENT = { color: "#7d8bc4", intensity: 0.34 };

function streetLights(plate: PlateData): SceneLight[] {
  const k = plate.space.scale;
  return STREET_LIGHTS.flatMap(({ at, shots, ...light }) => shots && !shots.includes(plate.id) ? [] : [{
    ...light,
    position: toShotSpace(plate.space, at),
    radius: light.radius * k,
    ...(light.halo ? { halo: { ...light.halo, radius: light.halo.radius * k } } : {}),
  }]);
}

function plateScene(plate: PlateData): GameSceneConfig {
  const { ground } = plate;
  return {
    id: plate.id,
    label: plate.id,
    background: `${ASSETS}/${plate.id}/base.png`,
    playerSpawn: [0, ground.y + 1, (ground.minZ + ground.maxZ) / 2],
    ground,
    walls: [],
    interactions: [],
    lighting: {
      // Luz en el mundo (ADR-0022): los faros alumbran el suelo y las fachadas de la lámina, no un cono pintado.
      space: "world",
      ambient: AMBIENT,
      emissive: `${ASSETS}/${plate.id}/emissive.png`,
      shadowWalls: plate.shadowWalls,
      lights: streetLights(plate),
    },
    planes: [
      // Lo lejano, en su capa: la niebla (grupo `far`) lo funde con la noche.
      ...plate.far.map((o) => ({ id: o.id, image: `${ASSETS}/${plate.id}/${o.id}.png`, depth: -0.6, group: "far" })),
      // Columnas, acera norte (farolas, árboles, banco, semáforo) y sur (quiosco, marquesina): tapan la luz y, los de
      // delante de la calzada, también al coche.
      ...plate.occluders.map((o) => ({
        id: o.id,
        image: `${ASSETS}/${plate.id}/${o.id}.png`,
        depth: 0,
        baseZ: o.baseZ,
        castShadow: { strength: 0.92, softness: 0.004 },
        // Los de delante de la calzada (`FRONT`) tienen todas las luces detrás: su cara a la cámara no las recibe.
        ...(FRONT.includes(o.id) ? { receivesLight: false } : {}),
      })),
      // Primer término: delante del coche y de todas las luces; sin sombra propia ni luz (silueta a contraluz).
      ...plate.layers.map((o) => ({
        id: o.id,
        image: `${ASSETS}/${plate.id}/${o.id}.png`,
        depth: 0,
        baseZ: o.baseZ,
        receivesLight: false,
      })),
    ],
    atmosphere: [{ group: "far", fog: { color: "#232a4d", density: 0.55 } }],
    camera: { effects: { vignette: 0.45, grain: 0.07 } },
  };
}

export const CITY_PLATES = plates.shots as PlateData[];
export const CITY_SCENES: GameSceneConfig[] = CITY_PLATES.map(plateScene);

const space = (id: string) => CITY_PLATES.find((p) => p.id === id)!.space;

/**
 * Luces del coche (adelante, arriba, derecha en metros del coche). Los faros son cortos de cruce: abiertos, con el
 * borde nítido, algo inclinados al suelo y con su deslumbramiento (halo de cono) solo cuando miran a la cámara. Los
 * pilotos alumbran poco y cerca. No iluminan al propio coche.
 */
const CAR_LIGHTS: CinematicActorLight[] = [
  ...[-0.55, 0.55].map((side, i): CinematicActorLight => ({
    id: `headlight-${i}`,
    kind: "spot",
    offset: [2.05, 0.68, side],
    aim: [1, -0.09, side * 0.06],
    color: "#fff0d2",
    intensity: 3.4,
    radius: 34,
    angle: 1.1,
    softness: 0.32,
    hardness: 0.9,
    affects: { characters: false },
    // También a la capa lejana (el almacén del fondo de la transversal).
    groups: ["background", "far"],
    halo: { strength: 0.3, radius: 0.9 },
  })),
  {
    id: "taillights",
    kind: "point",
    offset: [-2.3, 0.6, 0],
    color: "#ff2b1c",
    intensity: 0.32,
    radius: 1.5,
    castShadows: false,
    affects: { characters: false },
  },
];

/** Halo de cada lente: su radio es el de la lente por `spread`; los faros, crema; los pilotos, rojos y pequeños. */
const LENS_GLOW = {
  head: { color: "#fff4dc", strength: 1.25, spread: 3.4 },
  tail: { color: "#ff2a1a", strength: 1.15, spread: 1.6 },
} as const;
/** Hacia la cámara (en la escena) que se adelanta el brillo sobre la lente: delante de la carrocería, que no lo tapa. */
const LENS_LIFT = 0.06;

/**
 * El brillo de las lentes que se ven en la celda `cell` del atlas (`car.json`, detectadas por color), con el sprite
 * centrado en `center` y de tamaño `size` en la escena. Solo halos (luces de intensidad 1 y radio mínimo, que no
 * entran en las luces de la escena). Lo que el dibujo no enseña no brilla. Pura.
 */
export function carLensGlows(cell: CarFrame, center: readonly [number, number, number], size: readonly [number, number]): SceneLight[] {
  const [cw, ch] = car.cell;
  const lamps = car.lamps[cell.row * car.columns + cell.column] ?? [];
  const metresPerPixel = size[0] / cw;
  return lamps.map((lamp, i) => {
    const glow = LENS_GLOW[lamp.kind as "head" | "tail"];
    return {
      id: `lens-${i}`,
      kind: "point" as const,
      position: [center[0] + (lamp.at[0] / cw - 0.5) * size[0], center[1] + (0.5 - lamp.at[1] / ch) * size[1], center[2] + LENS_LIFT * size[1]],
      color: glow.color,
      intensity: 1,
      radius: 1,
      halo: { strength: glow.strength, radius: lamp.size * metresPerPixel * glow.spread, omnidirectional: true },
    };
  });
}

/**
 * 27 s: plano general (el coche entra por la izquierda), el pórtico de cerca (los faros cruzan las columnas) y la
 * esquina mirando al este (se aleja, gira a la izquierda y barre la fachada de ladrillo). Ruta de Codex
 * (`sequence-v1.json`) con la recta alargada 4 m para que el coche entre desde fuera del encuadre.
 */
export const CITY_SEQUENCE: CinematicSequence = {
  id: "city-cinematic",
  duration: 27,
  route: {
    speed: 3,
    // La calzada del blockout está en y = −0.02 (Codex, motion/README.md): con 0.1 el coche flotaba 12 cm.
    y: -0.02,
    segments: [
      { kind: "line", from: [-34, -1.6], to: [17, -1.6] },
      { kind: "arc", center: [17, -6.6], radius: 5, fromAngle: Math.PI / 2, toAngle: 0 },
      { kind: "line", from: [22, -6.6], to: [22, -24] },
    ],
  },
  shots: [
    { id: "establishing", sceneId: "city-wide", start: 0, end: 5, space: space("city-wide") },
    { id: "columns", sceneId: "city-columns", start: 5, end: 12.5, space: space("city-columns") },
    { id: "corner", sceneId: "city-corner", start: 12.5, end: 27, space: space("city-corner") },
  ],
  lights: CAR_LIGHTS,
};
