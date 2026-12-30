"use client";
// The old screen, on top of the game: layers that filter and mix whatever is under them, texts and panel included, and a shader that brings it to life.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { MenuSelect, MenuSlider, MenuToggle } from "./GameMenu";
import { ScreenShader } from "./ScreenShader";
import { lineHeight, screenLook, screenTexts, type ScreenChoice } from "./screens";
import { screenStyles as own } from "./classes";

const CALM = "(prefers-reduced-motion: reduce)";
const onCalm = (changed: () => void) => { const query = matchMedia(CALM); query.addEventListener("change", changed); return () => query.removeEventListener("change", changed); };

/**
 * It goes inside the element that takes up the game's screen, which must have `isolation: isolate` (and no `filter`, `opacity` or `mask`: they
 * would cut what the layers can see). `rows`: how many lines the original picture has. `pulse`: something that changes with the scene, to shake
 * the signal. `powerOn`: with it, the screen is already on when it appears, and switches on again each time it changes (a game that begins);
 * without it, it switches on when it appears. It never takes a click.
 */
export function ScreenEffect({ choice, rows = 200, pulse, powerOn }: { choice: ScreenChoice; rows?: number; pulse?: string | number; powerOn?: string | number }) {
  const ref = useRef<HTMLDivElement>(null), look = screenLook(choice), on = look !== null, [plain, setPlain] = useState(false);
  const calm = useSyncExternalStore(onCalm, () => matchMedia(CALM).matches, () => true);
  const line = useCallback((height: number) => { const dpr = window.devicePixelRatio || 1; return Math.round(lineHeight(height, rows, dpr) * dpr); }, [rows]), fail = useCallback(() => setPlain(true), []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const dpr = window.devicePixelRatio || 1;
      for (const layer of el.parentElement?.querySelectorAll<HTMLElement>(":scope > [data-screen-layer]") ?? []) { layer.style.setProperty("--line", `${lineHeight(el.clientHeight, rows, dpr)}px`); layer.style.setProperty("--dot", `${1 / dpr}px`); }
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [on, rows, choice.screen, choice.tint]);
  if (!look) return null;
  // The grid of a liquid crystal is as thin as a pixel, and does not move: the style sheet paints it.
  const { motion } = look, grid = choice.screen === "lcd", still = calm || choice.moving === false;
  const layer = (name: string, style: CSSProperties = {}) => <div key={name} data-screen-layer={choice.screen} aria-hidden="true" className={`${own.layer} ${own[name]}`} style={style} />;
  return (
    <>
      <div ref={ref} data-screen-layer={choice.screen} data-testid="screen-effect" aria-hidden="true" className={own.layer} style={{ backdropFilter: look.filter, WebkitBackdropFilter: look.filter }} />
      {look.glow > 0 && layer("glow", { opacity: look.glow })}
      {look.phosphor && layer("phosphor", { background: look.phosphor })}
      {look.phosphor && layer("ember", { background: look.phosphor })}
      {look.mask > 0 && layer("mask", { opacity: look.mask })}
      {(plain || grid) && layer("lines", { opacity: motion.lines })}
      {plain ? <>{layer("shade", { opacity: motion.shade })}{layer("gloss", { opacity: motion.gloss })}</>
        : <ScreenShader key={choice.screen} data-screen-layer={choice.screen} motion={grid ? { ...motion, lines: 0 } : motion} line={line} still={still} pulse={pulse} powerOn={powerOn} onFail={fail} />}
      {look.corner > 0 && <div data-screen-layer={choice.screen} aria-hidden="true" className={`${own.layer} ${own.corners}`}><i style={{ borderRadius: `${look.corner}% / ${look.corner * 1.33}%` }} /></div>}
    </>
  );
}

/** Every setting, with a sample: the menu covers the game. */
export function ScreenSettings({ lang, choice, sample, onChange }: { lang: string; choice: ScreenChoice; /** A screenshot of the game. */ sample: string; onChange: (change: Partial<ScreenChoice>) => void }) {
  const t = screenTexts(lang);
  return (
    <>
      <MenuSelect label={t.screen} options={t.screens} value={choice.screen} onChange={(screen) => onChange({ screen })} />
      {choice.screen !== "off" && (
        <>
          <div className={own.sample} style={{ backgroundImage: `url(${sample})` }} aria-hidden="true"><ScreenEffect choice={choice} rows={SAMPLE_ROWS} /></div>
          <MenuSelect label={t.tint} options={t.tints} value={choice.tint} onChange={(tint) => onChange({ tint })} />
          <MenuSlider label={t.strength} value={choice.strength} onChange={(strength) => onChange({ strength })} />
          {choice.screen !== "lcd" && <MenuToggle label={t.moving} value={choice.moving !== false} onChange={(moving) => onChange({ moving })} />}
        </>
      )}
    </>
  );
}
/** The sample shows a piece of the picture at about the size it has in the game. */
const SAMPLE_ROWS = 36;
