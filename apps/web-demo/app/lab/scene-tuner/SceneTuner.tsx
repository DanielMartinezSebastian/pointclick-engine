"use client";

import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { GameSceneConfig, GameVec3, LightProfile, SceneLight, SceneLighting } from "@pointclick-engine/engine-core";
import type { LightingQuality } from "@pointclick-engine/engine-renderer-r3f";
import { ADVENTURE_CONTENT } from "../../../adventure-content";
import { exportJSON, exportTypeScript, floorRow, heightToPixels, initialDraft, newLight, parseLighting, pixelsToHeight, rowToZ, type Draft } from "../../../lab-content/scene-tuner/model";
import TunerScene, { INITIAL_POSE } from "./TunerScene";
import LightGizmos from "./LightGizmos";
import styles from "./scene-tuner.module.css";

const labels: Record<string, string> = { "adv-room": "Habitación", "adv-town": "Pueblo", "adv-backlog": "Backlog", "adv-engine": "Sala de máquinas", "adv-heap": "Heap" };
const keyFor = (id: string) => `pointclick.scene-tuner.v1.${id}`;
const hex = (color: string) => color.length === 4 ? `#${color.slice(1).split("").map((c) => c + c).join("")}` : color;
function saveDraft(id: string, value: Draft): string {
  try { localStorage.setItem(keyFor(id), JSON.stringify(value)); return "Borrador guardado en este navegador"; }
  catch { return "No se pudo guardar el borrador. Copia el bloque para conservarlo."; }
}
class SceneBoundary extends Component<{ children: ReactNode; onError: (message: string) => void }, { message: string }> {
  state = { message: "" };
  static getDerivedStateFromError(error: unknown) { return { message: String(error) }; }
  componentDidCatch(error: Error) { this.props.onError(error.message); }
  render() { return this.state.message ? <div className={styles.error}>No se ha podido abrir la escena: {this.state.message}<button onClick={() => window.location.reload()}>Volver a cargar</button></div> : this.props.children; }
}
function NumberField({ name, label, value, min, max, step = .1, range = false, onChange }: {
  name: string; label: string; value: number; min: number; max: number; step?: number; range?: boolean; onChange: (value: number) => void;
}) {
  return <label className={styles.field} htmlFor={name}><span>{label}{range && <output aria-hidden="true">{Number(value.toFixed(3))}</output>}</span>
    <input id={name} aria-label={label} type={range ? "range" : "number"} value={Number(value.toFixed(4))} min={min} max={max} step={step}
      onChange={(e) => { const n = e.target.valueAsNumber; if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n))); }} /></label>;
}
export default function SceneTuner({ layers }: { layers: string[] }) {
  const [id, setId] = useState("adv-room");
  const source = ADVENTURE_CONTENT.scenes.find((s) => s.id === id)!;
  return <Editor key={id} source={source} layers={layers} onScene={setId} />;
}
function Editor({ source, layers, onScene }: { source: GameSceneConfig; layers: string[]; onScene: (id: string) => void }) {
  const [draft, setDraft] = useState(() => initialDraft(source));
  const [selected, setSelected] = useState(draft.lighting.lights?.[0]?.id ?? "");
  const [ready, setReady] = useState(false), [viewReady, setViewReady] = useState(false);
  const [viewFailed, setViewFailed] = useState(false);
  const [guides, setGuides] = useState(true), [quality, setQuality] = useState<LightingQuality>("medium");
  const [status, setStatus] = useState("Abriendo borrador…"), [error, setError] = useState(""), [incoming, setIncoming] = useState("");
  const sample = useRef(INITIAL_POSE), stage = useRef<HTMLDivElement>(null);
  const [pose, setPose] = useState(INITIAL_POSE);
  const onReady = useCallback(() => setViewReady(true), []);
  const onSceneError = useCallback((message: string) => { setError(message); setViewFailed(true); }, []);
  useEffect(() => {
    const timer = setInterval(() => setPose((previous) => {
      const next = sample.current;
      return next.x === previous.x && next.z === previous.z && next.offset.every((v, i) => v === previous.offset[i]) ? previous : next;
    }), 150);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const stored = localStorage.getItem(keyFor(source.id));
        if (stored) {
          const parsed = JSON.parse(stored) as Draft;
          const restored = { ...initialDraft(source), lighting: parseLighting(JSON.stringify(parsed.lighting)) };
          if (parsed.depthScale) {
            const s = parsed.depthScale;
            if (![s.far?.z, s.far?.height, s.near?.z, s.near?.height].every(Number.isFinite) || s.near.z <= s.far.z || s.far.height <= 0 || s.near.height <= 0) throw new Error("Escala inválida");
            restored.depthScale = s;
          }
          setDraft(restored); setSelected(restored.lighting.lights?.[0]?.id ?? ""); setStatus("Borrador recuperado");
        } else setStatus("Ajusta el ambiente y añade una luz sobre su fuente pintada.");
      } catch { setStatus("No se pudo recuperar el borrador. Puedes continuar y exportar los datos."); }
      setReady(true);
    });
    return () => { active = false; };
  }, [source]);
  const commit = (next: Draft) => {
    if (next.lighting.dark !== draft.lighting.dark || next.lighting.emissive !== draft.lighting.emissive) { setViewReady(false); setViewFailed(false); }
    setDraft(next); setStatus(saveDraft(source.id, next)); setError("");
  };
  const lighting = draft.lighting, lights = lighting.lights ?? [], light = lights.find((l) => l.id === selected);
  const changeLighting = (patch: Partial<SceneLighting>) => commit({ ...draft, lighting: { ...lighting, ...patch } });
  const updateLight = (id: string, patch: Partial<SceneLight>) => changeLighting({ lights: lights.map((l) => l.id === id ? { ...l, ...patch } : l) });
  const moveLight = (id: string, position: GameVec3) => updateLight(id, { position });
  const add = (duplicate = false) => {
    const created = newLight(lights), next = duplicate && light ? { ...structuredClone(light), id: created.id } : created;
    changeLighting({ lights: [...lights, next] }); setSelected(next.id);
  };
  const importJson = () => { try { const imported = parseLighting(incoming); commit({ ...draft, lighting: imported }); setSelected(imported.lights?.[0]?.id ?? ""); } catch (e) { setError((e as Error).message); } };
  const profileParam = (key: "strength" | "speed" | "jitter" | "seed", value: number) => { if (light) updateLight(light.id, { profileParams: { ...light.profileParams, [key]: value } }); };
  const axis = (key: "position" | "direction", index: number, value: number) => {
    if (!light) return; const values = [...(light[key] ?? [0, -1, 0])] as GameVec3; values[index] = value;
    if (key === "direction" && !values.some((v) => v !== 0)) { setError("La dirección no puede ser cero"); return; }
    updateLight(light.id, { [key]: values });
  };
  const scalePoint = (key: "far" | "near", field: "z" | "height", value: number) => {
    if (!draft.depthScale) return;
    const next = { ...draft.depthScale, [key]: { ...draft.depthScale[key], [field]: value } };
    if (next.near.z <= next.far.z) { setError("La fila lejana debe estar por encima de la cercana"); return; }
    commit({ ...draft, depthScale: next });
  };
  return <main className={styles.lab}>
    <header className={styles.header}><div><p>Point & Click / Afinador de escenas</p><h1>Coloca la luz.</h1></div><nav><a href="/lab/lighting">Laboratorio de luz ↗</a><a href="/lab/mask-editor">Máscaras y planos ↗</a></nav></header>
    <div className={styles.workspace}>
      <section className={styles.preview}>
        <div className={styles.bar}><span>{labels[source.id]}</span><span>Arrastra los marcadores sobre sus fuentes</span></div>
        <div ref={stage} className={styles.stage} tabIndex={0} role="region" aria-label="Escena. Haz clic en el suelo o usa las flechas para mover a David."
          data-testid="tuner-stage" data-ready={ready && viewReady && !viewFailed} data-x={pose.x.toFixed(2)} data-z={pose.z.toFixed(2)}
          onPointerDownCapture={() => stage.current?.focus({ preventScroll: true })}>
          <SceneBoundary key={`${source.id}:${lighting.dark}:${lighting.emissive}`} onError={onSceneError}><TunerScene source={source} draft={draft} quality={quality} poseRef={sample} onReady={onReady} onError={onSceneError} /></SceneBoundary>
          {guides && <LightGizmos draft={draft} selected={selected} offset={pose.offset} onSelect={setSelected} onMove={moveLight} />}
          {!viewReady && !viewFailed && <span className={styles.loading}>Preparando la escena…</span>}
        </div>
        <div className={styles.caption}><label><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} />Mostrar marcadores y líneas de escala</label><span>David: {pose.x.toFixed(1)}, {pose.z.toFixed(1)}</span></div>
        <p className={styles.note}>Los marcadores muestran la posición base; las llamas oscilan alrededor. El fondo y los personajes se iluminan con el motor de la aventura. Los ajustes solo afectan a este borrador.</p>
        <div className={styles.lightList} aria-label="Luces de la escena">{lights.map((l) => <button key={l.id} aria-pressed={l.id === selected} onClick={() => setSelected(l.id)}>{l.id}<small>{l.kind} · {l.profile ?? "steady"}</small></button>)}</div>
        <div className={styles.buttons}><button disabled={!ready} onClick={() => add()}>Añadir luz</button><button disabled={!light} onClick={() => add(true)}>Duplicar luz</button><button disabled={!light} onClick={() => { const next = lights.filter((l) => l.id !== selected); changeLighting({ lights: next }); setSelected(next[0]?.id ?? ""); }}>Eliminar luz</button></div>
        <p role="status" data-testid="tuner-status" className={styles.status}>{status}</p>{error && <p role="alert" className={styles.error}>{error}</p>}
      </section>
      <aside className={styles.controls} aria-label="Ajustes de la escena" onKeyDown={(e) => e.stopPropagation()}>
        <label className={styles.field} htmlFor="tuner-scene">Escena<select id="tuner-scene" aria-label="Escena" value={source.id} onChange={(e) => onScene(e.target.value)}>{ADVENTURE_CONTENT.scenes.map((s) => <option key={s.id} value={s.id}>{labels[s.id]}</option>)}</select></label>
        <label className={styles.field} htmlFor="tuner-quality">Calidad<select id="tuner-quality" aria-label="Calidad" value={quality} onChange={(e) => setQuality(e.target.value as LightingQuality)}><option value="low">Baja</option><option value="medium">Media</option><option value="high">Alta</option></select></label>
        <fieldset><legend>Ambiente</legend>
          <label className={styles.field} htmlFor="ambient-color">Color ambiental<input id="ambient-color" type="color" value={hex(lighting.ambient.color)} onChange={(e) => changeLighting({ ambient: { ...lighting.ambient, color: e.target.value } })} /></label>
          <NumberField name="ambient-intensity" label="Intensidad ambiental" range value={lighting.ambient.intensity} min={0} max={1} step={.01} onChange={(intensity) => changeLighting({ ambient: { ...lighting.ambient, intensity } })} />
          {layers.length > 0 && (["dark", "emissive"] as const).map((key) => <label key={key} className={styles.field} htmlFor={`layer-${key}`}>{key === "dark" ? "Capa oscura" : "Capa emisiva"}<select id={`layer-${key}`} value={lighting[key] ?? ""} onChange={(e) => changeLighting({ [key]: e.target.value || undefined })}><option value="">Ninguna</option>{layers.map((l) => <option key={l} value={l}>{l.split("/").at(-1)}</option>)}</select></label>)}
        </fieldset>
        {light ? <fieldset><legend>Luz seleccionada</legend>
          <label className={styles.field} htmlFor="light-name">Nombre de la luz<input id="light-name" value={light.id} onChange={(e) => { const id = e.target.value; if (!id.trim() || lights.some((l) => l.id === id && l.id !== light.id)) { setError("El nombre debe ser único y no estar vacío"); return; } updateLight(light.id, { id }); setSelected(id); }} /></label>
          <label className={styles.field} htmlFor="light-kind">Tipo<select id="light-kind" aria-label="Tipo de luz" value={light.kind} onChange={(e) => { const kind = e.target.value as SceneLight["kind"]; updateLight(light.id, { kind, ...(kind === "area" ? { size: light.size ?? [3, 2] } : {}), ...(kind === "spot" ? { direction: light.direction ?? [0, -1, 0], angle: light.angle ?? Math.PI / 3 } : {}) }); }}><option value="point">Puntual</option><option value="spot">Foco</option><option value="area">Área</option></select></label>
          <label className={styles.field} htmlFor="light-profile">Perfil<select id="light-profile" aria-label="Perfil de luz" value={light.profile ?? "steady"} onChange={(e) => updateLight(light.id, { profile: e.target.value as LightProfile })}><option value="steady">Estable</option><option value="bulb">Bombilla</option><option value="flame">Llama</option><option value="led">LED</option></select></label>
          <label className={styles.field} htmlFor="light-color">Color de la luz<input id="light-color" type="color" value={hex(light.color)} onChange={(e) => updateLight(light.id, { color: e.target.value })} /></label>
          <NumberField name="light-intensity" label="Intensidad de la luz" range value={light.intensity} min={0} max={5} step={.05} onChange={(intensity) => updateLight(light.id, { intensity })} />
          <NumberField name="light-radius" label="Radio" range value={light.radius} min={.1} max={40} onChange={(radius) => updateLight(light.id, { radius })} />
          <div className={styles.vector}>{["X", "Y", "Z"].map((a, i) => <NumberField key={a} name={`position-${a}`} label={`Posición ${a}`} value={light.position[i]} min={-100} max={100} onChange={(v) => axis("position", i, v)} />)}</div>
          <NumberField name="light-softness" label="Suavidad" range value={light.softness ?? (light.kind === "area" ? 1 : .25)} min={0} max={1} step={.01} onChange={(softness) => updateLight(light.id, { softness })} />
          {light.kind === "spot" && <><NumberField name="light-angle" label="Apertura en grados" range value={(light.angle ?? Math.PI / 3) * 180 / Math.PI} min={1} max={180} step={1} onChange={(a) => updateLight(light.id, { angle: a * Math.PI / 180 })} />
            <div className={styles.vector}>{["X", "Y", "Z"].map((a, i) => <NumberField key={a} name={`direction-${a}`} label={`Dirección ${a}`} value={light.direction?.[i] ?? (i === 1 ? -1 : 0)} min={-1} max={1} onChange={(v) => axis("direction", i, v)} />)}</div></>}
          {light.kind === "area" && <div className={styles.vector}>{["Ancho", "Alto"].map((a, i) => <NumberField key={a} name={`size-${i}`} label={`${a} del área`} value={light.size?.[i] ?? 2} min={.1} max={30} onChange={(v) => { const size: [number, number] = [...(light.size ?? [3, 2])]; size[i] = v; updateLight(light.id, { size }); }} />)}</div>}
          <details><summary>Variación del perfil</summary>
            <NumberField name="profile-strength" label="Variación" range value={light.profileParams?.strength ?? .3} min={0} max={1} step={.01} onChange={(v) => profileParam("strength", v)} />
            <NumberField name="profile-speed" label="Velocidad del perfil" range value={light.profileParams?.speed ?? 1} min={.1} max={5} onChange={(v) => profileParam("speed", v)} />
            <NumberField name="profile-jitter" label="Temblor" range value={light.profileParams?.jitter ?? .05} min={0} max={1} step={.01} onChange={(v) => profileParam("jitter", v)} />
            <NumberField name="profile-seed" label="Semilla" value={light.profileParams?.seed ?? 0} min={0} max={100000} step={1} onChange={(v) => profileParam("seed", v)} />
          </details>
        </fieldset> : <p className={styles.note}>Añade una luz y arrástrala sobre una lámpara, una pantalla o el magma.</p>}
        {draft.depthScale && <fieldset><legend>Escala de David</legend>{(["far", "near"] as const).map((key) => <div key={key}>
          <NumberField name={`scale-row-${key}`} label={`Fila ${key === "far" ? "lejana" : "cercana"}`} value={floorRow(draft.depthScale![key].z)} min={0} max={1080} step={1} onChange={(v) => scalePoint(key, "z", rowToZ(v))} />
          <NumberField name={`scale-height-${key}`} label={`Altura ${key === "far" ? "lejana" : "cercana"} en píxeles`} value={heightToPixels(draft.depthScale![key].height)} min={20} max={1000} step={1} onChange={(v) => scalePoint(key, "height", pixelsToHeight(v))} />
        </div>)}</fieldset>}
        <button className={styles.reset} onClick={() => { const next = initialDraft(source); commit(next); setSelected(next.lighting.lights?.[0]?.id ?? ""); }}>Cargar iluminación de la escena</button>
      </aside>
      <section className={styles.exchange} onKeyDown={(e) => e.stopPropagation()}>
        <div><h2>Bloque para la escena</h2><p className={styles.note}>Posiciones redondeadas a dos decimales; el comentario indica el píxel correspondiente del fondo.</p><label className={styles.field}>TypeScript de iluminación<textarea aria-label="TypeScript de iluminación" readOnly value={exportTypeScript(lighting)} spellCheck={false} /></label>
          <button onClick={async () => { try { await navigator.clipboard.writeText(exportTypeScript(lighting)); setStatus("TypeScript copiado"); } catch { setError("No se pudo copiar. Selecciona el bloque de texto."); } }}>Copiar TypeScript</button>
          {draft.depthScale && <label className={styles.field}>TypeScript de escala<textarea aria-label="TypeScript de escala" readOnly value={`depthScale: ${JSON.stringify(draft.depthScale, null, 2)},`} spellCheck={false} /></label>}
        </div>
        <div><h2>Intercambiar iluminación</h2><label className={styles.field}>JSON de iluminación<textarea aria-label="JSON de iluminación" readOnly value={exportJSON(lighting)} spellCheck={false} /></label>
          <label className={styles.field}>JSON para importar<textarea value={incoming} onChange={(e) => setIncoming(e.target.value)} spellCheck={false} /></label><button onClick={importJson}>Importar iluminación JSON</button>
        </div>
      </section>
    </div>
  </main>;
}
