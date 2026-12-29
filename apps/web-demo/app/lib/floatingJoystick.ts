/**
 * Floating joystick (phones): a long press on the game brings a joystick up under the finger, in case the player does not remember where the fixed
 * one is. Pure decisions, without the DOM.
 *
 * A short tap or a drag are still what they were (walking, hotspots, dropping items): the joystick only comes out if the finger stays still for
 * `holdMs` without moving more than `slopPx`.
 */
export const FLOATING_JOYSTICK = {
  holdMs: 350,
  slopPx: 12,
  /** Radius of the stick's travel, in px: at that distance the axis is 1. */
  radiusPx: 56,
  /** Below this fraction of the radius there is no movement (dead zone). */
  deadZone: 0.12,
} as const;

/** The finger has moved far enough for it to be a drag and not a long press. */
export function exceedsSlop(dx: number, dy: number, slopPx: number = FLOATING_JOYSTICK.slopPx): boolean {
  return dx * dx + dy * dy > slopPx * slopPx;
}

export interface FloatingAxes {
  /** -1 left .. 1 right. */
  x: number;
  /** -1 north (up the screen, far) .. 1 south (down, close). */
  z: number;
  /** Position of the stick from the centre, in px (limited to the radius). */
  knob: [number, number];
  active: boolean;
}

/** Axes of the joystick from how far the finger is from where it came up. */
export function floatingAxes(
  dx: number,
  dy: number,
  radiusPx: number = FLOATING_JOYSTICK.radiusPx,
  deadZone: number = FLOATING_JOYSTICK.deadZone,
): FloatingAxes {
  const length = Math.hypot(dx, dy);
  const k = length > radiusPx ? radiusPx / length : 1;
  const knob: [number, number] = [dx * k, dy * k];
  const magnitude = Math.min(1, length / radiusPx);
  if (magnitude < deadZone) return { x: 0, z: 0, knob, active: false };
  return { x: knob[0] / radiusPx, z: knob[1] / radiusPx, knob, active: true };
}
