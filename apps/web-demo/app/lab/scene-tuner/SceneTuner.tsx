"use client";

import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { GameSceneConfig, GameVec3, LightProfile, PlayerLight, SceneLight, SceneLighting, SceneParticleEmitter, ScenePlane } from "@pointclick-engine/engine-core";
import { type LightingQuality } from "@pointclick-engine/engine-renderer-r3f";
import { QUALITY_LIGHT_COUNT } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { ADVENTURE_CONTENT } from "../../../adventure-content";
import { evaluateCondition } from "@pointclick-engine/engine-core";
import { FLASHLIGHT_FLAG, FLASHLIGHT_PREVIEW_SCENES } from "../../../adventure-content/flashlight";
import { parseRig, rigJSON } from "../../../adventure-content/lighting-rig";
import { exportTypeScript, floorRow, heightToPixels, initialDraft, lightStates, moveInList, newLight, parseLighting, pixelsToHeight, rowToZ, type Draft } from "../../../lab-content/scene-tuner/model";
import { publishRig, readPublishedRig, removePublishedRig } from "../../lib/lightingOverrides";
import TunerScene, { INITIAL_POSE } from "./TunerScene";
import LightGizmos from "./LightGizmos";
import Scene3D from "./Scene3D";
import styles from "./scene-tuner.module.css";

const labels: Record<string, string> = { "adv-room": "Habitación", "adv-town": "Pueblo", "adv-mine": "Mina", "adv-backlog": "Backlog", "adv-engine": "Sala de máquinas", "adv-heap": "Heap" };
const keyFor = (id: string) => `pointclick.scene-tuner.v1.${id}`;
const hex = (color: string) => color.length === 4 ? `#${color.slice(1).split("").map((c) => c + c).join("")}` : color;
function saveDraft(id: string, value: Draft): string {
  try { localStorage.setItem(keyFor(id), rigJSON(id, value)); return "Borrador guardado en este navegador"; }
  catch { return "No se pudo guardar el borrador. Copia el bloque para conservarlo."; }
}
/** Importa el ajuste completo (o un bloque lighting antiguo) con las comprobaciones del editor y del motor. */
function importRig(text: string, source: GameSceneConfig): Draft {
  const rig = parseRig(text, source);
  return { ...rig, lighting: parseLighting(JSON.stringify(rig.lighting)) };
}
/** Flags que cambian lo que se ve: condiciones de luces, planos y capas de estado (sin la linterna). */
function visualFlags(source: GameSceneConfig): string[] {
  const text = JSON.stringify({ lighting: source.lighting, planes: source.planes, overlays: source.overlays });
  return [...new Set([...text.matchAll(/"flag":"([^"]+)"/g)].map((m) => m[1]))].filter((f) => f !== FLASHLIGHT_FLAG).sort();
}
const isPublished = (source: GameSceneConfig) => { try { return readPublishedRig(source) !== null; } catch { return false; } };
const defaultEmitter = (emitters: SceneParticleEmitter[]): SceneParticleEmitter => {
  let n = 1; while (emitters.some((e) => e.id === `dust-${n}`)) n++;
  return { id: `dust-${n}`, kind: "dust", position: [0, 1, 18], spread: [12, 5, 6], count: 40, color: "#ffe2b0", size: .05, speed: .2, opacity: .5 };
};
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
  // Las flechas (3D) van en la luz o en el emisor de partículas seleccionado: el último que se eligió.
  const [selectedEmitter, setSelectedEmitter] = useState(""), [focus, setFocus] = useState<"light" | "emitter">("light");
  const selectLight = (id: string) => { setSelected(id); setFocus("light"); };
  const selectEmitter = (id: string) => { setSelectedEmitter(id); setFocus("emitter"); };
  const [ready, setReady] = useState(false), [viewReady, setViewReady] = useState(false);
  const [viewFailed, setViewFailed] = useState(false);
  const [view3d, setView3d] = useState(true);
  const [guides, setGuides] = useState(true), [quality, setQuality] = useState<LightingQuality>("medium");
  const [status, setStatus] = useState("Abriendo borrador…"), [error, setError] = useState(""), [incoming, setIncoming] = useState("");
  const [torch, setTorch] = useState(() => FLASHLIGHT_PREVIEW_SCENES.includes(source.id)), [flags, setFlags] = useState<Record<string, boolean>>({});
  const [published, setPublished] = useState(false);
  const storyFlags = visualFlags(source);
  const sample = useRef(INITIAL_POSE), stage = useRef<HTMLDivElement>(null);
  const [pose, setPose] = useState(INITIAL_POSE);
  const [drawn, setDrawn] = useState<string[] | null>(null);
  const onReady = useCallback(() => setViewReady(true), []);
  const onSceneError = useCallback((message: string) => { setError(message); setViewFailed(true); }, []);
  useEffect(() => {
    const timer = setInterval(() => setPose((previous) => {
      const next = sample.current;
      return next.x === previous.x && next.z === previous.z && next.offset.every((v, i) => v === previous.offset[i]) ? previous : next;
    }), 150);
    // Las luces que el renderer pintó de verdad en el último frame (las publica TunerScene).
    const lit = setInterval(() => {
      const value = stage.current?.getAttribute("data-lights");
      if (value === null || value === undefined) return;
      setDrawn((previous) => (previous?.join(",") === value ? previous : value ? value.split(",") : []));
    }, 300);
    return () => { clearInterval(timer); clearInterval(lit); };
  }, []);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setPublished(isPublished(source));
      try {
        // Los borradores antiguos ({ lighting, depthScale }) se migran: el resto sale de la escena.
        const stored = localStorage.getItem(keyFor(source.id));
        if (stored) {
          const restored = importRig(stored, source);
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
  const story = { flags, inventory: [], placedItems: [], sceneId: source.id, visitedSceneIds: [] };
  const states = drawn ? lightStates(lights, drawn, (l) => evaluateCondition(l.when, story)) : {};
  const budget = QUALITY_LIGHT_COUNT[quality], qualityName = { low: "baja", medium: "media", high: "alta" }[quality];
  const torchSlots = drawn?.filter((id) => id === draft.playerLight.id || id.startsWith(`${draft.playerLight.id}:`)).length ?? 0;
  const stateText = (id: string) => states[id] === "budget" ? `fuera del límite (${budget} en calidad ${qualityName})` : states[id] === "story" ? "apagada por la historia" : "";
  const prioritize = (step: -1 | 1) => { if (light) changeLighting({ lights: moveInList(lights, light.id, step) }); };
  const excluded = lights.filter((l) => states[l.id] === "budget").length;
  // Luces de la escena en el código que este ajuste no tiene (borradas, o anteriores a `contentLights`).
  const missing = (source.lighting?.lights ?? []).filter((l) => !lights.some((own) => own.id === l.id));
  const add = (duplicate = false) => {
    const created = newLight(lights), next = duplicate && light ? { ...structuredClone(light), id: created.id } : created;
    changeLighting({ lights: [...lights, next] }); setSelected(next.id);
  };
  const importJson = () => { try { const imported = importRig(incoming, source); commit(imported); setSelected(imported.lighting.lights?.[0]?.id ?? ""); setStatus("Ajuste importado"); } catch (e) { setError((e as Error).message); } };
  const torchLight = draft.playerLight, surface = draft.characterSurface;
  const changeTorch = (patch: Partial<PlayerLight>) => commit({ ...draft, playerLight: { ...torchLight, ...patch } });
  const changeFill = (patch: Partial<NonNullable<PlayerLight["fill"]>>) => changeTorch({ fill: { color: "#ffb36b", intensity: .4, radius: 4, ...torchLight.fill, ...patch } });
  const changeSurface = (patch: Partial<Draft["characterSurface"]>) => commit({ ...draft, characterSurface: { ...surface, ...patch } });
  const emitters = lighting.particles ?? [];
  const updateEmitter = (id: string, patch: Partial<SceneParticleEmitter>) => changeLighting({ particles: emitters.map((e) => e.id === id ? { ...e, ...patch } : e) });
  const moveEmitter = (id: string, position: GameVec3) => updateEmitter(id, { position });
  const shadowPlanes = (draft.planes ?? []).filter((p) => p.castShadow !== undefined);
  const updatePlane = (id: string, castShadow: ScenePlane["castShadow"]) => commit({ ...draft, planes: draft.planes?.map((p) => p.id === id ? { ...p, castShadow } : p) });
  const shadowOptions = (plane: ScenePlane) => typeof plane.castShadow === "object" ? plane.castShadow : {};
  const publish = () => {
    try { publishRig(source, draft); setPublished(true); setStatus(`Ajuste aplicado a la aventura en este navegador (${labels[source.id]})`); setError(""); }
    catch (e) { setError(`No se pudo aplicar: ${(e as Error).message}`); }
  };
  const unpublish = () => {
    try { removePublishedRig(source.id); setPublished(false); setStatus("La aventura vuelve a usar el ajuste del código"); }
    catch { setError("No se pudo retirar el ajuste aplicado"); }
  };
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
    <header className={styles.header}><div><p>Point & Click / Afinador de escenas</p><h1>Coloca la luz.</h1></div><nav><a href="/editor" title="Las escenas de la aventura se colocan ahora en el editor; este afinador queda como banco de pruebas">Editor de escenas →</a><a href="/lab/lighting">Laboratorio de luz ↗</a><a href="/lab/mask-editor">Máscaras y planos ↗</a></nav></header>
    <div className={styles.workspace}>
      <section className={styles.preview}>
        <div className={styles.bar}><span>{labels[source.id]}</span><span>Arrastra los marcadores sobre sus fuentes</span></div>
        <div ref={stage} className={styles.stage} tabIndex={0} role="region" aria-label="Escena. Haz clic en el suelo o usa las flechas para mover a David."
          data-testid="tuner-stage" data-ready={ready && viewReady && !viewFailed} data-x={pose.x.toFixed(2)} data-z={pose.z.toFixed(2)}
          onPointerDownCapture={() => stage.current?.focus({ preventScroll: true })}>
          <SceneBoundary key={`${source.id}:${lighting.dark}:${lighting.emissive}`} onError={onSceneError}><TunerScene source={source} draft={draft} quality={quality} poseRef={sample} onReady={onReady} onError={onSceneError} torch={torch} flags={flags} /></SceneBoundary>
          {guides && <LightGizmos draft={draft} selected={selected} selectedEmitter={selectedEmitter} offset={pose.offset} onSelect={selectLight} onMove={moveLight} onSelectEmitter={selectEmitter} onMoveEmitter={moveEmitter} />}
          {!viewReady && !viewFailed && <span className={styles.loading}>Preparando la escena…</span>}
        </div>
        <div className={styles.caption}><label><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} />Mostrar marcadores y líneas de escala</label><label><input type="checkbox" checked={view3d} onChange={(e) => setView3d(e.target.checked)} />Vista 3D del escenario</label><span>David: {pose.x.toFixed(1)}, {pose.z.toFixed(1)}</span></div>
        <p className={styles.note}>Los marcadores muestran la posición base; las llamas oscilan alrededor. El fondo y los personajes se iluminan con el motor de la aventura. Los ajustes solo afectan a este borrador hasta que los apliques a la aventura.</p>
        <div className={styles.lightList} aria-label="Luces de la escena">{lights.map((l, i) => <button key={l.id} aria-pressed={l.id === selected} data-state={states[l.id]} onClick={() => selectLight(l.id)}>{i + 1}. {l.id}<small>{l.kind} · {l.profile ?? "steady"}</small>{stateText(l.id) && <small className={styles.excluded}>{stateText(l.id)}</small>}</button>)}</div>
        {drawn && <p className={styles.note} data-testid="tuner-budget">Se pintan {drawn.length} de {budget} luces en calidad {qualityName}{torchSlots ? ` (la linterna y su rebote ocupan ${torchSlots} plazas)` : ""}.{excluded ? ` Quedan fuera ${excluded === 1 ? "una luz" : `${excluded} luces`}: tienen prioridad las primeras de la lista.` : ""}</p>}
        {missing.length > 0 && <p className={styles.note} data-testid="tuner-missing">Luces del código que no están en este ajuste: {missing.map((l) => l.id).join(", ")}.{" "}
          <button onClick={() => { changeLighting({ lights: [...lights, ...structuredClone(missing)] }); setStatus("Luces del código recuperadas"); }}>Recuperarlas</button></p>}
        <div className={styles.buttons}><button disabled={!ready} onClick={() => add()}>Añadir luz</button><button disabled={!light} onClick={() => add(true)}>Duplicar luz</button><button disabled={!light || lights[0]?.id === selected} onClick={() => prioritize(-1)}>Subir prioridad</button><button disabled={!light || lights.at(-1)?.id === selected} onClick={() => prioritize(1)}>Bajar prioridad</button><button disabled={!light} onClick={() => { const next = lights.filter((l) => l.id !== selected); changeLighting({ lights: next }); setSelected(next[0]?.id ?? ""); }}>Eliminar luz</button></div>
        <p role="status" data-testid="tuner-status" className={styles.status}>{status}</p>{error && <p role="alert" className={styles.error}>{error}</p>}
        {view3d && <><Scene3D source={source} draft={draft} selected={selected} pose={pose} onSelect={selectLight} onMove={moveLight}
          selectedEmitter={selectedEmitter} focus={focus} onSelectEmitter={selectEmitter} onMoveEmitter={moveEmitter} />
          <p className={styles.note}>Vista 3D: arrastra para girar, rueda para acercar y botón derecho para desplazar; clic en una luz para seleccionarla y arrastra sus flechas (rojo X, verde Y, azul Z) para moverla; el cuadrado del centro la mueve en el plano de la vista. El suelo y la pared del fondo llevan el fondo proyectado; los cartones son los planos en su profundidad (naranja: proyectan sombra; translúcidos: dependen de la historia; pasa el ratón para ver su nombre). Línea cian: zona transitable; magenta: obstáculos; cajas: partículas; pirámide truncada: lo que ve la cámara del juego.</p></>}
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
          <label className={styles.check}><input type="checkbox" checked={Boolean(light.halo)} onChange={(e) => updateLight(light.id, { halo: e.target.checked ? { strength: .08, radius: .6 } : undefined })} />Halo visible de la fuente</label>
          {light.halo && <><NumberField name="light-halo-strength" label="Fuerza del halo" range value={light.halo.strength} min={0} max={1} step={.01} onChange={(strength) => updateLight(light.id, { halo: { ...light.halo!, strength } })} />
            <NumberField name="light-halo-radius" label="Radio del halo" range value={light.halo.radius} min={.05} max={4} step={.05} onChange={(radius) => updateLight(light.id, { halo: { ...light.halo!, radius } })} /></>}
          {light.when && <p className={styles.note}>Se enciende según la historia; la condición viene del contenido y no se edita aquí.</p>}
        </fieldset> : <p className={styles.note}>Añade una luz y arrástrala sobre una lámpara, una pantalla o el magma.</p>}
        {draft.depthScale && <fieldset><legend>Escala de David</legend>{(["far", "near"] as const).map((key) => <div key={key}>
          <NumberField name={`scale-row-${key}`} label={`Fila ${key === "far" ? "lejana" : "cercana"}`} value={floorRow(draft.depthScale![key].z)} min={0} max={1080} step={1} onChange={(v) => scalePoint(key, "z", rowToZ(v))} />
          <NumberField name={`scale-height-${key}`} label={`Altura ${key === "far" ? "lejana" : "cercana"} en píxeles`} value={heightToPixels(draft.depthScale![key].height)} min={20} max={1000} step={1} onChange={(v) => scalePoint(key, "height", pixelsToHeight(v))} />
        </div>)}</fieldset>}
        <fieldset><legend>Linterna</legend>
          <label className={styles.check}><input type="checkbox" checked={torch} onChange={(e) => setTorch(e.target.checked)} />Encendida en la vista previa</label>
          <label className={styles.check}><input type="checkbox" checked={torchLight.flare ?? false} onChange={(e) => changeTorch({ flare: e.target.checked })} />Destello de lente (calidad media o alta)</label>
          <label className={styles.field} htmlFor="torch-color">Color del haz<input id="torch-color" type="color" value={hex(torchLight.color)} onChange={(e) => changeTorch({ color: e.target.value })} /></label>
          <NumberField name="torch-intensity" label="Intensidad del haz" range value={torchLight.intensity} min={0} max={8} step={.05} onChange={(intensity) => changeTorch({ intensity })} />
          <NumberField name="torch-radius" label="Alcance del haz" range value={torchLight.radius} min={1} max={60} step={.5} onChange={(radius) => changeTorch({ radius })} />
          <NumberField name="torch-angle" label="Apertura del haz en grados" range value={(torchLight.angle ?? Math.PI / 4) * 180 / Math.PI} min={5} max={120} step={1} onChange={(a) => changeTorch({ angle: a * Math.PI / 180 })} />
          <NumberField name="torch-softness" label="Suavidad del haz" range value={torchLight.softness ?? .25} min={0} max={1} step={.01} onChange={(softness) => changeTorch({ softness })} />
          <NumberField name="torch-pitch" label="Inclinación hacia el suelo" range value={torchLight.pitch ?? 0} min={0} max={1.2} step={.01} onChange={(pitch) => changeTorch({ pitch })} />
          <NumberField name="torch-halo" label="Halo de la punta" range value={torchLight.halo?.strength ?? 0} min={0} max={1} step={.01} onChange={(strength) => changeTorch({ halo: { radius: .6, omnidirectional: true, ...torchLight.halo, strength } })} />
          <details><summary>Rebote sobre David</summary>
            <label className={styles.field} htmlFor="fill-color">Color del rebote<input id="fill-color" type="color" value={hex(torchLight.fill?.color ?? "#ffb36b")} onChange={(e) => changeFill({ color: e.target.value })} /></label>
            <NumberField name="fill-intensity" label="Intensidad del rebote" range value={torchLight.fill?.intensity ?? 0} min={0} max={3} step={.01} onChange={(intensity) => changeFill({ intensity })} />
            <NumberField name="fill-radius" label="Radio del rebote" range value={torchLight.fill?.radius ?? 4} min={.2} max={20} step={.1} onChange={(radius) => changeFill({ radius })} />
          </details>
        </fieldset>
        <fieldset><legend>Superficie de David</legend>
          <label className={styles.check}><input type="checkbox" checked={surface.normals} onChange={(e) => changeSurface({ normals: e.target.checked })} />Mapas de normales</label>
          <NumberField name="surface-normal" label="Fuerza del relieve" range value={surface.normalStrength} min={0} max={2} step={.01} onChange={(normalStrength) => changeSurface({ normalStrength })} />
          <NumberField name="surface-rim" label="Ribete de contraluz" range value={surface.rimLight.strength} min={0} max={2} step={.01} onChange={(strength) => changeSurface({ rimLight: { ...surface.rimLight, strength } })} />
          <NumberField name="surface-rim-width" label="Anchura del ribete" range value={surface.rimLight.width} min={.1} max={8} step={.1} onChange={(width) => changeSurface({ rimLight: { ...surface.rimLight, width } })} />
          <p className={styles.note}>La superficie y la linterna son de David: el ajuste aplicado desde una escena se usa mientras se juega en esa escena.</p>
        </fieldset>
        {shadowPlanes.length > 0 && <fieldset><legend>Sombras de planos</legend>{shadowPlanes.map((plane) => <div key={plane.id}>
          <label className={styles.check}><input type="checkbox" checked={plane.castShadow !== false} onChange={(e) => updatePlane(plane.id, e.target.checked ? { ...shadowOptions(plane) } : false)} />{plane.id}</label>
          {plane.castShadow !== false && <NumberField name={`shadow-${plane.id}`} label={`Opacidad de la sombra de ${plane.id}`} range value={shadowOptions(plane).strength ?? .85} min={0} max={1} step={.01} onChange={(strength) => updatePlane(plane.id, { ...shadowOptions(plane), strength })} />}
        </div>)}<p className={styles.note}>El motor admite como mucho 4 planos con sombra por escena.</p></fieldset>}
        <fieldset><legend>Partículas</legend>{emitters.map((e) => <details key={e.id} open={e.id === selectedEmitter || undefined} data-testid={`emitter-panel-${e.id}`}><summary onClick={() => selectEmitter(e.id)}>{e.id} · {e.kind}</summary>
          <label className={styles.field} htmlFor={`particle-kind-${e.id}`}>Tipo<select id={`particle-kind-${e.id}`} value={e.kind} onChange={(ev) => updateEmitter(e.id, { kind: ev.target.value as SceneParticleEmitter["kind"] })}><option value="dust">Polvo</option><option value="embers">Brasas</option><option value="fireflies">Luciérnagas</option></select></label>
          <label className={styles.field} htmlFor={`particle-color-${e.id}`}>Color<input id={`particle-color-${e.id}`} type="color" value={hex(e.color)} onChange={(ev) => updateEmitter(e.id, { color: ev.target.value })} /></label>
          <NumberField name={`particle-count-${e.id}`} label="Cantidad" range value={e.count} min={0} max={128} step={1} onChange={(count) => updateEmitter(e.id, { count: Math.round(count) })} />
          <NumberField name={`particle-opacity-${e.id}`} label="Opacidad" range value={e.opacity} min={0} max={1} step={.01} onChange={(opacity) => updateEmitter(e.id, { opacity })} />
          <NumberField name={`particle-size-${e.id}`} label="Tamaño" range value={e.size} min={.005} max={.5} step={.005} onChange={(size) => updateEmitter(e.id, { size })} />
          <NumberField name={`particle-speed-${e.id}`} label="Velocidad" range value={e.speed} min={0} max={3} step={.01} onChange={(speed) => updateEmitter(e.id, { speed })} />
          <div className={styles.vector}>{["X", "Y", "Z"].map((a, i) => <NumberField key={a} name={`particle-${e.id}-${a}`} label={`Centro ${a}`} value={e.position[i]} min={-100} max={100} onChange={(v) => { const position = [...e.position] as GameVec3; position[i] = v; updateEmitter(e.id, { position }); }} />)}</div>
          <div className={styles.vector}>{["Ancho", "Alto", "Fondo"].map((a, i) => <NumberField key={a} name={`particle-${e.id}-spread-${i}`} label={a} value={e.spread[i]} min={.1} max={100} onChange={(v) => { const spread = [...e.spread] as GameVec3; spread[i] = v; updateEmitter(e.id, { spread }); }} />)}</div>
          <NumberField name={`particle-lights-${e.id}`} label="Partículas que iluminan (0 a 2)" value={e.light?.count ?? 0} min={0} max={2} step={1} onChange={(count) => updateEmitter(e.id, { light: count ? { intensity: .4, radius: 2, ...e.light, count: Math.round(count) } : undefined })} />
          <button onClick={() => changeLighting({ particles: emitters.filter((x) => x.id !== e.id) })}>Eliminar emisor</button>
        </details>)}<button onClick={() => { const created = defaultEmitter(emitters); changeLighting({ particles: [...emitters, created] }); selectEmitter(created.id); }}>Añadir partículas</button></fieldset>
        {storyFlags.length > 0 && <fieldset><legend>Estado de la historia (solo vista previa)</legend>{storyFlags.map((flag) => <label key={flag} className={styles.check}>
          <input type="checkbox" checked={flags[flag] ?? false} onChange={(e) => setFlags({ ...flags, [flag]: e.target.checked })} />{flag}</label>)}</fieldset>}
        <button className={styles.reset} onClick={() => { const next = initialDraft(source); commit(next); setSelected(next.lighting.lights?.[0]?.id ?? ""); }}>Cargar iluminación de la escena</button>
      </aside>
      <section className={styles.exchange} onKeyDown={(e) => e.stopPropagation()}>
        <div><h2>Bloque para la escena</h2><p className={styles.note}>Posiciones redondeadas a dos decimales; el comentario indica el píxel correspondiente del fondo.</p><label className={styles.field}>TypeScript de iluminación<textarea aria-label="TypeScript de iluminación" readOnly value={exportTypeScript(lighting)} spellCheck={false} /></label>
          <button onClick={async () => { try { await navigator.clipboard.writeText(exportTypeScript(lighting)); setStatus("TypeScript copiado"); } catch { setError("No se pudo copiar. Selecciona el bloque de texto."); } }}>Copiar TypeScript</button>
          {draft.depthScale && <label className={styles.field}>TypeScript de escala<textarea aria-label="TypeScript de escala" readOnly value={`depthScale: ${JSON.stringify(draft.depthScale, null, 2)},`} spellCheck={false} /></label>}
        </div>
        <div><h2>Intercambiar ajuste</h2><label className={styles.field}>JSON del ajuste completo<textarea aria-label="JSON de iluminación" readOnly value={rigJSON(source.id, draft)} spellCheck={false} /></label>
          <button onClick={async () => { try { await navigator.clipboard.writeText(rigJSON(source.id, draft)); setStatus("JSON copiado"); } catch { setError("No se pudo copiar. Selecciona el bloque de texto."); } }}>Copiar JSON</button>
          <label className={styles.field}>JSON para importar<textarea aria-label="JSON para importar" value={incoming} onChange={(e) => setIncoming(e.target.value)} spellCheck={false} /></label><button onClick={importJson}>Importar ajuste JSON</button>
          <p className={styles.note}>Admite el ajuste completo o un bloque lighting antiguo. Las condiciones de la historia se conservan siempre.</p>
        </div>
        <div><h2>Aventura</h2><p className={styles.note} data-testid="tuner-published">{published ? "La aventura usa en este navegador el ajuste aplicado desde aquí." : "La aventura usa el ajuste del código."}</p>
          <button onClick={publish} disabled={!ready}>Aplicar a la aventura</button><button onClick={unpublish} disabled={!published}>Retirar ajuste aplicado</button>
          <p className={styles.note}>Solo afecta a este navegador; la partida en curso se actualiza sin perder posición ni progreso. Para llevarlo al código, copia el JSON.</p>
        </div>
      </section>
    </div>
  </main>;
}
