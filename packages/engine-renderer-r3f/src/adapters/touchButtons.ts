/**
 * Mouse buttons from touch gestures (pure, without the DOM). Classic adventures use two buttons (BASS: left looks and right uses; SCUMM: right, the
 * default verb). On touch screens they come out like this, without changing the game:
 * - a short tap: left button (0);
 * - a long press without moving, or a second finger during the tap: right button (2);
 * - with the "right button held" (a button of the interface), the next short tap is the right one;
 * - with `swap`, all of it the other way round: tapping is the right button and holding, the left one;
 * - if the finger moves more than `slopPx`, it is not a click (a drag or a system gesture): nothing.
 */
export interface TouchButtonsConfig {
  /** How long a press has to be to become the right button. */
  longPressMs: number;
  /** The furthest it can move (screen px) and still count as a tap: a resting thumb rolls and trembles. */
  slopPx: number;
  /** A second finger during the tap makes it the right button. */
  twoFingerSecondary: boolean;
  /** The two buttons change places, with a finger and with the mouse: for whoever finds it hard to hold, or to use the right one. */
  swap?: boolean;
}

export const TOUCH_BUTTONS_DEFAULTS: TouchButtonsConfig = { longPressMs: 400, slopPx: 16, twoFingerSecondary: true };

export type MouseButton = 0 | 2;

export interface TouchGesture {
  /** How long the finger has been (or was) down. */
  heldMs: number;
  /** Greatest distance from where it landed. */
  movedPx: number;
  /** Fingers that were down at once. */
  fingers: number;
  /** The right button was held for the next tap. */
  latched: boolean;
}

/** The button that a tap is, and the one that holding is. */
export const buttonFor = (secondary: boolean, swap = false): MouseButton => (secondary !== swap ? 2 : 0);

/** Is it already known to be the other button (the right one, unless they are swapped), without waiting for the release? (A long press or a second finger.) */
export function isSecondaryNow(g: TouchGesture, config: TouchButtonsConfig = TOUCH_BUTTONS_DEFAULTS): boolean {
  if (g.movedPx > config.slopPx) return false;
  return g.heldMs >= config.longPressMs || (config.twoFingerSecondary && g.fingers >= 2);
}

/** The button of a gesture on release, or null if it was not a click. */
export function touchGestureButton(g: TouchGesture, config: TouchButtonsConfig = TOUCH_BUTTONS_DEFAULTS): MouseButton | null {
  if (g.movedPx > config.slopPx) return null;
  return buttonFor(isSecondaryNow(g, config) || g.latched, config.swap);
}
