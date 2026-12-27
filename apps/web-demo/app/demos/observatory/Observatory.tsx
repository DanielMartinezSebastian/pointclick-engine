"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { createGameRuntime, resetGameState, useDialogStore, type GameRuntime } from "@pointclick-engine/engine-core";
import { DAVID } from "../../../demo-content/characters/david";
import { GameViewportView, useGameViewportController } from "@pointclick-engine/engine-renderer-r3f";
import { ADVENTURE_CHARACTERS } from "../../../adventure-content";
import { OBSERVATORY_CONTENT, OBSERVATORY_RULES, OBSERVATORY_START } from "../../../demo-content/observatory";
import styles from "./observatory.module.css";

// Joystick táctil: solo en cliente (nipplejs necesita `window`) y solo se muestra con puntero táctil.
const Joystick = dynamic(() => import("../../components/Joystick"), { ssr: false });

function Viewport({ runtime }: { runtime: GameRuntime }) {
  const controller = useGameViewportController({ runtime, initialSceneId: OBSERVATORY_START });
  return <GameViewportView controller={controller} layout="container" character={DAVID} characters={ADVENTURE_CHARACTERS} />;
}

export default function Observatory() {
  const [runtime, setRuntime] = useState<GameRuntime | null>(null);

  useEffect(() => {
    resetGameState();
    useDialogStore.getState().dismiss();
    const created = createGameRuntime({ ...OBSERVATORY_CONTENT, rules: OBSERVATORY_RULES });
    let active = true;
    queueMicrotask(() => { if (active) setRuntime(created); });
    return () => { active = false; created.dispose(); resetGameState(); };
  }, []);

  return (
    <main className={styles.page}>
      <p className={styles.back}><a href="/demos">← Demos</a></p>
      <header className={styles.header}>
        <h1>El observatorio apagado · aventura clásica</h1>
        <p>Mini aventura original para probar el bucle del género: mirar, usar, combinar objetos y hablar con opciones.</p>
      </header>
      <section className={styles.stage} data-testid="observatory">
        {runtime && <Viewport runtime={runtime} />}
      </section>
      <div className={styles.joystick}><Joystick /></div>
      <p className={styles.note}>Clic para andar y para interactuar. Pista: el tablón de la plaza, un café y alguien con mucho sueño.</p>
    </main>
  );
}
