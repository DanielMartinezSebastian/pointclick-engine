"use client";
// The controls that are not in the original game, with the bevels of the menu. They go in a strip of their own; filling the window and on a phone
// held upright, in the top corner.
import type { ButtonHTMLAttributes } from "react";
import own from "./queen.module.css";

/** 12 x 12 drawings, as rectangles [x, y, width, height]. */
const ICONS = {
  menu: [[1, 2, 10, 1], [7, 1, 2, 3], [1, 6, 10, 1], [3, 5, 2, 3], [1, 10, 10, 1], [6, 9, 2, 3]],
  skip: [[1, 1, 2, 10], [3, 3, 2, 6], [5, 5, 1, 2], [6, 1, 2, 10], [8, 3, 2, 6], [10, 5, 1, 2]],
  names: [[3, 1, 6, 2], [2, 2, 2, 2], [8, 2, 2, 3], [6, 5, 3, 1], [5, 6, 2, 2], [5, 9, 2, 2]],
  /** Widening, and going back. */
  extend: [[0, 5, 5, 2], [1, 4, 1, 4], [2, 3, 1, 6], [7, 5, 5, 2], [10, 4, 1, 4], [9, 3, 1, 6]],
  shrink: [[0, 5, 5, 2], [3, 4, 1, 4], [2, 3, 1, 6], [7, 5, 5, 2], [8, 4, 1, 4], [9, 3, 1, 6]],
  /** Full screen, and leaving it. */
  full: [[1, 1, 4, 2], [1, 3, 2, 2], [7, 1, 4, 2], [9, 3, 2, 2], [1, 9, 4, 2], [1, 7, 2, 2], [7, 9, 4, 2], [9, 7, 2, 2]],
  window: [[4, 1, 1, 4], [1, 4, 3, 1], [7, 1, 1, 4], [8, 4, 3, 1], [4, 7, 1, 4], [1, 7, 3, 1], [7, 7, 1, 4], [8, 7, 3, 1]],
  hide: [[3, 3, 6, 1], [1, 4, 2, 2], [9, 4, 2, 2], [3, 7, 6, 1], [2, 6, 1, 1], [9, 6, 1, 1], [5, 4, 2, 3]],
} as const;

export function Control({ icon, label, wide, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: keyof typeof ICONS; label: string; /** With its name written. */ wide?: boolean }) {
  return (
    <button type="button" {...rest} className={own.control} aria-label={label} title={label}>
      <svg viewBox="0 0 12 12" aria-hidden="true" shapeRendering="crispEdges">{ICONS[icon].map(([x, y, width, height], i) => <rect key={i} x={x} y={y} width={width} height={height} />)}</svg>
      {wide && <span>{label}</span>}
    </button>
  );
}
