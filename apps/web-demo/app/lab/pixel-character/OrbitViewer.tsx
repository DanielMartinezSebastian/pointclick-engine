"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { clampView, wrapAngle, type ChangeView, type View } from "./view";
import styles from "./studio.module.css";

export default function OrbitViewer({ view, onChange, disabled, label, className, children }: {
  view: View; onChange: ChangeView; disabled: boolean; label: string; className: string; children: ReactNode;
}) {
  const element = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; angle: number; elevation: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const node = element.current;
    if (!node) return;
    const wheel = (event: WheelEvent) => {
      if (disabled || event.ctrlKey || !event.deltaY) return;
      event.preventDefault();
      onChange((current) => ({ span: clampView("span", current.span + Math.sign(event.deltaY) * .1) }));
    };
    node.addEventListener("wheel", wheel, { passive: false });
    return () => node.removeEventListener("wheel", wheel);
  }, [disabled, onChange]);

  return <div ref={element} className={`${className} ${styles.interactive}`} role="group" aria-label={label}
    aria-describedby="pixel-view-help" aria-disabled={disabled} tabIndex={disabled ? -1 : 0} data-dragging={dragging}
    onPointerDown={(event) => {
      if (disabled || !event.isPrimary || event.button !== 0) return;
      event.preventDefault(); event.currentTarget.focus({ preventScroll: true });
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, angle: view.angle, elevation: view.elevation };
      setDragging(true);
    }}
    onPointerMove={(event) => {
      const start = drag.current;
      if (disabled || !start || start.id !== event.pointerId) return;
      const angle = wrapAngle(start.angle + (event.clientX - start.x) * .5);
      const elevation = clampView("elevation", start.elevation + (event.clientY - start.y) * .4);
      onChange(() => ({ angle, elevation }));
    }}
    onPointerUp={(event) => {
      if (drag.current?.id !== event.pointerId) return;
      drag.current = null; setDragging(false);
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    }}
    onLostPointerCapture={() => { drag.current = null; setDragging(false); }}
    onPointerCancel={() => { drag.current = null; setDragging(false); }}
    onKeyDown={(event) => {
      if (disabled || event.ctrlKey || event.metaKey || event.altKey) return;
      const step = event.shiftKey ? 15 : 5;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") onChange((current) => ({ angle: wrapAngle(current.angle + (event.key === "ArrowRight" ? step : -step)) }));
      else if (event.key === "ArrowUp" || event.key === "ArrowDown") onChange((current) => ({ elevation: clampView("elevation", current.elevation + (event.key === "ArrowUp" ? step : -step)) }));
      else if (["+", "=", "-"].includes(event.key)) onChange((current) => ({ span: clampView("span", current.span + (event.key === "-" ? .1 : -.1)) }));
      else return;
      event.preventDefault();
    }}>{children}</div>;
}
