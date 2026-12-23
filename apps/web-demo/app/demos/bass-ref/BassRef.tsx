"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useThree } from "@react-three/fiber";
import { NoToneMapping, type Material } from "three";
import { createAudioSettingsStore, createGameRuntime, resetGameState, useDialogStore, useSceneStore, type GameRuntime } from "@pointclick-engine/engine-core";
import { GameViewportView, pixelWindowLayout, pixelWindowOffset, useGameViewportController, useTouchMouseButtons } from "@pointclick-engine/engine-renderer-r3f";
import { BASS_CONTENT, BASS_RULES, BASS_START } from "../../../demo-content/bass-ref";
import own from "./bassRef.module.css";
import { BassChoices, BassInventoryStrip, BassOverlay, BassSpeech, BassVerbs, clearBassPointer, playerNativeX, setBassTouch, setBassView, useBassChoosing, useBassPointer } from "./bassUi";
import { BASS_CHARACTERS, FOSTER } from "./characters";
import { WebAudioAdapter } from "../../lib/platform-web-audio";
import { useMobileInputStore } from "../../store/mobileInputStore";

const BASS_AUDIO = { defaults: { transitionSoundUrl: "/assets/demos/bass-ref/sfx/section-3-6.wav" }, items: {}, transitions: {}, settingsStore: createAudioSettingsStore() };

// Joystick táctil: solo en cliente (nipplejs necesita `window`) y solo se muestra con puntero táctil.
const Joystick = dynamic(() => import("../../components/Joystick"), { ssr: false });

/** Pantalla nativa del juego (320x200: 192 de sala y 8 negras) y el mínimo que enseña la ventana al acercar. */
const NATIVE_W = 320;
const MIN_VIEW_NATIVE = 200;
/** Suavizado del seguimiento (s) y zona muerta (fracción del ancho visible) alrededor de Foster. */
const FOLLOW_SMOOTHING = 0.25;
const DEAD_ZONE = 0.12;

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
      spriteRuntimeProps={{ getMobileInput: useMobileInputStore.getState }}
      speechBubble={BassSpeech} verbMenu={BassVerbs} dialogueChoices={BassChoices} overlay={<BassOverlay rules={BASS_RULES} />} />
  );
}

/** `matchMedia` como estado (falso en el servidor). */
function useMedia(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, [query]);
  return matches;
}

export default function BassRef() {
  const [session, setSession] = useState<{ runtime: GameRuntime; port: WebAudioAdapter } | null>(null);
  const [dpr, setDpr] = useState(1);
  const pointer = useBassPointer();
  const touchDevice = useMedia("(pointer: coarse)");
  const portrait = useMedia("(orientation: portrait)");
  // Panel táctil (objetos y botones) en móvil o con la ventana en vertical.
  const hud = touchDevice || portrait;
  // Acercar: en vertical, la ventana llena el alto y sigue a Foster; «sala entera» la encaja toda.
  const [zoomed, setZoomed] = useState(true);
  // El conjunto mide 1600x1200 píxeles de dispositivo; se escala de forma uniforme para el hueco (y pantalla completa).
  const box = { w: 1600 / dpr, h: 1200 / dpr };
  const pageRef = useRef<HTMLElement>(null);
  const fitRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState<[number, number]>([0, 0]);
  const [fullscreen, setFullscreen] = useState(false);
  // Con el selector de diálogo abierto, la sala entera: sus líneas van de borde a borde.
  const choosing = useBassChoosing();
  const layout = pixelWindowLayout([box.w, box.h], available, zoomed && !choosing ? 1 : 0, (box.w * MIN_VIEW_NATIVE) / NATIVE_W);
  const { scale } = layout;
  const viewNative = (layout.viewWidth / box.w) * NATIVE_W;
  // Táctil: toque = clic izquierdo (mirar); pulsación larga, dos dedos o «usar» fijado = derecho (usar).
  const buttons = useTouchMouseButtons(fitRef, { enabled: touchDevice });

  useEffect(() => {
    const el = fitRef.current;
    if (!el) return;
    const fit = () => setAvailable([el.clientWidth, el.clientHeight]);
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    const onFullscreen = () => setFullscreen(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => { observer.disconnect(); document.removeEventListener("fullscreenchange", onFullscreen); };
  }, []);
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    // Con panel táctil, la página entera (panel y joystick incluidos); si no, solo el juego.
    else void (hud ? pageRef.current : fitRef.current)?.requestFullscreen();
  };

  // Seguimiento: la ventana se desplaza a píxeles nativos enteros, así la rejilla de píxeles no se descuadra.
  useEffect(() => {
    let frame = 0, last = performance.now(), current = -1, scene = "";
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const sceneId = useSceneStore.getState().sceneId;
      const target = pixelWindowOffset(playerNativeX(), viewNative, NATIVE_W, Math.max(0, current), viewNative * DEAD_ZONE);
      // Al cambiar de sala (o al empezar), la ventana salta a su sitio.
      current = current < 0 || sceneId !== scene ? target : current + (target - current) * (1 - Math.exp(-dt / FOLLOW_SMOOTHING));
      scene = sceneId;
      const x = Math.round(current);
      if (screenRef.current) screenRef.current.style.transform = `translateX(${(-x * box.w * scale) / NATIVE_W}px) scale(${scale})`;
      setBassView(x, viewNative);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [viewNative, box.w, scale]);

  // Táctil o ratón: sin cursor con el dedo, y la etiqueta del toque se borra al rato.
  useEffect(() => {
    let timer = 0;
    const onDown = (e: PointerEvent) => {
      if (!e.isTrusted) return;
      setBassTouch(e.pointerType === "touch");
      window.clearTimeout(timer);
    };
    const onUp = (e: PointerEvent) => {
      if (e.isTrusted && e.pointerType === "touch") timer = window.setTimeout(clearBassPointer, 1500);
    };
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("pointerup", onUp, true);
    return () => { window.clearTimeout(timer); window.removeEventListener("pointerdown", onDown, true); window.removeEventListener("pointerup", onUp, true); };
  }, []);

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
    <main ref={pageRef} className={own.page} data-hud={hud || undefined} data-portrait={portrait || undefined}>
      <header className={own.bar}>
        <a href="/demos">← Demos</a>
        <h1>Referencia · Beneath a Steel Sky</h1>
        <p>
          Salas, Foster e interfaz del freeware original (© Revolution Software), solo en local.{" "}
          {touchDevice
            ? "Toca para mirar; mantén pulsado o toca con dos dedos para usar. Joystick para andar."
            : "Clic izquierdo mira, derecho usa; el inventario, arriba."}
        </p>
        {!hud && <button type="button" onClick={toggleFullscreen}>{fullscreen ? "Salir de pantalla completa" : "Pantalla completa"}</button>}
      </header>
      <div className={own.body}>
        <div ref={fitRef} className={own.fit}>
          <div className={own.frame} style={{ width: layout.viewWidth * scale, height: box.h * scale }}>
            <div ref={screenRef} className={own.screen} style={{ "--dpr": dpr, transform: `scale(${scale})` } as React.CSSProperties} {...pointer}>
              <section className={own.stage} data-testid="bass-ref">
                {session && <Viewport runtime={session.runtime} port={session.port} />}
              </section>
            </div>
          </div>
        </div>
        {hud && (
          <aside className={own.hud}>
            <BassInventoryStrip className={own.inventory} />
            <div className={own.controls}>
              <button type="button" aria-pressed={buttons.latched} onClick={() => buttons.setLatched(!buttons.latched)}
                title="El siguiente toque usa (como el clic derecho)">
                Usar
              </button>
              {portrait && <button type="button" aria-pressed={!zoomed} onClick={() => setZoomed(!zoomed)}>{zoomed ? "Sala entera" : "Acercar"}</button>}
              <button type="button" onClick={toggleFullscreen}>{fullscreen ? "Salir" : "Pantalla completa"}</button>
            </div>
          </aside>
        )}
      </div>
      {buttons.press && (
        // Pulsación larga: el anillo se completa al convertirse en «usar».
        <div className={own.press} style={{ left: buttons.press.x, top: buttons.press.y, animationDuration: `${buttons.press.longPressMs}ms` }} />
      )}
      <div className={own.joystick}><Joystick floating={false} /></div>
    </main>
  );
}
