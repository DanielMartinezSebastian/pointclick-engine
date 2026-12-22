"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import styles from "./editor.module.css";

export type View = { zoom: number; x: number; y: number };
export const FIT_VIEW: View = { zoom: 1, x: 0, y: 0 };
const MAX_ZOOM = 8;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Que la vista no deje ver fuera del encuadre: el desplazamiento cabe en lo que sobra con el zoom. */
function bounded(view: View, width: number, height: number): View {
  const zoom = clamp(view.zoom, 1, MAX_ZOOM);
  return { zoom, x: clamp(view.x, width - width * zoom, 0), y: clamp(view.y, height - height * zoom, 0) };
}

/**
 * El encuadre de la vista de juego con zoom y desplazamiento (21.10), como la vista de escena de Unity o Godot:
 * rueda para acercar alrededor del cursor, botón central o espacio + arrastrar para desplazar. `focus` encuadra un
 * rectángulo en píxeles del fondo (F, la selección); `view` vuelve a la escena entera con `FIT_VIEW` (Inicio).
 */
export function ZoomFrame({ view, onView, focus, children }: {
  view: View;
  onView: (view: View) => void;
  /** Rectángulo [x0, y0, x1, y1] en píxeles del fondo (1920×1080) y un contador para pedir encuadrarlo otra vez. */
  focus: { box: [number, number, number, number]; nonce: number } | null;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const pan = useRef<{ x: number; y: number; start: View } | null>(null);
  const [space, setSpace] = useState(false);
  const latest = useRef({ view, onView });
  useEffect(() => { latest.current = { view, onView }; });

  // Rueda: zoom alrededor del cursor (sin el pasivo, para que la página no se desplace).
  useEffect(() => {
    const node = ref.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { view: v, onView: set } = latest.current;
      const rect = node.getBoundingClientRect();
      const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
      const zoom = clamp(v.zoom * Math.exp(-e.deltaY * 0.0015), 1, MAX_ZOOM);
      const next = bounded({ zoom, x: cx - (cx - v.x) * (zoom / v.zoom), y: cy - (cy - v.y) * (zoom / v.zoom) }, rect.width, rect.height);
      // Varios pasos de rueda antes de volver a pintar: cada uno parte del anterior, no de la vista ya pintada.
      latest.current = { ...latest.current, view: next };
      set(next);
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, []);

  // Espacio mantenido: arrastrar desplaza (como en los editores de imagen y de escenas).
  useEffect(() => {
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    const down = (e: KeyboardEvent) => { if (e.code === "Space" && !typing(e.target)) { e.preventDefault(); setSpace(true); } };
    const up = (e: KeyboardEvent) => { if (e.code === "Space") setSpace(false); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  // Encuadrar: el rectángulo pedido al centro, con margen, sin pasar de 8×.
  useEffect(() => {
    if (!focus || !ref.current) return;
    const { width, height } = ref.current.getBoundingClientRect();
    const unit = width / 1920;
    const [x0, y0, x1, y1] = focus.box;
    const bw = Math.max(40, x1 - x0) * unit, bh = Math.max(40, y1 - y0) * unit;
    const zoom = clamp(Math.min(width / (bw * 1.8), height / (bh * 1.8)), 1, MAX_ZOOM);
    const cx = ((x0 + x1) / 2) * unit, cy = ((y0 + y1) / 2) * unit;
    latest.current.onView(bounded({ zoom, x: width / 2 - cx * zoom, y: height / 2 - cy * zoom }, width, height));
  }, [focus]);

  const onPointerDownCapture = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 1 && !(space && e.button === 0)) return;
    e.preventDefault();
    e.stopPropagation();
    ref.current!.setPointerCapture(e.pointerId);
    pan.current = { x: e.clientX, y: e.clientY, start: view };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!pan.current) return;
    const { width, height } = ref.current!.getBoundingClientRect();
    const { start } = pan.current;
    onView(bounded({ zoom: start.zoom, x: start.x + e.clientX - pan.current.x, y: start.y + e.clientY - pan.current.y }, width, height));
  };
  const stop = () => { pan.current = null; };

  return (
    <div ref={ref} className={styles.frame} data-testid="editor-game" data-zoom={view.zoom.toFixed(2)} data-panning={space || undefined}
      onPointerDownCapture={onPointerDownCapture} onPointerMove={onPointerMove} onPointerUp={stop} onPointerCancel={stop}>
      <div className={styles.stage} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>{children}</div>
      {view.zoom > 1.001 && <span className={styles.zoomBadge}>{Math.round(view.zoom * 100)} %</span>}
    </div>
  );
}
