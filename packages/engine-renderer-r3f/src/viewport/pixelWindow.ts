/**
 * A window that follows the character over a pixel art frame (pure). The game is painted whole at its exact size, and the window shows a piece of it,
 * scaled evenly: nothing is stretched or changes its proportions, it is only cut. It is for phones, where the whole room would be tiny or between
 * bars.
 */
export interface PixelWindowLayout {
  /** Even scale of the frame (screen px per px of the frame). */
  scale: number;
  /** Visible size, in px of the frame (the whole frame at most). */
  viewWidth: number;
  viewHeight: number;
}

/**
 * Scale and visible piece for a space of `available` px. `zoom` 0 fits the whole frame (between bars); 1 covers it (fills width and height and cuts
 * what is left over); in between, it interpolates.
 */
export function pixelWindowLayout(frame: [number, number], available: [number, number], zoom: number): PixelWindowLayout {
  const [fw, fh] = frame, [aw, ah] = available;
  // No measured space yet (first render): nothing visible, instead of dividing by zero.
  if (!(aw > 0 && ah > 0 && fw > 0 && fh > 0)) return { scale: 0, viewWidth: 0, viewHeight: 0 };
  const contain = Math.min(aw / fw, ah / fh);
  const cover = Math.max(aw / fw, ah / fh);
  const z = Math.min(1, Math.max(0, zoom));
  const scale = contain + (cover - contain) * z;
  return { scale, viewWidth: Math.min(fw, aw / scale), viewHeight: Math.min(fh, ah / scale) };
}

/**
 * Like `pixelWindowLayout`, with a free zoom: `factor` 1 covers the space; more, zooms in; less, zooms out until the whole frame shows (and no
 * further).
 */
export function pixelWindowZoom(frame: [number, number], available: [number, number], factor: number): PixelWindowLayout {
  const cover = pixelWindowLayout(frame, available, 1);
  if (!(cover.scale > 0)) return cover;
  const scale = Math.max(pixelWindowLayout(frame, available, 0).scale, cover.scale * factor);
  return { scale, viewWidth: Math.min(frame[0], available[0] / scale), viewHeight: Math.min(frame[1], available[1] / scale) };
}

/**
 * Start of the window on one axis (px of the frame) to follow `target`: centred on it while it fits, and against the edges of the frame on reaching
 * them. With a dead zone, it only moves when the target leaves it.
 */
export function pixelWindowOffset(target: number, viewSize: number, frameSize: number, current: number, deadZone = 0): number {
  const max = Math.max(0, frameSize - viewSize);
  const center = current + viewSize / 2;
  let next = current;
  if (target > center + deadZone) next = target - deadZone - viewSize / 2;
  else if (target < center - deadZone) next = target + deadZone - viewSize / 2;
  return Math.min(max, Math.max(0, next));
}

/** The window moved by hand (a drag), inside the frame. */
export function clampPixelWindow(offset: number, viewSize: number, frameSize: number): number {
  return Math.min(Math.max(0, frameSize - viewSize), Math.max(0, offset));
}
