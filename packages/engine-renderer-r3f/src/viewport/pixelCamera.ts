import { lookProgress } from "@pointclick-engine/engine-core/advanced";
import { clampPixelWindow, pixelWindowLayout, pixelWindowOffset, pixelWindowZoom } from "./pixelWindow";

export interface PixelCameraOptions {
  /** Columns and rows of the game: the camera works in its pixels. */
  grid: [number, number];
  /** The most a pinch zooms in, relative to covering the space. 3 by default. */
  maxZoom?: number;
  /** How long it stays still after being moved with a finger, before following again (ms). 3000 by default. */
  holdMs?: number;
  /** Smoothing of the following (s) and dead zone (a fraction of what is visible). 0.25 and 0.12 by default. */
  smoothing?: number;
  deadZone?: number;
}

export interface PixelCameraTarget {
  /** Who to follow, in pixels of the game. */
  target: [number, number];
  /** It goes to its place without a transition: another room, or the beginning. */
  jump?: boolean;
  /** It does not wait for the pause after a drag to end. */
  urgent?: boolean;
  /**
   * Where whoever speaks now is: the camera goes with them. Between one of their phrases and the next it does not go back to `target` while
   * `conversation` lasts: it would only go back to leave again.
   */
  speaker?: [number, number] | null;
  /** The conversation or the scene goes on. `"waiting"`: it is waiting for the player to choose, and stays there as long as it takes. */
  conversation?: boolean | "waiting";
  /** A script leads it (`act.lookAt`): it comes from `roomView().look()`. It goes before everything else, and the fingers do not move it meanwhile. */
  look?: PixelCameraLook | null;
}

export interface PixelCameraLook {
  /** Another one for each order. */
  id: number;
  /** What to look at, in pixels of the game; without it, the `target` itself, without letting go of it. */
  at?: [number, number];
  /** It goes back to following as usual; when it gets there, nobody leads it. */
  back?: boolean;
  /** How long it takes, and how much closer than usual it stays. */
  ms: number;
  zoom?: number;
}

/** What has to be painted, all of the same instant: size and position never go apart. */
export interface PixelCameraView {
  /** Scale of the frame, and size on the screen of the window that cuts it (CSS px). */
  scale: number;
  width: number;
  height: number;
  /** Visible piece, in pixels of the game. */
  x: number;
  y: number;
  columns: number;
  rows: number;
  /** What a pixel of the game measures on the screen (width and height, CSS px). */
  pixel: [number, number];
  /** `transform` of the frame, with its origin at the top left corner. */
  transform: string;
}

/** How long it takes to go back to the pixel grid after being let go (s). */
const SNAP_SECONDS = 0.15;
/** With no pinch steps for this long, the zoom is over (ms). */
const SETTLE_MS = 150;
/**
 * How long it waits with whoever has just spoken in case they go on (ms), and how far whoever is normally followed can move in the meantime (pixels
 * of the game).
 */
const LINGER_MS = 2500, LINGER_STEP = 8;

/**
 * Camera of a pixel art window (pure, without React or the DOM): it follows someone, can be dragged, and zooms in with two fingers.
 *
 * Gestures only change its state; whoever uses it asks for `view()` once per frame and writes all of it to the DOM. If the size went through React
 * and the position some other way, or each finger painted its own, the picture would shake. Following someone it moves by whole pixels of the game;
 * with the fingers, by pixels of the screen, and it settles by itself on following again.
 */
export function createPixelCamera({ grid: [columns, rows], maxZoom = 3, holdMs = 3000, smoothing = 0.25, deadZone = 0.12 }: PixelCameraOptions) {
  let frame: [number, number] = [0, 0], space: [number, number] = [0, 0], dpr = 1;
  let zoom = 1, x = -1, y = -1;
  /** 0: free position; 1: on the grid of the game. */
  let snap = 1;
  let heldUntil = 0, pinchedAt = -Infinity, last = 0;

  /** The order it is obeying, since when, and the middle of the picture and the closeness it set off with. */
  let travel: { id: number; since: number; from: [number, number]; closer: number } | null = null, closer = 1, led = false;

  /** Who the conversation is with: where, since when they have been silent, and where whoever is normally followed was then. */
  let talk: { at: [number, number]; since: number; home: [number, number] } | null = null;
  const attend = (now: number, { target, jump, speaker, conversation }: PixelCameraTarget): [number, number] => {
    if (speaker) talk = { at: speaker, since: now, home: target };
    else if (talk && (jump || !conversation || (conversation !== "waiting" && now - talk.since > LINGER_MS) || Math.hypot(target[0] - talk.home[0], target[1] - talk.home[1]) > LINGER_STEP)) talk = null;
    return talk?.at ?? target;
  };

  const measure = (factor: number) => {
    const { scale, viewWidth, viewHeight } = pixelWindowZoom(frame, space, factor);
    const width = viewWidth * scale, height = viewHeight * scale;
    return {
      scale, width, height, columns: (viewWidth / frame[0]) * columns, rows: (viewHeight / frame[1]) * rows,
      px: (frame[0] / columns) * scale, py: (frame[1] / rows) * scale,
      // The window is centred in its space.
      left: (space[0] - width) / 2, top: (space[1] - height) / 2,
    };
  };
  const ready = () => frame[0] > 0 && space[0] > 0 && space[1] > 0;
  const smallest = () => pixelWindowLayout(frame, space, 0).scale / pixelWindowLayout(frame, space, 1).scale;
  const drawn = (value: number) => value + (Math.round(value) - value) * snap;
  /** The middle of the picture that shows `at` without leaving the frame. */
  const middle = (at: [number, number], v: ReturnType<typeof measure>): [number, number] =>
    [clampPixelWindow(at[0] - v.columns / 2, v.columns, columns) + v.columns / 2, clampPixelWindow(at[1] - v.rows / 2, v.rows, rows) + v.rows / 2];
  /** Goes on with what a script has asked for; `false` if there is nothing, or it is already back. */
  const obey = (now: number, target: [number, number], look: PixelCameraLook | null | undefined): boolean => {
    if (!look) { travel = null; closer = 1; return false; }
    const before = measure(zoom * closer);
    if (travel?.id !== look.id) travel = { id: look.id, since: now, from: x < 0 ? middle(look.at ?? target, before) : [drawn(x) + before.columns / 2, drawn(y) + before.rows / 2], closer };
    const done = lookProgress(now - travel.since, look.ms), was = closer;
    closer = travel.closer + ((look.back ? 1 : look.zoom ?? 1) - travel.closer) * done;
    if (look.back && done >= 1) return false;
    const v = measure(zoom * closer), goal = middle(look.back ? target : look.at ?? target, v);
    x = travel.from[0] + (goal[0] - travel.from[0]) * done - v.columns / 2;
    y = travel.from[1] + (goal[1] - travel.from[1]) * done - v.rows / 2;
    // While it comes closer there is no grid to keep to.
    if (closer !== was) { pinchedAt = now; snap = 0; } else snap = 1;
    heldUntil = 0;
    return true;
  };
  /** The fingers take it from where it is seen, not from the unrounded position. */
  const grab = (now: number) => { x = drawn(x); y = drawn(y); snap = 0; heldUntil = now + holdMs; };

  return {
    /** Size of the frame at scale 1 and of the space (CSS px), and screen pixels per CSS px. */
    resize(nextFrame: [number, number], nextSpace: [number, number], pixelRatio = 1) { frame = nextFrame; space = nextSpace; dpr = pixelRatio; },
    /** 1 covers the space; more, zooms in; 0 shows the whole frame. */
    get zoom() { return zoom; },
    setZoom(factor: number) { zoom = factor; },
    /** A pinch is under way (or has just ended): not the time to repaint whatever depends on the size. */
    pinching: (now: number) => now - pinchedAt < SETTLE_MS,
    drag(dx: number, dy: number, now: number) {
      if (!ready() || led) return;
      grab(now);
      const v = measure(zoom);
      x = clampPixelWindow(x - dx / v.px, v.columns, columns);
      y = clampPixelWindow(y - dy / v.py, v.rows, rows);
    },
    /** A pinch step (`PinchStep`), with its middle measured from the corner of the space: what is between the fingers does not move. */
    pinch(step: { scale: number; x: number; y: number; dx: number; dy: number }, now: number) {
      if (!ready() || led) return;
      grab(now);
      pinchedAt = now;
      const min = smallest(), current = Math.max(min, zoom), before = measure(current);
      zoom = Math.min(maxZoom, Math.max(min, current * step.scale));
      const after = measure(zoom);
      const underX = x + (step.x - step.dx - before.left) / before.px, underY = y + (step.y - step.dy - before.top) / before.py;
      x = clampPixelWindow(underX - (step.x - after.left) / after.px, after.columns, columns);
      y = clampPixelWindow(underY - (step.y - after.top) / after.py, after.rows, rows);
    },
    /** Moves one frame on. Without `follow`, it stays where it is. */
    update(now: number, follow?: PixelCameraTarget) {
      const dt = Math.min(0.1, Math.max(0, now - last) / 1000);
      last = now;
      if (!ready()) return;
      const target = follow && attend(now, follow);
      led = Boolean(target) && obey(now, target!, follow!.look);
      const v = measure(zoom * closer);
      if (follow && target && !led) {
        const jump = follow.jump || x < 0, urgent = follow.urgent || Boolean(follow.speaker);
        if (jump || urgent || now >= heldUntil) {
          const goalX = pixelWindowOffset(target[0], v.columns, columns, Math.max(0, x), v.columns * deadZone);
          const goalY = pixelWindowOffset(target[1], v.rows, rows, Math.max(0, y), v.rows * deadZone);
          const k = jump ? 1 : 1 - Math.exp(-dt / smoothing);
          x = jump ? goalX : x + (goalX - x) * k;
          y = jump ? goalY : y + (goalY - y) * k;
          snap = jump ? 1 : Math.min(1, snap + dt / SNAP_SECONDS);
          if (jump || urgent) heldUntil = 0;
        }
      }
      x = clampPixelWindow(x, v.columns, columns);
      y = clampPixelWindow(y, v.rows, rows);
    },
    /** What to paint now; null if the space has not been measured yet. */
    view(): PixelCameraView | null {
      if (!ready()) return null;
      const v = measure(zoom * closer), device = (value: number) => Math.round(value * dpr) / dpr;
      const left = clampPixelWindow(drawn(x), v.columns, columns), top = clampPixelWindow(drawn(y), v.rows, rows);
      return {
        scale: v.scale, width: v.width, height: v.height, x: left, y: top, columns: v.columns, rows: v.rows, pixel: [v.px, v.py],
        transform: `translate(${-device(left * v.px)}px, ${-device(top * v.py)}px) scale(${v.scale})`,
      };
    },
  };
}
export type PixelCamera = ReturnType<typeof createPixelCamera>;
