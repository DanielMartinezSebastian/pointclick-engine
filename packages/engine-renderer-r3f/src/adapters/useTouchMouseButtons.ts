import { useRef, useState, type RefObject } from "react";
import { useEffect } from "../game";

import { isSecondaryNow, touchGestureButton, TOUCH_BUTTONS_DEFAULTS, type MouseButton, type TouchButtonsConfig } from "./touchButtons";
import { aimAtScene, type TouchAim } from "./touchAim";

/** Toque en curso, para pintar su indicador (anillo de pulsación larga). Coordenadas de cliente. */
export interface TouchPress {
  x: number;
  y: number;
  startedAt: number;
  longPressMs: number;
}

/** Un paso de pellizco: cuánto cambia la escala desde el anterior, el centro de los dedos y lo que se ha movido. */
export interface PinchStep {
  scale: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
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
  /** Con el ratón: el clic espera a soltar, por si es un arrastre. */
  mouse: boolean;
  /** Segundo dedo, y separación y centro en el paso anterior. */
  second: { id: number; at: [number, number]; spread: number; center: [number, number]; pinching: boolean } | null;
}

const MOUSE_SLOP_PX = 5;
/** Al convertirse en botón derecho, el móvil lo hace notar (ms). */
const BUZZ_MS = 12;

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
    /**
     * Pellizco con dos dedos (acercar, alejar y mover la vista). Con él, el segundo dedo ya no es el botón derecho al
     * apoyarse: solo si ambos se levantan sin haberse movido.
     */
    onPinch?: (step: PinchStep) => void;
    /** También arrastra el botón izquierdo del ratón: el clic se envía al soltar, si no se movió. El derecho no cambia. */
    mouse?: boolean;
    /**
     * A qué se apuntaba con el dedo: devuelve el punto corregido, o `null` si está bien donde está. Por defecto, los hotspots del visor
     * (`aimAtScene`): un toque que cae cerca de uno cuenta como en él. Un juego con sus propias zonas da la suya, con `aimAt`.
     */
    aim?: TouchAim;
  } = {},
): TouchMouseButtons {
  const { enabled = true, onDrag, onPinch, hover = false, mouse: mouseDrag = false, aim = aimAtScene, ...partial } = options;
  const aimRef = useRef(aim);
  aimRef.current = aim;
  const onPinchRef = useRef(onPinch);
  onPinchRef.current = onPinch;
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
    /** El `click` real que sigue a un gesto de ratón: el juego ya recibió el suyo (o fue un arrastre). */
    let skipClick = false;
    const handled = (e: PointerEvent) => e.pointerType === "touch" || (mouseDrag && e.pointerType === "mouse");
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
        // El id del dedo real (sigue activo): quien capture el puntero con él no falla al soltarlo.
        buttons: type === "pointerdown" ? (button === 2 ? 2 : 1) : 0, pointerId: g.id, pointerType: "mouse", isPrimary: true,
      };
      g.target.dispatchEvent(type.startsWith("pointer") ? new PointerEvent(type, init) : new MouseEvent(type, init));
    };
    /** Lupa: `pointermove` de ratón en (x, y), sobre lo que haya bajo el dedo. */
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
        if (button === 2) navigator.vibrate?.(BUZZ_MS);
      }
      mouse("pointermove", g, 0);
      mouse("pointerdown", g, button);
      mouse("pointerup", g, button);
      mouse(button === 2 ? "contextmenu" : "click", g, button);
    };
    const gestureOf = (g: Gesture) => ({ heldMs: performance.now() - g.startedAt, movedPx: g.moved, fingers: g.fingers, latched: latchedRef.current });

    const onDown = (e: PointerEvent) => {
      skipClick = false;
      if (isOwn(e) || !handled(e) || !inside(e)) return;
      const isMouse = e.pointerType === "mouse";
      if (isMouse && (e.button !== 0 || gesture)) return;
      swallow(e);
      if (gesture) {
        // Segundo dedo: botón derecho donde se apoyó el primero (con la lupa, nada).
        gesture.fingers += 1;
        if (onPinchRef.current) {
          if (gesture.second || gesture.fired) return;
          // Puede ser un pellizco: ni pulsación larga ni clic hasta saberlo.
          if (gesture.timer) clearTimeout(gesture.timer);
          gesture.timer = null;
          setPress(null);
          const at: [number, number] = [e.clientX, e.clientY];
          gesture.second = { id: e.pointerId, at, spread: spreadOf(gesture.last, at), center: centerOf(gesture.last, at), pinching: false };
          return;
        }
        if (gesture.hover) return;
        if (!gesture.fired && isSecondaryNow(gestureOf(gesture), config.current)) fire(gesture, 2);
        return;
      }
      const g: Gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, target: e.target!, startedAt: performance.now(), moved: 0, fingers: 1, timer: null, fired: false, hover: hoverRef.current, last: [e.clientX, e.clientY], mouse: isMouse, second: null };
      if (isMouse) { gesture = g; return; }
      if (g.hover) {
        // Lupa: sin pulsación larga; al soltar, apunta (o, si se arrastró, solo movió la vista).
        gesture = g;
        return;
      }
      const longPressMs = config.current.longPressMs;
      g.timer = setTimeout(() => {
        g.timer = null;
        // El tiempo ya ha pasado: no se vuelve a medir, que un reloj redondeado (Safari) podría decir una milésima menos y no haría nada.
        if (gesture === g && !g.fired && isSecondaryNow({ ...gestureOf(g), heldMs: longPressMs }, config.current)) fire(g, 2);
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
        // Al reconocerlo no salta: cuenta desde aquí.
        if (two.pinching) onPinchRef.current?.({ scale: spread / two.spread, x: center[0], y: center[1], dx: center[0] - two.center[0], dy: center[1] - two.center[1] });
        two.pinching = true; two.spread = spread; two.center = center;
        g.fired = true; // ningún clic al soltar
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
      // Arrastre: la primera vez, todo lo recorrido desde el apoyo; luego, desde el evento anterior.
      if (g.moved > slop(g) && !g.fired && g.fingers === 1) {
        const [lx, ly] = wasDragging ? g.last : [g.x, g.y];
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
        // Dos dedos que se levantan sin moverse: botón derecho donde se apoyó el primero.
        if (e.type !== "pointercancel" && !g.hover && config.current.twoFingerSecondary) fire(g, 2);
        g.fired = true;
      }
      if (e.pointerId !== g.id) return; // se levanta el segundo dedo
      gesture = null;
      if (g.mouse) skipClick = true; else lastTouchEnd = performance.now();
      if (g.timer) clearTimeout(g.timer);
      setPress(null);
      if (g.moved > slop(g) && !g.fired && g.fingers === 1) onDragRef.current?.(0, 0, "end");
      if (g.fired || e.type === "pointercancel") return;
      if (g.mouse) { if (g.moved <= slop(g)) fire(g, 0); return; }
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
      if (skipClick && e.type === "click") { skipClick = false; swallow(e); return; }
      if (gesture?.mouse) return;
      // Un ratón real, lejos de cualquier toque, pasa tal cual.
      if (gesture !== null || performance.now() - lastTouchEnd < 800) swallow(e);
    };

    // Mantener el dedo no selecciona ni abre el menú del sistema (en iOS cortaría el gesto).
    const style = ref.current?.style;
    if (style) { style.userSelect = "none"; style.setProperty("-webkit-user-select", "none"); style.setProperty("-webkit-touch-callout", "none"); }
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
  }, [enabled, mouseDrag, ref]);

  return { press, latched, setLatched };
}
