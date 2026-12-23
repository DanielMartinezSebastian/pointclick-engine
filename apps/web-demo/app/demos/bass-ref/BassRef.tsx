"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useThree } from "@react-three/fiber";
import { NoToneMapping, type Material } from "three";
import { createAudioSettingsStore, createGameRuntime, resetGameState, useDialogStore, type GameRuntime } from "@pointclick-engine/engine-core";
import { GameViewportView, useGameViewportController } from "@pointclick-engine/engine-renderer-r3f";
import { BASS_CONTENT, BASS_RULES, BASS_START } from "../../../demo-content/bass-ref";
import own from "./bassRef.module.css";
import { BassChoices, BassOverlay, BassSpeech, BassVerbs, useBassPointer } from "./bassUi";
import { BASS_CHARACTERS, FOSTER } from "./characters";
import { WebAudioAdapter } from "../../lib/platform-web-audio";

const BASS_AUDIO = { defaults: { transitionSoundUrl: "/assets/demos/bass-ref/sfx/section-3-6.wav" }, items: {}, transitions: {}, settingsStore: createAudioSettingsStore() };

// Joystick táctil: solo en cliente (nipplejs necesita `window`) y solo se muestra con puntero táctil.
const Joystick = dynamic(() => import("../../components/Joystick"), { ssr: false });

/**
 * Colores de paleta tal cual: R3F pone tone mapping ACES por defecto, que sube contraste y saturación. Sin él, cada
 * píxel sale con el color exacto de la paleta VGA. Recompila los materiales ya creados.
 */
function FlatColors() {
  const { gl, scene } = useThree();
  useEffect(() => {
    // Three.js configura su renderer de forma imperativa, fuera del estado de React.
    // eslint-disable-next-line react-hooks/immutability
    gl.toneMapping = NoToneMapping;
    scene.traverse((object) => {
      const material = (object as { material?: Material | Material[] }).material;
      for (const m of Array.isArray(material) ? material : material ? [material] : []) m.needsUpdate = true;
    });
  }, [gl, scene]);
  return null;
}

function Viewport({ runtime, port }: { runtime: GameRuntime; port: WebAudioAdapter }) {
  const controller = useGameViewportController({ runtime, initialSceneId: BASS_START, audio: { ...BASS_AUDIO, port } });
  return (
    <GameViewportView controller={controller} layout="container" character={FOSTER} characters={BASS_CHARACTERS} canvasChildren={<FlatColors />}
      speechBubble={BassSpeech} verbMenu={BassVerbs} dialogueChoices={BassChoices} overlay={<BassOverlay rules={BASS_RULES} />} />
  );
}

export default function BassRef() {
  const [session, setSession] = useState<{ runtime: GameRuntime; port: WebAudioAdapter } | null>(null);
  const [dpr, setDpr] = useState(1);
  const pointer = useBassPointer();
  // El conjunto mide 1600x1200 píxeles de dispositivo; se escala para caber en el hueco (y en pantalla completa).
  const box = { w: 1600 / dpr, h: 1200 / dpr };
  const fitRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
    const el = fitRef.current;
    if (!el) return;
    const fit = () => setScale(Math.min(el.clientWidth / box.w, el.clientHeight / box.h));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    const onFullscreen = () => setFullscreen(document.fullscreenElement === el);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => { observer.disconnect(); document.removeEventListener("fullscreenchange", onFullscreen); };
  }, [box.w, box.h]);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void fitRef.current?.requestFullscreen();
  };

  useEffect(() => {
    const update = () => setDpr(window.devicePixelRatio || 1);
    update();
    const query = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    resetGameState();
    useDialogStore.getState().dismiss();
    const created = createGameRuntime({ ...BASS_CONTENT, rules: BASS_RULES });
    // Audio propio de esta sesión: al salir de la demo se detienen música, efectos y peticiones pendientes.
    const port = new WebAudioAdapter();
    let active = true;
    queueMicrotask(() => { if (active) setSession({ runtime: created, port }); });
    return () => { active = false; created.dispose(); port.dispose(); resetGameState(); };
  }, []);

  return (
    <main className={own.page}>
      <header className={own.bar}>
        <a href="/demos">← Demos</a>
        <h1>Referencia · Beneath a Steel Sky</h1>
        <p>Salas, Foster e interfaz del freeware original (© Revolution Software), solo en local. Clic izquierdo mira, derecho usa; el inventario, arriba.</p>
        <button type="button" onClick={toggleFullscreen}>{fullscreen ? "Salir de pantalla completa" : "Pantalla completa"}</button>
      </header>
      <div ref={fitRef} className={own.fit}>
        <div className={own.frame} style={{ width: box.w * scale, height: box.h * scale }}>
          <div className={own.screen} style={{ "--dpr": dpr, transform: `scale(${scale})` } as React.CSSProperties} {...pointer}>
            <section className={own.stage} data-testid="bass-ref">
              {session && <Viewport runtime={session.runtime} port={session.port} />}
            </section>
          </div>
        </div>
      </div>
      <div className={own.joystick}><Joystick /></div>
    </main>
  );
}
