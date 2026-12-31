// Whoever paints on the pieces of a stage.
import { createEasel, type Easel } from "../paint/easel";
import { layerOf } from "../paint/layers";
import { beatsOf } from "../paint/timeline";
import type { Stage } from "./stage";

/** A frame of a piece. */
export interface Spotted { id: string; frame: number }
export const easelOf = (stage: Stage): Easel<Spotted> => createEasel<Spotted>(({ id, frame }, layer) => {
  const piece = stage.getState().pieces.find((one) => one.id === id), seen = piece && Number.isInteger(frame) && frame >= 0 && frame < beatsOf(piece).length ? stage.inspect(id, frame) : null; if (!piece || !seen) return null; const relief = Boolean(layerOf(piece.paint, layer)?.relief);
  return { id, piece, index: frame, layers: piece.paint, picture: { width: seen.width, height: seen.height, foot: seen.foot, data: seen.layers[relief ? "normal" : piece.lit ? "albedo" : "final"] }, put: (layers, stroke) => stage.wear(id, layers, stroke && `${id} ${stroke}`) };
});
