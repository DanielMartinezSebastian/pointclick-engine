"use client";

import { useEffect, useRef, useState } from "react";
import { mask, river } from "../../../lab-content/magma/model";
import { renderMagma, type Settings } from "./renderMagma";
import styles from "./magma.module.css";

export default function MagmaLab() {
  const [settings, setSettings] = useState<Settings>({ flow: 1, density: 80, speed: .045, light: 1, actor: .5 });
  const [guides, setGuides] = useState(false);
  const [error, setError] = useState("");
  const host = useRef<HTMLDivElement>(null), current = useRef(settings);
  useEffect(() => { current.current = settings; }, [settings]);
  useEffect(() => {
    const controller = new AbortController(); let dispose: (() => void) | undefined;
    renderMagma(host.current!, current, controller.signal).then((cleanup) => {
      if (controller.signal.aborted) cleanup(); else dispose = cleanup;
    }).catch((e: Error) => { if (!controller.signal.aborted) setError(e.message); });
    return () => { controller.abort(); dispose?.(); };
  }, []);
  const sliders: [keyof Settings, string, number, number, number][] = [
    ["flow", "Velocidad del flujo", 0, 3, .1], ["density", "Densidad de glifos", 0, 180, 1],
    ["speed", "Velocidad de glifos", 0, .15, .005], ["light", "Luz emitida", 0, 3, .1], ["actor", "Posición de David", .12, .92, .01],
  ];
  return <main className={styles.lab}>
    <header><div><p>Point & Click / Laboratorio de capas vivas</p><h1>El heap está vivo.</h1></div><nav><a href="/lab/mask-editor">Editor de máscaras ↗</a><a href="/lab/lighting">Iluminación ↗</a></nav></header>
    <div className={styles.workspace}><section>
      <div className={styles.bar}><span>Volcán del heap</span><span>Flujo · glifos · luz</span></div>
      <div className={styles.stage}>
        <div ref={host} className={styles.render} data-testid="magma-stage" data-ready="false" />
        {guides && <svg viewBox="0 0 1920 1080" className={styles.guides} aria-label="Máscara y cauce">
          <polygon points={mask.map((p) => `${p.x * 1920},${p.y * 1080}`).join(" ")} fill="#b4e1d51c" stroke="#b4e1d5" strokeWidth="3" />
          <polyline points={river.map((p) => `${p.x * 1920},${p.y * 1080}`).join(" ")} fill="none" stroke="#fff0b0" strokeWidth="3" />
          {river.map((p, i) => <circle key={i} cx={p.x * 1920} cy={p.y * 1080} r="7" fill="#fff0b0" />)}
        </svg>}
        {error && <div role="alert" className={styles.error}>No se ha podido abrir la escena: {error}<button onClick={() => window.location.reload()}>Volver a cargar</button></div>}
      </div>
      <p className={styles.caption}>El cauce arrastra los datos. Acerca a David al río para ver cómo lo ilumina.</p>
      <p className={styles.note}>Prototipo sobre el fondo actual. La vista y el recorte son provisionales hasta aprobar el arte nuevo. Con movimiento reducido, el río, las letras y la luz permanecen quietos.</p>
    </section><aside aria-label="Controles del magma">
      <h2>Corriente y resplandor</h2>
      {sliders.map(([key, label, min, max, step]) => <label key={key} className={styles.range} htmlFor={`magma-${key}`}><span>{label}<output>{settings[key]}</output></span>
        <input id={`magma-${key}`} type="range" min={min} max={max} step={step} value={settings[key]} onChange={(e) => setSettings((s) => ({ ...s, [key]: Number(e.target.value) }))} /></label>)}
      <label className={styles.toggle}><input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} />Mostrar máscara y polilínea</label>
      <div className={styles.buttons}><button onClick={() => setSettings((s) => ({ ...s, actor: .2 }))}>Cerca del río</button><button onClick={() => setSettings((s) => ({ ...s, actor: .9 }))}>Lejos del río</button></div>
      <p className={styles.note}>Las luces recorren el mismo cauce que los glifos. El ambiente permanece bajo para leer su aporte sobre David.</p>
    </aside></div>
  </main>;
}
