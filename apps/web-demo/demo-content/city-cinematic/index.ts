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

/** Celda del atlas del coche: columna y fila (0 = las ocho direcciones, 1 = el giro). */
export type CarFrame = { column: number; row: number };

/**
 * El fotograma del coche para su dirección en la escena (x, z). Entre el perfil derecho y la trasera (alejándose
 * hacia la derecha: el giro de la esquina) usa los siete pasos del giro, de 15° en 15°; fuera de ese cuarto, la más
 * cercana de las ocho direcciones (`CinematicActorPose.view`). Pura.
 */
export function carFrame(heading: readonly [number, number], view: number): CarFrame {
  // 0° de espaldas (hacia −z), 90° perfil derecho (+x).
  const degrees = (Math.atan2(heading[0], -heading[1]) * 180) / Math.PI;
  if (degrees >= -car.turnStep / 2 && degrees <= 90 + car.turnStep / 2) {
    const step = Math.round((90 - Math.min(90, Math.max(0, degrees))) / car.turnStep);
    return { column: Math.min(car.turnFrames - 1, step), row: 1 };
  }
  return { column: view, row: 0 };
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

/** Faros (adelante, arriba, derecha en metros del coche), cola y su luz. Los faros no se iluminan al propio coche. */
const CAR_LIGHTS: CinematicActorLight[] = [
  ...[-0.55, 0.55].map((side, i): CinematicActorLight => ({
    id: `headlight-${i}`,
    kind: "spot",
    offset: [2.05, 0.72, side],
    aim: [1, -0.06, side * 0.08],
    color: "#ffe3b3",
    intensity: 3.2,
    radius: 34,
    angle: 0.95,
    softness: 0.5,
    hardness: 0.7,
    affects: { characters: false },
    // También a la capa lejana (el almacén del fondo de la transversal).
    groups: ["background", "far"],
    halo: { strength: 0.32, radius: 0.32 },
  })),
  {
    id: "taillights",
    kind: "point",
    offset: [-2.2, 0.7, 0],
    color: "#ff3b2e",
    intensity: 0.45,
    radius: 3,
    castShadows: false,
    affects: { characters: false },
  },
];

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
