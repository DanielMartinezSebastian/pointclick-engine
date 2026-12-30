"use client";
// The picture of a game: a general filter over everything that is drawn, under its old screen. The game says which one is its own (`base`); in its debug menu another one can be tried
// out by hand, and what looks good is copied and written down there. Without `?debug`, what was tried does not count.
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { SCREENS, TINTS, type ScreenChoice } from "../screen-effect/screens";
import own from "./DebugMenu.module.css";

const BLENDS = ["multiply", "soft-light", "overlay", "color", "screen"] as const;
export interface Picture { brightness: number; contrast: number; saturation: number; hue: number; tint: string; tintStrength: number; blend: (typeof BLENDS)[number] }
export const PLAIN: Picture = { brightness: 1, contrast: 1, saturation: 1, hue: 0, tint: "#6f9fc8", tintStrength: 0, blend: "soft-light" };
const KEY = "debug.picture";
/** What was being tried the last time, if anything. */
function stored(): Partial<Picture> { try { return (JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}) as Partial<Picture>; } catch { return {}; } }

const usePicture = create<{ tried: Partial<Picture>; shown: boolean; change: (part: Partial<Picture> | null) => void; show: (shown: boolean) => void }>((set, get) => ({
  tried: typeof window === "undefined" ? {} : stored(), shown: true,
  change: (part) => { const tried = part ? { ...get().tried, ...part } : {}; try { localStorage.setItem(KEY, JSON.stringify(tried)); } catch { /* a private window */ } set({ tried, shown: true }); },
  show: (shown) => set({ shown }),
}));

const never = () => () => undefined, debugging = () => new URLSearchParams(window.location.search).has("debug");

/** The filter, over the game and under its old screen: it goes where `ScreenEffect` goes, before it. */
export function PictureFilter({ base = PLAIN }: { base?: Picture }) {
  const trying = useSyncExternalStore(never, debugging, () => false), { tried, shown } = usePicture(), p = trying ? { ...base, ...tried } : base;
  if (trying && !shown) return null;
  const filter = `brightness(${p.brightness}) contrast(${p.contrast}) saturate(${p.saturation}) hue-rotate(${p.hue}deg)`;
  return <>
    <div className={own.filter} data-testid="picture-filter" style={{ backdropFilter: filter, WebkitBackdropFilter: filter }} />
    {p.tintStrength > 0 && <div className={own.filter} style={{ background: p.tint, opacity: p.tintStrength, mixBlendMode: p.blend }} />}
  </>;
}

const SCREEN_NAMES: Record<string, string> = { off: "Ninguna", monitor: "Monitor de tubo", tv: "Televisor", vhs: "Cinta de vídeo", film: "Proyector", lcd: "LCD", color: "Natural", green: "Verde", amber: "Ámbar", white: "Blanco" };
const BLEND_NAMES: Record<Picture["blend"], string> = { multiply: "Multiplicar (oscurece)", "soft-light": "Luz suave", overlay: "Superponer (contrasta)", color: "Color (cambia el tono)", screen: "Trama (aclara)" };

/** The folding part of the debug menu that changes them. */
export function DebugPicture({ base = PLAIN, screen, onScreen, onCopy }: { base?: Picture; screen: Required<ScreenChoice>; onScreen: (part: Partial<ScreenChoice>) => void; onCopy: (text: string) => void }) {
  const { tried, shown, change, show } = usePicture(), p = { ...base, ...tried };
  const slider = (label: string, key: "brightness" | "contrast" | "saturation" | "hue" | "tintStrength", min: number, max: number, unit = "%") => (
    <label className={own.slider}>{label}<input type="range" min={min} max={max} step={key === "hue" ? 1 : 0.01} value={p[key]} onChange={(e) => change({ [key]: Number(e.target.value) })} /><output>{unit === "%" ? Math.round(p[key] * 100) : p[key]}{unit}</output></label>
  );
  return (
    <details className={own.picture} data-testid="debug-picture">
      <summary>Imagen</summary>
      {slider("Brillo", "brightness", 0.4, 1.8)}
      {slider("Contraste", "contrast", 0.5, 1.8)}
      {slider("Saturación", "saturation", 0, 2)}
      {slider("Matiz", "hue", -180, 180, "°")}
      <label className={own.slider}>Tinte<input type="color" value={p.tint} onChange={(e) => change({ tint: e.target.value, ...(p.tintStrength ? {} : { tintStrength: 0.25 }) })} /><output>{p.tint}</output></label>
      {slider("Fuerza", "tintStrength", 0, 1)}
      <label>Cómo se mezcla el tinte<select value={p.blend} onChange={(e) => change({ blend: e.target.value as Picture["blend"] })}>{BLENDS.map((id) => <option key={id} value={id}>{BLEND_NAMES[id]}</option>)}</select></label>
      <label>Pantalla antigua<select value={screen.screen} onChange={(e) => onScreen({ screen: e.target.value as ScreenChoice["screen"] })}>{SCREENS.map((id) => <option key={id} value={id}>{SCREEN_NAMES[id]}</option>)}</select></label>
      {screen.screen !== "off" && <>
        <label>Color de la pantalla<select value={screen.tint} onChange={(e) => onScreen({ tint: e.target.value as ScreenChoice["tint"] })}>{TINTS.map((id) => <option key={id} value={id}>{SCREEN_NAMES[id]}</option>)}</select></label>
        <label className={own.slider}>Intensidad<input type="range" min={0} max={1} step={0.01} value={screen.strength} onChange={(e) => onScreen({ strength: Number(e.target.value) })} /><output>{Math.round(screen.strength * 100)}%</output></label>
      </>}
      <div className={own.row}>
        <button type="button" aria-pressed={!shown} onClick={() => show(!shown)}>{shown ? "Ver sin filtro" : "Ver con filtro"}</button>
        <button type="button" onClick={() => change(null)}>Los del juego</button>
      </div>
      <button type="button" onClick={() => onCopy(JSON.stringify({ imagen: p, pantalla: { screen: screen.screen, tint: screen.tint, strength: screen.strength, moving: screen.moving } }, null, 1))}>Copiar estos valores</button>
    </details>
  );
}
