"use client";

// The sprite sheet, small, with a box around each frame: a wrong cut is seen at once.
import { useEffect, useRef } from "react";
import { toCanvas } from "./kit";
import type { Bitmap } from "./picture";
import type { Box } from "./spriteSheet";
import styles from "./studio.module.css";

const WIDE = 560;

export default function SheetView({ picture, rows }: { picture: Bitmap; rows: Box[][] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current; if (!element) return;
    const k = WIDE / picture.width, context = element.getContext("2d")!; element.width = WIDE; element.height = Math.max(1, Math.round(picture.height * k));
    context.imageSmoothingEnabled = k < 1; context.drawImage(toCanvas(picture), 0, 0, element.width, element.height); context.lineWidth = 2;
    rows.forEach((row, i) => { context.strokeStyle = i % 2 ? "#ffd23b" : "#4fe3d0"; for (const b of row) context.strokeRect(b.x * k + 1, b.y * k + 1, Math.max(1, b.width * k - 2), Math.max(1, b.height * k - 2)); });
  }, [picture, rows]);
  return <canvas ref={canvas} className={styles.sheetView} role="img" aria-label={`Hoja cortada en ${rows.reduce((n, row) => n + row.length, 0)} fotogramas`} />;
}
