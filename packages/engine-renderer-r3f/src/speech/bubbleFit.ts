/** The letters of the bubble are never smaller than this on the screen (CSS px), whatever the size of the window and the zoom. */
export const MIN_LETTER_PX = 15;
/** Between the bubble and the edges of the picture (CSS px). */
const EDGE_PX = 10;

/** How much a bubble grows so that its letters, of `letter` world units, can be read. It never shrinks. */
export const readableScale = (letter: number, pxPerUnit: number) => (pxPerUnit > 0 ? Math.max(1, MIN_LETTER_PX / (letter * pxPerUnit)) : 1);

/** How far to move the stretch `from`–`to` (px) so that it is inside `size`. If it does not fit, its beginning is what is seen. */
export function shiftInside(from: number, to: number, size: number): number {
  if (from < EDGE_PX || to - from > size - EDGE_PX * 2) return EDGE_PX - from;
  return to > size - EDGE_PX ? size - EDGE_PX - to : 0;
}
