// From a scene of the lab to one of the engine: its data, the same scene as an object (to play it here) and as code (to take it away). Pure.
import { sceneAuthoring, type GameSceneConfig } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA } from "@pointclick-engine/engine-core/advanced";
import { boxOf, frontsOf, hasFloor, hasGlow, rowOf, seenAt, type Backdrop, type Front, type Piece, type Space } from "@pointclick-engine/engine-studio/pixel";
import type { SceneSet } from "./sets";

type Point = [number, number];
/** Everything the engine has to know, in pixels of the background. */
export type SceneData = {
  id: string; name: string; width: number; height: number; ambient: number; /** What shines by itself, if anything does. */ glow?: string; spawn: Point; floor: Point[]; blocked: Point[][];
  lamps: { x: number; y: number; /** The row of the floor under it. */ row: number; color: string; /** In pixels. */ reach: number; strength: number }[];
  /** Pieces of the background that go in front of whoever is further back than `row`. */
  fronts: { file: string; glow?: string; x: number; y: number; width: number; height: number; row: number }[];
  pieces: { id: string; name: string; files: string[]; fps: number; x: number; y: number; width: number; height: number; row: number }[];
};

const whole = (points: readonly (readonly [number, number])[]): Point[] => points.map(([x, y]) => [Math.round(x), Math.round(y)]);
const digits = (n: number) => String(n + 1).padStart(4, "0");

export function describeScene({ id, name, backdrop, space, set, angle, floorRow, ambient, pieces, fileOf }: {
  id: string; name: string; backdrop: Backdrop; space: Space | null; set?: SceneSet; /** How much the set is turned, in degrees. */ angle: number; floorRow: number; ambient: number; pieces: readonly Piece[]; fileOf: (piece: Piece) => string;
}): { data: SceneData; fronts: Front[] } {
  const { width, height } = backdrop, deep = hasFloor(space) ? space : null, turn = -angle * Math.PI / 180, inside = ([x, y]: Point): Point => [Math.min(width - 4, Math.max(4, x)), Math.min(height - 3, Math.max(floorRow, y))];
  const place = (x: number, y: number, z: number): Point => { const [px, py] = seenAt(deep!, x * Math.cos(turn) + z * Math.sin(turn), y, z * Math.cos(turn) - x * Math.sin(turn)); return [Math.round(px), Math.round(py)]; };
  const own = deep && set, floor = own ? set.floor.map(([x, z]) => inside(place(x, 0, z))) : whole([[4, floorRow], [width - 4, floorRow], [width - 4, height - 3], [4, height - 3]]);
  const blocked = own ? set.blocks.map(([x0, z0, x1, z1]) => [place(x0, 0, z0), place(x1, 0, z0), place(x1, 0, z1), place(x0, 0, z1)]) : [];
  for (const piece of pieces) if (piece.solid) { const half = piece.drawing.base / 2 + 2, row = rowOf(piece), back = Math.max(3, piece.drawing.base * .22); blocked.push(whole([[piece.x - half, row - back], [piece.x + half, row - back], [piece.x + half, row + 2], [piece.x - half, row + 2]])); }
  const fronts = frontsOf(backdrop, deep, floorRow), [left, right, top, bottom] = [Math.min(...floor.map((p) => p[0])), Math.max(...floor.map((p) => p[0])), Math.min(...floor.map((p) => p[1])), Math.max(...floor.map((p) => p[1]))];
  const free = ([x, y]: Point) => !blocked.some((b) => x > Math.min(...b.map((p) => p[0])) - 6 && x < Math.max(...b.map((p) => p[0])) + 6 && y > Math.min(...b.map((p) => p[1])) - 3 && y < Math.max(...b.map((p) => p[1])) + 3);
  // Near the middle of the floor, where nothing is in the way.
  const y = Math.round(top + (bottom - top) * .72), tries: Point[] = [0, .1, -.1, .2, -.2, .3, -.3, .4, -.4].map((k) => [Math.round((left + right) / 2 + (right - left) * k), y]), spawn = tries.find(free) ?? tries[0]!;
  return { fronts, data: {
    id, name, width, height, ambient, spawn, floor, blocked, ...(hasGlow(backdrop) ? { glow: "glow.png" } : {}),
    lamps: own ? (set.lamps ?? []).map((l) => { const [x, y] = place(l.x, l.y, l.z); return { x, y, row: place(l.x, 0, l.z)[1], color: l.color, reach: Math.round(l.reach / deep.unit), strength: l.strength }; }) : [],
    fronts: fronts.map((f, i) => ({ file: `front-${i + 1}.png`, ...(f.glow ? { glow: `front-${i + 1}-glow.png` } : {}), x: f.x, y: f.y, width: f.picture.width, height: f.picture.height, row: f.row })),
    pieces: pieces.map((piece) => ({ id: piece.id, name: piece.name, files: piece.drawing.frames.map((_, i) => `${fileOf(piece)}_${digits(i)}.png`), fps: piece.drawing.fps, ...boxOf(piece), row: rowOf(piece) })),
  } };
}

/** The scene, ready for `createGameRuntime`. `url` says where each of its files is. */
export function sceneOf(data: SceneData, url: (file: string) => string): GameSceneConfig {
  const { width, height } = data, kit = sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame: [width, height] }, groundHalfWidth: (DEFAULT_SCENE_CAMERA.viewHeight * width) / height / 2 });
  const rect = ({ x, y, width: w, height: h }: { x: number; y: number; width: number; height: number }): [number, number, number, number] => [x / width, y / height, w / width, h / height], ground = kit.groundWalk(data.floor);
  return {
    id: data.id, label: data.name, background: url("background.png"), playerSpawn: kit.standAt(...data.spawn),
    ground: { ...ground, walkable: { ...ground.walkable, clearance: [0.05, 0.05] }, areas: data.blocked.map((outline, i) => ({ id: `blocked-${i + 1}`, outline: kit.walkArea(outline).outline, blocked: true })) },
    walls: [], interactions: [], pixelArt: { frame: [width, height], scale: [1, 1], walkSpeed: 62 },
    lighting: { ambient: { color: "#ffffff", intensity: data.ambient }, ...(data.glow ? { emissive: url(data.glow) } : {}), spriteShadows: { strength: 0.2, softness: 1, contact: 0.35, contactSize: 0.7, contactSoftness: 1 },
      lights: data.lamps.map((l, i) => ({ id: `lamp-${i + 1}`, kind: "point", position: kit.lightAt(l.x, l.y, l.row), color: l.color, intensity: l.strength, radius: l.reach * kit.UNIT })) },
    planes: [
      ...data.fronts.map((f, i) => ({ id: `front-${i + 1}`, image: url(f.file), ...(f.glow ? { emissive: url(f.glow) } : {}), rect: rect(f), depth: 0, baseZ: kit.floorZ(f.row) })),
      ...data.pieces.filter((p) => p.files.length === 1).map((p) => ({ id: p.id, image: url(p.files[0]!), rect: rect(p), depth: 0, baseZ: kit.floorZ(p.row) })),
    ],
    sprites: data.pieces.filter((p) => p.files.length > 1).map((p) => ({ id: p.id, animation: "main", baseZ: kit.floorZ(p.row), animations: { main: { fps: p.fps, loop: true, frames: p.files.map((file) => ({ image: url(file), rect: rect(p) })) } } })),
  };
}

const list = (points: readonly Point[]) => `[${points.map(([x, y]) => `[${x}, ${y}]`).join(", ")}]`;
/** The same scene as `sceneOf`, written so that it can be read and changed by hand. */
export function sceneCode(data: SceneData): string {
  const { width, height } = data, box = (p: { x: number; y: number; width: number; height: number }) => `rect(${p.x}, ${p.y}, ${p.width}, ${p.height})`, text = JSON.stringify, still = data.pieces.filter((p) => p.files.length === 1), moving = data.pieces.filter((p) => p.files.length > 1);
  const variable = data.id.replace(/-(\w)/g, (_, c: string) => c.toUpperCase()).replace(/^\d/, "_$&");
  return `import { sceneAuthoring, type GameSceneConfig } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA } from "@pointclick-engine/engine-core/advanced";

// Copy the pictures to public/scenes/${data.id}, or change this path. Every place is in pixels of the background.
const ROOT = "/scenes/${data.id}", WIDTH = ${width}, HEIGHT = ${height};
const kit = sceneAuthoring({ camera: { ...DEFAULT_SCENE_CAMERA, frame: [WIDTH, HEIGHT] }, groundHalfWidth: (DEFAULT_SCENE_CAMERA.viewHeight * WIDTH) / HEIGHT / 2 });
const rect = (x: number, y: number, w: number, h: number): [number, number, number, number] => [x / WIDTH, y / HEIGHT, w / WIDTH, h / HEIGHT];
const ground = kit.groundWalk(${list(data.floor)});

export const ${variable}: GameSceneConfig = {
  id: ${text(data.id)},
  label: ${text(data.name)},
  background: \`\${ROOT}/background.png\`,
  playerSpawn: kit.standAt(${data.spawn.join(", ")}),
  ground: {
    ...ground,
    walkable: { ...ground.walkable, clearance: [0.05, 0.05] },
    // What whoever walks goes around.
    areas: [${data.blocked.map((outline, i) => `\n      { id: "blocked-${i + 1}", outline: kit.walkArea(${list(outline)}).outline, blocked: true },`).join("")}${data.blocked.length ? "\n    " : ""}],
  },
  walls: [],
  interactions: [],
  pixelArt: { frame: [WIDTH, HEIGHT], scale: [1, 1], walkSpeed: 62 },
  lighting: {
    ambient: { color: "#ffffff", intensity: ${data.ambient} },${data.glow ? `\n    emissive: \`\${ROOT}/${data.glow}\`,` : ""}
    spriteShadows: { strength: 0.2, softness: 1, contact: 0.35, contactSize: 0.7, contactSoftness: 1 },
    lights: [${data.lamps.map((l, i) => `\n      { id: "lamp-${i + 1}", kind: "point", position: kit.lightAt(${l.x}, ${l.y}, ${l.row}), color: ${text(l.color)}, intensity: ${l.strength}, radius: ${l.reach} * kit.UNIT },`).join("")}${data.lamps.length ? "\n    " : ""}],
  },
  // \`baseZ\` is where each one touches the floor: whoever is further back goes behind.
  planes: [${data.fronts.map((f, i) => `\n    { id: "front-${i + 1}", image: \`\${ROOT}/${f.file}\`,${f.glow ? ` emissive: \`\${ROOT}/${f.glow}\`,` : ""} rect: ${box(f)}, depth: 0, baseZ: kit.floorZ(${f.row}) },`).join("")}${still.map((p) => `\n    { id: ${text(p.id)}, image: \`\${ROOT}/${p.files[0]}\`, rect: ${box(p)}, depth: 0, baseZ: kit.floorZ(${p.row}) },`).join("")}${data.fronts.length + still.length ? "\n  " : ""}],
  sprites: [${moving.map((p) => `
    {
      id: ${text(p.id)}, animation: "main", baseZ: kit.floorZ(${p.row}),
      animations: { main: { fps: ${p.fps}, loop: true, frames: Array.from({ length: ${p.files.length} }, (_, i) => ({ image: \`\${ROOT}/${p.files[0]!.replace(/0001\.png$/, "")}\${String(i + 1).padStart(4, "0")}.png\`, rect: ${box(p)} })) } },
    },`).join("")}${moving.length ? "\n  " : ""}],
};
`;
}
