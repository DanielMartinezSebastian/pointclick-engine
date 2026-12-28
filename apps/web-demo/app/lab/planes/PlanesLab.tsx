"use client";

import { useCallback, useState } from "react";
import { type GameVec3 } from "@pointclick-engine/engine-core";
import { DEFAULT_SCENE_CAMERA } from "@pointclick-engine/engine-core/advanced";
import PlanesScene, { type PlanesTelemetry } from "./PlanesScene";
import { PLANES_SETTINGS, postShadowMarks, SPOTS, TUNNEL, wallShadowMarks, type PlanesSettings } from "./planesModel";

/** La cámara en reposo del laboratorio (cámara fija): donde caen las marcas de la sombra del poste. */
const { position: [, CAMERA_Y, CAMERA_Z], tilt: CAMERA_TILT, viewHeight: VIEW_HEIGHT } = DEFAULT_SCENE_CAMERA;
const LAB_VIEW = { cameraY: CAMERA_Y, cameraZ: CAMERA_Z, tilt: CAMERA_TILT, width: (VIEW_HEIGHT * 16) / 9, height: VIEW_HEIGHT, centerX: 0, floorY: -2.3, farZ: 0, nearZ: 40 };
/** La misma vista con el suelo del túnel: la pared del fondo en la fila `TUNNEL.backRow`. */
const TUNNEL_VIEW = { ...LAB_VIEW, farZ: floorZ(TUNNEL.backRow) };
import { floorZ } from "../../../adventure-content/layout";
import styles from "../lighting/lighting.module.css";

export default function PlanesLab() {
  const [settings, setSettings] = useState<PlanesSettings>({ ...PLANES_SETTINGS });
  const [teleport, setTeleport] = useState<{ position: GameVec3; revision: number } | null>(null);
  const [telemetry, setTelemetry] = useState<PlanesTelemetry>({ camX: 0, camY: 0, x: 0, z: 0, tint: 1 });
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const goTo = (position: GameVec3) => setTeleport((t) => ({ position, revision: (t?.revision ?? 0) + 1 }));
  const change = <K extends keyof PlanesSettings>(key: K, value: PlanesSettings[K]) =>
    setSettings((current) => ({ ...current, [key]: value }));
  const marks = postShadowMarks(settings.lightX, LAB_VIEW);
  const wallMarks = settings.sideWalls ? wallShadowMarks(settings.lightX, TUNNEL_VIEW) : null;

  return <main className={styles.lab}>
    <header className={styles.header}>
      <div><p className={styles.eyebrow}>Point & Click / Laboratorio</p><h1>Planos con huecos.</h1></div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "16px" }}>
        <a href="/lab/depth">Capas y cámara <span aria-hidden="true">↗</span></a>
        <a href="/lab/lighting">Iluminación <span aria-hidden="true">↗</span></a>
      </div>
    </header>
    <div className={styles.workspace}>
      <section className={styles.preview} aria-label="Vista previa de planos">
        <div className={styles.sceneBar}>
          <span>Habitación · puerta abierta</span>
          <span className={styles.mode}>{settings.follow ? "Cámara con seguimiento" : "Cámara fija"}</span>
        </div>
        <div className={styles.stage} tabIndex={0} role="region" aria-label="Escena interactiva. Haz clic en el suelo para mover a David."
          data-testid="planes-stage" data-ready={ready}
          data-cam-x={telemetry.camX.toFixed(3)} data-cam-y={telemetry.camY.toFixed(3)}
          data-x={telemetry.x.toFixed(2)} data-z={telemetry.z.toFixed(2)} data-tint={telemetry.tint.toFixed(3)}
          data-shadow-hole={marks.hole.map((v) => v.toFixed(4)).join(",")} data-shadow-solid={marks.solid.map((v) => v.toFixed(4)).join(",")}
          data-wall-shadow={wallMarks?.shadow.map((v) => v.toFixed(4)).join(",") ?? ""} data-wall-lit={wallMarks?.lit.map((v) => v.toFixed(4)).join(",") ?? ""}>
          <PlanesScene settings={settings} teleport={teleport} onTelemetry={setTelemetry} onReady={onReady} />
          {!ready && <span className={styles.loading} role="status">Cargando escena…</span>}
        </div>
        <div className={styles.sceneFooter}>
          <p>Haz clic en el suelo para caminar, o usa <kbd>WASD</kbd> / <kbd>↑↓←→</kbd>. Cruza la puerta.</p>
          <output aria-label="Cámara">cámara {telemetry.camX.toFixed(2)}, {telemetry.camY.toFixed(2)}</output>
        </div>
        <div className={styles.explanation}>
          <span aria-hidden="true">✦</span>
          <p>El muro y el marco son planos con línea de suelo: tapan a David cuando sus pies quedan detrás
            del umbral. El pasillo es un plano de detrás que se ve por el hueco y se desplaza menos que la
            pared al moverse la cámara. El cartel magenta es un hotspot de ese plano: haz clic en él.
            Con el mapa de profundidad, el suelo del pasillo (la marca amarilla) se queda pegado al
            umbral y solo se mueve el fondo. La atmósfera trata el pasillo como exterior: la niebla
            crece con la distancia, la noche lo oscurece sin tocar la habitación y la farola solo
            ilumina lo de fuera. El poste con hueco proyecta la sombra de su luz en el suelo, en lo
            de detrás y en David; la luz pasa por su ventana.</p>
        </div>
        <p className={styles.note}>Arte provisional: el pasillo y el marco son colores planos (el arte llega
          en la tarea 20.07). Sin guiones, salidas ni partidas guardadas.</p>
      </section>
      <aside className={styles.controls} aria-label="Controles de planos" onKeyDown={(event) => event.stopPropagation()}>
        <fieldset><legend>David</legend>
          <div className={styles.presets}>
            {Object.entries(SPOTS).map(([id, spot]) => (
              <button key={id} onClick={() => goTo(spot.position)}>{spot.label}</button>
            ))}
          </div>
        </fieldset>
        <fieldset><legend>Cámara y planos</legend>
          <label className={styles.toggle}><input type="checkbox" checked={settings.follow}
            onChange={(e) => change("follow", e.target.checked)} />Seguimiento de cámara</label>
          <label className={styles.toggle}><input type="checkbox" checked={settings.planes}
            onChange={(e) => change("planes", e.target.checked)} />Planos de la puerta</label>
          <label className={styles.toggle}><input type="checkbox" checked={settings.living}
            onChange={(e) => change("living", e.target.checked)} />Capa viva (río de glifos y su luz)</label>
          <label className={styles.toggle}><input type="checkbox" checked={settings.depthMap}
            onChange={(e) => change("depthMap", e.target.checked)} />Mapa de profundidad del pasillo</label>
        </fieldset>
        <fieldset><legend>Sombra de un poste</legend>
          <label className={styles.toggle}><input type="checkbox" checked={settings.shadowPost}
            onChange={(e) => change("shadowPost", e.target.checked)} />Poste con hueco</label>
          <label className={styles.toggle}><input type="checkbox" checked={settings.castShadow}
            onChange={(e) => change("castShadow", e.target.checked)} />El poste hace sombra</label>
          <label>Luz del poste <output>{settings.lightX}</output>
            <input type="range" min={900} max={1700} step={10} value={settings.lightX} aria-label="Luz del poste"
              onChange={(e) => change("lightX", Number(e.target.value))} /></label>
        </fieldset>
        <fieldset><legend>Paredes laterales</legend>
          <label className={styles.toggle}><input type="checkbox" checked={settings.sideWalls}
            onChange={(e) => change("sideWalls", e.target.checked)} />Túnel con paredes laterales</label>
          <label className={styles.toggle}><input type="checkbox" checked={settings.wallReceivers}
            onChange={(e) => change("wallReceivers", e.target.checked)} />Las paredes reciben sombra</label>
        </fieldset>
        <fieldset><legend>Atmósfera del exterior</legend>
          <label className={styles.toggle}><input type="checkbox" checked={settings.fog}
            onChange={(e) => change("fog", e.target.checked)} />Niebla en el exterior</label>
          <label>Densidad de la niebla <output>{settings.fogDensity.toFixed(2)}</output>
            <input type="range" min={0} max={1} step={0.05} value={settings.fogDensity} aria-label="Densidad de la niebla"
              onChange={(e) => change("fogDensity", Number(e.target.value))} /></label>
          <label>Color de la niebla
            <input type="color" value={settings.fogColor} onChange={(e) => change("fogColor", e.target.value)} /></label>
          <label>Noche en el exterior <output>{settings.night.toFixed(2)}</output>
            <input type="range" min={0} max={1} step={0.05} value={settings.night} aria-label="Noche en el exterior"
              onChange={(e) => change("night", Number(e.target.value))} /></label>
          <label className={styles.toggle}><input type="checkbox" checked={settings.exteriorLight}
            onChange={(e) => change("exteriorLight", e.target.checked)} />Farola solo en el exterior</label>
        </fieldset>
      </aside>
    </div>
  </main>;
}
