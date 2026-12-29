// Tells a sprite sheet from a single drawing, and cuts it into its animations: one for each row. Pure.
import type { Bitmap } from "./picture";

export type Box = { x: number; y: number; width: number; height: number };
/** `grid`: equal cells. `pieces`: each drawing on its own, wherever it is. */
export type Cutting = { sheet: "none" | "grid" | "pieces"; columns: number; rows: number };
export const MOST_COLUMNS = 32, MOST_ROWS = 32;
/** Smaller than this, a cell is not a drawing. */
const LEAST_SIDE = 8;
/** How much of the line between two cells the drawings can cross: a sword that sticks out a little. */
const CROSSED = .03;
/** The share of empty cells there can be between the first and the last drawing of the rows. */
const GAPS = .1;
/** So many cells filled one by one are a sheet even if their drawings are not alike: something that bursts or falls apart. */
const MANY = 6, NARROWEST = 1 / 3;
/** Drawings of the same animation are about as tall and as wide as each other. */
const LIKE_TALL = .4, LIKE_WIDE = .65, LIKE_SHARE = .7;
/** A piece much smaller than the rest is a spark or a speck, not a frame. */
const SPECK = .12;

const middle = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;
const solidAt = ({ width, data }: Bitmap) => (x: number, y: number) => data[(y * width + x) * 4 + 3]! >= 128;

/** What is seen inside a box, or `null` if it is empty. */
export function drawnIn(picture: Bitmap, box: Box): Box | null {
  const solid = solidAt(picture); let left = Infinity, right = -1, top = Infinity, bottom = -1;
  for (let y = box.y; y < box.y + box.height; y++) for (let x = box.x; x < box.x + box.width; x++) if (solid(x, y)) { if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; if (y > bottom) bottom = y; }
  return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

/** The cells of each row. The empty ones are not frames, and neither are empty rows. */
function gridCells(picture: Bitmap, columns: number, rows: number): Box[][] {
  const edge = (i: number, n: number, length: number) => Math.round(i * length / n), out: Box[][] = [];
  for (let r = 0; r < rows; r++) {
    const y = edge(r, rows, picture.height), row = Array.from({ length: columns }, (_, c): Box => { const x = edge(c, columns, picture.width); return { x, y, width: edge(c + 1, columns, picture.width) - x, height: edge(r + 1, rows, picture.height) - y }; }).filter((b) => b.width && b.height && drawnIn(picture, b));
    if (row.length) out.push(row);
  }
  return out;
}

/** The stretches where there is something. */
function runs(length: number, busy: (i: number) => boolean): [number, number][] {
  const out: [number, number][] = []; let from = -1;
  for (let i = 0; i <= length; i++) { const now = i < length && busy(i); if (now && from < 0) from = i; if (!now && from >= 0) { out.push([from, i]); from = -1; } }
  return out;
}

/** Bands separated by empty rows and, in each one, drawings separated by empty columns. */
function pieces(picture: Bitmap): Box[][] {
  const { width, height } = picture, solid = solidAt(picture), any = (n: number, test: (i: number) => boolean) => { for (let i = 0; i < n; i++) if (test(i)) return true; return false; };
  const found = runs(height, (y) => any(width, (x) => solid(x, y))).map(([top, bottom]) => runs(width, (x) => any(bottom - top, (i) => solid(x, top + i))).map(([left, right]) => drawnIn(picture, { x: left, y: top, width: right - left, height: bottom - top })!));
  const usual = middle(found.flat().map((b) => b.width * b.height));
  return found.map((row) => row.filter((b) => b.width * b.height >= usual * SPECK)).filter((row) => row.length);
}

const count = (rows: Box[][]) => rows.reduce((n, row) => n + row.length, 0);
function alike(boxes: Box[]): boolean {
  const tall = middle(boxes.map((b) => b.height)), wide = middle(boxes.map((b) => b.width));
  return Math.min(tall, wide) >= LEAST_SIDE / 2 && boxes.filter((b) => Math.abs(b.height - tall) <= tall * LIKE_TALL && Math.abs(b.width - wide) <= wide * LIKE_WIDE).length >= boxes.length * LIKE_SHARE;
}

/** The finest grid whose lines hardly cut any drawing and that leaves hardly any gap inside the rows. There can be an empty margin around them. */
function findGrid(picture: Bitmap): Cutting | null {
  const { width, height } = picture, solid = solidAt(picture);
  const clean = (n: number, length: number, across: number, crossed: (at: number, i: number) => boolean) => {
    if (length % n || length / n < LEAST_SIDE) return false;
    let hits = 0; for (let k = 1; k < n; k++) for (let i = 0; i < across; i++) if (crossed(k * length / n, i)) hits++;
    return hits <= across * (n - 1) * CROSSED;
  };
  const from = (most: number) => Array.from({ length: most }, (_, i) => most - i);
  // How much is drawn above and to the left of each point: asking whether a cell is empty costs nothing.
  const sum = new Uint32Array((width + 1) * (height + 1)), at = (x: number, y: number) => sum[y * (width + 1) + x]!;
  for (let y = 0; y < height; y++) { let row = 0; for (let x = 0; x < width; x++) { if (solid(x, y)) row++; sum[(y + 1) * (width + 1) + x + 1] = at(x + 1, y) + row; } }
  const columns = from(MOST_COLUMNS).filter((n) => clean(n, width, height, (x, y) => solid(x - 1, y) && solid(x, y))), rows = from(MOST_ROWS).filter((n) => clean(n, height, width, (y, x) => solid(x, y - 1) && solid(x, y)));
  for (const [c, r] of rows.flatMap((r) => columns.map((c) => [c, r] as const)).sort((a, b) => b[0] * b[1] - a[0] * a[1])) {
    const w = width / c, h = height / r, drawn = (x: number, y: number) => at((x + 1) * w, (y + 1) * h) - at(x * w, (y + 1) * h) - at((x + 1) * w, y * h) + at(x * w, y * h) > 0;
    const filled = Array.from({ length: r }, (_, y) => Array.from({ length: c }, (_, x) => x).filter((x) => drawn(x, y))).filter((row) => row.length), cells = filled.flat().length; if (!cells) continue;
    const first = Math.min(...filled.map((row) => row[0]!)), room = filled.reduce((n, row) => n + row.at(-1)! + 1 - first, 0);
    if (room - cells > room * GAPS || Math.min(w, h) / Math.max(w, h) < NARROWEST) continue;
    // A margin is as wide as a whole number of cells, and never as much as the drawings: otherwise they are cells of half a drawing.
    if (first > 1 || (r - filled.length) * 2 > r) continue;
    if (cells >= MANY || alike(gridCells(picture, c, r).flat().map((b) => drawnIn(picture, b)!))) return { sheet: "grid", columns: c, rows: r };
  }
  return null;
}

/** How to cut a picture without its background; `none` if it looks like a single drawing. */
export function detectSheet(picture: Bitmap): Cutting {
  const grid = findGrid(picture), loose = pieces(picture), many = count(loose), cells = grid ? count(gridCells(picture, grid.columns, grid.rows)) : 0, looseGrid: Cutting = { sheet: "pieces", columns: Math.max(1, ...loose.map((r) => r.length)), rows: Math.max(1, loose.length) };
  // A sheet without equal cells can still be split in two or three by chance: then there are many more drawings than cells.
  if (many >= 3 && many >= cells * 1.5 && alike(loose.flat())) return looseGrid;
  return grid && cells >= 3 ? grid : { sheet: "none", columns: 1, rows: 1 };
}

/** Where each frame is, row by row. */
export const cutsOf = (picture: Bitmap, { sheet, columns, rows }: Cutting): Box[][] => sheet === "none" ? [] : sheet === "grid" ? gridCells(picture, columns, rows) : pieces(picture);

/** The frames, all of the same size. In a grid each drawing stays where it was in its cell; the loose ones share their feet, the middle of the bottom edge. */
export function slice(picture: Bitmap, cuts: readonly (readonly Box[])[]): Bitmap[][] {
  const all = cuts.flat(), width = Math.max(1, ...all.map((b) => b.width)), height = Math.max(1, ...all.map((b) => b.height));
  return cuts.map((row) => row.map((b) => {
    const data = new Uint8ClampedArray(width * height * 4), left = (width - b.width) >> 1, top = height - b.height;
    for (let y = 0; y < b.height; y++) { const from = ((b.y + y) * picture.width + b.x) * 4; data.set(picture.data.subarray(from, from + b.width * 4), ((top + y) * width + left) * 4); }
    return { width, height, data };
  }));
}

/** Whether the rows look like a single animation that goes on below: all of them full except the last one. */
export const goesOn = (cuts: readonly (readonly Box[])[]) => cuts.length > 1 && cuts.at(-1)!.length < cuts[0]!.length && cuts.slice(0, -1).every((row) => row.length === cuts[0]!.length);

/** In which order the sheets that are going around bring the four ways of walking, from top to bottom. */
export const ROW_ORDERS = {
  "south west east north": "Abajo, izquierda, derecha, arriba", "north west south east": "Arriba, izquierda, abajo, derecha", "south north west east": "Abajo, arriba, izquierda, derecha", "south east north west": "Abajo, derecha, arriba, izquierda", "north east south west": "Arriba, derecha, abajo, izquierda",
} as const;
export type RowOrder = keyof typeof ROW_ORDERS;
/** The row of each direction, starting at `first`. */
export const rowsOfWays = (order: RowOrder, first: number) => order.split(" ").map((way, i) => ({ way, row: first + i }));
