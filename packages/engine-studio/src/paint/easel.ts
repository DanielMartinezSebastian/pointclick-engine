// Whoever paints, with a hand or by name: what is chosen, on which layer, and what is being moved over the rest. The editor of a game and the sprite lab have one each. Pure.
import { done, failed, type Result } from "../result";
import { layerAdded, layerChanged, layerCopied, layerMerged, layerMoved, layerOf, layerRemoved, paintedOn, type LayerPatch, type Layers, type PaintLayer } from "./layers";
import { colourPoints, edgePoints, gradient, lookingTo, mirrored, mirrorOf, type Mirror, type MirrorKind } from "./fine";
import { fillPoints, hexAt, isHex, pixelsOf, type Point, type PixelChange, type Seen } from "./paint";
import { boxOf, joined, keyOf, pointOf, turning, type Joining, type Selection, type Turn } from "./select";

/** The drawing that is painted on: its pixels, and where its foot is. */
export interface Paintable { width: number; height: number; data: Uint8ClampedArray; foot: { x: number; y: number } }
type Answer<T = unknown> = Result<T> | Promise<Result<T>>;
/** A frame of something that is painted. */
export interface Board {
  /** What is chosen belongs to it. */
  id: string;
  /** As it is seen now, with everything that is painted. */
  picture: Paintable;
  piece: Seen;
  index: number;
  layers: Layers | undefined;
  /** Puts other layers in it. The same `stroke` again goes on with the same thing to undo. */
  put(layers: Layers, stroke: string): Answer;
}
export interface EaselState {
  /** What is chosen, and of what. */
  selection: Selection | null; of: string | null;
  /** The layer that is painted on; if it is not there, the one in front. */
  layer: string | null;
  /** Only what is painted on that layer is moved and copied, and not what is seen. */
  only: boolean;
  /** How many pixels there are to paste. */
  kept: number;
  /** The one that paints, and the other one: where a gradient goes, and what is changed for the first. */
  colour: string; other: string;
  /** On a layer of relief, what paints instead: which way it looks. */
  look: string;
  /** What is done at one side is done at the other. */
  mirror: { kind: MirrorKind; of: string; at: Mirror } | null;
  /** The pencil leaves no corners. */
  tidy: boolean;
  /** How many of the pixels under the brush are painted, over 100. */
  grain: number;
}
/** What is over the rest until something else is done: moving it again does not take what it is passing over. */
interface Floating { board: string; index: number; layer: string | null; base: Layers | undefined; pixels: Readonly<Record<string, string>>; shape: Selection; dx: number; dy: number; result: Layers | undefined; stroke: string }

const shift = (dx: number, dy: number) => (key: string) => { const at = key.indexOf(","); return `${Number(key.slice(0, at)) + dx},${Number(key.slice(at + 1)) + dy}`; };
const nothing = () => failed("nothing-chosen", "Nothing is selected in the drawing.", "Select something first: `pixels.select`.");

/** `find`: the drawing, as it is seen for that layer. */
export function createEasel<Target>(find: (target: Target, layer: string | null) => Board | null) {
  const boardOf = (target: Target) => find(target, state.layer);
  let state: EaselState = { selection: null, of: null, layer: null, only: false, kept: 0, colour: "#ffc857", other: "#1b2333", look: lookingTo(0, 0), mirror: null, tidy: true, grain: 100 }, floating: Floating | null = null, copied: Pick<Floating, "pixels" | "shape"> | null = null, count = 0;
  const listeners = new Set<() => void>(), set = (patch: Partial<EaselState>) => { state = { ...state, ...patch }; listeners.forEach((tell) => tell()); };
  const chosen = (id: string) => (state.of === id && state.selection?.size ? state.selection : null);
  const missing = () => failed("nothing-to-paint", "There is no drawing there.", "Is that frame in it?");
  /** The layer that is painted on, if it can be. */
  function ground(board: Board): Result<PaintLayer | undefined> {
    const layer = layerOf(board.layers, state.layer);
    return layer?.locked ? failed("layer-locked", `The layer "${layer.name}" is locked.`, "Unlock it, or choose another one.") : layer?.hidden ? failed("layer-hidden", `The layer "${layer.name}" is not seen.`, "Show it, or choose another one.") : done(layer);
  }
  /** Those pixels, as they are seen or as they are in the layer. */
  function taken(board: Board, shape: Selection): Record<string, string> {
    const out: Record<string, string> = {}, { picture } = board, own = state.only ? pixelsOf(layerOf(board.layers, state.layer)?.pixels, board.piece, board.index) ?? {} : null;
    for (const key of shape) { const [x, y] = key.split(",").map(Number) as [number, number], hex = own ? own[key] : hexAt(picture, x + picture.foot.x, y + picture.foot.y); if (hex) out[key] = hex; } return out;
  }
  /** What is chosen, off the drawing. `copy`: it stays there too. */
  function lifted(board: Board, copy: boolean): Result<Floating> {
    const shape = chosen(board.id), at = ground(board); if (!shape) return nothing(); if (!at.ok) return at; const layer = at.value?.id ?? null;
    if (floating && !copy && floating.result === board.layers && floating.board === board.id && floating.index === board.index && floating.layer === layer) return done(floating);
    const pixels = taken(board, shape); if (!Object.keys(pixels).length) return failed("nothing-there", "There is nothing drawn in what is selected.", state.only ? "Only what is painted on this layer is moved now." : undefined);
    const base = copy ? board.layers : paintedOn(board.layers, layer, board.piece, board.index, Object.fromEntries(Object.keys(pixels).map((key) => [key, state.only ? null : ""])));
    return done({ board: board.id, index: board.index, layer, base, pixels, shape, dx: 0, dy: 0, result: undefined, stroke: `float ${++count}` });
  }
  function drop(board: Board, next: Floating): Answer {
    const to = shift(next.dx, next.dy), result = paintedOn(next.base, next.layer, board.piece, board.index, Object.fromEntries(Object.entries(next.pixels).map(([key, hex]) => [to(key), hex])));
    floating = { ...next, layer: next.layer ?? layerOf(result)!.id, result }; set({ selection: new Set([...next.shape].map(to)), of: board.id }); return board.put(result, next.stroke);
  }
  /** That, and what sees it at the other side. */
  const doubled = (board: Board, change: PixelChange): PixelChange => { const { mirror } = state; if (mirror?.of !== board.id) return change; const out: Record<string, string | null> = {}; for (const [key, colour] of Object.entries(change)) for (const point of mirrored([pointOf(key)], mirror.at)) out[keyOf(point)] ??= colour; return { ...out, ...change }; };
  const known = (board: Board, id: string | undefined): Result<PaintLayer> => {
    const layer = id === undefined ? layerOf(board.layers, state.layer) : board.layers?.find((one) => one.id === id || one.name === id);
    return layer ? done(layer) : failed("no-such-layer", id === undefined ? "Nothing has been painted yet." : `There is no layer "${id}".`, board.layers?.length ? `There are: ${board.layers.map((one) => one.id).join(", ")}.` : "Add one with `pixels.layer.add`.");
  };
  /** A new layer, that is the one that is painted on from then on. */
  async function made(board: Board, { layers, id }: { layers: Layers; id: string }): Promise<Result<{ layer: string }>> { const put = await board.put(layers, ""); if (!put.ok) return put; easel.use(id); return done({ layer: id }); }

  const easel = {
    getState: () => state,
    subscribe(tell: () => void) { listeners.add(tell); return () => { listeners.delete(tell); }; },
    board: boardOf,
    /** What is chosen of that drawing. */
    selection: chosen,
    only: (only: boolean) => { floating = null; set({ only }); },
    dye: (colour: string) => set({ colour }),
    dyeOther: (other: string) => set({ other }),
    look: (look: string) => set({ look }),
    /** Whether what is painted now is which way it looks. */
    relief: (target: Target): boolean => Boolean(layerOf(boardOf(target)?.layers, state.layer)?.relief),
    /** What paints on the layer in use. */
    ink: (target: Target, /** With the right button: the other colour or, on a layer of relief, looking at you. */ second = false): string => (easel.relief(target) ? (second ? lookingTo(0, 0) : state.look) : second ? state.other : state.colour),
    swap: () => set({ colour: state.other, other: state.colour }),
    tidy: (tidy: boolean) => set({ tidy }),
    grain: (grain: number) => set({ grain: Math.max(5, Math.min(100, Math.round(grain))) }),
    /** By the middle of what is selected or, if nothing is, of the drawing; `null`, no more. */
    mirror(target: Target, kind: MirrorKind | null): Result<Mirror | null> {
      if (!kind) { set({ mirror: null }); return done(null); } const board = boardOf(target); if (!board) return missing(); const { width, height, data, foot } = board.picture, inside = chosen(board.id), drawn: string[] = []; if (!inside) for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3]) drawn.push(`${x - foot.x},${y - foot.y}`);
      const box = boxOf(inside ?? drawn); if (!box) return failed("nothing-there", "There is nothing drawn yet."); const at = mirrorOf(kind, box); set({ mirror: { kind, of: board.id, at } }); return done(at);
    },
    /** Those places, and what sees them at the other side. */
    reflected: (id: string, points: readonly Point[]): readonly Point[] => (state.mirror?.of === id ? mirrored(points, state.mirror.at) : points),

    // ── Choosing ──
    select(target: Target, keys: Iterable<string>, how: Joining = "new"): Result<number> { const board = boardOf(target); if (!board) return missing(); floating = null; const selection = joined(chosen(board.id), keys, how); set({ selection: selection.size ? selection : null, of: board.id }); return done(selection.size); },
    /** Everything that is drawn. */
    selectAll(target: Target): Result<number> { const picture = boardOf(target)?.picture; if (!picture) return missing(); const keys: string[] = []; for (let y = 0; y < picture.height; y++) for (let x = 0; x < picture.width; x++) if (picture.data[(y * picture.width + x) * 4 + 3]) keys.push(`${x - picture.foot.x},${y - picture.foot.y}`); return easel.select(target, keys); },
    invert(target: Target): Result<number> { const board = boardOf(target); if (!board) return missing(); const had = chosen(board.id), { picture } = board, keys: string[] = []; for (let y = 0; y < picture.height; y++) for (let x = 0; x < picture.width; x++) { const key = `${x - picture.foot.x},${y - picture.foot.y}`; if (!had?.has(key)) keys.push(key); } return easel.select(target, keys); },
    none(): Result { floating = null; set({ selection: null, of: null }); return done(undefined); },

    // ── Painting ──
    /** On the layer in use, and only inside what is chosen; `null`, takes away what is painted there. */
    paint(target: Target, change: PixelChange, stroke = ""): Answer {
      const board = boardOf(target); if (!board) return missing(); const at = ground(board); if (!at.ok) return at;
      const inside = chosen(board.id), whole = Object.entries(doubled(board, change)), list = inside ? whole.filter(([key]) => inside.has(key)) : whole; return list.length ? board.put(paintedOn(board.layers, at.value?.id, board.piece, board.index, Object.fromEntries(list)), stroke) : done(undefined);
    },
    /** From one colour to the other, woven, along that line: in what is chosen or, without it, in whatever is joined to where it begins. */
    gradient(target: Target, from: Point, to: Point, stroke = "", /** From the other colour to the first. */ back = false): Answer {
      const board = boardOf(target); if (!board) return missing(); if (easel.relief(target)) return failed("no-colours", "That layer says which way it looks: it has no colours.", "Choose another layer."); const { picture } = board, { foot } = picture, inside = chosen(board.id), keys = inside ?? fillPoints(picture, [from[0] + foot.x, from[1] + foot.y]).map(([x, y]) => keyOf([x - foot.x, y - foot.y])); return easel.paint(target, back ? gradient(keys, from, to, state.other, state.colour) : gradient(keys, from, to, state.colour, state.other), stroke);
    },
    /** A line around what is drawn, or around what is chosen of it. */
    outline(target: Target, { colour = state.colour, inside = false, corners = false }: { colour?: string; inside?: boolean; corners?: boolean } = {}): Answer {
      const board = boardOf(target); if (!board) return missing(); if (!isHex(colour)) return failed("bad-value", "A colour is like \"#ffc857\"."); const at = ground(board); if (!at.ok) return at; const keys = edgePoints(board.picture, { inside, corners, only: chosen(board.id) }); if (!keys.length) return failed("nothing-there", "There is nothing drawn there.");
      return board.put(paintedOn(board.layers, at.value?.id, board.piece, board.index, Object.fromEntries(keys.map((key) => [key, colour]))), "");
    },
    /** One colour for another, in what is chosen or in all of it. */
    replace(target: Target, from = state.other, to = state.colour): Answer {
      const board = boardOf(target); if (!board) return missing(); if (!isHex(from) || (to !== "" && !isHex(to))) return failed("bad-value", "A colour is like \"#ffc857\"."); const keys = colourPoints(board.picture, from).filter((key) => chosen(board.id)?.has(key) ?? true); return keys.length ? easel.paint(target, Object.fromEntries(keys.map((key) => [key, to]))) : failed("nothing-there", `There is nothing of the colour ${from}.`, "`assets.read` tells which ones there are.");
    },
    /** All of what is chosen, of that colour; without one, away. */
    fill(target: Target, colour: string): Answer {
      const board = boardOf(target); if (!board) return missing(); const inside = chosen(board.id); if (!inside) return nothing(); if (colour && !isHex(colour)) return failed("bad-value", "A colour is like \"#ffc857\".");
      return easel.paint(target, Object.fromEntries([...inside].map((key) => [key, colour || (state.only ? null : "")])));
    },
    /** What is chosen, that far away. It stays over the rest until something else is done. */
    move(target: Target, dx: number, dy: number, copy = false): Answer {
      if (!Number.isInteger(dx) || !Number.isInteger(dy)) return failed("bad-value", "It is moved a whole number of pixels: `dx` and `dy`."); const board = boardOf(target); if (!board) return missing();
      const up = lifted(board, copy); return up.ok ? drop(board, { ...up.value, dx: up.value.dx + dx, dy: up.value.dy + dy }) : up;
    },
    turn(target: Target, how: Turn): Answer {
      const board = boardOf(target); if (!board) return missing(); const up = lifted(board, false); if (!up.ok) return up; const { pixels, shape } = up.value, to = turning(boxOf(shape)!, how);
      return drop(board, { ...up.value, shape: new Set([...shape].map(to)), pixels: Object.fromEntries(Object.entries(pixels).map(([key, hex]) => [to(key), hex])) });
    },
    copy(target: Target): Result<number> { const board = boardOf(target); if (!board) return missing(); const shape = chosen(board.id); if (!shape) return nothing(); const pixels = taken(board, shape), kept = Object.keys(pixels).length; if (!kept) return failed("nothing-there", "There is nothing drawn in what is selected."); copied = { pixels, shape }; set({ kept }); return done(kept); },
    cut(target: Target): Answer { const kept = easel.copy(target); return kept.ok ? easel.fill(target, "") : kept; },
    /** In the same place, on any frame of anything. It can be moved then. */
    paste(target: Target): Answer {
      const board = boardOf(target); if (!board) return missing(); if (!copied) return failed("nothing-copied", "No pixels have been copied.", "Select some and copy them first."); const at = ground(board); if (!at.ok) return at;
      return drop(board, { board: board.id, index: board.index, layer: at.value?.id ?? null, base: board.layers, ...copied, dx: 0, dy: 0, result: undefined, stroke: `float ${++count}` });
    },

    // ── Layers ──
    use(layer: string | null) { floating = null; set({ layer }); },
    async addLayer(target: Target, name?: string, relief = false): Promise<Result<unknown>> { const board = boardOf(target); return board ? made(board, layerAdded(board.layers, { name, relief, over: layerOf(board.layers, state.layer)?.id })) : missing(); },
    /** `to`: its place, counting from the back. */
    changeLayer(target: Target, id: string | undefined, { to, ...patch }: LayerPatch & { to?: number }): Answer {
      const board = boardOf(target); if (!board) return missing(); const found = known(board, id); if (!found.ok) return found; const layers = layerChanged(board.layers!, found.value.id, patch); return board.put(to === undefined ? layers : layerMoved(layers, found.value.id, to), patch.opacity === undefined || to !== undefined ? "" : `opacity ${found.value.id}`);
    },
    async copyLayer(target: Target, id?: string): Promise<Result<unknown>> { const board = boardOf(target); if (!board) return missing(); const found = known(board, id); return found.ok ? made(board, layerCopied(board.layers!, found.value.id)) : found; },
    removeLayer(target: Target, id?: string): Answer { const board = boardOf(target); if (!board) return missing(); const found = known(board, id); return !found.ok ? found : found.value.locked ? failed("layer-locked", `The layer "${found.value.name}" is locked.`, "Unlock it first.") : board.put(layerRemoved(board.layers!, found.value.id), ""); },
    /** With the one under it. */
    mergeLayer(target: Target, id?: string): Answer {
      const board = boardOf(target); if (!board) return missing(); const found = known(board, id); if (!found.ok) return found; const over = found.value, under = board.layers![board.layers!.indexOf(over) - 1]; if (!under) return failed("nothing-under", "There is no layer under it.", "Under it there is only the drawing.");
      if (Boolean(over.relief) !== Boolean(under.relief)) return failed("not-alike", "One is painted with colours, and the other one says which way it looks."); if (over.hidden || under.hidden || (over.opacity ?? 100) < 100 || (under.opacity ?? 100) < 100) return failed("not-alike", "They would not look the same together.", "Both have to be seen, at 100 % of opacity."); if (over.locked || under.locked) return failed("layer-locked", "One of them is locked.", "Unlock it first."); return board.put(layerMerged(board.layers!, over.id)!, "");
    },
  };
  return easel;
}
export type Easel<Target> = ReturnType<typeof createEasel<Target>>;
