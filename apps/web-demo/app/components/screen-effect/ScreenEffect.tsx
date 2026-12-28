"use client";
// La pantalla antigua, encima del juego: capas que filtran y mezclan lo que tienen debajo, textos y panel incluidos.
import { useEffect, useRef, type CSSProperties } from "react";
import { MenuSelect, MenuSlider } from "../game-menu/GameMenu";
import { lineHeight, screenLook, screenTexts, type ScreenChoice } from "./screens";
import own from "./screenEffect.module.css";

/**
 * Va dentro del elemento que ocupa la pantalla del juego, que ha de tener `isolation: isolate` (y no `filter`, `opacity` ni `mask`: cortarían
 * lo que las capas ven). `rows`: cuántas líneas tiene la imagen original. No intercepta nada.
 */
export function ScreenEffect({ choice, rows = 200 }: { choice: ScreenChoice; rows?: number }) {
  const ref = useRef<HTMLDivElement>(null), look = screenLook(choice), on = look !== null;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const dpr = window.devicePixelRatio || 1;
      for (const layer of el.parentElement!.querySelectorAll<HTMLElement>(":scope > [data-screen-layer]")) { layer.style.setProperty("--line", `${lineHeight(el.clientHeight, rows, dpr)}px`); layer.style.setProperty("--dot", `${1 / dpr}px`); }
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [on, rows, choice.screen, choice.tint]);
  if (!look) return null;
  const layer = (name: keyof typeof own, style: CSSProperties = {}) => <div key={name} data-screen-layer={choice.screen} aria-hidden="true" className={`${own.layer} ${own[name]}`} style={style} />;
  return (
    <>
      <div ref={ref} data-screen-layer={choice.screen} data-testid="screen-effect" aria-hidden="true" className={own.layer} style={{ backdropFilter: look.filter, WebkitBackdropFilter: look.filter }} />
      {look.glow > 0 && layer("glow", { opacity: look.glow })}
      {look.phosphor && layer("phosphor", { background: look.phosphor })}
      {look.phosphor && layer("ember", { background: look.phosphor })}
      {look.mask > 0 && layer("mask", { opacity: look.mask })}
      {layer("lines", { opacity: look.lines })}
      {choice.screen === "tv" && layer("roll", { opacity: choice.strength })}
      {layer("shade", { opacity: look.shade })}
      {layer("gloss", { opacity: look.gloss })}
      {look.corner > 0 && <div data-screen-layer={choice.screen} aria-hidden="true" className={`${own.layer} ${own.corners}`}><i style={{ borderRadius: `${look.corner}% / ${look.corner * 1.33}%` }} /></div>}
    </>
  );
}

/** Los tres ajustes, con una muestra: el menú tapa el juego. */
export function ScreenSettings({ lang, choice, sample, onChange }: { lang: string; choice: ScreenChoice; /** Una captura del juego. */ sample: string; onChange: (change: Partial<ScreenChoice>) => void }) {
  const t = screenTexts(lang);
  return (
    <>
      <MenuSelect label={t.screen} options={t.screens} value={choice.screen} onChange={(screen) => onChange({ screen })} />
      {choice.screen !== "off" && (
        <>
          <div className={own.sample} style={{ backgroundImage: `url(${sample})` }} aria-hidden="true"><ScreenEffect choice={choice} rows={SAMPLE_ROWS} /></div>
          <MenuSelect label={t.tint} options={t.tints} value={choice.tint} onChange={(tint) => onChange({ tint })} />
          <MenuSlider label={t.strength} value={choice.strength} onChange={(strength) => onChange({ strength })} />
        </>
      )}
    </>
  );
}
/** La muestra enseña un trozo de la imagen a un tamaño parecido al del juego. */
const SAMPLE_ROWS = 36;
