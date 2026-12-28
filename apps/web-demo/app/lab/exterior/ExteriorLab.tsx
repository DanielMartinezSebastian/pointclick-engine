"use client";
import { Component, useCallback, useEffect, useState, type ReactNode } from "react";
import type { GameSceneConfig, SceneAtmosphere, SceneLight } from "@pointclick-engine/engine-core";
import { type LightingQuality } from "@pointclick-engine/engine-renderer-r3f";
import { QUALITY_LIGHT_COUNT } from "@pointclick-engine/engine-renderer-r3f/advanced";
import { draftKey, exportJSON, exportTypeScript, groupsOf, initialDraft, LABELS, newLight, parseDraft, PRESETS, withPreset, type Draft, type Preview } from "../../../lab-content/exterior/model";
import ExteriorScene from "./ExteriorScene";
import styles from "./exterior.module.css";

class Boundary extends Component<{ children: ReactNode }, { error: string }> {
  state = { error: "" };
  static getDerivedStateFromError(error: unknown) { return { error: String(error) }; }
  render() { return this.state.error ? <p role="alert">No se pudo abrir la vista: {this.state.error}</p> : this.props.children; }
}
function Slider({ label, value, min = 0, max = 1, step = .01, onChange }: { label: string; value: number; min?: number; max?: number; step?: number; onChange: (v: number) => void }) {
  return <label>{label}<output aria-hidden="true">{value.toFixed(2)}</output><input aria-label={label} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(e.target.valueAsNumber)} /></label>;
}
const hex = (s: string) => s.length === 4 ? `#${s.slice(1).split("").map((c) => c + c).join("")}` : s;
export default function ExteriorLab({ scenes, nights }: { scenes: GameSceneConfig[]; nights: string[] }) {
  const [id, setId] = useState(scenes[0].id);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => { if (!active) return; try { const stored = localStorage.getItem("pointclick.exterior.v1.scene"); if (scenes.some((s) => s.id === stored)) setId(stored!); } catch { /* El selector sigue disponible sin almacenamiento. */ } });
    return () => { active = false; };
  }, [scenes]);
  const chooseScene = (next: string) => { setId(next); try { localStorage.setItem("pointclick.exterior.v1.scene", next); } catch { /* El borrador puede exportarse manualmente. */ } };
  return <Editor key={id} source={scenes.find((s) => s.id === id)!} scenes={scenes} nights={nights} onScene={chooseScene} />;
}
function Editor({ source, scenes, nights, onScene }: { source: GameSceneConfig; scenes: GameSceneConfig[]; nights: string[]; onScene: (id: string) => void }) {
  const groups = groupsOf(source);
  const [draft, setDraft] = useState(() => initialDraft(source)), [group, setGroup] = useState(groups[0]);
  const [preview, setPreview] = useState<Preview>({ removeWhite: false, nightImage: "" });
  const [mounted, setMounted] = useState(false), [ready, setReady] = useState(false), [quality, setQuality] = useState<LightingQuality>("medium");
  const [camera, setCamera] = useState(0), [camX, setCamX] = useState(0);
  const [selected, setSelected] = useState(""), [incoming, setIncoming] = useState(""), [error, setError] = useState("");
  const [status, setStatus] = useState("Preparando borrador…"), [preset, setPreset] = useState("");
  const onReady = useCallback(() => setReady(true), []), onCamera = useCallback((x: number) => setCamX(x), []);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      try {
        const stored = localStorage.getItem(draftKey(source.id));
        if (stored) { setDraft(parseDraft(stored, groupsOf(source), source)); setStatus("Borrador recuperado"); }
        else setStatus("Atmósfera original. Elige un grupo para ajustar su exterior.");
      } catch { setStatus("No se pudo recuperar el borrador. Puedes continuar y exportar los ajustes."); }
      setMounted(true);
    });
    return () => { active = false; };
  }, [source]);
  const commit = (next: Draft) => {
    setDraft(next); setError(""); setPreset("");
    try { localStorage.setItem(draftKey(source.id), exportJSON(next)); setStatus("Borrador guardado en este navegador"); }
    catch { setStatus("No se pudo guardar. Exporta el JSON para conservarlo."); }
  };
  const atmosphere = draft.atmosphere.find((a) => a.group === group)!;
  const change = (patch: Partial<SceneAtmosphere>) => commit({ ...draft, atmosphere: draft.atmosphere.map((a) => a.group === group ? { ...a, ...patch } : a) });
  const fog = atmosphere.fog ?? { color: "#c2d0db", density: 0, near: 0, far: 1 }, tint = atmosphere.tint ?? { color: "#ffffff", strength: 0 };
  const lights = draft.lights.filter((l) => l.groups?.includes(group)), light = lights.find((l) => l.id === selected);
  const updateLight = (patch: Partial<SceneLight>) => { if (light) commit({ ...draft, lights: draft.lights.map((l) => l.id === light.id ? { ...l, ...patch } : l) }); };
  const pickGroup = (next: string) => { setGroup(next); setSelected(""); setPreset(""); };
  const choosePreset = (key: keyof typeof PRESETS) => {
    commit(withPreset(draft, group, key)); setPreset(key);
    setPreview((p) => ({ ...p, removeWhite: true, nightImage: key === "night" && nights.length ? p.nightImage || `/lab/exterior/assets?image=${nights.at(-1)}` : p.nightImage }));
  };
  return <main className={styles.lab}>
    <header className={styles.header}><div><p>POINT & CLICK / LABORATORIO DE EXTERIORES</p><h1>La misma vista.<br /><em>Otra atmósfera.</em></h1><p>Niebla entre capas, noche y luces al otro lado de la ventana.</p></div><a href="/lab/scene-tuner">Afinador de escenas ↗</a></header>
    <div className={styles.workspace}>
      <section className={styles.preview}>
        <div className={styles.bar}><span>{LABELS[source.id] ?? source.id}</span><span>{groups.length} grupos exteriores · {quality}</span></div>
        <div className={styles.stage} data-testid="exterior-stage" data-ready={mounted && ready} data-camera-x={camX.toFixed(3)} data-preset={preset}>
          {mounted && <Boundary><ExteriorScene source={source} draft={draft} preview={preview} camera={camera} quality={quality} onReady={onReady} onCamera={onCamera} /></Boundary>}
          {!ready && <span className={styles.loading}>Preparando las capas…</span>}
        </div>
        <div className={styles.camera}><Slider label="Recorrido de cámara" value={camera} min={-1} max={1} onChange={setCamera} /><p>David recorre el seguimiento horizontal nativo: cámara y parallax se mueven juntos. Desplazamiento: {camX.toFixed(2)}.</p></div>
        <div className={styles.presets} aria-label="Atmósferas de partida">{Object.entries(PRESETS).map(([key, p], i) => <button key={key} aria-label={p.label} aria-pressed={preset === key} onClick={() => choosePreset(key as keyof typeof PRESETS)}><small>0{i + 1}</small>{p.label}</button>)}</div>
        <p className={styles.note}>Los presets ajustan solo el grupo seleccionado. El interior mantiene su atmósfera y sus luces. Las luces mixtas de la escena se conservan sin editar.</p>
        <fieldset className={styles.art}><legend>Previsualización del arte</legend>
          <label><input type="checkbox" checked={preview.removeWhite} onChange={(e) => setPreview({ ...preview, removeWhite: e.target.checked })} />Retirar emisiva blanca provisional</label>
          <p>La máscara blanca actual conserva todo el brillo e impide oscurecer. Los presets la retiran solo en esta vista; al retirarla, el exterior recibe el ambiente nativo. Este cambio no se exporta ni modifica la aventura.</p>
          <label>Cielo nocturno<select aria-label="Cielo nocturno" value={preview.nightImage} onChange={(e) => setPreview({ ...preview, nightImage: e.target.value })}><option value="">Original de la escena / oscurecimiento automático</option>{nights.map((n) => <option key={n} value={`/lab/exterior/assets?image=${n}`}>{n} · Q-039, previsualización sin aprobar</option>)}</select></label>
          <p>Las variantes sin aprobar se sirven desde el lab. Su elección es temporal y no se incluye en el bloque de atmósfera.</p>
        </fieldset>
        <p role="status" data-testid="exterior-status">{status}</p>{error && <p role="alert" className={styles.error}>{error}</p>}
        <details className={styles.exchange}><summary>Exportar, importar y recuperar</summary>
          <p>El JSON intercambia solo el exterior. El TypeScript incluye las luces y atmósferas interiores originales para pegar ambos bloques en scenes.ts. La importación admite JSON.</p>
          <label>JSON de exterior<textarea aria-label="JSON de exterior" readOnly value={exportJSON(draft)} rows={12} /></label>
          <label>TypeScript de exterior<textarea aria-label="TypeScript de exterior" readOnly value={exportTypeScript(draft, source)} rows={10} /></label>
          <label>JSON para importar<textarea aria-label="JSON para importar" value={incoming} onChange={(e) => setIncoming(e.target.value)} rows={7} /></label>
          <button onClick={() => { try { commit(parseDraft(incoming, groups, source)); setSelected(""); } catch (e) { setError((e as Error).message); } }}>Importar exterior JSON</button>
          <button onClick={() => { commit(initialDraft(source)); setPreview({ removeWhite: false, nightImage: "" }); setSelected(""); }}>Restaurar escena original</button>
        </details>
      </section>
      <aside className={styles.controls} aria-label="Ajustes del exterior" onKeyDown={(e) => e.stopPropagation()}>
        <label>Escena<select aria-label="Escena" value={source.id} onChange={(e) => onScene(e.target.value)}>{scenes.map((s) => <option key={s.id} value={s.id}>{LABELS[s.id] ?? s.id}</option>)}</select></label>
        <label>Grupo exterior<select aria-label="Grupo exterior" value={group} onChange={(e) => pickGroup(e.target.value)}>{groups.map((g) => <option key={g}>{g}</option>)}</select></label>
        <label>Calidad<select aria-label="Calidad" value={quality} onChange={(e) => setQuality(e.target.value as LightingQuality)}><option value="low">Baja · {QUALITY_LIGHT_COUNT.low} luces</option><option value="medium">Media · {QUALITY_LIGHT_COUNT.medium} luces</option><option value="high">Alta · {QUALITY_LIGHT_COUNT.high} luces</option></select></label>
        <fieldset><legend>Niebla entre capas</legend>
          <label>Color de niebla<input aria-label="Color de niebla" type="color" value={hex(fog.color)} onChange={(e) => change({ fog: { ...fog, color: e.target.value } })} /></label>
          <Slider label="Densidad de niebla" value={fog.density} onChange={(density) => change({ fog: { ...fog, density } })} />
          <Slider label="Niebla cerca" value={fog.near ?? 0} max={2} onChange={(near) => change({ fog: { ...fog, near, far: Math.max(fog.far ?? 1, near + .01) } })} />
          <Slider label="Niebla lejos" value={fog.far ?? 1} min={.01} max={3} onChange={(far) => change({ fog: { ...fog, far, near: Math.min(fog.near ?? 0, far - .01) } })} />
        </fieldset>
        <fieldset><legend>Color y noche</legend>
          <label>Color de tinte<input aria-label="Color de tinte" type="color" value={hex(tint.color)} onChange={(e) => change({ tint: { ...tint, color: e.target.value } })} /></label>
          <Slider label="Fuerza del tinte" value={tint.strength} onChange={(strength) => change({ tint: { ...tint, strength } })} />
          <Slider label="Exposición" value={atmosphere.exposure ?? 1} min={.05} max={3} onChange={(exposure) => change({ exposure })} />
          <Slider label="Saturación" value={atmosphere.saturation ?? 1} max={2} onChange={(saturation) => change({ saturation })} />
          <Slider label="Noche" value={atmosphere.night ?? 0} onChange={(night) => change({ night })} />
        </fieldset>
        <fieldset><legend>Luces de fuera</legend>
          <p>Las luces comparten el límite de calidad con las del interior. Usa calidad alta para comparar varias fuentes.</p>
          <label>Luz seleccionada<select aria-label="Luz seleccionada" value={light?.id ?? ""} onChange={(e) => setSelected(e.target.value)}><option value="">Seleccionar…</option>{lights.map((l) => <option key={l.id}>{l.id}</option>)}</select></label>
          <button onClick={() => { const l = newLight(source, draft, group); commit({ ...draft, lights: [...draft.lights, l] }); setSelected(l.id); }}>Añadir luz exterior</button>
          {light && <>
            <label>Color de luz<input aria-label="Color de luz" type="color" value={hex(light.color)} onChange={(e) => updateLight({ color: e.target.value })} /></label>
            <label>Perfil de luz<select aria-label="Perfil de luz" value={light.profile ?? "steady"} onChange={(e) => updateLight({ profile: e.target.value as SceneLight["profile"] })}>{["steady", "bulb", "flame", "led"].map((p) => <option key={p}>{p}</option>)}</select></label>
            <Slider label="Intensidad de luz" value={light.intensity} max={4} onChange={(intensity) => updateLight({ intensity })} />
            <Slider label="Radio de luz" value={light.radius} min={.1} max={60} step={.1} onChange={(radius) => updateLight({ radius })} />
            {(["X", "Y", "Z"] as const).map((axis, i) => <Slider key={axis} label={`Luz ${axis}`} value={light.position[i]} min={-40} max={40} step={.1} onChange={(v) => { const position = [...light.position] as [number, number, number]; position[i] = v; updateLight({ position }); }} />)}
            <button onClick={() => { commit({ ...draft, lights: draft.lights.filter((l) => l.id !== light.id) }); setSelected(""); }}>Eliminar luz exterior</button>
          </>}
        </fieldset>
      </aside>
    </div>
  </main>;
}
