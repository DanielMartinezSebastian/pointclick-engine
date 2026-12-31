// Several pictures of the same model, with the same colours, light and pixel: the views that are kept, and a big one in pieces that fit together. Pure, except for the ZIP.
import { strToU8, zipSync } from "three/examples/jsm/libs/fflate.module.js";
import { pan, type CameraView } from "./camera";
import { png, slug } from "./kit";
import type { Frame } from "./pixels";
import type { Picture } from "./sheet";
import type { Layer, Settings } from "./settings";

const CAMERA = ["angle", "elevation", "span", "targetX", "targetY", "targetZ", "cutNear", "cutFar", "size", "height"] as const satisfies readonly (keyof Settings)[];
/** A camera with a name. */
export interface SavedView { id: string; name: string; camera: Pick<Settings, (typeof CAMERA)[number]> }

export const cameraOf = (settings: Settings) => Object.fromEntries(CAMERA.map((key) => [key, settings[key]])) as SavedView["camera"];
/** A name that no other view has. */
export function newView(views: readonly SavedView[], settings: Settings, name?: string): SavedView {
  const ids = new Set(views.map(({ id }) => id)); let n = views.length + 1; while (!name && views.some((view) => view.name === `Vista ${n}`)) n++;
  const wanted = name?.trim() || `Vista ${n}`, base = slug(wanted) || "vista"; let id = base; for (let i = 2; ids.has(id); i++) id = `${base}-${i}`;
  return { id, name: wanted, camera: cameraOf(settings) };
}
/** Views that were written down somewhere. What is not one is left out. */
export function readViews(text: string | null): SavedView[] {
  try { const list: unknown = JSON.parse(text ?? "[]"); return Array.isArray(list) ? list.filter((v): v is SavedView => typeof v?.id === "string" && typeof v.name === "string" && CAMERA.every((key) => typeof v.camera?.[key] === "number")) : []; } catch { return []; }
}

/** More than this is a mistake of whoever asked, and not a map. */
export const MOST_SECTIONS = 256;
export interface Section { column: number; row: number; /** The camera of the piece, with its margin. */ camera: Pick<Settings, "span" | "size" | "height" | "targetX" | "targetY" | "targetZ">; /** Its corner in the whole picture, in pixels. */ at: [x: number, y: number] }
export interface Grid { columns: number; rows: number }

const heightOf = ({ size, height }: Pick<Settings, "size" | "height">) => height || size;
/** How many pieces like the one that is seen cover something `width` × `height` units big. */
export function gridFor(settings: Pick<Settings, "size" | "height" | "span">, bounds: { width: number; height: number }): Grid {
  const tall = settings.span * heightOf(settings) / settings.size, many = (n: number) => Math.max(1, Math.ceil(n - 1e-6)); return { columns: many(bounds.width / settings.span), rows: many(bounds.height / tall) };
}
/**
 * The pieces around what is being looked at. Each one is a whole canvas away from the next, and they are all drawn with the same pixel. `margin`: how many pixels more are drawn on each side, to be
 * thrown away: a line that goes from one piece to the next needs to see what is on the other side.
 */
export function sections(view: CameraView & Pick<Settings, "size" | "height">, { columns, rows }: Grid, margin = 0): Section[] {
  const { size, span } = view, height = heightOf(view), unit = span / size, wide = size + margin * 2, out: Section[] = [];
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const target = pan(view, (column - (columns - 1) / 2) * span, ((rows - 1) / 2 - row) * height * unit, true);
    out.push({ column, row, camera: { ...target, size: wide, height: height + margin * 2, span: unit * wide }, at: [column * size, row * height] });
  }
  return out;
}
/** A frame without its margin. */
export function inner(frame: Frame, layer: Layer, margin: number): Picture {
  const width = frame.width - margin * 2, height = frame.height - margin * 2, data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) { const from = ((y + margin) * frame.width + margin) * 4; data.set(frame[layer].subarray(from, from + width * 4), y * width * 4); }
  return { width, height, data };
}
/** All the pieces together. */
export function joined(pieces: readonly { picture: Picture; at: readonly [number, number] }[]): Picture {
  const width = Math.max(...pieces.map(({ picture, at }) => at[0] + picture.width)), height = Math.max(...pieces.map(({ picture, at }) => at[1] + picture.height)), data = new Uint8ClampedArray(width * height * 4);
  for (const { picture, at } of pieces) for (let y = 0; y < picture.height; y++) data.set(picture.data.subarray(y * picture.width * 4, (y + 1) * picture.width * 4), ((at[1] + y) * width + at[0]) * 4);
  return { width, height, data };
}

/** Pictures and what is said about them, in a ZIP. */
export async function packPictures(pictures: readonly { name: string; picture: Picture }[], about: { name: string; data: unknown }): Promise<Uint8Array> {
  const files: Record<string, Uint8Array> = { [about.name]: strToU8(JSON.stringify(about.data, null, 2)) };
  for (const { name, picture } of pictures) files[`${name}.png`] = await png(picture);
  return zipSync(files, { level: 0 });
}
