"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useThree } from "@react-three/fiber";
import { NoToneMapping, type Material } from "three";
import { createGameRuntime, getPauseState, resetGameState, registerRule, useDialogStore, useInputLockStore, useInventoryStateStore, useWorldStateStore, useSceneAnimationStore, useSceneStore, useNpcMotionStore, type GameRuntime, type GameRuleConfig } from "@pointclick-engine/engine-core";
import type { CharacterDefinition, SceneAhead } from "@pointclick-engine/engine-renderer-r3f";
import { createPixelCamera, GameViewportView, pixelWindowZoom, useGameViewportController, useTouchMouseButtons, type DialogueChoicesProps, type PinchStep } from "@pointclick-engine/engine-renderer-r3f";
import { BASS_CONTENT, BASS_RULES, BASS_START } from "../../../demo-content/bass-ref";
import own from "./bassRef.module.css";
import {
  BassChoices, BassOverlay, BassSpeech, BassVerbs, clearBassPointer, playerNative, playerNativeHeight, setBassLayout, setBassMagnifier, setBassTouch, setBassView,
  releaseBassItem, resetBassSession, setBassPixel, speakerFocus, toggleBassMenu, useBassButtons, useBassPointer,
} from "./bassUi";
import { MonitorScene } from "../../components/monitor/MonitorScene";
import { monitorStyle, useMonitor } from "../../components/monitor/monitors";
import { ScreenEffect } from "../../components/screen-effect/ScreenEffect";
import { useStrings } from "./lang";
import { BassHelp } from "./BassHelp";
import { doneHelp } from "./helpTips";
import { BassLabel } from "./BassLabel";
import { bassAudioSettings, loadBassSettings, setBassPreferences, useBassAudio, useBassPreferences } from "./bassSettings";
import { BASS_CHARACTERS, FOSTER } from "./characters";
import { WebAudioAdapter } from "../../lib/platform-web-audio";
import { useMobileInputStore } from "../../store/mobileInputStore";

const BASS_AUDIO = { defaults: { transitionSoundUrl: "/assets/demos/bass-ref/sfx/section-3-6.wav" }, items: {}, transitions: {}, settingsStore: bassAudioSettings };

// Joystick táctil: solo en cliente (nipplejs necesita `window`) y solo se muestra con puntero táctil.
const Joystick = dynamic(() => import("../../components/Joystick"), { ssr: false });

/** Pantalla nativa: 320 columnas y 192 filas de sala. Las 8 negras que el original tiene debajo no se enseñan. */
const NATIVE_W = 320, ROOM_ROWS = 192;
/** Móvil: los textos, a la mitad de los píxeles del juego (con la pantalla tan ampliada, ocupaban demasiado). */
const MOBILE_TEXT_SCALE = 0.5;
/** Texto grande (ajustes): cuánto crece. */
const LARGE_TEXT = 1.5;
/** Lo que dura la pista de la lupa al activarla (ms). */
const HINT_MS = 2500;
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

interface ViewportProps { layer?: ReactNode; runtime: GameRuntime; port: WebAudioAdapter; dpr: number; start: string; rules: GameRuleConfig[]; characters: Record<string, CharacterDefinition>; playerCharacters?: Record<string, CharacterDefinition>; playerVariants?: Record<string, readonly CharacterDefinition[]>; sceneAhead?: (sceneId: string) => SceneAhead }

/** Diagnóstico del recorrido, sin repintar React en cada paso ni alterar la imagen del juego. */
function PlayerStatus({ runtime }: { runtime: GameRuntime }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Guiones en curso por cola y animaciones pendientes: lo que retiene un bloqueo de entrada.
    const scripts = new Map<number, string>();
    const events: string[] = [];
    const record = (e: { type: string }) => { events.push(JSON.stringify(e).slice(0, 140)); events.splice(0, events.length - 20); update(); };
    const update = () => {
      const state = useSceneStore.getState();
      ref.current?.setAttribute("data-player", playerNative().join(","));
      ref.current?.setAttribute("data-walking", String(Boolean(state.playerWalkingState?.isActive)));
      ref.current?.setAttribute("data-height", String(playerNativeHeight()));
      ref.current?.setAttribute("data-npcs", JSON.stringify(state.npcPositions));
      ref.current?.setAttribute("data-npc-motion", JSON.stringify(useNpcMotionStore.getState().actors));
      ref.current?.setAttribute("data-flags", JSON.stringify(useWorldStateStore.getState().flags));
      ref.current?.setAttribute("data-scripts", JSON.stringify([...scripts.values()]));
      ref.current?.setAttribute("data-events", JSON.stringify(events));
      ref.current?.setAttribute("data-requests", JSON.stringify(useSceneAnimationStore.getState().requests));
      ref.current?.setAttribute("data-inventory", JSON.stringify(useInventoryStateStore.getState().slots.flatMap((slot) => slot ? [slot.id] : [])));
    };
    update();
    const offs = [useSceneStore.subscribe(update), useWorldStateStore.subscribe(update), useInventoryStateStore.subscribe(update), useSceneAnimationStore.subscribe(update), useNpcMotionStore.subscribe(update),
      runtime.on("script:started", (e) => { scripts.set(e.id, e.lane ?? ""); update(); }),
      runtime.on("script:finished", (e) => { scripts.delete(e.id); update(); }),
      ...(["hotspot:interacted", "input:lockChanged", "dialogue:started", "dialogue:ended", "player:walkStarted", "player:walkCompleted", "player:walkAborted", "scene:changed"] as const).map((type) => runtime.on(type, record))];
    return () => offs.forEach((off) => off());
  }, [runtime]);
  return <div hidden ref={ref} data-testid="bass-player" />;
}

function Viewport({ layer, runtime, port, dpr, start, rules, characters, playerCharacters, playerVariants, sceneAhead }: ViewportProps) {
  const Choices = useCallback((props: DialogueChoicesProps) => <BassChoices {...props} rules={rules} />, [rules]);
  const controller = useGameViewportController({ runtime, initialSceneId: start, holdFrame: true, audio: { ...BASS_AUDIO, port } });
  const locked = useInputLockStore((s) => s.inputLocked);
  const speechKey = useDialogStore((s) => s.key);
  const animating = useSceneAnimationStore((s) => Object.values(s.requests).some((r) => !r.done));
  const npcWalks = useSceneAnimationStore((s) => Object.entries(s.walks).filter(([, walk]) => !walk.done).map(([id]) => id).join(","));
  return (
    // El canvas se pinta a 1600x1152 píxeles de dispositivo exactos: su dpr es el real, sin el tope de 2 de R3F.
    <GameViewportView controller={controller} layout="container" curtainColor="#000" dpr={dpr} character={playerCharacters?.[controller.sceneId] ?? FOSTER} characters={characters} playerVariants={playerVariants} sceneAhead={sceneAhead} canvasChildren={<FlatColors />}
      spriteRuntimeProps={{ getMobileInput: useMobileInputStore.getState }}
      speechBubble={BassSpeech} verbMenu={BassVerbs} dialogueChoices={Choices} overlay={<>
        <div hidden data-testid="bass-status" data-scene={controller.sceneId} data-speech={controller.speechVisible ? "on" : "off"}
          data-locked={locked} data-animating={animating} data-character={playerCharacters?.[controller.sceneId]?.id ?? FOSTER.id}
          data-speech-key={speechKey} data-speaker={controller.speechSpeaker} data-npc-walks={npcWalks} />
        <PlayerStatus runtime={runtime} />
        <BassOverlay rules={rules} />
        {layer}
      </>} />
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

/** Botón del kit: placa con su símbolo, ámbar cuando está activo; en la barra de escritorio, también con `text`. */
function KitButton({ icon, label, text, pressed, onClick, minor }: { /** De uso ocasional: en el móvil, más pequeño. */ minor?: boolean; icon?: string; label: string; text: string; pressed?: boolean; onClick: () => void }) {
  return (
    // No se queda con el foco del ratón: la barra espaciadora o Intro no deben repetirlo mientras se juega.
    <button type="button" className={own.kitButton} data-minor={minor || undefined} aria-label={label} title={label} aria-pressed={pressed} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {icon && <img alt="" src={`/assets/demos/bass/ui/glyph-${icon}.webp`} />}
      <span data-always={icon ? undefined : true}>{text}</span>
    </button>
  );
}

/** Contenido de un juego montado sobre la interfaz de BASS (escenas, objetos y reglas, como `createGameRuntime`). */
export interface BassGameProps {
  content: Omit<Parameters<typeof createGameRuntime>[0], "rules">;
  rules: GameRuleConfig[];
  start: string;
  characters?: Record<string, CharacterDefinition>;
  /** Versión del protagonista de cada sala (BASS alterna entre Foster grande y pequeño). */
  playerCharacters?: Record<string, CharacterDefinition>;
  /** Todos los que puede llegar a usar en cada sala, para cambiar de uno a otro sin que parpadee. */
  playerVariants?: Record<string, readonly CharacterDefinition[]>;
  /** Salas y sonidos que lanzan las rutinas del juego desde cada sala, para tenerlos listos. */
  sceneAhead?: (sceneId: string) => SceneAhead;
  title: string;
  blurb: string;
  /** Recibe el runtime de la sesión (para escuchar sus eventos); devuelve la limpieza, si hace falta. */
  onRuntime?: (runtime: GameRuntime) => void | (() => void);
  /** Capa propia sobre el juego (un terminal, un mapa), en el mismo encuadre. */
  layer?: ReactNode;
  /** Empieza cargando la partida guardada en `content.storage` en vez de la sala inicial. */
  resume?: boolean;
  /** Abre el menú de la partida: añade su botón y quita la cabecera de la página (título y enlaces están en ese menú). */
  onMenu?: () => void;
  /** Hay algo que ocupa la pantalla entera (un terminal, una ficha): se enseña sin recortar y la cámara no sigue a nadie. */
  wholeView?: boolean;
  /** Elemento que pasa a pantalla completa, si el juego vive dentro de otro que también debe verse (sus menús). */
  fullscreenRef?: RefObject<HTMLElement | null>;
}

/** Referencia de Anchor y Travelco. */
export default function BassRef() {
  return (
    <BassGame content={BASS_CONTENT} rules={BASS_RULES} start={BASS_START} characters={BASS_CHARACTERS}
      title="Referencia · Beneath a Steel Sky"
      blurb="Salas, Foster e interfaz del freeware original (© Revolution Software, redistribuible según su licencia). Clic izquierdo mira, derecho usa; el inventario, arriba." />
  );
}

/**
 * Un juego con la interfaz de BASS: escenario de pixel art, cámara que sigue a Foster en el móvil, toques como botones
 * del ratón, barra de objetos, lupa, silencio y pantalla completa.
 */
export function BassGame({ content, rules, start, characters = BASS_CHARACTERS, playerCharacters, playerVariants, sceneAhead, title, blurb, onRuntime, resume = false, layer, onMenu, wholeView = false, fullscreenRef }: BassGameProps) {
  const [session, setSession] = useState<{ runtime: GameRuntime; port: WebAudioAdapter } | null>(null);
  const [dpr, setDpr] = useState(1);
  const pointer = useBassPointer();
  // Silenciar: junto a los objetos en el móvil y en la cabecera con ratón.
  const t = useStrings();
  const muted = useBassAudio().masterMuted;
  const toggleMuted = () => bassAudioSettings.setMasterMuted(!muted);
  const { largeText, bareView, fillView, frame, screen, tint, strength } = useBassPreferences();
  useEffect(loadBassSettings, []);
  // En un móvil, el juego ocupa toda la pantalla (ancho y alto) y la vista sigue a Foster; con ratón, la sala entera
  // o, si se elige, lo mismo que en el móvil.
  const mobile = useMedia("(pointer: coarse)");
  const cover = mobile || fillView;
  const [zoom, setZoom] = useState(1);
  // La sala mide 1600x1152 píxeles de dispositivo; se escala de forma uniforme.
  const box = { w: 1600 / dpr, h: (ROOM_ROWS * 6) / dpr };
  const pageRef = useRef<HTMLElement>(null);
  const fitRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState<[number, number]>([0, 0]);
  const [fullscreen, setFullscreen] = useState(false);
  // Lo que depende del tamaño y pinta React se pone al día al acabar el pellizco; la imagen, en cada fotograma.
  const { scale } = pixelWindowZoom([box.w, box.h], available, zoom);
  /** Píxeles de pantalla por píxel nativo (columna, fila). */
  const pxPerNative: [number, number] = [(5 / dpr) * scale, (6 / dpr) * scale];
  const windowRef = useRef<HTMLDivElement>(null);
  const [camera] = useState(() => createPixelCamera({ grid: [NATIVE_W, ROOM_ROWS] }));

  // Arrastrar con el dedo mueve la vista y pellizcar la acerca o la aleja; a los pocos segundos vuelve a Foster.
  const onDrag = useCallback((dx: number, dy: number) => { camera.drag(dx, dy, performance.now()); doneHelp("move"); }, [camera]);
  const onPinch = useCallback((step: PinchStep) => {
    const rect = fitRef.current?.getBoundingClientRect();
    if (!rect) return;
    camera.pinch({ ...step, x: step.x - rect.left, y: step.y - rect.top }, performance.now());
    doneHelp("move");
  }, [camera]);
  // Sala entera en escritorio, o llenando el hueco.
  useEffect(() => camera.setZoom(cover ? 1 : 0), [cover, camera]);
  // Con algo a pantalla completa (un terminal) se aleja hasta verlo entero,
  // y al cerrarlo vuelve al zoom que hubiera.
  const wholeRef = useRef(wholeView);
  useEffect(() => {
    wholeRef.current = wholeView;
    if (!wholeView) return;
    const before = camera.zoom;
    camera.setZoom(0);
    return () => camera.setZoom(before);
  }, [wholeView, camera]);
  // Táctil: toque = clic izquierdo (mirar); pulsación larga o dos dedos = derecho (usar); arrastre = mover la vista.
  // Lupa: con ella activa, cada toque (o el dedo al moverse) solo apunta y enseña el nombre de lo que hay debajo.
  const { magnifier, menuOpen, held } = useBassButtons();
  const phrases = useMemo(() => new Map(rules.map((rule) => [rule.key, rule.phrases[0] ?? rule.key])), [rules]);
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!hint) return;
    const timer = setTimeout(() => setHint(false), HINT_MS);
    return () => clearTimeout(timer);
  }, [hint]);
  const buttons = useTouchMouseButtons(fitRef, { enabled: cover, onDrag, onPinch: mobile ? onPinch : undefined, mouse: !mobile, hover: mobile && magnifier });
  // En el móvil, texto reducido.
  useEffect(() => {
    setBassLayout((mobile ? MOBILE_TEXT_SCALE : 1) * (largeText ? LARGE_TEXT : 1));
  }, [mobile, largeText]);

  useEffect(() => {
    const el = fitRef.current;
    if (!el) return;
    // El hueco sin su relleno, que es lo que ocupan el marco y la barra.
    const observer = new ResizeObserver(([entry]) => setAvailable([entry!.contentRect.width, entry!.contentRect.height]));
    observer.observe(el);
    const onFullscreen = () => setFullscreen(document.fullscreenElement !== null);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => { observer.disconnect(); document.removeEventListener("fullscreenchange", onFullscreen); };
  }, []);
  useEffect(() => { if (pxPerNative[0] > 0) setBassPixel([pxPerNative[0], pxPerNative[1]]); }, [pxPerNative[0], pxPerNative[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => setBassPixel(null), []);

  // Escritorio: H quita y pone todo lo nuestro (marco, barra y avisos). El juego y su interfaz original siguen igual.
  const toggleBareView = useCallback(() => setBassPreferences({ bareView: !bareView }), [bareView]);
  useEffect(() => {
    if (mobile) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "h" || e.repeat || e.ctrlKey || e.altKey || e.metaKey || getPauseState().paused) return;
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, [contenteditable]")) return;
      toggleBareView();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobile, toggleBareView]);
  // El marco es para la sala entera; llenando la ventana, los controles van sueltos sobre el juego.
  const framed = !mobile && !bareView && !fillView;
  // Un monitor antiguo, en vez de nuestro marco. Solo en la aventura: la referencia lleva una cabecera encima.
  const chosen = useMonitor(frame), monitor = framed && onMenu ? chosen : null;
  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    // La página entera: el juego y sus controles.
    else void (fullscreenRef ?? pageRef).current?.requestFullscreen();
  };

  // Cámara: sigue a Foster o, mientras habla alguien, a quien habla; tras arrastrar, se queda quieta un rato y
  // vuelve. Tamaño y posición se escriben aquí, juntos y una vez por fotograma: si los pintara React, la imagen temblaría.
  useEffect(() => { camera.resize([box.w, box.h], available, dpr); }, [camera, box.w, box.h, available, dpr]);
  useEffect(() => {
    let frame = 0, scene = "", painted = "";
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const screen = screenRef.current, room = windowRef.current;
      if (!screen || !room) return;
      // Mientras carga la sala nueva se ve quieta la anterior: la cámara la espera donde estaba.
      const waiting = scene && screen.querySelector<HTMLElement>("[data-curtain]")?.style.opacity === "1";
      const sceneId = useSceneStore.getState().sceneId, speaker = speakerFocus();
      const jump = sceneId !== scene;
      camera.update(now, waiting || (wholeRef.current && !jump) ? undefined : { target: speaker ?? playerNative(), jump, urgent: speaker !== null });
      const view = camera.view();
      if (!view) return;
      if (!waiting) scene = sceneId;
      const next = `${view.width} ${view.height} ${view.transform}`;
      if (next !== painted) {
        painted = next;
        room.style.width = `${view.width}px`; room.style.height = `${view.height}px`;
        screen.style.transform = view.transform;
      }
      setBassView([view.x, view.y, view.columns, view.rows]);
      if (!camera.pinching(now)) setZoom(camera.zoom);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [camera]);

  // Táctil o ratón: sin cursor con el dedo, y la etiqueta del toque se borra al rato.
  useEffect(() => {
    let timer = 0;
    const onDown = (e: PointerEvent) => {
      if (!e.isTrusted) return;
      setBassTouch(e.pointerType === "touch");
      window.clearTimeout(timer);
    };
    const onUp = (e: PointerEvent) => {
      // Con la lupa, el nombre se queda un poco más, para leerlo.
      if (e.isTrusted && e.pointerType === "touch") timer = window.setTimeout(clearBassPointer, 2500);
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
    resetBassSession();
    useDialogStore.getState().dismiss();
    const created = createGameRuntime({ ...content, rules });
    const cleanup = onRuntime?.(created);
    // Una nueva sesión empieza en su sala inicial, también después del final o al cambiar de demo.
    created.executeCommand(resume ? { type: "game:load" } : { type: "scene:set", sceneId: start });
    // Audio propio de esta sesión: al salir de la demo se detienen música, efectos y peticiones pendientes.
    const port = new WebAudioAdapter();
    let active = true;
    queueMicrotask(() => { if (active) setSession({ runtime: created, port }); });
    return () => { active = false; if (typeof cleanup === "function") cleanup(); created.dispose(); port.dispose(); resetGameState(); };
    // El contenido se fija al montar: cambiarlo es montar otro juego.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Otro idioma a mitad de partida: mismas claves, otras frases.
  useEffect(() => { if (session) for (const rule of rules) registerRule(rule); }, [rules, session]);

  // Objetos (la barra del juego), lupa, sonido y menú. Con ratón no hace falta lupa: el puntero ya enseña los nombres.
  const controls = (<>
    <KitButton icon="inventory" label={t.items} text={t.items} pressed={menuOpen} onClick={toggleBassMenu} />
    {mobile && <KitButton icon="explore" label={t.exploreLabel} text={t.explore} pressed={magnifier} onClick={() => { setBassMagnifier(!magnifier); setHint(!magnifier); }} />}
    <KitButton icon={muted ? "sound-off" : "sound-on"} label={muted ? t.soundOn : t.soundOff} text={t.sound} minor onClick={toggleMuted} />
    {onMenu && <KitButton icon="pause" label={t.pause} text={t.pause} minor onClick={onMenu} />}
  </>);
  const fullscreenButton = <KitButton icon="fullscreen" label={fullscreen ? t.exitFullscreen : t.fullscreen} text={t.fullscreen} minor onClick={toggleFullscreen} />;
  const desktopButtons = (<>
    <KitButton label={fillView ? t.seeWhole : t.fillLabel} text={fillView ? t.wholeRoom : t.fill} onClick={() => setBassPreferences({ fillView: !fillView })} />
    <KitButton label={t.hideLabel} text={t.hide} onClick={toggleBareView} />
  </>);
  const heldChip = held && (
    <div className={own.held}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img alt="" src={held.icon} />
      <BassLabel text={phrases.get(held.name) ?? held.name} maxWidth={90} />
      <button type="button" aria-label={t.drop} onClick={releaseBassItem} />
    </div>
  );

  return (
    <main ref={pageRef} className={own.page} data-mobile={mobile || undefined} data-framed={(framed && !monitor) || undefined} data-monitor={monitor ? "" : undefined} style={monitor ? monitorStyle(monitor) : undefined}>
      {monitor && <MonitorScene monitor={monitor} />}
      {!mobile && !bareView && !onMenu && (
        <header className={own.bar}>
          <a href="/demos">← Demos</a>
          <h1>{title}</h1>
          <p>{blurb}</p>
        </header>
      )}
      <div className={own.body}>
        <div ref={fitRef} className={own.fit}>
          {/* La ventana mide lo que el juego; el marco y la barra salen de ella hacia fuera, sin tapar nada. */}
          <div ref={windowRef} className={own.window}>
          {framed && !monitor && (
            <div className={own.chrome} data-testid="bass-chrome">
              <p className={own.chromeTitle}>Beneath a Steel Sky</p>
              <div className={own.dock} role="toolbar" aria-label={t.controls}>
                {controls}
                {fullscreenButton}
                {desktopButtons}
                {heldChip}
              </div>
            </div>
          )}
          <div className={own.frame}>
            <div ref={screenRef} className={own.screen} data-game-cursor style={{ "--dpr": dpr } as React.CSSProperties} {...pointer}>
              <section className={own.stage} data-testid="bass-ref">
                {session && <Viewport layer={layer} runtime={session.runtime} port={session.port} dpr={dpr} start={start} rules={rules} characters={characters} playerCharacters={playerCharacters} playerVariants={playerVariants} sceneAhead={sceneAhead} />}
              </section>
            </div>
          </div>
          <ScreenEffect choice={{ screen, tint, strength }} />
          </div>
        </div>
        {(fillView || monitor) && !mobile && !bareView && <div className={own.floating} role="toolbar" aria-label={t.controls} data-testid="bass-floating">{controls}{fullscreenButton}{desktopButtons}{heldChip}</div>}
        {mobile && <BassHelp top={menuOpen ? Math.round(26 * pxPerNative[1]) : 0} />}
        {mobile && hint && magnifier && <p className={own.hint} role="status"><BassLabel text={t.tapNames} /></p>}
        {/* Móvil, abajo a la izquierda (el joystick va a la derecha): objetos y lupa, los que más se usan, al alcance del
            pulgar; pausa, sonido y pantalla completa, encima y más pequeños. */}
        {mobile && <div className={own.corner}>{heldChip}<div className={own.thumbButtons}>{controls}{fullscreenButton}</div></div>}
      </div>
      {buttons.press && (
        // Pulsación larga: el anillo se completa al convertirse en «usar».
        <div className={own.press} style={{ left: buttons.press.x, top: buttons.press.y, animationDuration: `${buttons.press.longPressMs}ms` }} />
      )}
      <div className={own.joystick}><Joystick floating={false} centered /></div>
    </main>
  );
}
