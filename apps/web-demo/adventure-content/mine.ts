// adv-mine por capas (20.13, 20.20): el túnel entre el pueblo y el backlog. Sin puzzles: se cruza.
//
// - Fondo sin postes (raw/mine-no-posts), iluminado y oscuro; la mina está en penumbra y la
//   linterna de David (20.21) es la luz principal, con el farol como luz cálida local.
// - Los postes de madera son piezas propias (assets-src/generated/mine-layers.mjs), una por marco:
//   el más cercano a cada lado, el segundo y el lejano. Cada una tapa a David cuando está detrás
//   (`baseZ` en su pie) y proyecta la sombra de la linterna y del farol (`castShadow`, ADR-0017).
// - Las rocas de las esquinas de abajo son planos de primer plano que SIEMPRE tapan a David (depth
//   positivo, sin baseZ; Codex, /lab/foreground?scene=mine): debajo, una placa limpia repone el
//   suelo. Las dos cajas (PLACEHOLDER y la cian) son piezas de cristal con su huella, como el pueblo.
import type { SceneAtmosphere, SceneLighting, ScenePlane } from "@pointclick-engine/engine-core";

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

export const MINE_BOXES = [
  {
    id: "mine-placeholder", image: `${BG}/placeholder-glass.svg`, clean: `${BG}/mine-placeholder-clean.jpg`, cleanDark: `${BG}/mine-placeholder-clean-dark.jpg`,
    rect: [480 / 1920, 500 / 1080, 210 / 1920, 228 / 1080] as [number, number, number, number], baseRow: 685,
    wall: floorBlock(485, 635, 680, 710),
    mask: minePx([[410, 453], [468, 438], [598, 449], [598, 575], [539, 604], [406, 587]]),
  },
  {
    id: "mine-collision-box", image: `${BG}/collision-box.svg`, clean: `${BG}/mine-cyan-clean.jpg`, cleanDark: `${BG}/mine-cyan-clean-dark.jpg`,
    rect: [1390 / 1920, 552 / 1080, 300 / 1920, 260 / 1080] as [number, number, number, number], baseRow: 765,
    wall: floorBlock(1400, 735, 1670, 795),
    mask: minePx([[1200, 489], [1260, 475], [1478, 510], [1480, 669], [1414, 694], [1199, 657]]),
  },
];

/**
 * Los postes de madera: una pieza por marco, con su versión oscura. `rect` es la caja de la pieza
 * sobre el cuadro (x, y, ancho, alto en fracciones) y `foot` la fila de su pie en px del fondo
 * (1920x1080). El más cercano a cada lado queda fuera del suelo transitable; en el segundo y el lejano
 * David puede ponerse detrás y quedar tapado en parte. Cuanto más cerca, más se desplaza con la cámara.
 */
const MINE_POSTS = [
  { id: "left", rect: [0.02811, 0, 0.23624, 0.74283], foot: 800, depth: 0.12 },
  { id: "right", rect: [0.72069, 0, 0.27931, 0.74283], foot: 800, depth: 0.12 },
  { id: "second", rect: [0.2494, 0.09777, 0.4994, 0.54198], foot: 689, depth: 0.06 },
  { id: "far", rect: [0.35706, 0.25611, 0.28648, 0.31881], foot: 619, depth: 0.03 },
] as const;

/** Sombras de los postes: solo la linterna y el farol (el brillo del fondo del túnel no tapa), duras. */
const POST_SHADOW = { lights: ["torch", "mine-lantern"], softness: 0, strength: 0.85 };

/**
 * El pie del segundo poste de la derecha: no se atraviesa, se rodea o se pasa por detrás. Los del
 * lejano caen en la franja estrecha por detrás de la caja PLACEHOLDER, por la que se llega a las cajas TODO.
 */
export const MINE_POST_WALLS = [floorBlock(1343, 668, 1440, 696)];

/** Grupo del tramo lejano: su propia niebla oscura violeta y las luces que le llegan (ADR-0016). */
const FAR_GROUP = "mine-far";
const FAR_LIGHT_GROUPS = ["background", FAR_GROUP];

export const MINE_ATMOSPHERE: SceneAtmosphere[] = [{ group: FAR_GROUP, fog: { color: "#2a1d4a", density: 0.35 } }];

export const MINE_PLANES: ScenePlane[] = [
  // El tramo lejano del túnel, detrás del fondo y visto por su hueco: con su mapa de profundidad (el
  // punto de fuga se desplaza lo que `depth`, el borde no) se mueve menos que las vigas cercanas.
  {
    id: "mine-far",
    image: `${BG}/mine-far.jpg`,
    dark: `${BG}/mine-far-dark.jpg`,
    emissive: `${BG}/mine-far-emissive.jpg`,
    depthMap: `${BG}/mine-far-depth.png`,
    rect: [0.29007, 0.22954, 0.41986, 0.41977],
    mask: minePx([[650, 300], [1020, 300], [1030, 540], [640, 540]]),
    depth: -0.3,
    group: FAR_GROUP,
  },
  // Bajo las rocas, el suelo limpio; encima, la roca recortada del propio fondo (siempre delante).
  ...MINE_ROCKS.map((rock): ScenePlane => ({
    id: `${rock.id}-floor`, image: `${BG}/bg-mine-clean.jpg`, dark: `${BG}/bg-mine-clean-dark.jpg`, mask: rockMask(rock, 8), depth: -0.00001,
  })),
  ...MINE_ROCKS.map((rock): ScenePlane => ({ id: rock.id, mask: rockMask(rock, 2), depth: 0.15 })),
  ...MINE_BOXES.flatMap((box): ScenePlane[] => [
    { id: `${box.id}-floor`, image: box.clean, dark: box.cleanDark, mask: box.mask, depth: -0.00001 },
    { id: box.id, image: box.image, rect: box.rect, depth: 0.00001, baseZ: floorZ(box.baseRow) },
  ]),
  ...MINE_POSTS.map((post): ScenePlane => ({
    id: `mine-post-${post.id}`,
    image: `${BG}/mine-post-${post.id}.png`,
    dark: `${BG}/mine-post-${post.id}-dark.png`,
    rect: [post.rect[0], post.rect[1], post.rect[2], post.rect[3]],
    depth: post.depth,
    baseZ: floorZ(post.foot),
    castShadow: POST_SHADOW,
  })),
];

/** David a un 55–60 % del hueco de las vigas (owner, 2026-12-15): 90 px al fondo, 540 px cerca. */
export const MINE_DEPTH = depthScaleRows({ by: 580, px: 90 }, { by: 1040, px: 540 }, 560);

/**
 * La mina en penumbra: ambiente bajo y fondo oscuro; la luz principal es la linterna de David (la
 * del jugador, 20.21) y el farol, una luz cálida local colgada de la viga.
 */
export const MINE_LIGHTING: SceneLighting = {
  ambient: { color: "#7f78a0", intensity: 0.3 },
  dark: `${BG}/mine-tunnel-dark.jpg`,
  emissive: `${BG}/mine-tunnel-emissive.jpg`,
  lights: [
    // El farol colgado de la viga.
    { id: "mine-lantern", kind: "point", position: lightAt(965, 265, 600), color: "#ffb35c", intensity: 1, radius: 6, profile: "flame", groups: FAR_LIGHT_GROUPS },
    // El brillo violeta del fondo del túnel, hacia el backlog.
    { id: "tunnel-glow", kind: "area", position: lightAt(965, 500, 556), size: areaSize(220, 120), color: "#a46bff", intensity: 0.6, radius: 5, groups: FAR_LIGHT_GROUPS },
  ],
};

export const MINE_BACKGROUND = `${BG}/mine-tunnel.jpg`;
