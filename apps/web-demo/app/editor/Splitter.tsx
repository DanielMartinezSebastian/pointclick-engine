"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { keyStep } from "../../editor-model/panels";
import styles from "./editor.module.css";

/**
 * Divisor arrastrable entre paneles (21.05). `direction` dice hacia dónde crece el panel al arrastrar: `1` si
 * crece hacia la derecha o abajo, `-1` si crece hacia la izquierda o arriba. Con el foco, las flechas lo mueven.
 */
export function Splitter({ label, area, orientation, value, direction, onResize, onCommit }: {
  label: string;
  /** Área de la rejilla del editor. */
  area: string;
  orientation: "vertical" | "horizontal";
  value: number;
  direction: 1 | -1;
  onResize: (size: number) => void;
  /** Al soltar: el momento de guardar el tamaño. */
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
