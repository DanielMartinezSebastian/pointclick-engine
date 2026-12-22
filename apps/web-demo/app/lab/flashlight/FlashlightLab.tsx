"use client";
import { Component, useCallback, useRef, useState, type ReactNode } from "react";
import type { NpcFacing } from "@pointclick-engine/engine-core";
import type { Quality } from "../../../lab-content/flashlight/model";
import { SETTINGS, type Settings, type Source, type Spot } from "../../../lab-content/flashlight/scene";
import FlashlightScene from "./FlashlightScene";
import type { Telemetry } from "./Optics";
import styles from "./flashlight.module.css";

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <p role="alert">No se ha podido cargar el laboratorio. <button onClick={() => location.reload()}>Volver a cargar</button></p> : this.props.children; }
}
const DIRECTIONS: [NpcFacing, string][] = [["north", "Norte"], ["west", "Oeste"], ["south", "Sur"], ["east", "Este"]];
const PLACES: [Spot, string][] = [["center", "Centro"], ["behind", "Detrás del panel"], ["front", "Delante del panel"], ["far", "Al fondo"], ["silhouette", "Cubrir la baliza"]];
export default function FlashlightLab() {
  const [settings, setSettings] = useState({ ...SETTINGS }), [quality, setQuality] = useState<Quality>("medium");
  const [source, setSource] = useState<Source>("lantern"), [ready, setReady] = useState(false);
  const [direction, setDirection] = useState({ facing: "south" as NpcFacing, revision: 0 });
  const [spot, setSpot] = useState({ id: "center" as Spot, revision: 0 });
  const [meter, setMeter] = useState<Telemetry | null>(null);
  const overlay = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null);
  const onReady = useCallback(() => setReady(true), []);
  const change = <K extends keyof Settings>(key: K, value: Settings[K]) => setSettings((s) => ({ ...s, [key]: value }));
  return <main className={styles.lab}>
    <header className={styles.header}><div><p>POINT & CLICK / LABORATORIO 012</p><h1>La luz, en tus manos.</h1><p>Linterna, contraluz y destellos entre capas.</p></div><a href="/lab/lighting">Laboratorio de luz ↗</a></header>
    <div className={styles.workspace}>
      <section className={styles.preview}>
        <div className={styles.sceneBar}><span>MINA / PRUEBA DE ÓPTICA</span><span>{quality === "low" ? "Sin destellos · baja" : "Destellos con oclusión"}</span></div>
        <div ref={stage} className={styles.stage} tabIndex={0} role="region" aria-label="Mina interactiva. Usa WASD o haz clic para caminar."
          data-testid="flashlight-stage" data-ready={ready && !!meter?.ready} data-facing={meter?.facing} data-scale={meter?.scale.toFixed(3)} data-order={meter?.order}
          data-hand={meter?.hand.join(",")} data-tip={meter?.tip.join(",")} data-body={meter?.body.join(",")}
          data-frame={meter?.frame} data-grip-error={meter?.gripError.toFixed(7)} data-actor-order={meter?.actorOrder}
          data-dust-count={meter?.dust.count} data-dust-time={meter?.dust.time.toFixed(4)} data-dust-light={meter?.dust.light.toFixed(5)} data-dust-moving={meter?.dust.moving} data-dust-signature={meter?.dust.signature.toFixed(4)}
          data-torch={meter?.torch.toFixed(3)} data-beacon={meter?.beacon.toFixed(3)} data-raw={meter?.raw.toFixed(3)} data-samples={meter?.samples}
          onPointerDownCapture={() => stage.current?.focus({ preventScroll: true })}>
          <SceneBoundary><FlashlightScene settings={settings} quality={quality} source={source} direction={direction} spot={spot} overlay={overlay} onReady={onReady} onTelemetry={setMeter} /></SceneBoundary>
          <div ref={overlay} className={styles.optics} aria-hidden="true">
            {["beacon", "torch"].map((id) => <div data-source={id} key={id} className={styles.flare}><i /><i /><i /><i /></div>)}
            {["beacon", "torch"].map((id) => <div data-probe={id} key={id} className={styles.probe} />)}
          </div>
          {!ready && <span className={styles.loading}>Preparando la mina…</span>}
        </div>
        <p className={styles.hint}>Camina con <kbd>WASD</kbd>, flechas o clic en el suelo. Las direcciones dan un paso para orientar a David.</p>
        <p className={styles.note}>El panel tiene huecos reales: la luz pasa por ellos. El polvo bajo el farol flota y se ilumina también al atravesarlo con la linterna.</p>
      </section>
      <aside className={styles.controls} aria-label="Controles de la linterna" onKeyDown={(e) => e.stopPropagation()}>
        <fieldset><legend>Linterna</legend>
          <label><input type="checkbox" checked={settings.on} onChange={(e) => change("on", e.target.checked)} />Linterna encendida</label>
          <label>Intensidad <output>{settings.intensity.toFixed(1)}</output><input aria-label="Intensidad" type="range" min="0" max="3" step="0.1" value={settings.intensity} onChange={(e) => change("intensity", +e.target.value)} /></label>
          <div className={styles.buttons}>{DIRECTIONS.map(([facing, label]) => <button key={facing} aria-label={`Mirar al ${label.toLowerCase()}`} aria-pressed={meter?.facing === facing} onClick={() => setDirection((d) => ({ facing, revision: d.revision + 1 }))}>{label}</button>)}</div>
          <label><input type="checkbox" checked={settings.bounce} onChange={(e) => change("bounce", e.target.checked)} />Rebote sobre David</label>
          <label><input type="checkbox" checked={settings.shadows} onChange={(e) => change("shadows", e.target.checked)} />Sombras de la linterna</label>
          <p>Un cono dirigido hacia fuera no ilumina la espalda de quien lo lleva. El rebote añade una luz cálida cercana.</p>
        </fieldset>
        <fieldset><legend>Óptica</legend>
          <label>Calidad<select aria-label="Calidad" value={quality} onChange={(e) => setQuality(e.target.value as Quality)}><option value="low">Baja</option><option value="medium">Media</option><option value="high">Alta</option></select></label>
          <label><input type="checkbox" checked={settings.flares} onChange={(e) => change("flares", e.target.checked)} />Destellos</label>
          <label><input type="checkbox" checked={settings.debug} onChange={(e) => change("debug", e.target.checked)} />Mostrar oclusión</label>
          <label>Baliza de prueba<select aria-label="Baliza de prueba" value={source} onChange={(e) => setSource(e.target.value as Source)}><option value="lantern">Farol · al aire</option><option value="post">Detrás del poste</option><option value="hole">A través del hueco</option><option value="david">Detrás de David</option></select></label>
          <label><input type="checkbox" checked={settings.panel} onChange={(e) => change("panel", e.target.checked)} />Panel de primer plano</label>
          <p>Verde: fuente visible. Rojo: cubierta. Amarillo: oclusión parcial. En calidad baja los destellos están apagados.</p>
        </fieldset>
        <fieldset><legend>Polvo en suspensión</legend>
          <label><input type="checkbox" checked={settings.dust} onChange={(e) => change("dust", e.target.checked)} />Polvo bajo el farol</label>
          <label><input type="checkbox" checked={settings.lamp} onChange={(e) => change("lamp", e.target.checked)} />Luz del farol</label>
          <label>Cantidad de polvo<input aria-label="Cantidad de polvo" type="range" min="0" max="1" step="0.05" value={settings.dustAmount} onChange={(e) => change("dustAmount", +e.target.value)} /></label>
          <label>Velocidad del polvo<input aria-label="Velocidad del polvo" type="range" min="0" max="1" step="0.05" value={settings.dustSpeed} onChange={(e) => change("dustSpeed", +e.target.value)} /></label>
          <button onClick={() => { setSettings((s) => ({ ...s, dust: true, on: true, intensity: 2, bounce: false, flares: false })); setSource("lantern"); setSpot((p) => ({ id: "dust", revision: p.revision + 1 })); setDirection((d) => ({ facing: "north", revision: d.revision + 1 })); }}>Iluminar el polvo</button>
          <p>La luz cálida del farol y el cono de la linterna revelan las motas. La preferencia de movimiento reducido las mantiene quietas.</p>
        </fieldset>
        <fieldset><legend>Posición</legend><div className={styles.buttons}>{PLACES.map(([id, label]) => <button key={id} onClick={() => { if (id === "silhouette") setSource("david"); setSpot((p) => ({ id, revision: p.revision + 1 })); }}>{label}</button>)}
          {(["shadowFront", "shadowBack"] as const).map((id) => <button key={id} onClick={() => { setSettings((s) => ({ ...s, on: true, intensity: 2, bounce: false, flares: false, shadows: true })); setDirection((d) => ({ facing: id === "shadowFront" ? "north" : "south", revision: d.revision + 1 })); setSpot((p) => ({ id, revision: p.revision + 1 })); }}>{id === "shadowFront" ? "Sombras desde delante" : "Sombras desde detrás"}</button>)}
        </div></fieldset>
        <p className={styles.note}>Linterna de pixel art con cuatro vistas, anclada a la mano en cada frame. Los ajustes se reinician al recargar y no modifican tu partida.</p>
      </aside>
    </div>
  </main>;
}
