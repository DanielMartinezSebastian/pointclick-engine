"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useSceneStore, type GameVec3 } from "@pointclick-engine/engine-core";
import { characterHeightAt } from "@pointclick-engine/engine-core/advanced";
import { UNIT } from "../../../adventure-content/layout";
import { INITIAL_SETTINGS, type ForegroundSettings } from "../../../lab-content/foreground/mine";
import ForegroundScene from "./ForegroundScene";
import { maskEditorHref, REVIEW_SCENES, reviewScene, type ReviewScene } from "../../../lab-content/foreground/gallery";
import { LAYER_PRESETS } from "../../../lab-content/foreground/presets";
import styles from "../lighting/lighting.module.css";
import foregroundStyles from "./foreground.module.css";

export default function ForegroundLab({ initialSceneId = "mine" }: { initialSceneId?: string }) {
  const [id, setId] = useState(initialSceneId);
  const entry = reviewScene(id);
  const select = (next: string) => {
    const selected = reviewScene(next);
    const url = new URL(window.location.href); url.searchParams.set("scene", selected.id);
    window.history.replaceState(null, "", url);
    setId(selected.id);
  };
  return <Workspace key={entry.id} entry={entry} onScene={select} />;
}

function Workspace({ entry, onScene }: { entry: ReviewScene; onScene: (id: string) => void }) {
  const [settings, setSettings] = useState<ForegroundSettings>({ ...INITIAL_SETTINGS });
  const [backgroundOnly, setBackgroundOnly] = useState(false);
  const [teleport, setTeleport] = useState<{ position: GameVec3; revision: number } | null>(null);
  const [ready, setReady] = useState(false), [error, setError] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const onReady = useCallback(() => setReady(true), []);
  const imageOnly = backgroundOnly || (!entry.prepared && !entry.source);
  const isMine = entry.prepared === "mine";
  const hasRocks = isMine || entry.prepared === "heap";
  const preset = entry.prepared ? LAYER_PRESETS[entry.prepared] : undefined;
  const planes = preset?.planes(settings) ?? [];
  const index = REVIEW_SCENES.indexOf(entry);
  const spots = preset?.spots ?? [{ id: "center", label: "Volver al inicio", position: entry.source?.playerSpawn ?? [0, 0, 0] as GameVec3 }];
  const change = <K extends keyof ForegroundSettings>(key: K, value: ForegroundSettings[K]) => setSettings((current) => ({ ...current, [key]: value }));
  useEffect(() => {
    const timer = setInterval(() => {
      const [x, y, z] = useSceneStore.getState().playerPosition;
      stage.current?.setAttribute("data-player", `${x},${z}`);
      stage.current?.setAttribute("data-player-y", String(y));
      const scale = useSceneStore.getState().scene.depthScale;
      if (scale) stage.current?.setAttribute("data-player-height", (characterHeightAt(scale, z) * Math.cos(.24) / UNIT).toFixed(2));
    }, 150);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    const urls = [...new Set([entry.image, ...(preset?.planes(INITIAL_SETTINGS).map((plane) => plane.image).filter((url): url is string => !!url) ?? [])])];
    const images = urls.map((src) => {
      const image = new window.Image(); image.onerror = () => setError(`No se pudo cargar ${src}`); image.src = src; return image;
    });
    return () => images.forEach((image) => { image.onerror = null; });
  }, [entry, preset]);
  return <main className={`${styles.lab} ${foregroundStyles.lab}`}>
    <header className={styles.header}>
      <div><p className={styles.eyebrow}>Point & Click / Capas de escenario</p><h1>Escenarios y primer plano.</h1></div>
      <a href={maskEditorHref(entry)}>Dibujar máscaras de {entry.label} ↗</a>
    </header>
    <nav className={foregroundStyles.scenePicker} aria-label="Explorar escenarios">
      <button disabled={index === 0} onClick={() => onScene(REVIEW_SCENES[index - 1].id)}>← Anterior</button>
      <label>Escenario<select aria-label="Escenario" value={entry.id} onChange={(e) => onScene(e.target.value)}>
        {REVIEW_SCENES.map((scene) => <option key={scene.id} value={scene.id}>{scene.label} · {scene.prepared ? "Capas preparadas" : "Por preparar"}</option>)}
      </select></label>
      <button disabled={index === REVIEW_SCENES.length - 1} onClick={() => onScene(REVIEW_SCENES[index + 1].id)}>Siguiente →</button>
    </nav>
    <div className={styles.workspace}>
      <section className={styles.preview}>
        <div className={styles.sceneBar}><span>{entry.label} · {entry.version}</span><span className={styles.mode}>{preset?.caption ?? (entry.prepared ? "Dos planos independientes" : "Capas por preparar")}</span></div>
        <div ref={stage} className={styles.stage} data-testid="foreground-stage" data-ready={ready && !error}
          data-scene={entry.id} data-mode={imageOnly ? "background" : "walk"}
          data-occlusion={settings.occlusion} data-follow={settings.follow} data-rocks={settings.rocks}
          role="region" aria-label={`${entry.label}. ${imageOnly ? "Fondo de referencia." : "Toca el suelo para caminar."}`}>
          {imageOnly ? <Image src={entry.image} alt={`Fondo de ${entry.label}`} fill sizes="(max-width: 950px) 100vw, 75vw" unoptimized loading="eager"
            className={foregroundStyles.background} onLoad={onReady} onError={() => setError(`No se pudo cargar ${entry.image}`)} />
            : <ForegroundScene entry={entry} settings={settings} teleport={teleport} onReady={onReady} />}
          {!ready && !error && <span className={styles.loading} role="status">Cargando {entry.label}…</span>}
          {error && <div role="alert" className={styles.error}>{error}</div>}
        </div>
        <p className={styles.note}>{preset?.description ?? "Revisa el fondo y abre el editor para señalar los elementos que quieras separar en capas. Este escenario todavía no tiene assets de primer plano preparados."}</p>
        <p className={styles.note}>{!entry.prepared && !entry.source
          ? "El pasillo se muestra como referencia visual; su zona de paseo todavía está por definir."
          : "Camina con clic o WASD. Vista de trabajo con el fondo original, sin guiones ni iluminación dinámica. No modifica la aventura ni guarda partidas."}</p>
      </section>
      <aside className={styles.controls} aria-label="Controles del primer plano" onKeyDown={(e) => e.stopPropagation()}>
        {(entry.prepared || entry.source) && <fieldset><legend>Vista</legend>
          <label className={styles.toggle}><input type="checkbox" checked={backgroundOnly} onChange={(e) => { setReady(false); setBackgroundOnly(e.target.checked); }} />Ver solo el fondo</label>
        </fieldset>}
        {!imageOnly && <fieldset><legend>David</legend><div className={styles.presets}>{spots.map((spot) => <button key={spot.id}
          onClick={() => setTeleport((current) => ({ position: spot.position, revision: (current?.revision ?? 0) + 1 }))}>{spot.label}</button>)}</div></fieldset>
        }
        {entry.prepared && !imageOnly && <fieldset><legend>Objetos y cámara</legend>
          <label className={styles.toggle}><input type="checkbox" checked={settings.rocks} onChange={(e) => change("rocks", e.target.checked)} />{hasRocks ? "Mostrar rocas" : "Mostrar objetos"}</label>
          {preset?.groups.map((group) => <label key={group.key} className={styles.toggle}><input type="checkbox" checked={settings[group.key]} onChange={(e) => change(group.key, e.target.checked)} />{group.label}</label>)}
          <label className={styles.toggle}><input type="checkbox" checked={settings.occlusion} onChange={(e) => change("occlusion", e.target.checked)} />Oclusión de primer plano</label>
          <label className={styles.toggle}><input type="checkbox" checked={settings.follow} onChange={(e) => change("follow", e.target.checked)} />Seguimiento y parallax</label>
          <label className={styles.slider}>Profundidad del primer plano<input aria-label="Profundidad del primer plano" type="range" min="0" max="0.3" step="0.01" value={settings.depth} onChange={(e) => change("depth", Number(e.target.value))} /></label>
        </fieldset>}
        <fieldset><legend>Assets</legend>
          <p><a href={entry.image} target="_blank" rel="noreferrer">{isMine ? "Original v2" : "Abrir fondo"} ↗</a></p>
          {preset?.assets.filter((asset) => asset.url !== entry.image).map((asset) => <p key={asset.url}><a href={asset.url} target="_blank" rel="noreferrer">{asset.label} ↗</a></p>)}
          <p><a href={maskEditorHref(entry)}>Preparar máscaras de {entry.label} ↗</a></p>
          {entry.prepared ? <>
            <p className={styles.note}>{preset?.orderingNote ?? "Las capas de primer plano permanecen delante del personaje. Datos listos para copiar a una escena."}</p>
            <details><summary>Datos de planos</summary><textarea aria-label="Planos de primer plano" readOnly value={`planes: ${JSON.stringify(planes, null, 2)},`} /></details>
          </> : <p className={styles.note}>Por preparar: definir los recortes y después reconstruir el fondo oculto de esta escena.</p>}
        </fieldset>
      </aside>
    </div>
  </main>;
}
