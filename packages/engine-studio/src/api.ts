// The studio without a mouse: what an agent (or a test) uses. Everything goes in and comes out as JSON, and what goes wrong says what and how to put it right.
import { getSceneState } from "@pointclick-engine/engine-core";
import { getConditionContext, isHotspotVisible } from "@pointclick-engine/engine-core/advanced";
import { getStudioOverrides, setStudioOverrides, type StudioOverrides } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { STYLES } from "./pixel/settings";
import { picture } from "./panels/eye";
import { done, failed, type Result } from "./result";
import { differs, type Difference } from "./stage/differs";
import { gridOf } from "./stage/native";
import type { Piece, PieceChange, Stage, StudioFile } from "./stage/stage";

const COMMANDS = {
  help: "() → what there is",
  observe: "() → the room that is seen, its pixels, its pieces and what is switched off",
  open: "({ url, id?, x?, y?, height? }) → opens a model or a picture and stands it in the room. x and y are the pixel of its foot",
  change: "(id, { x?, y?, height?, angle?, depthRow?, hidden?, locked?, lit?, scene?, settings? }) → what is not said stays as it is. `lit`: the lights of the room light it, as they are at each moment",
  duplicate: "(id) → another one like it, beside it",
  style: "(id, name) → one of the styles of `help`",
  light: "(id, on = true) → paints on it, once and for all, the light that there is now where it stands. For one that is alive, `change(id, { lit: true })`",
  remove: "(id)",
  undo: "() → the pieces as they were before the last order",
  redo: "()",
  view: "({ lights?, shadows?, atmosphere?, sky?, weather?, particles?, cameraEffects?, time?, quality? }) → what is seen. `time: false` freezes what moves by itself, so that two pictures can be compared",
  snapshot: "() → { png, width, height, pieces, things, floor, player }: what is seen, as a data URL, and where everything is in it, in its pixels: the box of each piece and of each thing that can be touched, the outline of the floor (and its holes), and the feet of the player",
  compare: "({ png?, tolerance? }) → { pixels, share, box }: how much of what is seen now is different from `png` (without it, from the last `snapshot`), and where",
  save: "() → the pieces as text",
  restore: "(what `save` gave) → opens again those that have a `url`",
  zip: "() → the ZIP that the button downloads, in base64",
} as const;

/** The feet are drawn a little over the floor (`FEET_Y`, `sceneAuthoring`). */
const FEET = 0.2;
type Point = [x: number, y: number];
interface Box { id: string; x: number; y: number; width: number; height: number }
export interface Snapshot {
  png: string; width: number; height: number;
  /** The pieces of the studio. */
  pieces: Box[];
  /** What can be touched now, people included. */
  things: Box[];
  /** Where one walks. */
  floor: { outline: Point[]; holes: Point[][] };
  /** Their feet. */
  player: Point;
}

async function pixelsOf(png: string): Promise<{ width: number; height: number; data: Uint8ClampedArray }> {
  const image = new Image(); image.src = png; await image.decode();
  const canvas = document.createElement("canvas"); canvas.width = image.width; canvas.height = image.height; const paper = canvas.getContext("2d", { willReadFrequently: true })!; paper.drawImage(image, 0, 0);
  return { width: image.width, height: image.height, data: paper.getImageData(0, 0, image.width, image.height).data };
}

export function createStudioApi(stage: Stage) {
  let last: string | null = null;
  const seenNow = async () => {
    if (stage.getState().busy.length) return failed("busy", "Something is still being drawn.", "Wait for the answer of the last order.");
    const seen = await picture(); return seen ? done(seen) : failed("nothing-to-see", "The game is not being drawn.");
  };
  const wrong = (error: unknown, code: string, hint?: string) => failed(code, error instanceof Error ? error.message : String(error), hint);
  const api = {
    help: () => done({ commands: COMMANDS, styles: STYLES.map(({ id, name }) => ({ id, name })) }),
    observe() {
      const { sceneId, scene } = getSceneState(), [columns, rows] = gridOf(scene), { pieces, selected, busy, clips } = stage.getState();
      return done({ scene: sceneId, columns, rows, selected, busy: [...busy], view: { ...getStudioOverrides() }, pieces: pieces.map(({ settings, ...piece }) => ({ ...piece, clips: clips[piece.id] ?? [], palette: settings.palette, frames: settings.frames })) });
    },
    async open({ url, ...where }: { url: string; id?: string; x?: number; y?: number; height?: number }): Promise<Result<Piece>> {
      if (!url) return failed("no-url", "`open` needs the address of the file.", 'open({ url: "/models/chair.glb" })');
      try {
        const answer = await fetch(url); if (!answer.ok) return failed("not-found", `${url}: ${answer.status}.`);
        return await stage.open([new File([await answer.blob()], decodeURIComponent(new URL(url, location.href).pathname.split("/").pop() || "piece"))], { ...where, url });
      } catch (error) { return wrong(error, "cannot-fetch", "It has to be on this site, or on one that allows it."); }
    },
    change: (id: string, change: PieceChange) => stage.change(id, change),
    duplicate: (id: string) => stage.duplicate(id),
    style: (id: string, name: string) => stage.style(id, name),
    light: (id: string, on = true) => stage.light(id, on),
    remove: async (id: string) => stage.remove(id),
    undo: () => stage.undo(),
    redo: () => stage.redo(),
    view(change: Partial<StudioOverrides> = {}) {
      const known = getStudioOverrides(), odd = Object.keys(change).find((key) => !(key in known));
      return odd ? failed("no-such-layer", `There is no layer "${odd}".`, `There are: ${Object.keys(known).join(", ")}.`) : done({ ...setStudioOverrides(change) });
    },
    async snapshot(): Promise<Result<Snapshot>> {
      const taken = await seenNow(); if (!taken.ok) return taken;
      const { png, width, height, at, of } = taken.value, { scene, playerPosition } = getSceneState(), { ground } = scene, { minX, maxX, minZ, maxZ, y, walkable } = ground, context = getConditionContext();
      const round = ([x, y]: Point): Point => [Math.round(x), Math.round(y)], box = (id: string, from: Point, to: Point): Box => { const [x, y] = round(from), [right, bottom] = round(to); return { id, x, y, width: right - x, height: bottom - y }; };
      const onFloor = (points: readonly (readonly [number, number])[]) => points.map(([x, z]) => round(of([x, y + FEET, z])));
      last = png;
      return done({
        png, width, height, pieces: stage.boxes().map((piece) => box(piece.id, at(piece.x, piece.y), at(piece.x + piece.width, piece.y + piece.height))),
        things: (scene.hotspots ?? []).filter((thing) => isHotspotVisible(thing, context)).map(({ id, position: [x, y, z], halfSize: [w, h] }) => box(id, of([x - w, y + h, z]), of([x + w, y - h, z]))),
        floor: { outline: onFloor(walkable?.outline ?? [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]]), holes: (walkable?.holes ?? []).map(onFloor) },
        player: round(of([playerPosition[0], y + FEET, playerPosition[2]])),
      });
    },
    async compare({ png, tolerance = 0 }: { png?: string; tolerance?: number } = {}): Promise<Result<Difference>> {
      const before = png ?? last; if (!before) return failed("nothing-before", "There is nothing to compare with.", "Take a `snapshot` first, or give one: compare({ png }).");
      const taken = await seenNow(); if (!taken.ok) return taken;
      try {
        const [a, b] = await Promise.all([pixelsOf(before), pixelsOf(taken.value.png)]);
        return a.width === b.width && a.height === b.height ? done(differs(a.data, b.data, a.width, tolerance)) : failed("other-size", `One measures ${a.width}×${a.height}, and the other ${b.width}×${b.height}.`, "The window has to be the same size.");
      } catch (error) { return wrong(error, "bad-picture", "`png` is a data URL, as `snapshot` gives it."); }
    },
    save: () => done(stage.save()),
    async restore(session: StudioFile): Promise<Result<string[]>> {
      const without = session?.pieces?.filter((piece) => !piece.url).map((piece) => piece.id) ?? []; if (without.length) return failed("no-files", `These pieces have no \`url\` to be opened from: ${without.join(", ")}.`, "Open the ZIP with the button of the studio: it has their files.");
      try {
        const files: Record<string, File[]> = {}; for (const piece of session.pieces) { const answer = await fetch(piece.url!); if (!answer.ok) return failed("not-found", `${piece.url}: ${answer.status}.`); files[piece.id] = [new File([await answer.blob()], piece.url!.split("/").pop()!)]; }
        return await stage.restore(session, files);
      } catch (error) { return wrong(error, "cannot-restore"); }
    },
    async zip(): Promise<Result<string>> {
      const made = await stage.zip(); if (!made.ok) return made;
      let text = ""; for (let i = 0; i < made.value.length; i += 32768) text += String.fromCharCode(...made.value.subarray(i, i + 32768)); return done(btoa(text));
    },
  };
  return api;
}
export type StudioApi = ReturnType<typeof createStudioApi>;

declare global { interface Window { /** Only while the studio is open. */ __studio?: StudioApi } }
