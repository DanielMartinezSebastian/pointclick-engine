"use client";

import { useCallback, useRef, useState } from "react";
import type { GameVec3, LightProfile, NpcFacing, SceneLight } from "@pointclick-engine/engine-core";
import { type LightingQuality } from "@pointclick-engine/engine-renderer-r3f";
import { QUALITY_LIGHT_COUNT } from "@pointclick-engine/engine-renderer-r3f/advanced";
import RelightingScene, { type Telemetry } from "./RelightingScene";
import { DEFAULTS, exportRig, initialLights, newLight, SCENES, type RigLight, type SceneId, type Settings } from "./model";
import styles from "./relighting.module.css";

function Slider({ label, value, min, max, step = 0.05, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void }) {
  return <label>{label}<output>{value.toFixed(step >= 1 ? 0 : 2)}</output>
    <input type="range" aria-label={label} value={value} min={min} max={max} step={step} onChange={(e) => onChange(+e.target.value)} /></label>;
}
export default function RelightingLab() {
  const [sceneId, setSceneId] = useState<SceneId>("mine"), [settings, setSettings] = useState({ ...DEFAULTS });
  const [lights, setLights] = useState<RigLight[]>(() => initialLights("mine")), [selected, setSelected] = useState("mine-lantern");
  const [quality, setQuality] = useState<LightingQuality>("high"), [ready, setReady] = useState(false), [reset, setReset] = useState(0);
  const [direction, setDirection] = useState({ facing: "south" as NpcFacing, revision: 0 });
  const [meter, setMeter] = useState<Telemetry | null>(null), [placing, setPlacing] = useState(false);
  const counter = useRef(0);
  const onReady = useCallback(() => setReady(true), []);
  const change = <K extends keyof Settings>(key: K, value: Settings[K]) => setSettings((s) => ({ ...s, [key]: value }));
  const active = lights.find((light) => light.id === selected);
  const patch = (change: Partial<RigLight>) => setLights((entries) => entries.map((light) => light.id === selected ? { ...light, ...change } : light));
  const place = (position: GameVec3) => { patch({ position }); setPlacing(false); };
  const nearPlayer = (side: number, depth: number) => {
    const center = meter?.center ?? meter?.position ?? [0, 0, 0];
    patch({ position: [center[0] + side, center[1] + 0.95, center[2] + depth], enabled: true });
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(exportRig(sceneId, settings, lights), null, 2)], { type: "application/json" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `lighting-${sceneId}.json`; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <main className={styles.lab}>
    <header><div><p>POINT & CLICK / LABORATORIO</p><h1>La aventura, bajo otra luz.</h1><p>Linterna, volumen, fuentes y sombras con el renderer del juego.</p></div>
      <nav><a href="/lab">Todos los labs ↗</a><a href="/lab/volume">Comparar volumen ↗</a><a href="/adventure">Volver a la aventura ↗</a></nav></header>
    <div className={styles.workspace}>
      <section className={styles.preview}>
        <div className={styles.bar}><span>{SCENES.find(([id]) => id === sceneId)?.[1]}</span><output>{meter?.fps ?? "—"} fps</output></div>
        <div className={styles.stage} tabIndex={0} role="region" aria-label="Escena de iluminación. Usa WASD para caminar."
          data-testid="relighting-stage" data-ready={ready && !!meter?.frame} data-motion={JSON.stringify(meter?.motion)}
          data-facing={meter?.facing} data-frame={meter?.frame} data-position={JSON.stringify(meter?.position)}
          data-actor={JSON.stringify(meter?.actor)} data-tip={JSON.stringify(meter?.tip)} data-fill={JSON.stringify(meter?.fill)}
          data-torch={JSON.stringify(meter?.torch)} data-lights={meter?.lights.join(",")} data-occluders={meter?.occluders ?? 0}>
          <RelightingScene sceneId={sceneId} settings={settings} lights={lights} quality={quality} direction={direction} reset={reset}
            onTelemetry={setMeter} onReady={onReady} placing={placing} onPlace={place} placementHeight={active?.position[1] ?? 1} />
        </div>
        <p>{placing ? "Haz clic o toca el suelo para colocar la luz seleccionada. Su altura se conserva." : "Haz clic en el suelo para caminar, o usa WASD y las flechas."}</p>
        <div className={styles.buttons}>{([['north', 'Norte ↑'], ['south', 'Sur ↓'], ['west', 'Oeste ←'], ['east', 'Este →']] as [NpcFacing, string][]).map(([facing, label]) =>
          <button key={facing} aria-label={`Mirar al ${facing}`} aria-pressed={meter?.facing === facing} onClick={() => setDirection((d) => ({ facing, revision: d.revision + 1 }))}>{label}</button>)}</div>
        <div className={styles.buttons}>
          <button onClick={() => { setLights((ls) => ls.map((l) => ({ ...l, enabled: false }))); setSettings((s) => ({ ...s, torch: true, ambient: 0.02 })); }}>Solo linterna</button>
          <button onClick={() => { setLights(initialLights(sceneId)); setSettings({ ...DEFAULTS }); }}>Luz combinada</button>
          <button onClick={() => setReset((v) => v + 1)}>Volver al inicio</button>
          <button onClick={download}>Exportar ajuste</button>
        </div>
        <p className={styles.note}>El rebote gira con la mano y alumbra las normales. Al mirar al fondo queda detrás del cuerpo:
          David oculta el núcleo, y el resplandor puede asomar por la silueta. Los postes y recortes conservan sus sombras.</p>
        <p className={styles.note}>Luces activas: {meter?.lights.join(" · ") || "ninguna"}. Presupuesto {quality === "high" ? 8 : quality === "medium" ? 4 : 2};
          la linterna y su rebote ocupan dos. En baja no hay sombras ni halos.</p>
        <p className={styles.note}>Los ajustes se exportan como JSON para revisarlos antes de llevarlos a la aventura. Este laboratorio no guarda partidas.</p>
        {sceneId === "mine" && <p className={styles.note}>Punto de partida: tu ajuste lighting-mine.json. «Luz combinada» recupera esos valores.</p>}
      </section>
      <aside aria-label="Ajustes de iluminación" onKeyDown={(e) => e.stopPropagation()}>
        <label>Escenario<select aria-label="Escenario" value={sceneId} onChange={(e) => {
          const id = e.target.value as SceneId, next = initialLights(id); setSceneId(id); setLights(next); setSelected(next[0]?.id ?? ""); setReady(false); setPlacing(false);
        }}>{SCENES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label>Calidad<select aria-label="Calidad" value={quality} onChange={(e) => setQuality(e.target.value as LightingQuality)}>
          <option value="high">Alta · {QUALITY_LIGHT_COUNT.high} luces</option><option value="medium">Media · {QUALITY_LIGHT_COUNT.medium} luces</option><option value="low">Baja · {QUALITY_LIGHT_COUNT.low} luces</option>
        </select></label>
        <fieldset><legend>David y ambiente</legend>
          <Slider label="Luz ambiental" value={settings.ambient} min={0} max={1} onChange={(v) => change("ambient", v)} />
          <label><input type="checkbox" checked={settings.normals} onChange={(e) => change("normals", e.target.checked)} /> Volumen por píxel</label>
          <Slider label="Relieve" value={settings.normalStrength} min={0} max={2} onChange={(v) => change("normalStrength", v)} />
          <Slider label="Ribete" value={settings.rim} min={0} max={2} onChange={(v) => change("rim", v)} />
          <label><input type="checkbox" checked={settings.shadows} onChange={(e) => change("shadows", e.target.checked)} /> Sombras de los planos</label>
          <label><input type="checkbox" checked={settings.halos} onChange={(e) => change("halos", e.target.checked)} /> Halos con oclusión</label>
        </fieldset>
        <fieldset><legend>Linterna en la mano</legend>
          <label><input type="checkbox" checked={settings.torch} onChange={(e) => change("torch", e.target.checked)} /> Linterna encendida</label>
          <Slider label="Intensidad de linterna" value={settings.torchIntensity} min={0} max={3} onChange={(v) => change("torchIntensity", v)} />
          <Slider label="Alcance de linterna" value={settings.torchRadius} min={2} max={35} step={0.5} onChange={(v) => change("torchRadius", v)} />
          <Slider label="Apertura de linterna" value={settings.torchAngle} min={10} max={150} step={1} onChange={(v) => change("torchAngle", v)} />
          <Slider label="Suavidad de linterna" value={settings.torchSoftness} min={0} max={1} onChange={(v) => change("torchSoftness", v)} />
          <Slider label="Rebote sobre David" value={settings.fill} min={0} max={1} onChange={(v) => change("fill", v)} />
          <Slider label="Altura del rebote" value={settings.fillHeight} min={-1} max={2} onChange={(v) => change("fillHeight", v)} />
          <Slider label="Distancia del rebote" value={settings.fillForward} min={0} max={2} onChange={(v) => change("fillForward", v)} />
          <label>Color de linterna<input type="color" aria-label="Color de linterna" value={settings.torchColor} onChange={(e) => change("torchColor", e.target.value)} /></label>
        </fieldset>
        <fieldset><legend>Luces del escenario</legend>
          <div className={styles.buttons}>
            <button disabled={lights.length >= 6} onClick={() => {
              do { counter.current++; } while (lights.some((l) => l.id === `rig-light-${counter.current}`));
              const light = newLight(counter.current, meter?.position ?? [0, 0, 0]); setLights((ls) => [...ls, light]); setSelected(light.id);
            }}>Añadir luz</button>
            <button disabled={!active} onClick={() => { setLights((ls) => ls.filter((l) => l.id !== selected)); setSelected(lights.find((l) => l.id !== selected)?.id ?? ""); setPlacing(false); }}>Eliminar luz</button>
          </div>
          <label>Luz seleccionada<select aria-label="Luz seleccionada" value={selected} onChange={(e) => setSelected(e.target.value)}>
            {!lights.length && <option value="">Sin luces</option>}{lights.map((light) => <option key={light.id} value={light.id}>{light.id}</option>)}</select></label>
          {active && <>
            <label><input type="checkbox" checked={active.enabled} onChange={(e) => patch({ enabled: e.target.checked })} /> Luz seleccionada encendida</label>
            <label>Tipo de luz<select aria-label="Tipo de luz" value={active.kind} onChange={(e) => {
              const kind = e.target.value as SceneLight["kind"]; patch({ kind, size: kind === "area" ? [2, 2] : undefined, direction: kind === "spot" ? [0, -0.3, 1] : undefined });
            }}><option value="point">Puntual</option><option value="spot">Foco</option><option value="area">Área</option></select></label>
            <label>Carácter<select aria-label="Carácter" value={active.profile ?? "steady"} onChange={(e) => patch({ profile: e.target.value as LightProfile })}>
              <option value="steady">Estable</option><option value="flame">Llama</option><option value="bulb">Bombilla</option><option value="led">LED</option></select></label>
            <label>Color de luz<input type="color" aria-label="Color de luz" value={active.color} onChange={(e) => patch({ color: e.target.value })} /></label>
            <Slider label="Intensidad de luz" value={active.intensity} min={0} max={3} onChange={(v) => patch({ intensity: v })} />
            <Slider label="Alcance de luz" value={active.radius} min={1} max={30} step={0.5} onChange={(v) => patch({ radius: v })} />
            {(["Lateral", "Altura", "Profundidad"] as const).map((label, index) => <Slider key={label} label={label} value={active.position[index]}
              min={index === 0 ? -18 : index === 1 ? -3 : -25} max={index === 0 ? 18 : index === 1 ? 10 : 40} step={0.1}
              onChange={(v) => { const position: GameVec3 = [...active.position]; position[index] = v; patch({ position }); }} />)}
            {active.kind === "spot" && <>
              <Slider label="Apertura de luz" value={(active.angle ?? Math.PI / 3) * 180 / Math.PI} min={10} max={150} step={1} onChange={(v) => patch({ angle: v * Math.PI / 180 })} />
              <button onClick={() => { const p = meter?.center ?? meter?.position ?? [0, 0, 0]; patch({ direction: [p[0] - active.position[0], p[1] - active.position[1], p[2] - active.position[2]] }); }}>Apuntar a David</button>
            </>}
            {active.kind === "area" && <Slider label="Tamaño del panel" value={active.size?.[0] ?? 2} min={0.2} max={8} onChange={(v) => patch({ size: [v, v] })} />}
            <Slider label="Halo de la luz" value={active.halo?.strength ?? 0} min={0} max={1} onChange={(v) => patch({ halo: { strength: v, radius: active.halo?.radius ?? 1 } })} />
            <div className={styles.buttons}><button onClick={() => nearPlayer(0, 1.55)}>Delante de David</button><button onClick={() => nearPlayer(0, -1.55)}>Detrás de David</button><button onClick={() => nearPlayer(1, -1.55)}>Asomar por un lado</button></div>
            <label><input type="checkbox" checked={placing} onChange={(e) => setPlacing(e.target.checked)} /> Colocar con clic en el suelo</label>
          </>}
        </fieldset>
        <details className={styles.extended}>
          <summary>Opciones extendidas · Partículas</summary>
          <fieldset><legend>Atmósfera en movimiento</legend>
            <label>Partículas<select aria-label="Partículas" value={settings.particles} onChange={(e) => {
              const kind = e.target.value as Settings["particles"];
              setSettings((s) => ({ ...s, particles: kind,
                particleColor: kind === "embers" ? "#ff9b50" : kind === "dust" ? "#bdc9dc" : "#d8ff8a",
                particleLight: kind === "fireflies" ? 0.35 : kind === "embers" ? 0.2 : 0,
                particleSize: kind === "dust" ? 0.07 : kind === "embers" ? 0.16 : 0.22 }));
            }}><option value="none">Sin partículas</option><option value="dust">Polvo flotante</option><option value="embers">Brasas</option><option value="fireflies">Luciérnagas</option></select></label>
            {settings.particles !== "none" && <>
              <Slider label="Cantidad de partículas" value={settings.particleCount} min={1} max={128} step={1} onChange={(v) => change("particleCount", v)} />
              <Slider label="Tamaño de partículas" value={settings.particleSize} min={0.02} max={0.5} step={0.01} onChange={(v) => change("particleSize", v)} />
              <Slider label="Velocidad de partículas" value={settings.particleSpeed} min={0} max={2} onChange={(v) => change("particleSpeed", v)} />
              <Slider label="Brillo de partículas" value={settings.particleOpacity} min={0} max={1} onChange={(v) => change("particleOpacity", v)} />
              <label>Color de partículas<input type="color" aria-label="Color de partículas" value={settings.particleColor} onChange={(e) => change("particleColor", e.target.value)} /></label>
              <Slider label="Lateral del emisor" value={settings.particleX} min={-15} max={15} step={0.1} onChange={(v) => change("particleX", v)} />
              <Slider label="Altura del emisor" value={settings.particleY} min={0} max={8} step={0.1} onChange={(v) => change("particleY", v)} />
              <Slider label="Profundidad del emisor" value={settings.particleZ} min={-15} max={15} step={0.1} onChange={(v) => change("particleZ", v)} />
              <Slider label="Extensión del emisor" value={settings.particleSpread} min={1} max={25} step={0.5} onChange={(v) => change("particleSpread", v)} />
              <Slider label="Partículas que emiten luz" value={settings.particleLightCount} min={0} max={2} step={1} onChange={(v) => change("particleLightCount", v)} />
              <Slider label="Luz emitida por partículas" value={settings.particleLight} min={0} max={2} onChange={(v) => change("particleLight", v)} />
              <Slider label="Alcance de partículas" value={settings.particleLightRadius} min={0.5} max={12} step={0.5} onChange={(v) => change("particleLightRadius", v)} />
              <p className={styles.note}>Hasta dos motas iluminan el fondo y a David. Comparten el presupuesto de luces; la linterna y las fuentes del escenario tienen prioridad. En baja se dibuja la mitad de partículas.</p>
            </>}
          </fieldset>
        </details>
      </aside>
    </div>
  </main>;
}
