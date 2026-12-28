"use client";
// Los monitores antiguos con una captura de cada juego: cuánta habitación se ve y cómo quedaría una pantalla de tubo.
import { useEffect, useMemo, useRef, useState, type PointerEvent, type WheelEvent } from "react";
import { MonitorScene } from "../../components/monitor/MonitorScene";
import { forWindow, MONITORS, monitorStyle, SCENE, type Monitor, type MonitorId } from "../../components/monitor/monitors";
import { ScreenEffect } from "../../components/screen-effect/ScreenEffect";
import { NO_SCREEN, screenTexts, type ScreenChoice } from "../../components/screen-effect/screens";
import { loadBassSettings, setBassPreferences } from "../../demos/bass-ref/bassSettings";
import { prefer } from "../../demos/queen/preferences";
import { drawTube, fillZoom, WHOLE, type Fit } from "./tube";
import styles from "./monitors.module.css";

const GAMES = {
  /** `rows`: las filas del juego original, que son sus líneas de tubo. */
  queen: { name: "Amazon Queen", image: "/assets/lab/monitors/queen.webp", href: "/demos/queen", rows: 202 },
  bass: { name: "Beneath a Steel Sky", image: "/assets/lab/monitors/bass.webp", href: "/demos/bass", rows: 192 },
} as const;
type GameId = keyof typeof GAMES;
/** Proporciones de ventana para probar. */
const WINDOWS: [name: string, ratio: number][] = [["4:3", 4 / 3], ["16:9", 16 / 9], ["21:9", 21 / 9], ["32:9", 32 / 9]];
const GROUPS: { theme?: GameId; name: string }[] = [{ name: "Generales" }, { theme: "queen", name: GAMES.queen.name }, { theme: "bass", name: GAMES.bass.name }];
/** Lo que se ve alrededor de la pantalla, en píxeles del dibujo: con el 0 % (como en los juegos), solo la carcasa; con el 100 %, el dibujo entero. */
const NEAR = { x: 60, y: 55 }, farOf = ({ size = SCENE, screen: [, , w, h] }: Monitor) => ({ x: (size[0] - w) / 2, y: (size[1] - h) / 2 }), INSIDE: [string, string] = ["100cqw", "100cqh"];
/** El encaje se guarda en este navegador, uno por monitor y juego. */
const KEY = "lab:monitors:fit", ZOOM: [number, number] = [0.8, 1.6], SHIFT = 0.2, FINE = 0.001;
const FITS: { key: "zoom" | "x" | "y"; label: string; min: number; max: number }[] = [{ key: "zoom", label: "Tamaño", min: ZOOM[0], max: ZOOM[1] }, { key: "x", label: "Horizontal", min: -SHIFT, max: SHIFT }, { key: "y", label: "Vertical", min: -SHIFT, max: SHIFT }];
const within = (value: number, min: number, max: number) => Number(Math.min(max, Math.max(min, value)).toFixed(3));
const percent = (value: number) => `${(value * 100).toFixed(1).replace(".", ",")} %`;
const TEXTS = screenTexts("es");

export default function MonitorsLab() {
  const [id, setId] = useState<MonitorId>("night-pixel"), [game, setGame] = useState<GameId>("queen"), [room, setRoom] = useState(0), [ratio, setRatio] = useState(16 / 9), [choice, setChoice] = useState<ScreenChoice>(NO_SCREEN), [curve, setCurve] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null), chosenMonitor: Monitor = MONITORS[id], monitor = forWindow(chosenMonitor, ratio), far = farOf(monitor), { image, rows } = GAMES[game], screen = monitor.screen[2] / monitor.screen[3];
  const [fits, setFits] = useState<Record<string, Fit>>({}), [copied, setCopied] = useState(false), which = `${id}${chosenMonitor.size ? ":fit" : ""}/${game}`, chosen = fits[which] ?? WHOLE, dragging = useRef<{ x: number; y: number; fit: Fit } | null>(null);
  useEffect(() => { queueMicrotask(() => { try { setFits(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, Fit>); } catch { /* ilegible: todo entero */ } }); }, []);
  const adjust = (change: (now: Fit) => Partial<Fit>) => { setCopied(false); setFits((all) => {
    const now = all[which] ?? WHOLE, next = { ...now, ...change(now) }, made = { ...all, [which]: { fill: next.fill === true, zoom: within(next.zoom, ...ZOOM), x: within(next.x, -SHIFT, SHIFT), y: within(next.y, -SHIFT, SHIFT) } };
    try { localStorage.setItem(KEY, JSON.stringify(made)); } catch { /* sin sitio: vale para esta visita */ }
    return made;
  }); };
  const [picture, setPicture] = useState<HTMLImageElement | null>(null);
  const zoom = chosen.fill && picture ? fillZoom(picture, screen, chosen, curve) : chosen.zoom, fit = useMemo<Fit>(() => ({ ...chosen, zoom }), [chosen, zoom]);
  useEffect(() => {
    let current = true;
    const loading = new Image();
    loading.onload = () => { if (current) setPicture(loading); };
    loading.src = image;
    return () => { current = false; };
  }, [image]);
  useEffect(() => { if (canvas.current && picture) drawTube(canvas.current, picture, screen, fit, curve); }, [picture, screen, fit, curve]);
  /** Un paso desde lo que se ve; tocar el tamaño deja de llenar solo. */
  const nudge = (key: "zoom" | "x" | "y", by: number) => adjust(() => (key === "zoom" ? { zoom: fit.zoom + by, fill: false } : { [key]: fit[key] + by }));
  // Sobre la pantalla, arrastrar mueve la imagen; con Mayúsculas, la rueda la amplía (sola, desplaza la página).
  const drag = (e: PointerEvent<HTMLCanvasElement>) => {
    const from = dragging.current, box = e.currentTarget.getBoundingClientRect();
    if (!from) return;
    adjust(() => ({ x: from.fit.x + (e.clientX - from.x) / box.width, y: from.fit.y + (e.clientY - from.y) / box.height }));
  };
  const wheel = (e: WheelEvent) => { if (e.shiftKey) nudge("zoom", -Math.sign(e.deltaY || e.deltaX) * 0.005); };
  const copy = () => { void navigator.clipboard.writeText(JSON.stringify({ monitor: id, game, room: room / 100, fit, ...choice, curve })).then(() => setCopied(true), () => undefined); };
  const mix = (near: number, far: number) => near + ((far - near) * room) / 100;
  /** Deja el monitor elegido en los ajustes del juego y lo abre. */
  const play = () => {
    if (game === "queen") prefer({ frame: id, fill: false, bare: false, ...choice });
    else { loadBassSettings(); setBassPreferences({ frame: id, fillView: false, bareView: false, ...choice }); }
    window.location.assign(GAMES[game].href);
  };
  return (
    <main className={styles.lab}>
      <header><div><p>Point & Click / Laboratorio de presentación</p><h1>Dentro del monitor.</h1></div><nav><a href="/lab">Todos los labs ↗</a><a href="/demos">Demos ↗</a></nav></header>
      <div className={styles.workspace}>
        <section>
          <div className={styles.stage} style={{ aspectRatio: ratio }} data-testid="monitors-stage">
            <div className={styles.view} data-monitor="" style={monitorStyle(monitor, { bezel: { x: mix(NEAR.x, far.x), y: mix(NEAR.y, far.y) }, room: INSIDE })}>
              <MonitorScene monitor={monitor} />
              <canvas ref={canvas} className={styles.screen} onWheel={wheel} onPointerDown={(e) => { dragging.current = { x: e.clientX, y: e.clientY, fit }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={drag} onPointerUp={() => { dragging.current = null; }} onPointerCancel={() => { dragging.current = null; }} role="img" aria-label={`${GAMES[game].name} en el monitor`} />
              <ScreenEffect choice={choice} rows={rows} />
            </div>
          </div>
          {GROUPS.map(({ theme, name }) => (
            <div key={name} className={styles.picks} role="group" aria-label={`Monitores: ${name}`}>
              <h2>{name}</h2>
              {(Object.entries(MONITORS) as [MonitorId, Monitor][]).filter(([, made]) => made.theme === theme).map(([key, { image, names }]) => (
                <button key={key} type="button" aria-pressed={key === id} onClick={() => setId(key)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img alt="" src={image} loading="lazy" /><span>{names.es}</span>
                </button>
              ))}
            </div>
          ))}
        </section>
        <aside aria-label="Controles del monitor">
          <h2>El juego</h2>
          <div className={styles.buttons} role="group" aria-label="Juego">{(Object.keys(GAMES) as GameId[]).map((key) => <button key={key} type="button" aria-pressed={key === game} onClick={() => setGame(key)}>{GAMES[key].name}</button>)}</div>
          <button type="button" className={styles.play} onClick={play}>Jugar con este monitor</button>
          <h2>Dentro de la pantalla</h2>
          {FITS.map(({ key, label, min, max }) => (
            <div key={key} className={styles.range}><label htmlFor={`monitors-fit-${key}`}>{label}<output>{percent(fit[key])}</output></label>
              <span><button type="button" aria-label={`${label}: un poco menos`} onClick={() => nudge(key, -FINE)}>−</button>
                <input id={`monitors-fit-${key}`} type="range" min={min} max={max} step={FINE} value={fit[key]} onChange={(e) => adjust(() => ({ [key]: Number(e.target.value), ...(key === "zoom" ? { fill: false } : {}) }))} />
                <button type="button" aria-label={`${label}: un poco más`} onClick={() => nudge(key, FINE)}>+</button></span></div>
          ))}
          <div className={styles.buttons}><button type="button" onClick={() => adjust(() => ({ ...WHOLE, fill: false }))}>Entero</button><button type="button" aria-pressed={chosen.fill === true} onClick={() => adjust(() => ({ fill: true }))}>Sin negro</button><button type="button" onClick={copy}>{copied ? "Copiado" : "Copiar valores"}</button></div>
          <p className={styles.note}>También puedes arrastrar la imagen, y ampliarla con Mayúsculas y la rueda. «Sin negro» la amplía lo justo para tapar bandas y esquinas, y se reajusta con la curvatura. Se guarda por monitor y juego.</p>
          <h2>La habitación</h2>
          <label className={styles.range} htmlFor="monitors-room"><span>Cuánta se ve<output>{room} %</output></span><input id="monitors-room" type="range" min={0} max={100} step={1} value={room} onChange={(e) => setRoom(Number(e.target.value))} /></label>
          <div className={styles.buttons} role="group" aria-label="Ventana">{WINDOWS.map(([name, value]) => <button key={name} type="button" aria-pressed={value === ratio} onClick={() => setRatio(value)}>{name}</button>)}</div>
          <p className={styles.note}>La ventana de quien juega puede ser más ancha: algunos ambientes tienen un dibujo ampliado, y en los demás el fondo sigue desenfocado.</p>
          <p className={styles.note}>Los juegos usan el 0 %: cuanta más habitación, más pequeño se ve el juego.</p>
          <h2>Pantalla antigua</h2>
          <div className={styles.buttons} role="group" aria-label={TEXTS.screen}>{TEXTS.screens.map(({ id: key, label }) => <button key={key} type="button" aria-pressed={key === choice.screen} onClick={() => setChoice((now) => ({ ...now, screen: key }))}>{label}</button>)}</div>
          {choice.screen !== "off" && (
            <>
              <div className={styles.buttons} role="group" aria-label={TEXTS.tint} style={{ marginTop: 12 }}>{TEXTS.tints.map(({ id: key, label }) => <button key={key} type="button" aria-pressed={key === choice.tint} onClick={() => setChoice((now) => ({ ...now, tint: key }))}>{label}</button>)}</div>
              <label className={styles.range} htmlFor="monitors-strength"><span>{TEXTS.strength}<output>{Math.round(choice.strength * 100)} %</output></span><input id="monitors-strength" type="range" min={0} max={1} step={0.05} value={choice.strength} onChange={(e) => setChoice((now) => ({ ...now, strength: Number(e.target.value) }))} /></label>
              <p className={styles.note}>Es el mismo efecto que en los juegos: «Jugar con este monitor» también se lo lleva.</p>
            </>
          )}
          <label className={styles.range} htmlFor="monitors-curve"><span>Curvatura<output>{Math.round(curve * 100)} %</output></span><input id="monitors-curve" type="range" min={0} max={1} step={0.05} value={curve} onChange={(e) => setCurve(Number(e.target.value))} /></label>
          <p className={styles.note}>La curvatura es solo de esta muestra: en los juegos, lo que se señala dejaría de estar donde se ve.</p>
        </aside>
      </div>
    </main>
  );
}
