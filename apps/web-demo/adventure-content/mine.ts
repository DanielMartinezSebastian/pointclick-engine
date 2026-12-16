// adv-mine montada por piezas (20.13, 20.20, 20.23): el túnel entre el pueblo y el backlog. Sin puzzles: se cruza.
//
// - Fondo VACÍO (raw/mine-base): el túnel sin postes cercanos, cajas, farol ni nota, iluminado y oscuro.
//   La mina está en penumbra: la linterna de David (20.21) es la luz principal y el farol, una luz cálida local.
// - Cada elemento es un asset propio (assets-src/generated/mine-layers.mjs), con su versión oscura y a
//   profundidad 0 (no se mueven con la cámara): los postes (un marco por pieza) y los objetos (cajas TODO
//   con el pico, PLACEHOLDER, caja de cristal cian, nota y farol). Se pintan en el orden de sus pies
//   (`baseZ`); cada uno tapa a David cuando está detrás. Nada tiene que casar con algo pintado debajo.
// - Los postes y las cajas proyectan la sombra de la linterna y del farol (`castShadow`, ADR-0017; el motor
//   admite 4 piezas por escena) y las dos paredes de roca del túnel la reciben (`shadowWalls`, 20.22).
// - Las rocas de las esquinas de abajo son planos de primer plano que SIEMPRE tapan a David (depth
//   positivo, sin baseZ; Codex, /lab/foreground?scene=mine): debajo, una placa limpia repone el suelo.
import type { SceneAtmosphere, SceneLighting, ScenePlane, ShadowWall } from "@pointclick-engine/engine-core";

import pieces from "../assets-src/generated/mine-layers.json";
import { areaSize, depthScaleRows, floorBlock, floorZ, lightAt } from "./layout";

const BG = "/assets/adventure/background";

/** Las rocas pintadas en las esquinas de abajo, trazadas sobre el original (1672x941). */
const MINE_ROCKS: { id: string; side: "left" | "right"; mask: [number, number][] }[] = [
  {
    id: "mine-rocks-left", side: "left", mask: [
      [0, 795], [49, 773], [59, 774], [108, 791], [113, 798], [132, 838], [140, 838], [150, 841],
      [155, 832], [199, 823], [212, 823], [253, 838], [259, 845], [277, 865], [295, 862], [306, 863],
      [331, 877], [343, 892], [356, 889], [400, 904], [407, 911], [422, 941], [0, 941],
    ],
  },
  {
    id: "mine-rocks-right", side: "right", mask: [
      [1265, 941], [1273, 919], [1283, 912], [1298, 906], [1310, 909], [1318, 913], [1319, 899],
      [1328, 891], [1340, 889], [1357, 895], [1363, 897], [1377, 858], [1427, 830], [1450, 822],
      [1469, 821], [1510, 834], [1536, 767], [1595, 746], [1648, 727], [1659, 726], [1672, 732], [1672, 941],
    ],
  },
];
const MINE_SOURCE = [1672, 941] as const;
/** Máscara normalizada con margen hacia dentro de la roca (antialias del recorte), como en el laboratorio. */
const rockMask = ({ side, mask }: (typeof MINE_ROCKS)[number], pixels: number): [number, number][] => mask.map(([x, y]) => [
  x === 0 || x === MINE_SOURCE[0] ? x / MINE_SOURCE[0]
    : Math.max(0, Math.min(1, (x + (side === "left" ? pixels : -pixels)) / MINE_SOURCE[0])),
  y === MINE_SOURCE[1] ? 1 : Math.max(0, (y - pixels) / MINE_SOURCE[1]),
]);
const minePx = (points: [number, number][]): [number, number][] => points.map(([x, y]) => [x / MINE_SOURCE[0], y / MINE_SOURCE[1]]);

/** Los muros de las dos cajas (la PLACEHOLDER y la de cristal cian): su huella en el suelo. */
export const MINE_BOXES = [
  { id: "mine-placeholder", wall: floorBlock(485, 635, 680, 710) },
  { id: "mine-collision-box", wall: floorBlock(1400, 735, 1670, 795) },
];

type Piece = { rect: [number, number, number, number]; footRow1080: number };
const piece = (name: keyof typeof pieces): Piece => pieces[name] as unknown as Piece;
/** Una pieza del recorte: su imagen clara y oscura, su caja y su línea de suelo (fila del fondo 1920x1080). */
const pieceAt = (
  name: keyof typeof pieces,
  extra: Partial<ScenePlane> & { footRow?: number } = {},
): ScenePlane => {
  const { footRow, ...rest } = extra;
  return {
    id: `mine-${name}`,
    image: `${BG}/mine-${name}.png`,
    dark: `${BG}/mine-${name}-dark.png`,
    rect: piece(name).rect,
    depth: 0,
    baseZ: floorZ(footRow ?? piece(name).footRow1080),
    ...rest,
  };
};

/**
 * Sombras de las piezas: solo la linterna y el farol (el brillo del fondo del túnel no tapa), duras.
 * El motor proyecta como mucho 4 piezas por escena: los tres postes cercanos y las cajas TODO.
 */
const SHADOW = { lights: ["torch", "mine-lantern"], softness: 0, strength: 0.85 };

/** El pie del segundo poste de la derecha: no se atraviesa, se rodea o se pasa por detrás. */
export const MINE_POST_WALLS = [floorBlock(1343, 668, 1440, 696)];

/** Grupo del tramo lejano: su propia niebla oscura violeta y las luces que le llegan (ADR-0016). */
const FAR_GROUP = "mine-far";
const FAR_LIGHT_GROUPS = ["background", FAR_GROUP];

export const MINE_ATMOSPHERE: SceneAtmosphere[] = [{ group: FAR_GROUP, fog: { color: "#2a1d4a", density: 0.35 } }];

export const MINE_PLANES: ScenePlane[] = [
  // El tramo lejano del túnel, detrás del fondo y visto por su hueco: con su mapa de profundidad (el
  // punto de fuga se desplaza lo que `depth`, el borde no) se mueve menos que el fondo.
  {
    id: "mine-far",
    image: `${BG}/mine-far.jpg`,
    dark: `${BG}/mine-far-dark.jpg`,
    emissive: `${BG}/mine-far-emissive.jpg`,
    depthMap: `${BG}/mine-far-depth.png`,
    rect: [0.29025, 0.22954, 0.42011, 0.41977],
    mask: minePx([[650, 300], [1020, 300], [1030, 540], [640, 540]]),
    depth: -0.3,
    group: FAR_GROUP,
  },
  // Bajo las rocas, el suelo limpio; encima, la roca recortada del propio fondo (siempre delante).
  ...MINE_ROCKS.map((rock): ScenePlane => ({
    id: `${rock.id}-floor`, image: `${BG}/bg-mine-clean.jpg`, dark: `${BG}/bg-mine-clean-dark.jpg`, mask: rockMask(rock, 8), depth: -0.00001,
  })),
  ...MINE_ROCKS.map((rock): ScenePlane => ({ id: rock.id, mask: rockMask(rock, 2), depth: 0.15 })),
  // Los postes, de atrás adelante.
  pieceAt("post-far"),
  pieceAt("post-second", { castShadow: SHADOW }),
  pieceAt("post-left", { castShadow: SHADOW }),
  pieceAt("post-right", { castShadow: SHADOW }),
  // Los objetos. El farol cuelga de la viga del segundo marco, por detrás de ella; la nota, clavada en el
  // poste izquierdo, por delante de él (su línea de suelo, la del poste).
  { ...pieceAt("lantern", { footRow: 640 }), emissive: `${BG}/mine-lantern-emissive.png` },
  // Delante del segundo marco, como en el dibujo (su pie pintado queda unas filas por encima del del poste).
  pieceAt("placeholder", { footRow: piece("post-second").footRow1080 + 3 }),
  { ...pieceAt("glass"), emissive: `${BG}/mine-glass-emissive.png` },
  pieceAt("crates", { castShadow: SHADOW }),
  pieceAt("note", { footRow: piece("post-left").footRow1080 + 1 }),
];

/** David a un 55–60 % del hueco de las vigas (owner, 2026-12-15): 90 px al fondo, 540 px cerca. */
export const MINE_DEPTH = depthScaleRows({ by: 580, px: 90 }, { by: 1040, px: 540 }, 560);

/** Las dos paredes de roca del túnel (sobre `raw/mine-base`, 1671x941): donde caen las sombras de los postes. */
const BASE_SIZE = [1671, 941] as const;
const basePx = (points: [number, number][]): [number, number][] => points.map(([x, y]) => [x / BASE_SIZE[0], y / BASE_SIZE[1]]);
export const MINE_SHADOW_WALLS: ShadowWall[] = [
  {
    id: "wall-left",
    mask: basePx([[0, 0], [600, 230], [645, 250], [645, 505], [520, 535], [300, 610], [130, 690], [0, 720]]),
    base: basePx([[0, 720], [130, 690], [300, 610], [520, 535], [645, 505]]),
  },
  {
    id: "wall-right",
    mask: basePx([[1671, 0], [1071, 230], [1060, 250], [1060, 505], [1200, 540], [1330, 590], [1450, 640], [1671, 720]]),
    base: basePx([[1060, 505], [1200, 540], [1330, 590], [1450, 640], [1671, 720]]),
  },
];

/**
 * La mina en penumbra: ambiente bajo y fondo oscuro; la luz principal es la linterna de David (la
 * del jugador, 20.21) y el farol, una luz cálida local colgada de la viga.
 */
export const MINE_LIGHTING: SceneLighting = {
  ambient: { color: "#7f78a0", intensity: 0.3 },
  dark: `${BG}/mine-base-dark.jpg`,
  emissive: `${BG}/mine-base-emissive.jpg`,
  shadowWalls: MINE_SHADOW_WALLS,
  lights: [
    // El farol colgado de la viga.
    { id: "mine-lantern", kind: "point", position: lightAt(965, 265, 600), color: "#ffb35c", intensity: 1, radius: 6, profile: "flame", groups: FAR_LIGHT_GROUPS },
    // El brillo violeta del fondo del túnel, hacia el backlog.
    { id: "tunnel-glow", kind: "area", position: lightAt(965, 500, 556), size: areaSize(220, 120), color: "#a46bff", intensity: 0.6, radius: 5, groups: FAR_LIGHT_GROUPS },
  ],
};

export const MINE_BACKGROUND = `${BG}/mine-base.jpg`;
