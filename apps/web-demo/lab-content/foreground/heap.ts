import type { GameVec2, GameVec3, ScenePlane } from "@pointclick-engine/engine-core";
import { floorBlock, standAt } from "../../adventure-content/layout";
import type { ForegroundSettings } from "./mine";

export const HEAP_ORIGINAL = "/assets/adventure/background/bg-heap.jpg";
export const HEAP_CLEAN = "/assets/lab/foreground/heap/clean-v1.png";
// In this test it is possible to go behind the rocks in front; the side wall stays.
export const HEAP_REVIEW_WALLS = [floorBlock(1700, 560, 1920, 830)];
const SIZE = [1920, 1080] as const;
const normalized = (points: GameVec2[]): GameVec2[] => points.map(([x, y]) => [x / SIZE[0], y / SIZE[1]]);

/** Outlines of the background as served, including the side of the rock on the left whose texture is missing. */
export const HEAP_ROCKS = [
  { id: "heap-rocks-left", side: "left" as const, mask: normalized([
    [0, 814], [59, 796], [78, 796], [143, 818], [156, 837], [179, 863],
    [194, 880], [212, 914], [224, 927], [240, 923], [264, 916], [278, 920],
    [313, 934], [324, 947], [350, 1001], [369, 1010], [382, 1028], [403, 1080], [0, 1080],
  ]) },
  { id: "heap-rocks-right", side: "right" as const, mask: normalized([
    [1490, 1080], [1505, 1045], [1514, 1041], [1514, 1034], [1539, 982],
    [1546, 976], [1578, 969], [1589, 971], [1621, 987], [1646, 927], [1653, 922],
    [1701, 905], [1727, 903], [1787, 918], [1827, 806], [1835, 795],
    [1898, 773], [1910, 772], [1920, 774], [1920, 1080],
  ]) },
];

/** Coverage for the antialiasing of the native mask, within the limits of the frame. */
function paddedMask(rock: typeof HEAP_ROCKS[number], pixels: number): GameVec2[] {
  return rock.mask.map(([x, y]) => [
    x === 0 || x === 1 ? x : Math.max(0, Math.min(1, x + (rock.side === "left" ? pixels : -pixels) / SIZE[0])),
    y === 1 ? 1 : Math.max(0, y - pixels / SIZE[1]),
  ]);
}

export const HEAP_SPOTS: { id: string; label: string; position: GameVec3 }[] = [
  { id: "left-back", label: "Más al fondo · izquierda", position: standAt(170, 980) },
  { id: "left-front", label: "Hacia la cámara · izquierda", position: standAt(170, 1030) },
  { id: "right-back", label: "Más al fondo · derecha", position: standAt(1750, 980) },
  { id: "right-front", label: "Hacia la cámara · derecha", position: standAt(1750, 1030) },
  { id: "center", label: "Volver al centro", position: standAt(960, 890) },
];

export function heapPlanes(settings: ForegroundSettings): ScenePlane[] {
  const depth = settings.follow ? Math.max(0.00001, settings.depth) : 0.00001;
  return [
    // The clean floor covers the rocks painted underneath; the rest keeps the original background.
    ...HEAP_ROCKS.map((rock): ScenePlane => ({ id: `${rock.id}-floor`, image: HEAP_CLEAN, mask: paddedMask(rock, 8), depth: -0.00001 })),
    ...HEAP_ROCKS.filter((rock) => settings.rocks && settings[rock.side]).map((rock): ScenePlane => ({
      id: rock.id, image: HEAP_ORIGINAL, mask: paddedMask(rock, 2), depth,
      ...(settings.occlusion ? {} : { baseZ: 0 }),
    })),
  ];
}
