import { useRef, useState, type RefObject } from "react";
import { useEffect } from "../game";

import { buttonFor, isSecondaryNow, touchGestureButton, TOUCH_BUTTONS_DEFAULTS, type MouseButton, type TouchButtonsConfig } from "./touchButtons";
import { createGlide } from "./glide";
import { aimAtScene, type TouchAim } from "./touchAim";

/** Touch under way, to paint its mark (the ring of the long press). Client coordinates. */
export interface TouchPress {
  x: number;
  y: number;
  startedAt: number;
  longPressMs: number;
}

/** One step of a pinch: how much the scale changes since the last one, the middle of the fingers and how far it has moved. */
export interface PinchStep {
  scale: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
}

export interface TouchMouseButtons {
  press: TouchPress | null;
  /** Right button held: the next tap will be the right one. */
  latched: boolean;
  setLatched: (latched: boolean) => void;
}

interface Gesture {
  id: number;
  x: number;
  y: number;
  target: EventTarget;
  startedAt: number;
  moved: number;
  fingers: number;
  timer: ReturnType<typeof setTimeout> | null;
  /** A gesture in magnifier mode: released without dragging, it points instead of clicking. */
  hover: boolean;
  /** Last point of the finger (for the deltas of the drag). */
  last: [number, number];
  /** It landed on a view that was still going: it has stopped it, and that is all it does unless it drags. */
  caught: boolean;
  /** The click has already been sent (the right one, by a long press or a second finger). */
  fired: boolean;
  /** With the mouse: the click waits for the release, in case it is a drag. */
  mouse: boolean;
  /** Second finger, and distance and middle at the previous step. */
  second: { id: number; at: [number, number]; spread: number; center: [number, number]; pinching: boolean } | null;
}

const MOUSE_SLOP_PX = 5;
/** On becoming the right button, the phone lets it be felt (ms). */
const BUZZ_MS = 12;

/** Ignores the synthetic touches that this very hook sends. */
const isOwn = (e: Event) => !e.isTrusted;

/**
 * Turns the touches on `ref` into mouse clicks (see `touchButtons.ts`): the game gets `pointermove`, `pointerdown`/`pointerup` and `click` (left) or
 * `contextmenu` (right) as with a mouse, where it was touched. So it works for any two-button adventure without touching its logic. It listens on
 * `window` while capturing, to get there before React and the canvas, and keeps the real touch events inside `ref` to itself.
 */
export function useTouchMouseButtons(
  ref: RefObject<HTMLElement | null>,
  options: Partial<TouchButtonsConfig> & {
    enabled?: boolean;
    /**
     * Dragging with one finger (beyond `slopPx`): how far it has moved in screen px since the previous event. It is for moving the view. `end` comes
     * on release. If it was let go of in motion, the view goes on by itself and slows down (`glide`).
     */
    onDrag?: (dx: number, dy: number, phase: "start" | "move" | "end" | "glide") => void;
    /**
     * Momentum: how far it goes on depends on how fast the gesture was, several in a row add up, and touching stops it. On by default, except for whoever
     * has asked their device for less motion.
     */
    glide?: boolean;
    /**
     * Magnifier mode: a tap only points, like the mouse without pressing: it sends `pointermove` where it was touched (the game shows the name of
     * what is underneath) and never a click. Dragging still moves the view (`onDrag`), to explore.
     */
    hover?: boolean;
    /**
     * A pinch with two fingers (zoom in, out and move the view). With it, the second finger is no longer the right button on landing: only if both
     * lift without having moved.
     */
    onPinch?: (step: PinchStep) => void;
    /** The left mouse button drags too: the click is sent on release, if it did not move. The right one does not change. */
    mouse?: boolean;
    /**
     * What the finger was aiming at: it returns the corrected point, or `null` if it is fine where it is. By default, the hotspots of the viewport
     * (`aimAtScene`): a tap close to one counts as a tap on it. A game with zones of its own gives its own, with `aimAt`.
     */
    aim?: TouchAim;
  } = {},
): TouchMouseButtons {
  const { enabled = true, onDrag, onPinch, glide: glides = true, hover = false, mouse: mouseDrag = false, aim = aimAtScene, ...partial } = options;
  const aimRef = useRef(aim);
  aimRef.current = aim;
  const glidesRef = useRef(glides);
  glidesRef.current = glides;
  const onPinchRef = useRef(onPinch);
  onPinchRef.current = onPinch;
  const hoverRef = useRef(hover);
  hoverRef.current = hover;
  const { swap = false } = partial;
  const config = useRef<TouchButtonsConfig>({ ...TOUCH_BUTTONS_DEFAULTS, ...partial });
  config.current = { ...TOUCH_BUTTONS_DEFAULTS, ...partial };
  const onDragRef = useRef(onDrag);
  onDragRef.current = onDrag;
  const [press, setPress] = useState<TouchPress | null>(null);
  const [latched, setLatchedState] = useState(false);
  const latchedRef = useRef(false);
  const setLatched = (value: boolean) => { latchedRef.current = value; setLatchedState(value); };

  useEffect(() => {
    if (!enabled) return;
    let gesture: Gesture | null = null;
    const glide = createGlide();
    let gliding = 0;
    const letGo = () => {
      const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (!glide.released(performance.now()) || !glidesRef.current || still) { glide.stop(); return; }
      let last = performance.now();
      const on = (now: number) => {
        const moved = glide.step(Math.min(50, Math.max(0, now - last))); last = now;
        if (!moved) return;
        onDragRef.current?.(moved[0], moved[1], "glide");
        gliding = requestAnimationFrame(on);
      };
      gliding = requestAnimationFrame(on);
    };
    /** Whether it was going: the finger that lands stops it. */
    const catchIt = () => { cancelAnimationFrame(gliding); return glide.caught(); };
    /** End of the last gesture: the real `click` that follows must not reach the game. */
    let lastTouchEnd = -Infinity;
    /** The real `click` that follows a mouse gesture: the game has already had its own (or it was a drag). */
    let skipClick = false;
    const handled = (e: PointerEvent) => e.pointerType === "touch" || ((mouseDrag || swap) && e.pointerType === "mouse");
    const slop = (g: Gesture) => (g.mouse ? MOUSE_SLOP_PX : config.current.slopPx);
    const spreadOf = (a: readonly number[], b: readonly number[]) => Math.max(1, Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!));
    const centerOf = (a: readonly number[], b: readonly number[]): [number, number] => [(a[0]! + b[0]!) / 2, (a[1]! + b[1]!) / 2];

    const inside = (e: Event) => {
      const el = ref.current;
      return el !== null && e.target instanceof Node && el.contains(e.target);
    };
    const swallow = (e: Event) => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); };
    const mouse = (type: string, g: Gesture, button: MouseButton) => {
      const init = {
        bubbles: true, cancelable: true, composed: true, clientX: g.x, clientY: g.y, button,
        // The id of the real finger (still active): whoever captures the pointer with it does not fail on releasing it.
        buttons: type === "pointerdown" ? (button === 2 ? 2 : 1) : 0, pointerId: g.id, pointerType: "mouse", isPrimary: true,
      };
      g.target.dispatchEvent(type.startsWith("pointer") ? new PointerEvent(type, init) : new MouseEvent(type, init));
    };
    /** Magnifier: a mouse `pointermove` at (x, y), on whatever is under the finger. */
    const point = (g: Gesture, fingerX: number, fingerY: number) => {
      const { x, y } = aimRef.current(fingerX, fingerY, g.target) ?? { x: fingerX, y: fingerY };
      const target = document.elementFromPoint(x, y) ?? g.target;
      const init = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, buttons: 0, pointerId: g.id, pointerType: "mouse", isPrimary: true };
      target.dispatchEvent(new PointerEvent("pointermove", init));
    };
    const fire = (g: Gesture, button: MouseButton) => {
      g.fired = true;
      if (g.timer) clearTimeout(g.timer);
      g.timer = null;
      setPress(null);
      if (latchedRef.current) setLatched(false);
      if (!g.mouse) {
        const aimed = aimRef.current(g.x, g.y, g.target);
        if (aimed) { g.x = aimed.x; g.y = aimed.y; }
        if (button === buttonFor(true, swap)) navigator.vibrate?.(BUZZ_MS);
      }
      mouse("pointermove", g, 0);
      mouse("pointerdown", g, button);
      mouse("pointerup", g, button);
      mouse(button === 2 ? "contextmenu" : "click", g, button);
    };
    const gestureOf = (g: Gesture) => ({ heldMs: performance.now() - g.startedAt, movedPx: g.moved, fingers: g.fingers, latched: latchedRef.current });

    const onDown = (e: PointerEvent) => {
      if (isOwn(e)) return;
      skipClick = false;
      if (!handled(e) || !inside(e)) return;
      const isMouse = e.pointerType === "mouse";
      if (isMouse && (e.button !== 0 || gesture)) return;
      swallow(e);
      if (gesture) {
        // Second finger: right button where the first one landed (nothing with the magnifier).
        gesture.fingers += 1;
        if (onPinchRef.current) {
          if (gesture.second || gesture.fired) return;
          // It may be a pinch: neither long press nor click until that is known.
          if (gesture.timer) clearTimeout(gesture.timer);
          gesture.timer = null;
          setPress(null);
          const at: [number, number] = [e.clientX, e.clientY];
          gesture.second = { id: e.pointerId, at, spread: spreadOf(gesture.last, at), center: centerOf(gesture.last, at), pinching: false };
          return;
        }
        if (gesture.hover) return;
        if (!gesture.fired && isSecondaryNow(gestureOf(gesture), config.current)) fire(gesture, buttonFor(true, swap));
        return;
      }
      const g: Gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, target: e.target!, startedAt: performance.now(), moved: 0, fingers: 1, timer: null, fired: false, hover: hoverRef.current, last: [e.clientX, e.clientY], mouse: isMouse, second: null, caught: catchIt() };
      if (isMouse) { gesture = g; return; }
      if (g.hover) {
        // Magnifier: no long press; on release it points (or, if it was dragged, it only moved the view).
        gesture = g;
        return;
      }
      const longPressMs = config.current.longPressMs;
      g.timer = setTimeout(() => {
        g.timer = null;
        // The time is up: it is not measured again, as a rounded clock (Safari) could say a thousandth less and nothing would happen.
        if (gesture === g && !g.fired && !g.caught && isSecondaryNow({ ...gestureOf(g), heldMs: longPressMs }, config.current)) fire(g, buttonFor(true, swap));
      }, longPressMs);
      gesture = g;
      setPress({ x: g.x, y: g.y, startedAt: g.startedAt, longPressMs });
    };
    const onMove = (e: PointerEvent) => {
      if (isOwn(e) || !handled(e)) return;
      const g = gesture;
      if (g?.second && (e.pointerId === g.id || e.pointerId === g.second.id)) {
        swallow(e);
        const two = g.second, at: [number, number] = [e.clientX, e.clientY];
        if (e.pointerId === g.id) g.last = at; else two.at = at;
        const spread = spreadOf(g.last, two.at), center = centerOf(g.last, two.at);
        if (!two.pinching && Math.abs(spread - two.spread) < config.current.slopPx && spreadOf(center, two.center) < config.current.slopPx) return;
        // It does not jump on being recognised: it counts from here.
        if (two.pinching) onPinchRef.current?.({ scale: spread / two.spread, x: center[0], y: center[1], dx: center[0] - two.center[0], dy: center[1] - two.center[1] });
        two.pinching = true; two.spread = spread; two.center = center;
        g.fired = true; // no click on release
        return;
      }
      if (!g || e.pointerId !== g.id) return;
      swallow(e);
      const wasDragging = g.moved > slop(g);
      g.moved = Math.max(g.moved, Math.hypot(e.clientX - g.x, e.clientY - g.y));
      if (g.moved > slop(g) && g.timer) {
        clearTimeout(g.timer);
        g.timer = null;
        setPress(null);
      }
      // A drag: the first time, everything since it landed; afterwards, since the previous event.
      if (g.moved > slop(g) && !g.fired && g.fingers === 1) {
        const [lx, ly] = wasDragging ? g.last : [g.x, g.y];
        glide.moved(e.clientX - lx, e.clientY - ly, performance.now());
        onDragRef.current?.(e.clientX - lx, e.clientY - ly, wasDragging ? "move" : "start");
      }
      g.last = [e.clientX, e.clientY];
    };
    const onUp = (e: PointerEvent) => {
      if (isOwn(e) || !handled(e)) return;
      const g = gesture;
      if (!g || (g.mouse && e.button !== 0 && e.type !== "pointercancel")) return;
      swallow(e);
      if (g.second && !g.fired) {
        // Two fingers that lift without moving: right button where the first one landed.
        if (e.type !== "pointercancel" && !g.hover && config.current.twoFingerSecondary) fire(g, buttonFor(true, swap));
        g.fired = true;
      }
      if (e.pointerId !== g.id) return; // the second finger lifts
      gesture = null;
      if (g.mouse) skipClick = true; else lastTouchEnd = performance.now();
      if (g.timer) clearTimeout(g.timer);
      setPress(null);
      if (g.moved > slop(g) && !g.fired && g.fingers === 1) { onDragRef.current?.(0, 0, "end"); if (e.type !== "pointercancel") letGo(); } else glide.stop();
      if (g.fired || e.type === "pointercancel" || (g.caught && g.moved <= slop(g))) return;
      if (g.mouse) { if (g.moved <= slop(g)) fire(g, buttonFor(false, swap)); return; }
      if (g.hover) {
        if (g.moved <= config.current.slopPx) point(g, g.x, g.y);
        return;
      }
      const button = touchGestureButton(gestureOf(g), config.current);
      if (button !== null) fire(g, button);
    };
    // Compatibility mouse events and the real `click` after a touch: the game has already had its own.
    const onCompat = (e: Event) => {
      if (isOwn(e) || !inside(e)) return;
      if (skipClick && e.type === "click") { skipClick = false; swallow(e); return; }
      // The right button of a real mouse, when they are swapped, is the left one.
      if (swap && e.type === "contextmenu" && e instanceof MouseEvent && gesture === null && performance.now() - lastTouchEnd >= 800) {
        swallow(e);
        e.target?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, composed: true, clientX: e.clientX, clientY: e.clientY, button: 0 }));
        return;
      }
      if (gesture?.mouse) return;
      // A real mouse, long after any touch, goes through as it is.
      if (gesture !== null || performance.now() - lastTouchEnd < 800) swallow(e);
    };

    // Holding the finger down does not select or open the system menu (on iOS it would cut the gesture).
    const style = ref.current?.style;
    if (style) { style.userSelect = "none"; style.setProperty("-webkit-user-select", "none"); style.setProperty("-webkit-touch-callout", "none"); }
    const opts = { capture: true, passive: false } as const;
    window.addEventListener("pointerdown", onDown, opts);
    window.addEventListener("pointermove", onMove, opts);
    window.addEventListener("pointerup", onUp, opts);
    window.addEventListener("pointercancel", onUp, opts);
    for (const type of ["click", "contextmenu", "mousedown", "mouseup", "mousemove"]) window.addEventListener(type, onCompat, opts);
    return () => {
      cancelAnimationFrame(gliding);
      if (gesture?.timer) clearTimeout(gesture.timer);
      window.removeEventListener("pointerdown", onDown, opts);
      window.removeEventListener("pointermove", onMove, opts);
      window.removeEventListener("pointerup", onUp, opts);
      window.removeEventListener("pointercancel", onUp, opts);
      for (const type of ["click", "contextmenu", "mousedown", "mouseup", "mousemove"]) window.removeEventListener(type, onCompat, opts);
    };
  }, [enabled, mouseDrag, swap, ref]);

  return { press, latched, setLatched };
}
