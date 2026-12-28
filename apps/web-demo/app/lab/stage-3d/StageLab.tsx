"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import type { StageOptions } from "./StageScene";
import styles from "./stage.module.css";

const StageScene = dynamic(() => import("./StageScene"), { ssr: false });
const TOGGLES: { key: keyof StageOptions; title: string; note: string }[] = [
  { key: "model", title: "Personaje en 3D", note: "Un componente en lugar del sprite: anda, se gira y habla." },
  { key: "barrels", title: "Barriles con peso", note: "Descarga Rapier y cambia la física del juego. Empújalos." },
  { key: "names", title: "Qué se puede tocar", note: "Los nombres, encima de cada cosa. También se juega con Tab e Intro, o con un mando." },
  { key: "large", title: "Letra grande", note: "Bocadillos, verbos y nombres, para quien la necesite." },
  { key: "debug", title: "Ver las zonas", note: "Azul: a otra altura. Rojo: cerrada. Amarillo: con guion." },
];

export default function StageLab() {
  const [options, setOptions] = useState<StageOptions>({ model: true, barrels: false, names: false, large: false, debug: false });
  return (
    <main className={styles.lab}>
      <header><div><p>Point & Click / Laboratorio de escena</p><h1>Fuera del plano.</h1></div><nav><a href="/lab">Todos los labs ↗</a><a href="/demos">Demos ↗</a></nav></header>
      <div className={styles.workspace}>
        <section className={styles.stage} aria-label="Muelle en tres dimensiones"><StageScene {...options} /></section>
        <aside>
          <h2>Un muelle con volumen</h2>
          <p>El mismo motor sin fondo pintado: cámara en perspectiva, escalera, rampa, una pasarela por la que se pasa por encima y por debajo, y sombras reales. Haz clic para andar o usa las flechas.</p>
          <ol><li>Tira de la palanca para bajar la verja.</li><li>Sube al muelle por la rampa o la escalera, y cruza la pasarela sobre la verja.</li><li>Pisa la placa del fondo.</li><li>Habla con el mozo.</li></ol>
          {TOGGLES.map(({ key, title, note }) => (
            <label key={key} className={styles.toggle}><input type="checkbox" checked={options[key]} onChange={(e) => setOptions({ ...options, [key]: e.target.checked })} /><span><b>{title}</b>{note}</span></label>
          ))}
        </aside>
      </div>
    </main>
  );
}
