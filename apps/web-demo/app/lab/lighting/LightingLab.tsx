"use client";

import { Component, Suspense, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Canvas } from "@react-three/fiber";
import type { NpcFacing } from "@pointclick-engine/engine-core";
import type { Telemetry } from "./LightingScene";
import { BACKGROUNDS, DEFAULT_SETTINGS, INITIAL_POSE, type LightingSettings } from "./lightingModel";
import styles from "./lighting.module.css";

const LightingScene = dynamic(() => import("./LightingScene"), { ssr: false });
const DIRECTIONS: { facing: NpcFacing; label: string; arrow: string }[] = [
  { facing: "north", label: "Norte", arrow: "↑" },
  { facing: "west", label: "Oeste", arrow: "←" },
  { facing: "south", label: "Sur", arrow: "↓" },
  { facing: "east", label: "Este", arrow: "→" },
];
const MOVEMENT_KEYS = new Set(["w", "a", "s", "d", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

class SceneErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <p className={styles.error} role="alert">No se ha podido cargar la escena. <button onClick={() => window.location.reload()}>Volver a cargar</button></p>
      : this.props.children;
  }
}

function Slider({ name, label, value, min, max, step = 0.01, suffix = "", onChange }: {
  name: string; label: string; value: number; min: number; max: number;
  step?: number; suffix?: string; onChange: (value: number) => void;
}) {
  return <label className={styles.slider} htmlFor={name}>
    <span>{label}<output>{step >= 1 ? value : value.toFixed(2)}{suffix}</output></span>
    <input id={name} type="range" min={min} max={max} step={step} value={value}
      onChange={(event) => onChange(Number(event.target.value))} />
  </label>;
}

export default function LightingLab() {
  const [background, setBackground] = useState<string>("room");
  const [loadedBackground, setLoadedBackground] = useState("");
  const [settings, setSettings] = useState({ ...DEFAULT_SETTINGS });
  const [direction, setDirection] = useState<NpcFacing>("east");
  const [directionVersion, setDirectionVersion] = useState(0);
  const [reset, setReset] = useState(0);
  const [telemetry, setTelemetry] = useState<Telemetry>({ ...INITIAL_POSE, fps: 0 });
  const keys = useRef(new Set<string>());
  const stage = useRef<HTMLDivElement>(null);
  const change = <K extends keyof LightingSettings>(key: K, value: LightingSettings[K]) =>
    setSettings((current) => ({ ...current, [key]: value }));

  return <main className={styles.lab}>
    <header className={styles.header}>
      <div><p className={styles.eyebrow}>Point & Click / Laboratorio</p><h1>Una aventura, otra luz.</h1></div>
      <Link href="/adventure">Volver a la aventura <span aria-hidden="true">↗</span></Link>
    </header>
    <div className={styles.workspace}>
      <section className={styles.preview} aria-label="Vista previa de iluminación">
        <div className={styles.sceneBar}>
          <span>{BACKGROUNDS.find((scene) => scene.id === background)?.label}</span>
          <span className={styles.mode}>{settings.original ? "Fondo original" : "Iluminación activa"}</span>
        </div>
        <div ref={stage} className={styles.stage} tabIndex={0} role="region"
          aria-label="Escena interactiva. Usa WASD o las flechas para mover a David."
          data-testid="lighting-stage" data-ready={loadedBackground === background}
          data-facing={telemetry.facing} data-x={telemetry.x.toFixed(2)} data-y={telemetry.y.toFixed(2)}
          onPointerDownCapture={() => stage.current?.focus({ preventScroll: true })}
          onKeyDown={(event) => {
            const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
            if (MOVEMENT_KEYS.has(key)) { event.preventDefault(); keys.current.add(key); }
          }}
          onKeyUp={(event) => {
            keys.current.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
          }}
          onBlur={() => keys.current.clear()}>
          <SceneErrorBoundary>
            <Canvas orthographic camera={{ position: [0, 0, 10], near: 0.1, far: 20 }}
              dpr={[1, 1.5]} gl={{ antialias: false, alpha: false }}
              fallback={<p className={styles.error}>Esta prueba necesita WebGL. Prueba con la aceleración gráfica del navegador activada.</p>}>
              <Suspense fallback={null}>
                <LightingScene background={background} settings={settings} keys={keys}
                  direction={direction} directionVersion={directionVersion} reset={reset} onTelemetry={setTelemetry} onReady={setLoadedBackground} />
              </Suspense>
            </Canvas>
          </SceneErrorBoundary>
          {loadedBackground !== background && <span className={styles.loading} role="status">Cargando escena…</span>}
        </div>
        <div className={styles.sceneFooter}>
          <p>Haz clic en el suelo para caminar, o usa <kbd>WASD</kbd> / <kbd>↑↓←→</kbd>.</p>
          <output aria-label="Fotogramas por segundo">{telemetry.fps || "—"} fps</output>
        </div>
        <div className={styles.explanation}>
          <span aria-hidden="true">✦</span>
          <p>La linterna sigue la dirección de David. La lámpara cálida queda fija a la izquierda.
            Apaga ambas para comprobar la luz ambiental.</p>
        </div>
        <p className={styles.note}>Prueba sobre los fondos actuales: oscuridad calculada, sin sombras ni profundidad.
          Estos ajustes solo afectan a este laboratorio y se reinician al recargar.</p>
      </section>
      <aside className={styles.controls} aria-label="Controles de iluminación">
        <label className={styles.scenePicker} htmlFor="background">Escena
          <select id="background" aria-label="Escena" value={background} onChange={(event) => setBackground(event.target.value)}>
            {BACKGROUNDS.map((scene) => <option key={scene.id} value={scene.id}>{scene.label}</option>)}
          </select>
        </label>
        <fieldset><legend>Ambiente</legend>
          <Slider name="ambient" label="Luz ambiental" value={settings.ambient} min={0} max={1} onChange={(v) => change("ambient", v)} />
          <label className={styles.toggle}><input type="checkbox" checked={settings.lamp} onChange={(e) => change("lamp", e.target.checked)} />Lámpara fija</label>
        </fieldset>
        <fieldset><legend>Linterna de David</legend>
          <label className={styles.toggle}><input type="checkbox" checked={settings.flashlight} onChange={(e) => change("flashlight", e.target.checked)} />Linterna encendida</label>
          <Slider name="intensity" label="Intensidad" value={settings.intensity} min={0} max={3} onChange={(v) => change("intensity", v)} />
          <Slider name="radius" label="Alcance" value={settings.radius} min={1} max={16} step={0.1} onChange={(v) => change("radius", v)} />
          <Slider name="angle" label="Apertura" value={settings.angle} min={10} max={170} step={1} suffix="°" onChange={(v) => change("angle", v)} />
          <Slider name="softness" label="Suavidad del borde" value={settings.softness} min={0} max={1} onChange={(v) => change("softness", v)} />
          <label className={styles.color}>Color de la linterna<input aria-label="Color de la linterna" type="color" value={settings.color} onChange={(e) => change("color", e.target.value)} /></label>
          <div className={styles.direction}><span>Mirar hacia</span><div>
            {DIRECTIONS.map(({ facing, label, arrow }) => <button key={facing} aria-label={`Mirar al ${label.toLowerCase()}`}
              aria-pressed={telemetry.facing === facing} onClick={() => {
                // También permite volver a orientar tras caminar con el teclado.
                setDirection(facing); setDirectionVersion((v) => v + 1);
              }}>{arrow}</button>)}
          </div></div>
        </fieldset>
        <label className={styles.toggle}><input type="checkbox" checked={settings.original} onChange={(e) => change("original", e.target.checked)} />Comparar con el original</label>
        <button className={styles.reset} onClick={() => {
          setSettings({ ...DEFAULT_SETTINGS }); setDirection("east"); setReset((v) => v + 1);
        }}>Restablecer prueba <span aria-hidden="true">↺</span></button>
      </aside>
    </div>
  </main>;
}
