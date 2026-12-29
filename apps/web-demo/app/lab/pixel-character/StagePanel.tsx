"use client";

// The controls of the scene: its set, what is in it, and how the set is drawn, apart from the drawing that is on the table.
import { useRef } from "react";
import { ACCEPT } from "./loadModel";
import { SETS } from "./sets";
import { PALETTE_NAMES, PATTERNS, paletteColors, type Settings } from "./settings";
import { FRAMES, LIVE, type Stage } from "./useStage";
import styles from "./studio.module.css";

type NumberKey = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings];

export default function StagePanel({ stage, onHeight, onMatch, onPalette, onSave }: { stage: Stage; /** Draws the open model at this many pixels of the scene. */ onHeight: (pixels: number) => void; onMatch: () => void; onPalette: () => void; onSave: () => void }) {
  const file = useRef<HTMLInputElement>(null), { look, chosen, pieces, live, person } = stage, { settings } = look, colours = paletteColors(settings), size = `${look.width}x${look.height}`, frames = FRAMES.some(([w, h]) => `${w}x${h}` === size) ? FRAMES : [...FRAMES, [look.width, look.height] as const];
  const range = (key: NumberKey, label: string, min: number, max: number, step = 1, unit = "") => <label key={key}>{label} <output aria-live="off">{Math.round(settings[key] * 100) / 100}{unit}</output><input type="range" aria-label={`${label} del escenario`} min={min} max={max} step={step} value={settings[key]} onChange={(e) => stage.changeSettings({ [key]: Number(e.target.value) })} /></label>;
  const number = (label: string, value: number, set: (n: number) => void, name = label) => <label>{label}<input type="number" aria-label={name} value={value} onChange={(e) => { const n = Math.round(Number(e.target.value)); if (e.target.value && Number.isFinite(n)) set(n); }} /></label>;
  const colour = (label: string, value: string, set: (hex: string) => void) => <label className={styles.colour}>{label}<input type="color" aria-label={label} value={value} onChange={(e) => set(e.target.value)} /></label>;

  return <>
    <label>Escenario<select aria-label="Escenario" value={look.set} onChange={(e) => void stage.choose(e.target.value)}><option value="">Sin escenario</option>{look.set === "own" && <option value="own">{stage.own?.name ?? "El tuyo"}</option>}{SETS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
    <div className={styles.actions}><button onClick={() => file.current?.click()}>Abrir fondo o decorado…</button></div>
    <input ref={file} className={styles.file} type="file" multiple accept={ACCEPT} aria-label="Archivos del escenario" onChange={(e) => { const files = [...e.target.files ?? []]; e.target.value = ""; void stage.open(files); }} />
    {!stage.on ? <p className={styles.hint}>Pon tus dibujos en un escenario para ver si encajan, compón una escena entera y llévatela al motor. Vale uno de estos, una imagen o un modelo 3D.</p> : <>
      {stage.own?.credit && <p className={styles.hint}>{stage.own.credit}</p>}
      <h3 className={styles.sub}>En la escena</h3>
      <ul className={styles.cast}>{pieces.map((p) => <li key={p.id} data-chosen={p.id === chosen?.id}><button aria-pressed={p.id === chosen?.id} onClick={() => stage.select(p.id)}>{p.name}{p.id === LIVE && <small> · en la mesa</small>}</button>
        <button aria-label={`Duplicar ${p.name}${p.id === LIVE ? ", en la mesa" : ""}`} title="Duplicar" onClick={() => stage.copy(p.id)}>⧉</button><button aria-label={`Quitar ${p.name}${p.id === LIVE ? ", en la mesa" : ""}`} title="Quitar" onClick={() => stage.remove(p.id)}>×</button></li>)}</ul>
      {live && (stage.place.hidden ? <div className={styles.actions}><button onClick={stage.showLive}>Poner {live.name}</button></div> : <div className={styles.actions}><button className={styles.main} onClick={stage.stamp}>Dejarlo en la escena</button></div>)}
      <p className={styles.hint}>«Dejarlo» fija el dibujo tal como está. Después, abre otro modelo o imagen y sigue llenando la escena.</p>
      {chosen && <>
        <div className={styles.triple}>{number("X", chosen.x, (x) => stage.edit(chosen.id, { x }), "X en la escena")}{number("Y", chosen.y, (y) => stage.edit(chosen.id, { y }), "Y en la escena")}{number("Altura", chosen.up, (up) => stage.edit(chosen.id, { up: Math.min(200, Math.max(0, up)) }), "Altura sobre el suelo")}</div>
        <label className={styles.check}><input type="checkbox" checked={chosen.flip} onChange={(e) => stage.edit(chosen.id, { flip: e.target.checked })} /> Mirando al otro lado</label>
        <label className={styles.check}><input type="checkbox" checked={chosen.solid} onChange={(e) => stage.edit(chosen.id, { solid: e.target.checked })} /> Estorba: hay que rodearlo</label>
        <p className={styles.hint}>X e Y es donde pisa. Si está encima de algo, «Altura» dice cuántos píxeles lo separan del suelo, y así se sabe qué va delante.</p>
      </>}
      {live && !stage.place.hidden && <>
        <div className={styles.pair}>{number("Alto en píxeles", live.drawing.height, (n) => { if (n >= 8 && n <= 400) onHeight(n); }, "Alto del dibujo en la escena")}{person ? <div className={styles.actions}><button className={styles.low} onClick={() => onHeight(person)}>De persona: {person}</button></div> : <span />}</div>
        <div className={`${styles.actions} ${styles.spaced}`}><button onClick={onMatch}>Con su cámara y su luz</button><button onClick={onPalette}>Con sus colores</button></div>
      </>}

      <h3 className={styles.sub}>El fondo</h3>
      <div className={styles.pair}><label>Tamaño<select aria-label="Tamaño del escenario" value={size} onChange={(e) => { const [w, h] = e.target.value.split("x").map(Number); stage.resize(w!, h!); }}>{frames.map(([w, h]) => <option key={`${w}x${h}`} value={`${w}x${h}`}>{w} × {h}</option>)}</select></label>
        {stage.preset ? <span /> : number("Fila del suelo", look.floorRow, (n) => stage.change({ floorRow: Math.min(look.height - 12, Math.max(4, n)) }), "Fila donde empieza el suelo")}</div>
      <label>Paleta<select aria-label="Paleta del escenario" value={settings.palette} onChange={(e) => stage.changeSettings({ palette: e.target.value as Settings["palette"] })}>{Object.entries(PALETTE_NAMES).map(([id, name]) => <option key={id} value={id}>{id === "custom" ? "La suya" : name}</option>)}</select></label>
      <div className={styles.swatches} aria-label="Colores del escenario">{colours.map((c) => <span key={c} title={c} style={{ backgroundColor: c }} />)}</div>
      <p className={styles.hint}>Sacar una paleta de este fondo:</p><div className={styles.actions}>{[8, 16, 24, 32, 48].map((n) => <button key={n} aria-label={`Paleta del escenario de ${n} colores`} onClick={() => stage.colours(n)}>{n}</button>)}</div>
      <details className={styles.paletteEditor}><summary>Dibujo y color</summary>
        <label className={styles.check}><input type="checkbox" checked={settings.dither} onChange={(e) => stage.changeSettings({ dither: e.target.checked })} /> Mezclar colores con una trama</label>
        {settings.dither && <><label>Patrón<select aria-label="Patrón del escenario" value={settings.pattern} onChange={(e) => stage.changeSettings({ pattern: e.target.value as Settings["pattern"] })}>{Object.entries(PATTERNS).filter(([id]) => id !== "custom").map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>{range("ditherStrength", "Intensidad de la trama", 0, 100, 5, " %")}</>}
        {settings.shading === "toon" && range("shadeBands", "Bandas de luz", 2, 8)}{range("innerLines", "Líneas interiores", 0, 100, 5, " %")}{range("brightness", "Brillo", -50, 50)}{range("contrast", "Contraste", -50, 50)}{range("saturation", "Saturación", -100, 100, 5)}
        {settings.shading !== "flat" && <div className={styles.colours}>{colour("Cielo", look.top, (top) => stage.change({ top }))}{colour("Horizonte", look.bottom, (bottom) => stage.change({ bottom }))}</div>}
      </details>
      <details className={styles.paletteEditor}><summary>Cámara y luz</summary>
        {settings.shading !== "flat" && <>{range("angle", "Giro", -60, 60, 1, "°")}{range("elevation", "Elevación", 0, 60, 1, "°")}</>}{range("span", "Encuadre", 1.2, 16, .1)}{range("targetY", "Altura del centro", -2, 5, .05)}
        {settings.shading !== "flat" && <>{range("light", "De dónde viene la luz", -180, 180, 5, "°")}{range("lightHeight", "A qué altura", 5, 85, 5, "°")}{range("keyLight", "Luz principal", 0, 200, 5, " %")}{range("fillLight", "Relleno", 0, 150, 5, " %")}</>}
      </details>
      <label>Sombra bajo los dibujos <output aria-live="off">{look.shadows} %</output><input type="range" aria-label="Sombra bajo los dibujos" min={0} max={100} step={5} value={look.shadows} onChange={(e) => stage.change({ shadows: Number(e.target.value) })} /></label>
      <label>Luz de ambiente en el motor <output aria-live="off">{look.ambient} %</output><input type="range" aria-label="Luz de ambiente en el motor" min={5} max={100} step={5} value={look.ambient} onChange={(e) => stage.change({ ambient: Number(e.target.value) })} /></label>
      <button className={`${styles.primary} ${styles.spaced}`} onClick={onSave}>Descargar la escena</button>
      <p className={styles.hint}>Fondo, piezas, lo que tapa a quien pasa por detrás y el código para el motor. El mismo ZIP se vuelve a abrir aquí para seguir otro día.</p>
    </>}
  </>;
}
