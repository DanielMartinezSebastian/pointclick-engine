"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createGameRuntime, resetGameState, useSceneStore, type GameRuntime, type GameSceneConfig } from "@pointclick-engine/engine-core";
import { toRuntimeScene } from "@pointclick-engine/engine-core/advanced";
import { GameViewportView, useGameViewportController, type LightingQuality } from "@pointclick-engine/engine-renderer-r3f";
import { QUALITY_LIGHT_COUNT } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { CITY_SCENES, CITY_SEQUENCE } from "../../../demo-content/city-cinematic";
import { DEFAULT_SETTINGS, WEATHER_PRESETS, sceneKey, sceneWith, type EffectsSettings, type Precipitation, type WeatherPresetId } from "../../../lab-content/effects/model";
import { CinematicCar, nowSeconds, timeOf, type CarLightOptions, type CinematicClock } from "../../demos/city-cinematic/CinematicCar";
import styles from "./effects.module.css";

const SHOT_NAMES: Record<string, string> = { establishing: "Plano general", columns: "Pórtico", corner: "Esquina" };
const PRECIPITATION: Record<Precipitation, string> = { none: "Ninguna", rain: "Lluvia", snow: "Nieve", ash: "Ceniza" };

function Slider({ label, value, min = 0, max = 1, step = 0.01, onChange }: { label: string; value: number; min?: number; max?: number; step?: number; onChange: (v: number) => void }) {
  return <label>{label}<output aria-hidden="true">{value.toFixed(2)}</output>
    <input aria-label={label} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(e.target.valueAsNumber)} /></label>;
}
function Check({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return <label><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} />{label}</label>;
}

function Viewport({ runtime, clockRef, quality, settings, onFrame, onReady }: {
  runtime: GameRuntime; clockRef: { current: CinematicClock }; quality: LightingQuality; settings: EffectsSettings;
  onFrame: (t: number, shot: string) => void; onReady: () => void;
}) {
  const controller = useGameViewportController({ runtime, initialSceneId: CITY_SCENES[0]!.id });
  const key = sceneKey(settings);
  // Los ajustes llegan a la escena del plano que toque (el coche la repone al cambiar de plano o de clave).
  const scenes = useMemo(() => new Map(CITY_SCENES.map((s) => [s.id, sceneWith(s, settings)])), [settings]);
  const sceneFor = useCallback((id: string): GameSceneConfig => scenes.get(id)!, [scenes]);
  const lights: CarLightOptions = { headlights: settings.headlights, headlightIntensity: settings.headlightIntensity, lensGlows: settings.lensGlows, sceneHalos: settings.sceneHalos };
  return (
    <GameViewportView controller={controller} layout="container" showPlayer={false} canPickupItems={false}
      lightingQuality={quality} onBackgroundReady={onReady}
      canvasChildren={<CinematicCar clockRef={clockRef} quality={quality} onFrame={onFrame} sceneFor={sceneFor} sceneKey={key} lights={lights} />} />
  );
}

/** Laboratorio de los efectos nuevos: clima de pantalla, luz en el mundo, faros con halos y efectos de cámara. */
export default function EffectsLab() {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);
  const clock = useRef<CinematicClock>({ base: 9, since: nowSeconds(), speed: 1, playing: false });
  const [settings, setSettings] = useState<EffectsSettings>(DEFAULT_SETTINGS);
  const [preset, setPreset] = useState<WeatherPresetId | "">("clear");
  const [quality, setQuality] = useState<LightingQuality>("high");
  const [time, setTime] = useState(9), [shot, setShot] = useState("columns"), [playing, setPlaying] = useState(false), [ready, setReady] = useState(false);
  const lastUi = useRef(0);

  useEffect(() => {
    resetGameState();
    const first = CITY_SCENES[0]!;
    useSceneStore.getState().setScene(first.id, toRuntimeScene(first));
    const created = createGameRuntime({ scenes: CITY_SCENES });
    let active = true;
    queueMicrotask(() => { if (active) setRuntime(created); });
    return () => { active = false; created.dispose(); resetGameState(); };
  }, []);

  const onFrame = useCallback((t: number, s: string) => {
    const now = performance.now();
    if (now - lastUi.current < 120 && clock.current.playing) return;
    lastUi.current = now;
    setTime(t); setShot(s);
    if (!clock.current.playing) setPlaying(false);
  }, []);
  const onReady = useCallback(() => setReady(true), []);
  const move = (next: Partial<CinematicClock>) => {
    const c = clock.current;
    clock.current = { ...c, base: timeOf(c), since: nowSeconds(), ...next };
  };
  const toggle = () => {
    if (!clock.current.playing && timeOf(clock.current) >= CITY_SEQUENCE.duration) move({ base: 0, playing: true });
    else move({ playing: !clock.current.playing });
    setPlaying(clock.current.playing);
  };
  const seek = (t: number) => { move({ base: Math.max(0, Math.min(CITY_SEQUENCE.duration, t)) }); setTime(clock.current.base); };
  const change = (patch: Partial<EffectsSettings>) => { setSettings((s) => ({ ...s, ...patch })); };
  const changeWeather = (patch: Partial<EffectsSettings>) => { change(patch); setPreset(""); };
  const choosePreset = (id: WeatherPresetId) => { change(WEATHER_PRESETS[id].settings); setPreset(id); };
  const s = settings;

  return <main className={styles.lab}>
    <header className={styles.header}>
      <div><p>POINT & CLICK / LABORATORIO DE EFECTOS</p><h1>La misma calle.<br /><em>Otro tiempo.</em></h1>
        <p>Clima de pantalla, luz calculada en el mundo y faros con halos sobre las láminas de la cinemática urbana.</p></div>
      <a href="/demos/city-cinematic">Cinemática completa ↗</a>
    </header>
    <div className={styles.workspace}>
      <section className={styles.preview}>
        <div className={styles.bar}><span>{SHOT_NAMES[shot] ?? shot} · {time.toFixed(1)} s</span><span>{s.space === "world" ? "Luz en el mundo" : "Luz en la imagen"} · {quality}</span></div>
        <div className={styles.stage} data-testid="effects-stage" data-ready={ready ? "yes" : "no"} data-time={time.toFixed(2)} data-shot={shot} data-preset={preset}>
          {runtime && <Viewport runtime={runtime} clockRef={clock} quality={quality} settings={settings} onFrame={onFrame} onReady={onReady} />}
          {!ready && <span className={styles.loading}>Preparando la calle…</span>}
        </div>
        <div className={styles.timeline}>
          <button type="button" onClick={toggle} aria-label={playing ? "Pausa" : "Reproducir"}>{playing ? "❚❚" : "▶"}</button>
          <input aria-label="Tiempo" type="range" min={0} max={CITY_SEQUENCE.duration} step={1 / 24} value={time} onChange={(e) => seek(e.target.valueAsNumber)} />
          {CITY_SEQUENCE.shots.map((p) => <button key={p.id} type="button" aria-pressed={p.id === shot} onClick={() => seek(p.id === "corner" ? 18.4 : p.start + 3)}>{SHOT_NAMES[p.id]}</button>)}
        </div>
        <div className={styles.presets} aria-label="Climas de partida">
          {(Object.keys(WEATHER_PRESETS) as WeatherPresetId[]).map((id, i) => <button key={id} type="button" aria-pressed={preset === id} onClick={() => choosePreset(id)}><small>0{i + 1}</small>{WEATHER_PRESETS[id].label}</button>)}
        </div>
        <p className={styles.note}>La bruma y la lluvia son de pantalla y no reciben la luz de la escena: de noche van oscuras. Compara «Luz en la imagen» y
          «Luz en el mundo» con el coche en la esquina: en el mundo, el haz se queda en el asfalto y sigue el giro. Los halos de las lentes salen del dibujo
          de cada fotograma y los tapan la carrocería, las columnas y los árboles.</p>
      </section>
      <aside className={styles.controls} aria-label="Ajustes de los efectos" onKeyDown={(e) => e.stopPropagation()}>
        <label>Calidad<select aria-label="Calidad" value={quality} onChange={(e) => setQuality(e.target.value as LightingQuality)}>
          {(["low", "medium", "high"] as const).map((q) => <option key={q} value={q}>{{ low: "Baja", medium: "Media", high: "Alta" }[q]} · {QUALITY_LIGHT_COUNT[q]} luces</option>)}</select></label>
        <fieldset><legend>Clima</legend>
          <Slider label="Bruma" value={s.mist} onChange={(mist) => changeWeather({ mist })} />
          <Slider label="Altura de la bruma" value={s.mistHeight} onChange={(mistHeight) => changeWeather({ mistHeight })} />
          <label>Precipitación<select aria-label="Precipitación" value={s.precipitation} onChange={(e) => changeWeather({ precipitation: e.target.value as Precipitation })}>
            {(Object.keys(PRECIPITATION) as Precipitation[]).map((p) => <option key={p} value={p}>{PRECIPITATION[p]}</option>)}</select></label>
          <Slider label="Intensidad" value={s.precipIntensity} onChange={(precipIntensity) => changeWeather({ precipIntensity })} />
          <Slider label="Viento" value={s.wind} min={-1} onChange={(wind) => changeWeather({ wind })} />
          <Slider label="Haces de luz" value={s.shafts} onChange={(shafts) => changeWeather({ shafts })} />
          <Slider label="Relámpagos" value={s.lightning} onChange={(lightning) => changeWeather({ lightning })} />
          <Slider label="Velo plomizo" value={s.gloom} max={0.6} onChange={(gloom) => changeWeather({ gloom })} />
        </fieldset>
        <fieldset><legend>Luz</legend>
          <label>Espacio de la luz<select aria-label="Espacio de la luz" value={s.space} onChange={(e) => change({ space: e.target.value as EffectsSettings["space"] })}>
            <option value="world">En el mundo (3D)</option><option value="frame">En la imagen (2D)</option></select></label>
          <Slider label="Ambiente" value={s.ambient} max={1} onChange={(ambient) => change({ ambient })} />
        </fieldset>
        <fieldset><legend>Coche</legend>
          <Check label="Faros" value={s.headlights} onChange={(headlights) => change({ headlights })} />
          <Slider label="Intensidad de los faros" value={s.headlightIntensity} max={2} onChange={(headlightIntensity) => change({ headlightIntensity })} />
          <Check label="Brillo de las lentes" value={s.lensGlows} onChange={(lensGlows) => change({ lensGlows })} />
          <Check label="Halos de la escena" value={s.sceneHalos} onChange={(sceneHalos) => change({ sceneHalos })} />
        </fieldset>
        <fieldset><legend>Cámara</legend>
          <Slider label="Viñeta" value={s.vignette} onChange={(vignette) => change({ vignette })} />
          <Slider label="Grano" value={s.grain} max={0.3} onChange={(grain) => change({ grain })} />
        </fieldset>
        <button type="button" onClick={() => { setSettings(DEFAULT_SETTINGS); setPreset("clear"); }}>Restaurar</button>
      </aside>
    </div>
  </main>;
}
