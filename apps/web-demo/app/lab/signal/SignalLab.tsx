"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { SIZES, type Stage } from "../../components/signal/glitch";
import { createView } from "../../components/signal/SignalPass";
import { DEFAULTS, SCREENS, type Screen, type SignalSettings } from "./settings";
import styles from "./signal.module.css";

const SignalScene = dynamic(() => import("./SignalScene"), { ssr: false });
const STAGES: Record<Stage, string> = { shadow: "Sombra", memory: "Recuerdo", vera: "Vera" };
type Amount = { [K in keyof SignalSettings]: SignalSettings[K] extends number ? K : never }[keyof SignalSettings];
const times = (n: number) => `× ${n.toFixed(2)}`, part = (n: number) => `${Math.round(n * 100)} %`;
const GROUPS: { title: string; controls: [Amount, string, number, number, number, (n: number) => string][] }[] = [
  { title: "Tamaño", controls: [["size", "Vera en la pantalla", ...SIZES, 0.5, (n) => `${n.toFixed(1)} %`], ["tall", "Vera frente a la sala", 0.6, 1.6, 0.05, times]] },
  { title: "Estela", controls: [["trail", "Fuerza", 0, 1.5, 0.05, part], ["life", "Cuánto dura", 1, 12, 0.5, (n) => `${n} s`], ["width", "Ancho", 0.4, 3, 0.1, times], ["chunk", "Grosor de los trozos", 0.3, 2.5, 0.05, times]] },
  { title: "Interferencia", controls: [["body", "En su espalda", 0, 1.2, 0.05, part], ["contagion", "En mostrador y televisor", 0, 1.5, 0.05, part]] },
  { title: "Imagen", controls: [["rows", "Filas de píxeles", 180, 720, 30, String], ["light", "Luz", 0.3, 3, 0.05, times], ["lines", "Contornos en lo oscuro", 0, 1.5, 0.05, part]] },
];

export default function SignalLab() {
  const [settings, setSettings] = useState<SignalSettings>(DEFAULTS), [open, setOpen] = useState(true), [copied, setCopied] = useState(false), [seen, setSeen] = useState(() => createView().seen), live = useRef(settings), view = useRef(createView());
  const change = useCallback((more: Partial<SignalSettings>) => setSettings((now) => ({ ...now, ...more })), []);
  useEffect(() => { live.current = settings; }, [settings]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- only the browser knows, and the page is drawn before
  useEffect(() => { if (matchMedia("(prefers-reduced-motion: reduce)").matches) change({ still: true }); if (matchMedia("(max-width: 800px)").matches) setOpen(false); }, [change]);
  useEffect(() => { const timer = setInterval(() => setSeen(view.current.seen), 300); return () => clearInterval(timer); }, []);
  const zoom = useCallback((by: number) => setSettings((now) => ({ ...now, size: Math.min(SIZES[1], Math.max(SIZES[0], now.size * by)) })), []);
  const { size } = SCREENS[settings.screen], frame = size ? ({ "--w": size[0], "--h": size[1] } as CSSProperties) : undefined;
  const copy = async () => { await navigator.clipboard.writeText(JSON.stringify(settings, null, 2)).catch(() => undefined); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  return (
    <main className={styles.lab} data-open={open}>
      <div className={styles.space}><div className={styles.frame} data-sized={Boolean(size)} style={frame}><SignalScene settingsRef={live} viewRef={view} onZoom={zoom} /></div>
        <p className={styles.read} data-testid="signal-read">Vera mide el {seen.share.toFixed(1)} % de la altura · {seen.rows} filas, píxel de {seen.pixel} · {Math.round(seen.fps)} fps</p>
        <button type="button" className={styles.open} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Ocultar mandos" : "Mandos"}</button></div>
      {open && <aside aria-label="Mandos">
        <header><a href="/lab">← Laboratorio</a><h1>Fuera de señal</h1><p>Pulsa el suelo para andar; dos veces, o con Mayúsculas, para correr. Arrastra para mover la vista; rueda o dos dedos para acercarla.</p></header>
        <fieldset><legend>Memoria</legend><div className={styles.pick}>{(Object.keys(STAGES) as Stage[]).map((stage) => <button key={stage} type="button" aria-pressed={settings.stage === stage} onClick={() => change({ stage })}>{STAGES[stage]}</button>)}</div></fieldset>
        <fieldset className={styles.screens}><legend>Pantalla</legend><div className={styles.pick}>{(Object.keys(SCREENS) as Screen[]).map((screen) => <button key={screen} type="button" aria-pressed={settings.screen === screen} onClick={() => change({ screen })}>{SCREENS[screen].name}</button>)}</div></fieldset>
        {GROUPS.map(({ title, controls }) => <fieldset key={title}><legend>{title}</legend>{controls.map(([key, name, min, max, step, show]) => <label key={key} className={styles.range}><span>{name}<output>{show(settings[key])}</output></span><input type="range" aria-label={name} min={min} max={max} step={step} value={settings[key]} onChange={(e) => change({ [key]: Number(e.target.value) })} /></label>)}</fieldset>)}
        <label className={styles.check}><input type="checkbox" checked={settings.dither} onChange={(e) => change({ dither: e.target.checked })} />Cuatro tonos con trama</label><label className={styles.check}><input type="checkbox" checked={settings.still} onChange={(e) => change({ still: e.target.checked })} />Movimiento reducido</label>
        <div className={styles.pick}><button type="button" onClick={() => setSettings({ ...DEFAULTS, screen: settings.screen })}>Como al principio</button><button type="button" onClick={copy}>{copied ? "Copiado" : "Copiar ajustes"}</button></div>
      </aside>}
    </main>
  );
}
