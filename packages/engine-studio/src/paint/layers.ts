// What is painted, in layers over the drawing: each one is seen, locked, mixed and ordered by itself. Pure.
import type { Frame } from "../pixel/pixels";
import { applyPixels, applyRelief, painted, pixelsOf, type Paint, type PixelChange, type Pixels, type Seen } from "./paint";

export interface PaintLayer { id: string; name: string; hidden?: true; locked?: true; /** Up to 100, that is what it is without it. */ opacity?: number; /** What is painted is not its colour, but which way it looks (`lookingTo`): how the lights of the room find it. */ relief?: true; pixels: Paint }
/** From the one at the back to the one in front. Under them all there is the drawing of the model or of the picture. */
export type Layers = readonly PaintLayer[];
export type LayerPatch = { name?: string; hidden?: boolean; locked?: boolean; opacity?: number };

/** Before there were layers, a piece had what is painted on it and nothing else. */
export function asLayers(paint: unknown): Layers | undefined {
  if (Array.isArray(paint)) return paint.length ? (paint as Layers) : undefined;
  return paint && typeof paint === "object" && Object.keys(paint).length ? [{ id: "layer-1", name: "Capa 1", pixels: paint as Paint }] : undefined;
}
const free = (layers: Layers, start: string, of: (layer: PaintLayer) => string) => { const taken = new Set(layers.map(of)); let n = 1; while (taken.has(start + n)) n++; return start + n; };
/** The one that is asked for or, if it is not there, the one in front. */
export const layerOf = (layers: Layers | undefined, id?: string | null): PaintLayer | undefined => layers?.find((layer) => layer.id === id) ?? layers?.at(-1);
const changed = (layers: Layers, id: string, change: (layer: PaintLayer) => PaintLayer): Layers => layers.map((layer) => (layer.id === id ? change(layer) : layer));

/** One more, empty, over that one or in front of them all. */
export function layerAdded(layers: Layers = [], { name, over, relief }: { name?: string; over?: string; relief?: boolean } = {}): { layers: Layers; id: string } {
  const id = free(layers, "layer-", (layer) => layer.id), fresh: PaintLayer = { id, name: name?.trim() || free(layers, relief ? "Relieve " : "Capa ", (layer) => layer.name), ...(relief ? { relief: true as const } : {}), pixels: {} }, at = layers.findIndex((layer) => layer.id === over);
  return { id, layers: at < 0 ? [...layers, fresh] : [...layers.slice(0, at + 1), fresh, ...layers.slice(at + 1)] };
}
/** Painted on one of them; if there is none, on the first one, that is made now. */
export function paintedOn(layers: Layers | undefined, id: string | null | undefined, piece: Seen, index: number, pixels: PixelChange | null): Layers {
  const had = layers?.length ? layers : layerAdded().layers, one = layerOf(had, id)!; return changed(had, one.id, (layer) => ({ ...layer, pixels: painted(layer.pixels, piece, index, pixels) }));
}
export function layerChanged(layers: Layers, id: string, { name, hidden, locked, opacity }: LayerPatch): Layers {
  return changed(layers, id, (layer) => {
    const { hidden: h, locked: l, opacity: o = 100, ...rest } = layer, clear = Math.max(0, Math.min(100, Math.round(opacity ?? o)));
    return { ...rest, name: name?.trim() || layer.name, ...(hidden ?? h ? { hidden: true as const } : {}), ...(locked ?? l ? { locked: true as const } : {}), ...(clear < 100 ? { opacity: clear } : {}) };
  });
}
export const layerRemoved = (layers: Layers, id: string): Layers => layers.filter((layer) => layer.id !== id);
/** To that place, counting from the back. */
export function layerMoved(layers: Layers, id: string, to: number): Layers { const one = layers.find((layer) => layer.id === id)!, rest = layerRemoved(layers, id), at = Math.max(0, Math.min(rest.length, to)); return [...rest.slice(0, at), one, ...rest.slice(at)]; }
export function layerCopied(layers: Layers, id: string): { layers: Layers; id: string } {
  const one = layers.find((layer) => layer.id === id)!, made = layerAdded(layers, { over: id }), { locked: _, ...rest } = one; return { id: made.id, layers: changed(made.layers, made.id, () => ({ ...rest, id: made.id, name: `${one.name} 2` })) };
}
/** Joined to the one under it, in every frame and seen from every side; `null`, there is none. A hole over something painted is a hole. */
export function layerMerged(layers: Layers, id: string): Layers | null {
  const at = layers.findIndex((layer) => layer.id === id), over = layers[at], under = layers[at - 1]; if (!over || !under || Boolean(over.relief) !== Boolean(under.relief)) return null;
  const both = <T>(a: Readonly<Record<string, T>> = {}, b: Readonly<Record<string, T>> = {}, join: (a: T | undefined, b: T | undefined) => T): Record<string, T> => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((key) => [key, join(a[key], b[key])]));
  const pixels = both(under.pixels, over.pixels, (a, b) => both(a, b, (c, d): Pixels => ({ ...c, ...d }))); return changed(layerRemoved(layers, id), under.id, () => ({ ...under, pixels }));
}
/** Nothing painted on that frame, in any of them. */
export const frameCleared = (layers: Layers, piece: Seen, index: number): Layers => layers.map((layer) => ({ ...layer, pixels: painted(layer.pixels, piece, index, null) }));
/** What is painted on a frame (`frameOf`), on another one too, whichever way it is seen. */
export const frameCopied = (layers: Layers, from: string, to: string): Layers => layers.map((layer) => ({ ...layer, pixels: Object.fromEntries(Object.entries(layer.pixels).map(([view, frames]) => [view, frames[from] ? { ...frames, [to]: frames[from]! } : frames])) }));

/** The drawing with every layer that is seen over it. */
export function applyLayers<F extends Pick<Frame, "width" | "height" | "final" | "albedo" | "normal">>(frame: F, foot: { x: number; y: number }, layers: Layers | undefined, piece: Seen, index: number): F {
  return (layers ?? []).reduce((made, layer) => (layer.hidden ? made : (layer.relief ? applyRelief : applyPixels)(made, foot, pixelsOf(layer.pixels, piece, index), layer.opacity)), frame);
}
/** How many pixels are painted on a frame, in all of them. */
export const countPainted = (layers: Layers | undefined, piece: Seen, index: number): number => new Set((layers ?? []).flatMap((layer) => Object.keys(pixelsOf(layer.pixels, piece, index) ?? {}))).size;
