"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import styles from "./editor.module.css";

export type View = { zoom: number; x: number; y: number };
export const FIT_VIEW: View = { zoom: 1, x: 0, y: 0 };
const MAX_ZOOM = 8;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The view must not show anything outside the frame: the offset fits in what the zoom leaves over. */
function bounded(view: View, width: number, height: number): View {
  const zoom = clamp(view.zoom, 1, MAX_ZOOM);
  return { zoom, x: clamp(view.x, width - width * zoom, 0), y: clamp(view.y, height - height * zoom, 0) };
}

/**
 * The frame of the game view with zoom and offset, like the scene view of Unity or Godot: wheel to zoom around the cursor, middle button or space +
 * drag to pan. `focus` frames a rectangle in pixels of the background (F, the selection); `view` goes back to the whole scene with `FIT_VIEW` (Home).
 */
export function ZoomFrame({ view, onView, focus, children }: {
  view: View;
  onView: (view: View) => void;
  /** Rectangle [x0, y0, x1, y1] in pixels of the background (1920×1080), and a counter to ask for it to be framed again. */
  focus: { box: [number, number, number, number]; nonce: number } | null;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const pan = useRef<{ x: number; y: number; start: View } | null>(null);
  const [space, setSpace] = useState(false);
  const latest = useRef({ view, onView });
  useEffect(() => { latest.current = { view, onView }; });

  // Wheel: zoom around the cursor (not passive, so that the page does not scroll).
  useEffect(() => {
    const node = ref.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const { view: v, onView: set } = latest.current;
      const rect = node.getBoundingClientRect();
      const cx = e.clientX - rect.left, cy = e.clientY - rect.top;
      const zoom = clamp(v.zoom * Math.exp(-e.deltaY * 0.0015), 1, MAX_ZOOM);
      const next = bounded({ zoom, x: cx - (cx - v.x) * (zoom / v.zoom), y: cy - (cy - v.y) * (zoom / v.zoom) }, rect.width, rect.height);
      // Several wheel steps before painting again: each one starts from the previous one, not from the view already painted.
      latest.current = { ...latest.current, view: next };
      set(next);
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, []);

  // Space held down: dragging pans (as in image and scene editors).
  useEffect(() => {
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    const down = (e: KeyboardEvent) => { if (e.code === "Space" && !typing(e.target)) { e.preventDefault(); setSpace(true); } };
    const up = (e: KeyboardEvent) => { if (e.code === "Space") setSpace(false); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  // Framing: the requested rectangle in the middle, with a margin, without going over 8×.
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
