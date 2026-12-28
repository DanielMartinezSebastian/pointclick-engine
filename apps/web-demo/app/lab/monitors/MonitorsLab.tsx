"use client";
// Los monitores antiguos con una captura de cada juego: cuánta habitación se ve y cómo quedaría una pantalla de tubo.
import { useEffect, useRef, useState } from "react";
import { MonitorScene } from "../../components/monitor/MonitorScene";
import { MONITORS, monitorStyle, type MonitorId } from "../../components/monitor/monitors";
import { loadBassSettings, setBassPreferences } from "../../demos/bass-ref/bassSettings";
import { prefer } from "../../demos/queen/preferences";
import { drawTube, NO_TUBE, SOFT_TUBE, STRONG_TUBE, type Tube } from "./tube";
import styles from "./monitors.module.css";

const GAMES = {
  /** `rows`: las filas del juego original, que son sus líneas de tubo. */
  queen: { name: "Amazon Queen", image: "/assets/lab/monitors/queen.webp", href: "/demos/queen", rows: 202 },
  bass: { name: "Beneath a Steel Sky", image: "/assets/lab/monitors/bass.webp", href: "/demos/bass", rows: 192 },
} as const;
type GameId = keyof typeof GAMES;
/** Lo que se ve alrededor de la pantalla, en píxeles del dibujo: con el 0 % (como en los juegos), solo la carcasa; con el 100 %, el dibujo entero. */
const NEAR = { x: 60, y: 55 }, FAR = { x: 455, y: 193 }, INSIDE: [string, string] = ["100cqw", "100cqh"];
const SLIDERS: [keyof Tube, string][] = [["curve", "Curvatura"], ["lines", "Líneas"], ["shade", "Bordes oscuros"], ["glow", "Resplandor"]];

export default function MonitorsLab() {
  const [id, setId] = useState<MonitorId>("night-pixel"), [game, setGame] = useState<GameId>("queen"), [room, setRoom] = useState(0), [tube, setTube] = useState<Tube>(NO_TUBE);
  const canvas = useRef<HTMLCanvasElement>(null), monitor = MONITORS[id], { image, rows } = GAMES[game];
  const [picture, setPicture] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    let current = true;
    const loading = new Image();
    loading.onload = () => { if (current) setPicture(loading); };
    loading.src = image;
    return () => { current = false; };
  }, [image]);
  useEffect(() => { if (canvas.current && picture) drawTube(canvas.current, picture, rows, tube); }, [picture, rows, tube]);
  const mix = (near: number, far: number) => near + ((far - near) * room) / 100;
  /** Deja el monitor elegido en los ajustes del juego y lo abre. */
  const play = () => {
    if (game === "queen") prefer({ frame: id, fill: false, bare: false });
    else { loadBassSettings(); setBassPreferences({ frame: id, fillView: false, bareView: false }); }
    window.location.assign(GAMES[game].href);
  };
  return (
    <main className={styles.lab}>
      <header><div><p>Point & Click / Laboratorio de presentación</p><h1>Dentro del monitor.</h1></div><nav><a href="/lab">Todos los labs ↗</a><a href="/demos">Demos ↗</a></nav></header>
      <div className={styles.workspace}>
        <section>
          <div className={styles.stage} data-testid="monitors-stage">
            <div className={styles.view} style={monitorStyle(monitor, { bezel: { x: mix(NEAR.x, FAR.x), y: mix(NEAR.y, FAR.y) }, room: INSIDE })}>
              <MonitorScene monitor={monitor} />
              <canvas ref={canvas} className={styles.screen} role="img" aria-label={`${GAMES[game].name} en el monitor`} />
            </div>
          </div>
          <div className={styles.picks} role="group" aria-label="Monitor">
            {(Object.keys(MONITORS) as MonitorId[]).map((key) => (
              <button key={key} type="button" aria-pressed={key === id} onClick={() => setId(key)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img alt="" src={MONITORS[key].image} /><span>{MONITORS[key].names.es}</span>
              </button>
            ))}
          </div>
        </section>
        <aside aria-label="Controles del monitor">
          <h2>El juego</h2>
          <div className={styles.buttons} role="group" aria-label="Juego">{(Object.keys(GAMES) as GameId[]).map((key) => <button key={key} type="button" aria-pressed={key === game} onClick={() => setGame(key)}>{GAMES[key].name}</button>)}</div>
          <button type="button" className={styles.play} onClick={play}>Jugar con este monitor</button>
          <h2>La habitación</h2>
          <label className={styles.range} htmlFor="monitors-room"><span>Cuánta se ve<output>{room} %</output></span><input id="monitors-room" type="range" min={0} max={100} step={5} value={room} onChange={(e) => setRoom(Number(e.target.value))} /></label>
          <p className={styles.note}>Los juegos usan el 0 %: cuanta más habitación, más pequeño se ve el juego.</p>
          <h2>Pantalla de tubo</h2>
          <div className={styles.buttons}><button type="button" onClick={() => setTube(NO_TUBE)}>Sin efecto</button><button type="button" onClick={() => setTube(SOFT_TUBE)}>Suave</button><button type="button" onClick={() => setTube(STRONG_TUBE)}>Fuerte</button></div>
          {SLIDERS.map(([key, label]) => (
            <label key={key} className={styles.range} htmlFor={`monitors-${key}`}><span>{label}<output>{Math.round(tube[key] * 100)} %</output></span>
              <input id={`monitors-${key}`} type="range" min={0} max={1} step={0.05} value={tube[key]} onChange={(e) => setTube((now) => ({ ...now, [key]: Number(e.target.value) }))} /></label>
          ))}
          <p className={styles.note}>Muestra sobre una captura: los juegos todavía no tienen este efecto.</p>
        </aside>
      </div>
    </main>
  );
}
