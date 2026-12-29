import type { GameSceneConfig, GameVec2, ScenePlane } from "@pointclick-engine/engine-core";
import { depthScaleRows, groundBehind, standAt } from "../../adventure-content/layout";
import { MINE_BOXES, placeholderPlanes } from "./placeholders";

export const SOURCE_SIZE = [1672, 941] as const;
export const ORIGINAL = "/assets/lab/foreground/mine/original-v2.png";
export const CLEAN = "/assets/lab/foreground/mine/clean-v1.png";
const normalized = (points: GameVec2[]): GameVec2[] => points.map(([x, y]) => [x / SOURCE_SIZE[0], y / SOURCE_SIZE[1]]);

/** Outlines drawn over mine-tunnel/v2.png: they keep the pixels of the original rock. */
export const ROCKS = [
  { id: "mine-rocks-left", mask: normalized([
    [0, 795], [49, 773], [59, 774], [108, 791], [113, 798], [132, 838],
    [140, 838], [150, 841], [155, 832], [199, 823], [212, 823], [253, 838],
    [259, 845], [277, 865], [295, 862], [306, 863], [331, 877], [343, 892],
    [356, 889], [400, 904], [407, 911], [422, 941], [0, 941],
  ]) },
  { id: "mine-rocks-right", mask: normalized([
    [1265, 941], [1273, 919], [1283, 912], [1298, 906], [1310, 909],
    [1318, 913], [1319, 899], [1328, 891], [1340, 889], [1357, 895],
    [1363, 897], [1377, 858], [1427, 830], [1450, 822], [1469, 821],
    [1510, 834], [1536, 767], [1595, 746], [1648, 727], [1659, 726],
    [1672, 732], [1672, 941],
  ]) },
] as const;

export const INITIAL_SETTINGS = { rocks: true, left: true, right: true, placeholder: true, occlusion: true, follow: false, depth: 0.15 };
export type ForegroundSettings = typeof INITIAL_SETTINGS;
export const SPOTS = [
  { id: "beam-far", label: "Viga del fondo", position: standAt(960, 580) },
  { id: "beam-middle", label: "Viga intermedia", position: standAt(960, 680) },
  { id: "box-back", label: "Detrás del placeholder", position: standAt(585, 610) },
  { id: "box-front", label: "Delante del placeholder", position: standAt(585, 770) },
  { id: "cyan-back", label: "Detrás de la caja cian", position: standAt(1530, 725) },
  { id: "left-back", label: "Más al fondo · izquierda", position: standAt(120, 980) },
  { id: "left-front", label: "Hacia la cámara · izquierda", position: standAt(120, 1030) },
  { id: "right-back", label: "Más al fondo · derecha", position: standAt(1720, 980) },
  { id: "right-front", label: "Hacia la cámara · derecha", position: standAt(1720, 1030) },
  { id: "center", label: "Volver al centro", position: standAt(960, 890) },
];

/** Margin of coverage for the antialiasing of the native cut-out (1024×576), without leaving the frame. */
function paddedMask(mask: GameVec2[], side: "left" | "right", pixels: number): GameVec2[] {
  return mask.map(([x, y]) => [
    x === 0 || x === 1 ? x : Math.max(0, Math.min(1, x + (side === "left" ? pixels : -pixels) / SOURCE_SIZE[0])),
    y === 1 ? 1 : Math.max(0, y - pixels / SOURCE_SIZE[1]),
  ]);
}

export function foregroundPlanes(settings: ForegroundSettings): ScenePlane[] {
  return [
    // The generated floor only shows in the gaps of the rocks. The rest of the background is still the original, without any changes imagegen may
    // have made outside the corners.
    ...ROCKS.map((rock, index): ScenePlane => ({
      id: `${rock.id}-floor`, image: CLEAN,
      mask: paddedMask(rock.mask, index === 0 ? "left" : "right", 8), depth: -0.00001,
    })),
    ...(settings.rocks ? ROCKS.map((rock): ScenePlane => ({
      id: rock.id, image: ORIGINAL, mask: paddedMask(rock.mask, rock.id.endsWith("left") ? "left" : "right", 2),
      // Without baseZ and with a positive depth, the engine paints the plane over every actor. The minimum keeps that order with a fixed camera, and
      // also if the slider reaches zero.
      depth: settings.follow ? Math.max(0.00001, settings.depth) : 0.00001,
      ...(settings.occlusion ? {} : { baseZ: 0 }), // Only for the lab's comparison without occlusion.
    })) : []),
    ...MINE_BOXES.flatMap((box) => placeholderPlanes(box, settings.placeholder, settings.occlusion)),
  ];
}

export function buildForegroundScene(settings: ForegroundSettings): GameSceneConfig {
  return {
    id: "lab-foreground-mine", label: "Mina · rocas de primer plano", background: ORIGINAL,
    playerSpawn: standAt(960, 890), ground: groundBehind(560), walls: MINE_BOXES.map((box) => box.wall), interactions: [],
    // Roughly 55–60% of the gap of the frames: 90 px far away and 540 px close by.
    depthScale: depthScaleRows({ by: 580, px: 90 }, { by: 1040, px: 540 }, 560),
    planes: foregroundPlanes(settings),
    camera: settings.follow ? { follow: { x: 0.8, y: 0.15, smoothing: 0.35 } } : undefined,
  };
}
