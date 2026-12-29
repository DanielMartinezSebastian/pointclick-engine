"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { keyStep } from "../../editor-model/panels";
import styles from "./editor.module.css";

/**
 * Draggable splitter between panels. `direction` says which way the panel grows on dragging: `1` if it grows to the right or down, `-1` if it grows
 * to the left or up. With the focus, the arrows move it.
 */
export function Splitter({ label, area, orientation, value, direction, onResize, onCommit }: {
  label: string;
  /** Area of the editor's grid. */
  area: string;
  orientation: "vertical" | "horizontal";
  value: number;
  direction: 1 | -1;
  onResize: (size: number) => void;
  /** On letting go: the time to store the size. */
  onCommit: () => void;
}) {
  const start = useRef<{ pointer: number; size: number } | null>(null);
  const axis = (e: { clientX: number; clientY: number }) => (orientation === "vertical" ? e.clientX : e.clientY);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { pointer: axis(e), size: value };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (start.current) onResize(start.current.size + direction * (axis(e) - start.current.pointer));
  };
  const onPointerUp = () => {
    if (!start.current) return;
    start.current = null;
    onCommit();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const grow = orientation === "vertical" ? { ArrowRight: 1, ArrowLeft: -1 } : { ArrowDown: 1, ArrowUp: -1 };
    const sign = grow[e.key as keyof typeof grow];
    if (!sign) return;
    e.preventDefault();
    onResize(value + direction * sign * keyStep(e.shiftKey));
    onCommit();
  };

  return (
    <div
      role="separator"
      aria-label={label}
      aria-orientation={orientation}
      aria-valuenow={value}
      tabIndex={0}
      className={orientation === "vertical" ? styles.splitV : styles.splitH}
      style={{ gridArea: area }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
    />
  );
}
