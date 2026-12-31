"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { pan, zoomAt } from "@pointclick-engine/engine-studio/pixel";
import { clampElevation, wrapAngle, type ChangeView, type View } from "./view";
import styles from "./studio.module.css";

const NOTCH = 1.06, WALK = .06, MOVES: Record<string, [right: number, up: number]> = { a: [-1, 0], d: [1, 0], w: [0, 1], s: [0, -1] };

/** A model that is walked around: dragging goes round it, with Shift or the middle button it moves, the wheel comes closer to the pointer, and two clicks look at that place. */
export default function OrbitViewer({ view, onChange, onPick, disabled, label, className, children }: {
  view: View; onChange: ChangeView; /** Two clicks: the place, from 0 to 1 of the picture. */ onPick?: (x: number, y: number) => void; disabled: boolean; label: string; className: string; children: ReactNode;
}) {
  const element = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; view: View; moving: boolean; width: number } | null>(null);
  /** Two fingers: closer or further, and to one side. */
  const fingers = useRef(new Map<number, { x: number; y: number }>()), pinch = useRef<{ far: number; x: number; y: number; view: View } | null>(null);
  const both = () => { const [a, b] = [...fingers.current.values()]; return a && b ? { far: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null; };
  const lift = (id: number) => { fingers.current.delete(id); pinch.current = null; if (!fingers.current.size || drag.current?.id === id) { drag.current = null; setDragging(false); } };
  const [dragging, setDragging] = useState(false);
  /** The picture, that does not fill its frame. */
  const picture = () => element.current!.querySelector("canvas")!.getBoundingClientRect();

  useEffect(() => {
    const node = element.current;
    if (!node) return;
    const wheel = (event: WheelEvent) => {
      if (disabled || event.ctrlKey || !event.deltaY) return;
      event.preventDefault();
      const box = node.querySelector("canvas")!.getBoundingClientRect(), u = (event.clientX - box.left) / box.width - .5, v = .5 - (event.clientY - box.top) / box.height, inside = Math.abs(u) <= .5 && Math.abs(v) <= .5;
      onChange((current) => zoomAt(current, event.deltaY > 0 ? NOTCH : 1 / NOTCH, inside ? u : 0, inside ? v : 0, box.height / box.width));
    };
    // The middle button would start the browser's own scrolling.
    const middle = (event: MouseEvent) => { if (event.button === 1) event.preventDefault(); };
    node.addEventListener("wheel", wheel, { passive: false }); node.addEventListener("mousedown", middle);
    return () => { node.removeEventListener("wheel", wheel); node.removeEventListener("mousedown", middle); };
  }, [disabled, onChange]);

  return <div ref={element} className={`${className} ${styles.interactive}`} role="group" aria-label={label}
    aria-describedby="pixel-view-help" aria-disabled={disabled} tabIndex={disabled ? -1 : 0} data-dragging={dragging}
    onPointerDown={(event) => {
      if (disabled || event.button > 1) return;
      if (event.pointerType === "touch") {
        if (event.isPrimary) fingers.current.clear(); fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
        const two = both(); if (two) { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); drag.current = null; pinch.current = { ...two, view: { ...view } }; return; }
      }
      if (!event.isPrimary) return;
      event.preventDefault(); event.currentTarget.focus({ preventScroll: true });
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, view: { ...view }, moving: event.shiftKey || event.button === 1, width: picture().width };
      setDragging(true);
    }}
    onPointerMove={(event) => {
      if (fingers.current.has(event.pointerId)) fingers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const from = pinch.current, two = from && both();
      if (from && two && !disabled) {
        const box = picture(), closer = { ...from.view, ...zoomAt(from.view, from.far / two.far, (from.x - box.left) / box.width - .5, .5 - (from.y - box.top) / box.height, box.height / box.width) }, unit = closer.span / box.width;
        onChange(() => ({ span: closer.span, ...pan(closer, (from.x - two.x) * unit, (two.y - from.y) * unit) })); return;
      }
      const start = drag.current;
      if (disabled || !start || start.id !== event.pointerId) return;
      const x = event.clientX - start.x, y = event.clientY - start.y;
      if (start.moving) { const unit = start.view.span / start.width, moved = pan(start.view, -x * unit, y * unit); onChange(() => moved); return; }
      const angle = wrapAngle(start.view.angle + x * .5), elevation = clampElevation(start.view.elevation + y * .4);
      onChange(() => ({ angle, elevation }));
    }}
    onPointerUp={(event) => {
      lift(event.pointerId);
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    }}
    onLostPointerCapture={(event) => lift(event.pointerId)}
    onPointerCancel={(event) => lift(event.pointerId)}
    onDoubleClick={(event) => { if (disabled || !onPick) return; const box = picture(); onPick((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height); }}
    onKeyDown={(event) => {
      if (disabled || event.ctrlKey || event.metaKey || event.altKey) return;
      const step = event.shiftKey ? 15 : 5, move = MOVES[event.key.toLowerCase()];
      if (move) onChange((current) => { const far = current.span * WALK * (event.shiftKey ? 3 : 1); return pan(current, move[0] * far, move[1] * far); });
      else if (event.key === "ArrowLeft" || event.key === "ArrowRight") onChange((current) => ({ angle: wrapAngle(current.angle + (event.key === "ArrowRight" ? step : -step)) }));
      else if (event.key === "ArrowUp" || event.key === "ArrowDown") onChange((current) => ({ elevation: clampElevation(current.elevation + (event.key === "ArrowUp" ? step : -step)) }));
      else if (["+", "=", "-"].includes(event.key)) onChange((current) => zoomAt(current, event.key === "-" ? NOTCH : 1 / NOTCH));
      else return;
      event.preventDefault();
    }}>{children}</div>;
}
