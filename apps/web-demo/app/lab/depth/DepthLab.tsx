"use client";

import { Component, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { type DepthLayerState, type LayeredSceneTelemetry, type LayerViewSettings } from "@pointclick-engine/engine-renderer-r3f";
import { LayeredScene } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { DEFAULT_VIEW, DEPTH_LAYERS, depthPreset, initialLayerStates } from "./depthModel";
import styles from "./depth.module.css";

class SceneBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state: { error: string | null } = { error: null };
  static getDerivedStateFromError(error: Error) { return { error: error.message }; }
  render() {
    return this.state.error ? <div className={styles.failure} role="alert">
      <p>No se ha podido abrir la escena.</p><small>{this.state.error}</small>
      <button onClick={() => window.location.reload()}>Volver a cargar</button>
    </div> : this.props.children;
  }
}

function Range({ id, label, value, min, max, step = 0.1, unit = "", onChange }: {
  id: string; label: string; value: number; min: number; max: number; step?: number;
  unit?: string; onChange: (value: number) => void;
}) {
  return <label className={styles.range} htmlFor={id}>
    <span>{label}<output>{Number(value.toFixed(2))}{unit}</output></span>
    <input id={id} type="range" min={min} max={max} step={step} value={value}
      onChange={(event) => onChange(Number(event.target.value))} />
  </label>;
}

export default function DepthLab() {
  const [view, setView] = useState({ ...DEFAULT_VIEW });
  const [states, setStates] = useState(initialLayerStates);
  const [selected, setSelected] = useState("david");
  const [ready, setReady] = useState(false);
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [frame, setFrame] = useState<LayeredSceneTelemetry>({ fps: 0, camera: [0, 0, 20], layers: [] });
  const pointer = useRef({ x: 0, y: 0 });
  const dragging = useRef(false);
  const handleReady = useCallback(() => setReady(true), []);
  const selectRef = useRef(states);
  useEffect(() => { selectRef.current = states; }, [states]);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReducedMotion(query.matches);
    apply(); query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);
  useEffect(() => {
    if (ready) return;
    const timeout = setTimeout(() => setSlow(true), 20000);
    return () => clearTimeout(timeout);
  }, [ready, attempt]);

  const change = <K extends keyof LayerViewSettings>(key: K, value: LayerViewSettings[K]) => setView((current) => ({ ...current, [key]: value }));
  function changeLayer<K extends keyof DepthLayerState>(key: K, value: DepthLayerState[K]) {
    setStates((current) => ({ ...current, [selected]: { ...current[selected], [key]: value } }));
  }
  function focusLayer(id: string) {
    setSelected(id);
    setView((current) => ({ ...current, focus: selectRef.current[id].distance }));
  }
  const selectedLayer = DEPTH_LAYERS.find((layer) => layer.id === selected)!;
  const selectedState = states[selected];
  const sortedLayers = [...DEPTH_LAYERS].sort((a, b) => states[b.id].distance - states[a.id].distance);
  const focusLabel = DEPTH_LAYERS.find((layer) => Math.abs(states[layer.id].distance - view.focus) < 0.2)?.label ?? "Distancia libre";

  return <main className={styles.lab}>
    <header className={styles.header}>
      <div><p className={styles.eyebrow}>Point & Click / Laboratorio de profundidad</p><h1>Una habitación entre planos.</h1></div>
      <nav aria-label="Laboratorios"><a href="/lab/lighting">Luz y enfoque ↗</a><a href="/adventure">Aventura ↗</a></nav>
    </header>
    <div className={styles.workspace}>
      <section className={styles.preview} aria-label="Dormitorio por capas">
        <div className={styles.stageBar}><span>Dormitorio · 7 planos independientes</span>
          <span>{view.exploded ? "Vista de las capas" : view.depth === 0 ? "Composición plana" : "Profundidad activa"}</span></div>
        <div className={styles.stage} data-testid="depth-stage" data-ready={ready}
          data-projection={view.projection} data-depth={view.depth} data-exploded={view.exploded}
          data-focus={view.focus} data-camera-x={frame.camera[0].toFixed(3)}
          data-camera-z={frame.camera[2].toFixed(3)}
          onPointerDown={() => {
            dragging.current = true;
          }}
          onPointerMove={(event) => {
            if (event.pointerType !== "mouse" && !dragging.current) return;
            const rect = event.currentTarget.getBoundingClientRect();
            pointer.current = { x: (event.clientX - rect.left) / rect.width * 2 - 1,
              y: 1 - (event.clientY - rect.top) / rect.height * 2 };
          }}
          onPointerUp={() => { dragging.current = false; }}
          onPointerCancel={() => { dragging.current = false; pointer.current = { x: 0, y: 0 }; }}
          onPointerLeave={(event) => { if (event.pointerType === "mouse") pointer.current = { x: 0, y: 0 }; }}>
          <SceneBoundary key={attempt}>
            <LayeredScene layers={DEPTH_LAYERS} states={states} view={view} pointer={pointer}
              reducedMotion={reducedMotion} onSelect={focusLayer} onReady={handleReady} onFrame={setFrame} />
            {!ready && <div className={styles.loading} role="status">{slow ? <>
              <p>La escena está tardando en cargar.</p><button onClick={() => { setSlow(false); setAttempt((n) => n + 1); }}>Reintentar</button>
            </> : "Preparando los planos…"}</div>}
          </SceneBoundary>
          <div className={styles.focusTag}><span className={styles.focusDot} />Foco: {focusLabel}</div>
          {frame.layers.map((layer) => <output hidden key={layer.id} data-testid={`projection-${layer.id}`}
            data-x={layer.x.toFixed(4)} data-y={layer.y.toFixed(4)} data-blur={layer.blur.toFixed(2)} data-distance={layer.distance.toFixed(2)}
            data-width={layer.width.toFixed(4)} data-visible={states[layer.id].visible} data-opacity={states[layer.id].opacity} />)}
        </div>
        <div className={styles.caption}><p>Mueve el ratón o arrastra con el dedo. Toca un objeto para enfocarlo.</p><output aria-label="Fotogramas por segundo">{frame.fps || "—"} fps</output></div>
        <div className={styles.presets} aria-label="Comparar conceptos">
          <button onClick={() => { pointer.current = { x: 0, y: 0 }; setView(depthPreset("flat")); }}>Vista plana</button>
          <button onClick={() => setView(depthPreset("depth"))}>Profundidad suave</button>
          <button onClick={() => setView(depthPreset("foreground"))}>Enfocar primer plano</button>
          <button disabled={reducedMotion} onClick={() => setView(depthPreset("travel"))}>Travelling</button>
          <button aria-pressed={view.exploded} onClick={() => change("exploded", !view.exploded)}>Separar las capas</button>
        </div>
        <div className={styles.railHeader}><h2>De la ventana a la cámara</h2><span>Selecciona un plano para editarlo</span></div>
        <div className={styles.rail} aria-label="Planos de lejos a cerca">
          {sortedLayers.map((layer) => <button key={layer.id} aria-label={`Enfocar ${layer.label}`}
            aria-pressed={selected === layer.id} className={!states[layer.id].visible ? styles.hiddenLayer : ""}
            style={{ "--layer-color": layer.color } as CSSProperties} onClick={() => focusLayer(layer.id)}>
            <span className={styles.layerColor} /><span>{layer.label}</span><small>{states[layer.id].distance} u</small>
          </button>)}
        </div>
        <div className={styles.finding}><span aria-hidden="true">↔</span><p>El escritorio y el perchero pasan por delante de David y se desplazan más que el exterior.
          Mueve a David hacia los lados para comprobar la oclusión, o separa las capas para ver cómo se construye la escena.</p></div>
        <p className={styles.note}>Maqueta con ilustraciones vectoriales, sin partidas guardadas. El foco es una aproximación artística por plano;
          no usa mapas de profundidad. En ortográfica se añaden desplazamientos de parallax; en perspectiva salen de las distancias reales.</p>
      </section>
      <aside className={styles.controls} aria-label="Controles de profundidad">
        <fieldset><legend>Cámara</legend>
          <label className={styles.select} htmlFor="projection">Proyección<select id="projection" aria-label="Proyección" value={view.projection}
            onChange={(event) => change("projection", event.target.value as LayerViewSettings["projection"])}>
            <option value="perspective">Perspectiva</option><option value="orthographic">Ortográfica</option></select></label>
          <label className={styles.toggle}><input type="checkbox" checked={view.pointer} onChange={(e) => change("pointer", e.target.checked)} />Seguir ratón o dedo</label>
          <label className={styles.toggle}><input type="checkbox" checked={view.travel && !reducedMotion} disabled={reducedMotion} onChange={(e) => change("travel", e.target.checked)} />Recorrido automático</label>
          {reducedMotion && <p className={styles.note}>Movimiento reducido: los recorridos automáticos están desactivados.</p>}
          <Range id="depth-strength" label="Separación de los planos" value={view.depth} min={0} max={1.5} step={0.05} onChange={(n) => change("depth", n)} />
          <Range id="camera-x" label="Desplazamiento horizontal" value={view.panX} min={-1.6} max={1.6} onChange={(n) => change("panX", n)} />
          <Range id="camera-y" label="Desplazamiento vertical" value={view.panY} min={-0.8} max={0.8} onChange={(n) => change("panY", n)} />
          <Range id="camera-dolly" label="Avance / retroceso (dolly)" value={view.dolly} min={-3} max={5} onChange={(n) => change("dolly", n)} />
          <Range id="camera-zoom" label="Zoom óptico" value={view.zoom} min={0.9} max={1.5} step={0.05} onChange={(n) => change("zoom", n)} />
          <details><summary>Giros de cámara</summary>
            <Range id="camera-yaw" label="Giro horizontal" value={view.yaw} min={-6} max={6} step={0.5} unit="°" onChange={(n) => change("yaw", n)} />
            <Range id="camera-pitch" label="Giro vertical" value={view.pitch} min={-4} max={4} step={0.5} unit="°" onChange={(n) => change("pitch", n)} />
            <Range id="camera-roll" label="Inclinación del encuadre" value={view.roll} min={-4} max={4} step={0.5} unit="°" onChange={(n) => change("roll", n)} />
          </details>
        </fieldset>
        <fieldset><legend>Foco y oclusión</legend>
          <Range id="focus-distance" label="Distancia de enfoque" value={view.focus} min={6} max={34} step={0.5} unit=" u" onChange={(n) => change("focus", n)} />
          <Range id="aperture" label="Intensidad del desenfoque" value={view.aperture} min={0} max={3} onChange={(n) => change("aperture", n)} />
          <Range id="actor-x" label="David: izquierda / derecha" value={view.actorX} min={0.1} max={0.9} step={0.01} onChange={(n) => change("actorX", n)} />
          <label className={styles.toggle}><input type="checkbox" checked={view.actorWalk && !reducedMotion} disabled={reducedMotion} onChange={(e) => change("actorWalk", e.target.checked)} />David cruza la habitación</label>
          <label className={styles.toggle}><input type="checkbox" checked={view.occlusion} onChange={(e) => change("occlusion", e.target.checked)} />Los objetos tapan a David</label>
          <label className={styles.toggle}><input type="checkbox" checked={view.outlines} onChange={(e) => change("outlines", e.target.checked)} />Ver límites de los planos</label>
        </fieldset>
        <fieldset className={styles.selected}><legend>Plano: {selectedLayer.label}</legend>
          <label className={styles.toggle}><input type="checkbox" checked={selectedState.visible} onChange={(e) => changeLayer("visible", e.target.checked)} />Mostrar {selectedLayer.label}</label>
          <Range id="layer-distance" label="Distancia del plano" value={selectedState.distance} min={6} max={34} step={0.5} unit=" u" onChange={(n) => changeLayer("distance", n)} />
          <Range id="layer-opacity" label="Opacidad" value={selectedState.opacity} min={0} max={1} step={0.05} onChange={(n) => changeLayer("opacity", n)} />
          <Range id="layer-blur" label="Desenfoque añadido" value={selectedState.blur} min={0} max={24} step={1} unit=" px" onChange={(n) => changeLayer("blur", n)} />
          <p className={styles.note}>Las distancias se expresan en unidades de la maqueta. Al acercar un plano en perspectiva, también aumenta su tamaño aparente.</p>
        </fieldset>
        <label className={styles.select} htmlFor="depth-quality">Calidad<select id="depth-quality" aria-label="Calidad" value={view.quality}
          onChange={(e) => change("quality", e.target.value as LayerViewSettings["quality"])}>
          <option value="low">Baja</option><option value="medium">Media</option><option value="high">Alta</option></select></label>
        <button className={styles.reset} onClick={() => {
          pointer.current = { x: 0, y: 0 }; setView({ ...DEFAULT_VIEW }); setStates(initialLayerStates()); setSelected("david");
        }}>Restablecer laboratorio ↺</button>
      </aside>
    </div>
  </main>;
}
