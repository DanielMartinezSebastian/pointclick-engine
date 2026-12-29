"use client";

import dynamic from "next/dynamic";
import styles from "../stage-3d/stage.module.css";
import own from "./games.module.css";

const Games = dynamic(() => import("./BothGames"), { ssr: false });

export default function SeveralGames() {
  return (
    <main className={styles.lab}>
      <header><div><p>Point & Click / Laboratorio de convivencia</p><h1>Dos juegos, una página.</h1></div><nav><a href="/lab">Todos los labs ↗</a><a href="/demos">Demos ↗</a></nav></header>
      <div className={own.games}><Games /></div>
      <p className={own.note}>Cada uno lleva su escena, sus marcas y sus conversaciones, con <code>createGameRuntime({"{ isolated: true }"})</code>. Usan los mismos nombres a propósito. El teclado y el mando van al último que has tocado; puedes parar uno y seguir con el otro.</p>
    </main>
  );
}
