import { useEffect, useRef, useState, type RefObject } from "react";

import { isSecondaryNow, touchGestureButton, TOUCH_BUTTONS_DEFAULTS, type MouseButton, type TouchButtonsConfig } from "./touchButtons";

/** Toque en curso, para pintar su indicador (anillo de pulsación larga). Coordenadas de cliente. */
export interface TouchPress {
  x: number;
  y: number;
  startedAt: number;
  longPressMs: number;
}

export interface TouchMouseButtons {
  press: TouchPress | null;
  /** Derecho fijado: el siguiente toque será el botón derecho. */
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
  /** Gesto en modo lupa: al soltar sin arrastrar, apunta en vez de hacer clic. */
  hover: boolean;
  /** Último punto del dedo (para los deltas del arrastre). */
  last: [number, number];
  /** Ya se emitió el clic (derecho por pulsación larga o segundo dedo). */
  fired: boolean;
}

/** Ignora los toques sintéticos que este mismo hook reenvía. */
const isOwn = (e: Event) => !e.isTrusted;

/**
 * Convierte los toques sobre `ref` en clics de ratón (ver `touchButtons.ts`): el juego recibe `pointermove`,
 * `pointerdown`/`pointerup` y `click` (izquierdo) o `contextmenu` (derecho) como con un ratón, en el punto tocado.
 * Así sirve para cualquier aventura de dos botones sin tocar su lógica. Escucha en captura sobre `window` para
 * llegar antes que React y el canvas, y se queda los eventos táctiles reales de dentro de `ref`.
 */
export function useTouchMouseButtons(
  ref: RefObject<HTMLElement | null>,
  options: Partial<TouchButtonsConfig> & {
    enabled?: boolean;
    /**
     * Arrastre con un dedo (pasado `slopPx`): desplazamiento en px de pantalla desde el evento anterior. Sirve para
     * mover la vista. `end` llega al soltar.
     */
    onDrag?: (dx: number, dy: number, phase: "start" | "move" | "end") => void;
    /**
     * Modo lupa: un toque solo apunta, como el ratón sin pulsar: envía `pointermove` donde se tocó (el juego enseña
     * el nombre de lo que hay debajo) y nunca un clic. Arrastrar sigue moviendo la vista (`onDrag`), para explorar.
     */
    hover?: boolean;
  } = {},
): TouchMouseButtons {
  const { enabled = true, onDrag, hover = false, ...partial } = options;
  const hoverRef = useRef(hover);
  hoverRef.current = hover;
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
    /** Fin del último gesto: el `click` real que lo sigue no debe llegar al juego. */
    let lastTouchEnd = -Infinity;

    const inside = (e: Event) => {
      const el = ref.current;
      return el !== null && e.target instanceof Node && el.contains(e.target);
    };
    const swallow = (e: Event) => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); };
    const mouse = (type: string, g: Gesture, button: MouseButton) => {
      const init = {
        bubbles: true, cancelable: true, composed: true, clientX: g.x, clientY: g.y, button,
        // El id del dedo real (sigue activo): quien capture el puntero con él no falla al soltarlo.
        buttons: type === "pointerdown" ? (button === 2 ? 2 : 1) : 0, pointerId: g.id, pointerType: "mouse", isPrimary: true,
      };
      g.target.dispatchEvent(type.startsWith("pointer") ? new PointerEvent(type, init) : new MouseEvent(type, init));
    };
    /** Lupa: `pointermove` de ratón en (x, y), sobre lo que haya bajo el dedo. */
    const point = (g: Gesture, x: number, y: number) => {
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
      mouse("pointermove", g, 0);
      mouse("pointerdown", g, button);
      mouse("pointerup", g, button);
      mouse(button === 2 ? "contextmenu" : "click", g, button);
    };
    const gestureOf = (g: Gesture) => ({ heldMs: performance.now() - g.startedAt, movedPx: g.moved, fingers: g.fingers, latched: latchedRef.current });

    const onDown = (e: PointerEvent) => {
      if (isOwn(e) || e.pointerType !== "touch" || !inside(e)) return;
      swallow(e);
      if (gesture) {
        // Segundo dedo: botón derecho donde se apoyó el primero (con la lupa, nada).
        gesture.fingers += 1;
        if (gesture.hover) return;
        if (!gesture.fired && isSecondaryNow(gestureOf(gesture), config.current)) fire(gesture, 2);
        return;
      }
      const g: Gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, target: e.target!, startedAt: performance.now(), moved: 0, fingers: 1, timer: null, fired: false, hover: hoverRef.current, last: [e.clientX, e.clientY] };
      if (g.hover) {
        // Lupa: sin pulsación larga; al soltar, apunta (o, si se arrastró, solo movió la vista).
        gesture = g;
        return;
      }
      const longPressMs = config.current.longPressMs;
      g.timer = setTimeout(() => {
        g.timer = null;
        if (gesture === g && !g.fired && isSecondaryNow(gestureOf(g), config.current)) fire(g, 2);
      }, longPressMs);
      gesture = g;
      setPress({ x: g.x, y: g.y, startedAt: g.startedAt, longPressMs });
    };
    const onMove = (e: PointerEvent) => {
      if (isOwn(e) || e.pointerType !== "touch") return;
      const g = gesture;
      if (!g || e.pointerId !== g.id) return;
      swallow(e);
      const wasDragging = g.moved > config.current.slopPx;
      g.moved = Math.max(g.moved, Math.hypot(e.clientX - g.x, e.clientY - g.y));
      if (g.moved > config.current.slopPx && g.timer) {
        clearTimeout(g.timer);
        g.timer = null;
        setPress(null);
      }
      // Arrastre: la primera vez, todo lo recorrido desde el apoyo; luego, desde el evento anterior.
      if (g.moved > config.current.slopPx && !g.fired && g.fingers === 1) {
        const [lx, ly] = wasDragging ? g.last : [g.x, g.y];
        onDragRef.current?.(e.clientX - lx, e.clientY - ly, wasDragging ? "move" : "start");
      }
      g.last = [e.clientX, e.clientY];
    };
    const onUp = (e: PointerEvent) => {
      if (isOwn(e) || e.pointerType !== "touch") return;
      const g = gesture;
      if (!g) return;
      swallow(e);
      if (e.pointerId !== g.id) return; // se levanta el segundo dedo
      gesture = null;
      lastTouchEnd = performance.now();
      if (g.timer) clearTimeout(g.timer);
      setPress(null);
      if (g.moved > config.current.slopPx && !g.fired && g.fingers === 1) onDragRef.current?.(0, 0, "end");
      if (g.fired || e.type === "pointercancel") return;
      if (g.hover) {
        if (g.moved <= config.current.slopPx) point(g, g.x, g.y);
        return;
      }
      const button = touchGestureButton(gestureOf(g), config.current);
      if (button !== null) fire(g, button);
    };
    // Eventos de ratón de compatibilidad y el `click` real tras un toque: el juego ya recibió los suyos.
    const onCompat = (e: Event) => {
      if (isOwn(e) || !inside(e)) return;
      // Un ratón real, lejos de cualquier toque, pasa tal cual.
      if (gesture !== null || performance.now() - lastTouchEnd < 800) swallow(e);
    };

    const opts = { capture: true, passive: false } as const;
    window.addEventListener("pointerdown", onDown, opts);
    window.addEventListener("pointermove", onMove, opts);
    window.addEventListener("pointerup", onUp, opts);
    window.addEventListener("pointercancel", onUp, opts);
    for (const type of ["click", "contextmenu", "mousedown", "mouseup", "mousemove"]) window.addEventListener(type, onCompat, opts);
    return () => {
      if (gesture?.timer) clearTimeout(gesture.timer);
      window.removeEventListener("pointerdown", onDown, opts);
      window.removeEventListener("pointermove", onMove, opts);
      window.removeEventListener("pointerup", onUp, opts);
      window.removeEventListener("pointercancel", onUp, opts);
      for (const type of ["click", "contextmenu", "mousedown", "mouseup", "mousemove"]) window.removeEventListener(type, onCompat, opts);
    };
  }, [enabled, ref]);

  return { press, latched, setLatched };
}
