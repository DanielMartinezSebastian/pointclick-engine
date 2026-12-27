"use client";
// La letra del juego: 8x8, una fila por byte, con borde negro.
import { useEffect, useMemo, useState } from "react";
import { ASSETS } from "../../../demo-content/queen";
import own from "./queen.module.css";

interface Font { glyphs: number[][]; widths: number[] }
let font: Promise<Font> | null = null;
const loadFont = () => (font ??= fetch(`${ASSETS}/font.json`).then((r) => r.json() as Promise<Font>));
const ROW = 9;
function textImage({ glyphs, widths }: Font, text: string, color: string, max: number, centered: boolean) {
  const lines: string[] = [], width = (line: string) => [...line].reduce((sum, ch) => sum + (widths[ch.charCodeAt(0)] ?? 8), 0);
  for (const word of text.split(" ")) { const next = lines.length ? `${lines.at(-1)} ${word}` : word; if (lines.length && width(next) <= max) lines[lines.length - 1] = next; else lines.push(word); }
  const w = Math.max(...lines.map(width)) + 2, h = lines.length * ROW + 2, canvas = document.createElement("canvas"), ctx = canvas.getContext("2d")!;
  canvas.width = w; canvas.height = h;
  for (const [dx, dy, fill] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1], [0, 0]].map(([x, y]) => [x!, y!, x || y ? "#000" : color] as const)) {
    ctx.fillStyle = fill;
    lines.forEach((line, row) => {
      let x = 1 + (centered ? (w - 2 - width(line)) >> 1 : 0);
      for (const ch of line) { const code = ch.charCodeAt(0); glyphs[code]?.forEach((bits, y) => { for (let i = 0; i < 8; i++) if (bits & (0x80 >> i)) ctx.fillRect(x + i + dx, 1 + row * ROW + y + dy, 1, 1); }); x += widths[code] ?? 8; }
    });
  }
  return { src: canvas.toDataURL(), w, h };
}

/** Texto en píxeles del juego. Con `at`, encima de ese punto y dentro de `bounds` (la parte de la sala que se ve). */
export function GameText({ text, color, at, bounds = [0, 320], max = 300, left = false }: { text: string; color: string; at?: [number, number]; bounds?: [number, number]; max?: number; left?: boolean }) {
  const [letters, setLetters] = useState<Font | null>(null);
  useEffect(() => { void loadFont().then(setLetters); }, []);
  const room = Math.min(max, bounds[1] - bounds[0] - 8), image = useMemo(() => (letters && text ? textImage(letters, text, color, room, !left) : null), [letters, text, color, room, left]);
  if (!image) return null;
  const x = at ? Math.max(bounds[0], Math.min(at[0] - image.w / 2, bounds[1] - image.w)) : 0, y = at ? Math.max(0, at[1] - image.h - 2) : 0;
  const size = { width: `calc(var(--px) * ${image.w})`, height: `calc(var(--py) * ${image.h})` };
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt={text} src={image.src} className={at ? own.speech : undefined} style={{ ...size, ...(at ? { left: `calc(var(--px) * ${Math.round(x)})`, top: `calc(var(--py) * ${Math.round(y)})` } : {}) }} />;
}
