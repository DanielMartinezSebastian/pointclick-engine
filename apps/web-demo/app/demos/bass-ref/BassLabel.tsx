"use client";
import { useEffect, useMemo, useState } from "react";
import { loadBassFont, renderBassText, type BassFont } from "./bassText";

/** Un mensaje de la interfaz con la fuente original del juego, ampliada sin suavizar y recortada a su ancho. */
export function BassLabel({ text, color = "#eee3ce", maxWidth = 288, scale = 1.5, align = "left", className }: {
  text: string; color?: string; /** En píxeles del juego. */ maxWidth?: number; /** Píxeles CSS por píxel del juego; `null`: lo decide el CSS. */ scale?: number | null; align?: "left" | "center"; className?: string;
}) {
  const [font, setFont] = useState<BassFont | null>(null);
  useEffect(() => { void loadBassFont().then(setFont); }, []);
  const image = useMemo(() => {
    if (!font) return null;
    const fit = Math.min(maxWidth, renderBassText(font, text, maxWidth, color, align).textWidth + 2);
    const { canvas, width, height } = renderBassText(font, text, fit, color, align);
    return { src: canvas.toDataURL(), width, height };
  }, [font, text, maxWidth, color, align]);
  if (!image) return <span className={className}>{text}</span>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={text} src={image.src} className={className} style={{ imageRendering: "pixelated", ...(scale ? { width: image.width * scale, height: image.height * scale } : { width: `${(image.width / 320) * 100}%` }) }} />
  );
}
