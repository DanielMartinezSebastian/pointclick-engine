"use client";

import { useCallback, useMemo, useRef, useState, type CSSProperties, type RefObject } from "react";
import { useEffect } from "../game";

import { useTouchMouseButtons, type PinchStep, type TouchMouseButtons } from "../adapters/useTouchMouseButtons";
import { createPixelCamera, type PixelCamera, type PixelCameraOptions, type PixelCameraTarget, type PixelCameraView } from "./pixelCamera";

export interface PixelStageOptions extends Omit<PixelCameraOptions, "grid"> {
  /** Columnas y filas de la sala, en píxeles del juego. */
  grid: [number, number];
  /** Lo que mide un píxel del juego en el arte (px CSS de la sala sin ampliar). */
  pixel: [number, number];
  /** Antes de medir el hueco, en cada fotograma. Si devuelve `false`, ese fotograma no se toca: React aún no ha cambiado de sala. */
  before?: (now: number) => boolean | void;
  /** A quién seguir en este fotograma, con lo que se ve ahora. Sin nadie, la cámara se queda donde está. */
  follow: (now: number, view: PixelCameraView | null) => PixelCameraTarget | undefined;
  /** Lo que ha quedado a la vista, en cada fotograma: para colocar textos y mandos. */
  onView?: (view: PixelCameraView, space: { width: number; height: number; dpr: number }) => void;
  /** Zoom de partida (1 cubre el hueco, 0 enseña la sala entera). Al cambiarlo, se va a él. */
  zoom?: number;
  /** La rueda acerca y aleja hacia el puntero; también el pellizco de un touchpad. */
  wheel?: boolean;
  /** Los gestos (`useTouchMouseButtons`): el arrastre y el pellizco los pone la ventana. `pinch: false` deja solo el arrastre. */
  touch?: Omit<NonNullable<Parameters<typeof useTouchMouseButtons>[1]>, "onDrag" | "onPinch"> & { pinch?: boolean };
  /** Dónde se tocan, si no es en todo el hueco. */
  touchRef?: RefObject<HTMLElement | null>;
  /** Se ha movido o acercado la vista con la mano. */
  onMove?: () => void;
}

export interface PixelStage<Fit extends HTMLElement = HTMLDivElement, Room extends HTMLElement = HTMLDivElement> {
  /** El hueco que hay para el juego. Puede llevar relleno: no cuenta. */
  fitRef: RefObject<Fit | null>;
  /** Opcional: un elemento que medirá lo que se ve, para colgar de él un marco. Lo centra quien lo pone. */
  windowRef: RefObject<HTMLDivElement | null>;
  /** La sala, con `roomStyle` y todo lo suyo dentro (el juego, los textos). Ha de poder salirse de su padre, que la recorta. */
  roomRef: RefObject<Room | null>;
  roomStyle: CSSProperties;
  camera: PixelCamera;
  /** Un píxel del juego en pantalla (px CSS). Cambia al terminar un gesto, no a cada paso. */
  pixel: [number, number];
  /** Pulsación larga en curso. */
  press: TouchMouseButtons["press"];
}

/** Cuánto acerca cada píxel de giro (el pellizco de un touchpad llega como rueda con Ctrl y gira mucho menos), y qué parte de lo pendiente se hace en cada fotograma. */
const WHEEL = 0.0016, WHEEL_PINCH = 0.01, WHEEL_EASE = 0.3, WHEEL_LINE_PX = 33, WHEEL_REST = 0.002;

/**
 * La ventana de una sala de pixel art: la encaja en su hueco, sigue a alguien y se mueve con los dedos, el ratón y la rueda.
 *
 * La sala mide siempre lo mismo (`roomStyle`) y se amplía entera con `transform`. Si el lienzo cambiara de tamaño con el zoom se borraría y
 * se repintaría un fotograma tarde, y la imagen daría saltos. Tamaño y posición se escriben juntos y una vez por fotograma, sin pasar por React.
 */
export function usePixelStage<Fit extends HTMLElement = HTMLDivElement, Room extends HTMLElement = HTMLDivElement>(options: PixelStageOptions): PixelStage<Fit, Room> {
  const { grid: [columns, rows], pixel: [pixelWidth, pixelHeight], maxZoom, holdMs, smoothing, deadZone, zoom, wheel = false, touch: { pinch = true, ...touch } = {}, touchRef } = options;
  const fitRef = useRef<Fit>(null), windowRef = useRef<HTMLDivElement>(null), roomRef = useRef<Room>(null), latest = useRef(options), turn = useRef({ left: 0, x: 0, y: 0 }), padding = useRef({ left: 0, top: 0, x: 0, y: 0 });
  latest.current = options;
  const camera = useMemo(() => createPixelCamera({ grid: [columns, rows], maxZoom, holdMs, smoothing, deadZone }), [columns, rows, maxZoom, holdMs, smoothing, deadZone]);
  const [pixel, setPixel] = useState<[number, number]>([0, 0]);

  /** De la pantalla al hueco, sin su relleno. */
  const inside = useCallback((x: number, y: number) => { const box = fitRef.current!.getBoundingClientRect(); return { x: x - box.left - padding.current.left, y: y - box.top - padding.current.top }; }, []);
  const onDrag = useCallback((dx: number, dy: number) => { camera.drag(dx, dy, performance.now()); latest.current.onMove?.(); }, [camera]);
  const onPinch = useCallback((step: PinchStep) => { if (!fitRef.current) return; camera.pinch({ ...step, ...inside(step.x, step.y) }, performance.now()); latest.current.onMove?.(); }, [camera, inside]);
  const { press } = useTouchMouseButtons(touchRef ?? fitRef, { ...touch, onDrag, onPinch: pinch ? onPinch : undefined });

  useEffect(() => { if (zoom !== undefined) camera.setZoom(zoom); }, [camera, zoom]);
  useEffect(() => {
    const fit = fitRef.current;
    if (!fit || !wheel) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault(); // tampoco el zoom de la página
      const turned = e.deltaY * (e.deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE_PX : 1);
      turn.current = { left: turn.current.left - turned * (e.ctrlKey ? WHEEL_PINCH : WHEEL), ...inside(e.clientX, e.clientY) };
      latest.current.onMove?.();
    };
    fit.addEventListener("wheel", onWheel, { passive: false });
    return () => { fit.removeEventListener("wheel", onWheel); turn.current.left = 0; };
  }, [wheel, inside]);

  useEffect(() => {
    const fit = fitRef.current;
    if (!fit) return;
    const measure = () => { const s = getComputedStyle(fit), of = (v: string) => parseFloat(v) || 0; padding.current = { left: of(s.paddingLeft), top: of(s.paddingTop), x: of(s.paddingLeft) + of(s.paddingRight), y: of(s.paddingTop) + of(s.paddingBottom) }; };
    const watch = new ResizeObserver(measure);
    watch.observe(fit);
    measure();
    return () => watch.disconnect();
  }, []);

  useEffect(() => {
    let frame = 0, painted = "", settled = "";
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const fit = fitRef.current, room = roomRef.current, { before, follow, onView } = latest.current;
      if (!fit || !room || before?.(now) === false) return;
      const box = fit.getBoundingClientRect(), width = box.width - padding.current.x, height = box.height - padding.current.y, dpr = window.devicePixelRatio || 1;
      camera.resize([columns * pixelWidth, rows * pixelHeight], [width, height], dpr);
      const { left, x, y } = turn.current;
      if (left) { const step = Math.abs(left) < WHEEL_REST ? left : left * WHEEL_EASE; turn.current.left -= step; camera.pinch({ scale: Math.exp(step), x, y, dx: 0, dy: 0 }, now); }
      camera.update(now, follow(now, camera.view()));
      const view = camera.view();
      if (!view) return;
      const frameOf = windowRef.current;
      // Sin ventana propia, si la sala es más pequeña que el hueco va en el centro.
      const device = (value: number) => Math.round(value * dpr) / dpr, moved = frameOf ? view.transform : `translate(${-device(view.x * view.pixel[0] - (width - view.width) / 2)}px, ${-device(view.y * view.pixel[1] - (height - view.height) / 2)}px) scale(${view.scale})`;
      const next = `${view.width} ${view.height} ${moved}`;
      if (next !== painted) {
        painted = next;
        if (frameOf) { frameOf.style.width = `${view.width}px`; frameOf.style.height = `${view.height}px`; }
        room.style.transform = moved;
      }
      const size = view.pixel.join();
      if (size !== settled && !camera.pinching(now)) { settled = size; setPixel(view.pixel); }
      onView?.(view, { width, height, dpr });
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [camera, columns, rows, pixelWidth, pixelHeight]);

  const roomStyle = useMemo<CSSProperties>(() => ({ width: columns * pixelWidth, height: rows * pixelHeight, transformOrigin: "0 0" }), [columns, rows, pixelWidth, pixelHeight]);
  return { fitRef, windowRef, roomRef, roomStyle, camera, pixel, press };
}
