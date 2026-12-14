"use client";

import { Component, useRef, useState, type ReactNode } from "react";
import type { LightingQuality } from "@pointclick-engine/engine-renderer-r3f";
import type { LightProfile, NpcFacing } from "@pointclick-engine/engine-core";
import LightingScene, { type Telemetry } from "./LightingScene";
import {
  BACKGROUNDS, CLEAR_FOCUS, DEFAULT_FOCUS, DEFAULT_SETTINGS, FLASHLIGHT_KINDS, LAMP_KINDS, LIGHT_PROFILES,
  type FocusRequest, type LightingSettings,
} from "./lightingModel";
import styles from "./lighting.module.css";

const DIRECTIONS: { facing: NpcFacing; label: string; arrow: string }[] = [
  { facing: "north", label: "Norte", arrow: "↑" },
  { facing: "west", label: "Oeste", arrow: "←" },
  { facing: "south", label: "Sur", arrow: "↓" },
  { facing: "east", label: "Este", arrow: "→" },
];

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
  const [quality, setQuality] = useState<LightingQuality>("medium");
  const [focus, setFocus] = useState<FocusRequest>({ ...DEFAULT_FOCUS });
  const [direction, setDirection] = useState<NpcFacing>("east");
  const [directionVersion, setDirectionVersion] = useState(0);
  const [reset, setReset] = useState(0);
  const [telemetry, setTelemetry] = useState<Telemetry>({ x: 0, y: 0, z: 0, facing: "south", fps: 0, focus: { ...CLEAR_FOCUS }, overlays: 0 });
  const stage = useRef<HTMLDivElement>(null);
  const change = <K extends keyof LightingSettings>(key: K, value: LightingSettings[K]) =>
    setSettings((current) => ({ ...current, [key]: value }));
  const focusOn = (radii: typeof CLEAR_FOCUS) => setFocus((current) => ({ ...current, ...radii, revision: current.revision + 1 }));

  return <main className={styles.lab}>
    <header className={styles.header}>
      <div><p className={styles.eyebrow}>Point & Click / Laboratorio</p><h1>Una aventura, otra luz.</h1></div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "16px" }}>
        <a href="/lab/depth">Capas y cámara <span aria-hidden="true">↗</span></a>
        <a href="/adventure">Volver a la aventura <span aria-hidden="true">↗</span></a>
      </div>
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
          data-z={telemetry.z.toFixed(2)} data-overlays={telemetry.overlays}
          data-focus-background={telemetry.focus.background.toFixed(2)}
          data-focus-foreground={telemetry.focus.foreground.toFixed(2)}
          data-focus-sprites={telemetry.focus.sprites.toFixed(2)}
          onPointerDownCapture={() => stage.current?.focus({ preventScroll: true })}>
          <SceneErrorBoundary>
            <LightingScene background={background} settings={settings} quality={quality} focus={focus}
              direction={direction} directionVersion={directionVersion} reset={reset} onTelemetry={setTelemetry} onReady={setLoadedBackground} />
            {loadedBackground !== background && <span className={styles.loading} role="status">Cargando escena…</span>}
          </SceneErrorBoundary>
        </div>
        <div className={styles.sceneFooter}>
          <p>Haz clic en el suelo para caminar, o usa <kbd>WASD</kbd> / <kbd>↑↓←→</kbd>.</p>
          <output aria-label="Fotogramas por segundo">{telemetry.fps || "—"} fps</output>
        </div>
        <div className={styles.explanation}>
          <span aria-hidden="true">✦</span>
          <p>La linterna sigue a David con el renderer de la aventura. Prueba «Enfocar a David»
            y «Enfocar el fondo» para ver el cambio de foco animado.</p>
        </div>
        <p className={styles.note}>Geometría, personajes y recortes de la aventura. Las capas superpuestas muestran
          las variantes visuales de cada escena. Oscuridad calculada, sin sombras ni profundidad.
          Estos ajustes solo afectan a este laboratorio y se reinician al recargar.</p>
      </section>
      <aside className={styles.controls} aria-label="Controles de iluminación" onKeyDown={(event) => event.stopPropagation()}>
        <label className={styles.scenePicker} htmlFor="background">Escena
          <select id="background" aria-label="Escena" value={background} onChange={(event) => setBackground(event.target.value)}>
            {BACKGROUNDS.map((scene) => <option key={scene.id} value={scene.id}>{scene.label}</option>)}
          </select>
        </label>
        <label className={styles.scenePicker} htmlFor="quality">Calidad
          <select id="quality" aria-label="Calidad" value={quality} onChange={(event) => setQuality(event.target.value as LightingQuality)}>
            <option value="low">Baja</option><option value="medium">Media</option><option value="high">Alta</option>
          </select>
        </label>
        <fieldset><legend>Ambiente</legend>
          <Slider name="ambient" label="Luz ambiental" value={settings.ambient} min={0} max={1} onChange={(v) => change("ambient", v)} />
          <label className={styles.toggle}><input type="checkbox" checked={settings.lamp} onChange={(e) => change("lamp", e.target.checked)} />Lámpara fija</label>
          <label className={styles.scenePicker} htmlFor="lamp-kind">Tipo de lámpara
            <select id="lamp-kind" aria-label="Tipo de lámpara" value={settings.lampKind}
              onChange={(e) => change("lampKind", e.target.value as LightingSettings["lampKind"])}>
              {LAMP_KINDS.map((kind) => <option key={kind.id} value={kind.id}>{kind.label}</option>)}
            </select>
          </label>
          <label className={styles.scenePicker} htmlFor="lamp-profile">Carácter de la lámpara
            <select id="lamp-profile" aria-label="Carácter de la lámpara" value={settings.lampProfile}
              onChange={(e) => change("lampProfile", e.target.value as LightProfile)}>
              {LIGHT_PROFILES.map((profile) => <option key={profile.id} value={profile.id}>{profile.label}</option>)}
            </select>
          </label>
        </fieldset>
        <fieldset><legend>Linterna de David</legend>
          <label className={styles.toggle}><input type="checkbox" checked={settings.flashlight} onChange={(e) => change("flashlight", e.target.checked)} />Linterna encendida</label>
          <label className={styles.scenePicker} htmlFor="flashlight-kind">Tipo de linterna
            <select id="flashlight-kind" aria-label="Tipo de linterna" value={settings.flashlightKind}
              onChange={(e) => change("flashlightKind", e.target.value as LightingSettings["flashlightKind"])}>
              {FLASHLIGHT_KINDS.map((kind) => <option key={kind.id} value={kind.id}>{kind.label}</option>)}
            </select>
          </label>
          <label className={styles.scenePicker} htmlFor="flashlight-profile">Carácter de la linterna
            <select id="flashlight-profile" aria-label="Carácter de la linterna" value={settings.flashlightProfile}
              onChange={(e) => change("flashlightProfile", e.target.value as LightProfile)}>
              {LIGHT_PROFILES.map((profile) => <option key={profile.id} value={profile.id}>{profile.label}</option>)}
            </select>
          </label>
          <Slider name="intensity" label="Intensidad" value={settings.intensity} min={0} max={3} onChange={(v) => change("intensity", v)} />
          <Slider name="radius" label="Alcance" value={settings.radius} min={2} max={34} step={0.1} onChange={(v) => change("radius", v)} />
          <Slider name="angle" label="Apertura" value={settings.angle} min={10} max={170} step={1} suffix="°" onChange={(v) => change("angle", v)} />
          <Slider name="softness" label="Suavidad del borde" value={settings.softness} min={0} max={1} onChange={(v) => change("softness", v)} />
          <label className={styles.color}>Color de la linterna<input aria-label="Color de la linterna" type="color" value={settings.color} onChange={(e) => change("color", e.target.value)} /></label>
          <div className={styles.direction}><span>Dar un paso</span><div>
            {DIRECTIONS.map(({ facing, label, arrow }) => <button key={facing} aria-label={`Paso al ${label.toLowerCase()}`}
              aria-pressed={telemetry.facing === facing} onClick={() => {
                // También permite volver a orientar tras caminar con el teclado.
                setDirection(facing); setDirectionVersion((v) => v + 1);
              }}>{arrow}</button>)}
          </div></div>
        </fieldset>
        <fieldset><legend>Enfoque por capas</legend>
          <div className={styles.presets}>
            <button onClick={() => focusOn({ background: 14, foreground: 10, sprites: 0 })}>Enfocar a David</button>
            <button onClick={() => focusOn({ background: 0, foreground: 0, sprites: 10 })}>Enfocar el fondo</button>
            <button onClick={() => focusOn({ ...CLEAR_FOCUS })}>Todo nítido</button>
          </div>
          <Slider name="focus-background" label="Desenfoque del fondo" value={focus.background} min={0} max={24} step={1} suffix=" px" onChange={(v) => focusOn({ ...focus, background: v })} />
          <Slider name="focus-foreground" label="Capas superpuestas" value={focus.foreground} min={0} max={24} step={1} suffix=" px" onChange={(v) => focusOn({ ...focus, foreground: v })} />
          <Slider name="focus-sprites" label="Personajes e ítems" value={focus.sprites} min={0} max={24} step={1} suffix=" px" onChange={(v) => focusOn({ ...focus, sprites: v })} />
          <Slider name="focus-duration" label="Duración del cambio" value={focus.ms} min={0} max={2000} step={100} suffix=" ms" onChange={(ms) => setFocus((current) => ({ ...current, ms }))} />
          <label className={styles.toggle}><input type="checkbox" checked={settings.overlays} onChange={(event) => change("overlays", event.target.checked)} />Mostrar capas de la aventura</label>
        </fieldset>
        <label className={styles.toggle}><input type="checkbox" checked={settings.original} onChange={(e) => change("original", e.target.checked)} />Comparar con el original</label>
        <button className={styles.reset} onClick={() => {
          setSettings({ ...DEFAULT_SETTINGS }); setFocus({ ...DEFAULT_FOCUS }); setQuality("medium"); setDirection("south"); setReset((v) => v + 1);
        }}>Restablecer prueba <span aria-hidden="true">↺</span></button>
      </aside>
    </div>
  </main>;
}
