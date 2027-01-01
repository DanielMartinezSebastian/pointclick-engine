"use client";

// The sprite sheet, small, with a box around each frame: a wrong cut is seen at once.
import { useEffect, useRef } from "react";
import { toCanvas, type Bitmap, type Box } from "@pointclick-engine/engine-studio/pixel";
import styles from "./studio.module.css";

const WIDE = 560;

export default function SheetView({ picture, rows, onPick }: { picture: Bitmap; rows: Box[][]; /** One of its sprites has been pressed. */ onPick?: (row: number, column: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current; if (!element) return;
    const k = WIDE / picture.width, context = element.getContext("2d")!; element.width = WIDE; element.height = Math.max(1, Math.round(picture.height * k));
    context.imageSmoothingEnabled = k < 1; context.drawImage(toCanvas(picture), 0, 0, element.width, element.height); context.lineWidth = 2;
    rows.forEach((row, i) => { context.strokeStyle = i % 2 ? "#ffd23b" : "#4fe3d0"; for (const b of row) context.strokeRect(b.x * k + 1, b.y * k + 1, Math.max(1, b.width * k - 2), Math.max(1, b.height * k - 2)); });
  }, [picture, rows]);
  /** The sprite that is there, or the closest one. */
  const press = (e: React.MouseEvent<HTMLCanvasElement>) => {
    // It may be shown with room to spare at its sides.
    const box = e.currentTarget.getBoundingClientRect(), k = Math.min(box.width / picture.width, box.height / picture.height), x = (e.clientX - box.left - (box.width - picture.width * k) / 2) / k, y = (e.clientY - box.top - (box.height - picture.height * k) / 2) / k; let best = Infinity, found: [number, number] | null = null;
    rows.forEach((row, i) => row.forEach((b, j) => { const far = Math.hypot(Math.max(b.x - x, 0, x - b.x - b.width), Math.max(b.y - y, 0, y - b.y - b.height)); if (far < best) { best = far; found = [i, j]; } })); if (found) onPick?.(...(found as [number, number]));
  };
  return <canvas onClick={onPick && press} style={onPick && { cursor: "pointer" }} ref={canvas} className={styles.sheetView} role="img" aria-label={`Hoja cortada en ${rows.reduce((n, row) => n + row.length, 0)} fotogramas`} />;
}
